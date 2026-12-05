// Renderiza um HTML num tamanho exato e salva PNG (fundo transparente se a página for transparente).
// uso: node snap.mjs <html[#trecho]> <W> <H> <out.png|out.jpg>
import { BROWSER } from './browser.mjs';
import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const [alvo, W, H, out] = process.argv.slice(2); const [html, hash = ""] = alvo.split("#"); // aceita pagina.html#trecho; WAIT=ms espera animações
const port = 9700 + Math.floor(Math.random() * 90); const udd = path.resolve(path.dirname(out), '.snap-' + port);
const edge = spawn(BROWSER, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${udd}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let ver;
for (let i = 0; i < 120 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(250); } }
const ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0; const pend = new Map(); let sid; const waiters = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || m.error); pend.delete(m.id); } else if (m.method) waiters.filter((w) => w.m === m.method).forEach((w) => w.r()); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId: sid })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); ({ sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true }));
await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
const ld = new Promise((r) => waiters.push({ m: 'Page.loadEventFired', r })); await send('Page.navigate', { url: pathToFileURL(path.resolve(html)).href + (hash ? "#" + hash : "") }); await ld;
await send('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true }); await sleep(+(process.env.WAIT || 400));
const shot = await send('Page.captureScreenshot', { ...(/\.jpe?g$/i.test(out) ? { format: 'jpeg', quality: 90 } : { format: 'png' }), clip: { x: 0, y: 0, width: +W, height: +H, scale: 1 } });
fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
ws.close(); edge.kill(); await sleep(300); try { fs.rmSync(udd, { recursive: true, force: true }); } catch {} process.exit(0);
