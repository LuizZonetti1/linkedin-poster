# Arquitetura — Postador de LinkedIn (uso pessoal)

Dec 3, 2026 · @Luiz

## Visão geral

A v1 é um site só para o Luiz escrever um post, anexar mídia e publicar direto no LinkedIn. São duas aplicações: um front em React + Vite e uma API própria em Node + Express, com PostgreSQL acessado pelo Prisma.

**Fora do escopo da v1:** multiusuário, pagamento (Stripe), métricas de engajamento e melhoria do texto com IA (vai para a v2). O agendamento entra na v1.1 (seção [Agendamento](#agendamento)).

### Requisitos funcionais

1. Entrar no site com a conta do LinkedIn.
2. Escrever o texto do post.
3. Anexar até 20 imagens, um vídeo ou um link.
4. Publicar no perfil pessoal do LinkedIn.
5. Ver o histórico de posts publicados, com link para cada um.
6. Agendar o post para uma data e hora, e alterar ou cancelar o agendamento (v1.1).

### Requisitos não funcionais

| Requisito | Meta | Por que importa |
| --- | --- | --- |
| Segurança | Nenhuma chave secreta no navegador | Quem abre o DevTools vê tudo que está no front |
| Custo | Planos gratuitos de banco e hospedagem | É um projeto pessoal |
| Acesso | Só o usuário do Luiz existe no banco | O site fica público na internet |
| Padrão | Mesma stack e estrutura de pastas dos outros projetos do Luiz | Fácil de manter e de o Claude Code seguir |
| Evolução | Dar para virar produto sem reescrever | A ideia de vender continua de pé |

> Arquitetar é decidir onde cada responsabilidade mora e por quê. Cada seção abaixo responde três perguntas: o que é a peça, por que ela está ali e qual seria a alternativa.

## Visão de componentes

&#91;embedded content: arquitetura da v1 · front React, API Express, LinkedIn e PostgreSQL\]

O navegador só conhece a sua API. A API guarda os segredos, fala com o banco pelo Prisma e é a única que chama o LinkedIn. A mídia passa pela API e segue direto para o LinkedIn, sem ficar guardada; a exceção, desde a v1.1, é a mídia dos posts agendados, que espera o horário num bucket privado do Supabase Storage. Essa separação é a decisão central do projeto; as seções seguintes detalham cada caixa.

## Frontend

O front é uma SPA em React + Vite + TypeScript que só fala com a sua API, via Axios. Ele nunca chama o LinkedIn diretamente e não guarda nenhuma chave secreta.

**O que é uma SPA:** o navegador baixa um pacote de JavaScript uma vez e troca de tela sem recarregar a página. Quem decide qual tela aparece é o `react-router-dom`, no próprio navegador.

### Stack

| Pacote | Papel |
| --- | --- |
| Vite + TypeScript | Build e servidor de desenvolvimento |
| react-router-dom | Rotas e proteção de telas logadas |
| axios | Cliente HTTP para a API |
| styled-components | Estilo por tela e por componente |
| lucide-react | Ícones |
| Biome | Lint e formatação |

### Estrutura de pastas

```
frontend/src/
├─ assets/        # imagens, logo
├─ components/    # peças reutilizáveis (Button, Input, MediaPreview)
├─ contexts/      # AuthContext: usuário logado, login, logout
├─ hooks/         # useAuth, usePosts
├─ lib/           # api.ts: instância do Axios com interceptors
├─ pages/
│  ├─ Login/          index.tsx + styles.ts
│  ├─ Editor/         index.tsx + styles.ts
│  ├─ Historico/      index.tsx + styles.ts
│  └─ ConectarLinkedIn/ index.tsx + styles.ts
├─ routes/        # AppRoutes + PrivateRoute
├─ services/      # authService, linkedinService, postsService
└─ types/         # User, Post, PostStatus
```

Cada tela é uma pasta com `index.tsx` (lógica e JSX) e `styles.ts` (os styled-components daquela tela). Componentes em `components/` seguem o mesmo par.

### Telas

| Tela | O que faz | Chama |
| --- | --- | --- |
| Login | E-mail e senha | `POST /auth/login` |
| ConectarLinkedIn | Mostra se o LinkedIn está conectado e até quando; botão Conectar | `GET /linkedin/status`, `GET /linkedin/auth-url` |
| Editor | Texto, anexo (imagem, vídeo ou link), prévia, botão Publicar ou Agendar (com data e hora) | `POST /posts` |
| Historico | Agendados no topo, com Alterar horário e Cancelar; lista de posts com status, link e botão Tentar de novo | `GET /posts`, `POST /posts/:id/retry`, `PATCH /posts/:id/schedule`, `DELETE /posts/:id` |

### Como as camadas conversam

1. A tela (`pages/`) chama um hook ou um service.
2. O service (`services/postsService.ts`) monta a chamada, ex.: `api.post('/posts', formData)`.
3. A instância em `lib/api.ts` coloca o header `Authorization: Bearer <token>` em toda requisição (interceptor de request).
4. Se a API responder 401, o interceptor de response faz logout e manda para o Login.

O token JWT fica no `localStorage` e o `AuthContext` expõe `user`, `signIn` e `signOut`. O `PrivateRoute` redireciona para o Login quem não tem token.

## Autenticação

São duas coisas separadas: o **login no site** (e-mail e senha, bcryptjs + JWT, tudo seu) e a **conexão com o LinkedIn** (OAuth 2.0, feita uma vez e renovada a cada 60 dias). Misturar as duas é o erro mais comum nesse tipo de projeto.

### Os dois tokens do sistema

| Token | Quem emite | Para que serve | Onde fica | Validade |
| --- | --- | --- | --- | --- |
| JWT do site | Sua API (`jsonwebtoken`) | Provar à API que é você | `localStorage` do navegador | Você define (ex.: 7 dias) |
| Access token do LinkedIn | LinkedIn | Postar em seu nome | Banco, tabela `LinkedInAccount` | 60 dias, sem renovação automática |

### Login no site

1. A senha nunca é salva: o banco guarda só o hash gerado pelo `bcryptjs`.
2. `POST /auth/login` compara a senha com o hash e, se bater, devolve um JWT assinado com `JWT_SECRET` contendo o `userId`.
3. Toda rota protegida passa pelo middleware `ensureAuthenticated`, que valida o JWT e coloca o `userId` em `req.user`.

**Só você entra:** não existe rota de cadastro. Seu usuário é criado uma vez pelo seed do Prisma (`prisma/seed.ts`), com e-mail e senha vindos do `.env`.

### Conexão com o LinkedIn (OAuth 2.0)

**Autorização ≠ autenticação:** aqui o LinkedIn não diz quem você é para o site; ele dá ao site uma permissão (`w_member_social`) para agir em seu nome.

1. Na tela ConectarLinkedIn, o front chama `GET /linkedin/auth-url` (rota protegida).
2. A API gera um `state`: um JWT curto (10 min) com o seu `userId`. Ele protege contra CSRF e diz à API, na volta, de quem é a conexão.
3. A API devolve a URL de autorização do LinkedIn com `client_id`, `redirect_uri`, `state` e os escopos `openid profile w_member_social`. O front faz `window.location.href = url`.
4. Você aceita no LinkedIn, que redireciona para `GET /linkedin/callback?code=...&state=...` na sua API (rota pública, porque quem chega é o navegador vindo do LinkedIn, sem o seu header).
5. A API valida o `state`, troca o `code` pelo access token em `https://www.linkedin.com/oauth/v2/accessToken` usando o `client_secret` (por isso essa troca só pode acontecer no servidor).
6. Com o token, chama `GET https://api.linkedin.com/v2/userinfo` e pega o `sub`. O autor dos posts será `urn:li:person:{sub}`.
7. Salva token, `sub` e `expiresAt` em `LinkedInAccount` e redireciona o navegador para `FRONTEND_URL/conectar-linkedin?status=ok`.

Quando o token vencer, a API responde com um erro claro (`LINKEDIN_TOKEN_EXPIRED`) e o front leva você para reconectar.

## Banco de dados (PostgreSQL + Prisma)

Três modelos bastam na v1: `User` (você), `LinkedInAccount` (a credencial do LinkedIn) e `Post` (cada post, do envio até a publicação). A v1.1 acrescenta o status `SCHEDULED`, o campo `scheduledAt` e o modelo `PostMedia` (seção [Agendamento](#agendamento)). O Prisma gera as migrations e um cliente tipado a partir do `schema.prisma`.

```
model User {
  id           String           @id @default(uuid())
  email        String           @unique
  passwordHash String
  createdAt    DateTime         @default(now())
  linkedin     LinkedInAccount?
  posts        Post[]
}

model LinkedInAccount {
  id          String   @id @default(uuid())
  userId      String   @unique
  user        User     @relation(fields: [userId], references: [id])
  personSub   String
  accessToken String
  expiresAt   DateTime
  updatedAt   DateTime @updatedAt
}

enum PostStatus {
  PUBLISHING
  PUBLISHED
  FAILED
}

model Post {
  id              String     @id @default(uuid())
  userId          String
  user            User       @relation(fields: [userId], references: [id])
  text            String
  mediaType       String?    // image | video
  mediaCount      Int        @default(0) // até 20 imagens ou 1 vídeo
  linkUrl         String?
  status          PostStatus @default(PUBLISHING)
  linkedinPostUrn String?
  error           String?
  createdAt       DateTime   @default(now())
  publishedAt     DateTime?
}
```

**Por que um `status`:** publicar envolve várias chamadas ao LinkedIn. Se uma falhar, o post fica `FAILED` com o erro salvo, em vez de sumir. E o `PUBLISHING` evita publicar duas vezes se você clicar o botão de novo.

**Quem protege os dados:** sem RLS, a proteção é do código. Todo service filtra por `userId` vindo do JWT (`where: { userId: req.user.id }`), nunca por um id que veio do body. A única exceção é o publicador de agendados, que não atende requisição nenhuma: ele busca os posts vencidos de todos os usuários e usa o `userId` da própria linha do post.

**Onde o banco roda:** no Postgres do Supabase, usado só como banco (o `.env.example` já aponta para ele). Para o Prisma, trocar de provedor muda só a `DATABASE_URL`. Desde a v1.1, o mesmo projeto do Supabase guarda a mídia dos posts agendados (veja [Agendamento](#agendamento)).

## Mídia

Na v1 a mídia não é guardada: o arquivo chega na API, vai direto para o LinkedIn e é descartado. Isso elimina um serviço de storage inteiro.

1. O front envia `multipart/form-data` para `POST /posts` com o texto, o link e os arquivos (o campo `file` se repete, um por arquivo, na ordem do post).
2. O middleware de upload (`multer`, com `memoryStorage`) recebe os arquivos em memória e valida tipo (`image/jpeg`, `image/png`, `image/gif`, `video/mp4`), quantidade (até 20) e tamanho (50 MB por arquivo, 100 MB no total). O total é conferido pelo `Content-Length` antes de ler, para um envio grande demais não ocupar a memória.
3. O service confere o conteúdo de cada arquivo (imagens e vídeo não se misturam), sobe os buffers para o LinkedIn (as imagens, 4 por vez) e cria o post.

**Pacote extra:** o `multer` não estava na sua lista de dependências, mas o Express sozinho não lê upload de arquivos.

**O que se perde:** o histórico não mostra miniatura, e "Tentar de novo" num post com mídia pede os arquivos de novo, na mesma quantidade. A v1.1 traz o Supabase Storage, mas só como guarda temporária da mídia dos posts agendados (ADR 9). Miniaturas e reenvio sem novo upload para qualquer post continuam na v2, no mesmo bucket.

## Backend (API em Express)

O backend é uma API REST em Node + TypeScript + Express. Ela é a única peça que conhece os segredos (JWT, LinkedIn, banco) e a única que fala com o LinkedIn.

### Stack

| Pacote | Papel |
| --- | --- |
| express | Servidor HTTP e rotas |
| prisma + @prisma/client | Migrations e acesso ao banco |
| zod | Validação do body, query e `.env` (escolhido no lugar do yup porque gera os tipos TypeScript a partir do schema) |
| jsonwebtoken | JWT do login e o `state` do OAuth |
| bcryptjs | Hash da senha |
| cors | Libera só o `FRONTEND_URL` |
| dotenv | Carrega o `.env` |
| multer | Upload de arquivos (pacote extra) |
| tsx | Roda TypeScript em desenvolvimento (`tsx watch`) |
| yarn + Biome | Pacotes, lint e formatação |

Para chamar o LinkedIn, o `fetch` nativo do Node já basta; não precisa de Axios no backend.

### Estrutura de pastas

| Pasta | O que mora aqui neste projeto |
| --- | --- |
| `config/` | `env.ts` (lê o `.env` e valida com zod: se faltar variável, a API nem sobe), `cors.ts` |
| `data/` | `prisma.ts`: a instância única do `PrismaClient` |
| `lib/` | `linkedinClient.ts` (chamadas HTTP ao LinkedIn, headers de versão), `storageClient.ts` (Supabase Storage, v1.1), `jwt.ts`, `escapeCommentary.ts` |
| `middleware/` | `ensureAuthenticated`, `validate(schema)`, `upload` (multer), `errorHandler` |
| `routes/` | `auth.routes.ts`, `linkedin.routes.ts`, `posts.routes.ts`, `index.ts` |
| `schemes/` | Schemas zod: `loginSchema`, `createPostSchema` |
| `services/` | Regra de negócio: `AuthService`, `LinkedInService`, `PostsService`; na v1.1, `scheduledPublisher.ts` (o timer do publicador) |
| `types/` | `express.d.ts` (`req.user`), tipos das respostas do LinkedIn, `AppError` |

O Prisma fica fora de `src/`, em `prisma/schema.prisma`, `prisma/migrations/` e `prisma/seed.ts`.

### Endpoints

| Método e rota | Protegida | O que faz |
| --- | --- | --- |
| `POST /auth/login` | Não | Confere senha, devolve JWT |
| `GET /auth/me` | Sim | Dados do usuário logado |
| `GET /linkedin/status` | Sim | Conectado ou não, e `expiresAt` |
| `GET /linkedin/auth-url` | Sim | Monta a URL de autorização com o `state` |
| `GET /linkedin/callback` | Não (valida o `state`) | Troca o code pelo token, salva, redireciona ao front |
| `POST /posts` | Sim | Cria e publica (multipart: texto, link, até 20 arquivos); com `scheduledAt`, agenda (v1.1) |
| `GET /posts` | Sim | Histórico, mais recentes primeiro |
| `POST /posts/:id/retry` | Sim | Tenta publicar de novo um post `FAILED` |
| `PATCH /posts/:id/schedule` | Sim | Muda a data e a hora de um post `SCHEDULED` (v1.1) |
| `DELETE /posts/:id` | Sim | Cancela um post `SCHEDULED` (v1.1) |

### Caminho de uma requisição

1. `cors` e `express.json()`
2. Rota (`routes/`)
3. `ensureAuthenticated` (se protegida)
4. `upload` (se tiver arquivo) e `validate(schema)` com zod
5. Service, que usa o Prisma (`data/`) e o LinkedIn (`lib/`)
6. Erros sobem como `AppError` e o `errorHandler` responde com status e mensagem padronizados

Como não há pasta de controllers, a rota recebe a requisição, chama o service e responde. Toda regra fica no service, para a rota continuar fina.

### Variáveis de ambiente

`PORT`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `FRONTEND_URL`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_REDIRECT_URI`, `LINKEDIN_API_VERSION`, `SEED_EMAIL`, `SEED_PASSWORD`. A v1.1 acrescenta `SUPABASE_URL`, `SUPABASE_SECRET_KEY` e `SUPABASE_STORAGE_BUCKET`.

## Integração com o LinkedIn

A publicação usa a Posts API (`POST /rest/posts`) com a permissão `w_member_social`, que vem do produto self-serve "Share on LinkedIn", grátis e sem aprovação. Mídia é enviada antes, por APIs próprias, e o post só referencia o identificador dela.

### Configuração do app

1. Criar o app em developer.linkedin.com (ele exige estar vinculado a uma Página de empresa; pode ser uma página sua só para isso).
2. Em Products, adicionar **Share on LinkedIn** e **Sign In with LinkedIn using OpenID Connect**.
3. Em Auth, cadastrar a URL de callback da sua API, local e de produção (`http://localhost:3333/linkedin/callback`).
4. Copiar client ID e secret para o .env do backend (LINKEDIN\_CLIENT\_ID e LINKEDIN\_CLIENT\_SECRET).

### Headers obrigatórios em toda chamada

- `Authorization: Bearer {access_token}`
- `LinkedIn-Version: AAAAMM` (ex.: `202611`)
- `X-Restli-Protocol-Version: 2.0.0`

O LinkedIn aposenta cada versão depois de um tempo (a 202601, por exemplo, sai do ar em 15/01/2027). Guarde a versão numa constante única para trocar em um lugar só.

### Como cada tipo de post é montado

| Tipo | Passos | No corpo do post |
| --- | --- | --- |
| Só texto | 1 chamada | `commentary` |
| Imagem | `POST /rest/images?action=initializeUpload` com `owner` = seu URN → recebe `uploadUrl` + `urn:li:image:…` → `PUT` do arquivo na `uploadUrl` → cria o post | `content.media.id` = URN da imagem |
| Várias imagens (2 a 20) | O mesmo upload da imagem, uma vez para cada arquivo | `content.multiImage.images[].id` = URNs das imagens, na ordem do post |
| Vídeo | Mesma ideia pela Videos API, mas o upload vem dividido em partes e termina com um `finalizeUpload` | `content.media.id` = URN do vídeo |
| Link com card | A API não lê a página sozinha: você envia título, descrição e uma miniatura já enviada como imagem | `content.article` |

Na v1, o mais simples para links é colocá-los no próprio texto. O card de artigo fica para depois.

O corpo mínimo leva `author` (`urn:li:person:{sub}`), `commentary`, `visibility: PUBLIC`, `distribution.feedDistribution: MAIN_FEED` e `lifecycleState: PUBLISHED`. A resposta é `201`, e o ID do post vem no header `x-restli-id`. O link público é `https://www.linkedin.com/feed/update/{esse-id}`.

### Pegadinhas

- **Caracteres reservados no texto:** o `commentary` usa um formato próprio (*Little Text Format*). Caracteres como `( ) [ ] { } < > @ | ~ _ *` precisam ser escapados com `\`, senão o post sai cortado. Faça uma função `escapeCommentary()` e teste com textos reais.
- **Mídia ainda processando:** depois do upload, a imagem pode ficar alguns instantes em `PROCESSING`. Se o post falhar, consulte `GET /rest/images/{urn}` até ficar `AVAILABLE`.
- **Formatos de imagem:** JPG, PNG e GIF.
- **Métricas e menções:** ler o engajamento dos seus posts exige uma permissão restrita, e marcar pessoas exige o URN delas, que não é fácil de obter. Ficam fora.

## Segurança

O site fica público e guarda uma credencial que publica em seu nome. A segurança se resume a duas regras: segredo nunca no navegador, e toda rota confere quem está chamando.

### Onde cada segredo mora

| Segredo | Onde fica | Pode ir ao navegador? |
| --- | --- | --- |
| `VITE_API_URL` | `.env` do front | Sim: é só um endereço |
| `JWT_SECRET` | `.env` do backend | Nunca: com ele, qualquer um forja um login |
| `LINKEDIN_CLIENT_SECRET` | `.env` do backend | Nunca |
| `DATABASE_URL` | `.env` do backend | Nunca |
| `SUPABASE_SECRET_KEY` (v1.1) | `.env` do backend | Nunca: dá acesso total ao projeto do Supabase, passando por cima do RLS |
| Access token do LinkedIn | Banco; nenhuma rota o devolve | Nunca |
| Senha | Banco, só o hash bcrypt | O texto puro nunca é guardado |

Qualquer variável com prefixo `VITE_` vai parar no JavaScript público. Por isso nenhum segredo entra no `.env` do front.

### Ameaças e defesas

| Ameaça | Defesa |
| --- | --- |
| Alguém cria conta e usa o site | Não existe rota de cadastro; o único usuário vem do seed |
| Força bruta na senha | bcrypt deixa cada tentativa lenta; na v2, rate limit em `/auth/login` |
| Chamada direta à API, sem o front | `ensureAuthenticated` em toda rota, exceto login e callback |
| Outro site chamando a API pelo navegador | `cors` liberado só para o `FRONTEND_URL` |
| Callback do LinkedIn forjado (CSRF) | `state` assinado e com validade curta |
| Acesso a post de outro usuário | Services sempre filtram por `req.user.id` |
| Upload de arquivo enorme ou estranho | multer com limite de tamanho e lista de tipos permitidos |
| Alguém lê os arquivos agendados por fora (v1.1) | Bucket privado; só a API, com a chave secreta, lê e grava (RNF25) |
| Chave vazada no GitHub | `.env` no `.gitignore`, com um `.env.example` versionado |

## Fluxos de ponta a ponta

São três fluxos na v1. Se você consegue narrar cada um sem olhar o documento, entendeu a arquitetura. O quarto, agendar e publicar no horário, está na seção [Agendamento](#agendamento).

### 1. Login

1. Na tela Login, o `AuthContext` chama `authService.login(email, senha)` → `POST /auth/login`.
2. O `AuthService` busca o `User` pelo e-mail e compara a senha com `bcrypt.compare`.
3. Se bater, devolve `{ token, user }`. O front salva o token no `localStorage` e vai para o Editor.

### 2. Conectar o LinkedIn (a cada 60 dias)

1. A tela ConectarLinkedIn chama `GET /linkedin/auth-url` e redireciona o navegador para a URL recebida.
2. Você aceita a permissão no LinkedIn.
3. O LinkedIn chama `GET /linkedin/callback` na API, que valida o `state`, troca o code pelo token, busca o `sub` e salva em `LinkedInAccount`.
4. A API redireciona o navegador de volta para a tela, agora mostrando "Conectado até dd/mm".

### 3. Publicar

1. No Editor, você escreve, anexa e clica Publicar. O front envia `POST /posts` com `FormData`.
2. `ensureAuthenticated` → `upload` (multer) → `validate(createPostSchema)`.
3. O `PostsService` cria o `Post` com `status = PUBLISHING` e busca o `LinkedInAccount`. Se não existir ou estiver vencido: `LINKEDIN_TOKEN_EXPIRED`.
4. Se houver mídia: `initializeUpload` → `PUT` do buffer na `uploadUrl` → guarda o URN da mídia.
5. `POST /rest/posts` com o texto escapado e o URN da mídia.
6. Sucesso: grava `linkedinPostUrn`, `publishedAt` e `status = PUBLISHED`. Falha: `status = FAILED` + `error`.
7. A API responde com o post; o front mostra o link ou o erro.

## Repositório, ambientes e deploy

Um repositório com duas pastas, `backend/` e `frontend/`, cada uma com o próprio `package.json`, `.env` e `biome.json`.

```
linkedin-poster/
├─ backend/
│  ├─ prisma/        # schema.prisma, migrations/, seed.ts
│  ├─ src/           # config, data, lib, middleware, routes, schemes, services, types
│  │  └─ server.ts
│  └─ .env.example
└─ frontend/
   ├─ src/           # assets, components, contexts, hooks, lib, pages, routes, services, types
   └─ .env.example
```

**Migrations em vez de mexer no banco na mão:** cada mudança vira uma pasta em `prisma/migrations/` (`yarn prisma migrate dev`). Dá para recriar o banco do zero e revisar o histórico, o tipo de prática que diferencia um projeto de portfólio.

### Ambientes

| Ambiente | Front | API | Banco |
| --- | --- | --- | --- |
| Local | `yarn dev` (localhost:5173) | `yarn dev` = `tsx watch src/server.ts` (localhost:3333) | Postgres na nuvem (branch de dev) ou Docker |
| Produção | Vercel | Render (plano gratuito) | Supabase (Postgres) |

**O Render não dorme:** no plano gratuito, o Render desliga o servidor depois de uns 15 minutos sem acesso. Um monitor externo chama a API a cada 5 minutos, então ela fica sempre ligada. É isso que permite o publicador de agendados rodar dentro da própria API (ADR 10). O plano dá 750 horas por mês, somando todos os serviços gratuitos da conta, e um serviço ligado o mês inteiro usa cerca de 744. Por isso, a API precisa ser o único serviço gratuito da conta.

O app do LinkedIn precisa das duas URLs de callback cadastradas: a local e a de produção. Para testar sem expor nada, publique com visibilidade `CONNECTIONS` ou apague o post de teste logo depois.

## Decisões de arquitetura (ADRs)

Um ADR (*Architecture Decision Record*) registra uma decisão, as alternativas e o custo de cada uma. Daqui a seis meses, ele responde "por que eu fiz assim?".

| # | Decisão | Alternativa considerada | Por que esta | O que se perde |
| --- | --- | --- | --- | --- |
| 1 | API própria em Express + Prisma | Supabase como backend completo | Stack e padrão de pastas que o Luiz já usa; controle total; nada preso a um fornecedor | Mais código para escrever: login, validação, erros |
| 2 | Login próprio (bcrypt + JWT) separado da conexão com o LinkedIn | Entrar com o LinkedIn | O site não depende do token do LinkedIn estar válido para abrir; papel de cada token fica claro | Um fluxo a mais (conectar) |
| 3 | Sem rota de cadastro; usuário via seed | Cadastro + allowlist | Uso pessoal; menor superfície de ataque | Reabrir na versão produto |
| 4 | Segredos só no backend | Chamar o LinkedIn do front | Única forma de não expor o client secret e o token | Toda ação passa pela API |
| 5 | Mídia vai direto ao LinkedIn, sem storage | Guardar no Supabase Storage ou R2 | Um serviço a menos | Sem miniatura no histórico; retry com mídia pede o arquivo de novo |
| 6 | Publicação síncrona (o front espera) | Fila + worker | Um post por vez, termina em segundos | Vídeos grandes deixam a requisição longa |
| 7 | zod em vez de yup | yup | Tipos TypeScript gerados do schema; o mesmo zod valida o `.env` | Nenhuma relevante |
| 8 | Sem controllers: rota chama service | Camada de controllers | Segue o padrão dos outros projetos do Luiz | Rotas podem engordar se a regra vazar do service |
| 9 | v1.1: Supabase Storage como guarda temporária da mídia agendada; o arquivo é apagado depois de publicar | Cloudflare R2 (pede conta nova com cartão e, na prática, o `@aws-sdk/client-s3`); disco do Render (apagado a cada deploy); coluna `bytea` no Postgres (pesa no banco de 500 MB) | Já é o projeto do banco, sem conta nova; a API REST do Storage se chama com `fetch`, sem biblioteca; o limite de 50 MB por arquivo do plano grátis é o mesmo da RN04 | 1 GB no plano grátis (uns 10 posts agendados de 100 MB ao mesmo tempo); uma chave secreta a mais no `.env` |
| 10 | v1.1: publicador de agendados dentro da API, com `setInterval` de 60 s | `node-cron`; cron externo chamando uma rota protegida | O monitor externo mantém o Render ligado; `setInterval` não precisa de biblioteca | O post sai até 1 ou 2 minutos depois do horário; se o monitor parar e o servidor dormir, os agendados só saem quando ele acordar |

## Próximos passos

A arquitetura da v1 aguenta as próximas etapas sem reescrita: cada uma acrescenta peças, não troca as existentes.

| Etapa | O que entra | Peças novas |
| --- | --- | --- |
| v2: melhorar com IA | Botão que reescreve o texto antes de publicar | `POST /posts/improve` + API do Claude (`ANTHROPIC_API_KEY` no backend), tela de comparar versões |
| v2: storage de mídia | Miniaturas e retry sem reenviar para qualquer post | O mesmo bucket do agendamento, sem apagar o arquivo depois de publicar |
| v3: vários usuários | Abrir para outras pessoas | Rota de cadastro, token do LinkedIn criptografado, limite de uso por usuário |
| v3: pagamento | Plano pago simbólico | Stripe Checkout + rota de webhook + modelo `Subscription` |

## Agendamento

Entra na v1.1 (RF19 a RF21, UC08 e UC09). Desenho de 10/12/2026, em implementação. A API do LinkedIn publica na hora e não tem campo de agendamento para posts de perfil pessoal. Por isso, quem guarda o post e publica no horário é a própria API.

1. **Ao agendar,** a API valida o post como na publicação imediata, guarda os arquivos num bucket privado do Supabase Storage e grava o post como `SCHEDULED`. Nada vai ao LinkedIn ainda.
2. **A cada minuto,** um publicador dentro da API procura os posts `SCHEDULED` com horário vencido, baixa os arquivos do bucket e publica pelo mesmo caminho da publicação imediata (a função `publish` do `PostsService`).
3. **Depois de publicar,** os arquivos saem do bucket. O storage é só uma área de espera, e a regra "mídia não é guardada" continua valendo para tudo que já foi publicado (RN19).

### Banco

```
enum PostStatus {
  SCHEDULED   // novo
  PUBLISHING
  PUBLISHED
  FAILED
}

model Post {
  // ...campos da v1
  scheduledAt DateTime?   // UTC; null = publicação imediata
  media       PostMedia[]

  @@index([status, scheduledAt])   // consulta do publicador
}

/// Arquivo guardado no bucket. A linha existe enquanto o arquivo existe.
model PostMedia {
  id          String    @id @default(uuid())
  postId      String?   // null depois que o post é cancelado
  post        Post?     @relation(fields: [postId], references: [id], onDelete: SetNull)
  position    Int       // ordem no post (0 a 19)
  storageKey  String    @unique // {userId}/{postId}/{position}
  mimeType    String
  size        Int
  deleteAfter DateTime? // a partir de quando a limpeza pode apagar o arquivo

  @@unique([postId, position])
  @@index([deleteAfter])
}
```

O `mediaType` e o `mediaCount` do `Post` continuam como na v1 e são o que o histórico mostra.

**Só a limpeza apaga arquivos do bucket.** Publicar, cancelar e falhar apenas marcam o `deleteAfter`: agora, agora e daqui a 7 dias, respectivamente. A limpeza roda no fim de cada rodada do publicador e apaga o que venceu. Por isso o `postId` é opcional com `onDelete: SetNull`: quando o post cancelado some, a linha do arquivo fica até a limpeza, e nenhum caminho deixa arquivo esquecido no bucket. A única remoção direta é no próprio agendamento, quando o envio ao bucket ou a gravação no banco falham no meio e ainda não existe linha para marcar.

### Storage

- Bucket privado `scheduled-media`, no mesmo projeto do Supabase do banco. O bucket é configurado com limite de 50 MB por arquivo e só os tipos da RN04, como segunda barreira além do multer (RNF25).
- Só o backend acessa, por `lib/storageClient.ts` (`upload`, `download`, `remove`), com `fetch` nativo na API REST do Storage (`/storage/v1/object/...`) e a chave secreta do projeto. Segue o mesmo padrão do `linkedinClient.ts` e não precisa de biblioteca nova.
- Variáveis novas no `.env` do backend: `SUPABASE_URL`, `SUPABASE_SECRET_KEY` e `SUPABASE_STORAGE_BUCKET`.
- Plano grátis: 1 GB. Só ocupam espaço os posts agendados e os que falharam há menos de 7 dias.
- **A conferir na implementação:** a Supabase recomenda o envio *resumable* para arquivos acima de 6 MB. Antes de escrever o `storageClient`, testar o envio padrão com um vídeo de 50 MB e conferir qual header a chave secreta exige.

### Agendar (UC08)

1. No Editor, o usuário escolhe agendar e preenche data e hora no fuso de Brasília. O front envia `scheduledAt` em ISO 8601, com o fuso, no mesmo `POST /posts`.
2. O zod confere o formato. O service confere a regra (RN15): o horário precisa estar no futuro e antes do `expiresAt` da conexão com o LinkedIn, porque o token tem que estar válido na hora de publicar.
3. O service confere os arquivos como na publicação imediata (RN03, RN04), gera o id do post, envia cada arquivo ao bucket e só então cria o `Post` (`SCHEDULED`) e os `PostMedia` numa única transação. Se algo falhar no meio, apaga do bucket o que já tinha subido.
4. A API responde `201` com o post agendado.

### Publicador

O `services/scheduledPublisher.ts` é ligado só no `server.ts`, depois do `listen`. Os testes importam o `app`, então nunca ligam o timer. Ele roda uma rodada assim que a API sobe, para pegar o que venceu durante um deploy, e depois uma a cada 60 s. Cada rodada chama `postsService.publishDue()` e depois `postsService.cleanupStoredMedia()`:

1. Pula a vez se a rodada anterior ainda não terminou (um vídeo grande, por exemplo). Um erro na rodada vai para o log e não derruba a API.
2. Destrava publicações interrompidas, como o `releaseStalePublishing` já faz na v1.
3. Busca os posts `SCHEDULED` com `scheduledAt <= agora`, do mais antigo ao mais novo, e trata um por vez, porque cada um pode ocupar até 100 MB de memória.
4. Troca o status de `SCHEDULED` para `PUBLISHING` numa operação condicional (`updateMany` com `status: 'SCHEDULED'` no `where`). Se nenhuma linha mudar, outra rodada, uma alteração ou um cancelamento chegou antes (RNF24). Se o índice "um post publicando por usuário" barrar a troca, o usuário está publicando outro post naquele instante, e este fica para a próxima rodada (RN07).
5. Busca a conexão com o LinkedIn. Se ela tiver vencido, o post vira `FAILED` com o motivo.
6. Baixa os arquivos do bucket, monta os buffers e chama o mesmo `publish` da publicação imediata. Se o download falhar, o post vira `FAILED` com o motivo.
7. **Sucesso:** `PUBLISHED`, e os arquivos ganham `deleteAfter = agora`.
8. **Falha:** `FAILED` com o motivo (RN14), e os arquivos ganham `deleteAfter = agora + 7 dias`, para o reenvio não pedir os arquivos (RN20).
9. **Limpeza:** apaga do bucket os arquivos com `deleteAfter` vencido e depois as linhas deles. Se apagar falhar, a linha fica e a próxima rodada tenta de novo.

O publicador é o único código que consulta posts de todos os usuários: ele não atende requisição, então não tem `req.user`. Ele usa o `userId` da própria linha do post, nunca um valor vindo de fora.

### Alterar, cancelar e reenviar (UC09, UC06)

- **Alterar o horário:** mesmas regras do agendamento (RN15), numa operação condicional que só muda o post se ele ainda for `SCHEDULED`. Se o publicador já tiver pegado o post, a API responde `409` (RN17).
- **Cancelar:** numa transação, marca os arquivos com `deleteAfter = agora` e apaga o post, só se ele ainda for `SCHEDULED`; se não for, `409`. A limpeza tira os arquivos do bucket na rodada seguinte (RN18).
- **Reenviar:** se o post `FAILED` ainda tem arquivos guardados, o `retry` os baixa e publica sem pedir nada (RN20); sucesso marca os arquivos para a limpeza, e nova falha renova os 7 dias. Sem arquivos guardados, vale a RN08.
- **Apagar os dados do usuário (RNF22):** o `prisma/deleteUserData.ts` também apaga do bucket os arquivos do usuário.

### Endpoints

| Método e rota | O que muda |
| --- | --- |
| `POST /posts` | Aceita `scheduledAt` opcional. Com ele, o post é agendado em vez de publicado na hora |
| `PATCH /posts/:id/schedule` | Novo: muda a data e a hora de um post `SCHEDULED` |
| `DELETE /posts/:id` | Novo: cancela um post `SCHEDULED`. Posts publicados continuam intocados (RN11) |
| `POST /posts/:id/retry` | Se os arquivos ainda estão no bucket, reenvia sem pedi-los; senão, pede como na v1 (RN08) |
| `GET /posts` | Devolve `scheduledAt` e `mediaStored` (se o reenvio dispensa os arquivos); o histórico mostra os agendados com a data marcada |

### Riscos

| Risco | O que acontece | Defesa |
| --- | --- | --- |
| Deploy ou reinício do Render | O servidor fica fora por alguns minutos | A rodada ao subir busca todos os vencidos: o post sai atrasado, mas não se perde (RN16). Uma publicação cortada no meio vira `FAILED` pelo destravamento, com o aviso para conferir no LinkedIn antes de reenviar |
| O monitor externo para | O Render dorme e o `setInterval` para junto | Os agendados esperam e saem quando o servidor acordar |
| A conexão com o LinkedIn vence antes do horário | O LinkedIn recusaria o post | O agendamento só aceita horários antes do `expiresAt` |
| O bucket enche (1 GB) | O envio ao storage falha | O agendamento é recusado com uma mensagem clara; os arquivos saem ao publicar, ao cancelar ou 7 dias depois de uma falha |
| Memória do Render (512 MB no plano grátis) | Um envio de 100 MB e uma publicação agendada de 100 MB ao mesmo tempo | Um agendado por vez; acompanhar o uso de memória no painel do Render no primeiro mês |
| A chave secreta do Supabase vaza | Acesso total ao projeto | Fica só no `.env` do backend e nunca aparece em log nem em resposta |

### Testes

O `publishDue()` e o `cleanupStoredMedia()` são testados chamando as funções direto, com o horário controlado e sem esperar o timer, com o Storage e o LinkedIn simulados, como na v1. Casos mínimos:

- um post vencido é publicado e os arquivos são marcados para a limpeza;
- um post não vencido fica parado;
- uma falha guarda os arquivos por 7 dias;
- conexão vencida termina em `FAILED`;
- com outro post publicando, o agendado espera;
- duas rodadas ao mesmo tempo publicam o post uma vez só;
- a limpeza apaga os arquivos vencidos, e um erro ao apagar não desfaz o `PUBLISHED`.
