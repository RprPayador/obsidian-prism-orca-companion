// Gate 30: Orca Desktop v1.4.323-v1.4.324 Compatibility Regression Suite
// Covers the upstream v1.4.322..v1.4.324 delta that can reach the companion:
// - v1.4.323 (#81647) collapsible Pinned Bots section header ([data-bot-pins-header]) and
//   (#81754) sent desktop user-bubble bot mention chip ([data-native-chat-user-bubble] [data-orca-mention="bot"])
//   with cross-host polarity sync for --chat-mention-foreground / --chat-mention-surface
// - v1.4.324 (#82998) compact question answer surface mix tokens (--question-answer-surface-mix /
//   --question-answer-placeholder-mix) synchronized across all 4 themes and restored on .plugin-security-chrome
// - v1.4.324 (#83714) full-pane read-only Claude subagent sheet ([data-native-chat-subagent-sheet],
//   switched from bg-chat-sheet to bg-chat-canvas inside [data-native-chat-root]) excluded from
//   transparent .bg-chat-canvas stripping and backed solidly with --op-modal-solid over inert parent chat
// - v1.4.324 (#83401) agent-controlled browser tab violet inner glow ([data-tab-strip-slot][data-agent-driving])
//   preserved on active & unfocused-split pill tabs via --ai-action-accent
// - v1.4.324 Settings reorganization (Appearance moved to top group; Usage & accounts split into
//   Stats & Usage + dedicated pinned SettingsSidebarAccountRow with signed-in displayName/email textContent
//   and leading aria-label "Orca Account, ...") cleanly unmounting Appearance card
// - Inherited v1.4.322 adaptations (eddf603) + v1.4.324 AgentStatusEntry.permissionSettled / Pi state markers /
//   pet-window.html CDP isolation, backward compatibility across v1.4.304-v1.4.322 shells, static redlines,
//   Lotus Pond long-uptime fixes (2bf4de5 & b460bd9), and 5/5 frozen core LF SHA-256 hashes.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { runHtmlStringProbe } from '../../scripts/probe-orca-compat.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const cdpMod = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));
const selectorsMod = require(path.join(ROOT, 'src', 'compat', 'orca-selectors.cjs'));
const bundleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-companion-bundle.cjs'));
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

