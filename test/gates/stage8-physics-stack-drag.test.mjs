// Gate 8 (Stage 8 Stream C): AABB Volume Collision & Non-Overlapping Passing Engine
// + Full 叠叠乐 Stacking Tower FSM (Max Height 4, 0.55x Carry & Sway, 0.0px Composer Lift, Middle/Bottom Pull Cascade, Wave Hop)
// + Interactive Mouse Dragging & Parabolic Toss/Gravity Landing + 0-Ghost-Pixel Dirty-Rect + 0-Leak Dispose + 5/5 Vendor SHA-256
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const terrainMod = require(path.join(ROOT, 'src', 'runtime', 'orca-terrain-physics.js'));
const lifecycleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-lifecycle-fsm.js'));
const stageMod = require(path.join(ROOT, 'src', 'runtime', 'orca-ecosystem-stage.js'));
const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));
const behaviorMod = require(path.join(ROOT, 'src', 'runtime', 'orca-behavior-director.js'));
const bubbleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-comic-bubbles.js'));
const dualRig = require(path.join(ROOT, 'vendor', 'dual-mascot-rig.js'));
const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));
const faithful32 = require(path.join(ROOT, 'vendor', 'faithful-32px-originals.js'));

function createOccupancyDom(opts = {}) {
  const vw = opts.width ?? 1600;
  const vh = opts.height ?? 1000;
  const dpr = opts.dpr ?? 1.0;

  const tracker = {
    dirtyFramesChecked: 0,
    maxGhostPixels: 0,
    totalGhostPixels: 0,
    firstGhostSample: null,
    fillRectCalls: [],
  };

  const makeEmitter = () => {
    const m = new Map();
    return {
      addEventListener(type, fn) {
        if (!m.has(type)) m.set(type, new Set());
        m.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        m.get(type)?.delete(fn);
        if (m.get(type)?.size === 0) m.delete(type);
      },
      dispatchEvent(evOrType, evObj) {
        const type = typeof evOrType === 'string' ? evOrType : evOrType?.type;
        const ev = typeof evOrType === 'string' ? (evObj || { type }) : evOrType;
        if (ev && typeof ev.preventDefault !== 'function') ev.preventDefault = () => {};
        if (ev && typeof ev.stopPropagation !== 'function') ev.stopPropagation = () => {};
        for (const fn of [...(m.get(type) || [])]) fn(ev);
      },
      listenerCount(type) {
        if (type) return m.get(type)?.size || 0;
        let total = 0;
        for (const s of m.values()) total += s.size;
        return total;
      },
    };
  };

  const makeEl = (tagName, rectOverride = null) => {
    const em = makeEmitter();
    const attrs = new Map();
    const children = [];
    const classes = new Set();
    const isCanvas = String(tagName || '').toLowerCase() === 'canvas';

    let buf = new Uint8Array(0);
    let bufW = 0;
    let bufH = 0;
    let isMainStageCanvas = false;
    let inClearPhase = false;
    let sawDirtyClear = false;
    let sawFullClear = false;
    let state = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, clip: null };
    const stack = [];
    let pendingPathRect = null;

    const el = {
      tagName: String(tagName || 'div').toUpperCase(),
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
      _rect: rectOverride,
      classList: {
        add(c) { classes.add(c); el.className = Array.from(classes).join(' '); },
        remove(c) { classes.delete(c); el.className = Array.from(classes).join(' '); },
        contains(c) { return classes.has(c); },
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') this.id = String(v);
        if (k === 'class') {
          this.className = String(v);
          classes.clear();
          for (const c of this.className.split(/\s+/).filter(Boolean)) classes.add(c);
        }
      },
      getAttribute(k) {
        if (k === 'class') return this.className;
        return attrs.has(k) ? attrs.get(k) : null;
      },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(child) {
        if (!child) return child;
        if (child.tagName === '#FRAGMENT') {
          for (const c of [...child.children]) this.appendChild(c);
          child.children.length = 0;
          return child;
        }
        if (child.parentNode) child.remove();
        child.parentNode = this;
        children.push(child);
        return child;
      },
      insertBefore(child, ref) {
        if (!ref) return this.appendChild(child);
        if (child.parentNode) child.remove();
        const idx = children.indexOf(ref);
        child.parentNode = this;
        if (idx >= 0) children.splice(idx, 0, child);
        else children.push(child);
        return child;
      },
      replaceChildren(...nodes) {
        for (const c of children) c.parentNode = null;
        children.length = 0;
        for (const n of nodes) this.appendChild(n);
      },
      get firstChild() { return children[0] || null; },
      remove() {
        if (!this.parentNode) return;
        const idx = this.parentNode.children.indexOf(this);
        if (idx >= 0) this.parentNode.children.splice(idx, 1);
        this.parentNode = null;
      },
      getBoundingClientRect() {
        if (this._rect) {
          const r = this._rect;
          return { x: r.x, y: r.y, left: r.x, top: r.y, width: r.width, height: r.height, right: r.x + r.width, bottom: r.y + r.height };
        }
        return { x: 0, y: 0, left: 0, top: 0, width: vw, height: vh, right: vw, bottom: vh };
      },
      matchesSingle(sel) {
        let rest = sel.trim();
        if (!rest) return false;
        if (/\s+>\s+/.test(rest)) {
          const parts = rest.split(/\s+>\s+/);
          const leaf = parts[parts.length - 1];
          if (!this.matchesSingle(leaf)) return false;
          const parentSel = parts.slice(0, -1).join(' > ');
          return Boolean(this.parentNode && this.parentNode.matchesSingle && this.parentNode.matchesSingle(parentSel));
        }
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
        const tagM = /^([a-z][a-z0-9-]*)/i.exec(rest);
        if (tagM) {
          if (this.tagName !== tagM[1].toUpperCase()) return false;
          rest = rest.slice(tagM[0].length);
        }
        const idM = /#([A-Za-z0-9_-]+)/.exec(rest);
        if (idM) {
          if (this.id !== idM[1]) return false;
          rest = rest.replace(idM[0], '');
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
        const clsArr = String(this.className || '').split(/\s+/).filter(Boolean);
        let cm;
        while ((cm = clsRe.exec(rest))) {
          if (!clsArr.includes(cm[1])) return false;
        }
        return true;
      },
      querySelectorAll(sel) {
        const parts = String(sel || '').split(',').map((s) => s.trim()).filter(Boolean);
        const out = [];
        const walk = (n) => {
          for (const c of n.children) {
            if (parts.some((p) => c.matchesSingle(p))) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      addEventListener: em.addEventListener,
      removeEventListener: em.removeEventListener,
      dispatchEvent: em.dispatchEvent,
      getContext(type) {
        if (!isCanvas || type !== '2d') return null;
        const ensureBuf = () => {
          const w = Math.max(0, Math.round(el.width || 0));
          const h = Math.max(0, Math.round(el.height || 0));
          if (w !== bufW || h !== bufH) {
            bufW = w;
            bufH = h;
            buf = new Uint8Array(w * h);
            el._occupancy = buf;
            el._occW = w;
            el._occH = h;
            isMainStageCanvas = w >= 800 && h >= 500;
          }
          return bufW > 0 && bufH > 0;
        };
        const xf = (x, y) => [state.a * x + state.c * y + state.e, state.b * x + state.d * y + state.f];
        const verifyClearedBeforePaint = () => {
          if (!isMainStageCanvas || !inClearPhase) return;
          inClearPhase = false;
          if (sawDirtyClear && !sawFullClear) {
            let ghosts = 0;
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -1;
            let maxY = -1;
            for (let y = 0; y < bufH; y += 1) {
              const row = y * bufW;
              for (let x = 0; x < bufW; x += 1) {
                if (buf[row + x]) {
                  ghosts += 1;
                  if (x < minX) minX = x;
                  if (x > maxX) maxX = x;
                  if (y < minY) minY = y;
                  if (y > maxY) maxY = y;
                }
              }
            }
            tracker.dirtyFramesChecked += 1;
            tracker.totalGhostPixels += ghosts;
            if (ghosts > tracker.maxGhostPixels) {
              tracker.maxGhostPixels = ghosts;
              tracker.firstGhostSample = { ghosts, minX, maxX, minY, maxY };
            }
          }
          sawDirtyClear = false;
          sawFullClear = false;
        };
        const markRect = (rx, ry, rw, rh, fillStyle, globalAlpha) => {
          if (!ensureBuf() || rw <= 0 || rh <= 0) return;
          verifyClearedBeforePaint();
          const [x0, y0] = xf(rx, ry);
          const [x1, y1] = xf(rx + rw, ry);
          const [x2, y2] = xf(rx, ry + rh);
          const [x3, y3] = xf(rx + rw, ry + rh);
          let bx0 = Math.floor(Math.min(x0, x1, x2, x3));
          let bx1 = Math.ceil(Math.max(x0, x1, x2, x3));
          let by0 = Math.floor(Math.min(y0, y1, y2, y3));
          let by1 = Math.ceil(Math.max(y0, y1, y2, y3));
          if (state.clip) {
            bx0 = Math.max(bx0, state.clip.x0);
            by0 = Math.max(by0, state.clip.y0);
            bx1 = Math.min(bx1, state.clip.x1);
            by1 = Math.min(by1, state.clip.y1);
          }
          bx0 = Math.max(0, bx0);
          by0 = Math.max(0, by0);
          bx1 = Math.min(bufW, bx1);
          by1 = Math.min(bufH, by1);
          if (bx1 <= bx0 || by1 <= by0) return;
          if (isMainStageCanvas) {
            tracker.fillRectCalls.push({ x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0, fillStyle, globalAlpha });
          }
          for (let py = by0; py < by1; py += 1) {
            buf.fill(1, py * bufW + bx0, py * bufW + bx1);
          }
        };
        return {
          imageSmoothingEnabled: false,
          fillStyle: '#000',
          strokeStyle: '#000',
          globalAlpha: 1,
          lineWidth: 1,
          font: '',
          textAlign: 'left',
          textBaseline: 'alphabetic',
          clearRect(x, y, w, h) {
            if (!ensureBuf()) return;
            if (isMainStageCanvas) {
              inClearPhase = true;
              if (x <= 0 && y <= 0 && w >= bufW && h >= bufH) sawFullClear = true;
              else sawDirtyClear = true;
            }
            const x0 = Math.max(0, Math.floor(x));
            const y0 = Math.max(0, Math.floor(y));
            const x1 = Math.min(bufW, Math.ceil(x + w));
            const y1 = Math.min(bufH, Math.ceil(y + h));
            for (let py = y0; py < y1; py += 1) buf.fill(0, py * bufW + x0, py * bufW + x1);
          },
          fillRect(x, y, w, h) {
            if (this.globalAlpha <= 0) return;
            markRect(x, y, w, h, this.fillStyle, this.globalAlpha);
          },
          strokeRect(x, y, w, h) {
            if (this.globalAlpha <= 0) return;
            const lw = Math.max(1, Number(this.lineWidth) || 1);
            markRect(x, y, w, lw, this.strokeStyle, this.globalAlpha);
            markRect(x, y + h - lw, w, lw, this.strokeStyle, this.globalAlpha);
            markRect(x, y, lw, h, this.strokeStyle, this.globalAlpha);
            markRect(x + w - lw, y, lw, h, this.strokeStyle, this.globalAlpha);
          },
          fillText(txt, x, y) {
            if (this.globalAlpha <= 0) return;
            const s = String(txt || '');
            if (!s) return;
            const tw = Math.max(6, s.length * 6);
            const th = 10;
            const ox = this.textAlign === 'center' ? x - tw * 0.5 : this.textAlign === 'right' ? x - tw : x;
            const oy = this.textBaseline === 'middle' ? y - th * 0.5 : this.textBaseline === 'top' ? y : y - th;
            markRect(ox, oy, tw, th, this.fillStyle, this.globalAlpha);
          },
          measureText(t) { return { width: String(t || '').length * 7 }; },
          drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh) {
            if (!ensureBuf() || this.globalAlpha <= 0) return;
            verifyClearedBeforePaint();
            const full = arguments.length >= 9;
            const dX = full ? dx : sx;
            const dY = full ? dy : sy;
            const dW = full ? dw : (src?._occW || 0);
            const dH = full ? dh : (src?._occH || 0);
            const sX = full ? sx : 0;
            const sY = full ? sy : 0;
            const sW = full ? sw : (src?._occW || dW);
            const sH = full ? sh : (src?._occH || dH);
            const srcBuf = src?._occupancy;
            const srcW = src?._occW || 0;
            const srcH = src?._occH || 0;
            if (!srcBuf || srcW <= 0 || srcH <= 0 || dW <= 0 || dH <= 0) return;
            const det = state.a * state.d - state.b * state.c;
            if (Math.abs(det) < 1e-6) return;
            const ia = state.d / det;
            const ib = -state.b / det;
            const ic = -state.c / det;
            const id = state.a / det;
            const [x0, y0] = xf(dX, dY);
            const [x1, y1] = xf(dX + dW, dY);
            const [x2, y2] = xf(dX, dY + dH);
            const [x3, y3] = xf(dX + dW, dY + dH);
            let bx0 = Math.floor(Math.min(x0, x1, x2, x3));
            let bx1 = Math.ceil(Math.max(x0, x1, x2, x3));
            let by0 = Math.floor(Math.min(y0, y1, y2, y3));
            let by1 = Math.ceil(Math.max(y0, y1, y2, y3));
            if (state.clip) {
              bx0 = Math.max(bx0, state.clip.x0);
              by0 = Math.max(by0, state.clip.y0);
              bx1 = Math.min(bx1, state.clip.x1);
              by1 = Math.min(by1, state.clip.y1);
            }
            bx0 = Math.max(0, bx0);
            by0 = Math.max(0, by0);
            bx1 = Math.min(bufW, bx1);
            by1 = Math.min(bufH, by1);
            for (let py = by0; py < by1; py += 1) {
              const row = py * bufW;
              const dyE = py + 0.5 - state.f;
              for (let px = bx0; px < bx1; px += 1) {
                const dxE = px + 0.5 - state.e;
                const lx = ia * dxE + ic * dyE;
                const ly = ib * dxE + id * dyE;
                if (lx < dX || lx >= dX + dW || ly < dY || ly >= dY + dH) continue;
                const tx = Math.floor(sX + ((lx - dX) / dW) * sW);
                const ty = Math.floor(sY + ((ly - dY) / dH) * sH);
                if (tx >= 0 && tx < srcW && ty >= 0 && ty < srcH && srcBuf[ty * srcW + tx]) {
                  buf[row + px] = 1;
                }
              }
            }
          },
          setTransform(a, b, c, d, e, f) {
            state.a = a; state.b = b; state.c = c; state.d = d; state.e = e; state.f = f;
          },
          save() { stack.push({ ...state, clip: state.clip ? { ...state.clip } : null }); },
          restore() { if (stack.length > 0) state = stack.pop(); },
          translate(tx, ty) { state.e += state.a * tx + state.c * ty; state.f += state.b * tx + state.d * ty; },
          rotate(rad) {
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            const { a, b, c, d } = state;
            state.a = a * cos + c * sin;
            state.b = b * cos + d * sin;
            state.c = -a * sin + c * cos;
            state.d = -b * sin + d * cos;
          },
          beginPath() { pendingPathRect = null; },
          rect(x, y, w, h) { pendingPathRect = { x, y, w, h }; },
          clip() {
            if (!pendingPathRect) return;
            const { x, y, w, h } = pendingPathRect;
            const [x0, y0] = xf(x, y);
            const [x1, y1] = xf(x + w, y);
            const [x2, y2] = xf(x, y + h);
            const [x3, y3] = xf(x + w, y + h);
            const nc = {
              x0: Math.floor(Math.min(x0, x1, x2, x3)),
              x1: Math.ceil(Math.max(x0, x1, x2, x3)),
              y0: Math.floor(Math.min(y0, y1, y2, y3)),
              y1: Math.ceil(Math.max(y0, y1, y2, y3)),
            };
            state.clip = state.clip
              ? {
                  x0: Math.max(state.clip.x0, nc.x0),
                  y0: Math.max(state.clip.y0, nc.y0),
                  x1: Math.min(state.clip.x1, nc.x1),
                  y1: Math.min(state.clip.y1, nc.y1),
                }
              : nc;
          },
          ellipse(cx, cy, rx, ry) {
            if (this.globalAlpha <= 0) return;
            markRect(cx - rx, cy - ry, rx * 2, ry * 2, this.fillStyle, this.globalAlpha);
          },
          arc(cx, cy, r) {
            if (this.globalAlpha <= 0) return;
            markRect(cx - r, cy - r, r * 2, r * 2, this.fillStyle, this.globalAlpha);
          },
          moveTo() {},
          lineTo() {},
          quadraticCurveTo() {},
          closePath() {},
          stroke() {},
          fill() {},
          setLineDash() {},
        };
      },
    };
    return el;
  };

  const docEm = makeEmitter();
  const winEm = makeEmitter();
  const body = makeEl('body');

  const tabBar = makeEl('div', { x: 260, y: 0, width: 1060, height: 38 });
  tabBar.setAttribute('data-tab-group-strip-id', 'group-1');
  tabBar.setAttribute('class', 'bg-tab-bar');
  body.appendChild(tabBar);

  const leftSidebar = makeEl('aside', { x: 0, y: 38, width: 260, height: 938 });
  leftSidebar.setAttribute('data-app-left-column', '1');
  body.appendChild(leftSidebar);

  const rightSidebar = makeEl('aside', { x: 1320, y: 38, width: 280, height: 938 });
  rightSidebar.setAttribute('data-right-sidebar-panel', '1');
  body.appendChild(rightSidebar);

  const chatRoot = makeEl('div', { x: 260, y: 38, width: 1060, height: 938 });
  chatRoot.setAttribute('data-native-chat-root', 'true');
  const composer = makeEl('div', { x: 300, y: 852, width: 980, height: 112 });
  composer.setAttribute('data-native-chat-dock', '1');
  composer.setAttribute('class', 'bg-chat-composer-surface');
  chatRoot.appendChild(composer);
  body.appendChild(chatRoot);

  const statusBar = makeEl('footer', { x: 0, y: 976, width: 1600, height: 24 });
  statusBar.setAttribute('data-orca-status-bar', '1');
  body.appendChild(statusBar);

  const doc = {
    hidden: false,
    visibilityState: 'visible',
    body,
    documentElement: { clientWidth: vw, clientHeight: vh },
    createElement: (t) => makeEl(t),
    createDocumentFragment: () => makeEl('#FRAGMENT'),
    querySelector: (s) => body.querySelector(s),
    querySelectorAll: (s) => body.querySelectorAll(s),
    addEventListener: docEm.addEventListener,
    removeEventListener: docEm.removeEventListener,
    dispatchEvent: docEm.dispatchEvent,
    listenerCount: docEm.listenerCount,
  };

  let perfClock = 1000;
  const win = {
    innerWidth: vw,
    innerHeight: vh,
    devicePixelRatio: dpr,
    document: doc,
    performance: { now: () => (perfClock += 34) },
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    addEventListener: winEm.addEventListener,
    removeEventListener: winEm.removeEventListener,
    dispatchEvent: winEm.dispatchEvent,
    listenerCount: winEm.listenerCount,
  };

  return { doc, win, body, composer, tracker, makeEl };
}

function mountTestStage(dom, extraOpts = {}) {
  const host = dom.makeEl('div');
  host.id = 'orca-prism-mascot-host';
  dom.body.appendChild(host);
  const stage = stageMod.mountOrcaEcosystemStage({
    host,
    document: dom.doc,
    window: dom.win,
    theme: 'dark',
    autoStart: false,
    enableLiveBridge: false,
    seed: 202608,
    terrainPhysics: terrainMod,
    lifecycleMod,
    insignia: extraOpts.insignia || insigniaMod,
    behaviorDirectorMod: behaviorMod,
    comicBubblesMod: bubbleMod,
    dualRig,
    piRig,
    faithful32,
    ...extraOpts,
  });
  return { stage, host };
}

// ============================================================================
// Test 1: AABB Volume Collision & Non-Overlapping Passing Engine
// ============================================================================
test('Stage 8.1: AABB Volume Collision — Cat leap_over Dragon, Pi swoop_over, Dragon polite_pass Whale & Hard Static Penetration Separation', () => {
  const dom = createOccupancyDom();
  const terrain = terrainMod.extractOrcaTerrain(dom.doc, { width: 1600, height: 1000, dpr: 1 });
  const composerFloor = terrain.floors.find((f) => f.role === 'composer');
  assert.ok(composerFloor, 'Composer floor must exist in mock terrain');

  // --- 1A. Cat approaching Dragon triggers parabolic leap_over + leaped_over cue + 0 overlap ---
  const fsm1 = lifecycleMod.createEcosystemController({
    terrain,
    seed: 8001,
    config: { roamPhaseEndSec: 600, homingFullSec: 700 },
  });
  fsm1.upsertSession({ sessionId: 'cat-1', agent: 'antigravity', status: 'roaming', projectKey: 'p1' });
  fsm1.upsertSession({ sessionId: 'dragon-1', agent: 'codex', status: 'resting', projectKey: 'p2' });
  fsm1.step(0.75);

  const routeCat = terrainMod.computeTerrainRoute(
    terrain,
    { x: 520, y: composerFloor.y1, surfaceId: composerFloor.id },
    { x: 860, y: composerFloor.y1, surfaceId: composerFloor.id },
    'cat',
    { mode: 'roam' }
  );
  fsm1.stagePetForVerification('dragon-1', {
    x: 620,
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 30,
    route: null,
  });
  fsm1.stagePetForVerification('cat-1', {
    x: 520,
    y: composerFloor.y1,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_roaming',
    modeRemainingSec: 30,
    route: routeCat,
  });

  let sawLeapOver = false;
  let sawJumpArc = false;
  let sawLeapedOverCue = false;
  let minApexY = composerFloor.y1;
  for (let i = 0; i < 65; i += 1) {
    fsm1.step(0.05);
    const c = fsm1.getPet('cat-1');
    const d = fsm1.getPet('dragon-1');
    if (c.passingState?.mode === 'leap_over') sawLeapOver = true;
    if (c.inJumpArc) {
      sawJumpArc = true;
      if (c.y < minApexY) minApexY = c.y;
    }
    if (d.cue?.kind === 'leaped_over') sawLeapedOverCue = true;
  }
  const catEnd = fsm1.getPet('cat-1');
  const dragonEnd = fsm1.getPet('dragon-1');
  assert.ok(sawLeapOver, 'Cat approaching Dragon must trigger leap_over bypass');
  assert.ok(sawJumpArc && minApexY <= composerFloor.y1 - 32, `Cat leap_over must arc cleanly above Dragon (minApexY=${minApexY}, floorY=${composerFloor.y1})`);
  assert.ok(sawLeapedOverCue, 'Dragon must receive leaped_over reaction cue when Cat leaps over');
  assert.ok(catEnd.x > dragonEnd.x + 30, `Cat must land on far side of Dragon (cat.x=${catEnd.x}, dragon.x=${dragonEnd.x})`);
  assert.equal(
    terrainMod.boxesOverlap(fsm1.getPetBoundingBox('cat-1'), fsm1.getPetBoundingBox('dragon-1'), 0).overlaps,
    false,
    'Cat and Dragon must have ZERO static AABB overlap after leap_over'
  );
  fsm1.dispose();

  // --- 1B. Pi approaching Dragon on shared floor triggers aerial swoop_over + 0 overlap ---
  const fsm2 = lifecycleMod.createEcosystemController({
    terrain,
    seed: 8002,
    config: { roamPhaseEndSec: 600, homingFullSec: 700 },
  });
  fsm2.upsertSession({ sessionId: 'pi-1', agent: 'pi', status: 'roaming', projectKey: 'p1' });
  fsm2.upsertSession({ sessionId: 'dragon-2', agent: 'codex', status: 'resting', projectKey: 'p2' });
  fsm2.step(0.75);

  const piWalkRoute = {
    species: 'pi',
    mode: 'roam',
    reachable: true,
    isAerial: false,
    totalDistance: 320,
    waypoints: [
      { x: 520, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', edgeType: 'start' },
      { x: 840, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', edgeType: 'walk' },
    ],
  };
  fsm2.stagePetForVerification('dragon-2', {
    x: 610,
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 30,
    route: null,
  });
  fsm2.stagePetForVerification('pi-1', {
    x: 520,
    y: composerFloor.y1,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_roaming',
    modeRemainingSec: 30,
    route: piWalkRoute,
  });

  let sawSwoop = false;
  let piMinY = composerFloor.y1;
  for (let i = 0; i < 65; i += 1) {
    fsm2.step(0.05);
    const p = fsm2.getPet('pi-1');
    if (p.passingState?.mode === 'swoop_over') sawSwoop = true;
    if (p.y < piMinY) piMinY = p.y;
  }
  assert.ok(sawSwoop, 'Pi approaching Dragon on shared floor must trigger swoop_over aerial bypass');
  assert.ok(piMinY <= composerFloor.y1 - 36, `Pi swoop_over must climb smoothly above Dragon (piMinY=${piMinY})`);
  assert.equal(
    terrainMod.boxesOverlap(fsm2.getPetBoundingBox('pi-1'), fsm2.getPetBoundingBox('dragon-2'), 0).overlaps,
    false,
    'Pi and Dragon must have ZERO static overlap after swoop_over'
  );
  fsm2.dispose();

  // --- 1C. Dragon approaching Whale triggers polite_pass (yield + go -> clean non-overlap) ---
  const fsm3 = lifecycleMod.createEcosystemController({
    terrain,
    seed: 8003,
    config: { roamPhaseEndSec: 600, homingFullSec: 700 },
  });
  fsm3.upsertSession({ sessionId: 'dragon-3', agent: 'codex', status: 'roaming', projectKey: 'p1' });
  fsm3.upsertSession({ sessionId: 'whale-3', agent: 'dsh', status: 'resting', projectKey: 'p2' });
  fsm3.step(0.75);

  const routeDragon = terrainMod.computeTerrainRoute(
    terrain,
    { x: 520, y: composerFloor.y1, surfaceId: composerFloor.id },
    { x: 880, y: composerFloor.y1, surfaceId: composerFloor.id },
    'dragon',
    { mode: 'roam' }
  );
  fsm3.stagePetForVerification('whale-3', {
    x: 600,
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 30,
    route: null,
  });
  fsm3.stagePetForVerification('dragon-3', {
    x: 520,
    y: composerFloor.y1,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_roaming',
    modeRemainingSec: 30,
    route: routeDragon,
  });

  let sawPoliteYield = false;
  let sawPoliteGo = false;
  for (let i = 0; i < 65; i += 1) {
    fsm3.step(0.05);
    const dr = fsm3.getPet('dragon-3');
    const wh = fsm3.getPet('whale-3');
    if (wh.passingState?.mode === 'polite_pass_yield') sawPoliteYield = true;
    if (dr.passingState?.mode === 'polite_pass_go') sawPoliteGo = true;
  }
  const drEnd = fsm3.getPet('dragon-3');
  const whEnd = fsm3.getPet('whale-3');
  assert.ok(sawPoliteYield, 'Whale must enter polite_pass_yield when Dragon approaches');
  assert.ok(sawPoliteGo, 'Dragon must enter polite_pass_go smooth passing choreography');
  assert.ok(drEnd.x > whEnd.x + 35, `Dragon must finish cleanly past Whale (dragon.x=${drEnd.x}, whale.x=${whEnd.x})`);
  assert.equal(
    terrainMod.boxesOverlap(fsm3.getPetBoundingBox('dragon-3'), fsm3.getPetBoundingBox('whale-3'), 0).overlaps,
    false,
    'Dragon and Whale must have ZERO static overlap after polite_pass'
  );
  fsm3.dispose();

  // --- 1D. Hard Static Penetration Separation Guard ---
  const fsm4 = lifecycleMod.createEcosystemController({
    terrain,
    seed: 8004,
    config: { roamPhaseEndSec: 600, homingFullSec: 700 },
  });
  fsm4.upsertSession({ sessionId: 'sep-a', agent: 'codex', status: 'resting', projectKey: 'p1' });
  fsm4.upsertSession({ sessionId: 'sep-b', agent: 'dsh', status: 'resting', projectKey: 'p2' });
  fsm4.step(0.75);
  fsm4.stagePetForVerification('sep-a', {
    x: 650,
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 30,
    route: null,
  });
  fsm4.stagePetForVerification('sep-b', {
    x: 650,
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 30,
    route: null,
  });
  let maxSepStep = 0;
  let prevAx = 650;
  let prevBx = 650;
  for (let s = 0; s < 10; s += 1) {
    fsm4.step(0.05);
    const pa = fsm4.getPet('sep-a');
    const pb = fsm4.getPet('sep-b');
    maxSepStep = Math.max(maxSepStep, Math.abs(pa.x - prevAx), Math.abs(pb.x - prevBx));
    prevAx = pa.x;
    prevBx = pb.x;
  }
  const ovAfter = terrainMod.boxesOverlap(fsm4.getPetBoundingBox('sep-a'), fsm4.getPetBoundingBox('sep-b'), 0);
  assert.ok(maxSepStep <= 6.5, `Static penetration guard must separate smoothly without 1-frame teleport (maxSepStep=${maxSepStep.toFixed(2)}px)`);
  assert.equal(ovAfter.overlaps, false, 'Smooth static penetration guard must resolve overlapping grounded pets within ~0.5s');
  assert.ok(fsm4.getStats().staticSeparations >= 1, 'staticSeparations counter must increment');
  fsm4.dispose();
});

// ============================================================================
// Test 2: Full 叠叠乐 Stacking Tower FSM (Max 4, 0.55x Walk + Sway, 0.0px Composer Lift, Middle/Bottom Pull Cascade, Wave Hop & Crystal Fan-Out)
// ============================================================================
test('Stage 8.2: 叠叠乐 Stacking Tower — Drag Preview, Max Height 4, 0.55x Walk+Sway, 0.0px Composer Resize Lift, Middle/Bottom Pull Gravity Cascade, Wave Hop & Crystal Fan-Out', () => {
  const dom = createOccupancyDom();
  const crystalPositions = [];
  const wrappedInsignia = {
    ...insigniaMod,
    drawModelCrystal(ctx, fam, x, y, drawOpts) {
      crystalPositions.push({ famId: fam?.id, x, y });
      return insigniaMod.drawModelCrystal(ctx, fam, x, y, drawOpts);
    },
  };
  const { stage, host } = mountTestStage(dom, { insignia: wrappedInsignia });
  const ctrl = stage.controller;
  const terrain = terrainMod.extractOrcaTerrain(dom.doc, { width: 1600, height: 1000, dpr: 1 });
  const composerFloor = terrain.floors.find((f) => f.role === 'composer');
  assert.ok(composerFloor, 'Composer floor must exist');

  stage.setSyntheticSessions([
    { sessionId: 's-whale', agent: 'dsh', model: 'deepseek-r1', status: 'roaming', projectKey: 'proj-stack' },
    { sessionId: 's-dragon', agent: 'codex', model: 'gpt-5', status: 'resting', projectKey: 'proj-stack' },
    { sessionId: 's-cat', agent: 'antigravity', model: 'gemini-3-pro', status: 'resting', projectKey: 'proj-stack' },
    { sessionId: 's-clawd', agent: 'claude', model: 'claude-4.5', status: 'resting', projectKey: 'proj-stack' },
    { sessionId: 's-pi', agent: 'pi', model: 'qwen-3', status: 'resting', projectKey: 'proj-stack' },
  ], { skipSpawn: true, rebuildTerrain: false });

  // Place all 5 grounded on composer floor
  const xs = [540, 620, 700, 780, 860];
  const ids = ['s-whale', 's-dragon', 's-cat', 's-clawd', 's-pi'];
  for (let i = 0; i < ids.length; i += 1) {
    ctrl.stagePetForVerification(ids[i], {
      x: xs[i],
      y: composerFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: composerFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });
  }

  // --- 2A. Drag pickup + smoothed pendulum dragVx + stack hover preview ---
  const bRes = stage.beginDragPet('s-dragon', 620, composerFloor.y1 - 10);
  assert.ok(bRes && bRes.pet.dragging === true, 'beginDragPet must enter dragging state');
  assert.equal(bRes.pet.pose, 'dangle', 'Dragged pet must use dangle pose');

  stage.moveDragPet('s-dragon', 580, composerFloor.y1 - 40, 0.033);
  const preview = stage.moveDragPet('s-dragon', 542, composerFloor.y1 - 42, 0.033);
  const draggedSnap = ctrl.getPet('s-dragon');
  assert.ok(Math.abs(draggedSnap.dragVx) > 50, `updateDrag must compute non-zero smoothed pendulum dragVx (got ${draggedSnap.dragVx})`);
  assert.equal(preview?.kind, 'stack', 'Hovering above Whale head must return stack hover preview');
  assert.equal(preview?.targetPetId, 's-whale', 'Hover preview must target s-whale');

  // --- 2B. Drop to build 2-, 3-, and 4-tier towers + enforce MAX_STACK_HEIGHT = 4 ---
  const drop1 = stage.endDragPet('s-dragon', 540, composerFloor.y1 - 40, 0, 0);
  assert.equal(drop1.ok, true);
  assert.equal(drop1.kind, 'stack');
  assert.equal(drop1.towerHeight, 2);

  const st3 = stage.stackPetsForTest('s-cat', 's-dragon');
  assert.equal(st3.ok, true);
  assert.equal(st3.towerHeight, 3);

  const st4 = stage.stackPetsForTest('s-clawd', 's-cat');
  assert.equal(st4.ok, true);
  assert.equal(st4.towerHeight, 4);
  assert.deepEqual(ctrl.getStackChain('s-whale'), ['s-whale', 's-dragon', 's-cat', 's-clawd']);

  // Attempting a 5th pet must be blocked with reason === 'max_height'
  const st5 = stage.stackPetsForTest('s-pi', 's-clawd');
  assert.equal(st5.ok, false, '5th pet must be rejected at max stack height 4');
  assert.equal(st5.reason, 'max_height');

  // Verify exact head-flush Y coordinates & stackIndex 0..3
  const expectedY0 = composerFloor.y1;
  const expectedY1 = expectedY0 - terrainMod.getStackHeadHeight('whale');
  const expectedY2 = expectedY1 - terrainMod.getStackHeadHeight('dragon');
  const expectedY3 = expectedY2 - terrainMod.getStackHeadHeight('cat');
  assert.equal(ctrl.getPet('s-whale').stackIndex, 0);
  assert.equal(ctrl.getPet('s-dragon').stackIndex, 1);
  assert.equal(ctrl.getPet('s-cat').stackIndex, 2);
  assert.equal(ctrl.getPet('s-clawd').stackIndex, 3);
  assert.equal(ctrl.getPet('s-whale').baseY, expectedY0);
  assert.equal(ctrl.getPet('s-dragon').baseY, expectedY1);
  assert.equal(ctrl.getPet('s-cat').baseY, expectedY2);
  assert.equal(ctrl.getPet('s-clawd').baseY, expectedY3);

  // --- 2C. Base pet walking carries entire tower at ~0.55x speed with smooth sway + alternating crystal fan-out ---
  const soloCtrl = lifecycleMod.createEcosystemController({ terrain, seed: 8099 });
  soloCtrl.upsertSession({ sessionId: 'solo-w', agent: 'dsh', status: 'roaming', projectKey: 'p' });
  soloCtrl.step(0.75);
  const walkRoute = terrainMod.computeTerrainRoute(
    terrain,
    { x: 540, y: composerFloor.y1, surfaceId: composerFloor.id },
    { x: 960, y: composerFloor.y1, surfaceId: composerFloor.id },
    'whale',
    { mode: 'roam' }
  );
  soloCtrl.stagePetForVerification('solo-w', {
    x: 540,
    y: composerFloor.y1,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_roaming',
    modeRemainingSec: 30,
    route: walkRoute,
  });
  ctrl.stagePetForVerification('s-whale', {
    x: 540,
    y: composerFloor.y1,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_roaming',
    modeRemainingSec: 30,
    route: walkRoute,
  });

  crystalPositions.length = 0;
  for (let i = 0; i < 30; i += 1) {
    stage.stepSimulationForTest(0.05); // 1.5s walking
    soloCtrl.step(0.05);
  }
  const stackedBase = ctrl.getPet('s-whale');
  const soloBase = soloCtrl.getPet('solo-w');
  const stackedDist = stackedBase.x - 540;
  const soloDist = soloBase.x - 540;
  assert.ok(stackedDist > 12, `Stacked base must actively walk while carrying tower (dx=${stackedDist})`);
  assert.ok(
    stackedDist < soloDist * 0.78,
    `Stacked tower base must walk noticeably slower (~0.55x) than unstacked base (stackedDx=${stackedDist.toFixed(1)}, soloDx=${soloDist.toFixed(1)})`
  );
  for (const rid of ['s-dragon', 's-cat', 's-clawd']) {
    const rp = ctrl.getPet(rid);
    assert.ok(
      Math.abs(rp.x - stackedBase.x) <= 1.5 * rp.stackIndex + 1.2,
      `Rider ${rid} (stackIndex=${rp.stackIndex}) must track base.x with bounded sway (rider.x=${rp.x}, base.x=${stackedBase.x})`
    );
  }
  // Verify crystal fan-out places alternating sides around tower center
  const lastFourCrystals = crystalPositions.slice(-5);
  const leftSide = lastFourCrystals.filter((c) => c.x < stackedBase.x - 10);
  const rightSide = lastFourCrystals.filter((c) => c.x > stackedBase.x + 10);
  assert.ok(leftSide.length >= 1 && rightSide.length >= 1, 'Stacked tower crystals must fan out to both left and right sides');
  soloCtrl.dispose();

  // --- 2D. Dynamic composer resize (y = 852 -> 792) lifts entire tower with 0.0px vertical drift! ---
  // Unstack 4th pet so we test a clean 3-pet tower [s-whale, s-dragon, s-cat]
  stage.unstackPetForTest('s-clawd', { mode: 'detach_only' });
  ctrl.stagePetForVerification('s-clawd', { x: 1080, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', route: null });
  ctrl.stagePetForVerification('s-whale', { y: composerFloor.y1, route: null, vx: 0, vy: 0, stage: 'post_review_resting', modeRemainingSec: 60 });
  stage.stepSimulationForTest(0.05);

  const before0 = ctrl.getPet('s-whale').baseY;
  const before1 = ctrl.getPet('s-dragon').baseY;
  const before2 = ctrl.getPet('s-cat').baseY;
  assert.equal(before0, 852);

  dom.composer._rect = { x: 300, y: 792, width: 980, height: 172 };
  stage.rebuildTerrain();
  const after0 = ctrl.getPet('s-whale').baseY;
  const after1 = ctrl.getPet('s-dragon').baseY;
  const after2 = ctrl.getPet('s-cat').baseY;
  assert.equal(after0, 792, 'Base pet must lift exactly to y=792 on composer growth');
  assert.equal(after1 - before1, -60, 'Tier-1 rider must lift synchronously by -60px with 0.0px drift');
  assert.equal(after2 - before2, -60, 'Tier-2 rider must lift synchronously by -60px with 0.0px drift');

  // --- 2E. Stack Wave Hop (double-click any pet in stack -> staggered delays 0, 0.09, 0.18 + upward offset) ---
  const waveTriggered = ctrl.triggerStackWaveHop('s-dragon');
  assert.equal(waveTriggered, true);
  assert.equal(ctrl.getPet('s-whale').stackWaveDelaySec, 0);
  assert.equal(ctrl.getPet('s-dragon').stackWaveDelaySec, 0.09);
  assert.equal(ctrl.getPet('s-cat').stackWaveDelaySec, 0.18);
  let sawBaseHop = false;
  let sawTopHop = false;
  for (let i = 0; i < 16; i += 1) {
    stage.stepSimulationForTest(0.04);
    const pw = ctrl.getPet('s-whale');
    const pc = ctrl.getPet('s-cat');
    if (pw.y < pw.baseY - 4) sawBaseHop = true;
    if (pc.y < pc.baseY - 4) sawTopHop = true;
  }
  assert.ok(sawBaseHop && sawTopHop, 'Stack wave hop must produce real upward bounce offsets across the tower');

  // --- 2F. Middle-pull gravity cascade: pulling MIDDLE pet drops TOP cleanly onto BASE (0 floating orphans!) ---
  const midDrag = stage.beginDragPet('s-dragon', 720, 680);
  assert.equal(midDrag.pet.dragging, true);
  assert.equal(ctrl.getPet('s-cat').inTossFall, true, 'Top pet must enter smooth gravity cascade when middle pet is pulled out');
  // Release dragged middle pet far to the right so it doesn't interfere
  stage.endDragPet('s-dragon', 1120, 740, 0, 0);
  for (let i = 0; i < 40; i += 1) {
    stage.stepSimulationForTest(0.05);
  }
  const chainAfterMid = ctrl.getStackChain('s-whale');
  assert.deepEqual(chainAfterMid, ['s-whale', 's-cat'], 'Top pet must cascade cleanly onto base pet head after middle pull');
  assert.equal(ctrl.getPet('s-cat').inTossFall, false);
  assert.equal(ctrl.getPet('s-cat').surfaceKind, 'stack');
  assert.equal(ctrl.getPet('s-cat').stackIndex, 1);
  assert.equal(ctrl.getPet('s-cat').baseY, ctrl.getPet('s-whale').baseY - terrainMod.getStackHeadHeight('whale'));

  // --- 2G. Bottom-pull gravity cascade: pulling BOTTOM pet drops upper chain cleanly onto floor (0 floating orphans!) ---
  // Rebuild 3-tier tower [s-whale, s-cat, s-clawd] first
  stage.stackPetsForTest('s-clawd', 's-cat');
  assert.deepEqual(ctrl.getStackChain('s-whale'), ['s-whale', 's-cat', 's-clawd']);

  stage.beginDragPet('s-whale', 380, 600);
  assert.equal(ctrl.getPet('s-cat').inTossFall, true, 'Upper chain root must enter gravity drop when base pet is pulled out');
  stage.endDragPet('s-whale', 380, 720, 0, 0);
  for (let i = 0; i < 45; i += 1) {
    stage.stepSimulationForTest(0.05);
  }
  const catLanded = ctrl.getPet('s-cat');
  const clawdLanded = ctrl.getPet('s-clawd');
  assert.equal(catLanded.inTossFall, false, 'Upper chain root must complete landing (0 floating orphans)');
  assert.equal(catLanded.surfaceKind, 'floor', 'Upper chain root must land cleanly on horizontal floor');
  assert.equal(catLanded.baseY, 792, 'Upper chain root must land flush on composer floor y=792');
  assert.equal(clawdLanded.surfaceKind, 'stack', 'Rider above upper chain root stays cleanly stacked on it');
  assert.equal(clawdLanded.stackBaseId, 's-cat');
  assert.equal(clawdLanded.stackIndex, 1);

  stage.dispose();
  host.remove();
});

// ============================================================================
// Test 3: Open-Space Toss Gravity, Viewport Bounce, Pi Air Glide, 6px Pointer Threshold & Blur Safety
// ============================================================================
test('Stage 8.3: Open-Space Toss Gravity + Viewport Bounce + Clear Landing, Pi Air Glide, 6px Drag Threshold & Window Blur Safety', () => {
  const dom = createOccupancyDom();
  let clickDisturbCalls = 0;
  const { stage, host } = mountTestStage(dom, {
    bgHost: { disturbPx: () => { clickDisturbCalls += 1; } },
  });
  const ctrl = stage.controller;
  const terrain = terrainMod.extractOrcaTerrain(dom.doc, { width: 1600, height: 1000, dpr: 1 });
  const statusFloor = terrain.floors.find((f) => f.role === 'statusBar');

  stage.setSyntheticSessions([
    { sessionId: 'toss-cat', agent: 'antigravity', model: 'gemini-3-pro', status: 'working', projectKey: 'proj-t' },
    { sessionId: 'bystander-whale', agent: 'dsh', model: 'deepseek-r1', status: 'resting', projectKey: 'proj-t' },
    { sessionId: 'glide-pi', agent: 'pi', model: 'qwen-3', status: 'roaming', projectKey: 'proj-t' },
  ], { skipSpawn: true, rebuildTerrain: false });

  ctrl.stagePetForVerification('toss-cat', {
    x: 1300,
    y: statusFloor.y1,
    surfaceId: statusFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    route: null,
  });
  ctrl.stagePetForVerification('bystander-whale', {
    x: 1520,
    y: statusFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: statusFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 60,
    route: null,
  });
  ctrl.stagePetForVerification('glide-pi', {
    x: 680,
    y: 420,
    surfaceId: null,
    surfaceKind: 'air',
    surfaceOrientation: 'air',
    route: null,
  });

  // --- 3A. Open-space toss with high horizontal + upward velocity -> bounces off right edge (-0.45) & lands clearly ---
  stage.beginDragPet('toss-cat', 1480, 520);
  const rel = stage.endDragPet('toss-cat', 1480, 520, 780, -320);
  assert.equal(rel.ok, true);
  assert.equal(rel.kind, 'toss_fall');
  assert.equal(ctrl.getPet('toss-cat').inTossFall, true);

  let sawRightBounce = false;
  let sawTossLandCue = false;
  let prevVx = ctrl.getPet('toss-cat').vx;
  for (let i = 0; i < 80; i += 1) {
    stage.stepSimulationForTest(0.04);
    const p = ctrl.getPet('toss-cat');
    if (prevVx > 0 && p.vx < 0) sawRightBounce = true;
    prevVx = p.vx;
    if (p.cue?.kind === 'toss_land' && p.cue?.pose === 'squash') sawTossLandCue = true;
    if (!p.inTossFall && sawTossLandCue) break;
  }
  const landedCat = ctrl.getPet('toss-cat');
  assert.ok(sawRightBounce, 'High-velocity rightward toss must softly bounce off right viewport edge (-0.45)');
  assert.equal(landedCat.inTossFall, false, 'Tossed pet must land cleanly on a floor');
  assert.equal(landedCat.surfaceKind, 'floor');
  assert.ok(sawTossLandCue, 'Toss landing must trigger toss_land squash cue');
  assert.equal(
    terrainMod.boxesOverlap(ctrl.getPetBoundingBox('toss-cat'), ctrl.getPetBoundingBox('bystander-whale'), 0).overlaps,
    false,
    'Toss landing must pick a clear non-overlapping floor spot via findClearFloorSpot'
  );

  // --- 3B. Pi released in open air enters air_glide smoothly ---
  stage.beginDragPet('glide-pi', 720, 360);
  const piRel = stage.endDragPet('glide-pi', 720, 360, 180, -60);
  assert.equal(piRel.ok, true);
  assert.equal(piRel.kind, 'air_glide', 'Pi released in open air must enter smooth air_glide');
  const piSnap = ctrl.getPet('glide-pi');
  assert.equal(piSnap.inTossFall, false);
  assert.equal(piSnap.surfaceKind, 'air');

  // --- 3C. Pointer < 6px = normal click (NOT drag); >= 6px = active drag + cursor grabbing + click suppressed ---
  stage.stepSimulationForTest(0.05);
  const hitboxLayer = stage.hitLayer;
  assert.ok(hitboxLayer, 'Hitbox layer must exist');
  const catBtn = hitboxLayer.children.find((b) => b.getAttribute('data-orca-pet-id') === 'toss-cat');
  assert.ok(catBtn, 'Hitbox button for toss-cat must exist');

  // Small move (< 6px): must NOT enter drag, and normal click triggers pet interaction
  clickDisturbCalls = 0;
  catBtn.dispatchEvent('pointerdown', { button: 0, pointerId: 1, clientX: landedCat.x, clientY: landedCat.y - 20 });
  dom.win.dispatchEvent('pointermove', { pointerId: 1, clientX: landedCat.x + 3, clientY: landedCat.y - 18 });
  assert.equal(ctrl.getPet('toss-cat').dragging, false, 'Movement < 6px must NOT trigger drag');
  dom.win.dispatchEvent('pointerup', { pointerId: 1, clientX: landedCat.x + 3, clientY: landedCat.y - 18 });
  catBtn.dispatchEvent('click', { button: 0, clientX: landedCat.x + 3, clientY: landedCat.y - 18 });
  assert.equal(clickDisturbCalls, 1, 'Normal click (< 6px pointer move) must still execute click interaction');

  // Real drag (>= 6px): enters drag, sets cursor grabbing, hides tooltip, suppresses immediate post-drag click!
  clickDisturbCalls = 0;
  const tooltipEl = stage.tooltipEl;
  catBtn.dispatchEvent('pointerenter', { clientX: landedCat.x, clientY: landedCat.y - 20 });
  catBtn.dispatchEvent('pointerdown', { button: 0, pointerId: 2, clientX: landedCat.x, clientY: landedCat.y - 20 });
  dom.win.dispatchEvent('pointermove', { pointerId: 2, clientX: landedCat.x - 24, clientY: landedCat.y - 90 });
  assert.equal(ctrl.getPet('toss-cat').dragging, true, 'Movement >= 6px must activate interactive drag');
  assert.equal(catBtn.style.cursor, 'grabbing', 'Hitbox cursor must switch to grabbing during drag');
  assert.equal(tooltipEl.style.display, 'none', 'Hover tooltip must hide during active drag');

  // Release via pointerup then synthetic post-drag click -> click MUST be suppressed!
  dom.win.dispatchEvent('pointerup', { pointerId: 2, clientX: landedCat.x - 24, clientY: landedCat.y - 90 });
  catBtn.dispatchEvent('click', { button: 0, clientX: landedCat.x - 24, clientY: landedCat.y - 90 });
  assert.equal(clickDisturbCalls, 0, 'Post-drag click must be suppressed so releasing a dragged pet never fires click');

  // --- 3D. Window blur during active drag safely drops pet to floor (never stuck floating!) ---
  // Wait for previous toss to finish, then drag again and blur window
  for (let i = 0; i < 40; i += 1) stage.stepSimulationForTest(0.05);
  const posBeforeBlur = ctrl.getPet('toss-cat');
  catBtn.dispatchEvent('pointerdown', { button: 0, pointerId: 3, clientX: posBeforeBlur.x, clientY: posBeforeBlur.y - 20 });
  dom.win.dispatchEvent('pointermove', { pointerId: 3, clientX: 640, clientY: 440 });
  assert.equal(ctrl.getPet('toss-cat').dragging, true);
  dom.win.dispatchEvent('blur', {});
  assert.equal(ctrl.getPet('toss-cat').dragging, false, 'Window blur must immediately cancel active drag');
  assert.equal(ctrl.getPet('toss-cat').inTossFall, true, 'Cancelled drag must safely gravity-drop terrestrial pet');
  for (let i = 0; i < 50; i += 1) stage.stepSimulationForTest(0.05);
  assert.equal(ctrl.getPet('toss-cat').inTossFall, false);
  assert.equal(ctrl.getPet('toss-cat').surfaceKind, 'floor', 'Pet dropped by window blur must settle cleanly on floor');

  stage.dispose();
  host.remove();
});

// ============================================================================
// Test 4: Dirty-Rect Pixel Occupancy = 0 Ghost Pixels, 0-Leak Dispose & 5/5 Vendor SHA-256 Iron Law
// ============================================================================
test('Stage 8.4: Dirty-Rect Pixel-Occupancy = 0 Ghost Pixels across Drag/Indicator/Tower/Leap/Toss + 0-Leak Dispose + 5/5 Verbatim Vendor SHA-256', () => {
  const dom = createOccupancyDom();
  const { stage, host } = mountTestStage(dom);
  const ctrl = stage.controller;
  const terrain = terrainMod.extractOrcaTerrain(dom.doc, { width: 1600, height: 1000, dpr: 1 });
  const composerFloor = terrain.floors.find((f) => f.role === 'composer');

  stage.setSyntheticSessions([
    { sessionId: 'vis-whale', agent: 'dsh', model: 'deepseek-r1', status: 'roaming', projectKey: 'proj-vis' },
    { sessionId: 'vis-dragon', agent: 'codex', model: 'gpt-5', status: 'resting', projectKey: 'proj-vis' },
    { sessionId: 'vis-cat', agent: 'antigravity', model: 'gemini-3-pro', status: 'roaming', projectKey: 'proj-vis' },
    { sessionId: 'vis-clawd', agent: 'claude', model: 'claude-4.5', status: 'resting', projectKey: 'proj-vis' },
  ], { skipSpawn: true, rebuildTerrain: false });

  ctrl.stagePetForVerification('vis-whale', { x: 520, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'post_review_resting', modeRemainingSec: 60, route: null });
  ctrl.stagePetForVerification('vis-dragon', { x: 640, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'post_review_resting', modeRemainingSec: 60, route: null });
  ctrl.stagePetForVerification('vis-cat', { x: 430, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'post_review_roaming', modeRemainingSec: 60, route: null });
  ctrl.stagePetForVerification('vis-clawd', { x: 820, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'post_review_resting', modeRemainingSec: 60, route: null });

  // Warm initial full-clear frame
  stage.stepSimulationForTest(1 / 30);

  // Phase A: Interactive drag with pendulum swing + stack drop indicator pulsing over vis-whale
  stage.beginDragPet('vis-dragon', 640, composerFloor.y1 - 12);
  for (let i = 0; i < 8; i += 1) {
    stage.moveDragPet('vis-dragon', 640 - i * 15, composerFloor.y1 - 44, 0.033);
    stage.stepSimulationForTest(1 / 30);
  }
  // Drop onto vis-whale + stack vis-clawd on top for 3-tier walking tower + wave hop
  stage.endDragPet('vis-dragon', 520, composerFloor.y1 - 40, 0, 0);
  stage.stackPetsForTest('vis-clawd', 'vis-dragon');
  const towerWalk = terrainMod.computeTerrainRoute(
    terrain,
    { x: 520, y: composerFloor.y1, surfaceId: composerFloor.id },
    { x: 920, y: composerFloor.y1, surfaceId: composerFloor.id },
    'whale',
    { mode: 'roam' }
  );
  ctrl.stagePetForVerification('vis-whale', { stage: 'post_review_roaming', modeRemainingSec: 60, route: towerWalk });
  ctrl.triggerStackWaveHop('vis-whale');
  for (let i = 0; i < 14; i += 1) {
    stage.stepSimulationForTest(1 / 30);
  }

  // Phase B: Cat leap_over the walking base + open-space parabolic toss with right bounce
  const catLeapRoute = terrainMod.computeTerrainRoute(
    terrain,
    { x: 430, y: composerFloor.y1, surfaceId: composerFloor.id },
    { x: 980, y: composerFloor.y1, surfaceId: composerFloor.id },
    'cat',
    { mode: 'roam' }
  );
  ctrl.stagePetForVerification('vis-cat', { route: catLeapRoute });
  for (let i = 0; i < 12; i += 1) {
    stage.stepSimulationForTest(1 / 30);
  }

  stage.beginDragPet('vis-cat', 1400, 560);
  stage.stepSimulationForTest(1 / 30);
  stage.endDragPet('vis-cat', 1400, 560, 740, -280);
  for (let i = 0; i < 20; i += 1) {
    stage.stepSimulationForTest(1 / 30);
  }

  assert.ok(
    dom.tracker.dirtyFramesChecked >= 25,
    `Expected >= 25 incremental dirty-rect frames checked, got ${dom.tracker.dirtyFramesChecked}`
  );
  assert.equal(
    dom.tracker.maxGhostPixels,
    0,
    `Dirty-rect clearing must leave 0 ghost pixels across drag/stack-indicator/tower/leap/toss (sample=${JSON.stringify(dom.tracker.firstGhostSample)})`
  );

  // Dispose must leave 0 managed DOM nodes, 0 pets, 0 leaked window listeners
  stage.dispose();
  assert.equal(host.children.length, 0, 'dispose() must remove all managed DOM nodes inside host');
  assert.equal(ctrl.getPetCount(), 0, 'dispose() must clear all pets from controller');
  assert.deepStrictEqual(ctrl.getInternalCounts(), {
    pets: 0,
    queuedSubagents: 0,
    encounterCooldowns: 0,
    timers: 0,
  });
  assert.equal(dom.win.listenerCount(), 0, 'dispose() must remove 100% of window listeners including drag listeners');
  assert.equal(dom.doc.listenerCount(), 0, 'dispose() must remove 100% of document listeners');
  host.remove();

  // 5/5 Verbatim Vendor SHA-256 Iron Law
  const expected = {
    'vendor/ripple-core.js': '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2',
    'src/runtime/ripple-worker.js': '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39',
    'vendor/dual-mascot-rig.js': 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C',
    'vendor/pi-hummingbird-rig.js': 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8',
    'vendor/faithful-32px-originals.js': 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB',
  };
  for (const [rel, sha] of Object.entries(expected)) {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex').toUpperCase();
    assert.equal(actual, sha, `Verbatim vendor hash mismatch for ${rel}`);
  }
});

// ============================================================================
// Test 5 (Stage 9 Stream B — R15 P1-2, P1-3, P1-5, P1-6, P2-3):
// Stack Cascade Max-Height Cap, Non-Grounded Anchor Fall-Through, Stack Target Guards,
// Symmetric Inverted-Order Wall-End Separation & Base Attention Unstack
// ============================================================================
test('Stage 9.1 (R15 P1-2/P1-3/P1-5/P1-6/P2-3): Cascade Max-Height Cap, Non-Grounded Anchor Guard, Stack Target Rejections, Wall-End Corner Separation & Base Attention Unstack', () => {
  const dom = createOccupancyDom();
  const terrain = terrainMod.extractOrcaTerrain(dom.doc, { width: 1600, height: 1000, dpr: 1 });
  const composerFloor = terrain.floors.find((f) => f.role === 'composer');
  const leftWall = terrain.walls.find((w) => w.id === 'wall:left-sidebar');
  const rightWall = terrain.walls.find((w) => w.id === 'wall:right-sidebar');
  assert.ok(composerFloor && leftWall && rightWall, 'Composer floor & left/right sidebar walls must exist');

  // --- P1-2: Middle-pull cascade race MUST NEVER overflow MAX_STACK_HEIGHT (4) or orphan tier-4 ---
  const fsmOverflow = lifecycleMod.createEcosystemController({
    terrain,
    seed: 9102,
    config: { roamPhaseEndSec: 600, homingFullSec: 700, maxVisiblePets: 8 },
  });
  const overflowDefs = [
    ['ov-a', 'dsh', 540],
    ['ov-b', 'codex', 610],
    ['ov-c', 'antigravity', 680],
    ['ov-d', 'claude', 750],
    ['ov-e', 'codex', 820],
    ['ov-f', 'antigravity', 890],
  ];
  for (const [id, agent] of overflowDefs) {
    fsmOverflow.upsertSession({ sessionId: id, agent, status: 'resting', projectKey: 'p-ov' });
  }
  fsmOverflow.step(0.75);
  for (const [id, , x] of overflowDefs) {
    fsmOverflow.stagePetForVerification(id, {
      x,
      y: composerFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: composerFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });
  }
  assert.equal(fsmOverflow.stackPetOn('ov-b', 'ov-a').ok, true);
  assert.equal(fsmOverflow.stackPetOn('ov-c', 'ov-b').ok, true);
  assert.equal(fsmOverflow.stackPetOn('ov-d', 'ov-c').ok, true);
  assert.deepEqual(fsmOverflow.getStackChain('ov-a'), ['ov-a', 'ov-b', 'ov-c', 'ov-d']);

  // Pull middle pet ov-b so ov-c -> ov-d falls with tossRestackTargetId = 'ov-a'
  fsmOverflow.beginDrag('ov-b', 600, 680);
  assert.equal(fsmOverflow.getPet('ov-c').inTossFall, true);
  assert.equal(fsmOverflow.getPet('ov-c').tossRestackTargetId, 'ov-a');
  fsmOverflow.endDrag('ov-b', 1140, 740, 0, 0);

  // Race: stack ov-e & ov-f onto ov-a BEFORE ov-c -> ov-d lands (making ['ov-a', 'ov-e', 'ov-f'] height 3!)
  assert.equal(fsmOverflow.stackPetOn('ov-e', 'ov-a').ok, true);
  assert.equal(fsmOverflow.stackPetOn('ov-f', 'ov-e').ok, true);
  assert.deepEqual(fsmOverflow.getStackChain('ov-a'), ['ov-a', 'ov-e', 'ov-f']);

  for (let i = 0; i < 65; i += 1) fsmOverflow.step(0.05);

  for (const [id] of overflowDefs) {
    const p = fsmOverflow.getPet(id);
    const chain = fsmOverflow.getStackChain(id);
    assert.ok(chain.length <= 4, `Stack chain for ${id} must NEVER exceed MAX_STACK_HEIGHT=4 (got ${JSON.stringify(chain)})`);
    assert.equal(p.inTossFall, false, `Pet ${id} must finish falling with 0 mid-air stranding`);
    assert.notEqual(p.surfaceKind, 'air', `Terrestrial pet ${id} must never remain stranded in air`);
  }
  assert.deepEqual(fsmOverflow.getStackChain('ov-a'), ['ov-a', 'ov-e', 'ov-f'], '3-tier anchor tower must refuse 2-tier falling sub-stack');
  const ovC = fsmOverflow.getPet('ov-c');
  const ovD = fsmOverflow.getPet('ov-d');
  assert.equal(ovC.surfaceKind, 'floor', 'Refused falling sub-stack root ov-c must land cleanly on floor');
  assert.equal(ovC.stackIndex, 0);
  assert.equal(ovD.surfaceKind, 'stack', 'Rider ov-d stays coherently stacked on landed ov-c (0 orphaned tier-4)');
  assert.equal(ovD.stackBaseId, 'ov-c');
  assert.equal(ovD.stackIndex, 1);
  assert.ok(
    Math.abs(ovD.baseY - (ovC.baseY - terrainMod.getStackHeadHeight(ovC.species))) <= 0.5,
    `ov-d must sit flush on ov-c head (ovD.baseY=${ovD.baseY}, ovC.baseY=${ovC.baseY})`
  );
  fsmOverflow.dispose();

  // --- P1-3: Middle-pull cascade anchor moving to wall / air / homing must drop falling rider cleanly to floor ---
  const anchorTransitions = [
    {
      name: 'wall',
      patch: {
        x: rightWall.x1,
        y: (rightWall.y1 + rightWall.y2) * 0.5,
        surfaceId: rightWall.id,
        surfaceKind: 'wall',
        surfaceOrientation: 'wall-right',
        route: null,
      },
    },
    {
      name: 'air_jump',
      patch: {
        x: 640,
        y: composerFloor.y1 - 120,
        surfaceId: null,
        surfaceKind: 'air',
        surfaceOrientation: 'air',
        inJumpArc: true,
        route: null,
      },
    },
    {
      name: 'homing',
      patch: {
        stage: 'homing',
        route: null,
      },
    },
  ];
  for (const tr of anchorTransitions) {
    const fsmAnchor = lifecycleMod.createEcosystemController({
      terrain,
      seed: 9103,
      config: { roamPhaseEndSec: 600, homingFullSec: 700 },
    });
    fsmAnchor.upsertSession({ sessionId: 'an-a', agent: 'dsh', status: 'resting', projectKey: 'p-an' });
    fsmAnchor.upsertSession({ sessionId: 'an-b', agent: 'codex', status: 'resting', projectKey: 'p-an' });
    fsmAnchor.upsertSession({ sessionId: 'an-c', agent: 'antigravity', status: 'resting', projectKey: 'p-an' });
    fsmAnchor.step(0.75);
    for (const [id, x] of [['an-a', 600], ['an-b', 680], ['an-c', 760]]) {
      fsmAnchor.stagePetForVerification(id, {
        x,
        y: composerFloor.y1,
        vx: 0,
        vy: 0,
        surfaceId: composerFloor.id,
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        stage: 'post_review_resting',
        modeRemainingSec: 60,
        route: null,
      });
    }
    assert.equal(fsmAnchor.stackPetOn('an-b', 'an-a').ok, true);
    assert.equal(fsmAnchor.stackPetOn('an-c', 'an-b').ok, true);
    fsmAnchor.beginDrag('an-b', 640, 680);
    fsmAnchor.endDrag('an-b', 1120, 740, 0, 0);
    assert.equal(fsmAnchor.getPet('an-c').tossRestackTargetId, 'an-a');

    // Anchor leaves grounded state mid-fall!
    fsmAnchor.stagePetForVerification('an-a', tr.patch);
    fsmAnchor.step(0.05);
    assert.equal(
      fsmAnchor.getPet('an-c').tossRestackTargetId,
      null,
      `P1-3 (${tr.name}): falling rider must immediately clear tossRestackTargetId when anchor becomes ${tr.name}`
    );
    for (let i = 0; i < 55; i += 1) fsmAnchor.step(0.05);
    const landedC = fsmAnchor.getPet('an-c');
    assert.equal(landedC.inTossFall, false, `P1-3 (${tr.name}): falling rider must complete landing`);
    assert.equal(landedC.surfaceKind, 'floor', `P1-3 (${tr.name}): falling rider must land cleanly on floor (not hang in air)`);
    assert.ok(Math.abs(landedC.y - composerFloor.y1) <= 1, `P1-3 (${tr.name}): landed y=${landedC.y} must match floor=${composerFloor.y1}`);
    fsmAnchor.dispose();
  }

  // --- P1-5: stackPetOn() must reject inJumpArc, inDrop, inTossFall, passingState, spawning, homing targets & invalid tower bases ---
  const fsmGuard = lifecycleMod.createEcosystemController({
    terrain,
    seed: 9105,
    config: { roamPhaseEndSec: 600, homingFullSec: 700 },
  });
  fsmGuard.upsertSession({ sessionId: 'g-rider', agent: 'antigravity', status: 'resting', projectKey: 'p-g' });
  fsmGuard.upsertSession({ sessionId: 'g-tgt', agent: 'codex', status: 'resting', projectKey: 'p-g' });
  fsmGuard.upsertSession({ sessionId: 'g-mid', agent: 'claude', status: 'resting', projectKey: 'p-g' });
  fsmGuard.step(0.75);
  const resetGrounded = (id, x) => {
    fsmGuard.stagePetForVerification(id, {
      x,
      y: composerFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: composerFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      inJumpArc: false,
      inDrop: false,
      inTossFall: false,
      passingState: null,
      modeRemainingSec: 60,
      route: null,
    });
  };
  const invalidTargetPatches = [
    ['inJumpArc', { inJumpArc: true }],
    ['inDrop', { inDrop: true }],
    ['inTossFall', { inTossFall: true }],
    ['passingState', { passingState: { mode: 'polite_pass_go', remainingSec: 0.4, durationSec: 0.6 } }],
    ['spawning', { stage: 'spawning' }],
    ['homing', { stage: 'homing' }],
  ];
  for (const [label, patch] of invalidTargetPatches) {
    resetGrounded('g-rider', 540);
    resetGrounded('g-tgt', 620);
    fsmGuard.stagePetForVerification('g-tgt', patch);
    const res = fsmGuard.stackPetOn('g-rider', 'g-tgt');
    assert.equal(res.ok, false, `P1-5: stackPetOn must reject target with ${label}`);
    assert.equal(res.reason, 'target_not_grounded', `P1-5: rejection reason for ${label} must be target_not_grounded`);
  }
  // Also reject stacking onto a perched rider whose base transitioned to homing
  resetGrounded('g-rider', 540);
  resetGrounded('g-tgt', 620);
  resetGrounded('g-mid', 700);
  assert.equal(fsmGuard.stackPetOn('g-mid', 'g-tgt').ok, true);
  fsmGuard.stagePetForVerification('g-tgt', { stage: 'homing' });
  const resInvalidBase = fsmGuard.stackPetOn('g-rider', 'g-mid');
  assert.equal(resInvalidBase.ok, false, 'P1-5: stackPetOn must reject tower whose base is homing');
  assert.equal(resInvalidBase.reason, 'target_not_grounded');
  fsmGuard.dispose();

  // --- P1-6: Inverted-order wall static separation near BOTH wall top AND wall bottom yields 0.0px overlap ---
  const wallCases = [
    { name: 'top_inverted', y1: leftWall.y1 + 26, y2: leftWall.y1 + 21 },
    { name: 'top_normal', y1: leftWall.y1 + 21, y2: leftWall.y1 + 26 },
    { name: 'bottom_inverted', y1: leftWall.y2 - 21, y2: leftWall.y2 - 26 },
    { name: 'bottom_normal', y1: leftWall.y2 - 26, y2: leftWall.y2 - 21 },
  ];
  for (const wc of wallCases) {
    const fsmWall = lifecycleMod.createEcosystemController({
      terrain,
      seed: 9106,
      config: { roamPhaseEndSec: 600, homingFullSec: 700 },
    });
    fsmWall.upsertSession({ sessionId: 'w1', agent: 'antigravity', status: 'resting', projectKey: 'p-w' });
    fsmWall.upsertSession({ sessionId: 'w2', agent: 'claude', status: 'resting', projectKey: 'p-w' });
    fsmWall.step(0.75);
    fsmWall.stagePetForVerification('w1', {
      x: leftWall.x1,
      y: wc.y1,
      vx: 0,
      vy: 0,
      surfaceId: leftWall.id,
      surfaceKind: 'wall',
      surfaceOrientation: 'wall-left',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });
    fsmWall.stagePetForVerification('w2', {
      x: leftWall.x1,
      y: wc.y2,
      vx: 0,
      vy: 0,
      surfaceId: leftWall.id,
      surfaceKind: 'wall',
      surfaceOrientation: 'wall-left',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });
    let maxWallSepStep = 0;
    let prevW1Y = wc.y1;
    let prevW2Y = wc.y2;
    for (let s = 0; s < 10; s += 1) {
      fsmWall.step(0.05);
      const pw1 = fsmWall.getPet('w1');
      const pw2 = fsmWall.getPet('w2');
      maxWallSepStep = Math.max(maxWallSepStep, Math.abs(pw1.y - prevW1Y), Math.abs(pw2.y - prevW2Y));
      prevW1Y = pw1.y;
      prevW2Y = pw2.y;
    }
    assert.ok(maxWallSepStep <= 6.5, `P1-6 (${wc.name}): wall static separation must slide smoothly without teleport (got ${maxWallSepStep.toFixed(2)}px)`);
    const ov = terrainMod.boxesOverlap(fsmWall.getPetBoundingBox('w1'), fsmWall.getPetBoundingBox('w2'), 0);
    assert.equal(
      ov.overlaps,
      false,
      `P1-6 (${wc.name}): wall static separation must leave 0.0px overlap (got overlapY=${ov.overlapY}, w1.y=${fsmWall.getPet('w1').y}, w2.y=${fsmWall.getPet('w2').y})`
    );
    fsmWall.dispose();
  }

  // --- P2-3: Base pet entering ATTENTION gracefully hops riders off to floor with 0 orphans ---
  const fsmAtt = lifecycleMod.createEcosystemController({
    terrain,
    seed: 9203,
    config: { roamPhaseEndSec: 600, homingFullSec: 700 },
  });
  fsmAtt.upsertSession({ sessionId: 'att-base', agent: 'dsh', status: 'resting', projectKey: 'p-att' });
  fsmAtt.upsertSession({ sessionId: 'att-mid', agent: 'codex', status: 'resting', projectKey: 'p-att' });
  fsmAtt.upsertSession({ sessionId: 'att-top', agent: 'antigravity', status: 'resting', projectKey: 'p-att' });
  fsmAtt.step(0.75);
  for (const [id, x] of [['att-base', 560], ['att-mid', 640], ['att-top', 720]]) {
    fsmAtt.stagePetForVerification(id, {
      x,
      y: composerFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: composerFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });
  }
  assert.equal(fsmAtt.stackPetOn('att-mid', 'att-base').ok, true);
  assert.equal(fsmAtt.stackPetOn('att-top', 'att-mid').ok, true);
  assert.deepEqual(fsmAtt.getStackChain('att-base'), ['att-base', 'att-mid', 'att-top']);

  // Transition base pet to ATTENTION
  fsmAtt.upsertSession({ sessionId: 'att-base', agent: 'dsh', status: 'attention', attentionKind: 'error', projectKey: 'p-att' });
  assert.equal(fsmAtt.getPet('att-base').stage, 'attention');
  assert.equal(fsmAtt.getPet('att-base').stackAboveId, null, 'P2-3: base pet entering ATTENTION must unstack all riders');
  assert.deepEqual(fsmAtt.getStackChain('att-base'), ['att-base']);

  for (let i = 0; i < 45; i += 1) fsmAtt.step(0.05);
  for (const rid of ['att-mid', 'att-top']) {
    const rp = fsmAtt.getPet(rid);
    assert.equal(rp.inTossFall, false, `P2-3: hopped-off rider ${rid} must finish landing`);
    assert.equal(rp.surfaceKind, 'floor', `P2-3: hopped-off rider ${rid} must settle on floor`);
    assert.equal(rp.stackBelowId, null);
    assert.equal(rp.stackAboveId, null);
  }
  fsmAtt.dispose();
});

// ============================================================================
// Test 6 (Stage 9 Stream B — R15 P1-4, P2-1, P2-2, P2-5, P2-6):
// Electron IPC Blur Drag Cancel, 0.0px Scruff Grab Pickup, Multi-Pointer pointerId Isolation,
// Instant 0-Frame Bubble Reposition on Composer Lift & Zero-Leak Cleanup
// ============================================================================
test('Stage 9.2 (R15 P1-4/P2-1/P2-2/P2-5/P2-6): IPC Blur Drag Cancel, 0.0px Scruff Grab, Multi-Pointer Isolation & Frame-0 Bubble Reposition on Composer Lift', () => {
  const dom = createOccupancyDom();
  const { stage, host } = mountTestStage(dom);
  const ctrl = stage.controller;
  const terrain = terrainMod.extractOrcaTerrain(dom.doc, { width: 1600, height: 1000, dpr: 1 });
  const composerFloor = terrain.floors.find((f) => f.role === 'composer');
  assert.ok(composerFloor, 'Composer floor must exist');

  stage.setSyntheticSessions([
    { sessionId: 's9-base', agent: 'dsh', model: 'deepseek-r1', status: 'resting', projectKey: 'proj-s9' },
    { sessionId: 's9-mid', agent: 'codex', model: 'gpt-5', status: 'resting', projectKey: 'proj-s9' },
    { sessionId: 's9-top', agent: 'antigravity', model: 'gemini-3-pro', status: 'resting', projectKey: 'proj-s9' },
  ], { skipSpawn: true, rebuildTerrain: false });

  for (const [id, x] of [['s9-base', 540], ['s9-mid', 660], ['s9-top', 780]]) {
    ctrl.stagePetForVerification(id, {
      x,
      y: composerFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: composerFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });
  }
  stage.stepSimulationForTest(0.05);

  const midBtn = stage.hitLayer.children.find((b) => b.getAttribute('data-orca-pet-id') === 's9-mid');
  assert.ok(midBtn, 'Hitbox button for s9-mid must exist');

  // --- P2-1: 0.0px vertical snap when grabbing hitbox center (clientY = pet.y - 24) ---
  const origPet = ctrl.getPet('s9-mid');
  const origX = origPet.x;
  const origY = origPet.y;
  const baselineWinListeners = dom.win.listenerCount();

  midBtn.dispatchEvent('pointerdown', { button: 0, pointerId: 10, clientX: origX, clientY: origY - 24 });
  assert.equal(dom.win.listenerCount(), baselineWinListeners + 4, 'pointerdown must attach 4 transient window drag listeners');
  dom.win.dispatchEvent('pointermove', { pointerId: 10, clientX: origX + 8, clientY: origY - 24 });

  const afterGrab = ctrl.getPet('s9-mid');
  assert.equal(afterGrab.dragging, true, 'P2-1: horizontal move >= 6px must enter dragging');
  assert.equal(Math.abs(afterGrab.y - origY), 0, `P2-1: vertical pickup snap must be 0.0px (got ${afterGrab.y - origY}px)`);
  assert.equal(Math.abs(afterGrab.x - (origX + 8)), 0, `P2-1: horizontal drag must track delta cleanly (got ${afterGrab.x - origX}px)`);

  // --- P2-2: Secondary pointerId (20) MUST NOT hijack or cancel active pointerId (10) drag ---
  const dragXBeforeP2 = afterGrab.x;
  const dragYBeforeP2 = afterGrab.y;
  midBtn.dispatchEvent('pointerdown', { button: 0, pointerId: 20, clientX: 900, clientY: 300 });
  dom.win.dispatchEvent('pointermove', { pointerId: 20, clientX: 980, clientY: 220 });
  dom.win.dispatchEvent('pointerup', { pointerId: 20, clientX: 980, clientY: 220 });
  dom.win.dispatchEvent('pointercancel', { pointerId: 20, clientX: 980, clientY: 220 });

  const afterP2 = ctrl.getPet('s9-mid');
  assert.equal(afterP2.dragging, true, 'P2-2: secondary pointerId events must NOT break active primary drag');
  assert.equal(afterP2.x, dragXBeforeP2, 'P2-2: secondary pointerId must NOT hijack pet X');
  assert.equal(afterP2.y, dragYBeforeP2, 'P2-2: secondary pointerId must NOT hijack pet Y');

  // --- P1-4: Electron IPC setWindowActive(false) cancels active drag, resets cursor & cleans all 4 window listeners ---
  assert.equal(midBtn.style.cursor, 'grabbing');
  stage.setWindowActive(false);
  assert.equal(ctrl.getPet('s9-mid').dragging, false, 'P1-4: setWindowActive(false) must immediately cancel active drag');
  assert.equal(midBtn.style.cursor, 'grab', 'P1-4: cursor must reset to grab on IPC blur');
  assert.equal(
    dom.win.listenerCount(),
    baselineWinListeners,
    `P1-4: all 4 transient window drag listeners must be removed on setWindowActive(false) (expected ${baselineWinListeners}, got ${dom.win.listenerCount()})`
  );

  // Restore window active & also verify document visibilitychange(hidden) cancels active drag cleanly
  stage.setWindowActive(true);
  for (let i = 0; i < 45; i += 1) stage.stepSimulationForTest(0.05);
  const settledMid = ctrl.getPet('s9-mid');
  midBtn.dispatchEvent('pointerdown', { button: 0, pointerId: 31, clientX: settledMid.x, clientY: settledMid.y - 24 });
  dom.win.dispatchEvent('pointermove', { pointerId: 31, clientX: settledMid.x + 12, clientY: settledMid.y - 70 });
  assert.equal(ctrl.getPet('s9-mid').dragging, true);
  dom.doc.hidden = true;
  dom.doc.visibilityState = 'hidden';
  dom.doc.dispatchEvent('visibilitychange', {});
  assert.equal(ctrl.getPet('s9-mid').dragging, false, 'P1-4: visibilitychange hidden must cancel active drag');
  assert.equal(midBtn.style.cursor, 'grab');
  assert.equal(dom.win.listenerCount(), baselineWinListeners);

  dom.doc.hidden = false;
  dom.doc.visibilityState = 'visible';
  dom.doc.dispatchEvent('visibilitychange', {});
  for (let i = 0; i < 45; i += 1) stage.stepSimulationForTest(0.05);

  // --- P2-5: Instant 0-frame comic bubble reposition on composer resize lift in rebuildTerrain() ---
  ctrl.stagePetForVerification('s9-base', {
    x: 620,
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 60,
    route: null,
  });
  ctrl.stagePetForVerification('s9-mid', {
    x: 700,
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 60,
    route: null,
  });
  ctrl.stagePetForVerification('s9-top', {
    x: 780,
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'post_review_resting',
    modeRemainingSec: 60,
    route: null,
  });
  assert.equal(stage.stackPetsForTest('s9-mid', 's9-base').ok, true);
  assert.equal(stage.stackPetsForTest('s9-top', 's9-mid').ok, true);

  const trig = stage.triggerDemoBubble('s9-top', { text: 'Stack lift test!', settleSec: 0.2 });
  assert.ok(trig, 'Demo bubble must trigger on stacked top pet');
  const bubbleBefore = stage.bubbleManager.getActiveBubbles().find((b) => b.sessionId === 's9-top');
  assert.ok(bubbleBefore && bubbleBefore.rect, 'Active bubble rect must exist before composer lift');
  const beforeBubbleY = bubbleBefore.rect.y;
  const beforeTopY = ctrl.getPet('s9-top').baseY;

  // Lift composer upward by 60px (852 -> 792) and call rebuildTerrain() WITHOUT stepping simulation!
  dom.composer._rect = { x: 300, y: 792, width: 980, height: 172 };
  stage.rebuildTerrain();

  const afterTopY = ctrl.getPet('s9-top').baseY;
  assert.equal(afterTopY - beforeTopY, -60, 'Top stacked pet must lift by -60px immediately on rebuildTerrain()');
  const bubbleAfter = stage.bubbleManager.getActiveBubbles().find((b) => b.sessionId === 's9-top');
  assert.ok(bubbleAfter && bubbleAfter.rect, 'Active bubble must remain active after rebuildTerrain()');
  assert.ok(
    bubbleAfter.rect.y <= beforeBubbleY - 50,
    `P2-5: active bubble must reposition upward IMMEDIATELY on frame 0 of rebuildTerrain() (beforeY=${beforeBubbleY}, afterY=${bubbleAfter.rect.y})`
  );
  const topBoxAfter = ctrl.getPetBoundingBox('s9-top');
  assert.ok(
    bubbleAfter.rect.y + bubbleAfter.rect.height <= topBoxAfter.top + 2,
    `P2-5: repositioned bubble bottom (${bubbleAfter.rect.y + bubbleAfter.rect.height}) must clear lifted top pet head (${topBoxAfter.top})`
  );

  // Clean zero-leak dispose (also clears P2-6 stage scratch containers)
  stage.dispose();
  assert.equal(host.children.length, 0);
  assert.equal(ctrl.getPetCount(), 0);
  assert.equal(dom.win.listenerCount(), 0);
  assert.equal(dom.doc.listenerCount(), 0);
  host.remove();
});

// ============================================================================
// Test 7 (Stage 10 Stream C — R16 P2-2 Tooltip Stack Badge & Hints,
// Crystal viewportBounds Clamping Wiring, & Canonical Bundle utf8Bytes)
// ============================================================================
test('Stage 10.1 (Stream C): Hover Tooltip Stack Tier Badge & Drag Hints (Dark/Light), Crystal viewportBounds Clamping & Canonical Bundle utf8Bytes', () => {
  const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));

  // --- 1. Canonical bundle utf8Bytes === Buffer.byteLength(source, 'utf8') ---
  const b = bundleMod.buildCompanionBundle({ theme: 'obsidian-dark', dockMode: 'ecosystem' });
  const exactUtf8 = Buffer.byteLength(b.source, 'utf8');
  assert.equal(b.utf8Bytes, exactUtf8, 'buildCompanionBundle().utf8Bytes must equal Buffer.byteLength(source, "utf8")');
  assert.equal(b.bytes, exactUtf8, 'buildCompanionBundle().bytes must match canonical utf8Bytes');

  // --- 2. Hover tooltip stack badge (`叠叠乐 · 第 X/Y 层`) & discoverability hints on Dark & Light ---
  const dom = createOccupancyDom();
  // Set left sidebar border at x = 455 so we can also test exact sidebarRightX=455 crystal clamping!
  const leftAside = dom.body.querySelector('[data-app-left-column]');
  assert.ok(leftAside);
  leftAside._rect = { x: 0, y: 38, width: 455, height: 938 };
  dom.composer._rect = { x: 480, y: 852, width: 800, height: 112 };

  const capturedBounds = [];
  const wrappedInsignia = {
    ...insigniaMod,
    computeCrystalAnchor(px, py, facing, opts) {
      if (opts && opts.viewportBounds) capturedBounds.push({ ...opts.viewportBounds });
      return insigniaMod.computeCrystalAnchor(px, py, facing, opts);
    },
  };

  const { stage, host } = mountTestStage(dom, { insignia: wrappedInsignia, theme: 'obsidian-dark' });
  const ctrl = stage.controller;
  const terrain = stage.getTerrain();
  const composerFloor = terrain.floors.find((f) => f.role === 'composer');
  assert.ok(composerFloor, 'Composer floor must exist');

  stage.setSyntheticSessions([
    { sessionId: 's10-whale', agent: 'dsh', model: 'deepseek-r1', status: 'resting', projectKey: 'proj-s10' },
    { sessionId: 's10-dragon', agent: 'codex', model: 'gpt-5', status: 'working', projectKey: 'proj-s10' },
    { sessionId: 's10-cat', agent: 'antigravity', model: 'gemini-3-pro', status: 'resting', projectKey: 'proj-s10' },
    { sessionId: 's10-pi-edge', agent: 'pi', model: 'claude-4.5', status: 'roaming', projectKey: 'proj-s10' },
    { sessionId: 's10-top-cat', agent: 'antigravity', model: 'gemini-3-pro', status: 'working', projectKey: 'proj-s10' },
  ], { skipSpawn: true, rebuildTerrain: false });

  ctrl.stagePetForVerification('s10-whale', { x: 640, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'post_review_resting', route: null });
  ctrl.stagePetForVerification('s10-dragon', { x: 740, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });
  ctrl.stagePetForVerification('s10-cat', { x: 840, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'post_review_resting', route: null });
  // Non-spawning Pi right beside wall:left-sidebar (x = 455, facing right -> rear crystal would normally go left into sidebar!)
  ctrl.stagePetForVerification('s10-pi-edge', { x: 455, y: 320, facing: 'right', surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', stage: 'post_review_roaming', route: null });
  // Top-edge pet at y = 36 (rear crystal y - 40 would normally go negative above viewport!)
  ctrl.stagePetForVerification('s10-top-cat', { x: 960, y: 36, facing: 'right', surfaceId: null, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });

  const collectText = (node) => {
    if (!node) return '';
    let out = node.textContent || '';
    if (Array.isArray(node.children)) {
      for (const c of node.children) out += ' ' + collectText(c);
    }
    return out;
  };

  // Unstacked pet tooltip: shows drag hint, NO stack badge!
  stage.setHoverPet('s10-dragon');
  const unstackedText = collectText(stage.tooltipEl);
  assert.ok(unstackedText.includes('可拖拽抛投/叠叠乐'), `Unstacked tooltip must show drag discoverability hint, got: ${unstackedText}`);
  assert.equal(stage.tooltipEl.querySelector('[data-orca-stack-badge="1"]'), null, 'Unstacked tooltip must NOT render stack tier badge');
  assert.ok(!unstackedText.includes('叠叠乐 · 第'), 'Unstacked tooltip must NOT contain stack tier text');

  // Build 3-tier tower [s10-whale, s10-dragon, s10-cat] -> hover middle pet (tier 2/3) on dark & crystal-light!
  assert.equal(stage.stackPetsForTest('s10-dragon', 's10-whale').ok, true);
  assert.equal(stage.stackPetsForTest('s10-cat', 's10-dragon').ok, true);
  stage.setHoverPet('s10-dragon');
  const stackedDarkText = collectText(stage.tooltipEl);
  const darkBadge = stage.tooltipEl.querySelector('[data-orca-stack-badge="1"]');
  assert.ok(darkBadge, 'Stacked tooltip must render [data-orca-stack-badge="1"] pill');
  assert.equal(darkBadge.textContent, '叠叠乐 · 第 2/3 层');
  assert.ok(stackedDarkText.includes('可拖拽拆层 · 双击全塔波浪跳'), `Stacked tooltip must show split + wave-hop hint, got: ${stackedDarkText}`);

  // Switch to crystal-light theme -> crisp light contrast & same stack badge!
  stage.setTheme('crystal-light');
  stage.setHoverPet('s10-cat');
  const stackedLightText = collectText(stage.tooltipEl);
  const lightBadge = stage.tooltipEl.querySelector('[data-orca-stack-badge="1"]');
  assert.ok(lightBadge && lightBadge.textContent === '叠叠乐 · 第 3/3 层', `Light tooltip must show tier 3/3 badge, got: ${stackedLightText}`);
  assert.ok(stackedLightText.includes('双击全塔波浪跳'), 'Light stacked tooltip must retain wave-hop hint');
  stage.setHoverPet(null);

  // --- 3. Stage passes viewportBounds into computeCrystalAnchor + clamps top-edge & left-sidebar crystals ---
  stage.stepSimulationForTest(0.05);
  stage.renderNow();
  assert.ok(capturedBounds.length > 0, 'Stage must pass viewportBounds to computeCrystalAnchor');
  const lastBounds = capturedBounds[capturedBounds.length - 1];
  assert.equal(lastBounds.sidebarRightX, 455, 'viewportBounds.sidebarRightX must match wall:left-sidebar x1');
  assert.equal(lastBounds.width, 1600);
  assert.equal(lastBounds.height, 1000);

  const snap = stage.getSnapshot();
  const topCatSnap = snap.pets.find((p) => p.sessionId === 's10-top-cat');
  const edgePiSnap = snap.pets.find((p) => p.sessionId === 's10-pi-edge');
  assert.ok(topCatSnap && topCatSnap.crystalY >= 16, `Top-edge pet (y=36) crystalY must clamp >= 16, got ${topCatSnap?.crystalY}`);
  assert.ok(edgePiSnap && edgePiSnap.crystalX >= 469, `Non-spawning Pi at x=455 beside wall:left-sidebar must clamp crystalX >= 469 (zero bleed!), got ${edgePiSnap?.crystalX}`);

  stage.dispose();
  assert.equal(host.children.length, 0);
  assert.equal(ctrl.getPetCount(), 0);
  assert.equal(dom.win.listenerCount(), 0);
  assert.equal(dom.doc.listenerCount(), 0);
  host.remove();
});

// ============================================================================
// Test 8 (R17 P1-1 Defense-in-Depth Hover Tooltip Credential/Email Redaction)
// ============================================================================
test('Stage 10.2 (R17 P1-1): Hover Tooltip DOM defense-in-depth redacts taskSummary, actionTarget & prevStepText', () => {
  const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));
  const collectText = (node) => {
    if (!node) return '';
    let out = node.textContent || '';
    if (Array.isArray(node.children)) {
      for (const c of node.children) out += ' ' + collectText(c);
    }
    return out;
  };

  for (const mode of ['with-bubbles-mod', 'bridge-fallback-only']) {
    const dom = createOccupancyDom();
    const extraOpts =
      mode === 'with-bubbles-mod'
        ? { comicBubblesMod: bubbleMod, bridgeMod, theme: 'obsidian-dark' }
        : { comicBubblesMod: {}, bridgeMod, theme: 'crystal-light' };
    const { stage, host } = mountTestStage(dom, extraOpts);
    const ctrl = stage.controller;
    const composerFloor = stage.getTerrain().floors.find((f) => f.role === 'composer');

    stage.setSyntheticSessions([
      {
        sessionId: `r17-tip-${mode}`,
        agent: 'antigravity',
        model: 'gemini-3.1-pro',
        status: 'attention',
        projectKey: 'proj-r17',
        taskSummary: '密码均为DummyPass_123 排查 alice@example.com 登录',
        activityDetail: {
          actionKind: 'approval',
          actionLabelCn: '等待批准',
          actionTarget: 'Verify passcode=998877 and password "My Pass 123" for bob@corp.io',
          rawToolName: 'bash',
        },
        recentTools: [
          {
            actionKind: 'running',
            actionLabelCn: '执行命令',
            actionTarget: 'The password given `PrevSecret88` for carol@test.dev',
          },
          {
            actionKind: 'approval',
            actionLabelCn: '等待批准',
            actionTarget: 'Verify passcode=998877',
          },
        ],
      },
    ], { skipSpawn: true, rebuildTerrain: false });

    ctrl.stagePetForVerification(`r17-tip-${mode}`, {
      x: 700,
      y: composerFloor.y1,
      surfaceId: composerFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'attention',
      route: null,
    });

    stage.setHoverPet(`r17-tip-${mode}`);
    const tipText = collectText(stage.tooltipEl);
    for (const secret of [
      'DummyPass_123',
      'alice@example.com',
      '998877',
      'My Pass 123',
      'bob@corp.io',
      'PrevSecret88',
      'carol@test.dev',
    ]) {
      assert.equal(tipText.includes(secret), false, `[${mode}] Tooltip DOM leaked "${secret}": ${tipText}`);
    }
    assert.ok(tipText.includes('密码 ***'), `[${mode}] Expected redacted CN password in tooltip: ${tipText}`);
    assert.ok(tipText.includes('passcode=***'), `[${mode}] Expected redacted passcode=*** in tooltip: ${tipText}`);
    assert.ok(tipText.includes('password ***'), `[${mode}] Expected redacted password *** in tooltip: ${tipText}`);
    assert.ok(tipText.includes('***@***'), `[${mode}] Expected redacted email ***@*** in tooltip: ${tipText}`);

    stage.setHoverPet(null);
    stage.dispose();
    host.remove();
  }
});

// ============================================================================
// Test 9 (Stage 11.1 — Clean Short Model Pill, Overflow-Proof Layout,
// Explicit "会话:" Row, Concise Current-Turn "任务:" Row & Redaction Parity)
// ============================================================================
test('Stage 11.1: Hover Tooltip renders short model pill (0 overflow CSS), explicit 会话: row, distinct current-turn 任务: row & full secret redaction', () => {
  const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));
  const collectText = (node) => {
    if (!node) return '';
    let out = node.textContent || '';
    if (Array.isArray(node.children)) {
      for (const c of node.children) out += ' ' + collectText(c);
    }
    return out;
  };

  const dom = createOccupancyDom();
  const { stage, host } = mountTestStage(dom, { comicBubblesMod: bubbleMod, bridgeMod, theme: 'obsidian-dark' });
  const ctrl = stage.controller;
  const composerFloor = stage.getTerrain().floors.find((f) => f.role === 'composer');

  stage.setSyntheticSessions([
    {
      sessionId: 's11-pi',
      agent: 'pi',
      species: 'pi',
      model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
      status: 'working',
      projectName: 'gemini20x',
      sessionName: 'Follow AI_RUNBOOK.md (g1-multiline-research)',
      turnTaskSummary: '排查账号 0 元 offer 并重装 GONE',
      activityDetail: { actionKind: 'running', actionLabelCn: '执行命令', actionTarget: 'bash check-offer.sh', rawToolName: 'bash' },
    },
    {
      sessionId: 'bot:lain',
      agent: 'pi',
      species: 'pi',
      isResident: true,
      botId: 'lain',
      botName: 'lain',
      model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash',
      status: 'roaming',
      projectName: 'lain',
      sessionName: 'Resume Colab G4/L4 GPU pool polling',
      turnTaskSummary: '为什么无法在orca里更新claudecode，显示failed',
      activeBotSessions: [
        {
          sessionId: 'lain-chat-1',
          agent: 'pi',
          model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash',
        },
      ],
    },
    {
      sessionId: 's11-secret',
      agent: 'antigravity',
      species: 'cat',
      model: 'openrouter/anthropic/claude-sonnet-4-6',
      status: 'working',
      projectName: 'sec-repo',
      sessionName: 'Auth debug passcode=998877 for alice@example.com',
      turnTaskSummary: 'The password given `DummyPass_123` fails with password "My Pass 123" for bob@corp.io',
    },
  ], { skipSpawn: true, rebuildTerrain: false });

  ctrl.stagePetForVerification('s11-pi', { x: 640, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });
  ctrl.stagePetForVerification('bot:lain', { x: 800, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'post_review_roaming', route: null });
  ctrl.stagePetForVerification('s11-secret', { x: 960, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });

  // 1) Regular pet: clean short model pill, overflow-proof CSS, distinct 会话: & 任务: rows
  assert.ok(stage.tooltipEl.style.cssText.includes('box-sizing:border-box'), 'Tooltip must enforce box-sizing:border-box');
  assert.ok(stage.tooltipEl.style.cssText.includes('overflow:hidden'), 'Tooltip must clip overflow cleanly');

  stage.setHoverPet('s11-pi');
  const pill = stage.tooltipEl.querySelector('[data-orca-model-pill="1"]');
  const sessRow = stage.tooltipEl.querySelector('[data-orca-tooltip-session="1"]');
  const taskRow = stage.tooltipEl.querySelector('[data-orca-tooltip-task="1"]');
  assert.ok(pill, 'Regular tooltip must render [data-orca-model-pill="1"]');
  assert.equal(pill.textContent, 'MiniMax · minimax-m3.1-flash');
  assert.equal(pill.textContent.includes('magpie/'), false, 'Router prefix must be stripped from model pill');
  assert.ok(pill.style.cssText.includes('max-width:210px'), 'Model pill must clamp max-width:210px');
  assert.ok(pill.style.cssText.includes('text-overflow:ellipsis'), 'Model pill must apply ellipsis truncation');
  assert.ok(sessRow && sessRow.textContent === '会话: Follow AI_RUNBOOK.md (g1-multiline-research)');
  assert.ok(taskRow && taskRow.textContent === '任务: 排查账号 0 元 offer 并重装 GONE');

  // 2) Resident Bot: short model chip (DeepSeek · deepseek-v4.1-flash), explicit 会话: & 任务:
  stage.setHoverPet('bot:lain');
  const botChip = stage.tooltipEl.querySelector('[data-orca-bot-model-chip="1"]');
  const botSessRow = stage.tooltipEl.querySelector('[data-orca-tooltip-session="1"]');
  const botTaskRow = stage.tooltipEl.querySelector('[data-orca-tooltip-task="1"]');
  assert.ok(botChip && botChip.textContent === 'DeepSeek · deepseek-v4.1-flash', `Expected short bot chip, got "${botChip?.textContent}"`);
  assert.ok(botSessRow && botSessRow.textContent === '会话: Resume Colab G4/L4 GPU pool polling');
  assert.ok(botTaskRow && botTaskRow.textContent === '任务: 为什么无法在orca里更新claudecode，显示failed');

  // 3) Snapshot exposes sessionName, turnTaskSummary & shortModelName
  const snap = stage.getSnapshot();
  const piSnap = snap.pets.find((p) => p.sessionId === 's11-pi');
  assert.equal(piSnap.sessionName, 'Follow AI_RUNBOOK.md (g1-multiline-research)');
  assert.equal(piSnap.turnTaskSummary, '排查账号 0 元 offer 并重装 GONE');
  assert.equal(piSnap.shortModelName, 'minimax-m3.1-flash');

  // 4) Full Stage 10 R17/R18 redaction parity across sessionName & turnTaskSummary
  stage.setHoverPet('s11-secret');
  const secText = collectText(stage.tooltipEl);
  for (const leak of ['998877', 'alice@example.com', 'DummyPass_123', 'My Pass 123', 'bob@corp.io']) {
    assert.equal(secText.includes(leak), false, `Stage 11 tooltip leaked secret "${leak}": ${secText}`);
  }
  assert.ok(secText.includes('会话:') && secText.includes('任务:'));
  assert.ok(secText.includes('passcode=***') && secText.includes('password ***') && secText.includes('***@***'));

  stage.setHoverPet(null);
  stage.dispose();
  host.remove();
});

// ============================================================================
// Test 10 (Stage 11.2 — summarizeTurnTask, extractTurnTaskFromHistoryPage,
// Backward Pagination direction:'before', Assistant Fallback & Resident Hover Fetch)
// ============================================================================
test('Stage 11.2: Bridge summarizeTurnTask, extractTurnTaskFromHistoryPage, direction:before pagination, assistant fallback & Resident Bot ensureTurnTask', async () => {
  const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));

  // 1) summarizeTurnTask unit verification (noise stripping, openers, secrets, emails)
  const imgPrompt = '[Image #1] 这个模型只要最终的名称，比如minimax·minimax-m3.1flash，还有要标出会话名，然后任务要改为简短总结这一轮对话的任务';
  const imgSum = bridgeMod.summarizeTurnTask(imgPrompt);
  assert.equal(imgSum.includes('[Image #1]'), false, `Must strip [Image #1], got "${imgSum}"`);
  assert.ok(imgSum.length > 8 && imgSum.length <= 56, `Summary must be concise, got "${imgSum}"`);

  assert.equal(
    bridgeMod.summarizeTurnTask('为什么我无法在orca里更新claudecode，显示failed'),
    '为什么我无法在orca里更新claudecode，显示failed'
  );
  assert.equal(
    bridgeMod.summarizeTurnTask('早安！请帮我排查账号 0 元 offer 并重装 GONE'),
    '排查账号 0 元 offer 并重装 GONE'
  );
  assert.equal(
    bridgeMod.summarizeTurnTask('──── From: RUN:1 (status)\nSubject: Stage 11 Tooltip Polish\n[Reply: orca orchestration reply --id m1]'),
    'Stage 11 Tooltip Polish'
  );
  assert.equal(
    bridgeMod.summarizeTurnTask('You are working inside Orca, a multi-agent IDE. Truncated without task marker'),
    '',
    'Truncated worker preamble without === TASK === must return empty string'
  );
  const secSum = bridgeMod.summarizeTurnTask('The password given `DummyPass_123` fails for alice@example.com');
  assert.equal(secSum.includes('DummyPass_123') || secSum.includes('alice@example.com'), false);
  assert.equal(secSum, 'The password *** fails for ***@***');

  const multiSecSum = bridgeMod.summarizeTurnTask('Verify passcode=998877 & password is "My Pass 123" for bob@corp.io');
  assert.equal(multiSecSum.includes('998877') || multiSecSum.includes('My Pass 123') || multiSecSum.includes('bob@corp.io'), false);
  assert.ok(multiSecSum.includes('passcode=***') && multiSecSum.includes('password ***') && multiSecSum.includes('***@***'));

  // 2) extractTurnTaskFromHistoryPage direct tail match + assistant/reasoning fallback
  const tailDirect = bridgeMod.extractTurnTaskFromHistoryPage({
    latestTurn: { turn: { turnId: 'turn-1', userItemId: 'u-10' } },
    hasOlder: false,
    items: [
      { itemId: 'u-10', body: { kind: 'message', role: 'user', blocks: [{ type: 'text', text: '[Image #1] 排查账号 0 元 offer 并重装 GONE' }] } },
      { itemId: 'a-11', body: { kind: 'message', role: 'assistant', blocks: [{ type: 'text', text: '正在检查 offer 配置' }] } },
    ],
  });
  assert.equal(tailDirect.foundUser, true);
  assert.equal(tailDirect.source, 'user_item_id');
  assert.equal(tailDirect.summary, '排查账号 0 元 offer 并重装 GONE');

  const tailMissingUser = bridgeMod.extractTurnTaskFromHistoryPage({
    latestTurn: { turn: { turnId: 'turn-2', userItemId: 'u-far-back' } },
    hasOlder: true,
    window: { nextCursor: 'cur-p1' },
    items: [
      { itemId: 'r-20', body: { kind: 'message', role: 'reasoning', blocks: [{ type: 'text', text: 'Verifying multiline research metrics' }] } },
      { itemId: 'a-21', body: { kind: 'message', role: 'assistant', blocks: [{ type: 'text', text: '已完成 GONE offer 排查并生成报告' }] } },
    ],
  });
  assert.equal(tailMissingUser.foundUser, false);
  assert.equal(tailMissingUser.source, 'assistant');
  assert.equal(tailMissingUser.summary, '已完成 GONE offer 排查并生成报告');
  assert.equal(tailMissingUser.nextCursor, 'cur-p1');

  // 3) Live bridge: direction:'before' pagination (2 pages back, cached per turnId) + massive-turn 3-page cap + Resident Bot ensureTurnTask
  const dom = createOccupancyDom();
  const rpcCalls = [];
  dom.win.api = {
    runtime: {
      async call(req) {
        rpcCalls.push(req);
        if (req.method === 'bots.list') {
          return {
            ok: true,
            result: {
              bots: [
                {
                  id: 'lain',
                  name: 'lain',
                  agent: 'pi',
                  folderWorkspaceId: 'folder-lain',
                  chatSessionId: 'sess-lain-home',
                  avatarColor: '#3B82F6',
                },
              ],
            },
          };
        }
        if (req.method === 'agentSession.history') {
          const { sessionId, direction, cursor } = req.params || {};
          if (sessionId === 'sess-paginated') {
            if (direction === 'tail') {
              return {
                ok: true,
                result: {
                  page: {
                    latestTurn: { turn: { turnId: 'turn-p', userItemId: 'u-page2' } },
                    hasOlder: true,
                    window: { nextCursor: 'cur-1' },
                    items: [
                      { itemId: 'r-tail', body: { kind: 'message', role: 'reasoning', blocks: [{ type: 'text', text: 'Running deep verification' }] } },
                    ],
                  },
                },
              };
            }
            if (direction === 'before' && cursor === 'cur-1') {
              return {
                ok: true,
                result: {
                  page: {
                    hasOlder: true,
                    window: { nextCursor: 'cur-2' },
                    items: [{ itemId: 't-mid', body: { kind: 'tool', text: 'noop' } }],
                  },
                },
              };
            }
            if (direction === 'before' && cursor === 'cur-2') {
              return {
                ok: true,
                result: {
                  page: {
                    hasOlder: false,
                    items: [
                      { itemId: 'u-page2', body: { kind: 'message', role: 'user', blocks: [{ type: 'text', text: '请帮我排查账号 0 元 offer 并重装 GONE' }] } },
                    ],
                  },
                },
              };
            }
          }
          if (sessionId === 'sess-massive') {
            if (direction === 'tail') {
              return {
                ok: true,
                result: {
                  page: {
                    latestTurn: { turn: { turnId: 'turn-m', userItemId: 'u-400-back' } },
                    hasOlder: true,
                    window: { nextCursor: 'm-1' },
                    items: [
                      { itemId: 'a-m', body: { kind: 'message', role: 'assistant', blocks: [{ type: 'text', text: '长轮次自动执行：同步 G1 指标并重跑测试' }] } },
                    ],
                  },
                },
              };
            }
            const nextNum = Number(String(cursor || 'm-0').split('-')[1] || 0) + 1;
            return {
              ok: true,
              result: {
                page: {
                  hasOlder: true,
                  window: { nextCursor: `m-${nextNum}` },
                  items: [{ itemId: `tool-${nextNum}`, body: { kind: 'tool' } }],
                },
              },
            };
          }
          if (sessionId === 'sess-lain-home') {
            return {
              ok: true,
              result: {
                page: {
                  latestTurn: { turn: { turnId: 'turn-lain', userItemId: 'u-lain-1' } },
                  hasOlder: false,
                  items: [
                    { itemId: 'u-lain-1', body: { kind: 'message', role: 'user', blocks: [{ type: 'text', text: '为什么我无法在orca里更新claudecode，显示failed' }] } },
                  ],
                },
              },
            };
          }
        }
        return { ok: true, result: {} };
      },
    },
  };

  let st = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-g',
    repos: [{ id: 'r-g', displayName: 'gemini20x' }],
    worktreesByRepo: { 'r-g': [{ id: 'wt-g', repoId: 'r-g', displayName: 'g1' }] },
    folderWorkspaces: [{ id: 'folder:folder-lain', displayName: 'lain' }],
    worktreeLineageById: {},
    unifiedTabsByWorktree: {
      'wt-g': [
        { id: 'tab-p', contentType: 'agent-session', entityId: 'sess-paginated', label: 'Follow AI_RUNBOOK.md (g1-multiline-research)' },
        { id: 'tab-m', contentType: 'agent-session', entityId: 'sess-massive', label: 'Autonomous G1 Run' },
      ],
      'folder:folder-lain': [
        { id: 'tab-lh', contentType: 'agent-session', entityId: 'sess-lain-home', label: 'Resume Colab G4/L4 GPU pool polling' },
      ],
    },
    tabsByWorktree: {},
    agentLaunchConfigByPaneKey: {
      'structured-agent-session-sess-lain-home:default': { launchConfig: { model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash' } },
    },
    agentStatusByPaneKey: new Map([
      ['structured-agent-session-sess-paginated:default', { state: 'working', worktreeId: 'wt-g', agentType: 'pi', model: 'magpie/remote-magpie/auto/minimax-m3.1-flash' }],
      ['structured-agent-session-sess-massive:default', { state: 'working', worktreeId: 'wt-g', agentType: 'pi', model: 'magpie/remote-magpie/auto/minimax-m3.1-flash' }],
    ]),
    acknowledgedAgentsByPaneKey: {},
    manuallyUnreadTurnsByPaneKey: {},
  };
  const fakeStore = { getState: () => st, subscribe: () => () => {} };

  const bridge = bridgeMod.createLiveOrcaBridge({
    window: dom.win,
    document: dom.doc,
    store: fakeStore,
    reasoningPollMs: 160,
  });

  try {
    await bridge.ready;
    await new Promise((r) => setTimeout(r, 80));

    // Paginated working session walked backwards via direction:'before' and resolved exact user prompt!
    const pagConv = bridge.getConversation('structured-agent-session-sess-paginated:default');
    assert.equal(pagConv.sessionName, 'Follow AI_RUNBOOK.md (g1-multiline-research)');
    assert.equal(pagConv.turnTaskSummary, '排查账号 0 元 offer 并重装 GONE');
    const beforeCallsPag = rpcCalls.filter((c) => c.method === 'agentSession.history' && c.params?.sessionId === 'sess-paginated' && c.params?.direction === 'before');
    assert.equal(beforeCallsPag.length, 2, `Expected exactly 2 backward pages for sess-paginated, got ${beforeCallsPag.length}`);
    assert.equal(beforeCallsPag[0].params.limit, 80);

    // Massive session stopped cleanly at max 3 backward pages and kept clean assistant fallback!
    const massConv = bridge.getConversation('structured-agent-session-sess-massive:default');
    assert.equal(massConv.sessionName, 'Autonomous G1 Run');
    assert.equal(massConv.turnTaskSummary, '长轮次自动执行：同步 G1 指标并重跑测试');
    const beforeCallsMass = rpcCalls.filter((c) => c.method === 'agentSession.history' && c.params?.sessionId === 'sess-massive' && c.params?.direction === 'before');
    assert.equal(beforeCallsMass.length, 3, `Expected backward walk capped at 3 pages, got ${beforeCallsMass.length}`);

    // Wait past 1 more poll interval -> ZERO repeat backward walks for the SAME turnId!
    await new Promise((r) => setTimeout(r, 190));
    const beforeCallsPagAfter = rpcCalls.filter((c) => c.method === 'agentSession.history' && c.params?.sessionId === 'sess-paginated' && c.params?.direction === 'before');
    assert.equal(beforeCallsPagAfter.length, 2, 'Cached turnId must NOT re-walk backward pages on subsequent polls');

    // Idle Resident Bot had 0 history calls before hover, and ensureTurnTask fetches ONCE cleanly!
    const lainCallsBefore = rpcCalls.filter((c) => c.method === 'agentSession.history' && c.params?.sessionId === 'sess-lain-home');
    assert.equal(lainCallsBefore.length, 0, 'Idle Resident Bot must make 0 background history calls before hover');
    assert.equal(bridge.ensureTurnTask('bot:lain'), true);
    await new Promise((r) => setTimeout(r, 60));
    const lainConv = bridge.getConversation('bot:lain');
    assert.equal(lainConv.sessionName, 'Resume Colab G4/L4 GPU pool polling');
    assert.equal(lainConv.turnTaskSummary, '为什么我无法在orca里更新claudecode，显示failed');
    assert.equal(bridge.ensureTurnTask('bot:lain'), false, 'Freshly cached Resident Bot turnTask must not re-fetch immediately');

    bridge.dispose();
    assert.equal(bridge.getBridgeStats().turnTaskCacheSize, 0, 'dispose() must clear turnTaskCacheBySid (0-leak)');
  } finally {
    bridge.dispose();
  }
});

// ============================================================================
// Test 11 (Stage 12 Stream B — Exact Bot Sidebar Matching, 2-Hop Worker -> Bot
// Pet -> Sidebar Bot Tether Chain, HiDPI MAX_DPR=1.5 & Adaptive 60fps/IME Pacing)
// ============================================================================
test('Stage 12.1 & 12.2: Exact 2-Bot sidebar matching (lain y=220 vs 小叽 y=347, 0 hijack) & 2-Hop Worker -> Bot Pet -> Sidebar Bot tether chain', () => {
  const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));
  const LAIN_ID = '11111111-1111-4111-8111-111111111111';
  const XIAOJI_ID = '22222222-2222-4222-8222-222222222222';

  const dom = createOccupancyDom({ width: 1600, height: 1000, dpr: 1.0 });
  const leftSidebar = dom.body.querySelector('[data-app-left-column]');
  const makeNode = (tag, rect) => {
    const el = dom.doc.createElement(tag);
    if (rect) el._rect = { ...rect };
    return el;
  };

  // Build exact real Orca v1.4.287 2-Bot sidebar DOM (lain at y=220, 小叽 at y=347)
  const botList = makeNode('div', { x: 0, y: 180, width: 260, height: 320 });
  botList.setAttribute('data-bot-sidebar-list', '1');

  const buildBotEntry = (id, name, yTop, chatId) => {
    const entry = makeNode('div', { x: 4, y: yTop, width: 252, height: 44 });
    entry.setAttribute('data-bot-sidebar-entry', `local/${id}`);
    const card = makeNode('div', { x: 8, y: yTop, width: 244, height: 40 });
    card.setAttribute('data-worktree-card-surface', 'true');
    const title = makeNode('span', { x: 16, y: yTop + 10, width: 120, height: 20 });
    title.setAttribute('data-worktree-title-inline-rename', '1');
    title.textContent = name;
    card.appendChild(title);
    entry.appendChild(card);
    if (chatId) {
      const chatRow = makeNode('div', { x: 16, y: yTop + 42, width: 228, height: 24 });
      chatRow.setAttribute('data-bot-sidebar-chat', chatId);
      entry.appendChild(chatRow);
    }
    return { entry, card };
  };

  const lainDom = buildBotEntry(LAIN_ID, 'lain', 220, 'chat-lain-1');
  const xiaojiDom = buildBotEntry(XIAOJI_ID, '小叽', 347, 'chat-xiaoji-1');
  botList.appendChild(lainDom.entry);
  botList.appendChild(xiaojiDom.entry);
  leftSidebar.appendChild(botList);

  // Stage 18C: Real worktree sidebar containing the Worker's OWN worktree card (y=520) & top tab
  const wtSidebar = makeNode('div', { x: 0, y: 480, width: 260, height: 420 });
  wtSidebar.setAttribute('data-worktree-sidebar', '1');
  const wtRepoX = makeNode('div', { x: 4, y: 520, width: 252, height: 44 });
  wtRepoX.setAttribute('data-worktree-id', 'wt-repo-x');
  const wtRepoXCard = makeNode('div', { x: 8, y: 520, width: 244, height: 40 });
  wtRepoXCard.setAttribute('data-worktree-card-surface', 'true');
  wtRepoX.appendChild(wtRepoXCard);
  wtSidebar.appendChild(wtRepoX);
  leftSidebar.appendChild(wtSidebar);

  const workerTab = makeNode('div', { x: 460, y: 4, width: 160, height: 30 });
  workerTab.setAttribute('data-testid', 'sortable-tab');
  workerTab.setAttribute('data-tab-id', 'tab-worker-xiaoji-1');
  dom.body.appendChild(workerTab);

  // --- 12.1: Exact findBotSidebarEntryCard & resolveHighlightAnchorsForConversation ---
  assert.equal(typeof bridgeMod.findBotSidebarEntryCard, 'function');
  assert.equal(bridgeMod.findBotSidebarEntryCard(botList, { botId: XIAOJI_ID }), xiaojiDom.card);
  assert.equal(bridgeMod.findBotSidebarEntryCard(botList, { botId: `bot:${XIAOJI_ID}` }), xiaojiDom.card);
  assert.equal(bridgeMod.findBotSidebarEntryCard(botList, { botId: `local/${LAIN_ID}` }), lainDom.card);
  assert.equal(bridgeMod.findBotSidebarEntryCard(botList, { sessionId: 'chat-xiaoji-1' }), xiaojiDom.card);
  assert.equal(bridgeMod.findBotSidebarEntryCard(botList, { botName: '小叽' }), xiaojiDom.card);
  assert.equal(bridgeMod.findBotSidebarEntryCard(botList, { botId: 'unknown-bot-404', botName: 'UnknownBot' }), null);

  const lainResAnchors = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: true, botId: LAIN_ID, botName: 'lain', sessionId: `bot:${LAIN_ID}`, affiliation: { ownerKind: 'bot-resident', ownerBotId: LAIN_ID, ownerName: 'lain' } },
    dom.doc,
    dom.win
  );
  assert.ok(lainResAnchors.sidebar && lainResAnchors.sidebar.top === 220, `Bot lain must resolve to y=220, got ${JSON.stringify(lainResAnchors.sidebar)}`);

  const xiaojiResAnchors = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: true, botId: XIAOJI_ID, botName: '小叽', sessionId: `bot:${XIAOJI_ID}`, affiliation: { ownerKind: 'bot-resident', ownerBotId: XIAOJI_ID, ownerName: '小叽' } },
    dom.doc,
    dom.win
  );
  assert.ok(xiaojiResAnchors.sidebar && xiaojiResAnchors.sidebar.top === 347, `Bot 小叽 must resolve to y=347, got ${JSON.stringify(xiaojiResAnchors.sidebar)}`);

  // Stage 18C Bug 2: Non-resident Bot-spawned Worker MUST resolve its OWN sidebar strictly to [data-worktree-sidebar] (y=520), NEVER to [data-bot-sidebar-entry]!
  const xiaojiWorkerAnchors = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: false, sessionId: 'worker-xiaoji-1', worktreeId: 'wt-repo-x', tabId: 'tab-worker-xiaoji-1', surfaceKind: 'structured', affiliation: { ownerKind: 'bot', ownerBotId: XIAOJI_ID, ownerName: '小叽' } },
    dom.doc,
    dom.win
  );
  assert.ok(xiaojiWorkerAnchors.sidebar && xiaojiWorkerAnchors.sidebar.top === 520, `小叽 worker must resolve its own sidebar to worktree wt-repo-x y=520 (NEVER Bot card y=347/220!), got ${JSON.stringify(xiaojiWorkerAnchors.sidebar)}`);
  assert.ok(xiaojiWorkerAnchors.tab && xiaojiWorkerAnchors.tab.left === 460, '小叽 worker must also resolve its own top tab');

  const unknownBotAnchors = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: false, sessionId: 'worker-ghost', affiliation: { ownerKind: 'bot', ownerBotId: 'ghost-999', ownerName: 'Ghost' } },
    dom.doc,
    dom.win
  );
  assert.equal(unknownBotAnchors.sidebar, null, 'Worker without worktree/session sidebar row must return sidebar: null (NEVER hijack Bot card)');

  // --- 12.2: Exact 2-Branch Worker Tether Topology (Branch 1: Worker -> Bot Pet -> Sidebar Bot Card + Branch 2: Worker -> Own Session) ---
  // Capture moveTo/quadraticCurveTo calls on the stage canvas BEFORE mountTestStage caches ctx!
  const drawnCurves = [];
  const origCreateEl = dom.doc.createElement.bind(dom.doc);
  dom.doc.createElement = (tag) => {
    const el = origCreateEl(tag);
    if (String(tag).toLowerCase() === 'canvas') {
      const origGetCtx = el.getContext.bind(el);
      let cachedCtx = null;
      el.getContext = (type) => {
        if (type !== '2d') return origGetCtx(type);
        if (!cachedCtx) {
          cachedCtx = origGetCtx('2d');
          if (cachedCtx) {
            let curMove = null;
            const origMoveTo = cachedCtx.moveTo.bind(cachedCtx);
            const origQuad = cachedCtx.quadraticCurveTo.bind(cachedCtx);
            cachedCtx.moveTo = (x, y) => { curMove = { x, y }; return origMoveTo(x, y); };
            cachedCtx.quadraticCurveTo = (cx, cy, ex, ey) => {
              if (curMove) drawnCurves.push({ fromX: curMove.x, fromY: curMove.y, toX: ex, toY: ey });
              return origQuad(cx, cy, ex, ey);
            };
          }
        }
        return cachedCtx;
      };
    }
    return el;
  };
  const { stage, host } = mountTestStage(dom, { comicBubblesMod: bubbleMod, bridgeMod, theme: 'obsidian-dark' });
  const ctrl = stage.controller;
  const composerFloor = stage.getTerrain().floors.find((f) => f.role === 'composer');

  const BOT_XIAOJI_KEY = `bot:${XIAOJI_ID}`;
  const BOT_LAIN_KEY = `bot:${LAIN_ID}`;
  stage.setSyntheticSessions([
    {
      sessionId: BOT_LAIN_KEY,
      agent: 'pi',
      species: 'pi',
      model: 'deepseek-r1',
      status: 'resting',
      isResident: true,
      botId: LAIN_ID,
      botName: 'lain',
      projectName: 'lain',
      ownerKind: 'bot-resident',
      ownerId: LAIN_ID,
      ownerBot: LAIN_ID,
      ownerName: 'lain',
    },
    {
      sessionId: BOT_XIAOJI_KEY,
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      status: 'working',
      isResident: true,
      botId: XIAOJI_ID,
      botName: '小叽',
      projectName: '小叽',
      ownerKind: 'bot-resident',
      ownerId: XIAOJI_ID,
      ownerBot: XIAOJI_ID,
      ownerName: '小叽',
    },
    {
      sessionId: 'worker-xiaoji-1',
      agent: 'codex',
      species: 'dragon',
      model: 'gpt-5.4',
      status: 'working',
      projectName: 'repo-x',
      worktreeId: 'wt-repo-x',
      tabId: 'tab-worker-xiaoji-1',
      ownerKind: 'bot',
      ownerId: BOT_XIAOJI_KEY,
      ownerBot: XIAOJI_ID,
      ownerName: '小叽',
      parentSessionId: BOT_XIAOJI_KEY,
      groupId: BOT_XIAOJI_KEY,
    },
  ], { skipSpawn: true, rebuildTerrain: false });

  ctrl.stagePetForVerification(BOT_LAIN_KEY, { x: 460, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'post_review_resting', route: null });
  ctrl.stagePetForVerification(BOT_XIAOJI_KEY, { x: 620, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });
  ctrl.stagePetForVerification('worker-xiaoji-1', { x: 920, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });

  // A) Hover 小叽's worker -> ALL 3 lines draw simultaneously:
  //    Branch 1 Hop 1: Worker(920) <-> Bot 小叽(620)
  //    Branch 1 Hop 2: Bot 小叽(620) -> 小叽 Bot Card(252, 367) (NEVER lain 240!)
  //    Branch 2 Direct: Worker(920) -> Worker's OWN worktree card(252, 540) (NEVER Bot Card 367!)
  drawnCurves.length = 0;
  stage.setHoverPet('worker-xiaoji-1');
  const mWorker = stage.getMetrics();
  assert.equal(mWorker.lastHoverHighlightAnchors.sidebar, true, '2-branch worker hover must highlight sidebar');
  assert.equal(mWorker.lastHoverHighlightAnchors.tab, true, '2-branch worker hover must highlight Worker own tab');
  assert.equal(mWorker.twoHopBotChain, true, '2-branch worker hover must preserve twoHopBotChain: true');
  assert.equal(mWorker.parentRelayChain, true, '2-branch worker hover must set parentRelayChain: true');
  assert.equal(mWorker.sidebarBeamOriginPetId, BOT_XIAOJI_KEY, 'Parent relay sidebar beam must originate from Owner Bot 小叽 pet');
  assert.equal(mWorker.workerDirectSessionAnchors.sidebar, true, 'Worker direct session branch must include own sidebar row');
  assert.equal(mWorker.workerDirectSessionAnchors.tab, true, 'Worker direct session branch must include own top tab');

  const xiaojiSidebarCenterY = 347 + 20; // 367
  const lainSidebarCenterY = 220 + 20; // 240
  const workerOwnSidebarCenterY = 520 + 20; // 540
  const hasHop1Tether = drawnCurves.some(
    (c) => (Math.abs(c.fromX - 620) < 6 && Math.abs(c.toX - 920) < 6) || (Math.abs(c.fromX - 920) < 6 && Math.abs(c.toX - 620) < 6)
  );
  const hasHop2BeamFromBot = drawnCurves.some(
    (c) => Math.abs(c.fromX - 620) < 6 && Math.abs(c.toX - 252) < 6 && Math.abs(c.toY - xiaojiSidebarCenterY) < 4
  );
  const hasDirectWorkerOwnSessionBeam = drawnCurves.some(
    (c) => Math.abs(c.fromX - 920) < 6 && Math.abs(c.toX - 252) < 6 && Math.abs(c.toY - workerOwnSidebarCenterY) < 4
  );
  const hasDirectWorkerToBotCardBeam = drawnCurves.some(
    (c) => Math.abs(c.fromX - 920) < 6 && Math.abs(c.toX - 252) < 6 && Math.abs(c.toY - xiaojiSidebarCenterY) < 4
  );
  const hitWrongBotLain = drawnCurves.some(
    (c) => Math.abs(c.toX - 252) < 6 && Math.abs(c.toY - lainSidebarCenterY) < 4
  );
  assert.equal(hasHop1Tether, true, `Expected Hop 1 silk tether between Worker(920) and Bot 小叽(620), curves=${JSON.stringify(drawnCurves)}`);
  assert.equal(hasHop2BeamFromBot, true, `Expected Hop 2 sidebar beam from Bot 小叽(620) to 小叽 card(252,367), curves=${JSON.stringify(drawnCurves)}`);
  assert.equal(hasDirectWorkerOwnSessionBeam, true, `Expected Branch 2 direct beam from Worker(920) to its OWN worktree card(252,540), curves=${JSON.stringify(drawnCurves)}`);
  assert.equal(hasDirectWorkerToBotCardBeam, false, 'Worker direct line must NEVER point directly to parent Bot card (y=367)');
  assert.equal(hitWrongBotLain, false, 'Must NEVER connect sidebar beam to wrong Bot lain(240)');

  // B) Hover Bot 小叽 directly -> direct sidebar beam from 小叽 pet + Hop 1 silk tether to its active worker!
  drawnCurves.length = 0;
  stage.setHoverPet(BOT_XIAOJI_KEY);
  const mBot = stage.getMetrics();
  assert.equal(mBot.twoHopBotChain, false);
  assert.equal(mBot.sidebarBeamOriginPetId, BOT_XIAOJI_KEY);
  assert.equal(mBot.lastHoverHighlightAnchors.sidebar, true);
  assert.ok(
    drawnCurves.some((c) => Math.abs(c.fromX - 620) < 6 && Math.abs(c.toX - 252) < 6 && Math.abs(c.toY - xiaojiSidebarCenterY) < 4),
    'Hovering Bot 小叽 directly must beam to 小叽 sidebar card (y=367)'
  );
  assert.ok(
    drawnCurves.some((c) => Math.abs(c.fromX - 620) < 6 && Math.abs(c.toX - 920) < 6),
    'Hovering Bot 小叽 directly must draw silk tether to its active worker'
  );

  // C) Fallback when Owner Bot Pet is NOT mounted -> worker connects directly to its OWN worktree/session card (NEVER Bot card / NEVER lain!)
  stage.setHoverPet(null);
  stage.setSyntheticSessions([
    {
      sessionId: 'worker-xiaoji-solo',
      agent: 'codex',
      species: 'dragon',
      model: 'gpt-5.4',
      status: 'working',
      projectName: 'repo-x',
      worktreeId: 'wt-repo-x',
      tabId: 'tab-worker-xiaoji-1',
      ownerKind: 'bot',
      ownerId: BOT_XIAOJI_KEY,
      ownerBot: XIAOJI_ID,
      ownerName: '小叽',
      parentSessionId: BOT_XIAOJI_KEY,
    },
  ], { skipSpawn: true, rebuildTerrain: false });
  ctrl.stagePetForVerification('worker-xiaoji-solo', { x: 920, y: composerFloor.y1, surfaceId: composerFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });
  drawnCurves.length = 0;
  stage.setHoverPet('worker-xiaoji-solo');
  const mFallback = stage.getMetrics();
  assert.equal(mFallback.twoHopBotChain, false);
  assert.equal(mFallback.sidebarBeamOriginPetId, 'worker-xiaoji-solo');
  assert.ok(
    drawnCurves.some((c) => Math.abs(c.fromX - 920) < 6 && Math.abs(c.toX - 252) < 6 && Math.abs(c.toY - workerOwnSidebarCenterY) < 4),
    'Unmounted-bot fallback must beam strictly to worker own worktree card (y=540)'
  );
  assert.equal(
    drawnCurves.some((c) => Math.abs(c.toX - 252) < 6 && (Math.abs(c.toY - xiaojiSidebarCenterY) < 4 || Math.abs(c.toY - lainSidebarCenterY) < 4)),
    false,
    'Worker must NEVER hijack any Bot sidebar card when parent Bot pet is unmounted'
  );

  stage.setHoverPet(null);
  stage.dispose();
  assert.equal(dom.win.listenerCount(), 0);
  assert.equal(dom.doc.listenerCount(), 0);
  host.remove();
});

