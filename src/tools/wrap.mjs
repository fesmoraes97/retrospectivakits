import fs from 'node:fs';
const [inp, out] = process.argv.slice(2);
fs.writeFileSync(out, '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style></head><body>' + fs.readFileSync(inp, 'utf8') + '</body></html>');
