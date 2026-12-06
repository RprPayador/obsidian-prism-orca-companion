#!/usr/bin/env node
// Stage 8 Visual Proofs (0.1s Continuous Action Strips) & Isolated Real Orca.exe Interactive Verifier
// Pure Node + strict ADR-002 CDP (Page.* / Runtime.* / Target.* ONLY). Zero third-party deps.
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
  return { allMatch: matched === Object.keys(EXPECTED_VENDOR_SHAS).length, matched, total: Object.keys(EXPECTED_VENDOR_SHAS).length, results };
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
    if (req.url === '/stage8') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><head><meta charset="utf-8"><title>Stage 8 Visual QA</title></head><body style="margin:0;background:#090A0F;overflow:hidden;"></body></html>');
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
    timeout: 60000,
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

  function mountFreshStage(host, seed = 8801) {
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
    // Exact 0.1s stepped as 3 x 1/30s frames so physics, springs & sand evolve identically to live 30fps!
    stage.stepSimulationForTest(1 / 30);
    stage.stepSimulationForTest(1 / 30);
    stage.stepSimulationForTest(1 / 30);
  }
`;

// ============================================================================
// Proof 1: output/verify-stage8-collision-passing-strip.png
//   0.1s continuous action strip across 3 sub-strips at crisp 2x integer zoom:
//     Sub-strip A: Cat leaping parabolically over Dragon (t=0.0s..1.4s, 15 frames)
//     Sub-strip B: Pi swooping gracefully over Cat (t=0.0s..1.1s, 12 frames)
//     Sub-strip C: Dragon & Whale polite duck-pass choreography (t=0.0s..1.1s, 12 frames)
// ============================================================================
function buildCollisionPassingStripExpr() {
  return `(() => {
    ${SHELL_HELPER_JS}
    const terrainMod = window.__ORCA_PRISM_TERRAIN__;

    // --- Sub-strip A: Cat leaping over Dragon (t=0.0s..1.4s, 15 frames @ 0.1s) ---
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

      const cropX = 520, cropY = floor.y1 - 116, cropW = 240, cropH = 132;
      const frames = [];
      let sawLeapOver = false, sawJumpArc = false, sawWowCue = false;
      let maxApexClearPx = -999;

      for (let k = 0; k <= 14; k += 1) {
        if (k > 0) stepDt01(stage);
        const snap = stage.getSnapshot();
        const cat = snap.pets.find((p) => p.sessionId === 'cat-a');
        const drg = snap.pets.find((p) => p.sessionId === 'dragon-a');
        const bCat = ctrl.getPetBoundingBox('cat-a');
        const bDrg = ctrl.getPetBoundingBox('dragon-a');
        const ov = terrainMod.boxesOverlap(bCat, bDrg, 0);
        const horizGap = Math.round(Math.abs(cat.x - drg.x) - (bCat.w + bDrg.w) * 0.5);
        const apexClear = Math.round(bDrg.top - bCat.bottom);
        if (cat.passingState?.mode === 'leap_over') sawLeapOver = true;
        if (cat.inJumpArc) {
          sawJumpArc = true;
          if (apexClear > maxApexClearPx) maxApexClearPx = apexClear;
        }
        if (drg.cue?.kind === 'leaped_over') sawWowCue = true;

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
          overlapPx: Math.round(ov.overlapX * ov.overlapY),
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
          endOverlaps: endFrame.overlaps,
          endHorizGap: endFrame.horizGap,
        },
      };
    }

    // --- Sub-strip B: Pi swooping gracefully over Cat (t=0.0s..1.1s, 12 frames @ 0.1s) ---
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

      for (let k = 0; k <= 11; k += 1) {
        if (k > 0) stepDt01(stage);
        const snap = stage.getSnapshot();
        const pi = snap.pets.find((p) => p.sessionId === 'pi-b');
        const cat = snap.pets.find((p) => p.sessionId === 'cat-b');
        const bPi = ctrl.getPetBoundingBox('pi-b');
        const bCat = ctrl.getPetBoundingBox('cat-b');
        const ov = terrainMod.boxesOverlap(bPi, bCat, 0);
        const horizGap = Math.round(Math.abs(pi.x - cat.x) - (bPi.w + bCat.w) * 0.5);
        const apexClear = Math.round(bCat.top - bPi.bottom);
        if (pi.passingState?.mode === 'swoop_over') sawSwoop = true;
        if (apexClear > maxApexClearPx) maxApexClearPx = apexClear;

        frames.push({
          tSec: +(k * 0.1).toFixed(1),
          img: snapCrop(stage.canvas, cropX, cropY, cropW, cropH),
          piPose: pi.renderedPose || pi.pose,
          catPose: cat.renderedPose || cat.pose,
          mode: pi.passingState?.mode || '',
          horizGap,
          apexClear,
          overlaps: ov.overlaps,
          overlapPx: Math.round(ov.overlapX * ov.overlapY),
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
        metrics: {
          sawSwoop,
          maxApexClearPx,
          endOverlaps: endFrame.overlaps,
          endHorizGap: endFrame.horizGap,
        },
      };
    }

    // --- Sub-strip C: Dragon & Whale polite duck-pass choreography (t=0.0s..1.1s, 12 frames @ 0.1s) ---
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
        metrics: {
          sawYield,
          sawGo,
          endOverlaps: endFrame.overlaps,
          endHorizGap: endFrame.horizGap,
        },
      };
    }

    const subA = captureSubstripA();
    const subB = captureSubstripB();
    const subC = captureSubstripC();

    // Compose crisp 2x integer nearest-neighbor sheet (W = 2668)
    const Z = 2;
    const padX = 24;
    const gap = 12;
    const hdrH = 40;
    const W = 2668;
    const cellAW = subA.cropW * Z; // 480
    const cellAH = subA.cropH * Z; // 264
    const cellBW = subB.cropW * Z; // 432
    const cellBH = subB.cropH * Z; // 264

    const secTitleH = 44;
    const rowAH = hdrH + cellAH + 10;
    const rowBH = hdrH + cellBH + 10;
    const topBannerH = 88;
    const secAY = topBannerH;
    const secBY = secAY + secTitleH + rowAH * 3 + 18;
    const secCY = secBY + secTitleH + rowBH * 2 + 18;
    const H = secCY + secTitleH + rowBH * 2 + 24;

    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#07080D';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('STAGE 8 VISUAL PROOF 1 — 0.1s Continuous AABB Volume Collision & Non-Overlapping Passing Engine (2x Pixel Zoom)', 24, 36);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 14px Consolas, monospace';
    ctx.fillText('Every frame stepped at exact 0.1s intervals (3 x 1/30s). Dashed guides show live AABB volume envelopes; headers show poses, gap/clearance & overlap.', 24, 60);
    ctx.fillStyle = '#38BDF8';
    ctx.fillText(
      'Sub-A Cat leap_over Dragon: maxApexClr=' + subA.metrics.maxApexClearPx + 'px, wow=' + subA.metrics.sawWowCue + ', endOv=' + (subA.metrics.endOverlaps ? 'FAIL' : '0px') +
      '   |   Sub-B Pi swoop_over Cat: maxApexClr=' + subB.metrics.maxApexClearPx + 'px, endOv=' + (subB.metrics.endOverlaps ? 'FAIL' : '0px') +
      '   |   Sub-C Dragon/Whale polite_pass: yield=' + subC.metrics.sawYield + ', go=' + subC.metrics.sawGo + ', endOv=' + (subC.metrics.endOverlaps ? 'FAIL' : '0px'),
      24,
      80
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

    function drawSection(title, subtitle, accent, startY, frames, cols, cellW, cellH, rowH, labelFn, guideFn) {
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
        ctx.strokeStyle = '#252C40';
        ctx.lineWidth = 1;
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

        // Composer floor guide line
        const fy = vy + f.floorLocalY * Z;
        ctx.fillStyle = '#171C2B';
        ctx.fillRect(x, fy, cellW, cellH - f.floorLocalY * Z);
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, fy, cellW, 2);

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(f.img, 0, 0, f.img.width, f.img.height, x, vy, cellW, cellH);
        guideFn(x, vy, f);
      }
    }

    drawSection(
      'SUB-STRIP A — Cat Parabolic Leap-Over Dragon (t = 0.0s .. 1.4s)',
      'Cat sprints right -> triggers leap_over -> parabolic arc clears Dragon head -> Dragon reacts wow -> lands clear with 0px static overlap',
      '#A78BFA',
      secAY,
      subA.frames,
      5,
      cellAW,
      cellAH,
      rowAH,
      (f) => ({
        badgeColor: f.inJumpArc ? '#34D399' : f.mode ? '#C084FC' : '#94A3B8',
        line1: 'cat:' + f.catPose + ' | drg:' + f.drgPose + (f.cue === 'leaped_over' ? ' [WOW!]' : ''),
        line2Color: f.overlaps && !f.inJumpArc ? '#F87171' : '#7DD3FC',
        line2: f.inJumpArc
          ? 'LEAP ARC | headClr=' + (f.apexClear >= 0 ? '+' : '') + f.apexClear + 'px | gap=' + f.horizGap + 'px | ov=' + f.overlapPx + 'px'
          : 'GROUND   | gap=' + (f.horizGap >= 0 ? '+' : '') + f.horizGap + 'px | ov=' + f.overlapPx + 'px',
      }),
      (x, vy, f) => {
        drawBoxGuide(x, vy, f.bDrg, 'rgba(245, 158, 11, 0.34)');
        drawBoxGuide(x, vy, f.bCat, 'rgba(167, 139, 250, 0.42)');
      }
    );

    drawSection(
      'SUB-STRIP B — Pi Aerial Swoop-Over Cat (t = 0.0s .. 1.1s)',
      'Pi approaches Cat on floor -> triggers swoop_over Bezier aerial climb -> clears Cat head -> lands cleanly on far side (0px overlap)',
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
        line2Color: f.overlaps && !f.mode ? '#F87171' : '#6EE7B7',
        line2: (f.mode ? 'SWOOP | headClr=' + (f.apexClear >= 0 ? '+' : '') + f.apexClear + 'px' : 'FLOOR | gap=' + (f.horizGap >= 0 ? '+' : '') + f.horizGap + 'px') + ' | ov=' + f.overlapPx + 'px',
      }),
      (x, vy, f) => {
        drawBoxGuide(x, vy, f.bCat, 'rgba(167, 139, 250, 0.34)');
        drawBoxGuide(x, vy, f.bPi, 'rgba(56, 189, 248, 0.42)');
      }
    );

    drawSection(
      'SUB-STRIP C — Dragon & Whale Polite Duck-Pass Choreography (t = 0.0s .. 1.1s)',
      'Heavy Dragon meets Whale -> Whale yields in loaf/duck pose -> Dragon steps smoothly in front -> settles clear on far side (0px overlap)',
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

    return {
      dataUrl: out.toDataURL('image/png'),
      subA: subA.metrics,
      subB: subB.metrics,
      subC: subC.metrics,
    };
  })()`;
}

// ============================================================================
// Proof 2: output/verify-stage8-drag-toss-strip.png
//   0.1s continuous action strip (t=0.0s..1.9s, 20 frames @ 2x integer zoom):
//   Pickup (dangle + pendulum swing + trailing sand) -> hover over Whale showing
//   pulsing stack-drop indicator chevron -> release toss -> parabolic gravity fall
//   + right viewport edge bounce (-0.45) + squash recovery at clear floor spot!
// ============================================================================
function buildDragTossStripExpr() {
  return `(() => {
    ${SHELL_HELPER_JS}
    const terrainMod = window.__ORCA_PRISM_TERRAIN__;

    const { host, vw, vh } = buildMockOrcaShell();
    const stage = mountFreshStage(host, 8201);
    const ctrl = stage.controller;
    const t = terrainMod.extractOrcaTerrain(document, { width: vw, height: vh, dpr: 1 });
    const statusFloor = t.floors.find((f) => f.role === 'statusBar');
    const floorY = statusFloor.y1;

    stage.setSyntheticSessions([
      { sessionId: 'dt-cat', agent: 'antigravity', species: 'cat', model: 'gemini-3-pro', status: 'working', projectKey: 'p1' },
      { sessionId: 'dt-whale', agent: 'dsh', species: 'whale', model: 'deepseek-r1', status: 'resting', projectKey: 'p2' },
      { sessionId: 'dt-dragon', agent: 'codex', species: 'dragon', model: 'gpt-5', status: 'resting', projectKey: 'p3' },
    ], { skipSpawn: true, rebuildTerrain: false });

    const catStartX = vw - 310;
    const whaleX = vw - 220;
    const dragonX = vw - 130;

    ctrl.stagePetForVerification('dt-cat', {
      x: catStartX, y: floorY, vx: 0, vy: 0, facing: 'right',
      surfaceId: statusFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
      stage: 'working', workCyclePhase: 'pause', workCycleRemainingSec: 30, route: null,
    });
    ctrl.stagePetForVerification('dt-whale', {
      x: whaleX, y: floorY, vx: 0, vy: 0, facing: 'left',
      surfaceId: statusFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
      stage: 'post_review_resting', modeRemainingSec: 40, route: null,
    });
    ctrl.stagePetForVerification('dt-dragon', {
      x: dragonX, y: floorY, vx: 0, vy: 0, facing: 'left',
      surfaceId: statusFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor',
      stage: 'post_review_resting', modeRemainingSec: 40, route: null,
    });

    // Warm 0.15s so crystals settle cleanly before t=0.0s
    stage.stepSimulationForTest(0.05);
    stage.stepSimulationForTest(0.05);
    stage.stepSimulationForTest(0.05);

    const cropW = 360, cropH = 180;
    const cropX = vw - cropW, cropY = floorY - 166;
    const frames = [];
    let maxAbsDragVx = 0;
    let sawIndicator = false;
    let sawEdgeBounce = false;
    let sawSquashLand = false;
    let prevVx = 0;

    // Choreographed 0.0s..1.9s timeline (20 frames @ exact 0.1s)
    for (let k = 0; k <= 19; k += 1) {
      const tSec = +(k * 0.1).toFixed(1);
      let phaseLabel = 'GROUNDED';
      let hoverPreview = null;

      if (k === 1) {
        // t=0.1s: Pickup & sharp rightward drag swing
        stage.beginDragPet('dt-cat', catStartX + 2, floorY - 24);
        stage.moveDragPet('dt-cat', catStartX + 26, floorY - 52, 0.033);
        stage.moveDragPet('dt-cat', catStartX + 52, floorY - 64, 0.033);
        stage.stepSimulationForTest(1 / 30);
        phaseLabel = 'PICKUP SWING';
      } else if (k === 2) {
        stage.moveDragPet('dt-cat', catStartX + 70, floorY - 68, 0.033);
        stage.stepSimulationForTest(1 / 30);
        stage.moveDragPet('dt-cat', whaleX - 8, floorY - 64, 0.033);
        stage.stepSimulationForTest(1 / 30);
        hoverPreview = stage.moveDragPet('dt-cat', whaleX, floorY - 58, 0.033);
        stage.stepSimulationForTest(1 / 30);
        if (hoverPreview?.kind === 'stack') sawIndicator = true;
        phaseLabel = 'PENDULUM SWING';
      } else if (k >= 3 && k <= 6) {
        // t=0.3s..0.6s: Hover cleanly over Whale head -> pulsing pixel stack-drop indicator chevron!
        const hx = whaleX + Math.round(Math.sin(k * 1.4) * 3);
        const hy = floorY - 56;
        hoverPreview = stage.moveDragPet('dt-cat', hx, hy, 0.033);
        stage.stepSimulationForTest(1 / 30);
        hoverPreview = stage.moveDragPet('dt-cat', hx, hy, 0.033);
        stage.stepSimulationForTest(1 / 30);
        hoverPreview = stage.moveDragPet('dt-cat', hx, hy, 0.033);
        stage.stepSimulationForTest(1 / 30);
        if (hoverPreview?.kind === 'stack') sawIndicator = true;
        phaseLabel = 'STACK INDICATOR';
      } else if (k === 7) {
        // t=0.7s: Pull into wide-open air far past Dragon's stack zone & wind up rightward toss!
        const launchX = vw - 52;
        const launchY = floorY - 118;
        stage.moveDragPet('dt-cat', whaleX + 56, floorY - 88, 0.033);
        stage.stepSimulationForTest(1 / 30);
        stage.moveDragPet('dt-cat', launchX - 36, floorY - 108, 0.033);
        stage.stepSimulationForTest(1 / 30);
        stage.moveDragPet('dt-cat', launchX, launchY, 0.033);
        stage.stepSimulationForTest(1 / 30);
        phaseLabel = 'PULL & WIND-UP';
      } else if (k === 8) {
        // t=0.8s: Release open-space toss with crisp velocity toward right viewport edge!
        const launchX = vw - 52;
        const launchY = floorY - 118;
        stage.endDragPet('dt-cat', launchX, launchY, 720, -210);
        stage.stepSimulationForTest(1 / 30);
        if (ctrl.getPet('dt-cat').vx > 0) prevVx = ctrl.getPet('dt-cat').vx;
        stage.stepSimulationForTest(1 / 30);
        if (prevVx > 0 && ctrl.getPet('dt-cat').vx < 0) sawEdgeBounce = true;
        prevVx = ctrl.getPet('dt-cat').vx;
        stage.stepSimulationForTest(1 / 30);
        if (prevVx > 0 && ctrl.getPet('dt-cat').vx < 0) sawEdgeBounce = true;
        phaseLabel = sawEdgeBounce ? 'TOSS + WALL BOUNCE' : 'TOSS LAUNCH';
      } else if (k > 8) {
        for (let s = 0; s < 3; s += 1) {
          const vxBefore = ctrl.getPet('dt-cat').vx;
          stage.stepSimulationForTest(1 / 30);
          const pSub = ctrl.getPet('dt-cat');
          if (vxBefore > 0 && pSub.vx < 0) sawEdgeBounce = true;
          if (pSub.cue?.kind === 'toss_land' && pSub.cue?.pose === 'squash') sawSquashLand = true;
        }
        const pNow = ctrl.getPet('dt-cat');
        phaseLabel = pNow.inTossFall
          ? (pNow.vx < 0 ? 'EDGE BOUNCE FALL' : 'PARABOLIC ARC')
          : pNow.cue?.kind === 'toss_land'
            ? 'SQUASH LAND'
            : 'CLEAR SETTLED';
      }

      const snap = stage.getSnapshot();
      const cat = snap.pets.find((p) => p.sessionId === 'dt-cat');
      const bCat = ctrl.getPetBoundingBox('dt-cat');
      const bWhl = ctrl.getPetBoundingBox('dt-whale');
      const bDrg = ctrl.getPetBoundingBox('dt-dragon');
      const ovW = terrainMod.boxesOverlap(bCat, bWhl, 0);
      const ovD = terrainMod.boxesOverlap(bCat, bDrg, 0);
      if (Math.abs(cat.dragVx || 0) > maxAbsDragVx) maxAbsDragVx = Math.abs(cat.dragVx || 0);
      if (k >= 9 && prevVx > 0 && cat.vx < 0) sawEdgeBounce = true;
      prevVx = cat.vx;
      if (cat.cue?.kind === 'toss_land' && cat.cue?.pose === 'squash') sawSquashLand = true;

      frames.push({
        tSec,
        phaseLabel,
        img: snapCrop(stage.canvas, cropX, cropY, cropW, cropH),
        pose: cat.renderedPose || cat.pose,
        x: Math.round(cat.x),
        y: Math.round(cat.y),
        vx: Math.round(cat.vx),
        vy: Math.round(cat.vy),
        dragVx: Math.round(cat.dragVx || 0),
        dragging: Boolean(cat.dragging),
        inTossFall: Boolean(cat.inTossFall),
        hasIndicator: hoverPreview?.kind === 'stack',
        sandCount: cat.sandGrainCount || 0,
        overlapsAny: ovW.overlaps || ovD.overlaps,
        floorLocalY: floorY - cropY,
      });
    }

    const endF = frames[frames.length - 1];
    stage.dispose();
    host.remove();

    // Compose crisp 2x integer zoom sheet (4 cols x 5 rows = 20 frames)
    const Z = 2;
    const cols = 4;
    const rows = 5;
    const cellW = cropW * Z; // 680
    const cellH = cropH * Z; // 360
    const hdrH = 40;
    const gap = 12;
    const padX = 24;
    const topH = 88;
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
    ctx.fillText('STAGE 8 VISUAL PROOF 2 — 0.1s Interactive Mouse Drag, Pendulum Swing, Stack-Drop Chevron & Parabolic Toss Bounce (2x Pixel Zoom)', 24, 38);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 14px Consolas, monospace';
    ctx.fillText('t = 0.0s .. 1.9s on statusBar floor (y=' + floorY + ') beside right viewport wall (x=' + vw + '): pickup dangle -> Whale stack indicator -> open toss -> -0.45 wall bounce -> clear squash landing.', 24, 62);
    ctx.fillStyle = '#34D399';
    ctx.fillText(
      'max|dragVx|=' + Math.round(maxAbsDragVx) + 'px/s  |  stackIndicatorShown=' + sawIndicator +
      '  |  rightEdgeBounce=' + sawEdgeBounce + '  |  squashLandCue=' + sawSquashLand +
      '  |  endSpotClear=' + (!endF.overlapsAny) + ' (x=' + endF.x + ', y=' + endF.y + ')',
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
      ctx.strokeStyle = f.hasIndicator ? '#60A5FA' : f.phaseLabel === 'EDGE BOUNCE FALL' ? '#F59E0B' : '#252C40';
      ctx.lineWidth = f.hasIndicator ? 2 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, hdrH + cellH - 1);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 13px Consolas, monospace';
      ctx.fillText('t=' + f.tSec.toFixed(1) + 's', x + 10, y + 17);
      ctx.fillStyle = f.hasIndicator ? '#60A5FA' : f.dragging ? '#C084FC' : f.inTossFall ? '#FBBF24' : '#34D399';
      ctx.fillText('[' + f.phaseLabel + '] pose=' + f.pose, x + 76, y + 17);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 12px Consolas, monospace';
      ctx.fillText(
        'pos=(' + f.x + ',' + f.y + ')  vel=(' + f.vx + ',' + f.vy + ')  dragVx=' + f.dragVx + '  sand=' + f.sandCount + '  ov=' + (f.overlapsAny ? 'YES' : '0px'),
        x + 10,
        y + 34
      );

      const vy = y + hdrH;
      ctx.fillStyle = '#0B0B0E';
      ctx.fillRect(x, vy, cellW, cellH);

      // Floor bar & right viewport wall marker
      const fy = vy + f.floorLocalY * Z;
      ctx.fillStyle = '#171C2B';
      ctx.fillRect(x, fy, cellW, cellH - f.floorLocalY * Z);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x, fy, cellW, 2);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.fillRect(x + cellW - 4, vy, 4, cellH);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, f.img.width, f.img.height, x, vy, cellW, cellH);
    }

    return {
      dataUrl: out.toDataURL('image/png'),
      maxAbsDragVx: Math.round(maxAbsDragVx),
      sawIndicator,
      sawEdgeBounce,
      sawSquashLand,
      endSpotClear: !endF.overlapsAny,
      endInTossFall: endF.inTossFall,
      endPos: { x: endF.x, y: endF.y },
    };
  })()`;
}

// ============================================================================
// Proof 3: output/verify-stage8-stacking-tower-strip.png
//   0.1s continuous action strip (t=0.0s..2.3s, 24 frames @ 2x integer zoom):
//   4-tier 叠叠乐 tower (Whale -> Dragon -> Cat -> Pi, alternating L/R/L/R crystals)
//   -> Whale walking 0.55x carrying swaying tower -> Composer resize -60px (0.0px drift!)
//   -> Pulling middle Cat OUT -> Pi drops via gravity onto Dragon (0 orphans!)
//   -> Double-click joyful staggered wave hop!
// ============================================================================
function buildStackingTowerStripExpr() {
  return `(() => {
    ${SHELL_HELPER_JS}
    const terrainMod = window.__ORCA_PRISM_TERRAIN__;

    const { host, composer, vw, vh } = buildMockOrcaShell();
    const stage = mountFreshStage(host, 8301);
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

    // Build full 4-tier 叠叠乐 tower: Whale -> Dragon -> Cat -> Pi
    stage.stackPetsForTest('tw-dragon', 'tw-whale');
    stage.stackPetsForTest('tw-cat', 'tw-dragon');
    stage.stackPetsForTest('tw-pi', 'tw-cat');

    // Warm crystals onto alternating L/R/L/R targets cleanly
    stage.stepSimulationForTest(1 / 30);

    const cropX = 515, cropY = compTop0 - 226, cropW = 260, cropH = 242;
    const frames = [];
    let composerFloorY = compTop0;
    let maxResizeDriftPx = 0;
    let sawMiddlePullCascade = false;
    let piRestackedOnDragon = false;
    let sawWaveHopOffset = false;
    let crystalAlternatingOk = false;

    const startBaseX = ctrl.getPet('tw-whale').x;

    for (let k = 0; k <= 23; k += 1) {
      const tSec = +(k * 0.1).toFixed(1);
      let phase = '4-TIER WALK (0.55x)';

      if (k > 0 && k <= 5) {
        stepDt01(stage);
        phase = '4-TIER WALK (0.55x)';
      } else if (k === 6) {
        // Settle base cleanly on compTop0 right before composer growth so lift delta is exact -60.0px
        const bx = ctrl.getPet('tw-whale').x;
        ctrl.stagePetForVerification('tw-whale', {
          x: bx, y: compTop0, vx: 0, vy: 0, route: null, stage: 'post_review_resting', modeRemainingSec: 60,
        });
        stage.stepSimulationForTest(0.002);
        phase = 'PRE-RESIZE (y=' + compTop0 + ')';
      } else if (k === 7) {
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
        phase = 'COMPOSER LIFT (-60px)';
      } else if (k === 8 || k === 9) {
        stepDt01(stage);
        phase = 'LIFTED 4-TIER (y=' + compTopLift + ')';
      } else if (k === 10) {
        // t=1.0s: Pull MIDDLE Cat OUT to the right -> Pi enters gravity cascade onto Dragon!
        const cPos = ctrl.getPet('tw-cat');
        stage.beginDragPet('tw-cat', cPos.x + 28, cPos.y - 6);
        stage.moveDragPet('tw-cat', cPos.x + 76, cPos.y - 10, 0.033);
        stage.stepSimulationForTest(1 / 30);
        if (ctrl.getPet('tw-pi').inTossFall) sawMiddlePullCascade = true;
        phase = 'MIDDLE PULL -> CASCADE';
      } else if (k === 11) {
        const cPos = ctrl.getPet('tw-cat');
        stage.moveDragPet('tw-cat', Math.min(736, cPos.x + 24), compTopLift - 26, 0.033);
        stepDt01(stage);
        phase = 'PI GRAVITY DROP';
      } else if (k === 12) {
        // Release pulled Cat onto floor on the right side
        stage.endDragPet('tw-cat', 725, compTopLift - 20, 20, 0);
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
        // t=1.7s: Double-click Base Whale -> staggered joyful wave hop!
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

      if (k === 3) {
        // Verify alternating L/R/L/R crystal horizontal offsets around base center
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
        whaleBaseY: Math.round(whl.baseY),
        piY: Math.round(pi.y),
        piBaseY: Math.round(pi.baseY),
        piFalling: Boolean(pi.inTossFall),
        waveActive: whl.stackWaveElapsedSec >= 0 || drg.stackWaveElapsedSec >= 0 || pi.stackWaveElapsedSec >= 0,
      });
    }

    const walkedDx = +(ctrl.getPet('tw-whale').x - startBaseX).toFixed(1);
    const finalChain = ctrl.getStackChain('tw-whale');
    const floatingOrphans = ctrl.getAllPets().filter((p) => p.inTossFall || (p.surfaceKind === 'air' && p.species !== 'pi')).length;
    stage.dispose();
    host.remove();

    // Compose crisp 2x integer zoom sheet (6 cols x 4 rows = 24 frames)
    const Z = 2;
    const cols = 6;
    const rows = 4;
    const cellW = cropW * Z; // 520
    const cellH = cropH * Z; // 456
    const hdrH = 40;
    const gap = 10;
    const padX = 24;
    const topH = 88;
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
    ctx.fillText('STAGE 8 VISUAL PROOF 3 — 0.1s 叠叠乐 4-Tier Stacking Tower: 0.55x Sway Walk, -60px Composer Lift, Middle-Pull Cascade & Wave Hop (2x Zoom)', 24, 38);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 14px Consolas, monospace';
    ctx.fillText('t = 0.0s .. 2.3s: [Whale->Dragon->Cat->Pi] L/R/L/R crystals -> 0.55x walk -> composer y=' + compTop0 + '->' + compTopLift + ' (0.0px drift) -> pull Cat out -> Pi drops onto Dragon -> dblclick wave hop.', 24, 62);
    ctx.fillStyle = '#38BDF8';
    ctx.fillText(
      'walkedDx=' + walkedDx + 'px  |  L/R/L/R crystals=' + crystalAlternatingOk + '  |  composerLiftDrift=' + maxResizeDriftPx.toFixed(1) + 'px' +
      '  |  middlePullCascade=' + sawMiddlePullCascade + '  |  piRestackedOnDragon=' + piRestackedOnDragon +
      '  |  floatingOrphans=' + floatingOrphans + '  |  waveHop=' + sawWaveHopOffset,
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
      const isHighlight = f.phase.includes('LIFT') || f.phase.includes('PULL') || f.phase.includes('WAVE');
      ctx.strokeStyle = f.phase.includes('LIFT') ? '#34D399' : f.phase.includes('PULL') || f.phase.includes('DROP') ? '#F59E0B' : f.phase.includes('WAVE') ? '#C084FC' : '#252C40';
      ctx.lineWidth = isHighlight ? 2 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, hdrH + cellH - 1);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 12px Consolas, monospace';
      ctx.fillText('t=' + f.tSec.toFixed(1) + 's', x + 8, y + 16);
      ctx.fillStyle = f.phase.includes('LIFT') ? '#34D399' : f.phase.includes('WAVE') ? '#E879F9' : f.phase.includes('PULL') || f.phase.includes('DROP') ? '#FBBF24' : '#7DD3FC';
      ctx.fillText(f.phase, x + 68, y + 16);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 11px Consolas, monospace';
      ctx.fillText(
        'tiers=' + f.chainLen + '  floorY=' + f.composerFloorY + '  baseX=' + f.whaleX + '  piY=' + f.piY + (f.piFalling ? ' [FALL]' : f.waveActive ? ' [WAVE]' : ''),
        x + 8,
        y + 33
      );

      const vy = y + hdrH;
      ctx.fillStyle = '#0B0B0E';
      ctx.fillRect(x, vy, cellW, cellH);

      // Draw actual composer surface top border (shifts visibly upward by -60px!)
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
      sawMiddlePullCascade,
      piRestackedOnDragon,
      finalChain,
      floatingOrphans,
      sawWaveHopOffset,
    };
  })()`;
}

// ============================================================================
// Runner 1: Headless Edge 0.1s Continuous Motion Strips (Proofs 1, 2, 3)
// ============================================================================
async function runHeadlessEdgeStrips() {
  const edgeExe = findEdgeBinary();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage8-edge-'));
  const { server, port } = await startBlankHttpServer();
  let proc = null;
  let client = null;
  try {
    const launched = await launchHeadlessEdge(edgeExe, tmpDir, `http://127.0.0.1:${port}/stage8`);
    proc = launched.proc;
    const target = await waitForPageTarget(launched.cdpPort, '/stage8');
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

    const r1 = await client.send('Runtime.evaluate', { expression: buildCollisionPassingStripExpr(), returnByValue: true }, 30000);
    if (r1.exceptionDetails) throw new Error(`Proof 1 error: ${JSON.stringify(r1.exceptionDetails)}`);
    const p1 = r1.result.value;
    saveDataUrlPng(p1.dataUrl, path.join(OUT_DIR, 'verify-stage8-collision-passing-strip.png'));

    const r2 = await client.send('Runtime.evaluate', { expression: buildDragTossStripExpr(), returnByValue: true }, 30000);
    if (r2.exceptionDetails) throw new Error(`Proof 2 error: ${JSON.stringify(r2.exceptionDetails)}`);
    const p2 = r2.result.value;
    saveDataUrlPng(p2.dataUrl, path.join(OUT_DIR, 'verify-stage8-drag-toss-strip.png'));

    const r3 = await client.send('Runtime.evaluate', { expression: buildStackingTowerStripExpr(), returnByValue: true }, 30000);
    if (r3.exceptionDetails) throw new Error(`Proof 3 error: ${JSON.stringify(r3.exceptionDetails)}`);
    const p3 = r3.result.value;
    saveDataUrlPng(p3.dataUrl, path.join(OUT_DIR, 'verify-stage8-stacking-tower-strip.png'));

    return {
      collisionPassing: { subA: p1.subA, subB: p1.subB, subC: p1.subC },
      dragToss: {
        maxAbsDragVx: p2.maxAbsDragVx,
        sawIndicator: p2.sawIndicator,
        sawEdgeBounce: p2.sawEdgeBounce,
        sawSquashLand: p2.sawSquashLand,
        endSpotClear: p2.endSpotClear,
        endInTossFall: p2.endInTossFall,
        endPos: p2.endPos,
      },
      stackingTower: {
        walkedDx: p3.walkedDx,
        crystalAlternatingOk: p3.crystalAlternatingOk,
        maxResizeDriftPx: p3.maxResizeDriftPx,
        sawMiddlePullCascade: p3.sawMiddlePullCascade,
        piRestackedOnDragon: p3.piRestackedOnDragon,
        finalChain: p3.finalChain,
        floatingOrphans: p3.floatingOrphans,
        sawWaveHopOffset: p3.sawWaveHopOffset,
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
// Runner 2: Isolated Real Orca.exe Interactive Mouse/Pointer Verification (Proof 4)
//   Strict ADR-002 (Page.* / Runtime.* / Target.* ONLY — zero non-allowlisted CDP!)
//   Verifies elementFromPoint hit-testing + pass-through + real PointerEvent/MouseEvent
//   16-step drag-to-stack + mid-drag stack-drop indicator + dblclick wave hop +
//   composer focus preservation + 0-leak dispose + 0 stray isolated Orca.exe!
// ============================================================================
async function runIsolatedRealOrcaStage8() {
  const orcaExe = resolveRealOrcaBinary();
  const baseTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage8-isolated-'));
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

    // Wait for cold-start onboarding modal to appear, then cleanly dismiss onboarding & update popups so live Orca workspace is 100% unobstructed!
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

    // Inject fresh Stage 8 companion bundle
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

    // Run real DOM elementFromPoint + real PointerEvent/MouseEvent 16-step drag-to-stack + dblclick wave hop + focus preservation!
    const interactiveRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const comp = window.__orcaPrismCompanion;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || comp?.mascotDock?.ecosystemStage || null;
        if (!stage) return { error: 'Stage not mounted' };

        stage.stop();
        stage.setWindowActive(true);
        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const floor = t.floors.find((f) => f.role === 'composer') || t.floors.find((f) => f.role === 'statusBar') || t.floors[0];
        const midX = Math.round((floor.x1 + floor.x2) * 0.5);

        stage.setSyntheticSessions([
          {
            sessionId: 's8-whale',
            agent: 'dsh',
            species: 'whale',
            model: 'deepseek-r1',
            status: 'resting',
            projectName: 'Stage8-Live',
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
            sessionId: 's8-cat',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            status: 'working',
            projectName: 'Stage8-Live',
            initialStagePatch: {
              stage: 'working',
              x: Math.max(floor.x1 + 90, midX - 150),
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
            sessionId: 's8-dragon',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.4',
            status: 'resting',
            projectName: 'Stage8-Live',
            initialStagePatch: {
              stage: 'post_review_resting',
              x: Math.min(floor.x2 - 90, midX + 150),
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
            sessionId: 's8-pi',
            agent: 'pi',
            species: 'pi',
            model: 'claude-opus-4-6',
            status: 'roaming',
            projectName: 'Stage8-Live',
            initialStagePatch: {
              stage: 'post_review_roaming',
              x: Math.min(floor.x2 - 140, midX + 260),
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

        // Force render + hitbox sync
        stage.stepSimulationForTest(1 / 30);
        stage.renderNow();

        const catBtn = document.querySelector('[data-orca-pet-id="s8-cat"]');
        const whaleBtn = document.querySelector('[data-orca-pet-id="s8-whale"]');
        const dragonBtn = document.querySelector('[data-orca-pet-id="s8-dragon"]');
        if (!catBtn || !whaleBtn || !dragonBtn) {
          return { error: 'Missing live hitbox buttons' };
        }

        const catRect = catBtn.getBoundingClientRect();
        const whaleRect = whaleBtn.getBoundingClientRect();
        const dragonRect = dragonBtn.getBoundingClientRect();

        // 1. Verify elementFromPoint hits exact live [data-orca-pet-id] hitbox AND empty canvas passes straight through to Orca UI!
        const catCx = Math.round(catRect.left + catRect.width * 0.5);
        const catCy = Math.round(catRect.top + catRect.height * 0.5);
        const hitAtCat = document.elementFromPoint(catCx, catCy);
        const hitBoxExactMatch = hitAtCat === catBtn && hitAtCat?.getAttribute?.('data-orca-pet-id') === 's8-cat';

        const emptyX = Math.max(320, Math.min(window.innerWidth - 320, midX));
        const emptyY = Math.max(t.tabBarY + 80, Math.round((t.tabBarY + floor.y1) * 0.42));
        const hitAtEmpty = document.elementFromPoint(emptyX, emptyY);
        const passThroughToOrcaUi = Boolean(
          hitAtEmpty &&
          hitAtEmpty.id !== 'orca-prism-ecosystem-canvas' &&
          !hitAtEmpty.closest?.('#orca-prism-mascot-host')
        );

        // 2. Focus visible real Orca composer editor (or temporary probe textarea if cold-start Orca has only terminal open)
        const isVisibleInput = (el) => {
          if (!el || el.disabled) return false;
          const r = el.getBoundingClientRect?.();
          return Boolean(r && r.width >= 60 && r.height >= 16);
        };
        let focusTarget =
          Array.from(document.querySelectorAll('[data-native-chat-prompt-editor], textarea:not(.xterm-helper-textarea), [contenteditable="true"]')).find(isVisibleInput) ||
          null;
        let createdFocusProbe = false;
        if (focusTarget) {
          focusTarget.focus();
        }
        if (!focusTarget || document.activeElement !== focusTarget) {
          focusTarget = document.createElement('textarea');
          focusTarget.id = 'stage8-focus-probe';
          focusTarget.setAttribute('aria-label', 'Stage 8 Focus Preservation Probe');
          focusTarget.style.cssText = 'position:fixed;left:340px;top:90px;width:240px;height:28px;opacity:0.01;z-index:1;';
          document.body.appendChild(focusTarget);
          focusTarget.focus();
          createdFocusProbe = true;
        }
        const focusBefore = document.activeElement === focusTarget;

        // Helper: dispatch real MouseEvent + 16-step PointerEvent drag sequence onto live hitbox button & window
        async function realPointerDragTo(btn, targetX, targetY, pointerId) {
          const r = btn.getBoundingClientRect();
          const sx = Math.round(r.left + r.width * 0.5);
          const sy = Math.round(r.top + r.height * 0.5);
          btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: sx, clientY: sy }));
          btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId, pointerType: 'mouse', isPrimary: true, clientX: sx, clientY: sy }));

          let sawDragging = false;
          let sawGrabbingCursor = false;
          let maxDragVx = 0;
          let focusKeptDuringDrag = document.activeElement === focusTarget;

          const steps = 16;
          for (let i = 1; i <= steps; i += 1) {
            const u = i / steps;
            const arcLift = Math.sin(u * Math.PI) * 44;
            const px = Math.round(sx + (targetX - sx) * u);
            const py = Math.round(sy + (targetY - sy) * u - arcLift);
            window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId, pointerType: 'mouse', isPrimary: true, clientX: px, clientY: py }));
            stage.stepSimulationForTest(1 / 30);
            const sid = btn.getAttribute('data-orca-pet-id');
            const p = stage.controller.getPet(sid);
            if (p?.dragging) sawDragging = true;
            if (btn.style.cursor === 'grabbing') sawGrabbingCursor = true;
            if (Math.abs(p?.dragVx || 0) > maxDragVx) maxDragVx = Math.abs(p.dragVx);
            if (document.activeElement !== focusTarget) focusKeptDuringDrag = false;
            await wait(12);
          }

          window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, buttons: 0, pointerId, pointerType: 'mouse', isPrimary: true, clientX: targetX, clientY: targetY }));
          btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0, buttons: 0, clientX: targetX, clientY: targetY }));
          btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, clientX: targetX, clientY: targetY }));
          stage.stepSimulationForTest(1 / 30);
          return {
            sawDragging,
            sawGrabbingCursor,
            maxDragVx: Math.round(maxDragVx),
            focusKeptDuringDrag: focusKeptDuringDrag && document.activeElement === focusTarget,
          };
        }

        // 3. Drag Cat onto Whale's head (16 real pointermove frames!) -> forms real 2-tier 叠叠乐 tower!
        const whalePet = stage.controller.getPet('s8-whale');
        const drag1 = await realPointerDragTo(catBtn, Math.round(whalePet.x), Math.round(whalePet.y - 38), 11);
        const chainAfterDrag1 = stage.controller.getStackChain('s8-whale');

        // 4. Drag Dragon onto Cat's head (16 real pointermove frames!) -> forms real 3-tier 叠叠乐 tower!
        const catPetStacked = stage.controller.getPet('s8-cat');
        const drag2 = await realPointerDragTo(dragonBtn, Math.round(catPetStacked.x), Math.round(catPetStacked.y - 36), 12);
        const chainAfterDrag2 = stage.controller.getStackChain('s8-whale');

        // 5. Real dblclick on Whale hitbox -> staggered wave hop!
        const wRectNow = whaleBtn.getBoundingClientRect();
        whaleBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: wRectNow.left + 20, clientY: wRectNow.top + 20 }));
        whaleBtn.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, button: 0, detail: 2, clientX: wRectNow.left + 20, clientY: wRectNow.top + 20 }));

        let sawWaveHop = false;
        let sawWaveOffsetY = false;
        for (let i = 0; i < 6; i += 1) {
          stage.stepSimulationForTest(0.035);
          const sp = stage.getSnapshot();
          const wNow = sp.pets.find((p) => p.sessionId === 's8-whale');
          const cNow = sp.pets.find((p) => p.sessionId === 's8-cat');
          const dNow = sp.pets.find((p) => p.sessionId === 's8-dragon');
          if (wNow?.stackWaveElapsedSec >= 0 || cNow?.stackWaveElapsedSec >= 0 || dNow?.stackWaveElapsedSec >= 0) {
            sawWaveHop = true;
          }
          if ((wNow && wNow.y < wNow.baseY - 3) || (cNow && cNow.y < cNow.baseY - 3) || (dNow && dNow.y < dNow.baseY - 3)) {
            sawWaveOffsetY = true;
          }
        }
        stage.renderNow();

        const focusAfter = document.activeElement === focusTarget;
        if (createdFocusProbe && focusTarget.parentNode) focusTarget.remove();

        // Dismiss any delayed bottom-right auto-update toast cleanly right before screenshot (never touching focus!)
        for (const el of Array.from(document.querySelectorAll('div, section, aside'))) {
          if (el.id === 'orca-prism-mascot-host' || el.id === 'orca-prism-bg-root' || el.closest('#orca-prism-mascot-host')) continue;
          const r = el.getBoundingClientRect?.();
          if (!r || r.width < 180 || r.width > 520 || r.height < 80 || r.height > 280 || r.right < window.innerWidth - 80) continue;
          const txt = String(el.textContent || '');
          if (/可用更新|已准备就绪|Update available/i.test(txt)) {
            const closeBtn = Array.from(el.querySelectorAll('button')).find((b) => !/更新|发行说明|打开|Update|Notes/i.test(String(b.textContent || '')));
            if (closeBtn) closeBtn.click();
          }
        }
        await wait(80);

        const finalSnap = stage.getSnapshot();
        return {
          contentHash: comp.contentHash,
          bundleBytes: ${bundle.source.length},
          viewport: t.viewport,
          hitBoxExactMatch,
          passThroughToOrcaUi,
          passThroughTag: hitAtEmpty?.tagName || '',
          usedNativeComposerFocus: !createdFocusProbe,
          composerFocusPreserved: Boolean(focusBefore && drag1.focusKeptDuringDrag && drag2.focusKeptDuringDrag && focusAfter),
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
            stackIndex: p.stackIndex,
            pose: p.renderedPose || p.pose,
            crystalX: p.crystalX,
            crystalY: p.crystalY,
          })),
        };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 30000);

    if (interactiveRes.exceptionDetails) {
      throw new Error(`Real Orca Stage 8 interactive probe failed: ${interactiveRes.exceptionDetails.text}`);
    }

    const shot = await client.send('Page.captureScreenshot', { format: 'png' }, 20000);
    fs.writeFileSync(path.join(OUT_DIR, 'verify-stage8-real-orca-interactive.png'), Buffer.from(shot.data, 'base64'));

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
      ...interactiveRes.result.value,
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

  console.log('[1/3] Rendering Stage 8 0.1s continuous motion strips via headless Edge...');
  const edgeProofs = await runHeadlessEdgeStrips();

  console.log('[2/3] Running isolated real Orca.exe Stage 8 interactive drag/stack/wave-hop test...');
  const realOrca = await runIsolatedRealOrcaStage8();

  console.log('[3/3] Verifying full test/gates/*.test.mjs suite...');
  const gates = runAllGatesCount();

  const shortcutsAfter = snapshotLiveOrcaShortcuts();
  const shortcutsExactMatch = JSON.stringify(shortcutsBefore) === JSON.stringify(shortcutsAfter);
  const shortcutsUntouched = shortcutsExactMatch ? Object.keys(shortcutsAfter).length : 0;

  const ok = Boolean(
    vendorAudit.allMatch &&
    edgeProofs.collisionPassing.subA.sawLeapOver &&
    edgeProofs.collisionPassing.subA.maxApexClearPx >= 10 &&
    edgeProofs.collisionPassing.subA.sawWowCue &&
    !edgeProofs.collisionPassing.subA.endOverlaps &&
    edgeProofs.collisionPassing.subB.sawSwoop &&
    edgeProofs.collisionPassing.subB.maxApexClearPx >= 10 &&
    !edgeProofs.collisionPassing.subB.endOverlaps &&
    edgeProofs.collisionPassing.subC.sawYield &&
    edgeProofs.collisionPassing.subC.sawGo &&
    !edgeProofs.collisionPassing.subC.endOverlaps &&
    edgeProofs.dragToss.maxAbsDragVx > 80 &&
    edgeProofs.dragToss.sawIndicator &&
    edgeProofs.dragToss.sawEdgeBounce &&
    edgeProofs.dragToss.sawSquashLand &&
    edgeProofs.dragToss.endSpotClear &&
    !edgeProofs.dragToss.endInTossFall &&
    edgeProofs.stackingTower.walkedDx >= 5.0 &&
    edgeProofs.stackingTower.crystalAlternatingOk &&
    edgeProofs.stackingTower.maxResizeDriftPx === 0 &&
    edgeProofs.stackingTower.sawMiddlePullCascade &&
    edgeProofs.stackingTower.piRestackedOnDragon &&
    edgeProofs.stackingTower.floatingOrphans === 0 &&
    edgeProofs.stackingTower.sawWaveHopOffset &&
    realOrca.hitBoxExactMatch &&
    realOrca.passThroughToOrcaUi &&
    realOrca.composerFocusPreserved &&
    realOrca.realMouseDragFormedStack &&
    realOrca.realMouseDblClickWaveHop &&
    realOrca.consoleErrors.length === 0 &&
    realOrca.pageErrors.length === 0 &&
    realOrca.dispose?.remainingManaged === 0 &&
    realOrca.dispose?.companionCleared === true &&
    realOrca.strayIsolatedOrcaCount === 0 &&
    shortcutsExactMatch &&
    gates.exitCode === 0 &&
    gates.gatesPassed === gates.gatesTotal &&
    gates.gatesTotal >= 85
  );

  const telemetry = {
    ok,
    generatedAt: new Date().toISOString(),
    bundle: {
      contentHash: freshBundle.contentHash,
      bytes: freshBundle.source.length,
    },
    composerFocusPreserved: realOrca.composerFocusPreserved,
    realMouseDragFormedStack: realOrca.realMouseDragFormedStack,
    realMouseDblClickWaveHop: realOrca.realMouseDblClickWaveHop,
    consoleErrors: realOrca.consoleErrors,
    pageErrors: realOrca.pageErrors,
    dispose: realOrca.dispose,
    strayIsolatedOrcaCount: realOrca.strayIsolatedOrcaCount,
    shortcutsUntouched,
    gatesPassed: gates.gatesPassed,
    gatesTotal: gates.gatesTotal,
    vendorSha256Matched: vendorAudit.matched,
    outputs: {
      collisionPassingStrip: path.join(OUT_DIR, 'verify-stage8-collision-passing-strip.png'),
      dragTossStrip: path.join(OUT_DIR, 'verify-stage8-drag-toss-strip.png'),
      stackingTowerStrip: path.join(OUT_DIR, 'verify-stage8-stacking-tower-strip.png'),
      realOrcaInteractive: path.join(OUT_DIR, 'verify-stage8-real-orca-interactive.png'),
      telemetry: path.join(OUT_DIR, 'verify-stage8-telemetry.json'),
    },
    edgeProofs,
    realOrca,
    vendorAudit,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'verify-stage8-telemetry.json'), JSON.stringify(telemetry, null, 2));
  console.log(JSON.stringify(telemetry, null, 2));
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error('Stage 8 visual verifier failed:', err);
  process.exit(1);
});
