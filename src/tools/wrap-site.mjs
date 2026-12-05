// Versão do site (kitsdobrasileirao.com/retrospectiva-2026/): cabeçalho com indexação, compartilhamento e ícones.
import fs from 'node:fs';
const [inp, out] = process.argv.slice(2);
const URL = 'https://kitsdobrasileirao.com/retrospectiva-2026/';
const T = 'Retrospectiva 2026 · Kits do Brasileirão';
const DESC = 'As 380 partidas do Brasileirão 2026 contadas pelas camisas: 88 modelos, 64 estreias, as camisas da sorte, o fim das bets no peito e os patches da temporada.';
const OGT = 'O Brasileirão 2026 pelas camisas';
const OGD = '88 modelos, 64 estreias e 252 modificações em 38 rodadas. A retrospectiva completa do Kits do Brasileirão.';
const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: T, description: DESC, url: URL, inLanguage: 'pt-BR', image: URL + 'og.jpg', isPartOf: { '@type': 'WebSite', name: 'Kits do Brasileirão', url: 'https://kitsdobrasileirao.com/' } };
const head = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${T}</title>
<meta name="description" content="${DESC}">
<link rel="canonical" href="${URL}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#131428">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Kits do Brasileirão">
<meta property="og:url" content="${URL}"><meta property="og:title" content="${OGT}"><meta property="og:description" content="${OGD}">
<meta property="og:image" content="${URL}og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:type" content="image/jpeg">
<meta property="og:image:alt" content="Retrospectiva Brasileirão 2026, do Kits do Brasileirão">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${OGT}"><meta name="twitter:description" content="${OGD}"><meta name="twitter:image" content="${URL}og.jpg">
<link rel="icon" href="favicon.svg" type="image/svg+xml"><link rel="icon" href="favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="manifest" href="site.webmanifest">
<link rel="preload" href="fonts/balboa-condensed.otf" as="font" type="font/otf" crossorigin>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style></head><body>`;
const body = fs.readFileSync(inp, 'utf8').replace(/^\s*<title>[^<]*<\/title>\s*/, '').replace(/<meta name="claude:[^>]*>\s*/, '');
fs.writeFileSync(out, head + body + '</body></html>');
