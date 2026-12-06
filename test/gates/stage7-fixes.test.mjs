// Gate 7 (Stage 7 Stream C): Live Thinking/Reasoning Feed + Resident Bot Permanent Big Crystal & Satellite Mini Crystals
// + Pi POST_REVIEW_RESTING Crisp Landing (Never Stuck in idle:hover) + R13 P2-1/P2-2/P2-3 Polish + Vendor SHA-256 Iron Law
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
const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));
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
    haloPixels: [],
    fillRectCalls: [],
    inHaloPass: false,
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
      },
      dispatchEvent(evOrType, evObj) {
        const type = typeof evOrType === 'string' ? evOrType : evOrType?.type;
        const ev = typeof evOrType === 'string' ? (evObj || { type }) : evOrType;
        for (const fn of [...(m.get(type) || [])]) fn(ev);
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
            if (isMainStageCanvas && tracker.inHaloPass) {
              for (let px = bx0; px < bx1; px += 1) {
                tracker.haloPixels.push({ x: px, y: py, color: fillStyle });
              }
            }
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
  };

  return { doc, win, body, composer, tracker, makeEl };
}

function createFakeStore(initialState) {
  let state = initialState;
  const listeners = new Set();
  return {
    getState() { return state; },
    setState(next) {
      const prev = state;
      state = typeof next === 'function' ? next(prev) : next;
      for (const fn of [...listeners]) fn(state, prev);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('Stage 7.1A: extractLatestTurnReasoningFromHistoryPage + sync DOM supplement filter boilerplate, ignore stale pre-user thoughts & redact secrets', () => {
  assert.equal(typeof bridgeMod.extractLatestTurnReasoningFromHistoryPage, 'function');

  // 1. Multi-turn page: ignores pre-user reasoning, picks newest current-turn reasoning, redacts secrets
  const page = {
    items: [
      {
        itemId: 'item-old-r',
        observedAt: 1000,
        body: { kind: 'message', role: 'reasoning', blocks: [{ type: 'text', text: 'Stale thought from turn 1' }] },
      },
      {
        itemId: 'item-u2',
        observedAt: 2000,
        body: { kind: 'message', role: 'user', blocks: [{ type: 'text', text: 'Fix Pi perch bug' }] },
      },
      {
        itemId: 'item-r2a',
        observedAt: 2100,
        body: { kind: 'message', role: 'reasoning', blocks: [{ type: 'text', text: 'Checking lifecycle FSM first' }] },
      },
      {
        itemId: 'item-r2b',
        observedAt: 2450,
        body: {
          kind: 'message',
          role: 'reasoning',
          blocks: [
            { type: 'text', text: 'Tracing planPiPerchRoute with API_KEY=supersecret999' },
            { type: 'text', text: 'and token sk-proj-abcd1234567890efgh' },
          ],
        },
      },
    ],
  };
  const extracted = bridgeMod.extractLatestTurnReasoningFromHistoryPage(page);
  assert.ok(extracted, 'Must extract latest current-turn reasoning');
  assert.equal(extracted.itemId, 'item-r2b');
  assert.equal(extracted.observedAt, 2450);
  assert.ok(extracted.text.includes('Tracing planPiPerchRoute'), `Unexpected text: ${extracted.text}`);
  assert.ok(!extracted.text.includes('supersecret999'), 'Must redact API_KEY secret');
  assert.ok(!extracted.text.includes('sk-proj-abcd1234567890efgh'), 'Must redact sk-proj secret');
  assert.ok(extracted.text.includes('***'), 'Must substitute *** redaction marker');

  // 2. Stale pre-user reasoning MUST be ignored when current turn has no reasoning items
  const stalePage = {
    items: [
      {
        itemId: 'item-r1',
        observedAt: 1000,
        body: { kind: 'message', role: 'reasoning', blocks: [{ type: 'text', text: 'Old turn thought' }] },
      },
      {
        itemId: 'item-u2',
        observedAt: 2000,
        body: { kind: 'message', role: 'user', blocks: [{ type: 'text', text: 'New prompt' }] },
      },
      {
        itemId: 'item-a2',
        observedAt: 2100,
        body: { kind: 'message', role: 'assistant', blocks: [{ type: 'text', text: 'Working...' }] },
      },
    ],
  };
  assert.equal(
    bridgeMod.extractLatestTurnReasoningFromHistoryPage(stalePage),
    null,
    'Must NEVER leak reasoning from prior turns before latest message:user'
  );

  // 3. Sync DOM supplement filters generic boilerplate and preserves meaningful activity text
  const { makeEl } = createOccupancyDom();
  const makeActivityDom = (text) => {
    const root = makeEl('div');
    const act = makeEl('div');
    act.setAttribute('data-native-chat-turn-activity', 'true');
    const sp = makeEl('span');
    sp.textContent = text;
    act.appendChild(sp);
    root.appendChild(act);
    return root;
  };

  for (const boilerplate of ['Thinking', 'Thinking…', 'Working...', 'Stopping…', '思考中…', '处理中…']) {
    const d = bridgeMod.extractLiveActivityDetail({ state: 'working' }, null, makeActivityDom(boilerplate));
    assert.equal(d.thinkingText, '', `Boilerplate "${boilerplate}" must be filtered out`);
  }

  const domRich = bridgeMod.extractLiveActivityDetail(
    { state: 'working', toolName: 'read_file', toolInput: 'src/runtime/orca-lifecycle-fsm.js' },
    null,
    makeActivityDom('Checking Pi floor perch transitions')
  );
  assert.equal(domRich.actionKind, 'reading');
  assert.equal(domRich.thinkingText, 'Checking Pi floor perch transitions');

  // RPC reasoningRecord overrides DOM text
  const rpcPreferred = bridgeMod.extractLiveActivityDetail(
    { state: 'working', toolName: 'edit_file', toolInput: 'src/a.js' },
    null,
    makeActivityDom('DOM fallback text'),
    { reasoningRecord: { text: 'Real model chain-of-thought snippet', observedAt: 9999 } }
  );
  assert.equal(rpcPreferred.thinkingText, 'Real model chain-of-thought snippet');
  assert.equal(rpcPreferred.thinkingObservedAt, 9999);

  // Non-working branches strictly return empty thinkingText
  assert.equal(bridgeMod.extractLiveActivityDetail(null).thinkingText, '');
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'done', lastAssistantMessage: 'Done' }).thinkingText, '');
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'blocked', interactivePrompt: '{"question":"Proceed?"}' }).thinkingText, '');
});

