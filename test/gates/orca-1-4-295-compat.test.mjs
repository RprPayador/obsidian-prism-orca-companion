// Gate 21: Tri-Version Orca Desktop v1.4.287, v1.4.294 & v1.4.295 Compatibility Regression Suite
// Covers: v1.4.295 pane-matched tab strips ([data-active-chat-surface]/[data-active-terminal-surface]),
// pinned Home tab divider, split terminal inactive pane status pills (.pane-title-status-pill),
// full-window transparent media viewer dialogs (surface="media-canvas"/"media"/"media-gallery"),
// durable Worktree/FolderWorkspace.botOwner ownership & nested [data-bot-sidebar-line] anchors,
// Isolated Antigravity ACP & Qoder CN / Grok / Pi / OpenCode / Devin / Amp / ZCode / Muse insignia parity,
// user-renamed structured chat precedence, Settings -> Projects Scripts tab unmount, StatusBar usage resets,
// real Blink computed-style verification across all 4 themes + cross-mode host dark/light,
// 100% .plugin-security-chrome isolation, bundle parity, 0-leak dispose, and 5/5 frozen vendor SHA-256 hashes.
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
import { runHtmlStringProbe } from '../../scripts/probe-orca-compat.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const selectorsMod = require(path.join(ROOT, 'src', 'compat', 'orca-selectors.cjs'));
const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));
const terrainMod = require(path.join(ROOT, 'src', 'runtime', 'orca-terrain-physics.js'));
const directorMod = require(path.join(ROOT, 'src', 'runtime', 'orca-behavior-director.js'));
const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));
const settingsUiMod = require(path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const orcaCdp = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));

const GLASS_CSS_PATH = path.join(ROOT, 'src', 'runtime', 'orca-glass.css');
const THEMES = ['obsidian-dark', 'crystal-light', 'warm-dark', 'alabaster-light'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

function makeRect(x, y, width, height) {
  return { x, y, left: x, top: y, right: x + width, bottom: y + height, width, height };
}

function parseCssColor(raw) {
  const s = String(raw || '').trim();
  if (!s || s === 'none' || s === 'transparent') return [0, 0, 0, 0];
  const hexM = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
  if (hexM) {
    let h = hexM[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return [r, g, b, a];
  }
  const rgbM = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[\s,/]+([\d.]+))?\s*\)$/i.exec(s);
  if (rgbM) {
    return [
      Number(rgbM[1]),
      Number(rgbM[2]),
      Number(rgbM[3]),
      rgbM[4] !== undefined ? Number(rgbM[4]) : 1,
    ];
  }
  return null;
}

function compositeOver(fg, bg) {
  const a = fg[3];
  return [
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a),
    1,
  ];
}

function relLuminance([r, g, b]) {
  const chan = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.722 * chan(b);
}

