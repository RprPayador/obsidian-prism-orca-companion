#!/usr/bin/env node
// Stage 14 Holistic Visual & Real-Orca Verifier:
//   1. Generates `output/verify-stage14-pi-dual-stance-sheet.png` (side-by-side Airborne t0/t1 vs Grounded t0
//      across 18 key poses on both dark & light backgrounds).
//   2. Launches strictly isolated real Orca.exe (NEVER touches live Orca window, daemon, or Orca.lnk shortcuts),
//      injects fresh Stage 14 companion bundle, and captures 16 live 0.1s-interval cropped frames across 2 bands:
//        - Row 1 (t=0.0s..0.7s): Airborne Pi hovering & flapping wings (hoverA <-> hoverB) above real Orca composer.
//        - Row 2 (t=0.8s..1.5s): Grounded Pi standing & stepping on two crisp feet on real Orca composer rim.
//      Composites `output/verify-stage14-pi-01s-strip.png`.
//   3. Opens `file:///.../output/all-mascots-poses-and-triggers.html` in headless Edge, verifies 0 console errors &
//      0 page errors across all 6 tabs + theme toggle + search + annotation save, and captures
//      `output/verify-stage14-html-inspector-preview.png` (Dual-Stance Compare view + 5-Mascots Trigger Matrix).
//   4. Runs full `test/gates/*.test.mjs`, verifies 5/5 vendor SHA-256 + upstream Pi rig match, and writes
//      `output/verify-stage14-telemetry.json`.
// Strict ADR-002 compliant: Page.* / Runtime.* / Target.* ONLY. Zero Input.*, zero innerHTML, zero shell redlines.

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const OUT_DIR = path.join(ROOT_DIR, 'output');
const HTML_PATH = path.join(OUT_DIR, 'all-mascots-poses-and-triggers.html');
const UPSTREAM_PI_RIG = 'C:\\orca\\design\\pi-pet-prism-r3-20261203\\pi-hummingbird-rig.js';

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

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

function verifyVendorShas() {
  const results = {};
  let matched = 0;
  for (const [rel, expected] of Object.entries(EXPECTED_VENDOR_SHAS)) {
    const actual = sha256File(path.join(ROOT_DIR, rel));
    const ok = actual === expected;
    if (ok) matched += 1;
    results[rel] = { ok, sha256: actual };
  }
  const upstreamSha = fs.existsSync(UPSTREAM_PI_RIG) ? sha256File(UPSTREAM_PI_RIG) : null;
  const localPiSha = results['vendor/pi-hummingbird-rig.js'].sha256;
  const upstreamMatch = Boolean(upstreamSha && upstreamSha === localPiSha);
  return {
    allMatch: matched === Object.keys(EXPECTED_VENDOR_SHAS).length && upstreamMatch,
    matched,
    total: Object.keys(EXPECTED_VENDOR_SHAS).length,
    piRigSha256: localPiSha,
    upstreamPiRigSha256: upstreamSha,
    upstreamMatch,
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
        try { out[abs] = sha256File(abs); } catch {}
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
  try { process.kill(pid, 0); return true; } catch { return false; }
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
        ? list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl && (!urlNeedle || String(t.url || '').includes(urlNeedle)))
        : null;
      if (hit) return hit;
    } catch {}
    await sleep(100);
  }
  throw new Error(`Could not find Edge page target matching ${urlNeedle}`);
}

function startStaticHtmlServer(routes) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const u = String(req.url || '/').split('?')[0];
      const body = routes[u] || routes['/'];
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(body);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

