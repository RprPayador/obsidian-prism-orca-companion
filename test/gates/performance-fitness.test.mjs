// Gate 2: Performance Fitness at 2560x1600 (0 rAF blur/hidden/wheel/modal/reduced, 0x0 VRAM release, >=80% mascot skip, 0 backdrop-filter)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const rippleCore = require(path.join(ROOT, 'vendor', 'ripple-core.js'));
const dualRig = require(path.join(ROOT, 'vendor', 'dual-mascot-rig.js'));
const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));
const faithful32 = require(path.join(ROOT, 'vendor', 'faithful-32px-originals.js'));
const bgHostMod = require(path.join(ROOT, 'src', 'runtime', 'orca-bg-host.js'));
const mascotDockMod = require(path.join(ROOT, 'src', 'runtime', 'orca-mascot-dock.js'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));

function createVirtualClock(startNow = 1000) {
  let now = startNow;
  let seq = 1;
  const timeouts = new Map();
  const intervals = new Map();
  const rafs = new Map();
  return {
    get now() { return now; },
    timeouts,
    intervals,
    rafs,
    performance: { now: () => now },
    setTimeout(fn, ms = 0) {
      const id = seq++;
      timeouts.set(id, { fn, due: now + Math.max(0, Number(ms) || 0) });
      return id;
    },
    clearTimeout(id) { timeouts.delete(id); },
    setInterval(fn, ms = 100) {
      const id = seq++;
      const step = Math.max(10, Number(ms) || 100);
      intervals.set(id, { fn, step, due: now + step });
      return id;
    },
    clearInterval(id) { intervals.delete(id); },
    requestAnimationFrame(fn) {
      const id = seq++;
      rafs.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) { rafs.delete(id); },
    advance(deltaMs, rafStep = 16) {
      const end = now + deltaMs;
      let guard = 0;
      while (now < end && guard++ < 5000) {
        let nextTime = Infinity;
        let nextKind = null;
        let nextId = null;
        for (const [id, t] of timeouts.entries()) {
          if (t.due <= end && t.due < nextTime) { nextTime = t.due; nextKind = 'timeout'; nextId = id; }
        }
        for (const [id, iv] of intervals.entries()) {
          if (iv.due <= end && iv.due < nextTime) { nextTime = iv.due; nextKind = 'interval'; nextId = id; }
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
        } else if (nextKind === 'interval') {
          const item = intervals.get(nextId);
          if (item) {
            item.due = now + item.step;
            item.fn();
          }
        } else if (nextKind === 'raf') {
          const list = [...rafs.entries()];
          rafs.clear();
          for (const [, fn] of list) fn(now);
        }
      }
    },
  };
}

function createTracking2DContext() {
  const ops = { fillRect: 0, drawImage: 0, clearRect: 0 };
  return {
    ops,
    imageSmoothingEnabled: false,
    fillStyle: '#000',
    font: '',
    textBaseline: '',
    textAlign: '',
    clearRect() { ops.clearRect += 1; },
    fillRect() { ops.fillRect += 1; },
    drawImage() { ops.drawImage += 1; },
    fillText() {},
    setTransform() {},
    save() {},
    restore() {},
  };
}

function createTrackingWebGL2() {
  const stats = { drawArrays: 0, texStorage2D: 0, texSubImage2D: 0, loseContext: 0 };
  const gl = {
    VERTEX_SHADER: 0x8b31, FRAGMENT_SHADER: 0x8b30, COMPILE_STATUS: 0x8b81, LINK_STATUS: 0x8b82,
    ARRAY_BUFFER: 0x8892, STATIC_DRAW: 0x88e4, FLOAT: 0x1406, COLOR_BUFFER_BIT: 0x4000,
    TRIANGLES: 0x0004, TRIANGLE_STRIP: 0x0005, TEXTURE_2D: 0x0de1, TEXTURE0: 0x84c0, TEXTURE1: 0x84c1,
    RGBA: 0x1908, RGBA8: 0x8058, UNSIGNED_BYTE: 0x1401, NEAREST: 0x2600, LINEAR: 0x2601, CLAMP_TO_EDGE: 0x812f,
    TEXTURE_MIN_FILTER: 0x2801, TEXTURE_MAG_FILTER: 0x2800, TEXTURE_WRAP_S: 0x2802, TEXTURE_WRAP_T: 0x2803,
    isContextLost: () => false,
    createShader: () => ({}),
    shaderSource() {},
    compileShader() {},
    getShaderParameter: () => true,
    getShaderInfoLog: () => '',
    deleteShader() {},
    createProgram: () => ({}),
    attachShader() {},
    linkProgram() {},
    getProgramParameter: () => true,
    getProgramInfoLog: () => '',
    useProgram() {},
    deleteProgram() {},
    createBuffer: () => ({}),
    bindBuffer() {},
    bufferData() {},
    deleteBuffer() {},
    getAttribLocation: () => 0,
    enableVertexAttribArray() {},
    vertexAttribPointer() {},
    getUniformLocation: () => ({}),
    createTexture: () => ({}),
    deleteTexture() {},
    activeTexture() {},
    bindTexture() {},
    texParameteri() {},
    texStorage2D() { stats.texStorage2D += 1; },
    texImage2D() {},
    texSubImage2D() { stats.texSubImage2D += 1; },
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
    drawArrays() { stats.drawArrays += 1; },
    getExtension: () => ({ loseContext() { stats.loseContext += 1; } }),
  };
  return { gl, stats };
}

