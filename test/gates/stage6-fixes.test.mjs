// Gate 6 (Stage 6 Stream C): Pi Hummingbird Landing Physics, Foot-Aligned Rotated Wall Affiliation Disc,
// Sleek 3x3 Crystal Gem Pip, Authentic Wall Working Poses + Focused Cadence & Responding/Searching Bridge Granularity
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
const dualRig = require(path.join(ROOT, 'vendor', 'dual-mascot-rig.js'));
const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));
const faithful32 = require(path.join(ROOT, 'vendor', 'faithful-32px-originals.js'));

function createAffineOccupancyDom(opts = {}) {
  const vw = opts.width ?? 1600;
  const vh = opts.height ?? 1000;
  const dpr = opts.dpr ?? 1.0;

  const tracker = {
    dirtyFramesChecked: 0,
    maxGhostPixels: 0,
    totalGhostPixels: 0,
    firstGhostSample: null,
    drawImageCalls: [],
    haloPixels: [], // { x, y, color }
    fillRectCalls: [], // { x, y, w, h, fillStyle, globalAlpha }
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
      listenerCount() {
        let n = 0;
        for (const s of m.values()) n += s.size;
        return n;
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
      scrollHeight: 800,
      scrollTop: 0,
      clientHeight: 400,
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
      listenerCount: em.listenerCount,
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
            if (isMainStageCanvas) {
              tracker.drawImageCalls.push({
                tx: state.e,
                ty: state.f,
                a: state.a,
                b: state.b,
                dx: dX,
                dy: dY,
                dw: dW,
                dh: dH,
              });
            }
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
          save() {
            stack.push({ ...state, clip: state.clip ? { ...state.clip } : null });
          },
          restore() {
            if (stack.length > 0) state = stack.pop();
          },
          translate(tx, ty) {
            state.e += state.a * tx + state.c * ty;
            state.f += state.b * tx + state.d * ty;
          },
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
            const nextClip = {
              x0: Math.floor(Math.min(x0, x1, x2, x3)),
              y0: Math.floor(Math.min(y0, y1, y2, y3)),
              x1: Math.ceil(Math.max(x0, x1, x2, x3)),
              y1: Math.ceil(Math.max(y0, y1, y2, y3)),
            };
            state.clip = state.clip
              ? {
                  x0: Math.max(state.clip.x0, nextClip.x0),
                  y0: Math.max(state.clip.y0, nextClip.y0),
                  x1: Math.min(state.clip.x1, nextClip.x1),
                  y1: Math.min(state.clip.y1, nextClip.y1),
                }
              : nextClip;
          },
          moveTo() {},
          lineTo() {},
          arcTo() {},
          closePath() {},
          quadraticCurveTo() {},
          stroke() {},
          setLineDash() {},
        };
      },
    };
    return el;
  };

  const html = makeEl('html');
  const head = makeEl('head');
  const body = makeEl('body');
  html.appendChild(head);
  html.appendChild(body);
  html.clientWidth = vw;
  html.clientHeight = vh;

  const root = makeEl('div', { x: 0, y: 0, width: vw, height: vh });
  root.setAttribute('id', 'root');

  const tabBar = makeEl('div', { x: 260, y: 0, width: vw - 260, height: 38 });
  tabBar.setAttribute('data-tab-group-strip-id', 'group-1');
  tabBar.setAttribute('class', 'bg-tab-bar');
  root.appendChild(tabBar);

  const leftCol = makeEl('aside', { x: 0, y: 0, width: 260, height: vh - 24 });
  leftCol.setAttribute('data-app-left-column', '1');
  const row1 = makeEl('div', { x: 8, y: 180, width: 244, height: 36 });
  row1.setAttribute('data-worktree-id', 'wt-orca');
  row1.setAttribute('data-project-key', 'orca-main');
  leftCol.appendChild(row1);
  root.appendChild(leftCol);

  const rightPanel = makeEl('aside', { x: vw - 280, y: 38, width: 280, height: vh - 62 });
  rightPanel.setAttribute('data-right-sidebar-panel', '1');
  root.appendChild(rightPanel);

  const chatRoot = makeEl('div', { x: 260, y: 38, width: vw - 540, height: vh - 62 });
  chatRoot.setAttribute('data-native-chat-root', 'true');
  const composer = makeEl('div', { x: 320, y: vh - 148, width: vw - 660, height: 112 });
  composer.setAttribute('data-native-chat-dock', '1');
  composer.setAttribute('class', 'bg-chat-composer-surface');
  chatRoot.appendChild(composer);
  root.appendChild(chatRoot);

  const statusBar = makeEl('footer', { x: 0, y: vh - 24, width: vw, height: 24 });
  statusBar.setAttribute('data-orca-status-bar', '1');
  root.appendChild(statusBar);
  body.appendChild(root);

  const winEm = makeEmitter();
  const docEm = makeEmitter();
  const rafs = new Map();
  let nextRaf = 1;
  const resizeObservers = [];
  const win = {
    innerWidth: vw,
    innerHeight: vh,
    devicePixelRatio: dpr,
    performance: { now: () => Date.now() },
    requestAnimationFrame(fn) {
      const id = nextRaf++;
      rafs.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) { rafs.delete(id); },
    setTimeout,
    clearTimeout,
    addEventListener: winEm.addEventListener,
    removeEventListener: winEm.removeEventListener,
    dispatchEvent: winEm.dispatchEvent,
    listenerCount: winEm.listenerCount,
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    ResizeObserver: class MockRO {
      constructor(cb) { this.cb = cb; this.targets = new Set(); resizeObservers.push(this); }
      observe(t) { this.targets.add(t); }
      unobserve(t) { this.targets.delete(t); }
      disconnect() { this.targets.clear(); }
      trigger(entries = []) { this.cb(entries, this); }
    },
    MutationObserver: class MockMO {
      constructor(cb) { this.cb = cb; }
      observe() {}
      disconnect() {}
    },
    api: {
      ui: {
        isWindowActive: async () => true,
        onWindowActiveChanged: () => () => {},
      },
      settings: {
        get: async () => ({ reduceVisualEffects: false }),
        onChanged: () => () => {},
      },
      runtime: { call: async () => ({ ok: false }) },
    },
    _resizeObservers: resizeObservers,
  };

  const doc = {
    documentElement: html,
    head,
    body,
    hidden: false,
    visibilityState: 'visible',
    defaultView: win,
    createElement: (tag) => makeEl(tag),
    createDocumentFragment: () => makeEl('#fragment'),
    getElementById: (id) => {
      const walk = (n) => {
        if (n.id === id) return n;
        for (const c of n.children) {
          const hit = walk(c);
          if (hit) return hit;
        }
        return null;
      };
      return walk(html);
    },
    querySelector: (sel) => html.querySelector(sel),
    querySelectorAll: (sel) => html.querySelectorAll(sel),
    addEventListener: docEm.addEventListener,
    removeEventListener: docEm.removeEventListener,
    dispatchEvent: docEm.dispatchEvent,
    listenerCount: docEm.listenerCount,
  };
  win.document = doc;

  return { doc, win, body, composer, tracker, makeEl };
}

