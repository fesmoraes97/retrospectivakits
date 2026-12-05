# Retrospectiva Kits do Brasileirão 2026

Apresentação horizontal com a temporada 2026 contada pelas camisas.

- `index.html` é a página pronta. Abra no navegador; ela usa as pastas `fonts/`, `img/`, `logos/` e `patches/`.
- No desktop são 34 slides; no celular o mesmo conteúdo vira telas próprias, sem rolagem.
- O slide "Os 20 clubes" (antes do encerramento) abre a galeria de cada clube: as 38 camisas, uma por rodada, com o confronto e o placar. Ela tem rolagem, entra no histórico (o "voltar" fecha) e tem endereço próprio: `#clube-fla`, `#clube-pal`…
- Navegação: setas do teclado, botões, deslizar ou tocar nas bordas da tela (celular).

## Código-fonte (`src/`)

Tudo roda de dentro de `src/` (Node 18+):

```
cd src
npm run build    # data/*.json -> out/stats.json -> out/deck.html -> ../index.html
npm run mshot    # prints de cada tela em 390×844 (out/shots) e relatório de rolagem/texto cortado
npm run og       # renderiza compartilhamento/og.html em out/og.jpg (1200×630)
npm run export   # tabelas de jogos, camisas e stories em out/
```

- `deck.src.html`: modelo da apresentação (HTML, CSS e script). `logo-paths.txt`: desenho do logo injetado nele.
- `build-deck.mjs`: monta os dados dos slides e gera `out/deck.html`.
- `tools/analyze.js`: transforma `data/R01..R38.json` (+ `overrides.txt`) nas estatísticas em `out/`.
- `tools/wrap-site.mjs`: envolve o deck no `index.html` final com título, descrição, Open Graph e ícones.
- `tools/mshot.mjs`, `snap.mjs`, `dbg.mjs`: usam Edge ou Chrome (achados sozinhos; ou defina `BROWSER`).

**Camisas e patches.** O build reaproveita os PNGs de `img/` e os SVGs de `patches/`. Só quando um slide pede uma camisa ou um patch que ainda não existe ele precisa das artes originais. Nesse caso, copie `config.local.example.json` para `config.local.json` com as pastas (`camisas`: `<Clube>/Rodadas/<nº>….ai`; `patches`: `<Clube>/<patch>.svg`) e rode `npm install` para instalar o `mupdf`.

**Galeria.** As camisas da galeria ficam em `img/galeria/` (760 px de largura; camisas idênticas viram um arquivo só, com o hash no nome). `src/galeria-imgs.json` diz qual arquivo serve a cada clube/rodada, então o build não precisa das artes de novo; apague uma linha para renderizar aquela camisa outra vez. Rodada sem arte usa a do mesmo modelo na rodada mais próxima (hoje: Remo R24, Botafogo R22 e R23).

## Publicação em kitsdobrasileirao.com

- A retrospectiva fica em `/retrospectiva-2026/` (o conteúdo da raiz deste repositório).
- `raiz-do-dominio/` tem o que vai direto em `public_html`: `robots.txt`, `sitemap.xml` e `favicon.ico`.
- `og.jpg` é a imagem de compartilhamento (1200×630); o HTML dela está em `src/compartilhamento/og.html`.
- `src/tools/wrap-site.mjs` gera o `index.html` do site com título, descrição, Open Graph e ícones.
