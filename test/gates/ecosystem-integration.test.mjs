// Gate 5: Stage 2 Full-Window Ecosystem Integration — Bundle, Verified Orca Bridge, Reviewed Tracker, 1-Click Jump, Stage Lifecycle & 0-Leak
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));
const terrainMod = require(path.join(ROOT, 'src', 'runtime', 'orca-terrain-physics.js'));
const lifecycleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-lifecycle-fsm.js'));
const behaviorDirectorMod = require(path.join(ROOT, 'src', 'runtime', 'orca-behavior-director.js'));
const comicBubblesMod = require(path.join(ROOT, 'src', 'runtime', 'orca-comic-bubbles.js'));
const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));
const stageMod = require(path.join(ROOT, 'src', 'runtime', 'orca-ecosystem-stage.js'));
const mascotDockMod = require(path.join(ROOT, 'src', 'runtime', 'orca-mascot-dock.js'));
const configMod = require(path.join(ROOT, 'src', 'config', 'companion-config.cjs'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const dualRig = require(path.join(ROOT, 'vendor', 'dual-mascot-rig.js'));
const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));
const faithful32 = require(path.join(ROOT, 'vendor', 'faithful-32px-originals.js'));

function createMiniStageDom(opts = {}) {
  const vw = opts.width ?? 1600;
  const vh = opts.height ?? 1000;
  const dpr = opts.dpr ?? 1.5;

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

  const drawOps = { clearRect: 0, fillRect: 0, drawImage: 0, clip: 0, rotate: 0, quadraticCurveTo: 0, fillText: 0 };

  const makeEl = (tagName, rectOverride = null) => {
    const em = makeEmitter();
    const attrs = new Map();
    const children = [];
    const classes = new Set();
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
      replaceChild(next, old) {
        const idx = children.indexOf(old);
        if (idx >= 0) {
          old.parentNode = null;
          next.parentNode = this;
          children[idx] = next;
        }
        return old;
      },
      get firstChild() { return children[0] || null; },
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
      click() {
        this.dispatchEvent('click', { type: 'click', stopPropagation() {} });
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
      attachShadow() {
        const sr = makeEl('#shadow');
        this.shadowRoot = sr;
        return sr;
      },
      getContext(type) {
        if (type !== '2d') return null;
        return {
          imageSmoothingEnabled: false,
          fillStyle: '#000',
          strokeStyle: '#000',
          globalAlpha: 1,
          lineWidth: 1,
          font: '',
          textAlign: 'left',
          textBaseline: 'alphabetic',
          clearRect() { drawOps.clearRect += 1; },
          fillRect() { drawOps.fillRect += 1; },
          strokeRect() {},
          drawImage() { drawOps.drawImage += 1; },
          fillText() { drawOps.fillText += 1; },
          measureText(t) { return { width: String(t || '').length * 7 }; },
          setTransform() {},
          save() {},
          restore() {},
          translate() {},
          rotate() { drawOps.rotate += 1; },
          beginPath() {},
          rect() {},
          clip() { drawOps.clip += 1; },
          moveTo() {},
          quadraticCurveTo() { drawOps.quadraticCurveTo += 1; },
          stroke() {},
          setLineDash() {},
        };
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
  html.clientWidth = vw;
  html.clientHeight = vh;

  // Build realistic Orca v1.4.287 shell inside #root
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

  const docEm = makeEmitter();
  const winEm = makeEmitter();
  const activeCbs = new Set();
  const botCbs = new Set();
  const resizeObservers = [];
  const mutationObservers = [];
  const rafs = new Map();
  let seq = 1;
  let now = 1000;

  const doc = {
    hidden: false,
    visibilityState: 'visible',
    baseURI: 'file:///C:/Users/Test/AppData/Local/Programs/orca/resources/out/renderer/index.html',
    documentElement: html,
    head,
    body,
    defaultView: null,
    createElement: (t) => makeEl(t),
    createDocumentFragment: () => makeEl('#fragment'),
    getElementById(id) {
      const find = (n) => {
        if (n.id === id) return n;
        for (const c of n.children) { const hit = find(c); if (hit) return hit; }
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

  const activeTimeouts = new Set();
  const win = {
    document: doc,
    innerWidth: vw,
    innerHeight: vh,
    devicePixelRatio: dpr,
    performance: { now: () => now, getEntriesByType: () => [] },
    setTimeout: (fn, ms) => {
      const id = setTimeout(() => {
        activeTimeouts.delete(id);
        fn();
      }, ms);
      activeTimeouts.add(id);
      return id;
    },
    clearTimeout: (id) => {
      activeTimeouts.delete(id);
      clearTimeout(id);
    },
    requestAnimationFrame(fn) { const id = seq++; rafs.set(id, fn); return id; },
    cancelAnimationFrame(id) { rafs.delete(id); },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    ResizeObserver: class {
      constructor(cb) { this.cb = cb; this.active = false; this.targets = new Set(); resizeObservers.push(this); }
      observe(el) { this.active = true; if (el) this.targets.add(el); }
      unobserve(el) { this.targets.delete(el); }
      disconnect() { this.active = false; this.targets.clear(); }
      trigger(entries = []) { if (this.active) this.cb(entries); }
    },
    MutationObserver: class {
      constructor(cb) { this.cb = cb; this.active = false; this.target = null; this.options = null; mutationObservers.push(this); }
      observe(target, options) { this.active = true; this.target = target; this.options = options; }
      disconnect() { this.active = false; }
      trigger(records = []) { if (this.active) this.cb(records); }
    },
    api: {
      ui: {
        onWindowActiveChanged(cb) { activeCbs.add(cb); return () => activeCbs.delete(cb); },
      },
      botChanges: {
        onChanged(cb) { botCbs.add(cb); return () => botCbs.delete(cb); },
      },
      runtime: {
        call: async () => ({ ok: true, result: { bots: [] } }),
      },
    },
    addEventListener: winEm.addEventListener,
    removeEventListener: winEm.removeEventListener,
    dispatchEvent: winEm.dispatchEvent,
    listenerCount: winEm.listenerCount,
    _emitWindowActive(v) { for (const cb of [...activeCbs]) cb(v); },
    _ipcCount: () => activeCbs.size + botCbs.size,
    _rafs: rafs,
    _timeouts: activeTimeouts,
    _mutationObservers: mutationObservers,
    _resizeObservers: resizeObservers,
    _advanceNow(ms) { now += ms; },
  };
  doc.defaultView = win;
  return { doc, win, body, root, makeEl, drawOps };
}

test('Gate 5.1: Companion bundle includes all v2 ecosystem modules, evaluates idempotently, and preserves 0-leak dispose', () => {
  const b1 = bundleMod.buildCompanionBundle({ dockMode: 'ecosystem', theme: 'obsidian-dark' }, { rootDir: ROOT });
  const b2 = bundleMod.buildCompanionBundle({ dockMode: 'ecosystem', theme: 'obsidian-dark' }, { rootDir: ROOT });
  assert.equal(b1.contentHash, b2.contentHash, 'Bundle SHA-256 contentHash must be deterministic');
  assert.ok(b1.source.includes('__ORCA_PRISM_BRIDGE__'));
  assert.ok(b1.source.includes('__ORCA_PRISM_MODEL_INSIGNIA__'));
  assert.ok(b1.source.includes('__ORCA_PRISM_TERRAIN__'));
  assert.ok(b1.source.includes('__ORCA_PRISM_LIFECYCLE__'));
  assert.ok(b1.source.includes('__ORCA_PRISM_BEHAVIOR_DIRECTOR__'));
  assert.ok(b1.source.includes('__ORCA_PRISM_COMIC_BUBBLES__'));
  assert.ok(b1.source.includes('__ORCA_PRISM_ECOSYSTEM_STAGE__'));
  assert.ok(b1.source.includes('__ORCA_PRISM_COMPANION__'));

  const { doc, win } = createMiniStageDom();
  const sandbox = {
    ...win,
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
    RegExp,
    Error,
    URL,
    Uint8Array,
    Int32Array,
    Float32Array,
    Float64Array,
    setInterval: () => 0,
    clearInterval: () => {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  doc.defaultView = sandbox;
  const ctx = vm.createContext(sandbox);

  const state1 = vm.runInContext(b1.source, ctx);
  assert.equal(state1.active, true);
  assert.ok(sandbox.__ORCA_PRISM_COMPANION__);
  assert.ok(sandbox.__ORCA_PRISM_ECOSYSTEM__);
  assert.ok(doc.getElementById('orca-prism-ecosystem-canvas'));

  // Re-inject idempotency
  const state2 = vm.runInContext(b1.source, ctx);
  assert.equal(state2.contentHash, state1.contentHash);

  // Clean teardown leaves 0 nodes, 0 styles, 0 listeners, 0 globals
  const td = vm.runInContext(bundleMod.buildTeardownExpression(), ctx);
  assert.equal(td.disposed, true);
  assert.equal(td.remainingNodes, 0);
  assert.equal(td.remainingStyles, 0);
  assert.equal(sandbox.__ORCA_PRISM_COMPANION__, undefined);
  assert.equal(sandbox.__ORCA_PRISM_ECOSYSTEM__, undefined);
  assert.equal(win.listenerCount(), 0);
  assert.equal(doc.listenerCount(), 0);
  assert.equal(win._ipcCount(), 0);
});

test('Gate 5.2: orca-orca-bridge.js contracts — store discovery, R4 P2 #1 filter, subagents, 4-tier model waterfall, affiliation & phase classifier', async () => {
  // 1. parsePaneKey (3 disjoint key formats)
  assert.deepEqual(bridgeMod.parsePaneKey('tab123:leaf-uuid-1'), {
    kind: 'terminal',
    sessionId: null,
    tabId: 'tab123',
    leafId: 'leaf-uuid-1',
  });
  assert.deepEqual(bridgeMod.parsePaneKey('structured-agent-session-sess42:leaf-det'), {
    kind: 'structured',
    sessionId: 'sess42',
    tabId: 'structured-agent-session-sess42',
    leafId: 'leaf-det',
  });
  assert.deepEqual(bridgeMod.parsePaneKey('tab123:leaf-1\u0000subagent:sub-9'), {
    kind: 'subagent',
    parentPaneKey: 'tab123:leaf-1',
    subagentId: 'sub-9',
  });

  // 2. R4 P2 Fix #1 + R5 P2-2 unconditional metadata & unconfirmed ghost filtering
  assert.equal(bridgeMod.shouldIgnoreAgentStatusPacket({ restoredUnconfirmed: true, state: 'working' }), true);
  assert.equal(bridgeMod.shouldIgnoreAgentStatusPacket({ providerSessionOnly: true }), true);
  assert.equal(bridgeMod.shouldIgnoreAgentStatusPacket({ programStatusOnly: true }), true);
  assert.equal(bridgeMod.shouldIgnoreAgentStatusPacket({ providerSessionOnly: true, state: 'working' }), true);
  assert.equal(bridgeMod.shouldIgnoreAgentStatusPacket({ programStatusOnly: true, state: 'working' }), true);
  assert.equal(bridgeMod.shouldIgnoreAgentStatusPacket({ rowSource: 'subagent', state: 'working' }), true);
  assert.equal(mascotDockMod.extractAgentState({ restoredUnconfirmed: true, state: 'working' }), null);
  assert.equal(mascotDockMod.extractAgentState({ providerSessionOnly: true }), null);
  assert.equal(mascotDockMod.extractAgentState({ providerSessionOnly: true, state: 'working' }), null);
  assert.equal(mascotDockMod.extractAgentState({ programStatusOnly: true, state: 'working' }), null);

  // 3. Hash- & minifier-resilient acquireOrcaAppStore()
  const { doc, win, body, makeEl } = createMiniStageDom();
  const preload = makeEl('link');
  preload.setAttribute('rel', 'modulepreload');
  preload.setAttribute('href', './assets/store-XyZ999.js');
  doc.head.appendChild(preload);

  const fakeStoreState = {
    agentStatusByPaneKey: new Map([
      // Main Antigravity structured session with 2 active subagents (NO separate pets!)
      [
        'structured-agent-session-s1:leaf1',
        {
          state: 'working',
          agentType: 'antigravity',
          toolName: 'edit_file',
          worktreeId: 'wt-1',
          model: 'gemini-3.1-pro',
          terminalHandle: 'term_parent_1',
          subagents: [
            { id: 'subA', state: 'working' },
            { id: 'subB', state: 'waiting' },
            { id: 'subDone', state: 'done' },
          ],
        },
      ],
      // Synthetic subagent row -> MUST be skipped!
      [
        'structured-agent-session-s1:leaf1\u0000subagent:subA',
        { state: 'working', agentType: 'antigravity', rowSource: 'subagent', worktreeId: 'wt-1' },
      ],
      // Restored unconfirmed ghost -> MUST be skipped!
      [
        'term-ghost:leafG',
        { state: 'working', restoredUnconfirmed: true, agentType: 'codex', worktreeId: 'wt-1' },
      ],
      // Metadata-only packet without state -> MUST be skipped!
      [
        'term-meta:leafM',
        { providerSessionOnly: true, agentType: 'codex', worktreeId: 'wt-1' },
      ],
      // Spawned external worker -> Tier 2 model fallback via agentLaunchConfigByPaneKey + session affiliation
      [
        'term-worker:leafW',
        {
          state: 'working',
          agentType: 'claude-agent-teams',
          toolName: 'run_command',
          worktreeId: 'wt-1',
        },
      ],
      // Bot-owned child worktree session -> Bot affiliation + Tier 3b bot.launch.model fallback
      [
        'structured-agent-session-sbot:leafB',
        {
          state: 'done',
          agentType: 'omp',
          worktreeId: 'wt-bot-child',
          turnCompletedAt: 9999,
        },
      ],
      // Tier 4 DOM composer model label fallback
      [
        'structured-agent-session-sdom:leafD',
        {
          state: 'done',
          sessionBoundary: true,
          agentType: 'dsh',
          worktreeId: 'wt-1',
        },
      ],
    ]),
    agentLaunchConfigByPaneKey: {
      'term-worker:leafW': { launchConfig: { model: 'claude-opus-4-6' } },
    },
    runtimeAgentOrchestrationByPaneKey: {
      'term-worker:leafW': {
        parentTerminalHandle: 'term_parent_1',
        taskId: 'task_99',
        dispatchId: 'ctx_99',
        orchestrationRunId: 'run-77',
        displayName: 'Review Worker',
      },
    },
    remoteAgentOrchestrationByHost: {},
    unifiedTabsByWorktree: {
      'wt-1': [
        { id: 'tab-s1', contentType: 'agent-session', entityId: 's1', groupId: 'g1', label: 'Main Chat' },
        { id: 'tab-sdom', contentType: 'agent-session', entityId: 'sdom', groupId: 'g1', label: 'DOM Model Chat' },
      ],
      'wt-bot-child': [
        { id: 'tab-sbot', contentType: 'agent-session', entityId: 'sbot', groupId: 'g2', label: 'Bot Task' },
      ],
    },
    tabsByWorktree: {},
    repos: [{ id: 'repo-1', displayName: 'ObsidianPrism', badgeColor: '#669DF6' }],
    worktreesByRepo: {
      'repo-1': [
        { id: 'wt-1', repoId: 'repo-1', displayName: 'main' },
        { id: 'wt-bot-child', repoId: 'repo-1', displayName: 'bot-branch', parentWorktreeId: 'folder-bot-1' },
      ],
    },
    folderWorkspaces: [{ id: 'folder-bot-1', displayName: 'Xiaoji Bot Home' }],
    worktreeLineageById: {
      'wt-bot-child': { parentWorktreeId: 'folder-bot-1' },
    },
  };

  // Mount DOM composer model label for Tier 4 test
  const overlayDom = makeEl('div');
  overlayDom.setAttribute('data-structured-agent-session-overlay-tab-id', 'tab-sdom');
  const ctrlDom = makeEl('div');
  ctrlDom.setAttribute('data-composer-control', 'model');
  const lblDom = makeEl('span');
  lblDom.setAttribute('data-composer-label', '1');
  lblDom.textContent = 'DeepSeek R1';
  ctrlDom.appendChild(lblDom);
  overlayDom.appendChild(ctrlDom);
  body.appendChild(overlayDom);

  const mockStore = Object.assign(() => fakeStoreState, {
    getState: () => fakeStoreState,
    subscribe: () => () => {},
  });

  const acquired = await bridgeMod.acquireOrcaAppStore({
    document: doc,
    window: win,
    importModule: async (url) => {
      assert.ok(url.includes('store-XyZ999.js'));
      return { z9: { useAppStore: mockStore } }; // arbitrary minified export key!
    },
  });
  assert.equal(acquired, mockStore);

  const bots = [{ id: 'bot-xiaoji', name: '小叽', folderWorkspaceId: 'folder-bot-1', avatarColor: '#38BDF8', launch: { model: 'deepseek-r1' } }];
  const convs = bridgeMod.discoverLiveConversations(mockStore, bots, { document: doc });

  // Must discover 4 real session conversations (skipping subagent, ghost, metadata-only!) + 1 Resident Bot entity
  const regularConvs = convs.filter((c) => !c.isResident);
  assert.equal(regularConvs.length, 4);
  const resXiaoji = convs.find((c) => c.isResident && c.botId === 'bot-xiaoji');
  assert.ok(resXiaoji, 'Non-paused Bot in bots.list must yield ONE permanent Resident Bot entity');
  assert.equal(resXiaoji.entityKind, 'bot-resident');
  assert.equal(resXiaoji.paneKey, 'bot:bot-xiaoji');

  const cMain = convs.find((c) => c.sessionId === 's1');
  assert.equal(cMain.species, 'cat');
  assert.equal(cMain.model, 'gemini-3.1-pro');
  assert.equal(cMain.activeSubagentCount, 2);
  assert.equal(cMain.phaseInfo.phase, 'working');
  assert.equal(cMain.phaseInfo.subPhase, 'writing');

  const cWorker = convs.find((c) => c.paneKey === 'term-worker:leafW');
  assert.equal(cWorker.species, 'clawd');
  assert.equal(cWorker.model, 'claude-opus-4-6'); // Tier 2
  assert.equal(cWorker.affiliation.ownerKind, 'session');
  assert.equal(cWorker.affiliation.parentSessionId, 'structured-agent-session-s1:leaf1');
  assert.equal(cWorker.phaseInfo.subPhase, 'running');

  const cBot = convs.find((c) => c.sessionId === 'sbot');
  assert.equal(cBot.species, 'pi'); // omp -> pi
  assert.equal(cBot.model, 'deepseek-r1'); // Tier 3b bot.launch.model
  assert.equal(cBot.affiliation.ownerKind, 'bot');
  assert.equal(cBot.affiliation.ownerName, '小叽');
  assert.equal(cBot.phaseInfo.phase, 'completed');
  assert.equal(cBot.phaseInfo.subPhase, 'success');

  const cDom = convs.find((c) => c.sessionId === 'sdom');
  assert.equal(cDom.species, 'whale'); // dsh -> whale
  assert.equal(cDom.model, 'DeepSeek R1'); // Tier 4 DOM fallback
  assert.equal(cDom.phaseInfo.phase, 'idle'); // sessionBoundary excluded!
  assert.equal(cDom.phaseInfo.subPhase, 'session_boundary');

  // Additional classifyWorkPhase checks (error / question / approval / monitoring)
  assert.equal(bridgeMod.classifyWorkPhase({ state: 'done', mainAgent: { outcome: 'failure', failure: { error: 'rate_limit' } } }).subPhase, 'error');
  assert.equal(bridgeMod.classifyWorkPhase({ state: 'working', programStatus: { state: 'blocked', kind: 'permission' } }).subPhase, 'approval');
  assert.equal(bridgeMod.classifyWorkPhase({ state: 'working', workingMode: 'monitoring' }).subPhase, 'monitoring');
});

test('Gate 5.3: Reviewed tracker (2500ms dwell, scroll-to-bottom, manuallyUnread revert) & 1-Click Jump (direct store + pointerdown DOM)', async () => {
  const { doc, win, body, makeEl } = createMiniStageDom();
  const actions = [];

  const storeState = {
    activeView: 'settings',
    activeWorktreeId: 'wt-other',
    activeTabId: 'tab-other',
    folderWorkspaces: [{ id: 'folder-1', displayName: 'Folder1' }],
    groupsByWorktree: {
      'wt-1': { g1: { activeTabId: 'tab-s1' } },
    },
    unifiedTabsByWorktree: {
      'wt-1': [{ id: 'tab-s1', contentType: 'agent-session', entityId: 's1', groupId: 'g1' }],
      'folder-1': [{ id: 'tab-term1', contentType: 'terminal', entityId: 'term1', groupId: 'g2' }],
    },
    terminalLayoutsByTabId: {
      term1: { activeLeafId: 'leafA', ptyIdsByLeafId: { leafA: 'pty1' } },
    },
    agentStatusByPaneKey: new Map([
      ['structured-agent-session-s1:leaf1', { state: 'done', turnCompletedAt: 500 }],
      ['term1:leafA', { state: 'done', turnCompletedAt: 600 }],
    ]),
    acknowledgedAgentsByPaneKey: { 'structured-agent-session-s1:leaf1': 500 }, // MUST NOT auto-mark reviewed!
    manuallyUnreadTurnsByPaneKey: {},
    setActiveView(v) { storeState.activeView = v; actions.push(['setActiveView', v]); },
    setActiveWorktree(id) { storeState.activeWorktreeId = id; actions.push(['setActiveWorktree', id]); },
    setActiveFolderWorkspace(id) { storeState.activeWorktreeId = id; actions.push(['setActiveFolderWorkspace', id]); },
    focusGroup(wt, g) { actions.push(['focusGroup', wt, g]); },
    activateTab(tid, o) { storeState.activeTabId = tid; actions.push(['activateTab', tid, o?.worktreeId]); },
    setActiveTab(tid) { storeState.activeTabId = tid; actions.push(['setActiveTab', tid]); },
    setActiveTabType(t, wt) { actions.push(['setActiveTabType', t, wt]); },
  };
  const store = { getState: () => storeState, subscribe: () => () => {} };

  const reviewedLog = [];
  const unreadLog = [];
  const tracker = bridgeMod.createReviewedSessionTracker({
    document: doc,
    reviewDwellMs: 2500,
    onReviewed: (pk, info) => reviewedLog.push([pk, info.reason]),
    onManuallyUnread: (pk) => unreadLog.push(pk),
  });

  const pk = 'structured-agent-session-s1:leaf1';
  tracker.registerCompletedTurn(pk, 500);

  // Even with acknowledgedAgentsByPaneKey set, NOT reviewed while viewing another worktree
  tracker.tick(3000, store, new Map());
  assert.equal(tracker.isReviewed(pk), false);

  // Switch to wt-1 / terminal view -> 1000ms dwell is NOT enough (< 2500ms)
  storeState.activeView = 'terminal';
  storeState.activeWorktreeId = 'wt-1';
  tracker.tick(1000, store, new Map());
  assert.equal(tracker.isReviewed(pk), false);

  // Another 1600ms -> crosses 2500ms dwell -> reviewed!
  tracker.tick(1600, store, new Map());
  assert.equal(tracker.isReviewed(pk), true);
  assert.deepEqual(reviewedLog[0], [pk, 'dwell']);

  // User manually marks unread in Orca -> immediately reverts back to unread!
  storeState.manuallyUnreadTurnsByPaneKey[pk] = 'manual-1';
  tracker.tick(100, store, new Map());
  assert.equal(tracker.isReviewed(pk), false);
  assert.deepEqual(unreadLog, [pk]);

  // Scroll-to-bottom review check (blocked when jump-latest is visible, passes when hidden)
  const overlay = makeEl('div', { x: 260, y: 38, width: 1000, height: 800 });
  overlay.setAttribute('data-structured-agent-session-overlay-tab-id', 'tab-s1');
  const scroller = makeEl('div');
  scroller.setAttribute('data-native-chat-scroll', '1');
  scroller.scrollHeight = 1000;
  scroller.clientHeight = 500;
  scroller.scrollTop = 480; // 20px from bottom (<= 48px)
  const jumpBtn = makeEl('button', { x: 600, y: 700, width: 80, height: 28 });
  jumpBtn.setAttribute('data-native-chat-jump-latest', '1');
  overlay.appendChild(scroller);
  overlay.appendChild(jumpBtn);
  body.appendChild(overlay);

  const conv = { paneKey: pk, surfaceKind: 'structured', sessionId: 's1', tabId: 'tab-s1', worktreeId: 'wt-1' };
  assert.equal(tracker.notifyScroll(pk, conv, store), false, 'Must NOT review while jump-latest button is visible');
  jumpBtn.remove();
  assert.equal(tracker.notifyScroll(pk, conv, store), true, 'Scroll to bottom with no jump-latest marks reviewed');
  assert.equal(tracker.isReviewed(pk), true);

  // Direct store jump for folder workspace terminal pane + CustomEvent
  storeState.activeView = 'settings';
  storeState.activeWorktreeId = 'wt-1';
  let terminalFocusEv = null;
  win.addEventListener('orca-focus-terminal-pane', (e) => { terminalFocusEv = e; });
  const termConv = { paneKey: 'term1:leafA', surfaceKind: 'terminal', tabId: 'tab-term1', leafId: 'leafA', worktreeId: 'folder-1' };
  const okJump = await bridgeMod.jumpToConversation(store, termConv, { document: doc, window: win });
  assert.equal(okJump, true);
  assert.ok(actions.some((a) => a[0] === 'setActiveView' && a[1] === 'terminal'));
  assert.ok(actions.some((a) => a[0] === 'setActiveFolderWorkspace' && a[1] === 'folder-1'));
  assert.ok(actions.some((a) => a[0] === 'setActiveTab' && a[1] === 'term1'));

  // Flush rAF for terminal focus event
  for (const [, fn] of [...win._rafs.entries()]) { win._rafs.clear(); fn(1016); }
  assert.ok(terminalFocusEv && terminalFocusEv.detail.leafId === 'leafA');

  // DOM fallback must dispatch primary pointerdown (button: 0)
  const sortableTab = makeEl('div');
  sortableTab.setAttribute('data-testid', 'sortable-tab');
  sortableTab.setAttribute('data-tab-id', 'tab-fallback-1');
  const eventsSeen = [];
  sortableTab.addEventListener('pointerdown', (e) => eventsSeen.push(['pointerdown', e.button]));
  sortableTab.addEventListener('click', () => eventsSeen.push(['click']));
  body.appendChild(sortableTab);
  const okDom = await bridgeMod.jumpToConversation(null, { tabId: 'tab-fallback-1' }, { document: doc, window: win });
  assert.equal(okDom, true);
  assert.deepEqual(eventsSeen[0], ['pointerdown', 0]);
});

test('Gate 5.4: Full-Window Ecosystem Stage mount -> hero-cast -> hover tether -> retire clip mask -> 0fps sleep -> 0-leak dispose', () => {
  const { doc, win, body, drawOps } = createMiniStageDom();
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

  // Starts sleeping at 0fps with 0 pets
  assert.equal(stage.getMetrics().sleeping, true);
  assert.equal(win._rafs.size, 0);

  // Launch hero-cast (6 pets: dragon, cat+2 subagents, affiliated worker cat, wall-climbing clawd, Pi Gemini, Pi DeepSeek)
  const snap = stage.runDemoScenario('hero-cast');
  assert.equal(snap.totalPets, 6);
  assert.equal(stage.getMetrics().sleeping, false);
  assert.ok(win._rafs.size > 0 || win._timeouts.size > 0);
  assert.ok(stage.getMetrics().hitboxCount === 6);
  assert.ok(drawOps.rotate > 0, 'Wall-climbing Clawd / airborne pets must apply canvas rotation');

  // Hover affiliated worker -> shows tooltip + draws luminous Bezier silk tether
  const curvesBefore = drawOps.quadraticCurveTo;
  stage.setHoverPet('demo-agy-worker');
  assert.equal(stage.tooltipEl.style.display, 'block');
  assert.ok(drawOps.quadraticCurveTo > curvesBefore, 'Hovering affiliated pet must render silk tether Bezier curve');
  stage.setHoverPet(null);
  assert.equal(stage.tooltipEl.style.display, 'none');

  // Step 0.5s deterministically -> cat enters jump arc, clawd climbs wall, Pi pair moves
  const afterStep = stage.stepSimulationForTest(0.5);
  const clawd = afterStep.pets.find((p) => p.sessionId === 'demo-claude-clawd');
  assert.equal(clawd.surfaceOrientation, 'wall-right');
  const parentCat = afterStep.pets.find((p) => p.sessionId === 'demo-agy-parent');
  assert.equal(parentCat.subagentCount, 2);

  // Sleep gates: blur, modal, hidden -> strict 0 rAF!
  win._emitWindowActive(false);
  assert.equal(stage.getMetrics().sleeping, true);
  assert.equal(win._rafs.size, 0);
  win._emitWindowActive(true);
  assert.equal(stage.getMetrics().sleeping, false);

  body.setAttribute('data-modal-overlay-open', '1');
  for (const mo of win._mutationObservers) {
    if (mo.target === body) mo.trigger([{ type: 'attributes' }]);
  }
  assert.equal(stage.getMetrics().sleeping, true);
  assert.equal(win._rafs.size, 0);
  body.removeAttribute('data-modal-overlay-open');
  for (const mo of win._mutationObservers) {
    if (mo.target === body) mo.trigger([{ type: 'attributes' }]);
  }
  assert.equal(stage.getMetrics().sleeping, false);

  // Retire-behind-UI clip mask test (default 20s roam / 40s full homing!)
  stage.runDemoScenario('retire-lifecycle');
  stage.controller.markSessionReviewed('retire-cat-1');
  stage.stepSimulationForTest(39.5); // right before 40s default full homing transition
  const clipsBefore = drawOps.clip;
  // Walk to portal and into retiring slide
  let sawHoming = false;
  let sawFarewell = false;
  let sawClippedRetire = false;
  for (let i = 0; i < 400; i += 1) {
    const s = stage.stepSimulationForTest(0.1);
    const p = s.pets[0];
    if (!p) break;
    if (p.stage === 'homing') sawHoming = true;
    if (p.stage === 'retiring' && p.retireSubphase === 'farewell') sawFarewell = true;
    if (p.stage === 'retiring' && p.retireSubphase === 'sliding' && p.clipProgress > 0 && p.clipProgress < 1) {
      sawClippedRetire = true;
    }
  }
  assert.equal(sawHoming, true, 'Must enter homing stage');
  assert.equal(sawFarewell, true, 'Must pass through 0.6s farewell subphase');
  assert.equal(sawClippedRetire, true, 'Must pass through clipped sliding subphase during retire-behind-UI');
  assert.ok(drawOps.clip > clipsBefore, 'Retiring must apply real Canvas2D clip() mask behind UI boundary');
  assert.equal(stage.getSnapshot().totalPets, 0, 'Retired pet must be completely destroyed (0 instances)');
  assert.equal(stage.controller.getInternalCounts().timers, 0);

  // Complete dispose() -> 0 listeners, 0 DOM nodes, 0 IPC subscribers, 0 globals
  stage.dispose();
  host.remove();
  assert.equal(doc.getElementById('orca-prism-ecosystem-canvas'), null);
  assert.equal(win.__ORCA_PRISM_ECOSYSTEM__, undefined);
  assert.equal(win.listenerCount(), 0);
  assert.equal(doc.listenerCount(), 0);
  assert.equal(win._ipcCount(), 0);
});

test('Gate 5.5 (R5 P1-1): Zero per-frame hover layout thrash, 120Hz active FPS cap, calm-rest timer throttle & review tracker throttling', () => {
  const { doc, win, body, makeEl } = createMiniStageDom();
  const scheduledTimeouts = [];
  let tSeq = 1;
  win.setTimeout = (fn, ms) => {
    const id = tSeq++;
    scheduledTimeouts.push({ id, fn, ms, cleared: false });
    return id;
  };
  win.clearTimeout = (id) => {
    const rec = scheduledTimeouts.find((r) => r.id === id);
    if (rec) rec.cleared = true;
  };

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
    perfMode: 'balanced',
  });

  // Instrument tooltip DOM rebuilds & synchronous layout reads
  let replaceChildrenCalls = 0;
  let rectReadCalls = 0;
  const origReplace = stage.tooltipEl.replaceChildren.bind(stage.tooltipEl);
  const origRect = stage.tooltipEl.getBoundingClientRect.bind(stage.tooltipEl);
  stage.tooltipEl.replaceChildren = (...args) => {
    replaceChildrenCalls += 1;
    return origReplace(...args);
  };
  stage.tooltipEl.getBoundingClientRect = () => {
    rectReadCalls += 1;
    return origRect();
  };

  stage.runDemoScenario('hero-cast');
  stage.setHoverPet('demo-agy-worker');
  replaceChildrenCalls = 0;
  rectReadCalls = 0;

  // Simulate 1.0 second at 120Hz VSync (120 rAF callbacks @ 8.333ms)
  const drawsBefore = stage.getMetrics().drawCalls;
  let simMs = win.performance.now();
  for (let i = 0; i < 120; i += 1) {
    simMs += 1000 / 120;
    win._advanceNow(1000 / 120);
    const pending = [...win._rafs.entries()];
    win._rafs.clear();
    for (const [, fn] of pending) fn(simMs);
  }
  const drawsOver1s = stage.getMetrics().drawCalls - drawsBefore;

  assert.ok(replaceChildrenCalls <= 2, `Expected <=2 tooltip replaceChildren calls during 120Hz hover, got ${replaceChildrenCalls}`);
  assert.ok(rectReadCalls <= 2, `Expected <=2 tooltip getBoundingClientRect calls during 120Hz hover, got ${rectReadCalls}`);
  assert.ok(drawsOver1s >= 20 && drawsOver1s <= 64, `Expected 120Hz interactive hover draw rate capped to 20..64 fps, got ${drawsOver1s}`);

  // Calm resting scene in balanced mode must throttle via setTimeout (~84ms) instead of spinning 120Hz rAF
  stage.setHoverPet(null);
  stage.setSyntheticSessions([
    {
      sessionId: 'calm-pet-1',
      agent: 'claude',
      species: 'clawd',
      model: 'claude-sonnet-4-6',
      status: 'reviewed',
      initialStagePatch: {
        stage: 'post_review_resting',
        x: 520,
        y: 976,
        vx: 0,
        vy: 0,
        route: null,
        modeRemainingSec: 45,
        celebrating: false,
        inJumpArc: false,
        inDrop: false,
      },
    },
  ], { skipSpawn: false });

  scheduledTimeouts.length = 0;
  // Trigger one rAF tick so scheduleNext sees calm resting scene
  simMs += 34;
  win._advanceNow(34);
  const calmPending = [...win._rafs.entries()];
  win._rafs.clear();
  for (const [, fn] of calmPending) fn(simMs);
  assert.equal(win._rafs.size, 0, 'Calm resting balanced scene must defer next frame to setTimeout instead of immediate rAF');
  assert.ok(
    scheduledTimeouts.some((t) => !t.cleared && t.ms >= 60 && t.ms <= 120),
    `Expected calm-rest setTimeout (~84ms), got ${JSON.stringify(scheduledTimeouts.map((t) => t.ms))}`
  );

  // Review tracker: 0 visible-pane queries when 0 unreviewed sessions, and <=6 DOM probes over 1s (30 ticks) when 1 unreviewed session is visible
  const pk = 'structured-agent-session-u1:leaf1';
  const trackerStoreState = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-1',
    groupsByWorktree: { 'wt-1': { g1: { activeTabId: 'tab-u1' } } },
    unifiedTabsByWorktree: {
      'wt-1': [{ id: 'tab-u1', contentType: 'agent-session', entityId: 'u1', groupId: 'g1' }],
    },
    agentStatusByPaneKey: new Map([
      [pk, { state: 'done', turnCompletedAt: 101 }],
    ]),
    manuallyUnreadTurnsByPaneKey: {},
  };
  const trackerStore = { getState: () => trackerStoreState };
  const overlay = makeEl('div', { x: 260, y: 38, width: 900, height: 600 });
  overlay.setAttribute('data-structured-agent-session-overlay-tab-id', 'tab-u1');
  body.appendChild(overlay);

  const tracker = bridgeMod.createReviewedSessionTracker({
    document: doc,
    reviewDwellMs: 5000,
    domProbeIntervalMs: 200,
  });

  // 0 records -> 0 calls
  for (let i = 0; i < 30; i += 1) tracker.tick(33.33, trackerStore, new Map());
  assert.equal(tracker.getStats().visiblePaneKeyCalls, 0);
  assert.equal(tracker.getStats().domProbeCalls, 0);

  // Register 1 unreviewed turn -> 30 ticks @ 33.33ms (1.0s) must throttle DOM probes to <=6
  const convMap = new Map([[pk, { paneKey: pk, surfaceKind: 'structured', tabId: 'tab-u1', sessionId: 'u1' }]]);
  tracker.registerCompletedTurn(pk, 101);
  for (let i = 0; i < 30; i += 1) tracker.tick(33.33, trackerStore, convMap);
  const probeStats = tracker.getStats();
  assert.ok(probeStats.domProbeCalls >= 1 && probeStats.domProbeCalls <= 6, `Expected <=6 DOM probes in 1s, got ${probeStats.domProbeCalls}`);

  // Once reviewed -> subsequent ticks must call visiblePaneKeyCalls 0 additional times
  tracker.tick(4500, trackerStore, convMap);
  assert.equal(tracker.isReviewed(pk), true);
  const callsAfterReviewed = tracker.getStats().visiblePaneKeyCalls;
  for (let i = 0; i < 30; i += 1) tracker.tick(33.33, trackerStore, convMap);
  assert.equal(tracker.getStats().visiblePaneKeyCalls, callsAfterReviewed, 'Reviewed-only tracker must short-circuit before visiblePaneKeys');

  stage.dispose();
  host.remove();
});

test('Gate 5.6 (R5 P1-2 + P2-7): Integrated Bridge + Lifecycle FSM manual-unread revert, fast consecutive turn, and 0x0 overlay dwell guard', async () => {
  const { doc, win, body, makeEl } = createMiniStageDom();
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const pk = 'structured-agent-session-s1:leaf1';
  const overlay = makeEl('div', { x: 0, y: 0, width: 0, height: 0 });
  overlay.setAttribute('data-structured-agent-session-overlay-tab-id', 'tab-s1');
  body.appendChild(overlay);

  let storeState = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-1',
    activeTabId: 'tab-s1',
    groupsByWorktree: { 'wt-1': { g1: { activeTabId: 'tab-s1' } } },
    unifiedTabsByWorktree: {
      'wt-1': [{ id: 'tab-s1', contentType: 'agent-session', entityId: 's1', groupId: 'g1', label: 'Primary Chat' }],
    },
    tabsByWorktree: {},
    repos: [{ id: 'r1', displayName: 'OrcaRepo' }],
    worktreesByRepo: { r1: [{ id: 'wt-1', repoId: 'r1', displayName: 'main' }] },
    folderWorkspaces: [],
    worktreeLineageById: {},
    agentStatusByPaneKey: new Map([
      [pk, { state: 'done', agentType: 'antigravity', model: 'gemini-3.1-pro', worktreeId: 'wt-1', turnCompletedAt: 1001 }],
    ]),
    manuallyUnreadTurnsByPaneKey: {},
    acknowledgedAgentsByPaneKey: {},
  };

  const subs = new Set();
  const mockStore = {
    getState: () => storeState,
    subscribe: (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    emitPatch(patch) {
      const prev = storeState;
      storeState = { ...storeState, ...patch };
      for (const fn of [...subs]) fn(storeState, prev);
    },
  };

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
    store: mockStore,
    enableLiveBridge: true,
    autoStart: true,
  });

  await stage.ready;
  // Finish initial spawn animation (0.75s)
  stage.stepSimulationForTest(0.8);
  assert.equal(stage.controller.getPet(pk).stage, 'completed_unread');
  assert.equal(stage.controller.getPet(pk).focused, false, '0x0 hidden overlay must not set pet.focused=true');

  // P2-7: Even after 3.5s dwell, 0x0 overlay must NOT auto-review (deferAutoReview: true + isOverlayRectVisible guard)
  stage.stepSimulationForTest(3.5);
  assert.equal(stage.controller.getPet(pk).stage, 'completed_unread', '0x0 hidden overlay must NOT auto-review');

  // Now reveal the overlay (900x600) and emit store change + dwell 2.7s -> bridge marks reviewed -> post_review_roaming
  overlay._rect = { x: 260, y: 38, width: 900, height: 600 };
  mockStore.emitPatch({ activeTabId: 'tab-s1', groupsByWorktree: { 'wt-1': { g1: { activeTabId: 'tab-s1' } } } });
  assert.equal(stage.controller.getPet(pk).focused, true);
  stage.stepSimulationForTest(2.7);
  assert.equal(stage.controller.getPet(pk).stage, 'post_review_roaming', 'Visible overlay after >=2.5s dwell must become post_review_roaming');

  // P1-2a: User marks session manually unread in Orca store -> MUST immediately revert to completed_unread!
  mockStore.emitPatch({ manuallyUnreadTurnsByPaneKey: { [pk]: 'manual-token-1' } });
  assert.equal(stage.controller.getPet(pk).stage, 'completed_unread', 'manuallyUnreadTurnsByPaneKey must revert pet to completed_unread');
  assert.equal(stage.controller.getPet(pk).reviewed, false);

  // Review again via 2.7s dwell
  stage.stepSimulationForTest(2.7);
  assert.equal(stage.controller.getPet(pk).stage, 'post_review_roaming');

  // P1-2b: Fast consecutive completed turn (new turnCompletedAt without intermediate working state) -> resets to completed_unread + celebrating!
  mockStore.emitPatch({
    agentStatusByPaneKey: new Map([
      [pk, { state: 'done', agentType: 'antigravity', model: 'gemini-3.1-pro', worktreeId: 'wt-1', turnCompletedAt: 2002 }],
    ]),
  });
  const afterFastTurn = stage.controller.getPet(pk);
  assert.equal(afterFastTurn.stage, 'completed_unread', 'New turnCompletedAt must reset reviewed pet back to completed_unread');
  assert.equal(afterFastTurn.celebrating, true);

  stage.dispose();
  host.remove();
  assert.equal(subs.size, 0, 'Store subscription must be unsubscribed on dispose');
  assert.equal(win.listenerCount(), 0);
  assert.equal(doc.listenerCount(), 0);
});

test('Gate 5.7 (R5 P2-1..P2-8): Chinese tooltip, unfocused roam click-to-jump, layout/scroll terrain rebuild, Grok/Mistral contrast, Dragon/Whale snap-free spawn, fallback model & sleep hooks, ecosystem default', async () => {
  const { doc, win, body, root, makeEl } = createMiniStageDom();

  // Mount scrollable left worktree sidebar for P2-3
  const sidebarScroll = makeEl('div', { x: 0, y: 40, width: 256, height: 800 });
  sidebarScroll.setAttribute('data-worktree-sidebar', '1');
  root.appendChild(sidebarScroll);

  // Wire boot isWindowActive, settings API, and reactive matchMedia for P2-6
  let mqlMatches = false;
  const mqlListeners = new Set();
  win.matchMedia = () => ({
    get matches() { return mqlMatches; },
    addEventListener(type, fn) { if (type === 'change') mqlListeners.add(fn); },
    removeEventListener(type, fn) { if (type === 'change') mqlListeners.delete(fn); },
  });

  const settingsCbs = new Set();
  win.api.ui.isWindowActive = async () => false;
  win.api.settings = {
    get: async () => ({ reduceVisualEffects: false }),
    onChanged(cb) { settingsCbs.add(cb); return () => settingsCbs.delete(cb); },
  };

  // Setup mock store for P2-1 unfocused roam click-to-jump & P2-3 activeTabId terrain rebuild
  const jumpedActions = [];
  const pkRoam = 'structured-agent-session-sroam:leafR';
  let storeState = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-other',
    activeTabId: 'tab-other',
    groupsByWorktree: { 'wt-1': { g1: { activeTabId: 'tab-sroam' } } },
    unifiedTabsByWorktree: {
      'wt-1': [{ id: 'tab-sroam', contentType: 'agent-session', entityId: 'sroam', groupId: 'g1', label: 'Roam Session' }],
    },
    tabsByWorktree: {},
    repos: [{ id: 'r1', displayName: 'AlphaRepo' }],
    worktreesByRepo: { r1: [{ id: 'wt-1', repoId: 'r1', displayName: 'main' }] },
    folderWorkspaces: [],
    worktreeLineageById: {},
    agentStatusByPaneKey: new Map([
      [pkRoam, { state: 'done', agentType: 'claude', model: 'grok-4', worktreeId: 'wt-1', turnCompletedAt: 500 }],
    ]),
    manuallyUnreadTurnsByPaneKey: {},
    setActiveView(v) { jumpedActions.push(['view', v]); },
    setActiveWorktree(id) { jumpedActions.push(['wt', id]); },
    focusGroup(wt, g) { jumpedActions.push(['group', wt, g]); },
    activateTab(tid) { jumpedActions.push(['tab', tid]); },
  };
  const storeSubs = new Set();
  const mockStore = {
    getState: () => storeState,
    subscribe: (fn) => { storeSubs.add(fn); return () => storeSubs.delete(fn); },
    emitPatch(patch) {
      const prev = storeState;
      storeState = { ...storeState, ...patch };
      for (const fn of [...storeSubs]) fn(storeState, prev);
    },
  };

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
    store: mockStore,
    enableLiveBridge: true,
    autoStart: true,
    theme: 'obsidian-dark',
  });

  await stage.ready;
  await new Promise((r) => setTimeout(r, 15));

  // P2-6a: Boot isWindowActive() === false must sleep stage at 0fps
  assert.equal(stage.getMetrics().sleeping, true);
  assert.ok(stage.getMetrics().sleepReasons.includes('blur'));
  stage.setWindowActive(true);

  // P2-6b: settings.onChanged({ reduceVisualEffects: true }) sleeps stage -> false wakes
  for (const cb of [...settingsCbs]) cb({ reduceVisualEffects: true });
  assert.ok(stage.getMetrics().sleepReasons.includes('reduce_visual_effects'));
  for (const cb of [...settingsCbs]) cb({ reduceVisualEffects: false });
  assert.ok(!stage.getMetrics().sleepReasons.includes('reduce_visual_effects'));

  // P2-6c: live matchMedia prefers-reduced-motion change sleeps stage -> false wakes
  mqlMatches = true;
  for (const fn of [...mqlListeners]) fn({ matches: true });
  assert.ok(stage.getMetrics().sleepReasons.includes('reduced_motion'));
  mqlMatches = false;
  for (const fn of [...mqlListeners]) fn({ matches: false });
  assert.ok(!stage.getMetrics().sleepReasons.includes('reduced_motion'));

  // P2-1 & P2-4: Hover unfocused post_review_roaming Grok pet -> Chinese tooltip (no "(success)"), Grok dark pill contrast (#F8FAFC), click jumps!
  stage.stepSimulationForTest(0.8);
  stage.controller.markSessionReviewed(pkRoam);
  stage.setHoverPet(pkRoam);
  const collectText = (node) => (node.textContent || '') + (node.children || []).map(collectText).join(' ');
  const roamTipText = collectText(stage.tooltipEl);
  assert.ok(roamTipText.includes('阅后漫游'), `Expected 阅后漫游 in tooltip, got: ${roamTipText}`);
  assert.ok(!roamTipText.includes('(success)'), `Raw English (success) must not appear in tooltip: ${roamTipText}`);
  assert.ok(roamTipText.includes('单击直达该会话标签页'), `Unfocused roaming live pet must advertise jump: ${roamTipText}`);

  const findPillCss = (node) => {
    if (node.style?.cssText && node.style.cssText.includes('font-family:Consolas')) return node.style.cssText;
    for (const c of node.children || []) {
      const hit = findPillCss(c);
      if (hit) return hit;
    }
    return '';
  };
  assert.ok(findPillCss(stage.tooltipEl).includes('color:#F8FAFC'), 'Dark-mode Grok pill must use #F8FAFC contrast ink');

  stage.clickPet(pkRoam);
  assert.ok(jumpedActions.some((a) => a[0] === 'tab' && a[1] === 'tab-sroam'), 'Clicking unfocused roaming live pet must jumpTo conversation');

  // P2-3: activeTabId change & sidebar scroll trigger debounced terrain rebuild
  const rebuildsBefore = stage.getMetrics().terrainRebuilds;
  mockStore.emitPatch({ activeTabId: 'tab-new-2' });
  await new Promise((r) => setTimeout(r, 175));
  const rebuildsAfterTab = stage.getMetrics().terrainRebuilds;
  assert.ok(rebuildsAfterTab > rebuildsBefore, 'activeTabId store change must schedule terrain rebuild');

  doc.dispatchEvent('scroll', { type: 'scroll', target: sidebarScroll });
  await new Promise((r) => setTimeout(r, 175));
  assert.ok(stage.getMetrics().terrainRebuilds > rebuildsAfterTab, 'Sidebar scroll must schedule terrain rebuild');

  // P2-1 + P2-4 on hero-cast & Mistral contrast
  stage.runDemoScenario('hero-cast');
  stage.setHoverPet('demo-agy-worker');
  const heroWorkerTip = collectText(stage.tooltipEl);
  assert.ok(heroWorkerTip.includes('工作中 · 编写修改'), `Expected localized Chinese sub-phase, got: ${heroWorkerTip}`);
  assert.ok(!heroWorkerTip.includes('(writing)'), `Raw English (writing) must not appear: ${heroWorkerTip}`);

  stage.setSyntheticSessions([
    {
      sessionId: 'mistral-check',
      agent: 'codex',
      species: 'dragon',
      model: 'mistral-large-2',
      status: 'working',
      activityKind: 'thinking',
    },
  ]);
  stage.setHoverPet('mistral-check');
  assert.ok(findPillCss(stage.tooltipEl).includes('color:#FEF08A'), 'Dark-mode Mistral pill must use #FEF08A contrast ink');

  // P2-5: Dragon & Whale spawning from high left-sidebar portal (y=198, statusBarY=976) must have 0px vertical snap
  stage.setSyntheticSessions([
    { sessionId: 'snap-dragon', agent: 'codex', species: 'dragon', model: 'gpt-5.4', projectKey: 'orca-main', status: 'working' },
    { sessionId: 'snap-whale', agent: 'dsh', species: 'whale', model: 'deepseek-v3', projectKey: 'orca-main', status: 'working' },
  ], { skipSpawn: false });

  const dragonSpawn0 = stage.controller.getPet('snap-dragon');
  const whaleSpawn0 = stage.controller.getPet('snap-whale');
  assert.equal(dragonSpawn0.stage, 'spawning');
  assert.equal(whaleSpawn0.stage, 'spawning');
  assert.ok(Math.abs(dragonSpawn0.y - stage.getTerrain().statusBarY) <= 2, `Dragon spawn must originate at floor junction, got y=${dragonSpawn0.y}`);
  assert.ok(Math.abs(whaleSpawn0.y - stage.getTerrain().statusBarY) <= 2, `Whale spawn must originate at floor junction, got y=${whaleSpawn0.y}`);

  // Step through spawn completion and assert max frame-to-frame deltaY <= 2px
  let prevDragonY = dragonSpawn0.y;
  let prevWhaleY = whaleSpawn0.y;
  let maxDragonJumpY = 0;
  let maxWhaleJumpY = 0;
  for (let i = 0; i < 20; i += 1) {
    stage.stepSimulationForTest(0.05);
    const d = stage.controller.getPet('snap-dragon');
    const w = stage.controller.getPet('snap-whale');
    maxDragonJumpY = Math.max(maxDragonJumpY, Math.abs(d.y - prevDragonY));
    maxWhaleJumpY = Math.max(maxWhaleJumpY, Math.abs(w.y - prevWhaleY));
    prevDragonY = d.y;
    prevWhaleY = w.y;
  }
  assert.equal(stage.controller.getPet('snap-dragon').stage, 'working');
  assert.ok(maxDragonJumpY <= 2, `Dragon spawn must have 0px vertical snap, saw ${maxDragonJumpY}px`);
  assert.ok(maxWhaleJumpY <= 2, `Whale spawn must have 0px vertical snap, saw ${maxWhaleJumpY}px`);

  // P2-6d: Store-less fallback resolves model via async agentSession.options (Tier 3) & DOM composer label (Tier 4)
  const fallbackDom = createMiniStageDom();
  const fbOverlay = fallbackDom.makeEl('div');
  fbOverlay.setAttribute('data-structured-agent-session-overlay-tab-id', 'structured-agent-session-domonly');
  const fbCtrl = fallbackDom.makeEl('div');
  fbCtrl.setAttribute('data-composer-control', 'model');
  const fbLbl = fallbackDom.makeEl('span');
  fbLbl.setAttribute('data-composer-label', '1');
  fbLbl.textContent = 'Qwen 2.5 Coder';
  fbCtrl.appendChild(fbLbl);
  fbOverlay.appendChild(fbCtrl);
  fallbackDom.body.appendChild(fbOverlay);

  fallbackDom.win.api.agentStatus = {
    getSnapshot: async () => [
      { paneKey: 'structured-agent-session-opt1:leaf1', state: 'working', agentType: 'antigravity' },
      { paneKey: 'structured-agent-session-domonly:leaf2', state: 'working', agentType: 'claude' },
    ],
    onSet: () => () => {},
    onClear: () => () => {},
  };
  fallbackDom.win.api.runtime = {
    call: async ({ method, params }) => {
      if (method === 'agentSession.options' && params?.sessionId === 'opt1') {
        return { ok: true, result: { values: { model: { value: 'claude-opus-4-6' } } } };
      }
      return { ok: true, result: { bots: [] } };
    },
  };

  const fbBridge = bridgeMod.createLiveOrcaBridge({
    window: fallbackDom.win,
    document: fallbackDom.doc,
    importModule: async () => null,
  });
  await fbBridge.ready;
  await new Promise((r) => setTimeout(r, 25));
  const fbConvs = fbBridge.getConversations();
  const cOpt = fbConvs.find((c) => c.sessionId === 'opt1');
  const cFbDom = fbConvs.find((c) => c.sessionId === 'domonly');
  assert.equal(cOpt?.model, 'claude-opus-4-6', 'Store-less fallback must resolve Tier 3 agentSession.options model');
  assert.equal(cFbDom?.model, 'Qwen 2.5 Coder', 'Store-less fallback must resolve Tier 4 DOM composer model');
  fbBridge.dispose();

  // P2-8: Default dockMode is 'ecosystem' and cycleDockMode visits all 4 modes
  assert.equal(configMod.DEFAULT_CONFIG.dockMode, 'ecosystem');
  const dockTestDom = createMiniStageDom();
  const dock = mascotDockMod.mountOrcaMascotDock({
    document: dockTestDom.doc,
    window: dockTestDom.win,
    dualRig,
    piRig,
    faithful32,
    autoPlay: false,
    enableLiveBridge: false,
  });
  assert.equal(dock.getState().dockMode, 'ecosystem');
  const visitedModes = [dock.getState().dockMode];
  for (let i = 0; i < 4; i += 1) {
    dock.cycleDockMode();
    visitedModes.push(dock.getState().dockMode);
  }
  assert.deepEqual(visitedModes, ['ecosystem', 'corner-dock', 'wide-rail', 'collapsed', 'ecosystem']);
  dock.dispose();

  // Clean dispose of primary stage -> 0 listeners on window/doc/matchMedia/settings/sidebar
  stage.dispose();
  host.remove();
  assert.equal(mqlListeners.size, 0, 'matchMedia listener must be removed on dispose');
  assert.equal(settingsCbs.size, 0, 'settings.onChanged listener must be removed on dispose');
  assert.equal(sidebarScroll.listenerCount(), 0, 'sidebar scroll listener must be removed on dispose');
  assert.equal(win.listenerCount(), 0);
  assert.equal(doc.listenerCount(), 0);
});

