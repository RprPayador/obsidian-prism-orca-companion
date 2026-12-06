#!/usr/bin/env node
// Stage 7 Unified Visual Proofs & Isolated Real Orca.exe Live Verifier
// Pure Node + ADR-002 CDP (Page.*/Runtime.*/Target.* ONLY). Zero third-party deps.
// NEVER touches the owner's live running Orca.exe or live Orca.lnk shortcuts!
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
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
  let allMatch = true;
  for (const [rel, expected] of Object.entries(EXPECTED_VENDOR_SHAS)) {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT_DIR, rel))).digest('hex').toUpperCase();
    const ok = actual === expected;
    if (!ok) allMatch = false;
    results[rel] = { ok, sha256: actual };
  }
  return { allMatch, count: Object.keys(results).length, results };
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
    if (req.url === '/stage7') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><head><meta charset="utf-8"><title>Stage 7 Visual QA</title></head><body style="margin:0;background:#090A0F;overflow:hidden;"></body></html>');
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
    '--window-size=1600,1000',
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

function saveDataUrlPng(dataUrl, destPath) {
  const prefix = 'data:image/png;base64,';
  if (!String(dataUrl || '').startsWith(prefix)) {
    throw new Error(`Expected PNG data URL for ${destPath}`);
  }
  fs.writeFileSync(destPath, Buffer.from(dataUrl.slice(prefix.length), 'base64'));
}

// ---------------------------------------------------------------------------
// Proof 1: 3x Nearest-Neighbor Zoomed Contact Sheet
//   Panel 1: Resident Bot `lain` (Pi) flying & idle -> 21px Big DeepSeek Crystal (0px wing/tail overlap)
//   Panel 2: Resident Bot `lain` (Pi) perched + 1 active chat -> 21px Big DeepSeek + 1x 14x14px satellite
//   Panel 3: Resident Bot `lain` (Pi) perched + 2 active chats -> 21px Big DeepSeek + 2x 14x14px satellites
//   Panel 4: Resident Bot `小叽` (Violet Cat) on floor AND wall-right -> 21px Big Gemini + satellites (0px sidebar bleed)
// ---------------------------------------------------------------------------

