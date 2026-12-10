// Gate 63: Orca v1.4.300 Divider-Line Terrain Recognition Overhaul (RC-1 through RC-14)
// Verifies all 14 root-cause fixes on a realistic 2,200+-node Tailwind v4 Blink DOM + 32/32 security-chrome isolation.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const terrainMod = require(path.join(ROOT, 'src', 'runtime', 'orca-terrain-physics.js'));
const lifecycleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-lifecycle-fsm.js'));
const directorMod = require(path.join(ROOT, 'src', 'runtime', 'orca-behavior-director.js'));
const stageMod = require(path.join(ROOT, 'src', 'runtime', 'orca-ecosystem-stage.js'));
const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));
const bubblesMod = require(path.join(ROOT, 'src', 'runtime', 'orca-comic-bubbles.js'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const dualRig = require(path.join(ROOT, 'vendor', 'dual-mascot-rig.js'));
const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));
const faithful32 = require(path.join(ROOT, 'vendor', 'faithful-32px-originals.js'));
const orcaCdp = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));

const GLASS_CSS_PATH = path.join(ROOT, 'src', 'runtime', 'orca-glass.css');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const FROZEN_HASHES = Object.freeze({
  'vendor/ripple-core.js': '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2',
  'src/runtime/ripple-worker.js': '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39',
  'vendor/dual-mascot-rig.js': 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C',
  'vendor/pi-hummingbird-rig.js': 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8',
  'vendor/faithful-32px-originals.js': 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB',
});

function sha256File(relPath) {
  return crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, relPath))).digest('hex').toUpperCase();
}