test('Stage 7.1B: createLiveOrcaBridge throttled reasoning poller (0 IPC when idle/blurred/disposed, clears stale thoughts) & permanent Resident Bot Home/Primary Chat model', async () => {
  const { doc, win } = createOccupancyDom();
  const rpcCalls = [];
  const historyPayloads = new Map([
    [
      'sess-user-1',
      {
        items: [
          { itemId: 'u1', observedAt: 100, body: { kind: 'message', role: 'user', blocks: [{ type: 'text', text: 'audit' }] } },
          { itemId: 'r1', observedAt: 200, body: { kind: 'message', role: 'reasoning', blocks: [{ type: 'text', text: 'Inspecting satellite crystal arc math' }] } },
        ],
      },
    ],
    [
      'sess-bot-run',
      {
        items: [
          { itemId: 'bu1', observedAt: 300, body: { kind: 'message', role: 'user', blocks: [{ type: 'text', text: 'bot task' }] } },
          { itemId: 'br1', observedAt: 400, body: { kind: 'message', role: 'reasoning', blocks: [{ type: 'text', text: 'Coordinating worker PR checks' }] } },
        ],
      },
    ],
  ]);

  win.api = {
    runtime: {
      async call(req) {
        rpcCalls.push(req);
        if (req.method === 'bots.list') {
          return {
            ok: true,
            result: {
              bots: [
                {
                  id: 'alpha',
                  name: 'Alpha Bot',
                  agent: 'claude',
                  folderWorkspaceId: 'folder-alpha',
                  chatSessionId: 'sess-bot-home',
                  avatarColor: '#F59E0B',
                },
              ],
            },
          };
        }
        if (req.method === 'agentSession.status') {
          const sid = req.params?.sessionId;
          if (sid === 'sess-bot-home') {
            return { ok: true, result: { status: { model: 'claude-opus-4-6' } } };
          }
          if (sid === 'sess-bot-run') {
            return { ok: true, result: { status: { model: 'gpt-5.2-codex' } } };
          }
          return { ok: true, result: { status: { model: 'gemini-3.1-pro' } } };
        }
        if (req.method === 'agentSession.history') {
          const sid = req.params?.sessionId;
          return { ok: true, result: { page: historyPayloads.get(sid) || { items: [] } } };
        }
        return { ok: true, result: {} };
      },
    },
  };

  const store = createFakeStore({
    activeWorktreeId: 'wt-1',
    folderWorkspaces: [{ id: 'folder:folder-alpha', name: 'Alpha Bot' }],
    worktreesByRepo: { r1: [{ id: 'wt-1', name: 'main', path: 'C:/orca' }] },
    repos: [{ id: 'r1', name: 'orca' }],
    unifiedTabsByWorktree: {
      'wt-1': [{ id: 'tab-u1', contentType: 'agent-session', entityId: 'sess-user-1', agentSessionAgent: 'antigravity', title: 'User Task' }],
      'folder:folder-alpha': [
        { id: 'tab-bhome', contentType: 'agent-session', entityId: 'sess-bot-home', agentSessionAgent: 'claude', title: 'Home Chat' },
      ],
    },
    agentLaunchConfigByPaneKey: {
      'structured-agent-session-sess-bot-home:default': { launchConfig: { model: 'claude-opus-4-6' } },
    },
    agentStatusByPaneKey: {},
    acknowledgedAgentsByPaneKey: {},
    manuallyUnreadTurnsByPaneKey: {},
  });

  let latestConvs = [];
  const bridge = bridgeMod.createLiveOrcaBridge({
    window: win,
    document: doc,
    store,
    reasoningPollMs: 60,
    onChange(convs) {
      latestConvs = convs;
    },
  });

  try {
    await bridge.ready;
    await sleep(30);

  // 1. IDLE state: 0 agentSession.history calls, AND Resident Bot ALREADY has its permanent Home Chat model!
  const histCallsIdle = rpcCalls.filter((c) => c.method === 'agentSession.history');
  assert.equal(histCallsIdle.length, 0, 'Must make 0 agentSession.history IPC calls when all sessions are idle');
  const botIdle = latestConvs.find((c) => c.isResident && c.botId === 'alpha');
  assert.ok(botIdle, 'Resident Bot alpha must exist when idle');
  assert.equal(botIdle.model, 'claude-opus-4-6', 'Idle Resident Bot must expose its permanent Home/Primary Chat model');
  assert.equal(botIdle.activeBotSessions.length, 0);

  // 2. WORKING state (both regular structured session AND Resident Bot active direct chat)
  store.setState((prev) => ({
    ...prev,
    unifiedTabsByWorktree: {
      ...prev.unifiedTabsByWorktree,
      'folder:folder-alpha': [
        ...prev.unifiedTabsByWorktree['folder:folder-alpha'],
        { id: 'tab-brun', contentType: 'agent-session', entityId: 'sess-bot-run', agentSessionAgent: 'codex', title: 'Worker Run' },
      ],
    },
    agentStatusByPaneKey: {
      'structured-agent-session-sess-user-1:default': { state: 'working', worktreeId: 'wt-1', agentType: 'antigravity', model: 'gemini-3.1-pro', toolName: 'read_file', toolInput: 'src/a.js' },
      'structured-agent-session-sess-bot-run:default': { state: 'working', worktreeId: 'folder:folder-alpha', agentType: 'codex', model: 'gpt-5.2-codex', toolName: 'run_command', toolInput: 'npm test' },
    },
  }));

  await sleep(75);
  const histCallsWorking = rpcCalls.filter((c) => c.method === 'agentSession.history');
  assert.ok(histCallsWorking.length >= 2, `Expected agentSession.history calls for working sessions, got ${histCallsWorking.length}`);
  assert.ok(
    histCallsWorking.every((c) => c.params?.direction === 'tail' && c.params?.limit === 14),
    'All history RPCs must use { direction: "tail", limit: 14 }'
  );

  const userWorking = latestConvs.find((c) => c.sessionId === 'sess-user-1');
  const botWorking = latestConvs.find((c) => c.isResident && c.botId === 'alpha');
  assert.equal(userWorking?.activityDetail?.thinkingText, 'Inspecting satellite crystal arc math');
  assert.equal(botWorking?.activityDetail?.thinkingText, 'Coordinating worker PR checks');
  // Resident Bot permanent big crystal STILL retains Home Chat model ('claude-opus-4-6'), while satellite carries 'gpt-5.2-codex'!
  assert.equal(botWorking?.model, 'claude-opus-4-6', 'Resident Bot big crystal model must stay anchored to Home Chat model');
  assert.equal(botWorking?.activeBotSessions?.length, 1);
  assert.equal(botWorking?.activeBotSessions?.[0]?.model, 'gpt-5.2-codex');

  // 3. WINDOW BLUR pauses reasoning polling (0 new history calls!)
  win.dispatchEvent('blur');
  await sleep(25);
  const countAtBlur = rpcCalls.filter((c) => c.method === 'agentSession.history').length;
  await sleep(140);
  const countAfterBlur = rpcCalls.filter((c) => c.method === 'agentSession.history').length;
  assert.equal(countAfterBlur, countAtBlur, 'Must make 0 agentSession.history calls while window is blurred');

  // 4. Re-focus & TURN END clears stale thinkingText immediately + stops polling
  win.dispatchEvent('focus');
  store.setState((prev) => ({
    ...prev,
    agentStatusByPaneKey: {
      'structured-agent-session-sess-user-1:default': { state: 'done', worktreeId: 'wt-1', agentType: 'antigravity', model: 'gemini-3.1-pro', turnCompletedAt: 5000, lastAssistantMessage: 'All green' },
      'structured-agent-session-sess-bot-run:default': { state: 'done', worktreeId: 'folder:folder-alpha', agentType: 'codex', model: 'gpt-5.2-codex', turnCompletedAt: 5001, lastAssistantMessage: 'Bot done' },
    },
  }));
  await sleep(30);
  const userDone = latestConvs.find((c) => c.sessionId === 'sess-user-1');
  assert.equal(userDone?.activityDetail?.thinkingText, '', 'Completed session must clear stale thinkingText immediately');
  const countAtDone = rpcCalls.filter((c) => c.method === 'agentSession.history').length;
  await sleep(140);
  assert.equal(
    rpcCalls.filter((c) => c.method === 'agentSession.history').length,
    countAtDone,
    'Must stop polling agentSession.history once sessions leave working'
  );

    // 5. Dispose leaves zero active timers/IPC
    bridge.dispose();
    const countAtDispose = rpcCalls.length;
    await sleep(100);
    assert.equal(rpcCalls.length, countAtDispose, 'Must make 0 IPC calls after dispose()');
  } finally {
    bridge.dispose();
  }
});

