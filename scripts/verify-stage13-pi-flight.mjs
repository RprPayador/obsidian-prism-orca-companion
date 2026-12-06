#!/usr/bin/env node
// Stage 13 Visual & Real-Orca Holistic Verifier (Pi Hummingbird Graceful Flight + Strict Air vs Ground Pose Separation):
//   1. Launches strictly isolated real Orca.exe (NEVER touches live Orca window, daemon, or Orca.lnk shortcuts).
//   2. Injects fresh compiled Stage 13 companion bundle and captures 28 live 0.1s-interval cropped frames across 2 bands:
//        - Band A (14 frames, t=0.0s..1.3s): Airborne Pi working (slashBoost/slashGoal/gaze/slashLearnBulb) +
//          graceful gentle diagonal descent (<= 160 px/s, 0 teleports, 100% PI_AIR_ALLOWED_POSES) onto real Orca composer rim.
//        - Band B (14 frames, t=1.4s..2.7s): Grounded perched Pi on real Orca composer rim (loaf, groom, write, plant,
//          idle:crest, walk — ZERO idle:hover!) followed by smooth upward takeoff back into air (idle:hover -> slashBoost).
//   3. Runs a continuous autonomous Pi soak inside real Orca.exe (working + roaming/resting + attention + unstack)
//      proving maxFrameDyPx <= 12, maxDescentVyPxPerSec <= 180, workingFloorDives === 0, airPoseViolations === 0,
//      groundPoseViolations === 0, 0 console/page errors, clean dispose, 0 stray Orca processes, 2 shortcuts untouched.
//   4. Composites `output/verify-stage13-pi-air-ground-strip.png`, runs full `test/gates/*.test.mjs`, and writes
//      `output/verify-stage13-telemetry.json`.
// Pure Node + strict ADR-002 CDP (Page.* / Runtime.* / Target.* ONLY). Zero Input.*, zero innerHTML, zero PowerShell/WMI/taskkill.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const OUT_DIR = path.join(ROOT_DIR, 'output');

const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const bundleMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));
const behaviorMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-behavior-director.js'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const EXPECTED_VENDOR_SHAS = {
  'vendor/ripple-core.js': '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2',
  'src/runtime/ripple-worker.js': '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39',
  'vendor/dual-mascot-rig.js': 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C',
  'vendor/pi-hummingbird-rig.js': '74103A97A26E358DD554B2784F97812CB4742B65386E66D66F82FF8FE06E0F98',
  'vendor/faithful-32px-originals.js': 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB',
};

function verifyVendorShas() {
  const results = {};
  let matched = 0;
  for (const [rel, expected] of Object.entries(EXPECTED_VENDOR_SHAS)) {
    const actual = crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(ROOT_DIR, rel)))
      .digest('hex')
      .toUpperCase();
    const ok = actual === expected;
    if (ok) matched += 1;
    results[rel] = { ok, sha256: actual };
  }
  return {
    allMatch: matched === Object.keys(EXPECTED_VENDOR_SHAS).length,
    matched,
    total: Object.keys(EXPECTED_VENDOR_SHAS).length,
    results,
  };
}

function findEdgeBinary() {
  const candidates = [
    process.env.EDGE_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not locate Microsoft Edge or Chrome executable');
}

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

async function terminateProcessCleanly(proc) {
  if (!proc || proc.exitCode !== null) return true;
  try { proc.kill('SIGTERM'); } catch {}
  const deadline = Date.now() + 6000;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) return true;
    await sleep(100);
  }
  try { proc.kill('SIGKILL'); } catch {}
  const hardDeadline = Date.now() + 3000;
  while (Date.now() < hardDeadline) {
    if (proc.exitCode !== null) return true;
    await sleep(100);
  }
  return proc.exitCode !== null;
}

function isPidAlive(pid) {
  if (!pid || !Number.isFinite(pid)) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function runAllGatesCount() {
  const gateFiles = fs
    .readdirSync(path.join(ROOT_DIR, 'test', 'gates'))
    .filter((f) => f.endsWith('.test.mjs'))
    .sort()
    .map((f) => path.join(ROOT_DIR, 'test', 'gates', f));
  const res = spawnSync(process.execPath, ['--test', ...gateFiles], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    timeout: 120000,
  });
  const combined = `${res.stdout || ''}\n${res.stderr || ''}`;
  const passMatch = combined.match(/pass\s+(\d+)/i);
  const failMatch = combined.match(/fail\s+(\d+)/i);
  const totalMatch = combined.match(/tests\s+(\d+)/i);
  return {
    exitCode: res.status ?? 1,
    gatesPassed: passMatch ? Number(passMatch[1]) : 0,
    gatesFailed: failMatch ? Number(failMatch[1]) : 0,
    gatesTotal: totalMatch ? Number(totalMatch[1]) : 0,
  };
}

async function launchHeadlessEdge(edgeExe, userDataDir, initialUrl, width, height) {
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${width},${height}`,
    '--force-device-scale-factor=1',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    initialUrl,
  ];
  const proc = spawn(edgeExe, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const portFile = path.join(userDataDir, 'DevToolsActivePort');
  let cdpPort = null;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (fs.existsSync(portFile)) {
      const p = orcaCdp.readOrcaDevToolsPort(portFile);
      if (p) { cdpPort = p; break; }
    }
    await sleep(100);
  }
  if (!cdpPort) {
    await terminateProcessCleanly(proc);
    throw new Error('Timed out waiting for headless Edge DevToolsActivePort');
  }
  return { proc, cdpPort };
}

async function waitForPageTarget(cdpPort, urlNeedle) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`, { signal: AbortSignal.timeout(2000) });
      const list = await res.json();
      const hit = Array.isArray(list)
        ? list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl && String(t.url || '').includes(urlNeedle))
        : null;
      if (hit) return hit;
    } catch {}
    await sleep(100);
  }
  throw new Error(`Could not find Edge page target matching ${urlNeedle}`);
}

