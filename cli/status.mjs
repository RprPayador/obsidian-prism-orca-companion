#!/usr/bin/env node
// Pure read-only status CLI for Obsidian Prism Orca Companion
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { DAEMON_PID_FILENAME, readPidLockRecord, isPidAlive } from '../src/daemon/orca-companion-daemon.mjs';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');

const configStore = require(path.join(ROOT_DIR, 'src', 'config', 'companion-config.cjs'));
const orcaLnk = require(path.join(ROOT_DIR, 'src', 'platform', 'orca-lnk.cjs'));
const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));

function parseArgs(argv) {
  const opts = { json: false, stateDir: ROOT_DIR, shortcutsDir: null, port: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '--state-dir' && argv[i + 1]) opts.stateDir = path.resolve(argv[++i]);
    else if (a === '--shortcuts-dir' && argv[i + 1]) opts.shortcutsDir = [path.resolve(argv[++i])];
    else if (a === '--port' && argv[i + 1]) {
      const p = parseInt(argv[++i], 10);
      opts.port = Number.isFinite(p) ? p : null;
    }
  }
  return opts;
}

export async function runStatus(opts = {}) {
  const stateDir = opts.stateDir || ROOT_DIR;
  const cfg = configStore.readCompanionConfig(stateDir);
  const pidRec = readPidLockRecord(path.join(stateDir, DAEMON_PID_FILENAME));
  const daemonAlive = Boolean(pidRec && isPidAlive(pidRec.pid));
  const patchedRec = orcaLnk.readPatchedShortcutsRecord(stateDir);
  const discoveredShortcuts = orcaLnk.discoverOrcaShortcutsSync({
    searchDirs: opts.shortcutsDir || undefined,
  });
  const portInfo = opts.port === 0 ? null : orcaCdp.readOrcaDevToolsActivePortInfo();
  const activePort = opts.port === 0 ? null : (opts.port || portInfo?.port || null);

  const liveTargets = [];
  if (activePort) {
    const pages = await orcaCdp.listOrcaPages(activePort).catch(() => []);
    for (const p of pages) {
      let state = null;
      const session = await orcaCdp.CdpSession.connect(p.webSocketDebuggerUrl, 2000).catch(() => null);
      if (session) {
        try {
          state = await session.evaluate('window.__orcaPrismCompanion ? window.__orcaPrismCompanion.getState() : null', false, 2000).catch(() => null);
        } finally {
          session.close();
        }
      }
      liveTargets.push({
        id: p.id,
        title: p.title,
        url: p.url,
        injected: Boolean(state?.mounted || state?.active),
        standby: Boolean(state?.standby),
        state,
      });
    }
  }

  const launcherCount = discoveredShortcuts.filter((s) => s.isLauncher).length;
  const launcherLabel =
    launcherCount > 0
      ? 'with-orca (zero-autostart)'
      : discoveredShortcuts.some((s) => s.hasCdpFlag)
      ? 'args-only'
      : 'not-installed';

  return {
    config: cfg,
    launcher: {
      mode: launcherLabel,
      launcherShortcuts: launcherCount,
      originalOrcaExe: patchedRec.originalOrcaExe || '',
    },
    daemon: {
      running: daemonAlive,
      pid: daemonAlive ? pidRec.pid : null,
    },
    shortcuts: {
      discovered: discoveredShortcuts.length,
      withCdpFlag: discoveredShortcuts.filter((s) => s.hasCdpFlag).length,
      launcherShortcuts: launcherCount,
      recordedPatchedCount: patchedRec.patchedPaths.length,
    },
    cdp: {
      portFile: orcaCdp.ORCA_PORT_FILE,
      activePort,
      eligibleTargets: liveTargets.length,
      targets: liveTargets,
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const opts = parseArgs(process.argv.slice(2));
  runStatus(opts)
    .then((res) => {
      if (opts.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log('=== Obsidian Prism Orca Companion Status ===');
        console.log(`Config    : enabled=${res.config.enabled} theme=${res.config.theme} dock=${res.config.dockMode} lineup=${res.config.lineup} render=${res.config.renderMode} perf=${res.config.perfMode}`);
        console.log(`Launcher  : ${res.launcher.mode}`);
        console.log(`Daemon    : ${res.daemon.running ? `RUNNING (PID ${res.daemon.pid})` : 'STOPPED'}`);
        console.log(`Shortcuts : discovered=${res.shortcuts.discovered}, launcher=${res.shortcuts.launcherShortcuts}, cdpEnabled=${res.shortcuts.withCdpFlag}, trackedPatched=${res.shortcuts.recordedPatchedCount}`);
        console.log(`CDP Port  : ${res.cdp.activePort || 'not active'} (${res.cdp.portFile})`);
        const standbyCount = res.cdp.targets.filter((t) => t.standby).length;
        const injectedCount = res.cdp.targets.filter((t) => t.injected).length;
        console.log(`Targets   : ${res.cdp.eligibleTargets} eligible Orca window(s) (injected=${injectedCount}, standby=${standbyCount})`);
      }
    })
    .catch((err) => {
      console.error(`[status] ${err.message}`);
      process.exit(1);
    });
}
