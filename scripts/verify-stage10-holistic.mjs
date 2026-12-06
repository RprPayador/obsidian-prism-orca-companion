#!/usr/bin/env node
// Stage 10 Master Holistic Verifier:
//   1. R16 P2-4 Dedicated `crystal-light` (#F4F7FB) Visual Proof (4-tier rim stack, #0F172A drop indicator,
//      Stage 10 thinking bubble word-wrap + secret redaction, Resident Bot lain + mini crystals, live DOM hover tooltip stack badge).
//   2. Strictly Isolated Real Orca.exe Holistic Checks (composer rim, sidebar divider exclusion, shallow tab-bar exclusion,
//      top-edge & left-sidebar crystal clamping, Whale 0.0px rim dip, heavy Dragon/Whale composer step-up, tooltip stack badge & drag hints)
//      + 15-Second Continuous 8-Pet Real-Orca Endurance Soak!
// Pure Node + strict ADR-002 CDP (Page.* / Runtime.* / Target.* ONLY — ZERO Input.* anywhere!).
// STRICTLY isolated — NEVER touches the owner's live running Orca.exe or live Orca.lnk shortcuts!
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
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

function measureBundleStatCache() {
  const cfg = {
    theme: 'auto',
    perfMode: 'balanced',
    dockMode: 'ecosystem',
    ambientIntensity: 0.72,
    homeGlow: true,
    homeRipple: true,
  };
  if (typeof bundleMod.clearBundleCache === 'function') bundleMod.clearBundleCache();
  const t0 = performance.now();
  const cold = bundleMod.buildCompanionBundle(cfg);
  const coldMs = +(performance.now() - t0).toFixed(3);

  const warmSamples = [];
  let warm = null;
  for (let i = 0; i < 5; i += 1) {
    const tw0 = performance.now();
    warm = bundleMod.buildCompanionBundle(cfg);
    warmSamples.push(performance.now() - tw0);
  }
  const warmAvgMs = +(warmSamples.reduce((a, b) => a + b, 0) / warmSamples.length).toFixed(3);
  const speedupRatio = warmAvgMs > 0 ? +(coldMs / warmAvgMs).toFixed(2) : 999;
  const stats = typeof bundleMod.getBundleCacheStats === 'function' ? bundleMod.getBundleCacheStats() : null;
  const exactUtf8 = Buffer.byteLength(cold.source, 'utf8');
  return {
    bundle: cold,
    utf8MatchesByteLength: cold.utf8Bytes === exactUtf8 && cold.bytes === exactUtf8,
    sameHashOnWarm: Boolean(warm && warm.contentHash === cold.contentHash),
    coldMs,
    warmAvgMs,
    speedupRatio,
    cacheStats: stats,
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

async function startCrystalLightServer() {
  const server = http.createServer((req, res) => {
    if (req.url === '/stage10-light') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        '<!doctype html><html data-orca-prism="1" data-orca-prism-theme="crystal-light"><head><meta charset="utf-8">' +
        '<title>Stage 10 Crystal-Light Holistic Proof</title></head>' +
        '<body style="margin:0;background:#F4F7FB;color:#0F172A;overflow:hidden;font-family:\'Segoe UI\',system-ui,-apple-system,sans-serif;"></body></html>'
      );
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
    '--window-size=1600,960',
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
// Runner 1: R16 P2-4 Dedicated `crystal-light` (#F4F7FB) Holistic Visual Proof
//   Captures output/verify-stage10-crystal-light-holistic.png via Page.captureScreenshot
//   showing BOTH full Canvas2D ecosystem + real live DOM hover tooltip on #F4F7FB!
// ============================================================================
async function runCrystalLightVisualProof() {
  const edgeExe = findEdgeBinary();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage10-light-'));
  const { server, port } = await startCrystalLightServer();
  let proc = null;
  let client = null;
  try {
    const launched = await launchHeadlessEdge(edgeExe, tmpDir, `http://127.0.0.1:${port}/stage10-light`);
    proc = launched.proc;
    const target = await waitForPageTarget(launched.cdpPort, '/stage10-light');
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

    const setupRes = await client.send('Runtime.evaluate', {
      expression: `(() => {
        document.body.replaceChildren();
        const vw = Math.round(window.innerWidth || 1600);
        const vh = Math.round(window.innerHeight || 960);
        const statusTop = vh - 26;
        const composerTop = vh - 160;
        const leftW = 264;
        const rightW = 276;
        const rightLeft = vw - rightW;
        const compLeft = leftW + 76;
        const compW = Math.max(460, rightLeft - leftW - 152);

        const mk = (tag, css, text) => {
          const el = document.createElement(tag);
          if (css) el.style.cssText = css;
          if (text) el.textContent = text;
          return el;
        };

        // Crisp Crystal-Light (#F4F7FB) Orca workspace shell (0 innerHTML, pure DOM APIs!)
        const shell = mk('div', 'position:fixed;inset:0;width:' + vw + 'px;height:' + vh + 'px;background:radial-gradient(ellipse at 54% 72%, rgba(59,130,246,0.10) 0%, rgba(147,197,253,0.06) 36%, #F4F7FB 72%);');
        shell.id = 'root';

        // Left Sidebar
        const leftAside = mk('aside', 'position:fixed;left:0;top:0;width:' + leftW + 'px;height:' + statusTop + 'px;background:#E8EEF6;border-right:1px solid #D1DDEC;box-sizing:border-box;padding:14px 12px;color:#0F172A;');
        leftAside.setAttribute('data-app-left-column', '1');
        leftAside.appendChild(mk('div', 'font-weight:700;font-size:13px;color:#0F172A;margin-bottom:10px;', 'Orca · Crystal-Light'));
        const botCard = mk('div', 'padding:10px;border-radius:10px;background:#FFFFFF;border:1px solid #D1DDEC;margin-bottom:12px;box-shadow:0 2px 8px rgba(15,23,42,0.05);');
        botCard.appendChild(mk('div', 'font-size:11px;font-weight:700;color:#2563EB;margin-bottom:4px;', 'Bots · 常驻队友'));
        botCard.appendChild(mk('div', 'font-size:12px;font-weight:600;color:#0F172A;', 'lain · DeepSeek-R1 (3 active)'));
        leftAside.appendChild(botCard);
        const projCard = mk('div', 'padding:10px;border-radius:10px;background:rgba(255,255,255,0.78);border:1px solid #D5DFEE;');
        projCard.appendChild(mk('div', 'font-size:11px;font-weight:700;color:#475569;margin-bottom:6px;', '项目 · obsidian-prism-orca'));
        projCard.appendChild(mk('div', 'font-size:12px;color:#0F172A;padding:4px 6px;border-radius:6px;background:#DBEAFE;font-weight:600;', 'Claude Chat · Stage 10'));
        leftAside.appendChild(projCard);

        // Top Tab Bar with Stage 10 Crystal-Light Verification Header
        const tabBar = mk('div', 'position:fixed;left:' + leftW + 'px;top:0;width:' + (vw - leftW) + 'px;height:40px;background:#E6EDF7;border-bottom:1px solid #D1DDEC;display:flex;align-items:center;justify-content:space-between;padding:0 16px;box-sizing:border-box;');
        tabBar.setAttribute('data-tab-group-strip-id', 'g1');
        tabBar.className = 'bg-tab-bar';
        const tabPill = mk('div', 'padding:5px 12px;border-radius:8px;background:#FFFFFF;border:1px solid #CBD5E1;font-size:12px;font-weight:700;color:#0F172A;box-shadow:inset 0 -2px 0 #2563EB;', 'Stage 10 · Crystal-Light (#F4F7FB) Holistic Proof');
        const specPill = mk('div', 'font-family:Consolas,monospace;font-size:11px;font-weight:600;color:#334155;', '4-Tier Rim Stack | #0F172A Drop Indicator | Bubble Wrap+Redaction | Resident Bot lain | Tooltip Badge');
        tabBar.append(tabPill, specPill);

        // Right Sidebar
        const rightAside = mk('aside', 'position:fixed;left:' + rightLeft + 'px;top:40px;width:' + rightW + 'px;height:' + (statusTop - 40) + 'px;background:#ECF1F9;border-left:1px solid #D1DDEC;box-sizing:border-box;padding:14px 12px;color:#334155;');
        rightAside.setAttribute('data-right-sidebar-panel', '1');
        rightAside.appendChild(mk('div', 'font-size:12px;font-weight:700;color:#0F172A;margin-bottom:8px;', '工作区文件'));
        for (const fn of ['orca-terrain-physics.js', 'orca-model-insignia.js', 'orca-comic-bubbles.js', 'orca-ecosystem-stage.js', 'orca-lifecycle-fsm.js']) {
          rightAside.appendChild(mk('div', 'font-family:Consolas,monospace;font-size:11px;padding:4px 6px;color:#334155;', '  ' + fn));
        }

        // Chat Root + Floating Light-Mode Composer Card
        const chatRoot = mk('div', 'position:fixed;left:' + leftW + 'px;top:40px;width:' + (rightLeft - leftW) + 'px;height:' + (statusTop - 40) + 'px;');
        chatRoot.setAttribute('data-native-chat-root', 'true');
        const headingWrap = mk('div', 'position:absolute;left:24px;top:18px;padding:10px 14px;border-radius:10px;background:rgba(255,255,255,0.72);border:1px solid #D5DFEE;max-width:460px;');
        headingWrap.appendChild(mk('div', 'font-size:13px;font-weight:700;color:#0F172A;', 'Crystal-Light (#F4F7FB) 视觉可读性综合验收'));
        headingWrap.appendChild(mk('div', 'font-size:11.5px;color:#475569;margin-top:3px;', '左: 4层叠叠乐 + 悬停卡片  ·  右上: Resident Bot lain + 思考气泡(***脱敏)  ·  右: #0F172A 亮色落点指示器'));
        chatRoot.appendChild(headingWrap);

        const composer = mk('div', 'position:fixed;left:' + compLeft + 'px;top:' + composerTop + 'px;width:' + compW + 'px;height:120px;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:16px;box-shadow:0 8px 24px rgba(15,23,42,0.08);box-sizing:border-box;padding:16px 18px;display:flex;flex-direction:column;justify-content:space-between;');
        composer.setAttribute('data-native-chat-dock', '1');
        composer.className = 'bg-chat-composer-surface';
        const promptBox = mk('div', 'font-size:14px;color:#64748B;', '随心输入，@ 引用文件，/ 使用命令');
        promptBox.setAttribute('data-native-chat-prompt-editor', 'true');
        const compFoot = mk('div', 'display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#475569;');
        compFoot.appendChild(mk('span', '', '+   @   /'));
        compFoot.appendChild(mk('span', 'padding:4px 10px;border-radius:999px;background:#2563EB;color:#FFFFFF;font-weight:700;font-size:11px;', 'Send'));
        composer.append(promptBox, compFoot);
        chatRoot.appendChild(composer);

        // Status Bar
        const statusBar = mk('footer', 'position:fixed;left:0;top:' + statusTop + 'px;width:' + vw + 'px;height:26px;background:#E4ECF7;border-top:1px solid #D1DDEC;display:flex;align-items:center;justify-content:space-between;padding:0 14px;box-sizing:border-box;font-size:11px;color:#475569;');
        statusBar.setAttribute('data-orca-status-bar', '1');
        statusBar.appendChild(mk('span', '', 'Obsidian Prism Companion · crystal-light (#F4F7FB)'));
        statusBar.appendChild(mk('span', 'font-family:Consolas,monospace;', 'Stage 10 Holistic Verification'));

        shell.append(leftAside, rightAside, tabBar, chatRoot, statusBar);
        document.body.appendChild(shell);

        const host = document.createElement('div');
        host.id = 'orca-prism-mascot-host';
        document.body.appendChild(host);

        const stage = window.__ORCA_PRISM_ECOSYSTEM_STAGE__.mountOrcaEcosystemStage({
          host,
          document,
          window,
          theme: 'crystal-light',
          autoStart: false,
          enableLiveBridge: false,
          seed: 10101,
          maxVisiblePets: 10,
          terrainPhysics: window.__ORCA_PRISM_TERRAIN__,
          lifecycleMod: window.__ORCA_PRISM_LIFECYCLE__,
          insignia: window.__ORCA_PRISM_MODEL_INSIGNIA__,
          behaviorDirectorMod: window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__,
          comicBubblesMod: window.__ORCA_PRISM_COMIC_BUBBLES__,
          dualRig: window.__agDualMascotRig,
          piRig: window.__piHummingbirdRig,
          faithful32: window.PRISM_FAITHFUL_32PX,
        });

        const terrainMod = window.__ORCA_PRISM_TERRAIN__;
        const ctrl = stage.controller;
        const t = stage.getTerrain();
        const compFloor = t.floors.find((f) => f.role === 'composer');
        const rimY = compFloor.y1;
        const towerX = Math.round(compFloor.x1 + 210);
        const dropTargetX = Math.round(compFloor.x2 - 140);
        const lainX = Math.round(compFloor.x2 - 210);
        const lainY = Math.round(rimY - 265);

        stage.setSyntheticSessions([
          // 1-4: Full 4-tier 叠叠乐 tower on left-center of composer rim (Whale -> Dragon -> Cat -> Pi)
          {
            sessionId: 'cl-whale',
            agent: 'dsh',
            species: 'whale',
            model: 'deepseek-r1',
            status: 'roaming',
            projectName: 'obsidian-prism-orca',
            taskSummary: '4-Tier 叠叠乐底座承托校验',
            initialStagePatch: { stage: 'post_review_roaming', x: towerX - 30, y: rimY, vx: 0, vy: 0, facing: 'right', surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
          {
            sessionId: 'cl-dragon',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.4',
            status: 'working',
            projectName: 'obsidian-prism-orca',
            taskSummary: '校验亮色主题卡片对比度与叠层徽章',
            activityDetail: { actionKind: 'writing', actionLabelCn: '修改代码', actionTarget: 'src/runtime/orca-ecosystem-stage.js', rawToolName: 'edit_file' },
            initialStagePatch: { stage: 'working', x: towerX + 40, y: rimY, vx: 0, vy: 0, facing: 'left', surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
          {
            sessionId: 'cl-cat',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            status: 'working',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'working', x: towerX + 100, y: rimY, vx: 0, vy: 0, facing: 'right', surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
          {
            sessionId: 'cl-pi',
            agent: 'pi',
            species: 'pi',
            model: 'claude-opus-4-6',
            status: 'resting',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'post_review_resting', x: towerX + 150, y: rimY, vx: 0, vy: 0, facing: 'left', surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
          // 5: Resident Bot 'lain' (Pi + DeepSeek sapphire crystal + 3 satellite minis + Stage 10 redacted thinking bubble!)
          {
            sessionId: 'cl-lain',
            agent: 'pi',
            species: 'pi',
            model: 'deepseek-r1',
            isResident: true,
            botName: 'lain',
            projectName: 'lain',
            status: 'working',
            activeBotSessions: [
              { sessionId: 'lain-s1', model: 'claude-opus-4-6', agent: 'claude' },
              { sessionId: 'lain-s2', model: 'gpt-5.4', agent: 'codex' },
              { sessionId: 'lain-s3', model: 'gemini-3.1-pro', agent: 'antigravity' },
            ],
            activityDetail: {
              actionKind: 'thinking',
              actionLabelCn: '深度推理',
              thinkingText: 'Checking password is secretToken9988 for ops@orca.dev cleanly in crystal-light mode',
            },
            initialStagePatch: { stage: 'working', x: lainX, y: lainY, vx: 0, vy: 0, facing: 'left', surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
          // 6-7: Target Clawd on right of composer rim + actively dragged Cat hovering above it to display crisp #0F172A light-mode drawStackDropIndicator!
          {
            sessionId: 'cl-clawd',
            agent: 'claude',
            species: 'clawd',
            model: 'claude-opus-4-6',
            status: 'resting',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'post_review_resting', x: dropTargetX, y: rimY, vx: 0, vy: 0, facing: 'left', surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
          {
            sessionId: 'cl-drag-cat',
            agent: 'antigravity',
            species: 'cat',
            model: 'grok-3',
            status: 'working',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'working', x: dropTargetX - 80, y: rimY, vx: 0, vy: 0, facing: 'right', surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
        ], { skipSpawn: true, rebuildTerrain: false });

        // First walk Whale 1.0s along composer rim and verify maxDipBelowRim === 0!
        const whaleWalk = terrainMod.computeTerrainRoute(
          terrainMod.extractOrcaTerrain(document, { width: vw, height: vh, dpr: 1 }),
          { x: towerX - 30, y: rimY, surfaceId: compFloor.id },
          { x: towerX, y: rimY, surfaceId: compFloor.id },
          'whale',
          { mode: 'roam' }
        );
        ctrl.stagePetForVerification('cl-whale', { route: whaleWalk });
        let maxWhaleDipBelowRim = 0;
        for (let i = 0; i < 45; i += 1) {
          stage.stepSimulationForTest(1 / 30);
          const w = ctrl.getPet('cl-whale');
          const dip = Math.max(0, w.baseY - rimY);
          if (dip > maxWhaleDipBelowRim) maxWhaleDipBelowRim = dip;
        }
        ctrl.stagePetForVerification('cl-whale', { x: towerX, y: rimY, vx: 0, vy: 0, route: null, stage: 'post_review_resting', modeRemainingSec: 60 });

        // Build full 4-tier tower: Whale -> Dragon -> Cat -> Pi
        stage.stackPetsForTest('cl-dragon', 'cl-whale');
        stage.stackPetsForTest('cl-cat', 'cl-dragon');
        stage.stackPetsForTest('cl-pi', 'cl-cat');

        // Warm springs onto alternating L/R/L/R positions cleanly
        for (let i = 0; i < 10; i += 1) stage.stepSimulationForTest(1 / 30);

        // Trigger Stage 10 thinking bubble on Resident Bot 'lain' (goes through natural-language secret redaction + word-boundary wrap!)
        stage.triggerDemoBubble('cl-lain', {
          activity: {
            stage: 'working',
            actionKind: 'thinking',
            thinkingText: 'Checking password is secretToken9988 for ops@orca.dev cleanly in crystal-light mode',
          },
          settleSec: 0.25,
        });

        // Start drag on cl-drag-cat hovering right above cl-clawd to display crisp #0F172A light-mode drawStackDropIndicator!
        stage.beginDragPet('cl-drag-cat', dropTargetX - 24, rimY - 46);
        let dropPreview = null;
        for (let di = 0; di < 8; di += 1) {
          dropPreview = stage.moveDragPet('cl-drag-cat', dropTargetX, rimY - 56, 0.033);
          stage.stepSimulationForTest(1 / 30);
        }

        // Now open live DOM hover tooltip on tier-2 Dragon (shows '叠叠乐 · 第 2/4 层' + '可拖拽拆层 · 双击全塔波浪跳' on #F4F7FB!)
        stage.setHoverPet('cl-dragon');
        stage.renderNow();

        const snap = stage.getSnapshot();
        const whl = snap.pets.find((p) => p.sessionId === 'cl-whale');
        const drg = snap.pets.find((p) => p.sessionId === 'cl-dragon');
        const cat = snap.pets.find((p) => p.sessionId === 'cl-cat');
        const pi = snap.pets.find((p) => p.sessionId === 'cl-pi');
        const crystalAlternatingOk =
          (whl.crystalX - whl.x) < -10 &&
          (drg.crystalX - drg.x) > 10 &&
          (cat.crystalX - cat.x) < -10 &&
          (pi.crystalX - pi.x) > 10;

        const activeBubbles = stage.bubbleManager.getActiveBubbles();
        const lainBub = activeBubbles.find((b) => b.sessionId === 'cl-lain') || null;
        const bubText = lainBub ? String(lainBub.text || '') : '';
        const bubbleRedactedOk = Boolean(
          lainBub &&
          bubText.includes('***') &&
          !bubText.includes('secretToken9988') &&
          !bubText.includes('ops@orca.dev')
        );

        const tipBadgeEl = stage.tooltipEl.querySelector('[data-orca-stack-badge="1"]');
        const tipText = String(stage.tooltipEl.textContent || '');
        const tipVisible = stage.tooltipEl.style.display === 'block';

        return {
          theme: 'crystal-light',
          rimY,
          maxWhaleDipBelowRim: +maxWhaleDipBelowRim.toFixed(3),
          towerChain: ctrl.getStackChain('cl-whale'),
          crystalAlternatingOk,
          dropIndicatorKind: dropPreview?.kind || null,
          dropIndicatorTarget: dropPreview?.targetPetId || null,
          lainBubbleText: bubText,
          bubbleRedactedOk,
          tooltipVisible: tipVisible,
          tooltipBadgeText: tipBadgeEl ? tipBadgeEl.textContent : null,
          tooltipHasWaveHint: tipText.includes('可拖拽拆层 · 双击全塔波浪跳'),
          miniCrystalDraws: stage.getMetrics().miniCrystalDraws,
        };
      })()`,
      returnByValue: true,
    }, 25000);

    if (setupRes.exceptionDetails) {
      throw new Error(`Crystal-light scene error: ${JSON.stringify(setupRes.exceptionDetails)}`);
    }

    await sleep(120);
    const shot = await client.send('Page.captureScreenshot', { format: 'png' }, 20000);
    fs.writeFileSync(path.join(OUT_DIR, 'verify-stage10-crystal-light-holistic.png'), Buffer.from(shot.data, 'base64'));
    return setupRes.result.value;
  } finally {
    try { await client?.close?.(); } catch {}
    await terminateProcessCleanly(proc);
    try { server.close(); } catch {}
    await sleep(250);
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

// ============================================================================
// Runner 2: Strictly Isolated Real Orca.exe Stage 10 Holistic Verification + 15s 8-Pet Endurance Soak
//   Strict ADR-002 (Page.* / Runtime.* / Target.* ONLY — ZERO Input.* anywhere!)
// ============================================================================
async function runIsolatedRealOrcaStage10(freshBundle) {
  const orcaExe = resolveRealOrcaBinary();
  const baseTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage10-isolated-'));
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

    // Dismiss onboarding & update popups cleanly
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

    // Wait cleanly for real native chat composer & prompt editor to mount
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

    // Inject fresh Stage 10 companion bundle
    const inj = await client.send('Runtime.evaluate', {
      expression: freshBundle.source,
      awaitPromise: false,
      returnByValue: true,
    }, 25000);
    if (inj.exceptionDetails) {
      throw new Error(`Bundle inject failed: ${inj.exceptionDetails.text}`);
    }
    await sleep(600);

    // Part A: All Stage 10 Holistic Invariants + Stacked Tower + Live Open Hover Tooltip Screenshot!
    const holisticRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const comp = window.__orcaPrismCompanion;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || comp?.mascotDock?.ecosystemStage || null;
        const terrainMod = window.__ORCA_PRISM_TERRAIN__;
        if (!stage || !terrainMod) return { error: 'Stage or terrain module missing' };

        stage.stop();
        stage.setWindowActive(true);

        // Focus real native composer editor & let async auth banner stabilize dock geometry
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
        const stabEnd = performance.now() + 4000;
        while (performance.now() < stabEnd) {
          const dEl = document.querySelector('[data-native-chat-dock], .bg-chat-composer-surface');
          const dr = dEl ? dEl.getBoundingClientRect() : null;
          const sig = dr ? (Math.round(dr.y) + ':' + Math.round(dr.height)) : 'none';
          if (sig !== 'none' && sig === lastSig) {
            stableHits += 1;
            if (stableHits >= 2) break;
          } else {
            stableHits = 0;
            lastSig = sig;
          }
          await wait(350);
        }
        if (focusTarget) {
          try { focusTarget.focus(); } catch {}
        }
        const usedNativeComposerFocus = Boolean(focusTarget && document.activeElement === focusTarget);

        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const rawTerrain = terrainMod.extractOrcaTerrain(document, { width: t.viewport.width, height: t.viewport.height, dpr: t.viewport.dpr || 1 });
        const composerFloor = t.floors.find((f) => f.role === 'composer') || null;
        const statusFloors = t.floors.filter((f) => f.role === 'statusBar');
        const leftWall = t.walls.find((w) => w.id === 'wall:left-sidebar' || w.role === 'leftSidebar') || null;
        const sidebarRightX = leftWall ? leftWall.x1 : 260;

        // 1. composerFloorDetected & statusBarCarvedAroundComposer
        const composerFloorDetected = Boolean(composerFloor && composerFloor.rect && composerFloor.rect.width >= 200);
        let statusBarCarvedAroundComposer = false;
        let statusBarComposerOverlapPx = -1;
        if (composerFloor) {
          const compLeft = Math.min(composerFloor.x1, composerFloor.rect.x);
          const compRight = Math.max(composerFloor.x2, composerFloor.rect.x + composerFloor.rect.width);
          const compBottom = composerFloor.rect.y + composerFloor.rect.height;
          let maxOv = 0;
          for (const sf of statusFloors) {
            const ov = Math.max(0, Math.min(sf.x2, compRight) - Math.max(sf.x1, compLeft));
            if (ov > maxOv) maxOv = ov;
          }
          statusBarComposerOverlapPx = Math.round(maxOv);
          statusBarCarvedAroundComposer = (t.statusBarY - compBottom > 52) || maxOv === 0;
        }

        // 2. sidebarDividerExcluded: zero floor:hsplit-* inside left sidebar (x2 <= sidebarRightX + 6)
        const hsplitsInSidebar = t.floors.filter((f) => String(f.id || '').startsWith('floor:hsplit') && f.x2 <= sidebarRightX + 6);
        const sidebarDividerExcluded = hsplitsInSidebar.length === 0;

        // 3. shallowTabBarExcludedFromRoam: floor:tab-bar (y1 < 56) excluded from roamable floors & drop targets
        const roamableFloors = terrainMod.getRoamableFloors(rawTerrain);
        const roamHasShallowTop = roamableFloors.some((f) => f.y1 < 56);
        const midX = composerFloor ? Math.round((composerFloor.x1 + composerFloor.x2) * 0.5) : Math.round(t.viewport.width * 0.5);
        const dropBelowTop = terrainMod.findNearestFloorBelowPoint(rawTerrain, midX, 24);
        const shallowTabBarExcludedFromRoam = Boolean(!roamHasShallowTop && (!dropBelowTop || dropBelowTop.y1 >= 56));

        // 4. heavyComposerStepUpReachable: Dragon & Whale on carved flank can roam onto floor:composer-0
        let heavyComposerStepUpReachable = false;
        let dragonStepUpReachable = false;
        let whaleStepUpReachable = false;
        const leftStatusFlank = statusFloors.find((f) => composerFloor && f.x2 <= composerFloor.x1 + 30 && f.x2 - f.x1 >= 60) || statusFloors[0] || null;
        if (composerFloor && leftStatusFlank) {
          const fromPt = { x: Math.round(leftStatusFlank.x2 - 20), y: leftStatusFlank.y1, surfaceId: leftStatusFlank.id };
          const toPt = { x: Math.round(composerFloor.x1 + 120), y: composerFloor.y1, surfaceId: composerFloor.id };
          const rDrg = terrainMod.computeTerrainRoute(rawTerrain, fromPt, toPt, 'dragon', { mode: 'roam' });
          const rWhl = terrainMod.computeTerrainRoute(rawTerrain, fromPt, toPt, 'whale', { mode: 'roam' });
          dragonStepUpReachable = Boolean(rDrg.reachable && rDrg.waypoints?.some((w) => w.surfaceId === composerFloor.id));
          whaleStepUpReachable = Boolean(rWhl.reachable && rWhl.waypoints?.some((w) => w.surfaceId === composerFloor.id));
          heavyComposerStepUpReachable = dragonStepUpReachable && whaleStepUpReachable;
        }

        // 5. topEdgeCrystalClamped, leftSidebarCrystalNoBleed & whaleRimDipPx === 0
        const rimY = composerFloor ? composerFloor.y1 : t.statusBarY;
        const floorId = composerFloor ? composerFloor.id : statusFloors[0]?.id || 'floor:status-bar';
        stage.setSyntheticSessions([
          {
            sessionId: 's10-whale',
            agent: 'dsh',
            species: 'whale',
            model: 'deepseek-r1',
            status: 'roaming',
            projectName: 'obsidian-prism-orca',
            taskSummary: 'Composer 边缘零下沉底座',
            initialStagePatch: { stage: 'post_review_roaming', x: midX - 90, y: rimY, vx: 0, vy: 0, facing: 'right', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
          {
            sessionId: 's10-cat',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            status: 'working',
            projectName: 'obsidian-prism-orca',
            taskSummary: 'Stage 10 悬停徽章与交互提示验证',
            activityDetail: { actionKind: 'writing', actionLabelCn: '集成校验', actionTarget: 'src/runtime/orca-ecosystem-stage.js', rawToolName: 'edit_file' },
            initialStagePatch: { stage: 'working', x: Math.max(composerFloor.x1 + 80, midX - 180), y: rimY, vx: 0, vy: 0, facing: 'right', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
          {
            sessionId: 's10-dragon',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.4',
            status: 'resting',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'post_review_resting', x: Math.min(composerFloor.x2 - 80, midX + 140), y: rimY, vx: 0, vy: 0, facing: 'left', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
          {
            sessionId: 's10-pi-probe',
            agent: 'pi',
            species: 'pi',
            model: 'claude-opus-4-6',
            status: 'roaming',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'post_review_roaming', x: sidebarRightX, y: 340, vx: 0, vy: 0, facing: 'right', surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', modeRemainingSec: 60 },
          },
          {
            sessionId: 's10-top-probe',
            agent: 'antigravity',
            species: 'cat',
            model: 'grok-3',
            status: 'working',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'working', x: midX + 200, y: 36, vx: 0, vy: 0, facing: 'right', surfaceId: null, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
        ], { skipSpawn: true, rebuildTerrain: false });

        stage.stepSimulationForTest(1 / 30);
        stage.renderNow();

        const probeSnap = stage.getSnapshot();
        const topProbe = probeSnap.pets.find((p) => p.sessionId === 's10-top-probe');
        const piProbe = probeSnap.pets.find((p) => p.sessionId === 's10-pi-probe');
        const topEdgeCrystalY = topProbe ? +topProbe.crystalY.toFixed(1) : null;
        const leftSidebarCrystalX = piProbe ? +piProbe.crystalX.toFixed(1) : null;
        const topEdgeCrystalClamped = Boolean(topProbe && topProbe.crystalY >= 16);
        const leftSidebarCrystalNoBleed = Boolean(piProbe && piProbe.crystalX >= sidebarRightX + 14);

        // Walk Whale across composer rim (45px -> finishes cleanly within 2.1s!) and verify whaleRimDipPx === 0 + exact 0.0px arrival snap!
        stage.controller.stagePetForVerification('s10-whale', {
          stage: 'post_review_resting',
          modeRemainingSec: 60,
          x: midX - 45,
          y: rimY,
          vx: 0,
          vy: 0,
          surfaceId: floorId,
          surfaceKind: 'floor',
          surfaceOrientation: 'floor',
        });
        const whaleRoute = terrainMod.computeTerrainRoute(
          rawTerrain,
          { x: midX - 45, y: rimY, surfaceId: floorId },
          { x: midX, y: rimY, surfaceId: floorId },
          'whale',
          { mode: 'roam' }
        );
        stage.controller.stagePetForVerification('s10-whale', { route: whaleRoute });
        let whaleRimDipPx = 0;
        let whaleArrivalRimErrPx = null;
        for (let i = 0; i < 90; i += 1) {
          stage.stepSimulationForTest(1 / 30);
          const wp = stage.controller.getPet('s10-whale');
          const dip = Math.max(0, wp.baseY - rimY);
          if (dip > whaleRimDipPx) whaleRimDipPx = dip;
          if (whaleArrivalRimErrPx === null && wp.routeLength === 0 && Math.abs(wp.x - midX) <= 1.5) {
            whaleArrivalRimErrPx = +Math.abs(wp.baseY - rimY).toFixed(3);
            break;
          }
        }
        whaleRimDipPx = +whaleRimDipPx.toFixed(3);
        if (whaleArrivalRimErrPx === null) {
          whaleArrivalRimErrPx = +Math.abs(stage.controller.getPet('s10-whale').baseY - rimY).toFixed(3);
        }

        // Stage clean 4-pet scenic hero lineup (zero probe residue on top tab bar!)
        stage.setSyntheticSessions([
          {
            sessionId: 's10-whale',
            agent: 'dsh',
            species: 'whale',
            model: 'deepseek-r1',
            status: 'resting',
            projectName: 'obsidian-prism-orca',
            taskSummary: 'Composer 边缘零下沉底座',
            initialStagePatch: { stage: 'post_review_resting', x: midX, y: rimY, vx: 0, vy: 0, facing: 'right', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
          {
            sessionId: 's10-cat',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            status: 'working',
            projectName: 'obsidian-prism-orca',
            taskSummary: 'Stage 10 悬停徽章与交互提示验证',
            activityDetail: { actionKind: 'writing', actionLabelCn: '集成校验', actionTarget: 'src/runtime/orca-ecosystem-stage.js', rawToolName: 'edit_file' },
            initialStagePatch: { stage: 'working', x: Math.max(composerFloor.x1 + 80, midX - 180), y: rimY, vx: 0, vy: 0, facing: 'right', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
          {
            sessionId: 's10-dragon',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.4',
            status: 'resting',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'post_review_resting', x: Math.min(composerFloor.x2 - 80, midX + 140), y: rimY, vx: 0, vy: 0, facing: 'left', surfaceId: floorId, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 60 },
          },
          {
            sessionId: 's10-pi-probe',
            agent: 'pi',
            species: 'pi',
            model: 'claude-opus-4-6',
            status: 'working',
            projectName: 'obsidian-prism-orca',
            initialStagePatch: { stage: 'working', x: midX + 230, y: Math.max(t.tabBarY + 180, rimY - 210), vx: 0, vy: 0, facing: 'left', surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', workCyclePhase: 'pause', workCycleRemainingSec: 60 },
          },
        ], { skipSpawn: true, rebuildTerrain: false });
        stage.stepSimulationForTest(0.12);
        stage.renderNow();

        // Check unstacked tooltip first (must show drag hint & NO stack badge)
        stage.setHoverPet('s10-cat');
        const unstackedTipText = String(stage.tooltipEl.textContent || '');
        const unstackedTooltipOk = Boolean(
          unstackedTipText.includes('可拖拽抛投/叠叠乐') &&
          !stage.tooltipEl.querySelector('[data-orca-stack-badge="1"]')
        );
        stage.setHoverPet(null);

        // Real 16-step PointerEvent drag-drop to form 3-tier tower on composer rim (preserving native composer focus!)
        const catBtn = document.querySelector('[data-orca-pet-id="s10-cat"]');
        const dragonBtn = document.querySelector('[data-orca-pet-id="s10-dragon"]');
        let focusKeptAllDrags = !focusTarget || document.activeElement === focusTarget;

        async function realPointerDragTo(btn, targetX, targetY, pointerId) {
          const r = btn.getBoundingClientRect();
          const sx = Math.round(r.left + r.width * 0.5);
          const sy = Math.round(r.top + r.height * 0.5);
          btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: sx, clientY: sy }));
          btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId, pointerType: 'mouse', isPrimary: true, clientX: sx, clientY: sy }));
          for (let i = 1; i <= 16; i += 1) {
            const u = i / 16;
            const px = Math.round(sx + (targetX - sx) * u);
            const py = Math.round(sy + (targetY - sy) * u - Math.sin(u * Math.PI) * 40);
            window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId, pointerType: 'mouse', isPrimary: true, clientX: px, clientY: py }));
            stage.stepSimulationForTest(1 / 30);
            if (focusTarget && document.activeElement !== focusTarget) focusKeptAllDrags = false;
            await wait(8);
          }
          window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, buttons: 0, pointerId, pointerType: 'mouse', isPrimary: true, clientX: targetX, clientY: targetY }));
          stage.stepSimulationForTest(0.12);
          stage.renderNow();
        }

        const wPet = stage.controller.getPet('s10-whale');
        await realPointerDragTo(catBtn, Math.round(wPet.x), Math.round(wPet.y - 36), 61);
        const cPet = stage.controller.getPet('s10-cat');
        await realPointerDragTo(dragonBtn, Math.round(cPet.x), Math.round(cPet.y - 34), 62);

        const towerChain = stage.controller.getStackChain('s10-whale');
        // Settle crystals & open live hover tooltip on tier-2 Cat right beside the composer-rim tower!
        for (let i = 0; i < 8; i += 1) stage.stepSimulationForTest(1 / 30);
        stage.triggerDemoBubble('s10-pi-probe', {
          activity: {
            stage: 'working',
            actionKind: 'thinking',
            thinkingText: 'Validating token=sk-live-abc1234567890 cleanly during Stage 10 soak',
          },
          settleSec: 0.2,
        });
        stage.setHoverPet('s10-cat');
        stage.renderNow();

        const stackedTipEl = stage.tooltipEl;
        const badgeEl = stackedTipEl.querySelector('[data-orca-stack-badge="1"]');
        const stackedTipText = String(stackedTipEl.textContent || '');
        const tooltipShowsStackBadge = Boolean(badgeEl && badgeEl.textContent === '叠叠乐 · 第 2/3 层');
        const tooltipShowsDragHint = Boolean(unstackedTooltipOk && stackedTipText.includes('可拖拽拆层 · 双击全塔波浪跳'));
        const composerFocusPreserved = Boolean(usedNativeComposerFocus && focusKeptAllDrags && document.activeElement === focusTarget);

        // Dismiss any delayed bottom-right auto-update toast cleanly right before screenshot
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

        return {
          contentHash: comp.contentHash,
          viewport: t.viewport,
          sidebarRightX,
          composerFloorDetected,
          composerFloor: composerFloor ? { id: composerFloor.id, x1: composerFloor.x1, x2: composerFloor.x2, y1: composerFloor.y1, rect: composerFloor.rect } : null,
          statusBarCarvedAroundComposer,
          statusBarComposerOverlapPx,
          usedNativeComposerFocus,
          composerFocusPreserved,
          sidebarDividerExcluded,
          hsplitsInSidebarCount: hsplitsInSidebar.length,
          shallowTabBarExcludedFromRoam,
          topEdgeCrystalClamped,
          topEdgeCrystalY,
          leftSidebarCrystalNoBleed,
          leftSidebarCrystalX,
          whaleRimDipPx,
          whaleArrivalRimErrPx,
          heavyComposerStepUpReachable,
          dragonStepUpReachable,
          whaleStepUpReachable,
          towerChain,
          tooltipShowsStackBadge,
          tooltipBadgeText: badgeEl ? badgeEl.textContent : null,
          tooltipShowsDragHint,
          unstackedTooltipOk,
        };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 35000);

    if (holisticRes.exceptionDetails) {
      throw new Error(`Real Orca Stage 10 holistic probe failed: ${holisticRes.exceptionDetails.text}`);
    }

    // Capture hero Real-Orca screenshot with live hover tooltip open next to the composer-rim 3-tier tower!
    const shot = await client.send('Page.captureScreenshot', { format: 'png' }, 20000);
    fs.writeFileSync(path.join(OUT_DIR, 'verify-stage10-real-orca-endurance.png'), Buffer.from(shot.data, 'base64'));

    // Part B: 15-Second Continuous 8-Pet Real-Orca Endurance Soak!
    const soakRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const comp = window.__orcaPrismCompanion;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || comp?.mascotDock?.ecosystemStage || null;
        if (!stage) return { error: 'Stage missing for endurance soak' };

        stage.setHoverPet(null);
        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const compFloor = t.floors.find((f) => f.role === 'composer') || t.floors[0];
        const statusFloors = t.floors.filter((f) => f.role === 'statusBar');
        const statusLeft = statusFloors[0] || compFloor;
        const rightWall = t.walls.find((w) => w.role === 'rightSidebar') || t.walls[t.walls.length - 1];
        const midX = Math.round((compFloor.x1 + compFloor.x2) * 0.5);
        const vw = t.viewport.width;
        const vh = t.viewport.height;

        stage.updateConfig({ maxVisiblePets: 10 });
        stage.setSyntheticSessions([
          // 1-3: Autonomous roaming 3-tier tower on composer rim
          {
            sessionId: 'soak-whale',
            agent: 'dsh',
            species: 'whale',
            model: 'deepseek-r1',
            status: 'roaming',
            projectName: 'EnduranceSoak',
            initialStagePatch: { stage: 'post_review_roaming', x: Math.max(compFloor.x1 + 70, midX - 180), y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 90 },
          },
          {
            sessionId: 'soak-dragon',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.4',
            status: 'working',
            projectName: 'EnduranceSoak',
            initialStagePatch: { stage: 'working', x: midX - 110, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', workCycleRemainingSec: 90 },
          },
          {
            sessionId: 'soak-cat-top',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            status: 'working',
            projectName: 'EnduranceSoak',
            activityDetail: { actionKind: 'thinking', actionLabelCn: '长时耐力测试', thinkingText: 'Running 15s continuous real-Orca endurance soak with token=sk-live-secret0001 cleanly redacted' },
            initialStagePatch: { stage: 'working', x: midX - 40, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', workCycleRemainingSec: 90 },
          },
          // 4: Resident Bot with Big Crystal + 3 satellite minis
          {
            sessionId: 'soak-resident-lain',
            agent: 'pi',
            species: 'pi',
            model: 'deepseek-r1',
            isResident: true,
            botName: 'lain',
            status: 'working',
            projectName: 'lain',
            activeBotSessions: [
              { sessionId: 'ls1', model: 'claude-opus-4-6', agent: 'claude' },
              { sessionId: 'ls2', model: 'gpt-5.4', agent: 'codex' },
              { sessionId: 'ls3', model: 'gemini-3.1-pro', agent: 'antigravity' },
            ],
            initialStagePatch: { stage: 'working', x: midX + 180, y: Math.max(t.tabBarY + 140, compFloor.y1 - 210), surfaceKind: 'air', surfaceOrientation: 'air', workCycleRemainingSec: 90 },
          },
          // 5: Wall-climbing Clawd on right sidebar wall
          {
            sessionId: 'soak-clawd',
            agent: 'claude',
            species: 'clawd',
            model: 'claude-opus-4-6',
            status: 'roaming',
            projectName: 'EnduranceSoak',
            activityDetail: { actionKind: 'thinking', actionLabelCn: '监控性能', thinkingText: 'Monitoring dirty-rect clears, heap stability, and zero NaN coordinates across 15s soak' },
            initialStagePatch: {
              stage: 'post_review_roaming',
              x: rightWall ? rightWall.x1 : vw - 12,
              y: rightWall ? Math.round((rightWall.y1 + rightWall.y2) * 0.5) : 420,
              surfaceId: rightWall ? rightWall.id : null,
              surfaceKind: rightWall ? 'wall' : 'floor',
              surfaceOrientation: rightWall ? (rightWall.side === 'left' ? 'wall-left' : 'wall-right') : 'floor',
              modeRemainingSec: 90,
            },
          },
          // 6: Autonomous Cat crossing composer & bypassing tower
          {
            sessionId: 'soak-cat-cross',
            agent: 'antigravity',
            species: 'cat',
            model: 'grok-3',
            status: 'roaming',
            projectName: 'EnduranceSoak',
            initialStagePatch: { stage: 'post_review_roaming', x: Math.min(compFloor.x2 - 60, midX + 180), y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 90 },
          },
          // 7: Autonomous Dragon on carved flank (exercises heavy composer step-up / flank roam!)
          {
            sessionId: 'soak-dragon-flank',
            agent: 'codex',
            species: 'dragon',
            model: 'mistral-large-2',
            status: 'roaming',
            projectName: 'EnduranceSoak',
            initialStagePatch: { stage: 'post_review_roaming', x: Math.max(statusLeft.x1 + 40, statusLeft.x2 - 60), y: statusLeft.y1, surfaceId: statusLeft.id, surfaceKind: 'floor', surfaceOrientation: 'floor', modeRemainingSec: 90 },
          },
          // 8: Aerial Pi hummingbird
          {
            sessionId: 'soak-pi-air',
            agent: 'pi',
            species: 'pi',
            model: 'qwen-3',
            status: 'roaming',
            projectName: 'EnduranceSoak',
            initialStagePatch: { stage: 'post_review_roaming', x: midX - 220, y: Math.max(t.tabBarY + 120, compFloor.y1 - 240), surfaceKind: 'air', surfaceOrientation: 'air', modeRemainingSec: 90 },
          },
        ], { skipSpawn: true, rebuildTerrain: false });

        stage.stackPetsForTest('soak-dragon', 'soak-whale');
        stage.stackPetsForTest('soak-cat-top', 'soak-dragon');
        stage.triggerDemoBubble('soak-cat-top', {
          activity: { stage: 'working', actionKind: 'thinking', thinkingText: 'Running 15s continuous soak with token=sk-live-secret0001 redacted' },
          settleSec: 0.15,
        });
        stage.triggerDemoBubble('soak-clawd', {
          activity: { stage: 'working', actionKind: 'thinking', thinkingText: 'Monitoring dirty-rect efficiency and heap stability continuously' },
          settleSec: 0.15,
        });
        stage.stepSimulationForTest(1 / 30);

        const visiblePetCount = stage.getSnapshot().visiblePets.length;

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
        await wait(500); // Warm sprite LRU cache before 15s steady-state endurance soak

        const jsHeapUsedBeforeMb = performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2) : null;
        const m0 = stage.getMetrics();
        const tStart = performance.now();
        frameDurations.length = 0;

        let nanCount = 0;
        let outOfBoundsCount = 0;
        let composerIntrusionCount = 0;
        let sampleTicks = 0;
        let wheelEventsFired = 0;
        let terrainRebuildsTriggered = 0;

        const soakEnd = tStart + 15200; // >= 15.0s continuous live soak!
        let nextWheelAt = tStart + 180;
        let nextRebuildAt = tStart + 3500;
        let nextBubbleAt = tStart + 4200;

        while (performance.now() < soakEnd) {
          const now = performance.now();
          if (now >= nextWheelAt) {
            window.dispatchEvent(new WheelEvent('wheel', { deltaY: 90, bubbles: true, cancelable: true }));
            wheelEventsFired += 1;
            nextWheelAt = now + 200;
          }
          if (now >= nextRebuildAt) {
            stage.rebuildTerrain();
            terrainRebuildsTriggered += 1;
            nextRebuildAt = now + 3600;
          }
          if (now >= nextBubbleAt) {
            stage.triggerDemoBubble(terrainRebuildsTriggered % 2 === 0 ? 'soak-cat-top' : 'soak-clawd', {
              activity: { stage: 'working', actionKind: 'thinking', thinkingText: 'Soak heartbeat checking clean physics & zero composer overlap' },
              settleSec: 0.1,
            });
            nextBubbleAt = now + 4500;
          }

          const snap = stage.getSnapshot();
          const curComp = stage.getTerrain().floors.find((f) => f.role === 'composer') || compFloor;
          const compRect = curComp?.rect || null;
          sampleTicks += 1;
          const visPets = (snap.pets || []).filter((p) => p.visible);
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

        // Strict 0-FPS blur & modal sleep gates post-soak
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
  const bundleBench = measureBundleStatCache();
  const freshBundle = bundleBench.bundle;

  console.log('[1/3] Rendering Stage 10 dedicated crystal-light (#F4F7FB) holistic visual proof via headless Edge...');
  const crystalLightProof = await runCrystalLightVisualProof();

  console.log('[2/3] Running strictly isolated real Orca.exe holistic checks + 15-second 8-pet endurance soak...');
  const realOrca = await runIsolatedRealOrcaStage10(freshBundle);

  console.log('[3/3] Verifying full test/gates/*.test.mjs suite...');
  const gates = runAllGatesCount();

  const shortcutsAfter = snapshotLiveOrcaShortcuts();
  const shortcutsExactMatch = JSON.stringify(shortcutsBefore) === JSON.stringify(shortcutsAfter);
  const shortcutsUntouched = shortcutsExactMatch ? Object.keys(shortcutsAfter).length : 0;

  const soak = realOrca.enduranceSoak || {};
  const ok = Boolean(
    vendorAudit.allMatch &&
    bundleBench.utf8MatchesByteLength &&
    bundleBench.sameHashOnWarm &&
    // Proof 1: Crystal-Light Holistic Proof
    crystalLightProof.maxWhaleDipBelowRim === 0 &&
    crystalLightProof.towerChain?.length === 4 &&
    crystalLightProof.crystalAlternatingOk &&
    crystalLightProof.dropIndicatorKind === 'stack' &&
    crystalLightProof.bubbleRedactedOk &&
    crystalLightProof.tooltipVisible &&
    crystalLightProof.tooltipBadgeText === '叠叠乐 · 第 2/4 层' &&
    crystalLightProof.tooltipHasWaveHint &&
    // Proof 2: Real Orca Stage 10 Holistic Checks
    realOrca.composerFloorDetected &&
    realOrca.statusBarCarvedAroundComposer &&
    realOrca.usedNativeComposerFocus &&
    realOrca.composerFocusPreserved &&
    realOrca.sidebarDividerExcluded &&
    realOrca.shallowTabBarExcludedFromRoam &&
    realOrca.topEdgeCrystalClamped &&
    realOrca.leftSidebarCrystalNoBleed &&
    realOrca.whaleRimDipPx === 0 &&
    realOrca.whaleArrivalRimErrPx === 0 &&
    realOrca.heavyComposerStepUpReachable &&
    realOrca.tooltipShowsStackBadge &&
    realOrca.tooltipShowsDragHint &&
    realOrca.towerChain?.length === 3 &&
    // 15s Real-Orca Endurance Soak
    soak.visiblePetCount === 8 &&
    soak.soakDurationSec >= 15 &&
    soak.activeFps >= 15 &&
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
    gates.gatesTotal >= 94
  );

  const telemetry = {
    ok,
    generatedAt: new Date().toISOString(),
    bundle: {
      contentHash: freshBundle.contentHash,
      bytes: freshBundle.bytes,
      utf8Bytes: freshBundle.utf8Bytes,
    },
    bundleStatCacheSpeedup: {
      coldMs: bundleBench.coldMs,
      warmAvgMs: bundleBench.warmAvgMs,
      speedupRatio: bundleBench.speedupRatio,
      utf8MatchesByteLength: bundleBench.utf8MatchesByteLength,
      sameHashOnWarm: bundleBench.sameHashOnWarm,
      cacheStats: bundleBench.cacheStats,
    },
    composerFloorDetected: realOrca.composerFloorDetected,
    statusBarCarvedAroundComposer: realOrca.statusBarCarvedAroundComposer,
    usedNativeComposerFocus: realOrca.usedNativeComposerFocus,
    composerFocusPreserved: realOrca.composerFocusPreserved,
    sidebarDividerExcluded: realOrca.sidebarDividerExcluded,
    shallowTabBarExcludedFromRoam: realOrca.shallowTabBarExcludedFromRoam,
    topEdgeCrystalClamped: realOrca.topEdgeCrystalClamped,
    leftSidebarCrystalNoBleed: realOrca.leftSidebarCrystalNoBleed,
    whaleRimDipPx: realOrca.whaleRimDipPx,
    whaleArrivalRimErrPx: realOrca.whaleArrivalRimErrPx,
    heavyComposerStepUpReachable: realOrca.heavyComposerStepUpReachable,
    tooltipShowsStackBadge: realOrca.tooltipShowsStackBadge,
    tooltipShowsDragHint: realOrca.tooltipShowsDragHint,
    crystalLightProof,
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
      crystalLightHolistic: path.join(OUT_DIR, 'verify-stage10-crystal-light-holistic.png'),
      realOrcaEndurance: path.join(OUT_DIR, 'verify-stage10-real-orca-endurance.png'),
      telemetry: path.join(OUT_DIR, 'verify-stage10-telemetry.json'),
    },
    realOrca,
    vendorAudit,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'verify-stage10-telemetry.json'), JSON.stringify(telemetry, null, 2));
  console.log(JSON.stringify(telemetry, null, 2));
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error('Stage 10 holistic verifier failed:', err);
  process.exit(1);
});