test('Stage 6 Fix 1: Pi Hummingbird landing stays strictly above floor (0px sink, 0.0px touchdown pop), preserves surfaceId on composer resize & exits idle:hover when perched', () => {
  const { doc, win, body, composer, tracker } = createAffineOccupancyDom({ width: 1600, height: 1000 });
  const terrain = terrainMod.extractOrcaTerrain(doc, { width: 1600, height: 1000 });
  const compFloor = terrain.floors.find((f) => f.role === 'composer');
  assert.ok(compFloor, 'Composer floor must be extracted');
  const floorY = compFloor.y1; // 852

  // 1A: computeAerialBezierRoute preserves destination floor surfaceId/surfaceKind & flares strictly above floorY
  const route = terrainMod.computeTerrainRoute(
    terrain,
    { x: 480, y: 420, surfaceId: null },
    { x: 760, y: floorY, surfaceId: compFloor.id, surfaceKind: 'floor' },
    'pi',
    { mode: 'rest' }
  );
  assert.equal(route.isAerial, true);
  assert.equal(route.reachable, true);
  const wps = route.waypoints;
  assert.ok(wps.length >= 4, 'Aerial route should have smooth multi-segment curve');
  const finalWp = wps[wps.length - 1];
  assert.equal(finalWp.surfaceId, compFloor.id, 'Final landing waypoint must carry destination floor surfaceId');
  assert.equal(finalWp.surfaceKind, 'floor', 'Final landing waypoint must carry surfaceKind === floor');
  assert.equal(finalWp.y, floorY, 'Final landing waypoint must match exact floor.y1');
  for (let i = 0; i < wps.length - 1; i += 1) {
    assert.equal(wps[i].surfaceKind, 'air', `Intermediate flight waypoint ${i} must stay in air`);
    assert.ok(wps[i].y <= floorY, `Intermediate waypoint ${i} y=${wps[i].y} must never dip below floorY=${floorY}`);
  }

  // 1B + 1C: Step full Ecosystem Stage through Pi landing -> 0.0px sink, 0.0px anchor jump on touchdown, 0 ghost shadow pixels!
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const stage = stageMod.mountOrcaEcosystemStage({
    document: doc,
    window: win,
    host,
    terrainPhysics: terrainMod,
    lifecycleMod,
    insignia: insigniaMod,
    bridgeMod,
    dualRig,
    piRig,
    faithful32,
    enableLiveBridge: false,
    autoStart: true,
  });

  stage.setSyntheticSessions([
    {
      sessionId: 'pi-landing',
      agent: 'pi',
      species: 'pi',
      model: 'deepseek-r1',
      status: 'working',
      activityKind: 'reading',
      initialStagePatch: {
        stage: 'working',
        x: 480,
        y: 420,
        surfaceId: null,
        surfaceKind: 'air',
        surfaceOrientation: 'air',
        workCyclePhase: 'patrol',
        workCycleRemainingSec: 12,
        route,
      },
    },
  ], { skipSpawn: false, rebuildTerrain: false });

  const offYs = new Set();
  let sawAir = false;
  let sawLanded = false;
  let maxSinkBelowFloor = 0;
  let touchdownDeltaY = 0;
  let prevY = 420;
  let prevKind = 'air';

  for (let step = 0; step < 360; step += 1) {
    tracker.drawImageCalls.length = 0;
    stage.stepSimulationForTest(1 / 30);
    const p = stage.controller.getPet('pi-landing');
    if (p.surfaceKind === 'air') sawAir = true;
    if (p.y > floorY) maxSinkBelowFloor = Math.max(maxSinkBelowFloor, p.y - floorY);
    for (const c of tracker.drawImageCalls) {
      offYs.add(c.dy);
    }
    if (prevKind === 'air' && p.surfaceKind === 'floor') {
      sawLanded = true;
      touchdownDeltaY = Math.abs(p.y - prevY);
    }
    prevY = p.y;
    prevKind = p.surfaceKind;
    if (sawLanded && step > 10 && p.routeLength === 0) break;
  }

  const landedPi = stage.controller.getPet('pi-landing');
  assert.equal(sawAir, true, 'Pi must be airborne during flight');
  assert.equal(sawLanded, true, 'Pi must touch down onto composer floor');
  assert.equal(maxSinkBelowFloor, 0, `Pi must NEVER sink below floorY=${floorY}, saw sink=${maxSinkBelowFloor}px`);
  assert.equal(offYs.size, 1, `Pi sprite anchor offY must stay uniform across air & floor (0.0px pop!), saw ${Array.from(offYs).join(', ')}`);
  assert.ok(touchdownDeltaY <= 10, `Touchdown frame transition must be smooth with 0 anchor snap, saw ${touchdownDeltaY.toFixed(2)}px`);
  assert.equal(landedPi.surfaceId, compFloor.id, 'Landed Pi must preserve floor surfaceId');
  assert.equal(landedPi.surfaceKind, 'floor', 'Landed Pi must have surfaceKind === floor');
  assert.equal(landedPi.surfaceOrientation, 'floor');
  assert.equal(landedPi.y, floorY);
  assert.equal(landedPi.pose, 'readAlong', `Perched working Pi must perform real work pose (not idle:hover!), got ${landedPi.pose}`);
  assert.ok(stage.getMetrics().contactShadowDraws >= 5, 'Flying & landed Pi must draw projected contact shadow');
  assert.equal(tracker.maxGhostPixels, 0, `Flying Pi shadow + sprite dirty-rect clear must leave 0 ghost pixels, got ${tracker.maxGhostPixels}`);

  // Composer grows upward from y=852 -> y=760: perched Pi MUST stay grounded and ride UP cleanly (NOT ejected into air!)
  composer._rect = { x: 320, y: 760, width: 940, height: 204 };
  stage.rebuildTerrain();
  const carriedPi = stage.controller.getPet('pi-landing');
  assert.equal(carriedPi.surfaceKind, 'floor', 'Perched Pi must stay grounded on composer resize (not ejected to air)');
  assert.equal(carriedPi.surfaceId, compFloor.id);
  assert.equal(carriedPi.y, 760, 'Perched Pi must ride upward cleanly with resizing composer');

  // Verify COMPLETED_UNREAD on perched Pi uses idle:crystal (NOT idle:hover) and NEVER bobs below floor!
  stage.controller.upsertSession({ sessionId: 'pi-landing', agent: 'pi', status: 'completed', turnKey: 101 });
  stage.stepSimulationForTest(2.4); // finish 1.6s cheerSticks celebration
  const unreadPerchedPi = stage.controller.getPet('pi-landing');
  assert.equal(unreadPerchedPi.stage, 'completed_unread');
  assert.equal(unreadPerchedPi.pose, 'idle:crystal', `Perched unread Pi must use idle:crystal (not idle:hover), got ${unreadPerchedPi.pose}`);
  assert.ok(unreadPerchedPi.y <= 760, `Perched unread Pi must not bob below floor y=760, got ${unreadPerchedPi.y}`);

  // Verify POST_REVIEW_RESTING on Pi perches with floor surfaceId preserved and uses loaf/sleep (NOT idle:hover)
  stage.controller.markSessionReviewed('pi-landing');
  stage.controller.stagePetForVerification('pi-landing', {
    stage: 'post_review_resting',
    x: 520,
    y: 440,
    surfaceId: null,
    surfaceKind: 'air',
    surfaceOrientation: 'air',
    modeRemainingSec: 30,
    route: terrainMod.computeTerrainRoute(
      stage.getTerrain(),
      { x: 520, y: 440, surfaceId: null },
      { x: 700, y: 760, surfaceId: compFloor.id, surfaceKind: 'floor' },
      'pi',
      { mode: 'rest' }
    ),
  });
  for (let i = 0; i < 300; i += 1) {
    stage.stepSimulationForTest(1 / 30);
    if (stage.controller.getPet('pi-landing').routeLength === 0) break;
  }
  const restingPi = stage.controller.getPet('pi-landing');
  assert.equal(restingPi.surfaceKind, 'floor');
  assert.equal(restingPi.surfaceId, compFloor.id);
  assert.ok(
    ['loaf', 'sleep', 'groom', 'idle:breath'].includes(restingPi.pose),
    `Perched resting Pi must use loaf/sleep/groom/idle:breath (never idle:hover), got ${restingPi.pose}`
  );

  // Verify takeoff clears floor -> air cleanly
  const takeoffRoute = terrainMod.computeTerrainRoute(
    stage.getTerrain(),
    { x: restingPi.x, y: restingPi.y, surfaceId: restingPi.surfaceId },
    { x: 600, y: 300 },
    'pi',
    { mode: 'roam' }
  );
  const takeoffMover = { x: restingPi.x, y: restingPi.y, surfaceId: restingPi.surfaceId, surfaceKind: 'floor', surfaceOrientation: 'floor', animTime: 0 };
  terrainMod.advanceAlongRoute(takeoffMover, takeoffRoute, 0.1, 'pi', { terrain: stage.getTerrain() });
  assert.equal(takeoffMover.surfaceKind, 'air', 'Taking off onto aerial route must switch surfaceKind -> air');
  assert.equal(takeoffMover.surfaceId, null, 'Taking off onto aerial route must clear floor surfaceId');

  stage.dispose();
  host.remove();
});

