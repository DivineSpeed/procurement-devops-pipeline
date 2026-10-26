# Runtime image for the achat Spring Boot app (Java 8).
# The jar is built beforehand by Maven (Jenkins "ARTIFACT CONSTRUCTION" stage, or `mvn package` locally).
# Pinned to the same Java 8 update the pipeline builds with (8u492).
FROM eclipse-temurin:8u492-b09-jre-alpine-3.23

LABEL org.opencontainers.image.title="achat" \
      org.opencontainers.image.description="Spring Boot achat API (DevOps project GL5-G1)" \
      org.opencontainers.image.source="https://github.com/DivineSpeed/GL5-G1-Achat"

# Non-root user with a numeric UID, so Kubernetes can verify runAsNonRoot
RUN addgroup -S -g 10001 achat && adduser -S -u 10001 -G achat achat

WORKDIR /app
COPY --chown=10001:10001 target/achat.jar app.jar

# Read automatically by the JVM (overridable at runtime, e.g. in Kubernetes next to the memory limit):
#  - explicit heap/metaspace: Java 8's heap ergonomics ignore cgroup v2 limits (Docker Desktop, recent
#    Kubernetes nodes), so -XX:MaxRAMPercentage would size the heap from the whole host. 512m heap + 192m
#    metaspace + threads fit a 768Mi container limit.
#  - exit on OutOfMemoryError so the orchestrator restarts the container instead of keeping a broken JVM
#  - non-blocking entropy source, avoids slow Tomcat startup in containers
ENV JAVA_TOOL_OPTIONS="-Xms256m -Xmx512m -XX:MaxMetaspaceSize=192m -XX:+ExitOnOutOfMemoryError -Djava.security.egd=file:/dev/./urandom"

USER 10001
EXPOSE 8089

# For `docker run` / compose; Kubernetes uses its own probes on the same endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD wget -qO- http://localhost:8089/SpringMVC/actuator/health/liveness || exit 1

# Exec form: java is PID 1 and receives SIGTERM directly (graceful stop)
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
