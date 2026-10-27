// CI/CD pipeline for the achat project (branch feature/Mohamed).
// Runs on the custom Jenkins image (toolchain/jenkins/Dockerfile): JDK 8 + Maven for the build,
// docker CLI on the host daemon, Terraform, AWS CLI and kubectl.
// Stage names follow the course's reference pipeline.
//
// CI (every run, including GitHub pushes): checkout -> build -> tests -> Sonar + quality gate -> Nexus -> Docker Hub
// CD (only when DEPLOY is ticked in "Build with Parameters"): Terraform (EKS) -> kubeconfig -> deploy -> smoke test
//    -> Prometheus target. Webhook builds always use the default (DEPLOY=false), so a push never spends AWS credits.
// Teardown: separate job using Jenkinsfile.destroy.

pipeline {
    agent any

    parameters {
        booleanParam(name: 'DEPLOY', defaultValue: false,
                     description: 'Also create/update the EKS cluster with Terraform and deploy this build (needs an active Learner Lab session and fresh "aws-credentials").')
    }

    options {
        // One build at a time: two runs must never push/deploy (or run Terraform) concurrently
        disableConcurrentBuilds()
        // The first CD run creates the EKS cluster (~15 min)
        timeout(time: 90, unit: 'MINUTES')
        timestamps()
        buildDiscarder(logRotator(numToKeepStr: '20'))
    }

    triggers {
        // GitHub webhook (push events, through the ngrok tunnel) -> build feature/Mohamed on every push
        githubPush()
        // Fallback if the tunnel is down: uncomment to poll GitHub every 5 minutes instead
        // pollSCM('H/5 * * * *')
    }

    environment {
        // The project targets Java 8: Maven runs on the JDK 8 baked into the image
        JAVA_HOME    = "${env.JDK8_HOME}"
        DOCKER_IMAGE   = 'alex077/achat'
        FRONTEND_IMAGE = 'alex077/achat-frontend'
        IMAGE_TAG      = "${env.BUILD_NUMBER}"

        // CD settings (used only when DEPLOY is ticked)
        AWS_DEFAULT_REGION   = 'us-east-1'
        CLUSTER_NAME         = 'achat-eks'
        K8S_NAMESPACE        = 'achat'
        KUBECONFIG           = "${env.WORKSPACE}/.kube/config"
        TF_IN_AUTOMATION     = 'true'
        // The workspace is wiped after each build: keep downloaded providers in jenkins_home
        TF_PLUGIN_CACHE_DIR  = '/var/jenkins_home/.terraform.d/plugin-cache'
        MONITORING_TARGETS   = '/monitoring/targets/app.json'
    }

    stages {

        stage('CHECKOUT GIT') {
            steps {
                checkout scm
                sh 'git log -1 --oneline'
            }
        }

        stage('MVN CLEAN') {
            steps {
                sh 'mvn -B clean'
            }
        }

        stage('ARTIFACT CONSTRUCTION') {
            steps {
                sh 'mvn -B package -DskipTests'
            }
        }

        stage('UNIT TESTS') {
            steps {
                // JUnit 5 (Mockito + @DataJpaTest on H2); JaCoCo writes target/site/jacoco/jacoco.xml for Sonar
                sh 'mvn -B test'
            }
            post {
                always {
                    junit testResults: 'target/surefire-reports/*.xml', allowEmptyResults: false
                    archiveArtifacts artifacts: 'target/site/jacoco/**', allowEmptyArchive: true
                }
            }
        }

        stage('MVN SONARQUBE') {
            environment {
                // The SonarQube 26.x scanner needs Java 17+: this stage uses Jenkins' own JDK 21
                // (it analyses the Java 8 classes compiled above)
                JAVA_HOME = '/opt/java/openjdk'
            }
            steps {
                // "SonarQube" = server configured in Manage Jenkins > System (URL + token credential)
                withSonarQubeEnv('SonarQube') {
                    sh 'mvn -B sonar:sonar -Dsonar.projectKey=achat -Dsonar.projectName=achat'
                }
            }
        }

        stage('QUALITY GATE') {
            steps {
                // SonarQube calls back http://jenkins:8080/sonarqube-webhook/ when the analysis is processed
                timeout(time: 5, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }

        stage('PUBLISH TO NEXUS') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'nexus-creds',
                                                  usernameVariable: 'NEXUS_USR',
                                                  passwordVariable: 'NEXUS_PSW')]) {
                    // 1.0-SNAPSHOT -> http://nexus:8081/repository/maven-snapshots/
                    sh 'mvn -B -s ci/settings.xml deploy -DskipTests'
                }
            }
        }

        stage('BUILDING OUR IMAGE') {
            steps {
                sh 'docker build -t "$DOCKER_IMAGE:$IMAGE_TAG" -t "$DOCKER_IMAGE:latest" .'
            }
        }

        stage('DEPLOY OUR IMAGE') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub-creds',
                                                  usernameVariable: 'DH_USR',
                                                  passwordVariable: 'DH_PSW')]) {
                    // Per-build Docker config: the login token never persists in jenkins_home
                    sh '''
                        export DOCKER_CONFIG="$WORKSPACE/.docker-config"
                        echo "$DH_PSW" | docker login -u "$DH_USR" --password-stdin
                        docker push "$DOCKER_IMAGE:$IMAGE_TAG"
                        docker push "$DOCKER_IMAGE:latest"
                        docker logout
                    '''
                }
            }
        }

        stage('BUILDING FRONTEND IMAGE') {
            steps {
                // Multi-stage build (frontend/Dockerfile): npm ci -> Angular unit tests (Vitest) -> production build
                // -> unprivileged nginx. A failing frontend test fails this stage, so nothing is pushed.
                sh 'docker build -t "$FRONTEND_IMAGE:$IMAGE_TAG" -t "$FRONTEND_IMAGE:latest" frontend'
            }
        }

        stage('DEPLOY FRONTEND IMAGE') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub-creds',
                                                  usernameVariable: 'DH_USR',
                                                  passwordVariable: 'DH_PSW')]) {
                    sh '''
                        export DOCKER_CONFIG="$WORKSPACE/.docker-config"
                        echo "$DH_PSW" | docker login -u "$DH_USR" --password-stdin
                        docker push "$FRONTEND_IMAGE:$IMAGE_TAG"
                        docker push "$FRONTEND_IMAGE:latest"
                        docker logout
                    '''
                }
            }
        }

        // ------------------------------------------------------------------
        // CD: AWS Learner Lab / EKS (only with DEPLOY=true)
        // "aws-credentials" is a Secret file (the 3-line credentials file of the current Lab session);
        // the AWS CLI, Terraform and kubectl's "aws eks get-token" all read AWS_SHARED_CREDENTIALS_FILE.
        // ------------------------------------------------------------------

        stage('Test AWS Credentials') {
            when { expression { params.DEPLOY } }
            environment {
                AWS_SHARED_CREDENTIALS_FILE = credentials('aws-credentials')
            }
            steps {
                // Fail fast with a clear message when the Lab session (and its token) has expired
                sh '''
                    aws sts get-caller-identity --query Arn --output text || {
                        echo "AWS credentials are invalid or expired: start the Learner Lab and re-upload the 'aws-credentials' Jenkins credential."
                        exit 1
                    }
                '''
            }
        }

        stage('SETUP TERRAFORM') {
            when { expression { params.DEPLOY } }
            environment {
                AWS_SHARED_CREDENTIALS_FILE = credentials('aws-credentials')
            }
            steps {
                dir('terraform') {
                    // Idempotent: creates the cluster on the first run (~15 min), no changes afterwards (~30 s).
                    // State is in S3 (shared with the laptop), locked with the native S3 lock file.
                    sh '''
                        mkdir -p "$TF_PLUGIN_CACHE_DIR"
                        terraform init -input=false -no-color
                        terraform validate -no-color
                        terraform plan -input=false -no-color -out=tfplan
                        terraform apply -input=false -no-color tfplan
                    '''
                }
            }
        }

        stage('UPDATE KUBECONFIG') {
            when { expression { params.DEPLOY } }
            environment {
                AWS_SHARED_CREDENTIALS_FILE = credentials('aws-credentials')
            }
            steps {
                // Per-build kubeconfig in the workspace (never a stale global one)
                sh '''
                    mkdir -p "$(dirname "$KUBECONFIG")"
                    aws eks update-kubeconfig --region "$AWS_DEFAULT_REGION" --name "$CLUSTER_NAME" --kubeconfig "$KUBECONFIG"
                    kubectl get nodes -o wide
                '''
            }
        }

        stage('DEPLOY TO AWS KUBERNETES') {
            when { expression { params.DEPLOY } }
            environment {
                AWS_SHARED_CREDENTIALS_FILE = credentials('aws-credentials')
                MYSQL_ROOT_PW = credentials('mysql-root-password')
                MYSQL_APP_PW  = credentials('mysql-app-password')
            }
            steps {
                sh '''
                    kubectl apply -f k8s/00-namespace.yaml

                    # MySQL Secret from Jenkins credentials (created or updated, never committed).
                    # Passed as 600-mode files rather than --from-literal, so the passwords never
                    # appear in the process list.
                    umask 077
                    mkdir -p "$WORKSPACE/.secrets"
                    printf '%s' "$MYSQL_ROOT_PW" > "$WORKSPACE/.secrets/mysql-root-password"
                    printf '%s' "$MYSQL_APP_PW"  > "$WORKSPACE/.secrets/mysql-password"
                    kubectl -n "$K8S_NAMESPACE" create secret generic mysql-secret \
                        --from-file=mysql-root-password="$WORKSPACE/.secrets/mysql-root-password" \
                        --from-file=mysql-password="$WORKSPACE/.secrets/mysql-password" \
                        --dry-run=client -o yaml | kubectl apply -f -
                    rm -rf "$WORKSPACE/.secrets"

                    # Deploy the images built and pushed by THIS build (workspace copies only, nothing committed)
                    sed -i "s|image: $DOCKER_IMAGE:.*|image: $DOCKER_IMAGE:$IMAGE_TAG|" k8s/app-deployment.yaml
                    sed -i "s|image: $FRONTEND_IMAGE:.*|image: $FRONTEND_IMAGE:$IMAGE_TAG|" k8s/frontend-deployment.yaml
                    grep -n "image: alex077/" k8s/app-deployment.yaml k8s/frontend-deployment.yaml

                    kubectl apply -f k8s/
                    kubectl -n "$K8S_NAMESPACE" rollout status deployment/mysql --timeout=300s
                    kubectl -n "$K8S_NAMESPACE" rollout status deployment/achat-app --timeout=300s
                    kubectl -n "$K8S_NAMESPACE" rollout status deployment/achat-frontend --timeout=300s
                    kubectl -n "$K8S_NAMESPACE" get pods,svc -o wide
                '''
            }
        }

        stage('SMOKE TEST') {
            when { expression { params.DEPLOY } }
            environment {
                AWS_SHARED_CREDENTIALS_FILE = credentials('aws-credentials')
            }
            steps {
                script {
                    env.NODE_IPS = sh(returnStdout: true, script: '''
                        kubectl get nodes -o jsonpath='{range .items[*]}{.status.addresses[?(@.type=="ExternalIP")].address}{" "}{end}'
                    ''').trim()
                }
                // From outside the cluster, through the NodePort and the node security group
                sh '''
                    DEPLOYED=$(kubectl -n "$K8S_NAMESPACE" get deployment achat-app -o jsonpath='{.spec.template.spec.containers[0].image}')
                    echo "Deployed image: $DEPLOYED"
                    test "$DEPLOYED" = "$DOCKER_IMAGE:$IMAGE_TAG"
                    DEPLOYED_FE=$(kubectl -n "$K8S_NAMESPACE" get deployment achat-frontend -o jsonpath='{.spec.template.spec.containers[0].image}')
                    echo "Deployed frontend image: $DEPLOYED_FE"
                    test "$DEPLOYED_FE" = "$FRONTEND_IMAGE:$IMAGE_TAG"

                    for ip in $NODE_IPS; do
                        url="http://$ip:30000/SpringMVC"
                        for i in $(seq 1 24); do
                            if curl -fsS -m 5 "$url/actuator/health/readiness"; then echo; break; fi
                            [ "$i" -eq 24 ] && { echo "Readiness never became UP on $ip"; exit 1; }
                            sleep 5
                        done
                        curl -fsS -m 10 -o /dev/null -w "GET $url/produit/retrieve-all-produits -> HTTP %{http_code}\\n" "$url/produit/retrieve-all-produits"
                        # Per-node metrics port (externalTrafficPolicy: Local): answers only if a pod runs on this node
                        curl -fsS -m 10 -o /dev/null -w "GET http://$ip:30090/SpringMVC/actuator/prometheus -> HTTP %{http_code}\\n" "http://$ip:30090/SpringMVC/actuator/prometheus"
                        # Frontend: nginx health, the Angular app, and the API through nginx's proxy
                        curl -fsS -m 10 -o /dev/null -w "GET http://$ip:30001/healthz -> HTTP %{http_code}\\n" "http://$ip:30001/healthz"
                        curl -fsS -m 10 -o /dev/null -w "GET http://$ip:30001/produits -> HTTP %{http_code}\\n" "http://$ip:30001/produits"
                        curl -fsS -m 10 -o /dev/null -w "GET http://$ip:30001/SpringMVC/actuator/health/readiness -> HTTP %{http_code}\\n" "http://$ip:30001/SpringMVC/actuator/health/readiness"
                    done
                '''
            }
        }

        stage('REGISTER MONITORING TARGET') {
            when { expression { params.DEPLOY } }
            steps {
                // Prometheus (local compose) reads this file (file_sd, refreshed every 30 s): the node IPs
                // change every time the cluster is recreated, so nothing is edited by hand.
                // Port 30090 = achat-metrics Service (externalTrafficPolicy: Local): one target per pod.
                sh '''
                    targets=""
                    for ip in $NODE_IPS; do targets="$targets\\"$ip:30090\\","; done
                    printf '[{"targets":[%s],"labels":{"cluster":"%s","namespace":"%s"}}]\\n' "${targets%,}" "$CLUSTER_NAME" "$K8S_NAMESPACE" > "$MONITORING_TARGETS.tmp"
                    mv "$MONITORING_TARGETS.tmp" "$MONITORING_TARGETS"
                    cat "$MONITORING_TARGETS"
                '''
            }
        }
    }

    // Email notifications (Email Extension plugin, SMTP + "Default Recipients" set in Manage Jenkins > System):
    // FAILED (log attached), FIXED, and DEPLOYED for successful DEPLOY runs. Plain green CI builds send nothing,
    // so a push does not flood the inbox.
    post {
        fixed {
            script {
                // A successful DEPLOY run sends its own "DEPLOYED" mail below
                if (!params.DEPLOY) {
                    sendBuildMail('FIXED')
                }
            }
        }
        failure {
            script {
                sendBuildMail('FAILED')
            }
        }
        success {
            archiveArtifacts artifacts: 'target/achat.jar', fingerprint: true
            script {
                if (params.DEPLOY) {
                    echo "Deployed ${env.DOCKER_IMAGE}:${env.IMAGE_TAG} + ${env.FRONTEND_IMAGE}:${env.IMAGE_TAG} on nodes [${env.NODE_IPS}]: UI http://<node-ip>:30001/ , API http://<node-ip>:30000/SpringMVC/swagger-ui/"
                    sendBuildMail('DEPLOYED')
                }
            }
        }
        // "cleanup" runs after every other post condition ("always" would run before "success"
        // and wipe the workspace before the jar is archived)
        cleanup {
            // Keep the host's disk in check: the build-number tag is on Docker Hub, "latest" stays as layer cache
            sh 'docker image rm "$DOCKER_IMAGE:$IMAGE_TAG" "$FRONTEND_IMAGE:$IMAGE_TAG" || true'
            cleanWs()
        }
    }
}

