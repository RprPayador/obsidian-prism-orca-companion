#!/usr/bin/env node
// Isolated real-Orca render verification for the v1.4.324 compatibility stage.
//
// Strictly isolated from the user's live Orca Desktop instance:
//   1. Launches a dedicated Orca Desktop v1.4.324 binary in a throw-away sandbox
//      (separate --user-data-dir, separate HOME/APPDATA/LOCALAPPDATA, ephemeral DevTools port).
//   2. Records live renderer & diagnostics version metadata (window.api version probes +
//      sandbox runtime diagnostics) alongside Electron/Chromium userAgent.
//   3. Records the live 3-tier selector contract probe BEFORE and AFTER injection, plus
//      v1.4.323-v1.4.324 DOM facts (tinted frame, shell-card-slot, customizable sidebar viewport,
//      pinned bots header / bot sidebar list, top-group Settings -> Appearance, dedicated pinned
//      Orca Account row & split Stats & Usage nav entry).
//   4. Captures Page.captureScreenshot evidence (>= 10 screenshots) across untouched host,
//      obsidian-dark / crystal-light / alabaster-light / warm-dark themes, lotus-pond & flowing-code
//      backgrounds, composer model picker, Bot "+" menu, status-bar quick popover, and grouped
//      Settings -> Appearance card mount/unmount (dark & light, including pinned Orca Account / Stats & Usage).
//   5. Gracefully shuts down the entire sandbox Electron + runtime child process tree via
//      allowlisted CDP Page.close / Runtime.evaluate + pure-Node sandbox PID teardown, deletes the
//      temporary sandbox directory, and fails with a non-zero exit code if cleanup.removed !== true.
//
// Usage:
//   ORCA_EXE=%TEMP%\orca-324-app\Orca.exe node scripts/verify-orca-1-4-324-isolated.mjs
//
// Evidence lands in output/orca-1.4.324-compat/ (gitignored).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const OUT_DIR = path.join(ROOT_DIR, 'output', 'orca-1.4.324-compat');

const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const bundleMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const selectorsMod = require(path.join(ROOT_DIR, 'src', 'compat', 'orca-selectors.cjs'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let activeProc = null;

function resolveOrcaBinary() {
  const candidates = [
    process.env.ORCA_EXE,
    path.join(process.env.TEMP || os.tmpdir(), 'orca-324-app', 'Orca.exe'),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(
    `No Orca v1.4.324 binary found. Set ORCA_EXE to an extracted v1.4.324 Orca.exe (checked: ${candidates.join(', ')})`
  );
}

function makeSandboxDirs() {
  const stamp = `${Date.now()}-${process.pid}`;
  const base = path.join(process.env.TEMP || os.tmpdir(), `orca-324-sandbox-${stamp}`);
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

function waitForProcExit(proc, timeoutMs = 8000) {
  if (!proc || proc.exitCode !== null || proc.signalCode !== null) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (exited) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      proc.removeListener?.('exit', onExit);
      resolve(exited);
    };
    const onExit = () => finish(true);
    const timer = setTimeout(() => finish(proc.exitCode !== null || proc.signalCode !== null), timeoutMs);
    proc.once?.('exit', onExit);
  });
}

// Discover any numeric PIDs persisted strictly inside our throw-away sandbox directory
// (e.g. daemon/runtime .pid or lock JSON files) so orphaned child runtimes can be stopped
// with pure Node process.kill() without invoking any disallowed shell primitives.
function collectSandboxRecordedPids(rootDir) {
  const pids = new Set();
  if (!rootDir || !fs.existsSync(rootDir)) return pids;
  const stack = [{ dir: rootDir, depth: 0 }];
  let visited = 0;
  while (stack.length > 0 && visited < 400) {
    const { dir, depth } = stack.pop();
    visited += 1;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (depth < 6 && !/^(?:Cache|Code Cache|GPUCache|DawnGraphiteCache|DawnWebGPUCache|IndexedDB|Local Storage)$/i.test(ent.name)) {
          stack.push({ dir: full, depth: depth + 1 });
        }
        continue;
      }
      if (!ent.isFile()) continue;
      if (!/(?:\.pid|\.lock|daemon.*\.json|runtime.*\.json|server.*\.json)$/i.test(ent.name)) continue;
      try {
        const st = fs.statSync(full);
        if (st.size <= 0 || st.size > 65536) continue;
        const txt = fs.readFileSync(full, 'utf8').trim();
        if (/^\d{2,7}$/.test(txt)) {
          const n = Number(txt);
          if (n > 4 && n !== process.pid) pids.add(n);
        } else if (txt.startsWith('{')) {
          const parsed = JSON.parse(txt);
          for (const key of ['pid', 'daemonPid', 'runtimePid', 'serverPid']) {
            const n = Number(parsed?.[key]);
            if (Number.isInteger(n) && n > 4 && n !== process.pid) pids.add(n);
          }
        }
      } catch {}
    }
  }
  return pids;
}

