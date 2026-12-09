// Gate 3: Reversibility, Mock CDP Inject->Dispose 0-Leak, MS-SHLLINK .lnk Byte-Exact Roundtrip & Compat Probe Contract
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { OrcaCompanionDaemon, DAEMON_PID_FILENAME, isPidAlive, readPidLockRecord } from '../../src/daemon/orca-companion-daemon.mjs';
import { runInstall } from '../../cli/install.mjs';
import { runUninstall } from '../../cli/uninstall.mjs';
import { runHtmlStringProbe } from '../../scripts/probe-orca-compat.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const orcaLnk = require(path.join(ROOT, 'src', 'platform', 'orca-lnk.cjs'));
const orcaCdp = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));
const orcaSelectors = require(path.join(ROOT, 'src', 'compat', 'orca-selectors.cjs'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));

// --- Minimal RFC 6455 loopback mock CDP server (zero third-party deps) ---
function encodeWsTextFrame(str) {
  const payload = Buffer.from(str, 'utf8');
  const len = payload.length;
  let hdr;
  if (len < 126) {
    hdr = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    hdr = Buffer.alloc(4);
    hdr[0] = 0x81;
    hdr[1] = 126;
    hdr.writeUInt16BE(len, 2);
  } else {
    hdr = Buffer.alloc(10);
    hdr[0] = 0x81;
    hdr[1] = 127;
    hdr.writeBigUInt64BE(BigInt(len), 2);
  }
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
      if (payloadLen === 126) {
        if (buf.length < 4) return;
        payloadLen = buf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buf.length < 10) return;
        payloadLen = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }
      const maskLen = masked ? 4 : 0;
      if (buf.length < offset + maskLen + payloadLen) return;
      const maskKey = masked ? buf.subarray(offset, offset + 4) : null;
      const data = Buffer.from(buf.subarray(offset + maskLen, offset + maskLen + payloadLen));
      buf = buf.subarray(offset + maskLen + payloadLen);
      if (masked && maskKey) {
        for (let i = 0; i < data.length; i += 1) data[i] ^= maskKey[i % 4];
      }
      if (opcode === 0x8) return; // close frame
      if (opcode === 0x1) onMessage(data.toString('utf8'));
    }
  };
}

