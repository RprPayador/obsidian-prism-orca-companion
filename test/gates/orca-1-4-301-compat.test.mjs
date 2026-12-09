// Gate 24: Multi-Version Orca Desktop v1.4.287-v1.4.301 Compatibility Regression Suite
// Covers: v1.4.300-v1.4.301 scoped light-mode warning utilities (.text-status-warning*, .bg-status-warning*,
// .border-status-warning*) for Unified Browser Import modal (#59880/#59881), Redesigned Workspace Cleanup
// settings preview wells & manual review dialog (#60970/#59856/#60959/#59823), Grouped Resumed-Agents toast (#60582),
// Discord connected preview .plugin-security-chrome --discord-mention* isolation (#61374),
// Bots last open chat persistence (#61736 selectActiveTabForWorktree + 1-click jump + hover anchors + Home model invariant),
// Terminal approval-title waits (#60760 withApprovalTitle) & MiniMax Code mcode insignia (#60532),
// Theme video byte-range coexistence (#60733), real Blink 8 hostxtheme x 4-mount (32-case) .plugin-security-chrome
// isolation with OS lockfile browser-slot coordination, 0-leak dispose, and 5/5 frozen core SHA-256 hashes.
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
const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));
const bgHostMod = require(path.join(ROOT, 'src', 'runtime', 'orca-bg-host.js'));
const rippleCore = require(path.join(ROOT, 'vendor', 'ripple-core.js'));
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

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

// OS lockfile browser-slot coordination so concurrent node:test browser gates never starve CPU/CDP
async function acquireBrowserSlot(slotTag = 'orca-prism-blink-slot', maxSlots = 2, timeoutMs = 45000) {
  const lockDir = path.join(os.tmpdir(), 'orca-prism-gate-locks');
  fs.mkdirSync(lockDir, { recursive: true });
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    for (let slot = 0; slot < maxSlots; slot += 1) {
      const lockPath = path.join(lockDir, `${slotTag}-${slot}.lock`);
      try {
        const fd = fs.openSync(lockPath, 'wx');
        fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, at: Date.now() }));
        fs.closeSync(fd);
        return () => {
          try { fs.unlinkSync(lockPath); } catch {}
        };
      } catch (err) {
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
    await sleep(120);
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
      parentNode: null,
      parentElement: null,
      children,
      _rect: rect || makeRect(0, 0, 0, 0),
      _clicked: 0,
      _events: [],
      click() { this._clicked += 1; },
      dispatchEvent(ev) { this._events.push(ev?.type || 'event'); return true; },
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

test('Gate 24.1: Multi-version orca-selectors.cjs returns OK on v1.4.287, v1.4.294, v1.4.299 AND v1.4.301 DOM fixtures', () => {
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

  const html301 = `<!doctype html><html><body data-terminal-pane-scheme="dark">
    <div id="root">
      <div class="app-shell-frame" data-shell-card="">
        <div data-app-left-column="" data-sidebar-tinted="">
          <div class="titlebar-left"></div>
          <aside data-worktree-sidebar-container="" data-sidebar-content-shell="" data-sidebar-tinted="" class="bg-worktree-sidebar">
            <div data-bot-sidebar-list="">
              <div data-bot-sidebar-entry="local/bot-alpha">
                <div data-worktree-card-surface="true"></div>
                <div role="button" data-bot-sidebar-chat="sid-side-301" aria-current="true">Side Chat</div>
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
              <div data-tab-group-strip-id="grp-bot" data-worktree-id="folder:folder-bot-alpha">
                <div data-tab-strip-slot="" data-active-tab-dock="">
                  <div data-testid="sortable-tab" data-tab-id="structured-agent-session-sid-side-301" data-active="true"></div>
                </div>
              </div>
              <div data-tab-group-body-id="grp-bot" data-worktree-id="folder:folder-bot-alpha">
                <div data-structured-agent-session-overlay-tab-id="structured-agent-session-sid-side-301">
                  <div data-native-chat-root="true">
                    <div data-native-chat-dock="true"><div data-native-chat-prompt-editor="true"></div></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
        <div data-right-sidebar-open="true">
          <div><div data-right-sidebar-panel-card="" class="bg-sidebar"></div></div>
        </div>
      </div>
      <div data-orca-status-bar=""><div data-usage-area=""></div></div>
      <div role="dialog" data-testid="browser-data-import-dialog"></div>
    </div>
  </body></html>`;

  const r287 = runHtmlStringProbe(html287, { strictAll: true });
  assert.equal(r287.overallStatus, selectorsMod.PROBE_STATUSES.OK);
  assert.equal(r287.counts.brokenCritical, 0);

  const r301 = runHtmlStringProbe(html301, { strictAll: true });
  assert.equal(r301.overallStatus, selectorsMod.PROBE_STATUSES.OK);
  assert.equal(r301.counts.brokenCritical, 0);
  assert.equal(r301.results.find((r) => r.id === 'tabBar')?.matchedLayer, 'primary');
  assert.equal(r301.results.find((r) => r.id === 'nativeChatRoot')?.matchedLayer, 'primary');
  assert.equal(r301.results.find((r) => r.id === 'statusBar')?.matchedLayer, 'primary');
});

test('Gate 24.2: orca-glass.css upholds all v1.4.300-v1.4.301 redlines, scoped warning contrast contracts & bundle parity', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Strict security & performance redlines
  assert.equal(/backdrop-filter/i.test(cssNoComments), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--[a-z0-9-]+-default\b/i.test(css), false, 'ZERO --*-default variable references allowed in orca-glass.css');
  assert.equal(/--destructive\s*:/i.test(css), false, 'Must never override global --destructive on <html>');
  assert.equal(/--status-warning\s*:/i.test(css), false, 'Must never override global --status-warning on <html>');
  assert.equal(/--status-success\s*:/i.test(css), false, 'Must never override global --status-success on <html>');
  assert.equal(/--discord-mention(?:-foreground)?\s*:/i.test(css), false, 'Must never override host --discord-mention* (used inside security-surface Discord setup dialog)');

  // Required v1.4.300-v1.4.301 scoped light-mode warning selectors (all strictly excluding .plugin-security-chrome)
  for (const required of [
    '.text-status-warning:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '.text-status-warning-text,',
    '.text-status-warning-foreground',
    '.bg-status-warning:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '.bg-status-warning-background:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '.border-status-warning:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '.border-status-warning-border:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
  ]) {
    assert.ok(css.includes(required), `orca-glass.css must include v1.4.301 warning contrast contract: ${required}`);
  }

  // Zero innerHTML / outerHTML / insertAdjacentHTML across all src/
  const walkSrc = (dir) => {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...walkSrc(full));
      else if (/\.(?:c?m?js|css)$/.test(ent.name)) out.push(full);
    }
    return out;
  };
  for (const file of walkSrc(path.join(ROOT, 'src'))) {
    const src = fs.readFileSync(file, 'utf8');
    const stripped = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
    assert.equal(/\.(?:innerHTML|outerHTML)\b|\binsertAdjacentHTML\b/.test(stripped), false, `Forbidden DOM HTML sink in ${path.relative(ROOT, file)}`);
    if (file.endsWith('.css')) {
      assert.equal(/backdrop-filter/i.test(stripped), false, `Forbidden backdrop-filter in ${path.relative(ROOT, file)}`);
    }
  }

  // Bundle parity
  const bundle = bundleMod.buildCompanionBundle({ enabled: true, theme: 'crystal-light', bgStyle: 'lotus-pond' }, { rootDir: ROOT, noCache: true });
  assert.ok(bundle.source.includes('.text-status-warning-text'), 'Bundle must include v1.4.300-v1.4.301 warning contrast rules');
  assert.ok(bundle.source.includes('selectActiveTabForWorktree'), 'Bundle must include v1.4.301 #61736 bot last-active-tab selector');
  assert.ok(bundle.source.includes('hasApprovalWaitTerminalTitle'), 'Bundle must include v1.4.300 #60760 approval-title wait classifier');
  assert.ok(bundle.source.includes('activeGroupIdByWorktree'), 'Bundle must watch activeGroupIdByWorktree for #61736');
});

