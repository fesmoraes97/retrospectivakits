// Monta os dados do deck a partir de src/out/*.json (gerados por tools/analyze.js), escolhe as camisas
// de cada slide e injeta tudo em deck.src.html -> src/out/deck.html.
// As camisas já renderizadas ficam em img/ na raiz; só as que faltarem são renderizadas dos .ai
// (precisa de CAMISAS configurado e do pacote mupdf). O mesmo vale para os patches (PATCHES_SRC).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SRC, '..'); // raiz do site (index.html, img/, patches/, logos/)
const OUT = path.join(SRC, 'out');
const cfgFile = path.join(SRC, 'config.local.json');
const CFG = fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, 'utf8')) : {};
// pasta com <Clube>/Rodadas/<nº> ... .ai  e pasta com <Clube>/<patch>.svg e _Novos/
const dirOf = (p) => (p ? path.resolve(SRC, p) : null); // caminhos relativos valem a partir de src/
const CAMISAS = dirOf(process.env.CAMISAS || CFG.camisas);
const PATCHES_SRC = dirOf(process.env.PATCHES_SRC || CFG.patches);
// IMG_DIR: renderiza as camisas em outra pasta (útil para testar sem mexer em img/)
const IMG = process.env.IMG_DIR ? path.resolve(process.env.IMG_DIR) : path.join(ROOT, 'img');
fs.mkdirSync(IMG, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const stats = JSON.parse(fs.readFileSync(path.join(OUT, 'stats.json'), 'utf8'));
const apps = JSON.parse(fs.readFileSync(path.join(OUT, 'apps.json'), 'utf8'));
const TEAMS = stats.teams;
const FOLDER = {
  CAM: 'Atlético MG', PAL: 'Palmeiras', CTB: 'Coritiba', RBB: 'RB Bragantino', INT: 'Internacional', CAP: 'Athletico PR',
  VIT: 'Vitória', REM: 'Remo', FLU: 'Fluminense', GRE: 'Grêmio', CHA: 'Chapecoense', SAN: 'Santos', COR: 'Corinthians',
  BAH: 'Bahia', SAO: 'São Paulo', FLA: 'Flamengo', MIR: 'Mirassol', VAS: 'Vasco', BOT: 'Botafogo', CRU: 'Cruzeiro',
};

// --- arquivo .ai de um time numa rodada (o mais próximo, se a rodada faltar na pasta)
const index = {};
const fileFor = (tm, r) => {
  if (!index[tm]) {
    if (!CAMISAS) throw new Error(`falta img/${tm}-${r}.png e a pasta de artes não foi configurada (CAMISAS ou src/config.local.json)`);
    const dir = path.join(CAMISAS, FOLDER[tm], 'Rodadas');
    index[tm] = {};
    for (const f of fs.readdirSync(dir)) {
      const m = /^(\d+)\b/.exec(f);
      if (m && f.toLowerCase().endsWith('.ai')) index[tm][+m[1]] = path.join(dir, f);
    }
  }
  if (index[tm][r]) return { file: index[tm][r], r };
  throw new Error(`sem arquivo para ${tm} rodada ${r}`);
};

const wanted = new Map(); // chave -> {tm, r}
const shirt = (tm, r, w = 380) => {
  const key = w === 380 ? `${tm}-${r}` : `${tm}-${r}-w${w}`;
  if (!wanted.has(key)) wanted.set(key, { tm, r, w });
  return `img/${key}.png`;
};
const kidRounds = (kid) => apps.filter((a) => a.kid === kid).map((a) => a.r).sort((a, b) => a - b);
const lastOf = (kid) => kidRounds(kid).at(-1);
const nice = (k) => ({ TITULAR: 'Titular', RESERVA: 'Reserva', ALTERNATIVO: 'Alternativo', ESPECIAL: 'Especial', '4º UNIFORME': '4º uniforme' }[k] || k);
const modelo = (kid) => {
  const p = kid.split('-');
  const label = nice(p.slice(1).join('-').replace(/-(25|26)$/, ''));
  const v = /-(25|26)$/.exec(kid);
  return v ? `${label} 20${v[1]}` : label;
};

// --- desempenho por camisa
const kits = {};
for (const a of apps) {
  const K = (kits[a.kid] ||= { kid: a.kid, tm: a.tm, J: 0, V: 0, E: 0, D: 0 });
  K.J++; K[a.res]++;
}
const kitList = Object.values(kits).map((K) => ({ ...K, aprov: Math.round(100 * (3 * K.V + K.E) / (3 * K.J)), clube: TEAMS[K.tm], modelo: modelo(K.kid) }));
const card = (K) => ({ ...K, primeira: kidRounds(K.kid)[0], img: shirt(K.tm, lastOf(K.kid)) });
const maisUsadas = [...kitList].sort((a, b) => b.J - a.J || b.aprov - a.aprov).slice(0, 10).map(card);
const elig = kitList.filter((K) => K.J >= 5);
const sorte = [...elig].sort((a, b) => b.aprov - a.aprov || b.J - a.J).slice(0, 5).map(card);
const azar = [...elig].sort((a, b) => a.aprov - b.aprov || b.J - a.J).slice(0, 5).map(card);
// as camisas que aparecem sozinhas e grandes no celular saem em alta
for (const k of [sorte[0], azar[0]]) k.img = shirt(k.tm, lastOf(k.kid), 1100);

// --- os modelos de Coritiba e Botafogo (7 cada)
const modelosDe = (tm) => Object.values(kits).filter((K) => K.tm === tm)
  .map((K) => ({ kid: K.kid, modelo: modelo(K.kid), J: K.J, primeira: kidRounds(K.kid)[0], img: shirt(tm, kidRounds(K.kid)[0]) }))
  .sort((a, b) => a.primeira - b.primeira);

// --- uma camisa por clube na capa (a da última rodada) e no perfil
const CAPA = { CAP: 22, CAM: 28, BAH: 27, BOT: 33, CHA: 21, COR: 6, CTB: 30, CRU: 22, FLA: 23, FLU: 21, GRE: 25, INT: 16, MIR: 3, PAL: 29, RBB: 12, REM: 29, SAN: 27, SAO: 23, VAS: 25, VIT: 12 };
const capa = Object.entries(CAPA).map(([tm, r]) => ({ tm, clube: TEAMS[tm], r, img: shirt(tm, r) })).sort((a, b) => a.clube.localeCompare(b.clube, 'pt-BR'));

// --- resumo por clube
const R = {};
for (const a of apps) {
  const T = (R[a.tm] ||= { tm: a.tm, clube: TEAMS[a.tm], kits: new Set(), tit: 0, casa: 0, casaJ: 0, fora: 0, foraJ: 0, E: 0, M: 0 });
  T.kits.add(a.kid);
  if (a.k === 'TITULAR') T.tit++;
  if (a.side === 'h') { T.casaJ++; if (a.k === 'TITULAR') T.casa++; } else { T.foraJ++; if (a.k === 'TITULAR') T.fora++; }
  if (a.b === 'E') T.E++; if (a.b === 'M') T.M++;
}
const storyBy = stats.storyByTeam;
const clubes = Object.values(R).map((T) => {
  const ts = stats.teamSummary.find((x) => x.tm === T.tm);
  const top = ts.kits[0];
  return {
    tm: T.tm, clube: T.clube, modelos: T.kits.size, pctTit: Math.round(100 * T.tit / 38),
    pctCasa: Math.round(100 * T.casa / T.casaJ), pctFora: Math.round(100 * T.fora / T.foraJ),
    estreias: T.E, modif: T.M, stories: storyBy[T.tm] || 0, fornecedor: ts.suppliers.join(' → '),
    goleiro: ts.gkTop, goleiroJ: ts.gkTopN, top: modelo(top.kid), topJ: top.J,
    img: shirt(T.tm, lastOf(top.kid)),
  };
}).sort((a, b) => b.pctTit - a.pctTit || a.clube.localeCompare(b.clube));

// --- cartões clube a clube (ordem da tabela), com nomes curtos e modelos Home/Away/Third/Fourth/Special
const CURTO = { CHA: 'Chape', INT: 'Inter', RBB: 'Bragantino' };
const EN = { TITULAR: ['Home', 0], RESERVA: ['Away', 1], ALTERNATIVO: ['Third', 2], '4º UNIFORME': ['Fourth', 3], ESPECIAL: ['Special', 4] };
const modeloEN = (kid) => {
  const p = kid.split('-'); const k = p.slice(1).join('-').replace(/-(25|26)$/, ''); const v = /-(25|26)$/.exec(kid);
  const [nome, ordem] = EN[k] || [nice(k), 9];
  return { nome: v ? `${nome} 20${v[1]}` : nome, ordem, ano: v ? +v[1] : 0 };
};
const posOf = Object.fromEntries(stats.standings.map((T, i) => [T.tm, { pos: i + 1, P: T.P }]));
const cards = Object.values(R).map((T) => {
  const ts = stats.teamSummary.find((x) => x.tm === T.tm);
  const ks = Object.values(kits).filter((K) => K.tm === T.tm)
    .map((K) => { const m = modeloEN(K.kid); return { modelo: m.nome, ordem: m.ordem, ano: m.ano, J: K.J, aprov: Math.round(100 * (3 * K.V + K.E) / (3 * K.J)), primeira: kidRounds(K.kid)[0], img: shirt(T.tm, lastOf(K.kid)) }; })
    .sort((a, b) => a.ordem - b.ordem || a.ano - b.ano || a.primeira - b.primeira);
  const sorte = [...ks].filter((k) => k.J >= 3).sort((a, b) => b.aprov - a.aprov || b.J - a.J)[0];
  return {
    tm: T.tm, clube: CURTO[T.tm] || T.clube, ...posOf[T.tm], kits: ks, modif: T.M, stories: storyBy[T.tm] || 0,
    forn: ts.suppliers.join(' → '), gk: ts.gkTop, gkJ: ts.gkTopN, sorte: sorte && { modelo: sorte.modelo, aprov: sorte.aprov, J: sorte.J },
  };
}).sort((a, b) => a.pos - b.pos);

// --- roda das fornecedoras: cada clube uma vez, com a fornecedora atual; as trocadas ficam num bloco à parte
const RODA = [
  ['Puma', ['BAH', 'FLU', 'PAL', 'RBB']], ['Nike', ['CAM', 'COR', 'VAS']], ['Adidas', ['CRU', 'FLA', 'INT']],
  ['Umbro', ['CAP', 'SAN']], ['New Balance', ['GRE', 'SAO']], ['Volt', ['REM', 'VIT']],
  ['Diadora', ['CTB']], ['Kappa', ['CHA']], ['Athleta', ['MIR']], ['Mizuno', ['BOT']],
];
const ANTIGAS = [['GRE', 'Umbro', 7], ['BOT', 'Reebok', 17]];
const fornFile = (f) => 'logos/forn/' + f.replace(' ', '') + '.svg';
{
  const visto = {};
  for (const [f, t] of [...RODA, ...ANTIGAS.map(([tm, f]) => [f, [tm]])]) for (const tm of t) (visto[f] ||= new Set()).add(tm);
  for (const f of new Set([...Object.keys(visto), ...Object.keys(stats.supplierTeams)]))
    if ([...(visto[f] || [])].sort().join() !== [...(stats.supplierTeams[f] || [])].sort().join()) throw new Error('roda desatualizada: ' + f);
  const nos = RODA.flatMap(([, t]) => t);
  if (nos.length !== 20 || new Set(nos).size !== 20) throw new Error('roda: cada clube uma vez');
}
const roda = {
  atuais: RODA.map(([f, t]) => ({ f, file: fornFile(f), n: stats.supplierApps[f], clubes: t.map((tm) => ({ tm, clube: TEAMS[tm], file: 'logos/escudos/' + tm + '.svg' })) })),
  antigas: ANTIGAS.map(([tm, f, r]) => ({ tm, clube: TEAMS[tm], file: 'logos/escudos/' + tm + '.svg', f, ffile: fornFile(f), ate: r - 1 })),
};

// --- tabela e líderes
const tabela = stats.standings.map((T, i) => ({ pos: i + 1, tm: T.tm, clube: TEAMS[T.tm], P: T.P, J: T.J, V: T.V, E: T.E, D: T.D, GP: T.GP, GC: T.GC, SG: T.SG }));
const lideres = stats.leaders.map((l) => ({ r: l.r, tm: l.tm, P: l.P, gap: l.gap, vice: TEAMS[l.second] }));
const lideranca = {};
for (const l of lideres) lideranca[l.tm] = (lideranca[l.tm] || 0) + 1;

// --- trocas de master com a proibição
const antesDepois = { antes: shirt('FLA', 28, 760), depois: shirt('FLA', 29, 760) };

// --- goleadas
const goleadas = stats.bigWins.slice(0, 6).map((g) => ({
  ...g, hc: TEAMS[g.h], ac: TEAMS[g.a],
  hi: shirt(g.h, g.r), ai: shirt(g.a, g.r), hk: nice(g.hk), ak: nice(g.ak),
}));

// --- linha do tempo
const tempo = [
  { r: '1', t: 'A abertura das estreias', d: 'Onze camisas novas na primeira rodada. O Atlético estreia a Nike.', img: shirt('CAM', 1) },
  { r: '7', t: 'Grêmio de New Balance', d: 'O tricolor deixa a Umbro e estreia o novo titular.', img: shirt('GRE', 7) },
  { r: '12–13', t: 'Chega o patch do Brasileirão', d: 'Vinte e oito selos prateados em duas rodadas.', img: shirt('COR', 12) },
  { r: '17', t: 'Botafogo de Mizuno', d: 'Primeiro titular da nova fornecedora.', img: shirt('BOT', 17) },
  { r: '18', t: 'Clima de Copa', d: 'Patch da Seleção na manga antes da pausa de 31/05 a 16/07.', img: shirt('FLA', 18) },
  { r: '29', t: 'Fim das bets', d: 'Os masters de apostas somem de uma rodada para a outra.', img: shirt('FLA', 29) },
  { r: '30', t: 'Coritiba de rosa', d: 'Uniforme especial do Outubro Rosa, com Amigas da Mama.', img: shirt('CTB', 30) },
  { r: '33', t: 'Cerejeiras do Botafogo', d: 'O 4º uniforme, rosa e branco, estreia contra o Remo.', img: shirt('BOT', 33) },
  { r: '37', t: '10 anos de amizade', d: 'Chapecoense e Palmeiras com patch da amizade no confronto direto.', img: shirt('CHA', 37) },
  { r: '38', t: 'Energia da Nação', d: 'Os 10 jogos às 21h30. O Flamengo campeão com o patch dourado.', img: shirt('FLA', 38) },
];

const goldEx = shirt('CAM', 1);
const silverEx = shirt('COR', 12);
const campeao = shirt('FLA', 38, 1100);
const mirassol = shirt('MIR', 38, 1100);

// --- patches dos clubes (arquivos da pasta de logos; rodadas conferidas nos nomes das artes e nos stories)
const PATCHES = {
  causas: [
    ['CAM', 'Atlético MG/We-Remember', [1, 3], 'Memória do Holocausto'],
    ['COR', 'Corinthians/Racismo-É-Crime', [4], 'Racismo é crime'],
    ['SAO', 'São Paulo/Dia-Nacional-da-Síndrome-de-Down', [8], 'Síndrome de Down'],
    ['INT', 'Internacional/O-Clube-Pela-Inclusão-do-Povo-2', [9], 'Autismo'],
    ['SAN', 'Santos/Conscientização-Sobre-o-Autismo', [9], 'Autismo'],
    ['SAO', 'São Paulo/TEA-Tricolor', [10], 'Autismo'],
    ['BOT', 'Botafogo/Conscientização-Autismo', [11], 'Autismo'],
    ['CAM', 'Atlético MG/Autistas-Atleticanos', [13], 'Autismo'],
    ['SAO', 'São Paulo/Pega-Essa-Visão', [17], 'Pega essa visão'],
    ['CTB', 'Coritiba/Dia-Mundial-do-Cérebro', [19], 'Dia Mundial do Cérebro'],
    ['CAP', 'Athletico PR/Fuerza-Colombia', [23], 'Fuerza, Colombia'],
    ['INT', 'Internacional/O-Clube-Pela-Inclusão-do-Povo', [24], 'Inclusão'],
    ['FLU', 'Fluminense/Laço-Setembro-Amarelo', [26], 'Setembro Amarelo'],
    ['CTB', 'Coritiba/Setembro-Caramelo', [26], 'Setembro Caramelo'],
    ['VAS', 'Vasco/Vasco-Setembro-Amarelo', [28], 'Setembro Amarelo'],
    ['INT', 'Internacional/Um_Toque_de_Cuidado', [29], 'Outubro Rosa'],
    ['VAS', 'Vasco/Outubro_Rosa', [29], 'Outubro Rosa'],
    ['MIR', 'Mirassol/Laco_Outubro_Rosa', [31, 32, 33], 'Outubro Rosa'],
    [['SAO', 'VAS'], 'São Paulo/De_Olho_Nos_Olhinhos', [31], 'De Olho nos Olhinhos'],
    [['CAP','BAH','BOT','CTB','FLA','GRE','INT','SAN','SAO'], '_Novos/Patch-Racismo-Não', [35, 36], 'Racismo Não'],
    ['FLU', '_Novos/Fluminense-Consciencia-Negra', [36], 'Consciência Negra'],
  ],
  homenagens: [
    ['COR', 'Corinthians/Sabotage', [10], 'Sabotage'],
    ['SAN', 'Santos/Pelé-Brand', [11], 'Marca Pelé'],
    ['COR', 'Corinthians/Oscar-14', [13], 'Oscar Schmidt'],
    ['CAM', 'Atlético MG/Obrigado-Hulk', [15], 'Despedida do Hulk'],
    ['FLU', 'Fluminense/Maracanã-2000-Jogos', [16], '2000 jogos no Maracanã'],
    ['VAS', 'Vasco/Geovani-Eterno', [17], 'Geovani'],
    ['CAM', 'Atlético MG/Instituto-Galo-5-Anos', [19, 31], 'Instituto Galo, 5 anos'],
    ['INT', 'Internacional/50-Anos-FECI', [19], 'FECI, 50 anos'],
    ['SAN', 'Santos/Naty_Potira', [21], 'Naty Potira'],
    ['BAH', 'Bahia/Pisamos-Antes-Do-Mapa', [22, 23, 24, 25], 'Pisamos antes do mapa'],
    ['INT', 'Internacional/20-Anos-de-um-Dia-Sem-Fim', [23], 'Libertadores 2006, 20 anos'],
    ['COR', 'Corinthians/Todo-Poderoso-Cascão', [26], 'Cascão'],
    ['COR', 'Corinthians/116-Anos', [27, 28], '116 anos'],
    ['SAN', '_Novos/Santos Pelé 86', [32], 'Pelé, 86 anos'],
    ['COR', '_Novos/Corinthians-Wladimir', [35], 'Wladimir'],
    ['SAN', '_Novos/Santos-Juary', [37], 'Juary'],
    ['CAM', '_Novos/Atletico-Everson', [37], 'Everson, 400 jogos'],
    [['PAL', 'CHA'], '_Novos/Palmeiras e Chape - Amizade', [37], '10 anos de amizade'],
  ],
};
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
const patchPng = [];
const patches = Object.fromEntries(Object.entries(PATCHES).map(([g, list]) => [g, list.map(([tms, src, rs, t]) => {
  const file = 'patches/' + slug(src.split('/')[1]) + '.svg';
  patchPng.push({ src, out: path.join(ROOT, file) });
  const ts = [].concat(tms);
  return { clubes: ts.map((tm) => ({ nome: CURTO[tm] || TEAMS[tm], crest: 'logos/escudos/' + tm + '.svg' })), file, r: rs, t, largo: ts.length > 3 };
})]));

const DATA = {
  meta: stats.meta,
  resumo: {
    modelos: stats.kitsTotal, estreias: stats.badgeTotals.E, modif: stats.badgeTotals.M,
    pctCasa: Math.round(100 * stats.homeLabel.TITULAR / 380), pctFora: Math.round(100 * stats.awayLabel.TITULAR / 380),
    semTitular: stats.noTitular.length, estreiaRec: stats.debutRec, adiados: stats.postponed.length,
  },
  rotulos: ['TITULAR', 'RESERVA', 'ALTERNATIVO', 'ESPECIAL', '4º UNIFORME'].map((k) => ({ k: nice(k), casa: stats.homeLabel[k] || 0, fora: stats.awayLabel[k] || 0 })),
  clubes, cards, roda, patches, capa, maisUsadas, sorte, azar,
  ctb: modelosDe('CTB'), bot: modelosDe('BOT'),
  selos: stats.badgesByRound, bets: stats.betShare.map((b) => ({ r: b.r, n: b.bet })), betPhase: stats.betPhase, antesDepois,
  fornecedores: Object.entries(stats.supplierApps).sort((a, b) => b[1] - a[1]).map(([f, n]) => ({ f, n, clubes: stats.supplierTeams[f].map((t) => TEAMS[t]).join(', ') })),
  cores: Object.entries(stats.colorCount).sort((a, b) => b[1] - a[1]).map(([c, n]) => ({ c, n })),
  goleiros: Object.entries(stats.gkCount).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([c, n]) => ({ c, n })),
  temas: Object.entries(stats.themes).map(([t, v]) => ({ t: { 'Seleção / Copa do Mundo': 'Copa do Mundo', 'Consciência Negra / Racismo Não': 'Consciência Negra' }[t] || t, n: v.n, clubes: v.teams })).sort((a, b) => b.n - a.n),
  tabela, lideres, lideranca, goleadas,
  dias: [['DOM', 'Domingo'], ['SEG', 'Segunda'], ['TER', 'Terça'], ['QUA', 'Quarta'], ['QUI', 'Quinta'], ['SEX', 'Sexta'], ['SAB', 'Sábado']].map(([d, n]) => ({ d: n, n: stats.weekdays[d] || 0 })),
  estadios: Object.entries(stats.stadiums).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([e, n]) => ({ e, n })),
  adiados: stats.postponed.map((p) => ({ ...p, hc: TEAMS[p.h], ac: TEAMS[p.a] })),
  placar: { mand: stats.meta.homeW, emp: stats.meta.draws, vis: stats.meta.awayW, zero: stats.meta.zeroZero },
  placares: Object.entries(stats.scorelines).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p, n]) => ({ p: p.replace('x', ' a '), n })),
  tempo, goldEx, silverEx, campeao, mirassol,
};

