// Consolida data/RXX.json + overrides.txt e calcula as estatísticas da temporada.
const fs = require('fs');
const path = require('path');
const DATA = path.join(__dirname, '..', 'data');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });

const TEAMS = {
  CAM: 'Atlético-MG', PAL: 'Palmeiras', CTB: 'Coritiba', RBB: 'Red Bull Bragantino', INT: 'Internacional',
  CAP: 'Athletico-PR', VIT: 'Vitória', REM: 'Remo', FLU: 'Fluminense', GRE: 'Grêmio', CHA: 'Chapecoense',
  SAN: 'Santos', COR: 'Corinthians', BAH: 'Bahia', SAO: 'São Paulo', FLA: 'Flamengo', MIR: 'Mirassol',
  VAS: 'Vasco', BOT: 'Botafogo', CRU: 'Cruzeiro',
};
const BASE_SUPPLIER = {
  CAM: 'Nike', PAL: 'Puma', CTB: 'Diadora', RBB: 'Puma', INT: 'Adidas', CAP: 'Umbro', VIT: 'Volt', REM: 'Volt',
  FLU: 'Puma', GRE: 'New Balance', CHA: 'Kappa', SAN: 'Umbro', COR: 'Nike', BAH: 'Puma', SAO: 'New Balance',
  FLA: 'Adidas', MIR: 'Athleta', VAS: 'Nike', BOT: 'Mizuno', CRU: 'Adidas',
};
// Bets que estampavam camisas (para medir a proibição)
const BETS = ['H2bet', 'sportingbet', 'Viva Sorte', '7K', 'Vaidebet', 'Superbet', 'Zero Um', 'Novibet', 'Esportes da Sorte',
  'Betano', 'vbet', 'betnacional', 'Esportiva Bet'];
const isBet = sp => sp && BETS.some(b => sp.toLowerCase() === b.toLowerCase());

const normK = k => ({ ALTERNATIVA: 'ALTERNATIVO' }[k] || k);

// ---------- carga ----------
const rounds = [];
for (let r = 1; r <= 38; r++) {
  const f = path.join(DATA, `R${String(r).padStart(2, '0')}.json`);
  rounds.push(JSON.parse(fs.readFileSync(f, 'utf8')));
}
const overrides = {};
for (const line of fs.readFileSync(path.join(DATA, 'overrides.txt'), 'utf8').split(/\r?\n/)) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [r, g, side, kid] = line.trim().split(/\s+/);
  overrides[`${r}-${g}-${side}`] = kid;
}

const dateKey = d => { const [dd, mm] = d.split('/').map(Number); return mm * 100 + dd; };
const games = [];
const apps = []; // aparições de camisa (2 por jogo)
for (const R of rounds) {
  if (R.games.length !== 10) throw new Error(`R${R.r} tem ${R.games.length} jogos`);
  for (const G of R.games) {
    const game = { r: R.r, g: G.g, d: G.d, dk: dateKey(G.d), wd: G.wd, t: G.t, st: G.st, city: G.city,
      adiado: !!G.adiado, tag: G.tag || null, h: G.h, a: G.a };
    games.push(game);
    for (const side of ['h', 'a']) {
      const S = G[side];
      if (!TEAMS[S.tm]) throw new Error(`time desconhecido ${S.tm} R${R.r}`);
      const opp = G[side === 'h' ? 'a' : 'h'];
      const res = S.s > opp.s ? 'V' : S.s < opp.s ? 'D' : 'E';
      apps.push({ r: R.r, g: G.g, dk: game.dk, d: G.d, side, tm: S.tm, opp: opp.tm, gf: S.s, ga: opp.s, res,
        k: normK(S.k), lbl: S.lbl || null, kid: overrides[`${R.r}-${G.g}-${side}`] || S.kid || null,
        b: S.b, c: S.c, gk: S.gk, sp: S.sp, f: S.f || null, st: G.st });
    }
  }
}

