
# LinkPost

Sistema web de uso pessoal para escrever um post, anexar mídia (imagem, vídeo ou link) e publicar no LinkedIn pela API oficial.

Documentação de referência (ler antes de cada fase):

- `docs/arquitetura.md`: componentes, endpoints, modelo de dados, fluxos e decisões (ADRs)
- `docs/requisitos.md`: requisitos funcionais (RF), não funcionais (RNF), regras de negócio (RN) e casos de uso (UC)
- Figma (telas, variáveis de cor e componentes): https://www.figma.com/design/bIwzk6ddbK9XqWfHgToANY

## Estrutura do repositório

```
linkpost/
├─ backend/    # API REST
├─ frontend/   # SPA React
└─ docs/       # arquitetura e requisitos
```

## Backend

Stack: Node + TypeScript, Express, Prisma (PostgreSQL), zod, jsonwebtoken, bcryptjs, cors, dotenv, multer, tsx, Yarn, Biome. Testes: Vitest + Supertest.

```
backend/
├─ prisma/        # schema.prisma, migrations/, seed.ts
└─ src/
   ├─ config/      # env.ts (valida o .env com zod), cors.ts
   ├─ controllers/ # recebem req/res, chamam o service, respondem
   ├─ data/        # prisma.ts (instância única do PrismaClient)
   ├─ lib/         # linkedinClient.ts, storageClient.ts, jwt.ts, escapeCommentary.ts
   ├─ middleware/  # ensureAuthenticated, validate(schema), upload, errorHandler
   ├─ routes/      # auth, linkedin, posts, index
   ├─ schemes/     # schemas zod
   ├─ services/    # regra de negócio
   ├─ types/       # express.d.ts, tipos do LinkedIn, AppError
   └─ server.ts
```

Regras:

- Rota → controller → service. Regra de negócio só no service; controller fino.
- Todo body, query e params validado com zod em `schemes/` via middleware `validate`.
- Erros sobem como `AppError` e o `errorHandler` responde no formato `{ error: { code, message } }`.
- Toda consulta ao banco filtra por `req.user.id`, nunca por um id vindo do body. Única exceção: o publicador de agendados, que não atende requisição e usa o `userId` da própria linha do post.
- Segredos só no `.env` do backend. Token do LinkedIn e hash de senha nunca saem em resposta nem em log.
- Chamadas ao LinkedIn só por `lib/linkedinClient.ts`, com `fetch` nativo, headers `LinkedIn-Version` (do env) e `X-Restli-Protocol-Version: 2.0.0`.
- Mídia não é guardada: multer em memória → upload ao LinkedIn → descarta. Exceção (v1.1): a mídia de post agendado espera no bucket privado do Supabase Storage, só por `lib/storageClient.ts`, e só a limpeza do publicador apaga arquivos de lá (ver "Agendamento" em `docs/arquitetura.md`).

## Frontend

Stack: Vite + TypeScript, React, react-router-dom, Axios, styled-components, lucide-react, Biome.

```
frontend/src/
├─ assets/  components/  contexts/  hooks/  lib/  pages/  routes/  services/  types/
```

Regras:

- Cada tela é uma pasta em `pages/` com `index.tsx` (lógica e JSX) e `styles.ts` (styled-components). Componentes em `components/` seguem o mesmo par.
- Cores, fontes e espaçamentos vêm do tema do styled-components (`styles/theme.ts`), espelhando as variáveis do Figma (`fundo/base`, `destaque/base` etc.). Nada de cor solta no código.
- Ícones: lucide-react.
- Chamadas HTTP só por `services/`, usando a instância de `lib/api.ts` (interceptor que injeta o JWT e trata 401).
- Interface em português do Brasil, responsiva a partir de 360 px, WCAG AA básico (labels, foco visível, contraste).

## Convenções gerais

- Gerenciador de pacotes: Yarn. TypeScript em modo `strict`.
- `yarn biome check` sem erros antes de cada commit.
- Commits pequenos, em português, no formato `tipo: descrição` (feat, fix, refactor, test, docs, chore).
- Ao implementar um requisito, citar o ID (ex.: RF14, RN07) no commit ou no PR.
- Não adicionar bibliotecas fora da stack sem perguntar antes.
- Nunca commitar `.env`; manter `.env.example` atualizado.

## Comandos

- Backend: `yarn dev` (tsx watch), `yarn test`, `yarn prisma migrate dev`, `yarn prisma db seed`
- Frontend: `yarn dev`, `yarn build`
