// Gate 20: Issue #1 Tooltip / HoverCard / Popover / Menu Dual-Theme Contrast & Arrow Regression Suite
// Verifies WCAG contrast across all 4 themes (obsidian-dark, crystal-light, warm-dark, alabaster-light),
// cross-mode host/companion theme combinations, inverted popper token scoping, rotated-diamond & triangle
// arrow alignment, v1.4.287 + v1.4.294 compatibility, and .plugin-security-chrome insulation.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const orcaCdp = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));

const GLASS_CSS_PATH = path.join(ROOT, 'src', 'runtime', 'orca-glass.css');
const SETTINGS_UI_PATH = path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js');

const THEMES = ['obsidian-dark', 'crystal-light', 'warm-dark', 'alabaster-light'];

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
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

function wcagContrast(fgRaw, bgRaw, extraOpacity = 1) {
  const fg = parseCssColor(fgRaw);
  const bg = parseCssColor(bgRaw);
  assert.ok(fg, `Failed to parse foreground color: ${fgRaw}`);
  assert.ok(bg, `Failed to parse background color: ${bgRaw}`);
  const eff = compositeOver([fg[0], fg[1], fg[2], fg[3] * extraOpacity], bg);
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
  assert.ok(open > idx && close > open, `Malformed theme block for ${themeId}`);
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assertColorMatches(actualRaw, expectedRaw, message) {
  const a = parseCssColor(actualRaw);
  const e = parseCssColor(expectedRaw);
  assert.ok(a && e, `${message} (unparseable: actual=${actualRaw}, expected=${expectedRaw})`);
  for (let i = 0; i < 3; i += 1) {
    assert.ok(Math.abs(a[i] - e[i]) <= 1, `${message} (channel ${i}: actual=${actualRaw}, expected=${expectedRaw})`);
  }
  assert.ok(Math.abs(a[3] - e[3]) <= 0.01, `${message} (alpha: actual=${actualRaw}, expected=${expectedRaw})`);
}

async function removeDirWithRetry(dirPath, maxAttempts = 10, delayMs = 150) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      if (!fs.existsSync(dirPath)) return true;
      fs.rmSync(dirPath, { recursive: true, force: true });
      if (!fs.existsSync(dirPath)) return true;
    } catch {}
    await sleep(delayMs);
  }
  return !fs.existsSync(dirPath);
}

