# LinkPost — Especificação de Requisitos de Software

Dec 3, 2026 · @Luiz

## 1. Introdução

### 1.1 Propósito

Este documento especifica os requisitos da versão 1 do LinkPost, um sistema web para compor e publicar posts no LinkedIn a partir de um único lugar, e da versão 1.1, que acrescenta o agendamento. Ele é a referência para desenvolvimento, testes e evolução do produto, e segue a estrutura da ISO/IEC/IEEE 29148 (sucessora da IEEE 830).

### 1.2 Escopo

O LinkPost v1 permite ao seu único usuário:

- entrar no sistema com e-mail e senha;
- conectar a própria conta do LinkedIn;
- escrever um post com imagens (até 20), um vídeo ou um link e publicá-lo no perfil pessoal;
- agendar o post para uma data e hora, e alterar ou cancelar o agendamento (v1.1);
- acompanhar o histórico de publicações e reenviar as que falharam.

Ficam fora da v1: melhoria de texto com IA, rascunhos, edição ou exclusão de posts publicados, métricas de engajamento, múltiplos usuários e pagamento. Esses itens estão na seção 9 como requisitos futuros.

### 1.3 Convenções

| Prefixo | Significado | Exemplo |
| --- | --- | --- |
| RF | Requisito funcional | RF13 |
| RNF | Requisito não funcional | RNF08 |
| RN | Regra de negócio | RN02 |
| UC | Caso de uso | UC04 |
| RFF | Requisito futuro | RFF01 |

A prioridade segue o método **MoSCoW**:

| Prioridade | Significado na v1 |
| --- | --- |
| Must | Obrigatório; sem ele a v1 não é entregue |
| Should | Importante; entra na v1 salvo impedimento forte |
| Could | Desejável; entra se sobrar tempo |
| Won't | Fora desta versão; registrado para o futuro |

As palavras **deve** e **pode** indicam, respectivamente, obrigação e opção.

### 1.4 Referências

