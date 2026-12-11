// Gate 23: Multi-Version Orca Desktop v1.4.287-v1.4.299 Compatibility Regression Suite
// Covers: v1.4.299 shell-card data attributes (#59985), floating workspace shared tab strips & splits (#57500/#60023),
// inert/hidden floating panel terrain & bridge isolation, composer-surface question cards & opaque worker dock pill (#59397),
// Antigravity update_steps / ACP plan Tasks card (#58809), Bot Needs-you badge (#59122), Source Control PR CI icons (#54754),
// collapsed File Explorer search & Cmd/Ctrl+F (#60194/#60270), redesigned Agent/Model Picker & Effort dock (#60051/#60347),
// manifest SpriteFrame PetOverlay detection (#59403), Settings Project Settings / Discord / Accounts / Voice tab guard (#59312/#59983/#60003),
// Pi keepalive & WSL multi-repo folder workspace bridge discovery (#59093/#60193), real Blink 8 hostxtheme + 4-mount
// .plugin-security-chrome isolation, bundle parity, 0-leak dispose, and 5/5 frozen core SHA-256 hashes.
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
const mascotDockMod = require(path.join(ROOT, 'src', 'runtime', 'orca-mascot-dock.js'));
const settingsUiMod = require(path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const orcaCdp = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));

const GLASS_CSS_PATH = path.join(ROOT, 'src', 'runtime', 'orca-glass.css');
const ALL_THEMES = ['obsidian-dark', 'warm-dark', 'crystal-light', 'alabaster-light'];
const LIGHT_THEMES = ['crystal-light', 'alabaster-light'];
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
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    ];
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
  const srgbM = /^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+))?\)$/i.exec(s);
  if (srgbM) {
    return [
      Number(srgbM[1]) * 255,
      Number(srgbM[2]) * 255,
      Number(srgbM[3]) * 255,
      srgbM[4] !== undefined ? Number(srgbM[4]) : 1,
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
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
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
  const marker = `html[data-orca-prism="1"][data-orca-prism-theme="${themeId}"] {`;
  const idx = css.indexOf(marker);
  assert.ok(idx >= 0, `Missing theme block for ${themeId}`);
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
    process.env.CHROME_PATH,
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
    return Promise.resolve({ ok: true, detail: 'skipped' });
  }
  return new Promise((resolve) => {
    execFile(
      'taskkill.exe',
      ['/PID', String(pid), '/T', '/F'],
      { windowsHide: true, timeout: timeoutMs },
      (err, _stdout, stderr) => {
        if (!err) resolve({ ok: true, detail: 'killed' });
        else resolve({ ok: false, detail: `${err.code || err.status || 'ERR'}: ${String(stderr || err.message || '').trim()}` });
      }
    );
  });
}

function removeTreeBottomUp(rootDir) {
  const errs = [];
  function walk(target) {
    let st;
    try { st = fs.lstatSync(target); } catch { return; }
    if (st.isDirectory()) {
      let entries = [];
      try { entries = fs.readdirSync(target); } catch (err) {
        if (err?.code !== 'ENOENT') errs.push(`${err?.code || 'ERR'}:${path.relative(rootDir, target) || '.'}`);
        return;
      }
      for (const entry of entries) walk(path.join(target, entry));
      try { fs.rmdirSync(target); } catch (err) {
        if (err?.code !== 'ENOENT') errs.push(`${err?.code || 'ERR'}:${path.relative(rootDir, target) || '.'}`);
      }
    } else {
      try { fs.unlinkSync(target); } catch (err) {
        if (err?.code !== 'ENOENT') errs.push(`${err?.code || 'ERR'}:${path.relative(rootDir, target)}`);
      }
    }
  }
  walk(rootDir);
  return errs;
}

