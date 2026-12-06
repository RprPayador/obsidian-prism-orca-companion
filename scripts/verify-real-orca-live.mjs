#!/usr/bin/env node
// Real Installed Orca Desktop v1.4.287 Isolated Live Verification & Visual QA (100% Pure Node + ADR-002 CDP)
// Launches a 100%-hermetic second Orca.exe instance in a disposable temp dir (live Orca & shortcuts 100% untouched),
// connects the REAL standalone OrcaCompanionDaemon, probes live selectors & computed styles, tests theme/auto/agentStatus/perf/teardown,
// and captures 4 authentic screenshots directly from the real Orca Electron window via Page.captureScreenshot.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { runLiveProbe } from './probe-orca-compat.mjs';
import { runUninstall } from '../cli/uninstall.mjs';
import { DAEMON_PID_FILENAME, readPidLockRecord, isPidAlive } from '../src/daemon/orca-companion-daemon.mjs';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const SHOTS_DIR = path.resolve('C:\\orca\\design\\orca-companion-preview-shots');

const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const configStore = require(path.join(ROOT_DIR, 'src', 'config', 'companion-config.cjs'));
const bundleMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function resolveRealOrcaBinary() {
  const candidates = [
    process.env.ORCA_EXE,
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'orca', 'Orca.exe'),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`Real Orca desktop binary not found (checked: ${candidates.join(', ')})`);
}

async function launchIsolatedRealOrca(orcaExe, dirs) {
  const env = {
    ...process.env,
    ORCA_E2E_USER_DATA_DIR: dirs.userDataDir,
    ORCA_E2E_HOME_DIR: dirs.homeDir,
    USERPROFILE: dirs.homeDir,
    HOME: dirs.homeDir,
    APPDATA: dirs.roamingDir,
    LOCALAPPDATA: dirs.localDir,
  };
  const args = [
    `--user-data-dir=${dirs.userDataDir}`,
    '--remote-debugging-port=0',
  ];
  const proc = spawn(orcaExe, args, {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: false,
  });

  const stderrLines = [];
  proc.stderr?.on('data', (d) => {
    if (stderrLines.length < 40) stderrLines.push(String(d).trim());
  });

  const portFile = path.join(dirs.userDataDir, 'DevToolsActivePort');
  let cdpPort = null;
  const portDeadline = Date.now() + 30000;
  while (Date.now() < portDeadline) {
    if (proc.exitCode !== null) {
      throw new Error(`Isolated Orca exited early (code=${proc.exitCode}): ${stderrLines.slice(-5).join(' | ')}`);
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
  if (!cdpPort) {
    try { proc.kill('SIGTERM'); } catch {}
    throw new Error('Timed out waiting for isolated Orca DevToolsActivePort');
  }

  let target = null;
  const pageDeadline = Date.now() + 30000;
  while (Date.now() < pageDeadline) {
    const pages = await orcaCdp.listOrcaPages(cdpPort).catch(() => []);
    if (pages.length > 0) {
      target = pages[0];
      break;
    }
    await sleep(200);
  }
  if (!target) {
    try { proc.kill('SIGTERM'); } catch {}
    throw new Error(`No eligible Orca main renderer window found on port ${cdpPort}`);
  }

  return { proc, cdpPort, portFile, target };
}

async function capturePngBase64(session) {
  const res = await session.send('Page.captureScreenshot', { format: 'png', fromSurface: true }, 15000);
  return res.data;
}

// Pure Chromium <canvas> PNG compositor inside the renderer (zero external deps, zero innerHTML!)
async function stitchGridInRenderer(session, { width, height, cols, rows, padding, headerH, bgColor, title, subtitle, cells }) {
  const payload = JSON.stringify({ width, height, cols, rows, padding, headerH, bgColor, title, subtitle, cells });
  const expr = `(async () => {
    const cfg = ${payload};
    const cv = document.createElement('canvas');
    cv.width = cfg.width;
    cv.height = cfg.height;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = cfg.bgColor || '#08090D';
    ctx.fillRect(0, 0, cfg.width, cfg.height);

    ctx.fillStyle = '#F2F2F5';
    ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(cfg.title, cfg.padding, 34);
    if (cfg.subtitle) {
      ctx.fillStyle = '#9EA3B4';
      ctx.font = '500 13px Consolas, monospace';
      ctx.fillText(cfg.subtitle, cfg.padding, 56);
    }

    const availW = cfg.width - cfg.padding * (cfg.cols + 1);
    const availH = cfg.height - cfg.headerH - cfg.padding * (cfg.rows + 1);
    const cellW = Math.floor(availW / cfg.cols);
    const cellH = Math.floor(availH / cfg.rows);

    for (let i = 0; i < cfg.cells.length; i++) {
      const item = cfg.cells[i];
      const col = i % cfg.cols;
      const row = Math.floor(i / cfg.cols);
      const x = cfg.padding + col * (cellW + cfg.padding);
      const y = cfg.headerH + cfg.padding + row * (cellH + cfg.padding);

      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = 'data:image/png;base64,' + item.b64;
      });

      const labelH = 28;
      ctx.fillStyle = item.dark === false ? '#E8EEF6' : '#14161F';
      ctx.fillRect(x, y, cellW, cellH);
      ctx.drawImage(img, 0, 0, img.width, img.height, x, y + labelH, cellW, cellH - labelH);

      ctx.fillStyle = item.dark === false ? '#DCE5F2' : '#151824';
      ctx.fillRect(x, y, cellW, labelH);
      ctx.fillStyle = item.dark === false ? '#0F172A' : '#F2F2F5';
      ctx.font = '700 13px Consolas, "Segoe UI", monospace';
      ctx.fillText(item.label, x + 10, y + 19);
      if (item.badge) {
        ctx.fillStyle = item.badgeColor || '#669DF6';
        ctx.font = '600 11.5px Consolas, monospace';
        const tw = ctx.measureText(item.badge).width;
        ctx.fillText(item.badge, x + cellW - tw - 10, y + 18);
      }

      ctx.strokeStyle = item.borderColor || 'rgba(102,157,246,0.38)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
    }

    const dataUrl = cv.toDataURL('image/png');
    return dataUrl.slice('data:image/png;base64,'.length);
  })()`;
  return await session.evaluate(expr, true, 30000);
}

async function rmDirWithRetry(dir, retries = 8) {
  for (let i = 0; i < retries; i += 1) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      return true;
    } catch {
      await sleep(300);
    }
  }
  return false;
}