test('Stage 7.2 & 7.3: Resident Bot permanent big crystal (scale=1.5) even when idle + satellite mini crystals beside (spring.x, spring.y) with 0 overlap & 0 dirty ghosts + thinkingText wired to director & bubbles + runningInspect/runningSync labels', () => {
  const { doc, win, body, tracker } = createOccupancyDom({ width: 1600, height: 1000 });
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const bigCrystalCalls = [];
  const miniCrystalCalls = [];
  const insigniaSpy = {
    ...insigniaMod,
    drawModelCrystal(ctx, fam, x, y, opts) {
      bigCrystalCalls.push({ familyId: fam?.id, x, y, scale: opts?.scale, mood: opts?.mood });
      return insigniaMod.drawModelCrystal(ctx, fam, x, y, opts);
    },
    drawMiniSessionCrystals(ctx, cx, cy, sessions, timeSec, theme, opts) {
      const drawn = insigniaMod.drawMiniSessionCrystals(ctx, cx, cy, sessions, timeSec, theme, opts) || [];
      miniCrystalCalls.push({ cx, cy, count: sessions?.length || 0, opts: { ...(opts || {}) }, drawn });
      return drawn;
    },
  };

  const directorCalls = [];
  const wrappedBehaviorMod = {
    ...behaviorMod,
    createBehaviorDirector(o) {
      const real = behaviorMod.createBehaviorDirector(o);
      return {
        ...real,
        resolveBehavior(pet, actPayload, worldCtx, dt) {
          directorCalls.push({ sessionId: pet?.sessionId, thinkingText: actPayload?.thinkingText || '', activityKind: actPayload?.activityKind });
          return real.resolveBehavior(pet, actPayload, worldCtx, dt);
        },
      };
    },
  };

  const bubbleStepPayloads = [];
  const wrappedBubbleMod = {
    ...bubbleMod,
    createComicBubbleManager(o) {
      const real = bubbleMod.createComicBubbleManager(o);
      return {
        ...real,
        step(pets, worldCtx, dt) {
          for (const p of pets || []) {
            bubbleStepPayloads.push({
              sessionId: p.sessionId,
              thinkingText: p.thinkingText || '',
              activityThinkingText: p.activity?.thinkingText || '',
            });
          }
          return real.step(pets, worldCtx, dt);
        },
      };
    },
  };

  const stage = stageMod.mountOrcaEcosystemStage({
    host,
    document: doc,
    window: win,
    autoStart: false,
    enableLiveBridge: false,
    theme: 'obsidian-dark',
    seed: 202607,
    terrainPhysics: terrainMod,
    lifecycleMod,
    insignia: insigniaSpy,
    behaviorDirectorMod: wrappedBehaviorMod,
    comicBubblesMod: wrappedBubbleMod,
    dualRig,
    piRig,
    faithful32,
  });

  // Part A: IDLE Resident Bot (0 active chats) MUST STILL render its permanent BIG crystal (scale=1.5)
  stage.setSyntheticSessions([
    {
      sessionId: 'bot:alpha',
      agent: 'claude',
      species: 'clawd',
      model: 'claude-opus-4-6',
      isResident: true,
      botId: 'alpha',
      botName: 'Alpha Bot',
      projectColor: '#F59E0B',
      activeBotSessions: [],
      status: 'roaming',
      initialStagePatch: {
        stage: 'post_review_roaming',
        x: 680,
        y: 852,
        vx: 0,
        vy: 0,
        facing: 'right',
        surfaceId: 'floor:composer-0',
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        route: null,
      },
    },
  ], { skipSpawn: false, rebuildTerrain: false });

  bigCrystalCalls.length = 0;
  miniCrystalCalls.length = 0;
  stage.stepSimulationForTest(1 / 30);

  assert.ok(bigCrystalCalls.length >= 1, 'Idle Resident Bot MUST render its permanent BIG crystal');
  const idleBig = bigCrystalCalls[bigCrystalCalls.length - 1];
  assert.equal(idleBig.familyId, 'claude');
  assert.equal(idleBig.scale, 1.5, `Permanent BIG crystal must use CRYSTAL_SCALE=1.5, got ${idleBig.scale}`);
  assert.equal(miniCrystalCalls.length, 0, 'Idle Resident Bot with 0 active chats must draw 0 satellite mini crystals');

  // Part B: 1..4 active sessions -> permanent BIG crystal (scale=1.5) + satellite mini crystals right beside (spring.x, spring.y)
  const sampleSessions = [
    { sessionId: 's1', model: 'gemini-3.1-pro', agent: 'antigravity' },
    { sessionId: 's2', model: 'gpt-5.2-codex', agent: 'codex' },
    { sessionId: 's3', model: 'deepseek-r1', agent: 'dsh' },
    { sessionId: 's4', model: 'qwen-3-coder', agent: 'pi' },
  ];

  for (let count = 1; count <= 4; count += 1) {
    stage.setSyntheticSessions([
      {
        sessionId: 'bot:alpha',
        agent: 'claude',
        species: 'clawd',
        model: 'claude-opus-4-6',
        isResident: true,
        botId: 'alpha',
        botName: 'Alpha Bot',
        projectColor: '#F59E0B',
        activeBotSessions: sampleSessions.slice(0, count),
        status: 'working',
        activityKind: 'thinking',
        activityDetail: {
          actionKind: 'thinking',
          actionLabelCn: '深度思考',
          actionTarget: '',
          thinkingText: '正在校验双晶石布局与零重叠距离',
        },
        initialStagePatch: {
          stage: 'working',
          x: 680 + count * 12,
          y: 852,
          vx: 0,
          vy: 0,
          facing: 'right',
          surfaceId: 'floor:composer-0',
          surfaceKind: 'floor',
          surfaceOrientation: 'floor',
          route: null,
        },
      },
    ], { skipSpawn: false, rebuildTerrain: false });

    bigCrystalCalls.length = 0;
    miniCrystalCalls.length = 0;
    stage.stepSimulationForTest(1 / 30);

    const mainCall = bigCrystalCalls.find((c) => c.scale === 1.5);
    assert.ok(mainCall, `Resident Bot with ${count} active chats must still draw permanent BIG crystal at scale=1.5`);
    assert.equal(miniCrystalCalls.length, 1, `Expected 1 drawMiniSessionCrystals call for count=${count}`);

    const mc = miniCrystalCalls[0];
    assert.equal(mc.opts.aroundMainCrystal, true, 'Stage must pass aroundMainCrystal: true');
    assert.ok(Math.abs(mc.cx - mainCall.x) < 1e-6 && Math.abs(mc.cy - mainCall.y) < 1e-6, 'Satellites must anchor to (spring.x, spring.y)');
    assert.equal(mc.drawn.length, count, `Must draw ${count} satellite mini crystals`);

    // Verify 0 overlap with big crystal (>= 19px), 0 overlap pairwise (>= 16px), and cleanly away from pet center!
    for (let i = 0; i < mc.drawn.length; i += 1) {
      const dBig = Math.hypot(mc.drawn[i].x - mainCall.x, mc.drawn[i].y - mainCall.y);
      assert.ok(dBig >= 19, `Satellite ${i} (count=${count}) too close to main crystal: ${dBig.toFixed(1)}px`);
      const dBody = Math.hypot(mc.drawn[i].x - mc.opts.petCenterX, mc.drawn[i].y - mc.opts.petCenterY);
      assert.ok(dBody >= 36, `Satellite ${i} (count=${count}) overlaps sprite body center: ${dBody.toFixed(1)}px`);
      for (let j = i + 1; j < mc.drawn.length; j += 1) {
        const dPair = Math.hypot(mc.drawn[i].x - mc.drawn[j].x, mc.drawn[i].y - mc.drawn[j].y);
        assert.ok(dPair >= 16, `Satellites ${i}&${j} (count=${count}) overlap: ${dPair.toFixed(1)}px`);
      }
    }
  }

  // Step 20 moving frames with 4 satellites to prove ZERO dirty-rect ghosts!
  tracker.dirtyFramesChecked = 0;
  tracker.maxGhostPixels = 0;
  for (let f = 0; f < 20; f += 1) {
    stage.controller.stagePetForVerification('bot:alpha', {
      x: 720 + f * 7,
      y: 852,
      vx: 42,
      vy: 0,
      facing: 'right',
    });
    stage.stepSimulationForTest(1 / 30);
  }
  assert.ok(tracker.dirtyFramesChecked >= 5, `Expected dirty-rect frames checked, got ${tracker.dirtyFramesChecked}`);
  assert.equal(
    tracker.maxGhostPixels,
    0,
    `Big crystal + 4 satellite crystals must leave 0 dirty-rect ghost pixels, got ${tracker.maxGhostPixels} (${JSON.stringify(tracker.firstGhostSample)})`
  );

  // Part C: Verify thinkingText reached BOTH behaviorDirector AND bubbleManager!
  const sawDirThinking = directorCalls.some(
    (c) => c.sessionId === 'bot:alpha' && c.thinkingText === '正在校验双晶石布局与零重叠距离'
  );
  const sawBubbleThinking = bubbleStepPayloads.some(
    (p) =>
      p.sessionId === 'bot:alpha' &&
      p.thinkingText === '正在校验双晶石布局与零重叠距离' &&
      p.activityThinkingText === '正在校验双晶石布局与零重叠距离'
  );
  assert.ok(sawDirThinking, 'Stage must wire live thinkingText into behaviorDirector.resolveBehavior');
  assert.ok(sawBubbleThinking, 'Stage must wire live thinkingText into bubbleManager (pet + pet.activity)');

  // Part D: Verify runningInspect ('运行检查') and runningSync ('同步构建') tooltip labels!
  const collectText = (n) => (n.textContent || '') + (n.children || []).map(collectText).join(' ');
  stage.setSyntheticSessions([
    {
      sessionId: 'inspect-pet',
      agent: 'codex',
      species: 'dragon',
      model: 'gpt-5.2-codex',
      status: 'working',
      activityKind: 'runningInspect',
      phaseInfo: { phase: 'working', subPhase: 'runningInspect' },
      activityDetail: { actionKind: 'runningInspect', actionLabelCn: '运行检查', actionTarget: 'node --test' },
      initialStagePatch: { stage: 'working', x: 600, y: 976, vx: 0, vy: 0, route: null },
    },
    {
      sessionId: 'sync-pet',
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      status: 'working',
      activityKind: 'runningSync',
      phaseInfo: { phase: 'working', subPhase: 'runningSync' },
      activityDetail: { actionKind: 'runningSync', actionLabelCn: '同步构建', actionTarget: 'npm run build' },
      initialStagePatch: { stage: 'working', x: 760, y: 852, vx: 0, vy: 0, route: null },
    },
  ], { skipSpawn: false, rebuildTerrain: false });

  stage.setHoverPet('inspect-pet');
  assert.ok(collectText(stage.tooltipEl).includes('运行检查'), 'Tooltip must display 运行检查 for runningInspect');
  stage.setHoverPet('sync-pet');
  assert.ok(collectText(stage.tooltipEl).includes('同步构建'), 'Tooltip must display 同步构建 for runningSync');

  stage.dispose();
  host.remove();
});

