// Gate 25: Multi-Version Orca Desktop v1.4.287-v1.4.304 Compatibility Regression Suite
// Covers:
// - @pierre/highlights dual-var (.orca-hl) beating deferred lazy feature CSS (#61666/#61295)
// - @pierre/highlights single-theme inline color remapping (dark-plus 16 colors <-> light-plus 18 colors,
//   both Chromium rgb() & ProseMirror #hex + [data-native-chat-scheme]) (#61308/#61624)
// - Symmetric color-scheme & LightningCSS polarity for @pierre/diffs Shadow DOM (#61362)
// - Collapsed-sidebar below-header shell card ([data-shell-card-below-header], [data-shell-top-strip],
//   [data-teammate-viewing-row]), inline tab rename ([data-tab-rename-input="true"]),
//   right sidebar column ([data-right-sidebar-panel-column]) (#61348/#61050/#60182)
// - Mid-chat agent switching (#56200), per-bot model/effort live sync (#62029/#62387/#62382),
//   released botOwner guard (#61113), terminal auto account switch (#61080/#59801/#61644),
//   quiet bot side-chat auto-close (#60211/#61315/#62410)
// - New species/insignia mappings (dsb -> whale/deepseek, bigmodel -> glm #61383)
// - Terrain physics ([data-right-sidebar-panel-column] wall, [data-client-hosted-browser-overlays] exclusion #60974)
// - Settings lazy <Suspense> mount (#61569) & left/right PluginStatusBarItems placement (#61193)
// - Strict 32/32 .plugin-security-chrome host-native isolation & 5/5 frozen core SHA-256 verification.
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
const lifecycleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-lifecycle-fsm.js'));
const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));
const settingsUiMod = require(path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const orcaCdp = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));

const GLASS_CSS_PATH = path.join(ROOT, 'src', 'runtime', 'orca-glass.css');
const PKG_JSON_PATH = path.join(ROOT, 'package.json');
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

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

const SIBLING_GATE_BROWSER_PREFIXES = [
  'orca-issue1-gate-',
  'orca-item41-blink-',
  'orca-item41-scroll-',
  'orca-light-gate-',
  'orca-lotus-edge-gate-',
  'orca-lotus-s3b-gate-',
  'orca-295-gate-',
  'orca-299-gate-',
  'orca-301-gate-',
  'orca-gate60-',
  'orca-gate63-',
];

