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
    execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'ignore', windowsHide: true, timeout: 6000 });
  } catch {}
}

async function removeDirWithRetry(dirPath, maxAttempts = 15, delayMs = 200) {
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      if (!fs.existsSync(dirPath)) return true;
      fs.rmSync(dirPath, { recursive: true, force: true });
      if (!fs.existsSync(dirPath)) return true;
    } catch {}
    if (i === 2 || i === 7) killOrphanProfileTree(dirPath);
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
    addEventListener() {},
    removeEventListener() {},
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

        // Verify reduceVisualEffects still enters 0-rAF static sleep (P1-1 non-regression)
        comp.applyConfig({ bgStyle: 'lotus-pond', theme: 'obsidian-dark' });
        bgHost.updateConfig({ reduceVisualEffects: true });
        await wait(60);
        const rveRaf0 = bgHost.getStats().rafCalls;
        await wait(240);
        const rveSleepOk = bgHost.getStats().sleeping === true && bgHost.getStats().rafCalls === rveRaf0;
        bgHost.updateConfig({ reduceVisualEffects: false });

        comp.dispose();
        const remainingManaged = document.querySelectorAll('[data-orca-prism-managed], #orca-prism-glass, #orca-prism-ui-style').length;
        return { codeRes, lotusRes, shellChecks, rveSleepOk, remainingManaged };
      })()`,
    }, 30000);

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
    await sleep(150);
    await removeDirWithRetry(profileDir, 15, 200);
  }
});
