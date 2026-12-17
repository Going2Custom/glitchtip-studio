<div align="center">

<img src="public/favicon.svg" width="64" alt="" />

# GlitchTip Studio

**Um frontend moderno e open source para o [GlitchTip](https://glitchtip.com), que consome a API inteira da sua instância.**

Issues, stacktraces, performance, logs, uptime, releases, projetos, times e membros, tudo numa interface rápida, com tema escuro e busca global. Não precisa trocar nada no seu GlitchTip.

[Como funciona](#como-funciona) · [Rodar local](#rodar-local) · [Deploy no Dokploy](#deploy-no-dokploy) · [Configuração](#configuração) · [Contribuir](#contribuir)

</div>

---

## O que é

O GlitchTip é um ótimo backend de rastreamento de erros, compatível com os SDKs do Sentry, mas o frontend oficial deixa a desejar. O **GlitchTip Studio** é um *front wrapper*: uma interface nova que se conecta a um ou mais GlitchTips já existentes pela API pública deles. Ele não tem banco de dados próprio, não substitui o GlitchTip e não altera a instância; é só uma forma melhor de usá-lo.

- Funciona com GlitchTip **6.x** (testado no 6.2.6).
- **Entre com o mesmo e-mail e senha** do GlitchTip (2FA suportado) ou com um auth token.
- **Várias instâncias e organizações** ao mesmo tempo, com troca rápida no topo da barra lateral.
- Interface em português (pt-BR).
- Licença **MIT**.

### Telas

| Área | O que dá para fazer |
| --- | --- |
| **Visão geral** | eventos de erro, issues ativas, transações e monitores no período; gráficos; top issues, issues novas, transações mais lentas, uptime |
| **Issues** | busca com a sintaxe do GlitchTip (`is:unresolved`, `level:error`, `has:user`, `tag:valor`), filtros por projeto, ambiente e período, ordenação, tendência por issue, ações em massa (resolver, ignorar, reabrir, atribuir, mesclar, excluir) |
| **Detalhe da issue** | resolver, resolver na próxima release, ignorar, atribuir; gráfico 24h/14d; navegação entre eventos; stacktrace com código e variáveis locais; breadcrumbs; request; contextos; tags; comentários; feedback de usuários; agrupamento e unmerge; commits; JSON bruto do evento |
| **Performance** | transações com p50/p95 e erros; spans mais caros; detecção de N+1; tendência por transação |
| **Logs** | volume por nível; filtros por texto, nível, projeto, ambiente, serviço, host e trace; live tail |
| **Uptime** | monitores Ping, GET, POST, TCP, SSL e Heartbeat; histórico de checagens e tempo de resposta; status pages |
| **Releases** | criar e marcar como lançada; issues da release; deploys; commits; artefatos |
| **Projetos** | criar; issues e eventos; alertas (e-mail, webhook, Discord, Google Chat); chaves DSN com snippet do SDK; ambientes; times; configurações |
| **Organização** | times; membros e convites; uso; repositórios; SSO (OIDC/Google); importação de outra instância |
| **Conta** | perfil; e-mails; notificações por projeto; escopos do token; usuários da instância (superuser) |
| **API Explorer** | todas as rotas do `/api/openapi.json` da instância, com formulário, corpo de exemplo, cURL e resposta |

Todas as 143 operações de painel do OpenAPI do GlitchTip têm tela no Studio. As rotas de ingestão (`/store`, `/envelope`, upload de sourcemaps e DIFs), de billing e do wizard são usadas por SDKs e CLIs; essas ficam acessíveis pelo API Explorer.

Atalhos: `Ctrl+K` / `⌘K` abre a busca global (páginas, projetos, issues ou número da issue).

## Como funciona

```
navegador ──► GlitchTip Studio (Node, porta 5190) ──► seu GlitchTip
              ├─ serve o app (React, arquivos estáticos)
              ├─ /__gt/*        repassa chamadas de API (Bearer token)
              ├─ /__gt-login    e-mail + senha → cria um auth token
              ├─ /__gt-config   URL padrão da tela de conexão
              └─ /__health      healthcheck
```

- **Por que um servidor e não só arquivos estáticos?** O GlitchTip libera CORS, mas não expõe ao navegador os cabeçalhos `Link` (paginação) e `X-Hits` (total de resultados). O Studio chama `/__gt/<rota>` no próprio domínio e o servidor repassa para a instância indicada, sem cookies, `origin` ou `referer`.
- **Login com e-mail e senha:** o servidor entra uma vez pela API de sessão do GlitchTip, cria um auth token na sua conta (rótulo `GlitchTip Studio (...)`) e encerra a sessão. **A senha não é guardada.** O token aparece no GlitchTip em *Profile → Auth Tokens* e pode ser revogado lá.
- **Onde ficam os dados:** as conexões (URL + token) ficam no `localStorage` do navegador. O servidor do Studio não guarda nada.

## Rodar local

Requer Node 22+.

```bash
git clone https://github.com/Going2Custom/glitchtip-studio.git
cd glitchtip-studio
npm install
npm run dev               # http://localhost:5190
```

Produção, sem dependências em runtime:

```bash
npm run build
npm start                 # node server/index.mjs
```

Docker:

```bash
docker run -d -p 5190:5190 \
  -e GTS_ALLOWED_TARGETS=https://erros.suaempresa.com \
  -e GTS_DEFAULT_URL=https://erros.suaempresa.com \
  ghcr.io/going2custom/glitchtip-studio:latest
```

Abra o Studio, informe a URL do seu GlitchTip e entre com seu login.

## Deploy no Dokploy

Há dois cenários, ambos com arquivos prontos em [`deploy/dokploy/`](deploy/dokploy).

### A) Dokploy que já tem GlitchTip

1. No mesmo projeto do GlitchTip: **Create Service → Compose**, com o conteúdo de [`deploy/dokploy/studio.compose.yml`](deploy/dokploy/studio.compose.yml).
2. Em **Environment**: `GLITCHTIP_URL=https://erros.cliente.com` (a URL pública do GlitchTip, a mesma do `GLITCHTIP_DOMAIN` dele).
3. Em **Domains**: `studio.cliente.com` → serviço `studio`, porta `5190`, HTTPS ligado.
4. **Deploy.** Acesse `https://studio.cliente.com` e entre com o login do GlitchTip.

Também funciona como **Application**: Provider *Docker*, imagem `ghcr.io/going2custom/glitchtip-studio:latest`, as variáveis `GTS_ALLOWED_TARGETS` e `GTS_DEFAULT_URL`, domínio na porta `5190`.

Nada muda no GlitchTip existente: o Studio só usa a API pública dele.

### B) Cliente sem GlitchTip (stack completa)

1. **Create Service → Compose** com [`deploy/dokploy/glitchtip-full.compose.yml`](deploy/dokploy/glitchtip-full.compose.yml) (Postgres + GlitchTip + Studio).
2. Em **Environment**, gere segredos novos para cada cliente:
   ```env
   GLITCHTIP_DOMAIN=https://erros.cliente.com
   SECRET_KEY=          # openssl rand -base64 48
   POSTGRES_PASSWORD=   # openssl rand -hex 24
   DEFAULT_FROM_EMAIL=no-reply@cliente.com
   EMAIL_URL=smtp://usuario:senha@smtp.cliente.com:587
   ```
3. Em **Domains**: `erros.cliente.com` → `glitchtip:8000` e `studio.cliente.com` → `studio:5190`.
4. **Deploy.** Crie o primeiro usuário no GlitchTip:
   ```bash
   docker exec -it <container-glitchtip> ./manage.py createsuperuser
   ```

O passo a passo detalhado, com checagens e solução de problemas, está em [AGENTS.md](AGENTS.md#deploy-no-dokploy).

## Configuração

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `GTS_ALLOWED_TARGETS` | *(vazio)* | URLs de GlitchTip que o Studio pode acessar, separadas por vírgula. **Defina em qualquer deploy público:** vazio aceita qualquer destino, e o servidor vira um proxy aberto. |
| `GTS_DEFAULT_URL` | primeiro de `GTS_ALLOWED_TARGETS`, se só houver um | URL que já vem preenchida na tela de conexão. |
| `PORT` | `5190` | Porta HTTP. |
| `HOST` | `0.0.0.0` | Interface de rede. |

## Segurança

- O token de cada usuário fica no `localStorage` do navegador dele. Quem tem acesso ao navegador tem acesso ao token. Revogue em *Profile → Auth Tokens* quando precisar.
- O token criado pelo login pede todos os escopos, mas o GlitchTip só permite o que o papel do usuário já permite na organização.
- Sempre sirva o Studio por HTTPS e com `GTS_ALLOWED_TARGETS` definido.
- Encontrou um problema de segurança? Abra uma issue sem detalhes sensíveis e peça um contato privado.

## Limitações conhecidas

- `/api/0/api-tokens/` só aceita sessão de navegador; a lista de tokens em *Conta* não carrega quando se usa token.
- Agregados de spans e N+1 são calculados periodicamente pelo worker do GlitchTip e podem vir vazios numa instância nova.
- Interface só em pt-BR por enquanto.

## Contribuir

PRs são bem-vindos. Para desenvolver com dados realistas há um GlitchTip local em `dev/`:

```bash
docker compose -f dev/compose.yml up -d     # GlitchTip em http://localhost:8010
python dev/seed.py                          # pip install "sentry-sdk>=2.35,<3"
npm run dev
```

Login local: `test@example.com` / `admin_pass`. Convenções de código, estrutura e particularidades da API estão em [AGENTS.md](AGENTS.md).

Stack: Vite, React 19, TypeScript, TanStack Query, React Router, Tailwind CSS v4, lucide-react. Gráficos em SVG próprio.

## Licença

[MIT](LICENSE) © Going2. GlitchTip é um projeto independente; este repositório não é afiliado a ele.