function killSandboxRecordedPids(rootDir, mainPid) {
  const pids = collectSandboxRecordedPids(rootDir);
  if (mainPid && Number.isInteger(mainPid) && mainPid > 4 && mainPid !== process.pid) {
    pids.delete(mainPid);
  }
  const stopped = [];
  for (const pid of pids) {
    try {
      process.kill(pid, 0);
      process.kill(pid);
      stopped.push(pid);
    } catch {}
  }
  return stopped;
}

function terminateProc(proc) {
  if (!proc || typeof proc.kill !== 'function') return;
  try {
    if (proc.exitCode === null && proc.signalCode === null) {
      proc.kill();
    }
  } catch {}
  if (activeProc === proc) activeProc = null;
}

async function shutdownSandboxProcessTree(launched, session, dirs) {
  const proc = launched?.proc || null;
  const mainPid = proc?.pid || null;
  const info = {
    mainPid,
    gracefulCloseAttempted: false,
    gracefulExited: false,
    forcedKill: false,
    sandboxChildPidsStopped: [],
    finalExitCode: proc?.exitCode ?? null,
    finalSignalCode: proc?.signalCode ?? null,
  };

  // 1) Trigger Electron's own graceful shutdown via allowlisted CDP (Page.close + window.close)
  //    so Electron tears down all GPU/renderer/utility/orca-runtime child processes and closes
  //    every file handle in user-data cleanly.
  if (session) {
    info.gracefulCloseAttempted = true;
    await session
      .evaluate(
        `(() => {
          try {
            if (window.api && window.api.app && typeof window.api.app.quit === 'function') {
              window.api.app.quit();
              return 'api.app.quit';
            }
          } catch {}
          try { window.close(); } catch {}
          return 'window.close';
        })()`,
        false,
        3000
      )
      .catch(() => {});
    await session.send('Page.close', {}, 3000).catch(() => {});
    try {
      session.close?.();
    } catch {}
  }

  if (proc) {
    info.gracefulExited = await waitForProcExit(proc, 9000);
  }

  // 2) Stop any sandbox-recorded child daemon PIDs strictly inside dirs.base
  if (dirs?.base) {
    info.sandboxChildPidsStopped.push(...killSandboxRecordedPids(dirs.base, mainPid));
  }

  // 3) Hard-kill main process if it did not exit gracefully, then wait for exit
  if (proc && proc.exitCode === null && proc.signalCode === null) {
    info.forcedKill = true;
    terminateProc(proc);
    await waitForProcExit(proc, 5000);
  } else if (activeProc === proc) {
    activeProc = null;
  }

  info.finalExitCode = proc?.exitCode ?? null;
  info.finalSignalCode = proc?.signalCode ?? null;
  return info;
}

export async function removeDirWithRetry(dir, { retries = 24, delayMs = 500, onRetry = null } = {}) {
  let lastError = null;
  for (let i = 0; i < retries; i += 1) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      lastError = null;
    } catch (err) {
      lastError = String(err?.message || err);
    }
    if (!fs.existsSync(dir)) return { removed: true, attempts: i + 1, lastError: null };
    if (typeof onRetry === 'function') {
      try {
        await onRetry(i);
      } catch {}
    }
    await sleep(delayMs);
  }
  const exists = fs.existsSync(dir);
  return {
    removed: !exists,
    attempts: retries,
    lastError: exists ? (lastError || `Directory still exists after ${retries} attempts`) : null,
  };
}