test('Gate 20.1: All 4 themes define synchronized Tooltip/HoverCard/Popover/Menu/Notice tokens with WCAG AAA/AA contrast', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const requiredTokens = [
    '--op-modal-solid',
    '--op-tooltip-bg',
    '--op-tooltip-fg',
    '--op-tooltip-muted',
    '--op-tooltip-border',
    '--op-tooltip-kbd-bg',
    '--op-tooltip-kbd-border',
    '--op-tooltip-shadow',
    '--popover',
    '--popover-foreground',
    '--muted-foreground',
    '--accent',
    '--accent-foreground',
    '--floating-surface',
    '--floating-border',
    '--menu-separator',
    '--dialog-surface',
    '--notice-surface',
    '--notice-border',
    '--notice-muted-foreground',
  ];

  for (const themeId of THEMES) {
    const v = extractThemeBlockVars(css, themeId);
    for (const tok of requiredTokens) {
      assert.ok(v[tok], `[${themeId}] missing required token ${tok}`);
    }

    // Surface parity: tooltip, popover, floating, notice & modal surfaces stay seamlessly aligned
    assert.equal(v['--op-tooltip-bg'], v['--op-modal-solid'], `[${themeId}] --op-tooltip-bg must match --op-modal-solid`);
    assert.equal(v['--popover'], v['--op-modal-solid'], `[${themeId}] --popover must match --op-modal-solid for seamless arrows`);
    assert.equal(v['--floating-surface'], v['--op-modal-solid'], `[${themeId}] --floating-surface must match --op-modal-solid`);
    assert.equal(v['--notice-surface'], v['--op-modal-solid'], `[${themeId}] --notice-surface must match --op-modal-solid`);

    // Primary Tooltip text contrast >= 14:1
    const tipPrimaryRatio = wcagContrast(v['--op-tooltip-fg'], v['--op-tooltip-bg']);
    assert.ok(tipPrimaryRatio >= 14, `[${themeId}] Tooltip primary contrast ${tipPrimaryRatio.toFixed(2)}:1 must be >= 14:1`);

    // Secondary / muted Tooltip text contrast >= 7:1 (WCAG AAA)
    const tipMutedRatio = wcagContrast(v['--op-tooltip-muted'], v['--op-tooltip-bg']);
    assert.ok(tipMutedRatio >= 7, `[${themeId}] Tooltip muted contrast ${tipMutedRatio.toFixed(2)}:1 must be >= 7:1`);

    // <kbd> keycap text contrast over composited keycap bg >= 11:1
    const kbdBg = compositeOver(parseCssColor(v['--op-tooltip-kbd-bg']), parseCssColor(v['--op-tooltip-bg']));
    const kbdRatio = wcagContrast(v['--op-tooltip-fg'], `rgb(${kbdBg[0]}, ${kbdBg[1]}, ${kbdBg[2]})`);
    assert.ok(kbdRatio >= 11, `[${themeId}] Tooltip <kbd> contrast ${kbdRatio.toFixed(2)}:1 must be >= 11:1`);

    // HoverCard / Popover primary & muted contrast
    const popPrimaryRatio = wcagContrast(v['--popover-foreground'], v['--op-modal-solid']);
    const popMutedRatio = wcagContrast(v['--muted-foreground'], v['--op-modal-solid']);
    assert.ok(popPrimaryRatio >= 14, `[${themeId}] Popover/HoverCard primary contrast ${popPrimaryRatio.toFixed(2)}:1 must be >= 14:1`);
    assert.ok(popMutedRatio >= 6.5, `[${themeId}] Popover/HoverCard muted contrast ${popMutedRatio.toFixed(2)}:1 must be >= 6.5:1`);

    // DropdownMenu / ContextMenu active/focused item contrast >= 11:1
    const menuActiveRatio = wcagContrast(v['--accent-foreground'], v['--accent']);
    assert.ok(menuActiveRatio >= 11, `[${themeId}] Menu active item contrast ${menuActiveRatio.toFixed(2)}:1 must be >= 11:1`);
  }
});