test('Stage 12.3: HiDPI MAX_DPR<=1.5 (1.37x fractional & 2.0x->1.5x cap), Adaptive 60fps interactive burst, timer-paced walking & passive IME typing yield', () => {
  // 1) Fractional 1.37x DPR monitor renders natively at crisp 1.37x; 2.0x monitor caps at 1.5x
  assert.equal(stageMod.MAX_DPR, 1.5);
  const dom137 = createOccupancyDom({ width: 1600, height: 1000, dpr: 1.37 });
  const { stage: st137, host: host137 } = mountTestStage(dom137, { autoStart: false });
  assert.equal(st137.getMetrics().dpr, 1.37);
  assert.equal(st137.canvas.width, Math.round(1600 * 1.37));
  assert.equal(st137.canvas.height, Math.round(1000 * 1.37));
  st137.dispose();
  host137.remove();

  const dom20 = createOccupancyDom({ width: 1600, height: 1000, dpr: 2.0 });
  let fakeNow = 1000;
  dom20.win.performance = { now: () => fakeNow };
  const rafs = new Map();
  let rSeq = 1;
  dom20.win.requestAnimationFrame = (fn) => { const id = rSeq++; rafs.set(id, fn); return id; };
  dom20.win.cancelAnimationFrame = (id) => { rafs.delete(id); };
  const scheduledTimeouts = [];
  let tSeq = 1;
  dom20.win.setTimeout = (fn, ms) => {
    const id = tSeq++;
    scheduledTimeouts.push({ id, fn, ms, cleared: false });
    return id;
  };
  dom20.win.clearTimeout = (id) => {
    const rec = scheduledTimeouts.find((r) => r.id === id);
    if (rec) rec.cleared = true;
  };

  const { stage, host } = mountTestStage(dom20, { autoStart: true, perfMode: 'balanced' });
  assert.equal(stage.getMetrics().dpr, 1.5);
  assert.equal(stage.canvas.width, 2400);
  assert.equal(stage.canvas.height, 1500);

  const ctrl = stage.controller;
  const composerFloor = stage.getTerrain().floors.find((f) => f.role === 'composer');
  stage.setSyntheticSessions([
    {
      sessionId: 'pace-cat',
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      status: 'working',
      projectName: 'p',
    },
  ], { skipSpawn: true, rebuildTerrain: false });
  ctrl.stagePetForVerification('pace-cat', {
    x: 640,
    y: composerFloor.y1,
    vx: 30,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    stage: 'working',
    route: null,
  });

  // 2) Normal active walking (no hover/drag/airborne): interactiveBurstActive === false & schedules 30ms setTimeout (0 wasted VSync rAF!)
  assert.equal(stage.getMetrics().interactiveBurstActive, false);
  assert.equal(stage.getMetrics().typingYieldActive, false);
  scheduledTimeouts.length = 0;
  fakeNow += 34;
  for (const [, fn] of [...rafs.entries()]) {
    rafs.clear();
    fn(fakeNow);
  }
  assert.equal(rafs.size, 0, 'Non-interactive active walking must pace via setTimeout instead of 60Hz/120Hz rAF');
  assert.ok(scheduledTimeouts.some((t) => !t.cleared && t.ms === 30), `Expected 30ms active timer, got ${JSON.stringify(scheduledTimeouts.map((t) => t.ms))}`);

  // 3) Passive IME / Typing Yield: keydown/compositionupdate activates typingYieldActive & relaxes cadence to 50ms!
  dom20.doc.dispatchEvent('compositionstart', { type: 'compositionstart' });
  dom20.doc.dispatchEvent('compositionupdate', { type: 'compositionupdate' });
  assert.equal(stage.getMetrics().typingYieldActive, true, 'IME composition must activate typingYieldActive');
  // Wake the scheduled timer -> runs one tick -> reschedules at 50ms!
  const activeTimer = scheduledTimeouts.find((t) => !t.cleared && t.ms === 30);
  scheduledTimeouts.length = 0;
  activeTimer.fn();
  fakeNow += 52;
  for (const [, fn] of [...rafs.entries()]) {
    rafs.clear();
    fn(fakeNow);
  }
  assert.ok(scheduledTimeouts.some((t) => !t.cleared && t.ms === 50), `Expected 50ms IME typing yield timer, got ${JSON.stringify(scheduledTimeouts.map((t) => t.ms))}`);

  // 4) Interactive Burst (hover or drag) overrides typing yield & schedules immediate VSync rAF!
  stage.setHoverPet('pace-cat');
  assert.equal(stage.getMetrics().interactiveBurstActive, true, 'Hover must engage interactiveBurstActive (60fps)');
  assert.equal(stage.getMetrics().typingYieldActive, false, 'Interactive burst must take priority over typing yield');
  assert.ok(rafs.size > 0, 'Hover interactive burst must schedule immediate rAF');

  stage.setHoverPet(null);
  fakeNow += 700; // expire 600ms typing yield window
  assert.equal(stage.getMetrics().typingYieldActive, false);

  stage.beginDragPet('pace-cat', 640, composerFloor.y1 - 10);
  assert.equal(stage.getMetrics().interactiveBurstActive, true, 'Drag must engage interactiveBurstActive (60fps)');
  stage.cancelDragPet();

  // 5) Clean 0-listener dispose() cleans up keydown, compositionstart & compositionupdate too!
  stage.dispose();
  assert.equal(dom20.win.listenerCount(), 0);
  assert.equal(dom20.doc.listenerCount(), 0, 'dispose() must remove all passive IME/typing yield listeners from document');
  host.remove();
});

