// Gate 60: Mascot Performance Overhaul, Expressive Inter-Mascot Interactions ("借过" & Peer Choreography) & Full-UI Divider-Line Ledges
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
  'orca-301-gate-',
  'orca-304-gate-',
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
    // Newly created profile dir (< 4s old) whose browser is still booting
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

async function acquireBrowserGateSlot(maxWaitMs = 24000) {
  const inFullGateSuite = process.env.npm_lifecycle_event === 'test:gates';
  if (inFullGateSuite) {
    // Allow fast pure-Node gates (e.g. Gate 3.4, Gate 5.10) and initial sibling browsers to settle first
    await sleep(2500);
  }
  const lockPath = path.join(os.tmpdir(), 'orca-gate60-browser.lock');
  const startMs = Date.now();
  const deadline = startMs + maxWaitMs;
  while (Date.now() < deadline) {
    const elapsed = Date.now() - startMs;
    const maxAllowedSiblings = inFullGateSuite && elapsed < 14000 ? 0 : 1;
    if (countActiveSiblingBrowserProfiles() <= maxAllowedSiblings) {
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

async function removeDirWithRetry(dir, pid = 0) {
  for (let i = 0; i < 100; i += 1) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      if (!fs.existsSync(dir)) return true;
    } catch {}
    if ((i === 4 || i === 15 || i === 35 || i === 65) && pid > 0) await killTreeWin32(pid, 10000);
    await sleep(150);
  }
  return !fs.existsSync(dir);
}

function makeRichMockDom(opts = {}) {
  const vw = opts.width ?? 1600;
  const vh = opts.height ?? 1000;
  const chatScrollOffset = opts.chatScrollOffset ?? 0;

  const makeEl = (tag, { attrs = {}, className = '', style = {}, rect = null, text = '' } = {}) => {
    const attrMap = new Map(Object.entries(attrs));
    const children = [];
    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      id: attrs.id || '',
      className,
      style: { ...style },
      textContent: text,
      parentNode: null,
      parentElement: null,
      children,
      _rect: rect,
      getAttribute(k) {
        if (k === 'class') return this.className;
        if (k === 'id') return this.id || null;
        return attrMap.has(k) ? String(attrMap.get(k)) : null;
      },
      hasAttribute(k) {
        if (k === 'class') return Boolean(this.className);
        if (k === 'id') return Boolean(this.id);
        return attrMap.has(k);
      },
      setAttribute(k, v) {
        if (k === 'class') this.className = String(v);
        else if (k === 'id') this.id = String(v);
        else attrMap.set(k, String(v));
      },
      appendChild(child) {
        child.parentNode = this;
        child.parentElement = this;
        children.push(child);
        return child;
      },
      getBoundingClientRect() {
        if (!this._rect) return { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
        const { x, y, width, height } = this._rect;
        return { x, y, left: x, top: y, width, height, right: x + width, bottom: y + height };
      },
      matchesSingle(sel) {
        let rest = sel.trim();
        if (!rest) return false;
        if (/\s+/.test(rest)) {
          const parts = rest.split(/\s+/);
          const leaf = parts[parts.length - 1];
          if (!this.matchesSingle(leaf)) return false;
          let anc = this.parentNode;
          const parentSel = parts.slice(0, -1).join(' ');
          while (anc) {
            if (anc.matchesSingle && anc.matchesSingle(parentSel)) return true;
            anc = anc.parentNode;
          }
          return false;
        }
        const idM = /#([A-Za-z0-9_-]+)/.exec(rest);
        if (idM) {
          if (this.id !== idM[1]) return false;
          rest = rest.replace(idM[0], '');
        }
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
      querySelectorAll(selector) {
        const parts = String(selector || '').split(',').map((s) => s.trim()).filter(Boolean);
        const out = [];
        const walk = (node) => {
          for (const child of node.children) {
            if (parts.some((p) => child.matchesSingle(p))) out.push(child);
            walk(child);
          }
        };
        walk(this);
        return out;
      },
      querySelector(selector) {
        return this.querySelectorAll(selector)[0] || null;
      },
    };
    return el;
  };

  const root = makeEl('div', { attrs: { id: 'root' }, rect: { x: 0, y: 0, width: vw, height: vh } });

  // Left sidebar (x=0..268) with visible border-bottom dividers + explicit resize handle
  const leftSidebar = makeEl('aside', {
    attrs: { 'data-app-left-column': '1' },
    className: 'bg-worktree-sidebar',
    rect: { x: 0, y: 0, width: 268, height: vh - 28 },
  });
  leftSidebar.appendChild(makeEl('div', {
    style: { borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'rgba(148,163,184,0.28)' },
    rect: { x: 4, y: 40, width: 260, height: 36 },
  }));
  leftSidebar.appendChild(makeEl('div', {
    attrs: { 'data-sidebar-bots-resize-handle': '1', role: 'separator', 'aria-orientation': 'horizontal' },
    rect: { x: 4, y: 260, width: 260, height: 4 },
  }));
  leftSidebar.appendChild(makeEl('div', {
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.32)' },
    rect: { x: 4, y: 924, width: 260, height: 40 },
  }));
  root.appendChild(leftSidebar);

  // Top tab bar (y=0..38)
  root.appendChild(makeEl('div', {
    attrs: { 'data-tab-strip-scroller': '1' },
    className: 'bg-tab-bar',
    style: { borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'rgba(148,163,184,0.28)' },
    rect: { x: 268, y: 0, width: vw - 588, height: 38 },
  }));

  // Center chat scroll container (y=96..790) — clips scrolled-out cards strictly!
  const chatScroll = makeEl('div', {
    attrs: { 'data-native-chat-scroll': '1', id: 'chat-scroll' },
    style: { overflowY: 'auto', overflowX: 'hidden' },
    rect: { x: 276, y: 96, width: vw - 604, height: 694 },
  });
  // Card 1: scrolled ABOVE scroll clip box (y = 50 -> MUST BE REJECTED!)
  chatScroll.appendChild(makeEl('div', {
    className: 'bg-chat-user-surface',
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.35)' },
    rect: { x: 300, y: 50, width: 640, height: 42 },
  }));
  // Card 2: visible chat card (moves with chatScrollOffset!)
  chatScroll.appendChild(makeEl('div', {
    className: 'native-chat-question-card-surface',
    attrs: { 'data-native-chat-tool-run-state': 'done' },
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(129,140,248,0.4)' },
    rect: { x: 300, y: 220 + chatScrollOffset, width: 680, height: 110 },
  }));
  // Card 2b: divider directly beneath .plugin-security-chrome (y=400 <= sr.bottom(370)+56 -> MUST BE CARVED OUT by P1-6!)
  chatScroll.appendChild(makeEl('div', {
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.35)' },
    rect: { x: 528, y: 400, width: 240, height: 24 },
  }));
  // Card 3: co-linear adjacent horizontal segments (gap = 8px, dy = 3px, safely below .plugin-security-chrome clearance -> MUST MERGE into one walkable ledge!)
  chatScroll.appendChild(makeEl('div', {
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.35)' },
    rect: { x: 300, y: 450, width: 220, height: 32 },
  }));
  chatScroll.appendChild(makeEl('div', {
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.35)' },
    rect: { x: 528, y: 453, width: 240, height: 32 },
  }));
  // Card 4: explicit <hr> separator
  chatScroll.appendChild(makeEl('hr', {
    rect: { x: 300, y: 520, width: 680, height: 2 },
  }));
  // Card 5: narrow stub (width 42 < 60 -> MUST BE REJECTED!)
  chatScroll.appendChild(makeEl('div', {
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.4)' },
    rect: { x: 300, y: 600, width: 42, height: 28 },
  }));
  // Card 6: scrolled BELOW scroll clip box (y = 820 > 790 -> MUST BE REJECTED!)
  chatScroll.appendChild(makeEl('div', {
    className: 'bg-chat-code-surface',
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.4)' },
    rect: { x: 300, y: 820, width: 680, height: 80 },
  }));
  root.appendChild(chatScroll);

  // Main Composer (y=830..940)
  root.appendChild(makeEl('div', {
    attrs: { 'data-native-chat-dock': '1' },
    className: 'bg-chat-composer-surface',
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.35)' },
    rect: { x: 310, y: 830, width: 880, height: 110 },
  }));

  // Right panel (x=1280..1600) with cards + horizontal split handle
  const rightPanel = makeEl('section', {
    attrs: { 'data-right-sidebar-panel': '1' },
    rect: { x: vw - 320, y: 38, width: 320, height: vh - 66 },
  });
  rightPanel.appendChild(makeEl('div', {
    attrs: { 'data-item-card': 'item-1' },
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.32)' },
    rect: { x: vw - 308, y: 180, width: 296, height: 96 },
  }));
  rightPanel.appendChild(makeEl('div', {
    attrs: { 'data-panel-resize-handle-id': 'right-split', role: 'separator', 'aria-orientation': 'horizontal' },
    rect: { x: vw - 314, y: 660, width: 308, height: 4 },
  }));
  root.appendChild(rightPanel);

  // EXCLUDED ELEMENTS (ZERO ledges permitted on or overlapping any of these!)
  root.appendChild(makeEl('div', {
    className: 'plugin-security-chrome',
    style: { borderTopWidth: '2px', borderTopStyle: 'solid', borderTopColor: '#ef4444' },
    rect: { x: 520, y: 310, width: 260, height: 60 },
  }));
  root.appendChild(makeEl('div', {
    attrs: { inert: '' },
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: '#fff' },
    rect: { x: 340, y: 650, width: 300, height: 40 },
  }));
  root.appendChild(makeEl('div', {
    attrs: { 'aria-hidden': 'true' },
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: '#fff' },
    rect: { x: 340, y: 710, width: 300, height: 40 },
  }));
  root.appendChild(makeEl('div', {
    attrs: { 'data-floating-terminal-panel': '1' },
    style: { display: 'none', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: '#fff' },
    rect: { x: 340, y: 750, width: 300, height: 40 },
  }));
  root.appendChild(makeEl('div', {
    style: { opacity: '0.05', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: '#fff' },
    rect: { x: 680, y: 710, width: 260, height: 40 },
  }));

  // Bottom status bar (y=972..1000)
  root.appendChild(makeEl('footer', {
    attrs: { 'data-orca-status-bar': '1' },
    rect: { x: 0, y: vh - 28, width: vw, height: 28 },
  }));

  const win = {
    innerWidth: vw,
    innerHeight: vh,
    devicePixelRatio: 1.5,
    getComputedStyle(el) {
      const s = el?.style || {};
      return {
        display: s.display || 'block',
        visibility: s.visibility || 'visible',
        opacity: s.opacity !== undefined ? String(s.opacity) : '1',
        overflowX: s.overflowX || 'visible',
        overflowY: s.overflowY || 'visible',
        borderTopWidth: s.borderTopWidth || '0px',
        borderTopStyle: s.borderTopStyle || 'none',
        borderTopColor: s.borderTopColor || 'rgba(0,0,0,0)',
        borderBottomWidth: s.borderBottomWidth || '0px',
        borderBottomStyle: s.borderBottomStyle || 'none',
        borderBottomColor: s.borderBottomColor || 'rgba(0,0,0,0)',
      };
    },
  };

  return {
    documentElement: { clientWidth: vw, clientHeight: vh },
    body: root,
    defaultView: win,
    getElementById: (id) => (id === 'root' ? root : null),
    querySelectorAll: (sel) => root.querySelectorAll(sel),
    querySelector: (sel) => root.querySelector(sel),
  };
}