test('Gate 5.8 (Stage 3 Bridge): extractLiveActivityDetail (59-tool + Native Chat DOM + secret redaction), extractTaskSummary (6-tier waterfall), recentTools ring & subscribeStatus cleanup', async () => {
  const { doc, win, body, makeEl } = createMiniStageDom();

  // 1. Concrete tool classification & target formatting
  const editAct = bridgeMod.extractLiveActivityDetail({
    state: 'working',
    toolName: 'edit_file',
    toolInput: 'C:\\Users\\Test\\projects\\orca\\src\\runtime\\orca-ecosystem-stage.js',
  });
  assert.equal(editAct.actionKind, 'writing');
  assert.equal(editAct.actionLabelCn, '修改文件');
  assert.equal(editAct.actionTarget, 'src/runtime/orca-ecosystem-stage.js');

  const readAct = bridgeMod.extractLiveActivityDetail({
    state: 'working',
    toolName: 'read_file',
    toolInput: 'C:\\orca\\obsidian-prism-orca-companion\\README.md',
  });
  assert.equal(readAct.actionKind, 'reading');
  assert.equal(readAct.actionLabelCn, '阅读文件');
  assert.ok(readAct.actionTarget.includes('README.md'));

  const runAct = bridgeMod.extractLiveActivityDetail({
    state: 'working',
    toolName: 'run_command',
    toolInput: 'npm run test:gates',
  });
  assert.equal(runAct.actionKind, 'running');
  assert.equal(runAct.actionLabelCn, '执行命令');
  assert.equal(runAct.actionTarget, 'npm run test:gates');

  const searchAct = bridgeMod.extractLiveActivityDetail({
    state: 'working',
    toolName: 'grep_search',
    toolInput: 'manuallyUnreadTurnsByPaneKey',
  });
  assert.equal(searchAct.actionKind, 'searching');
  assert.equal(searchAct.actionLabelCn, '搜索代码');
  assert.equal(searchAct.actionTarget, '"manuallyUnreadTurnsByPaneKey"');

  const browseAct = bridgeMod.extractLiveActivityDetail({
    state: 'working',
    toolName: 'browser_navigate',
    toolInput: 'https://docs.example.com/api/v2/guide?api_key=SUPERSECRET9999',
  });
  assert.equal(browseAct.actionKind, 'browsing');
  assert.equal(browseAct.actionLabelCn, '网页检索');
  assert.equal(browseAct.slashCommand, '/browser');
  assert.equal(browseAct.actionTarget, 'docs.example.com/api/v2/guide');
  assert.ok(!browseAct.actionTarget.includes('SUPERSECRET'));

  // 2. Secret redaction across API keys, GitHub tokens, Bearer headers, query params, prefixed env vars & URL basic auth (R7 P1-2)
  const offsetCheck1 = bridgeMod.sanitizeTargetText('export KEY=sk-proj1234567890abcdef', 60);
  assert.equal(offsetCheck1, 'export KEY=***', `Must not inject numeric match offset: ${offsetCheck1}`);
  const offsetCheck2 = bridgeMod.sanitizeTargetText('curl https://ghp_1234567890abcdefghij@github.com', 60);
  assert.equal(offsetCheck2, 'curl https://***@github.com', `Must not inject numeric match offset: ${offsetCheck2}`);

  const secretSamples = [
    ['curl -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9" https://api.test', 'eyJhbGci'],
    ['OPENAI_API_KEY=plain_custom_key_12345 npm test', 'plain_custom_key'],
    ['GITHUB_TOKEN=custom_tok_999888777 node x.js', 'custom_tok_999'],
    ['DB_PASSWORD=hunter2_prod_pass psql', 'hunter2_prod'],
    ['AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMIK7MDENG aws s3 ls', 'wJalrXUtnFEM'],
    ['git clone https://alice:superpass99@git.corp/r', 'superpass99'],
    ['git clone https://ghp_1234567890abcdefghij@github.com/org/repo', 'ghp_1234567'],
    ['https://svc.local/hook?token=secret_val_987654321&ok=1', 'secret_val_987'],
    ['echo pk_live_1234567890abcdef', 'pk_live_123456'],
    ['echo AIzaSyDummyKey1234567890', 'AIzaSyDummyKey'],
    ['{"api_key": "json_secret_value_88"}', 'json_secret_value_88'],
  ];
  for (const [s, forbidden] of secretSamples) {
    const res = bridgeMod.extractLiveActivityDetail({ state: 'working', toolName: 'Bash', toolInput: s });
    assert.ok(!res.actionTarget.includes(forbidden), `Leaked secret "${forbidden}" in: ${res.actionTarget}`);
    assert.ok(res.actionTarget.includes('***'), `Expected *** redaction marker in: ${res.actionTarget}`);
  }

  // R9 P2-1: Innocent sk*/pk* filenames must NOT be mangled in bridge sanitizeTargetText / extractLiveActivityDetail
  for (const fname of ['skeleton-loader.tsx', 'skip_validation.js', 'pkg_config.json', 'skybox_shader.glsl', 'pkill_worker.sh', 'skill_loader.js']) {
    assert.equal(bridgeMod.sanitizeTargetText(fname, 60), fname, `Innocent filename "${fname}" mangled by sanitizeTargetText`);
    const act = bridgeMod.extractLiveActivityDetail({ state: 'working', toolName: 'edit_file', toolInput: `src/${fname}` });
    assert.ok(act.actionTarget.includes(fname) && !act.actionTarget.includes('***'), `Innocent filename "${fname}" mangled in bridge detail: ${act.actionTarget}`);
  }

  // 3. Native Chat structuredStatus caveat (awaitsApproval / awaitsBlockingQuestion) + mounted DOM fallbacks
  const ncApproval = bridgeMod.extractLiveActivityDetail(
    { state: 'working' },
    null,
    null,
    { structuredStatus: { awaitsApproval: { tool: 'Bash', input: 'npm run deploy' } } }
  );
  assert.equal(ncApproval.actionKind, 'approval');
  assert.equal(ncApproval.actionLabelCn, '待审批');
  assert.ok(ncApproval.actionTarget.includes('允许 Bash: npm run deploy'));

  const ncQuestion = bridgeMod.extractLiveActivityDetail(
    { state: 'working' },
    null,
    null,
    { structuredStatus: { awaitsBlockingQuestion: { text: 'Which environment should we target?' } } }
  );
  assert.equal(ncQuestion.actionKind, 'question');
  assert.equal(ncQuestion.actionLabelCn, '等待回答');
  assert.ok(ncQuestion.actionTarget.includes('Which environment'));

  // Mounted DOM fallback: live tool run button & compacting turn activity
  const domPane = makeEl('div');
  const liveBtn = makeEl('button');
  liveBtn.setAttribute('data-native-chat-tool-run-state', 'live');
  const liveSpan = makeEl('span');
  liveSpan.setAttribute('class', 'line-clamp-2');
  liveSpan.textContent = 'Editing src/runtime/orca-glass.css';
  liveBtn.appendChild(liveSpan);
  domPane.appendChild(liveBtn);
  const domFallbackAct = bridgeMod.extractLiveActivityDetail({ state: 'working' }, null, domPane);
  assert.equal(domFallbackAct.actionKind, 'writing');
  assert.ok(domFallbackAct.actionTarget.includes('orca-glass.css'));

  const compactPane = makeEl('div');
  const actDiv = makeEl('div');
  actDiv.setAttribute('data-native-chat-turn-activity', 'true');
  const actSpan = makeEl('span');
  actSpan.textContent = 'Compacting conversation history…';
  actDiv.appendChild(actSpan);
  compactPane.appendChild(actDiv);
  const compactAct = bridgeMod.extractLiveActivityDetail({ state: 'working' }, null, compactPane);
  assert.equal(compactAct.actionKind, 'compacting');
  assert.equal(compactAct.slashCommand, '/compact');

  // 4. extractTaskSummary 6-tier ranked waterfall & noise rejection
  // Tier 1: Orchestration taskTitle overrides dispatch preamble
  const t1 = bridgeMod.extractTaskSummary(
    { paneKey: 't1:l1', surfaceKind: 'terminal', tabId: 't1', worktreeId: 'wt-1', projectName: 'Repo' },
    {
      prompt: 'You are working inside Orca, a multi-agent IDE.\n=== TASK ===\n# Task: Fallback body',
      orchestration: { taskTitle: 'Stage 3 Rich Hover Assembly' },
    },
    {}
  );
  assert.equal(t1, 'Stage 3 Rich Hover Assembly');

  // Tier 5: Dispatch preamble stripping when no orch.taskTitle / tab title
  const t5Dispatch = bridgeMod.extractTaskSummary(
    { paneKey: 't2:l2', surfaceKind: 'terminal', tabId: 't2', worktreeId: 'wt-1', projectName: 'Repo' },
    { prompt: 'You are working inside Orca, a multi-agent IDE.\npreamble\n=== TASK ===\n## Track A: Audit hover latency' },
    {}
  );
  assert.equal(t5Dispatch, 'Audit hover latency');

  // Tier 5: Handoff notice & bot kickoff
  const t5Handoff = bridgeMod.extractTaskSummary(
    { paneKey: 't3:l3', surfaceKind: 'structured', sessionId: 's3', tabId: 't3' },
    { prompt: "[Orca: your owner just handed you the workspace prism (id: w1)] Your owner's words: /plan Verify 12-family crystals" },
    {}
  );
  assert.equal(t5Handoff, 'Verify 12-family crystals');

  const t5Bot = bridgeMod.extractTaskSummary(
    { paneKey: 't4:l4', surfaceKind: 'structured', sessionId: 's4', tabId: 't4' },
    { prompt: 'Orca: you were just created. Please greet your owner.' },
    {}
  );
  assert.equal(t5Bot, '首次初始化设置');

  // Tier 6: Spinner stripping + rejecting generic names, bare paths, and UUIDs
  const t6Clean = bridgeMod.extractTaskSummary(
    { paneKey: 't5:l5', surfaceKind: 'terminal', tabId: 't5', termTabId: 't5', leafId: 'l5', projectName: 'MyProject' },
    { terminalTitle: '⠋ 🐋 π : Refactor highlight beams' },
    {}
  );
  assert.equal(t6Clean, 'Refactor highlight beams');

  for (const noisy of ['New chat', 'Claude', 'Codex ready', 'Terminal 2', 'C:\\orca\\src\\file.js', '~/projects/app', '123e4567-e89b-12d3-a456-426614174000']) {
    const res = bridgeMod.extractTaskSummary(
      { paneKey: 't6:l6', surfaceKind: 'terminal', tabId: 't6', projectName: 'FallbackProj' },
      { terminalTitle: noisy },
      {}
    );
    assert.equal(res, 'FallbackProj', `Noisy title "${noisy}" must be rejected`);
  }

  // 5. Live bridge structured feed subscription + recentTools 3-item ring buffer + clean unsubscribe on dispose
  let runtimeSubCb = null;
  let runtimeUnsubbed = false;
  win.api.runtime.subscribe = (_req, cb) => {
    runtimeSubCb = cb;
    return () => { runtimeUnsubbed = true; };
  };

  let st = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-1',
    unifiedTabsByWorktree: {
      'wt-1': [{ id: 'utab-1', contentType: 'agent-session', entityId: 'sess-live', groupId: 'g1', label: 'New chat' }],
    },
    tabsByWorktree: {},
    repos: [{ id: 'r1', displayName: 'PrismRepo' }],
    worktreesByRepo: { r1: [{ id: 'wt-1', repoId: 'r1', displayName: 'main' }] },
    folderWorkspaces: [],
    worktreeLineageById: {},
    agentStatusByPaneKey: new Map([
      ['structured-agent-session-sess-live:leaf1', { state: 'working', agentType: 'antigravity', worktreeId: 'wt-1', toolName: 'read_file', toolInput: 'src/a.js' }],
    ]),
  };
  const subs = new Set();
  const mockStore = {
    getState: () => st,
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    emit(next) { const prev = st; st = { ...st, ...next }; for (const fn of [...subs]) fn(st, prev); },
  };

  const bridge = bridgeMod.createLiveOrcaBridge({ window: win, document: doc, store: mockStore });
  await bridge.ready;
  assert.ok(typeof runtimeSubCb === 'function', 'Bridge must subscribe to agentSession.subscribeStatus');

  // Push 3 more distinct tools -> ring buffer caps at last 3!
  mockStore.emit({ agentStatusByPaneKey: new Map([['structured-agent-session-sess-live:leaf1', { state: 'working', agentType: 'antigravity', worktreeId: 'wt-1', toolName: 'grep_search', toolInput: 'foo' }]]) });
  mockStore.emit({ agentStatusByPaneKey: new Map([['structured-agent-session-sess-live:leaf1', { state: 'working', agentType: 'antigravity', worktreeId: 'wt-1', toolName: 'edit_file', toolInput: 'src/b.js' }]]) });
  mockStore.emit({ agentStatusByPaneKey: new Map([['structured-agent-session-sess-live:leaf1', { state: 'working', agentType: 'antigravity', worktreeId: 'wt-1', toolName: 'run_command', toolInput: 'npm test' }]]) });

  // Structured feed supplies conversationName & awaitsApproval with 0 IPC delay, then clears non-sticky on working update
  runtimeSubCb({ sessionId: 'sess-live', conversationName: 'Rich Hover Polish', awaitsApproval: { tool: 'Bash', input: 'npm run build' } });

  const conv = bridge.getConversation('structured-agent-session-sess-live:leaf1');
  assert.equal(conv.taskSummary, 'Rich Hover Polish');
  assert.equal(conv.activityDetail.actionKind, 'approval');
  assert.equal(conv.recentTools.length, 3, 'recentTools ring buffer must cap at 3');
  assert.equal(conv.recentTools[2].actionKind, 'approval');

  // R7 P1-1: Flat non-blocked status update MUST clear stale awaitsApproval (store entry.toolName='run_command' resumes -> 'running')
  runtimeSubCb({ sessionId: 'sess-live', status: 'working', toolName: 'read_file', toolInput: 'src/c.js' });
  assert.equal(bridge.getConversation('structured-agent-session-sess-live:leaf1').activityDetail.actionKind, 'running');

  bridge.dispose();
  assert.equal(runtimeUnsubbed, true, 'agentSession.subscribeStatus must unsubscribe on dispose');
  assert.equal(subs.size, 0);

  // 6. R7 P1-1: Real Orca v1.4.287 async Promise<{ unsubscribe() }> + { ok: true, result: { type: 'snapshot'|'status'|'removed' } } + pre-resolve dispose race!
  let realSubCb = null;
  let realUnsubCalls = 0;
  let resolveLateSub = null;
  const realWin = createMiniStageDom().win;
  const realDoc = realWin.document;
  realWin.api.runtime.subscribe = (_req, cb) => {
    realSubCb = cb;
    return Promise.resolve({
      unsubscribe() { realUnsubCalls += 1; },
    });
  };
  const realStoreState = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-r',
    unifiedTabsByWorktree: {
      'wt-r': [{ id: 'utab-r', contentType: 'agent-session', entityId: 'sess-real', groupId: 'g1', label: 'New chat' }],
    },
    tabsByWorktree: {},
    repos: [{ id: 'rr1', displayName: 'RealRepo' }],
    worktreesByRepo: { rr1: [{ id: 'wt-r', repoId: 'rr1', displayName: 'main' }] },
    folderWorkspaces: [],
    worktreeLineageById: {},
    agentStatusByPaneKey: new Map([
      ['structured-agent-session-sess-real:leaf1', { state: 'working', agentType: 'claude', worktreeId: 'wt-r' }],
    ]),
  };
  const realStore = { getState: () => realStoreState, subscribe: () => () => {} };
  const realBridge = bridgeMod.createLiveOrcaBridge({ window: realWin, document: realDoc, store: realStore });
  await realBridge.ready;

  // Ignore { ok: false }
  realSubCb({ ok: false, error: 'transient' });
  // Apply { ok: true, result: { type: 'snapshot', sessions, conversationNames } }
  realSubCb({
    ok: true,
    result: {
      type: 'snapshot',
      sessions: [{ sessionId: 'sess-real', status: 'blocked', awaitsApproval: { tool: 'Bash', input: 'git push' } }],
      conversationNames: [{ sessionId: 'sess-real', conversationName: 'Real Orca Structured Name' }],
    },
  });
  let rConv = realBridge.getConversation('structured-agent-session-sess-real:leaf1');
  assert.equal(rConv.taskSummary, 'Real Orca Structured Name', 'Real Orca snapshot conversationNames must populate taskSummary');
  assert.equal(rConv.activityDetail.actionKind, 'approval', 'Real Orca snapshot awaitsApproval must classify approval');

  // Apply { ok: true, result: { type: 'status', session } } -> clears stale awaitsApproval while preserving conversationName!
  realSubCb({
    ok: true,
    result: {
      type: 'status',
      session: { sessionId: 'sess-real', status: 'working', toolName: 'edit_file', toolInput: 'src/x.js' },
    },
  });
  rConv = realBridge.getConversation('structured-agent-session-sess-real:leaf1');
  assert.equal(rConv.taskSummary, 'Real Orca Structured Name', 'Status update without conversationName must preserve prior name');
  assert.equal(rConv.activityDetail.actionKind, 'writing', 'Status update must clear stale awaitsApproval');

  // Apply { ok: true, result: { type: 'removed', sessionIds } }
  realSubCb({ ok: true, result: { type: 'removed', sessionIds: ['sess-real'] } });
  rConv = realBridge.getConversation('structured-agent-session-sess-real:leaf1');
  assert.equal(rConv.taskSummary, 'RealRepo', 'Removed session must clear cached structured conversationName');

  realBridge.dispose();
  assert.equal(realUnsubCalls, 1, 'Promise<{ unsubscribe() }> handle MUST be unsubscribed on dispose()');

  // Pre-resolve dispose race test: dispose() runs BEFORE subscribe() Promise settles -> unsubscribe() still called!
  let raceUnsubCalls = 0;
  const raceWin = createMiniStageDom().win;
  raceWin.api.runtime.subscribe = () =>
    new Promise((resolve) => {
      resolveLateSub = () => resolve({ unsubscribe() { raceUnsubCalls += 1; } });
    });
  const raceBridge = bridgeMod.createLiveOrcaBridge({ window: raceWin, document: raceWin.document, store: realStore });
  await raceBridge.ready;
  raceBridge.dispose();
  assert.equal(raceUnsubCalls, 0);
  resolveLateSub();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(raceUnsubCalls, 1, 'Late-resolving runtime.subscribe handle must immediately unsubscribe after pre-resolve dispose()');
});