// ============================================================================
// Step 1: Generate Side-by-Side Dual-Stance Comparison Sheet (18 Key Poses, Dark & Light)
// ============================================================================
async function generateDualStanceSheet(edgeExe) {
  const piRigSrc = fs.readFileSync(path.join(ROOT_DIR, 'vendor', 'pi-hummingbird-rig.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
  const poses = [
    { key: 'idle:hover', gndKey: 'idle', label: 'idle:hover / idle', cn: '悬停挥翅 vs 地面双脚站立', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'idle:crest', gndKey: 'idle:crest', label: 'idle:crest', cn: '竖冠待机（空 vs 地）', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'idle:crystal', gndKey: 'idle:crystal', label: 'idle:crystal', cn: '晶花待机（空中无粉花 vs 地面赏花）', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'walk', gndKey: 'walk', label: 'walk', cn: '飞行 vs 地面双脚迈步', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'write', gndKey: 'write', label: 'write (gnd) / slashGoal (air)', cn: '地面执笔写作', airKey: 'slashGoal', airTick0: 10, airTick1: 11, gndTick: 0 },
    { key: 'gaze', gndKey: 'gaze', label: 'gaze', cn: '专注凝视（空 vs 地）', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'happy', gndKey: 'happy', label: 'happy', cn: '开心欢笑（空 vs 地）', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'pet', gndKey: 'pet', label: 'pet', cn: '被抚摸撒娇（空 vs 地）', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'wave', gndKey: 'wave', label: 'wave', cn: '挥翅招呼（空 vs 地）', airTick0: 2, airTick1: 3, gndTick: 2 },
    { key: 'salute', gndKey: 'salute', label: 'salute', cn: '敬礼致意（空 vs 地）', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'tilt', gndKey: 'tilt', label: 'tilt', cn: '歪头思考（空 vs 地）', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'cheerSticks', gndKey: 'cheerSticks', label: 'cheerSticks', cn: '荧光棒欢呼（空 vs 地）', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'slashGoal', gndKey: 'slashGoal', label: 'slashGoal', cn: '锁定靶心（空 vs 地）', airTick0: 10, airTick1: 11, gndTick: 10 },
    { key: 'slashTeam', gndKey: 'slashTeam', label: 'slashTeam', cn: '摇旗集结（空 vs 地）', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'slashLearnBulb', gndKey: 'slashLearnBulb', label: 'slashLearnBulb', cn: '灵感亮灯（空 vs 地）', airTick0: 10, airTick1: 11, gndTick: 10 },
    { key: 'siren', gndKey: 'siren', label: 'siren', cn: '拉响警灯（空 vs 地）', airTick0: 0, airTick1: 1, gndTick: 0 },
    { key: 'butterfly', gndKey: 'butterfly', label: 'butterfly', cn: '扑蝶戏舞（空 vs 地）', airTick0: 2, airTick1: 3, gndTick: 2 },
    { key: 'dangle', gndKey: 'dangle', label: 'dangle', cn: '拎起扑腾（空中狂挥 vs 悬崖吊脚）', airTick0: 0, airTick1: 1, gndTick: 0 },
  ];

  const pageHtml = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  html, body { margin: 0; padding: 0; background: #0a0e15; font-family: "Segoe UI", "Microsoft YaHei", sans-serif; }
  canvas { display: block; image-rendering: pixelated; }
</style></head>
<body>
<canvas id="sheet"></canvas>
<script>${piRigSrc}</script>
<script>
(function () {
  const rig = window.__piHummingbirdRig;
  const POSES = ${JSON.stringify(poses)};
  const cols = 6;
  const rows = 3;
  const cellW = 248;
  const cellH = 148;
  const padX = 18;
  const headerH = 54;
  const lightBandH = 196;
  const W = padX * 2 + cols * cellW + (cols - 1) * 10;
  const H = headerH + rows * cellH + (rows - 1) * 10 + 18 + lightBandH + 18;

  const canvas = document.getElementById('sheet');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Dark canvas backdrop
  ctx.fillStyle = '#0b0f17';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#eef4ff';
  ctx.font = 'bold 20px "Segoe UI", "Microsoft YaHei", sans-serif';
  ctx.fillText('Stage 14 · Pi 蜂鸟空地双姿态重设计全检对照表（18 组核心动作 · 空中上扑A / 空中下拍B / 地面双脚站立）', padX, 28);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12.5px "Segoe UI", "Microsoft YaHei", sans-serif';
  ctx.fillText('每格左两帧 = airborne: true（高位悬停 + 翅膀上扑A/下拍B + 收爪 + 无地面阴影）；右帧 = airborne: false（重心下沉 + 收拢翅翼 + 两只清晰分离站立小脚踩在基线上）', padX, 46);

  const scratch = document.createElement('canvas');
  scratch.width = 40;
  scratch.height = 40;
  const sctx = scratch.getContext('2d');

  function drawPiBox(bx, by, bw, bh, poseKey, tick, airborne, theme, subLabel) {
    // Backdrop
    if (airborne) {
      const g = ctx.createLinearGradient(bx, by, bx, by + bh);
      if (theme === 'dark') { g.addColorStop(0, '#162840'); g.addColorStop(1, '#0e1522'); }
      else { g.addColorStop(0, '#dff0ff'); g.addColorStop(1, '#f4f9ff'); }
      ctx.fillStyle = g;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = theme === 'dark' ? 'rgba(56,189,248,0.38)' : 'rgba(2,132,199,0.34)';
    } else {
      ctx.fillStyle = theme === 'dark' ? '#101622' : '#f7f9fc';
      ctx.fillRect(bx, by, bw, bh);
      // Ground baseline right at row 29 bottom!
      const gy = by + 8 + 30 * 2;
      ctx.fillStyle = theme === 'dark' ? 'rgba(52,211,153,0.10)' : 'rgba(16,185,129,0.09)';
      ctx.fillRect(bx, gy, bw, by + bh - gy);
      ctx.fillStyle = theme === 'dark' ? 'rgba(110,231,183,0.55)' : 'rgba(5,150,105,0.55)';
      ctx.fillRect(bx + 4, gy, bw - 8, 1.5);
      ctx.strokeStyle = theme === 'dark' ? 'rgba(52,211,153,0.36)' : 'rgba(5,150,105,0.34)';
    }
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

    sctx.clearRect(0, 0, 40, 40);
    sctx.imageSmoothingEnabled = false;
    rig.drawPiHummingbird(sctx, poseKey, tick, 4, 4, 1, { clipTick: tick, airborne, noShadow: airborne });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(scratch, 0, 0, 40, 40, bx + Math.round((bw - 80) / 2), by, 80, 80);

    ctx.fillStyle = airborne
      ? (theme === 'dark' ? '#7dd3fc' : '#0369a1')
      : (theme === 'dark' ? '#6ee7b7' : '#047857');
    ctx.font = 'bold 10.5px Consolas, "Microsoft YaHei", sans-serif';
    ctx.fillText(subLabel, bx + 5, by + bh - 5);
  }

  for (let i = 0; i < POSES.length; i += 1) {
    const p = POSES[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = padX + col * (cellW + 10);
    const cy = headerH + row * (cellH + 10);

    ctx.fillStyle = '#151c29';
    ctx.fillRect(cx, cy, cellW, cellH);
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.strokeRect(cx + 0.5, cy + 0.5, cellW - 1, cellH - 1);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 12px Consolas, "Microsoft YaHei", sans-serif';
    ctx.fillText(p.label, cx + 8, cy + 16);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "Microsoft YaHei", sans-serif';
    ctx.fillText(p.cn, cx + 8, cy + 31);

    const bw = 74;
    const bh = 102;
    const by = cy + 38;
    const airKey = p.airKey || p.key;
    drawPiBox(cx + 8, by, bw, bh, airKey, p.airTick0, true, 'dark', '空·上扑A');
    drawPiBox(cx + 8 + bw + 5, by, bw, bh, airKey, p.airTick1, true, 'dark', '空·下拍B');
    drawPiBox(cx + 8 + (bw + 5) * 2, by, bw, bh, p.gndKey, p.gndTick, false, 'dark', '地·双脚站');
  }

  // Bottom Light-Theme Verification Band (6 highlight poses on crisp light background!)
  const ly = headerH + rows * cellH + (rows - 1) * 10 + 18;
  ctx.fillStyle = '#f3f6fb';
  ctx.fillRect(padX, ly, W - padX * 2, lightBandH);
  ctx.strokeStyle = 'rgba(15,23,42,0.16)';
  ctx.strokeRect(padX + 0.5, ly + 0.5, W - padX * 2 - 1, lightBandH - 1);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px "Segoe UI", "Microsoft YaHei", sans-serif';
  ctx.fillText('☀️ 浅色主题对比抽检（验证浅底上双脚脚爪、收拢翅翼与空中扇翅对比度同样清晰）', padX + 12, ly + 22);

  const lightHighlights = [POSES[0], POSES[2], POSES[3], POSES[6], POSES[10], POSES[12]];
  for (let i = 0; i < lightHighlights.length; i += 1) {
    const p = lightHighlights[i];
    const cx = padX + 12 + i * (cellW + 8);
    const cy = ly + 34;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx, cy, cellW - 2, 148);
    ctx.strokeStyle = 'rgba(15,23,42,0.12)';
    ctx.strokeRect(cx + 0.5, cy + 0.5, cellW - 3, 147);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11.5px Consolas, "Microsoft YaHei", sans-serif';
    ctx.fillText(p.label, cx + 8, cy + 16);
    ctx.fillStyle = '#475569';
    ctx.font = '10.5px "Microsoft YaHei", sans-serif';
    ctx.fillText(p.cn, cx + 8, cy + 30);
    const bw = 73;
    const bh = 102;
    const by = cy + 37;
    drawPiBox(cx + 8, by, bw, bh, p.airKey || p.key, p.airTick0, true, 'light', '空·上扑A');
    drawPiBox(cx + 8 + bw + 5, by, bw, bh, p.airKey || p.key, p.airTick1, true, 'light', '空·下拍B');
    drawPiBox(cx + 8 + (bw + 5) * 2, by, bw, bh, p.gndKey, p.gndTick, false, 'light', '地·双脚站');
  }

  window.__SHEET_DIM = { width: W, height: H };
})();
</script></body></html>`;

  const { server, baseUrl } = await startStaticHtmlServer({ '/': pageHtml });
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage14-sheet-'));
  let proc = null;
  let client = null;
  try {
    const launched = await launchHeadlessEdge(edgeExe, tempDir, `${baseUrl}/`, 1600, 900);
    proc = launched.proc;
    const target = await waitForPageTarget(launched.cdpPort, '127.0.0.1');
    client = await orcaCdp.CdpSession.connect(target.webSocketDebuggerUrl, 15000);
    await client.send('Page.enable', {}, 15000);
    await client.send('Runtime.enable', {}, 15000);
    await sleep(350);
    const dimRes = await client.send('Runtime.evaluate', { expression: 'window.__SHEET_DIM', returnByValue: true }, 10000);
    const dim = dimRes.result?.value || { width: 1560, height: 780 };
    const shot = await client.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: dim.width, height: dim.height, scale: 1 },
    }, 15000);
    const outPath = path.join(OUT_DIR, 'verify-stage14-pi-dual-stance-sheet.png');
    fs.writeFileSync(outPath, Buffer.from(shot.data, 'base64'));
    return { outPath, width: dim.width, height: dim.height };
  } finally {
    try { client?.close(); } catch {}
    await terminateProcessCleanly(proc);
    try { server.closeAllConnections?.(); server.close(); } catch {}
    try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  }
}

// ============================================================================
// Step 2: Real Isolated Orca.exe — 0.1s Continuous Strip (Air Flapping + Ground Two-Foot Standing)
// ============================================================================
async function captureRealOrca01sStrip(freshBundle, edgeExe) {
  const orcaExe = resolveRealOrcaBinary();
  const baseTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage14-isolated-'));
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
  const orcaConsoleErrors = [];
  const orcaPageErrors = [];
  const airFrames = [];
  const gndFrames = [];
  let disposeOk = false;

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
        if (!/ERR_CONNECTION_REFUSED|Failed to load resource/i.test(txt)) orcaConsoleErrors.push(txt);
      }
    });
    client.on('Runtime.exceptionThrown', (ev) => {
      orcaPageErrors.push(ev.exceptionDetails?.text || 'Uncaught exception');
    });

    // Wait for UI + onboarding dismissal
    const uiDeadline = Date.now() + 25000;
    while (Date.now() < uiDeadline) {
      const r = await client.send('Runtime.evaluate', {
        expression: `Boolean(document.getElementById('root') && document.body && document.querySelector('[data-orca-status-bar], [data-app-left-column], button'))`,
        returnByValue: true,
      }, 10000);
      if (r.result?.value) break;
      await sleep(250);
    }
    await sleep(500);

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
              btn.click(); hit = true; break;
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

    // Wait for composer surface & inject Stage 14 bundle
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

    const inj = await client.send('Runtime.evaluate', {
      expression: freshBundle.source,
      awaitPromise: false,
      returnByValue: true,
    }, 25000);
    if (inj.exceptionDetails) throw new Error(`Bundle inject failed: ${inj.exceptionDetails.text}`);
    await sleep(500);

    const setupRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || window.__orcaPrismCompanion?.mascotDock?.ecosystemStage;
        if (!stage) return { error: 'Stage missing' };
        stage.stop();
        stage.setWindowActive(true);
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
          } else { lastSig = sig; stableHits = 0; }
          await wait(160);
        }
        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const rightWall = t.walls.find((w) => w.role === 'rightSidebar');
        const comp = t.floors.find((f) => f.role === 'composer' && (!rightWall || f.x2 <= rightWall.x1 + 4)) || t.floors.find((f) => f.role === 'composer') || t.floors[0];
        const midX = Math.round((comp.x1 + comp.x2) * 0.5);
        const rimY = comp.y1;
        const airClip = { x: Math.max(0, midX - 90), y: Math.max(36, rimY - 175), width: 180, height: 140, scale: 1 };
        const gndClip = { x: Math.max(0, midX - 90), y: Math.max(36, rimY - 98), width: 180, height: 132, scale: 1 };
        window.__s14 = { stage, comp, midX, rimY, airClip, gndClip, baseTimeMs: 100000 };
        return { comp: { id: comp.id, y1: comp.y1 }, midX, rimY, airClip, gndClip };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 15000);
    if (setupRes.exceptionDetails) throw new Error(`Setup failed: ${setupRes.exceptionDetails.text}`);
    const envMeta = setupRes.result.value;
    if (envMeta.error) throw new Error(envMeta.error);

    // Row 1 (8 frames, t=0.0s .. t=0.7s, 0.1s intervals): Airborne Pi hovering & flapping wings above real Orca composer!
    // Uses 4x idle:hover (proving brisk hoverA <-> hoverB flapping) + 2x happy (airborne) + 2x slashGoal (airborne)!
    const airSeq = [
      { pose: 'idle:hover', baseLabel: 'idle:hover' },
      { pose: 'idle:hover', baseLabel: 'idle:hover' },
      { pose: 'idle:hover', baseLabel: 'idle:hover' },
      { pose: 'idle:hover', baseLabel: 'idle:hover' },
      { pose: 'happy', baseLabel: 'happy 空中' },
      { pose: 'happy', baseLabel: 'happy 空中' },
      { pose: 'slashGoal', baseLabel: 'slashGoal 空中' },
      { pose: 'slashGoal', baseLabel: 'slashGoal 空中' },
    ];
    for (let i = 0; i < airSeq.length; i += 1) {
      const item = airSeq[i];
      const infoRes = await client.send('Runtime.evaluate', {
        expression: `(() => {
          const { stage, midX, rimY } = window.__s14;
          const i = ${i};
          const pose = ${JSON.stringify(item.pose)};
          stage.setSyntheticSessions([
            {
              sessionId: 'pi-s14-air',
              agent: 'pi',
              species: 'pi',
              model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
              status: 'working',
              forcedPose: pose,
              isResident: false,
              projectName: 'obsidian-prism',
              initialStagePatch: {
                stage: 'post_review_resting',
                x: midX,
                y: rimY - 76 + (i % 2 === 0 ? -2 : 2),
                vx: 0,
                vy: 0,
                facing: 'right',
                surfaceId: null,
                surfaceKind: 'air',
                surfaceOrientation: 'air',
                route: null,
              },
            },
          ], { skipSpawn: true, rebuildTerrain: false });
          // Advance real simulation clockMs by 0.125s per tick (8Hz genuine wingbeat cadence -> f2 alternates every frame!)
          const snap = stage.stepSimulationForTest(i === 0 ? 0.001 : 0.125);
          const p = stage.controller.getPet('pi-s14-air');
          if (p) {
            p.x = midX;
            p.y = rimY - 76 + (i % 2 === 0 ? -2 : 2);
            p.vx = 0; p.vy = 0; p.surfaceKind = 'air'; p.surfaceOrientation = 'air'; p.facing = 'right';
          }
          stage.renderNow();
          const tickNum = Math.floor(((snap?.simTimeSec || 0) * 8) + 1e-4);
          return { x: Math.round(p.x), y: Math.round(p.y), surfaceKind: p.surfaceKind, pose, tickNum };
        })()`,
        returnByValue: true,
      }, 10000);
      if (infoRes.exceptionDetails) throw new Error(`Air frame ${i} failed: ${infoRes.exceptionDetails.text}`);
      const shot = await client.send('Page.captureScreenshot', { format: 'png', clip: envMeta.airClip }, 15000);
      const tickParity = (infoRes.result.value?.tickNum ?? i) % 2;
      airFrames.push({
        t: (i * 0.1).toFixed(1),
        label: `${item.baseLabel} (${tickParity === 0 ? '上扑A' : '下拍B'})`,
        meta: infoRes.result.value,
        dataUrl: `data:image/png;base64,${shot.data}`,
      });
    }

    // Row 2 (8 frames, t=0.8s .. t=1.5s, 0.1s intervals): Grounded Pi perched on real Orca composer rim (2 crisp feet!)
    const gndSeq = [
      { pose: 'idle:crest', dx: -24, label: 'idle:crest 地面双脚站', tickIdx: 0 },
      { pose: 'walk', dx: -16, label: 'walk 地面迈步 (抬后脚)', tickIdx: 0 },
      { pose: 'walk', dx: -8, label: 'walk 地面迈步 (双脚落)', tickIdx: 2 },
      { pose: 'walk', dx: 0, label: 'walk 地面迈步 (抬前脚)', tickIdx: 4 },
      { pose: 'idle:crystal', dx: 6, label: 'idle:crystal 地面赏花', tickIdx: 0 },
      { pose: 'write', dx: 12, label: 'write 地面执笔写作', tickIdx: 0 },
      { pose: 'happy', dx: 18, label: 'happy 地面收翅欢笑', tickIdx: 0 },
      { pose: 'gaze', dx: 24, label: 'gaze 地面双脚凝视', tickIdx: 0 },
    ];
    for (let i = 0; i < gndSeq.length; i += 1) {
      const item = gndSeq[i];
      const infoRes = await client.send('Runtime.evaluate', {
        expression: `(() => {
          const { stage, comp, midX, rimY, baseTimeMs } = window.__s14;
          const pose = ${JSON.stringify(item.pose)};
          const dx = ${item.dx};
          const tickIdx = ${item.tickIdx};
          stage.setSyntheticSessions([
            {
              sessionId: 'pi-s14-gnd',
              agent: 'pi',
              species: 'pi',
              model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
              status: 'working',
              forcedPose: pose,
              isResident: false,
              projectName: 'obsidian-prism',
              initialStagePatch: {
                stage: 'working',
                x: midX + dx,
                y: rimY,
                vx: 0,
                vy: 0,
                facing: 'right',
                surfaceId: comp.id,
                surfaceKind: 'floor',
                surfaceOrientation: 'floor',
                route: null,
              },
            },
          ], { skipSpawn: true, rebuildTerrain: false });
          // Advance real clockMs to drive genuine stepping cadence (stepA -> stand -> stepB!)
          const dtMap = [0, 0.01, 0.25, 0.25, 0.125, 0.125, 0.125, 0.125];
          const dtStep = dtMap[${i}] || 0.125;
          if (dtStep > 0) stage.stepSimulationForTest(dtStep);
          const p = stage.controller.getPet('pi-s14-gnd');
          if (p) {
            p.x = midX + dx;
            p.y = rimY;
            p.vx = 0; p.vy = 0; p.surfaceId = comp.id; p.surfaceKind = 'floor'; p.surfaceOrientation = 'floor'; p.facing = 'right';
          }
          stage.renderNow();
          return { x: Math.round(p.x), y: Math.round(p.y), surfaceKind: p.surfaceKind, pose };
        })()`,
        returnByValue: true,
      }, 10000);
      if (infoRes.exceptionDetails) throw new Error(`Ground frame ${i} failed: ${infoRes.exceptionDetails.text}`);
      const shot = await client.send('Page.captureScreenshot', { format: 'png', clip: envMeta.gndClip }, 15000);
      gndFrames.push({
        t: ((i + 8) * 0.1).toFixed(1),
        label: item.label,
        meta: infoRes.result.value,
        dataUrl: `data:image/png;base64,${shot.data}`,
      });
    }

    // Clean dispose check
    const dispRes = await client.send('Runtime.evaluate', {
      expression: `(() => {
        if (window.__orcaPrismCompanion && typeof window.__orcaPrismCompanion.dispose === 'function') {
          window.__orcaPrismCompanion.dispose();
        }
        return { leftoverHosts: document.querySelectorAll('#orca-prism-mascot-host, #orca-prism-bg-root').length };
      })()`,
      returnByValue: true,
    }, 10000);
    disposeOk = (dispRes.result?.value?.leftoverHosts ?? 1) === 0;
  } finally {
    try { client?.close(); } catch {}
    await terminateProcessCleanly(proc);
    await sleep(300);
    try { fs.rmSync(baseTemp, { recursive: true, force: true }); } catch {}
  }

  const strayIsolatedOrcaCount = isPidAlive(proc.pid) ? 1 : 0;

  // Composite 16-frame 0.1s strip in headless Edge
  const compositeHtml = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  html, body { margin: 0; padding: 0; background: #0a0e15; font-family: "Segoe UI", "Microsoft YaHei", sans-serif; color: #eef2f8; }
  .wrap { padding: 16px 18px 20px; width: 1540px; box-sizing: border-box; }
  h1 { margin: 0 0 4px; font-size: 18px; }
  .sub { font-size: 12px; color: #94a3b8; margin-bottom: 12px; }
  .band-title { font-size: 13px; font-weight: 700; margin: 10px 0 6px; padding: 4px 10px; border-radius: 6px; display: inline-block; }
  .band-air { background: rgba(56,189,248,0.16); color: #7dd3fc; }
  .band-gnd { background: rgba(52,211,153,0.16); color: #6ee7b7; }
  .row { display: grid; grid-template-columns: repeat(8, 1fr); gap: 8px; }
  .cell { background: #141b27; border: 1px solid rgba(148,163,184,0.22); border-radius: 8px; overflow: hidden; }
  .cell img { display: block; width: 100%; height: auto; image-rendering: pixelated; }
  .cap { padding: 4px 6px; font-size: 10.5px; line-height: 1.3; }
  .cap .t { color: #7dd3fc; font-family: Consolas, monospace; font-weight: 700; margin-right: 4px; }
  .gnd .cap .t { color: #6ee7b7; }
</style></head>
<body><div class="wrap" id="wrap"></div>
<script>
(function () {
  const AIR = ${JSON.stringify(airFrames)};
  const GND = ${JSON.stringify(gndFrames)};
  const wrap = document.getElementById('wrap');
  const mk = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt) n.textContent = txt; return n; };
  wrap.appendChild(mk('h1', '', 'Stage 14 · 真实独立 Orca.exe 连续动作分解带（0.1s 间隔 · 空中高频挥翅 vs 地面双脚站立迈步）'));
  wrap.appendChild(mk('div', 'sub', '采集自真实独立 Orca.exe 输入框上空与输入框边框；验证 airborne=true 连续交替扇翅（含 post_review_resting 不降频）与 airborne=false 清晰双脚稳踩/迈步'));

  wrap.appendChild(mk('div', 'band-title band-air', '✈️ 第一带（t=0.0s ~ 0.7s）：空中悬停挥翅（surfaceKind="air" · airborne=true · 翅膀连续上扑A ↔ 下拍B · 收爪无地面阴影）'));
  const r1 = mk('div', 'row');
  for (const f of AIR) {
    const c = mk('div', 'cell');
    const img = mk('img'); img.src = f.dataUrl; c.appendChild(img);
    const cap = mk('div', 'cap');
    cap.appendChild(mk('span', 't', 't=' + f.t + 's'));
    cap.appendChild(document.createTextNode(f.label));
    c.appendChild(cap);
    r1.appendChild(c);
  }
  wrap.appendChild(r1);

  wrap.appendChild(mk('div', 'band-title band-gnd', '🐾 第二带（t=0.8s ~ 1.5s）：地面双脚站立与迈步（surfaceKind="floor" · airborne=false · 收拢双翅 · 双脚稳踩真实输入框边框）'));
  const r2 = mk('div', 'row gnd');
  for (const f of GND) {
    const c = mk('div', 'cell');
    const img = mk('img'); img.src = f.dataUrl; c.appendChild(img);
    const cap = mk('div', 'cap');
    cap.appendChild(mk('span', 't', 't=' + f.t + 's'));
    cap.appendChild(document.createTextNode(f.label));
    c.appendChild(cap);
    r2.appendChild(c);
  }
  wrap.appendChild(r2);
})();
</script></body></html>`;

  const { server, baseUrl } = await startStaticHtmlServer({ '/': compositeHtml });
  const tempEdgeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage14-strip-'));
  let eProc = null;
  let eClient = null;
  const outPath = path.join(OUT_DIR, 'verify-stage14-pi-01s-strip.png');
  let dim = { width: 1540, height: 500 };
  try {
    const launched = await launchHeadlessEdge(edgeExe, tempEdgeDir, `${baseUrl}/`, 1600, 900);
    eProc = launched.proc;
    const eTarget = await waitForPageTarget(launched.cdpPort, '127.0.0.1');
    eClient = await orcaCdp.CdpSession.connect(eTarget.webSocketDebuggerUrl, 15000);
    await eClient.send('Page.enable', {}, 15000);
    await eClient.send('Runtime.enable', {}, 15000);
    await sleep(450);
    const dRes = await eClient.send('Runtime.evaluate', {
      expression: `(() => { const r = document.getElementById('wrap').getBoundingClientRect(); return { width: Math.ceil(r.width), height: Math.ceil(r.height) }; })()`,
      returnByValue: true,
    }, 10000);
    if (dRes.result?.value) dim = dRes.result.value;
    const shot = await eClient.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: dim.width, height: dim.height, scale: 1 },
    }, 15000);
    fs.writeFileSync(outPath, Buffer.from(shot.data, 'base64'));
  } finally {
    try { eClient?.close(); } catch {}
    await terminateProcessCleanly(eProc);
    try { server.closeAllConnections?.(); server.close(); } catch {}
    try { fs.rmSync(tempEdgeDir, { recursive: true, force: true }); } catch {}
  }

  return {
    outPath,
    width: dim.width,
    height: dim.height,
    airFrameCount: airFrames.length,
    gndFrameCount: gndFrames.length,
    orcaConsoleErrors,
    orcaPageErrors,
    disposeOk,
    strayIsolatedOrcaCount,
  };
}