function createBrowserVmPage() {
  const winListeners = new Map();
  const docListeners = new Map();
  const bindMap = (m) => ({
    addEventListener(t, fn) { if (!m.has(t)) m.set(t, new Set()); m.get(t).add(fn); },
    removeEventListener(t, fn) { m.get(t)?.delete(fn); },
    count() { let n = 0; for (const s of m.values()) n += s.size; return n; },
  });
  const wL = bindMap(winListeners);
  const dL = bindMap(docListeners);

  const mkEl = (tag) => {
    const attrs = new Map();
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      get ownerDocument() { return document; },
      id: '',
      className: '',
      style: {},
      dataset: {},
      width: 0,
      height: 0,
      hidden: false,
      paused: false,
      textContent: '',
      parentNode: null,
      children,
      _playCalls: 0,
      _pauseCalls: 0,
      pause() { this.paused = true; this._pauseCalls += 1; },
      play() { this.paused = false; this._playCalls += 1; return Promise.resolve(); },
      get firstChild() { return children[0] || null; },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') this.id = String(v); if (k === 'class') this.className = String(v); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(c) {
        if (!c) return c;
        if (c.tagName === '#FRAGMENT') {
          for (const ch of [...c.children]) this.appendChild(ch);
          c.children.length = 0;
          return c;
        }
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
        const i = this.parentNode.children.indexOf(this);
        if (i >= 0) this.parentNode.children.splice(i, 1);
        this.parentNode = null;
      },
      attachShadow() {
        const sr = mkEl('#shadow');
        this.shadowRoot = sr;
        return sr;
      },
      addEventListener() {},
      removeEventListener() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, right: 1600, bottom: 1000, width: 1600, height: 1000, x: 0, y: 0 }),
      closest: () => null,
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const parts = String(sel || '').split(',').map((s) => s.trim()).filter(Boolean);
        const matches = (n, p) => {
          if (p === '.theme-background-video video') return n.tagName === 'VIDEO' && n.parentNode?.className?.includes('theme-background-video');
          if (p.startsWith('#')) return n.id === p.slice(1);
          if (p.startsWith('.')) return String(n.className || '').split(/\s+/).includes(p.slice(1));
          if (p.startsWith('[')) {
            const m = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(p);
            if (!m) return false;
            return n.hasAttribute(m[1]) && (m[2] === undefined || n.getAttribute(m[1]) === m[2]);
          }
          return false;
        };
        const walk = (n) => {
          for (const c of n.children) {
            if (parts.some((p) => matches(c, p))) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
      getContext(type) {
        if (type === '2d') {
          return {
            imageSmoothingEnabled: false,
            fillStyle: '#000',
            clearRect() {},
            fillRect() {},
            drawImage() {},
            fillText() {},
            setTransform() {},
          };
        }
        return null; // exercises graceful 2D fallback cleanly in headless VM
      },
    };
    return el;
  };

  const html = mkEl('html');
  const head = mkEl('head');
  const body = mkEl('body');
  html.appendChild(head);
  html.appendChild(body);

  // Add realistic Orca host video element + root container
  const videoWrap = mkEl('div');
  videoWrap.className = 'theme-background-video';
  const hostVideo = mkEl('video');
  hostVideo.paused = false;
  videoWrap.appendChild(hostVideo);
  body.appendChild(videoWrap);

  const rootDiv = mkEl('div');
  rootDiv.id = 'root';
  body.appendChild(rootDiv);

  const document = {
    hidden: false,
    readyState: 'complete',
    documentElement: html,
    head,
    body,
    createElement: mkEl,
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
    console,
    Math,
    Date,
    Object,
    Array,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Promise,
    JSON,
    Number,
    String,
    Boolean,
    Uint8Array,
    Int32Array,
    Float32Array,
    performance: { now: () => Date.now() },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    setInterval: () => 0, // disable background ticks in sync VM teardown test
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
    ctx,
    sandbox,
    document,
    html,
    hostVideo,
    winListenerCount: () => wL.count(),
    docListenerCount: () => dL.count(),
    evaluate(expr) {
      return vm.runInContext(expr, ctx);
    },
  };
}

