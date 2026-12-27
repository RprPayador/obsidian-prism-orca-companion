// Gate 27: Orca Desktop v1.4.311-v1.4.314 Compatibility Regression Suite
// Covers the upstream v1.4.310..v1.4.314 delta that can reach the companion:
// - v1.4.311 (#68001): unified docked composer tray stack ([data-native-chat-composer-tray-stack],
//   [data-native-chat-composer-tray-frame], [data-composer-tray-row], [data-native-chat-joined-card])
//   and opaque .native-chat-composer-card backing over the tucked 8px tray seam
// - v1.4.311 (dsh-model-id.ts): DSH JSON `[provider, model]` wire tuple unwrapping in both
//   orca-model-insignia.js and orca-orca-bridge.js
// - v1.4.312: lazy xterm.css / terminal-xterm-overrides.css transparency resilience on
//   .pane-manager-root .terminal.xterm / .xterm-viewport / .xterm-scrollable-element
// - v1.4.313 (settings-pages.ts): grouped Settings pages (en / zh-Hans / zh-Hant) and
//   locale-independent [data-settings-active-section] tracking + CommandDialog [data-command-dialog-surface]
// - v1.4.314: non-workspace [data-shell-card-page] / .app-layout[data-landing] transparency under
//   [data-window-material] / [data-theme-background]
// - Backward compatibility: v1.4.304 and v1.4.310 shells stay OK (brokenCritical 0), static redlines
//   stay intact, Lotus Pond long-uptime fixes (b460bd9/2bf4de5) stay intact, and 5/5 frozen core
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