async function main() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const orcaExe = resolveRealOrcaBinary();
  const baseTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-real-live-verify-'));
  const dirs = {
    baseTmp,
    userDataDir: path.join(baseTmp, 'userData'),
    homeDir: path.join(baseTmp, 'home'),
    roamingDir: path.join(baseTmp, 'roaming'),
    localDir: path.join(baseTmp, 'local'),
    daemonStateDir: path.join(baseTmp, 'companion-state'),
  };
  for (const d of [dirs.userDataDir, dirs.homeDir, dirs.roamingDir, dirs.localDir, dirs.daemonStateDir]) {
    fs.mkdirSync(d, { recursive: true });
  }

  let orcaProc = null;
  let daemonProc = null;
  let session = null;

  try {
    // 1) Launch 100%-isolated REAL installed Orca Desktop instance
    const launched = await launchIsolatedRealOrca(orcaExe, dirs);
    orcaProc = launched.proc;
    const cdpPort = launched.cdpPort;

    session = await orcaCdp.CdpSession.connect(launched.target.webSocketDebuggerUrl, 8000);
    await session.send('Page.enable', {}, 4000);
    await session.send('Runtime.enable', {}, 4000);
    await session.send('Page.bringToFront', {}, 4000);

    // Wait for real Orca React workbench to finish rendering
    const renderDeadline = Date.now() + 25000;
    let hostSnapshot = null;
    while (Date.now() < renderDeadline) {
      hostSnapshot = await session.evaluate(`(() => {
        const root = document.getElementById('root');
        const count = root ? root.querySelectorAll('*').length : 0;
        const api = typeof window !== 'undefined' ? window.api : null;
        return {
          title: document.title,
          rootNodes: count,
          width: window.innerWidth,
          height: window.innerHeight,
          dpr: window.devicePixelRatio,
          htmlClass: document.documentElement.className,
          hasWindowApi: Boolean(api),
          hasAgentStatusApi: Boolean(api && api.agentStatus),
          hasSettingsApi: Boolean(api && api.settings),
          hasWindowActiveApi: Boolean(api && api.ui && api.ui.onWindowActiveChanged),
        };
      })()`, false, 4000).catch(() => null);
      if (hostSnapshot && hostSnapshot.rootNodes > 60 && hostSnapshot.hasWindowApi) break;
      await sleep(300);
    }
    if (!hostSnapshot || hostSnapshot.rootNodes <= 60) {
      throw new Error(`Real Orca renderer did not finish mounting UI: ${JSON.stringify(hostSnapshot)}`);
    }
    await sleep(600);

    // 2) Persist initial companion config in disposable daemonStateDir and start REAL standalone OrcaCompanionDaemon
    configStore.writeCompanionConfig(dirs.daemonStateDir, {
      enabled: true,
      theme: 'obsidian-dark',
      dockMode: 'corner-dock',
      lineup: 'all5',
      renderMode: 'faithful32',
      perfMode: 'balanced',
      ambientIntensity: 100,
    });

    const daemonScript = path.join(ROOT_DIR, 'src', 'daemon', 'orca-companion-daemon.mjs');
    daemonProc = spawn(process.execPath, [daemonScript, '--root', dirs.daemonStateDir, '--port', String(cdpPort)], {
      cwd: ROOT_DIR,
      env: { ...process.env, ORCA_CDP_PORT: String(cdpPort), APPDATA: dirs.roamingDir },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const daemonLogs = [];
    daemonProc.stdout?.on('data', (d) => daemonLogs.push(String(d).trim()));
    daemonProc.stderr?.on('data', (d) => daemonLogs.push(String(d).trim()));

    // Wait for real standalone daemon to discover isolated Orca CDP and inject!
    let injectedState = null;
    const injectDeadline = Date.now() + 15000;
    while (Date.now() < injectDeadline) {
      if (daemonProc.exitCode !== null) {
        throw new Error(`Standalone daemon exited unexpectedly (code=${daemonProc.exitCode}): ${daemonLogs.join(' | ')}`);
      }
      injectedState = await session.evaluate(`(() => {
        const c = window.__orcaPrismCompanion;
        if (!c || typeof c.getState !== 'function') return null;
        return c.getState();
      })()`, false, 4000).catch(() => null);
      if (injectedState && injectedState.active) break;
      await sleep(250);
    }
    if (!injectedState || !injectedState.active) {
      throw new Error(`Standalone daemon failed to inject into real Orca: ${daemonLogs.join(' | ')}`);
    }
    const pidLock = readPidLockRecord(path.join(dirs.daemonStateDir, DAEMON_PID_FILENAME));
    if (!pidLock || pidLock.pid !== daemonProc.pid) {
      throw new Error(`Daemon PID lock mismatch: expected ${daemonProc.pid}, got ${JSON.stringify(pidLock)}`);
    }

    // Wait for cold-start first-run onboarding modal (appears ~6-12s after isolated profile launch) so we prove P1-3 live & dismiss it cleanly!
    let sawOnboardingModal = false;
    const onboardDeadline = Date.now() + 16000;
    while (Date.now() < onboardDeadline) {
      const hasOnboard = await session.evaluate(
        `Boolean(document.body.hasAttribute('data-onboarding-overlay-open'))`,
        false,
        2000
      ).catch(() => false);
      if (hasOnboard) {
        sawOnboardingModal = true;
        break;
      }
      await sleep(300);
    }
    await sleep(300);

    // Record live P1-3 onboarding modal auto-sleep proof, then dismiss onboarding modal, update toasts, and blank default terminal tab (if opaque xterm canvas)
    const onboardingProof = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const bg = window.__orcaPrismCompanion.bgHost;
      const beforeDismiss = {
        onboardingAttr: document.body.hasAttribute('data-onboarding-overlay-open'),
        modalOpen: bg.getStats().modalOpen,
        sleeping: bg.getStats().sleeping,
      };
      // Dismiss first-run onboarding modal ("稍后设置" / "Set up later" / "Skip" inside non-#root overlay)
      let dismissedOnboarding = false;
      for (let attempt = 0; attempt < 4 && !dismissedOnboarding; attempt++) {
        const overlayBtns = Array.from(document.querySelectorAll('button')).filter((b) => !b.closest('#root') || b.closest('[role="dialog"]'));
        const candidates = overlayBtns.length ? overlayBtns : Array.from(document.querySelectorAll('button'));
        for (const btn of candidates) {
          const txt = String(btn.textContent || '').trim();
          if (/^(稍后设置|Set up later|Maybe later)$/i.test(txt)) {
            btn.click();
            dismissedOnboarding = true;
            break;
          }
        }
        if (!dismissedOnboarding) {
          for (const btn of Array.from(document.querySelectorAll('button'))) {
            const txt = String(btn.textContent || '').trim();
            if (/稍后设置|Set up later|Maybe later/i.test(txt)) {
              btn.click();
              dismissedOnboarding = true;
              break;
            }
          }
        }
        if (!dismissedOnboarding) await wait(250);
      }
      // Wait up to 6s for onboarding modal to unmount & real Native Chat pane (Claude Chat) to hydrate
      const closeDeadline = performance.now() + 6000;
      while (performance.now() < closeDeadline) {
        if (!document.body.hasAttribute('data-onboarding-overlay-open') && !bg.getStats().modalOpen && document.querySelector('[data-native-chat-root]')) break;
        await wait(150);
      }
      await wait(600);
      // Dismiss floating auto-update / onboarding-complete toasts & coachmark tooltip so real Claude Chat + 5-mascot dock are 100% unobstructed
      let closedToasts = 0;
      for (let pass = 0; pass < 2; pass++) {
        for (const el of Array.from(document.querySelectorAll('[data-sonner-toast], [role="status"], [role="complementary"], div.fixed, [data-radix-popper-content-wrapper]'))) {
          const txt = String(el.textContent || '');
          if (/可用更新|已准备就绪|终端会话不会中断|入门流程已完成|从这里启动新智能体|Update available|Onboarding complete/i.test(txt)) {
            for (const b of Array.from(el.querySelectorAll('button'))) {
              const label = String(b.getAttribute('aria-label') || b.textContent || '').trim();
              if (/^(稍后|Later|Close|关闭|×|✕)$/i.test(label) || (b.querySelector('svg') && !/更新|发行说明|打开|GitHub|下一步|Update|Notes|Next/i.test(label))) {
                b.click();
                closedToasts += 1;
              }
            }
          }
        }
        await wait(300);
      }
      const afterDismiss = {
        onboardingAttr: document.body.hasAttribute('data-onboarding-overlay-open'),
        modalOpen: bg.getStats().modalOpen,
        sleeping: bg.getStats().sleeping,
        windowActive: bg.getStats().windowActive,
        hasRealNativeChat: Boolean(document.querySelector('[data-native-chat-root]')),
      };
      return { sawModal: ${sawOnboardingModal ? 'true' : 'false'}, beforeDismiss, dismissedOnboarding, closedToasts, afterDismiss };
    })()`, true, 15000);

    // 3) Run real-Orca read-only compat selector probe on the live hydrated workspace (including real Native Chat pane!)
    const compatShellReport = await runLiveProbe({
      port: cdpPort,
      shellOnly: !onboardingProof.afterDismiss?.hasRealNativeChat,
    });

    // Ensure WebGL2 worker has warmed up and painted live frames before styleAudit & screenshots
    const warmDeadline = Date.now() + 6000;
    while (Date.now() < warmDeadline) {
      const draws = await session.evaluate(`window.__orcaPrismCompanion.bgHost.getStats().drawCalls`, false, 2000).catch(() => 0);
      if (draws >= 8) break;
      await sleep(120);
    }

    // 4) Real Orca DOM Computed-Style Audit (P0-2 & P2-3 proof: find EVERY opaque >=60x24 element!)
    const styleAudit = await session.evaluate(`(() => {
      const parseAlpha = (col) => {
        if (!col || col === 'transparent' || col === 'rgba(0, 0, 0, 0)') return 0;
        const s = String(col).trim();
        const slash = /\\/\\s*([0-9.]+)(%?)\\s*\\)$/.exec(s);
        if (slash) {
          const v = parseFloat(slash[1]);
          return slash[2] === '%' ? v / 100 : v;
        }
        const m = /^rgba\\(\\s*[^,]+,\\s*[^,]+,\\s*[^,]+,\\s*([0-9.]+)\\s*\\)$/i.exec(s);
        if (m) return parseFloat(m[1]);
        return 1;
      };
      const inspectOne = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return {
          selector: sel,
          tag: el.tagName.toLowerCase(),
          bg: cs.backgroundColor,
          alpha: +parseAlpha(cs.backgroundColor).toFixed(3),
          color: cs.color,
          backdropFilter: cs.backdropFilter,
          zIndex: cs.zIndex,
          rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        };
      };

      const keyLayers = [
        'html', 'body', '#root',
        '[data-app-left-column]', '[data-worktree-sidebar-container]', '.bg-worktree-sidebar',
        '[data-workspace-shell-content]', '[data-app-page-column]', '[data-terminal-workbench-container]',
        '.native-chat-pane-shell', '[data-native-chat-root]', '[data-native-chat-dock]', '.bg-chat-composer-surface',
        '.titlebar-left', '.titlebar-left-floating', '.bg-tab-bar',
        '[data-right-sidebar-panel]', '.bg-sidebar', '[data-orca-status-bar]',
        '#orca-prism-bg-root', '#orca-prism-mascot-host',
      ].map(inspectOne).filter(Boolean);

      // Scan ALL visible elements inside #root >= 60x24px with opaque background (alpha >= 0.85)
      const opaqueBlockers = [];
      const root = document.getElementById('root');
      if (root) {
        for (const el of root.querySelectorAll('*')) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) <= 0.01) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 60 || r.height < 24) continue;
          const a = parseAlpha(cs.backgroundColor);
          if (a >= 0.85) {
            const dataAttrs = {};
            for (const attr of el.attributes) {
              if (attr.name.startsWith('data-') || attr.name === 'role') dataAttrs[attr.name] = attr.value;
            }
            opaqueBlockers.push({
              tag: el.tagName.toLowerCase(),
              id: el.id || '',
              cls: String(el.className || '').slice(0, 140),
              dataAttrs,
              bg: cs.backgroundColor,
              alpha: +a.toFixed(3),
              rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
            });
          }
        }
      }

      // Verify .plugin-security-chrome dialog exclusion live
      const secProbe = document.createElement('div');
      secProbe.setAttribute('role', 'dialog');
      secProbe.className = 'plugin-security-chrome';
      secProbe.style.backgroundColor = 'rgb(30, 41, 59)';
      document.body.appendChild(secProbe);
      const secProbeBg = getComputedStyle(secProbe).backgroundColor;
      secProbe.remove();

      // Verify zero backdrop-filter anywhere in our injected glass stylesheet
      const glassEl = document.getElementById('orca-prism-glass');
      const hasBackdropFilterInGlass = Boolean(glassEl && /backdrop-filter/i.test(glassEl.textContent || ''));

      return {
        keyLayers,
        opaqueBlockerCount: opaqueBlockers.length,
        opaqueBlockers: opaqueBlockers.slice(0, 30),
        securityChromeUntouched: secProbeBg === 'rgb(30, 41, 59)',
        securityChromeComputedBg: secProbeBg,
        hasBackdropFilterInGlass,
      };
    })()`, false, 6000);

    // 5) Real Orca theme: 'auto' + html.dark live sync verification (P1-1)
    const autoThemeProof = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const c = window.__orcaPrismCompanion;
      const html = document.documentElement;
      const origHadDark = html.classList.contains('dark');
      c.applyConfig({ theme: 'auto' });
      await wait(120);
      html.classList.add('dark');
      await wait(140);
      const whenDark = {
        htmlAttr: html.getAttribute('data-orca-prism-theme'),
        bgTheme: c.bgHost.getStats().theme,
        dockTheme: c.mascotDock.getState().theme,
      };
      html.classList.remove('dark');
      await wait(140);
      const whenLight = {
        htmlAttr: html.getAttribute('data-orca-prism-theme'),
        bgTheme: c.bgHost.getStats().theme,
        dockTheme: c.mascotDock.getState().theme,
      };
      if (origHadDark) html.classList.add('dark');
      else html.classList.remove('dark');
      await wait(120);
      return { origHadDark, whenDark, whenLight };
    })()`, true, 6000);

    // 6) Capture Screenshot #1: real-orca-obsidian-dark.png (full native resolution)
    await session.evaluate(bundleMod.buildConfigApplyExpression({
      theme: 'obsidian-dark',
      dockMode: 'corner-dock',
      lineup: 'all5',
      renderMode: 'faithful32',
      perfMode: 'balanced',
      ambientIntensity: 100,
    }), false, 4000);
    await session.send('Page.bringToFront', {}, 3000);
    await sleep(320);
    await session.evaluate(`(() => {
      const c = window.__orcaPrismCompanion;
      const w = window.innerWidth, h = window.innerHeight;
      c.bgHost.disturbPx(w * 0.24, h * 0.42, { amplitudeScale: 1.45, radiusScale: 1.25 });
      c.bgHost.disturbPx(w * 0.58, h * 0.36, { amplitudeScale: 1.45, radiusScale: 1.25 });
      c.triggerTideSwell();
    })()`, false, 3000);
    await sleep(240);
    const obsidianDarkB64 = await capturePngBase64(session);
    const obsidianDarkPath = path.join(SHOTS_DIR, 'real-orca-obsidian-dark.png');
    fs.writeFileSync(obsidianDarkPath, Buffer.from(obsidianDarkB64, 'base64'));

    // 7) Capture Screenshot #2: real-orca-4themes.png (2x2 stitched across all 4 themes on REAL Orca!)
    const themeDefs = [
      { id: 'obsidian-dark', label: '1. Obsidian Dark (#0B0B0E)', badge: 'Real Orca v1.4.287 · Cobalt Prism', dark: true, borderColor: 'rgba(102,157,246,0.52)', badgeColor: '#669DF6' },
      { id: 'crystal-light', label: '2. Crystal Light (#F4F7FB)', badge: 'Real Orca v1.4.287 · Daylight Prism', dark: false, borderColor: 'rgba(37,99,235,0.45)', badgeColor: '#2563EB' },
      { id: 'warm-dark', label: '3. Warm Dark (#141413)', badge: 'Real Orca v1.4.287 · Terracotta Prism', dark: true, borderColor: 'rgba(217,119,87,0.52)', badgeColor: '#D97757' },
      { id: 'alabaster-light', label: '4. Alabaster Light (#F6F4EE)', badge: 'Real Orca v1.4.287 · Warm Daylight', dark: false, borderColor: 'rgba(194,89,52,0.46)', badgeColor: '#C25934' },
    ];
    const themeCells = [];
    for (const td of themeDefs) {
      await session.evaluate(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        document.documentElement.classList.toggle('dark', ${td.dark ? 'true' : 'false'});
        await wait(40);
        const c = window.__orcaPrismCompanion;
        c.applyConfig({ theme: ${JSON.stringify(td.id)}, dockMode: 'corner-dock', lineup: 'all5', renderMode: 'faithful32' });
        const w = window.innerWidth, h = window.innerHeight;
        c.bgHost.disturbPx(w * 0.28, h * 0.44, { amplitudeScale: 1.4, radiusScale: 1.25 });
        c.bgHost.disturbPx(w * 0.62, h * 0.38, { amplitudeScale: 1.4, radiusScale: 1.25 });
        await wait(240);
      })()`, true, 4000);
      const b64 = await capturePngBase64(session);
      themeCells.push({ ...td, b64 });
    }
    // Restore original html.dark class & obsidian-dark
    await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      document.documentElement.classList.toggle('dark', ${autoThemeProof.origHadDark ? 'true' : 'false'});
      await wait(40);
      window.__orcaPrismCompanion.applyConfig({ theme: 'obsidian-dark', dockMode: 'corner-dock', lineup: 'all5', renderMode: 'faithful32' });
    })()`, true, 4000);
    await sleep(280);

    // 8) Capture Screenshot #3: real-orca-01s-motion-strip.png (16 frames @ 0.1s intervals t=0.0s..1.5s)
    const motionCells = [];
    const stripStart = Date.now();
    for (let f = 0; f < 16; f += 1) {
      const targetMs = f * 100;
      let eventNote = 'calm';
      if (f === 0) {
        eventNote = 'paneKey: working';
        await session.evaluate(`(() => {
          const d = window.__orcaPrismCompanion.mascotDock;
          d.ingestAgentSet({ paneKey: 'real-orca-pane-1', state: 'working', connectionId: 'local' });
          d.ingestAgentSet({ paneKey: 'real-orca-pane-1', providerSessionOnly: true });
        })()`, false, 2000);
      } else if (f === 1) {
        eventNote = 'click ripple!';
        await session.evaluate(`(() => {
          const w = window.innerWidth, h = window.innerHeight;
          window.__orcaPrismCompanion.bgHost.disturbPx(w * 0.64, h * 0.44, { amplitudeScale: 1.45, radiusScale: 1.25 });
        })()`, false, 2000);
      } else if (f >= 2 && f <= 7) {
        eventNote = 'wave + working';
        if (f === 4) {
          await session.evaluate(`(() => {
            const w = window.innerWidth, h = window.innerHeight;
            window.__orcaPrismCompanion.bgHost.disturbPx(w * 0.25, h * 0.50, { amplitudeScale: 1.45, radiusScale: 1.25 });
          })()`, false, 2000);
        }
      } else if (f === 8) {
        eventNote = 'DONE -> Liftoff!';
        await session.evaluate(`(() => {
          const c = window.__orcaPrismCompanion;
          c.mascotDock.ingestAgentSet({ paneKey: 'real-orca-pane-1', state: 'done', connectionId: 'local' });
          c.triggerTideSwell();
        })()`, false, 2000);
      } else {
        eventNote = 'liftoff + cheerSticks';
      }

      const elapsed = Date.now() - stripStart;
      if (elapsed < targetMs) await sleep(targetMs - elapsed);
      const b64 = await capturePngBase64(session);
      motionCells.push({
        label: `t=${(f * 0.1).toFixed(1)}s`,
        badge: eventNote,
        dark: true,
        badgeColor: f === 8 ? '#9B72CB' : f === 1 ? '#50A37B' : '#669DF6',
        borderColor: f === 8 ? 'rgba(155,114,203,0.82)' : f === 1 ? 'rgba(80,163,123,0.78)' : 'rgba(102,157,246,0.38)',
        b64,
      });
    }

    const agentBridgeProof = await session.evaluate(`(() => {
      const d = window.__orcaPrismCompanion.mascotDock;
      const beforeClear = { mood: d.getState().mood, liftoffTriggers: d.getStats().liftoffTriggers };
      d.ingestAgentClear({ paneKey: 'real-orca-pane-1' });
      return { beforeClear, afterClearMood: d.getState().mood };
    })()`, false, 3000);

    // Stitch 4-theme grid and 0.1s motion strip directly via renderer <canvas>
    const fourThemesB64 = await stitchGridInRenderer(session, {
      width: 2560,
      height: 1680,
      cols: 2,
      rows: 2,
      padding: 18,
      headerH: 70,
      bgColor: '#07080C',
      title: 'REAL Orca Desktop v1.4.287 — 4 Themes Live Companion Verification (Isolated Orca.exe + Standalone Daemon)',
      subtitle: `${hostSnapshot.width}x${hostSnapshot.height} @ DPR ${hostSnapshot.dpr} · Native WebGL2 Flowing Code + Zero-Veil Glass + 5 Faithful 32x32 Mascots · 0 backdrop-filter`,
      cells: themeCells,
    });
    const fourThemesPath = path.join(SHOTS_DIR, 'real-orca-4themes.png');
    fs.writeFileSync(fourThemesPath, Buffer.from(fourThemesB64, 'base64'));

    const motionStripB64 = await stitchGridInRenderer(session, {
      width: 2560,
      height: 1680,
      cols: 4,
      rows: 4,
      padding: 12,
      headerH: 70,
      bgColor: '#07080C',
      title: 'REAL Orca Desktop v1.4.287 — 0.1s Continuous Motion Strip (10 fps · t=0.0s .. 1.5s)',
      subtitle: 't=0.0s paneKey working -> t=0.1s/0.4s click ripples -> t=0.8s paneKey DONE liftoffBurst + 5-mascot cheerSticks',
      cells: motionCells,
    });
    const motionStripPath = path.join(SHOTS_DIR, 'real-orca-01s-motion-strip.png');
    fs.writeFileSync(motionStripPath, Buffer.from(motionStripB64, 'base64'));

    // 9) Live Real-Orca Performance & 0fps-Sleep Telemetry Benchmark
    const bench = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const c = window.__orcaPrismCompanion;
      const bg = c.bgHost;
      const dock = c.mascotDock;
      const w = window.innerWidth, h = window.innerHeight;

      c.applyConfig({ perfMode: 'balanced', theme: 'obsidian-dark', dockMode: 'corner-dock' });
      const sA0 = bg.getStats();
      bg.disturbPx(w * 0.42, h * 0.46);
      const tA0 = performance.now();
      await wait(450);
      bg.disturbPx(w * 0.62, h * 0.42);
      await wait(550);
      const dtA = (performance.now() - tA0) / 1000;
      const sA1 = bg.getStats();
      const activeFps = +((sA1.drawCalls - sA0.drawCalls) / dtA).toFixed(1);

      // Wait until wave & glow settle before measuring calm idle & eco 0fps
      const settleStart = performance.now();
      while (performance.now() - settleStart < 9500) {
        if (!bg.getStats().fieldBusy) break;
        await wait(150);
      }
      await wait(200);
      const sI0 = bg.getStats();
      const tI0 = performance.now();
      await wait(1200);
      const dtI = (performance.now() - tI0) / 1000;
      const sI1 = bg.getStats();
      const calmIdleFps = +((sI1.drawCalls - sI0.drawCalls) / dtI).toFixed(1);

      // Eco calm idle (strict 0fps)
      c.applyConfig({ perfMode: 'eco' });
      await wait(240);
      const sEco0 = bg.getStats();
      await wait(700);
      const sEco1 = bg.getStats();
      const ecoIdle = { draws: sEco1.drawCalls - sEco0.drawCalls, rafs: sEco1.rafCalls - sEco0.rafCalls };
      c.applyConfig({ perfMode: 'balanced' });
      await wait(120);

      // Stage 5 Fix 6: Wheel scroll keeps flowing background smooth without pausing by default!
      bg.disturbPx(w * 0.48, h * 0.46);
      const sW0 = bg.getStats();
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 120 }));
      await wait(240);
      const sW1 = bg.getStats();
      const wheelFlow = {
        wheelFreezeEnabled: sW1.wheelFreezeEnabled,
        wheelFrozen: sW1.wheelFrozen,
        wheelFreezeCount: sW1.wheelFreezeCount - sW0.wheelFreezeCount,
        draws: sW1.drawCalls - sW0.drawCalls,
        rafs: sW1.rafCalls - sW0.rafCalls,
      };
      await wait(120);

      // Window blur / inactive -> strict 0fps & 0Hz mascot
      window.dispatchEvent(new Event('blur'));
      await wait(70);
      const sB0 = bg.getStats();
      const mB0 = dock.getStats();
      await wait(650);
      const sB1 = bg.getStats();
      const mB1 = dock.getStats();
      const blurSleep = {
        draws: sB1.drawCalls - sB0.drawCalls,
        rafs: sB1.rafCalls - sB0.rafCalls,
        mascotTicks: mB1.timerTicks - mB0.timerTicks,
      };
      window.dispatchEvent(new Event('focus'));
      await wait(120);

      // Hidden 0x0 VRAM release & 0fps
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      await wait(80);
      const sH0 = bg.getStats();
      const hiddenVramReleased = sH0.vramReleased;
      const hiddenFieldBuf = { w: sH0.fieldCanvasWidth, h: sH0.fieldCanvasHeight };
      await wait(500);
      const sH1 = bg.getStats();
      const hiddenVram = {
        released: hiddenVramReleased,
        draws: sH1.drawCalls - sH0.drawCalls,
        rafs: sH1.rafCalls - sH0.rafCalls,
        fieldBuf: hiddenFieldBuf,
      };
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
      await wait(150);

      // 5-Mascot idle draw skip % over 3.8s
      dock.setAgentMood('idle');
      const m0 = dock.getStats();
      await wait(3800);
      const m1 = dock.getStats();
      const dTotal = m1.totalSlotTicks - m0.totalSlotTicks;
      const dSkipped = m1.skippedDraws - m0.skippedDraws;
      const dActual = m1.actualDraws - m0.actualDraws;
      const mascotIdle = {
        slotTicks: dTotal,
        skipped: dSkipped,
        actualDraws: dActual,
        skipPct: dTotal > 0 ? +((dSkipped / dTotal) * 100).toFixed(1) : 0,
        cacheSize: m1.cacheSize,
        cacheHits: m1.bitmapCacheHits,
      };

      return {
        viewport: { width: w, height: h, dpr: window.devicePixelRatio },
        renderModes: { fieldMode: sA1.fieldMode, glowMode: sA1.glowMode, fieldDpr: sA1.dpr, glowDpr: sA1.glowDpr },
        activeFps,
        calmIdleFps,
        ecoIdle,
        wheelFlow,
        blurSleep,
        hiddenVram,
        mascotIdle,
      };
    })()`, true, 35000);

    // 10) Run REAL runUninstall against disposable daemonStateDir + isolated Orca CDP (shortcutsDir: [] -> NEVER touches live Orca.lnk!)
    const uninstallResult = await runUninstall({
      dryRun: false,
      shortcutsDir: [],
      stateDir: dirs.daemonStateDir,
      port: cdpPort,
    });
    await sleep(300);

    const postDisposeCheck = await session.evaluate(`(() => {
      const remainingNodes = document.querySelectorAll('[id^="orca-prism-"], [data-orca-prism-injected], [data-orca-prism-managed]').length;
      const remainingStyles = document.querySelectorAll('#orca-prism-glass, [data-orca-prism-style]').length;
      const htmlAttrs = ['data-orca-prism', 'data-orca-prism-theme', 'data-orca-prism-sleep', 'data-orca-prism-wheel-freeze', 'data-orca-prism-vram-released', 'data-ag-cs-win-blur']
        .filter((a) => document.documentElement.hasAttribute(a));
      return {
        remainingNodes,
        remainingStyles,
        remainingHtmlAttrs: htmlAttrs,
        htmlAttrCleared: htmlAttrs.length === 0,
        globalCleared: typeof window.__orcaPrismCompanion === 'undefined',
      };
    })()`, false, 4000);

    // 11) Capture Screenshot #4: real-orca-after-dispose.png (proves 100% clean original Orca restoration!)
    await session.send('Page.bringToFront', {}, 3000);
    await sleep(250);
    const afterDisposeB64 = await capturePngBase64(session);
    const afterDisposePath = path.join(SHOTS_DIR, 'real-orca-after-dispose.png');
    fs.writeFileSync(afterDisposePath, Buffer.from(afterDisposeB64, 'base64'));

    const daemonAliveAfterUninstall = isPidAlive(daemonProc.pid);
    const pidFileExistsAfterUninstall = fs.existsSync(path.join(dirs.daemonStateDir, DAEMON_PID_FILENAME));

    const summary = {
      ok: true,
      isolatedOrcaPid: orcaProc.pid,
      standaloneDaemonPid: daemonProc.pid,
      cdpPort,
      hostSnapshot,
      compatProbe: {
        overallStatus: compatShellReport.overallStatus,
        counts: compatShellReport.counts,
        results: compatShellReport.results.map((r) => ({ id: r.id, status: r.status, layer: r.matchedLayer, count: r.count })),
      },
      styleAudit,
      onboardingProof,
      autoThemeProof,
      agentBridgeProof,
      benchmark: bench,
      uninstallProof: {
        stoppedDaemonPid: uninstallResult.stoppedDaemonPid,
        daemonExitedCleanly: uninstallResult.daemonExitedCleanly,
        daemonAliveAfterUninstall,
        pidFileExistsAfterUninstall,
        teardownReports: uninstallResult.teardownReports,
        postDisposeCheck,
      },
      outputs: {
        obsidianDark: obsidianDarkPath,
        fourThemes: fourThemesPath,
        motionStrip01s: motionStripPath,
        afterDispose: afterDisposePath,
      },
    };
    console.log(JSON.stringify(summary, null, 2));

    // Hard verification assertions
    if (compatShellReport.overallStatus === 'BROKEN_CRITICAL') {
      throw new Error(`Compat probe reported BROKEN_CRITICAL: ${JSON.stringify(compatShellReport.counts)}`);
    }
    if (!styleAudit.securityChromeUntouched) {
      throw new Error(`P2-3 failed: .plugin-security-chrome was modified (${styleAudit.securityChromeComputedBg})`);
    }
    if (styleAudit.hasBackdropFilterInGlass) {
      throw new Error('Glass stylesheet contains forbidden backdrop-filter');
    }
    if (autoThemeProof.whenDark.htmlAttr !== 'obsidian-dark' || autoThemeProof.whenLight.htmlAttr !== 'crystal-light') {
      throw new Error(`P1-1 auto theme sync failed: ${JSON.stringify(autoThemeProof)}`);
    }
    if (autoThemeProof.whenLight.dockTheme !== 'crystal-light') {
      throw new Error(`P1-1 mascot dock theme sync failed: ${JSON.stringify(autoThemeProof)}`);
    }
    if (agentBridgeProof.beforeClear.liftoffTriggers < 1) {
      throw new Error(`P0-3 paneKey working->done liftoff failed: ${JSON.stringify(agentBridgeProof)}`);
    }
    if (bench.renderModes.fieldDpr > 1.0) {
      throw new Error(`Stage 5 field DPR must be <= 1.0, got ${bench.renderModes.fieldDpr}`);
    }
    if (bench.activeFps < 18) {
      throw new Error(`Real Orca active FPS too low: ${bench.activeFps}`);
    }
    if (bench.ecoIdle.draws !== 0 || bench.ecoIdle.rafs !== 0) {
      throw new Error(`Real Orca eco 0fps failed: ${JSON.stringify(bench.ecoIdle)}`);
    }
    if (bench.wheelFlow.wheelFreezeEnabled !== false || bench.wheelFlow.wheelFreezeCount !== 0 || bench.wheelFlow.draws <= 0) {
      throw new Error(`Stage 5 continuous wheel flow failed: ${JSON.stringify(bench.wheelFlow)}`);
    }
    if (bench.blurSleep.draws !== 0 || bench.blurSleep.rafs !== 0 || bench.blurSleep.mascotTicks !== 0) {
      throw new Error(`Real Orca blur sleep failed: ${JSON.stringify(bench.blurSleep)}`);
    }
    if (!bench.hiddenVram.released || bench.hiddenVram.draws !== 0 || bench.hiddenVram.rafs !== 0 || bench.hiddenVram.fieldBuf.w !== 0 || bench.hiddenVram.fieldBuf.h !== 0) {
      throw new Error(`Real Orca hidden 0x0 VRAM release failed: ${JSON.stringify(bench.hiddenVram)}`);
    }
    if (bench.mascotIdle.skipPct < 80) {
      throw new Error(`Real Orca mascot idle skip % < 80%: ${bench.mascotIdle.skipPct}%`);
    }
    if (uninstallResult.stoppedDaemonPid !== daemonProc.pid) {
      throw new Error(`Expected uninstall to stop live standalone daemon PID ${daemonProc.pid}, got ${uninstallResult.stoppedDaemonPid} (logs: ${daemonLogs.join(' | ')})`);
    }
    if (daemonAliveAfterUninstall || pidFileExistsAfterUninstall) {
      throw new Error(`Uninstall left daemon alive (${daemonAliveAfterUninstall}) or .daemon.pid (${pidFileExistsAfterUninstall})`);
    }
    if (postDisposeCheck.remainingNodes !== 0 || postDisposeCheck.remainingStyles !== 0 || !postDisposeCheck.htmlAttrCleared || !postDisposeCheck.globalCleared) {
      throw new Error(`Real Orca post-dispose check failed: ${JSON.stringify(postDisposeCheck)}`);
    }
  } finally {
    if (session) {
      await session.evaluate('window.close()', false, 1500).catch(() => {});
      try { session.close(); } catch {}
    }
    if (daemonProc && daemonProc.exitCode === null) {
      try { daemonProc.kill('SIGTERM'); } catch {}
    }
    if (orcaProc && orcaProc.exitCode === null) {
      await sleep(800);
      if (orcaProc.exitCode === null) {
        try { orcaProc.kill('SIGTERM'); } catch {}
      }
      const exitDeadline = Date.now() + 3500;
      while (orcaProc.exitCode === null && Date.now() < exitDeadline) {
        await sleep(150);
      }
    }
    await sleep(500);
    await rmDirWithRetry(dirs.baseTmp, 10);
  }
}

main().catch((err) => {
  console.error(`[verify-real-orca-live] FAILED: ${err.stack || err.message}`);
  process.exit(1);
});
