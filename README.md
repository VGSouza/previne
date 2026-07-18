# Previne EHS

App web (PWA) para gestão de EHS em unidades de saúde. A ideia é tirar do papel os cartões de observação de segurança: o colaborador registra a observação pelo celular, o time de EHS analisa, trata e acompanha tudo por indicadores.

Feito com Hono + TypeScript rodando em Cloudflare Pages/Workers, banco D1 (SQLite) e frontend em JavaScript com Tailwind. Instalável como PWA.

## O que tem

- Cartão de observação com tipo, categoria, local, turno e ações imediatas
- Fluxo de análise do cartão: em análise, em tratativa, aprovado, concluído
- Ocorrências e planos de ação vinculados
- Indicadores por unidade, setor e período
- Login com perfis e troca de senha no primeiro acesso
- Hierarquia organizacional completa: estado, unidade, setor, cargo e local
- Apoio de IA na análise dos registros (API compatível com OpenAI)

## Como rodar

```bash
npm install
npm run build
npm run db:migrate:local
npm run dev:sandbox
```

Sobe em `http://localhost:3000`. As migrations já incluem um seed fictício com 24 meses de registros, o suficiente para ver os indicadores funcionando de verdade.

Para a parte de IA, crie um `.dev.vars` com `OPENAI_API_KEY` (e `OPENAI_BASE_URL` se quiser apontar para outro provedor).

## Deploy

`npm run deploy` publica no Cloudflare Pages. Antes disso, crie seu banco D1 e troque o `database_id` no `wrangler.jsonc`.
