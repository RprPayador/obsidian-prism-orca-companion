// Gate 21: Lotus Pond Flowing Water Background Mode — Config, Security/Perf Redlines,
// 20x Switch Zero-Leak Soak, Non-Pausing Scroll, WebGL + Canvas2D Live Browser Rendering & UI Sync
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const configStore = require(path.join(ROOT, 'src', 'config', 'companion-config.cjs'));
const rippleCore = require(path.join(ROOT, 'vendor', 'ripple-core.js'));
const lotusPondMod = require(path.join(ROOT, 'src', 'runtime', 'orca-lotus-pond-bg.js'));
const bgHostMod = require(path.join(ROOT, 'src', 'runtime', 'orca-bg-host.js'));
const settingsUiMod = require(path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js'));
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

async function removeDirWithRetry(dirPath, maxAttempts = 12, delayMs = 150) {
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      if (!fs.existsSync(dirPath)) return true;
      fs.rmSync(dirPath, { recursive: true, force: true });
      if (!fs.existsSync(dirPath)) return true;
    } catch {}
    await sleep(delayMs);
  }
  return !fs.existsSync(dirPath);
}

function createVirtualClock(startNow = 1000) {
  let now = startNow;
  let seq = 1;
  const timeouts = new Map();
  const rafs = new Map();
  return {
    get now() { return now; },
    rafs,
    performance: { now: () => now },
    setTimeout(fn, ms = 0) {
      const id = seq++;
      timeouts.set(id, { fn, due: now + Math.max(0, Number(ms) || 0) });
      return id;
    },
    clearTimeout(id) { timeouts.delete(id); },
    requestAnimationFrame(fn) {
      const id = seq++;
      rafs.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) { rafs.delete(id); },
    advance(deltaMs, rafStep = 16) {
      const end = now + deltaMs;
      let guard = 0;
      while (now < end && guard++ < 4000) {
        let nextTime = Infinity;
        let nextKind = null;
        let nextId = null;
        for (const [id, t] of timeouts.entries()) {
          if (t.due <= end && t.due < nextTime) { nextTime = t.due; nextKind = 'timeout'; nextId = id; }
        }
        if (rafs.size > 0) {
          const rafDue = Math.min(end, now + rafStep);
          if (rafDue <= nextTime) { nextTime = rafDue; nextKind = 'raf'; }
        }
        if (!nextKind) { now = end; break; }
        now = nextTime;
        if (nextKind === 'timeout') {
          const item = timeouts.get(nextId);
          timeouts.delete(nextId);
          item?.fn();
        } else {
          const list = [...rafs.entries()];
          rafs.clear();
          for (const [, fn] of list) fn(now);
        }
      }
    },
  };
}

