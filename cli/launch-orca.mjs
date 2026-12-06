#!/usr/bin/env node
// Zero-Autostart Launch-with-Orca Launcher (Pure Node, zero external deps, ADR-002 Gate 1.5 compliant):
//   1. Resolves stock Orca.exe path (read-only existence check; NEVER modifies Orca.exe)
//   2. Spawns Orca.exe with --remote-debugging-port=0 plus forwarded user arguments (detached)
//   3. Spawns companion daemon with --force --exit-with-orca --watch-orca-pid <orcaPid> (detached, hidden)
//   4. Unrefs both children and exits cleanly with code 0 (zero background persistence after Orca exits)
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');

const orcaLnk = require(path.join(ROOT_DIR, 'src', 'platform', 'orca-lnk.cjs'));

export function resolveStockOrcaExePath({ stateDir = ROOT_DIR, explicitExe = '', env = process.env } = {}) {
  const candidates = [];
  if (explicitExe) candidates.push(explicitExe);
  try {
    const rec = orcaLnk.readPatchedShortcutsRecord(stateDir);
    if (rec && rec.originalOrcaExe) candidates.push(rec.originalOrcaExe);
  } catch {}
  if (env && env.ORCA_EXE) candidates.push(env.ORCA_EXE);
  if (env && env.LOCALAPPDATA) {
    candidates.push(path.join(env.LOCALAPPDATA, 'Programs', 'orca', 'Orca.exe'));
  }
  for (const cand of candidates) {
    const cleaned = String(cand || '').trim().replace(/^["']+|["']+$/g, '');
    if (cleaned && fs.existsSync(cleaned)) {
      return path.resolve(cleaned);
    }
  }
  return null;
}

export function parseLauncherArgs(argv) {
  const opts = {
    rootDir: ROOT_DIR,
    stateDir: ROOT_DIR,
    orcaExe: '',
    dryRun: false,
    forwardedArgs: [],
  };
  let passThroughAll = false;
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (passThroughAll) {
      opts.forwardedArgs.push(a);
      continue;
    }
    if (a === '--') {
      passThroughAll = true;
    } else if ((a === '--companion-root' || a === '--state-dir') && argv[i + 1]) {
      opts.stateDir = path.resolve(argv[++i]);
    } else if (a === '--orca-exe' && argv[i + 1]) {
      opts.orcaExe = argv[++i];
    } else if (a === '--dry-run') {
      opts.dryRun = true;
    } else {
      opts.forwardedArgs.push(a);
    }
  }
  return opts;
}

export function buildOrcaLaunchArgs(forwardedArgs = []) {
  const args = Array.isArray(forwardedArgs) ? forwardedArgs.map(String) : [];
  const joined = args.join(' ');
  if (orcaLnk.hasRemoteDebuggingPortSwitch(joined)) {
    return args;
  }
  return [orcaLnk.CDP_OPT_IN_SWITCH, ...args];
}

export function runLaunchOrca(opts = {}) {
  const stateDir = opts.stateDir || ROOT_DIR;
  const orcaExe = resolveStockOrcaExePath({
    stateDir,
    explicitExe: opts.orcaExe || '',
    env: opts.env || process.env,
  });
  if (!orcaExe) {
    throw new Error('Stock Orca.exe executable could not be located');
  }

  const orcaArgs = buildOrcaLaunchArgs(opts.forwardedArgs || []);
  const daemonScript = path.join(ROOT_DIR, 'src', 'daemon', 'orca-companion-daemon.mjs');
  const nodeExe = opts.nodeExe || process.execPath;

  if (opts.dryRun) {
    return {
      ok: true,
      dryRun: true,
      orcaExe,
      orcaArgs,
      daemonScript,
      orcaPid: null,
      daemonPid: null,
    };
  }

  const spawnFn = typeof opts.spawn === 'function' ? opts.spawn : spawn;
  const orcaChild = spawnFn(orcaExe, orcaArgs, {
    cwd: path.dirname(orcaExe),
    detached: true,
    stdio: 'ignore',
    windowsHide: false,
  });
  const orcaPid = orcaChild && orcaChild.pid ? Number(orcaChild.pid) : 0;
  if (orcaChild && typeof orcaChild.unref === 'function') {
    orcaChild.unref();
  }

  const daemonArgs = [daemonScript, '--root', stateDir, '--force', '--exit-with-orca'];
  if (orcaPid > 0) {
    daemonArgs.push('--watch-orca-pid', String(orcaPid));
  }
  const daemonChild = spawnFn(nodeExe, daemonArgs, {
    cwd: ROOT_DIR,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  const daemonPid = daemonChild && daemonChild.pid ? Number(daemonChild.pid) : 0;
  if (daemonChild && typeof daemonChild.unref === 'function') {
    daemonChild.unref();
  }

  return {
    ok: true,
    dryRun: false,
    orcaExe,
    orcaArgs,
    daemonScript,
    daemonArgs,
    orcaPid: orcaPid || null,
    daemonPid: daemonPid || null,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  try {
    const opts = parseLauncherArgs(process.argv.slice(2));
    const res = runLaunchOrca(opts);
    if (opts.dryRun) {
      console.log(JSON.stringify(res, null, 2));
    }
    process.exit(0);
  } catch (err) {
    console.error(`[launch-orca] ${err?.message || err}`);
    process.exit(1);
  }
}