test('Stage 7.4 (updated Stage 13): Pi Hummingbird POST_REVIEW_RESTING snaps within 12px, glides gently <= 180px/s with 0 teleports, and enforces strict air vs ground poses', () => {
  const { doc, win, body } = createOccupancyDom({ width: 1600, height: 1000 });
  const terrain = terrainMod.extractOrcaTerrain(doc, { width: 1600, height: 1000 });
  const ALLOWED_GROUND_REST_POSES = new Set(['loaf', 'sleep', 'groom', 'idle:breath']);
  const AIR_ALLOWED_SET = new Set(behaviorMod.PI_AIR_ALLOWED_POSES);

  // Case A: Pi within 12px of floor settles IMMEDIATELY into perched rest pose (0 hover ticks!)
  const fsmSnap = lifecycleMod.createEcosystemController({ terrain, seed: 7001 });
  fsmSnap.upsertSession({ sessionId: 'pi-near', agent: 'pi', status: 'roaming', projectKey: 'p1' });
  fsmSnap.stagePetForVerification('pi-near', {
    stage: 'post_review_roaming',
    x: 640,
    y: 846, // 6px above composer floor y=852!
    vx: 0,
    vy: 0,
    surfaceId: null,
    surfaceKind: 'air',
    surfaceOrientation: 'air',
    modeRemainingSec: 0.01,
    route: null,
  });
  fsmSnap.step(0.015);
  const snapped = fsmSnap.getPet('pi-near');
  assert.equal(snapped.stage, 'post_review_resting');
  assert.equal(snapped.routeLength, 0, 'Pi within 12px of floor must snap onto floor immediately with 0 hover route');
  assert.equal(snapped.surfaceKind, 'floor');
  assert.equal(snapped.surfaceOrientation, 'floor');
  assert.ok(snapped.surfaceId && snapped.surfaceId.startsWith('floor:'), `Must bind valid floor surfaceId, got ${snapped.surfaceId}`);
  assert.equal(snapped.y, 852);
  assert.ok(ALLOWED_GROUND_REST_POSES.has(snapped.pose), `Immediate snapped Pi must use loaf/sleep/groom/idle:breath, got ${snapped.pose}`);
  assert.notEqual(snapped.pose, 'idle:hover');
  fsmSnap.dispose();

  // Case B: Mid-air Pi entering POST_REVIEW_RESTING across 12 seeds either hover-rests softly in air OR glides gently down (<= 180 px/s, maxFrameDy <= 12px, 0 teleports!)
  const seenGroundRestPoses = new Set();
  let perchedSeedCount = 0;
  let airHoverSeedCount = 0;
  for (let seed = 7100; seed < 7112; seed += 1) {
    const fsm = lifecycleMod.createEcosystemController({ terrain, seed });
    fsm.upsertSession({
      sessionId: 'peer-far',
      agent: 'codex',
      status: 'roaming',
      projectKey: 'p1',
      ownerKind: 'session',
      groupId: 'grp-1',
    });
    fsm.upsertSession({
      sessionId: 'pi-air',
      agent: 'pi',
      status: 'roaming',
      projectKey: 'p1',
      ownerKind: 'session',
      groupId: 'grp-1',
    });
    fsm.stagePetForVerification('peer-far', {
      stage: 'post_review_resting',
      x: 1260,
      y: 976,
      surfaceId: 'floor:status-bar',
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      modeRemainingSec: 30,
      route: null,
    });
    fsm.stagePetForVerification('pi-air', {
      stage: 'post_review_roaming',
      x: 520,
      y: 420,
      vx: 30,
      vy: 0,
      surfaceId: null,
      surfaceKind: 'air',
      surfaceOrientation: 'air',
      modeRemainingSec: 0.05,
      route: null,
    });

    fsm.step(1 / 30);
    fsm.step(1 / 30);
    assert.equal(fsm.getPet('pi-air').stage, 'post_review_resting');

    let prevY = fsm.getPet('pi-air').y;
    let maxFrameDy = 0;
    let maxSpeed = 0;
    let landedAtSec = null;
    const dt = 1 / 30;
    // Track up to 6.5s of gentle natural-speed descent or mid-air hover rest
    for (let stepIdx = 1; stepIdx <= 195; stepIdx += 1) {
      fsm.step(dt);
      const p = fsm.getPet('pi-air');
      const dy = Math.abs(p.y - prevY);
      const spd = Math.hypot(p.vx || 0, p.vy || 0);
      if (dy > maxFrameDy) maxFrameDy = dy;
      if (spd > maxSpeed) maxSpeed = spd;
      prevY = p.y;

      if (p.surfaceKind === 'air') {
        assert.ok(AIR_ALLOWED_SET.has(p.pose), `Seed ${seed}: airborne Pi emitted forbidden pose "${p.pose}"`);
      } else if (p.surfaceKind === 'floor') {
        assert.notEqual(p.pose, 'idle:hover', `Seed ${seed}: grounded Pi must NEVER emit idle:hover`);
      }

      if (p.stage !== 'post_review_resting') break;
      if (p.routeLength === 0 && p.surfaceKind === 'floor' && landedAtSec == null) {
        landedAtSec = stepIdx * dt;
        break;
      }
    }

    assert.ok(maxFrameDy <= 12, `Seed ${seed}: Pi must have 0 sudden 1-frame Y teleports (maxFrameDy=${maxFrameDy.toFixed(2)}px)`);
    assert.ok(maxSpeed <= 180, `Seed ${seed}: Pi descent must stay natural-speed <= 180px/s (maxSpeed=${maxSpeed.toFixed(1)}px/s)`);

    const settled = fsm.getPet('pi-air');
    if (landedAtSec != null) {
      perchedSeedCount += 1;
      // Verify 30 subsequent rest ticks remain strictly perched & NEVER idle:hover!
      for (let k = 0; k < 30; k += 1) {
        fsm.step(0.1);
        const p = fsm.getPet('pi-air');
        if (p.stage !== 'post_review_resting') break;
        assert.equal(p.surfaceKind, 'floor', `Seed ${seed}: perched resting Pi must stay on floor`);
        assert.ok(p.surfaceId && p.surfaceId.startsWith('floor:'), `Seed ${seed}: perched resting Pi must have valid floor surfaceId`);
        assert.notEqual(p.pose, 'idle:hover', `Seed ${seed}: perched Pi must NEVER revert to idle:hover`);
        assert.ok(ALLOWED_GROUND_REST_POSES.has(p.pose), `Seed ${seed}: unexpected perched pose ${p.pose}`);
        seenGroundRestPoses.add(p.pose);
      }
    } else {
      airHoverSeedCount += 1;
      assert.equal(settled.surfaceKind, 'air', `Seed ${seed}: non-descending resting Pi must stay cleanly airborne`);
      assert.ok(AIR_ALLOWED_SET.has(settled.pose), `Seed ${seed}: airborne hover-rest pose "${settled.pose}" must be in PI_AIR_ALLOWED_POSES`);
    }
    fsm.dispose();
  }
  assert.ok(perchedSeedCount >= 3, `Expected >=3 seeds to gently glide down and perch, got ${perchedSeedCount}`);
  assert.ok(airHoverSeedCount >= 1, `Expected >=1 seed from high altitude (>260px) to hover-rest softly in air, got ${airHoverSeedCount}`);
  assert.ok(seenGroundRestPoses.size >= 2, `Expected diverse Pi ground rest poses across seeds, got ${[...seenGroundRestPoses].join(',')}`);

  // Case C: Full stage integration (with live behaviorDirector) NEVER renders idle:hover on perched resting Pi!
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);
  const renderedPiPoses = [];
  const wrappedPiRig = {
    ...piRig,
    drawPiHummingbird(ctx, poseKey, tickIdx, ox, oy, scale, opts) {
      renderedPiPoses.push(poseKey);
      return piRig.drawPiHummingbird(ctx, poseKey, tickIdx, ox, oy, scale, opts);
    },
  };
  const stage = stageMod.mountOrcaEcosystemStage({
    host,
    document: doc,
    window: win,
    autoStart: false,
    enableLiveBridge: false,
    seed: 7200,
    terrainPhysics: terrainMod,
    lifecycleMod,
    insignia: insigniaMod,
    behaviorDirectorMod: behaviorMod,
    comicBubblesMod: bubbleMod,
    dualRig,
    piRig: wrappedPiRig,
    faithful32,
  });
  stage.setSyntheticSessions([
    {
      sessionId: 'pi-stage-rest',
      agent: 'pi',
      species: 'pi',
      model: 'claude-sonnet-4-6',
      status: 'roaming',
      initialStagePatch: {
        stage: 'post_review_resting',
        x: 620,
        y: 852,
        vx: 0,
        vy: 0,
        surfaceId: 'floor:composer-0',
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        pose: 'loaf',
        modeRemainingSec: 12,
        route: null,
      },
    },
  ], { skipSpawn: false, rebuildTerrain: false });

  renderedPiPoses.length = 0;
  for (let i = 0; i < 120; i += 1) {
    stage.stepSimulationForTest(0.1);
  }
  assert.ok(renderedPiPoses.length > 0, 'Must render perched Pi frames');
  assert.ok(
    !renderedPiPoses.includes('idle:hover'),
    `Perched resting Pi in stage must NEVER render idle:hover, rendered: ${[...new Set(renderedPiPoses)].join(',')}`
  );
  stage.dispose();
  host.remove();
});

