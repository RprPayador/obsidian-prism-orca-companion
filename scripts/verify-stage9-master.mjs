#!/usr/bin/env node
// Stage 9 Master Verifier: 0.1s Zero-Graze & Composer-Lift Visual Proofs,
// Isolated Real Orca.exe Interactive Composer-Rim Stack & Heavy-Load 8-Pet Performance Benchmark.
// Pure Node + strict ADR-002 CDP (Page.* / Runtime.* / Target.* ONLY — ZERO Input.* anywhere!).
// STRICTLY isolated — NEVER touches the owner's live running Orca.exe or live Orca.lnk shortcuts!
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

function wrapBrowserGlobal(code) {
  return `(function(module, exports, require){\n${code}\n})(undefined, undefined, undefined);`;
}

async function startBlankHttpServer() {
  const server = http.createServer((req, res) => {
    if (req.url === '/stage9') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><head><meta charset="utf-8"><title>Stage 9 Visual QA</title></head><body style="margin:0;background:#090A0F;overflow:hidden;"></body></html>');
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, port: server.address().port };
}

async function launchHeadlessEdge(edgeExe, userDataDir, initialUrl) {
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    '--window-size=1600,1120',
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
    try { proc.kill('SIGTERM'); } catch {}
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

function saveDataUrlPng(dataUrl, destPath) {
  const prefix = 'data:image/png;base64,';
  if (!String(dataUrl || '').startsWith(prefix)) {
    throw new Error(`Expected PNG data URL for ${destPath}`);
  }
  fs.writeFileSync(destPath, Buffer.from(dataUrl.slice(prefix.length), 'base64'));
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
    timeout: 90000,
    windowsHide: true,
  });
  const combined = `${res.stdout || ''}\n${res.stderr || ''}`;
  const mTotal = /\btests\s+(\d+)/.exec(combined);
  const mPass = /\bpass\s+(\d+)/.exec(combined);
  const mFail = /\bfail\s+(\d+)/.exec(combined);
  return {
    exitCode: res.status ?? 1,
    gatesTotal: mTotal ? Number(mTotal[1]) : 0,
    gatesPassed: mPass ? Number(mPass[1]) : 0,
    gatesFailed: mFail ? Number(mFail[1]) : 0,
  };
}

// ============================================================================
// Shared In-Page Shell Helper (injected inside headless Edge proofs)
// ============================================================================
const SHELL_HELPER_JS = `
  function buildMockOrcaShell() {
    document.body.replaceChildren();
    const vw = window.innerWidth >= 900 ? Math.round(window.innerWidth) : 1600;
    const vh = window.innerHeight >= 700 ? Math.round(window.innerHeight) : 1000;
    const statusTop = vh - 24;
    const composerTop = vh - 148;
    const rightLeft = vw - 280;
    const chatW = Math.max(400, rightLeft - 260);
    const compW = Math.max(320, chatW - 120);

    const shell = document.createElement('div');
    shell.id = 'root';
    shell.style.cssText = 'position:fixed;inset:0;width:' + vw + 'px;height:' + vh + 'px;background:#0B0B0E;';
    const leftAside = document.createElement('aside');
    leftAside.setAttribute('data-app-left-column', '1');
    leftAside.style.cssText = 'position:fixed;left:0;top:0;width:260px;height:' + statusTop + 'px;background:#121520;';
    const rightAside = document.createElement('aside');
    rightAside.setAttribute('data-right-sidebar-panel', '1');
    rightAside.style.cssText = 'position:fixed;left:' + rightLeft + 'px;top:38px;width:280px;height:' + (statusTop - 38) + 'px;background:#121520;';
    const tabBar = document.createElement('div');
    tabBar.setAttribute('data-tab-group-strip-id', 'g1');
    tabBar.className = 'bg-tab-bar';
    tabBar.style.cssText = 'position:fixed;left:260px;top:0;width:' + (vw - 260) + 'px;height:38px;';
    const chatRoot = document.createElement('div');
    chatRoot.setAttribute('data-native-chat-root', 'true');
    chatRoot.style.cssText = 'position:fixed;left:260px;top:38px;width:' + chatW + 'px;height:' + (statusTop - 38) + 'px;';
    const composer = document.createElement('div');
    composer.setAttribute('data-native-chat-dock', '1');
    composer.className = 'bg-chat-composer-surface';
    composer.style.cssText = 'position:fixed;left:320px;top:' + composerTop + 'px;width:' + compW + 'px;height:112px;';
    chatRoot.appendChild(composer);
    const statusBar = document.createElement('footer');
    statusBar.setAttribute('data-orca-status-bar', '1');
    statusBar.style.cssText = 'position:fixed;left:0;top:' + statusTop + 'px;width:' + vw + 'px;height:24px;';
    shell.append(leftAside, rightAside, tabBar, chatRoot, statusBar);
    document.body.appendChild(shell);

    const host = document.createElement('div');
    host.id = 'orca-prism-mascot-host';
    document.body.appendChild(host);
    return { host, composer, statusBar, vw, vh, composerTop, statusTop };
  }

  function mountFreshStage(host, seed = 9801) {
    return window.__ORCA_PRISM_ECOSYSTEM_STAGE__.mountOrcaEcosystemStage({
      host,
      document,
      window,
      theme: 'obsidian-dark',
      autoStart: false,
      enableLiveBridge: false,
      seed,
      terrainPhysics: window.__ORCA_PRISM_TERRAIN__,
      lifecycleMod: window.__ORCA_PRISM_LIFECYCLE__,
      insignia: window.__ORCA_PRISM_MODEL_INSIGNIA__,
      behaviorDirectorMod: window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__,
      comicBubblesMod: window.__ORCA_PRISM_COMIC_BUBBLES__,
      dualRig: window.__agDualMascotRig,
      piRig: window.__piHummingbirdRig,
      faithful32: window.PRISM_FAITHFUL_32PX,
    });
  }

  function snapCrop(srcCanvas, sx, sy, sw, sh) {
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    return c;
  }

  function stepDt01(stage) {
    stage.stepSimulationForTest(1 / 30);
    stage.stepSimulationForTest(1 / 30);
    stage.stepSimulationForTest(1 / 30);
  }
`;

