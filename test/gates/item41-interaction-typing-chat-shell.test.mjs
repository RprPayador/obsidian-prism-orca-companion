// Gate 41 (Item 41): Zero Lotus Petals + Legacy Config Compat, Continuous Non-Pausing Interaction
// (code & lotus-pond), Zero-Reflow Typing Hygiene & Seamless Full-Bleed Chat Typography Shell
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const configStore = require(path.join(ROOT, 'src', 'config', 'companion-config.cjs'));
const rippleCore = require(path.join(ROOT, 'vendor', 'ripple-core.js'));
const bgHostMod = require(path.join(ROOT, 'src', 'runtime', 'orca-bg-host.js'));
const lotusPondMod = require(path.join(ROOT, 'src', 'runtime', 'orca-lotus-pond-bg.js'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const orcaCdp = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

function findBrowserBinary() {
  const candidates = [
    process.env.EDGE_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function getFreeTcpPort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function killOrphanProfileTree(dirPath) {
  if (process.platform !== 'win32') return;
  const tag = path.basename(String(dirPath || ''));
  if (!tag || !/^orca-[a-z0-9-]+$/i.test(tag)) return;
  try {
    const ps = `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${tag}*' -and $_.ProcessId -ne $PID } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`;
    execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'ignore', windowsHide: true, timeout: 10000 });
  } catch {}
}

async function removeDirWithRetry(dirPath, maxAttempts = 25, delayMs = 240) {
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      if (!fs.existsSync(dirPath)) return true;
      fs.rmSync(dirPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 80 });
      if (!fs.existsSync(dirPath)) return true;
    } catch {}
    if (i === 0 || i === 4 || i === 10) killOrphanProfileTree(dirPath);
    await sleep(delayMs);
  }
  return !fs.existsSync(dirPath);
}

