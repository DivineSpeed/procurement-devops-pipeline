# Procurement DevOps Pipeline

**One `git push` builds, tests, analyses, packages and deploys a full-stack procurement app to AWS EKS, with no manual step.**

![Jenkins](https://img.shields.io/badge/Jenkins-2.580-D24939?logo=jenkins&logoColor=white)
![Terraform](https://img.shields.io/badge/Terraform-1.16-844FBA?logo=terraform&logoColor=white)
![Kubernetes](https://img.shields.io/badge/Kubernetes-EKS_1.36-326CE5?logo=kubernetes&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2_images-2496ED?logo=docker&logoColor=white)
![SonarQube](https://img.shields.io/badge/SonarQube-gate_passed-4E9BCD?logo=sonarqube&logoColor=white)
![Prometheus](https://img.shields.io/badge/Prometheus-Grafana-E6522C?logo=prometheus&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-2.5-6DB33F?logo=springboot&logoColor=white)

![All 17 pipeline stages passing in Jenkins](docs/images/jenkins-pipeline.png)

## Highlights

- **17-stage Jenkins pipeline**, triggered by a GitHub webhook: 21 minutes from push to live app when the cluster has to be created, about 9 when it already exists.
- **Infrastructure as code:** Terraform creates the VPC, the EKS cluster and its nodes (12 AWS resources). A separate job destroys everything to keep costs down.
- **Quality gate that blocks releases:** if SonarQube rejects the build, nothing is published or deployed.
- **140 backend tests** with 100% coverage of the services and mappers, plus 23 frontend tests that run inside the image build.
- **Monitoring that configures itself:** the pipeline registers each new cluster in Prometheus, and the Grafana dashboards are provisioned from files.
- **No secrets in Git:** credentials are injected by Jenkins only in the stages that need them.

## Architecture

![A git push triggers Jenkins, which checks, publishes and deploys the app to AWS EKS, monitored by Prometheus and Grafana](docs/images/architecture.svg)

## The pipeline

| Phase | Stages |
|---|---|
| **Build and test** | checkout → clean → package → unit and integration tests |
| **Quality** | SonarQube analysis → quality gate |
| **Publish** | jar to Nexus → backend and frontend images to Docker Hub |
| **Provision** | check AWS credentials → Terraform plan and apply → kubeconfig |
| **Deploy** | apply the Kubernetes manifests → wait for the rollouts → smoke test from outside the cluster |
| **Observe** | register the new pods in Prometheus → send an email report |

See [`Jenkinsfile`](Jenkinsfile) for the pipeline and [`Jenkinsfile.destroy`](Jenkinsfile.destroy) for the teardown job.

## Screenshots

**The full stack running on EKS: two nodes, two replicas of the API and frontend, and MySQL**
![kubectl output listing the nodes, pods, services and deployments](docs/images/k8s-resources.png)

**Self-healing: a deleted pod is replaced and ready again within seconds**
![Kubernetes recreating a deleted pod](docs/images/k8s-self-healing.png)

**The managed node group created by Terraform**
![EKS nodes in the AWS console](docs/images/eks-nodes.png)

**JVM metrics of a running pod in Grafana**
![Grafana JVM dashboard](docs/images/grafana-jvm.png)

<details>
<summary><b>More: network, monitoring targets, quality gate, teardown</b></summary>

**The VPC, with two public subnets in different availability zones**
![AWS VPC resource map](docs/images/aws-vpc.png)

**Prometheus targets, one per pod**
![Prometheus targets](docs/images/prometheus-targets.png)

**SonarQube quality gate**
![SonarQube quality gate passed](docs/images/sonarqube-gate.png)

**The teardown job, which destroys all the AWS resources**
![Teardown pipeline in Jenkins](docs/images/jenkins-teardown.png)

</details>

## Design choices

| Choice | Why |
|---|---|
| Explicit JVM heap in the image | Java 8 ignores cgroup v2 limits: it was sizing a 5.9 GB heap inside a 768 MB container |
| Separate metrics port with `externalTrafficPolicy: Local` | each Prometheus target is exactly one pod, instead of a random one behind the load balancing |
| Readiness checks the database, liveness does not | a database outage stops traffic to the API without restarting healthy pods |
| ngrok only accepts `POST /github-webhook/` | Jenkins receives webhooks without exposing its interface to the internet |
| Non-root containers, all capabilities dropped | limits the damage if a container is compromised |
| NodePort services, no NAT gateway or load balancer | keeps the cluster at about $0.18 per hour and lets `terraform destroy` finish cleanly |

## Run it

### The app only

Requires Docker, JDK 8 and Maven (or the included `mvnw`).

```bash
mvn -B clean package
docker build -t achat:local .
docker build -t achat-frontend:local frontend

docker network create achat-local
docker run -d --name achat-mysql --network achat-local \
  -e MYSQL_ALLOW_EMPTY_PASSWORD=yes -e MYSQL_DATABASE=achatdb mysql:8.0
docker run -d --name achat-app --network achat-local -p 8089:8089 \
  -e SPRING_DATASOURCE_URL="jdbc:mysql://achat-mysql:3306/achatdb?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC" \
  achat:local
docker run -d --name achat-frontend --network achat-local -p 8090:8080 \
  -e NGINX_RESOLVER=127.0.0.11 -e BACKEND_HOST=achat-app:8089 achat-frontend:local
```

- App: http://localhost:8090
- Swagger UI: http://localhost:8089/SpringMVC/swagger-ui/
- Demo data: `./scripts/seed-demo-data.ps1` (PowerShell)

### The full pipeline

<details>
<summary><b>Setup steps</b></summary>

Requires Docker with about 8 GB of memory, an AWS account, a Docker Hub account and, for the webhook, an ngrok account.

1. **Start the toolchain**
   ```bash
   cd toolchain
   cp .env.example .env        # ngrok token and domain
   docker compose --profile monitoring --profile tunnel up -d
   ```
   Jenkins runs on port 8080, SonarQube on 9000, Nexus on 8081, Prometheus on 9090 and Grafana on 3000.

2. **Create the Jenkins credentials**

   | ID | Content |
   |---|---|
   | `sonar-token` | SonarQube analysis token |
   | `nexus-creds` | Nexus deployment user |
   | `dockerhub-creds` | Docker Hub user and access token |
   | `aws-credentials` | AWS credentials file (secret file) |
   | `mysql-root-password`, `mysql-app-password` | passwords for the cluster database |

3. **Adapt the names to your accounts:** the S3 state bucket in `terraform/backend.tf`, and the Docker Hub images in `Jenkinsfile` and `k8s/`. The Terraform code uses the `LabRole` of AWS Learner Lab; with a regular account, replace it with your own EKS roles.

4. **Create two pipeline jobs** from this repository: one using `Jenkinsfile`, one using `Jenkinsfile.destroy`. Untick `DEPLOY` for a run without AWS.

5. **Run the destroy job** when you are done, so the cluster stops costing money.

</details>

## Project structure

```
├── Jenkinsfile            CI/CD pipeline
├── Jenkinsfile.destroy    teardown job
├── terraform/             VPC, EKS cluster and nodes, remote state in S3
├── k8s/                   manifests for the API, frontend and MySQL
├── toolchain/             Docker Compose: Jenkins, SonarQube, Nexus, Prometheus, Grafana, ngrok
├── src/                   Spring Boot API
├── frontend/              Angular app served by nginx
└── scripts/               demo data
```
