// Gate 26: Orca Desktop v1.4.305-v1.4.310 Compatibility Regression Suite
// Covers the upstream v1.4.305..v1.4.310 delta that can reach the companion:
// - #63447 "main-owned layout and multiple windows": shell card window markers
//   ([data-shell-card][data-workspace-window], [data-shell-card][data-bot-window]),
//   [data-tab-window-chip] / [data-tab-window-fallback] / [data-scoped-window-sidebar],
//   [data-window-marker-badge] / [data-window-marker-avatar] / [data-window-number] /
//   [data-worktree-window-marker] / [data-project-window-marker]
// - status-bar UsageMachineSwitcher ([data-usage-machine-picker], [data-usage-options-menu])
// - v1.4.310 theme tokens: --panel-surface (PopoverContent .bg-panel-surface, light/dark/warm/alabaster)
//   and --quiet-banner-surface (PaneTopWarningBanner .bg-quiet-banner-surface, upstream-mixed)
// - Backward compatibility: the six new contracts are `optional` and must never degrade the
//   v1.4.287-v1.4.304 probe (overallStatus OK, brokenCritical 0 on a 304-shaped shell)
// - Static redlines (zero backdrop-filter / --orca-security-* / --*-default in orca-glass.css),
//   bundle parity, README range declarations and 5/5 frozen core SHA-256 verification.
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
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));

const GLASS_CSS_PATH = path.join(ROOT, 'src', 'runtime', 'orca-glass.css');

