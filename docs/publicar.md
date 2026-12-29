# Publicar no Render com o banco no Neon

O app roda em um contêiner Docker no Render, com o Java e as telas no mesmo endereço. Os dados ficam em um PostgreSQL no Neon. Os dois no plano grátis, sem cartão, na Virgínia (EUA), porque o Render não tem região no Brasil.

Cada envio para a branch `main` no GitHub publica a versão nova sozinho. Rode os testes antes de enviar: o build do contêiner não roda os testes do backend.

## 1. Banco no Neon

1. Crie um projeto `metas`, com PostgreSQL 18, na região **AWS US East 1 (N. Virginia)**, no plano Free.
2. No **SQL Editor**, rode os dois comandos abaixo. Eles criam o usuário `metas`, ainda sem senha. Ele não tem poder de administrador: só será dono do próprio banco.

   ```sql
   CREATE ROLE metas LOGIN;
   GRANT metas TO CURRENT_USER;
   ```

3. Depois rode este comando **sozinho**, porque criar banco não pode ir junto com outros comandos:

   ```sql
   CREATE DATABASE metas OWNER metas;
   ```

4. Em **Connect**, desligue **Connection pooling**. Anote o endereço do servidor, no formato `ep-...neon.tech`, e o usuário administrador que aparece ali, como `neondb_owner`. O app já controla as próprias conexões, e a criação das tabelas pede conexão direta.
5. Gere no seu gerenciador de senhas uma senha longa, só com letras e números, para o usuário `metas`. Defina essa senha pelo terminal, com o Docker aberto, e não pelo SQL Editor, que guardaria a senha no histórico. O comando pede a senha do administrador, que aparece em **Connect** com **Parameters only** e **Show password**:

   ```powershell
   docker run --rm -it postgres:18 psql "host=HOST_DO_NEON dbname=neondb user=USUARIO_ADMINISTRADOR sslmode=require channel_binding=require"
   ```

   Depois rode o comando abaixo, trocando `SUA_SENHA` pela senha nova. A resposta certa é `ALTER ROLE`. O histórico do terminal some quando o contêiner fecha. O `\password` do psql não serve aqui: ele envia a senha já embaralhada, e o Neon só aceita a senha em texto.

   ```
   ALTER ROLE metas PASSWORD 'SUA_SENHA';
   \q
   ```

As tabelas são criadas pelo próprio app, quando ele inicia pela primeira vez.

## 2. Serviço no Render

1. **New → Blueprint** e escolha este repositório. O Render lê o arquivo [`render.yaml`](../render.yaml).
2. Confira que aparece um só serviço, `metas`, no plano **Free**.
3. Preencha as variáveis:

   | Variável | Valor |
   |---|---|
   | `SPRING_DATASOURCE_URL` | `jdbc:postgresql://HOST_DO_NEON/metas?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory` |
   | `SPRING_DATASOURCE_USERNAME` | `metas` |
   | `SPRING_DATASOURCE_PASSWORD` | a senha do usuário `metas` (passo 5) |

   `verify-full` confere o certificado do Neon, e a senha nunca trafega sem criptografia.

4. Aplique e espere o build terminar. O endereço aparece no painel, no formato `https://metas-xxxx.onrender.com`.
5. Para cada envio publicar sozinho, confira três coisas. Como o repositório é público, o primeiro deploy funciona mesmo sem elas:
   - em **Settings** do serviço, **Git Credentials** mostra a sua conta do GitHub;
   - na mesma página, **Auto-Deploy** está em **On Commit**;
   - em [github.com/apps/render/installations/new](https://github.com/apps/render/installations/new), o app do Render tem acesso a este repositório.

Nunca coloque a senha em commits, capturas de tela ou mensagens. Se precisar mostrar um erro do log, confira antes que ele não tem a senha.

### Abrir e fechar o cadastro

O site nasce com o cadastro fechado: quem já tem conta entra, e ninguém cria outra. Para criar uma conta, inclusive a primeira:

1. Em **Environment** do serviço, crie a variável `REGISTRATION_OPEN` com o valor `true` e salve. O Render reinicia o app.
2. Crie a conta no site.
3. Apague a variável e salve. O cadastro fecha de novo.

O app não recupera senha esquecida, então guarde a sua em um gerenciador de senhas.

## 3. Conferir

- A página abre por HTTPS.
- Nas ferramentas de desenvolvedor do navegador, depois de entrar: o cookie `SESSION` está marcado como `Secure`, e a resposta tem o cabeçalho `Strict-Transport-Security`. Se não estiverem, o app não percebeu que está atrás do HTTPS do Render.
- Com o cadastro aberto, criar conta, criar uma meta, registrar progresso, fechar e abrir de novo: continua conectado.
- Depois de uns 20 minutos sem uso, a primeira abertura demora. Nos testes com os mesmos limites do Render, o app levou cerca de 32 segundos para acordar.

## Cópia de segurança

O Neon grátis só volta o banco até 6 horas atrás. Faça uma cópia de vez em quando, com o Docker aberto. O comando pede a senha e não a grava, e cada cópia leva a data no nome, para uma cópia com defeito não apagar a anterior:

```powershell
docker run --rm -it -v "${HOME}\Backups:/backup" postgres:18 pg_dump "host=HOST_DO_NEON dbname=metas user=metas sslmode=require channel_binding=require" -Fc -f "/backup/metas-$(Get-Date -Format yyyy-MM-dd).dump"
```

O arquivo fica na pasta `Backups`, dentro da sua pasta de usuário. Para restaurar em um banco vazio, trocando `DATA` pela data da cópia:

```powershell
docker run --rm -it -v "${HOME}\Backups:/backup" postgres:18 pg_restore --no-owner -d "host=HOST dbname=BANCO user=USUARIO sslmode=require channel_binding=require" /backup/metas-DATA.dump
```

## Limites dos planos grátis

- **Render:** o app dorme depois de 15 minutos sem uso e acorda no próximo acesso. As 750 horas por mês e a cota de tráfego são divididas com os outros serviços grátis da conta. Se acabarem, os serviços param até o mês seguinte, sem cobrança. Também não dá para enviar email pelas portas comuns.
- **Neon:** 1 GB de dados e 100 horas de processamento por mês. O banco dorme junto com o app.
- O limite de tentativas de login fica na memória do app e recomeça quando ele dorme.

## Se algo der errado

- **O deploy falhou:** leia o log no painel do Render. `password authentication failed` é senha ou usuário errado; `Connection refused` ou `UnknownHost` é endereço errado.
- **O envio não publicou:** confira o passo 5 da parte 2. Enquanto isso, publique com **Manual Deploy → Deploy latest commit**. Não use **Deploy a specific commit**: essa opção desliga o Auto-Deploy.
- **Versão nova com defeito:** desfaça o commit com `git revert` e envie de novo. O Render publica a versão corrigida.
- **Dados apagados por engano:** o Neon volta até 6 horas, em **Restore**. Passou disso, só a cópia de segurança.