test('Stage 7 R13 Polish (P2-1 clipBelowFoot, P2-2 scaled 3x3 gem offset, P2-3 strict wall-right x>=1320) & 5/5 Verbatim Vendor SHA-256', () => {
  const { doc, win, body, tracker } = createOccupancyDom({ width: 1600, height: 1000 });
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const wallHaloOpts = [];
  const crystalPositions = [];
  const insigniaSpy = {
    ...insigniaMod,
    drawAffiliationHalo(ctx, x, y, color, timeMs, opts) {
      wallHaloOpts.push({ x, y, opts: { ...(opts || {}) } });
      tracker.inHaloPass = true;
      try {
        return insigniaMod.drawAffiliationHalo(ctx, x, y, color, timeMs, opts);
      } finally {
        tracker.inHaloPass = false;
      }
    },
    drawModelCrystal(ctx, fam, x, y, opts) {
      crystalPositions.push({ x, y, scale: opts?.scale, familyId: fam?.id });
      return insigniaMod.drawModelCrystal(ctx, fam, x, y, opts);
    },
  };

  const stage = stageMod.mountOrcaEcosystemStage({
    host,
    document: doc,
    window: win,
    autoStart: false,
    enableLiveBridge: false,
    theme: 'obsidian-dark',
    seed: 7300,
    terrainPhysics: terrainMod,
    lifecycleMod,
    insignia: insigniaSpy,
    dualRig,
    piRig,
    faithful32,
  });

  stage.setSyntheticSessions([
    {
      sessionId: 'wall-r-aff',
      agent: 'claude',
      species: 'clawd',
      model: 'claude-opus-4-6',
      projectColor: '#10B981',
      ownerKind: 'bot',
      ownerBot: 'alpha',
      groupId: 'g-r13',
      status: 'working',
      initialStagePatch: {
        stage: 'working',
        x: 1320,
        y: 460,
        vx: 0,
        vy: 0,
        surfaceId: 'wall:right-sidebar',
        surfaceKind: 'wall',
        surfaceOrientation: 'wall-right',
        route: null,
      },
    },
    {
      sessionId: 'dup-1',
      agent: 'antigravity',
      species: 'cat',
      model: 'deepseek-r1',
      projectColor: '#38BDF8',
      status: 'working',
      initialStagePatch: {
        stage: 'working',
        x: 680,
        y: 852,
        vx: 0,
        vy: 0,
        surfaceId: 'floor:composer-0',
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        route: null,
      },
    },
    {
      sessionId: 'dup-2',
      agent: 'antigravity',
      species: 'cat',
      model: 'deepseek-r1',
      projectColor: '#EC4899',
      status: 'working',
      initialStagePatch: {
        stage: 'working',
        x: 840,
        y: 852,
        vx: 0,
        vy: 0,
        surfaceId: 'floor:composer-0',
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        route: null,
      },
    },
  ], { skipSpawn: false, rebuildTerrain: false });

  wallHaloOpts.length = 0;
  crystalPositions.length = 0;
  tracker.haloPixels.length = 0;
  tracker.fillRectCalls.length = 0;
  stage.stepSimulationForTest(1 / 30);

  // R13 P2-1: clipBelowFoot: true passed on wall affiliation halo
  assert.ok(wallHaloOpts.some((h) => h.opts.clipBelowFoot === true), 'Wall affiliation halo must pass clipBelowFoot: true');

  // R13 P2-3: Strict wall-right halo boundary (0px at x >= 1320)
  const rightHalo = tracker.haloPixels.filter((p) => p.x >= 1200);
  assert.ok(rightHalo.length > 0, 'Wall-right halo must paint pixels');
  assert.equal(rightHalo.filter((p) => p.x >= 1320).length, 0, 'Wall-right halo must have 0px at/beyond x >= 1320');

  // R13 P2-2: Duplicate vivid corner gem offset equals Math.round(4.2 * CRYSTAL_SCALE)
  const dupCrystal = crystalPositions.find((c) => c.familyId === 'deepseek' && c.scale === 1.5);
  assert.ok(dupCrystal, 'Duplicate deepseek pet must draw crystal at scale=1.5');
  const expectedOff = Math.round(4.2 * 1.5);
  const expectedPx = Math.round(dupCrystal.x + expectedOff);
  const expectedPy = Math.round(dupCrystal.y + expectedOff);
  const gemBar = tracker.fillRectCalls.find(
    (r) => (r.fillStyle === '#38BDF8' || r.fillStyle === '#EC4899') && r.w === 3 && r.h === 1 && r.x === expectedPx - 1 && r.y === expectedPy
  );
  assert.ok(gemBar, `Expected 3x3 scaled corner gem at (${expectedPx}, ${expectedPy}) with offset=${expectedOff}`);

  stage.dispose();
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
