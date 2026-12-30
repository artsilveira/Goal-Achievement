# App de metas: documento do projeto

Data: 2026-12-18. Situação: aguardando aprovação. O nome do app ainda não foi escolhido.

Itens marcados com **(escolha minha)** foram decididos por quem escreveu o documento e podem ser trocados.

## 1. Para que serve

O app responde a uma pergunta: **"no ritmo em que estou, chego lá a tempo?"**

A pessoa cria metas com ponto de partida, alvo e prazo, registra o progresso e recebe, de forma visual, a comparação entre o ritmo real e o necessário. A ideia nasceu de três metas reais: supino com 40 kg de cada lado, inglês fluente e ser dev.

Depois o app passou a acompanhar também o dia a dia: hábitos, humor e sono. **Hábito é o que a pessoa faz no dia, e meta é aonde isso leva.** Os dois ficam no mesmo app porque um explica o outro. **(pedido do usuário)**

O segundo motivo do projeto é ganhar experiência com Spring Boot construindo algo de verdade.

### Objetivos

- Aceitar qualquer meta que caiba em números ou em etapas.
- Mostrar de relance quais metas estão atrasadas.
- Responder a cada registro com um feedback específico, inclusive quando o valor piora.
- Registrar progresso pelo celular em poucos toques, no meio do treino.
- Registrar o dia inteiro, com hábitos, humor e sono, em uma tela só.

### Fora da primeira versão

- Ficha de treino completa (séries, repetições, outros exercícios). Registra-se só a carga do exercício da meta.
- Provas de inglês dentro do app. A pessoa faz a prova fora e registra a nota.
- Notificações, app nativo, uso sem internet, modo escuro, compartilhar metas.
- Recuperar senha por email. **(escolha minha)** Consequência: quem esquecer a senha perde o acesso até isso existir.
- Rever anos anteriores. Os dados continuam guardados. **(escolha minha)**

### O que faria o app dar errado mesmo funcionando

- Desanimar a pessoa por causa de um único dia ruim.
- Dar mensagens genéricas, que serviriam para qualquer meta.
- Exigir tanto preenchimento que ela pare de registrar.

## 2. Conceitos

| Conceito | O que é |
|---|---|
| **Meta** | Nome, data de início, prazo e tipo: número ou etapas. O tipo não muda depois de criada. |
| **Medida** | Só em metas de número. Nome, unidade, valor de partida e alvo. Uma meta tem de 1 a 5 medidas. |
| **Registro** | Valor de uma medida em uma data, com observação opcional de até 80 caracteres. |
| **Etapa** | Só em metas de etapas. Nome, ordem e data de conclusão, vazia enquanto não for concluída. |
| **Hábito** | O que a pessoa faz no dia a dia. Nome, início, último dia opcional e, se quiser, a meta a que serve. |
| **Dia feito** | Dia em que o hábito foi feito. Não tem valor: foi feito ou não foi. |
| **Humor** | Como foi o dia, em 5 níveis: muito mal, mal, neutro, bem e muito bem. |
| **Sono** | Horas dormidas na noite que terminou naquele dia, de meia em meia hora. |

Como as três metas de origem ficam:

- **Supino:** 1 medida (carga de cada lado, kg, de 30 para 40).
- **Inglês:** 3 medidas (gramática de 60 para 80, vocabulário de 50 para 80, listening de 55 para 80). Fala pode entrar como uma quarta, com nota dada pela própria pessoa.
- **Dev:** 12 etapas. Todas valem igual.

Regras:

- O alvo pode ser **menor** que a partida (ir de 90 para 80 kg). "Melhor" significa sempre "mais perto do alvo, no sentido da meta".
- Há no máximo **um registro por medida por dia**. Registrar de novo no mesmo dia substitui o valor e a observação.
- Aceita-se registro com data passada, entre o início da meta e hoje. Datas futuras são recusadas.
- Registros podem ser corrigidos e excluídos, tocando neles na lista. A correção muda o valor e a observação; para mudar o dia, é excluir e registrar de novo. Uma etapa é concluída com a data de hoje e pode ser reaberta.
- Hábito, humor e sono não mudam o ritmo de nenhuma meta. Registrar progresso em uma meta também não marca o hábito. **(escolha minha)**
- Um hábito vale do início até o último dia, se houver um. Fora desse período o dia não conta como falta e não pode ser marcado.
- Parar um hábito guarda o histórico. Os dias feitos depois do último dia somem das telas, mas voltam se a data mudar. Excluir apaga tudo.
- Excluir uma meta não apaga os hábitos ligados a ela. Eles passam a existir sozinhos.
- Humor e sono são independentes: dá para registrar um sem o outro, e limpar cada um.
- O início pode ser no passado ou no futuro. Antes do início, a meta mostra "Começa em 1º de janeiro" e não aceita registros.
- "Hoje" é sempre calculado no fuso `America/Sao_Paulo`. **(escolha minha)**

