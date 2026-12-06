// Stage 15 Gates: Native Visual Control Center (Settings -> Appearance + Status-Bar Quick Popover),
// Visual Standby vs Full Zero-Residue Teardown, Zero-Port Bidirectional Sync, Pure-Node Launcher .lnk & --exit-with-orca Daemon
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { OrcaCompanionDaemon, DAEMON_PID_FILENAME } from '../../src/daemon/orca-companion-daemon.mjs';
import { runInstall } from '../../cli/install.mjs';
import { runUninstall } from '../../cli/uninstall.mjs';
import { runStatus } from '../../cli/status.mjs';
import { runToggle } from '../../cli/toggle.mjs';
import { runLaunchOrca } from '../../cli/launch-orca.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const settingsUiMod = require(path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const configStore = require(path.join(ROOT, 'src', 'config', 'companion-config.cjs'));
const orcaLnk = require(path.join(ROOT, 'src', 'platform', 'orca-lnk.cjs'));
const orcaCdp = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));

function sha256Buf(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
}

function sha256File(filePath) {
  return sha256Buf(fs.readFileSync(filePath));
}

// --- Minimal RFC 6455 loopback mock CDP server (zero external deps) ---
function encodeWsTextFrame(str) {
  const payload = Buffer.from(str, 'utf8');
  const len = payload.length;
  let hdr;
  if (len < 126) hdr = Buffer.from([0x81, len]);
  else if (len < 65536) { hdr = Buffer.alloc(4); hdr[0] = 0x81; hdr[1] = 126; hdr.writeUInt16BE(len, 2); }
  else { hdr = Buffer.alloc(10); hdr[0] = 0x81; hdr[1] = 127; hdr.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([hdr, payload]);
}

function createWsFrameDecoder(onMessage) {
  let buf = Buffer.alloc(0);
  return (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let payloadLen = buf[1] & 0x7f;
      let offset = 2;
      if (payloadLen === 126) { if (buf.length < 4) return; payloadLen = buf.readUInt16BE(2); offset = 4; }
      else if (payloadLen === 127) { if (buf.length < 10) return; payloadLen = Number(buf.readBigUInt64BE(2)); offset = 10; }
      const maskLen = masked ? 4 : 0;
      if (buf.length < offset + maskLen + payloadLen) return;
      const maskKey = masked ? buf.subarray(offset, offset + 4) : null;
      const data = Buffer.from(buf.subarray(offset + maskLen, offset + maskLen + payloadLen));
      buf = buf.subarray(offset + maskLen + payloadLen);
      if (masked && maskKey) for (let i = 0; i < data.length; i += 1) data[i] ^= maskKey[i % 4];
      if (opcode === 0x8) return;
      if (opcode === 0x1) onMessage(data.toString('utf8'));
    }
  };
}

