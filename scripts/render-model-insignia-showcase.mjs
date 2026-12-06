#!/usr/bin/env node
// Renders Stage 4 visual QA showcase + 0.1s (10fps, 16-frame) continuous falling-sand motion strip for orca-model-insignia.js
// Uses pure Node + headless Microsoft Edge + ADR-002 allowlisted CDP (Page.*/Runtime.*/Target.* only)
// Loads VERBATIM vendor/dual-mascot-rig.js, vendor/pi-hummingbird-rig.js, vendor/faithful-32px-originals.js
// alongside src/runtime/orca-model-insignia.js — ZERO mascot pixel mutation!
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

function wrapBrowserGlobal(code) {
  return `(function(module, exports, require){\n${code}\n})(undefined, undefined, undefined);`;
}

async function startBlankHttpServer() {
  const server = http.createServer((req, res) => {
    if (req.url === '/canvas') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><head><meta charset="utf-8"><title>Model Insignia Falling-Sand Renderer</title></head><body style="margin:0;background:#090A0F;"></body></html>');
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
    '--window-size=1280,800',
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
      if (p) {
        cdpPort = p;
        break;
      }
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

function buildShowcaseRenderExpression() {
  return `(() => {
    const ins = window.__ORCA_PRISM_MODEL_INSIGNIA__;
    const piRig = window.__piHummingbirdRig;
    const f32 = window.PRISM_FAITHFUL_32PX;
    if (!ins || !piRig || !f32) throw new Error('Missing runtime rigs in browser context');

    const W = 2560;
    const H = 1756;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const SAMPLES = [
      { id: 'gemini',   model: 'gemini-2.5-pro',      actor: 'pi',     pose: 'walk', mood: 'working', tag: '4-pt Prismatic Starburst',  sandLabel: 'Prismatic diamond micro-sand + glints' },
      { id: 'claude',   model: 'claude-opus-4-6',     actor: 'pi',     pose: 'walk', mood: 'working', tag: 'Terracotta Flare Diamond',   sandLabel: 'Slow warm gold-amber ember sand' },
      { id: 'openai',   model: 'gpt-5.3-codex',       actor: 'pi',     pose: 'walk', mood: 'working', tag: 'Emerald Hex Matrix Core',    sandLabel: 'Orderly 2x2 emerald matrix cascade' },
      { id: 'deepseek', model: 'deepseek-r1',         actor: 'pi',     pose: 'walk', mood: 'working', tag: 'Ocean Droplet + Ripple Arc', sandLabel: 'Ocean crystal sand + fine end-splash' },
      { id: 'qwen',     model: 'qwen3-235b-a22b',     actor: 'pi',     pose: 'walk', mood: 'working', tag: 'Violet Double-Ring Nucleus', sandLabel: 'Helical swaying violet stardust sand' },
      { id: 'kimi',     model: 'kimi-k2-thinking',    actor: 'pi',     pose: 'walk', mood: 'working', tag: 'Silver Crescent Moon',       sandLabel: 'Dreamy feather-light lunar sand + arcs' },
      { id: 'glm',      model: 'glm-4.7-air',         actor: 'cat',    pose: 'walk', mood: 'working', tag: 'Jade-Cyan Beveled Prism',    sandLabel: 'Jade micro-shard sand w/ breeze drift' },
      { id: 'minimax',  model: 'MiniMax-M2',          actor: 'dragon', pose: 'walk', mood: 'working', tag: 'Crimson Acoustic Wave',      sandLabel: 'Rhythmic coral pulse twinkle sand' },
      { id: 'grok',     model: 'grok-4-fast',         actor: 'cat',    pose: 'walk', mood: 'working', tag: 'Solar-Eclipse Tilted Ring',  sandLabel: 'Brisk high-contrast eclipse spark shower' },
      { id: 'llama',    model: 'llama-3.3-70b',       actor: 'dragon', pose: 'walk', mood: 'working', tag: 'Ice Twin-Chevron Feather',   sandLabel: 'Airy frost dust w/ feather flutter' },
      { id: 'mistral',  model: 'codestral-2501',      actor: 'cat',    pose: 'walk', mood: 'working', tag: 'Flame Stepped-Chevron M',    sandLabel: 'Brisk gold->flame->red ember cascade' },
      { id: 'doubao',   model: 'doubao-seed-1-6',     actor: 'dragon', pose: 'walk', mood: 'working', tag: 'Sky Twin-Leaf Sprout',       sandLabel: 'Floaty azure/mint dew-drop sand' },
    ];

    function roundRectPath(c, x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    }

    function drawMascot(actor, pose, tickIdx, x, y, pxScale) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.imageSmoothingEnabled = false;
      if (actor === 'pi') {
        piRig.drawPiHummingbird(ctx, pose, tickIdx, 0, 0, pxScale, { clipTick: tickIdx, noShadow: false });
      } else {
        f32.drawActor32(ctx, actor, pose, tickIdx, 0, 0, pxScale, { clipTick: tickIdx });
      }
      ctx.restore();
    }

    // Backdrop
    ctx.fillStyle = '#07080C';
    ctx.fillRect(0, 0, W, H);

    // Top Header Banner
    ctx.fillStyle = '#0D1018';
    ctx.fillRect(0, 0, W, 78);
    ctx.fillStyle = 'rgba(102, 157, 246, 0.28)';
    ctx.fillRect(0, 77, W, 1);

    ctx.fillStyle = '#F2F4F8';
    ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Obsidian Prism — 12 Mainstream Model Crystals & Crystal-Emitted Falling Sand', 28, 38);

    ctx.fillStyle = '#9EA8BC';
    ctx.font = '500 14px Consolas, "Segoe UI", monospace';
    ctx.fillText('ZERO Connected Lines · 100% Discrete Falling Pixel Sand (Gravity + Soft Drift) · Sifted Directly Out of Each Floating Crystal (NOT Pet Butt) · Zero-GC 28-Grain Pool · Untouched 32px Mascots', 28, 62);

    function renderThemePanel(theme, panelY) {
      const isLight = theme === 'light';
      const panelX = 20;
      const panelW = W - 40;
      const panelH = 772;
      const bg = isLight ? '#F4F7FB' : '#0B0B0E';
      const cardBg = isLight ? '#FFFFFF' : '#11131A';
      const stageBg = isLight ? '#F4F7FB' : '#0B0B0E';
      const borderCol = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(218, 228, 255, 0.13)';
      const textMain = isLight ? '#0F172A' : '#F2F4F8';
      const textSub = isLight ? '#475569' : '#94A3B8';

      roundRectPath(ctx, panelX, panelY, panelW, panelH, 16);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = isLight ? 'rgba(37, 99, 235, 0.26)' : 'rgba(102, 157, 246, 0.26)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = textMain;
      ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const panelTitle = isLight
        ? 'CRYSTAL LIGHT THEME (#F4F7FB) — Falling Crystal Sand Behind Floating 14x14 Crystals (Pi / Cat / Dragon Untouched)'
        : 'OBSIDIAN DARK THEME (#0B0B0E) — Falling Crystal Sand Behind Floating 14x14 Crystals (Pi / Cat / Dragon Untouched)';
      ctx.fillText(panelTitle, panelX + 20, panelY + 30);

      ctx.fillStyle = isLight ? '#1D4ED8' : '#669DF6';
      ctx.font = '600 12.5px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(
        isLight ? 'Discrete 1-2px Sand Grains · Calibrated Light-Surface Ink & rimDark' : 'Discrete 1-2px Sand Grains · Gravity 32-66 px/s² · Twinkling Stardust Fall',
        panelX + panelW - 20,
        panelY + 29
      );
      ctx.textAlign = 'left';

      const cols = 6;
      const gap = 14;
      const innerX = panelX + 16;
      const innerY = panelY + 44;
      const cardW = Math.floor((panelW - 32 - gap * (cols - 1)) / cols);
      const cardH = 348;

      for (let i = 0; i < SAMPLES.length; i++) {
        const spec = SAMPLES[i];
        const fam = ins.resolveModelFamily(spec.model);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = innerX + col * (cardW + gap);
        const cy = innerY + row * (cardH + gap);

        roundRectPath(ctx, cx, cy, cardW, cardH, 12);
        ctx.fillStyle = cardBg;
        ctx.fill();
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = fam.palette.primary === '#F8FAFC' && isLight ? fam.palette.secondary : fam.palette.primary;
        ctx.fillRect(cx + 12, cy + 1, cardW - 24, 2);

        ctx.fillStyle = textMain;
        ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
        ctx.fillText((i + 1) + '. ' + fam.displayName, cx + 12, cy + 24);

        const badgeW = 30;
        const badgeH = 18;
        const badgeX = cx + cardW - badgeW - 10;
        const badgeY = cy + 10;
        roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 5);
        ctx.fillStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.strokeStyle = isLight ? fam.palette.rimDark : fam.palette.primary;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = isLight ? fam.palette.rimDark : (fam.id === 'grok' ? '#F8FAFC' : fam.palette.highlight);
        ctx.font = '700 11px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fam.shortBadge, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        ctx.fillStyle = textSub;
        ctx.font = '500 11.5px Consolas, monospace';
        ctx.fillText(fam.modelDisplay + '  ·  ' + spec.actor.toUpperCase() + '  ·  g=' + fam.sandProfile.gravity, cx + 12, cy + 41);

        // Stage viewport (real Dark #0B0B0E or Light #F4F7FB backdrop!)
        const sx = cx + 10;
        const sy = cy + 50;
        const sw = cardW - 20;
        const sh = 228;
        roundRectPath(ctx, sx, sy, sw, sh, 9);
        ctx.fillStyle = stageBg;
        ctx.fill();
        ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Subtle horizon floor line near bottom of stage
        ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.07)' : 'rgba(255, 255, 255, 0.06)';
        ctx.fillRect(sx + 10, sy + sh - 26, sw - 20, 1);

        // 4x Crystal Zoom Loupe (top-left of stage)
        const loupeW = 86;
        const loupeH = 96;
        const lx = sx + 10;
        const ly = sy + 10;
        roundRectPath(ctx, lx, ly, loupeW, loupeH, 8);
        ctx.fillStyle = isLight ? '#EDF2F9' : '#131620';
        ctx.fill();
        ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ins.drawModelCrystal(ctx, fam, lx + loupeW / 2, ly + 39, {
          scale: 4,
          timeMs: 360 + i * 190,
          theme,
          mood: spec.mood,
          showShortBadge: false,
        });
        ctx.fillStyle = textSub;
        ctx.font = '600 9.5px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('14x14 @4x', lx + loupeW / 2, ly + loupeH - 6);
        ctx.textAlign = 'left';

        // Place untouched 32x32 mascot on the right, with floating crystal HIGH above upper-rear shoulder
        // so falling sand pours directly out of the crystal and arcs gracefully downward!
        const mascotScale = 3; // 32px * 3 = 96px faithful mascot
        const mascotX = sx + sw - 110;
        const mascotY = spec.actor === 'pi' ? sy + 88 : sy + 104;
        const anchor = ins.computeCrystalAnchor(mascotX + 34, mascotY + 86, 'right', {
          species: spec.actor,
          surfaceKind: spec.actor === 'pi' ? 'air' : 'floor',
          backOffsetX: spec.actor === 'pi' ? 62 : 58,
          offsetY: spec.actor === 'pi' ? 98 : 108,
        });
        const crystalX = anchor.crystalX;
        const crystalY = anchor.crystalY;

        // Simulate realistic rightward glide of the floating crystal pouring falling sand!
        // Crystal glides from (sx + 104, crystalY + 4) -> (crystalX, crystalY) over 0.90s at 60Hz substeps.
        const trailPool = ins.createTrailPool(28);
        const simScale = 2; // 2x integer pixel grid -> ultra-crisp 2px-4px falling grains on 2560px poster
        const startX = (sx + 102) / simScale;
        const endX = crystalX / simScale;
        const baseY = crystalY / simScale;
        const simDur = 0.90;
        const subSteps = 54;
        const dtSim = simDur / subSteps;
        const velX = (endX - startX) / simDur;

        for (let step = 0; step < subSteps; step++) {
          const frac = step / (subSteps - 1);
          const curX = startX + frac * (endX - startX);
          const curY = baseY + Math.sin(frac * Math.PI * 1.5 + i * 0.6) * 2.5;
          ins.emitFromCrystal(trailPool, curX, curY, velX, 0, fam, dtSim, {
            theme,
            isFlying: true,
            fastRate: 26,
          });
          trailPool.update(dtSim);
        }

        // Draw discrete falling crystal sand BEFORE mascot & crystal
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx + 2, sy + 2, sw - 4, sh - 4);
        ctx.clip();
        ctx.scale(simScale, simScale);
        trailPool.render(ctx, theme, 1);
        ctx.restore();

        // Draw untouched faithful 32x32 mascot!
        drawMascot(spec.actor, spec.pose, 2 + (i % 4), mascotX, mascotY, mascotScale);

        // Draw companion 14x14 crystal hovering cleanly at crystalX, crystalY (clearly ABOVE & BEHIND pet!)
        ins.drawModelCrystal(ctx, fam, crystalX, crystalY, {
          scale: 2,
          timeMs: 360 + i * 190,
          theme,
          mood: spec.mood,
          showShortBadge: false,
        });

        // Bottom metadata lines + 3-tone color swatches
        ctx.fillStyle = textMain;
        ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('Crystal: ' + spec.tag, cx + 12, cy + 298);

        ctx.fillStyle = textSub;
        ctx.font = '500 11.2px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('Sand: ' + spec.sandLabel, cx + 12, cy + 317);

        const swatches = [fam.palette.primary, fam.palette.secondary, fam.palette.highlight];
        for (let sIdx = 0; sIdx < swatches.length; sIdx++) {
          const swX = cx + 12 + sIdx * 76;
          const swY = cy + 325;
          ctx.fillStyle = swatches[sIdx];
          ctx.fillRect(swX, swY, 12, 12);
          ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.35)' : 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 1;
          ctx.strokeRect(swX + 0.5, swY + 0.5, 11, 11);
          ctx.fillStyle = textSub;
          ctx.font = '500 10.5px Consolas, monospace';
          ctx.fillText(swatches[sIdx], swX + 16, swY + 10);
        }
      }
    }

    renderThemePanel('dark', 94);
    renderThemePanel('light', 882);

    // Bottom Strip: 13th Generic Fallback + emitSandBurst() Celebration Shower + Subagent Stars + Affiliation Halo
    const footY = 1668;
    roundRectPath(ctx, 20, footY, W - 40, 74, 12);
    ctx.fillStyle = '#0F121A';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 13th Generic Fallback (Dark + Light chips)
    const genFam = ins.resolveModelFamily('local-unknown-gguf');
    ctx.fillStyle = '#11131A';
    ctx.fillRect(34, footY + 12, 50, 50);
    ins.drawModelCrystal(ctx, genFam, 59, footY + 37, { scale: 2.5, timeMs: 500, theme: 'dark', mood: 'idle' });
    ctx.fillStyle = '#F4F7FB';
    ctx.fillRect(90, footY + 12, 50, 50);
    ins.drawModelCrystal(ctx, genFam, 115, footY + 37, { scale: 2.5, timeMs: 500, theme: 'light', mood: 'idle' });

    ctx.fillStyle = '#F2F4F8';
    ctx.font = '700 13.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('13. Generic Fallback', 152, footY + 31);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 11.5px Consolas, monospace';
    ctx.fillText('Silver-slate octahedron · Fine neutral sand', 152, footY + 51);

    // emitSandBurst() demo chip
    ctx.fillStyle = '#0B0B0E';
    ctx.fillRect(590, footY + 10, 106, 54);
    const burstDemo = ins.createTrailPool(28);
    ins.emitSandBurst(burstDemo, 322, (footY + 25) / 2, 'mistral', 14, { theme: 'dark', spreadSpeed: 32 });
    for (let k = 0; k < 12; k++) burstDemo.update(0.025);
    ctx.save();
    ctx.beginPath();
    ctx.rect(590, footY + 10, 106, 54);
    ctx.clip();
    ctx.scale(2, 2);
    burstDemo.render(ctx, 'dark', 1);
    ctx.restore();
    ins.drawModelCrystal(ctx, 'mistral', 643, footY + 27, { scale: 1.4, timeMs: 420, theme: 'dark', mood: 'done' });
    ctx.fillStyle = '#F2F4F8';
    ctx.font = '700 13.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('emitSandBurst() Shower', 708, footY + 31);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 11.5px Consolas, monospace';
    ctx.fillText('Click/pet or task-done radial falling-sand burst', 708, footY + 51);

    // Subagent Orbiting Collaboration Stars (count=3)
    ctx.fillStyle = '#0B0B0E';
    ctx.fillRect(1180, footY + 10, 108, 54);
    ins.drawSubagentStars(ctx, 1234, footY + 37, 3, 620, 'dark', { scale: 1.5, radiusX: 28, radiusY: 12 });
    ins.drawModelCrystal(ctx, 'gemini', 1234, footY + 37, { scale: 1.4, timeMs: 620, theme: 'dark', mood: 'working' });
    ctx.fillStyle = '#F2F4F8';
    ctx.font = '700 13.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('In-Session Subagent Stars (1-3)', 1300, footY + 31);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 11.5px Consolas, monospace';
    ctx.fillText('Orbiting pixel stars · ZERO extra mascot spawned', 1300, footY + 51);

    // Parent / Worker Affiliation Halo
    ctx.fillStyle = '#0B0B0E';
    ctx.fillRect(1840, footY + 10, 112, 54);
    ins.drawAffiliationHalo(ctx, 1896, footY + 41, '#D97757', 840, { scale: 1.45, radiusX: 28, radiusY: 10, theme: 'dark' });
    ins.drawModelCrystal(ctx, 'claude', 1896, footY + 31, { scale: 1.4, timeMs: 840, theme: 'dark', mood: 'working' });
    ctx.fillStyle = '#F2F4F8';
    ctx.font = '700 13.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Parent / Worker Affiliation Halo', 1966, footY + 31);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 11.5px Consolas, monospace';
    ctx.fillText('Crisp segmented ring · team pairing cue', 1966, footY + 51);

    return cv.toDataURL('image/png').slice('data:image/png;base64,'.length);
  })()`;
}

function buildMotionStripRenderExpression() {
  return `(() => {
    const ins = window.__ORCA_PRISM_MODEL_INSIGNIA__;
    const piRig = window.__piHummingbirdRig;
    const f32 = window.PRISM_FAITHFUL_32PX;
    if (!ins || !piRig || !f32) throw new Error('Missing runtime rigs in browser context');

    const W = 2560;
    const H = 1720;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#07080C';
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.fillStyle = '#0D1018';
    ctx.fillRect(0, 0, W, 74);
    ctx.fillStyle = 'rgba(102, 157, 246, 0.28)';
    ctx.fillRect(0, 73, W, 1);

    ctx.fillStyle = '#F2F4F8';
    ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('0.1s Falling-Sand Motion Strip (10 fps · 16 Frames · t=0.0s..1.5s) — Crystal-Emitted Gravity Cascade + Burst', 26, 36);
    ctx.fillStyle = '#9EA8BC';
    ctx.font = '500 13.5px Consolas, monospace';
    ctx.fillText('Sand pours ONLY from each floating crystal & falls under gravity (ZERO lines, NOT from pet butt):  [1] Pi·Gemini  [2] Pi·DeepSeek  [3] Cat·Claude  [4] Dragon·GPT  ·  t=1.2s triggers emitSandBurst()', 26, 58);

    const cols = 4;
    const rows = 4;
    const pad = 16;
    const headerH = 74;
    const cellW = Math.floor((W - pad * (cols + 1)) / cols);
    const cellH = Math.floor((H - headerH - pad * (rows + 1)) / rows);

    const LANES = [
      { label: 'Pi · Gemini',   model: 'gemini-2.5-pro',  actor: 'pi',     surface: 'air',   pose: 'walk', subagentStars: true,  halo: false, accent: '#669DF6' },
      { label: 'Pi · DeepSeek', model: 'deepseek-r1',     actor: 'pi',     surface: 'air',   pose: 'walk', subagentStars: false, halo: false, accent: '#2563EB' },
      { label: 'Cat · Claude',  model: 'claude-opus-4-6', actor: 'cat',    surface: 'floor', pose: 'walk', subagentStars: false, halo: true,  accent: '#D97757' },
      { label: 'Dragon · GPT',  model: 'gpt-5.3-codex',   actor: 'dragon', surface: 'floor', pose: 'walk', subagentStars: false, halo: false, accent: '#10B981' },
    ];

    const laneStates = LANES.map((lane) => ({
      ...lane,
      fam: ins.resolveModelFamily(lane.model),
      pool: ins.createTrailPool(28),
      prevCrystalX: 0,
      prevCrystalY: 0,
      burstTriggered: false,
    }));

    const stageW = cellW - 12;
    const stageH = cellH - 36;
    const laneH = Math.floor(stageH / 4);
    const simScale = 2; // crisp 2x logical pixel sand space

    function petAndCrystalAt(laneIdx, tSec) {
      const st = laneStates[laneIdx];
      // Smooth continuous flight/stride left -> right across t = -0.35s .. 1.50s
      const norm = (tSec + 0.35) / 1.85;
      const petX = 68 + norm * (stageW - 134);
      const baseFootY = laneIdx * laneH + laneH - 14;
      const bobY = laneIdx < 2
        ? Math.sin(tSec * 5.0 + laneIdx * 1.4) * 5.5 - 6
        : Math.abs(Math.sin(tSec * 6.4 + laneIdx)) * -3.5;
      const petY = baseFootY + bobY;

      // Exact crystal anchor cleanly ABOVE & BEHIND the mascot's upper-rear shoulder (NOT at pet butt!)
      const anchor = ins.computeCrystalAnchor(petX, petY, 'right', {
        species: st.actor,
        surfaceKind: st.surface,
        backOffsetX: st.actor === 'pi' ? 38 : 34,
        offsetY: st.actor === 'pi' ? 50 : 54,
      });
      return { petX, petY, crystalX: anchor.crystalX, crystalY: anchor.crystalY };
    }

    // Warm up simulation from t = -0.35s to 0.00s so frame t=0.0s already shows crisp falling sand descending from each crystal!
    const subDt = 1 / 60;
    let simT = -0.35;
    for (let i = 0; i < laneStates.length; i++) {
      const p0 = petAndCrystalAt(i, simT);
      laneStates[i].prevCrystalX = p0.crystalX;
      laneStates[i].prevCrystalY = p0.crystalY;
    }

    function stepSimulationTo(targetT) {
      while (simT < targetT - 1e-6) {
        const dt = Math.min(subDt, targetT - simT);
        simT += dt;
        for (let i = 0; i < laneStates.length; i++) {
          const st = laneStates[i];
          const pos = petAndCrystalAt(i, simT);
          const cvx = (pos.crystalX - st.prevCrystalX) / Math.max(dt, 1e-4);
          const cvy = (pos.crystalY - st.prevCrystalY) / Math.max(dt, 1e-4);
          st.prevCrystalX = pos.crystalX;
          st.prevCrystalY = pos.crystalY;

          // Trigger celebration falling-sand burst cleanly from each crystal at t = 1.2s!
          if (!st.burstTriggered && simT >= 1.195) {
            st.burstTriggered = true;
            ins.emitSandBurst(st.pool, pos.crystalX / simScale, pos.crystalY / simScale, st.fam, 10, {
              theme: 'dark',
              spreadSpeed: 28,
            });
          } else {
            ins.emitFromCrystal(
              st.pool,
              pos.crystalX / simScale,
              pos.crystalY / simScale,
              cvx / simScale,
              cvy / simScale,
              st.fam,
              dt,
              { theme: 'dark', isFlying: i < 2, fastRate: 24 }
            );
          }
          st.pool.update(dt);
        }
      }
    }

    stepSimulationTo(0);

    const frameStats = [];

    for (let f = 0; f < 16; f++) {
      const tSec = Number((f * 0.1).toFixed(1));
      if (f > 0) stepSimulationTo(tSec);

      const col = f % cols;
      const row = Math.floor(f / cols);
      const cx = pad + col * (cellW + pad);
      const cy = headerH + pad + row * (cellH + pad);

      ctx.fillStyle = '#0B0B0E';
      ctx.fillRect(cx, cy, cellW, cellH);

      // Cell header bar
      ctx.fillStyle = '#141724';
      ctx.fillRect(cx, cy, cellW, 28);
      ctx.fillStyle = '#F2F4F8';
      ctx.font = '700 13px Consolas, monospace';
      ctx.fillText('t=' + tSec.toFixed(1) + 's' + (f === 12 ? '  [BURST]' : ''), cx + 10, cy + 19);

      const totalActive = laneStates.reduce((acc, s) => acc + s.pool.activeCount(), 0);
      const maxSingle = laneStates.reduce((acc, s) => Math.max(acc, s.pool.activeCount()), 0);
      frameStats.push({ t: tSec, totalActive, maxSingle });

      ctx.fillStyle = f >= 12 ? '#C4B5FD' : '#669DF6';
      ctx.font = '600 11px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('#' + String(f + 1).padStart(2, '0') + '  ·  grains ' + totalActive + ' (max ' + maxSingle + '/28)', cx + cellW - 10, cy + 18);
      ctx.textAlign = 'left';

      const sx = cx + 6;
      const sy = cy + 32;
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, sy, stageW, stageH);
      ctx.clip();

      for (let i = 0; i < laneStates.length; i++) {
        const st = laneStates[i];
        const ly = sy + i * laneH;

        ctx.fillStyle = i % 2 === 0 ? '#0B0B0E' : '#0E1017';
        ctx.fillRect(sx, ly, stageW, laneH);
        if (i > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(sx, ly, stageW, 1);
        }

        // Lane label tag
        ctx.fillStyle = st.accent;
        ctx.fillRect(sx + 4, ly + 7, 3, 14);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '600 10.5px Consolas, monospace';
        ctx.fillText(st.label, sx + 11, ly + 18);

        // Draw falling crystal sand (ZERO lines, visibly dropping down behind crystal!)
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(simScale, simScale);
        st.pool.render(ctx, 'dark', 1);
        ctx.restore();

        const pos = petAndCrystalAt(i, tSec);
        const ax = sx + pos.petX;
        const ay = sy + pos.petY;
        const mScale = 2; // 32px * 2 = 64px faithful mascot per lane

        // Affiliation Halo beneath Cat·Claude
        if (st.halo) {
          ins.drawAffiliationHalo(ctx, ax, ay - 2, st.fam.palette.primary, tSec * 1000, {
            scale: 1.2,
            radiusX: 26,
            radiusY: 8,
            theme: 'dark',
          });
        }

        // Draw untouched faithful 32x32 mascot anchored cleanly at feet/center
        ctx.save();
        ctx.translate(Math.round(ax - 32), Math.round(ay - 60));
        ctx.imageSmoothingEnabled = false;
        if (st.actor === 'pi') {
          piRig.drawPiHummingbird(ctx, st.pose, f, 0, 0, mScale, { clipTick: f, noShadow: true });
        } else {
          f32.drawActor32(ctx, st.actor, st.pose, f, 0, 0, mScale, { clipTick: f });
        }
        ctx.restore();

        // Companion crystal hovering cleanly at exact anchor (pos.crystalX, pos.crystalY)
        ins.drawModelCrystal(ctx, st.fam, sx + pos.crystalX, sy + pos.crystalY, {
          scale: 1.5,
          timeMs: tSec * 1000,
          theme: 'dark',
          mood: f >= 12 ? 'done' : 'working',
          showShortBadge: false,
        });

        // Subagent Orbiting Stars around Pi·Gemini during t=0.3s..1.3s
        if (st.subagentStars && tSec >= 0.3 && tSec <= 1.3) {
          ins.drawSubagentStars(ctx, ax + 4, ay - 36, 2, tSec * 1000, 'dark', {
            scale: 1.3,
            radiusX: 34,
            radiusY: 13,
          });
        }
      }

      ctx.restore();

      ctx.strokeStyle = f === 0 ? 'rgba(80,163,123,0.70)' : f === 12 ? 'rgba(196,181,253,0.85)' : 'rgba(102,157,246,0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx + 0.5, cy + 0.5, cellW - 1, cellH - 1);
    }

    return {
      b64: cv.toDataURL('image/png').slice('data:image/png;base64,'.length),
      frameStats,
    };
  })()`;
}

async function main() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const edgeExe = findEdgeBinary();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-insignia-qa-'));
  const { server, port: httpPort } = await startBlankHttpServer();

  let edgeProc = null;
  let session = null;

  try {
    const url = `http://127.0.0.1:${httpPort}/canvas`;
    const launched = await launchHeadlessEdge(edgeExe, userDataDir, url);
    edgeProc = launched.proc;
    const target = await waitForPageTarget(launched.cdpPort, '/canvas');
    session = await orcaCdp.CdpSession.connect(target.webSocketDebuggerUrl, 5000);
    await session.send('Page.enable', {});
    await session.send('Runtime.enable', {});

    const dualRigSrc = fs.readFileSync(path.join(ROOT_DIR, 'vendor', 'dual-mascot-rig.js'), 'utf8');
    const piRigSrc = fs.readFileSync(path.join(ROOT_DIR, 'vendor', 'pi-hummingbird-rig.js'), 'utf8');
    const faithful32Src = fs.readFileSync(path.join(ROOT_DIR, 'vendor', 'faithful-32px-originals.js'), 'utf8');
    const insigniaSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'runtime', 'orca-model-insignia.js'), 'utf8');

    await session.evaluate(wrapBrowserGlobal(dualRigSrc), false, 10000);
    await session.evaluate(wrapBrowserGlobal(piRigSrc), false, 10000);
    await session.evaluate(wrapBrowserGlobal(faithful32Src), false, 10000);
    await session.evaluate(wrapBrowserGlobal(insigniaSrc), false, 10000);

    const showcaseB64 = await session.evaluate(buildShowcaseRenderExpression(), false, 30000);
    const showcasePath = path.join(SHOTS_DIR, 'model-insignia-showcase.png');
    fs.writeFileSync(showcasePath, Buffer.from(showcaseB64, 'base64'));

    const stripRes = await session.evaluate(buildMotionStripRenderExpression(), false, 30000);
    const stripPath = path.join(SHOTS_DIR, 'model-insignia-01s-strip.png');
    fs.writeFileSync(stripPath, Buffer.from(stripRes.b64, 'base64'));

    const maxPoolSeen = Math.max(...stripRes.frameStats.map((s) => s.maxSingle));
    console.log(
      JSON.stringify(
        {
          ok: true,
          showcasePath,
          showcaseBytes: fs.statSync(showcasePath).size,
          stripPath,
          stripBytes: fs.statSync(stripPath).size,
          framesRendered: stripRes.frameStats.length,
          maxPoolParticlesPerActor: maxPoolSeen,
        },
        null,
        2
      )
    );
  } finally {
    try { session?.close?.(); } catch {}
    try { edgeProc?.kill?.('SIGTERM'); } catch {}
    await sleep(150);
    try { server.close(); } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error('[render-model-insignia-showcase] ERROR:', err && err.stack ? err.stack : err);
  process.exit(1);
});
