# Retrospectiva Kits do Brasileirão 2026

Apresentação horizontal com a temporada 2026 contada pelas camisas.

- `index.html` é a página pronta. Abra no navegador; ela usa as pastas `fonts/`, `img/`, `logos/` e `patches/`.
- No desktop são 33 slides; no celular o mesmo conteúdo vira telas próprias, sem rolagem.
- Navegação: setas do teclado, botões, deslizar ou tocar nas bordas da tela (celular).

## Código-fonte (`src/`)

- `deck.src.html`: modelo da apresentação (HTML, CSS e script).
- `build-deck.mjs`: lê os dados, renderiza as camisas (.ai) com mupdf e gera a página.
- `tools/analyze.js` e `tools/export.js`: transformam `data/R01..R38.json` nas estatísticas.
- `tools/mshot.mjs`: tira print de cada tela num tamanho de celular e aponta rolagem ou texto cortado.
- `tools/wrap.mjs`: envolve o deck no documento HTML final.

O build lê as artes originais em uma pasta local (`CAMISAS` em `build-deck.mjs`), que não está no repositório.

## Publicação em kitsdobrasileirao.com

- A retrospectiva fica em `/retrospectiva-2026/` (o conteúdo da raiz deste repositório).
- `raiz-do-dominio/` tem o que vai direto em `public_html`: `robots.txt`, `sitemap.xml` e `favicon.ico`.
- `og.jpg` é a imagem de compartilhamento (1200×630); o HTML dela está em `src/compartilhamento/og.html`.
- `src/tools/wrap-site.mjs` gera o `index.html` do site com título, descrição, Open Graph e ícones.