// HTML notification. $DEFAULT_RECIPIENTS and \${CAUSE} are Email Extension tokens, expanded by the plugin
// (the recipient address lives in Jenkins' configuration, not in this repository).
def sendBuildMail(String status) {
    def deployInfo = "<p>CI only (DEPLOY not ticked): no AWS resources were touched.</p>"
    if (params.DEPLOY) {
        deployInfo = "<p>Deployed <b>${env.DOCKER_IMAGE}:${env.IMAGE_TAG}</b> and <b>${env.FRONTEND_IMAGE}:${env.IMAGE_TAG}</b> " +
                     "to EKS cluster <b>${env.CLUSTER_NAME}</b>, nodes: ${env.NODE_IPS ?: 'n/a'}<br/>" +
                     "UI: http://&lt;node-ip&gt;:30001/ &mdash; API: http://&lt;node-ip&gt;:30000/SpringMVC/swagger-ui/</p>"
    }
    emailext(
        to: '$DEFAULT_RECIPIENTS',
        subject: "[achat] ${status}: ${env.JOB_NAME} #${env.BUILD_NUMBER}",
        mimeType: 'text/html',
        attachLog: status == 'FAILED',
        compressLog: true,
        body: """
            <h3>${env.JOB_NAME} #${env.BUILD_NUMBER}: ${status}</h3>
            <p>\${CAUSE}<br/>
               Branch: ${env.GIT_BRANCH ?: 'n/a'}, commit: ${env.GIT_COMMIT ?: 'n/a'}<br/>
               Duration: ${currentBuild.durationString}</p>
            ${deployInfo}
            <p>Console: <a href="${env.BUILD_URL}console">${env.BUILD_URL}console</a></p>
        """
    )
}