const V1314_CONTRACTS = [
  ['composerTrayStack', '1.4.311'],
  ['settingsActiveSection', '1.4.313'],
  ['commandDialogSurface', '1.4.313'],
  ['shellCardPage', '1.4.314'],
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

function makeSettingsDoc({ activeNavText = '', activeSectionId = null, sectionHeadingText = 'Appearance', explicitAppearanceSection = false } = {}) {
  const heading = makeStubEl({ textContent: sectionHeadingText });
  const headerBlock = makeStubEl({ children: [heading] });
  const firstGroup = makeStubEl({ textContent: 'Native group' });
  const sectionAttrs = explicitAppearanceSection ? { 'data-settings-section': 'appearance' } : {};
  const section = makeStubEl({
    attrs: sectionAttrs,
    children: [headerBlock, firstGroup],
    headings: [heading],
    hasGroupHeading: true,
  });
  const navBtn = activeNavText
    ? makeStubEl({ textContent: activeNavText, attrs: { 'aria-current': 'page', 'data-current': 'true' } })
    : null;
  const scrollContainer =
    activeSectionId !== null
      ? makeStubEl({ attrs: { 'data-settings-active-section': activeSectionId } })
      : null;

  return {
    body: {},
    documentElement: {},
    querySelector(sel) {
      if (sel.includes('[data-settings-active-section]') && sel.trim() === '[data-settings-active-section]') {
        return scrollContainer;
      }
      if (sel.includes('[data-settings-appearance]') && sel.includes('[data-settings-section="appearance"]') && !sel.includes('section,')) {
        if (sel.includes('.settings-view-shell')) return section;
        return explicitAppearanceSection ? section : null;
      }
      if (sel.includes('data-settings-group-heading')) return { textContent: 'Interface' };
      return section;
    },
    querySelectorAll(sel) {
      if (sel.includes('aria-current="page"')) return navBtn ? [navBtn] : [];
      if (sel.startsWith('section')) return [section];
      if (sel === 'h1, h2') return [heading];
      return [];
    },
    _section: section,
    _firstGroup: firstGroup,
  };
}

test('Gate 27.1: v1.4.311-v1.4.314 optional selector contracts resolve via primary on v1.4.314 and never degrade v1.4.304/v1.4.310 shells', () => {
  const contracts = selectorsMod.ORCA_SELECTOR_CONTRACTS;
  for (const [id, since] of V1314_CONTRACTS) {
    const c = contracts.find((x) => x.id === id);
    assert.ok(c, `selector registry must define v1.4.314 contract ${id}`);
    assert.equal(c.tier, 'optional', `${id} must stay optional so older hosts never degrade`);
    assert.equal(c.sinceOrcaVersion, since, `${id} must record sinceOrcaVersion ${since}`);
    assert.ok(c.primary?.selector && c.fallback?.selector && c.structural?.selector, `${id} must keep 3 resilient tiers`);
  }

  const probe314 = runHtmlStringProbe(HTML_314_SHELL, { strictAll: true });
  assert.equal(probe314.overallStatus, selectorsMod.PROBE_STATUSES.OK, 'v1.4.314 shell must probe OK');
  assert.equal(probe314.counts.brokenCritical, 0);
  for (const [id] of V1314_CONTRACTS) {
    const row = probe314.results.find((r) => r.id === id);
    assert.equal(row?.status, 'OK', `${id} must match on v1.4.314 shell`);
    assert.equal(row?.matchedLayer, 'primary', `${id} must resolve via primary selector on v1.4.314 shell`);
  }

  for (const [label, html] of [['v1.4.310', HTML_310_SHELL], ['v1.4.304', HTML_304_SHELL]]) {
    const probe = runHtmlStringProbe(html, { strictAll: true });
    assert.equal(probe.overallStatus, selectorsMod.PROBE_STATUSES.OK, `${label} shell must stay OK with v1.4.314 contracts`);
    assert.equal(probe.counts.brokenCritical, 0);
    for (const [id] of V1314_CONTRACTS) {
      const row = probe.results.find((r) => r.id === id);
      assert.ok(row, `${id} must be evaluated on ${label} shell`);
      assert.notEqual(row.status, 'BROKEN_CRITICAL', `${id} must never be BROKEN_CRITICAL on ${label}`);
      assert.notEqual(row.matchedLayer, 'primary', `${id} must not falsely hit primary on ${label}`);
    }
  }
});

test('Gate 27.2: v1.4.311 DSH JSON [provider, model] tuple wire IDs unwrap cleanly in insignia & bridge without regressions', () => {
  assert.equal(typeof insigniaMod.parseDshModelTuple, 'function', 'insignia must export parseDshModelTuple');
  assert.equal(typeof bridgeMod.parseDshModelTuple, 'function', 'bridge must export parseDshModelTuple');
  assert.equal(typeof bridgeMod.sanitizeResolvedModelLabel, 'function', 'bridge must export sanitizeResolvedModelLabel');

  assert.deepEqual(insigniaMod.parseDshModelTuple('["deepseek-official","deepseek-flash"]'), [
    'deepseek-official',
    'deepseek-flash',
  ]);
  assert.equal(insigniaMod.parseDshModelTuple('deepseek-reasoner'), null);
  assert.equal(insigniaMod.parseDshModelTuple('[invalid-json'), null);

  const dsFam = insigniaMod.resolveModelFamily('["deepseek-official","deepseek-flash"]', 'dsh');
  assert.equal(dsFam.id, 'deepseek');
  assert.equal(dsFam.modelDisplay, 'deepseek-flash');
  assert.equal(dsFam.shortModelDisplay, 'deepseek-flash');
  assert.equal(dsFam.modelRaw, '["deepseek-official","deepseek-flash"]');

  // Model element takes precedence over provider element when routed via a third-party/custom provider tuple
  const claudeViaDsh = insigniaMod.resolveModelFamily('["deepseek-official","claude-sonnet-4-6"]', 'dsh');
  assert.equal(claudeViaDsh.id, 'claude');
  assert.equal(claudeViaDsh.modelDisplay, 'claude-sonnet-4-6');
  assert.equal(claudeViaDsh.shortModelDisplay, 'claude-sonnet-4-6');

  // Provider element serves as secondary family hint when model slug is opaque
  const providerFallback = insigniaMod.resolveModelFamily('["deepseek-official","custom-preview-x"]');
  assert.equal(providerFallback.id, 'deepseek');
  assert.equal(providerFallback.matchedBy, 'agentHint');
  assert.equal(providerFallback.modelDisplay, 'custom-preview-x');

  // Bridge model sanitization unwraps tuples cleanly while preserving plain model IDs
  assert.equal(bridgeMod.sanitizeResolvedModelLabel('["deepseek-official","deepseek-flash"]'), 'deepseek-flash');
  assert.equal(bridgeMod.sanitizeResolvedModelLabel('["openrouter","qwen/qwen3-coder"]'), 'qwen/qwen3-coder');
  assert.equal(bridgeMod.sanitizeResolvedModelLabel('gpt-5.4'), 'gpt-5.4');
  assert.equal(bridgeMod.sanitizeResolvedModelLabel('选择模型'), null);
  assert.equal(insigniaMod.formatShortModelName('["openrouter","qwen/qwen3-coder"]', 'AI'), 'qwen3-coder');
});

test('Gate 27.3: v1.4.313 grouped Settings pages & locale-independent [data-settings-active-section] mount/unmount accuracy', () => {
  // Mounts cleanly on Appearance across en / zh-Hans / zh-Hant
  for (const [nav, heading] of [
    ['Appearance', 'Appearance'],
    ['外观', '外观'],
    ['外觀', '外觀'],
  ]) {
    const doc = makeSettingsDoc({ activeNavText: nav, activeSectionId: 'appearance', sectionHeadingText: heading });
    const pt = settingsUiMod.findAppearanceMountPoint(doc);
    assert.ok(pt && pt.parent === doc._section, `must mount on Appearance (${nav})`);
  }

  // Unmounts cleanly on EVERY v1.4.313+ grouped Settings page title (even without data-settings-active-section)
  const groupedNonAppearanceLabels = [
    'Chat & voice',
    'Browser & computer use',
    'Skills & MCP',
    'Remote hosts',
    'Sharing',
    'Workspaces & input',
    'Git & review',
    'Keyboard shortcuts',
    'Privacy & security',
    'Usage & accounts',
    '聊天与语音',
    '浏览器与电脑操控',
    '技能与 MCP',
    '远程主机',
    '共享',
    '工作区与输入',
    'Git 与代码审查',
    '键盘快捷键',
    '隐私与安全',
    '用量与账户',
    '智能体',
    '机器人',
    '聊天與語音',
    '工作區與輸入',
    '隱私權與安全性',
  ];
  for (const label of groupedNonAppearanceLabels) {
    const doc = makeSettingsDoc({ activeNavText: label, activeSectionId: null, sectionHeadingText: 'Appearance' });
    assert.equal(settingsUiMod.findAppearanceMountPoint(doc), null, `must unmount on grouped page "${label}"`);
  }

  // Locale-independent [data-settings-active-section] unmounts even for unrecognized/translated nav titles
  const customLocaleDoc = makeSettingsDoc({
    activeNavText: 'Paramètres personnalisés',
    activeSectionId: 'privacy',
    sectionHeadingText: 'Appearance',
    explicitAppearanceSection: false,
  });
  assert.equal(
    settingsUiMod.findAppearanceMountPoint(customLocaleDoc),
    null,
    'data-settings-active-section !== appearance must suppress mount when no explicit appearance section is visible'
  );

  // Settings search case: explicit visible [data-settings-section="appearance"] still mounts
  const searchDoc = makeSettingsDoc({
    activeNavText: 'Paramètres personnalisés',
    activeSectionId: 'general',
    sectionHeadingText: 'Appearance',
    explicitAppearanceSection: true,
  });
  assert.ok(
    settingsUiMod.findAppearanceMountPoint(searchDoc),
    'explicit visible [data-settings-section="appearance"] must still mount during Settings search'
  );

  const settingsUiSrc = fs.readFileSync(SETTINGS_UI_PATH, 'utf8');
  assert.ok(
    settingsUiSrc.includes("'data-settings-active-section'"),
    'orca-settings-ui.js MutationObserver must observe data-settings-active-section'
  );
});

test('Gate 27.4: v1.4.311-v1.4.314 glass CSS adaptations, static redlines, bundle parity & documentation ceiling', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Static redlines remain unbroken
  assert.equal(/backdrop-filter/i.test(cssNoComments), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--[a-z0-9-]+-default\b/i.test(css), false, 'ZERO --*-default variable references allowed in orca-glass.css');

  // Required v1.4.311-v1.4.314 CSS rules in source and built bundle
  const requiredCssFragments = [
    '[data-native-chat-composer-tray-stack]:has([data-composer-tray-row])',
    '.native-chat-composer-card:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '[data-native-chat-composer-tray-frame]',
    '[data-native-chat-joined-card]',
    '.pane-manager-root .terminal.xterm',
    '.pane-manager-root .xterm-viewport',
    '[data-workspace-shell-content][data-shell-card-page]::before',
    '[data-workspace-shell-content]:is([data-shell-card-page], [data-shell-card-settings])',
  ];
  for (const frag of requiredCssFragments) {
    assert.ok(css.includes(frag), `orca-glass.css must include v1.4.314 rule fragment: ${frag}`);
  }

  const bundle = bundleMod.buildCompanionBundle(
    { enabled: true, theme: 'obsidian-dark', bgStyle: 'lotus-pond' },
    { rootDir: ROOT, noCache: true }
  );
  for (const frag of requiredCssFragments) {
    assert.ok(bundle.source.includes(frag), `built bundle must embed v1.4.314 CSS fragment: ${frag}`);
  }
  assert.ok(bundle.source.includes('parseDshModelTuple'), 'built bundle must embed v1.4.311 DSH tuple parser');
  assert.ok(bundle.source.includes('data-settings-active-section'), 'built bundle must embed v1.4.313 Settings active-section tracker');

  // Documentation & headers declare up to v1.4.324 (no stale v1.4.310 ceiling in READMEs)
  for (const readme of ['README.md', 'README.zh-CN.md']) {
    const text = fs.readFileSync(path.join(ROOT, readme), 'utf8');
    assert.ok(text.includes('v1.4.287') && text.includes('v1.4.324'), `${readme} must declare v1.4.287-v1.4.324`);
    assert.equal(/v1\.4\.310/.test(text), false, `${readme} must not keep a stale v1.4.310 ceiling`);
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

test('Gate 27.5: 5/5 frozen core files remain byte-identical (SHA-256) & Lotus Pond long-uptime fixes stay intact', () => {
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
