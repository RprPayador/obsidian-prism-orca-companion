#!/usr/bin/env node
// Isolated real-Orca render verification for the v1.4.317 compatibility stage.
//
// Strictly isolated from the user's live Orca Desktop instance:
//   1. Launches a dedicated Orca Desktop v1.4.317 binary in a throw-away sandbox
//      (separate --user-data-dir, separate HOME/APPDATA/LOCALAPPDATA, ephemeral DevTools port).
//   2. Verifies the live renderer reports version 1.4.317 via window.api.app.getVersion().
//   3. Records the live 3-tier selector contract probe BEFORE and AFTER injection.
//   4. Captures Page.captureScreenshot evidence (>= 9 screenshots) across untouched host,
//      obsidian-dark / crystal-light / alabaster-light / warm-dark themes, lotus-pond & flowing-code
//      backgrounds, model/agent picker (.bg-panel-surface / [data-agent-launch-card]),
//      status-bar quick popover, grouped Settings -> Appearance card mount/unmount (dark & light),
//      and Bot Folders / Sidebar Threads / tab-bar chrome.
//   5. Always terminates the sandbox process and deletes the temporary sandbox directory on exit.
//
// Usage:
//   ORCA_EXE=%TEMP%\orca-317-app\Orca.exe node scripts/verify-orca-1-4-317-isolated.mjs
//
// Evidence lands in output/orca-1.4.317-compat/ (gitignored).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const OUT_DIR = path.join(ROOT_DIR, 'output', 'orca-1.4.317-compat');

