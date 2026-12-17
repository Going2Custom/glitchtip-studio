# AGENTS.md

Guia para agentes de código (e pessoas) que trabalham neste repositório: o que é o projeto, como rodar e verificar, as particularidades da API do GlitchTip e como provisionar no Dokploy.

## O projeto

GlitchTip Studio é um frontend (SPA React) para o GlitchTip, mais um servidor Node pequeno, sem dependências, que serve o build e faz proxy da API. Ele não tem banco de dados: o estado do usuário (conexões e tema) fica no `localStorage`. Tudo que aparece na tela vem da API REST do GlitchTip (`/api/0/`, compatível com Sentry).

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm install` | instala dependências |
| `npm run dev` | Vite + proxy em http://localhost:5190 |
| `npm run build` | `tsc -b` (typecheck estrito) + build em `dist/` |
| `npm start` | servidor de produção (`server/index.mjs`) servindo `dist/` |
| `npm run lint` | oxlint |
| `docker build -t glitchtip-studio .` | imagem de produção |

Antes de concluir qualquer mudança: `npm run build` e `npm run lint` precisam passar, sem erros novos. Os avisos `set-state-in-effect`, `only-export-components` e `jsx-key` em tuplas de `KV` já existiam.

## GlitchTip local para desenvolvimento

```bash
docker compose -f dev/compose.yml up -d          # http://localhost:8010, projeto "glitchtip-studio-dev"
python dev/seed.py                               # requer sentry-sdk>=2.35,<3
```

- Login: `test@example.com` / `admin_pass`; org `org`; time `team`.
- Token de dev: a letra `d` repetida 64 vezes.
- O seed cria os projetos `project`, `checkout-api` e `storefront`, com erros, transações (com spans N+1), logs, releases, deploy, dois monitores, um alerta e um comentário.
- Se o bootstrap falhar com `relation "django_cache" does not exist`, rode `docker compose -f dev/compose.yml run --rm --entrypoint "" glitchtip python manage.py createcachetable` e suba de novo.
- `dev/openapi.json` é o spec do GlitchTip 6.2.6; use-o para conferir rotas e schemas. A versão ao vivo fica em `GET /api/openapi.json`.
- `dev/samples/` (ignorado no git) é onde guardar respostas capturadas. Essas respostas contêm o hostname da máquina, então nunca as versione.

## Estrutura

```
server/
  index.mjs       servidor de produção: estáticos + SPA fallback + handleProxy
  proxy.mjs       /__gt/* (proxy), /__gt-login, /__gt-config, /__health
src/
  App.tsx         rotas; tudo fica sob /:inst/:org/...
  lib/api.ts      apiRequest(): chama /__gt + x-gts-target + Bearer; devolve {data, next, prev, hits}
  lib/conn.tsx    conexões (localStorage gts.connections), useActive, useApi, useInfiniteApi, useApiMutation
  lib/types.ts    tipos da API escritos à mão (não há gerador; openapi-typescript exige TS 5)
  lib/format.ts   datas pt-BR, números, períodos, fillBuckets
  components/ui.tsx      design system: Button, Card, Input, Select, Modal, Table, Tabs, Segmented, JsonView...
  components/charts.tsx  gráficos SVG (BarChart, LineChart, Sparkbars, DistBar)
  components/IssueList.tsx, EventView.tsx, Layout.tsx, CommandPalette.tsx
  pages/          uma página por área (Issues, IssueDetail, Performance, Logs, Uptime, Releases, ...)
  pages/Explorer.tsx     API Explorer; a lista COVERED mapeia rotas → telas
deploy/dokploy/   compose para Dokploy (Studio sozinho / stack completa)
dev/              GlitchTip local + seed
```

## Convenções

- **Textos da interface em pt-BR.** Nomes de código em inglês, como já está no projeto.
- **Sem dependências novas** sem necessidade clara. Gráficos são SVG próprio; ícones vêm de `lucide-react`; estilo é Tailwind v4 (`@tailwindcss/vite`, sem config JS). O servidor (`server/`) deve continuar com **zero** dependências.
- **Dados sempre via `useApi` / `useInfiniteApi` / `useApiMutation`** (`src/lib/conn.tsx`). Mutations invalidam as queries da conexão e mostram toast. Não chame `fetch` direto para a API do GlitchTip.
- **Componentes de UI** vêm de `components/ui.tsx`. `Input` e `Select` ocupam a largura toda, a menos que a `className` traga `w-*`, `min-w-*` ou `flex-1`.
- **Rotas** novas entram em `App.tsx` sob `/:inst/:org`. Use `useActive()` para obter `{conn, inst, org, base}` e monte os links com `base`.
- **Cobertura da API:** ao criar tela para uma rota, adicione-a em `COVERED` no `Explorer.tsx`. O contador "N/143 operações de painel" do Explorer deve continuar em 143/143.
- **Tipos:** ao consumir um campo novo, confira o formato real (spec ou chamada ao GlitchTip local) e atualize `lib/types.ts`.
- **Segurança:**
  - O proxy remove `cookie`, `origin`, `referer`, `x-gts-*` e `sec-*`, e usa `redirect: 'manual'`. Não relaxe isso.
  - Nunca registre tokens ou senhas em logs.
  - `/__gt-login` não pode guardar a senha.

## Particularidades da API do GlitchTip (6.x)

- **Autenticação:** `Authorization: Bearer <token>`. `/api/0/api-tokens/` só aceita **sessão** (devolve 401 com token). Por isso o login por e-mail/senha usa a API de sessão do allauth (`/_allauth/browser/v1/auth/login`, cookie `csrftoken` + `X-CSRFToken` + `Origin`) para criar o token. Com 2FA, o login devolve 401 com o fluxo pendente `mfa_authenticate`; o código vai em `POST /_allauth/browser/v1/auth/2fa/authenticate`.
- **CORS:** liberado, mas sem `Access-Control-Expose-Headers`. Por isso existe o proxy.
- **Paginação:**
  - O cabeçalho `Link` usa cursor; às vezes vem embrulhado como repr de set do Python (`{'<...>; rel="next"; ...'}`). `parseLink` é tolerante a isso.
  - `X-Hits` traz o total.
- **Busca de issues:** `query` aceita `is:unresolved|resolved|ignored`, `level:x`, `has:tag`, `chave:valor` e texto livre. `sort` aceita `-last_seen`, `-first_seen`, `-count` e `-priority`.
- **Ações em massa:**
  - Atualizar: `PUT /organizations/{org}/issues/?id=1&id=2` com `{status}`, `{assignedTo}` ou `{merge: 1}`.
  - Excluir: `DELETE` com os mesmos ids.
  - **Sempre passe ids**: sem eles, a ação vale para todas as issues que casam com o filtro.
- **Atribuição:** `assignedTo` aceita `"user:<id>"`, `"team:<slug>"`, e-mail ou `null`.
- **Estatísticas:**
  - `issues-stats` exige `groups[]` e `statsPeriod` (`24h` ou `14d`) e devolve só os baldes com eventos; use `fillBuckets` para completar a série.
  - `stats_v2` exige `category` (só `error` ou `transaction`), `field=sum(quantity)`, `start`, `end` e `interval`.
- **Formato dos eventos:** as listas vêm em snake_case (`event_id`, `date_created`); o detalhe vem em camelCase (`eventID`, `previousEventID`). Use `normalizeEvent()`.
- **Monitores:**
  - Criar ou editar exige `expectedBody`.
  - URLs privadas ou internas são rejeitadas.
  - Motivo da falha (`reason`): 0 desconhecido, 1 timeout, 2 status, 3 corpo, 4 SSL, 5 rede.
- **Notificações:** `PUT /users/me/notifications/alerts/` recebe um `{projectId: -1|0|1}` por vez.

## Verificação

1. Rode `npm run build` e `npm run lint`.
2. Com o GlitchTip local no ar e `npm run dev`, abra as telas afetadas em `http://localhost:5190/local/org/...`. Para isso, conecte a instância `http://localhost:8010` pela tela de conexão, com login ou token.
3. Confira que não há erros no console nem respostas 4xx/5xx em `/__gt` além das esperadas. A única esperada é o 401 em `/api/0/api-tokens/` quando a conexão usa token.
4. Para mutations, confirme o efeito chamando a API do GlitchTip local com `curl`, não só pelo toast.

## Deploy no Dokploy

A imagem é publicada pelo workflow `.github/workflows/docker.yml` em `ghcr.io/going2custom/glitchtip-studio`, para amd64 e arm64:

- push na `main` gera `latest` e `sha-xxxxxxx`;
- tag `vX.Y.Z` gera `X.Y.Z` e `X.Y`.

Em produção, prefira fixar uma versão (`:0.1.0`) em vez de `latest`. O pacote no GHCR precisa estar com visibilidade **pública** para o Dokploy baixar sem credenciais (*Package settings → Change visibility*); se ficar privado, cadastre um registry no Dokploy com um token `read:packages`.

### Cenário A: Dokploy que já tem GlitchTip instalado

O Studio só conversa com a API pública do GlitchTip. **Não mexa** no serviço, no banco nem no `.env` do GlitchTip existente.

1. **Descubra a URL pública do GlitchTip.** É o `GLITCHTIP_DOMAIN` do serviço dele (Dokploy → serviço GlitchTip → Environment), por exemplo `https://erros.cliente.com`. Confira:
   ```bash
   curl -s https://erros.cliente.com/_allauth/browser/v1/config   # deve responder {"status": 200, ...}
   ```
2. **Crie o serviço** no mesmo projeto: *Create Service → Compose → Raw* com o conteúdo de `deploy/dokploy/studio.compose.yml` (ou *Git*, apontando para este repositório com Compose Path `deploy/dokploy/studio.compose.yml`).
   - Alternativa: *Create Service → Application → Provider: Docker*, imagem `ghcr.io/going2custom/glitchtip-studio:<versão>`.
3. **Environment:**
   - via Compose: `GLITCHTIP_URL=https://erros.cliente.com`;
   - via Application: `GTS_ALLOWED_TARGETS=https://erros.cliente.com` e `GTS_DEFAULT_URL=https://erros.cliente.com`.
4. **Domains:** host `studio.cliente.com` (ou um path no domínio do cliente), serviço `studio`, container port `5190`, HTTPS com Let's Encrypt. Crie o registro DNS apontando para o servidor do Dokploy.
5. **Deploy** e confira:
   ```bash
   curl -s https://studio.cliente.com/__health        # {"ok": true}
   curl -s https://studio.cliente.com/__gt-config     # {"defaultUrl": "https://erros.cliente.com", "restricted": true}
   ```
   Abra `https://studio.cliente.com` e entre com um usuário do GlitchTip.
6. **Não precisa** adicionar o domínio do Studio ao `CSRF_TRUSTED_ORIGINS` do GlitchTip: o login acontece do servidor do Studio para o GlitchTip, com `Origin` igual ao do próprio GlitchTip.

### Cenário B: cliente sem GlitchTip

1. *Create Service → Compose* com `deploy/dokploy/glitchtip-full.compose.yml` (Postgres 17 + GlitchTip 6.2.6 + Studio).
2. **Environment**, com segredos **novos por cliente** (nunca reaproveite os de outro cliente):
   ```env
   GLITCHTIP_DOMAIN=https://erros.cliente.com
   SECRET_KEY=<openssl rand -base64 48>
   POSTGRES_PASSWORD=<openssl rand -hex 24>
   DEFAULT_FROM_EMAIL=no-reply@cliente.com
   EMAIL_URL=smtp://usuario:senha@smtp.cliente.com:587
   ```
   Variáveis opcionais com padrão: `GLITCHTIP_RETENTION_DAYS` (30), `GRANIAN_WORKERS` (1), `GRANIAN_WORKERS_MAX_RSS` (512) e `DATABASE_POOL_MAX_SIZE` (5).
3. **Domains:** `erros.cliente.com` → serviço `glitchtip`, porta `8000`; `studio.cliente.com` → serviço `studio`, porta `5190`.
4. **Deploy.** O GlitchTip roda as migrations sozinho na primeira subida. Depois crie o administrador:
   ```bash
   docker exec -it $(docker ps -qf name=glitchtip-1) ./manage.py createsuperuser
   ```
   (ou pelo terminal do container no Dokploy). Entre no GlitchTip uma vez, crie a organização e então use o Studio.
5. Os SDKs dos apps do cliente apontam para o DSN mostrado em *Projeto → Chaves/DSN* no Studio.

### Atualizar

- Compose: troque a tag da imagem (ou mantenha `latest`) e clique em **Redeploy**.
- Application: **Redeploy**.

O Studio não tem estado, então atualizar não tem risco de dados. Para atualizar o GlitchTip (cenário B), troque a tag `glitchtip/glitchtip:X.Y.Z` e faça backup do volume `pg-data` antes.

### Problemas comuns

| Sintoma | Causa provável |
| --- | --- |
| `Instance https://... is not in GTS_ALLOWED_TARGETS` | A URL digitada difere da configurada (http/https, `www`, barra final). Use exatamente a mesma URL. |
| `Could not reach https://...: ENOTFOUND` / `ECONNREFUSED` | O container do Studio não resolve ou não alcança o domínio do GlitchTip. Teste com `docker exec <studio> wget -qO- https://erros.cliente.com/api/0/`. |
| Login: "email address and/or password ... not correct" | Credenciais erradas, ou um usuário que entra só por SSO (sem senha). Esse usuário deve conectar por auth token. |
| `A instância não retornou cookie CSRF` | GlitchTip anterior à versão 5, ou um proxy na frente dele removendo `Set-Cookie`. |
| Lista de tokens em *Conta* com 401 | Esperado: essa rota só funciona com sessão. |
| Performance/N+1 vazio | O worker do GlitchTip ainda não agregou os spans; aguarde. |

## Releases

1. Atualize `version` no `package.json`.
2. Faça o commit e crie a tag `vX.Y.Z`: `git tag v0.2.0 && git push --tags`.
3. O workflow publica as imagens.
4. Atualize os Dokploys dos clientes trocando a tag.