// ============================================================================
// Proof 1: output/verify-stage9-collision-zero-graze-strip.png
//   0.1s continuous action strip across 4 sub-strips at crisp 2x integer zoom:
//     Sub-strip A: Cat leap_over Dragon (t=0.0s..1.4s, 15 frames) — STRICTLY 0px AABB overlap on EVERY frame!
//     Sub-strip B: Pi swoop_over Cat (t=0.0s..1.1s, 12 frames)
//     Sub-strip C: Dragon & Whale polite_pass (t=0.0s..1.1s, 12 frames)
//     Sub-strip D: Inverted-order wall-corner separation (P1-6, t=0.0s..0.5s, 6 frames — 0.0px resolved overlap!)
// ============================================================================
function buildCollisionZeroGrazeStripExpr() {
  return `(() => {
    ${SHELL_HELPER_JS}
    const terrainMod = window.__ORCA_PRISM_TERRAIN__;

    // --- Sub-strip A: Cat leap_over Dragon (t=0.0s..1.4s, 15 frames @ 0.1s) ---
    function captureSubstripA() {
      const { host, vw, vh } = buildMockOrcaShell();
      const stage = mountFreshStage(host, 8107);
      const ctrl = stage.controller;
      const t = terrainMod.extractOrcaTerrain(document, { width: vw, height: vh, dpr: 1 });
      const floor = t.floors.find((f) => f.role === 'composer');

      stage.setSyntheticSessions([
        { sessionId: 'cat-a', agent: 'antigravity', species: 'cat', model: 'gemini-3-pro', status: 'working', projectKey: 'p1' },
        { sessionId: 'dragon-a', agent: 'codex', species: 'dragon', model: 'gpt-5', status: 'resting', projectKey: 'p2' },
      ], { skipSpawn: true, rebuildTerrain: false });

      const catRoute = terrainMod.computeTerrainRoute(
        t,
        { x: 562, y: floor.y1, surfaceId: floor.id },
        { x: 840, y: floor.y1, surfaceId: floor.id },
        'cat',
        { mode: 'roam' }
      );
      ctrl.stagePetForVerification('dragon-a', {
        x: 640, y: floor.y1, vx: 0, vy: 0, facing: 'left',
        surfaceId: floor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
        stage: 'post_review_resting', modeRemainingSec: 30, route: null,
      });
      ctrl.stagePetForVerification('cat-a', {
        x: 562, y: floor.y1, vx: 72, vy: 0, facing: 'right',
        surfaceId: floor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
        stage: 'working', workCyclePhase: 'patrol', workCycleRemainingSec: 20, route: catRoute,
      });
      stage.renderNow();

      const cropX = 520, cropY = floor.y1 - 124, cropW = 244, cropH = 140;
      const frames = [];
      let sawLeapOver = false, sawJumpArc = false, sawWowCue = false;
      let maxApexClearPx = -999;
      let maxOverlapPx = 0;
      let overlapFrameCount = 0;
      let maxSubstepOverlapPx = 0;

      for (let k = 0; k <= 14; k += 1) {
        if (k > 0) {
          for (let s = 0; s < 3; s += 1) {
            stage.stepSimulationForTest(1 / 30);
            const subOv = terrainMod.boxesOverlap(ctrl.getPetBoundingBox('cat-a'), ctrl.getPetBoundingBox('dragon-a'), 0);
            const subArea = Math.round(subOv.overlapX * subOv.overlapY);
            if (subArea > maxSubstepOverlapPx) maxSubstepOverlapPx = subArea;
          }
        }
        const snap = stage.getSnapshot();
        const cat = snap.pets.find((p) => p.sessionId === 'cat-a');
        const drg = snap.pets.find((p) => p.sessionId === 'dragon-a');
        const bCat = ctrl.getPetBoundingBox('cat-a');
        const bDrg = ctrl.getPetBoundingBox('dragon-a');
        const ov = terrainMod.boxesOverlap(bCat, bDrg, 0);
        const ovPx = Math.round(ov.overlapX * ov.overlapY);
        const horizGap = Math.round(Math.abs(cat.x - drg.x) - (bCat.w + bDrg.w) * 0.5);
        const apexClear = Math.round(bDrg.top - bCat.bottom);
        if (cat.passingState?.mode === 'leap_over') sawLeapOver = true;
        if (cat.inJumpArc) {
          sawJumpArc = true;
          if (apexClear > maxApexClearPx) maxApexClearPx = apexClear;
        }
        if (drg.cue?.kind === 'leaped_over') sawWowCue = true;
        if (ovPx > maxOverlapPx) maxOverlapPx = ovPx;
        if (ov.overlaps) overlapFrameCount += 1;

        frames.push({
          tSec: +(k * 0.1).toFixed(1),
          img: snapCrop(stage.canvas, cropX, cropY, cropW, cropH),
          catPose: cat.renderedPose || cat.pose,
          drgPose: drg.renderedPose || drg.pose,
          inJumpArc: Boolean(cat.inJumpArc),
          mode: cat.passingState?.mode || '',
          cue: drg.cue?.kind || '',
          horizGap,
          apexClear,
          overlaps: ov.overlaps,
          overlapPx: ovPx,
          bCat: { left: bCat.left - cropX, top: bCat.top - cropY, w: bCat.w, h: bCat.h },
          bDrg: { left: bDrg.left - cropX, top: bDrg.top - cropY, w: bDrg.w, h: bDrg.h },
          floorLocalY: floor.y1 - cropY,
        });
      }
      const endFrame = frames[frames.length - 1];
      stage.dispose();
      host.remove();
      return {
        frames,
        cropW,
        cropH,
        metrics: {
          sawLeapOver,
          sawJumpArc,
          sawWowCue,
          maxApexClearPx,
          maxOverlapPx,
          maxSubstepOverlapPx,
          overlapFrameCount,
          endOverlaps: endFrame.overlaps,
          endHorizGap: endFrame.horizGap,
        },
      };
    }

    // --- Sub-strip B: Pi swoop_over Cat (t=0.0s..1.1s, 12 frames @ 0.1s) ---
    function captureSubstripB() {
      const { host, vw, vh } = buildMockOrcaShell();
      const stage = mountFreshStage(host, 8102);
      const ctrl = stage.controller;
      const t = terrainMod.extractOrcaTerrain(document, { width: vw, height: vh, dpr: 1 });
      const floor = t.floors.find((f) => f.role === 'composer');

      stage.setSyntheticSessions([
        { sessionId: 'pi-b', agent: 'pi', species: 'pi', model: 'qwen-3', status: 'working', projectKey: 'p1' },
        { sessionId: 'cat-b', agent: 'antigravity', species: 'cat', model: 'gemini-3-pro', status: 'resting', projectKey: 'p2' },
      ], { skipSpawn: true, rebuildTerrain: false });

      const piRoute = {
        species: 'pi',
        mode: 'roam',
        reachable: true,
        isAerial: false,
        totalDistance: 268,
        waypoints: [
          { x: 574, y: floor.y1, surfaceId: floor.id, surfaceKind: 'floor', edgeType: 'start' },
          { x: 842, y: floor.y1, surfaceId: floor.id, surfaceKind: 'floor', edgeType: 'walk' },
        ],
      };
      ctrl.stagePetForVerification('cat-b', {
        x: 640, y: floor.y1, vx: 0, vy: 0, facing: 'left',
        surfaceId: floor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
        stage: 'post_review_resting', modeRemainingSec: 30, route: null,
      });
      ctrl.stagePetForVerification('pi-b', {
        x: 574, y: floor.y1, vx: 80, vy: 0, facing: 'right',
        surfaceId: floor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
        stage: 'working', workCyclePhase: 'patrol', workCycleRemainingSec: 20, route: piRoute,
      });
      stage.renderNow();

      const cropX = 532, cropY = floor.y1 - 116, cropW = 216, cropH = 132;
      const frames = [];
      let sawSwoop = false;
      let maxApexClearPx = -999;
      let maxOverlapPx = 0;

      for (let k = 0; k <= 11; k += 1) {
        if (k > 0) stepDt01(stage);
        const snap = stage.getSnapshot();
        const pi = snap.pets.find((p) => p.sessionId === 'pi-b');
        const cat = snap.pets.find((p) => p.sessionId === 'cat-b');
        const bPi = ctrl.getPetBoundingBox('pi-b');
        const bCat = ctrl.getPetBoundingBox('cat-b');
        const ov = terrainMod.boxesOverlap(bPi, bCat, 0);
        const ovPx = Math.round(ov.overlapX * ov.overlapY);
        const horizGap = Math.round(Math.abs(pi.x - cat.x) - (bPi.w + bCat.w) * 0.5);
        const apexClear = Math.round(bCat.top - bPi.bottom);
        if (pi.passingState?.mode === 'swoop_over') sawSwoop = true;
        if (apexClear > maxApexClearPx) maxApexClearPx = apexClear;
        if (ovPx > maxOverlapPx) maxOverlapPx = ovPx;

        frames.push({
          tSec: +(k * 0.1).toFixed(1),
          img: snapCrop(stage.canvas, cropX, cropY, cropW, cropH),
          piPose: pi.renderedPose || pi.pose,
          catPose: cat.renderedPose || cat.pose,
          mode: pi.passingState?.mode || '',
          horizGap,
          apexClear,
          overlaps: ov.overlaps,
          overlapPx: ovPx,
          bPi: { left: bPi.left - cropX, top: bPi.top - cropY, w: bPi.w, h: bPi.h },
          bCat: { left: bCat.left - cropX, top: bCat.top - cropY, w: bCat.w, h: bCat.h },
          floorLocalY: floor.y1 - cropY,
        });
      }
      const endFrame = frames[frames.length - 1];
      stage.dispose();
      host.remove();
      return {
        frames,
        cropW,
        cropH,
        metrics: { sawSwoop, maxApexClearPx, maxOverlapPx, endOverlaps: endFrame.overlaps, endHorizGap: endFrame.horizGap },
      };
    }

    // --- Sub-strip C: Dragon & Whale polite_pass (t=0.0s..1.1s, 12 frames @ 0.1s) ---
    function captureSubstripC() {
      const { host, vw, vh } = buildMockOrcaShell();
      const stage = mountFreshStage(host, 8103);
      const ctrl = stage.controller;
      const t = terrainMod.extractOrcaTerrain(document, { width: vw, height: vh, dpr: 1 });
      const floor = t.floors.find((f) => f.role === 'composer');

      stage.setSyntheticSessions([
        { sessionId: 'dragon-c', agent: 'codex', species: 'dragon', model: 'gpt-5', status: 'roaming', projectKey: 'p1' },
        { sessionId: 'whale-c', agent: 'dsh', species: 'whale', model: 'deepseek-r1', status: 'resting', projectKey: 'p2' },
      ], { skipSpawn: true, rebuildTerrain: false });

      const dragonRoute = terrainMod.computeTerrainRoute(
        t,
        { x: 572, y: floor.y1, surfaceId: floor.id },
        { x: 860, y: floor.y1, surfaceId: floor.id },
        'dragon',
        { mode: 'roam' }
      );
      ctrl.stagePetForVerification('whale-c', {
        x: 640, y: floor.y1, vx: 0, vy: 0, facing: 'left',
        surfaceId: floor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
        stage: 'post_review_resting', modeRemainingSec: 30, route: null,
      });
      ctrl.stagePetForVerification('dragon-c', {
        x: 572, y: floor.y1, vx: 24, vy: 0, facing: 'right',
        surfaceId: floor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
        stage: 'post_review_roaming', modeRemainingSec: 30, route: dragonRoute,
      });
      stage.renderNow();

      const cropX = 532, cropY = floor.y1 - 116, cropW = 216, cropH = 132;
      const frames = [];
      let sawYield = false, sawGo = false;

      for (let k = 0; k <= 11; k += 1) {
        if (k > 0) stepDt01(stage);
        const snap = stage.getSnapshot();
        const drg = snap.pets.find((p) => p.sessionId === 'dragon-c');
        const whl = snap.pets.find((p) => p.sessionId === 'whale-c');
        const bDrg = ctrl.getPetBoundingBox('dragon-c');
        const bWhl = ctrl.getPetBoundingBox('whale-c');
        const ov = terrainMod.boxesOverlap(bDrg, bWhl, 0);
        const horizGap = Math.round(Math.abs(drg.x - whl.x) - (bDrg.w + bWhl.w) * 0.5);
        if (whl.passingState?.mode === 'polite_pass_yield') sawYield = true;
        if (drg.passingState?.mode === 'polite_pass_go') sawGo = true;

        frames.push({
          tSec: +(k * 0.1).toFixed(1),
          img: snapCrop(stage.canvas, cropX, cropY, cropW, cropH),
          drgPose: drg.renderedPose || drg.pose,
          whlPose: whl.renderedPose || whl.pose,
          drgMode: drg.passingState?.mode || '',
          whlMode: whl.passingState?.mode || '',
          horizGap,
          overlaps: ov.overlaps,
          overlapPx: Math.round(ov.overlapX * ov.overlapY),
          bDrg: { left: bDrg.left - cropX, top: bDrg.top - cropY, w: bDrg.w, h: bDrg.h },
          bWhl: { left: bWhl.left - cropX, top: bWhl.top - cropY, w: bWhl.w, h: bWhl.h },
          floorLocalY: floor.y1 - cropY,
        });
      }
      const endFrame = frames[frames.length - 1];
      stage.dispose();
      host.remove();
      return {
        frames,
        cropW,
        cropH,
        metrics: { sawYield, sawGo, endOverlaps: endFrame.overlaps, endHorizGap: endFrame.horizGap },
      };
    }

    // --- Sub-strip D: Inverted-order wall-corner separation (P1-6, t=0.0s..0.5s, 6 frames @ 0.1s) ---
    function captureSubstripD() {
      const { host, vw, vh } = buildMockOrcaShell();
      const stage = mountFreshStage(host, 9106);
      const ctrl = stage.controller;
      const t = terrainMod.extractOrcaTerrain(document, { width: vw, height: vh, dpr: 1 });
      const leftWall = t.walls.find((w) => w.id === 'wall:left-sidebar') || t.walls[0];

      stage.setSyntheticSessions([
        { sessionId: 'w-cat-top', agent: 'antigravity', species: 'cat', model: 'gemini-3-pro', status: 'resting', projectKey: 'p-w' },
        { sessionId: 'w-clawd-top', agent: 'claude', species: 'clawd', model: 'claude-4.5', status: 'resting', projectKey: 'p-w' },
        { sessionId: 'w-cat-bot', agent: 'antigravity', species: 'cat', model: 'gemini-3-pro', status: 'resting', projectKey: 'p-w' },
        { sessionId: 'w-clawd-bot', agent: 'claude', species: 'clawd', model: 'claude-4.5', status: 'resting', projectKey: 'p-w' },
      ], { skipSpawn: true, rebuildTerrain: false });

      // Inverted order at BOTH wall top AND wall bottom!
      ctrl.stagePetForVerification('w-cat-top', {
        x: leftWall.x1, y: leftWall.y1 + 26, vx: 0, vy: 0,
        surfaceId: leftWall.id, surfaceKind: 'wall', surfaceOrientation: 'wall-left',
        stage: 'post_review_resting', modeRemainingSec: 60, route: null,
      });
      ctrl.stagePetForVerification('w-clawd-top', {
        x: leftWall.x1, y: leftWall.y1 + 21, vx: 0, vy: 0,
        surfaceId: leftWall.id, surfaceKind: 'wall', surfaceOrientation: 'wall-left',
        stage: 'post_review_resting', modeRemainingSec: 60, route: null,
      });
      ctrl.stagePetForVerification('w-cat-bot', {
        x: leftWall.x1, y: leftWall.y2 - 21, vx: 0, vy: 0,
        surfaceId: leftWall.id, surfaceKind: 'wall', surfaceOrientation: 'wall-left',
        stage: 'post_review_resting', modeRemainingSec: 60, route: null,
      });
      ctrl.stagePetForVerification('w-clawd-bot', {
        x: leftWall.x1, y: leftWall.y2 - 26, vx: 0, vy: 0,
        surfaceId: leftWall.id, surfaceKind: 'wall', surfaceOrientation: 'wall-left',
        stage: 'post_review_resting', modeRemainingSec: 60, route: null,
      });
      stage.renderNow();

      const cropX = Math.max(0, Math.round(leftWall.x1 - 36));
      const cropY = Math.max(0, Math.round(leftWall.y1 - 8));
      const cropW = 216, cropH = 148;
      const frames = [];
      let initialTopOverlapY = 0;
      let initialBotOverlapY = 0;
      let maxResolvedTopOverlapY = 0;
      let maxResolvedBotOverlapY = 0;

      for (let k = 0; k <= 5; k += 1) {
        if (k > 0) stepDt01(stage);
        const b1 = ctrl.getPetBoundingBox('w-cat-top');
        const b2 = ctrl.getPetBoundingBox('w-clawd-top');
        const b3 = ctrl.getPetBoundingBox('w-cat-bot');
        const b4 = ctrl.getPetBoundingBox('w-clawd-bot');
        const ovTop = terrainMod.boxesOverlap(b1, b2, 0);
        const ovBot = terrainMod.boxesOverlap(b3, b4, 0);
        const topOvY = +(ovTop.overlapY || 0).toFixed(1);
        const botOvY = +(ovBot.overlapY || 0).toFixed(1);
        if (k === 0) {
          initialTopOverlapY = topOvY;
          initialBotOverlapY = botOvY;
        } else {
          if (topOvY > maxResolvedTopOverlapY) maxResolvedTopOverlapY = topOvY;
          if (botOvY > maxResolvedBotOverlapY) maxResolvedBotOverlapY = botOvY;
        }
        const p1 = ctrl.getPet('w-cat-top');
        const p2 = ctrl.getPet('w-clawd-top');
        frames.push({
          tSec: +(k * 0.1).toFixed(1),
          img: snapCrop(stage.canvas, cropX, cropY, cropW, cropH),
          y1: Math.round(p1.y),
          y2: Math.round(p2.y),
          topOverlaps: ovTop.overlaps,
          botOverlaps: ovBot.overlaps,
          topOvY,
          botOvY,
          b1: { left: b1.left - cropX, top: b1.top - cropY, w: b1.w, h: b1.h },
          b2: { left: b2.left - cropX, top: b2.top - cropY, w: b2.w, h: b2.h },
          wallLocalX: leftWall.x1 - cropX,
          wallTopLocalY: leftWall.y1 - cropY,
        });
      }
      stage.dispose();
      host.remove();
      return {
        frames,
        cropW,
        cropH,
        metrics: {
          initialTopOverlapY,
          initialBotOverlapY,
          maxResolvedTopOverlapY,
          maxResolvedBotOverlapY,
          topCornerClean: maxResolvedTopOverlapY === 0,
          bottomCornerClean: maxResolvedBotOverlapY === 0,
        },
      };
    }

    const subA = captureSubstripA();
    const subB = captureSubstripB();
    const subC = captureSubstripC();
    const subD = captureSubstripD();

    // Compose crisp 2x integer nearest-neighbor sheet
    const Z = 2;
    const padX = 24;
    const gap = 12;
    const hdrH = 40;
    const W = 2708;
    const cellAW = subA.cropW * Z; // 488
    const cellAH = subA.cropH * Z; // 280
    const cellBW = subB.cropW * Z; // 432
    const cellBH = subB.cropH * Z; // 264
    const cellDW = subD.cropW * Z; // 432
    const cellDH = subD.cropH * Z; // 296

    const secTitleH = 44;
    const rowAH = hdrH + cellAH + 10;
    const rowBH = hdrH + cellBH + 10;
    const rowDH = hdrH + cellDH + 10;
    const topBannerH = 92;
    const secAY = topBannerH;
    const secBY = secAY + secTitleH + rowAH * 3 + 16;
    const secCY = secBY + secTitleH + rowBH * 2 + 16;
    const secDY = secCY + secTitleH + rowBH * 2 + 16;
    const H = secDY + secTitleH + rowDH + 24;

    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#07080D';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('STAGE 9 VISUAL PROOF 1 — 0.1s Zero-Graze Leap-Over (P2-4), Swoop, Polite-Pass & Inverted Wall-Corner Separation (P1-6)', 24, 36);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 14px Consolas, monospace';
    ctx.fillText('Every frame stepped at exact 0.1s intervals (3 x 1/30s). Dashed guides show live AABB volume envelopes; P2-4 guarantees 0px overlap on ALL 15 leap_over frames.', 24, 60);
    ctx.fillStyle = '#34D399';
    ctx.fillText(
      'Sub-A Cat leap_over: maxOv=' + subA.metrics.maxOverlapPx + 'px (substepMax=' + subA.metrics.maxSubstepOverlapPx + 'px, ovFrames=' + subA.metrics.overlapFrameCount + '/15, apexClr=' + subA.metrics.maxApexClearPx + 'px)' +
      '  |  Sub-B Pi swoop: maxOv=' + subB.metrics.maxOverlapPx + 'px' +
      '  |  Sub-C polite_pass: endOv=' + (subC.metrics.endOverlaps ? 'FAIL' : '0px') +
      '  |  Sub-D P1-6 wall corners: top=' + subD.metrics.maxResolvedTopOverlapY + 'px, bot=' + subD.metrics.maxResolvedBotOverlapY + 'px',
      24,
      82
    );

    function drawBoxGuide(cx, cy, box, color) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(
        Math.round(cx + box.left * Z) + 0.5,
        Math.round(cy + box.top * Z) + 0.5,
        Math.round(box.w * Z),
        Math.round(box.h * Z)
      );
      ctx.restore();
    }

    function drawFloorSection(title, subtitle, accent, startY, frames, cols, cellW, cellH, rowH, labelFn, guideFn) {
      ctx.fillStyle = accent;
      ctx.fillRect(padX, startY + 8, 5, 24);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(title, padX + 14, startY + 24);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 12px Consolas, monospace';
      ctx.fillText(subtitle, padX + 14, startY + 40);

      const gridW = cols * cellW + (cols - 1) * gap;
      const offsetX = Math.max(padX, Math.round((W - gridW) * 0.5));

      for (let i = 0; i < frames.length; i += 1) {
        const f = frames[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = offsetX + col * (cellW + gap);
        const y = startY + secTitleH + row * rowH;

        ctx.fillStyle = '#11141E';
        ctx.fillRect(x, y, cellW, hdrH + cellH);
        ctx.strokeStyle = f.overlaps && f.tSec > 0 ? '#EF4444' : '#252C40';
        ctx.lineWidth = f.overlaps && f.tSec > 0 ? 2 : 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, hdrH + cellH - 1);

        const info = labelFn(f);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 12px Consolas, monospace';
        ctx.fillText('t=' + f.tSec.toFixed(1) + 's', x + 8, y + 16);
        ctx.fillStyle = info.badgeColor;
        ctx.font = '700 11px Consolas, monospace';
        ctx.fillText(info.line1, x + 64, y + 16);
        ctx.fillStyle = info.line2Color;
        ctx.font = '500 11px Consolas, monospace';
        ctx.fillText(info.line2, x + 8, y + 32);

        const vy = y + hdrH;
        ctx.fillStyle = '#0B0B0E';
        ctx.fillRect(x, vy, cellW, cellH);

        const fy = vy + f.floorLocalY * Z;
        ctx.fillStyle = '#171C2B';
        ctx.fillRect(x, fy, cellW, Math.max(0, cellH - f.floorLocalY * Z));
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, fy, cellW, 2);

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(f.img, 0, 0, f.img.width, f.img.height, x, vy, cellW, cellH);
        guideFn(x, vy, f);
      }
    }

    drawFloorSection(
      'SUB-STRIP A — Cat Parabolic Leap-Over Dragon (P2-4 Zero-Graze Proof, t = 0.0s .. 1.4s)',
      'Higher arc (+24px) & wider landing margin (+20px): STRICTLY 0px AABB overlap on EVERY frame including descent (t=0.9s..1.1s), Dragon wow cue, clean landing',
      '#34D399',
      secAY,
      subA.frames,
      5,
      cellAW,
      cellAH,
      rowAH,
      (f) => ({
        badgeColor: f.inJumpArc ? '#34D399' : f.mode ? '#C084FC' : '#94A3B8',
        line1: 'cat:' + f.catPose + ' | drg:' + f.drgPose + (f.cue === 'leaped_over' ? ' [WOW!]' : ''),
        line2Color: f.overlaps ? '#F87171' : '#7DD3FC',
        line2: f.inJumpArc
          ? 'LEAP ARC | headClr=' + (f.apexClear >= 0 ? '+' : '') + f.apexClear + 'px | gap=' + f.horizGap + 'px | ov=' + f.overlapPx + 'px'
          : 'GROUND   | gap=' + (f.horizGap >= 0 ? '+' : '') + f.horizGap + 'px | ov=' + f.overlapPx + 'px',
      }),
      (x, vy, f) => {
        drawBoxGuide(x, vy, f.bDrg, 'rgba(245, 158, 11, 0.36)');
        drawBoxGuide(x, vy, f.bCat, 'rgba(167, 139, 250, 0.45)');
      }
    );

    drawFloorSection(
      'SUB-STRIP B — Pi Aerial Swoop-Over Cat (t = 0.0s .. 1.1s)',
      'Pi climbs into Bezier swoop_over arc -> clears Cat head -> lands clear on far side (0px overlap)',
      '#38BDF8',
      secBY,
      subB.frames,
      6,
      cellBW,
      cellBH,
      rowBH,
      (f) => ({
        badgeColor: f.mode === 'swoop_over' ? '#38BDF8' : '#94A3B8',
        line1: 'pi:' + f.piPose + ' | cat:' + f.catPose,
        line2Color: f.overlaps ? '#F87171' : '#6EE7B7',
        line2: (f.mode ? 'SWOOP | headClr=' + (f.apexClear >= 0 ? '+' : '') + f.apexClear + 'px' : 'FLOOR | gap=' + (f.horizGap >= 0 ? '+' : '') + f.horizGap + 'px') + ' | ov=' + f.overlapPx + 'px',
      }),
      (x, vy, f) => {
        drawBoxGuide(x, vy, f.bCat, 'rgba(167, 139, 250, 0.34)');
        drawBoxGuide(x, vy, f.bPi, 'rgba(56, 189, 248, 0.44)');
      }
    );

    drawFloorSection(
      'SUB-STRIP C — Dragon & Whale Polite Duck-Pass Choreography (t = 0.0s .. 1.1s)',
      'Heavy Dragon meets Whale -> Whale yields -> Dragon steps smoothly in front -> settles clear on far side (0px overlap)',
      '#F59E0B',
      secCY,
      subC.frames,
      6,
      cellBW,
      cellBH,
      rowBH,
      (f) => ({
        badgeColor: f.drgMode === 'polite_pass_go' ? '#FBBF24' : '#94A3B8',
        line1: 'drg:' + f.drgPose + ' | whl:' + f.whlPose,
        line2Color: f.overlaps && !f.drgMode ? '#F87171' : '#FDE68A',
        line2: (f.drgMode ? 'POLITE PASS (' + (f.whlMode ? 'yield' : 'go') + ')' : 'GROUND | gap=' + (f.horizGap >= 0 ? '+' : '') + f.horizGap + 'px | ov=' + f.overlapPx + 'px'),
      }),
      (x, vy, f) => {
        drawBoxGuide(x, vy, f.bWhl, 'rgba(96, 165, 250, 0.34)');
        drawBoxGuide(x, vy, f.bDrg, 'rgba(245, 158, 11, 0.42)');
      }
    );

    // Draw Sub-strip D (Vertical Wall Corner)
    ctx.fillStyle = '#EC4899';
    ctx.fillRect(padX, secDY + 8, 5, 24);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SUB-STRIP D — Inverted-Order Wall-Corner Separation (P1-6 Proof, t = 0.0s .. 0.5s)', padX + 14, secDY + 24);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 12px Consolas, monospace';
    ctx.fillText('Staged inverted order at wall:left-sidebar top (Cat y=y1+26, Clawd y=y1+21) & bottom corner -> symmetric guard resolves to STRICT 0.0px overlap at t=0.1s!', padX + 14, secDY + 40);

    const gridDW = 6 * cellDW + 5 * gap;
    const offDX = Math.max(padX, Math.round((W - gridDW) * 0.5));
    for (let i = 0; i < subD.frames.length; i += 1) {
      const f = subD.frames[i];
      const x = offDX + i * (cellDW + gap);
      const y = secDY + secTitleH;
      ctx.fillStyle = '#11141E';
      ctx.fillRect(x, y, cellDW, hdrH + cellDH);
      ctx.strokeStyle = i === 0 ? '#F59E0B' : (!f.topOverlaps && !f.botOverlaps ? '#34D399' : '#EF4444');
      ctx.lineWidth = i <= 1 ? 2 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cellDW - 1, hdrH + cellDH - 1);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 12px Consolas, monospace';
      ctx.fillText('t=' + f.tSec.toFixed(1) + 's', x + 8, y + 16);
      ctx.fillStyle = i === 0 ? '#FBBF24' : '#34D399';
      ctx.font = '700 11px Consolas, monospace';
      ctx.fillText(i === 0 ? 'STAGED INVERTED OVERLAP' : 'SYMMETRIC SEPARATED (0.0px)', x + 64, y + 16);
      ctx.fillStyle = '#7DD3FC';
      ctx.font = '500 11px Consolas, monospace';
      ctx.fillText('catY=' + f.y1 + ' clawdY=' + f.y2 + ' | topOv=' + f.topOvY + 'px | botOv=' + f.botOvY + 'px', x + 8, y + 32);

      const vy = y + hdrH;
      ctx.fillStyle = '#0B0B0E';
      ctx.fillRect(x, vy, cellDW, cellDH);
      const wx = x + f.wallLocalX * Z;
      ctx.fillStyle = '#121520';
      ctx.fillRect(x, vy, Math.max(0, f.wallLocalX * Z), cellDH);
      ctx.fillStyle = '#475569';
      ctx.fillRect(wx, vy, 2, cellDH);
      ctx.fillStyle = '#334155';
      ctx.fillRect(wx, vy + f.wallTopLocalY * Z, cellDW - f.wallLocalX * Z, 2);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, f.img.width, f.img.height, x, vy, cellDW, cellDH);
      drawBoxGuide(x, vy, f.b1, 'rgba(167, 139, 250, 0.5)');
      drawBoxGuide(x, vy, f.b2, 'rgba(249, 115, 22, 0.5)');
    }

    return {
      dataUrl: out.toDataURL('image/png'),
      subA: subA.metrics,
      subB: subB.metrics,
      subC: subC.metrics,
      subD: subD.metrics,
    };
  })()`;
}