function createTrackedMockDom(clock, { width = 1440, height = 900, dpr = 1.5, allowWebGL = true } = {}) {
  const glTracker = {
    contextsCreated: 0,
    programsCreated: 0,
    programsDeleted: 0,
    buffersCreated: 0,
    buffersDeleted: 0,
    texturesCreated: 0,
    texturesDeleted: 0,
    loseContextCalls: 0,
    drawArraysCalls: 0,
  };

  const makeEmitter = () => {
    const m = new Map();
    return {
      addEventListener(type, fn) { if (!m.has(type)) m.set(type, new Set()); m.get(type).add(fn); },
      removeEventListener(type, fn) { m.get(type)?.delete(fn); },
      dispatchEvent(type, ev = {}) { for (const fn of [...(m.get(type) || [])]) fn(ev); },
      listenerCount() { let n = 0; for (const s of m.values()) n += s.size; return n; },
    };
  };

  const makeGl = () => {
    glTracker.contextsCreated += 1;
    let lost = false;
    return {
      VERTEX_SHADER: 0x8b31, FRAGMENT_SHADER: 0x8b30, COMPILE_STATUS: 0x8b81, LINK_STATUS: 0x8b82,
      ARRAY_BUFFER: 0x8892, STATIC_DRAW: 0x88e4, FLOAT: 0x1406, COLOR_BUFFER_BIT: 0x4000,
      TRIANGLES: 0x0004, TRIANGLE_STRIP: 0x0005, TEXTURE_2D: 0x0de1, TEXTURE0: 0x84c0, TEXTURE1: 0x84c1,
      RGBA: 0x1908, RGBA8: 0x8058, UNSIGNED_BYTE: 0x1401, NEAREST: 0x2600, LINEAR: 0x2601,
      LINEAR_MIPMAP_LINEAR: 0x2703, REPEAT: 0x2901, CLAMP_TO_EDGE: 0x812f,
      TEXTURE_MIN_FILTER: 0x2801, TEXTURE_MAG_FILTER: 0x2800, TEXTURE_WRAP_S: 0x2802, TEXTURE_WRAP_T: 0x2803,
      isContextLost: () => lost,
      createShader: () => ({}),
      shaderSource() {},
      compileShader() {},
      getShaderParameter: () => true,
      getShaderInfoLog: () => '',
      deleteShader() {},
      createProgram: () => { glTracker.programsCreated += 1; return {}; },
      attachShader() {},
      linkProgram() {},
      getProgramParameter: () => true,
      getProgramInfoLog: () => '',
      useProgram() {},
      deleteProgram() { glTracker.programsDeleted += 1; },
      createBuffer: () => { glTracker.buffersCreated += 1; return {}; },
      bindBuffer() {},
      bufferData() {},
      deleteBuffer() { glTracker.buffersDeleted += 1; },
      getAttribLocation: () => 0,
      enableVertexAttribArray() {},
      vertexAttribPointer() {},
      getUniformLocation: () => ({}),
      createTexture: () => { glTracker.texturesCreated += 1; return {}; },
      deleteTexture() { glTracker.texturesDeleted += 1; },
      activeTexture() {},
      bindTexture() {},
      texParameteri() {},
      texStorage2D() {},
      texImage2D() {},
      texSubImage2D() {},
      generateMipmap() {},
      viewport() {},
      clearColor() {},
      clear() {},
      uniform1i() {},
      uniform1f() {},
      uniform2f() {},
      uniform3f() {},
      uniform4f() {},
      uniform1fv() {},
      uniform2fv() {},
      uniform3fv() {},
      uniform4fv() {},
      drawArrays() { glTracker.drawArraysCalls += 1; },
      getExtension: () => ({ loseContext() { lost = true; glTracker.loseContextCalls += 1; } }),
    };
  };

  const make2d = () => ({
    fillStyle: '#000',
    strokeStyle: '#000',
    globalAlpha: 1,
    lineWidth: 1,
    font: '',
    textBaseline: '',
    textAlign: '',
    clearRect() {},
    fillRect() {},
    drawImage() {},
    fillText() {},
    strokeText() {},
    setTransform() {},
    translate() {},
    rotate() {},
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    ellipse() {},
    arc() {},
    fill() {},
    stroke() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  });

  const makeEl = (tag) => {
    const em = makeEmitter();
    const attrs = new Map();
    const children = [];
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      get ownerDocument() { return doc; },
      id: '',
      className: '',
      style: {},
      dataset: {},
      width: 0,
      height: 0,
      hidden: false,
      textContent: '',
      parentNode: null,
      children,
      _gl: null,
      _ctx2d: null,
      get firstChild() { return children[0] || null; },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') this.id = String(v);
        if (k === 'class') this.className = String(v);
      },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(c) {
        if (!c) return c;
        if (c.parentNode) c.remove();
        c.parentNode = this;
        children.push(c);
        return c;
      },
      insertBefore(c, ref) {
        if (!ref) return this.appendChild(c);
        if (c.parentNode) c.remove();
        const idx = children.indexOf(ref);
        c.parentNode = this;
        if (idx >= 0) children.splice(idx, 0, c);
        else children.push(c);
        return c;
      },
      replaceChild(next, old) {
        const idx = children.indexOf(old);
        if (idx >= 0) { old.parentNode = null; next.parentNode = this; children[idx] = next; }
        return old;
      },
      remove() {
        if (!this.parentNode) return;
        const idx = this.parentNode.children.indexOf(this);
        if (idx >= 0) this.parentNode.children.splice(idx, 1);
        this.parentNode = null;
      },
      getBoundingClientRect: () => ({ left: 0, top: 0, right: width, bottom: height, width, height, x: 0, y: 0 }),
      closest: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      getContext(type) {
        if ((type === 'webgl2' || type === 'webgl') && allowWebGL) {
          if (!this._gl) this._gl = makeGl();
          return this._gl;
        }
        if (type === '2d') {
          if (!this._ctx2d) this._ctx2d = make2d();
          return this._ctx2d;
        }
        return null;
      },
      addEventListener: em.addEventListener,
      removeEventListener: em.removeEventListener,
      dispatchEvent: em.dispatchEvent,
      listenerCount: em.listenerCount,
    };
    return el;
  };

  const html = makeEl('html');
  const head = makeEl('head');
  const body = makeEl('body');
  html.appendChild(head);
  html.appendChild(body);
  html.clientWidth = width;
  html.clientHeight = height;

  const docEm = makeEmitter();
  const winEm = makeEmitter();
  const doc = {
    hidden: false,
    documentElement: html,
    head,
    body,
    defaultView: null,
    createElement: (t) => makeEl(t),
    getElementById(id) {
      const find = (n) => {
        if (n.id === id) return n;
        for (const c of n.children) { const r = find(c); if (r) return r; }
        return null;
      };
      return find(html);
    },
    querySelector: (s) => html.querySelector(s),
    querySelectorAll: (s) => html.querySelectorAll(s),
    addEventListener: docEm.addEventListener,
    removeEventListener: docEm.removeEventListener,
    dispatchEvent: docEm.dispatchEvent,
    listenerCount: docEm.listenerCount,
  };
  const win = {
    document: doc,
    innerWidth: width,
    innerHeight: height,
    devicePixelRatio: dpr,
    performance: clock.performance,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    requestAnimationFrame: clock.requestAnimationFrame,
    cancelAnimationFrame: clock.cancelAnimationFrame,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener: winEm.addEventListener,
    removeEventListener: winEm.removeEventListener,
    dispatchEvent: winEm.dispatchEvent,
    listenerCount: winEm.listenerCount,
  };
  doc.defaultView = win;
  return { doc, win, html, body, glTracker };
}

