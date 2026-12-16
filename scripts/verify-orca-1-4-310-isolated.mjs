#!/usr/bin/env node
// Isolated real-Orca render verification for the v1.4.310 compatibility stage.
//
// What it does (never touches the live Orca the user is working in):
//   1. Launches a throw-away Orca Desktop build in a fully isolated user-data/home/profile sandbox
//      (separate --user-data-dir, separate HOME/APPDATA/LOCALAPPDATA, ephemeral DevTools port).
//   2. Records the live 3-tier selector contract probe BEFORE any injection (host truth).
//   3. Injects the companion bundle exactly the way the daemon does (session.evaluate(bundle.source)).
//   4. Captures Page.captureScreenshot surfaces for dark + light themes and the status-bar popover.
//   5. Kills the sandbox process tree and deletes the sandbox profile + logs.
//
// Usage:
//   node scripts/verify-orca-1-4-310-isolated.mjs
//   ORCA_EXE=%TEMP%\orca-310-app\Orca.exe node scripts/verify-orca-1-4-310-isolated.mjs
//
// Evidence lands in output/orca-1.4.310-compat/ (gitignored).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const OUT_DIR = path.join(ROOT_DIR, 'output', 'orca-1.4.310-compat');

const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const bundleMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const selectorsMod = require(path.join(ROOT_DIR, 'src', 'compat', 'orca-selectors.cjs'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function resolveOrcaBinary() {
  const candidates = [
    process.env.ORCA_EXE,
    path.join(process.env.TEMP || '', 'orca-310-app', 'Orca.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'orca', 'Orca.exe'),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`No Orca binary found (checked: ${candidates.join(', ')})`);
}

function makeSandboxDirs() {
  const stamp = `${Date.now()}-${process.pid}`;
  const base = path.join(process.env.TEMP || os.tmpdir(), `orca-310-sandbox-${stamp}`);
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
    if (stderrLines.length < 60) stderrLines.push(String(d).trim());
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

let activeProc = null;

function terminateProc(proc) {
  if (!proc || typeof proc.kill !== 'function') return;
  try {
    proc.kill();
  } catch {}
  if (activeProc === proc) activeProc = null;
}

async function removeDirWithRetry(dir, retries = 12) {
  for (let i = 0; i < retries; i += 1) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {}
    if (!fs.existsSync(dir)) return true;
    terminateProc(activeProc);
    await sleep(400);
  }
  return !fs.existsSync(dir);
}

async function capturePng(session, file) {
  const res = await session.send('Page.captureScreenshot', { format: 'png', fromSurface: true }, 20000);
  fs.writeFileSync(file, Buffer.from(res.data, 'base64'));
  return { file, bytes: fs.statSync(file).size };
}

// Drives Orca's own onboarding modal (isolated sandbox window only, never the live app):
// clicks the primary Continue button, then resolves the nested "skip the guide?" confirm by
// choosing the affirmative Skip option (never the "不，继续设置" / "No, keep going" option).
const dismissOnboarding = async (session) => {
  const history = [];
  for (let attempt = 0; attempt < 4; attempt += 1) {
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
      .evaluate(
        `!!document.querySelector('[data-onboarding-overlay]')`,
        false,
        8000
      )
      .catch(() => false);
    if (!stillOpen) return history;
  }
  return history;
};

// Opens the first sidebar worktree row so a real tab strip / chat pane exists in the sandbox.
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

const waitFor = async (session, expression, timeoutMs = 30000, stepMs = 250) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const v = await session.evaluate(expression, false, 5000).catch(() => null);
    if (v) return v;
    await sleep(stepMs);
  }
  return null;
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

    // Host truth: version banner from the live renderer, app shell readiness.
    await session.evaluate('1', false, 8000).catch(() => {});
    const appReady = await waitFor(
      session,
      `!!document.querySelector('.app-shell-frame[data-shell-card]') || !!document.querySelector('#root')`,
      90000
    );
    report.steps.push({ step: 'app-ready', ok: Boolean(appReady) });
    report.domFacts.userAgent = await session
      .evaluate('navigator.userAgent', false, 8000)
      .catch(() => '');
    report.domFacts.hostVersion = await session
      .evaluate(
        `(() => {
          const el = document.querySelector('[data-orca-version], [data-app-version]');
          if (el) return el.getAttribute('data-orca-version') || el.getAttribute('data-app-version');
          return '';
        })()`,
        false,
        8000
      )
      .catch(() => '');

    // Give the shell a moment to hydrate real panels before probing.
    await sleep(6000);

    report.domFacts.shellAttrs = await session
      .evaluate(
        `(() => {
          const shell = document.querySelector('.app-shell-frame[data-shell-card], [data-shell-card]');
          const attrs = {};
          if (shell) for (const a of Array.from(shell.attributes)) attrs[a.name] = a.value;
          return {
            attrs,
            rootAttrs: Array.from(document.documentElement.attributes).map((a) => a.name + '=' + a.value),
            hasStatusBar: !!document.querySelector('[data-orca-status-bar]'),
            hasTabStrip: !!document.querySelector('[data-tab-group-strip-id]'),
            hasWorktreeSidebar: !!document.querySelector('[data-worktree-sidebar-container]'),
            hasLeftColumn: !!document.querySelector('[data-app-left-column]'),
            hasRightSidebar: !!document.querySelector('[data-right-sidebar-panel], [data-right-sidebar-panel-column], [data-right-sidebar-panel-card]'),
            hasNativeChat: !!document.querySelector('[data-native-chat-root], [data-native-chat-dock]'),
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

    // 1) Live selector contract probe on the untouched host DOM.
    const probeExpr = selectorsMod.buildLiveProbeExpression(selectorsMod.ORCA_SELECTOR_CONTRACTS, {});
    report.probePreInjection = await session.evaluate(probeExpr, false, 20000).catch((e) => ({
      error: String(e?.message || e),
    }));

    // 1b) Clear Orca's own onboarding so the real workspace shell renders, then open a worktree tab.
    // The onboarding modal mounts a moment after the app shell, so wait for it before dismissing.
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
    // The sandbox worktree opens with no tab; Ctrl+T gives the strip a real tab to style.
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
          rootClasses: document.documentElement.className,
          onboardingModalOpen: !!document.querySelector('[data-onboarding-overlay]'),
        }))()`,
        false,
        15000
      )
      .catch((e) => ({ error: String(e?.message || e) }));

    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '00-host-untouched-dark.png')));

    // 2) Inject exactly like the daemon does.
    const darkCfg = { enabled: true, theme: 'obsidian-dark', bgStyle: 'lotus-pond', dockMode: 'ecosystem', lineup: 'all5' };
    const darkBundle = bundleMod.buildCompanionBundle(darkCfg, { rootDir: ROOT_DIR, noCache: true });
    const t0 = Date.now();
    await session.evaluate(darkBundle.source, false, 30000);
    const injected = await waitFor(session, 'window.__orcaPrismCompanion && window.__orcaPrismCompanion.contentHash', 30000);
    report.steps.push({
      step: 'inject-dark',
      ok: Boolean(injected),
      contentHash: injected,
      ms: Date.now() - t0,
    });
    await waitFor(session, `document.documentElement.getAttribute('data-orca-prism') === '1'`, 20000);
    await sleep(4000);

    // 2b) API surface census.
    report.domFacts.apiKeys = await session
      .evaluate(
        `(() => {
          const api = window.api || {};
          const out = { top: Object.keys(api).sort() };
          for (const key of ['worktrees', 'projects', 'repos', 'workspace', 'dialog', 'app', 'ui', 'shell']) {
            if (api[key] && typeof api[key] === 'object') out[key] = Object.keys(api[key]).sort();
          }
          return out;
        })()`,
        false,
        15000
      )
      .catch((e) => ({ error: String(e?.message || e) }));

    report.domFacts.afterOnboarding = await session
      .evaluate(
        `(() => ({
          hasStatusBar: !!document.querySelector('[data-orca-status-bar]'),
          hasTabStrip: !!document.querySelector('[data-tab-group-strip-id]'),
          hasNativeChat: !!document.querySelector('[data-native-chat-root], [data-native-chat-dock]'),
          statusTrigger: !!document.getElementById('orca-prism-statusbar-trigger'),
          worktreeRows: document.querySelectorAll('[data-worktree-sidebar-container] [role="treeitem"], [data-worktree-sidebar-container] [data-worktree-id]').length,
          onboardingModalOpen: !!document.querySelector('[data-onboarding-overlay]'),
        }))()`,
        false,
        15000
      )
      .catch((e) => ({ error: String(e?.message || e) }));

    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '00b-real-shell-after-onboarding-dark.png')));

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

    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '01-obsidian-dark-lotus-pond.png')));

    // 2c) v1.4.310 agent/model launch picker (PopoverContent now uses bg-panel-surface + border-panel-border).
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
        `!!document.querySelector('[data-radix-popper-content-wrapper], [role="menu"], [data-agent-launch-picker], .bg-panel-surface')`,
        8000
      );
      await sleep(900);
      const surface = await session
        .evaluate(
          `(() => {
            const pick = document.querySelector('[data-agent-launch-picker]');
            const panel = document.querySelector('.bg-panel-surface');
            const read = (el) => {
              if (!el) return null;
              const cs = getComputedStyle(el);
              return { bg: cs.backgroundColor, borderColor: cs.borderTopColor, shadow: cs.boxShadow.slice(0, 80), backdrop: cs.backdropFilter };
            };
            return { picker: read(pick), panelSurface: read(panel), panelCount: document.querySelectorAll('.bg-panel-surface').length };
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
    await pickerShot('obsidian-dark', '06-agent-launch-picker-obsidian-dark.png', '[data-composer-control="model"] button');
    if (!report.pickers['obsidian-dark'].mounted) {
      await pickerShot('obsidian-dark-attach', '06b-composer-attach-menu-obsidian-dark.png', '[data-composer-control="attach"] button');
    }

    // 3) Status-bar quick popover (companion-native UI on the 1.4.310 status bar).
    const opened = await session
      .evaluate(
        `(() => { const b = document.getElementById('orca-prism-statusbar-trigger'); if (!b) return false; b.click(); return true; })()`,
        false,
        10000
      )
      .catch(() => false);
    if (opened) {
      await sleep(1200);
      report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '02-statusbar-quick-popover-dark.png')));
      await session
        .evaluate(
          `(() => { const p = document.getElementById('orca-prism-quick-popover'); if (p) { const b = p.querySelector('button'); } document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`,
          false,
          10000
        )
        .catch(() => {});
      await session
        .evaluate(
          `(() => { const b = document.getElementById('orca-prism-statusbar-trigger'); if (b) b.click(); return true; })()`,
          false,
          10000
        )
        .catch(() => {});
      await sleep(800);
    }
    report.steps.push({ step: 'statusbar-popover', ok: Boolean(opened) });

    // 4) Light theme (crystal-light) via the daemon-equivalent config patch.
    const lightCfg = { ...darkCfg, theme: 'crystal-light' };
    await session.evaluate(bundleMod.buildConfigApplyExpression(lightCfg), false, 20000);
    await waitFor(session, `document.documentElement.getAttribute('data-orca-prism-theme') === 'crystal-light'`, 15000);
    await sleep(3000);
    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '03-crystal-light-lotus-pond.png')));
    await pickerShot('crystal-light', '07-agent-launch-picker-crystal-light.png', '[data-composer-control="model"] button');

    // 5) Alabaster light + flowing-code background (both light paths + code bg host).
    const alabasterCfg = { ...darkCfg, theme: 'alabaster-light', bgStyle: 'code' };
    await session.evaluate(bundleMod.buildConfigApplyExpression(alabasterCfg), false, 20000);
    await waitFor(session, `document.documentElement.getAttribute('data-orca-prism-theme') === 'alabaster-light'`, 15000);
    await sleep(3000);
    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '04-alabaster-light-code-bg.png')));

    // 6) Warm dark (second dark theme) + probe again after all mounts.
    const warmCfg = { ...darkCfg, theme: 'warm-dark', bgStyle: 'lotus-pond' };
    await session.evaluate(bundleMod.buildConfigApplyExpression(warmCfg), false, 20000);
    await waitFor(session, `document.documentElement.getAttribute('data-orca-prism-theme') === 'warm-dark'`, 15000);
    await sleep(2500);
    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '05-warm-dark-lotus-pond.png')));

    report.probePostInjection = await session.evaluate(probeExpr, false, 20000).catch((e) => ({
      error: String(e?.message || e),
    }));

    // 7) Optional second window: confirm whether a popped-out window is a separate target.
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
    await sleep(800);
    const removed = await removeDirWithRetry(dirs.base);
    report.cleanup = { sandboxBase: dirs.base, removed, stderrTail: launched?.stderrLines?.slice(-8) || [] };
    fs.writeFileSync(path.join(OUT_DIR, 'isolated-sandbox-report.json'), JSON.stringify(report, null, 2));
  }

  const pre = report.probePreInjection?.overallStatus || 'n/a';
  const post = report.probePostInjection?.overallStatus || 'n/a';
  console.log(`[verify-1.4.310] host=${orcaExe}`);
  console.log(`[verify-1.4.310] probe pre-injection=${pre} post-injection=${post}`);
  console.log(`[verify-1.4.310] screenshots=${report.screenshots.length} cleanupRemoved=${report.cleanup?.removed}`);
  console.log(`[verify-1.4.310] report=${path.join(OUT_DIR, 'isolated-sandbox-report.json')}`);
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