test('Gate 5.9 (Stage 3 Anchors): resolveHighlightAnchorsForConversation exact data-tab-id (structured vs terminal), scroller clipping & hidden overlay exclusion', async () => {
  const { doc, win, body, root, makeEl } = createMiniStageDom();
  win.getComputedStyle = (el) => ({
    display: el.style?.display || 'block',
    visibility: el.style?.visibility || 'visible',
    opacity: el.style?.opacity !== undefined && el.style?.opacity !== '' ? String(el.style.opacity) : '1',
  });

  // Left sidebar scroller viewport y=100..500
  const wtScroller = makeEl('div', { x: 0, y: 100, width: 260, height: 400 });
  wtScroller.setAttribute('data-worktree-sidebar', '1');
  // Partially scrolled-above card (y=80..120 -> clipped top must be 100!)
  const wtWrap1 = makeEl('div', { x: 4, y: 80, width: 250, height: 40 });
  wtWrap1.setAttribute('data-worktree-id', 'wt-clip');
  const wtCard1 = makeEl('div', { x: 6, y: 80, width: 246, height: 40 });
  wtCard1.setAttribute('data-worktree-card-surface', '1');
  wtWrap1.appendChild(wtCard1);
  // Completely scrolled-out card (y=560..600 -> must return null!)
  const wtWrapOut = makeEl('div', { x: 4, y: 560, width: 250, height: 40 });
  wtWrapOut.setAttribute('data-worktree-id', 'wt-out');
  const wtCardOut = makeEl('div', { x: 6, y: 560, width: 246, height: 40 });
  wtCardOut.setAttribute('data-worktree-card-surface', '1');
  wtWrapOut.appendChild(wtCardOut);
  wtScroller.appendChild(wtWrap1);
  wtScroller.appendChild(wtWrapOut);
  root.appendChild(wtScroller);

  // Top tab strip scroller x=280..900
  const tabScroller = makeEl('div', { x: 280, y: 0, width: 620, height: 36 });
  tabScroller.setAttribute('data-tab-strip-scroller', '1');
  const chatTab = makeEl('div', { x: 300, y: 2, width: 140, height: 32 });
  chatTab.setAttribute('data-testid', 'sortable-tab');
  chatTab.setAttribute('data-tab-id', 'unified-chat-1');
  const termTab = makeEl('div', { x: 450, y: 2, width: 120, height: 32 });
  termTab.setAttribute('data-testid', 'sortable-tab');
  termTab.setAttribute('data-tab-id', 'term-entity-9');
  tabScroller.appendChild(chatTab);
  tabScroller.appendChild(termTab);
  root.appendChild(tabScroller);

  // Visible structured chat overlay vs hidden inactive overlay (opacity: 0)
  const chatOverlay = makeEl('div', { x: 280, y: 36, width: 900, height: 800 });
  chatOverlay.setAttribute('data-structured-agent-session-overlay-tab-id', 'unified-chat-1');
  const hiddenOverlay = makeEl('div', { x: 280, y: 36, width: 900, height: 800 });
  hiddenOverlay.setAttribute('data-structured-agent-session-overlay-tab-id', 'unified-hidden-2');
  hiddenOverlay.style.opacity = '0';

  // Visible terminal overlay with exact split leaf
  const termOverlay = makeEl('div', { x: 280, y: 36, width: 900, height: 800 });
  termOverlay.setAttribute('data-terminal-overlay-tab-id', 'term-entity-9');
  const leafPane = makeEl('div', { x: 730, y: 36, width: 450, height: 800 });
  leafPane.setAttribute('class', 'pane');
  leafPane.setAttribute('data-leaf-id', 'leaf-right');
  termOverlay.appendChild(leafPane);

  body.appendChild(chatOverlay);
  body.appendChild(hiddenOverlay);
  body.appendChild(termOverlay);

  // 1. Structured conversation uses unifiedTab.id & clips partial sidebar card cleanly
  const aStruct = bridgeMod.resolveHighlightAnchorsForConversation(
    { surfaceKind: 'structured', tabId: 'unified-chat-1', sessionId: 's1', worktreeId: 'wt-clip' },
    doc,
    win
  );
  assert.ok(aStruct.sidebar && aStruct.sidebar.top === 100 && aStruct.sidebar.height === 20, 'Sidebar card must be clipped to scroller viewport');
  assert.ok(aStruct.tab && aStruct.tab.left === 300 && aStruct.tab.width === 140);
  assert.ok(aStruct.pane && aStruct.pane.width === 900);

  // 2. Terminal conversation uses termTabId (NOT unified tab id) & resolves exact split leaf
  const aTerm = bridgeMod.resolveHighlightAnchorsForConversation(
    { surfaceKind: 'terminal', tabId: 'unified-term-wrapper', termTabId: 'term-entity-9', leafId: 'leaf-right', worktreeId: 'wt-out' },
    doc,
    win
  );
  assert.equal(aTerm.sidebar, null, 'Scrolled-out sidebar card must return null');
  assert.ok(aTerm.tab && aTerm.tab.left === 450, 'Terminal tab must match termTabId');
  assert.ok(aTerm.pane && aTerm.pane.left === 730 && aTerm.pane.width === 450, 'Terminal pane must match exact split leaf');

  // 3. Inactive opacity:0 overlay must NEVER highlight
  const aHidden = bridgeMod.resolveHighlightAnchorsForConversation(
    { surfaceKind: 'structured', tabId: 'unified-hidden-2', sessionId: 'shidden' },
    doc,
    win
  );
  assert.equal(aHidden.pane, null, 'Hidden opacity:0 overlay must be excluded from highlight anchors');

  // 4. R7 P2-1: Terminal termTabId !== unifiedTab.id across findMountedContainerForConv (DOM error detection), isOverlayRectVisible & jumpToConversationViaDom
  const termErrCard = makeEl('div');
  termErrCard.setAttribute('data-agent-launch-pane-notice', '1');
  termErrCard.textContent = 'CLI launch failed';
  termOverlay.appendChild(termErrCard);
  const termMockStore = {
    getState: () => ({
      activeView: 'terminal',
      activeWorktreeId: 'wt-t1',
      unifiedTabsByWorktree: {
        'wt-t1': [{ id: 'unified-term-wrapper', contentType: 'terminal', entityId: 'term-entity-9', groupId: 'g1' }],
      },
      tabsByWorktree: { 'wt-t1': [{ id: 'term-entity-9', title: 'Build runner' }] },
      repos: [{ id: 'r1', displayName: 'RepoT' }],
      worktreesByRepo: { r1: [{ id: 'wt-t1', repoId: 'r1', displayName: 'main' }] },
      agentStatusByPaneKey: new Map([
        ['term-entity-9:leaf-right', { state: 'working', agentType: 'codex', worktreeId: 'wt-t1' }],
      ]),
    }),
  };
  const discoveredTerm = bridgeMod.discoverLiveConversations(termMockStore, [], { document: doc });
  assert.equal(discoveredTerm.length, 1);
  assert.equal(discoveredTerm[0].termTabId, 'term-entity-9');
  assert.equal(discoveredTerm[0].phaseInfo.subPhase, 'error', 'findMountedContainerForConv must resolve termTabId overlay and detect DOM error notice');
  assert.equal(bridgeMod.isOverlayRectVisible(doc, discoveredTerm[0]), true);

  let termTabPointerDown = false;
  termTab.addEventListener('pointerdown', () => { termTabPointerDown = true; });
  const jumpedViaDom = await bridgeMod.jumpToConversationViaDom(discoveredTerm[0], { document: doc, window: win });
  assert.equal(jumpedViaDom, true);
  assert.equal(termTabPointerDown, true, 'jumpToConversationViaDom must match terminal sortable-tab by termTabId');

  // 5. Stage 12 Exact Bot Sidebar Anchor Matching (exact botId/botName match; unknown bots NEVER hijack!)
  const botList = makeEl('div', { x: 0, y: 40, width: 260, height: 140 });
  botList.setAttribute('data-bot-sidebar-list', '1');
  const botEntry = makeEl('div', { x: 4, y: 50, width: 250, height: 40 });
  botEntry.setAttribute('data-bot-sidebar-entry', 'local/bot-alpha-1');
  const botCard = makeEl('div', { x: 6, y: 50, width: 246, height: 40 });
  botCard.setAttribute('data-worktree-card-surface', 'true');
  const botTitle = makeEl('span', { x: 10, y: 54, width: 100, height: 20 });
  botTitle.setAttribute('data-worktree-title-inline-rename', '1');
  botTitle.textContent = 'AlphaBot';
  botCard.appendChild(botTitle);
  botEntry.appendChild(botCard);
  botList.appendChild(botEntry);
  root.appendChild(botList);
  const aBotEntry = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: true, botId: 'bot-alpha-1', botName: 'AlphaBot', surfaceKind: 'structured', sessionId: 'bot:bot-alpha-1', affiliation: { ownerKind: 'bot-resident', ownerBotId: 'bot-alpha-1', ownerName: 'AlphaBot' } },
    doc,
    win
  );
  assert.ok(aBotEntry.sidebar && aBotEntry.sidebar.top === 50 && aBotEntry.sidebar.width === 246, 'Bot resident sidebar anchor must match exact [data-bot-sidebar-entry] by botId/botName');
  const aBotUnknown = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: true, botId: 'bot-unknown-999', botName: 'NoSuchBot', surfaceKind: 'structured', sessionId: 'bot:bot-unknown-999', affiliation: { ownerKind: 'bot-resident', ownerBotId: 'bot-unknown-999', ownerName: 'NoSuchBot' } },
    doc,
    win
  );
  assert.equal(aBotUnknown.sidebar, null, 'Unknown bot resident must NEVER hijack another Bot sidebar card');
  const aBotWorkerIsolated = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: false, surfaceKind: 'structured', sessionId: 'worker-alpha-1', worktreeId: 'wt-clip', affiliation: { ownerKind: 'bot', ownerBotId: 'bot-alpha-1', ownerName: 'AlphaBot' } },
    doc,
    win
  );
  assert.ok(aBotWorkerIsolated.sidebar && aBotWorkerIsolated.sidebar.top === 100, 'Non-resident Bot worker must resolve strictly to its own [data-worktree-sidebar] card, NEVER [data-bot-sidebar-entry]');
});

