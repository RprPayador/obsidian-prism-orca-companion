#!/usr/bin/env node
// Stage 11 Visual & Telemetry Proof Verifier (Owner Live Feedback):
//   - Clean short model name (`MiniMax · minimax-m3.1-flash`, `DeepSeek · deepseek-v4.1-flash`)
//   - Zero right-edge model pill overflow (`pillOverflowPx === 0`) measured via live Chromium getBoundingClientRect()
//   - Explicit `会话:` row + concise current-turn `任务:` row across Dark & Crystal-Light themes
//   - Strictly isolated real Orca.exe (temp --user-data-dir, cleaned in finally, 0 stray processes, 2/2 shortcuts untouched)
//   - Pure Node + strict ADR-002 CDP (Page.* / Runtime.* / Target.* ONLY)
import crypto from 'node:crypto';
import fs from 'node:fs';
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

async function runStage11TooltipProof(freshBundle) {
  const orcaExe = resolveRealOrcaBinary();
  const baseTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage11-isolated-'));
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
  let payload = null;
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

    // Wait for Orca root UI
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

    // Wait for onboarding modal to appear (up to 14s) then dismiss cleanly + wait for close (matching verify-stage10-holistic.mjs!)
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
    }, 20000);

    // Wait for composer surface
    await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const deadline = performance.now() + 8000;
        while (performance.now() < deadline) {
          const d = document.querySelector('[data-native-chat-dock], .bg-chat-composer-surface, [data-native-chat-composer-scope]');
          if (d && d.getBoundingClientRect().width > 120) break;
          await wait(200);
        }
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 12000);

    // Inject fresh Stage 11 bundle
    const inj = await client.send('Runtime.evaluate', {
      expression: freshBundle.source,
      awaitPromise: false,
      returnByValue: true,
    }, 25000);
    if (inj.exceptionDetails) {
      throw new Error(`Bundle inject failed: ${inj.exceptionDetails.text}`);
    }
    await sleep(500);

    // Stage real pets, measure ALL 4 live tooltip variants (Dark + Light, Pi + Bot lain), & compose clean 2x2 showcase board on live Orca!
    const evalRes = await client.send('Runtime.evaluate', {
      expression: `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const comp = window.__orcaPrismCompanion;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || comp?.mascotDock?.ecosystemStage || null;
        if (!stage) return { error: 'Ecosystem stage missing' };

        stage.stop();
        stage.setWindowActive(true);
        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const compFloor = t.floors.find((f) => f.role === 'composer') || t.floors[0];
        const rimY = compFloor ? compFloor.y1 : t.statusBarY;
        const midX = compFloor ? Math.round((compFloor.x1 + compFloor.x2) * 0.5) : Math.round(t.viewport.width * 0.5);
        const floorId = compFloor ? compFloor.id : 'floor:status-bar';

        stage.setSyntheticSessions([
          {
            sessionId: 's11-pi',
            agent: 'pi',
            species: 'pi',
            model: 'magpie/remote-magpie/auto/minimax-m3.1-flash',
            status: 'working',
            projectName: 'gemini20x',
            sessionName: 'Follow AI_RUNBOOK.md (g1-multiline-research)',
            turnTaskSummary: '排查账号 0 元 offer 并重装 GONE',
            activityDetail: {
              actionKind: 'running',
              actionLabelCn: '执行命令',
              actionTarget: 'bash check-offer.sh --reinstall-gone',
              rawToolName: 'bash',
            },
            phaseInfo: { phase: 'working', subPhase: 'running' },
            initialStagePatch: {
              stage: 'working',
              x: midX - 110,
              y: rimY,
              vx: 0,
              vy: 0,
              facing: 'right',
              surfaceId: floorId,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              workCyclePhase: 'pause',
              workCycleRemainingSec: 60,
            },
          },
          {
            sessionId: 'bot:lain',
            agent: 'pi',
            species: 'pi',
            isResident: true,
            botId: 'lain',
            botName: 'lain',
            model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash',
            status: 'working',
            projectName: 'lain',
            sessionName: 'Resume Colab G4/L4 GPU pool polling',
            turnTaskSummary: '为什么无法在orca里更新claudecode，显示failed',
            activeBotSessions: [
              {
                sessionId: 'lain-chat-1',
                agent: 'pi',
                model: 'magpie/remote-magpie/auto/deepseek-v4.1-flash',
              },
            ],
            activityDetail: {
              actionKind: 'searching',
              actionLabelCn: '排查日志',
              actionTarget: 'claude-code updater failed',
              rawToolName: 'grep_search',
            },
            phaseInfo: { phase: 'working', subPhase: 'searching' },
            initialStagePatch: {
              stage: 'working',
              x: midX + 110,
              y: rimY,
              vx: 0,
              vy: 0,
              facing: 'left',
              surfaceId: floorId,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              workCyclePhase: 'pause',
              workCycleRemainingSec: 60,
            },
          },
        ], { skipSpawn: true, rebuildTerrain: false });

        stage.stepSimulationForTest(1 / 30);
        stage.renderNow();

        const measureCurrentTooltip = (label) => {
          const tip = stage.tooltipEl;
          const tipRect = tip.getBoundingClientRect();
          const pill = tip.querySelector('[data-orca-model-pill="1"]');
          const chip = tip.querySelector('[data-orca-bot-model-chip="1"]');
          const sess = tip.querySelector('[data-orca-tooltip-session="1"]');
          const task = tip.querySelector('[data-orca-tooltip-task="1"]');
          const pillRect = pill ? pill.getBoundingClientRect() : null;
          const chipRect = chip ? chip.getBoundingClientRect() : null;
          const pillOverflowPx = pillRect ? Math.max(0, +(pillRect.right - tipRect.right).toFixed(2)) : 0;
          const chipOverflowPx = chipRect ? Math.max(0, +(chipRect.right - tipRect.right).toFixed(2)) : 0;
          return {
            label,
            tipWidth: +tipRect.width.toFixed(1),
            tipHeight: +tipRect.height.toFixed(1),
            pillText: pill ? pill.textContent : '',
            chipText: chip ? chip.textContent : '',
            sessionText: sess ? sess.textContent : '',
            taskText: task ? task.textContent : '',
            pillOverflowPx,
            chipOverflowPx,
          };
        };

        const cloneStaticCard = (caption, isLight) => {
          const wrap = document.createElement('div');
          wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;align-items:flex-start;';
          const cap = document.createElement('div');
          cap.style.cssText = isLight
            ? 'font-size:11px;font-weight:700;letter-spacing:0.3px;color:#0F172A;background:rgba(241,245,249,0.95);padding:3px 9px;border-radius:999px;border:1px solid rgba(15,23,42,0.16);'
            : 'font-size:11px;font-weight:700;letter-spacing:0.3px;color:#E2E8F0;background:rgba(15,23,42,0.88);padding:3px 9px;border-radius:999px;border:1px solid rgba(148,163,184,0.34);';
          cap.textContent = caption;
          const card = stage.tooltipEl.cloneNode(true);
          card.removeAttribute('data-orca-prism-managed');
          card.style.position = 'relative';
          card.style.left = 'auto';
          card.style.top = 'auto';
          card.style.transform = 'none';
          card.style.display = 'block';
          card.style.opacity = '1';
          if (isLight) {
            const lightTray = document.createElement('div');
            lightTray.style.cssText = 'padding:14px 16px;border-radius:14px;background:#F4F7FB;border:1px solid rgba(15,23,42,0.14);box-shadow:0 12px 30px rgba(0,0,0,0.42);';
            lightTray.appendChild(card);
            wrap.appendChild(cap);
            wrap.appendChild(lightTray);
          } else {
            const darkTray = document.createElement('div');
            darkTray.style.cssText = 'padding:14px 16px;border-radius:14px;background:rgba(9,11,18,0.86);border:1px solid rgba(148,163,184,0.20);box-shadow:0 12px 30px rgba(0,0,0,0.52);';
            darkTray.appendChild(card);
            wrap.appendChild(cap);
            wrap.appendChild(darkTray);
          }
          return wrap;
        };

        // 1. Dark Pi
        stage.setTheme('obsidian-dark');
        stage.setHoverPet('s11-pi');
        await wait(60);
        const darkPi = measureCurrentTooltip('dark-pi');
        const darkPiNode = cloneStaticCard('Obsidian-Dark · Regular Pet (Pi · MiniMax)', false);

        // 2. Dark Bot lain
        stage.setHoverPet('bot:lain');
        await wait(60);
        const darkLain = measureCurrentTooltip('dark-lain');
        const darkLainNode = cloneStaticCard('Obsidian-Dark · Resident Bot (lain · DeepSeek)', false);

        // 3. Crystal-Light Pi
        stage.setTheme('crystal-light');
        stage.setHoverPet('s11-pi');
        await wait(60);
        const lightPi = measureCurrentTooltip('light-pi');
        const lightPiNode = cloneStaticCard('Crystal-Light · Regular Pet (Pi · MiniMax)', true);

        // 4. Crystal-Light Bot lain
        stage.setHoverPet('bot:lain');
        await wait(60);
        const lightLain = measureCurrentTooltip('light-lain');
        const lightLainNode = cloneStaticCard('Crystal-Light · Resident Bot (lain · DeepSeek)', true);

        // Restore live dark theme on real Orca & mount crisp 2x2 showcase above live composer pets!
        stage.setTheme('obsidian-dark');
        stage.setHoverPet(null);
        stage.stepSimulationForTest(1 / 30);
        stage.renderNow();

        const board = document.createElement('div');
        board.id = 'stage11-proof-showcase';
        const leftBound = Math.max(300, Math.round(midX - 420));
        board.style.cssText =
          'position:fixed;left:' + leftBound + 'px;top:64px;z-index:45;pointer-events:none;' +
          'display:flex;flex-direction:column;gap:14px;padding:18px 20px;border-radius:16px;' +
          'background:rgba(10,13,22,0.88);border:1px solid rgba(148,163,184,0.28);' +
          'box-shadow:0 20px 50px rgba(0,0,0,0.65);font-family:"Segoe UI",system-ui,-apple-system,sans-serif;';

        const banner = document.createElement('div');
        banner.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:16px;color:#F8FAFC;font-size:13px;font-weight:700;';
        banner.textContent = 'Stage 11 Tooltip Proof · Clean Short Model Pill (0px Overflow) · Explicit 会话: & Current-Turn 任务:';
        board.appendChild(banner);

        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,max-content);gap:16px 20px;align-items:start;';
        grid.appendChild(darkPiNode);
        grid.appendChild(darkLainNode);
        grid.appendChild(lightPiNode);
        grid.appendChild(lightLainNode);
        board.appendChild(grid);
        document.body.appendChild(board);

        // Also leave live Pi hover card open over the actual pet on composer rim? No, keep showcase crystal clear with the 2 live mascots visible below!
        await wait(120);

        const maxPillOverflowPx = Math.max(
          darkPi.pillOverflowPx,
          darkLain.pillOverflowPx,
          darkLain.chipOverflowPx,
          lightPi.pillOverflowPx,
          lightLain.pillOverflowPx,
          lightLain.chipOverflowPx
        );

        return {
          cards: { darkPi, darkLain, lightPi, lightLain },
          maxPillOverflowPx,
          viewport: t.viewport,
        };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, 20000);

    if (evalRes.exceptionDetails) {
      throw new Error(`Stage 11 proof eval failed: ${evalRes.exceptionDetails.text}`);
    }

    await sleep(150);
    const shot = await client.send('Page.captureScreenshot', { format: 'png' }, 20000);
    fs.writeFileSync(path.join(OUT_DIR, 'verify-stage11-tooltip-proof.png'), Buffer.from(shot.data, 'base64'));

    // Remove temporary proof board & verify clean 0-leak companion dispose()
    const disposeRes = await client.send('Runtime.evaluate', {
      expression: `(() => {
        document.getElementById('stage11-proof-showcase')?.remove();
        window.__orcaPrismCompanion?.dispose?.();
        return {
          remainingManaged: document.querySelectorAll('[data-orca-prism-managed]').length,
          companionCleared: !window.__orcaPrismCompanion,
        };
      })()`,
      returnByValue: true,
    }, 10000);

    payload = {
      ...evalRes.result.value,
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
    ...payload,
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

  console.log('[1/2] Running strictly isolated real Orca.exe Stage 11 tooltip proof...');
  const proof = await runStage11TooltipProof(freshBundle);

  console.log('[2/2] Running full test/gates/*.test.mjs suite...');
  const gates = runAllGatesCount();

  const shortcutsAfter = snapshotLiveOrcaShortcuts();
  const shortcutsExactMatch = JSON.stringify(shortcutsBefore) === JSON.stringify(shortcutsAfter);
  const shortcutsUntouched = Object.keys(shortcutsBefore).length;

  const { darkPi, darkLain, lightPi, lightLain } = proof.cards || {};
  const ok = Boolean(
    vendorAudit.allMatch &&
    freshBundle.utf8Bytes === Buffer.byteLength(freshBundle.source, 'utf8') &&
    proof.maxPillOverflowPx === 0 &&
    darkPi?.pillText === 'MiniMax · minimax-m3.1-flash' &&
    darkPi?.sessionText === '会话: Follow AI_RUNBOOK.md (g1-multiline-research)' &&
    darkPi?.taskText === '任务: 排查账号 0 元 offer 并重装 GONE' &&
    darkLain?.chipText === 'DeepSeek · deepseek-v4.1-flash' &&
    darkLain?.sessionText === '会话: Resume Colab G4/L4 GPU pool polling' &&
    darkLain?.taskText === '任务: 为什么无法在orca里更新claudecode，显示failed' &&
    lightPi?.pillText === 'MiniMax · minimax-m3.1-flash' &&
    lightLain?.chipText === 'DeepSeek · deepseek-v4.1-flash' &&
    proof.consoleErrors.length === 0 &&
    proof.pageErrors.length === 0 &&
    proof.dispose?.remainingManaged === 0 &&
    proof.dispose?.companionCleared === true &&
    proof.strayIsolatedOrcaCount === 0 &&
    shortcutsExactMatch &&
    gates.exitCode === 0 &&
    gates.gatesPassed === gates.gatesTotal &&
    gates.gatesTotal >= 99
  );

  const telemetry = {
    ok,
    generatedAt: new Date().toISOString(),
    bundle: {
      contentHash: freshBundle.contentHash,
      bytes: freshBundle.bytes,
      utf8Bytes: freshBundle.utf8Bytes,
    },
    pillOverflowPx: proof.maxPillOverflowPx,
    cards: proof.cards,
    dispose: proof.dispose,
    consoleErrors: proof.consoleErrors,
    pageErrors: proof.pageErrors,
    strayIsolatedOrcaCount: proof.strayIsolatedOrcaCount,
    shortcutsUntouched,
    gatesPassed: gates.gatesPassed,
    gatesTotal: gates.gatesTotal,
    vendorSha256Matched: vendorAudit.matched,
    outputs: {
      tooltipProofPng: path.join(OUT_DIR, 'verify-stage11-tooltip-proof.png'),
      telemetry: path.join(OUT_DIR, 'verify-stage11-telemetry.json'),
    },
    vendorAudit,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'verify-stage11-telemetry.json'), JSON.stringify(telemetry, null, 2));
  console.log(JSON.stringify(telemetry, null, 2));
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error('Stage 11 tooltip proof failed:', err);
  process.exit(1);
});