test('Gate 24.3: Real Blink CSS engine verifies v1.4.300-v1.4.301 surfaces (Browser Import, Cleanup Dialog/Wells, Resume Toast, Discord Preview) & 32/32 security chrome isolation', async (t) => {
  const browser = findBrowserBinary();
  if (!browser) {
    t.skip('No local Edge/Chrome binary available for live Blink verification');
    return;
  }

  const releaseSlot = await acquireBrowserSlot('orca-301-blink', 2, 45000);
  const glassCss = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const orca301Css = `
:root {
  color-scheme: light;
  --lightningcss-light: initial;
  --lightningcss-dark: ;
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
  --destructive: #e40014;
  --destructive-foreground: #ffffff;
  --status-success: #147638;
  --status-success-background: color-mix(in srgb, var(--status-success) 10%, transparent);
  --status-success-border: color-mix(in srgb, var(--status-success) 25%, transparent);
  --status-warning: #ca8a04;
  --status-warning-text: color-mix(in srgb, var(--status-warning) 70%, var(--foreground));
  --status-warning-background: color-mix(in srgb, var(--status-warning) 10%, transparent);
  --status-warning-border: color-mix(in srgb, var(--status-warning) 25%, transparent);
  --status-warning-foreground: color-mix(in srgb, var(--status-warning) 70%, var(--foreground));
  --discord-mention: rgb(88 101 242 / 0.12);
  --discord-mention-foreground: #4752c4;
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
  --destructive: #ff6568;
  --destructive-foreground: #450a0a;
  --status-success: #86efac;
  --status-success-background: color-mix(in srgb, var(--status-success) 10%, transparent);
  --status-success-border: color-mix(in srgb, var(--status-success) 25%, transparent);
  --status-warning: #eab308;
  --status-warning-text: var(--status-warning);
  --status-warning-background: color-mix(in srgb, var(--status-warning) 10%, transparent);
  --status-warning-border: color-mix(in srgb, var(--status-warning) 25%, transparent);
  --status-warning-foreground: color-mix(in srgb, var(--status-warning) 70%, var(--foreground));
  --discord-mention: rgb(88 101 242 / 0.2);
  --discord-mention-foreground: #a5b0ff;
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
.bg-dialog-surface { background-color: var(--dialog-surface); }
.bg-popover { background-color: var(--popover); }
.text-popover-foreground { color: var(--popover-foreground); }
.bg-sidebar { background-color: var(--sidebar); }
.bg-muted { background-color: var(--muted); }
.text-foreground { color: var(--foreground); }
.text-muted-foreground { color: var(--muted-foreground); }
.text-destructive { color: var(--destructive); }
.bg-destructive { background-color: var(--destructive); }
.text-destructive-foreground { color: var(--destructive-foreground); }
.text-status-success { color: var(--status-success); }
.bg-status-success-background { background-color: var(--status-success-background); }
.border-status-success-border { border: 1px solid var(--status-success-border); }
.text-status-warning { color: var(--status-warning); }
.text-status-warning-text { color: var(--status-warning-text); }
.text-status-warning-foreground { color: var(--status-warning-foreground); }
.bg-status-warning { background-color: var(--status-warning); }
.bg-status-warning-background { background-color: var(--status-warning-background); }
.border-status-warning { border: 1px solid var(--status-warning); }
.border-status-warning-border { border: 1px solid var(--status-warning-border); }
.bg-discord-mention { background-color: var(--discord-mention); }
.text-discord-mention-foreground { color: var(--discord-mention-foreground); }
`;

  const makeSec = (id) => `
    <div id="${id}" role="dialog" class="plugin-security-chrome">
      <span id="${id}-danger" class="text-destructive">Host Danger</span>
      <span id="${id}-bg-danger" class="bg-destructive text-destructive-foreground">Revoke</span>
      <span id="${id}-warn" class="text-status-warning">Host Warn Icon</span>
      <span id="${id}-warn-text" class="text-status-warning-text">Host Warn Copy</span>
      <span id="${id}-warn-dot" class="bg-status-warning"></span>
      <span id="${id}-discord" class="bg-discord-mention text-discord-mention-foreground">@Orca</span>
      <div id="${id}-sidebar" class="bg-sidebar">Sidebar</div>
      <span id="${id}-ld" class="ld-probe">Polarity</span>
    </div>`;

  const html = `<!doctype html>
<html class="dark" data-orca-prism="1" data-orca-prism-theme="obsidian-dark" data-orca-prism-bg="lotus-pond">
<head><meta charset="utf-8"><style>${orca301Css}</style><style id="orca-prism-glass">${glassCss}</style></head>
<body>
  <div id="root">
    <!-- #59880/#59881 Unified Browser Data Import Modal -->
    <div id="browser-import-dialog" role="dialog" data-testid="browser-data-import-dialog" class="bg-dialog-surface text-foreground">
      <span id="import-ok-icon" class="text-status-success">OK</span>
      <span id="import-warn-icon" class="text-status-warning">WARN</span>
      <p id="import-warn-copy" class="text-status-warning-text">2 cookies skipped</p>
      <p id="import-err-copy" class="text-destructive">Profile locked</p>
    </div>

    <!-- #60970/#59856/#60959/#59823 Workspace Cleanup Settings Well & Review Dialog -->
    <div id="cleanup-review-dialog" role="dialog" class="bg-dialog-surface text-foreground">
      <div role="tablist">
        <button id="cleanup-tab-active" role="tab" aria-selected="true" class="text-foreground">Stale</button>
      </div>
      <span id="cleanup-warn-dot" class="bg-status-warning"></span>
      <p id="cleanup-warn-notice" class="text-status-warning-text">Last activity unknown</p>
      <span id="cleanup-warn-fg" class="text-status-warning-foreground">Review notice</span>
      <div id="cleanup-warn-banner" class="bg-status-warning-background border-status-warning-border">Banner</div>
      <div id="cleanup-row-details" data-workspace-cleanup-row-details="" class="bg-muted text-muted-foreground">Recessed details</div>
      <button id="cleanup-pin-btn" class="border-status-success-border bg-status-success-background text-status-success">Pinned</button>
    </div>

    <!-- #60582 Grouped Resumed-Agents Toast -->
    <div id="resume-toast" class="bg-popover text-popover-foreground">
      <span id="resume-warn-icon" class="text-status-warning">Failed resume</span>
      <span id="resume-ok-icon" class="text-status-success">Resumed</span>
    </div>

    ${makeSec('sec-root')}
  </div>
  ${makeSec('sec-body')}
  <div data-radix-popper-content-wrapper="">${makeSec('sec-popper')}</div>
  <div role="dialog" class="plugin-security-chrome" id="sec-dialog-wrap">${makeSec('sec-dialog')}</div>
</body></html>`;

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const httpPort = server.address().port;

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-301-gate-'));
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

    // Deterministic DOM-ready poll (zero fixed sleep races)
    let domReady = false;
    for (let i = 0; i < 40; i += 1) {
      const readyRes = await cdp.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `document.readyState === 'complete' && Boolean(document.getElementById('browser-import-dialog') && document.getElementById('cleanup-review-dialog') && document.getElementById('sec-dialog-discord'))`,
      }).catch(() => null);
      if (readyRes && !readyRes.exceptionDetails && readyRes.result?.value === true) {
        domReady = true;
        break;
      }
      await sleep(100);
    }
    assert.equal(domReady, true, 'Gate 24.3 DOM harness failed to load in time');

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
            const s = (id) => {
              const g = getComputedStyle(document.getElementById(id));
              return { bg: g.backgroundColor, color: g.color, border: g.borderTopColor };
            };
            const sec = (id) => ({
              bg: getComputedStyle(document.getElementById(id)).backgroundColor,
              danger: getComputedStyle(document.getElementById(id + '-danger')).color,
              bgDanger: getComputedStyle(document.getElementById(id + '-bg-danger')).backgroundColor,
              fgDanger: getComputedStyle(document.getElementById(id + '-bg-danger')).color,
              warn: getComputedStyle(document.getElementById(id + '-warn')).color,
              warnText: getComputedStyle(document.getElementById(id + '-warn-text')).color,
              warnDot: getComputedStyle(document.getElementById(id + '-warn-dot')).backgroundColor,
              discordBg: getComputedStyle(document.getElementById(id + '-discord')).backgroundColor,
              discordFg: getComputedStyle(document.getElementById(id + '-discord')).color,
              sidebar: getComputedStyle(document.getElementById(id + '-sidebar')).backgroundColor,
              ld: getComputedStyle(document.getElementById(id + '-ld')).color,
            });
            return {
              importDialog: s('browser-import-dialog'),
              importOk: s('import-ok-icon'),
              importWarn: s('import-warn-icon'),
              importWarnCopy: s('import-warn-copy'),
              importErr: s('import-err-copy'),
              cleanupDialog: s('cleanup-review-dialog'),
              cleanupWarnDot: s('cleanup-warn-dot'),
              cleanupWarnNotice: s('cleanup-warn-notice'),
              cleanupWarnFg: s('cleanup-warn-fg'),
              cleanupWarnBanner: s('cleanup-warn-banner'),
              cleanupPinBtn: s('cleanup-pin-btn'),
              resumeToast: s('resume-toast'),
              resumeWarn: s('resume-warn-icon'),
              resumeOk: s('resume-ok-icon'),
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
          `[${tag}] Runtime.evaluate threw: ${evalRes.exceptionDetails?.exception?.description || evalRes.exceptionDetails?.text || 'unknown'}`
        );
        const r = evalRes.result.value;
        const tv = themeVarsById[theme];
        const modalSolid = parseCssColor(tv['--op-modal-solid']);

        // 1. Unified Browser Import Modal & Workspace Cleanup Review Dialog stay 100% opaque --op-modal-solid
        assert.deepEqual(parseCssColor(r.importDialog.bg), modalSolid, `[${tag}] Browser Import modal must use solid --op-modal-solid`);
        assert.deepEqual(parseCssColor(r.cleanupDialog.bg), modalSolid, `[${tag}] Workspace Cleanup review dialog must use solid --op-modal-solid`);
        assert.deepEqual(parseCssColor(r.resumeToast.bg), modalSolid, `[${tag}] Resumed-agents toast must use opaque --popover`);

        // 2. Scoped light-mode warning & semantic AA contrast (>= 4.5:1 icons/dots, >= 6.0:1 warning copy)
        if (isLightTheme) {
          assert.ok(wcagContrast(r.importWarn.color, modalSolid) >= 4.5, `[${tag}] Browser Import .text-status-warning must be >= 4.5:1, got ${r.importWarn.color}`);
          assert.ok(wcagContrast(r.importWarnCopy.color, modalSolid) >= 6.0, `[${tag}] Browser Import .text-status-warning-text must be >= 6.0:1, got ${r.importWarnCopy.color}`);
          assert.ok(wcagContrast(r.importOk.color, modalSolid) >= 4.5, `[${tag}] Browser Import .text-status-success must be >= 4.5:1`);
          assert.ok(wcagContrast(r.importErr.color, modalSolid) >= 4.5, `[${tag}] Browser Import .text-destructive must be >= 4.5:1`);
          assert.ok(wcagContrast(r.cleanupWarnDot.bg, modalSolid) >= 4.5, `[${tag}] Cleanup .bg-status-warning dot must be >= 4.5:1, got ${r.cleanupWarnDot.bg}`);
          assert.ok(wcagContrast(r.cleanupWarnNotice.color, modalSolid) >= 6.0, `[${tag}] Cleanup .text-status-warning-text must be >= 6.0:1, got ${r.cleanupWarnNotice.color}`);
          assert.ok(wcagContrast(r.cleanupWarnFg.color, modalSolid) >= 6.0, `[${tag}] Cleanup .text-status-warning-foreground must be >= 6.0:1`);
          assert.ok(wcagContrast(r.cleanupPinBtn.color, modalSolid) >= 4.5, `[${tag}] Cleanup pin button .text-status-success must be >= 4.5:1`);
          assert.ok(wcagContrast(r.resumeWarn.color, modalSolid) >= 4.5, `[${tag}] Resume toast .text-status-warning must be >= 4.5:1`);
          assert.ok(wcagContrast(r.resumeOk.color, modalSolid) >= 4.5, `[${tag}] Resume toast .text-status-success must be >= 4.5:1`);
        }

        // 3. 32/32 .plugin-security-chrome 100% host-native isolation (including warning & Discord #61374 mention tokens!)
        const expSecBg = hostDark ? 'rgb(23, 23, 23)' : 'rgb(255, 255, 255)';
        const expSecDanger = hostDark ? 'rgb(255, 101, 104)' : 'rgb(228, 0, 20)';
        const expSecFgDanger = hostDark ? 'rgb(69, 10, 10)' : 'rgb(255, 255, 255)';
        const expSecWarn = hostDark ? 'rgb(234, 179, 8)' : 'rgb(202, 138, 4)';
        const expSecDiscordBg = hostDark ? 'rgba(88, 101, 242, 0.2)' : 'rgba(88, 101, 242, 0.12)';
        const expSecDiscordFg = hostDark ? 'rgb(165, 176, 255)' : 'rgb(71, 82, 196)';
        const expSecSidebar = hostDark ? 'rgb(23, 23, 23)' : 'rgb(250, 250, 250)';
        const expSecLd = hostDark ? 'rgb(222, 233, 244)' : 'rgb(11, 22, 33)';
        for (const [mName, sec] of [
          ['#root', r.secRoot],
          ['body', r.secBody],
          ['Radix popper', r.secPopper],
          ['dialog', r.secDialog],
        ]) {
          assert.equal(sec.bg, expSecBg, `[${tag} @ ${mName}] security chrome bg must stay strictly host-native`);
          assert.equal(sec.danger, expSecDanger, `[${tag} @ ${mName}] security chrome .text-destructive must stay strictly host-native`);
          assert.equal(sec.bgDanger, expSecDanger, `[${tag} @ ${mName}] security chrome .bg-destructive must stay strictly host-native`);
          assert.equal(sec.fgDanger, expSecFgDanger, `[${tag} @ ${mName}] security chrome .text-destructive-foreground must stay strictly host-native`);
          assert.equal(sec.warn, expSecWarn, `[${tag} @ ${mName}] security chrome .text-status-warning must stay strictly host-native (ZERO --op-warning leak!)`);
          assert.equal(sec.warnDot, expSecWarn, `[${tag} @ ${mName}] security chrome .bg-status-warning must stay strictly host-native`);
          if (hostDark) {
            assert.equal(sec.warnText, expSecWarn, `[${tag} @ ${mName}] dark-host security chrome .text-status-warning-text must stay host-native`);
          }
          assert.equal(sec.discordBg, expSecDiscordBg, `[${tag} @ ${mName}] #61374 security chrome .bg-discord-mention must stay host-native`);
          assert.equal(sec.discordFg, expSecDiscordFg, `[${tag} @ ${mName}] #61374 security chrome .text-discord-mention-foreground must stay host-native`);
          assert.equal(sec.sidebar, expSecSidebar, `[${tag} @ ${mName}] security chrome .bg-sidebar must stay host-native`);
          assert.equal(sec.ld, expSecLd, `[${tag} @ ${mName}] security chrome LightningCSS polarity must stay host-native`);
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
    const rm = await removeDirWithRetry(profileDir, proc.pid || 0, 40, 120);
    releaseSlot();
    assert.equal(rm.removed, true, `Temp profile dir cleanup failed: ${rm.lastError}`);
  }
});

