// Gera os três arquivos do painel (jogos, camisas, stories) a partir de out/*.json,
// que analyze.js consolidou dos RXX.json transcritos das artes.
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..', 'out');
const games = JSON.parse(fs.readFileSync(path.join(OUT, 'games.json'), 'utf8'));
const apps = JSON.parse(fs.readFileSync(path.join(OUT, 'apps.json'), 'utf8'));
const stats = JSON.parse(fs.readFileSync(path.join(OUT, 'stats.json'), 'utf8'));
const TEAMS = stats.teams;
const DATA = path.join(__dirname, '..', 'data');

const iso = d => { const [dd, mm] = d.split('/'); return `2026-${mm}-${dd}`; };
const nice = k => ({ TITULAR: 'Titular', RESERVA: 'Reserva', ALTERNATIVO: 'Alternativo', ALTERNATIVA: 'Alternativo', ESPECIAL: 'Especial', '4º UNIFORME': '4º uniforme' }[k] || k);
const selo = b => (b === 'E' ? 'estreia' : b === 'M' ? 'modificação' : '');
const BETS = ['H2bet', 'sportingbet', 'Viva Sorte', '7K', 'Vaidebet', 'Superbet', 'Zero Um', 'Novibet', 'Esportes da Sorte',
  'Betano', 'vbet', 'betnacional', 'Esportiva Bet'];
const isBet = sp => !!sp && BETS.some(b => sp.toLowerCase() === b.toLowerCase());
const modelo = kid => {
  const parts = kid.split('-');
  const label = nice(parts.slice(1).join('-').replace(/-(25|26)$/, ''));
  const v = /-(25|26)$/.exec(kid);
  return v ? `${label} 20${v[1]}` : label;
};
const origem = [
  { label: 'Origem', value: '783 artes PNG da pasta Rodadas do perfil Kits do Brasileirão (38 rodadas), lidas e transcritas por Claude em 04/12/2026.' },
  { label: 'Como as versões de camisa foram separadas', value: 'Quando um clube estreou um modelo novo com o mesmo rótulo (ex.: novo titular), as aparições anteriores à estreia contam como versão 2025 e as seguintes como 2026.' },
];

const jogos = games.map(G => ({
  rodada: G.r, jogo: G.g, data: iso(G.d), dia: G.wd, hora: G.t, estadio: G.st, cidade: G.city, adiado: G.adiado,
  mandante: G.h.tm, gols_mandante: G.h.s, visitante: G.a.tm, gols_visitante: G.a.s,
  camisa_mandante: nice(G.h.k), camisa_visitante: nice(G.a.k),
  arte: `${G.r}/${G.g}.png`,
}));

const camisas = apps.map(a => ({
  rodada: a.r, jogo: a.g, data: iso(a.d), time: a.tm, clube: TEAMS[a.tm], lado: a.side === 'h' ? 'mandante' : 'visitante',
  adversario: a.opp, gols_pro: a.gf, gols_contra: a.ga, resultado: a.res,
  rotulo: nice(a.k), camisa: a.kid, modelo: modelo(a.kid), selo: selo(a.b),
  cor_principal: a.c[0], cor_goleiro: a.gk, patrocinio_master: a.sp || '', bet_no_master: isBet(a.sp), fornecedor: a.sup,
  estadio: a.st,
}));

// stories, com temas normalizados
const rounds = [];
for (let r = 1; r <= 38; r++) rounds.push(JSON.parse(fs.readFileSync(path.join(DATA, `R${String(r).padStart(2, '0')}.json`), 'utf8')));
const TIPO = { estreia: 'estreia', primeira_aparicao: 'primeira aparição', modificacao: 'modificação', capa_jogo_atrasado: 'capa de jogo atrasado', aviso_adiamento: 'aviso de adiamento' };
const THEMES = [
  ['Patch do Brasileirão 2026', S => S.tags.includes('patch:Brasileirão 2026')],
  ['Proibição das bets', S => S.tags.includes('proibicao_bets')],
  ['Entrada e saída de patrocínio', S => S.tags.some(t => /^(patrocinio_(novo|pontual|removido|trocado|volta)|master_novo|sem_patrocinadores)/.test(t))],
  ['Homenagens', S => S.tags.some(t => t.startsWith('homenagem:'))],
  ['Consciência Negra / Racismo Não', S => /Racismo Não|Consciência Negra|racismo/i.test(S.tags.join(' ') + ' ' + S.txt)],
  ['Sócio-torcedor no peito', S => S.tags.some(t => /Sócio Torcedor|Sócio Furacão/.test(t))],
  ['Autismo / Abril Azul', S => /autismo|Abril Azul/i.test(S.tags.join(' ') + ' ' + S.txt)],
  ['Luto', S => S.tags.some(t => t.startsWith('luto:'))],
  ['Outubro Rosa', S => /Outubro Rosa|Amigas da Mama/i.test(S.tags.join(' ') + ' ' + S.txt)],
  ['Copa do Mundo', S => /Copa do Mundo|seleção brasileira/i.test(S.tags.join(' ') + ' ' + S.txt)],
];
const stories = rounds.flatMap(R => R.stories.map(S => ({
  rodada: R.r, arquivo: `${R.r}/${S.f}.png`, time: S.tm || '', clube: S.tm ? TEAMS[S.tm] : '',
  rotulo: S.k ? nice(S.k) : '', tipo: TIPO[S.type] || S.type,
  temas: S.tm ? THEMES.filter(([, f]) => f(S)).map(([n]) => n).join('; ') : '',
  texto: S.txt, foto: S.foto || '',
})));

const code = { label: 'export.js', value: fs.readFileSync(__filename, 'utf8'), type: 'code', lang: 'javascript' };
const write = (name, rows) => {
  fs.writeFileSync(path.join(OUT, name), JSON.stringify({ rows, meta: [...origem, code] }));
  console.log(name, rows.length, 'linhas', fs.statSync(path.join(OUT, name)).size, 'bytes');
};
write('jogos.json', jogos);
write('camisas.json', camisas);
write('stories.json', stories);
