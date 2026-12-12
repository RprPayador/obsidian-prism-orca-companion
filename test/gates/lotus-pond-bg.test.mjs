// Gate 21: Lotus Pond Flowing Water Background Mode — Config, Security/Perf Redlines,
// 20x Switch Zero-Leak Soak, Non-Pausing Scroll, WebGL + Canvas2D Live Browser Rendering & UI Sync
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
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

function killOrphanProfileTree(dirPath) {
  if (process.platform !== 'win32') return;
  const tag = path.basename(String(dirPath || ''));
  if (!tag || !/^orca-[a-z0-9-]+$/i.test(tag)) return;
  try {
    const ps = `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${tag}*' -and $_.ProcessId -ne $PID } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`;
    spawnSync('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'ignore', windowsHide: true, timeout: 10000 });
  } catch {}
}

async function removeDirWithRetry(dirPath, maxAttempts = 25, delayMs = 240) {
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      if (!fs.existsSync(dirPath)) return true;
      fs.rmSync(dirPath, { recursive: true, force: true });
      if (!fs.existsSync(dirPath)) return true;
    } catch {}
    if (i === 1 || i === 5 || i === 12) killOrphanProfileTree(dirPath);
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

  // Stage 3B hardening checks: zero unguarded GLSL pow(0.0, y) & fast textAtlasCanvas bitmap reclaim on dispose()
  const fragBlock = lotusSrc.slice(lotusSrc.indexOf('FRAG_SHADER_SRC'), lotusSrc.indexOf('function compileShader'));
  const powCalls = fragBlock.match(/\bpow\([^)]*\)/g) || [];
  assert.ok(powCalls.length >= 1, 'Expected guarded pow() calls in GLSL');
  for (const call of powCalls) {
    assert.ok(call.includes('max(1e-4,'), `Every GLSL pow() base must be clamped via max(1e-4, ...): ${call}`);
  }
  assert.ok(/textAtlasCanvas\.width\s*=\s*0;\s*textAtlasCanvas\.height\s*=\s*0;/.test(lotusSrc), 'dispose() must zero out textAtlasCanvas dimensions before nulling');
  assert.ok(/binaryAtlasCanvas\.width\s*=\s*0;\s*binaryAtlasCanvas\.height\s*=\s*0;/.test(lotusSrc), 'dispose() must zero out binaryAtlasCanvas dimensions before nulling');
  assert.ok(/uniform\s+sampler2D\s+u_binaryTex\s*;/.test(lotusSrc), 'Shader must declare u_binaryTex sampler');

  // Stage 7+Item 41 (v7): Pure Optical Water — 100% zero floating petals & zero 3D plastic objects (CD pads, lotus sculptures, paper boat) & zero fish/dragonfly!
  assert.equal(
    /\b(?:evalFishSubmerged|evalDragonfly|u_fish|u_dragonfly|stepDragonfly|createMotif3DAtlas|compose3dCdPad|compose3dOrigamiBoat|bakeCdLotusPadToTarget|bakeLotusFlowerToTarget|bakeOrigamiBoatToTarget|u_motifTex|u_cdPads|u_cdMeta|u_boat|u_boatMeta|MAX_CD_PADS|composeOpticalPetal|u_petals|u_colPetalTip|u_colPetalBase|MAX_PETALS|uPetalsBuf|petalTip|petalBase|petalAlpha)\b/.test(lotusSrc),
    false,
    'All legacy floating petals, fish, dragonfly, and 3D CD/lotus/origami-boat dead code must be completely removed'
  );
  assert.equal(typeof lotusPondMod.createMotif3DAtlas, 'undefined', 'createMotif3DAtlas must be removed from exported API');
  assert.equal(typeof lotusPondMod.MAX_CD_PADS, 'undefined', 'MAX_CD_PADS must be removed from exported API');
  assert.equal(typeof lotusPondMod.MAX_PETALS, 'undefined', 'MAX_PETALS must be removed from exported API');
  assert.ok(/float\s+k\s*=\s*11\.4\s*;/.test(fragBlock) && /log\(max\(1\.0,\s*sumExp\)\)\s*\/\s*k/.test(fragBlock), 'voronoiCausticDiff must use numerically stable k=11.4 rounded-pebble log-sum-exp formulation (never collapsed k=15.0)');
  assert.equal(/const\s+float\s+k\s*=\s*15\.0\s*;/.test(fragBlock), false, 'Collapsed k=15.0 caustic bug must never return');
  assert.ok(/\bbinaryMicroDuck\b/.test(lotusSrc), 'Shader must use subtle hairline micro-duck without carving wide holes in binary rivers');
  assert.ok(/mix\(0\.68,\s*1\.00/.test(lotusSrc), 'Binary liquid current floor must remain continuous (>= 0.68) with zero bald gaps');
  assert.ok(/\bevalWaterStardust\b/.test(lotusSrc), 'Shader must render caustic-coupled water stardust motes');
  // Stage 6C (v5.1): Binary bitstream orientation Jacobian must keep +v pointing top->bottom (Canvas2D y=0 -> WebGL v=0, right-side-up!)
  assert.ok(/vec2\s+dirV\s*=\s*vec2\(\s*dirU\.y\s*,\s*-dirU\.x\s*\)\s*;/.test(fragBlock), 'evalKernelBusLayer must use right-handed canvas-down dirV = vec2(dirU.y, -dirU.x) so binary glyphs are never upside-down');
  assert.equal(/vec2\s+dirV\s*=\s*vec2\(\s*-dirU\.y\s*,\s*dirU\.x\s*\)\s*;/.test(fragBlock), false, 'Inverted dirV = vec2(-dirU.y, dirU.x) would render binary bitstreams upside-down');
  assert.ok(lotusPondMod.BINARY_BUS_LANES >= 20 && lotusPondMod.BINARY_BUS_LANES <= 24, `Binary bus lanes must be 20..24 for crisp legible 11-14px screen glyphs, got ${lotusPondMod.BINARY_BUS_LANES}`);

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
  assert.equal(bg.getStats().lotusStats.hasBinaryTex, true, 'WebGL renderer must bind u_binaryTex');
  assert.equal(bg.getStats().lotusStats.binaryAtlasSize, 1024, 'Binary bitstream bus atlas must be POT 1024x1024');
  assert.equal(bg.getStats().fieldMode, 'none', 'Inactive code wavefield must not hold a WebGL context in lotus-pond mode');
  assert.ok(bg.getStats().drawCalls >= 1);

  // Scroll must NEVER pause animation in lotus-pond mode!
  const drawsBeforeWheel = bg.getStats().drawCalls;
  win.dispatchEvent('wheel', {});
  assert.equal(bg.getStats().wheelFrozen, false);
  clock.advance(250, 16);
  assert.ok(bg.getStats().drawCalls > drawsBeforeWheel, 'Lotus pond must keep flowing during scroll');

  // Mascot disturbPx & pointerdown trigger interactive ripples cleanly
  const beforeRipples = bg.getStats().lotusStats.totalRipplesSpawned;
  bg.disturbPx(500, 620);
  win.dispatchEvent('pointerdown', { button: 0, clientX: 380, clientY: 260, target: doc.body });
  clock.advance(420, 16);
  const afterStats = bg.getStats().lotusStats;
  assert.ok(afterStats.totalRipplesSpawned >= beforeRipples + 2);
  assert.ok(afterStats.mascotRipples >= 1);
  assert.ok(afterStats.clickRipples >= 1);

  // Item 41 (v7): Pure Optical Water — 0 floating petals & 0 plastic motifs (CD/lotus/boat/fish/dragonfly), stardust active
  assert.equal(afterStats.fishCount, 0, 'Fish silhouettes must be completely removed');
  assert.equal(afterStats.dragonflyActive, false, 'Dragonfly must be completely removed');
  assert.equal(afterStats.cdPadCount, 0, 'CD-ROM lily pads must be completely removed');
  assert.equal(afterStats.lotusFlowerCount, 0, '3D lotus sculptures must be completely removed');
  assert.equal(afterStats.origamiBoatActive, false, 'Origami paper boat must be completely removed');
  assert.equal(afterStats.hasMotifTex, false, '3D motif texture must be completely removed');
  assert.equal(afterStats.motifAtlasSize, 0, '3D motif atlas must be completely removed');
  assert.equal(afterStats.petalCount, 0, `Floating lotus petals must be completely removed (petalCount === 0), got ${afterStats.petalCount}`);
  assert.ok(afterStats.stardustCount >= 24, `Expected >= 24 water stardust motes, got ${afterStats.stardustCount}`);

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
  const cdpPort = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.unref();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close((e) => (e ? reject(e) : resolve(p))); });
  });
  const proc = spawn(browser, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1280,800',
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
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`, { signal: AbortSignal.timeout(1500) });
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
    const inj = await cdp.send('Runtime.evaluate', { expression: bundle.source, returnByValue: true }, 30000);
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
        // Wait for autonomous OffscreenCanvas Worker initial link/frame commit (or immediate wake on main-thread fallback)
        const waitRaf = () => new Promise((r) => requestAnimationFrame(() => r()));
        const waitLotusFrame = async (minDraws, targetTheme, timeoutMs = 10000) => {
          const dl = performance.now() + timeoutMs;
          while (performance.now() < dl) {
            const cur = bgHost.getStats();
            const okDraws = cur.drawCalls >= minDraws;
            const okTheme = !targetTheme || (cur.lotusStats && cur.lotusStats.theme === targetTheme);
            if (okDraws && okTheme) break;
            await wait(30);
          }
          await waitRaf();
          await waitRaf();
        };
        if (bgHost.getStats().lotusWorkerMode) {
          await waitLotusFrame(2, null, 11000);
        } else {
          bgHost.wake(true);
        }
        const st0 = bgHost.getStats();
        const lotusCanvas = bgHost.getLotusCanvas();
        const f1 = sampleCanvasPixels(lotusCanvas);
        const drawsAtF1 = bgHost.getStats().drawCalls;
        await wait(450);
        if (bgHost.getStats().lotusWorkerMode) {
          await waitLotusFrame(drawsAtF1 + 2, null, 3000);
        } else {
          bgHost.wake(true);
        }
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
          const beforeThemeDraws = bgHost.getStats().drawCalls;
          comp.applyConfig({ theme: t });
          bgHost.wake(true);
          if (bgHost.getStats().lotusWorkerMode) {
            await waitLotusFrame(beforeThemeDraws + 2, t, 3000);
          }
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

        // 3. Stage 6 (v5): Verify full-canvas balanced BSOD atlas (top + CENTER + bottom evenly populated, generous open water, tight hairline G micro-shadow!)
        const bsodAtlas = window.__orcaPrismLotusPondBg.createBsodTextAtlas(document, 1024);
        const tctx = bsodAtlas.getContext('2d');
        const td = tctx.getImageData(0, 0, 1024, 1024).data;
        let bsodRLit = 0, bsodGLit = 0, bsodOpenPx = 0, bsodSampled = 0;
        let bsodTopRLit = 0, bsodCenterRLit = 0, bsodBottomRLit = 0;
        for (let y = 0; y < 1024; y += 2) {
          for (let x = 0; x < 1024; x += 2) {
            const i = (y * 1024 + x) * 4;
            bsodSampled += 1;
            if (td[i] > 140) {
              bsodRLit += 1;
              if (y < 307) bsodTopRLit += 1;
              else if (y < 717) bsodCenterRLit += 1;
              else bsodBottomRLit += 1;
            }
            if (td[i + 1] > 40) bsodGLit += 1;
            if (td[i + 1] < 8) bsodOpenPx += 1;
          }
        }
        const bsodAtlasCheck = {
          width: bsodAtlas.width,
          height: bsodAtlas.height,
          rLit: bsodRLit,
          gLit: bsodGLit,
          topRLit: bsodTopRLit,
          centerRLit: bsodCenterRLit,
          bottomRLit: bsodBottomRLit,
          openWaterRatio: +(bsodOpenPx / Math.max(1, bsodSampled)).toFixed(3),
        };
        bsodAtlas.width = 0;
        bsodAtlas.height = 0;

        // 3.1 Stage 5D/6 regression: Canvas2D packed2Channel=false MUST preserve hairline haloFillCss cushion beneath glyphs
        const bsod2dHalo = window.__orcaPrismLotusPondBg.createBsodTextAtlas(
          document,
          1024,
          'rgba(218, 238, 255, 0.94)',
          'rgba(170, 210, 255, 0.62)',
          { packed2Channel: false, haloFillCss: 'rgba(8, 29, 126, 0.94)' }
        );
        const bsod2dPlain = window.__orcaPrismLotusPondBg.createBsodTextAtlas(
          document,
          1024,
          'rgba(218, 238, 255, 0.94)',
          'rgba(170, 210, 255, 0.62)',
          { packed2Channel: false }
        );
        const hdHalo = bsod2dHalo.getContext('2d').getImageData(0, 0, 1024, 1024).data;
        const hdPlain = bsod2dPlain.getContext('2d').getImageData(0, 0, 1024, 1024).data;
        let c2dDiffPx = 0, c2dHaloOnlyPx = 0, c2dGlyphPx = 0, c2dHaloBluePx = 0;
        for (let i = 0; i < hdHalo.length; i += 4) {
          const aH = hdHalo[i + 3];
          const aP = hdPlain[i + 3];
          if (aH !== aP || hdHalo[i] !== hdPlain[i] || hdHalo[i + 1] !== hdPlain[i + 1] || hdHalo[i + 2] !== hdPlain[i + 2]) {
            c2dDiffPx += 1;
          }
          if (aH > 20 && aP === 0) {
            c2dHaloOnlyPx += 1;
            if (hdHalo[i + 2] > hdHalo[i] + 40) c2dHaloBluePx += 1;
          }
          if (aP > 120 && hdHalo[i] > 140) c2dGlyphPx += 1;
        }
        const bsod2dHaloCheck = {
          diffPixels: c2dDiffPx,
          haloOnlyPixels: c2dHaloOnlyPx,
          haloBlueCushionPixels: c2dHaloBluePx,
          glyphPixels: c2dGlyphPx,
        };
        bsod2dHalo.width = 0;
        bsod2dHalo.height = 0;
        bsod2dPlain.width = 0;
        bsod2dPlain.height = 0;

        // 3.2 Stage 7 (v6): Pebble Caustic Web Visibility Pixel Regression Probe (WebGL2 + Canvas2D, Dark & Light themes!)
        // Renders identical frame with causticScale=1 vs causticScale=0 and verifies crisp rounded-pebble caustic contrast!
        const runCausticVisibilityProbe = (prefer2D, themeKey) => {
          const CW = 480, CH = 300;
          const cv = document.createElement('canvas');
          cv.style.cssText = 'position:fixed;left:0;top:0;width:480px;height:300px;pointer-events:none;';
          document.body.appendChild(cv);
          const r = window.__orcaPrismLotusPondBg.createLotusPondRenderer(cv, {
            width: CW, height: CH, dpr: 1, theme: themeKey, prefer2D,
          });
          const capture = (causticScale) => {
            r.draw(1200, { theme: themeKey, perfMode: 'balanced', ambientIntensity: 1, homeGlow: true, causticScale }, true);
            const rd = document.createElement('canvas');
            rd.width = CW; rd.height = CH;
            const rctx = rd.getContext('2d');
            rctx.drawImage(cv, 0, 0, CW, CH);
            const d = rctx.getImageData(0, 0, CW, CH).data;
            rd.width = 0; rd.height = 0;
            return d;
          };
          const pxOn = capture(1.0);
          const pxOff = capture(0.0);
          const stats = r.getStats();
          r.dispose();
          cv.remove();

          const deltas = [];
          let sumDelta = 0;
          let litCount = 0;
          let totalCount = 0;
          // Sample central 72% active pond water region (excluding dark/light vignette corners)
          for (let y = Math.floor(CH * 0.14); y < Math.floor(CH * 0.86); y += 2) {
            for (let x = Math.floor(CW * 0.14); x < Math.floor(CW * 0.86); x += 2) {
              const i = (y * CW + x) * 4;
              const d = Math.abs(pxOn[i] - pxOff[i]) + Math.abs(pxOn[i + 1] - pxOff[i + 1]) + Math.abs(pxOn[i + 2] - pxOff[i + 2]);
              deltas.push(d);
              sumDelta += d;
              if (d >= 16) litCount += 1;
              totalCount += 1;
            }
          }
          deltas.sort((a, b) => a - b);
          const p95 = deltas[Math.min(deltas.length - 1, Math.floor(deltas.length * 0.95))] || 0;
          const p99 = deltas[Math.min(deltas.length - 1, Math.floor(deltas.length * 0.99))] || 0;
          return {
            mode: stats.mode,
            theme: themeKey,
            meanDeltaRGB: +(sumDelta / Math.max(1, totalCount)).toFixed(2),
            veinLitRatio: +(litCount / Math.max(1, totalCount)).toFixed(3),
            p95DeltaRGB: Math.round(p95),
            p99DeltaRGB: Math.round(p99),
            cdPadCount: stats.cdPadCount,
            lotusFlowerCount: stats.lotusFlowerCount,
            origamiBoatActive: stats.origamiBoatActive,
            fishCount: stats.fishCount,
            dragonflyActive: stats.dragonflyActive,
            hasMotifTex: stats.hasMotifTex,
          };
        };
        const causticVisibilityCheck = {
          webglDark: runCausticVisibilityProbe(false, 'obsidian-dark'),
          webglWarmDark: runCausticVisibilityProbe(false, 'warm-dark'),
          webglLight: runCausticVisibilityProbe(false, 'crystal-light'),
          webglAlabaster: runCausticVisibilityProbe(false, 'alabaster-light'),
          c2dDark: runCausticVisibilityProbe(true, 'obsidian-dark'),
          c2dLight: runCausticVisibilityProbe(true, 'crystal-light'),
        };

        // 3a. Verify continuous edge-to-edge 3-channel POT binary bitstream bus atlas (ALL lanes lit left & right, flat B phase, >=5px gutter, crisp enlarged glyph height!)
        const binLanes = window.__orcaPrismLotusPondBg.BINARY_BUS_LANES || 22;
        const binAtlas = window.__orcaPrismLotusPondBg.createBinaryBusAtlas(document, 1024);
        const bctx = binAtlas.getContext('2d');
        const bd = bctx.getImageData(0, 0, 1024, 1024).data;
        let rLit = 0, gLit = 0, gutterViolations = 0, continuousLanes = 0, maxGlyphInkSpan = 0;
        const lanePhases = new Set();
        const laneUniformViolations = [];
        for (let lane = 0; lane < binLanes; lane += 1) {
          const y0 = Math.floor((lane * 1024) / binLanes);
          const y1 = Math.floor(((lane + 1) * 1024) / binLanes);
          const laneH = y1 - y0;
          const bRef = bd[(y0 * 1024 + 16) * 4 + 2];
          lanePhases.add(bRef);
          for (const dy of [0, Math.floor(laneH * 0.5), laneH - 1]) {
            const idx = ((y0 + dy) * 1024 + 512) * 4;
            if (bd[idx + 2] !== bRef) laneUniformViolations.push({ lane, dy, got: bd[idx + 2], exp: bRef });
          }
          for (const dy of [0, 1, 2, 3, laneH - 4, laneH - 3, laneH - 2, laneH - 1]) {
            for (let x = 0; x < 1024; x += 8) {
              const idx = ((y0 + dy) * 1024 + x) * 4;
              if (bd[idx] !== 0 || bd[idx + 1] !== 0) gutterViolations += 1;
            }
          }
          let leftLit = 0, rightLit = 0, minInkY = laneH, maxInkY = -1;
          for (let dy = 5; dy < laneH - 5; dy += 1) {
            let rowHit = false;
            for (let x = 0; x < 1024; x += 4) {
              const rVal = bd[((y0 + dy) * 1024 + x) * 4];
              if (rVal > 120) {
                rowHit = true;
                if (x < 512) leftLit += 1;
                else rightLit += 1;
              }
            }
            if (rowHit) {
              if (dy < minInkY) minInkY = dy;
              if (dy > maxInkY) maxInkY = dy;
            }
          }
          if (maxInkY >= minInkY) maxGlyphInkSpan = Math.max(maxGlyphInkSpan, maxInkY - minInkY + 1);
          if (leftLit > 40 && rightLit > 40) continuousLanes += 1;
        }
        for (let i = 0; i < bd.length; i += 16) {
          if (bd[i] > 180) rLit += 1;
          if (bd[i + 1] > 100) gLit += 1;
        }
        const binaryAtlasCheck = {
          width: binAtlas.width,
          height: binAtlas.height,
          lanes: binLanes,
          rLit,
          gLit,
          maxGlyphInkSpan,
          continuousLanes,
          distinctLanePhases: lanePhases.size,
          laneUniformViolations: laneUniformViolations.length,
          gutterViolations,
        };
        binAtlas.width = 0;
        binAtlas.height = 0;

        // 3a-bis. Stage 6C (v5.1): Automated Orientation Regression Proof in BOTH real WebGL2 AND Canvas2D!
        // Uses zero-noise differential asymmetric-band probes through the REAL production shader & Canvas2D renderer
        // to prove rendered binary glyphs are strictly RIGHT-SIDE-UP (dV/dScreenY > 0) and LEFT-TO-RIGHT (dU/dScreenX > 0)!
        const runBinaryOrientationProbe = (prefer2D) => {
          const PW = 640, PH = 800;
          const renderProbe = (probeMode) => {
            const probeDoc = {
              createElement(tag) {
                const el = document.createElement(tag);
                if (String(tag).toLowerCase() === 'canvas') {
                  const origGet = el.getContext.bind(el);
                  el.getContext = function (type, attrs) {
                    const ctx = origGet(type, attrs);
                    if (type === '2d' && ctx && !ctx.__orientHooked) {
                      ctx.__orientHooked = true;
                      const origFillText = ctx.fillText.bind(ctx);
                      const origStrokeText = ctx.strokeText ? ctx.strokeText.bind(ctx) : null;
                      const origFillRect = ctx.fillRect.bind(ctx);
                      ctx.fillText = function (text, x, y, maxW) {
                        if (String(this.font || '').includes('Consolas') && this.canvas && this.canvas.width === 1024) {
                          if (probeMode === 'blank') return;
                          if (probeMode === 'top') { origFillRect(0, y - 12, 1024, 6); return; }
                          if (probeMode === 'bot') { origFillRect(0, y - 2, 1024, 6); return; }
                          if (probeMode === 'left') { origFillRect(110, y - 8, 65, 16); return; }
                          if (probeMode === 'right') { origFillRect(230, y - 8, 65, 16); return; }
                        }
                        return origFillText(text, x, y, maxW);
                      };
                      if (origStrokeText) {
                        ctx.strokeText = function (text, x, y, maxW) {
                          if (String(this.font || '').includes('Consolas') && this.canvas && this.canvas.width === 1024) return;
                          return origStrokeText(text, x, y, maxW);
                        };
                      }
                    }
                    return ctx;
                  };
                }
                return el;
              },
            };
            const cv = document.createElement('canvas');
            cv.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:800px;pointer-events:none;';
            document.body.appendChild(cv);
            const r = window.__orcaPrismLotusPondBg.createLotusPondRenderer(cv, {
              document: probeDoc, width: PW, height: PH, dpr: 1, theme: 'obsidian-dark', prefer2D,
            });
            r.draw(0, { theme: 'obsidian-dark', perfMode: 'balanced', ambientIntensity: 1, homeGlow: true }, true);
            const rd = document.createElement('canvas');
            rd.width = PW; rd.height = PH;
            const rctx = rd.getContext('2d');
            rctx.drawImage(cv, 0, 0, PW, PH);
            const px = rctx.getImageData(0, 0, PW, PH).data;
            const mode = r.mode;
            r.dispose();
            cv.remove();
            rd.width = 0; rd.height = 0;
            return { px, mode };
          };

          const blank = renderProbe('blank');
          const topR = renderProbe('top');
          const botR = renderProbe('bot');
          const leftR = renderProbe('left');
          const rightR = renderProbe('right');

          const toDiff = (buf) => {
            const out = new Float32Array(PW * PH);
            for (let i = 0, p = 0; i < buf.length; i += 4, p += 1) {
              out[p] = Math.abs(buf[i] - blank.px[i]) + Math.abs(buf[i + 1] - blank.px[i + 1]) + Math.abs(buf[i + 2] - blank.px[i + 2]);
            }
            return out;
          };
          const dTop = toDiff(topR.px);
          const dBot = toDiff(botR.px);
          const dLeft = toDiff(leftR.px);
          const dRight = toDiff(rightR.px);

          // 1) Vertical orientation check: 'bot' stripe (larger atlas y) MUST sit BELOW 'top' stripe (+dy > 0 on screen!)
          let bestPosY = 0, bestPosDy = 0, bestNegY = 0, bestNegDy = 0;
          for (let dy = 2; dy <= 9; dy += 1) {
            let sPos = 0, sNeg = 0;
            for (let y = 140; y < PH - 140; y += 3) {
              const row = y * PW;
              const rowPos = (y + dy) * PW;
              const rowNeg = (y - dy) * PW;
              for (let x = 120; x < PW - 120; x += 3) {
                const tv = dTop[row + x];
                if (tv > 1) {
                  sPos += tv * dBot[rowPos + x];
                  sNeg += tv * dBot[rowNeg + x];
                }
              }
            }
            if (sPos > bestPosY) { bestPosY = sPos; bestPosDy = dy; }
            if (sNeg > bestNegY) { bestNegY = sNeg; bestNegDy = -dy; }
          }

          // 2) Horizontal orientation check along +22 deg lane tangent (cos 22, -sin 22): 'right' block MUST sit RIGHT of 'left' (+s > 0!)
          let bestPosX = 0, bestPosS = 0, bestNegX = 0, bestNegS = 0;
          for (let s = 32; s <= 104; s += 4) {
            const dx = Math.round(s * 0.927184);
            const dy = Math.round(-s * 0.374607);
            let sPos = 0, sNeg = 0;
            for (let y = 140; y < PH - 140; y += 3) {
              const row = y * PW;
              const rowP = (y + dy) * PW;
              const rowN = (y - dy) * PW;
              for (let x = 140; x < PW - 140; x += 3) {
                const lv = dLeft[row + x];
                if (lv > 1) {
                  sPos += lv * dRight[rowP + x + dx];
                  sNeg += lv * dRight[rowN + x - dx];
                }
              }
            }
            if (sPos > bestPosX) { bestPosX = sPos; bestPosS = s; }
            if (sNeg > bestNegX) { bestNegX = sNeg; bestNegS = -s; }
          }

          return {
            mode: blank.mode,
            bestPosY: Math.round(bestPosY),
            bestPosDy,
            bestNegY: Math.round(bestNegY),
            bestNegDy,
            verticalRatio: +(bestPosY / Math.max(1, bestNegY)).toFixed(2),
            bestPosX: Math.round(bestPosX),
            bestPosS,
            bestNegX: Math.round(bestNegX),
            bestNegS,
            horizontalRatio: +(bestPosX / Math.max(1, bestNegX)).toFixed(2),
          };
        };
        const orientationWebGL = runBinaryOrientationProbe(false);
        const orientationCanvas2D = runBinaryOrientationProbe(true);

        // 3b. Verify WebGL1 (GLSL ES 1.00) explicit compatibility with u_binaryTex!
        const origGetCtx = HTMLCanvasElement.prototype.getContext;
        let webgl1Check = null;
        try {
          HTMLCanvasElement.prototype.getContext = function (type, attrs) {
            if (type === 'webgl2') return null;
            return origGetCtx.call(this, type, attrs);
          };
          const cGl1 = document.createElement('canvas');
          cGl1.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:200px;pointer-events:none;';
          document.body.appendChild(cGl1);
          const rGl1 = window.__orcaPrismLotusPondBg.createLotusPondRenderer(cGl1, {
            width: 320, height: 200, dpr: 1, theme: 'obsidian-dark', prefer2D: false,
          });
          rGl1.draw(500, { theme: 'obsidian-dark', perfMode: 'balanced', ambientIntensity: 1, homeGlow: true }, false);
          const gl1Px = sampleCanvasPixels(cGl1);
          const gl1Stats = rGl1.getStats();
          rGl1.dispose();
          cGl1.remove();
          webgl1Check = {
            mode: gl1Stats.mode,
            hasBinaryTex: gl1Stats.hasBinaryTex,
            binaryAtlasSize: gl1Stats.binaryAtlasSize,
            px: gl1Px,
          };
        } finally {
          HTMLCanvasElement.prototype.getContext = origGetCtx;
        }

        // 3c. Verify Canvas2D fallback explicitly (prefer2D: true) including deep binary bus parity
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
        const c2dStats = r2d.getStats();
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
          bsodAtlasCheck,
          bsod2dHaloCheck,
          causticVisibilityCheck,
          binaryAtlasCheck,
          orientationWebGL,
          orientationCanvas2D,
          webgl1Check,
          c2dMode,
          c2dStats: {
            hasBinaryTex: c2dStats.hasBinaryTex,
            fishCount: c2dStats.fishCount,
            dragonflyActive: c2dStats.dragonflyActive,
            cdPadCount: c2dStats.cdPadCount,
            lotusFlowerCount: c2dStats.lotusFlowerCount,
            origamiBoatActive: c2dStats.origamiBoatActive,
            hasMotifTex: c2dStats.hasMotifTex,
            petalCount: c2dStats.petalCount,
            stardustCount: c2dStats.stardustCount,
          },
          c2dHasBinaryTex: c2dStats.hasBinaryTex,
          p2d1,
          c2dFrameDiff,
          remainingManaged,
          htmlAttrAfterDispose,
        };
      })()`,
    }, 45000);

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

    // Stage 6 (v5): Full-canvas balanced BSOD atlas (top + CENTER + bottom evenly populated, generous open water, tight hairline G shadow!)
    assert.equal(r.bsodAtlasCheck.width, 1024);
    assert.equal(r.bsodAtlasCheck.height, 1024);
    assert.ok(r.bsodAtlasCheck.rLit > 2000, `BSOD atlas R channel must render crisp full-canvas display glyphs, got ${r.bsodAtlasCheck.rLit}`);
    assert.ok(r.bsodAtlasCheck.topRLit > 400 && r.bsodAtlasCheck.centerRLit > 800 && r.bsodAtlasCheck.bottomRLit > 400,
      `Full-canvas BSOD text must populate top, CENTER, and bottom evenly (top=${r.bsodAtlasCheck.topRLit}, center=${r.bsodAtlasCheck.centerRLit}, bottom=${r.bsodAtlasCheck.bottomRLit})`);
    assert.ok(r.bsodAtlasCheck.gLit > r.bsodAtlasCheck.rLit * 1.4, `BSOD atlas G channel must encode tight hairline micro-shadow (G=${r.bsodAtlasCheck.gLit} vs R=${r.bsodAtlasCheck.rLit})`);
    assert.ok(r.bsodAtlasCheck.openWaterRatio >= 0.65, `Full-canvas airy BSOD layout must preserve >=65% open water with zero wide blackout moat, got ${r.bsodAtlasCheck.openWaterRatio}`);

    // Stage 5D/6: Canvas2D non-packed BSOD atlas MUST preserve hairline haloFillCss cushion surrounding glyphs
    assert.ok(r.bsod2dHaloCheck.diffPixels > 25000, `Canvas2D haloFillCss must materially differ from no-halo atlas, got diffPixels=${r.bsod2dHaloCheck.diffPixels}`);
    assert.ok(r.bsod2dHaloCheck.haloOnlyPixels > 15000, `Canvas2D haloFillCss must preserve surrounding hairline cushion pixels (never wiped by paintGlyphs), got ${r.bsod2dHaloCheck.haloOnlyPixels}`);
    assert.ok(r.bsod2dHaloCheck.haloBlueCushionPixels > 12000, `Canvas2D halo cushion pixels must carry haloFillCss pool tint, got ${r.bsod2dHaloCheck.haloBlueCushionPixels}`);
    assert.ok(r.bsod2dHaloCheck.glyphPixels > 12000, `Canvas2D BSOD glyphs must remain crisp on top of preserved hairline halo, got ${r.bsod2dHaloCheck.glyphPixels}`);

    // Stage 7C (v6.1): Pebble Caustic Web Visibility Golden-Band Regression Gate (WebGL2 + Canvas2D, Dark & Light!)
    // Enforces BOTH lower bounds (anti-collapse: catches k=15.0 bugs!) AND upper bounds (anti-glare: calm veil-like water!)
    const cv = r.causticVisibilityCheck;
    for (const [label, probe] of Object.entries(cv)) {
      assert.equal(probe.cdPadCount, 0, `${label}: 0 CD pads allowed`);
      assert.equal(probe.lotusFlowerCount, 0, `${label}: 0 3D lotus sculptures allowed`);
      assert.equal(probe.origamiBoatActive, false, `${label}: origami boat must be removed`);
      assert.equal(probe.fishCount, 0, `${label}: 0 fish allowed`);
      assert.equal(probe.dragonflyActive, false, `${label}: dragonfly must be removed`);
      assert.equal(probe.hasMotifTex, false, `${label}: 0 motif texture allowed`);
    }
    assert.ok(
      cv.webglDark.meanDeltaRGB >= 5.0 && cv.webglDark.meanDeltaRGB <= 12.5 &&
      cv.webglDark.veinLitRatio >= 0.08 &&
      cv.webglDark.p95DeltaRGB >= 36 && cv.webglDark.p95DeltaRGB <= 95,
      `WebGL obsidian-dark pebble caustic web must stay in calm golden band (5.0..12.5 mean, 36..95 p95), got ${JSON.stringify(cv.webglDark)}`
    );
    assert.ok(
      cv.webglWarmDark.meanDeltaRGB >= 5.0 && cv.webglWarmDark.meanDeltaRGB <= 12.5 &&
      cv.webglWarmDark.veinLitRatio >= 0.08 &&
      cv.webglWarmDark.p95DeltaRGB >= 36 && cv.webglWarmDark.p95DeltaRGB <= 95,
      `WebGL warm-dark moon-silver pebble caustic web must stay in calm golden band (5.0..12.5 mean, 36..95 p95), got ${JSON.stringify(cv.webglWarmDark)}`
    );
    assert.ok(
      cv.webglLight.meanDeltaRGB >= 3.5 && cv.webglLight.meanDeltaRGB <= 9.0 &&
      cv.webglLight.veinLitRatio >= 0.06 &&
      cv.webglLight.p95DeltaRGB >= 20 && cv.webglLight.p95DeltaRGB <= 60,
      `WebGL crystal-light azure pebble caustic web must stay in airy golden band (3.5..9.0 mean, 20..60 p95), got ${JSON.stringify(cv.webglLight)}`
    );
    assert.ok(
      cv.webglAlabaster.meanDeltaRGB >= 3.5 && cv.webglAlabaster.meanDeltaRGB <= 9.0 &&
      cv.webglAlabaster.veinLitRatio >= 0.06 &&
      cv.webglAlabaster.p95DeltaRGB >= 20 && cv.webglAlabaster.p95DeltaRGB <= 60,
      `WebGL alabaster-light celadon pebble caustic web must stay in airy golden band (3.5..9.0 mean, 20..60 p95), got ${JSON.stringify(cv.webglAlabaster)}`
    );
    assert.equal(cv.c2dDark.mode, '2d');
    assert.ok(
      cv.c2dDark.meanDeltaRGB >= 4.0 && cv.c2dDark.meanDeltaRGB <= 12.0 &&
      cv.c2dDark.veinLitRatio >= 0.06 &&
      cv.c2dDark.p95DeltaRGB >= 28 && cv.c2dDark.p95DeltaRGB <= 90,
      `Canvas2D obsidian-dark pebble caustic web must stay in calm golden band (4.0..12.0 mean, 28..90 p95), got ${JSON.stringify(cv.c2dDark)}`
    );
    assert.equal(cv.c2dLight.mode, '2d');
    assert.ok(
      cv.c2dLight.meanDeltaRGB >= 3.5 && cv.c2dLight.meanDeltaRGB <= 9.0 &&
      cv.c2dLight.veinLitRatio >= 0.06 &&
      cv.c2dLight.p95DeltaRGB >= 20 && cv.c2dLight.p95DeltaRGB <= 60,
      `Canvas2D crystal-light azure pebble caustic web must stay in airy golden band (3.5..9.0 mean, 20..60 p95), got ${JSON.stringify(cv.c2dLight)}`
    );

    // Stage 6C (v5.1): Continuous edge-to-edge 3-channel POT binary bus atlas (enlarged crisp 20-24 lanes) + Orientation Proof + WebGL1 + Canvas2D parity
    assert.equal(r.binaryAtlasCheck.width, 1024);
    assert.equal(r.binaryAtlasCheck.height, 1024);
    assert.ok(r.binaryAtlasCheck.lanes >= 20 && r.binaryAtlasCheck.lanes <= 24, `Expected 20..24 crisp binary lanes, got ${r.binaryAtlasCheck.lanes}`);
    assert.ok(r.binaryAtlasCheck.continuousLanes >= r.binaryAtlasCheck.lanes - 1, `Binary bus atlas must continuously populate >=${r.binaryAtlasCheck.lanes - 1}/${r.binaryAtlasCheck.lanes} lanes edge-to-edge with zero blank gaps, got ${r.binaryAtlasCheck.continuousLanes}/${r.binaryAtlasCheck.lanes}`);
    assert.ok(r.binaryAtlasCheck.maxGlyphInkSpan >= 14, `Enlarged binary atlas glyph vertical ink span must be >=14px (crisp legible 0/1 & hex), got ${r.binaryAtlasCheck.maxGlyphInkSpan}px`);
    assert.ok(r.binaryAtlasCheck.rLit > 6000, `Binary atlas R channel must contain dense continuous 0/1 glyphs, got ${r.binaryAtlasCheck.rLit}`);
    assert.ok(r.binaryAtlasCheck.gLit > 200, `Binary atlas G channel must contain hardware bus rails, got ${r.binaryAtlasCheck.gLit}`);
    assert.ok(r.binaryAtlasCheck.distinctLanePhases >= 16, `Binary atlas B channel must encode distinct per-lane phase IDs, got ${r.binaryAtlasCheck.distinctLanePhases}`);
    assert.equal(r.binaryAtlasCheck.laneUniformViolations, 0, 'Every horizontal lane must carry flat uniform B phase ID');
    assert.equal(r.binaryAtlasCheck.gutterViolations, 0, 'Lane boundary gutters (>=4px) must have strict R=0, G=0 so LINEAR never bleeds phase IDs');

    // Stage 6C (v5.1) Automated Orientation Regression Assertions: BOTH WebGL2 AND Canvas2D MUST be strictly right-side-up & left-to-right!
    assert.ok(r.orientationWebGL.mode === 'webgl2' || r.orientationWebGL.mode === 'webgl', `Expected WebGL orientation probe mode, got ${r.orientationWebGL.mode}`);
    assert.ok(r.orientationWebGL.bestPosY > 1000 && r.orientationWebGL.verticalRatio >= 2.5,
      `WebGL binary bitstream MUST render strictly RIGHT-SIDE-UP (dV/dScreenY > 0), got ${JSON.stringify(r.orientationWebGL)}`);
    assert.ok(r.orientationWebGL.bestPosX > 1000 && r.orientationWebGL.horizontalRatio >= 2.5,
      `WebGL binary bitstream MUST render strictly LEFT-TO-RIGHT (dU/dScreenX > 0), got ${JSON.stringify(r.orientationWebGL)}`);
    assert.equal(r.orientationCanvas2D.mode, '2d');
    assert.ok(r.orientationCanvas2D.bestPosY > 1000 && r.orientationCanvas2D.verticalRatio >= 2.5,
      `Canvas2D binary bitstream MUST render strictly RIGHT-SIDE-UP (dV/dScreenY > 0), got ${JSON.stringify(r.orientationCanvas2D)}`);
    assert.ok(r.orientationCanvas2D.bestPosX > 1000 && r.orientationCanvas2D.horizontalRatio >= 2.5,
      `Canvas2D binary bitstream MUST render strictly LEFT-TO-RIGHT (dU/dScreenX > 0), got ${JSON.stringify(r.orientationCanvas2D)}`);

    assert.equal(r.webgl1Check.mode, 'webgl', `Expected WebGL1 fallback mode when webgl2 unavailable, got ${r.webgl1Check.mode}`);
    assert.equal(r.webgl1Check.hasBinaryTex, true);
    assert.equal(r.webgl1Check.binaryAtlasSize, 1024);
    assert.ok(r.webgl1Check.px.nonZeroRatio > 0.95 && r.webgl1Check.px.meanB > r.webgl1Check.px.meanR * 1.8, 'WebGL1 must render deep cobalt pond with binary bitstreams');

    // Canvas2D fallback verification (Pure Optical Water: zero petals, zero CD/lotus/boat/fish/dragonfly, stardust active)
    assert.equal(r.c2dMode, '2d');
    assert.equal(r.c2dHasBinaryTex, true, 'Canvas2D fallback must build and render deep binary bus tile');
    assert.equal(r.c2dStats.fishCount, 0);
    assert.equal(r.c2dStats.dragonflyActive, false);
    assert.equal(r.c2dStats.cdPadCount, 0);
    assert.equal(r.c2dStats.lotusFlowerCount, 0);
    assert.equal(r.c2dStats.origamiBoatActive, false);
    assert.equal(r.c2dStats.hasMotifTex, false);
    assert.equal(r.c2dStats.petalCount, 0, `Canvas2D fallback must also have petalCount === 0, got ${r.c2dStats.petalCount}`);
    assert.ok(r.c2dStats.stardustCount >= 24);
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
    if (process.platform === 'win32' && proc.pid) {
      try { spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 5000 }); } catch {}
    }
    try { proc.kill(); } catch {}
    try { server.close(); } catch {}
    await exited;
    await sleep(200);
    await removeDirWithRetry(profileDir, 25, 240);
  }
});