// ---------- resolução de versões de camisa ----------
const ALIAS = { 'BAH-TITULAR-A': 'BAH-TITULAR-25', 'BAH-TITULAR-B': 'BAH-TITULAR-26' };
for (const a of apps) if (a.kid && ALIAS[a.kid]) a.kid = ALIAS[a.kid];
const groups = {};
for (const a of apps) (groups[`${a.tm}-${a.k}`] ||= []).push(a);
for (const [key, list] of Object.entries(groups)) {
  const new26 = list.filter(a => a.kid && a.kid.endsWith('-26'));
  if (new26.length) {
    const first = Math.min(...new26.map(a => a.dk));
    for (const a of list) if (!a.kid) a.kid = a.dk < first ? `${key}-25` : `${key}-26`;
  } else {
    for (const a of list) if (!a.kid) a.kid = key;
  }
}
// fornecedor por aparição
for (const a of apps) {
  a.sup = BASE_SUPPLIER[a.tm];
  if (a.tm === 'BOT' && !a.kid.endsWith('-26')) a.sup = 'Reebok';
  if (a.tm === 'GRE' && a.kid.endsWith('-25')) a.sup = 'Umbro';
}

// ---------- classificação ----------
const table = {};
for (const t of Object.keys(TEAMS)) table[t] = { tm: t, P: 0, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0, home: { V: 0, E: 0, D: 0 }, away: { V: 0, E: 0, D: 0 } };
for (const a of apps) {
  const T = table[a.tm];
  T.J++; T.GP += a.gf; T.GC += a.ga; T[a.res]++;
  T[a.side === 'h' ? 'home' : 'away'][a.res]++;
  T.P += a.res === 'V' ? 3 : a.res === 'E' ? 1 : 0;
}
const standings = Object.values(table).map(T => ({ ...T, SG: T.GP - T.GC }))
  .sort((x, y) => y.P - x.P || y.V - x.V || y.SG - x.SG || y.GP - x.GP);

// ---------- camisas ----------
const byTeam = {};
for (const t of Object.keys(TEAMS)) byTeam[t] = { tm: t, labels: {}, kits: {}, homeTit: 0, homeJ: 0, awayTit: 0, awayJ: 0, gold: 0, silver: 0, sponsors: new Set(), suppliers: new Set(), gkColors: {} };
for (const a of apps) {
  const B = byTeam[a.tm];
  B.labels[a.k] = (B.labels[a.k] || 0) + 1;
  const K = (B.kits[a.kid] ||= { kid: a.kid, tm: a.tm, k: a.k, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0, first: a.r, firstD: a.d, last: a.r, c: a.c, sup: a.sup });
  K.J++; K[a.res]++; K.GP += a.gf; K.GC += a.ga; K.last = Math.max(K.last, a.r);
  if (a.side === 'h') { B.homeJ++; if (a.k === 'TITULAR') B.homeTit++; } else { B.awayJ++; if (a.k === 'TITULAR') B.awayTit++; }
  if (a.b === 'E') B.gold++; if (a.b === 'M') B.silver++;
  if (a.sp) B.sponsors.add(a.sp);
  B.suppliers.add(a.sup);
  B.gkColors[a.gk] = (B.gkColors[a.gk] || 0) + 1;
}
const kits = Object.values(byTeam).flatMap(B => Object.values(B.kits));
const kitPts = K => (3 * K.V + K.E) / (3 * K.J);

// rótulos gerais
const labelTotals = {};
for (const a of apps) labelTotals[a.k] = (labelTotals[a.k] || 0) + 1;
const homeLabel = {}, awayLabel = {};
for (const a of apps) (a.side === 'h' ? homeLabel : awayLabel)[a.k] = ((a.side === 'h' ? homeLabel : awayLabel)[a.k] || 0) + 1;

// selos por rodada
const badgesByRound = rounds.map(R => {
  let E = 0, M = 0;
  for (const G of R.games) for (const s of [G.h, G.a]) { if (s.b === 'E') E++; if (s.b === 'M') M++; }
  return { r: R.r, E, M };
});

