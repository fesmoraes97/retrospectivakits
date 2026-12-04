// Screenshots de cada slide em viewport de celular via CDP (Edge headless).
// uso: node mshot.mjs <html> <outDir> <W> <H> [prefix]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [html, outDir, W = '390', H = '844', prefix = 'm'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const port = 9300 + Math.floor(Math.random() * 500);
const udd = path.resolve(outDir, '.edge-' + port);
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${udd}`, '--no-first-run', '--allow-file-access-from-files', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] }); edge.stderr.on('data', (d) => process.env.DBG && process.stderr.write(d));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver;
for (let i = 0; i < 120 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(250); } }
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0; const pend = new Map(); const waiters = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
  else if (m.method) waiters.filter((w) => w.method === m.method).forEach((w) => { waiters.splice(waiters.indexOf(w), 1); w.res(m.params); });
});
let sid;
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId: sid })); });
const once = (method) => new Promise((res) => waiters.push({ method, res }));
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
({ sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true }));
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
const loaded = once('Page.loadEventFired');
await send('Page.navigate', { url: pathToFileURL(path.resolve(html)).href });
await loaded; await sleep(1200);
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result.value;
const n = await ev(`[...document.querySelectorAll('.slide')].filter(s => getComputedStyle(s).display !== 'none').length`);
const report = [];
for (let i = 0; i < n; i++) {
  const r = await ev(`(async () => {
    const sl = [...document.querySelectorAll('.slide')].filter(s => getComputedStyle(s).display !== 'none');
    const s = sl[${i}]; const deck = document.getElementById('deck');
    deck.scrollLeft = ${i} * deck.clientWidth;
    s.querySelectorAll('img').forEach(im => { im.loading = 'eager'; });
    await Promise.all([...s.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 3000); })));
    await document.fonts.ready; await new Promise(r => setTimeout(r, 250));
    const sr = s.getBoundingClientRect();
    const issues = [];
    if (s.scrollHeight > s.clientHeight + 1) issues.push('scrollY ' + (s.scrollHeight - s.clientHeight));
    s.querySelectorAll('*').forEach(e => {
      const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const tx = [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
      if (tx && e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible') issues.push('clipX ' + e.tagName + '.' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '"');
      const b = e.getBoundingClientRect();
      if (tx && b.width && (b.right > sr.right + 1 || b.left < sr.left - 1)) issues.push('outX ' + e.tagName + ' "' + e.textContent.trim().slice(0, 30) + '"');
    });
    const fr = s.querySelector('.frame'); const last = fr ? [...fr.querySelectorAll('*')].reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0) : 0;
    return { i: ${i} + 1, label: s.getAttribute('aria-label'), issues: [...new Set(issues)].slice(0, 8), emptyBottom: Math.round(sr.bottom - last) };
  })()`);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(outDir, `${prefix}${String(i + 1).padStart(2, '0')}.png`), Buffer.from(shot.data, 'base64'));
  report.push(r);
}
fs.writeFileSync(path.join(outDir, prefix + '-report.json'), JSON.stringify(report, null, 1));
for (const r of report) console.log(String(r.i).padStart(2), (r.label || '').padEnd(34), 'vazio', String(r.emptyBottom).padStart(4), r.issues.join(' | '));
ws.close(); edge.kill();
await sleep(500); try { fs.rmSync(udd, { recursive: true, force: true }); } catch {}
process.exit(0);