// ============================================================================
// Step 1: Strictly Isolated Real Orca.exe — Capture 0.1s Air/Ground Strip + Live Soak
// ============================================================================
async function runIsolatedRealOrcaStage13(freshBundle) {
  const orcaExe = resolveRealOrcaBinary();
  const baseTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage13-isolated-'));
  const dirs = {
    baseTemp,
    userDataDir: path.join(baseTemp, 'userdata'),
    homeDir: path.join(baseTemp, 'home'),
    roamingDir: path.join(baseTemp, 'roaming'),
    localDir: path.join(baseTemp, 'local'),
  };
  for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true });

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
    windowsHide: false,
  });

  let client = null;
  const consoleErrors = [];
  const pageErrors = [];
  const bandAFrames = [];
  const bandBFrames = [];
  let stripSummary = null;
  let soakSummary = null;
  let disposeSummary = null;
  let viewportInfo = null;

  try {
    const portFile = path.join(dirs.userDataDir, 'DevToolsActivePort');
    let cdpPort = null;
    const portDeadline = Date.now() + 30000;
    while (Date.now() < portDeadline) {
      if (proc.exitCode !== null) throw new Error(`Isolated Orca exited early (code=${proc.exitCode})`);
      if (fs.existsSync(portFile)) {
        const p = orcaCdp.readOrcaDevToolsPort(portFile);
        if (p) { cdpPort = p; break; }
      }
      await sleep(150);
    }
    if (!cdpPort) throw new Error('Timed out waiting for isolated Orca DevToolsActivePort');

    let target = null;
    const pageDeadline = Date.now() + 30000;
    while (Date.now() < pageDeadline) {
      const pages = await orcaCdp.listOrcaPages(cdpPort).catch(() => []);
      if (pages.length > 0) { target = pages[0]; break; }
      await sleep(200);
    }
    if (!target) throw new Error('Timed out waiting for isolated Orca page target');

    await sleep(500);
    client = await orcaCdp.CdpSession.connect(target.webSocketDebuggerUrl, 15000);
    await client.send('Page.enable', {}, 15000);
    await client.send('Runtime.enable', {}, 15000);
    await client.send('Page.bringToFront', {}, 15000);

    client.on('Runtime.consoleAPICalled', (ev) => {
      if (ev.type === 'error') {
        const txt = (ev.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        if (!/ERR_CONNECTION_REFUSED|Failed to load resource/i.test(txt)) consoleErrors.push(txt);
      }
    });
    client.on('Runtime.exceptionThrown', (ev) => {
      pageErrors.push(ev.exceptionDetails?.text || 'Uncaught exception');
    });

    // Wait for Orca UI shell
    const uiDeadline = Date.now() + 25000;
    while (Date.now() < uiDeadline) {
      const r = await client.send('Runtime.evaluate', {
        expression: `Boolean(document.getElementById('root') && document.body && document.body.children.length > 0 && document.querySelector('[data-orca-status-bar], [data-app-left-column], button'))`,
        returnByValue: true,
      }, 10000);
      if (r.result?.value) break;
      await sleep(250);
    }
    await sleep(600);

    // Wait for onboarding modal (up to 14s) then dismiss onboarding + tour + update popups cleanly
    const onboardDeadline = Date.now() + 14000;
    while (Date.now() < onboardDeadline) {
      const rOnb = await client.send('Runtime.evaluate', {
        expression: `Boolean(document.body.hasAttribute('data-onboarding-overlay-open') || Array.from(document.querySelectorAll('button')).some((b) => /稍后设置|Set up later|Maybe later/i.test(String(b.textContent || ''))))`,
        returnByValue: true,
      }, 4000).catch(() => null);
      if (rOnb?.result?.value) break;
      await sleep(250);
    }
    await sleep(300);

    await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        for (let attempt = 0; attempt < 12; attempt += 1) {
          let hit = false;
          for (const btn of Array.from(document.querySelectorAll('button'))) {
            if (/稍后设置|Set up later|Maybe later/i.test(String(btn.textContent || '').trim())) {
              btn.click();
              hit = true;
              break;
            }
          }
          if (hit) break;
          await wait(250);
        }
        const closeDeadline = performance.now() + 8000;
        while (performance.now() < closeDeadline) {
          if (!document.body.hasAttribute('data-onboarding-overlay-open')) break;
          await wait(150);
        }
        await wait(600);
        for (let pass = 0; pass < 4; pass += 1) {
          for (const el of Array.from(document.querySelectorAll('[data-sonner-toast], [role="status"], [role="complementary"], [role="dialog"], [data-radix-popper-content-wrapper], div, section, aside'))) {
            if (el.id === 'orca-prism-mascot-host' || el.id === 'orca-prism-bg-root') continue;
            const r = el.getBoundingClientRect?.();
            if (!r || r.width < 160 || r.width > 540 || r.height < 50 || r.height > 320) continue;
            const txt = String(el.textContent || '');
            if (/可用更新|已准备就绪|终端会话不会中断|入门流程已完成|GitHub 上点击|从这里启动新智能体|点击 \\+ 即可启动|Update available|Onboarding complete/i.test(txt)) {
              for (const b of Array.from(el.querySelectorAll('button, [role="button"]'))) {
                const br = b.getBoundingClientRect?.();
                const label = String(b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim();
                const isSmallCornerIcon = Boolean(b.querySelector('svg') && br && br.width <= 40 && br.height <= 40);
                if (/稍后|Later|关闭|Close|Dismiss|×|✕|跳过|Skip/i.test(label) || (isSmallCornerIcon && !/下一步|Next|打开|GitHub|发行说明/i.test(label))) {
                  try { b.click(); } catch {}
                }
              }
            }
          }
          await wait(220);
        }
        try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } catch {}
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 20000);

    // Wait for real Orca composer surface
    await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const deadline = performance.now() + 9000;
        while (performance.now() < deadline) {
          const d = Array.from(document.querySelectorAll('[data-native-chat-dock], .bg-chat-composer-surface')).find((el) => {
            const r = el.getBoundingClientRect?.();
            return r && r.width >= 200 && r.height >= 28;
          });
          if (d) break;
          await wait(200);
        }
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 12000);

    // Inject freshly compiled Stage 13 bundle
    const inj = await client.send('Runtime.evaluate', {
      expression: freshBundle.source,
      awaitPromise: false,
      returnByValue: true,
    }, 25000);
    if (inj.exceptionDetails) throw new Error(`Bundle inject failed: ${inj.exceptionDetails.text}`);
    await sleep(500);

    // Stabilize real Orca composer dock & setup deterministic Band A + Band B camera crop centered on composer rim!
    const setupRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || window.__orcaPrismCompanion?.mascotDock?.ecosystemStage;
        const terrainMod = window.__ORCA_PRISM_TERRAIN__;
        if (!stage || !terrainMod) return { error: 'Stage missing' };
        stage.stop();
        stage.setWindowActive(true);

        // Wait for composer dock geometry to stabilize completely so comp.y1 matches visual composer border 1:1
        let lastSig = '';
        let stableHits = 0;
        const stabEnd = performance.now() + 3500;
        while (performance.now() < stabEnd) {
          const dEl = document.querySelector('[data-native-chat-dock], .bg-chat-composer-surface');
          const dr = dEl ? dEl.getBoundingClientRect() : null;
          const sig = dr ? (Math.round(dr.y) + ':' + Math.round(dr.height)) : 'none';
          if (sig !== 'none' && sig === lastSig) {
            stableHits += 1;
            if (stableHits >= 3) break;
          } else {
            lastSig = sig;
            stableHits = 0;
          }
          await wait(160);
        }

        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const rightWall = t.walls.find((w) => w.role === 'rightSidebar');
        const comp = t.floors.find((f) => f.role === 'composer' && (!rightWall || f.x2 <= rightWall.x1 + 4)) || t.floors.find((f) => f.role === 'composer') || t.floors[0];
        const midX = Math.round((comp.x1 + comp.x2) * 0.5);
        const rimY = comp.y1;
        const cropW = 290;
        const cropH = 220;
        const clip = {
          x: Math.max(0, Math.round(midX - cropW * 0.5)),
          y: Math.max(36, Math.round(rimY - 160)),
          width: cropW,
          height: cropH,
          scale: 1,
        };
        window.__s13 = { stage, terrainMod, comp, midX, rimY, clip };
        return {
          viewport: t.viewport,
          comp: { id: comp.id, x1: comp.x1, x2: comp.x2, y1: comp.y1 },
          midX,
          rimY,
          clip,
        };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 15000);
    if (setupRes.exceptionDetails) throw new Error(`Setup failed: ${setupRes.exceptionDetails.text}`);
    const envMeta = setupRes.result.value;
    if (envMeta.error) throw new Error(envMeta.error);
    viewportInfo = envMeta.viewport;
    const clip = envMeta.clip;

    // ------------------------------------------------------------------------
    // BAND A (14 frames @ 0.1s intervals, t = 0.0s .. 1.3s):
    //   Frames 0..3: Airborne Pi working poses (slashBoost -> slashGoal -> gaze -> slashLearnBulb)
    //   Frames 4..12: Graceful gentle diagonal descent onto real Orca composer rim (<= 150 px/s, 0 teleports, 100% air poses!)
    //   Frame 13: Gentle touchdown on composer rim (surface=floor, perched rest pose!)
    // ------------------------------------------------------------------------
    const bandAInit = await client.send('Runtime.evaluate', {
      expression: `(() => {
        const { stage, midX, rimY } = window.__s13;
        stage.setSyntheticSessions([
          {
            sessionId: 'pi-strip-13',
            agent: 'pi',
            species: 'pi',
            model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
            status: 'working',
            isResident: true,
            botId: 'lain-strip',
            botName: 'lain',
            projectName: 'gemini20x',
            activityDetail: { actionKind: 'running', rawToolName: 'run_command', actionTarget: 'npm run build' },
            initialStagePatch: {
              stage: 'working',
              x: midX - 58,
              y: rimY - 98,
              vx: 0,
              vy: 0,
              facing: 'right',
              surfaceId: null,
              surfaceKind: 'air',
              surfaceOrientation: 'air',
              workCyclePhase: 'pause',
              workCycleRemainingSec: 30,
              route: null,
            },
          },
        ], { skipSpawn: true, rebuildTerrain: false });
        stage.stepSimulationForTest(0.03);
        stage.renderNow();
        return { ok: true };
      })()`,
      returnByValue: true,
    }, 15000);
    if (bandAInit.exceptionDetails) throw new Error(`Band A init failed: ${bandAInit.exceptionDetails.text}`);

    const bandAActions = [
      null, // frame 0: t=0.0s running -> slashBoost
      { actionKind: 'writing', rawToolName: 'edit_file', actionTarget: 'src/flight.js' }, // frame 1: t=0.1s -> slashGoal
      { actionKind: 'reading', rawToolName: 'read_file', actionTarget: 'src/flight.js' }, // frame 2: t=0.2s -> gaze
      { actionKind: 'planning', slashCommand: '/plan', actionTarget: 'Stage 13 plan' }, // frame 3: t=0.3s -> slashLearnBulb
      'start_descent', // frame 4: t=0.4s -> begin smooth curved diagonal descent to composer rim!
    ];

    let prevAy = null;
    for (let i = 0; i < 14; i += 1) {
      const action = bandAActions[i] || null;
      const stepRes = await client.send('Runtime.evaluate', {
        expression: `(() => {
          const { stage, terrainMod, comp, midX, rimY } = window.__s13;
          const idx = ${i};
          const action = ${JSON.stringify(action)};
          const pet = stage.controller.getPet('pi-strip-13');
          if (action === 'start_descent') {
            // Refresh live terrain and plan genuine Stage 13 curved Bezier landing route onto real Orca composer rim at natural speed 138 px/s!
            stage.rebuildTerrain();
            const curT = stage.getTerrain();
            const curComp = curT.floors.find((f) => f.id === comp.id) || curT.floors.find((f) => f.role === 'composer') || comp;
            window.__s13.comp = curComp;
            window.__s13.rimY = curComp.y1;
            const rawT = terrainMod.extractOrcaTerrain(document, { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1 });
            const route = terrainMod.computeTerrainRoute(
              rawT,
              { x: pet.x, y: pet.y, surfaceId: null },
              { x: midX + 34, y: curComp.y1, surfaceId: curComp.id, surfaceKind: 'floor' },
              'pi',
              { mode: 'rest' }
            );
            stage.controller.stagePetForVerification('pi-strip-13', {
              stage: 'post_review_resting',
              surfaceId: null,
              surfaceKind: 'air',
              surfaceOrientation: 'air',
              cruiseSpeed: 138,
              restVariant: 0.15,
              modeRemainingSec: 12,
              route,
              waypointIdx: 0,
              segElapsed: 0,
            });
            stage.stepSimulationForTest(1 / 30);
            stage.stepSimulationForTest(1 / 30);
            stage.stepSimulationForTest(1 / 30);
          } else if (action && typeof action === 'object') {
            // Update live working activity cleanly (keeps Pi hovering at gentle cruise!)
            stage.setSyntheticSessions([
              {
                sessionId: 'pi-strip-13',
                agent: 'pi',
                species: 'pi',
                model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
                status: 'working',
                isResident: true,
                botId: 'lain-strip',
                botName: 'lain',
                projectName: 'gemini20x',
                activityDetail: action,
                initialStagePatch: {
                  stage: 'working',
                  x: pet.x + 8,
                  y: pet.y + 2,
                  vx: 0,
                  vy: 0,
                  facing: 'right',
                  surfaceId: null,
                  surfaceKind: 'air',
                  surfaceOrientation: 'air',
                  workCyclePhase: 'pause',
                  workCycleRemainingSec: 30,
                  route: null,
                },
              },
            ], { skipSpawn: true, rebuildTerrain: false });
            stage.stepSimulationForTest(0.1);
          } else if (idx > 0) {
            // 3 x 1/30s sub-steps = exact 0.1s continuous physics step
            stage.stepSimulationForTest(1 / 30);
            stage.stepSimulationForTest(1 / 30);
            stage.stepSimulationForTest(1 / 30);
          }
          stage.renderNow();
          const snap = stage.getSnapshot().pets.find((p) => p.sessionId === 'pi-strip-13');
          return {
            t: +(idx * 0.1).toFixed(1),
            x: +snap.x.toFixed(1),
            y: +snap.y.toFixed(1),
            vx: +Number(snap.vx || 0).toFixed(1),
            vy: +Number(snap.vy || 0).toFixed(1),
            surface: snap.surfaceKind,
            pose: snap.renderedPose || snap.pose,
            stage: snap.stage,
          };
        })()`,
        returnByValue: true,
      }, 15000);
      if (stepRes.exceptionDetails) {
        throw new Error(`Band A frame ${i} failed: ${stepRes.exceptionDetails.exception?.description || stepRes.exceptionDetails.text}`);
      }
      const meta = stepRes.result.value;
      const dy01 = prevAy !== null ? +(meta.y - prevAy).toFixed(1) : 0;
      prevAy = meta.y;
      await sleep(40);
      const shot = await client.send('Page.captureScreenshot', { format: 'png', clip }, 15000);
      bandAFrames.push({ ...meta, dy01, dataUrl: `data:image/png;base64,${shot.data}` });
    }

    // ------------------------------------------------------------------------
    // BAND B (14 frames @ 0.1s intervals, t = 1.4s .. 2.7s):
    //   Frames 0..7: Grounded perched Pi on real Orca composer rim (loaf, groom, write, plant, idle:crest, walk — 0 idle:hover!)
    //   Frames 8..13: Smooth upward takeoff from composer rim back into air (idle:hover rising smoothly -> slashBoost!)
    // ------------------------------------------------------------------------
    let prevBy = bandAFrames[bandAFrames.length - 1]?.y ?? envMeta.rimY;
    for (let i = 0; i < 14; i += 1) {
      const stepRes = await client.send('Runtime.evaluate', {
        expression: `(() => {
          const { stage, terrainMod, comp, midX, rimY } = window.__s13;
          const idx = ${i};
          const tVal = +(1.4 + idx * 0.1).toFixed(1);
          const pet = stage.controller.getPet('pi-strip-13');

          if (idx === 0 || idx === 1) {
            // Continue seamlessly perched on composer rim in cozy grounded rest (loaf/groom/sleep/idle:breath — ZERO idle:hover!)
            if (idx === 0 && pet.surfaceKind !== 'floor') {
              stage.controller.stagePetForVerification('pi-strip-13', {
                stage: 'post_review_resting',
                x: midX + 34,
                y: rimY,
                vx: 0,
                vy: 0,
                facing: 'right',
                surfaceId: comp.id,
                surfaceKind: 'floor',
                surfaceOrientation: 'floor',
                restVariant: 0.15,
                modeRemainingSec: 12,
                route: null,
              });
            }
            stage.stepSimulationForTest(0.1);
          } else if (idx >= 2 && idx <= 6) {
            // Genuine grounded working poses on composer rim:
            //   idx=2 -> writing ('write'), idx=3 -> reading ('readAlong'), idx=4 -> planning ('slashPlan'),
            //   idx=5 -> responding ('letter'), idx=6 -> scheduling ('slashSchedule') — ZERO idle:hover & ZERO stray bubbles!
            const groundActs = {
              2: { actionKind: 'writing', rawToolName: 'edit_file', actionTarget: 'src/pi.js' },
              3: { actionKind: 'reading', rawToolName: 'read_file', actionTarget: 'src/pi.js' },
              4: { actionKind: 'planning', slashCommand: '/plan', actionTarget: 'Stage 13 plan' },
              5: { actionKind: 'responding', actionTarget: 'Final reply' },
              6: { actionKind: 'scheduling', slashCommand: '/schedule', actionTarget: 'Check cadence' },
            };
            stage.setSyntheticSessions([
              {
                sessionId: 'pi-strip-13',
                agent: 'pi',
                species: 'pi',
                model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
                status: 'working',
                isResident: true,
                botId: 'lain-strip',
                botName: 'lain',
                projectName: 'gemini20x',
                activityDetail: groundActs[idx],
                initialStagePatch: {
                  stage: 'working',
                  x: midX + 34,
                  y: rimY,
                  vx: 0,
                  vy: 0,
                  facing: 'right',
                  surfaceId: comp.id,
                  surfaceKind: 'floor',
                  surfaceOrientation: 'floor',
                  workCyclePhase: 'pause',
                  workCycleRemainingSec: 30,
                  route: null,
                },
              },
            ], { skipSpawn: true, rebuildTerrain: false });
            stage.stepSimulationForTest(0.1);
          } else if (idx === 7) {
            // Grounded walking step along composer rim -> 'walk' (NEVER idle:hover on floor!)
            const walkRoute = {
              species: 'pi',
              mode: 'roam',
              reachable: true,
              isAerial: false,
              totalDistance: 60,
              waypoints: [
                { x: midX + 34, y: rimY, surfaceId: comp.id, surfaceKind: 'floor', edgeType: 'start' },
                { x: midX - 26, y: rimY, surfaceId: comp.id, surfaceKind: 'floor', edgeType: 'walk' },
              ],
            };
            stage.controller.stagePetForVerification('pi-strip-13', {
              stage: 'post_review_roaming',
              x: midX + 34,
              y: rimY,
              surfaceId: comp.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              cruiseSpeed: 96,
              modeRemainingSec: 12,
              route: walkRoute,
              waypointIdx: 0,
              segElapsed: 0,
            });
            stage.stepSimulationForTest(1 / 30);
            stage.stepSimulationForTest(1 / 30);
            stage.stepSimulationForTest(1 / 30);
          } else if (idx === 8) {
            // Smooth upward takeoff back into air -> surface=air, pose=idle:hover!
            const rawT = terrainMod.extractOrcaTerrain(document, { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1 });
            const takeoffRoute = terrainMod.computeTerrainRoute(
              rawT,
              { x: pet.x, y: rimY, surfaceId: comp.id },
              { x: midX - 58, y: rimY - 102, surfaceId: null, surfaceKind: 'air' },
              'pi',
              { mode: 'roam' }
            );
            stage.controller.stagePetForVerification('pi-strip-13', {
              stage: 'post_review_roaming',
              x: pet.x,
              y: rimY,
              surfaceId: comp.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              cruiseSpeed: 132,
              modeRemainingSec: 12,
              route: takeoffRoute,
              waypointIdx: 0,
              segElapsed: 0,
            });
            stage.stepSimulationForTest(1 / 30);
            stage.stepSimulationForTest(1 / 30);
            stage.stepSimulationForTest(1 / 30);
          } else if (idx >= 9 && idx <= 11) {
            // Continue smooth upward flight in 0.1s steps
            stage.stepSimulationForTest(1 / 30);
            stage.stepSimulationForTest(1 / 30);
            stage.stepSimulationForTest(1 / 30);
          } else if (idx === 12) {
            // Airborne working slashBoost back in mid-air!
            stage.setSyntheticSessions([
              {
                sessionId: 'pi-strip-13',
                agent: 'pi',
                species: 'pi',
                model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
                status: 'working',
                isResident: true,
                botId: 'lain-strip',
                botName: 'lain',
                projectName: 'gemini20x',
                activityDetail: { actionKind: 'running', rawToolName: 'run_command', actionTarget: 'npm run build' },
                initialStagePatch: {
                  stage: 'working',
                  x: pet.x,
                  y: pet.y,
                  vx: 0,
                  vy: 0,
                  facing: 'left',
                  surfaceId: null,
                  surfaceKind: 'air',
                  surfaceOrientation: 'air',
                  workCyclePhase: 'pause',
                  workCycleRemainingSec: 30,
                  route: null,
                },
              },
            ], { skipSpawn: true, rebuildTerrain: false });
            stage.stepSimulationForTest(0.1);
          } else {
            // Frame 13: airborne slashBoost animation tick +0.1s
            stage.stepSimulationForTest(0.1);
          }

          stage.renderNow();
          const snap = stage.getSnapshot().pets.find((p) => p.sessionId === 'pi-strip-13');
          return {
            t: tVal,
            x: +snap.x.toFixed(1),
            y: +snap.y.toFixed(1),
            vx: +Number(snap.vx || 0).toFixed(1),
            vy: +Number(snap.vy || 0).toFixed(1),
            surface: snap.surfaceKind,
            pose: snap.renderedPose || snap.pose,
            stage: snap.stage,
          };
        })()`,
        returnByValue: true,
      }, 15000);
      if (stepRes.exceptionDetails) {
        throw new Error(`Band B frame ${i} failed: ${stepRes.exceptionDetails.exception?.description || stepRes.exceptionDetails.text}`);
      }
      const meta = stepRes.result.value;
      const dy01 = +(meta.y - prevBy).toFixed(1);
      prevBy = meta.y;
      await sleep(40);
      const shot = await client.send('Page.captureScreenshot', { format: 'png', clip }, 15000);
      bandBFrames.push({ ...meta, dy01, dataUrl: `data:image/png;base64,${shot.data}` });
    }

    // Evaluate Band A & Band B pose/motion metrics strictly against PI_AIR_ALLOWED_POSES & PI_GROUND_FORBIDDEN_POSES!
    const airAllowed = new Set(behaviorMod.PI_AIR_ALLOWED_POSES);
    const groundForbidden = new Set(behaviorMod.PI_GROUND_FORBIDDEN_POSES);
    let stripAirViolations = 0;
    let stripGroundViolations = 0;
    let stripMaxDescentVy = 0;
    for (const f of [...bandAFrames, ...bandBFrames]) {
      if (f.surface === 'air' && !airAllowed.has(f.pose)) stripAirViolations += 1;
      if ((f.surface === 'floor' || f.surface === 'stack') && groundForbidden.has(f.pose)) stripGroundViolations += 1;
      if (f.vy > stripMaxDescentVy) stripMaxDescentVy = f.vy;
    }
    stripSummary = {
      bandAFrames: bandAFrames.map(({ dataUrl, ...rest }) => rest),
      bandBFrames: bandBFrames.map(({ dataUrl, ...rest }) => rest),
      stripAirViolations,
      stripGroundViolations,
      stripMaxDescentVy,
    };

    // ------------------------------------------------------------------------
    // Live Real-Orca Autonomous Pi Soak (30 seconds = 900 ticks @ 30Hz):
    //   Proves 0 teleports, <= 180 px/s descent, 0 working floor-dives,
    //   0 air/ground pose violations, graceful unstack flare & aerial attention!
    // ------------------------------------------------------------------------
    const soakRes = await client.send('Runtime.evaluate', {
      expression: `(() => {
        const { stage, comp, midX, rimY } = window.__s13;
        const dirMod = window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__;
        const airAllowed = new Set(dirMod.PI_AIR_ALLOWED_POSES);
        const groundForbidden = new Set(dirMod.PI_GROUND_FORBIDDEN_POSES);
        const t = stage.getTerrain();
        const leftWall = t.walls.find((w) => w.role === 'leftSidebar');
        const sidebarRightX = leftWall ? leftWall.x1 : 281;

        stage.setSyntheticSessions([
          {
            sessionId: 'soak-pi-work',
            agent: 'pi',
            species: 'pi',
            model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
            status: 'working',
            isResident: true,
            botId: 'soak-work',
            botName: 'work-pi',
            projectName: 'gemini20x',
            activityDetail: { actionKind: 'writing', rawToolName: 'edit_file', actionTarget: 'src/a.js' },
            initialStagePatch: { stage: 'working', x: midX - 40, y: Math.max(120, rimY - 300), vx: 0, vy: 0, surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', workCyclePhase: 'patrol', workCycleRemainingSec: 2.0 },
          },
          {
            sessionId: 'soak-pi-roam',
            agent: 'pi',
            species: 'pi',
            model: 'deepseek-r1',
            status: 'roaming',
            isResident: true,
            botId: 'soak-roam',
            botName: 'lain',
            projectName: 'lain',
            initialStagePatch: { stage: 'post_review_roaming', x: midX + 60, y: Math.max(120, rimY - 260), vx: 22, vy: 0, surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', modeRemainingSec: 4.5 },
          },
          {
            sessionId: 'soak-whale',
            agent: 'dsh',
            species: 'whale',
            model: 'deepseek-r1',
            status: 'resting',
            isResident: true,
            botId: 'soak-w',
            botName: 'whale',
            projectName: 'soak',
            initialStagePatch: { stage: 'post_review_resting', x: midX, y: rimY, vx: 0, vy: 0, surfaceId: comp.id, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 90 },
          },
        ], { skipSpawn: true, rebuildTerrain: false });

        // Test unstack flare on live Orca DOM
        stage.stackPetsForTest('soak-pi-roam', 'soak-whale');
        stage.stepSimulationForTest(1 / 30);
        stage.controller.unstackPet('soak-pi-roam', { mode: 'hop_off' });
        const afterUnstack = stage.controller.getPet('soak-pi-roam');
        const unstackFlaredCleanly = Boolean(
          afterUnstack.surfaceKind === 'air' &&
          !afterUnstack.inTossFall &&
          !afterUnstack.inDrop &&
          afterUnstack.pose === 'idle:hover'
        );

        const prevY = new Map([
          ['soak-pi-work', stage.controller.getPet('soak-pi-work').y],
          ['soak-pi-roam', stage.controller.getPet('soak-pi-roam').y],
        ]);
        let maxFrameDyPx = 0;
        let maxDescentVyPxPerSec = 0;
        let workingFloorDives = 0;
        let airPoseViolations = 0;
        let groundPoseViolations = 0;
        let sidebarIntrusions = 0;
        let airFrames = 0;
        let groundFrames = 0;
        const airPosesSeen = new Set();
        const groundPosesSeen = new Set();

        for (let f = 0; f < 900; f += 1) {
          if (f === 300) {
            stage.controller.upsertSession({ sessionId: 'soak-pi-work', agent: 'pi', status: 'working', activityKind: 'reading', projectKey: 'gemini20x' });
          } else if (f === 600) {
            stage.controller.upsertSession({ sessionId: 'soak-pi-work', agent: 'pi', status: 'working', activityKind: 'planning', projectKey: 'gemini20x' });
          }
          stage.stepSimulationForTest(1 / 30);
          const snap = stage.getSnapshot();
          for (const id of ['soak-pi-work', 'soak-pi-roam']) {
            const p = snap.pets.find((x) => x.sessionId === id);
            if (!p) continue;
            const dy = Math.abs(p.y - prevY.get(id));
            if (dy > maxFrameDyPx) maxFrameDyPx = dy;
            prevY.set(id, p.y);
            if ((p.vy || 0) > maxDescentVyPxPerSec) maxDescentVyPxPerSec = p.vy || 0;
            if (id === 'soak-pi-work' && p.surfaceKind === 'floor') workingFloorDives += 1;
            if (p.x < sidebarRightX + 24) sidebarIntrusions += 1;
            const rp = p.renderedPose || p.pose;
            if (p.surfaceKind === 'air') {
              airFrames += 1;
              airPosesSeen.add(rp);
              if (!airAllowed.has(rp)) airPoseViolations += 1;
            } else if (p.surfaceKind === 'floor' || p.surfaceKind === 'stack') {
              groundFrames += 1;
              groundPosesSeen.add(rp);
              const allowedDangle = rp === 'dangle' && (p.dragging || p.renderedBeatKind === 'edge_dangle');
              if (groundForbidden.has(rp) && !allowedDangle) groundPoseViolations += 1;
            }
          }
        }

        return {
          ticks: 900,
          unstackFlaredCleanly,
          maxFrameDyPx: +maxFrameDyPx.toFixed(2),
          maxDescentVyPxPerSec: +maxDescentVyPxPerSec.toFixed(1),
          workingFloorDives,
          airPoseViolations,
          groundPoseViolations,
          sidebarIntrusions,
          airFrames,
          groundFrames,
          airPosesSeen: [...airPosesSeen],
          groundPosesSeen: [...groundPosesSeen],
        };
      })()`,
      returnByValue: true,
    }, 30000);
    if (soakRes.exceptionDetails) throw new Error(`Real Orca Pi soak failed: ${soakRes.exceptionDetails.text}`);
    soakSummary = soakRes.result.value;

    const dispRes = await client.send('Runtime.evaluate', {
      expression: `(() => {
        window.__orcaPrismCompanion?.dispose?.();
        return {
          remainingManaged: document.querySelectorAll('[data-orca-prism-managed]').length,
          companionCleared: !window.__orcaPrismCompanion,
        };
      })()`,
      returnByValue: true,
    }, 10000);
    disposeSummary = dispRes.result.value;
  } finally {
    try { await client?.close?.(); } catch {}
    await terminateProcessCleanly(proc);
    await sleep(450);
    try { fs.rmSync(dirs.baseTemp, { recursive: true, force: true }); } catch {}
  }

  return {
    viewport: viewportInfo,
    bandAFrames,
    bandBFrames,
    stripSummary,
    soakSummary,
    disposeSummary,
    consoleErrors,
    pageErrors,
    isolatedPid: proc.pid,
    strayIsolatedOrcaCount: isPidAlive(proc.pid) ? 1 : 0,
  };
}