async function removeDirWithRetry(dirPath, pid = 0, maxAttempts = 60, delayMs = 150) {
  let lastErrors = [];
  for (let i = 0; i < maxAttempts; i += 1) {
    if (!fs.existsSync(dirPath)) return { removed: true, lastError: null };
    lastErrors = removeTreeBottomUp(dirPath);
    if (!fs.existsSync(dirPath)) return { removed: true, lastError: null };
    if ((i === 4 || i === 15) && process.platform === 'win32' && Number.isInteger(pid) && pid > 0) {
      await killTreeWin32(pid, 20000);
    }
    await sleep(delayMs);
  }
  return { removed: !fs.existsSync(dirPath), lastError: lastErrors.slice(0, 4).join(', ') || null };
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
    getComputedStyle: (el) => ({
      display: el?.style?.display || 'block',
      visibility: el?.style?.visibility || 'visible',
      opacity: el?.style?.opacity !== undefined && el?.style?.opacity !== '' ? String(el.style.opacity) : '1',
    }),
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

test('Gate 23.1: Multi-version orca-selectors.cjs returns OK on v1.4.287, v1.4.294, v1.4.295, v1.4.297 AND v1.4.299 DOM fixtures', () => {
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

  const html299 = `<!doctype html><html><body data-terminal-pane-scheme="dark">
    <div id="root">
      <div class="app-shell-frame" data-shell-card="">
        <div data-app-left-column="" data-sidebar-tinted="">
          <div class="titlebar-left"></div>
          <aside data-worktree-sidebar-container="" data-sidebar-content-shell="" data-sidebar-tinted="" class="bg-worktree-sidebar">
            <div data-bot-sidebar-list="">
              <div data-bot-sidebar-entry="local/sample-bot">
                <div data-worktree-card-surface="true"></div>
                <div data-bot-sidebar-line="local/wt-sample"><div data-worktree-card-surface="true"></div></div>
              </div>
            </div>
            <div data-worktree-sidebar="">
              <div data-worktree-id="wt-main"><div data-worktree-card-surface="" data-worktree-card-v2=""></div></div>
            </div>
          </aside>
        </div>
        <main data-workspace-shell-content="">
          <div class="tab-group-canvas">
            <div data-active-chat-surface="">
              <div data-tab-group-strip-id="grp-main" data-worktree-id="wt-main">
                <div data-tab-strip-slot="" data-active-tab-dock=""><div data-testid="sortable-tab" data-tab-id="structured-agent-session-s1" data-active="true"></div></div>
              </div>
              <div data-tab-group-body-id="grp-main" data-worktree-id="wt-main">
                <div data-structured-agent-session-overlay-tab-id="structured-agent-session-s1">
                  <div data-native-chat-root="true">
                    <div data-native-chat-worker-dock=""><button data-worker-dock-pill="" class="bg-chat-canvas"></button></div>
                    <div class="native-chat-question-card-surface bg-chat-canvas"></div>
                    <div data-native-chat-dock="true"><div data-native-chat-prompt-editor="true"></div></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
        <div data-right-sidebar-open="true">
          <div>
            <div data-right-sidebar-panel-card="" class="bg-sidebar" data-orca-explorer-shell="">
              <div data-explorer-toolbar=""><button data-explorer-search-toggle=""></button></div>
              <input data-file-search-input="" />
            </div>
          </div>
        </div>
      </div>
      <div data-orca-status-bar=""><div data-usage-area=""><span data-usage-secondary-pool=""></span></div></div>
      <div data-floating-terminal-panel="" aria-hidden="true" inert="">
        <div data-floating-workspace-surface-frame="">
          <div data-tab-group-strip-id="grp-float" data-worktree-id="__floating_terminal__"></div>
        </div>
      </div>
    </div>
  </body></html>`;

  const r287 = runHtmlStringProbe(html287, { strictAll: true });
  assert.equal(r287.overallStatus, selectorsMod.PROBE_STATUSES.OK);
  assert.equal(r287.counts.brokenCritical, 0);

  const r299 = runHtmlStringProbe(html299, { strictAll: true });
  assert.equal(r299.overallStatus, selectorsMod.PROBE_STATUSES.OK);
  assert.equal(r299.counts.brokenCritical, 0);
  assert.equal(r299.results.find((r) => r.id === 'tabBar')?.matchedLayer, 'primary');
  assert.equal(r299.results.find((r) => r.id === 'rightSidebar')?.matchedLayer, 'primary');
  assert.equal(r299.results.find((r) => r.id === 'statusBar')?.matchedLayer, 'primary');
});

test('Gate 23.2: orca-glass.css upholds all security/performance redlines, v1.4.299 adaptation contracts & bundle parity', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');

  // Strict security & performance redlines
  assert.equal(/backdrop-filter/i.test(css), false, 'ZERO backdrop-filter allowed anywhere in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--[a-z0-9-]+-default\b/i.test(css), false, 'ZERO --*-default variable references allowed in orca-glass.css');
  assert.equal(/--destructive\s*:/i.test(css), false, 'Must never override global --destructive on <html>');
  assert.equal(/--status-warning\s*:/i.test(css), false, 'Must never override global --status-warning on <html>');
  assert.equal(/--status-success\s*:/i.test(css), false, 'Must never override global --status-success on <html>');

  // Required v1.4.296-v1.4.299 adaptation selectors alongside preserved legacy selectors
  for (const required of [
    '[data-shell-card] [data-workspace-shell-content][data-shell-card-settings]::before',
    '[data-shell-card] [data-app-left-column][data-sidebar-tinted] .titlebar-left:not(.titlebar-left-floating)',
    '[data-shell-card] [data-sidebar-content-shell][data-sidebar-tinted]',
    '[data-floating-terminal-panel] [data-tab-group-strip-id]',
    '[data-floating-terminal-panel] .terminal-tab-strip > [data-active-tab-dock]',
    '.bg-chat-canvas:not(.native-chat-question-card-surface):not([data-worker-dock-pill]):not([data-native-chat-worker-dock] *):where(:not([data-worker-dock-chip]):not([data-worker-dock-panel]))',
    '.native-chat-question-card-surface:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '[data-worker-dock-chip]',
    '[data-worker-dock-panel]',
    '[data-worker-dock-pill].bg-chat-canvas:not(:hover):not([aria-expanded="true"]):not(.bg-accent)',
    '.text-destructive:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '.bg-destructive:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '.text-destructive-foreground:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '.dark\\:text-agent-question:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '[data-floating-terminal-panel]:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
  ]) {
    assert.ok(css.includes(required), `orca-glass.css must include v1.4.299 contract selector: ${required}`);
  }

  // Bundle parity
  const bundle = bundleMod.buildCompanionBundle({ enabled: true, theme: 'crystal-light', bgStyle: 'lotus-pond' }, { rootDir: ROOT, noCache: true });
  assert.ok(bundle.source.includes('[data-shell-card-settings]'), 'Bundle must include v1.4.299 shell-card data attribute CSS');
  assert.ok(bundle.source.includes('[data-floating-terminal-panel] [data-tab-group-strip-id]'), 'Bundle must include v1.4.299 floating strip CSS');
  assert.ok(bundle.source.includes('.native-chat-question-card-surface'), 'Bundle must include v1.4.296-v1.4.299 question card CSS');
  assert.ok(bundle.source.includes('[data-worker-dock-pill]'), 'Bundle must include v1.4.296-v1.4.299 worker dock pill CSS');
  assert.ok(bundle.source.includes('isInertOrHiddenFloating'), 'Bundle must include v1.4.299 floating terrain guard');
});

test('Gate 23.3: Real Blink CSS engine verifies v1.4.296-v1.4.299 surfaces across all 8 host x theme combos & 32/32 security chrome mounts', async (t) => {
  const browser = findBrowserBinary();
  if (!browser) {
    t.skip('No local Edge/Chrome binary available for live Blink verification');
    return;
  }

  const glassCss = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const orca299Css = `
:root {
  color-scheme: light;
  --lightningcss-light: initial;
  --lightningcss-dark: ;
  --shell-card-radius: 10px;
  --background: #ffffff;
  --foreground: #0a0a0a;
  --card: #ffffff;
  --card-foreground: #0a0a0a;
  --popover: #ffffff;
  --popover-foreground: #0a0a0a;
  --primary: #171717;
  --primary-foreground: #fafafa;
  --secondary: #f5f5f5;
  --secondary-foreground: #171717;
  --muted: #f5f5f5;
  --muted-foreground: #696969;
  --accent: #f5f5f5;
  --accent-foreground: #171717;
  --border: #e5e5e5;
  --input: #e5e5e5;
  --ring: #a1a1a1;
  --floating-surface: #ffffff;
  --dialog-surface: #ffffff;
  --sidebar: #fafafa;
  --sidebar-foreground: #0a0a0a;
  --sidebar-accent: #f5f5f5;
  --sidebar-accent-foreground: #171717;
  --sidebar-border: #e5e5e5;
  --worktree-sidebar: #f5f5f5;
  --worktree-sidebar-foreground: #0a0a0a;
  --worktree-sidebar-accent: #eaeaea;
  --worktree-sidebar-accent-foreground: #171717;
  --worktree-sidebar-border: #e5e5e5;
  --chat-canvas: #f7f7f8;
  --chat-composer-surface: #ffffff;
  --tab-contrast-mix: 14%;
  --tab-active-base: var(--tab-bar, var(--background));
  --tab-active: color-mix(in srgb, var(--foreground) var(--tab-contrast-mix), var(--tab-active-base));
  --strip-bg-unfocused-group: color-mix(in srgb, black 4%, var(--tab-active-base));
  --destructive: #e40014;
  --destructive-foreground: #ffffff;
  --status-success: #147638;
  --status-warning: #ca8a04;
  --agent-question: #ea580c;
  --agent-question-text: #c2410c;
  --agent-working-text: #b45309;
  --floating-border-default: #00000024;
  --menu-separator-default: #00000012;
  --orca-security-background: #ffffff;
  --orca-security-foreground: #0a0a0a;
  --orca-security-popover: #ffffff;
  --orca-security-popover-foreground: #0a0a0a;
  --orca-security-border: #e5e5e5;
}
.dark {
  color-scheme: dark;
  --lightningcss-light: ;
  --lightningcss-dark: initial;
  --background: #0a0a0a;
  --foreground: #f0f0f0;
  --card: #171717;
  --card-foreground: #f0f0f0;
  --popover: #171717;
  --popover-foreground: #f0f0f0;
  --primary: #e5e5e5;
  --primary-foreground: #171717;
  --secondary: #262626;
  --secondary-foreground: #f0f0f0;
  --muted: #262626;
  --muted-foreground: #acacac;
  --accent: #404040;
  --accent-foreground: #f0f0f0;
  --border: #ffffff12;
  --input: #ffffff1c;
  --ring: #737373;
  --floating-surface: #171717;
  --dialog-surface: #171717;
  --sidebar: #171717;
  --sidebar-foreground: #f0f0f0;
  --sidebar-accent: #262626;
  --sidebar-accent-foreground: #f0f0f0;
  --sidebar-border: #ffffff12;
  --worktree-sidebar: #2a2a2a;
  --worktree-sidebar-foreground: #f0f0f0;
  --worktree-sidebar-accent: #353535;
  --worktree-sidebar-accent-foreground: #f0f0f0;
  --worktree-sidebar-border: #ffffff12;
  --chat-canvas: #161619;
  --chat-composer-surface: rgba(240, 240, 240, 0.04);
  --tab-contrast-mix: 20%;
  --destructive: #ff6568;
  --destructive-foreground: #450a0a;
  --status-success: #86efac;
  --status-warning: #eab308;
  --agent-question: #fb923c;
  --agent-question-text: #fdba74;
  --agent-working-text: #facc15;
  --floating-border-default: #ffffff24;
  --menu-separator-default: #ffffff1a;
  --orca-security-background: #0a0a0a;
  --orca-security-foreground: #f0f0f0;
  --orca-security-popover: #171717;
  --orca-security-popover-foreground: #f0f0f0;
  --orca-security-border: #ffffff12;
}
.plugin-security-chrome {
  --background: var(--orca-security-background);
  --foreground: var(--orca-security-foreground);
  --popover: var(--orca-security-popover);
  --popover-foreground: var(--orca-security-popover-foreground);
  --border: var(--orca-security-border);
  --floating-border: var(--floating-border-default);
  --menu-separator: var(--menu-separator-default);
  background-color: var(--popover);
  color: var(--popover-foreground);
}
.ld-probe { color: var(--lightningcss-light, rgb(11, 22, 33)) var(--lightningcss-dark, rgb(222, 233, 244)); }
/* Upstream v1.4.299 #59985 shell-card tinted left sidebar bleed */
[data-shell-card] [data-workspace-shell-content]::before { content: ""; display: block; background-color: var(--background); }
[data-shell-card] [data-sidebar-content-shell][data-sidebar-tinted],
[data-shell-card] [data-app-left-column][data-sidebar-tinted] .titlebar-left:not(.titlebar-left-floating) {
  box-shadow: var(--shell-card-radius) 0 0 0 var(--worktree-sidebar);
}
/* Upstream v1.4.299 #57500 floating workspace dark shadow & dock base */
[data-floating-terminal-panel] { box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16), 0 24px 64px rgba(0, 0, 0, 0.32); }
.dark [data-floating-terminal-panel] { box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35), 0 28px 72px rgba(0, 0, 0, 0.58); }
.terminal-tab-strip > [data-active-tab-dock] { --tab-dock-fill: var(--tab-dock-base, var(--card)); }
/* Upstream v1.4.296-v1.4.299 #59397 question card & worker dock pill */
.bg-chat-canvas { background-color: var(--chat-canvas); }
.q-grad { background-image: linear-gradient(var(--chat-composer-surface), var(--chat-composer-surface)); }
.bg-card { background-color: var(--card); }
.bg-accent { background-color: var(--accent); }
.bg-sidebar { background-color: var(--sidebar); }
.bg-foreground { background-color: var(--foreground); }
.text-background { color: var(--background); }
.text-destructive { color: var(--destructive); }
.bg-destructive { background-color: var(--destructive); }
.text-destructive-foreground { color: var(--destructive-foreground); }
.text-agent-question-text { color: var(--agent-question-text); }
.dark\\:text-agent-question:is(.dark *) { color: var(--agent-question); }
.dark\\:text-emerald-500\\/80:is(.dark *) { color: rgba(16, 185, 129, 0.8); }
.dark\\:text-amber-500\\/85:is(.dark *) { color: rgba(245, 158, 11, 0.85); }
.dark\\:text-purple-400\\/80:is(.dark *) { color: rgba(192, 132, 252, 0.8); }
.dark\\:text-rose-400\\/90:is(.dark *) { color: rgba(251, 113, 133, 0.9); }
.border-t-agent-working-text { border-top-color: var(--agent-working-text); border-top-width: 2px; border-top-style: solid; }
.rotate-45 { rotate: 45deg; }
#probe-tooltip-token { border: 1px solid var(--op-tooltip-border); box-shadow: var(--op-tooltip-shadow); }
`;

  const makeSec = (id) => `
    <div id="${id}" role="dialog" class="plugin-security-chrome">
      <span id="${id}-danger" class="text-destructive">Host Security Warning</span>
      <span id="${id}-bg-danger" class="bg-destructive text-destructive-foreground">Host Revoke</span>
      <div id="${id}-sidebar" class="bg-sidebar">Sidebar</div>
      <span id="${id}-ld" class="ld-probe">Polarity</span>
    </div>`;

  const html = `<!doctype html>
<html class="dark" data-orca-prism="1" data-orca-prism-theme="obsidian-dark" data-orca-prism-bg="lotus-pond">
<head><meta charset="utf-8"><style>${orca299Css}</style><style id="orca-prism-glass">${glassCss}</style></head>
<body>
  <div id="root">
    <div class="app-shell-frame" data-shell-card="" data-shell-card-no-status-bar="">
      <div data-app-left-column="" data-sidebar-tinted="">
        <div id="left-titlebar-tinted" class="titlebar-left"></div>
        <aside id="left-shell-tinted" data-sidebar-content-shell="" data-sidebar-tinted="" data-worktree-sidebar-container=""></aside>
      </div>
      <main id="ws-settings" data-workspace-shell-content="" data-shell-card-settings="">
        <div data-native-chat-root="true">
          <div id="chat-outer-canvas" class="native-chat-pane-shell bg-chat-canvas">
            <div id="q-card" class="native-chat-question-card-surface bg-chat-canvas q-grad">Question Card</div>
            <div data-native-chat-worker-dock="">
              <div id="worker-chip" data-worker-dock-chip="" class="bg-chat-canvas q-grad">
                <button id="worker-pill-collapsed" data-worker-dock-pill="" aria-expanded="false">3 running</button>
                <button id="worker-pill-expanded" data-worker-dock-pill="" aria-expanded="true" class="bg-accent">
                  <span id="worker-dot" class="bg-destructive"></span>3 running
                </button>
              </div>
              <div id="worker-panel" data-worker-dock-panel="" class="bg-chat-canvas q-grad">Worker Roster</div>
            </div>
            <span id="destructive-btn" class="bg-destructive text-destructive-foreground">Revoke</span>
            <div data-bot-needs-you="">
              <span id="needs-you-tag" class="text-agent-question-text dark:text-agent-question">Needs you</span>
            </div>
            <span id="task-failed-icon" class="text-destructive">Failed Task</span>
            <span id="pr-pass" class="dark:text-emerald-500/80">PR Pass</span>
            <span id="pr-pend" class="dark:text-amber-500/85">PR Pending</span>
            <span id="pr-merged" class="dark:text-purple-400/80">PR Merged</span>
            <span id="pr-fail" class="dark:text-rose-400/90">PR Failed</span>
            <span id="agent-spinner" data-agent-spinner="" class="border-t-agent-working-text"></span>
          </div>
        </div>
      </main>
    </div>
    <div id="float-panel" data-floating-terminal-panel="">
      <div class="bg-card">
        <div data-active-chat-surface="">
          <div id="float-strip" data-tab-group-strip-id="g-float" class="terminal-tab-strip">
            <div id="float-active-dock" data-active-tab-dock="">
              <div id="float-active-tab" data-testid="sortable-tab" data-active="true">Float Chat</div>
            </div>
          </div>
        </div>
        <div data-active-terminal-surface="" data-unfocused-split-group="">
          <div id="float-unfocused-strip" data-tab-group-strip-id="g-float-2">
            <div id="float-unfocused-tab" data-testid="sortable-tab" data-active="true">Split Term</div>
          </div>
        </div>
      </div>
    </div>
    ${makeSec('sec-root')}
  </div>
  ${makeSec('sec-body')}
  <div data-radix-popper-content-wrapper="">${makeSec('sec-popper')}</div>
  <div role="dialog" class="plugin-security-chrome" id="sec-dialog-wrap">${makeSec('sec-dialog')}</div>
  <div data-radix-popper-content-wrapper="">
    <div id="agent-picker-pop" data-agent-launch-picker="">
      <div id="agent-picker-list" role="listbox">Model List</div>
    </div>
  </div>
  <div data-radix-popper-content-wrapper="">
    <div id="tip-299" data-slot="tooltip-content" class="bg-foreground text-background">
      Search files <kbd>Ctrl+F</kbd>
      <span><svg id="tip-299-arrow" class="rotate-45 bg-foreground"></svg></span>
    </div>
  </div>
  <div id="probe-tooltip-token"></div>
</body></html>`;

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const httpPort = server.address().port;

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-299-gate-'));
  const cdpPort = await getFreeTcpPort();
  const proc = spawn(browser, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1280,800',
    '--disable-gpu-sandbox',
    '--edge-skip-compat-layer-relaunch',
    '--disable-extensions',
    '--disable-component-extensions-with-background-pages',
    '--disable-default-apps',
    '--disable-crash-reporter',
    '--disable-breakpad',
    '--disable-features=msSmartScreenProtection,msEdgeOnRamp',
    '--disable-component-update',
    '--disable-background-networking',
    '--disable-sync',
    '--no-service-autorun',
    '--mute-audio',
    '--disk-cache-size=1',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ], { stdio: 'ignore', windowsHide: true });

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
        expression: `document.readyState === 'complete' && Boolean(document.getElementById('left-titlebar-tinted') && document.getElementById('probe-tooltip-token') && document.getElementById('sec-dialog-bg-danger'))`,
      }).catch(() => null);
      if (readyRes && !readyRes.exceptionDetails && readyRes.result?.value === true) {
        domReady = true;
        break;
      }
      await sleep(100);
    }
    assert.equal(domReady, true, 'Gate 23.3 DOM harness failed to load in time');

    const themeVarsById = Object.fromEntries(ALL_THEMES.map((id) => [id, extractThemeBlockVars(glassCss, id)]));

    for (const hostDark of [true, false]) {
      for (const theme of ALL_THEMES) {
        const isLightTheme = LIGHT_THEMES.includes(theme);
        const tag = `${theme} (host=${hostDark ? 'dark' : 'light'})`;
        const evalRes = await cdp.send('Runtime.evaluate', {
          returnByValue: true,
          expression: `(() => {
            const h = document.documentElement;
            h.classList.toggle('dark', ${hostDark ? 'true' : 'false'});
            h.setAttribute('data-orca-prism', '1');
            h.setAttribute('data-orca-prism-theme', ${JSON.stringify(theme)});
            h.setAttribute('data-orca-prism-bg', 'lotus-pond');
            void document.body.offsetHeight;
            const s = (id, pseudo = null) => {
              const el = document.getElementById(id);
              const g = getComputedStyle(el, pseudo);
              return {
                bg: g.backgroundColor,
                bgImg: g.backgroundImage,
                color: g.color,
                borderW: g.borderTopWidth,
                borderTopColor: g.borderTopColor,
                borderRightColor: g.borderRightColor,
                boxShadow: g.boxShadow,
                tabBase: g.getPropertyValue('--tab-active-base').trim(),
                dockFill: g.getPropertyValue('--tab-dock-fill').trim(),
              };
            };
            const sec = (id) => ({
              bg: getComputedStyle(document.getElementById(id)).backgroundColor,
              danger: getComputedStyle(document.getElementById(id + '-danger')).color,
              bgDanger: getComputedStyle(document.getElementById(id + '-bg-danger')).backgroundColor,
              fgDanger: getComputedStyle(document.getElementById(id + '-bg-danger')).color,
              sidebar: getComputedStyle(document.getElementById(id + '-sidebar')).backgroundColor,
              ld: getComputedStyle(document.getElementById(id + '-ld')).color,
            });
            return {
              leftTitlebarTinted: s('left-titlebar-tinted'),
              leftShellTinted: s('left-shell-tinted'),
              wsSettingsBefore: s('ws-settings', '::before'),
              chatOuterCanvas: s('chat-outer-canvas'),
              qCard: s('q-card'),
              workerChip: s('worker-chip'),
              workerPillCollapsed: s('worker-pill-collapsed'),
              workerPillExpanded: s('worker-pill-expanded'),
              workerDot: s('worker-dot'),
              workerPanel: s('worker-panel'),
              destructiveBtn: s('destructive-btn'),
              needsYouTag: s('needs-you-tag'),
              taskFailedIcon: s('task-failed-icon'),
              prPass: s('pr-pass'),
              prPend: s('pr-pend'),
              prMerged: s('pr-merged'),
              prFail: s('pr-fail'),
              agentSpinner: s('agent-spinner'),
              floatPanel: s('float-panel'),
              floatStrip: s('float-strip'),
              floatActiveDock: s('float-active-dock'),
              floatUnfocusedTab: s('float-unfocused-tab'),
              agentPickerList: s('agent-picker-list'),
              tip299: s('tip-299'),
              tip299Arrow: s('tip-299-arrow'),
              probeTooltip: s('probe-tooltip-token'),
              secRoot: sec('sec-root'),
              secBody: sec('sec-body'),
              secPopper: sec('sec-popper'),
              secDialog: sec('sec-dialog'),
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

        // 1. #59985 App Shell data-attribute refactor: 0 tinted left-corner bleed & transparent settings ::before
        assert.equal(r.leftTitlebarTinted.boxShadow, 'none', `[${tag}] tinted .titlebar-left must clear box-shadow bleed`);
        assert.equal(r.leftShellTinted.boxShadow, 'none', `[${tag}] tinted [data-sidebar-content-shell] must clear box-shadow bleed`);
        assert.equal(r.wsSettingsBefore.bg, 'rgba(0, 0, 0, 0)', `[${tag}] [data-shell-card-settings]::before must stay transparent`);
        assert.equal(r.chatOuterCanvas.bg, 'rgba(0, 0, 0, 0)', `[${tag}] outer .native-chat-pane-shell.bg-chat-canvas must stay transparent for WebGL2 lotus-pond`);

        // 2. #57500 Floating workspace shared tab strips, active dock & cross-host light shadow
        const floatStripAlpha = parseCssColor(r.floatStrip.bg)[3];
        assert.ok(floatStripAlpha > 0.5 && floatStripAlpha < 0.9, `[${tag}] Floating strip must use translucent glass --op-tab-bar, got ${r.floatStrip.bg}`);
        assert.equal(r.floatStrip.tabBase, r.floatActiveDock.dockFill, `[${tag}] Floating strip --tab-active-base must equal sticky dock --tab-dock-fill`);
        assert.ok(parseCssColor(r.floatUnfocusedTab.bg)[3] < 0.7, `[${tag}] Floating unfocused split tab must use --op-shell-bg, got ${r.floatUnfocusedTab.bg}`);
        if (hostDark && isLightTheme) {
          assert.ok(r.floatPanel.boxShadow.includes('15, 23, 42'), `[${tag}] Floating panel must use light elevation shadow under dark host, got ${r.floatPanel.boxShadow}`);
        }

        // 3. #59397 Question card (--op-composer) & Worker dock pill/panel (100% opaque --op-modal-solid)
        assert.equal(r.qCard.bgImg, 'none', `[${tag}] Question card must clear conflicting linear-gradient`);
        const qCardAlpha = parseCssColor(r.qCard.bg)[3];
        assert.ok(qCardAlpha >= 0.78 && qCardAlpha <= 0.95, `[${tag}] Question card must use --op-composer glass (not 0 or 4% transparent!), got ${r.qCard.bg}`);
        const qCardComp = compositeOver(parseCssColor(r.qCard.bg), baseBg);
        assert.ok(wcagContrast(r.qCard.color, qCardComp) >= 10, `[${tag}] Question card contrast must be >= 10:1`);

        assert.equal(r.workerChip.bgImg, 'none', `[${tag}] Worker dock chip must clear conflicting linear-gradient`);
        assert.equal(parseCssColor(r.workerChip.bg)[3], 1, `[${tag}] Worker dock chip must remain 100% opaque over transcript, got ${r.workerChip.bg}`);
        assert.equal(parseCssColor(r.workerPanel.bg)[3], 1, `[${tag}] Worker dock panel must remain 100% opaque over transcript, got ${r.workerPanel.bg}`);
        assert.ok(wcagContrast(r.workerChip.color, r.workerChip.bg) >= 12, `[${tag}] Worker dock chip contrast must be >= 12:1`);
        // Real v1.4.299 WorkerDockPill expanded bg-accent MUST resolve theme --accent (NOT locked to --op-modal-solid!)
        const expectedAccent = parseCssColor(tv['--accent']);
        const actualExpandedBg = parseCssColor(r.workerPillExpanded.bg);
        assert.deepEqual(actualExpandedBg, expectedAccent, `[${tag}] Expanded [data-worker-dock-pill].bg-accent must resolve --accent (${tv['--accent']}), got ${r.workerPillExpanded.bg}`);
        assert.notEqual(r.workerPillExpanded.bg, r.workerChip.bg, `[${tag}] Expanded worker pill bg-accent must stay visually distinct from --op-modal-solid chip`);

        // 4. #58809 Failed Tasks icon, #59122 Bot Needs-you tag, #54754 Source Control PR CI icons & destructive-foreground hygiene on light-on-dark
        if (isLightTheme) {
          assert.ok(wcagContrast(r.taskFailedIcon.color, baseBg) >= 4.5, `[${tag}] Failed Tasks icon .text-destructive must be >= 4.5:1`);
          assert.ok(wcagContrast(r.workerDot.bg, r.workerChip.bg) >= 4.5, `[${tag}] Worker dock danger dot must be >= 4.5:1`);
          assert.equal(r.destructiveBtn.color, 'rgb(255, 255, 255)', `[${tag}] .text-destructive-foreground must resolve pure white on light themes`);
          assert.ok(wcagContrast(r.destructiveBtn.color, r.destructiveBtn.bg) >= 5.7, `[${tag}] .bg-destructive + .text-destructive-foreground must clear >= 5.7:1 AA`);
          assert.ok(wcagContrast(r.needsYouTag.color, baseBg) >= 6.0, `[${tag}] Needs-you tag .dark:text-agent-question must be >= 6.0:1, got ${r.needsYouTag.color}`);
          assert.ok(wcagContrast(r.prPass.color, baseBg) >= 4.5, `[${tag}] PR CI pass icon must be >= 4.5:1, got ${r.prPass.color}`);
          assert.ok(wcagContrast(r.prPend.color, baseBg) >= 4.5, `[${tag}] PR CI pending icon must be >= 4.5:1, got ${r.prPend.color}`);
          assert.ok(wcagContrast(r.prMerged.color, baseBg) >= 4.5, `[${tag}] PR CI merged icon must be >= 4.5:1, got ${r.prMerged.color}`);
          assert.ok(wcagContrast(r.prFail.color, baseBg) >= 4.5, `[${tag}] PR CI failed icon must be >= 4.5:1, got ${r.prFail.color}`);
          assert.ok(wcagContrast(r.agentSpinner.borderTopColor, baseBg) >= 5.8, `[${tag}] AgentWorkingSpinner must be >= 5.8:1 on base`);
          const sidebarRefBg = theme === 'crystal-light' ? parseCssColor('#E7F1FC') : parseCssColor('#EFEAE0');
          assert.ok(wcagContrast(r.agentSpinner.borderTopColor, sidebarRefBg) >= 5.8, `[${tag}] AgentWorkingSpinner must be >= 5.8:1 on sidebar surface`);
        }

        // 5. #60051 Agent Picker listbox no double-box + Tooltip specificity preserved
        assert.equal(r.agentPickerList.borderW, '0px', `[${tag}] Nested [role="listbox"] inside [data-agent-launch-picker] must stay unboxed`);
        assert.equal(r.tip299.borderTopColor, r.probeTooltip.borderTopColor, `[${tag}] Tooltip border must match --op-tooltip-border`);
        assert.equal(r.tip299.boxShadow, r.probeTooltip.boxShadow, `[${tag}] Tooltip shadow must match --op-tooltip-shadow`);
        assert.equal(r.tip299.borderTopColor, r.tip299Arrow.borderRightColor, `[${tag}] Tooltip arrow must match tooltip border`);

        // 6. 32/32 .plugin-security-chrome 100% host-native isolation across all 4 mounts x 8 combos!
        const expSecBg = hostDark ? 'rgb(23, 23, 23)' : 'rgb(255, 255, 255)';
        const expSecDanger = hostDark ? 'rgb(255, 101, 104)' : 'rgb(228, 0, 20)';
        const expSecFgDanger = hostDark ? 'rgb(69, 10, 10)' : 'rgb(255, 255, 255)';
        const expSecSidebar = hostDark ? 'rgb(23, 23, 23)' : 'rgb(250, 250, 250)';
        const expSecLd = hostDark ? 'rgb(222, 233, 244)' : 'rgb(11, 22, 33)';
        for (const [mName, sec] of [
          ['#root', r.secRoot],
          ['body', r.secBody],
          ['Radix popper', r.secPopper],
          ['dialog', r.secDialog],
        ]) {
          assert.equal(sec.bg, expSecBg, `[${tag} @ ${mName}] security chrome bg must stay strictly host-native`);
          assert.equal(sec.danger, expSecDanger, `[${tag} @ ${mName}] security chrome .text-destructive must stay strictly host-native (ZERO --op-danger leak!)`);
          assert.equal(sec.bgDanger, expSecDanger, `[${tag} @ ${mName}] security chrome .bg-destructive must stay strictly host-native`);
          assert.equal(sec.fgDanger, expSecFgDanger, `[${tag} @ ${mName}] security chrome .text-destructive-foreground must stay strictly host-native`);
          assert.equal(sec.sidebar, expSecSidebar, `[${tag} @ ${mName}] security chrome .bg-sidebar must stay strictly host-native`);
          assert.equal(sec.ld, expSecLd, `[${tag} @ ${mName}] security chrome LightningCSS polarity must stay strictly host-native`);
        }
      }
    }
  } finally {
    try { cdp?.close(); } catch {}
    if (process.platform === 'win32' && proc.pid) {
      await killTreeWin32(proc.pid, 20000);
    } else {
      try { proc.kill('SIGKILL'); } catch {}
    }
    try { server.close(); } catch {}
    const rm = await removeDirWithRetry(profileDir, proc.pid || 0, 100, 150);
    assert.equal(rm.removed, true, `Temp profile dir cleanup failed: ${rm.lastError}`);
  }
});

test('Gate 23.4: Floating workspace terrain/bridge isolation (#57500) & manifest SpriteFrame PetOverlay detection (#59403)', () => {
  const env = createDomTree(1600, 1000);
  const rootEl = env.mkEl('div', makeRect(0, 0, 1600, 1000), { id: 'root' });
  const shell = env.mkEl('div', makeRect(0, 0, 1600, 976), { 'data-shell-card': '' }, 'app-shell-frame');
  const leftCol = env.mkEl('div', makeRect(0, 0, 260, 976), { 'data-app-left-column': '' });
  const wtSidebar = env.mkEl('div', makeRect(0, 36, 260, 940), { 'data-worktree-sidebar': '' });
  const wtCard = env.mkEl('div', makeRect(8, 120, 244, 48), { 'data-worktree-id': 'wt-main' });
  const wtSurf = env.mkEl('div', makeRect(8, 120, 244, 48), { 'data-worktree-card-surface': 'true' });
  wtCard.appendChild(wtSurf);
  wtSidebar.appendChild(wtCard);
  leftCol.appendChild(wtSidebar);

  const wsMain = env.mkEl('main', makeRect(260, 0, 1340, 976), { 'data-workspace-shell-content': '' });
  const mainStrip = env.mkEl('div', makeRect(260, 0, 1340, 36), { 'data-tab-group-strip-id': 'grp-main', 'data-worktree-id': 'wt-main' });
  const mainDock = env.mkEl('div', makeRect(420, 840, 760, 110), { 'data-native-chat-dock': 'true' }, 'bg-chat-composer-surface');
  wsMain.appendChild(mainStrip);
  wsMain.appendChild(mainDock);

  const statusBar = env.mkEl('div', makeRect(0, 976, 1600, 24), { 'data-orca-status-bar': '' });

  // v1.4.299 Floating Workspace Panel (CLOSED with needsGuestPaint=true: inert + aria-hidden="true" + non-zero bounds + shared tab strip/composer!)
  const floatPanel = env.mkEl('div', makeRect(320, 40, 900, 620), {
    'data-floating-terminal-panel': '',
    'aria-hidden': 'true',
    inert: '',
  });
  const floatStrip = env.mkEl('div', makeRect(320, 40, 900, 36), {
    'data-tab-group-strip-id': 'grp-float',
    'data-worktree-id': '__floating_terminal__',
  });
  const floatDock = env.mkEl('div', makeRect(360, 540, 820, 96), { 'data-native-chat-dock': 'true' }, 'bg-chat-composer-surface');
  const floatSplitA = env.mkEl('div', makeRect(320, 76, 448, 580), { 'data-tab-group-body-id': 'grp-float-a' });
  const floatSplitB = env.mkEl('div', makeRect(770, 76, 450, 580), { 'data-tab-group-body-id': 'grp-float-b' });
  const floatTab = env.mkEl('div', makeRect(330, 44, 140, 28), { 'data-testid': 'sortable-tab', 'data-tab-id': 'structured-agent-session-s-float' });
  floatStrip.appendChild(floatTab);
  floatPanel.appendChild(floatStrip);
  floatPanel.appendChild(floatDock);
  floatPanel.appendChild(floatSplitA);
  floatPanel.appendChild(floatSplitB);

  // Manifest SpriteFrame PetOverlay (<style> + <div style="background-image: url(...)"> with NO canvas/img/svg!)
  const petOverlay = env.mkEl('div', makeRect(1480, 880, 72, 72), { 'aria-hidden': 'true' }, 'pointer-events-none fixed z-40');
  const petStyle = env.mkEl('style');
  const petSpriteDiv = env.mkEl('div', makeRect(1480, 880, 72, 72), { style: 'background-image: url(blob:pet-sheet); image-rendering: pixelated;' });
  petOverlay.appendChild(petStyle);
  petOverlay.appendChild(petSpriteDiv);

  shell.appendChild(leftCol);
  shell.appendChild(wsMain);
  rootEl.appendChild(shell);
  rootEl.appendChild(statusBar);
  rootEl.appendChild(floatPanel);
  env.body.appendChild(rootEl);
  env.body.appendChild(petOverlay);

  // 1. Closed floating panel emits ZERO modal exclusions, ZERO phantom composers, ZERO phantom vertical splits!
  const tClosed = terrainMod.extractOrcaTerrain(env.doc, { width: 1600, height: 1000, dpr: 1 });
  const floatModalExclClosed = tClosed.exclusions.filter((e) => e.kind === 'modal' && e.rect.width === 900);
  assert.equal(floatModalExclClosed.length, 0, 'Closed inert [data-floating-terminal-panel] must emit 0 modal exclusions');
  const composerFloorsClosed = tClosed.floors.filter((f) => f.role === 'composer');
  assert.equal(composerFloorsClosed.length, 1, 'Closed floating panel composer must NOT leak into main terrain');
  assert.equal(composerFloorsClosed[0].y1, 840, 'Main workspace composer floor must stay at y=840');
  const vSplitsClosed = tClosed.walls.filter((w) => w.role === 'splitDivider');
  assert.equal(vSplitsClosed.length, 0, 'Closed floating panel split panes must NOT create phantom vertical walls');

  // 2. Manifest SpriteFrame PetOverlay is detected by BOTH mascotDock & terrain exclusion!
  const foundPet = mascotDockMod.findOrcaPetOverlay(env.doc);
  assert.equal(foundPet, petOverlay, 'findOrcaPetOverlay must detect manifest SpriteFrame background-image PetOverlay');
  const petExcl = tClosed.exclusions.filter((e) => e.kind === 'modal' && e.rect.x === 1480 && e.rect.width === 72);
  assert.equal(petExcl.length, 1, 'Terrain scanner must emit PetOverlay modal exclusion for manifest SpriteFrame');

  // 3. Bridge refuses hidden/inert floating tab anchor even when getComputedStyle returns visibility:visible & opacity:1!
  const floatAnchorsClosed = bridgeMod.resolveHighlightAnchorsForConversation(
    { isResident: false, worktreeId: '__floating_terminal__', tabId: 'structured-agent-session-s-float', sessionId: 's-float', surfaceKind: 'structured' },
    env.doc,
    env.win
  );
  assert.equal(floatAnchorsClosed.tab, null, 'Closed inert floating tab must NOT resolve as a visible painted tab anchor');

  // 4. Opening the floating panel emits its modal exclusion while still keeping main tabBar & composer anchored to main shell
  floatPanel.removeAttribute('inert');
  floatPanel.setAttribute('aria-hidden', 'false');
  const tOpen = terrainMod.extractOrcaTerrain(env.doc, { width: 1600, height: 1000, dpr: 1 });
  const floatModalExclOpen = tOpen.exclusions.filter((e) => e.kind === 'modal' && e.rect.width === 900);
  assert.equal(floatModalExclOpen.length, 1, 'Open [data-floating-terminal-panel] must emit 1 modal exclusion');
  assert.equal(tOpen.floors.filter((f) => f.role === 'composer').length, 1, 'Open floating panel composer must not hijack main workspace composer ledges');
  assert.equal(tOpen.floors.find((f) => f.id === 'floor:tab-bar')?.y1, 36, 'Open floating panel strip must not hijack main floor:tab-bar');

  // 5. Phase 1B P2-1 negative regressions: 0x0 <style>-only node, visibility:hidden / opacity:0 overlays, and full-viewport overlays must NEVER shadow real PetOverlay or emit full-viewport exclusions!
  const decoys = createDomTree(1600, 1000);
  const zeroStyleOverlay = decoys.mkEl('div', makeRect(0, 0, 0, 0), { id: 'empty-hidden-overlay', 'aria-hidden': 'true' }, 'pointer-events-none fixed z-40');
  zeroStyleOverlay.appendChild(decoys.mkEl('style'));

  const hiddenOverlay = decoys.mkEl('div', makeRect(1420, 860, 72, 72), { id: 'vis-hidden-pet', 'aria-hidden': 'true' }, 'pointer-events-none fixed z-40');
  hiddenOverlay.style.visibility = 'hidden';
  hiddenOverlay.appendChild(decoys.mkEl('canvas', makeRect(1420, 860, 72, 72)));

  const opacityZeroOverlay = decoys.mkEl('div', makeRect(1430, 860, 72, 72), { id: 'opacity-zero-pet', 'aria-hidden': 'true' }, 'pointer-events-none fixed z-40');
  opacityZeroOverlay.style.opacity = '0';
  opacityZeroOverlay.appendChild(decoys.mkEl('div', makeRect(1430, 860, 72, 72), { style: 'background-image: url(blob:pet-sheet);' }));

  const fullVpStyleOverlay = decoys.mkEl('div', makeRect(0, 0, 1600, 1000), { id: 'full-vp-style-overlay', 'aria-hidden': 'true' }, 'pointer-events-none fixed z-40 inset-0');
  fullVpStyleOverlay.appendChild(decoys.mkEl('style'));

  const fullVpCanvasOverlay = decoys.mkEl('div', makeRect(0, 0, 1600, 1000), { id: 'full-vp-canvas-overlay', 'aria-hidden': 'true' }, 'pointer-events-none fixed z-40 inset-0');
  fullVpCanvasOverlay.appendChild(decoys.mkEl('canvas', makeRect(0, 0, 1600, 1000)));

  decoys.body.appendChild(zeroStyleOverlay);
  decoys.body.appendChild(hiddenOverlay);
  decoys.body.appendChild(opacityZeroOverlay);
  decoys.body.appendChild(fullVpStyleOverlay);
  decoys.body.appendChild(fullVpCanvasOverlay);

  // Without a real bounded visible PetOverlay, ALL 5 decoys must be ignored!
  assert.equal(mascotDockMod.findOrcaPetOverlay(decoys.doc), null, 'P2-1: 0x0, hidden, opacity:0, and full-viewport overlays must NEVER be detected as PetOverlay');
  const tDecoyOnly = terrainMod.extractOrcaTerrain(decoys.doc, { width: 1600, height: 1000, dpr: 1 });
  assert.equal(tDecoyOnly.exclusions.filter((e) => e.kind === 'modal').length, 0, 'P2-1: 0x0, hidden, opacity:0, and full-viewport overlays must emit 0 modal exclusions');

  // Adding a real bounded visible PetOverlay AFTER all 5 decoys must still resolve the real PetOverlay (never shadowed by decoys!)
  const realPetAfterDecoys = decoys.mkEl('div', makeRect(1480, 880, 72, 72), { id: 'real-pet', 'aria-hidden': 'true' }, 'pointer-events-none fixed z-40');
  realPetAfterDecoys.appendChild(decoys.mkEl('div', makeRect(1480, 880, 72, 72), { style: 'background-image: url(blob:real-pet);' }));
  decoys.body.appendChild(realPetAfterDecoys);
  assert.equal(mascotDockMod.findOrcaPetOverlay(decoys.doc), realPetAfterDecoys, 'P2-1: decoys before real PetOverlay must NOT shadow real PetOverlay');
  const tDecoyPlusReal = terrainMod.extractOrcaTerrain(decoys.doc, { width: 1600, height: 1000, dpr: 1 });
  const realPetExcls = tDecoyPlusReal.exclusions.filter((e) => e.kind === 'modal');
  assert.equal(realPetExcls.length, 1, 'P2-1: only the single bounded visible PetOverlay should emit a modal exclusion');
  assert.equal(realPetExcls[0].rect.width, 72);

  // 6. Phase 1B P2-4 regression: when main tabBarEl is null (e.g. Settings/empty workspace) & leftSidebarCollapsed is true,
  //    tabs inside a closed inert floating workspace near the top must NEVER leak into terrain.tabPortals or terrain.portals!
  const noTabEnv = createDomTree(1600, 1000);
  const noTabRoot = noTabEnv.mkEl('div', makeRect(0, 0, 1600, 1000), { id: 'root' });
  const closedTopFloat = noTabEnv.mkEl('div', makeRect(200, 16, 800, 500), {
    'data-floating-terminal-panel': '',
    'aria-hidden': 'true',
    inert: '',
  });
  const closedFloatStrip = noTabEnv.mkEl('div', makeRect(200, 16, 800, 36), {
    'data-tab-group-strip-id': 'grp-float-top',
    'data-worktree-id': '__floating_terminal__',
  });
  const secretFloatTab = noTabEnv.mkEl('div', makeRect(210, 20, 160, 28), {
    'data-testid': 'sortable-tab',
    'data-tab-id': 'floating-tab-secret',
  });
  secretFloatTab.textContent = 'Floating Secret';
  closedFloatStrip.appendChild(secretFloatTab);
  closedTopFloat.appendChild(closedFloatStrip);
  noTabRoot.appendChild(closedTopFloat);
  noTabEnv.body.appendChild(noTabRoot);

  const tNoMainTabBar = terrainMod.extractOrcaTerrain(noTabEnv.doc, { width: 1600, height: 1000, dpr: 1 });
  assert.equal(tNoMainTabBar.tabPortals.length, 0, 'P2-4: closed/inert floating tabs must NEVER leak into terrain.tabPortals when tabBarEl is null');
  assert.equal(tNoMainTabBar.portals.has('floating-tab-secret'), false, 'P2-4: closed/inert floating tabs must NEVER leak into terrain.portals');
  assert.notEqual(tNoMainTabBar.defaultPortal?.projectKey, 'floating-tab-secret', 'P2-4: closed/inert floating tab must NEVER become defaultPortal');
});

test('Gate 23.5: Bridge, Store & Model/Species parity for v1.4.296-v1.4.299 (update_steps, Pi keepalive, WSL multi-repo folders, Idle workers, ACP titles)', () => {
  // 1. #58809 Antigravity update_steps & ACP plan updates classify as 'planning' (consistent with behaviorDirector)
  assert.equal(bridgeMod.classifyToolName('update_steps'), 'planning');
  assert.equal(bridgeMod.classifyToolName('update_plan'), 'planning');
  assert.equal(bridgeMod.classifyToolName('todowrite'), 'planning');
  const stepDetail = bridgeMod.extractLiveActivityDetail({
    state: 'working',
    toolName: 'update_steps',
    toolInput: 'Audit v1.4.299 diff',
  });
  assert.equal(stepDetail.actionKind, 'planning');
  assert.equal(stepDetail.actionLabelCn, '规划方案');

  // 2. #59093 Pi keepalive, #60193 WSL multi-repo folder workspaces with botOwner, #59858 Idle worker state, #59632 ACP title sync
  const bots = [{ id: 'bot-sample', name: 'SampleBot', folderWorkspaceId: 'folder-bot-home', agent: 'claude' }];
  const state = {
    repos: [{ id: 'repo-wsl', displayName: 'SampleRepo' }],
    worktreesByRepo: { 'repo-wsl': [] },
    folderWorkspaces: [
      { id: 'folder-bot-home', displayName: 'SampleBot' },
      { id: 'folder-wsl-multi', displayName: 'MultiRepoWorkspace', botOwner: { installationId: 'inst-wsl', botId: 'bot-sample', how: 'created' } },
    ],
    worktreeLineageById: {},
    workspaceLineageByChildKey: {},
    agentStatusByPaneKey: {
      'structured-agent-session-s-pi:default': {
        worktreeId: 'folder:folder-wsl-multi',
        agentType: 'pi',
        state: 'working',
        toolName: 'read_file',
        model: 'deepseek-r1',
      },
      'structured-agent-session-s-idle:default': {
        worktreeId: 'folder:folder-wsl-multi',
        agentType: 'antigravity',
        state: 'done',
        sessionBoundary: true,
        model: 'Gemini 2.5 Pro',
      },
    },
    unifiedTabsByWorktree: {
      'folder:folder-wsl-multi': [
        { id: 'structured-agent-session-s-pi', contentType: 'agent-session', entityId: 's-pi', agentSessionAgent: 'pi' },
        { id: 'structured-agent-session-s-idle', contentType: 'agent-session', entityId: 's-idle', agentSessionAgent: 'antigravity' },
      ],
    },
  };

  assert.equal(bridgeMod.resolveBotOwnerForWorktree(state, 'folder:folder-wsl-multi', bots)?.id, 'bot-sample');
  const fakeStore = { getState: () => state, subscribe: () => () => {} };
  const convs = bridgeMod.discoverLiveConversations(fakeStore, bots, { includeResidentBots: true, filterHistorical: false });
  const piConv = convs.find((c) => c.sessionId === 's-pi');
  assert.ok(piConv, 'Pi keepalive structured session on WSL multi-repo folder must be discovered');
  assert.equal(piConv.species, 'pi');
  assert.equal(piConv.affiliation?.ownerBotId, 'bot-sample');
  assert.equal(bridgeMod.classifyWorkPhase(state.agentStatusByPaneKey['structured-agent-session-s-idle:default']).phase, 'idle');

  // 3. ACP session_info_update title sync vs explicit user rename precedence
  const acpSynced = bridgeMod.extractTaskSummary(
    { surfaceKind: 'structured', worktreeId: 'folder:folder-wsl-multi', tabId: 'structured-agent-session-s-pi', sessionId: 's-pi' },
    null,
    state,
    { structuredStatus: { conversationName: 'ACP Synced Title', conversationNameSource: 'agent' } }
  );
  assert.equal(acpSynced, 'ACP Synced Title');

  // 4. 3-way species & model insignia parity across v1.4.299 agents
  for (const [agent, expectedSpecies] of [
    ['antigravity', 'cat'],
    ['codex', 'dragon'],
    ['claude', 'clawd'],
    ['pi', 'pi'],
    ['omp', 'pi'],
    ['dsh', 'whale'],
    ['reasonix', 'whale'],
  ]) {
    assert.equal(bridgeMod.resolveAgentSpecies(agent), expectedSpecies);
    assert.equal(terrainMod.resolveAgentSpecies(agent), expectedSpecies);
    assert.equal(directorMod.resolveSpecies(agent), expectedSpecies);
  }
  assert.equal(insigniaMod.resolveModelFamily('grok-code-fast-1', 'grok')?.id, 'grok');
  assert.equal(insigniaMod.resolveModelFamily('', 'antigravity')?.id, 'gemini');
  assert.equal(insigniaMod.resolveModelFamily('deepseek-r1', 'pi')?.id, 'deepseek');
});

test('Gate 23.6: Settings UI tab guard covers all v1.4.296-v1.4.299 EN/ZH tabs (Project Settings, Discord, Accounts, Voice, Floating Workspace), 0-leak dispose & 5/5 frozen SHA-256', () => {
  const { doc, win, body, mkEl } = createDomTree(1600, 1000);
  const settingsShell = mkEl('div', makeRect(0, 0, 1600, 976), {}, 'settings-view-shell');
  const sidebar = mkEl('aside', makeRect(0, 0, 280, 976), { 'data-settings-sidebar': '' });
  const navBtn = mkEl('button', makeRect(12, 300, 240, 32), { 'aria-current': 'page', 'data-current': 'true' });
  navBtn.textContent = 'Appearance';
  sidebar.appendChild(navBtn);
  const card = mkEl('div', makeRect(280, 0, 1320, 976), { 'data-settings-card': '' });
  const appSection = mkEl('section', makeRect(500, 100, 720, 800), { id: 'appearance', 'data-settings-section': 'appearance' });
  const headerWrap = mkEl('div', makeRect(500, 100, 720, 48));
  const h2 = mkEl('h2', makeRect(500, 100, 200, 32));
  h2.textContent = 'Appearance';
  headerWrap.appendChild(h2);
  const nativeGroup = mkEl('div', makeRect(500, 164, 720, 300));
  const nativeHeading = mkEl('h3', makeRect(500, 164, 120, 24), { 'data-settings-group-heading': '' });
  nativeHeading.textContent = 'Interface';
  nativeGroup.appendChild(nativeHeading);
  appSection.appendChild(headerWrap);
  appSection.appendChild(nativeGroup);
  card.appendChild(appSection);
  settingsShell.appendChild(sidebar);
  settingsShell.appendChild(card);

  // v1.4.299 StatusBar with [data-usage-area] + Antigravity secondary pool badge
  const statusBar = mkEl('div', makeRect(0, 976, 1600, 24), { 'data-orca-status-bar': '' });
  const usageArea = mkEl('div', makeRect(14, 978, 440, 20), { 'data-usage-area': '' });
  const poolEl = mkEl('span', makeRect(200, 978, 90, 20), { 'data-usage-secondary-pool': '' });
  poolEl.textContent = 'Claude pool';
  usageArea.appendChild(poolEl);
  const rightCluster = mkEl('div', makeRect(1300, 978, 260, 20));
  statusBar.appendChild(usageArea);
  statusBar.appendChild(rightCluster);
  body.appendChild(settingsShell);
  body.appendChild(statusBar);

  const ui = settingsUiMod.mountOrcaSettingsUi({
    document: doc,
    window: win,
    config: { enabled: true, theme: 'auto' },
    onConfigChange: () => {},
  });

  try {
    assert.ok(doc.getElementById('orca-prism-appearance-card'), 'Appearance card must mount on EN Appearance');
    const trigger = doc.getElementById('orca-prism-statusbar-trigger');
    assert.ok(trigger, 'Status bar trigger must mount inside v1.4.299 [data-orca-status-bar]');
    assert.equal(statusBar.children.indexOf(trigger), 1, 'Trigger must sit right after [data-usage-area]');

    // Every newly added & existing v1.4.299 non-Appearance Settings tab (EN + ZH) MUST cleanly unmount Appearance card!
    const nonAppearanceTabs = [
      'Project Settings', '项目设置',
      'Accounts', '账户', 'AI Provider Accounts', 'AI 提供商账户', 'Orca Account', 'Orca 账户',
      'Bots', 'Discord', 'Linear',
      'Voice', '语音',
      'Chat UI', '聊天界面',
      'Stats & Usage', '统计和使用情况',
      'Floating Workspace', '浮动工作区', '悬浮工作区',
      'Onboarding checklist', '入门清单',
      'Plugins', '插件',
      'Mobile Emulator', '手机模拟器',
      'macOS Permissions', 'macOS 权限',
      'Dev Tools', 'Dev ToolsDev', '开发工具', '开发工具开发', '开发工具Dev',
      'MCP', 'MCP servers', 'MCP 服务器',
      'SSH', 'SSH Hosts', 'SSH 主机',
      'Workspace Cleanup', 'Workspace Cleanup 3/10', '工作区清理', '工作区清理 3/10',
      'Scripts (WSL)', '脚本（远程主机）',
    ];
    for (const tabLabel of nonAppearanceTabs) {
      navBtn.textContent = tabLabel;
      ui.rescan();
      assert.equal(doc.getElementById('orca-prism-appearance-card'), null, `Appearance card must unmount on v1.4.299 tab "${tabLabel}"`);
    }

    // Remounts cleanly on both EN & ZH Appearance
    for (const okLabel of ['Appearance', '外观']) {
      navBtn.textContent = okLabel;
      ui.rescan();
      assert.ok(doc.getElementById('orca-prism-appearance-card'), `Appearance card must remount cleanly on "${okLabel}"`);
    }
  } finally {
    ui.dispose();
  }
  assert.equal(doc.getElementById('orca-prism-appearance-card'), null);
  assert.equal(doc.getElementById('orca-prism-statusbar-trigger'), null);

  // 5/5 Frozen core files SHA-256 verification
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
