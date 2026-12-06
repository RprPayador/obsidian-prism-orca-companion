#!/usr/bin/env node
// Stage 12 Master Holistic Verifier (Streams A + B + C Combined):
//   1. `output/verify-stage12-bot-chain-proof.png`:
//        2-panel crisp visual proof on a realistic 1440x860 2-Bot + Right-Panel Comment Composer layout:
//        - Top panel: Hovering 小叽's spawned Worker Pet -> exact 2-hop tether chain
//          (Worker -> Bot 小叽 + relay ring -> Left Sidebar 小叽 card y=347; lain y=220 unhighlighted)
//          + Stage 11 tooltip (0px pill overflow, short model name, explicit 会话:, concise current-turn 任务:).
//        - Bottom panel: Hovering Resident Bot 小叽 directly -> direct sidebar beam to 小叽 y=347 + worker tether,
//          plus pane-aware right-panel "评论" composer (width >= 500px, grounded Clawd on rim) & Pi workspace-only cruise!
//   2. `output/verify-stage12-real-orca-endurance.png`:
//        Strictly isolated real Orca.exe Stage 11 + Stage 12 holistic check (HiDPI MAX_DPR=1.5, sidebar exclusion,
//        right-panel composer, 2-hop bot chain, exact bot matching, unknown-bot no-hijack, Stage 11 tooltip,
//        interactive 60fps burst, IME typing yield on bgHost & ecosystem stage) + 15-second 8-pet endurance soak!
//   3. `output/verify-stage12-telemetry.json`: Complete verified metrics, bundle hash, 5/5 vendor SHA-256, all gates.
// Pure Node + strict ADR-002 CDP (Page.* / Runtime.* / Target.* ONLY).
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

const LAIN_ID = '11111111-1111-4111-8111-111111111111';
const XIAOJI_ID = '22222222-2222-4222-8222-222222222222';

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
    timeout: 90000,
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