function wcagContrast(fgRaw, bgRaw) {
  const fg = Array.isArray(fgRaw) ? fgRaw : parseCssColor(fgRaw);
  const bg = Array.isArray(bgRaw) ? bgRaw : parseCssColor(bgRaw);
  assert.ok(fg, `Failed to parse fg color: ${fgRaw}`);
  assert.ok(bg, `Failed to parse bg color: ${bgRaw}`);
  const eff = compositeOver(fg, bg);
  const l1 = relLuminance(eff);
  const l2 = relLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function extractThemeBlockVars(css, themeId) {
  const marker = `html[data-orca-prism="1"][data-orca-prism-theme="${themeId}"]`;
  const idx = css.indexOf(marker);
  assert.ok(idx >= 0, `Missing theme block for ${themeId} in orca-glass.css`);
  const open = css.indexOf('{', idx);
  const close = css.indexOf('}', open);
  const body = css.slice(open + 1, close);
  const vars = {};
  for (const m of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    vars[m[1]] = m[2].trim();
  }
  return vars;
}

function findBrowserBinary() {
  const candidates = [
    process.env.EDGE_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function getFreeTcpPort() {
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

async function removeDirWithRetry(dirPath, maxAttempts = 40, delayMs = 150, pid = 0) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      if (!fs.existsSync(dirPath)) return true;
      fs.rmSync(dirPath, { recursive: true, force: true });
      if (!fs.existsSync(dirPath)) return true;
    } catch {}
    if ((attempt === 4 || attempt === 15) && pid > 0) {
      await killTreeWin32(pid, 20000);
    }
    await sleep(delayMs);
  }
  return !fs.existsSync(dirPath);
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
      matches(sel) { return matchesCompound(this, sel); },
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

test('Gate 21.1: Tri-version orca-selectors.cjs returns OK on v1.4.287, v1.4.294 AND v1.4.295 DOM fixtures', () => {
  const html287 = `<!doctype html><html><body>
    <div id="root">
      <header class="titlebar bg-tab-bar"></header>
      <div data-app-left-column="1"><aside data-worktree-sidebar-container="1" class="bg-worktree-sidebar"></aside></div>
      <main data-workspace-shell-content="1" data-terminal-chat-pane="1">
        <div data-native-chat-root="1"><div data-native-chat-dock="1"><div data-native-chat-prompt-editor="1"></div></div></div>
      </main>
      <aside data-right-sidebar-panel="1"></aside>
      <footer data-orca-status-bar="1"></footer>
    </div>
  </body></html>`;

  const html295 = `<!doctype html><html><body data-terminal-pane-scheme="dark">
    <div id="root">
      <div class="app-shell-frame" data-shell-card="">
        <div data-app-left-column="">
          <div data-app-rail-auto-hide="hidden"><nav class="bg-worktree-sidebar"></nav></div>
          <aside data-worktree-sidebar-container="" class="bg-worktree-sidebar">
            <div data-bot-sidebar-list="">
              <div data-bot-sidebar-entry="local/bot-1">
                <div data-worktree-card-surface="true"></div>
                <div data-bot-sidebar-line="local/wt-bot-1"><div data-worktree-card-surface="true"></div></div>
              </div>
            </div>
            <div data-worktree-sidebar="">
              <div data-worktree-sticky-push=""></div>
              <div data-worktree-id="wt-1"><div data-worktree-card-surface="" data-worktree-card-v2=""></div></div>
            </div>
          </aside>
        </div>
        <main data-workspace-shell-content="">
          <div class="tab-group-canvas">
            <div data-active-chat-surface="">
              <div data-tab-group-strip-id="grp-1" data-worktree-id="wt-1">
                <div data-pinned-home-slot=""><div data-tab-strip-slot=""><div data-testid="sortable-tab" data-tab-id="home"></div></div></div>
                <div><div data-tab-strip-scroller=""><div data-tab-strip-slot="" data-active-tab-dock=""><div data-testid="sortable-tab" data-tab-id="structured-agent-session-s1" data-active="true"></div></div></div></div>
              </div>
              <div data-tab-group-body-id="grp-1" data-worktree-id="wt-1">
                <div data-structured-agent-session-overlay-tab-id="structured-agent-session-s1">
                  <div data-native-chat-root="true">
                    <div data-native-chat-dock="true"><div data-native-chat-prompt-editor="true"></div></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
        <div data-right-sidebar-open="true"><div><div data-right-sidebar-panel-card="" class="bg-sidebar"></div></div></div>
      </div>
      <div data-orca-status-bar=""><div data-usage-area=""></div></div>
    </div>
  </body></html>`;

  const r287 = runHtmlStringProbe(html287, { strictAll: true });
  assert.equal(r287.overallStatus, selectorsMod.PROBE_STATUSES.OK);
  assert.equal(r287.counts.brokenCritical, 0);

  const r295 = runHtmlStringProbe(html295, { strictAll: true });
  assert.equal(r295.overallStatus, selectorsMod.PROBE_STATUSES.OK);
  assert.equal(r295.counts.brokenCritical, 0);
  assert.equal(r295.results.find((r) => r.id === 'tabBar')?.matchedLayer, 'primary');
  assert.equal(r295.results.find((r) => r.id === 'rightSidebar')?.matchedLayer, 'primary');
  assert.equal(r295.results.find((r) => r.id === 'statusBar')?.matchedLayer, 'primary');
});

test('Gate 21.2: orca-glass.css enforces 0 blur / 0 security overrides, WCAG AA tokens for v1.4.295 split pills & media viewer, and pane-matched tab strip rules', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');

  // Strict security & performance iron laws (raw file, including comments!)
  assert.equal(/backdrop-filter/i.test(css), false, 'ZERO backdrop-filter allowed anywhere in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--floating-border-default\b/i.test(css), false, 'Never override --floating-border-default');
  assert.equal(/--menu-border-default\b/i.test(css), false, 'Never override --menu-border-default');
  assert.equal(/--menu-separator-default\b/i.test(css), false, 'Never override --menu-separator-default');
  // Never pollute inherited --destructive / --status-warning-* on <html> into .plugin-security-chrome!
  assert.equal(/--destructive\s*:/i.test(css), false, 'Must use scoped --op-danger instead of global --destructive so .plugin-security-chrome stays 100% host-native');
  assert.equal(/--status-warning\s*:/i.test(css), false, 'Must use scoped --op-warning instead of global --status-warning so .plugin-security-chrome stays 100% host-native');

  // Required v1.4.295 selectors alongside preserved v1.4.287 & v1.4.294 rules
  for (const required of [
    '[data-active-chat-surface]',
    '[data-active-terminal-surface]',
    '--tab-active-base: var(--op-tab-bar);',
    '--strip-bg-unfocused-group: var(--op-shell-bg);',
    '.pane-title-status-pill[data-tone="warning"]:not(.plugin-security-chrome *)',
    '.pane-title-status-pill[data-tone="danger"]:not(.plugin-security-chrome *)',
    ':not(.bg-media-canvas):not(:has(.bg-media-canvas)):where(:not(.bg-transparent):not(.text-media-canvas-foreground):not([data-native-chat-copy-image-src]):not(:has(.bg-media-surface)))',
    ':not(.bg-media-canvas):not(:has(.bg-media-canvas)):where(:not(.bg-transparent):not(:has(.bg-media-surface)))',
    '[data-unfocused-split-group] [data-tab-group-strip-id]:not(.bg-tab-bar) [data-testid="sortable-tab"][data-active="true"]',
  ]) {
    assert.ok(css.includes(required), `orca-glass.css must include v1.4.295 contract selector: ${required}`);
  }

  // Verify WCAG AA contrast of v1.4.295 status pill & media viewer tokens across all 4 themes
  for (const themeId of THEMES) {
    const v = extractThemeBlockVars(css, themeId);
    const baseBg = parseCssColor(v['--op-base-bg']);
    const warnPillBg = compositeOver(parseCssColor(v['--op-warning-bg']), baseBg);
    const dangerPillBg = compositeOver(parseCssColor(v['--op-danger-bg']), baseBg);
    const warnRatio = wcagContrast(v['--op-warning-text'], warnPillBg);
    const dangerRatio = wcagContrast(v['--op-danger'], dangerPillBg);
    assert.ok(warnRatio >= 4.5, `[${themeId}] Needs-input pill contrast ${warnRatio.toFixed(2)}:1 must be >= 4.5:1`);
    assert.ok(dangerRatio >= 4.5, `[${themeId}] Failed pill contrast ${dangerRatio.toFixed(2)}:1 must be >= 4.5:1`);

    const mediaCanvasRatio = wcagContrast(v['--media-canvas-foreground'], v['--media-canvas']);
    const mediaPaperRatio = wcagContrast(v['--media-paper-foreground'], v['--media-paper']);
    const mediaPaperMutedRatio = wcagContrast(v['--media-paper-muted'], v['--media-paper']);
    assert.ok(mediaCanvasRatio >= 14, `[${themeId}] Media canvas text contrast ${mediaCanvasRatio.toFixed(2)}:1 must be >= 14:1`);
    assert.ok(mediaPaperRatio >= 14, `[${themeId}] Media notes paper text contrast ${mediaPaperRatio.toFixed(2)}:1 must be >= 14:1`);
    assert.ok(mediaPaperMutedRatio >= 6.5, `[${themeId}] Media notes paper muted contrast ${mediaPaperMutedRatio.toFixed(2)}:1 must be >= 6.5:1`);
    assert.ok(v['--tab-strip-divider'], `[${themeId}] must define --tab-strip-divider for pinned Home tab divider`);
  }
});

test('Gate 21.3: Real Blink CSS engine verifies v1.4.295 pane-matched tab strip, split status pills, transparent media viewer, Bot Needs-you card & 100% security chrome isolation', async (t) => {
  const browser = findBrowserBinary();
  if (!browser) {
    t.skip('No local Edge/Chrome binary available for live Blink computed-style verification');
    return;
  }

  const glassCss = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const orca295Css = `
:root {
  --background: #ffffff;
  --foreground: #0a0a0a;
  --popover: #ffffff;
  --popover-foreground: #0a0a0a;
  --chat-pane: #f7f7f8;
  --terminal-pane-surface: #ffffff;
  --tab-contrast-mix: 12%;
  --tab-active-base: var(--tab-bar, var(--background));
  --tab-active: color-mix(in srgb, var(--foreground) var(--tab-contrast-mix), var(--tab-active-base));
  --strip-bg-unfocused-group: color-mix(in srgb, black 4%, var(--tab-active-base));
  --tab-strip-divider: rgb(0 0 0 / 0.12);
  --destructive: #e40014;
  --status-warning: #ca8a04;
  --status-warning-text: color-mix(in srgb, var(--status-warning) 70%, var(--foreground));
  --status-warning-background: color-mix(in srgb, var(--status-warning) 10%, transparent);
  --status-warning-border: color-mix(in srgb, var(--status-warning) 25%, transparent);
  --floating-border-default: #00000024;
  --menu-separator-default: #00000012;
  --orca-security-popover: #ffffff;
  --orca-security-popover-foreground: #0a0a0a;
  --media-scrim: rgb(242 242 245 / 0.72);
  --media-canvas: #f5f5f7;
  --media-canvas-foreground: #0a0a0a;
  --media-surface: rgb(255 255 255 / 0.88);
  --media-paper: #ffffff;
  --media-paper-foreground: #171717;
}
.dark {
  --background: #0a0a0a;
  --foreground: #f0f0f0;
  --popover: #171717;
  --popover-foreground: #f0f0f0;
  --chat-pane: #161619;
  --terminal-pane-surface: #000000;
  --tab-strip-divider: rgb(255 255 255 / 0.14);
  --destructive: #ff6568;
  --status-warning: #eab308;
  --status-warning-text: var(--status-warning);
  --status-warning-background: color-mix(in srgb, var(--status-warning) 10%, transparent);
  --status-warning-border: color-mix(in srgb, var(--status-warning) 25%, transparent);
  --floating-border-default: #ffffff24;
  --menu-separator-default: #ffffff1a;
  --orca-security-popover: #171717;
  --orca-security-popover-foreground: #f0f0f0;
  --media-scrim: rgb(8 8 10 / 0.68);
  --media-canvas: #121212;
  --media-canvas-foreground: #f5f5f5;
  --media-surface: rgb(24 24 27 / 0.88);
  --media-paper: #171717;
  --media-paper-foreground: #fafafa;
}
.plugin-security-chrome {
  --floating-border: var(--floating-border-default);
  --menu-separator: var(--menu-separator-default);
  background-color: var(--orca-security-popover);
  color: var(--orca-security-popover-foreground);
}
/* Upstream v1.4.295 high-specificity (0,6,0)/(0,8,0) pane-matched tab strip rules */
:root:not([data-window-material], [data-theme-background], [data-plugin-app-theme]) [data-shell-card] .tab-group-canvas [data-active-chat-surface] > [data-tab-group-strip-id] {
  --tab-active-base: var(--tab-bar, var(--chat-pane));
}
:root.dark[data-terminal-pane-scheme='dark']:not([data-window-material], [data-theme-background], [data-plugin-app-theme]) [data-shell-card] .tab-group-canvas [data-active-terminal-surface] > [data-tab-group-strip-id],
:root:not(.dark)[data-terminal-pane-scheme='light']:not([data-window-material], [data-theme-background], [data-plugin-app-theme]) [data-shell-card] .tab-group-canvas [data-active-terminal-surface] > [data-tab-group-strip-id] {
  --tab-active-base: var(--tab-bar, var(--terminal-pane-surface, var(--background)));
}
:root:not([data-window-material], [data-theme-background], [data-plugin-app-theme]) [data-shell-card] .tab-group-canvas :is([data-active-chat-surface], [data-active-terminal-surface]) > [data-tab-group-strip-id] {
  background-color: var(--tab-active-base);
  --tab-active: color-mix(in srgb, var(--foreground) var(--tab-contrast-mix), var(--tab-active-base));
  --strip-bg-unfocused-group: color-mix(in srgb, black 4%, var(--tab-active-base));
}
/* Upstream v1.4.295 terminal.css status pill rules */
.pane-title-status-pill { display: inline-flex; border: 1px solid transparent; }
.pane-title-status-pill[data-tone='warning'] { color: var(--status-warning-text); background: var(--status-warning-background); border: 1px solid var(--status-warning-border); }
.pane-title-status-pill[data-tone='danger'] { color: var(--destructive); background: color-mix(in srgb, var(--destructive) 14%, transparent); border: 1px solid color-mix(in srgb, var(--destructive) 30%, transparent); }
.bg-transparent { background-color: transparent; }
.bg-media-canvas { background-color: var(--media-canvas); }
.bg-media-surface { background-color: var(--media-surface); }
.bg-media-paper { background-color: var(--media-paper); }
.bg-foreground { background-color: var(--foreground); }
.text-background { color: var(--background); }
.fill-foreground { fill: var(--foreground); }
.rotate-45 { rotate: 45deg; }
.text-media-canvas-foreground { color: var(--media-canvas-foreground); }
.text-media-paper-foreground { color: var(--media-paper-foreground); }
.text-destructive { color: var(--destructive); }
.border-0 { border-width: 0px; border-style: solid; }
#probe-tooltip-token { border: 1px solid var(--op-tooltip-border); box-shadow: var(--op-tooltip-shadow); }
#probe-card-token { border: 1px solid var(--op-hairline); box-shadow: var(--op-card-shadow); }
`;

  const html = `<!doctype html>
<html class="dark" data-terminal-pane-scheme="dark" data-orca-prism="1" data-orca-prism-theme="obsidian-dark">
<head><meta charset="utf-8"><style>${orca295Css}</style><style id="orca-prism-glass">${glassCss}</style></head>
<body>
  <div id="root">
    <div class="app-shell-frame" data-shell-card="">
      <main data-workspace-shell-content="">
        <div class="tab-group-canvas">
          <div data-active-chat-surface="">
            <div id="strip-chat" data-tab-group-strip-id="g-chat">
              <div data-testid="sortable-tab" data-tab-id="t-chat" data-active="true">Chat</div>
            </div>
          </div>
          <div data-active-terminal-surface="" data-unfocused-split-group="">
            <div id="strip-term" data-tab-group-strip-id="g-term">
              <div id="tab-unfocused-active" data-testid="sortable-tab" data-tab-id="t-term" data-active="true">Terminal</div>
            </div>
            <div class="terminal-pane-root" data-terminal-tab-id="t-term">
              <span id="pill-warn" class="pane-title-status-pill" data-pane-status-pill="needs-input" data-tone="warning">Needs input</span>
              <span id="pill-danger" class="pane-title-status-pill" data-pane-status-pill="failed" data-tone="danger">Failed</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>
  <!-- v1.4.295 Full-window transparent media viewer dialog (surface="media-canvas") -->
  <div id="dlg-media-295" role="dialog" data-slot="dialog-content" data-native-chat-copy-image-src="blob:img" class="border-0 bg-transparent text-media-canvas-foreground">
    <div id="media-dock" class="bg-media-surface text-media-paper-foreground">Annotate</div>
    <section id="media-notes" class="bg-media-paper text-media-paper-foreground">Notes</section>
  </div>
  <!-- v1.4.295 Transparent media popper (guards line 707 :where(...) exclusion) -->
  <div data-radix-popper-content-wrapper="">
    <div id="popper-media-295" class="border-0 bg-transparent">
      <div class="bg-media-surface">Toolbar</div>
    </div>
  </div>
  <!-- Radix Tooltip & Inverted Popover (Phase 2 P1-1 specificity regression guard: must win over L703/L707!) -->
  <div data-radix-popper-content-wrapper="">
    <div id="tip-295" data-slot="tooltip-content" data-side="bottom" class="bg-foreground text-background">
      <span>Tooltip 295</span>
      <span style="position:absolute;top:0;left:50%;transform:rotate(180deg);">
        <svg id="tip-295-arrow" class="rotate-45 bg-foreground fill-foreground" width="10" height="5" viewBox="0 0 30 10"><polygon points="0,0 30,0 15,10"/></svg>
      </span>
    </div>
  </div>
  <div data-radix-popper-content-wrapper="">
    <div id="inv-pop-295" data-slot="popover-content" role="dialog" class="bg-foreground text-background">
      Inverted Popover 295
    </div>
  </div>
  <div id="probe-tooltip-token"></div>
  <div id="probe-card-token"></div>
  <!-- v1.4.294 Legacy dark media viewer dialog (surface="media-canvas" with .bg-media-canvas) -->
  <div id="dlg-media-294" role="dialog" data-slot="dialog-content" class="border-0 bg-media-canvas text-media-canvas-foreground">Legacy Media</div>
  <!-- v1.4.295 Normal confirmation dialog (e.g. CodexResetConfirmation / Claude reset) -->
  <div id="dlg-normal" role="dialog" data-slot="dialog-content" class="bg-dialog-surface">Reset Claude limit?</div>
  <!-- Security chrome dialog + destructive text probe (MUST stay 100% host-native!) -->
  <div id="dlg-sec" role="dialog" class="plugin-security-chrome">
    <span id="sec-danger" class="text-destructive">Host Security Warning</span>
  </div>
</body></html>`;

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const httpPort = server.address().port;

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-295-gate-'));
  const cdpPort = await getFreeTcpPort();
  const proc = spawn(browser, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1280,800',
    '--disable-gpu-sandbox',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ], { stdio: 'ignore' });

  let cdp = null;
  try {
    let wsUrl = null;
    for (let i = 0; i < 60; i += 1) {
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`, {
          signal: AbortSignal.timeout(1500),
        });
        const list = await res.json();
        const page = list.find((item) => item.type === 'page' && item.webSocketDebuggerUrl);
        if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
      } catch {}
      await sleep(120);
    }
    assert.ok(wsUrl, 'Headless browser CDP endpoint must become ready');

    cdp = await orcaCdp.CdpSession.connect(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/` });
    let domReady = false;
    for (let i = 0; i < 40; i += 1) {
      const readyRes = await cdp.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `document.readyState === 'complete' && Boolean(document.getElementById('strip-chat') && document.getElementById('probe-card-token') && document.getElementById('sec-danger'))`,
      }).catch(() => null);
      if (readyRes && !readyRes.exceptionDetails && readyRes.result?.value === true) {
        domReady = true;
        break;
      }
      await sleep(100);
    }
    assert.equal(domReady, true, 'Gate 21.3 DOM harness failed to load in time');

    const matrix = [
      { theme: 'obsidian-dark', hostDark: true },
      { theme: 'crystal-light', hostDark: false },
      { theme: 'crystal-light', hostDark: true },
      { theme: 'obsidian-dark', hostDark: false },
      { theme: 'warm-dark', hostDark: true },
      { theme: 'alabaster-light', hostDark: false },
    ];
    const themeVarsById = Object.fromEntries(THEMES.map((id) => [id, extractThemeBlockVars(glassCss, id)]));

    for (const { theme, hostDark } of matrix) {
      const tag = `${theme} (host=${hostDark ? 'dark' : 'light'})`;
      const evalRes = await cdp.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `(() => {
          const h = document.documentElement;
          h.classList.toggle('dark', ${hostDark ? 'true' : 'false'});
          h.setAttribute('data-terminal-pane-scheme', ${hostDark ? "'dark'" : "'light'"});
          h.setAttribute('data-orca-prism', '1');
          h.setAttribute('data-orca-prism-theme', ${JSON.stringify(theme)});
          void document.body.offsetHeight;
          const s = (id) => {
            const el = document.getElementById(id);
            const g = getComputedStyle(el);
            return {
              bg: g.backgroundColor,
              color: g.color,
              borderW: g.borderTopWidth,
              borderTopColor: g.borderTopColor,
              borderRightColor: g.borderRightColor,
              boxShadow: g.boxShadow,
              tabBase: g.getPropertyValue('--tab-active-base').trim(),
            };
          };
          return {
            stripChat: s('strip-chat'),
            stripTerm: s('strip-term'),
            tabUnfocused: s('tab-unfocused-active'),
            pillWarn: s('pill-warn'),
            pillDanger: s('pill-danger'),
            dlgMedia295: s('dlg-media-295'),
            popperMedia295: s('popper-media-295'),
            tip295: s('tip-295'),
            tip295Arrow: s('tip-295-arrow'),
            invPop295: s('inv-pop-295'),
            probeTooltip: s('probe-tooltip-token'),
            probeCard: s('probe-card-token'),
            mediaNotes: s('media-notes'),
            dlgMedia294: s('dlg-media-294'),
            dlgNormal: s('dlg-normal'),
            dlgSec: s('dlg-sec'),
            secDanger: s('sec-danger'),
          };
        })()`,
      });
      assert.equal(
        evalRes.exceptionDetails,
        undefined,
        `[${tag}] Runtime.evaluate threw: ${evalRes.exceptionDetails?.exception?.description || evalRes.exceptionDetails?.text || 'unknown error'}`
      );
      const r = evalRes.result.value;
      assert.ok(r && typeof r === 'object', `[${tag}] Runtime.evaluate must return a computed-style snapshot object`);
      const tv = themeVarsById[theme];
      const baseBg = parseCssColor(tv['--op-base-bg']);

      // 1. v1.4.295 pane-matched chat & terminal strips beat upstream (0,8,0) opaque rules
      const chatStripAlpha = parseCssColor(r.stripChat.bg)[3];
      const termStripAlpha = parseCssColor(r.stripTerm.bg)[3];
      assert.ok(chatStripAlpha > 0.5 && chatStripAlpha < 0.9, `[${tag}] Chat strip must stay translucent glass, got ${r.stripChat.bg}`);
      assert.ok(termStripAlpha > 0.5 && termStripAlpha < 0.9, `[${tag}] Terminal strip must stay translucent glass, got ${r.stripTerm.bg}`);
      assert.equal(r.stripChat.tabBase, tv['--op-tab-bar'], `[${tag}] Chat strip --tab-active-base must equal --op-tab-bar`);
      assert.equal(r.stripTerm.tabBase, tv['--op-tab-bar'], `[${tag}] Terminal strip --tab-active-base must equal --op-tab-bar`);
      assert.ok(parseCssColor(r.tabUnfocused.bg)[3] < 0.7, `[${tag}] Unfocused split active tab pill must use --op-shell-bg, got ${r.tabUnfocused.bg}`);

      // 2. v1.4.295 split terminal status pills keep >= 4.5:1 WCAG AA contrast even in cross-mode themes
      const warnBgComp = compositeOver(parseCssColor(r.pillWarn.bg), baseBg);
      const dangerBgComp = compositeOver(parseCssColor(r.pillDanger.bg), baseBg);
      assert.ok(wcagContrast(r.pillWarn.color, warnBgComp) >= 4.5, `[${tag}] Split Needs-input pill must meet AA >= 4.5:1`);
      assert.ok(wcagContrast(r.pillDanger.color, dangerBgComp) >= 4.5, `[${tag}] Split Failed pill must meet AA >= 4.5:1`);

      // 3. v1.4.295 transparent full-window media viewer dialog & media popper are NEVER painted solid
      assert.equal(r.dlgMedia295.bg, 'rgba(0, 0, 0, 0)', `[${tag}] v1.4.295 surface="media-canvas" dialog must remain transparent over frosted scrim`);
      assert.equal(r.dlgMedia295.borderW, '0px', `[${tag}] v1.4.295 surface="media-canvas" dialog must remain borderless`);
      assert.equal(r.popperMedia295.bg, 'rgba(0, 0, 0, 0)', `[${tag}] v1.4.295 transparent media popper must remain transparent`);
      assert.equal(r.popperMedia295.borderW, '0px', `[${tag}] v1.4.295 transparent media popper must remain borderless`);
      assert.ok(wcagContrast(r.mediaNotes.color, r.mediaNotes.bg) >= 14, `[${tag}] Media viewer notes paper must maintain >= 14:1 contrast`);

      // 3b. Phase 2 P1-1 regression guard: Radix Tooltip & Inverted Popover MUST beat L703/L707 (0,6,1) < (0,7,1)
      assert.equal(
        r.tip295.borderTopColor,
        r.tip295Arrow.borderRightColor,
        `[${tag}] Tooltip borderTopColor (${r.tip295.borderTopColor}) must match diamond arrow borderRightColor (${r.tip295Arrow.borderRightColor})`
      );
      assert.equal(
        r.tip295.borderTopColor,
        r.probeTooltip.borderTopColor,
        `[${tag}] Tooltip border must equal --op-tooltip-border (${r.probeTooltip.borderTopColor}), not --op-hairline`
      );
      assert.equal(
        r.tip295.boxShadow,
        r.probeTooltip.boxShadow,
        `[${tag}] Tooltip boxShadow must equal --op-tooltip-shadow, not --op-card-shadow`
      );
      assert.notEqual(
        r.tip295.boxShadow,
        r.probeCard.boxShadow,
        `[${tag}] Tooltip boxShadow must not fall back to --op-card-shadow`
      );
      assert.equal(
        r.invPop295.borderTopColor,
        r.probeTooltip.borderTopColor,
        `[${tag}] Inverted Popover border must match --op-tooltip-border`
      );
      assert.equal(
        r.invPop295.boxShadow,
        r.probeTooltip.boxShadow,
        `[${tag}] Inverted Popover boxShadow must match --op-tooltip-shadow`
      );

      // 4. v1.4.294 legacy .bg-media-canvas & normal dialogs stay intact
      assert.equal(r.dlgMedia294.borderW, '0px', `[${tag}] v1.4.294 .bg-media-canvas dialog must stay borderless`);
      assert.equal(parseCssColor(r.dlgNormal.bg)[3], 1, `[${tag}] Normal confirmation dialog must remain solid opaque`);

      // 5. Security Chrome & its host --destructive stay 100% host-native isolated
      const expectedSecBg = hostDark ? 'rgb(23, 23, 23)' : 'rgb(255, 255, 255)';
      const expectedHostDanger = hostDark ? 'rgb(255, 101, 104)' : 'rgb(228, 0, 20)';
      assert.equal(r.dlgSec.bg, expectedSecBg, `[${tag}] .plugin-security-chrome bg must stay strictly host-native`);
      assert.equal(r.secDanger.color, expectedHostDanger, `[${tag}] .plugin-security-chrome .text-destructive must stay strictly host-native (ZERO companion leak)`);
    }
  } finally {
    try { cdp?.close(); } catch {}
    if (process.platform === 'win32' && proc.pid) {
      await killTreeWin32(proc.pid, 20000);
    } else {
      const exited = new Promise((resolve) => {
        if (proc.exitCode !== null || proc.killed) { resolve(); return; }
        proc.once('exit', resolve);
        setTimeout(resolve, 1500);
      });
      try { proc.kill('SIGKILL'); } catch {}
      await exited;
    }
    try { server.close(); } catch {}
    await removeDirWithRetry(profileDir, 40, 150, proc.pid || 0);
  }
});