const FROZEN_CORE = [
  ['vendor/ripple-core.js', '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2'],
  ['src/runtime/ripple-worker.js', '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39'],
  ['vendor/dual-mascot-rig.js', 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C'],
  ['vendor/pi-hummingbird-rig.js', 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8'],
  ['vendor/faithful-32px-originals.js', 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB'],
];

const V1310_CONTRACT_IDS = [
  'multiWindowShell',
  'tabWindowChip',
  'windowMarkerBadge',
  'usageMachinePicker',
  'panelSurfacePopover',
  'quietBannerSurface',
];

const THEME_PANEL_SURFACE = {
  'obsidian-dark': '#17181E',
  'crystal-light': '#FFFFFF',
  'warm-dark': '#191816',
  'alabaster-light': '#FDFBF7',
};

const HTML_304_SHELL = `<!doctype html><html><body data-terminal-pane-scheme="dark">
  <div id="root">
    <div class="app-shell-frame" data-shell-card="">
      <div data-app-left-column="" data-sidebar-tinted="">
        <aside data-worktree-sidebar-container="" class="bg-worktree-sidebar"></aside>
      </div>
      <main data-workspace-shell-content="" data-shell-card-below-header="">
        <div data-shell-top-strip=""><div data-tab-group-strip-id="grp-1"></div></div>
        <div data-native-chat-root="true" data-native-chat-scheme="dark">
          <div data-native-chat-dock="true"><div data-native-chat-prompt-editor="true"></div></div>
        </div>
      </main>
      <div data-right-sidebar-panel-column=""><div data-right-sidebar-panel-card="" class="bg-sidebar"></div></div>
    </div>
    <div data-orca-status-bar=""><div data-usage-area=""></div></div>
  </div>
</body></html>`;

const HTML_310_SHELL = `<!doctype html><html><body data-terminal-pane-scheme="dark">
  <div id="root">
    <div class="app-shell-frame" data-shell-card="" data-workspace-window="">
      <div data-app-left-column="" data-sidebar-tinted="">
        <aside data-worktree-sidebar-container="" class="bg-worktree-sidebar">
          <div data-worktree-window-marker=""></div><div data-project-window-marker=""></div><div data-window-number="2"></div>
        </aside>
      </div>
      <main data-workspace-shell-content="" data-shell-card-below-header="">
        <div data-shell-top-strip="">
          <div data-tab-group-strip-id="grp-1">
            <div data-tab-window-chip="w1"></div>
            <div data-window-marker-badge="w1"></div>
            <div data-window-marker-avatar="w1"></div>
          </div>
        </div>
        <div data-native-chat-root="true" data-native-chat-scheme="dark">
          <div data-native-chat-dock="true"><div data-native-chat-prompt-editor="true"></div></div>
        </div>
        <div class="bg-quiet-banner-surface"></div>
        <div class="bg-panel-surface" role="menu"></div>
      </main>
      <div data-right-sidebar-panel-column=""><div data-right-sidebar-panel-card="" class="bg-sidebar"></div></div>
    </div>
    <div data-orca-status-bar="">
      <div data-usage-area=""><div data-usage-machine-picker=""></div><div data-usage-options-menu=""></div></div>
    </div>
    <div data-scoped-window-sidebar=""><div data-tab-window-fallback="sidebar"></div></div>
  </div>
</body></html>`;

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

function themeBlock(css, theme) {
  const header = `html[data-orca-prism="1"][data-orca-prism-theme="${theme}"] {`;
  const start = css.indexOf(header);
  assert.ok(start >= 0, `orca-glass.css must declare theme block ${header}`);
  const end = css.indexOf('\n}', start);
  assert.ok(end > start, `orca-glass.css theme block ${theme} must be closed`);
  return css.slice(start, end);
}

test('Gate 26.1: v1.4.305-v1.4.310 selector contracts (multi-window markers, tab window chips, usage machine picker, panel-surface popover) & 304 shell non-regression', () => {
  assert.equal(selectorsMod.ORCA_CLICK_EXCLUDE_SELECTOR.includes('[role="menu"]'), true);

  const contracts = selectorsMod.ORCA_SELECTOR_CONTRACTS;
  for (const id of V1310_CONTRACT_IDS) {
    const c = contracts.find((x) => x.id === id);
    assert.ok(c, `selector registry must define v1.4.310 contract ${id}`);
    assert.equal(c.tier, 'optional', `${id} must stay optional so older shells never degrade to FALLBACK_ONLY/BROKEN_CRITICAL`);
    assert.equal(c.sinceOrcaVersion, '1.4.310', `${id} must record sinceOrcaVersion 1.4.310`);
    assert.ok(c.primary?.selector && c.fallback?.selector && c.structural?.selector, `${id} must keep 3 resilient tiers`);
  }

  // v1.4.310 shell snapshot: every 1.4.310 contract resolves on its primary selector.
  const probe310 = runHtmlStringProbe(HTML_310_SHELL, { strictAll: true });
  assert.equal(probe310.overallStatus, selectorsMod.PROBE_STATUSES.OK, 'v1.4.310 shell must probe OK');
  assert.equal(probe310.counts.brokenCritical, 0);
  for (const id of V1310_CONTRACT_IDS) {
    const row = probe310.results.find((r) => r.id === id);
    assert.equal(row?.status, 'OK', `${id} must match on the v1.4.310 shell`);
    assert.equal(row?.matchedLayer, 'primary', `${id} must resolve via its primary selector on v1.4.310`);
  }
  assert.equal(probe310.results.find((r) => r.id === 'multiWindowShell')?.count, 1);
  assert.equal(probe310.results.find((r) => r.id === 'tabWindowChip')?.count, 1);

  // v1.4.304 (and earlier) shell snapshot: new optional contracts resolve only via fallback/structural
  // and never degrade the aggregate status or raise brokenCritical.
  const probe304 = runHtmlStringProbe(HTML_304_SHELL, { strictAll: true });
  assert.equal(probe304.overallStatus, selectorsMod.PROBE_STATUSES.OK, 'v1.4.304 shell must still probe OK with the 1.4.310 contracts present');
  assert.equal(probe304.counts.brokenCritical, 0);
  for (const id of V1310_CONTRACT_IDS) {
    const row = probe304.results.find((r) => r.id === id);
    assert.ok(row, `${id} must be evaluated on the 304 shell`);
    assert.notEqual(row.status, 'BROKEN_CRITICAL', `${id} must never be BROKEN_CRITICAL on the 304 shell`);
    assert.equal(row.matchedLayer !== 'primary', true, `${id} must resolve through fallback/structural on the 304 shell`);
    assert.equal(['fallback', 'structural'].includes(row.matchedLayer), true, `${id} must keep a non-primary match on the 304 shell`);
  }
});

test('Gate 26.2: v1.4.310 --panel-surface token sync across all 4 themes, static redlines, bundle parity & README range declarations', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Static redlines from Gate 25.1 remain intact after the 1.4.310 token additions.
  assert.equal(/backdrop-filter/i.test(cssNoComments), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--[a-z0-9-]+-default\b/i.test(css), false, 'ZERO --*-default variable references allowed in orca-glass.css');

  // Each explicit theme must override upstream v1.4.310 --panel-surface (light #fff / dark rgb(31 31 35))
  // with its own curated popover surface, so .bg-panel-surface popovers are not stuck on the cold host hue.
  for (const [theme, expected] of Object.entries(THEME_PANEL_SURFACE)) {
    const block = themeBlock(css, theme);
    assert.ok(
      block.includes(`--panel-surface: ${expected};`),
      `orca-glass.css ${theme} must define --panel-surface: ${expected};`
    );
  }
  assert.equal((css.match(/--panel-surface:/g) || []).length, 4, 'exactly one --panel-surface definition per explicit theme');
  // --quiet-banner-surface intentionally stays upstream's color-mix() over the companion-synced
  // --muted / --background tokens (no hard-coded override).
  assert.equal(css.includes('--quiet-banner-surface'), false, '--quiet-banner-surface must stay upstream-derived');

  const bundle = bundleMod.buildCompanionBundle(
    { enabled: true, theme: 'obsidian-dark', bgStyle: 'lotus-pond' },
    { rootDir: ROOT, noCache: true }
  );
  assert.ok(bundle.source.includes('--panel-surface: #17181E;'), 'Bundle must embed v1.4.310 obsidian-dark --panel-surface');
  assert.ok(bundle.source.includes('--panel-surface: #FFFFFF;'), 'Bundle must embed v1.4.310 crystal-light --panel-surface');
  assert.ok(bundle.source.includes('--panel-surface: #191816;'), 'Bundle must embed v1.4.310 warm-dark --panel-surface');
  assert.ok(bundle.source.includes('--panel-surface: #FDFBF7;'), 'Bundle must embed v1.4.310 alabaster-light --panel-surface');

  // Documentation declares at least up to v1.4.310 (no stale v1.4.304 ceiling).
  for (const readme of ['README.md', 'README.zh-CN.md']) {
    const text = fs.readFileSync(path.join(ROOT, readme), 'utf8');
    const patches = (text.match(/v1\.4\.(\d+)/g) || []).map((s) => Number(s.slice(5)));
    assert.ok(text.includes('v1.4.287') && Math.max(0, ...patches) >= 310, `${readme} must declare at least v1.4.287-v1.4.310`);
    assert.equal(/v1\.4\.304/.test(text), false, `${readme} must not keep a stale v1.4.304 compatibility ceiling`);
  }
  const selectorHeader = fs.readFileSync(path.join(ROOT, 'src', 'compat', 'orca-selectors.cjs'), 'utf8').split('\n')[0];
  const headerRange = selectorHeader.match(/v1\.4\.287-v1\.4\.(\d+)/);
  assert.ok(headerRange && Number(headerRange[1]) >= 310, 'orca-selectors.cjs header must declare at least v1.4.287-v1.4.310');
});

test('Gate 26.3: 5/5 frozen core files remain byte-identical (SHA-256)', () => {
  for (const [rel, expectedSha] of FROZEN_CORE) {
    assert.equal(sha256File(path.join(ROOT, rel)), expectedSha, `Frozen SHA-256 mismatch for ${rel}`);
  }
});