function createRichDomEnv() {
  const winListeners = new Map();
  const docListeners = new Map();
  const bindMap = (m) => ({
    addEventListener(t, fn) { if (!m.has(t)) m.set(t, new Set()); m.get(t).add(fn); },
    removeEventListener(t, fn) { m.get(t)?.delete(fn); },
    dispatch(t, ev) { for (const fn of [...(m.get(t) || [])]) fn(ev); },
    count() { let n = 0; for (const s of m.values()) n += s.size; return n; },
  });
  const wL = bindMap(winListeners);
  const dL = bindMap(docListeners);

  const mkEl = (tag) => {
    const attrs = new Map();
    const children = [];
    const listeners = new Map();
    const datasetProxy = new Proxy({}, {
      get(_t, prop) {
        const attrName = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
        return attrs.get(attrName);
      },
      set(_t, prop, val) {
        const attrName = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
        attrs.set(attrName, String(val));
        return true;
      },
    });
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      get ownerDocument() { return document; },
      id: '',
      className: '',
      type: '',
      value: '',
      title: '',
      style: {},
      dataset: datasetProxy,
      width: 0,
      height: 0,
      paused: false,
      parentNode: null,
      children,
      _ownText: '',
      get textContent() {
        if (children.length === 0) return this._ownText;
        return this._ownText + children.map((c) => c.textContent || '').join('');
      },
      set textContent(v) {
        for (const c of children) c.parentNode = null;
        children.length = 0;
        this._ownText = String(v ?? '');
      },
      pause() { this.paused = true; },
      play() { this.paused = false; return Promise.resolve(); },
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
      replaceChildren(...nodes) {
        this._ownText = '';
        for (const c of children) c.parentNode = null;
        children.length = 0;
        for (const n of nodes) this.appendChild(n);
      },
      remove() {
        if (!this.parentNode) return;
        const i = this.parentNode.children.indexOf(this);
        if (i >= 0) this.parentNode.children.splice(i, 1);
        this.parentNode = null;
      },
      contains(target) {
        if (target === this) return true;
        for (const c of children) if (c.contains(target)) return true;
        return false;
      },
      attachShadow() { const sr = mkEl('#shadow'); this.shadowRoot = sr; return sr; },
      addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
      removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
      dispatchEvent(ev) {
        const e = { target: this, defaultPrevented: false, stopPropagation() {}, preventDefault() { this.defaultPrevented = true; }, ...(ev || {}) };
        for (const fn of [...(listeners.get(e.type) || [])]) fn(e);
        return !e.defaultPrevented;
      },
      click() { this.dispatchEvent({ type: 'click' }); },
      getBoundingClientRect: () => ({ left: 100, top: 100, right: 900, bottom: 700, width: 800, height: 600, x: 100, y: 100 }),
      closest: () => null,
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const parts = String(sel || '').split(',').map((s) => s.trim()).filter(Boolean);
        const matchAtom = (n, atom) => {
          if (atom === '.theme-background-video video') return n.tagName === 'VIDEO' && n.parentNode?.className?.includes('theme-background-video');
          // Support simple tag + [attr] combinations e.g. button[aria-current="page"], [role="tab"][aria-selected="true"]
          const mTag = /^([a-zA-Z0-9_-]+)/.exec(atom);
          let rest = atom;
          if (mTag) {
            if (n.tagName !== mTag[1].toUpperCase()) return false;
            rest = rest.slice(mTag[1].length);
          }
          if (rest.startsWith('#')) return n.id === rest.slice(1);
          if (rest.startsWith('.')) return String(n.className || '').split(/\s+/).includes(rest.slice(1));
          const attrRe = /\[([^=\]]+)(?:="([^"]*)")?\]/g;
          let matchedAnyAttr = false;
          let am;
          while ((am = attrRe.exec(rest)) !== null) {
            matchedAnyAttr = true;
            if (!n.hasAttribute(am[1])) return false;
            if (am[2] !== undefined && n.getAttribute(am[1]) !== am[2]) return false;
          }
          if (matchedAnyAttr) return true;
          return Boolean(mTag && rest === '');
        };
        const walk = (n) => {
          for (const c of n.children) {
            if (parts.some((p) => matchAtom(c, p))) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
      getContext(type) {
        if (type === '2d') {
          return { imageSmoothingEnabled: false, fillStyle: '#000', clearRect() {}, fillRect() {}, drawImage() {}, fillText() {}, setTransform() {} };
        }
        return null;
      },
    };
    return el;
  };

  const html = mkEl('html');
  html.className = 'native-shell dark';
  const head = mkEl('head');
  const body = mkEl('body');
  html.appendChild(head);
  html.appendChild(body);

  // Realistic Orca host video + status bar
  const videoWrap = mkEl('div');
  videoWrap.className = 'theme-background-video';
  const hostVideo = mkEl('video');
  hostVideo.paused = false;
  videoWrap.appendChild(hostVideo);
  body.appendChild(videoWrap);

  const rootDiv = mkEl('div');
  rootDiv.id = 'root';
  body.appendChild(rootDiv);

  const statusBar = mkEl('div');
  statusBar.setAttribute('data-orca-status-bar', '');
  const usageArea = mkEl('div');
  usageArea.setAttribute('data-usage-area', '');
  usageArea.textContent = '设置用量跟踪';
  const rightCluster = mkEl('div');
  rightCluster.textContent = '0';
  statusBar.appendChild(usageArea);
  statusBar.appendChild(rightCluster);
  rootDiv.appendChild(statusBar);

  const document = {
    hidden: false,
    readyState: 'complete',
    activeElement: null,
    documentElement: html,
    head,
    body,
    createElement: mkEl,
    createElementNS: (_ns, tag) => mkEl(tag),
    createDocumentFragment: () => mkEl('#fragment'),
    getElementById(id) {
      const find = (n) => {
        if (n.id === id) return n;
        for (const c of n.children) { const r = find(c); if (r) return r; }
        return null;
      };
      return find(html);
    },
    querySelector: (sel) => html.querySelector(sel),
    querySelectorAll: (sel) => html.querySelectorAll(sel),
    addEventListener: dL.addEventListener,
    removeEventListener: dL.removeEventListener,
  };

  const sandbox = {
    console, Math, Date, Object, Array, Map, Set, WeakMap, WeakSet, Promise, JSON, Number, String, Boolean,
    Uint8Array, Int32Array, Float32Array,
    performance: { now: () => Date.now() },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    setInterval: () => 0,
    clearInterval: () => {},
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    innerWidth: 1600,
    innerHeight: 1000,
    devicePixelRatio: 1.5,
    document,
    addEventListener: wL.addEventListener,
    removeEventListener: wL.removeEventListener,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  document.defaultView = sandbox;
  const ctx = vm.createContext(sandbox);

  return {
    ctx, sandbox, document, html, body, rootDiv, statusBar, rightCluster, hostVideo,
    dispatchDoc: dL.dispatch,
    winListenerCount: () => wL.count(),
    docListenerCount: () => dL.count(),
    evaluate(expr) { return vm.runInContext(expr, ctx); },
    mountSettingsPane(tabLabel = '外观') {
      const prev = document.getElementById('mock-settings-pane');
      if (prev) prev.remove();
      const pane = mkEl('div');
      pane.id = 'mock-settings-pane';
      const navBtn = mkEl('button');
      navBtn.setAttribute('aria-current', 'page');
      navBtn.setAttribute('data-current', 'true');
      navBtn.textContent = tabLabel;
      pane.appendChild(navBtn);

      const sec = mkEl('section');
      const titleBox = mkEl('div');
      const h1 = mkEl('h1');
      h1.textContent = tabLabel;
      titleBox.appendChild(h1);
      sec.appendChild(titleBox);

      const nativeGroup = mkEl('div');
      const h3 = mkEl('h3');
      h3.setAttribute('data-settings-group-heading', '');
      h3.textContent = tabLabel === 'Appearance' ? 'Interface' : '界面';
      nativeGroup.appendChild(h3);
      sec.appendChild(nativeGroup);

      pane.appendChild(sec);
      rootDiv.appendChild(pane);
      return { pane, navBtn, sec, nativeGroup };
    },
  };
}

async function startMockCdp(vmPageOrList, opts = {}) {
  const pageList = Array.isArray(vmPageOrList) ? vmPageOrList : [vmPageOrList];
  const pageById = new Map();
  pageList.forEach((p, idx) => pageById.set(`orca-main-${idx + 1}`, p));
  const newDocScripts = new Map();
  let seq = 1;
  const sockets = new Set();
  const state = { hasTargets: opts.initialTargets !== false };

  const server = http.createServer((req, res) => {
    const addr = server.address();
    if (req.url === '/json/version') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ Browser: 'Electron/45.4.1', 'User-Agent': 'Orca/1.4.287' }));
      return;
    }
    if (req.url === '/json/list') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      const list = state.hasTargets
        ? pageList.map((_p, idx) => {
            const id = `orca-main-${idx + 1}`;
            return {
              id,
              type: 'page',
              title: idx === 0 ? 'Orca' : `Orca ${idx + 1}`,
              url: 'file:///C:/Users/Test/AppData/Local/Programs/orca/resources/app.asar.unpacked/out/renderer/index.html',
              webSocketDebuggerUrl: `ws://127.0.0.1:${addr.port}/devtools/page/${id}`,
            };
          })
        : [];
      res.end(JSON.stringify(list));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.on('upgrade', (req, socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    const urlPath = String(req.url || '');
    const idMatch = urlPath.match(/\/devtools\/page\/([^/?]+)/);
    const targetPage = (idMatch && pageById.get(idMatch[1])) || pageList[0];
    const key = req.headers['sec-websocket-key'];
    const accept = crypto.createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    socket.on('data', createWsFrameDecoder((text) => {
      const msg = JSON.parse(text);
      const reply = (p) => socket.write(encodeWsTextFrame(JSON.stringify({ id: msg.id, ...p })));
      if (msg.method === 'Page.enable' || msg.method === 'Runtime.enable') reply({ result: {} });
      else if (msg.method === 'Page.addScriptToEvaluateOnNewDocument') {
        const id = String(seq++);
        newDocScripts.set(id, msg.params?.source || '');
        reply({ result: { identifier: id } });
      } else if (msg.method === 'Page.removeScriptToEvaluateOnNewDocument') {
        newDocScripts.delete(String(msg.params?.identifier || ''));
        reply({ result: {} });
      } else if (msg.method === 'Runtime.evaluate') {
        try { reply({ result: { result: { value: targetPage.evaluate(msg.params?.expression || '') } } }); }
        catch (err) { reply({ result: { exceptionDetails: { text: String(err?.message || err) } } }); }
      } else {
        reply({ error: { message: 'Unsupported' } });
      }
    }));
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    port: server.address().port,
    state,
    newDocScripts,
    async close() {
      for (const s of sockets) try { s.destroy(); } catch {}
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test('Stage 15.1: Native Settings -> Appearance card mounts in CN & EN, stays idempotent, and cleanly unmounts on tab switch', () => {
  const env = createRichDomEnv();
  const patches = [];
  const ui = settingsUiMod.mountOrcaSettingsUi({
    document: env.document,
    window: env.sandbox,
    config: configStore.DEFAULT_CONFIG,
    onConfigChange: (patch, meta) => patches.push({ patch, meta }),
  });

  try {
    // Initially Settings is closed -> card must NOT be mounted
    assert.equal(env.document.getElementById(settingsUiMod.CARD_ID), null);

    // 1) Open Settings -> Chinese 外观
    const cnPane = env.mountSettingsPane('外观');
    ui.rescan();
    const cardCn = env.document.getElementById(settingsUiMod.CARD_ID);
    assert.ok(cardCn, 'Card must mount inside Chinese 外观 Settings section');
    assert.equal(cardCn.parentNode, cnPane.sec);
    assert.equal(cnPane.sec.children.indexOf(cardCn), 1, 'Card must mount right after Appearance heading before native 界面 group');

    // Idempotent rescans must NEVER create duplicates
    ui.rescan();
    ui.rescan();
    assert.equal(env.document.querySelectorAll(`#${settingsUiMod.CARD_ID}`).length, 1);

    // Click master switch & theme card -> emits clean config patches
    const masterSw = cardCn.querySelector('button[data-op-control="enabled"]');
    assert.ok(masterSw);
    masterSw.click();
    assert.equal(patches.at(-1).patch.enabled, false);
    assert.equal(cardCn.dataset.enabled, 'false');

    // Re-enable and pick Crystal Light
    masterSw.click();
    assert.equal(patches.at(-1).patch.enabled, true);
    const crystalBtn = cardCn.querySelector('button[data-theme-id="crystal-light"]');
    assert.ok(crystalBtn);
    crystalBtn.click();
    assert.equal(patches.at(-1).patch.theme, 'crystal-light');

    // 2) Switch Settings tab to 通用 -> card MUST cleanly unmount!
    env.mountSettingsPane('通用');
    ui.rescan();
    assert.equal(env.document.getElementById(settingsUiMod.CARD_ID), null, 'Switching away from Appearance must unmount card');

    // 3) Switch Settings tab to English Appearance -> card MUST re-mount cleanly!
    const enPane = env.mountSettingsPane('Appearance');
    ui.rescan();
    const cardEn = env.document.getElementById(settingsUiMod.CARD_ID);
    assert.ok(cardEn, 'Card must also mount inside English Appearance Settings section');
    assert.equal(cardEn.parentNode, enPane.sec);
  } finally {
    ui.dispose();
  }
  assert.equal(env.document.getElementById(settingsUiMod.CARD_ID), null);
  assert.equal(env.document.getElementById(settingsUiMod.STYLE_ID), null);
});

test('Stage 15.2: Bottom status-bar trigger & Quick Popover open/close, Escape, outside click & zero focus theft', () => {
  const env = createRichDomEnv();
  const patches = [];
  const ui = settingsUiMod.mountOrcaSettingsUi({
    document: env.document,
    window: env.sandbox,
    config: configStore.DEFAULT_CONFIG,
    onConfigChange: (patch) => patches.push(patch),
  });

  try {
    const trigger = env.document.getElementById(settingsUiMod.TRIGGER_ID);
    assert.ok(trigger, 'Status-bar trigger must mount inside [data-orca-status-bar]');
    assert.equal(trigger.parentNode, env.statusBar);
    assert.ok(env.statusBar.children.indexOf(trigger) < env.statusBar.children.indexOf(env.rightCluster));

    // mousedown on trigger prevents focus theft from chat composer!
    const mdAllowed = trigger.dispatchEvent({ type: 'mousedown' });
    assert.equal(mdAllowed, false, 'mousedown on status-bar trigger must call preventDefault() to preserve composer focus');

    // Click opens popover
    trigger.click();
    assert.equal(ui.isPopoverOpen(), true);
    const pop = env.document.getElementById(settingsUiMod.POPOVER_ID);
    assert.ok(pop, 'Quick popover must open on trigger click');

    // Toggle theme inside popover
    const warmBtn = pop.querySelector('button[data-theme-id="warm-dark"]');
    assert.ok(warmBtn);
    warmBtn.click();
    assert.equal(patches.at(-1).theme, 'warm-dark');

    // Escape closes popover cleanly
    env.dispatchDoc('keydown', { key: 'Escape' });
    assert.equal(ui.isPopoverOpen(), false);
    assert.equal(env.document.getElementById(settingsUiMod.POPOVER_ID), null);

    // Re-open & outside pointerdown closes popover cleanly
    trigger.click();
    assert.equal(ui.isPopoverOpen(), true);
    env.dispatchDoc('pointerdown', { target: env.rootDiv });
    assert.equal(ui.isPopoverOpen(), false);
    assert.equal(env.document.getElementById(settingsUiMod.POPOVER_ID), null);
  } finally {
    ui.dispose();
  }
  assert.equal(env.document.getElementById(settingsUiMod.TRIGGER_ID), null);
  assert.equal(env.winListenerCount(), 0);
  assert.equal(env.docListenerCount(), 0);
});

test('Stage 15.3 & 15.4: Bidirectional UI -> Daemon -> Disk sync, Visual Standby (enabled:false) vs Full Zero-Residue Teardown', async () => {
  const tmpStateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-s15-sync-'));
  const env = createRichDomEnv();
  env.mountSettingsPane('外观');
  const mock = await startMockCdp(env);

  try {
    const daemon = new OrcaCompanionDaemon({
      rootDir: tmpStateDir,
      port: mock.port,
      unrefTimer: true,
      bundleBuilder: {
        buildCompanionBundle: (cfg) => bundleMod.buildCompanionBundle(cfg, { rootDir: ROOT }),
        buildConfigApplyExpression: bundleMod.buildConfigApplyExpression,
        buildTeardownExpression: bundleMod.buildTeardownExpression,
      },
    });

    // 1) Initial sync injects active companion + Settings UI
    const r1 = await daemon.syncOnce();
    assert.equal(r1.ok, true);
    assert.equal(r1.injected, 1);
    assert.equal(env.html.getAttribute('data-orca-prism'), '1');
    assert.ok(env.document.getElementById('orca-prism-bg-root'));
    assert.ok(env.document.getElementById('orca-prism-glass'));
    assert.ok(env.document.getElementById('orca-prism-mascot-host'));
    assert.ok(env.document.getElementById(settingsUiMod.CARD_ID));
    assert.ok(env.document.getElementById(settingsUiMod.TRIGGER_ID));

    // 2) User clicks Crystal Light & master OFF directly in Settings -> Appearance card!
    env.document.getElementById(settingsUiMod.CARD_ID).querySelector('button[data-theme-id="crystal-light"]').click();
    env.document.getElementById(settingsUiMod.CARD_ID).querySelector('button[data-op-control="enabled"]').click();

    // Immediately enters Visual Standby (0ms visual feedback!)
    assert.equal(env.document.getElementById('orca-prism-bg-root'), null, 'Standby must dispose bgHost');
    assert.equal(env.document.getElementById('orca-prism-glass'), null, 'Standby must remove glass CSS');
    assert.equal(env.document.getElementById('orca-prism-mascot-host'), null, 'Standby must dispose mascotDock');
    assert.equal(env.html.hasAttribute('data-orca-prism'), false, 'Standby must clear data-orca-prism attrs');
    assert.equal(env.hostVideo.paused, false, 'Standby must restore host video');
    assert.ok(env.document.getElementById(settingsUiMod.CARD_ID), 'Standby MUST keep Settings Appearance card mounted!');
    assert.ok(env.document.getElementById(settingsUiMod.TRIGGER_ID), 'Standby MUST keep status-bar trigger mounted!');
    assert.equal(env.sandbox.__orcaPrismSettingsIntent.pending, true);

    // 3) Next daemon.syncOnce() persists UI intent to .companion-config.json and acks it!
    const r2 = await daemon.syncOnce();
    assert.equal(r2.persistedIntents, 1);
    assert.equal(r2.standby, true);
    const saved = configStore.readCompanionConfig(tmpStateDir);
    assert.equal(saved.enabled, false);
    assert.equal(saved.theme, 'crystal-light');
    assert.equal(env.sandbox.__orcaPrismSettingsIntent.pending, false, 'Daemon must ack persisted UI intent');

    // 4) External CLI toggle (--enable --theme warm-dark) pushes down cleanly to UI & restores visuals!
    await new Promise((r) => setTimeout(r, 80));
    await runToggle({ stateDir: tmpStateDir, port: mock.port, patch: { enabled: true, theme: 'warm-dark' } });
    await daemon.syncOnce();
    assert.equal(env.html.getAttribute('data-orca-prism'), '1');
    assert.equal(env.html.getAttribute('data-orca-prism-theme'), 'warm-dark');
    assert.ok(env.document.getElementById('orca-prism-bg-root'));
    assert.ok(env.document.getElementById('orca-prism-mascot-host'));
    assert.equal(env.document.getElementById(settingsUiMod.CARD_ID).dataset.enabled, 'true');

    // 5) Full Uninstall / Teardown leaves 0 nodes, 0 styles, 0 listeners, 0 intents, 0 newDocScripts!
    const stopRes = await daemon.stop({ teardown: true });
    assert.equal(stopRes.teardownReports[0].remainingNodes, 0);
    assert.equal(stopRes.teardownReports[0].remainingStyles, 0);
    assert.equal(stopRes.teardownReports[0].htmlAttrCleared, true);
    assert.equal(env.document.getElementById(settingsUiMod.CARD_ID), null);
    assert.equal(env.document.getElementById(settingsUiMod.TRIGGER_ID), null);
    assert.equal(env.document.getElementById(settingsUiMod.STYLE_ID), null);
    assert.equal(env.sandbox.__orcaPrismSettingsIntent, undefined);
    assert.equal(mock.newDocScripts.size, 0);
    assert.equal(env.winListenerCount(), 0);
    assert.equal(env.docListenerCount(), 0);
  } finally {
    await mock.close();
    fs.rmSync(tmpStateDir, { recursive: true, force: true });
  }
});

test('Stage 15.5: Pure-Node MS-SHLLINK with-orca launcher .lnk, legacy upgrade, idempotency, byte-exact rollback & launch-orca.mjs', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-s15-lnk-'));
  const scDir = path.join(tmpDir, 'shortcuts');
  const stateDir = path.join(tmpDir, 'state');
  fs.mkdirSync(scDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });

  try {
    const fakeOrcaExe = path.join(tmpDir, 'Orca.exe');
    fs.writeFileSync(fakeOrcaExe, 'stub');

    // Build a synthetic PropertyStoreDataBlock (0xA0000009) to verify preservation!
    const propStore = Buffer.alloc(32);
    propStore.writeUInt32LE(32, 0);
    propStore.writeUInt32LE(0xa0000009, 4);
    propStore.write('Orca.AppUserModelID', 8, 'latin1');

    // Fixture 1: Pristine Orca.lnk with PropertyStoreDataBlock
    const lnk1 = path.join(scDir, 'Orca.lnk');
    const base1 = orcaLnk.buildSyntheticWindowsLnkBuffer(fakeOrcaExe, '', {
      workingDir: tmpDir,
      iconLocation: fakeOrcaExe,
    });
    // Splice PropertyStoreDataBlock before 4-byte TerminalBlock
    const orig1Buf = Buffer.concat([base1.subarray(0, base1.length - 4), propStore, Buffer.alloc(4)]);
    fs.writeFileSync(lnk1, orig1Buf);
    const orig1Sha = sha256Buf(orig1Buf);

    // Fixture 2: Legacy --args-only patched Orca.lnk (must strip --remote-debugging-port=0 before saving pristine backup!)
    const lnk2 = path.join(scDir, 'Orca Legacy.lnk');
    const pristine2Buf = orcaLnk.buildSyntheticWindowsLnkBuffer(fakeOrcaExe, '--enable-gpu', {
      workingDir: tmpDir,
      iconLocation: fakeOrcaExe,
    });
    const legacyPatched2Buf = orcaLnk.updateWindowsLnkArguments(pristine2Buf, '--enable-gpu --remote-debugging-port=0');
    fs.writeFileSync(lnk2, legacyPatched2Buf);
    const pristine2Sha = sha256Buf(pristine2Buf);

    // 1) Install with default launcherMode='with-orca' (zero-autostart!)
    const inst = await runInstall({
      dryRun: false,
      startDaemon: false,
      shortcutsDir: [scDir],
      stateDir,
      port: 0,
    });
    assert.equal(inst.launcherMode, 'with-orca');
    assert.equal(inst.shortcuts.patched.length, 2);

    const p1 = orcaLnk.readWindowsLnkFileSync(lnk1);
    assert.equal(p1.targetPath.toLowerCase(), orcaLnk.CONHOST_EXE_PATH.toLowerCase());
    assert.ok(p1.arguments.includes('--headless'));
    assert.ok(p1.arguments.includes('launch-orca.mjs'));
    assert.equal(p1.parsed.iconLocation, fakeOrcaExe);
    const p1Buf = fs.readFileSync(lnk1);
    const p1Extra = p1Buf.subarray(p1.parsed.offsets.extraDataStart);
    assert.equal(orcaLnk.extractExtraDataBlocksBySig(p1Extra, 0xa0000009).length, 1, 'PropertyStoreDataBlock must be preserved');

    const p2 = orcaLnk.readWindowsLnkFileSync(lnk2);
    assert.ok(p2.arguments.includes('--enable-gpu'), 'Existing user args must be forwarded cleanly');
    assert.equal(orcaLnk.hasRemoteDebuggingPortSwitch(p2.arguments), false, 'Legacy CDP flag must not be duplicated in launcher args');

    // 2) Status accurately reports with-orca (zero-autostart)
    const st = await runStatus({ stateDir, shortcutsDir: [scDir], port: 0 });
    assert.equal(st.launcher.mode, 'with-orca (zero-autostart)');
    assert.equal(st.shortcuts.launcherShortcuts, 2);

    // 3) Re-running install is 100% idempotent
    const inst2 = await runInstall({ dryRun: false, startDaemon: false, shortcutsDir: [scDir], stateDir, port: 0 });
    assert.equal(inst2.shortcuts.patched.length, 0);
    assert.equal(inst2.shortcuts.alreadyEnabled.length, 2);

    // 4) cli/launch-orca.mjs spawns stock Orca.exe + --exit-with-orca daemon cleanly
    const spawned = [];
    const launchRes = runLaunchOrca({
      stateDir,
      forwardedArgs: ['--enable-gpu'],
      spawn: (cmd, args, opts) => {
        const pid = 41000 + spawned.length;
        spawned.push({ cmd, args, opts, pid });
        return { pid, unref() {} };
      },
    });
    assert.equal(launchRes.ok, true);
    assert.equal(spawned.length, 2);
    assert.equal(spawned[0].cmd, fakeOrcaExe);
    assert.deepEqual(spawned[0].args, ['--remote-debugging-port=0', '--enable-gpu']);
    assert.ok(spawned[1].args.includes('--exit-with-orca'));
    assert.ok(spawned[1].args.includes('--watch-orca-pid'));
    assert.ok(spawned[1].args.includes(String(spawned[0].pid)));

    // 5) Uninstall restores 100% byte-for-byte SHA-256 identical original .lnk files!
    const uninst = await runUninstall({ dryRun: false, shortcutsDir: [scDir], stateDir, port: 0 });
    assert.equal(uninst.shortcuts.restored.length, 2);
    assert.equal(sha256File(lnk1), orig1Sha, 'Orca.lnk must rollback byte-for-byte identical (exact SHA-256)!');
    assert.equal(sha256File(lnk2), pristine2Sha, 'Upgraded legacy Orca.lnk must rollback to pristine byte-exact SHA-256!');
    assert.equal(fs.existsSync(orcaLnk.getPatchedShortcutsFilePath(stateDir)), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Stage 15.6: Daemon --exit-with-orca lifecycle (connected->exit, already-running-Orca safety & cold-start timeout)', async () => {
  const tmp1 = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-s15-ewo-1-'));
  const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-s15-ewo-2-'));
  const env = createRichDomEnv();
  const mock = await startMockCdp(env, { initialTargets: true });

  try {
    // Case A + B: Already-running Orca (dead stub watchOrcaPid=99999999) stays alive while targets>0, then exits cleanly after exitIdleMisses once Orca closes!
    const reasons1 = [];
    const d1 = new OrcaCompanionDaemon({
      rootDir: tmp1,
      port: mock.port,
      exitWithOrca: true,
      watchOrcaPid: 99999999, // dead stub PID simulating second Electron instance handing off to existing window
      exitIdleMisses: 3,
      unrefTimer: true,
      onExitWithOrca: (r) => reasons1.push(r),
      bundleBuilder: {
        buildCompanionBundle: (cfg) => bundleMod.buildCompanionBundle(cfg, { rootDir: ROOT }),
        buildConfigApplyExpression: bundleMod.buildConfigApplyExpression,
        buildTeardownExpression: bundleMod.buildTeardownExpression,
      },
    });
    await d1.start({ registerSignals: false });
    assert.equal(d1.state, 'running', 'Daemon must stay alive when Orca window is open even if stub watchOrcaPid already exited');
    assert.equal(reasons1.length, 0);

    // Simulate Orca closing (0 targets): must tolerate 2 transient misses (e.g. reload) and exit cleanly on miss #3!
    mock.state.hasTargets = false;
    await d1.syncOnce();
    assert.equal(d1.state, 'running');
    await d1.syncOnce();
    assert.equal(d1.state, 'running');
    const lastTick = await d1.syncOnce();
    assert.equal(lastTick.exited, true);
    assert.equal(d1.state, 'stopped');
    assert.deepEqual(reasons1, ['orca_closed']);
    assert.equal(fs.existsSync(path.join(tmp1, DAEMON_PID_FILENAME)), false, '.daemon.pid must be cleaned on exit-with-orca');

    // Case C: Cold-start grace timeout when Orca never opens and watchOrcaPid is dead -> zero orphan daemon!
    const reasons2 = [];
    const d2 = new OrcaCompanionDaemon({
      rootDir: tmp2,
      port: mock.port,
      exitWithOrca: true,
      watchOrcaPid: 99999999,
      startupGraceMs: 220,
      unrefTimer: true,
      onExitWithOrca: (r) => reasons2.push(r),
    });
    await d2.start({ registerSignals: false });
    assert.equal(d2.state, 'running');
    await new Promise((r) => setTimeout(r, 260));
    const timeoutRes = await d2.syncOnce();
    assert.equal(timeoutRes.exited, true);
    assert.equal(d2.state, 'stopped');
    assert.deepEqual(reasons2, ['startup_timeout']);
    assert.equal(fs.existsSync(path.join(tmp2, DAEMON_PID_FILENAME)), false);
  } finally {
    await mock.close();
    fs.rmSync(tmp1, { recursive: true, force: true });
    fs.rmSync(tmp2, { recursive: true, force: true });
  }
});

test('Stage 15.7 (R22 P1-1): Multi-window concurrent UI intents converge across Tick 1 & Tick 2 (0 stale overwrite, 0 split-brain) + <50ms external CLI edit precedence', async () => {
  const tmpStateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-s15b-p1-'));
  const envA = createRichDomEnv();
  const envB = createRichDomEnv();
  envA.mountSettingsPane('外观');
  envB.mountSettingsPane('外观');
  const mock = await startMockCdp([envA, envB]);

  try {
    configStore.writeCompanionConfig(tmpStateDir, { enabled: true, theme: 'obsidian-dark' });
    const daemon = new OrcaCompanionDaemon({
      rootDir: tmpStateDir,
      port: mock.port,
      unrefTimer: true,
      bundleBuilder: {
        buildCompanionBundle: (cfg) => bundleMod.buildCompanionBundle(cfg, { rootDir: ROOT }),
        buildConfigApplyExpression: bundleMod.buildConfigApplyExpression,
        buildTeardownExpression: bundleMod.buildTeardownExpression,
      },
    });
    await daemon.start({ registerSignals: false });
    assert.equal(daemon.sessions.size, 2, 'Both Orca windows must connect');

    // (a) Both windows emit competing UI intents inside the SAME 800ms poll cycle:
    //     Window A is older (warm-dark / enabled:true), Window B is newer (crystal-light / enabled:false)
    const now = Date.now();
    envA.sandbox.__orcaPrismCompanion.applyConfig({ enabled: true, theme: 'warm-dark' }, { fromUi: true, commit: true });
    envA.sandbox.__orcaPrismSettingsIntent.updatedAt = now - 200;
    envB.sandbox.__orcaPrismCompanion.applyConfig({ enabled: false, theme: 'crystal-light' }, { fromUi: true, commit: true });
    envB.sandbox.__orcaPrismSettingsIntent.updatedAt = now - 50;

    // Tick 1: Winning Window B persists to disk, BOTH windows have pending=false, and Window A converges to Window B
    const tick1 = await daemon.syncOnce();
    assert.equal(tick1.persistedIntents, 1);
    const disk1 = configStore.readCompanionConfig(tmpStateDir);
    assert.equal(disk1.enabled, false);
    assert.equal(disk1.theme, 'crystal-light');
    assert.equal(envA.sandbox.__orcaPrismSettingsIntent.pending, false, 'Losing Window A intent must be acked on Tick 1');
    assert.equal(envB.sandbox.__orcaPrismSettingsIntent.pending, false, 'Winning Window B intent must be acked on Tick 1');
    assert.equal(envA.sandbox.__orcaPrismCompanion.getState().config.theme, 'crystal-light');
    assert.equal(envA.sandbox.__orcaPrismCompanion.getState().config.enabled, false);

    // Tick 2 (0 user input): MUST NOT overwrite disk with stale Window A config & MUST stay converged!
    const tick2 = await daemon.syncOnce();
    assert.equal(tick2.persistedIntents, 0, 'Tick 2 must NOT re-persist stale losing intent');
    assert.equal(tick2.updated, 0, 'Tick 2 must stay converged with 0 updates');
    const disk2 = configStore.readCompanionConfig(tmpStateDir);
    assert.equal(disk2.enabled, false);
    assert.equal(disk2.theme, 'crystal-light');
    assert.equal(envA.sandbox.__orcaPrismCompanion.getState().config.theme, 'crystal-light');
    assert.equal(envB.sandbox.__orcaPrismCompanion.getState().config.theme, 'crystal-light');

    // Authoritative applyConfig() in bundle must directly clear any pending local UI intent
    envA.sandbox.__orcaPrismCompanion.applyConfig({ theme: 'alabaster-light' }, { fromUi: true, commit: true });
    assert.equal(envA.sandbox.__orcaPrismSettingsIntent.pending, true);
    envA.sandbox.__orcaPrismCompanion.applyConfig({ theme: 'obsidian-dark', enabled: true });
    assert.equal(envA.sandbox.__orcaPrismSettingsIntent.pending, false, 'Authoritative applyConfig must supersede local pending UI intent');

    // (b) External CLI disk write within <50ms (0ms!) of daemon write MUST beat stale pending UI intent!
    envB.sandbox.__orcaPrismCompanion.applyConfig({ enabled: true, theme: 'warm-dark' }, { fromUi: true, commit: true });
    await daemon.syncOnce(); // Daemon writes warm-dark & updates _lastDiskConfigHash
    // Now Window A creates a stale pending UI intent AND an external CLI immediately edits disk within <50ms (0ms delay!)
    envA.sandbox.__orcaPrismCompanion.applyConfig({ enabled: true, theme: 'alabaster-light' }, { fromUi: true, commit: true });
    configStore.writeCompanionConfig(tmpStateDir, { enabled: false, theme: 'obsidian-dark' });

    const tick3 = await daemon.syncOnce();
    assert.equal(tick3.persistedIntents, 0, 'External disk edit within <50ms must beat stale UI intent');
    const disk3 = configStore.readCompanionConfig(tmpStateDir);
    assert.equal(disk3.enabled, false);
    assert.equal(disk3.theme, 'obsidian-dark');
    assert.equal(envA.sandbox.__orcaPrismSettingsIntent.pending, false, 'Stale UI intent must be acked when external disk edit wins');
    assert.equal(envA.sandbox.__orcaPrismCompanion.getState().config.enabled, false);
    assert.equal(envA.sandbox.__orcaPrismCompanion.getState().config.theme, 'obsidian-dark');
    assert.equal(envB.sandbox.__orcaPrismCompanion.getState().config.enabled, false);
    assert.equal(envB.sandbox.__orcaPrismCompanion.getState().config.theme, 'obsidian-dark');

    // Confirm Tick 4 stays stable with zero clobber
    const tick4 = await daemon.syncOnce();
    assert.equal(tick4.persistedIntents, 0);
    assert.equal(configStore.readCompanionConfig(tmpStateDir).enabled, false);
    assert.equal(configStore.readCompanionConfig(tmpStateDir).theme, 'obsidian-dark');

    await daemon.stop({ teardown: true });
  } finally {
    await mock.close();
    fs.rmSync(tmpStateDir, { recursive: true, force: true });
  }
});

test('Stage 15.8 (R22 P2-1/P2-2/P2-3 & port:0 guard): Case-variant Windows rollback, manifest retention, status standby reporting, popover short-viewport CSS & strict port:0 isolation', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-s15b-p2-'));
  const scDir = path.join(tmpDir, 'ShortcutsMixed');
  const stateDir = path.join(tmpDir, 'state');
  fs.mkdirSync(scDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });

  const env = createRichDomEnv();
  env.mountSettingsPane('外观');
  const mock = await startMockCdp(env);

  try {
    // (c) P2-1: Case-variant Windows backup key lookup in restoreOrcaShortcutsSync()
    const fakeOrcaExe = path.join(tmpDir, 'Orca.exe');
    fs.writeFileSync(fakeOrcaExe, 'stub');
    const lnkPath = path.join(scDir, 'OrcaMixedCase.lnk');
    const origBuf = orcaLnk.buildSyntheticWindowsLnkBuffer(fakeOrcaExe, '--lang=zh-CN', {
      workingDir: tmpDir,
      iconLocation: fakeOrcaExe,
    });
    fs.writeFileSync(lnkPath, origBuf);
    const origSha = sha256Buf(origBuf);

    const patchRes = orcaLnk.patchOrcaShortcutsSync({
      searchDirs: [scDir],
      stateDir,
      mode: 'with-orca',
      launcherScriptPath: path.join(ROOT, 'cli', orcaLnk.LAUNCHER_SCRIPT_BASENAME),
    });
    assert.equal(patchRes.patched.length, 1);

    // Restore passing UPPERCASE path via extraFiles (no searchDirs): on win32 must still match backup key & restore exact SHA-256!
    const caseVariantPath = process.platform === 'win32' ? lnkPath.toUpperCase() : lnkPath;
    const restoreRes = orcaLnk.restoreOrcaShortcutsSync({
      searchDirs: [],
      extraFiles: [caseVariantPath],
      stateDir,
    });
    assert.equal(restoreRes.restored.length, 1, 'Case-variant Windows path must match backup and restore');
    assert.equal(restoreRes.skipped.length, 0);
    assert.equal(sha256File(lnkPath), origSha, 'Restored .lnk must be byte-exact SHA-256 identical');
    assert.equal(fs.existsSync(orcaLnk.getPatchedShortcutsFilePath(stateDir)), false);

    // P2-1 manifest retention: if a launcher .lnk has NO backup entry, retain .patched-shortcuts.json and record in skipped
    orcaLnk.patchOrcaShortcutsSync({
      searchDirs: [scDir],
      stateDir,
      mode: 'with-orca',
      launcherScriptPath: path.join(ROOT, 'cli', orcaLnk.LAUNCHER_SCRIPT_BASENAME),
    });
    const recFile = orcaLnk.getPatchedShortcutsFilePath(stateDir);
    const recData = JSON.parse(fs.readFileSync(recFile, 'utf8'));
    const savedBackup = { ...recData.originalLnkBase64 };
    recData.originalLnkBase64 = {}; // simulate missing backup entry
    fs.writeFileSync(recFile, JSON.stringify(recData, null, 2));
    const failedRestore = orcaLnk.restoreOrcaShortcutsSync({ searchDirs: [scDir], stateDir });
    assert.equal(failedRestore.skipped.length, 1, 'Unrestorable launcher .lnk must be reported in skipped');
    assert.equal(fs.existsSync(recFile), true, '.patched-shortcuts.json must be retained when a launcher shortcut failed to restore');
    // Put backup back and confirm clean restore
    recData.originalLnkBase64 = savedBackup;
    fs.writeFileSync(recFile, JSON.stringify(recData, null, 2));
    const finalRestore = orcaLnk.restoreOrcaShortcutsSync({ searchDirs: [scDir], stateDir });
    assert.equal(finalRestore.restored.length, 1);
    assert.equal(fs.existsSync(recFile), false);

    // (d) P2-2: cli/status.mjs reports injected:true, standby:true during Visual Standby
    configStore.writeCompanionConfig(stateDir, { enabled: false, theme: 'obsidian-dark' });
    const daemon = new OrcaCompanionDaemon({
      rootDir: stateDir,
      port: mock.port,
      unrefTimer: true,
      bundleBuilder: {
        buildCompanionBundle: (cfg) => bundleMod.buildCompanionBundle(cfg, { rootDir: ROOT }),
        buildConfigApplyExpression: bundleMod.buildConfigApplyExpression,
        buildTeardownExpression: bundleMod.buildTeardownExpression,
      },
    });
    await daemon.start({ registerSignals: false });
    const stStandby = await runStatus({ stateDir, shortcutsDir: [scDir], port: mock.port });
    assert.equal(stStandby.cdp.eligibleTargets, 1);
    assert.equal(stStandby.cdp.targets[0].injected, true, 'Visual Standby must report injected: true');
    assert.equal(stStandby.cdp.targets[0].standby, true, 'Visual Standby must report standby: true');
    await daemon.stop({ teardown: true });

    // Coordinator Catch: Explicit port: 0 MUST NEVER fall back to live DevToolsActivePort in any CLI
    const stNoPort = await runStatus({ stateDir, shortcutsDir: [scDir], port: 0 });
    assert.equal(stNoPort.cdp.activePort, null, 'runStatus(port:0) must keep activePort=null');
    assert.equal(stNoPort.cdp.eligibleTargets, 0);
    const togNoPort = await runToggle({ stateDir, port: 0, patch: { theme: 'warm-dark' } });
    assert.equal(togNoPort.activePort, null, 'runToggle(port:0) must keep activePort=null');
    assert.equal(togNoPort.pushedTargets, 0);
    const instNoPort = await runInstall({ dryRun: true, startDaemon: false, shortcutsDir: [scDir], stateDir, port: 0 });
    assert.equal(instNoPort.activePort, null, 'runInstall(port:0) must keep activePort=null');
    const uninstNoPort = await runUninstall({ dryRun: true, shortcutsDir: [scDir], stateDir, port: 0 });
    assert.equal(uninstNoPort.activePort, null, 'runUninstall(port:0) must keep activePort=null');

    // (e) P2-3: #orca-prism-quick-popover has short-viewport scroll guard CSS
    const uiSrc = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js'), 'utf8');
    assert.match(uiSrc, /max-height:\s*calc\(100vh\s*-\s*48px\)/, 'Quick Popover CSS must cap max-height on short viewports');
    assert.match(uiSrc, /overflow-y:\s*auto/, 'Quick Popover CSS must enable vertical scrolling on short viewports');
  } finally {
    await mock.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Stage 15.9 (Stage 15C): Story-pose clip looping in HTML workbench & live orca-ecosystem-stage.js (plant bloom + zero freeze at high ticks)', () => {
  const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));
  const dualRig = require(path.join(ROOT, 'vendor', 'dual-mascot-rig.js'));
  const faithful32 = require(path.join(ROOT, 'vendor', 'faithful-32px-originals.js'));
  const stageMod = require(path.join(ROOT, 'src', 'runtime', 'orca-ecosystem-stage.js'));
  const terrainMod = require(path.join(ROOT, 'src', 'runtime', 'orca-terrain-physics.js'));
  const fsmMod = require(path.join(ROOT, 'src', 'runtime', 'orca-lifecycle-fsm.js'));
  const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));

  // 1) Verify regenerated HTML workbench includes CLIP_CYCLE_BY_POSE & resolveWrappedClipTick
  const htmlPath = path.join(ROOT, 'output', 'all-mascots-poses-and-triggers.html');
  assert.equal(fs.existsSync(htmlPath), true, 'Regenerated output/all-mascots-poses-and-triggers.html must exist');
  const htmlText = fs.readFileSync(htmlPath, 'utf8');
  assert.match(htmlText, /CLIP_CYCLE_BY_POSE\s*=\s*Object\.freeze\(/);
  assert.match(htmlText, /function resolveWrappedClipTick\(/);
  assert.match(htmlText, /plant:\s*34/);
  assert.match(htmlText, /onFire:\s*36/);
  assert.match(htmlText, /rickroll:\s*40/);
  assert.match(htmlText, /butterfly:\s*32/);

  // Extract & verify exact cycle lengths & even parity (zero wing-flap hitch on wrap)
  const expectedCycles = stageMod.STORY_POSE_CYCLE;
  assert.ok(expectedCycles && expectedCycles.plant === 34, 'orca-ecosystem-stage.js must export STORY_POSE_CYCLE with plant: 34');
  for (const [pose, cyc] of Object.entries(expectedCycles)) {
    assert.equal(cyc % 2, 0, `STORY_POSE_CYCLE.${pose} (${cyc}) must be even for hitch-free wing/step parity`);
  }

  // 2) Verify HTML workbench wrapping across all 8 multi-stage story poses at ticks 2, 10, 20, 29, 36, 54, 100, 120
  const renderPiGridHash = (pose, tickIdx) => {
    const cyc = expectedCycles[pose] || 32;
    const localClip = tickIdx % cyc;
    const res = piRig.resolvePose(pose, localClip, { clipTick: localClip, airborne: false });
    return crypto.createHash('sha256').update(res.grid.join('\n')).digest('hex');
  };
  const renderCatHash = (pose, tickIdx) => {
    const cyc = expectedCycles[pose] || 32;
    const localClip = tickIdx % cyc;
    const ops = [];
    const mockCtx = {
      fillStyle: '',
      imageSmoothingEnabled: false,
      fillRect(x, y, w, h) { ops.push(`${this.fillStyle}:${x},${y},${w},${h}`); },
      clearRect() {},
      save() {},
      restore() {},
    };
    faithful32.drawActorFrom16Origin(mockCtx, 'cat', pose, localClip, 7, 15, 1, { clipTick: localClip, rig: dualRig });
    return crypto.createHash('sha256').update(ops.join(';')).digest('hex');
  };

  // Pi plant: seed(2) != leaves(10) != bloom(20) != wilted(29), and tick=54 loops cleanly back to bloom(20)!
  const plantSeed = renderPiGridHash('plant', 2);
  const plantLeaves = renderPiGridHash('plant', 10);
  const plantBloom = renderPiGridHash('plant', 20);
  const plantWilt = renderPiGridHash('plant', 29);
  const plantLoop54 = renderPiGridHash('plant', 54);
  const plantLoop104 = renderPiGridHash('plant', 104); // 104 % 34 === 2 (fresh seed!)
  const plantLoop120 = renderPiGridHash('plant', 120); // 120 % 34 === 18 (full bloom!)
  assert.notEqual(plantSeed, plantLeaves, 'plant seed(2) must differ from leaves(10)');
  assert.notEqual(plantLeaves, plantBloom, 'plant leaves(10) must differ from bloom(20)');
  assert.notEqual(plantBloom, plantWilt, 'plant bloom(20) must differ from wilted(29)');
  assert.equal(plantLoop54, plantBloom, 'plant tick=54 (54%34=20) must loop back to exact full bloom frame');
  assert.notEqual(plantLoop54, plantWilt, 'plant tick=54 must NOT be frozen on wilted frame');
  assert.equal(plantLoop104, plantSeed, 'plant tick=104 (104%34=2) must loop back to fresh seed frame');
  assert.notEqual(plantLoop120, plantWilt, 'plant tick=120 (120%34=18) must be in full bloom, not frozen on wilted frame');

  const storyPoses = ['plant', 'onFire', 'eat', 'letter', 'yawnStretch', 'catStretch', 'butterfly', 'rickroll'];
  for (const pose of storyPoses) {
    const cyc = expectedCycles[pose];
    const piHashes = new Set([2, 10, 20, 29, 36, 54, 100, 120].map((t) => renderPiGridHash(pose, t)));
    assert.ok(piHashes.size >= 2, `Pi ${pose} must animate across distinct story frames, not freeze (got ${piHashes.size} unique)`);
    assert.equal(
      renderPiGridHash(pose, 20),
      renderPiGridHash(pose, 20 + cyc),
      `Pi ${pose} must wrap cleanly every ${cyc} ticks`
    );
    const catHashes = new Set([2, 10, 20, 29, 36, 54, 100, 120].map((t) => renderCatHash(pose, t)));
    assert.ok(catHashes.size >= 2, `Cat ${pose} must animate across distinct story frames (got ${catHashes.size} unique)`);
    assert.equal(
      renderCatHash(pose, 20),
      renderCatHash(pose, 20 + cyc),
      `Cat ${pose} must wrap cleanly every ${cyc} ticks`
    );
  }

  // 3) Live orca-ecosystem-stage.js must honor rigOpts.clipTick and reach plant bloom (lt=20) distinct from seed(2) & wilted(29)!
  const tileSignatures = [];
  const makeRecordingCanvas = () => {
    const ops = [];
    const ctx = {
      fillStyle: '',
      strokeStyle: '',
      globalAlpha: 1,
      imageSmoothingEnabled: false,
      save() {},
      restore() {},
      beginPath() {},
      rect() {},
      clip() {},
      translate() {},
      rotate() {},
      scale() {},
      clearRect() { ops.length = 0; },
      fillRect(x, y, w, h) { ops.push(`${this.fillStyle}@${x},${y},${w},${h}`); },
      drawImage(img) {
        if (img && img._ops) tileSignatures.push(crypto.createHash('sha256').update(img._ops.join('|')).digest('hex'));
      },
      arc() {},
      fill() {},
      stroke() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      setTransform() {},
      createLinearGradient() { return { addColorStop() {} }; },
      createRadialGradient() { return { addColorStop() {} }; },
      measureText(t) { return { width: String(t || '').length * 7 }; },
      fillText() {},
    };
    return { width: 60, height: 54, style: {}, _ops: ops, getContext: () => ctx, remove() {}, setAttribute() {}, getBoundingClientRect: () => ({ x: 0, y: 0, width: 1200, height: 800, left: 0, top: 0, right: 1200, bottom: 800 }) };
  };

  const env = createRichDomEnv();
  const origCreate = env.document.createElement;
  env.document.createElement = (tag) => (String(tag).toLowerCase() === 'canvas' ? makeRecordingCanvas() : origCreate(tag));
  env.sandbox.__ORCA_PRISM_TERRAIN_PHYSICS__ = terrainMod;
  env.sandbox.__ORCA_PRISM_LIFECYCLE_FSM__ = fsmMod;
  env.sandbox.__ORCA_PRISM_MODEL_INSIGNIA__ = insigniaMod;
  env.sandbox.__piHummingbirdRig = piRig;
  env.sandbox.__agDualMascotRig = dualRig;
  env.sandbox.PRISM_FAITHFUL_32PX = faithful32;

  const stage = stageMod.mountOrcaEcosystemStage({
    document: env.document,
    window: env.sandbox,
    theme: 'obsidian-dark',
    renderMode: 'faithful32',
    autoStart: false,
    enableLiveBridge: false,
    piRig,
    dualRig,
    faithful32,
  });

  try {
    const captureLivePlantTile = (clipTick) => {
      tileSignatures.length = 0;
      stage.setSyntheticSessions([
        {
          sessionId: 'pi-plant-s15c',
          agent: 'pi',
          species: 'pi',
          status: 'working',
          forcedPose: 'plant',
          forcedRigOpts: { clipTick },
          initialStagePatch: {
            stage: 'working',
            x: 420,
            y: 520,
            vx: 0,
            vy: 0,
            facing: 'right',
            surfaceKind: 'floor',
            surfaceOrientation: 'floor',
          },
        },
      ], { skipSpawn: true, rebuildTerrain: false });
      stage.renderNow();
      assert.ok(tileSignatures.length >= 1, `Live stage must draw sprite tile for plant clipTick=${clipTick}`);
      return tileSignatures[tileSignatures.length - 1];
    };

    const liveSeed = captureLivePlantTile(2);
    const liveLeaves = captureLivePlantTile(10);
    const liveBloom = captureLivePlantTile(20);
    const liveWilt = captureLivePlantTile(29);
    const liveLoopBloom = captureLivePlantTile(54);

    assert.notEqual(liveSeed, liveLeaves, 'Live ecosystem stage plant seed(2) must differ from leaves(10)');
    assert.notEqual(liveLeaves, liveBloom, 'Live ecosystem stage plant MUST reach full bloom(20) — not truncate at frame 11!');
    assert.notEqual(liveBloom, liveWilt, 'Live ecosystem stage plant bloom(20) must differ from wilted(29)');
    assert.equal(liveLoopBloom, liveBloom, 'Live ecosystem stage plant clipTick=54 must wrap cleanly to bloom(20)');
  } finally {
    stage.dispose();
  }
});