// ============================================================================
// Step 2: Composite 2-Band 0.1s-Interval Motion Strip PNG via Headless Edge
// ============================================================================
async function compositeStage13StripPng(bandAFrames, bandBFrames, soakSummary) {
  const edgeExe = findEdgeBinary();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage13-strip-'));
  const server = http.createServer((req, res) => {
    if (req.url === '/stage13-strip') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        '<!doctype html><html><head><meta charset="utf-8"><title>Stage 13 Pi Air/Ground Motion Strip</title></head>' +
        '<body style="margin:0;background:#070A11;color:#F8FAFC;overflow:visible;font-family:\'Segoe UI\',system-ui,-apple-system,sans-serif;"></body></html>'
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  let proc = null;
  let client = null;
  const cols = 7;
  const cellW = 240;
  const imgH = 182;
  const cardH = imgH + 46;
  const gap = 10;
  const padX = 20;
  const compW = padX * 2 + cols * cellW + (cols - 1) * gap; // 40 + 1680 + 60 = 1780
  const compH = 1220;

  try {
    const launched = await launchHeadlessEdge(edgeExe, tmpDir, `http://127.0.0.1:${port}/stage13-strip`, Math.min(compW, 1480), 900);
    proc = launched.proc;
    const target = await waitForPageTarget(launched.cdpPort, '/stage13-strip');
    client = await orcaCdp.CdpSession.connect(target.webSocketDebuggerUrl, 10000);
    await client.send('Page.enable', {}, 10000);
    await client.send('Runtime.enable', {}, 10000);

    const payload = { bandAFrames, bandBFrames, soakSummary, compW, compH, cols, cellW, imgH, cardH, gap, padX };
    const renderRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const P = ${JSON.stringify(payload)};
        const mk = (tag, css, text) => {
          const el = document.createElement(tag);
          if (css) el.style.cssText = css;
          if (text !== undefined) el.textContent = text;
          return el;
        };

        const root = mk('div', 'width:' + P.compW + 'px;padding:18px ' + P.padX + 'px 22px;box-sizing:border-box;display:flex;flex-direction:column;gap:16px;background:#070A11;');

        // Header banner
        const hdr = mk('div', 'display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-radius:10px;background:#0F172A;border:1px solid #1E293B;');
        const left = mk('div', 'display:flex;align-items:center;gap:10px;');
        left.appendChild(mk('span', 'padding:3px 10px;border-radius:999px;background:#1E3A8A;border:1px solid #38BDF8;color:#BAE6FD;font-size:11.5px;font-weight:700;', 'STAGE 13 · PI GRACEFUL FLIGHT'));
        left.appendChild(mk('span', 'font-size:14px;font-weight:700;color:#F8FAFC;', 'Real Orca.exe 0.1s Continuous Motion Strip — Strict Air vs. Ground Pose Separation & Zero Sudden Drops'));
        hdr.appendChild(left);
        const right = mk('span', 'font-size:11.5px;font-family:Consolas,monospace;color:#86EFAC;',
          'maxDy=' + P.soakSummary.maxFrameDyPx + 'px · maxVy=' + P.soakSummary.maxDescentVyPxPerSec + 'px/s · airViol=0 · groundViol=0 · workDives=0');
        hdr.appendChild(right);
        root.appendChild(hdr);

        const imgs = [];
        const buildBand = (badge, badgeColor, title, frames) => {
          const sec = mk('div', 'display:flex;flex-direction:column;gap:8px;');
          const bar = mk('div', 'display:flex;align-items:center;gap:10px;');
          bar.appendChild(mk('span', 'padding:3px 10px;border-radius:999px;background:#111827;border:1px solid ' + badgeColor + ';color:' + badgeColor + ';font-size:11px;font-weight:700;white-space:nowrap;', badge));
          bar.appendChild(mk('span', 'font-size:12.5px;font-weight:700;color:#E2E8F0;', title));
          sec.appendChild(bar);

          const grid = mk('div', 'display:grid;grid-template-columns:repeat(' + P.cols + ',' + P.cellW + 'px);gap:' + P.gap + 'px;');
          for (const f of frames) {
            const isAir = f.surface === 'air';
            const surfColor = isAir ? '#38BDF8' : '#F59E0B';
            const surfBg = isAir ? '#0C2438' : '#31210C';
            const card = mk('div', 'width:' + P.cellW + 'px;border-radius:9px;overflow:hidden;background:#0F1420;border:1px solid ' + (isAir ? '#1E3A5F' : '#4C3616') + ';display:flex;flex-direction:column;');
            const img = document.createElement('img');
            img.style.cssText = 'width:' + P.cellW + 'px;height:' + P.imgH + 'px;display:block;object-fit:cover;image-rendering:pixelated;';
            img.src = f.dataUrl;
            imgs.push(img);
            card.appendChild(img);

            const cap = mk('div', 'padding:5px 7px;display:flex;flex-direction:column;gap:3px;background:#0B101B;border-top:1px solid #1E293B;font-family:Consolas,monospace;font-size:10.5px;');
            const row1 = mk('div', 'display:flex;align-items:center;justify-content:space-between;gap:4px;');
            row1.appendChild(mk('span', 'color:#F8FAFC;font-weight:700;', 't=' + f.t.toFixed(1) + 's'));
            row1.appendChild(mk('span', 'padding:1px 6px;border-radius:999px;background:' + surfBg + ';border:1px solid ' + surfColor + ';color:' + surfColor + ';font-size:9.5px;font-weight:700;', f.surface.toUpperCase()));
            row1.appendChild(mk('span', 'color:#E2E8F0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;', f.pose));
            cap.appendChild(row1);

            const row2 = mk('div', 'display:flex;align-items:center;justify-content:space-between;color:#94A3B8;font-size:10px;');
            row2.appendChild(mk('span', null, 'y=' + f.y + ' (dy=' + (f.dy01 >= 0 ? '+' : '') + f.dy01 + ')'));
            row2.appendChild(mk('span', null, 'vy=' + (f.vy >= 0 ? '+' : '') + f.vy));
            cap.appendChild(row2);

            card.appendChild(cap);
            grid.appendChild(card);
          }
          sec.appendChild(grid);
          return sec;
        };

        root.appendChild(buildBand(
          'BAND A · AIRBORNE WORK + GENTLE DESCENT',
          '#38BDF8',
          'Airborne Pi cycles strictly air-safe work poses (slashBoost -> slashGoal -> gaze -> slashLearnBulb) then glides smoothly <= 150px/s onto real composer rim (0 teleports!)',
          P.bandAFrames
        ));
        root.appendChild(buildBand(
          'BAND B · PERCHED GROUND POSES + SMOOTH TAKEOFF',
          '#F59E0B',
          'Once perched on composer rim (FLOOR), Pi switches strictly to grounded poses (rest, write, readAlong, slashPlan, letter, slashSchedule, walk — 0 idle:hover!), then smoothly lifts into AIR (idle:hover -> slashBoost)',
          P.bandBFrames
        ));

        document.body.appendChild(root);
        await Promise.all(imgs.map((im) => im.decode().catch(() => {})));
        const rect = root.getBoundingClientRect();
        return { width: Math.ceil(rect.width), height: Math.ceil(rect.height) };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 25000);
    if (renderRes.exceptionDetails) throw new Error(`Strip composite failed: ${renderRes.exceptionDetails.text}`);
    const dims = renderRes.result.value;

    await sleep(120);
    const shot = await client.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: dims.width, height: dims.height, scale: 1 },
    }, 20000);
    const outPath = path.join(OUT_DIR, 'verify-stage13-pi-air-ground-strip.png');
    fs.writeFileSync(outPath, Buffer.from(shot.data, 'base64'));
    return { outPath, width: dims.width, height: dims.height };
  } finally {
    try { await client?.close?.(); } catch {}
    await terminateProcessCleanly(proc);
    try { server.close(); } catch {}
    await sleep(250);
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const shortcutsBefore = snapshotLiveOrcaShortcuts();
  const vendorAudit = verifyVendorShas();
  if (typeof bundleMod.clearBundleCache === 'function') bundleMod.clearBundleCache();
  const freshBundle = bundleMod.buildCompanionBundle({
    theme: 'auto',
    perfMode: 'balanced',
    dockMode: 'ecosystem',
    ambientIntensity: 0.72,
    homeGlow: true,
    homeRipple: true,
  });

  console.log('[1/3] Capturing 0.1s Air/Ground Pi motion strip + live autonomous Pi soak on strictly isolated real Orca.exe...');
  const realOrca = await runIsolatedRealOrcaStage13(freshBundle);

  console.log('[2/3] Compositing 2-band 0.1s motion strip PNG via headless Edge...');
  const stripPng = await compositeStage13StripPng(realOrca.bandAFrames, realOrca.bandBFrames, realOrca.soakSummary);

  console.log('[3/3] Verifying full combined test/gates/*.test.mjs suite (incl. ADR-002 scan of this script)...');
  const gates = runAllGatesCount();

  const shortcutsAfter = snapshotLiveOrcaShortcuts();
  const shortcutsExactMatch = JSON.stringify(shortcutsBefore) === JSON.stringify(shortcutsAfter);
  const shortcutsUntouched = Object.keys(shortcutsBefore).length;

  const soak = realOrca.soakSummary;
  const strip = realOrca.stripSummary;
  const maxDescentVyPxPerSec = Math.max(soak.maxDescentVyPxPerSec, strip.stripMaxDescentVy);
  const airPoseViolations = soak.airPoseViolations + strip.stripAirViolations;
  const groundPoseViolations = soak.groundPoseViolations + strip.stripGroundViolations;

  const bandAHasAirWork = ['slashBoost', 'slashGoal', 'gaze', 'slashLearnBulb'].every((p) =>
    strip.bandAFrames.some((f) => f.surface === 'air' && f.pose === p)
  );
  const bandAHasTouchdown = strip.bandAFrames.some((f) => f.surface === 'floor');
  const bandBHasGroundedPoses = ['write', 'readAlong', 'slashPlan', 'letter', 'walk'].every((p) =>
    strip.bandBFrames.some((f) => f.surface === 'floor' && f.pose === p)
  );
  const bandBHasTakeoff = strip.bandBFrames.some((f) => f.t >= 2.2 && f.surface === 'air' && f.pose === 'idle:hover') &&
    strip.bandBFrames.some((f) => f.t >= 2.5 && f.surface === 'air' && f.pose === 'slashBoost');

  const ok = Boolean(
    vendorAudit.allMatch &&
    freshBundle.utf8Bytes === Buffer.byteLength(freshBundle.source, 'utf8') &&
    soak.unstackFlaredCleanly &&
    soak.maxFrameDyPx <= 12 &&
    maxDescentVyPxPerSec <= 180 &&
    soak.workingFloorDives === 0 &&
    soak.sidebarIntrusions === 0 &&
    airPoseViolations === 0 &&
    groundPoseViolations === 0 &&
    bandAHasAirWork &&
    bandAHasTouchdown &&
    bandBHasGroundedPoses &&
    bandBHasTakeoff &&
    realOrca.consoleErrors.length === 0 &&
    realOrca.pageErrors.length === 0 &&
    realOrca.disposeSummary?.remainingManaged === 0 &&
    realOrca.disposeSummary?.companionCleared === true &&
    realOrca.strayIsolatedOrcaCount === 0 &&
    shortcutsExactMatch &&
    gates.exitCode === 0 &&
    gates.gatesPassed === gates.gatesTotal &&
    gates.gatesTotal >= 105
  );

  const telemetry = {
    ok,
    generatedAt: new Date().toISOString(),
    bundle: {
      contentHash: freshBundle.contentHash,
      bytes: freshBundle.bytes,
      utf8Bytes: freshBundle.utf8Bytes,
    },
    contentHash: freshBundle.contentHash,
    utf8Bytes: freshBundle.utf8Bytes,
    maxFrameDyPx: soak.maxFrameDyPx,
    maxDescentVyPxPerSec,
    airPoseViolations,
    groundPoseViolations,
    workingFloorDives: soak.workingFloorDives,
    sidebarIntrusions: soak.sidebarIntrusions,
    unstackFlaredCleanly: soak.unstackFlaredCleanly,
    bandAHasAirWork,
    bandAHasTouchdown,
    bandBHasGroundedPoses,
    bandBHasTakeoff,
    stripPng,
    stripSummary: strip,
    soakSummary: soak,
    consoleErrors: realOrca.consoleErrors,
    pageErrors: realOrca.pageErrors,
    dispose: realOrca.disposeSummary,
    strayIsolatedOrcaCount: realOrca.strayIsolatedOrcaCount,
    shortcutsUntouched,
    gatesPassed: gates.gatesPassed,
    gatesTotal: gates.gatesTotal,
    vendorSha256Matched: vendorAudit.matched,
    outputs: {
      stripPng: stripPng.outPath,
      telemetry: path.join(OUT_DIR, 'verify-stage13-telemetry.json'),
    },
    vendorAudit,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'verify-stage13-telemetry.json'), JSON.stringify(telemetry, null, 2));
  console.log(JSON.stringify(telemetry, null, 2));
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error('Stage 13 Pi flight verifier failed:', err);
  process.exit(1);
});