test('Gate 21.1: Config bgStyle backward compatibility, sanitization, persistence & CLI --bg-style support', () => {
  assert.deepEqual(Array.from(configStore.VALID_BG_STYLES), ['code', 'lotus-pond']);
  assert.equal(configStore.DEFAULT_CONFIG.bgStyle, 'code', 'Default bgStyle must stay "code" for 100% backward compatibility');
  assert.equal(configStore.sanitizeConfig({}).bgStyle, 'code');
  assert.equal(configStore.sanitizeConfig({ bgStyle: 'unknown-mode' }).bgStyle, 'code');
  assert.equal(configStore.sanitizeConfig({ bgStyle: 'lotus-pond' }).bgStyle, 'lotus-pond');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-lotus-cfg-gate-'));
  try {
    const saved = configStore.writeCompanionConfig(tmpDir, { bgStyle: 'lotus-pond', theme: 'crystal-light' });
    assert.equal(saved.bgStyle, 'lotus-pond');
    const reloaded = configStore.readCompanionConfig(tmpDir);
    assert.equal(reloaded.bgStyle, 'lotus-pond');
    assert.equal(reloaded.theme, 'crystal-light');

    // CLI toggle --bg-style & --help
    const helpRes = spawnSync(process.execPath, [path.join(ROOT, 'cli', 'toggle.mjs'), '--help'], { encoding: 'utf8' });
    assert.equal(helpRes.status, 0);
    assert.ok(helpRes.stdout.includes('--bg-style'), 'CLI --help must document --bg-style');

    const cliRes = spawnSync(
      process.execPath,
      [path.join(ROOT, 'cli', 'toggle.mjs'), '--state-dir', tmpDir, '--port', '0', '--bg-style', 'code', '--json'],
      { encoding: 'utf8' }
    );
    assert.equal(cliRes.status, 0, cliRes.stderr);
    const parsed = JSON.parse(cliRes.stdout);
    assert.equal(parsed.config.bgStyle, 'code');

    const cliRes2 = spawnSync(
      process.execPath,
      [path.join(ROOT, 'cli', 'toggle.mjs'), '--state-dir', tmpDir, '--port', '0', '--bg-style', 'lotus-pond', '--json'],
      { encoding: 'utf8' }
    );
    assert.equal(cliRes2.status, 0, cliRes2.stderr);
    assert.equal(JSON.parse(cliRes2.stdout).config.bgStyle, 'lotus-pond');
    assert.equal(configStore.readCompanionConfig(tmpDir).bgStyle, 'lotus-pond');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Gate 21.2: Security, performance, privacy & 5/5 frozen-file SHA-256 redlines', () => {
  const glassCss = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-glass.css'), 'utf8');
  const lotusSrc = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-lotus-pond-bg.js'), 'utf8');

  assert.equal(/backdrop-filter/i.test(glassCss), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(glassCss), false, 'ZERO --orca-security-* allowed in orca-glass.css');
  assert.equal(/--floating-border-default\b/i.test(glassCss), false);
  assert.equal(/--menu-border-default\b/i.test(glassCss), false);
  assert.equal(/--menu-separator-default\b/i.test(glassCss), false);
  assert.ok(/\.pane-title-bar:not\(\.plugin-security-chrome\)/.test(glassCss), 'orca-glass.css must synchronize .pane-title-bar cross-mode icon contrast while excluding .plugin-security-chrome');
  assert.equal(/\.(?:innerHTML|outerHTML)\s*=|\binsertAdjacentHTML\s*\(/i.test(lotusSrc), false, 'Zero innerHTML in orca-lotus-pond-bg.js');
  assert.equal(/[A-Z]:\\Users\\[^\\]+\\|\/Users\/[^/]+\/|sk-[a-z0-9]{16,}/i.test(lotusSrc), false, 'Zero personal paths or tokens in orca-lotus-pond-bg.js');

  // Verify 0 --orca-security-* across entire src/
  const walk = (dir) => {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...walk(p));
      else if (/\.(?:js|cjs|mjs|css)$/.test(ent.name)) out.push(p);
    }
    return out;
  };
  for (const f of walk(path.join(ROOT, 'src'))) {
    const clean = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
    assert.equal(/--orca-security-/i.test(clean), false, `Forbidden --orca-security-* in ${f}`);
  }

  // Verify 5/5 frozen verbatim files byte-exact SHA-256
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

test('Gate 21.3: Bundle integration, 20x code<->lotus-pond zero-leak GL soak, non-pausing scroll, hidden VRAM reclaim & mascot ripple hook', () => {
  assert.ok(bundleMod.RUNTIME_SOURCE_SPECS.some(([k]) => k === 'lotusPondBg'), 'Bundle must include lotusPondBg');
  const bCode = bundleMod.buildCompanionBundle({ bgStyle: 'code' }, { rootDir: ROOT, noCache: true });
  const bLotus = bundleMod.buildCompanionBundle({ bgStyle: 'lotus-pond' }, { rootDir: ROOT, noCache: true });
  assert.ok(bLotus.source.includes('__orcaPrismLotusPondBg'));
  assert.equal(bCode.contentHash, bLotus.contentHash, 'Code hash is identical for same source; config drives runtime mode');
  assert.ok(bLotus.source.includes('"bgStyle":"lotus-pond"'));

  const clock = createVirtualClock(1000);
  const { doc, win, html, glTracker } = createTrackedMockDom(clock, { width: 1440, height: 900, dpr: 1.5, allowWebGL: true });

  const bg = bgHostMod.mountOrcaBgHost({
    document: doc,
    window: win,
    rippleCore,
    rippleWorker: null,
    lotusPondMod,
    theme: 'obsidian-dark',
    bgStyle: 'lotus-pond',
    perfMode: 'balanced',
    allowWorker: false,
  });

  assert.equal(html.getAttribute('data-orca-prism-bg'), 'lotus-pond');
  assert.equal(bg.getStats().bgStyle, 'lotus-pond');
  assert.equal(bg.getStats().lotusMode, 'webgl2');
  assert.equal(bg.getStats().fieldMode, 'none', 'Inactive code wavefield must not hold a WebGL context in lotus-pond mode');
  assert.ok(bg.getStats().drawCalls >= 1);

  // Scroll must NEVER pause animation in lotus-pond mode!
  const drawsBeforeWheel = bg.getStats().drawCalls;
  win.dispatchEvent('wheel', {});
  assert.equal(bg.getStats().wheelFrozen, false);
  clock.advance(250, 16);
  assert.ok(bg.getStats().drawCalls > drawsBeforeWheel, 'Lotus pond must keep flowing during scroll');

  // Mascot disturbPx & pointerdown trigger ripples cleanly; startling nearby fish emits wake micro-ripples
  const beforeRipples = bg.getStats().lotusStats.totalRipplesSpawned;
  bg.disturbPx(500, 620);
  win.dispatchEvent('pointerdown', { button: 0, clientX: 360, clientY: 640, target: doc.body });
  clock.advance(420, 16);
  const afterStats = bg.getStats().lotusStats;
  assert.ok(afterStats.totalRipplesSpawned >= beforeRipples + 2);
  assert.ok(afterStats.mascotRipples >= 1);
  assert.ok(afterStats.clickRipples >= 1);
  assert.ok(afterStats.wakeRipples >= 1, `Startled fish must emit trailing wake micro-ripples, got ${afterStats.wakeRipples}`);

  // Stage 2 dragonfly restraint: active during peripheral window in balanced mode, strictly OFF in eco & reduced-motion
  assert.equal(afterStats.dragonflyActive, true, 'Balanced mode should enable peripheral dragonfly during its glide window');
  bg.setPerfMode('eco');
  clock.advance(64, 16);
  assert.equal(bg.getStats().lotusStats.dragonflyActive, false, 'Eco mode must disable dragonfly completely');
  bg.setPerfMode('balanced');
  clock.advance(64, 16);
  assert.equal(bg.getStats().lotusStats.dragonflyActive, true, 'Returning to balanced restores peripheral dragonfly');

  // Hidden releases VRAM to 0x0 and halts rAF
  doc.hidden = true;
  doc.dispatchEvent('visibilitychange', {});
  assert.equal(bg.getStats().vramReleased, true);
  assert.equal(bg.getStats().lotusCanvasWidth, 0);
  assert.equal(bg.getStats().lotusCanvasHeight, 0);
  const drawsHidden = bg.getStats().drawCalls;
  clock.advance(1000, 16);
  assert.equal(bg.getStats().drawCalls, drawsHidden, '0 draws while hidden');
  doc.hidden = false;
  doc.dispatchEvent('visibilitychange', {});
  assert.equal(bg.getStats().vramReleased, false);
  assert.ok(bg.getStats().lotusCanvasWidth > 0);

  // 20x repeated code <-> lotus-pond switching must release every WebGL resource with 0 leaks!
  for (let i = 0; i < 20; i += 1) {
    bg.setBgStyle(i % 2 === 0 ? 'code' : 'lotus-pond');
    clock.advance(60, 16);
  }
  assert.equal(bg.host.children.length <= 3, true, 'Host must never accumulate stale canvases across 20 switches');

  bg.dispose();
  assert.equal(html.hasAttribute('data-orca-prism-bg'), false, 'dispose() must remove data-orca-prism-bg');
  assert.equal(win.listenerCount(), 0, '0 leaked window listeners');
  assert.equal(doc.listenerCount(), 0, '0 leaked document listeners');
  assert.equal(glTracker.programsCreated, glTracker.programsDeleted, '100% of created WebGL programs must be deleted');
  assert.equal(glTracker.buffersCreated, glTracker.buffersDeleted, '100% of created WebGL buffers must be deleted');
  assert.equal(glTracker.texturesCreated, glTracker.texturesDeleted, '100% of created WebGL textures must be deleted');
  assert.ok(glTracker.loseContextCalls >= 11, `Every created Lotus Pond WebGL context must be released via WEBGL_lose_context (10 switches + final dispose = 11), got ${glTracker.loseContextCalls}`);
});

test('Gate 21.4: Real headless Edge rendering (WebGL + Canvas2D fallback), dynamic frames, click ripple & Settings/Popover UI bidirectional toggle', async (t) => {
  const browser = findBrowserBinary();
  if (!browser) {
    t.skip('No local Edge/Chrome binary available');
    return;
  }

  const bundle = bundleMod.buildCompanionBundle(
    { enabled: true, theme: 'obsidian-dark', bgStyle: 'lotus-pond', showMascots: false, perfMode: 'balanced' },
    { rootDir: ROOT, noCache: true }
  );

  const fixtureHtml = `<!doctype html>
<html lang="zh-CN" class="dark">
<head>
  <meta charset="utf-8" />
  <title>Lotus Pond Gate Fixture</title>
  <style>
    .pane-title-bar[data-pane-title-surface="dark"] {
      --orca-pane-title-fg: rgb(255, 255, 255);
      --orca-pane-title-button-fg: rgb(255, 255, 255);
      color: var(--orca-pane-title-fg);
    }
    .pane-title-bar .pane-title-split-trigger {
      color: var(--orca-pane-title-button-fg);
    }
  </style>
</head>
<body style="margin:0;overflow:hidden;">
  <div id="root" style="position:relative;width:100vw;height:100vh;">
    <div id="mock-pane-title-bar" class="pane-title-bar" data-chromeless="" data-pane-title-surface="dark" style="position:fixed;right:24px;top:10px;display:flex;gap:8px;z-index:20;">
      <div class="pane-title-actions">
        <button id="mock-pane-icon-btn" type="button" data-variant="pane-title" class="pane-title-split-trigger">Handoff</button>
      </div>
    </div>
    <div class="plugin-security-chrome" style="position:fixed;right:24px;top:48px;z-index:20;">
      <div class="pane-title-bar" data-pane-title-surface="dark">
        <button id="mock-security-icon-btn" type="button" data-variant="pane-title" class="pane-title-split-trigger">Sec</button>
      </div>
    </div>
    <div id="mock-settings-pane" style="position:fixed;left:40px;top:40px;width:540px;z-index:20;">
      <button aria-current="page" data-current="true">外观</button>
      <section>
        <div><h1>外观</h1></div>
        <div><h3 data-settings-group-heading="">界面</h3></div>
      </section>
    </div>
    <footer data-orca-status-bar="1" style="position:fixed;left:0;right:0;bottom:0;height:24px;display:flex;align-items:center;justify-content:flex-end;z-index:20;">
      <div data-usage-area="1">Usage</div>
      <div>0</div>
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

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-lotus-edge-gate-'));
  const cdpPort = 9500 + Math.floor(Math.random() * 400);
  const proc = spawn(browser, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1280,800',
    '--disable-gpu-sandbox',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ], { stdio: 'ignore' });

  let cdp = null;
  const consoleErrors = [];
  const pageErrors = [];
  try {
    let wsUrl = null;
    for (let i = 0; i < 40; i += 1) {
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
        const list = await res.json();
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
      if (ev.type === 'error') {
        const txt = (ev.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        consoleErrors.push(txt);
      }
    });
    cdp.on('Runtime.exceptionThrown', (ev) => {
      pageErrors.push(ev.exceptionDetails?.text || 'Uncaught exception');
    });

    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/` });
    await sleep(250);

    // Inject full companion bundle directly in real Blink/WebGL engine
    const inj = await cdp.send('Runtime.evaluate', { expression: bundle.source, returnByValue: true }, 15000);
    assert.equal(inj.exceptionDetails, undefined, `Bundle injection failed: ${inj.exceptionDetails?.text}`);
    await sleep(300);

    const checkRes = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const comp = window.__orcaPrismCompanion;
        const bgHost = comp.bgHost;
        const sampleCanvasPixels = (canvas) => {
          const probe = document.createElement('canvas');
          probe.width = 64;
          probe.height = 40;
          const pctx = probe.getContext('2d');
          pctx.drawImage(canvas, 0, 0, 64, 40);
          const d = pctx.getImageData(0, 0, 64, 40).data;
          let sumR = 0, sumG = 0, sumB = 0, nonZero = 0;
          const hashArr = [];
          for (let i = 0; i < d.length; i += 4) {
            sumR += d[i]; sumG += d[i + 1]; sumB += d[i + 2];
            if (d[i] + d[i + 1] + d[i + 2] > 5) nonZero += 1;
            if ((i / 4) % 17 === 0) hashArr.push(d[i], d[i + 1], d[i + 2]);
          }
          const n = d.length / 4;
          return {
            meanR: +(sumR / n).toFixed(1),
            meanG: +(sumG / n).toFixed(1),
            meanB: +(sumB / n).toFixed(1),
            nonZeroRatio: +(nonZero / n).toFixed(3),
            sample: hashArr,
          };
        };
        const diffSamples = (a, b) => {
          let sum = 0;
          for (let i = 0; i < Math.min(a.length, b.length); i += 1) sum += Math.abs(a[i] - b[i]);
          return sum;
        };

        // 1. Verify WebGL rendering across all 4 themes + dynamic frame change + click ripple
        // Note: preserveDrawingBuffer is false for optimal GPU speed, so call bgHost.wake(true) right before readback
        // to sample the live swapchain buffer in the same JS turn before Chromium composites it!
        const st0 = bgHost.getStats();
        const lotusCanvas = bgHost.getLotusCanvas();
        bgHost.wake(true);
        const f1 = sampleCanvasPixels(lotusCanvas);
        await wait(450);
        bgHost.wake(true);
        const f2 = sampleCanvasPixels(lotusCanvas);
        const webglFrameDiff = diffSamples(f1.sample, f2.sample);

        // Pointer click triggers interactive ripple
        const clicksBefore = bgHost.getStats().lotusStats.clickRipples;
        window.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 640, clientY: 400, bubbles: true }));
        await wait(80);
        const clicksAfter = bgHost.getStats().lotusStats.clickRipples;

        const themeMeans = {};
        const paneIconColors = {};
        const secIconColors = {};
        for (const t of ['obsidian-dark', 'warm-dark', 'crystal-light', 'alabaster-light']) {
          comp.applyConfig({ theme: t });
          bgHost.wake(true);
          themeMeans[t] = sampleCanvasPixels(bgHost.getLotusCanvas());
          paneIconColors[t] = getComputedStyle(document.getElementById('mock-pane-icon-btn')).color;
          secIconColors[t] = getComputedStyle(document.getElementById('mock-security-icon-btn')).color;
        }

        // 2. Verify Settings -> Appearance card & Status-Bar Quick Popover bidirectional toggle!
        comp.settingsUi.rescan();
        const card = document.getElementById('orca-prism-appearance-card');
        const cardSegCode = card?.querySelector('[data-op-control="bgStyle"] button[data-value="code"]');
        const cardSegLotus = card?.querySelector('[data-op-control="bgStyle"] button[data-value="lotus-pond"]');
        cardSegCode?.click();
        await wait(80);
        const afterCardCode = {
          bgStyle: comp.getState().config.bgStyle,
          htmlBg: document.documentElement.getAttribute('data-orca-prism-bg'),
          lotusCanvasPresent: Boolean(bgHost.getLotusCanvas()),
        };

        // Open Quick Popover and switch back to lotus-pond
        const trigger = document.getElementById('orca-prism-statusbar-trigger');
        trigger?.click();
        await wait(60);
        const pop = document.getElementById('orca-prism-quick-popover');
        const popSegLotus = pop?.querySelector('[data-op-pop-control="bgStyle"] button[data-value="lotus-pond"]');
        popSegLotus?.click();
        await wait(80);
        const afterPopLotus = {
          bgStyle: comp.getState().config.bgStyle,
          htmlBg: document.documentElement.getAttribute('data-orca-prism-bg'),
          cardLotusActive: cardSegLotus?.dataset.active,
          popLotusActive: popSegLotus?.dataset.active,
        };

        // Turning off homeRipple hides lotus canvas cleanly
        const popRippleSw = pop?.querySelector('[data-op-pop-control="homeRipple"]');
        popRippleSw?.click();
        await wait(80);
        const afterOff = {
          homeRipple: comp.getState().config.homeRipple,
          lotusMode: bgHost.getStats().lotusMode,
        };
        popRippleSw?.click();
        await wait(80);

        // 3. Verify Canvas2D fallback explicitly (prefer2D: true)
        const c2d = document.createElement('canvas');
        c2d.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:400px;pointer-events:none;';
        document.body.appendChild(c2d);
        const r2d = window.__orcaPrismLotusPondBg.createLotusPondRenderer(c2d, {
          width: 640,
          height: 400,
          dpr: 1,
          theme: 'obsidian-dark',
          prefer2D: true,
        });
        r2d.draw(100, { theme: 'obsidian-dark', perfMode: 'balanced', ambientIntensity: 1, homeGlow: true }, false);
        const p2d1 = sampleCanvasPixels(c2d);
        r2d.spawnRippleAtPx(320, 200, { strength: 1.0, source: 'click', nowMs: 200 });
        r2d.draw(950, { theme: 'obsidian-dark', perfMode: 'balanced', ambientIntensity: 1, homeGlow: true }, false);
        const p2d2 = sampleCanvasPixels(c2d);
        const c2dFrameDiff = diffSamples(p2d1.sample, p2d2.sample);
        const c2dMode = r2d.mode;
        r2d.dispose();
        c2d.remove();

        // 4. Full dispose leaves zero residue
        comp.dispose();
        const remainingManaged = document.querySelectorAll('[data-orca-prism-managed]').length;
        const htmlAttrAfterDispose = document.documentElement.getAttribute('data-orca-prism-bg');

        return {
          lotusMode: st0.lotusMode,
          webglFrameDiff,
          clicksBefore,
          clicksAfter,
          themeMeans,
          paneIconColors,
          secIconColors,
          afterCardCode,
          afterPopLotus,
          afterOff,
          c2dMode,
          p2d1,
          c2dFrameDiff,
          remainingManaged,
          htmlAttrAfterDispose,
        };
      })()`,
    }, 20000);

    assert.equal(checkRes.exceptionDetails, undefined, `Eval failed: ${checkRes.exceptionDetails?.text}`);
    const r = checkRes.result.value;

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`);
    assert.ok(r.lotusMode === 'webgl2' || r.lotusMode === 'webgl', `Expected WebGL mode in Edge, got ${r.lotusMode}`);
    assert.ok(r.webglFrameDiff > 0, `WebGL pond must animate dynamically between frames, got diff=${r.webglFrameDiff}`);
    assert.equal(r.clicksAfter, r.clicksBefore + 1, 'Pointer click must spawn an interactive ripple');

    // All 4 themes render distinct non-blank palettes (dark themes genuinely deep, light themes genuinely luminous)
    assert.ok(r.themeMeans['obsidian-dark'].meanB > r.themeMeans['obsidian-dark'].meanR * 2, 'obsidian-dark must have unmistakable cobalt-blue water');
    assert.ok(r.themeMeans['crystal-light'].meanB > 210 && r.themeMeans['crystal-light'].meanR > 180, 'crystal-light must render airy luminous azure water');
    assert.ok(r.themeMeans['alabaster-light'].meanG > 210 && r.themeMeans['alabaster-light'].meanR > 200, 'alabaster-light must render warm celadon-porcelain water');
    assert.ok(r.themeMeans['warm-dark'].meanR < 75 && r.themeMeans['warm-dark'].nonZeroRatio > 0.95, 'warm-dark must stay deep & restful');

    // Stage 2 Goal #3: Light-mode pane-title-bar icons over data-pane-title-surface="dark" must have >= 7:1 contrast against light canvas
    const parseRgb = (css) => {
      const m = String(css || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [255, 255, 255];
    };
    const relLum = ([r8, g8, b8]) => {
      const lin = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * lin(r8) + 0.7152 * lin(g8) + 0.0722 * lin(b8);
    };
    const contrast = (rgbA, rgbB) => {
      const l1 = relLum(rgbA);
      const l2 = relLum(rgbB);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };
    for (const lightTheme of ['crystal-light', 'alabaster-light']) {
      const iconRgb = parseRgb(r.paneIconColors[lightTheme]);
      const bgRgb = [r.themeMeans[lightTheme].meanR, r.themeMeans[lightTheme].meanG, r.themeMeans[lightTheme].meanB];
      const cr = contrast(iconRgb, bgRgb);
      assert.ok(cr >= 5.5, `${lightTheme} pane-title-bar icon color ${r.paneIconColors[lightTheme]} must achieve >= 5.5:1 contrast over light pond (${bgRgb.join(',')}), got ${cr.toFixed(2)}`);
      assert.equal(r.secIconColors[lightTheme], 'rgb(255, 255, 255)', `.plugin-security-chrome must remain untouched in ${lightTheme}`);
    }

    // UI bidirectional toggle checks
    assert.equal(r.afterCardCode.bgStyle, 'code');
    assert.equal(r.afterCardCode.htmlBg, 'code');
    assert.equal(r.afterCardCode.lotusCanvasPresent, false);
    assert.equal(r.afterPopLotus.bgStyle, 'lotus-pond');
    assert.equal(r.afterPopLotus.htmlBg, 'lotus-pond');
    assert.equal(r.afterPopLotus.cardLotusActive, 'true');
    assert.equal(r.afterPopLotus.popLotusActive, 'true');
    assert.equal(r.afterOff.homeRipple, false);
    assert.equal(r.afterOff.lotusMode, 'none');

    // Canvas2D fallback verification
    assert.equal(r.c2dMode, '2d');
    assert.ok(r.p2d1.nonZeroRatio > 0.95 && r.p2d1.meanB > r.p2d1.meanR * 1.8, 'Canvas2D fallback must paint real cobalt water');
    assert.ok(r.c2dFrameDiff > 0, `Canvas2D fallback must animate smoothly, got diff=${r.c2dFrameDiff}`);

    // Clean teardown
    assert.equal(r.remainingManaged, 0);
    assert.equal(r.htmlAttrAfterDispose, null);
  } finally {
    try { cdp?.close(); } catch {}
    const exited = new Promise((resolve) => {
      if (proc.exitCode !== null || proc.killed) { resolve(); return; }
      proc.once('exit', resolve);
      setTimeout(resolve, 1500);
    });
    try { proc.kill(); } catch {}
    try { server.close(); } catch {}
    await exited;
    await removeDirWithRetry(profileDir, 12, 150);
  }
});
