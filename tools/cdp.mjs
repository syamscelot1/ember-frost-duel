// cdp.mjs — minimal Chrome DevTools Protocol driver over Node's WebSocket.
// No dependencies: Node 22+ has a global WebSocket client.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const CHROME = '/opt/meta-chromium/chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

export function serveDir(root, port) {
  return new Promise((res) => {
    const server = createServer(async (req, resp) => {
      try {
        let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (p.endsWith('/')) p += 'index.html';
        const file = resolve(join(root, p));
        if (!file.startsWith(resolve(root))) { resp.writeHead(403); resp.end(); return; }
        const data = await readFile(file);
        resp.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
        resp.end(data);
      } catch {
        resp.writeHead(404);
        resp.end('not found');
      }
    });
    server.listen(port, '127.0.0.1', () => res(server));
  });
}

export async function launchChrome(port, width = 1280, height = 720, startUrl = 'about:blank') {
  // This Hatch Chromium build refuses to start without the measured
  // immutable WebGL domain policy from the image (see
  // /opt/hatch/skills/spaces/ts-runtime/worker/src/playwright-audit.ts):
  // the policy file allows all origins; pass it with its exact sha256.
  // The start URL is passed on the command line (not via CDP navigate):
  // a DevTools-initiated navigation to a loopback address is blocked by
  // Chrome's Local Network Access checks, a browser-start navigation is not.
  const POLICY_FILE = '/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt';
  const POLICY_SHA256 = '8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6';
  const args = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--hatch-webgl-allowed-domains-file=${POLICY_FILE}`,
    `--hatch-webgl-allowed-domains-sha256=${POLICY_SHA256}`,
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--allow-file-access-from-files',
    '--mute-audio',
    '--autoplay-policy=no-user-gesture-required',
    `--window-size=${width},${height}`,
    '--hide-scrollbars',
    startUrl,
  ];
  const proc = spawn(CHROME, args, { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (r.ok) return proc;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('chrome did not start CDP');
}

const KEYCODES = {
  KeyW: 87, KeyS: 83, KeyA: 65, KeyD: 68, KeyG: 71, KeyC: 67, KeyP: 80,
  KeyR: 82, KeyM: 77, KeyF: 70, KeyB: 66, Enter: 13, Space: 32, Escape: 27,
  ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39,
};

export async function newPage(port, url) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const pages = list.filter((t) => t.type === 'page');
  // Prefer the tab already showing this URL (the browser-start tab);
  // never attach to an internal tab (new tab / about:blank) — navigating
  // one of those to a loopback address is blocked by Local Network Access.
  const target = pages.find((t) => t.url === url)
    || pages.find((t) => !t.url.startsWith('chrome://') && t.url !== 'about:blank')
    || pages[0];
  if (!target) throw new Error('no page target');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    else if (d.method) events.push(d);
  };
  const send = (method, params = {}) => new Promise((res) => {
    const mid = ++id;
    pending.set(mid, res);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Log.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  // Only navigate when the tab is not already there: the first page is
  // loaded by the browser-start navigation (see launchChrome).
  const here = await send('Runtime.evaluate', { expression: 'location.href', returnByValue: true });
  if (here.result?.result?.value !== url) await send('Page.navigate', { url });
  const page = {
    send,
    events,
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) {
        throw new Error('eval failed: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 500));
      }
      return r.result?.result?.value;
    },
    async keyDown(code) {
      const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
      await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: KEYCODES[code] || 0 });
    },
    async keyUp(code) {
      const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
      await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: KEYCODES[code] || 0 });
    },
    async keyPress(code) {
      // Hold the key ~400 ms: at SwiftShader's ~3 fps a frame runs every
      // ~330 ms, and a shorter press can fall between two frames and be
      // missed entirely (input.readControls only sees keys held that frame).
      await page.keyDown(code);
      await new Promise((r) => setTimeout(r, 400));
      await page.keyUp(code);
    },
    async shot() {
      const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
      return Buffer.from(r.result.data, 'base64');
    },
    close() { try { ws.close(); } catch { /* ignore */ } },
  };
  return page;
}

export function pageErrors(page) {
  const errs = [];
  for (const e of page.events) {
    if (e.method === 'Runtime.exceptionThrown') {
      errs.push('exception: ' + (e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'unknown').slice(0, 300));
    } else if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') {
      errs.push('console.error: ' + e.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    } else if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
      errs.push('log.error: ' + (e.params.entry.text || '') + ' ' + (e.params.entry.url || ''));
    } else if (e.method === 'Network.loadingFailed') {
      errs.push('netfail: ' + (e.params.errorText || ''));
    }
  }
  return errs;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function waitFor(page, expr, timeoutMs, label) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    let v = false;
    try { v = await page.eval(expr); } catch { /* keep waiting */ }
    if (v) return true;
    await sleep(500);
  }
  throw new Error(`timeout waiting for ${label}`);
}