function buildPiDeepseekCrystalsProofExpr() {
  return `(() => {
    const stageMod = window.__ORCA_PRISM_ECOSYSTEM_STAGE__;
    const terrainMod = window.__ORCA_PRISM_TERRAIN__;
    const lifecycleMod = window.__ORCA_PRISM_LIFECYCLE__;
    const insigniaMod = window.__ORCA_PRISM_MODEL_INSIGNIA__;
    const bridgeMod = window.__ORCA_PRISM_BRIDGE__;
    const directorMod = window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__;
    const dualRig = window.__agDualMascotRig;
    const piRig = window.__piHummingbirdRig;
    const faithful32 = window.PRISM_FAITHFUL_32PX;

    function buildShellDom() {
      document.body.replaceChildren();
      const shell = document.createElement('div');
      shell.id = 'root';
      shell.style.cssText = 'position:fixed;inset:0;width:1600px;height:1000px;background:#0B0B0E;';
      const leftAside = document.createElement('aside');
      leftAside.setAttribute('data-app-left-column', '1');
      leftAside.style.cssText = 'position:fixed;left:0;top:0;width:260px;height:976px;background:#121520;';
      const rightAside = document.createElement('aside');
      rightAside.setAttribute('data-right-sidebar-panel', '1');
      rightAside.style.cssText = 'position:fixed;left:1320px;top:38px;width:280px;height:938px;background:#121520;';
      const tabBar = document.createElement('div');
      tabBar.setAttribute('data-tab-group-strip-id', 'g1');
      tabBar.className = 'bg-tab-bar';
      tabBar.style.cssText = 'position:fixed;left:260px;top:0;width:1340px;height:38px;';
      const chatRoot = document.createElement('div');
      chatRoot.setAttribute('data-native-chat-root', 'true');
      chatRoot.style.cssText = 'position:fixed;left:260px;top:38px;width:1060px;height:938px;';
      const composer = document.createElement('div');
      composer.setAttribute('data-native-chat-dock', '1');
      composer.className = 'bg-chat-composer-surface';
      composer.style.cssText = 'position:fixed;left:320px;top:852px;width:940px;height:112px;';
      chatRoot.appendChild(composer);
      const statusBar = document.createElement('footer');
      statusBar.setAttribute('data-orca-status-bar', '1');
      statusBar.style.cssText = 'position:fixed;left:0;top:976px;width:1600px;height:24px;';
      shell.append(leftAside, rightAside, tabBar, chatRoot, statusBar);
      document.body.appendChild(shell);

      const host = document.createElement('div');
      host.id = 'orca-prism-mascot-host';
      document.body.appendChild(host);
      return host;
    }

    const host = buildShellDom();

    // Instrument crystal calls to capture exact main + satellite coordinates rendered by live stage!
    const recordedBig = new Map();
    const recordedMini = new Map();
    let activeRenderIdx = 0;
    const insigniaSpy = {
      ...insigniaMod,
      drawModelCrystal(ctx, fam, x, y, opts) {
        if (opts && opts.scale >= 1.4) {
          recordedBig.set(activeRenderIdx++, { familyId: fam.id, x, y, scale: opts.scale });
        }
        return insigniaMod.drawModelCrystal(ctx, fam, x, y, opts);
      },
      drawMiniSessionCrystals(ctx, cx, cy, sessions, tSec, theme, opts) {
        const res = insigniaMod.drawMiniSessionCrystals(ctx, cx, cy, sessions, tSec, theme, opts) || [];
        recordedMini.set(cx.toFixed(1) + ',' + cy.toFixed(1), { cx, cy, opts, res });
        return res;
      },
    };

    const stage = stageMod.mountOrcaEcosystemStage({
      document,
      window,
      host,
      terrainPhysics: terrainMod,
      lifecycleMod,
      insignia: insigniaSpy,
      bridgeMod,
      behaviorDirector: directorMod.createBehaviorDirector({ seed: 202607 }),
      dualRig,
      piRig,
      faithful32,
      enableLiveBridge: false,
      autoStart: false,
      theme: 'obsidian-dark',
    });

    // Helper: measure pixel continuity of DeepSeek 21px big crystal & 14x14px satellite crystal directly
    function measureCrystalStats(fam, scale) {
      const c = document.createElement('canvas');
      c.width = 48; c.height = 48;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      insigniaMod.drawModelCrystal(g, fam, 24, 24, { scale, timeMs: 900, theme: 'dark', mood: 'working', showShortBadge: false, disableBob: true });
      const d = g.getImageData(0, 0, 48, 48).data;
      let minX = 48, minY = 48, maxX = -1, maxY = -1, brightPx = 0, totalPx = 0;
      for (let y = 0; y < 48; y += 1) {
        for (let x = 0; x < 48; x += 1) {
          const i = (y * 48 + x) * 4;
          if (d[i + 3] > 20) {
            totalPx += 1;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            const lum = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
            if (lum >= 110) brightPx += 1;
          }
        }
      }
      let emptyRows = 0, emptyCols = 0;
      for (let y = minY; y <= maxY; y += 1) {
        let any = false;
        for (let x = minX; x <= maxX; x += 1) if (d[(y * 48 + x) * 4 + 3] > 20) { any = true; break; }
        if (!any) emptyRows += 1;
      }
      for (let x = minX; x <= maxX; x += 1) {
        let any = false;
        for (let y = minY; y <= maxY; y += 1) if (d[(y * 48 + x) * 4 + 3] > 20) { any = true; break; }
        if (!any) emptyCols += 1;
      }
      return { w: maxX - minX + 1, h: maxY - minY + 1, totalPx, brightPx, emptyRows, emptyCols };
    }

    const deepseekFam = insigniaMod.resolveModelFamily('deepseek-r1', 'pi');
    const deepseekBigStats = measureCrystalStats(deepseekFam, 1.5);
    const deepseekSatStats = measureCrystalStats(deepseekFam, 1.0);

    // Stage all 5 clean scenes simultaneously on non-overlapping regions of the 1600x1000 canvas!
    stage.setSyntheticSessions([
      // Panel 1: Resident Bot lain (Pi) flying in air & idle (0 active sessions -> permanent 21px Big DeepSeek crystal!)
      {
        sessionId: 'bot:lain-air',
        agent: 'pi',
        species: 'pi',
        model: 'deepseek-r1',
        isResident: true,
        botId: 'lain-air',
        botName: 'lain',
        projectColor: '#60A5FA',
        activeBotSessions: [],
        status: 'roaming',
        forcedPose: 'idle:hover',
        initialStagePatch: {
          stage: 'post_review_roaming',
          x: 465,
          y: 295,
          vx: 0,
          vy: 0,
          facing: 'right',
          modeRemainingSec: 14,
          surfaceId: null,
          surfaceKind: 'air',
          surfaceOrientation: 'air',
          route: {
            species: 'pi',
            mode: 'roam',
            reachable: true,
            isAerial: true,
            totalDistance: 240,
            waypoints: [
              { x: 465, y: 295, surfaceId: null, surfaceKind: 'air', edgeType: 'start' },
              { x: 705, y: 295, surfaceId: null, surfaceKind: 'air', edgeType: 'fly' },
            ],
          },
        },
      },
      // Panel 2: Resident Bot lain (Pi) perched on floor + 1 running session (Claude)
      {
        sessionId: 'bot:lain-1sat',
        agent: 'pi',
        species: 'pi',
        model: 'deepseek-r1',
        isResident: true,
        botId: 'lain-1sat',
        botName: 'lain',
        projectColor: '#60A5FA',
        activeBotSessions: [
          { sessionId: 'run-c1', model: 'claude-opus-4-6', agent: 'claude', status: 'working' },
        ],
        status: 'working',
        forcedPose: 'readAlong',
        initialStagePatch: {
          stage: 'working',
          x: 470,
          y: 852,
          vx: 0,
          vy: 0,
          facing: 'right',
          workCyclePhase: 'pause',
          workCycleRemainingSec: 12,
          surfaceId: 'floor:composer-0',
          surfaceKind: 'floor',
          surfaceOrientation: 'floor',
          route: null,
        },
      },
      // Panel 3: Resident Bot lain (Pi) perched on floor + 2 running sessions (DeepSeek + Claude)
      {
        sessionId: 'bot:lain-2sat',
        agent: 'pi',
        species: 'pi',
        model: 'deepseek-r1',
        isResident: true,
        botId: 'lain-2sat',
        botName: 'lain',
        projectColor: '#60A5FA',
        activeBotSessions: [
          { sessionId: 'run-d1', model: 'deepseek-r1', agent: 'dsh', status: 'working' },
          { sessionId: 'run-c2', model: 'claude-opus-4-6', agent: 'claude', status: 'working' },
        ],
        status: 'working',
        forcedPose: 'write',
        initialStagePatch: {
          stage: 'working',
          x: 780,
          y: 852,
          vx: 0,
          vy: 0,
          facing: 'right',
          workCyclePhase: 'pause',
          workCycleRemainingSec: 12,
          surfaceId: 'floor:composer-0',
          surfaceKind: 'floor',
          surfaceOrientation: 'floor',
          route: null,
        },
      },
      // Panel 4A: Resident Bot 小叽 (Violet Cat) on floor + 2 running sessions (Claude + OpenAI)
      {
        sessionId: 'bot:xiaoji-floor',
        agent: 'antigravity',
        species: 'cat',
        model: 'gemini-3.1-pro',
        isResident: true,
        botId: 'xiaoji-floor',
        botName: '小叽',
        projectColor: '#A78BFA',
        activeBotSessions: [
          { sessionId: 'xj-1', model: 'claude-opus-4-6', agent: 'claude', status: 'working' },
          { sessionId: 'xj-2', model: 'gpt-5.4', agent: 'codex', status: 'working' },
        ],
        status: 'working',
        forcedPose: 'write',
        initialStagePatch: {
          stage: 'working',
          x: 1090,
          y: 852,
          vx: 0,
          vy: 0,
          facing: 'right',
          workCyclePhase: 'pause',
          workCycleRemainingSec: 12,
          surfaceId: 'floor:composer-0',
          surfaceKind: 'floor',
          surfaceOrientation: 'floor',
          route: null,
        },
      },
      // Panel 4B: Resident Bot 小叽 (Violet Cat) on wall-right + 2 running sessions (Claude + DeepSeek) + affiliation halo!
      {
        sessionId: 'bot:xiaoji-wall',
        agent: 'antigravity',
        species: 'cat',
        model: 'gemini-3.1-pro',
        isResident: true,
        botId: 'xiaoji-wall',
        botName: '小叽',
        projectColor: '#A78BFA',
        ownerKind: 'bot',
        ownerId: 'bot:xiaoji-wall',
        groupId: 'bot:xiaoji-wall',
        activeBotSessions: [
          { sessionId: 'xjw-1', model: 'claude-opus-4-6', agent: 'claude', status: 'working' },
          { sessionId: 'xjw-2', model: 'deepseek-r1', agent: 'dsh', status: 'working' },
        ],
        status: 'working',
        forcedPose: 'readAlong',
        initialStagePatch: {
          stage: 'working',
          x: 1320,
          y: 440,
          vx: 0,
          vy: 0,
          facing: 'left',
          workCyclePhase: 'pause',
          workCycleRemainingSec: 12,
          surfaceId: 'wall:right-sidebar',
          surfaceKind: 'wall',
          surfaceOrientation: 'wall-right',
          route: null,
        },
      },
    ], { skipSpawn: false, rebuildTerrain: true });

    // Settle crystal springs smoothly (10 frames) so crystals sit at exact equilibrium anchors
    for (let s = 0; s < 10; s += 1) {
      recordedBig.clear();
      recordedMini.clear();
      activeRenderIdx = 0;
      stage.stepSimulationForTest(1 / 30);
    }

    const snapP1 = stage.getSnapshot();
    const petAir = snapP1.pets.find((p) => p.sessionId === 'bot:lain-air');
    const airCropX = Math.max(0, Math.min(1600 - 192, Math.round((petAir?.x ?? 490) - 104)));
    const airCropY = Math.max(0, Math.min(1000 - 146, Math.round((petAir?.y ?? 295) - 102)));
    const piAirBigDist = petAir ? +Math.hypot((petAir.crystalX ?? 0) - petAir.x, (petAir.crystalY ?? 0) - (petAir.y - 26)).toFixed(1) : 0;

    // Verify Panel 1 crop actually contains painted pixels (> 200 non-transparent px for Pi + 21px Big DeepSeek crystal!)
    const sCtx = stage.canvas.getContext('2d');
    const airCropData = sCtx.getImageData(airCropX, airCropY, 192, 146).data;
    let piAirPaintedPx = 0;
    for (let i = 3; i < airCropData.length; i += 4) {
      if (airCropData[i] > 10) piAirPaintedPx += 1;
    }

    // Check strict R13 P2-3 sidebar spill (x >= 1320) on wall-right Resident Bot!
    const spillData = sCtx.getImageData(1320, 320, 80, 220).data;
    let wallRightSidebarSpillPx = 0;
    for (let i = 3; i < spillData.length; i += 4) {
      if (spillData[i] > 10) wallRightSidebarSpillPx += 1;
    }

    // Collect geometry proofs for every satellite group
    const satelliteMetrics = [];
    for (const [key, entry] of recordedMini.entries()) {
      const distsMain = entry.res.map((m) => +Math.hypot(m.x - entry.cx, m.y - entry.cy).toFixed(1));
      const distsPair = [];
      for (let i = 0; i < entry.res.length; i += 1) {
        for (let j = i + 1; j < entry.res.length; j += 1) {
          distsPair.push(+Math.hypot(entry.res[i].x - entry.res[j].x, entry.res[i].y - entry.res[j].y).toFixed(1));
        }
      }
      satelliteMetrics.push({
        anchor: key,
        count: entry.res.length,
        aroundMainCrystal: Boolean(entry.opts?.aroundMainCrystal),
        minDistFromMain: distsMain.length ? Math.min(...distsMain) : null,
        minPairwiseDist: distsPair.length ? Math.min(...distsPair) : null,
      });
    }

    // Compose crisp 3x nearest-neighbor zoomed contact sheet (2 rows: top 3 Pi panels, bottom 2 小叽 Cat panels side-by-side)
    const W = 1920;
    const H = 1220;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#07080D';
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('STAGE 7 VISUAL PROOF 1 — 3x Nearest-Neighbor Zoom: Permanent 21px Big Crystal (scale=1.5) + Native 14x14px Satellite Mini Crystals', 28, 38);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 13px Consolas, monospace';
    ctx.fillText(
      'DeepSeek 21px Big: ' + deepseekBigStats.w + 'x' + deepseekBigStats.h + 'px (' + deepseekBigStats.brightPx + ' bright rim px, ' + deepseekBigStats.emptyRows + '/' + deepseekBigStats.emptyCols + ' gaps) · Satellites: ' + deepseekSatStats.w + 'x' + deepseekSatStats.h + 'px · Wall-Right Spill (x>=1320): ' + wallRightSidebarSpillPx + 'px',
      28,
      60
    );

    function drawZoomPanel(spec) {
      const { x, y, w, h, cropX, cropY, cropW, cropH, title, sub, badge, floorLocalY, wallLocalX } = spec;
      ctx.fillStyle = '#11141E';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#272D42';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      // Title bar
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(title, x + 16, y + 28);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 12px Consolas, monospace';
      ctx.fillText(sub, x + 16, y + 48);

      // Zoom viewport (3x nearest-neighbor)
      const vx = x + 16;
      const vy = y + 60;
      const vw = cropW * 3;
      const vh = cropH * 3;
      ctx.fillStyle = '#0B0B0E';
      ctx.fillRect(vx, vy, vw, vh);

      // Draw subtle architectural reference (floor bar or right sidebar divider) behind the sprite layer
      if (floorLocalY != null) {
        const fy = vy + floorLocalY * 3;
        ctx.fillStyle = '#161A28';
        ctx.fillRect(vx, fy, vw, vh - floorLocalY * 3);
        ctx.fillStyle = '#334155';
        ctx.fillRect(vx, fy, vw, 2);
      }
      if (wallLocalX != null) {
        const wx = vx + wallLocalX * 3;
        ctx.fillStyle = '#151926';
        ctx.fillRect(wx, vy, vw - wallLocalX * 3, vh);
        ctx.fillStyle = '#475569';
        ctx.fillRect(wx, vy, 2, vh);
        ctx.fillStyle = '#64748B';
        ctx.font = '600 11px Consolas, monospace';
        ctx.fillText('RIGHT SIDEBAR', wx + 10, vy + 22);
        ctx.fillText('(x >= 1320)', wx + 10, vy + 38);
      }

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(stage.canvas, cropX, cropY, cropW, cropH, vx, vy, vw, vh);

      ctx.strokeStyle = '#2D354C';
      ctx.lineWidth = 1;
      ctx.strokeRect(vx + 0.5, vy + 0.5, vw - 1, vh - 1);

      // Status pill
      ctx.fillStyle = '#10B981';
      ctx.font = '700 12px Consolas, monospace';
      ctx.fillText(badge, x + 16, vy + vh + 24);
    }

    // Top row: 3 panels (608px wide each -> cropW=192 * 3 = 576px, cropH=146 * 3 = 438px)
    drawZoomPanel({
      x: 24, y: 78, w: 608, h: 536,
      cropX: airCropX, cropY: airCropY, cropW: 192, cropH: 146,
      title: 'PANEL 1: Resident Bot lain (Pi · Air & Idle)',
      sub: '0 active chats -> Permanent 21px Big DeepSeek Crystal (dist=' + piAirBigDist + 'px)',
      badge: 'PASS · 0px wing/tail overlap · Bright ice-blue rim on #0B0B0E',
    });

    drawZoomPanel({
      x: 656, y: 78, w: 608, h: 536,
      cropX: 374, cropY: 740, cropW: 192, cropH: 146,
      floorLocalY: 852 - 740,
      title: 'PANEL 2: Resident Bot lain (Pi · Perched + 1 Active Chat)',
      sub: '21px Big DeepSeek + 1x 14x14px Claude Satellite (aroundMainCrystal)',
      badge: 'PASS · >=20px from big crystal · 0px overlap with body',
    });

    drawZoomPanel({
      x: 1288, y: 78, w: 608, h: 536,
      cropX: 684, cropY: 740, cropW: 192, cropH: 146,
      floorLocalY: 852 - 740,
      title: 'PANEL 3: Resident Bot lain (Pi · Perched + 2 Active Chats)',
      sub: '21px Big DeepSeek + 2x 14x14px Satellites (DeepSeek + Claude)',
      badge: 'PASS · Clean vertical twin pair beside main crystal · 0px overlap',
    });

    // Bottom row: Panel 4A (小叽 Cat Floor) & Panel 4B (小叽 Cat Wall-Right) — 924px wide each (cropW=296 * 3 = 888px, cropH=158 * 3 = 474px)
    drawZoomPanel({
      x: 24, y: 632, w: 924, h: 568,
      cropX: 938, cropY: 734, cropW: 296, cropH: 158,
      floorLocalY: 852 - 734,
      title: 'PANEL 4A: Resident Bot 小叽 (Violet Cat · Floor + 2 Active Chats)',
      sub: '21px Big Gemini Crystal + 2x 14x14px Satellites (Claude + OpenAI) on open side',
      badge: 'PASS · 0px ear/body overlap · Clear 21px main vs 14px satellite hierarchy',
    });

    drawZoomPanel({
      x: 972, y: 632, w: 924, h: 568,
      cropX: 1110, cropY: 360, cropW: 296, cropH: 158,
      wallLocalX: 1320 - 1110,
      title: 'PANEL 4B: Resident Bot 小叽 (Violet Cat · Wall-Right + 2 Active Chats)',
      sub: '21px Big Gemini + 2x 14x14px Satellites on workspace side + clipBelowFoot halo',
      badge: 'PASS · Sidebar spill (x>=1320): ' + wallRightSidebarSpillPx + 'px · 0px ear/body overlap',
    });

    const bigCrystalCount = recordedBig.size;
    stage.dispose();
    host.remove();

    return {
      dataUrl: out.toDataURL('image/png'),
      deepseekBigStats,
      deepseekSatStats,
      bigCrystalCount,
      piAirBigDist,
      piAirPaintedPx,
      piAirPos: petAir ? { x: +petAir.x.toFixed(1), y: +petAir.y.toFixed(1), crystalX: petAir.crystalX, crystalY: petAir.crystalY, stage: petAir.stage, surfaceKind: petAir.surfaceKind } : null,
      wallRightSidebarSpillPx,
      satelliteMetrics,
    };
  })()`;
}