// ============================================================================
// Stage 13: Pi Hummingbird Graceful Flight — 60-Second Autonomous Soak
// (0 Teleports, 0 Dive-Bombs, 0 Working Floor-Dives, 0 Air/Ground Pose Mismatches,
//  Graceful Unstack Flare & Aerial Attention Hover)
// ============================================================================

test('Stage 13.1: 60-second autonomous Pi soak (working + roaming/resting + attention + unstack) — 0 teleports, 0 dive-bombs, 0 working dives, 0 air/ground pose mismatches', () => {
  const dom = createOccupancyDom({ width: 1600, height: 1000, dpr: 1.0 });
  const host = dom.doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  dom.body.appendChild(host);

  const airAllowed = new Set(behaviorMod.PI_AIR_ALLOWED_POSES);
  const groundForbidden = new Set(behaviorMod.PI_GROUND_FORBIDDEN_POSES);

  const renderedEvents = [];
  let activeStageRef = null;
  const spiedPiRig = {
    ...piRig,
    drawPiHummingbird(ctx, poseKey, tickIdx, ox, oy, scale, opts) {
      if (activeStageRef) {
        const snap = activeStageRef.controller.getAllPets();
        const piPets = snap.filter((p) => p.species === 'pi');
        for (const p of piPets) {
          renderedEvents.push({ sessionId: p.sessionId, surfaceKind: p.surfaceKind, dragging: Boolean(p.dragging), poseKey });
        }
      }
      return piRig.drawPiHummingbird(ctx, poseKey, tickIdx, ox, oy, scale, opts);
    },
  };

  const stage = stageMod.mountOrcaEcosystemStage({
    host,
    document: dom.doc,
    window: dom.win,
    autoStart: false,
    enableLiveBridge: false,
    seed: 13001,
    terrainPhysics: terrainMod,
    lifecycleMod,
    insignia: insigniaMod,
    behaviorDirectorMod: behaviorMod,
    comicBubblesMod: bubbleMod,
    dualRig,
    piRig: spiedPiRig,
    faithful32,
  });
  activeStageRef = stage;

  const terrain = stage.getTerrain();
  const composerFloor = terrain.floors.find((f) => f.role === 'composer');
  const leftWall = terrain.walls.find((w) => w.role === 'leftSidebar');
  const sidebarRightX = leftWall ? leftWall.x1 : 280;

  stage.setSyntheticSessions([
    {
      sessionId: 'pi-work-air',
      agent: 'pi',
      species: 'pi',
      model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
      status: 'working',
      projectName: 'gemini20x',
      activityDetail: { actionKind: 'writing', rawToolName: 'edit_file', actionTarget: 'src/app.js' },
      initialStagePatch: {
        stage: 'working',
        x: 780,
        y: 340,
        vx: 0,
        vy: 0,
        surfaceId: null,
        surfaceKind: 'air',
        surfaceOrientation: 'air',
        workCyclePhase: 'patrol',
        workCycleRemainingSec: 2.5,
      },
    },
    {
      sessionId: 'pi-roam-cycle',
      agent: 'pi',
      species: 'pi',
      model: 'deepseek-r1',
      status: 'roaming',
      isResident: true,
      botId: 'lain-soak-13',
      botName: 'lain',
      projectName: 'lain',
      initialStagePatch: {
        stage: 'post_review_roaming',
        x: 680,
        y: 420,
        vx: 25,
        vy: 0,
        surfaceId: null,
        surfaceKind: 'air',
        surfaceOrientation: 'air',
        modeRemainingSec: 5.0,
      },
    },
    {
      sessionId: 'whale-anchor',
      agent: 'dsh',
      species: 'whale',
      model: 'deepseek-r1',
      status: 'resting',
      isResident: true,
      botId: 'whale-anchor-13',
      botName: 'whale-anchor',
      projectName: 'anchor',
      initialStagePatch: {
        stage: 'post_review_resting',
        x: Math.round((composerFloor.x1 + composerFloor.x2) * 0.5),
        y: composerFloor.y1,
        vx: 0,
        vy: 0,
        surfaceId: composerFloor.id,
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        modeRemainingSec: 90,
      },
    },
    {
      sessionId: 'pi-stack-test',
      agent: 'pi',
      species: 'pi',
      model: 'deepseek-r1',
      status: 'working',
      projectName: 'stack-test',
      initialStagePatch: {
        stage: 'working',
        x: Math.round((composerFloor.x1 + composerFloor.x2) * 0.5),
        y: composerFloor.y1,
        vx: 0,
        vy: 0,
        surfaceId: composerFloor.id,
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        workCyclePhase: 'pause',
        workCycleRemainingSec: 60,
      },
    },
  ], { skipSpawn: true, rebuildTerrain: false });

  // 1) Verify Pi unstack flares smoothly into air instead of brick-dropping at 680 px/s^2!
  const stk = stage.stackPetsForTest('pi-stack-test', 'whale-anchor');
  assert.equal(stk.ok, true, 'Pi must stack cleanly onto Whale anchor');
  stage.stepSimulationForTest(0.1);
  assert.equal(stage.controller.getPet('pi-stack-test').surfaceKind, 'stack');

  const unstk = stage.controller.unstackPet('pi-stack-test', { mode: 'hop_off' });
  assert.equal(unstk.ok, true);
  const piAfterUnstack = stage.controller.getPet('pi-stack-test');
  assert.equal(piAfterUnstack.surfaceKind, 'air', 'Unstacked Pi must flare smoothly into mid-air');
  assert.equal(piAfterUnstack.inTossFall, false, 'Unstacked Pi must NOT enter 680 px/s^2 brick-drop toss fall');
  assert.equal(piAfterUnstack.inDrop, false, 'Unstacked Pi must NOT enter gravity drop');
  assert.equal(piAfterUnstack.pose, 'idle:hover');

  // 2) Verify airborne Pi entering ATTENTION flies smoothly to hover above composer rim (surfaceKind === 'air', zero floor teleport!)
  stage.controller.stagePetForVerification('pi-stack-test', {
    stage: 'working',
    x: 900,
    y: 360,
    vx: 0,
    vy: 0,
    surfaceId: null,
    surfaceKind: 'air',
    surfaceOrientation: 'air',
    route: null,
  });
  stage.controller.upsertSession({ sessionId: 'pi-stack-test', agent: 'pi', status: 'attention', attentionKind: 'question', projectKey: 'stack-test' });
  let attnPrevY = stage.controller.getPet('pi-stack-test').y;
  let attnMaxDy = 0;
  for (let i = 0; i < 150; i += 1) {
    stage.stepSimulationForTest(1 / 30);
    const pa = stage.controller.getPet('pi-stack-test');
    attnMaxDy = Math.max(attnMaxDy, Math.abs(pa.y - attnPrevY));
    attnPrevY = pa.y;
    assert.equal(pa.surfaceKind, 'air', `Airborne ATTENTION Pi must stay cleanly airborne (tick ${i})`);
    assert.ok(airAllowed.has(pa.pose), `Airborne ATTENTION Pi emitted non-air pose "${pa.pose}"`);
  }
  const attnFinal = stage.controller.getPet('pi-stack-test');
  assert.ok(attnMaxDy <= 12, `Airborne ATTENTION glide must have 0 teleports (maxDy=${attnMaxDy.toFixed(2)}px)`);
  assert.ok(
    Math.abs(attnFinal.y - (composerFloor.y1 - 56)) <= 24,
    `Airborne ATTENTION Pi should hover cleanly above composer rim (~${composerFloor.y1 - 56}), got y=${attnFinal.y.toFixed(1)}`
  );

  // 3) Full 60-second (1,800 ticks @ 30Hz) autonomous soak across working + roaming/resting Pi!
  const trackedIds = ['pi-work-air', 'pi-roam-cycle'];
  const prevYById = new Map();
  for (const id of trackedIds) prevYById.set(id, stage.controller.getPet(id).y);

  let maxFrameDy = 0;
  let maxDescentSpeed = 0;
  let workingFloorDives = 0;
  let airPoseViolations = 0;
  let groundPoseViolations = 0;
  let sidebarIntrusionFrames = 0;

  const dt = 1 / 30;
  for (let frame = 0; frame < 1800; frame += 1) {
    // Rotate working activities on pi-work-air every 15s (writing -> reading -> planning -> running)
    if (frame === 450) {
      stage.controller.upsertSession({ sessionId: 'pi-work-air', agent: 'pi', status: 'working', activityKind: 'reading', projectKey: 'gemini20x' });
    } else if (frame === 900) {
      stage.controller.upsertSession({ sessionId: 'pi-work-air', agent: 'pi', status: 'working', activityKind: 'planning', projectKey: 'gemini20x' });
    } else if (frame === 1350) {
      stage.controller.upsertSession({ sessionId: 'pi-work-air', agent: 'pi', status: 'working', activityKind: 'running', projectKey: 'gemini20x' });
    }

    stage.stepSimulationForTest(dt);
    const snap = stage.getSnapshot();

    for (const id of trackedIds) {
      const p = snap.pets.find((item) => item.sessionId === id);
      assert.ok(p, `Tracked pet ${id} missing at frame ${frame}`);
      const dy = Math.abs(p.y - prevYById.get(id));
      if (dy > maxFrameDy) maxFrameDy = dy;
      prevYById.set(id, p.y);

      if ((p.vy || 0) > maxDescentSpeed) maxDescentSpeed = p.vy || 0;
      if (id === 'pi-work-air' && p.surfaceKind === 'floor') {
        workingFloorDives += 1;
      }
      if (p.x < sidebarRightX + 24) {
        sidebarIntrusionFrames += 1;
      }

      const renderedPose = p.renderedPose || p.pose;
      if (p.surfaceKind === 'air') {
        if (!airAllowed.has(renderedPose)) airPoseViolations += 1;
      } else if (p.surfaceKind === 'floor' || p.surfaceKind === 'stack') {
        const allowedDangle = renderedPose === 'dangle' && (p.dragging || p.renderedBeatKind === 'edge_dangle');
        if (groundForbidden.has(renderedPose) && !allowedDangle) {
          groundPoseViolations += 1;
        }
      }
    }
  }

  assert.ok(maxFrameDy <= 12, `60s Pi soak must have 0 sudden Y teleports (maxFrameDy=${maxFrameDy.toFixed(2)}px)`);
  assert.ok(maxDescentSpeed <= 180, `60s Pi soak must have 0 supersonic dive-bombs (maxDescentSpeed=${maxDescentSpeed.toFixed(1)}px/s)`);
  assert.equal(workingFloorDives, 0, `Airborne working Pi must have 0 random floor-dives, got ${workingFloorDives}`);
  assert.equal(airPoseViolations, 0, `60s Pi soak must have 0 air pose violations, got ${airPoseViolations}`);
  assert.equal(groundPoseViolations, 0, `60s Pi soak must have 0 ground pose violations, got ${groundPoseViolations}`);
  assert.equal(sidebarIntrusionFrames, 0, `60s Pi soak must stay strictly out of left sidebar, got ${sidebarIntrusionFrames} frames`);

  // 4) Middle-pull cascade WITH restackTargetId still cascades Pi cleanly onto lower Whale!
  stage.controller.stagePetForVerification('whale-anchor', {
    stage: 'post_review_resting',
    x: Math.round((composerFloor.x1 + composerFloor.x2) * 0.5),
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    modeRemainingSec: 60,
    route: null,
  });
  stage.controller.stagePetForVerification('pi-stack-test', {
    stage: 'post_review_resting',
    x: stage.controller.getPet('whale-anchor').x,
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    route: null,
  });
  stage.controller.upsertSession({ sessionId: 'mid-cat', agent: 'antigravity', status: 'resting', projectKey: 'stack-test' });
  stage.controller.stagePetForVerification('mid-cat', {
    stage: 'post_review_resting',
    x: stage.controller.getPet('whale-anchor').x + 70,
    y: composerFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: composerFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    route: null,
  });
  assert.equal(stage.stackPetsForTest('mid-cat', 'whale-anchor').ok, true);
  assert.equal(stage.stackPetsForTest('pi-stack-test', 'mid-cat').ok, true);
  // Pulling mid-cat out from under pi-stack-test must still smoothly cascade pi-stack-test down onto whale-anchor!
  stage.beginDragPet('mid-cat', stage.controller.getPet('mid-cat').x, stage.controller.getPet('mid-cat').y);
  for (let i = 0; i < 45; i += 1) stage.stepSimulationForTest(1 / 30);
  assert.deepEqual(stage.controller.getStackChain('whale-anchor'), ['whale-anchor', 'pi-stack-test']);
  stage.cancelDragPet();

  stage.dispose();
  assert.equal(dom.win.listenerCount(), 0);
  assert.equal(dom.doc.listenerCount(), 0);
  host.remove();
});
