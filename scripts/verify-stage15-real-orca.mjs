#!/usr/bin/env node
// Stage 15 Real-Orca Visual & End-to-End Verification Script:
//   - Launches an isolated real Orca Desktop v1.4.287 instance (--user-data-dir <temp>)
//     WITHOUT touching the owner's live Orca window, live daemon, or live Desktop/Start Menu .lnk files.
//   - Runs an isolated OrcaCompanionDaemon against the isolated Orca CDP port & isolated config dir.
//   - Captures 3 crisp full-window real-Orca PNG proofs:
//       1) output/verify-stage15-statusbar-popover.png
//       2) output/verify-stage15-settings-appearance-on.png
//       3) output/verify-stage15-settings-appearance-off.png
//   - Verifies live bidirectional UI -> Daemon -> Disk persistence across Page.reload(),
//     Visual Standby (enabled:false) vs Full Uninstall Teardown (0 nodes, 0 styles, 0 errors),
//     5/5 verbatim vendor SHA-256 intact, 0 stray isolated Orca processes, and live .lnk untouched.
// Strict ADR-002 compliant: Page.* / Runtime.* / Target.* ONLY.

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { OrcaCompanionDaemon } from '../src/daemon/orca-companion-daemon.mjs';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const OUT_DIR = path.join(ROOT_DIR, 'output');

