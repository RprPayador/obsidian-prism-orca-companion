#!/usr/bin/env node
// One-command reversible installer for Obsidian Prism Orca Companion (supports --dry-run, zero host binary edits)
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');

const configStore = require(path.join(ROOT_DIR, 'src', 'config', 'companion-config.cjs'));
const orcaLnk = require(path.join(ROOT_DIR, 'src', 'platform', 'orca-lnk.cjs'));
const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const bundleMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    json: false,
    startDaemon: null, // auto: only when live Orca CDP is open in with-orca mode, or always in args-only
    launcherMode: 'with-orca',
    shortcutsDir: null,
    stateDir: ROOT_DIR,
    port: null,
    configPatch: {},
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--no-daemon') opts.startDaemon = false;
    else if (a === '--start-daemon') opts.startDaemon = true;
    else if (a === '--args-only') opts.launcherMode = 'args-only';
    else if (a === '--with-orca') opts.launcherMode = 'with-orca';
    else if (a === '--shortcuts-dir' && argv[i + 1]) opts.shortcutsDir = [path.resolve(argv[++i])];
    else if (a === '--state-dir' && argv[i + 1]) opts.stateDir = path.resolve(argv[++i]);
    else if (a === '--port' && argv[i + 1]) {
      const p = parseInt(argv[++i], 10);
      opts.port = Number.isFinite(p) ? p : null;
    }
    else if (a === '--theme' && argv[i + 1]) opts.configPatch.theme = argv[++i];
    else if (a === '--dock' && argv[i + 1]) opts.configPatch.dockMode = argv[++i];
    else if (a === '--lineup' && argv[i + 1]) opts.configPatch.lineup = argv[++i];
    else if (a === '--render-mode' && argv[i + 1]) opts.configPatch.renderMode = argv[++i];
    else if (a === '--perf' && argv[i + 1]) opts.configPatch.perfMode = argv[++i];
    else if (a === '--ambient' && argv[i + 1]) opts.configPatch.ambientIntensity = Number(argv[++i]);
  }
  return opts;
}

export async function runInstall(opts = {}) {
  const stateDir = opts.stateDir || ROOT_DIR;
  const dryRun = Boolean(opts.dryRun);
  const launcherMode = opts.launcherMode === 'args-only' ? 'args-only' : 'with-orca';
  const currentCfg = configStore.readCompanionConfig(stateDir);
  const nextCfg = configStore.sanitizeConfig({ ...currentCfg, enabled: true, ...(opts.configPatch || {}) });

  if (!dryRun) {
    configStore.writeCompanionConfig(stateDir, nextCfg);
  }

  const shortcutResult = orcaLnk.patchOrcaShortcutsSync({
    searchDirs: opts.shortcutsDir || undefined,
    stateDir,
    dryRun,
    mode: launcherMode,
    launcherScriptPath: path.join(ROOT_DIR, 'cli', orcaLnk.LAUNCHER_SCRIPT_BASENAME),
  });

  const activePort = opts.port === 0 ? null : (opts.port || orcaCdp.readOrcaDevToolsPort() || null);
  let liveInjected = 0;
  let daemonPid = null;

  if (!dryRun && activePort) {
    const pages = await orcaCdp.listOrcaPages(activePort).catch(() => []);
    if (pages.length > 0) {
      const bundle = bundleMod.buildCompanionBundle(nextCfg, { rootDir: ROOT_DIR });
      for (const p of pages) {
        const session = await orcaCdp.CdpSession.connect(p.webSocketDebuggerUrl, 3000).catch(() => null);
        if (!session) continue;
        try {
          await session.send('Page.enable', {}, 2500).catch(() => {});
          await session.send('Runtime.enable', {}, 2500).catch(() => {});
          // Note (P1-2): Chromium scopes Page.addScriptToEvaluateOnNewDocument to the active WebSocket session,
          // so the long-lived daemon registers its own persistent new-document script upon connecting.
          await session.evaluate(bundle.source, false, 6000);
          liveInjected += 1;
        } finally {
          session.close();
        }
      }
    }
  }

  const shouldStartDaemon =
    !dryRun &&
    opts.startDaemon !== false &&
    (opts.startDaemon === true || launcherMode === 'args-only' || liveInjected > 0);

  if (shouldStartDaemon) {
    const daemonScript = path.join(ROOT_DIR, 'src', 'daemon', 'orca-companion-daemon.mjs');
    const daemonArgs = [daemonScript, '--root', stateDir, '--force'];
    if (launcherMode === 'with-orca') daemonArgs.push('--exit-with-orca');
    if (opts.port) daemonArgs.push('--port', String(opts.port));
    const child = spawn(process.execPath, daemonArgs, {
      cwd: ROOT_DIR,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    if (child && child.pid) {
      daemonPid = child.pid;
      child.unref();
    }
  }

  return {
    ok: true,
    dryRun,
    launcherMode,
    config: nextCfg,
    shortcuts: shortcutResult,
    activePort,
    liveInjected,
    daemonPid,
    nextStep:
      activePort && liveInjected > 0
        ? 'Active Orca window injected live! Zero restart needed.'
        : dryRun
        ? 'Dry run complete — zero shortcuts or processes were modified.'
        : launcherMode === 'with-orca'
        ? 'Zero-autostart launcher shortcuts installed. Next time you open Orca from your shortcut, Obsidian Prism launches and exits automatically with Orca.'
        : 'Shortcuts updated with --remote-debugging-port=0. Relaunch Orca Desktop once to activate live WebGL2 + 5-Mascot Stage.',
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const opts = parseArgs(process.argv.slice(2));
  runInstall(opts)
    .then((res) => {
      if (opts.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`[obsidian-prism-orca-companion] install (${res.dryRun ? 'DRY RUN' : 'APPLIED'})`);
        console.log(`  Launcher     : ${res.launcherMode === 'with-orca' ? 'with-orca (zero-autostart)' : 'args-only'}`);
        console.log(`  Theme        : ${res.config.theme} | Dock: ${res.config.dockMode} | Lineup: ${res.config.lineup} | Mode: ${res.config.renderMode}`);
        console.log(`  Shortcuts    : discovered=${res.shortcuts.discovered}, patched=${res.shortcuts.patched.length}, alreadyEnabled=${res.shortcuts.alreadyEnabled.length}`);
        console.log(`  Live CDP     : port=${res.activePort || 'none'}, injected=${res.liveInjected}`);
        if (res.daemonPid) console.log(`  Daemon PID   : ${res.daemonPid}`);
        console.log(`  Next Step    : ${res.nextStep}`);
      }
    })
    .catch((err) => {
      console.error(`[install] ${err.message}`);
      process.exit(1);
    });
}
