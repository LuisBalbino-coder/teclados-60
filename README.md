# Teclados 60% — comparador de preços

Site estático que compara teclados 60% (magnéticos e mecânicos) do **KaBuM**, **Magazine Luiza**, **Amazon** e **Guerra Digital**, com fotos, preço, desconto e link para a oferta.

- Abas separadas: **Magnéticos (Hall Effect)** e **Mecânicos**.
- Filtros por loja, busca por nome/marca, ordenação por preço / desconto / nota / nome.
- Stats: total de modelos, menor preço, média, maior desconto, nº de lojas.
- Pichau, Terabyte e Mercado Livre bloqueiam coleta automática (anti-bot) — aparecem como atalhos de busca, sem preço.

## Rodar localmente
```bash
bun server.mjs          # http://127.0.0.1:4173
# ou qualquer servidor estático na raiz
```

## Atualizar preços
```bash
bun scraper/fetch-prices.mjs
```
Coleta KaBuM e Guerra Digital direto, Magazine Luiza e Amazon via Buscapé, baixa as imagens em `img/` e regenera `data.js`. O GitHub Actions roda isso automaticamente todo dia.

## Publicar (GitHub Pages)
Ative em *Settings → Pages → Source: GitHub Actions*. O workflow `deploy.yml` publica a raiz do repositório.

## Estrutura
- `index.html`, `styles.css`, `app.js` — front-end (sem build, sem dependências).
- `data.js` — dados injetados (`window.KEYBOARDS`), evita CORS/fetch.
- `img/` — fotos locais (1000×1000).
- `scraper/fetch-prices.mjs` — coletor reexecutável.
- `server.mjs` — servidor estático mínimo (Bun).
- `.github/workflows/` — atualização diária + deploy.