const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const configStore = require(path.join(ROOT_DIR, 'src', 'config', 'companion-config.cjs'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const EXPECTED_VENDOR_SHAS = {
  'vendor/ripple-core.js': '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2',
  'src/runtime/ripple-worker.js': '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39',
  'vendor/dual-mascot-rig.js': 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C',
  'vendor/pi-hummingbird-rig.js': 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8',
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

async function evalJson(client, expression, timeoutMs = 15000) {
  const res = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, timeoutMs);
  if (res.exceptionDetails) {
    const msg = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Runtime.evaluate exception';
    throw new Error(msg);
  }
  return res.result?.value;
}

async function dismissOnboardingAndToasts(client) {
  const uiDeadline = Date.now() + 25000;
  while (Date.now() < uiDeadline) {
    const ready = await evalJson(
      client,
      `Boolean(document.getElementById('root') && document.body && document.querySelector('[data-orca-status-bar], [data-app-left-column], button'))`,
      8000
    ).catch(() => false);
    if (ready) break;
    await sleep(250);
  }
  await sleep(500);

  const onboardDeadline = Date.now() + 14000;
  while (Date.now() < onboardDeadline) {
    const hasOnb = await evalJson(
      client,
      `Boolean(document.body.hasAttribute('data-onboarding-overlay-open') || Array.from(document.querySelectorAll('button')).some((b) => /稍后设置|Set up later|Maybe later/i.test(String(b.textContent || ''))))`,
      4000
    ).catch(() => false);
    if (hasOnb) break;
    await sleep(250);
  }
  await sleep(300);

  await evalJson(
    client,
    `(async () => {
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
          if (el.id && el.id.startsWith('orca-prism-')) continue;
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
      return true;
    })()`,
    20000
  );
}

async function capturePng(client, outPath) {
  const shot = await client.send('Page.captureScreenshot', { format: 'png' }, 20000);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(shot.data, 'base64'));
  return fs.statSync(outPath).size;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const vendor = verifyVendorShas();
  const shortcutsBefore = snapshotLiveOrcaShortcuts();
  const orcaExe = resolveRealOrcaBinary();

  const baseTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage15-isolated-'));
  const dirs = {
    baseTemp,
    userDataDir: path.join(baseTemp, 'userdata'),
    homeDir: path.join(baseTemp, 'home'),
    roamingDir: path.join(baseTemp, 'roaming'),
    localDir: path.join(baseTemp, 'local'),
    stateDir: path.join(baseTemp, 'companion-state'),
  };
  for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true });

  // Seed clean default enabled=true obsidian-dark config in isolated state dir
  configStore.writeCompanionConfig(dirs.stateDir, {
    enabled: true,
    theme: 'obsidian-dark',
    homeRipple: true,
    homeGlow: true,
    ambientIntensity: 100,
    showMascots: true,
    dockMode: 'ecosystem',
    perfMode: 'balanced',
    showLabels: false,
  });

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
  let daemon = null;
  const consoleErrors = [];
  const pageErrors = [];
  const telemetry = {
    timestamp: new Date().toISOString(),
    orcaExe,
    isolatedPid: proc.pid,
    vendor,
    checks: {},
    screenshots: {},
  };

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
    telemetry.cdpPort = cdpPort;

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

    await dismissOnboardingAndToasts(client);

    // Boot real OrcaCompanionDaemon against the isolated Orca CDP port (manual syncOnce cadence)
    daemon = new OrcaCompanionDaemon({
      rootDir: dirs.stateDir,
      bundleRootDir: ROOT_DIR,
      port: cdpPort,
      portFile,
      pollIntervalMs: 60000,
      unrefTimer: true,
    });
    daemon.state = 'running';
    const sync0 = await daemon.syncOnce();
    telemetry.checks.initialDaemonSync = sync0;
    await sleep(900);

    // ------------------------------------------------------------------------
    // Proof 1: Main Window + Bottom Status-Bar Trigger & Quick Popover
    // ------------------------------------------------------------------------
    const statusTriggerCheck = await evalJson(
      client,
      `(() => {
        const bar = document.querySelector('[data-orca-status-bar]');
        const trigger = document.getElementById('orca-prism-statusbar-trigger');
        if (!bar || !trigger) return { ok: false, hasBar: Boolean(bar), hasTrigger: Boolean(trigger) };
        const barRect = bar.getBoundingClientRect();
        const trigRect = trigger.getBoundingClientRect();
        trigger.click();
        const pop = document.getElementById('orca-prism-quick-popover');
        const popRect = pop ? pop.getBoundingClientRect() : null;
        return {
          ok: Boolean(pop && popRect && popRect.width >= 200 && popRect.height >= 120),
          inStatusBar: bar.contains(trigger),
          barRect: { x: Math.round(barRect.x), y: Math.round(barRect.y), w: Math.round(barRect.width), h: Math.round(barRect.height) },
          trigRect: { x: Math.round(trigRect.x), y: Math.round(trigRect.y), w: Math.round(trigRect.width), h: Math.round(trigRect.height) },
          popRect: popRect ? { x: Math.round(popRect.x), y: Math.round(popRect.y), w: Math.round(popRect.width), h: Math.round(popRect.height) } : null,
          viewport: { w: window.innerWidth, h: window.innerHeight },
          insideViewport: Boolean(popRect && popRect.left >= 0 && popRect.top >= 0 && popRect.right <= window.innerWidth + 1 && popRect.bottom <= window.innerHeight + 1),
          triggerLabel: String(trigger.textContent || '').trim(),
          dataEnabled: trigger.getAttribute('data-enabled'),
          hasBgHost: Boolean(document.getElementById('orca-prism-bg-root')),
          hasGlassStyle: Boolean(document.getElementById('orca-prism-glass')),
          hasMascotHost: Boolean(document.getElementById('orca-prism-mascot-host')),
        };
      })()`
    );
    telemetry.checks.statusBarPopover = statusTriggerCheck;
    await sleep(350);

    const popoverPath = path.join(OUT_DIR, 'verify-stage15-statusbar-popover.png');
    telemetry.screenshots.statusBarPopover = {
      path: popoverPath,
      bytes: await capturePng(client, popoverPath),
    };

    // Verify popover live theme switch & Escape close
    const popoverInteraction = await evalJson(
      client,
      `(() => {
        const pop = document.getElementById('orca-prism-quick-popover');
        const lightBtn = pop ? pop.querySelector('button[data-theme-id="crystal-light"]') : null;
        if (lightBtn) lightBtn.click();
        const afterLight = document.documentElement.getAttribute('data-orca-prism-theme');
        const darkBtn = pop ? pop.querySelector('button[data-theme-id="obsidian-dark"]') : null;
        if (darkBtn) darkBtn.click();
        const afterDark = document.documentElement.getAttribute('data-orca-prism-theme');
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        const closedOnEscape = !document.getElementById('orca-prism-quick-popover');
        return { afterLight, afterDark, closedOnEscape };
      })()`
    );
    telemetry.checks.popoverInteraction = popoverInteraction;
    await daemon.syncOnce();
    await sleep(250);

    // ------------------------------------------------------------------------
    // Proof 2: Real Orca Settings -> Appearance Card (ON State)
    // ------------------------------------------------------------------------
    const settingsOpenRes = await evalJson(
      client,
      `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const settingsBtn = document.querySelector('button[aria-label="设置"], button[aria-label="Settings"]');
        if (!settingsBtn) return { ok: false, step: 'settingsBtnMissing' };
        settingsBtn.click();
        await wait(700);
        let appearanceBtn = null;
        const deadline = performance.now() + 6000;
        while (performance.now() < deadline) {
          appearanceBtn = Array.from(document.querySelectorAll('button')).find((b) => {
            const t = String(b.textContent || '').trim();
            return t === '外观' || t === 'Appearance';
          }) || null;
          if (appearanceBtn) break;
          await wait(150);
        }
        if (!appearanceBtn) return { ok: false, step: 'appearanceBtnMissing' };
        appearanceBtn.click();
        await wait(700);

        // Wait up to 3s for #orca-prism-appearance-card to mount
        let card = null;
        const cardDeadline = performance.now() + 3000;
        while (performance.now() < cardDeadline) {
          card = document.getElementById('orca-prism-appearance-card');
          if (card) break;
          await wait(120);
        }
        const cards = document.querySelectorAll('#orca-prism-appearance-card');
        const cardRect = card ? card.getBoundingClientRect() : null;
        const section = card ? card.closest('section') : null;
        const sectionChildren = section ? Array.from(section.children).map((c) => c.id || c.tagName) : [];
        return {
          ok: Boolean(card && cards.length === 1 && cardRect && cardRect.width >= 400 && cardRect.height >= 200),
          cardCount: cards.length,
          cardRect: cardRect ? { x: Math.round(cardRect.x), y: Math.round(cardRect.y), w: Math.round(cardRect.width), h: Math.round(cardRect.height) } : null,
          visibleWithoutScroll: Boolean(cardRect && cardRect.top >= 0 && cardRect.top < window.innerHeight * 0.65),
          sectionChildren,
          dataEnabled: card ? card.getAttribute('data-enabled') : null,
          htmlPrismAttr: document.documentElement.getAttribute('data-orca-prism'),
          hasBgHost: Boolean(document.getElementById('orca-prism-bg-root')),
          hasGlassStyle: Boolean(document.getElementById('orca-prism-glass')),
          hasMascotHost: Boolean(document.getElementById('orca-prism-mascot-host')),
        };
      })()`,
      20000
    );
    telemetry.checks.settingsAppearanceOn = settingsOpenRes;
    await sleep(300);

    const settingsOnPath = path.join(OUT_DIR, 'verify-stage15-settings-appearance-on.png');
    telemetry.screenshots.settingsAppearanceOn = {
      path: settingsOnPath,
      bytes: await capturePng(client, settingsOnPath),
    };

    // ------------------------------------------------------------------------
    // Proof 3: Real Orca Settings -> Appearance Card (OFF / Visual Standby)
    //          + Bidirectional UI -> Daemon -> Disk Persistence + Reload Check
    // ------------------------------------------------------------------------
    const toggleOffRes = await evalJson(
      client,
      `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const sw = document.querySelector('#orca-prism-appearance-card button[data-op-control="enabled"]');
        if (!sw) return { ok: false, step: 'masterSwitchMissing' };
        sw.click();
        await wait(400);
        const card = document.getElementById('orca-prism-appearance-card');
        const trigger = document.getElementById('orca-prism-statusbar-trigger');
        return {
          ok: Boolean(
            card &&
            card.getAttribute('data-enabled') === 'false' &&
            !document.getElementById('orca-prism-bg-root') &&
            !document.getElementById('orca-prism-glass') &&
            !document.getElementById('orca-prism-mascot-host') &&
            !document.documentElement.hasAttribute('data-orca-prism')
          ),
          cardPresent: Boolean(card),
          cardEnabledAttr: card ? card.getAttribute('data-enabled') : null,
          triggerPresent: Boolean(trigger),
          triggerEnabledAttr: trigger ? trigger.getAttribute('data-enabled') : null,
          hasBgHost: Boolean(document.getElementById('orca-prism-bg-root')),
          hasGlassStyle: Boolean(document.getElementById('orca-prism-glass')),
          hasMascotHost: Boolean(document.getElementById('orca-prism-mascot-host')),
          hasHtmlAttr: document.documentElement.hasAttribute('data-orca-prism'),
          pendingIntent: window.__orcaPrismSettingsIntent || null,
        };
      })()`,
      15000
    );
    telemetry.checks.settingsAppearanceOff = toggleOffRes;
    await sleep(300);

    const settingsOffPath = path.join(OUT_DIR, 'verify-stage15-settings-appearance-off.png');
    telemetry.screenshots.settingsAppearanceOff = {
      path: settingsOffPath,
      bytes: await capturePng(client, settingsOffPath),
    };

    // Daemon syncOnce persists enabled:false from UI intent into isolated .companion-config.json
    const syncPersistOff = await daemon.syncOnce();
    const diskAfterOff = configStore.readCompanionConfig(dirs.stateDir);
    const intentAckedAfterOff = await evalJson(
      client,
      `Boolean(window.__orcaPrismSettingsIntent && window.__orcaPrismSettingsIntent.pending === false && window.__orcaPrismSettingsIntent.ackedRev >= 1)`
    );
    telemetry.checks.bidirectionalPersistOff = {
      syncResult: syncPersistOff,
      diskEnabled: diskAfterOff.enabled,
      intentAcked: intentAckedAfterOff,
      ok: syncPersistOff.persistedIntents >= 1 && diskAfterOff.enabled === false && intentAckedAfterOff === true,
    };

    // Page reload check: verify Page.addScriptToEvaluateOnNewDocument restores Visual Standby (enabled:false)
    await client.send('Page.reload', { ignoreCache: false }, 15000);
    await sleep(2200);
    // Wait for status bar to re-render after reload
    const reloadDeadline = Date.now() + 15000;
    while (Date.now() < reloadDeadline) {
      const ready = await evalJson(
        client,
        `Boolean(document.getElementById('orca-prism-statusbar-trigger'))`,
        5000
      ).catch(() => false);
      if (ready) break;
      await sleep(250);
    }
    const afterReload = await evalJson(
      client,
      `(() => {
        const trigger = document.getElementById('orca-prism-statusbar-trigger');
        const st = window.__orcaPrismCompanion && typeof window.__orcaPrismCompanion.getState === 'function'
          ? window.__orcaPrismCompanion.getState()
          : null;
        return {
          companionLoaded: Boolean(window.__orcaPrismCompanion),
          configEnabled: st && st.config ? st.config.enabled : null,
          standby: Boolean(st && st.standby),
          hasBgHost: Boolean(document.getElementById('orca-prism-bg-root')),
          hasGlassStyle: Boolean(document.getElementById('orca-prism-glass')),
          hasMascotHost: Boolean(document.getElementById('orca-prism-mascot-host')),
          hasHtmlAttr: document.documentElement.hasAttribute('data-orca-prism'),
          triggerPresent: Boolean(trigger),
          triggerEnabledAttr: trigger ? trigger.getAttribute('data-enabled') : null,
        };
      })()`
    );
    telemetry.checks.reloadPersistedStandby = {
      ...afterReload,
      ok:
        afterReload.companionLoaded === true &&
        afterReload.configEnabled === false &&
        afterReload.hasBgHost === false &&
        afterReload.hasGlassStyle === false &&
        afterReload.hasMascotHost === false &&
        afterReload.hasHtmlAttr === false &&
        afterReload.triggerPresent === true &&
        afterReload.triggerEnabledAttr === 'false',
    };

    // Re-enable from Quick Popover after reload -> verify daemon persists enabled:true back to disk
    const reEnableRes = await evalJson(
      client,
      `(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const trig = document.getElementById('orca-prism-statusbar-trigger');
        if (!trig) return { ok: false, step: 'triggerMissing' };
        trig.click();
        await wait(200);
        const sw = document.querySelector('#orca-prism-quick-popover button[data-op-pop-control="enabled"]');
        if (!sw) return { ok: false, step: 'popoverMasterMissing' };
        sw.click();
        await wait(450);
        return {
          ok: Boolean(
            document.getElementById('orca-prism-bg-root') &&
            document.getElementById('orca-prism-glass') &&
            document.documentElement.getAttribute('data-orca-prism') === '1'
          ),
          hasBgHost: Boolean(document.getElementById('orca-prism-bg-root')),
          hasGlassStyle: Boolean(document.getElementById('orca-prism-glass')),
          hasMascotHost: Boolean(document.getElementById('orca-prism-mascot-host')),
          htmlAttr: document.documentElement.getAttribute('data-orca-prism'),
        };
      })()`
    );
    const syncPersistOn = await daemon.syncOnce();
    const diskAfterOn = configStore.readCompanionConfig(dirs.stateDir);
    telemetry.checks.bidirectionalReEnable = {
      ui: reEnableRes,
      syncResult: syncPersistOn,
      diskEnabled: diskAfterOn.enabled,
      ok: reEnableRes.ok === true && syncPersistOn.persistedIntents >= 1 && diskAfterOn.enabled === true,
    };

    // ------------------------------------------------------------------------
    // Proof 4: Full Uninstall Zero-Residue Teardown
    // ------------------------------------------------------------------------
    await daemon.stop({ teardown: true });
    daemon = null;
    await sleep(350);

    const teardownAudit = await evalJson(
      client,
      `(() => {
        const ids = [
          'orca-prism-bg-root',
          'orca-prism-glass',
          'orca-prism-mascot-host',
          'orca-prism-appearance-card',
          'orca-prism-statusbar-trigger',
          'orca-prism-quick-popover',
          'orca-prism-ui-style',
        ];
        const remainingNodes = ids.filter((id) => Boolean(document.getElementById(id)));
        const remainingStyles = Array.from(document.querySelectorAll('style[id^="orca-prism-"]')).map((el) => el.id);
        return {
          remainingNodesCount: remainingNodes.length,
          remainingNodes,
          remainingStylesCount: remainingStyles.length,
          remainingStyles,
          htmlAttrCleared:
            !document.documentElement.hasAttribute('data-orca-prism') &&
            !document.documentElement.hasAttribute('data-orca-prism-theme') &&
            !document.documentElement.hasAttribute('data-orca-prism-mode'),
          globalsCleared:
            !window.__orcaPrismCompanion &&
            !window.__orcaPrismSettingsIntent,
        };
      })()`
    );
    telemetry.checks.fullTeardown = {
      ...teardownAudit,
      ok:
        teardownAudit.remainingNodesCount === 0 &&
        teardownAudit.remainingStylesCount === 0 &&
        teardownAudit.htmlAttrCleared === true &&
        teardownAudit.globalsCleared === true,
    };
  } finally {
    if (daemon) {
      try { await Promise.resolve(daemon.stop({ teardown: false })); } catch {}
    }
    if (client) {
      try { await Promise.resolve(client.close()); } catch {}
    }
    await terminateProcessCleanly(proc);
    await sleep(400);
    telemetry.strayIsolatedOrcaAlive = isPidAlive(proc.pid);
    try { fs.rmSync(baseTemp, { recursive: true, force: true }); } catch {}
  }

  const shortcutsAfter = snapshotLiveOrcaShortcuts();
  const shortcutKeys = Array.from(new Set([...Object.keys(shortcutsBefore), ...Object.keys(shortcutsAfter)]));
  let shortcutsUntouched = 0;
  for (const k of shortcutKeys) {
    if (shortcutsBefore[k] && shortcutsBefore[k] === shortcutsAfter[k]) shortcutsUntouched += 1;
  }
  telemetry.shortcuts = {
    total: shortcutKeys.length,
    untouched: shortcutsUntouched,
    allUntouched: shortcutsUntouched === shortcutKeys.length,
  };
  telemetry.consoleErrors = consoleErrors;
  telemetry.pageErrors = pageErrors;

  const allChecksOk =
    vendor.allMatch &&
    telemetry.shortcuts.allUntouched &&
    !telemetry.strayIsolatedOrcaAlive &&
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    telemetry.checks.statusBarPopover?.ok === true &&
    telemetry.checks.statusBarPopover?.insideViewport === true &&
    telemetry.checks.popoverInteraction?.afterLight === 'crystal-light' &&
    telemetry.checks.popoverInteraction?.afterDark === 'obsidian-dark' &&
    telemetry.checks.popoverInteraction?.closedOnEscape === true &&
    telemetry.checks.settingsAppearanceOn?.ok === true &&
    telemetry.checks.settingsAppearanceOff?.ok === true &&
    telemetry.checks.bidirectionalPersistOff?.ok === true &&
    telemetry.checks.reloadPersistedStandby?.ok === true &&
    telemetry.checks.bidirectionalReEnable?.ok === true &&
    telemetry.checks.fullTeardown?.ok === true;

  telemetry.ok = allChecksOk;
  const telemetryPath = path.join(OUT_DIR, 'verify-stage15-telemetry.json');
  fs.writeFileSync(telemetryPath, JSON.stringify(telemetry, null, 2) + '\n', 'utf8');

  console.log(JSON.stringify({
    ok: telemetry.ok,
    vendor: `${vendor.matched}/${vendor.total}`,
    shortcuts: `${telemetry.shortcuts.untouched}/${telemetry.shortcuts.total}`,
    strayIsolatedOrcaAlive: telemetry.strayIsolatedOrcaAlive,
    consoleErrors: consoleErrors.length,
    pageErrors: pageErrors.length,
    checks: {
      statusBarPopover: telemetry.checks.statusBarPopover?.ok,
      popoverInsideViewport: telemetry.checks.statusBarPopover?.insideViewport,
      popoverInteraction: telemetry.checks.popoverInteraction,
      settingsAppearanceOn: telemetry.checks.settingsAppearanceOn?.ok,
      settingsVisibleWithoutScroll: telemetry.checks.settingsAppearanceOn?.visibleWithoutScroll,
      settingsAppearanceOff: telemetry.checks.settingsAppearanceOff?.ok,
      bidirectionalPersistOff: telemetry.checks.bidirectionalPersistOff?.ok,
      reloadPersistedStandby: telemetry.checks.reloadPersistedStandby?.ok,
      bidirectionalReEnable: telemetry.checks.bidirectionalReEnable?.ok,
      fullTeardown: telemetry.checks.fullTeardown?.ok,
    },
    screenshots: Object.fromEntries(
      Object.entries(telemetry.screenshots).map(([k, v]) => [k, `${path.basename(v.path)} (${v.bytes}B)`])
    ),
  }, null, 2));

  process.exit(allChecksOk ? 0 : 1);
}

main().catch((err) => {
  console.error('[verify-stage15] FATAL:', err && err.stack ? err.stack : err);
  process.exit(1);
});