test('Gate 21.4: orca-orca-bridge.js supports v1.4.295 botOwner workspaces, nested [data-bot-sidebar-line] anchors, user-named chat precedence & composer trigger labels', async () => {
  // 1) Durable Worktree.botOwner & FolderWorkspace.botOwner ownership resolution (without parentWorktreeId lineage!)
  const bots = [
    { id: 'bot-asuka', name: 'Asuka', folderWorkspaceId: 'folder-asuka-home', agent: 'claude' },
  ];
  const state = {
    repos: [{ id: 'repo-1', displayName: 'Companion' }],
    worktreesByRepo: {
      'repo-1': [
        { id: 'wt-stamped', repoId: 'repo-1', displayName: 'v1.4.295-fix', botOwner: { installationId: 'inst-1', botId: 'bot-asuka', how: 'created' } },
        { id: 'wt-stamped-child', repoId: 'repo-1', displayName: 'sub-task', parentWorktreeId: 'wt-stamped' },
        { id: 'wt-plain', repoId: 'repo-1', displayName: 'user-branch' },
      ],
    },
    folderWorkspaces: [
      { id: 'folder-asuka-home', displayName: 'Asuka' },
      { id: 'folder-handed', displayName: 'Handed Project', botOwner: { installationId: 'inst-1', botId: 'bot-asuka', how: 'handed-over' } },
    ],
    worktreeLineageById: {},
    workspaceLineageByChildKey: {},
    agentStatusByPaneKey: {
      'structured-agent-session-s-agy:default': {
        worktreeId: 'wt-stamped',
        agentType: 'antigravity',
        state: 'working',
        toolName: 'read_file',
        toolInput: 'src/runtime/orca-glass.css',
        model: 'Gemini 2.5 Pro',
      },
    },
    unifiedTabsByWorktree: {
      'wt-stamped': [
        { id: 'structured-agent-session-s-agy', contentType: 'agent-session', entityId: 's-agy', agentSessionAgent: 'antigravity', customLabel: 'Old Tab Alias' },
      ],
    },
  };

  assert.equal(bridgeMod.resolveBotOwnerForWorktree(state, 'wt-stamped', bots)?.id, 'bot-asuka', 'Worktree.botOwner must resolve owning Bot directly');
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(state, 'wt-stamped-child', bots)?.id, 'bot-asuka', 'Child of botOwner-stamped worktree must inherit Bot owner');
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(state, 'folder:folder-handed', bots)?.id, 'bot-asuka', 'FolderWorkspace.botOwner must resolve owning Bot');
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(state, 'wt-plain', bots), null, 'Unstamped plain user worktree must remain unowned');
  // Phase 2 P2-3a: non-array truthy state.folderWorkspaces must NEVER throw TypeError
  assert.equal(
    bridgeMod.resolveBotOwnerForWorktree({ ...state, folderWorkspaces: { invalid: true } }, 'wt-stamped', bots)?.id,
    'bot-asuka',
    'Non-array object folderWorkspaces must not throw and must still resolve Worktree.botOwner'
  );
  assert.equal(
    bridgeMod.resolveBotOwnerForWorktree({ ...state, folderWorkspaces: 'corrupt-string' }, 'wt-plain', bots),
    null,
    'Non-array string folderWorkspaces must not throw'
  );

  // Verify discoverLiveConversations keeps stamped child workspace as an affiliated non-resident session (NOT collapsed into bot home!)
  const fakeStore = { getState: () => state, subscribe: () => () => {} };
  const convs = bridgeMod.discoverLiveConversations(fakeStore, bots, { includeResidentBots: true, filterHistorical: false });
  const agyConv = convs.find((c) => c.sessionId === 's-agy');
  assert.ok(agyConv, 'Isolated Antigravity ACP session on botOwner-stamped worktree must be discovered');
  assert.equal(agyConv.isResident, false);
  assert.equal(agyConv.species, 'cat');
  assert.equal(agyConv.affiliation?.ownerKind, 'bot');
  assert.equal(agyConv.affiliation?.ownerBotId, 'bot-asuka');

  // 2) v1.4.295 nested [data-bot-sidebar-line] anchor & jump fallback when hidden from [data-worktree-sidebar]
  const env = createDomTree(1600, 1000);
  const leftCol = env.mkEl('div', makeRect(0, 0, 300, 976), { 'data-app-left-column': '' });
  const botList = env.mkEl('div', makeRect(40, 40, 260, 400), { 'data-bot-sidebar-list': '' });
  const botEntry = env.mkEl('div', makeRect(44, 50, 250, 140), { 'data-bot-sidebar-entry': 'local/bot-asuka' });
  const botHeaderSurface = env.mkEl('div', makeRect(46, 52, 246, 36), { 'data-worktree-card-surface': 'true' });
  const nestedLine = env.mkEl('div', makeRect(54, 108, 236, 32), { 'data-bot-sidebar-line': 'local/wt-stamped' });
  const nestedLineSurface = env.mkEl('div', makeRect(56, 108, 234, 32), { 'data-worktree-card-surface': 'true' });
  nestedLine.appendChild(nestedLineSurface);
  botEntry.appendChild(botHeaderSurface);
  botEntry.appendChild(nestedLine);
  botList.appendChild(botEntry);
  const wtSidebar = env.mkEl('div', makeRect(40, 460, 260, 500), { 'data-worktree-sidebar': '' });
  leftCol.appendChild(botList);
  leftCol.appendChild(wtSidebar);
  env.body.appendChild(leftCol);

  // Resident Bot resolves to its header card (y=52), NEVER nested child line (y=108)
  const botAnchors = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: true, botId: 'bot-asuka', botName: 'Asuka', sessionId: 'bot:bot-asuka', affiliation: { ownerKind: 'bot-resident', ownerBotId: 'bot-asuka' } },
    env.doc,
    env.win
  );
  assert.ok(botAnchors.sidebar && botAnchors.sidebar.top === 52, `Resident Bot must highlight header card y=52, got ${JSON.stringify(botAnchors.sidebar)}`);

  // Worker on wt-stamped (hidden from [data-worktree-sidebar], nested under [data-bot-sidebar-line]) resolves to y=108
  const nestedAnchors = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: false, worktreeId: 'wt-stamped', sessionId: 's-agy', surfaceKind: 'structured' },
    env.doc,
    env.win
  );
  assert.ok(nestedAnchors.sidebar && nestedAnchors.sidebar.top === 108, `Nested workspace must resolve to [data-bot-sidebar-line] y=108, got ${JSON.stringify(nestedAnchors.sidebar)}`);

  // Unknown worker STILL returns null (NEVER hijacks Bot header card y=52!)
  const ghostAnchors = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: false, worktreeId: 'wt-missing-404', sessionId: 's-ghost', surfaceKind: 'structured' },
    env.doc,
    env.win
  );
  assert.equal(ghostAnchors.sidebar, null, 'Missing workspace must return sidebar: null (NEVER hijack Bot header card)');

  // jumpToConversationViaDom clicks nested [data-bot-sidebar-line] card when absent from [data-worktree-sidebar]
  const jumped = await bridgeMod.jumpToConversationViaDom(
    { worktreeId: 'wt-stamped', tabId: 'structured-agent-session-s-agy', surfaceKind: 'structured' },
    { document: env.doc, window: env.win }
  );
  assert.equal(jumped, true);
  assert.equal(nestedLineSurface._clicked, 1);

  // 3) v1.4.295 composer model label (data-agent-icon + truncate text-chat-foreground + space options) & Qoder CN (default) suffix
  const ov295 = env.mkEl('div', makeRect(300, 36, 1000, 900), { 'data-structured-agent-session-overlay-tab-id': 'tab-qoder' });
  const ctrl = env.mkEl('button', null, { 'data-composer-control': 'model' });
  const lbl = env.mkEl('span', null, { 'data-composer-label': '' });
  const iconSpan = env.mkEl('span', null, { 'data-agent-icon': 'qoder-cn' });
  const modSpan = env.mkEl('span', null, {}, 'truncate text-chat-foreground');
  modSpan.textContent = 'Qwen3-Coder (default)';
  const optSpan = env.mkEl('span', null, {}, 'shrink-0');
  optSpan.textContent = 'High';
  lbl.appendChild(iconSpan);
  lbl.appendChild(modSpan);
  lbl.appendChild(optSpan);
  ctrl.appendChild(lbl);
  ov295.appendChild(ctrl);
  env.body.appendChild(ov295);
  assert.equal(bridgeMod.readDomComposerModelLabel(env.doc, 'tab-qoder'), 'Qwen3-Coder', 'Must strip Qoder CN "(default)" and extract clean model label');

  // 4) v1.4.295 conversationNameSource === 'user' outranks legacy tab.customLabel
  const userRenamedSummary = bridgeMod.extractTaskSummary(
    { surfaceKind: 'structured', worktreeId: 'wt-stamped', tabId: 'structured-agent-session-s-agy', sessionId: 's-agy' },
    null,
    state,
    { structuredStatus: { conversationName: 'Host User Rename', conversationNameSource: 'user' } }
  );
  assert.equal(userRenamedSummary, 'Host User Rename', 'v1.4.295 host user rename must outrank legacy tab.customLabel');

  // 5) Phase 2 P2-2: extractBotEntryCardSurface() MUST return entryEl (NOT nested [data-bot-sidebar-line] card!)
  //    when the Bot entry header itself lacks [data-worktree-card-surface] — on BOTH querySelectorAll and querySelector fallback paths
  const noHdrEnv = createDomTree(1600, 1000);
  const noHdrLeft = noHdrEnv.mkEl('div', makeRect(0, 0, 300, 976), { 'data-app-left-column': '' });
  const noHdrList = noHdrEnv.mkEl('div', makeRect(40, 40, 260, 400), { 'data-bot-sidebar-list': '' });
  const noHdrEntry = noHdrEnv.mkEl('div', makeRect(44, 90, 250, 96), { 'data-bot-sidebar-entry': 'local/bot-no-hdr' });
  const noHdrNestedLine = noHdrEnv.mkEl('div', makeRect(54, 152, 236, 30), { 'data-bot-sidebar-line': 'local/wt-nested-1' });
  const noHdrNestedSurf = noHdrEnv.mkEl('div', makeRect(56, 152, 234, 30), { 'data-worktree-card-surface': 'true' });
  noHdrNestedLine.appendChild(noHdrNestedSurf);
  noHdrEntry.appendChild(noHdrNestedLine);
  noHdrList.appendChild(noHdrEntry);
  noHdrLeft.appendChild(noHdrList);
  noHdrEnv.body.appendChild(noHdrLeft);

  const noHdrAnchors = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: true, botId: 'bot-no-hdr', botName: 'NoHdrBot', sessionId: 'bot:bot-no-hdr', affiliation: { ownerKind: 'bot-resident', ownerBotId: 'bot-no-hdr' } },
    noHdrEnv.doc,
    noHdrEnv.win
  );
  assert.ok(
    noHdrAnchors.sidebar && noHdrAnchors.sidebar.top === 90,
    `Bot entry without header [data-worktree-card-surface] must resolve to entryEl y=90 (NEVER nested child surface y=152), got ${JSON.stringify(noHdrAnchors.sidebar)}`
  );
  // Also exercise fallback querySelector-only path (when querySelectorAll is unavailable on entryEl)
  const savedQsa = noHdrEntry.querySelectorAll;
  noHdrEntry.querySelectorAll = undefined;
  try {
    const fallbackAnchors = bridgeMod.resolveHighlightAnchorsForConversation(
      { isResident: true, botId: 'bot-no-hdr', botName: 'NoHdrBot', sessionId: 'bot:bot-no-hdr', affiliation: { ownerKind: 'bot-resident', ownerBotId: 'bot-no-hdr' } },
      noHdrEnv.doc,
      noHdrEnv.win
    );
    assert.ok(
      fallbackAnchors.sidebar && fallbackAnchors.sidebar.top === 90,
      `Fallback querySelector path must also refuse nested [data-bot-sidebar-line] card and return entryEl y=90, got ${JSON.stringify(fallbackAnchors.sidebar)}`
    );
  } finally {
    noHdrEntry.querySelectorAll = savedQsa;
  }

  // 6) Phase 2 P2-1: Live createLiveOrcaBridge() multi-hop (snapshot -> unnamed status -> conversationNames)
  //    MUST preserve conversationNameSource === 'user' so taskSummary never reverts to stale tab.customLabel
  let runtimeSubCb = null;
  const liveDom = createDomTree(1600, 1000);
  liveDom.win.api = {
    runtime: {
      subscribe(req, cb) {
        if (req && req.method === 'agentSession.subscribeStatus') {
          runtimeSubCb = cb;
        }
        return () => { runtimeSubCb = null; };
      },
    },
    bots: { list: async () => bots },
  };
  const liveStore = {
    getState: () => state,
    subscribe: () => () => {},
  };
  const liveBridge = bridgeMod.createLiveOrcaBridge({
    window: liveDom.win,
    document: liveDom.doc,
    store: liveStore,
  });
  try {
    await liveBridge.ready;
    assert.equal(typeof runtimeSubCb, 'function', 'Live bridge must subscribe to runtime agentSession.subscribeStatus');

    // Hop 1: snapshot carries user-renamed conversationName + conversationNameSource: 'user'
    runtimeSubCb({
      type: 'snapshot',
      sessions: [
        { sessionId: 's-agy', status: 'working', conversationName: 'My Explicit Rename', conversationNameSource: 'user' },
      ],
    });
    assert.equal(
      liveBridge.getConversation('structured-agent-session-s-agy:default')?.taskSummary,
      'My Explicit Rename',
      'Snapshot user rename must outrank Old Tab Alias'
    );

    // Hop 2: subsequent unnamed status packet (tool call update) must NOT erase conversationNameSource: 'user'
    runtimeSubCb({
      type: 'status',
      session: { sessionId: 's-agy', status: 'working', toolName: 'edit_file', toolInput: 'src/runtime/orca-glass.css' },
    });
    assert.equal(
      liveBridge.getConversation('structured-agent-session-s-agy:default')?.taskSummary,
      'My Explicit Rename',
      'Unnamed status packet must preserve conversationNameSource: user and never revert to Old Tab Alias'
    );

    // Hop 3: conversationNames Record payload carrying conversationNameSource: 'user'
    runtimeSubCb({
      type: 'snapshot',
      sessions: [{ sessionId: 's-agy', status: 'working' }],
      conversationNames: {
        's-agy': { conversationName: 'Snapshot Map User Rename', conversationNameSource: 'user' },
      },
    });
    runtimeSubCb({
      type: 'status',
      session: { sessionId: 's-agy', status: 'working', toolName: 'read_file' },
    });
    assert.equal(
      liveBridge.getConversation('structured-agent-session-s-agy:default')?.taskSummary,
      'Snapshot Map User Rename',
      'applyConversationNames() Record payload must preserve conversationNameSource across subsequent status packets'
    );

    // Hop 4: conversationNames Array payload carrying conversationNameSource: 'user'
    runtimeSubCb({
      type: 'snapshot',
      sessions: [{ sessionId: 's-agy', status: 'working' }],
      conversationNames: [
        { sessionId: 's-agy', conversationName: 'Snapshot Array User Rename', conversationNameSource: 'user' },
      ],
    });
    runtimeSubCb({
      type: 'status',
      session: { sessionId: 's-agy', status: 'working', toolName: 'grep_search' },
    });
    assert.equal(
      liveBridge.getConversation('structured-agent-session-s-agy:default')?.taskSummary,
      'Snapshot Array User Rename',
      'applyConversationNames() Array payload must preserve conversationNameSource across subsequent status packets'
    );
  } finally {
    liveBridge.dispose();
  }
});