export function enforceCleanupOutcome(report, cleanupResult, currentCode = 0) {
  const removed = Boolean(cleanupResult?.removed);
  let nextCode = currentCode;
  if (!removed) {
    const detail = cleanupResult?.lastError ? ` (${cleanupResult.lastError})` : '';
    const msg = `Sandbox cleanup failed: ${report.cleanup?.sandboxBase || 'sandbox directory'} was not removed${detail}`;
    if (!Array.isArray(report.errors)) report.errors = [];
    report.errors.push(msg);
    nextCode = 1;
  }
  return nextCode;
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
    if (stderrLines.length < 120) stderrLines.push(String(d).trim());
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

const dismissCoachmarks = async (session) => {
  const dismissed = [];
  for (let i = 0; i < 4; i += 1) {
    const res = await session
      .evaluate(
        `(() => {
          const overlays = Array.from(document.querySelectorAll('[data-contextual-tour-overlay], [role="dialog"]')).filter((el) => {
            const r = el.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) return false;
            const txt = (el.textContent || '').trim();
            return el.hasAttribute('data-contextual-tour-overlay') || /从这里启动新智能体|Start a new agent|1\\s*\\/\\s*3/i.test(txt);
          });
          if (!overlays.length) return 'none';
          const ov = overlays[overlays.length - 1];
          const btns = Array.from(ov.querySelectorAll('button')).filter((b) => {
            const r = b.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          });
          const closeBtn = btns.find((b) => {
            const aria = (b.getAttribute('aria-label') || '').trim();
            const txt = (b.textContent || '').trim();
            return /^(?:关闭|Close|Dismiss|跳过|Skip)$/i.test(aria) || /^(?:×|✕|跳过|Skip)$/i.test(txt) || (!txt && b.querySelector('svg'));
          });
          if (!closeBtn) return 'no-close-btn';
          closeBtn.click();
          return 'closed:' + ((closeBtn.getAttribute('aria-label') || closeBtn.textContent || 'icon').trim());
        })()`,
        false,
        8000
      )
      .catch((e) => 'error:' + String(e?.message || e));
    dismissed.push(res);
    if (res === 'none' || res === 'no-close-btn') break;
    await sleep(600);
  }
  return dismissed;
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

function detectVersionFromStderr(lines) {
  const joined = Array.isArray(lines) ? lines.join('\n') : '';
  const m =
    joined.match(/appVersion:\s*['"](\d+\.\d+\.\d+)['"]/) ||
    joined.match(/daemon-host-profiles[\\/][^\\/]+[\\/](\d+\.\d+\.\d+)[\\/]/);
  return m ? m[1] : '';
}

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
    botNewMenuCheck: null,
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
    const versionProbe = await session
      .evaluate(
        `(async () => {
          const attempts = [];
          const tryFn = async (label, fn) => {
            if (typeof fn !== 'function') return null;
            try {
              const v = await fn();
              if (typeof v === 'string' && v.trim()) return { version: v.trim(), source: label };
              if (v && typeof v === 'object') {
                const candidate = v.version || v.appVersion || v.result?.version || v.result?.appVersion;
                if (typeof candidate === 'string' && candidate.trim()) return { version: candidate.trim(), source: label };
              }
            } catch (e) {
              attempts.push(label + ':' + String(e?.message || e));
            }
            return null;
          };
          const hits = [
            await tryFn('window.api.app.getVersion', window.api?.app?.getVersion),
            await tryFn('window.api.app.getAppVersion', window.api?.app?.getAppVersion),
            await tryFn('window.api.getAppVersion', window.api?.getAppVersion),
            await tryFn('window.api.getVersion', window.api?.getVersion),
            await tryFn('window.api.ui.getAppVersion', window.api?.ui?.getAppVersion),
          ].filter(Boolean);
          if (hits.length) return { ...hits[0], apiKeys: window.api ? Object.keys(window.api) : [] };
          const el = document.querySelector('[data-orca-version], [data-app-version]');
          if (el) {
            const v = (el.getAttribute('data-orca-version') || el.getAttribute('data-app-version') || '').trim();
            if (v) return { version: v, source: 'dom-attr', apiKeys: window.api ? Object.keys(window.api) : [] };
          }
          return { version: '', source: 'none', apiKeys: window.api ? Object.keys(window.api) : [], attempts };
        })()`,
        true,
        10000
      )
      .catch(() => ({ version: '', source: 'error' }));
    report.domFacts.hostVersion = versionProbe.version || '';
    report.domFacts.hostVersionSource = versionProbe.source || 'none';
    report.domFacts.windowApiKeys = versionProbe.apiKeys || [];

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
            hasShellCardSlot: !!document.querySelector('[data-shell-card-slot]'),
            hasFrameTinted: !!document.querySelector('.app-layout[data-frame-tinted]'),
            hasSidebarContentViewport: !!document.querySelector('[data-sidebar-content-viewport]'),
            hasSidebarSectionSized: !!document.querySelector('[data-sidebar-section-sized]'),
            hasLandingAttr: !!document.querySelector('.app-layout[data-landing]'),
            hasMainSettingsAttr: !!document.querySelector('.app-layout[data-main-settings]'),
            hasBotNewMenu: !!document.querySelector('[data-bot-new-menu]'),
            hasBotPinsHeader: !!document.querySelector('[data-bot-pins-header]'),
            hasBotFolders: document.querySelectorAll('[data-bot-folder]').length,
            hasSidebarThreadsSplit: !!document.querySelector('[data-sidebar-threads-split]'),
            hasPetWindowApi: Boolean(window.api && window.api.petWindow),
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

    // 1) Pre-injection selector probe (on initial shell before onboarding dismissal)
    const probeExpr = selectorsMod.buildLiveProbeExpression(selectorsMod.ORCA_SELECTOR_CONTRACTS, {});
    report.probePreInjection = await session.evaluate(probeExpr, false, 20000).catch((e) => ({
      error: String(e?.message || e),
    }));

    // 1b) Dismiss onboarding + coachmarks so real workspace renders cleanly, open worktree + tab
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
    await sleep(2000);
    report.coachmarksDismissed = await dismissCoachmarks(session);
    await sleep(800);

    report.domFacts.hostShell = await session
      .evaluate(
        `(() => ({
          hasStatusBar: !!document.querySelector('[data-orca-status-bar]'),
          hasTabStrip: !!document.querySelector('[data-tab-group-strip-id]'),
          tabStripIds: Array.from(document.querySelectorAll('[data-tab-group-strip-id]')).map((n) => n.getAttribute('data-tab-group-strip-id')),
          tabIds: Array.from(document.querySelectorAll('[data-tab-id]')).map((n) => n.getAttribute('data-tab-id')).slice(0, 8),
          hasNativeChat: !!document.querySelector('[data-native-chat-root], [data-native-chat-dock]'),
          hasDockTranscript: !!document.querySelector('[data-native-chat-dock-transcript]'),
          hasWorkbench: !!document.querySelector('[data-terminal-workbench-container], [data-workspace-shell-content]'),
          hasShellCardSlot: !!document.querySelector('[data-shell-card-slot]'),
          hasFrameTinted: !!document.querySelector('.app-layout[data-frame-tinted]'),
          hasSidebarContentViewport: !!document.querySelector('[data-sidebar-content-viewport]'),
          hasRightSidebar: !!document.querySelector('[data-right-sidebar-panel], [data-right-sidebar-panel-column]'),
          worktreeRows: document.querySelectorAll('[data-worktree-sidebar-container] [data-worktree-id]').length,
          windowMarkers: document.querySelectorAll('[data-window-marker-badge], [data-window-number], [data-worktree-window-marker]').length,
          shellCard: !!document.querySelector('[data-shell-card]'),
          workspaceWindow: !!document.querySelector('[data-workspace-window]'),
          botWindow: !!document.querySelector('[data-bot-window]'),
          hasBotNewMenu: !!document.querySelector('[data-bot-new-menu]'),
          hasBotPinsHeader: !!document.querySelector('[data-bot-pins-header]'),
          hasSidebarThreadsSplit: !!document.querySelector('[data-sidebar-threads-split]'),
          hasLanding: !!document.querySelector('.app-layout[data-landing]'),
          hasShellCardPage: !!document.querySelector('[data-shell-card-page]'),
          hasWindowControlsInset: !!document.querySelector('[data-window-controls-inset]'),
          rootClasses: document.documentElement.className,
          onboardingModalOpen: !!document.querySelector('[data-onboarding-overlay]'),
          coachmarkOpen: !!document.querySelector('[data-contextual-tour-overlay]'),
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
          chatMentionFg: getComputedStyle(document.getElementById('root') || document.documentElement).getPropertyValue('--chat-mention-foreground').trim(),
          rightSidebarOpenBg: (() => {
            const el = document.querySelector('[data-right-sidebar-open]');
            return el ? getComputedStyle(el).backgroundColor : null;
          })(),
        }))()`,
        false,
        20000
      )
      .catch((e) => ({ error: String(e?.message || e) }));

    // Shot 1: Obsidian Dark + Lotus Pond
    report.screenshots.push(await capturePng(session, path.join(OUT_DIR, '01-obsidian-dark-lotus-pond.png')));

    // 3) Composer model/agent picker popover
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
            const popper = document.querySelector('[data-radix-popper-content-wrapper] > *');
            const panel = document.querySelector('.bg-panel-surface');
            const read = (el) => {
              if (!el) return null;
              const cs = getComputedStyle(el);
              return { bg: cs.backgroundColor, borderColor: cs.borderTopColor, shadow: cs.boxShadow.slice(0, 80), backdrop: cs.backdropFilter };
            };
            return {
              picker: read(pick),
              popperChild: read(popper),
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
      report.pickers[label] = { selector, openedPicker, mounted: Boolean(mounted), surface };
      report.screenshots.push(await capturePng(session, path.join(OUT_DIR, file)));
      await session
        .evaluate(`(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`, false, 8000)
        .catch(() => {});
      await sleep(700);
    };
    // Shot 2: Composer model/agent picker dark
    await pickerShot('obsidian-dark', '02-agent-launch-picker-obsidian-dark.png', '[data-composer-control="model"] button');

    // Probe v1.4.315+ Bot "+" menu (New bot / group chat / folder)
    const botMenuOpened = await session
      .evaluate(
        `(() => {
          const btn = document.querySelector('[data-bot-new-menu]');
          if (!btn) return { clicked: false };
          btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
          btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }));
          btn.click();
          return { clicked: true };
        })()`,
        false,
        8000
      )
      .catch((e) => ({ error: String(e?.message || e) }));
    await sleep(700);
    const botMenuItems = await session
      .evaluate(
        `(() => Array.from(document.querySelectorAll('[role="menuitem"]')).map((el) => (el.textContent || '').replace(/\\s+/g, ' ').trim()).filter(Boolean))()`,
        false,
        8000
      )
      .catch(() => []);
    report.botNewMenuCheck = { ...botMenuOpened, menuItems: botMenuItems };
    await session
      .evaluate(`(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`, false, 8000)
      .catch(() => {});
    await sleep(500);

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

    // 5) Grouped Settings -> Appearance verification (v1.4.324 top-group Appearance, pinned Orca Account & Stats & Usage)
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
            const labels = btns.map((b) => (b.textContent || '').replace(/\\s+/g, ' ').trim());
            const ariaLabels = btns.map((b) => (b.getAttribute('aria-label') || '').trim()).filter(Boolean);
            const appBtn = btns.find((b) => /^(?:外观|外觀|Appearance)$/i.test((b.textContent || '').trim()));
            if (!appBtn) return { clicked: false, labels: labels.slice(0, 30), ariaLabels: ariaLabels.slice(0, 10) };
            appBtn.click();
            return {
              clicked: true,
              label: (appBtn.textContent || '').trim(),
              index: btns.indexOf(appBtn),
              totalButtons: btns.length,
              labels: labels.slice(0, 30),
              ariaLabels: ariaLabels.slice(0, 10),
            };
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
      let navToOrcaAccount = null;
      let onOrcaAccount = null;
      if (checkUnmount) {
        navToGrouped = await session
          .evaluate(
            `(() => {
              const btns = Array.from(document.querySelectorAll('[data-settings-sidebar] button'));
              const other = btns.find((b) => /(?:Stats & Usage|统计和使用情况|統計與用量|Privacy|隐私|Chat & voice|聊天与语音)/i.test((b.textContent || '').trim()));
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

        // Also test v1.4.324 dedicated pinned Orca Account row (SettingsSidebarAccountRow)
        navToOrcaAccount = await session
          .evaluate(
            `(() => {
              const btns = Array.from(document.querySelectorAll('[data-settings-sidebar] button'));
              const acct = btns.find((b) => /^(?:Orca Account|Orca 账户|Orca 帳戶)/i.test((b.getAttribute('aria-label') || b.textContent || '').trim()));
              if (!acct) return { clicked: false };
              acct.click();
              return { clicked: true, label: (acct.getAttribute('aria-label') || acct.textContent || '').trim() };
            })()`,
            false,
            10000
          )
          .catch((e) => ({ error: String(e?.message || e) }));
        await sleep(1000);
        onOrcaAccount = await session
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
      return { settingsOpened: true, navToAppearance, onAppearance, navToGrouped, onGroupedOther, navToOrcaAccount, onOrcaAccount };
    };

    // Shot 4: Settings Appearance dark + grouped/Orca-Account unmount check
    report.settingsCheck = await openSettingsAndVerify('04-settings-appearance-dark.png', true);

    // 6) Light theme (crystal-light) + lotus-pond (Shot 5) + composer model picker (Shot 6) + Settings Appearance light (Shot 7)
    const lightCfg = { ...darkCfg, theme: 'crystal-light' };
    await session.evaluate(bundleMod.buildConfigApplyExpression(lightCfg), false, 20000);
    await waitFor(session, `document.documentElement.getAttribute('data-orca-prism-theme') === 'crystal-light'`, 15000);
    await sleep(3000);
    report.domFacts.crystalLightMentionFg = await session
      .evaluate(`getComputedStyle(document.getElementById('root') || document.documentElement).getPropertyValue('--chat-mention-foreground').trim()`, false, 8000)
      .catch(() => '');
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
    const teardown = await shutdownSandboxProcessTree(launched, session, dirs);
    session = null;
    if (!report.domFacts.hostVersion) {
      const stderrVersion = detectVersionFromStderr(launched?.stderrLines);
      if (stderrVersion) {
        report.domFacts.hostVersion = stderrVersion;
        report.domFacts.hostVersionSource = 'main-process-stderr';
      }
    }
    const rmResult = await removeDirWithRetry(dirs.base, {
      retries: 24,
      delayMs: 500,
      onRetry: () => {
        killSandboxRecordedPids(dirs.base, launched?.proc?.pid || null);
        terminateProc(launched?.proc);
      },
    });
    report.cleanup = {
      sandboxBase: dirs.base,
      removed: rmResult.removed,
      attempts: rmResult.attempts,
      lastError: rmResult.lastError,
      teardown,
      stderrTail: launched?.stderrLines?.slice(-8) || [],
    };
    code = enforceCleanupOutcome(report, rmResult, code);
    fs.writeFileSync(path.join(OUT_DIR, 'isolated-sandbox-report.json'), JSON.stringify(report, null, 2));
  }

  const pre = report.probePreInjection?.overallStatus || 'n/a';
  const post = report.probePostInjection?.overallStatus || 'n/a';
  console.log(
    `[verify-1.4.324] host=${orcaExe} version=${report.domFacts.hostVersion || 'unknown'} (${report.domFacts.hostVersionSource || 'none'})`
  );
  console.log(`[verify-1.4.324] probe pre-injection=${pre} post-injection=${post}`);
  console.log(
    `[verify-1.4.324] screenshots=${report.screenshots.length} cleanupRemoved=${report.cleanup?.removed} gracefulExited=${report.cleanup?.teardown?.gracefulExited}`
  );
  console.log(`[verify-1.4.324] report=${path.join(OUT_DIR, 'isolated-sandbox-report.json')}`);
  if (report.errors.length || code !== 0) {
    if (report.errors.length) console.error(report.errors.join('\n'));
    process.exit(code || 1);
  }
  process.exit(0);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
