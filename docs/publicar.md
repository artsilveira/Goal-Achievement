# Publicar no Render com o banco no Neon

O app roda em um contêiner Docker no Render, com o Java e as telas no mesmo endereço. Os dados ficam em um PostgreSQL no Neon. Os dois no plano grátis, sem cartão, na Virgínia (EUA), porque o Render não tem região no Brasil.

Cada envio para a branch `main` no GitHub publica a versão nova sozinho. Rode os testes antes de enviar: o build do contêiner não roda os testes do backend.

## 1. Banco no Neon

1. Crie um projeto `metas`, com PostgreSQL 18, na região **AWS US East 1 (N. Virginia)**, no plano Free.
2. Gere no seu gerenciador de senhas uma senha longa, só com letras e números.
3. No **SQL Editor**, rode os dois comandos abaixo, trocando `SUA_SENHA`. O usuário `metas` não tem poder de administrador: ele só é dono do próprio banco.

   ```sql
   CREATE ROLE metas LOGIN PASSWORD 'SUA_SENHA';
   GRANT metas TO CURRENT_USER;
   ```

4. Depois rode este comando **sozinho**, porque criar banco não pode ir junto com outros comandos:

   ```sql
   CREATE DATABASE metas OWNER metas;
   ```

5. Em **Connect**, desligue **Connection pooling** e copie só o endereço do servidor, no formato `ep-...neon.tech`. O app já controla as próprias conexões, e a criação das tabelas pede conexão direta.

As tabelas são criadas pelo próprio app, quando ele inicia pela primeira vez.

## 2. Serviço no Render

1. **New → Blueprint** e escolha este repositório. O Render lê o arquivo [`render.yaml`](../render.yaml).
2. Confira que aparece um só serviço, `metas`, no plano **Free**.
3. Preencha as variáveis:

   | Variável | Valor |
   |---|---|
   | `SPRING_DATASOURCE_URL` | `jdbc:postgresql://HOST_DO_NEON/metas?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory` |
   | `SPRING_DATASOURCE_USERNAME` | `metas` |
   | `SPRING_DATASOURCE_PASSWORD` | a senha do passo 2 |

   `verify-full` confere o certificado do Neon, e a senha nunca trafega sem criptografia.

4. Aplique e espere o build terminar. O endereço aparece no painel, no formato `https://metas-xxxx.onrender.com`.

Nunca coloque a senha em commits, capturas de tela ou mensagens. Se precisar mostrar um erro do log, confira antes que ele não tem a senha.

## 3. Conferir

- A página abre por HTTPS.
- Criar conta, criar uma meta, registrar progresso, fechar e abrir de novo: continua conectado.
- Depois de uns 20 minutos sem uso, a primeira abertura demora. Nos testes com os mesmos limites do Render, o app levou cerca de 32 segundos para acordar.

## Cópia de segurança

O Neon grátis só volta o banco até 6 horas atrás. Faça uma cópia de vez em quando, com o Docker aberto. O comando pede a senha e não a grava:

```powershell
docker run --rm -it -v "${HOME}\Backups:/backup" postgres:18 pg_dump "host=HOST_DO_NEON dbname=metas user=metas sslmode=require" -Fc -f /backup/metas.dump
```

O arquivo fica em `Backups\metas.dump`, na sua pasta de usuário. Para restaurar em um banco vazio:

```powershell
docker run --rm -it -v "${HOME}\Backups:/backup" postgres:18 pg_restore --no-owner -d "host=HOST dbname=BANCO user=USUARIO sslmode=require" /backup/metas.dump
```

## Limites dos planos grátis

- **Render:** o app dorme depois de 15 minutos sem uso e acorda no próximo acesso. As 750 horas por mês e a cota de tráfego são divididas com os outros serviços grátis da conta. Se acabarem, os serviços param até o mês seguinte, sem cobrança. Também não dá para enviar email pelas portas comuns.
- **Neon:** 1 GB de dados e 100 horas de processamento por mês. O banco dorme junto com o app.
- O limite de tentativas de login fica na memória do app e recomeça quando ele dorme.

## Se algo der errado

- **O deploy falhou:** leia o log no painel do Render. `password authentication failed` é senha ou usuário errado; `Connection refused` ou `UnknownHost` é endereço errado.
- **Versão nova com defeito:** desfaça o commit com `git revert` e envie de novo. O Render publica a versão corrigida.
- **Dados apagados por engano:** o Neon volta até 6 horas, em **Restore**. Passou disso, só a cópia de segurança.
