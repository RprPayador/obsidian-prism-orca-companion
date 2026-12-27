// Gate 28: Orca Desktop v1.4.315-v1.4.317 Compatibility Regression Suite
// Covers the upstream v1.4.314..v1.4.317 delta that can reach the companion:
// - v1.4.315-v1.4.317 Bot Folders ([data-bot-folder], [data-bot-folder-header],
//   [data-bot-no-folder]) and opaque sticky "No folder" drop-zone backing inside [data-app-left-column]
// - v1.4.316-v1.4.317 Sidebar Threads ([data-sidebar-threads-split], [data-thread-target]),
//   opaque sticky expanded "Done" header, GPU scroll-layer promotion, and Settings nav insulation
//   against button[data-thread-target][data-current="true"]
// - v1.4.316-v1.4.317 redesigned AgentLaunchCard ([data-agent-launch-card]) listbox insulation
// - v1.4.317 main-window Settings layout ([data-main-settings], [data-settings-navigation-sheet])
//   transparency and File Explorer flashing-row ::before cross-host light warning contrast
// - v1.4.315-v1.4.317 context-window suffix stripping (`claude-opus-5-5[1m]`,
//   `gateway/claude/claude-opus-5-5[1m]`) & Mistral Vibe (`mistral-vibe` / `mistralVibe`) family resolution
// - Backward compatibility: v1.4.304, v1.4.310 and v1.4.314 shells stay OK (brokenCritical 0),
//   static redlines stay unbroken, Lotus Pond long-uptime fixes stay intact, and 5/5 frozen core
//   SHA-256 hashes remain byte-identical.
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
const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));
const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));
const settingsUiMod = require(path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js'));

const GLASS_CSS_PATH = path.join(ROOT, 'src', 'runtime', 'orca-glass.css');
const LOTUS_BG_PATH = path.join(ROOT, 'src', 'runtime', 'orca-lotus-pond-bg.js');
const SETTINGS_UI_PATH = path.join(ROOT, 'src', 'runtime', 'orca-settings-ui.js');

const FROZEN_CORE = [
  ['vendor/ripple-core.js', '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2'],
  ['src/runtime/ripple-worker.js', '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39'],
  ['vendor/dual-mascot-rig.js', 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C'],
  ['vendor/pi-hummingbird-rig.js', 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8'],
  ['vendor/faithful-32px-originals.js', 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB'],
];

const V1317_CONTRACTS = [
  ['botFolder', '1.4.315'],
  ['sidebarThreads', '1.4.316'],
  ['agentLaunchCard', '1.4.317'],
  ['mainSettingsShell', '1.4.317'],
];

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

const HTML_314_SHELL = `<!doctype html><html class="native-shell dark"><body data-terminal-pane-scheme="dark">
  <div id="root">
    <div class="app-layout" data-landing="">
      <div class="app-shell-frame" data-shell-card="" data-workspace-window="">
        <div data-app-left-column="" data-sidebar-tinted="">
          <aside data-worktree-sidebar-container="" class="bg-worktree-sidebar">
            <div data-worktree-window-marker=""></div><div data-project-window-marker=""></div><div data-window-number="2"></div>
          </aside>
        </div>
        <main data-workspace-shell-content="" data-shell-card-below-header="" data-shell-card-page="">
          <div data-shell-top-strip="" data-window-controls-inset="">
            <div data-tab-group-strip-id="grp-1">
              <div data-tab-window-chip="w1"></div>
              <div data-window-marker-badge="w1"></div>
              <div data-window-marker-avatar="w1"></div>
            </div>
          </div>
          <div data-native-chat-root="true" data-native-chat-scheme="dark">
            <div data-native-chat-dock="true">
              <div data-native-chat-composer-tray-stack="">
                <div data-native-chat-composer-tray-frame="">
                  <div data-native-chat-tasks-slot="" data-composer-tray-item=""><div data-composer-tray-row=""></div></div>
                </div>
              </div>
              <div data-native-chat-composer-scope="s1">
                <div class="native-chat-composer-card bg-chat-composer-surface">
                  <div data-native-chat-prompt-editor="true"></div>
                </div>
              </div>
            </div>
          </div>
          <div class="settings-view-shell">
            <div class="settings-content-scroll" data-settings-active-section="appearance"></div>
          </div>
          <div class="bg-quiet-banner-surface"></div>
          <div class="bg-panel-surface" role="menu"></div>
        </main>
        <div data-right-sidebar-panel-column=""><div data-right-sidebar-panel-card="" class="bg-sidebar"></div></div>
      </div>
      <div data-orca-status-bar="">
        <div data-usage-area=""><div data-usage-machine-picker=""></div><div data-usage-options-menu=""></div></div>
      </div>
    </div>
    <div data-scoped-window-sidebar=""><div data-tab-window-fallback="sidebar"></div></div>
  </div>
  <div data-slot="command-dialog-content" data-command-dialog-surface="palette" role="dialog"></div>
</body></html>`;

const HTML_317_SHELL = `<!doctype html><html class="native-shell dark"><body data-terminal-pane-scheme="dark">
  <div id="root">
    <div class="app-layout" data-landing="" data-main-settings="">
      <div class="app-shell-frame" data-shell-card="" data-workspace-window="">
        <div data-app-left-column="" data-sidebar-tinted="">
          <aside data-worktree-sidebar-container="" class="bg-worktree-sidebar">
            <div data-bot-sidebar-list="">
              <div data-bot-folder="folder-1"><div data-bot-folder-header="">Work</div></div>
              <div data-bot-no-folder="" class="sticky bottom-0 z-10 bg-worktree-sidebar">No folder</div>
            </div>
            <div data-sidebar-threads-split="">
              <div class="worktree-sidebar-scrollbar">
                <button type="button" data-thread-target="" data-current="true"></button>
                <div class="sticky top-0 bottom-0 z-10 bg-worktree-sidebar"></div>
              </div>
            </div>
            <div data-worktree-window-marker=""></div><div data-project-window-marker=""></div><div data-window-number="2"></div>
          </aside>
        </div>
        <main data-workspace-shell-content="" data-shell-card-below-header="" data-shell-card-page="">
          <div data-shell-top-strip="" data-window-controls-inset="">
            <div data-tab-group-strip-id="grp-1">
              <div data-tab-window-chip="w1"></div>
              <div data-window-marker-badge="w1"></div>
              <div data-window-marker-avatar="w1"></div>
            </div>
          </div>
          <div data-native-chat-root="true" data-native-chat-scheme="dark">
            <div data-native-chat-dock="true">
              <div data-native-chat-composer-tray-stack="">
                <div data-native-chat-composer-tray-frame="">
                  <div data-native-chat-tasks-slot="" data-composer-tray-item=""><div data-composer-tray-row=""></div></div>
                </div>
              </div>
              <div data-native-chat-composer-scope="s1">
                <div class="native-chat-composer-card bg-chat-composer-surface">
                  <div data-native-chat-prompt-editor="true"></div>
                </div>
              </div>
            </div>
          </div>
          <div class="settings-view-shell">
            <div class="settings-content-scroll" data-settings-active-section="appearance"></div>
          </div>
          <div class="bg-quiet-banner-surface"></div>
          <div class="bg-panel-surface" role="menu"></div>
        </main>
        <div data-right-sidebar-panel-column=""><div data-right-sidebar-panel-card="" class="bg-sidebar"></div></div>
      </div>
      <div data-orca-status-bar="">
        <div data-usage-area=""><div data-usage-machine-picker=""></div><div data-usage-options-menu=""></div></div>
      </div>
    </div>
    <div data-scoped-window-sidebar=""><div data-tab-window-fallback="sidebar"></div></div>
  </div>
  <div data-slot="command-dialog-content" data-command-dialog-surface="palette" role="dialog"></div>
  <div data-radix-popper-content-wrapper=""><div data-agent-launch-card=""><div role="listbox"></div></div></div>
  <div data-settings-navigation-sheet=""></div>
</body></html>`;

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

function makeStubEl({
  id = '',
  textContent = '',
  attrs = {},
  visible = true,
  children = [],
  headings = [],
  hasGroupHeading = false,
} = {}) {
  const el = {
    id,
    textContent,
    children,
    parentNode: null,
    _attrs: { ...attrs },
    hasAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this._attrs, k);
    },
    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null;
    },
    getBoundingClientRect() {
      return visible ? { width: 420, height: 120, top: 20, left: 20 } : { width: 0, height: 0, top: 0, left: 0 };
    },
    querySelectorAll(sel) {
      if (sel.includes('h1') || sel.includes('h2') || sel.includes('role="heading"')) return headings;
      return [];
    },
    querySelector(sel) {
      if (sel.includes('data-settings-group-heading') && hasGroupHeading) return { textContent: 'Interface' };
      return null;
    },
  };
  for (const c of children) c.parentNode = el;
  for (const h of headings) if (!h.parentNode) h.parentNode = el;
  return el;
}

test('Gate 28.1: v1.4.315-v1.4.317 optional selector contracts resolve via primary on v1.4.317 and never degrade v1.4.304/v1.4.310/v1.4.314 shells', () => {
  const contracts = selectorsMod.ORCA_SELECTOR_CONTRACTS;
  for (const [id, since] of V1317_CONTRACTS) {
    const c = contracts.find((x) => x.id === id);
    assert.ok(c, `selector registry must define v1.4.317 contract ${id}`);
    assert.equal(c.tier, 'optional', `${id} must stay optional so older hosts never degrade`);
    assert.equal(c.sinceOrcaVersion, since, `${id} must record sinceOrcaVersion ${since}`);
    assert.ok(c.primary?.selector && c.fallback?.selector && c.structural?.selector, `${id} must keep 3 resilient tiers`);
  }

  const probe317 = runHtmlStringProbe(HTML_317_SHELL, { strictAll: true });
  assert.equal(probe317.overallStatus, selectorsMod.PROBE_STATUSES.OK, 'v1.4.317 shell must probe OK');
  assert.equal(probe317.counts.brokenCritical, 0);
  for (const [id] of V1317_CONTRACTS) {
    const row = probe317.results.find((r) => r.id === id);
    assert.equal(row?.status, 'OK', `${id} must match on v1.4.317 shell`);
    assert.equal(row?.matchedLayer, 'primary', `${id} must resolve via primary selector on v1.4.317 shell`);
  }

  for (const [label, html] of [
    ['v1.4.314', HTML_314_SHELL],
    ['v1.4.310', HTML_310_SHELL],
    ['v1.4.304', HTML_304_SHELL],
  ]) {
    const probe = runHtmlStringProbe(html, { strictAll: true });
    assert.equal(probe.overallStatus, selectorsMod.PROBE_STATUSES.OK, `${label} shell must stay OK with v1.4.317 contracts`);
    assert.equal(probe.counts.brokenCritical, 0);
    for (const [id] of V1317_CONTRACTS) {
      const row = probe.results.find((r) => r.id === id);
      assert.ok(row, `${id} must be evaluated on ${label} shell`);
      assert.notEqual(row.status, 'BROKEN_CRITICAL', `${id} must never be BROKEN_CRITICAL on ${label}`);
      assert.notEqual(row.matchedLayer, 'primary', `${id} must not falsely hit primary on ${label}`);
    }
  }
});

test('Gate 28.2: v1.4.315-v1.4.317 context-window suffix stripping ([1m]) & Mistral Vibe (mistral-vibe / mistralVibe) family resolution', () => {
  assert.equal(typeof insigniaMod.stripModelWindowSuffix, 'function', 'insignia must export stripModelWindowSuffix');
  assert.equal(typeof bridgeMod.stripModelWindowSuffix, 'function', 'bridge must export stripModelWindowSuffix');

  assert.equal(insigniaMod.stripModelWindowSuffix('claude-opus-5-5[1m]'), 'claude-opus-5-5');
  assert.equal(insigniaMod.stripModelWindowSuffix('gateway/claude/claude-opus-5-5[1m]'), 'gateway/claude/claude-opus-5-5');
  assert.equal(insigniaMod.stripModelWindowSuffix('["deepseek-official","deepseek-flash"]'), '["deepseek-official","deepseek-flash"]');

  const claude1m = insigniaMod.resolveModelFamily('gateway/claude/claude-opus-5-5[1m]', 'claude');
  assert.equal(claude1m.id, 'claude');
  assert.equal(claude1m.modelDisplay, 'gateway/claude/claude-opus-5-5');
  assert.equal(claude1m.shortModelDisplay, 'claude-opus-5-5');
  assert.equal(claude1m.modelRaw, 'gateway/claude/claude-opus-5-5[1m]');

  assert.equal(insigniaMod.formatShortModelName('claude-sonnet-5[1m]', 'Cl'), 'claude-sonnet-5');
  assert.equal(insigniaMod.formatShortModelName('["deepseek-official","deepseek-v4[1m]"]', 'DS'), 'deepseek-v4');

  assert.equal(bridgeMod.sanitizeResolvedModelLabel('claude-opus-5-5[1m]'), 'claude-opus-5-5');
  assert.equal(bridgeMod.sanitizeResolvedModelLabel('gateway/claude/claude-opus-5-5[1m]'), 'gateway/claude/claude-opus-5-5');
  assert.equal(bridgeMod.sanitizeResolvedModelLabel('["deepseek-official","deepseek-v4[1m]"]'), 'deepseek-v4');

  // Mistral Vibe CLI agent hints (hyphenated and camelCase rate-limit provider key)
  const vibeHyphen = insigniaMod.resolveModelFamily('', 'mistral-vibe');
  assert.equal(vibeHyphen.id, 'mistral');
  assert.equal(vibeHyphen.matchedBy, 'agentHint');

  const vibeCamel = insigniaMod.resolveModelFamily('', 'mistralVibe');
  assert.equal(vibeCamel.id, 'mistral');
  assert.equal(vibeCamel.matchedBy, 'agentHint');
});

test('Gate 28.3: v1.4.316-v1.4.317 Sidebar Threads button[data-thread-target][data-current="true"] never interferes with Settings Appearance mount', () => {
  const settingsUiSrc = fs.readFileSync(SETTINGS_UI_PATH, 'utf8');
  assert.ok(
    settingsUiSrc.includes('data-thread-target'),
    'orca-settings-ui.js must explicitly ignore [data-thread-target] buttons when inspecting active Settings nav items'
  );

  // Selected Sidebar Thread button with text matching an excluded Settings tab name must NOT suppress Appearance card mount
  const heading = makeStubEl({ textContent: 'Appearance' });
  const headerBlock = makeStubEl({ children: [heading] });
  const firstGroup = makeStubEl({ textContent: 'Interface group' });
  const section = makeStubEl({
    children: [headerBlock, firstGroup],
    headings: [heading],
    hasGroupHeading: true,
  });
  const threadBtn = makeStubEl({
    textContent: 'General',
    attrs: { 'data-thread-target': '', 'data-current': 'true', 'aria-current': 'true' },
  });
  const doc = {
    body: {},
    documentElement: {},
    querySelector(sel) {
      if (sel.trim() === '[data-settings-active-section]') return null;
      if (sel.includes('data-settings-group-heading')) return { textContent: 'Interface' };
      return section;
    },
    querySelectorAll(sel) {
      if (sel.includes('aria-current="page"')) return [threadBtn];
      if (sel.startsWith('section')) return [section];
      if (sel === 'h1, h2') return [heading];
      return [];
    },
  };

  const pt = settingsUiMod.findAppearanceMountPoint(doc);
  assert.ok(
    pt && pt.parent === section,
    'Selected [data-thread-target][data-current="true"] in Sidebar Threads must not suppress Appearance card mount'
  );
});

test('Gate 28.4: v1.4.315-v1.4.317 glass CSS adaptations, static redlines, bundle parity & exact v1.4.317 documentation ceiling', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Static redlines remain unbroken
  assert.equal(/backdrop-filter/i.test(cssNoComments), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--[a-z0-9-]+-default\b/i.test(css), false, 'ZERO --*-default variable references allowed in orca-glass.css');

  // Required v1.4.315-v1.4.317 CSS rules in source and built bundle
  const requiredCssFragments = [
    '[data-sidebar-threads-split] .worktree-sidebar-scrollbar',
    '.app-layout[data-main-settings]',
    '[data-bot-no-folder].bg-worktree-sidebar',
    '[data-sidebar-threads-split] .sticky.bg-worktree-sidebar',
    ':not([data-agent-launch-card] *)',
    "[data-file-explorer-row][data-flashing='true']:not(.plugin-security-chrome):not(.plugin-security-chrome *)::before",
  ];
  for (const frag of requiredCssFragments) {
    assert.ok(css.includes(frag), `orca-glass.css must include v1.4.317 rule fragment: ${frag}`);
  }

  const bundle = bundleMod.buildCompanionBundle(
    { enabled: true, theme: 'obsidian-dark', bgStyle: 'lotus-pond' },
    { rootDir: ROOT, noCache: true }
  );
  for (const frag of requiredCssFragments) {
    assert.ok(bundle.source.includes(frag), `built bundle must embed v1.4.317 CSS fragment: ${frag}`);
  }
  assert.ok(bundle.source.includes('stripModelWindowSuffix'), 'built bundle must embed v1.4.317 context-window suffix stripper');
  assert.ok(bundle.source.includes('data-thread-target'), 'built bundle must embed v1.4.317 Sidebar Threads Settings guard');

  // Documentation & headers declare exact v1.4.287-v1.4.324 ceiling (no stale v1.4.314 ceiling in READMEs)
  for (const readme of ['README.md', 'README.zh-CN.md']) {
    const text = fs.readFileSync(path.join(ROOT, readme), 'utf8');
    assert.ok(text.includes('v1.4.287') && text.includes('v1.4.324'), `${readme} must declare v1.4.287-v1.4.324`);
    assert.equal(/v1\.4\.314/.test(text), false, `${readme} must not keep a stale v1.4.314 ceiling`);
  }
  for (const rel of [
    'src/compat/orca-selectors.cjs',
    'src/runtime/orca-glass.css',
    'src/runtime/orca-bg-host.js',
    'src/runtime/orca-orca-bridge.js',
  ]) {
    const firstLine = fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n')[0];
    assert.ok(firstLine.includes('v1.4.287-v1.4.324'), `${rel} header must declare v1.4.287-v1.4.324`);
  }
});

test('Gate 28.5: 5/5 frozen core files remain byte-identical (SHA-256) & Lotus Pond long-uptime fixes stay intact', () => {
  for (const [rel, expectedSha] of FROZEN_CORE) {
    assert.equal(sha256File(path.join(ROOT, rel)), expectedSha, `Frozen SHA-256 mismatch for ${rel}`);
  }
  const lotusSrc = fs.readFileSync(LOTUS_BG_PATH, 'utf8');
  assert.ok(
    lotusSrc.includes('const WAVE_LOOP_MS =') &&
      /animMs\s*%\s*WAVE_LOOP_MS/.test(lotusSrc) &&
      lotusSrc.includes('u_ecoParams.x * (TAU_VAL / ${WAVE_LOOP_MS.toFixed(1)})'),
    'Lotus Pond wave phase bounding (2bf4de5) must remain intact (WAVE_LOOP_MS modulo before GPU upload)'
  );
  assert.ok(
    lotusSrc.includes('function createMotionUpload()') &&
      lotusSrc.includes('uniform vec4 u_motion[8];') &&
      lotusSrc.includes('float harmonicPhase('),
    'Lotus Pond long-uptime stream & stardust continuity (b460bd9) must remain intact'
  );
});
