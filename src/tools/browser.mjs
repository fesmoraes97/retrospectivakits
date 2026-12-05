// Caminho de um navegador Chromium para os scripts de print (mshot, snap, dbg).
// Usa a variável BROWSER se existir; senão procura Edge e Chrome nos lugares de sempre.
import fs from 'node:fs';
const candidatos = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA && process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge',
].filter(Boolean);
export const BROWSER = candidatos.find((p) => fs.existsSync(p));
if (!BROWSER) throw new Error('nenhum Edge/Chrome encontrado; defina a variável BROWSER com o caminho do executável');