test('Stage 15.10 (Stage 15C Addendum): 0 static & 0 frozen across ALL 64 Pi poses (air+ground), unmistakable V-beak yawn, distinct stretch/yawnStretch/catStretch, and 4/4 frozen vendor + Pi upstream parity', () => {
  const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));
  const stageMod = require(path.join(ROOT, 'src', 'runtime', 'orca-ecosystem-stage.js'));
  const CYCLE = stageMod.STORY_POSE_CYCLE;

  // 1) Verify exact cycle lengths synced in live runtime
  assert.equal(CYCLE.yawn, 16);
  assert.equal(CYCLE.stretch, 18);
  assert.equal(CYCLE.yawnStretch, 26);
  assert.equal(CYCLE.catStretch, 26);

  // 2) Scan ALL 64 Pi poses (ground & air) across t=0..35 and t=40..75 with looped clipTick -> strictly 0 static, 0 frozen!
  const all64 = [...new Set([...piRig.ALL_POSE_KEYS, ...piRig.IDLE_POSE_KEYS])];
  assert.equal(all64.length, 64, 'Pi rig must expose all 64 pose + idle variant keys');
  const staticGnd = [];
  const staticAir = [];
  const freezeGnd = [];
  const freezeAir = [];
  for (const key of all64) {
    const base = key.split(':')[0];
    const cyc = CYCLE[base] || 32;
    for (const airborne of [false, true]) {
      const s1 = new Set();
      const s2 = new Set();
      for (let t = 0; t <= 35; t += 1) {
        s1.add(piRig.resolvePose(key, t, { clipTick: t % cyc, airborne }).grid.join('\n'));
      }
      for (let t = 40; t <= 75; t += 1) {
        s2.add(piRig.resolvePose(key, t, { clipTick: t % cyc, airborne }).grid.join('\n'));
      }
      if (s1.size < 2) (airborne ? staticAir : staticGnd).push(key);
      if (s2.size < 2) (airborne ? freezeAir : freezeGnd).push(key);
    }
  }
  assert.deepEqual(staticGnd, [], 'All 64 Pi grounded poses must animate (0 static 1-frame poses)');
  assert.deepEqual(staticAir, [], 'All 64 Pi airborne poses must animate (0 static 1-frame poses)');
  assert.deepEqual(freezeGnd, [], 'All 64 Pi grounded poses must loop smoothly at t=40..75 (0 freezes)');
  assert.deepEqual(freezeAir, [], 'All 64 Pi airborne poses must loop smoothly at t=40..75 (0 freezes)');

  // 3) Unmistakable Pi yawn: wide V-beak with warm coral(T), crimson(R), pink(H) inner mouth pixels at peak, closing at lt=14
  for (const airborne of [false, true]) {
    const yawnPeak = piRig.resolvePose('yawn', 6, { clipTick: 6, airborne });
    const peakFlat = yawnPeak.grid.map((r) => r.join('')).join('\n');
    assert.ok(peakFlat.includes('T') && peakFlat.includes('R') && peakFlat.includes('H'), `Pi yawn (airborne=${airborne}) must render warm coral/crimson/pink open mouth pixels`);
    const yawnClosed = piRig.resolvePose('yawn', 14, { clipTick: 14, airborne });
    const closedFlat = yawnClosed.grid.map((r) => r.join('')).join('\n');
    assert.equal(closedFlat.includes('T'), false, `Pi yawn (airborne=${airborne}) must close beak cleanly at lt=14`);
    assert.equal(yawnPeak.shadowW > 0, !airborne, 'Pi yawn shadow must obey air vs ground invariant');
  }

  // 4) Pi stretch, yawnStretch, and catStretch must all animate (>=4 distinct frames) AND be mutually distinct!
  const uniqueFramesOf = (pose, cyc) => {
    const set = new Set();
    for (let t = 0; t < cyc; t += 1) {
      set.add(piRig.resolvePose(pose, t, { clipTick: t, airborne: false }).grid.join('\n'));
    }
    return set;
  };
  const stretchFrames = uniqueFramesOf('stretch', 18);
  const yawnStretchFrames = uniqueFramesOf('yawnStretch', 26);
  const catStretchFrames = uniqueFramesOf('catStretch', 26);
  assert.ok(stretchFrames.size >= 4, `Pi stretch must animate across >=4 frames (got ${stretchFrames.size})`);
  assert.ok(yawnStretchFrames.size >= 6, `Pi yawnStretch must chain yawn + stretch across >=6 frames (got ${yawnStretchFrames.size})`);
  assert.ok(catStretchFrames.size >= 6, `Pi catStretch must animate loaf -> cat bow -> rise -> settle across >=6 frames (got ${catStretchFrames.size})`);
  // Peak mid-frames of stretch(9), yawnStretch(6=yawn peak), catStretch(11=cat bow) must all be distinct!
  const fStretch = piRig.resolvePose('stretch', 9, { clipTick: 9, airborne: false }).grid.join('\n');
  const fYawnStretch = piRig.resolvePose('yawnStretch', 6, { clipTick: 6, airborne: false }).grid.join('\n');
  const fCatStretch = piRig.resolvePose('catStretch', 11, { clipTick: 11, airborne: false }).grid.join('\n');
  assert.notEqual(fStretch, fCatStretch, 'Pi stretch and catStretch peak poses must be visually distinct');
  assert.notEqual(fYawnStretch, fStretch, 'Pi yawnStretch yawn peak must differ from upright stretch');
  assert.notEqual(fYawnStretch, fCatStretch, 'Pi yawnStretch yawn peak must differ from catStretch bow');

  // 5) Grounded two-foot invariant on animated idle variants + balance + squash + stretch
  for (const pose of ['idle:breath', 'idle:crest', 'idle:blink', 'idle:earL', 'idle:earR', 'balance', 'squash', 'stretch', 'gaze', 'wow', 'salute']) {
    const res = piRig.resolvePose(pose, 4, { clipTick: 4, airborne: false });
    assert.ok(res.shadowW >= 18, `Grounded ${pose} must render ground shadow`);
    const footRow = res.grid[29].join('');
    assert.ok(footRow.includes('J') || footRow.includes('j'), `Grounded ${pose} must keep feet planted at y=29`);
  }

  // 6) Verify byte-exact sync between upstream Pi rig and vendor/pi-hummingbird-rig.js
  const upstreamPi = 'C:\\orca\\design\\pi-pet-prism-r3-20261203\\pi-hummingbird-rig.js';
  if (fs.existsSync(upstreamPi)) {
    assert.equal(sha256File(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js')), sha256File(upstreamPi), 'vendor/pi-hummingbird-rig.js must match upstream byte-for-byte');
  }
});

