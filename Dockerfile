FROM node:24-alpine AS frontend
WORKDIR /web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm test && npm run build

FROM maven:3.9-eclipse-temurin-21 AS backend
WORKDIR /project
COPY pom.xml .
COPY src/ src/
COPY --from=frontend /web/dist/ web/dist/
RUN mvn -B package

FROM eclipse-temurin:21-jre-alpine
WORKDIR /opt/cove
RUN addgroup -S cove && adduser -S -G cove cove && mkdir data && chown cove:cove data
COPY --from=backend /project/target/ledger-1.0.0.jar cove.jar
USER cove
EXPOSE 8080
ENTRYPOINT ["java","-jar","cove.jar"]