test('Gate 5.10 (Stage 3 Full Stage): behaviorDirector integration, <20ms instant hover from calm-idle, Canvas2D UI highlights, 0 steady-frame thrash & ecosystem->collapsed pill fix', async () => {
  const { doc, win, body, root, makeEl } = createMiniStageDom();
  win.getComputedStyle = (el) => ({
    display: el.style?.display || 'block',
    visibility: el.style?.visibility || 'visible',
    opacity: el.style?.opacity !== undefined && el.style?.opacity !== '' ? String(el.style.opacity) : '1',
  });

  // Mount real-Orca-shaped sidebar card, top tab, and visible chat pane
  const wtScroller = makeEl('div', { x: 0, y: 40, width: 260, height: 800 });
  wtScroller.setAttribute('data-worktree-sidebar', '1');
  const wtRow = makeEl('div', { x: 4, y: 200, width: 252, height: 42 });
  wtRow.setAttribute('data-worktree-id', 'wt-live');
  const wtCard = makeEl('div', { x: 6, y: 200, width: 248, height: 42 });
  wtCard.setAttribute('data-worktree-card-surface', '1');
  wtRow.appendChild(wtCard);
  wtScroller.appendChild(wtRow);
  root.appendChild(wtScroller);

  const tabStrip = makeEl('div', { x: 260, y: 0, width: 900, height: 36 });
  tabStrip.setAttribute('data-tab-strip-scroller', '1');
  const liveTab = makeEl('div', { x: 280, y: 2, width: 150, height: 32 });
  liveTab.setAttribute('data-testid', 'sortable-tab');
  liveTab.setAttribute('data-tab-id', 'tab-live-1');
  liveTab.setAttribute('data-active', 'true');
  tabStrip.appendChild(liveTab);
  root.appendChild(tabStrip);

  const liveOverlay = makeEl('div', { x: 260, y: 36, width: 1000, height: 900 });
  liveOverlay.setAttribute('data-structured-agent-session-overlay-tab-id', 'tab-live-1');
  body.appendChild(liveOverlay);

  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const stage = stageMod.mountOrcaEcosystemStage({
    document: doc,
    window: win,
    host,
    terrainPhysics: terrainMod,
    lifecycleMod,
    behaviorDirectorMod,
    insignia: insigniaMod,
    bridgeMod,
    dualRig,
    piRig,
    faithful32,
    enableLiveBridge: false,
    autoStart: true,
    perfMode: 'balanced',
  });

  // 1. Verify diverse poses & emotions are driven by behaviorDirector without throws across states
  stage.setSyntheticSessions([
    {
      sessionId: 'b-dragon',
      agent: 'codex',
      species: 'dragon',
      model: 'gpt-5.4',
      status: 'working',
      activityKind: 'running',
      activityDetail: { actionKind: 'running', actionLabelCn: '执行命令', actionTarget: 'npm run build', rawToolName: 'run_command' },
      initialStagePatch: { stage: 'working', x: 420, y: 976, vx: 0, vy: 0, route: null },
    },
    {
      sessionId: 'b-pi',
      agent: 'pi',
      species: 'pi',
      model: 'gemini-2.5-pro',
      status: 'working',
      activityKind: 'browsing',
      activityDetail: { actionKind: 'browsing', actionLabelCn: '网页检索', actionTarget: 'docs.example.com', slashCommand: '/browser', rawToolName: 'browser_navigate' },
      initialStagePatch: { stage: 'working', x: 640, y: 380, surfaceKind: 'air', surfaceOrientation: 'air', vx: 0, vy: 0, route: null },
    },
    {
      sessionId: 'b-clawd',
      agent: 'claude',
      species: 'clawd',
      model: 'claude-opus-4-6',
      status: 'error',
      attentionKind: 'error',
      activityDetail: { actionKind: 'error', actionLabelCn: '报错异常', actionTarget: 'Build failed' },
      initialStagePatch: { stage: 'attention', x: 820, y: 976, vx: 0, vy: 0, route: null },
    },
    {
      sessionId: 'b-cat-edge',
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      status: 'reviewed',
      initialStagePatch: { stage: 'post_review_resting', x: 330, y: 852, surfaceId: 'floor:composer-0', surfaceKind: 'floor', vx: 0, vy: 0, route: null, modeRemainingSec: 30 },
    },
  ], { skipSpawn: false });

  for (let i = 0; i < 6; i += 1) stage.stepSimulationForTest(0.5);
  stage.clickPet('b-cat-edge');
  const rep = stage.getBehaviorReport();
  assert.ok(rep && rep.overall.covered >= 5, `Expected >=5 distinct poses rendered by behaviorDirector, got ${rep?.overall?.covered}`);

  // 2. Instant <20ms hover wake from calm-idle + full 3-anchor Canvas2D UI highlights + 0 steady-frame thrash
  stage.setSyntheticSessions([
    {
      sessionId: 'calm-rich-1',
      agent: 'antigravity',
      species: 'cat',
      model: 'claude-opus-4-6',
      projectKey: 'wt-live',
      projectName: 'obsidian-prism',
      taskSummary: '微调 12 大家族微晶与尾迹样式',
      activityDetail: {
        actionKind: 'writing',
        actionLabelCn: '修改文件',
        actionTarget: 'src/runtime/orca-ecosystem-stage.js',
        rawToolName: 'edit_file',
      },
      recentTools: [
        { actionKind: 'searching', actionLabelCn: '搜索代码', actionTarget: '"anchorEpoch"' },
        { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/runtime/orca-ecosystem-stage.js' },
      ],
      bindLiveUiAnchors: true,
      status: 'reviewed',
      initialStagePatch: { stage: 'post_review_resting', x: 640, y: 976, vx: 0, vy: 0, route: null, modeRemainingSec: 45 },
    },
  ], { skipSpawn: false });

  // Let one rAF put stage into calm-idle setTimeout pacing
  const pendingCalm = [...win._rafs.entries()];
  win._rafs.clear();
  for (const [, fn] of pendingCalm) fn(win.performance.now() + 35);

  const hitBtn = doc.querySelector('[data-orca-pet-id="calm-rich-1"]');
  assert.ok(hitBtn, '56x56 pet hitbox button must exist');
  assert.ok(hitBtn.style.cssText.includes('width:56px;height:56px;'));

  const drawsBeforeHover = stage.getMetrics().hoverHighlightDraws;
  const t0 = performance.now();
  hitBtn.dispatchEvent('pointerenter', { type: 'pointerenter' });
  const hoverElapsedMs = performance.now() - t0;

  assert.ok(hoverElapsedMs < 20, `Instant hover from calm-idle must take <20ms, took ${hoverElapsedMs.toFixed(2)}ms`);
  assert.equal(stage.tooltipEl.style.display, 'block');
  const collectText = (n) => (n.textContent || '') + (n.children || []).map(collectText).join(' ');
  const tipText = collectText(stage.tooltipEl);
  assert.ok(tipText.includes('任务: 微调 12 大家族微晶与尾迹样式'), `Missing task summary in hover card: ${tipText}`);
  assert.ok(tipText.includes('此刻操作 · 修改文件'), `Missing concrete op verb in hover card: ${tipText}`);
  assert.ok(tipText.includes('src/runtime/orca-ecosystem-stage.js'), `Missing concrete op target in hover card: ${tipText}`);
  assert.ok(tipText.includes('萌宠动作 ·'), `Missing mascot mood chip in hover card: ${tipText}`);
  assert.ok(stage.getMetrics().hoverHighlightDraws > drawsBeforeHover, 'Canvas2D hover highlights must paint synchronously on pointerenter');
  assert.deepEqual(stage.getMetrics().lastHoverHighlightAnchors, { sidebar: true, tab: true, pane: true });

  // Instrument steady hover over 1.0s @ 120Hz -> <=1 DOM rebuild, <=1 rect read, <=46 draws!
  let replaceCount = 0;
  let rectCount = 0;
  const origRep = stage.tooltipEl.replaceChildren.bind(stage.tooltipEl);
  const origRec = stage.tooltipEl.getBoundingClientRect.bind(stage.tooltipEl);
  stage.tooltipEl.replaceChildren = (...a) => { replaceCount += 1; return origRep(...a); };
  stage.tooltipEl.getBoundingClientRect = () => { rectCount += 1; return origRec(); };
  const drawsStart = stage.getMetrics().drawCalls;
  let simMs = win.performance.now();
  for (let i = 0; i < 120; i += 1) {
    simMs += 1000 / 120;
    win._advanceNow(1000 / 120);
    const rafs = [...win._rafs.entries()];
    win._rafs.clear();
    for (const [, fn] of rafs) fn(simMs);
  }
  const draws1s = stage.getMetrics().drawCalls - drawsStart;
  assert.ok(replaceCount <= 1, `Steady hover must not rebuild tooltip DOM (got ${replaceCount})`);
  assert.ok(rectCount <= 1, `Steady hover must not call getBoundingClientRect (got ${rectCount})`);
  assert.ok(draws1s <= 64, `120Hz interactive hover draw rate must remain capped <=64fps (got ${draws1s})`);

  // pointerleave -> gentle 120ms grace then clears tooltip & highlights cleanly
  hitBtn.dispatchEvent('pointerleave', { type: 'pointerleave' });
  assert.equal(stage.tooltipEl.style.display, 'block', '120ms leave-grace must prevent flicker');
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(stage.tooltipEl.style.display, 'none');
  assert.deepEqual(stage.getMetrics().lastHoverHighlightAnchors, { sidebar: false, tab: false, pane: false });

  // 3. R6 minor nit: direct ecosystem -> collapsed toggle must restore legacyDockHost visibility so collapsed pill shows!
  const dockDom = createMiniStageDom();
  const dock = mascotDockMod.mountOrcaMascotDock({
    document: dockDom.doc,
    window: dockDom.win,
    dualRig,
    piRig,
    faithful32,
    dockMode: 'ecosystem',
    autoPlay: false,
    enableLiveBridge: false,
  });
  const legacyLayer = dock.host.children[0];
  assert.equal(legacyLayer.style.display, 'none');
  dock.setDockMode('collapsed');
  assert.equal(legacyLayer.style.display, '', 'ecosystem -> collapsed must reveal the collapsed Prism 5 pill');
  dock.dispose();

  // 4. R7 P2-2: Dynamically mounted scroller after boot invalidates anchors via single doc capture scroll listener with 0 sync layout reads
  const dynBotScroller = makeEl('div', { x: 0, y: 60, width: 260, height: 200 });
  dynBotScroller.setAttribute('data-bot-sidebar-list', '1');
  let dynRectReads = 0;
  const origDynRect = dynBotScroller.getBoundingClientRect.bind(dynBotScroller);
  dynBotScroller.getBoundingClientRect = () => { dynRectReads += 1; return origDynRect(); };
  root.appendChild(dynBotScroller);
  const rebuildsPreDynScroll = stage.getMetrics().terrainRebuilds;
  for (let i = 0; i < 20; i += 1) {
    doc.dispatchEvent('scroll', { type: 'scroll', target: dynBotScroller });
  }
  assert.equal(dynRectReads, 0, 'Rapid scroll events on dynamic scroller must cause 0 synchronous layout reads');
  await new Promise((r) => setTimeout(r, 175));
  assert.ok(stage.getMetrics().terrainRebuilds > rebuildsPreDynScroll, 'Dynamic scroller capture scroll must trigger debounced terrain rebuild');

  // 5. R7 P2-5: Tooltip width clamp (372px) near right edge with no right sidebar + attention sub-phase header alignment
  const narrowDom = createMiniStageDom({ width: 1000, height: 800 });
  narrowDom.doc.querySelector('[data-right-sidebar-panel]')?.remove();
  const narrowHost = narrowDom.doc.createElement('div');
  narrowDom.body.appendChild(narrowHost);
  const narrowStage = stageMod.mountOrcaEcosystemStage({
    document: narrowDom.doc,
    window: narrowDom.win,
    host: narrowHost,
    terrainPhysics: terrainMod,
    lifecycleMod,
    behaviorDirectorMod,
    insignia: insigniaMod,
    bridgeMod,
    dualRig,
    piRig,
    faithful32,
    enableLiveBridge: false,
    autoStart: false,
  });
  narrowStage.setSyntheticSessions([
    {
      sessionId: 'edge-attn-pet',
      agent: 'claude',
      species: 'clawd',
      model: 'claude-opus-4-6',
      status: 'waiting',
      phaseInfo: { phase: 'attention', subPhase: 'waiting' },
      activityDetail: { actionKind: 'approval', actionLabelCn: '待审批', actionTarget: '允许 Bash: git push' },
      initialStagePatch: { stage: 'attention', x: 960, y: 776, vx: 0, vy: 0, route: null },
    },
  ], { skipSpawn: false });
  narrowStage.setHoverPet('edge-attn-pet');
  const narrowTransform = String(narrowStage.tooltipEl.style.transform || '');
  const txMatch = /translate3d\(([-\d.]+)px/.exec(narrowTransform);
  assert.ok(txMatch && Number(txMatch[1]) <= 1000 - 16 - 372, `Tooltip X must clamp using 372px width (got ${narrowTransform})`);
  const narrowTipText = collectText(narrowStage.tooltipEl);
  assert.ok(narrowTipText.includes('需关注 · 待审批'), `Attention header must align with specific approval op kind: ${narrowTipText}`);
  narrowStage.dispose();
  narrowHost.remove();

  // 6. R7 P1-2 (meta.label non-leak) + P2-3 (monitoring stays in working stage) + P2-4 (30s single-tool grand celebration)
  const r7Dom = createMiniStageDom();
  const r7Host = r7Dom.doc.createElement('div');
  r7Dom.body.appendChild(r7Host);
  let r7State = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-r7',
    unifiedTabsByWorktree: {
      'wt-r7': [
        { id: 'tab-mon', contentType: 'agent-session', entityId: 'smon', groupId: 'g1', label: 'New chat' },
        { id: 'tab-grand', contentType: 'agent-session', entityId: 'sgrand', groupId: 'g1', label: 'New chat' },
      ],
    },
    tabsByWorktree: {},
    repos: [{ id: 'r7', displayName: 'CleanRepo' }],
    worktreesByRepo: { r7: [{ id: 'wt-r7', repoId: 'r7', displayName: 'main' }] },
    folderWorkspaces: [],
    worktreeLineageById: {},
    agentStatusByPaneKey: new Map([
      [
        'structured-agent-session-smon:leaf1',
        { state: 'working', workingMode: 'monitoring', agentType: 'claude', worktreeId: 'wt-r7', terminalTitle: '⠋ claude ready', prompt: 'You are working inside Orca, a multi-agent IDE. truncated preamble' },
      ],
      [
        'structured-agent-session-sgrand:leaf1',
        { state: 'working', agentType: 'codex', worktreeId: 'wt-r7', toolName: 'read_file', toolInput: 'src/a.js' },
      ],
    ]),
  };
  const r7Subs = new Set();
  const r7Store = {
    getState: () => r7State,
    subscribe: (fn) => { r7Subs.add(fn); return () => r7Subs.delete(fn); },
    emit(patch) { const prev = r7State; r7State = { ...r7State, ...patch }; for (const fn of [...r7Subs]) fn(r7State, prev); },
  };
  const r7Stage = stageMod.mountOrcaEcosystemStage({
    document: r7Dom.doc,
    window: r7Dom.win,
    host: r7Host,
    terrainPhysics: terrainMod,
    lifecycleMod,
    behaviorDirectorMod,
    insignia: insigniaMod,
    bridgeMod,
    dualRig,
    piRig,
    faithful32,
    store: r7Store,
    enableLiveBridge: true,
    autoStart: true,
  });
  await r7Stage.ready;
  r7Stage.stepSimulationForTest(0.8);

  // P2-3: monitoring pet stays in 'working' stage (never roams/retires while monitoring!)
  const monPet = r7Stage.controller.getPet('structured-agent-session-smon:leaf1');
  assert.equal(monPet.stage, 'working', 'workingMode: monitoring must remain in working stage');

  // P1-2: noisy label ("New chat" / "⠋ claude ready" / truncated dispatch preamble) must NOT bypass extractTaskSummary into hover tooltip!
  r7Stage.setHoverPet('structured-agent-session-smon:leaf1');
  const monTipText = collectText(r7Stage.tooltipEl);
  assert.ok(!monTipText.includes('New chat'), `Tooltip leaked noisy New chat: ${monTipText}`);
  assert.ok(!monTipText.includes('claude ready'), `Tooltip leaked noisy spinner title: ${monTipText}`);
  assert.ok(!monTipText.includes('You are working inside Orca'), `Tooltip leaked raw dispatch preamble: ${monTipText}`);

  // P2-4: 25s single-tool work -> completed_unread -> grand multi-beat celebration (cheerSticks -> spinHop -> dragonFlame) NOT cut off at 1.6s!
  r7Stage.stepSimulationForTest(25);
  r7Store.emit({
    agentStatusByPaneKey: new Map([
      [
        'structured-agent-session-sgrand:leaf1',
        { state: 'done', agentType: 'codex', worktreeId: 'wt-r7', turnCompletedAt: 5555 },
      ],
    ]),
  });
  const grandPosesSeen = new Set();
  for (let i = 0; i < 36; i += 1) {
    r7Stage.stepSimulationForTest(0.15);
    const snapG = r7Stage.getSnapshot().pets.find((p) => p.sessionId === 'structured-agent-session-sgrand:leaf1');
    if (snapG?.renderedPose) grandPosesSeen.add(snapG.renderedPose);
  }
  assert.ok(grandPosesSeen.has('cheerSticks'), `30s single-tool grand celebration must start with cheerSticks (saw: ${[...grandPosesSeen]})`);
  assert.ok(grandPosesSeen.has('spinHop'), `Grand celebration must advance to beat 2 spinHop past 1.6s cutoff (saw: ${[...grandPosesSeen]})`);

  r7Stage.dispose();
  r7Host.remove();
  assert.equal(r7Subs.size, 0);
  assert.equal(r7Dom.win.listenerCount(), 0);
  assert.equal(r7Dom.doc.listenerCount(), 0);

  stage.dispose();
  host.remove();
  assert.equal(stage.getBehaviorReport().trackedPets, 0);
  assert.equal(wtScroller.listenerCount(), 0);
  assert.equal(tabStrip.listenerCount(), 0);
  assert.equal(win.listenerCount(), 0);
  assert.equal(doc.listenerCount(), 0);
});

test('Gate 5.11 (Stage 4 Crystal-Origin Falling Sand): Strictly crystal-emitted falling sand (<=6px origin err, 0 butt trails, 0 polylines) + spring follow + completion/click bursts', () => {
  const { doc, win, body } = createMiniStageDom();
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const stage = stageMod.mountOrcaEcosystemStage({
    document: doc,
    window: win,
    host,
    terrainPhysics: terrainMod,
    lifecycleMod,
    behaviorDirectorMod,
    comicBubblesMod,
    insignia: insigniaMod,
    bridgeMod,
    dualRig,
    piRig,
    faithful32,
    enableLiveBridge: false,
    autoStart: true,
  });

  // Track canvas stroke calls while unhovered (no hover highlights or tether) -> sand MUST use 0 stroke() calls!
  let strokeCallsDuringSand = 0;
  const stageCtx = stage.canvas.getContext('2d');
  const origStroke = stageCtx.stroke.bind(stageCtx);
  stageCtx.stroke = (...a) => {
    strokeCallsDuringSand += 1;
    return origStroke(...a);
  };

  stage.runDemoScenario('hero-cast');
  stage.setHoverPet(null);
  strokeCallsDuringSand = 0;

  // Step 0.6s across all 6 active pets (floor dragon, jumping cat, composer worker, right-wall clawd, 2 flying Pi)
  const snap = stage.stepSimulationForTest(0.6);
  assert.equal(strokeCallsDuringSand, 0, `Crystal falling sand must make 0 stroke/polyline calls (got ${strokeCallsDuringSand})`);

  let totalSandGrains = 0;
  let maxOriginErr = 0;
  for (const p of snap.pets) {
    assert.ok(Number.isFinite(p.crystalX) && Number.isFinite(p.crystalY), `Pet ${p.sessionId} missing crystalX/crystalY`);
    assert.ok(p.sandGrainCount > 0, `Active pet ${p.sessionId} must emit falling sand grains from crystal`);
    assert.ok(
      p.meanGrainOriginDistFromCrystal <= 6,
      `Pet ${p.sessionId} mean grain origin distance (${p.meanGrainOriginDistFromCrystal}px) must be <= 6px from crystal`
    );
    assert.ok(
      p.maxGrainOriginDistFromCrystal <= 6,
      `Pet ${p.sessionId} max grain origin distance (${p.maxGrainOriginDistFromCrystal}px) must be <= 6px from crystal`
    );
    // Crystal itself sits cleanly away from pet's feet/butt (distance >= 20px), proving grains DO NOT originate at pet butt!
    const crystalDistFromFeet = Math.hypot(p.crystalX - p.x, p.crystalY - p.y);
    assert.ok(
      crystalDistFromFeet >= 20,
      `Pet ${p.sessionId} crystal must float away from feet/butt (dist=${crystalDistFromFeet.toFixed(1)}px)`
    );
    totalSandGrains += p.sandGrainCount;
    maxOriginErr = Math.max(maxOriginErr, p.maxGrainOriginDistFromCrystal);
  }
  assert.ok(totalSandGrains >= 24, `Expected >=24 total falling sand grains across 6 moving pets, got ${totalSandGrains}`);
  assert.ok(maxOriginErr <= 6, `Max crystal-origin error must be <= 6px, got ${maxOriginErr}`);

  // Verify completed_unread transition triggers crystal sand burst
  stage.setSyntheticSessions([
    {
      sessionId: 'burst-cat',
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      status: 'working',
      initialStagePatch: { stage: 'working', x: 640, y: 976, vx: 0, vy: 0, surfaceKind: 'floor', surfaceOrientation: 'floor', route: null },
    },
  ], { skipSpawn: false });
  const beforeComplete = stage.getSnapshot().pets[0].sandGrainCount;
  stage.controller.upsertSession({
    sessionId: 'burst-cat',
    agent: 'antigravity',
    species: 'cat',
    model: 'gemini-3.1-pro',
    status: 'completed',
    reviewed: false,
    turnKey: 'turn-done-1',
  });
  const afterComplete = stage.getSnapshot().pets[0];
  assert.ok(afterComplete.sandGrainCount >= beforeComplete + 8, `completed_unread must emit crystal sand burst (before=${beforeComplete}, after=${afterComplete.sandGrainCount})`);
  assert.ok(afterComplete.maxGrainOriginDistFromCrystal <= 6);

  // Verify click confirmation also triggers crystal sand burst
  stage.setSyntheticSessions([
    {
      sessionId: 'click-cat',
      agent: 'antigravity',
      species: 'cat',
      model: 'claude-opus-4-6',
      status: 'reviewed',
      initialStagePatch: { stage: 'post_review_resting', x: 700, y: 976, vx: 0, vy: 0, route: null },
    },
  ], { skipSpawn: false });
  assert.equal(stage.getSnapshot().pets[0].sandGrainCount, 0);
  stage.clickPet('click-cat');
  assert.ok(stage.getSnapshot().pets[0].sandGrainCount >= 10, 'Single-click confirmation must emit crystal sand burst');

  stage.dispose();
  host.remove();
});

test('Gate 5.12 (Stage 4 Pixel Comic Bubbles): Tool/state & dblclick bubbles, maxConcurrent<=2, instant hover suppression, tooltip dodging with 0 DOM rect reads & 0-leak cleanup', () => {
  const { doc, win, body } = createMiniStageDom();
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const stage = stageMod.mountOrcaEcosystemStage({
    document: doc,
    window: win,
    host,
    terrainPhysics: terrainMod,
    lifecycleMod,
    behaviorDirectorMod,
    comicBubblesMod,
    insignia: insigniaMod,
    bridgeMod,
    dualRig,
    piRig,
    faithful32,
    enableLiveBridge: false,
    autoStart: true,
    perfMode: 'balanced',
  });

  stage.runDemoScenario('hero-cast');
  stage.setHoverPet(null);

  // Trigger 3 bubbles across 6 pets -> strict maxConcurrent=2 cap enforced!
  stage.bubbleManager.reset();
  const b1 = stage.triggerDemoBubble('demo-agy-worker', {
    activity: { actionKind: 'writing', actionTarget: 'src/runtime/ecosystem-stage.js' },
    priority: 220,
    settleSec: 0.2,
  });
  const b2 = stage.triggerDemoBubble('demo-codex-dragon', {
    activity: { actionKind: 'planning' },
    priority: 260,
    settleSec: 0.2,
  });
  const b3 = stage.triggerDemoBubble('demo-claude-clawd', {
    activity: { actionKind: 'approval', actionTarget: 'git push' },
    priority: 410,
    settleSec: 0.2,
  });
  assert.ok(b1 && b1.style === 'speech' && b1.text.includes('ecosystem-stage.js'), `Unexpected speech bubble: ${JSON.stringify(b1)}`);
  assert.ok(b2 && b2.style === 'thought', `Unexpected thought bubble: ${JSON.stringify(b2)}`);
  assert.ok(b3 && b3.style === 'alert', `Unexpected alert bubble: ${JSON.stringify(b3)}`);

  const snapAfter3 = stage.getSnapshot();
  assert.ok(snapAfter3.activeBubbles.length <= 2, `maxConcurrent must be <= 2 (got ${snapAfter3.activeBubbles.length})`);
  assert.ok(snapAfter3.activeBubbles.some((b) => b.sessionId === 'demo-claude-clawd' && b.style === 'alert'), 'Higher-priority alert bubble must preempt lower priority');
  assert.ok(stage.getMetrics().comicBubbleDraws > 0, 'Comic bubbles must render onto Canvas2D');

  // Secret redaction check via triggerDemoBubble
  const bSecret = stage.triggerDemoBubble('demo-pi-gemini', {
    activity: { actionKind: 'running', actionTarget: 'OPENAI_API_KEY=sk-secret99998888 npm test' },
    priority: 450,
  });
  assert.ok(bSecret && !bSecret.text.includes('sk-secret'), `Bubble leaked secret: ${JSON.stringify(bSecret)}`);

  // Instant hover auto-suppression + tooltip dodging with 0 tooltipEl.getBoundingClientRect() calls!
  stage.triggerDemoBubble('demo-agy-worker', {
    activity: { actionKind: 'writing', actionTarget: 'src/runtime/ecosystem-stage.js' },
    priority: 500,
    settleSec: 0.2,
  });
  stage.triggerDemoBubble('demo-agy-parent', {
    activity: { actionKind: 'thinking' },
    priority: 490,
    settleSec: 0.2,
  });
  assert.ok(stage.getSnapshot().activeBubbles.some((b) => b.sessionId === 'demo-agy-worker'));

  let rectReads = 0;
  const origRect = stage.tooltipEl.getBoundingClientRect.bind(stage.tooltipEl);
  stage.tooltipEl.getBoundingClientRect = () => {
    rectReads += 1;
    return origRect();
  };

  // Hover demo-agy-worker -> its bubble MUST be suppressed immediately while demo-agy-parent stays visible & dodges tooltip with 0 rect reads!
  const workerBtn = doc.querySelector('[data-orca-pet-id="demo-agy-worker"]');
  workerBtn.dispatchEvent('pointerenter', { type: 'pointerenter' });
  const snapHovered = stage.getSnapshot();
  assert.ok(!snapHovered.activeBubbles.some((b) => b.sessionId === 'demo-agy-worker'), 'Hovered pet comic bubble must immediately suppress');
  assert.equal(rectReads, 0, `Hover suppression & tooltip dodging must execute 0 getBoundingClientRect() calls (got ${rectReads})`);

  // Run 120Hz steady hover for 0.5s -> 0 rect reads & maxConcurrent <= 2!
  let simMs = win.performance.now();
  for (let i = 0; i < 60; i += 1) {
    simMs += 1000 / 120;
    win._advanceNow(1000 / 120);
    const rafs = [...win._rafs.entries()];
    win._rafs.clear();
    for (const [, fn] of rafs) fn(simMs);
  }
  assert.equal(rectReads, 0, `120Hz steady hover with active bubble manager must make 0 getBoundingClientRect() calls (got ${rectReads})`);
  assert.ok(stage.getSnapshot().activeBubbles.length <= 2);

  // Clean up on pet retirement and dispose() -> 0 tracked bubble pets
  stage.setHoverPet(null);
  stage.controller.removeSession('demo-agy-worker', { immediate: true });
  assert.ok(!stage.getSnapshot().activeBubbles.some((b) => b.sessionId === 'demo-agy-worker'));

  stage.dispose();
  host.remove();
  assert.equal(stage.getMetrics().activeBubbleCount, 0);
  assert.equal(stage.getMetrics().trackedBubblePets, 0);
});

test('Gate 5.13 (Stage 4 Craft Polish): Grounded & jump-projected contact shadow, dblclick happy pet+burst+bubble without focus loss, smooth 0.55->1.0->0 hover fade', async () => {
  const { doc, win, body, root, makeEl } = createMiniStageDom();
  win.getComputedStyle = () => ({ display: 'block', visibility: 'visible', opacity: '1' });

  // Mount live UI anchors so hover highlight fade exercises all 3 anchors
  const wtScroller = makeEl('div', { x: 0, y: 40, width: 260, height: 800 });
  wtScroller.setAttribute('data-worktree-sidebar', '1');
  const wtCard = makeEl('div', { x: 6, y: 200, width: 248, height: 42 });
  wtCard.setAttribute('data-worktree-card-surface', '1');
  wtScroller.appendChild(wtCard);
  root.appendChild(wtScroller);
  const liveTab = makeEl('div', { x: 280, y: 2, width: 150, height: 32 });
  liveTab.setAttribute('data-testid', 'sortable-tab');
  liveTab.setAttribute('data-active', 'true');
  root.appendChild(liveTab);

  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const stage = stageMod.mountOrcaEcosystemStage({
    document: doc,
    window: win,
    host,
    terrainPhysics: terrainMod,
    lifecycleMod,
    behaviorDirectorMod,
    comicBubblesMod,
    insignia: insigniaMod,
    bridgeMod,
    dualRig,
    piRig,
    faithful32,
    enableLiveBridge: false,
    autoStart: true,
    perfMode: 'balanced',
  });

  // 1. Grounded contact shadow + parabolic Cat jump projected shadow
  stage.runDemoScenario('hero-cast');
  assert.ok(stage.getMetrics().contactShadowDraws > 0, 'Grounded pets must draw contact shadows on horizontal ledges');
  let sawJumpArcShadow = false;
  for (let i = 0; i < 12; i += 1) {
    const beforeShadows = stage.getMetrics().contactShadowDraws;
    const s = stage.stepSimulationForTest(0.08);
    const parentCat = s.pets.find((p) => p.sessionId === 'demo-agy-parent');
    if (parentCat?.inJumpArc && stage.getMetrics().contactShadowDraws > beforeShadows) {
      sawJumpArcShadow = true;
      break;
    }
  }
  assert.equal(sawJumpArcShadow, true, 'Cat must enter parabolic inJumpArc and project altitude-scaled shadow onto surface beneath');

  // 2. R9 P1-1: Real pointer sequence (pointerenter -> mousedown preventDefault -> dblclick while hovered)
  //    MUST preserve composer focus, pop happy bubble '嘿嘿好舒服♥', AND retain it past >=0.25s stepping while still hovered!
  stage.setSyntheticSessions([
    {
      sessionId: 'dbl-pet-1',
      agent: 'antigravity',
      species: 'cat',
      model: 'claude-opus-4-6',
      bindLiveUiAnchors: true,
      status: 'working',
      initialStagePatch: { stage: 'working', x: 640, y: 976, vx: 0, vy: 0, surfaceKind: 'floor', surfaceOrientation: 'floor', route: null },
    },
  ], { skipSpawn: false });
  const btn = doc.querySelector('[data-orca-pet-id="dbl-pet-1"]');
  assert.ok(btn);

  // Pointer enters FIRST (real mouse interaction) -> frame-1 instant highlight >= 0.55
  btn.dispatchEvent('pointerenter', { type: 'pointerenter' });
  const frame1Alpha = stage.getMetrics().hoverHighlightAlpha;
  assert.ok(frame1Alpha >= 0.54 && frame1Alpha <= 0.70, `Frame 1 hover highlight must jump instantly to ~0.55 (got ${frame1Alpha})`);
  assert.equal(stage.getSnapshot().hoveredSessionId, 'dbl-pet-1');

  // mousedown MUST call preventDefault() so clicking/double-clicking never steals keyboard focus from composer/terminal
  let mouseDownPrevented = false;
  btn.dispatchEvent('mousedown', { type: 'mousedown', preventDefault() { mouseDownPrevented = true; } });
  assert.equal(mouseDownPrevented, true, 'Hitbox mousedown must call preventDefault() to preserve composer keyboard focus');

  // dblclick while hovered -> happy pet pose + >=10 crystal sand grains + '嘿嘿好舒服♥' bubble!
  btn.dispatchEvent('dblclick', { type: 'dblclick', stopPropagation() {} });
  const dblSnap = stage.getSnapshot();
  assert.equal(stage.getMetrics().doubleClickBursts, 1);
  assert.ok(dblSnap.pets[0].sandGrainCount >= 10, `dblclick must emit >=10 crystal sand burst grains (got ${dblSnap.pets[0].sandGrainCount})`);
  assert.ok(dblSnap.pets[0].maxGrainOriginDistFromCrystal <= 6);
  assert.equal(dblSnap.pets[0].renderedPose, 'pet', 'dblclick must trigger happy pet pose');
  assert.ok(
    dblSnap.activeBubbles.some((b) => b.sessionId === 'dbl-pet-1' && b.style === 'happy' && b.text === '嘿嘿好舒服♥'),
    `Hovered dblclick must pop happy bubble 嘿嘿好舒服♥ (got ${JSON.stringify(dblSnap.activeBubbles)})`
  );

  // Step simulation >= 0.25s while STILL hovered -> '嘿嘿好舒服♥' MUST survive 30Hz bubbleManager.step()!
  stage.stepSimulationForTest(0.30);
  const dblAfterStep = stage.getSnapshot();
  assert.equal(dblAfterStep.hoveredSessionId, 'dbl-pet-1');
  assert.ok(
    dblAfterStep.activeBubbles.some((b) => b.sessionId === 'dbl-pet-1' && b.style === 'happy' && b.text === '嘿嘿好舒服♥'),
    `Hovered dblclick happy bubble must survive >=0.25s stepping while hovered (got ${JSON.stringify(dblAfterStep.activeBubbles)})`
  );

  // 3. Luxury hover-highlight fade: eases to 1.0 over 110ms -> 140ms exit fade to 0 after leave grace!
  win._advanceNow(130);
  stage.renderNow();
  assert.equal(stage.getMetrics().hoverHighlightAlpha, 1.0, 'Hover highlight must ease smoothly to 1.0 by 110ms');

  btn.dispatchEvent('pointerleave', { type: 'pointerleave' });
  await new Promise((r) => setTimeout(r, 145));
  assert.equal(stage.tooltipEl.style.display, 'none', 'Tooltip must hide after 120ms leave grace');
  assert.deepEqual(stage.getMetrics().lastHoverHighlightAnchors, { sidebar: false, tab: false, pane: false });
  assert.ok(stage.getMetrics().fadingHighlightAlpha > 0, `Departing highlight must smoothly fade out over 140ms (got ${stage.getMetrics().fadingHighlightAlpha})`);

  win._advanceNow(160);
  stage.renderNow();
  assert.equal(stage.getMetrics().fadingHighlightAlpha, 0, 'Departing highlight must clear completely to 0 after 140ms exit fade');

  // 4. R9 P2-2: perfMode: 'eco' on post_review_resting pet must exempt hover & exit fade from eco_idle so highlight reaches 1.0 and fades cleanly to 0!
  stage.updateConfig({ perfMode: 'eco' });
  stage.setSyntheticSessions([
    {
      sessionId: 'eco-fade-pet',
      agent: 'antigravity',
      species: 'cat',
      model: 'claude-opus-4-6',
      bindLiveUiAnchors: true,
      status: 'reviewed',
      initialStagePatch: { stage: 'post_review_resting', x: 640, y: 976, vx: 0, vy: 0, surfaceKind: 'floor', surfaceOrientation: 'floor', route: null, modeRemainingSec: 45 },
    },
  ], { skipSpawn: false });
  assert.ok(stage.getMetrics().sleepReasons.includes('eco_idle'), 'Unhovered resting pet in eco mode should sleep with eco_idle');

  const ecoBtn = doc.querySelector('[data-orca-pet-id="eco-fade-pet"]');
  ecoBtn.dispatchEvent('pointerenter', { type: 'pointerenter' });
  assert.equal(stage.getMetrics().sleeping, false, 'Hovered pet in eco mode must stay awake for highlight enter fade');
  assert.ok(stage.getMetrics().hoverHighlightAlpha >= 0.54);
  win._advanceNow(130);
  stage.renderNow();
  assert.equal(stage.getMetrics().hoverHighlightAlpha, 1.0, 'Hover highlight in perfMode: eco must reach 1.0 after 130ms');

  ecoBtn.dispatchEvent('pointerleave', { type: 'pointerleave' });
  await new Promise((r) => setTimeout(r, 145));
  assert.ok(stage.getMetrics().fadingHighlightAlpha > 0 && stage.getMetrics().sleeping === false, 'Departing highlight in eco mode must stay awake during 140ms exit fade');
  win._advanceNow(160);
  stage.renderNow();
  assert.equal(stage.getMetrics().fadingHighlightAlpha, 0);
  assert.ok(stage.getMetrics().sleepReasons.includes('eco_idle'), 'Eco mode must return to eco_idle sleep once exit fade completes');

  stage.dispose();
  host.remove();
});

test('Gate 5.14 (Stage 4 Full Bundle VM Smoke): Bundled comicBubbles + crystal sand + dblclick + 0-leak teardown', () => {
  const b = bundleMod.buildCompanionBundle({ dockMode: 'ecosystem', theme: 'obsidian-dark' }, { rootDir: ROOT });
  const { doc, win } = createMiniStageDom();
  const sandbox = {
    ...win,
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
    RegExp,
    Error,
    URL,
    Uint8Array,
    Int32Array,
    Float32Array,
    Float64Array,
    setInterval: () => 0,
    clearInterval: () => {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  doc.defaultView = sandbox;
  const ctx = vm.createContext(sandbox);

  const st = vm.runInContext(b.source, ctx);
  assert.equal(st.active, true);
  assert.ok(sandbox.__ORCA_PRISM_COMIC_BUBBLES__, 'Bundle must register window.__ORCA_PRISM_COMIC_BUBBLES__');
  const eco = sandbox.__ORCA_PRISM_ECOSYSTEM__;
  eco.runDemoScenario('hero-cast');
  eco.stepSimulationForTest(0.35);
  eco.doubleClickPet('demo-agy-worker');
  const snap = eco.getSnapshot();
  assert.ok(snap.pets.every((p) => p.sandGrainCount > 0 && p.maxGrainOriginDistFromCrystal <= 6));
  assert.ok(snap.activeBubbles.some((bb) => bb.sessionId === 'demo-agy-worker' && bb.text === '嘿嘿好舒服♥'));

  const td = vm.runInContext(bundleMod.buildTeardownExpression(), ctx);
  assert.equal(td.disposed, true);
  assert.equal(td.remainingNodes, 0);
  assert.equal(td.remainingStyles, 0);
  assert.equal(win.listenerCount(), 0);
  assert.equal(doc.listenerCount(), 0);
});

// ============================================================================
// Stage 5 Comprehensive Gates (Gates 5.15 .. 5.19 — All 6 Live Feedback Fixes!)
// ============================================================================

test('Gate 5.15 (Stage 5 Fix 1): Real Orca ack boot ghost filter, live ack sync, snappy 20s/40s retirement, retired turn guard & manual unread re-wake', async () => {
  const { doc, win, body, makeEl } = createMiniStageDom();
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const bootNow = Date.now();
  const pkAckedGhost = 'structured-agent-session-ghost-ack:leaf1';
  const pkStaleGhost = 'structured-agent-session-ghost-stale:leaf2';
  const pkLive = 'structured-agent-session-live-1:leaf3';

  const overlayLive = makeEl('div', { x: 260, y: 38, width: 960, height: 760 });
  overlayLive.setAttribute('data-structured-agent-session-overlay-tab-id', 'tab-live-1');
  body.appendChild(overlayLive);

  let storeState = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-other',
    activeTabId: 'tab-other',
    groupsByWorktree: {
      'wt-1': { g1: { activeTabId: 'tab-live-1' } },
      'wt-other': { g2: { activeTabId: 'tab-other' } },
    },
    unifiedTabsByWorktree: {
      'wt-1': [
        { id: 'tab-ghost-ack', contentType: 'agent-session', entityId: 'ghost-ack', groupId: 'g1', label: 'Old Acked Chat' },
        { id: 'tab-ghost-stale', contentType: 'agent-session', entityId: 'ghost-stale', groupId: 'g1', label: 'Stale Old Chat' },
        { id: 'tab-live-1', contentType: 'agent-session', entityId: 'live-1', groupId: 'g1', label: 'Active Task Chat' },
      ],
    },
    tabsByWorktree: {},
    repos: [{ id: 'r1', displayName: 'OrcaRepo' }],
    worktreesByRepo: { r1: [{ id: 'wt-1', repoId: 'r1', displayName: 'main' }] },
    folderWorkspaces: [],
    worktreeLineageById: {},
    agentStatusByPaneKey: new Map([
      // Already acknowledged before boot -> MUST NOT spawn!
      [pkAckedGhost, { state: 'done', agentType: 'claude', model: 'claude-sonnet-4-6', worktreeId: 'wt-1', turnCompletedAt: bootNow - 5000 }],
      // Stale (>180s before boot) & not manually unread -> MUST NOT spawn!
      [pkStaleGhost, { state: 'done', agentType: 'codex', model: 'gpt-5.4', worktreeId: 'wt-1', turnCompletedAt: bootNow - 240000 }],
      // Actively working on boot -> MUST spawn!
      [pkLive, { state: 'working', agentType: 'antigravity', model: 'gemini-3.1-pro', worktreeId: 'wt-1', stateStartedAt: bootNow - 2000 }],
    ]),
    acknowledgedAgentsByPaneKey: {
      [pkAckedGhost]: bootNow - 3000,
    },
    manuallyUnreadTurnsByPaneKey: {},
  };

  const subs = new Set();
  const mockStore = {
    getState: () => storeState,
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    emitPatch(patch) {
      const prev = storeState;
      storeState = { ...storeState, ...patch };
      for (const fn of [...subs]) fn(storeState, prev);
    },
  };

  // Verify default lifecycle pacing constants are snappy (~20s roam / 40s homing)
  assert.equal(lifecycleMod.DEFAULT_CONFIG.roamPhaseEndSec, 20);
  assert.equal(lifecycleMod.DEFAULT_CONFIG.homingFullSec, 40);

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
    store: mockStore,
    enableLiveBridge: true,
    autoStart: true,
  });

  await stage.ready;
  stage.stepSimulationForTest(0.8);

  // Boot ghost filter: ONLY pkLive spawned; both historical ghosts suppressed!
  assert.equal(stage.controller.getPet(pkAckedGhost), null, 'Already-acknowledged historical session must NOT spawn on boot');
  assert.equal(stage.controller.getPet(pkStaleGhost), null, 'Stale >180s historical session must NOT spawn on boot');
  assert.ok(stage.controller.getPet(pkLive), 'Active working session must spawn');
  assert.equal(stage.controller.getPetCount(), 1);
  assert.ok(stage.getBridge().getBridgeStats().historicalFiltered >= 2);

  // Live session finishes -> enters completed_unread
  const liveTurnKey = bootNow + 10000;
  mockStore.emitPatch({
    agentStatusByPaneKey: new Map([
      ...storeState.agentStatusByPaneKey.entries(),
      [pkLive, { state: 'done', agentType: 'antigravity', model: 'gemini-3.1-pro', worktreeId: 'wt-1', turnCompletedAt: liveTurnKey }],
    ]),
  });
  stage.stepSimulationForTest(0.2);
  assert.equal(stage.controller.getPet(pkLive).stage, 'completed_unread');

  // Orca acknowledges the live turn; accidental <200ms tab flick must NOT mark reviewed!
  mockStore.emitPatch({
    activeWorktreeId: 'wt-1',
    activeTabId: 'tab-live-1',
    acknowledgedAgentsByPaneKey: { ...storeState.acknowledgedAgentsByPaneKey, [pkLive]: liveTurnKey + 100 },
  });
  stage.stepSimulationForTest(0.1); // only 100ms (< 200ms flick guard)
  mockStore.emitPatch({ activeWorktreeId: 'wt-other', activeTabId: 'tab-other' });
  stage.stepSimulationForTest(0.1);
  assert.equal(stage.controller.getPet(pkLive).stage, 'completed_unread', '<200ms accidental rapid tab flick must NOT auto-review');

  // Now focus >= 1.2s with Orca ack -> confirms review cleanly!
  mockStore.emitPatch({ activeWorktreeId: 'wt-1', activeTabId: 'tab-live-1' });
  stage.stepSimulationForTest(1.3);
  assert.equal(stage.controller.getPet(pkLive).stage, 'post_review_roaming', '>=1.2s focus with Orca ack must confirm review');

  // Default 20s/40s post-review pacing -> homes and retires cleanly within 60s (0 instances, 0 timers!)
  stage.stepSimulationForTest(58);
  assert.equal(stage.controller.getPet(pkLive), null, 'Regular session must retire cleanly under default 20s/40s pacing');
  assert.equal(stage.controller.getPetCount(), 0);
  assert.equal(stage.controller.getInternalCounts().timers, 0);

  // Retired turn guard: emitting another store snapshot with the SAME old liveTurnKey MUST NOT re-spawn!
  mockStore.emitPatch({
    activeTabId: 'tab-other',
    agentStatusByPaneKey: new Map(storeState.agentStatusByPaneKey),
  });
  stage.stepSimulationForTest(0.2);
  assert.equal(stage.controller.getPet(pkLive), null, 'Retired session must NEVER re-spawn on identical old turnKey');
  assert.ok(stage.getBridge().getBridgeStats().retiredSuppressed >= 1);

  // Manual unread in Orca DOES cleanly re-wake the retired session!
  mockStore.emitPatch({
    manuallyUnreadTurnsByPaneKey: { [pkLive]: 'manual-rewake-1' },
  });
  assert.ok(stage.controller.getPet(pkLive), 'manuallyUnreadTurnsByPaneKey must cleanly re-wake retired session');
  assert.equal(stage.controller.getPet(pkLive).stage, 'spawning');

  stage.dispose();
  host.remove();
});