test('Gate 60.1: All 3 "借过" (Yield / Pass-By) variants execute genuine multi-phase physical trajectories (Leap-Frog Vault, Narrow Side-Step Bow & Scurry, Pi Aerial Swoop)', () => {
  const baseDoc = makeRichMockDom();
  const terrain = terrainMod.extractOrcaTerrain(baseDoc);
  const compFloor = terrain.floors.find((f) => f.role === 'composer');
  assert.ok(compFloor, 'Composer floor must exist');

  // --- Variant 1A: Cat Leap-Frog Vault over Dragon (leap_over) ---
  const fsm1 = lifecycleMod.createEcosystemController({
    terrain,
    seed: 6001,
    config: { roamPhaseEndSec: 600, homingFullSec: 700 },
  });
  fsm1.upsertSession({ sessionId: 'cat-v1', agent: 'antigravity', status: 'roaming', projectKey: 'p1' });
  fsm1.upsertSession({ sessionId: 'drg-v1', agent: 'codex', status: 'resting', projectKey: 'p2' });
  fsm1.step(0.75);

  const catRoute = terrainMod.computeTerrainRoute(
    terrain,
    { x: compFloor.x1 + 90, y: compFloor.y1, surfaceId: compFloor.id },
    { x: compFloor.x1 + 420, y: compFloor.y1, surfaceId: compFloor.id },
    'cat',
    { mode: 'roam' }
  );
  fsm1.stagePetForVerification('drg-v1', {
    x: compFloor.x1 + 190,
    y: compFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: compFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 30,
    route: null,
  });
  fsm1.stagePetForVerification('cat-v1', {
    x: compFloor.x1 + 90,
    y: compFloor.y1,
    surfaceId: compFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_roaming',
    modeRemainingSec: 30,
    route: catRoute,
  });

  let catMinY = compFloor.y1;
  let catMinCoilScaleY = 1;
  let catMaxStretchScaleY = 1;
  let catMaxAbsRot = 0;
  let catLandingSquash = 1;
  let drgMinCrouchScaleY = 1;
  let sawVaultWindFx = false;
  let sawDustFx = false;
  const phasesSeen = new Set();

  for (let f = 0; f < 160; f += 1) {
    fsm1.step(1 / 60);
    const fx = fsm1.drainInteractionEffects();
    for (const e of fx) {
      if (e.kind === 'wind') sawVaultWindFx = true;
      if (e.kind === 'dust') sawDustFx = true;
    }
    const c = fsm1.getPet('cat-v1');
    const d = fsm1.getPet('drg-v1');
    if (c.y < catMinY) catMinY = c.y;
    if (c.animTransform?.phase) phasesSeen.add(c.animTransform.phase);
    if (c.animTransform?.phase === 'anticipation') catMinCoilScaleY = Math.min(catMinCoilScaleY, c.animTransform.scaleY);
    if (c.animTransform?.phase === 'vault') {
      catMaxStretchScaleY = Math.max(catMaxStretchScaleY, c.animTransform.scaleY);
      catMaxAbsRot = Math.max(catMaxAbsRot, Math.abs(c.animTransform.rotateRad));
    }
    if (c.animTransform?.phase === 'landing') catLandingSquash = Math.min(catLandingSquash, c.animTransform.scaleY);
    if (d.passingState?.mode === 'polite_pass_yield') {
      drgMinCrouchScaleY = Math.min(drgMinCrouchScaleY, d.animTransform.scaleY);
    }
  }
  assert.ok(phasesSeen.has('anticipation') && phasesSeen.has('vault') && phasesSeen.has('landing'),
    `Cat Leap-Frog Vault must execute all 3 phases, saw: ${[...phasesSeen].join(',')}`);
  assert.ok(compFloor.y1 - catMinY >= 40, `Cat vault arc height must be >= 40px (got ${(compFloor.y1 - catMinY).toFixed(1)}px)`);
  assert.ok(catMinCoilScaleY <= 0.84, `Cat anticipation coil scaleY must be <= 0.84 (got ${catMinCoilScaleY})`);
  assert.ok(catMaxStretchScaleY >= 1.15, `Cat takeoff stretch scaleY must be >= 1.15 (got ${catMaxStretchScaleY})`);
  assert.ok(catMaxAbsRot >= 1.5, `Cat mid-air tuck-flip must sweep full rotation (max |rot|=${catMaxAbsRot.toFixed(2)}rad)`);
  assert.ok(catLandingSquash <= 0.82, `Cat landing squash scaleY must be <= 0.82 (got ${catLandingSquash})`);
  assert.ok(drgMinCrouchScaleY <= 0.76, `Yielding Dragon must politely crouch low (scaleY=${drgMinCrouchScaleY} <= 0.76)`);
  assert.equal(sawVaultWindFx && sawDustFx, true, 'Leap-Frog Vault must emit dust & wind micro-particles');
  assert.ok(fsm1.getPet('cat-v1').x > fsm1.getPet('drg-v1').x + 35, 'Cat must land cleanly past Dragon');
  fsm1.dispose();

  // --- Variant 1B: Dragon Leap-Frog Vault over Whale (polite_pass on open headroom) ---
  const fsm1b = lifecycleMod.createEcosystemController({
    terrain,
    seed: 6002,
    config: { roamPhaseEndSec: 600, homingFullSec: 700 },
  });
  fsm1b.upsertSession({ sessionId: 'drg-v1b', agent: 'codex', status: 'roaming', projectKey: 'p1' });
  fsm1b.upsertSession({ sessionId: 'whl-v1b', agent: 'dsh', status: 'resting', projectKey: 'p2' });
  fsm1b.step(0.75);

  const drgRoute = terrainMod.computeTerrainRoute(
    terrain,
    { x: compFloor.x1 + 90, y: compFloor.y1, surfaceId: compFloor.id },
    { x: compFloor.x1 + 420, y: compFloor.y1, surfaceId: compFloor.id },
    'dragon',
    { mode: 'roam' }
  );
  fsm1b.stagePetForVerification('whl-v1b', {
    x: compFloor.x1 + 190,
    y: compFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: compFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 30,
    route: null,
  });
  fsm1b.stagePetForVerification('drg-v1b', {
    x: compFloor.x1 + 90,
    y: compFloor.y1,
    surfaceId: compFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_roaming',
    modeRemainingSec: 30,
    route: drgRoute,
  });

  let drgMinY = compFloor.y1;
  let drgStretchY = 1;
  let drgSquashY = 1;
  let drgMaxRot = 0;
  let whlCrouchY = 1;
  for (let f = 0; f < 240; f += 1) {
    fsm1b.step(1 / 60);
    const d = fsm1b.getPet('drg-v1b');
    const w = fsm1b.getPet('whl-v1b');
    if (d.y < drgMinY) drgMinY = d.y;
    if (d.animTransform?.phase === 'vault') {
      drgStretchY = Math.max(drgStretchY, d.animTransform.scaleY);
      drgMaxRot = Math.max(drgMaxRot, Math.abs(d.animTransform.rotateRad));
    }
    if (d.animTransform?.phase === 'landing') {
      drgSquashY = Math.min(drgSquashY, d.animTransform.scaleY);
    }
    if (w.passingState?.mode === 'polite_pass_yield') {
      whlCrouchY = Math.min(whlCrouchY, w.animTransform.scaleY);
    }
  }
  assert.ok(compFloor.y1 - drgMinY >= 32, `Dragon polite_pass vault arc must reach >= 32px (got ${(compFloor.y1 - drgMinY).toFixed(1)}px)`);
  assert.ok(drgStretchY >= 1.15 && drgSquashY <= 0.80 && drgMaxRot >= 0.25,
    `Dragon vault must show stretch (${drgStretchY}), landing squash (${drgSquashY}), and pitch tilt (${drgMaxRot.toFixed(2)}rad)`);
  assert.ok(whlCrouchY <= 0.76, `Yielding Whale must crouch politely (scaleY=${whlCrouchY})`);
  fsm1b.dispose();

  // --- Variant 2: Narrow-Clearance Polite Side-Step Bow & Tiptoe Scurry (headroom < 44px!) ---
  const tightTerrain = {
    ...terrain,
    floors: [
      ...terrain.floors,
      {
        id: 'floor:low-ceiling',
        kind: 'floor',
        role: 'uiDivider',
        ledgeTag: 'chat-card',
        zone: 'center',
        x1: compFloor.x1,
        x2: compFloor.x2,
        y1: compFloor.y1 - 68, // blocker height ~44px -> headroom = 68 - 44 = 24px < 44px!
        y2: compFloor.y1 - 68,
        length: compFloor.length,
        normalX: 0,
        normalY: -1,
        priority: 0.7,
        roamWeight: 0.7,
        shallowTop: false,
        roamable: true,
      },
    ],
  };
  tightTerrain.floorsByY = tightTerrain.floors.slice().sort((a, b) => a.y1 - b.y1);
  tightTerrain.surfaces = [...tightTerrain.floors, ...tightTerrain.walls];
  tightTerrain.surfaceById = new Map(tightTerrain.surfaces.map((s) => [s.id, s]));

  const narrowBypass = terrainMod.planCollisionBypass(
    { sessionId: 'cat-n', species: 'cat', x: compFloor.x1 + 110, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' },
    { sessionId: 'drg-n', species: 'dragon', x: compFloor.x1 + 185, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' },
    tightTerrain,
    1
  );
  assert.equal(narrowBypass.kind, 'polite_pass');
  assert.equal(narrowBypass.yieldVariant, 'narrow_sidestep', 'Headroom < 44px must select Variant 2 narrow_sidestep');

  const fsm2 = lifecycleMod.createEcosystemController({
    terrain: tightTerrain,
    seed: 6003,
    config: { roamPhaseEndSec: 600, homingFullSec: 700 },
  });
  fsm2.upsertSession({ sessionId: 'cat-v2', agent: 'antigravity', status: 'roaming', projectKey: 'p1' });
  fsm2.upsertSession({ sessionId: 'drg-v2', agent: 'codex', status: 'resting', projectKey: 'p2' });
  fsm2.step(0.75);
  const narrowRoute = {
    species: 'cat',
    mode: 'roam',
    reachable: true,
    isAerial: false,
    totalDistance: 320,
    waypoints: [
      { x: compFloor.x1 + 90, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', edgeType: 'start' },
      { x: compFloor.x1 + 410, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', edgeType: 'walk' },
    ],
  };
  fsm2.stagePetForVerification('drg-v2', {
    x: compFloor.x1 + 185,
    y: compFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: compFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 30,
    route: null,
  });
  fsm2.stagePetForVerification('cat-v2', {
    x: compFloor.x1 + 90,
    y: compFloor.y1,
    surfaceId: compFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_roaming',
    modeRemainingSec: 30,
    route: narrowRoute,
  });

  let sawScurry = false;
  let scurryPosTilt = false;
  let scurryNegTilt = false;
  let scurryMaxHop = 0;
  let sawYieldBow = false;
  let sawScurryDust = false;
  for (let f = 0; f < 180; f += 1) {
    fsm2.step(1 / 60);
    for (const e of fsm2.drainInteractionEffects()) {
      if (e.kind === 'dust') sawScurryDust = true;
    }
    const c = fsm2.getPet('cat-v2');
    const d = fsm2.getPet('drg-v2');
    if (c.animTransform?.variant === 'narrow_sidestep' && c.animTransform?.phase === 'scurry') {
      sawScurry = true;
      scurryMaxHop = Math.max(scurryMaxHop, compFloor.y1 - c.y);
      if (c.animTransform.rotateRad > 0.1) scurryPosTilt = true;
      if (c.animTransform.rotateRad < -0.1) scurryNegTilt = true;
    }
    if (d.animTransform?.variant === 'narrow_sidestep' && d.animTransform?.phase === 'bow' && Math.abs(d.animTransform.rotateRad) >= 0.18) {
      sawYieldBow = true;
    }
  }
  assert.equal(sawScurry && scurryPosTilt && scurryNegTilt, true, 'Narrow clearance must play tiptoe scurry with alternating ±tilt');
  assert.ok(scurryMaxHop >= 5 && scurryMaxHop <= 10, `Tiptoe scurry micro-hops must be in [5, 10]px (got ${scurryMaxHop.toFixed(1)}px)`);
  assert.equal(sawYieldBow, true, 'Yielder in narrow clearance must step back & bow politely');
  assert.equal(sawScurryDust, true, 'Tiptoe scurry must emit footstep dust puffs');
  fsm2.dispose();

  // --- Variant 3: Pi Hummingbird Aerial Swoop-Over (aerial_swoop) ---
  const fsm3 = lifecycleMod.createEcosystemController({
    terrain,
    seed: 6004,
    config: { roamPhaseEndSec: 600, homingFullSec: 700 },
  });
  fsm3.upsertSession({ sessionId: 'pi-v3', agent: 'pi', status: 'roaming', projectKey: 'p1' });
  fsm3.upsertSession({ sessionId: 'whl-v3', agent: 'dsh', status: 'resting', projectKey: 'p2' });
  fsm3.step(0.75);
  const piWalk = {
    species: 'pi',
    mode: 'roam',
    reachable: true,
    isAerial: false,
    totalDistance: 300,
    waypoints: [
      { x: compFloor.x1 + 90, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', edgeType: 'start' },
      { x: compFloor.x1 + 390, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', edgeType: 'walk' },
    ],
  };
  fsm3.stagePetForVerification('whl-v3', {
    x: compFloor.x1 + 185,
    y: compFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: compFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 30,
    route: null,
  });
  fsm3.stagePetForVerification('pi-v3', {
    x: compFloor.x1 + 90,
    y: compFloor.y1,
    surfaceId: compFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_roaming',
    modeRemainingSec: 30,
    route: piWalk,
  });

  let piMinY = compFloor.y1;
  let piMaxBank = 0;
  let sawPiShimmer = false;
  for (let f = 0; f < 160; f += 1) {
    fsm3.step(1 / 60);
    for (const e of fsm3.drainInteractionEffects()) {
      if (e.kind === 'wind') sawPiShimmer = true;
    }
    const p = fsm3.getPet('pi-v3');
    if (p.y < piMinY) piMinY = p.y;
    if (p.animTransform?.variant === 'aerial_swoop') {
      piMaxBank = Math.max(piMaxBank, Math.abs(p.animTransform.rotateRad));
    }
  }
  assert.ok(compFloor.y1 - piMinY >= 36, `Pi aerial swoop-over climb must be >= 36px (got ${(compFloor.y1 - piMinY).toFixed(1)}px)`);
  assert.ok(piMaxBank >= 0.20, `Pi aerial swoop must bank cleanly (max |rot|=${piMaxBank.toFixed(2)}rad)`);
  assert.equal(sawPiShimmer, true, 'Pi aerial swoop must emit wing-shimmer wind particles');
  fsm3.dispose();
});

test('Gate 60.2: Upgraded peer interactions (High-Five mirror leap, alternating Huddle Chat turns, Cheer/Comfort hearts, Tandem play) & instant cancellation', () => {
  const terrain = terrainMod.extractOrcaTerrain(makeRichMockDom());
  const compFloor = terrain.floors.find((f) => f.role === 'composer');

  const scenarios = [
    { id: 'high_five', expectVariant: 'high_five', expectFx: 'star' },
    { id: 'warm_chat', expectVariant: 'huddle_chat', expectFx: 'note' },
    { id: 'cheer_wave', expectVariant: 'cheer_comfort', expectFx: 'heart' },
    { id: 'surprise_hi', expectVariant: 'tandem_play', expectFx: 'spark' },
  ];

  for (const sc of scenarios) {
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 6010,
      config: { roamPhaseEndSec: 600, homingFullSec: 700, baseEncounterProb: 0 },
    });
    fsm.upsertSession({ sessionId: 'a', agent: 'antigravity', status: 'roaming', projectKey: 'p1', groupId: 'g1' });
    fsm.upsertSession({ sessionId: 'b', agent: 'claude', status: 'roaming', projectKey: 'p1', groupId: 'g1' });
    fsm.step(0.75);
    fsm.stagePetForVerification('a', {
      x: compFloor.x1 + 200,
      y: compFloor.y1,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_roaming',
      modeRemainingSec: 30,
      route: null,
    });
    fsm.stagePetForVerification('b', {
      x: compFloor.x1 + 260,
      y: compFloor.y1,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_roaming',
      modeRemainingSec: 30,
      route: null,
    });

    // Inject paired encounter greeting directly on internal pets
    const pMap = fsm.getInternalPetsMap();
    const pA = pMap.get('a');
    const pB = pMap.get('b');
    pA.greeting = { peerId: 'b', peerSpecies: 'clawd', choreography: sc.id, role: 'A', remainingSec: 2.0, durationSec: 2.0, affiliated: true, pose: 'spinHop', spark: true, sym: 'spark' };
    pB.greeting = { peerId: 'a', peerSpecies: 'cat', choreography: sc.id, role: 'B', remainingSec: 2.0, durationSec: 2.0, affiliated: true, pose: 'cheerSticks', spark: true, sym: 'note' };

    let minOffsetY = 0;
    let sawFx = false;
    let turn1SpeakerA = false;
    let turn2SpeakerB = false;
    let sawApex = false;
    let sawPerkUp = false;

    for (let f = 0; f < 130; f += 1) {
      fsm.step(1 / 60);
      for (const e of fsm.drainInteractionEffects()) {
        if (e.kind === sc.expectFx) sawFx = true;
      }
      const sa = fsm.getPet('a');
      const sb = fsm.getPet('b');
      if (sa.animTransform?.variant === sc.expectVariant) {
        minOffsetY = Math.min(minOffsetY, sa.animTransform.offsetY);
        if (sa.animTransform.phase === 'apex') sawApex = true;
        if (f < 55 && sa.animTransform.turnSpeaker && !sb.animTransform.turnSpeaker) turn1SpeakerA = true;
        if (f > 65 && f < 115 && sb.animTransform.turnSpeaker && !sa.animTransform.turnSpeaker) turn2SpeakerB = true;
      }
      if (sb.animTransform?.phase === 'perk_up' && sb.animTransform.scaleY >= 1.08) sawPerkUp = true;
    }

    assert.equal(sawFx, true, `${sc.id} must emit ${sc.expectFx} micro-particles`);
    if (sc.id === 'high_five') {
      assert.ok(minOffsetY <= -22 && sawApex, `high_five must leap >= 22px with apex hang-time (minOffsetY=${minOffsetY})`);
    } else if (sc.id === 'warm_chat') {
      assert.equal(turn1SpeakerA && turn2SpeakerB, true, 'warm_chat must alternate speaking turns between Role A and Role B');
    } else if (sc.id === 'cheer_wave') {
      assert.ok(minOffsetY <= -9 && sawPerkUp, 'cheer_wave must perform supporter pep-hops & recipient perk-up');
    } else if (sc.id === 'surprise_hi') {
      assert.ok(minOffsetY <= -14, 'surprise_hi tandem bounce must hop >= 14px');
    }
    assert.equal(fsm.getPet('a').greeting, null, `${sc.id} must settle cleanly with zero stuck greeting`);
    fsm.dispose();
  }

  // Instant clean cancellation on beginDrag & disappearing ledge
  const fsmCancel = lifecycleMod.createEcosystemController({ terrain, seed: 6020 });
  fsmCancel.upsertSession({ sessionId: 'c1', agent: 'antigravity', status: 'roaming', projectKey: 'p1' });
  fsmCancel.upsertSession({ sessionId: 'c2', agent: 'claude', status: 'roaming', projectKey: 'p1' });
  fsmCancel.step(0.75);
  const pMap = fsmCancel.getInternalPetsMap();
  pMap.get('c1').greeting = { peerId: 'c2', choreography: 'high_five', role: 'A', remainingSec: 2.0, durationSec: 2.0, affiliated: true, pose: 'spinHop', sym: 'spark' };
  pMap.get('c2').greeting = { peerId: 'c1', choreography: 'high_five', role: 'B', remainingSec: 2.0, durationSec: 2.0, affiliated: true, pose: 'cheerSticks', sym: 'note' };
  fsmCancel.beginDrag('c1', 500, 500);
  assert.equal(fsmCancel.getPet('c1').greeting, null, 'Dragging pet must immediately cancel its greeting');
  assert.equal(fsmCancel.getPet('c2').greeting, null, 'Dragging pet must immediately cancel peer greeting');
  fsmCancel.dispose();
});

test('Gate 60.3: Full-UI horizontal divider-line extraction, co-linear merge, scroll clipping, security chrome exclusion & dynamic scroll tracking/drop', () => {
  const doc0 = makeRichMockDom({ chatScrollOffset: 0 });
  const t0 = terrainMod.extractOrcaTerrain(doc0);

  const tags = new Set(t0.floors.map((f) => f.ledgeTag));
  const zones = new Set(t0.floors.map((f) => f.zone));
  assert.ok(tags.has('sidebar-divider'), 'Must discover left sidebar divider ledges');
  assert.ok(tags.has('chat-card'), 'Must discover center chat card divider ledges');
  assert.ok(tags.has('separator'), 'Must discover explicit <hr> / [role="separator"] ledges');
  assert.ok(tags.has('right-panel-card'), 'Must discover right panel card ledges');
  assert.ok(zones.has('left') && zones.has('center') && zones.has('right'), 'Ledges must cover left, center, and right zones');
  assert.ok(t0.floors.length <= 48, `Total floors must stay capped <= 48 (got ${t0.floors.length})`);

  // Co-linear adjacent segments (300..520 @ y=450 + 528..768 @ y=453) MUST merge into a single >= 450px walkable ledge!
  const mergedRow = t0.floors.find((f) => Math.abs(f.y1 - 450) <= 6 && f.zone === 'center');
  assert.ok(mergedRow && mergedRow.length >= 440, `Co-linear segments must merge cleanly (got len=${mergedRow?.length})`);

  // Scrolled-out cards (y=50 above chatScroll top=96, y=820 below chatScroll bottom=790) MUST NOT emit ledges!
  assert.equal(t0.floors.some((f) => f.role === 'uiDivider' && f.zone === 'center' && f.y1 === 50), false, 'Above-clip scrolled card must be excluded');
  assert.equal(t0.floors.some((f) => f.role === 'uiDivider' && f.zone === 'center' && Math.abs(f.y1 - 820) <= 4), false, 'Below-clip scrolled card must be excluded');

  // Narrow stub (< 60px) MUST be excluded!
  assert.equal(t0.floors.some((f) => f.length < 60), false, 'Every extracted ledge must satisfy min width >= 60px');

  // .plugin-security-chrome (x=520..780, y=310..370 + 56px standing mascot clearance -> y<=426), [inert] (y=650), [aria-hidden] (y=710), hidden floating (y=750), opacity 0.05 (y=710) MUST be strictly excluded!
  for (const f of t0.floors) {
    const hitsSec = f.y1 >= 302 && f.y1 <= 426 && f.x2 > 514 && f.x1 < 786;
    assert.equal(hitsSec, false, `Ledge ${f.id} (y=${f.y1}) must NEVER overlap .plugin-security-chrome or its 56px vertical mascot clearance`);
    assert.notEqual(f.y1, 650, 'Inert element must never generate a ledge');
    assert.notEqual(f.y1, 710, 'aria-hidden / opacity<=0.1 elements must never generate a ledge');
    assert.notEqual(f.y1, 750, 'Hidden floating panel must never generate a ledge');
  }

  // Dynamic scroll tracking (gentle dy = -24px carries standing mascot) + scroll-out drop (disappeared ledge drops smoothly!)
  const cardLedge = t0.floors.find((f) => f.role === 'uiDivider' && f.zone === 'center' && Math.abs(f.y1 - 220) <= 4);
  assert.ok(cardLedge, 'Visible chat card ledge at y=220 must exist');

  const fsm = lifecycleMod.createEcosystemController({ terrain: t0, seed: 6030 });
  fsm.upsertSession({ sessionId: 's-cat', agent: 'antigravity', status: 'resting', projectKey: 'p1' });
  fsm.step(0.75);
  fsm.stagePetForVerification('s-cat', {
    x: 500,
    y: cardLedge.y1,
    vx: 0,
    vy: 0,
    surfaceId: cardLedge.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 30,
    route: null,
  });

  // 1) Gentle scroll up by 24px -> mascot tracks smoothly to y=196!
  const tScrolledGentle = terrainMod.extractOrcaTerrain(makeRichMockDom({ chatScrollOffset: -24 }));
  fsm.setTerrain(tScrolledGentle);
  const afterGentle = fsm.getPet('s-cat');
  assert.ok(Math.abs(afterGentle.y - 196) <= 4, `Gentle scroll must track divider smoothly to y=196 (got y=${afterGentle.y})`);
  assert.equal(afterGentle.inDrop, false, 'Gentle scroll tracking must not trigger drop');

  // 2) Scroll card completely out of view (dy = -160px -> y=60 < clip.top=96) -> mascot gracefully drops down!
  const tScrolledGone = terrainMod.extractOrcaTerrain(makeRichMockDom({ chatScrollOffset: -160 }));
  fsm.setTerrain(tScrolledGone);
  const afterGone = fsm.getPet('s-cat');
  assert.equal(afterGone.inDrop, true, 'When standing divider scrolls out of view, mascot must initiate smooth gravity drop');
  // Step drop to completion -> lands cleanly on a real lower ledge (zero mid-air freeze!)
  for (let i = 0; i < 120; i += 1) fsm.step(1 / 60);
  const landed = fsm.getPet('s-cat');
  assert.equal(landed.inDrop, false, 'Dropped mascot must land smoothly on lower ledge');
  assert.equal(landed.surfaceKind, 'floor', 'Landed mascot must stand solidly on a floor/divider');
  assert.ok(landed.y > 220, `Landed mascot must drop onto a lower ledge (got y=${landed.y})`);
  fsm.dispose();
});

test('Gate 60.4: Real Blink performance, P1-5 0-ghost-pixel rotated dirty-rect & P2-3 crystal cache dispose gate', async () => {
  // 1) Verify 5/5 frozen core files SHA-256 verbatim unchanged
  for (const [rel, expected] of Object.entries(FROZEN_HASHES)) {
    assert.equal(sha256File(rel), expected, `Frozen core file ${rel} SHA-256 must remain 100% unchanged`);
  }

  const browser = findBrowserBinary();
  assert.ok(browser, 'Headless Edge/Chrome binary must be available for Blink performance gate');

  // Deterministic cross-process browser slot coordination (replaces brittle fixed sleep)
  const releaseSlot = await acquireBrowserGateSlot(24000);

  const bundle = bundleMod.buildCompanionBundle({
    config: { enabled: true, theme: 'obsidian-dark', bgMode: 'off', dockMode: 'ecosystem', renderMode: 'faithful32' },
  });

  const dividerCards = Array.from({ length: 12 }, (_, i) => `
    <div class="native-chat-question-card-surface" style="margin:12px 24px;padding:12px;border-top:1px solid rgba(148,163,184,0.3);border-bottom:1px solid rgba(148,163,184,0.18);">Card ${i + 1}</div>
    ${i % 3 === 1 ? '<hr style="margin:8px 24px;border:0;border-top:1px solid rgba(148,163,184,0.3);" />' : ''}`).join('');
  const html = `<!DOCTYPE html><html class="dark"><head><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0;padding:0} html,body,#root{width:100vw;height:100vh;overflow:hidden;background:#0d1117;color:#e2e8f0}
    #shell{display:flex;flex-direction:column;width:100%;height:100%} #row{display:flex;flex:1;min-height:0}
  </style></head><body><div id="root"><div id="shell" data-shell-card="">
    <div id="row">
      <aside data-app-left-column="" style="width:260px;border-right:1px solid rgba(148,163,184,0.25);display:flex;flex-direction:column;">
        <div style="height:40px;border-bottom:1px solid rgba(148,163,184,0.25);">Search</div>
        <div data-sidebar-bots-resize-handle="" role="separator" style="height:4px;border-top:1px solid rgba(148,163,184,0.3);"></div>
        <div style="flex:1;">Projects</div>
        <div style="height:36px;border-top:1px solid rgba(148,163,184,0.25);">Footer</div>
      </aside>
      <main style="flex:1;display:flex;flex-direction:column;min-width:0;">
        <div data-tab-strip-scroller="" style="height:38px;border-bottom:1px solid rgba(148,163,184,0.26);">Tabs</div>
        <div data-native-chat-scroll="" style="flex:1;overflow-y:auto;">${dividerCards}</div>
        <div class="bg-chat-composer-surface" data-native-chat-dock="" style="margin:8px 24px;height:86px;border-top:1px solid rgba(148,163,184,0.35);">Composer</div>
      </main>
      <section data-right-sidebar-panel="" style="width:300px;border-left:1px solid rgba(148,163,184,0.25);display:flex;flex-direction:column;">
        <div style="height:38px;border-bottom:1px solid rgba(148,163,184,0.26);">Right Tabs</div>
        <div data-item-card="1" style="margin:12px;height:90px;border-top:1px solid rgba(148,163,184,0.3);">Item 1</div>
        <div data-item-card="2" style="margin:12px;height:90px;border-top:1px solid rgba(148,163,184,0.3);">Item 2</div>
      </section>
    </div>
    <div class="plugin-security-chrome" style="position:fixed;top:120px;left:500px;width:220px;height:60px;border-top:2px solid #ef4444;">Security Chrome</div>
    <footer data-orca-status-bar="" style="height:28px;border-top:1px solid rgba(148,163,184,0.26);">Status</footer>
  </div></div></body></html>`;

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

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-gate60-'));
  const proc = spawn(
    browser,
    [
      '--headless=new',
      '--inprivate',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${profileDir}`,
      '--window-size=1600,1000',
      '--force-device-scale-factor=2',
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

    // Deterministic DOM-ready polling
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

    const res = await cdp.evaluate(
      `(() => {
        const terrainMod = window.__ORCA_PRISM_TERRAIN__;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__;
        const insignia = window.__ORCA_PRISM_MODEL_INSIGNIA__;
        stage.stop();

        // 1) Measure extractOrcaTerrain() budget on dense multi-divider DOM (25 scans)
        const scanTimes = [];
        let lastT = null;
        for (let i = 0; i < 25; i++) {
          const t0 = performance.now();
          lastT = terrainMod.extractOrcaTerrain(document, window);
          scanTimes.push(performance.now() - t0);
        }
        const avgScanMs = scanTimes.reduce((s, v) => s + v, 0) / scanTimes.length;
        const sortedScan = scanTimes.slice().sort((a, b) => a - b);
        const p10ScanMs = sortedScan[Math.floor(sortedScan.length * 0.1)] || 0;
        const p50ScanMs = sortedScan[Math.floor(sortedScan.length * 0.5)] || 0;

        // 2) Inject 6 active mascots + verify 0 layout reads during 120 synchronous ticks
        stage.setSyntheticSessions([
          { sessionId: 'g-pi', agent: 'antigravity', species: 'pi', model: 'gemini-3.1-pro', status: 'working' },
          { sessionId: 'g-cat', agent: 'claude', species: 'cat', model: 'claude-opus-4-6', status: 'working' },
          { sessionId: 'g-drg', agent: 'codex', species: 'dragon', model: 'gpt-5.2-codex', status: 'roaming' },
          { sessionId: 'g-clw', agent: 'claude', species: 'clawd', model: 'deepseek-r1', status: 'roaming' },
          { sessionId: 'g-whl', agent: 'codex', species: 'whale', model: 'qwen3-coder', status: 'working' },
          { sessionId: 'g-c2', agent: 'antigravity', species: 'cat', model: 'kimi-k2', status: 'roaming' },
        ]);

        // Warm 20 ticks
        for (let i = 0; i < 20; i++) stage.stepSimulationForTest(1 / 60);

        let layoutReads = 0;
        let clearedPxTotal = 0;
        let clearCalls = 0;
        const origBCR = Element.prototype.getBoundingClientRect;
        const origCS = window.getComputedStyle;
        const origQSA = Document.prototype.querySelectorAll;
        const origClear = CanvasRenderingContext2D.prototype.clearRect;
        const stageCanvas = stage.canvas;
        const canvasArea = stageCanvas.width * stageCanvas.height;

        Element.prototype.getBoundingClientRect = function(...a) { layoutReads++; return origBCR.apply(this, a); };
        window.getComputedStyle = function(...a) { layoutReads++; return origCS.apply(this, a); };
        Document.prototype.querySelectorAll = function(...a) { layoutReads++; return origQSA.apply(this, a); };
        CanvasRenderingContext2D.prototype.clearRect = function(x, y, w, h) {
          if (this.canvas === stageCanvas) {
            clearCalls++;
            clearedPxTotal += Math.abs(w) * Math.abs(h);
          }
          return origClear.call(this, x, y, w, h);
        };

        const m0 = stage.getMetrics();
        const frameTimes = [];
        for (let i = 0; i < 120; i++) {
          const t0 = performance.now();
          stage.stepSimulationForTest(1 / 60);
          frameTimes.push(performance.now() - t0);
        }
        const m1 = stage.getMetrics();

        Element.prototype.getBoundingClientRect = origBCR;
        window.getComputedStyle = origCS;
        Document.prototype.querySelectorAll = origQSA;
        CanvasRenderingContext2D.prototype.clearRect = origClear;

        // 3) P1-5 Real Blink Canvas2D pixel-occupancy diff for rotated/scaled animTransform + foot-anchored affiliation halo!
        stage.setSyntheticSessions([
          {
            sessionId: 'ghost-drg',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.2-codex',
            status: 'resting',
            forcedPose: 'cheerSticks',
            groupId: 'grp-halo',
            affiliation: { ownerKind: 'bot', groupId: 'grp-halo' },
          },
        ], { rebuildTerrain: false });
        const ctrl = stage.controller;
        const pMap = ctrl.getInternalPetsMap();
        const ghostCases = [
          { name: 'rot_pi_1.24', offsetX: 0, offsetY: -12, scaleX: 1.0, scaleY: 1.24, rotateRad: Math.PI, phase: 'vault', variant: 'leapfrog_360' },
          { name: 'rot_pi_1.18_halo', offsetX: 10, offsetY: -16, scaleX: 1.0, scaleY: 1.18, rotateRad: Math.PI, phase: 'vault', variant: 'leapfrog_360' },
          { name: 'rot_90_0.82x1.24', offsetX: -8, offsetY: -14, scaleX: 0.82, scaleY: 1.24, rotateRad: Math.PI * 0.5, phase: 'vault', variant: 'leapfrog_360' },
          { name: 'high_five_apex', offsetX: 8, offsetY: -28, scaleX: 1.12, scaleY: 1.18, rotateRad: -0.22, phase: 'apex', variant: 'high_five' },
        ];
        const stageCtx = stageCanvas.getContext('2d');
        const dpr = stageCanvas.width / Math.max(1, window.innerWidth);
        const ghostResults = {};
        const floor0 = lastT.floors.find((f) => f.role === 'composer') || lastT.floors[0];
        for (const gc of ghostCases) {
          ctrl.stagePetForVerification('ghost-drg', {
            x: 620,
            y: 520,
            vx: 0,
            vy: 0,
            surfaceId: floor0.id,
            surfaceKind: 'floor',
            surfaceOrientation: 'floor',
            stage: 'post_review_resting',
            modeRemainingSec: 30,
            route: null,
          });
          const pRef = pMap.get('ghost-drg');
          pRef.sym = 'note';
          pRef.animTransform = { ...gc };
          // Render frame 1 with transformed sprite at (620, 520)
          stage.renderNow();
          // Relocate far away with identity transform and render frame 2 (dirty-rect clear ONLY — must erase 100% of old footprint!)
          pRef.x = 1280;
          pRef.y = 520;
          pRef.animTransform = { offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1, rotateRad: 0, phase: 'idle', variant: '' };
          stage.renderNow();
          // Inspect 320x340 CSS px region centered around old (620, 520)
          const rx = Math.max(0, Math.floor((620 - 160) * dpr));
          const ry = Math.max(0, Math.floor((520 - 170) * dpr));
          const rw = Math.min(stageCanvas.width - rx, Math.ceil(320 * dpr));
          const rh = Math.min(stageCanvas.height - ry, Math.ceil(340 * dpr));
          const img = stageCtx.getImageData(rx, ry, rw, rh).data;
          let nonZero = 0;
          for (let i = 3; i < img.length; i += 4) {
            if (img[i] > 0) nonZero += 1;
          }
          ghostResults[gc.name] = nonZero;
        }

        const hits = (m1.cacheHits || 0) - (m0.cacheHits || 0);
        const misses = (m1.cacheMisses || 0) - (m0.cacheMisses || 0);
        const avgFrameMs = frameTimes.reduce((s, v) => s + v, 0) / frameTimes.length;
        const sortedFrames = frameTimes.slice().sort((a, b) => a - b);
        const p10FrameMs = sortedFrames[Math.floor(sortedFrames.length * 0.1)] || 0;
        const p50FrameMs = sortedFrames[Math.floor(sortedFrames.length * 0.5)] || 0;
        const avgClearRatio = (clearedPxTotal / Math.max(1, (m1.drawCalls || 0) - (m0.drawCalls || 0))) / Math.max(1, canvasArea);
        const secHits = (lastT.floors || []).filter((f) => f.y1 >= 112 && f.y1 <= 236 && f.x2 > 494 && f.x1 < 726).length;
        const crystalCacheBeforeDispose = insignia?.getCrystalBitmapCacheSize?.() ?? -1;

        window.__orcaPrismCompanion?.dispose?.();
        const crystalCacheAfterDispose = insignia?.getCrystalBitmapCacheSize?.() ?? -1;
        return {
          avgScanMs: +avgScanMs.toFixed(3),
          p10ScanMs: +p10ScanMs.toFixed(3),
          p50ScanMs: +p50ScanMs.toFixed(3),
          floorsCount: lastT.floors.length,
          zones: lastT.dividerScanStats?.zones || {},
          secHits,
          layoutReads,
          avgFrameMs: +avgFrameMs.toFixed(3),
          p10FrameMs: +p10FrameMs.toFixed(3),
          p50FrameMs: +p50FrameMs.toFixed(3),
          cacheHitRate: hits + misses > 0 ? +(hits / (hits + misses)).toFixed(4) : 1,
          dirtyClears: (m1.dirtyRectClears || 0) - (m0.dirtyRectClears || 0),
          fullClears: (m1.fullClears || 0) - (m0.fullClears || 0),
          canvasW: stageCanvas.width,
          canvasH: stageCanvas.height,
          vw: window.innerWidth,
          vh: window.innerHeight,
          avgClearRatio: +avgClearRatio.toFixed(4),
          clearCallsPerFrame: +(clearCalls / Math.max(1, (m1.drawCalls || 0) - (m0.drawCalls || 0))).toFixed(2),
          ghostResults,
          crystalCacheBeforeDispose,
          crystalCacheAfterDispose,
        };
      })()`,
      false,
      20000
    );

    assert.ok(res.p10ScanMs <= 3.0 && res.p50ScanMs <= 4.0, `extractOrcaTerrain() must stay <= 4ms on dense DOM (p10=${res.p10ScanMs}ms, p50=${res.p50ScanMs}ms, avg=${res.avgScanMs}ms)`);
    assert.ok(res.floorsCount >= 14, `Must discover rich UI divider ledges across dense DOM (got ${res.floorsCount})`);
    assert.equal(res.secHits, 0, 'ZERO divider ledges may ever overlap .plugin-security-chrome or its 56px vertical clearance');
    assert.equal(res.layoutReads, 0, `Steady-state animation ticks must perform strictly 0 layout reads (got ${res.layoutReads})`);
    assert.ok(res.cacheHitRate >= 0.85, `Sprite cache hit rate must be >= 85% (got ${(res.cacheHitRate * 100).toFixed(1)}%)`);
    assert.ok(res.dirtyClears >= 80, `Dirty-rect clearing must stay active (got ${res.dirtyClears})`);
    assert.ok(res.avgClearRatio <= 0.30, `Merged dirty-rect clear ratio must stay <= 30% of viewport (got ${(res.avgClearRatio * 100).toFixed(1)}%, vw=${res.vw}x${res.vh}, canvas=${res.canvasW}x${res.canvasH}, fullClears=${res.fullClears}, clearCalls/f=${res.clearCallsPerFrame})`);
    assert.ok(res.p10FrameMs <= 4.5 && res.p50FrameMs <= 8.0, `Step+render CPU frame work must stay smooth under software Blink (p10=${res.p10FrameMs}ms, p50=${res.p50FrameMs}ms, avg=${res.avgFrameMs}ms)`);
    for (const [caseName, ghostPx] of Object.entries(res.ghostResults || {})) {
      assert.equal(ghostPx, 0, `P1-5 dirty-rect rotated/scaled sprite (${caseName}) must leave strictly 0 ghost pixels (got ${ghostPx})`);
    }
    assert.ok(res.crystalCacheBeforeDispose > 0, `Crystal bitmap cache must populate during rendering (got ${res.crystalCacheBeforeDispose})`);
    assert.equal(res.crystalCacheAfterDispose, 0, `P2-3 stage.dispose() must clear CRYSTAL_BITMAP_CACHE to 0 (got ${res.crystalCacheAfterDispose})`);
  } finally {
    try { cdp?.close(); } catch {}
    if (process.platform === 'win32' && proc.pid) {
      await killTreeWin32(proc.pid, 20000);
    } else if (proc.exitCode === null) {
      try { proc.kill('SIGKILL'); } catch {}
    }
    await Promise.race([exitPromise, sleep(2000)]);
    try { server.close(); } catch {}
    const cleaned = await removeDirWithRetry(profileDir, proc.pid || 0);
    releaseSlot();
    assert.equal(cleaned, true, 'Temp Gate 60 browser profile directory must be completely removed');
  }
});

test('Gate 60.5 (P1-1, P1-3, P1-6): Top headroom >=64px & work/attention shallow-top guard, composer-interior divider exclusion & dense 2000-row left sidebar Pass A fairness', () => {
  // --- P1-1 & P1-3: Shallow top divider (y=36, y=54), work/attention shallowTop block, and composer-interior divider (y=900 inside y=854..1025) ---
  const doc = makeRichMockDom({ width: 1600, height: 1080 });
  const root = doc.body;
  const makeNode = (tag, { attrs = {}, className = '', style = {}, rect = null } = {}) => {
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
      _rect: rect,
      getAttribute(k) { return k === 'class' ? this.className : k === 'id' ? (this.id || null) : (attrMap.has(k) ? String(attrMap.get(k)) : null); },
      hasAttribute(k) { return k === 'class' ? Boolean(this.className) : k === 'id' ? Boolean(this.id) : attrMap.has(k); },
      appendChild(c) { c.parentNode = this; c.parentElement = this; this.children.push(c); return c; },
      getBoundingClientRect() {
        if (!this._rect) return { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
        const { x, y, width, height } = this._rect;
        return { x, y, left: x, top: y, width, height, right: x + width, bottom: y + height };
      },
      matchesSingle: root.matchesSingle,
      querySelectorAll: root.querySelectorAll,
      querySelector: root.querySelector,
    };
    return el;
  };

  // Add shallow top right-panel header divider at y=36 and another at y=54 (both < 64px!)
  const rightPanel = root.querySelector('[data-right-sidebar-panel]');
  rightPanel.appendChild(makeNode('header', {
    style: { borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'rgba(148,163,184,0.35)' },
    rect: { x: 1286, y: 0, width: 308, height: 36 },
  }));
  rightPanel.appendChild(makeNode('div', {
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.35)' },
    rect: { x: 1286, y: 54, width: 308, height: 24 },
  }));

  // Add composer-interior horizontal divider at y=876 inside composer (y=830..940, x=310..1190)
  root.appendChild(makeNode('header', {
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.4)' },
    rect: { x: 324, y: 876, width: 850, height: 32 },
  }));

  const t1 = terrainMod.extractOrcaTerrain(doc);
  assert.equal(
    t1.floors.some((f) => f.role === 'uiDivider' && f.y1 < 64),
    false,
    `P1-1: ZERO uiDivider ledges may be emitted at y < 64 (found: ${JSON.stringify(t1.floors.filter((f) => f.role === 'uiDivider' && f.y1 < 64).map((f) => ({ id: f.id, y1: f.y1 })))})`
  );

  // P1-1: mode === 'work' and mode === 'attention' must NEVER enter shallow top floor (floor:tab-bar @ y=38 < 64)
  const tabFloor = t1.floors.find((f) => f.role === 'tabBar');
  const compFloor = t1.floors.find((f) => f.role === 'composer');
  assert.ok(tabFloor && tabFloor.shallowTop === true, 'Tab bar at y=38 must be tagged shallowTop=true');
  const workToShallow = terrainMod.computeTerrainRoute(
    t1,
    { x: compFloor.x1 + 120, y: compFloor.y1, surfaceId: compFloor.id },
    { x: tabFloor.x1 + 120, y: tabFloor.y1, surfaceId: tabFloor.id },
    'cat',
    { mode: 'work' }
  );
  assert.equal(workToShallow.reachable, false, 'P1-1: mode="work" must block entry onto shallow top tab bar (y < 64)');
  const attnToShallow = terrainMod.computeTerrainRoute(
    t1,
    { x: compFloor.x1 + 120, y: compFloor.y1, surfaceId: compFloor.id },
    { x: tabFloor.x1 + 120, y: tabFloor.y1, surfaceId: tabFloor.id },
    'dragon',
    { mode: 'attention' }
  );
  assert.equal(attnToShallow.reachable, false, 'P1-1: mode="attention" must block entry onto shallow top tab bar (y < 64)');

  // P1-3: ZERO uiDivider ledges may be emitted inside composer interior (y=830..940)
  const insideComposerDivs = t1.floors.filter(
    (f) => f.role === 'uiDivider' && f.y1 > compFloor.y1 - 8 && f.y1 <= compFloor.y1 + 110 + 52 && f.x2 > compFloor.x1 - 10 && f.x1 < compFloor.x2 + 10
  );
  assert.equal(
    insideComposerDivs.length,
    0,
    `P1-3: ZERO composer-interior divider ledges permitted (found: ${JSON.stringify(insideComposerDivs.map((f) => ({ id: f.id, y1: f.y1 })))})`
  );

  // --- P1-6: Dense 2,000-row left sidebar must NEVER starve center or right panel Pass A discovery! ---
  const stressDoc = makeRichMockDom({ width: 1600, height: 1000 });
  const stressRoot = stressDoc.body;
  const stressLeft = stressRoot.querySelector('[data-app-left-column]');
  for (let i = 0; i < 2000; i += 1) {
    stressLeft.appendChild(makeNode('div', {
      className: 'border-b',
      style: { borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'rgba(148,163,184,0.28)' },
      rect: { x: 4, y: 76 + (i % 24) * 34, width: 256, height: 32 },
    }));
  }
  const stressChat = stressRoot.querySelector('[data-native-chat-scroll]');
  for (let i = 0; i < 6; i += 1) {
    stressChat.appendChild(makeNode('div', {
      className: 'border-t',
      style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.34)' },
      rect: { x: 290, y: 120 + i * 105, width: 880, height: 80 },
    }));
  }
  const stressRight = stressRoot.querySelector('[data-right-sidebar-panel]');
  for (let i = 0; i < 5; i += 1) {
    stressRight.appendChild(makeNode('div', {
      className: 'border-t',
      style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.34)' },
      rect: { x: 1290, y: 120 + i * 110, width: 294, height: 84 },
    }));
  }
  // Security chrome at (500..740, 300..380) + divider directly underneath at y=392 (sr.bottom + 12 <= sr.bottom + 56!)
  stressRoot.appendChild(makeNode('div', {
    className: 'plugin-security-chrome',
    style: { borderTopWidth: '2px', borderTopStyle: 'solid', borderTopColor: '#ef4444' },
    rect: { x: 500, y: 300, width: 240, height: 80 },
  }));
  stressChat.appendChild(makeNode('div', {
    className: 'border-t',
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.4)' },
    rect: { x: 505, y: 392, width: 230, height: 30 },
  }));

  const tStress = terrainMod.extractOrcaTerrain(stressDoc);
  const centerDivs = tStress.floors.filter((f) => f.role === 'uiDivider' && f.zone === 'center');
  const rightDivs = tStress.floors.filter((f) => f.role === 'uiDivider' && f.zone === 'right');
  assert.ok(centerDivs.length >= 4, `P1-6: 2,000-row left sidebar must not starve center dividers (got ${centerDivs.length})`);
  assert.ok(rightDivs.length >= 4, `P1-6: 2,000-row left sidebar must not starve right dividers (got ${rightDivs.length})`);
  const secVertViolation = tStress.floors.some((f) => f.y1 >= 292 && f.y1 <= 436 && f.x2 > 494 && f.x1 < 746);
  assert.equal(secVertViolation, false, 'P1-6: Divider at y=392 (12px below .plugin-security-chrome bottom=380) must be carved out by 56px vertical clearance');
});

test('Gate 60.6 (P1-2 & P2-4): Head-safe ceiling clearance for leap_over, Pi aerial_swoop & tall-over-short polite_pass (0px ceiling/tab-bar clip)', () => {
  function makeCeilingTerrain(floorY, overheadY, tabBarY = 36) {
    const floors = [
      {
        id: 'floor:tab-bar',
        kind: 'floor',
        role: 'tabBar',
        ledgeTag: 'tab-bar',
        zone: 'center',
        x1: 268,
        x2: 1280,
        y1: tabBarY,
        y2: tabBarY,
        length: 1012,
        normalX: 0,
        normalY: -1,
        priority: 0.72,
        roamWeight: 0.2,
        shallowTop: tabBarY < 64,
        roamable: tabBarY >= 64,
      },
      {
        id: 'floor:test-main',
        kind: 'floor',
        role: 'composer',
        ledgeTag: 'composer',
        zone: 'center',
        x1: 280,
        x2: 1200,
        y1: floorY,
        y2: floorY,
        length: 920,
        normalX: 0,
        normalY: -1,
        priority: 0.9,
        roamWeight: 1.0,
        shallowTop: false,
        roamable: true,
      },
    ];
    if (overheadY != null) {
      floors.push({
        id: 'floor:overhead-div',
        kind: 'floor',
        role: 'uiDivider',
        ledgeTag: 'chat-card',
        zone: 'center',
        x1: 280,
        x2: 1200,
        y1: overheadY,
        y2: overheadY,
        length: 920,
        normalX: 0,
        normalY: -1,
        priority: 0.7,
        roamWeight: 0.7,
        shallowTop: false,
        roamable: true,
      });
    }
    floors.sort((a, b) => a.y1 - b.y1);
    return {
      viewport: { width: 1600, height: 1000 },
      layout: { tabBarY, sidebarX: 268, statusBarY: 972, workspaceLeftX: 268, workspaceRightX: 1280 },
      floors,
      floorsByY: floors,
      walls: [],
      surfaces: floors,
      surfaceById: new Map(floors.map((s) => [s.id, s])),
      portals: new Map(),
      securityChromeRects: [],
      composerRects: [],
      composerFloors: [],
    };
  }

  // --- P1-2: Cat & Clawd leap_over Dragon across headroom = 46, 58, 70, 90 AND near-top floorY = 130 (tabBarY = 36) ---
  const drgVol = terrainMod.SPECIES_VOLUME.dragon;
  const headroomCases = [
    { label: 'headroom=46', floorY: 500, overheadY: 500 - drgVol.h - 46 },
    { label: 'headroom=58', floorY: 500, overheadY: 500 - drgVol.h - 58 },
    { label: 'headroom=70', floorY: 500, overheadY: 500 - drgVol.h - 70 },
    { label: 'headroom=90', floorY: 500, overheadY: 500 - drgVol.h - 90 },
    { label: 'nearTop_y130', floorY: 130, overheadY: null },
  ];

  for (const jumper of [
    { species: 'cat', agent: 'antigravity', id: 'cat-c' },
    { species: 'clawd', agent: 'claude', id: 'clw-c' },
  ]) {
    const jumperVol = terrainMod.SPECIES_VOLUME[jumper.species];
    for (const hc of headroomCases) {
      const t = makeCeilingTerrain(hc.floorY, hc.overheadY, 36);
      const effectiveCeilY = hc.overheadY != null ? hc.overheadY : 36;
      const fsm = lifecycleMod.createEcosystemController({
        terrain: t,
        seed: 6060,
        config: { roamPhaseEndSec: 600, homingFullSec: 700, baseEncounterProb: 0 },
      });
      fsm.upsertSession({ sessionId: jumper.id, agent: jumper.agent, status: 'roaming', projectKey: 'p1' });
      fsm.upsertSession({ sessionId: 'drg-c', agent: 'codex', status: 'resting', projectKey: 'p2' });
      fsm.step(0.75);
      const route = {
        species: jumper.species,
        mode: 'roam',
        reachable: true,
        isAerial: false,
        totalDistance: 360,
        waypoints: [
          { x: 400, y: hc.floorY, surfaceId: 'floor:test-main', surfaceKind: 'floor', edgeType: 'start' },
          { x: 760, y: hc.floorY, surfaceId: 'floor:test-main', surfaceKind: 'floor', edgeType: 'walk' },
        ],
      };
      fsm.stagePetForVerification('drg-c', {
        x: 520,
        y: hc.floorY,
        vx: 0,
        vy: 0,
        surfaceId: 'floor:test-main',
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        stage: 'post_review_resting',
        modeRemainingSec: 30,
        route: null,
      });
      fsm.stagePetForVerification(jumper.id, {
        x: 430,
        y: hc.floorY,
        vx: 60,
        vy: 0,
        surfaceId: 'floor:test-main',
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        stage: 'post_review_roaming',
        modeRemainingSec: 30,
        route,
      });

      let minHeadY = Infinity;
      for (let f = 0; f < 220; f += 1) {
        fsm.step(1 / 60);
        const c = fsm.getPet(jumper.id);
        const headY = c.y - jumperVol.h;
        if (headY < minHeadY) minHeadY = headY;
      }
      assert.ok(
        minHeadY >= effectiveCeilY + 6,
        `P1-2 (${jumper.species} ${hc.label}): head (minHeadY=${minHeadY.toFixed(1)}) must stay >= overheadY+6 (${effectiveCeilY + 6})`
      );
      fsm.dispose();
    }
  }

  // --- P1-2: Pi Hummingbird aerial_swoop under low overhead divider & near-top floor ---
  const piVol = terrainMod.SPECIES_VOLUME.pi;
  for (const pc of [
    { label: 'pi_overhead_y100', floorY: 200, overheadY: 100 },
    { label: 'pi_nearTop_y120', floorY: 120, overheadY: null },
  ]) {
    const t = makeCeilingTerrain(pc.floorY, pc.overheadY, 36);
    const effectiveCeilY = pc.overheadY != null ? pc.overheadY : 36;
    const bypass = terrainMod.planCollisionBypass(
      { sessionId: 'pi-a', species: 'pi', x: 450, y: pc.floorY, surfaceId: 'floor:test-main', surfaceKind: 'floor', surfaceOrientation: 'floor' },
      { sessionId: 'drg-a', species: 'dragon', x: 520, y: pc.floorY, surfaceId: 'floor:test-main', surfaceKind: 'floor', surfaceOrientation: 'floor' },
      t,
      1
    );
    assert.equal(bypass.kind, 'swoop_over');
    const minWaypointY = Math.min(...bypass.route.waypoints.map((w) => w.y));
    assert.ok(
      minWaypointY - piVol.h >= effectiveCeilY + 5,
      `P1-2 (${pc.label}): Pi swoop apex head (${(minWaypointY - piVol.h).toFixed(1)}) must stay >= overheadY+5 (${effectiveCeilY + 5})`
    );
  }

  // --- P2-4: polite_pass tall-over-short (Dragon h=42 over Pi h=34) at headroom=44px above Pi ---
  const piH = piVol.h;
  const overheadTallShort = 500 - piH - 44; // 44px above Pi top -> only 36px above Dragon top!
  const tTallShort = makeCeilingTerrain(500, overheadTallShort, 36);
  const tallOverShort = terrainMod.planCollisionBypass(
    { sessionId: 'drg-ts', species: 'dragon', x: 460, y: 500, surfaceId: 'floor:test-main', surfaceKind: 'floor', surfaceOrientation: 'floor' },
    { sessionId: 'pi-ts', species: 'pi', x: 520, y: 500, surfaceId: 'floor:test-main', surfaceKind: 'floor', surfaceOrientation: 'floor' },
    tTallShort,
    1
  );
  assert.equal(tallOverShort.kind, 'polite_pass');
  assert.equal(
    tallOverShort.yieldVariant,
    'narrow_sidestep',
    `P2-4: Dragon (h=${drgVol.h}) passing Pi (h=${piH}) at headroom=44px must choose narrow_sidestep (got ${tallOverShort.yieldVariant})`
  );
  assert.ok(Number.isFinite(tallOverShort.vaultPeakPx) && tallOverShort.vaultPeakPx <= 7.5, `P2-4: narrow_sidestep vaultPeakPx must be <= 7.5px (got ${tallOverShort.vaultPeakPx})`);
  const drgMinHead = 500 - tallOverShort.vaultPeakPx - drgVol.h;
  assert.ok(
    drgMinHead >= overheadTallShort + 6,
    `P2-4: Dragon tall-over-short head (${drgMinHead.toFixed(1)}) must stay >= overheadY+6 (${overheadTallShort + 6})`
  );
});

test('Gate 60.7 (P1-4): passingState survives unrelated setTerrain(), cleans up cleanly on WORKING/ATTENTION/RETIRING, beginDrag() & immediate removeSession()', () => {
  const terrain = terrainMod.extractOrcaTerrain(makeRichMockDom());
  const compFloor = terrain.floors.find((f) => f.role === 'composer');

  function setupMidLeapOver() {
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 6001,
      config: { roamPhaseEndSec: 600, homingFullSec: 700, baseEncounterProb: 0 },
    });
    fsm.upsertSession({ sessionId: 'cat-p', agent: 'antigravity', status: 'roaming', projectKey: 'p1' });
    fsm.upsertSession({ sessionId: 'drg-p', agent: 'codex', status: 'resting', projectKey: 'p2' });
    fsm.step(0.75);
    const route = terrainMod.computeTerrainRoute(
      terrain,
      { x: compFloor.x1 + 90, y: compFloor.y1, surfaceId: compFloor.id },
      { x: compFloor.x1 + 420, y: compFloor.y1, surfaceId: compFloor.id },
      'cat',
      { mode: 'roam' }
    );
    fsm.stagePetForVerification('drg-p', {
      x: compFloor.x1 + 190,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 30,
      route: null,
    });
    fsm.stagePetForVerification('cat-p', {
      x: compFloor.x1 + 90,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_roaming',
      modeRemainingSec: 30,
      route,
    });
    // Advance until Cat is genuinely airborne mid-vault (y < floor - 20)
    for (let f = 0; f < 140; f += 1) {
      fsm.step(1 / 60);
      const c = fsm.getPet('cat-p');
      if (c.passingState?.mode === 'leap_over' && c.y < compFloor.y1 - 20) break;
    }
    const cNow = fsm.getPet('cat-p');
    const dNow = fsm.getPet('drg-p');
    assert.equal(
      cNow.passingState?.mode,
      'leap_over',
      `Setup must reach mid-air leap_over (cat x=${cNow.x.toFixed(1)}, y=${cNow.y.toFixed(1)}, floor=${compFloor.y1}, ps=${JSON.stringify(cNow.passingState)}, drg x=${dNow.x.toFixed(1)}, dps=${JSON.stringify(dNow.passingState)})`
    );
    assert.ok(cNow.y < compFloor.y1 - 15, 'Setup Cat must be airborne mid-vault');
    assert.equal(dNow.passingState?.mode, 'polite_pass_yield', 'Setup Dragon must be yielding');
    return fsm;
  }

  // 1) Unrelated DOM mutation setTerrain(identicalTerrain) MUST NOT abort active leap_over or peer yield!
  {
    const fsm = setupMidLeapOver();
    const identicalTerrain = terrainMod.extractOrcaTerrain(makeRichMockDom());
    fsm.setTerrain(identicalTerrain);
    fsm.setTerrain(terrainMod.extractOrcaTerrain(makeRichMockDom()));
    assert.equal(fsm.getPet('cat-p').passingState?.mode, 'leap_over', 'P1-4: Unrelated setTerrain() must NOT abort active leap_over');
    assert.equal(fsm.getPet('drg-p').passingState?.mode, 'polite_pass_yield', 'P1-4: Unrelated setTerrain() must NOT abort peer yield');
    for (let f = 0; f < 140; f += 1) fsm.step(1 / 60);
    assert.ok(fsm.getPet('cat-p').x > fsm.getPet('drg-p').x + 30, 'Cat must complete vault past Dragon cleanly after unrelated setTerrain()');
    fsm.dispose();
  }

  // 2) Urgent WORKING transition mid-vault MUST clear both passingStates, reset peer animTransform, and drop Cat smoothly to floor (ZERO mid-air freeze or mid-air landing squash!)
  {
    const fsm = setupMidLeapOver();
    fsm.upsertSession({ sessionId: 'cat-p', agent: 'antigravity', status: 'working', projectKey: 'p1' });
    const cAfter = fsm.getPet('cat-p');
    const dAfter = fsm.getPet('drg-p');
    assert.equal(cAfter.passingState, null, 'P1-4: Urgent WORKING must clear Cat passingState');
    assert.equal(dAfter.passingState, null, 'P1-4: Urgent WORKING must clear peer Dragon passingState');
    assert.equal(dAfter.animTransform.scaleY, 1, 'P1-4: Peer Dragon animTransform must reset immediately to identity');
    assert.notEqual(cAfter.animTransform.phase, 'landing', 'P1-4: Airborne Cat must NOT enter mid-air landing squash');
    for (let f = 0; f < 90; f += 1) fsm.step(1 / 60);
    const cLanded = fsm.getPet('cat-p');
    assert.equal(cLanded.surfaceKind, 'floor', 'P1-4: Cancelled airborne Cat must gravity-drop onto a solid floor');
    assert.ok(Math.abs(cLanded.y - compFloor.y1) <= 4, `Cat must land solidly on composer floor (got y=${cLanded.y})`);
    fsm.dispose();
  }

  // 3A) Urgent ATTENTION mid-yield MUST immediately clear passingState & allow urgent stage
  {
    const fsm = setupMidLeapOver();
    fsm.upsertSession({ sessionId: 'drg-p', agent: 'codex', status: 'attention', projectKey: 'p2' });
    assert.equal(fsm.getPet('drg-p').stage, 'attention', 'P1-4: Dragon must transition immediately to attention');
    assert.equal(fsm.getPet('drg-p').passingState, null, 'P1-4: ATTENTION must clear Dragon passingState');
    assert.equal(fsm.getPet('cat-p').passingState, null, 'P1-4: ATTENTION on yielder must clear paired passer passingState');
    fsm.dispose();
  }

  // 3B) Non-immediate removeSession (HOMING / RETIRING) mid-yield MUST immediately clear passingState on both peers!
  {
    const fsm = setupMidLeapOver();
    fsm.removeSession('drg-p', { immediate: false });
    assert.ok(
      fsm.getPet('drg-p').stage === 'homing' || fsm.getPet('drg-p').stage === 'retiring',
      `P1-4: removeSession must transition Dragon to homing/retiring immediately (got ${fsm.getPet('drg-p').stage})`
    );
    assert.equal(fsm.getPet('drg-p').passingState, null, 'P1-4: removeSession must clear Dragon passingState');
    assert.equal(fsm.getPet('cat-p').passingState, null, 'P1-4: removeSession on yielder must clear paired passer passingState');
    fsm.dispose();
  }

  // 4) beginDrag() MUST clear both passingStates and reset both animTransforms to identity
  {
    const fsm = setupMidLeapOver();
    fsm.beginDrag('cat-p', 500, 780);
    assert.equal(fsm.getPet('cat-p').passingState, null, 'P1-4: beginDrag must clear dragged pet passingState');
    assert.equal(fsm.getPet('drg-p').passingState, null, 'P1-4: beginDrag must clear paired yielding peer passingState');
    assert.equal(fsm.getPet('drg-p').animTransform.scaleY, 1, 'P1-4: beginDrag must reset peer animTransform to identity');
    assert.equal(fsm.getPet('cat-p').animTransform.scaleY, 1, 'P1-4: beginDrag must reset dragged pet animTransform to identity');
    fsm.dispose();
  }

  // 5) Immediate removeSession() MUST clear paired yielding peer passingState & animTransform
  {
    const fsm = setupMidLeapOver();
    fsm.removeSession('cat-p', { immediate: true });
    assert.equal(fsm.getPet('cat-p'), null, 'Immediate removeSession must remove Cat');
    assert.equal(fsm.getPet('drg-p').passingState, null, 'P1-4: Immediate retire must clear paired peer passingState');
    assert.equal(fsm.getPet('drg-p').animTransform.scaleY, 1, 'P1-4: Immediate retire must reset paired peer animTransform');
    fsm.dispose();
  }

  // 6) Urgent ATTENTION on yielder mid-polite_pass_go (Dragon vaulting over Whale) MUST clear both AND gravity-drop airborne Dragon onto floor!
  {
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 6009,
      config: { roamPhaseEndSec: 600, homingFullSec: 700, baseEncounterProb: 0 },
    });
    fsm.upsertSession({ sessionId: 'drg-v', agent: 'codex', status: 'roaming', projectKey: 'p1' });
    fsm.upsertSession({ sessionId: 'whl-v', agent: 'cursor', status: 'resting', projectKey: 'p2' });
    fsm.step(0.75);
    const route = terrainMod.computeTerrainRoute(
      terrain,
      { x: compFloor.x1 + 90, y: compFloor.y1, surfaceId: compFloor.id },
      { x: compFloor.x1 + 420, y: compFloor.y1, surfaceId: compFloor.id },
      'dragon',
      { mode: 'roam' }
    );
    fsm.stagePetForVerification('whl-v', {
      x: compFloor.x1 + 190,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 30,
      route: null,
    });
    fsm.stagePetForVerification('drg-v', {
      x: compFloor.x1 + 90,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_roaming',
      modeRemainingSec: 30,
      route,
    });
    for (let f = 0; f < 160; f += 1) {
      fsm.step(1 / 60);
      const d = fsm.getPet('drg-v');
      if (d.passingState?.mode === 'polite_pass_go' && d.y < compFloor.y1 - 16) break;
    }
    const dAir = fsm.getPet('drg-v');
    assert.equal(dAir.passingState?.mode, 'polite_pass_go', 'Setup must reach mid-air polite_pass_go');
    assert.ok(dAir.y < compFloor.y1 - 14, 'Setup Dragon must be airborne mid-polite_pass_go');
    fsm.upsertSession({ sessionId: 'whl-v', agent: 'cursor', status: 'attention', projectKey: 'p2' });
    assert.equal(fsm.getPet('whl-v').passingState, null, 'ATTENTION on Whale must clear Whale passingState');
    assert.equal(fsm.getPet('drg-v').passingState, null, 'ATTENTION on Whale must clear Dragon passingState');
    for (let f = 0; f < 90; f += 1) fsm.step(1 / 60);
    const dLanded = fsm.getPet('drg-v');
    assert.equal(dLanded.surfaceKind, 'floor', 'Airborne Dragon interrupted by yielder ATTENTION must drop onto floor');
    assert.ok(Math.abs(dLanded.y - compFloor.y1) <= 4, `Dragon must land cleanly on composer floor (got y=${dLanded.y})`);
    fsm.dispose();
  }
});

test('Gate 60.8 (P2-2 & P2-3): Zero sync layout reads in capture scroll handler & CRYSTAL_BITMAP_CACHE LRU + explicit drawImage(dw,dh) + clearCrystalBitmapCache()', () => {
  // --- P2-2: Capture scroll listener performs strictly 0 scrollHeight/clientHeight layout reads ---
  const scrollListeners = [];
  const docEl = { nodeType: 1, tagName: 'HTML', clientWidth: 1600, clientHeight: 1000, style: {} };
  const bodyEl = {
    nodeType: 1,
    tagName: 'BODY',
    style: {},
    children: [],
    appendChild(c) { this.children.push(c); return c; },
    removeChild(c) { const idx = this.children.indexOf(c); if (idx >= 0) this.children.splice(idx, 1); },
    querySelectorAll: () => [],
    querySelector: () => null,
    getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, right: 1600, bottom: 1000, width: 1600, height: 1000 }),
  };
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
    body: bodyEl,
    hidden: false,
    visibilityState: 'visible',
    addEventListener(type, fn) { if (type === 'scroll') scrollListeners.push(fn); },
    removeEventListener() {},
    createElement(tag) {
      if (tag === 'canvas') return makeStubCanvas();
      return { style: {}, setAttribute() {}, remove() {}, appendChild() {}, addEventListener() {}, removeEventListener() {}, children: [] };
    },
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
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
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    performance,
  };
  mockDoc.defaultView = mockWin;

  const stage = stageMod.mountOrcaEcosystemStage({
    document: mockDoc,
    window: mockWin,
    config: { enabled: true, dockMode: 'ecosystem', renderMode: 'faithful32', theme: 'obsidian-dark' },
    rigs: { dualRig, piRig, faithful32 },
    modules: { terrainMod, lifecycleMod, directorMod, insigniaMod, bubblesMod },
  });
  assert.ok(scrollListeners.length >= 1, 'Ecosystem stage must attach capture scroll listener');

  let scrollLayoutReads = 0;
  const fakeScroller = { tagName: 'DIV', nodeType: 1, matches: () => false };
  Object.defineProperty(fakeScroller, 'scrollHeight', { get() { scrollLayoutReads += 1; return 2400; } });
  Object.defineProperty(fakeScroller, 'clientHeight', { get() { scrollLayoutReads += 1; return 600; } });
  for (const fn of scrollListeners) fn({ target: fakeScroller });
  assert.equal(scrollLayoutReads, 0, `P2-2: Capture scroll listener must perform strictly 0 scrollHeight/clientHeight reads (got ${scrollLayoutReads})`);
  stage.dispose();

  // --- P2-3: Explicit drawImage(canvas, ox, oy, dw, dh), true LRU promotion & clearCrystalBitmapCache() ---
  const prevDoc = globalThis.document;
  const createdCanvases = [];
  globalThis.document = {
    createElement(tag) {
      if (tag === 'canvas') {
        const c = {
          width: 0,
          height: 0,
          getContext() {
            return { imageSmoothingEnabled: false, fillStyle: '', clearRect() {}, fillRect() {} };
          },
        };
        createdCanvases.push(c);
        return c;
      }
      return {};
    },
  };
  try {
    insigniaMod.clearCrystalBitmapCache();
    assert.equal(insigniaMod.getCrystalBitmapCacheSize(), 0, 'clearCrystalBitmapCache() must empty cache to 0');

    const drawCalls = [];
    const targetCtx = {
      canvas: { getContext() { return targetCtx; } },
      imageSmoothingEnabled: false,
      globalAlpha: 1,
      fillStyle: '',
      fillRect() {},
      drawImage(...args) { drawCalls.push(args); },
    };

    // Non-0.05-aligned scale 1.37 -> explicit (dw, dh) must equal Math.round(GRID_SIZE * 1.37)
    insigniaMod.drawModelCrystal(targetCtx, 'claude', 100, 100, { scale: 1.37, theme: 'dark', timeMs: 0 });
    assert.equal(drawCalls.length, 1, 'drawModelCrystal must render via cached bitmap drawImage');
    assert.equal(drawCalls[0].length, 5, 'P2-3: drawImage must pass explicit 5-arg (canvas, ox, oy, dw, dh)');
    const expectedSize = Math.round(insigniaMod.GRID_SIZE * 1.37);
    assert.equal(drawCalls[0][3], expectedSize, `P2-3: explicit dw must match Math.round(GRID_SIZE * 1.37) = ${expectedSize}`);
    assert.equal(drawCalls[0][4], expectedSize, `P2-3: explicit dh must match Math.round(GRID_SIZE * 1.37) = ${expectedSize}`);

    // True LRU check: populate 96 unique scales, re-touch first key (scale 1.00), then insert 1 more -> scale 1.00 MUST NOT be evicted!
    insigniaMod.clearCrystalBitmapCache();
    drawCalls.length = 0;
    for (let i = 0; i < 96; i += 1) {
      insigniaMod.drawModelCrystal(targetCtx, 'claude', 100, 100, { scale: 1.0 + i * 0.05, theme: 'dark', timeMs: 0 });
    }
    const firstCanvas = drawCalls[0][0];
    // Touch scale=1.00 again so LRU moves it to MRU!
    insigniaMod.drawModelCrystal(targetCtx, 'claude', 100, 100, { scale: 1.0, theme: 'dark', timeMs: 0 });
    // Insert 97th distinct entry -> should evict scale=1.05 (oldest), NOT scale=1.00!
    insigniaMod.drawModelCrystal(targetCtx, 'claude', 100, 100, { scale: 6.5, theme: 'dark', timeMs: 0 });
    drawCalls.length = 0;
    insigniaMod.drawModelCrystal(targetCtx, 'claude', 100, 100, { scale: 1.0, theme: 'dark', timeMs: 0 });
    assert.equal(drawCalls[0][0], firstCanvas, 'P2-3: True LRU must keep recently-hit crystal bitmap cached on eviction');

    // Clear releases all offscreen canvases (zeroes dimensions and empties map)
    insigniaMod.clearCrystalBitmapCache();
    assert.equal(insigniaMod.getCrystalBitmapCacheSize(), 0, 'P2-3: clearCrystalBitmapCache() must reset cache size to 0');
    assert.equal(firstCanvas.width, 0, 'P2-3: clearCrystalBitmapCache() must zero canvas backing width');
  } finally {
    globalThis.document = prevDoc;
  }
});