test('Stage 16.1: Full 300/300 speciesxpose real-trigger reachability + live non-Pi idle:* rendering & nighttime hourOfDay wiring', () => {
  const dirMod = require(path.join(ROOT, 'src', 'runtime', 'orca-behavior-director.js'));
  const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));
  const dualRig = require(path.join(ROOT, 'vendor', 'dual-mascot-rig.js'));
  const faithful32 = require(path.join(ROOT, 'vendor', 'faithful-32px-originals.js'));
  const stageMod = require(path.join(ROOT, 'src', 'runtime', 'orca-ecosystem-stage.js'));
  const terrainMod = require(path.join(ROOT, 'src', 'runtime', 'orca-terrain-physics.js'));
  const fsmMod = require(path.join(ROOT, 'src', 'runtime', 'orca-lifecycle-fsm.js'));
  const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));

  // 1) Exhaustive 300/300 real-trigger reachability via real createBehaviorDirector (zero forcedPose)
  const dir = dirMod.createBehaviorDirector({ seed: 202612, beatDurationScale: 0.4 });
  const speciesList = ['pi', 'cat', 'dragon', 'clawd', 'whale'];
  const seen = Object.fromEntries(speciesList.map((sp) => [sp, new Set()]));
  const workActs = [
    { activityKind: 'thinking' },
    { activityKind: 'writing', toolName: 'edit_file' },
    { activityKind: 'writing', toolName: 'edit_file', editJustFinished: true },
    { activityKind: 'reading', toolName: 'read_file' },
    { activityKind: 'searching', toolName: 'grep_search' },
    { activityKind: 'responding', toolName: 'responding' },
    { activityKind: 'running', toolName: 'run_command', command: 'echo ok' },
    { activityKind: 'running', toolName: 'run_command', command: 'npm run build', heavy: true },
    { activityKind: 'runningInspect', toolName: 'run_command', command: 'git status' },
    { activityKind: 'runningSync', toolName: 'run_command', command: 'git push' },
    { activityKind: 'web', toolName: 'search_web' },
    { activityKind: 'planning', slashCommand: 'plan' },
    { activityKind: 'planning', slashCommand: 'goal' },
    { activityKind: 'running', slashCommand: 'boost' },
    { activityKind: 'team', slashCommand: 'teamwork', subagentCount: 2 },
    { activityKind: 'web', slashCommand: 'browser' },
    { activityKind: 'compacting', slashCommand: 'compact' },
    { activityKind: 'scheduling', slashCommand: 'schedule' },
    { activityKind: 'grilling', slashCommand: 'grill-me' },
    { activityKind: 'learning', slashCommand: 'learn' },
    { activityKind: 'learning', slashCommand: 'learnbulb' },
    { activityKind: 'monitoring', workingMode: 'monitoring' },
  ];

  for (const sp of speciesList) {
    const surfaces = sp === 'pi' ? ['air', 'floor'] : ['floor'];
    for (const surface of surfaces) {
      const petBase = { sessionId: `${sp}-${surface}`, species: sp, surfaceKind: surface, facing: 'right' };
      const step = (pet, act, wctx, dt = 4.0) => {
        const r = dir.resolveBehavior({ ...petBase, ...pet }, act, wctx, dt);
        if (r && r.pose) seen[sp].add(r.pose);
        return r;
      };
      step({ stage: 'spawning' }, {}, {});
      step({ stage: 'homing' }, {}, {});
      step({ stage: 'retiring', retireSubphase: 'farewell' }, {}, {});
      step({ stage: 'retiring', retireSubphase: 'sliding' }, {}, {});
      for (const a of workActs) {
        for (let b = 0; b < 6; b += 1) step({ stage: 'working' }, a, {}, 8.0);
      }
      for (let b = 0; b < 8; b += 1) step({ stage: 'attention' }, { attentionKind: 'approval' }, {}, 4.0);
      for (let b = 0; b < 8; b += 1) step({ stage: 'attention' }, { attentionKind: 'question' }, {}, 4.0);
      for (let k = 0; k < 6; k += 1) {
        for (let b = 0; b < 10; b += 1) step({ stage: 'attention' }, { attentionKind: 'error', status: 'error' }, {}, 4.0);
        step({ stage: 'working' }, { activityKind: 'writing' }, {}, 4.0);
      }
      for (let k = 0; k < 8; k += 1) {
        step({ stage: 'working' }, { activityKind: 'thinking' }, {}, 2.0);
        step({ stage: 'completed_unread' }, { interrupted: true }, {}, 4.0);
      }
      for (let k = 0; k < 8; k += 1) {
        step({ stage: 'working' }, { activityKind: 'thinking' }, {}, 2.0);
        for (let b = 0; b < 4; b += 1) step({ stage: 'completed_unread' }, { celebrationTier: 'quick' }, {}, 4.0);
      }
      for (let k = 0; k < 10; k += 1) {
        step({ stage: 'working' }, { activityKind: 'thinking' }, {}, 2.0);
        for (let b = 0; b < 6; b += 1) step({ stage: 'completed_unread' }, { celebrationTier: 'grand' }, {}, 4.0);
      }
      for (const kind of ['pet', 'stack_land', 'stack_cushion', 'stack_wave_hop', 'toss_land', 'leaped_over', 'dispatch_parent', 'dispatch_child']) {
        dir.triggerInteraction(petBase.sessionId, kind, { species: sp });
        step({ stage: 'post_review_roaming' }, {}, {}, 0.5);
      }
      step({ stage: 'post_review_roaming', dragging: true }, {}, {}, 0.5);
      step({ stage: 'post_review_roaming', inTossFall: true }, {}, {}, 0.5);
      step({ stage: 'post_review_roaming', passingState: { mode: 'leap_over' } }, {}, {}, 0.5);
      step({ stage: 'post_review_roaming', passingState: { mode: 'polite_pass_yield', yieldPose: 'loaf' } }, {}, {}, 0.5);
      step({ stage: 'post_review_roaming', passingState: { mode: 'polite_pass_yield', yieldPose: 'peek' } }, {}, {}, 0.5);
      step({ stage: 'post_review_roaming', passingState: { mode: 'polite_pass_go', passPose: 'lookNod' } }, {}, {}, 0.5);
      for (let e = 0; e < 24; e += 1) step({ stage: 'post_review_roaming' }, {}, { encounter: { affiliated: true, peerId: `peer-${e}` } }, 4.0);
      for (let e = 0; e < 12; e += 1) step({ stage: 'post_review_roaming' }, {}, { encounter: { affiliated: false, peerId: `stranger-${e}` } }, 4.0);
      for (let m = 0; m < 25; m += 1) step({ stage: 'post_review_roaming', isMoving: true, vx: 30 }, {}, {}, 2.5);
      for (let r = 0; r < 6; r += 1) step({ stage: 'post_review_roaming', isMoving: false, vx: 0 }, {}, { nearLedgeEdge: true }, 5.0);
      for (let r = 0; r < 80; r += 1) step({ stage: 'post_review_roaming', isMoving: false, vx: 0 }, {}, {}, 8.0);
      for (let r = 0; r < 25; r += 1) step({ stage: 'post_review_roaming', stackIndex: 1, isMoving: false }, {}, {}, 8.0);
      for (let r = 0; r < 80; r += 1) step({ stage: 'post_review_resting', isMoving: false }, {}, { hourOfDay: r % 2 === 0 ? 14 : 23 }, 8.0);
    }
  }

  let totalCovered = 0;
  let totalCatalog = 0;
  for (const sp of speciesList) {
    const cat = dirMod.SPECIES_CATALOG[sp];
    const full = [...cat.poses, ...cat.idleVariants];
    const missing = full.filter((p) => !seen[sp].has(p));
    assert.deepEqual(missing, [], `${sp} must achieve 100% real-trigger reachability`);
    totalCovered += full.length - missing.length;
    totalCatalog += full.length;
  }
  assert.equal(totalCatalog, 300);
  assert.equal(totalCovered, 300);

  // 2) Live orca-ecosystem-stage.js must visibly render non-Pi idle:breath / idle:blink / idle:earL distinct from plain idle
  const tileHashes = [];
  const makeRecCanvas = () => {
    const ops = [];
    const ctx = {
      fillStyle: '', strokeStyle: '', globalAlpha: 1, imageSmoothingEnabled: false,
      save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, translate() {}, rotate() {}, scale() {},
      clearRect() { ops.length = 0; },
      fillRect(x, y, w, h) { ops.push(`${this.fillStyle}@${x},${y},${w},${h}`); },
      drawImage(img) { if (img && img._ops) tileHashes.push(crypto.createHash('sha256').update(img._ops.join('|')).digest('hex')); },
      arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, closePath() {}, setTransform() {},
      createLinearGradient() { return { addColorStop() {} }; },
      createRadialGradient() { return { addColorStop() {} }; },
      measureText(t) { return { width: String(t || '').length * 7 }; },
      fillText() {},
    };
    return { width: 60, height: 54, style: {}, _ops: ops, getContext: () => ctx, remove() {}, setAttribute() {}, getBoundingClientRect: () => ({ x: 0, y: 0, width: 1200, height: 800, left: 0, top: 0, right: 1200, bottom: 800 }) };
  };
  const env = createRichDomEnv();
  const origCreate = env.document.createElement;
  env.document.createElement = (tag) => (String(tag).toLowerCase() === 'canvas' ? makeRecCanvas() : origCreate(tag));
  env.sandbox.__ORCA_PRISM_TERRAIN_PHYSICS__ = terrainMod;
  env.sandbox.__ORCA_PRISM_LIFECYCLE_FSM__ = fsmMod;
  env.sandbox.__ORCA_PRISM_MODEL_INSIGNIA__ = insigniaMod;
  env.sandbox.__piHummingbirdRig = piRig;
  env.sandbox.__agDualMascotRig = dualRig;
  env.sandbox.PRISM_FAITHFUL_32PX = faithful32;

  const stage = stageMod.mountOrcaEcosystemStage({
    document: env.document,
    window: env.sandbox,
    theme: 'obsidian-dark',
    renderMode: 'faithful32',
    autoStart: false,
    enableLiveBridge: false,
    piRig,
    dualRig,
    faithful32,
  });

  try {
    const captureCatIdle = (poseKey, rigOpts) => {
      tileHashes.length = 0;
      stage.setSyntheticSessions([
        {
          sessionId: 'cat-idle-s16',
          agent: 'antigravity',
          species: 'cat',
          status: 'idle',
          forcedPose: poseKey,
          forcedRigOpts: rigOpts,
          initialStagePatch: { stage: 'post_review_resting', x: 400, y: 520, vx: 0, vy: 0, facing: 'right', surfaceKind: 'floor', surfaceOrientation: 'floor' },
        },
      ], { skipSpawn: true, rebuildTerrain: false });
      stage.renderNow();
      return tileHashes[tileHashes.length - 1];
    };
    const hIdle = captureCatIdle('idle', {});
    const hBreath = captureCatIdle('idle:breath', { breath: true });
    const hBlink = captureCatIdle('idle:blink', { blinkStage: 'closed' });
    const hEarL = captureCatIdle('idle:earL', { earTwitch: 'L' });
    assert.notEqual(hBreath, hIdle, 'Live stage Cat idle:breath must visibly differ from plain idle');
    assert.notEqual(hBlink, hIdle, 'Live stage Cat idle:blink must visibly differ from plain idle');
    assert.notEqual(hEarL, hIdle, 'Live stage Cat idle:earL must visibly differ from plain idle');

    // 3) Regression guard: petting a walking or socially-greeting roaming pet must NOT be clobbered on the very next frame
    const petDir = dirMod.createBehaviorDirector({ seed: 20261205, beatDurationScale: 1.0 });
    const encCtx = { encounter: { affiliated: true, peerId: 'peer-whale' } };
    petDir.resolveBehavior({ sessionId: 'walk-pet', species: 'clawd', stage: 'post_review_roaming', vx: 32, vy: 0, surfaceKind: 'floor' }, {}, encCtx, 0.1);
    petDir.triggerInteraction('walk-pet', 'pet', { species: 'clawd' });
    const petTick0 = petDir.resolveBehavior({ sessionId: 'walk-pet', species: 'clawd', stage: 'post_review_roaming', vx: 32, vy: 0, surfaceKind: 'floor' }, {}, encCtx, 0.016);
    const petTick1 = petDir.resolveBehavior({ sessionId: 'walk-pet', species: 'clawd', stage: 'post_review_roaming', vx: 32, vy: 0, surfaceKind: 'floor' }, {}, encCtx, 0.1);
    assert.equal(petTick0.pose, 'pet');
    assert.equal(petTick1.pose, 'pet', 'Active interaction_pet beat must survive subsequent roaming movement and passive encounter ticks');
  } finally {
    stage.dispose();
  }
});