// --- renderiza as camisas que ainda não existem em img/
const WIDTH = 380;
let mupdf = null;
const renderAi = async (file, w) => {
  mupdf ||= await import('mupdf').catch(() => { throw new Error('para renderizar camisas novas instale o mupdf: npm install (em src/)'); });
  // libera tudo no fim: a memória do mupdf (wasm) não é recolhida sozinha e estoura em centenas de artes
  const doc = mupdf.Document.openDocument(fs.readFileSync(file), 'application/pdf');
  const page = doc.loadPage(0);
  try {
    const [x0, , x1] = page.getBounds();
    const s = w / (x1 - x0);
    const pix = page.toPixmap(mupdf.Matrix.scale(s, s), mupdf.ColorSpace.DeviceRGB, true);
    try { return Buffer.from(pix.asPNG()); } finally { pix.destroy(); }
  } finally { page.destroy(); doc.destroy(); }
};
let bytes = 0, novas = 0;
for (const [key, { tm, r, w }] of wanted) {
  const out = path.join(IMG, `${key}.png`);
  if (!fs.existsSync(out)) {
    fs.writeFileSync(out, await renderAi(fileFor(tm, r).file, w || WIDTH));
    novas++;
  }
  bytes += fs.statSync(out).size;
}
console.log('camisas', wanted.size, '(renderizadas agora:', novas + ')', 'total', Math.round(bytes / 1024), 'KB');