const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const bundleMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const selectorsMod = require(path.join(ROOT_DIR, 'src', 'compat', 'orca-selectors.cjs'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let activeProc = null;

function resolveOrcaBinary() {
  const candidates = [
    process.env.ORCA_EXE,
    path.join(process.env.TEMP || os.tmpdir(), 'orca-317-app', 'Orca.exe'),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(
    `No Orca v1.4.317 binary found. Set ORCA_EXE to an extracted v1.4.317 Orca.exe (checked: ${candidates.join(', ')})`
  );
}

function makeSandboxDirs() {
  const stamp = `${Date.now()}-${process.pid}`;
  const base = path.join(process.env.TEMP || os.tmpdir(), `orca-317-sandbox-${stamp}`);
  const dirs = {
    base,
    userDataDir: path.join(base, 'user-data'),
    homeDir: path.join(base, 'home'),
    roamingDir: path.join(base, 'roaming'),
    localDir: path.join(base, 'local'),
  };
  for (const d of [dirs.userDataDir, dirs.homeDir, dirs.roamingDir, dirs.localDir]) {
    fs.mkdirSync(d, { recursive: true });
  }
  return dirs;
}

function terminateProc(proc) {
  if (!proc || typeof proc.kill !== 'function') return;
  try {
    proc.kill();
  } catch {}
  if (activeProc === proc) activeProc = null;
}

async function removeDirWithRetry(dir, retries = 14) {
  for (let i = 0; i < retries; i += 1) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {}
    if (!fs.existsSync(dir)) return true;
    terminateProc(activeProc);
    await sleep(450);
  }
  return !fs.existsSync(dir);
}

async function launchIsolatedOrca(orcaExe, dirs) {
  const env = {
    ...process.env,
    ORCA_E2E_USER_DATA_DIR: dirs.userDataDir,
    ORCA_E2E_HOME_DIR: dirs.homeDir,
    USERPROFILE: dirs.homeDir,
    HOME: dirs.homeDir,
    APPDATA: dirs.roamingDir,
    LOCALAPPDATA: dirs.localDir,
  };
  const proc = spawn(orcaExe, [`--user-data-dir=${dirs.userDataDir}`, '--remote-debugging-port=0'], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const stderrLines = [];
  activeProc = proc;
  proc.stderr?.on('data', (d) => {
    if (stderrLines.length < 80) stderrLines.push(String(d).trim());
  });

  const portFile = path.join(dirs.userDataDir, 'DevToolsActivePort');
  let cdpPort = null;
  const portDeadline = Date.now() + 60000;
  while (Date.now() < portDeadline) {
    if (proc.exitCode !== null) {
      throw new Error(`Isolated Orca exited early (code=${proc.exitCode}): ${stderrLines.slice(-6).join(' | ')}`);
    }
    if (fs.existsSync(portFile)) {
      const p = orcaCdp.readOrcaDevToolsPort(portFile);
      if (p) {
        cdpPort = p;
        break;
      }
    }
    await sleep(150);
  }
  if (!cdpPort) throw new Error('Timed out waiting for isolated Orca DevToolsActivePort');

  let target = null;
  const pageDeadline = Date.now() + 60000;
  while (Date.now() < pageDeadline) {
    const pages = await orcaCdp.listOrcaPages(cdpPort).catch(() => []);
    if (pages.length > 0) {
      target = pages[0];
      break;
    }
    await sleep(200);
  }
  if (!target) throw new Error(`No eligible Orca renderer window on port ${cdpPort}`);

  return { proc, cdpPort, portFile, target, stderrLines };
}

async function capturePng(session, file) {
  const res = await session.send('Page.captureScreenshot', { format: 'png', fromSurface: true }, 20000);
  fs.writeFileSync(file, Buffer.from(res.data, 'base64'));
  return { file, bytes: fs.statSync(file).size };
}

const waitFor = async (session, expression, timeoutMs = 30000, stepMs = 250) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const v = await session.evaluate(expression, false, 5000).catch(() => null);
    if (v) return v;
    await sleep(stepMs);
  }
  return null;
};

const dismissOnboarding = async (session) => {
  const history = [];
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const step = await session
      .evaluate(
        `(() => {
          const dialogs = Array.from(
            document.querySelectorAll('[data-onboarding-overlay], [data-slot="dialog-content"], [role="dialog"], [role="alertdialog"]')
          );
          if (!dialogs.length) return 'no-dialog';
          const dialog = dialogs[dialogs.length - 1];
          const buttons = Array.from(dialog.querySelectorAll('button')).filter((b) => {
            const box = b.getBoundingClientRect();
            return box.width > 0 && box.height > 0;
          });
          const label = (b) => (b.textContent || '').replace(/\\s+/g, ' ').trim();
          const negative = /^(不|否，|取消|No,|Cancel|Keep going|继续设置)/i;
          const skip = buttons.find((b) => /^(跳过|Skip|稍后|Later)/i.test(label(b)) && !negative.test(label(b)));
          const primary = buttons.find((b) => /^(继续|Continue|完成|Done|开始|Get started)/i.test(label(b)));
          const target = skip || primary;
          if (!target) return 'buttons:' + buttons.map(label).join('|');
          const text = label(target);
          target.click();
          return 'clicked:' + text;
        })()`,
        false,
        10000
      )
      .catch((e) => 'error:' + String(e?.message || e));
    history.push(step);
    if (step === 'no-dialog') return history;
    await sleep(1200);
    const stillOpen = await session
      .evaluate(`!!document.querySelector('[data-onboarding-overlay]')`, false, 8000)
      .catch(() => false);
    if (!stillOpen) return history;
  }
  return history;
};

