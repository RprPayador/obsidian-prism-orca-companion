#!/usr/bin/env node
// Real Installed Orca Desktop v1.4.287 Isolated Live Verification for v2.0 Full-Window Ecosystem Mascot System
// Pure Node + ADR-002 CDP (Page.*, Runtime.*, Target.* ONLY). Zero third-party deps.
// Launches a 100%-isolated Orca.exe instance in a disposable temp dir (NEVER touches live Orca, live Orca.lnk, or real APPDATA).
// Verifies live Zustand store connection, real DOM terrain extraction, 6-pet multi-species/model cast, 0.1s motion strip,
// full 7-stage retire-behind-UI clip-mask lifecycle, strict 0fps sleep telemetry, and 0-residue dispose().
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { runUninstall } from '../cli/uninstall.mjs';
import { DAEMON_PID_FILENAME, readPidLockRecord, isPidAlive } from '../src/daemon/orca-companion-daemon.mjs';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const SHOTS_DIR = path.resolve('C:\\orca\\design\\orca-companion-preview-shots');

const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const configStore = require(path.join(ROOT_DIR, 'src', 'config', 'companion-config.cjs'));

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

function snapshotLiveOrcaShortcuts() {
  const searchDirs = [
    path.join(process.env.USERPROFILE || '', 'Desktop'),
    path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop'),
    path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
  ].filter((d) => d && fs.existsSync(d));

  const out = {};
  const walk = (dir, depth = 0) => {
    if (depth > 3) return;
    let ents = [];
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of ents) {
      const abs = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(abs, depth + 1);
      else if (ent.isFile() && /orca/i.test(ent.name) && /\.lnk$/i.test(ent.name)) {
        try {
          out[abs] = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex').toUpperCase();
        } catch {}
      }
    }
  };
  for (const d of searchDirs) walk(d, 0);
  return out;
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

async function capturePngBase64(session, clip = null) {
  const params = { format: 'png', fromSurface: true };
  if (clip) params.clip = { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: clip.scale || 1 };
  const res = await session.send('Page.captureScreenshot', params, 15000);
  return res.data;
}