test('Stage 6 Fix 2 & Fix 3: Foot-aligned rotated wall affiliation disc (0px sidebar protrusion, 0 belly slicing, 0 dirty ghosts) & no clunky 7x7 grey crystal box', () => {
  const { doc, win, body, tracker } = createAffineOccupancyDom({ width: 1600, height: 1000 });
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  // Wrap insignia.drawAffiliationHalo purely in test harness to tag exact halo pixels!
  const wrappedInsignia = {
    ...insigniaMod,
    drawAffiliationHalo(ctx, x, y, color, timeMs, opts) {
      tracker.inHaloPass = true;
      try {
        return insigniaMod.drawAffiliationHalo(ctx, x, y, color, timeMs, opts);
      } finally {
        tracker.inHaloPass = false;
      }
    },
  };

  const stage = stageMod.mountOrcaEcosystemStage({
    document: doc,
    window: win,
    host,
    terrainPhysics: terrainMod,
    lifecycleMod,
    insignia: wrappedInsignia,
    bridgeMod,
    dualRig,
    piRig,
    faithful32,
    enableLiveBridge: false,
    autoStart: true,
  });

  // 1) Affiliated Cat on wall-right (x=1320; sidebar is x > 1320) & affiliated Clawd on wall-left (x=260; sidebar is x < 260)
  // Plus two same-species + same-model floor Cats to verify Fix 3 (grey projectColor produces 0 box; vivid produces <=3px diamond!)
  stage.setSyntheticSessions([
    {
      sessionId: 'wall-right-cat',
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      projectColor: '#A78BFA',
      ownerKind: 'bot',
      ownerId: 'bot:xiaoji',
      parentSessionId: 'bot:xiaoji',
      groupId: 'bot:xiaoji',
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
      sessionId: 'wall-left-clawd',
      agent: 'claude',
      species: 'clawd',
      model: 'claude-opus-4-6',
      projectColor: '#F97316',
      ownerKind: 'session',
      ownerId: 'parent-1',
      parentSessionId: 'parent-1',
      groupId: 'team-1',
      status: 'working',
      initialStagePatch: {
        stage: 'working',
        x: 260,
        y: 460,
        vx: 0,
        vy: 0,
        surfaceId: 'wall:left-sidebar',
        surfaceKind: 'wall',
        surfaceOrientation: 'wall-left',
        route: null,
      },
    },
    {
      sessionId: 'dup-grey-cat-1',
      agent: 'antigravity',
      species: 'cat',
      model: 'deepseek-r1',
      projectColor: '#94A3B8', // muted grey -> MUST NOT draw clunky 7x7 white-bordered grey box!
      status: 'working',
      initialStagePatch: {
        stage: 'working',
        x: 620,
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
      sessionId: 'dup-vivid-cat-2',
      agent: 'antigravity',
      species: 'cat',
      model: 'deepseek-r1',
      projectColor: '#38BDF8', // vivid sky -> delicate <=3px corner gem pip, NEVER 7x7 white box!
      status: 'working',
      initialStagePatch: {
        stage: 'working',
        x: 820,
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

  tracker.haloPixels.length = 0;
  tracker.fillRectCalls.length = 0;
  stage.stepSimulationForTest(1 / 30);

  // Inspect wall-right halo pixels (around x~1320, y~460) — R13 P2-3 strict boundary x >= 1320!
  const rightHalo = tracker.haloPixels.filter((p) => p.x >= 1200);
  assert.ok(rightHalo.length > 0, 'Wall-right affiliated pet must render rotated affiliation halo');
  const rightProtruding = rightHalo.filter((p) => p.x >= 1320);
  assert.equal(rightProtruding.length, 0, `Wall-right halo must have 0px at/beyond right sidebar edge (x>=1320), found ${rightProtruding.length}`);
  const rightMinX = Math.min(...rightHalo.map((p) => p.x));
  const rightMinY = Math.min(...rightHalo.map((p) => p.y));
  const rightMaxY = Math.max(...rightHalo.map((p) => p.y));
  assert.ok(rightMinX >= 1308, `Wall-right halo must stay tucked under paws (not slicing belly at x<1308!), got minX=${rightMinX}`);
  assert.ok(rightMaxY - rightMinY >= 24, `Wall-right halo major axis must run vertically along wall (>=24px tall), got ${rightMaxY - rightMinY}px`);

  // Inspect wall-left halo pixels (around x~260, y~460)
  const leftHalo = tracker.haloPixels.filter((p) => p.x <= 400);
  assert.ok(leftHalo.length > 0, 'Wall-left affiliated pet must render rotated affiliation halo');
  const leftProtruding = leftHalo.filter((p) => p.x < 260);
  assert.equal(leftProtruding.length, 0, `Wall-left halo must have 0px protruding into left sidebar (x<260), found ${leftProtruding.length}`);
  const leftMaxX = Math.max(...leftHalo.map((p) => p.x));
  const leftMinY = Math.min(...leftHalo.map((p) => p.y));
  const leftMaxY = Math.max(...leftHalo.map((p) => p.y));
  assert.ok(leftMaxX <= 272, `Wall-left halo must stay tucked under paws (not slicing belly at x>272!), got maxX=${leftMaxX}`);
  assert.ok(leftMaxY - leftMinY >= 24, `Wall-left halo major axis must run vertically along wall (>=24px tall), got ${leftMaxY - leftMinY}px`);

  // Verify Fix 3: ZERO 7x7 white boxes & ZERO grey #94A3B8 disambiguation squares!
  const clunkyWhiteBoxes = tracker.fillRectCalls.filter(
    (r) => (r.fillStyle === '#FFFFFF' || r.fillStyle === '#0F172A') && r.w === 7 && r.h === 7
  );
  assert.equal(clunkyWhiteBoxes.length, 0, 'Clunky 7x7 white-bordered disambiguation box must be completely removed');
  const greyBoxCalls = tracker.fillRectCalls.filter((r) => r.fillStyle === '#94A3B8');
  assert.equal(greyBoxCalls.length, 0, 'Muted grey projectColor must NOT render a grey crystal square artifact');
  const vividGemCalls = tracker.fillRectCalls.filter((r) => r.fillStyle === '#38BDF8' && r.w <= 3 && r.h <= 3);
  assert.ok(vividGemCalls.length >= 2, 'Vivid non-grey projectColor should render sleek <=3px corner gem pip');

  // Verify 0 dirty-rect ghost pixels over 20 frames with rotated wall halos + gems!
  for (let i = 0; i < 20; i += 1) stage.stepSimulationForTest(1 / 30);
  assert.ok(tracker.dirtyFramesChecked >= 15);
  assert.equal(tracker.maxGhostPixels, 0, `Rotated wall halos must leave 0 dirty-rect ghost pixels, got ${tracker.maxGhostPixels}`);

  stage.dispose();
  host.remove();
});

test('Stage 6 Fix 4: Wall-perched working pets keep real behaviorDirector poses (not locked to walk), >=70% focused work cadence & responding/searching bridge granularity', () => {
  // 4A: Stationary wall-perched working pet renders real behaviorDirector pose (NOT overwritten by walk!)
  const { doc, win, body } = createAffineOccupancyDom({ width: 1600, height: 1000 });
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const mockDirector = {
    resolveBehavior(pet, act) {
      const p = act.activityKind === 'writing' ? 'write' : act.activityKind === 'responding' ? 'letter' : 'readAlong';
      return { pose: p, basePose: p, sym: '', emotionBadge: 'focus', speechBubbleEmoji: '', rigOpts: {}, microMotion: null };
    },
    removePet() {},
    reset() {},
  };

  const stage = stageMod.mountOrcaEcosystemStage({
    document: doc,
    window: win,
    host,
    terrainPhysics: terrainMod,
    lifecycleMod,
    insignia: insigniaMod,
    bridgeMod,
    behaviorDirector: mockDirector,
    dualRig,
    piRig,
    faithful32,
    enableLiveBridge: false,
    autoStart: true,
  });

  stage.setSyntheticSessions([
    {
      sessionId: 'wall-working-cat',
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      status: 'working',
      activityKind: 'writing',
      activityDetail: { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/app.js', rawToolName: 'edit_file' },
      initialStagePatch: {
        stage: 'working',
        x: 1320,
        y: 480,
        vx: 0,
        vy: 0,
        workCyclePhase: 'pause',
        workCycleRemainingSec: 9.0,
        surfaceId: 'wall:right-sidebar',
        surfaceKind: 'wall',
        surfaceOrientation: 'wall-right',
        route: null,
      },
    },
  ], { skipSpawn: false, rebuildTerrain: false });

  stage.stepSimulationForTest(0.1);
  const pausedSnap = stage.getSnapshot().pets.find((p) => p.sessionId === 'wall-working-cat');
  assert.equal(pausedSnap.pose, 'write', `Stationary wall-perched working pet must keep real work pose 'write' (NOT 'walk'), got ${pausedSnap.pose}`);

  // When actually climbing on wall (vy = -45), locomotion pose cleanly takes over!
  stage.controller.stagePetForVerification('wall-working-cat', {
    x: 1320,
    y: 480,
    vx: 0,
    vy: -45,
    surfaceId: 'wall:right-sidebar',
    surfaceKind: 'wall',
    surfaceOrientation: 'wall-right',
    pose: 'walk',
    route: {
      species: 'cat',
      mode: 'roam',
      reachable: true,
      isAerial: false,
      totalDistance: 120,
      waypoints: [
        { x: 1320, y: 480, surfaceId: 'wall:right-sidebar', surfaceKind: 'wall', edgeType: 'start' },
        { x: 1320, y: 360, surfaceId: 'wall:right-sidebar', surfaceKind: 'wall', edgeType: 'climb' },
      ],
    },
  });
  stage.stepSimulationForTest(0.05);
  const climbingSnap = stage.getSnapshot().pets.find((p) => p.sessionId === 'wall-working-cat');
  assert.equal(climbingSnap.pose, 'walk', `Actively climbing wall pet must switch to 'walk', got ${climbingSnap.pose}`);

  // Hover card for 'responding' shows localized Chinese label '撰写回复'
  stage.setSyntheticSessions([
    {
      sessionId: 'resp-cat',
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      status: 'working',
      activityKind: 'responding',
      phaseInfo: { phase: 'working', subPhase: 'responding' },
      activityDetail: { actionKind: 'responding', actionLabelCn: '撰写回复', actionTarget: '输出最终修复方案' },
      initialStagePatch: { stage: 'working', x: 700, y: 852, vx: 0, vy: 0, workCyclePhase: 'pause', workCycleRemainingSec: 9.0, route: null },
    },
  ], { skipSpawn: false, rebuildTerrain: false });
  stage.setHoverPet('resp-cat');
  const collectText = (n) => (n.textContent || '') + (n.children || []).map(collectText).join(' ');
  const respTip = collectText(stage.tooltipEl);
  assert.ok(respTip.includes('撰写回复'), `Tooltip for responding pet must display '撰写回复', got: ${respTip}`);
  stage.dispose();
  host.remove();

  // 4B: Working cadence spends >= 70% time in focused activity poses while still performing lively patrol bursts!
  const terrain = terrainMod.extractOrcaTerrain(doc, { width: 1600, height: 1000 });
  const fsm = lifecycleMod.createEcosystemController({ terrain, seed: 202606 });
  const workingCast = [
    { id: 'c-cat', agent: 'antigravity', activityKind: 'writing' },
    { id: 'c-clawd', agent: 'claude', activityKind: 'searching' },
    { id: 'c-dragon', agent: 'codex', activityKind: 'running' },
    { id: 'c-whale', agent: 'dsh', activityKind: 'reading' },
    { id: 'c-pi', agent: 'pi', activityKind: 'responding' },
  ];
  for (const it of workingCast) {
    fsm.upsertSession({ sessionId: it.id, agent: it.agent, status: 'working', activityKind: it.activityKind, projectKey: 'orca-main' });
  }
  fsm.step(4.0); // finish spawn + initial positioning patrol

  const focusedTicks = new Map(workingCast.map((it) => [it.id, 0]));
  const totalTicks = 900; // 90s @ 10Hz
  const movedDist = new Map(workingCast.map((it) => [it.id, 0]));
  const lastPos = new Map(workingCast.map((it) => {
    const p = fsm.getPet(it.id);
    return [it.id, { x: p.x, y: p.y }];
  }));

  for (let t = 0; t < totalTicks; t += 1) {
    fsm.step(0.1);
    for (const it of workingCast) {
      const p = fsm.getPet(it.id);
      if (p.pose !== 'walk' && p.pose !== 'idle:hover') {
        focusedTicks.set(it.id, focusedTicks.get(it.id) + 1);
      }
      const prev = lastPos.get(it.id);
      movedDist.set(it.id, movedDist.get(it.id) + Math.hypot(p.x - prev.x, p.y - prev.y));
      lastPos.set(it.id, { x: p.x, y: p.y });
    }
  }

  let focusedSum = 0;
  for (const it of workingCast) {
    const ratio = focusedTicks.get(it.id) / totalTicks;
    focusedSum += ratio;
    assert.ok(ratio >= 0.65, `Pet ${it.id} should spend >=65% time in focused work pose, got ${(ratio * 100).toFixed(1)}%`);
    assert.ok(movedDist.get(it.id) > 80, `Pet ${it.id} must still perform lively patrol bursts over 90s, moved ${movedDist.get(it.id).toFixed(1)}px`);
  }
  const avgFocusedRatio = focusedSum / workingCast.length;
  assert.ok(avgFocusedRatio >= 0.70, `Average working focused-pose ratio must be >=70%, got ${(avgFocusedRatio * 100).toFixed(1)}%`);

  // Verify immediate pose transition on activityKind switch (including searching & responding!)
  fsm.upsertSession({ sessionId: 'c-clawd', agent: 'claude', status: 'working', activityKind: 'searching' });
  fsm.step(0.05);
  assert.equal(fsm.getPet('c-clawd').pose, 'peek');
  fsm.upsertSession({ sessionId: 'c-cat', agent: 'antigravity', status: 'working', activityKind: 'searching' });
  fsm.step(0.05);
  assert.equal(fsm.getPet('c-cat').pose, 'gaze');
  fsm.upsertSession({ sessionId: 'c-pi', agent: 'pi', status: 'working', activityKind: 'responding' });
  fsm.step(0.05);
  assert.equal(fsm.getPet('c-pi').surfaceKind, 'air');
  assert.equal(fsm.getPet('c-pi').pose, 'wave');
  // Perched Pi on floor emits 'letter' when responding
  const compFloor = terrain.floors.find((f) => f.role === 'composer') || terrain.floors[0];
  fsm.stagePetForVerification('c-pi', {
    stage: 'working',
    x: Math.round((compFloor.x1 + compFloor.x2) * 0.5),
    y: compFloor.y1,
    vx: 0,
    vy: 0,
    surfaceId: compFloor.id,
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    workCyclePhase: 'pause',
    workCycleRemainingSec: 10,
    route: null,
  });
  fsm.step(0.05);
  assert.equal(fsm.getPet('c-pi').surfaceKind, 'floor');
  assert.equal(fsm.getPet('c-pi').pose, 'letter');
  fsm.upsertSession({ sessionId: 'c-cat', agent: 'antigravity', status: 'working', activityKind: 'responding' });
  fsm.step(0.05);
  assert.equal(fsm.getPet('c-cat').pose, 'write');
  fsm.dispose();

  // 4C: Bridge distinguishes responding & searching alongside all other working activities
  assert.equal(bridgeMod.ACTION_LABEL_CN.responding, '撰写回复');

  const domResp = createAffineOccupancyDom().makeEl('div');
  const actDiv = createAffineOccupancyDom().makeEl('div');
  actDiv.setAttribute('data-native-chat-turn-activity', 'true');
  const actSpan = createAffineOccupancyDom().makeEl('span');
  actSpan.textContent = 'Responding…';
  actDiv.appendChild(actSpan);
  domResp.appendChild(actDiv);

  const rDom = bridgeMod.extractLiveActivityDetail({ state: 'working' }, null, domResp);
  assert.equal(rDom.actionKind, 'responding');
  assert.equal(rDom.actionLabelCn, '撰写回复');

  const rStream = bridgeMod.extractLiveActivityDetail({ state: 'working' }, null, null, { structuredStatus: { isStreaming: true } });
  assert.equal(rStream.actionKind, 'responding');
  assert.equal(rStream.actionLabelCn, '撰写回复');

  const rSubState = bridgeMod.extractLiveActivityDetail({ state: 'working', workingSubState: 'responding' });
  assert.equal(rSubState.actionKind, 'responding');
  assert.equal(rSubState.actionLabelCn, '撰写回复');
  assert.equal(bridgeMod.classifyWorkPhase({ state: 'working', workingSubState: 'responding' }).subPhase, 'responding');

  // Verify searching, reading, writing, running, browsing, planning, subagent, monitoring, thinking
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'working', toolName: 'grep_search', toolInput: 'anchorY' }).actionKind, 'searching');
  assert.equal(bridgeMod.classifyWorkPhase({ state: 'working', toolName: 'grep_search' }).subPhase, 'searching');
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'working', toolName: 'read_file', toolInput: 'src/a.js' }).actionKind, 'reading');
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'working', toolName: 'edit_file', toolInput: 'src/a.js' }).actionKind, 'writing');
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'working', toolName: 'run_command', toolInput: 'npm test' }).actionKind, 'running');
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'working', toolName: 'browser_navigate', toolInput: 'https://example.com' }).actionKind, 'browsing');
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'working', toolName: 'enterplanmode' }).actionKind, 'planning');
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'working', subagents: [{ state: 'working', description: 'audit' }] }).actionKind, 'subagent');
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'working', workingMode: 'monitoring', backgroundCommands: ['vite'] }).actionKind, 'monitoring');
  assert.equal(bridgeMod.extractLiveActivityDetail({ state: 'working' }).actionKind, 'thinking');
});

test('Stage 6 Iron Law: 5/5 verbatim vendor SHA-256 hashes remain 100% unchanged', () => {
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