async function startMockOrcaCdpServer(vmPage) {
  const newDocScripts = new Map();
  let scriptSeq = 1;
  const methodsSeen = [];
  const sockets = new Set();

  const server = http.createServer((req, res) => {
    const addr = server.address();
    if (req.url === '/json/version') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ Browser: 'Electron/45.4.1', 'User-Agent': 'Orca/1.4.287' }));
      return;
    }
    if (req.url === '/json/list') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify([
          {
            id: 'orca-main-1',
            type: 'page',
            title: 'Orca',
            url: 'file:///C:/Users/Test/AppData/Local/Programs/orca/resources/app.asar.unpacked/out/renderer/index.html',
            webSocketDebuggerUrl: `ws://127.0.0.1:${addr.port}/devtools/page/orca-main-1`,
          },
          {
            id: 'orca-popout-ignored',
            type: 'page',
            title: 'Popout',
            url: 'file:///C:/Users/Test/AppData/Local/Programs/orca/resources/app.asar.unpacked/out/renderer/popout.html',
            webSocketDebuggerUrl: `ws://127.0.0.1:${addr.port}/devtools/page/orca-popout-ignored`,
          },
        ])
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.on('upgrade', (req, socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    const key = req.headers['sec-websocket-key'];
    const accept = crypto
      .createHash('sha1')
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`
    );

    const decode = createWsFrameDecoder((text) => {
      const msg = JSON.parse(text);
      methodsSeen.push(msg.method);
      const reply = (payload) => socket.write(encodeWsTextFrame(JSON.stringify({ id: msg.id, ...payload })));
      if (msg.method === 'Page.enable' || msg.method === 'Runtime.enable') {
        reply({ result: {} });
      } else if (msg.method === 'Page.addScriptToEvaluateOnNewDocument') {
        const id = String(scriptSeq++);
        newDocScripts.set(id, msg.params?.source || '');
        reply({ result: { identifier: id } });
      } else if (msg.method === 'Page.removeScriptToEvaluateOnNewDocument') {
        const id = String(msg.params?.identifier || '');
        if (newDocScripts.has(id)) {
          newDocScripts.delete(id);
          reply({ result: {} });
        } else {
          reply({ error: { message: 'No script with given identifier' } });
        }
      } else if (msg.method === 'Runtime.evaluate') {
        try {
          const val = vmPage.evaluate(msg.params?.expression || '');
          reply({ result: { result: { value: val } } });
        } catch (err) {
          reply({ result: { exceptionDetails: { text: String(err?.message || err) } } });
        }
      } else {
        reply({ error: { message: `Unsupported mock method: ${msg.method}` } });
      }
    });
    socket.on('data', decode);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  return {
    port,
    newDocScripts,
    methodsSeen,
    async close() {
      for (const s of sockets) try { s.destroy(); } catch {}
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test('Gate 3.1: Mock CDP end-to-end inject -> idempotency -> live config -> dispose() 0-leak teardown', async () => {
  const tmpStateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-companion-e2e-'));
  const vmPage = createBrowserVmPage();
  const mockServer = await startMockOrcaCdpServer(vmPage);

  try {
    const daemon = new OrcaCompanionDaemon({
      rootDir: tmpStateDir,
      port: mockServer.port,
      bundleBuilder: {
        buildCompanionBundle: (cfg) => bundleMod.buildCompanionBundle(cfg, { rootDir: ROOT }),
        buildConfigApplyExpression: bundleMod.buildConfigApplyExpression,
        buildTeardownExpression: bundleMod.buildTeardownExpression,
      },
    });

    // 1) Inject via daemon.syncOnce()
    const r1 = await daemon.syncOnce();
    assert.equal(r1.ok, true);
    assert.equal(r1.targets, 1, 'Popout window must be filtered out; only main index.html injected');
    assert.equal(r1.injected, 1);
    assert.equal(mockServer.newDocScripts.size, 1, 'Page.addScriptToEvaluateOnNewDocument must be registered');

    // Verify DOM, CSS, bg-host, 5-mascot shadow host, and host video paused
    assert.equal(vmPage.html.getAttribute('data-orca-prism'), '1');
    assert.equal(vmPage.html.getAttribute('data-orca-prism-theme'), 'obsidian-dark');
    assert.ok(vmPage.document.getElementById('orca-prism-bg-root'));
    assert.ok(vmPage.document.getElementById('orca-prism-glass'));
    const mascotHost = vmPage.document.getElementById('orca-prism-mascot-host');
    assert.ok(mascotHost);
    assert.equal(vmPage.hostVideo.paused, true, 'Official .theme-background-video must be paused while Route B active');

    const liveState = vmPage.sandbox.__orcaPrismCompanion.getState();
    assert.equal(liveState.active, true);
    assert.deepEqual(Array.from(liveState.mascots.activeKinds), ['dragon', 'clawd', 'cat', 'whale', 'pi']);

    // 2) Second syncOnce() must be SHA-256 idempotent (0 re-injections!)
    const r2 = await daemon.syncOnce();
    assert.equal(r2.injected, 0, 'Idempotent syncOnce must not re-inject unchanged SHA-256 bundle');
    assert.equal(mockServer.newDocScripts.size, 1);

    // 3) Live config switching across all 4 themes & 3 dock modes
    for (const theme of ['crystal-light', 'warm-dark', 'alabaster-light', 'obsidian-dark']) {
      vmPage.sandbox.__orcaPrismCompanion.applyConfig({ theme });
      assert.equal(vmPage.html.getAttribute('data-orca-prism-theme'), theme);
    }
    for (const dockMode of ['wide-rail', 'collapsed', 'corner-dock']) {
      vmPage.sandbox.__orcaPrismCompanion.applyConfig({ dockMode });
      assert.equal(vmPage.sandbox.__orcaPrismCompanion.getState().mascots.dockMode, dockMode);
    }

    // 4) Clean teardown FSM: removes Page.addScriptToEvaluateOnNewDocument + disposes DOM/CSS/listeners/videos
    const stopRes = await daemon.stop({ teardown: true });
    assert.equal(stopRes.stopped, true);
    assert.equal(stopRes.teardownReports.length, 1);
    assert.equal(stopRes.teardownReports[0].disposed, true);
    assert.equal(stopRes.teardownReports[0].remainingNodes, 0, '0 companion DOM nodes may remain');
    assert.equal(stopRes.teardownReports[0].remainingStyles, 0, '0 companion <style> tags may remain');
    assert.equal(stopRes.teardownReports[0].htmlAttrCleared, true);
    assert.equal(mockServer.newDocScripts.size, 0, 'Page.removeScriptToEvaluateOnNewDocument must clear script ID');
    assert.equal(vmPage.sandbox.__orcaPrismCompanion, undefined);
    assert.equal(vmPage.winListenerCount(), 0, '0 leaked window listeners after dispose()');
    assert.equal(vmPage.docListenerCount(), 0, '0 leaked document listeners after dispose()');
    assert.equal(vmPage.hostVideo.paused, false, 'Host background video must be restored on dispose()');

    // Verify ONLY allowlisted CDP methods were sent during entire lifecycle
    for (const m of mockServer.methodsSeen) {
      assert.equal(orcaCdp.isAllowedCdpMethod(m), true, `Unexpected CDP method sent: ${m}`);
    }
  } finally {
    await mockServer.close();
    fs.rmSync(tmpStateDir, { recursive: true, force: true });
  }
});

test('Gate 3.2: MS-SHLLINK Orca.lnk append->strip byte-exact roundtrip & --dry-run safety (temp fixtures only)', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-lnk-gate-'));
  const shortcutDir = path.join(tmpDir, 'shortcuts');
  const stateDir = path.join(tmpDir, 'state');
  fs.mkdirSync(shortcutDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });

  try {
    // Fixture 1: Orca.lnk with empty args
    const orcaEmptyPath = path.join(shortcutDir, 'Orca.lnk');
    const origEmptyBuf = orcaLnk.buildSyntheticWindowsLnkBuffer(
      'C:\\Users\\Test\\AppData\\Local\\Programs\\orca\\Orca.exe',
      '',
      { workingDir: 'C:\\Users\\Test\\AppData\\Local\\Programs\\orca', iconLocation: 'C:\\Users\\Test\\AppData\\Local\\Programs\\orca\\Orca.exe' }
    );
    fs.writeFileSync(orcaEmptyPath, origEmptyBuf);

    // Fixture 2: Orca.lnk with pre-existing quoted user arguments
    const orcaWithArgsPath = path.join(shortcutDir, 'Orca Work.lnk');
    const origArgsBuf = orcaLnk.buildSyntheticWindowsLnkBuffer(
      'C:\\Users\\Test\\AppData\\Local\\Programs\\orca\\Orca.exe',
      '--user-data-dir "C:\\Users\\Test\\Orca Profile" --enable-gpu'
    );
    fs.writeFileSync(orcaWithArgsPath, origArgsBuf);

    // Fixture 3: Non-Orca & Uninstall shortcuts (MUST NEVER be touched!)
    const uninstallPath = path.join(shortcutDir, 'Uninstall Orca.lnk');
    const origUninstallBuf = orcaLnk.buildSyntheticWindowsLnkBuffer(
      'C:\\Users\\Test\\AppData\\Local\\Programs\\orca\\Uninstall Orca.exe',
      ''
    );
    fs.writeFileSync(uninstallPath, origUninstallBuf);

    const otherAppPath = path.join(shortcutDir, 'Notepad.lnk');
    const origOtherBuf = orcaLnk.buildSyntheticWindowsLnkBuffer('C:\\Windows\\notepad.exe', '');
    fs.writeFileSync(otherAppPath, origOtherBuf);

    // 1) --dry-run must NOT modify any fixture!
    const dryRes = await runInstall({
      dryRun: true,
      startDaemon: false,
      shortcutsDir: [shortcutDir],
      stateDir,
    });
    assert.equal(dryRes.dryRun, true);
    assert.equal(dryRes.shortcuts.discovered, 2);
    assert.equal(dryRes.shortcuts.patched.length, 2);
    assert.equal(Buffer.compare(fs.readFileSync(orcaEmptyPath), origEmptyBuf), 0, 'dry-run must not write Orca.lnk');
    assert.equal(Buffer.compare(fs.readFileSync(orcaWithArgsPath), origArgsBuf), 0, 'dry-run must not write Orca Work.lnk');

    // 2) Real patch on temp fixtures
    const patchRes = orcaLnk.patchOrcaShortcutsSync({ searchDirs: [shortcutDir], stateDir, dryRun: false });
    assert.equal(patchRes.discovered, 2);
    assert.equal(patchRes.patched.length, 2);

    const parsedEmptyPatched = orcaLnk.readWindowsLnkFileSync(orcaEmptyPath);
    assert.equal(parsedEmptyPatched.arguments, '--remote-debugging-port=0');
    const parsedArgsPatched = orcaLnk.readWindowsLnkFileSync(orcaWithArgsPath);
    assert.equal(
      parsedArgsPatched.arguments,
      '--user-data-dir "C:\\Users\\Test\\Orca Profile" --enable-gpu --remote-debugging-port=0'
    );

    // Rollback metadata persisted
    const rec = orcaLnk.readPatchedShortcutsRecord(stateDir);
    assert.equal(rec.patchedPaths.length, 2);

    // Non-Orca & uninstaller untouched byte-for-byte
    assert.equal(Buffer.compare(fs.readFileSync(uninstallPath), origUninstallBuf), 0);
    assert.equal(Buffer.compare(fs.readFileSync(otherAppPath), origOtherBuf), 0);

    // 3) Idempotent second patch -> 0 changes
    const patchAgain = orcaLnk.patchOrcaShortcutsSync({ searchDirs: [shortcutDir], stateDir, dryRun: false });
    assert.equal(patchAgain.patched.length, 0);
    assert.equal(patchAgain.alreadyEnabled.length, 2);

    // 4) Restore via uninstall -> 100% BYTE-EXACT roundtrip!
    const uninstRes = await runUninstall({ dryRun: false, shortcutsDir: [shortcutDir], stateDir, port: 0 });
    assert.equal(uninstRes.shortcuts.restored.length, 2);
    assert.equal(
      Buffer.compare(fs.readFileSync(orcaEmptyPath), origEmptyBuf),
      0,
      'Empty-args Orca.lnk must roundtrip byte-for-byte identical!'
    );
    assert.equal(
      Buffer.compare(fs.readFileSync(orcaWithArgsPath), origArgsBuf),
      0,
      'Quoted-args Orca.lnk must roundtrip byte-for-byte identical!'
    );
    assert.equal(fs.existsSync(orcaLnk.getPatchedShortcutsFilePath(stateDir)), false, '.patched-shortcuts.json must be cleaned');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Gate 3.3: probe-orca-compat.mjs 3-tier selector contract verification (OK / FALLBACK_ONLY / BROKEN_CRITICAL)', () => {
  const fullOrcaHtml = `<!doctype html><html><head><title>Orca</title></head><body>
    <div class="theme-background-video"><video muted loop></video></div>
    <div id="root">
      <header class="titlebar bg-tab-bar"></header>
      <div data-app-left-column="1"><aside data-worktree-sidebar-container="1" class="bg-worktree-sidebar"></aside></div>
      <main data-workspace-shell-content="1" data-terminal-chat-pane="1">
        <div data-native-chat-root="1">
          <div data-native-chat-dock="1"><div data-native-chat-prompt-editor="1" contenteditable="true"></div></div>
        </div>
      </main>
      <aside data-right-sidebar-panel="1"></aside>
      <footer data-orca-status-bar="1"></footer>
    </div>
  </body></html>`;

  const okReport = runHtmlStringProbe(fullOrcaHtml, { strictAll: true });
  assert.equal(okReport.overallStatus, orcaSelectors.PROBE_STATUSES.OK);
  assert.equal(okReport.counts.brokenCritical, 0);
  assert.ok(okReport.counts.primary >= 9, `Expected >=9 primary selector matches, got ${okReport.counts.primary}`);

  // Fallback-only Orca DOM (missing primary data-app-left-column, falls back to .bg-worktree-sidebar)
  const fallbackHtml = `<!doctype html><html><body>
    <div id="root">
      <header class="titlebar"></header>
      <aside class="bg-worktree-sidebar"></aside>
      <main data-native-chat-root="1"><form></form></main>
      <footer data-orca-status-bar="1"></footer>
    </div>
  </body></html>`;
  const fbReport = runHtmlStringProbe(fallbackHtml, { strictAll: true });
  assert.equal(fbReport.overallStatus, orcaSelectors.PROBE_STATUSES.FALLBACK_ONLY);

  // Broken critical DOM (missing #root & [data-native-chat-root] & status bar)
  const brokenReport = runHtmlStringProbe('<!doctype html><html><body><span>empty</span></body></html>', { strictAll: true });
  assert.equal(brokenReport.overallStatus, orcaSelectors.PROBE_STATUSES.BROKEN_CRITICAL);
  assert.ok(brokenReport.counts.brokenCritical >= 2);
});

test('Gate 3.4 (P0-1 & P1-2): Standalone daemon stays alive >2s with no CDP open and uninstall cleanly stops it with 0 stale .daemon.pid', async () => {
  const tmpStateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-daemon-liveness-'));
  const daemonPath = path.join(ROOT, 'src', 'daemon', 'orca-companion-daemon.mjs');
  const pidFile = path.join(tmpStateDir, DAEMON_PID_FILENAME);

  const child = spawn(process.execPath, [daemonPath, '--root', tmpStateDir], {
    cwd: ROOT,
    env: { ...process.env, APPDATA: tmpStateDir, ORCA_CDP_PORT: '' },
    stdio: 'ignore',
    windowsHide: true,
  });

  const spawnedAt = Date.now();
  try {
    // Poll deterministically for .daemon.pid under parallel CPU load while asserting daemon never exits prematurely (~450ms bug)
    let lockRec = null;
    const pidDeadline = spawnedAt + 8000;
    while (Date.now() < pidDeadline) {
      assert.equal(child.exitCode, null, 'P0-1: standalone daemon must not exit prematurely when no CDP port is open');
      lockRec = readPidLockRecord(pidFile);
      if (lockRec && lockRec.pid === child.pid) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(lockRec && lockRec.pid === child.pid, '.daemon.pid must hold live daemon PID');

    // Ensure at least 2.2s continuous liveness since spawn (proving standalone daemon stays alive >2s with no CDP open)
    const remainingMs = 2200 - (Date.now() - spawnedAt);
    if (remainingMs > 0) {
      await new Promise((r) => setTimeout(r, remainingMs));
    }
    assert.equal(child.exitCode, null, 'P0-1: standalone daemon must remain alive >2s when no CDP port is open');
    assert.equal(isPidAlive(child.pid), true, 'P0-1: standalone daemon PID must still be running');

    lockRec = readPidLockRecord(pidFile);
    assert.ok(lockRec && lockRec.pid === child.pid, '.daemon.pid must hold live daemon PID');

    // Run uninstall -> must persist enabled:false, stop daemon, wait until exited, and remove .daemon.pid
    const uninst = await runUninstall({ dryRun: false, shortcutsDir: [], stateDir: tmpStateDir, port: 0 });
    assert.equal(uninst.stoppedDaemonPid, child.pid);
    assert.equal(uninst.daemonExitedCleanly, true, 'P1-2: uninstall must confirm daemon exit before returning');
    assert.equal(isPidAlive(child.pid), false, 'Daemon PID must be dead after uninstall');
    assert.equal(fs.existsSync(pidFile), false, '0 stale .daemon.pid left behind');
  } finally {
    if (isPidAlive(child.pid)) {
      try { process.kill(child.pid, 'SIGTERM'); } catch {}
    }
    fs.rmSync(tmpStateDir, { recursive: true, force: true });
  }
});

test('Gate 3.5 (P1-2 & P2-7): Daemon always binds session-scoped new-doc script when liveHash matches & pre-DOMContentLoaded dispose cancels boot', async () => {
  const tmpStateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-p12-p27-'));
  const vmPage = createBrowserVmPage();
  const mockServer = await startMockOrcaCdpServer(vmPage);

  try {
    // Pre-inject the exact bundle into vmPage WITHOUT registering newDocScripts on mockServer (simulating closed install session)
    const bundle = bundleMod.buildCompanionBundle({}, { rootDir: ROOT });
    vmPage.evaluate(bundle.source);
    assert.equal(mockServer.newDocScripts.size, 0);

    // Daemon connects -> even though liveHash === bundle.contentHash, daemon MUST bind its own session-scoped Page.addScriptToEvaluateOnNewDocument!
    const daemon = new OrcaCompanionDaemon({
      rootDir: tmpStateDir,
      port: mockServer.port,
      unrefTimer: true,
      bundleBuilder: {
        buildCompanionBundle: (cfg) => bundleMod.buildCompanionBundle(cfg, { rootDir: ROOT }),
        buildConfigApplyExpression: bundleMod.buildConfigApplyExpression,
        buildTeardownExpression: bundleMod.buildTeardownExpression,
      },
    });
    const res = await daemon.syncOnce();
    assert.equal(res.injected, 0, 'Already-injected page must not double-evaluate bundle');
    assert.equal(mockServer.newDocScripts.size, 1, 'P1-2: Daemon session must own its own Page.addScriptToEvaluateOnNewDocument registration');
    await daemon.stop({ teardown: true });
    assert.equal(mockServer.newDocScripts.size, 0);

    // P2-7: Pre-DOMContentLoaded cancellation
    const dclPage = createBrowserVmPage();
    const dclHandlers = [];
    dclPage.document.readyState = 'loading';
    dclPage.document.addEventListener = (type, fn) => { if (type === 'DOMContentLoaded') dclHandlers.push(fn); };
    dclPage.document.removeEventListener = (type, fn) => {
      if (type === 'DOMContentLoaded') {
        const i = dclHandlers.indexOf(fn);
        if (i >= 0) dclHandlers.splice(i, 1);
      }
    };
    const queuedState = dclPage.evaluate(bundle.source);
    assert.equal(queuedState.queued, true);
    assert.equal(dclHandlers.length, 1);
    dclPage.evaluate(bundleMod.buildTeardownExpression());
    assert.equal(dclHandlers.length, 0, 'P2-7: dispose() before DOMContentLoaded must unregister listener');
    assert.equal(dclPage.document.getElementById('orca-prism-bg-root'), null);
  } finally {
    await mockServer.close();
    fs.rmSync(tmpStateDir, { recursive: true, force: true });
  }
});