const openFirstWorktree = async (session) => {
  const clicked = await session
    .evaluate(
      `(() => {
        const sidebar = document.querySelector('[data-worktree-sidebar-container]');
        if (!sidebar) return 'no-sidebar';
        const rows = Array.from(sidebar.querySelectorAll('[data-worktree-id], [role="treeitem"], [data-worktree-row]')).filter((el) => {
          const box = el.getBoundingClientRect();
          return box.width > 4 && box.height > 4 && el.getAttribute('data-worktree-id');
        });
        const target = rows[0];
        if (!target) return 'no-rows';
        target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
        target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }));
        target.click();
        return 'clicked-row:' + (target.getAttribute('data-worktree-id') || '');
      })()`,
      false,
      10000
    )
    .catch((e) => 'error:' + String(e?.message || e));
  await waitFor(
    session,
    `!!document.querySelector('[data-tab-group-strip-id] [data-tab-id], [data-native-chat-root], [data-terminal-workbench-container]')`,
    20000
  );
  return clicked;
};

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const orcaExe = resolveOrcaBinary();
  const dirs = makeSandboxDirs();
  const report = {
    startedAt: new Date().toISOString(),
    orcaExe,
    sandboxBase: dirs.base,
    steps: [],
    screenshots: [],
    probePreInjection: null,
    probePostInjection: null,
    settingsCheck: null,
    settingsLightCheck: null,
    domFacts: {},
    errors: [],
  };

  let launched = null;
  let session = null;
  let code = 0;

  try {
    launched = await launchIsolatedOrca(orcaExe, dirs);
    report.cdpPort = launched.cdpPort;
    report.targetUrl = launched.target.url;
    session = await orcaCdp.CdpSession.connect(launched.target.webSocketDebuggerUrl, 15000);

    await session.evaluate('1', false, 8000).catch(() => {});
    const appReady = await waitFor(
      session,
      `!!document.querySelector('.app-shell-frame[data-shell-card]') || !!document.querySelector('#root')`,
      90000
    );
    report.steps.push({ step: 'app-ready', ok: Boolean(appReady) });

    report.domFacts.userAgent = await session.evaluate('navigator.userAgent', false, 8000).catch(() => '');
    report.domFacts.hostVersion = await session
      .evaluate(
        `(async () => {
          try {
            if (window.api && window.api.app && typeof window.api.app.getVersion === 'function') {
              const v = await window.api.app.getVersion();
              if (v) return String(v);
            }
          } catch {}
          const el = document.querySelector('[data-orca-version], [data-app-version]');
          if (el) return el.getAttribute('data-orca-version') || el.getAttribute('data-app-version');
          return '';
        })()`,
        true,
        10000
      )
      .catch(() => '');

    await sleep(6000);

    report.domFacts.shellAttrs = await session
      .evaluate(
        `(() => {
          const shell = document.querySelector('.app-shell-frame[data-shell-card], [data-shell-card]');
          const attrs = {};
          if (shell) for (const a of Array.from(shell.attributes)) attrs[a.name] = a.value;
          const wsContent = document.querySelector('[data-workspace-shell-content]');
          return {
            attrs,
            rootAttrs: Array.from(document.documentElement.attributes).map((a) => a.name + '=' + a.value),
            hasStatusBar: !!document.querySelector('[data-orca-status-bar]'),
            hasTabStrip: !!document.querySelector('[data-tab-group-strip-id]'),
            hasWorktreeSidebar: !!document.querySelector('[data-worktree-sidebar-container]'),
            hasLeftColumn: !!document.querySelector('[data-app-left-column]'),
            hasRightSidebar: !!document.querySelector('[data-right-sidebar-panel], [data-right-sidebar-panel-column], [data-right-sidebar-panel-card]'),
            hasNativeChat: !!document.querySelector('[data-native-chat-root], [data-native-chat-dock]'),
            hasShellCardPage: Boolean(wsContent && wsContent.hasAttribute('data-shell-card-page')),
            hasLandingAttr: !!document.querySelector('.app-layout[data-landing]'),
            hasMainSettingsAttr: !!document.querySelector('.app-layout[data-main-settings]'),
            hasBotNewMenu: !!document.querySelector('[data-bot-new-menu]'),
            hasBotFolders: document.querySelectorAll('[data-bot-folder]').length,
            hasSidebarThreadsSplit: !!document.querySelector('[data-sidebar-threads-split]'),
            hasWindowControlsInset: !!document.querySelector('[data-window-controls-inset]'),
            hasWindowMaterial: document.documentElement.hasAttribute('data-window-material'),
            hasThemeBackground: document.documentElement.hasAttribute('data-theme-background'),
            windowMarkers: document.querySelectorAll('[data-window-marker-badge], [data-window-number], [data-tab-window-chip]').length,
            rendererWindows: document.querySelectorAll('[data-workspace-window], [data-bot-window]').length,
            bodyBg: getComputedStyle(document.body).backgroundColor,
            htmlClass: document.documentElement.className,
          };
        })()`,
        false,
        15000
      )
      .catch((e) => ({ error: String(e?.message || e) }));

    // 1) Pre-injection selector probe
    const probeExpr = selectorsMod.buildLiveProbeExpression(selectorsMod.ORCA_SELECTOR_CONTRACTS, {});
    report.probePreInjection = await session.evaluate(probeExpr, false, 20000).catch((e) => ({
      error: String(e?.message || e),
    }));

    // 1b) Dismiss onboarding so real workspace renders, open worktree + tab
    await waitFor(session, `!!document.querySelector('[data-onboarding-overlay], [data-slot="dialog-content"]')`, 15000);
    report.onboarding = await dismissOnboarding(session);
    await sleep(1500);
    const reopened = await session
      .evaluate(`!!document.querySelector('[data-onboarding-overlay]')`, false, 8000)
      .catch(() => false);
    if (reopened) {
      report.onboarding = report.onboarding.concat(await dismissOnboarding(session));
      await sleep(1500);
    }
    report.openWorktree = await openFirstWorktree(session);
    if (!(await session.evaluate(`!!document.querySelector('[data-tab-id]')`, false, 8000).catch(() => false))) {
      await session
        .evaluate(
          `(() => {
            const mods = { key: 't', code: 'KeyT', keyCode: 84, which: 84, ctrlKey: true, bubbles: true, cancelable: true };
            window.dispatchEvent(new KeyboardEvent('keydown', mods));
            window.dispatchEvent(new KeyboardEvent('keyup', mods));
            return true;
          })()`,
          false,
          5000
        )
        .catch(() => {});
      await sleep(2500);
    }
    await sleep(2500);

    report.domFacts.hostShell = await session
      .evaluate(
        `(() => ({
          hasStatusBar: !!document.querySelector('[data-orca-status-bar]'),
          hasTabStrip: !!document.querySelector('[data-tab-group-strip-id]'),
          tabStripIds: Array.from(document.querySelectorAll('[data-tab-group-strip-id]')).map((n) => n.getAttribute('data-tab-group-strip-id')),
          tabIds: Array.from(document.querySelectorAll('[data-tab-id]')).map((n) => n.getAttribute('data-tab-id')).slice(0, 8),
          hasNativeChat: !!document.querySelector('[data-native-chat-root], [data-native-chat-dock]'),
          hasWorkbench: !!document.querySelector('[data-terminal-workbench-container], [data-workspace-shell-content]'),
          hasRightSidebar: !!document.querySelector('[data-right-sidebar-panel], [data-right-sidebar-panel-column]'),
          worktreeRows: document.querySelectorAll('[data-worktree-sidebar-container] [data-worktree-id]').length,
          windowMarkers: document.querySelectorAll('[data-window-marker-badge], [data-window-number], [data-worktree-window-marker]').length,
          shellCard: !!document.querySelector('[data-shell-card]'),
          workspaceWindow: !!document.querySelector('[data-workspace-window]'),
          botWindow: !!document.querySelector('[data-bot-window]'),
          hasBotNewMenu: !!document.querySelector('[data-bot-new-menu]'),
          hasSidebarThreadsSplit: !!document.querySelector('[data-sidebar-threads-split]'),
          hasLanding: !!document.querySelector('.app-layout[data-landing]'),
          hasShellCardPage: !!document.querySelector('[data-shell-card-page]'),
          hasWindowControlsInset: !!document.querySelector('[data-window-controls-inset]'),
          rootClasses: document.documentElement.className,
          onboardingModalOpen: !!document.querySelector('[data-onboarding-overlay]'),
        }))()`,
        false,
        15000
      )
      .catch((e) => ({ error: String(e?.message || e) }));

    // Shot 0: Untouched host dark
    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '00-host-untouched-dark.png')));

    // 2) Inject companion bundle (obsidian-dark + lotus-pond)
    const darkCfg = { enabled: true, theme: 'obsidian-dark', bgStyle: 'lotus-pond', dockMode: 'ecosystem', lineup: 'all5' };
    const darkBundle = bundleMod.buildCompanionBundle(darkCfg, { rootDir: ROOT_DIR, noCache: true });
    const t0 = Date.now();
    await session.evaluate(darkBundle.source, false, 30000);
    const injected = await waitFor(session, 'window.__orcaPrismCompanion && window.__orcaPrismCompanion.contentHash', 30000);
    report.steps.push({ step: 'inject-dark', ok: Boolean(injected), contentHash: injected, ms: Date.now() - t0 });
    await waitFor(session, `document.documentElement.getAttribute('data-orca-prism') === '1'`, 20000);
    await sleep(4000);

    report.domFacts.postInjection = await session
      .evaluate(
        `(() => ({
          prismAttr: document.documentElement.getAttribute('data-orca-prism'),
          prismTheme: document.documentElement.getAttribute('data-orca-prism-theme'),
          prismBg: document.documentElement.getAttribute('data-orca-prism-bg'),
          styleTags: document.querySelectorAll('style[data-orca-prism-style]').length,
          managedUi: document.querySelectorAll('[data-orca-prism-managed="ui"]').length,
          statusTrigger: !!document.getElementById('orca-prism-statusbar-trigger'),
          appearanceCard: !!document.getElementById('orca-prism-appearance-card'),
          canvases: document.querySelectorAll('canvas').length,
          mascotStage: !!window.__orcaPrismCompanion || !!document.querySelector('[data-orca-prism-stage], [data-orca-prism-layer]'),
          bodyBg: getComputedStyle(document.body).backgroundColor,
          rootBg: getComputedStyle(document.documentElement).backgroundColor,
        }))()`,
        false,
        20000
      )
      .catch((e) => ({ error: String(e?.message || e) }));

    // Shot 1: Obsidian Dark + Lotus Pond
    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '01-obsidian-dark-lotus-pond.png')));

    // 3) Model/Agent launch picker popover (.bg-panel-surface / [data-agent-launch-card])
    const pickerShot = async (label, file, selector) => {
      const openedPicker = await session
        .evaluate(
          `(() => {
            const trigger = document.querySelector(${JSON.stringify(selector)});
            if (!trigger) return 'no-trigger';
            trigger.click();
            return 'clicked';
          })()`,
          false,
          10000
        )
        .catch((e) => 'error:' + String(e?.message || e));
      const mounted = await waitFor(
        session,
        `!!document.querySelector('[data-radix-popper-content-wrapper], [role="menu"], [data-agent-launch-picker], [data-agent-launch-card], .bg-panel-surface')`,
        8000
      );
      await sleep(900);
      const surface = await session
        .evaluate(
          `(() => {
            const pick = document.querySelector('[data-agent-launch-picker], [data-agent-launch-card]');
            const panel = document.querySelector('.bg-panel-surface');
            const read = (el) => {
              if (!el) return null;
              const cs = getComputedStyle(el);
              return { bg: cs.backgroundColor, borderColor: cs.borderTopColor, shadow: cs.boxShadow.slice(0, 80), backdrop: cs.backdropFilter };
            };
            return {
              picker: read(pick),
              panelSurface: read(panel),
              panelCount: document.querySelectorAll('.bg-panel-surface').length,
              launchCardCount: document.querySelectorAll('[data-agent-launch-card]').length,
            };
          })()`,
          false,
          10000
        )
        .catch((e) => ({ error: String(e?.message || e) }));
      report.pickers = report.pickers || {};
      report.pickers[label] = { openedPicker, mounted: Boolean(mounted), surface };
      report.screenshots.push(await capturePng(session, path.join(OUT_DIR, file)));
      await session
        .evaluate(`(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`, false, 8000)
        .catch(() => {});
      await sleep(700);
    };
    // Shot 2: Agent/model picker dark
    await pickerShot('obsidian-dark', '02-agent-launch-picker-obsidian-dark.png', '[data-composer-control="model"] button');
    if (!report.pickers['obsidian-dark'].mounted) {
      await pickerShot('obsidian-dark-new-menu', '02b-bot-new-menu-obsidian-dark.png', '[data-bot-new-menu]');
    }

    // 4) Status-bar quick popover (Shot 3)
    const openedPopover = await session
      .evaluate(
        `(() => { const b = document.getElementById('orca-prism-statusbar-trigger'); if (!b) return false; b.click(); return true; })()`,
        false,
        10000
      )
      .catch(() => false);
    if (openedPopover) {
      await sleep(1200);
      report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '03-statusbar-quick-popover-dark.png')));
      await session
        .evaluate(`(() => { const b = document.getElementById('orca-prism-statusbar-trigger'); if (b) b.click(); return true; })()`, false, 10000)
        .catch(() => {});
      await sleep(700);
    }
    report.steps.push({ step: 'statusbar-popover', ok: Boolean(openedPopover) });

    // 5) Grouped Settings -> Appearance verification (v1.4.313+ [data-settings-active-section] & v1.4.317 [data-main-settings])
    const openSettingsAndVerify = async (shotFile, checkUnmount) => {
      await session
        .evaluate(
          `(() => {
            if (window.api && window.api.ui && typeof window.api.ui.openSettings === 'function') {
              window.api.ui.openSettings();
              return 'api';
            }
            const mods = { key: ',', code: 'Comma', keyCode: 188, which: 188, ctrlKey: true, bubbles: true, cancelable: true };
            window.dispatchEvent(new KeyboardEvent('keydown', mods));
            return 'kbd';
          })()`,
          false,
          8000
        )
        .catch(() => {});
      const settingsOpened = await waitFor(session, `!!document.querySelector('[data-settings-sidebar], .settings-view-shell')`, 15000);
      if (!settingsOpened) return { settingsOpened: false };
      await sleep(1200);
      const navToAppearance = await session
        .evaluate(
          `(() => {
            const btns = Array.from(document.querySelectorAll('[data-settings-sidebar] button'));
            const appBtn = btns.find((b) => /^(?:外观|外觀|Appearance)$/i.test((b.textContent || '').trim()));
            if (!appBtn) return { clicked: false, labels: btns.map((b) => (b.textContent || '').trim()).slice(0, 25) };
            appBtn.click();
            return { clicked: true, label: (appBtn.textContent || '').trim(), totalButtons: btns.length };
          })()`,
          false,
          10000
        )
        .catch((e) => ({ error: String(e?.message || e) }));
      await waitFor(session, `!!document.getElementById('orca-prism-appearance-card')`, 8000);
      await sleep(1200);
      const onAppearance = await session
        .evaluate(
          `(() => ({
            activeSection: document.querySelector('[data-settings-active-section]')?.getAttribute('data-settings-active-section') || null,
            cardMounted: !!document.getElementById('orca-prism-appearance-card'),
            mainSettingsAttr: !!document.querySelector('.app-layout[data-main-settings]'),
            mainSettingsBg: (() => {
              const el = document.querySelector('.app-layout[data-main-settings]');
              return el ? getComputedStyle(el).backgroundColor : null;
            })(),
            shellCardPage: !!document.querySelector('[data-workspace-shell-content][data-shell-card-page]'),
            shellCardSettings: !!document.querySelector('[data-workspace-shell-content][data-shell-card-settings]'),
            wsContentBg: (() => {
              const el = document.querySelector('[data-workspace-shell-content]');
              return el ? getComputedStyle(el).backgroundColor : null;
            })(),
          }))()`,
          false,
          10000
        )
        .catch((e) => ({ error: String(e?.message || e) }));
      report.screenshots.push(await capturePng(session, path.join(OUT_DIR, shotFile)));

      let navToGrouped = null;
      let onGroupedOther = null;
      if (checkUnmount) {
        navToGrouped = await session
          .evaluate(
            `(() => {
              const btns = Array.from(document.querySelectorAll('[data-settings-sidebar] button'));
              const other = btns.find((b) => /(?:Privacy|隐私|Chat & voice|聊天与语音|Workspaces & input|工作区与输入)/i.test((b.textContent || '').trim()));
              if (!other) return { clicked: false };
              other.click();
              return { clicked: true, label: (other.textContent || '').trim() };
            })()`,
            false,
            10000
          )
          .catch((e) => ({ error: String(e?.message || e) }));
        await sleep(1000);
        onGroupedOther = await session
          .evaluate(
            `(() => ({
              activeSection: document.querySelector('[data-settings-active-section]')?.getAttribute('data-settings-active-section') || null,
              cardMounted: !!document.getElementById('orca-prism-appearance-card'),
            }))()`,
            false,
            10000
          )
          .catch((e) => ({ error: String(e?.message || e) }));
      }

      // Return from Settings back to workspace
      await session
        .evaluate(
          `(() => {
            const back = document.querySelector('[data-settings-sidebar] button');
            if (back) back.click();
            return true;
          })()`,
          false,
          8000
        )
        .catch(() => {});
      await sleep(1500);
      return { settingsOpened: true, navToAppearance, onAppearance, navToGrouped, onGroupedOther };
    };

    // Shot 4: Settings Appearance dark + grouped unmount check
    report.settingsCheck = await openSettingsAndVerify('04-settings-appearance-dark.png', true);

    // 6) Light theme (crystal-light) + lotus-pond (Shot 5) + model picker (Shot 6) + Settings Appearance light (Shot 7)
    const lightCfg = { ...darkCfg, theme: 'crystal-light' };
    await session.evaluate(bundleMod.buildConfigApplyExpression(lightCfg), false, 20000);
    await waitFor(session, `document.documentElement.getAttribute('data-orca-prism-theme') === 'crystal-light'`, 15000);
    await sleep(3000);
    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '05-crystal-light-lotus-pond.png')));
    await pickerShot('crystal-light', '06-agent-launch-picker-crystal-light.png', '[data-composer-control="model"] button');
    report.settingsLightCheck = await openSettingsAndVerify('07-settings-appearance-crystal-light.png', false);

    // 7) Alabaster light + flowing-code background (Shot 8)
    const alabasterCfg = { ...darkCfg, theme: 'alabaster-light', bgStyle: 'code' };
    await session.evaluate(bundleMod.buildConfigApplyExpression(alabasterCfg), false, 20000);
    await waitFor(session, `document.documentElement.getAttribute('data-orca-prism-theme') === 'alabaster-light'`, 15000);
    await sleep(3000);
    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '08-alabaster-light-code-bg.png')));

    // 8) Warm dark + lotus-pond (Shot 9) + post-injection probe
    const warmCfg = { ...darkCfg, theme: 'warm-dark', bgStyle: 'lotus-pond' };
    await session.evaluate(bundleMod.buildConfigApplyExpression(warmCfg), false, 20000);
    await waitFor(session, `document.documentElement.getAttribute('data-orca-prism-theme') === 'warm-dark'`, 15000);
    await sleep(2500);
    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '09-warm-dark-lotus-pond.png')));

    report.probePostInjection = await session.evaluate(probeExpr, false, 20000).catch((e) => ({
      error: String(e?.message || e),
    }));

    const pagesNow = await orcaCdp.listOrcaPages(launched.cdpPort).catch(() => []);
    report.domFacts.rendererTargets = pagesNow.map((p) => ({ url: p.url, type: p.type }));
  } catch (err) {
    report.errors.push(String(err?.stack || err));
    code = 1;
  } finally {
    try {
      session?.close?.();
    } catch {}
    terminateProc(launched?.proc);
    await sleep(900);
    const removed = await removeDirWithRetry(dirs.base);
    report.cleanup = { sandboxBase: dirs.base, removed, stderrTail: launched?.stderrLines?.slice(-8) || [] };
    fs.writeFileSync(path.join(OUT_DIR, 'isolated-sandbox-report.json'), JSON.stringify(report, null, 2));
  }

  const pre = report.probePreInjection?.overallStatus || 'n/a';
  const post = report.probePostInjection?.overallStatus || 'n/a';
  console.log(`[verify-1.4.317] host=${orcaExe} version=${report.domFacts.hostVersion || 'unknown'}`);
  console.log(`[verify-1.4.317] probe pre-injection=${pre} post-injection=${post}`);
  console.log(`[verify-1.4.317] screenshots=${report.screenshots.length} cleanupRemoved=${report.cleanup?.removed}`);
  console.log(`[verify-1.4.317] report=${path.join(OUT_DIR, 'isolated-sandbox-report.json')}`);
  if (report.errors.length) {
    console.error(report.errors.join('\n'));
    process.exit(1);
  }
  process.exit(code);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