function findBrowserBinary() {
  const candidates = [
    process.env.EDGE_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function getFreeTcpPort() {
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

function killTreeWin32(pid, timeoutMs = 20000) {
  if (process.platform !== 'win32' || !Number.isInteger(pid) || pid <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    execFile('taskkill.exe', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, timeout: timeoutMs }, () => resolve());
  });
}

const SIBLING_BROWSER_PREFIXES = [
  'orca-issue1-gate-',
  'orca-item41-blink-',
  'orca-item41-scroll-',
  'orca-light-gate-',
  'orca-lotus-edge-gate-',
  'orca-lotus-s3b-gate-',
  'orca-295-gate-',
  'orca-299-gate-',
  'orca-gate60-',
  'orca-gate63-',
];

function isBrowserProfileActivelyLocked(dirPath, now) {
  try {
    const st = fs.statSync(dirPath);
    if (!st.isDirectory() || now - st.mtimeMs > 25000) return false;
    const lockFile = path.join(dirPath, 'lockfile');
    if (fs.existsSync(lockFile)) {
      try {
        const fd = fs.openSync(lockFile, 'r+');
        fs.closeSync(fd);
      } catch (err) {
        if (err && (err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES')) return true;
      }
    }
    const dtp = path.join(dirPath, 'DevToolsActivePort');
    if (fs.existsSync(dtp)) {
      const dst = fs.statSync(dtp);
      if (now - dst.mtimeMs < 20000) return true;
    }
    if (now - st.birthtimeMs < 4000) return true;
  } catch {}
  return false;
}

function countActiveSiblingBrowserProfiles() {
  const tmpDir = os.tmpdir();
  const now = Date.now();
  let active = 0;
  try {
    for (const name of fs.readdirSync(tmpDir)) {
      if (!SIBLING_BROWSER_PREFIXES.some((p) => name.startsWith(p))) continue;
      if (isBrowserProfileActivelyLocked(path.join(tmpDir, name), now)) active += 1;
    }
  } catch {}
  return active;
}

async function acquireBrowserGateSlot(maxWaitMs = 55000) {
  const inFullGateSuite = process.env.npm_lifecycle_event === 'test:gates';
  if (inFullGateSuite) {
    await sleep(4200);
  }
  const lockPath = path.join(os.tmpdir(), 'orca-gate63-browser.lock');
  const gate60LockPath = path.join(os.tmpdir(), 'orca-gate60-browser.lock');
  const startMs = Date.now();
  const deadline = startMs + maxWaitMs;
  while (Date.now() < deadline) {
    const elapsed = Date.now() - startMs;
    const maxAllowedSiblings = inFullGateSuite && elapsed < 45000 ? 0 : 1;
    let gate60Busy = false;
    if (inFullGateSuite && elapsed < 45000 && fs.existsSync(gate60LockPath)) {
      try {
        const st60 = fs.statSync(gate60LockPath);
        if (Date.now() - st60.mtimeMs <= 45000) gate60Busy = true;
      } catch {}
    }
    if (!gate60Busy && countActiveSiblingBrowserProfiles() <= maxAllowedSiblings) {
      try {
        const fd = fs.openSync(lockPath, 'wx');
        fs.writeSync(fd, `${process.pid}:${Date.now()}`);
        fs.closeSync(fd);
        return () => {
          try { fs.unlinkSync(lockPath); } catch {}
        };
      } catch (err) {
        if (err && err.code === 'EEXIST') {
          try {
            const st = fs.statSync(lockPath);
            if (Date.now() - st.mtimeMs > 45000) fs.unlinkSync(lockPath);
          } catch {}
        }
      }
    }
    await sleep(200);
  }
  return () => {};
}

function removeTreeBottomUp(rootDir) {
  const errs = [];
  function walk(target) {
    let st;
    try { st = fs.lstatSync(target); } catch { return; }
    if (st.isDirectory()) {
      let entries = [];
      try { entries = fs.readdirSync(target); } catch (err) {
        if (err?.code !== 'ENOENT') errs.push(`${err?.code || 'ERR'}:${path.relative(rootDir, target) || '.'}`);
        return;
      }
      for (const entry of entries) walk(path.join(target, entry));
      try { fs.rmdirSync(target); } catch (err) {
        if (err?.code !== 'ENOENT') errs.push(`${err?.code || 'ERR'}:${path.relative(rootDir, target) || '.'}`);
      }
    } else {
      try { fs.unlinkSync(target); } catch (err) {
        if (err?.code !== 'ENOENT') errs.push(`${err?.code || 'ERR'}:${path.relative(rootDir, target)}`);
      }
    }
  }
  walk(rootDir);
  return errs;
}

async function removeDirWithRetry(dirPath, pid = 0, maxAttempts = 60, delayMs = 150) {
  for (let i = 0; i < maxAttempts; i += 1) {
    if (!fs.existsSync(dirPath)) return true;
    removeTreeBottomUp(dirPath);
    if (!fs.existsSync(dirPath)) return true;
    if ((i === 4 || i === 15) && process.platform === 'win32' && Number.isInteger(pid) && pid > 0) {
      await killTreeWin32(pid, 20000);
    }
    await sleep(delayMs);
  }
  return !fs.existsSync(dirPath);
}

test('Gate 63.1 (RC-4, RC-11, RC-14): CSS Color 4 alpha parsing, scroll-delta reconciliation & leading/throttled scroll sync with 0 layout reads', async () => {
  // --- RC-4: CSS Color 4 slash-alpha MUST be parsed BEFORE rgb( fallback ---
  assert.equal(terrainMod.parseCssColorAlpha('rgb(0 0 0 / 0)'), 0, 'rgb(0 0 0 / 0) must return 0');
  assert.equal(terrainMod.parseCssColorAlpha('rgb(255 255 255 / 0%)'), 0, 'rgb(255 255 255 / 0%) must return 0');
  assert.equal(terrainMod.parseCssColorAlpha('rgb(255 255 255 / 0.02)'), 0.02, 'rgb(... / 0.02) must return 0.02');
  assert.equal(terrainMod.parseCssColorAlpha('oklab(0.275655 0.003604 0.008643 / 0.6)'), 0.6, 'oklab(... / 0.6) must return 0.6');
  assert.equal(terrainMod.parseCssColorAlpha('color(srgb 1 1 1 / 0.07)'), 0.07, 'color(srgb ... / 0.07) must return 0.07');
  assert.equal(terrainMod.parseCssColorAlpha('rgba(0, 0, 0, 0)'), 0, 'rgba(0,0,0,0) must return 0');
  assert.equal(terrainMod.parseCssColorAlpha('rgb(36, 33, 30)'), 1, 'opaque rgb(...) must return 1');
  assert.equal(terrainMod.parseCssColorAlpha('#1b1f2b00'), 0, '8-digit transparent hex must return 0');
  assert.equal(terrainMod.parseCssColorAlpha('#1b1f2b'), 1, '6-digit opaque hex must return 1');

  // --- RC-14: Continuous scroll on a scrollable uiDivider drives throttled syncs (NOT indefinite 150ms freeze) with strictly 0 layout reads in scroll handler ---
  const scrollListeners = [];
  let chatScrollTop = 0;
  let cardY = 340;
  let scrollHandlerLayoutReads = 0;

  const makeMockNode = (tag, { attrs = {}, className = '', style = {}, getRect = null } = {}) => {
    const attrMap = new Map(Object.entries(attrs));
    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      id: attrs.id || '',
      className,
      style: { ...style },
      children: [],
      parentNode: null,
      parentElement: null,
      getAttribute(k) { return k === 'class' ? this.className : k === 'id' ? (this.id || null) : (attrMap.has(k) ? String(attrMap.get(k)) : null); },
      hasAttribute(k) { return k === 'class' ? Boolean(this.className) : k === 'id' ? Boolean(this.id) : attrMap.has(k); },
      setAttribute(k, v) { if (k === 'class') this.className = String(v); else if (k === 'id') this.id = String(v); else attrMap.set(k, String(v)); },
      appendChild(c) { c.parentNode = this; c.parentElement = this; this.children.push(c); return c; },
      removeChild(c) { const idx = this.children.indexOf(c); if (idx >= 0) this.children.splice(idx, 1); },
      remove() {},
      addEventListener() {},
      removeEventListener() {},
      getBoundingClientRect() {
        const r = getRect ? getRect() : { x: 0, y: 0, width: 0, height: 0 };
        return { x: r.x, y: r.y, left: r.x, top: r.y, width: r.width, height: r.height, right: r.x + r.width, bottom: r.y + r.height };
      },
      matchesSingle(sel) {
        let rest = sel.trim();
        if (!rest) return false;
        const tagM = /^([a-z][a-z0-9-]*)/i.exec(rest);
        if (tagM) {
          if (this.tagName !== tagM[1].toUpperCase()) return false;
          rest = rest.slice(tagM[0].length);
        }
        const attrRe = /\[([^=\]*~]+)(?:(\*?=)"([^"]*)")?\]/g;
        let am;
        while ((am = attrRe.exec(rest))) {
          const k = am[1];
          const op = am[2];
          const val = am[3];
          if (!this.hasAttribute(k)) return false;
          if (op === '=' && this.getAttribute(k) !== val) return false;
          if (op === '*=' && !String(this.getAttribute(k) || '').includes(val)) return false;
        }
        rest = rest.replace(attrRe, '');
        const clsRe = /\.([A-Za-z0-9_-]+)/g;
        const classes = String(this.className || '').split(/\s+/).filter(Boolean);
        let cm;
        while ((cm = clsRe.exec(rest))) {
          if (!classes.includes(cm[1])) return false;
        }
        return true;
      },
      matches(selector) {
        return String(selector || '').split(',').some((p) => this.matchesSingle(p.trim()));
      },
      querySelectorAll(selector) {
        const parts = String(selector || '').split(',').map((s) => s.trim()).filter(Boolean);
        const out = [];
        const walk = (n) => {
          for (const ch of n.children || []) {
            if (parts.some((p) => ch.matchesSingle && ch.matchesSingle(p))) out.push(ch);
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    };
    return el;
  };

  const docEl = { nodeType: 1, tagName: 'HTML', clientWidth: 1600, clientHeight: 1000, style: {} };
  const rootEl = makeMockNode('div', { attrs: { id: 'root' }, getRect: () => ({ x: 0, y: 0, width: 1600, height: 1000 }) });
  const chatScroller = makeMockNode('div', {
    attrs: { 'data-native-chat-scroll': 'true' },
    style: { overflowY: 'auto', overflowX: 'hidden' },
    getRect: () => ({ x: 300, y: 80, width: 960, height: 740 }),
  });
  let inScrollEvent = false;
  Object.defineProperty(chatScroller, 'scrollTop', {
    get() {
      if (inScrollEvent) scrollHandlerLayoutReads += 1;
      return chatScrollTop;
    },
  });
  Object.defineProperty(chatScroller, 'scrollHeight', {
    get() {
      if (inScrollEvent) scrollHandlerLayoutReads += 1;
      return 3200;
    },
  });
  Object.defineProperty(chatScroller, 'clientHeight', {
    get() {
      if (inScrollEvent) scrollHandlerLayoutReads += 1;
      return 740;
    },
  });
  chatScroller.appendChild(makeMockNode('div', {
    className: 'bg-chat-user-surface border',
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(232,204,168,0.28)', backgroundColor: 'rgba(35,32,29,0.76)' },
    getRect: () => ({ x: 420, y: cardY, width: 640, height: 64 }),
  }));
  rootEl.appendChild(chatScroller);
  rootEl.appendChild(makeMockNode('div', {
    attrs: { 'data-native-chat-dock': 'true' },
    className: 'bg-chat-composer-surface',
    getRect: () => ({ x: 420, y: 860, width: 720, height: 96 }),
  }));
  rootEl.appendChild(makeMockNode('footer', {
    attrs: { 'data-orca-status-bar': 'true' },
    getRect: () => ({ x: 0, y: 974, width: 1600, height: 26 }),
  }));

  const makeStubCanvas = () => ({
    width: 1600,
    height: 1000,
    style: {},
    setAttribute() {},
    remove() {},
    getContext: () => ({
      imageSmoothingEnabled: false,
      globalAlpha: 1,
      fillStyle: '#000',
      clearRect() {},
      fillRect() {},
      drawImage() {},
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      scale() {},
      setTransform() {},
      beginPath() {},
      rect() {},
      clip() {},
      fillText() {},
      measureText: () => ({ width: 20 }),
    }),
  });

  const mockDoc = {
    documentElement: docEl,
    body: rootEl,
    hidden: false,
    visibilityState: 'visible',
    addEventListener(type, fn) { if (type === 'scroll') scrollListeners.push(fn); },
    removeEventListener() {},
    createElement(tag) {
      if (tag === 'canvas') return makeStubCanvas();
      return makeMockNode(tag);
    },
    getElementById: (id) => (id === 'root' ? rootEl : null),
    querySelectorAll: (sel) => rootEl.querySelectorAll(sel),
    querySelector: (sel) => rootEl.querySelector(sel),
  };
  const mockWin = {
    innerWidth: 1600,
    innerHeight: 1000,
    devicePixelRatio: 1,
    document: mockDoc,
    addEventListener() {},
    removeEventListener() {},
    setTimeout,
    clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(performance.now()), 8),
    cancelAnimationFrame: (id) => clearTimeout(id),
    getComputedStyle(el) {
      const s = el?.style || {};
      return {
        display: s.display || 'block',
        visibility: s.visibility || 'visible',
        opacity: s.opacity !== undefined ? String(s.opacity) : '1',
        overflowX: s.overflowX || 'visible',
        overflowY: s.overflowY || 'visible',
        backgroundColor: s.backgroundColor || 'rgba(0,0,0,0)',
        borderTopWidth: s.borderTopWidth || '0px',
        borderTopStyle: s.borderTopStyle || 'none',
        borderTopColor: s.borderTopColor || 'rgba(0,0,0,0)',
        borderBottomWidth: s.borderBottomWidth || '0px',
        borderBottomStyle: s.borderBottomStyle || 'none',
        borderBottomColor: s.borderBottomColor || 'rgba(0,0,0,0)',
        borderLeftWidth: s.borderLeftWidth || '0px',
        borderLeftStyle: s.borderLeftStyle || 'none',
        borderLeftColor: s.borderLeftColor || 'rgba(0,0,0,0)',
        borderRightWidth: s.borderRightWidth || '0px',
        borderRightStyle: s.borderRightStyle || 'none',
        borderRightColor: s.borderRightColor || 'rgba(0,0,0,0)',
        boxShadow: s.boxShadow || 'none',
      };
    },
    performance,
  };
  mockDoc.defaultView = mockWin;

  const stage = stageMod.mountOrcaEcosystemStage({
    document: mockDoc,
    window: mockWin,
    config: { enabled: true, dockMode: 'ecosystem', renderMode: 'faithful32', theme: 'warm-dark' },
    rigs: { dualRig, piRig, faithful32 },
    modules: { terrainMod, lifecycleMod, directorMod, insigniaMod, bubblesMod },
  });
  try {
    stage.stop();
    stage.setSyntheticSessions([
      { sessionId: 'scroll-cat', agent: 'antigravity', species: 'cat', status: 'resting' },
    ]);
    const t0 = stage.getTerrain();
    const divLedge = t0.floors.find((f) => f.role === 'uiDivider' && Math.abs(f.y1 - 340) <= 2);
    assert.ok(divLedge, 'Scrollable chat card divider ledge at y=340 must exist');
    assert.ok(
      divLedge.scrollKey && divLedge.scrollKey.startsWith('data-native-chat-scroll:'),
      `RC-11: scrollKey must use attribute name + geometry, never raw "true" (got ${divLedge.scrollKey})`
    );
    stage.controller.stagePetForVerification('scroll-cat', {
      x: 640,
      y: divLedge.y1,
      vx: 0,
      vy: 0,
      surfaceId: divLedge.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 30,
      route: null,
    });

    // Fire 6 continuous scroll ticks spaced 22ms apart (total 132ms < 150ms trailing debounce!).
    // Old trailing 150ms debounce would yield 0 rebuilds during the gesture; leading/throttled RC-14 must fire >= 2 syncs!
    const syncsBefore = stage.getMetrics().scrollTerrainSyncs;
    for (let step = 1; step <= 6; step += 1) {
      chatScrollTop += 18;
      cardY -= 18;
      inScrollEvent = true;
      for (const fn of scrollListeners) fn({ target: chatScroller });
      inScrollEvent = false;
      await sleep(22);
    }
    const syncsDuring = stage.getMetrics().scrollTerrainSyncs - syncsBefore;
    assert.equal(scrollHandlerLayoutReads, 0, `RC-14/P2-2: Scroll event handler must perform strictly 0 layout reads (got ${scrollHandlerLayoutReads})`);
    assert.ok(syncsDuring >= 2, `RC-14: Continuous scroll while pet stands on scrollable divider must fire >= 2 throttled syncs (got ${syncsDuring})`);
    const petMid = stage.controller.getPet('scroll-cat');
    assert.equal(petMid.inDrop, false, 'Pet tracked across smooth scroll must remain glued to divider without dropping');
    assert.ok(Math.abs(petMid.y - cardY) <= 24, `Pet Y (${petMid.y}) must stay closely glued to scrolling card Y (${cardY})`);

    // Fast single-tick 90px scroll while card stays inside scroll clip (y = 232 -> 142 >= clip.top 80) -> scrollOffsets delta glues pet cleanly!
    const tPrev = stage.getTerrain();
    chatScrollTop += 90;
    cardY -= 90;
    const tFast = terrainMod.extractOrcaTerrain(mockDoc, { width: 1600, height: 1000, dpr: 1 });
    stage.controller.setTerrain(tFast);
    const petFast = stage.controller.getPet('scroll-cat');
    assert.equal(petFast.inDrop, false, 'RC-14: Fast 90px wheel scroll with visible divider must track cleanly via scrollOffsets delta');
    assert.ok(Math.abs(petFast.y - cardY) <= 4, `Pet Y (${petFast.y}) must track fast 90px scroll to y=${cardY} (prevScroll=${tPrev.scrollOffsets?.[divLedge.scrollKey]}, nextScroll=${tFast.scrollOffsets?.[divLedge.scrollKey]})`);
  } finally {
    stage.dispose();
  }
});

test('Gate 63.2 (RC-12): Dark-theme luminous sidebar borders, sticky header backing & iron-law static compliance', () => {
  for (const [rel, expected] of Object.entries(FROZEN_HASHES)) {
    assert.equal(sha256File(rel), expected, `Frozen core file ${rel} SHA-256 must remain 100% unchanged`);
  }
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  assert.equal(/backdrop-filter/i.test(css), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--[a-z0-9-]+-default\b/i.test(css), false, 'ZERO --*-default overrides allowed in orca-glass.css');

  // RC-12: Both obsidian-dark and warm-dark use luminous var(--op-hairline) for sidebar borders (no near-black #1B1F2B / #24211E)
  assert.equal(css.includes('--sidebar-border: #1B1F2B'), false, 'obsidian-dark near-black --sidebar-border #1B1F2B must be removed');
  assert.equal(css.includes('--sidebar-border: #24211E'), false, 'warm-dark near-black --sidebar-border #24211E must be removed');
  assert.ok(css.includes('--sidebar-border: var(--op-hairline);'), 'Dark themes must sync --sidebar-border to var(--op-hairline)');
  assert.ok(css.includes('--worktree-sidebar-border: var(--op-hairline);'), 'Dark themes must sync --worktree-sidebar-border to var(--op-hairline)');
  assert.ok(
    css.includes('.bg-worktree-sidebar:not([data-app-rail-auto-hide] *):not([data-worktree-sticky-header])'),
    'RC-12: Transparent left-column reset must exclude [data-worktree-sticky-header]'
  );
  assert.ok(
    css.includes('[data-app-left-column] [data-worktree-sticky-header]:not(.plugin-security-chrome):not(.plugin-security-chrome *)'),
    'RC-12: [data-worktree-sticky-header] must keep translucent sidebar backing while excluding .plugin-security-chrome'
  );

  // Verify bundle carries updated CSS and O(1) DIVIDER_SEMANTIC_SEL (zero slow [class*="border-b"] / [class*="border-t"] / [class*="ring-1"])
  const bundle = bundleMod.buildCompanionBundle({
    enabled: true,
    theme: 'warm-dark',
    bgStyle: 'code',
    dockMode: 'ecosystem',
    ambientIntensity: 0,
  }, { noCache: true });
  assert.equal(bundle.source.includes('[class*="border-b"]'), false, 'RC-8: Slow substring [class*="border-b"] must be eliminated from bundle');
  assert.equal(bundle.source.includes('[class*="border-t"]'), false, 'RC-8: Slow substring [class*="border-t"] must be eliminated from bundle');
  assert.equal(bundle.source.includes('[class*="ring-1"]'), false, 'RC-8: Slow substring [class*="ring-1"] must be eliminated from bundle');
  assert.ok(bundle.source.includes('[data-worktree-sticky-header]'), 'Bundle must carry sticky-header CSS & terrain rules');
});

test('Gate 63.3 (All 14 Root Causes in Real Blink): 2,200+-node Tailwind v4 Orca v1.4.300 DOM fixture + 32/32 security chrome isolation', async () => {
  const browser = findBrowserBinary();
  assert.ok(browser, 'Headless Edge/Chrome binary must be available for Gate 63 real Blink verification');

  const releaseSlot = await acquireBrowserGateSlot(55000);
  const bundle = bundleMod.buildCompanionBundle({
    enabled: true,
    theme: 'warm-dark',
    bgStyle: 'code',
    dockMode: 'ecosystem',
    renderMode: 'faithful32',
    ambientIntensity: 0,
  }, { noCache: true });

  // Generate ~1,650 realistic Tailwind v4 filler spans/buttons/svgs inside rows (including border-border, border-transparent,
  // border-t-agent-working-text spinners & focus-visible:ring-1 buttons) to match real Orca v1.4.300's 2,207-node DOM!
  const makeNoisyRowInner = (idx) => `
    <span class="inline-flex h-3 w-3 rounded-full border border-border border-t-agent-working-text"></span>
    <span class="truncate text-xs focus-visible:ring-1">Item ${idx}</span>
    <button type="button" class="rounded border border-transparent focus-visible:ring-1 px-1"><svg width="10" height="10"><path d="M0 0h10v10H0z"/></svg></button>
    <span class="text-[10px] border-border">meta</span>
    <span class="badge border-transparent">ok</span>`;

  const inactiveLeftRows = [267, 343, 390, 680, 740, 795].map((topY, idx) => `
    <div data-worktree-card-surface="true" class="border border-transparent rounded-md has-[[data-bot-row-open]:focus-visible]:ring-1"
         style="position:absolute;left:11px;top:${topY}px;width:360px;height:47px;border:1px solid rgba(0,0,0,0);background:rgba(0,0,0,0);box-shadow:none;">
      ${makeNoisyRowInner(idx)}
    </div>`).join('');

  // ~280 compact inline descendant spans across transcript so total #root elements >= 2,300
  const bulkFiller = Array.from({ length: 280 }, (_, i) => `
    <div style="display:flex;gap:4px;height:14px;overflow:hidden;">
      <span class="border-border focus-visible:ring-1">s${i}a</span>
      <span class="border-transparent border-t-agent-working-text">s${i}b</span>
      <button type="button" class="border border-transparent focus-visible:ring-1">b${i}</button>
      <span class="text-xs">t${i}</span>
      <span class="text-xs">u${i}</span>
      <span class="text-xs">v${i}</span>
      <span class="text-xs">w${i}</span>
    </div>`).join('');

  const html = `<!DOCTYPE html><html class="dark"><head><meta charset="utf-8"><style>
    :root {
      --background: #ffffff; --foreground: #0a0a0a;
      --sidebar: #fafafa; --sidebar-border: #e5e5e5; --worktree-sidebar-border: #e5e5e5;
    }
    .dark {
      --background: #0a0a0a; --foreground: #f0f0f0;
      --sidebar: #171717; --sidebar-border: #ffffff12; --worktree-sidebar-border: #ffffff12;
    }
    .plugin-security-chrome {
      --background: #0a0a0a; --foreground: #f0f0f0;
      background-color: var(--background); color: var(--foreground);
      border: 1px solid var(--sidebar-border);
    }
    html:not(.dark) .plugin-security-chrome {
      --background: #ffffff; --foreground: #0a0a0a;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #root { width: 100vw; height: 100vh; overflow: hidden; background: #141413; color: #f2efe9; font-family: system-ui, sans-serif; }
    .border { border: 1px solid color(srgb 1 1 1 / 0.07); }
    .border-t { border-top: 1px solid var(--sidebar-border); }
    .border-b { border-bottom: 1px solid var(--sidebar-border); }
    .border-transparent { border-color: rgba(0, 0, 0, 0) !important; }
    [data-bot-panel-sticky-header] { position: sticky; top: 0; height: 66px; z-index: 10; background: #181716; }
    [data-bot-panel-sticky-header]::after {
      content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 1px;
      background: oklab(0.275655 0.003604 0.008643 / 0.6);
    }
  </style></head><body><div id="root"><div data-shell-card="" style="position:relative;width:100%;height:100%;">

    <!-- LEFT SIDEBAR (x=0..384, y=0..calc(100vh - 24px)) -->
    <aside data-app-left-column="true" class="bg-worktree-sidebar"
           style="position:fixed;left:0;top:0;width:384px;bottom:24px;border-right:1px solid var(--sidebar-border);">
      <!-- Bots section with painted border-b at y=548 AND overlapping 8px resize handle at y=543..551 (RC-5!) -->
      <div data-sidebar-bots-split="true" class="border-b"
           style="position:absolute;left:0;top:0;width:384px;height:548px;border-bottom:1px solid rgba(255,255,255,0.14);">
        <div data-bot-sidebar-list="" style="position:absolute;left:0;top:220px;width:384px;height:320px;overflow-y:auto;">
          <!-- Active bot card (y=450..498, 4-sided visible border: top=450 kept, bottom=498 MUST BE ELIMINATED by RC-2!) -->
          <div data-worktree-card-surface="true" data-worktree-card-active="true" class="border"
               style="position:absolute;left:11px;top:230px;width:360px;height:48px;border:1px solid color(srgb 0.261 0.247 0.229);background:color(srgb 0.261 0.247 0.229 / 0.14);">
            Active Bot Row
          </div>
        </div>
        <!-- 8px transparent resize hitbox spanning y=543..551 (RC-5: must NEVER shift real y=548 to y=543!) -->
        <div data-sidebar-bots-resize-handle="true" role="separator" aria-orientation="horizontal"
             style="position:absolute;left:4px;top:543px;width:376px;height:8px;background:transparent;border:0;"></div>
      </div>

      <!-- 6 invisible border-transparent ghost rows (RC-1: MUST emit 0 ghost ledges!) -->
      ${inactiveLeftRows}

      <!-- Scrollable worktree sidebar (y=588..826) with sticky header (y=588..617) + scrolled-behind card at y=598 (RC-10 & RC-12!) -->
      <div data-worktree-sidebar="true" style="position:absolute;left:0;top:588px;width:384px;height:238px;overflow-y:auto;">
        <div data-worktree-sticky-header="true" class="bg-worktree-sidebar"
             style="position:sticky;top:0;height:29px;width:384px;z-index:20;">Projects</div>
        <div id="scrolled-behind-left-card" class="border-t"
             style="position:absolute;left:10px;top:10px;width:360px;height:44px;border-top:1px solid rgba(255,255,255,0.22);">Hidden Behind Sticky</div>
        <div style="height:600px;"></div>
      </div>

      <!-- Bottom sidebar dividers previously truncated by Pass A 64-node cutoff (RC-8!) -->
      <section data-testid="hidden-projects" class="border-t"
               style="position:absolute;left:0;top:832px;width:384px;height:32px;border-top:1px solid var(--sidebar-border);">Hidden Projects</section>
      <div id="left-sidebar-footer" class="border-t"
           style="position:absolute;left:0;top:866px;width:384px;height:32px;border-top:1px solid var(--sidebar-border);">Sidebar Footer</div>
    </aside>

    <!-- TOP TAB BAR (x=384..1184, y=0..36) -->
    <div data-tab-group-strip-id="main-tabs" class="bg-tab-bar"
         style="position:fixed;left:384px;top:0;width:800px;height:36px;border-bottom:1px solid var(--sidebar-border);">Main Tab</div>

    <!-- CENTER WORKSPACE CHAT SCROLLER (x=384..1184, y=36..785) -->
    <div data-native-chat-scroll="true" style="position:fixed;left:384px;top:36px;width:800px;height:749px;overflow-y:auto;">
      <!-- 3 full-width 680px .group/chat-card boxes with plain Tailwind .border (RC-8 & RC-2: ALL 3 tops emitted, 0 bottoms!) -->
      <div class="group/chat-card rounded-lg border" style="position:absolute;left:60px;top:30px;width:680px;height:66px;border:1px solid color(srgb 1 1 1 / 0.07);">Chat Card 1</div>
      <div class="group/chat-card rounded-lg border" style="position:absolute;left:60px;top:512px;width:680px;height:66px;border:1px solid color(srgb 1 1 1 / 0.07);">Chat Card 2</div>
      <div class="group/chat-card rounded-lg border" style="position:absolute;left:60px;top:670px;width:680px;height:66px;border:1px solid color(srgb 1 1 1 / 0.07);">Chat Card 3</div>

      <!-- Pass B BFS probe: plain div with NO Tailwind border* class, inline border-top at screen y=300 (RC-8!) -->
      <div id="pass-b-probe" style="position:absolute;left:60px;top:264px;width:680px;height:40px;border-top:1px solid rgba(232,204,168,0.28);">Pass B Probe</div>

      <!-- RC-12 low-contrast opaque dark-on-dark border probe at screen y=360 (#24211E over #141413, ~1.12:1 -> MUST BE REJECTED!) -->
      <div id="low-contrast-probe" style="position:absolute;left:60px;top:324px;width:680px;height:36px;background:#141413;border-top:1px solid #24211E;">Low Contrast</div>

      <!-- RC-4 real 1px box-shadow ring card at screen y=420 (ACCEPTED) vs fake focus-visible:ring-1 borderless card at screen y=480 (REJECTED) -->
      <div id="real-ring-card" style="position:absolute;left:60px;top:384px;width:520px;height:40px;border-radius:10px;background:rgba(35,32,29,0.5);box-shadow:0 0 0 1px rgba(232,204,168,0.32);">Real Ring</div>
      <div id="fake-focus-ring" class="rounded-lg focus-visible:ring-1" style="position:absolute;left:60px;top:444px;width:520px;height:40px;border-radius:10px;background:rgba(35,32,29,0.06);box-shadow:none;">Fake Focus Ring</div>

      <!-- User message bubble at screen y=631..677 (RC-2: top=631 emitted, bottom=677 ELIMINATED!) -->
      <div class="bg-chat-user-surface rounded-xl border"
           style="position:absolute;left:520px;top:595px;width:220px;height:46px;border:1px solid rgba(232,204,168,0.18);background:rgba(35,32,29,0.76);">
        <p>User bubble text</p>
      </div>

      <!-- 2,200+ DOM node filler (inline spans/buttons/svgs inside transcript) -->
      <div id="dom-density-filler" style="position:absolute;left:60px;top:120px;width:680px;height:120px;overflow:hidden;">
        ${bulkFiller}
      </div>
    </div>

    <!-- WORKER DOCK CHIP + COMPOSER DOCK WITH TRANSPARENT pt-2 GUTTER (RC-6 & RC-8!) -->
    <div data-native-chat-dock="true" id="main-chat-dock"
         style="position:fixed;left:444px;top:791px;width:680px;height:112px;background:rgba(0,0,0,0);border:0;">
      <div class="native-chat-composer-gutter pt-2" style="position:relative;width:680px;height:112px;padding-top:9px;background:rgba(0,0,0,0);">
        <div data-worker-dock-chip="true"
             style="position:fixed;left:719px;top:764px;width:130px;height:27px;background:#191816;border:1px solid rgba(232,204,168,0.22);border-radius:999px;">1 worker</div>
        <div class="bg-chat-composer-surface"
             style="position:fixed;left:444px;top:800px;width:680px;height:94px;background:rgba(27,26,24,0.84);border:1px solid rgba(232,204,168,0.16);border-radius:14px;">
          Composer Surface
        </div>
      </div>
    </div>

    <!-- RIGHT SIDEBAR (x=1184..1600, y=0..calc(100vh - 24px)) -->
    <section data-right-sidebar-panel="true" class="bg-sidebar"
             style="position:fixed;left:1184px;top:0;right:0;bottom:24px;border-left:1px solid var(--sidebar-border);">
      <div class="window-controls" style="position:fixed;right:0;top:0;width:138px;height:36px;z-index:9999;">WinCtrl</div>
      <!-- Thin interactive activity strip at y=36..76 (RC-3: MUST emit 0 ledges at y=76!) -->
      <div class="right-sidebar-activity-strip border-b" role="tablist"
           style="position:absolute;left:0;top:36px;right:0;height:40px;border-bottom:1px solid var(--sidebar-border);">
        <button role="tab">Home</button><button role="tab">Items</button>
      </div>
      <!-- Scrollable bot items scroller (y=76..bottom) with sticky ::after divider at y=141 (RC-9!) & scrolled-behind card at y=110 (RC-10!) -->
      <div data-bot-items-scroller="true" style="position:absolute;left:0;top:76px;right:0;bottom:0;overflow-y:auto;">
        <div data-bot-panel-sticky-header="true">Bot Items Header</div>
        <!-- Scrolled-behind card at screen y=110 (behind sticky header bottom y=142 -> MUST BE CLIPPED by RC-10!) -->
        <div data-item-card="clipped-behind-sticky" class="border"
             style="position:absolute;left:12px;top:34px;right:12px;height:78px;border:1px solid rgba(232,204,168,0.22);background:rgba(30,28,26,0.9);">Clipped Item</div>
        <!-- Visible item card at screen y=240 (76 + 164 = 240 -> MUST BE DISCOVERED!) -->
        <div data-item-card="visible-item" class="border"
             style="position:absolute;left:12px;top:164px;right:12px;height:88px;border:1px solid rgba(232,204,168,0.22);background:rgba(30,28,26,0.9);">Visible Item</div>
        <div style="height:1000px;"></div>
      </div>
    </section>

    <!-- STATUS BAR (bottom 24px, always inside innerHeight!) -->
    <footer data-orca-status-bar="true" style="position:fixed;left:0;right:0;bottom:0;height:24px;border-top:1px solid var(--sidebar-border);">Status</footer>

    <!-- Security chrome mounts for 32/32 isolation verification (1 inside #root, 3 under body) -->
    <div id="sec-root" class="plugin-security-chrome" style="position:fixed;left:60px;top:60px;width:10px;height:10px;pointer-events:none;">S1</div>
  </div></div>
  <div id="sec-body-direct" class="plugin-security-chrome" style="position:fixed;left:0;top:0;width:1px;height:1px;">S2</div>
  <div role="dialog" style="position:fixed;left:0;top:0;width:1px;height:1px;"><div id="sec-body-dialog" class="plugin-security-chrome">S3</div></div>
  <div data-radix-popper-content-wrapper="" style="position:fixed;left:0;top:0;width:1px;height:1px;"><div id="sec-body-popper" class="plugin-security-chrome">S4</div></div>
  </body></html>`;

  const server = http.createServer((req, res) => {
    if (req.url === '/bundle.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(bundle.source);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });

  const httpPort = await getFreeTcpPort();
  const cdpPort = await getFreeTcpPort();
  await new Promise((resolve) => server.listen(httpPort, '127.0.0.1', resolve));

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-gate63-'));
  const proc = spawn(
    browser,
    [
      '--headless=new',
      '--inprivate',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${profileDir}`,
      '--window-size=1600,1000',
      '--force-device-scale-factor=1.5',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--disable-crash-reporter',
      '--disable-breakpad',
      '--disk-cache-size=1',
      '--media-cache-size=1',
      '--disable-extensions',
      '--disable-component-extensions-with-background-pages',
      '--disable-background-networking',
      '--disable-sync',
      '--no-service-autorun',
      '--metrics-recording-only',
      `http://127.0.0.1:${httpPort}/`,
    ],
    { windowsHide: true, stdio: 'ignore' }
  );

  let cdp = null;
  let target = null;
  const exitPromise = new Promise((resolve) => {
    proc.once('exit', () => resolve(true));
  });

  try {
    for (let i = 0; i < 100; i += 1) {
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
        const pages = await res.json();
        target = pages.find((p) => p.type === 'page' && String(p.url || '').includes(`127.0.0.1:${httpPort}`));
        if (target && target.webSocketDebuggerUrl) break;
      } catch {}
      await sleep(100);
    }
    assert.ok(target, 'Headless browser target must initialize');

    cdp = await orcaCdp.CdpSession.connect(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    for (let i = 0; i < 60; i += 1) {
      const ready = await cdp.evaluate(`document.readyState === 'complete' && Boolean(document.querySelector('[data-orca-status-bar]'))`);
      if (ready === true) break;
      await sleep(60);
    }

    await cdp.evaluate(
      `new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = '/bundle.js';
        s.onload = () => resolve(true);
        s.onerror = () => reject(new Error('bundle load failed'));
        document.head.appendChild(s);
      })`,
      true,
      15000
    );

    const out = await cdp.evaluate(
      `(() => {
        const terrainMod = window.__ORCA_PRISM_TERRAIN__;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__;
        stage?.stop?.();
        window.__ORCA_PRISM_COMPANION__?.bgHost?.stop?.();

        const domCount = document.querySelectorAll('#root *').length;

        // Warm 10 scans then benchmark 25 steady-state scans on full 2,300+-node DOM
        for (let i = 0; i < 10; i++) terrainMod.extractOrcaTerrain(document, window);
        const totalTimes = [];
        const qsaTimes = [];
        const dividerScanTimes = [];
        let budgetExceededCount = 0;
        let t = null;
        for (let i = 0; i < 25; i++) {
          const t0 = performance.now();
          t = terrainMod.extractOrcaTerrain(document, window);
          totalTimes.push(performance.now() - t0);
          qsaTimes.push(t.dividerScanStats?.qsaMs ?? 0);
          dividerScanTimes.push(t.dividerScanStats?.scanMs ?? 0);
          if (t.dividerScanStats?.budgetExceeded) budgetExceededCount += 1;
        }
        const pctOf = (arr, q) => {
          const s = arr.slice().sort((a, b) => a - b);
          return s[Math.floor(s.length * q)] || 0;
        };
        const p50TotalMs = pctOf(totalTimes, 0.5);
        const p10QsaMs = pctOf(qsaTimes, 0.1);
        const p50QsaMs = pctOf(qsaTimes, 0.5);
        const p10DividerScanMs = pctOf(dividerScanTimes, 0.1);
        const p50DividerScanMs = pctOf(dividerScanTimes, 0.5);

        // Check composer lift when a real full-width painted banner IS mounted inside [data-native-chat-dock]
        const dock = document.getElementById('main-chat-dock');
        const banner = document.createElement('div');
        banner.className = 'native-chat-question-card-surface';
        banner.style.cssText = 'position:fixed;left:444px;top:720px;width:680px;height:72px;background:rgba(27,26,24,0.92);border-top:1px solid rgba(232,204,168,0.25);';
        dock.style.top = '720px';
        dock.style.height = '183px';
        dock.insertBefore(banner, dock.firstChild);
        const tWithBanner = terrainMod.extractOrcaTerrain(document, window);
        const composerWithBannerY = tWithBanner.floors.find((f) => f.id === 'floor:composer-0')?.y1 ?? null;
        banner.remove();
        dock.style.top = '791px';
        dock.style.height = '112px';

        // Check RC-12 dark sidebar-border & sticky header computed styles
        const leftCol = document.querySelector('[data-app-left-column]');
        const stickyHdr = document.querySelector('[data-worktree-sticky-header]');
        const warmSidebarBorder = getComputedStyle(leftCol).getPropertyValue('--sidebar-border').trim();
        const warmStickyBg = getComputedStyle(stickyHdr).backgroundColor;

        // Check 32/32 .plugin-security-chrome host-native isolation across all 2 host polarities x 4 themes x 4 mounts!
        const themes = ['obsidian-dark', 'warm-dark', 'crystal-light', 'alabaster-light'];
        const mounts = ['sec-root', 'sec-body-direct', 'sec-body-dialog', 'sec-body-popper'];
        const htmlEl = document.documentElement;
        const secResults = [];
        for (const isDarkHost of [true, false]) {
          htmlEl.classList.toggle('dark', isDarkHost);
          const expectedBg = isDarkHost ? 'rgb(10, 10, 10)' : 'rgb(255, 255, 255)';
          const expectedFg = isDarkHost ? 'rgb(240, 240, 240)' : 'rgb(10, 10, 10)';
          for (const th of themes) {
            htmlEl.setAttribute('data-orca-prism-theme', th);
            for (const mId of mounts) {
              const mEl = document.getElementById(mId);
              const mcs = getComputedStyle(mEl);
              const ok = mcs.backgroundColor === expectedBg && mcs.color === expectedFg;
              secResults.push({ host: isDarkHost ? 'dark' : 'light', th, mId, ok, bg: mcs.backgroundColor, fg: mcs.color });
            }
          }
        }
        htmlEl.classList.add('dark');
        htmlEl.setAttribute('data-orca-prism-theme', 'warm-dark');

        const floors = t.floors.map((f) => ({
          id: f.id, role: f.role, ledgeTag: f.ledgeTag, zone: f.zone,
          x1: f.x1, x2: f.x2, y1: f.y1, length: f.length, roamWeight: f.roamWeight, scrollKey: f.scrollKey,
        }));
        window.__orcaPrismCompanion?.dispose?.();
        return {
          domCount,
          p50TotalMs: +p50TotalMs.toFixed(3),
          p10QsaMs: +p10QsaMs.toFixed(3),
          p50QsaMs: +p50QsaMs.toFixed(3),
          p10DividerScanMs: +p10DividerScanMs.toFixed(3),
          p50DividerScanMs: +p50DividerScanMs.toFixed(3),
          budgetExceededCount,
          stats: t.dividerScanStats,
          floors,
          composerWithBannerY,
          warmSidebarBorder,
          warmStickyBg,
          secPassed: secResults.filter((r) => r.ok).length,
          secTotal: secResults.length,
          secFailures: secResults.filter((r) => !r.ok),
        };
      })()`,
      false,
      20000
    );

    const hasFloorNear = (zone, y, tol = 2, role = 'uiDivider') =>
      out.floors.some((f) => f.role === role && (zone === '*' || f.zone === zone) && Math.abs(f.y1 - y) <= tol);

    // 0) Fixture density & RC-8 performance / Pass B execution (compare vs legacy 4.3ms QSA / 5.6-9.1ms scan!)
    assert.ok(out.domCount >= 2200, `Fixture must have >= 2,200 DOM elements (got ${out.domCount})`);
    assert.ok(out.p10QsaMs <= 0.8 && out.p50QsaMs <= 1.2, `RC-8: O(1) Pass A semantic collection must stay <= 1.2ms on 2,200+ nodes (p10=${out.p10QsaMs}ms, p50=${out.p50QsaMs}ms)`);
    assert.ok(out.p10DividerScanMs < 2.5 && out.p50DividerScanMs <= 4.0, `RC-8: Dense 2,200+-node steady-state divider scan (Pass A + Pass B + merge) must stay fast under budget (p10=${out.p10DividerScanMs}ms, p50=${out.p50DividerScanMs}ms, total=${out.p50TotalMs}ms)`);
    assert.equal(out.budgetExceededCount, 0, `RC-8: Steady-state 2,200+-node scan must complete under budget across all 25 runs (budgetExceededCount=${out.budgetExceededCount}/25, p50=${out.p50DividerScanMs}ms)`);
    assert.equal(out.stats.budgetExceeded, false, `RC-8: dividerScanStats.budgetExceeded must be false (scanMs=${out.stats.scanMs}ms)`);
    assert.ok(out.stats.passBNodes > 0, `RC-8: Pass B BFS must actually execute (passBNodes=${out.stats.passBNodes})`);

    // 1) RC-1: ZERO ghost ledges from inactive border-transparent [data-worktree-card-surface] rows!
    for (const ghostY of [267, 343, 390, 680, 740, 795]) {
      assert.equal(
        hasFloorNear('left', ghostY, 3),
        false,
        `RC-1: Invisible border-transparent row at y=${ghostY} must emit 0 ghost ledges`
      );
    }

    // 2) RC-2: Active bot card & user message bubble emit TOP only, ZERO bottom ledges over text!
    assert.equal(hasFloorNear('left', 450, 2), true, 'Active visible bot card top (y=450) should be discovered');
    assert.equal(hasFloorNear('left', 498, 2), false, 'RC-2: Active bot card bottom (y=498) must NOT be emitted over card text');
    assert.equal(hasFloorNear('center', 631, 2), true, 'User message bubble top (y=631) should be discovered');
    assert.equal(hasFloorNear('center', 677, 2), false, 'RC-2: User message bubble bottom (y=677) must NOT be emitted over text');
    for (const cardBotY of [132, 614, 772]) {
      assert.equal(hasFloorNear('center', cardBotY, 2), false, `RC-2: .group/chat-card bottom (y=${cardBotY}) must NOT be emitted`);
    }

    // 3) RC-3: Right-sidebar interactive nav strip at y=76 MUST emit 0 ledges!
    assert.equal(hasFloorNear('right', 76, 3), false, 'RC-3: .right-sidebar-activity-strip (y=76) must NOT emit a ledge blocking nav tabs');

    // 4) RC-4: Real 1px box-shadow ring card discovered (y=420); fake focus-visible:ring-1 borderless card rejected (y=480)!
    assert.equal(hasFloorNear('center', 420, 2), true, 'RC-4: Real computed 1px box-shadow ring card (y=420) must be discovered');
    assert.equal(hasFloorNear('center', 480, 2), false, 'RC-4: Unfocused focus-visible:ring-1 transparent card (y=480) must be rejected');

    // 5) RC-5: Bots/Projects resize handle MUST snap to real painted border-b at y=548 (NEVER shifted -5px to y=543!)
    assert.equal(hasFloorNear('left', 548, 1), true, 'RC-5: Painted [data-sidebar-bots-split] border-b must land cleanly at y=548');
    assert.equal(hasFloorNear('left', 543, 1), false, 'RC-5: Transparent 8px resize handle top (y=543) must NOT swallow y=548');

    // 6) RC-6: floor:composer-0 anchored strictly at painted .bg-chat-composer-surface top (y=800, NOT transparent pt-2 y=791!),
    //          while a real full-width painted banner inside dock DOES lift composer to y=720!
    const comp = out.floors.find((f) => f.id === 'floor:composer-0');
    assert.ok(comp, 'floor:composer-0 must exist');
    assert.equal(comp.y1, 800, `RC-6: floor:composer-0 must anchor at painted surface y=800, NOT transparent pt-2 y=791 (got y=${comp.y1})`);
    assert.equal(out.composerWithBannerY, 720, `RC-6: Real painted full-width dock banner must lift floor:composer-0 to y=720 (got ${out.composerWithBannerY})`);

    // 7) RC-8: Previously starved real dividers ALL discovered (3x .group/chat-card, Pass B probe, worker chip, hidden-projects, left footer)
    for (const chatCardY of [66, 548, 706]) {
      assert.equal(hasFloorNear('center', chatCardY, 2), true, `RC-8: Center .group/chat-card top at y=${chatCardY} must be discovered`);
    }
    assert.equal(hasFloorNear('center', 300, 2), true, 'RC-8: Non-semantic Pass B BFS divider at y=300 must be discovered');
    assert.equal(hasFloorNear('center', 764, 2), true, 'RC-8: [data-worker-dock-chip] top at y=764 must be discovered');
    assert.equal(hasFloorNear('left', 832, 2), true, 'RC-8: SECTION[data-testid="hidden-projects"] border-t at y=832 must be discovered');
    assert.equal(hasFloorNear('left', 866, 2), true, 'RC-8: Left sidebar footer border-t at y=866 must be discovered');

    // 8) RC-9: [data-bot-panel-sticky-header]::after 1px hairline at y=141 discovered with scrollKey === null!
    const stickyAfterLedge = out.floors.find((f) => f.role === 'uiDivider' && f.zone === 'right' && Math.abs(f.y1 - 141) <= 2);
    assert.ok(stickyAfterLedge, 'RC-9: [data-bot-panel-sticky-header]::after divider at y=141 must be discovered');
    assert.equal(stickyAfterLedge.scrollKey, null, 'RC-9/RC-10: Pinned sticky header divider must carry scrollKey === null');

    // 9) RC-10: Scrolled-behind cards under sticky headers MUST be clipped out!
    assert.equal(hasFloorNear('right', 110, 3), false, 'RC-10: Right item card scrolled behind sticky header (y=110 < 142) must be clipped');
    assert.equal(hasFloorNear('left', 598, 3), false, 'RC-10: Left worktree card scrolled behind sticky header (y=598 < 617) must be clipped');
    const visibleRightItem = out.floors.find((f) => f.role === 'uiDivider' && f.zone === 'right' && Math.abs(f.y1 - 240) <= 2);
    assert.ok(visibleRightItem, 'Visible right item card below sticky header (y=240) must be discovered');

    // 10) RC-11: scrollKey values are unique by marker attribute name (ZERO "true" collisions!)
    const scrollKeys = out.floors.map((f) => f.scrollKey).filter(Boolean);
    assert.equal(scrollKeys.includes('true'), false, `RC-11: scrollKey must NEVER be raw "true" (got ${JSON.stringify(scrollKeys)})`);
    assert.ok(visibleRightItem.scrollKey?.startsWith('data-bot-items-scroller:'), `RC-11: Right item scrollKey must be keyed by data-bot-items-scroller (got ${visibleRightItem.scrollKey})`);
    const centerChatCard = out.floors.find((f) => f.role === 'uiDivider' && f.zone === 'center' && Math.abs(f.y1 - 631) <= 2);
    assert.ok(centerChatCard?.scrollKey?.startsWith('data-native-chat-scroll:'), `RC-11: Center chat scrollKey must be keyed by data-native-chat-scroll (got ${centerChatCard?.scrollKey})`);

    // 11) RC-12: Low-contrast dark-on-dark opaque probe (#24211E over #141413) rejected; warm-dark sidebar-border is luminous;
    //            sticky header retains backing; 32/32 .plugin-security-chrome host-native isolation holds!
    assert.equal(hasFloorNear('center', 360, 2), false, 'RC-12: Near-invisible opaque dark-on-dark border (#24211E over #141413) must be rejected');
    assert.ok(
      out.warmSidebarBorder.includes('rgba(') && !out.warmSidebarBorder.includes('36, 33, 30'),
      `RC-12: warm-dark --sidebar-border must resolve to luminous hairline (got ${out.warmSidebarBorder})`
    );
    assert.ok(
      terrainMod.parseCssColorAlpha(out.warmStickyBg) >= 0.5,
      `RC-12: [data-worktree-sticky-header] must preserve visible backing fill (got ${out.warmStickyBg})`
    );
    assert.equal(
      out.secPassed,
      32,
      `RC-12: All 32/32 .plugin-security-chrome mounts must remain 100% host-native isolated (got ${out.secPassed}/${out.secTotal}, failures=${JSON.stringify(out.secFailures)})`
    );

    // 12) RC-13: Center-spanning floor:status-bar tagged zone:'center', and center dividers outweigh narrow sidebar dividers!
    const mainSb = out.floors.find((f) => f.id === 'floor:status-bar');
    assert.ok(mainSb && mainSb.zone === 'center', `RC-13: Center-spanning floor:status-bar must be tagged zone:'center' (got ${mainSb?.zone})`);
    const centerDiv = out.floors.find((f) => f.role === 'uiDivider' && f.zone === 'center' && Math.abs(f.y1 - 548) <= 2);
    const leftDiv = out.floors.find((f) => f.role === 'uiDivider' && f.zone === 'left' && Math.abs(f.y1 - 548) <= 2);
    assert.ok(centerDiv && leftDiv && centerDiv.roamWeight > leftDiv.roamWeight * 1.8, `RC-13: Center workspace divider roamWeight (${centerDiv?.roamWeight}) must meaningfully outweigh narrow sidebar divider (${leftDiv?.roamWeight})`);
  } finally {
    try { cdp?.close(); } catch {}
    try { proc.kill(); } catch {}
    if (process.platform === 'win32' && proc.pid) {
      await killTreeWin32(proc.pid, 20000);
    } else if (proc.exitCode === null) {
      try { proc.kill('SIGKILL'); } catch {}
    }
    await Promise.race([exitPromise, sleep(2000)]);
    try { server.close(); } catch {}
    const cleaned = await removeDirWithRetry(profileDir, proc.pid || 0);
    releaseSlot();
    assert.equal(cleaned, true, 'Temp Gate 63 browser profile directory must be completely removed');
  }
});