// --- patches: copia da pasta de origem só os que ainda não estão em patches/
let pbytes = 0;
for (const { src, out } of patchPng) {
  if (!fs.existsSync(out)) {
    if (!PATCHES_SRC) throw new Error(`falta ${path.relative(ROOT, out)} e a pasta de patches não foi configurada (PATCHES_SRC ou src/config.local.json)`);
    const svg = fs.readFileSync(path.join(PATCHES_SRC, src + '.svg'), 'utf8');
    if (/<script|on[a-z]+=|javascript:/i.test(svg)) throw new Error('svg com script: ' + src);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, svg);
  }
  pbytes += fs.statSync(out).size;
}
console.log('patches', patchPng.length, Math.round(pbytes / 1024), 'KB');

// --- galeria: a camisa de cada clube em cada uma das 38 rodadas, em alta (GAL_W px de largura).
// Camisas iguais viram um arquivo só (nome = clube + hash do conteúdo, em img/galeria/).
// src/galeria-imgs.json guarda qual arquivo serve a cada clube/rodada: com ele o build não precisa
// das artes de novo. Apague a linha (ou o arquivo) para renderizar outra vez.
const GAL_W = 760;
const GAL_DIR = path.join(ROOT, 'img', 'galeria');
const galFile = path.join(SRC, 'galeria-imgs.json');
const galMap = fs.existsSync(galFile) ? JSON.parse(fs.readFileSync(galFile, 'utf8')) : {};
fs.mkdirSync(GAL_DIR, { recursive: true });
// rodada sem arte: usa a arte do mesmo modelo na rodada mais próxima
const kidOf = Object.fromEntries(apps.map((a) => [`${a.tm}-${a.r}`, a.kid]));
const artFor = (tm, r) => {
  fileFor(tm, 1); // carrega o índice do clube
  if (index[tm][r]) return index[tm][r];
  const kid = kidOf[`${tm}-${r}`];
  const alt = Object.keys(index[tm]).map(Number).filter((x) => kidOf[`${tm}-${x}`] === kid).sort((a, b) => Math.abs(a - r) - Math.abs(b - r) || a - b)[0];
  if (!alt) throw new Error(`sem arte para ${tm} rodada ${r}`);
  console.log(`  galeria: ${tm} rodada ${r} sem arte, usando a da rodada ${alt} (${kid})`);
  return index[tm][alt];
};
let gNovas = 0;
for (const a of apps) {
  const key = `${a.tm}-${a.r}`;
  if (galMap[key] && fs.existsSync(path.join(GAL_DIR, galMap[key]))) continue;
  const png = await renderAi(artFor(a.tm, a.r), GAL_W);
  const name = `${a.tm}-${createHash('sha1').update(png).digest('hex').slice(0, 10)}.png`;
  if (!fs.existsSync(path.join(GAL_DIR, name))) fs.writeFileSync(path.join(GAL_DIR, name), png);
  galMap[key] = name; gNovas++;
}
fs.writeFileSync(galFile, JSON.stringify(Object.fromEntries(Object.entries(galMap).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))), null, 1));
const usados = new Set(Object.values(galMap));
for (const f of fs.readdirSync(GAL_DIR)) if (!usados.has(f)) fs.rmSync(path.join(GAL_DIR, f)); // sobras de renders antigos
const gBytes = [...usados].reduce((t, f) => t + fs.statSync(path.join(GAL_DIR, f)).size, 0);
console.log('galeria', apps.length, 'jogos,', usados.size, 'camisas distintas (renderizadas agora:', gNovas + ')', Math.round(gBytes / 1024), 'KB');
// por clube, em ordem alfabética: [rodada, adversário, 'h'|'a', gols pró, gols contra, modelo, selo, arquivo, data]
DATA.galeria = Object.values(R).map((T) => T.tm).sort((a, b) => TEAMS[a].localeCompare(TEAMS[b], 'pt-BR')).map((tm) => ({
  tm, clube: TEAMS[tm], curto: CURTO[tm] || TEAMS[tm], ...posOf[tm],
  jogos: apps.filter((a) => a.tm === tm).sort((a, b) => a.r - b.r)
    .map((a) => [a.r, a.opp, a.side, a.gf, a.ga, modelo(a.kid), a.b || '', galMap[`${a.tm}-${a.r}`], a.d]),
}));
fs.writeFileSync(path.join(OUT, 'data.json'), JSON.stringify(DATA));

// --- injeta no modelo
const logo = fs.readFileSync(path.join(SRC, 'logo-paths.txt'), 'utf8');
const html = fs.readFileSync(path.join(SRC, 'deck.src.html'), 'utf8').replace('/*__DATA__*/null', () => JSON.stringify(DATA)).replace('<!--__LOGO__-->', () => logo).replace('<!--__ICON__-->', () => logo.match(/<(path|polygon|rect|circle)[^>]*>/g).slice(0, 10).join(''));
fs.writeFileSync(path.join(OUT, 'deck.html'), html);
console.log('out/deck.html', html.length);
