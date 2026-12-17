# CLAUDE.md

@AGENTS.md

## Para o Claude Code

O `AGENTS.md` acima é a fonte de verdade: comandos, estrutura, convenções, particularidades da API do GlitchTip e os runbooks do Dokploy. Este arquivo só acrescenta como trabalhar aqui.

### Antes de mudar código

- Confira o formato real da resposta antes de tipar ou exibir um campo: `dev/openapi.json` ou uma chamada ao GlitchTip local (`curl -H "Authorization: Bearer $(printf 'd%.0s' {1..64})" http://localhost:8010/api/0/...`). Os tipos em `src/lib/types.ts` são escritos à mão e podem estar incompletos.
- Reaproveite `components/ui.tsx`, `components/charts.tsx` e os hooks de `lib/conn.tsx` antes de criar algo novo.

### Ao terminar

- `npm run build` e `npm run lint` sem erros novos.
- Abra as telas afetadas contra o GlitchTip local e confirme que não há erro de console nem 4xx/5xx inesperado em `/__gt`.
- Para ações que gravam dados, confirme o efeito chamando a API.
- Mudou rota coberta? Atualize `COVERED` em `src/pages/Explorer.tsx`.

### Provisionar no Dokploy

Quando pedirem para instalar o Studio no Dokploy de um cliente, siga o runbook "Deploy no Dokploy" do AGENTS.md:

1. **Pergunte ou descubra** se o cliente já tem GlitchTip (cenário A) ou não (cenário B), qual a URL pública do GlitchTip e qual o domínio do Studio.
2. **Cenário A:** nunca altere o serviço, o banco ou o `.env` do GlitchTip existente; o Studio só precisa da URL pública. Não suba outro GlitchTip apontando para o banco de produção do cliente: o container roda migrations ao iniciar.
3. **Cenário B:** gere `SECRET_KEY` e `POSTGRES_PASSWORD` novos para cada cliente. Não escreva segredos em arquivos do repositório, em commits ou em mensagens; eles vão só no Environment do Dokploy.
4. **Sempre** defina `GTS_ALLOWED_TARGETS` (no compose do Studio, via `GLITCHTIP_URL`). Sem isso, o servidor vira um proxy aberto.
5. Valide com `/__health`, `/__gt-config` e um login real feito pela pessoa (não peça a senha dela).
6. Ações no Dokploy de clientes (deploy, redeploy, alterar Environment) afetam produção: confirme com quem pediu antes de executar.

### Não faça

- Commitar `dev/samples/`, `.env`, tokens ou o token de dev fora de `dev/`.
- Adicionar dependência de runtime em `server/`.
- Fazer chamada em massa de issues sem `id=` (ela vale para todas as issues do filtro).
