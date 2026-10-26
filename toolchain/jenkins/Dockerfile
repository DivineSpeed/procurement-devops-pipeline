# Custom Jenkins controller for the achat pipeline.
# Jenkins itself runs on JDK 21; the project (Spring Boot 2.5.3, Java 8) is built with JDK 8 + Maven.
# Also bundles the docker CLI (host daemon via mounted socket), Terraform, AWS CLI v2 and kubectl.
# Versions are pinned for reproducibility (each one released at least 2 weeks before 26/10/2026).

ARG JENKINS_VERSION=2.580.1
ARG TEMURIN8_TAG=8u492-b09-jdk
ARG MAVEN_TAG=3.9.16-eclipse-temurin-8
ARG DOCKER_CLI_TAG=29.9.0-cli

FROM eclipse-temurin:${TEMURIN8_TAG} AS jdk8
FROM maven:${MAVEN_TAG} AS maven
FROM docker:${DOCKER_CLI_TAG} AS dockercli

FROM jenkins/jenkins:${JENKINS_VERSION}-lts-jdk21

# Terraform >= 1.10 is required for the S3 backend's native lock file (use_lockfile)
ARG TERRAFORM_VERSION=1.16.5
ARG AWSCLI_VERSION=2.37.11
# kubectl 1.35 works with EKS 1.34 to 1.36 (one minor version of skew either way)
ARG KUBECTL_VERSION=1.35.9

USER root

RUN apt-get update \
 && apt-get install -y --no-install-recommends unzip \
 && rm -rf /var/lib/apt/lists/*

# JDK 8 + Maven, used by the pipeline's Maven stages (JAVA_HOME=$JDK8_HOME)
COPY --from=jdk8 /opt/java/openjdk /opt/java/jdk8
COPY --from=maven /usr/share/maven /opt/maven

# Docker CLI + buildx/compose plugins (static binaries); the daemon is the host's, via the socket
COPY --from=dockercli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=dockercli /usr/local/libexec/docker/cli-plugins /usr/local/libexec/docker/cli-plugins

# Terraform, checked against HashiCorp's SHA256SUMS
RUN set -eux; cd /tmp; \
    curl -fsSLO "https://releases.hashicorp.com/terraform/${TERRAFORM_VERSION}/terraform_${TERRAFORM_VERSION}_linux_amd64.zip"; \
    curl -fsSLO "https://releases.hashicorp.com/terraform/${TERRAFORM_VERSION}/terraform_${TERRAFORM_VERSION}_SHA256SUMS"; \
    grep "terraform_${TERRAFORM_VERSION}_linux_amd64.zip" "terraform_${TERRAFORM_VERSION}_SHA256SUMS" | sha256sum -c -; \
    unzip -o "terraform_${TERRAFORM_VERSION}_linux_amd64.zip" terraform -d /usr/local/bin; \
    rm -f terraform_*

# AWS CLI v2
RUN set -eux; cd /tmp; \
    curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64-${AWSCLI_VERSION}.zip" -o awscliv2.zip; \
    unzip -q awscliv2.zip; \
    ./aws/install; \
    rm -rf aws awscliv2.zip

# kubectl, checked against the published sha256
RUN set -eux; cd /tmp; \
    curl -fsSLO "https://dl.k8s.io/release/v${KUBECTL_VERSION}/bin/linux/amd64/kubectl"; \
    curl -fsSLO "https://dl.k8s.io/release/v${KUBECTL_VERSION}/bin/linux/amd64/kubectl.sha256"; \
    echo "$(cat kubectl.sha256)  kubectl" | sha256sum -c -; \
    install -m 0755 kubectl /usr/local/bin/kubectl; \
    rm -f kubectl kubectl.sha256

ENV JDK8_HOME=/opt/java/jdk8 \
    MAVEN_HOME=/opt/maven \
    PATH="/opt/maven/bin:${PATH}"

USER jenkins

# Plugins preinstalled at build time (the setup wizard still runs, for the admin account)
COPY --chown=jenkins:jenkins plugins.txt /usr/share/jenkins/ref/plugins.txt
RUN jenkins-plugin-cli --plugin-file /usr/share/jenkins/ref/plugins.txt