// cores
const colorCount = {}, gkCount = {};
for (const a of apps) { colorCount[a.c[0]] = (colorCount[a.c[0]] || 0) + 1; gkCount[a.gk] = (gkCount[a.gk] || 0) + 1; }
// mesma cor predominante entre os dois lados
const sameColorGames = games.filter(G => G.h.c[0] === G.a.c[0]).map(G => ({ r: G.r, h: G.h.tm, a: G.a.tm, c: G.h.c[0] }));
const allWhiteGames = games.filter(G => G.h.c[0] === 'branco' && G.a.c[0] === 'branco').length;

// fornecedores
const supplierApps = {};
for (const a of apps) supplierApps[a.sup] = (supplierApps[a.sup] || 0) + 1;
const supplierTeams = {};
for (const t of Object.keys(TEAMS)) for (const s of byTeam[t].suppliers) (supplierTeams[s] ||= []).push(t);

// patrocinadores master: bets antes/depois
const firstBanRound = 29;
const betShare = rounds.map(R => {
  let bet = 0, none = 0;
  for (const G of R.games) for (const s of [G.h, G.a]) { if (isBet(s.sp)) bet++; if (!s.sp) none++; }
  return { r: R.r, bet, none, other: 20 - bet - none };
});
const sponsorTeams = {};
for (const a of apps) if (a.sp) (sponsorTeams[a.sp] ||= new Set()).add(a.tm);
const sponsorApps = {};
for (const a of apps) if (a.sp) sponsorApps[a.sp] = (sponsorApps[a.sp] || 0) + 1;

// estádios / calendário
const stadiums = {}, cities = {}, weekdays = {}, times = {};
for (const G of games) {
  stadiums[G.st] = (stadiums[G.st] || 0) + 1; cities[G.city] = (cities[G.city] || 0) + 1;
  weekdays[G.wd] = (weekdays[G.wd] || 0) + 1; times[G.t] = (times[G.t] || 0) + 1;
}
const homeStadiums = {};
for (const G of games) (homeStadiums[G.h.tm] ||= {})[G.st] = (homeStadiums[G.h.tm][G.st] || 0) + 1;
const postponed = games.filter(G => G.adiado).map(G => ({ r: G.r, h: G.h.tm, a: G.a.tm, d: G.d, s: `${G.h.s}x${G.a.s}` }));

// placares
const goals = games.reduce((s, G) => s + G.h.s + G.a.s, 0);
const scorelines = {};
for (const G of games) { const k = `${Math.max(G.h.s, G.a.s)}x${Math.min(G.h.s, G.a.s)}`; scorelines[k] = (scorelines[k] || 0) + 1; }
const homeW = games.filter(G => G.h.s > G.a.s).length, draws = games.filter(G => G.h.s === G.a.s).length;
const bigWins = [...games].sort((x, y) => Math.abs(y.h.s - y.a.s) - Math.abs(x.h.s - x.a.s) || (y.h.s + y.a.s) - (x.h.s + x.a.s)).slice(0, 8)
  .map(G => ({ r: G.r, h: G.h.tm, a: G.a.tm, s: `${G.h.s}x${G.a.s}`, hk: G.h.k, ak: G.a.k }));
const highScoring = [...games].sort((x, y) => (y.h.s + y.a.s) - (x.h.s + x.a.s)).slice(0, 6)
  .map(G => ({ r: G.r, h: G.h.tm, a: G.a.tm, s: `${G.h.s}x${G.a.s}` }));
const goalsByRound = rounds.map(R => ({ r: R.r, g: R.games.reduce((s, G) => s + G.h.s + G.a.s, 0) }));

