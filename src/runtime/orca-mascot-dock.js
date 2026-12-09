// Obsidian Prism Route B-CDP — Global 5-Mascot Shadow DOM Stage + Live Agent Status Bridge
// Reuses verbatim vendor/dual-mascot-rig.js, vendor/pi-hummingbird-rig.js, and vendor/faithful-32px-originals.js.
// Zero innerHTML writes. 128-entry 60x54 offscreen bitmap LRU cache + semantic frameKey dirty-skip (>=80% idle skip).
// Strict 0Hz on blur / hidden / collapsed / wheel-freeze / reduced-motion.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : window);
  if (!G) return;

  const M = Math;
  const HOST_ID = 'orca-prism-mascot-host';
  const GW = 30;
  const GH = 27;
  const OX = 7;
  const OY = 15;
  const TILE_W = GW * 2; // 60
  const TILE_H = GH * 2; // 54
  const BITMAP_CACHE_LIMIT = 128;
  const TICK_MS = 100;
  const WHEEL_FREEZE_MS = 120;

  const ACTOR_META = Object.freeze({
    dragon: Object.freeze({ id: 'dragon', label: 'Dragon', cn: '白龙', color: '#D7DFEF' }),
    clawd: Object.freeze({ id: 'clawd', label: 'Clawd', cn: 'Clawd', color: '#D97757' }),
    cat: Object.freeze({ id: 'cat', label: 'Cat', cn: '紫猫', color: '#947FD6' }),
    whale: Object.freeze({ id: 'whale', label: 'Whale', cn: '鲸鱼', color: '#4E6FFF' }),
    pi: Object.freeze({ id: 'pi', label: 'Pi', cn: 'Pi 蜂鸟', color: '#5BA4CF' }),
  });

  const LINEUP_PRESETS = Object.freeze({
    all5: Object.freeze(['dragon', 'clawd', 'cat', 'whale', 'pi']),
    quad: Object.freeze(['dragon', 'clawd', 'cat', 'whale']),
    duo: Object.freeze(['clawd', 'cat']),
    pi: Object.freeze(['pi']),
  });

  const isFn = (v) => typeof v === 'function';
  const safeTry = (fn) => { try { return fn(); } catch { return undefined; } };

  // Build Shadow DOM CSS cleanly (zero innerHTML, zero backdrop-filter)
  const SHADOW_CSS = [
    ':host { position: fixed; left: 0; right: 0; bottom: 26px; height: 78px; z-index: 36; pointer-events: none; contain: layout style; font-family: "Segoe UI", system-ui, -apple-system, sans-serif; }',
    '.op-stage-root { position: relative; width: 100%; height: 100%; pointer-events: none; }',
    '.op-corner-shell { position: absolute; right: 14px; bottom: 2px; display: inline-flex; align-items: flex-end; gap: 4px; padding: 4px 8px 3px 8px; border-radius: 14px; pointer-events: none; transition: transform 180ms ease, right 180ms ease, bottom 180ms ease; }',
    '.op-corner-shell[data-dark="1"] { background: rgba(12, 13, 18, 0.78); border: 1px solid rgba(218, 228, 255, 0.14); box-shadow: inset 0 1px 0 rgba(255,255,255,0.08), 0 8px 24px rgba(0,0,0,0.42); color: #F2F2F5; }',
    '.op-corner-shell[data-dark="0"] { background: rgba(255, 255, 255, 0.88); border: 1px solid rgba(15, 23, 42, 0.12); box-shadow: inset 0 1px 0 rgba(255,255,255,0.95), 0 8px 22px rgba(15,23,42,0.10); color: #0F172A; }',
    '.op-wide-rail { position: absolute; left: 0; right: 0; bottom: 0; height: 74px; pointer-events: none; }',
    '.op-actor-slot { position: relative; display: inline-flex; flex-direction: column; align-items: center; justify-content: flex-end; cursor: pointer; pointer-events: auto; user-select: none; outline: none; border-radius: 8px; padding: 1px 2px; transition: transform 140ms ease; }',
    '.op-actor-slot:hover { transform: translateY(-2px); }',
    '.op-actor-slot:focus-visible { outline: 1.5px solid #669DF6; outline-offset: 2px; }',
    '.op-wide-rail .op-actor-slot { position: absolute; bottom: 0; transform: translateX(-50%); }',
    '.op-wide-rail .op-actor-slot:hover { transform: translateX(-50%) translateY(-2px); }',
    '.op-actor-canvas { display: block; image-rendering: pixelated; image-rendering: crisp-edges; }',
    '.op-actor-label { font-size: 9px; line-height: 1; font-weight: 600; letter-spacing: 0.02em; opacity: 0.78; margin-top: 1px; pointer-events: none; }',
    '.op-controls { display: inline-flex; flex-direction: column; gap: 3px; align-items: flex-end; justify-content: flex-end; margin-left: 4px; padding-bottom: 2px; pointer-events: auto; }',
    '.op-wide-controls { position: absolute; right: 14px; bottom: 6px; display: inline-flex; align-items: center; gap: 4px; padding: 3px 6px; border-radius: 999px; pointer-events: auto; }',
    '.op-wide-controls[data-dark="1"] { background: rgba(12, 13, 18, 0.82); border: 1px solid rgba(218, 228, 255, 0.14); color: #F2F2F5; }',
    '.op-wide-controls[data-dark="0"] { background: rgba(255, 255, 255, 0.90); border: 1px solid rgba(15, 23, 42, 0.12); color: #0F172A; }',
    '.op-pill-row { display: inline-flex; align-items: center; gap: 3px; }',
    '.op-btn { appearance: none; border: 1px solid rgba(128, 144, 176, 0.28); background: rgba(128, 144, 176, 0.12); color: inherit; font-size: 9.5px; font-weight: 600; line-height: 1; padding: 3px 5px; border-radius: 6px; cursor: pointer; pointer-events: auto; white-space: nowrap; }',
    '.op-btn:hover { background: rgba(102, 157, 246, 0.24); border-color: rgba(102, 157, 246, 0.55); }',
    '.op-collapsed-pill { position: absolute; right: 14px; bottom: 4px; height: 24px; display: inline-flex; align-items: center; gap: 5px; padding: 0 9px; border-radius: 999px; font-size: 11px; font-weight: 600; cursor: pointer; pointer-events: auto; user-select: none; }',
    '.op-collapsed-pill[data-dark="1"] { background: rgba(13, 15, 22, 0.86); border: 1px solid rgba(102, 157, 246, 0.42); color: #E6EEFF; box-shadow: 0 4px 14px rgba(0,0,0,0.40); }',
    '.op-collapsed-pill[data-dark="0"] { background: rgba(255, 255, 255, 0.92); border: 1px solid rgba(37, 99, 235, 0.34); color: #0F172A; box-shadow: 0 4px 12px rgba(15,23,42,0.10); }',
    '.op-diamond { display: inline-block; width: 8px; height: 8px; transform: rotate(45deg); border-radius: 1.5px; background: linear-gradient(135deg, #669DF6, #9B72CB, #50A37B); }',
    '.op-mood-dot { display: inline-block; width: 6px; height: 6px; border-radius: 999px; background: #50A37B; }',
    '.op-mood-dot[data-mood="working"] { background: #669DF6; }',
    '.op-mood-dot[data-mood="waiting"] { background: #F2B84B; }',
    '.op-mood-dot[data-mood="done"] { background: #9B72CB; }',
  ].join('\n');

  function resolveMoodPose(kind, mood, tickIdx) {
    if (mood === 'working') {
      if (kind === 'pi') return 'slashBoost';
      if (kind === 'clawd') return 'write';
      if (kind === 'dragon') return 'slashPlan';
      if (kind === 'cat') return 'readAlong';
      if (kind === 'whale') return 'whaleSpout';
      return 'write';
    }
    if (mood === 'waiting' || mood === 'blocked') {
      return kind === 'pi' ? 'lookNod' : 'peek';
    }
    if (mood === 'done') {
      return tickIdx % 16 < 8 ? 'cheerSticks' : 'happy';
    }
    return kind === 'pi' ? 'idle:hover' : 'idle';
  }

  const STORY_POSE_CYCLE = Object.freeze({
    plant: 34,
    onFire: 36,
    rickroll: 40,
    butterfly: 32,
    eat: 28,
    eatFish: 26,
    letter: 26,
    catStretch: 26,
    yawnStretch: 26,
    stretch: 18,
    slashCompact: 24,
    slashPlan: 22,
    slashGoal: 22,
    slashSchedule: 20,
    slashGrill: 20,
    wave: 20,
    lookNod: 20,
    slashLearnBulb: 18,
    feedDonut: 18,
    readAlong: 18,
    yawn: 16,
  });

  function resolveIdleState(kind, poseKey, tickIdx) {
    if (poseKey !== 'idle' && poseKey !== 'idle:hover') {
      const basePose = String(poseKey || '').split(':')[0];
      const cycle = STORY_POSE_CYCLE[basePose] || 12;
      return { effectiveTick: M.max(0, M.floor(Number(tickIdx) || 0)) % cycle, blink: '', breath: false };
    }
    const phase = (tickIdx + kind.charCodeAt(0) * 7) % 36;
    const blink = phase === 18 || phase === 19 ? 'closed' : '';
    const breath = kind !== 'pi' && phase >= 8 && phase <= 11;
    if (kind === 'pi') {
      // Calm 600ms hummingbird hover beat during quiet idle (80.6% skip), full 10Hz on active moods
      const hoverBeat = M.floor(phase / 6) % 2;
      return { effectiveTick: hoverBeat, blink, breath: false };
    }
    // Gentle synchronized idle tail sway sharing phase transitions with breath/blink -> 86.1% idle skip
    const swayTick = phase >= 8 && phase <= 17 ? 3 : 0;
    return { effectiveTick: swayTick, blink, breath };
  }

  function extractAgentKey(payload) {
    if (!payload || typeof payload !== 'object') return '';
    const raw = payload.paneKey ?? payload.sessionId ?? payload.id ?? payload.key;
    if (raw === null || raw === undefined) return '';
    return String(raw).trim();
  }

  function extractAgentState(payload) {
    if (typeof payload === 'string') return payload.trim();
    if (!payload || typeof payload !== 'object') return null;
    if (payload.restoredUnconfirmed === true) return null;
    if (payload.rowSource === 'subagent') return null;
    // R5 P2-2: Unconditionally ignore metadata-only packets (providerSessionOnly / programStatusOnly)
    // even if a state/status string is attached — mirrors Orca's official guard.
    if (payload.providerSessionOnly === true || payload.programStatusOnly === true) {
      return null;
    }
    const rawState = payload.state ?? payload.status;
    const str = typeof rawState === 'string' ? rawState.trim() : '';
    if (!str) return null;
    return str;
  }

  function aggregateAgentStatuses(statusMap) {
    if (!statusMap || statusMap.size === 0) return 'idle';
    let hasWorking = false;
    let hasWaiting = false;
    let hasDone = false;
    for (const raw of statusMap.values()) {
      const s = String(typeof raw === 'string' ? raw : raw?.state || raw?.status || '').trim().toLowerCase();
      if (/^(?:working|running|streaming|thinking|executing|active|busy)$/.test(s)) hasWorking = true;
      else if (/^(?:waiting|blocked|needs_input|paused|approval|question)$/.test(s)) hasWaiting = true;
      else if (/^(?:done|completed|succeeded|finished)$/.test(s)) hasDone = true;
    }
    if (hasWorking) return 'working';
    if (hasWaiting) return 'waiting';
    if (hasDone) return 'done';
    return 'idle';
  }

  const PET_VISUAL_CHILD_SEL = 'canvas, img, svg, [style*="background-image"]';

  function isElementHiddenForPetOverlay(el, win) {
    if (!el) return true;
    try {
      const inline = el.style;
      if (inline) {
        if (inline.display === 'none' || inline.visibility === 'hidden') return true;
        const iop = parseFloat(inline.opacity);
        if (Number.isFinite(iop) && iop <= 0.05) return true;
      }
      if (win && isFn(win.getComputedStyle)) {
        const cs = win.getComputedStyle(el);
        if (cs) {
          if (cs.display === 'none' || cs.visibility === 'hidden') return true;
          const cop = parseFloat(cs.opacity);
          if (Number.isFinite(cop) && cop <= 0.05) return true;
        }
      }
    } catch {}
    return false;
  }

  function hasBoundedPetRect(el, vw, vh) {
    if (!el || !isFn(el.getBoundingClientRect)) return false;
    try {
      const r = el.getBoundingClientRect();
      if (!r || !Number.isFinite(r.width) || !Number.isFinite(r.height)) return false;
      return r.width >= 16 && r.height >= 16 && r.width <= vw * 0.45 && r.height <= vh * 0.45;
    } catch {
      return false;
    }
  }

  function hasVisiblePetVisualChild(el, win) {
    if (!el) return false;
    let children = [];
    try {
      if (isFn(el.querySelectorAll)) {
        children = Array.from(el.querySelectorAll(PET_VISUAL_CHILD_SEL) || []);
      } else if (isFn(el.querySelector)) {
        const first = el.querySelector(PET_VISUAL_CHILD_SEL);
        if (first) children = [first];
      }
    } catch {}
    for (const ch of children) {
      if (!ch || isElementHiddenForPetOverlay(ch, win)) continue;
      if (isFn(ch.getBoundingClientRect)) {
        try {
          const cr = ch.getBoundingClientRect();
          if (cr && Number.isFinite(cr.width) && Number.isFinite(cr.height) && cr.width > 0 && cr.height > 0) {
            return true;
          }
        } catch {}
      } else {
        return true;
      }
    }
    return false;
  }

  // Detect real Orca v1.4.287-v1.4.299 PetOverlay (<div aria-hidden="true" class="pointer-events-none fixed z-40"> containing SpriteFrame background-image div, DetectedSpriteFrame canvas, img, or svg) (P2-2)
  function findOrcaPetOverlay(doc) {
    if (!doc || !isFn(doc.querySelectorAll)) return null;
    const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    const vw = Number(win?.innerWidth || doc?.documentElement?.clientWidth || 1600) || 1600;
    const vh = Number(win?.innerHeight || doc?.documentElement?.clientHeight || 1000) || 1000;
    const explicit = doc.querySelector('[data-orca-pet-overlay], .orca-pet-overlay, [data-pet-overlay]');
    if (explicit && !isElementHiddenForPetOverlay(explicit, win)) {
      if (!isFn(explicit.getBoundingClientRect) || hasBoundedPetRect(explicit, vw, vh)) {
        return explicit;
      }
    }
    try {
      const candidates = doc.querySelectorAll('div[aria-hidden="true"].fixed.z-40.pointer-events-none');
      for (const el of candidates) {
        if (!el || el.id === HOST_ID || el.id === 'orca-prism-bg-root') continue;
        if (isElementHiddenForPetOverlay(el, win)) continue;
        if (!hasBoundedPetRect(el, vw, vh)) continue;
        if (hasVisiblePetVisualChild(el, win)) return el;
      }
    } catch {}
    return null;
  }

  // LRU 60x54 Offscreen Bitmap Cache with evicted canvas pooling (zero steady-state canvas allocations!)
  function createSpriteBitmapCache(doc, limit = BITMAP_CACHE_LIMIT) {
    const map = new Map();
    const freeTiles = [];
    const MAX_FREE = 16;
    return {
      get(key) {
        if (!map.has(key)) return null;
        const entry = map.get(key);
        map.delete(key);
        map.set(key, entry);
        return entry.canvas;
      },
      set(key, canvasOrTile, ctxOpt) {
        if (map.has(key)) map.delete(key);
        const entry =
          canvasOrTile && canvasOrTile.canvas
            ? canvasOrTile
            : { canvas: canvasOrTile, ctx: ctxOpt || null };
        map.set(key, entry);
        if (map.size > limit) {
          const oldest = map.keys().next().value;
          const evicted = map.get(oldest);
          map.delete(oldest);
          if (evicted && evicted.canvas && evicted.ctx && freeTiles.length < MAX_FREE) {
            freeTiles.push(evicted);
          }
        }
      },
      clear() {
        map.clear();
        freeTiles.length = 0;
      },
      size: () => map.size,
      createTile() {
        if (freeTiles.length > 0) {
          const reused = freeTiles.pop();
          reused.ctx.clearRect(0, 0, TILE_W, TILE_H);
          reused.ctx.imageSmoothingEnabled = false;
          return reused;
        }
        const c = doc.createElement('canvas');
        c.width = TILE_W;
        c.height = TILE_H;
        const ctx = c.getContext('2d');
        if (ctx) ctx.imageSmoothingEnabled = false;
        return { canvas: c, ctx };
      },
    };
  }

  function drawActorToTileCtx(ctx, kind, poseKey, effectiveTick, opts, renderMode, rigs) {
    if (!ctx) return false;
    ctx.clearRect(0, 0, TILE_W, TILE_H);
    ctx.imageSmoothingEnabled = false;
    const resolvedClipTick =
      opts && Number.isFinite(Number(opts.clipTick))
        ? M.max(0, M.floor(Number(opts.clipTick)))
        : effectiveTick;
    const mergedOpts = { ...(opts || {}), clipTick: resolvedClipTick };

    if (kind === 'pi') {
      const piRig = rigs.piRig;
      if (!piRig || !isFn(piRig.drawPiHummingbird)) return false;
      const origin = piRig.alignPrismOrigin(OX, OY);
      piRig.drawPiHummingbird(ctx, poseKey || 'idle:hover', effectiveTick, origin.ox, origin.oy, 1, mergedOpts);
      return true;
    }

    const faithful = rigs.faithful32;
    if (renderMode !== 'original16' && faithful && isFn(faithful.drawActorFrom16Origin)) {
      faithful.drawActorFrom16Origin(ctx, kind, poseKey || 'idle', effectiveTick, OX, OY, 1, mergedOpts);
      return true;
    }

    const dualRig = rigs.dualRig;
    if (!dualRig || !dualRig.mascotArt || !isFn(dualRig.mascotArt.drawMainActor)) return false;
    dualRig.mascotArt.drawMainActor(ctx, kind, poseKey || 'idle', effectiveTick, OX, OY, 2, mergedOpts);
    return true;
  }

  function isDarkThemeKey(theme) {
    return theme === 'obsidian-dark' || theme === 'warm-dark';
  }

  function mountOrcaMascotDock(initialOpts = {}) {
    const doc = initialOpts.document || (typeof document !== 'undefined' ? document : null);
    const win = initialOpts.window || doc?.defaultView || (typeof window !== 'undefined' ? window : G);
    if (!doc || !doc.body) {
      throw new Error('mountOrcaMascotDock requires document.body');
    }

    const rigs = {
      dualRig: initialOpts.dualRig || G.__agDualMascotRig || null,
      piRig: initialOpts.piRig || G.__piHummingbirdRig || null,
      faithful32: initialOpts.faithful32 || G.PRISM_FAITHFUL_32PX || null,
    };

    const opts = {
      theme: 'obsidian-dark',
      dockMode: 'ecosystem', // ecosystem | corner-dock | wide-rail | collapsed
      lineup: 'all5',          // all5 | quad | duo | pi
      renderMode: 'faithful32', // faithful32 | original16
      showLabels: false,
      tickMs: TICK_MS,
      bgHost: null,
      autoPlay: true,
      wheelFreezeEnabled: false,
      ...initialOpts,
    };

    safeTry(() => doc.getElementById(HOST_ID)?.remove());

    const host = doc.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('data-orca-prism-managed', '1');
    host.style.cssText = 'position:fixed;inset:0;z-index:36;pointer-events:none;contain:layout style;';

    const legacyDockHost = doc.createElement('div');
    legacyDockHost.className = 'op-dock-legacy-layer';
    legacyDockHost.setAttribute('data-orca-prism-managed', '1');
    legacyDockHost.style.cssText = 'position:fixed;left:0;right:0;bottom:26px;height:78px;z-index:36;pointer-events:none;contain:layout style;';
    host.appendChild(legacyDockHost);

    const shadow = isFn(legacyDockHost.attachShadow) ? legacyDockHost.attachShadow({ mode: 'open' }) : legacyDockHost;
    const styleEl = doc.createElement('style');
    styleEl.textContent = SHADOW_CSS;
    shadow.appendChild(styleEl);

    const stageRoot = doc.createElement('div');
    stageRoot.className = 'op-stage-root';
    shadow.appendChild(stageRoot);

    doc.body.appendChild(host);

    let ecosystemStage = null;
    let ecosystemActiveCount = 0;
    let ecosystemSynthetic = false;

    function syncLegacyLayerVisibility() {
      const hideLegacy = opts.dockMode === 'ecosystem' || (ecosystemSynthetic && ecosystemActiveCount > 0);
      legacyDockHost.style.display = hideLegacy ? 'none' : '';
    }

    const ecoStageMod = initialOpts.ecosystemStageMod || G.__ORCA_PRISM_ECOSYSTEM_STAGE__ || null;
    const terrainMod = initialOpts.terrainPhysics || G.__ORCA_PRISM_TERRAIN__ || null;
    const lifecycleMod = initialOpts.lifecycleMod || G.__ORCA_PRISM_LIFECYCLE__ || null;
    const behaviorDirectorMod = initialOpts.behaviorDirectorMod || G.__ORCA_PRISM_BEHAVIOR_DIRECTOR__ || null;
    const comicBubblesMod = initialOpts.comicBubblesMod || G.__ORCA_PRISM_COMIC_BUBBLES__ || null;
    const insigniaMod = initialOpts.insignia || G.__ORCA_PRISM_MODEL_INSIGNIA__ || null;
    const bridgeMod = initialOpts.bridgeMod || G.__ORCA_PRISM_BRIDGE__ || null;

    if (ecoStageMod && isFn(ecoStageMod.mountOrcaEcosystemStage) && terrainMod && lifecycleMod && insigniaMod) {
      ecosystemStage = ecoStageMod.mountOrcaEcosystemStage({
        document: doc,
        window: win,
        host,
        terrainPhysics: terrainMod,
        lifecycleMod,
        behaviorDirectorMod,
        comicBubblesMod,
        insignia: insigniaMod,
        bridgeMod,
        dualRig: rigs.dualRig,
        piRig: rigs.piRig,
        faithful32: rigs.faithful32,
        bgHost: opts.bgHost,
        theme: opts.theme,
        renderMode: opts.renderMode,
        perfMode: opts.perfMode || 'balanced',
        dockMode: opts.dockMode,
        autoStart: opts.autoPlay !== false,
        wheelFreezeEnabled: Boolean(opts.wheelFreezeEnabled),
        enableLiveBridge: opts.enableLiveBridge !== false,
        onActiveCountChange(cnt, info) {
          ecosystemActiveCount = cnt;
          ecosystemSynthetic = Boolean(info && info.syntheticMode);
          syncLegacyLayerVisibility();
          syncTimerState();
        },
      });
    }

    const bitmapCache = createSpriteBitmapCache(doc, BITMAP_CACHE_LIMIT);
    const agentMap = new Map();
    const actorSlots = new Map(); // kind -> { kind, wrap, canvas, ctx, x, lastFrameKey, lastPose, lastRenderMode }
    const burstUntil = new Map();

    let disposed = false;
    let tickIdx = 0;
    let timerId = 0;
    let wheelTimerId = 0;
    let windowActive = true;
    let wheelFrozen = false;
    let reducedMotion = false;
    let currentMood = 'idle';
    let manualMoodOverride = null;
    let doneBurstUntilTick = -1;
    let cornerShellEl = null;
    let moodDotEl = null;
    let widePositions = { dragon: 0.16, clawd: 0.33, cat: 0.50, whale: 0.67, pi: 0.84 };

    const stats = {
      totalSlotTicks: 0,
      actualDraws: 0,
      skippedDraws: 0,
      bitmapCacheHits: 0,
      bitmapCacheMisses: 0,
      domDatasetWrites: 0,
      timerTicks: 0,
      liftoffTriggers: 0,
    };

    const setInt = (fn, ms) => (isFn(win?.setInterval) ? win.setInterval(fn, ms) : setInterval(fn, ms));
    const clrInt = (id) => { if (id) (isFn(win?.clearInterval) ? win.clearInterval(id) : clearInterval(id)); return 0; };
    const setT = (fn, ms) => (isFn(win?.setTimeout) ? win.setTimeout(fn, ms) : setTimeout(fn, ms));
    const clrT = (id) => { if (id) (isFn(win?.clearTimeout) ? win.clearTimeout(id) : clearTimeout(id)); return 0; };

    try {
      if (isFn(win?.matchMedia)) {
        reducedMotion = Boolean(win.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
      }
    } catch {}

    const shouldPauseTimer = () =>
      Boolean(
        disposed ||
        doc.hidden ||
        !windowActive ||
        wheelFrozen ||
        reducedMotion ||
        opts.dockMode === 'collapsed' ||
        opts.dockMode === 'ecosystem' ||
        (ecosystemSynthetic && ecosystemActiveCount > 0)
      );

    function getActiveKinds() {
      return LINEUP_PRESETS[opts.lineup] || LINEUP_PRESETS.all5;
    }

    function getSlotPixelSize() {
      // Compact crisp integer-friendly size: 60x54 in corner-dock, 72x65 in wide-rail
      if (opts.dockMode === 'wide-rail') return { w: 72, h: 65 };
      return { w: 60, h: 54 };
    }

    // Smart avoidance of [data-native-chat-dock] send button & Orca PetOverlay in corner-dock mode
    function updateCornerAvoidance() {
      if (!cornerShellEl || opts.dockMode !== 'corner-dock') return;
      let rightOffset = 14;
      let bottomOffset = 2;
      const vw = Number(win?.innerWidth || 1600);
      const vh = Number(win?.innerHeight || 1000);

      safeTry(() => {
        const petOverlay = findOrcaPetOverlay(doc);
        if (petOverlay && isFn(petOverlay.getBoundingClientRect)) {
          const pr = petOverlay.getBoundingClientRect();
          if (
            pr &&
            pr.width >= 16 &&
            pr.height >= 16 &&
            pr.width <= vw * 0.45 &&
            pr.height <= vh * 0.45 &&
            pr.right > vw - 260 &&
            pr.bottom > vh - 140
          ) {
            rightOffset = M.max(rightOffset, M.round(vw - pr.left + 12));
          }
        }
      });

      safeTry(() => {
        const chatDock = doc.querySelector('[data-native-chat-dock]');
        const shellRect = cornerShellEl.getBoundingClientRect?.();
        if (chatDock && shellRect && shellRect.width > 0 && isFn(chatDock.getBoundingClientRect)) {
          const cr = chatDock.getBoundingClientRect();
          const shellLeft = vw - rightOffset - shellRect.width;
          const shellTop = vh - 26 - bottomOffset - shellRect.height;
          const overlapsX = shellLeft < cr.right && (vw - rightOffset) > cr.left;
          const overlapsY = shellTop < cr.bottom && (vh - 26 - bottomOffset) > cr.top;
          if (overlapsX && overlapsY) {
            // Shift cleanly into right sidebar lane if room, else lift gently above dock
            const rightLaneWidth = vw - cr.right;
            if (rightLaneWidth >= shellRect.width + 20) {
              rightOffset = 12;
            } else {
              bottomOffset = M.max(bottomOffset, M.min(84, M.round(vh - cr.top - 18)));
            }
          }
        }
      });

      cornerShellEl.style.right = `${rightOffset}px`;
      cornerShellEl.style.bottom = `${bottomOffset}px`;
    }

    function mkControlButton(label, title, onClick) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'op-btn';
      btn.textContent = label;
      btn.setAttribute('title', title);
      btn.setAttribute('aria-label', title);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onClick(ev);
      });
      return btn;
    }

    function cycleDockMode() {
      const order = ['ecosystem', 'corner-dock', 'wide-rail', 'collapsed'];
      const next = order[(order.indexOf(opts.dockMode) + 1) % order.length];
      setDockMode(next);
    }

    function cycleLineup() {
      const order = ['all5', 'quad', 'duo', 'pi'];
      const next = order[(order.indexOf(opts.lineup) + 1) % order.length];
      setLineup(next);
    }

    function toggleRenderMode() {
      setRenderMode(opts.renderMode === 'faithful32' ? 'original16' : 'faithful32');
    }

    function createActorElement(kind, w, h, wideIdx, wideTotal) {
      const meta = ACTOR_META[kind];
      const wrap = doc.createElement('div');
      wrap.className = 'op-actor-slot';
      wrap.setAttribute('role', 'button');
      wrap.setAttribute('tabindex', '0');
      wrap.setAttribute('data-kind', kind);
      wrap.setAttribute('aria-label', `${meta.label} (${meta.cn}) — click to pet`);

      if (opts.dockMode === 'wide-rail') {
        const xFrac = Number.isFinite(widePositions[kind])
          ? widePositions[kind]
          : wideTotal <= 1 ? 0.5 : 0.14 + (0.72 * wideIdx) / (wideTotal - 1);
        widePositions[kind] = xFrac;
        wrap.style.left = `${(xFrac * 100).toFixed(2)}%`;
      }

      const cv = doc.createElement('canvas');
      cv.className = 'op-actor-canvas';
      cv.width = w;
      cv.height = h;
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      const ctx = cv.getContext('2d');
      if (ctx) ctx.imageSmoothingEnabled = false;
      wrap.appendChild(cv);

      if (opts.showLabels) {
        const lbl = doc.createElement('span');
        lbl.className = 'op-actor-label';
        lbl.textContent = meta.label;
        wrap.appendChild(lbl);
      }

      let dragMoved = false;
      let startX = 0;
      let startFrac = widePositions[kind] ?? 0.5;
      let dragging = false;

      wrap.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        dragMoved = false;
        startX = ev.clientX;
        startFrac = widePositions[kind] ?? 0.5;
        if (opts.dockMode === 'wide-rail') {
          dragging = true;
          safeTry(() => wrap.setPointerCapture?.(ev.pointerId));
        }
      });

      wrap.addEventListener('pointermove', (ev) => {
        if (!dragging || opts.dockMode !== 'wide-rail') return;
        const vw = M.max(100, Number(win?.innerWidth || 1200));
        const dx = ev.clientX - startX;
        if (M.abs(dx) > 4) dragMoved = true;
        const nextFrac = M.max(0.06, M.min(0.94, startFrac + dx / vw));
        widePositions[kind] = +nextFrac.toFixed(4);
        wrap.style.left = `${(nextFrac * 100).toFixed(2)}%`;
      });

      const endDrag = (ev) => {
        if (!dragging) return;
        dragging = false;
        safeTry(() => wrap.releasePointerCapture?.(ev.pointerId));
      };
      wrap.addEventListener('pointerup', endDrag);
      wrap.addEventListener('pointercancel', endDrag);

      wrap.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (dragMoved) return;
        burstUntil.set(kind, { pose: kind === 'pi' ? 'happy' : 'pet', until: tickIdx + 14 });
        renderTick(tickIdx);
        if (opts.bgHost && isFn(opts.bgHost.disturbPx)) {
          opts.bgHost.disturbPx(ev.clientX, ev.clientY);
        }
      });

      wrap.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        ev.preventDefault();
        wrap.click();
      });

      return { kind, wrap, canvas: cv, ctx, lastFrameKey: '', lastPose: '', lastRenderMode: '' };
    }

    function rebuildDom() {
      actorSlots.clear();
      cornerShellEl = null;
      moodDotEl = null;
      const darkFlag = isDarkThemeKey(opts.theme) ? '1' : '0';

      if (opts.dockMode === 'collapsed') {
        const pill = doc.createElement('button');
        pill.type = 'button';
        pill.className = 'op-collapsed-pill';
        pill.setAttribute('data-dark', darkFlag);
        pill.setAttribute('data-dock-mode', 'collapsed');
        pill.setAttribute('aria-label', 'Expand Obsidian Prism 5-Mascot Stage');

        const diamond = doc.createElement('span');
        diamond.className = 'op-diamond';
        const txt = doc.createElement('span');
        txt.textContent = 'Prism 5';
        moodDotEl = doc.createElement('span');
        moodDotEl.className = 'op-mood-dot';
        moodDotEl.setAttribute('data-mood', getEffectiveMood());

        pill.appendChild(diamond);
        pill.appendChild(txt);
        pill.appendChild(moodDotEl);
        pill.addEventListener('click', () => cycleDockMode());

        stageRoot.replaceChildren(pill);
        syncLegacyLayerVisibility();
        syncTimerState();
        return;
      }

      const kinds = getActiveKinds();
      const { w, h } = getSlotPixelSize();
      const frag = doc.createDocumentFragment();

      if (opts.dockMode === 'wide-rail') {
        const rail = doc.createElement('div');
        rail.className = 'op-wide-rail';
        rail.setAttribute('data-dock-mode', 'wide-rail');
        kinds.forEach((k, idx) => {
          const slot = createActorElement(k, w, h, idx, kinds.length);
          actorSlots.set(k, slot);
          rail.appendChild(slot.wrap);
        });

        const ctrl = doc.createElement('div');
        ctrl.className = 'op-wide-controls';
        ctrl.setAttribute('data-dark', darkFlag);
        moodDotEl = doc.createElement('span');
        moodDotEl.className = 'op-mood-dot';
        moodDotEl.setAttribute('data-mood', getEffectiveMood());
        ctrl.appendChild(moodDotEl);
        ctrl.appendChild(mkControlButton(opts.renderMode === 'faithful32' ? '32px' : '16px', 'Toggle Faithful 32px / Original 16px', toggleRenderMode));
        ctrl.appendChild(mkControlButton(opts.lineup.toUpperCase(), 'Cycle mascot lineup (All 5 / Quad / Duo / Pi)', cycleLineup));
        ctrl.appendChild(mkControlButton('Eco', 'Switch to Full-Window Ecosystem', () => setDockMode('ecosystem')));
        ctrl.appendChild(mkControlButton('Dock', 'Switch to Corner Dock', () => setDockMode('corner-dock')));
        ctrl.appendChild(mkControlButton('—', 'Collapse mascot stage (0Hz)', () => setDockMode('collapsed')));
        rail.appendChild(ctrl);
        frag.appendChild(rail);
      } else {
        const shell = doc.createElement('div');
        shell.className = 'op-corner-shell';
        shell.setAttribute('data-dark', darkFlag);
        shell.setAttribute('data-dock-mode', 'corner-dock');
        cornerShellEl = shell;

        kinds.forEach((k, idx) => {
          const slot = createActorElement(k, w, h, idx, kinds.length);
          actorSlots.set(k, slot);
          shell.appendChild(slot.wrap);
        });

        const ctrl = doc.createElement('div');
        ctrl.className = 'op-controls';
        const row1 = doc.createElement('div');
        row1.className = 'op-pill-row';
        moodDotEl = doc.createElement('span');
        moodDotEl.className = 'op-mood-dot';
        moodDotEl.setAttribute('data-mood', getEffectiveMood());
        row1.appendChild(moodDotEl);
        row1.appendChild(mkControlButton(opts.renderMode === 'faithful32' ? '32px' : '16px', 'Toggle Faithful 32px / Original 16px', toggleRenderMode));
        row1.appendChild(mkControlButton('—', 'Collapse to 24px prism pill (0Hz)', () => setDockMode('collapsed')));

        const row2 = doc.createElement('div');
        row2.className = 'op-pill-row';
        row2.appendChild(mkControlButton(opts.lineup.toUpperCase(), 'Switch lineup', cycleLineup));
        row2.appendChild(mkControlButton('Rail', 'Expand to Wide Rail', cycleDockMode));
        row2.appendChild(mkControlButton('Wave', 'Trigger Tide Swell', () => opts.bgHost?.triggerTideSwell?.()));

        ctrl.appendChild(row1);
        ctrl.appendChild(row2);
        shell.appendChild(ctrl);
        frag.appendChild(shell);
      }

      stageRoot.replaceChildren(frag);
      syncLegacyLayerVisibility();
      updateCornerAvoidance();
      renderTick(tickIdx);
      syncTimerState();
    }

    function getEffectiveMood() {
      if (manualMoodOverride) return manualMoodOverride;
      if (doneBurstUntilTick >= tickIdx) return 'done';
      return currentMood;
    }

    function syncMoodVisuals() {
      const mood = getEffectiveMood();
      if (moodDotEl && moodDotEl.getAttribute('data-mood') !== mood) {
        moodDotEl.setAttribute('data-mood', mood);
      }
      if (opts.bgHost && isFn(opts.bgHost.setSemantic)) {
        const nextSem = mood === 'working' ? 'working' : mood === 'waiting' ? 'waiting' : 'none';
        opts.bgHost.setSemantic(nextSem);
      }
    }

    function renderTick(forcedTick) {
      if (disposed || opts.dockMode === 'collapsed' || opts.dockMode === 'ecosystem') return;
      if (forcedTick != null) tickIdx = M.max(0, M.floor(Number(forcedTick) || 0));
      const { w, h } = getSlotPixelSize();
      const mood = getEffectiveMood();
      if (moodDotEl && moodDotEl.getAttribute('data-mood') !== mood) {
        moodDotEl.setAttribute('data-mood', mood);
      }

      for (const slot of actorSlots.values()) {
        stats.totalSlotTicks += 1;
        const { kind, canvas, ctx } = slot;
        if (!ctx) continue;

        let activePose = resolveMoodPose(kind, mood, tickIdx);
        // Use 'q' (P2-1): dual-mascot-rig defines SYMS.q and pi-hummingbird-rig aliases q -> qmark so all 5 mascots render '?'
        let sym = mood === 'waiting' || mood === 'blocked' ? 'q' : '';
        const burst = burstUntil.get(kind);
        if (burst && tickIdx < burst.until) {
          activePose = burst.pose;
          sym = 'heart';
        } else if (burst) {
          burstUntil.delete(kind);
        }

        const idleState = resolveIdleState(kind, activePose, tickIdx);
        const effTick = idleState.effectiveTick;
        const rMode = kind === 'pi' ? 'native32' : opts.renderMode;
        const frameKey = `${kind}|${rMode}|${activePose}|${effTick}|${idleState.blink}|${idleState.breath ? 1 : 0}|${sym}`;

        if (slot.lastFrameKey === frameKey && canvas.width === w && canvas.height === h) {
          stats.skippedDraws += 1;
          continue;
        }

        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          canvas.style.width = `${w}px`;
          canvas.style.height = `${h}px`;
        }

        let cachedTile = bitmapCache.get(frameKey);
        if (cachedTile) {
          stats.bitmapCacheHits += 1;
        } else {
          stats.bitmapCacheMisses += 1;
          const tile = bitmapCache.createTile();
          const drawOpts = {};
          if (idleState.blink) drawOpts.blinkStage = idleState.blink;
          if (idleState.breath) drawOpts.breath = true;
          if (sym) drawOpts.sym = sym;
          drawActorToTileCtx(tile.ctx, kind, activePose, effTick, drawOpts, opts.renderMode, rigs);
          bitmapCache.set(frameKey, tile);
          cachedTile = tile.canvas;
        }

        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(cachedTile, 0, 0, TILE_W, TILE_H, 0, 0, w, h);
        slot.lastFrameKey = frameKey;
        stats.actualDraws += 1;

        // Only mutate dataset when pose or renderMode actually changes (zero per-tick dataset.tick churn)
        if (slot.lastPose !== activePose) {
          slot.lastPose = activePose;
          canvas.dataset.pose = activePose;
          stats.domDatasetWrites += 1;
        }
        if (slot.lastRenderMode !== rMode) {
          slot.lastRenderMode = rMode;
          canvas.dataset.renderMode = rMode;
          stats.domDatasetWrites += 1;
        }
      }
    }

    function stopTimer() {
      timerId = clrInt(timerId);
    }

    function startTimer() {
      if (timerId || shouldPauseTimer()) return;
      timerId = setInt(() => {
        if (shouldPauseTimer()) {
          stopTimer();
          return;
        }
        stats.timerTicks += 1;
        tickIdx += 1;
        renderTick(tickIdx);
      }, M.max(50, Number(opts.tickMs) || TICK_MS));
    }

    function syncTimerState() {
      if (shouldPauseTimer()) stopTimer();
      else if (opts.autoPlay) startTimer();
    }

    function triggerDoneCelebration() {
      doneBurstUntilTick = tickIdx + 16; // 1.6s cheerSticks
      stats.liftoffTriggers += 1;
      if (opts.bgHost && isFn(opts.bgHost.triggerLiftoffBurst)) {
        opts.bgHost.triggerLiftoffBurst(0.5, 0.72);
      }
      syncMoodVisuals();
      renderTick(tickIdx);
    }

    function updateMoodFromAgents() {
      const prevMood = currentMood;
      const nextMood = aggregateAgentStatuses(agentMap);
      currentMood = nextMood;
      if ((prevMood === 'working' && (nextMood === 'done' || nextMood === 'idle')) || nextMood === 'done') {
        triggerDoneCelebration();
      } else {
        syncMoodVisuals();
        renderTick(tickIdx);
      }
    }

    function setAgentMood(mood) {
      const prev = getEffectiveMood();
      const next = String(mood || 'idle').trim().toLowerCase();
      manualMoodOverride = next === 'auto' ? null : next;
      if (next === 'done' || (prev === 'working' && next === 'done')) {
        manualMoodOverride = null;
        currentMood = 'idle';
        triggerDoneCelebration();
        return;
      }
      syncMoodVisuals();
      renderTick(tickIdx);
    }

    function setDockMode(mode) {
      if (!['ecosystem', 'corner-dock', 'wide-rail', 'collapsed'].includes(mode) || opts.dockMode === mode) return;
      opts.dockMode = mode;
      ecosystemStage?.updateConfig?.({ dockMode: mode });
      rebuildDom();
    }

    function setLineup(lineup) {
      if (!LINEUP_PRESETS[lineup] || opts.lineup === lineup) return;
      opts.lineup = lineup;
      rebuildDom();
    }

    function setRenderMode(mode) {
      const next = mode === 'original16' ? 'original16' : 'faithful32';
      if (opts.renderMode === next) return;
      opts.renderMode = next;
      ecosystemStage?.updateConfig?.({ renderMode: next });
      rebuildDom();
    }

    function setTheme(theme) {
      if (opts.theme === theme) return;
      opts.theme = theme;
      const darkFlag = isDarkThemeKey(opts.theme) ? '1' : '0';
      if (cornerShellEl) cornerShellEl.setAttribute('data-dark', darkFlag);
      const pill = stageRoot.querySelector('.op-collapsed-pill, .op-wide-controls');
      if (pill) pill.setAttribute('data-dark', darkFlag);
      ecosystemStage?.setTheme?.(theme);
    }

    function updateConfig(patch = {}) {
      if (disposed || !patch || typeof patch !== 'object') return;
      if (typeof patch.theme === 'string') setTheme(patch.theme);
      let needRebuild = false;
      if (typeof patch.dockMode === 'string' && ['ecosystem', 'corner-dock', 'wide-rail', 'collapsed'].includes(patch.dockMode) && patch.dockMode !== opts.dockMode) {
        opts.dockMode = patch.dockMode;
        needRebuild = true;
      }
      if (typeof patch.lineup === 'string' && LINEUP_PRESETS[patch.lineup] && patch.lineup !== opts.lineup) {
        opts.lineup = patch.lineup;
        needRebuild = true;
      }
      if (typeof patch.renderMode === 'string') {
        const nm = patch.renderMode === 'original16' ? 'original16' : 'faithful32';
        if (nm !== opts.renderMode) {
          opts.renderMode = nm;
          needRebuild = true;
        }
      }
      if (typeof patch.showLabels === 'boolean' && patch.showLabels !== opts.showLabels) {
        opts.showLabels = patch.showLabels;
        needRebuild = true;
      }
      if (typeof patch.perfMode === 'string') {
        opts.perfMode = patch.perfMode;
      }
      if (typeof patch.wheelFreezeEnabled === 'boolean') {
        opts.wheelFreezeEnabled = patch.wheelFreezeEnabled;
        if (!opts.wheelFreezeEnabled) {
          wheelTimerId = clrT(wheelTimerId);
          wheelFrozen = false;
          syncTimerState();
        }
      }
      ecosystemStage?.updateConfig?.(patch);
      if (needRebuild) rebuildDom();
    }

    // --- Event Listeners & Orca IPC Subscriptions ---
    const cleanupFns = [];
    const bind = (target, event, handler, listenerOpts) => {
      if (!target || !isFn(target.addEventListener)) return;
      target.addEventListener(event, handler, listenerOpts);
      cleanupFns.push(() => safeTry(() => target.removeEventListener(event, handler, listenerOpts)));
    };

    const setWindowActiveState = (active) => {
      windowActive = Boolean(active);
      ecosystemStage?.setWindowActive?.(windowActive);
      syncTimerState();
    };

    bind(doc, 'visibilitychange', () => syncTimerState());
    bind(win, 'blur', () => setWindowActiveState(false));
    bind(win, 'focus', () => setWindowActiveState(true));
    bind(win, 'resize', () => updateCornerAvoidance(), { passive: true });
    bind(win, 'wheel', () => {
      if (disposed || !opts.wheelFreezeEnabled) return;
      wheelFrozen = true;
      stopTimer();
      wheelTimerId = clrT(wheelTimerId);
      wheelTimerId = setT(() => {
        wheelTimerId = 0;
        wheelFrozen = false;
        syncTimerState();
      }, WHEEL_FREEZE_MS);
    }, { passive: true });

    const api = win?.api || null;
    if (api?.ui && isFn(api.ui.onWindowActiveChanged)) {
      safeTry(() => {
        const unsub = api.ui.onWindowActiveChanged((act) => {
          if (!disposed) setWindowActiveState(Boolean(act));
        });
        if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
      });
    }

    // Live Agent Status Bridge (real Orca v1.4.287 window.api.agentStatus paneKey schema — P0-3)
    const upsertAgentEntry = (key, stateVal, connectionId = '') => {
      if (!key || !stateVal) return false;
      agentMap.set(key, { state: stateVal, connectionId: String(connectionId || '') });
      return true;
    };

    const handleAgentSetPayload = (payloadOrId, maybeStatus) => {
      if (disposed) return;
      if (typeof payloadOrId === 'string') {
        const st = extractAgentState(maybeStatus);
        if (!payloadOrId.trim() || !st) return;
        upsertAgentEntry(payloadOrId.trim(), st, '');
        updateMoodFromAgents();
        return;
      }
      if (!payloadOrId || typeof payloadOrId !== 'object') return;
      const key = extractAgentKey(payloadOrId);
      if (!key) return;
      const st = extractAgentState(payloadOrId);
      if (!st) return;
      upsertAgentEntry(key, st, payloadOrId.connectionId || '');
      updateMoodFromAgents();
    };

    const handleAgentClearPayload = (payloadOrId) => {
      if (disposed || payloadOrId == null) return;
      let changed = false;
      if (typeof payloadOrId === 'string') {
        const key = payloadOrId.trim();
        if (key && agentMap.delete(key)) changed = true;
      } else if (typeof payloadOrId === 'object') {
        if (payloadOrId.transient === true) {
          const cid = typeof payloadOrId.connectionId === 'string' ? payloadOrId.connectionId.trim() : '';
          if (cid) {
            for (const [k, v] of [...agentMap.entries()]) {
              if (v && v.connectionId === cid) {
                agentMap.delete(k);
                changed = true;
              }
            }
          }
        } else {
          const key = extractAgentKey(payloadOrId);
          if (key && agentMap.delete(key)) changed = true;
        }
      }
      if (changed) updateMoodFromAgents();
    };

    if (api?.agentStatus) {
      safeTry(() => {
        if (isFn(api.agentStatus.getSnapshot)) {
          Promise.resolve(api.agentStatus.getSnapshot()).then((snap) => {
            if (disposed || !snap) return;
            let loaded = false;
            if (Array.isArray(snap)) {
              for (const item of snap) {
                const key = extractAgentKey(item);
                const st = extractAgentState(item);
                if (upsertAgentEntry(key, st, item?.connectionId || '')) loaded = true;
              }
            } else if (typeof snap === 'object') {
              for (const [k, v] of Object.entries(snap)) {
                const key = extractAgentKey(v) || String(k).trim();
                const st = extractAgentState(v);
                if (upsertAgentEntry(key, st, v?.connectionId || '')) loaded = true;
              }
            }
            if (loaded) updateMoodFromAgents();
          }).catch(() => {});
        }
      });
      safeTry(() => {
        if (isFn(api.agentStatus.onSet)) {
          const unsub = api.agentStatus.onSet(handleAgentSetPayload);
          if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
        }
      });
      safeTry(() => {
        if (isFn(api.agentStatus.onClear)) {
          const unsub = api.agentStatus.onClear(handleAgentClearPayload);
          if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
        }
      });
    }

    rebuildDom();

    function dispose() {
      if (disposed) return;
      disposed = true;
      stopTimer();
      wheelTimerId = clrT(wheelTimerId);
      safeTry(() => ecosystemStage?.dispose?.());
      ecosystemStage = null;
      for (const fn of cleanupFns) safeTry(fn);
      cleanupFns.length = 0;
      actorSlots.clear();
      burstUntil.clear();
      agentMap.clear();
      bitmapCache.clear();
      safeTry(() => host.remove());
    }

    return {
      host,
      shadowRoot: shadow,
      ecosystemStage,
      setDockMode,
      cycleDockMode,
      setLineup,
      setRenderMode,
      setTheme,
      setAgentMood,
      ingestAgentSet: handleAgentSetPayload,
      ingestAgentClear: handleAgentClearPayload,
      setWindowActive: setWindowActiveState,
      updateConfig,
      renderTick,
      start: startTimer,
      stop: stopTimer,
      getState: () => ({
        dockMode: opts.dockMode,
        lineup: opts.lineup,
        renderMode: opts.renderMode,
        theme: opts.theme,
        mood: getEffectiveMood(),
        activeKinds: [...getActiveKinds()],
        timerRunning: Boolean(timerId),
        windowActive,
        wheelFrozen,
        cacheSize: bitmapCache.size(),
      }),
      getStats: () => ({
        ...stats,
        cacheSize: bitmapCache.size(),
        idleSkipRatio: stats.totalSlotTicks > 0 ? +(stats.skippedDraws / stats.totalSlotTicks).toFixed(4) : 0,
        timerRunning: Boolean(timerId),
      }),
      dispose,
    };
  }

  const api = {
    HOST_ID,
    TILE_W,
    TILE_H,
    BITMAP_CACHE_LIMIT,
    ACTOR_META,
    LINEUP_PRESETS,
    resolveMoodPose,
    resolveIdleState,
    extractAgentKey,
    extractAgentState,
    aggregateAgentStatuses,
    findOrcaPetOverlay,
    mountOrcaMascotDock,
    mountMascotDock: mountOrcaMascotDock,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  G.__orcaPrismMascotDock = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