## 3. Cálculo do ritmo

Tudo é calculado na hora a partir dos registros. Nada disso fica gravado no banco.

| Nome | Fórmula |
|---|---|
| Tempo decorrido `t` | dias desde o início ÷ dias entre início e prazo, limitado entre 0 e 1 |
| Valor atual | melhor registro dos últimos 28 dias; sem nenhum, o registro mais recente; sem registros, a partida |
| Progresso `p` (número) | (atual − partida) ÷ (alvo − partida) |
| Progresso `p` (etapas) | concluídas ÷ total |
| Valor esperado hoje | partida + (alvo − partida) × `t` |
| Projeção no prazo | partida + (atual − partida) ÷ `t` |
| Necessário por mês | (alvo − atual) ÷ (dias restantes ÷ 30,44) |
| Data equivalente | início + `p` × duração; em meta batida ou encerrada, `p` usa o melhor valor. Em etapas, entre o prazo da última concluída e o da próxima, é hoje; atrás do ritmo, é o prazo que passou |
| Diferença em semanas | (`p` − `t`) × duração em dias ÷ 7. Em etapas, vai de hoje até a data equivalente |
| Prazo da próxima etapa | início + (concluídas + 1) ÷ total × duração |

**Situação** de cada medida ou meta de etapas, nesta ordem: **(limites são escolha minha)**

1. **Batida:** algum registro já alcançou o alvo, ou todas as etapas foram concluídas. Não volta atrás se um registro posterior for pior, mas é reavaliada se o alvo, as medidas ou as etapas mudarem.
2. **Encerrada:** o prazo passou sem bater.
3. **No ritmo:** `p` e `t` diferem em até 0,04, cerca de 2 semanas em uma meta de um ano.
4. **Adiante do ritmo** ou **atrás do ritmo**, conforme o sinal da diferença.

Em metas de etapas, **atrás** é quando o prazo da próxima etapa já passou, e **adiante** é quando `p` passa de `t` em mais de 0,04. As etapas andam aos saltos, e a comparação direta com `t` marcaria atraso em quem está em dia.

A situação de uma meta com várias medidas é a da medida mais atrasada. A meta só é batida quando todas as medidas forem.

A **projeção** só aparece depois de 28 dias do início, com pelo menos 2 registros e `p` maior que zero. Antes disso ela oscila demais. Se a projeção passa do alvo, o texto é "chega antes do prazo".

O **necessário por mês** só aparece com 30 dias ou mais pela frente. Perto do prazo, o texto vira "Faltam 2 kg até 31 de dezembro".

### Exemplos para os testes

Início 01/01/2027, prazo 31/12/2027, hoje 15/06/2027 (`t` = 0,4533).

| Caso | Esperado | Projeção | Por mês | Semanas | Situação |
|---|---|---|---|---|---|
| Supino 30→40, atual 33 | 34,5 | 36,6 | 1,1 | −8 | atrás |
| Supino, atual 34 | 34,5 | 38,8 | 0,9 | −3 | atrás |
| Supino, atual 34,5 | 34,5 | 39,9 | 0,8 | 0 | no ritmo |
| Supino, atual 36 | 34,5 | passa do alvo | 0,6 | +8 | adiante |
| Gramática 60→80, atual 64 | 69,1 | 68,8 | 2,4 | −13 | atrás |
| Vocabulário 50→80, atual 64 | 63,6 | passa do alvo | 2,4 | +1 | no ritmo |
| Listening 55→80, atual 68 | 66,3 | passa do alvo | 1,8 | +3 | adiante |
| Peso 90→80, atual 86 | 85,5 | 81,2 | −0,9 | −3 | atrás |
| Dev, 6 de 12 etapas | 5,4 etapas | não se aplica | não se aplica | +2 | adiante |

## 4. Feedback

O tom é direto e sem bronca. Vermelho indica atraso em relação ao ritmo, nunca um dia ruim. Os textos evitam concordar em gênero com o nome da meta, que é digitado pela pessoa.

### Logo depois de registrar

Compara o novo valor com o valor atual de antes do registro.