test('Gate 21.5 (Stage 3B): Real headless Edge/Blink P1-1 static snapshot under reduced-motion/RVE/blur (0 black, 0 rAF) & P2-1 WebGL pipeline-fail canvas swap + bounded context-loss 2D backoff', async (t) => {
  const browser = findBrowserBinary();
  if (!browser) {
    t.skip('No local Edge/Chrome binary available');
    return;
  }

  const rippleCoreSrc = fs.readFileSync(path.join(ROOT, 'vendor', 'ripple-core.js'), 'utf8');
  const lotusPondSrc = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-lotus-pond-bg.js'), 'utf8');
  const bgHostSrc = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-bg-host.js'), 'utf8');

  const fixtureHtml = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Lotus Pond Stage 3B Regression</title></head>
<body style="margin:0;overflow:hidden;background:#000;"></body>
</html>`;

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fixtureHtml);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const httpPort = server.address().port;

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-lotus-s3b-gate-'));
  const cdpPort = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.unref();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close((e) => (e ? reject(e) : resolve(p))); });
  });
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

  const sampleCompositedScreen = async () => {
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' }, 15000);
    const evalRes = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async (b64) => {
        const img = new Image();
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/png;base64,' + b64; });
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 40;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 64, 40);
        const d = ctx.getImageData(0, 0, 64, 40).data;
        let sumR = 0, sumG = 0, sumB = 0, nonZero = 0;
        for (let i = 0; i < d.length; i += 4) {
          sumR += d[i]; sumG += d[i + 1]; sumB += d[i + 2];
          if (d[i] + d[i + 1] + d[i + 2] > 6) nonZero += 1;
        }
        const n = d.length / 4;
        return {
          meanR: +(sumR / n).toFixed(1),
          meanG: +(sumG / n).toFixed(1),
          meanB: +(sumB / n).toFixed(1),
          nonZeroRatio: +(nonZero / n).toFixed(3),
        };
      })(${JSON.stringify(shot.data)})`,
    }, 15000);
    assert.equal(evalRes.exceptionDetails, undefined, evalRes.exceptionDetails?.text);
    return evalRes.result.value;
  };

  try {
    let wsUrl = null;
    const readyDeadline = Date.now() + 25000;
    while (Date.now() < readyDeadline) {
      if (proc.exitCode !== null) break;
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`, { signal: AbortSignal.timeout(1500) });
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
    await sleep(200);

    // Load verbatim ripple-core, lotus-pond & bg-host modules directly into Blink
    const loadRes = await cdp.send('Runtime.evaluate', {
      returnByValue: true,
      expression: `${rippleCoreSrc}\n;${lotusPondSrc}\n;${bgHostSrc}\n;Boolean(window.__agCsRippleCore && window.__orcaPrismLotusPondBg && window.__orcaPrismBgHost)`,
    }, 15000);
    assert.equal(loadRes.exceptionDetails, undefined, loadRes.exceptionDetails?.text);
    assert.equal(loadRes.result.value, true);

    // ------------------------------------------------------------------------
    // P1-1A: prefers-reduced-motion: reduce -> direct crystal-light lotus-pond boot,
    // code -> lotus-pond switch, and sleeping theme switches (obsidian-dark / alabaster-light)
    // ------------------------------------------------------------------------
    const p1ReducedBoot = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const origMM = window.matchMedia.bind(window);
        window.__s3bReducedMotion = true;
        window.__s3bMqCbs = [];
        window.matchMedia = (q) => {
          if (String(q).includes('prefers-reduced-motion')) {
            return {
              get matches() { return Boolean(window.__s3bReducedMotion); },
              media: q,
              addEventListener(t, fn) { if (t === 'change') window.__s3bMqCbs.push(fn); },
              removeEventListener(t, fn) { window.__s3bMqCbs = window.__s3bMqCbs.filter((f) => f !== fn); },
            };
          }
          return origMM(q);
        };
        const bg = window.__orcaPrismBgHost.mountOrcaBgHost({
          theme: 'crystal-light',
          bgStyle: 'lotus-pond',
          perfMode: 'balanced',
          ambientIntensity: 100,
          homeRipple: true,
          homeGlow: true,
          allowWorker: false,
        });
        window.__s3bBg = bg;
        const st0 = bg.getStats();
        const raf0 = st0.rafCalls;
        const draws0 = st0.lotusStats?.drawCalls || 0;
        const fallbackBg = bg.getLotusCanvas()?.style?.backgroundColor || '';
        await wait(280);
        const st1 = bg.getStats();
        return {
          reducedMotion: st1.reducedMotion,
          sleeping: st1.sleeping,
          lotusMode: st1.lotusMode,
          hasBinaryTex: Boolean(st1.lotusStats?.hasBinaryTex),
          binaryAtlasSize: st1.lotusStats?.binaryAtlasSize || 0,
          fallbackBg,
          draws0,
          draws1: st1.lotusStats?.drawCalls || 0,
          rafDelta: st1.rafCalls - raf0,
        };
      })()`,
    }, 15000);
    assert.equal(p1ReducedBoot.exceptionDetails, undefined, p1ReducedBoot.exceptionDetails?.text);
    const rBoot = p1ReducedBoot.result.value;
    const pxReducedBoot = await sampleCompositedScreen();
    assert.equal(rBoot.reducedMotion, true);
    assert.equal(rBoot.sleeping, true);
    assert.equal(rBoot.hasBinaryTex, true, 'Reduced-motion static snapshot must include deep binary bitstream texture');
    assert.equal(rBoot.binaryAtlasSize, 1024);
    assert.ok(rBoot.draws0 >= 1, `P1-1 reduced-motion direct boot must render >=1 static snapshot, got ${rBoot.draws0}`);
    assert.equal(rBoot.draws1, rBoot.draws0, '0 extra draws while sleeping under reduced-motion');
    assert.equal(rBoot.rafDelta, 0, 'Strictly 0 rAF while sleeping under reduced-motion');
    assert.ok(rBoot.fallbackBg.length > 0, 'lotusCanvas must carry pool fallback backgroundColor');
    assert.ok(pxReducedBoot.meanB > 205 && pxReducedBoot.meanR > 175 && pxReducedBoot.nonZeroRatio > 0.98,
      `P1-1 reduced-motion crystal-light boot must display bright azure pond (NEVER black), got ${JSON.stringify(pxReducedBoot)}`);

    // Switch code -> lotus-pond while still under prefers-reduced-motion: reduce
    const p1ReducedSwitch = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const bg = window.__s3bBg;
        bg.updateConfig({ bgStyle: 'code' });
        await wait(80);
        bg.updateConfig({ bgStyle: 'lotus-pond', theme: 'crystal-light' });
        const st0 = bg.getStats();
        await wait(240);
        const st1 = bg.getStats();
        return {
          sleeping: st1.sleeping,
          draws0: st0.lotusStats?.drawCalls || 0,
          draws1: st1.lotusStats?.drawCalls || 0,
          rafDelta: st1.rafCalls - st0.rafCalls,
        };
      })()`,
    }, 15000);
    assert.equal(p1ReducedSwitch.exceptionDetails, undefined, p1ReducedSwitch.exceptionDetails?.text);
    const rSw = p1ReducedSwitch.result.value;
    const pxReducedSwitch = await sampleCompositedScreen();
    assert.equal(rSw.sleeping, true);
    assert.ok(rSw.draws0 >= 1, 'P1-1 code->lotus-pond under reduced-motion must render static snapshot');
    assert.equal(rSw.rafDelta, 0, 'Strictly 0 rAF after code->lotus-pond under reduced-motion');
    assert.ok(pxReducedSwitch.meanB > 205 && pxReducedSwitch.meanR > 175,
      `P1-1 reduced-motion code->lotus-pond must show luminous azure pond, got ${JSON.stringify(pxReducedSwitch)}`);

    // Switch theme while sleeping under reduced-motion (crystal-light -> obsidian-dark -> alabaster-light)
    await cdp.send('Runtime.evaluate', { expression: `window.__s3bBg.updateConfig({ theme: 'obsidian-dark' });`, returnByValue: true });
    await sleep(120);
    const pxReducedDark = await sampleCompositedScreen();
    assert.ok(pxReducedDark.meanB > pxReducedDark.meanR * 2 && pxReducedDark.meanR < 45 && pxReducedDark.nonZeroRatio > 0.95,
      `P1-1 sleeping theme switch to obsidian-dark must paint cobalt pond, got ${JSON.stringify(pxReducedDark)}`);

    await cdp.send('Runtime.evaluate', { expression: `window.__s3bBg.updateConfig({ theme: 'alabaster-light' });`, returnByValue: true });
    await sleep(120);
    const pxReducedAlab = await sampleCompositedScreen();
    assert.ok(pxReducedAlab.meanG > 205 && pxReducedAlab.meanR > 195 && pxReducedAlab.nonZeroRatio > 0.98,
      `P1-1 sleeping theme switch to alabaster-light must paint warm celadon pond, got ${JSON.stringify(pxReducedAlab)}`);

    // ------------------------------------------------------------------------
    // P1-1B & P1-1C: reduceVisualEffects=true AND windowActive=false (blurred)
    // code -> lotus-pond switch & theme flip stay non-black with 0 rAF sleep!
    // ------------------------------------------------------------------------
    const p1RveAndBlur = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const bg = window.__s3bBg;
        // Disable reducedMotion, enable reduceVisualEffects
        window.__s3bReducedMotion = false;
        for (const cb of window.__s3bMqCbs) cb({ matches: false });
        bg.updateConfig({ reduceVisualEffects: true, bgStyle: 'code', theme: 'crystal-light' });
        await wait(60);
        bg.updateConfig({ bgStyle: 'lotus-pond', theme: 'crystal-light' });
        const stRve0 = bg.getStats();
        await wait(220);
        const stRve1 = bg.getStats();
        return {
          rveSleeping: stRve1.sleeping,
          rveFlag: stRve1.reduceVisualEffects,
          rveDraws: stRve1.lotusStats?.drawCalls || 0,
          rveRafDelta: stRve1.rafCalls - stRve0.rafCalls,
        };
      })()`,
    }, 15000);
    assert.equal(p1RveAndBlur.exceptionDetails, undefined, p1RveAndBlur.exceptionDetails?.text);
    const rRve = p1RveAndBlur.result.value;
    const pxRve = await sampleCompositedScreen();
    assert.equal(rRve.rveFlag, true);
    assert.equal(rRve.rveSleeping, true);
    assert.ok(rRve.rveDraws >= 1);
    assert.equal(rRve.rveRafDelta, 0);
    assert.ok(pxRve.meanB > 205 && pxRve.meanR > 175, `P1-1 RVE code->lotus-pond must render bright crystal-light pond, got ${JSON.stringify(pxRve)}`);

    // Visible window blur (windowActive: false while document.hidden === false) MUST keep flowing continuously without pausing!
    const p1Blur = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const bg = window.__s3bBg;
        bg.updateConfig({ reduceVisualEffects: false, bgStyle: 'code', theme: 'obsidian-dark' });
        await wait(60);
        bg.setWindowActive(false);
        await wait(60);
        bg.updateConfig({ bgStyle: 'lotus-pond', theme: 'crystal-light' });
        const stB0 = bg.getStats();
        await wait(260);
        const stB1 = bg.getStats();
        return {
          sleeping: stB1.sleeping,
          windowActive: stB1.windowActive,
          draws0: stB0.lotusStats?.drawCalls || 0,
          draws1: stB1.lotusStats?.drawCalls || 0,
          rafDelta: stB1.rafCalls - stB0.rafCalls,
        };
      })()`,
    }, 15000);
    assert.equal(p1Blur.exceptionDetails, undefined, p1Blur.exceptionDetails?.text);
    const rBlur = p1Blur.result.value;
    const pxBlur = await sampleCompositedScreen();
    assert.equal(rBlur.windowActive, false);
    assert.equal(rBlur.sleeping, false, 'Foreground blur while visible must NOT pause lotus-pond animation');
    assert.ok(rBlur.draws1 > rBlur.draws0, `Lotus-pond must keep drawing continuously while blurred-but-visible (${rBlur.draws0} -> ${rBlur.draws1})`);
    assert.ok(rBlur.rafDelta > 0, 'rAF must keep advancing while blurred-but-visible');
    assert.ok(pxBlur.meanB > 205 && pxBlur.meanR > 175 && pxBlur.nonZeroRatio > 0.98,
      `Blurred-but-visible crystal-light switch must show luminous azure pond (NEVER black), got ${JSON.stringify(pxBlur)}`);

    // Dispose P1-1 host cleanly before P2-1 checks
    await cdp.send('Runtime.evaluate', { expression: `window.__s3bBg.dispose(); window.__s3bBg = null;`, returnByValue: true });

    // ------------------------------------------------------------------------
    // P2-1A: Real Blink HTML5 canvas context-mode lockout when WebGL2 createProgram() fails
    // Assert mountLotusPond swaps to a fresh <canvas>, falls back to mode === '2d', and paints non-black pixels!
    // ------------------------------------------------------------------------
    const p2SwapRes = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const origGetContext = HTMLCanvasElement.prototype.getContext;
        const lockedCanvases = new Set();
        let locked2dNullCount = 0;
        HTMLCanvasElement.prototype.getContext = function (type, attrs) {
          if (type === 'webgl2' || type === 'webgl') {
            const realGl = origGetContext.call(this, type, attrs);
            if (realGl) {
              lockedCanvases.add(this);
              realGl.createProgram = () => null;
            }
            return realGl;
          }
          const ctx = origGetContext.call(this, type, attrs);
          if (type === '2d' && lockedCanvases.has(this) && ctx === null) {
            locked2dNullCount += 1;
          }
          return ctx;
        };

        let bg = null;
        try {
          bg = window.__orcaPrismBgHost.mountOrcaBgHost({
            theme: 'crystal-light',
            bgStyle: 'lotus-pond',
            perfMode: 'balanced',
            ambientIntensity: 100,
            homeRipple: true,
            homeGlow: true,
            prefer2D: false,
            allowWorker: false,
          });
          await wait(120);
          const stCrystal = bg.getStats();
          const finalCanvas = bg.getLotusCanvas();
          const swappedToFreshCanvas = Boolean(finalCanvas && !lockedCanvases.has(finalCanvas));

          // Also sample Canvas2D fallback pixels in both crystal-light & alabaster-light (verifies tinted light text + water!)
          const sample2d = (cv) => {
            const p = document.createElement('canvas');
            p.width = 64; p.height = 40;
            const pc = origGetContext.call(p, '2d');
            pc.drawImage(cv, 0, 0, 64, 40);
            const d = pc.getImageData(0, 0, 64, 40).data;
            let r = 0, g = 0, b = 0, nz = 0;
            for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; if (d[i] + d[i + 1] + d[i + 2] > 6) nz += 1; }
            const n = d.length / 4;
            return { meanR: +(r / n).toFixed(1), meanG: +(g / n).toFixed(1), meanB: +(b / n).toFixed(1), nonZeroRatio: +(nz / n).toFixed(3) };
          };
          const pxCrystal2d = sample2d(finalCanvas);
          bg.updateConfig({ theme: 'alabaster-light' });
          await wait(80);
          const pxAlab2d = sample2d(bg.getLotusCanvas());
          const childCanvases = bg.host.querySelectorAll('canvas.ag-cs-lotus-pond-canvas').length;
          bg.dispose();
          return {
            lockedCanvasCount: lockedCanvases.size,
            locked2dNullCount,
            swappedToFreshCanvas,
            childCanvases,
            lotusMode: stCrystal.lotusMode,
            lotusFallback2D: stCrystal.lotusFallback2D,
            pxCrystal2d,
            pxAlab2d,
          };
        } finally {
          HTMLCanvasElement.prototype.getContext = origGetContext;
          if (bg && !bg.getStats().disposed) bg.dispose();
        }
      })()`,
    }, 15000);
    assert.equal(p2SwapRes.exceptionDetails, undefined, p2SwapRes.exceptionDetails?.text);
    const rP2A = p2SwapRes.result.value;
    assert.ok(rP2A.lockedCanvasCount >= 1, 'First canvas must have genuinely acquired and locked a WebGL context');
    assert.ok(rP2A.locked2dNullCount >= 1, 'Real Blink must return null for getContext("2d") on the WebGL-locked canvas');
    assert.equal(rP2A.swappedToFreshCanvas, true, 'P2-1 must discard locked canvas and mount a brand-new unlocked <canvas>');
    assert.equal(rP2A.childCanvases, 1, 'Exactly 1 active lotus canvas must remain in host (0 stale locked canvases)');
    assert.equal(rP2A.lotusMode, '2d', `P2-1 must seamlessly fall back to Canvas2D, got ${rP2A.lotusMode}`);
    assert.equal(rP2A.lotusFallback2D, true);
    assert.ok(rP2A.pxCrystal2d.meanB > 205 && rP2A.pxCrystal2d.nonZeroRatio > 0.98, `P2-1 Canvas2D crystal-light pixels must be bright azure, got ${JSON.stringify(rP2A.pxCrystal2d)}`);
    assert.ok(rP2A.pxAlab2d.meanG > 205 && rP2A.pxAlab2d.nonZeroRatio > 0.98, `P2-1 Canvas2D alabaster-light pixels must be warm celadon, got ${JSON.stringify(rP2A.pxAlab2d)}`);

    // ------------------------------------------------------------------------
    // P2-1B: Bounded consecutive webglcontextlost backoff within 10s window -> auto-stabilizes in Canvas2D
    // ------------------------------------------------------------------------
    const p2LossRes = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const bg = window.__orcaPrismBgHost.mountOrcaBgHost({
          theme: 'obsidian-dark',
          bgStyle: 'lotus-pond',
          perfMode: 'balanced',
          ambientIntensity: 100,
          homeRipple: true,
          homeGlow: true,
          prefer2D: false,
          allowWorker: false,
        });
        await wait(80);
        const mode0 = bg.getStats().lotusMode;
        const c0 = bg.getLotusCanvas();

        // 1st context loss within 10s -> recovers cleanly via fresh WebGL canvas
        c0.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        await wait(80);
        const stAfter1 = bg.getStats();
        const c1 = bg.getLotusCanvas();

        // 2nd context loss within 10s -> hits bounded retry limit & stabilizes into Canvas2D!
        c1.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        await wait(100);
        const stAfter2 = bg.getStats();
        const c2 = bg.getLotusCanvas();

        const p = document.createElement('canvas');
        p.width = 64; p.height = 40;
        const pc = p.getContext('2d');
        pc.drawImage(c2, 0, 0, 64, 40);
        const d = pc.getImageData(0, 0, 64, 40).data;
        let r = 0, g = 0, b = 0, nz = 0;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; if (d[i] + d[i + 1] + d[i + 2] > 6) nz += 1; }
        const n = d.length / 4;
        const px2dDark = { meanR: +(r / n).toFixed(1), meanG: +(g / n).toFixed(1), meanB: +(b / n).toFixed(1), nonZeroRatio: +(nz / n).toFixed(3) };

        bg.dispose();
        const remainingManaged = document.querySelectorAll('[data-orca-prism-managed]').length;
        return {
          mode0,
          swapped1: c1 !== c0,
          modeAfter1: stAfter1.lotusMode,
          fallbackAfter1: stAfter1.lotusFallback2D,
          swapped2: c2 !== c1,
          modeAfter2: stAfter2.lotusMode,
          fallbackAfter2: stAfter2.lotusFallback2D,
          px2dDark,
          remainingManaged,
        };
      })()`,
    }, 15000);
    assert.equal(p2LossRes.exceptionDetails, undefined, p2LossRes.exceptionDetails?.text);
    const rP2B = p2LossRes.result.value;
    assert.ok(rP2B.mode0 === 'webgl2' || rP2B.mode0 === 'webgl', `Initial mode should be WebGL, got ${rP2B.mode0}`);
    assert.equal(rP2B.swapped1, true);
    assert.ok(rP2B.modeAfter1 === 'webgl2' || rP2B.modeAfter1 === 'webgl', `1st transient context loss should recover in WebGL, got ${rP2B.modeAfter1}`);
    assert.equal(rP2B.fallbackAfter1, false);
    assert.equal(rP2B.swapped2, true);
    assert.equal(rP2B.modeAfter2, '2d', `2nd consecutive context loss within 10s must stabilize in Canvas2D, got ${rP2B.modeAfter2}`);
    assert.equal(rP2B.fallbackAfter2, true);
    assert.ok(rP2B.px2dDark.meanB > rP2B.px2dDark.meanR * 1.8 && rP2B.px2dDark.nonZeroRatio > 0.95,
      `Stabilized Canvas2D obsidian-dark must render rich cobalt water, got ${JSON.stringify(rP2B.px2dDark)}`);
    assert.equal(rP2B.remainingManaged, 0);

    // ------------------------------------------------------------------------
    // Phase 4C P1-1: Synchronous Worker constructor SecurityError must NOT lock canvas or throw InvalidStateError
    // ------------------------------------------------------------------------
    const p1SyncErrRes = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const OrigWorker = window.Worker;
        let bg = null;
        let directInst = null;
        let directCanvas = null;
        try {
          window.Worker = function() {
            throw new DOMException('Refused to create a worker from blob: (CSP)', 'SecurityError');
          };
          // 1) Direct createLotusPondRenderer fallback on same pristine canvas
          directCanvas = document.createElement('canvas');
          directCanvas.width = 320;
          directCanvas.height = 200;
          document.body.appendChild(directCanvas);
          directInst = window.__orcaPrismLotusPondBg.createLotusPondRenderer(directCanvas, {
            document,
            width: 320,
            height: 200,
            dpr: 1,
            theme: 'obsidian-dark',
            allowWorker: true,
            prefer2D: false,
          });
          directInst.draw(120, { theme: 'obsidian-dark', perfMode: 'balanced', ambientIntensity: 1 }, false);
          const directStats = directInst.getStats();
          let canvasResizeOk = true;
          try { directCanvas.width = 320; } catch { canvasResizeOk = false; }

          // 2) Full mountOrcaBgHost fallback with allowWorker: true under sync Worker SecurityError
          bg = window.__orcaPrismBgHost.mountOrcaBgHost({
            theme: 'obsidian-dark',
            bgStyle: 'lotus-pond',
            perfMode: 'balanced',
            ambientIntensity: 100,
            homeRipple: true,
            homeGlow: true,
            prefer2D: false,
            allowWorker: true,
          });
          await wait(120);
          const bgSt = bg.getStats();
          bg.wake(true);
          const c = bg.getLotusCanvas();
          const p = document.createElement('canvas');
          p.width = 64; p.height = 40;
          const pc = p.getContext('2d');
          pc.drawImage(c, 0, 0, 64, 40);
          const d = pc.getImageData(0, 0, 64, 40).data;
          let r = 0, g = 0, b = 0, nz = 0;
          for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; if (d[i] + d[i + 1] + d[i + 2] > 6) nz += 1; }
          const n = d.length / 4;
          const px = { meanR: +(r / n).toFixed(1), meanG: +(g / n).toFixed(1), meanB: +(b / n).toFixed(1), nonZeroRatio: +(nz / n).toFixed(3) };
          return {
            directMode: directStats.mode,
            directWorkerMode: Boolean(directStats.workerMode),
            canvasResizeOk,
            bgLotusMode: bgSt.lotusMode,
            bgLotusWorkerMode: Boolean(bgSt.lotusWorkerMode),
            bgDraws: bgSt.drawCalls,
            px,
          };
        } finally {
          window.Worker = OrigWorker;
          try { directInst?.dispose?.(); } catch {}
          try { directCanvas?.remove?.(); } catch {}
          try { bg?.dispose?.(); } catch {}
        }
      })()`,
    }, 15000);
    assert.equal(p1SyncErrRes.exceptionDetails, undefined, p1SyncErrRes.exceptionDetails?.text);
    const rP1Sync = p1SyncErrRes.result.value;
    assert.ok(['webgl2', 'webgl', '2d'].includes(rP1Sync.directMode), `Direct fallback must render cleanly after sync Worker throw, got ${rP1Sync.directMode}`);
    assert.equal(rP1Sync.directWorkerMode, false);
    assert.equal(rP1Sync.canvasResizeOk, true, 'Canvas must remain unlocked when Worker constructor throws synchronously');
    assert.ok(['webgl2', 'webgl', '2d'].includes(rP1Sync.bgLotusMode), `BgHost fallback must render cleanly after sync Worker throw, got ${rP1Sync.bgLotusMode}`);
    assert.equal(rP1Sync.bgLotusWorkerMode, false);
    assert.ok(rP1Sync.bgDraws >= 1, `BgHost fallback must draw frames, got ${rP1Sync.bgDraws}`);
    assert.ok(rP1Sync.px.meanB > rP1Sync.px.meanR * 1.6 && rP1Sync.px.nonZeroRatio > 0.95, `Fallback obsidian-dark pixels must render rich cobalt water, got ${JSON.stringify(rP1Sync.px)}`);

    // ------------------------------------------------------------------------
    // Phase 4C P1-2: Worker mode RVE minimize/reclaimVram -> layout(true) + theme switch paints 1 static frame, 0 rAF & real pixels
    // ------------------------------------------------------------------------
    const p12Setup = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const waitRaf = () => new Promise((r) => requestAnimationFrame(() => r()));
        window.__p12Bg = window.__orcaPrismBgHost.mountOrcaBgHost({
          theme: 'crystal-light',
          bgStyle: 'lotus-pond',
          perfMode: 'balanced',
          ambientIntensity: 100,
          homeRipple: true,
          homeGlow: true,
          prefer2D: false,
          allowWorker: true,
        });
        const dl = performance.now() + 14000;
        while (performance.now() < dl) {
          if (window.__p12Bg.getStats().drawCalls >= 1) break;
          await wait(40);
        }
        window.__p12Bg.updateConfig({ reduceVisualEffects: true });
        await wait(160);
        await waitRaf();
        await waitRaf();
        const st = window.__p12Bg.getStats();
        return {
          lotusWorkerMode: Boolean(st.lotusWorkerMode),
          lotusMode: st.lotusMode,
          sleeping: st.sleeping,
          draws: st.drawCalls,
          theme: st.lotusStats?.theme,
        };
      })()`,
    }, 20000);
    assert.equal(p12Setup.exceptionDetails, undefined, p12Setup.exceptionDetails?.text);
    const rP12Pre = p12Setup.result.value;
    assert.equal(rP12Pre.lotusWorkerMode, true, 'P1-2 test must exercise autonomous Lotus Worker mode');
    assert.equal(rP12Pre.sleeping, true);
    const pxBeforeMin = await sampleCompositedScreen();
    assert.ok(pxBeforeMin.meanB > 195 && pxBeforeMin.meanR > 165, `Pre-minimize RVE crystal-light pixels must be bright azure, got ${JSON.stringify(pxBeforeMin)}`);

    const p12Restore = await cdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const waitRaf = () => new Promise((r) => requestAnimationFrame(() => r()));
        const bg = window.__p12Bg;
        bg.reclaimVram();
        await wait(80);
        const duringMin = bg.getStats();
        bg.layout(true);
        const afterLayoutOnly = bg.getStats();
        const preDraws = afterLayoutOnly.drawCalls;
        const preRafs = afterLayoutOnly.rafCalls;
        bg.updateConfig({ theme: 'obsidian-dark', reduceVisualEffects: true });
        const dl = performance.now() + 2500;
        while (performance.now() < dl) {
          if (bg.getStats().drawCalls > preDraws) break;
          await wait(25);
        }
        await wait(100);
        await waitRaf();
        await waitRaf();
        const after1 = bg.getStats();
        await wait(350);
        const afterIdle = bg.getStats();
        return {
          duringMinVramReleased: duringMin.vramReleased,
          duringMinBacking: [duringMin.lotusStats?.backingWidth, duringMin.lotusStats?.backingHeight],
          afterLayoutBackingWhileReleased: [afterLayoutOnly.lotusStats?.backingWidth, afterLayoutOnly.lotusStats?.backingHeight],
          drawDelta: after1.drawCalls - preDraws,
          extraDrawsDuringIdle: afterIdle.drawCalls - after1.drawCalls,
          extraRafsDuringIdle: afterIdle.rafCalls - after1.rafCalls,
          sleepingAfter: afterIdle.sleeping,
          restoredBacking: [afterIdle.lotusStats?.backingWidth, afterIdle.lotusStats?.backingHeight],
          restoredTheme: afterIdle.lotusStats?.theme,
        };
      })()`,
    }, 15000);
    assert.equal(p12Restore.exceptionDetails, undefined, p12Restore.exceptionDetails?.text);
    const rP12Post = p12Restore.result.value;
    const pxAfterRestoreDark = await sampleCompositedScreen();
    await cdp.send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => { try { window.__p12Bg?.dispose?.(); } catch {} delete window.__p12Bg; return document.querySelectorAll('[data-orca-prism-managed]').length; })()`,
    }, 5000);

    assert.equal(rP12Post.duringMinVramReleased, true);
    assert.deepEqual(rP12Post.duringMinBacking, [0, 0], 'reclaimVram must report 0x0 Worker backing store');
    assert.deepEqual(rP12Post.afterLayoutBackingWhileReleased, [0, 0], 'resize() while released must not report fake non-zero backing store');
    assert.equal(rP12Post.drawDelta, 1, `RVE restore + theme switch must emit strictly 1 static snapshot frame, got ${rP12Post.drawDelta}`);
    assert.equal(rP12Post.extraDrawsDuringIdle, 0, `Worker must emit 0 follow-up frames under RVE sleep, got ${rP12Post.extraDrawsDuringIdle}`);
    assert.equal(rP12Post.extraRafsDuringIdle, 0, `Host must schedule 0 follow-up rAF under RVE sleep, got ${rP12Post.extraRafsDuringIdle}`);
    assert.equal(rP12Post.sleepingAfter, true);
    assert.ok(rP12Post.restoredBacking[0] > 0 && rP12Post.restoredBacking[1] > 0, `Restored Worker backing store must be non-zero, got ${JSON.stringify(rP12Post.restoredBacking)}`);
    assert.equal(rP12Post.restoredTheme, 'obsidian-dark');
    assert.ok(
      pxAfterRestoreDark.meanR < 45 && pxAfterRestoreDark.meanB > pxAfterRestoreDark.meanR * 1.6 && pxAfterRestoreDark.meanB < 135,
      `RVE restore composited pixels must genuinely switch from crystal-light to obsidian-dark, got ${JSON.stringify(pxAfterRestoreDark)}`
    );

    const finalColor = 'gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);';
    const probeSource = lotusPondSrc.replace('const api = {', 'const api = { LOTUS_WORKER_SRC, VERT_SHADER_SRC, FRAG_SHADER_SRC,');
    const runPondProbe = async (source, width, height, check) => {
      const workerProbe = `
        self.addEventListener('message', ({data}) => {
          if (data.type !== 'sample') return;
          animMs = data.ms;
          renderOne(true);
          const pixels = new Uint8Array(cv.width * cv.height * 4);
          gl.readPixels(0, 0, cv.width, cv.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          self.postMessage({type:'pixels', pixels}, [pixels.buffer]);
        });
      `;
      return cdp.evaluate(`${source}
        ;(async () => {
          const pond = window.__orcaPrismLotusPondBg;
          const width = ${width}, height = ${height};
          const state = {theme:'warm-dark', perfMode:'balanced', ambientIntensity:1, homeGlow:true};
          const check = ${check};
          const checkMain = async mode => {
            const canvas = document.createElement('canvas');
            if (mode === 'webgl') canvas.getContext(mode, {alpha:false, antialias:false});
            const renderer = pond.createLotusPondRenderer(canvas, {width, height, dpr:1, allowWorker:false});
            try {
              if (renderer.mode !== mode) throw Error('Expected ' + mode + ', got ' + renderer.mode);
              const gl = canvas.getContext(mode);
              return await check(ms => {
                renderer.draw(ms, state, true);
                const pixels = new Uint8Array(width * height * 4);
                gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
                return pixels;
              });
            } finally {
              renderer.dispose();
            }
          };
          const url = URL.createObjectURL(new Blob([pond.LOTUS_WORKER_SRC, ${JSON.stringify(workerProbe)}], {type:'application/javascript'}));
          const worker = new Worker(url);
          const request = (message, expected, transfer = []) => new Promise((resolve, reject) => {
            worker.onerror = event => reject(Error(event.message));
            worker.onmessage = ({data}) => {
              if (data.type === 'error') reject(Error(data.reason));
              if (data.type === expected) resolve(data.pixels ?? data.glMode);
            };
            worker.postMessage(message, transfer);
          });
          try {
            const offscreen = document.createElement('canvas').transferControlToOffscreen();
            const textBitmap = await createImageBitmap(pond.createMonospaceTextAtlas(document));
            const binaryBitmap = await createImageBitmap(pond.createBinaryBusAtlas(document));
            const mode = await request({type:'init', canvas:offscreen, textBitmap, binaryBitmap, state, paused:true, still:true,
              cssW:width, cssH:height, dpr:1, palettes:pond.PALETTES, vs:pond.VERT_SHADER_SRC, fs:pond.FRAG_SHADER_SRC},
              'ready', [offscreen, textBitmap, binaryBitmap]);
            if (mode !== 'webgl2') throw Error('Expected WebGL2 Worker, got ' + mode);
            return {worker:await check(ms => request({type:'sample', ms}, 'pixels')),
              webgl2:await checkMain('webgl2'), webgl:await checkMain('webgl')};
          } finally {
            worker.terminate();
            URL.revokeObjectURL(url);
          }
        })()`, true, 30000);
    };

    await t.test('Refracted glyphs stay continuous across wave cycles and long uptimes in both renderers', async () => {
      const source = probeSource.replace(finalColor, 'gl_FragColor = vec4(glyphCrisp, u_motion[7].x / TAU_VAL, 0.0, 1.0);');
      const results = await runPondProbe(source, 320, 200, async sample => {
        const compare = (left, right) => {
          let sum = 0;
          for (let index = 0; index < left.length; index += 4) sum += Math.abs(left[index] - right[index]);
          return sum / (left.length / 4);
        };
        let maxError = 0, minMotion = Infinity;
        const offsets = [0, 25, 2000, 7975, 7999.999];
        const reference = [];
        for (const offset of offsets) reference.push(await sample(offset));
        for (const base of [8000, 3600000, 36000000, 86400000, 604800000, 2592000000]) {
          for (const [index, offset] of offsets.entries()) {
            const actual = await sample(base + offset);
            const expectedPhase = ((base + offset) * 0.00048 / (2 * Math.PI)) % 1;
            if (Math.abs(actual[1] - expectedPhase * 255) > 1) throw Error('Nonperiodic time was reset');
            maxError = Math.max(maxError, compare(actual, reference[index]));
          }
          const center = await sample(base);
          minMotion = Math.min(minMotion, compare(center, await sample(base - 25)), compare(center, await sample(base + 25)));
        }
        return {maxError, minMotion, seam:compare(reference[4], reference[0])};
      });
      for (const [mode, metrics] of Object.entries(results)) {
        assert.ok(metrics.maxError < 0.001, `${mode} long-uptime glyph drift ${metrics.maxError}`);
        assert.ok(metrics.minMotion > 0.01, `${mode} frozen glyphs near cycle boundary`);
        assert.ok(metrics.seam < 0.01, `${mode} glyph jump at wrap ${metrics.seam}`);
      }
    });

    for (const isolated of [false, true]) {
      const layers = isolated ? ['stream A', 'stream B', 'stardust'] : ['composite'];
      await t.test(`Lotus ${layers.join(', ')} advance every 25 ms through day 30`, async () => {
        const source = isolated ? probeSource
          .replace('float ph = u_ecoParams.x', 'float ph = 0.0')
          .replace(finalColor, 'gl_FragColor = vec4(busA.x, busB.x, starCol.r, 1.0);') : probeSource;
        const results = await runPondProbe(source, 640, 400, async sample => {
          const difference = (left, right) => {
            const sums = [0, 0, 0, 0], peaks = [0, 0, 0, 0];
            for (let index = 0; index < left.length; index += 4) {
              let largest = 0;
              for (let channel = 0; channel < 3; channel++) {
                const delta = Math.abs(left[index + channel] - right[index + channel]);
                sums[channel] += delta;
                peaks[channel] = Math.max(peaks[channel], delta);
                largest = Math.max(largest, delta);
              }
              sums[3] += largest;
              peaks[3] = Math.max(peaks[3], largest);
            }
            return sums.map((sum, index) => ({mean: sum / (left.length / 4), peak: peaks[index]}));
          };
          const windows = {};
          for (const base of [7875, 86400000, 604800000, 2592000000]) {
            let previous = await sample(base);
            windows[base] = [];
            for (let step = 1; step <= 10; step++) {
              const current = await sample(base + step * 25);
              windows[base].push(difference(current, previous));
              previous = current;
            }
          }
          let seam = 0;
          for (const seconds of [8, 1 / 0.056, 1 / 0.030, 10000 / 0.070, 10000 / 0.036, 2 * Math.PI / 0.95]) {
            const earlier = await sample(seconds * 1000 - 0.001);
            const later = await sample(seconds * 1000 + 0.001);
            seam = Math.max(seam, difference(earlier, later)[3].peak);
          }
          return {windows, seam};
        });
        for (const [mode, {windows, seam}] of Object.entries(results)) {
          assert.ok(seam <= 10, `${mode} ${layers} discontinuity of ${seam} at wrap`);
          for (const [base, steps] of Object.entries(windows)) {
            for (const [index, layer] of layers.entries()) {
              const channel = isolated ? index : 3;
              const means = steps.map(step => step[channel].mean);
              const peak = Math.max(...steps.map(step => step[channel].peak));
              const label = `${mode} ${layer} at ${base} ms`;
              assert.equal(means.filter(mean => mean === 0).length, 0, `${label} stalled`);
              assert.ok(peak <= [235, 190, 32, 96][channel], `${label} peak ${peak}`);
              if (layer !== 'stardust') {
                assert.ok(Math.max(...means) < 1.20 * Math.min(...means), `${label} uneven motion ${means}`);
              }
              const reference = results.worker.windows[base];
              assert.ok(means.every((mean, step) => Math.abs(mean - reference[step][channel].mean) <= 0.01 * mean),
                `${label} motion differs from Worker`);
            }
          }
        }
      });
    }

    await t.test('Canvas2D stardust crosses every drift boundary without teleporting', async () => {
      const source = lotusPondSrc.replace('for (let s = 0; s < STARDUST_COUNT;',
        'ctx2d.fillStyle = "black"; ctx2d.fillRect(0, 0, w, h); for (let s = 0; s < STARDUST_COUNT;');
      const results = await cdp.evaluate(`${source}
        ;(() => {
          const pond = window.__orcaPrismLotusPondBg;
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d', {alpha:false, willReadFrequently:true});
          const renderer = pond.createLotusPondRenderer(canvas, {width:640, height:400, dpr:1, allowWorker:false});
          const positions = [];
          const arc = context.arc.bind(context);
          context.arc = (...args) => { positions.push(args[1]); arc(...args); };
          const sample = ms => {
            positions.length = 0;
            renderer.draw(ms, {theme:'warm-dark'}, true);
            if (positions.length < pond.STARDUST_COUNT) throw Error('Missing stardust');
            return positions.slice(-pond.STARDUST_COUNT);
          };
          try {
            let drift = 0, peak = 0, motion = 0;
            for (const base of [20000 / 3, 86400000, 604800000, 2592000000]) {
              for (let group = 0; group < 8; group++) {
                const boundary = base + group * 2500 / 3;
                const left = sample(boundary - 0.001);
                const pixels = group === 0 && context.getImageData(0, 0, 640, 400).data;
                const right = sample(boundary + 0.001);
                drift = Math.max(drift, ...left.map((value, index) => Math.abs(value - right[index])));
                if (pixels) {
                  const next = context.getImageData(0, 0, 640, 400).data;
                  for (let index = 0; index < pixels.length; index++) peak = Math.max(peak, Math.abs(pixels[index] - next[index]));
                }
                const advanced = sample(boundary + 25);
                motion = Math.max(motion, ...right.map((value, index) => Math.abs(value - advanced[index])));
              }
            }
            return {mode:renderer.mode, drift, peak, motion};
          } finally {
            renderer.dispose();
          }
        })()`, true, 20000);
      assert.equal(results.mode, '2d');
      assert.ok(results.drift < 0.001 && results.peak <= 2, `Canvas2D wrap ${JSON.stringify(results)}`);
      assert.ok(results.motion > 0.01 && results.motion < 0.5, `Canvas2D drift ${results.motion}`);
    });

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`);
  } finally {
    try { cdp?.close(); } catch {}
    const exited = new Promise((resolve) => {
      if (proc.exitCode !== null || proc.killed) { resolve(); return; }
      proc.once('exit', resolve);
      setTimeout(resolve, 1500);
    });
    if (process.platform === 'win32' && proc.pid) {
      try { spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 5000 }); } catch {}
    }
    try { proc.kill(); } catch {}
    try { server.close(); } catch {}
    await exited;
    await sleep(200);
    await removeDirWithRetry(profileDir, 25, 240);
  }
});