function wrapBrowserGlobal(code) {
  return `(function(module, exports, require){\n${code}\n})(undefined, undefined, undefined);`;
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
// Runner 1: Stage 12 2-Panel Bot-Chain + Pane-Aware Terrain Visual Proof
//   Renders Panel A & Panel B natively on 1440x860 realistic 2-Bot + Right-Panel
//   Comment Composer shell (100% unclipped on Windows headless Edge), then
//   composites 1:1 into a crisp 1480x1832 2-panel PNG proof!
// ============================================================================
async function runStage12BotChainProof() {
  const edgeExe = findEdgeBinary();
  const tmpDir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage12-chain-'));
  const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage12-comp-'));
  let panelABase64 = '';
  let panelBBase64 = '';

  const server = http.createServer((req, res) => {
    if (req.url === '/stage12-scene') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        '<!doctype html><html class="dark" data-orca-prism="1" data-orca-prism-theme="obsidian-dark"><head><meta charset="utf-8">' +
        '<title>Stage 12 Bot-Chain & Terrain Proof</title></head>' +
        '<body style="margin:0;background:#090C14;color:#F1F5F9;overflow:hidden;font-family:\'Segoe UI\',system-ui,-apple-system,sans-serif;"></body></html>'
      );
      return;
    }
    if (req.url === '/stage12-composite') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        '<!doctype html><html><head><meta charset="utf-8"><title>Stage 12 Composite</title></head>' +
        '<body style="margin:0;background:#070A11;color:#F8FAFC;overflow:hidden;font-family:\'Segoe UI\',system-ui,-apple-system,sans-serif;"></body></html>'
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  let proc1 = null;
  let client1 = null;
  let proc2 = null;
  let client2 = null;
  let proofMetrics = null;

  try {
    const launched1 = await launchHeadlessEdge(edgeExe, tmpDir1, `http://127.0.0.1:${port}/stage12-scene`, 1440, 860);
    proc1 = launched1.proc;
    const target1 = await waitForPageTarget(launched1.cdpPort, '/stage12-scene');
    client1 = await orcaCdp.CdpSession.connect(target1.webSocketDebuggerUrl, 10000);
    await client1.send('Page.enable', {}, 10000);
    await client1.send('Runtime.enable', {}, 10000);

    // Load exact production modules into headless Edge
    const runtimeFiles = [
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
    for (const rel of runtimeFiles) {
      const code = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
      const r = await client1.send('Runtime.evaluate', { expression: wrapBrowserGlobal(code), returnByValue: true }, 15000);
      if (r.exceptionDetails) throw new Error(`Failed evaluating ${rel}: ${r.exceptionDetails.text}`);
    }

    // Build exact 1440x860 Orca 2-Bot + Right-Panel Comment Composer shell & stage Panel A (Hovering 小叽's Spawned Worker)
    const panelARes = await client1.send('Runtime.evaluate', {
      expression: `(() => {
        const LAIN_ID = ${JSON.stringify(LAIN_ID)};
        const XIAOJI_ID = ${JSON.stringify(XIAOJI_ID)};
        const BOT_LAIN_KEY = 'bot:' + LAIN_ID;
        const BOT_XIAOJI_KEY = 'bot:' + XIAOJI_ID;
        const VW = window.innerWidth;
        const VH = window.innerHeight;
        const SB_W = 276;
        const RP_W = 544;
        const RP_L = VW - RP_W;
        const STATUS_Y = VH - 26;

        const mk = (tag, css, attrs, text) => {
          const el = document.createElement(tag);
          if (css) el.style.cssText = css;
          if (attrs) for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
          if (text !== undefined) el.textContent = text;
          return el;
        };

        // Top tab bar (x: SB_W..VW, y: 0..36)
        const tabBar = mk(
          'div',
          'position:fixed;left:' + SB_W + 'px;top:0;width:' + (VW - SB_W) + 'px;height:36px;background:#0F1420;border-bottom:1px solid #1E293B;display:flex;align-items:center;padding:0 14px;gap:12px;box-sizing:border-box;',
          { class: 'bg-tab-bar', 'data-tab-group-strip-id': 'g1' }
        );
        const tabChip = mk(
          'div',
          'padding:4px 12px;border-radius:7px;background:#1A2234;border:1px solid #334155;font-size:12px;font-weight:600;color:#E2E8F0;',
          { 'data-testid': 'sortable-tab', 'data-tab-id': 'tab-worker-xiaoji' },
          'Follow AI_RUNBOOK.md (g1-multiline-research)'
        );
        tabBar.appendChild(tabChip);
        tabBar.appendChild(mk('div', 'margin-left:auto;font-size:11.5px;color:#94A3B8;', null, 'Orca v1.4.287 · ' + VW + '×' + VH + ' · Stage 12 Proof'));
        document.body.appendChild(tabBar);

        // Left Sidebar (x: 0..SB_W, y: 0..STATUS_Y) with exact 2-Bot list: lain (y=220) & 小叽 (y=347)
        const leftSidebar = mk(
          'aside',
          'position:fixed;left:0;top:0;width:' + SB_W + 'px;height:' + STATUS_Y + 'px;background:#0C101A;border-right:1px solid #1E293B;box-sizing:border-box;',
          { 'data-app-left-column': '1', class: 'bg-worktree-sidebar' }
        );
        leftSidebar.appendChild(mk('div', 'position:absolute;left:16px;top:12px;font-weight:700;font-size:13.5px;color:#E2E8F0;', null, 'Orca · Bots & Workspaces'));
        leftSidebar.appendChild(mk('div', 'position:absolute;left:16px;top:164px;font-size:11px;font-weight:700;letter-spacing:0.6px;color:#64748B;text-transform:uppercase;', null, 'Bots · 常驻队友'));

        const botList = mk(
          'div',
          'position:fixed;left:10px;top:196px;width:' + (SB_W - 20) + 'px;height:250px;box-sizing:border-box;',
          { 'data-bot-sidebar-list': '1' }
        );

        const buildBotCard = (id, name, subText, color, topY) => {
          const entry = mk(
            'div',
            'position:fixed;left:14px;top:' + topY + 'px;width:' + (SB_W - 28) + 'px;height:62px;box-sizing:border-box;',
            { 'data-bot-sidebar-entry': 'local/' + id }
          );
          const card = mk(
            'div',
            'width:100%;height:100%;border-radius:10px;background:#131A29;border:1px solid #243047;padding:8px 12px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;gap:4px;',
            { 'data-worktree-card-surface': 'true' }
          );
          const row = mk('div', 'display:flex;align-items:center;gap:7px;');
          row.appendChild(mk('span', 'width:9px;height:9px;border-radius:999px;background:' + color + ';display:inline-block;flex-shrink:0;'));
          row.appendChild(mk('span', 'font-size:13px;font-weight:700;color:#F8FAFC;', { 'data-worktree-title-inline-rename': '1' }, name));
          row.appendChild(mk('span', 'margin-left:auto;font-size:10px;color:#64748B;font-family:Consolas,monospace;', null, 'y=' + topY));
          card.appendChild(row);
          card.appendChild(mk('div', 'font-size:10.5px;color:#94A3B8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;', null, subText));
          entry.appendChild(card);
          return entry;
        };

        botList.appendChild(buildBotCard(LAIN_ID, 'lain', 'DeepSeek-V4.1 · Colab GPU polling', '#3B82F6', 220));
        botList.appendChild(buildBotCard(XIAOJI_ID, '小叽', 'Gemini-3.1-Pro · Active worker on gemini20x', '#A78BFA', 347));
        leftSidebar.appendChild(botList);
        document.body.appendChild(leftSidebar);

        // Right Items Detail Panel (x: RP_L..VW, y: 36..STATUS_Y) + Real "评论" Comment Composer (width=524px, floor=508px >= 500px)
        const rightPanel = mk(
          'aside',
          'position:fixed;left:' + RP_L + 'px;top:36px;width:' + RP_W + 'px;height:' + (STATUS_Y - 36) + 'px;background:#0D121D;border-left:1px solid #1E293B;box-sizing:border-box;',
          { 'data-right-sidebar-panel': '1', class: 'bg-sidebar' }
        );
        rightPanel.appendChild(mk('div', 'padding:14px 18px;font-size:13px;font-weight:700;color:#E2E8F0;border-bottom:1px solid #1E293B;', null, '工作项详情 · 评论区 (Right Panel)'));
        rightPanel.appendChild(mk('div', 'padding:16px 18px;font-size:12px;color:#94A3B8;line-height:1.65;', null, 'Stage 12 Pane-Aware Composer Verification: 右侧评论输入框完整宽度 524px（有效顶缘 508px >= 500px），允许右侧 Clawd 桌宠稳稳停靠在其顶缘，绝不截断为 48px 窄条。'));
        const rightCompTop = STATUS_Y - 68;
        const rightComposer = mk(
          'div',
          'position:fixed;left:' + (RP_L + 10) + 'px;top:' + rightCompTop + 'px;width:' + (RP_W - 20) + 'px;height:56px;border-radius:11px;background:#141B2B;border:1px solid #2A3750;padding:10px 14px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;color:#94A3B8;font-size:12.5px;',
          { 'data-native-chat-dock': '1', class: 'bg-chat-composer-surface' }
        );
        rightComposer.appendChild(mk('span', null, null, '写下评论，按 Enter 发送…'));
        rightComposer.appendChild(mk('span', 'padding:4px 12px;border-radius:8px;background:#2563EB;color:#FFFFFF;font-size:11.5px;font-weight:600;', null, '评论'));
        rightPanel.appendChild(rightComposer);
        document.body.appendChild(rightPanel);

        // Main Workspace Chat Composer (centered in workspace leaving >=62px unobstructed status-bar segments on both sides!)
        const wsWidth = RP_L - SB_W;
        const mainCompW = Math.max(380, Math.min(436, wsWidth - 156));
        const mainCompLeft = SB_W + Math.round((wsWidth - mainCompW) * 0.5);
        const mainCompTop = STATUS_Y - 132;
        const mainComposer = mk(
          'div',
          'position:fixed;left:' + mainCompLeft + 'px;top:' + mainCompTop + 'px;width:' + mainCompW + 'px;height:120px;border-radius:14px;background:#121826;border:1px solid #28354D;padding:14px 16px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:#94A3B8;font-size:13px;',
          { 'data-native-chat-dock': '1', class: 'bg-chat-composer-surface' }
        );
        mainComposer.appendChild(mk('div', null, null, '随心输入，@ 引用文件，/ 使用命令'));
        const compBot = mk('div', 'display:flex;align-items:center;justify-content:space-between;');
        compBot.appendChild(mk('span', 'font-size:11.5px;color:#64748B;', null, '+  @  /  ·  gemini20x'));
        compBot.appendChild(mk('span', 'padding:5px 14px;border-radius:999px;background:#3B82F6;color:#FFFFFF;font-size:12px;font-weight:700;', null, '发送'));
        mainComposer.appendChild(compBot);
        document.body.appendChild(mainComposer);

        // Status bar (y: STATUS_Y..VH)
        const statusBar = mk(
          'footer',
          'position:fixed;left:0;top:' + STATUS_Y + 'px;width:' + VW + 'px;height:26px;background:#0B0F19;border-top:1px solid #1E293B;display:flex;align-items:center;justify-content:space-between;padding:0 16px;box-sizing:border-box;font-size:11px;color:#64748B;',
          { 'data-orca-status-bar': '1' }
        );
        statusBar.appendChild(mk('span', null, null, 'Obsidian Prism Companion · Stage 12 Holistic Verification'));
        statusBar.appendChild(mk('span', null, null, '2-Hop Bot Tether · Pane-Aware Composers · Sidebar Roam Exclusion'));
        document.body.appendChild(statusBar);

        // Mount Ecosystem Stage
        const host = mk('div', 'position:fixed;inset:0;pointer-events:none;z-index:35;', { id: 'orca-prism-mascot-host', 'data-orca-prism-managed': '1' });
        document.body.appendChild(host);

        const stage = window.__ORCA_PRISM_ECOSYSTEM_STAGE__.mountOrcaEcosystemStage({
          document,
          window,
          host,
          terrainPhysics: window.__ORCA_PRISM_TERRAIN__,
          lifecycleMod: window.__ORCA_PRISM_LIFECYCLE__,
          behaviorDirectorMod: window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__,
          comicBubblesMod: window.__ORCA_PRISM_COMIC_BUBBLES__,
          insignia: window.__ORCA_PRISM_MODEL_INSIGNIA__,
          bridgeMod: window.__ORCA_PRISM_BRIDGE__,
          dualRig: window.__agDualMascotRig,
          piRig: window.__piHummingbirdRig,
          faithful32: window.PRISM_FAITHFUL_32PX,
          theme: 'obsidian-dark',
          enableLiveBridge: false,
          autoStart: false,
        });
        window.__stage12Proof = stage;
        stage.rebuildTerrain();

        const terrain = window.__ORCA_PRISM_TERRAIN__.extractOrcaTerrain(document, { width: VW, height: VH, dpr: 1 });
        const mainComp = terrain.floors.find((f) => f.role === 'composer' && f.pane === 'workspace');
        const rightComp = terrain.floors.find((f) => f.role === 'composer' && f.pane === 'rightPanel');
        const statusFloors = terrain.floors.filter((f) => f.role === 'statusBar');
        const workspaceStatusBarStartsAfterSidebar = statusFloors.length > 0 && statusFloors.every((sf) => sf.x1 >= SB_W);

        // Verify Pi autonomous roam targeting deep inside left sidebar stays >= SB_W + 24!
        const piRoute = window.__ORCA_PRISM_TERRAIN__.computeTerrainRoute(
          terrain,
          { x: Math.round((SB_W + RP_L) * 0.5), y: 260 },
          { x: 100, y: 500 },
          'pi',
          { mode: 'roam' }
        );
        const piCruiseOutOfSidebar = Boolean(piRoute.reachable && piRoute.waypoints.every((wp) => wp.x >= SB_W + 24));

        const xiaojiX = Math.round(mainComp.x1 + 74);
        const workerX = Math.round(mainComp.x2 - 74);
        const piX0 = Math.round((SB_W + RP_L) * 0.5);
        const rightClawdX = Math.round((rightComp.x1 + rightComp.x2) * 0.5);

        stage.setSyntheticSessions([
          {
            sessionId: BOT_XIAOJI_KEY,
            agent: 'antigravity',
            species: 'cat',
            model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash',
            status: 'working',
            isResident: true,
            botId: XIAOJI_ID,
            botName: '小叽',
            projectName: '小叽',
            sessionName: 'Resume Colab G4/L4 GPU pool polling',
            turnTaskSummary: '为什么无法在orca里更新claudecode，显示failed',
            activeBotSessions: [
              { sessionId: 'xj-sub-1', agent: 'antigravity', model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash' },
            ],
            activityDetail: { actionKind: 'orchestrating', actionLabelCn: '协调派发', actionTarget: 'worker-xiaoji-1 (gemini20x)', rawToolName: 'worker_start' },
            ownerKind: 'bot-resident',
            ownerId: XIAOJI_ID,
            ownerBot: XIAOJI_ID,
            ownerName: '小叽',
            initialStagePatch: { stage: 'working', x: xiaojiX, y: mainComp.y1, vx: 0, vy: 0, facing: 'right', surfaceId: mainComp.id, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
          {
            sessionId: 'worker-xiaoji-1',
            agent: 'codex',
            species: 'dragon',
            model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
            status: 'working',
            projectName: 'gemini20x',
            sessionName: 'Follow AI_RUNBOOK.md (g1-multiline-research)',
            turnTaskSummary: '排查账号 0 元 offer 并重装 GONE',
            activityDetail: { actionKind: 'running', actionLabelCn: '执行命令', actionTarget: 'bash check-offer.sh --reinstall-gone', rawToolName: 'bash' },
            ownerKind: 'bot',
            ownerId: BOT_XIAOJI_KEY,
            ownerBot: XIAOJI_ID,
            ownerName: '小叽',
            parentSessionId: BOT_XIAOJI_KEY,
            groupId: BOT_XIAOJI_KEY,
            initialStagePatch: { stage: 'working', x: workerX, y: mainComp.y1, vx: 0, vy: 0, facing: 'left', surfaceId: mainComp.id, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
          {
            sessionId: BOT_LAIN_KEY,
            agent: 'pi',
            species: 'pi',
            model: 'deepseek-r1',
            status: 'roaming',
            isResident: true,
            botId: LAIN_ID,
            botName: 'lain',
            projectName: 'lain',
            ownerKind: 'bot-resident',
            ownerId: LAIN_ID,
            ownerBot: LAIN_ID,
            ownerName: 'lain',
            initialStagePatch: { stage: 'post_review_roaming', x: piX0, y: 230, vx: 18, vy: 0, facing: 'right', surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', modeRemainingSec: 60 },
          },
          {
            sessionId: 'right-panel-clawd',
            agent: 'claude',
            species: 'clawd',
            model: 'claude-sonnet-4-6',
            status: 'resting',
            projectName: 'items-review',
            initialStagePatch: { stage: 'post_review_resting', x: rightClawdX, y: rightComp.y1, vx: 0, vy: 0, facing: 'left', surfaceId: rightComp.id, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
        ], { skipSpawn: true, rebuildTerrain: false });

        stage.stepSimulationForTest(0.15);
        // Hover 小叽's Spawned Worker -> proves exact 2-hop tether chain + Stage 11 tooltip!
        stage.setHoverPet('worker-xiaoji-1');
        stage.stepSimulationForTest(0.15);
        stage.renderNow();

        const mA = stage.getMetrics();
        const tipRect = stage.tooltipEl.getBoundingClientRect();
        const pillEl = stage.tooltipEl.querySelector('[data-orca-model-pill="1"]');
        const sessEl = stage.tooltipEl.querySelector('[data-orca-tooltip-session="1"]');
        const taskEl = stage.tooltipEl.querySelector('[data-orca-tooltip-task="1"]');
        const pillRect = pillEl ? pillEl.getBoundingClientRect() : null;
        const pillOverflowPx = pillRect ? Math.max(0, +(pillRect.right - tipRect.right).toFixed(2)) : 0;

        return {
          viewport: { width: VW, height: VH },
          sidebarRightX: SB_W,
          mainCompWidth: mainComp ? mainComp.length : 0,
          rightCompWidth: rightComp ? rightComp.length : 0,
          rightCompY: rightComp ? rightComp.y1 : null,
          workspaceStatusBarStartsAfterSidebar,
          piCruiseOutOfSidebar,
          panelA: {
            twoHopBotChain: mA.twoHopBotChain,
            sidebarBeamOriginPetId: mA.sidebarBeamOriginPetId,
            sidebarHighlighted: mA.lastHoverHighlightAnchors.sidebar,
            pillText: pillEl ? pillEl.textContent : '',
            sessionText: sessEl ? sessEl.textContent : '',
            taskText: taskEl ? taskEl.textContent : '',
            pillOverflowPx,
          },
        };
      })()`,
      returnByValue: true,
    }, 15000);
    if (panelARes.exceptionDetails) throw new Error(`Panel A setup failed: ${panelARes.exceptionDetails.text}`);

    await sleep(120);
    const shotA = await client1.send('Page.captureScreenshot', { format: 'png' }, 20000);
    panelABase64 = shotA.data;

    // Now switch hover to Resident Bot 小叽 for Panel B!
    const panelBRes = await client1.send('Runtime.evaluate', {
      expression: `(() => {
        const BOT_XIAOJI_KEY = 'bot:' + ${JSON.stringify(XIAOJI_ID)};
        const stage = window.__stage12Proof;
        stage.setHoverPet(BOT_XIAOJI_KEY);
        stage.stepSimulationForTest(0.15);
        stage.renderNow();
        const mB = stage.getMetrics();
        const tipRect = stage.tooltipEl.getBoundingClientRect();
        const chipEl = stage.tooltipEl.querySelector('[data-orca-bot-model-chip="1"]');
        const sessEl = stage.tooltipEl.querySelector('[data-orca-tooltip-session="1"]');
        const taskEl = stage.tooltipEl.querySelector('[data-orca-tooltip-task="1"]');
        const chipRect = chipEl ? chipEl.getBoundingClientRect() : null;
        const chipOverflowPx = chipRect ? Math.max(0, +(chipRect.right - tipRect.right).toFixed(2)) : 0;
        const piSnap = stage.getSnapshot().pets.find((p) => p.species === 'pi');
        const rightClawd = stage.getSnapshot().pets.find((p) => p.sessionId === 'right-panel-clawd');
        return {
          twoHopBotChain: mB.twoHopBotChain,
          sidebarBeamOriginPetId: mB.sidebarBeamOriginPetId,
          sidebarHighlighted: mB.lastHoverHighlightAnchors.sidebar,
          chipText: chipEl ? chipEl.textContent : '',
          sessionText: sessEl ? sessEl.textContent : '',
          taskText: taskEl ? taskEl.textContent : '',
          chipOverflowPx,
          piX: piSnap ? +piSnap.x.toFixed(1) : null,
          rightClawdX: rightClawd ? +rightClawd.x.toFixed(1) : null,
          rightClawdY: rightClawd ? +rightClawd.baseY.toFixed(1) : null,
        };
      })()`,
      returnByValue: true,
    }, 15000);
    if (panelBRes.exceptionDetails) throw new Error(`Panel B setup failed: ${panelBRes.exceptionDetails.text}`);

    await sleep(120);
    const shotB = await client1.send('Page.captureScreenshot', { format: 'png' }, 20000);
    panelBBase64 = shotB.data;

    proofMetrics = {
      ...panelARes.result.value,
      panelB: panelBRes.result.value,
    };

    // Composite Panel A (Top) + Panel B (Bottom) 1:1 natively (1440x860 each -> 1480x1832 total, ZERO edge clipping!)
    const pw = proofMetrics.viewport.width;
    const ph = proofMetrics.viewport.height;
    const compW = pw + 40;
    const compH = ph * 2 + 112;
    const launched2 = await launchHeadlessEdge(edgeExe, tmpDir2, `http://127.0.0.1:${port}/stage12-composite`, compW, Math.min(compH, 920));
    proc2 = launched2.proc;
    const target2 = await waitForPageTarget(launched2.cdpPort, '/stage12-composite');
    client2 = await orcaCdp.CdpSession.connect(target2.webSocketDebuggerUrl, 10000);
    await client2.send('Page.enable', {}, 10000);
    await client2.send('Runtime.enable', {}, 10000);

    const compRes = await client2.send('Runtime.evaluate', {
      expression: `(async () => {
        const mk = (tag, css, text) => {
          const el = document.createElement(tag);
          if (css) el.style.cssText = css;
          if (text !== undefined) el.textContent = text;
          return el;
        };
        document.body.style.overflow = 'visible';
        const root = mk('div', 'width:${compW}px;height:${compH}px;padding:16px 20px;box-sizing:border-box;display:flex;flex-direction:column;gap:16px;background:#070A11;');
        const makeSection = (badge, title, dataUrl) => {
          const box = mk('div', 'display:flex;flex-direction:column;gap:6px;');
          const bar = mk('div', 'display:flex;align-items:center;gap:10px;height:26px;');
          bar.appendChild(mk('span', 'padding:3px 10px;border-radius:999px;background:#1E293B;border:1px solid #38BDF8;color:#7DD3FC;font-size:11.5px;font-weight:700;white-space:nowrap;', badge));
          bar.appendChild(mk('span', 'font-size:12.5px;font-weight:700;color:#F8FAFC;white-space:nowrap;', title));
          const img = document.createElement('img');
          img.style.cssText = 'width:${pw}px;height:${ph}px;display:block;border-radius:10px;border:1px solid #26324A;';
          img.src = dataUrl;
          box.appendChild(bar);
          box.appendChild(img);
          return { box, img };
        };
        const secA = makeSection(
          'PANEL 1 · 2-HOP WORKER CHAIN',
          'Hovering 小叽 Spawned Worker -> Hop 1 Silk Tether to Bot 小叽 + Relay Ring -> Hop 2 Beam to Left Sidebar 小叽 (y=347, lain y=220 unhighlighted) + Stage 11 Tooltip',
          'data:image/png;base64,' + ${JSON.stringify(panelABase64)}
        );
        const secB = makeSection(
          'PANEL 2 · RESIDENT BOT + PANE-AWARE TERRAIN',
          'Hovering Bot 小叽 -> Direct Sidebar Beam to 小叽 (y=347) + Worker Tether · Right-Panel "评论" Composer (508px floor, Clawd perched) · Pi Workspace-Only Patrol (x >= 308)',
          'data:image/png;base64,' + ${JSON.stringify(panelBBase64)}
        );
        root.appendChild(secA.box);
        root.appendChild(secB.box);
        document.body.appendChild(root);
        await Promise.all([
          secA.img.decode().catch(() => {}),
          secB.img.decode().catch(() => {}),
        ]);
        return { ok: true };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 20000);
    if (compRes.exceptionDetails) throw new Error(`Composite render failed: ${compRes.exceptionDetails.text}`);

    await sleep(120);
    const compShot = await client2.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: compW, height: compH, scale: 1 },
    }, 20000);
    fs.writeFileSync(path.join(OUT_DIR, 'verify-stage12-bot-chain-proof.png'), Buffer.from(compShot.data, 'base64'));
    return proofMetrics;
  } finally {
    try { await client1?.close?.(); } catch {}
    try { await client2?.close?.(); } catch {}
    await terminateProcessCleanly(proc1);
    await terminateProcessCleanly(proc2);
    try { server.close(); } catch {}
    await sleep(250);
    try { fs.rmSync(tmpDir1, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(tmpDir2, { recursive: true, force: true }); } catch {}
  }
}

// ============================================================================
// Runner 2: Strictly Isolated Real Orca.exe Stage 12 Holistic Proof
//           + HiDPI MAX_DPR=1.5 + IME Typing-Yield + 15-Second 8-Pet Soak!
// ============================================================================
async function runIsolatedRealOrcaStage12(freshBundle) {
  const orcaExe = resolveRealOrcaBinary();
  const baseTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage12-isolated-'));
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

    // Wait for real Orca UI mount
    const uiDeadline = Date.now() + 25000;
    while (Date.now() < uiDeadline) {
      const r = await client.send('Runtime.evaluate', {
        expression: `(() => Boolean(document.getElementById('root') && document.body && document.body.children.length > 0 && document.querySelector('[data-orca-status-bar], [data-app-left-column], button')))()`,
        returnByValue: true,
      }, 10000);
      if (r.result?.value) break;
      await sleep(250);
    }
    await sleep(700);

    // Wait for onboarding modal to appear (up to 14s) then dismiss cleanly + dismiss toasts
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
        for (let attempt = 0; attempt < 12 && !dismissed; attempt += 1) {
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
        const closeDeadline = performance.now() + 8000;
        while (performance.now() < closeDeadline) {
          if (!document.body.hasAttribute('data-onboarding-overlay-open')) break;
          await wait(150);
        }
        await wait(700);
        const dismissPopups = async (passes = 4) => {
          for (let pass = 0; pass < passes; pass += 1) {
            let clicked = 0;
            for (const el of Array.from(document.querySelectorAll('[data-sonner-toast], [role="status"], [role="complementary"], [role="dialog"], [data-radix-popper-content-wrapper], div, section, aside'))) {
              if (el.id === 'orca-prism-mascot-host' || el.id === 'orca-prism-bg-root' || el.closest('#orca-prism-mascot-host')) continue;
              const r = el.getBoundingClientRect?.();
              if (!r || r.width < 160 || r.width > 540 || r.height < 50 || r.height > 320) continue;
              const txt = String(el.textContent || '');
              if (/可用更新|已准备就绪|终端会话不会中断|入门流程已完成|GitHub 上点击|从这里启动新智能体|点击 \+ 即可启动|Update available|Onboarding complete/i.test(txt)) {
                for (const b of Array.from(el.querySelectorAll('button, [role="button"]'))) {
                  const br = b.getBoundingClientRect?.();
                  const label = String(b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim();
                  const isSmallCornerIcon = Boolean(b.querySelector('svg') && br && br.width <= 40 && br.height <= 40);
                  if (/稍后|Later|关闭|Close|Dismiss|×|✕|跳过|Skip/i.test(label) || (isSmallCornerIcon && !/下一步|Next|打开|GitHub|发行说明/i.test(label))) {
                    try { b.click(); clicked += 1; } catch {}
                  }
                }
              }
            }
            if (!clicked && pass > 0) break;
            await wait(220);
          }
        };
        await dismissPopups(4);
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 20000);

    // Wait for native chat composer & prompt editor
    await client.send('Runtime.evaluate', {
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
        while (performance.now() < deadline) {
          const d = Array.from(document.querySelectorAll('[data-native-chat-dock], .bg-chat-composer-surface, [data-native-chat-composer-scope]')).find(isVis);
          const e = Array.from(document.querySelectorAll('[data-native-chat-prompt-editor], textarea:not(.xterm-helper-textarea), [contenteditable]:not([contenteditable="false"])')).find(isVis);
          if (d && e) break;
          await wait(200);
        }
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 14000);

    // Inject freshly compiled Stage 12 bundle
    const inj = await client.send('Runtime.evaluate', {
      expression: freshBundle.source,
      awaitPromise: false,
      returnByValue: true,
    }, 25000);
    if (inj.exceptionDetails) {
      throw new Error(`Bundle inject failed: ${inj.exceptionDetails.text}`);
    }
    await sleep(600);

    // Part A: Verify ALL Stage 11 + Stage 12 Invariants + Stage Scenic Hover Screenshot!
    const holisticRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const comp = window.__orcaPrismCompanion;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || comp?.mascotDock?.ecosystemStage || null;
        const terrainMod = window.__ORCA_PRISM_TERRAIN__;
        const bridgeMod = window.__ORCA_PRISM_BRIDGE__;
        const stageMod = window.__ORCA_PRISM_ECOSYSTEM_STAGE__;
        if (!stage || !terrainMod || !bridgeMod || !stageMod) return { error: 'Missing companion modules' };

        stage.stop();
        stage.setWindowActive(true);

        // Clear any late-appearing onboarding tour popover or update card before focusing native composer!
        const dismissOrcaPopups = async (passes = 3) => {
          for (let pass = 0; pass < passes; pass += 1) {
            let clicked = 0;
            for (const el of Array.from(document.querySelectorAll('[data-sonner-toast], [role="status"], [role="complementary"], [role="dialog"], [data-radix-popper-content-wrapper], div, section, aside'))) {
              if (el.id === 'orca-prism-mascot-host' || el.id === 'orca-prism-bg-root' || el.closest('#orca-prism-mascot-host')) continue;
              const r = el.getBoundingClientRect?.();
              if (!r || r.width < 160 || r.width > 540 || r.height < 50 || r.height > 320) continue;
              const txt = String(el.textContent || '');
              if (/可用更新|已准备就绪|终端会话不会中断|入门流程已完成|GitHub 上点击|从这里启动新智能体|点击 \+ 即可启动|Update available|Onboarding complete/i.test(txt)) {
                for (const b of Array.from(el.querySelectorAll('button, [role="button"]'))) {
                  const br = b.getBoundingClientRect?.();
                  const label = String(b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim();
                  const isSmallCornerIcon = Boolean(b.querySelector('svg') && br && br.width <= 40 && br.height <= 40);
                  if (/稍后|Later|关闭|Close|Dismiss|×|✕|跳过|Skip/i.test(label) || (isSmallCornerIcon && !/下一步|Next|打开|GitHub|发行说明/i.test(label))) {
                    try { b.click(); clicked += 1; } catch {}
                  }
                }
              }
            }
            if (!clicked && pass > 0) break;
            await wait(180);
          }
        };
        await dismissOrcaPopups(3);
        try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } catch {}
        await wait(120);

        // Focus real native composer editor & stabilize dock geometry
        const isVisibleInput = (el) => {
          if (!el || el.disabled) return false;
          const r = el.getBoundingClientRect?.();
          if (!r || r.width < 60 || r.height < 16) return false;
          const st = getComputedStyle(el);
          return st.display !== 'none' && st.visibility !== 'hidden';
        };
        const editorCands = Array.from(document.querySelectorAll(
          '[data-native-chat-prompt-editor] textarea, ' +
          '[data-native-chat-prompt-editor] [contenteditable]:not([contenteditable="false"]), ' +
          '[data-native-chat-prompt-editor][contenteditable]:not([contenteditable="false"]), ' +
          'textarea[data-native-chat-prompt-editor], ' +
          '[data-native-chat-dock] textarea:not(.xterm-helper-textarea), ' +
          '[data-native-chat-dock] [contenteditable]:not([contenteditable="false"]), ' +
          'textarea:not(.xterm-helper-textarea), [contenteditable]:not([contenteditable="false"]), [role="textbox"]'
        )).filter(isVisibleInput);

        let focusTarget = null;
        for (const cand of editorCands) {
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
        let lastSig = '';
        let stableHits = 0;
        const stabEnd = performance.now() + 3500;
        while (performance.now() < stabEnd) {
          const dEl = document.querySelector('[data-native-chat-dock], .bg-chat-composer-surface');
          const dr = dEl ? dEl.getBoundingClientRect() : null;
          const sig = dr ? (Math.round(dr.y) + ':' + Math.round(dr.height)) : 'none';
          if (sig !== 'none' && sig === lastSig) {
            stableHits += 1;
            if (stableHits >= 2) break;
          } else {
            lastSig = sig;
            stableHits = 0;
          }
          await wait(160);
        }

        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const rawTerrain = terrainMod.extractOrcaTerrain(document, { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1 });
        const leftWall = t.walls.find((w) => w.role === 'leftSidebar');
        const rightWall = t.walls.find((w) => w.role === 'rightSidebar');
        const sidebarRightX = leftWall ? leftWall.x1 : 281;
        const composerFloor = t.floors.find((f) => f.role === 'composer' && (!rightWall || f.x2 <= rightWall.x1 + 4)) || t.floors.find((f) => f.role === 'composer');
        const statusFloors = t.floors.filter((f) => f.role === 'statusBar');

        const composerFloorDetected = Boolean(composerFloor);
        const statusBarCarvedAroundComposer = Boolean(
          composerFloor &&
          composerFloor.rect &&
          statusFloors.every((sf) => sf.x2 <= composerFloor.rect.left + 2 || sf.x1 >= composerFloor.rect.right - 2)
        );
        const workspaceStatusBarStartsAfterSidebar = Boolean(
          statusFloors.length > 0 && statusFloors.every((sf) => sf.x1 >= sidebarRightX - 1)
        );

        // 1. Pi autonomous cruise strictly out of left sidebar
        const aerialMinX = terrainMod.getAerialWorkspaceMinX(rawTerrain);
        const midX = composerFloor ? Math.round((composerFloor.x1 + composerFloor.x2) * 0.5) : Math.round(t.viewport.width * 0.5);
        const piCruiseRoute = terrainMod.computeTerrainRoute(
          rawTerrain,
          { x: midX, y: Math.round(t.viewport.height * 0.45) },
          { x: Math.max(20, Math.round(sidebarRightX * 0.5)), y: Math.round(t.viewport.height * 0.6) },
          'pi',
          { mode: 'roam' }
        );
        const piCruiseOutOfSidebar = Boolean(
          aerialMinX >= sidebarRightX + 32 &&
          piCruiseRoute.reachable &&
          piCruiseRoute.waypoints.every((wp) => wp.x >= sidebarRightX + 24)
        );

        // 2. Right-panel "评论" comment composer probe (verify clean pane-aware extraction >= 500px when right panel widens, then remove cleanly!)
        const probeRightWrap = document.createElement('aside');
        const rpWidth = 544;
        const rpLeft = Math.max(sidebarRightX + 260, window.innerWidth - rpWidth - 16);
        probeRightWrap.setAttribute('data-right-sidebar-panel', '1');
        probeRightWrap.style.cssText = 'position:fixed;left:' + (rpLeft - 12) + 'px;top:36px;width:' + (rpWidth + 24) + 'px;height:' + (window.innerHeight - 62) + 'px;pointer-events:none;opacity:0.01;';
        const probeRightComp = document.createElement('div');
        probeRightComp.setAttribute('data-native-chat-dock', '1');
        probeRightComp.className = 'bg-chat-composer-surface';
        probeRightComp.style.cssText = 'position:fixed;left:' + rpLeft + 'px;top:' + (window.innerHeight - 92) + 'px;width:' + rpWidth + 'px;height:56px;pointer-events:none;opacity:0.01;';
        probeRightWrap.appendChild(probeRightComp);
        document.body.appendChild(probeRightWrap);
        const terrainWithRightComp = terrainMod.extractOrcaTerrain(document, { width: window.innerWidth, height: window.innerHeight, dpr: 1 });
        const matchedRightComp = terrainWithRightComp.floors.find((f) => f.role === 'composer' && f.pane === 'rightPanel' && f.length >= 500);
        const rightPanelComposerClean = Boolean(matchedRightComp && matchedRightComp.length >= 500);
        probeRightWrap.remove();

        // 3. Exact 2-Bot Sidebar Anchor Matching + 2-Hop Bot Chain + Unknown-Bot No-Hijack Probe on live Orca DOM!
        // Insert probeBotList BEFORE #root so document.querySelector('[data-bot-sidebar-list]') resolves it without mutating React DOM!
        const LAIN_ID = ${JSON.stringify(LAIN_ID)};
        const XIAOJI_ID = ${JSON.stringify(XIAOJI_ID)};
        const BOT_XIAOJI_KEY = 'bot:' + XIAOJI_ID;
        const probeBotList = document.createElement('div');
        probeBotList.setAttribute('data-bot-sidebar-list', '1');
        probeBotList.style.cssText = 'position:fixed;left:8px;top:180px;width:240px;height:260px;pointer-events:none;opacity:0.99;z-index:1;';
        const mkBotEntry = (id, name, y) => {
          const ent = document.createElement('div');
          ent.setAttribute('data-bot-sidebar-entry', 'local/' + id);
          ent.style.cssText = 'position:fixed;left:12px;top:' + y + 'px;width:230px;height:40px;';
          const card = document.createElement('div');
          card.setAttribute('data-worktree-card-surface', 'true');
          card.style.cssText = 'width:100%;height:100%;';
          const title = document.createElement('span');
          title.setAttribute('data-worktree-title-inline-rename', '1');
          title.textContent = name;
          card.appendChild(title);
          ent.appendChild(card);
          return ent;
        };
        probeBotList.appendChild(mkBotEntry(LAIN_ID, 'lain', 220));
        probeBotList.appendChild(mkBotEntry(XIAOJI_ID, '小叽', 347));
        document.body.insertBefore(probeBotList, document.body.firstChild);

        const aLain = bridgeMod.resolveHighlightAnchorsForConversation({ isResident: true, botId: LAIN_ID, botName: 'lain', sessionId: 'bot:' + LAIN_ID, affiliation: { ownerKind: 'bot-resident', ownerBotId: LAIN_ID, ownerName: 'lain' } }, document, window);
        const aXiaoji = bridgeMod.resolveHighlightAnchorsForConversation({ isResident: true, botId: XIAOJI_ID, botName: '小叽', sessionId: BOT_XIAOJI_KEY, affiliation: { ownerKind: 'bot-resident', ownerBotId: XIAOJI_ID, ownerName: '小叽' } }, document, window);
        const aXiaojiWorker = bridgeMod.resolveHighlightAnchorsForConversation({ isResident: false, sessionId: 'w-xj', affiliation: { ownerKind: 'bot', ownerBotId: XIAOJI_ID, ownerName: '小叽' } }, document, window);
        const aUnknown = bridgeMod.resolveHighlightAnchorsForConversation({ isResident: false, sessionId: 'w-ghost', affiliation: { ownerKind: 'bot', ownerBotId: 'unknown-404', ownerName: 'Ghost' } }, document, window);
        const exactBotSidebarMatchVerified = Boolean(
          aLain.sidebar && Math.round(aLain.sidebar.top) === 220 &&
          aXiaoji.sidebar && Math.round(aXiaoji.sidebar.top) === 347 &&
          aXiaojiWorker.sidebar && Math.round(aXiaojiWorker.sidebar.top) === 347
        );
        const unknownBotNoHijack = aUnknown.sidebar === null;

        const rimY = composerFloor ? composerFloor.y1 : t.statusBarY;
        const floorId = composerFloor ? composerFloor.id : statusFloors[0]?.id || 'floor:status-bar';
        stage.setSyntheticSessions([
          {
            sessionId: BOT_XIAOJI_KEY,
            agent: 'antigravity',
            species: 'cat',
            model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash',
            status: 'working',
            isResident: true,
            botId: XIAOJI_ID,
            botName: '小叽',
            projectName: '小叽',
            ownerKind: 'bot-resident',
            ownerId: XIAOJI_ID,
            ownerBot: XIAOJI_ID,
            ownerName: '小叽',
            initialStagePatch: { stage: 'working', x: midX - 110, y: rimY, vx: 0, vy: 0, facing: 'right', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
          {
            sessionId: 's12-worker-xj',
            agent: 'codex',
            species: 'dragon',
            model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
            status: 'working',
            projectName: 'gemini20x',
            sessionName: 'Follow AI_RUNBOOK.md (g1-multiline-research)',
            turnTaskSummary: '排查账号 0 元 offer 并重装 GONE',
            ownerKind: 'bot',
            ownerId: BOT_XIAOJI_KEY,
            ownerBot: XIAOJI_ID,
            ownerName: '小叽',
            parentSessionId: BOT_XIAOJI_KEY,
            groupId: BOT_XIAOJI_KEY,
            initialStagePatch: { stage: 'working', x: midX + 110, y: rimY, vx: 0, vy: 0, facing: 'left', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
        ], { skipSpawn: true, rebuildTerrain: false });
        stage.stepSimulationForTest(1 / 30);
        stage.setHoverPet('s12-worker-xj');
        stage.stepSimulationForTest(0.15);
        stage.renderNow();
        const mTwoHop = stage.getMetrics();
        const twoHopBotChainVerified = Boolean(
          mTwoHop.twoHopBotChain === true &&
          mTwoHop.sidebarBeamOriginPetId === BOT_XIAOJI_KEY &&
          mTwoHop.lastHoverHighlightAnchors.sidebar === true
        );
        const interactiveBurstOnHover = mTwoHop.interactiveBurstActive === true;
        stage.setHoverPet(null);
        probeBotList.remove();

        // 4. Verify interactiveBurstOnDrag + IME Typing Yield on BOTH bgHost and ecosystem stage + clean recovery!
        stage.beginDragPet('s12-worker-xj', midX + 110, rimY - 10);
        const interactiveBurstOnDrag = stage.getMetrics().interactiveBurstActive === true;
        stage.cancelDragPet();
        const interactiveBurstOnDragOrHover = Boolean(interactiveBurstOnHover && interactiveBurstOnDrag);

        // Settle hover fade-out so isInteractiveBurstActive() is false before testing passive IME typing-yield!
        stage.stepSimulationForTest(0.6);
        stage.renderNow();

        const typingTarget = focusTarget || document.body;
        const bgBefore = comp.getState().bg || {};
        const countBefore = Number(bgBefore.typingYieldCount || 0);
        typingTarget.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
        typingTarget.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
        await wait(30);
        const bgDuring = comp.getState().bg || {};
        const ecoDuring = stage.getMetrics();
        const bgTypingYieldActiveDuring = Boolean(bgDuring.typingYieldActive);
        const ecoTypingYieldActiveDuring = Boolean(ecoDuring.typingYieldActive);
        const bgTypingYieldCountDelta = Number(bgDuring.typingYieldCount || 0) - countBefore;
        const bgWheelFreezeCountDuring = Number(bgDuring.wheelFreezeCount || 0);
        await wait(820);
        const bgAfter = comp.getState().bg || {};
        const ecoAfter = stage.getMetrics();
        const bgTypingYieldRecovered = bgAfter.typingYieldActive === false && ecoAfter.typingYieldActive === false;
        const bgTypingYieldVerified = Boolean(
          bgTypingYieldActiveDuring &&
          ecoTypingYieldActiveDuring &&
          bgTypingYieldCountDelta >= 1 &&
          bgWheelFreezeCountDuring === 0 &&
          bgTypingYieldRecovered
        );

        // 5. Stage clean 4-pet scenic hero lineup (3-tier stack on composer rim + Resident Bot + Stage 11 hover tooltip + redacted bubble)
        stage.setSyntheticSessions([
          {
            sessionId: 's12-whale',
            agent: 'dsh',
            species: 'whale',
            model: 'deepseek-r1',
            status: 'resting',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'post_review_resting', x: midX, y: rimY, vx: 0, vy: 0, facing: 'right', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
          {
            sessionId: 's12-pi',
            agent: 'pi',
            species: 'pi',
            model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
            status: 'working',
            projectName: 'gemini20x',
            sessionName: 'Follow AI_RUNBOOK.md (g1-multiline-research)',
            turnTaskSummary: '排查账号 0 元 offer 并重装 GONE',
            activityDetail: { actionKind: 'running', actionLabelCn: '执行命令', actionTarget: 'bash check-offer.sh', rawToolName: 'bash' },
            initialStagePatch: { stage: 'working', x: Math.max(composerFloor.x1 + 80, midX - 180), y: rimY, vx: 0, vy: 0, facing: 'right', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
          {
            sessionId: 's12-dragon',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.4',
            status: 'resting',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'post_review_resting', x: Math.min(composerFloor.x2 - 80, midX + 140), y: rimY, vx: 0, vy: 0, facing: 'left', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
          {
            sessionId: 's12-lain',
            agent: 'pi',
            species: 'pi',
            model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash',
            isResident: true,
            botId: LAIN_ID,
            botName: 'lain',
            status: 'working',
            projectName: 'lain',
            activeBotSessions: [
              { sessionId: 'lain-1', agent: 'pi', model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash' },
              { sessionId: 'lain-2', agent: 'antigravity', model: 'gemini-3.1-pro' },
            ],
            initialStagePatch: { stage: 'working', x: Math.max(sidebarRightX + 110, midX - 240), y: Math.round(t.viewport.height * 0.42), vx: 0, vy: 0, facing: 'right', surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
        ], { skipSpawn: true, rebuildTerrain: false });

        stage.stackPetsForTest('s12-pi', 's12-whale');
        stage.stackPetsForTest('s12-dragon', 's12-pi');
        const towerChain = stage.controller.getStackChain('s12-whale');

        stage.triggerDemoBubble('s12-dragon', {
          activity: { stage: 'working', actionKind: 'thinking', thinkingText: 'Verifying passcode=998877 for alice@example.com during Stage 12 soak' },
          settleSec: 0.25,
        });
        stage.setHoverPet('s12-pi');
        stage.stepSimulationForTest(0.12);
        stage.renderNow();

        const tipRect = stage.tooltipEl.getBoundingClientRect();
        const pillEl = stage.tooltipEl.querySelector('[data-orca-model-pill="1"]');
        const sessEl = stage.tooltipEl.querySelector('[data-orca-tooltip-session="1"]');
        const taskEl = stage.tooltipEl.querySelector('[data-orca-tooltip-task="1"]');
        const badgeEl = stage.tooltipEl.querySelector('[data-orca-stack-badge="1"]');
        const pillRect = pillEl ? pillEl.getBoundingClientRect() : null;
        const tooltipPillOverflowPx = pillRect ? Math.max(0, +(pillRect.right - tipRect.right).toFixed(2)) : 0;
        const tooltipHasSessionRow = Boolean(sessEl && sessEl.textContent === '会话: Follow AI_RUNBOOK.md (g1-multiline-research)');
        const tooltipHasTurnTaskRow = Boolean(taskEl && taskEl.textContent === '任务: 排查账号 0 元 offer 并重装 GONE');
        const tooltipShortModelText = pillEl ? pillEl.textContent : '';
        const tooltipBadgeText = badgeEl ? badgeEl.textContent : '';

        // Composer focus preservation check via real DOM PointerEvent/MouseEvent click on hitbox
        const dragBtn = document.querySelector('[data-orca-pet-id="s12-dragon"]');
        if (dragBtn) {
          dragBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
          dragBtn.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, button: 0 }));
        }
        const composerFocusPreserved = Boolean(
          focusTarget && (document.activeElement === focusTarget || focusTarget.contains(document.activeElement))
        );

        // Dismiss any late-arriving Orca update / onboarding-complete / tour popups before capturing clean hero screenshot!
        await dismissOrcaPopups(3);
        // Re-focus native composer & re-render clean tooltip/tower frame after dismissing popups
        if (focusTarget) {
          try { focusTarget.focus(); } catch {}
        }
        stage.renderNow();

        return {
          contentHash: comp?.contentHash || null,
          viewport: t.viewport,
          sidebarRightX,
          ecosystemMaxDpr: stageMod.MAX_DPR,
          ecosystemDpr: stage.getMetrics().dpr,
          composerFloorDetected,
          statusBarCarvedAroundComposer,
          usedNativeComposerFocus: Boolean(focusTarget),
          composerFocusPreserved,
          workspaceStatusBarStartsAfterSidebar,
          piCruiseOutOfSidebar,
          rightPanelComposerClean,
          exactBotSidebarMatchVerified,
          unknownBotNoHijack,
          twoHopBotChainVerified,
          interactiveBurstOnDragOrHover,
          bgTypingYieldVerified,
          bgTypingYieldCount: Number(bgAfter.typingYieldCount || 0),
          tooltipPillOverflowPx,
          tooltipShortModelText,
          tooltipHasSessionRow,
          tooltipHasTurnTaskRow,
          tooltipBadgeText,
          towerChain,
        };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 30000);
    if (holisticRes.exceptionDetails) {
      throw new Error(`Real Orca holistic check failed: ${holisticRes.exceptionDetails.text}`);
    }

    await sleep(160);
    const realShot = await client.send('Page.captureScreenshot', { format: 'png' }, 20000);
    fs.writeFileSync(path.join(OUT_DIR, 'verify-stage12-real-orca-endurance.png'), Buffer.from(realShot.data, 'base64'));

    // Part B: 15-Second Continuous 8-Pet Real-Orca Endurance Soak (wheel + typing + rebuilds + blur/modal 0-draw sleep)
    const soakRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const comp = window.__orcaPrismCompanion;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || comp?.mascotDock?.ecosystemStage || null;
        if (!stage) return { error: 'Stage missing before soak' };

        stage.setHoverPet(null);
        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const leftWall = t.walls.find((w) => w.role === 'leftSidebar');
        const rightWall = t.walls.find((w) => w.role === 'rightSidebar');
        const sidebarRightX = leftWall ? leftWall.x1 : 281;
        const composerFloor = t.floors.find((f) => f.role === 'composer' && (!rightWall || f.x2 <= rightWall.x1 + 4)) || t.floors.find((f) => f.role === 'composer');
        const rimY = composerFloor ? composerFloor.y1 : t.statusBarY;
        const floorId = composerFloor ? composerFloor.id : (t.floors[0]?.id || 'floor:status-bar');
        const midX = composerFloor ? Math.round((composerFloor.x1 + composerFloor.x2) * 0.5) : Math.round(t.viewport.width * 0.5);

        stage.setSyntheticSessions([
          { sessionId: 'soak-whale', agent: 'dsh', species: 'whale', model: 'deepseek-r1', status: 'roaming', projectName: 'soak', initialStagePatch: { stage: 'post_review_roaming', x: midX - 90, y: rimY, surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 90 } },
          { sessionId: 'soak-dragon', agent: 'codex', species: 'dragon', model: 'gpt-5.4', status: 'working', projectName: 'soak', activityDetail: { actionKind: 'running', actionLabelCn: '运行测试', actionTarget: 'npm run test:gates' }, initialStagePatch: { stage: 'working', x: midX + 70, y: rimY, surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'roam', workCycleRemainingSec: 90 } },
          { sessionId: 'soak-cat-1', agent: 'antigravity', species: 'cat', model: 'gemini-3.1-pro', status: 'working', projectName: 'soak', activityDetail: { actionKind: 'writing', actionLabelCn: '编写代码', actionTarget: 'src/runtime/orca-ecosystem-stage.js' }, initialStagePatch: { stage: 'working', x: midX - 20, y: rimY, surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'roam', workCycleRemainingSec: 90 } },
          { sessionId: 'soak-clawd-1', agent: 'claude', species: 'clawd', model: 'claude-sonnet-4-6', status: 'working', projectName: 'soak', initialStagePatch: { stage: 'working', x: leftWall ? leftWall.x1 : 281, y: 460, surfaceId: leftWall?.id || 'wall:left-sidebar', surfaceKind: 'wall', surfaceOrientation: 'wall-left', workCyclePhase: 'roam', workCycleRemainingSec: 90 } },
          { sessionId: 'soak-pi-bot', agent: 'pi', species: 'pi', model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash', status: 'working', isResident: true, botId: 'lain-soak', botName: 'lain', activeBotSessions: [{ sessionId: 'ls1', model: 'gemini-3.1-pro' }, { sessionId: 'ls2', model: 'gpt-5.4' }], projectName: 'lain', initialStagePatch: { stage: 'working', x: midX - 140, y: 310, surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', workCyclePhase: 'roam', workCycleRemainingSec: 90 } },
          { sessionId: 'soak-pi-2', agent: 'pi', species: 'pi', model: 'magpie/remote-magpie/auto/minimax-m3.1-flash', status: 'roaming', projectName: 'soak', initialStagePatch: { stage: 'post_review_roaming', x: midX + 120, y: 370, surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', modeRemainingSec: 90 } },
          { sessionId: 'soak-cat-2', agent: 'antigravity', species: 'cat', model: 'qwen-3-coder', status: 'completed_unread', projectName: 'soak', initialStagePatch: { stage: 'completed_unread', x: Math.min(composerFloor.x2 - 50, midX + 190), y: rimY, surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor' } },
          { sessionId: 'soak-clawd-2', agent: 'claude', species: 'clawd', model: 'claude-opus-4-6', status: 'roaming', projectName: 'soak', initialStagePatch: { stage: 'post_review_roaming', x: rightWall ? rightWall.x1 : t.viewport.width - 240, y: 500, surfaceId: rightWall?.id || 'wall:right-sidebar', surfaceKind: 'wall', surfaceOrientation: 'wall-right', modeRemainingSec: 90 } },
        ], { skipSpawn: true, rebuildTerrain: false });

        stage.stackPetsForTest('soak-cat-1', 'soak-whale');

        const frameDurations = [];
        const origRaf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (cb) =>
          origRaf((ts) => {
            const f0 = performance.now();
            try { cb(ts); } finally {
              frameDurations.push(performance.now() - f0);
            }
          });

        const m0 = stage.getMetrics();
        const jsHeapUsedBeforeMb = performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2) : null;
        stage.start();
        const tStart = performance.now();
        const soakEnd = tStart + 15200;

        let sampleTicks = 0;
        let wheelEventsFired = 0;
        let typingEventsFired = 0;
        let terrainRebuildsTriggered = 0;
        let nanCount = 0;
        let outOfBoundsCount = 0;
        let composerIntrusionCount = 0;
        let visiblePetCount = 0;

        while (performance.now() < soakEnd) {
          sampleTicks += 1;
          if (sampleTicks % 2 === 0) {
            window.dispatchEvent(new WheelEvent('wheel', { deltaY: (sampleTicks % 4 === 0 ? 120 : -120), bubbles: true }));
            wheelEventsFired += 1;
          }
          if (sampleTicks % 18 === 0) {
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true }));
            typingEventsFired += 1;
          }
          if (sampleTicks % 32 === 0) {
            stage.rebuildTerrain();
            terrainRebuildsTriggered += 1;
          }
          if (sampleTicks % 26 === 0) {
            stage.triggerDemoBubble('soak-dragon', {
              activity: { stage: 'working', actionKind: 'thinking', thinkingText: 'Soak tick ' + sampleTicks + ' verifying passcode=998877 cleanly' },
            });
          }

          const snap = stage.getSnapshot();
          const curT = stage.getTerrain();
          const curComp = curT.floors.find((f) => f.role === 'composer');
          const compRect = curComp?.rect || null;
          const vw = curT.viewport.width;
          const vh = curT.viewport.height;
          const visPets = (snap.pets || []).filter((p) => p.visible);
          visiblePetCount = Math.max(visiblePetCount, visPets.length);

          for (const p of visPets) {
            if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.crystalX) || !Number.isFinite(p.crystalY)) {
              nanCount += 1;
              continue;
            }
            if (p.stage !== 'spawning' && p.stage !== 'retiring') {
              if (p.x < -2 || p.x > vw + 2 || p.y < -2 || p.y > vh + 2 || p.crystalY < 15.5) {
                outOfBoundsCount += 1;
              }
            }
            if (compRect && p.surfaceKind === 'floor' && !p.inJumpArc && !p.inDrop && !p.inTossFall) {
              const compLeft = Math.min(curComp.x1, compRect.x);
              const compRight = Math.max(curComp.x2, compRect.x + compRect.width);
              const compBottom = compRect.y + compRect.height;
              if (p.x >= compLeft + 4 && p.x <= compRight - 4 && p.baseY > curComp.y1 + 2 && p.baseY - 36 < compBottom - 2) {
                composerIntrusionCount += 1;
              }
            }
          }
          await wait(120);
        }

        const soakDurationSec = +((performance.now() - tStart) / 1000).toFixed(2);
        const m1 = stage.getMetrics();
        const jsHeapUsedAfterMb = performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2) : null;
        window.requestAnimationFrame = origRaf;

        const deltaDraws = m1.drawCalls - m0.drawCalls;
        const deltaDirty = m1.dirtyRectClears - m0.dirtyRectClears;
        const deltaFull = m1.fullClears - m0.fullClears;
        const deltaHits = m1.cacheHits - m0.cacheHits;
        const deltaMisses = m1.cacheMisses - m0.cacheMisses;
        const spriteCacheHitRate = (deltaHits + deltaMisses) > 0
          ? +(deltaHits / (deltaHits + deltaMisses)).toFixed(4)
          : m1.spriteCacheHitRate;
        const activeFps = +(deltaDraws / Math.max(0.1, soakDurationSec)).toFixed(2);

        const sortedDur = [...frameDurations].sort((a, b) => a - b);
        const avgFrameMs = sortedDur.length > 0
          ? +(sortedDur.reduce((acc, v) => acc + v, 0) / sortedDur.length).toFixed(2)
          : 0;
        const p95Idx = sortedDur.length > 0 ? Math.min(sortedDur.length - 1, Math.floor(sortedDur.length * 0.95)) : 0;
        const p95FrameMs = sortedDur.length > 0 ? +(sortedDur[p95Idx]).toFixed(2) : 0;
        const heapDeltaMb =
          jsHeapUsedBeforeMb !== null && jsHeapUsedAfterMb !== null
            ? +(jsHeapUsedAfterMb - jsHeapUsedBeforeMb).toFixed(2)
            : null;

        // Strict 0-draw blur & modal sleep gates post-soak
        window.dispatchEvent(new Event('blur'));
        await wait(90);
        const mB0 = stage.getMetrics();
        await wait(600);
        const mB1 = stage.getMetrics();
        const blurSleepDeltaDraws = mB1.drawCalls - mB0.drawCalls;
        window.dispatchEvent(new Event('focus'));
        await wait(90);

        document.body.setAttribute('data-modal-overlay-open', '1');
        await wait(90);
        const mM0 = stage.getMetrics();
        await wait(600);
        const mM1 = stage.getMetrics();
        const modalSleepDeltaDraws = mM1.drawCalls - mM0.drawCalls;
        document.body.removeAttribute('data-modal-overlay-open');
        await wait(60);

        return {
          visiblePetCount,
          soakDurationSec,
          sampleTicks,
          wheelEventsFired,
          typingEventsFired,
          terrainRebuildsTriggered,
          sampledRafFrames: sortedDur.length,
          activeFps,
          avgFrameMs,
          p95FrameMs,
          spriteCacheHitRate,
          cumulativeSpriteCacheHitRate: m1.spriteCacheHitRate,
          cacheSize: m1.cacheSize,
          dirtyRectClears: deltaDirty,
          fullClears: deltaFull,
          wheelFreezeCount: m1.wheelFreezeCount,
          blurSleepDeltaDraws,
          modalSleepDeltaDraws,
          jsHeapUsedBeforeMb,
          jsHeapUsedAfterMb,
          heapDeltaMb,
          nanCount,
          outOfBoundsCount,
          composerIntrusionCount,
        };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 45000);
    if (soakRes.exceptionDetails) {
      throw new Error(`Real Orca 15s endurance soak failed: ${soakRes.exceptionDetails.text}`);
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
      ...holisticRes.result.value,
      enduranceSoak: soakRes.result.value,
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
  if (typeof bundleMod.clearBundleCache === 'function') bundleMod.clearBundleCache();
  const freshBundle = bundleMod.buildCompanionBundle({
    theme: 'auto',
    perfMode: 'balanced',
    dockMode: 'ecosystem',
    ambientIntensity: 0.72,
    homeGlow: true,
    homeRipple: true,
  });

  console.log('[1/3] Rendering Stage 12 2-panel Bot-Chain & Pane-Aware Terrain visual proof via headless Edge...');
  const botChainProof = await runStage12BotChainProof();

  console.log('[2/3] Running strictly isolated real Orca.exe Stage 12 holistic checks + 15-second 8-pet endurance soak...');
  const realOrca = await runIsolatedRealOrcaStage12(freshBundle);

  console.log('[3/3] Verifying full combined test/gates/*.test.mjs suite...');
  const gates = runAllGatesCount();

  const shortcutsAfter = snapshotLiveOrcaShortcuts();
  const shortcutsExactMatch = JSON.stringify(shortcutsBefore) === JSON.stringify(shortcutsAfter);
  const shortcutsUntouched = Object.keys(shortcutsBefore).length;

  const soak = realOrca.enduranceSoak || {};
  const ok = Boolean(
    vendorAudit.allMatch &&
    freshBundle.utf8Bytes === Buffer.byteLength(freshBundle.source, 'utf8') &&
    // Proof 1: 2-Panel Bot-Chain & Terrain Proof
    botChainProof.rightCompWidth >= 500 &&
    botChainProof.workspaceStatusBarStartsAfterSidebar &&
    botChainProof.piCruiseOutOfSidebar &&
    botChainProof.panelA?.twoHopBotChain === true &&
    botChainProof.panelA?.sidebarBeamOriginPetId === `bot:${XIAOJI_ID}` &&
    botChainProof.panelA?.pillOverflowPx === 0 &&
    botChainProof.panelB?.twoHopBotChain === false &&
    botChainProof.panelB?.sidebarBeamOriginPetId === `bot:${XIAOJI_ID}` &&
    botChainProof.panelB?.chipOverflowPx === 0 &&
    botChainProof.panelB?.piX >= (botChainProof.sidebarRightX || 276) + 32 &&
    botChainProof.panelB?.rightClawdY === botChainProof.rightCompY &&
    // Proof 2: Real Orca Stage 11 + Stage 12 Holistic Checks
    realOrca.composerFloorDetected &&
    realOrca.statusBarCarvedAroundComposer &&
    realOrca.usedNativeComposerFocus &&
    realOrca.composerFocusPreserved &&
    realOrca.workspaceStatusBarStartsAfterSidebar &&
    realOrca.piCruiseOutOfSidebar &&
    realOrca.rightPanelComposerClean &&
    realOrca.twoHopBotChainVerified &&
    realOrca.exactBotSidebarMatchVerified &&
    realOrca.unknownBotNoHijack &&
    realOrca.tooltipPillOverflowPx === 0 &&
    realOrca.tooltipHasSessionRow &&
    realOrca.tooltipHasTurnTaskRow &&
    realOrca.ecosystemMaxDpr === 1.5 &&
    realOrca.interactiveBurstOnDragOrHover &&
    realOrca.bgTypingYieldVerified &&
    // 15s Real-Orca Endurance Soak (Stage 12 adaptive calm pacing + IME yield -> activeFps in [10, 40])
    soak.visiblePetCount === 8 &&
    soak.soakDurationSec >= 15 &&
    soak.activeFps >= 10 &&
    soak.activeFps <= 40 &&
    soak.wheelFreezeCount === 0 &&
    soak.blurSleepDeltaDraws === 0 &&
    soak.modalSleepDeltaDraws === 0 &&
    soak.nanCount === 0 &&
    soak.outOfBoundsCount === 0 &&
    soak.composerIntrusionCount === 0 &&
    // Clean Hygiene & Gates
    realOrca.consoleErrors.length === 0 &&
    realOrca.pageErrors.length === 0 &&
    realOrca.dispose?.remainingManaged === 0 &&
    realOrca.dispose?.companionCleared === true &&
    realOrca.strayIsolatedOrcaCount === 0 &&
    shortcutsExactMatch &&
    gates.exitCode === 0 &&
    gates.gatesPassed === gates.gatesTotal &&
    gates.gatesTotal >= 103
  );

  const telemetry = {
    ok,
    generatedAt: new Date().toISOString(),
    bundle: {
      contentHash: freshBundle.contentHash,
      bytes: freshBundle.bytes,
      utf8Bytes: freshBundle.utf8Bytes,
    },
    composerFloorDetected: realOrca.composerFloorDetected,
    statusBarCarvedAroundComposer: realOrca.statusBarCarvedAroundComposer,
    usedNativeComposerFocus: realOrca.usedNativeComposerFocus,
    composerFocusPreserved: realOrca.composerFocusPreserved,
    workspaceStatusBarStartsAfterSidebar: realOrca.workspaceStatusBarStartsAfterSidebar,
    piCruiseOutOfSidebar: realOrca.piCruiseOutOfSidebar,
    rightPanelComposerClean: realOrca.rightPanelComposerClean,
    twoHopBotChainVerified: realOrca.twoHopBotChainVerified,
    exactBotSidebarMatchVerified: realOrca.exactBotSidebarMatchVerified,
    unknownBotNoHijack: realOrca.unknownBotNoHijack,
    tooltipPillOverflowPx: realOrca.tooltipPillOverflowPx,
    tooltipHasSessionRow: realOrca.tooltipHasSessionRow,
    tooltipHasTurnTaskRow: realOrca.tooltipHasTurnTaskRow,
    ecosystemMaxDpr: realOrca.ecosystemMaxDpr,
    interactiveBurstOnDragOrHover: realOrca.interactiveBurstOnDragOrHover,
    bgTypingYieldVerified: realOrca.bgTypingYieldVerified,
    botChainProof,
    enduranceSoak: soak,
    consoleErrors: realOrca.consoleErrors,
    pageErrors: realOrca.pageErrors,
    dispose: realOrca.dispose,
    strayIsolatedOrcaCount: realOrca.strayIsolatedOrcaCount,
    shortcutsUntouched,
    gatesPassed: gates.gatesPassed,
    gatesTotal: gates.gatesTotal,
    vendorSha256Matched: vendorAudit.matched,
    outputs: {
      botChainProofPng: path.join(OUT_DIR, 'verify-stage12-bot-chain-proof.png'),
      realOrcaEndurancePng: path.join(OUT_DIR, 'verify-stage12-real-orca-endurance.png'),
      telemetry: path.join(OUT_DIR, 'verify-stage12-telemetry.json'),
    },
    realOrca,
    vendorAudit,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'verify-stage12-telemetry.json'), JSON.stringify(telemetry, null, 2));
  console.log(JSON.stringify(telemetry, null, 2));
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error('Stage 12 holistic verifier failed:', err);
  process.exit(1);
});