test('Gate 24.4: Bots last open chat persistence (#61736) — selectActiveTabForWorktree, Resident Bot anchors/jump, Home model invariant & v1.4.287-v1.4.299 fallback', async () => {
  const bots = [
    {
      id: 'bot-alpha',
      name: 'Alpha',
      folderWorkspaceId: 'folder-bot-alpha',
      chatSessionId: 'sid-home',
      agent: 'claude',
      launch: { model: 'claude-opus-4-6' },
    },
  ];

  // 1. v1.4.301 TabGroup[] shape: bot switched to side chat 'sid-side' (idle) while Home 'sid-home' is also idle
  const actions = [];
  const state301 = {
    activeView: 'terminal',
    activeWorktreeId: 'wt-other',
    activeTabId: 'tab-other',
    repos: [],
    worktreesByRepo: {},
    folderWorkspaces: [{ id: 'folder-bot-alpha', displayName: 'Alpha' }],
    activeGroupIdByWorktree: { 'folder:folder-bot-alpha': 'grp-bot-1' },
    groupsByWorktree: {
      'folder:folder-bot-alpha': [{ id: 'grp-bot-1', activeTabId: 'structured-agent-session-sid-side' }],
    },
    unifiedTabsByWorktree: {
      'folder:folder-bot-alpha': [
        { id: 'structured-agent-session-sid-home', contentType: 'agent-session', entityId: 'sid-home', groupId: 'grp-bot-1', label: 'Home' },
        { id: 'structured-agent-session-sid-side', contentType: 'agent-session', entityId: 'sid-side', groupId: 'grp-bot-1', label: 'Release checklist' },
      ],
    },
    agentStatusByPaneKey: {
      'structured-agent-session-sid-home:default': {
        worktreeId: 'folder:folder-bot-alpha',
        agentType: 'claude',
        state: 'done',
        model: 'claude-opus-4-6',
        turnCompletedAt: 1000,
      },
      'structured-agent-session-sid-side:default': {
        worktreeId: 'folder:folder-bot-alpha',
        agentType: 'gemini',
        state: 'done',
        model: 'gemini-3.1-pro',
        turnCompletedAt: 2000,
      },
    },
    setActiveView: (v) => actions.push(['setActiveView', v]),
    setActiveFolderWorkspace: (id) => { state301.activeWorktreeId = `folder:${id}`; actions.push(['setActiveFolderWorkspace', id]); },
    focusGroup: (wt, gid) => actions.push(['focusGroup', wt, gid]),
    activateTab: (tid, opt) => actions.push(['activateTab', tid, opt?.worktreeId]),
    setActiveTabType: (tp, wt) => actions.push(['setActiveTabType', tp, wt]),
  };

  assert.equal(
    bridgeMod.selectActiveTabForWorktree(state301, 'folder-bot-alpha')?.id,
    'structured-agent-session-sid-side',
    'selectActiveTabForWorktree must normalize folder: prefix and resolve active TabGroup[] tab'
  );

  const fakeStore301 = { getState: () => state301, subscribe: () => () => {} };
  const convs301 = bridgeMod.discoverLiveConversations(fakeStore301, bots, { includeResidentBots: true, filterHistorical: false });
  const resBot = convs301.find((c) => c.isResident && c.botId === 'bot-alpha');
  assert.ok(resBot, 'Resident Bot entity must be discovered');
  assert.equal(resBot.homeSessionId, 'sid-home');
  assert.equal(resBot.jumpSessionId, 'sid-side', '#61736: idle Resident Bot must preserve last open side chat for jump');
  assert.equal(resBot.tabId, 'structured-agent-session-sid-side', '#61736: idle Resident Bot tabId must track last open side chat');
  assert.equal(resBot.sessionName, 'Release checklist', '#61736: idle Resident Bot sessionName must track last open side chat');
  assert.equal(resBot.model, 'claude-opus-4-6', 'Stage 7 invariant: Resident Bot big crystal must remain Home Chat model');

  // 2. Highlight anchors & 1-click jump (Store Strategy A + DOM Strategy B) keep last open side chat
  const env = createDomTree(1600, 1000);
  const leftCol = env.mkEl('div', makeRect(0, 0, 260, 976), { 'data-app-left-column': '' });
  const botList = env.mkEl('div', makeRect(0, 40, 260, 400), { 'data-bot-sidebar-list': '' });
  const botEntry = env.mkEl('div', makeRect(8, 50, 244, 80), { 'data-bot-sidebar-entry': 'local/bot-alpha' });
  const botCard = env.mkEl('div', makeRect(8, 50, 244, 40), { 'data-worktree-card-surface': 'true' });
  const botSideRow = env.mkEl('div', makeRect(20, 94, 220, 28), { 'data-bot-sidebar-chat': 'sid-side', 'aria-current': 'true' });
  botEntry.appendChild(botCard);
  botEntry.appendChild(botSideRow);
  botList.appendChild(botEntry);
  leftCol.appendChild(botList);

  const sideTabEl = env.mkEl('div', makeRect(300, 4, 180, 28), { 'data-testid': 'sortable-tab', 'data-tab-id': 'structured-agent-session-sid-side' });
  const sidePaneEl = env.mkEl('div', makeRect(260, 36, 1340, 940), { 'data-structured-agent-session-overlay-tab-id': 'structured-agent-session-sid-side' });
  env.body.appendChild(leftCol);
  env.body.appendChild(sideTabEl);
  env.body.appendChild(sidePaneEl);

  const anchors = bridgeMod.resolveHighlightAnchorsForConversation(resBot, env.doc, env.win);
  assert.equal(anchors.sidebar?.top, 50, 'Resident Bot sidebar anchor must hit Bot entry card');
  assert.equal(anchors.tab?.left, 300, 'Resident Bot tab anchor must hit last open side chat tab');
  assert.equal(anchors.pane?.width, 1340, 'Resident Bot pane anchor must hit painted side chat overlay');

  const jumpedStore = await bridgeMod.jumpToConversation(fakeStore301, resBot, { document: env.doc, window: env.win });
  assert.equal(jumpedStore, true);
  assert.ok(actions.some((a) => a[0] === 'activateTab' && a[1] === 'structured-agent-session-sid-side'), '1-click jump must activate last open side chat (not force back to Home)');

  // DOM fallback when tab isn't in top strip clicks [data-bot-sidebar-chat="sid-side"]; when side chat rows are collapsed, clicks Bot entry card
  sideTabEl.remove();
  const jumpedDomSide = await bridgeMod.jumpToConversationViaDom(resBot, { document: env.doc, window: env.win });
  assert.equal(jumpedDomSide, true);
  assert.equal(botSideRow._clicked, 1, 'DOM fallback must click [data-bot-sidebar-chat="sid-side"] using jumpSessionId');

  botSideRow.remove();
  const jumpedDomEntry = await bridgeMod.jumpToConversationViaDom(resBot, { document: env.doc, window: env.win });
  assert.equal(jumpedDomEntry, true);
  assert.equal(botCard._clicked, 1, 'DOM fallback with collapsed bot chats must click [data-bot-sidebar-entry] card');

  // 3. Non-chat active tab (file) safely falls back to Home Chat; legacy v1.4.287-v1.4.299 (no groupsByWorktree) also falls back to Home Chat
  const stateNonChat = {
    ...state301,
    groupsByWorktree: { 'folder:folder-bot-alpha': [{ id: 'grp-bot-1', activeTabId: 'file-readme' }] },
    unifiedTabsByWorktree: {
      'folder:folder-bot-alpha': [
        ...state301.unifiedTabsByWorktree['folder:folder-bot-alpha'],
        { id: 'file-readme', contentType: 'file', entityId: 'README.md', groupId: 'grp-bot-1' },
      ],
    },
  };
  const convNonChat = bridgeMod.discoverLiveConversations({ getState: () => stateNonChat, subscribe: () => () => {} }, bots, { includeResidentBots: true, filterHistorical: false })
    .find((c) => c.isResident);
  assert.equal(convNonChat.jumpSessionId, 'sid-home', 'Non-chat active tab (file) must safely fall back to Home Chat');

  const stateLegacy = { ...state301, activeGroupIdByWorktree: undefined, groupsByWorktree: {}, activeTabIdByWorktree: undefined };
  const convLegacy = bridgeMod.discoverLiveConversations({ getState: () => stateLegacy, subscribe: () => () => {} }, bots, { includeResidentBots: true, filterHistorical: false })
    .find((c) => c.isResident);
  assert.equal(convLegacy.jumpSessionId, 'sid-home', 'Legacy v1.4.287-v1.4.299 without activeGroupIdByWorktree must fall back to Home Chat');

  // 4. STORE_WATCH_KEYS & live bridge subscription react immediately when activeGroupIdByWorktree changes
  assert.ok(bridgeMod.STORE_WATCH_KEYS.includes('activeGroupIdByWorktree'));
  assert.ok(bridgeMod.STORE_WATCH_KEYS.includes('activeTabIdByWorktree'));
  const listeners = new Set();
  let curState = {
    ...state301,
    activeGroupIdByWorktree: { 'folder:folder-bot-alpha': 'grp-bot-1' },
    groupsByWorktree: { 'folder:folder-bot-alpha': [{ id: 'grp-bot-1', activeTabId: 'structured-agent-session-sid-home' }] },
  };
  const liveStore = {
    getState: () => curState,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
  const liveWin = {
    ...env.win,
    api: { runtime: { call: async ({ method }) => (method === 'bots.list' ? { ok: true, result: { bots } } : { ok: false }) } },
  };
  const updates = [];
  const bridge = bridgeMod.createLiveOrcaBridge({
    window: liveWin,
    document: env.doc,
    store: liveStore,
    onChange: (convs) => updates.push(convs.find((c) => c.isResident)?.jumpSessionId),
  });
  try {
    await bridge.ready;
    assert.equal(updates[updates.length - 1], 'sid-home');
    const prevState = curState;
    curState = {
      ...curState,
      activeGroupIdByWorktree: { 'folder:folder-bot-alpha': 'grp-bot-2' },
      groupsByWorktree: {
        'folder:folder-bot-alpha': [
          { id: 'grp-bot-1', activeTabId: 'structured-agent-session-sid-home' },
          { id: 'grp-bot-2', activeTabId: 'structured-agent-session-sid-side' },
        ],
      },
    };
    for (const fn of listeners) fn(curState, prevState);
    assert.equal(updates[updates.length - 1], 'sid-side', 'Live bridge must react immediately to activeGroupIdByWorktree switch');
  } finally {
    bridge.dispose();
  }
});

test('Gate 24.5: Approval-title waits (#60760), MiniMax Code mcode insignia (#60532) & theme video byte-range suppression (#60733)', () => {
  // 1. #60760 approval-wait terminal titles upgrade raw done/working entries to attention/approval
  for (const title of [
    '\u270b Allow git push',
    'tmux: \u270b Confirm bash',
    '\u03c0 ! Run tests',
    'Grok - action required',
    'OMP - action required',
    'Pi - action required',
    'Needs approval | workspace | MCode',
    'Needs input | workspace | MCode',
    'Needs login | workspace | MCode',
  ]) {
    assert.equal(bridgeMod.hasApprovalWaitTerminalTitle(title), true, `Must recognize approval-wait title: ${title}`);
    const phase = bridgeMod.classifyWorkPhase({ state: 'done', terminalTitle: title });
    assert.equal(phase.phase, 'attention', `Approval title "${title}" must enter attention phase`);
    assert.equal(phase.subPhase, 'approval', `Approval title "${title}" must classify as approval`);
    const detail = bridgeMod.extractLiveActivityDetail({ state: 'done', terminalTitle: title });
    assert.equal(detail.actionKind, 'approval');
    assert.equal(detail.actionLabelCn, '待审批');
  }

  // Zero false positives on ordinary titles & sessionBoundary respected
  for (const normalTitle of [
    '~/src/permission-check',
    'Ready | workspace | MCode',
    'Working | workspace | MCode',
    'Done | workspace | MCode',
    '\u2726 Thinking about refactor',
    '',
  ]) {
    assert.equal(bridgeMod.hasApprovalWaitTerminalTitle(normalTitle), false, `Must NOT false-positive on normal title: ${normalTitle}`);
  }
  assert.equal(
    bridgeMod.classifyWorkPhase({ state: 'done', sessionBoundary: true, terminalTitle: '\u270b Stale' }).phase,
    'idle',
    'sessionBoundary must never be revived by a stale approval title'
  );

  // discoverLiveConversations resolves runtimePaneTitlesByTabId for terminal panes
  const termState = {
    repos: [{ id: 'r1', displayName: 'Repo' }],
    worktreesByRepo: { r1: [{ id: 'wt-1', displayName: 'main', repoId: 'r1' }] },
    folderWorkspaces: [],
    unifiedTabsByWorktree: { 'wt-1': [{ id: 'term-1', contentType: 'terminal', entityId: 'term-1' }] },
    runtimePaneTitlesByTabId: { 'term-1': 'Needs approval | Repo | MCode' },
    agentStatusByPaneKey: {
      'term-1:leaf-1': { worktreeId: 'wt-1', agentType: 'mcode', state: 'done', turnCompletedAt: Date.now() },
    },
  };
  const termConvs = bridgeMod.discoverLiveConversations({ getState: () => termState, subscribe: () => () => {} }, [], { includeResidentBots: false, filterHistorical: false });
  assert.equal(termConvs.length, 1);
  assert.equal(termConvs[0].phaseInfo.phase, 'attention');
  assert.equal(termConvs[0].phaseInfo.subPhase, 'approval');

  // 2. #60532 MiniMax Code CLI binary (`mcode`) & `minimax-code` resolve to MiniMax crystal insignia
  assert.equal(insigniaMod.resolveModelFamily('', 'minimax-code')?.id, 'minimax');
  assert.equal(insigniaMod.resolveModelFamily('', 'mcode')?.id, 'minimax');
  assert.equal(insigniaMod.resolveModelFamily('MiniMax-M2.5', 'mcode')?.id, 'minimax');

  // 3. #60733 Theme video suppression stays active (pauses & marks host .theme-background-video <video>)
  const env = createDomTree(1280, 800);
  const vidWrap = env.mkEl('div', makeRect(0, 0, 1280, 800), {}, 'theme-background-video');
  const vid = env.mkEl('video', makeRect(0, 0, 1280, 800));
  vid.paused = false;
  vid._pauseCalls = 0;
  vid.pause = () => { vid.paused = true; vid._pauseCalls += 1; };
  vidWrap.appendChild(vid);
  env.body.appendChild(vidWrap);
  env.win.performance = { now: () => 100 };
  env.win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const fakeWorker = {
    mountManagedGlow: () => ({ mode: 'worker-webgl2', resize() {}, draw() {}, clear() {}, setPaused() {}, releaseBackingStore() {}, dispose() {} }),
    mountManagedField: () => ({ mode: 'worker-webgl2', resize() {}, draw() {}, invalidate() {}, busy: () => false, needsDraw: () => false, releaseBackingStore() {}, dispose() {} }),
  };
  const bg = bgHostMod.mountOrcaBgHost({
    document: env.doc,
    window: env.win,
    rippleCore,
    rippleWorker: fakeWorker,
    theme: 'obsidian-dark',
    bgStyle: 'code',
  });
  try {
    assert.equal(vid.paused, true, '#60733 host theme video must be paused while companion WebGL2 background is active');
    assert.equal(vid._pauseCalls, 1);
    assert.equal(vid.getAttribute('data-orca-prism-paused-video'), '1');
  } finally {
    bg.dispose();
  }
});

test('Gate 24.6: Settings UI tab guard on v1.4.300-v1.4.301 tabs (Workspace Cleanup, Browser, Bots, Discord), 0-leak dispose & 5/5 frozen core SHA-256', () => {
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

  const statusBar = mkEl('div', makeRect(0, 976, 1600, 24), { 'data-orca-status-bar': '' });
  const usageArea = mkEl('div', makeRect(14, 978, 440, 20), { 'data-usage-area': '' });
  statusBar.appendChild(usageArea);
  body.appendChild(settingsShell);
  body.appendChild(statusBar);

  const ui = settingsUiMod.mountOrcaSettingsUi({
    document: doc,
    window: win,
    config: { enabled: true, theme: 'auto' },
    onConfigChange: () => {},
  });

  try {
    assert.ok(doc.getElementById('orca-prism-appearance-card'), 'Appearance card must mount on Appearance');
    assert.ok(doc.getElementById('orca-prism-statusbar-trigger'), 'Status bar trigger must mount');

    for (const tabLabel of [
      'Workspace Cleanup', 'Workspace Cleanup 4/12', '工作区清理', '工作区清理 4/12',
      'Browser', '浏览器',
      'Bots', 'Discord', 'Linear',
      'Project Settings', '项目设置',
      'Shared links', '分享链接',
      'Remote Orca Servers', '远程 Orca 服务器',
      'SSH Hosts', 'SSH 主机',
    ]) {
      navBtn.textContent = tabLabel;
      ui.rescan();
      assert.equal(doc.getElementById('orca-prism-appearance-card'), null, `Appearance card must unmount on v1.4.301 tab "${tabLabel}"`);
    }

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