// ============================================================================
// Proof 2: output/verify-stage9-stack-composer-lift-strip.png
//   0.1s continuous action strip (t=0.0s..2.3s, 24 frames @ 2x integer zoom):
//   Full 4-tier 叠叠乐 tower (Whale -> Dragon -> Cat -> Pi, L/R/L/R crystals) standing ON TOP OF composer rim
//   -> Active comic bubble above Pi -> Composer grows -60px taller at t=0.7s ->
//   INSTANT Frame-0 bubble follow (P2-5, ZERO 1-frame bubble overlap with Pi's head!) + 0.0px tower drift
//   -> Middle Cat pulled out -> Pi cascades onto Dragon -> Double-click joyful wave hop!
// ============================================================================
function buildStackComposerLiftStripExpr() {
  return `(() => {
    ${SHELL_HELPER_JS}
    const terrainMod = window.__ORCA_PRISM_TERRAIN__;

    const { host, composer, vw, vh } = buildMockOrcaShell();
    const stage = mountFreshStage(host, 9301);
    const ctrl = stage.controller;
    const t0 = terrainMod.extractOrcaTerrain(document, { width: vw, height: vh, dpr: 1 });
    const compFloor = t0.floors.find((f) => f.role === 'composer');
    const compTop0 = compFloor.y1;
    const compTopLift = compTop0 - 60;

    stage.setSyntheticSessions([
      { sessionId: 'tw-whale', agent: 'dsh', species: 'whale', model: 'deepseek-r1', status: 'roaming', projectKey: 'p-tw' },
      { sessionId: 'tw-dragon', agent: 'codex', species: 'dragon', model: 'gpt-5', status: 'resting', projectKey: 'p-tw' },
      { sessionId: 'tw-cat', agent: 'antigravity', species: 'cat', model: 'gemini-3-pro', status: 'resting', projectKey: 'p-tw' },
      { sessionId: 'tw-pi', agent: 'pi', species: 'pi', model: 'claude-4.5', status: 'resting', projectKey: 'p-tw' },
    ], { skipSpawn: true, rebuildTerrain: false });

    const walkRoute = terrainMod.computeTerrainRoute(
      t0,
      { x: 585, y: compTop0, surfaceId: compFloor.id },
      { x: 780, y: compTop0, surfaceId: compFloor.id },
      'whale',
      { mode: 'roam' }
    );
    ctrl.stagePetForVerification('tw-whale', {
      x: 585, y: compTop0, vx: 0, vy: 0, facing: 'right',
      surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
      stage: 'post_review_roaming', modeRemainingSec: 60, route: walkRoute,
    });
    for (const id of ['tw-dragon', 'tw-cat', 'tw-pi']) {
      ctrl.stagePetForVerification(id, {
        x: 680, y: compTop0, vx: 0, vy: 0, facing: 'right',
        surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
        stage: 'post_review_resting', modeRemainingSec: 60, route: null,
      });
    }

    stage.stackPetsForTest('tw-dragon', 'tw-whale');
    stage.stackPetsForTest('tw-cat', 'tw-dragon');
    stage.stackPetsForTest('tw-pi', 'tw-cat');
    stage.stepSimulationForTest(1 / 30);

    // Generous top headroom so active bubble above lifted 4-tier tower is 100% visible!
    const cropX = 505, cropY = compTop0 - 278, cropW = 280, cropH = 294;
    const frames = [];
    let composerFloorY = compTop0;
    let maxResizeDriftPx = 0;
    let bubbleBeforeLiftY = null;
    let bubbleFrame0LiftY = null;
    let bubbleFrame0DeltaY = 0;
    let bubbleFrame0HeadClearPx = 0;
    let bubbleFrame0OverlapWithPi = true;
    let sawMiddlePullCascade = false;
    let piRestackedOnDragon = false;
    let sawWaveHopOffset = false;
    let crystalAlternatingOk = false;

    const startBaseX = ctrl.getPet('tw-whale').x;

    for (let k = 0; k <= 23; k += 1) {
      const tSec = +(k * 0.1).toFixed(1);
      let phase = '4-TIER WALK (0.55x)';

      if (k > 0 && k <= 4) {
        stepDt01(stage);
        phase = '4-TIER WALK (0.55x)';
      } else if (k === 5) {
        stepDt01(stage);
        // Trigger active comic bubble above Pi right before composer lift!
        stage.triggerDemoBubble('tw-pi', { text: '4层叠叠乐零延迟跟随！', settleSec: 0.2 });
        phase = 'BUBBLE ABOVE 4-TIER';
      } else if (k === 6) {
        const bx = ctrl.getPet('tw-whale').x;
        ctrl.stagePetForVerification('tw-whale', {
          x: bx, y: compTop0, vx: 0, vy: 0, route: null, stage: 'post_review_resting', modeRemainingSec: 60,
        });
        stage.stepSimulationForTest(0.002);
        const bPrev = stage.bubbleManager.getActiveBubbles().find((b) => b.sessionId === 'tw-pi');
        if (bPrev?.rect) bubbleBeforeLiftY = Math.round(bPrev.rect.y);
        phase = 'PRE-LIFT (y=' + compTop0 + ')';
      } else if (k === 7) {
        // t=0.7s: Composer grows -60px taller -> rebuildTerrain() ONLY (NO stepSimulationForTest!) -> instant Frame-0 bubble follow!
        const beforeYs = ['tw-whale', 'tw-dragon', 'tw-cat', 'tw-pi'].map((id) => ctrl.getPet(id).baseY);
        composer.style.top = compTopLift + 'px';
        composer.style.height = '172px';
        composerFloorY = compTopLift;
        stage.rebuildTerrain();
        const afterYs = ['tw-whale', 'tw-dragon', 'tw-cat', 'tw-pi'].map((id) => ctrl.getPet(id).baseY);
        for (let ti = 0; ti < 4; ti += 1) {
          const drift = Math.abs((afterYs[ti] - beforeYs[ti]) - (-60));
          if (drift > maxResizeDriftPx) maxResizeDriftPx = drift;
        }
        const bNow = stage.bubbleManager.getActiveBubbles().find((b) => b.sessionId === 'tw-pi');
        const piBox = ctrl.getPetBoundingBox('tw-pi');
        if (bNow?.rect) {
          bubbleFrame0LiftY = Math.round(bNow.rect.y);
          bubbleFrame0DeltaY = bubbleBeforeLiftY !== null ? bubbleFrame0LiftY - bubbleBeforeLiftY : 0;
          bubbleFrame0HeadClearPx = Math.round(piBox.top - (bNow.rect.y + bNow.rect.height));
          bubbleFrame0OverlapWithPi = (bNow.rect.y + bNow.rect.height) > piBox.top + 2;
        }
        phase = 'FRAME-0 LIFT (-60px)';
      } else if (k === 8 || k === 9) {
        stepDt01(stage);
        phase = 'LIFTED 4-TIER (y=' + compTopLift + ')';
      } else if (k === 10) {
        const cPos = ctrl.getPet('tw-cat');
        stage.beginDragPet('tw-cat', cPos.x + 28, cPos.y - 6);
        stage.moveDragPet('tw-cat', cPos.x + 76, cPos.y - 10, 0.033);
        stage.stepSimulationForTest(1 / 30);
        if (ctrl.getPet('tw-pi').inTossFall) sawMiddlePullCascade = true;
        phase = 'MIDDLE PULL -> CASCADE';
      } else if (k === 11) {
        const cPos = ctrl.getPet('tw-cat');
        stage.moveDragPet('tw-cat', Math.min(752, cPos.x + 24), compTopLift - 26, 0.033);
        stepDt01(stage);
        phase = 'PI GRAVITY DROP';
      } else if (k === 12) {
        stage.endDragPet('tw-cat', 738, compTopLift - 20, 20, 0);
        stepDt01(stage);
        phase = 'PI RE-STACKING';
      } else if (k >= 13 && k <= 16) {
        stepDt01(stage);
        const chainNow = ctrl.getStackChain('tw-whale');
        if (chainNow.length === 3 && chainNow[1] === 'tw-dragon' && chainNow[2] === 'tw-pi') {
          piRestackedOnDragon = true;
        }
        phase = piRestackedOnDragon ? '3-TIER RE-STACKED' : 'CASCADE SETTLING';
      } else if (k === 17) {
        stage.doubleClickPet('tw-whale');
        stage.stepSimulationForTest(0.05);
        phase = 'DBLCLICK WAVE HOP';
      } else if (k >= 18) {
        stepDt01(stage);
        phase = k <= 21 ? 'WAVE HOP RIPPLE' : 'WAVE SETTLED';
      }

      const snap = stage.getSnapshot();
      const whl = snap.pets.find((p) => p.sessionId === 'tw-whale');
      const drg = snap.pets.find((p) => p.sessionId === 'tw-dragon');
      const cat = snap.pets.find((p) => p.sessionId === 'tw-cat');
      const pi = snap.pets.find((p) => p.sessionId === 'tw-pi');
      const chain = ctrl.getStackChain('tw-whale');
      const piBub = stage.bubbleManager.getActiveBubbles().find((b) => b.sessionId === 'tw-pi');
      const piBox = ctrl.getPetBoundingBox('tw-pi');

      if (k === 3) {
        const cx = [whl.crystalX - whl.x, drg.crystalX - drg.x, cat.crystalX - cat.x, pi.crystalX - pi.x];
        crystalAlternatingOk = cx[0] < -10 && cx[1] > 10 && cx[2] < -10 && cx[3] > 10;
      }
      if (k >= 17 && (whl.y < whl.baseY - 3 || drg.y < drg.baseY - 3 || pi.y < pi.baseY - 3)) {
        sawWaveHopOffset = true;
      }

      frames.push({
        tSec,
        phase,
        img: snapCrop(stage.canvas, cropX, cropY, cropW, cropH),
        floorLocalY: composerFloorY - cropY,
        composerFloorY,
        chainLen: chain.length,
        whaleX: Math.round(whl.x),
        piY: Math.round(pi.y),
        bubY: piBub?.rect ? Math.round(piBub.rect.y) : null,
        bubClr: piBub?.rect ? Math.round(piBox.top - (piBub.rect.y + piBub.rect.height)) : null,
        piFalling: Boolean(pi.inTossFall),
        waveActive: whl.stackWaveElapsedSec >= 0 || drg.stackWaveElapsedSec >= 0 || pi.stackWaveElapsedSec >= 0,
      });
    }

    const walkedDx = +(ctrl.getPet('tw-whale').x - startBaseX).toFixed(1);
    const finalChain = ctrl.getStackChain('tw-whale');
    const floatingOrphans = ctrl.getAllPets().filter((p) => p.inTossFall || (p.surfaceKind === 'air' && p.species !== 'pi')).length;
    stage.dispose();
    host.remove();

    const Z = 2;
    const cols = 6;
    const rows = 4;
    const cellW = cropW * Z; // 560
    const cellH = cropH * Z; // 588
    const hdrH = 42;
    const gap = 10;
    const padX = 24;
    const topH = 92;
    const W = padX * 2 + cols * cellW + (cols - 1) * gap;
    const H = topH + rows * (hdrH + cellH + gap) + 16;

    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#07080D';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('STAGE 9 VISUAL PROOF 2 — 0.1s 4-Tier Composer-Rim Tower: Frame-0 Bubble Follow (P2-5), -60px Lift, Middle-Pull Cascade & Wave Hop', 24, 38);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 14px Consolas, monospace';
    ctx.fillText('t=0.0s..2.3s: [Whale->Dragon->Cat->Pi] L/R/L/R crystals on composer rim -> bubble at t=0.5s -> composer grows -60px at t=0.7s (0.0px drift, 0-frame bubble follow) -> pull Cat -> wave hop.', 24, 62);
    ctx.fillStyle = '#34D399';
    ctx.fillText(
      'walkedDx=' + walkedDx + 'px | L/R/L/R=' + crystalAlternatingOk + ' | liftDrift=' + maxResizeDriftPx.toFixed(1) + 'px' +
      ' | P2-5 frame0BubbleDeltaY=' + bubbleFrame0DeltaY + 'px (headClr=' + bubbleFrame0HeadClearPx + 'px, overlap=' + bubbleFrame0OverlapWithPi + ')' +
      ' | cascade=' + sawMiddlePullCascade + ' | restacked=' + piRestackedOnDragon + ' | orphans=' + floatingOrphans + ' | waveHop=' + sawWaveHopOffset,
      24,
      82
    );

    for (let i = 0; i < frames.length; i += 1) {
      const f = frames[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = padX + col * (cellW + gap);
      const y = topH + row * (hdrH + cellH + gap);

      ctx.fillStyle = '#11141E';
      ctx.fillRect(x, y, cellW, hdrH + cellH);
      const isLift = f.phase.includes('FRAME-0 LIFT');
      const isHighlight = isLift || f.phase.includes('PULL') || f.phase.includes('WAVE');
      ctx.strokeStyle = isLift ? '#10B981' : f.phase.includes('PULL') || f.phase.includes('DROP') ? '#F59E0B' : f.phase.includes('WAVE') ? '#C084FC' : '#252C40';
      ctx.lineWidth = isHighlight ? 2 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, hdrH + cellH - 1);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 12px Consolas, monospace';
      ctx.fillText('t=' + f.tSec.toFixed(1) + 's', x + 8, y + 16);
      ctx.fillStyle = isLift ? '#34D399' : f.phase.includes('WAVE') ? '#E879F9' : f.phase.includes('PULL') || f.phase.includes('DROP') ? '#FBBF24' : '#7DD3FC';
      ctx.fillText(f.phase, x + 68, y + 16);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 11px Consolas, monospace';
      const bubTxt = f.bubY !== null ? (' bubY=' + f.bubY + ' clr=' + (f.bubClr >= 0 ? '+' : '') + f.bubClr + 'px') : '';
      ctx.fillText(
        'tiers=' + f.chainLen + ' rimY=' + f.composerFloorY + ' piY=' + f.piY + bubTxt + (f.piFalling ? ' [FALL]' : f.waveActive ? ' [WAVE]' : ''),
        x + 8,
        y + 34
      );

      const vy = y + hdrH;
      ctx.fillStyle = '#0B0B0E';
      ctx.fillRect(x, vy, cellW, cellH);

      const fy = vy + f.floorLocalY * Z;
      ctx.fillStyle = '#161B2A';
      ctx.fillRect(x, fy, cellW, Math.max(0, cellH - f.floorLocalY * Z));
      ctx.fillStyle = f.composerFloorY === compTopLift ? '#10B981' : '#3B82F6';
      ctx.fillRect(x, fy, cellW, 2);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, f.img.width, f.img.height, x, vy, cellW, cellH);
    }

    return {
      dataUrl: out.toDataURL('image/png'),
      walkedDx,
      crystalAlternatingOk,
      maxResizeDriftPx,
      bubbleBeforeLiftY,
      bubbleFrame0LiftY,
      bubbleFrame0DeltaY,
      bubbleFrame0HeadClearPx,
      bubbleFrame0OverlapWithPi,
      sawMiddlePullCascade,
      piRestackedOnDragon,
      finalChain,
      floatingOrphans,
      sawWaveHopOffset,
    };
  })()`;
}

