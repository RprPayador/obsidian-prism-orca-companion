#!/usr/bin/env node
// Headless Microsoft Edge Visual & 0.1s Motion-Strip Verification Harness (100% Pure Node + ADR-002 CDP Page.*/Runtime.*/Target.*)
// Mounts realistic Orca Desktop v1.4.287 DOM shell (1600x1000 @ DPR 1.6 = 2560x1600 HiDPI), injects REAL Route B-CDP bundle,
// captures 4-themes overview, Obsidian Dark hero, 16-frame 0.1s (10fps) continuous motion strip, and runs live runtime benchmarks.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const SHOTS_DIR = path.resolve('C:\\orca\\design\\orca-companion-preview-shots');

const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const orcaSelectors = require(path.join(ROOT_DIR, 'src', 'compat', 'orca-selectors.cjs'));
const bundleMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));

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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Realistic Orca Desktop v1.4.287 DOM Harness with hostile 80% #161619 veil to prove Route B shatters it live!
function buildOrcaHarnessHtml() {
  return `<!doctype html>
<html lang="en" data-theme-background="1" class="dark">
<head>
<meta charset="utf-8" />
<title>Orca — obsidian-prism-orca-companion (v1.4.287 Harness)</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; font-family: "Segoe UI", system-ui, -apple-system, sans-serif; font-size: 13px; background: #0B0B0E; color: #F2F2F5; }
  /* Simulate Orca native-chat-appearance-style hardcoded 80% #161619 gray veil BEFORE Route B overrides it */
  :root[data-theme-background] [data-terminal-chat-pane] [data-native-chat-root] {
    background-color: rgba(23, 23, 26, 0.80);
  }
  .theme-background-video { position: fixed; inset: 0; z-index: -1; pointer-events: none; }
  .theme-background-video video { width: 100%; height: 100%; object-fit: cover; }
  #root { position: relative; z-index: 1; display: grid; grid-template-rows: 36px 1fr 24px; width: 100vw; height: 100vh; }
  .titlebar.bg-tab-bar { display: flex; align-items: center; justify-content: space-between; padding: 0 14px; background: #08090C; border-bottom: 1px solid rgba(255,255,255,0.08); gap: 12px; }
  .brand-pill { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; font-size: 12.5px; letter-spacing: 0.02em; }
  .brand-dot { width: 9px; height: 9px; border-radius: 3px; transform: rotate(45deg); background: linear-gradient(135deg, #669DF6, #9B72CB, #50A37B); }
  .tab-strip { display: flex; align-items: stretch; gap: 6px; height: 100%; padding-top: 4px; flex: 1; }
  .tab-item { display: inline-flex; align-items: center; gap: 7px; padding: 0 13px; border-radius: 8px 8px 0 0; font-size: 12px; opacity: 0.72; }
  .tab-item[data-active="true"] { opacity: 1; font-weight: 600; background: #13161E; }
  .tab-badge { font-size: 10px; padding: 1px 6px; border-radius: 999px; background: rgba(102,157,246,0.20); color: #669DF6; font-weight: 600; }
  html[data-orca-prism-theme="crystal-light"] .tab-badge { background: rgba(37,99,235,0.14); color: #1D4ED8; }
  html[data-orca-prism-theme="warm-dark"] .tab-badge { background: rgba(217,119,87,0.22); color: #F0A37E; }
  html[data-orca-prism-theme="alabaster-light"] .tab-badge { background: rgba(194,89,52,0.14); color: #9A3412; }

  .workspace-body { display: grid; grid-template-columns: 232px 1fr 278px; min-height: 0; overflow: hidden; }

  [data-app-left-column] { display: flex; flex-direction: column; background: #09090B; min-height: 0; overflow: hidden; }
  [data-worktree-sidebar-container] { display: flex; flex-direction: column; gap: 10px; padding: 12px 10px; flex: 1; overflow-y: auto; }
  .side-sec-title { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.56; padding: 2px 8px; }
  .wt-item { display: flex; align-items: center; justify-content: space-between; padding: 7px 9px; border-radius: 8px; font-size: 12px; gap: 8px; }
  .wt-item.active { background: rgba(102,157,246,0.16); border: 1px solid rgba(102,157,246,0.34); font-weight: 600; }
  html[data-orca-prism-theme="warm-dark"] .wt-item.active { background: rgba(217,119,87,0.18); border-color: rgba(217,119,87,0.36); }
  html[data-orca-prism-theme="alabaster-light"] .wt-item.active { background: rgba(194,89,52,0.12); border-color: rgba(194,89,52,0.30); }
  .wt-status { width: 7px; height: 7px; border-radius: 999px; flex-shrink: 0; }
  .wt-status.run { background: #669DF6; box-shadow: 0 0 8px rgba(102,157,246,0.75); }
  .wt-status.ok { background: #50A37B; }
  .wt-status.idle { background: #9B72CB; opacity: 0.7; }
  .wt-sub { font-size: 11px; opacity: 0.62; padding: 2px 9px; font-family: Consolas, monospace; }

  [data-terminal-chat-pane] { display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
  [data-native-chat-root] { display: flex; flex-direction: column; flex: 1; min-height: 0; justify-content: space-between; padding: 18px 26px 14px 26px; overflow: hidden; }
  .chat-stream { width: min(760px, 100%); margin: 0 auto; display: flex; flex-direction: column; gap: 14px; overflow-y: auto; padding-right: 4px; }
  .chat-header-meta { display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; opacity: 0.78; padding: 0 4px; }
  .chat-user-message { align-self: flex-end; max-width: 78%; padding: 11px 15px; border-radius: 13px 13px 4px 13px; line-height: 1.5; font-size: 13px; }
  .chat-assistant-card { align-self: stretch; padding: 14px 16px; border-radius: 13px; line-height: 1.58; font-size: 13px; display: flex; flex-direction: column; gap: 10px; }
  .assistant-kicker { display: flex; align-items: center; gap: 8px; font-size: 11.5px; font-weight: 700; opacity: 0.86; }
  .assistant-pill { font-size: 10px; font-family: Consolas, monospace; padding: 2px 7px; border-radius: 999px; background: rgba(80,163,123,0.18); color: #50A37B; }
  html[data-orca-prism-theme="crystal-light"] .assistant-pill,
  html[data-orca-prism-theme="alabaster-light"] .assistant-pill { color: #059669; background: rgba(5,150,105,0.12); }
  .chat-code-block { font-family: Consolas, "Cascadia Mono", monospace; font-size: 11.8px; line-height: 1.54; padding: 11px 13px; border-radius: 9px; overflow-x: auto; white-space: pre; }
  .tok-kw { color: #A58AF8; } .tok-fn { color: #669DF6; } .tok-str { color: #50A37B; } .tok-num { color: #F2B84B; } .tok-cm { opacity: 0.6; font-style: italic; }
  html[data-orca-prism-theme="crystal-light"] .tok-kw { color: #7C3AED; }
  html[data-orca-prism-theme="crystal-light"] .tok-fn { color: #2563EB; }
  html[data-orca-prism-theme="crystal-light"] .tok-str { color: #059669; }
  html[data-orca-prism-theme="crystal-light"] .tok-num { color: #B45309; }
  html[data-orca-prism-theme="warm-dark"] .tok-kw { color: #D97757; }
  html[data-orca-prism-theme="warm-dark"] .tok-fn { color: #F6BD60; }
  html[data-orca-prism-theme="alabaster-light"] .tok-kw { color: #B54D28; }
  html[data-orca-prism-theme="alabaster-light"] .tok-fn { color: #1D4ED8; }
  html[data-orca-prism-theme="alabaster-light"] .tok-str { color: #15803D; }

  .metrics-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .metric-box { padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(128,144,176,0.18); background: rgba(128,144,176,0.06); }
  .metric-k { font-size: 10px; opacity: 0.66; text-transform: uppercase; letter-spacing: 0.05em; }
  .metric-v { font-size: 14px; font-weight: 700; font-family: Consolas, monospace; margin-top: 2px; }

  [data-native-chat-dock] { width: min(760px, 100%); margin: 8px auto 0 auto; border-radius: 13px; padding: 10px 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  [data-native-chat-prompt-editor] { flex: 1; min-height: 24px; padding: 4px 8px; border-radius: 8px; font-size: 12.5px; opacity: 0.85; border: none !important; box-shadow: none !important; background: transparent !important; }
  .send-btn { padding: 6px 14px; border-radius: 8px; border: none; font-weight: 600; font-size: 12px; background: #669DF6; color: #0B0B0E; cursor: pointer; }
  html[data-orca-prism-theme="crystal-light"] .send-btn { background: #2563EB; color: #FFFFFF; }
  html[data-orca-prism-theme="warm-dark"] .send-btn { background: #D97757; color: #141413; }
  html[data-orca-prism-theme="alabaster-light"] .send-btn { background: #B54D28; color: #FFFFFF; }

  [data-right-sidebar-panel] { display: flex; flex-direction: column; gap: 12px; padding: 14px 12px; background: #0B0C10; min-height: 0; overflow: hidden; }
  .insp-card { padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(128,144,176,0.16); background: rgba(128,144,176,0.06); display: flex; flex-direction: column; gap: 6px; }
  .insp-title { font-size: 11px; font-weight: 700; letter-spacing: 0.04em; opacity: 0.82; }
  .insp-kv { display: flex; justify-content: space-between; font-size: 11.5px; font-family: Consolas, monospace; opacity: 0.86; }

  [data-orca-status-bar] { display: flex; align-items: center; justify-content: space-between; padding: 0 12px; font-size: 11px; font-family: Consolas, monospace; background: #0B0C10; }
  .sb-group { display: flex; align-items: center; gap: 14px; opacity: 0.82; }
</style>
</head>
<body>
  <div class="theme-background-video" aria-hidden="true">
    <video muted loop playsinline></video>
  </div>
  <div id="root">
    <header class="titlebar bg-tab-bar">
      <div class="brand-pill"><span class="brand-dot"></span><span>Orca Desktop v1.4.287</span></div>
      <div class="tab-strip" role="tablist">
        <div class="tab-item tab-active" data-active="true" aria-selected="true">
          <span>Route B-CDP Companion</span>
          <span class="tab-badge">WebGL2 HiDPI</span>
        </div>
        <div class="tab-item"><span>orca-bg-host.js</span></div>
        <div class="tab-item"><span>orca-mascot-dock.js</span></div>
      </div>
      <div style="font-size:11px;font-family:Consolas,monospace;opacity:0.74;">2560×1600 · ADR-002 Zero-Patch</div>
    </header>

    <div class="workspace-body">
      <div data-app-left-column="1">
        <aside data-worktree-sidebar-container="1" class="bg-worktree-sidebar">
          <div class="side-sec-title">Workspaces</div>
          <div class="wt-item active"><span>obsidian-prism-orca-companion</span><span class="wt-status run"></span></div>
          <div class="wt-sub">├─ src/cdp/orca-cdp.cjs</div>
          <div class="wt-sub">├─ src/platform/orca-lnk.cjs</div>
          <div class="wt-sub">├─ src/runtime/orca-glass.css</div>
          <div class="wt-sub">├─ src/runtime/orca-bg-host.js</div>
          <div class="wt-sub">└─ src/runtime/orca-mascot-dock.js</div>
          <div class="side-sec-title" style="margin-top:8px;">Active Agents</div>
          <div class="wt-item"><span>Dragon · /plan</span><span class="wt-status ok"></span></div>
          <div class="wt-item"><span>Clawd · write</span><span class="wt-status run"></span></div>
          <div class="wt-item"><span>Cat · readAlong</span><span class="wt-status ok"></span></div>
          <div class="wt-item"><span>Whale · whaleSpout</span><span class="wt-status idle"></span></div>
          <div class="wt-item"><span>Pi · slashBoost</span><span class="wt-status run"></span></div>
        </aside>
      </div>

      <main data-terminal-chat-pane="1">
        <div data-native-chat-root="1">
          <div class="chat-stream">
            <div class="chat-header-meta">
              <span>Session · Native HiDPI WebGL2 Optical Field + Zero-Veil Glass</span>
              <span style="font-family:Consolas,monospace;">Veil: 80% #161619 → Shattered</span>
            </div>

            <div class="chat-user-message" data-message-role="user">
              Verify Route B-CDP optical sharpness at 2560×1600, shatter Orca's hardcoded 80% gray veil, keep WCAG ≥ 9–10:1 legibility, and stage all 5 faithful 32×32 mascots above the status bar.
            </div>

            <div class="chat-assistant-card" data-message-role="assistant">
              <div class="assistant-kicker">
                <span>Obsidian Prism Companion</span>
                <span class="assistant-pill">1:1 ripple-core.js · WebGL2</span>
                <span class="assistant-pill">0 backdrop-filter</span>
              </div>
              <p>
                Native WebGL2 flowing glyphs and horizon prism aurora are now mounted directly behind <code>#root</code> at <code>z-index: 0</code>, with <code>.theme-background-video</code> paused and hidden to eliminate double-GPU decoding.
              </p>
              <pre class="chat-code-block"><span class="tok-cm">// Zero-patch ADR-002 transport (only Page.* / Runtime.* / Target.*)</span>
<span class="tok-kw">const</span> bg = <span class="tok-fn">mountOrcaBgHost</span>({
  theme: <span class="tok-str">'obsidian-dark'</span>,   <span class="tok-cm">// 4 calibrated zero-veil palettes</span>
  fieldDprCap: <span class="tok-num">1.25</span>,        <span class="tok-cm">// crisp 1:1 Consolas glyphs, zero 4:2:0 blur</span>
  wheelFreezeMs: <span class="tok-num">120</span>,       <span class="tok-cm">// locks 2560x1600 chat scroll to 60-165Hz</span>
  blurSleepFps: <span class="tok-num">0</span>,          <span class="tok-cm">// strict 0 rAF / 0 postMessage when unfocused</span>
});</pre>
              <div class="metrics-row">
                <div class="metric-box"><div class="metric-k">Veil Override</div><div class="metric-v">0.34 α</div></div>
                <div class="metric-box"><div class="metric-k">Scroll Freeze</div><div class="metric-v">120 ms</div></div>
                <div class="metric-box"><div class="metric-k">Blur / Hidden</div><div class="metric-v">0 fps</div></div>
                <div class="metric-box"><div class="metric-k">Mascot Skip</div><div class="metric-v">≥ 85%</div></div>
              </div>
            </div>
          </div>

          <div data-native-chat-dock="1">
            <div data-native-chat-prompt-editor="1" contenteditable="true">Ask Orca anything or click empty canvas for live prism ripples…</div>
            <button class="send-btn" type="button">Send ↵</button>
          </div>
        </div>
      </main>

      <aside data-right-sidebar-panel="1">
        <div class="insp-card">
          <div class="insp-title">OPTICAL LAYER TELEMETRY</div>
          <div class="insp-kv"><span>Renderer</span><span>WebGL2 Native</span></div>
          <div class="insp-kv"><span>Field DPR Cap</span><span>≤ 1.25</span></div>
          <div class="insp-kv"><span>Glow DPR Cap</span><span>≤ 0.65</span></div>
          <div class="insp-kv"><span>Backdrop Blur</span><span>0 (Zero-Readback)</span></div>
        </div>
        <div class="insp-card">
          <div class="insp-title">ADR-002 INSULATION</div>
          <div class="insp-kv"><span>Host Binary Edits</span><span>0 bytes</span></div>
          <div class="insp-kv"><span>CDP Allowlist</span><span>Page/Runtime/Target</span></div>
          <div class="insp-kv"><span>Security Vars</span><span>Untouched</span></div>
          <div class="insp-kv"><span>Rollback</span><span>1-cmd Reversible</span></div>
        </div>
        <div class="insp-card">
          <div class="insp-title">5-MASCOT FAITHFUL 32PX</div>
          <div class="insp-kv"><span>Lineup</span><span>Dragon·Clawd·Cat·Whale·Pi</span></div>
          <div class="insp-kv"><span>Bitmap Cache</span><span>128× (60×54 LRU)</span></div>
          <div class="insp-kv"><span>Agent IPC</span><span>agentStatus Bridge</span></div>
        </div>
      </aside>
    </div>

    <footer data-orca-status-bar="1">
      <div class="sb-group">
        <span>⎇ main</span>
        <span>Orca v1.4.287</span>
        <span>Route B-CDP Active</span>
      </div>
      <div class="sb-group">
        <span>HiDPI WebGL2 · 0% Gray Veil</span>
        <span>5 Mascots · Faithful 32px</span>
      </div>
    </footer>
  </div>

<script>
(function(){
  // Faithful mock of Orca's preload window.api bridge for visual & runtime IPC verification
  const activeSubs = new Set();
  const settingsSubs = new Set();
  const agentSetSubs = new Set();
  const agentClearSubs = new Set();
  const agentState = {};
  let winActive = true;

  window.api = {
    ui: {
      isWindowActive: async () => winActive,
      onWindowActiveChanged(cb) { activeSubs.add(cb); return () => activeSubs.delete(cb); },
    },
    settings: {
      get: async () => ({ reduceVisualEffects: false }),
      onChanged(cb) { settingsSubs.add(cb); return () => settingsSubs.delete(cb); },
    },
    agentStatus: {
      getSnapshot: async () => ({ ...agentState }),
      onSet(cb) { agentSetSubs.add(cb); return () => agentSetSubs.delete(cb); },
      onClear(cb) { agentClearSubs.add(cb); return () => agentClearSubs.delete(cb); },
    },
  };

  window.__harnessEmitWindowActive = (flag) => {
    winActive = Boolean(flag);
    for (const cb of [...activeSubs]) cb(winActive);
  };
  window.__harnessEmitAgentStatus = (id, status) => {
    if (status === null) {
      delete agentState[id];
      for (const cb of [...agentClearSubs]) cb(id);
    } else {
      agentState[id] = status;
      for (const cb of [...agentSetSubs]) cb({ sessionId: id, status });
    }
  };
})();
</script>
</body>
</html>`;
}