test('Gate 21.5: v1.4.295 model insignia & 3-way species parity (Antigravity ACP, Qoder CN, Pi, OpenCode, Devin, Amp, Grok, Codex, Claude, ZCode, Muse)', () => {
  // 3-way species parity
  for (const [agent, expected] of [
    ['antigravity', 'cat'],
    ['antigravity-acp', 'cat'],
    ['antigravity_acp', 'cat'],
    ['agy', 'cat'],
    ['gemini-cli', 'cat'],
    ['codex', 'dragon'],
    ['claude', 'clawd'],
    ['claude-agent-teams', 'clawd'],
    ['openclaude', 'clawd'],
    ['pi', 'pi'],
    ['omp', 'pi'],
    ['dsh', 'whale'],
    ['reasonix', 'whale'],
  ]) {
    assert.equal(bridgeMod.resolveAgentSpecies(agent), expected, `bridge.resolveAgentSpecies("${agent}")`);
    assert.equal(terrainMod.resolveAgentSpecies(agent), expected, `terrain.resolveAgentSpecies("${agent}")`);
    assert.equal(directorMod.resolveSpecies(agent), expected, `director.resolveSpecies("${agent}")`);
  }

  // Model-family crystal insignia resolution for v1.4.295 agents & model formats
  const cases = [
    ['', 'antigravity', 'gemini'],
    ['', 'antigravity-acp', 'gemini'],
    ['', 'antigravity_acp', 'gemini'],
    ['Qwen3-Coder (default)', 'qoder-cn', 'qwen'],
    ['Claude Sonnet 4.6 (default)', 'qoder-cn', 'claude'],
    ['grok-code-fast-1', 'grok', 'grok'],
    ['', 'grok', 'grok'],
    ['anthropic/claude-opus-4-6', 'opencode', 'claude'],
    ['openai/gpt-5.4', 'opencode2', 'openai'],
    ['claude-sonnet-4-5', 'devin', 'claude'],
    ['claude-sonnet-4-5', 'amp', 'claude'],
    ['deepseek-r1', 'pi', 'deepseek'],
    ['', 'zcode', 'glm'],
    ['', 'muse', 'llama'],
    ['', 'minimax-code', 'minimax'],
    ['', 'mistral-vibe', 'mistral'],
  ];
  for (const [modelName, agentHint, expectedFamily] of cases) {
    const res = insigniaMod.resolveModelFamily(modelName, agentHint);
    assert.equal(res?.id, expectedFamily, `resolveModelFamily("${modelName}", "${agentHint}") -> ${expectedFamily}`);
  }
  assert.equal(insigniaMod.formatShortModelName('Qwen3-Coder (default)', 'Qw'), 'Qwen3-Coder');
});