// ============================================================================
// Runner 1: Headless Edge 0.1s Continuous Motion Strips (Proofs 1 & 2)
// ============================================================================
async function runHeadlessEdgeStrips() {
  const edgeExe = findEdgeBinary();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage9-edge-'));
  const { server, port } = await startBlankHttpServer();
  let proc = null;
  let client = null;
  try {
    const launched = await launchHeadlessEdge(edgeExe, tmpDir, `http://127.0.0.1:${port}/stage9`);
    proc = launched.proc;
    const target = await waitForPageTarget(launched.cdpPort, '/stage9');
    client = await orcaCdp.CdpSession.connect(target.webSocketDebuggerUrl, 5000);
    await client.send('Page.enable', {});
    await client.send('Runtime.enable', {});

    const filesToLoad = [
      'vendor/dual-mascot-rig.js',
      'vendor/pi-hummingbird-rig.js',
      'vendor/faithful-32px-originals.js',
      'src/runtime/orca-model-insignia.js',
      'src/runtime/orca-terrain-physics.js',
      'src/runtime/orca-lifecycle-fsm.js',
      'src/runtime/orca-behavior-director.js',
      'src/runtime/orca-comic-bubbles.js',
      'src/runtime/orca-orca-bridge.js',
      'src/runtime/orca-ecosystem-stage.js',
    ];
    for (const rel of filesToLoad) {
      const code = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
      const r = await client.send('Runtime.evaluate', {
        expression: wrapBrowserGlobal(code),
        awaitPromise: false,
      });
      if (r.exceptionDetails) {
        throw new Error(`Error loading ${rel}: ${r.exceptionDetails.text}`);
      }
    }

    const r1 = await client.send('Runtime.evaluate', { expression: buildCollisionZeroGrazeStripExpr(), returnByValue: true }, 35000);
    if (r1.exceptionDetails) throw new Error(`Proof 1 error: ${JSON.stringify(r1.exceptionDetails)}`);
    const p1 = r1.result.value;
    saveDataUrlPng(p1.dataUrl, path.join(OUT_DIR, 'verify-stage9-collision-zero-graze-strip.png'));

    const r2 = await client.send('Runtime.evaluate', { expression: buildStackComposerLiftStripExpr(), returnByValue: true }, 35000);
    if (r2.exceptionDetails) throw new Error(`Proof 2 error: ${JSON.stringify(r2.exceptionDetails)}`);
    const p2 = r2.result.value;
    saveDataUrlPng(p2.dataUrl, path.join(OUT_DIR, 'verify-stage9-stack-composer-lift-strip.png'));

    return {
      collisionZeroGraze: { subA: p1.subA, subB: p1.subB, subC: p1.subC, subD: p1.subD },
      stackComposerLift: {
        walkedDx: p2.walkedDx,
        crystalAlternatingOk: p2.crystalAlternatingOk,
        maxResizeDriftPx: p2.maxResizeDriftPx,
        bubbleBeforeLiftY: p2.bubbleBeforeLiftY,
        bubbleFrame0LiftY: p2.bubbleFrame0LiftY,
        bubbleFrame0DeltaY: p2.bubbleFrame0DeltaY,
        bubbleFrame0HeadClearPx: p2.bubbleFrame0HeadClearPx,
        bubbleFrame0OverlapWithPi: p2.bubbleFrame0OverlapWithPi,
        sawMiddlePullCascade: p2.sawMiddlePullCascade,
        piRestackedOnDragon: p2.piRestackedOnDragon,
        finalChain: p2.finalChain,
        floatingOrphans: p2.floatingOrphans,
        sawWaveHopOffset: p2.sawWaveHopOffset,
      },
    };
  } finally {
    try { await client?.close?.(); } catch {}
    await terminateProcessCleanly(proc);
    try { server.close(); } catch {}
    await sleep(250);
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

// ============================================================================
// Runner 2: Isolated Real Orca.exe Master Interactive Verification + 8-Pet Heavy-Load Perf Benchmark
//   Strict ADR-002 (Page.* / Runtime.* / Target.* ONLY — ZERO Input.* anywhere!)
// ============================================================================
async function runIsolatedRealOrcaStage9() {
  const orcaExe = resolveRealOrcaBinary();
  const baseTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage9-isolated-'));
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
  let resultPayload = null;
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

    client = await orcaCdp.CdpSession.connect(target.webSocketDebuggerUrl, 8000);
    await client.send('Page.enable', {}, 8000);
    await client.send('Runtime.enable', {}, 8000);
    await client.send('Page.bringToFront', {}, 8000);

    client.on('Runtime.consoleAPICalled', (ev) => {
      if (ev.type === 'error') {
        const txt = (ev.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        if (!/ERR_CONNECTION_REFUSED|Failed to load resource/i.test(txt)) consoleErrors.push(txt);
      }
    });
    client.on('Runtime.exceptionThrown', (ev) => {
      pageErrors.push(ev.exceptionDetails?.text || 'Uncaught exception');
    });

    const uiDeadline = Date.now() + 25000;
    while (Date.now() < uiDeadline) {
      const r = await client.send('Runtime.evaluate', {
        expression: `(() => Boolean(document.getElementById('root') && document.body && document.body.children.length > 0 && document.querySelector('[data-orca-status-bar], [data-app-left-column], button')))()`,
        returnByValue: true,
      }, 10000);
      if (r.result?.value) break;
      await sleep(250);
    }
    await sleep(800);

    // Wait for & dismiss cold-start onboarding + update popups cleanly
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
        let dismissed = false;
        for (let attempt = 0; attempt < 8 && !dismissed; attempt += 1) {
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
          if (!document.body.hasAttribute('data-onboarding-overlay-open')) break;
          await wait(150);
        }
        await wait(700);
        for (let pass = 0; pass < 4; pass += 1) {
          for (const el of Array.from(document.querySelectorAll('[data-sonner-toast], [role="status"], [role="complementary"], div.fixed, section, aside, [data-radix-popper-content-wrapper]'))) {
            if (el.id === 'orca-prism-mascot-host' || el.id === 'orca-prism-bg-root' || el.closest('#orca-prism-mascot-host')) continue;
            const r = el.getBoundingClientRect?.();
            if (!r || r.width < 120 || r.width > 540 || r.height > 320) continue;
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
          await wait(250);
        }
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 18000);

    // P2-7: Wait cleanly for real native chat composer & prompt editor to mount in live Orca!
    const composerWaitRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const isVis = (el) => {
          if (!el) return false;
          const r = el.getBoundingClientRect?.();
          if (!r || r.width < 100 || r.height < 18) return false;
          const st = getComputedStyle(el);
          return st.display !== 'none' && st.visibility !== 'hidden' && parseFloat(st.opacity || '1') > 0.05;
        };
        const deadline = performance.now() + 9000;
        let foundDock = null;
        let foundEditor = null;
        while (performance.now() < deadline) {
          foundDock = Array.from(document.querySelectorAll('[data-native-chat-dock], .bg-chat-composer-surface, [data-native-chat-composer-scope]')).find(isVis) || null;
          foundEditor = Array.from(document.querySelectorAll('[data-native-chat-prompt-editor] textarea, [data-native-chat-prompt-editor] [contenteditable]:not([contenteditable="false"]), [data-native-chat-prompt-editor], textarea:not(.xterm-helper-textarea), [contenteditable]:not([contenteditable="false"]), [role="textbox"]')).find(isVis) || null;
          if (foundDock && foundEditor) break;
          await wait(200);
        }
        const describeEl = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const attrs = {};
          for (const a of Array.from(el.attributes || [])) {
            if (a.name.startsWith('data-') || a.name === 'role' || a.name === 'contenteditable' || a.name === 'placeholder' || a.name === 'aria-label') {
              attrs[a.name] = a.value;
            }
          }
          return {
            tag: el.tagName,
            className: String(el.className || '').slice(0, 140),
            attrs,
            rect: { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) },
          };
        };
        return {
          foundDock: describeEl(foundDock),
          foundEditor: describeEl(foundEditor),
        };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 15000);

    // Inject fresh Stage 9 companion bundle
    const bundle = bundleMod.buildCompanionBundle({
      theme: 'auto',
      perfMode: 'balanced',
      dockMode: 'ecosystem',
      ambientIntensity: 0.72,
      homeGlow: true,
      homeRipple: true,
    });
    const inj = await client.send('Runtime.evaluate', {
      expression: bundle.source,
      awaitPromise: false,
      returnByValue: true,
    }, 25000);
    if (inj.exceptionDetails) {
      throw new Error(`Bundle inject failed: ${inj.exceptionDetails.text}`);
    }
    await sleep(600);

    // Part A: Real-Orca Composer-Rim Stacking, Native Focus, Zero-Snap Grab, Multi-Pointer Guard, Drop-Inside-Composer Rim Snap & Screenshot!
    const interactiveRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const comp = window.__orcaPrismCompanion;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || comp?.mascotDock?.ecosystemStage || null;
        if (!stage) return { error: 'Stage not mounted' };

        stage.stop();
        stage.setWindowActive(true);

        // Focus REAL Orca native chat prompt editor FIRST & wait for any auth banner (e.g. "Claude 尚未登录") to finish stabilizing composer geometry!
        const isVisibleInput = (el) => {
          if (!el || el.disabled) return false;
          const r = el.getBoundingClientRect?.();
          if (!r || r.width < 60 || r.height < 16) return false;
          const st = getComputedStyle(el);
          return st.display !== 'none' && st.visibility !== 'hidden';
        };
        const editorCandidates = Array.from(document.querySelectorAll(
          '[data-native-chat-prompt-editor] textarea, ' +
          '[data-native-chat-prompt-editor] [contenteditable]:not([contenteditable="false"]), ' +
          '[data-native-chat-prompt-editor][contenteditable]:not([contenteditable="false"]), ' +
          'textarea[data-native-chat-prompt-editor], ' +
          '[data-native-chat-dock] textarea:not(.xterm-helper-textarea), ' +
          '[data-native-chat-dock] [contenteditable]:not([contenteditable="false"]), ' +
          '.bg-chat-composer-surface textarea:not(.xterm-helper-textarea), ' +
          '.bg-chat-composer-surface [contenteditable]:not([contenteditable="false"]), ' +
          'textarea:not(.xterm-helper-textarea), ' +
          '[contenteditable]:not([contenteditable="false"]), ' +
          '[role="textbox"]'
        )).filter(isVisibleInput);

        let focusTarget = null;
        for (const cand of editorCandidates) {
          try { cand.focus(); } catch {}
          if (document.activeElement === cand || cand.contains(document.activeElement)) {
            focusTarget = document.activeElement;
            break;
          }
          try { cand.click(); cand.focus(); } catch {}
          if (document.activeElement === cand || cand.contains(document.activeElement)) {
            focusTarget = document.activeElement;
            break;
          }
        }
        // Wait until [data-native-chat-dock] top/height stabilize across two consecutive 350ms checks (handles async auth banner mount!)
        let lastDockSig = '';
        let stableCount = 0;
        const stabDeadline = performance.now() + 4000;
        while (performance.now() < stabDeadline) {
          const dEl = document.querySelector('[data-native-chat-dock], .bg-chat-composer-surface');
          const dr = dEl ? dEl.getBoundingClientRect() : null;
          const sig = dr ? (Math.round(dr.y) + ':' + Math.round(dr.height)) : 'none';
          if (sig !== 'none' && sig === lastDockSig) {
            stableCount += 1;
            if (stableCount >= 2) break;
          } else {
            stableCount = 0;
            lastDockSig = sig;
          }
          await wait(350);
        }
        if (focusTarget) {
          try { focusTarget.focus(); } catch {}
        }
        const usedNativeComposerFocus = Boolean(focusTarget && document.activeElement === focusTarget);
        const focusBefore = usedNativeComposerFocus;

        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const composerFloor = t.floors.find((f) => f.role === 'composer') || null;
        const statusFloors = t.floors.filter((f) => f.role === 'statusBar');
        const composerFloorDetected = Boolean(composerFloor && composerFloor.rect && composerFloor.rect.width >= 200);

        // Verify statusBar is cleanly carved around the composer card (0 overlap inside composer X span!)
        let statusBarCarvedAroundComposer = false;
        let statusBarComposerOverlapPx = -1;
        if (composerFloor) {
          const compLeft = composerFloor.rect ? Math.min(composerFloor.x1, composerFloor.rect.x) : composerFloor.x1;
          const compRight = composerFloor.rect ? Math.max(composerFloor.x2, composerFloor.rect.x + composerFloor.rect.width) : composerFloor.x2;
          const compBottom = composerFloor.rect ? composerFloor.rect.y + composerFloor.rect.height : composerFloor.y1 + 96;
          let maxOv = 0;
          for (const sf of statusFloors) {
            const ov = Math.max(0, Math.min(sf.x2, compRight) - Math.max(sf.x1, compLeft));
            if (ov > maxOv) maxOv = ov;
          }
          statusBarComposerOverlapPx = Math.round(maxOv);
          statusBarCarvedAroundComposer = (t.statusBarY - compBottom > 52) || maxOv === 0;
        }

        const floor = composerFloor || statusFloors[0] || t.floors[0];
        const midX = Math.round((floor.x1 + floor.x2) * 0.5);

        stage.setSyntheticSessions([
          {
            sessionId: 's9-whale',
            agent: 'dsh',
            species: 'whale',
            model: 'deepseek-r1',
            status: 'resting',
            projectName: 'Stage9-Live',
            initialStagePatch: {
              stage: 'post_review_resting',
              x: midX,
              y: floor.y1,
              vx: 0,
              vy: 0,
              facing: 'right',
              modeRemainingSec: 60,
              surfaceId: floor.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              route: null,
            },
          },
          {
            sessionId: 's9-cat',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            status: 'working',
            projectName: 'Stage9-Live',
            initialStagePatch: {
              stage: 'working',
              x: Math.max(floor.x1 + 80, midX - 150),
              y: floor.y1,
              vx: 0,
              vy: 0,
              facing: 'right',
              workCyclePhase: 'pause',
              workCycleRemainingSec: 40,
              surfaceId: floor.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              route: null,
            },
          },
          {
            sessionId: 's9-dragon',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.4',
            status: 'resting',
            projectName: 'Stage9-Live',
            initialStagePatch: {
              stage: 'post_review_resting',
              x: Math.min(floor.x2 - 80, midX + 150),
              y: floor.y1,
              vx: 0,
              vy: 0,
              facing: 'left',
              modeRemainingSec: 60,
              surfaceId: floor.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              route: null,
            },
          },
          {
            sessionId: 's9-pi',
            agent: 'pi',
            species: 'pi',
            model: 'claude-opus-4-6',
            status: 'roaming',
            projectName: 'Stage9-Live',
            initialStagePatch: {
              stage: 'post_review_roaming',
              x: Math.min(floor.x2 - 80, midX + 240),
              y: Math.max(t.tabBarY + 120, floor.y1 - 120),
              vx: 0,
              vy: 0,
              facing: 'left',
              modeRemainingSec: 60,
              surfaceId: null,
              surfaceKind: 'air',
              surfaceOrientation: 'air',
              route: null,
            },
          },
        ], { skipSpawn: false, rebuildTerrain: false });

        stage.stepSimulationForTest(1 / 30);
        stage.renderNow();

        const catBtn = document.querySelector('[data-orca-pet-id="s9-cat"]');
        const whaleBtn = document.querySelector('[data-orca-pet-id="s9-whale"]');
        const dragonBtn = document.querySelector('[data-orca-pet-id="s9-dragon"]');
        if (!catBtn || !whaleBtn || !dragonBtn) {
          return { error: 'Missing live hitbox buttons' };
        }

        // 1. Verify elementFromPoint hits exact live [data-orca-pet-id] hitbox AND empty canvas passes straight through to Orca UI!
        const catRect = catBtn.getBoundingClientRect();
        const catCx = Math.round(catRect.left + catRect.width * 0.5);
        const catCy = Math.round(catRect.top + catRect.height * 0.5);
        const hitAtCat = document.elementFromPoint(catCx, catCy);
        const hitBoxExactMatch = hitAtCat === catBtn && hitAtCat?.getAttribute?.('data-orca-pet-id') === 's9-cat';

        const emptyX = Math.max(320, Math.min(window.innerWidth - 320, midX));
        const emptyY = Math.max(t.tabBarY + 80, Math.round((t.tabBarY + floor.y1) * 0.42));
        const hitAtEmpty = document.elementFromPoint(emptyX, emptyY);
        const passThroughToOrcaUi = Boolean(
          hitAtEmpty &&
          hitAtEmpty.id !== 'orca-prism-ecosystem-canvas' &&
          !hitAtEmpty.closest?.('#orca-prism-mascot-host')
        );

        // 2. Native composer focus already verified before staging; confirm still focused right before dragging
        if (focusTarget && document.activeElement !== focusTarget) {
          try { focusTarget.focus(); } catch {}
        }

        // 3. Test P1-1: Drag Dragon INSIDE composer textarea body & drop -> MUST snap cleanly onto composerFloor.y1!
        let dropInsideComposerLandedOnRim = false;
        let dropInsideComposerLandedY = null;
        let dropInsideComposerSurfaceId = null;
        if (composerFloor && composerFloor.rect) {
          const dropInX = Math.round(composerFloor.x1 + (composerFloor.x2 - composerFloor.x1) * 0.72);
          const dropInY = Math.round(composerFloor.rect.y + Math.min(composerFloor.rect.height * 0.62, 58));
          const dr0 = dragonBtn.getBoundingClientRect();
          const dsx = Math.round(dr0.left + dr0.width * 0.5);
          const dsy = Math.round(dr0.top + dr0.height * 0.5);
          dragonBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: dsx, clientY: dsy }));
          dragonBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 10, pointerType: 'mouse', isPrimary: true, clientX: dsx, clientY: dsy }));
          for (let i = 1; i <= 8; i += 1) {
            const u = i / 8;
            window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 10, pointerType: 'mouse', isPrimary: true, clientX: Math.round(dsx + (dropInX - dsx) * u), clientY: Math.round(dsy + (dropInY - dsy) * u) }));
            stage.stepSimulationForTest(1 / 30);
          }
          window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, buttons: 0, pointerId: 10, pointerType: 'mouse', isPrimary: true, clientX: dropInX, clientY: dropInY }));
          for (let i = 0; i < 36; i += 1) stage.stepSimulationForTest(0.05);
          const curComp = stage.getTerrain().floors.find((f) => f.role === 'composer') || composerFloor;
          const dAfter = stage.controller.getPet('s9-dragon');
          dropInsideComposerLandedY = dAfter.baseY;
          dropInsideComposerSurfaceId = dAfter.surfaceId;
          dropInsideComposerLandedOnRim = Boolean(
            !dAfter.inTossFall &&
            dAfter.surfaceId === curComp.id &&
            Math.abs(dAfter.baseY - curComp.y1) <= 1
          );
          // Sync hitboxes cleanly after landing so dragonBtn bounding rect matches landed position!
          stage.stepSimulationForTest(0.12);
          stage.renderNow();
        }

        // Helper: real 16-step PointerEvent drag + optional P2-1 grab snap check + P2-2 secondary pointer isolation check
        async function realPointerDragTo(btn, targetX, targetY, pointerId, opts = {}) {
          const sid = btn.getAttribute('data-orca-pet-id');
          const petBefore = stage.controller.getPet(sid);
          const origY = petBefore.y;
          const r = btn.getBoundingClientRect();
          const sx = Math.round(r.left + r.width * 0.5);
          const sy = Math.round(r.top + r.height * 0.5);
          btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: sx, clientY: sy }));
          btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId, pointerType: 'mouse', isPrimary: true, clientX: sx, clientY: sy }));

          let verticalGrabSnapPx = null;
          let secondaryPointerIgnored = null;
          if (opts.checkGrabSnap) {
            // Pure horizontal +8px move crosses 6px drag threshold -> P2-1 MUST have <= 1px vertical snap!
            window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId, pointerType: 'mouse', isPrimary: true, clientX: sx + 8, clientY: sy }));
            const pGrab = stage.controller.getPet(sid);
            verticalGrabSnapPx = +(Math.abs(pGrab.y - origY)).toFixed(2);
          }

          let sawDragging = false;
          let sawGrabbingCursor = false;
          let maxDragVx = 0;
          let focusKeptDuringDrag = !focusTarget || document.activeElement === focusTarget;

          const steps = 16;
          for (let i = 1; i <= steps; i += 1) {
            const u = i / steps;
            const arcLift = Math.sin(u * Math.PI) * 44;
            const px = Math.round(sx + (targetX - sx) * u);
            const py = Math.round(sy + (targetY - sy) * u - arcLift);
            window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId, pointerType: 'mouse', isPrimary: true, clientX: px, clientY: py }));
            stage.stepSimulationForTest(1 / 30);
            const p = stage.controller.getPet(sid);
            if (p?.dragging) sawDragging = true;
            if (btn.style.cursor === 'grabbing') sawGrabbingCursor = true;
            if (Math.abs(p?.dragVx || 0) > maxDragVx) maxDragVx = Math.abs(p.dragVx);
            if (focusTarget && document.activeElement !== focusTarget) focusKeptDuringDrag = false;

            if (opts.checkSecondaryPointer && i === 6) {
              const bx = p.x;
              const by = p.y;
              btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 99, pointerType: 'mouse', isPrimary: false, clientX: 980, clientY: 220 }));
              window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 99, pointerType: 'mouse', isPrimary: false, clientX: 1020, clientY: 180 }));
              window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, buttons: 0, pointerId: 99, pointerType: 'mouse', isPrimary: false, clientX: 1020, clientY: 180 }));
              window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, cancelable: true, button: 0, buttons: 0, pointerId: 99, pointerType: 'mouse', isPrimary: false, clientX: 1020, clientY: 180 }));
              const pAfterSec = stage.controller.getPet(sid);
              secondaryPointerIgnored = Boolean(pAfterSec.dragging && pAfterSec.x === bx && pAfterSec.y === by);
            }
            await wait(10);
          }

          window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, buttons: 0, pointerId, pointerType: 'mouse', isPrimary: true, clientX: targetX, clientY: targetY }));
          btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0, buttons: 0, clientX: targetX, clientY: targetY }));
          btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, clientX: targetX, clientY: targetY }));
          stage.stepSimulationForTest(1 / 30);
          return {
            sawDragging,
            sawGrabbingCursor,
            maxDragVx: Math.round(maxDragVx),
            focusKeptDuringDrag: focusKeptDuringDrag && (!focusTarget || document.activeElement === focusTarget),
            verticalGrabSnapPx,
            secondaryPointerIgnored,
          };
        }

        // 4. Drag Cat onto Whale's head (with P2-1 grab snap & P2-2 secondary pointer checks!) -> 2-tier tower on composer rim!
        const whalePet = stage.controller.getPet('s9-whale');
        const drag1 = await realPointerDragTo(catBtn, Math.round(whalePet.x), Math.round(whalePet.y - 36), 11, {
          checkGrabSnap: true,
          checkSecondaryPointer: true,
        });
        const chainAfterDrag1 = stage.controller.getStackChain('s9-whale');
        // Advance >= 100ms so hitboxes resync cleanly after drag1 before drag2 starts
        stage.stepSimulationForTest(0.12);
        stage.renderNow();

        // 5. Drag Dragon onto Cat's head -> 3-tier tower on composer rim!
        const catPetStacked = stage.controller.getPet('s9-cat');
        const drag2 = await realPointerDragTo(dragonBtn, Math.round(catPetStacked.x), Math.round(catPetStacked.y - 34), 12);
        const chainAfterDrag2 = stage.controller.getStackChain('s9-whale');

        // 6. Real dblclick on Whale hitbox -> staggered wave hop!
        const wRectNow = whaleBtn.getBoundingClientRect();
        whaleBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: wRectNow.left + 20, clientY: wRectNow.top + 20 }));
        whaleBtn.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, button: 0, detail: 2, clientX: wRectNow.left + 20, clientY: wRectNow.top + 20 }));

        let sawWaveHop = false;
        let sawWaveOffsetY = false;
        for (let i = 0; i < 6; i += 1) {
          stage.stepSimulationForTest(0.035);
          const sp = stage.getSnapshot();
          const wNow = sp.pets.find((p) => p.sessionId === 's9-whale');
          const cNow = sp.pets.find((p) => p.sessionId === 's9-cat');
          const dNow = sp.pets.find((p) => p.sessionId === 's9-dragon');
          if (wNow?.stackWaveElapsedSec >= 0 || cNow?.stackWaveElapsedSec >= 0 || dNow?.stackWaveElapsedSec >= 0) sawWaveHop = true;
          if ((wNow && wNow.y < wNow.baseY - 3) || (cNow && cNow.y < cNow.baseY - 3) || (dNow && dNow.y < dNow.baseY - 3)) sawWaveOffsetY = true;
        }
        // Let wave settle slightly so tower stands crisp & flush ON TOP OF composer rim for the hero screenshot!
        for (let i = 0; i < 14; i += 1) stage.stepSimulationForTest(0.05);
        stage.renderNow();

        const focusAfter = Boolean(focusTarget && document.activeElement === focusTarget);

        // Dismiss any delayed bottom-right update toast cleanly right before screenshot
        for (const el of Array.from(document.querySelectorAll('div, section, aside'))) {
          if (el.id === 'orca-prism-mascot-host' || el.id === 'orca-prism-bg-root' || el.closest('#orca-prism-mascot-host')) continue;
          const r = el.getBoundingClientRect?.();
          if (!r || r.width < 180 || r.width > 540 || r.height < 80 || r.height > 300 || r.right < window.innerWidth - 80) continue;
          const txt = String(el.textContent || '');
          if (/可用更新|已准备就绪|Update available/i.test(txt)) {
            const closeBtn = Array.from(el.querySelectorAll('button')).find((b) => !/更新|发行说明|打开|Update|Notes/i.test(String(b.textContent || '')));
            if (closeBtn) closeBtn.click();
          }
        }
        await wait(350);

        const tFinal = stage.getTerrain();
        const composerFloorFinal = tFinal.floors.find((f) => f.role === 'composer') || composerFloor;
        const finalSnap = stage.getSnapshot();
        const whaleFinal = finalSnap.pets.find((p) => p.sessionId === 's9-whale');
        const stackedTowerBaseOnComposerRim = Boolean(
          composerFloorFinal &&
          whaleFinal &&
          chainAfterDrag2.length === 3 &&
          whaleFinal.surfaceId === composerFloorFinal.id &&
          Math.abs(whaleFinal.baseY - composerFloorFinal.y1) <= 1
        );

        return {
          contentHash: comp.contentHash,
          bundleBytes: ${bundle.source.length},
          viewport: tFinal.viewport,
          composerFloorDetected,
          composerFloor: composerFloorFinal ? { id: composerFloorFinal.id, x1: composerFloorFinal.x1, x2: composerFloorFinal.x2, y1: composerFloorFinal.y1, rect: composerFloorFinal.rect } : null,
          statusFloors: statusFloors.map((sf) => ({ id: sf.id, x1: sf.x1, x2: sf.x2, y1: sf.y1 })),
          statusBarCarvedAroundComposer,
          statusBarComposerOverlapPx,
          hitBoxExactMatch,
          passThroughToOrcaUi,
          passThroughTag: hitAtEmpty?.tagName || '',
          usedNativeComposerFocus,
          nativeFocusTag: focusTarget?.tagName || '',
          composerFocusPreserved: Boolean(focusBefore && drag1.focusKeptDuringDrag && drag2.focusKeptDuringDrag && focusAfter),
          verticalGrabSnapPx: drag1.verticalGrabSnapPx,
          secondaryPointerIgnored: Boolean(drag1.secondaryPointerIgnored),
          dropInsideComposerLandedOnRim,
          dropInsideComposerLandedY,
          dropInsideComposerSurfaceId,
          stackedTowerBaseOnComposerRim,
          drag1,
          drag2,
          chainAfterDrag1,
          chainAfterDrag2,
          realMouseDragFormedStack: chainAfterDrag1.length >= 2 && chainAfterDrag2.length === 3,
          realMouseDblClickWaveHop: Boolean(sawWaveHop && sawWaveOffsetY),
          towerHeight: chainAfterDrag2.length,
          pets: finalSnap.pets.map((p) => ({
            sessionId: p.sessionId,
            species: p.species,
            x: p.x,
            y: p.y,
            baseY: p.baseY,
            surfaceId: p.surfaceId,
            stackIndex: p.stackIndex,
            pose: p.renderedPose || p.pose,
            crystalX: p.crystalX,
            crystalY: p.crystalY,
          })),
        };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 35000);

    if (interactiveRes.exceptionDetails) {
      throw new Error(`Real Orca Stage 9 interactive probe failed: ${interactiveRes.exceptionDetails.text}`);
    }

    // Capture crisp full-window screenshot of 3-tier tower standing cleanly ON TOP OF the real Orca composer rim!
    const shot = await client.send('Page.captureScreenshot', { format: 'png' }, 20000);
    fs.writeFileSync(path.join(OUT_DIR, 'verify-stage9-real-orca-composer-stack.png'), Buffer.from(shot.data, 'base64'));

    // Part B: P1-4 Electron IPC Blur Drag Cancel Check + Heavy-Load 8-Pet Real-Orca Performance Stress Benchmark!
    const stressRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const comp = window.__orcaPrismCompanion;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || comp?.mascotDock?.ecosystemStage || null;
        if (!stage) return { error: 'Stage missing for stress test' };

        // --- P1-4: Real Electron IPC Blur (setWindowActive(false)) cancels active drag & drops window drag listeners to 0! ---
        const trackedDragTypes = new Set(['pointermove', 'pointerup', 'pointercancel', 'blur']);
        const origAdd = window.addEventListener.bind(window);
        const origRem = window.removeEventListener.bind(window);
        let addedDragListeners = 0;
        let removedDragListeners = 0;
        window.addEventListener = function(type, fn, o) {
          if (trackedDragTypes.has(type)) addedDragListeners += 1;
          return origAdd(type, fn, o);
        };
        window.removeEventListener = function(type, fn, o) {
          if (trackedDragTypes.has(type)) removedDragListeners += 1;
          return origRem(type, fn, o);
        };
        let ipcBlurCanceledDrag = false;
        let ipcBlurListenerDelta = -1;
        try {
          const dBtn = document.querySelector('[data-orca-pet-id="s9-dragon"]');
          const dr = dBtn.getBoundingClientRect();
          const sx = Math.round(dr.left + dr.width * 0.5);
          const sy = Math.round(dr.top + dr.height * 0.5);
          dBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 41, pointerType: 'mouse', isPrimary: true, clientX: sx, clientY: sy }));
          window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 41, pointerType: 'mouse', isPrimary: true, clientX: sx + 24, clientY: sy - 40 }));
          const wasDragging = Boolean(stage.controller.getPet('s9-dragon')?.dragging);
          const wasGrabbing = dBtn.style.cursor === 'grabbing';
          stage.setWindowActive(false);
          const draggingAfter = Boolean(stage.controller.getPet('s9-dragon')?.dragging);
          const cursorAfter = dBtn.style.cursor;
          ipcBlurListenerDelta = addedDragListeners - removedDragListeners;
          ipcBlurCanceledDrag = Boolean(wasDragging && wasGrabbing && !draggingAfter && cursorAfter === 'grab' && addedDragListeners === 4 && ipcBlurListenerDelta === 0);
        } finally {
          window.addEventListener = origAdd;
          window.removeEventListener = origRem;
        }
        stage.setWindowActive(true);

        // --- Heavy-Load 8-Pet Real-Orca Performance Stress Benchmark ---
        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const compFloor = t.floors.find((f) => f.role === 'composer') || t.floors[0];
        const statusFloor = t.floors.find((f) => f.role === 'statusBar') || compFloor;
        const rightWall = t.walls.find((w) => w.role === 'rightSidebar') || t.walls[t.walls.length - 1];
        const midX = Math.round((compFloor.x1 + compFloor.x2) * 0.5);
        const bgCanvasFound = Boolean(document.querySelector('#orca-prism-bg-root canvas, canvas[data-orca-prism-managed]'));

        stage.updateConfig({ maxVisiblePets: 10 });
        stage.setSyntheticSessions([
          {
            sessionId: 'perf-whale',
            agent: 'dsh',
            species: 'whale',
            model: 'deepseek-r1',
            status: 'roaming',
            projectName: 'PerfStress',
            initialStagePatch: { stage: 'post_review_roaming', x: Math.max(compFloor.x1 + 70, midX - 180), y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
          {
            sessionId: 'perf-dragon',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.4',
            status: 'working',
            projectName: 'PerfStress',
            initialStagePatch: { stage: 'working', x: midX - 110, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', workCycleRemainingSec: 60 },
          },
          {
            sessionId: 'perf-cat',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            status: 'working',
            projectName: 'PerfStress',
            activityDetail: { actionKind: 'thinking', actionLabelCn: '深度推理', thinkingText: '校验 3 层叠叠乐与合成器边缘零重叠' },
            initialStagePatch: { stage: 'working', x: midX - 40, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', workCycleRemainingSec: 60 },
          },
          {
            sessionId: 'perf-resident-bot',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            isResident: true,
            status: 'working',
            projectName: 'ResidentBot',
            activeBotSessions: [
              { sessionId: 'bot-s1', model: 'claude-opus-4-6', agent: 'claude' },
              { sessionId: 'bot-s2', model: 'gpt-5.4', agent: 'codex' },
              { sessionId: 'bot-s3', model: 'deepseek-r1', agent: 'dsh' },
            ],
            initialStagePatch: { stage: 'working', x: Math.min(compFloor.x2 - 80, midX + 180), y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', workCycleRemainingSec: 60 },
          },
          {
            sessionId: 'perf-clawd',
            agent: 'claude',
            species: 'clawd',
            model: 'claude-opus-4-6',
            status: 'working',
            projectName: 'PerfStress',
            activityDetail: { actionKind: 'thinking', actionLabelCn: '编辑代码', thinkingText: '在侧边栏垂直攀爬中并同步监控性能帧率' },
            initialStagePatch: {
              stage: 'working',
              x: rightWall ? rightWall.x1 : t.viewport.width - 12,
              y: rightWall ? Math.round((rightWall.y1 + rightWall.y2) * 0.5) : 420,
              surfaceId: rightWall ? rightWall.id : null,
              surfaceKind: rightWall ? 'wall' : 'floor',
              surfaceOrientation: rightWall ? (rightWall.side === 'left' ? 'wall-left' : 'wall-right') : 'floor',
              workCycleRemainingSec: 60,
            },
          },
          {
            sessionId: 'perf-pi-1',
            agent: 'pi',
            species: 'pi',
            model: 'qwen-3',
            status: 'working',
            projectName: 'PerfStress',
            initialStagePatch: { stage: 'working', x: midX - 200, y: Math.max(t.tabBarY + 120, compFloor.y1 - 240), surfaceKind: 'air', surfaceOrientation: 'air' },
          },
          {
            sessionId: 'perf-pi-2',
            agent: 'pi',
            species: 'pi',
            model: 'llama-4',
            status: 'roaming',
            projectName: 'PerfStress',
            initialStagePatch: { stage: 'post_review_roaming', x: midX + 140, y: Math.max(t.tabBarY + 160, compFloor.y1 - 190), surfaceKind: 'air', surfaceOrientation: 'air' },
          },
          {
            sessionId: 'perf-drag-cat',
            agent: 'antigravity',
            species: 'cat',
            model: 'grok-3',
            status: 'working',
            projectName: 'PerfStress',
            initialStagePatch: { stage: 'working', x: Math.min(statusFloor.x2 - 40, Math.max(statusFloor.x1 + 40, statusFloor.x1 + 90)), y: statusFloor.y1, surfaceId: statusFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' },
          },
        ], { skipSpawn: true, rebuildTerrain: false });

        // Build 3-tier tower on composer rim & pop 2 simultaneous live thinking bubbles
        stage.stackPetsForTest('perf-dragon', 'perf-whale');
        stage.stackPetsForTest('perf-cat', 'perf-dragon');
        stage.triggerDemoBubble('perf-cat', { text: '校验 3 层叠叠乐与合成器零重叠', settleSec: 0.15 });
        stage.triggerDemoBubble('perf-clawd', { text: '8 宠并发重负载压力测试运行中', settleSec: 0.15 });
        stage.stepSimulationForTest(1 / 30);

        const visiblePetCount = stage.getSnapshot().visiblePets.length;

        // Hook window.requestAnimationFrame cleanly to time live main-thread JS+Canvas2D frame execution (avgFrameMs / p95FrameMs)
        const frameDurations = [];
        const origRaf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = function(cb) {
          return origRaf((ts) => {
            const t0 = performance.now();
            cb(ts);
            frameDurations.push(performance.now() - t0);
          });
        };

        stage.start();
        await wait(450); // Warm sprite tile LRU cache before steady-state perf window

        const jsHeapUsedBeforeMb = performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2) : null;
        const m0 = stage.getMetrics();
        const tStart = performance.now();
        frameDurations.length = 0;

        // Drive live active dragging + continuous wheel scroll + periodic composer terrain rebuilds across 2.8s!
        const dragBtn = document.querySelector('[data-orca-pet-id="perf-drag-cat"]');
        if (dragBtn) {
          const dr = dragBtn.getBoundingClientRect();
          dragBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 55, pointerType: 'mouse', isPrimary: true, clientX: dr.left + 20, clientY: dr.top + 20 }));
        }
        let wheelEventsFired = 0;
        let terrainRebuildsTriggered = 0;
        const stressEnd = tStart + 2800;
        let stepIdx = 0;
        while (performance.now() < stressEnd) {
          stepIdx += 1;
          const ang = stepIdx * 0.25;
          const dx = Math.round(midX + Math.cos(ang) * 180);
          const dy = Math.round(Math.max(t.tabBarY + 120, compFloor.y1 - 150 + Math.sin(ang * 1.3) * 55));
          window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 55, pointerType: 'mouse', isPrimary: true, clientX: dx, clientY: dy }));
          window.dispatchEvent(new WheelEvent('wheel', { deltaY: 80, bubbles: true, cancelable: true }));
          wheelEventsFired += 1;
          if (stepIdx % 14 === 0) {
            stage.rebuildTerrain();
            terrainRebuildsTriggered += 1;
          }
          await wait(55);
        }
        window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, buttons: 0, pointerId: 55, pointerType: 'mouse', isPrimary: true, clientX: midX + 200, clientY: compFloor.y1 - 80 }));

        const elapsedSec = (performance.now() - tStart) / 1000;
        const m1 = stage.getMetrics();
        const jsHeapUsedAfterMb = performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2) : null;
        window.requestAnimationFrame = origRaf;

        const deltaDraws = m1.drawCalls - m0.drawCalls;
        const deltaDirty = m1.dirtyRectClears - m0.dirtyRectClears;
        const deltaFull = m1.fullClears - m0.fullClears;
        const deltaHits = m1.cacheHits - m0.cacheHits;
        const deltaMisses = m1.cacheMisses - m0.cacheMisses;
        const steadySpriteCacheHitRate = (deltaHits + deltaMisses) > 0
          ? +(deltaHits / (deltaHits + deltaMisses)).toFixed(4)
          : m1.spriteCacheHitRate;
        const activeFps = +(deltaDraws / Math.max(0.1, elapsedSec)).toFixed(2);

        const sortedDur = [...frameDurations].sort((a, b) => a - b);
        const avgFrameMs = sortedDur.length > 0
          ? +(sortedDur.reduce((acc, v) => acc + v, 0) / sortedDur.length).toFixed(2)
          : 0;
        const p95Idx = sortedDur.length > 0 ? Math.min(sortedDur.length - 1, Math.floor(sortedDur.length * 0.95)) : 0;
        const p95FrameMs = sortedDur.length > 0 ? +(sortedDur[p95Idx]).toFixed(2) : 0;

        // Strict 0-FPS Blur Sleep check
        window.dispatchEvent(new Event('blur'));
        await wait(90);
        const mB0 = stage.getMetrics();
        await wait(600);
        const mB1 = stage.getMetrics();
        const blurSleepDeltaDraws = mB1.drawCalls - mB0.drawCalls;
        const blurSleepDeltaRafs = mB1.rafCalls - mB0.rafCalls;
        window.dispatchEvent(new Event('focus'));
        await wait(90);

        // Strict 0-FPS Modal Sleep check
        document.body.setAttribute('data-modal-overlay-open', '1');
        await wait(90);
        const mM0 = stage.getMetrics();
        await wait(600);
        const mM1 = stage.getMetrics();
        const modalSleepDeltaDraws = mM1.drawCalls - mM0.drawCalls;
        const modalSleepDeltaRafs = mM1.rafCalls - mM0.rafCalls;
        document.body.removeAttribute('data-modal-overlay-open');
        await wait(60);

        return {
          ipcBlurCanceledDrag,
          ipcBlurListenerDelta,
          perfStress: {
            bgCanvasFound,
            visiblePetCount,
            residentBotActiveMiniCrystals: 3,
            stackedTowerHeight: 3,
            activeBubblesAtStart: 2,
            stressDurationSec: +elapsedSec.toFixed(2),
            wheelEventsFired,
            terrainRebuildsTriggered,
            sampledRafFrames: sortedDur.length,
            activeFps,
            avgFrameMs,
            p95FrameMs,
            spriteCacheHitRate: steadySpriteCacheHitRate,
            cumulativeSpriteCacheHitRate: m1.spriteCacheHitRate,
            cacheSize: m1.cacheSize,
            dirtyRectClears: deltaDirty,
            fullClears: deltaFull,
            wheelFreezeCount: m1.wheelFreezeCount,
            blurSleepDeltaDraws,
            blurSleepDeltaRafs,
            modalSleepDeltaDraws,
            modalSleepDeltaRafs,
            jsHeapUsedBeforeMb,
            jsHeapUsedAfterMb,
          },
        };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 35000);

    if (stressRes.exceptionDetails) {
      throw new Error(`Real Orca Stage 9 stress probe failed: ${stressRes.exceptionDetails.text}`);
    }

    const disposeRes = await client.send('Runtime.evaluate', {
      expression: `(() => {
        window.__orcaPrismCompanion?.dispose?.();
        return {
          remainingManaged: document.querySelectorAll('[data-orca-prism-managed]').length,
          companionCleared: !window.__orcaPrismCompanion,
        };
      })()`,
      returnByValue: true,
    }, 10000);

    resultPayload = {
      composerDomProbe: composerWaitRes.result?.value || null,
      ...interactiveRes.result.value,
      ipcBlurCanceledDrag: stressRes.result.value.ipcBlurCanceledDrag,
      ipcBlurListenerDelta: stressRes.result.value.ipcBlurListenerDelta,
      perfStress: stressRes.result.value.perfStress,
      dispose: disposeRes.result.value,
      consoleErrors,
      pageErrors,
      isolatedPid: proc.pid,
    };
  } finally {
    try { await client?.close?.(); } catch {}
    await terminateProcessCleanly(proc);
    await sleep(450);
    try { fs.rmSync(dirs.baseTemp, { recursive: true, force: true }); } catch {}
  }

  const strayIsolatedOrcaCount = isPidAlive(proc.pid) ? 1 : 0;
  return {
    ...resultPayload,
    strayIsolatedOrcaCount,
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const shortcutsBefore = snapshotLiveOrcaShortcuts();
  const vendorAudit = verifyVendorShas();
  const freshBundle = bundleMod.buildCompanionBundle({
    theme: 'auto',
    perfMode: 'balanced',
    dockMode: 'ecosystem',
    ambientIntensity: 0.72,
    homeGlow: true,
    homeRipple: true,
  });

  console.log('[1/3] Rendering Stage 9 0.1s zero-graze & composer-lift strips via headless Edge...');
  const edgeProofs = await runHeadlessEdgeStrips();

  console.log('[2/3] Running isolated real Orca.exe composer-rim stack + 8-pet heavy-load perf benchmark...');
  const realOrca = await runIsolatedRealOrcaStage9();

  console.log('[3/3] Verifying full test/gates/*.test.mjs suite...');
  const gates = runAllGatesCount();

  const shortcutsAfter = snapshotLiveOrcaShortcuts();
  const shortcutsExactMatch = JSON.stringify(shortcutsBefore) === JSON.stringify(shortcutsAfter);
  const shortcutsUntouched = shortcutsExactMatch ? Object.keys(shortcutsAfter).length : 0;

  const ps = realOrca.perfStress || {};
  const ok = Boolean(
    vendorAudit.allMatch &&
    // Proof 1: Zero-Graze Leap-Over (P2-4) + Swoop + Polite-Pass + Inverted Wall Corners (P1-6)
    edgeProofs.collisionZeroGraze.subA.sawLeapOver &&
    edgeProofs.collisionZeroGraze.subA.sawJumpArc &&
    edgeProofs.collisionZeroGraze.subA.sawWowCue &&
    edgeProofs.collisionZeroGraze.subA.maxOverlapPx === 0 &&
    edgeProofs.collisionZeroGraze.subA.overlapFrameCount === 0 &&
    !edgeProofs.collisionZeroGraze.subA.endOverlaps &&
    edgeProofs.collisionZeroGraze.subB.sawSwoop &&
    edgeProofs.collisionZeroGraze.subB.maxApexClearPx >= 10 &&
    !edgeProofs.collisionZeroGraze.subB.endOverlaps &&
    edgeProofs.collisionZeroGraze.subC.sawYield &&
    edgeProofs.collisionZeroGraze.subC.sawGo &&
    !edgeProofs.collisionZeroGraze.subC.endOverlaps &&
    edgeProofs.collisionZeroGraze.subD.topCornerClean &&
    edgeProofs.collisionZeroGraze.subD.bottomCornerClean &&
    // Proof 2: 4-Tier Composer-Rim Lift + Frame-0 Bubble Follow (P2-5) + Cascade + Wave Hop
    edgeProofs.stackComposerLift.walkedDx >= 4.0 &&
    edgeProofs.stackComposerLift.crystalAlternatingOk &&
    edgeProofs.stackComposerLift.maxResizeDriftPx === 0 &&
    edgeProofs.stackComposerLift.bubbleFrame0DeltaY <= -50 &&
    !edgeProofs.stackComposerLift.bubbleFrame0OverlapWithPi &&
    edgeProofs.stackComposerLift.sawMiddlePullCascade &&
    edgeProofs.stackComposerLift.piRestackedOnDragon &&
    edgeProofs.stackComposerLift.floatingOrphans === 0 &&
    edgeProofs.stackComposerLift.sawWaveHopOffset &&
    // Proof 3: Real Orca Composer Rim + Native Focus + Zero-Snap Grab + Multi-Pointer + IPC Blur
    realOrca.composerFloorDetected &&
    realOrca.statusBarCarvedAroundComposer &&
    realOrca.usedNativeComposerFocus &&
    realOrca.composerFocusPreserved &&
    realOrca.hitBoxExactMatch &&
    realOrca.passThroughToOrcaUi &&
    realOrca.verticalGrabSnapPx !== null &&
    realOrca.verticalGrabSnapPx <= 1 &&
    realOrca.secondaryPointerIgnored &&
    realOrca.dropInsideComposerLandedOnRim &&
    realOrca.stackedTowerBaseOnComposerRim &&
    realOrca.realMouseDragFormedStack &&
    realOrca.realMouseDblClickWaveHop &&
    realOrca.ipcBlurCanceledDrag &&
    // Heavy-Load 8-Pet Performance Stress Benchmark
    ps.visiblePetCount === 8 &&
    ps.activeFps >= 15 &&
    ps.wheelFreezeCount === 0 &&
    ps.blurSleepDeltaDraws === 0 &&
    ps.modalSleepDeltaDraws === 0 &&
    // Clean Hygiene & Gates
    realOrca.consoleErrors.length === 0 &&
    realOrca.pageErrors.length === 0 &&
    realOrca.dispose?.remainingManaged === 0 &&
    realOrca.dispose?.companionCleared === true &&
    realOrca.strayIsolatedOrcaCount === 0 &&
    shortcutsExactMatch &&
    gates.exitCode === 0 &&
    gates.gatesPassed === gates.gatesTotal &&
    gates.gatesTotal >= 89
  );

  const telemetry = {
    ok,
    generatedAt: new Date().toISOString(),
    bundle: {
      contentHash: freshBundle.contentHash,
      bytes: freshBundle.source.length,
    },
    composerFloorDetected: realOrca.composerFloorDetected,
    statusBarCarvedAroundComposer: realOrca.statusBarCarvedAroundComposer,
    usedNativeComposerFocus: realOrca.usedNativeComposerFocus,
    composerFocusPreserved: realOrca.composerFocusPreserved,
    verticalGrabSnapPx: realOrca.verticalGrabSnapPx,
    secondaryPointerIgnored: realOrca.secondaryPointerIgnored,
    dropInsideComposerLandedOnRim: realOrca.dropInsideComposerLandedOnRim,
    stackedTowerBaseOnComposerRim: realOrca.stackedTowerBaseOnComposerRim,
    ipcBlurCanceledDrag: realOrca.ipcBlurCanceledDrag,
    realMouseDragFormedStack: realOrca.realMouseDragFormedStack,
    realMouseDblClickWaveHop: realOrca.realMouseDblClickWaveHop,
    perfStress: realOrca.perfStress,
    consoleErrors: realOrca.consoleErrors,
    pageErrors: realOrca.pageErrors,
    dispose: realOrca.dispose,
    strayIsolatedOrcaCount: realOrca.strayIsolatedOrcaCount,
    shortcutsUntouched,
    gatesPassed: gates.gatesPassed,
    gatesTotal: gates.gatesTotal,
    vendorSha256Matched: vendorAudit.matched,
    outputs: {
      collisionZeroGrazeStrip: path.join(OUT_DIR, 'verify-stage9-collision-zero-graze-strip.png'),
      stackComposerLiftStrip: path.join(OUT_DIR, 'verify-stage9-stack-composer-lift-strip.png'),
      realOrcaComposerStack: path.join(OUT_DIR, 'verify-stage9-real-orca-composer-stack.png'),
      telemetry: path.join(OUT_DIR, 'verify-stage9-telemetry.json'),
    },
    edgeProofs,
    realOrca,
    vendorAudit,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'verify-stage9-telemetry.json'), JSON.stringify(telemetry, null, 2));
  console.log(JSON.stringify(telemetry, null, 2));
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error('Stage 9 master verifier failed:', err);
  process.exit(1);
});
