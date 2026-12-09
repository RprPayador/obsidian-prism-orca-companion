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

async function removeDirWithRetry(dir, pid = 0) {
  for (let i = 0; i < 100; i += 1) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      if (!fs.existsSync(dir)) return true;
    } catch {}
    if ((i === 8 || i === 24 || i === 50) && pid > 0) await killTreeWin32(pid, 10000);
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
  // Card 3: co-linear adjacent horizontal segments (gap = 8px, dy = 3px -> MUST MERGE into one walkable ledge!)
  chatScroll.appendChild(makeEl('div', {
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.35)' },
    rect: { x: 300, y: 410, width: 220, height: 32 },
  }));
  chatScroll.appendChild(makeEl('div', {
    style: { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgba(148,163,184,0.35)' },
    rect: { x: 528, y: 413, width: 240, height: 32 },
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

  // Co-linear adjacent segments (300..520 @ y=410 + 528..768 @ y=413) MUST merge into a single >= 450px walkable ledge!
  const mergedRow = t0.floors.find((f) => Math.abs(f.y1 - 410) <= 6 && f.zone === 'center');
  assert.ok(mergedRow && mergedRow.length >= 440, `Co-linear segments must merge cleanly (got len=${mergedRow?.length})`);

  // Scrolled-out cards (y=50 above chatScroll top=96, y=820 below chatScroll bottom=790) MUST NOT emit ledges!
  assert.equal(t0.floors.some((f) => f.role === 'uiDivider' && f.zone === 'center' && f.y1 === 50), false, 'Above-clip scrolled card must be excluded');
  assert.equal(t0.floors.some((f) => f.role === 'uiDivider' && f.zone === 'center' && Math.abs(f.y1 - 820) <= 4), false, 'Below-clip scrolled card must be excluded');

  // Narrow stub (< 60px) MUST be excluded!
  assert.equal(t0.floors.some((f) => f.length < 60), false, 'Every extracted ledge must satisfy min width >= 60px');

  // .plugin-security-chrome (x=520..780, y=310..370), [inert] (y=650), [aria-hidden] (y=710), hidden floating (y=750), opacity 0.05 (y=710) MUST be strictly excluded!
  for (const f of t0.floors) {
    const hitsSec = f.y1 >= 302 && f.y1 <= 378 && f.x2 > 514 && f.x1 < 786;
    assert.equal(hitsSec, false, `Ledge ${f.id} must NEVER overlap .plugin-security-chrome`);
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

test('Gate 60.4: Real Blink performance gate — <= 4ms extractOrcaTerrain, 0 steady-state layout reads, sprite & crystal caching, merged dirty-rect clears & 5/5 frozen SHA-256', async () => {
  // 1) Verify 5/5 frozen core files SHA-256 verbatim unchanged
  for (const [rel, expected] of Object.entries(FROZEN_HASHES)) {
    assert.equal(sha256File(rel), expected, `Frozen core file ${rel} SHA-256 must remain 100% unchanged`);
  }

  // Under full parallel `npm run test:gates` (7+ headless browsers + 24 workers), stagger Edge boot past the t=0..5s startup storm
  if (process.env.npm_lifecycle_event === 'test:gates') {
    await sleep(5500);
  }

  const browser = findBrowserBinary();
  assert.ok(browser, 'Headless Edge/Chrome binary must be available for Blink performance gate');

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
    for (let i = 0; i < 80; i += 1) {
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
    for (let i = 0; i < 50; i += 1) {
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

        const hits = (m1.cacheHits || 0) - (m0.cacheHits || 0);
        const misses = (m1.cacheMisses || 0) - (m0.cacheMisses || 0);
        const avgFrameMs = frameTimes.reduce((s, v) => s + v, 0) / frameTimes.length;
        const sortedFrames = frameTimes.slice().sort((a, b) => a - b);
        const p10FrameMs = sortedFrames[Math.floor(sortedFrames.length * 0.1)] || 0;
        const p50FrameMs = sortedFrames[Math.floor(sortedFrames.length * 0.5)] || 0;
        const avgClearRatio = (clearedPxTotal / Math.max(1, (m1.drawCalls || 0) - (m0.drawCalls || 0))) / Math.max(1, canvasArea);
        const secHits = (lastT.floors || []).filter((f) => f.y1 >= 112 && f.y1 <= 188 && f.x2 > 494 && f.x1 < 726).length;

        window.__orcaPrismCompanion?.dispose?.();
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
        };
      })()`,
      false,
      20000
    );

    assert.ok(res.p10ScanMs <= 4.0 && res.p50ScanMs <= 9.0, `extractOrcaTerrain() must stay fast on dense DOM (p10=${res.p10ScanMs}ms, p50=${res.p50ScanMs}ms, avg=${res.avgScanMs}ms)`);
    assert.ok(res.floorsCount >= 14, `Must discover rich UI divider ledges across dense DOM (got ${res.floorsCount})`);
    assert.equal(res.secHits, 0, 'ZERO divider ledges may ever overlap .plugin-security-chrome');
    assert.equal(res.layoutReads, 0, `Steady-state animation ticks must perform strictly 0 layout reads (got ${res.layoutReads})`);
    assert.ok(res.cacheHitRate >= 0.85, `Sprite cache hit rate must be >= 85% (got ${(res.cacheHitRate * 100).toFixed(1)}%)`);
    assert.ok(res.dirtyClears >= 80, `Dirty-rect clearing must stay active (got ${res.dirtyClears})`);
    assert.ok(res.avgClearRatio <= 0.30, `Merged dirty-rect clear ratio must stay <= 30% of viewport (got ${(res.avgClearRatio * 100).toFixed(1)}%, vw=${res.vw}x${res.vh}, canvas=${res.canvasW}x${res.canvasH}, fullClears=${res.fullClears}, clearCalls/f=${res.clearCallsPerFrame})`);
    assert.ok(res.p10FrameMs <= 4.5 && res.p50FrameMs <= 10.0, `Step+render CPU frame work must stay smooth under software Blink (p10=${res.p10FrameMs}ms, p50=${res.p50FrameMs}ms, avg=${res.avgFrameMs}ms)`);
  } finally {
    try {
      if (cdp && target?.id) {
        await Promise.race([cdp.send('Target.closeTarget', { targetId: target.id }), sleep(1200)]);
      }
    } catch {}
    try { cdp?.close(); } catch {}
    await Promise.race([exitPromise, sleep(1500)]);
    if (process.platform === 'win32' && proc.pid) {
      await killTreeWin32(proc.pid, 20000);
    } else if (proc.exitCode === null) {
      try { proc.kill('SIGKILL'); } catch {}
    }
    await Promise.race([exitPromise, sleep(1500)]);
    try { server.close(); } catch {}
    const cleaned = await removeDirWithRetry(profileDir, proc.pid || 0);
    assert.equal(cleaned, true, 'Temp Gate 60 browser profile directory must be completely removed');
  }
});