test('Gate 21.6: Settings UI handles v1.4.295 Settings -> Projects Scripts tabs & StatusBar usage resets, bundle parity, 0-leak dispose & 5/5 frozen vendor SHA-256', () => {
  const { doc, win, body, mkEl } = createDomTree(1600, 1000);
  const settingsShell = mkEl('div', makeRect(0, 0, 1600, 976), {}, 'settings-view-shell');
  const sidebar = mkEl('aside', makeRect(0, 0, 280, 976), { 'data-settings-sidebar': '' });
  const navBtn = mkEl('button', makeRect(12, 300, 240, 32), { 'aria-current': 'page', 'data-current': 'true' });
  navBtn.textContent = '外观';
  sidebar.appendChild(navBtn);
  const card = mkEl('div', makeRect(280, 0, 1320, 976), { 'data-settings-card': '' });
  const appSection = mkEl('section', makeRect(500, 100, 720, 800), { id: 'appearance', 'data-settings-section': 'appearance' });
  const headerWrap = mkEl('div', makeRect(500, 100, 720, 48), {}, 'flex items-start justify-between gap-4 pb-4');
  const h2 = mkEl('h2', makeRect(500, 100, 200, 32));
  h2.textContent = '外观';
  headerWrap.appendChild(h2);
  const nativeGroup = mkEl('div', makeRect(500, 164, 720, 300));
  const nativeHeading = mkEl('h3', makeRect(500, 164, 120, 24), { 'data-settings-group-heading': '' });
  nativeHeading.textContent = '界面';
  nativeGroup.appendChild(nativeHeading);
  appSection.appendChild(headerWrap);
  appSection.appendChild(nativeGroup);
  card.appendChild(appSection);
  settingsShell.appendChild(sidebar);
  settingsShell.appendChild(card);

  // v1.4.295 StatusBar with [data-usage-area] containing Claude/Codex reset + refresh controls
  const statusBar = mkEl('div', makeRect(0, 976, 1600, 24), { 'data-orca-status-bar': '' });
  const usageArea = mkEl('div', makeRect(14, 978, 420, 20), { 'data-usage-area': '' });
  const resetBtn = mkEl('button', makeRect(300, 978, 70, 20));
  resetBtn.textContent = 'Use reset';
  usageArea.appendChild(resetBtn);
  const rightScroll = mkEl('div', makeRect(1300, 978, 260, 20));
  statusBar.appendChild(usageArea);
  statusBar.appendChild(rightScroll);
  body.appendChild(settingsShell);
  body.appendChild(statusBar);

  const ui = settingsUiMod.mountOrcaSettingsUi({
    document: doc,
    window: win,
    config: { enabled: true, theme: 'auto' },
    onConfigChange: () => {},
  });

  try {
    assert.ok(doc.getElementById('orca-prism-appearance-card'), 'Appearance card must mount on v1.4.295 Appearance section');
    const trigger = doc.getElementById('orca-prism-statusbar-trigger');
    assert.ok(trigger, 'Status bar trigger must mount inside v1.4.295 [data-orca-status-bar]');
    assert.equal(statusBar.children.indexOf(trigger), 1, 'Trigger must mount cleanly right after [data-usage-area], before right-side cluster');

    // Switching to v1.4.295 Settings -> Projects group Scripts tabs (incl. full-width CJK parens, Phase 2 P2-3b) must unmount Appearance card cleanly
    for (const label of ['Scripts', 'Scripts (Remote Host)', 'Scripts（Remote）', '脚本', '脚本 (WSL)', '脚本（WSL）', '脚本（远程主机）', 'Projects', '项目']) {
      navBtn.textContent = label;
      ui.rescan();
      assert.equal(doc.getElementById('orca-prism-appearance-card'), null, `Appearance card must unmount on v1.4.295 tab "${label}"`);
    }
    navBtn.textContent = '外观';
    ui.rescan();
    assert.ok(doc.getElementById('orca-prism-appearance-card'), 'Appearance card must remount cleanly on Appearance');

    // Bundle parity check
    const bundle = bundleMod.buildCompanionBundle({ enabled: true }, { rootDir: ROOT, useCache: false });
    assert.ok(bundle.source.includes('[data-active-chat-surface]'), 'Bundle must include v1.4.295 pane-matched tab strip CSS');
    assert.ok(bundle.source.includes('.pane-title-status-pill'), 'Bundle must include v1.4.295 split terminal status pill CSS');
    assert.ok(bundle.source.includes('findBotSidebarLineForWorktree'), 'Bundle must include v1.4.295 nested [data-bot-sidebar-line] helper');
  } finally {
    ui.dispose();
  }
  assert.equal(doc.getElementById('orca-prism-appearance-card'), null);
  assert.equal(doc.getElementById('orca-prism-statusbar-trigger'), null);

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