| Caso | Mensagem |
|---|---|
| Melhorou, ainda atrás | "Subiu 1 kg. Agora falta 0,5 kg para voltar ao ritmo. Para bater 40 em dezembro, suba cerca de 0,9 kg por mês." |
| Melhorou e está no ritmo | "Subiu 1,5 kg e voltou ao ritmo. Para bater 40 em dezembro, suba cerca de 0,8 kg por mês." Se já estava no ritmo, "segue no ritmo" no lugar de "voltou ao ritmo". |
| Melhorou e está adiante | "Subiu 3 kg e passou 1,5 kg do ritmo." e o necessário por mês |
| Igual | "Igual ao seu melhor recente." e a distância do ritmo |
| Piorou | "Hoje foram 3 kg a menos. Um dia só não muda seu ritmo: seu melhor recente continua 33 kg. Se isso durar 3 semanas, você recebe um aviso." |
| Bateu o alvo | "Meta batida! Você chegou a 40 kg mais de 6 meses antes do prazo." |

Em metas que descem, "subiu" e "suba" viram "baixou" e "baixe", e "a menos" vira "a mais". Sem unidade, aparece só o número. O mês do prazo leva o ano quando não for o atual. Registro com data passada mostra só a mensagem do dia a dia, abaixo.

### No dia a dia, ao abrir a meta

Vale a primeira condição verdadeira:

1. **Batida** ou **encerrada**. Encerrada mostra onde chegou e oferece mudar o prazo.
2. **Sem registro há 30 dias ou mais**, contando do último registro ou, se não houver, do início: "Faz 5 semanas sem registro. O ritmo pode estar desatualizado."
3. **Queda persistente:** há 3 ou mais registros depois do melhor valor da medida, todos piores que ele, e o primeiro deles tem 21 dias ou mais. "Abaixo de 33 kg há 3 semanas. Se fizer sentido, ajuste o alvo ou o prazo."
4. **Sem avanço:** o melhor valor não melhora há 42 dias ou mais. "Sem avanço há 2 meses." e a distância do ritmo.
5. **Distância do ritmo** e quanto falta por mês.

As condições 2 a 4 valem só para metas de número. Em etapas: "2 semanas adiante do ritmo. Conclua a próxima até 1º de agosto para manter o ritmo."

## 5. Telas

O menu tem três itens fixos: Hoje, Mês e Metas. Fica embaixo no celular, perto do polegar, e na lateral no computador. Antes, cada meta era uma aba, e com cinco metas o menu ocupava várias linhas ou sumia para o lado. **(pedido do usuário)**

### Hoje (tela inicial)

```
 Quarta, 30 de dezembro       Editar

              S  D  S  T   Hoje
             26 27 28 29  2 de 5
 Ler          █  █  ░  ░   [✓]
 para 12 livros
 Beber água   █  █  ░  █   [ ]

 Sono         ▅  ▆  ▅  ▆
 [ − ]        7 h 30       [ + ]
 Humor        ·  ˙  ·  ˙
 [ :( ] [ :/ ] [ :| ] [ :) ] [ :D ]

 12 livros está 9 semanas atrás do ritmo
 ██████░░░░░░│░░░░░░░░░░░░░░░░░░░░
 O traço é hoje. As outras metas estão no ritmo.
 [ Registrar progresso ]
```

Junta o que se registra todo dia. É um quadro: cada linha é um hábito, o sono ou o humor, e a última coluna é hoje, onde tudo se marca. **(pedido do usuário; o desenho é escolha minha, aprovado em uma proposta clicável)**

- Os dias anteriores ficam ao lado, para dar contexto a quem marca: 14 no computador, 6 no celular e 4 nos celulares mais estreitos.
- Um toque marca o hábito, outro desmarca. Só aparecem os hábitos que valem naquele dia, cada um com a meta a que serve.
- Tocar de novo no mesmo humor limpa.
- O primeiro toque no sono registra 8 horas, e os seguintes mudam meia hora. Cada toque é salvo sozinho, sem botão de salvar.
- No fim, uma frase fala da medida mais atrasada, com a barra da meta, e resume as outras metas. **Registrar progresso** pergunta em qual meta e abre o registro nela. Com uma opção só, vai direto.
- Tocar em uma data no alto do quadro abre a mesma tela naquele dia, para o que se esqueceu de marcar. Os dias mais antigos se corrigem pela tela Mês.
- Os quadros de resumo do Habit Tracker não vieram: a tela responde "o que falta hoje?", e não "quanto somei?".