test('Stage 17.1: Real-session bridge filters placeholder model labels ("模型"/"Model") & maps slash commands cleanly', () => {
  const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));
  const makeFakeDoc = (labelText) => ({
    querySelector(sel) {
      if (String(sel).includes('structured-agent-session-overlay-tab-id')) {
        return { querySelector: () => ({ textContent: labelText }) };
      }
      return null;
    },
  });
  assert.equal(bridgeMod.readDomComposerModelLabel(makeFakeDoc('模型'), 'tab-1'), null, 'Chinese placeholder "模型" must be filtered');
  assert.equal(bridgeMod.readDomComposerModelLabel(makeFakeDoc('Model'), 'tab-1'), null, 'English placeholder "Model" must be filtered');
  assert.equal(bridgeMod.readDomComposerModelLabel(makeFakeDoc('选择模型'), 'tab-1'), null);
  assert.equal(bridgeMod.readDomComposerModelLabel(makeFakeDoc('Gemini 4 Neon'), 'tab-1'), 'Gemini 4 Neon');

  const compactAct = bridgeMod.extractLiveActivityDetail({ state: 'working', prompt: '/compact summarize context' }, null, null, {});
  assert.equal(compactAct.slashCommand, '/compact');
  assert.equal(compactAct.actionKind, 'compacting');
  const goalAct = bridgeMod.extractLiveActivityDetail({ state: 'working', prompt: '/goal ship feature' }, null, null, {});
  assert.equal(goalAct.slashCommand, '/goal');
  assert.equal(goalAct.actionKind, 'planning');
  const browserAct = bridgeMod.extractLiveActivityDetail({ state: 'working', prompt: '/browser check docs' }, null, null, {});
  assert.equal(browserAct.slashCommand, '/browser');
  assert.equal(browserAct.actionKind, 'browsing');

  // Codex real DOM activity line "Drafting a response" must classify as responding
  const fakeDraftDom = {
    querySelector(sel) {
      if (String(sel).includes('data-native-chat-turn-activity')) return { textContent: 'Drafting a response' };
      return null;
    },
  };
  const draftAct = bridgeMod.extractLiveActivityDetail({ state: 'working' }, null, fakeDraftDom, {});
  assert.equal(draftAct.actionKind, 'responding', 'Real Codex "Drafting a response" activity must map to responding');
});
