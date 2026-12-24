// Gate 29: Orca Desktop v1.4.318-v1.4.322 Compatibility Regression Suite
// Covers the upstream v1.4.317..v1.4.322 delta that can reach the companion:
// - v1.4.318 user-bubble embedded table & code block CSS isolation on [data-native-chat-user-bubble]
//   .native-chat-markdown (attribute already present in v1.4.317; host CSS rule added in v1.4.318)
//   and dock fade GPU scroll-layer promotion ([data-bot-item-scroll])
// - v1.4.320-v1.4.322 tinted-frame shell (.app-layout[data-frame-tinted], [data-shell-card-slot])
//   keeping [data-right-sidebar-open] and narrow .settings-view-shell:has(> [data-settings-card])
//   transparent, clearing [data-window-material]/[data-theme-background] workspace spread box-shadow
//   and syncing ::after hairlines, plus clearing [data-flush-edges] split-pane 1px top border
// - v1.4.320 customizable sidebar sections ([data-sidebar-section-sized] added in v1.4.320 alongside
//   existing v1.4.317 [data-sidebar-content-viewport]) and v1.4.322 cross-window drag drop-target
//   overlay ([data-window-drop-highlight])
// - v1.4.322 Muse Code (muse / muse-code / museCode / muse-1.5), v1.4.320 AgentStatusEntry.commandOnly
//   (/compact) bridge classification (note: hasEarlierTurns was added in v1.4.322), and closing a
//   pre-existing companion regex gap for bare Claude Fable labels (fable / Fable 5.2, already present
//   in the v1.4.317 host catalog)
// - v1.4.322 roaming desktop pet window (pet-window.html) strict CDP target rejection while
//   preserving in-window PetOverlay selector anchor
// - Backward compatibility: realistic v1.4.304, v1.4.310, v1.4.314 and v1.4.317 shells stay OK
//   (brokenCritical 0), static redlines stay unbroken, Lotus Pond long-uptime fixes (2bf4de5 &
//   b460bd9) stay strictly intact, and 5/5 frozen core SHA-256 hashes remain byte-identical.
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
const insigniaMod = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));
const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));

const GLASS_CSS_PATH = path.join(ROOT, 'src', 'runtime', 'orca-glass.css');
const LOTUS_BG_PATH = path.join(ROOT, 'src', 'runtime', 'orca-lotus-pond-bg.js');