test('Gate 5.16 (Stage 5 Fix 2): Lively autonomous species movement in working & resident idle (dist > 15px over 3s, 0 glued statues)', () => {
  const { doc } = createMiniStageDom();
  const terrain = terrainMod.extractOrcaTerrain(doc);
  const fsm = lifecycleMod.createEcosystemController({ terrain, seed: 202605 });

  const cast = [
    { id: 'w-cat', agent: 'antigravity', status: 'working' },
    { id: 'w-clawd', agent: 'claude', status: 'working' },
    { id: 'w-pi', agent: 'pi', status: 'working' },
    { id: 'w-dragon', agent: 'codex', status: 'working' },
    { id: 'w-whale', agent: 'dsh', status: 'working' },
    { id: 'res-cat', agent: 'antigravity', status: 'roaming', isResident: true },
  ];

  for (const item of cast) {
    fsm.upsertSession({
      sessionId: item.id,
      agent: item.agent,
      status: item.status,
      isResident: Boolean(item.isResident),
      projectKey: 'orca-main',
    });
  }
  fsm.step(0.75); // Finish initial 0.65s spawn

  const dists = new Map();
  const lastPos = new Map();
  let dragonJumped = false;
  for (const item of cast) {
    const p = fsm.getPet(item.id);
    dists.set(item.id, 0);
    lastPos.set(item.id, { x: p.x, y: p.y });
  }

  // Step 3.2 seconds and accumulate real movement distance for every pet
  for (let i = 0; i < 32; i += 1) {
    fsm.step(0.1);
    for (const item of cast) {
      const p = fsm.getPet(item.id);
      const prev = lastPos.get(item.id);
      dists.set(item.id, dists.get(item.id) + Math.hypot(p.x - prev.x, p.y - prev.y));
      lastPos.set(item.id, { x: p.x, y: p.y });
      if (item.id === 'w-dragon' && p.inJumpArc) dragonJumped = true;
    }
  }

  for (const item of cast) {
    const d = dists.get(item.id);
    assert.ok(d > 15, `Pet ${item.id} (${item.agent}/${item.status}) must move > 15px over 3.2s, got ${d.toFixed(1)}px`);
  }
  assert.equal(dragonJumped, false, 'Codex Dragon must NEVER jump during working patrols');

  // Completed_unread keeps greenStar visible AND shows living micro-hop / Pi hover-bob instead of freezing
  fsm.upsertSession({ sessionId: 'u-pi', agent: 'pi', status: 'completed', projectKey: 'orca-main' });
  fsm.step(2.6);
  const piY1 = fsm.getPet('u-pi').y;
  assert.equal(fsm.getPet('u-pi').greenStar, true);
  fsm.step(0.45);
  const piY2 = fsm.getPet('u-pi').y;
  assert.equal(fsm.getPet('u-pi').greenStar, true);
  assert.notEqual(piY1, piY2, 'Unread Pi must gently hover-bob while keeping greenStar visible');

  fsm.dispose();
});