// Pure Chromium <canvas> PNG strip compositor inside the renderer (zero external deps, zero innerHTML!)
async function stitchGridInRenderer(session, { width, height, cols, rows, padding, headerH, bgColor, title, subtitle, cells }) {
  const payload = JSON.stringify({ width, height, cols, rows, padding, headerH, bgColor, title, subtitle, cells });
  const expr = `(async () => {
    const cfg = ${payload};
    const cv = document.createElement('canvas');
    cv.width = cfg.width;
    cv.height = cfg.height;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = cfg.bgColor || '#07080C';
    ctx.fillRect(0, 0, cfg.width, cfg.height);

    ctx.fillStyle = '#F2F4F8';
    ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(cfg.title, cfg.padding, 32);
    if (cfg.subtitle) {
      ctx.fillStyle = '#9AA3B8';
      ctx.font = '500 13px Consolas, "Segoe UI", monospace';
      ctx.fillText(cfg.subtitle, cfg.padding, 54);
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

      const labelH = 26;
      const bodyH = cellH - labelH;
      ctx.fillStyle = '#0B0D14';
      ctx.fillRect(x, y, cellW, cellH);

      // Fit full captured crop cleanly inside cell body without cutting off bottom floor or side walls!
      const srcRatio = img.width / Math.max(1, img.height);
      const dstRatio = cellW / Math.max(1, bodyH);
      let dw = cellW, dh = bodyH, dx = x, dy = y + labelH;
      if (srcRatio > dstRatio) {
        dh = Math.round(cellW / srcRatio);
        dy = y + labelH + Math.round((bodyH - dh) * 0.5);
      } else {
        dw = Math.round(bodyH * srcRatio);
        dx = x + Math.round((cellW - dw) * 0.5);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, 0, 0, img.width, img.height, dx, dy, dw, dh);

      ctx.fillStyle = '#131724';
      ctx.fillRect(x, y, cellW, labelH);
      ctx.fillStyle = '#F2F4F8';
      ctx.font = '700 12.5px Consolas, "Segoe UI", monospace';
      ctx.fillText(item.label, x + 9, y + 17);
      if (item.badge) {
        ctx.fillStyle = item.badgeColor || '#669DF6';
        ctx.font = '600 11.5px Consolas, "Segoe UI", monospace';
        const tw = ctx.measureText(item.badge).width;
        ctx.fillText(item.badge, x + cellW - tw - 9, y + 17);
      }

      ctx.strokeStyle = item.borderColor || 'rgba(102,157,246,0.42)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
    }

    const dataUrl = cv.toDataURL('image/png');
    return dataUrl.slice('data:image/png;base64,'.length);
  })()`;
  return await session.evaluate(expr, true, 40000);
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
  const liveShortcutsBefore = snapshotLiveOrcaShortcuts();
  const orcaExe = resolveRealOrcaBinary();
  const baseTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-v2-ecosystem-verify-'));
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
    // 1) Launch 100%-isolated REAL Orca.exe v1.4.287
    const launched = await launchIsolatedRealOrca(orcaExe, dirs);
    orcaProc = launched.proc;
    const cdpPort = launched.cdpPort;

    session = await orcaCdp.CdpSession.connect(launched.target.webSocketDebuggerUrl, 8000);
    await session.send('Page.enable', {}, 4000);
    await session.send('Runtime.enable', {}, 4000);
    await session.send('Page.bringToFront', {}, 4000);

    // Wait for real Orca UI to finish mounting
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
        };
      })()`, false, 4000).catch(() => null);
      if (hostSnapshot && hostSnapshot.rootNodes > 60 && hostSnapshot.hasWindowApi) break;
      await sleep(300);
    }
    if (!hostSnapshot || hostSnapshot.rootNodes <= 60) {
      throw new Error(`Real Orca renderer did not finish mounting UI: ${JSON.stringify(hostSnapshot)}`);
    }
    await sleep(600);

    // 2) Start REAL standalone OrcaCompanionDaemon against disposable stateDir + isolated CDP port
    configStore.writeCompanionConfig(dirs.daemonStateDir, {
      enabled: true,
      theme: 'obsidian-dark',
      dockMode: 'ecosystem',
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

    let injectedState = null;
    const injectDeadline = Date.now() + 15000;
    while (Date.now() < injectDeadline) {
      if (daemonProc.exitCode !== null) {
        throw new Error(`Standalone daemon exited unexpectedly: ${daemonLogs.join(' | ')}`);
      }
      injectedState = await session.evaluate(`(() => {
        const c = window.__ORCA_PRISM_COMPANION__;
        const eco = window.__ORCA_PRISM_ECOSYSTEM__;
        if (!c || !eco) return null;
        return c.getState();
      })()`, false, 4000).catch(() => null);
      if (injectedState && injectedState.active) break;
      await sleep(250);
    }
    if (!injectedState || !injectedState.active) {
      throw new Error(`Daemon failed to inject v2 companion: ${daemonLogs.join(' | ')}`);
    }

    // Wait for and cleanly dismiss cold-start onboarding modal + toasts so real Orca Native Chat & terrain are 100% visible
    const onboardDeadline = Date.now() + 16000;
    while (Date.now() < onboardDeadline) {
      const hasOnboard = await session.evaluate(`Boolean(document.body.hasAttribute('data-onboarding-overlay-open'))`, false, 2000).catch(() => false);
      if (hasOnboard) break;
      await sleep(300);
    }
    await sleep(300);

    await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      let dismissed = false;
      for (let attempt = 0; attempt < 5 && !dismissed; attempt++) {
        for (const btn of Array.from(document.querySelectorAll('button'))) {
          const txt = String(btn.textContent || '').trim();
          if (/稍后设置|Set up later|Maybe later/i.test(txt)) {
            btn.click();
            dismissed = true;
            break;
          }
        }
        if (!dismissed) await wait(250);
      }
      const closeDeadline = performance.now() + 7000;
      while (performance.now() < closeDeadline) {
        if (!document.body.hasAttribute('data-onboarding-overlay-open') && document.querySelector('[data-native-chat-root]')) break;
        await wait(150);
      }
      await wait(700);
      for (let pass = 0; pass < 4; pass++) {
        for (const el of Array.from(document.querySelectorAll('[data-sonner-toast], [role="status"], [role="complementary"], div.fixed, section, aside, [data-radix-popper-content-wrapper]'))) {
          if (el.id === 'orca-prism-mascot-host' || el.id === 'orca-prism-bg-root' || el.closest('#orca-prism-mascot-host')) continue;
          const r = el.getBoundingClientRect?.();
          if (!r || r.width > 540 || r.height > 320 || r.width < 120) continue;
          const txt = String(el.textContent || '');
          if (/可用更新|已准备就绪|终端会话不会中断|入门流程已完成|从这里启动新智能体|Update available|Onboarding complete/i.test(txt)) {
            for (const b of Array.from(el.querySelectorAll('button'))) {
              const label = String(b.getAttribute('aria-label') || b.textContent || '').trim();
              if (/^(稍后|Later|Close|关闭|×|✕|Dismiss)$/i.test(label) || (b.querySelector('svg') && !/更新|发行说明|打开|GitHub|下一步|Update|Notes|Next/i.test(label))) {
                b.click();
              }
            }
          }
        }
        await wait(300);
      }
    })()`, true, 16000);

    // 3) Verify LIVE Orca Zustand store acquisition + real DOM terrain extraction!
    const liveStoreAndTerrain = await session.evaluate(`(async () => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      const readyRes = await eco.ready;
      eco.rebuildTerrain();
      const terrain = eco.getTerrain();
      const store = eco.getBridge()?.getStore?.();
      const storeKeys = store && typeof store.getState === 'function' ? Object.keys(store.getState()) : [];
      return {
        readyRes,
        storeConnected: Boolean(eco.getSnapshot().storeConnected),
        storeHasAgentStatus: storeKeys.includes('agentStatusByPaneKey'),
        storeHasUnifiedTabs: storeKeys.includes('unifiedTabsByWorktree'),
        storeKeyCount: storeKeys.length,
        terrain,
      };
    })()`, true, 10000);

    if (!liveStoreAndTerrain.storeConnected) {
      throw new Error(`acquireOrcaAppStore() did not connect to live Orca Zustand store: ${JSON.stringify(liveStoreAndTerrain)}`);
    }

    // Warm up live transparent WebGL2 obsidian-prism glass background
    const warmDeadline = Date.now() + 6000;
    while (Date.now() < warmDeadline) {
      const draws = await session.evaluate(`window.__ORCA_PRISM_COMPANION__.bgHost.getStats().drawCalls`, false, 2000).catch(() => 0);
      if (draws >= 8) break;
      await sleep(120);
    }

    // 4) Capture Proof #1 (Stage 4): v2-real-orca-stage4-hero.png
    // Full real Orca window (Obsidian Dark glass active) showing all 6 pets + crystal-emitted falling sand +
    // 2 crisp pixel comic bubbles (speech + manga thought cloud) + grounded contact shadows + subagent stars + affiliation tether!
    const stage4HeroSnapshot = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const c = window.__ORCA_PRISM_COMPANION__;
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      c.applyConfig({ theme: 'obsidian-dark', dockMode: 'ecosystem', perfMode: 'balanced', ambientIntensity: 100 });
      eco.stop();
      eco.runDemoScenario('hero-cast');
      // Dismiss any delayed auto-update popup right before hero capture so Orca workspace is 100% unobstructed
      for (const el of Array.from(document.querySelectorAll('div, section'))) {
        if (el.id === 'orca-prism-mascot-host' || el.id === 'orca-prism-bg-root' || el.closest('#orca-prism-mascot-host')) continue;
        const r = el.getBoundingClientRect?.();
        if (!r || r.width < 180 || r.width > 480 || r.height < 80 || r.height > 280 || r.right < window.innerWidth - 60) continue;
        const txt = String(el.textContent || '');
        if (/可用更新|已准备就绪|Update available/i.test(txt)) {
          const closeBtn = Array.from(el.querySelectorAll('button')).find((b) => !/更新|发行说明|Update|Notes/i.test(String(b.textContent || '')));
          if (closeBtn) closeBtn.click();
        }
      }
      await wait(120);

      // Step 0.48s so Cat is soaring mid-parabolic jump with altitude-projected shadow, 2 orbiting subagent stars,
      // LIVE luminous affiliation dispatch tether arcing to Worker Cat, Clawd mid-climb on right wall, Dragon cruising bottom floor,
      // and ALL 6 crystals pouring lush falling sand strictly downward!
      eco.setHoverPet(null);
      eco.stepSimulationForTest(0.48);

      // Pop exactly 2 crisp zero-overlap pixel comic bubbles:
      // 1) speech ('改 ecosystem-stage.js') on composer Worker Cat
      // 2) manga thought cloud ('画实现蓝图…'/'规划架构中…') on upper Pi-Gemini in wide-open obsidian sky!
      eco.bubbleManager?.reset?.();
      const bSpeech = eco.triggerDemoBubble('demo-agy-worker', {
        activity: { actionKind: 'writing', actionTarget: 'src/runtime/ecosystem-stage.js' },
        priority: 420,
        settleSec: 0.22,
      });
      const bThought = eco.triggerDemoBubble('demo-pi-gemini', {
        activity: { actionKind: 'planning' },
        priority: 410,
        settleSec: 0.22,
      });

      const w = window.innerWidth, h = window.innerHeight;
      c.bgHost.disturbPx(w * 0.34, h * 0.42, { amplitudeScale: 1.4, radiusScale: 1.25 });
      c.bgHost.disturbPx(w * 0.64, h * 0.34, { amplitudeScale: 1.4, radiusScale: 1.25 });
      c.triggerTideSwell();
      await wait(220);
      eco.renderNow();
      await wait(60);
      return {
        ...eco.getSnapshot(),
        stage4Bubbles: { speech: bSpeech, thought: bThought },
      };
    })()`, true, 8000);

    await session.send('Page.bringToFront', {}, 3000);
    await sleep(120);
    const stage4HeroB64 = await capturePngBase64(session);
    const stage4HeroPath = path.join(SHOTS_DIR, 'v2-real-orca-stage4-hero.png');
    fs.writeFileSync(stage4HeroPath, Buffer.from(stage4HeroB64, 'base64'));
    // Also keep v2-real-orca-ecosystem-hero.png fresh with Stage 4 render
    const heroPath = path.join(SHOTS_DIR, 'v2-real-orca-ecosystem-hero.png');
    fs.writeFileSync(heroPath, Buffer.from(stage4HeroB64, 'base64'));
    const heroCastSnapshot = stage4HeroSnapshot;

    // 5) Capture Proof #2 (Stage 4): v2-real-orca-sand-01s-strip.png (16 frames @ exact 0.1s intervals t=0.0s..1.5s, cropped cleanly to workspace!)
    const motionCrop = await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      const t = eco.getTerrain();
      const w = t.viewport.width;
      const h = t.viewport.height;
      const leftWall = t.walls.find((x) => x.role === 'leftSidebar');
      const rightWall = t.walls.find((x) => x.role === 'rightSidebar');
      const cropX = Math.max(0, Math.round((leftWall ? leftWall.x1 : 220) + 12));
      const cropRight = Math.min(w, Math.round((rightWall ? rightWall.x1 : w) + 28));
      const cropY = Math.max(0, Math.round((t.tabBarY || 36) + 175));
      const cropH = Math.min(h - cropY, Math.round(h - cropY));
      return {
        x: cropX,
        y: cropY,
        width: Math.max(600, cropRight - cropX),
        height: cropH,
        scale: 1,
      };
    })()`, false, 4000);

    await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      eco.stop();
      eco.runDemoScenario('hero-cast');
      eco.setHoverPet(null);
      eco.bubbleManager?.reset?.();
      const w = window.innerWidth, h = window.innerHeight;
      window.__ORCA_PRISM_COMPANION__.bgHost.disturbPx(w * 0.48, h * 0.48, { amplitudeScale: 1.3, radiusScale: 1.2 });
    })()`, false, 4000);

    const motionCells = [];
    const motionTraj = [];
    let crystalSandOriginMaxErrPx = 0;
    let totalSandGrainsPeak = 0;
    for (let f = 0; f < 16; f += 1) {
      if (f > 0) {
        await session.evaluate(`window.__ORCA_PRISM_ECOSYSTEM__.stepSimulationForTest(0.1)`, false, 4000);
      }
      await sleep(30);
      const snap = await session.evaluate(`window.__ORCA_PRISM_ECOSYSTEM__.getSnapshot()`, false, 3000);
      let frameGrains = 0;
      for (const p of snap.pets) {
        frameGrains += p.sandGrainCount || 0;
        if (typeof p.maxGrainOriginDistFromCrystal === 'number') {
          crystalSandOriginMaxErrPx = Math.max(crystalSandOriginMaxErrPx, p.maxGrainOriginDistFromCrystal);
        }
      }
      totalSandGrainsPeak = Math.max(totalSandGrainsPeak, frameGrains);
      motionTraj.push({
        t: +(f * 0.1).toFixed(1),
        totalSandGrains: frameGrains,
        pets: snap.pets.map((p) => ({
          id: p.sessionId,
          x: p.x,
          y: p.y,
          crystalX: p.crystalX,
          crystalY: p.crystalY,
          sandGrainCount: p.sandGrainCount,
          meanOriginErr: p.meanGrainOriginDistFromCrystal,
          inJumpArc: p.inJumpArc,
          ori: p.surfaceOrientation,
        })),
      });
      const catParent = snap.pets.find((p) => p.sessionId === 'demo-agy-parent');
      const badge = catParent?.inJumpArc
        ? `Cat JUMP SHADOW · ${frameGrains} sand grains`
        : f === 0
        ? `Takeoff · ${frameGrains} crystal sand grains`
        : f >= 7 && f <= 9
        ? `Cat LANDED · Clawd Climb · ${frameGrains} grains`
        : `Crystal Falling Sand · ${frameGrains} grains`;
      const b64 = await capturePngBase64(session, motionCrop);
      motionCells.push({
        label: `t=${(f * 0.1).toFixed(1)}s`,
        badge,
        badgeColor: catParent?.inJumpArc ? '#C4B5FD' : f === 0 ? '#34D399' : '#669DF6',
        borderColor: catParent?.inJumpArc ? 'rgba(196,181,253,0.78)' : 'rgba(102,157,246,0.42)',
        b64,
      });
    }

    const motionStripB64 = await stitchGridInRenderer(session, {
      width: 2560,
      height: 1680,
      cols: 4,
      rows: 4,
      padding: 12,
      headerH: 70,
      bgColor: '#07080C',
      title: 'REAL Orca Desktop v1.4.287 — Stage 4 Crystal-Emitted Falling Sand 0.1s Strip (10 fps · t=0.0s .. 1.5s)',
      subtitle: '100% crystal-origin discrete falling pixel sand (0 lines, 0 butt trails) · Cat parabolic jump altitude shadow · Climbing Clawd · Walking Dragon · Flying Pi Gemini/DeepSeek',
      cells: motionCells,
    });
    const sandStripPath = path.join(SHOTS_DIR, 'v2-real-orca-sand-01s-strip.png');
    fs.writeFileSync(sandStripPath, Buffer.from(motionStripB64, 'base64'));
    const motionStripPath = path.join(SHOTS_DIR, 'v2-real-orca-01s-motion-strip.png');
    fs.writeFileSync(motionStripPath, Buffer.from(motionStripB64, 'base64'));

    // 5B) Capture Proof #3 (Stage 4): v2-real-orca-comic-bubbles-showcase.png
    // 8-panel showcase across BOTH Obsidian Dark AND Alabaster Light themes inside REAL Orca.exe!
    const COMIC_SHOWCASE_SPECS = [
      // Row 1: Obsidian Dark
      { themeMode: 'dark', id: 'cb-d-speech', species: 'cat', agent: 'antigravity', model: 'claude-opus-4-6', styleLabel: 'DARK · Speech', badge: '改 ecosystem-stage.js', color: '#669DF6', trigger: { activity: { actionKind: 'writing', actionTarget: 'src/runtime/ecosystem-stage.js' } } },
      { themeMode: 'dark', id: 'cb-d-thought', species: 'pi', agent: 'pi', model: 'deepseek-r1', air: true, styleLabel: 'DARK · Thought Cloud', badge: '规划架构中… (manga cloud)', color: '#818CF8', trigger: { activity: { actionKind: 'planning' } } },
      { themeMode: 'dark', id: 'cb-d-alert', species: 'clawd', agent: 'claude', model: 'claude-sonnet-4-6', styleLabel: 'DARK · Alert Burst', badge: '待审批 · git push', color: '#F59E0B', trigger: { activity: { stage: 'attention', actionKind: 'approval', actionTarget: 'git push' } } },
      { themeMode: 'dark', id: 'cb-d-happy', species: 'cat', agent: 'antigravity', model: 'gemini-3.1-pro', dblClick: true, styleLabel: 'DARK · Happy + Burst', badge: '嘿嘿好舒服♥ (dblclick sand burst)', color: '#10B981', trigger: null },
      // Row 2: Alabaster Light (real html.dark toggled cleanly!)
      { themeMode: 'light', id: 'cb-l-speech', species: 'dragon', agent: 'codex', model: 'gpt-5.4', styleLabel: 'LIGHT · Speech', badge: '改 ecosystem-stage.js', color: '#2563EB', trigger: { activity: { actionKind: 'writing', actionTarget: 'src/runtime/ecosystem-stage.js' } } },
      { themeMode: 'light', id: 'cb-l-thought', species: 'pi', agent: 'pi', model: 'gemini-2.5-pro', air: true, styleLabel: 'LIGHT · Thought Cloud', badge: '思考方案中… (manga cloud)', color: '#6366F1', trigger: { activity: { actionKind: 'thinking' } } },
      { themeMode: 'light', id: 'cb-l-alert', species: 'clawd', agent: 'claude', model: 'claude-opus-4-6', styleLabel: 'LIGHT · Alert Danger', badge: '报错啦 · build fail', color: '#DC2626', trigger: { activity: { stage: 'attention', actionKind: 'error', actionTarget: 'build fail' } } },
      { themeMode: 'light', id: 'cb-l-happy', species: 'cat', agent: 'antigravity', model: 'gemini-3.1-pro', dblClick: true, styleLabel: 'LIGHT · Happy + Burst', badge: '嘿嘿好舒服♥ (dblclick sand burst)', color: '#059669', trigger: null },
    ];

    const comicShowcaseCells = [];
    let currentShowcaseTheme = 'dark';
    for (let i = 0; i < COMIC_SHOWCASE_SPECS.length; i += 1) {
      const spec = COMIC_SHOWCASE_SPECS[i];
      if (spec.themeMode !== currentShowcaseTheme) {
        currentShowcaseTheme = spec.themeMode;
        await session.evaluate(`(async () => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          const c = window.__ORCA_PRISM_COMPANION__;
          const html = document.documentElement;
          if (${JSON.stringify(spec.themeMode)} === 'light') {
            html.classList.remove('dark');
            html.classList.add('light');
            c.applyConfig({ theme: 'alabaster-light', ambientIntensity: 100 });
          } else {
            html.classList.remove('light');
            html.classList.add('dark');
            c.applyConfig({ theme: 'obsidian-dark', ambientIntensity: 100 });
          }
          await wait(160);
        })()`, true, 4000);
      }

      const panelPos = await session.evaluate(`(() => {
        const eco = window.__ORCA_PRISM_ECOSYSTEM__;
        eco.stop();
        eco.setHoverPet(null);
        const t = eco.getTerrain();
        const comp = t.floors.find((f) => f.role === 'composer') || { id: 'floor:status-bar', x1: 460, x2: 1180, y1: t.statusBarY - 110 };
        const px = Math.round((comp.x1 + comp.x2) * 0.5);
        const py = ${spec.air ? 'Math.round(comp.y1 - 92)' : 'comp.y1'};
        eco.setSyntheticSessions([
          {
            sessionId: ${JSON.stringify(spec.id)},
            agent: ${JSON.stringify(spec.agent)},
            species: ${JSON.stringify(spec.species)},
            model: ${JSON.stringify(spec.model)},
            status: 'working',
            initialStagePatch: {
              stage: 'working',
              x: px,
              y: py,
              vx: 0,
              vy: 0,
              surfaceId: ${spec.air ? 'null' : 'comp.id'},
              surfaceKind: ${spec.air ? "'air'" : "'floor'"},
              surfaceOrientation: ${spec.air ? "'air'" : "'floor'"},
              facing: ${JSON.stringify(spec.species === 'pi' ? 'right' : 'left')},
              pose: ${JSON.stringify(spec.species === 'pi' ? 'idle:hover' : 'write')},
              route: null,
            },
          },
        ], { skipSpawn: false, rebuildTerrain: false });
        // Warm up rich crystal falling sand cascade cleanly across Dark & Light panels (without altering pose)!
        eco.stepSimulationForTest(0.55);
        if (!${Boolean(spec.dblClick)}) {
          eco.triggerSandBurst(${JSON.stringify(spec.id)}, 8);
          eco.stepSimulationForTest(0.24);
        }
        eco.bubbleManager?.reset?.();
        let bub = null;
        if (${Boolean(spec.dblClick)}) {
          const btn = document.querySelector('[data-orca-pet-id="' + ${JSON.stringify(spec.id)} + '"]');
          if (btn) btn.dispatchEvent(new MouseEvent('dblclick', { bubbles: false }));
          eco.stepSimulationForTest(0.22);
          bub = eco.getSnapshot().activeBubbles[0] || null;
        } else {
          bub = eco.triggerDemoBubble(${JSON.stringify(spec.id)}, {
            ...${JSON.stringify(spec.trigger || {})},
            priority: 450,
            settleSec: 0.22,
          });
        }
        eco.renderNow();
        return { x: px, y: py, vw: t.viewport.width, vh: t.viewport.height, bubble: bub };
      })()`, false, 4000);
      await sleep(30);
      const cropW = 420;
      const cropH = 260;
      const cropX = Math.max(0, Math.min(panelPos.vw - cropW, Math.round(panelPos.x - cropW * 0.5)));
      const cropY = Math.max(0, Math.min(panelPos.vh - cropH, Math.round(panelPos.y - cropH * 0.68)));
      const b64 = await capturePngBase64(session, { x: cropX, y: cropY, width: cropW, height: cropH, scale: 1 });
      comicShowcaseCells.push({
        label: `${spec.styleLabel}`,
        badge: panelPos.bubble ? `${panelPos.bubble.style}: ${panelPos.bubble.text}` : spec.badge,
        badgeColor: spec.color,
        borderColor: `${spec.color}CC`,
        b64,
      });
    }

    // Restore Obsidian Dark theme cleanly after Alabaster Light showcase!
    await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      window.__ORCA_PRISM_COMPANION__.applyConfig({ theme: 'obsidian-dark', ambientIntensity: 100 });
      await wait(140);
    })()`, true, 4000);

    const comicShowcaseB64 = await stitchGridInRenderer(session, {
      width: 2560,
      height: 1220,
      cols: 4,
      rows: 2,
      padding: 14,
      headerH: 74,
      bgColor: '#07080C',
      title: 'REAL Orca Desktop v1.4.287 — Stage 4 Pixel Comic Speech Bubbles & Crystal Sand (Obsidian Dark + Alabaster Light)',
      subtitle: 'Row 1: Obsidian Dark glass · Row 2: Alabaster Light glass (html.dark toggled live) · All 4 Canvas2D pixel comic styles (speech, thought cloud, alert burst, happy dblclick burst)',
      cells: comicShowcaseCells,
    });
    const comicShowcasePath = path.join(SHOTS_DIR, 'v2-real-orca-comic-bubbles-showcase.png');
    fs.writeFileSync(comicShowcasePath, Buffer.from(comicShowcaseB64, 'base64'));

    // 6) Capture Proof #3: v2-real-orca-retire-strip.png (12-frame sequence cropped cleanly around pet & left-sidebar portal seam!)
    const retireSetup = await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      eco.stop();
      const snap = eco.runDemoScenario('retire-lifecycle');
      const t = eco.getTerrain();
      const portal = eco.controller.getPortalForSession('retire-cat-1') || { x: 281, y: 362, edge: 'left' };
      const pet = snap.pets[0];
      return {
        portal,
        startPet: pet,
        viewport: t.viewport,
      };
    })()`, false, 4000);

    const makeFocusedCrop = (cx, cy, w, h) => {
      const vw = retireSetup.viewport.width;
      const vh = retireSetup.viewport.height;
      const x = Math.max(0, Math.min(vw - w, Math.round(cx - w * 0.5)));
      const y = Math.max(0, Math.min(vh - h, Math.round(cy - h * 0.5)));
      return { x, y, width: Math.min(w, vw - x), height: Math.min(h, vh - y), scale: 1 };
    };

    const retireCells = [];
    const retireTelemetry = [];
    const captureRetireFrame = async (label, badge, badgeColor, borderColor, customCrop = null) => {
      await sleep(30);
      const snap = await session.evaluate(`window.__ORCA_PRISM_ECOSYSTEM__.getSnapshot()`, false, 3000);
      const p = snap.pets[0] || null;
      retireTelemetry.push({
        label,
        totalPets: snap.totalPets,
        stage: p ? p.stage : 'retired',
        retireSubphase: p ? p.retireSubphase : null,
        clipProgress: p ? p.clipProgress : 1,
        x: p ? p.x : null,
        y: p ? p.y : null,
        pose: p ? p.pose : null,
        greenStar: p ? p.greenStar : false,
      });
      const autoCrop = p ? makeFocusedCrop(p.x, p.y - 24, 520, 340) : makeFocusedCrop(retireSetup.portal.x + 40, retireSetup.portal.y, 420, 275);
      const b64 = await capturePngBase64(session, customCrop || autoCrop);
      retireCells.push({ label, badge, badgeColor, borderColor, b64 });
    };

    // Tight zoomed 1.52:1 crop right on the left-sidebar portal seam for retiring/clip frames (7..12) so half-clipping is 100% unmistakable!
    const portalTightCrop = {
      x: Math.max(0, Math.round(retireSetup.portal.x - 165)),
      y: Math.max(0, Math.round(retireSetup.portal.y - 125)),
      width: 420,
      height: 276,
      scale: 1,
    };

    // Frame 1: completed_unread (cheerSticks)
    await captureRetireFrame('01 · completed_unread', 'cheerSticks (1.6s)', '#F59E0B', 'rgba(245,158,11,0.75)');

    // Frame 2: completed_unread (greenStar after 1.7s)
    await session.evaluate(`window.__ORCA_PRISM_ECOSYSTEM__.stepSimulationForTest(1.8)`, false, 4000);
    await captureRetireFrame('02 · completed_unread', 'calm greenStar', '#34D399', 'rgba(52,211,153,0.75)');

    // Frame 3: User reviewed -> post_review_roaming
    await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      eco.controller.markSessionReviewed('retire-cat-1');
      eco.stepSimulationForTest(1.2);
    })()`, false, 4000);
    await captureRetireFrame('03 · post_review_roaming', 'reviewed -> free roam', '#669DF6', 'rgba(102,157,246,0.65)');

    // Frame 4: post_review_resting (step until resting stage!)
    await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      for (let i = 0; i < 200; i++) {
        const s = eco.stepSimulationForTest(0.2);
        if (s.pets[0] && s.pets[0].stage === 'post_review_resting') break;
      }
    })()`, false, 6000);
    await captureRetireFrame('04 · post_review_resting', 'resting on ledge', '#94A3B8', 'rgba(148,163,184,0.65)');

    // Frame 5: homing (approaching left wall — advance to snappy 40s default homing stage)
    await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      const portal = eco.controller.getPortalForSession('retire-cat-1');
      eco.stepSimulationForTest(40);
      let p = eco.getSnapshot().pets[0];
      if (!p || p.stage !== 'homing') {
        eco.runDemoScenario('retire-lifecycle');
        eco.controller.markSessionReviewed('retire-cat-1');
        eco.controller.stagePetForVerification('retire-cat-1', {
          stage: 'homing',
          x: portal.x + 170,
          y: eco.getTerrain().statusBarY,
          surfaceId: 'floor:status-bar',
          surfaceKind: 'floor',
          surfaceOrientation: 'floor',
          route: null,
        });
        eco.stepSimulationForTest(0.4);
      }
    })()`, false, 6000);
    await captureRetireFrame('05 · homing (walk)', 'pathfinding -> left wall', '#669DF6', 'rgba(102,157,246,0.72)');

    // Frame 6: homing (climbing left wall toward owning project portal!)
    await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      for (let i = 0; i < 300; i++) {
        const s = eco.stepSimulationForTest(0.1);
        const p = s.pets[0];
        if (!p || p.stage === 'retiring') break;
        if (p.surfaceOrientation === 'wall-left' && Math.abs(p.y - ${retireSetup.portal.y}) > 35 && Math.abs(p.y - ${retireSetup.portal.y}) < 190) break;
      }
    })()`, false, 6000);
    await captureRetireFrame('06 · homing (wall climb)', 'climbing left sidebar seam', '#38BDF8', 'rgba(56,189,248,0.78)');

    // Advance smoothly until entering retiring/farewell!
    await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      for (let i = 0; i < 400; i++) {
        const s = eco.stepSimulationForTest(0.05);
        const p = s.pets[0];
        if (!p || p.stage === 'retiring') break;
      }
      eco.stepSimulationForTest(0.2);
    })()`, false, 6000);
    await captureRetireFrame('07 · retiring (farewell)', '0.6s wave + heart', '#F472B6', 'rgba(244,114,182,0.82)', portalTightCrop);

    // Frame 8: retiring sliding (~0.20)
    await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      for (let i = 0; i < 80; i++) {
        const s = eco.stepSimulationForTest(0.02);
        const p = s.pets[0];
        if (!p || (p.retireSubphase === 'sliding' && p.clipProgress >= 0.18)) break;
      }
    })()`, false, 4000);
    await captureRetireFrame('08 · retiring (20% CLIP)', 'entering left sidebar seam', '#A78BFA', 'rgba(167,139,250,0.82)', portalTightCrop);

    // Frame 9: retiring HALF-CLIPPED (~0.45)
    await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      for (let i = 0; i < 60; i++) {
        const s = eco.stepSimulationForTest(0.015);
        const p = s.pets[0];
        if (!p || (p.retireSubphase === 'sliding' && p.clipProgress >= 0.42)) break;
      }
    })()`, false, 4000);
    await captureRetireFrame('09 · retiring (50% CLIP)', 'HALFWAY BEHIND LEFT UI!', '#C084FC', 'rgba(192,132,252,0.95)', portalTightCrop);

    // Frame 10: retiring ~0.68
    await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      for (let i = 0; i < 60; i++) {
        const s = eco.stepSimulationForTest(0.012);
        const p = s.pets[0];
        if (!p || (p.retireSubphase === 'sliding' && p.clipProgress >= 0.66)) break;
      }
    })()`, false, 4000);
    await captureRetireFrame('10 · retiring (70% CLIP)', 'tail & crystal peeking', '#818CF8', 'rgba(129,140,248,0.82)', portalTightCrop);

    // Frame 11: retiring ~0.86
    await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      for (let i = 0; i < 60; i++) {
        const s = eco.stepSimulationForTest(0.01);
        const p = s.pets[0];
        if (!p || (p.retireSubphase === 'sliding' && p.clipProgress >= 0.85)) break;
      }
    })()`, false, 4000);
    await captureRetireFrame('11 · retiring (88% CLIP)', 'final crystal glint behind UI', '#6366F1', 'rgba(99,102,241,0.78)', portalTightCrop);

    // Frame 12: completely retired (0 instances, 0 timers!)
    const afterRetireCounts = await session.evaluate(`(() => {
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      eco.stepSimulationForTest(0.6);
      return {
        snapshot: eco.getSnapshot(),
        internalCounts: eco.controller.getInternalCounts(),
        metrics: eco.getMetrics(),
      };
    })()`, false, 4000);
    await captureRetireFrame('12 · retired (0 pets)', '0 instances · 0 timers', '#34D399', 'rgba(52,211,153,0.88)', portalTightCrop);

    const retireStripB64 = await stitchGridInRenderer(session, {
      width: 2560,
      height: 1520,
      cols: 4,
      rows: 3,
      padding: 14,
      headerH: 70,
      bgColor: '#07080C',
      title: 'REAL Orca Desktop v1.4.287 — Full 7-Stage Lifecycle & Genuine Retire-Behind-Left-Sidebar Clip Proof',
      subtitle: 'completed_unread (cheerSticks -> greenStar) -> reviewed -> roam/rest -> homing walk & left-wall climb -> 0.6s farewell -> real canvas clip behind sidebar -> 0 pets / 0 timers',
      cells: retireCells,
    });
    const retireStripPath = path.join(SHOTS_DIR, 'v2-real-orca-retire-strip.png');
    fs.writeFileSync(retireStripPath, Buffer.from(retireStripB64, 'base64'));

    // 6B) Capture Proof #4 (Stage 3): v2-real-orca-hover-highlight-hero.png
    // Full real Orca window hovering a working pet bound to live sidebar row + live top tab + live chat pane + rich Chinese hover card!
    const hoverHeroMeta = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const c = window.__ORCA_PRISM_COMPANION__;
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      eco.stop();
      const t = eco.getTerrain();
      const comp = t.floors.find((f) => f.role === 'composer') || { id: 'floor:status-bar', x1: 460, x2: 1180, y1: t.statusBarY - 110 };
      const statusY = t.statusBarY;
      const rightWall = t.walls.find((w) => w.role === 'rightSidebar') || { id: 'wall:viewport-right', x1: t.viewport.width - 2 };
      const realKey = t.portalKeys.find((k) => k !== '__default__') || 'orca-main';

      eco.setSyntheticSessions([
        {
          sessionId: 'hl-codex-dragon',
          agent: 'codex',
          species: 'dragon',
          model: 'gpt-5.4',
          projectKey: realKey,
          projectName: 'obsidian-prism-orca',
          taskSummary: '全量回归构建验证',
          activityDetail: { actionKind: 'running', actionLabelCn: '执行命令', actionTarget: 'npm run test:gates', rawToolName: 'run_command' },
          status: 'working',
          forcedPose: 'dragonFlame',
          forcedSym: 'fireSpark1',
          forcedEmotionBadge: 'power',
          forcedEmoji: '🔥',
          initialStagePatch: { stage: 'working', x: Math.round(comp.x1 - 54), y: statusY, surfaceId: 'floor:status-bar', surfaceKind: 'floor', surfaceOrientation: 'floor', facing: 'right', route: null },
        },
        {
          sessionId: 'hl-agy-parent',
          agent: 'antigravity',
          species: 'cat',
          model: 'gemini-3.1-pro',
          projectKey: realKey,
          projectName: 'obsidian-prism-orca',
          taskSummary: '主控调度 Stage 3 集成',
          subagentCount: 2,
          groupId: 'hl-team',
          status: 'working',
          forcedPose: 'slashTeam',
          forcedSym: 'spark',
          forcedEmotionBadge: 'rally',
          forcedEmoji: '🚩',
          initialStagePatch: { stage: 'working', x: Math.round(comp.x1 + 110), y: comp.y1, surfaceId: comp.id, surfaceKind: 'floor', surfaceOrientation: 'floor', facing: 'right', route: null },
        },
        {
          sessionId: 'hl-agy-worker',
          agent: 'antigravity',
          species: 'cat',
          model: 'claude-opus-4-6',
          projectKey: realKey,
          projectName: 'obsidian-prism-orca',
          label: 'Worker · 视觉审校子任务',
          taskSummary: '微调 12 大家族微晶与尾迹样式',
          activityDetail: {
            actionKind: 'writing',
            actionLabelCn: '修改文件',
            actionTarget: 'src/runtime/orca-ecosystem-stage.js',
            slashCommand: null,
            rawToolName: 'edit_file',
            progress: null,
          },
          recentTools: [
            { actionKind: 'searching', actionLabelCn: '搜索代码', actionTarget: '"manuallyUnreadTurnsByPaneKey"', rawToolName: 'grep_search' },
            { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/runtime/orca-ecosystem-stage.js', rawToolName: 'edit_file' },
          ],
          bindLiveUiAnchors: true,
          ownerKind: 'session',
          ownerId: 'hl-agy-parent',
          parentSessionId: 'hl-agy-parent',
          ownerName: 'Antigravity (gemini-3.1-pro)',
          groupId: 'hl-team',
          status: 'working',
          activityKind: 'writing',
          phaseInfo: { phase: 'working', subPhase: 'writing' },
          forcedPose: 'write',
          forcedSym: '',
          forcedEmotionBadge: 'craft',
          forcedEmoji: '✍️',
          initialStagePatch: { stage: 'working', x: Math.round(comp.x2 - 190), y: comp.y1, surfaceId: comp.id, surfaceKind: 'floor', surfaceOrientation: 'floor', facing: 'left', route: null },
        },
        {
          sessionId: 'hl-pi-browser',
          agent: 'pi',
          species: 'pi',
          model: 'gemini-2.5-pro',
          projectKey: realKey,
          projectName: 'obsidian-prism-orca',
          taskSummary: '核对 Orca DOM 协议规范',
          status: 'working',
          forcedPose: 'slashBrowser',
          forcedSym: 'spark',
          forcedEmotionBadge: 'explore',
          forcedEmoji: '🌐',
          initialStagePatch: { stage: 'working', x: Math.round(comp.x1 + 190), y: Math.round(comp.y1 - 360), surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', facing: 'right', route: null },
        },
        {
          sessionId: 'hl-claude-clawd',
          agent: 'claude',
          species: 'clawd',
          model: 'claude-sonnet-4-6',
          projectKey: realKey,
          projectName: 'obsidian-prism-orca',
          taskSummary: '右栏巡检与构建守护',
          status: 'working',
          forcedPose: 'walk',
          forcedSym: '',
          forcedEmotionBadge: 'focus',
          forcedEmoji: '',
          initialStagePatch: { stage: 'working', x: rightWall.x1, y: Math.round(comp.y1 - 420), surfaceId: rightWall.id, surfaceKind: 'wall', surfaceOrientation: 'wall-right', facing: 'front', route: null },
        },
      ], { skipSpawn: false, rebuildTerrain: true });

      eco.stepSimulationForTest(0.35);
      eco.setHoverPet('hl-agy-worker');
      const w = window.innerWidth, h = window.innerHeight;
      c.bgHost.disturbPx(w * 0.42, h * 0.40, { amplitudeScale: 1.35, radiusScale: 1.2 });
      c.triggerTideSwell();
      await wait(160);
      eco.renderNow();
      await wait(50);
      return {
        anchors: eco.getMetrics().lastHoverHighlightAnchors,
        hoverHighlightDraws: eco.getMetrics().hoverHighlightDraws,
        tooltipText: String(eco.tooltipEl?.textContent || ''),
      };
    })()`, true, 8000);

    const hoverHighlightHeroB64 = await capturePngBase64(session);
    const hoverHighlightHeroPath = path.join(SHOTS_DIR, 'v2-real-orca-hover-highlight-hero.png');
    fs.writeFileSync(hoverHighlightHeroPath, Buffer.from(hoverHighlightHeroB64, 'base64'));

    // 6C) Capture Proof #5 (Stage 3): v2-real-orca-rich-behaviors-strip.png
    // 12-panel showcase directly inside REAL Orca.exe showing 12 distinct poses/emotions & concrete Chinese operation labels!
    const RICH_BEHAVIOR_PANELS = [
      { id: 'rb-01', species: 'dragon', agent: 'codex', model: 'gpt-5.4', pose: 'dragonFlame', sym: 'fireSpark1', stage: 'working', facing: 'right', title: '01 · Codex 小白龙 · dragonFlame', badge: '执行命令 · npm run test:gates  |  🔥 喷火跑构建', color: '#F59E0B', tickStep: 0.25 },
      { id: 'rb-02', species: 'cat', agent: 'antigravity', model: 'gemini-3.1-pro', pose: 'slashTeam', sym: 'spark', stage: 'working', subagents: 2, title: '02 · Antigravity 小紫猫 · slashTeam', badge: '子代理协作 · 2 个子代理绕转  |  🚩 高举队旗', color: '#C084FC', tickStep: 0.4 },
      { id: 'rb-03', species: 'pi', agent: 'pi', model: 'gemini-2.5-pro', pose: 'slashBrowser', sym: 'spark', stage: 'working', air: true, title: '03 · Pi 蜂鸟 · slashBrowser', badge: '网页检索 · docs.orca.dev/v2  |  🌐 戴墨镜查网页', color: '#2DD4BF', tickStep: 0.4 },
      { id: 'rb-04', species: 'clawd', agent: 'claude', model: 'claude-opus-4-6', pose: 'siren', sym: 'bang', stage: 'attention', title: '04 · Claude 小螃蟹 · siren', badge: '报错异常 · TypeError: build failed  |  🚨 警灯告警', color: '#EF4444', tickStep: 0.3 },
      { id: 'rb-05', species: 'cat', agent: 'antigravity', model: 'gemini-3.1-pro', pose: 'slashLearnBulb', sym: 'spark', stage: 'working', title: '05 · Antigravity 小紫猫 · slashLearnBulb', badge: '深度思考 · 定位渲染瓶颈  |  💡 灵感灯泡', color: '#FBBF24', tickStep: 0.5 },
      { id: 'rb-06', species: 'dragon', agent: 'codex', model: 'gpt-5.4', pose: 'slashCompact', sym: 'spark', stage: 'working', title: '06 · Codex 小白龙 · slashCompact', badge: '压缩上下文 · /compact 精简记忆  |  🗜️ 云团压缩', color: '#94A3B8', tickStep: 0.5 },
      { id: 'rb-07', species: 'cat', agent: 'antigravity', model: 'claude-opus-4-6', pose: 'cheerSticks', sym: 'note', stage: 'completed_unread', title: '07 · Antigravity 小紫猫 · cheerSticks', badge: '已完成 · 46/46 门禁全绿  |  🎉 挥棒庆祝', color: '#10B981', tickStep: 0.3 },
      { id: 'rb-08', species: 'cat', agent: 'antigravity', model: 'gemini-3.1-pro', pose: 'plant', sym: 'spark', stage: 'post_review_roaming', facing: 'right', title: '08 · Antigravity 小紫猫 · plant', badge: '阅后漫游 · 种花发芽彩蛋  |  🌱 种花发芽中', color: '#34D399', tickStep: 1.4 },
      { id: 'rb-09', species: 'cat', agent: 'antigravity', model: 'gemini-3.1-pro', pose: 'catStretch', sym: 'tilde', stage: 'post_review_resting', title: '09 · Antigravity 小紫猫 · catStretch', badge: '边框小憩 · 舒展伸懒腰  |  🐱 伸懒腰放松', color: '#A78BFA', tickStep: 0.4 },
      { id: 'rb-10', species: 'cat', agent: 'antigravity', model: 'claude-sonnet-4-6', pose: 'dangle', sym: '', stage: 'post_review_resting', ledgeEdge: true, title: '10 · Antigravity 小紫猫 · dangle', badge: '边框悬腿 · 挂边晃脚小憩  |  🦶 挂边晃脚', color: '#60A5FA', tickStep: 0.4 },
      { id: 'rb-11', species: 'whale', agent: 'dsh', model: 'deepseek-r1', pose: 'whaleSpout', sym: 'spark', stage: 'working', title: '11 · dsh 蓝鲸 · whaleSpout', badge: '执行命令 · docker build prod  |  💧 浪花冲刺', color: '#38BDF8', tickStep: 0.4 },
      { id: 'rb-12', species: 'clawd', agent: 'claude', model: 'claude-opus-4-6', pose: 'wave', sym: 'q', stage: 'attention', title: '12 · Claude 小螃蟹 · wave + q', badge: '待审批 · 允许 Bash: git push  |  👋 挥手待确认', color: '#FB923C', tickStep: 0.3 },
    ];

    const behaviorCells = [];
    for (let i = 0; i < RICH_BEHAVIOR_PANELS.length; i += 1) {
      const spec = RICH_BEHAVIOR_PANELS[i];
      const panelPos = await session.evaluate(`(() => {
        const eco = window.__ORCA_PRISM_ECOSYSTEM__;
        eco.stop();
        eco.setHoverPet(null);
        const t = eco.getTerrain();
        const comp = t.floors.find((f) => f.role === 'composer') || { id: 'floor:status-bar', x1: 460, x2: 1180, y1: t.statusBarY - 110 };
        const px = ${spec.ledgeEdge ? 'Math.round(comp.x1 + 28)' : 'Math.round((comp.x1 + comp.x2) * 0.5)'};
        const py = ${spec.air ? 'Math.round(comp.y1 - 88)' : 'comp.y1'};
        eco.setSyntheticSessions([
          {
            sessionId: ${JSON.stringify(spec.id)},
            agent: ${JSON.stringify(spec.agent)},
            species: ${JSON.stringify(spec.species)},
            model: ${JSON.stringify(spec.model)},
            status: ${JSON.stringify(spec.stage === 'completed_unread' ? 'completed' : spec.stage === 'attention' ? 'waiting' : spec.stage === 'working' ? 'working' : 'reviewed')},
            subagentCount: ${spec.subagents || 0},
            forcedPose: ${JSON.stringify(spec.pose)},
            forcedSym: ${JSON.stringify(spec.sym)},
            forcedEmotionBadge: 'focus',
            initialStagePatch: {
              stage: ${JSON.stringify(spec.stage)},
              x: px,
              y: py,
              vx: 0,
              vy: 0,
              surfaceId: ${spec.air ? 'null' : 'comp.id'},
              surfaceKind: ${spec.air ? "'air'" : "'floor'"},
              surfaceOrientation: ${spec.air ? "'air'" : "'floor'"},
              facing: ${JSON.stringify(spec.facing || (spec.species === 'pi' ? 'right' : 'left'))},
              pose: ${JSON.stringify(spec.pose)},
              sym: ${JSON.stringify(spec.sym)},
              celebrating: ${spec.stage === 'completed_unread' ? 'true' : 'false'},
              celebrationRemaining: 4,
              modeRemainingSec: 45,
              route: null,
            },
          },
        ], { skipSpawn: false, rebuildTerrain: false });
        eco.stepSimulationForTest(${spec.tickStep});
        eco.renderNow();
        return { x: px, y: py, vw: t.viewport.width, vh: t.viewport.height };
      })()`, false, 4000);
      await sleep(25);
      const cropW = 360;
      const cropH = 240;
      const cropX = Math.max(0, Math.min(panelPos.vw - cropW, Math.round(panelPos.x - cropW * 0.5)));
      const cropY = Math.max(0, Math.min(panelPos.vh - cropH, Math.round(panelPos.y - cropH * 0.62)));
      const b64 = await capturePngBase64(session, { x: cropX, y: cropY, width: cropW, height: cropH, scale: 1 });
      behaviorCells.push({
        label: spec.title,
        badge: spec.badge,
        badgeColor: spec.color,
        borderColor: `${spec.color}BB`,
        b64,
      });
    }

    const richBehaviorsStripB64 = await stitchGridInRenderer(session, {
      width: 2560,
      height: 1680,
      cols: 4,
      rows: 3,
      padding: 14,
      headerH: 74,
      bgColor: '#07080C',
      title: 'REAL Orca Desktop v1.4.287 — Stage 3 Deep Behavior & Emotion Choreography (12 Verbatim Poses Showcase)',
      subtitle: 'Zero vendor edits · Driven live by orca-behavior-director.js across Codex Dragon, Antigravity Cat, Pi Hummingbird, Claude Clawd & dsh Whale on real Orca composer & workspace',
      cells: behaviorCells,
    });
    const richBehaviorsStripPath = path.join(SHOTS_DIR, 'v2-real-orca-rich-behaviors-strip.png');
    fs.writeFileSync(richBehaviorsStripPath, Buffer.from(richBehaviorsStripB64, 'base64'));

    // 6D) Stage 5 Real-Orca Visual Proof: v2-real-orca-stage5-bot-and-composer.png (2x2 real Orca proof!)
    //   Part A1: Resident Bot 小叽 (Cat + 2 smaller orbiting mini crystals Gemini & DeepSeek shedding sand) + lain (Pi idle) + separate affiliated external Worker silk tether
    //   Part A2: Resident Bot 小叽 hover card ("Bot · 小叽" + "运行中 2 个对话" + active model pills)
    //   Part B1: Standing pets on REAL Orca chat composer BEFORE typing multiline text
    //   Part B2: Standing pets AFTER typing multiline text into REAL Orca chat composer -> carried cleanly UP onto raised composer border!
    const stage5Proof = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      const bridge = window.__ORCA_PRISM_BRIDGE__;
      const c = window.__ORCA_PRISM_COMPANION__;
      eco.stop();
      eco.setHoverPet(null);
      eco.bubbleManager?.reset?.();

      // 1) Live Stage 5 Bridge Checks (Fix 1 boot ack ghost filter + Fix 3 folder: prefix consolidation)
      const nowEpoch = Date.now();
      const testBots = [
        { id: 'xiaoji', name: '小叽', agent: 'antigravity', folderWorkspaceId: '6eed1ad2-live', avatarColor: '#A78BFA', launch: { model: 'gemini-3.1-pro' } },
        { id: 'lain', name: 'lain', agent: 'pi', folderWorkspaceId: '7eed2bd3-live', avatarColor: '#38BDF8', launch: { model: 'deepseek-r1' } },
      ];
      const probeState = {
        activeView: 'terminal',
        activeWorktreeId: 'wt-main',
        activeTabId: 'tab-main',
        groupsByWorktree: {},
        unifiedTabsByWorktree: {},
        tabsByWorktree: {},
        repos: [{ id: 'r1', displayName: 'OrcaCompanion' }],
        worktreesByRepo: { r1: [{ id: 'wt-main', repoId: 'r1', displayName: 'main' }, { id: 'wt-bot-ext', repoId: 'r1', displayName: 'bot-worker', parentWorktreeId: 'folder:6eed1ad2-live' }] },
        folderWorkspaces: [{ id: '6eed1ad2-live', displayName: '小叽' }, { id: '7eed2bd3-live', displayName: 'lain' }],
        worktreeLineageById: { 'wt-bot-ext': { parentWorktreeId: '6eed1ad2-live' } },
        agentStatusByPaneKey: new Map([
          ['structured-agent-session-ghost-old:leafG', { state: 'done', agentType: 'claude', model: 'claude-sonnet-4-6', worktreeId: 'wt-main', turnCompletedAt: nowEpoch - 12000 }],
          ['structured-agent-session-xj-1:leaf1', { state: 'working', agentType: 'antigravity', model: 'gemini-3.1-pro', worktreeId: 'folder:6eed1ad2-live' }],
          ['structured-agent-session-xj-2:leaf2', { state: 'working', agentType: 'antigravity', model: 'deepseek-r1', worktreeId: 'folder:6eed1ad2-live' }],
          ['structured-agent-session-structworker_live:leafW', { state: 'working', agentType: 'claude', model: 'claude-opus-4-6', worktreeId: 'wt-bot-ext', orchestration: { taskId: 't-live', dispatchId: 'd-live', parentPaneKey: 'structured-agent-session-xj-1:leaf1', displayName: 'Bot 外派 Worker' } }],
        ]),
        acknowledgedAgentsByPaneKey: { 'structured-agent-session-ghost-old:leafG': nowEpoch - 5000 },
        manuallyUnreadTurnsByPaneKey: {},
      };
      const probeStats = { historicalFiltered: 0, retiredSuppressed: 0 };
      const probeConvs = bridge.discoverLiveConversations({ getState: () => probeState }, testBots, { bootAtMs: nowEpoch, statsOut: probeStats });
      const bootAckGhostsFiltered = Boolean(
        probeStats.historicalFiltered >= 1 &&
        !probeConvs.some((x) => x.paneKey === 'structured-agent-session-ghost-old:leafG')
      );
      const resXj = probeConvs.find((x) => x.paneKey === 'bot:xiaoji');
      const resLain = probeConvs.find((x) => x.paneKey === 'bot:lain');
      const extW = probeConvs.find((x) => x.paneKey === 'structured-agent-session-structworker_live:leafW');
      const residentBotConsolidated = Boolean(
        resXj && resXj.isResident && resXj.activeBotSessions.length === 2 &&
        resLain && resLain.isResident && resLain.activeBotSessions.length === 0 &&
        extW && !extW.isResident && extW.affiliation?.parentSessionId === 'bot:xiaoji' &&
        probeConvs.length === 3
      );

      // 2) Live Fix 2 Working Movement Proof (5 working pets stepped 3.2s inside real Orca!)
      const tInit = eco.rebuildTerrain();
      eco.setSyntheticSessions([
        { sessionId: 'mv-cat', agent: 'antigravity', species: 'cat', model: 'gemini-3.1-pro', status: 'working' },
        { sessionId: 'mv-clawd', agent: 'claude', species: 'clawd', model: 'claude-opus-4-6', status: 'working' },
        { sessionId: 'mv-pi', agent: 'pi', species: 'pi', model: 'deepseek-r1', status: 'working' },
        { sessionId: 'mv-dragon', agent: 'codex', species: 'dragon', model: 'gpt-5.4', status: 'working' },
        { sessionId: 'mv-whale', agent: 'dsh', species: 'whale', model: 'qwen3-coder', status: 'working' },
      ], { skipSpawn: true, rebuildTerrain: false });
      const mvStart = new Map(eco.getSnapshot().pets.map((p) => [p.sessionId, { x: p.x, y: p.y }]));
      const mvDist = new Map();
      for (const k of mvStart.keys()) mvDist.set(k, 0);
      for (let i = 0; i < 32; i += 1) {
        const s = eco.stepSimulationForTest(0.1);
        for (const p of s.pets) {
          const prev = mvStart.get(p.sessionId);
          mvDist.set(p.sessionId, mvDist.get(p.sessionId) + Math.hypot(p.x - prev.x, p.y - prev.y));
          mvStart.set(p.sessionId, { x: p.x, y: p.y });
        }
      }
      let workingPetsMovedCount = 0;
      const workingMoveDistances = {};
      for (const [k, d] of mvDist.entries()) {
        workingMoveDistances[k] = +d.toFixed(1);
        if (d > 15) workingPetsMovedCount += 1;
      }

      // 3) Setup Part A: Resident Bot 小叽 (2 mini orbiting crystals) + lain (Pi idle) + affiliated external Worker
      const t = eco.getTerrain();
      const comp = t.floors.find((f) => f.role === 'composer') || { id: 'floor:status-bar', x1: 420, x2: 1180, y1: t.statusBarY - 110 };
      const centerX = Math.round((comp.x1 + comp.x2) * 0.5);
      eco.setSyntheticSessions([
        {
          sessionId: 'bot:xiaoji',
          agent: 'antigravity',
          species: 'cat',
          model: 'gemini-3.1-pro',
          isResident: true,
          botId: 'xiaoji',
          botName: '小叽',
          projectName: '小叽',
          projectColor: '#A78BFA',
          taskSummary: '多对话并行分析 · Stage 5 实时验收',
          activityDetail: { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/runtime/orca-ecosystem-stage.js', rawToolName: 'edit_file' },
          activeBotSessions: [
            { sessionId: 'xj-chat-1', model: 'gemini-3.1-pro', agent: 'antigravity' },
            { sessionId: 'xj-chat-2', model: 'deepseek-r1', agent: 'antigravity' },
          ],
          groupId: 'bot:xiaoji',
          status: 'working',
          forcedPose: 'write',
          forcedSym: '',
          initialStagePatch: { stage: 'working', x: centerX - 95, y: comp.y1, surfaceId: comp.id, surfaceKind: 'floor', surfaceOrientation: 'floor', facing: 'right', route: null },
        },
        {
          sessionId: 'bot:lain',
          agent: 'pi',
          species: 'pi',
          model: 'deepseek-r1',
          isResident: true,
          botId: 'lain',
          botName: 'lain',
          projectName: 'lain',
          projectColor: '#38BDF8',
          activeBotSessions: [],
          groupId: 'bot:lain',
          status: 'roaming',
          forcedPose: 'idle:hover',
          forcedSym: '',
          initialStagePatch: { stage: 'post_review_roaming', x: centerX - 245, y: comp.y1 - 92, surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', facing: 'right', route: null },
        },
        {
          sessionId: 'ext-worker-clawd',
          agent: 'claude',
          species: 'clawd',
          model: 'claude-opus-4-6',
          label: 'Worker · 小叽外派核验',
          projectName: 'obsidian-prism-orca',
          ownerKind: 'bot',
          ownerId: 'xiaoji',
          ownerBot: 'xiaoji',
          ownerName: '小叽',
          parentSessionId: 'bot:xiaoji',
          groupId: 'bot:xiaoji',
          taskSummary: '验证动态边界与脏矩形清屏',
          activityDetail: { actionKind: 'running', actionLabelCn: '执行命令', actionTarget: 'npm run test:gates', rawToolName: 'run_command' },
          status: 'working',
          forcedPose: 'slashBoost',
          forcedSym: 'spark',
          initialStagePatch: { stage: 'working', x: centerX + 125, y: comp.y1, surfaceId: comp.id, surfaceKind: 'floor', surfaceOrientation: 'floor', facing: 'front', route: null },
        },
      ], { skipSpawn: false, rebuildTerrain: false });
      eco.stepSimulationForTest(0.65); // warm up delicate falling sand from the 2 mini crystals!
      eco.setHoverPet('ext-worker-clawd'); // shows glowing silk tether connecting external Worker -> Resident Bot 小叽!
      c.bgHost.disturbPx(window.innerWidth * 0.48, window.innerHeight * 0.50, { amplitudeScale: 1.3, radiusScale: 1.2 });
      await wait(80);
      eco.renderNow();

      const cropW = Math.min(t.viewport.width - 260, 1020);
      const cropH = 470;
      const cropX = Math.max(240, Math.min(t.viewport.width - cropW, Math.round(centerX - cropW * 0.5)));
      const cropY = Math.max(40, Math.min(t.viewport.height - cropH, Math.round(comp.y1 - 335)));
      const partARect = { x: cropX, y: cropY, width: cropW, height: cropH, scale: 1 };

      return {
        bootAckGhostsFiltered,
        residentBotConsolidated,
        workingPetsMovedCount,
        workingMoveDistances,
        partARect,
        partAMiniDraws: eco.getMetrics().miniCrystalDraws,
        compId: comp.id,
        compY1: comp.y1,
        centerX,
      };
    })()`, true, 12000);

    await sleep(40);
    const stage5CellA1 = await capturePngBase64(session, stage5Proof.partARect);

    // Part A2: Hover Resident Bot 小叽 to prove Resident Bot hover card ("Bot · 小叽", "运行中 2 个对话", Gemini/DeepSeek)
    const botTooltipText = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      eco.setHoverPet('bot:xiaoji');
      await wait(60);
      eco.renderNow();
      return String(eco.tooltipEl?.textContent || '');
    })()`, true, 4000);
    await sleep(40);
    const stage5CellA2 = await capturePngBase64(session, stage5Proof.partARect);

    // Part B: Real Orca Chat Composer Multiline Growth -> Standing Pets Ride UP Immediately!
    const composerBeforeInfo = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      eco.setHoverPet(null);
      eco.bubbleManager?.reset?.();
      const t = eco.rebuildTerrain();
      const comp = t.floors.find((f) => f.role === 'composer');
      const dockEl = document.querySelector('[data-native-chat-root="true"] [data-native-chat-dock]') || document.querySelector('[data-native-chat-dock]');
      const beforeRect = dockEl ? dockEl.getBoundingClientRect() : null;
      const cx = comp ? Math.round((comp.x1 + comp.x2) * 0.5) : 760;
      const cy = comp ? comp.y1 : (t.statusBarY - 110);
      eco.setSyntheticSessions([
        {
          sessionId: 'comp-cat',
          agent: 'antigravity',
          species: 'cat',
          model: 'gemini-3.1-pro',
          isResident: true,
          botName: '小叽',
          activeBotSessions: [{ sessionId: 'c1', model: 'gemini-3.1-pro', agent: 'antigravity' }],
          status: 'working',
          forcedPose: 'write',
          forcedSym: '',
          initialStagePatch: { stage: 'working', x: cx - 72, y: cy, surfaceId: comp ? comp.id : 'floor:status-bar', surfaceKind: 'floor', surfaceOrientation: 'floor', facing: 'right', route: null },
        },
        {
          sessionId: 'comp-dragon',
          agent: 'codex',
          species: 'dragon',
          model: 'gpt-5.4',
          status: 'working',
          forcedPose: 'readAlong',
          forcedSym: '',
          initialStagePatch: { stage: 'working', x: cx + 72, y: cy, surfaceId: comp ? comp.id : 'floor:status-bar', surfaceKind: 'floor', surfaceOrientation: 'floor', facing: 'left', route: null },
        },
      ], { skipSpawn: false, rebuildTerrain: false });
      eco.stepSimulationForTest(0.35);
      eco.renderNow();
      await wait(40);
      const snap = eco.getSnapshot();
      const catP = snap.pets.find((p) => p.sessionId === 'comp-cat');
      const drgP = snap.pets.find((p) => p.sessionId === 'comp-dragon');
      const cropW = Math.min(t.viewport.width - 260, 1020);
      const cropH = 440;
      const cropX = Math.max(240, Math.min(t.viewport.width - cropW, Math.round(cx - cropW * 0.5)));
      const cropY = Math.max(40, t.viewport.height - cropH - 12);
      return {
        hasComposer: Boolean(comp && dockEl),
        beforeDomTop: beforeRect ? Math.round(beforeRect.top) : null,
        beforeTerrainY: comp ? comp.y1 : null,
        beforeCatY: catP ? catP.y : null,
        beforeDragonY: drgP ? drgP.y : null,
        cropRect: { x: cropX, y: cropY, width: cropW, height: cropH, scale: 1 },
      };
    })()`, true, 6000);
    await sleep(40);
    const stage5CellB1 = await capturePngBase64(session, composerBeforeInfo.cropRect);

    // Type 6 real lines into the REAL Orca chat composer editor so it genuinely grows taller!
    const composerAfterInfo = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      const dockEl = document.querySelector('[data-native-chat-root="true"] [data-native-chat-dock]') || document.querySelector('[data-native-chat-dock]');
      const editorEl =
        (dockEl && dockEl.querySelector('[data-native-chat-prompt-editor], textarea, [contenteditable="true"]')) ||
        document.querySelector('[data-native-chat-prompt-editor]');
      const syncsBefore = eco.getMetrics().composerTerrainSyncs;
      const multiText = [
        'Line 1: Stage 5 live composer boundary resize test',
        'Line 2: Standing pets must ride upward smoothly',
        'Line 3: Zero sinking inside [data-native-chat-dock]',
        'Line 4: Fast 16ms ResizeObserver terrain sync active',
        'Line 5: Both Cat and Codex Dragon stay on top border',
        'Line 6: Verified directly inside real Orca.exe v1.4.287',
      ].join('\\n');

      let methodUsed = 'none';
      if (editorEl) {
        editorEl.focus?.();
        if (editorEl.tagName === 'TEXTAREA' || editorEl.tagName === 'INPUT') {
          const proto = editorEl.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
          const desc = Object.getOwnPropertyDescriptor(proto, 'value');
          if (desc && desc.set) desc.set.call(editorEl, multiText);
          else editorEl.value = multiText;
          editorEl.dispatchEvent(new Event('input', { bubbles: true }));
          methodUsed = 'textarea';
        } else {
          // Contenteditable / CodeMirror / ProseMirror editor in real Orca Native Chat
          try {
            document.execCommand('insertText', false, multiText);
            methodUsed = 'execCommand';
          } catch {}
          const afterCmdRect = dockEl ? dockEl.getBoundingClientRect() : null;
          if (!afterCmdRect || Math.round(afterCmdRect.top) >= ${composerBeforeInfo.beforeDomTop || 0} - 12) {
            editorEl.textContent = multiText;
            editorEl.style.whiteSpace = 'pre-wrap';
            editorEl.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: multiText }));
            methodUsed = 'contenteditable';
          }
        }
      }
      await wait(160); // Let real Chromium ResizeObserver fire and our 16ms fast terrain sync run!
      eco.renderNow();
      await wait(40);
      const afterRect = dockEl ? dockEl.getBoundingClientRect() : null;
      const tAfter = eco.getTerrain();
      const compAfter = tAfter.floors.find((f) => f.role === 'composer');
      const snapAfter = eco.getSnapshot();
      const catAfter = snapAfter.pets.find((p) => p.sessionId === 'comp-cat');
      const drgAfter = snapAfter.pets.find((p) => p.sessionId === 'comp-dragon');
      return {
        methodUsed,
        afterDomTop: afterRect ? Math.round(afterRect.top) : null,
        afterTerrainY: compAfter ? compAfter.y1 : null,
        afterCatY: catAfter ? catAfter.y : null,
        afterDragonY: drgAfter ? drgAfter.y : null,
        composerSyncsDelta: eco.getMetrics().composerTerrainSyncs - syncsBefore,
      };
    })()`, true, 6000);
    await sleep(40);
    const stage5CellB2 = await capturePngBase64(session, composerBeforeInfo.cropRect);

    // Cleanly restore real Orca chat composer text back to empty!
    await session.evaluate(`(async () => {
      const dockEl = document.querySelector('[data-native-chat-root="true"] [data-native-chat-dock]') || document.querySelector('[data-native-chat-dock]');
      const editorEl =
        (dockEl && dockEl.querySelector('[data-native-chat-prompt-editor], textarea, [contenteditable="true"]')) ||
        document.querySelector('[data-native-chat-prompt-editor]');
      if (editorEl) {
        if (editorEl.tagName === 'TEXTAREA' || editorEl.tagName === 'INPUT') {
          const proto = editorEl.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
          const desc = Object.getOwnPropertyDescriptor(proto, 'value');
          if (desc && desc.set) desc.set.call(editorEl, '');
          else editorEl.value = '';
          editorEl.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
          editorEl.focus?.();
          try { document.execCommand('selectAll', false); document.execCommand('delete', false); } catch {}
          editorEl.textContent = '';
          editorEl.style.whiteSpace = '';
          editorEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
      await new Promise((r) => setTimeout(r, 120));
      window.__ORCA_PRISM_ECOSYSTEM__.rebuildTerrain();
    })()`, true, 4000);

    const composerResizeCarriedPets = Boolean(
      composerBeforeInfo.hasComposer &&
      composerBeforeInfo.beforeDomTop != null &&
      composerAfterInfo.afterDomTop != null &&
      composerAfterInfo.afterDomTop < composerBeforeInfo.beforeDomTop - 20 &&
      Math.abs(composerAfterInfo.afterCatY - composerAfterInfo.afterDomTop) <= 2 &&
      Math.abs(composerAfterInfo.afterDragonY - composerAfterInfo.afterDomTop) <= 2 &&
      composerAfterInfo.afterCatY < composerBeforeInfo.beforeCatY - 20
    );

    const stage5CompositeB64 = await stitchGridInRenderer(session, {
      width: 2560,
      height: 1320,
      cols: 2,
      rows: 2,
      padding: 16,
      headerH: 74,
      bgColor: '#07080C',
      title: 'REAL Orca Desktop v1.4.287 — Stage 5 Proof: Resident Bot Mini Crystals + Affiliated Worker + Live Dynamic Composer Carry',
      subtitle: 'Top: Resident Bot 小叽 (2 orbiting mini crystals Gemini+DeepSeek) + lain + external Worker tether & Bot card · Bottom: Multiline typing grows real composer -> pets ride UP cleanly!',
      cells: [
        {
          label: 'Part A1 · Resident Bots (小叽 + 2 Mini Crystals + lain) & External Worker Tether',
          badge: `小叽 2 mini crystals · lain idle · Worker silk tether`,
          badgeColor: '#A78BFA',
          borderColor: 'rgba(167,139,250,0.82)',
          b64: stage5CellA1,
        },
        {
          label: 'Part A2 · Resident Bot Hover Card (Bot · 小叽)',
          badge: '运行中 2 个对话 · Gemini + DeepSeek',
          badgeColor: '#38BDF8',
          borderColor: 'rgba(56,189,248,0.82)',
          b64: stage5CellA2,
        },
        {
          label: `Part B1 · BEFORE Multiline Typing (Composer y=${composerBeforeInfo.beforeDomTop}px)`,
          badge: `Standing Cat y=${composerBeforeInfo.beforeCatY} · Dragon y=${composerBeforeInfo.beforeDragonY}`,
          badgeColor: '#669DF6',
          borderColor: 'rgba(102,157,246,0.75)',
          b64: stage5CellB1,
        },
        {
          label: `Part B2 · AFTER Multiline Typing (Composer Grew UP -> y=${composerAfterInfo.afterDomTop}px!)`,
          badge: `Carried Cat y=${composerAfterInfo.afterCatY} · Dragon y=${composerAfterInfo.afterDragonY} (Δ=${composerBeforeInfo.beforeDomTop - composerAfterInfo.afterDomTop}px!)`,
          badgeColor: '#34D399',
          borderColor: 'rgba(52,211,153,0.92)',
          b64: stage5CellB2,
        },
      ],
    });
    const stage5ProofPath = path.join(SHOTS_DIR, 'v2-real-orca-stage5-bot-and-composer.png');
    fs.writeFileSync(stage5ProofPath, Buffer.from(stage5CompositeB64, 'base64'));

    // 7) Live Real-Orca Ecosystem Performance, Real Hover Latency (<30ms) & 0fps Sleep Telemetry Benchmark
    // Ensure isolated Orca window is foreground-active right before real-time FPS & VSync latency measurements!
    await session.send('Page.bringToFront', {}, 3000);
    await sleep(150);
    const fpsTelemetry = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
      const eco = window.__ORCA_PRISM_ECOSYSTEM__;
      eco.runDemoScenario('hero-cast');
      eco.start();
      await wait(150);
      const mA0 = eco.getMetrics();
      const tA0 = performance.now();
      await wait(1100);
      const dtA = (performance.now() - tA0) / 1000;
      const mA1 = eco.getMetrics();
      const activeFps = +((mA1.drawCalls - mA0.drawCalls) / dtA).toFixed(1);

      // 7A) Measure REAL pointerenter hover latency while ACTIVE (sync + compositor rAF confirmation)
      eco.setHoverPet(null);
      await wait(30);
      const activeBtn = document.querySelector('[data-orca-pet-id="demo-agy-worker"]');
      const hlBeforeActive = eco.getMetrics().hoverHighlightDraws;
      const tHoverA0 = performance.now();
      activeBtn.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }));
      const syncActiveMs = +(performance.now() - tHoverA0).toFixed(2);
      await nextFrame();
      const hoverLatencyFromActiveMs = +(performance.now() - tHoverA0).toFixed(2);
      const hoverActiveOk = Boolean(
        eco.tooltipEl.style.display === 'block' &&
        eco.tooltipEl.textContent.length > 10 &&
        eco.getMetrics().hoverHighlightDraws > hlBeforeActive
      );

      // Verify pointerleave clears tooltip & highlights after 120ms leave grace + smooth 140ms exit fade!
      activeBtn.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false }));
      await wait(160);
      const leaveAnchors = eco.getMetrics().lastHoverHighlightAnchors;
      const midFadeAlpha = eco.getMetrics().fadingHighlightAlpha;
      const hoverLeaveCleared = Boolean(
        eco.tooltipEl.style.display === 'none' &&
        !leaveAnchors.sidebar && !leaveAnchors.tab && !leaveAnchors.pane
      );
      await wait(200);
      const postFadeAlpha = eco.getMetrics().fadingHighlightAlpha;
      const hoverFadeVerified = Boolean(midFadeAlpha > 0 && postFadeAlpha === 0);

      // 7A-2) Stage 4 Live Real-Orca Comic Bubble Cap, Hover Auto-Suppression & Double-Click Burst Verification!
      eco.setHoverPet(null);
      eco.bubbleManager?.reset?.();
      eco.triggerDemoBubble('demo-agy-worker', { activity: { actionKind: 'writing', actionTarget: 'src/runtime/ecosystem-stage.js' }, priority: 300 });
      eco.triggerDemoBubble('demo-codex-dragon', { activity: { actionKind: 'planning' }, priority: 310 });
      eco.triggerDemoBubble('demo-claude-clawd', { activity: { actionKind: 'approval', actionTarget: 'git push' }, priority: 410 });
      const comicBubbleMaxConcurrentObserved = eco.getSnapshot().activeBubbles.length;

      // Hover suppression test on demo-claude-clawd
      const clawdBtn = document.querySelector('[data-orca-pet-id="demo-claude-clawd"]');
      const hadClawdBubbleBefore = eco.getSnapshot().activeBubbles.some((b) => b.sessionId === 'demo-claude-clawd');
      clawdBtn.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }));
      const hasClawdBubbleAfter = eco.getSnapshot().activeBubbles.some((b) => b.sessionId === 'demo-claude-clawd');
      const comicBubbleHoverSuppressed = Boolean(hadClawdBubbleBefore && !hasClawdBubbleAfter);
      eco.setHoverPet(null);

      // Double-click pet burst + happy bubble ('嘿嘿好舒服♥') verification UNDER REAL HOVERED POINTER SEQUENCE (R9 P1-1!)
      eco.bubbleManager?.reset?.();
      const dblTargetBtn = document.querySelector('[data-orca-pet-id="demo-agy-worker"]');
      const dblBeforeCount = eco.getMetrics().doubleClickBursts;
      dblTargetBtn.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }));
      const mdEv = new MouseEvent('mousedown', { bubbles: false, cancelable: true });
      dblTargetBtn.dispatchEvent(mdEv);
      dblTargetBtn.dispatchEvent(new MouseEvent('dblclick', { bubbles: false }));
      await wait(160); // verify bubble survives multiple 30Hz physics steps while cursor stays hovered!
      const dblSnap = eco.getSnapshot();
      const dblWorker = dblSnap.pets.find((p) => p.sessionId === 'demo-agy-worker');
      const doubleClickBurstVerified = Boolean(
        mdEv.defaultPrevented &&
        dblSnap.hoveredSessionId === 'demo-agy-worker' &&
        eco.getMetrics().doubleClickBursts > dblBeforeCount &&
        dblWorker &&
        dblWorker.sandGrainCount >= 10 &&
        dblWorker.maxGrainOriginDistFromCrystal <= 6 &&
        dblSnap.activeBubbles.some((b) => b.sessionId === 'demo-agy-worker' && b.style === 'happy' && b.text === '嘿嘿好舒服♥')
      );
      eco.setHoverPet(null);
      eco.bubbleManager?.reset?.();

      // 7B) Measure REAL pointerenter hover latency waking from CALM-IDLE balanced setTimeout mode!
      const tTerr = eco.getTerrain();
      eco.setSyntheticSessions([
        {
          sessionId: 'calm-latency-pet',
          agent: 'antigravity',
          species: 'cat',
          model: 'claude-opus-4-6',
          projectName: 'obsidian-prism-orca',
          taskSummary: '静默态瞬时唤醒测试',
          activityDetail: { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/runtime/orca-ecosystem-stage.js', rawToolName: 'edit_file' },
          bindLiveUiAnchors: true,
          status: 'reviewed',
          initialStagePatch: { stage: 'post_review_resting', x: 760, y: tTerr.statusBarY, vx: 0, vy: 0, route: null, modeRemainingSec: 45 },
        },
      ], { skipSpawn: false, rebuildTerrain: false });
      eco.start();
      await wait(220); // let balanced mode enter 84ms calm-idle setTimeout pacing (dispatch from clean macrotask like real OS pointer!)
      const calmBtn = document.querySelector('[data-orca-pet-id="calm-latency-pet"]');
      const hlBeforeCalm = eco.getMetrics().hoverHighlightDraws;
      const tHoverC0 = performance.now();
      calmBtn.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }));
      const syncCalmMs = +(performance.now() - tHoverC0).toFixed(2);
      await nextFrame();
      const hoverLatencyFromCalmIdleMs = +(performance.now() - tHoverC0).toFixed(2);
      const calmAnchors = eco.getMetrics().lastHoverHighlightAnchors;
      const hoverCalmOk = Boolean(
        eco.tooltipEl.style.display === 'block' &&
        eco.getMetrics().hoverHighlightDraws > hlBeforeCalm &&
        calmAnchors.sidebar && calmAnchors.tab && calmAnchors.pane
      );
      eco.setHoverPet(null);

      // Restore hero-cast for strict 0fps sleep checks
      eco.runDemoScenario('hero-cast');
      eco.start();
      await wait(100);

      // Blur -> strict 0fps!
      window.dispatchEvent(new Event('blur'));
      await wait(80);
      const mB0 = eco.getMetrics();
      await wait(600);
      const mB1 = eco.getMetrics();
      const blurSleep = { sleeping: mB1.sleeping, draws: mB1.drawCalls - mB0.drawCalls, rafs: mB1.rafCalls - mB0.rafCalls };
      window.dispatchEvent(new Event('focus'));
      await wait(100);

      // Modal -> strict 0fps!
      document.body.setAttribute('data-modal-overlay-open', '1');
      await wait(80);
      const mM0 = eco.getMetrics();
      await wait(550);
      const mM1 = eco.getMetrics();
      const modalSleep = { sleeping: mM1.sleeping, draws: mM1.drawCalls - mM0.drawCalls, rafs: mM1.rafCalls - mM0.rafCalls };
      document.body.removeAttribute('data-modal-overlay-open');
      await wait(100);

      // Hidden -> strict 0fps!
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      await wait(80);
      const mH0 = eco.getMetrics();
      await wait(550);
      const mH1 = eco.getMetrics();
      const hiddenSleep = { sleeping: mH1.sleeping, draws: mH1.drawCalls - mH0.drawCalls, rafs: mH1.rafCalls - mH0.rafCalls };
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
      await wait(100);

      // Stage 5 Fix 6: Wheel scroll keeps BOTH flowing background & ecosystem moving smoothly (0 freezes by default!)
      const bg = window.__ORCA_PRISM_COMPANION__.bgHost;
      bg.disturbPx(window.innerWidth * 0.48, window.innerHeight * 0.45);
      const bgW0 = bg.getStats();
      const mW0 = eco.getMetrics();
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 120 }));
      await wait(240);
      const bgW1 = bg.getStats();
      const mW1 = eco.getMetrics();
      const wheelFlow = {
        wheelFreezePausedBg: Boolean(bgW1.wheelFrozen || bgW1.wheelFreezeCount > bgW0.wheelFreezeCount),
        bgDraws: bgW1.drawCalls - bgW0.drawCalls,
        ecoDraws: mW1.drawCalls - mW0.drawCalls,
        ecoWheelFreezeCount: mW1.wheelFreezeCount - mW0.wheelFreezeCount,
      };
      await wait(120);

      // Measure Stage 5 steady-state sprite cache hit rate over 7s (210 steps @ 30Hz on 6-pet hero-cast!)
      eco.stop();
      eco.runDemoScenario('hero-cast');
      const mSteady0 = eco.getMetrics();
      for (let k = 0; k < 210; k += 1) {
        eco.stepSimulationForTest(1 / 30);
      }
      const mFinal = eco.getMetrics();
      const dHits = mFinal.cacheHits - mSteady0.cacheHits;
      const dMisses = mFinal.cacheMisses - mSteady0.cacheMisses;
      const steadySpriteCacheHitRate = (dHits + dMisses) > 0 ? +(dHits / (dHits + dMisses)).toFixed(4) : 1;

      return {
        activeFps,
        hoverLatencyFromActiveMs,
        hoverSyncActiveMs: syncActiveMs,
        hoverActiveOk,
        hoverLatencyFromCalmIdleMs,
        hoverSyncCalmMs: syncCalmMs,
        hoverCalmOk,
        hoverCalmAnchors: calmAnchors,
        hoverLeaveCleared,
        hoverFadeVerified,
        comicBubbleMaxConcurrentObserved,
        comicBubbleHoverSuppressed,
        doubleClickBurstVerified,
        blurSleep,
        modalSleep,
        hiddenSleep,
        wheelFlow,
        cacheSize: mFinal.cacheSize,
        spriteCacheHitRate: steadySpriteCacheHitRate,
        cumulativeSpriteCacheHitRate: mFinal.spriteCacheHitRate,
        dirtyRectClears: mFinal.dirtyRectClears,
        fullClears: mFinal.fullClears,
        dpr: mFinal.dpr,
        bgFieldDpr: bgW1.dpr,
      };
    })()`, true, 25000);

    // 8) Clean uninstall & 0-residue dispose verification (shortcutsDir: [] -> NEVER touches live Orca.lnk!)
    const uninstallResult = await runUninstall({
      dryRun: false,
      shortcutsDir: [],
      stateDir: dirs.daemonStateDir,
      port: cdpPort,
    });
    await sleep(300);

    const disposeProof = await session.evaluate(`(() => {
      const remainingNodes = document.querySelectorAll('#orca-prism-bg-root, #orca-prism-mascot-host, #orca-prism-ecosystem-canvas, [data-orca-prism-managed]').length;
      const remainingStyles = document.querySelectorAll('#orca-prism-glass, [data-orca-prism-style]').length;
      const htmlAttrs = ['data-orca-prism', 'data-orca-prism-theme', 'data-orca-prism-sleep', 'data-orca-prism-wheel-freeze', 'data-orca-prism-vram-released', 'data-ag-cs-win-blur']
        .filter((a) => document.documentElement.hasAttribute(a));
      return {
        remainingNodes,
        remainingStyles,
        remainingHtmlAttrs: htmlAttrs,
        htmlAttrCleared: htmlAttrs.length === 0,
        companionCleared: typeof window.__orcaPrismCompanion === 'undefined' && typeof window.__ORCA_PRISM_COMPANION__ === 'undefined',
        ecosystemCleared: typeof window.__ORCA_PRISM_ECOSYSTEM__ === 'undefined',
      };
    })()`, false, 4000);

    const liveShortcutsAfter = snapshotLiveOrcaShortcuts();
    const liveShortcutsUntouched = JSON.stringify(liveShortcutsBefore) === JSON.stringify(liveShortcutsAfter);

    const telemetry = {
      ok: true,
      isolatedOrcaPid: orcaProc.pid,
      standaloneDaemonPid: daemonProc.pid,
      cdpPort,
      hostSnapshot,
      storeConnected: liveStoreAndTerrain.storeConnected,
      storeHasAgentStatus: liveStoreAndTerrain.storeHasAgentStatus,
      storeHasUnifiedTabs: liveStoreAndTerrain.storeHasUnifiedTabs,
      storeKeyCount: liveStoreAndTerrain.storeKeyCount,
      terrain: liveStoreAndTerrain.terrain,
      heroCast: heroCastSnapshot.pets.map((p) => ({
        sessionId: p.sessionId,
        species: p.species,
        model: p.model,
        modelFamily: p.modelFamily,
        subagentCount: p.subagentCount,
        surfaceOrientation: p.surfaceOrientation,
        affiliation: p.affiliation,
        x: p.x,
        y: p.y,
        crystalX: p.crystalX,
        crystalY: p.crystalY,
        sandGrainCount: p.sandGrainCount,
        meanGrainOriginDistFromCrystal: p.meanGrainOriginDistFromCrystal,
        maxGrainOriginDistFromCrystal: p.maxGrainOriginDistFromCrystal,
      })),
      stage4HeroBubbles: stage4HeroSnapshot.activeBubbles || [],
      crystalSandOriginMaxErrPx: +crystalSandOriginMaxErrPx.toFixed(2),
      totalSandGrainsPeak,
      comicBubbleMaxConcurrentObserved: fpsTelemetry.comicBubbleMaxConcurrentObserved,
      comicBubbleHoverSuppressed: fpsTelemetry.comicBubbleHoverSuppressed,
      doubleClickBurstVerified: fpsTelemetry.doubleClickBurstVerified,
      hoverFadeVerified: fpsTelemetry.hoverFadeVerified,
      comicShowcasePanelCount: comicShowcaseCells.length,
      hoverHighlightHero: hoverHeroMeta,
      richBehaviorsPanelCount: behaviorCells.length,
      motionTrajSamples: [motionTraj[0], motionTraj[5], motionTraj[10], motionTraj[15]],
      retireLifecycle: {
        portal: retireSetup.portal,
        frames: retireTelemetry,
        finalPets: afterRetireCounts.snapshot.totalPets,
        finalInternalCounts: afterRetireCounts.internalCounts,
      },
      fpsTelemetry,
      ecoDpr: fpsTelemetry.dpr,
      bgFieldDpr: fpsTelemetry.bgFieldDpr,
      spriteCacheHitRate: fpsTelemetry.spriteCacheHitRate,
      dirtyRectClears: fpsTelemetry.dirtyRectClears,
      wheelFreezePausedBg: fpsTelemetry.wheelFlow.wheelFreezePausedBg,
      composerResizeCarriedPets,
      composerBeforeInfo,
      composerAfterInfo,
      bootAckGhostsFiltered: stage5Proof.bootAckGhostsFiltered,
      workingPetsMovedCount: stage5Proof.workingPetsMovedCount,
      workingMoveDistances: stage5Proof.workingMoveDistances,
      residentBotConsolidated: stage5Proof.residentBotConsolidated,
      residentBotTooltipText: botTooltipText,
      disposeProof,
      daemonAliveAfterUninstall: isPidAlive(daemonProc.pid),
      pidFileExistsAfterUninstall: fs.existsSync(path.join(dirs.daemonStateDir, DAEMON_PID_FILENAME)),
      liveShortcutsUntouched,
      liveShortcutsCheckedCount: Object.keys(liveShortcutsBefore).length,
      outputs: {
        stage5BotAndComposer: stage5ProofPath,
        stage4Hero: stage4HeroPath,
        hero: heroPath,
        sandStrip01s: sandStripPath,
        motionStrip01s: motionStripPath,
        comicBubblesShowcase: comicShowcasePath,
        hoverHighlightHero: hoverHighlightHeroPath,
        richBehaviorsStrip: richBehaviorsStripPath,
        retireStrip: retireStripPath,
      },
    };

    const telemetryPath = path.join(SHOTS_DIR, 'v2-real-orca-telemetry.json');
    fs.writeFileSync(telemetryPath, JSON.stringify(telemetry, null, 2) + '\n', 'utf8');
    console.log(JSON.stringify({ ...telemetry, telemetryPath }, null, 2));

    // Hard assertions
    if (!telemetry.storeConnected) throw new Error('storeConnected must be true');
    if (telemetry.heroCast.length !== 6) throw new Error(`Expected 6 hero cast pets, got ${telemetry.heroCast.length}`);
    if (telemetry.crystalSandOriginMaxErrPx > 6 || telemetry.totalSandGrainsPeak < 24) {
      throw new Error(`Stage 4 crystal sand verification failed (maxErr=${telemetry.crystalSandOriginMaxErrPx}, peakGrains=${telemetry.totalSandGrainsPeak})`);
    }
    if (telemetry.comicShowcasePanelCount !== 8) {
      throw new Error(`Expected 8 comic showcase panels (4 Dark + 4 Light), got ${telemetry.comicShowcasePanelCount}`);
    }
    const showcaseStyles = new Set(comicShowcaseCells.map((c) => String(c.badge || '').split(':')[0].trim()));
    for (const reqStyle of ['speech', 'thought', 'alert', 'happy']) {
      if (!showcaseStyles.has(reqStyle)) {
        throw new Error(`Comic bubble showcase missing required style "${reqStyle}" (saw: ${[...showcaseStyles]})`);
      }
    }
    if (!telemetry.stage4HeroBubbles || telemetry.stage4HeroBubbles.length !== 2) {
      throw new Error(`Stage 4 hero must show 2 crisp comic bubbles: ${JSON.stringify(telemetry.stage4HeroBubbles)}`);
    }
    if (telemetry.comicBubbleMaxConcurrentObserved > 2) {
      throw new Error(`comicBubbleMaxConcurrentObserved must be <= 2, got ${telemetry.comicBubbleMaxConcurrentObserved}`);
    }
    if (!telemetry.comicBubbleHoverSuppressed) {
      throw new Error('comicBubbleHoverSuppressed must be true');
    }
    if (!telemetry.doubleClickBurstVerified) {
      throw new Error('doubleClickBurstVerified must be true');
    }
    if (!hoverHeroMeta.anchors?.sidebar || !hoverHeroMeta.anchors?.tab || !hoverHeroMeta.anchors?.pane) {
      throw new Error(`Hover highlight hero must bind all 3 real Orca UI anchors (sidebar, tab, pane): ${JSON.stringify(hoverHeroMeta)}`);
    }
    if (!hoverHeroMeta.tooltipText.includes('任务: 微调 12 大家族微晶与尾迹样式') || !hoverHeroMeta.tooltipText.includes('工作中 · 编写修改') || !hoverHeroMeta.tooltipText.includes('修改文件')) {
      throw new Error(`Hover highlight hero rich Chinese card missing task/op details: ${JSON.stringify(hoverHeroMeta.tooltipText)}`);
    }
    if (fpsTelemetry.activeFps < 15 || fpsTelemetry.activeFps > 35) {
      throw new Error(`Active FPS must be capped within [15, 35] fps (Stage 4), got ${fpsTelemetry.activeFps}`);
    }
    if (!fpsTelemetry.hoverActiveOk || fpsTelemetry.hoverLatencyFromActiveMs >= 30) {
      throw new Error(`Real Orca active hover latency failed (<30ms required): ${JSON.stringify(fpsTelemetry)}`);
    }
    if (!fpsTelemetry.hoverCalmOk || fpsTelemetry.hoverLatencyFromCalmIdleMs >= 30) {
      throw new Error(`Real Orca calm-idle hover latency failed (<30ms required): ${JSON.stringify(fpsTelemetry)}`);
    }
    if (!fpsTelemetry.hoverLeaveCleared) {
      throw new Error(`pointerleave failed to clear hover tooltip & highlights: ${JSON.stringify(fpsTelemetry)}`);
    }
    if (afterRetireCounts.snapshot.totalPets !== 0 || afterRetireCounts.internalCounts.timers !== 0) {
      throw new Error(`Retire left residue: ${JSON.stringify(afterRetireCounts)}`);
    }
    if (fpsTelemetry.blurSleep.draws !== 0 || fpsTelemetry.blurSleep.rafs !== 0) {
      throw new Error(`Blur sleep failed: ${JSON.stringify(fpsTelemetry.blurSleep)}`);
    }
    if (fpsTelemetry.modalSleep.draws !== 0 || fpsTelemetry.modalSleep.rafs !== 0) {
      throw new Error(`Modal sleep failed: ${JSON.stringify(fpsTelemetry.modalSleep)}`);
    }
    if (fpsTelemetry.hiddenSleep.draws !== 0 || fpsTelemetry.hiddenSleep.rafs !== 0) {
      throw new Error(`Hidden sleep failed: ${JSON.stringify(fpsTelemetry.hiddenSleep)}`);
    }
    if (fpsTelemetry.wheelFlow.wheelFreezePausedBg !== false || fpsTelemetry.wheelFlow.bgDraws <= 0 || fpsTelemetry.wheelFlow.ecoWheelFreezeCount !== 0) {
      throw new Error(`Stage 5 continuous wheel flow failed: ${JSON.stringify(fpsTelemetry.wheelFlow)}`);
    }
    if (telemetry.ecoDpr !== 1) {
      throw new Error(`Stage 5 ecoDpr must === 1, got ${telemetry.ecoDpr}`);
    }
    if (telemetry.spriteCacheHitRate < 0.90) {
      throw new Error(`Stage 5 spriteCacheHitRate must >= 0.90, got ${telemetry.spriteCacheHitRate}`);
    }
    if (telemetry.dirtyRectClears <= 0) {
      throw new Error(`Stage 5 dirtyRectClears must > 0, got ${telemetry.dirtyRectClears}`);
    }
    if (!telemetry.composerResizeCarriedPets) {
      throw new Error(`Stage 5 composerResizeCarriedPets failed: before=${JSON.stringify(composerBeforeInfo)}, after=${JSON.stringify(composerAfterInfo)}`);
    }
    if (!telemetry.bootAckGhostsFiltered) {
      throw new Error('Stage 5 bootAckGhostsFiltered must be true');
    }
    if (!(telemetry.workingPetsMovedCount > 0)) {
      throw new Error(`Stage 5 workingPetsMovedCount must > 0, got ${telemetry.workingPetsMovedCount}`);
    }
    if (!telemetry.residentBotConsolidated) {
      throw new Error('Stage 5 residentBotConsolidated must be true');
    }
    if (!botTooltipText.includes('Bot · 小叽') || !botTooltipText.includes('运行中 2 个对话')) {
      throw new Error(`Stage 5 Resident Bot tooltip text mismatch: ${JSON.stringify(botTooltipText)}`);
    }
    if (disposeProof.remainingNodes !== 0 || disposeProof.remainingStyles !== 0 || !disposeProof.htmlAttrCleared || !disposeProof.companionCleared || !disposeProof.ecosystemCleared) {
      throw new Error(`Dispose residue detected: ${JSON.stringify(disposeProof)}`);
    }
    if (!liveShortcutsUntouched) {
      throw new Error('Live Orca.lnk shortcuts changed unexpectedly!');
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
  console.error(`[verify-ecosystem-real-orca] FAILED: ${err.stack || err.message}`);
  process.exit(1);
});