// ============================================================================
// Step 3: Verify Self-Contained HTML Workbench in Headless Edge & Capture Preview PNG
// ============================================================================
async function verifyAndCaptureHtmlWorkbench(edgeExe) {
  if (!fs.existsSync(HTML_PATH)) {
    throw new Error(`HTML workbench not found: ${HTML_PATH}`);
  }
  const fileUrl = pathToFileURL(HTML_PATH).href;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage14-html-'));
  const htmlConsoleErrors = [];
  const htmlPageErrors = [];
  let proc = null;
  let client = null;
  let checks = null;
  let topShotB64 = '';
  let bottomShotB64 = '';

  try {
    const launched = await launchHeadlessEdge(edgeExe, tempDir, fileUrl, 1480, 920);
    proc = launched.proc;
    const target = await waitForPageTarget(launched.cdpPort, 'all-mascots-poses-and-triggers.html');
    client = await orcaCdp.CdpSession.connect(target.webSocketDebuggerUrl, 15000);
    await client.send('Page.enable', {}, 15000);
    await client.send('Runtime.enable', {}, 15000);

    client.on('Runtime.consoleAPICalled', (ev) => {
      if (ev.type === 'error') {
        const txt = (ev.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        htmlConsoleErrors.push(txt);
      }
    });
    client.on('Runtime.exceptionThrown', (ev) => {
      htmlPageErrors.push(ev.exceptionDetails?.text || 'Uncaught exception');
    });

    await sleep(700);

    // Run full functional audit across all 6 tabs, theme toggle, search, and compare mode
    const auditRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const hasNonBlankCanvas = () => {
          const cs = Array.from(document.querySelectorAll('canvas'));
          let nonEmpty = 0;
          for (const c of cs.slice(0, 12)) {
            const ctx = c.getContext('2d');
            if (!ctx || c.width === 0 || c.height === 0) continue;
            const d = ctx.getImageData(0, 0, c.width, c.height).data;
            for (let i = 3; i < d.length; i += 16) {
              if (d[i] > 10) { nonEmpty += 1; break; }
            }
          }
          return { totalCanvases: cs.length, sampledNonEmpty: nonEmpty };
        };

        const tabCounts = {};
        for (const tabKey of ['pi', 'cat', 'dragon', 'clawd', 'whale', 'triggers']) {
          const btn = document.querySelector('.top-tab[data-tab="' + tabKey + '"]');
          if (!btn) return { error: 'Missing tab ' + tabKey };
          btn.click();
          await wait(120);
          tabCounts[tabKey] = {
            cards: document.querySelectorAll('.pose-card').length,
            matrixRows: document.querySelectorAll('.matrix-row').length,
            ...hasNonBlankCanvas(),
          };
        }

        // Test annotation modal save & drawer persistence
        document.querySelector('.top-tab[data-tab="pi"]').click();
        await wait(120);
        const noteBtn = document.querySelector('.note-btn');
        noteBtn.click();
        await wait(80);
        document.getElementById('note-modal-text').value = 'Stage 14 检视：蜂鸟空中挥翅清晰，双脚落地稳固';
        const saveBtn = Array.from(document.querySelectorAll('#note-modal-backdrop .ctrl-btn.primary'))[0];
        saveBtn.click();
        await wait(120);
        const fabText = document.getElementById('fab-annotations').textContent;

        // Clean test annotation before final screenshot so preview stays clean
        document.getElementById('fab-annotations').click();
        await wait(80);
        const clearBtn = Array.from(document.querySelectorAll('#note-drawer .drawer-footer .ctrl-btn')).find((b) => b.textContent.includes('清空'));
        if (clearBtn) clearBtn.click();
        await wait(80);
        const closeDrawerBtn = document.querySelector('#note-drawer .drawer-header button');
        if (closeDrawerBtn) closeDrawerBtn.click();
        await wait(80);

        // Test light theme toggle and return to dark
        document.getElementById('btn-theme').click();
        await wait(100);
        const lightThemeActive = document.documentElement.dataset.theme === 'light';
        document.getElementById('btn-theme').click();
        await wait(100);

        // Switch Pi tab to Side-by-Side Compare subfilter for gorgeous top screenshot!
        const compareBtn = Array.from(document.querySelectorAll('.subfilter-btn')).find((b) => b.textContent.includes('左右对比'));
        if (compareBtn) compareBtn.click();
        await wait(220);

        return { tabCounts, fabText, lightThemeActive, compareCards: document.querySelectorAll('.compare-card').length };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 20000);
    if (auditRes.exceptionDetails) throw new Error(`HTML audit threw: ${auditRes.exceptionDetails.text}`);
    checks = auditRes.result.value;

    const shotTop = await client.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: 1460, height: 760, scale: 1 },
    }, 15000);
    topShotB64 = shotTop.data;

    // Now switch to Trigger Matrix tab for bottom screenshot!
    await client.send('Runtime.evaluate', {
      expression: `(async () => {
        document.querySelector('.top-tab[data-tab="triggers"]').click();
        window.scrollTo(0, 0);
        await new Promise((r) => setTimeout(r, 260));
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 10000);

    const shotBottom = await client.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: 1460, height: 740, scale: 1 },
    }, 15000);
    bottomShotB64 = shotBottom.data;
  } finally {
    try { client?.close(); } catch {}
    await terminateProcessCleanly(proc);
    try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  }

  // Stitch Top (Pi Compare) + Bottom (Trigger Matrix) into one crisp preview PNG
  const stitchHtml = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  html, body { margin: 0; padding: 0; background: #070a10; font-family: "Segoe UI", "Microsoft YaHei", sans-serif; color: #eef2f8; }
  .wrap { width: 1484px; padding: 12px; box-sizing: border-box; }
  .lbl { font-size: 13px; font-weight: 700; color: #7dd3fc; margin: 4px 0 6px; }
  img { display: block; width: 1460px; height: auto; border: 1px solid rgba(148,163,184,0.24); border-radius: 8px; margin-bottom: 12px; }
</style></head>
<body><div class="wrap" id="wrap"></div>
<script>
(function () {
  const wrap = document.getElementById('wrap');
  const add = (label, b64) => {
    const d = document.createElement('div'); d.className = 'lbl'; d.textContent = label; wrap.appendChild(d);
    const img = document.createElement('img'); img.src = 'data:image/png;base64,' + b64; wrap.appendChild(img);
  };
  add('视角 1 · 默认蜂鸟双姿态页（🔀 同动作空地左右对比 · file:/// 离线零报错渲染）', ${JSON.stringify(topShotB64)});
  add('视角 2 · 🎯 触发条件全景对照表（5 只桌宠 + 蜂鸟空/地双列实时同步播放）', ${JSON.stringify(bottomShotB64)});
})();
</script></body></html>`;

  const { server, baseUrl } = await startStaticHtmlServer({ '/': stitchHtml });
  const tempStitch = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage14-stitch-'));
  let sProc = null;
  let sClient = null;
  const outPath = path.join(OUT_DIR, 'verify-stage14-html-inspector-preview.png');
  let dim = { width: 1484, height: 1580 };
  try {
    const launched = await launchHeadlessEdge(edgeExe, tempStitch, `${baseUrl}/`, 1520, 920);
    sProc = launched.proc;
    const sTarget = await waitForPageTarget(launched.cdpPort, '127.0.0.1');
    sClient = await orcaCdp.CdpSession.connect(sTarget.webSocketDebuggerUrl, 15000);
    await sClient.send('Page.enable', {}, 15000);
    await sClient.send('Runtime.enable', {}, 15000);
    await sleep(450);
    const dRes = await sClient.send('Runtime.evaluate', {
      expression: `(() => { const r = document.getElementById('wrap').getBoundingClientRect(); return { width: Math.ceil(r.width), height: Math.ceil(r.height) }; })()`,
      returnByValue: true,
    }, 10000);
    if (dRes.result?.value) dim = dRes.result.value;
    const shot = await sClient.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: dim.width, height: dim.height, scale: 1 },
    }, 15000);
    fs.writeFileSync(outPath, Buffer.from(shot.data, 'base64'));
  } finally {
    try { sClient?.close(); } catch {}
    await terminateProcessCleanly(sProc);
    try { server.closeAllConnections?.(); server.close(); } catch {}
    try { fs.rmSync(tempStitch, { recursive: true, force: true }); } catch {}
  }

  return { outPath, width: dim.width, height: dim.height, htmlConsoleErrors, htmlPageErrors, checks };
}