// stories
const stories = rounds.flatMap(R => R.stories.map(S => ({ ...S, r: R.r })));
const realStories = stories.filter(S => S.tm);
const storyTypes = {};
for (const S of stories) storyTypes[S.type] = (storyTypes[S.type] || 0) + 1;
const storyByTeam = {};
for (const S of realStories) storyByTeam[S.tm] = (storyByTeam[S.tm] || 0) + 1;
const tagCat = {};
const cat = tag => {
  const [k] = tag.split(':');
  return k;
};
for (const S of realStories) for (const t of S.tags) tagCat[cat(t)] = (tagCat[cat(t)] || 0) + 1;
const has = (S, re) => S.tags.some(t => re.test(t)) || re.test(S.txt);
const themes = {
  'Patch do Brasileirão 2026': realStories.filter(S => S.tags.some(t => t === 'patch:Brasileirão 2026')),
  'Proibição das bets': realStories.filter(S => S.tags.includes('proibicao_bets')),
  'Entrada e saída de patrocínio': realStories.filter(S => S.tags.some(t => /^(patrocinio_(novo|pontual|removido|trocado|volta)|master_novo|sem_patrocinadores)/.test(t))),
  'Autismo / Abril Azul': realStories.filter(S => has(S, /autismo|Abril Azul/i)),
  'Outubro Rosa': realStories.filter(S => has(S, /Outubro Rosa|Amigas da Mama/i)),
  'Consciência Negra / Racismo Não': realStories.filter(S => has(S, /Racismo Não|Consciência Negra|racismo/i)),
  'Luto': realStories.filter(S => S.tags.some(t => t.startsWith('luto:'))),
  'Homenagens': realStories.filter(S => S.tags.some(t => t.startsWith('homenagem:'))),
  'Sócio-torcedor no peito': realStories.filter(S => S.tags.some(t => /Sócio Torcedor|Sócio Furacão/.test(t))),
  'Seleção / Copa do Mundo': realStories.filter(S => has(S, /Copa do Mundo|seleção brasileira/i)),
};
const themeOut = Object.fromEntries(Object.entries(themes).map(([k, v]) => [k, { n: v.length, teams: [...new Set(v.map(S => S.tm))].length, items: v.map(S => ({ r: S.r, tm: S.tm, txt: S.txt })) }]));

// novos patrocinadores mencionados nos stories
const newSponsors = [];
for (const S of realStories) for (const t of S.tags) if (/^patrocinio_novo:|^patrocinio_pontual:/.test(t)) newSponsors.push({ r: S.r, tm: S.tm, sp: t.split(':')[1], pontual: t.startsWith('patrocinio_pontual') });
const removedSponsors = [];
for (const S of realStories) for (const t of S.tags) if (t.startsWith('patrocinio_removido:')) removedSponsors.push({ r: S.r, tm: S.tm, sp: t.split(':')[1] });

// fotógrafos
const photogs = {};
for (const S of realStories) if (S.foto) { const p = S.foto.split('/')[0].trim(); photogs[p] = (photogs[p] || 0) + 1; }

// estreias (selo dourado) em ordem
const debuts = apps.filter(a => a.b === 'E').sort((x, y) => x.dk - y.dk).map(a => ({ r: a.r, tm: a.tm, k: a.k, kid: a.kid, d: a.d, res: a.res, gf: a.gf, ga: a.ga, opp: a.opp }));
const debutRec = debuts.reduce((o, d) => (o[d.res]++, o), { V: 0, E: 0, D: 0 });

// confrontos de camisa: ninguém de titular
const noTitular = games.filter(G => normK(G.h.k) !== 'TITULAR' && normK(G.a.k) !== 'TITULAR').map(G => ({ r: G.r, h: G.h.tm, hk: normK(G.h.k), a: G.a.tm, ak: normK(G.a.k) }));
const homeNonTitular = games.filter(G => normK(G.h.k) !== 'TITULAR').map(G => ({ r: G.r, h: G.h.tm, hk: normK(G.h.k), a: G.a.tm }));