- LinkPost — Documento de Arquitetura (documento irmão, com stack, componentes, endpoints e modelo de dados).
- [LinkedIn Posts API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api)
- [LinkedIn Images API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/images-api)
- [Share on LinkedIn (permissão w\_member\_social)](https://developer.linkedin.com/documents/share-api)
- ISO/IEC/IEEE 29148:2018 — Engenharia de requisitos.
- ISO/IEC 25010 — Modelo de qualidade de produto de software.
- Lei nº 13.709/2018 (LGPD).

### 1.5 Histórico de revisões

| Versão | Data | Autor | Alteração |
| --- | --- | --- | --- |
| 0.1 | 03/12/2026 | Luiz | Versão inicial da especificação |
| 0.2 | 10/12/2026 | Luiz | Agendamento entra no escopo como v1.1: RF19 a RF21, RN15 a RN20, UC08, UC09, RNF24 e RNF25; ajustes em RF16, RN07, RN08, RN13 e RNF02 |

## 2. Descrição geral

### 2.1 Perspectiva do produto

O LinkPost é um sistema novo e independente, formado por uma aplicação web (React + Vite) e uma API REST própria (Node + Express + Prisma + PostgreSQL). Ele depende da API do LinkedIn para autorizar o acesso e publicar os posts. A partir da v1.1, usa também o Supabase Storage para guardar a mídia dos posts agendados até o horário da publicação.

### 2.2 Funções do produto

- Autenticação e gestão da própria senha.
- Conexão e reconexão da conta do LinkedIn.
- Composição e publicação de posts com texto e anexo opcional (até 20 imagens, um vídeo ou um link).
- Agendamento de posts para uma data e hora, com alteração e cancelamento.
- Histórico de publicações com reenvio das que falharam.

### 2.3 Atores

| Ator | Tipo | Descrição |
| --- | --- | --- |
| Usuário | Primário, humano | O dono do sistema. É o único usuário cadastrado, tem perfil pessoal no LinkedIn e familiaridade com tecnologia. Usa o sistema no computador e no celular. |
| LinkedIn | Secundário, sistema externo | Plataforma que autoriza o acesso (OAuth 2.0) e recebe as publicações (Posts, Images e Videos API). |

### 2.4 Restrições

- **Tecnologia do backend:** Node + TypeScript, Express, Prisma, PostgreSQL, zod, jsonwebtoken, bcryptjs, cors, dotenv, multer, tsx, Yarn e Biome.
- **Tecnologia do frontend:** Vite + TypeScript, React, react-router-dom, Axios, styled-components, lucide-react e Biome.
- **Estrutura de pastas:** o padrão do autor (backend: `config`, `data`, `lib`, `middleware`, `routes`, `schemes`,controllers, repositories  `services`, `types`; frontend: `assets`, `components`, `contexts`, `hooks`, `lib`, `pages`, `routes`, `services`, `types`), com cada tela em uma pasta com `index.tsx` e `styles.ts`.
- **LinkedIn:** só permite publicar em nome de quem autorizou o app, com a permissão `w_member_social`; o token vale 60 dias e não é renovado automaticamente para apps comuns.
- **Custo:** operar dentro de planos gratuitos de hospedagem e banco.
- **Armazenamento:** a mídia dos posts agendados fica no plano gratuito do Supabase Storage, que tem 1 GB no total e 50 MB por arquivo.

### 2.5 Premissas e dependências

- O usuário possui um app criado no LinkedIn Developers, vinculado a uma Página, com os produtos "Share on LinkedIn" e "Sign In with LinkedIn using OpenID Connect" ativos.
- A API do LinkedIn permanece disponível e compatível com a versão configurada; quando o LinkedIn aposentar uma versão, o sistema precisa ser atualizado.
- O usuário tem conexão à internet suficiente para enviar arquivos de até 50 MB.
- A API fica ligada o tempo todo: um monitor externo a chama a cada 5 minutos, e é isso que permite publicar os posts agendados no horário.

## 3. Requisitos funcionais

São 21 requisitos funcionais: 11 Must, 9 Should e 1 Could. Do RF19 ao RF21, eles entram na v1.1. Cada um diz o que o sistema deve fazer, não como.

| ID | Módulo | Requisito | Prioridade |
| --- | --- | --- | --- |
| RF01 | Acesso | O sistema deve autenticar o usuário por e-mail e senha e manter a sessão ativa conforme RN09. | Must |
| RF02 | Acesso | O sistema deve permitir encerrar a sessão (sair) a qualquer momento. | Must |
| RF03 | Acesso | O sistema deve permitir trocar a senha, informando a senha atual e a nova. | Should |
| RF04 | LinkedIn | O sistema deve exibir se a conta do LinkedIn está conectada e até quando a conexão é válida. | Must |
| RF05 | LinkedIn | O sistema deve permitir conectar a conta do LinkedIn por meio da autorização OAuth 2.0 do LinkedIn. | Must |
| RF06 | LinkedIn | O sistema deve avisar quando a conexão estiver perto de expirar ou expirada e oferecer a reconexão. | Should |
| RF07 | Publicação | O sistema deve permitir escrever o texto de um post. | Must |
| RF08 | Publicação | O sistema deve permitir anexar uma ou mais imagens ao post (até 20). | Must |
| RF09 | Publicação | O sistema deve permitir anexar um vídeo ao post. | Must |
| RF10 | Publicação | O sistema deve permitir anexar um link ao post. | Should |
| RF11 | Publicação | O sistema deve permitir escolher a visibilidade do post: Público ou Só conexões. | Should |
| RF12 | Publicação | O sistema deve exibir um contador de caracteres do texto, indicando o limite. | Should |
| RF13 | Publicação | O sistema deve pré-visualizar o post (texto e anexo) antes da publicação. | Could |
| RF14 | Publicação | O sistema deve publicar o post no perfil pessoal do usuário no LinkedIn. | Must |
| RF15 | Publicação | O sistema deve informar o resultado da publicação: o link do post em caso de sucesso, ou o motivo em caso de falha. | Must |
| RF16 | Histórico | O sistema deve listar os posts enviados, do mais recente ao mais antigo, com data, trecho do texto, tipo de anexo e status. Os posts agendados aparecem com a data e a hora marcadas. | Must |
| RF17 | Histórico | O sistema deve permitir abrir no LinkedIn um post publicado a partir do histórico. | Should |
| RF18 | Histórico | O sistema deve permitir tentar publicar novamente um post que falhou. | Should |
| RF19 | Agendamento | O sistema deve permitir agendar um post para uma data e hora e publicá-lo sozinho nesse horário. | Must |
| RF20 | Agendamento | O sistema deve permitir alterar a data e a hora de um post agendado antes de a publicação começar. | Should |
| RF21 | Agendamento | O sistema deve permitir cancelar um post agendado antes de a publicação começar. | Should |

## 4. Regras de negócio

Regras de negócio são as políticas que valem independentemente da tela ou da tecnologia. Os requisitos e os casos de uso as referenciam pelo ID.

| ID | Regra |
| --- | --- |
| RN01 | O sistema tem um único usuário, criado pelo script de seed. Não existe autocadastro. |
| RN02 | O texto do post é obrigatório e deve ter de 1 a 3.000 caracteres, o limite do LinkedIn. |
| RN03 | Um post tem um tipo de anexo só: até 20 imagens (o limite do LinkedIn), um vídeo ou um link. Imagens e vídeo não se misturam. |
| RN04 | Imagens aceitas: JPG, PNG e GIF. Vídeo aceito: MP4. Tamanho máximo: 50 MB por arquivo e 100 MB somando os arquivos do post. |
| RN05 | A visibilidade padrão de um post novo é Público. |
| RN06 | Só é possível publicar com a conta do LinkedIn conectada e com a conexão dentro da validade. |
| RN07 | Um post com status Publicando não pode ser enviado de novo até terminar, para evitar duplicidade no LinkedIn. Só um post fica Publicando por vez: se outro estiver Publicando no horário de um agendado, o agendado sai na rodada seguinte do publicador. |
| RN08 | Só posts com status Falhou podem ser reenviados. Se o post tinha imagens ou vídeo e os arquivos não estão mais guardados (RN20), eles devem ser anexados de novo, do mesmo tipo e na mesma quantidade. |
| RN09 | A sessão no sistema expira 7 dias após o login. |
| RN10 | A conexão com o LinkedIn vale 60 dias. O aviso de expiração aparece nos últimos 7 dias. |
| RN11 | Posts publicados não são editados nem excluídos pelo sistema; isso é feito no próprio LinkedIn. |
| RN12 | A nova senha deve ter no mínimo 8 caracteres e ser diferente da atual. |
| RN13 | Um post passa pelos status Publicando → Publicado ou Publicando → Falhou. Um post agendado começa como Agendado e passa a Publicando no horário marcado. Um reenvio volta o status para Publicando. |
| RN14 | O sistema guarda o motivo de toda falha de publicação junto ao post. |
| RN15 | A data e a hora de um agendamento são escolhidas no fuso de Brasília. O horário precisa estar no futuro e antes do fim da validade da conexão com o LinkedIn (RN10). |
| RN16 | O post agendado é publicado em geral até 2 minutos depois do horário marcado. Se o sistema estiver fora do ar nesse momento, ele é publicado assim que o sistema voltar. |
| RN17 | Até a publicação começar, um post agendado pode ter a data e a hora alteradas ou ser cancelado. Texto, anexos e visibilidade não mudam: para isso, o usuário cancela e agenda de novo. |
| RN18 | Cancelar um agendamento apaga o post e os arquivos dele. O post cancelado não fica no histórico. |
| RN19 | As imagens e o vídeo de um post agendado ficam guardados temporariamente. Eles são apagados quando o post é publicado ou cancelado, ou 7 dias depois de uma falha. |
| RN20 | Enquanto os arquivos de um post que falhou estiverem guardados (RN19), o reenvio não pede os arquivos de novo. Depois disso, vale a RN08. |

## 5. Requisitos não funcionais

Os requisitos não funcionais estão agrupados pelas características de qualidade da ISO/IEC 25010. Cada um tem um critério verificável, para que dê para dizer se foi atendido.

| ID | Categoria | Requisito | Como verificar | Prioridade |
| --- | --- | --- | --- | --- |
| RNF01 | Segurança | Senhas devem ser armazenadas apenas como hash bcrypt, com custo mínimo 10. | Inspeção do banco e do código | Must |
| RNF02 | Segurança | Nenhum segredo (JWT, client secret, token do LinkedIn, URL do banco, chave secreta do Supabase) pode chegar ao navegador. | Busca no bundle do front; revisão das variáveis `VITE_` | Must |
| RNF03 | Segurança | Toda rota da API, exceto login e callback do LinkedIn, deve exigir um JWT válido. | Teste de integração: rota sem token responde 401 | Must |
| RNF04 | Segurança | A API deve aceitar requisições de navegador só da origem do front (CORS). | Teste com origem diferente | Must |
| RNF05 | Segurança | O fluxo OAuth deve usar um parâmetro `state` assinado, válido por 10 minutos. | Teste: callback com `state` inválido ou vencido é recusado | Must |
| RNF06 | Segurança | Em produção, toda comunicação deve usar HTTPS. | Inspeção das URLs de deploy | Must |
| RNF07 | Desempenho | Rotas que não chamam o LinkedIn devem responder em até 500 ms em 95% das requisições. | Medição nos logs de produção | Should |
| RNF08 | Desempenho | Publicar post só de texto ou com imagem deve levar até 10 s, do clique ao resultado. | Teste manual cronometrado | Should |
| RNF09 | Desempenho | Durante o envio de vídeo, a tela deve mostrar que a publicação está em andamento e bloquear um segundo clique. | Teste manual | Must |
| RNF10 | Usabilidade | As telas devem funcionar sem rolagem horizontal a partir de 360 px de largura. | Teste no DevTools e em um celular real | Must |
| RNF11 | Usabilidade | Mensagens de erro devem estar em português e dizer o que fazer (ex.: "Conexão com o LinkedIn expirou. Reconecte para publicar."). | Revisão das mensagens | Must |
| RNF12 | Acessibilidade | A interface deve atender ao nível AA da WCAG 2.1 nos pontos básicos: contraste mínimo de 4,5:1, navegação completa por teclado, foco visível e rótulo em todo campo. | Lighthouse ≥ 90 em Acessibilidade + teste com teclado | Should |
| RNF13 | Confiabilidade | Uma falha do LinkedIn não pode fazer o post sumir: ele fica salvo com status Falhou e o motivo (RN14). | Teste de integração com o LinkedIn simulado retornando erro | Must |
| RNF14 | Manutenibilidade | O código deve usar TypeScript em modo `strict` e passar no Biome sem erros. | `yarn biome check` no CI ou antes do commit | Must |
| RNF15 | Manutenibilidade | O código deve seguir a estrutura de pastas definida em 2.4, com cada tela em `index.tsx` + `styles.ts`. | Revisão de código | Must |
| RNF16 | Testabilidade | Os services do backend devem ter testes unitários (Vitest) e as rotas, testes de integração (Supertest), com o LinkedIn simulado. Meta inicial: 70% de cobertura de linhas nos services. | Relatório de cobertura do Vitest | Should |
| RNF17 | Compatibilidade | A interface deve funcionar nas duas versões mais recentes do Chrome, Firefox, Safari e Edge. | Teste manual nos navegadores | Should |
| RNF18 | Compatibilidade | A versão da API do LinkedIn deve ser configurável por variável de ambiente, sem mudança de código. | Inspeção do `config/env.ts` | Must |
| RNF19 | Observabilidade | A API deve registrar em log estruturado (JSON) todo erro e toda chamada ao LinkedIn, com rota, status e duração. Tokens, senhas e conteúdo de arquivos nunca são registrados. | Inspeção dos logs | Should |
| RNF20 | Custo | O sistema deve operar dentro dos planos gratuitos de hospedagem e banco escolhidos. | Painel de uso dos provedores | Should |
| RNF24 | Confiabilidade | O publicador nunca publica o mesmo post agendado duas vezes, nem quando duas rodadas coincidem. Uma publicação interrompida por um reinício vira Falhou e não é refeita sozinha. | Teste de integração com duas rodadas simultâneas | Must |
| RNF25 | Segurança | Os arquivos dos posts agendados ficam num bucket privado, que só a API acessa. | Inspeção da configuração do bucket; acesso sem a chave é recusado | Must |

## 6. Casos de uso

São nove casos de uso; o UC08 e o UC09 entram na v1.1. O Usuário inicia todos; o LinkedIn participa dos que conectam a conta ou publicam.

&#91;embedded content: diagrama de casos de uso · 2 atores, 7 casos\]

Os três casos destacados dependem do LinkedIn; os demais acontecem só entre o Usuário e o LinkPost.

### UC01 — Fazer login

| Campo | Descrição |
| --- | --- |
| Ator | Usuário |
| Requisitos | RF01 · RN01, RN09 |
| Pré-condição | O usuário existe (criado pelo seed) e não está com sessão ativa. |
| Pós-condição | Sessão ativa por 7 dias; usuário na tela Editor. |

**Fluxo principal**

1. O usuário acessa o sistema.
2. O sistema exibe a tela de login.
3. O usuário informa e-mail e senha e confirma.
4. O sistema valida as credenciais e inicia a sessão.
5. O sistema exibe a tela Editor.

**Fluxos alternativos**

- **A1 — Sessão expira durante o uso (RN09):** em qualquer tela, o sistema encerra a sessão e volta ao passo 2, com o aviso "Sua sessão expirou. Entre novamente."

**Fluxos de exceção**

- **E1 — Credenciais inválidas (passo 4):** o sistema exibe "E-mail ou senha incorretos", sem dizer qual dos dois, e permanece no passo 3.
- **E2 — Campo vazio ou e-mail mal formatado (passo 3):** o sistema destaca o campo e não envia a requisição.

### UC02 — Trocar senha

| Campo | Descrição |
| --- | --- |
| Ator | Usuário |
| Requisitos | RF03 · RN12 |
| Pré-condição | Usuário com sessão ativa. |
| Pós-condição | Nova senha gravada como hash; a antiga deixa de funcionar. |

**Fluxo principal**

1. O usuário abre a opção Trocar senha.
2. O usuário informa a senha atual, a nova e a confirmação da nova.
3. O sistema valida as três e grava a nova senha.
4. O sistema confirma: "Senha alterada."

**Fluxos de exceção**

- **E1 — Senha atual incorreta:** o sistema avisa e permanece no passo 2.
- **E2 — Nova senha fora da regra RN12 ou confirmação diferente:** o sistema indica o problema no campo e permanece no passo 2.

### UC03 — Conectar conta do LinkedIn

| Campo | Descrição |
| --- | --- |
| Atores | Usuário (primário), LinkedIn (secundário) |
| Requisitos | RF04, RF05, RF06 · RN10 |
| Pré-condição | Usuário com sessão ativa. |
| Pós-condição | Conexão com o LinkedIn válida por 60 dias. |

**Fluxo principal**

1. O usuário abre a tela Conectar LinkedIn.
2. O sistema exibe o status da conexão: "Não conectado".
3. O usuário aciona Conectar.
4. O sistema redireciona o usuário para a tela de autorização do LinkedIn.
5. O usuário autoriza o LinkPost a publicar em seu nome.
6. O LinkedIn devolve o usuário ao sistema com o código de autorização.
7. O sistema valida a requisição, obtém o acesso, identifica o perfil e grava a conexão.
8. O sistema exibe "Conectado até dd/mm/aaaa".

**Fluxos alternativos**

- **A1 — Já conectado (passo 2):** o sistema exibe a data de validade e a opção Reconectar, que segue do passo 4.
- **A2 — Conexão expira em até 7 dias ou já expirou (RF06):** o sistema exibe um aviso em todas as telas com atalho para este caso de uso.

**Fluxos de exceção**

- **E1 — Usuário nega a autorização (passo 5):** o sistema volta ao passo 2 com "A conexão foi cancelada no LinkedIn."
- **E2 — Requisição de retorno inválida ou vencida (passo 7):** o sistema recusa, não grava nada e pede para conectar de novo.
- **E3 — LinkedIn indisponível (passos 4 a 7):** o sistema informa que o LinkedIn não respondeu e mantém o status anterior.

### UC04 — Publicar post

| Campo | Descrição |
| --- | --- |
| Atores | Usuário (primário), LinkedIn (secundário) |
| Requisitos | RF07 a RF15 · RN02 a RN07, RN13, RN14 |
| Pré-condição | Usuário com sessão ativa e conexão com o LinkedIn válida (RN06). |
| Pós-condição | Post publicado no LinkedIn e registrado no histórico como Publicado, ou registrado como Falhou com o motivo. |

**Fluxo principal**

1. O usuário abre a tela Editor.
2. O usuário escreve o texto; o sistema mostra a contagem de caracteres (RF12).
3. O usuário anexa até 20 imagens ou um vídeo (opcional).
4. O usuário escolhe a visibilidade; o padrão é Público (RN05).
5. O sistema exibe a pré-visualização do post (RF13).
6. O usuário aciona Publicar.
7. O sistema valida o post, registra-o como Publicando e bloqueia um novo envio (RN07).
8. O sistema envia a mídia ao LinkedIn.
9. O sistema cria o post no LinkedIn.
10. O sistema registra o post como Publicado e exibe o link para abri-lo no LinkedIn.

**Fluxos alternativos**

- **A1 — Post sem mídia (passo 3):** o passo 8 não ocorre.
- **A2 — Post com link (passo 3):** o usuário informa uma URL; o sistema a inclui ao final do texto e o passo 8 não ocorre.
- **A3 — Agendar (passo 6):** em vez de Publicar, o usuário escolhe agendar o post e segue para o UC08.

**Fluxos de exceção**

- **E1 — Texto vazio ou acima de 3.000 caracteres (RN02):** o botão Publicar fica desabilitado e o contador indica o problema.
- **E2 — Arquivo de tipo ou tamanho não aceito, mais de 20 imagens ou imagens com vídeo (RN03, RN04):** o sistema recusa o anexo e diz o motivo.
- **E3 — Conexão com o LinkedIn ausente ou expirada (RN06):** o sistema impede a publicação e oferece o UC03; o texto digitado é mantido na tela.
- **E4 — LinkedIn recusa ou não responde (passos 8 e 9):** o sistema registra o post como Falhou com o motivo (RN14), exibe o erro e oferece o UC06.

### UC05 — Consultar histórico

| Campo | Descrição |
| --- | --- |
| Ator | Usuário |
| Requisitos | RF16, RF17 |
| Pré-condição | Usuário com sessão ativa. |
| Pós-condição | Nenhuma alteração de dados. |

**Fluxo principal**

1. O usuário abre a tela Histórico.
2. O sistema lista os posts do mais recente ao mais antigo, com data, início do texto, tipo de anexo e status.
3. O usuário aciona Abrir no LinkedIn em um post Publicado.
4. O sistema abre o post no LinkedIn em uma nova aba.

**Fluxos alternativos**

- **A1 — Nenhum post ainda:** o sistema exibe "Você ainda não publicou nada" e um atalho para o Editor.
- **A2 — Post com status Falhou:** o sistema exibe o motivo e a opção Tentar novamente (UC06).
- **A3 — Post com status Agendado:** o sistema exibe a data e a hora marcadas e as opções Alterar horário e Cancelar (UC09).

### UC06 — Reenviar post com falha

| Campo | Descrição |
| --- | --- |
| Atores | Usuário (primário), LinkedIn (secundário) |
| Requisitos | RF18 · RN06, RN07, RN08, RN13, RN14, RN20 |
| Pré-condição | Existe um post com status Falhou. |
| Pós-condição | O mesmo post passa a Publicado, ou continua Falhou com o novo motivo. |

**Fluxo principal**

1. No histórico, o usuário aciona Tentar novamente em um post com status Falhou.
2. O sistema registra o post como Publicando.
3. O sistema executa os passos 8 a 10 do UC04.

**Fluxos alternativos**

- **A1 — Post tinha imagens ou vídeo e os arquivos não estão mais guardados (RN08):** antes do passo 2, o sistema pede os arquivos de novo, na mesma quantidade.
- **A2 — Post agendado que falhou, com os arquivos ainda guardados (RN20):** o sistema usa os arquivos guardados e não pede nada.

**Fluxos de exceção**

- Os mesmos E3 e E4 do UC04.

### UC07 — Sair

| Campo | Descrição |
| --- | --- |
| Ator | Usuário |
| Requisitos | RF02 |
| Pré-condição | Usuário com sessão ativa. |
| Pós-condição | Sessão encerrada neste navegador. |

**Fluxo principal**

1. O usuário aciona Sair.
2. O sistema descarta a sessão e exibe a tela de login.

### UC08 — Agendar post

| Campo | Descrição |
| --- | --- |
| Atores | Usuário (primário), LinkedIn (secundário, no horário marcado) |
| Requisitos | RF19, RF07 a RF13 · RN02 a RN07, RN13 a RN16, RN19 |
| Pré-condição | Usuário com sessão ativa e conexão com o LinkedIn válida (RN06). |
| Pós-condição | Post registrado como Agendado, com os arquivos guardados. No horário, ele passa a Publicado ou a Falhou com o motivo. |

**Fluxo principal**

1. O usuário executa os passos 1 a 5 do UC04.
2. O usuário escolhe agendar e informa a data e a hora.
3. O usuário aciona Agendar.
4. O sistema valida o post e o horário (RN15), guarda os arquivos e registra o post como Agendado.
5. O sistema exibe "Agendado para dd/mm/aaaa · hh:mm".
6. No horário marcado (RN16), sem o usuário presente, o sistema registra o post como Publicando e executa os passos 8 e 9 do UC04.
7. O sistema registra o post como Publicado e apaga os arquivos guardados (RN19).

**Fluxos alternativos**

- **A1 — Post sem mídia (passo 4):** nada é guardado, e o passo 7 não apaga arquivo.
- **A2 — Outro post Publicando no horário (passo 6, RN07):** o agendado espera a rodada seguinte do publicador.

**Fluxos de exceção**

- **E1 — Horário no passado ou depois da validade da conexão (passo 4, RN15):** o sistema recusa, diz o motivo e mantém o post na tela.
- **E2 — Os mesmos E1 a E3 do UC04 (passos 1 a 4).**
- **E3 — Falha ao guardar os arquivos (passo 4):** nada é registrado; o sistema pede para tentar de novo em alguns minutos.
- **E4 — Conexão vencida ou LinkedIn recusa no horário (passo 6):** o sistema registra o post como Falhou com o motivo (RN14) e mantém os arquivos guardados (RN19); no histórico, o usuário pode seguir para o UC06.

### UC09 — Alterar ou cancelar agendamento

| Campo | Descrição |
| --- | --- |
| Ator | Usuário |
| Requisitos | RF20, RF21 · RN15, RN17, RN18, RN19 |
| Pré-condição | Existe um post com status Agendado. |
| Pós-condição | O post fica com o novo horário, ou é apagado junto com os arquivos. |

**Fluxo principal**

1. No histórico, o usuário aciona Alterar horário em um post Agendado.
2. O usuário informa a nova data e hora.
3. O sistema valida o horário (RN15) e grava.
4. O sistema exibe o post com o novo horário.

**Fluxos alternativos**

- **A1 — Cancelar (passo 1):** o usuário aciona Cancelar e confirma. O sistema apaga o post e os arquivos (RN18, RN19) e o tira da lista.

**Fluxos de exceção**

- **E1 — A publicação já começou (RN17):** o sistema avisa "Este post já começou a ser publicado" e atualiza a lista.
- **E2 — Horário inválido (passo 3, RN15):** o sistema indica o problema no campo e permanece no passo 2.

## 7. Interfaces externas

### 7.1 Interface com o usuário

| Tela | Casos de uso | Elementos principais |
| --- | --- | --- |
| Login | UC01 | Campos e-mail e senha, botão Entrar, mensagem de erro |
| Editor | UC04, UC08 | Campo de texto com contador, seletor de anexo (imagem, vídeo ou link), visibilidade, pré-visualização, escolha entre publicar agora e agendar (com data e hora), botão Publicar ou Agendar com estado de carregamento |
| Histórico | UC05, UC06, UC09 | Posts agendados no topo, com data e hora marcadas e as ações Alterar horário e Cancelar; lista de posts com data, trecho, ícone do anexo, status, ações Abrir no LinkedIn e Tentar novamente |
| Conectar LinkedIn | UC03 | Status da conexão, data de validade, botão Conectar ou Reconectar |
| Trocar senha | UC02 | Senha atual, nova senha, confirmação |
| Layout comum | UC07 | Menu com Editor, Histórico, LinkedIn e Sair; aviso de expiração da conexão (RF06) |

Idioma da interface: português do Brasil. Datas no formato dd/mm/aaaa, no fuso de Brasília.

### 7.2 Interface com o LinkedIn

| Operação | Recurso do LinkedIn | Usado em |
| --- | --- | --- |
| Autorizar o app | OAuth 2.0 (`/oauth/v2/authorization` e `/oauth/v2/accessToken`), escopos `openid profile w_member_social` | UC03 |
| Identificar o perfil | `GET /v2/userinfo` | UC03 |
| Enviar imagem | Images API (`initializeUpload` + envio do arquivo) | UC04, UC06, UC08 |
| Enviar vídeo | Videos API (`initializeUpload`, envio em partes, `finalizeUpload`) | UC04, UC06, UC08 |
| Criar post | Posts API (`POST /rest/posts`) | UC04, UC06, UC08 |

Toda chamada à API REST do LinkedIn envia os headers `LinkedIn-Version` (configurável, RNF18) e `X-Restli-Protocol-Version: 2.0.0`.

### 7.3 Interface de comunicação

- Front e API se comunicam por HTTP/JSON (HTTPS em produção); a publicação com arquivo usa `multipart/form-data`.
- A autenticação entre front e API usa o header `Authorization: Bearer <JWT>`.
- O contrato detalhado dos endpoints está no Documento de Arquitetura.

### 7.4 Interface com o Supabase Storage

| Operação | Recurso | Usado em |
| --- | --- | --- |
| Guardar os arquivos de um post agendado | API REST do Storage, bucket privado | UC08 |
| Ler os arquivos na hora de publicar ou reenviar | API REST do Storage | UC06, UC08 |
| Apagar os arquivos | API REST do Storage | UC06, UC08, UC09 |

Só a API acessa o bucket, com uma chave secreta que fica no `.env` do backend (RNF02, RNF25).

## 8. Dados e LGPD

O LinkPost guarda o mínimo de dados pessoais, todos do próprio usuário, para uma única finalidade: publicar no LinkedIn em seu nome. Como o titular dos dados é também o operador do sistema, a v1 não tem terceiros afetados; a seção existe para que a versão produto parta de uma base correta.

### 8.1 Dados armazenados

| Dado | Finalidade | Sensível? | Retenção |
| --- | --- | --- | --- |
| E-mail | Identificar o usuário no login | Não | Enquanto a conta existir |
| Hash da senha | Autenticar | Credencial (nunca a senha em texto) | Enquanto a conta existir |
| Identificador do perfil no LinkedIn (`sub`) | Definir o autor dos posts | Não | Enquanto a conexão existir |
| Token de acesso do LinkedIn | Publicar em nome do usuário | Credencial | Até expirar ou ser substituído |
| Texto, link, tipo e quantidade de anexos e status dos posts | Histórico | Não | Enquanto a conta existir |
| Imagens e vídeos de posts agendados | Publicar no horário marcado | Não | Até a publicação ou o cancelamento; até 7 dias depois de uma falha (RN19) |

O sistema **não** armazena as imagens e os vídeos de posts publicados na hora (eles vão direto ao LinkedIn), nem nome, foto ou qualquer outro dado do perfil do LinkedIn.

### 8.2 Requisitos de privacidade

| ID | Requisito | Prioridade |
| --- | --- | --- |
| RNF21 | Credenciais (hash da senha e token do LinkedIn) nunca são devolvidas por nenhuma rota da API nem aparecem em logs. | Must |
| RNF22 | Deve existir um procedimento documentado para apagar todos os dados do usuário (conta, conexão, posts e arquivos guardados), mesmo que seja um script. | Should |
| RNF23 | A política de privacidade fica como requisito da versão produto (RFF07). | Won't |

## 9. Requisitos futuros (Won't na v1)

Estes requisitos ficam registrados para as próximas versões e não devem ser construídos na v1. A arquitetura atual foi pensada para recebê-los sem reescrita.

| ID | Requisito futuro | Versão prevista | Depende de |
| --- | --- | --- | --- |
| RFF01 | Melhorar o texto do post com IA antes de publicar, comparando original e versão sugerida | v2 | API do Claude |
| RFF02 | Salvar rascunhos | v2 | — |
| RFF03 | Agendar a publicação para data e hora | Entrou na v1.1 como RF19 a RF21 | — |
| RFF04 | Guardar a mídia, com miniatura no histórico e reenvio sem novo upload | v2 | Supabase Storage (o mesmo bucket do agendamento) |
| RFF05 | Card de link com título, descrição e miniatura | v2 | RFF04 |
| RFF06 | Recuperar a senha por e-mail | v2 | Serviço de e-mail |
| RFF07 | Versão produto: cadastro aberto, vários usuários, política de privacidade e termos de uso | v3 | Revisão dos termos do LinkedIn |
| RFF08 | Plano pago com Stripe | v3 | RFF07 |
| RFF09 | Post com PDF (documento); várias imagens já estão na v1 (RF08) | v3 | — |
| RFF10 | Editar e excluir posts publicados pelo sistema | v3 | — |
| RFF11 | Métricas de engajamento dos posts | Sem previsão | Permissão restrita do LinkedIn |

## 10. Matriz de rastreabilidade

A matriz liga cada requisito funcional ao caso de uso que o realiza, às regras que o restringem e à tela onde aparece. Todo requisito tem ao menos um caso de uso; nenhum caso de uso fica sem requisito. Quando um requisito mudar, a matriz mostra o que mais precisa ser revisto.

| RF | Caso de uso | Regras de negócio | Tela |
| --- | --- | --- | --- |
| RF01 | UC01 | RN01, RN09 | Login |
| RF02 | UC07 | — | Layout comum |
| RF03 | UC02 | RN12 | Trocar senha |
| RF04 | UC03 | RN10 | Conectar LinkedIn |
| RF05 | UC03 | — | Conectar LinkedIn |
| RF06 | UC03 | RN10 | Layout comum |
| RF07 | UC04 | RN02 | Editor |
| RF08 | UC04 | RN03, RN04 | Editor |
| RF09 | UC04 | RN03, RN04 | Editor |
| RF10 | UC04 | RN03 | Editor |
| RF11 | UC04 | RN05 | Editor |
| RF12 | UC04 | RN02 | Editor |
| RF13 | UC04 | — | Editor |
| RF14 | UC04, UC06, UC08 | RN06, RN07, RN13 | Editor, Histórico |
| RF15 | UC04 | RN14 | Editor |
| RF16 | UC05 | RN13 | Histórico |
| RF17 | UC05 | RN11 | Histórico |
| RF18 | UC06 | RN08, RN20 | Histórico |
| RF19 | UC08 | RN15, RN16, RN19 | Editor |
| RF20 | UC09 | RN15, RN17 | Histórico |
| RF21 | UC09 | RN17, RN18, RN19 | Histórico |

## 11. Glossário

| Termo | Definição |
| --- | --- |
| Agendamento | Post marcado para ser publicado sozinho numa data e hora (RF19). |
| Anexo | Imagens, vídeo ou link incluídos em um post: até 20 imagens, um vídeo ou um link, sem misturar (RN03). |
| Bucket | Pasta privada no Supabase Storage onde a mídia dos posts agendados espera o horário da publicação. |
| Conexão com o LinkedIn | Autorização dada pelo usuário para o LinkPost publicar em seu nome; válida por 60 dias. |
| Hash | Resultado de uma função de mão única aplicada à senha; permite conferir a senha sem guardá-la. |
| JWT | JSON Web Token: credencial assinada que prova à API quem está logado. |
| MoSCoW | Método de priorização: Must, Should, Could, Won't. |
| OAuth 2.0 | Protocolo pelo qual o usuário autoriza um app a agir em seu nome sem entregar a senha. |
| Post | Publicação no feed do LinkedIn, formada por texto e anexo opcional. |
| Publicador | Rotina da API que roda a cada minuto e publica os posts agendados cujo horário chegou. |
| Sessão | Período em que o usuário fica logado no LinkPost sem informar a senha de novo (7 dias, RN09). |
| Status do post | Situação de um post no LinkPost: Agendado, Publicando, Publicado ou Falhou (RN13). |
| URN | Identificador do LinkedIn para pessoas, posts e mídias (ex.: `urn:li:person:...`). |
| Visibilidade | Quem pode ver o post: Público ou Só conexões. |