test('Gate 20.2: Selector scoping, dual-version arrow rules, security/performance iron laws, settings UI dark-over-light guard & bundle parity', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const settingsUi = fs.readFileSync(SETTINGS_UI_PATH, 'utf8');

  // Performance & Security iron laws
  assert.equal(/backdrop-filter/i.test(css), false, 'ZERO backdrop-filter allowed anywhere in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(settingsUi), false, 'ZERO --orca-security-* reference allowed in orca-settings-ui.js');
  // P1-1: Never override Orca host-default fallback tokens consumed by .plugin-security-chrome
  assert.equal(/--floating-border-default\b/i.test(css), false, 'orca-glass.css must NEVER override --floating-border-default (.plugin-security-chrome fallback)');
  assert.equal(/--menu-border-default\b/i.test(css), false, 'orca-glass.css must NEVER override --menu-border-default (.plugin-security-chrome fallback)');
  assert.equal(/--menu-separator-default\b/i.test(css), false, 'orca-glass.css must NEVER override --menu-separator-default (.plugin-security-chrome fallback)');
  assert.ok(css.includes('--floating-border:'), 'orca-glass.css must use theme override hook --floating-border');
  assert.ok(css.includes('--menu-separator:'), 'orca-glass.css must use theme override hook --menu-separator');

  // Required tooltip / inverted popper / arrow selectors (compatible with Orca v1.4.287 & v1.4.294)
  for (const required of [
    '[data-slot="tooltip-content"]',
    '[role="tooltip"]',
    '.bg-foreground',
    '.text-background',
    '.bg-primary',
    '.text-primary-foreground',
    '--background: var(--op-tooltip-fg);',
    '--primary-foreground: var(--op-tooltip-fg);',
    '.text-background\\/50',
    '.text-background\\/55',
    '.text-background\\/60',
    '.text-background\\/70',
    '.text-muted-foreground\\/70',
    'svg.rotate-45',
    '[data-slot="tooltip-arrow"].rotate-45',
    '[data-slot="popover-arrow"]',
    '[data-slot="tooltip-arrow"]:not(.rotate-45)',
    ':not(.plugin-security-chrome):not(:has(.plugin-security-chrome))',
  ]) {
    assert.ok(css.includes(required), `orca-glass.css must include Issue #1 selector/rule: ${required}`);
  }

  // Ensure --background token remap ONLY appears once, strictly scoped to inverted poppers (not normal dialogs/hovercards)
  const bgRemapMatches = css.match(/--background:\s*var\(--op-tooltip-fg\)/g) || [];
  assert.equal(bgRemapMatches.length, 1, 'Scoped --background remap must appear strictly on inverted popper container rule');

  // Companion settings UI respects explicit dark themes even when Orca host lacks .dark
  assert.ok(
    settingsUi.includes(':root:not(.dark):not([data-orca-prism-theme="obsidian-dark"]):not([data-orca-prism-theme="warm-dark"])'),
    'orca-settings-ui.js must not force light fallback when companion theme is explicitly obsidian-dark or warm-dark'
  );

  // Full companion bundle includes the updated rules verbatim
  const bundle = bundleMod.buildCompanionBundle({ enabled: true, theme: 'obsidian-dark' }, { noCache: true });
  assert.ok(typeof bundle.source === 'string' && bundle.source.includes('--op-tooltip-bg'), 'Companion bundle must embed updated tooltip tokens');
  assert.ok(bundle.source.includes('[data-slot=\\"tooltip-content\\"]') || bundle.source.includes('[data-slot="tooltip-content"]'), 'Companion bundle must embed tooltip contrast rules');
  assert.ok(bundle.source.includes(':root:not(.dark):not([data-orca-prism-theme=\\"obsidian-dark\\"])') || bundle.source.includes(':root:not(.dark):not([data-orca-prism-theme="obsidian-dark"])'), 'Companion bundle must embed settings UI dark-over-light guard');
});