// resumo por time
const teamSummary = Object.keys(TEAMS).map(t => {
  const B = byTeam[t];
  const ks = Object.values(B.kits).sort((x, y) => y.J - x.J);
  const gk = Object.entries(B.gkColors).sort((x, y) => y[1] - x[1])[0];
  return {
    tm: t, name: TEAMS[t], labels: B.labels, kitsUsed: ks.length, topKit: ks[0].kid, topKitJ: ks[0].J,
    titularPct: Math.round(100 * (B.labels.TITULAR || 0) / 38), homeTitPct: Math.round(100 * B.homeTit / B.homeJ), awayTitPct: Math.round(100 * B.awayTit / B.awayJ),
    gold: B.gold, silver: B.silver, sponsors: [...B.sponsors], suppliers: [...B.suppliers], stories: storyByTeam[t] || 0,
    gkTop: gk[0], gkTopN: gk[1], gkVariety: Object.keys(B.gkColors).length,
    kits: ks.map(K => ({ kid: K.kid, k: K.k, J: K.J, V: K.V, E: K.E, D: K.D, GP: K.GP, GC: K.GC, first: K.first, firstD: K.firstD, last: K.last, aprov: Math.round(100 * kitPts(K)), c: K.c, sup: K.sup })),
  };
});

// bets antes/depois da proibição, por data (jogos adiados entram na data em que foram jogados)
const BAN_DK = dateKey('07/10');
const betPhase = { antes: { bet: 0, J: 0 }, depois: { bet: 0, J: 0 } };
for (const a of apps) { const P = betPhase[a.dk >= BAN_DK ? 'depois' : 'antes']; P.J++; if (isBet(a.sp)) P.bet++; }
const lastBetGame = apps.filter(a => isBet(a.sp)).sort((x, y) => y.dk - x.dk)[0];

// líder rodada a rodada (classificação considerando só jogos já disputados até a última data "normal" da rodada)
const leaders = [];
for (const R of rounds) {
  const cut = Math.max(...R.games.filter(G => !G.adiado).map(G => dateKey(G.d)));
  const pts = {};
  for (const a of apps) if (a.dk <= cut) {
    const P = (pts[a.tm] ||= { tm: a.tm, P: 0, V: 0, SG: 0, GP: 0, J: 0 });
    P.J++; P.P += a.res === 'V' ? 3 : a.res === 'E' ? 1 : 0; P.V += a.res === 'V' ? 1 : 0; P.SG += a.gf - a.ga; P.GP += a.gf;
  }
  const sorted = Object.values(pts).sort((x, y) => y.P - x.P || y.V - x.V || y.SG - x.SG || y.GP - x.GP);
  leaders.push({ r: R.r, tm: sorted[0].tm, P: sorted[0].P, gap: sorted[0].P - sorted[1].P, second: sorted[1].tm, pos: Object.fromEntries(sorted.map((x, i) => [x.tm, i + 1])) });
}

