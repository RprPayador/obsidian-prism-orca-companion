// Gate 19: Dual-Version Orca Desktop v1.4.287 & v1.4.294 Compatibility Regression Suite
// Covers: selector contracts, shell-card glass CSS, Rolldown store discovery, multi-span composer model label,
// docked 40px & auto-hide/peeking App Rail terrain/physics, rounded pill tabs, minimal v2 cards, multi-repo folders,
// Settings -> Appearance & status-bar popover, bundle parity, 0-leak dispose, and 5/5 frozen vendor SHA-256 hashes.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { runHtmlStringProbe } from '../../scripts/probe-orca-compat.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const selectorsMod = require(path.join(ROOT, 'src', 'compat', 'orca-selectors.cjs'));
const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));
const terrainMod = require(path.join(ROOT, 'src', 'runtime', 'orca-terrain-physics.js'));
const lifecycleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-lifecycle-fsm.js'));
const directorMod = require(path.join(ROOT, 'src', 'runtime', 'orca-behavior-director.js'));
const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));
const stageMod = require(path.join(ROOT, 'src', 'runtime', 'orca-ecosystem-stage.js'));
const settingsUiMod = require(path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

function makeRect(x, y, width, height) {
  return { x, y, left: x, top: y, right: x + width, bottom: y + height, width, height };
}

function createDomTree(vw = 1600, vh = 1000) {
  const mkEl = (tag, rect = null, attrs = {}, cls = '') => {
    const attrMap = new Map();
    const children = [];
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: attrs.id || '',
      className: cls || attrs.class || '',
      textContent: '',
      style: {},
      dataset: {},
      parentNode: null,
      parentElement: null,
      children,
      _rect: rect || makeRect(0, 0, 0, 0),
      _clicked: 0,
      click() { this._clicked += 1; },
      dispatchEvent() { return true; },
      addEventListener() {},
      removeEventListener() {},
      getBoundingClientRect() { return this._rect; },
      setAttribute(k, v) {
        attrMap.set(k, String(v));
        if (k === 'id') this.id = String(v);
        if (k === 'class') this.className = String(v);
      },
      getAttribute(k) { return attrMap.has(k) ? attrMap.get(k) : null; },
      hasAttribute(k) { return attrMap.has(k); },
      removeAttribute(k) { attrMap.delete(k); },
      appendChild(c) {
        if (!c) return c;
        if (c.parentNode) c.remove();
        c.parentNode = this;
        c.parentElement = this;
        children.push(c);
        return c;
      },
      replaceChildren(...nodes) {
        for (const c of children) { c.parentNode = null; c.parentElement = null; }
        children.length = 0;
        for (const n of nodes) this.appendChild(n);
      },
      insertBefore(c, ref) {
        if (!ref) return this.appendChild(c);
        if (c.parentNode) c.remove();
        const idx = children.indexOf(ref);
        c.parentNode = this;
        c.parentElement = this;
        if (idx >= 0) children.splice(idx, 0, c);
        else children.push(c);
        return c;
      },
      remove() {
        if (!this.parentNode) return;
        const i = this.parentNode.children.indexOf(this);
        if (i >= 0) this.parentNode.children.splice(i, 1);
        this.parentNode = null;
        this.parentElement = null;
      },
      matches(sel) {
        return matchesCompound(this, sel);
      },
      closest(sel) {
        let cur = this;
        while (cur) {
          if (matchesCompound(cur, sel)) return cur;
          cur = cur.parentNode || null;
        }
        return null;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const parts = String(sel || '').split(',').map((s) => s.trim()).filter(Boolean);
        const walk = (node) => {
          for (const c of node.children) {
            if (parts.some((p) => matchesDescendantSelector(c, p, this))) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
    };
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    return el;
  };

  function matchesSimple(el, part) {
    let rem = part.trim();
    if (!rem) return false;
    // Tag prefix
    const tagM = /^([a-zA-Z][a-zA-Z0-9_-]*)/.exec(rem);
    if (tagM) {
      if (el.tagName !== tagM[1].toUpperCase()) return false;
      rem = rem.slice(tagM[0].length);
    }
    while (rem.length > 0) {
      if (rem.startsWith('#')) {
        const m = /^#([A-Za-z0-9_-]+)/.exec(rem);
        if (!m || el.id !== m[1]) return false;
        rem = rem.slice(m[0].length);
      } else if (rem.startsWith('.')) {
        const m = /^\.([A-Za-z0-9_-]+)/.exec(rem);
        if (!m) return false;
        const classes = String(el.className || '').split(/\s+/);
        if (!classes.includes(m[1])) return false;
        rem = rem.slice(m[0].length);
      } else if (rem.startsWith('[')) {
        const m = /^\[([A-Za-z0-9_-]+)(?:([*^$]?=)"([^"]*)")?\]/.exec(rem);
        if (!m) return false;
        const [, attr, op, val] = m;
        if (!el.hasAttribute(attr)) return false;
        if (op) {
          const actual = String(el.getAttribute(attr) || '');
          const unescapedVal = val.replace(/\\(.)/g, '$1');
          if (op === '=' && actual !== unescapedVal) return false;
          if (op === '*=' && !actual.includes(unescapedVal)) return false;
          if (op === '^=' && !actual.startsWith(unescapedVal)) return false;
          if (op === '$=' && !actual.endsWith(unescapedVal)) return false;
        }
        rem = rem.slice(m[0].length);
      } else {
        return false;
      }
    }
    return true;
  }

  function matchesCompound(el, selectorList) {
    return String(selectorList || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .some((sel) => matchesSimple(el, sel));
  }

  function matchesDescendantSelector(el, selector, rootScope) {
    // Support child combinator `>` and descendant space combinator
    const tokens = selector.replace(/\s*>\s*/g, ' > ').trim().split(/\s+/);
    let idx = tokens.length - 1;
    if (!matchesSimple(el, tokens[idx])) return false;
    idx -= 1;
    let cur = el;
    while (idx >= 0) {
      if (tokens[idx] === '>') {
        idx -= 1;
        cur = cur.parentNode;
        if (!cur || !matchesSimple(cur, tokens[idx])) return false;
        idx -= 1;
      } else {
        let found = false;
        let p = cur.parentNode;
        while (p && p !== rootScope.parentNode) {
          if (matchesSimple(p, tokens[idx])) {
            cur = p;
            found = true;
            break;
          }
          p = p.parentNode;
        }
        if (!found) return false;
        idx -= 1;
      }
    }
    return true;
  }

  const html = mkEl('html', makeRect(0, 0, vw, vh));
  const head = mkEl('head');
  const body = mkEl('body', makeRect(0, 0, vw, vh));
  html.appendChild(head);
  html.appendChild(body);

  const win = {
    innerWidth: vw,
    innerHeight: vh,
    devicePixelRatio: 1,
    location: { href: 'file:///C:/orca/app/out/renderer/index.html' },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    addEventListener() {},
    removeEventListener() {},
  };

  const doc = {
    baseURI: 'file:///C:/orca/app/out/renderer/index.html',
    defaultView: win,
    documentElement: html,
    head,
    body,
    createElement: (tag) => mkEl(tag),
    createElementNS: (_ns, tag) => mkEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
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
    addEventListener() {},
    removeEventListener() {},
  };
  win.document = doc;

  return { doc, win, html, head, body, mkEl };
}

test('Gate 19.1: Dual-version orca-selectors.cjs returns OK on BOTH v1.4.287 AND v1.4.294 DOM fixtures', () => {
  const html287 = `<!doctype html><html><body>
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

  const html294 = `<!doctype html><html><body>
    <div id="root">
      <div class="app-shell-frame" data-shell-card="">
        <div data-app-left-column="">
          <div data-app-rail-auto-hide="hidden"><nav class="bg-worktree-sidebar"></nav></div>
          <aside data-worktree-sidebar-container="" class="bg-worktree-sidebar">
            <div data-worktree-sidebar=""><div data-worktree-id="wt-1"><div data-worktree-card-surface="" data-worktree-card-v2=""></div></div></div>
          </aside>
        </div>
        <main data-workspace-shell-content="">
          <div class="tab-group-canvas">
            <div data-tab-group-strip-id="grp-1" data-worktree-id="wt-1">
              <div data-testid="sortable-tab" data-tab-id="structured-agent-session-s1" data-active="true"></div>
            </div>
            <div data-tab-group-body-id="grp-1" data-worktree-id="wt-1">
              <div data-structured-agent-session-overlay-tab-id="structured-agent-session-s1">
                <div data-native-chat-root="true">
                  <div data-native-chat-dock="true"><div data-native-chat-prompt-editor="true"></div></div>
                </div>
              </div>
            </div>
          </div>
        </main>
        <div data-right-sidebar-open="true">
          <div><div data-right-sidebar-panel-card="" class="bg-sidebar"></div></div>
        </div>
      </div>
      <footer data-orca-status-bar=""></footer>
    </div>
  </body></html>`;

  const r287 = runHtmlStringProbe(html287, { strictAll: true });
  assert.equal(r287.overallStatus, selectorsMod.PROBE_STATUSES.OK);
  assert.equal(r287.counts.brokenCritical, 0);
  assert.equal(r287.results.find((r) => r.id === 'tabBar')?.matchedLayer, 'primary');
  assert.equal(r287.results.find((r) => r.id === 'rightSidebar')?.matchedLayer, 'primary');

  const r294 = runHtmlStringProbe(html294, { strictAll: true });
  assert.equal(r294.overallStatus, selectorsMod.PROBE_STATUSES.OK);
  assert.equal(r294.counts.brokenCritical, 0);
  assert.equal(r294.results.find((r) => r.id === 'tabBar')?.matchedLayer, 'primary', 'v1.4.294 [data-tab-group-strip-id] must match tabBar primary without .bg-tab-bar');
  assert.equal(r294.results.find((r) => r.id === 'rightSidebar')?.matchedLayer, 'primary', 'v1.4.294 [data-right-sidebar-panel-card] must match rightSidebar primary');
});

test('Gate 19.2: orca-glass.css shatters v1.4.294 opaque shell-card, preserves rounded pills & peeking rail, keeps 0 blur & security insulation', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-glass.css'), 'utf8');
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Performance & Security iron laws
  assert.equal(/backdrop-filter\s*:/i.test(clean), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(clean), false, 'ZERO --orca-security-* override allowed');
  assert.ok(clean.includes('.plugin-security-chrome'), 'Security chrome exclusions must remain intact');

  // v1.4.294 shell-card shattering
  assert.ok(clean.includes('.app-shell-frame[data-shell-card]'), 'Must shatter opaque .app-shell-frame[data-shell-card]');
  assert.ok(clean.includes('[data-shell-card] [data-workspace-shell-content]::before'), 'Must shatter opaque [data-workspace-shell-content]::before');
  assert.ok(clean.includes('.tab-group-canvas'), 'Must shatter opaque .tab-group-canvas');
  assert.ok(clean.includes('[data-creation-surface]'), 'Must shatter opaque [data-creation-surface]');
  assert.ok(clean.includes('[data-settings-card]'), 'Must style translucent v1.4.294 [data-settings-card]');
  assert.ok(clean.includes('.terminal-pane-root'), 'Must shatter opaque v1.4.294 .terminal-pane-root');
  assert.ok(
    clean.includes('[data-terminal-tab-id]:not([data-terminal-chat-pane]):not(.terminal-pane-root)'),
    'v1.4.287 terminal rule must exclude v1.4.294 .terminal-pane-root to avoid specificity collision'
  );
  const chatCanvasIdx = clean.indexOf('[data-terminal-tab-id]:not([data-terminal-chat-pane]):not(.terminal-pane-root)');
  const paneRootIdx = clean.indexOf('[data-terminal-tab-id].terminal-pane-root');
  assert.ok(paneRootIdx > chatCanvasIdx && chatCanvasIdx >= 0, '[data-terminal-tab-id].terminal-pane-root transparent rule must come after non-root terminal rule');

  // Rounded pill tabs (v1.4.294) + classic square tabs (v1.4.287) coexistence
  assert.ok(clean.includes('[data-tab-group-strip-id]'), 'Must style v1.4.294 [data-tab-group-strip-id]');
  assert.ok(clean.includes('[data-active-tab-dock]'), 'Must sync v1.4.294 sticky --tab-dock-fill');
  assert.ok(clean.includes('[data-tab-group-strip-id]:not(.bg-tab-bar) [data-testid="sortable-tab"][data-active="true"]'), 'Must style v1.4.294 rounded pill active tab');
  assert.ok(clean.includes('.bg-tab-bar [data-active="true"]'), 'Must preserve v1.4.287 .bg-tab-bar active tab rule');

  // Collapsible auto-hide App Rail legibility protection & descendant :has([data-app-rail-auto-hide])
  assert.equal(clean.includes(':has(> [data-app-rail-auto-hide])'), false, 'Must NOT use overly strict direct-child :has(> [data-app-rail-auto-hide])');
  assert.ok(clean.includes('[data-app-left-column]:has([data-app-rail-auto-hide])'), 'Must use descendant :has([data-app-rail-auto-hide]) for nested AppShellLeftColumn');
  assert.ok(clean.includes('border-right-width: 0 !important'), 'Collapsed auto-hide column must clear border-right-width to 0px');
  assert.ok(clean.includes(':not([data-app-rail-auto-hide] *)'), 'Must exclude auto-hide rail from transparent left-column reset');
  assert.ok(clean.includes('[data-app-rail-auto-hide] > nav'), 'Must give peeking auto-hide rail crisp opaque surface');

  // Media viewer & redesigned agent picker protection
  assert.ok(clean.includes(':not(.bg-media-canvas):not(:has(.bg-media-canvas))'), 'Must preserve dark media viewer canvas in light theme');
  assert.ok(clean.includes(':not([data-radix-popper-content-wrapper] *)'), 'Must prevent double-boxed nested listbox inside pickers');
  assert.ok(clean.includes(':not([data-agent-launch-picker] *)'), 'Must protect redesigned left-rail agent picker listbox');
});

test('Gate 19.3: Bundler-resilient acquireOrcaAppStore works on v1.4.287 Rollup store-*.js, v1.4.294 Rolldown client-*.js (skipping store-patch decoy) & fallback', async () => {
  const validStore = Object.assign(() => ({}), {
    getState: () => ({ agentStatusByPaneKey: {}, unifiedTabsByWorktree: {} }),
    subscribe: () => () => {},
  });

  // Case A: v1.4.287 Rollup (exact store-<hash>.js)
  {
    const { doc, win, head, mkEl } = createDomTree();
    head.appendChild(mkEl('link', null, { rel: 'modulepreload', href: './assets/index-AAA111.js' }));
    head.appendChild(mkEl('link', null, { rel: 'modulepreload', href: './assets/store-XyZ999.js' }));
    const imported = [];
    const got = await bridgeMod.acquireOrcaAppStore({
      document: doc,
      window: win,
      importModule: async (url) => {
        imported.push(url);
        if (url.includes('store-XyZ999.js')) return { s: validStore };
        return {};
      },
    });
    assert.equal(got, validStore);
    assert.equal(imported.length, 1, 'v1.4.287 must hit store-<hash>.js on 1st attempt');
    assert.ok(imported[0].includes('store-XyZ999.js'));
  }

  // Case B: v1.4.294 Rolldown (store-patch-* decoy + real store inside client-*.js)
  {
    const { doc, win, head, mkEl } = createDomTree();
    head.appendChild(mkEl('link', null, { rel: 'modulepreload', href: './assets/rolldown-runtime-Dxh6kD9_.js' }));
    head.appendChild(mkEl('link', null, { rel: 'modulepreload', href: './assets/store-patch-Cuq1T3CR.js' }));
    head.appendChild(mkEl('link', null, { rel: 'modulepreload', href: './assets/client-DYk7gwgh.js' }));
    const imported = [];
    const got = await bridgeMod.acquireOrcaAppStore({
      document: doc,
      window: win,
      importModule: async (url) => {
        imported.push(url);
        if (url.includes('store-patch-Cuq1T3CR.js')) return { A: () => {}, B: () => {} };
        if (url.includes('client-DYk7gwgh.js')) return { D: validStore };
        return {};
      },
    });
    assert.equal(got, validStore, 'v1.4.294 must acquire Zustand store from Rolldown client-*.js despite store-patch decoy');
    assert.ok(imported[0].includes('client-DYk7gwgh.js'), 'Tier 2 client-*.js must be tried BEFORE Tier 3 store-patch-* decoy');
  }

  // Case C: Future bundler arbitrary chunk name fallback
  {
    const { doc, win, head, mkEl } = createDomTree();
    head.appendChild(mkEl('link', null, { rel: 'modulepreload', href: './assets/client-Empty.js' }));
    head.appendChild(mkEl('link', null, { rel: 'modulepreload', href: './assets/workspace-state-Z99.js' }));
    const got = await bridgeMod.acquireOrcaAppStore({
      document: doc,
      window: win,
      importModule: async (url) => (url.includes('workspace-state-Z99.js') ? { useAppStore: validStore } : {}),
    });
    assert.equal(got, validStore, 'Tier 4 fallback scan must still find valid Zustand store');
  }

  // Case D: Strict security guard — reject cross-origin, data:, blob:, javascript:, UNC file://, path traversal & malformed URLs
  {
    const { doc, win, head, mkEl } = createDomTree();
    const untrusted = [
      'https://evil.example/assets/store-pwn.js',
      'http://attacker.local/assets/client-bad.js',
      'data:text/javascript,export const x=1',
      'blob:file:///1234-5678',
      'javascript:alert(1)',
      'file://remote-share/assets/store-unc.js',
      '../../outside/store-escape.js',
      './assets/%2e%2e/%2e%2e/store-encoded.js',
      'http://[::1',
    ];
    for (const bad of untrusted) {
      assert.equal(bridgeMod.resolveModuleHref(bad, doc, win), null, `Must reject untrusted URL: ${bad}`);
      head.appendChild(mkEl('link', null, { rel: 'modulepreload', href: bad }));
    }
    // Add legitimate local Rolldown client chunk AFTER all untrusted entries
    head.appendChild(mkEl('link', null, { rel: 'modulepreload', href: './assets/client-REAL99.js' }));

    // Add 420 local performance entries to verify Tier 4 & total candidate cap
    const perfEntries = [];
    for (let i = 0; i < 420; i += 1) {
      perfEntries.push({ name: `file:///C:/orca/app/out/renderer/assets/chunk-${String(i).padStart(3, '0')}.js` });
    }
    perfEntries.push({ name: 'https://evil.example/assets/store-perf-pwn.js' });
    win.performance = { getEntriesByType: () => perfEntries };

    const candidates = bridgeMod.findStoreCandidateUrlsInDocument(doc, win);
    assert.ok(candidates.length >= 1 && candidates.length <= 24, `Candidates must be tightly bounded <=24, got ${candidates.length}`);
    assert.ok(candidates[0].endsWith('/assets/client-REAL99.js'), `Trusted client chunk must rank first, got ${candidates[0]}`);
    for (const c of candidates) {
      assert.ok(c.startsWith('file:///C:/orca/app/out/renderer/'), `Every candidate must stay inside local renderer root: ${c}`);
    }

    // acquireOrcaAppStore must NEVER attempt untrusted URL even when passed via storeUrl
    const attempted = [];
    const blockedDirect = await bridgeMod.acquireOrcaAppStore({
      document: doc,
      window: win,
      storeUrl: 'https://evil.example/assets/store-pwn.js',
      importModule: async (url) => { attempted.push(url); return { useAppStore: validStore }; },
    });
    assert.equal(blockedDirect, null, 'Explicit cross-origin storeUrl must be rejected before import()');
    assert.equal(attempted.length, 0);

    // Exhaustive failed scan with 420 perf entries must still stay <= 24 import attempts
    const failedAttempts = [];
    const noneFound = await bridgeMod.acquireOrcaAppStore({
      document: doc,
      window: win,
      importModule: async (url) => { failedAttempts.push(url); return {}; },
    });
    assert.equal(noneFound, null);
    assert.ok(failedAttempts.length <= 24, `Import attempts must stay strictly bounded <=24, got ${failedAttempts.length}`);

    // Same-origin HTTP dev server allowed, cross-origin rejected
    const httpEnv = createDomTree();
    httpEnv.doc.baseURI = 'http://127.0.0.1:5173/index.html';
    httpEnv.win.location = { href: 'http://127.0.0.1:5173/index.html' };
    assert.equal(
      bridgeMod.resolveModuleHref('./assets/client-dev.js', httpEnv.doc, httpEnv.win),
      'http://127.0.0.1:5173/assets/client-dev.js'
    );
    assert.equal(bridgeMod.resolveModuleHref('http://evil.example/assets/store-x.js', httpEnv.doc, httpEnv.win), null);
    assert.equal(bridgeMod.resolveModuleHref('https://127.0.0.1:5173/assets/store-x.js', httpEnv.doc, httpEnv.win), null);
  }
});

test('Gate 19.4: Bridge multi-span v1.4.294 composer model label, minimal v2 cards, multi-repo folder IDs & workspace data-worktree-id isolation', async () => {
  // 1) Multi-span v1.4.294 composer model label vs v1.4.287 plain label
  const { doc, body, mkEl } = createDomTree();
  const overlay294 = mkEl('div', makeRect(320, 36, 1000, 900), { 'data-structured-agent-session-overlay-tab-id': 'tab-294' });
  const ctrl294 = mkEl('button', makeRect(900, 880, 180, 28), { 'data-composer-control': 'model' });
  const lbl294 = mkEl('span', makeRect(910, 884, 160, 20), { 'data-composer-label': '' });
  const modelSpan = mkEl('span', null, {}, 'truncate text-chat-foreground');
  modelSpan.textContent = 'GPT-5.4';
  const agentSpan = mkEl('span');
  agentSpan.textContent = '· Codex';
  const effortSpan = mkEl('span');
  effortSpan.textContent = '· High';
  lbl294.appendChild(modelSpan);
  lbl294.appendChild(agentSpan);
  lbl294.appendChild(effortSpan);
  lbl294.textContent = 'GPT-5.4 · Codex · High';
  ctrl294.appendChild(lbl294);
  overlay294.appendChild(ctrl294);
  body.appendChild(overlay294);
  assert.equal(bridgeMod.readDomComposerModelLabel(doc, 'tab-294'), 'GPT-5.4', 'Must extract clean model from v1.4.294 multi-span label');

  const overlayFlat = mkEl('div', makeRect(320, 36, 1000, 900), { 'data-structured-agent-session-overlay-tab-id': 'tab-flat' });
  const ctrlFlat = mkEl('button', null, { 'data-composer-control': 'model' });
  const lblFlat = mkEl('span', null, { 'data-composer-label': '' });
  lblFlat.textContent = 'DeepSeek R1 · dsh · Fast';
  ctrlFlat.appendChild(lblFlat);
  overlayFlat.appendChild(ctrlFlat);
  body.appendChild(overlayFlat);
  assert.equal(bridgeMod.readDomComposerModelLabel(doc, 'tab-flat'), 'DeepSeek R1', 'Must strip " · agent · effort" when flattened');

  // 2) v1.4.294 workspace data-worktree-id isolation when worktree sidebar is collapsed (40px docked rail)
  const envCollapsed = createDomTree(1600, 1000);
  const leftCol40 = envCollapsed.mkEl('div', makeRect(0, 0, 40, 976), { 'data-app-left-column': '' });
  const ws = envCollapsed.mkEl('main', makeRect(40, 0, 1560, 976), { 'data-workspace-shell-content': '' });
  const strip = envCollapsed.mkEl('div', makeRect(40, 0, 1560, 36), { 'data-tab-group-strip-id': 'g1', 'data-worktree-id': 'wt-1' });
  const tabEl = envCollapsed.mkEl('div', makeRect(50, 4, 140, 26), { 'data-testid': 'sortable-tab', 'data-tab-id': 'structured-agent-session-s1', 'data-active': 'true' });
  strip.appendChild(tabEl);
  const tabBody = envCollapsed.mkEl('div', makeRect(40, 36, 1560, 940), { 'data-tab-group-body-id': 'g1', 'data-worktree-id': 'wt-1' });
  ws.appendChild(strip);
  ws.appendChild(tabBody);
  envCollapsed.body.appendChild(leftCol40);
  envCollapsed.body.appendChild(ws);

  const anchorsCollapsed = bridgeMod.resolveHighlightAnchorsForConversation(
    { worktreeId: 'wt-1', tabId: 'structured-agent-session-s1', sessionId: 's1', surfaceKind: 'structured' },
    envCollapsed.doc,
    envCollapsed.win
  );
  assert.equal(anchorsCollapsed.sidebar, null, 'Collapsed sidebar must NEVER mistake v1.4.294 tab-strip/body [data-worktree-id] for a sidebar card');
  assert.ok(anchorsCollapsed.tab && anchorsCollapsed.tab.width === 140, 'Rounded pill tab anchor must still resolve cleanly');

  // 3) Minimal v2 cards + multi-repo folder ID prefix matching (resolveHighlightAnchors + jumpToConversationViaDom)
  const envMulti = createDomTree(1600, 1000);
  const leftColOpen = envMulti.mkEl('div', makeRect(0, 0, 320, 976), { 'data-app-left-column': '' });
  const wtSidebar = envMulti.mkEl('div', makeRect(40, 80, 280, 896), { 'data-worktree-sidebar': '' });
  const folderRow = envMulti.mkEl('div', makeRect(44, 200, 268, 42), { 'data-worktree-id': 'multi-ws-1' });
  const v2Surface = envMulti.mkEl('div', makeRect(44, 200, 268, 42), { 'data-worktree-card-surface': '', 'data-worktree-card-v2': '' });
  folderRow.appendChild(v2Surface);
  wtSidebar.appendChild(folderRow);
  leftColOpen.appendChild(wtSidebar);
  envMulti.body.appendChild(leftColOpen);

  const anchorsMulti = bridgeMod.resolveHighlightAnchorsForConversation(
    { worktreeId: 'folder:multi-ws-1', tabId: 't-m1', sessionId: 'sm1', surfaceKind: 'structured' },
    envMulti.doc,
    envMulti.win
  );
  assert.ok(anchorsMulti.sidebar && anchorsMulti.sidebar.top === 200, `Multi-repo folder: prefix must resolve minimal v2 sidebar card, got ${JSON.stringify(anchorsMulti.sidebar)}`);

  const jumped = await bridgeMod.jumpToConversationViaDom(
    { worktreeId: 'folder:multi-ws-1', tabId: 't-m1', surfaceKind: 'structured' },
    { document: envMulti.doc, window: envMulti.win }
  );
  assert.equal(jumped, true, 'jumpToConversationViaDom must click minimal v2 multi-repo card with folder: prefix');
  assert.equal(v2Surface._clicked, 1);

  // 4) Strict 3-way cross-module species parity (bridge === terrain === behavior-director) + model-insignia family parity
  for (const [agent, expected] of [
    ['gemini', 'cat'],
    ['gemini-cli', 'cat'],
    ['deepseek', 'whale'],
    ['reasonix', 'whale'],
    ['dsh', 'whale'],
    ['codex', 'dragon'],
    ['antigravity', 'cat'],
    ['agy', 'cat'],
    ['claude', 'clawd'],
    ['openclaude', 'clawd'],
    ['pi', 'pi'],
    ['omp', 'pi'],
  ]) {
    assert.equal(bridgeMod.resolveAgentSpecies(agent), expected, `bridge.resolveAgentSpecies("${agent}")`);
    assert.equal(terrainMod.resolveAgentSpecies(agent), expected, `terrain.resolveAgentSpecies("${agent}")`);
    assert.equal(directorMod.resolveSpecies(agent), expected, `director.resolveSpecies("${agent}")`);
  }
  assert.equal(insigniaMod.resolveModelFamily('', 'reasonix')?.id, 'deepseek', 'insignia must map reasonix -> deepseek');
  assert.equal(insigniaMod.resolveModelFamily('', 'dsh')?.id, 'deepseek', 'insignia must map dsh -> deepseek');
  assert.equal(insigniaMod.resolveModelFamily('', 'gemini-cli')?.id, 'gemini', 'insignia must map gemini-cli -> gemini');
});

test('Gate 19.5: Terrain physics handles 40px docked App Rail, auto-hide collapsed/peeking rail without wall teleport, rounded tabs & smooth pet reconciliation', () => {
  function buildShellEnv(mode) {
    // mode: 'expanded' | 'docked40' | 'autohide-hidden' | 'autohide-peeking'
    const env = createDomTree(1600, 1000);
    const { body, mkEl } = env;
    const frame = mkEl('div', makeRect(0, 0, 1600, 976), { 'data-shell-card': '' }, 'app-shell-frame');

    const leftW = mode === 'expanded' ? 320 : mode === 'docked40' ? 40 : 0;
    const leftCol = mkEl('div', makeRect(0, 0, leftW, 976), { 'data-app-left-column': '' });
    // Mirror real v1.4.294 AppShellLeftColumn.tsx nesting: left-column -> app-rail wrapper -> AppRailFrame [data-app-rail-auto-hide] -> nav
    const railSlot = mkEl('div', makeRect(0, 0, mode === 'expanded' || mode === 'docked40' ? 40 : 0, 976), {}, 'flex min-h-0 shrink-0 flex-col');
    const railHeaderSpacer = mkEl('div', makeRect(0, 0, mode === 'expanded' || mode === 'docked40' ? 40 : 0, 36));
    railSlot.appendChild(railHeaderSpacer);
    if (mode === 'autohide-hidden' || mode === 'autohide-peeking') {
      const autoHide = mkEl('div', makeRect(0, 36, 0, 940), {
        'data-app-rail-auto-hide': mode === 'autohide-peeking' ? 'peeking' : 'hidden',
      });
      const floatNav = mkEl('nav', makeRect(6, 42, 48, 920), {}, 'bg-worktree-sidebar');
      autoHide.appendChild(floatNav);
      railSlot.appendChild(autoHide);
    } else {
      const railFrame = mkEl('div', makeRect(0, 36, 40, 940));
      const dockedNav = mkEl('nav', makeRect(0, 36, 40, 940), {}, 'bg-worktree-sidebar');
      railFrame.appendChild(dockedNav);
      railSlot.appendChild(railFrame);
    }
    leftCol.appendChild(railSlot);
    const listWrap = mkEl(
      'div',
      makeRect(40, 36, mode === 'expanded' ? 280 : 0, 940),
      { 'data-left-column-list': '' },
      mode === 'expanded' ? 'flex min-h-0 shrink-0' : 'flex min-h-0 shrink-0 w-0'
    );
    if (mode === 'expanded') {
      const wtCont = mkEl('div', makeRect(40, 36, 280, 940), { 'data-worktree-sidebar-container': '' }, 'bg-worktree-sidebar');
      listWrap.appendChild(wtCont);
    }
    leftCol.appendChild(listWrap);
    frame.appendChild(leftCol);

    const wsX = leftW;
    const wsW = 1600 - wsX - 300;
    const ws = mkEl('main', makeRect(wsX, 0, wsW, 976), { 'data-workspace-shell-content': '' });
    const strip = mkEl('div', makeRect(wsX, 0, wsW, 36), { 'data-tab-group-strip-id': 'grp-1', 'data-worktree-id': 'wt-1' });
    const pill1 = mkEl('div', makeRect(wsX + 8, 5, 110, 26), { 'data-testid': 'sortable-tab', 'data-tab-id': 'tab-1', 'data-active': 'true' });
    pill1.textContent = 'Claude Chat';
    strip.appendChild(pill1);
    ws.appendChild(strip);
    frame.appendChild(ws);

    const rightOpen = mkEl('div', makeRect(1300, 0, 300, 976), { 'data-right-sidebar-open': 'true' });
    const rightCard = mkEl('div', makeRect(1300, 36, 300, 940), { 'data-right-sidebar-panel-card': '' }, 'bg-sidebar');
    rightOpen.appendChild(rightCard);
    frame.appendChild(rightOpen);

    const statusBar = mkEl('footer', makeRect(0, 976, 1600, 24), { 'data-orca-status-bar': '' });
    body.appendChild(frame);
    body.appendChild(statusBar);
    return env;
  }

  // 1) Expanded sidebar (320px)
  const tExp = terrainMod.extractOrcaTerrain(buildShellEnv('expanded').doc, { width: 1600, height: 1000 });
  assert.equal(tExp.leftSidebarRect?.right, 320);
  assert.equal(tExp.rightSidebarRect?.left, 1300);
  assert.ok(tExp.walls.some((w) => w.id === 'wall:left-sidebar' && w.x1 === 320));
  assert.ok(tExp.walls.some((w) => w.id === 'wall:right-sidebar' && w.x1 === 1300));
  assert.equal(tExp.tabPortals.length, 1, 'Tab strip container [data-worktree-id] must not be double-counted as a tab item');
  assert.equal(tExp.tabPortals[0].projectKey, 'tab-1');

  // 2) Docked 40px App Rail (sidebar closed)
  const tDocked40 = terrainMod.extractOrcaTerrain(buildShellEnv('docked40').doc, { width: 1600, height: 1000 });
  assert.equal(tDocked40.leftSidebarRect?.right, 40, 'Docked 40px App Rail must produce wall:left-sidebar at x=40');
  assert.ok(tDocked40.walls.some((w) => w.id === 'wall:left-sidebar' && w.x1 === 40));
  const dockedStatusFloor = tDocked40.floors.find((f) => f.role === 'statusBar');
  assert.ok(dockedStatusFloor && dockedStatusFloor.x1 >= 42, 'Status bar floor must stay right of 40px docked App Rail');

  // 3) Auto-hidden collapsed App Rail
  const tHidden = terrainMod.extractOrcaTerrain(buildShellEnv('autohide-hidden').doc, { width: 1600, height: 1000 });
  assert.equal(tHidden.leftSidebarRect, null, 'Auto-hidden collapsed rail must have leftSidebarRect=null');
  assert.equal(tHidden.walls.some((w) => w.id === 'wall:left-sidebar'), false, 'Hidden floating nav must NOT hijack wall:left-sidebar');

  // 4) Auto-hidden PEEKING App Rail (hovering left edge)
  const tPeeking = terrainMod.extractOrcaTerrain(buildShellEnv('autohide-peeking').doc, { width: 1600, height: 1000 });
  assert.equal(tPeeking.leftSidebarRect, null, 'Peeking floating rail MUST NOT cause wall:left-sidebar jump/teleport');
  assert.equal(tPeeking.walls.some((w) => w.id === 'wall:left-sidebar'), false);
  assert.ok(
    tPeeking.exclusions.some((e) => e.kind === 'modal' && e.rect.x === 6 && e.rect.width === 48),
    'Peeking floating rail nav must register as polite modal exclusion'
  );

  // 5) Live transition reconciliation: pet on docked 40px rail wall smoothly drops (no floating / clipping / teleporting)
  const petOnWall = {
    id: 'p-clawd',
    species: 'clawd',
    stage: 'post_review_roaming',
    x: 40,
    y: 500,
    vx: 0,
    vy: 0,
    surfaceId: 'wall:left-sidebar',
    surfaceKind: 'wall',
    surfaceOrientation: 'wall-left',
    inDrop: false,
    inJumpArc: false,
  };
  const rec = terrainMod.reconcilePetsWithTerrain([petOnWall], tDocked40, tHidden);
  assert.equal(rec.dropsInitiated, 1, 'Collapsing docked 40px rail must initiate smooth gravity drop for wall-clinging pet');
  assert.equal(petOnWall.inDrop, true);
  assert.equal(petOnWall.x, 40, 'Pet must drop smoothly from its exact X without teleporting');
  assert.equal(petOnWall.y, 500, 'Pet must start drop from its exact Y without snapping');
});

test('Gate 19.6: Settings UI mounts cleanly on v1.4.294 [data-settings-card], unmounts on new Settings tabs, toggles Visual Standby & preserves 5/5 frozen vendor SHA-256', () => {
  const { doc, win, body, mkEl } = createDomTree(1600, 1000);
  const shell = mkEl('div', makeRect(0, 0, 1600, 976), { 'data-shell-card': '' }, 'app-shell-frame');
  const settingsShell = mkEl('div', makeRect(0, 0, 1600, 976), {}, 'settings-view-shell');
  const sidebar = mkEl('aside', makeRect(0, 0, 280, 976), { 'data-settings-sidebar': '' });
  const navBtn = mkEl('button', makeRect(12, 300, 240, 32), { 'aria-current': 'page', 'data-current': 'true' });
  navBtn.textContent = '外观';
  sidebar.appendChild(navBtn);
  const card = mkEl('div', makeRect(280, 0, 1320, 976), { 'data-settings-card': '' });
  const appSection = mkEl('section', makeRect(500, 100, 720, 800), { id: 'appearance', 'data-settings-section': 'appearance' });
  const headerWrap = mkEl('div', makeRect(500, 100, 720, 60));
  const h2 = mkEl('h2', makeRect(500, 100, 200, 32));
  h2.textContent = '外观';
  headerWrap.appendChild(h2);
  const nativeGroup = mkEl('div', makeRect(500, 180, 720, 300));
  const nativeHeading = mkEl('h3', makeRect(500, 180, 120, 24), { 'data-settings-group-heading': '' });
  nativeHeading.textContent = '界面';
  nativeGroup.appendChild(nativeHeading);
  appSection.appendChild(headerWrap);
  appSection.appendChild(nativeGroup);
  card.appendChild(appSection);
  settingsShell.appendChild(sidebar);
  settingsShell.appendChild(card);
  shell.appendChild(settingsShell);
  const statusBar = mkEl('footer', makeRect(0, 976, 1600, 24), { 'data-orca-status-bar': '' });
  body.appendChild(shell);
  body.appendChild(statusBar);

  const patches = [];
  const ui = settingsUiMod.mountOrcaSettingsUi({
    document: doc,
    window: win,
    config: { enabled: true, theme: 'auto' },
    onConfigChange: (p) => patches.push(p),
  });

  try {
    assert.ok(doc.getElementById('orca-prism-appearance-card'), 'Appearance card must mount inside v1.4.294 [data-settings-card]');
    assert.ok(doc.getElementById('orca-prism-statusbar-trigger'), 'Status bar trigger must mount inside [data-orca-status-bar]');

    // Switching to newly added v1.4.294 Settings tabs must unmount Appearance card cleanly
    for (const newTabLabel of ['产物 测试版', 'Git 和源代码控制', 'AI 提供商账户 可选', '实验性', '浏览器']) {
      navBtn.textContent = newTabLabel;
      ui.rescan();
      assert.equal(doc.getElementById('orca-prism-appearance-card'), null, `Card must unmount on v1.4.294 tab "${newTabLabel}"`);
    }

    // Switching back to Appearance remounts cleanly
    navBtn.textContent = '外观';
    ui.rescan();
    assert.ok(doc.getElementById('orca-prism-appearance-card'), 'Card must remount on Appearance');

    // Bundle parity check
    const bundle = bundleMod.buildCompanionBundle({ enabled: true }, { rootDir: ROOT, useCache: false });
    assert.ok(bundle.source.includes('[data-shell-card]'), 'Bundle must include v1.4.294 shell-card CSS');
    assert.ok(bundle.source.includes('findStoreCandidateUrlsInDocument'), 'Bundle must include Rolldown store discovery');
    assert.ok(bundle.source.includes('data-app-rail-auto-hide'), 'Bundle must include auto-hide App Rail handling');
  } finally {
    ui.dispose();
  }
  assert.equal(doc.getElementById('orca-prism-appearance-card'), null, '0-leak dispose must remove appearance card');
  assert.equal(doc.getElementById('orca-prism-statusbar-trigger'), null, '0-leak dispose must remove statusbar trigger');

  // 5/5 Frozen vendor SHA-256 verification
  const frozen = [
    ['vendor/ripple-core.js', '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2'],
    ['src/runtime/ripple-worker.js', '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39'],
    ['vendor/dual-mascot-rig.js', 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C'],
    ['vendor/pi-hummingbird-rig.js', 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8'],
    ['vendor/faithful-32px-originals.js', 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB'],
  ];
  for (const [rel, expectedSha] of frozen) {
    assert.equal(sha256File(path.join(ROOT, rel)), expectedSha, `Frozen SHA-256 mismatch for ${rel}`);
  }
});

test('Gate 19.7: Ecosystem stage subtree attributeFilter observer detects live Docked -> Auto-Hide -> Peeking -> Hidden transitions on nested grandchild AppRailFrame & disconnects cleanly', () => {
  const env = createDomTree(1600, 1000);
  const { doc, win, body, mkEl } = env;

  // Real-semantics MutationObserver tracker supporting subtree + attributeFilter
  const registeredMos = [];
  class TrackingMutationObserver {
    constructor(cb) {
      this._cb = cb;
      this._obs = [];
      this.disconnected = false;
      registeredMos.push(this);
    }
    observe(target, opts = {}) {
      this.disconnected = false;
      this._obs.push({ target, opts });
    }
    disconnect() {
      this.disconnected = true;
      this._obs = [];
    }
    _notify(rec) {
      if (this.disconnected) return;
      for (const { target, opts } of this._obs) {
        if (rec.type === 'attributes' && opts.attributes) {
          if (Array.isArray(opts.attributeFilter) && !opts.attributeFilter.includes(rec.attributeName)) continue;
          let isMatch = rec.target === target;
          if (!isMatch && opts.subtree) {
            let cur = rec.target?.parentNode;
            while (cur) {
              if (cur === target) { isMatch = true; break; }
              cur = cur.parentNode;
            }
          }
          if (isMatch) { this._cb([rec], this); return; }
        }
      }
    }
  }
  const emitAttrMutation = (target, attributeName) => {
    for (const mo of registeredMos) mo._notify({ type: 'attributes', target, attributeName });
  };

  // Virtual timers so fast 16ms terrain rebuilds are deterministic and synchronous
  const pendingTimers = new Map();
  let timerSeq = 1;
  win.setTimeout = (fn) => { const id = timerSeq++; pendingTimers.set(id, fn); return id; };
  win.clearTimeout = (id) => { pendingTimers.delete(id); };
  win.requestAnimationFrame = () => 1;
  win.cancelAnimationFrame = () => {};
  win.MutationObserver = TrackingMutationObserver;
  win.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  win.performance = { now: () => 1000 };
  const flushTimers = () => {
    const batch = [...pendingTimers.entries()];
    pendingTimers.clear();
    for (const [, fn] of batch) fn();
  };

  // Provide minimal 2D canvas context so mountOrcaEcosystemStage boots completely
  const origCreateEl = doc.createElement;
  doc.createElement = (tag) => {
    const el = origCreateEl(tag);
    if (String(tag).toLowerCase() === 'canvas') {
      el.width = 1600;
      el.height = 1000;
      el.getContext = () => ({
        clearRect() {}, fillRect() {}, strokeRect() {}, drawImage() {},
        save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
        beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, closePath() {},
        stroke() {}, fill() {}, setLineDash() {}, setTransform() {},
        measureText: (t) => ({ width: String(t || '').length * 7 }), fillText() {},
      });
    }
    return el;
  };

  // Build real nested Docked v1.4.294 AppShellLeftColumn DOM (NO data-app-rail-auto-hide initially!)
  const rootDiv = mkEl('div', makeRect(0, 0, 1600, 1000), { id: 'root' });
  const frame = mkEl('div', makeRect(0, 0, 1600, 976), { 'data-shell-card': '' }, 'app-shell-frame');
  const leftCol = mkEl('div', makeRect(0, 0, 40, 976), { 'data-app-left-column': '' });
  const railSlot = mkEl('div', makeRect(0, 0, 40, 976));
  const railFrame = mkEl('div', makeRect(0, 36, 40, 940)); // Grandchild of leftCol!
  const nav = mkEl('nav', makeRect(0, 36, 40, 940), {}, 'bg-worktree-sidebar');
  railFrame.appendChild(nav);
  railSlot.appendChild(railFrame);
  leftCol.appendChild(railSlot);
  const ws = mkEl('main', makeRect(40, 0, 1560, 976), { 'data-workspace-shell-content': '' });
  const statusBar = mkEl('footer', makeRect(0, 976, 1600, 24), { 'data-orca-status-bar': '' });
  frame.appendChild(leftCol);
  frame.appendChild(ws);
  rootDiv.appendChild(frame);
  rootDiv.appendChild(statusBar);
  body.appendChild(rootDiv);

  const stage = stageMod.mountOrcaEcosystemStage({
    document: doc,
    window: win,
    dockMode: 'ecosystem',
    disableLiveBridge: true,
    terrainPhysics: terrainMod,
    lifecycleMod,
    behaviorDirector: directorMod,
    insignia: insigniaMod,
  });

  try {
    const rb0 = stage.getMetrics().terrainRebuilds;
    assert.ok(rb0 >= 1, 'Initial terrain build must complete on mount');
    assert.ok(
      stage.getTerrain().walls.some((w) => w.id === 'wall:left-sidebar' && w.x1 === 40),
      'Initial Docked 40px rail must have wall:left-sidebar at x=40'
    );
    assert.ok(
      registeredMos.some((mo) => !mo.disconnected && mo._obs.some((o) => o.opts.subtree === true && o.opts.attributeFilter?.includes('data-app-rail-auto-hide'))),
      'Subtree attributeFilter observer for data-app-rail-auto-hide must attach immediately in Docked mode'
    );

    // Transition 1: Docked -> Auto-Hide Hidden (in-place attribute add on grandchild, 0 childList change on leftCol!)
    leftCol._rect = makeRect(0, 0, 0, 976);
    railFrame._rect = makeRect(0, 36, 0, 940);
    nav._rect = makeRect(-58, 42, 48, 920);
    railFrame.setAttribute('data-app-rail-auto-hide', 'hidden');
    emitAttrMutation(railFrame, 'data-app-rail-auto-hide');
    flushTimers();
    const rb1 = stage.getMetrics().terrainRebuilds;
    assert.ok(rb1 > rb0, `Docked -> Auto-Hide Hidden must trigger terrain rebuild (${rb0} -> ${rb1})`);
    assert.equal(
      stage.getTerrain().walls.some((w) => w.id === 'wall:left-sidebar'),
      false,
      'Auto-hidden rail must clear wall:left-sidebar'
    );

    assert.equal(stage.getTerrain().leftSidebarCollapsed, true, 'Auto-hidden rail must set leftSidebarCollapsed=true');
    assert.equal(stage.getTerrain().exclusionCount, 0, 'Hidden rail must have 0 modal exclusions');

    // Transition 2: Hidden -> Peeking
    nav._rect = makeRect(6, 42, 48, 920);
    railFrame.setAttribute('data-app-rail-auto-hide', 'peeking');
    emitAttrMutation(railFrame, 'data-app-rail-auto-hide');
    flushTimers();
    const rb2 = stage.getMetrics().terrainRebuilds;
    assert.ok(rb2 > rb1, `Hidden -> Peeking must trigger terrain rebuild (${rb1} -> ${rb2})`);
    assert.equal(
      stage.getTerrain().walls.some((w) => w.id === 'wall:left-sidebar'),
      false,
      'Peeking rail must NOT teleport wall:left-sidebar'
    );
    assert.ok(stage.getTerrain().exclusionCount >= 1, 'Peeking rail must register modal exclusion on stage terrain');

    // Transition 3: Peeking -> Hidden
    nav._rect = makeRect(-58, 42, 48, 920);
    railFrame.setAttribute('data-app-rail-auto-hide', 'hidden');
    emitAttrMutation(railFrame, 'data-app-rail-auto-hide');
    flushTimers();
    const rb3 = stage.getMetrics().terrainRebuilds;
    assert.ok(rb3 > rb2, `Peeking -> Hidden must trigger terrain rebuild (${rb2} -> ${rb3})`);
    assert.equal(stage.getTerrain().exclusionCount, 0, 'Returning to hidden must clear peeking modal exclusion');
  } finally {
    stage.dispose();
  }

  // Zero leaked observers after dispose()
  const activeAfterDispose = registeredMos.filter((mo) => !mo.disconnected).length;
  assert.equal(activeAfterDispose, 0, 'dispose() must cleanly disconnect all MutationObservers');
  const rbBeforeAfterDispose = stage.getMetrics().terrainRebuilds;
  railFrame.setAttribute('data-app-rail-auto-hide', 'peeking');
  emitAttrMutation(railFrame, 'data-app-rail-auto-hide');
  flushTimers();
  assert.equal(stage.getMetrics().terrainRebuilds, rbBeforeAfterDispose, 'No rebuilds allowed after dispose()');
});