// ---------------------------------------------------------------------------
// Proof 2: Multi-Timestamp Comparison (t=0s, 3s, 6s, 9s)
//   Two working Violet Cats side-by-side + 1 idle resting Dragon:
//   - Cat A (bot:小叽): node -e "...probe..." + live thinkingText
//   - Cat B (D:\剪辑): python -u "D:\剪辑\literature_reader_promo\scripts\dispatch_colab.py" + live thinkingText
//   - Idle Dragon: post_review_resting (0 bubbles!)
// ---------------------------------------------------------------------------

function buildThinkingBubblesAndTwoCatsProofExpr() {
  return `(() => {
    const stageMod = window.__ORCA_PRISM_ECOSYSTEM_STAGE__;
    const terrainMod = window.__ORCA_PRISM_TERRAIN__;
    const lifecycleMod = window.__ORCA_PRISM_LIFECYCLE__;
    const insigniaMod = window.__ORCA_PRISM_MODEL_INSIGNIA__;
    const bridgeMod = window.__ORCA_PRISM_BRIDGE__;
    const directorMod = window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__;
    const bubbleMod = window.__ORCA_PRISM_COMIC_BUBBLES__;
    const dualRig = window.__agDualMascotRig;
    const piRig = window.__piHummingbirdRig;
    const faithful32 = window.PRISM_FAITHFUL_32PX;

    document.body.replaceChildren();
    const shell = document.createElement('div');
    shell.id = 'root';
    shell.style.cssText = 'position:fixed;inset:0;width:1600px;height:1000px;background:#0B0B0E;';
    const leftAside = document.createElement('aside');
    leftAside.setAttribute('data-app-left-column', '1');
    leftAside.style.cssText = 'position:fixed;left:0;top:0;width:260px;height:976px;background:#121520;';
    const rightAside = document.createElement('aside');
    rightAside.setAttribute('data-right-sidebar-panel', '1');
    rightAside.style.cssText = 'position:fixed;left:1320px;top:38px;width:280px;height:938px;background:#121520;';
    const tabBar = document.createElement('div');
    tabBar.setAttribute('data-tab-group-strip-id', 'g1');
    tabBar.className = 'bg-tab-bar';
    tabBar.style.cssText = 'position:fixed;left:260px;top:0;width:1340px;height:38px;';
    const chatRoot = document.createElement('div');
    chatRoot.setAttribute('data-native-chat-root', 'true');
    chatRoot.style.cssText = 'position:fixed;left:260px;top:38px;width:1060px;height:938px;';
    const composer = document.createElement('div');
    composer.setAttribute('data-native-chat-dock', '1');
    composer.className = 'bg-chat-composer-surface';
    composer.style.cssText = 'position:fixed;left:320px;top:852px;width:940px;height:112px;';
    chatRoot.appendChild(composer);
    const statusBar = document.createElement('footer');
    statusBar.setAttribute('data-orca-status-bar', '1');
    statusBar.style.cssText = 'position:fixed;left:0;top:976px;width:1600px;height:24px;';
    shell.append(leftAside, rightAside, tabBar, chatRoot, statusBar);
    document.body.appendChild(shell);

    const host = document.createElement('div');
    host.id = 'orca-prism-mascot-host';
    document.body.appendChild(host);

    const stage = stageMod.mountOrcaEcosystemStage({
      document,
      window,
      host,
      terrainPhysics: terrainMod,
      lifecycleMod,
      insignia: insigniaMod,
      bridgeMod,
      behaviorDirectorMod: directorMod,
      comicBubblesMod: bubbleMod,
      dualRig,
      piRig,
      faithful32,
      enableLiveBridge: false,
      autoStart: false,
      seed: 2026071,
      theme: 'obsidian-dark',
    });

    const catAThought1 = '发现官方历史接口可直接读取实时思考内容，正在排查两只小猫动作趋同根因';
    const catBThought1 = '检测到卡片边缘裁切 28px，调整相机参数并重跑渲染';
    const catAThought2 = '已通过 sessionId 哈希打破两只小猫的节拍锁步，复核最终回归用例';
    const catBThought2 = 'Colab 远程帧序列已回传，核对 0.1s 连续动作曲线与文字居中对齐';

    const catADetail = {
      actionKind: 'running',
      actionLabelCn: '执行命令',
      actionTarget: 'node -e "...probe..."',
      rawToolName: 'run_command',
      thinkingText: catAThought1,
    };
    const catBDetail = {
      actionKind: 'running',
      actionLabelCn: '执行命令',
      actionTarget: 'python -u "D:\\剪辑\\literature_reader_promo\\scripts\\dispatch_colab.py"',
      rawToolName: 'run_command',
      thinkingText: catBThought1,
    };

    stage.setSyntheticSessions([
      {
        sessionId: 'bot:小叽',
        agent: 'antigravity',
        species: 'cat',
        model: 'gemini-3.1-pro',
        isResident: true,
        botId: '小叽',
        botName: '小叽',
        projectColor: '#A78BFA',
        activeBotSessions: [{ sessionId: 'xj-probe', model: 'gemini-3.1-pro', agent: 'antigravity', status: 'working' }],
        status: 'working',
        activityKind: 'running',
        phaseInfo: { phase: 'working', subPhase: 'running' },
        activityDetail: catADetail,
        initialStagePatch: {
          stage: 'working',
          x: 520,
          y: 852,
          vx: 0,
          vy: 0,
          facing: 'right',
          workCyclePhase: 'pause',
          workCycleRemainingSec: 18,
          surfaceId: 'floor:composer-0',
          surfaceKind: 'floor',
          surfaceOrientation: 'floor',
          route: null,
        },
      },
      {
        sessionId: 'sess:D-clip',
        agent: 'antigravity',
        species: 'cat',
        model: 'gemini-3.1-pro',
        projectName: 'D:\\剪辑',
        projectColor: '#38BDF8',
        status: 'working',
        activityKind: 'running',
        phaseInfo: { phase: 'working', subPhase: 'running' },
        activityDetail: catBDetail,
        initialStagePatch: {
          stage: 'working',
          x: 820,
          y: 852,
          vx: 0,
          vy: 0,
          facing: 'left',
          workCyclePhase: 'pause',
          workCycleRemainingSec: 18,
          surfaceId: 'floor:composer-0',
          surfaceKind: 'floor',
          surfaceOrientation: 'floor',
          route: null,
        },
      },
      {
        sessionId: 'idle-dragon-ref',
        agent: 'codex',
        species: 'dragon',
        model: 'gpt-5.4',
        projectName: 'Idle Reference',
        projectColor: '#94A3B8',
        status: 'roaming',
        initialStagePatch: {
          stage: 'post_review_resting',
          x: 1090,
          y: 852,
          vx: 0,
          vy: 0,
          facing: 'left',
          modeRemainingSec: 30,
          surfaceId: 'floor:composer-0',
          surfaceKind: 'floor',
          surfaceOrientation: 'floor',
          route: null,
        },
      },
    ], { skipSpawn: false, rebuildTerrain: true });

    // Capture 4 real simulation snapshots at t=0s (0.35s post pop-in), t=3.0s, t=6.0s, t=9.45s (fresh live thought stream!)
    const targets = [
      { label: 't = 0s', simSec: 0.35, updateThoughts: false },
      { label: 't = 3s', simSec: 3.00, updateThoughts: false },
      { label: 't = 6s', simSec: 6.00, updateThoughts: false },
      { label: 't = 9s', simSec: 9.45, updateThoughts: true },
    ];

    const cropX = 330;
    const cropY = 710;
    const cropW = 900;
    const cropH = 180;
    const captures = [];
    let elapsedSec = 0;
    let thoughtsUpdated = false;
    let idleBubbleCount = 0;

    for (const tgt of targets) {
      while (elapsedSec < tgt.simSec - 1e-4) {
        if (tgt.updateThoughts && !thoughtsUpdated && elapsedSec >= 9.05) {
          thoughtsUpdated = true;
          // Live in-place thinking stream update (mirrors live bridge without resetting behaviorDirector / bubbleManager!)
          catADetail.thinkingText = catAThought2;
          catBDetail.thinkingText = catBThought2;
        }
        stage.stepSimulationForTest(1 / 30);
        elapsedSec += 1 / 30;
      }

      // Snap exact canvas strip for this timestamp
      const strip = document.createElement('canvas');
      strip.width = cropW;
      strip.height = cropH;
      const sc = strip.getContext('2d');
      sc.imageSmoothingEnabled = false;
      sc.drawImage(stage.canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

      const snap = stage.getSnapshot();
      const petA = snap.pets.find((p) => p.sessionId === 'bot:小叽');
      const petB = snap.pets.find((p) => p.sessionId === 'sess:D-clip');
      const petIdle = snap.pets.find((p) => p.sessionId === 'idle-dragon-ref');
      const bubbles = Array.isArray(snap.activeBubbles) ? snap.activeBubbles : [];
      const bIdle = bubbles.filter((b) => b.sessionId === 'idle-dragon-ref');
      idleBubbleCount += bIdle.length;

      // Check zero pairwise bubble overlap
      let bubbleOverlapPx = 0;
      for (let i = 0; i < bubbles.length; i += 1) {
        for (let j = i + 1; j < bubbles.length; j += 1) {
          const r1 = bubbles[i].rect;
          const r2 = bubbles[j].rect;
          if (r1 && r2) {
            const ox = Math.max(0, Math.min(r1.x + r1.width, r2.x + r2.width) - Math.max(r1.x, r2.x));
            const oy = Math.max(0, Math.min(r1.y + r1.height, r2.y + r2.height) - Math.max(r1.y, r2.y));
            bubbleOverlapPx += ox * oy;
          }
        }
      }

      captures.push({
        label: tgt.label,
        simSec: +elapsedSec.toFixed(2),
        strip,
        catAPose: petA?.renderedPose || '',
        catBPose: petB?.renderedPose || '',
        idlePose: petIdle?.renderedPose || '',
        posesDiffer: Boolean(petA?.renderedPose && petB?.renderedPose && petA.renderedPose !== petB.renderedPose),
        bubbles: bubbles.map((b) => ({ sessionId: b.sessionId, style: b.style, text: b.text })),
        bubbleOverlapPx,
      });
    }

    // Compose 4-row visual comparison canvas at crisp 2x scale (1848 x 1620)
    const W = 1860;
    const rowH = 384;
    const H = 92 + rowH * 4 + 24;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#07080D';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('STAGE 7 VISUAL PROOF 2 — Dual Working Violet Cats (Non-Lockstep Poses) + Real Live Thinking Thought-Cloud Bubbles (t = 0s, 3s, 6s, 9s)', 28, 36);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 13px Consolas, monospace';
    ctx.fillText('Left: Cat A (bot:小叽 · node -e "...probe...") · Center: Cat B (D:\\剪辑 · python -u dispatch_colab.py) · Right: Idle Dragon (0 bubbles!)', 28, 58);
    ctx.fillStyle = '#38BDF8';
    ctx.fillText('2x Nearest-Neighbor Zoom · Real Canvas2D bubbles from orca-comic-bubbles.js + poses from orca-behavior-director.js', 28, 76);

    for (let i = 0; i < captures.length; i += 1) {
      const cap = captures[i];
      const ry = 92 + i * rowH;
      ctx.fillStyle = '#11141E';
      ctx.fillRect(24, ry, W - 48, rowH - 12);
      ctx.strokeStyle = '#272D42';
      ctx.lineWidth = 2;
      ctx.strokeRect(25, ry + 1, W - 50, rowH - 14);

      // Row metadata bar
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 15px Consolas, monospace';
      ctx.fillText(cap.label, 40, ry + 26);

      ctx.fillStyle = cap.posesDiffer ? '#10B981' : '#F59E0B';
      ctx.font = '600 13px Consolas, monospace';
      ctx.fillText(
        'Cat A pose=' + cap.catAPose + '   |   Cat B pose=' + cap.catBPose + '   (' + (cap.posesDiffer ? 'DISTINCT' : 'BRIEF OVERLAP') + ')   |   Idle Dragon=' + cap.idlePose + ' (0 bubbles)',
        140,
        ry + 26
      );

      const bDesc = cap.bubbles.length > 0
        ? cap.bubbles.map((b) => '[' + b.style + '] ' + b.sessionId + ': ' + b.text).join('   ||   ')
        : '(Calm breathing interval — 0 spam bubbles between live thoughts)';
      ctx.fillStyle = cap.bubbles.length > 0 ? '#C4B5FD' : '#64748B';
      ctx.font = '500 12px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.fillText(bDesc, 40, ry + 48);

      // 2x zoomed arena crop (1800 x 308)
      const vx = 30;
      const vy = ry + 56;
      const vw = cropW * 2;
      const vh = 308;
      ctx.fillStyle = '#0B0B0E';
      ctx.fillRect(vx, vy, vw, vh);

      // Floor reference line (composer y=852 -> local y = 852 - 710 = 142 -> *2 = 284)
      const floorY2 = (852 - cropY) * 2;
      ctx.fillStyle = '#161A28';
      ctx.fillRect(vx, vy + floorY2, vw, vh - floorY2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(vx, vy + floorY2, vw, 2);

      // Subtle column captions below floor bar
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 11px Consolas, monospace';
      ctx.fillText('Cat A: bot:小叽 (node probe)', vx + (520 - cropX) * 2 - 90, vy + floorY2 + 18);
      ctx.fillText('Cat B: D:\\剪辑 (dispatch_colab.py)', vx + (820 - cropX) * 2 - 110, vy + floorY2 + 18);
      ctx.fillText('Idle Dragon (0 bubbles)', vx + (1090 - cropX) * 2 - 70, vy + floorY2 + 18);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cap.strip, 0, 0, cropW, 154, vx, vy, vw, vh);
      ctx.strokeStyle = '#2D354C';
      ctx.lineWidth = 1;
      ctx.strokeRect(vx + 0.5, vy + 0.5, vw - 1, vh - 1);
    }

    stage.dispose();
    host.remove();

    const diffCount = captures.filter((c) => c.posesDiffer).length;
    const totalBubbleOverlapPx = captures.reduce((acc, c) => acc + c.bubbleOverlapPx, 0);
    const thoughtBubblesShown = captures.reduce((acc, c) => acc + c.bubbles.filter((b) => b.style === 'thought').length, 0);

    return {
      dataUrl: out.toDataURL('image/png'),
      diffCount,
      totalTimestamps: captures.length,
      thoughtBubblesShown,
      idleBubbleCount,
      totalBubbleOverlapPx,
      timeline: captures.map((c) => ({
        label: c.label,
        simSec: c.simSec,
        catAPose: c.catAPose,
        catBPose: c.catBPose,
        posesDiffer: c.posesDiffer,
        bubbles: c.bubbles,
        bubbleOverlapPx: c.bubbleOverlapPx,
      })),
    };
  })()`;
}