const out = {
  betPhase, lastBetGame: lastBetGame && { r: lastBetGame.r, tm: lastBetGame.tm, sp: lastBetGame.sp, d: lastBetGame.d }, leaders,
  meta: { rounds: 38, games: games.length, apps: apps.length, files: 783, stories: stories.length, realStories: realStories.length, goals, avgGoals: +(goals / games.length).toFixed(2), homeW, draws, awayW: games.length - homeW - draws, zeroZero: games.filter(G => G.h.s + G.a.s === 0).length },
  teams: TEAMS, standings, teamSummary,
  labelTotals, homeLabel, awayLabel,
  kitsTotal: kits.length,
  bestKits: kits.filter(K => K.J >= 5).sort((x, y) => kitPts(y) - kitPts(x) || y.J - x.J).slice(0, 10).map(K => ({ kid: K.kid, J: K.J, V: K.V, E: K.E, D: K.D, aprov: Math.round(100 * kitPts(K)) })),
  worstKits: kits.filter(K => K.J >= 5).sort((x, y) => kitPts(x) - kitPts(y) || y.J - x.J).slice(0, 10).map(K => ({ kid: K.kid, J: K.J, V: K.V, E: K.E, D: K.D, aprov: Math.round(100 * kitPts(K)) })),
  mostUsedKits: [...kits].sort((x, y) => y.J - x.J).slice(0, 10).map(K => ({ kid: K.kid, J: K.J })),
  oneHitKits: kits.filter(K => K.J === 1).map(K => ({ kid: K.kid, r: K.first })),
  badgesByRound, badgeTotals: { E: apps.filter(a => a.b === 'E').length, M: apps.filter(a => a.b === 'M').length, none: apps.filter(a => !a.b).length },
  debuts, debutRec,
  colorCount, gkCount, sameColorGames, allWhiteGames,
  supplierApps, supplierTeams,
  betShare, sponsorApps, sponsorTeams: Object.fromEntries(Object.entries(sponsorTeams).map(([k, v]) => [k, [...v]])),
  stadiums, cities, weekdays, times, homeStadiums, postponed,
  scorelines, bigWins, highScoring, goalsByRound,
  storyTypes, storyByTeam, tagCat, themes: themeOut, newSponsors, removedSponsors, photogs,
  noTitular, homeNonTitular,
};
fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(out, null, 1));
fs.writeFileSync(path.join(OUT, 'apps.json'), JSON.stringify(apps));
fs.writeFileSync(path.join(OUT, 'games.json'), JSON.stringify(games));

// ---------- resumo no console ----------
const p = (...x) => console.log(...x);
p('META', out.meta);
p('TABELA', standings.map((T, i) => `${i + 1}.${T.tm} ${T.P}p ${T.V}-${T.E}-${T.D} ${T.GP}:${T.GC}`).join(' | '));
p('LABELS', labelTotals, 'HOME', homeLabel);
p('KITS', kits.length, 'BEST', out.bestKits.slice(0, 5), 'WORST', out.worstKits.slice(0, 5));
p('MOSTUSED', out.mostUsedKits);
p('BADGES', out.badgeTotals, 'debutRec', debutRec);
p('BADGES/ROUND', badgesByRound.map(b => `${b.r}:${b.E}/${b.M}`).join(' '));
p('COLORS', colorCount); p('GK', gkCount);
p('SAMECOLOR', sameColorGames.length, sameColorGames.slice(0, 20), 'ALLWHITE', allWhiteGames);
p('SUPPLIERS', supplierApps, supplierTeams);
p('BETS', betShare.map(b => `${b.r}:${b.bet}`).join(' '));
p('SPONSORS', Object.entries(sponsorApps).sort((x, y) => y[1] - x[1]).slice(0, 25));
p('STADIUMS', Object.entries(stadiums).sort((x, y) => y[1] - x[1]));
p('WEEKDAYS', weekdays, 'TIMES', times);
p('POSTPONED', postponed);
p('SCORELINES', Object.entries(scorelines).sort((x, y) => y[1] - x[1]));
p('BIG', bigWins); p('HIGH', highScoring);
p('STORYTYPES', storyTypes, 'BYTEAM', storyByTeam);
p('TAGCAT', tagCat);
p('THEMES', Object.fromEntries(Object.entries(themeOut).map(([k, v]) => [k, `${v.n} stories / ${v.teams} times`])));
p('PHOTOGS', Object.entries(photogs).sort((x, y) => y[1] - x[1]).slice(0, 10));
p('NOTITULAR', noTitular.length, 'HOMENONTIT', homeNonTitular.length);
p('TEAMS', teamSummary.map(T => `${T.tm}: kits=${T.kitsUsed} tit=${T.titularPct}% homeTit=${T.homeTitPct}% awayTit=${T.awayTitPct}% E=${T.gold} M=${T.silver} sp=${T.sponsors.length} st=${T.stories} gk=${T.gkTop}(${T.gkTopN}) gkVar=${T.gkVariety}`).join('\n'));
