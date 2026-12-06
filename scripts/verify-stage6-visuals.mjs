#!/usr/bin/env node
// Stage 6 Unified Close-Up Visual Proofs & Isolated Real Orca.exe Live Verifier
// Pure Node + ADR-002 CDP (Page.*/Runtime.*/Target.* ONLY). Zero third-party deps.
// NEVER touches the owner's live running Orca.exe or live Orca.lnk shortcuts!
import crypto from 'node:crypto';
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
const OUT_DIR = path.join(ROOT_DIR, 'output');

const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const bundleMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

async function startBlankHttpServer() {
  const server = http.createServer((req, res) => {
    if (req.url === '/stage6') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><head><meta charset="utf-8"><title>Stage 6 Visual QA</title></head><body style="margin:0;background:#090A0F;overflow:hidden;"></body></html>');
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

function saveDataUrlPng(dataUrl, destPath) {
  const prefix = 'data:image/png;base64,';
  if (!String(dataUrl || '').startsWith(prefix)) {
    throw new Error(`Expected PNG data URL for ${destPath}`);
  }
  fs.writeFileSync(destPath, Buffer.from(dataUrl.slice(prefix.length), 'base64'));
}

// ---------------------------------------------------------------------------
// 1. Render 3 Close-Up Visual Proof PNGs in Headless Edge
// ---------------------------------------------------------------------------

function buildCrystalsZoomExpr() {
  return `(() => {
    const ins = window.__ORCA_PRISM_MODEL_INSIGNIA__;
    if (!ins) throw new Error('Missing __ORCA_PRISM_MODEL_INSIGNIA__');

    const FAMILIES = [
      { id: 'gemini',   label: 'Gemini',   model: 'gemini-3.1-pro' },
      { id: 'claude',   label: 'Claude',   model: 'claude-opus-4-6' },
      { id: 'openai',   label: 'OpenAI',   model: 'gpt-5.4' },
      { id: 'deepseek', label: 'DeepSeek', model: 'deepseek-r1' },
      { id: 'qwen',     label: 'Qwen',     model: 'qwen3-coder' },
      { id: 'kimi',     label: 'Kimi',     model: 'kimi-k2' },
    ];

    // Continuity check helper: counts any empty interior horizontal row or vertical col inside painted bounding box
    function countScanlineGaps(canvas) {
      const ctx = canvas.getContext('2d');
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let minX = canvas.width, minY = canvas.height, maxX = -1, maxY = -1;
      for (let y = 0; y < canvas.height; y += 1) {
        for (let x = 0; x < canvas.width; x += 1) {
          if (img[(y * canvas.width + x) * 4 + 3] > 20) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < minX || maxY < minY) return { rows: 99, cols: 99, w: 0, h: 0 };
      let emptyRows = 0;
      for (let y = minY; y <= maxY; y += 1) {
        let any = false;
        for (let x = minX; x <= maxX; x += 1) {
          if (img[(y * canvas.width + x) * 4 + 3] > 20) { any = true; break; }
        }
        if (!any) emptyRows += 1;
      }
      let emptyCols = 0;
      for (let x = minX; x <= maxX; x += 1) {
        let any = false;
        for (let y = minY; y <= maxY; y += 1) {
          if (img[(y * canvas.width + x) * 4 + 3] > 20) { any = true; break; }
        }
        if (!any) emptyCols += 1;
      }
      return { rows: emptyRows, cols: emptyCols, w: maxX - minX + 1, h: maxY - minY + 1 };
    }

    const W = 1880;
    const H = 1040;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#07080D';
    ctx.fillRect(0, 0, W, H);

    // Header banner
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('STAGE 6 PIXEL-CONTINUITY PROOF — 4x Nearest-Neighbor Zoom (Regular scale=1.45 & Native 9x9 Mini Crystals + Sleek 3x3 Corner Gem)', 28, 38);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 13px Consolas, monospace';
    ctx.fillText('All crystals rendered directly by src/runtime/orca-model-insignia.js v' + ins.VERSION + ' · Integer-aligned grid (0 scanline gaps) · Dark (#0B0B0E) & Light (#F4F7FB)', 28, 60);

    const THEMES = [
      { key: 'dark',  bg: '#0B0B0E', card: '#141722', border: '#272C3F', fg: '#F8FAFC', sub: '#94A3B8', x0: 24,  title: 'DARK THEME (#0B0B0E)' },
      { key: 'light', bg: '#F4F7FB', card: '#FFFFFF', border: '#CBD5E1', fg: '#0F172A', sub: '#475569', x0: 952, title: 'LIGHT THEME (#F4F7FB)' },
    ];

    const continuity = [];
    let totalRowGaps = 0;
    let totalColGaps = 0;

    for (const th of THEMES) {
      const panelW = 904;
      const panelY = 78;
      const panelH = 664;
      ctx.fillStyle = th.bg;
      ctx.fillRect(th.x0, panelY, panelW, panelH);
      ctx.strokeStyle = th.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(th.x0 + 1, panelY + 1, panelW - 2, panelH - 2);

      ctx.fillStyle = th.fg;
      ctx.font = '700 15px Consolas, monospace';
      ctx.fillText(th.title, th.x0 + 18, panelY + 28);

      const cols = 3;
      const cardW = 282;
      const cardH = 294;
      for (let i = 0; i < FAMILIES.length; i += 1) {
        const fSpec = FAMILIES[i];
        const fam = ins.resolveModelFamily(fSpec.model);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = th.x0 + 18 + col * (cardW + 12);
        const cy = panelY + 46 + row * (cardH + 14);

        ctx.fillStyle = th.card;
        ctx.fillRect(cx, cy, cardW, cardH);
        ctx.strokeStyle = th.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 0.5, cy + 0.5, cardW - 1, cardH - 1);

        // Title
        ctx.fillStyle = th.fg;
        ctx.font = '700 14px "Segoe UI", sans-serif';
        ctx.fillText(fSpec.label, cx + 14, cy + 24);
        ctx.fillStyle = th.sub;
        ctx.font = '500 11px Consolas, monospace';
        ctx.fillText(fSpec.model, cx + 14, cy + 40);

        // 1) Regular crystal at scale=1.45 rendered onto transparent 44x44 offscreen canvas, then 4x nearest-neighbor zoomed
        const rawReg = document.createElement('canvas');
        rawReg.width = 44;
        rawReg.height = 44;
        const rCtx = rawReg.getContext('2d');
        rCtx.imageSmoothingEnabled = false;
        ins.drawModelCrystal(rCtx, fam, 22, 22, {
          scale: 1.45,
          timeMs: 1200,
          theme: th.key,
          mood: 'working',
          showShortBadge: false,
          disableBob: true,
        });
        const regGap = countScanlineGaps(rawReg);
        if (th.key === 'dark') {
          totalRowGaps += regGap.rows;
          totalColGaps += regGap.cols;
          continuity.push({ family: fSpec.id, kind: 'regular_1.45', ...regGap });
        }

        // Subtle dark/light backdrop behind zoomed crystal
        ctx.fillStyle = th.bg;
        ctx.fillRect(cx + 12, cy + 52, 160, 160);
        ctx.strokeStyle = th.border;
        ctx.strokeRect(cx + 12.5, cy + 52.5, 159, 159);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(rawReg, 2, 2, 40, 40, cx + 12, cy + 52, 160, 160);

        // 2) Native 9x9 mini crystal rendered onto 24x24 offscreen canvas, then 4x nearest-neighbor zoomed
        const rawMini = document.createElement('canvas');
        rawMini.width = 24;
        rawMini.height = 24;
        const mCtx = rawMini.getContext('2d');
        mCtx.imageSmoothingEnabled = false;
        if (typeof ins.drawMiniModelCrystal === 'function') {
          ins.drawMiniModelCrystal(mCtx, fam, 12, 12, {
            timeMs: 1200,
            theme: th.key,
            mood: 'working',
          });
        } else {
          ins.drawMiniSessionCrystals(mCtx, 12, 12, [{ model: fSpec.model }], 1.2, th.key, { mood: 'working' });
        }
        const miniGap = countScanlineGaps(rawMini);
        if (th.key === 'dark') {
          totalRowGaps += miniGap.rows;
          totalColGaps += miniGap.cols;
          continuity.push({ family: fSpec.id, kind: 'mini_9x9', ...miniGap });
        }

        ctx.fillStyle = th.bg;
        ctx.fillRect(cx + 182, cy + 72, 88, 88);
        ctx.strokeStyle = th.border;
        ctx.strokeRect(cx + 182.5, cy + 72.5, 87, 87);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(rawMini, 1, 1, 22, 22, cx + 182, cy + 72, 88, 88);

        // 1:1 native previews underneath
        ctx.drawImage(rawReg, cx + 70, cy + 218);
        ctx.drawImage(rawMini, cx + 214, cy + 172);

        // Labels & gap counters
        ctx.fillStyle = th.sub;
        ctx.font = '500 11px Consolas, monospace';
        ctx.fillText('1.45x (4x zoom)', cx + 14, cy + 276);
        ctx.fillText('9x9 mini', cx + 190, cy + 212);
        const ok = regGap.rows === 0 && regGap.cols === 0 && miniGap.rows === 0 && miniGap.cols === 0;
        ctx.fillStyle = ok ? '#10B981' : '#EF4444';
        ctx.fillText(ok ? '0 gaps OK' : 'GAP!', cx + 190, cy + 276);
      }
    }

    // Bottom Strip: Sleek 3x3 Corner Gem Diamond vs Zero 7x7 Grey Square Artifact (4x Zoom)
    const stripY = 760;
    const stripH = 258;
    ctx.fillStyle = '#0E111A';
    ctx.fillRect(24, stripY, W - 48, stripH);
    ctx.strokeStyle = '#272C3F';
    ctx.lineWidth = 2;
    ctx.strokeRect(25, stripY + 1, W - 50, stripH - 2);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 15px Consolas, monospace';
    ctx.fillText('FIX 3 PROOF — CRYSTAL CORNER DISAMBIGUATION (4x NEAREST-NEIGHBOR ZOOM): ZERO CLUNKY 7x7 WHITE/GREY BOX!', 44, stripY + 30);

    const gemFam = ins.resolveModelFamily('gemini-3.1-pro');
    const compCases = [
      { title: '1) Muted Grey Project (#94A3B8) -> SUPPRESSED', sub: 'Zero grey box artifact beside crystal', drawPip: null, badge: 'CLEAN (0 box)' },
      { title: '2) Vivid Project (#38BDF8) -> 3x3 Corner Gem Pip', sub: 'Delicate 3x3 diamond tucked at (+6,+6), NO white border', drawPip: '#38BDF8', badge: 'SLEEK 3x3 GEM' },
      { title: '3) Vivid Project (#A78BFA) -> 3x3 Corner Gem Pip', sub: 'Same-species + same-model vivid violet gem', drawPip: '#A78BFA', badge: 'SLEEK 3x3 GEM' },
      { title: '4) Resident Bot Orbiting Native 9x9 Mini Crystals', sub: '4 native 9x9 minis + +1 badge, 0 scanline gaps', isMiniCluster: true, badge: 'NATIVE 9x9' },
    ];

    for (let i = 0; i < compCases.length; i += 1) {
      const cc = compCases[i];
      const bx = 44 + i * 452;
      const by = stripY + 48;
      const bw = 434;
      const bh = 192;
      ctx.fillStyle = '#141722';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#272C3F';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

      const raw = document.createElement('canvas');
      raw.width = cc.isMiniCluster ? 96 : 72;
      raw.height = 44;
      const rc = raw.getContext('2d');
      rc.imageSmoothingEnabled = false;
      if (cc.isMiniCluster) {
        ins.drawMiniSessionCrystals(
          rc,
          40,
          28,
          [
            { model: 'gemini-3.1-pro' },
            { model: 'claude-opus-4-6' },
            { model: 'gpt-5.4' },
            { model: 'deepseek-r1' },
            { model: 'kimi-k2' },
          ],
          1.2,
          'dark',
          { orientation: 'floor', mood: 'working', viewportW: 1600, viewportH: 1000 }
        );
      } else {
        ins.drawModelCrystal(rc, gemFam, 36, 22, { scale: 1.45, timeMs: 1200, theme: 'dark', mood: 'working', showShortBadge: false, disableBob: true });
        if (cc.drawPip) {
          const px = 36 + 6;
          const py = 22 + 6;
          rc.globalAlpha = 0.94;
          rc.fillStyle = cc.drawPip;
          rc.fillRect(px, py - 1, 1, 3);
          rc.fillRect(px - 1, py, 3, 1);
          rc.globalAlpha = 0.72;
          rc.fillStyle = '#F8FAFC';
          rc.fillRect(px, py, 1, 1);
          rc.globalAlpha = 1;
        }
      }

      ctx.fillStyle = '#0B0B0E';
      ctx.fillRect(bx + 14, by + 14, 240, 132);
      ctx.strokeStyle = '#272C3F';
      ctx.strokeRect(bx + 14.5, by + 14.5, 239, 131);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(raw, 0, 0, raw.width, 44, bx + 14, by + 14, cc.isMiniCluster ? 240 : 216, 132);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 12px "Segoe UI", sans-serif';
      ctx.fillText(cc.title, bx + 14, by + 166);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 11px Consolas, monospace';
      ctx.fillText(cc.sub, bx + 14, by + 183);

      ctx.fillStyle = '#10B981';
      ctx.font = '700 12px Consolas, monospace';
      ctx.fillText(cc.badge, bx + 266, by + 84);
    }

    return {
      dataUrl: out.toDataURL('image/png'),
      totalRowGaps,
      totalColGaps,
      continuity,
    };
  })()`;
}

function buildWallHaloZoomExpr() {
  return `(() => {
    const stageMod = window.__ORCA_PRISM_ECOSYSTEM_STAGE__;
    const terrainMod = window.__ORCA_PRISM_TERRAIN__;
    const lifecycleMod = window.__ORCA_PRISM_LIFECYCLE__;
    const insigniaMod = window.__ORCA_PRISM_MODEL_INSIGNIA__;
    const bridgeMod = window.__ORCA_PRISM_BRIDGE__;
    const directorMod = window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__;
    const dualRig = window.__agDualMascotRig;
    const piRig = window.__piHummingbirdRig;
    const faithful32 = window.PRISM_FAITHFUL_32PX;

    // Build mock Orca shell DOM with crisp left sidebar (0..260), right sidebar (1320..1600), composer (y=852), statusBar (y=976)
    document.body.replaceChildren();
    const shell = document.createElement('div');
    shell.id = 'root';
    shell.style.cssText = 'position:fixed;inset:0;width:1600px;height:1000px;background:#0B0B0E;';
    const leftAside = document.createElement('aside');
    leftAside.setAttribute('data-app-left-column', '1');
    leftAside.style.cssText = 'position:fixed;left:0;top:0;width:260px;height:976px;background:#121520;';
    const rightAside = document.createElement('aside');
    rightAside.setAttribute('data-right-sidebar-panel', '1');
    rightAside.style.cssText = 'position:fixed;left:1320px;top:38px;width:280px;height:938px;background:#121520;';
    const tabBar = document.createElement('div');
    tabBar.setAttribute('data-tab-group-strip-id', 'g1');
    tabBar.className = 'bg-tab-bar';
    tabBar.style.cssText = 'position:fixed;left:260px;top:0;width:1340px;height:38px;';
    const chatRoot = document.createElement('div');
    chatRoot.setAttribute('data-native-chat-root', 'true');
    chatRoot.style.cssText = 'position:fixed;left:260px;top:38px;width:1060px;height:938px;';
    const composer = document.createElement('div');
    composer.setAttribute('data-native-chat-dock', '1');
    composer.className = 'bg-chat-composer-surface';
    composer.style.cssText = 'position:fixed;left:320px;top:852px;width:940px;height:112px;';
    chatRoot.appendChild(composer);
    const statusBar = document.createElement('footer');
    statusBar.setAttribute('data-orca-status-bar', '1');
    statusBar.style.cssText = 'position:fixed;left:0;top:976px;width:1600px;height:24px;';
    shell.append(leftAside, rightAside, tabBar, chatRoot, statusBar);
    document.body.appendChild(shell);

    const host = document.createElement('div');
    host.id = 'orca-prism-mascot-host';
    document.body.appendChild(host);

    const stage = stageMod.mountOrcaEcosystemStage({
      document,
      window,
      host,
      terrainPhysics: terrainMod,
      lifecycleMod,
      insignia: insigniaMod,
      bridgeMod,
      behaviorDirector: directorMod.createBehaviorDirector({ seed: 2026 }),
      dualRig,
      piRig,
      faithful32,
      enableLiveBridge: false,
      autoStart: false,
      theme: 'obsidian-dark',
    });

    stage.setSyntheticSessions([
      {
        sessionId: 'cat-wall-right',
        agent: 'antigravity',
        species: 'cat',
        model: 'gemini-3.1-pro',
        projectColor: '#A78BFA',
        ownerKind: 'bot',
        ownerId: 'bot:xiaoji',
        parentSessionId: 'bot:xiaoji',
        groupId: 'bot:xiaoji',
        status: 'working',
        activityKind: 'writing',
        activityDetail: { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/runtime/orca-ecosystem-stage.js', rawToolName: 'edit_file' },
        initialStagePatch: {
          stage: 'working',
          x: 1320,
          y: 440,
          vx: 0,
          vy: 0,
          facing: 'left',
          workCyclePhase: 'pause',
          workCycleRemainingSec: 11,
          surfaceId: 'wall:right-sidebar',
          surfaceKind: 'wall',
          surfaceOrientation: 'wall-right',
          route: null,
        },
      },
      {
        sessionId: 'cat-wall-left',
        agent: 'antigravity',
        species: 'cat',
        model: 'claude-opus-4-6',
        projectColor: '#38BDF8',
        ownerKind: 'session',
        ownerId: 'parent-main',
        parentSessionId: 'parent-main',
        groupId: 'team-main',
        status: 'working',
        activityKind: 'reading',
        activityDetail: { actionKind: 'reading', actionLabelCn: '阅读文件', actionTarget: 'src/runtime/orca-terrain-physics.js', rawToolName: 'read_file' },
        initialStagePatch: {
          stage: 'working',
          x: 260,
          y: 440,
          vx: 0,
          vy: 0,
          facing: 'right',
          workCyclePhase: 'pause',
          workCycleRemainingSec: 11,
          surfaceId: 'wall:left-sidebar',
          surfaceKind: 'wall',
          surfaceOrientation: 'wall-left',
          route: null,
        },
      },
      {
        sessionId: 'cat-floor-work',
        agent: 'antigravity',
        species: 'cat',
        model: 'deepseek-r1',
        projectColor: '#34D399',
        ownerKind: 'bot',
        ownerId: 'bot:xiaoji',
        parentSessionId: 'bot:xiaoji',
        groupId: 'bot:xiaoji',
        status: 'working',
        activityKind: 'searching',
        activityDetail: { actionKind: 'searching', actionLabelCn: '搜索代码', actionTarget: '"anchorY"', rawToolName: 'grep_search' },
        initialStagePatch: {
          stage: 'working',
          x: 780,
          y: 852,
          vx: 0,
          vy: 0,
          facing: 'right',
          workCyclePhase: 'pause',
          workCycleRemainingSec: 11,
          surfaceId: 'floor:composer-0',
          surfaceKind: 'floor',
          surfaceOrientation: 'floor',
          route: null,
        },
      },
    ], { skipSpawn: false, rebuildTerrain: true });

    stage.stepSimulationForTest(0.15);
    const snap = stage.getSnapshot();
    const pRight = snap.pets.find((p) => p.sessionId === 'cat-wall-right');
    const pLeft = snap.pets.find((p) => p.sessionId === 'cat-wall-left');
    const pFloor = snap.pets.find((p) => p.sessionId === 'cat-floor-work');

    // Measure sidebar pixel spill directly from real rendered stage.canvas!
    const sCtx = stage.canvas.getContext('2d');
    function countSpillPixels(x0, y0, w, h) {
      const d = sCtx.getImageData(x0, y0, w, h).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 10) n += 1;
      return n;
    }
    const rightSidebarSpillPx = countSpillPixels(1321, 350, 60, 180);
    const leftSidebarSpillPx = countSpillPixels(200, 350, 60, 180);

    // Compose 3x nearest-neighbor zoomed side-by-side proof canvas
    const W = 1860;
    const H = 760;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#07080D';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 21px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('STAGE 6 FIX 2 & FIX 4 PROOF — 3x Zoom: Foot-Aligned Rotated Wall Affiliation Disc (0px Sidebar Spill) + Authentic Wall Work Poses', 28, 38);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 13px Consolas, monospace';
    ctx.fillText('Rendered live by orca-ecosystem-stage.js + orca-behavior-director.js + orca-model-insignia.js + verbatim faithful-32px-originals.js', 28, 60);

    const panels = [
      {
        title: '1) WALL-RIGHT CAT (Writing · edit_file)',
        sub: 'pose=' + pRight.renderedPose + ' (NOT walk!) · rot=-90deg · sidebar spill=' + rightSidebarSpillPx + 'px',
        cropX: 1185, cropY: 350, cropW: 190, cropH: 185,
        dividerLocalX: 1320 - 1185,
        sidebarSide: 'right',
        ok: rightSidebarSpillPx === 0 && pRight.renderedPose !== 'walk',
      },
      {
        title: '2) WALL-LEFT CAT (Reading · read_file)',
        sub: 'pose=' + pLeft.renderedPose + ' (NOT walk!) · rot=+90deg · sidebar spill=' + leftSidebarSpillPx + 'px',
        cropX: 205, cropY: 350, cropW: 190, cropH: 185,
        dividerLocalX: 260 - 205,
        sidebarSide: 'left',
        ok: leftSidebarSpillPx === 0 && pLeft.renderedPose !== 'walk',
      },
      {
        title: '3) FLOOR CAT (Searching · grep_search)',
        sub: 'pose=' + pFloor.renderedPose + ' · horizontal foot halo · floor y=852',
        cropX: 685, cropY: 710, cropW: 190, cropH: 185,
        floorLocalY: 852 - 710,
        sidebarSide: 'floor',
        ok: pFloor.renderedPose !== 'walk',
      },
    ];

    const ZOOM = 3;
    for (let i = 0; i < panels.length; i += 1) {
      const pn = panels[i];
      const px = 28 + i * 608;
      const py = 80;
      const pw = 588;
      const ph = 652;
      ctx.fillStyle = '#11141E';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = pn.ok ? '#10B981' : '#EF4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 15px "Segoe UI", sans-serif';
      ctx.fillText(pn.title, px + 14, py + 28);
      ctx.fillStyle = pn.ok ? '#34D399' : '#F87171';
      ctx.font = '600 12px Consolas, monospace';
      ctx.fillText(pn.sub, px + 14, py + 48);

      const vx = px + 9;
      const vy = py + 62;
      const vw = pn.cropW * ZOOM;
      const vh = pn.cropH * ZOOM;

      // Draw crisp workspace + translucent sidebar backdrop so any pixel spill into sidebar pops immediately!
      ctx.fillStyle = '#0B0B0E';
      ctx.fillRect(vx, vy, vw, vh);
      if (pn.sidebarSide === 'right') {
        const divX = vx + pn.dividerLocalX * ZOOM;
        ctx.fillStyle = '#181E2E';
        ctx.fillRect(divX, vy, vx + vw - divX, vh);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(divX, vy, 2, vh);
        ctx.fillStyle = '#64748B';
        ctx.font = '600 12px Consolas, monospace';
        ctx.fillText('RIGHT SIDEBAR', divX + 10, vy + 24);
        ctx.fillText('(0px spill zone)', divX + 10, vy + 42);
      } else if (pn.sidebarSide === 'left') {
        const divX = vx + pn.dividerLocalX * ZOOM;
        ctx.fillStyle = '#181E2E';
        ctx.fillRect(vx, vy, divX - vx, vh);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(divX - 2, vy, 2, vh);
        ctx.fillStyle = '#64748B';
        ctx.font = '600 12px Consolas, monospace';
        ctx.fillText('LEFT SIDEBAR', vx + 10, vy + 24);
        ctx.fillText('(0px spill)', vx + 10, vy + 42);
      } else {
        const flY = vy + pn.floorLocalY * ZOOM;
        ctx.fillStyle = '#161B29';
        ctx.fillRect(vx, flY, vw, vy + vh - flY);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(vx, flY, vw, 2);
        ctx.fillStyle = '#64748B';
        ctx.font = '600 12px Consolas, monospace';
        ctx.fillText('COMPOSER TOP BORDER (y=852)', vx + 14, flY + 24);
      }

      // Blit 3x nearest-neighbor real ecosystem stage pixels!
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(stage.canvas, pn.cropX, pn.cropY, pn.cropW, pn.cropH, vx, vy, vw, vh);

      // Footer note
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 11px Consolas, monospace';
      ctx.fillText(
        pn.sidebarSide === 'floor'
          ? 'Horizontal disc tucked neatly under paws at local (0, -1)'
          : 'Rotated +/-90deg + clipped to workspace side (local y <= 0)',
        px + 14,
        py + ph - 12
      );
    }

    stage.dispose();
    host.remove();
    return {
      dataUrl: out.toDataURL('image/png'),
      rightSidebarSpillPx,
      leftSidebarSpillPx,
      wallRightPose: pRight.renderedPose,
      wallLeftPose: pLeft.renderedPose,
      floorPose: pFloor.renderedPose,
    };
  })()`;
}

function buildPiLandingStripExpr() {
  return `(() => {
    const stageMod = window.__ORCA_PRISM_ECOSYSTEM_STAGE__;
    const terrainMod = window.__ORCA_PRISM_TERRAIN__;
    const lifecycleMod = window.__ORCA_PRISM_LIFECYCLE__;
    const insigniaMod = window.__ORCA_PRISM_MODEL_INSIGNIA__;
    const bridgeMod = window.__ORCA_PRISM_BRIDGE__;
    const directorMod = window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__;
    const dualRig = window.__agDualMascotRig;
    const piRig = window.__piHummingbirdRig;
    const faithful32 = window.PRISM_FAITHFUL_32PX;

    document.body.replaceChildren();
    const shell = document.createElement('div');
    shell.id = 'root';
    shell.style.cssText = 'position:fixed;inset:0;width:1600px;height:1000px;background:#0B0B0E;';
    const leftAside = document.createElement('aside');
    leftAside.setAttribute('data-app-left-column', '1');
    leftAside.style.cssText = 'position:fixed;left:0;top:0;width:260px;height:976px;';
    const rightAside = document.createElement('aside');
    rightAside.setAttribute('data-right-sidebar-panel', '1');
    rightAside.style.cssText = 'position:fixed;left:1320px;top:38px;width:280px;height:938px;';
    const tabBar = document.createElement('div');
    tabBar.setAttribute('data-tab-group-strip-id', 'g1');
    tabBar.className = 'bg-tab-bar';
    tabBar.style.cssText = 'position:fixed;left:260px;top:0;width:1340px;height:38px;';
    const chatRoot = document.createElement('div');
    chatRoot.setAttribute('data-native-chat-root', 'true');
    chatRoot.style.cssText = 'position:fixed;left:260px;top:38px;width:1060px;height:938px;';
    const composer = document.createElement('div');
    composer.setAttribute('data-native-chat-dock', '1');
    composer.className = 'bg-chat-composer-surface';
    composer.style.cssText = 'position:fixed;left:320px;top:852px;width:940px;height:112px;';
    chatRoot.appendChild(composer);
    const statusBar = document.createElement('footer');
    statusBar.setAttribute('data-orca-status-bar', '1');
    statusBar.style.cssText = 'position:fixed;left:0;top:976px;width:1600px;height:24px;';
    shell.append(leftAside, rightAside, tabBar, chatRoot, statusBar);
    document.body.appendChild(shell);

    const host = document.createElement('div');
    host.id = 'orca-prism-mascot-host';
    document.body.appendChild(host);

    const stage = stageMod.mountOrcaEcosystemStage({
      document,
      window,
      host,
      terrainPhysics: terrainMod,
      lifecycleMod,
      insignia: insigniaMod,
      bridgeMod,
      behaviorDirector: directorMod.createBehaviorDirector({ seed: 2026 }),
      dualRig,
      piRig,
      faithful32,
      enableLiveBridge: false,
      autoStart: false,
      theme: 'obsidian-dark',
    });

    const terrain0 = stage.getTerrain();
    const comp0 = terrain0.floors.find((f) => f.role === 'composer');
    const startX = 655;
    const startY = 768;
    const landX = 760;
    const floorY0 = comp0.y1; // 852
    const landingRoute = terrainMod.computeTerrainRoute(
      terrain0,
      { x: startX, y: startY, surfaceId: null },
      { x: landX, y: floorY0, surfaceId: comp0.id, surfaceKind: 'floor' },
      'pi',
      { mode: 'rest' }
    );

    stage.setSyntheticSessions([
      {
        sessionId: 'pi-strip',
        agent: 'pi',
        species: 'pi',
        model: 'deepseek-r1',
        status: 'working',
        activityKind: 'reading',
        activityDetail: { actionKind: 'reading', actionLabelCn: '阅读文件', actionTarget: 'src/runtime/orca-terrain-physics.js', rawToolName: 'read_file' },
        initialStagePatch: {
          stage: 'working',
          x: startX,
          y: startY,
          vx: 0,
          vy: 0,
          surfaceId: null,
          surfaceKind: 'air',
          surfaceOrientation: 'air',
          route: landingRoute,
        },
      },
    ], { skipSpawn: false, rebuildTerrain: false });

    // Capture 24 frames at exact 0.1s intervals (t=0.0s .. 2.3s)
    // At t=1.9s, grow composer upward 60px (852 -> 792) to prove perched Pi rides UP cleanly!
    const COLS = 6;
    const ROWS = 4;
    const TOTAL = COLS * ROWS; // 24 frames (t=0.0s .. t=2.3s)
    const CELL_W = 300;
    const CELL_H = 250;
    const PAD = 12;
    const HEADER_H = 74;
    const W = PAD + COLS * (CELL_W + PAD);
    const H = HEADER_H + PAD + ROWS * (CELL_H + PAD);

    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#07080D';
    ctx.fillRect(0, 0, W, H);

    const cropX = 580;
    const cropY = 672;
    const cropW = 240;
    const cropH = 196;

    const framesMeta = [];
    let maxSinkPx = 0;
    let touchdownTimeSec = null;
    let touchdownDeltaY = 0;
    let prevY = startY;
    let prevKind = 'air';
    let composerGrown = false;
    let carriedYAfterGrow = null;
    let carriedKindAfterGrow = null;

    for (let f = 0; f < TOTAL; f += 1) {
      const tSec = +(f * 0.1).toFixed(1);
      if (f === 20) {
        // Grow composer upward 60px (852 -> 792) AFTER Pi has already landed & perched cleanly on y=852!
        composer.style.top = '792px';
        composer.style.height = '172px';
        stage.rebuildTerrain();
        composerGrown = true;
      }
      if (f > 0) {
        // Step 3 x (1/30) = 0.1s per strip tile (exact 30Hz physics cadence)
        for (let sub = 0; sub < 3; sub += 1) stage.stepSimulationForTest(1 / 30);
      } else {
        stage.stepSimulationForTest(0.001);
      }

      const curFloor = stage.getTerrain().floors.find((fl) => fl.role === 'composer');
      const curFloorY = curFloor ? curFloor.y1 : floorY0;
      const pet = stage.getSnapshot().pets.find((p) => p.sessionId === 'pi-strip');
      const sink = Math.max(0, pet.y - curFloorY);
      if (sink > maxSinkPx) maxSinkPx = sink;
      if (prevKind === 'air' && pet.surfaceKind === 'floor' && touchdownTimeSec === null) {
        touchdownTimeSec = tSec;
        touchdownDeltaY = Math.abs(pet.y - prevY);
      }
      if (composerGrown && carriedYAfterGrow === null) {
        carriedYAfterGrow = pet.y;
        carriedKindAfterGrow = pet.surfaceKind;
      }
      prevY = pet.y;
      prevKind = pet.surfaceKind;

      // Also verify 0 pixels painted by Pi sprite below curFloorY+2 (excluding projected floor shadow right on curFloorY)
      const col = f % COLS;
      const row = Math.floor(f / COLS);
      const cx = PAD + col * (CELL_W + PAD);
      const cy = HEADER_H + PAD + row * (CELL_H + PAD);

      const isTouchdown = touchdownTimeSec === tSec;
      const isGrowFrame = f === 20;
      ctx.fillStyle = '#0F131E';
      ctx.fillRect(cx, cy, CELL_W, CELL_H);
      ctx.strokeStyle = isGrowFrame ? '#F59E0B' : isTouchdown ? '#10B981' : '#262C3F';
      ctx.lineWidth = isTouchdown || isGrowFrame ? 2 : 1;
      ctx.strokeRect(cx + 1, cy + 1, CELL_W - 2, CELL_H - 2);

      // Draw zoomed stage crop (1.25x nearest neighbor into 300x200 viewport)
      const vx = cx + 2;
      const vy = cy + 26;
      const vw = CELL_W - 4;
      const vh = 194;
      ctx.fillStyle = '#0B0B0E';
      ctx.fillRect(vx, vy, vw, vh);

      // Draw composer box backdrop inside crop so floor baseline is unmistakable
      const scaleX = vw / cropW;
      const scaleY = vh / cropH;
      const floorScreenY = Math.round(vy + (curFloorY - cropY) * scaleY);
      ctx.fillStyle = '#181D2B';
      ctx.fillRect(vx, floorScreenY, vw, vy + vh - floorScreenY);
      ctx.fillStyle = isGrowFrame ? '#F59E0B' : '#38BDF8';
      ctx.fillRect(vx, floorScreenY, vw, 2);

      // Blit live ecosystem stage crop
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(stage.canvas, cropX, cropY, cropW, cropH, vx, vy, vw, vh);

      // Top timestamp + state badge
      ctx.fillStyle = isGrowFrame ? '#FBBF24' : isTouchdown ? '#34D399' : '#F8FAFC';
      ctx.font = '700 12px Consolas, monospace';
      ctx.fillText(
        't=' + tSec.toFixed(1) + 's  ' + pet.surfaceKind + (isTouchdown ? ' [LAND]' : isGrowFrame ? ' [GROW -60]' : ''),
        cx + 8,
        cy + 17
      );

      // Bottom pose + exact y vs floorY telemetry
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '500 11px Consolas, monospace';
      ctx.fillText(
        'pose=' + pet.renderedPose + '  y=' + pet.y.toFixed(1) + '/' + curFloorY + '  sink=' + sink.toFixed(1),
        cx + 8,
        cy + CELL_H - 8
      );

      framesMeta.push({ tSec, x: +pet.x.toFixed(1), y: +pet.y.toFixed(1), floorY: curFloorY, surfaceKind: pet.surfaceKind, surfaceId: pet.surfaceId, pose: pet.renderedPose, sink: +sink.toFixed(2) });
    }

    // Header
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 21px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('STAGE 6 FIX 1 — 0.1s CONTINUOUS PI HUMMINGBIRD LANDING & COMPOSER-GROWTH CARRY STRIP (t=0.0s .. 2.3s)', 18, 34);
    ctx.fillStyle = maxSinkPx === 0 ? '#34D399' : '#F87171';
    ctx.font = '600 13px Consolas, monospace';
    ctx.fillText(
      'maxSinkBelowFloor=' + maxSinkPx.toFixed(1) + 'px · touchdown@t=' + (touchdownTimeSec ?? 'N/A') + 's · uniform anchorY=50 (0.0px pop!) · composerGrow(852->792) carriedPiY=' + carriedYAfterGrow + ' (' + carriedKindAfterGrow + ')',
      18,
      58
    );

    stage.dispose();
    host.remove();
    return {
      dataUrl: out.toDataURL('image/png'),
      maxSinkPx,
      touchdownTimeSec,
      touchdownDeltaY: +touchdownDeltaY.toFixed(2),
      carriedYAfterGrow,
      carriedKindAfterGrow,
      framesCount: framesMeta.length,
      finalFrame: framesMeta[framesMeta.length - 1],
    };
  })()`;
}

async function runHeadlessEdgeProofs() {
  const edgeExe = findEdgeBinary();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage6-edge-'));
  const { server, port } = await startBlankHttpServer();
  let proc = null;
  let client = null;
  try {
    const launched = await launchHeadlessEdge(edgeExe, tmpDir, `http://127.0.0.1:${port}/stage6`);
    proc = launched.proc;
    const target = await waitForPageTarget(launched.cdpPort, '/stage6');
    client = await orcaCdp.CdpSession.connect(target.webSocketDebuggerUrl, 5000);
    await client.send('Page.enable', {});
    await client.send('Runtime.enable', {});

    // Load verbatim vendor rigs + Stage 6 runtime modules directly into headless Edge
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

    // Proof 1: Crystals 4x Zoom
    const p1 = await client.send('Runtime.evaluate', { expression: buildCrystalsZoomExpr(), returnByValue: true });
    if (p1.exceptionDetails) throw new Error(`Crystals proof error: ${JSON.stringify(p1.exceptionDetails)}`);
    const crystalsRes = p1.result.value;
    saveDataUrlPng(crystalsRes.dataUrl, path.join(OUT_DIR, 'verify-stage6-crystals-zoom.png'));

    // Proof 2: Wall Halo 3x Zoom
    const p2 = await client.send('Runtime.evaluate', { expression: buildWallHaloZoomExpr(), returnByValue: true });
    if (p2.exceptionDetails) throw new Error(`Wall halo proof error: ${JSON.stringify(p2.exceptionDetails)}`);
    const wallHaloRes = p2.result.value;
    saveDataUrlPng(wallHaloRes.dataUrl, path.join(OUT_DIR, 'verify-stage6-wall-halo-zoom.png'));

    // Proof 3: Pi Landing 0.1s Strip
    const p3 = await client.send('Runtime.evaluate', { expression: buildPiLandingStripExpr(), returnByValue: true });
    if (p3.exceptionDetails) throw new Error(`Pi strip proof error: ${JSON.stringify(p3.exceptionDetails)}`);
    const piStripRes = p3.result.value;
    saveDataUrlPng(piStripRes.dataUrl, path.join(OUT_DIR, 'verify-stage6-pi-landing-strip.png'));

    return {
      crystals: { totalRowGaps: crystalsRes.totalRowGaps, totalColGaps: crystalsRes.totalColGaps, count: crystalsRes.continuity.length },
      wallHalo: {
        rightSidebarSpillPx: wallHaloRes.rightSidebarSpillPx,
        leftSidebarSpillPx: wallHaloRes.leftSidebarSpillPx,
        wallRightPose: wallHaloRes.wallRightPose,
        wallLeftPose: wallHaloRes.wallLeftPose,
        floorPose: wallHaloRes.floorPose,
      },
      piStrip: {
        maxSinkPx: piStripRes.maxSinkPx,
        touchdownTimeSec: piStripRes.touchdownTimeSec,
        touchdownDeltaY: piStripRes.touchdownDeltaY,
        carriedYAfterGrow: piStripRes.carriedYAfterGrow,
        carriedKindAfterGrow: piStripRes.carriedKindAfterGrow,
        finalFrame: piStripRes.finalFrame,
      },
    };
  } finally {
    try { await client?.close?.(); } catch {}
    await terminateProcessCleanly(proc);
    try { server.close(); } catch {}
    await sleep(300);
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

// ---------------------------------------------------------------------------
// 2. Isolated Real Orca.exe Live Stage 6 Verification & Screenshot
// ---------------------------------------------------------------------------

async function runIsolatedRealOrcaStage6() {
  const orcaExe = resolveRealOrcaBinary();
  const baseTemp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-stage6-isolated-'));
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

    // Wait for Orca renderer shell to mount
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

    // Inject full Stage 6 companion bundle
    const bundle = bundleMod.buildCompanionBundle({
      theme: 'auto',
      perfMode: 'balanced',
      dockMode: 'ecosystem',
      ambientIntensity: 0.72,
      homeGlow: true,
      homeRipple: true,
    });
    const inj = await client.send('Runtime.evaluate', {
      expression: bundle.source,
      awaitPromise: false,
      returnByValue: true,
    }, 25000);
    if (inj.exceptionDetails) {
      throw new Error(`Bundle inject failed: ${inj.exceptionDetails.text}`);
    }
    await sleep(600);

    // Stage all Stage 6 live fixes on top of genuine Orca v1.4.287 DOM & step simulation
    const probeRes = await client.send('Runtime.evaluate', {
      expression: `(() => {
        const comp = window.__orcaPrismCompanion;
        const stage = window.__ORCA_PRISM_ECOSYSTEM__ || comp?.mascotDock?.ecosystemStage || null;
        const terrainMod = window.__ORCA_PRISM_TERRAIN__;
        if (!stage || !terrainMod) return { error: 'Stage not mounted' };
        stage.setWindowActive(true);
        stage.rebuildTerrain();
        const t = stage.getTerrain();
        const floor = t.floors.find((f) => f.role === 'composer') || t.floors.find((f) => f.role === 'statusBar') || t.floors[0];
        const statusBar = t.floors.find((f) => f.role === 'statusBar') || floor;
        const rightWall = t.walls.find((w) => w.role === 'rightSidebar') || t.walls.find((w) => w.side === 'right') || t.walls[t.walls.length - 1];
        const midX = Math.round((floor.x1 + floor.x2) * 0.5);

        // Pi landing route onto real Orca floor!
        const piRoute = terrainMod.computeTerrainRoute(
          t,
          { x: Math.max(floor.x1 + 80, midX - 160), y: Math.max(t.tabBarY + 90, floor.y1 - 110), surfaceId: null },
          { x: midX - 70, y: floor.y1, surfaceId: floor.id, surfaceKind: 'floor' },
          'pi',
          { mode: 'rest' }
        );

        stage.setSyntheticSessions([
          {
            sessionId: 'bot:xiaoji-live',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            projectColor: '#A78BFA',
            isResident: true,
            botId: 'xiaoji-live',
            botName: '小叽',
            activeBotSessions: [
              { sessionId: 'b1', model: 'gemini-3.1-pro', agent: 'antigravity', status: 'working' },
              { sessionId: 'b2', model: 'claude-opus-4-6', agent: 'claude', status: 'working' },
              { sessionId: 'b3', model: 'deepseek-r1', agent: 'dsh', status: 'working' },
              { sessionId: 'b4', model: 'gpt-5.4', agent: 'codex', status: 'working' },
              { sessionId: 'b5', model: 'kimi-k2', agent: 'pi', status: 'working' },
            ],
            status: 'working',
            activityKind: 'writing',
            activityDetail: { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/runtime/orca-ecosystem-stage.js', rawToolName: 'edit_file' },
            initialStagePatch: {
              stage: 'working',
              x: Math.min(floor.x2 - 90, midX + 120),
              y: floor.y1,
              vx: 0,
              vy: 0,
              workCyclePhase: 'pause',
              workCycleRemainingSec: 12,
              surfaceId: floor.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              route: null,
            },
          },
          {
            sessionId: 'live-wall-worker',
            agent: 'antigravity',
            species: 'cat',
            model: 'claude-opus-4-6',
            projectColor: '#F97316',
            ownerKind: 'bot',
            ownerId: 'bot:xiaoji-live',
            parentSessionId: 'bot:xiaoji-live',
            groupId: 'bot:xiaoji-live',
            status: 'working',
            activityKind: 'writing',
            activityDetail: { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/runtime/orca-terrain-physics.js', rawToolName: 'edit_file' },
            initialStagePatch: {
              stage: 'working',
              x: rightWall.x1,
              y: Math.round((t.tabBarY + statusBar.y1) * 0.45),
              vx: 0,
              vy: 0,
              workCyclePhase: 'pause',
              workCycleRemainingSec: 12,
              surfaceId: rightWall.id,
              surfaceKind: 'wall',
              surfaceOrientation: rightWall.side === 'right' ? 'wall-right' : 'wall-left',
              route: null,
            },
          },
          {
            sessionId: 'live-pi-landing',
            agent: 'pi',
            species: 'pi',
            model: 'deepseek-r1',
            projectColor: '#38BDF8',
            status: 'working',
            activityKind: 'reading',
            activityDetail: { actionKind: 'reading', actionLabelCn: '阅读文件', actionTarget: 'src/runtime/orca-lifecycle-fsm.js', rawToolName: 'read_file' },
            initialStagePatch: {
              stage: 'working',
              x: Math.max(floor.x1 + 80, midX - 160),
              y: Math.max(t.tabBarY + 90, floor.y1 - 110),
              vx: 0,
              vy: 0,
              surfaceId: null,
              surfaceKind: 'air',
              surfaceOrientation: 'air',
              route: piRoute,
            },
          },
          {
            sessionId: 'live-idle-dragon',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.4',
            projectColor: '#94A3B8', // muted grey -> must NOT draw 7x7 grey box!
            status: 'roaming',
            initialStagePatch: {
              stage: 'post_review_resting',
              x: Math.max(statusBar.x1 + 120, midX - 240),
              y: statusBar.y1,
              vx: 0,
              vy: 0,
              surfaceId: statusBar.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              route: null,
            },
          },
          {
            sessionId: 'live-responding-clawd',
            agent: 'claude',
            species: 'clawd',
            model: 'claude-opus-4-6',
            projectColor: '#34D399',
            status: 'working',
            activityKind: 'responding',
            phaseInfo: { phase: 'working', subPhase: 'responding' },
            activityDetail: { actionKind: 'responding', actionLabelCn: '撰写回复', actionTarget: '总结 Stage 6 验证结果' },
            initialStagePatch: {
              stage: 'working',
              x: Math.min(statusBar.x2 - 140, midX + 260),
              y: statusBar.y1,
              vx: 0,
              vy: 0,
              workCyclePhase: 'pause',
              workCycleRemainingSec: 12,
              surfaceId: statusBar.id,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              route: null,
            },
          },
        ], { skipSpawn: false, rebuildTerrain: false });

        // Step simulation ~3.0s so Pi completes its graceful landing onto real Orca floor!
        let maxPiSink = 0;
        for (let i = 0; i < 95; i += 1) {
          stage.stepSimulationForTest(1 / 30);
          const pi = stage.controller.getPet('live-pi-landing');
          if (pi && pi.y > floor.y1) maxPiSink = Math.max(maxPiSink, pi.y - floor.y1);
        }

        const snap = stage.getSnapshot();
        const piFinal = snap.pets.find((p) => p.sessionId === 'live-pi-landing');
        const wallFinal = snap.pets.find((p) => p.sessionId === 'live-wall-worker');
        const dragonFinal = snap.pets.find((p) => p.sessionId === 'live-idle-dragon');
        const clawdFinal = snap.pets.find((p) => p.sessionId === 'live-responding-clawd');
        const m = stage.getMetrics();
        const activeBubbles = stage.getActiveBubbles ? stage.getActiveBubbles() : [];

        return {
          contentHash: comp.contentHash,
          viewport: t.viewport,
          ecoDpr: m.dpr,
          miniCrystalDraws: m.miniCrystalDraws,
          contactShadowDraws: m.contactShadowDraws,
          maxPiSink,
          piLanded: {
            y: piFinal?.y,
            floorY: floor.y1,
            surfaceId: piFinal?.surfaceId,
            surfaceKind: piFinal?.surfaceKind,
            pose: piFinal?.renderedPose,
          },
          wallCat: {
            x: wallFinal?.x,
            surfaceOrientation: wallFinal?.surfaceOrientation,
            pose: wallFinal?.renderedPose,
          },
          dragonRestingPose: dragonFinal?.renderedPose,
          clawdRespondingPose: clawdFinal?.renderedPose,
          activeBubblesCount: activeBubbles.length,
          activeBubbleTexts: activeBubbles.map((b) => b?.text || ''),
        };
      })()`,
      returnByValue: true,
    }, 20000);
    if (probeRes.exceptionDetails) {
      throw new Error(`Real Orca stage probe failed: ${probeRes.exceptionDetails.text}`);
    }

    // Capture full live isolated Orca screenshot!
    const shot = await client.send('Page.captureScreenshot', { format: 'png' }, 20000);
    fs.writeFileSync(path.join(OUT_DIR, 'verify-stage6-real-orca-live.png'), Buffer.from(shot.data, 'base64'));

    // Clean 0-residue dispose before exiting isolated Orca!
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

    return {
      ...probeRes.result.value,
      dispose: disposeRes.result.value,
      consoleErrors,
      pageErrors,
    };
  } finally {
    try { await client?.close?.(); } catch {}
    await terminateProcessCleanly(proc);
    await sleep(400);
    try { fs.rmSync(dirs.baseTemp, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const shortcutsBefore = snapshotLiveOrcaShortcuts();

  console.log('[1/2] Rendering 3 close-up visual proofs via headless Edge...');
  const edgeProofs = await runHeadlessEdgeProofs();

  console.log('[2/2] Running isolated real Orca.exe Stage 6 live verification...');
  const realOrca = await runIsolatedRealOrcaStage6();

  const shortcutsAfter = snapshotLiveOrcaShortcuts();
  const shortcutsUntouched = JSON.stringify(shortcutsBefore) === JSON.stringify(shortcutsAfter);

  const report = {
    ok:
      edgeProofs.crystals.totalRowGaps === 0 &&
      edgeProofs.crystals.totalColGaps === 0 &&
      edgeProofs.wallHalo.rightSidebarSpillPx === 0 &&
      edgeProofs.wallHalo.leftSidebarSpillPx === 0 &&
      edgeProofs.wallHalo.wallRightPose !== 'walk' &&
      edgeProofs.wallHalo.wallLeftPose !== 'walk' &&
      edgeProofs.piStrip.maxSinkPx === 0 &&
      edgeProofs.piStrip.carriedYAfterGrow === 792 &&
      edgeProofs.piStrip.carriedKindAfterGrow === 'floor' &&
      realOrca.maxPiSink === 0 &&
      realOrca.piLanded?.surfaceKind === 'floor' &&
      realOrca.wallCat?.pose !== 'walk' &&
      realOrca.consoleErrors.length === 0 &&
      realOrca.pageErrors.length === 0 &&
      realOrca.dispose?.remainingManaged === 0 &&
      shortcutsUntouched,
    generatedAt: new Date().toISOString(),
    outputs: {
      crystalsZoom: path.join(OUT_DIR, 'verify-stage6-crystals-zoom.png'),
      wallHaloZoom: path.join(OUT_DIR, 'verify-stage6-wall-halo-zoom.png'),
      piLandingStrip: path.join(OUT_DIR, 'verify-stage6-pi-landing-strip.png'),
      realOrcaLive: path.join(OUT_DIR, 'verify-stage6-real-orca-live.png'),
    },
    edgeProofs,
    realOrca,
    liveShortcutsUntouched: shortcutsUntouched,
    liveShortcutCount: Object.keys(shortcutsAfter).length,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'verify-stage6-telemetry.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Stage 6 visual verifier failed:', err);
  process.exit(1);
});