### Hábitos

Abre por "Editar hábitos" na tela Hoje ("Editar", no celular). Responde "eu faço isso com frequência?". Era a tela Frequência, com um quadro por meta. Os dias marcados nela viraram hábitos ligados às mesmas metas. **(pedido do usuário; os detalhes são escolha minha)**

- Progresso e frequência são coisas diferentes: quem lê todo dia conclui um livro por mês.
- Uma frase diz se hoje já foi, qual foi a última vez e quantos dos últimos 28 dias foram feitos, com a média por semana. Hábito mais novo conta desde o início.
- O quadro mostra 26 semanas, de domingo a sábado, e é só para olhar. Um ano não caberia no celular.
- O verde é um só, sem tons: o dia foi feito ou não foi. Dias antes do início aparecem só com contorno, porque não são falta.
- Não há sequência de dias seguidos nem vermelho. Perder uma sequência longa por um dia ruim desanima, o que a seção 1 quer evitar.
- Os hábitos que pararam ficam no fim, sem quadro.
- Criar pede nome, meta (opcional) e início, que pode ser no futuro. Editar muda nome, meta e último dia.

### Mês

```
 Junho de 2027            ‹  ›
 1    5   [10]  15   20   25   30
 Ler                    12 de 15
 ██░█████░██░██░▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯
 Humor                bem no alto
  · ·   · · ·
     · ·     ·
 Sono             média de 7,1 h
 ▅▆▅▇▅▃▅▆▅▅▆▇▅▅▆
 ┌─────────────────────────────┐
  Quinta, 10 de junho
  Fez: Ler e Treinar.
  Dormiu 7 h 30. Humor: bem.
  ‹  ›  [ Corrigir este dia ]
 └─────────────────────────────┘
```

- Hábitos, humor e sono usam a mesma coluna para o mesmo dia. Assim dá para ver, de cima a baixo, se uma noite ruim veio com humor baixo e hábitos sem fazer. **(escolha minha)**
- Cada hábito conta os dias feitos entre os que já valiam no mês, sem contar o futuro.
- O humor é um ponto por dia, mais alto quando melhor. Um dia sem registro deixa um vão, e não um valor inventado.
- O verde é só para hábito feito. Humor e sono são cinza, para não parecerem acerto ou erro.
- O dia escolhido aparece escuro na régua, no humor e no sono, e com contorno nos hábitos.
- Tocar em uma coluna, ou nos botões de dia, mostra o resumo daquele dia e leva a corrigi-lo.

### Metas

Lista de todas as metas, uma por linha, e o caminho para abrir cada uma ou criar outra. **(pedido do usuário; o desenho é escolha minha)** Uma troca no alto alterna entre a lista e o gráfico do ano.

- No computador, nome, barra, situação e valor ficam lado a lado, em colunas alinhadas. No celular, um embaixo do outro.
- Cada linha tem nome, valor atual e alvo, a situação e o prazo. Os hábitos em andamento ligados à meta vêm embaixo: "Ler: 23 dos últimos 28 dias".
- A barra vai do início ao prazo da meta e é preenchida até a data equivalente, como a coluna do gráfico do ano. Um traço marca hoje, e a barra atrasada é vermelha. Com várias medidas, há uma barra para cada.
- A situação vem em tempo ("14 semanas atrás do ritmo"), e não em kg ou notas, para dar para comparar metas diferentes. Com várias medidas, diz qual é a mais atrasada.
- A ordem é a de criação, com as que vão começar e as que terminaram no fim. Não muda conforme o atraso, para cada meta ficar sempre no mesmo lugar.
- A tela de uma meta mostra o nome dela no alto. Na tela de uma medida, o nome leva de volta a todas as medidas.

### Gráfico do ano

Fica dentro de Metas. Foi a tela inicial até o app ganhar a tela Hoje.

```
 dez   40 kg    80    12 etapas
        ░░    ░ ░ ░     ░░
 out    ░░    ░ ░ ░     ░░
 hoje ──░░────░─█─█─────██────
 abr    ██    ░ █ █     ██
 jan    ██    █ █ █     ██
      Supino  Inglês    Dev
      33 kg            6 etapas

 Gramática ainda está em março
 São 13 semanas atrás do ritmo.
```