const V1324_CONTRACTS = [
  ['botPinsHeader', '1.4.323'],
  ['botMentionChip', '1.4.323'],
  ['subagentSheet', '1.4.324'],
  ['agentDrivingTab', '1.4.324'],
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

const HTML_317_SHELL = `<!doctype html><html class="native-shell dark"><body data-terminal-pane-scheme="dark">
  <div id="root">
    <div class="app-layout" data-landing="" data-main-settings="">
      <div class="app-shell-frame" data-shell-card="" data-workspace-window="">
        <div data-app-left-column="" data-sidebar-tinted="">
          <aside data-worktree-sidebar-container="" class="bg-worktree-sidebar">
            <div data-sidebar-content-viewport="">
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
            </div>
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
            <div data-native-chat-user-bubble="" class="bg-chat-user-surface">
              <div class="native-chat-markdown"><p>Existing v1.4.317 user bubble</p></div>
            </div>
            <div data-native-chat-dock="true"><div data-native-chat-prompt-editor="true"></div></div>
          </div>
          <div class="settings-view-shell"><div class="settings-content-scroll" data-settings-active-section="appearance"></div></div>
          <div class="bg-quiet-banner-surface"></div>
          <div class="bg-panel-surface" role="menu"></div>
        </main>
        <div data-right-sidebar-panel-column=""><div data-right-sidebar-panel-card="" class="bg-sidebar"></div></div>
      </div>
      <div data-orca-status-bar=""><div data-usage-area=""><div data-usage-machine-picker=""></div><div data-usage-options-menu=""></div></div></div>
    </div>
    <div data-scoped-window-sidebar=""><div data-tab-window-fallback="sidebar"></div></div>
  </div>
  <div data-slot="command-dialog-content" data-command-dialog-surface="palette" role="dialog"></div>
  <div data-radix-popper-content-wrapper=""><div data-agent-launch-card=""><div role="listbox"></div></div></div>
  <div data-settings-navigation-sheet=""></div>
</body></html>`;

const HTML_322_SHELL = `<!doctype html><html class="native-shell dark"><body data-terminal-pane-scheme="dark">
  <div id="root">
    <div class="app-layout" data-landing="" data-main-settings="" data-frame-tinted="">
      <div class="app-shell-frame" data-shell-card="" data-workspace-window="">
        <div data-app-left-column="" data-sidebar-tinted="">
          <aside data-worktree-sidebar-container="" class="bg-worktree-sidebar">
            <div data-sidebar-content-viewport="">
              <div data-sidebar-projects-list="">
                <div data-worktree-window-marker=""></div><div data-project-window-marker=""></div><div data-window-number="2"></div>
              </div>
              <div data-sidebar-bots-split="" data-sidebar-section-sized="">
                <div data-bot-sidebar-list="">
                  <div data-bot-folder="folder-1"><div data-bot-folder-header="">Work</div></div>
                  <div data-bot-no-folder="" class="sticky bottom-0 z-10 bg-worktree-sidebar">No folder</div>
                </div>
              </div>
              <div data-sidebar-threads-split="">
                <div class="worktree-sidebar-scrollbar">
                  <button type="button" data-thread-target="" data-current="true"></button>
                  <div class="sticky top-0 bottom-0 z-10 bg-worktree-sidebar"></div>
                </div>
              </div>
            </div>
          </aside>
        </div>
        <div data-shell-card-slot="">
          <main data-workspace-shell-content="" data-shell-card-below-header="" data-shell-card-page="" data-shell-card-right-connected="">
            <div data-shell-top-strip="" data-window-controls-inset="">
              <div data-tab-group-strip-id="grp-1">
                <div data-tab-strip-slot=""><div data-testid="sortable-tab" data-active="true"></div></div>
                <div data-tab-window-chip="w1"></div>
                <div data-window-marker-badge="w1"></div>
                <div data-window-marker-avatar="w1"></div>
              </div>
            </div>
            <div data-native-chat-root="true" data-native-chat-scheme="dark">
              <div data-native-chat-dock-transcript="">
                <div data-native-chat-scroll="">
                  <div class="native-chat-transcript-inset">
                    <div data-native-chat-user-bubble="" class="bg-chat-user-surface">
                      <div class="native-chat-markdown"><table><thead><tr><th>Col</th></tr></thead></table><pre><code>x</code></pre></div>
                    </div>
                  </div>
                </div>
              </div>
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
              <div data-settings-card=""></div>
              <div class="settings-content-scroll" data-settings-active-section="appearance"></div>
            </div>
            <div class="bg-quiet-banner-surface"></div>
            <div class="bg-panel-surface" role="menu"></div>
          </main>
        </div>
        <div data-right-sidebar-open="">
          <div data-right-sidebar-panel-column=""><div data-right-sidebar-panel-card="" class="bg-sidebar"><div data-bot-item-scroll="comment-box"></div></div></div>
        </div>
      </div>
      <div data-orca-status-bar="">
        <div data-usage-area=""><div data-usage-machine-picker=""></div><div data-usage-options-menu=""></div></div>
      </div>
    </div>
    <div data-scoped-window-sidebar=""><div data-tab-window-fallback="sidebar"></div></div>
  </div>
  <div aria-hidden="true" class="pointer-events-none fixed z-40"></div>
  <div data-window-drop-highlight="allowed"></div>
  <div data-slot="command-dialog-content" data-command-dialog-surface="palette" role="dialog"></div>
  <div data-radix-popper-content-wrapper=""><div data-agent-launch-card=""><div role="listbox"></div></div></div>
  <div data-settings-navigation-sheet=""></div>
</body></html>`;

const HTML_324_SHELL = `<!doctype html><html class="native-shell dark"><body data-terminal-pane-scheme="dark">
  <div id="root">
    <div class="app-layout" data-landing="" data-main-settings="" data-frame-tinted="">
      <div class="app-shell-frame" data-shell-card="" data-workspace-window="">
        <div data-app-left-column="" data-sidebar-tinted="">
          <aside data-worktree-sidebar-container="" class="bg-worktree-sidebar">
            <div data-sidebar-content-viewport="">
              <div data-sidebar-projects-list="">
                <div data-worktree-window-marker=""></div><div data-project-window-marker=""></div><div data-window-number="2"></div>
              </div>
              <div data-sidebar-bots-split="" data-sidebar-section-sized="">
                <div data-bot-sidebar-list="">
                  <div data-bot-pins-header="">Pinned</div>
                  <div data-bot-row="bot-1" data-bot-filed-in="folder-1"></div>
                  <div data-bot-folder="folder-1"><div data-bot-folder-header="">Work</div></div>
                  <div data-bot-no-folder="" class="sticky bottom-0 z-10 bg-worktree-sidebar">No folder</div>
                </div>
              </div>
              <div data-sidebar-threads-split="">
                <div class="worktree-sidebar-scrollbar">
                  <button type="button" data-thread-target="" data-current="true"></button>
                  <div class="sticky top-0 bottom-0 z-10 bg-worktree-sidebar"></div>
                </div>
              </div>
            </div>
          </aside>
        </div>
        <div data-shell-card-slot="">
          <main data-workspace-shell-content="" data-shell-card-below-header="" data-shell-card-page="" data-shell-card-right-connected="">
            <div data-shell-top-strip="" data-window-controls-inset="">
              <div data-tab-group-strip-id="grp-1">
                <div data-tab-strip-slot="browser-1" data-active-tab-dock="" data-agent-driving=""><div data-tab-id="browser-1" data-active="true" data-closes-on-middle-click="true" data-pinned="false"></div></div>
                <div data-tab-strip-slot="term-1"><div data-testid="sortable-tab" data-tab-id="term-1" data-active="false"></div></div>
                <div data-tab-window-chip="w1"></div>
                <div data-window-marker-badge="w1"></div>
                <div data-window-marker-avatar="w1"></div>
              </div>
            </div>
            <div data-native-chat-root="true" data-native-chat-scheme="dark">
              <div data-native-chat-dock-transcript="">
                <div data-native-chat-scroll="">
                  <div class="native-chat-transcript-inset">
                    <div data-native-chat-message-author="user">
                      <div data-native-chat-user-bubble="" class="bg-chat-user-surface">
                        <div class="native-chat-markdown">
                          <p><span data-orca-mention="bot">@Scout</span> check table</p>
                          <table><thead><tr><th>Col</th></tr></thead></table>
                          <pre><code>x</code></pre>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div data-native-chat-subagent-sheet="" role="dialog" aria-modal="true" class="bg-chat-canvas">
                <div class="native-chat-markdown native-chat-subagent-prompt"><h2>Subagent</h2></div>
              </div>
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
              <div data-settings-card=""></div>
              <div class="settings-content-scroll" data-settings-active-section="appearance"></div>
            </div>
            <div class="bg-quiet-banner-surface"></div>
            <div class="bg-panel-surface" role="menu"></div>
          </main>
        </div>
        <div data-right-sidebar-open="">
          <div data-right-sidebar-panel-column=""><div data-right-sidebar-panel-card="" class="bg-sidebar"><div data-bot-item-scroll="comment-box"></div></div></div>
        </div>
      </div>
      <div data-orca-status-bar="">
        <div data-usage-area=""><div data-usage-machine-picker=""></div><div data-usage-options-menu=""></div></div>
      </div>
    </div>
    <div data-scoped-window-sidebar=""><div data-tab-window-fallback="sidebar"></div></div>
  </div>
  <div aria-hidden="true" class="pointer-events-none fixed z-40"></div>
  <div data-window-drop-highlight="allowed"></div>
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

function makeSettingsDoc({ activeNavText = '', activeNavAriaLabel = null, sectionHeadingText = 'Appearance' } = {}) {
  const heading = makeStubEl({ textContent: sectionHeadingText });
  const headerBlock = makeStubEl({ children: [heading] });
  const firstGroup = makeStubEl({ textContent: 'Native group' });
  const section = makeStubEl({
    children: [headerBlock, firstGroup],
    headings: [heading],
    hasGroupHeading: true,
  });
  const attrs = { 'aria-current': 'page', 'data-current': 'true' };
  if (activeNavAriaLabel !== null) attrs['aria-label'] = activeNavAriaLabel;
  const navBtn = activeNavText || activeNavAriaLabel ? makeStubEl({ textContent: activeNavText, attrs }) : null;

  return {
    body: {},
    documentElement: {},
    querySelector(sel) {
      if (sel.trim() === '[data-settings-active-section]') return null;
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
  };
}

test('Gate 30.1: v1.4.323-v1.4.324 optional selector contracts resolve via primary on v1.4.324 and never degrade v1.4.304/v1.4.317/v1.4.322 shells', () => {
  const contracts = selectorsMod.ORCA_SELECTOR_CONTRACTS;
  for (const [id, since] of V1324_CONTRACTS) {
    const c = contracts.find((x) => x.id === id);
    assert.ok(c, `selector registry must define v1.4.324 contract ${id}`);
    assert.equal(c.tier, 'optional', `${id} must stay optional so older hosts never degrade`);
    assert.equal(c.sinceOrcaVersion, since, `${id} must record sinceOrcaVersion ${since}`);
    assert.ok(c.primary?.selector && c.fallback?.selector && c.structural?.selector, `${id} must keep 3 resilient tiers`);
  }

  const probe324 = runHtmlStringProbe(HTML_324_SHELL, { strictAll: true });
  assert.equal(probe324.overallStatus, selectorsMod.PROBE_STATUSES.OK, 'v1.4.324 shell must probe OK');
  assert.equal(probe324.counts.brokenCritical, 0);
  for (const [id] of V1324_CONTRACTS) {
    const row = probe324.results.find((r) => r.id === id);
    assert.equal(row?.status, 'OK', `${id} must match on v1.4.324 shell`);
    assert.equal(row?.matchedLayer, 'primary', `${id} must resolve via primary selector on v1.4.324 shell`);
  }

  // Verify real BrowserTab.tsx DOM contract: [data-agent-driving] wraps div[data-tab-id][data-active="true"]
  // (NOT [data-testid="sortable-tab"], which only exists on SortableTab.tsx).
  const browserTabProbe = runHtmlStringProbe(HTML_324_SHELL, {
    strictAll: true,
    contracts: [
      {
        id: 'realBrowserTabActive',
        tier: 'optional',
        scope: 'shell',
        sinceOrcaVersion: '1.4.324',
        affectedModules: ['orca-glass.css'],
        primary: { selector: '[data-tab-group-strip-id]:not(.bg-tab-bar) [data-agent-driving] [data-tab-id][data-active="true"]', description: 'Real BrowserTab.tsx active agent-driving tabRoot' },
        fallback: { selector: '[data-agent-driving]', description: 'Fallback' },
        structural: { selector: '[data-tab-group-strip-id]', description: 'Structural', fragile: true },
      },
      {
        id: 'deadSortableTabContract',
        tier: 'optional',
        scope: 'shell',
        sinceOrcaVersion: '1.4.324',
        affectedModules: ['orca-glass.css'],
        primary: { selector: '[data-tab-group-strip-id]:not(.bg-tab-bar) [data-agent-driving] [data-testid="sortable-tab"][data-active="true"]', description: 'Invalid SortableTab testid inside BrowserTab agent-driving slot' },
        fallback: { selector: '[data-agent-driving]', description: 'Fallback' },
        structural: { selector: '[data-tab-group-strip-id]', description: 'Structural', fragile: true },
      },
    ],
  });
  assert.equal(
    browserTabProbe.results.find((r) => r.id === 'realBrowserTabActive')?.matchedLayer,
    'primary',
    'Real BrowserTab.tsx selector [data-agent-driving] [data-tab-id][data-active="true"] must match HTML_324_SHELL'
  );
  assert.notEqual(
    browserTabProbe.results.find((r) => r.id === 'deadSortableTabContract')?.matchedLayer,
    'primary',
    'HTML_324_SHELL BrowserTab must NOT carry fabricated data-testid="sortable-tab" inside [data-agent-driving]'
  );

  for (const [label, html] of [
    ['v1.4.322', HTML_322_SHELL],
    ['v1.4.317', HTML_317_SHELL],
    ['v1.4.304', HTML_304_SHELL],
  ]) {
    const probe = runHtmlStringProbe(html, { strictAll: true });
    assert.equal(probe.overallStatus, selectorsMod.PROBE_STATUSES.OK, `${label} shell must stay OK with v1.4.324 contracts`);
    assert.equal(probe.counts.brokenCritical, 0);
    for (const [id] of V1324_CONTRACTS) {
      const row = probe.results.find((r) => r.id === id);
      assert.ok(row, `${id} must be evaluated on ${label} shell`);
      assert.notEqual(row.status, 'BROKEN_CRITICAL', `${id} must never be BROKEN_CRITICAL on ${label}`);
      assert.notEqual(row.matchedLayer, 'primary', `${id} must not falsely hit primary on ${label}`);
    }
  }
});

test('Gate 30.2: v1.4.324 SettingsSidebarAccountRow (signed-in displayName/email textContent + aria-label) & split Stats & Usage unmount Appearance card cleanly', () => {
  // Signed-in pinned Orca Account row shows user initials + displayName + email as textContent while
  // carrying page.title as the leading aria-label segment ("Orca Account, Alice, alice@example.com").
  for (const [label, textContent, ariaLabel] of [
    ['en signed-in Orca Account', 'AAAlicealice@example.com', 'Orca Account, Alice, alice@example.com'],
    ['zh-Hans signed-in Orca Account', 'AAAlicealice@example.com', 'Orca 账户, Alice, alice@example.com'],
    ['zh-Hant signed-in Orca Account', 'AAAlicealice@example.com', 'Orca 帳戶, Alice, alice@example.com'],
    ['zh-Hant Stats & Usage', '統計與用量', null],
    ['en Stats & Usage', 'Stats & Usage', null],
    ['zh-Hans Stats & Usage', '统计和使用情况', null],
  ]) {
    const doc = makeSettingsDoc({ activeNavText: textContent, activeNavAriaLabel: ariaLabel });
    assert.equal(
      settingsUiMod.findAppearanceMountPoint(doc),
      null,
      `must unmount Appearance card on v1.4.324 Settings nav "${label}"`
    );
  }

  // Top-group Appearance nav still mounts across en / zh-Hans / zh-Hant
  for (const navText of ['Appearance', '外观', '外觀']) {
    const doc = makeSettingsDoc({ activeNavText: navText, sectionHeadingText: navText });
    const pt = settingsUiMod.findAppearanceMountPoint(doc);
    assert.ok(pt && pt.parent === doc._section, `Appearance (${navText}) must still mount cleanly`);
  }

  const settingsUiSrc = fs.readFileSync(SETTINGS_UI_PATH, 'utf8');
  assert.ok(settingsUiSrc.includes('統計與用量'), 'orca-settings-ui.js must include zh-Hant Stats & Usage label');
  assert.ok(settingsUiSrc.includes('Orca\\s*帳戶'), 'orca-settings-ui.js must include zh-Hant Orca Account label');
  assert.ok(settingsUiSrc.includes("getAttribute?.('aria-label')"), 'orca-settings-ui.js must inspect aria-label for signed-in SettingsSidebarAccountRow');
});

test('Gate 30.3: v1.4.323-v1.4.324 glass CSS adaptations, security-chrome token restoration, static redlines, bundle parity & exact v1.4.324 ceiling', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Static redlines remain unbroken
  assert.equal(/backdrop-filter/i.test(cssNoComments), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--[a-z0-9-]+-default\b/i.test(css), false, 'ZERO --*-default variable references allowed in orca-glass.css');

  // Required v1.4.323-v1.4.324 CSS rules in source and built bundle
  const requiredCssFragments = [
    ':not([data-native-chat-subagent-sheet])',
    '[data-native-chat-root] [data-native-chat-subagent-sheet]:not(.plugin-security-chrome):not(.plugin-security-chrome *)',
    '[data-tab-group-strip-id]:not(.bg-tab-bar) [data-agent-driving] [data-tab-id][data-active="true"]',
    '[data-tab-group-strip-id]:not(.bg-tab-bar)[data-unfocused-split-group] [data-agent-driving] [data-tab-id][data-active="true"]',
    '[data-unfocused-split-group] [data-tab-group-strip-id]:not(.bg-tab-bar) [data-agent-driving] [data-tab-id][data-active="true"]',
    '--chat-mention-foreground:',
    '--chat-mention-surface:',
    '--question-answer-surface-mix:',
    '--question-answer-placeholder-mix:',
  ];
  for (const frag of requiredCssFragments) {
    assert.ok(css.includes(frag), `orca-glass.css must include v1.4.324 rule fragment: ${frag}`);
  }
  assert.equal(
    css.includes('[data-agent-driving] [data-testid="sortable-tab"]'),
    false,
    'orca-glass.css must NEVER gate #83401 BrowserTab [data-agent-driving] styling on data-testid="sortable-tab"'
  );

  // Exact 6 definitions per new scoped host token: 4 explicit themes + dark security-chrome + light security-chrome
  for (const tok of [
    '--chat-mention-foreground:',
    '--chat-mention-surface:',
    '--question-answer-surface-mix:',
    '--question-answer-placeholder-mix:',
  ]) {
    const count = (css.match(new RegExp(tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
    assert.equal(count, 6, `${tok} must be set across all 4 themes and restored on both dark/light .plugin-security-chrome (got ${count})`);
  }

  const bundle = bundleMod.buildCompanionBundle(
    { enabled: true, theme: 'obsidian-dark', bgStyle: 'lotus-pond' },
    { rootDir: ROOT, noCache: true }
  );
  for (const frag of requiredCssFragments) {
    const serializedFrag = JSON.stringify(frag).slice(1, -1).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
    assert.ok(
      bundle.source.includes(frag) || bundle.source.includes(serializedFrag),
      `built bundle must embed v1.4.324 CSS fragment: ${frag}`
    );
  }
  assert.ok(bundle.source.includes('統計與用量'), 'built bundle must embed v1.4.324 Settings zh-Hant Stats & Usage guard');

  // Documentation & headers declare exact v1.4.287-v1.4.324 ceiling (no stale v1.4.322 ceiling in READMEs)
  for (const readme of ['README.md', 'README.zh-CN.md']) {
    const text = fs.readFileSync(path.join(ROOT, readme), 'utf8');
    assert.ok(text.includes('v1.4.287') && text.includes('v1.4.324'), `${readme} must declare v1.4.287-v1.4.324`);
    assert.equal(/v1\.4\.322/.test(text), false, `${readme} must not keep a stale v1.4.322 ceiling`);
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

test('Gate 30.4: v1.4.324 AgentStatusEntry.permissionSettled, Pi/OMP approval title markers & pet-window.html CDP isolation stay intact', () => {
  // v1.4.324 AgentStatusEntry.permissionSettled on a working turn classifies cleanly as working
  const settledWorking = bridgeMod.classifyWorkPhase({ state: 'working', permissionSettled: true, toolName: 'edit_file' });
  assert.equal(settledWorking.phase, 'working');
  assert.equal(settledWorking.subPhase, 'writing');

  // Inherited v1.4.320/v1.4.322 commandOnly (/compact) classification stays intact
  const compactPhase = bridgeMod.classifyWorkPhase({ state: 'working', commandOnly: true, hasEarlierTurns: true });
  assert.equal(compactPhase.phase, 'working');
  assert.equal(compactPhase.subPhase, 'compacting');
  assert.equal(compactPhase.commandOnly, true);

  // v1.4.324 pi-state-title-marker.ts (`π !`, `Pi !`, `OMP !`) continues to trigger approval attention
  assert.equal(bridgeMod.hasApprovalWaitTerminalTitle('π ! waiting for confirmation'), true);
  assert.equal(bridgeMod.hasApprovalWaitTerminalTitle('wrapper | OMP ! review'), true);
  assert.equal(bridgeMod.hasApprovalWaitTerminalTitle('π > idle prompt'), false);

  // Roaming desktop pet window remains strictly rejected by CDP target filter
  assert.equal(
    cdpMod.isEligibleOrcaTarget({
      type: 'page',
      url: 'file:///C:/Users/Test/AppData/Local/Programs/orca/resources/app.asar.unpacked/out/renderer/pet-window.html',
      webSocketDebuggerUrl: 'ws://127.0.0.1:51234/devtools/page/PET324',
    }),
    false
  );
});

test('Gate 30.5: 5/5 frozen core files remain byte-identical (SHA-256) & Lotus Pond long-uptime fixes (2bf4de5/b460bd9) stay strictly intact', () => {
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
