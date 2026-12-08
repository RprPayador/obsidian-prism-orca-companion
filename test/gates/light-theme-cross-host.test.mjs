// Gate 22 (Item 50): Cross-Host Light Theme Adaptation Regression Suite (crystal-light & alabaster-light on html.dark)
// Verifies zero residual dark blocks (luma < 140), zero dark pseudo-element/gradient veils,
// WCAG AA/AAA text & syntax legibility across real Orca v1.4.297 DOM components (left active Bot chat row,
// right sticky Item Detail header + worker capsules + bottom comment fade/composer, worktree hover/sticky rows,
// project monograms, collapsed messages, jump-latest button, code blocks, diff/tour/notice cards, monochrome icons),
// non-security portal color-scheme sync, cross-host settings UI accent specificity,
// 4-mount x 8 host x companion .plugin-security-chrome 0-deviation insulation, dark-theme non-regression, and 0-leak cleanup.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const orcaCdp = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));

const GLASS_CSS_PATH = path.join(ROOT, 'src', 'runtime', 'orca-glass.css');
const SETTINGS_UI_PATH = path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js');
const LIGHT_THEMES = ['crystal-light', 'alabaster-light'];
const DARK_THEMES = ['obsidian-dark', 'warm-dark'];
const ALL_THEMES = ['obsidian-dark', 'warm-dark', 'crystal-light', 'alabaster-light'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

function assertColorMatches(actualRaw, expectedRaw, message) {
  const a = parseCssColor(actualRaw);
  const e = parseCssColor(expectedRaw);
  assert.ok(a && e, `${message} (unparseable: actual=${actualRaw}, expected=${expectedRaw})`);
  for (let i = 0; i < 3; i += 1) {
    assert.ok(Math.abs(a[i] - e[i]) <= 1, `${message} (channel ${i}: actual=${actualRaw}, expected=${expectedRaw})`);
  }
  assert.ok(Math.abs(a[3] - e[3]) <= 0.01, `${message} (alpha: actual=${actualRaw}, expected=${expectedRaw})`);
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

function luma255([r, g, b]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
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

function extractThemeBlockVars(css, selectorPrefix) {
  const idx = css.indexOf(selectorPrefix);
  assert.ok(idx >= 0, `Missing CSS block for ${selectorPrefix}`);
  const open = css.indexOf('{', idx);
  const close = css.indexOf('}', open);
  assert.ok(open > idx && close > open, `Malformed CSS block for ${selectorPrefix}`);
  const body = css.slice(open + 1, close);
  const vars = {};
  for (const m of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    vars[m[1]] = m[2].trim();
  }
  return vars;
}

function extractSettingsUiCss() {
  const src = fs.readFileSync(SETTINGS_UI_PATH, 'utf8');
  const m = /const\s+UI_CSS\s*=\s*`([\s\S]*?)`;/.exec(src);
  assert.ok(m, 'Failed to locate UI_CSS template literal in src/runtime/orca-settings-ui.js');
  return m[1]
    .replace(/\$\{CARD_ID\}/g, 'orca-prism-appearance-card')
    .replace(/\$\{TRIGGER_ID\}/g, 'orca-prism-statusbar-trigger')
    .replace(/\$\{POPOVER_ID\}/g, 'orca-prism-quick-popover');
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
    try {
      st = fs.lstatSync(target);
    } catch {
      return;
    }
    if (st.isDirectory()) {
      let entries = [];
      try {
        entries = fs.readdirSync(target);
      } catch (err) {
        if (err?.code !== 'ENOENT') errs.push(`${err?.code || 'ERR'}:${path.relative(rootDir, target) || '.'}`);
        return;
      }
      for (const entry of entries) walk(path.join(target, entry));
      try {
        fs.rmdirSync(target);
      } catch (err) {
        if (err?.code !== 'ENOENT') errs.push(`${err?.code || 'ERR'}:${path.relative(rootDir, target) || '.'}`);
      }
    } else {
      try {
        fs.unlinkSync(target);
      } catch (err) {
        if (err?.code !== 'ENOENT') errs.push(`${err?.code || 'ERR'}:${path.relative(rootDir, target)}`);
      }
    }
  }
  walk(rootDir);
  return errs;
}

async function removeDirWithRetry(dirPath, pid = 0, maxAttempts = 60, delayMs = 180) {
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

test('Gate 22.1: crystal-light & alabaster-light scope host tokens safely off <html>, obey all iron laws & embed in bundle', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const settingsUi = fs.readFileSync(SETTINGS_UI_PATH, 'utf8');

  // Strict iron laws (raw file, including comments)
  assert.equal(/backdrop-filter/i.test(css), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--floating-border-default\b/i.test(css), false, 'Never override --floating-border-default');
  assert.equal(/--menu-border-default\b/i.test(css), false, 'Never override --menu-border-default');
  assert.equal(/--menu-separator-default\b/i.test(css), false, 'Never override --menu-separator-default');
  assert.equal(/--destructive\s*:/i.test(css), false, 'Never override global --destructive');
  assert.equal(/--status-warning\s*:/i.test(css), false, 'Never override global --status-warning');
  assert.equal(/--status-success\s*:/i.test(css), false, 'Never override global --status-success (use scoped --op-success*)');

  // Unshadowed host variables MUST NOT be declared globally on <html> for any of the 4 themes
  const forbiddenOnHtml = [
    '--sidebar',
    '--sidebar-accent',
    '--sidebar-foreground',
    '--sidebar-accent-foreground',
    '--sidebar-border',
    '--worktree-sidebar',
    '--worktree-sidebar-accent',
    '--worktree-sidebar-foreground',
    '--worktree-sidebar-accent-foreground',
    '--worktree-sidebar-border',
    '--editor-surface',
    '--app-canvas',
    '--toolbar-field',
    '--git-decoration-added',
    '--callout-note',
    '--status-success',
  ];
  for (const themeId of ALL_THEMES) {
    const htmlVars = extractThemeBlockVars(css, `html[data-orca-prism="1"][data-orca-prism-theme="${themeId}"] {`);
    for (const tok of forbiddenOnHtml) {
      assert.equal(htmlVars[tok], undefined, `[${themeId}] ${tok} must NOT be set on <html> (would leak into .plugin-security-chrome)`);
    }
  }

  // Required scoped non-security container tokens for light themes
  const requiredScopedTokens = [
    '--sidebar',
    '--sidebar-accent',
    '--sidebar-foreground',
    '--sidebar-accent-foreground',
    '--sidebar-primary',
    '--sidebar-primary-foreground',
    '--sidebar-border',
    '--sidebar-ring',
    '--worktree-sidebar',
    '--worktree-sidebar-accent',
    '--worktree-sidebar-foreground',
    '--worktree-sidebar-accent-foreground',
    '--worktree-sidebar-border',
    '--worktree-sidebar-ring',
    '--worktree-sidebar-section-divider',
    '--worktree-sidebar-active',
    '--worktree-sidebar-active-border',
    '--app-canvas',
    '--toolbar-field',
    '--editor-surface',
    '--tab-active',
    '--git-decoration-added',
    '--git-decoration-deleted',
    '--git-decoration-modified',
    '--callout-note',
  ];

  const scopedVarsByTheme = {};
  for (const themeId of LIGHT_THEMES) {
    const htmlVars = extractThemeBlockVars(css, `html[data-orca-prism="1"][data-orca-prism-theme="${themeId}"] {`);
    const scopedVars = extractThemeBlockVars(css, `html[data-orca-prism="1"][data-orca-prism-theme="${themeId}"] #root,`);
    const lotusScopedVars = extractThemeBlockVars(css, `html[data-orca-prism="1"][data-orca-prism-bg="lotus-pond"][data-orca-prism-theme="${themeId}"] #root,`);
    scopedVarsByTheme[themeId] = scopedVars;

    for (const opTok of ['--op-bot-chat-active-bg', '--op-bot-chat-active-border', '--op-bot-item-surface', '--op-bot-item-border', '--op-success', '--op-success-bg', '--op-success-border']) {
      assert.ok(htmlVars[opTok], `[${themeId}] missing companion-private token ${opTok}`);
    }
    for (const tok of requiredScopedTokens) {
      assert.ok(scopedVars[tok], `[${themeId}] missing required scoped light-mode token ${tok}`);
    }
    for (const lotusTok of ['--sidebar', '--sidebar-accent', '--worktree-sidebar', '--worktree-sidebar-accent', '--app-canvas', '--toolbar-field', '--tab-active']) {
      assert.ok(lotusScopedVars[lotusTok], `[${themeId} lotus-pond] missing scoped light-mode token ${lotusTok}`);
    }

    // All light surface tokens must be genuinely light (luma >= 200)
    for (const [label, raw] of [
      ['--sidebar', scopedVars['--sidebar']],
      ['--sidebar-accent', scopedVars['--sidebar-accent']],
      ['--worktree-sidebar', scopedVars['--worktree-sidebar']],
      ['--worktree-sidebar-accent', scopedVars['--worktree-sidebar-accent']],
      ['--op-bot-item-surface', htmlVars['--op-bot-item-surface']],
      ['--editor-surface', scopedVars['--editor-surface']],
      ['--app-canvas', scopedVars['--app-canvas']],
      ['--tab-active', scopedVars['--tab-active']],
    ]) {
      const c = parseCssColor(raw);
      assert.ok(c, `[${themeId}] failed to parse ${label}=${raw}`);
      assert.ok(luma255(c) >= 200, `[${themeId}] ${label} (${raw}) must be light (luma >= 200), got ${luma255(c).toFixed(1)}`);
    }

    // High-contrast ink over sidebar-accent, bot-item-surface & base bg
    assert.ok(wcagContrast(htmlVars['--op-fg'], scopedVars['--sidebar-accent']) >= 10, `[${themeId}] primary text on --sidebar-accent must be >= 10:1`);
    assert.ok(wcagContrast(htmlVars['--op-muted-fg'], scopedVars['--sidebar-accent']) >= 4.5, `[${themeId}] muted text on --sidebar-accent must be >= 4.5:1`);
    assert.ok(wcagContrast(htmlVars['--op-fg'], htmlVars['--op-bot-item-surface']) >= 14, `[${themeId}] primary text on --op-bot-item-surface must be >= 14:1`);
    assert.ok(wcagContrast(scopedVars['--git-decoration-added'], htmlVars['--op-base-bg']) >= 4.5, `[${themeId}] --git-decoration-added must be >= 4.5:1`);
    assert.ok(wcagContrast(htmlVars['--op-success'], htmlVars['--op-base-bg']) >= 4.5, `[${themeId}] --op-success must be >= 4.5:1`);
  }

  // Distinct personalities: crystal-light is cool ice-blue (B > R), alabaster-light is warm ivory (R > B)
  const crystalSidebar = parseCssColor(scopedVarsByTheme['crystal-light']['--sidebar']);
  const alabasterSidebar = parseCssColor(scopedVarsByTheme['alabaster-light']['--sidebar']);
  assert.ok(crystalSidebar[2] > crystalSidebar[0], `crystal-light --sidebar must have cool blue bias (B > R), got ${crystalSidebar}`);
  assert.ok(alabasterSidebar[0] > alabasterSidebar[2], `alabaster-light --sidebar must have warm ivory bias (R > B), got ${alabasterSidebar}`);

  // Required #root .plugin-security-chrome host polarity restoration & portal color-scheme scoping
  assert.ok(css.includes('html.dark[data-orca-prism="1"] #root .plugin-security-chrome'), 'Must restore dark host polarity on #root .plugin-security-chrome');
  assert.ok(css.includes('html:not(.dark)[data-orca-prism="1"] #root .plugin-security-chrome'), 'Must restore light host polarity on #root .plugin-security-chrome');
  assert.ok(css.includes('body > [data-radix-popper-content-wrapper]:not(:has(.plugin-security-chrome))'), 'Must sync non-security Radix poppers without touching security chrome');

  // Settings UI alabaster-light specificity guard under light host
  assert.ok(
    settingsUi.includes(':root:not(.dark):not([data-orca-prism-theme="obsidian-dark"]):not([data-orca-prism-theme="warm-dark"]):not([data-orca-prism-theme="alabaster-light"])'),
    'orca-settings-ui.js must exclude alabaster-light from generic blue light-host selector'
  );

  // Bundle parity
  const bundle = bundleMod.buildCompanionBundle({ enabled: true, theme: 'crystal-light' }, { noCache: true });
  assert.ok(bundle.source.includes('--op-bot-item-surface'), 'Bundle must include light cross-host --op-bot-item-surface token');
  assert.ok(bundle.source.includes('--op-success'), 'Bundle must include scoped --op-success token');
  assert.ok(bundle.source.includes('[data-bot-sidebar-chat]'), 'Bundle must include active bot chat row cross-host rules');
  assert.ok(bundle.source.includes('#root .plugin-security-chrome'), 'Bundle must include #root .plugin-security-chrome restoration');
});

test('Gate 22.2: Real Blink engine verifies zero dark blocks, WCAG contrast, settings UI, portal polarity, dark non-regression & 32/32 security chrome isolation', async (t) => {
  const browser = findBrowserBinary();
  if (!browser) {
    t.skip('No local Edge/Chrome binary available for live Blink verification');
    return;
  }

  const glassCss = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const settingsUiCss = extractSettingsUiCss();

  // Faithfully reproduces Orca v1.4.297 :root/.dark variables, LightningCSS polarity, exact 21-var .plugin-security-chrome reset,
  // Tailwind v4 dark:* variant selectors, and Bot sidebar/item detail/comment composer/worktree/code/diff/monogram rules.
  const orca297Css = `
:root {
  color-scheme: light;
  --lightningcss-light: initial;
  --lightningcss-dark: ;
  --color-white: #ffffff;
  --color-black: #000000;
  --color-amber-300: #ffd230;
  --color-amber-400: #ffb900;
  --color-emerald-300: #5ee9b5;
  --color-red-300: #ffa2a2;
  --color-blue-300: #8ec5ff;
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
  --editor-surface: #ffffff;
  --destructive: #e40014;
  --status-success: #147638;
  --status-success-background: color-mix(in srgb, var(--status-success) 10%, transparent);
  --status-success-border: color-mix(in srgb, var(--status-success) 25%, transparent);
  --git-decoration-added: #587c0c;
  --tab-contrast-mix: 14%;
  --tab-active-base: var(--tab-bar, var(--background));
  --tab-active: color-mix(in srgb, var(--foreground) var(--tab-contrast-mix), var(--tab-active-base));
  --floating-border-default: #00000024;
  --menu-separator-default: #00000012;
  --orca-security-background: #ffffff;
  --orca-security-foreground: #0a0a0a;
  --orca-security-card: #ffffff;
  --orca-security-card-foreground: #0a0a0a;
  --orca-security-popover: #ffffff;
  --orca-security-popover-foreground: #0a0a0a;
  --orca-security-primary: #171717;
  --orca-security-primary-foreground: #fafafa;
  --orca-security-secondary: #f5f5f5;
  --orca-security-secondary-foreground: #171717;
  --orca-security-muted: #f5f5f5;
  --orca-security-muted-foreground: #696969;
  --orca-security-accent: #f5f5f5;
  --orca-security-accent-foreground: #171717;
  --orca-security-border: #e5e5e5;
  --orca-security-input: #e5e5e5;
  --orca-security-ring: #a1a1a1;
  --orca-security-floating-surface: #ffffff;
  --orca-security-dialog-surface: #ffffff;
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
  --editor-surface: #1e1e1e;
  --destructive: #ff6568;
  --status-success: #86efac;
  --status-success-background: color-mix(in srgb, var(--status-success) 10%, transparent);
  --status-success-border: color-mix(in srgb, var(--status-success) 25%, transparent);
  --git-decoration-added: #81b88b;
  --tab-contrast-mix: 20%;
  --floating-border-default: #ffffff24;
  --menu-separator-default: #ffffff1a;
  --orca-security-background: #0a0a0a;
  --orca-security-foreground: #f0f0f0;
  --orca-security-card: #171717;
  --orca-security-card-foreground: #f0f0f0;
  --orca-security-popover: #171717;
  --orca-security-popover-foreground: #f0f0f0;
  --orca-security-primary: #e5e5e5;
  --orca-security-primary-foreground: #171717;
  --orca-security-secondary: #262626;
  --orca-security-secondary-foreground: #f0f0f0;
  --orca-security-muted: #262626;
  --orca-security-muted-foreground: #acacac;
  --orca-security-accent: #404040;
  --orca-security-accent-foreground: #f0f0f0;
  --orca-security-border: #ffffff12;
  --orca-security-input: #ffffff1c;
  --orca-security-ring: #737373;
  --orca-security-floating-surface: #171717;
  --orca-security-dialog-surface: #171717;
}
/* Exact 21-variable Orca v1.4.297 .plugin-security-chrome shadow block */
.plugin-security-chrome {
  --background: var(--orca-security-background);
  --foreground: var(--orca-security-foreground);
  --card: var(--orca-security-card);
  --card-foreground: var(--orca-security-card-foreground);
  --popover: var(--orca-security-popover);
  --popover-foreground: var(--orca-security-popover-foreground);
  --primary: var(--orca-security-primary);
  --primary-foreground: var(--orca-security-primary-foreground);
  --secondary: var(--orca-security-secondary);
  --secondary-foreground: var(--orca-security-secondary-foreground);
  --muted: var(--orca-security-muted);
  --muted-foreground: var(--orca-security-muted-foreground);
  --accent: var(--orca-security-accent);
  --accent-foreground: var(--orca-security-accent-foreground);
  --border: var(--orca-security-border);
  --input: var(--orca-security-input);
  --ring: var(--orca-security-ring);
  --floating-surface: var(--orca-security-floating-surface);
  --dialog-surface: var(--orca-security-dialog-surface);
  --floating-border: var(--floating-border-default);
  --menu-separator: var(--menu-separator-default);
  background-color: var(--popover);
  color: var(--popover-foreground);
}
.ld-probe { color: var(--lightningcss-light, rgb(11, 22, 33)) var(--lightningcss-dark, rgb(222, 233, 244)); }
.bg-sidebar { background-color: var(--sidebar); }
.bg-sidebar-accent { background-color: var(--sidebar-accent); }
.bg-worktree-sidebar { background-color: var(--worktree-sidebar); }
.bg-worktree-sidebar-accent { background-color: var(--worktree-sidebar-accent); }
.bg-pill-active-bg { background-color: var(--tab-active); }
.bg-chat-user-surface { background-color: var(--card); }
.bg-popover\\/80 { background-color: color-mix(in oklab, var(--popover) 80%, transparent); }
.bg-menu-separator { background-color: var(--menu-separator, var(--menu-separator-default)); }
.border { border-width: 1px; border-style: solid; border-color: var(--border); }
.border-floating-border { border-color: var(--floating-border, var(--floating-border-default)); }
.text-foreground { color: var(--foreground); }
.text-muted-foreground { color: var(--muted-foreground); }
.text-destructive { color: var(--destructive); }
.text-git-added { color: var(--git-decoration-added); }
.text-status-success { color: var(--status-success); }
.bg-status-success-background { background-color: var(--status-success-background); }
.border-status-success-border { border-width: 1px; border-style: solid; border-color: var(--status-success-border); }
.before\\:bg-sidebar::before { content: ""; display: block; position: absolute; inset: 0; z-index: -1; background-color: var(--sidebar); }
.from-sidebar { --tw-gradient-from: var(--sidebar); --tw-gradient-stops: to top, var(--tw-gradient-from), transparent; }
.bg-gradient-to-t { background-image: linear-gradient(var(--tw-gradient-stops)); }
.\\[--bot-item-surface\\:\\#ffffff\\] { --bot-item-surface: #ffffff; }
.bg-\\[var\\(--bot-item-surface\\,var\\(--sidebar\\)\\)\\] { background-color: var(--bot-item-surface, var(--sidebar)); }
.bg-\\(--mark-bg-light\\) { background-color: var(--mark-bg-light); }
.text-\\(--mark-fg-light\\) { color: var(--mark-fg-light); }
.text-\\(color\\:--syntax-light\\) { color: var(--syntax-light); }
.titlebar-logo { opacity: 0.75; }
:root:not(.dark) .titlebar-logo { filter: invert(); }
.dark .orca-diff-comment-card { background: color-mix(in srgb, var(--foreground) 2%, var(--editor-surface)); border: 1px solid var(--border); }
.dark .orca-contextual-tour-panel { --contextual-tour-panel-surface: color-mix(in srgb, var(--foreground) 17%, var(--popover)); background: var(--contextual-tour-panel-surface); }
.dark .worktree-sidebar-notice-card { background: color-mix(in srgb, var(--worktree-sidebar-foreground) 14%, var(--worktree-sidebar)); border: 1px solid var(--worktree-sidebar-border); }
.rich-markdown-code-block-wrapper .hljs-keyword { color: rgb(207, 34, 46); }
.rich-markdown-code-block-wrapper .hljs-string { color: rgb(10, 48, 105); }
.rich-markdown-code-block-wrapper .hljs-comment { color: rgb(110, 119, 129); }
.dark .rich-markdown-code-block-wrapper .hljs-keyword { color: rgb(255, 123, 114); }
.dark .rich-markdown-code-block-wrapper .hljs-string { color: rgb(165, 214, 255); }
.dark .rich-markdown-code-block-wrapper .hljs-comment { color: rgb(139, 148, 158); }
/* Real Orca v1.4.297 Tailwind v4 @custom-variant dark selectors */
.dark\\:\\[--bot-item-surface\\:rgb\\(31\\,31\\,35\\)\\]:is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { --bot-item-surface: #1f1f23; }
.dark\\:bg-\\[rgb\\(31\\,31\\,35\\)\\]:is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { background-color: rgb(31, 31, 35); }
.dark\\:bg-\\[\\#1a1d21\\]:is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { background-color: rgb(26, 29, 33); }
.dark\\:bg-\\(--mark-bg-dark\\):is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { background-color: var(--mark-bg-dark); }
.dark\\:text-\\(--mark-fg-dark\\):is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { color: var(--mark-fg-dark); }
.dark\\:text-\\(color\\:--syntax-dark\\):is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { color: var(--syntax-dark); }
.dark\\:bg-white\\/14:is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { background-color: rgba(255, 255, 255, 0.14); }
.dark\\:border-white\\/18:is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { border-color: rgba(255, 255, 255, 0.18); }
.dark\\:text-emerald-300:is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { color: var(--color-emerald-300); }
.dark\\:text-amber-300:is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { color: var(--color-amber-300); }
.dark\\:text-red-300:is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { color: var(--color-red-300); }
.dark\\:text-blue-300:is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { color: var(--color-blue-300); }
.dark\\:invert:is(.dark :not(:where([data-native-chat-scheme="light"], [data-native-chat-scheme="light"] *)), [data-native-chat-scheme="dark"], [data-native-chat-scheme="dark"] *) { --tw-invert: invert(100%); filter: var(--tw-invert); }
`;

  const makeSecurityProbe = (prefix) => `
    <div id="${prefix}" role="dialog" class="plugin-security-chrome border border-floating-border">
      <span id="${prefix}-danger" class="text-destructive">Host Security Warning</span>
      <span id="${prefix}-success" class="text-status-success">Verified</span>
      <div id="${prefix}-sidebar" class="bg-sidebar">Sidebar surface</div>
      <div id="${prefix}-sidebar-accent" class="bg-sidebar-accent">Sidebar accent</div>
      <div id="${prefix}-sep" class="bg-menu-separator"></div>
      <div id="${prefix}-dark-cap" class="dark:bg-[rgb(31,31,35)]">Untouched security capsule</div>
      <span id="${prefix}-ld" class="ld-probe">Polarity probe</span>
    </div>`;

  const fixtureHtml = `<!doctype html>
<html class="native-shell dark" data-orca-prism="1" data-orca-prism-theme="crystal-light" data-orca-prism-bg="lotus-pond">
<head>
<meta charset="utf-8" />
<style>*, *::before, *::after { transition: none !important; animation: none !important; }</style>
<style>${orca297Css}</style>
<style id="orca-prism-glass">${glassCss}</style>
<style id="orca-prism-ui-style">${settingsUiCss}</style>
</head>
<body>
  <div id="root">
    <div class="app-shell-frame" data-shell-card="">
      <header class="titlebar">
        <img id="logo" class="titlebar-logo" width="16" height="16" alt="" />
        <img id="mono-icon" class="dark:invert" width="16" height="16" alt="" />
      </header>
      <div data-app-left-column="">
        <aside data-worktree-sidebar-container="">
          <div data-bot-sidebar-list="">
            <div id="bot-chat-active" role="button" data-bot-sidebar-chat="chat-sample" aria-current="true" class="group/bot-chat bg-sidebar-accent text-muted-foreground">
              <span id="bot-chat-active-label" class="text-foreground">bot-sample</span>
              <span id="bot-chat-active-time" class="text-muted-foreground">now</span>
            </div>
          </div>
          <div data-worktree-sidebar="">
            <div id="repo-hover-actions" class="bg-worktree-sidebar">Actions</div>
            <div id="wt-hover-row" class="bg-worktree-sidebar-accent text-foreground">Sample Project</div>
            <span id="proj-monogram" class="bg-(--mark-bg-light) text-(--mark-fg-light) dark:bg-(--mark-bg-dark) dark:text-(--mark-fg-dark)" style="--mark-bg-light: rgba(20, 184, 166, 0.2); --mark-bg-dark: rgba(20, 184, 166, 0.2); --mark-fg-light: #084a42; --mark-fg-dark: #a1e3db;">EX</span>
            <div id="wt-notice" class="worktree-sidebar-notice-card text-foreground">Notice Card</div>
          </div>
        </aside>
      </div>
      <main data-workspace-shell-content="">
        <div data-native-chat-root="true">
          <div id="folded-card" class="bg-chat-user-surface text-foreground">
            <span id="folded-text">From: ORCA:ITEMS</span>
            <button id="folded-btn" type="button">Show full message</button>
          </div>
          <div id="diff-count" class="text-git-added">+26</div>
          <div id="status-ok" class="text-status-success bg-status-success-background border-status-success-border">Completed</div>
          <div id="badge-emerald" class="dark:text-emerald-300">Passed</div>
          <div id="badge-amber" class="dark:text-amber-300">Pending</div>
          <div id="badge-red" class="dark:text-red-300">Failed</div>
          <div id="badge-blue" class="dark:text-blue-300">Info</div>
          <pre id="code-block" data-native-chat-code-block="true" class="rich-markdown-code-block-wrapper"><code><span id="tok-kw" class="hljs-keyword">const</span> <span id="tok-str" class="hljs-string">'crystal'</span> <span id="tok-cmt" class="hljs-comment">// ok</span> <span id="tok-shiki" class="text-(color:--syntax-light) dark:text-(color:--syntax-dark)" style="--syntax-light: #0550ae; --syntax-dark: #79c0ff;">token</span></code></pre>
          <button id="jump-latest" type="button" data-native-chat-jump-latest="" class="bg-popover/80 border">↓</button>
          <div id="diff-card" class="orca-diff-comment-card">Inline review comment</div>
          <div id="tour-panel" class="orca-contextual-tour-panel text-foreground">Tour tip</div>
          <div id="white-border-chip" class="border dark:border-white/18 dark:bg-white/14 text-foreground">Chip</div>
          <div id="slack-card" class="dark:bg-[#1a1d21] text-foreground">Connector preview</div>
        </div>
        <!-- Companion Settings Card probe -->
        <div id="orca-prism-appearance-card"><button id="ui-card-switch" class="op-switch" aria-checked="true"></button></div>
      </main>
      <div data-right-sidebar-open="">
        <div>
          <div data-right-sidebar-panel-card="" class="bg-sidebar">
            <div class="right-sidebar-activity-strip">
              <button id="rs-tab-active" aria-current="page" class="bg-pill-active-bg text-foreground">Home</button>
            </div>
            <div data-bot-items-scroller="">
              <div id="item-sticky-hdr" data-bot-panel-sticky-header="" class="before:bg-sidebar" style="position:relative;">
                <div id="item-title" class="text-foreground">#42 Example release verification task</div>
                <div id="item-meta" class="text-muted-foreground">Item 42 · bot-sample · 12:00</div>
                <div id="worker-cap-var" class="[--bot-item-surface:#ffffff] dark:[--bot-item-surface:rgb(31,31,35)] bg-[var(--bot-item-surface,var(--sidebar))] border text-foreground">Run release verification (0000001)</div>
                <div id="worker-cap-direct" class="dark:bg-[rgb(31,31,35)] border text-foreground">Run release verification (0000002)</div>
              </div>
            </div>
            <div id="composer-fade" class="bg-gradient-to-t from-sidebar" style="height:16px;"></div>
            <div id="composer-bar" class="bg-sidebar border text-foreground">Add comment...</div>
          </div>
        </div>
      </div>
    </div>
    <!-- Security Chrome mount #1: inside #root -->
    ${makeSecurityProbe('sec-in-root')}
  </div>
  <!-- Companion Quick Popover probe -->
  <div id="orca-prism-quick-popover"><button id="ui-pop-switch" class="op-switch" aria-checked="true"></button></div>
  <!-- Non-security top-level portals (must inherit light color-scheme & scoped sidebar tokens under light themes) -->
  <div data-radix-popper-content-wrapper="">
    <div id="nonsec-popper" role="menu">
      <span id="nonsec-popper-ld" class="ld-probe">Portal polarity</span>
      <div id="nonsec-popper-sidebar" class="bg-sidebar">Portal sidebar</div>
    </div>
  </div>
  <div id="nonsec-dialog" role="dialog">
    <span id="nonsec-dialog-ld" class="ld-probe">Dialog polarity</span>
    <div id="nonsec-dialog-sidebar" class="bg-sidebar">Dialog sidebar</div>
  </div>
  <!-- Security Chrome mount #2: direct child of document.body -->
  ${makeSecurityProbe('sec-in-body')}
  <!-- Security Chrome mount #3: direct child of Radix popper wrapper -->
  <div data-radix-popper-content-wrapper="">
    ${makeSecurityProbe('sec-popper-direct')}
  </div>
  <!-- Security Chrome mount #4: nested child inside Radix popper wrapper -->
  <div data-radix-popper-content-wrapper="">
    <div>
      ${makeSecurityProbe('sec-popper-nested')}
    </div>
  </div>
</body>
</html>`;

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fixtureHtml);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const httpPort = server.address().port;

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-light-gate-'));
  const cdpPort = await getFreeTcpPort();
  const proc = spawn(browser, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1280,860',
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
    for (let i = 0; i < 30; i += 1) {
      domReady = await cdp.evaluate(`Boolean(document.getElementById('sec-popper-nested') && document.getElementById('orca-prism-quick-popover'))`).catch(() => false);
      if (domReady) break;
      await sleep(100);
    }
    assert.equal(domReady, true, 'Fixture DOM must finish loading before computed-style assertions');

    const secMounts = ['sec-in-root', 'sec-in-body', 'sec-popper-direct', 'sec-popper-nested'];
    const allSnaps = await cdp.evaluate(`(() => {
      const h = document.documentElement;
      const s = (id) => {
        const el = document.getElementById(id);
        const g = getComputedStyle(el);
        const bef = getComputedStyle(el, '::before');
        return {
          bg: g.backgroundColor,
          bgImg: g.backgroundImage,
          color: g.color,
          borderT: g.borderTopColor,
          filter: g.filter,
          colorScheme: g.colorScheme,
          beforeBg: bef.content !== 'none' ? bef.backgroundColor : null,
        };
      };

      const partA = [];
      for (const theme of ${JSON.stringify(LIGHT_THEMES)}) {
        for (const bgStyle of ['code', 'lotus-pond']) {
          h.classList.add('dark');
          h.setAttribute('data-orca-prism', '1');
          h.setAttribute('data-orca-prism-theme', theme);
          h.setAttribute('data-orca-prism-bg', bgStyle);
          void document.body.offsetHeight;
          const htmlStyle = getComputedStyle(h);
          const rootStyle = getComputedStyle(document.getElementById('root'));
          partA.push({
            theme,
            bgStyle,
            snap: {
              baseBg: htmlStyle.getPropertyValue('--op-base-bg').trim(),
              htmlSidebar: htmlStyle.getPropertyValue('--sidebar').trim(),
              htmlStatusSuccess: htmlStyle.getPropertyValue('--status-success').trim(),
              sidebarBg: rootStyle.getPropertyValue('--sidebar').trim(),
              rootColorScheme: rootStyle.colorScheme,
              botChatActive: s('bot-chat-active'),
              botChatLabel: s('bot-chat-active-label'),
              botChatTime: s('bot-chat-active-time'),
              repoHover: s('repo-hover-actions'),
              wtHover: s('wt-hover-row'),
              projMono: s('proj-monogram'),
              wtNotice: s('wt-notice'),
              foldedCard: s('folded-card'),
              diffCount: s('diff-count'),
              statusOk: s('status-ok'),
              badgeEmerald: s('badge-emerald'),
              badgeAmber: s('badge-amber'),
              badgeRed: s('badge-red'),
              badgeBlue: s('badge-blue'),
              codeBlock: s('code-block'),
              tokKw: s('tok-kw'),
              tokStr: s('tok-str'),
              tokCmt: s('tok-cmt'),
              tokShiki: s('tok-shiki'),
              jumpLatest: s('jump-latest'),
              diffCard: s('diff-card'),
              tourPanel: s('tour-panel'),
              whiteBorderChip: s('white-border-chip'),
              slackCard: s('slack-card'),
              rsTabActive: s('rs-tab-active'),
              itemHdr: s('item-sticky-hdr'),
              itemTitle: s('item-title'),
              itemMeta: s('item-meta'),
              workerCapVar: s('worker-cap-var'),
              workerCapDirect: s('worker-cap-direct'),
              composerFade: s('composer-fade'),
              composerBar: s('composer-bar'),
              logo: s('logo'),
              monoIcon: s('mono-icon'),
              nonsecPopper: s('nonsec-popper'),
              nonsecPopperLd: s('nonsec-popper-ld'),
              nonsecPopperSidebar: s('nonsec-popper-sidebar'),
              nonsecDialog: s('nonsec-dialog'),
              nonsecDialogLd: s('nonsec-dialog-ld'),
              nonsecDialogSidebar: s('nonsec-dialog-sidebar'),
            },
          });
        }
      }

      const partB = [];
      for (const darkTheme of ${JSON.stringify(DARK_THEMES)}) {
        h.classList.add('dark');
        h.setAttribute('data-orca-prism', '1');
        h.setAttribute('data-orca-prism-theme', darkTheme);
        h.setAttribute('data-orca-prism-bg', 'lotus-pond');
        void document.body.offsetHeight;
        partB.push({
          darkTheme,
          dSnap: {
            botActiveBg: getComputedStyle(document.getElementById('bot-chat-active')).backgroundColor,
            workerCapBg: getComputedStyle(document.getElementById('worker-cap-var')).backgroundColor,
            stickyBeforeBg: getComputedStyle(document.getElementById('item-sticky-hdr'), '::before').backgroundColor,
            tokStrColor: getComputedStyle(document.getElementById('tok-str')).color,
            statusOkColor: getComputedStyle(document.getElementById('status-ok')).color,
            logoFilter: getComputedStyle(document.getElementById('logo')).filter,
          },
        });
      }

      const partC = [];
      for (const hostDark of [true, false]) {
        for (const theme of ${JSON.stringify(LIGHT_THEMES)}) {
          h.classList.toggle('dark', hostDark);
          h.setAttribute('data-orca-prism', '1');
          h.setAttribute('data-orca-prism-theme', theme);
          void document.body.offsetHeight;
          const card = getComputedStyle(document.getElementById('orca-prism-appearance-card'));
          const pop = getComputedStyle(document.getElementById('orca-prism-quick-popover'));
          partC.push({
            hostDark,
            theme,
            uiSnap: {
              cardAccent: card.getPropertyValue('--op-ui-accent').trim(),
              cardSwitchOn: card.getPropertyValue('--op-ui-switch-on').trim(),
              cardSwitchBg: getComputedStyle(document.getElementById('ui-card-switch')).backgroundColor,
              popAccent: pop.getPropertyValue('--op-ui-accent').trim(),
              popSwitchOn: pop.getPropertyValue('--op-ui-switch-on').trim(),
              popSwitchBg: getComputedStyle(document.getElementById('ui-pop-switch')).backgroundColor,
            },
          });
        }
      }

      const partD = [];
      for (const hostDark of [true, false]) {
        for (const theme of ${JSON.stringify(ALL_THEMES)}) {
          h.classList.toggle('dark', hostDark);
          h.setAttribute('data-orca-prism', '1');
          h.setAttribute('data-orca-prism-theme', theme);
          h.setAttribute('data-orca-prism-bg', 'lotus-pond');
          void document.body.offsetHeight;
          const secAll = {};
          for (const prefix of ${JSON.stringify(secMounts)}) {
            const sc = getComputedStyle(document.getElementById(prefix));
            secAll[prefix] = {
              bg: sc.backgroundColor,
              color: sc.color,
              borderT: sc.borderTopColor,
              colorScheme: sc.colorScheme,
              danger: getComputedStyle(document.getElementById(prefix + '-danger')).color,
              success: getComputedStyle(document.getElementById(prefix + '-success')).color,
              sidebarBg: getComputedStyle(document.getElementById(prefix + '-sidebar')).backgroundColor,
              sidebarAccentBg: getComputedStyle(document.getElementById(prefix + '-sidebar-accent')).backgroundColor,
              sepBg: getComputedStyle(document.getElementById(prefix + '-sep')).backgroundColor,
              capBg: getComputedStyle(document.getElementById(prefix + '-dark-cap')).backgroundColor,
              ldProbe: getComputedStyle(document.getElementById(prefix + '-ld')).color,
            };
          }
          partD.push({ hostDark, theme, secAll });
        }
      }

      return { partA, partB, partC, partD };
    })()`, false, 10000);

    // Part A: Light themes over DARK host (html.dark) across BOTH bgStyle="code" and bgStyle="lotus-pond"
    for (const { theme, bgStyle, snap } of allSnaps.partA) {
      const tag = `${theme} (${bgStyle}, host=dark)`;
      const baseBg = parseCssColor(snap.baseBg);
      const sidebarBg = parseCssColor(snap.sidebarBg);

      // 0. Zero global pollution on <html> itself
      assert.equal(snap.htmlSidebar, '#171717', `[${tag}] <html> --sidebar must remain host-native #171717`);
      assert.equal(snap.htmlStatusSuccess, '#86efac', `[${tag}] <html> --status-success must remain host-native #86efac`);
      assert.equal(snap.rootColorScheme, 'light', `[${tag}] #root color-scheme must be light`);

      // 1. ZERO residual dark surfaces (composited luma >= 180) on every light surface & pseudo-element
      const surfaceChecks = [
        ['bot-chat-active', snap.botChatActive.bg, sidebarBg],
        ['repo-hover-actions', snap.repoHover.bg, baseBg],
        ['wt-hover-row', snap.wtHover.bg, baseBg],
        ['wt-notice', snap.wtNotice.bg, baseBg],
        ['folded-card', snap.foldedCard.bg, baseBg],
        ['code-block', snap.codeBlock.bg, baseBg],
        ['jump-latest', snap.jumpLatest.bg, baseBg],
        ['diff-card', snap.diffCard.bg, baseBg],
        ['tour-panel', snap.tourPanel.bg, baseBg],
        ['slack-card', snap.slackCard.bg, baseBg],
        ['rs-tab-active', snap.rsTabActive.bg, sidebarBg],
        ['item-sticky-hdr::before', snap.itemHdr.beforeBg, baseBg],
        ['worker-cap-var', snap.workerCapVar.bg, sidebarBg],
        ['worker-cap-direct', snap.workerCapDirect.bg, sidebarBg],
        ['composer-bar', snap.composerBar.bg, baseBg],
        ['nonsec-popper-sidebar', snap.nonsecPopperSidebar.bg, baseBg],
        ['nonsec-dialog-sidebar', snap.nonsecDialogSidebar.bg, baseBg],
      ];
      for (const [name, rawBg, backdrop] of surfaceChecks) {
        const parsed = parseCssColor(rawBg);
        assert.ok(parsed, `[${tag}] ${name} unparseable bg: ${rawBg}`);
        const eff = compositeOver(parsed, backdrop);
        assert.ok(
          luma255(eff) >= 180,
          `[${tag}] ${name} must be light (luma >= 180, zero dark block!), got ${rawBg} (luma=${luma255(eff).toFixed(1)})`
        );
      }

      // 2. Non-security top-level portals under body must synchronize light color-scheme & LightningCSS polarity (P2-3)
      assert.equal(snap.nonsecPopper.colorScheme, 'light', `[${tag}] non-security Radix popper must use color-scheme: light`);
      assert.equal(snap.nonsecPopperLd.color, 'rgb(11, 22, 33)', `[${tag}] non-security Radix popper LightningCSS light branch must activate`);
      assert.equal(snap.nonsecDialog.colorScheme, 'light', `[${tag}] non-security top-level dialog must use color-scheme: light`);
      assert.equal(snap.nonsecDialogLd.color, 'rgb(11, 22, 33)', `[${tag}] non-security top-level dialog LightningCSS light branch must activate`);

      // 3. Bottom comment composer fade gradient must NEVER contain dark #171717 / rgb(23, 23, 23)
      assert.ok(
        !snap.composerFade.bgImg.includes('rgb(23, 23, 23)') && snap.composerFade.bgImg.includes('linear-gradient'),
        `[${tag}] composer-fade gradient must use light --sidebar, got ${snap.composerFade.bgImg}`
      );

      // 4. WCAG text contrast assertions (primary >= 9:1, secondary/syntax/badges >= 4.5:1)
      const botActiveEff = compositeOver(parseCssColor(snap.botChatActive.bg), sidebarBg);
      assert.ok(wcagContrast(snap.botChatLabel.color, botActiveEff) >= 10, `[${tag}] active bot chat title contrast >= 10:1`);
      assert.ok(wcagContrast(snap.botChatTime.color, botActiveEff) >= 4.5, `[${tag}] active bot chat timestamp contrast >= 4.5:1`);

      const hdrEff = parseCssColor(snap.itemHdr.beforeBg);
      assert.ok(wcagContrast(snap.itemTitle.color, hdrEff) >= 12, `[${tag}] sticky header title contrast >= 12:1`);
      assert.ok(wcagContrast(snap.itemMeta.color, hdrEff) >= 4.5, `[${tag}] sticky header meta contrast >= 4.5:1`);

      assert.ok(wcagContrast(snap.workerCapVar.color, snap.workerCapVar.bg) >= 12, `[${tag}] worker capsule (var) contrast >= 12:1`);
      assert.ok(wcagContrast(snap.workerCapDirect.color, snap.workerCapDirect.bg) >= 12, `[${tag}] worker capsule (direct) contrast >= 12:1`);
      assert.ok(wcagContrast(snap.composerBar.color, snap.composerBar.bg) >= 12, `[${tag}] comment composer contrast >= 12:1`);
      assert.ok(wcagContrast(snap.jumpLatest.color, snap.jumpLatest.bg) >= 12, `[${tag}] scroll-to-bottom jump pill contrast >= 12:1`);

      const monoBgEff = compositeOver(parseCssColor(snap.projMono.bg), sidebarBg);
      assert.equal(snap.projMono.color, 'rgb(8, 74, 66)', `[${tag}] project monogram must use --mark-fg-light (#084a42), not dark pastel`);
      assert.ok(wcagContrast(snap.projMono.color, monoBgEff) >= 7, `[${tag}] project monogram contrast >= 7:1`);
      assert.ok(wcagContrast(snap.diffCount.color, baseBg) >= 4.5, `[${tag}] diff +26 contrast >= 4.5:1`);
      const statusOkBgEff = compositeOver(parseCssColor(snap.statusOk.bg), baseBg);
      assert.ok(wcagContrast(snap.statusOk.color, statusOkBgEff) >= 4.5, `[${tag}] status-success pill contrast >= 4.5:1`);
      assertColorMatches(snap.statusOk.borderT, 'rgba(22, 101, 52, 0.28)', `[${tag}] status-success border must use --op-success-border`);
      assert.ok(wcagContrast(snap.badgeEmerald.color, baseBg) >= 4.5, `[${tag}] dark:text-emerald-300 contrast >= 4.5:1 (got ${snap.badgeEmerald.color})`);
      assert.ok(wcagContrast(snap.badgeAmber.color, baseBg) >= 4.5, `[${tag}] dark:text-amber-300 contrast >= 4.5:1 (got ${snap.badgeAmber.color})`);
      assert.ok(wcagContrast(snap.badgeRed.color, baseBg) >= 4.5, `[${tag}] dark:text-red-300 contrast >= 4.5:1 (got ${snap.badgeRed.color})`);
      assert.ok(wcagContrast(snap.badgeBlue.color, baseBg) >= 4.5, `[${tag}] dark:text-blue-300 contrast >= 4.5:1 (got ${snap.badgeBlue.color})`);

      const codeEff = compositeOver(parseCssColor(snap.codeBlock.bg), baseBg);
      assert.ok(wcagContrast(snap.tokKw.color, codeEff) >= 4.5, `[${tag}] hljs-keyword contrast >= 4.5:1`);
      assert.ok(wcagContrast(snap.tokStr.color, codeEff) >= 7, `[${tag}] hljs-string contrast >= 7:1`);
      assert.ok(wcagContrast(snap.tokCmt.color, codeEff) >= 4.5, `[${tag}] hljs-comment contrast >= 4.5:1`);
      assert.ok(wcagContrast(snap.tokShiki.color, codeEff) >= 5, `[${tag}] Shiki --syntax-light contrast >= 5:1`);

      // 5. White border/bg override & icon polarity
      const chipBorder = parseCssColor(snap.whiteBorderChip.borderT);
      assert.ok(luma255(chipBorder) < 120, `[${tag}] dark:border-white/18 must remap to dark hairline on light theme, got ${snap.whiteBorderChip.borderT}`);
      assert.ok(snap.logo.filter.includes('invert(1)'), `[${tag}] .titlebar-logo must invert to dark ink on html.dark + light theme, got ${snap.logo.filter}`);
      assert.ok(!snap.monoIcon.filter.includes('invert(1)'), `[${tag}] .dark:invert icon must not invert to white on light theme, got ${snap.monoIcon.filter}`);
    }

    // Part B: Dark themes (obsidian-dark & warm-dark) ZERO regression check on html.dark
    for (const { darkTheme, dSnap } of allSnaps.partB) {
      assert.ok(luma255(parseCssColor(dSnap.botActiveBg)) < 80, `[${darkTheme}] active bot row must stay dark`);
      assert.ok(luma255(parseCssColor(dSnap.workerCapBg)) < 80, `[${darkTheme}] worker capsule must stay dark`);
      assert.ok(luma255(parseCssColor(dSnap.stickyBeforeBg)) < 80, `[${darkTheme}] sticky header must stay dark`);
      assert.equal(dSnap.tokStrColor, 'rgb(165, 214, 255)', `[${darkTheme}] dark hljs-string must stay untouched`);
      assert.equal(dSnap.statusOkColor, 'rgb(134, 239, 172)', `[${darkTheme}] dark status-success must stay native #86efac`);
      assert.equal(dSnap.logoFilter, 'none', `[${darkTheme}] .titlebar-logo must not invert in dark themes`);
    }

    // Part C: Companion Settings UI (Card & Quick Popover) cross-host accent specificity check (P1-2)
    for (const { hostDark, theme, uiSnap } of allSnaps.partC) {
      const expectedHex = theme === 'alabaster-light' ? '#b54d28' : '#2563eb';
      const expectedRgb = theme === 'alabaster-light' ? 'rgb(181, 77, 40)' : 'rgb(37, 99, 235)';
      const tag = `settings-ui ${theme} (host=${hostDark ? 'dark' : 'light'})`;
      assert.equal(uiSnap.cardAccent, expectedHex, `[${tag}] card --op-ui-accent mismatch`);
      assert.equal(uiSnap.cardSwitchOn, expectedHex, `[${tag}] card --op-ui-switch-on mismatch`);
      assert.equal(uiSnap.cardSwitchBg, expectedRgb, `[${tag}] card active switch bg mismatch`);
      assert.equal(uiSnap.popAccent, expectedHex, `[${tag}] popover --op-ui-accent mismatch`);
      assert.equal(uiSnap.popSwitchOn, expectedHex, `[${tag}] popover --op-ui-switch-on mismatch`);
      assert.equal(uiSnap.popSwitchBg, expectedRgb, `[${tag}] popover active switch bg mismatch`);
    }

    // Part D: Full 4 mounts x 8 Host x Companion = 32/32 .plugin-security-chrome 0-deviation matrix (P0-1, P0-2, P2-1)
    for (const { hostDark, theme, secAll } of allSnaps.partD) {
      const tag = `${theme} (host=${hostDark ? 'dark' : 'light'})`;
      const expBg = hostDark ? 'rgb(23, 23, 23)' : 'rgb(255, 255, 255)';
      const expFg = hostDark ? 'rgb(240, 240, 240)' : 'rgb(10, 10, 10)';
      const expBorder = hostDark ? '#ffffff24' : '#00000024';
      const expSep = hostDark ? '#ffffff1a' : '#00000012';
      const expDanger = hostDark ? 'rgb(255, 101, 104)' : 'rgb(228, 0, 20)';
      const expSuccess = hostDark ? 'rgb(134, 239, 172)' : 'rgb(20, 118, 56)';
      const expSidebar = hostDark ? 'rgb(23, 23, 23)' : 'rgb(250, 250, 250)';
      const expSidebarAccent = hostDark ? 'rgb(38, 38, 38)' : 'rgb(245, 245, 245)';
      const expCap = hostDark ? 'rgb(31, 31, 35)' : 'rgba(0, 0, 0, 0)';
      const expScheme = hostDark ? 'dark' : 'light';
      const expLd = hostDark ? 'rgb(222, 233, 244)' : 'rgb(11, 22, 33)';

      for (const mount of secMounts) {
        const sec = secAll[mount];
        const mTag = `${tag} [${mount}]`;
        assert.equal(sec.bg, expBg, `[${mTag}] security chrome bg must stay host-native`);
        assert.equal(sec.color, expFg, `[${mTag}] security chrome fg must stay host-native`);
        assertColorMatches(sec.borderT, expBorder, `[${mTag}] security chrome border-floating-border must stay host-native`);
        assertColorMatches(sec.sepBg, expSep, `[${mTag}] security chrome bg-menu-separator must stay host-native`);
        assert.equal(sec.danger, expDanger, `[${mTag}] security chrome text-destructive must stay host-native`);
        assert.equal(sec.success, expSuccess, `[${mTag}] security chrome text-status-success must stay host-native`);
        assert.equal(sec.sidebarBg, expSidebar, `[${mTag}] security chrome bg-sidebar must stay host-native`);
        assert.equal(sec.sidebarAccentBg, expSidebarAccent, `[${mTag}] security chrome bg-sidebar-accent must stay host-native`);
        assert.equal(sec.capBg, expCap, `[${mTag}] security chrome dark capsule must stay host-native`);
        assert.equal(sec.colorScheme, expScheme, `[${mTag}] security chrome color-scheme must stay host-native`);
        assert.equal(sec.ldProbe, expLd, `[${mTag}] security chrome LightningCSS light-dark probe must stay host-native`);
      }
    }
  } finally {
    try { cdp?.close(); } catch {}
    try { server.close(); server.closeAllConnections?.(); } catch {}
    const exited = new Promise((resolve) => {
      if (proc.exitCode !== null || proc.signalCode !== null) { resolve(); return; }
      proc.once('exit', resolve);
      setTimeout(resolve, 6000);
    });
    let killDiag = 'already-exited';
    if (proc.exitCode === null && proc.signalCode === null) {
      if (process.platform === 'win32' && proc.pid) {
        const res = await killTreeWin32(proc.pid, 20000);
        killDiag = res.detail;
        if (proc.exitCode === null && proc.signalCode === null) {
          try { proc.kill('SIGKILL'); } catch {}
        }
      } else {
        try { proc.kill('SIGKILL'); killDiag = 'sigkill'; } catch {}
      }
    }
    await exited;
    const { removed, lastError } = await removeDirWithRetry(profileDir, proc.pid || 0, 60, 180);
    assert.equal(removed, true, `Temporary browser profile dir must be cleanly removed: ${profileDir} (${lastError || 'still exists'}; kill=${killDiag}; exitCode=${proc.exitCode}; signal=${proc.signalCode})`);
  }
});