function countActiveSiblingGateBrowsers() {
  const tmpDir = os.tmpdir();
  const now = Date.now();
  let active = 0;
  try {
    for (const name of fs.readdirSync(tmpDir)) {
      if (!SIBLING_GATE_BROWSER_PREFIXES.some((p) => name.startsWith(p))) continue;
      const full = path.join(tmpDir, name);
      try {
        const st = fs.statSync(full);
        if (!st.isDirectory()) continue;
        const lockFile = path.join(full, 'lockfile');
        if (fs.existsSync(lockFile)) {
          try {
            const fd = fs.openSync(lockFile, 'r+');
            fs.closeSync(fd);
          } catch (err) {
            if (err && (err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES')) {
              active += 1;
              continue;
            }
          }
        }
        if (now - st.birthtimeMs < 15000 || now - st.mtimeMs < 15000) active += 1;
      } catch {}
    }
  } catch {}
  return active;
}

async function acquireBrowserSlot(slotTag = 'orca-prism-blink-slot', maxSlots = 1, timeoutMs = 60000) {
  const lockDir = path.join(os.tmpdir(), 'orca-prism-gate-locks');
  fs.mkdirSync(lockDir, { recursive: true });
  const deadline = Date.now() + timeoutMs;
  const siblingWaitDeadline = Date.now() + Math.min(25000, timeoutMs);
  while (Date.now() < deadline) {
    if (Date.now() < siblingWaitDeadline && countActiveSiblingGateBrowsers() > 0) {
      await sleep(200);
      continue;
    }
    try { fs.mkdirSync(lockDir, { recursive: true }); } catch {}
    for (let slot = 0; slot < maxSlots; slot += 1) {
      const lockPath = path.join(lockDir, `${slotTag}-${slot}.lock`);
      try {
        const fd = fs.openSync(lockPath, 'wx');
        fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, at: Date.now() }));
        fs.closeSync(fd);
        return () => {
          try { fs.unlinkSync(lockPath); } catch {}
          try { fs.rmdirSync(lockDir); } catch {}
        };
      } catch (err) {
        if (err?.code === 'ENOENT') {
          try { fs.mkdirSync(lockDir, { recursive: true }); } catch {}
          continue;
        }
        if (err?.code !== 'EEXIST') continue;
        try {
          const raw = fs.readFileSync(lockPath, 'utf8');
          const rec = JSON.parse(raw);
          const staleAge = !Number.isFinite(rec?.at) || Date.now() - rec.at > 90000;
          if (staleAge || !isPidAlive(Number(rec?.pid))) {
            try { fs.unlinkSync(lockPath); } catch {}
          }
        } catch {
          try { fs.unlinkSync(lockPath); } catch {}
        }
      }
    }
    await sleep(150);
  }
  return () => {};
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
      attributes: [],
      parentNode: null,
      parentElement: null,
      children,
      _rect: rect || makeRect(0, 0, 0, 0),
      click() {},
      dispatchEvent() { return true; },
      addEventListener() {},
      removeEventListener() {},
      getBoundingClientRect() { return this._rect; },
      setAttribute(k, v) {
        attrMap.set(k, String(v));
        if (k === 'id') this.id = String(v);
        if (k === 'class') this.className = String(v);
        this.attributes = Array.from(attrMap.entries()).map(([name, value]) => ({ name, value }));
      },
      getAttribute(k) { return attrMap.has(k) ? attrMap.get(k) : null; },
      hasAttribute(k) { return attrMap.has(k); },
      removeAttribute(k) {
        attrMap.delete(k);
        this.attributes = Array.from(attrMap.entries()).map(([name, value]) => ({ name, value }));
      },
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
      get nextSibling() {
        if (!this.parentNode) return null;
        const i = this.parentNode.children.indexOf(this);
        return i >= 0 && i + 1 < this.parentNode.children.length ? this.parentNode.children[i + 1] : null;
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
      borderTopWidth: el?.style?.borderTopWidth || '0px',
      borderTopStyle: el?.style?.borderTopStyle || 'none',
      borderTopColor: el?.style?.borderTopColor || 'rgba(0, 0, 0, 0)',
      borderBottomWidth: el?.style?.borderBottomWidth || '0px',
      borderBottomStyle: el?.style?.borderBottomStyle || 'none',
      borderBottomColor: el?.style?.borderBottomColor || 'rgba(0, 0, 0, 0)',
      backgroundColor: el?.style?.backgroundColor || 'rgba(0, 0, 0, 0)',
      boxShadow: el?.style?.boxShadow || 'none',
      overflowY: el?.style?.overflowY || 'visible',
      overflowX: el?.style?.overflowX || 'visible',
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

test('Gate 25.1: Multi-version selectors (v1.4.287..v1.4.304), static redlines, bundle parity, package version & 5/5 frozen core SHA-256', () => {
  // 1. package.json remains 1.1.1 with zero runtime deps
  const pkg = JSON.parse(fs.readFileSync(PKG_JSON_PATH, 'utf8'));
  assert.equal(pkg.version, '1.1.1', 'package.json version must stay 1.1.1');

  // 2. Multi-version selector contracts (v1.4.287 baseline + v1.4.304 below-header shell card & right-sidebar-panel-column)
  const html304 = `<!doctype html><html><body data-terminal-pane-scheme="dark">
    <div id="root">
      <div class="app-shell-frame" data-shell-card="">
        <div data-app-left-column="" data-sidebar-tinted="">
          <aside data-worktree-sidebar-container="" class="bg-worktree-sidebar"></aside>
        </div>
        <main data-workspace-shell-content="" data-shell-card-below-header="">
          <div data-shell-top-strip="">
            <div data-tab-group-strip-id="grp-1" data-worktree-id="wt-1">
              <div data-testid="sortable-tab" data-tab-id="structured-agent-session-s304" data-active="true">
                <input data-tab-rename-input="true" value="Refactor API" />
              </div>
            </div>
          </div>
          <div data-retained-pane-host="">
            <div data-structured-agent-session-overlay-tab-id="structured-agent-session-s304">
              <div data-native-chat-root="true" data-native-chat-scheme="dark">
                <div data-native-chat-dock="true"><div data-native-chat-prompt-editor="true"></div></div>
              </div>
            </div>
          </div>
        </main>
        <div data-right-sidebar-panel-column=""><div data-right-sidebar-panel-card="" class="bg-sidebar"></div></div>
      </div>
      <div data-orca-status-bar=""><div data-plugin-status-items="left"></div><div data-usage-area=""></div><div data-plugin-status-items="right"></div></div>
    </div>
  </body></html>`;

  const probe304 = runHtmlStringProbe(html304, { strictAll: true });
  assert.equal(probe304.overallStatus, selectorsMod.PROBE_STATUSES.OK);
  assert.equal(probe304.counts.brokenCritical, 0);
  assert.equal(probe304.results.find((r) => r.id === 'rightSidebar')?.matchedLayer, 'primary');
  assert.equal(probe304.results.find((r) => r.id === 'workbenchShell')?.matchedLayer, 'primary');
  assert.equal(probe304.results.find((r) => r.id === 'nativeChatRoot')?.matchedLayer, 'primary');
  assert.equal(probe304.results.find((r) => r.id === 'statusBar')?.matchedLayer, 'primary');

  // 3. Static redlines on orca-glass.css & bundle parity
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(/backdrop-filter/i.test(cssNoComments), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--[a-z0-9-]+-default\b/i.test(css), false, 'ZERO --*-default variable references allowed in orca-glass.css');

  for (const required of [
    '[data-shell-card-below-header]::before',
    '[data-shell-top-strip]',
    '[data-teammate-viewing-row]',
    '[data-tab-rename-input="true"]',
    '[data-right-sidebar-panel-column]',
    '.orca-hl',
    'var(--orca-hl-light)',
    'var(--orca-hl-dark)',
    '[data-native-chat-scheme="dark"]',
    '[data-native-chat-scheme="light"]',
    'html:not(.dark)[data-orca-prism="1"]:is([data-orca-prism-theme="obsidian-dark"], [data-orca-prism-theme="warm-dark"]) #root .plugin-security-chrome',
  ]) {
    assert.ok(css.includes(required), `orca-glass.css must include v1.4.304 selector/token: ${required}`);
  }

  const bundle = bundleMod.buildCompanionBundle({ enabled: true, theme: 'crystal-light', bgStyle: 'lotus-pond' }, { rootDir: ROOT, noCache: true });
  assert.ok(bundle.source.includes('var(--orca-hl-light)'), 'Bundle must embed v1.4.304 @pierre/highlights .orca-hl light rules');
  assert.ok(bundle.source.includes('data-shell-card-below-header'), 'Bundle must embed v1.4.304 #61348 below-header shell card rules');
  assert.ok(bundle.source.includes('evictStaleModelsForAgentSwitches'), 'Bundle must embed v1.4.304 #56200 mid-chat agent-switch cache eviction');
  assert.ok(bundle.source.includes('botLaunchSignature'), 'Bundle must embed v1.4.304 #62029 per-bot model/effort live sync');
  assert.ok(bundle.source.includes('data-client-hosted-browser-overlays'), 'Bundle must embed v1.4.304 #60974 browser overlay divider exclusion');

  // 4. 5/5 Frozen core files SHA-256 unchanged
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

test('Gate 25.2: Real Blink CSS engine verifies @pierre/highlights (deferred .orca-hl + markdown-preview/rich-markdown-editor + single-theme inline), symmetric color-scheme, below-header shell card, legacy Shiki/hljs & strict 40/40 security chrome isolation', async (t) => {
  const browser = findBrowserBinary();
  if (!browser) {
    t.skip('No local Edge/Chrome binary available for live Blink verification');
    return;
  }

  const glassCss = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const orcaBaseCss = `
:root {
  color-scheme: light;
  --lightningcss-light: initial;
  --lightningcss-dark: ;
  --background: #ffffff;
  --foreground: #0a0a0a;
  --popover: #ffffff;
  --popover-foreground: #0a0a0a;
  --dialog-surface: #ffffff;
  --sidebar: #fafafa;
  --editor-surface: #ffffff;
  --border: #e5e5e5;
  --muted-foreground: #696969;
  --destructive: #e40014;
  --status-warning: #ca8a04;
  --status-warning-text: color-mix(in srgb, var(--status-warning) 70%, var(--foreground));
  --orca-security-background: #ffffff;
  --orca-security-foreground: #0a0a0a;
  --orca-security-popover: #ffffff;
  --orca-security-popover-foreground: #0a0a0a;
  --orca-security-dialog-surface: #ffffff;
  --orca-security-border: #e5e5e5;
}
.dark {
  color-scheme: dark;
  --lightningcss-light: ;
  --lightningcss-dark: initial;
  --background: #0a0a0a;
  --foreground: #f0f0f0;
  --popover: #171717;
  --popover-foreground: #f0f0f0;
  --dialog-surface: #171717;
  --sidebar: #171717;
  --editor-surface: #1e1e1e;
  --border: #ffffff12;
  --muted-foreground: #acacac;
  --destructive: #ff6568;
  --status-warning: #eab308;
  --status-warning-text: var(--status-warning);
  --orca-security-background: #0a0a0a;
  --orca-security-foreground: #f0f0f0;
  --orca-security-popover: #171717;
  --orca-security-popover-foreground: #f0f0f0;
  --orca-security-dialog-surface: #171717;
  --orca-security-border: #ffffff12;
}
.plugin-security-chrome {
  --background: var(--orca-security-background);
  --foreground: var(--orca-security-foreground);
  --popover: var(--orca-security-popover);
  --popover-foreground: var(--orca-security-popover-foreground);
  --dialog-surface: var(--orca-security-dialog-surface);
  --border: var(--orca-security-border);
  background-color: var(--dialog-surface);
  color: var(--foreground);
}
.ld-probe { color: var(--lightningcss-light, rgb(11, 22, 33)) var(--lightningcss-dark, rgb(222, 233, 244)); }
[data-shell-card] [data-workspace-shell-content][data-shell-card-below-header] {
  position: relative;
  background-color: var(--background);
}
[data-shell-card] [data-workspace-shell-content][data-shell-card-below-header]::before {
  content: "";
  position: absolute;
  inset: 0;
  background-color: var(--background);
}
[data-shell-top-strip], [data-teammate-viewing-row] { background-color: var(--background); }
[data-right-sidebar-panel-column] { background-color: var(--sidebar); }
.bg-chat-code-surface { background-color: #18181b; }
.text-destructive { color: var(--destructive); }
.text-status-warning-text { color: var(--status-warning-text); }
.text-\(color\:--syntax-light\) { color: var(--syntax-light); }
.dark .dark\:text-\(color\:--syntax-dark\) { color: var(--syntax-dark); }
.hljs-keyword { color: #c586c0; }
`;

  // Simulate Vite #61295 injecting exact upstream deferred feature CSS (markdown-preview.css + rich-markdown-editor.css) AFTER <style id="orca-prism-glass">!
  const deferredMarkdownCss = `
.markdown-light .markdown-body a { color: var(--text-link, #0969da); }
.markdown-dark .markdown-body a { color: var(--text-link, #58a6ff); }
.markdown-dark .markdown-body code { background: rgba(255, 255, 255, 0.1); }
.markdown-light .markdown-body code { background: rgba(0, 0, 0, 0.07); }
.markdown-dark .markdown-body pre { background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.06); }
.markdown-light .markdown-body pre { background: #f6f8fa; border: 1px solid rgba(0, 0, 0, 0.08); }
.markdown-dark .markdown-body blockquote { background: rgba(255, 255, 255, 0.025); color: rgba(255, 255, 255, 0.72); }
.markdown-light .markdown-body blockquote { background: rgba(0, 0, 0, 0.02); color: rgba(0, 0, 0, 0.6); }
.markdown-light .orca-hl { color: var(--orca-hl-light); }
.markdown-dark .orca-hl { color: var(--orca-hl-dark); }
.rich-markdown-editor-shell, .rich-markdown-editor-layout { background: var(--editor-surface); }
.rich-markdown-code-block-wrapper { background: color-mix(in srgb, var(--foreground) 6%, transparent); border: 1px solid color-mix(in srgb, var(--foreground) 6%, transparent); }
.rich-markdown-editor pre { background: transparent; }
.rich-markdown-code-block-wrapper .orca-hl { color: var(--orca-hl-light); }
.dark .rich-markdown-code-block-wrapper .orca-hl { color: var(--orca-hl-dark); }
.rich-markdown-editor a, .rich-markdown-editor .ProseMirror a { color: var(--text-link, #0969da); }
.dark .rich-markdown-editor a { color: var(--text-link, #58a6ff); }
`;

  const makeSec = (id) => `
    <div id="${id}" role="dialog" class="plugin-security-chrome">
      <span id="${id}-ld" class="ld-probe">Polarity</span>
      <span id="${id}-danger" class="text-destructive">Host Danger</span>
      <span id="${id}-warn" class="text-status-warning-text">Host Warn</span>
      <div class="markdown-preview sec-md-wrap"><div class="markdown-body"><pre id="${id}-pre"><code><span id="${id}-hl" class="orca-hl" style="--orca-hl-light:#0000FF;--orca-hl-dark:#569CD6;">const</span></code></pre><blockquote id="${id}-bq">Host Quote</blockquote><a id="${id}-link" href="#">Host Link</a></div></div>
      <div class="rich-markdown-editor-layout" id="${id}-editor-layout"><div class="rich-markdown-editor"><div class="rich-markdown-code-block-wrapper" id="${id}-rich-wrap"></div></div></div>
      <div data-native-chat-code-block="true"><span id="${id}-inline" style="color: rgb(220, 220, 170);">fnName</span></div>
    </div>`;

  const html = `<!doctype html>
<html class="dark" data-orca-prism="1" data-orca-prism-theme="obsidian-dark" data-orca-prism-bg="lotus-pond">
<head>
  <meta charset="utf-8">
  <style id="orca-host-main">${orcaBaseCss}</style>
  <style id="orca-prism-glass">${glassCss}</style>
  <!-- Deferred Vite chunk stylesheet injected AFTER orca-prism-glass (#61295) -->
  <style id="orca-deferred-markdown">${deferredMarkdownCss}</style>
</head>
<body>
  <div id="root">
    <div id="root-ld" class="ld-probe">Root Polarity</div>
    <div data-shell-card="">
      <main id="shell-below" data-workspace-shell-content="" data-shell-card-below-header="">
        <div id="top-strip" data-tab-group-strip-id="grp-top" data-shell-top-strip="">
          <input id="tab-rename" data-tab-rename-input="true" value="My Tab" />
        </div>
        <div id="teammate-row" data-teammate-viewing-row="">Viewing teammate</div>

        <!-- Real upstream #61666/#61295 Markdown Preview & Rich Markdown Editor (NO artificial .bg-chat-code-surface! .markdown-dark/.markdown-light tracks host polarity dynamically) -->
        <div id="md-preview-host" class="markdown-preview markdown-dark">
          <div class="markdown-body">
            <pre id="md-pre"><code><span id="md-hl-fn" class="orca-hl" style="--orca-hl-light:#795E26;--orca-hl-dark:#DCDCAA;">compute</span></code></pre>
            <blockquote id="md-bq">Quoted architecture note</blockquote>
            <p><a id="md-link" href="#">Documentation link</a></p>
          </div>
        </div>
        <div id="rich-editor-layout" class="rich-markdown-editor-layout">
          <div class="rich-markdown-editor">
            <div id="rich-code-wrap" class="rich-markdown-code-block-wrapper"><pre><code><span id="rich-hl-str" class="orca-hl" style="--orca-hl-light:#A31515;--orca-hl-dark:#CE9178;">"hello"</span> <span id="rich-hl-fn" class="orca-hl" style="--orca-hl-light:#795E26;--orca-hl-dark:#DCDCAA;">render</span></code></pre></div>
            <p><a id="rich-link" href="#">Rich doc link</a></p>
          </div>
        </div>

        <!-- @pierre/highlights single-theme inline style in NativeChatHighlightedCode (React rgb) & Composer (ProseMirror #hex) (#61308/#61624) -->
        <div id="native-chat-dark-scheme" data-native-chat-root="true" data-native-chat-scheme="dark">
          <div data-native-chat-code-block="true" class="bg-chat-code-surface">
            <pre><code>
              <span id="dp-fn-rgb" style="color: rgb(220, 220, 170);">render</span>
              <span id="dp-var-rgb" style="color: rgb(156, 220, 254);">payload</span>
              <span id="dp-num-rgb" style="color: rgb(181, 206, 168);">42</span>
              <span id="dp-str-rgb" style="color: rgb(206, 145, 120);">"token"</span>
              <span id="dp-base-hex" style="color:#d4d4d4;">baseText</span>
              <span id="dp-dim-hex" style="color:#d4d4d466;">dimText</span>
              <span id="dp-kw-hex" style="color:#c586c0;">return</span>
            </code></pre>
          </div>
          <!-- Legacy v1.4.287-v1.4.301 Shiki & hljs backward compat -->
          <div class="bg-chat-code-surface markdown-dark">
            <span id="legacy-shiki" class="text-(color:--syntax-light) dark:text-(color:--syntax-dark)" style="--syntax-light:#0000FF;--syntax-dark:#569CD6;">export</span>
            <span id="legacy-hljs" class="hljs-keyword">const</span>
          </div>
          ${makeSec('sec-inside-chat')}
        </div>

        <div id="native-chat-light-scheme" data-native-chat-root="true" data-native-chat-scheme="light">
          <div data-native-chat-code-block="true" class="bg-chat-code-surface">
            <pre><code>
              <span id="lp-kw-rgb" style="color: rgb(0, 0, 255);">const</span>
              <span id="lp-var-rgb" style="color: rgb(0, 16, 128);">config</span>
              <span id="lp-str-rgb" style="color: rgb(163, 21, 21);">"path"</span>
              <span id="lp-cmt-rgb" style="color: rgb(0, 128, 0);">// note</span>
              <span id="lp-base-hex" style="color:#000000;">plain</span>
              <span id="lp-dim-hex" style="color:#00000066;">muted</span>
              <span id="lp-fn-hex" style="color:#795e26;">run</span>
            </code></pre>
          </div>
        </div>
      </main>
      <div id="right-col" data-right-sidebar-panel-column="">Inspector</div>
    </div>
    ${makeSec('sec-root')}
  </div>
  <div id="portal-probe" data-radix-popper-content-wrapper=""><div class="bg-popover"><span id="portal-ld" class="ld-probe">Portal</span><div id="portal-md-host" class="markdown-preview markdown-dark"><div class="markdown-body"><pre id="portal-md-pre"><code><span id="portal-hl-fn" class="orca-hl" style="--orca-hl-light:#795E26;--orca-hl-dark:#DCDCAA;">portalFn</span></code></pre></div></div></div></div>
  ${makeSec('sec-body')}
  <div data-radix-popper-content-wrapper="">${makeSec('sec-popper')}</div>
  <div role="dialog" class="plugin-security-chrome">${makeSec('sec-dialog')}</div>
</body></html>`;

  let releaseSlot = null;
  let server = null;
  let profileDir = null;
  let proc = null;
  let cdp = null;
  try {
    releaseSlot = await acquireBrowserSlot('orca-prism-blink-slot', 1, 60000);
    server = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const httpPort = server.address().port;

    profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-304-gate-'));
    const cdpPort = await getFreeTcpPort();
    proc = spawn(browser, [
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
    ], { stdio: 'ignore' });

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
        expression: `document.readyState === 'complete' && Boolean(document.getElementById('md-hl-fn') && document.getElementById('sec-dialog-inline'))`,
      }).catch(() => null);
      if (readyRes && !readyRes.exceptionDetails && readyRes.result?.value === true) {
        domReady = true;
        break;
      }
      await sleep(100);
    }
    assert.equal(domReady, true, 'Gate 25.2 DOM harness failed to load in time');

    for (const hostDark of [true, false]) {
      const baseRes = await cdp.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `(() => {
          const h = document.documentElement;
          h.classList.toggle('dark', ${hostDark ? 'true' : 'false'});
          h.removeAttribute('data-orca-prism');
          h.removeAttribute('data-orca-prism-theme');
          h.removeAttribute('data-orca-prism-bg');
          for (const md of document.querySelectorAll('.markdown-preview')) {
            md.classList.toggle('markdown-dark', ${hostDark ? 'true' : 'false'});
            md.classList.toggle('markdown-light', ${hostDark ? 'false' : 'true'});
          }
          void document.body.offsetHeight;
          const id = 'sec-body';
          const el = document.getElementById(id);
          return {
            bg: getComputedStyle(el).backgroundColor,
            cs: getComputedStyle(el).colorScheme,
            ld: getComputedStyle(document.getElementById(id + '-ld')).color,
            danger: getComputedStyle(document.getElementById(id + '-danger')).color,
            warn: getComputedStyle(document.getElementById(id + '-warn')).color,
            hl: getComputedStyle(document.getElementById(id + '-hl')).color,
            preBg: getComputedStyle(document.getElementById(id + '-pre')).backgroundColor,
            bqColor: getComputedStyle(document.getElementById(id + '-bq')).color,
            linkColor: getComputedStyle(document.getElementById(id + '-link')).color,
            editorBg: getComputedStyle(document.getElementById(id + '-editor-layout')).backgroundColor,
            inline: getComputedStyle(document.getElementById(id + '-inline')).color,
          };
        })()`,
      });
      assert.equal(baseRes.exceptionDetails, undefined);
      const hostBaseSec = baseRes.result.value;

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
            for (const md of document.querySelectorAll('.markdown-preview')) {
              md.classList.toggle('markdown-dark', ${hostDark ? 'true' : 'false'});
              md.classList.toggle('markdown-light', ${hostDark ? 'false' : 'true'});
            }
            void document.body.offsetHeight;
            const c = (id) => getComputedStyle(document.getElementById(id)).color;
            const bg = (id) => getComputedStyle(document.getElementById(id)).backgroundColor;
            const sec = (id) => {
              const el = document.getElementById(id);
              return {
                bg: getComputedStyle(el).backgroundColor,
                cs: getComputedStyle(el).colorScheme,
                ld: c(id + '-ld'),
                danger: c(id + '-danger'),
                warn: c(id + '-warn'),
                hl: c(id + '-hl'),
                preBg: bg(id + '-pre'),
                bqColor: c(id + '-bq'),
                linkColor: c(id + '-link'),
                editorBg: bg(id + '-editor-layout'),
                inline: c(id + '-inline'),
              };
            };
            return {
              baseBg: getComputedStyle(document.documentElement).getPropertyValue('--op-base-bg').trim(),
              rootCs: getComputedStyle(document.getElementById('root')).colorScheme,
              rootLd: c('root-ld'),
              portalCs: getComputedStyle(document.getElementById('portal-probe')).colorScheme,
              portalLd: c('portal-ld'),
              portalHlFn: c('portal-hl-fn'),
              portalPreBg: bg('portal-md-pre'),
              shellBelowBeforeBg: getComputedStyle(document.getElementById('shell-below'), '::before').backgroundColor,
              topStripBg: bg('top-strip'),
              teammateRowBg: bg('teammate-row'),
              rightColBg: bg('right-col'),
              tabRenameColor: c('tab-rename'),
              mdHlFn: c('md-hl-fn'),
              mdPreBg: bg('md-pre'),
              mdBqColor: c('md-bq'),
              mdBqBg: bg('md-bq'),
              mdLinkColor: c('md-link'),
              richEditorBg: bg('rich-editor-layout'),
              richCodeWrapBg: bg('rich-code-wrap'),
              richHlStr: c('rich-hl-str'),
              richHlFn: c('rich-hl-fn'),
              richLinkColor: c('rich-link'),
              dpFnRgb: c('dp-fn-rgb'),
              dpVarRgb: c('dp-var-rgb'),
              dpNumRgb: c('dp-num-rgb'),
              dpStrRgb: c('dp-str-rgb'),
              dpBaseHex: c('dp-base-hex'),
              dpDimHex: c('dp-dim-hex'),
              dpKwHex: c('dp-kw-hex'),
              lpKwRgb: c('lp-kw-rgb'),
              lpVarRgb: c('lp-var-rgb'),
              lpStrRgb: c('lp-str-rgb'),
              lpCmtRgb: c('lp-cmt-rgb'),
              lpBaseHex: c('lp-base-hex'),
              lpDimHex: c('lp-dim-hex'),
              lpFnHex: c('lp-fn-hex'),
              legacyShiki: c('legacy-shiki'),
              legacyHljs: c('legacy-hljs'),
              secRoot: sec('sec-root'),
              secBody: sec('sec-body'),
              secPopper: sec('sec-popper'),
              secDialog: sec('sec-dialog'),
              secInsideChat: sec('sec-inside-chat'),
            };
          })()`,
        });
        assert.equal(evalRes.exceptionDetails, undefined, `[${tag}] evaluate error`);
        const r = evalRes.result.value;

        // 1. Symmetric color-scheme & LightningCSS polarity on #root + non-security portals (#61362 @pierre/diffs)
        assert.equal(r.rootCs, isLightTheme ? 'light' : 'dark', `[${tag}] #root color-scheme must match companion theme`);
        assert.equal(r.portalCs, isLightTheme ? 'light' : 'dark', `[${tag}] portal color-scheme must match companion theme`);
        assert.equal(r.rootLd, isLightTheme ? 'rgb(11, 22, 33)' : 'rgb(222, 233, 244)', `[${tag}] #root LightningCSS polarity must match theme`);
        assert.equal(r.portalLd, isLightTheme ? 'rgb(11, 22, 33)' : 'rgb(222, 233, 244)', `[${tag}] portal LightningCSS polarity must match theme`);

        // 2. Below-header shell card (#61348), top strip, teammate row, right sidebar column (#60182), inline tab rename (#61050)
        assert.equal(parseCssColor(r.shellBelowBeforeBg)[3], 0, `[${tag}] [data-shell-card-below-header]::before must be transparent`);
        assert.ok(parseCssColor(r.topStripBg)[3] < 0.9, `[${tag}] [data-tab-group-strip-id][data-shell-top-strip] must use translucent glass, got ${r.topStripBg}`);
        assert.ok(parseCssColor(r.teammateRowBg)[3] < 0.9, `[${tag}] [data-teammate-viewing-row] must use translucent glass, got ${r.teammateRowBg}`);
        assert.ok(parseCssColor(r.rightColBg)[3] < 0.9, `[${tag}] [data-right-sidebar-panel-column] must use translucent glass, got ${r.rightColBg}`);

        // 3. Real upstream deferred markdown-preview.css & rich-markdown-editor.css (#61666/#61295, P1-1 & P2-3)
        // Compute ACTUAL rendered surfaces over --op-base-bg / --editor-surface (ZERO artificial .bg-chat-code-surface!)
        const baseRgb = parseCssColor(r.baseBg);
        const effMdPreBg = compositeOver(parseCssColor(r.mdPreBg), baseRgb);
        const effRichEditorBg = compositeOver(parseCssColor(r.richEditorBg), baseRgb);
        const effRichCodeBg = compositeOver(parseCssColor(r.richCodeWrapBg), effRichEditorBg);
        const effPortalPreBg = compositeOver(parseCssColor(r.portalPreBg), baseRgb);
        const effMdBqBg = compositeOver(parseCssColor(r.mdBqBg), baseRgb);

        assert.ok(wcagContrast(r.mdHlFn, effMdPreBg) >= 4.5, `[${tag}] P1-1 deferred Markdown Preview .orca-hl contrast >= 4.5:1 (fg=${r.mdHlFn}, bg=${r.mdPreBg})`);
        assert.ok(wcagContrast(r.richHlFn, effRichCodeBg) >= 4.5, `[${tag}] P1-1 deferred Rich Markdown Editor .orca-hl fn contrast >= 4.5:1 (fg=${r.richHlFn}, wrapBg=${r.richCodeWrapBg}, editorBg=${r.richEditorBg})`);
        assert.ok(wcagContrast(r.richHlStr, effRichCodeBg) >= 4.5, `[${tag}] P1-1 deferred Rich Markdown Editor .orca-hl str contrast >= 4.5:1 (fg=${r.richHlStr}, wrapBg=${r.richCodeWrapBg})`);
        assert.ok(wcagContrast(r.portalHlFn, effPortalPreBg) >= 4.5, `[${tag}] P2-3 portal-mounted .orca-hl contrast >= 4.5:1 (fg=${r.portalHlFn}, bg=${r.portalPreBg})`);
        assert.ok(wcagContrast(r.mdBqColor, effMdBqBg) >= 4.5, `[${tag}] P1-1 deferred Markdown Preview blockquote contrast >= 4.5:1 (fg=${r.mdBqColor}, bg=${r.mdBqBg})`);
        assert.ok(wcagContrast(r.mdLinkColor, baseRgb) >= 4.5, `[${tag}] P1-1 deferred Markdown Preview link contrast >= 4.5:1 (fg=${r.mdLinkColor}, base=${r.baseBg})`);
        assert.ok(wcagContrast(r.richLinkColor, effRichEditorBg) >= 4.5, `[${tag}] P1-1 deferred Rich Markdown Editor link contrast >= 4.5:1 (fg=${r.richLinkColor}, editorBg=${r.richEditorBg})`);

        if (isLightTheme) {
          const lightCodeBg = theme === 'crystal-light' ? [237, 243, 250, 1] : [242, 237, 228, 1];
          assert.equal(r.mdHlFn, 'rgb(121, 94, 38)', `[${tag}] .markdown-preview .orca-hl must use --orca-hl-light (#795E26)`);
          assert.equal(r.richHlStr, 'rgb(163, 21, 21)', `[${tag}] .rich-markdown-editor .orca-hl must use --orca-hl-light (#A31515)`);
          assert.equal(r.portalHlFn, 'rgb(121, 94, 38)', `[${tag}] P2-3 portal .orca-hl must use --orca-hl-light (#795E26)`);

          // Single-theme dark-plus inline colors remapped to WCAG AA light-plus palette (both rgb() and #hex)
          for (const [label, col] of [
            ['dpFnRgb', r.dpFnRgb],
            ['dpVarRgb', r.dpVarRgb],
            ['dpNumRgb', r.dpNumRgb],
            ['dpStrRgb', r.dpStrRgb],
            ['dpBaseHex', r.dpBaseHex],
            ['dpKwHex', r.dpKwHex],
          ]) {
            assert.ok(
              wcagContrast(col, lightCodeBg) >= 4.5,
              `[${tag}] dark-plus ${label} must be remapped to >= 4.5:1 on light code well, got ${col}`
            );
          }
          // #d4d4d466 must NOT be clobbered by #d4d4d4 substring match
          assert.notEqual(r.dpDimHex, r.dpBaseHex, `[${tag}] #d4d4d466 dim token must stay distinct from #d4d4d4 base token`);
          // Native light-plus colors stay untouched on light theme
          assert.equal(r.lpKwRgb, 'rgb(0, 0, 255)', `[${tag}] native light-plus keyword stays native on light theme`);
          assert.equal(r.lpStrRgb, 'rgb(163, 21, 21)', `[${tag}] native light-plus string stays native on light theme`);
          // Legacy v1.4.287-v1.4.301 Shiki + hljs still work
          assert.equal(r.legacyShiki, 'rgb(0, 0, 255)', `[${tag}] legacy --syntax-light must remain intact`);
          assert.ok(wcagContrast(r.legacyHljs, lightCodeBg) >= 4.5, `[${tag}] legacy .hljs-keyword must stay >= 4.5:1`);
          assert.ok(wcagContrast(r.tabRenameColor, lightCodeBg) >= 7.0, `[${tag}] inline tab rename input must stay legible on light theme`);
        } else {
          const darkCodeBg = theme === 'obsidian-dark' ? [12, 16, 26, 1] : [26, 22, 18, 1];
          assert.equal(r.mdHlFn, 'rgb(220, 220, 170)', `[${tag}] .markdown-preview .orca-hl must use --orca-hl-dark (#DCDCAA)`);
          assert.equal(r.richHlStr, 'rgb(206, 145, 120)', `[${tag}] .rich-markdown-editor .orca-hl must use --orca-hl-dark (#CE9178)`);
          assert.equal(r.portalHlFn, 'rgb(220, 220, 170)', `[${tag}] P2-3 portal .orca-hl must use --orca-hl-dark (#DCDCAA)`);

          // Single-theme light-plus inline colors remapped to WCAG AA dark-plus palette on dark companion
          for (const [label, col] of [
            ['lpKwRgb', r.lpKwRgb],
            ['lpVarRgb', r.lpVarRgb],
            ['lpStrRgb', r.lpStrRgb],
            ['lpCmtRgb', r.lpCmtRgb],
            ['lpBaseHex', r.lpBaseHex],
            ['lpFnHex', r.lpFnHex],
          ]) {
            assert.ok(
              wcagContrast(col, darkCodeBg) >= 4.5,
              `[${tag}] light-plus ${label} must be remapped to >= 4.5:1 on dark code well, got ${col}`
            );
          }
          // #00000066 must NOT be clobbered by #000000 substring match
          assert.notEqual(r.lpDimHex, r.lpBaseHex, `[${tag}] #00000066 dim token must stay distinct from #000000 base token`);
          // Native dark-plus colors stay untouched on dark theme
          assert.equal(r.dpFnRgb, 'rgb(220, 220, 170)', `[${tag}] native dark-plus fn stays native on dark theme`);
          assert.ok(wcagContrast(r.tabRenameColor, darkCodeBg) >= 7.0, `[${tag}] inline tab rename input must stay legible on dark theme`);
        }

        // 4. Strict 32/32 + nested-in-chat .plugin-security-chrome 0-deviation host-native isolation
        for (const [mName, sec] of [
          ['#root', r.secRoot],
          ['body', r.secBody],
          ['Radix popper', r.secPopper],
          ['dialog', r.secDialog],
          ['nested-in-chat', r.secInsideChat],
        ]) {
          assert.equal(sec.bg, hostBaseSec.bg, `[${tag} @ ${mName}] security chrome bg must match un-themed host`);
          assert.equal(sec.cs, hostBaseSec.cs, `[${tag} @ ${mName}] security chrome color-scheme must match un-themed host`);
          assert.equal(sec.ld, hostBaseSec.ld, `[${tag} @ ${mName}] security chrome LightningCSS polarity must match un-themed host`);
          assert.equal(sec.danger, hostBaseSec.danger, `[${tag} @ ${mName}] security chrome .text-destructive must match un-themed host`);
          assert.equal(sec.warn, hostBaseSec.warn, `[${tag} @ ${mName}] security chrome .text-status-warning-text must match un-themed host`);
          assert.equal(sec.hl, hostBaseSec.hl, `[${tag} @ ${mName}] security chrome .orca-hl must stay 100% host-native`);
          assert.equal(sec.preBg, hostBaseSec.preBg, `[${tag} @ ${mName}] security chrome markdown <pre> bg must stay 100% host-native`);
          assert.equal(sec.bqColor, hostBaseSec.bqColor, `[${tag} @ ${mName}] security chrome markdown blockquote must stay 100% host-native`);
          assert.equal(sec.linkColor, hostBaseSec.linkColor, `[${tag} @ ${mName}] security chrome markdown link must stay 100% host-native`);
          assert.equal(sec.editorBg, hostBaseSec.editorBg, `[${tag} @ ${mName}] security chrome --editor-surface must stay 100% host-native`);
          assert.equal(sec.inline, hostBaseSec.inline, `[${tag} @ ${mName}] security chrome inline code span must stay 100% host-native`);
        }
      }
    }
  } finally {
    try { cdp?.close(); } catch {}
    if (proc) {
      if (process.platform === 'win32' && proc.pid) {
        await killTreeWin32(proc.pid, 20000);
      } else {
        try { proc.kill('SIGKILL'); } catch {}
      }
    }
    if (server) {
      try { server.close(); } catch {}
    }
    let rm = { removed: true, lastError: null };
    if (profileDir) {
      rm = await removeDirWithRetry(profileDir, proc?.pid || 0, 100, 150);
    }
    if (releaseSlot) releaseSlot();
    assert.equal(rm.removed, true, `Temp profile dir cleanup failed: ${rm.lastError}`);
  }
});