- O eixo vertical vai de 6 meses atrás, embaixo, a 6 meses à frente, em cima, com uma linha horizontal em hoje, sempre no meio. Os meses marcados são jan, abr, jul e out, com o ano quando não for o atual ("abr/27"). Era o ano de janeiro a dezembro, mas em dezembro uma meta nova virava um traço no topo e a tela ficava vazia. **(escolha do usuário)**
- Cada medida, ou meta de etapas, é uma coluna. A coluna ocupa do início ao prazo da meta no eixo e é preenchida até a **data equivalente** ao progresso. Por isso metas com prazos diferentes cabem na mesma tela: uma meta que termina depois da janela só continua além do topo, e o rótulo diz até quando ("até dez", "até jun/28"). **(escolha minha)**
- Coluna verde: no ritmo, adiante ou batida. Vermelha: atrás ou encerrada.
- As colunas mostram as metas cujo período toca a janela de 6 meses para cada lado. A lista mostra também as que ainda vão começar e as encerradas há até 90 dias, para dar tempo de ver o resultado ou mudar o prazo. **(escolha minha)**
- Com muitas metas, as colunas rolam na horizontal.
- Progresso abaixo da partida deixa a coluna vazia, e acima do alvo deixa a coluna cheia.
- A frase de destaque fala da medida mais atrasada. Se nenhuma estiver atrás: "Tudo no ritmo."
- Tocar em uma coluna abre a meta.
- Sem metas, a tela convida a criar a primeira.

### Meta de número com uma medida

De cima para baixo: valor atual e quanto falta até o prazo, gráfico, feedback, últimos 3 registros com link para ver todos, botão de registrar.

O gráfico mostra os registros ligados por uma linha, o ritmo necessário tracejado, a projeção pontilhada e uma linha vertical em hoje.

### Meta de número com várias medidas

O título aponta a medida mais atrasada: "Gramática está segurando esta meta." Cada medida tem nome, situação, valor e um gráfico pequeno com o ritmo. Tocar em uma abre a mesma tela da medida única.

### Meta de etapas

Barra dividida em etapas com a marca de hoje, feedback e a lista: próximas primeiro, concluídas depois com a data. O botão conclui a próxima etapa, e qualquer outra pode ser concluída pela lista.

### Registrar

Abre na própria tela da meta, com o valor atual já preenchido, botões de −1 e +1, data (hoje por padrão) e observação. Havendo várias medidas, escolhe-se uma antes. Aceita até duas casas decimais, porque existem anilhas de 1,25 kg. Valores calculados aparecem com uma.

### Criar e editar meta

- Pede nome, início (hoje por padrão), prazo e como medir. Depois, as medidas ou a lista de etapas.
- Valida: prazo pelo menos 28 dias depois do início, alvo diferente da partida, de 1 a 5 medidas, de 1 a 50 etapas, nomes de até 40 caracteres.
- Depois de criada, dá para editar nome, prazo, partida, alvo, medidas e etapas. O ritmo é recalculado desde o início original.
- Um prazo novo não pode já ter passado. O atual pode ficar, para dar para renomear uma meta encerrada.
- Etapas novas vão para o fim da lista. A ordem das outras não muda.
- Excluir uma meta apaga seus registros e pede confirmação. O mesmo vale ao remover uma medida com registros ou uma etapa concluída. A confirmação diz o que será apagado. Se a meta mudou em outro aparelho e salvar apagaria algo que a pessoa não viu, o app recusa e pede para abrir a edição de novo.

### Entrar e criar conta

Email e senha. Cada pessoa vê só as próprias metas.

### Visual

Limpo e neutro, sem tema. Três estilos temáticos foram mostrados e recusados, e o Habit Tracker não deve servir de referência.

| Uso | Valor |
|---|---|
| Fundo | `#ffffff` |
| Texto e botão principal | `#1c2b33` |
| Texto secundário | `#55656d` |
| Dias anteriores de sono e humor, contorno de botões e campos | `#7f8f94` |
| Coluna vazia, dia sem fazer | `#e6ebea` |
| Linhas | `#dfe5e4` |
| Menu lateral, coluna de hoje, dia escolhido | `#f3f6f5` |
| No ritmo, feito | `#17635b` |
| Atrasado | `#b3391f` |
| Fonte | Archivo, hospedada no próprio app, com números de largura fixa |

A situação nunca depende só da cor: há sempre um texto ou a posição em relação à linha de hoje. O negrito fica só nos títulos, nos valores e no que está selecionado.

No computador (a partir de 1024px), o conteúdo usa a largura da tela: os quadros mostram mais dias, a meta aberta põe o gráfico ao lado dos registros, e os formulários continuam estreitos. Antes, a coluna do celular ficava centralizada e dois terços da tela sobravam. **(pedido do usuário; o desenho é escolha minha)**

