# Metas

App para acompanhar metas de número, como carga no supino ou nota em provas de inglês, e metas de etapas, como uma lista de cursos e projetos. Você registra o progresso, e o app mostra se o ritmo é suficiente para chegar ao alvo no prazo.

Também acompanha o dia a dia: hábitos, que podem servir a uma meta, humor e horas de sono.

- `backend/`: API em Java com Spring Boot e PostgreSQL.
- `frontend/`: telas em React com TypeScript.
- `docs/`: documento do projeto e guia de publicação.

## Requisitos

- Java 27
- Node 26
- Docker aberto, para o PostgreSQL do desenvolvimento e dos testes

## Desenvolvimento

Em um terminal, o backend. Ele sobe o PostgreSQL sozinho:

```
cd backend
./mvnw spring-boot:run
```

Em outro, o frontend:

```
cd frontend
npm install
npm run dev
```

Abra http://127.0.0.1:5173.

Os dados ficam em um volume do Docker. Para apagar tudo e recomeçar, rode `docker compose down -v` dentro de `backend/`.

## Testes

```
cd backend
./mvnw test
```

```
cd frontend
npm test
```

## Pacote único

O build do frontend grava as telas dentro do backend, e o `.jar` leva tudo junto:

```
cd frontend
npm run build
cd ../backend
./mvnw package
```

O `.jar` não sobe o PostgreSQL. Informe o banco por variáveis de ambiente antes de rodar `java -jar target/metas-0.0.1-SNAPSHOT.jar`:

| Variável | Exemplo |
|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://localhost:5432/metas` |
| `SPRING_DATASOURCE_USERNAME` | `metas` |
| `SPRING_DATASOURCE_PASSWORD` | a senha do seu banco |

O app abre em http://localhost:8080.

## Publicação

O app roda no plano grátis do Render, em um contêiner Docker, com o banco no Neon. Cada envio para a `main` publica a versão nova. O passo a passo, a cópia de segurança e os limites estão em [docs/publicar.md](docs/publicar.md).