test('Gate 41.1: Zero floating lotus petals & legacy/unknown config fields silently sanitized without error', () => {
  const lotusSrc = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-lotus-pond-bg.js'), 'utf8');
  assert.equal(
    /\b(?:composeOpticalPetal|u_petals|u_colPetalTip|u_colPetalBase|MAX_PETALS|uPetalsBuf|petalTip|petalBase|petalAlpha)\b/.test(lotusSrc),
    false,
    'All floating petal shader/JS/Canvas2D code must be completely removed'
  );
  assert.equal(typeof lotusPondMod.MAX_PETALS, 'undefined');
  // P2-2 + Nit 1: ripple phase seed must depend only on intrinsic ripple properties (slot-pack invariant) and dead fbm2() removed
  assert.equal(/\bfloat\s+fbm2\s*\(/.test(lotusSrc), false, 'Unused dead GLSL function fbm2() must be removed');
  assert.ok(
    /float\s+rSeed\s*=\s*rp\.x\s*\*\s*3\.1\s*-\s*rp\.y\s*\*\s*2\.7\s*\+\s*rp\.w\s*\*\s*5\.3\s*;/.test(lotusSrc),
    'Ripple rSeed must be slot-index independent (rp.x/rp.y/rp.w) so surviving ripples never jump when older ripples expire'
  );
  assert.equal(/float\s+rSeed\s*=[^;\n]*float\(i\)/.test(lotusSrc), false, 'Ripple rSeed must never depend on packed slot index i');

  // Legacy/unknown keys (petals, drawingBoard, whiteboard, etc.) must be silently stripped without breaking valid config
  const legacyRaw = {
    enabled: true,
    theme: 'crystal-light',
    bgStyle: 'lotus-pond',
    showMascots: false,
    showPetals: true,
    petals: 5,
    drawingBoard: true,
    whiteboardEnabled: true,
    sketchpadMode: 'freehand',
  };
  const clean = configStore.sanitizeConfig(legacyRaw);
  assert.equal(clean.theme, 'crystal-light');
  assert.equal(clean.bgStyle, 'lotus-pond');
  assert.equal(clean.showMascots, false);
  for (const deadKey of ['showPetals', 'petals', 'drawingBoard', 'whiteboardEnabled', 'sketchpadMode']) {
    assert.equal(Object.prototype.hasOwnProperty.call(clean, deadKey), false, `Legacy key "${deadKey}" must be stripped cleanly`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-item41-cfg-'));
  try {
    const cfgPath = configStore.getConfigPath(tmpDir);
    fs.writeFileSync(cfgPath, JSON.stringify(legacyRaw, null, 2), 'utf8');
    const loaded = configStore.readCompanionConfig(tmpDir);
    assert.equal(loaded.theme, 'crystal-light');
    assert.equal(loaded.bgStyle, 'lotus-pond');
    assert.equal('drawingBoard' in loaded, false);
    assert.equal('showPetals' in loaded, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Deterministic P2-1 VSync early-arrival tolerance proof (0 noise):
  // Early-arriving VSync frames (1-8ms before minGap) MUST draw immediately instead of triggering a +32ms double-wait!
  let vNow = 1000;
  let seq = 1;
  const timers = new Map();
  const rafs = new Map();
  const makeEl = (tag) => ({
    tagName: String(tag || 'div').toUpperCase(),
    id: '',
    className: '',
    style: {},
    children: [],
    dataset: {},
    _attrs: new Map(),
    setAttribute(k, v) { this._attrs.set(k, String(v)); },
    getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null; },
    removeAttribute(k) { this._attrs.delete(k); },
    hasAttribute(k) { return this._attrs.has(k); },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    remove() { if (this.parentNode) { const i = this.parentNode.children.indexOf(this); if (i >= 0) this.parentNode.children.splice(i, 1); this.parentNode = null; } },
    getContext() { return null; },
    querySelectorAll() { return []; },
    querySelector() { return null; },
  });
  const vDoc = {
    hidden: false,
    visibilityState: 'visible',
    documentElement: makeEl('html'),
    head: makeEl('head'),
    body: makeEl('body'),
    _listeners: new Map(),
    createElement: (tag) => makeEl(tag),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(ev, fn) { if (!this._listeners.has(ev)) this._listeners.set(ev, new Set()); this._listeners.get(ev).add(fn); },
    removeEventListener(ev, fn) { this._listeners.get(ev)?.delete(fn); },
    dispatch(ev) { for (const fn of this._listeners.get(ev) || []) fn({}); },
  };
  const vWin = {
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    performance: { now: () => vNow },
    setTimeout(fn, ms) { const id = seq++; timers.set(id, { fn, due: vNow + Math.max(0, Number(ms) || 0) }); return id; },
    clearTimeout(id) { timers.delete(id); },
    requestAnimationFrame(fn) { const id = seq++; rafs.set(id, fn); return id; },
    cancelAnimationFrame(id) { rafs.delete(id); },
    _listeners: new Map(),
    addEventListener(ev, fn) { if (!this._listeners.has(ev)) this._listeners.set(ev, new Set()); this._listeners.get(ev).add(fn); },
    removeEventListener(ev, fn) { this._listeners.get(ev)?.delete(fn); },
    dispatch(ev, payload = {}) { for (const fn of this._listeners.get(ev) || []) fn(payload); },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  };
  const fakeWorker = {
    mountManagedGlow: () => ({ mode: 'worker-webgl2', resize() {}, draw() {}, clear() {}, setPaused() {}, releaseBackingStore() {}, getBufferSize: () => ({ width: 800, height: 500 }), dispose() {} }),
    mountManagedField: () => ({ mode: 'worker-webgl2', resize() {}, draw() {}, invalidate() {}, busy: () => false, needsDraw: () => true, releaseBackingStore() {}, getBufferSize: () => ({ width: 1280, height: 800 }), dispose() {} }),
  };
  const bg = bgHostMod.mountOrcaBgHost({ document: vDoc, window: vWin, rippleCore, rippleWorker: fakeWorker, theme: 'obsidian-dark', perfMode: 'balanced', allowWorker: true });
  try {
    const stepAt = (targetMs) => {
      vNow = targetMs;
      for (const [id, t] of [...timers.entries()]) {
        if (t.due <= vNow) { timers.delete(id); t.fn(); }
      }
      const batch = [...rafs.entries()];
      rafs.clear();
      for (const [, fn] of batch) fn(vNow);
    };
    // Initial frame + settle past 1400ms intro into 50ms calm idle
    stepAt(1016);
    stepAt(2600);
    // Feed 3 early-arriving VSync ticks (42ms, 46ms, 49ms — 1-8ms early for CALM_IDLE_GAP_MS=50)
    for (const delta of [42, 46, 49]) {
      const beforeDraws = bg.getStats().drawCalls;
      const beforeRafs = bg.getStats().rafCalls;
      stepAt(vNow + delta);
      assert.equal(bg.getStats().drawCalls, beforeDraws + 1, `Calm VSync arriving ${50 - delta}ms early (delta=${delta}ms) must draw immediately with 0 rejection`);
      assert.equal(bg.getStats().rafCalls, beforeRafs + 1, 'Early calm VSync must take exactly 1 rAF per draw (zero rejected double-wait rAF)');
    }
    // Activate typing yield (TYPING_YIELD_GAP_MS=60) and feed early VSync ticks (52ms, 56ms, 59ms)
    vDoc.dispatch('keydown');
    for (const delta of [52, 56, 59]) {
      vDoc.dispatch('keydown');
      const beforeDraws = bg.getStats().drawCalls;
      stepAt(vNow + delta);
      assert.equal(bg.getStats().drawCalls, beforeDraws + 1, `Typing VSync arriving ${60 - delta}ms early (delta=${delta}ms) must draw immediately with 0 double-wait`);
    }
    // Deterministic Phase 4C P1-3 proof (exact 125Hz / 8.0ms pointermove during active scroll with 100% starved rAF):
    // Before P1-3 fix this starved to 0 draws over 800ms; after fix it must sustain continuous timer-pumped draws!
    const pre125Draws = bg.getStats().drawCalls;
    for (let i = 0; i < 100; i += 1) {
      vNow += 8;
      if (i % 10 === 0) vWin.dispatch('wheel', { deltaY: 120 });
      vWin.dispatch('pointermove', { clientX: 200 + ((i * 19) % 700), clientY: 150 + ((i * 13) % 400), target: null });
      for (const [id, t] of [...timers.entries()]) {
        if (t.due <= vNow) { timers.delete(id); t.fn(); }
      }
    }
    const post125Draws = bg.getStats().drawCalls - pre125Draws;
    assert.ok(post125Draws >= 16, `Exact 125Hz (8ms) pointermove + active scroll with starved rAF must sustain >=16 draws in 800ms (zero starvation), got ${post125Draws}`);
  } finally {
    bg.dispose();
  }
});

test('Gate 41.2: Zero boxy assistant chat shell in orca-glass.css, zero :has() on chat messages, redlines & 5/5 frozen SHA-256', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-glass.css'), 'utf8');

  assert.equal(/\[data-native-chat-message-id\]:not\(:has\(/i.test(css), false, 'Must remove heavy :not(:has(.bg-chat-user-surface)) slab rule');
  assert.ok(/\[data-native-chat-message-id\][^{]*\{[^}]*background-color:\s*transparent\s*!important/is.test(css),
    'Assistant message wrapper [data-native-chat-message-id] must remain transparent edge-to-edge');
  assert.equal(/--op-assistant-card:\s*rgba\(/i.test(css), false, '--op-assistant-card must never reintroduce an opaque rectangular slab');
  assert.equal(/backdrop-filter/i.test(css), false, 'ZERO backdrop-filter allowed');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* allowed');
  assert.equal(/--(?:floating-border|menu-border|menu-separator)-default\b/i.test(css), false, 'ZERO --*-default host overrides allowed');
  assert.ok(css.includes(':not(.plugin-security-chrome)'), 'Must preserve .plugin-security-chrome insulation');

  const frozen = {
    'vendor/ripple-core.js': '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2',
    'src/runtime/ripple-worker.js': '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39',
    'vendor/dual-mascot-rig.js': 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C',
    'vendor/pi-hummingbird-rig.js': 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8',
    'vendor/faithful-32px-originals.js': 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB',
  };
  for (const [rel, expected] of Object.entries(frozen)) {
    assert.equal(sha256File(path.join(ROOT, rel)), expected, `Frozen file modified: ${rel}`);
  }
});

test('Gate 41.3: Real headless Blink continuous interaction (code & lotus-pond), zero-reflow typing, & seamless transparent chat shell across all 4 themes', async (t) => {
  const browser = findBrowserBinary();
  if (!browser) {
    t.skip('No local Edge/Chrome binary available');
    return;
  }

  const fixtureHtml = `<!doctype html>
<html lang="zh-CN" class="dark">
<head><meta charset="utf-8" /><title>Item 41 Blink Gate</title></head>
<body style="margin:0;overflow:hidden;">
  <div id="root" style="display:flex;width:100vw;height:100vh;">
    <div data-app-left-column="1" style="width:220px;height:100%;">
      <div data-worktree-sidebar-container="1"><div data-worktree-sidebar="1">Sidebar</div></div>
    </div>
    <div data-workspace-shell-content="1" style="flex:1;display:flex;flex-direction:column;">
      <div data-tab-group-strip-id="g1" style="height:36px;display:flex;">
        <button role="tab" aria-selected="true" data-testid="sortable-tab" data-tab-id="t1" data-active="true">Chat</button>
      </div>
      <div data-tab-group-body-id="g1" style="flex:1;display:flex;flex-direction:column;overflow:hidden;">
        <div data-terminal-chat-pane="1" style="flex:1;display:flex;flex-direction:column;overflow:hidden;">
          <div data-native-chat-root="true" class="native-chat-pane-shell bg-chat-canvas" style="flex:1;display:flex;flex-direction:column;overflow:hidden;">
            <div data-native-chat-scroll="1" style="flex:1;overflow-y:auto;padding:24px 64px;">
              <div id="msg-user" data-native-chat-message-id="m-u1" style="margin-bottom:16px;">
                <div id="user-bubble" class="bg-chat-user-surface" style="padding:10px 14px;">User prompt message</div>
              </div>
              <div id="msg-assistant" data-native-chat-message-id="m-a1" style="margin-bottom:16px;">
                <p>Assistant prose over flowing optical water with <code id="inline-code">0.2 ms</code> inline code.</p>
                <pre id="code-block" data-native-chat-code-block="1" class="bg-chat-code-surface" style="padding:10px;"><code>const flow = true;</code></pre>
              </div>
            </div>
            <div data-native-chat-dock="1" class="bg-chat-pane" style="padding:12px 64px 36px;">
              <div id="composer-surface" data-composer-field="1" class="bg-chat-composer-surface" style="padding:10px 14px;">
                <div id="composer-ed" data-native-chat-prompt-editor="1" contenteditable="true" style="min-height:44px;outline:none;"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div id="sec-chrome" class="plugin-security-chrome" style="position:fixed;right:12px;top:12px;background:rgb(30,30,36);color:rgb(255,255,255);">Security</div>
    <footer data-orca-status-bar="1" style="position:fixed;left:0;right:0;bottom:0;height:24px;display:flex;justify-content:flex-end;align-items:center;z-index:20;">
      <div data-usage-area="1">Usage</div><div>0</div>
    </footer>
  </div>
</body>
</html>`;

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fixtureHtml);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const httpPort = server.address().port;

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-item41-blink-'));
  const cdpPort = await getFreeTcpPort();
  const proc = spawn(browser, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=960,600',
    '--disable-gpu-sandbox',
    '--disable-crash-reporter',
    '--disable-component-update',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--mute-audio',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ], { stdio: 'ignore' });

  let cdp = null;
  const consoleErrors = [];
  const pageErrors = [];
  try {
    let wsUrl = null;
    const readyDeadline = Date.now() + 25000;
    while (Date.now() < readyDeadline) {
      if (proc.exitCode !== null) break;
      try {
        const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`, { signal: AbortSignal.timeout(1500) })).json();
        const page = list.find((item) => item.type === 'page' && item.webSocketDebuggerUrl);
        if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
      } catch {}
      await sleep(120);
    }
    assert.ok(wsUrl, 'Headless browser CDP endpoint must become ready');

    cdp = await orcaCdp.CdpSession.connect(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    cdp.on('Runtime.consoleAPICalled', (ev) => {
      if (ev.type === 'error') consoleErrors.push((ev.args || []).map((a) => a.value ?? a.description ?? '').join(' '));
    });
    cdp.on('Runtime.exceptionThrown', (ev) => {
      pageErrors.push(ev.exceptionDetails?.text || 'Uncaught exception');
    });

    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/` });
    await sleep(250);

    // Instrument MutationObserver, getBoundingClientRect & querySelectorAll BEFORE bundle boot
    await cdp.send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        window.__p41 = { moCalls: 0, moTotalMs: 0, rectCalls: 0, qsaCalls: 0 };
        const OrigMO = window.MutationObserver;
        window.MutationObserver = function(cb) {
          return new OrigMO(function(records, obs) {
            const t0 = performance.now();
            try { return cb.call(this, records, obs); }
            finally { window.__p41.moCalls += 1; window.__p41.moTotalMs += (performance.now() - t0); }
          });
        };
        window.MutationObserver.prototype = OrigMO.prototype;
        const origRect = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function() { window.__p41.rectCalls += 1; return origRect.apply(this, arguments); };
        const origQsa = Document.prototype.querySelectorAll;
        Document.prototype.querySelectorAll = function() { window.__p41.qsaCalls += 1; return origQsa.apply(this, arguments); };
        return true;
      })()`,
    }, 10000);

    const bundle = bundleMod.buildCompanionBundle(
      { enabled: true, theme: 'obsidian-dark', bgStyle: 'code', showMascots: false, perfMode: 'balanced' },
      { rootDir: ROOT, noCache: true }
    );
    const inj = await cdp.send('Runtime.evaluate', { expression: bundle.source, returnByValue: true }, 15000);
    assert.equal(inj.exceptionDetails, undefined, inj.exceptionDetails?.text);
    await sleep(300);

    const evalRes = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const comp = window.__orcaPrismCompanion;
        const bgHost = comp.bgHost;
        const ed = document.getElementById('composer-ed');

        async function runBgModeCheck(bgStyle) {
          comp.applyConfig({ bgStyle, theme: 'obsidian-dark', perfMode: 'balanced' });
          if (bgStyle === 'code') {
            // Wait for one-time async OffscreenCanvas worker upgrade probe to settle before measuring steady-state cadence
            const settleEnd = performance.now() + 2600;
            while (performance.now() < settleEnd) {
              const st = bgHost.getStats();
              if (st.fieldMode === 'worker-webgl2' || st.workerUpgradeCount > 0) break;
              await wait(60);
            }
          } else if (bgStyle === 'lotus-pond') {
            // Wait for autonomous OffscreenCanvas WebGL2 Worker cold shader link to emit its first frames
            const baseDraws = bgHost.getStats().drawCalls;
            const settleEnd = performance.now() + 10000;
            while (performance.now() < settleEnd) {
              if (bgHost.getStats().drawCalls >= baseDraws + 2) break;
              await wait(60);
            }
          }
          await wait(240);
          ed.textContent = '';
          ed.style.minHeight = '44px';
          ed.focus();
          await wait(120);

          window.__p41.moCalls = 0;
          window.__p41.moTotalMs = 0;
          window.__p41.rectCalls = 0;
          window.__p41.qsaCalls = 0;

          let longTasks = 0;
          let po = null;
          try {
            po = new PerformanceObserver((l) => { longTasks += l.getEntries().length; });
            po.observe({ entryTypes: ['longtask'] });
          } catch {}

          const stStart = bgHost.getStats();
          const drawTs = [];
          const rawRafGaps = [];
          let prevD = stStart.drawCalls;
          let prevRafTs = 0;
          let sampling = true;
          const sampleRaf = (ts) => {
            if (!sampling) return;
            const nowTs = typeof ts === 'number' ? ts : performance.now();
            if (prevRafTs > 0) {
              rawRafGaps.push(nowTs - prevRafTs);
            }
            prevRafTs = nowTs;
            const d = bgHost.getStats().drawCalls;
            if (d > prevD) {
              drawTs.push(nowTs);
              prevD = d;
            }
            requestAnimationFrame(sampleRaf);
          };
          requestAnimationFrame(sampleRaf);

          // 1) Continuous rapid typing + IME + composer newline growth (~1.2s)
          const txt = '连续中英文快速输入测试 fast typing\\n第二行\\n第三行 12345';
          for (let i = 0; i < 40; i += 1) {
            const ch = txt[i % txt.length];
            if (i % 10 === 2) {
              document.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: 'cs' }));
              document.dispatchEvent(new CompositionEvent('compositionupdate', { bubbles: true, data: '测试' }));
            }
            ed.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true }));
            const sp = document.createElement('span');
            sp.textContent = ch;
            ed.appendChild(sp);
            if (ch === '\\n') ed.style.minHeight = (44 + i) + 'px';
            ed.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch }));
            if (i % 10 === 4) document.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '测试' }));
            await wait(28);
          }
          const typingMetrics = {
            draws: bgHost.getStats().drawCalls - stStart.drawCalls,
            sleeping: bgHost.getStats().sleeping,
            rectCalls: window.__p41.rectCalls,
            qsaCalls: window.__p41.qsaCalls,
            moTotalMs: +window.__p41.moTotalMs.toFixed(2),
            longTasks,
          };

          // 2) Wheel scroll + click interaction
          const dScroll0 = bgHost.getStats().drawCalls;
          for (let i = 0; i < 6; i += 1) {
            window.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
            await wait(55);
          }
          const scrollDraws = bgHost.getStats().drawCalls - dScroll0;

          // 3) Open Quick Popover (direct-child role="dialog" on body -> verify modalOpen telemetry syncs AND sleeping stays false!)
          const trig = document.getElementById('orca-prism-statusbar-trigger');
          trig.click();
          await wait(160);
          const dPop0 = bgHost.getStats().drawCalls;
          await wait(320);
          const popSt = bgHost.getStats();
          const popoverDraws = popSt.drawCalls - dPop0;
          const popoverSleeping = popSt.sleeping;
          const popoverModalOpen = popSt.modalOpen;
          trig.click();
          await wait(160);
          const popoverClosedModalOpen = bgHost.getStats().modalOpen;

          // 4) Open data-modal-overlay-open modal
          document.body.setAttribute('data-modal-overlay-open', '1');
          await wait(60);
          const dMod0 = bgHost.getStats().drawCalls;
          await wait(320);
          const modSt = bgHost.getStats();
          const modalDraws = modSt.drawCalls - dMod0;
          const modalSleeping = modSt.sleeping;
          document.body.removeAttribute('data-modal-overlay-open');

          // 5) Foreground window blur while document.hidden === false
          window.dispatchEvent(new Event('blur'));
          await wait(60);
          const dBlur0 = bgHost.getStats().drawCalls;
          await wait(320);
          const blurSt = bgHost.getStats();
          const blurDraws = blurSt.drawCalls - dBlur0;
          const blurSleeping = blurSt.sleeping;
          window.dispatchEvent(new Event('focus'));

          sampling = false;
          try { po?.disconnect(); } catch {}

          const gaps = [];
          for (let i = 1; i < drawTs.length; i += 1) {
            gaps.push(drawTs[i] - drawTs[i - 1]);
          }
          gaps.sort((a, b) => a - b);
          rawRafGaps.sort((a, b) => a - b);
          const p95DrawGapMs = gaps.length ? gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * 0.95))] : 0;
          const maxDrawGapMs = gaps.length ? gaps[gaps.length - 1] : 0;
          const rawP95RafGapMs = rawRafGaps.length ? rawRafGaps[Math.min(rawRafGaps.length - 1, Math.floor(rawRafGaps.length * 0.95))] : 0;
          const rawMaxRafGapMs = rawRafGaps.length ? rawRafGaps[rawRafGaps.length - 1] : 0;
          const stEnd = bgHost.getStats();

          return {
            bgStyle,
            typingMetrics,
            scrollDraws,
            popoverDraws,
            popoverSleeping,
            popoverModalOpen,
            popoverClosedModalOpen,
            modalDraws,
            modalSleeping,
            blurDraws,
            blurSleeping,
            sleepTransitionsDelta: stEnd.sleepTransitions - stStart.sleepTransitions,
            drawCallsDelta: stEnd.drawCalls - stStart.drawCalls,
            rafCallsDelta: stEnd.rafCalls - stStart.rafCalls,
            p95DrawGapMs: +p95DrawGapMs.toFixed(1),
            maxDrawGapMs: +maxDrawGapMs.toFixed(1),
            rawP95RafGapMs: +rawP95RafGapMs.toFixed(1),
            rawMaxRafGapMs: +rawMaxRafGapMs.toFixed(1),
            petalCount: stEnd.lotusStats ? stEnd.lotusStats.petalCount : 0,
          };
        }

        const codeRes = await runBgModeCheck('code');
        const lotusRes = await runBgModeCheck('lotus-pond');

        // Verify seamless transparent assistant shell across all 4 themes (both lotus-pond & code)
        const shellChecks = {};
        for (const bgStyle of ['lotus-pond', 'code']) {
          for (const theme of ['obsidian-dark', 'warm-dark', 'crystal-light', 'alabaster-light']) {
            comp.applyConfig({ bgStyle, theme });
            await wait(30);
            const msgCs = getComputedStyle(document.getElementById('msg-assistant'));
            const userCs = getComputedStyle(document.getElementById('user-bubble'));
            const codeCs = getComputedStyle(document.getElementById('code-block'));
            const compCs = getComputedStyle(document.getElementById('composer-surface'));
            const secCs = getComputedStyle(document.getElementById('sec-chrome'));
            shellChecks[bgStyle + ':' + theme] = {
              assistantBg: msgCs.backgroundColor,
              userBg: userCs.backgroundColor,
              userRadius: parseFloat(userCs.borderRadius) || 0,
              codeBg: codeCs.backgroundColor,
              codeRadius: parseFloat(codeCs.borderRadius) || 0,
              composerBg: compCs.backgroundColor,
              composerRadius: parseFloat(compCs.borderRadius) || 0,
              secBg: secCs.backgroundColor,
            };
          }
        }

        // Verify reduceVisualEffects still enters 0-rAF & 0-draw static sleep (P1-1 non-regression, including autonomous Worker)
        const preRveDraws = bgHost.getStats().drawCalls;
        comp.applyConfig({ bgStyle: 'lotus-pond', theme: 'obsidian-dark' });
        const rveReadyEnd = performance.now() + 3000;
        while (performance.now() < rveReadyEnd) {
          if (bgHost.getStats().drawCalls > preRveDraws) break;
          await wait(30);
        }
        bgHost.updateConfig({ reduceVisualEffects: true });
        await wait(160);
        const rveRaf0 = bgHost.getStats().rafCalls;
        const rveDraw0 = bgHost.getStats().drawCalls;
        await wait(300);
        const rveStEnd = bgHost.getStats();
        const rveSleepOk = rveStEnd.sleeping === true && rveStEnd.rafCalls === rveRaf0 && rveStEnd.drawCalls === rveDraw0;
        bgHost.updateConfig({ reduceVisualEffects: false });

        comp.dispose();
        const remainingManaged = document.querySelectorAll('[data-orca-prism-managed], #orca-prism-glass, #orca-prism-ui-style').length;
        return { codeRes, lotusRes, shellChecks, rveSleepOk, remainingManaged };
      })()`,
    }, 45000);

    assert.equal(evalRes.exceptionDetails, undefined, evalRes.exceptionDetails?.text);
    const { codeRes, lotusRes, shellChecks, rveSleepOk, remainingManaged } = evalRes.result.value;

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`);

    for (const res of [codeRes, lotusRes]) {
      assert.equal(res.sleepTransitionsDelta, 0, `${res.bgStyle}: 0 sleep transitions allowed across all foreground interactions`);
      assert.equal(res.typingMetrics.sleeping, false, `${res.bgStyle}: must never sleep during typing`);
      assert.ok(res.typingMetrics.draws >= 10, `${res.bgStyle}: must keep animating smoothly during typing, got ${res.typingMetrics.draws} draws`);
      assert.equal(res.typingMetrics.rectCalls, 0, `${res.bgStyle}: 0 getBoundingClientRect reflows allowed during typing, got ${res.typingMetrics.rectCalls}`);
      assert.equal(res.typingMetrics.qsaCalls, 0, `${res.bgStyle}: 0 full-DOM querySelectorAll scans allowed during typing, got ${res.typingMetrics.qsaCalls}`);
      assert.ok(res.typingMetrics.moTotalMs < 15, `${res.bgStyle}: MutationObserver callback total time must stay <15ms, got ${res.typingMetrics.moTotalMs}ms`);
      assert.equal(res.typingMetrics.longTasks, 0, `${res.bgStyle}: 0 main-thread long tasks during typing`);
      assert.ok(res.scrollDraws >= 3, `${res.bgStyle}: must keep flowing during scroll, got ${res.scrollDraws}`);
      assert.equal(res.popoverSleeping, false, `${res.bgStyle}: opening Quick Popover must never pause bg`);
      assert.equal(res.popoverModalOpen, true, `${res.bgStyle}: Quick Popover open must sync modalOpen telemetry to true`);
      assert.equal(res.popoverClosedModalOpen, false, `${res.bgStyle}: Quick Popover close must sync modalOpen telemetry back to false`);
      assert.ok(res.popoverDraws >= 3, `${res.bgStyle}: must keep flowing while Quick Popover is open, got ${res.popoverDraws}`);
      assert.equal(res.modalSleeping, false, `${res.bgStyle}: opening modal overlay must never pause bg`);
      assert.ok(res.modalDraws >= 3, `${res.bgStyle}: must keep flowing while modal overlay is open, got ${res.modalDraws}`);
      assert.equal(res.blurSleeping, false, `${res.bgStyle}: foreground blur while visible must never pause bg`);
      assert.ok(res.blurDraws >= 3, `${res.bgStyle}: must keep flowing while blurred-but-visible, got ${res.blurDraws}`);
      const rafToDrawRatio = res.drawCallsDelta > 0 ? res.rafCallsDelta / res.drawCallsDelta : 99;
      const maxRafRatio = 2.0;
      assert.ok(
        rafToDrawRatio <= maxRafRatio,
        `${res.bgStyle}: rafCalls/drawCalls ratio must stay <=${maxRafRatio} (proves zero VSync rejection double-wait loop), got ${rafToDrawRatio.toFixed(2)} (${res.rafCallsDelta}/${res.drawCallsDelta})`
      );
      const allowedP95Gap = Math.min(200, Math.max(105, res.rawP95RafGapMs + 85));
      assert.ok(
        res.p95DrawGapMs < allowedP95Gap,
        `${res.bgStyle}: P95 inter-draw gap must stay <${allowedP95Gap.toFixed(0)}ms (rawP95Raf=${res.rawP95RafGapMs}ms), got ${res.p95DrawGapMs}ms`
      );
      const allowedMaxGap = Math.min(320, Math.max(150, res.rawMaxRafGapMs + 95));
      assert.ok(
        res.maxDrawGapMs < allowedMaxGap,
        `${res.bgStyle}: max inter-draw gap must stay <${allowedMaxGap.toFixed(0)}ms (rawMaxRaf=${res.rawMaxRafGapMs}ms), got ${res.maxDrawGapMs}ms`
      );
      assert.equal(res.petalCount, 0, `${res.bgStyle}: petalCount must always be 0`);
    }

    for (const [k, s] of Object.entries(shellChecks)) {
      assert.equal(s.assistantBg, 'rgba(0, 0, 0, 0)', `${k}: assistant message must have seamless transparent background (no boxy shell), got ${s.assistantBg}`);
      assert.notEqual(s.userBg, 'rgba(0, 0, 0, 0)', `${k}: user bubble must keep distinct translucent glass fill`);
      assert.ok(s.userRadius >= 12, `${k}: user bubble must keep crisp rounded corners`);
      assert.notEqual(s.codeBg, 'rgba(0, 0, 0, 0)', `${k}: code block must keep distinct readable surface`);
      assert.ok(s.codeRadius >= 10, `${k}: code block must keep rounded corners`);
      assert.notEqual(s.composerBg, 'rgba(0, 0, 0, 0)', `${k}: composer must keep crisp floating glass surface`);
      assert.ok(s.composerRadius >= 12, `${k}: composer must keep rounded corners`);
      assert.equal(s.secBg, 'rgb(30, 30, 36)', `${k}: .plugin-security-chrome must remain 100% insulated`);
    }

    assert.equal(rveSleepOk, true, 'Explicit reduceVisualEffects=true must still enter 0-rAF static sleep');
    assert.equal(remainingManaged, 0, '0 managed DOM/style leaks after dispose()');
  } finally {
    try { await cdp?.send?.('Browser.close', {}, 2000); } catch {}
    try { cdp?.close(); } catch {}
    const exited = new Promise((resolve) => {
      if (proc.exitCode !== null || proc.killed) { resolve(); return; }
      proc.once('exit', resolve);
      setTimeout(resolve, 1500);
    });
    if (process.platform === 'win32' && proc.pid) {
      try {
        execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 5000 });
      } catch {}
    }
    try { proc.kill(); } catch {}
    try { server.close(); } catch {}
    await exited;
    await sleep(200);
    await removeDirWithRetry(profileDir, 25, 240);
  }
});

async function connectTestRawCdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('Raw CDP WebSocket connection failed'));
  });
  let seq = 1;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data || '{}'));
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      clearTimeout(p.tm);
      if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else p.resolve(msg.result || {});
    }
  };
  return {
    send(method, params = {}, timeoutMs = 20000) {
      const id = seq++;
      return new Promise((resolve, reject) => {
        const tm = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`Raw CDP timeout: ${method}`));
        }, timeoutMs);
        pending.set(id, { resolve, reject, tm });
        ws.send(JSON.stringify({ id, method, params }));
      });
    },
    close() {
      try { ws.close(); } catch {}
    },
  };
}

test('Gate 41.4: Real native long-chat scroll + virtual-list DOM churn + pixel-level background margin continuity (lotus-pond & code)', async (t) => {
  const browser = findBrowserBinary();
  if (!browser) {
    t.skip('No local Edge/Chrome binary available');
    return;
  }

  const longMsgs = Array.from({ length: 220 }, (_, i) => `
    <div data-native-chat-message-id="lm-${i}" style="padding:14px 0;">
      <p style="margin:0 0 8px;">Long chat message #${i} with <code>token_${i}</code> and <strong>rich prose</strong>.</p>
      <pre data-native-chat-code-block="1" class="bg-chat-code-surface" style="padding:10px;margin:0;"><code>const sample_${i} = ${i} * 13;</code></pre>
    </div>
  `).join('');

  const scrollFixtureHtml = `<!doctype html>
<html lang="zh-CN" class="native-shell dark">
<head><meta charset="utf-8" /><title>Item 41 Native Scroll Continuity Gate</title></head>
<body style="margin:0;overflow:hidden;font-family:Segoe UI,sans-serif;color:#f2f2f5;">
  <div id="root" style="display:flex;width:100vw;height:100vh;position:relative;z-index:1;">
    <div data-app-left-column="1" style="width:200px;height:100%;flex-shrink:0;">Sidebar</div>
    <div data-workspace-shell-content="1" style="flex:1;min-width:0;display:flex;flex-direction:column;">
      <div data-tab-group-strip-id="g1" style="height:36px;">Tab</div>
      <div data-tab-group-body-id="g1" style="flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;">
        <div data-terminal-chat-pane="1" style="flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;">
          <div data-native-chat-root="true" class="native-chat-pane-shell bg-chat-canvas" style="flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;position:relative;">
            <div id="chat-scroller" role="region" data-native-chat-scroll="true" style="flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:16px 24px;">
              <div id="chat-col" style="max-width:600px;margin:0 auto;">${longMsgs}</div>
            </div>
            <div data-native-chat-dock="1" class="bg-chat-pane" style="padding:10px 24px 28px;flex-shrink:0;">
              <div style="max-width:600px;margin:0 auto;">
                <div data-composer-field="1" class="bg-chat-composer-surface" style="padding:10px 14px;">
                  <div data-native-chat-prompt-editor="1" contenteditable="true" style="min-height:36px;"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <footer data-orca-status-bar="1" style="position:fixed;left:0;right:0;bottom:0;height:24px;z-index:20;">
      <div data-usage-area="1">Usage</div>
    </footer>
  </div>
</body>
</html>`;

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(scrollFixtureHtml);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const httpPort = server.address().port;

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-item41-scroll-'));
  const cdpPort = await getFreeTcpPort();
  const proc = spawn(browser, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1280,760',
    '--disable-gpu-sandbox',
    '--disable-crash-reporter',
    '--disable-component-update',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--mute-audio',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ], { stdio: 'ignore' });

  let cdp = null;
  try {
    let wsUrl = null;
    const readyDeadline = Date.now() + 25000;
    while (Date.now() < readyDeadline) {
      if (proc.exitCode !== null) break;
      try {
        const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`, { signal: AbortSignal.timeout(1500) })).json();
        const page = list.find((item) => item.type === 'page' && item.webSocketDebuggerUrl);
        if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
      } catch {}
      await sleep(120);
    }
    assert.ok(wsUrl, 'Headless browser CDP endpoint must become ready for Gate 41.4');

    cdp = await connectTestRawCdp(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/` });
    await sleep(300);

    const evalJson = async (expression, timeoutMs = 25000) => {
      const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, timeoutMs);
      assert.equal(r.exceptionDetails, undefined, r.exceptionDetails?.exception?.description || r.exceptionDetails?.text);
      return r.result?.value;
    };

    const sampleRightMarginFromPng = async (pngBase64) => evalJson(`(async (b64) => {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/png;base64,' + b64; });
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 96;
      const ctx = c.getContext('2d');
      ctx.drawImage(
        img,
        Math.round(img.width * 0.85),
        Math.round(img.height * 0.16),
        Math.round(img.width * 0.12),
        Math.round(img.height * 0.62),
        0, 0, 48, 96
      );
      const d = ctx.getImageData(0, 0, 48, 96).data;
      const out = [];
      for (let i = 0; i < d.length; i += 16) out.push(d[i], d[i + 1], d[i + 2]);
      return out;
    })(${JSON.stringify(pngBase64)})`);

    const meanAbsDiff = (a, b) => {
      let s = 0;
      const n = Math.min(a.length, b.length);
      for (let i = 0; i < n; i += 1) s += Math.abs(a[i] - b[i]);
      return +(s / Math.max(1, n)).toFixed(3);
    };

    // Simulate realistic virtual-list DOM churn + React scroll work on real native scroll events
    await evalJson(`(() => {
      const sc = document.getElementById('chat-scroller');
      const col = document.getElementById('chat-col');
      window.__s41 = { scrollEvents: 0, churnOps: 0, churnEnabled: false };
      sc.addEventListener('scroll', () => {
        window.__s41.scrollEvents += 1;
        if (!window.__s41.churnEnabled) return;
        const end = performance.now() + 18;
        const badge = document.createElement('span');
        badge.className = 'virt-churn';
        badge.textContent = String(window.__s41.scrollEvents);
        col.firstElementChild?.appendChild(badge);
        if (col.firstElementChild && col.firstElementChild.querySelectorAll('.virt-churn').length > 4) {
          col.firstElementChild.querySelector('.virt-churn')?.remove();
        }
        window.__s41.churnOps += 1;
        while (performance.now() < end) {}
      }, { passive: true });
      return true;
    })()`);

    const runNativeScrollContinuity = async (bgStyle) => {
      const b = bundleMod.buildCompanionBundle(
        { enabled: true, theme: 'obsidian-dark', bgStyle, showMascots: false, perfMode: 'balanced' },
        { rootDir: ROOT, noCache: true }
      );
      await evalJson(b.source, 25000);
      await evalJson(`(async () => {
        const end = performance.now() + ${bgStyle === 'lotus-pond' ? 11000 : 3200};
        while (performance.now() < end) {
          const st = window.__orcaPrismCompanion.bgHost.getStats();
          if (${bgStyle === 'lotus-pond' ? 'st.drawCalls >= 2' : '(st.fieldMode === "worker-webgl2" || st.workerUpgradeCount > 0)'}) break;
          await new Promise(r => setTimeout(r, 60));
        }
      })()`, 15000);
      await sleep(300);

      // 1) Pure draw-cadence pass under real native Input.synthesizeScrollGesture + virtual-list churn (no screenshot overhead)
      await evalJson(`(() => {
        const sc = document.getElementById('chat-scroller');
        sc.scrollTop = sc.scrollHeight - sc.clientHeight;
        window.__s41.scrollEvents = 0;
        window.__s41.churnOps = 0;
        window.__s41.churnEnabled = true;
        const h = window.__orcaPrismCompanion.bgHost;
        const t0 = performance.now();
        window.__s41m = { t0, sc0: sc.scrollTop, d0: h.getStats().drawCalls, sleep0: h.getStats().sleepTransitions, drawTs: [], active: true };
        let prevD = window.__s41m.d0;
        const poll = () => {
          if (!window.__s41m.active) return;
          const d = h.getStats().drawCalls;
          if (d > prevD) { window.__s41m.drawTs.push(performance.now() - t0); prevD = d; }
          setTimeout(poll, 14);
        };
        setTimeout(poll, 14);
      })()`);

      await cdp.send('Input.synthesizeScrollGesture', {
        x: 640, y: 380, yDistance: 3600, xDistance: 0, speed: 2000, gestureSourceType: 'mouse', repeatCount: 1,
      }, 15000);

      const cadence = await evalJson(`(() => {
        window.__s41m.active = false;
        const sc = document.getElementById('chat-scroller');
        const h = window.__orcaPrismCompanion.bgHost;
        const st = h.getStats();
        const rootEl = document.getElementById('orca-prism-bg-root');
        const gaps = [];
        for (let i = 1; i < window.__s41m.drawTs.length; i += 1) {
          gaps.push(window.__s41m.drawTs[i] - window.__s41m.drawTs[i - 1]);
        }
        gaps.sort((a, b) => a - b);
        const buckets = [0, 0, 0];
        for (const t of window.__s41m.drawTs) {
          if (t < 1500) buckets[Math.floor(t / 500)] += 1;
        }
        return {
          bgStyle: st.bgStyle,
          lotusMode: st.lotusMode,
          lotusWorkerMode: st.lotusWorkerMode,
          fieldMode: st.fieldMode,
          petalCount: st.lotusStats ? st.lotusStats.petalCount : 0,
          sleeping: st.sleeping,
          sleepTransitionsDelta: st.sleepTransitions - window.__s41m.sleep0,
          scrollDelta: Math.round(sc.scrollTop - window.__s41m.sc0),
          scrollEvents: window.__s41.scrollEvents,
          churnOps: window.__s41.churnOps,
          draws: st.drawCalls - window.__s41m.d0,
          buckets500ms: buckets,
          p95DrawGapMs: gaps.length ? +gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * 0.95))].toFixed(1) : 0,
          maxDrawGapMs: gaps.length ? +gaps[gaps.length - 1].toFixed(1) : 0,
          bgHostTransform: rootEl ? getComputedStyle(rootEl).transform : 'none',
          scrollerWillChange: getComputedStyle(sc).willChange,
        };
      })()`);

      // 2) Pixel-level background margin continuity proof during live native scrolling
      await evalJson(`(() => {
        const sc = document.getElementById('chat-scroller');
        sc.scrollTop = sc.scrollHeight - sc.clientHeight;
      })()`);
      const pixelGesture = cdp.send('Input.synthesizeScrollGesture', {
        x: 640, y: 380, yDistance: 3600, xDistance: 0, speed: 1600, gestureSourceType: 'mouse', repeatCount: 1,
      }, 15000);
      const marginSamples = [];
      for (let k = 0; k < 5; k += 1) {
        await sleep(240);
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png' }, 10000);
        marginSamples.push(await sampleRightMarginFromPng(shot.data));
      }
      await pixelGesture;
      const marginPixelDiffs = [];
      for (let i = 1; i < marginSamples.length; i += 1) {
        marginPixelDiffs.push(meanAbsDiff(marginSamples[i - 1], marginSamples[i]));
      }
      return { ...cadence, marginPixelDiffs };
    };

    const lotusScroll = await runNativeScrollContinuity('lotus-pond');

    // Phase 4C P2-1 regression: wheelFreezeEnabled=true in autonomous Lotus Worker must briefly pause and auto-resume (never stuck 0 FPS)
    const wheelFreezeRecovery = await evalJson(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const h = window.__orcaPrismCompanion.bgHost;
      h.updateConfig({ wheelFreezeEnabled: true });
      await wait(60);
      const st0 = h.getStats();
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
      const stFrozen = h.getStats();
      await wait(180);
      const dAfterUnfreeze0 = h.getStats().drawCalls;
      await wait(480);
      const stEnd = h.getStats();
      h.updateConfig({ wheelFreezeEnabled: false });
      return {
        lotusWorkerMode: Boolean(stEnd.lotusWorkerMode),
        wheelFreezeDelta: stEnd.wheelFreezeCount - st0.wheelFreezeCount,
        frozenImmediately: stFrozen.wheelFrozen,
        frozenAfterRecovery: stEnd.wheelFrozen,
        sleepingAfterRecovery: stEnd.sleeping,
        recoveryDraws: stEnd.drawCalls - dAfterUnfreeze0,
      };
    })()`, 10000);

    const codeScroll = await runNativeScrollContinuity('code');

    // Phase 4C P1-3 regression: active scrolling + continuous >83Hz (~125Hz) pointermove in code mode must NEVER starve to 0 FPS
    const scroll125HzRes = await evalJson(`(async () => {
      const h = window.__orcaPrismCompanion.bgHost;
      const sc = document.getElementById('chat-scroller');
      window.__s41.churnEnabled = false;
      const st0 = h.getStats();
      let step = 0;
      await new Promise((resolve) => {
        const t0 = performance.now();
        const iv = setInterval(() => {
          if (step % 8 === 0) {
            sc.scrollTop = Math.max(0, sc.scrollTop - 40);
            window.dispatchEvent(new WheelEvent('wheel', { deltaY: -40, bubbles: true }));
          }
          window.dispatchEvent(new PointerEvent('pointermove', {
            clientX: 280 + ((step * 17) % 620),
            clientY: 180 + ((step * 11) % 360),
            bubbles: true,
          }));
          step += 1;
          if (performance.now() - t0 >= 840) {
            clearInterval(iv);
            resolve();
          }
        }, 6);
      });
      const st1 = h.getStats();
      return {
        fieldMode: st1.fieldMode,
        steps: step,
        draws: st1.drawCalls - st0.drawCalls,
        sleeping: st1.sleeping,
        scrollYieldDelta: st1.scrollYieldCount - st0.scrollYieldCount,
      };
    })()`, 10000);

    // Dispose cleanly and assert zero DOM residue
    const remAfterDispose = await evalJson(`(() => {
      window.__orcaPrismCompanion?.dispose?.();
      return document.querySelectorAll('[data-orca-prism-managed], #orca-prism-glass, #orca-prism-ui-style').length;
    })()`);
    assert.equal(remAfterDispose, 0, '0 managed DOM/style leaks after Gate 41.4 dispose()');

    // Phase 4C P2-1 assertions
    assert.equal(wheelFreezeRecovery.lotusWorkerMode, true, 'P2-1 test must run in autonomous Lotus Worker mode');
    assert.ok(wheelFreezeRecovery.wheelFreezeDelta >= 1, 'wheelFreezeEnabled=true must record wheel freeze');
    assert.equal(wheelFreezeRecovery.frozenImmediately, true, 'wheelFreezeEnabled=true must freeze immediately during WHEEL_FREEZE_MS');
    assert.equal(wheelFreezeRecovery.frozenAfterRecovery, false, 'wheelFreezeEnabled=true must unfreeze after WHEEL_FREEZE_MS');
    assert.equal(wheelFreezeRecovery.sleepingAfterRecovery, false, 'Lotus Worker must not remain sleeping after wheel unfreeze');
    assert.ok(wheelFreezeRecovery.recoveryDraws >= 6, `Autonomous Lotus Worker must resume continuous draws after wheelFreezeEnabled unfreeze, got ${wheelFreezeRecovery.recoveryDraws}`);

    // Phase 4C P1-3 assertions
    assert.equal(scroll125HzRes.sleeping, false, 'code mode must not sleep during scroll + 125Hz pointermove');
    assert.ok(scroll125HzRes.steps >= 70, `P1-3 test must actually drive >83Hz pointermove cadence (>=70 moves in 840ms), got ${scroll125HzRes.steps}`);
    assert.ok(scroll125HzRes.draws >= 10, `code mode must sustain >=10 draws over ~840ms of scroll + 125Hz pointermove (zero starvation), got ${scroll125HzRes.draws} (${scroll125HzRes.steps} moves, mode=${scroll125HzRes.fieldMode})`);

    // GPU layer promotion checks
    assert.notEqual(lotusScroll.bgHostTransform, 'none', '#orca-prism-bg-root must be promoted to its own GPU compositor layer');
    assert.ok(lotusScroll.scrollerWillChange.includes('scroll-position'), '[data-native-chat-scroll] must have will-change: scroll-position');

    // Lotus Pond native scroll + OffscreenCanvas Worker + pixel diff checks
    assert.equal(lotusScroll.lotusWorkerMode, true, 'lotus-pond must run in autonomous OffscreenCanvas WebGL2 Worker');
    assert.equal(lotusScroll.petalCount, 0, 'lotus-pond petalCount must stay 0');
    assert.equal(lotusScroll.sleeping, false, 'lotus-pond must never sleep during native message scrolling');
    assert.equal(lotusScroll.sleepTransitionsDelta, 0, 'lotus-pond must have 0 sleep transitions during native scrolling');
    assert.ok(Math.abs(lotusScroll.scrollDelta) >= 1500, `lotus-pond must perform real native scroll, got delta=${lotusScroll.scrollDelta}`);
    assert.ok(lotusScroll.scrollEvents >= 10 && lotusScroll.churnOps >= 10, `lotus-pond must exercise real scroll+DOM churn, got events=${lotusScroll.scrollEvents}`);
    assert.ok(
      lotusScroll.buckets500ms.every((b) => b >= 4),
      `lotus-pond must keep continuous frames in every 500ms scroll bucket, got ${JSON.stringify(lotusScroll.buckets500ms)}`
    );
    assert.ok(lotusScroll.p95DrawGapMs < 160, `lotus-pond P95 draw gap during scroll must stay <160ms, got ${lotusScroll.p95DrawGapMs}ms`);
    assert.ok(
      lotusScroll.marginPixelDiffs.every((d) => d > 0.5),
      `lotus-pond pure background margin pixels must continuously animate on screen during scroll, got ${JSON.stringify(lotusScroll.marginPixelDiffs)}`
    );

    // Code mode native scroll + timer-pumped worker + pixel diff checks
    assert.equal(codeScroll.sleeping, false, 'code must never sleep during native message scrolling');
    assert.equal(codeScroll.sleepTransitionsDelta, 0, 'code must have 0 sleep transitions during native scrolling');
    assert.ok(Math.abs(codeScroll.scrollDelta) >= 1500, `code must perform real native scroll, got delta=${codeScroll.scrollDelta}`);
    assert.ok(codeScroll.scrollEvents >= 10 && codeScroll.churnOps >= 10, `code must exercise real scroll+DOM churn, got events=${codeScroll.scrollEvents}`);
    assert.ok(
      codeScroll.buckets500ms.every((b) => b >= 3),
      `code must keep continuous frames in every 500ms scroll bucket, got ${JSON.stringify(codeScroll.buckets500ms)}`
    );
    assert.ok(codeScroll.p95DrawGapMs < 180, `code P95 draw gap during scroll must stay <180ms, got ${codeScroll.p95DrawGapMs}ms`);
    assert.ok(
      codeScroll.marginPixelDiffs.every((d) => d > 0.1),
      `code pure background margin pixels must continuously animate on screen during scroll, got ${JSON.stringify(codeScroll.marginPixelDiffs)}`
    );
  } finally {
    try { await cdp?.send?.('Browser.close', {}, 2000); } catch {}
    try { cdp?.close(); } catch {}
    const exited = new Promise((resolve) => {
      if (proc.exitCode !== null || proc.killed) { resolve(); return; }
      proc.once('exit', resolve);
      setTimeout(resolve, 1500);
    });
    if (process.platform === 'win32' && proc.pid) {
      try {
        execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 5000 });
      } catch {}
    }
    try { proc.kill(); } catch {}
    try { server.close(); } catch {}
    await exited;
    await sleep(200);
    await removeDirWithRetry(profileDir, 25, 240);
  }
});