## 6. Como será construído

| Parte | Escolha |
|---|---|
| Backend | Java com Spring Boot: Spring Web, Spring Data JPA e Spring Security |
| Banco | PostgreSQL, com mudanças de estrutura versionadas por Flyway **(escolha minha)** |
| Frontend | React com TypeScript e Vite, Tailwind CSS **(Vite e Tailwind são escolha minha)** |
| Gráficos | SVG escrito no próprio projeto, sem biblioteca **(escolha minha)** |
| Organização | Um repositório com `backend/` e `frontend/`, e uma única aplicação no ar |

- O Spring Boot entrega também os arquivos do React, no mesmo endereço. Assim não é preciso configurar acesso entre domínios.
- O cálculo do ritmo fica em classes Java puras, sem Spring nem banco, que recebem a data de hoje como parâmetro.
- O backend devolve a situação e os números. O frontend monta as frases, todas em um arquivo só. **(escolha minha)**
- O registro usa `PUT` com a medida e a data no endereço. Repetir o envio por causa de internet ruim não duplica nada. Hábitos, humor e sono seguem a mesma ideia.
- Humor e sono ficam na mesma linha do banco, uma por dia, mas cada envio muda só a própria coluna. Assim um não apaga o outro quando são salvos ao mesmo tempo.

### Segurança

- Sessão em cookie `HttpOnly`, proteção CSRF e senha guardada com hash, usando o que o Spring Security já oferece.
- A sessão termina depois de 30 dias sem uso. No site publicado, os cookies só trafegam por HTTPS.
- Limite de tentativas de login.
- No site publicado, o cadastro fica fechado. Aberto, qualquer pessoa com o endereço poderia encher o banco ou descobrir quem tem conta. Fechar não esconde o link "Criar conta": a tela mostra o aviso ao enviar.
- Toda consulta filtra pelo dono. Pedir a meta de outra pessoa responde como se ela não existisse.

### Testes

- **Ritmo e situação:** testes de unidade com a tabela da seção 3, mais os casos sem registro, primeiro dia, prazo vencido e meta que desce.
- **API:** testes de integração com PostgreSQL de verdade, incluindo acesso a dados de outra pessoa e registro repetido no mesmo dia.
- **Migração:** os dias marcados na versão anterior viram hábitos sem perder nenhum dia.
- **Frontend:** testes das frases e do comportamento de cada tela.

## 7. Caminhos considerados

| Decisão | Opções | Escolhida e motivo |
|---|---|---|
| Backend | Spring Boot; Python com FastAPI; Java sem framework | **Spring Boot.** Aproveita o Java já praticado em projetos anteriores e ensina a versão com framework do que neles foi feito à mão. Python dividiria o foco, e Java puro ensinaria pouco de novo. |
| Notas de inglês | Registrar provas feitas fora; aplicar as provas no app | **Registrar.** Aplicar provas exige questões, áudio e correção, quase um segundo app. |
| Tela inicial | Lista; uma meta por vez; subida do ano; o dia de hoje | **O dia de hoje**, desde que o app tem hábitos: é o que se abre todo dia. Antes era a subida do ano, que agora fica dentro de Metas. |
| Hábitos | Marcar dias direto na meta; hábitos próprios, com meta opcional | **Hábitos próprios.** Nem todo hábito serve a uma meta, e uma meta pode ter mais de um. |
| Habit Tracker | Dois apps separados; juntar os dois neste | **Juntar neste.** O código e o visual são os deste app. Os dados do Habit Tracker não foram copiados. |
| Visual | Neutro; Caderno; Anilhas; Altitude | **Neutro**, a preferência declarada depois de comparar os quatro. |
| Hospedagem | Render grátis com Neon; Railway grátis; Fly.io com Neon; Google Cloud Run | **Render com Neon.** Não pede cartão e repete o caminho já usado no Habit Tracker. O preço é a espera de cerca de 30 segundos quando o app acorda, reduzida com um cache de inicialização do Java e um aviso na tela. Fly.io e Cloud Run pedem cartão; o Railway fica como alternativa se a espera incomodar. |

## 8. Em aberto

**Para quem constrói decidir no plano:** versões exatas, formato das respostas da API, divisão em pacotes e componentes, como subir o PostgreSQL dos testes.

**Ordem sugerida:**

1. Conta, meta de número, registro, cálculo e tela da meta.
2. Tela Ano.
3. Metas de etapas.
4. Edição, exclusão e acabamento.
