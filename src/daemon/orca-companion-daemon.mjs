#!/usr/bin/env node
// Single-instance Orca Companion Daemon: PID lock, loopback CDP discovery, SHA-256 idempotent injection & clean teardown FSM
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const DEFAULT_ROOT_DIR = path.resolve(path.dirname(__filename), '..', '..');

const fsSafe = require(path.join(DEFAULT_ROOT_DIR, 'src', 'utils', 'fs-safe.cjs'));
const configStore = require(path.join(DEFAULT_ROOT_DIR, 'src', 'config', 'companion-config.cjs'));
const orcaCdp = require(path.join(DEFAULT_ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const bundleMod = require(path.join(DEFAULT_ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));

export const DAEMON_PID_FILENAME = '.daemon.pid';
export const DAEMON_SHUTDOWN_SIGNALS = Object.freeze(['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']);

export function isPidAlive(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch (err) {
    return Boolean(err && err.code === 'EPERM');
  }
}

export function readPidLockRecord(pidFile) {
  try {
    if (!pidFile || !fs.existsSync(pidFile)) return null;
    const st = fs.lstatSync(pidFile);
    if (st.isSymbolicLink() || !st.isFile()) return null;
    const raw = fs.readFileSync(pidFile, 'utf8').trim();
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const pid = Number(parsed?.pid);
    if (!Number.isInteger(pid) || pid <= 0) return null;
    return {
      pid,
      token: typeof parsed?.token === 'string' ? parsed.token : '',
      startedAt: Number(parsed?.startedAt) || 0,
      role: typeof parsed?.role === 'string' ? parsed.role : 'orca-companion-daemon',
    };
  } catch {
    return null;
  }
}

export class CompanionPidLock {
  constructor(pidFile, ownerToken = crypto.randomBytes(12).toString('hex')) {
    this.pidFile = pidFile;
    this.ownerToken = ownerToken;
  }

  claim({ forceStopExisting = false } = {}) {
    const prev = readPidLockRecord(this.pidFile);
    if (prev && prev.pid !== process.pid && isPidAlive(prev.pid)) {
      if (!forceStopExisting) {
        return { claimed: false, existingPid: prev.pid };
      }
      if (prev.role === 'orca-companion-daemon' && prev.token && prev.token !== this.ownerToken) {
        try {
          process.kill(prev.pid, 'SIGTERM');
        } catch {}
      }
    }
    fsSafe.writeFileAtomicNoSymlinkSync(
      this.pidFile,
      JSON.stringify({
        pid: process.pid,
        token: this.ownerToken,
        role: 'orca-companion-daemon',
        startedAt: Date.now(),
      }) + '\n',
      { mkdir: true, mode: 0o600 }
    );
    return { claimed: true, pid: process.pid };
  }

  isOwner() {
    const cur = readPidLockRecord(this.pidFile);
    return Boolean(cur && cur.pid === process.pid && cur.token === this.ownerToken);
  }

  release() {
    try {
      if (!this.isOwner()) return false;
      fs.unlinkSync(this.pidFile);
      return true;
    } catch {
      return false;
    }
  }
}

export class OrcaCompanionDaemon {
  constructor(opts = {}) {
    this.rootDir = opts.rootDir || DEFAULT_ROOT_DIR;
    this.bundleRootDir =
      opts.bundleRootDir ||
      (fs.existsSync(path.join(this.rootDir, 'vendor', 'ripple-core.js')) ? this.rootDir : DEFAULT_ROOT_DIR);
    this.portOverride = Number(opts.port) > 0 ? Number(opts.port) : null;
    this.portFile = opts.portFile || orcaCdp.ORCA_PORT_FILE;
    this.pollIntervalMs = Math.max(250, Number(opts.pollIntervalMs) || 800);
    this.unrefTimer = opts.unrefTimer === true;
    this.exitWithOrca = opts.exitWithOrca === true;
    this.watchOrcaPid = Number(opts.watchOrcaPid) > 0 ? Number(opts.watchOrcaPid) : null;
    this.startupGraceMs = Math.max(200, Number(opts.startupGraceMs) || 45000);
    this.exitIdleMisses = Math.max(1, Number(opts.exitIdleMisses) || 4);
    this.onExitWithOrca = typeof opts.onExitWithOrca === 'function' ? opts.onExitWithOrca : null;
    this.cdp = opts.cdp || orcaCdp;
    this.bundleBuilder = opts.bundleBuilder || bundleMod;
    this.logger = typeof opts.logger === 'function' ? opts.logger : () => {};
    this.pidLock = new CompanionPidLock(path.join(this.rootDir, DAEMON_PID_FILENAME));

    this.state = 'idle'; // idle | running | stopping | stopped
    this.sessions = new Map(); // targetId -> { targetId, url, session, companionScriptId, injectedHash, appliedConfigHash, lastAckedIntentRev }
    this._timer = null;
    this._ticking = false;
    this._signalHandlers = [];
    this._startedAt = Date.now();
    this._sawOrcaConnected = false;
    this._consecutiveEmptyTicks = 0;
    this._lastDiskConfigWriteAt = 0;
    this._lastDiskConfigHash = null;
    this._exitReason = null;
  }

  getActivePort() {
    if (this.portOverride) return this.portOverride;
    return this.cdp.readOrcaDevToolsPort(this.portFile);
  }

  readConfig() {
    return configStore.readCompanionConfig(this.rootDir);
  }

  _readDiskConfigMtimeMs() {
    try {
      const cfgPath = configStore.getConfigPath(this.rootDir);
      if (!fs.existsSync(cfgPath)) return 0;
      return fs.statSync(cfgPath).mtimeMs || 0;
    } catch {
      return 0;
    }
  }

  async _handleEmptyTargetsExitCheck() {
    if (!this.exitWithOrca || this.state === 'stopping' || this.state === 'stopped') return false;
    if (this._sawOrcaConnected) {
      this._consecutiveEmptyTicks += 1;
      if (this._consecutiveEmptyTicks >= this.exitIdleMisses) {
        this._exitReason = 'orca_closed';
        this.logger('[daemon] Orca closed (idle misses reached); exiting cleanly with Orca.');
        await this.stop({ teardown: false });
        if (this.onExitWithOrca) this.onExitWithOrca('orca_closed');
        return true;
      }
      return false;
    }
    const elapsed = Date.now() - this._startedAt;
    if (elapsed >= this.startupGraceMs && (!this.watchOrcaPid || !isPidAlive(this.watchOrcaPid))) {
      this._exitReason = 'startup_timeout';
      this.logger('[daemon] Orca did not connect within startup grace window; exiting cleanly.');
      await this.stop({ teardown: false });
      if (this.onExitWithOrca) this.onExitWithOrca('startup_timeout');
      return true;
    }
    return false;
  }

  async syncOnce() {
    if (this.state === 'stopping' || this.state === 'stopped') return { ok: false, reason: this.state };
    if (this._ticking) return { ok: true, skipped: true };
    this._ticking = true;
    try {
      let cfg = this.readConfig();
      const diskMtimeBefore = this._readDiskConfigMtimeMs();
      const diskConfigHashBefore = fsSafe.sha256Text(JSON.stringify(cfg));
      const port = this.getActivePort();
      if (!port) {
        this._closeAllSessionsLocal();
        const exited = await this._handleEmptyTargetsExitCheck();
        return { ok: true, port: null, targets: 0, injected: 0, exited };
      }

      let targets = [];
      try {
        targets = await this.cdp.listOrcaPages(port);
      } catch {
        this._closeAllSessionsLocal();
        const exited = await this._handleEmptyTargetsExitCheck();
        return { ok: true, port, targets: 0, injected: 0, exited };
      }

      const activeIds = new Set(targets.map((t) => t.id || t.webSocketDebuggerUrl));
      for (const [id, entry] of [...this.sessions.entries()]) {
        if (!activeIds.has(id) || entry.session.closed) {
          this._dropSession(id);
        }
      }

      if (targets.length === 0) {
        const exited = await this._handleEmptyTargetsExitCheck();
        return { ok: true, port, targets: 0, injected: 0, exited };
      }

      this._sawOrcaConnected = true;
      this._consecutiveEmptyTicks = 0;

      // Ensure connected entries for all active Orca main targets
      const connectedEntries = [];
      for (const t of targets) {
        const entry = await this._ensureConnected(t);
        if (entry && !entry.session.closed) connectedEntries.push(entry);
      }

      // Phase A: Zero-Port Bidirectional UI Intent Sync (read unacked UI intents BEFORE pushing disk config down!)
      const diskHashChangedExternally =
        this._lastDiskConfigHash !== null && diskConfigHashBefore !== this._lastDiskConfigHash;
      const diskMtimeChangedExternally =
        this._lastDiskConfigWriteAt > 0 && diskMtimeBefore > this._lastDiskConfigWriteAt + 50;

      const pendingIntents = [];
      for (const entry of connectedEntries) {
        try {
          const intent = await entry.session
            .evaluate(
              '(() => { const i = window.__orcaPrismSettingsIntent; return i && typeof i === "object" ? { bootId: String(i.bootId || ""), rev: Number(i.rev) || 0, pending: i.pending === true, updatedAt: Number(i.updatedAt) || 0, config: i.config || null } : null; })()',
              false,
              2000
            )
            .catch(() => null);
          if (intent && intent.bootId && intent.bootId !== entry.lastIntentBootId) {
            entry.lastIntentBootId = intent.bootId;
            entry.lastAckedIntentRev = 0;
          }
          if (
            intent &&
            intent.pending === true &&
            intent.config &&
            intent.rev > (entry.lastAckedIntentRev || 0)
          ) {
            pendingIntents.push({ entry, intent });
          }
        } catch {}
      }

      const eligibleIntents = [];
      const supersededByDisk = [];
      for (const item of pendingIntents) {
        const intentOlderThanExternalDisk =
          diskHashChangedExternally ||
          (diskMtimeChangedExternally && diskMtimeBefore > item.intent.updatedAt) ||
          (this._lastDiskConfigHash === null && diskMtimeBefore > 0 && diskMtimeBefore > item.intent.updatedAt);
        if (intentOlderThanExternalDisk) {
          supersededByDisk.push(item);
        } else {
          eligibleIntents.push(item);
        }
      }

      // External disk edit (e.g. cli/toggle.mjs, even within 50ms NTFS mtime granularity) supersedes stale UI intents
      if (supersededByDisk.length > 0) {
        for (const { entry, intent } of supersededByDisk) {
          entry.lastAckedIntentRev = Math.max(entry.lastAckedIntentRev || 0, intent.rev);
          entry.appliedConfigHash = '';
          await entry.session
            .evaluate(`window.__orcaPrismCompanion?.ackSettingsIntent?.(${intent.rev})`, false, 1500)
            .catch(() => {});
        }
      }

      let newestItem = null;
      for (const item of eligibleIntents) {
        if (!newestItem || item.intent.updatedAt >= newestItem.intent.updatedAt) {
          newestItem = item;
        }
      }

      let persistedIntents = 0;
      if (newestItem) {
        try {
          cfg = configStore.writeCompanionConfig(this.rootDir, newestItem.intent.config);
          this._lastDiskConfigWriteAt = this._readDiskConfigMtimeMs() || Date.now();
          const newConfigHash = fsSafe.sha256Text(JSON.stringify(cfg));
          this._lastDiskConfigHash = newConfigHash;
          newestItem.entry.lastAckedIntentRev = Math.max(newestItem.entry.lastAckedIntentRev || 0, newestItem.intent.rev);
          newestItem.entry.appliedConfigHash = newConfigHash;
          await newestItem.entry.session
            .evaluate(`window.__orcaPrismCompanion?.ackSettingsIntent?.(${newestItem.intent.rev})`, false, 2000)
            .catch(() => {});
          // Ack ALL losing pending intents on sibling windows so Tick 2 NEVER overwrites disk with stale config
          for (const item of pendingIntents) {
            if (item.entry === newestItem.entry) continue;
            item.entry.lastAckedIntentRev = Math.max(item.entry.lastAckedIntentRev || 0, item.intent.rev);
            item.entry.appliedConfigHash = '';
            await item.entry.session
              .evaluate(`window.__orcaPrismCompanion?.ackSettingsIntent?.(${item.intent.rev})`, false, 1500)
              .catch(() => {});
          }
          // Force Phase B push to all other connected sibling windows
          for (const entry of connectedEntries) {
            if (entry === newestItem.entry) continue;
            entry.appliedConfigHash = '';
          }
          persistedIntents = 1;
          this.logger(`[daemon] persisted UI intent rev=${newestItem.intent.rev} (enabled=${cfg.enabled}, theme=${cfg.theme})`);
        } catch (err) {
          this.logger(`[daemon] failed to persist UI intent: ${err?.message || err}`);
        }
      } else {
        this._lastDiskConfigHash = diskConfigHashBefore;
        if (diskMtimeBefore > this._lastDiskConfigWriteAt) {
          this._lastDiskConfigWriteAt = diskMtimeBefore;
        }
      }

      // Phase B: Push authoritative config (Visual Standby when enabled:false keeps Settings UI + status-bar trigger reachable!)
      const bundle = this.bundleBuilder.buildCompanionBundle(cfg, { rootDir: this.bundleRootDir });
      const configHash = fsSafe.sha256Text(JSON.stringify(cfg));
      let injected = 0;
      let updated = 0;

      for (const entry of connectedEntries) {
        if (entry.session.closed) continue;
        try {
          const liveHash = await entry.session
            .evaluate('window.__orcaPrismCompanion && window.__orcaPrismCompanion.contentHash || ""', false, 2000)
            .catch(() => '');

          if (liveHash !== bundle.contentHash) {
            await this.cdp.replaceEntryNewDocScript(entry, 'companionScriptId', bundle.source);
            await entry.session.evaluate(bundle.source, false, 6000);
            entry.injectedHash = bundle.contentHash;
            entry.appliedConfigHash = configHash;
            entry.lastAckedIntentRev = 0;
            entry.lastIntentBootId = '';
            injected += 1;
            this.logger(`[daemon] injected ${bundle.contentHash.slice(0, 12)} into ${entry.targetId} (enabled=${cfg.enabled})`);
          } else {
            if (!entry.companionScriptId || entry.appliedConfigHash !== configHash || persistedIntents > 0) {
              await this.cdp.replaceEntryNewDocScript(entry, 'companionScriptId', bundle.source);
            }
            if (entry.appliedConfigHash !== configHash) {
              const applyExpr = this.bundleBuilder.buildConfigApplyExpression(cfg);
              await entry.session.evaluate(applyExpr, false, 3000);
              entry.appliedConfigHash = configHash;
              updated += 1;
            }
          }
        } catch (err) {
          this.logger(`[daemon] transient target sync error on ${entry.targetId}: ${err?.message || err}`);
          this._dropSession(entry.targetId);
        }
      }

      return {
        ok: true,
        port,
        targets: targets.length,
        injected,
        updated,
        persistedIntents,
        standby: !cfg.enabled,
        contentHash: bundle.contentHash,
      };
    } finally {
      this._ticking = false;
    }
  }

  async _ensureConnected(target) {
    const id = target.id || target.webSocketDebuggerUrl;
    const existing = this.sessions.get(id);
    if (existing && !existing.session.closed) return existing;
    try {
      const session = await this.cdp.CdpSession.connect(target.webSocketDebuggerUrl, 3000);
      await session.send('Page.enable', {}, 2500).catch(() => {});
      await session.send('Runtime.enable', {}, 2500).catch(() => {});
      const entry = {
        targetId: id,
        url: target.url || '',
        session,
        companionScriptId: null,
        injectedHash: '',
        appliedConfigHash: '',
        lastAckedIntentRev: 0,
      };
      session.onClose = () => {
        if (this.sessions.get(id) === entry) this.sessions.delete(id);
      };
      this.sessions.set(id, entry);
      return entry;
    } catch {
      return null;
    }
  }

  async _teardownEntry(entry) {
    if (!entry || !entry.session || entry.session.closed) return { disposed: false };
    try {
      await this.cdp.replaceEntryNewDocScript(entry, 'companionScriptId', null);
    } catch {}
    let report = { disposed: false };
    try {
      const expr = this.bundleBuilder.buildTeardownExpression();
      report = (await entry.session.evaluate(expr, false, 4000)) || { disposed: true };
    } catch {}
    entry.injectedHash = '';
    entry.appliedConfigHash = '';
    return report;
  }

  _dropSession(id) {
    const entry = this.sessions.get(id);
    if (!entry) return;
    this.sessions.delete(id);
    try { entry.session.close(); } catch {}
  }

  _closeAllSessionsLocal() {
    for (const id of [...this.sessions.keys()]) this._dropSession(id);
  }

  async teardownAllLiveTargets() {
    const reports = [];
    const seen = new Set();
    for (const entry of [...this.sessions.values()]) {
      seen.add(entry.targetId);
      reports.push({ targetId: entry.targetId, ...(await this._teardownEntry(entry)) });
    }
    const port = this.getActivePort();
    if (port) {
      const targets = await this.cdp.listOrcaPages(port).catch(() => []);
      for (const t of targets) {
        const id = t.id || t.webSocketDebuggerUrl;
        if (seen.has(id)) continue;
        const entry = await this._ensureConnected(t);
        if (!entry) continue;
        reports.push({ targetId: id, ...(await this._teardownEntry(entry)) });
      }
    }
    return reports;
  }

  async start({ once = false, registerSignals = true, forceLock = false } = {}) {
    if (this.state === 'running') return { started: true };
    const claim = this.pidLock.claim({ forceStopExisting: forceLock });
    if (!claim.claimed) {
      throw new Error(`Another Orca Companion daemon is already running (PID ${claim.existingPid})`);
    }
    this.state = 'running';
    this._startedAt = Date.now();
    this._sawOrcaConnected = false;
    this._consecutiveEmptyTicks = 0;
    this._lastDiskConfigWriteAt = this._readDiskConfigMtimeMs();

    if (registerSignals) {
      for (const sig of DAEMON_SHUTDOWN_SIGNALS) {
        const handler = () => {
          void this.stop({ teardown: true }).finally(() => process.exit(0));
        };
        process.on(sig, handler);
        this._signalHandlers.push({ sig, handler });
      }
    }

    const first = await this.syncOnce();
    if (once) {
      await this.stop({ teardown: false });
      return { started: true, once: true, first };
    }

    this._timer = setInterval(() => {
      if (!this.pidLock.isOwner()) {
        void this.stop({ teardown: false }).catch(() => {});
        return;
      }
      void this.syncOnce().catch((err) => {
        this.logger(`[daemon] poll tick error: ${err?.message || err}`);
      });
    }, this.pollIntervalMs);
    // Keep standalone daemon alive waiting for Orca CDP (P0-1); only unref when explicitly requested for embedded tests
    if (this.unrefTimer && this._timer && typeof this._timer.unref === 'function') {
      this._timer.unref();
    }
    return { started: true, first };
  }

  async stop({ teardown = false } = {}) {
    if (this.state === 'stopped') return { stopped: true, teardownReports: [] };
    this.state = 'stopping';
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    for (const { sig, handler } of this._signalHandlers) {
      process.off(sig, handler);
    }
    this._signalHandlers = [];

    let teardownReports = [];
    if (teardown) {
      teardownReports = await this.teardownAllLiveTargets();
    }
    this._closeAllSessionsLocal();
    this.pidLock.release();
    this.state = 'stopped';
    return { stopped: true, teardownReports };
  }
}

function parseDaemonArgs(argv) {
  const args = {
    once: false,
    port: 0,
    rootDir: DEFAULT_ROOT_DIR,
    teardown: false,
    force: false,
    exitWithOrca: false,
    watchOrcaPid: 0,
    pollIntervalMs: 0,
    startupGraceMs: 0,
    exitIdleMisses: 0,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--once') args.once = true;
    else if (a === '--teardown') args.teardown = true;
    else if (a === '--force') args.force = true;
    else if (a === '--exit-with-orca') args.exitWithOrca = true;
    else if (a === '--watch-orca-pid' && argv[i + 1]) args.watchOrcaPid = parseInt(argv[++i], 10) || 0;
    else if (a === '--poll-ms' && argv[i + 1]) args.pollIntervalMs = parseInt(argv[++i], 10) || 0;
    else if (a === '--startup-grace-ms' && argv[i + 1]) args.startupGraceMs = parseInt(argv[++i], 10) || 0;
    else if (a === '--exit-idle-misses' && argv[i + 1]) args.exitIdleMisses = parseInt(argv[++i], 10) || 0;
    else if (a === '--port' && argv[i + 1]) args.port = parseInt(argv[++i], 10) || 0;
    else if ((a === '--root' || a === '--state-dir') && argv[i + 1]) args.rootDir = path.resolve(argv[++i]);
  }
  return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const args = parseDaemonArgs(process.argv.slice(2));
  const daemon = new OrcaCompanionDaemon({
    rootDir: args.rootDir,
    port: args.port,
    exitWithOrca: args.exitWithOrca,
    watchOrcaPid: args.watchOrcaPid || null,
    pollIntervalMs: args.pollIntervalMs || undefined,
    startupGraceMs: args.startupGraceMs || undefined,
    exitIdleMisses: args.exitIdleMisses || undefined,
    onExitWithOrca: () => process.exit(0),
    logger: (msg) => console.log(msg),
  });
  (async () => {
    if (args.teardown) {
      const reports = await daemon.teardownAllLiveTargets();
      await daemon.stop({ teardown: false });
      console.log(JSON.stringify({ teardown: true, reports }, null, 2));
      return;
    }
    const res = await daemon.start({ once: args.once, forceLock: args.force });
    if (args.once) {
      console.log(JSON.stringify(res, null, 2));
    }
  })().catch((err) => {
    console.error(`[orca-companion-daemon] ${err.message}`);
    process.exit(1);
  });
}