test('Gate 25.3: Mid-chat agent switch (#56200) & per-bot model/effort live sync (#62029/#62387/#62382) in Lifecycle FSM and Bridge', async () => {
  // --- A. Lifecycle FSM mid-chat species morph & physics transition ---
  const terrain = terrainMod.extractOrcaTerrain(null, { width: 1600, height: 1000 });
  const ctrl = lifecycleMod.createEcosystemController({ terrain, seed: 304 });

  // 1. Spawn as Claude (clawd), finish spawning
  ctrl.upsertSession({ sessionId: 'chat-switch-1', agent: 'claude', model: 'claude-sonnet-4-6', status: 'working' });
  for (let i = 0; i < 30; i += 1) ctrl.step(0.1);
  let pet = ctrl.getPet('chat-switch-1');
  assert.equal(pet.species, 'clawd');
  assert.equal(pet.agent, 'claude');

  // 2. Partial status update without agent/species OR transient 'unknown' MUST NOT clobber species
  ctrl.upsertSession({ sessionId: 'chat-switch-1', status: 'working', activityKind: 'writing' });
  assert.equal(ctrl.getPet('chat-switch-1').species, 'clawd');
  ctrl.upsertSession({ sessionId: 'chat-switch-1', agent: 'unknown', species: 'dragon', status: 'working' });
  assert.equal(ctrl.getPet('chat-switch-1').species, 'clawd', 'Transient unknown agent must never clobber existing species');

  // 3. Switch mid-chat from Claude -> Pi (airborne) -> Codex (non-flying floor snap!)
  ctrl.upsertSession({ sessionId: 'chat-switch-1', agent: 'pi', status: 'working' });
  assert.equal(ctrl.getPet('chat-switch-1').species, 'pi');
  const fxAfterPi = ctrl.drainInteractionEffects();
  assert.ok(fxAfterPi.some((e) => e.kind === 'spark'), 'Species morph should emit spark FX');

  // Place Pi in mid-air, then switch to Codex (dragon, cannot fly) -> must snap cleanly to floor!
  const livePet = ctrl.getInternalPetsMap().get('chat-switch-1');
  livePet.surfaceKind = 'air';
  livePet.surfaceOrientation = 'air';
  livePet.surfaceId = null;
  livePet.x = 640;
  livePet.y = 320;
  ctrl.upsertSession({ sessionId: 'chat-switch-1', agent: 'codex', model: 'gpt-5.4', status: 'working' });
  pet = ctrl.getPet('chat-switch-1');
  assert.equal(pet.species, 'dragon');
  assert.equal(pet.agent, 'codex');
  assert.equal(pet.model, 'gpt-5.4');
  assert.equal(pet.surfaceKind, 'floor', 'Non-flying species switched from airborne Pi must snap cleanly onto a floor');
  assert.ok(pet.y >= 400, 'Snapped Y must rest on an actual floor');

  // 4. Wall-mounted Cat switching to Whale (wallClimbWeight === 0) must detach cleanly to floor; switching to Pi detaches to air
  ctrl.upsertSession({ sessionId: 'chat-wall-1', agent: 'antigravity', status: 'working' });
  for (let i = 0; i < 30; i += 1) ctrl.step(0.1);
  const wallPet = ctrl.getInternalPetsMap().get('chat-wall-1');
  wallPet.surfaceKind = 'wall';
  wallPet.surfaceOrientation = 'wall-left';
  wallPet.surfaceId = 'wall:left-edge';
  wallPet.x = 260;
  wallPet.y = 420;
  ctrl.upsertSession({ sessionId: 'chat-wall-1', agent: 'dsb', status: 'working' });
  assert.equal(ctrl.getPet('chat-wall-1').species, 'whale', 'dsb maps to whale');
  assert.equal(ctrl.getPet('chat-wall-1').surfaceKind, 'floor', 'Whale switched from wall-mounted Cat must detach cleanly to floor');

  // 5. P2-1: Dragging guard & active toss/passing state reset on species morph
  ctrl.upsertSession({ sessionId: 'chat-drag-1', agent: 'pi', status: 'working' });
  for (let i = 0; i < 20; i += 1) ctrl.step(0.1);
  ctrl.beginDrag('chat-drag-1', 500, 300);
  ctrl.upsertSession({ sessionId: 'chat-drag-1', agent: 'codex', status: 'working' });
  const draggedPet = ctrl.getPet('chat-drag-1');
  assert.equal(draggedPet.species, 'dragon', 'P2-1: dragged pet must morph species cleanly');
  assert.equal(draggedPet.dragging, true, 'P2-1: dragged pet must stay held during morph');
  assert.equal(draggedPet.y, 300, 'P2-1: dragged pet must NOT teleport to floor while held at cursor');
  assert.equal(draggedPet.pose, 'dangle', 'P2-1: dragged pet must keep dangle pose while held');
  const endRes = ctrl.endDrag('chat-drag-1', 500, 300, 0, 0);
  assert.equal(endRes.kind, 'toss_fall', 'P2-1: releasing morphed dragon enters grounded gravity fall');

  // Active toss + passing state cleared cleanly when morphing while NOT dragging
  const tossInternal = ctrl.getInternalPetsMap().get('chat-drag-1');
  tossInternal.inTossFall = true;
  tossInternal.tossRestackTargetId = 'chat-wall-1';
  tossInternal.passingState = { mode: 'polite_pass_go', peerId: 'chat-wall-1' };
  ctrl.upsertSession({ sessionId: 'chat-drag-1', agent: 'claude', status: 'working' });
  assert.equal(tossInternal.species, 'clawd');
  assert.equal(tossInternal.inTossFall, false, 'P2-1: morph must reset inTossFall');
  assert.equal(tossInternal.tossRestackTargetId, null, 'P2-1: morph must clear tossRestackTargetId');
  assert.equal(tossInternal.passingState, null, 'P2-1: morph must clear passingState');
  assert.equal(tossInternal.surfaceKind, 'floor', 'P2-1: morphed non-flying pet settles cleanly onto floor');

  // --- B. Live Bridge mid-chat agent switch cache eviction & stale launch-config guard ---
  const paneKey = 'structured-agent-session-sess-switch:default';
  const listeners = new Set();
  let state = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-1',
    repos: [{ id: 'repo-1', displayName: 'Companion' }],
    worktreesByRepo: { 'repo-1': [{ id: 'wt-1', repoId: 'repo-1', displayName: 'main' }] },
    folderWorkspaces: [],
    unifiedTabsByWorktree: {
      'wt-1': [{ id: 'tab-s1', contentType: 'agent-session', entityId: 'sess-switch', agentSessionAgent: 'claude', label: 'Refactor' }],
    },
    tabsByWorktree: {},
    agentLaunchConfigByPaneKey: {
      [paneKey]: { agent: 'claude', launchConfig: { model: 'claude-opus-4-6' } },
    },
    agentStatusByPaneKey: {
      [paneKey]: { worktreeId: 'wt-1', agentType: 'claude', state: 'working' },
    },
    acknowledgedAgentsByPaneKey: {},
    manuallyUnreadTurnsByPaneKey: {},
  };
  const fakeStore = {
    getState: () => state,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
  const setState = (patch) => {
    const prev = state;
    state = { ...state, ...patch };
    for (const fn of listeners) fn(state, prev);
  };

  let botCatalog = [
    {
      id: 'bot-1',
      name: 'ResearchBot',
      folderWorkspaceId: 'folder-bot-1',
      chatSessionId: 'sid-bot-home',
      agent: 'claude',
      launch: { model: 'claude-sonnet-4-5', options: { effort: 'medium' } },
    },
  ];
  let botChangeCb = null;
  const optionsCalls = [];
  const optionsBySid = {
    'sess-switch': 'claude-sonnet-4-6',
    'sid-bot-home': 'claude-sonnet-4-5',
  };
  const fakeWin = {
    api: {
      runtime: {
        call: async ({ method, params }) => {
          if (method === 'bots.list') return { ok: true, result: { bots: botCatalog } };
          if (method === 'agentSession.options') {
            optionsCalls.push(params.sessionId);
            return { ok: true, result: { model: optionsBySid[params.sessionId] || null } };
          }
          return { ok: false };
        },
        subscribe: () => () => {},
      },
      botChanges: {
        onChanged: (cb) => { botChangeCb = cb; return () => { botChangeCb = null; }; },
      },
    },
    addEventListener() {},
    removeEventListener() {},
  };

  const bridge = bridgeMod.createLiveOrcaBridge({
    window: fakeWin,
    document: createDomTree().doc,
    store: fakeStore,
    botsTimeoutMs: 50,
  });
  try {
    await bridge.ready;
    await sleep(30);

    // Initially Claude with launchConfig model 'claude-opus-4-6'
    let conv = bridge.getConversation(paneKey);
    assert.equal(conv.agentType, 'claude');
    assert.equal(conv.species, 'clawd');
    assert.equal(conv.model, 'claude-opus-4-6');

    // Now switch chat mid-chat to Codex while agentLaunchConfigByPaneKey STILL holds stale Claude launch config!
    optionsBySid['sess-switch'] = 'gpt-5.4';
    setState({
      unifiedTabsByWorktree: {
        'wt-1': [{ id: 'tab-s1', contentType: 'agent-session', entityId: 'sess-switch', agentSessionAgent: 'codex', label: 'Refactor' }],
      },
      agentStatusByPaneKey: {
        [paneKey]: { worktreeId: 'wt-1', agentType: 'codex', state: 'working' },
      },
    });
    // Immediately after switch, stale Claude launchConfig must NOT bleed into Codex session
    conv = bridge.getConversation(paneKey);
    assert.equal(conv.agentType, 'codex');
    assert.equal(conv.species, 'dragon');
    assert.notEqual(conv.model, 'claude-opus-4-6', 'Stale pre-switch Claude launchConfig must not leak after switching to Codex');
    await sleep(30);
    conv = bridge.getConversation(paneKey);
    assert.equal(conv.model, 'gpt-5.4', 'Fresh agentSession.options RPC must populate new Codex model after cache eviction');

    // Per-bot model/effort + agent change via api.botChanges.onChanged (#62029/#62387/#62382)
    let botConv = bridge.getConversation('bot:bot-1');
    assert.equal(botConv.species, 'clawd');
    assert.equal(botConv.model, 'claude-sonnet-4-5');

    botCatalog = [
      {
        id: 'bot-1',
        name: 'ResearchBot',
        folderWorkspaceId: 'folder-bot-1',
        chatSessionId: 'sid-bot-home',
        agent: 'codex',
        launch: { options: { model: 'gpt-5.4', reasoning_effort: 'high' } },
      },
    ];
    optionsBySid['sid-bot-home'] = 'gpt-5.4';
    assert.ok(botChangeCb, 'Bridge must subscribe to api.botChanges.onChanged');
    botChangeCb();
    await sleep(40);
    botConv = bridge.getConversation('bot:bot-1');
    assert.equal(botConv.agentType, 'codex', 'Bot agent change must propagate to Resident Bot');
    assert.equal(botConv.species, 'dragon', 'Bot agent change must morph Resident Bot species');
    assert.equal(botConv.model, 'gpt-5.4', 'Per-bot launch.options.model update must refresh Resident Bot Home crystal immediately');
  } finally {
    bridge.dispose();
  }
});