test('Gate 5.17 (Stage 5 Fix 3): folder: prefix normalization, Resident Bot consolidation + mini crystals, and separate affiliated external workers', async () => {
  const { doc, win, body, drawOps } = createMiniStageDom();
  const host = doc.createElement('div');
  host.id = 'orca-prism-mascot-host';
  body.appendChild(host);

  const bots = [
    { id: 'xiaoji', name: '小叽', agent: 'antigravity', folderWorkspaceId: '6eed1ad2-aaaa', avatarColor: '#A78BFA', launch: { model: 'gemini-3.1-pro' } },
    { id: 'lain', name: 'lain', agent: 'pi', folderWorkspaceId: '7eed2bd3-bbbb', avatarColor: '#38BDF8', launch: { model: 'deepseek-r1' } },
    { id: 'paused-bot', name: 'Paused', agent: 'claude', paused: true, folderWorkspaceId: '9999-paused' },
  ];
  win.api.runtime.call = async ({ method }) => {
    if (method === 'bots.list') return { ok: true, result: { bots } };
    return { ok: false };
  };

  assert.equal(bridgeMod.stripWorkspacePrefix('folder:6eed1ad2-aaaa'), '6eed1ad2-aaaa');

  const storeState = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-proj',
    activeTabId: 'tab-proj',
    groupsByWorktree: {},
    unifiedTabsByWorktree: {
      'folder:6eed1ad2-aaaa': [
        { id: 'tab-xj-1', contentType: 'agent-session', entityId: 'xj-chat-1', groupId: 'g1', label: '小叽聊天 1' },
        { id: 'tab-xj-2', contentType: 'agent-session', entityId: 'xj-chat-2', groupId: 'g1', label: '小叽聊天 2' },
      ],
    },
    tabsByWorktree: {},
    repos: [{ id: 'repo-main', displayName: 'MainRepo', badgeColor: '#669DF6' }],
    worktreesByRepo: {
      'repo-main': [
        { id: 'wt-proj', repoId: 'repo-main', displayName: 'main' },
        { id: 'wt-xj-worker', repoId: 'repo-main', displayName: 'xj-task', parentWorktreeId: 'folder:6eed1ad2-aaaa' },
      ],
    },
    folderWorkspaces: [
      { id: '6eed1ad2-aaaa', displayName: '小叽 Home' },
      { id: '7eed2bd3-bbbb', displayName: 'lain Home' },
    ],
    worktreeLineageById: {
      'wt-xj-worker': { parentWorktreeId: '6eed1ad2-aaaa' },
    },
    agentStatusByPaneKey: new Map([
      // 2 running direct chats inside 小叽's folder:<uuid> -> MUST collapse into ONE Resident Bot pet with 2 activeBotSessions!
      ['structured-agent-session-xj-chat-1:leaf1', { state: 'working', agentType: 'antigravity', model: 'gemini-3.1-pro', toolName: 'edit_file', toolInput: { file_path: 'src/app.js' }, worktreeId: 'folder:6eed1ad2-aaaa' }],
      ['structured-agent-session-xj-chat-2:leaf2', { state: 'working', agentType: 'antigravity', model: 'deepseek-r1', toolName: 'grep_search', worktreeId: 'folder:6eed1ad2-aaaa' }],
      // 1 idle direct chat inside 小叽's folder:<uuid> -> MUST NOT spawn extra pet!
      ['structured-agent-session-xj-idle:leaf3', { state: 'done', sessionBoundary: true, agentType: 'antigravity', worktreeId: 'folder:6eed1ad2-aaaa' }],
      // 1 external dispatched worker launched by 小叽 (structworker_ / taskId) -> MUST spawn as separate affiliated pet!
      ['structured-agent-session-structworker_99:leafW', {
        state: 'working',
        agentType: 'claude',
        model: 'claude-opus-4-6',
        worktreeId: 'wt-xj-worker',
        orchestration: { taskId: 'task_w99', dispatchId: 'ctx_w99', parentPaneKey: 'structured-agent-session-xj-chat-1:leaf1', displayName: '小叽外派 Worker' },
      }],
    ]),
    acknowledgedAgentsByPaneKey: {},
    manuallyUnreadTurnsByPaneKey: {},
  };

  const mockStore = { getState: () => storeState, subscribe: () => () => {} };

  // Prefix normalization resolves folder:<uuid> to 小叽 directly!
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(storeState, 'folder:6eed1ad2-aaaa', bots)?.id, 'xiaoji');
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(storeState, 'wt-xj-worker', bots)?.id, 'xiaoji');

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
    store: mockStore,
    enableLiveBridge: true,
    autoStart: true,
  });

  await stage.ready;
  stage.stepSimulationForTest(0.9);

  // Expect EXACTLY 3 pets: bot:xiaoji (Cat), bot:lain (Pi), and external worker structworker_99 (Clawd)!
  const snap = stage.getSnapshot();
  assert.equal(snap.totalPets, 3, `Expected 3 consolidated pets (2 Resident Bots + 1 external worker), got ${snap.pets.map((p) => p.sessionId).join(', ')}`);

  const petXiaoji = snap.pets.find((p) => p.sessionId === 'bot:xiaoji');
  const petLain = snap.pets.find((p) => p.sessionId === 'bot:lain');
  const petWorker = snap.pets.find((p) => p.sessionId === 'structured-agent-session-structworker_99:leafW');

  assert.ok(petXiaoji && petXiaoji.isResident === true && petXiaoji.species === 'cat');
  assert.equal(petXiaoji.activeBotSessionsCount, 2);
  assert.equal(petXiaoji.miniCrystalCount, 2);
  assert.ok(stage.getMetrics().miniCrystalDraws >= 2, 'Resident Bot with 2 active chats must draw 2 mini orbiting model crystals');

  assert.ok(petLain && petLain.isResident === true && petLain.species === 'pi');
  assert.equal(petLain.activeBotSessionsCount, 0);
  assert.equal(petLain.miniCrystalCount, 0);

  // External worker is affiliated with Resident Bot bot:xiaoji -> draws silk tether on hover!
  assert.ok(petWorker && petWorker.isResident === false && petWorker.species === 'clawd');
  assert.equal(petWorker.affiliation.ownerKind, 'bot');
  assert.equal(petWorker.affiliation.parentSessionId, 'bot:xiaoji');
  assert.equal(lifecycleMod.areAffiliated(petXiaoji, petWorker), true);

  const curvesBefore = drawOps.quadraticCurveTo;
  stage.setHoverPet(petWorker.sessionId);
  assert.ok(drawOps.quadraticCurveTo > curvesBefore, 'Hovering Bot external worker must render silk tether to Resident Bot');

  // Resident Bot hover card shows "Bot · 小叽", "运行中 2 个对话", and active model names
  const collectText = (n) => (n.textContent || '') + (n.children || []).map(collectText).join(' ');
  stage.setHoverPet('bot:xiaoji');
  const xjTip = collectText(stage.tooltipEl);
  assert.ok(xjTip.includes('Bot · 小叽'), `Expected 'Bot · 小叽' in tooltip, got: ${xjTip}`);
  assert.ok(xjTip.includes('运行中 2 个对话'), `Expected '运行中 2 个对话' in tooltip, got: ${xjTip}`);
  assert.ok(xjTip.includes('Gemini') && xjTip.includes('DeepSeek'), `Expected active model pills in tooltip, got: ${xjTip}`);

  stage.setHoverPet('bot:lain');
  const lainTip = collectText(stage.tooltipEl);
  assert.ok(lainTip.includes('Bot · lain') && lainTip.includes('常驻待命中'), `Expected idle Resident Bot badge, got: ${lainTip}`);
  stage.setHoverPet(null);

  // Resident Bots NEVER retire when idle (even after stepping 120s — well past 40s regular homing timeout!)
  stage.stepSimulationForTest(120);
  const lainAfter120 = stage.controller.getPet('bot:lain');
  assert.ok(lainAfter120, 'Idle Resident Bot must NEVER retire');
  assert.ok(
    lainAfter120.stage === 'post_review_roaming' || lainAfter120.stage === 'post_review_resting',
    `Idle Resident Bot must stay in permanent roam/rest, got ${lainAfter120.stage}`
  );
  assert.equal(lainAfter120.homingPull, 0);

  stage.dispose();
  host.remove();

  // --- Live-Orca Regression A: Delayed bots.list during boot + early subscribeStatus snapshot -> 0 duplicate/homing ghosts ---
  // Plus external workers on a COMPLETELY SEPARATE repo (C:\orca) whose parentPaneKey points to 小叽's direct chat or bot.chatSessionId!
  const bootDom = createMiniStageDom();
  const bootHost = bootDom.doc.createElement('div');
  bootHost.id = 'orca-prism-mascot-host';
  bootDom.body.appendChild(bootHost);

  const bootBots = [
    {
      id: '875032b0',
      name: '小叽',
      agent: 'antigravity',
      folderWorkspaceId: '6eed1ad2-aaaa',
      chatSessionId: 'xj-home-idle-chat',
      avatarColor: '#A78BFA',
      launch: { model: 'gemini-3.1-pro' },
    },
  ];
  let resolveDelayedBots;
  const delayedBotsPromise = new Promise((res) => { resolveDelayedBots = res; });
  bootDom.win.api.runtime.call = async ({ method }) => {
    if (method === 'bots.list') {
      const list = await delayedBotsPromise;
      return { ok: true, result: { bots: list } };
    }
    return { ok: false };
  };
  // Simulate Orca immediately pushing agentSession.subscribeStatus snapshot BEFORE bots.list resolves!
  bootDom.win.api.runtime.subscribe = (_req, cb) => {
    cb({
      ok: true,
      result: {
        type: 'snapshot',
        sessions: [
          { sessionId: '81f26f43-home', status: 'working', toolName: 'edit_file', toolInput: 'src/a.js' },
          { sessionId: '2fce31d7-ext', status: 'working', toolName: 'run_command', toolInput: 'npm test' },
        ],
      },
    });
    return () => {};
  };

  const directHomePk = 'structured-agent-session-81f26f43-home:leaf1';
  const separateRepoWorkerPk = 'structured-agent-session-2fce31d7-ext:leaf2';
  const idleParentWorkerPk = 'structured-agent-session-3abc9999-ext:leaf3';
  const bootStoreListeners = new Set();
  const bootState = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-orca-repo',
    activeTabId: 'tab-orca',
    groupsByWorktree: {},
    unifiedTabsByWorktree: {
      'folder:6eed1ad2-aaaa': [
        { id: 'tab-home-1', contentType: 'agent-session', entityId: '81f26f43-home', groupId: 'g1', label: '小叽主对话' },
      ],
    },
    tabsByWorktree: {},
    repos: [{ id: 'repo-orca', displayName: 'C:\\orca', badgeColor: '#38BDF8' }],
    worktreesByRepo: {
      'repo-orca': [{ id: 'wt-orca-repo', repoId: 'repo-orca', displayName: 'orca-main' }],
    },
    folderWorkspaces: [{ id: '6eed1ad2-aaaa', displayName: '小叽 Home' }],
    worktreeLineageById: {},
    agentStatusByPaneKey: new Map([
      // Direct Bot chat inside folder:6eed1ad2-aaaa
      [directHomePk, { state: 'working', agentType: 'antigravity', model: 'gemini-3.1-pro', worktreeId: 'folder:6eed1ad2-aaaa' }],
      // External worker on SEPARATE repo (wt-orca-repo, NOT in 小叽's folder or lineage!) dispatched from 小叽's direct chat
      [separateRepoWorkerPk, {
        state: 'working',
        agentType: 'claude',
        model: 'claude-opus-4-6',
        worktreeId: 'wt-orca-repo',
        orchestration: {
          taskId: 'task_sep1',
          dispatchId: 'ctx_sep1',
          orchestrationRunId: 'run_orca_42',
          parentPaneKey: directHomePk,
          displayName: '外派审校 Worker',
        },
      }],
      // External worker on SEPARATE repo whose parentPaneKey points to bot.chatSessionId (even when idle / not in agentStatusByPaneKey!)
      [idleParentWorkerPk, {
        state: 'working',
        agentType: 'codex',
        model: 'gpt-5.4',
        worktreeId: 'wt-orca-repo',
        orchestration: {
          taskId: 'task_sep2',
          dispatchId: 'ctx_sep2',
          parentPaneKey: 'structured-agent-session-xj-home-idle-chat:leafZ',
          displayName: '跨仓 Codex Worker',
        },
      }],
    ]),
    acknowledgedAgentsByPaneKey: {},
    manuallyUnreadTurnsByPaneKey: {},
  };
  const bootStore = {
    getState: () => bootState,
    subscribe: (fn) => { bootStoreListeners.add(fn); return () => bootStoreListeners.delete(fn); },
  };

  const bootStage = stageMod.mountOrcaEcosystemStage({
    document: bootDom.doc,
    window: bootDom.win,
    host: bootHost,
    terrainPhysics: terrainMod,
    lifecycleMod,
    insignia: insigniaMod,
    bridgeMod,
    dualRig,
    piRig,
    faithful32,
    store: bootStore,
    enableLiveBridge: true,
    autoStart: true,
  });

  // Trigger an early store update BEFORE bots.list resolves -> must NOT spawn duplicate direct-chat pet!
  await new Promise((r) => setTimeout(r, 15));
  for (const fn of bootStoreListeners) fn({ ...bootState, activeTabId: 'tab-orca-2' }, bootState);
  assert.equal(bootStage.controller.getPet(directHomePk), null, 'Direct Bot chat must NOT spawn before bots.list resolves');

  // Now resolve bots.list (20ms delayed) and await bootStage.ready
  setTimeout(() => resolveDelayedBots(bootBots), 20);
  await bootStage.ready;
  bootStage.stepSimulationForTest(0.9);

  const bootSnap = bootStage.getSnapshot();
  assert.equal(bootStage.controller.getPet(directHomePk), null, '0 duplicate/homing direct-chat pets after delayed bots.list');
  assert.equal(bootSnap.pets.filter((p) => p.stage === 'homing').length, 0, '0 homing ghost pets on boot');
  assert.equal(bootSnap.totalPets, 3, `Expected 3 pets (bot:875032b0 + 2 separate-repo workers), got ${bootSnap.pets.map((p) => p.sessionId).join(', ')}`);

  const bootPetBot = bootSnap.pets.find((p) => p.sessionId === 'bot:875032b0');
  const bootPetWorkerA = bootSnap.pets.find((p) => p.sessionId === separateRepoWorkerPk);
  const bootPetWorkerB = bootSnap.pets.find((p) => p.sessionId === idleParentWorkerPk);

  assert.ok(bootPetBot && bootPetBot.isResident === true);
  assert.equal(bootPetBot.activeBotSessionsCount, 1);

  // Separate-repo Worker A remapped to bot:875032b0!
  assert.equal(bootPetWorkerA.affiliation.ownerKind, 'bot');
  assert.equal(bootPetWorkerA.affiliation.ownerId, 'bot:875032b0');
  assert.equal(bootPetWorkerA.affiliation.ownerBot, '875032b0');
  assert.equal(bootPetWorkerA.affiliation.parentSessionId, 'bot:875032b0');
  assert.equal(bootPetWorkerA.affiliation.groupId, 'run_orca_42');
  assert.equal(lifecycleMod.areAffiliated(bootPetBot, bootPetWorkerA), true);

  const sepCurvesBefore = bootDom.drawOps.quadraticCurveTo;
  bootStage.setHoverPet(separateRepoWorkerPk);
  assert.ok(bootDom.drawOps.quadraticCurveTo > sepCurvesBefore, 'Hovering separate-repo Bot worker must draw silk tether straight to Resident Bot');

  // Separate-repo Worker B (parent is bot.chatSessionId not in agentStatusByPaneKey) ALSO remapped to bot:875032b0!
  assert.equal(bootPetWorkerB.affiliation.ownerKind, 'bot');
  assert.equal(bootPetWorkerB.affiliation.ownerId, 'bot:875032b0');
  assert.equal(bootPetWorkerB.affiliation.parentSessionId, 'bot:875032b0');
  assert.equal(bootPetWorkerB.affiliation.groupId, 'bot:875032b0');
  assert.equal(lifecycleMod.areAffiliated(bootPetBot, bootPetWorkerB), true);

  bootStage.dispose();
  bootHost.remove();

  // --- Live-Orca Regression B: Late bots.list (past timeout guard) immediately purges absorbed direct-chat pet (0 homing ghost!) ---
  const lateDom = createMiniStageDom();
  const lateHost = lateDom.doc.createElement('div');
  lateHost.id = 'orca-prism-mascot-host';
  lateDom.body.appendChild(lateHost);

  let resolveLateBots;
  const lateBotsPromise = new Promise((res) => { resolveLateBots = res; });
  lateDom.win.api.runtime.call = async ({ method }) => {
    if (method === 'bots.list') {
      const list = await lateBotsPromise;
      return { ok: true, result: { bots: list } };
    }
    return { ok: false };
  };

  const lateStage = stageMod.mountOrcaEcosystemStage({
    document: lateDom.doc,
    window: lateDom.win,
    host: lateHost,
    terrainPhysics: terrainMod,
    lifecycleMod,
    insignia: insigniaMod,
    bridgeMod,
    dualRig,
    piRig,
    faithful32,
    store: { getState: () => bootState, subscribe: () => () => {} },
    enableLiveBridge: true,
    botsTimeoutMs: 25,
    autoStart: true,
  });

  // 25ms timeout fires first -> stage never stalls even if bots.list is slow!
  await lateStage.ready;
  assert.ok(lateStage.controller.getPet(directHomePk), 'Direct chat spawns transiently only when bots.list exceeds timeout');

  // Now bots.list arrives late -> absorbed direct chat is immediately purged (NOT sent to homing!)
  resolveLateBots(bootBots);
  await new Promise((r) => setTimeout(r, 25));

  assert.equal(lateStage.controller.getPet(directHomePk), null, 'Absorbed direct-chat pet must be immediately removed (never stuck in homing)');
  assert.equal(lateStage.getSnapshot().pets.filter((p) => p.stage === 'homing').length, 0, '0 homing ghosts after late bots absorption');
  assert.ok(lateStage.controller.getPet('bot:875032b0'), 'Resident Bot must take over immediately on late bots.list');

  lateStage.dispose();
  lateHost.remove();
});

