FROM maven:3.9-eclipse-temurin-17 AS build
ARG SERVICE
WORKDIR /workspace
COPY pom.xml ./
COPY services ./services
RUN mvn -pl services/${SERVICE} -am -DskipTests package

FROM eclipse-temurin:17-jre-alpine
ARG SERVICE
WORKDIR /app
RUN addgroup -S habbo && adduser -S habbo -G habbo
COPY --from=build /workspace/services/${SERVICE}/target/*.jar /app/app.jar
USER habbo
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
