# LinkPost

Sistema web de uso pessoal para escrever um post, anexar até 20 imagens, um vídeo ou um link e publicar no seu perfil do LinkedIn pela API oficial. Tem histórico com o status de cada envio e reenvio dos que falharam.

- Requisitos: [docs/requisitos.md](docs/requisitos.md)
- Arquitetura e ADRs: [docs/arquitetura.md](docs/arquitetura.md)
- Telas: [Figma](https://www.figma.com/design/bIwzk6ddbK9XqWfHgToANY)

## Stack

| Parte                 | Tecnologias                                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| API (`backend/`)    | Node + TypeScript (ESM, rodando com `tsx`), Express 5, Prisma 7 com `@prisma/adapter-pg`, PostgreSQL, zod, jsonwebtoken, bcryptjs, multer, Biome, Vitest + Supertest |
| Front (`frontend/`) | Vite, React 19, TypeScript, react-router-dom, Axios, styled-components, lucide-react, Biome, Vitest                                                                      |
| Banco                 | PostgreSQL no Supabase                                                                                                                                                   |

## Como rodar localmente

Pré-requisitos: Node 24 ou mais novo (o projeto foi feito no 26), Yarn 1 (`npm install -g yarn`), um projeto no Supabase (ou outro PostgreSQL) e um app no LinkedIn Developers.

### 1. Banco

No Supabase, copie a connection string em *Project Settings → Database → Connection string → Session pooler* (porta 5432). Ela serve para a API e para as migrations. A conexão direta também funciona na sua máquina, mas no plano gratuito ela é só IPv6, e a maioria dos serviços de deploy não alcança.

### 2. App no LinkedIn

1. Crie o app em [developer.linkedin.com](https://developer.linkedin.com). O LinkedIn exige vincular uma Página de empresa; pode ser uma página sua só para isso.
2. Em **Products**, adicione **Share on LinkedIn** e **Sign In with LinkedIn using OpenID Connect**.
3. Em **Auth**, cadastre a URL de callback: `http://localhost:3333/linkedin/callback` (e a de produção, quando houver).
4. Copie o Client ID e o Client Secret para o `.env` do backend.

### 3. API e front

Tudo roda da raiz do repositório:

```bash
cp backend/.env.example backend/.env     # preencha as variáveis (tabela abaixo)
cp frontend/.env.example frontend/.env   # VITE_API_URL=http://localhost:3333
yarn                                     # instala backend e frontend e gera o Prisma Client
yarn prisma migrate deploy               # cria as tabelas
yarn db:seed                             # cria o usuário único com SEED_EMAIL e SEED_PASSWORD
yarn dev                                 # API em :3333 e front em :5173, juntos
```

O `yarn dev` mostra a saída dos dois com os prefixos `[api]` e `[web]`. Ctrl+C encerra os dois, e se um cair o outro é encerrado também. `backend/` e `frontend/` continuam projetos independentes, cada um com o seu `package.json` e o seu `yarn.lock`: o `package.json` da raiz só repassa os comandos, e dentro de cada pasta os comandos de sempre também funcionam.

Entre com o e-mail e a senha do seed, vá em **Conta → Conectar LinkedIn** e publique. Para testar sem expor nada, use a visibilidade **Só conexões** ou apague o post de teste no LinkedIn logo depois.

## Variáveis de ambiente

### `backend/.env`

| Variável                         | Obrigatória           | Para que serve                                                                                                                                 |
| --------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                      | não (`development`) | `development`, `test` ou `production`. Em `production`, `FRONTEND_URL` e `LINKEDIN_REDIRECT_URI` precisam ser `https://` (RNF06) |
| `PORT`                          | não (`3333`)        | Porta da API                                                                                                                                   |
| `DATABASE_URL`                  | sim                    | Connection string do PostgreSQL (Session pooler do Supabase)                                                                                   |
| `JWT_SECRET`                    | sim                    | Segredo do JWT da sessão, com 32 caracteres ou mais. Gere com `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`    |
| `JWT_EXPIRES_IN`                | não (`7d`)          | Duração da sessão (RN09)                                                                                                                    |
| `FRONTEND_URL`                  | sim                    | Origem liberada no CORS e destino do retorno do OAuth                                                                                          |
| `LINKEDIN_CLIENT_ID`            | sim                    | Do app no LinkedIn                                                                                                                             |
| `LINKEDIN_CLIENT_SECRET`        | sim                    | Do app no LinkedIn. Nunca vai para o front                                                                                                     |
| `LINKEDIN_REDIRECT_URI`         | sim                    | `{URL da API}/linkedin/callback`, igual à cadastrada no app                                                                                 |
| `LINKEDIN_API_VERSION`          | sim                    | Versão da API REST no formato `AAAAMM`, ex.: `202611` (RNF18). O LinkedIn aposenta versões antigas: troque aqui quando precisar          |
| `SEED_EMAIL`, `SEED_PASSWORD` | só para o seed        | Usuário único (RN01). A senha precisa de 8 caracteres ou mais                                                                                |

A API não sobe se faltar ou estiver inválida alguma variável. A mensagem diz só o nome da variável, nunca o valor.

### `frontend/.env`

| Variável        | Para que serve                                                                                                                                      |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL` | URL da API. É a única variável do front: tudo que começa com `VITE_` vai para o JavaScript público, então nenhum segredo entra aqui (RNF02) |

## Comandos

Todos rodam da raiz:

| Comando                                     | O que faz                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------- |
| `yarn`                                    | Instala as dependências do backend e do frontend e gera o Prisma Client    |
| `yarn dev`                                | API e front juntos, com recarga automática                                 |
| `yarn dev:api` / `yarn dev:web`         | Só a API ou só o front                                                    |
| `yarn test`                               | Testes do backend (banco e LinkedIn simulados) e do front                   |
| `yarn test:coverage`                      | Testes do backend com cobertura dos services (meta de 70% de linhas, RNF16) |
| `yarn typecheck`                          | Checagem de tipos do backend (a do front roda no `build`)                 |
| `yarn lint` / `yarn lint:fix`           | Biome no backend, no front e em `scripts/`                                |
| `yarn build`                              | Checagem de tipos + build de produção do front em `frontend/dist/`      |
| `yarn prisma <comando>`                   | Qualquer comando do Prisma, ex.: `yarn prisma migrate status`             |
| `yarn db:migrate`                         | Cria e aplica uma migration nova (`prisma migrate dev`)                   |
| `yarn db:seed`                            | Cria o usuário único                                                      |
| `yarn data:delete --email eu@exemplo.com` | Mostra o que seria apagado; com `--confirm`, apaga (RNF22)                |

Dentro de `backend/` e `frontend/` continuam valendo os scripts de cada `package.json`, como `yarn start` (API sem recarga, usado em produção).

## Testes

- **Backend:** 149 testes. O Prisma é substituído por um banco em memória (`tests/helpers/fakePrisma.ts`), que emula inclusive o índice único parcial. O LinkedIn é substituído por um `fetch` falso (`tests/helpers/fakeLinkedIn.ts`), que responde como a API real e simula erros, falta de rede e lentidão. `yarn test` não precisa de banco nem de internet. A cobertura dos services está em 95% das linhas.
- **Front:** 54 testes de lógica pura (sessão, datas no fuso de Brasília, validação de arquivo, interceptors do Axios, contador, status da conexão). Há também guardas que falham se uma tela ou componente sair do par `index.tsx` + `styles.ts`, se o código ler outra variável de ambiente além de `VITE_API_URL` ou se aparecer cor fora de `styles/theme.ts`. Não há testes de componente, porque eles exigiriam jsdom e Testing Library, que estão fora da stack. As telas foram conferidas no navegador em 1280, 390 e 360 px.

## Decisões

As decisões de arquitetura estão nos ADRs de [docs/arquitetura.md](docs/arquitetura.md). Abaixo estão as tomadas na implementação, inclusive onde o código se afasta dos docs.

| Tema                    | Decisão                                                                                                                                                                                              | Por quê                                                                                                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Controllers             | Rota → controller → service, como no `CLAUDE.md`                                                                                                                                                  | O `CLAUDE.md` pede controllers finos; o ADR 8 dizia o contrário. Prevaleceu o `CLAUDE.md`                                                                       |
| Troca de senha          | `PATCH /auth/password`                                                                                                                                                                              | A rota não estava na lista de endpoints                                                                                                                             |
| Visibilidade            | Campo `visibility` (`PUBLIC` ou `CONNECTIONS`) no `Post`                                                                                                                                      | RF11 e RN05 exigem, e o modelo dos docs não tinha                                                                                                                   |
| Retorno do OAuth        | A API redireciona para `/conta?status=ok\|cancelled\|invalid_state\|error`                                                                                                                             | No Figma, "Conectar LinkedIn" e "Trocar senha" viraram uma tela só, **Conta**. Os docs citavam `/conectar-linkedin`                                         |
| `state` do OAuth      | JWT assinado com finalidade própria, válido por 10 minutos                                                                                                                                          | RNF05 sem guardar nada no banco                                                                                                                                      |
| Sem duplicidade (RN07)  | Índice único parcial no banco: no máximo um post `PUBLISHING` por usuário                                                                                                                       | Duas requisições simultâneas não passam nem com corrida. Um `PUBLISHING` com mais de 10 minutos (API caiu no meio) vira `FAILED` para não travar o usuário |
| Reenvio (UC06)          | `updateMany` atômico de `FAILED` para `PUBLISHING`; se o post tinha mídia, os arquivos precisam vir de novo, do mesmo tipo e na mesma quantidade (`mediaCount`)                                       | RN08, e a mídia não é guardada                                                                                                                                       |
| Mídia em processamento | Se o LinkedIn recusar o post logo após o upload, a API tenta de novo após 2 s e 4 s                                                                                                                 | A arquitetura sugeria consultar `GET /rest/images/{urn}`, mas a permissão `w_member_social` não permite essa leitura                                           |
| Vídeo                  | Upload em partes de 4 MB, com os ETags na ordem do `finalizeUpload`                                                                                                                                 | Formato da Videos API                                                                                                                                                |
| Várias imagens (RN03)   | Até 20 imagens num post, com `content.multiImage`; uma só usa `content.media`. Vão ao LinkedIn 4 por vez, e o post mantém a ordem escolhida. Vídeo vai sozinho                                        | Limite e formato da MultiImage API; o LinkedIn não aceita imagem com vídeo                                                                                           |
| Tamanho dos arquivos    | 50 MB por arquivo e 100 MB somando os do post. O total é conferido pelo `Content-Length` antes de ler o corpo                                                                                         | Os arquivos ficam em memória até irem ao LinkedIn; 20 × 50 MB não cabe num plano gratuito                                                                            |
| Link (RF10)             | Vai ao fim do texto, após uma linha em branco; o contador do front já inclui o link                                                                                                                 | Card de artigo é o RFF05, da v2                                                                                                                                     |
| Texto do post           | `escapeCommentary` escapa os caracteres reservados do *Little Text Format*. `#` só é escapado quando não começa uma hashtag                                                                 | Sem isso o post sai cortado; com o escape total, as hashtags deixariam de funcionar                                                                                  |
| Prisma 7                | Generator `prisma-client` com saída em `src/generated/` (fora do Git, gerado no `postinstall`) + `@prisma/adapter-pg`                                                                        | Padrão atual do Prisma                                                                                                                                              |
| Execução da API       | ESM rodando com `tsx` também em produção; `tsc` só checa tipos                                                                                                                                | Sem etapa de build no backend                                                                                                                                        |
| Supabase                | RLS ligado nas tabelas, sem nenhuma policy                                                                                                                                                            | A API acessa pelo Postgres; a Data API pública do Supabase fica bloqueada                                                                                           |
| Logs                    | JSON, uma linha por evento: cada requisição (método, caminho, status, duração), cada chamada ao LinkedIn e cada erro. Sem query string, token, senha, hash ou arquivo                            | RNF07, RNF19 e RNF21 (o callback do OAuth traz `code` na query)                                                                                                    |
| Sessão no front        | JWT no `localStorage`, como na arquitetura. O front lê o `exp` só para não abrir o app com a sessão vencida; qualquer 401 encerra a sessão com "Sua sessão expirou. Entre novamente."       | RN09, UC01 A1                                                                                                                                                        |
| Cores                   | Todas em `styles/theme.ts`, com os nomes das variáveis do Figma. As do cartão de prévia (que imitam o feed claro do LinkedIn) não são variáveis no Figma e ficaram em `theme.colors.previa` | `CLAUDE.md`: nenhuma cor solta                                                                                                                                     |
| Prévia (RF13)          | O autor aparece como "Você"                                                                                                                                                                          | O sistema não guarda nome nem foto do LinkedIn (requisitos, 8.1)                                                                                                    |
| Celular                 | Abaixo de 768 px vale o frame "Editor — celular": abas Escrever, Histórico e Conta; **Sair** fica no fim da tela Conta                                                                        | As abas do Figma não têm Sair                                                                                                                                      |
| Fontes                  | Inter e Space Grotesk pelo Google Fonts, no `index.html`                                                                                                                                            | Sem pacote novo                                                                                                                                                      |

## Privacidade e exclusão de dados (RNF22)

O sistema guarda e-mail, hash da senha, o identificador (`sub`) e o token do LinkedIn e os dados dos posts (texto, link, tipo e quantidade de anexos, status). Imagens e vídeos não são guardados.

Para apagar tudo de um usuário (posts, conexão e conta):

```bash
yarn data:delete --email eu@exemplo.com            # mostra o que seria apagado
yarn data:delete --email eu@exemplo.com --confirm  # apaga, numa transação
```

Depois disso, remova também o acesso do app no LinkedIn: *Configurações → Privacidade de dados → Serviços permitidos*. Os posts já publicados continuam no LinkedIn e só podem ser apagados lá (RN11).

## Deploy

A v1 ainda não foi publicada. Pela arquitetura, o front vai para a Vercel, a API para o Render e o banco fica no Supabase. Pontos a acertar:

- **API:** `NODE_ENV=production` (a API passa a exigir URLs `https://`), `DATABASE_URL` com a string do *Session pooler*, `FRONTEND_URL` com a URL do front e `LINKEDIN_REDIRECT_URI` com `https://{api}/linkedin/callback`. Antes de subir, rode `yarn prisma migrate deploy`; o comando de start é `yarn start`.
- **Front:** `VITE_API_URL` com a URL da API e build com `yarn build`. O `frontend/vercel.json` manda todas as rotas para o `index.html`; sem isso, o retorno do OAuth para `/conta` daria 404.
- **LinkedIn:** cadastre a URL de callback de produção no app, além da local.
- **Planos gratuitos (RNF20):** no Render gratuito, a API dorme depois de uns 15 minutos sem uso. Um monitor externo chama a API a cada 5 minutos para mantê-la ligada, o que o agendamento (v1.1) exige. As 750 horas mensais do plano só cobrem um serviço ligado o mês inteiro.

## Rastreabilidade

Onde cada requisito funcional está no código e nos testes (a matriz RF × caso de uso × regra está em [docs/requisitos.md](docs/requisitos.md#10-matriz-de-rastreabilidade)).

| RF                        | API                                                    | Front                                  | Testes                                                                          |
| ------------------------- | ------------------------------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------- |
| RF01 Login                | `POST /auth/login`                                   | Login, `AuthContext`, `lib/api.ts` | `auth.test.ts`, `authService.test.ts`, `session.test.ts`, `api.test.ts` |
| RF02 Sair                 | JWT sem estado no servidor                             | Menu (desktop) e Conta (celular)       | conferido no navegador                                                          |
| RF03 Trocar senha         | `PATCH /auth/password`                               | Conta                                  | `auth.test.ts`, `authService.test.ts`                                       |
| RF04 Status da conexão   | `GET /linkedin/status`                               | Conta, cabeçalho, Editor              | `linkedin.test.ts`, `linkedinStatus.test.ts`                                |
| RF05 Conectar             | `GET /linkedin/auth-url`, `GET /linkedin/callback` | Conta                                  | `linkedin.test.ts`, `linkedinClient.test.ts`, `jwt.test.ts`               |
| RF06 Aviso de expiração | status `EXPIRING_SOON` e `EXPIRED`                 | Aviso em todas as telas, Conta         | `linkedin.test.ts`, `linkedinStatus.test.ts`                                |
| RF07 Texto                | `POST /posts`                                        | Editor                                 | `posts.test.ts`, `escapeCommentary.test.ts`                                 |
| RF08 Imagens              | Images API; `multiImage` com 2 a 20                    | Editor                                 | `posts.test.ts`, `fileSignature.test.ts`, `media.test.ts`                       |
| RF09 Vídeo               | Videos API, em partes                                  | Editor                                 | `posts.test.ts`, `media.test.ts`                                            |
| RF10 Link                 | link no fim do texto                                   | Editor                                 | `posts.test.ts`, `post.test.ts`                                             |
| RF11 Visibilidade         | `visibility`                                         | Editor                                 | `posts.test.ts`                                                               |
| RF12 Contador             | limite no schema zod                                   | Editor                                 | `posts.test.ts`, `post.test.ts`, `format.test.ts`                         |
| RF13 Prévia              | n/a                                                    | `PostPreview`                        | conferido no navegador                                                          |
| RF14 Publicar             | `postsService.create` e `retry`                    | Editor, Histórico                     | `posts.test.ts`                                                               |
| RF15 Resultado            | `postUrl` e `error` no post                        | Editor                                 | `posts.test.ts`                                                               |
| RF16 Histórico           | `GET /posts`                                         | Histórico                             | `posts.test.ts`, `format.test.ts`                                           |
| RF17 Abrir no LinkedIn    | `postUrl`                                            | `HistoryItem`                        | `posts.test.ts`                                                               |
| RF18 Tentar novamente     | `POST /posts/:id/retry`                              | `HistoryItem`, Editor                | `posts.test.ts`                                                               |

Requisitos não funcionais que dependem de produção ou de teste manual: RNF07 e RNF08 (tempos, medidos pelo log de requisições), RNF12 (o contraste de todos os pares de texto do tema passa de 4,5:1; falta rodar o Lighthouse), RNF17 (navegadores) e RNF20 (planos gratuitos). RNF23 é Won't na v1.
