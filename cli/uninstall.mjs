#!/usr/bin/env node
// One-command instant reversible uninstaller: live CDP dispose() + removeNewDocScript + daemon stop + .lnk rollback
import fs from 'node:fs';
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
const bundleMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForPidExit(pid, timeoutMs = 2500) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isPidAlive(pid)) return true;
    await sleep(50);
  }
  return !isPidAlive(pid);
}

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    json: false,
    shortcutsDir: null,
    stateDir: ROOT_DIR,
    port: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--shortcuts-dir' && argv[i + 1]) opts.shortcutsDir = [path.resolve(argv[++i])];
    else if (a === '--state-dir' && argv[i + 1]) opts.stateDir = path.resolve(argv[++i]);
    else if (a === '--port' && argv[i + 1]) {
      const p = parseInt(argv[++i], 10);
      opts.port = Number.isFinite(p) ? p : null;
    }
  }
  return opts;
}

export async function runUninstall(opts = {}) {
  const stateDir = opts.stateDir || ROOT_DIR;
  const dryRun = Boolean(opts.dryRun);
  const pidFile = path.join(stateDir, DAEMON_PID_FILENAME);

  // 1) Persist enabled: false FIRST so any racing daemon tick tears down instead of re-injecting (P1-2)
  if (!dryRun && fs.existsSync(configStore.getConfigPath(stateDir))) {
    try {
      configStore.writeCompanionConfig(stateDir, { enabled: false });
    } catch {}
  }

  // 2) Stop running companion daemon via verified PID lock and await confirmed exit (zero taskkill)
  let stoppedDaemonPid = null;
  let daemonExitedCleanly = true;
  const pidRec = readPidLockRecord(pidFile);
  if (pidRec && pidRec.pid !== process.pid && isPidAlive(pidRec.pid) && pidRec.role === 'orca-companion-daemon') {
    stoppedDaemonPid = pidRec.pid;
    if (!dryRun) {
      try {
        process.kill(pidRec.pid, 'SIGTERM');
      } catch {}
      daemonExitedCleanly = await waitForPidExit(pidRec.pid, 2500);
    }
  }

  // 3) Live CDP teardown on all open Orca main windows (dispose DOM/GL2/mascots)
  const newDocRegPath = path.join(stateDir, '.newdoc-scripts.json');
  const activePort = opts.port === 0 ? null : (opts.port || orcaCdp.readOrcaDevToolsPort() || null);
  const teardownReports = [];
  if (!dryRun && activePort) {
    const pages = await orcaCdp.listOrcaPages(activePort).catch(() => []);
    const teardownExpr = bundleMod.buildTeardownExpression();
    for (const p of pages) {
      const session = await orcaCdp.CdpSession.connect(p.webSocketDebuggerUrl, 3000).catch(() => null);
      if (!session) continue;
      try {
        await session.send('Page.enable', {}, 2000).catch(() => {});
        const report = await session.evaluate(teardownExpr, false, 4000).catch((e) => ({ disposed: false, error: e.message }));
        teardownReports.push({ targetId: p.id || p.url, ...report });
      } finally {
        session.close();
      }
    }
  }

  // 4) Losslessly strip --remote-debugging-port=0 from all patched Orca.lnk shortcuts
  const shortcutResult = orcaLnk.restoreOrcaShortcutsSync({
    searchDirs: opts.shortcutsDir || undefined,
    stateDir,
    dryRun,
  });

  // 5) Clean up daemon lock & legacy script registry files
  if (!dryRun) {
    for (const f of [pidFile, newDocRegPath]) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      } catch {}
    }
  }

  return {
    ok: true,
    dryRun,
    stoppedDaemonPid,
    daemonExitedCleanly,
    activePort,
    teardownReports,
    shortcuts: shortcutResult,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const opts = parseArgs(process.argv.slice(2));
  runUninstall(opts)
    .then((res) => {
      if (opts.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`[obsidian-prism-orca-companion] uninstall (${res.dryRun ? 'DRY RUN' : 'COMPLETED'})`);
        console.log(`  Daemon stopped : ${res.stoppedDaemonPid || 'none running'}`);
        console.log(`  Live teardowns : ${res.teardownReports.length}`);
        console.log(`  Shortcuts      : discovered=${res.shortcuts.discovered}, restored=${res.shortcuts.restored.length}, unchanged=${res.shortcuts.unchanged.length}`);
      }
    })
    .catch((err) => {
      console.error(`[uninstall] ${err.message}`);
      process.exit(1);
    });
}
