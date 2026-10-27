// CI/CD pipeline for the achat project (branch feature/Mohamed).
// Runs on the custom Jenkins image (toolchain/jenkins/Dockerfile): JDK 8 + Maven for the build,
// docker CLI on the host daemon, Terraform, AWS CLI and kubectl.
// Stage names follow the course's reference pipeline.

pipeline {
    agent any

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
        DOCKER_IMAGE = 'alex077/achat'
        IMAGE_TAG    = "${env.BUILD_NUMBER}"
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
    }

    post {
        success {
            archiveArtifacts artifacts: 'target/achat.jar', fingerprint: true
        }
        // "cleanup" runs after every other post condition ("always" would run before "success"
        // and wipe the workspace before the jar is archived)
        cleanup {
            // Keep the host's disk in check: the build-number tag is on Docker Hub, "latest" stays as layer cache
            sh 'docker image rm "$DOCKER_IMAGE:$IMAGE_TAG" || true'
            cleanWs()
        }
    }
}