const FROZEN_CORE = [
  ['vendor/ripple-core.js', '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2'],
  ['src/runtime/ripple-worker.js', '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39'],
  ['vendor/dual-mascot-rig.js', 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C'],
  ['vendor/pi-hummingbird-rig.js', 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8'],
  ['vendor/faithful-32px-originals.js', 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB'],
];

const V1322_CONTRACTS = [
  ['frameTintedShell', '1.4.320'],
  ['sidebarSectionsViewport', '1.4.320'],
  ['windowDropHighlight', '1.4.322'],
  ['userBubbleCodeSurface', '1.4.318'],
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

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

test('Gate 29.1: v1.4.318-v1.4.322 optional selector contracts resolve via primary on v1.4.322 and never degrade v1.4.304/v1.4.310/v1.4.314/v1.4.317 shells', () => {
  const contracts = selectorsMod.ORCA_SELECTOR_CONTRACTS;
  for (const [id, since] of V1322_CONTRACTS) {
    const c = contracts.find((x) => x.id === id);
    assert.ok(c, `selector registry must define v1.4.322 contract ${id}`);
    assert.equal(c.tier, 'optional', `${id} must stay optional so older hosts never degrade`);
    assert.equal(c.sinceOrcaVersion, since, `${id} must record sinceOrcaVersion ${since}`);
    assert.ok(c.primary?.selector && c.fallback?.selector && c.structural?.selector, `${id} must keep 3 resilient tiers`);
  }

  const probe322 = runHtmlStringProbe(HTML_322_SHELL, { strictAll: true });
  assert.equal(probe322.overallStatus, selectorsMod.PROBE_STATUSES.OK, 'v1.4.322 shell must probe OK');
  assert.equal(probe322.counts.brokenCritical, 0);
  for (const [id] of V1322_CONTRACTS) {
    const row = probe322.results.find((r) => r.id === id);
    assert.equal(row?.status, 'OK', `${id} must match on v1.4.322 shell`);
    assert.equal(row?.matchedLayer, 'primary', `${id} must resolve via primary selector on v1.4.322 shell`);
  }

  // Attributes genuinely introduced after v1.4.317 (frameTintedShell in v1.4.320, windowDropHighlight in v1.4.322)
  // vs optional contracts whose host DOM attributes already existed in v1.4.317 (sidebarSectionsViewport via
  // [data-sidebar-content-viewport], userBubbleCodeSurface via [data-native-chat-user-bubble] .native-chat-markdown).
  const PRESENT_IN_317 = new Set(['sidebarSectionsViewport', 'userBubbleCodeSurface']);

  for (const [label, html] of [
    ['v1.4.317', HTML_317_SHELL],
    ['v1.4.314', HTML_314_SHELL],
    ['v1.4.310', HTML_310_SHELL],
    ['v1.4.304', HTML_304_SHELL],
  ]) {
    const probe = runHtmlStringProbe(html, { strictAll: true });
    assert.equal(probe.overallStatus, selectorsMod.PROBE_STATUSES.OK, `${label} shell must stay OK with v1.4.322 contracts`);
    assert.equal(probe.counts.brokenCritical, 0);
    for (const [id] of V1322_CONTRACTS) {
      const row = probe.results.find((r) => r.id === id);
      assert.ok(row, `${id} must be evaluated on ${label} shell`);
      assert.notEqual(row.status, 'BROKEN_CRITICAL', `${id} must never be BROKEN_CRITICAL on ${label}`);
      if (label === 'v1.4.317' && PRESENT_IN_317.has(id)) {
        assert.equal(row.status, 'OK', `${id} must match cleanly on realistic v1.4.317 shell`);
        assert.equal(row.matchedLayer, 'primary', `${id} primary selector exists in realistic v1.4.317 DOM`);
      } else {
        assert.notEqual(row.matchedLayer, 'primary', `${id} must not falsely hit primary on ${label}`);
      }
    }
  }
});

test('Gate 29.2: v1.4.318-v1.4.322 Muse Code mapping, v1.4.320 commandOnly (/compact) classification & pre-existing Claude Fable bare-label gap fix', () => {
  // Muse Code model IDs & agent hints resolve to Llama / Meta family cleanly
  const museModel = insigniaMod.resolveModelFamily('muse-1.5');
  assert.equal(museModel.id, 'llama', 'muse-1.5 model ID must resolve to llama (Llama / Meta)');
  assert.equal(museModel.matchedBy, 'model');

  const museScoped = insigniaMod.resolveModelFamily('dev.muse/muse-code-preview');
  assert.equal(museScoped.id, 'llama', 'dev.muse/muse-code-preview must resolve to llama');

  const museAgentHyphen = insigniaMod.resolveModelFamily('', 'muse-code');
  assert.equal(museAgentHyphen.id, 'llama');
  assert.equal(museAgentHyphen.matchedBy, 'agentHint');

  const museAgentCamel = insigniaMod.resolveModelFamily('', 'museCode');
  assert.equal(museAgentCamel.id, 'llama');
  assert.equal(museAgentCamel.matchedBy, 'agentHint');

  // Claude Opus 5.6 [1m] & pre-existing companion regex gap for bare Fable labels (already in v1.4.317 catalog)
  const opus56 = insigniaMod.resolveModelFamily('claude-opus-5-6[1m]', 'claude');
  assert.equal(opus56.id, 'claude');
  assert.equal(opus56.shortModelDisplay, 'claude-opus-5-6');
  assert.equal(bridgeMod.sanitizeResolvedModelLabel('claude-opus-5-6[1m]'), 'claude-opus-5-6');

  const fableBare = insigniaMod.resolveModelFamily('Fable 5.2');
  assert.equal(fableBare.id, 'claude', 'Fable 5.2 without claude prefix must resolve to claude family');
  assert.equal(fableBare.matchedBy, 'model');
  const fable1m = insigniaMod.resolveModelFamily('claude-fable-5-2[1m]');
  assert.equal(fable1m.id, 'claude');
  assert.equal(fable1m.shortModelDisplay, 'claude-fable-5-2');

  // v1.4.320 AgentStatusEntry.commandOnly (e.g. /compact without toolName) maps to compacting
  const compactPhase = bridgeMod.classifyWorkPhase({ state: 'working', commandOnly: true });
  assert.equal(compactPhase.phase, 'working');
  assert.equal(compactPhase.subPhase, 'compacting');
  assert.equal(compactPhase.commandOnly, true);

  // Normal working turn without commandOnly remains unchanged (no commandOnly key leaked)
  const normalPhase = bridgeMod.classifyWorkPhase({ state: 'working' });
  assert.equal(normalPhase.phase, 'working');
  assert.equal(normalPhase.subPhase, 'thinking');
  assert.equal('commandOnly' in normalPhase, false);

  const compactOp = bridgeMod.extractLiveActivityDetail({ state: 'working', commandOnly: true }, null, null);
  assert.equal(compactOp.actionKind, 'compacting');
  assert.equal(compactOp.slashCommand, '/compact');
});

test('Gate 29.3: v1.4.322 roaming desktop pet window (pet-window.html) is strictly rejected by CDP target filter while PetOverlay contract stays intact', () => {
  assert.equal(
    cdpMod.isEligibleOrcaTarget({
      type: 'page',
      url: 'file:///C:/Users/Test/AppData/Local/Programs/orca/resources/app.asar.unpacked/out/renderer/pet-window.html',
      webSocketDebuggerUrl: 'ws://127.0.0.1:51234/devtools/page/PET1',
    }),
    false,
    'standalone roaming pet-window.html must NEVER be injected by the companion'
  );
  assert.equal(
    cdpMod.isEligibleOrcaTarget({
      type: 'page',
      url: 'file:///C:/Users/Test/AppData/Local/Programs/orca/resources/app.asar.unpacked/out/renderer/index.html',
      webSocketDebuggerUrl: 'ws://127.0.0.1:51234/devtools/page/MAIN1',
    }),
    true,
    'main renderer index.html must remain eligible'
  );

  const probe322 = runHtmlStringProbe(HTML_322_SHELL, { strictAll: true });
  const petRow = probe322.results.find((r) => r.id === 'petOverlay');
  assert.equal(petRow?.status, 'OK', 'in-window PetOverlay contract must remain intact on v1.4.322');
  assert.equal(petRow?.matchedLayer, 'primary');
});

test('Gate 29.4: v1.4.318-v1.4.322 glass CSS adaptations, static redlines, bundle parity & exact v1.4.322 documentation ceiling', () => {
  const css = fs.readFileSync(GLASS_CSS_PATH, 'utf8');
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Static redlines remain unbroken
  assert.equal(/backdrop-filter/i.test(cssNoComments), false, 'ZERO backdrop-filter allowed in orca-glass.css');
  assert.equal(/--orca-security-/i.test(css), false, 'ZERO --orca-security-* reference allowed in orca-glass.css');
  assert.equal(/--[a-z0-9-]+-default\b/i.test(css), false, 'ZERO --*-default variable references allowed in orca-glass.css');

  // Required v1.4.318-v1.4.322 CSS rules in source and built bundle
  const requiredCssFragments = [
    '[data-bot-item-scroll]',
    '[data-flush-edges]',
    '[data-workspace-shell-content]:not([data-shell-card-settings])::after',
    '.app-layout[data-frame-tinted] .settings-view-shell:has(> [data-settings-card])',
    '.app-layout[data-frame-tinted] [data-right-sidebar-open]',
    '[data-native-chat-user-bubble] .native-chat-markdown',
    '.dark\\:text-status-warning',
  ];
  for (const frag of requiredCssFragments) {
    assert.ok(css.includes(frag), `orca-glass.css must include v1.4.322 rule fragment: ${frag}`);
  }

  const bundle = bundleMod.buildCompanionBundle(
    { enabled: true, theme: 'obsidian-dark', bgStyle: 'lotus-pond' },
    { rootDir: ROOT, noCache: true }
  );
  for (const frag of requiredCssFragments) {
    const serializedFrag = JSON.stringify(frag).slice(1, -1).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
    assert.ok(
      bundle.source.includes(frag) || bundle.source.includes(serializedFrag),
      `built bundle must embed v1.4.322 CSS fragment: ${frag}`
    );
  }
  assert.ok(bundle.source.includes('commandOnly'), 'built bundle must embed v1.4.322 commandOnly handling');
  assert.ok(bundle.source.includes('musecode'), 'built bundle must embed v1.4.322 Muse Code insignia hint');

  // Documentation & headers declare exact v1.4.287-v1.4.322 ceiling (no stale v1.4.317 ceiling in READMEs)
  for (const readme of ['README.md', 'README.zh-CN.md']) {
    const text = fs.readFileSync(path.join(ROOT, readme), 'utf8');
    assert.ok(text.includes('v1.4.287') && text.includes('v1.4.322'), `${readme} must declare v1.4.287-v1.4.322`);
    assert.equal(/v1\.4\.317/.test(text), false, `${readme} must not keep a stale v1.4.317 ceiling`);
  }
  for (const rel of [
    'src/compat/orca-selectors.cjs',
    'src/runtime/orca-glass.css',
    'src/runtime/orca-bg-host.js',
    'src/runtime/orca-orca-bridge.js',
  ]) {
    const firstLine = fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n')[0];
    assert.ok(firstLine.includes('v1.4.287-v1.4.322'), `${rel} header must declare v1.4.287-v1.4.322`);
  }
});

test('Gate 29.5: 5/5 frozen core files remain byte-identical (SHA-256) & Lotus Pond long-uptime fixes (2bf4de5/b460bd9) stay strictly intact', () => {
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
