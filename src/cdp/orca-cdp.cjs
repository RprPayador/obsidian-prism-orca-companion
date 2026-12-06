// Pure Node 127.0.0.1 loopback CDP client for Orca Desktop (ADR-002 strict Page.*/Runtime.*/Target.* allowlist)
'use strict';

const fs = require('fs');
const { ORCA_PORT_FILE } = require('../utils/fs-safe.cjs');

// Hard ADR-002 allowlist: ONLY Page.*, Runtime.*, Target.* are permitted.
const ALLOWED_CDP_DOMAINS = Object.freeze(new Set(['Page', 'Runtime', 'Target']));
const CDP_METHOD_SYNTAX_RE = /^([A-Z][A-Za-z0-9]+)\.([a-z][A-Za-z0-9]+)$/;
const LOOPBACK_WS_RE = /^wss?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?(?:\/|$)/i;
const ORCA_MAIN_WINDOW_URL_RE = /^file:\/\/(?:localhost)?\/.*\/out\/renderer\/index\.html(?:[?#].*)?$/i;

function isAllowedCdpMethod(method) {
  const m = CDP_METHOD_SYNTAX_RE.exec(String(method || '').trim());
  if (!m) return false;
  return ALLOWED_CDP_DOMAINS.has(m[1]);
}

function assertAllowedCdpMethod(method) {
  if (!isAllowedCdpMethod(method)) {
    throw new Error(`CDP method blocked by ADR-002 allowlist (only Page.*/Runtime.*/Target.* allowed): ${String(method)}`);
  }
}

function isLoopbackWsUrl(wsUrl) {
  return LOOPBACK_WS_RE.test(String(wsUrl || '').trim());
}

function readOrcaDevToolsPort(portFile = ORCA_PORT_FILE) {
  if (process.env.ORCA_CDP_PORT) {
    const p = parseInt(process.env.ORCA_CDP_PORT, 10);
    if (Number.isInteger(p) && p > 0 && p <= 65535) return p;
  }
  try {
    const raw = fs.readFileSync(portFile, 'utf8');
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return null;
    const port = parseInt(lines[0], 10);
    if (!Number.isInteger(port) || port <= 0 || port > 65535) return null;
    return port;
  } catch {
    return null;
  }
}

function readOrcaDevToolsActivePortInfo(portFile = ORCA_PORT_FILE) {
  try {
    const raw = fs.readFileSync(portFile, 'utf8');
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const port = parseInt(lines[0] || '', 10);
    if (!Number.isInteger(port) || port <= 0 || port > 65535) return null;
    const wsPath = lines[1] || '';
    return {
      port,
      wsPath,
      browserWsUrl: wsPath.startsWith('/') ? `ws://127.0.0.1:${port}${wsPath}` : null,
      portFile,
    };
  } catch {
    return null;
  }
}

// Strict target filter: ONLY main Orca window file://*/out/renderer/index.html
// Explicitly excludes popout.html, devtools://, plugin iframes, webviews, workers, and remote URLs.
function isEligibleOrcaTarget(target) {
  if (!target || target.type !== 'page' || !target.webSocketDebuggerUrl) return false;
  if (!isLoopbackWsUrl(target.webSocketDebuggerUrl)) return false;
  const url = String(target.url || '').trim();
  if (!url) return false;
  const lowUrl = url.toLowerCase();
  if (
    lowUrl.startsWith('devtools://') ||
    lowUrl.startsWith('data:') ||
    lowUrl.startsWith('about:') ||
    lowUrl.startsWith('chrome:') ||
    lowUrl.startsWith('chrome-extension:') ||
    lowUrl.startsWith('edge:') ||
    lowUrl.startsWith('blob:') ||
    lowUrl.startsWith('plugin:') ||
    lowUrl.startsWith('orca-preview:') ||
    lowUrl.startsWith('http://') ||
    lowUrl.startsWith('https://')
  ) {
    return false;
  }
  if (/popout\.html(?:[?#]|$)/i.test(lowUrl)) return false;
  return ORCA_MAIN_WINDOW_URL_RE.test(url);
}

async function listOrcaPages(port, opts = {}) {
  const p = Number(port);
  if (!Number.isInteger(p) || p <= 0 || p > 65535) return [];
  const timeoutMs = Number(opts.timeoutMs) || 2000;
  const res = await fetch(`http://127.0.0.1:${p}/json/list`, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) return [];
  const targets = await res.json();
  if (!Array.isArray(targets)) return [];
  const filterFn = typeof opts.filter === 'function' ? opts.filter : isEligibleOrcaTarget;
  return targets.filter(filterFn);
}

async function getOrcaBrowserVersion(port, opts = {}) {
  const p = Number(port);
  if (!Number.isInteger(p) || p <= 0 || p > 65535) return null;
  try {
    const res = await fetch(`http://127.0.0.1:${p}/json/version`, {
      signal: AbortSignal.timeout(Number(opts.timeoutMs) || 1500),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

class CdpSession {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.closed = false;
    this.onClose = null;
    this.listeners = new Map();
    this.sessionListeners = new Map();
    this._childSessions = new Map();

    ws.addEventListener('message', (evt) => {
      let msg;
      try {
        msg = JSON.parse(typeof evt.data === 'string' ? evt.data : String(evt.data));
      } catch {
        return;
      }
      if (msg.method) {
        if (msg.sessionId) {
          const sMap = this.sessionListeners.get(msg.sessionId);
          if (sMap) {
            for (const cb of sMap.get(msg.method) || []) cb(msg.params);
          }
          return;
        }
        for (const cb of this.listeners.get(msg.method) || []) cb(msg.params);
        return;
      }
      const p = msg.id && this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else p.resolve(msg.result);
    });

    const markClosed = (reason) => {
      if (this.closed) return;
      this.closed = true;
      for (const p of this.pending.values()) {
        clearTimeout(p.timer);
        p.reject(new Error(reason || 'CDP connection closed'));
      }
      this.pending.clear();
      const children = [...this._childSessions.values()];
      this._childSessions.clear();
      this.sessionListeners.clear();
      for (const ch of children) {
        try { ch.detachLocal(); } catch {}
      }
      if (this.onClose) {
        try { this.onClose(); } catch {}
      }
    };
    ws.addEventListener('close', () => markClosed('CDP connection closed'));
    ws.addEventListener('error', () => markClosed('CDP socket error'));
  }

  static connect(wsUrl, timeoutMs = 3000) {
    if (!isLoopbackWsUrl(wsUrl)) {
      return Promise.reject(new Error(`Refusing non-loopback CDP WebSocket URL: ${String(wsUrl)}`));
    }
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error('CDP connect timeout'));
      }, timeoutMs);
      if (timer && typeof timer.unref === 'function') timer.unref();
      ws.addEventListener(
        'open',
        () => {
          clearTimeout(timer);
          resolve(new CdpSession(ws));
        },
        { once: true }
      );
      ws.addEventListener(
        'error',
        () => {
          clearTimeout(timer);
          reject(new Error('CDP connect failed'));
        },
        { once: true }
      );
    });
  }

  send(method, params = {}, timeoutMs = 5000, sessionId = null) {
    try {
      assertAllowedCdpMethod(method);
    } catch (err) {
      return Promise.reject(err);
    }
    if (this.closed) return Promise.reject(new Error('CDP connection closed'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP ${method} timeout`));
      }, timeoutMs);
      if (timer && typeof timer.unref === 'function') timer.unref();
      this.pending.set(id, { resolve, reject, timer });
      try {
        const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
        this.ws.send(JSON.stringify(payload));
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err);
      }
    });
  }

  on(method, callback) {
    assertAllowedCdpMethod(method);
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(callback);
  }

  onSessionEvent(sessionId, method, callback) {
    assertAllowedCdpMethod(method);
    if (!sessionId || typeof callback !== 'function') return;
    let sMap = this.sessionListeners.get(sessionId);
    if (!sMap) {
      sMap = new Map();
      this.sessionListeners.set(sessionId, sMap);
    }
    if (!sMap.has(method)) sMap.set(method, []);
    sMap.get(method).push(callback);
  }

  offSession(sessionId) {
    if (!sessionId) return;
    this.sessionListeners.delete(sessionId);
    this._childSessions.delete(sessionId);
  }

  async evaluate(expression, awaitPromise = false, timeoutMs = 5000) {
    const res = await this.send(
      'Runtime.evaluate',
      {
        expression,
        returnByValue: true,
        awaitPromise,
      },
      timeoutMs
    );
    if (res && res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Runtime.evaluate exception');
    }
    return res && res.result ? res.result.value : undefined;
  }

  close() {
    if (!this.closed) {
      try { this.ws.close(); } catch {}
    }
  }
}

async function removeNewDocScript(session, identifier) {
  if (!identifier) return true;
  try {
    await session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    return true;
  } catch (err) {
    return /^(?:Script not found|No script with given (?:id|identifier))\.?$/i.test(String(err?.message || ''));
  }
}

const newDocScriptLocks = new WeakMap();

// Per-entry serialized Page.removeScriptToEvaluateOnNewDocument -> Page.addScriptToEvaluateOnNewDocument (R8 GO pattern)
async function replaceEntryNewDocScript(entry, scriptProp, source, sessionOverride = null) {
  if (!entry || !scriptProp) return null;
  const session = sessionOverride || entry.session;
  let locks = newDocScriptLocks.get(entry);
  const prev = locks?.get(scriptProp);
  if (!prev && !source && !entry[scriptProp]) return null;
  if (!locks) newDocScriptLocks.set(entry, (locks = new Map()));
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  locks.set(scriptProp, gate);
  await prev;
  try {
    if (!session || session.closed) return null;
    const identifier = entry[scriptProp];
    if (identifier && !(await removeNewDocScript(session, identifier))) return null;
    entry[scriptProp] = null;
    if (!source || session.closed) return null;
    const add = await session.send('Page.addScriptToEvaluateOnNewDocument', { source }).catch(() => null);
    entry[scriptProp] = add?.identifier || null;
    return entry[scriptProp];
  } finally {
    if (locks.get(scriptProp) === gate) locks.delete(scriptProp);
    if (!locks.size) newDocScriptLocks.delete(entry);
    release();
  }
}

module.exports = {
  ORCA_PORT_FILE,
  ALLOWED_CDP_DOMAINS,
  isAllowedCdpMethod,
  assertAllowedCdpMethod,
  isLoopbackWsUrl,
  readOrcaDevToolsPort,
  readOrcaDevToolsActivePortInfo,
  isEligibleOrcaTarget,
  listOrcaPages,
  getOrcaBrowserVersion,
  CdpSession,
  removeNewDocScript,
  replaceEntryNewDocScript,
};