test('Gate 5.18 (Stage 5 Fix 4): Dynamic composer resize carries standing pets y=932->y=810 immediately & unmounting initiates smooth gravity drop', async () => {
  const { doc, win, body } = createMiniStageDom({ width: 1600, height: 1000 });
  const composerEl = doc.querySelector('[data-native-chat-dock]');
  // Start composer at y=932, height=44
  composerEl._rect = { x: 320, y: 932, width: 940, height: 44 };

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

  // Verify composer element is actively observed by a ResizeObserver
  const composerObserver = win._resizeObservers.find((ro) => ro.targets.has(composerEl));
  assert.ok(composerObserver, 'Mounted [data-native-chat-dock] must be observed by ResizeObserver');

  stage.setSyntheticSessions([
    {
      sessionId: 'stand-cat',
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      status: 'working',
      initialStagePatch: {
        stage: 'working',
        x: 680,
        y: 932,
        surfaceId: 'floor:composer-0',
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        route: {
          species: 'cat',
          mode: 'roam',
          reachable: true,
          isAerial: false,
          totalDistance: 200,
          waypoints: [
            { x: 680, y: 932, surfaceId: 'floor:composer-0', surfaceKind: 'floor', edgeType: 'start' },
            { x: 880, y: 932, surfaceId: 'floor:composer-0', surfaceKind: 'floor', edgeType: 'walk' },
          ],
        },
      },
    },
    {
      sessionId: 'stand-dragon',
      agent: 'codex',
      species: 'dragon',
      model: 'gpt-5.4',
      status: 'working',
      initialStagePatch: {
        stage: 'working',
        x: 520,
        y: 932,
        surfaceId: 'floor:composer-0',
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        route: null,
      },
    },
  ], { skipSpawn: false, rebuildTerrain: false });

  assert.equal(stage.controller.getPet('stand-cat').y, 932);
  assert.equal(stage.controller.getPet('stand-dragon').y, 932);

  // Grow composer upward from y=932 -> y=810 (multiline input!) and trigger ResizeObserver
  composerEl._rect = { x: 320, y: 810, width: 940, height: 166 };
  composerObserver.trigger([]);
  await new Promise((r) => setTimeout(r, 40)); // fast 16ms composer sync!

  assert.equal(stage.controller.getPet('stand-cat').y, 810, 'Standing walking Cat must ride UP immediately to y=810');
  assert.equal(stage.controller.getPet('stand-dragon').y, 810, 'Standing Dragon must ride UP immediately to y=810');
  assert.ok(stage.getMetrics().composerTerrainSyncs >= 1);

  // Stepping active walk route must stay cleanly on raised y=810 (NEVER sink back to 932!)
  stage.stepSimulationForTest(0.3);
  assert.equal(stage.controller.getPet('stand-cat').y, 810, 'Walking pet must remain on raised y=810 without sinking');

  // Unmount composer (e.g., switch Native Chat -> Terminal) -> standing pets initiate smooth gravity fall to status bar (y=976)!
  composerEl.remove();
  stage.rebuildTerrain();
  assert.equal(stage.controller.getPet('stand-dragon').inDrop, true, 'Grounded pet must initiate smooth gravity drop when composer unmounts');
  stage.stepSimulationForTest(1.2);
  assert.equal(stage.controller.getPet('stand-dragon').y, 976, 'Dropped pet must land cleanly on status bar (y=976), never float');
  assert.equal(stage.controller.getPet('stand-dragon').surfaceId, 'floor:status-bar');

  stage.dispose();
  host.remove();
});