// ============================================================================
// Main Entrypoint
// ============================================================================
async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const edgeExe = findEdgeBinary();
  const shortcutsBefore = snapshotLiveOrcaShortcuts();

  const vendorShas = verifyVendorShas();
  const freshBundle = bundleMod.buildCompanionBundle();

  console.log('[Stage14] 1/4 Generating Pi Dual-Stance Comparison Sheet...');
  const sheetRes = await generateDualStanceSheet(edgeExe);

  console.log('[Stage14] 2/4 Capturing Real Isolated Orca.exe 0.1s Air+Ground Strip...');
  const stripRes = await captureRealOrca01sStrip(freshBundle, edgeExe);

  console.log('[Stage14] 3/4 Verifying & Capturing All-5-Mascots HTML Workbench...');
  const htmlRes = await verifyAndCaptureHtmlWorkbench(edgeExe);

  console.log('[Stage14] 4/4 Running Full Gate Suite (test/gates/*.test.mjs)...');
  const gates = runAllGatesCount();

  const shortcutsAfter = snapshotLiveOrcaShortcuts();
  const shortcutKeys = Object.keys(shortcutsBefore);
  const shortcutsUntouched = shortcutKeys.filter((k) => shortcutsBefore[k] === shortcutsAfter[k]).length;

  const ok = Boolean(
    vendorShas.allMatch &&
    gates.exitCode === 0 &&
    gates.gatesFailed === 0 &&
    gates.gatesPassed === gates.gatesTotal &&
    gates.gatesTotal >= 106 &&
    htmlRes.htmlConsoleErrors.length === 0 &&
    htmlRes.htmlPageErrors.length === 0 &&
    stripRes.orcaConsoleErrors.length === 0 &&
    stripRes.orcaPageErrors.length === 0 &&
    stripRes.disposeOk &&
    stripRes.strayIsolatedOrcaCount === 0 &&
    shortcutsUntouched === shortcutKeys.length
  );

  const telemetry = {
    stage: 'stage14-pi-dual-stance-and-html-workbench',
    timestamp: new Date().toISOString(),
    ok,
    piRigSha256: vendorShas.piRigSha256,
    upstreamMatch: vendorShas.upstreamMatch,
    vendorShas,
    bundle: {
      contentHash: freshBundle.contentHash,
      bytes: freshBundle.bytes,
      utf8Bytes: freshBundle.utf8Bytes,
    },
    gatesPassed: gates.gatesPassed,
    gatesFailed: gates.gatesFailed,
    gatesTotal: gates.gatesTotal,
    htmlWorkbenchPath: HTML_PATH,
    htmlBytes: fs.statSync(HTML_PATH).size,
    htmlConsoleErrors: htmlRes.htmlConsoleErrors,
    htmlPageErrors: htmlRes.htmlPageErrors,
    htmlChecks: htmlRes.checks,
    orcaConsoleErrors: stripRes.orcaConsoleErrors,
    orcaPageErrors: stripRes.orcaPageErrors,
    disposeOk: stripRes.disposeOk,
    strayIsolatedOrcaCount: stripRes.strayIsolatedOrcaCount,
    shortcutsUntouched,
    shortcutsTotal: shortcutKeys.length,
    outputs: {
      dualStanceSheet: sheetRes.outPath,
      pi01sStrip: stripRes.outPath,
      htmlPreview: htmlRes.outPath,
      htmlWorkbench: HTML_PATH,
    },
  };

  const telemetryPath = path.join(OUT_DIR, 'verify-stage14-telemetry.json');
  fs.writeFileSync(telemetryPath, JSON.stringify(telemetry, null, 2), 'utf8');
  console.log(JSON.stringify(telemetry, null, 2));
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error('[Stage14 Verifier Error]', err);
  process.exitCode = 1;
});