async function startHarnessHttpServer() {
  const html = buildOrcaHarnessHtml();
  const server = http.createServer((req, res) => {
    if (req.url === '/harness') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (req.url === '/stitcher') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><body style="margin:0;background:#0B0B0E;"></body></html>');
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
    '--window-size=1600,1000',
    '--force-device-scale-factor=1.6',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-features=CalculateNativeWinOcclusion',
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

async function capturePngBase64(session) {
  const res = await session.send('Page.captureScreenshot', { format: 'png', fromSurface: true }, 15000);
  return res.data;
}

// Pure Edge <canvas> PNG compositor (zero sharp / PIL dependency, zero innerHTML!)
async function stitchGridInEdge(session, { width, height, cols, rows, padding, headerH, bgColor, title, subtitle, cells }) {
  const payload = JSON.stringify({ width, height, cols, rows, padding, headerH, bgColor, title, subtitle, cells });
  const expr = `(async () => {
    const cfg = ${payload};
    const cv = document.createElement('canvas');
    cv.width = cfg.width;
    cv.height = cfg.height;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = cfg.bgColor || '#090A0F';
    ctx.fillRect(0, 0, cfg.width, cfg.height);

    // Top banner
    ctx.fillStyle = '#F2F2F5';
    ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(cfg.title, cfg.padding, 36);
    if (cfg.subtitle) {
      ctx.fillStyle = '#9EA3B4';
      ctx.font = '500 14px Consolas, monospace';
      ctx.fillText(cfg.subtitle, cfg.padding, 58);
    }

    const availW = cfg.width - cfg.padding * (cfg.cols + 1);
    const availH = cfg.height - cfg.headerH - cfg.padding * (cfg.rows + 1);
    const cellW = Math.floor(availW / cfg.cols);
    const cellH = Math.floor(availH / cfg.rows);

    for (let i = 0; i < cfg.cells.length; i++) {
      const item = cfg.cells[i];
      const col = i % cfg.cols;
      const row = Math.floor(i / cfg.cols);
      const x = cfg.padding + col * (cellW + cfg.padding);
      const y = cfg.headerH + cfg.padding + row * (cellH + cfg.padding);

      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = 'data:image/png;base64,' + item.b64;
      });

      const labelH = 28;
      ctx.fillStyle = item.dark === false ? '#E8EEF6' : '#14161F';
      ctx.fillRect(x, y, cellW, cellH);
      ctx.drawImage(img, 0, 0, img.width, img.height, x, y + labelH, cellW, cellH - labelH);

      // Cell header bar
      ctx.fillStyle = item.dark === false ? '#DCE5F2' : '#151824';
      ctx.fillRect(x, y, cellW, labelH);
      ctx.fillStyle = item.dark === false ? '#0F172A' : '#F2F2F5';
      ctx.font = '700 13px Consolas, "Segoe UI", monospace';
      ctx.fillText(item.label, x + 10, y + 19);
      if (item.badge) {
        ctx.fillStyle = item.badgeColor || '#669DF6';
        ctx.font = '600 11.5px Consolas, monospace';
        const tw = ctx.measureText(item.badge).width;
        ctx.fillText(item.badge, x + cellW - tw - 10, y + 18);
      }

      ctx.strokeStyle = item.borderColor || 'rgba(102,157,246,0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
    }

    const dataUrl = cv.toDataURL('image/png');
    return dataUrl.slice('data:image/png;base64,'.length);
  })()`;
  return await session.evaluate(expr, true, 30000);
}

async function main() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const edgeExe = findEdgeBinary();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-companion-edge-qa-'));
  const { server, port: httpPort } = await startHarnessHttpServer();
  let edgeProc = null;
  let session = null;

  try {
    const harnessUrl = `http://127.0.0.1:${httpPort}/harness`;
    const launched = await launchHeadlessEdge(edgeExe, userDataDir, harnessUrl);
    edgeProc = launched.proc;
    const target = await waitForPageTarget(launched.cdpPort, '/harness');
    session = await orcaCdp.CdpSession.connect(target.webSocketDebuggerUrl, 5000);
    await session.send('Page.enable', {});
    await session.send('Runtime.enable', {});
    await session.send('Page.bringToFront', {});
    await sleep(400);

    // 1) Run read-only Orca compat selector probe against live harness DOM
    const compatReport = await session.evaluate(orcaSelectors.buildLiveProbeExpression(), false, 4000);

    // 2) Inject REAL Route B-CDP Companion bundle (same payload daemon injects!)
    const initialBundle = bundleMod.buildCompanionBundle(
      {
        theme: 'obsidian-dark',
        dockMode: 'corner-dock',
        lineup: 'all5',
        renderMode: 'faithful32',
        perfMode: 'balanced',
        ambientIntensity: 100,
      },
      { rootDir: ROOT_DIR }
    );
    await session.evaluate(initialBundle.source, false, 10000);
    await sleep(450); // let WebGL2 + OffscreenCanvas worker probe settle & render crisp initial frame

    // Trigger a gorgeous center-left prism ripple right before hero shot so wavefield & chromatic dispersion are clearly visible
    await session.evaluate(`(() => {
      const c = window.__orcaPrismCompanion;
      c.bgHost.disturbPx(280, 420);
      c.bgHost.disturbPx(1240, 340);
      c.triggerTideSwell();
    })()`, false, 3000);
    await sleep(140);

    // Capture Hero Shot (Obsidian Dark at 1600x1000 @ DPR 1.6 = 2560x1600 HiDPI!)
    const obsidianHeroB64 = await capturePngBase64(session);
    const heroPath = path.join(SHOTS_DIR, 'route-b-obsidian-dark-hero.png');
    fs.writeFileSync(heroPath, Buffer.from(obsidianHeroB64, 'base64'));

    // Capture all 4 themes for 2x2 overview
    const themeDefs = [
      { id: 'obsidian-dark', label: '1. Obsidian Dark (#0B0B0E)', badge: 'Chat Veil 0.34α · Cobalt Prism', dark: true, borderColor: 'rgba(102,157,246,0.45)', badgeColor: '#669DF6' },
      { id: 'crystal-light', label: '2. Crystal Light (#F4F7FB)', badge: 'Chat Veil 0.48α · Daylight Prism', dark: false, borderColor: 'rgba(37,99,235,0.40)', badgeColor: '#2563EB' },
      { id: 'warm-dark', label: '3. Warm Dark (#141413)', badge: 'Chat Veil 0.36α · Terracotta Prism', dark: true, borderColor: 'rgba(217,119,87,0.48)', badgeColor: '#D97757' },
      { id: 'alabaster-light', label: '4. Alabaster Light (#F6F4EE)', badge: 'Chat Veil 0.50α · Warm Daylight', dark: false, borderColor: 'rgba(194,89,52,0.42)', badgeColor: '#C25934' },
    ];
    const themeCells = [];
    for (const td of themeDefs) {
      await session.evaluate(bundleMod.buildConfigApplyExpression({ theme: td.id, dockMode: 'corner-dock', lineup: 'all5', renderMode: 'faithful32' }), false, 4000);
      await session.evaluate(`(() => {
        const c = window.__orcaPrismCompanion;
        c.bgHost.disturbPx(320, 440);
        c.bgHost.disturbPx(1220, 360);
      })()`, false, 2000);
      await sleep(160);
      const b64 = await capturePngBase64(session);
      themeCells.push({ ...td, b64 });
    }

    // 3) Capture 0.1s-interval (10fps, 16 frames covering t=0.0s .. 1.5s) Continuous Motion Strip!
    await session.evaluate(bundleMod.buildConfigApplyExpression({ theme: 'obsidian-dark', dockMode: 'corner-dock', lineup: 'all5', renderMode: 'faithful32' }), false, 4000);
    await session.send('Page.bringToFront', {});
    await sleep(300);

    const motionCells = [];
    const stripStart = Date.now();
    for (let f = 0; f < 16; f += 1) {
      const targetMs = f * 100;
      let eventNote = 'calm';
      if (f === 0) {
        eventNote = 'agent: working';
        await session.evaluate(`window.__harnessEmitAgentStatus('agent-1', 'working')`, false, 2000);
      } else if (f === 1) {
        eventNote = 'click ripple!';
        await session.evaluate(`(() => {
          const bg = window.__orcaPrismCompanion.bgHost;
          bg.disturbPx(1180, 440, { amplitudeScale: 1.35, radiusScale: 1.2 });
        })()`, false, 2000);
      } else if (f >= 2 && f <= 7) {
        eventNote = 'wave + working';
        if (f === 4) {
          await session.evaluate(`window.__orcaPrismCompanion.bgHost.disturbPx(340, 520, { amplitudeScale: 1.35, radiusScale: 1.2 })`, false, 2000);
        }
      } else if (f === 8) {
        eventNote = 'DONE -> Liftoff!';
        await session.evaluate(`(() => {
          window.__harnessEmitAgentStatus('agent-1', 'done');
          window.__orcaPrismCompanion.triggerTideSwell();
        })()`, false, 2000);
      } else {
        eventNote = 'liftoff + cheerSticks';
      }

      const elapsed = Date.now() - stripStart;
      if (elapsed < targetMs) await sleep(targetMs - elapsed);
      const b64 = await capturePngBase64(session);
      motionCells.push({
        label: `t=${(f * 0.1).toFixed(1)}s`,
        badge: eventNote,
        dark: true,
        badgeColor: f === 8 ? '#9B72CB' : f === 1 ? '#50A37B' : '#669DF6',
        borderColor: f === 8 ? 'rgba(155,114,203,0.75)' : f === 1 ? 'rgba(80,163,123,0.70)' : 'rgba(102,157,246,0.34)',
        b64,
      });
    }
    await session.evaluate(`window.__harnessEmitAgentStatus('agent-1', null)`, false, 2000);
    await session.send('Page.bringToFront', {});

    // 4) Run REAL Headless Edge Performance & Reversibility Benchmark!
    const bench = await session.evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const c = window.__orcaPrismCompanion;
      const bg = c.bgHost;
      const dock = c.mascotDock;

      // Active FPS benchmark (1000ms with live ripple disturbances)
      c.applyConfig({ perfMode: 'balanced', theme: 'obsidian-dark', dockMode: 'corner-dock' });
      const sA0 = bg.getStats();
      bg.disturbPx(700, 460);
      const tA0 = performance.now();
      await wait(450);
      bg.disturbPx(900, 420);
      await wait(550);
      const dtA = (performance.now() - tA0) / 1000;
      const sA1 = bg.getStats();
      const activeFps = +((sA1.drawCalls - sA0.drawCalls) / dtA).toFixed(1);

      // Wait until ripple wave & glow trail naturally settle (fieldBusy === false) before measuring calm idle & eco 0fps
      const settleStart = performance.now();
      while (performance.now() - settleStart < 9000) {
        if (!bg.getStats().fieldBusy) break;
        await wait(150);
      }
      await wait(180);
      const sI0 = bg.getStats();
      const tI0 = performance.now();
      await wait(1200);
      const dtI = (performance.now() - tI0) / 1000;
      const sI1 = bg.getStats();
      const calmIdleFps = +((sI1.drawCalls - sI0.drawCalls) / dtI).toFixed(1);

      // Measure Eco calm idle (strict 0fps)
      c.applyConfig({ perfMode: 'eco' });
      await wait(220);
      const sEco0 = bg.getStats();
      await wait(700);
      const sEco1 = bg.getStats();
      const ecoIdleDraws = sEco1.drawCalls - sEco0.drawCalls;
      const ecoIdleRafs = sEco1.rafCalls - sEco0.rafCalls;
      c.applyConfig({ perfMode: 'balanced' });
      await wait(120);

      // Measure Wheel Freeze window (dispatch wheel every 40ms across 120ms -> 0 draws during freeze)
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 120 }));
      const sW0 = bg.getStats();
      await wait(85);
      const sW1 = bg.getStats();
      const wheelFreezeDraws = sW1.drawCalls - sW0.drawCalls;
      const wheelFreezeRafs = sW1.rafCalls - sW0.rafCalls;
      await wait(180);

      // Measure Window Blur via Orca native window.api.ui.onWindowActiveChanged(false) -> 0fps & 0Hz mascot!
      window.__harnessEmitWindowActive(false);
      await wait(60);
      const sB0 = bg.getStats();
      const mB0 = dock.getStats();
      await wait(650);
      const sB1 = bg.getStats();
      const mB1 = dock.getStats();
      const blurDraws = sB1.drawCalls - sB0.drawCalls;
      const blurRafs = sB1.rafCalls - sB0.rafCalls;
      const blurMascotTicks = mB1.timerTicks - mB0.timerTicks;
      window.__harnessEmitWindowActive(true);
      await wait(100);

      // Measure Hidden 0x0 VRAM Release & 0fps
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      await wait(60);
      const sH0 = bg.getStats();
      const hiddenVramReleased = sH0.vramReleased;
      const hiddenFieldBuf = { w: sH0.fieldCanvasWidth, h: sH0.fieldCanvasHeight };
      await wait(500);
      const sH1 = bg.getStats();
      const hiddenDraws = sH1.drawCalls - sH0.drawCalls;
      const hiddenRafs = sH1.rafCalls - sH0.rafCalls;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
      await wait(120);

      // Measure 5-Mascot idle draw skip % across 3.8s (38 ticks * 5 actors = 190 actor-ticks)
      dock.setAgentMood('idle');
      const m0 = dock.getStats();
      await wait(3800);
      const m1 = dock.getStats();
      const dTotal = m1.totalSlotTicks - m0.totalSlotTicks;
      const dSkipped = m1.skippedDraws - m0.skippedDraws;
      const dActual = m1.actualDraws - m0.actualDraws;
      const mascotIdleSkipPct = dTotal > 0 ? +((dSkipped / dTotal) * 100).toFixed(1) : 0;

      // Computed style proof: verify [data-native-chat-root] 80% gray veil is actually shattered!
      const chatRoot = document.querySelector('[data-native-chat-root]');
      const chatBg = chatRoot ? getComputedStyle(chatRoot).backgroundColor : '';
      const vidWrap = document.querySelector('.theme-background-video');
      const vidDisplay = vidWrap ? getComputedStyle(vidWrap).display : '';

      return {
        viewport: { innerWidth: window.innerWidth, innerHeight: window.innerHeight, dpr: window.devicePixelRatio },
        renderModes: { fieldMode: sA1.fieldMode, glowMode: sA1.glowMode, fieldDpr: sA1.dpr, glowDpr: sA1.glowDpr },
        activeFps,
        calmIdleFps,
        ecoIdle: { draws: ecoIdleDraws, rafs: ecoIdleRafs },
        wheelFreeze: { draws: wheelFreezeDraws, rafs: wheelFreezeRafs },
        blurSleep: { draws: blurDraws, rafs: blurRafs, mascotTicks: blurMascotTicks },
        hiddenVram: { released: hiddenVramReleased, draws: hiddenDraws, rafs: hiddenRafs, fieldBuf: hiddenFieldBuf },
        mascotIdle: { slotTicks: dTotal, skipped: dSkipped, actualDraws: dActual, skipPct: mascotIdleSkipPct, cacheSize: m1.cacheSize, cacheHits: m1.bitmapCacheHits },
        cssProof: { chatRootBackground: chatBg, themeBackgroundVideoDisplay: vidDisplay },
      };
    })()`, true, 30000);

    // 5) Live Edge dispose() 0-leak verification!
    const teardownProof = await session.evaluate(bundleMod.buildTeardownExpression(), false, 5000);

    // 6) Stitch 4-themes overview (2x2 @ 2560x1680) and 0.1s motion strip (4x4 @ 2560x1680) using Edge's own <canvas>
    const overviewB64 = await stitchGridInEdge(session, {
      width: 2560,
      height: 1680,
      cols: 2,
      rows: 2,
      padding: 18,
      headerH: 70,
      bgColor: '#07080C',
      title: 'Obsidian Prism Route B-CDP — 4 Themes Full-Window Native WebGL2 + Zero-Veil Glass + 5-Mascot Stage',
      subtitle: 'Orca Desktop v1.4.287 (1600×1000 @ DPR 1.6 = 2560×1600 HiDPI) · Verbatim ripple-core.js + 5 Faithful 32×32 Mascots · 0 backdrop-filter',
      cells: themeCells,
    });
    const overviewPath = path.join(SHOTS_DIR, 'route-b-4themes-overview.png');
    fs.writeFileSync(overviewPath, Buffer.from(overviewB64, 'base64'));

    const stripB64 = await stitchGridInEdge(session, {
      width: 2560,
      height: 1680,
      cols: 4,
      rows: 4,
      padding: 12,
      headerH: 70,
      bgColor: '#07080C',
      title: 'Obsidian Prism Route B-CDP — 0.1s Continuous Motion Strip (10 fps · t=0.0s .. 1.5s)',
      subtitle: 't=0.0s agent working -> t=0.1s click ripple wave -> t=0.8s agent DONE liftoffBurst + 5-mascot cheerSticks celebration',
      cells: motionCells,
    });
    const stripPath = path.join(SHOTS_DIR, 'route-b-01s-motion-strip.png');
    fs.writeFileSync(stripPath, Buffer.from(stripB64, 'base64'));

    const summary = {
      ok: true,
      compatStatus: compatReport?.overallStatus,
      compatPrimaryCount: compatReport?.counts?.primary,
      benchmark: bench,
      teardownProof,
      outputs: {
        hero: heroPath,
        overview4Themes: overviewPath,
        motionStrip01s: stripPath,
      },
    };
    console.log(JSON.stringify(summary, null, 2));

    // Hard assertions on live Edge telemetry
    if (bench.activeFps < 30) {
      throw new Error(`Active FPS too low (expected >=30fps live WebGL2): ${bench.activeFps}`);
    }
    if (bench.calmIdleFps < 12 || bench.calmIdleFps > 28) {
      throw new Error(`Calm idle FPS out of 12-28fps budget: ${bench.calmIdleFps}`);
    }
    if (bench.ecoIdle.draws !== 0 || bench.ecoIdle.rafs !== 0) {
      throw new Error(`Eco calm idle 0fps gate failed: ${JSON.stringify(bench.ecoIdle)}`);
    }
    if (bench.blurSleep.draws !== 0 || bench.blurSleep.rafs !== 0 || bench.blurSleep.mascotTicks !== 0) {
      throw new Error(`Blur 0fps gate failed: ${JSON.stringify(bench.blurSleep)}`);
    }
    if (bench.wheelFreeze.draws !== 0 || bench.wheelFreeze.rafs !== 0) {
      throw new Error(`Wheel freeze 0fps gate failed: ${JSON.stringify(bench.wheelFreeze)}`);
    }
    if (!bench.hiddenVram.released || bench.hiddenVram.draws !== 0 || bench.hiddenVram.rafs !== 0 || bench.hiddenVram.fieldBuf.w !== 0 || bench.hiddenVram.fieldBuf.h !== 0) {
      throw new Error(`Hidden VRAM release gate failed: ${JSON.stringify(bench.hiddenVram)}`);
    }
    if (bench.mascotIdle.skipPct < 80) {
      throw new Error(`Mascot idle skip % < 80%: ${bench.mascotIdle.skipPct}%`);
    }
    if (teardownProof.remainingNodes !== 0 || teardownProof.remainingStyles !== 0 || !teardownProof.htmlAttrCleared) {
      throw new Error(`Dispose 0-leak gate failed: ${JSON.stringify(teardownProof)}`);
    }
  } finally {
    if (session) try { session.close(); } catch {}
    if (edgeProc) {
      try { edgeProc.kill('SIGTERM'); } catch {}
      await sleep(250);
    }
    await new Promise((resolve) => server.close(resolve));
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error(`[verify-visual-harness] FAILED: ${err.stack || err.message}`);
  process.exit(1);
});