test('Gate 25.4: Released botOwner (#61113), terminal auto account switch (#61080/#61644), quiet bot side-chat close (#60211) & new dsb/bigmodel mappings (#61383)', () => {
  // 1. Released botOwner (#61113 + P1-3) must terminate immediately & NEVER climb parentWorktreeId or lineage back to former Bot
  const bots = [{ id: 'bot-a', name: 'Alpha', folderWorkspaceId: 'folder-bot-a', agent: 'claude' }];
  const stateReleased = {
    worktreesByRepo: {
      r1: [
        { id: 'wt-released', botOwner: { botId: 'bot-a', released: true } },
        { id: 'wt-released-with-parent', parentWorktreeId: 'folder-bot-a', botOwner: { botId: 'bot-a', released: true } },
        { id: 'wt-released-with-lineage', botOwner: { botId: 'bot-a', released: true } },
        { id: 'wt-child-of-released', parentWorktreeId: 'wt-released-with-parent' },
        { id: 'wt-active', botOwner: { botId: 'bot-a', released: false } },
        { id: 'wt-legacy', botOwner: { botId: 'bot-a' } },
      ],
    },
    worktreeLineageById: {
      'wt-released-with-lineage': { parentWorktreeId: 'folder-bot-a' },
    },
    workspaceLineageByChildKey: {
      'folder-released-with-lineage': { parentWorktreeId: 'folder-bot-a' },
    },
    folderWorkspaces: [
      { id: 'folder-released', botOwner: { botId: 'bot-a', released: true } },
      { id: 'folder-released-with-lineage', botOwner: { botId: 'bot-a', released: true } },
    ],
  };
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(stateReleased, 'wt-released', bots), null);
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(stateReleased, 'wt-released-with-parent', bots), null, 'P1-3: released worktree must NOT climb parentWorktreeId back to former Bot');
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(stateReleased, 'wt-released-with-lineage', bots), null, 'P1-3: released worktree must NOT climb worktreeLineageById back to former Bot');
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(stateReleased, 'wt-child-of-released', bots), null, 'P1-3: child of released worktree must stop at released ancestor');
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(stateReleased, 'folder-released', bots), null);
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(stateReleased, 'folder-released-with-lineage', bots), null, 'P1-3: released folderWorkspace must NOT climb workspaceLineageByChildKey back to former Bot');
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(stateReleased, 'wt-active', bots)?.id, 'bot-a');
  assert.equal(bridgeMod.resolveBotOwnerForWorktree(stateReleased, 'wt-legacy', bots)?.id, 'bot-a');

  // 1b. P1-2: Idle Bot Home tab must NOT leak stale agentLaunchConfigByPaneKey on cross-agent switch OR same-agent model edit
  const homePaneKey = 'structured-agent-session-sid-idle-home:default';
  const makeIdleBotState = (launchEntry, extraStatus = {}) => ({
    activeView: 'terminal',
    activeWorktreeId: 'folder:folder-bot-p12',
    repos: [],
    worktreesByRepo: {},
    folderWorkspaces: [{ id: 'folder-bot-p12', displayName: 'SwitchBot' }],
    unifiedTabsByWorktree: {
      'folder:folder-bot-p12': [
        { id: 'tab-idle-home', contentType: 'agent-session', entityId: 'sid-idle-home', agentSessionAgent: 'claude', label: 'Home' },
      ],
      'wt-p12': [
        { id: 'tab-omitted', contentType: 'agent-session', entityId: 'sess-omitted', agentSessionAgent: 'codex', label: 'Tab' },
      ],
    },
    tabsByWorktree: {},
    agentLaunchConfigByPaneKey: {
      [homePaneKey]: launchEntry,
      'structured-agent-session-sess-omitted:default': { agent: 'claude', launchConfig: { model: 'claude-opus-4-6' } },
    },
    agentStatusByPaneKey: extraStatus,
    acknowledgedAgentsByPaneKey: {},
    manuallyUnreadTurnsByPaneKey: {},
  });

  // Case A: Bot switched claude -> codex (gpt-5.4) with idle Home tab & stale claude launch config
  const botCrossSwitched = [
    { id: 'bot-p12', name: 'SwitchBot', folderWorkspaceId: 'folder-bot-p12', chatSessionId: 'sid-idle-home', agent: 'codex', launch: { model: 'gpt-5.4' } },
  ];
  const resCross = bridgeMod.discoverLiveConversations(
    { getState: () => makeIdleBotState({ agent: 'claude', launchConfig: { model: 'claude-opus-4-6' } }) },
    botCrossSwitched
  );
  assert.equal(resCross[0].agentType, 'codex');
  assert.equal(resCross[0].species, 'dragon');
  assert.equal(resCross[0].model, 'gpt-5.4', 'P1-2: cross-agent Bot switch on idle Home tab must report gpt-5.4, NOT stale claude-opus-4-6');

  // Case A2: Cross-agent switch without b.launch.model must STILL block stale claude launch config
  const botCrossNoLaunchModel = [
    { id: 'bot-p12', name: 'SwitchBot', folderWorkspaceId: 'folder-bot-p12', chatSessionId: 'sid-idle-home', agent: 'codex' },
  ];
  const resCrossNoModel = bridgeMod.discoverLiveConversations(
    { getState: () => makeIdleBotState({ agent: 'claude', launchConfig: { model: 'claude-opus-4-6' } }) },
    botCrossNoLaunchModel
  );
  assert.notEqual(resCrossNoModel[0].model, 'claude-opus-4-6', 'P1-2: buildIdleChatFromTab must pass resolved agentType so stale cross-agent launchConfig is blocked');

  // Case B: Same-agent per-bot model edit (claude-sonnet-4-5 -> claude-opus-4-6) must beat stale same-agent launchConfig on idle Home tab
  const botSameAgentEdited = [
    { id: 'bot-p12', name: 'SwitchBot', folderWorkspaceId: 'folder-bot-p12', chatSessionId: 'sid-idle-home', agent: 'claude', launch: { model: 'claude-opus-4-6' } },
  ];
  const resSameEdited = bridgeMod.discoverLiveConversations(
    { getState: () => makeIdleBotState({ agent: 'claude', launchConfig: { model: 'claude-sonnet-4-5' } }) },
    botSameAgentEdited
  );
  assert.equal(resSameEdited[0].model, 'claude-opus-4-6', 'P1-2: same-agent Bot launch.model edit must immediately supersede stale idle launchConfig');

  // Case C: discoverLiveConversations passes resolved tab agentType into resolveModelSync even when entry.agentType is omitted
  const resOmittedAgent = bridgeMod.discoverLiveConversations(
    {
      getState: () =>
        makeIdleBotState(
          { agent: 'claude', launchConfig: { model: 'claude-opus-4-6' } },
          { 'structured-agent-session-sess-omitted:default': { worktreeId: 'wt-p12', state: 'working' } }
        ),
    },
    [],
    { includeResidentBots: false }
  );
  assert.equal(resOmittedAgent[0].agentType, 'codex');
  assert.notEqual(resOmittedAgent[0].model, 'claude-opus-4-6', 'P1-2: discoverLiveConversations must pass resolved agentType into resolveModelSync');

  // 2. Terminal auto account switch (#61080/#59801/#61644) + AgentTurnFailure.resetsAt tolerance
  const failureWithReset = bridgeMod.classifyWorkPhase({
    state: 'done',
    agentType: 'claude',
    mainAgent: {
      outcome: 'failure',
      failure: {
        kind: 'rate_limit',
        message: 'Quota exceeded, switching account',
        resetsAt: '2026-12-12T00:00:00Z',
      },
    },
  });
  assert.equal(failureWithReset.phase, 'attention');
  assert.equal(failureWithReset.subPhase, 'error');
  assert.equal(failureWithReset.error, 'Quota exceeded, switching account');

  // 3. Quiet bot side-chat auto-close (#60211/#61315/#62410): removing a quiet background side chat keeps Resident Bot & tabbed side chats intact
  const botWithSideChats = [
    { id: 'bot-q', name: 'QuietBot', folderWorkspaceId: 'folder-bot-q', chatSessionId: 'sid-home-q', agent: 'claude' },
  ];
  const makeQuietState = (includeQuietSide) => ({
    activeView: 'terminal',
    activeWorktreeId: 'folder:folder-bot-q',
    repos: [],
    worktreesByRepo: {},
    folderWorkspaces: [{ id: 'folder-bot-q', displayName: 'QuietBot' }],
    unifiedTabsByWorktree: {
      'folder:folder-bot-q': [
        { id: 't-home', contentType: 'agent-session', entityId: 'sid-home-q', label: 'Home' },
        { id: 't-tabbed', contentType: 'agent-session', entityId: 'sid-tabbed-q', label: 'Tabbed Side' },
      ],
    },
    tabsByWorktree: {},
    agentStatusByPaneKey: {
      'structured-agent-session-sid-tabbed-q:default': { worktreeId: 'folder:folder-bot-q', agentType: 'claude', state: 'working' },
      ...(includeQuietSide
        ? { 'structured-agent-session-sid-quiet-q:default': { worktreeId: 'folder:folder-bot-q', agentType: 'claude', state: 'done', turnCompletedAt: Date.now() } }
        : {}),
    },
    acknowledgedAgentsByPaneKey: {},
    manuallyUnreadTurnsByPaneKey: {},
  });
  const beforeClose = bridgeMod.discoverLiveConversations({ getState: () => makeQuietState(true) }, botWithSideChats);
  const afterClose = bridgeMod.discoverLiveConversations({ getState: () => makeQuietState(false) }, botWithSideChats);
  assert.equal(beforeClose.length, 1);
  assert.equal(afterClose.length, 1);
  assert.equal(afterClose[0].paneKey, 'bot:bot-q');
  assert.equal(afterClose[0].phaseInfo.phase, 'working');

  // 4. New species & micro-crystal mappings: dsb (DeepSeek Build) & bigmodel (#61383)
  assert.equal(bridgeMod.resolveAgentSpecies('dsb'), 'whale');
  assert.equal(terrainMod.resolveAgentSpecies('dsb'), 'whale');
  assert.equal(insigniaMod.resolveModelFamily('', 'dsb')?.id, 'deepseek');
  assert.equal(insigniaMod.resolveModelFamily('bigmodel-coding', '')?.id, 'glm');
  assert.equal(insigniaMod.resolveModelFamily('', 'bigmodel')?.id, 'glm');
  assert.equal(insigniaMod.resolveModelFamily('', 'z.ai')?.id, 'glm');
});

