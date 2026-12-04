// uso: node dbg.mjs <html> <W> <H> <expr>
import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const [html, W, H, expr] = process.argv.slice(2);
const port = 9800 + Math.floor(Math.random() * 100); const udd = path.resolve('.dbg-' + port);
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${udd}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let ver;
for (let i = 0; i < 120 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(250); } }
const ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0; const pend = new Map(); let sid; const waiters = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || m.error); pend.delete(m.id); } else if (m.method) waiters.filter((w) => w.m === m.method).forEach((w) => w.r()); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId: sid })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); ({ sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true }));
await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: true });
const ld = new Promise((r) => waiters.push({ m: 'Page.loadEventFired', r })); await send('Page.navigate', { url: pathToFileURL(path.resolve(html)).href }); await ld; await sleep(800);
const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); console.log(JSON.stringify(r.result ? r.result.value : r, null, 1));
ws.close(); edge.kill(); await sleep(300); try { fs.rmSync(udd, { recursive: true, force: true }); } catch {} process.exit(0);