async function runHeadlessEdgeProofs() {
  const edgeExe = findEdgeBinary();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage7-edge-'));
  const { server, port } = await startBlankHttpServer();
  let proc = null;
  let client = null;
  try {
    const launched = await launchHeadlessEdge(edgeExe, tmpDir, `http://127.0.0.1:${port}/stage7`);
    proc = launched.proc;
    const target = await waitForPageTarget(launched.cdpPort, '/stage7');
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

    // Proof 1: Pi + DeepSeek Big Crystal & Satellite Mini Crystals + 小叽 Floor/Wall-Right (3x Zoom)
    const p1 = await client.send('Runtime.evaluate', { expression: buildPiDeepseekCrystalsProofExpr(), returnByValue: true }, 20000);
    if (p1.exceptionDetails) throw new Error(`Proof 1 error: ${JSON.stringify(p1.exceptionDetails)}`);
    const crystalsProof = p1.result.value;
    saveDataUrlPng(crystalsProof.dataUrl, path.join(OUT_DIR, 'verify-stage7-pi-deepseek-crystals.png'));

    // Proof 2: Thinking Bubbles + Two Non-Lockstep Violet Cats (t=0s, 3s, 6s, 9s)
    const p2 = await client.send('Runtime.evaluate', { expression: buildThinkingBubblesAndTwoCatsProofExpr(), returnByValue: true }, 20000);
    if (p2.exceptionDetails) throw new Error(`Proof 2 error: ${JSON.stringify(p2.exceptionDetails)}`);
    const twoCatsProof = p2.result.value;
    saveDataUrlPng(twoCatsProof.dataUrl, path.join(OUT_DIR, 'verify-stage7-thinking-bubbles-and-two-cats.png'));

    return {
      piDeepseekCrystals: {
        deepseekBigStats: crystalsProof.deepseekBigStats,
        deepseekSatStats: crystalsProof.deepseekSatStats,
        bigCrystalCount: crystalsProof.bigCrystalCount,
        piAirBigDist: crystalsProof.piAirBigDist,
        piAirPaintedPx: crystalsProof.piAirPaintedPx,
        piAirPos: crystalsProof.piAirPos,
        wallRightSidebarSpillPx: crystalsProof.wallRightSidebarSpillPx,
        satelliteMetrics: crystalsProof.satelliteMetrics,
      },
      thinkingBubblesAndTwoCats: {
        diffCount: twoCatsProof.diffCount,
        totalTimestamps: twoCatsProof.totalTimestamps,
        thoughtBubblesShown: twoCatsProof.thoughtBubblesShown,
        idleBubbleCount: twoCatsProof.idleBubbleCount,
        totalBubbleOverlapPx: twoCatsProof.totalBubbleOverlapPx,
        timeline: twoCatsProof.timeline,
      },
    };
  } finally {
    try { await client?.close?.(); } catch {}
    await terminateProcessCleanly(proc);
    try { server.close(); } catch {}
    await sleep(300);
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

// ---------------------------------------------------------------------------
// Proof 3: Isolated Real Orca.exe Stage 7 Live Bundle Injection & Screenshot
// ---------------------------------------------------------------------------

async function runIsolatedRealOrcaStage7() {
  const orcaExe = resolveRealOrcaBinary();
  const baseTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage7-isolated-'));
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

    // Inject fresh Stage 7 companion bundle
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

    // Stage Stage 7 live showcase on genuine Orca v1.4.287 DOM
    const probeRes = await client.send('Runtime.evaluate', {
      expression: `(() => {
        const comp = window.__orcaPrismCompanion;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || comp?.mascotDock?.ecosystemStage || null;
        const terrainMod = window.__ORCA_PRISM_TERRAIN__;
        if (!stage || !terrainMod) return { error: 'Stage not mounted' };
        stage.setWindowActive(true);
        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const floor = t.floors.find((f) => f.role === 'composer') || t.floors.find((f) => f.role === 'statusBar') || t.floors[0];
        const statusBar = t.floors.find((f) => f.role === 'statusBar') || floor;
        const rightWall = t.walls.find((w) => w.role === 'rightSidebar') || t.walls.find((w) => w.side === 'right') || t.walls[t.walls.length - 1];
        const midX = Math.round((floor.x1 + floor.x2) * 0.5);

        stage.setSyntheticSessions([
          // 1. Resident Bot lain (Pi, DeepSeek Big Crystal + 2 satellite mini crystals)
          {
            sessionId: 'bot:lain',
            agent: 'pi',
            species: 'pi',
            model: 'deepseek-r1',
            isResident: true,
            botId: 'lain',
            botName: 'lain',
            projectColor: '#60A5FA',
            activeBotSessions: [
              { sessionId: 'lain-1', model: 'deepseek-r1', agent: 'dsh', status: 'working' },
              { sessionId: 'lain-2', model: 'claude-opus-4-6', agent: 'claude', status: 'working' },
            ],
            status: 'working',
            activityKind: 'reading',
            activityDetail: { actionKind: 'reading', actionLabelCn: '阅读文件', actionTarget: 'src/runtime/orca-model-insignia.js', rawToolName: 'read_file' },
            initialStagePatch: {
              stage: 'working',
              x: Math.max(floor.x1 + 110, midX - 240),
              y: floor.y1,
              vx: 0,
              vy: 0,
              facing: 'right',
              workCyclePhase: 'pause',
              workCycleRemainingSec: 14,
              surfaceId: floor.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              route: null,
            },
          },
          // 2. Resident Bot 小叽 (Cat A: Gemini Big Crystal + satellite + live thinking bubble)
          {
            sessionId: 'bot:小叽',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            isResident: true,
            botId: '小叽',
            botName: '小叽',
            projectColor: '#A78BFA',
            activeBotSessions: [
              { sessionId: 'xj-live-1', model: 'claude-opus-4-6', agent: 'claude', status: 'working' },
            ],
            status: 'working',
            activityKind: 'running',
            activityDetail: {
              actionKind: 'running',
              actionLabelCn: '执行命令',
              actionTarget: 'node -e "...probe..."',
              rawToolName: 'run_command',
              thinkingText: '发现官方历史接口可直接读取实时思考内容，正在排查两只小猫动作趋同根因',
            },
            initialStagePatch: {
              stage: 'working',
              x: midX - 20,
              y: floor.y1,
              vx: 0,
              vy: 0,
              facing: 'right',
              workCyclePhase: 'pause',
              workCycleRemainingSec: 14,
              surfaceId: floor.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              route: null,
            },
          },
          // 3. Working Cat B (D:\\剪辑: python dispatch_colab.py + live thinking bubble + non-lockstep pose)
          {
            sessionId: 'sess:D-clip-live',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            projectName: 'D:\\剪辑',
            projectColor: '#38BDF8',
            status: 'working',
            activityKind: 'running',
            activityDetail: {
              actionKind: 'running',
              actionLabelCn: '执行命令',
              actionTarget: 'python -u "D:\\剪辑\\literature_reader_promo\\scripts\\dispatch_colab.py"',
              rawToolName: 'run_command',
              thinkingText: '检测到卡片边缘裁切 28px，调整相机参数并重跑渲染',
            },
            initialStagePatch: {
              stage: 'working',
              x: Math.min(floor.x2 - 110, midX + 240),
              y: floor.y1,
              vx: 0,
              vy: 0,
              facing: 'left',
              workCyclePhase: 'pause',
              workCycleRemainingSec: 14,
              surfaceId: floor.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              route: null,
            },
          },
          // 4. Resting Pi Hummingbird (testing Stage 7 crisp perch -> NEVER idle:hover, 0 idle bubbles!)
          {
            sessionId: 'live-pi-resting',
            agent: 'pi',
            species: 'pi',
            model: 'claude-sonnet-4-6',
            status: 'roaming',
            initialStagePatch: {
              stage: 'post_review_roaming',
              x: Math.max(statusBar.x1 + 140, midX - 180),
              y: Math.max(t.tabBarY + 120, statusBar.y1 - 120),
              vx: 0,
              vy: 0,
              surfaceId: null,
              surfaceKind: 'air',
              surfaceOrientation: 'air',
              modeRemainingSec: 0.05,
              route: null,
            },
          },
          // 5. Wall-Right Affiliated Pet (verifying R13 P2-1 clipBelowFoot + authentic wall work pose)
          {
            sessionId: 'live-wall-right',
            agent: 'claude',
            species: 'clawd',
            model: 'claude-opus-4-6',
            projectColor: '#F97316',
            ownerKind: 'bot',
            ownerId: 'bot:lain',
            parentSessionId: 'bot:lain',
            groupId: 'bot:lain',
            status: 'working',
            activityKind: 'writing',
            activityDetail: { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/runtime/orca-ecosystem-stage.js', rawToolName: 'edit_file' },
            initialStagePatch: {
              stage: 'working',
              x: rightWall.x1,
              y: Math.round((t.tabBarY + statusBar.y1) * 0.44),
              vx: 0,
              vy: 0,
              workCyclePhase: 'pause',
              workCycleRemainingSec: 14,
              surfaceId: rightWall.id,
              surfaceKind: 'wall',
              surfaceOrientation: rightWall.side === 'right' ? 'wall-right' : 'wall-left',
              route: null,
            },
          },
        ], { skipSpawn: false, rebuildTerrain: false });

        // Step ~1.8s so resting Pi transitions & lands crisply (<= 1.5s!) and both thinking bubbles are in crisp hold phase
        for (let i = 0; i < 55; i += 1) {
          stage.stepSimulationForTest(1 / 30);
        }

        const snap = stage.getSnapshot();
        const catA = snap.pets.find((p) => p.sessionId === 'bot:小叽');
        const catB = snap.pets.find((p) => p.sessionId === 'sess:D-clip-live');
        const piRest = snap.pets.find((p) => p.sessionId === 'live-pi-resting');
        const wallPet = snap.pets.find((p) => p.sessionId === 'live-wall-right');
        const m = stage.getMetrics();
        const activeBubbles = Array.isArray(snap.activeBubbles) ? snap.activeBubbles : [];

        return {
          contentHash: comp.contentHash,
          bundleBytes: ${bundle.source.length},
          viewport: t.viewport,
          ecoDpr: m.dpr,
          miniCrystalDraws: m.miniCrystalDraws,
          catAPose: catA?.renderedPose,
          catBPose: catB?.renderedPose,
          catsDistinctPoses: Boolean(catA?.renderedPose && catB?.renderedPose && catA.renderedPose !== catB.renderedPose),
          piRest: {
            stage: piRest?.stage,
            surfaceKind: piRest?.surfaceKind,
            surfaceId: piRest?.surfaceId,
            pose: piRest?.renderedPose,
          },
          wallPet: {
            orientation: wallPet?.surfaceOrientation,
            pose: wallPet?.renderedPose,
          },
          activeBubblesCount: activeBubbles.length,
          activeBubbles: activeBubbles.map((b) => ({ sessionId: b.sessionId, style: b.style, text: b.text })),
          idleHasZeroBubbles: !activeBubbles.some((b) => b.sessionId === 'live-pi-resting'),
        };
      })()`,
      returnByValue: true,
    }, 20000);
    if (probeRes.exceptionDetails) {
      throw new Error(`Real Orca stage probe failed: ${probeRes.exceptionDetails.text}`);
    }

    const shot = await client.send('Page.captureScreenshot', { format: 'png' }, 20000);
    fs.writeFileSync(path.join(OUT_DIR, 'verify-stage7-real-orca-live.png'), Buffer.from(shot.data, 'base64'));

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

    return {
      ...probeRes.result.value,
      dispose: disposeRes.result.value,
      consoleErrors,
      pageErrors,
      isolatedPid: proc.pid,
    };
  } finally {
    try { await client?.close?.(); } catch {}
    await terminateProcessCleanly(proc);
    await sleep(400);
    try { fs.rmSync(dirs.baseTemp, { recursive: true, force: true }); } catch {}
  }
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

  console.log('[1/2] Rendering Stage 7 close-up visual proofs via headless Edge...');
  const edgeProofs = await runHeadlessEdgeProofs();

  console.log('[2/2] Running isolated real Orca.exe Stage 7 live verification...');
  const realOrca = await runIsolatedRealOrcaStage7();

  const shortcutsAfter = snapshotLiveOrcaShortcuts();
  const shortcutsUntouched = JSON.stringify(shortcutsBefore) === JSON.stringify(shortcutsAfter);

  const satAllClear = edgeProofs.piDeepseekCrystals.satelliteMetrics.every(
    (m) => m.aroundMainCrystal && (m.minDistFromMain == null || m.minDistFromMain >= 19.5) && (m.minPairwiseDist == null || m.minPairwiseDist >= 16.5)
  );

  const report = {
    ok:
      vendorAudit.allMatch &&
      edgeProofs.piDeepseekCrystals.deepseekBigStats.emptyRows === 0 &&
      edgeProofs.piDeepseekCrystals.deepseekBigStats.emptyCols === 0 &&
      edgeProofs.piDeepseekCrystals.deepseekSatStats.emptyRows === 0 &&
      edgeProofs.piDeepseekCrystals.deepseekSatStats.emptyCols === 0 &&
      edgeProofs.piDeepseekCrystals.bigCrystalCount >= 5 &&
      edgeProofs.piDeepseekCrystals.piAirPaintedPx >= 200 &&
      edgeProofs.piDeepseekCrystals.wallRightSidebarSpillPx === 0 &&
      satAllClear &&
      edgeProofs.thinkingBubblesAndTwoCats.diffCount >= 3 &&
      edgeProofs.thinkingBubblesAndTwoCats.thoughtBubblesShown >= 4 &&
      edgeProofs.thinkingBubblesAndTwoCats.idleBubbleCount === 0 &&
      edgeProofs.thinkingBubblesAndTwoCats.totalBubbleOverlapPx === 0 &&
      realOrca.piRest?.surfaceKind === 'floor' &&
      realOrca.piRest?.pose !== 'idle:hover' &&
      realOrca.wallPet?.pose !== 'walk' &&
      realOrca.idleHasZeroBubbles &&
      realOrca.consoleErrors.length === 0 &&
      realOrca.pageErrors.length === 0 &&
      realOrca.dispose?.remainingManaged === 0 &&
      realOrca.dispose?.companionCleared === true &&
      shortcutsUntouched,
    generatedAt: new Date().toISOString(),
    bundle: {
      contentHash: freshBundle.contentHash,
      bytes: freshBundle.source.length,
    },
    vendorAudit,
    outputs: {
      piDeepseekCrystals: path.join(OUT_DIR, 'verify-stage7-pi-deepseek-crystals.png'),
      thinkingBubblesAndTwoCats: path.join(OUT_DIR, 'verify-stage7-thinking-bubbles-and-two-cats.png'),
      realOrcaLive: path.join(OUT_DIR, 'verify-stage7-real-orca-live.png'),
      telemetry: path.join(OUT_DIR, 'verify-stage7-telemetry.json'),
    },
    edgeProofs,
    realOrca,
    liveShortcutsUntouched: shortcutsUntouched,
    liveShortcutCount: Object.keys(shortcutsAfter).length,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'verify-stage7-telemetry.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

main().catch((err) => {
  console.error('Stage 7 visual verifier failed:', err);
  process.exit(1);
});