test('Gate 20.3: Real Blink CSS engine verification of Tooltip, Inverted Popover, HoverCard, Menu & Security Chrome across dark/light & cross-mode themes', async (t) => {
  const browser = findBrowserBinary();
  if (!browser) {
    t.skip('No local Edge/Chrome binary available for live Blink computed-style verification');
    return;
  }

  const glassCss = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const orcaNativeCss = `
@layer base {
  *, *::before, *::after { box-sizing: border-box; border: 0 solid; margin: 0; padding: 0; }
  img, svg { vertical-align: middle; display: block; }
}
:root {
  --spacing: 0.25rem;
  --background: #ffffff;
  --foreground: #0a0a0a;
  --popover: #ffffff;
  --popover-foreground: #0a0a0a;
  --primary: #171717;
  --primary-foreground: #fafafa;
  --muted: #f5f5f5;
  --muted-foreground: #696969;
  --accent: #f5f5f5;
  --accent-foreground: #171717;
  --border: #e5e5e5;
  --floating-surface: #ffffffd1;
  --floating-border-default: #00000024;
  --menu-border-default: #00000012;
  --menu-separator-default: #00000012;
  --notice-surface: var(--popover);
  --notice-border: color-mix(in srgb, var(--popover-foreground) 20%, transparent);
  --orca-security-popover: #ffffff;
  --orca-security-popover-foreground: #0a0a0a;
}
.dark {
  --background: #171717;
  --foreground: #f0f0f0;
  --popover: #171717;
  --popover-foreground: #f0f0f0;
  --primary: #e5e5e5;
  --primary-foreground: #171717;
  --muted: #262626;
  --muted-foreground: #acacac;
  --accent: #404040;
  --accent-foreground: #f0f0f0;
  --border: #ffffff12;
  --floating-surface: #000000b8;
  --floating-border-default: #ffffff24;
  --menu-border-default: #ffffff17;
  --menu-separator-default: #ffffff1a;
  --notice-surface: color-mix(in srgb, var(--foreground) 15%, var(--popover));
  --notice-border: color-mix(in srgb, var(--popover-foreground) 22%, transparent);
  --orca-security-popover: #171717;
  --orca-security-popover-foreground: #f0f0f0;
}
.plugin-security-chrome {
  --floating-border: var(--floating-border-default);
  --menu-separator: var(--menu-separator-default);
  background-color: var(--orca-security-popover);
  color: var(--orca-security-popover-foreground);
}
@layer utilities {
  .bg-foreground { background-color: var(--foreground); }
  .bg-primary { background-color: var(--primary); }
  .bg-popover { background-color: var(--popover); }
  .bg-floating-surface { background-color: var(--floating-surface); }
  .bg-accent { background-color: var(--accent); }
  .bg-menu-separator { background-color: var(--menu-separator, var(--menu-separator-default)); }
  .bg-background\\/10 { background-color: color-mix(in oklab, var(--background) 10%, transparent); }
  .bg-\\(--notice-surface\\) { background-color: var(--notice-surface); }
  .text-background { color: var(--background); }
  .text-background\\/70 { color: color-mix(in oklab, var(--background) 70%, transparent); }
  .text-background\\/60 { color: color-mix(in oklab, var(--background) 60%, transparent); }
  .text-background\\/55 { color: color-mix(in oklab, var(--background) 55%, transparent); }
  .text-background\\/50 { color: color-mix(in oklab, var(--background) 50%, transparent); }
  .text-primary-foreground { color: var(--primary-foreground); }
  .text-primary-foreground\\/70 { color: color-mix(in oklab, var(--primary-foreground) 70%, transparent); }
  .text-popover-foreground { color: var(--popover-foreground); }
  .text-muted-foreground { color: var(--muted-foreground); }
  .text-muted-foreground\\/70 { color: color-mix(in oklab, var(--muted-foreground) 70%, transparent); }
  .text-accent-foreground { color: var(--accent-foreground); }
  .border { border-width: 1px; border-style: solid; }
  .border-floating-border { border-color: var(--floating-border, var(--floating-border-default)); }
  .border-menu-border { border-color: var(--floating-border, var(--menu-border-default)); }
  .border-menu-separator { border-color: var(--menu-separator, var(--menu-separator-default)); }
  .border-background\\/20 { border-color: color-mix(in oklab, var(--background) 20%, transparent); }
  .fill-foreground { fill: var(--foreground); }
  .fill-primary { fill: var(--primary); }
  .fill-popover { fill: var(--popover); }
  .fill-transparent { fill: transparent; }
  .size-2\\.5 { width: 10px; height: 10px; }
  .rotate-45 { rotate: 45deg; }
  .opacity-70 { opacity: 0.7; }
}
`;

  const fixtureHtml = `<!doctype html>
<html lang="zh-CN" class="dark" data-orca-prism="1" data-orca-prism-theme="obsidian-dark">
<head>
<meta charset="utf-8" />
<style>${orcaNativeCss}</style>
<style id="orca-prism-glass-style">${glassCss}</style>
</head>
<body>
  <!-- 1. Default Orca Tooltip (Issue #1 "文献库" + rotated diamond arrow) -->
  <div data-radix-popper-content-wrapper="">
    <div id="t-default" data-slot="tooltip-content" data-side="bottom" class="bg-foreground text-background">
      <span id="t-default-text">文献库</span>
      <span id="t-muted-60" class="text-background/60">次要说明</span>
      <span id="t-muted-50" class="text-background/50">低透明提示</span>
      <span id="t-cap-span" class="border border-background/20 bg-background/10 text-background">Ctrl</span>
      <kbd id="t-cap-kbd" class="border border-background/20 bg-background/10 text-background">K</kbd>
      <span style="position:absolute;top:0;left:50%;transform:rotate(180deg);">
        <svg id="t-default-arrow" class="size-2.5 rotate-45 bg-foreground fill-foreground" width="10" height="5" viewBox="0 0 30 10"><polygon points="0,0 30,0 15,10"/></svg>
      </span>
    </div>
  </div>
  <!-- 2. Custom popper role="tooltip" without data-slot -->
  <div data-radix-popper-content-wrapper="">
    <div id="t-custom" role="tooltip" class="bg-foreground text-background">
      工作区已移动
      <span style="position:absolute;bottom:0;left:50%;"><svg id="t-custom-arrow" class="size-2.5 rotate-45 bg-foreground fill-foreground" width="10" height="5" viewBox="0 0 30 10"><polygon points="0,0 30,0 15,10"/></svg></span>
    </div>
  </div>
  <!-- 3. Shadcn bg-primary / text-primary-foreground Tooltip -->
  <div data-radix-popper-content-wrapper="">
    <div id="t-primary" data-slot="tooltip-content" class="bg-primary text-primary-foreground">
      <span id="t-primary-text">主色反色气泡</span>
      <span id="t-primary-muted" class="text-primary-foreground/70">次要说明</span>
      <span style="position:absolute;bottom:0;left:50%;"><svg id="t-primary-arrow" class="size-2.5 rotate-45 bg-primary fill-primary" width="10" height="5" viewBox="0 0 30 10"><polygon points="0,0 30,0 15,10"/></svg></span>
    </div>
  </div>
  <!-- 4. File-path cursor tooltip (non-inverted bg-popover + text-muted-foreground/70) -->
  <div data-radix-popper-content-wrapper="">
    <div id="t-cursor" data-slot="tooltip-content" data-cursor-tooltip="" class="bg-popover text-popover-foreground">
      <span id="t-cursor-file">orca-glass.css</span>
      <span id="t-cursor-dir" class="text-muted-foreground/70">src/runtime/</span>
    </div>
  </div>
  <!-- 5. Inverted Popover (tone="inverted" + PopoverArrow) -->
  <div data-radix-popper-content-wrapper="">
    <div id="p-inv" data-slot="popover-content" role="dialog" class="bg-foreground text-background">
      <span style="position:absolute;top:0;left:24px;transform:rotate(180deg);"><svg id="p-inv-arrow" data-slot="popover-arrow" class="fill-foreground" width="10" height="5" viewBox="0 0 30 10"><polygon points="0,0 30,0 15,10"/></svg></span>
      <div id="p-inv-title">新卡片已开启</div>
      <p id="p-inv-desc" class="opacity-70">可在设置中随时切换</p>
    </div>
  </div>
  <!-- 6. Normal HoverCard + preserved nested bg-foreground CTA badge + DropdownMenu focused item & separator -->
  <div data-radix-popper-content-wrapper="">
    <div id="hc-card" data-slot="hover-card-content" class="bg-floating-surface text-popover-foreground">
      <span id="hc-title">分支详情</span>
      <span id="hc-muted" class="text-muted-foreground">次要描述</span>
      <span id="hc-badge" class="bg-foreground text-background">3</span>
      <div id="hc-float-border" class="border border-floating-border"></div>
    </div>
  </div>
  <div data-radix-popper-content-wrapper="">
    <div id="menu-card" data-slot="dropdown-menu-content" role="menu" class="bg-popover text-popover-foreground">
      <div id="menu-item-active" class="bg-accent text-accent-foreground">打开终端</div>
      <div id="menu-border-probe" class="border border-menu-border"></div>
      <div id="menu-sep" class="bg-menu-separator"></div>
    </div>
  </div>
  <!-- 7. Security Chrome (MUST remain strictly controlled by --orca-security-* & host --*-default fallbacks) -->
  <div id="sec-dialog" role="dialog" class="plugin-security-chrome border border-floating-border">
    Security Confirmation
    <div id="sec-menu-border" class="border border-menu-border"></div>
    <div id="sec-sep" class="bg-menu-separator"></div>
  </div>
</body>
</html>`;

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fixtureHtml);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const httpPort = server.address().port;

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-issue1-gate-'));
  const cdpPort = 9500 + Math.floor(Math.random() * 400);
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
    for (let i = 0; i < 40; i += 1) {
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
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
    await sleep(250);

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
          h.setAttribute('data-orca-prism', '1');
          h.setAttribute('data-orca-prism-theme', ${JSON.stringify(theme)});
          void document.body.offsetHeight;
          const s = (id) => {
            const g = getComputedStyle(document.getElementById(id));
            return { bg: g.backgroundColor, color: g.color, fill: g.fill, borderT: g.borderTopColor, borderR: g.borderRightColor, borderB: g.borderBottomColor };
          };
          return {
            tDefault: s('t-default'),
            tDefaultText: s('t-default-text'),
            tMuted60: s('t-muted-60'),
            tMuted50: s('t-muted-50'),
            tCapSpan: s('t-cap-span'),
            tCapKbd: s('t-cap-kbd'),
            tDefaultArrow: s('t-default-arrow'),
            tCustom: s('t-custom'),
            tCustomArrow: s('t-custom-arrow'),
            tPrimary: s('t-primary'),
            tPrimaryText: s('t-primary-text'),
            tPrimaryMuted: s('t-primary-muted'),
            tPrimaryArrow: s('t-primary-arrow'),
            tCursor: s('t-cursor'),
            tCursorDir: s('t-cursor-dir'),
            pInv: s('p-inv'),
            pInvTitle: s('p-inv-title'),
            pInvDesc: s('p-inv-desc'),
            pInvArrow: s('p-inv-arrow'),
            hcCard: s('hc-card'),
            hcTitle: s('hc-title'),
            hcMuted: s('hc-muted'),
            hcBadge: s('hc-badge'),
            hcFloatBorder: s('hc-float-border'),
            menuItemActive: s('menu-item-active'),
            menuBorderProbe: s('menu-border-probe'),
            menuSep: s('menu-sep'),
            secDialog: s('sec-dialog'),
            secMenuBorder: s('sec-menu-border'),
            secSep: s('sec-sep'),
          };
        })()`,
      });
      const r = evalRes.result.value;
      const tv = themeVarsById[theme];

      // 1. Default Tooltip ("文献库") primary text, muted text, shortcut caps & rotated diamond arrow
      assert.ok(wcagContrast(r.tDefaultText.color, r.tDefault.bg) >= 14, `[${tag}] Default tooltip primary contrast must be >= 14:1`);
      assert.ok(wcagContrast(r.tMuted60.color, r.tDefault.bg) >= 7, `[${tag}] Tooltip text-background/60 contrast must be >= 7:1`);
      assert.ok(wcagContrast(r.tMuted50.color, r.tDefault.bg) >= 7, `[${tag}] Tooltip text-background/50 contrast must be >= 7:1`);
      assert.ok(wcagContrast(r.tCapSpan.color, r.tDefault.bg) >= 14, `[${tag}] Tooltip shortcut span contrast must be >= 14:1`);
      assert.ok(wcagContrast(r.tCapKbd.color, r.tDefault.bg) >= 14, `[${tag}] Tooltip <kbd> contrast must be >= 14:1`);
      assert.equal(r.tDefaultArrow.bg, r.tDefault.bg, `[${tag}] Rotated diamond tooltip arrow bg must match tooltip bg (no inverted arrow)`);
      assert.equal(r.tDefaultArrow.fill, 'rgba(0, 0, 0, 0)', `[${tag}] Rotated diamond tooltip arrow polygon fill must be transparent`);

      // 2. Custom popper role="tooltip"
      assert.ok(wcagContrast(r.tCustom.color, r.tCustom.bg) >= 14, `[${tag}] Custom role=tooltip contrast must be >= 14:1`);
      assert.equal(r.tCustomArrow.bg, r.tCustom.bg, `[${tag}] Custom role=tooltip arrow bg must match tooltip bg`);

      // 3. Shadcn bg-primary / text-primary-foreground Tooltip
      assert.ok(wcagContrast(r.tPrimaryText.color, r.tPrimary.bg) >= 14, `[${tag}] bg-primary tooltip primary contrast must be >= 14:1`);
      assert.ok(wcagContrast(r.tPrimaryMuted.color, r.tPrimary.bg) >= 7, `[${tag}] bg-primary tooltip muted contrast must be >= 7:1`);
      assert.equal(r.tPrimaryArrow.bg, r.tPrimary.bg, `[${tag}] bg-primary tooltip arrow bg must match tooltip bg`);

      // 4. Cursor tooltip directory muted path
      assert.ok(wcagContrast(r.tCursorDir.color, r.tCursor.bg) >= 7, `[${tag}] Cursor tooltip text-muted-foreground/70 contrast must be >= 7:1`);

      // 5. Inverted Popover (tone="inverted") + triangle PopoverArrow
      assert.ok(wcagContrast(r.pInvTitle.color, r.pInv.bg) >= 14, `[${tag}] Inverted popover title contrast must be >= 14:1`);
      assert.ok(wcagContrast(r.pInvDesc.color, r.pInv.bg, 0.7) >= 6, `[${tag}] Inverted popover opacity-70 body contrast must be >= 6:1`);
      assert.equal(r.pInvArrow.fill, r.pInv.bg, `[${tag}] Inverted PopoverArrow fill must match popover bg`);
      assert.equal(r.pInvArrow.bg, 'rgba(0, 0, 0, 0)', `[${tag}] Triangle PopoverArrow backgroundColor must remain transparent`);

      // 6. Normal HoverCard + preserved nested bg-foreground CTA badge + DropdownMenu active item & theme hooks
      assert.ok(wcagContrast(r.hcTitle.color, r.hcCard.bg) >= 14, `[${tag}] HoverCard title contrast must be >= 14:1`);
      assert.ok(wcagContrast(r.hcMuted.color, r.hcCard.bg) >= 6.5, `[${tag}] HoverCard muted contrast must be >= 6.5:1`);
      assert.ok(wcagContrast(r.hcBadge.color, r.hcBadge.bg) >= 14, `[${tag}] HoverCard nested bg-foreground/text-background badge must stay high-contrast`);
      assert.ok(wcagContrast(r.menuItemActive.color, r.menuItemActive.bg) >= 11, `[${tag}] DropdownMenu focused item contrast must be >= 11:1`);
      assertColorMatches(r.hcFloatBorder.borderT, tv['--floating-border'], `[${tag}] Normal HoverCard .border-floating-border must follow companion --floating-border`);
      assertColorMatches(r.menuBorderProbe.borderT, tv['--floating-border'], `[${tag}] Normal Menu .border-menu-border must follow companion --floating-border`);
      assertColorMatches(r.menuSep.bg, tv['--menu-separator'], `[${tag}] Normal Menu .bg-menu-separator must follow companion --menu-separator`);

      // 7. Security Chrome strictly untouched (follows host --orca-security-* AND host --*-default fallbacks, never companion theme!)
      const expectedSecBg = hostDark ? 'rgb(23, 23, 23)' : 'rgb(255, 255, 255)';
      const expectedSecFg = hostDark ? 'rgb(240, 240, 240)' : 'rgb(10, 10, 10)';
      const expectedSecBorder = hostDark ? '#ffffff24' : '#00000024';
      const expectedSecSep = hostDark ? '#ffffff1a' : '#00000012';
      assert.equal(r.secDialog.bg, expectedSecBg, `[${tag}] .plugin-security-chrome bg must follow host --orca-security-popover`);
      assert.equal(r.secDialog.color, expectedSecFg, `[${tag}] .plugin-security-chrome color must follow host --orca-security-popover-foreground`);
      assertColorMatches(r.secDialog.borderT, expectedSecBorder, `[${tag}] .plugin-security-chrome .border-floating-border must keep host native --floating-border-default`);
      assertColorMatches(r.secMenuBorder.borderT, expectedSecBorder, `[${tag}] .plugin-security-chrome .border-menu-border must keep host native --floating-border-default`);
      assertColorMatches(r.secSep.bg, expectedSecSep, `[${tag}] .plugin-security-chrome .bg-menu-separator must keep host native --menu-separator-default`);
    }
  } finally {
    try { cdp?.close(); } catch {}
    const exited = new Promise((resolve) => {
      if (proc.exitCode !== null || proc.killed) { resolve(); return; }
      proc.once('exit', resolve);
      setTimeout(resolve, 1500);
    });
    try { proc.kill(); } catch {}
    try { server.close(); } catch {}
    await exited;
    await removeDirWithRetry(profileDir, 10, 150);
  }
});