function createMiniDom(clock, { width = 1600, height = 1000, dpr = 1.6 } = {}) {
  const listeners = new Map();
  const makeEmitter = () => {
    const m = new Map();
    return {
      _listeners: m,
      addEventListener(type, fn) {
        if (!m.has(type)) m.set(type, new Set());
        m.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        m.get(type)?.delete(fn);
      },
      dispatchEvent(type, ev = {}) {
        for (const fn of [...(m.get(type) || [])]) fn(ev);
      },
      listenerCount() {
        let total = 0;
        for (const s of m.values()) total += s.size;
        return total;
      },
    };
  };

  const makeEl = (tagName) => {
    const em = makeEmitter();
    const attrs = new Map();
    const children = [];
    const el = {
      tagName: String(tagName || 'div').toUpperCase(),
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
      _attrs: attrs,
      _ctx2d: null,
      _gl2: null,
      get firstChild() { return children[0] || null; },
      get isConnected() { return this.parentNode !== null || this === html || this === body || this === head; },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') this.id = String(v);
        if (k === 'class') this.className = String(v);
      },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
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
      replaceChild(next, old) {
        const idx = children.indexOf(old);
        if (idx >= 0) {
          old.parentNode = null;
          next.parentNode = this;
          children[idx] = next;
        }
        return old;
      },
      replaceChildren(...nodes) {
        for (const c of children) c.parentNode = null;
        children.length = 0;
        for (const n of nodes) this.appendChild(n);
      },
      remove() {
        if (!this.parentNode) return;
        const idx = this.parentNode.children.indexOf(this);
        if (idx >= 0) this.parentNode.children.splice(idx, 1);
        this.parentNode = null;
      },
      getBoundingClientRect() {
        return { left: 0, top: 0, right: width, bottom: height, width, height, x: 0, y: 0 };
      },
      closest(sel) {
        if (!sel) return null;
        const parts = sel.split(',').map((s) => s.trim()).filter(Boolean);
        const matchCompound = (node, p) => {
          let rest = p;
          const tagM = /^([a-z][a-z0-9-]*)/i.exec(rest);
          if (tagM) {
            if (node.tagName !== tagM[1].toUpperCase()) return false;
            rest = rest.slice(tagM[0].length);
          }
          const attrRe = /\[([^=\]]+)(?:="([^"]*)")?\]/g;
          let am;
          while ((am = attrRe.exec(rest))) {
            if (!node.hasAttribute(am[1]) || (am[2] !== undefined && node.getAttribute(am[1]) !== am[2])) return false;
          }
          rest = rest.replace(attrRe, '');
          const clsRe = /\.([A-Za-z0-9_-]+)/g;
          const nodeClasses = String(node.className || '').split(/\s+/);
          let cm;
          while ((cm = clsRe.exec(rest))) {
            if (!nodeClasses.includes(cm[1])) return false;
          }
          return true;
        };
        let cur = this;
        while (cur) {
          for (const p of parts) {
            if (matchCompound(cur, p)) return cur;
          }
          cur = cur.parentNode;
        }
        return null;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const walk = (n) => {
          for (const c of n.children) {
            if (c.closest && c.closest(sel) === c) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
      attachShadow() {
        const sr = makeEl('#shadow');
        this.shadowRoot = sr;
        return sr;
      },
      getContext(type) {
        if (type === 'webgl2') {
          if (!this._gl2) this._gl2 = createTrackingWebGL2();
          return this._gl2.gl;
        }
        if (type === '2d') {
          if (!this._ctx2d) this._ctx2d = createTracking2DContext();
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

  const docEmitter = makeEmitter();
  const winEmitter = makeEmitter();

  const resizeObservers = [];
  const mutationObservers = [];
  const activeCallbacks = new Set();
  const settingsCallbacks = new Set();
  const agentSetCbs = new Set();
  const agentClearCbs = new Set();

  const doc = {
    hidden: false,
    documentElement: html,
    head,
    body,
    defaultView: null,
    createElement: (tag) => makeEl(tag),
    createDocumentFragment: () => makeEl('#fragment'),
    getElementById(id) {
      const find = (n) => {
        if (n.id === id) return n;
        for (const c of n.children) {
          const hit = find(c);
          if (hit) return hit;
        }
        return null;
      };
      return find(html);
    },
    querySelector: (sel) => html.querySelector(sel),
    querySelectorAll: (sel) => html.querySelectorAll(sel),
    addEventListener: docEmitter.addEventListener,
    removeEventListener: docEmitter.removeEventListener,
    dispatchEvent: docEmitter.dispatchEvent,
    listenerCount: docEmitter.listenerCount,
  };

  const win = {
    document: doc,
    innerWidth: width,
    innerHeight: height,
    devicePixelRatio: dpr,
    performance: clock.performance,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    requestAnimationFrame: clock.requestAnimationFrame,
    cancelAnimationFrame: clock.cancelAnimationFrame,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    ResizeObserver: class {
      constructor(cb) { this.cb = cb; this.active = false; resizeObservers.push(this); }
      observe() { this.active = true; }
      disconnect() { this.active = false; }
      trigger() { if (this.active) this.cb([]); }
    },
    MutationObserver: class {
      constructor(cb) { this.cb = cb; this.active = false; this.target = null; this.options = null; mutationObservers.push(this); }
      observe(target, options) { this.active = true; this.target = target; this.options = options; }
      disconnect() { this.active = false; }
      trigger(records = []) { if (this.active) this.cb(records); }
    },
    api: {
      ui: {
        isWindowActive: async () => true,
        onWindowActiveChanged(cb) { activeCallbacks.add(cb); return () => activeCallbacks.delete(cb); },
      },
      settings: {
        get: async () => ({ reduceVisualEffects: false }),
        onChanged(cb) { settingsCallbacks.add(cb); return () => settingsCallbacks.delete(cb); },
      },
      agentStatus: {
        getSnapshot: async () => ({}),
        onSet(cb) { agentSetCbs.add(cb); return () => agentSetCbs.delete(cb); },
        onClear(cb) { agentClearCbs.add(cb); return () => agentClearCbs.delete(cb); },
      },
    },
    addEventListener: winEmitter.addEventListener,
    removeEventListener: winEmitter.removeEventListener,
    dispatchEvent: winEmitter.dispatchEvent,
    listenerCount: winEmitter.listenerCount,
    _emitWindowActive(v) { for (const cb of [...activeCallbacks]) cb(v); },
    _emitSettings(s) { for (const cb of [...settingsCallbacks]) cb(s); },
    _emitAgentSet(p) { for (const cb of [...agentSetCbs]) cb(p); },
    _emitAgentClear(id) { for (const cb of [...agentClearCbs]) cb(id); },
    _resizeObservers: resizeObservers,
    _mutationObservers: mutationObservers,
    _ipcSubscriberCounts: () => activeCallbacks.size + settingsCallbacks.size + agentSetCbs.size + agentClearCbs.size,
  };
  doc.defaultView = win;
  return { doc, win, html, body, listeners };
}

test('Gate 2.1: ZERO backdrop-filter anywhere in orca-glass.css', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-glass.css'), 'utf8');
  assert.equal(/backdrop-filter/i.test(css), false, 'orca-glass.css must contain ZERO backdrop-filter rules');
});

test('Gate 2.2: 2560x1600 DPR caps, continuous non-pausing interaction (wheel/blur/modal/eco), strict 0 rAF on hidden/RVE/disabled & 0x0 VRAM release', () => {
  const clock = createVirtualClock(1000);
  const { doc, win, body } = createMiniDom(clock, { width: 1600, height: 1000, dpr: 1.6 });

  const bg = bgHostMod.mountOrcaBgHost({
    document: doc,
    window: win,
    rippleCore,
    rippleWorker: null,
    theme: 'obsidian-dark',
    perfMode: 'balanced',
    allowWorker: false,
  });

  // 1) DPR caps strictly respected at 2560x1600 (1600x1000 @ DPR 1.6 -> Stage 5: field DPR <= 1.0!)
  const s0 = bg.getStats();
  assert.ok(s0.dpr <= 1.0, `field DPR must be <= 1.0, got ${s0.dpr}`);
  assert.ok(s0.glowDpr <= 0.65, `glow DPR must be <= 0.65, got ${s0.glowDpr}`);
  assert.equal(s0.wheelFreezeEnabled, false, 'wheelFreezeEnabled must default to false for continuous scroll flow');
  assert.equal(s0.fieldMode, 'webgl2');
  assert.equal(s0.glowMode, 'webgl2');

  // 2) Advance past intro (1500ms) into calm idle -> verify steady ~20-25fps light ambient (not 60-165fps!)
  clock.advance(1600, 16);
  const beforeCalm = bg.getStats().drawCalls;
  clock.advance(1000, 16);
  const calmDrawsPerSec = bg.getStats().drawCalls - beforeCalm;
  assert.ok(calmDrawsPerSec >= 15 && calmDrawsPerSec <= 30, `Calm idle should be ~20-25fps, got ${calmDrawsPerSec}`);

  // 3) Stage 5 Fix 6: Default wheel scroll keeps background flowing smoothly without pausing!
  win.dispatchEvent('wheel', {});
  assert.equal(bg.getStats().wheelFrozen, false, 'Default wheel scroll must NOT freeze background');
  assert.equal(bg.getStats().wheelFreezeCount, 0);
  const drawBeforeDefaultWheel = bg.getStats().drawCalls;
  clock.advance(160, 16);
  assert.ok(bg.getStats().drawCalls > drawBeforeDefaultWheel, 'Background must continue flowing during wheel scroll');

  // 3b) Opt-in wheelFreezeEnabled: true still freezes cleanly when explicitly requested
  bg.updateConfig({ wheelFreezeEnabled: true });
  win.dispatchEvent('wheel', {});
  assert.equal(bg.getStats().wheelFrozen, true);
  const rafBeforeWheel = bg.getStats().rafCalls;
  const drawBeforeWheel = bg.getStats().drawCalls;
  clock.advance(100, 16);
  assert.equal(bg.getStats().rafCalls, rafBeforeWheel, 'Must schedule 0 rAF during opt-in 120ms wheel freeze');
  assert.equal(bg.getStats().drawCalls, drawBeforeWheel, 'Must perform 0 draws during opt-in 120ms wheel freeze');
  // After 120ms expires, resumes smoothly
  clock.advance(100, 16);
  assert.equal(bg.getStats().wheelFrozen, false);
  bg.updateConfig({ wheelFreezeEnabled: false });

  // 4) Foreground window blur (while document.hidden === false) MUST keep flowing continuously (e.g. webview/IME/menu focus)!
  win._emitWindowActive(false);
  assert.equal(bg.getStats().windowActive, false);
  assert.equal(bg.getStats().sleeping, false, 'Foreground blur while visible must NOT pause background');
  const drawBeforeBlur = bg.getStats().drawCalls;
  clock.advance(400, 16);
  assert.ok(bg.getStats().drawCalls > drawBeforeBlur, 'Background must continue flowing while blurred-but-visible');

  // Focus back
  win._emitWindowActive(true);
  assert.equal(bg.getStats().windowActive, true);
  assert.equal(bg.getStats().sleeping, false);

  // 5) Modal/popover open (data-modal-overlay-open / direct-child dialog) MUST NOT pause background! (P1-3: subtree:false, no style watch)
  const bodyMo = win._mutationObservers.find((m) => m.target === body);
  assert.ok(bodyMo, 'body MutationObserver must exist');
  assert.equal(bodyMo.options.subtree, false, 'P1-3: body observer MUST use subtree: false');
  assert.equal(bodyMo.options.attributeFilter.includes('style'), false, 'P1-3: body observer MUST NOT watch style');
  assert.deepEqual(bodyMo.options.attributeFilter, ['data-modal-overlay-open', 'data-onboarding-overlay-open']);

  body.setAttribute('data-modal-overlay-open', '1');
  bodyMo.trigger([{ type: 'attributes', attributeName: 'data-modal-overlay-open' }]);
  assert.equal(bg.getStats().modalOpen, true);
  assert.equal(bg.getStats().sleeping, false, 'Opening modal/popover must NOT freeze background');
  const drawsBeforeModal = bg.getStats().drawCalls;
  clock.advance(400, 16);
  assert.ok(bg.getStats().drawCalls > drawsBeforeModal, 'Background must keep flowing while modal/popover is open');
  body.removeAttribute('data-modal-overlay-open');
  bodyMo.trigger([{ type: 'attributes', attributeName: 'data-modal-overlay-open' }]);
  assert.equal(bg.getStats().modalOpen, false);

  // Also verify direct-child dialog portal (e.g. Quick Popover) NEVER sleeps background
  const modal = doc.createElement('div');
  modal.setAttribute('role', 'dialog');
  body.appendChild(modal);
  bodyMo.trigger([{ type: 'childList', addedNodes: [modal] }]);
  clock.advance(240, 16);
  assert.equal(bg.getStats().sleeping, false, 'Direct-child popover/dialog must never put background to sleep');
  modal.remove();

  // 6) reduceVisualEffects=true via window.api.settings.onChanged: strict 0 rAF!
  win._emitSettings({ reduceVisualEffects: true });
  assert.equal(bg.getStats().sleeping, true);
  const rafBeforeRve = bg.getStats().rafCalls;
  clock.advance(1000, 16);
  assert.equal(bg.getStats().rafCalls, rafBeforeRve, '0 rAF when reduceVisualEffects is true');
  win._emitSettings({ reduceVisualEffects: false });
  assert.equal(bg.getStats().sleeping, false);

  // 7) Eco mode calm idle: gentle low-power flow (~10fps, never freezes to dead static screen!)
  bg.setPerfMode('eco');
  clock.advance(100, 16);
  assert.equal(bg.getStats().sleeping, false, 'Eco mode must flow gently without freezing');
  const drawsBeforeEco = bg.getStats().drawCalls;
  clock.advance(1000, 16);
  const ecoDrawsPerSec = bg.getStats().drawCalls - drawsBeforeEco;
  assert.ok(ecoDrawsPerSec >= 8 && ecoDrawsPerSec <= 14, `Eco mode should gently pace ~10fps, got ${ecoDrawsPerSec}fps`);
  bg.setPerfMode('balanced');

  // 8) document.hidden === true -> 0x0 VRAM release + 0 rAF!
  doc.hidden = true;
  doc.dispatchEvent('visibilitychange', {});
  const hidStats = bg.getStats();
  assert.equal(hidStats.vramReleased, true);
  assert.equal(hidStats.fieldCanvasWidth, 0, 'field canvas width must shrink to 0 on hidden');
  assert.equal(hidStats.fieldCanvasHeight, 0, 'field canvas height must shrink to 0 on hidden');
  assert.equal(hidStats.glowCanvasWidth, 0, 'glow canvas width must shrink to 0 on hidden');
  assert.equal(hidStats.glowCanvasHeight, 0, 'glow canvas height must shrink to 0 on hidden');
  const rafBeforeHidden = hidStats.rafCalls;
  clock.advance(2000, 16);
  assert.equal(bg.getStats().rafCalls, rafBeforeHidden, '0 rAF while document.hidden === true');

  // Restore visibility -> backing store re-allocated cleanly
  doc.hidden = false;
  doc.dispatchEvent('visibilitychange', {});
  assert.equal(bg.getStats().vramReleased, false);
  assert.ok(bg.getStats().fieldCanvasWidth > 0);

  // 9) ResizeObserver 120ms debounce: 20 rapid resize events -> at most 1 layout execution!
  const resBefore = bg.getStats().resizeExecutions;
  for (let i = 0; i < 20; i += 1) {
    win.innerWidth = 1500 + i * 5;
    for (const ro of win._resizeObservers) ro.trigger();
    clock.advance(10, 16);
  }
  clock.advance(200, 16);
  const resDelta = bg.getStats().resizeExecutions - resBefore;
  assert.equal(resDelta, 1, `20 rapid resizes must coalesce into 1 debounced layout, got ${resDelta}`);

  // 10) Smart click-ripple filter: excluded interactive targets must NOT spawn click waves (while keeping ambient flow alive!)
  const btn = doc.createElement('button');
  body.appendChild(btn);
  const promptEd = doc.createElement('div');
  promptEd.setAttribute('data-native-chat-prompt-editor', '1');
  body.appendChild(promptEd);
  clock.advance(1600, 16);
  const activeBeforeExcluded = bg.getStats().activeDraws;
  win.dispatchEvent('pointerdown', { button: 0, clientX: 400, clientY: 400, target: btn });
  win.dispatchEvent('pointerdown', { button: 0, clientX: 400, clientY: 400, target: promptEd });
  assert.equal(bg.getStats().activeDraws, activeBeforeExcluded, 'Excluded controls must not trigger click ripple');
  // Valid background canvas click DOES trigger an active prism ripple!
  const chatCanvas = doc.createElement('div');
  chatCanvas.setAttribute('data-native-chat-root', '1');
  body.appendChild(chatCanvas);
  win.dispatchEvent('pointerdown', { button: 0, clientX: 400, clientY: 400, target: chatCanvas });
  assert.ok(bg.getStats().activeDraws > activeBeforeExcluded, 'Clicking empty chat canvas must trigger prism ripple');

  bg.dispose();
  assert.equal(win.listenerCount(), 0, '0 window listeners leaked after bg.dispose()');
  assert.equal(doc.listenerCount(), 0, '0 document listeners leaked after bg.dispose()');
  assert.equal(win._ipcSubscriberCounts(), 0, '0 IPC listeners leaked after bg.dispose()');
});

test('Gate 2.3: Global 5-Mascot Stage achieves >=80% idle draw skip, <=128 bitmap LRU cache, 0Hz blur/hidden/collapsed, & agentStatus bridge', () => {
  const clock = createVirtualClock(1000);
  const { doc, win } = createMiniDom(clock, { width: 1600, height: 1000, dpr: 1.6 });
  let liftoffCount = 0;
  let lastSemantic = 'none';
  const fakeBgHost = {
    triggerLiftoffBurst() { liftoffCount += 1; },
    setSemantic(s) { lastSemantic = s; },
    triggerTideSwell() {},
    disturbPx() {},
  };

  const dock = mascotDockMod.mountOrcaMascotDock({
    document: doc,
    window: win,
    dualRig,
    piRig,
    faithful32,
    bgHost: fakeBgHost,
    theme: 'obsidian-dark',
    dockMode: 'corner-dock',
    lineup: 'all5',
    renderMode: 'faithful32',
    autoPlay: true,
  });

  // Advance 72 ticks (2 full 36-tick idle cycles = 7.2s) across all 5 mascots
  clock.advance(7200, 16);
  const st = dock.getStats();
  assert.ok(st.totalSlotTicks >= 360, `Expected >=360 actor-ticks, got ${st.totalSlotTicks}`);
  assert.ok(
    st.idleSkipRatio >= 0.80,
    `Mascot idle draw skip ratio must be >= 0.80 (80%), got ${(st.idleSkipRatio * 100).toFixed(2)}% (actual=${st.actualDraws}, skipped=${st.skippedDraws})`
  );
  assert.ok(st.cacheSize > 0 && st.cacheSize <= 128, `Bitmap LRU cache must stay within 128 entries, got ${st.cacheSize}`);
  assert.ok(st.bitmapCacheHits > 0, `Second idle cycle must hit offscreen 60x54 bitmap cache, got ${st.bitmapCacheHits}`);

  // 0Hz on blur
  win._emitWindowActive(false);
  assert.equal(dock.getState().timerRunning, false);
  const ticksBeforeBlur = dock.getStats().timerTicks;
  clock.advance(2000, 16);
  assert.equal(dock.getStats().timerTicks, ticksBeforeBlur, '0Hz mascot ticks on blur');
  win._emitWindowActive(true);
  assert.equal(dock.getState().timerRunning, true);

  // 0Hz on document.hidden
  doc.hidden = true;
  doc.dispatchEvent('visibilitychange', {});
  assert.equal(dock.getState().timerRunning, false);
  const ticksBeforeHidden = dock.getStats().timerTicks;
  clock.advance(2000, 16);
  assert.equal(dock.getStats().timerTicks, ticksBeforeHidden, '0Hz mascot ticks on hidden');
  doc.hidden = false;
  doc.dispatchEvent('visibilitychange', {});

  // 0Hz on collapsed dock mode
  dock.setDockMode('collapsed');
  assert.equal(dock.getState().timerRunning, false);
  const ticksBeforeCollapse = dock.getStats().timerTicks;
  clock.advance(2000, 16);
  assert.equal(dock.getStats().timerTicks, ticksBeforeCollapse, '0Hz mascot ticks when collapsed');
  dock.setDockMode('corner-dock');
  assert.equal(dock.getState().timerRunning, true);

  // Live window.api.agentStatus bridge: working -> done triggers liftoffBurst + cheerSticks!
  win._emitAgentSet({ sessionId: 'sess-1', status: 'working' });
  assert.equal(dock.getState().mood, 'working');
  assert.equal(lastSemantic, 'working');

  win._emitAgentSet({ sessionId: 'sess-1', status: 'done' });
  assert.equal(dock.getState().mood, 'done');
  assert.equal(liftoffCount, 1, 'working -> done transition must trigger bgHost.triggerLiftoffBurst');

  dock.dispose();
  assert.equal(win.listenerCount(), 0, '0 window listeners leaked after dock.dispose()');
  assert.equal(doc.listenerCount(), 0, '0 document listeners leaked after dock.dispose()');
  assert.equal(win._ipcSubscriberCounts(), 0, '0 IPC listeners leaked after dock.dispose()');
});

test('Gate 2.4: OffscreenCanvas worker keeps flowing on foreground blur, sends 0 postMessage when reduceVisualEffects/hidden and releases 0x0 on hidden', () => {
  const clock = createVirtualClock(1000);
  const { doc, win } = createMiniDom(clock, { width: 1600, height: 1000, dpr: 1.6 });

  let postCount = 0;
  let paused = false;
  let released = false;
  let bufW = 1040;
  let bufH = 650;
  const mockWorkerMod = {
    mountManagedGlow: () => ({
      mode: 'worker-webgl2',
      resize(w, h, d) { bufW = Math.round(w * d); bufH = Math.round(h * d); postCount += 1; },
      draw() { if (!paused) postCount += 1; },
      clear() { postCount += 1; },
      setPaused(f) { if (f && !paused) { paused = true; postCount += 1; } else if (!f) paused = false; },
      releaseBackingStore() { released = true; bufW = 0; bufH = 0; postCount += 1; },
      getBufferSize: () => ({ width: bufW, height: bufH }),
      getStats: () => ({ postMessageCount: postCount, paused }),
      dispose() {},
    }),
    mountManagedField: () => ({
      mode: 'worker-webgl2',
      resize() { postCount += 1; },
      draw() { if (!paused) postCount += 1; },
      invalidate() {},
      busy: () => false,
      needsDraw: () => true,
      releaseBackingStore() { released = true; postCount += 1; },
      getBufferSize: () => ({ width: bufW, height: bufH }),
      dispose() {},
    }),
  };

  const bg = bgHostMod.mountOrcaBgHost({
    document: doc,
    window: win,
    rippleCore,
    rippleWorker: mockWorkerMod,
    theme: 'obsidian-dark',
    perfMode: 'balanced',
    allowWorker: true,
  });

  assert.equal(bg.getStats().fieldMode, 'worker-webgl2');
  assert.equal(bg.getStats().glowMode, 'worker-webgl2');

  // Foreground blur while visible keeps worker flowing smoothly!
  win._emitWindowActive(false);
  const postsBeforeBlur = postCount;
  clock.advance(400, 16);
  assert.ok(postCount > postsBeforeBlur, 'Worker must keep flowing while blurred-but-visible');
  win._emitWindowActive(true);

  // Explicit reduceVisualEffects=true -> single sleep transition, then strictly 0 postMessage over 2000ms!
  win._emitSettings({ reduceVisualEffects: true });
  const postsAtSleep = postCount;
  clock.advance(2000, 16);
  assert.equal(postCount, postsAtSleep, 'Worker must send strictly 0 postMessage while sleeping under reduceVisualEffects');
  win._emitSettings({ reduceVisualEffects: false });

  // Hidden -> releaseBackingStore called, 0 postMessage over 2000ms!
  doc.hidden = true;
  doc.dispatchEvent('visibilitychange', {});
  assert.equal(released, true, 'Worker releaseBackingStore must be invoked on document.hidden');
  assert.equal(bufW, 0);
  assert.equal(bufH, 0);
  const postsAtHidden = postCount;
  clock.advance(2000, 16);
  assert.equal(postCount, postsAtHidden, 'Worker must send strictly 0 postMessage while hidden');

  bg.dispose();
});

test('Gate 2.5 (P0-2 & P2-3): orca-glass.css covers real Orca v1.4.287 opaque wrappers & chat selectors, removes invented selectors, excludes .plugin-security-chrome', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-glass.css'), 'utf8');
  for (const required of [
    '.native-chat-pane-shell',
    '.bg-chat-canvas',
    '.bg-sidebar',
    '.side-activity-bar-windows-inset',
    '[data-tab-group-body-id]',
    '.bg-background',
    '.titlebar-left',
    '.titlebar-left-floating',
    '.bg-chat-user-surface',
    '[data-native-chat-message-id]',
    '[data-native-chat-code-block]',
    '.bg-chat-code-surface',
    '.bg-chat-composer-surface',
    ':not(.plugin-security-chrome)',
  ]) {
    assert.ok(css.includes(required), `orca-glass.css must include real Orca v1.4.287 selector: ${required}`);
  }
  for (const removed of [
    '[data-message-role="user"]',
    '[data-message-role="assistant"]',
    '.chat-user-message',
    '.chat-assistant-card',
    '.chat-code-block',
  ]) {
    assert.equal(css.includes(removed), false, `orca-glass.css must NOT contain non-existent selector: ${removed}`);
  }
});

test('Gate 2.6 (P0-3, P2-1, P2-2): Real Orca agentStatus paneKey schema, metadata packet ignore, transient clear, sym="q" on all 5 mascots, and real PetOverlay detection', async () => {
  const clock = createVirtualClock(1000);
  const { doc, win, body } = createMiniDom(clock, { width: 1600, height: 1000, dpr: 1.6 });

  // Override getSnapshot to return real Orca v1.4.287 Array of paneKey objects
  win.api.agentStatus.getSnapshot = async () => [
    { paneKey: 'wt1:paneA', state: 'working', connectionId: 'conn-1' },
  ];

  // Add real Orca PetOverlay structure (<div aria-hidden="true" class="pointer-events-none fixed z-40"><canvas/></div>)
  const petRect = { left: 1480, top: 880, right: 1552, bottom: 952, width: 72, height: 72, x: 1480, y: 880 };
  const petDiv = doc.createElement('div');
  petDiv.setAttribute('aria-hidden', 'true');
  petDiv.setAttribute('class', 'pointer-events-none fixed z-40');
  petDiv.getBoundingClientRect = () => petRect;
  const petCanvas = doc.createElement('canvas');
  petCanvas.getBoundingClientRect = () => petRect;
  petDiv.appendChild(petCanvas);
  body.appendChild(petDiv);
  assert.equal(mascotDockMod.findOrcaPetOverlay(doc), petDiv, 'P2-2: must detect real Orca PetOverlay');

  let liftoffCount = 0;
  const dock = mascotDockMod.mountOrcaMascotDock({
    document: doc,
    window: win,
    dualRig,
    piRig,
    faithful32,
    bgHost: { triggerLiftoffBurst() { liftoffCount += 1; }, setSemantic() {}, triggerTideSwell() {}, disturbPx() {} },
    theme: 'obsidian-dark',
    dockMode: 'corner-dock',
    lineup: 'all5',
    renderMode: 'faithful32',
    autoPlay: false,
  });

  // Flush microtask for getSnapshot()
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(dock.getState().mood, 'working', 'P0-3: getSnapshot() must load paneKey working agent');

  // Second pane enters waiting; metadata-only packets must NOT overwrite working
  win._emitAgentSet({ paneKey: 'wt1:paneB', state: 'waiting', connectionId: 'conn-2' });
  win._emitAgentSet({ paneKey: 'wt1:paneA', providerSessionOnly: true });
  win._emitAgentSet({ paneKey: 'wt1:paneA', programStatusOnly: true });
  assert.equal(dock.getState().mood, 'working', 'P0-3: providerSessionOnly/programStatusOnly must not erase working');

  // Unrecognized object clear must NEVER wipe agentMap
  win._emitAgentClear({ unrecognized: true });
  assert.equal(dock.getState().mood, 'working', 'P0-3: unrecognized clear object must be a safe no-op');

  // Clear paneA only -> paneB (waiting) must survive and drive waiting mood!
  win._emitAgentClear({ paneKey: 'wt1:paneA' });
  assert.equal(dock.getState().mood, 'waiting', 'P0-3: single-pane clear must not wipe paneB');

  // P2-1: Verify dual-mascot-rig renders the '?' layer with sym='q' (7 layers vs 6 with invalid 'qmark')
  const layersWithQ = dualRig.buildClipLayers('clawd', 'peek', 0, { sym: 'q' });
  const layersWithout = dualRig.buildClipLayers('clawd', 'peek', 0, {});
  assert.ok(layersWithQ.length > layersWithout.length, 'P2-1: sym="q" must add question-mark layer on original mascots');

  // Transient clear for conn-2 clears paneB cleanly -> back to idle
  win._emitAgentClear({ transient: true, connectionId: 'conn-2', clearedAt: Date.now() });
  assert.equal(dock.getState().mood, 'idle', 'P0-3: transient clear must clear only matching connectionId');

  // Explicit working -> done on paneKey triggers liftoff burst
  win._emitAgentSet({ paneKey: 'wt2:paneC', state: 'working', connectionId: 'conn-3' });
  win._emitAgentSet({ paneKey: 'wt2:paneC', state: 'done', connectionId: 'conn-3' });
  assert.equal(liftoffCount, 1);

  dock.dispose();
});

test('Gate 2.7 (P1-1 & P1-4): Real Orca theme sync (settings.onChanged + html.dark -> mascotDock) and worker contextlost single-remount deduplication', () => {
  const clock = createVirtualClock(1000);
  const { doc, win, html } = createMiniDom(clock, { width: 1600, height: 1000, dpr: 1.6 });
  html.className = 'light';

  const propagatedThemes = [];
  let workerGlowMounts = 0;
  let capturedWorkerCfg = null;
  const mockWorkerMod = {
    mountManagedGlow(cfg) {
      workerGlowMounts += 1;
      capturedWorkerCfg = cfg;
      return {
        mode: 'worker-webgl2',
        resize() {},
        draw() {},
        clear() {},
        setPaused() {},
        releaseBackingStore() {},
        getBufferSize: () => ({ width: 800, height: 500 }),
        dispose() {},
      };
    },
    mountManagedField() {
      return {
        mode: 'worker-webgl2',
        resize() {},
        draw() {},
        invalidate() {},
        busy: () => false,
        needsDraw: () => false,
        releaseBackingStore() {},
        getBufferSize: () => ({ width: 1200, height: 800 }),
        dispose() {},
      };
    },
  };

  const bg = bgHostMod.mountOrcaBgHost({
    document: doc,
    window: win,
    rippleCore,
    rippleWorker: mockWorkerMod,
    theme: 'auto',
    perfMode: 'balanced',
    allowWorker: true,
    onThemeChange: (t) => propagatedThemes.push(t),
  });

  // Auto theme resolves crystal-light from html.className = 'light'
  assert.equal(bg.getStats().theme, 'crystal-light');
  assert.equal(html.getAttribute('data-orca-prism-theme'), 'crystal-light');

  // P1-1: Orca settings.onChanged switches to dark + warm pluginAppThemeDark
  win._emitSettings({ theme: 'dark', pluginAppThemeDark: 'local.obsidian-prism-orca:obsidian-prism-warm-dark' });
  assert.equal(bg.getStats().theme, 'warm-dark');
  assert.equal(html.getAttribute('data-orca-prism-theme'), 'warm-dark');
  assert.equal(propagatedThemes.at(-1), 'warm-dark');

  // P1-1: Real Orca Tailwind class strategy (<html class="native-shell dark"> -> <html class="native-shell"> without .light class!)
  html.className = 'native-shell dark';
  const htmlMo = win._mutationObservers.find((m) => m.target === html);
  assert.ok(htmlMo, 'html.class MutationObserver must exist');
  htmlMo.trigger();
  assert.equal(bg.getStats().theme, 'warm-dark');
  html.className = 'native-shell';
  win._emitSettings({ theme: 'system', pluginAppThemeLight: 'local.obsidian-prism-orca:obsidian-prism-light' });
  htmlMo.trigger();
  assert.equal(bg.getStats().theme, 'crystal-light', 'P1-1: removing .dark from <html class="native-shell"> must flip to light theme');
  assert.equal(propagatedThemes.at(-1), 'crystal-light');

  // P1-4: Simulate ripple-worker calling onFallbackDone AND onContextLost({ fromWorker: true }) -> single fallback mount (not double!)
  assert.equal(workerGlowMounts, 1);
  const origMountGlow = rippleCore.mountBrandHorizonGlow;
  let mainThreadGlowMounts = 0;
  rippleCore.mountBrandHorizonGlow = (...args) => {
    mainThreadGlowMounts += 1;
    return origMountGlow(...args);
  };
  try {
    capturedWorkerCfg.onFallbackDone('contextlost');
    capturedWorkerCfg.onContextLost({ reason: 'contextlost', fromWorker: true });
    assert.equal(mainThreadGlowMounts, 1, 'P1-4: worker contextlost must remount main-thread fallback strictly ONCE, not twice');
  } finally {
    rippleCore.mountBrandHorizonGlow = origMountGlow;
  }

  bg.dispose();
});

test('Gate 2.8 (Stage 10 R16 P2-5): Canonical utf8Bytes & stat-signature memoization cache in buildCompanionBundle()', () => {
  bundleMod.clearBundleCache();

  // 1) Initial cold build populates cache and exposes canonical utf8Bytes === Buffer.byteLength(source, 'utf8')
  const baseCfg = { dockMode: 'ecosystem', theme: 'obsidian-dark' };
  const b1 = bundleMod.buildCompanionBundle(baseCfg, { rootDir: ROOT });
  const expectedUtf8 = Buffer.byteLength(b1.source, 'utf8');
  assert.equal(b1.utf8Bytes, expectedUtf8, 'utf8Bytes must equal Buffer.byteLength(source, "utf8")');
  assert.equal(b1.bytes, expectedUtf8, 'bytes must match canonical utf8Bytes');
  assert.ok(b1.utf8Bytes > 100000, `Expected full bundle utf8Bytes > 100KB, got ${b1.utf8Bytes}`);
  assert.deepEqual(bundleMod.getBundleCacheStats(), { hits: 0, misses: 1, size: 1 });

  // 2) Repeated identical build hits stat-cache with ZERO fs.readFileSync disk reads & returns shallow clone
  const origReadFileSync = fs.readFileSync;
  let readCalls = 0;
  fs.readFileSync = (...args) => {
    readCalls += 1;
    return origReadFileSync.apply(fs, args);
  };
  let b2;
  let b3;
  let b4;
  try {
    b2 = bundleMod.buildCompanionBundle(baseCfg, { rootDir: ROOT });
    assert.equal(readCalls, 0, `Stat-cache hit must execute 0 fs.readFileSync calls, got ${readCalls}`);
    assert.equal(b2.contentHash, b1.contentHash);
    assert.equal(b2.utf8Bytes, b1.utf8Bytes);
    assert.equal(b2.source, b1.source);
    assert.notEqual(b2, b1, 'Cached bundle return must be a shallow clone');
    assert.notEqual(b2.config, b1.config, 'Cached bundle config must be cloned to prevent caller mutation');
    b2.config.theme = 'mutated-by-caller';
    const b2Check = bundleMod.buildCompanionBundle(baseCfg, { rootDir: ROOT });
    assert.equal(b2Check.config.theme, 'obsidian-dark', 'Caller mutation must not corrupt cached bundle');
    assert.equal(bundleMod.getBundleCacheStats().hits, 2);

    // 3) noCache: true bypasses cache, re-reads all sources, and matches identical contentHash & utf8Bytes
    b3 = bundleMod.buildCompanionBundle(baseCfg, { rootDir: ROOT, noCache: true });
    assert.ok(readCalls >= 15, `noCache: true must re-read runtime sources (>=15 reads), got ${readCalls}`);
    assert.equal(b3.contentHash, b1.contentHash);
    assert.equal(b3.utf8Bytes, b1.utf8Bytes);

    // 4) Config change MUST miss cache (zero stale config hit!)
    const readsBeforeCfgChange = readCalls;
    b4 = bundleMod.buildCompanionBundle({ dockMode: 'ecosystem', theme: 'crystal-light' }, { rootDir: ROOT });
    assert.ok(readCalls > readsBeforeCfgChange, 'Config change must bypass previous config cache entry');
    assert.equal(b4.config.theme, 'crystal-light');
    assert.equal(b4.contentHash, b1.contentHash);
    assert.notEqual(b4.source, b1.source);
    assert.equal(b4.utf8Bytes, Buffer.byteLength(b4.source, 'utf8'));
  } finally {
    fs.readFileSync = origReadFileSync;
  }

  // 5) Hot-reload invalidation: modifying a single source file size/mtime in an isolated temp root invalidates cache immediately
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-bundle-cache-'));
  try {
    for (const [, segs] of bundleMod.RUNTIME_SOURCE_SPECS) {
      const srcPath = path.join(ROOT, ...segs);
      const dstPath = path.join(tmpRoot, ...segs);
      fs.mkdirSync(path.dirname(dstPath), { recursive: true });
      fs.copyFileSync(srcPath, dstPath);
    }
    fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(tmpRoot, 'package.json'));

    const t1 = bundleMod.buildCompanionBundle(baseCfg, { rootDir: tmpRoot });
    const hitsBefore = bundleMod.getBundleCacheStats().hits;
    const t2 = bundleMod.buildCompanionBundle(baseCfg, { rootDir: tmpRoot });
    assert.equal(bundleMod.getBundleCacheStats().hits, hitsBefore + 1);
    assert.equal(t2.contentHash, t1.contentHash);

    // Edit one temp runtime file (changes size & mtimeMs) -> cache MUST miss and emit updated contentHash!
    const tmpCss = path.join(tmpRoot, 'src', 'runtime', 'orca-glass.css');
    fs.appendFileSync(tmpCss, '\n/* hot-reload-probe */\n', 'utf8');
    const futureSec = Date.now() / 1000 + 10;
    fs.utimesSync(tmpCss, futureSec, futureSec);

    const t3 = bundleMod.buildCompanionBundle(baseCfg, { rootDir: tmpRoot });
    assert.notEqual(t3.contentHash, t1.contentHash, 'Modified source file must invalidate stat-cache immediately');
    assert.equal(t3.utf8Bytes, Buffer.byteLength(t3.source, 'utf8'));
    assert.ok(t3.utf8Bytes > t1.utf8Bytes);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    bundleMod.clearBundleCache();
  }
});

test('Gate 2.9 (Stage 12 + Item 41): Smooth non-stuttering calm/active/typing pacing (~16-20fps during typing, 0 freeze, 500ms recovery), calm glow skip & 0 listener leaks', () => {
  // 1) Verify smooth non-pausing pacing constants
  assert.equal(bgHostMod.ACTIVE_MIN_GAP_MS, 33);
  assert.equal(bgHostMod.CALM_IDLE_GAP_MS, 50);
  assert.equal(bgHostMod.ECO_CALM_GAP_MS, 96);
  assert.equal(bgHostMod.TYPING_YIELD_MS, 500);
  assert.equal(bgHostMod.TYPING_YIELD_GAP_MS, 60);
  assert.equal(bgHostMod.LOTUS_TYPING_GAP_MS, 56);
  assert.equal(bgHostMod.LOTUS_BALANCED_DPR_CAP, 0.85);

  const clock = createVirtualClock(1000);
  const { doc, win } = createMiniDom(clock, { width: 1600, height: 1000, dpr: 1.6 });

  let glowDrawCalls = 0;
  let fieldDrawCalls = 0;
  const trackingWorker = {
    mountManagedGlow: () => ({
      mode: 'worker-webgl2',
      resize() {},
      draw() { glowDrawCalls += 1; },
      clear() {},
      setPaused() {},
      releaseBackingStore() {},
      getBufferSize: () => ({ width: 1040, height: 650 }),
      getStats: () => ({ postMessageCount: glowDrawCalls }),
      dispose() {},
    }),
    mountManagedField: () => ({
      mode: 'worker-webgl2',
      resize() {},
      draw() { fieldDrawCalls += 1; },
      invalidate() {},
      busy: () => false,
      needsDraw: () => true,
      releaseBackingStore() {},
      getBufferSize: () => ({ width: 1600, height: 1000 }),
      dispose() {},
    }),
  };

  const bg = bgHostMod.mountOrcaBgHost({
    document: doc,
    window: win,
    rippleCore,
    rippleWorker: trackingWorker,
    theme: 'obsidian-dark',
    perfMode: 'balanced',
    allowWorker: true,
  });

  // 2) Advance past 1400ms intro into calm idle -> verify smooth ~18-22fps field + redundant glow skip savings!
  clock.advance(1600, 16);
  const calmFieldBefore = fieldDrawCalls;
  const calmGlowBefore = glowDrawCalls;
  const calmSkipsBefore = bg.getStats().glowSkips;
  clock.advance(1000, 16);
  const calmFieldFps = fieldDrawCalls - calmFieldBefore;
  const calmGlowFps = glowDrawCalls - calmGlowBefore;
  const calmGlowSkips = bg.getStats().glowSkips - calmSkipsBefore;
  assert.ok(calmFieldFps >= 17 && calmFieldFps <= 23, `Balanced calm idle should pace ~20fps (50ms gap), got ${calmFieldFps}fps`);
  assert.ok(calmGlowSkips > 0 && calmGlowFps < calmFieldFps,
    `Calm idle must skip redundant glow redraws (<64ms gap): field=${calmFieldFps}, glow=${calmGlowFps}, skips=${calmGlowSkips}`);

  // 3) Chinese IME compositionstart / compositionupdate / keydown triggers smooth ~16fps typing pace WITHOUT pausing or 10fps stutter!
  assert.equal(bg.getStats().typingYieldActive, false);
  assert.equal(bg.getStats().typingYieldCount, 0);

  doc.dispatchEvent('compositionstart', {});
  assert.equal(bg.getStats().typingYieldActive, true, 'compositionstart must activate typing-yield immediately');
  assert.equal(bg.getStats().typingYieldCount, 1);
  assert.equal(bg.getStats().wheelFrozen, false, 'Typing yield must NOT freeze wheel scrolling');

  const typingDrawsBefore = bg.getStats().drawCalls;
  // Simulate 1000ms of active IME typing (keydown / compositionupdate / input every 125ms)
  for (let i = 0; i < 8; i += 1) {
    clock.advance(125, 16);
    doc.dispatchEvent(i % 2 === 0 ? 'compositionupdate' : 'keydown', {});
  }
  const typingDrawsPerSec = bg.getStats().drawCalls - typingDrawsBefore;
  assert.ok(
    typingDrawsPerSec >= 13 && typingDrawsPerSec <= 20,
    `Typing yield must smoothly pace background at ~16fps (13..20fps, never freezing or jerky 10fps), got ${typingDrawsPerSec}fps`
  );
  assert.equal(bg.getStats().typingYieldActive, true, 'Typing yield must remain active during sustained typing');

  // 4) After 500ms quiet window, typing-yield expires and calm ambient pacing (~20fps) recovers smoothly!
  clock.advance(550, 16);
  assert.equal(bg.getStats().typingYieldActive, false, 'Typing yield must expire cleanly after 500ms');
  const recoveredBefore = bg.getStats().drawCalls;
  clock.advance(1000, 16);
  const recoveredFps = bg.getStats().drawCalls - recoveredBefore;
  assert.ok(recoveredFps >= 17 && recoveredFps <= 23, `Post-typing pacing must smoothly recover to ~20fps, got ${recoveredFps}fps`);

  // 5) Quality mode ignores typing-yield throttling
  bg.setPerfMode('quality');
  doc.dispatchEvent('input', {});
  assert.equal(bg.getStats().typingYieldActive, false, 'quality perfMode must not enter typing-yield throttle');
  bg.setPerfMode('balanced');

  // 6) Clean dispose leaks 0 listeners across win, doc (including keydown/compositionstart/compositionupdate/input!), and IPC
  bg.dispose();
  assert.equal(win.listenerCount(), 0, '0 window listeners leaked after bg.dispose()');
  assert.equal(doc.listenerCount(), 0, '0 document listeners leaked after bg.dispose() (including IME/keyboard listeners)');
  assert.equal(win._ipcSubscriberCounts(), 0, '0 IPC listeners leaked after bg.dispose()');
});
