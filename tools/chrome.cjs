// Điều khiển Chrome qua giao thức DevTools, không cần cài thư viện (Node 22 trở lên)
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const find = () => { const c = path.join(os.homedir(), 'Library/Caches/ms-playwright'); const pw = fs.existsSync(c) ? fs.readdirSync(c).filter(d => /^chromium-\d+$/.test(d)).map(d => path.join(c, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')) : [];
  return [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ...pw, '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p)); };
exports.open = async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-chrome-')), bin = find(); if (!bin) throw Error('Không tìm thấy Chrome, đặt biến CHROME');
  const p = spawn(bin, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws0 = await new Promise((ok, no) => { let s = ''; p.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(Error('Chrome không khởi động')), 20000).unref(); });
  const tab = (await (await fetch(`http://${new URL(ws0).host}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = {}, errors = []; let loaded = () => {};
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const w = wait[m.id]; delete wait[m.id]; m.error ? w[1](Error(m.error.message)) : w[0](m.result); } else if (m.method === 'Page.loadEventFired') loaded(); else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((ok, no) => { wait[++id] = [ok, no]; ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  const js = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return { send, js, errors, size: (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }),
    async go(url, w, h) { await this.size(w, h); const l = new Promise(r => { loaded = r; setTimeout(r, 15000); }); await send('Page.navigate', { url }); await l; await js('document.fonts.ready.then(()=>1)'); },
    async shot(f, full) { const m = full ? await js('[document.documentElement.scrollWidth,document.documentElement.scrollHeight]') : null; const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80, ...(full ? { captureBeyondViewport: true, clip: { x: 0, y: 0, width: m[0], height: Math.min(m[1], 7000), scale: 1 } } : {}) }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); },
    close() { ws.close(); p.once('exit', () => fs.rmSync(dir, { recursive: true, force: true })); p.kill(); } };
};
