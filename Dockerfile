# Telas: o build do React grava em backend/src/main/resources/static.
FROM node:26-slim AS frontend
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM eclipse-temurin:27-jdk AS backend
WORKDIR /build/backend
COPY backend/.mvn/ .mvn/
COPY backend/mvnw backend/pom.xml ./
RUN ./mvnw -B -ntp dependency:go-offline
COPY backend/src/ src/
COPY --from=frontend /build/backend/src/main/resources/static/ src/main/resources/static/
# Os testes usam Docker, que não existe aqui. Eles rodam antes do envio ao GitHub.
RUN ./mvnw -B -ntp package -DskipTests \
    && cp target/metas-*.jar app.jar \
    && java -Djarmode=tools -jar app.jar extract --destination /app

FROM eclipse-temurin:27-jre
RUN useradd --system --uid 10001 app
WORKDIR /app
COPY --from=backend /app/ ./
# Memória e processador da hospedagem são poucos: iniciar rápido vale mais que otimizar o código.
ENV JAVA_TOOL_OPTIONS="-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xmx200m"
# Inicia o app uma vez, sem banco, só para gravar o cache que acelera os próximos inícios.
RUN java -XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh \
    -Dspring.datasource.url=jdbc:postgresql://127.0.0.1:1/treino \
    -Dspring.flyway.enabled=false \
    -Dspring.jpa.hibernate.ddl-auto=none \
    -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
    -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect \
    -jar app.jar \
    && rm -rf /tmp/*
# Ninguém cria conta no site publicado. Para abrir o cadastro, defina REGISTRATION_OPEN=true na hospedagem.
ENV REGISTRATION_OPEN=false
USER 10001
ENTRYPOINT ["java", "-XX:AOTCache=app.aot", "-jar", "app.jar"]