test('Gate 25.5: Terrain physics (#60182 right-sidebar-panel-column & #60974 browser-overlays exclusion) and Settings UI (#61569 lazy Suspense & #61193 left PluginStatusBarItems)', () => {
  // 1. Terrain Physics: [data-right-sidebar-panel-column] creates right wall, [data-client-hosted-browser-overlays] excluded from dividers
  const env = createDomTree(1600, 1000);
  const statusBar = env.mkEl('footer', makeRect(0, 976, 1600, 24), { 'data-orca-status-bar': '' });
  const rightCol = env.mkEl('div', makeRect(1260, 40, 340, 936), { 'data-right-sidebar-panel-column': '' });
  const browserOverlay = env.mkEl('div', makeRect(300, 320, 700, 360), { 'data-client-hosted-browser-overlays': '' });
  const overlayLine = env.mkEl('div', makeRect(300, 400, 700, 2), {}, 'border-b');
  overlayLine.style.borderBottomWidth = '1px';
  overlayLine.style.borderBottomStyle = 'solid';
  overlayLine.style.borderBottomColor = 'rgba(255, 255, 255, 0.25)';
  browserOverlay.appendChild(overlayLine);
  env.body.appendChild(statusBar);
  env.body.appendChild(rightCol);
  env.body.appendChild(browserOverlay);

  const terrain = terrainMod.extractOrcaTerrain(env.doc, { width: 1600, height: 1000 });
  const rightWall = terrain.walls.find((w) => w.id === 'wall:right-sidebar');
  assert.ok(rightWall, '#60182 [data-right-sidebar-panel-column] must produce wall:right-sidebar');
  assert.equal(rightWall.x1, 1260);
  const ghostOverlayFloor = terrain.floors.find((f) => f.role === 'uiDivider' && Math.abs(f.y1 - 400) <= 6);
  assert.equal(ghostOverlayFloor, undefined, '#60974 [data-client-hosted-browser-overlays] descendants must NEVER become divider ledges');
  const overlayExcl = terrain.exclusions.find((e) => e.rect && Math.abs(e.rect.x - 300) <= 2 && Math.abs(e.rect.y - 320) <= 2);
  assert.ok(overlayExcl, '#60974 [data-client-hosted-browser-overlays] must be recorded as a modal/overlay exclusion zone');

  // 2. Settings UI: #61569 lazy <Suspense> Appearance mount + #61193 left+right PluginStatusBarItems trigger placement
  const sEnv = createDomTree(1600, 1000);
  const statusBar2 = sEnv.mkEl('div', makeRect(0, 976, 1600, 24), { 'data-orca-status-bar': '' });
  const leftPlugins = sEnv.mkEl('div', makeRect(8, 978, 80, 20), { 'data-plugin-status-items': 'left' });
  const usageArea = sEnv.mkEl('div', makeRect(96, 978, 420, 20), { 'data-usage-area': '' });
  const rightPlugins = sEnv.mkEl('div', makeRect(1480, 978, 110, 20), { 'data-plugin-status-items': 'right' });
  statusBar2.appendChild(leftPlugins);
  statusBar2.appendChild(usageArea);
  statusBar2.appendChild(rightPlugins);

  // Initially Settings shell has nav on Appearance, but lazy <Suspense> section has NOT resolved yet!
  const settingsShell = sEnv.mkEl('div', makeRect(0, 0, 1600, 976), {}, 'settings-view-shell');
  const sidebar = sEnv.mkEl('aside', makeRect(0, 0, 280, 976), { 'data-settings-sidebar': '' });
  const navBtn = sEnv.mkEl('button', makeRect(12, 300, 240, 32), { 'aria-current': 'page', 'data-current': 'true' });
  navBtn.textContent = 'Appearance';
  sidebar.appendChild(navBtn);
  const card = sEnv.mkEl('div', makeRect(280, 0, 1320, 976), { 'data-settings-card': '' });
  const loadingFallback = sEnv.mkEl('div', makeRect(500, 100, 720, 48));
  loadingFallback.textContent = 'Loading...';
  card.appendChild(loadingFallback);
  settingsShell.appendChild(sidebar);
  settingsShell.appendChild(card);
  sEnv.body.appendChild(settingsShell);
  sEnv.body.appendChild(statusBar2);

  const ui = settingsUiMod.mountOrcaSettingsUi({
    document: sEnv.doc,
    window: sEnv.win,
    config: { enabled: true, theme: 'auto' },
    onConfigChange: () => {},
  });
  try {
    // Status bar trigger mounts cleanly right after [data-usage-area], between left and right PluginStatusBarItems (#61193)
    const trigger = sEnv.doc.getElementById('orca-prism-statusbar-trigger');
    assert.ok(trigger, 'Status bar trigger must mount alongside #61193 left+right PluginStatusBarItems');
    assert.equal(usageArea.nextSibling, trigger, 'Trigger must sit right after [data-usage-area]');

    // Before Suspense resolves, card is not prematurely mounted on fallback placeholder
    assert.equal(sEnv.doc.getElementById('orca-prism-appearance-card'), null);

    // Simulate #61569 lazy <Suspense> resolving the AppearanceSettingsSection chunk
    loadingFallback.remove();
    const appSection = sEnv.mkEl('section', makeRect(500, 100, 720, 800), { id: 'appearance', 'data-settings-section': 'appearance' });
    const headerWrap = sEnv.mkEl('div', makeRect(500, 100, 720, 48));
    const h2 = sEnv.mkEl('h2', makeRect(500, 100, 200, 32));
    h2.textContent = 'Appearance';
    headerWrap.appendChild(h2);
    const nativeGroup = sEnv.mkEl('div', makeRect(500, 164, 720, 300));
    const nativeHeading = sEnv.mkEl('h3', makeRect(500, 164, 120, 24), { 'data-settings-group-heading': '' });
    nativeHeading.textContent = 'Interface';
    nativeGroup.appendChild(nativeHeading);
    appSection.appendChild(headerWrap);
    appSection.appendChild(nativeGroup);
    card.appendChild(appSection);

    ui.rescan();
    assert.ok(
      sEnv.doc.getElementById('orca-prism-appearance-card'),
      '#61569 Appearance card must mount cleanly once lazy Suspense chunk resolves'
    );
  } finally {
    ui.dispose();
  }
  assert.equal(sEnv.doc.getElementById('orca-prism-appearance-card'), null);
  assert.equal(sEnv.doc.getElementById('orca-prism-statusbar-trigger'), null);
});