test('Gate 5.19 (Stage 5 Fix 5 & Fix 6): Ecosystem DPR===1, sprite cache hit rate >=90%, dirty-rect clearing active, 0 wheel-freeze pauses & strict 0/0 blur/hidden/modal', () => {
  const { doc, win, body } = createMiniStageDom({ width: 1600, height: 1000, dpr: 2.0 });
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

  // 1) Stage 12 HiDPI Ecosystem Canvas capped at MAX_DPR === 1.5 on 2x HiDPI monitor!
  assert.equal(stageMod.MAX_DPR, 1.5);
  assert.equal(stage.getMetrics().dpr, 1.5);
  assert.equal(stage.canvas.width, 2400);
  assert.equal(stage.canvas.height, 1500);

  // 2) Run hero-cast over 8 seconds (240 frames @ 30Hz -> >= 90% sprite cache hit rate & active dirty-rect clearing!)
  stage.runDemoScenario('hero-cast');
  for (let i = 0; i < 240; i += 1) {
    stage.stepSimulationForTest(1 / 30);
  }
  const mPerf = stage.getMetrics();
  assert.ok(mPerf.spriteCacheHitRate >= 0.90, `Expected spriteCacheHitRate >= 0.90, got ${(mPerf.spriteCacheHitRate * 100).toFixed(1)}%`);
  assert.ok(mPerf.cacheSize <= 320, `Cache size ${mPerf.cacheSize} must stay <= 320`);
  assert.ok(mPerf.dirtyRectClears >= 20, `Expected dirty-rect clearing active (>=20 clears), got ${mPerf.dirtyRectClears}`);

  // 3) Wheel scroll does NOT pause ecosystem by default (Fix 6)
  assert.equal(mPerf.wheelFreezeEnabled, false);
  win.dispatchEvent('wheel', { deltaY: 120 });
  assert.equal(stage.getMetrics().sleeping, false, 'Wheel scroll must NOT pause ecosystem by default');
  assert.equal(stage.getMetrics().wheelFreezeCount, 0);
  assert.ok(win._rafs.size > 0 || win._timeouts.size > 0);

  // 4) Blur, hidden & modal STILL enforce strict 0/0 sleep!
  win._emitWindowActive(false);
  assert.equal(stage.getMetrics().sleeping, true);
  assert.equal(win._rafs.size, 0);
  win._emitWindowActive(true);
  assert.equal(stage.getMetrics().sleeping, false);

  doc.hidden = true;
  doc.dispatchEvent('visibilitychange', {});
  assert.equal(stage.getMetrics().sleeping, true);
  assert.equal(win._rafs.size, 0);
  doc.hidden = false;
  doc.dispatchEvent('visibilitychange', {});
  assert.equal(stage.getMetrics().sleeping, false);

  body.setAttribute('data-modal-overlay-open', '1');
  for (const mo of win._mutationObservers) {
    if (mo.target === body) mo.trigger([{ type: 'attributes' }]);
  }
  assert.equal(stage.getMetrics().sleeping, true);
  assert.equal(win._rafs.size, 0);

  stage.dispose();
  host.remove();

  // 5) R11 P1-1 & P2-1 Regression: Pixel-occupancy dirty-rect completeness check
  // Verifies rotated wall-left/wall-right sprites (slashTeam, cheerSticks, Resident Bot),
  // wall-right +10 mini-crystal overflow badge, and floor-only spawning portal glint leave 0 uncleared ghost pixels!
  const occDom = createMiniStageDom({ width: 1600, height: 1000, dpr: 2.0 });
  const occTracker = {
    dirtyFramesChecked: 0,
    maxGhostPixels: 0,
    totalGhostPixels: 0,
    paintedSpritePixels: 0,
    paintedBadgeFills: 0,
    firstGhostSample: null,
  };
  const origCreateEl = occDom.doc.createElement.bind(occDom.doc);
  occDom.doc.createElement = (tagName) => {
    const el = origCreateEl(tagName);
    if (String(tagName || '').toLowerCase() !== 'canvas') return el;

    let buf = new Uint8Array(0);
    let bufW = 0;
    let bufH = 0;
    let isMainStageCanvas = false;
    let inClearPhase = false;
    let sawDirtyClear = false;
    let sawFullClear = false;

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
        occTracker.dirtyFramesChecked += 1;
        occTracker.totalGhostPixels += ghosts;
        if (ghosts > occTracker.maxGhostPixels) {
          occTracker.maxGhostPixels = ghosts;
          occTracker.firstGhostSample = { ghosts, minX, maxX, minY, maxY };
        }
      }
      sawDirtyClear = false;
      sawFullClear = false;
    };

    let state = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, clip: null };
    const stack = [];
    let pendingPathRect = null;

    const xf = (x, y) => [state.a * x + state.c * y + state.e, state.b * x + state.d * y + state.f];

    const markTransformedRect = (rx, ry, rw, rh) => {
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
      for (let py = by0; py < by1; py += 1) {
        buf.fill(1, py * bufW + bx0, py * bufW + bx1);
      }
    };

    const occCtx = {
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
        for (let py = y0; py < y1; py += 1) {
          buf.fill(0, py * bufW + x0, py * bufW + x1);
        }
      },
      fillRect(x, y, w, h) {
        if (this.globalAlpha <= 0) return;
        markTransformedRect(x, y, w, h);
      },
      strokeRect(x, y, w, h) {
        if (this.globalAlpha <= 0) return;
        const lw = Math.max(1, Number(this.lineWidth) || 1);
        markTransformedRect(x, y, w, lw);
        markTransformedRect(x, y + h - lw, w, lw);
        markTransformedRect(x, y, lw, h);
        markTransformedRect(x + w - lw, y, lw, h);
      },
      fillText(txt, x, y) {
        if (this.globalAlpha <= 0) return;
        const s = String(txt || '');
        if (!s) return;
        if (isMainStageCanvas && /^\+\d+$/.test(s)) occTracker.paintedBadgeFills += 1;
        const tw = Math.max(6, s.length * 6);
        const th = 10;
        const ox = this.textAlign === 'center' ? x - tw * 0.5 : this.textAlign === 'right' ? x - tw : x;
        const oy = this.textBaseline === 'middle' ? y - th * 0.5 : this.textBaseline === 'top' ? y : y - th;
        markTransformedRect(ox, oy, tw, th);
      },
      measureText(t) { return { width: String(t || '').length * 7 }; },
      drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh) {
        if (!ensureBuf() || this.globalAlpha <= 0) return;
        verifyClearedBeforePaint();
        const hasFullArgs = arguments.length >= 9;
        const dX = hasFullArgs ? dx : sx;
        const dY = hasFullArgs ? dy : sy;
        const dW = hasFullArgs ? dw : (src?._occW || 0);
        const dH = hasFullArgs ? dh : (src?._occH || 0);
        const sX = hasFullArgs ? sx : 0;
        const sY = hasFullArgs ? sy : 0;
        const sW = hasFullArgs ? sw : (src?._occW || dW);
        const sH = hasFullArgs ? sh : (src?._occH || dH);
        const srcBuf = src?._occupancy;
        const srcW = src?._occW || 0;
        const srcH = src?._occH || 0;
        if (!srcBuf || srcW <= 0 || srcH <= 0 || dW <= 0 || dH <= 0) {
          markTransformedRect(dX, dY, dW, dH);
          return;
        }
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
              if (isMainStageCanvas) occTracker.paintedSpritePixels += 1;
            }
          }
        }
      },
      setTransform(a, b, c, d, e, f) {
        state.a = a; state.b = b; state.c = c; state.d = d; state.e = e; state.f = f;
      },
      save() {
        stack.push({
          a: state.a, b: state.b, c: state.c, d: state.d, e: state.e, f: state.f,
          clip: state.clip ? { ...state.clip } : null,
        });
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
        const [x1, y1] = xf(x + w, y + h);
        const nextClip = {
          x0: Math.floor(Math.min(x0, x1)),
          y0: Math.floor(Math.min(y0, y1)),
          x1: Math.ceil(Math.max(x0, x1)),
          y1: Math.ceil(Math.max(y0, y1)),
        };
        if (state.clip) {
          state.clip = {
            x0: Math.max(state.clip.x0, nextClip.x0),
            y0: Math.max(state.clip.y0, nextClip.y0),
            x1: Math.min(state.clip.x1, nextClip.x1),
            y1: Math.min(state.clip.y1, nextClip.y1),
          };
        } else {
          state.clip = nextClip;
        }
      },
      moveTo() {},
      quadraticCurveTo() {},
      stroke() {},
      setLineDash() {},
    };

    el.getContext = (type) => (type === '2d' ? occCtx : null);
    return el;
  };

  const occHost = occDom.doc.createElement('div');
  occHost.id = 'orca-prism-mascot-host';
  occDom.body.appendChild(occHost);

  const occStage = stageMod.mountOrcaEcosystemStage({
    document: occDom.doc,
    window: occDom.win,
    host: occHost,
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

  const manyBotSessions = Array.from({ length: 14 }, (_, idx) => ({
    sessionId: `bot-chat-${idx}`,
    model: ['gemini-3.1-pro', 'deepseek-r1', 'claude-opus-4-6', 'gpt-5.4', 'kimi-k2'][idx % 5],
    agent: 'antigravity',
    status: 'working',
  }));

  occStage.setSyntheticSessions([
    {
      sessionId: 'wall-left-slash',
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      status: 'working',
      activityKind: 'orchestrating',
      initialStagePatch: {
        stage: 'working',
        x: 260,
        y: 500,
        surfaceId: 'wall:left-sidebar',
        surfaceKind: 'wall',
        surfaceOrientation: 'wall-left',
        facing: 1,
        route: null,
      },
    },
    {
      sessionId: 'wall-right-cheer',
      agent: 'claude',
      species: 'clawd',
      model: 'claude-opus-4-6',
      status: 'completed_unread',
      initialStagePatch: {
        stage: 'completed_unread',
        celebrating: true,
        celebrateElapsed: 0.2,
        x: 1320,
        y: 550,
        surfaceId: 'wall:right-sidebar',
        surfaceKind: 'wall',
        surfaceOrientation: 'wall-right',
        facing: -1,
        route: null,
      },
    },
    {
      sessionId: 'bot:wall-right-overflow',
      agent: 'antigravity',
      species: 'cat',
      model: 'gemini-3.1-pro',
      status: 'working',
      isResident: true,
      botId: 'wall-right-overflow',
      botName: '小叽',
      activeBotSessions: manyBotSessions,
      initialStagePatch: {
        stage: 'working',
        x: 1320,
        y: 340,
        surfaceId: 'wall:right-sidebar',
        surfaceKind: 'wall',
        surfaceOrientation: 'wall-right',
        facing: -1,
        route: null,
      },
    },
    {
      sessionId: 'wall-right-climb',
      agent: 'claude',
      species: 'clawd',
      model: 'claude-opus-4-6',
      status: 'working',
      initialStagePatch: {
        stage: 'working',
        x: 1320,
        y: 660,
        surfaceId: 'wall:right-sidebar',
        surfaceKind: 'wall',
        surfaceOrientation: 'wall-right',
        facing: -1,
        route: {
          species: 'clawd',
          mode: 'roam',
          reachable: true,
          isAerial: false,
          totalDistance: 140,
          waypoints: [
            { x: 1320, y: 660, surfaceId: 'wall:right-sidebar', surfaceKind: 'wall', edgeType: 'start' },
            { x: 1320, y: 520, surfaceId: 'wall:right-sidebar', surfaceKind: 'wall', edgeType: 'climb' },
          ],
        },
      },
    },
    {
      sessionId: 'spawn-glint-dragon',
      agent: 'codex',
      species: 'dragon',
      model: 'gpt-5.4',
      projectKey: 'orca-main',
      status: 'working',
    },
  ], { skipSpawn: false, rebuildTerrain: false });

  // Step 32 frames @ 30Hz (triggers dirty-rect clearing across rotated wall poses, +10 badge & spawning portal glint)
  for (let i = 0; i < 32; i += 1) {
    occStage.stepSimulationForTest(1 / 30);
  }

  assert.ok(occTracker.paintedSpritePixels > 10000, `Expected real sprite pixels painted, saw ${occTracker.paintedSpritePixels}`);
  assert.ok(occTracker.paintedBadgeFills >= 10, `Expected wall-right +10 overflow badge rendered, saw ${occTracker.paintedBadgeFills}`);
  assert.ok(occTracker.dirtyFramesChecked >= 25, `Expected >=25 dirty-cleared frames verified, saw ${occTracker.dirtyFramesChecked}`);
  assert.equal(
    occTracker.maxGhostPixels,
    0,
    `Dirty-rect clearing must leave 0 uncleared ghost pixels on rotated wall pets / +N badges / portal glints (got ${occTracker.maxGhostPixels}, sample=${JSON.stringify(occTracker.firstGhostSample)})`
  );
  assert.equal(occTracker.totalGhostPixels, 0);

  occStage.dispose();
  occHost.remove();
});
