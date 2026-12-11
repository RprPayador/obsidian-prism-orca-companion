// Obsidian Prism Route B-CDP — Native HiDPI WebGL2 Flowing Code & Horizon Glow Host for Orca Desktop v1.4.287-v1.4.304
// Uses verbatim vendor/ripple-core.js + src/runtime/ripple-worker.js (OffscreenCanvas worker + main-thread fallback)
// Zero innerHTML writes. Continuous non-pausing interaction flow; 0 rAF sleep ONLY when hidden/minimized/disabled/reduced-motion/RVE.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : window);
  if (!G) return;

  const M = Math;
  const { max, min, floor, round, ceil, hypot, pow } = M;

  const BG_ROOT_ID = 'orca-prism-bg-root';
  const GLASS_STYLE_ID = 'orca-prism-glass';
  const INTRO_MS = 1400;
  const AURA_IDLE_MS = 1200;
  const WHEEL_FREEZE_MS = 120;
  const RESIZE_DEBOUNCE_MS = 120;
  const RECT_CACHE_MS = 1000;
  const ACTIVE_MIN_GAP_MS = 33;     // ~30fps smooth balanced interactive ripples (low integrated-GPU load)
  const CALM_IDLE_GAP_MS = 50;      // ~20fps smooth flowing-code ambient (continuous, zero stutter)
  const ECO_CALM_GAP_MS = 96;       // ~10.4fps gentle low-power flow in eco mode (never freezes)
  const LOTUS_CALM_GAP_MS = 42;     // ~23.8fps smooth organic water flow in balanced mode
  const LOTUS_ECO_ACTIVE_GAP_MS = 56;
  const LOTUS_ECO_CALM_GAP_MS = 78;
  const LOTUS_QUALITY_ACTIVE_GAP_MS = 20;
  const LOTUS_QUALITY_CALM_GAP_MS = 33;
  const SCROLL_YIELD_MS = 220;      // Smooth non-pausing pacing while scrolling in lotus-pond mode
  const SCROLL_YIELD_GAP_MS = 46;
  const TYPING_YIELD_MS = 500;      // Gentle non-pausing pacing window while typing / using IME
  const TYPING_YIELD_GAP_MS = 60;   // ~16.7fps smooth continuous pacing while typing (zero pause or jerky 10fps stutter)
  const LOTUS_TYPING_GAP_MS = 56;   // ~17.8fps smooth water flow while typing in lotus-pond mode
  const IDLE_GLOW_MIN_GAP_MS = 64;  // Keep glow fluid alongside flowing code while saving redundant submits
  const FIELD_DPR_CAP = 1.0;        // Crisp 1:1 WebGL2 glyph backing store (-36% GPU fragment load vs 1.25 DPR)
  const GLOW_DPR_CAP = 0.65;
  const LOTUS_BALANCED_DPR_CAP = 0.85; // Silky optical water resolution with ~28% lower integrated-GPU fragment load
  const LOTUS_CTX_LOSS_WINDOW_MS = 10000; // Sliding window for bounded WebGL context-loss fallback to Canvas2D
  const LOTUS_CTX_LOSS_MAX_RETRIES = 2;

  const CLICK_EXCLUDE_SELECTOR =
    'button, a, input, textarea, select, [contenteditable="true"], [data-native-chat-prompt-editor], .monaco-editor, .xterm, [role="dialog"], [role="menu"]';

  const THEMES = Object.freeze({
    'obsidian-dark': Object.freeze({
      dark: true,
      palette: 'obsidian',
      lightPreset: 'crystal',
      background: '#0B0B0E',
      ink: Object.freeze([146, 148, 156]),
      wave: Object.freeze([214, 218, 228]),
    }),
    'crystal-light': Object.freeze({
      dark: false,
      palette: 'obsidian',
      lightPreset: 'crystal',
      background: '#F4F7FB',
      ink: Object.freeze([85, 102, 130]),
      wave: Object.freeze([37, 99, 235]),
    }),
    'warm-dark': Object.freeze({
      dark: true,
      palette: 'warm',
      lightPreset: 'alabaster',
      background: '#141413',
      ink: Object.freeze([180, 174, 162]),
      wave: Object.freeze([217, 119, 87]),
    }),
    'alabaster-light': Object.freeze({
      dark: false,
      palette: 'warm',
      lightPreset: 'alabaster',
      background: '#F6F4EE',
      ink: Object.freeze([102, 92, 78]),
      wave: Object.freeze([194, 89, 52]),
    }),
  });

  const ACCENT_WAVE_DARK = Object.freeze({
    cobalt: [102, 157, 246],
    iris: [165, 138, 248],
    amber: [242, 184, 75],
    mono: [203, 213, 225],
  });
  const ACCENT_WAVE_LIGHT = Object.freeze({
    cobalt: [37, 99, 235],
    iris: [124, 58, 237],
    amber: [217, 119, 6],
    mono: [51, 65, 85],
  });

  const isFn = (v) => typeof v === 'function';
  const clamp = (v, lo, hi) => max(lo, min(hi, v));
  const safeTry = (fn) => { try { return fn(); } catch { return undefined; } };

  function hasHtmlDarkClass(htmlEl) {
    if (!htmlEl) return null;
    if (htmlEl.classList && isFn(htmlEl.classList.contains)) {
      if (htmlEl.classList.contains('dark')) return true;
      if (htmlEl.classList.contains('light') || htmlEl.classList.contains('native-shell')) return false;
    }
    const cls = String(htmlEl.className || '').split(/\s+/).filter(Boolean);
    if (cls.includes('dark')) return true;
    if (cls.includes('light') || cls.includes('native-shell')) return false;
    return null;
  }

  function resolveAutoOrcaTheme(settingsObj, htmlEl, winObj, fallbackTheme = 'obsidian-dark') {
    const s = settingsObj && typeof settingsObj === 'object' ? settingsObj : {};
    let isDark = null;
    if (s.theme === 'dark') isDark = true;
    else if (s.theme === 'light') isDark = false;
    if (isDark === null) isDark = hasHtmlDarkClass(htmlEl);
    if (isDark === null) {
      try {
        if (isFn(winObj?.matchMedia)) {
          isDark = Boolean(winObj.matchMedia('(prefers-color-scheme: dark)')?.matches);
        }
      } catch {}
    }
    if (isDark === null) isDark = fallbackTheme !== 'crystal-light' && fallbackTheme !== 'alabaster-light';

    const presetRaw = String(
      (isDark ? (s.pluginAppThemeDark || s.pluginAppTheme) : (s.pluginAppThemeLight || s.pluginAppTheme)) || ''
    ).trim().toLowerCase();

    if (isDark) {
      if (/(?:warm|claude|terracotta)/.test(presetRaw)) return 'warm-dark';
      return 'obsidian-dark';
    }
    if (/(?:alabaster|warm|claude|terracotta)/.test(presetRaw)) return 'alabaster-light';
    return 'crystal-light';
  }

  function resolveThemeSpec(themeKey, accentTone) {
    const key = Object.prototype.hasOwnProperty.call(THEMES, themeKey) ? themeKey : 'obsidian-dark';
    const base = THEMES[key];
    const accent = String(accentTone || 'follow').trim().toLowerCase();
    const bank = base.dark ? ACCENT_WAVE_DARK : ACCENT_WAVE_LIGHT;
    const wave = Object.prototype.hasOwnProperty.call(bank, accent) ? bank[accent] : base.wave;
    let spectrum = 'default';
    if (accent === 'mono' || accent === 'cobalt' || accent === 'iris' || accent === 'amber') {
      spectrum = accent;
    } else if (base.palette === 'warm') {
      spectrum = 'warm';
    }
    return {
      key,
      dark: base.dark,
      background: base.background,
      ink: [base.ink[0], base.ink[1], base.ink[2]],
      wave: [wave[0], wave[1], wave[2]],
      spectrum,
    };
  }

  function resolveAmbientOpacity(amb) {
    if (amb <= 0.001) return 0;
    if (amb >= 0.999) return 1;
    if (amb <= 0.35) return +(0.38 * (amb / 0.35)).toFixed(4);
    if (amb <= 0.7) return +(0.38 + (0.72 - 0.38) * ((amb - 0.35) / 0.35)).toFixed(4);
    return +(0.72 + (1 - 0.72) * ((amb - 0.7) / 0.3)).toFixed(4);
  }

  function mountOrcaBgHost(initialOpts = {}) {
    const doc = initialOpts.document || (typeof document !== 'undefined' ? document : null);
    const win = initialOpts.window || doc?.defaultView || (typeof window !== 'undefined' ? window : G);
    const core = initialOpts.rippleCore || G.__agCsRippleCore || null;
    const workerMod = initialOpts.rippleWorker !== undefined ? initialOpts.rippleWorker : G.__agPrismRippleWorker || null;
    const lotusPondMod = initialOpts.lotusPondMod !== undefined ? initialOpts.lotusPondMod : (G.__orcaPrismLotusPondBg || null);

    if (!doc || !doc.body || !core) {
      throw new Error('mountOrcaBgHost requires document.body and verbatim ripple-core.js (__agCsRippleCore)');
    }

    const opts = {
      theme: 'obsidian-dark',
      bgStyle: 'code', // 'code' (default verbatim flowing code) | 'lotus-pond'
      perfMode: 'balanced', // balanced (20-24fps calm) | eco (~10fps calm, never freezes) | quality
      ambientIntensity: 100,
      accentTone: 'follow',
      homeGlow: true,
      homeRipple: true,
      semantic: 'none',
      reach: core.DEFAULT_HORIZON_AURA ? core.DEFAULT_HORIZON_AURA.reach : 0.47,
      allowWorker: true,
      prefer2D: false,
      fontFamily: 'Consolas, "Cascadia Mono", ui-monospace, monospace',
      glassCssText: null,
      wheelFreezeEnabled: false,
      ...initialOpts,
    };
    opts.bgStyle = opts.bgStyle === 'lotus-pond' ? 'lotus-pond' : 'code';

    const CW = core.RIPPLE.cellWidth;
    const CH = core.RIPPLE.cellHeight;
    const html = doc.documentElement;
    const nowOf = () => (win?.performance && isFn(win.performance.now) ? win.performance.now() : Date.now());
    const reqAF = (fn) => (isFn(win?.requestAnimationFrame) ? win.requestAnimationFrame(fn) : 0);
    const cancelAF = (id) => { if (id && isFn(win?.cancelAnimationFrame)) win.cancelAnimationFrame(id); return 0; };
    const setT = (fn, ms) => (isFn(win?.setTimeout) ? win.setTimeout(fn, ms) : setTimeout(fn, ms));
    const clrT = (id) => { if (id) (isFn(win?.clearTimeout) ? win.clearTimeout(id) : clearTimeout(id)); return 0; };

    // Remove stale mount if any
    safeTry(() => doc.getElementById(BG_ROOT_ID)?.remove());

    // Inject glass CSS if supplied (zero innerHTML: textContent only)
    let injectedStyleEl = null;
    if (typeof opts.glassCssText === 'string' && opts.glassCssText.length > 0 && doc.head) {
      safeTry(() => doc.getElementById(GLASS_STYLE_ID)?.remove());
      injectedStyleEl = doc.createElement('style');
      injectedStyleEl.id = GLASS_STYLE_ID;
      injectedStyleEl.setAttribute('data-orca-prism-style', '1');
      injectedStyleEl.textContent = opts.glassCssText;
      doc.head.appendChild(injectedStyleEl);
    }

    // Tag html attributes (cleaned up 100% on dispose)
    const setHtmlAttr = (k, v) => {
      if (!html) return;
      if (v == null) {
        if (html.hasAttribute(k)) html.removeAttribute(k);
      } else if (html.getAttribute(k) !== String(v)) {
        html.setAttribute(k, String(v));
      }
    };
    let requestedTheme = opts.theme === 'auto' ? 'auto' : (Object.prototype.hasOwnProperty.call(THEMES, opts.theme) ? opts.theme : 'obsidian-dark');
    let resolvedTheme = requestedTheme === 'auto' ? resolveAutoOrcaTheme(null, html, win, 'obsidian-dark') : requestedTheme;
    let orcaSettingsCache = {};
    let lastHtmlDark = hasHtmlDarkClass(html);
    setHtmlAttr('data-orca-prism', '1');
    setHtmlAttr('data-orca-prism-theme', resolvedTheme);
    setHtmlAttr('data-orca-prism-bg', opts.bgStyle);

    // Pause any official .theme-background-video <video> elements to prevent double GPU decode
    const pausedVideos = new Set();
    const suppressHostVideos = () => {
      safeTry(() => {
        const vids = doc.querySelectorAll('.theme-background-video video');
        for (const v of vids) {
          if (v && !v.paused && isFn(v.pause)) {
            v.pause();
            v.setAttribute('data-orca-prism-paused-video', '1');
            pausedVideos.add(v);
          }
        }
      });
    };
    suppressHostVideos();

    // Build fixed optical host container (promoted to its own GPU compositor layer so scrolling #root never repaints the canvas)
    const host = doc.createElement('div');
    host.id = BG_ROOT_ID;
    host.setAttribute('aria-hidden', 'true');
    host.setAttribute('data-orca-prism-managed', '1');
    host.style.cssText = 'position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;contain:strict;transform:translateZ(0);will-change:transform;';

    const mkCanvas = (cls, zIdx) => {
      const c = doc.createElement('canvas');
      c.className = cls;
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = `position:absolute;inset:0;display:block;pointer-events:none;z-index:${zIdx};transform:translateZ(0);`;
      return c;
    };
    let glowCanvas = mkCanvas('ag-cs-brand-glow', 0);
    glowCanvas.style.width = '100%';
    glowCanvas.style.height = '100%';
    let fieldCanvas = mkCanvas('ag-cs-ripple-canvas', 1);
    host.appendChild(glowCanvas);
    host.appendChild(fieldCanvas);
    if (doc.body.firstChild) doc.body.insertBefore(host, doc.body.firstChild);
    else doc.body.appendChild(host);

    // Runtime state & telemetry
    let disposed = false;
    let cssW = 0;
    let cssH = 0;
    let cols = 0;
    let rows = 0;
    let dpr = 1;
    let glowDpr = 0.65;
    let lotusDpr = 1;
    let waves = core.createWaveField(0, 0);
    let field = null;
    let glow = null;
    let lotusCanvas = null;
    let lotusPond = null;
    let lotusForce2D = false;
    let lotusWorkerFailed = false;
    let lotusCtxLossTimestamps = [];
    let glowWorkerFailed = false;
    let fieldWorkerFailed = false;

    let rafId = 0;
    let idleTimerId = 0;
    let scheduledWakeAt = 0;
    let wheelTimerId = 0;
    let resizeTimerId = 0;
    let bodyMoTimerId = 0;

    let mountedAt = nowOf();
    let prevClock = mountedAt;
    let animMs = 0;
    let lastDrawClock = 0;
    let lastGlowDrawClock = 0;
    let wheelFreezeUntil = 0;
    let scrollYieldUntil = 0;
    let typingYieldUntil = 0;
    let tideAt = 0;
    let tideReach = opts.reach;
    let tideStrength = 1;

    let windowActive = true;
    let modalOpen = false;
    let reduceVisualEffects = false;
    let reducedMotion = false;
    let sleeping = false;
    let vramReleased = false;
    let firstFramePending = true;
    let drawnOnce = false;
    let glowClearedZero = false;
    let lastVisKey = '';

    // Cached pointer/aura state (zero per-frame allocations)
    const auraState = { x: 0, y: 0, active: false, f: 0 };
    const auraPayload = { x: 0, y: 0, radius: 230, strength: 0, active: false };
    const fieldPalReuse = {
      ink: [146, 148, 156],
      wave: [214, 218, 228],
      dark: true,
      fontFamily: opts.fontFamily,
      conv: false,
      alphaScale: 1,
      nebulaLiftScale: 1,
      auraLiftScale: 1,
      prismStrength: 1,
      ambientIntensity: 1,
      spectrum: 'default',
      nebula: undefined,
      aura: auraPayload,
      auraPhase: 0,
    };

    let themeSpec = resolveThemeSpec(resolvedTheme, opts.accentTone);
    let lastPtrX = null;
    let lastPtrY = null;
    let lastPtrClock = 0;
    let lastAuraMove = 0;
    let auraWakeAt = 0;
    let ptrCarry = 0;
    let cachedRect = null;
    let cachedRectAt = 0;

    const stats = {
      rafCalls: 0,
      drawCalls: 0,
      activeDraws: 0,
      calmIdleDraws: 0,
      sleepTransitions: 0,
      wheelFreezeCount: 0,
      scrollYieldCount: 0,
      typingYieldCount: 0,
      glowSkips: 0,
      vramReleaseCount: 0,
      resizeExecutions: 0,
      workerUpgradeCount: 0,
    };

    const isWorkerInst = (inst) => inst && inst.mode === 'worker-webgl2';
    const isLotusMode = () => opts.bgStyle === 'lotus-pond' && Boolean(lotusPondMod && isFn(lotusPondMod.createLotusPondRenderer));
    const parseAmb = () => (isFn(core.parseAmbientScale) ? core.parseAmbientScale(opts.ambientIntensity) : clamp(Number(opts.ambientIntensity) / 100, 0, 1));

    const resolveFieldDpr = () => {
      const raw = Number(win?.devicePixelRatio) || 1;
      const cap = opts.perfMode === 'eco' ? 1.0 : FIELD_DPR_CAP;
      return clamp(raw, 0.5, cap);
    };

    const resolveLotusDpr = () => {
      const raw = Number(win?.devicePixelRatio) || 1;
      const cap = opts.perfMode === 'eco' ? 0.72 : (opts.perfMode === 'quality' || opts.perfMode === 'high' ? 1.25 : LOTUS_BALANCED_DPR_CAP);
      return clamp(+(raw).toFixed(3), 0.5, cap);
    };

    const resolveGlowDprVal = () => {
      const raw = Number(win?.devicePixelRatio) || 1;
      const scale = opts.perfMode === 'eco' ? 0.5 : GLOW_DPR_CAP;
      return clamp(+(raw * scale).toFixed(3), 0.45, GLOW_DPR_CAP);
    };

    const checkMediaReducedMotion = () => {
      try {
        if (isFn(win?.matchMedia)) {
          return Boolean(win.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
        }
      } catch {}
      return false;
    };
    reducedMotion = checkMediaReducedMotion();

    const isVisibleDialogNode = (el) => {
      if (!el || el.hidden) return false;
      if (el.getAttribute?.('aria-hidden') === 'true') return false;
      const st = el.style;
      if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
      return true;
    };

    // O(1) check via real Orca body attributes + direct-child portal scan only (no full-document querySelectorAll storm — P1-3)
    const detectModalOpen = () => {
      try {
        if (doc.body && (doc.body.hasAttribute('data-modal-overlay-open') || doc.body.hasAttribute('data-onboarding-overlay-open'))) {
          return true;
        }
        const kids = doc.body?.children;
        if (kids) {
          for (let i = 0; i < kids.length; i += 1) {
            const el = kids[i];
            if (!el || el.id === 'root' || el.id === BG_ROOT_ID || el.id === 'orca-prism-mascot-host') continue;
            const role = el.getAttribute?.('role');
            if ((role === 'dialog' || role === 'alertdialog') && isVisibleDialogNode(el)) return true;
            if (isFn(el.querySelector)) {
              const nested = el.querySelector('[role="dialog"], [role="alertdialog"]');
              if (nested && isVisibleDialogNode(nested)) return true;
            }
          }
        }
      } catch {}
      return false;
    };
    modalOpen = detectModalOpen();

    const isWindowHidden = () => Boolean(doc.hidden || doc.visibilityState === 'hidden');

    // Low-power 0-rAF static sleep ONLY when truly hidden/minimized, user disabled bg, or reduced-motion/RVE.
    // Foreground interactions (typing, scrolling, clicking, dragging, modals, popovers, menus, webview blur) NEVER sleep!
    const isHardSleeping = () => {
      if (disposed) return true;
      const amb = parseAmb();
      return Boolean(
        isWindowHidden() ||
        reduceVisualEffects ||
        reducedMotion ||
        amb <= 0.001 ||
        (!opts.homeRipple && !opts.homeGlow)
      );
    };

    const isWheelFrozenAt = (now) => wheelFreezeUntil > now;
    const isScrollYieldActiveAt = (now) => scrollYieldUntil > now;
    const isTypingYieldActiveAt = (now) => opts.perfMode !== 'quality' && typingYieldUntil > now;

    function syncCanvasVisibility(amb) {
      const op = resolveAmbientOpacity(amb);
      const off = amb <= 0.001;
      const lotusActive = isLotusMode();
      const key = `${lotusActive ? 1 : 0}|${opts.homeGlow ? 1 : 0}|${opts.homeRipple ? 1 : 0}|${off ? 1 : 0}|${op}`;
      if (key === lastVisKey) return;
      lastVisKey = key;
      if (lotusActive) {
        const showLotus = Boolean(opts.homeRipple);
        const showGlowFallback = Boolean(!showLotus && opts.homeGlow);
        if (lotusCanvas) {
          lotusCanvas.style.display = showLotus ? 'block' : 'none';
          lotusCanvas.style.visibility = off || !showLotus ? 'hidden' : 'visible';
          lotusCanvas.style.opacity = off ? '0' : '1';
        }
        if (fieldCanvas) {
          fieldCanvas.style.display = 'none';
          fieldCanvas.style.visibility = 'hidden';
          fieldCanvas.style.opacity = '0';
        }
        if (glowCanvas) {
          glowCanvas.style.display = showGlowFallback ? 'block' : 'none';
          glowCanvas.style.visibility = off || !showGlowFallback ? 'hidden' : 'visible';
          glowCanvas.style.opacity = off ? '0' : String(op);
        }
        return;
      }
      if (lotusCanvas) {
        lotusCanvas.style.display = 'none';
        lotusCanvas.style.visibility = 'hidden';
        lotusCanvas.style.opacity = '0';
      }
      if (glowCanvas) {
        glowCanvas.style.display = opts.homeGlow ? 'block' : 'none';
        glowCanvas.style.visibility = off ? 'hidden' : 'visible';
        glowCanvas.style.opacity = off ? '0' : String(op);
      }
      if (fieldCanvas) {
        fieldCanvas.style.display = opts.homeRipple ? 'block' : 'none';
        fieldCanvas.style.visibility = off ? 'hidden' : 'visible';
        fieldCanvas.style.opacity = off ? '0' : '1';
      }
    }

    function disposeLotusPond() {
      if (lotusPond) {
        safeTry(() => lotusPond.dispose?.(true));
        lotusPond = null;
      }
      if (lotusCanvas) {
        safeTry(() => lotusCanvas.remove());
        lotusCanvas = null;
      }
    }

    function disposeCodeRenderers(keepGlow = false) {
      if (field) {
        safeTry(() => field.dispose?.(true));
        field = null;
        if (fieldCanvas) {
          swapFieldCanvas();
          fieldCanvas.width = 0;
          fieldCanvas.height = 0;
        }
      }
      if (!keepGlow && glow) {
        safeTry(() => glow.dispose?.(true));
        glow = null;
        if (glowCanvas) {
          swapGlowCanvas();
          glowCanvas.width = 0;
          glowCanvas.height = 0;
        }
      }
    }

    function syncLotusCanvasFallbackBg() {
      if (!lotusCanvas) return;
      const palBg = isFn(lotusPondMod?.resolvePalette)
        ? lotusPondMod.resolvePalette(resolvedTheme)?.cssBg
        : themeSpec.background;
      if (palBg) lotusCanvas.style.backgroundColor = palBg;
    }

    function renderStaticSnapshotIfNeeded(forceLotus = false) {
      if (disposed || isWindowHidden()) return false;
      if (cssW <= 0 || cssH <= 0 || parseAmb() <= 0.001 || (!opts.homeRipple && !opts.homeGlow)) return false;
      if (!drawnOnce || (forceLotus && isLotusMode() && opts.homeRipple)) {
        renderNow(nowOf(), true);
        return true;
      }
      return false;
    }

    const isLotusAutonomous = () => Boolean(isLotusMode() && opts.homeRipple && lotusPond && lotusPond.isWorker);

    const currentLotusState = () => ({
      theme: resolvedTheme,
      perfMode: opts.perfMode,
      ambientIntensity: parseAmb(),
      homeGlow: opts.homeGlow,
      accentTone: opts.accentTone,
    });

    function mountLotusPond(sw = false, force2DOverride = false) {
      if (disposed || !isLotusMode()) return;
      if (sw || lotusPond || lotusCanvas) {
        disposeLotusPond();
      }
      const usePrefer2D = Boolean(opts.prefer2D || lotusForce2D || force2DOverride);
      const createAttempt = (prefer2DFlag) => {
        lotusCanvas = mkCanvas('ag-cs-lotus-pond-canvas', 1);
        lotusCanvas.style.width = '100%';
        lotusCanvas.style.height = '100%';
        syncLotusCanvasFallbackBg();
        host.appendChild(lotusCanvas);
        return lotusPondMod.createLotusPondRenderer(lotusCanvas, {
          document: doc,
          width: cssW || 1280,
          height: cssH || 800,
          dpr: lotusDpr,
          theme: resolvedTheme,
          perfMode: opts.perfMode,
          ambientIntensity: parseAmb(),
          homeGlow: opts.homeGlow,
          prefer2D: prefer2DFlag,
          allowWorker: Boolean(opts.allowWorker && !prefer2DFlag && !lotusWorkerFailed),
          startPaused: isWindowHidden() || isHardSleeping() || isWheelFrozenAt(nowOf()),
          startStill: Boolean(reducedMotion || reduceVisualEffects),
          onWorkerFrame: (info) => {
            if (disposed || !isLotusMode()) return;
            drawnOnce = true;
            firstFramePending = false;
            lastDrawClock = nowOf();
            stats.drawCalls += 1;
            if (info && info.hasInteractive) stats.activeDraws += 1;
            else stats.calmIdleDraws += 1;
          },
          onWorkerFallback: () => {
            if (disposed || !isLotusMode()) return;
            lotusWorkerFailed = true;
            mountLotusPond(true, lotusForce2D);
            if (!isWindowHidden() && !isHardSleeping()) wake(true);
            else renderStaticSnapshotIfNeeded(true);
          },
          onContextLost: () => {
            if (disposed || !isLotusMode()) return;
            const now = nowOf();
            lotusCtxLossTimestamps = lotusCtxLossTimestamps.filter((ts) => now - ts <= LOTUS_CTX_LOSS_WINDOW_MS);
            lotusCtxLossTimestamps.push(now);
            if (lotusCtxLossTimestamps.length >= LOTUS_CTX_LOSS_MAX_RETRIES) {
              lotusForce2D = true;
            }
            mountLotusPond(true, lotusForce2D);
            if (!isWindowHidden() && !isHardSleeping()) wake(true);
            else renderStaticSnapshotIfNeeded(true);
          },
          onContextRestored: () => {
            if (!disposed && isLotusMode()) {
              firstFramePending = true;
              if (!isWindowHidden() && !isHardSleeping()) wake(true);
              else renderStaticSnapshotIfNeeded(true);
            }
          },
        });
      };

      lotusPond = createAttempt(usePrefer2D);
      // P2-1: Once WebGL context creation succeeds, the HTML5 <canvas> context mode is permanently locked;
      // if pipeline init fails (mode === 'none'), discard the locked <canvas> and swap in a fresh one for Canvas2D.
      if (lotusPond && lotusPond.mode === 'none' && !usePrefer2D) {
        disposeLotusPond();
        lotusForce2D = true;
        lotusPond = createAttempt(true);
      }
      drawnOnce = false;
      firstFramePending = true;
      if (lotusPond && cssW > 0 && cssH > 0) {
        lotusPond.resize(cssW, cssH, lotusDpr);
      }
      lastVisKey = '';
      syncCanvasVisibility(parseAmb());
    }

    function swapCanvasEl(oldEl, cls, zIdx, isGlow) {
      const next = mkCanvas(cls, zIdx);
      if (isGlow) {
        next.style.width = '100%';
        next.style.height = '100%';
      }
      if (oldEl && oldEl.parentNode) {
        oldEl.parentNode.replaceChild(next, oldEl);
      } else {
        if (isGlow && fieldCanvas && fieldCanvas.parentNode === host) host.insertBefore(next, fieldCanvas);
        else host.appendChild(next);
      }
      lastVisKey = '';
      syncCanvasVisibility(parseAmb());
      return next;
    }

    const swapGlowCanvas = () => { glowCanvas = swapCanvasEl(glowCanvas, 'ag-cs-brand-glow', 0, true); return glowCanvas; };
    const swapFieldCanvas = () => { fieldCanvas = swapCanvasEl(fieldCanvas, 'ag-cs-ripple-canvas', 1, false); return fieldCanvas; };

    function mountGlow(sw = false) {
      if (disposed || !glowCanvas) return;
      if (sw) {
        safeTry(() => glow?.dispose?.(true));
        swapGlowCanvas();
      }
      const useWorker = Boolean(opts.allowWorker && !opts.prefer2D && !glowWorkerFailed && workerMod && isFn(workerMod.mountManagedGlow));
      if (useWorker) {
        glow = workerMod.mountManagedGlow({
          getCanvas: () => glowCanvas,
          swapCanvas: swapGlowCanvas,
          rippleCore: core,
          doc,
          prefer2D: Boolean(opts.prefer2D),
          allowWorker: !glowWorkerFailed,
          onContextLost: (ev) => {
            // Deduplicate worker contextlost (P1-4): ripple-worker already calls onFallbackDone before onContextLost({ fromWorker: true })
            if (disposed || (ev && ev.fromWorker && glowWorkerFailed)) return;
            glowWorkerFailed = true;
            mountGlow(true);
            wake(true);
          },
          onFallbackDone: () => {
            glowWorkerFailed = true;
            if (!disposed && glowCanvas) {
              safeTry(() => glow?.dispose?.());
              mountGlow(true);
              if (cssW > 0 && cssH > 0) glow?.resize?.(cssW, cssH, glowDpr);
              wake(true);
            }
          },
          onUpgradeReady: () => {
            if (!disposed && !glowWorkerFailed && glow?.mode === 'webgl2') {
              stats.workerUpgradeCount += 1;
              mountGlow(true);
              if (cssW > 0 && cssH > 0) glow?.resize?.(cssW, cssH, glowDpr);
              wake(true);
            }
          },
        });
      } else {
        glow = core.mountBrandHorizonGlow(glowCanvas, {
          prefer2D: Boolean(opts.prefer2D),
          width: cssW,
          height: cssH,
          dpr: glowDpr,
          reach: opts.reach,
          semantic: opts.semantic,
          ambientIntensity: parseAmb(),
          onContextLost: () => { if (!disposed) { mountGlow(true); wake(true); } },
        });
      }
      if (cssW > 0 && cssH > 0 && glow?.resize) {
        glow.resize(cssW, cssH, glowDpr);
      }
    }

    function applyFieldCanvasCssSize(c, r, skipBacking) {
      if (!fieldCanvas) return;
      if (!skipBacking && !isWorkerInst(field)) {
        fieldCanvas.width = round(c * CW * dpr);
        fieldCanvas.height = round(r * CH * dpr);
      }
      fieldCanvas.style.width = `${c * CW}px`;
      fieldCanvas.style.height = `${r * CH}px`;
    }

    function mountField(c, r, sw = false) {
      if (disposed || !fieldCanvas || c <= 0 || r <= 0) return;
      if (sw) {
        safeTry(() => field?.dispose?.(true));
        swapFieldCanvas();
      }
      const useWorker = Boolean(opts.allowWorker && !opts.prefer2D && !fieldWorkerFailed && workerMod && isFn(workerMod.mountManagedField));
      if (useWorker) {
        applyFieldCanvasCssSize(c, r, true);
        field = workerMod.mountManagedField({
          getCanvas: () => fieldCanvas,
          swapCanvas: () => { swapFieldCanvas(); applyFieldCanvasCssSize(c, r, false); return fieldCanvas; },
          cols: c,
          rows: r,
          dpr,
          waves,
          rippleCore: core,
          doc,
          prefer2D: Boolean(opts.prefer2D),
          allowWorker: !fieldWorkerFailed,
          onContextLost: (ev) => {
            // Deduplicate worker contextlost (P1-4): ripple-worker already calls onFallbackDone before onContextLost({ fromWorker: true })
            if (disposed || (ev && ev.fromWorker && fieldWorkerFailed)) return;
            fieldWorkerFailed = true;
            mountField(cols, rows, true);
            wake(true);
          },
          onFallbackDone: () => {
            fieldWorkerFailed = true;
            if (disposed) return null;
            safeTry(() => field?.dispose?.());
            mountField(cols, rows, true);
            firstFramePending = true;
            wake(true);
            return field;
          },
          onUpgradeReady: () => {
            if (!disposed && !fieldWorkerFailed && field?.mode === 'webgl2' && cols > 0 && rows > 0) {
              stats.workerUpgradeCount += 1;
              mountField(cols, rows, true);
              firstFramePending = true;
              wake(true);
            }
          },
        });
        if (field && !isWorkerInst(field)) applyFieldCanvasCssSize(c, r, false);
      } else {
        applyFieldCanvasCssSize(c, r, false);
        field = core.createGlyphField(fieldCanvas, c, r, waves, {
          prefer2D: Boolean(opts.prefer2D),
          onContextLost: () => { if (!disposed) { mountField(cols, rows, true); wake(true); } },
        });
      }
    }

    function stopTimers() {
      rafId = cancelAF(rafId);
      idleTimerId = clrT(idleTimerId);
      scheduledWakeAt = 0;
    }

    function enterSleep(reason = 'sleep') {
      stopTimers();
      safeTry(() => lotusPond?.setPaused?.(true));
      if (!sleeping) {
        sleeping = true;
        stats.sleepTransitions += 1;
        safeTry(() => glow?.setPaused?.(true));
        setHtmlAttr('data-orca-prism-sleep', '1');
        // Only set data-ag-cs-win-blur when truly hidden so frozen ripple-worker.js never pauses on foreground blur/webview/menu
        setHtmlAttr('data-ag-cs-win-blur', reason === 'hidden' ? '1' : null);
      }
    }

    function reclaimVram() {
      resizeTimerId = clrT(resizeTimerId);
      wheelTimerId = clrT(wheelTimerId);
      enterSleep('hidden');
      if (vramReleased) return;
      safeTry(() => glow?.releaseBackingStore?.());
      safeTry(() => field?.releaseBackingStore?.());
      safeTry(() => lotusPond?.releaseBackingStore?.());
      if (fieldCanvas && !isWorkerInst(field)) {
        fieldCanvas.width = 0;
        fieldCanvas.height = 0;
      }
      if (glowCanvas && !isWorkerInst(glow)) {
        glowCanvas.width = 0;
        glowCanvas.height = 0;
      }
      if (lotusCanvas && !lotusPond?.isWorker) {
        lotusCanvas.width = 0;
        lotusCanvas.height = 0;
      }
      vramReleased = true;
      firstFramePending = true;
      drawnOnce = false;
      lastGlowDrawClock = 0;
      stats.vramReleaseCount += 1;
      setHtmlAttr('data-orca-prism-vram-released', '1');
    }

    function getViewportDims() {
      const w = max(0, round(Number(opts.width ?? win?.innerWidth ?? html?.clientWidth ?? 0)));
      const h = max(0, round(Number(opts.height ?? win?.innerHeight ?? html?.clientHeight ?? 0)));
      return { w, h };
    }

    function layout(force = false) {
      if (disposed) return;
      if (isWindowHidden()) {
        reclaimVram();
        return;
      }
      const { w, h } = getViewportDims();
      if (w <= 0 || h <= 0) return;

      const lotusActive = isLotusMode();
      const nextDpr = resolveFieldDpr();
      const nextGlowDpr = resolveGlowDprVal();
      const nextLotusDpr = resolveLotusDpr();
      const nextCols = ceil(w / CW);
      const nextRows = ceil(h / CH);
      const missingRenderer = lotusActive
        ? (opts.homeRipple ? !lotusPond : (opts.homeGlow && !glow))
        : (!field || !glow);
      const changed = force || vramReleased || missingRenderer || w !== cssW || h !== cssH || nextDpr !== dpr || nextGlowDpr !== glowDpr || nextLotusDpr !== lotusDpr || nextCols !== cols || nextRows !== rows;
      if (!changed) return;

      stats.resizeExecutions += 1;
      cssW = w;
      cssH = h;
      cols = nextCols;
      rows = nextRows;
      dpr = nextDpr;
      glowDpr = nextGlowDpr;
      lotusDpr = nextLotusDpr;
      vramReleased = false;
      cachedRect = null;
      firstFramePending = true;
      lastGlowDrawClock = 0;
      setHtmlAttr('data-orca-prism-vram-released', null);

      if (lotusActive) {
        if (opts.homeRipple) {
          disposeCodeRenderers(false);
          if (!lotusPond) mountLotusPond(false);
          else safeTry(() => lotusPond.resize(cssW, cssH, lotusDpr));
        } else {
          disposeLotusPond();
          disposeCodeRenderers(opts.homeGlow);
          if (opts.homeGlow) {
            if (!glow) mountGlow(false);
            else safeTry(() => glow.resize?.(cssW, cssH, glowDpr));
          }
        }
        lastVisKey = '';
        syncCanvasVisibility(parseAmb());
        return;
      }

      disposeLotusPond();
      if (!glow) mountGlow(false);
      else safeTry(() => glow.resize?.(cssW, cssH, glowDpr));

      const needNewWaves = !waves || waves.cols !== cols || waves.rows !== rows;
      if (needNewWaves) waves = core.createWaveField(cols, rows);

      if (field && isFn(field.resize) && field.mode !== 'none') {
        applyFieldCanvasCssSize(cols, rows, false);
        field.resize(cols, rows, waves, dpr);
      } else {
        mountField(cols, rows, false);
      }

      lastVisKey = '';
      syncCanvasVisibility(parseAmb());
    }

    function isActiveMotion(now) {
      if (isLotusMode()) {
        if (lotusPond && isFn(lotusPond.hasInteractiveRipple) && lotusPond.hasInteractiveRipple()) return true;
        if (tideAt > 0 && now - tideAt < 480) return true;
        if (now - mountedAt < INTRO_MS) return true;
        return false;
      }
      if (waves && waves.active && waves.active()) return true;
      if (field && isFn(field.busy) && field.busy()) return true;
      if (auraState.active && lastAuraMove > 0 && now - lastAuraMove < AURA_IDLE_MS) return true;
      if (tideAt > 0 && now - tideAt < 480) return true;
      if (now - mountedAt < INTRO_MS) return true;
      return false;
    }

    function resolveFrameMinGap(now, active, typingYield) {
      if (isLotusMode() && opts.homeRipple) {
        let baseGap;
        if (opts.perfMode === 'eco') {
          baseGap = active ? LOTUS_ECO_ACTIVE_GAP_MS : LOTUS_ECO_CALM_GAP_MS;
        } else if (opts.perfMode === 'quality' || opts.perfMode === 'high') {
          baseGap = active ? LOTUS_QUALITY_ACTIVE_GAP_MS : LOTUS_QUALITY_CALM_GAP_MS;
        } else {
          baseGap = active ? ACTIVE_MIN_GAP_MS : LOTUS_CALM_GAP_MS;
        }
        if (isScrollYieldActiveAt(now)) baseGap = max(baseGap, SCROLL_YIELD_GAP_MS);
        if (typingYield) baseGap = max(baseGap, LOTUS_TYPING_GAP_MS);
        return baseGap;
      }
      if (opts.perfMode === 'eco') {
        const ecoGap = active ? ACTIVE_MIN_GAP_MS : ECO_CALM_GAP_MS;
        return typingYield ? max(ecoGap, TYPING_YIELD_GAP_MS) : ecoGap;
      }
      const baseGap = active ? ACTIVE_MIN_GAP_MS : CALM_IDLE_GAP_MS;
      return typingYield ? max(baseGap, TYPING_YIELD_GAP_MS) : baseGap;
    }

    function scheduleDelayedWake(now, delayMs) {
      const clampedDelay = max(4, ceil(delayMs));
      idleTimerId = clrT(idleTimerId);
      scheduledWakeAt = now + clampedDelay;
      idleTimerId = setT(() => {
        idleTimerId = 0;
        scheduledWakeAt = 0;
        if (disposed || isWindowHidden() || isHardSleeping() || isWheelFrozenAt(nowOf())) return;
        // During active scrolling in any non-autonomous mode (code worker-webgl2 / main-thread webgl2 / fallback),
        // pump drawFrame directly on the timer tick so Blink's compositor-scroll BeginMainFrame starvation
        // can never freeze or stall background frames!
        if (!isLotusAutonomous() && isScrollYieldActiveAt(nowOf())) {
          rafId = cancelAF(rafId);
          drawFrame(nowOf());
          return;
        }
        wake();
      }, clampedDelay);
    }

    function drawFrame(ts) {
      rafId = 0;
      if (disposed) return;
      if (isWindowHidden()) return reclaimVram();
      const now = typeof ts === 'number' && Number.isFinite(ts) ? ts : nowOf();
      if (isWheelFrozenAt(now)) {
        stopTimers();
        return;
      }
      if (isHardSleeping()) {
        // Render one static snapshot if hard sleep was entered before first paint (zero rAF/timer follow-up)
        renderStaticSnapshotIfNeeded(false);
        return enterSleep('sleep');
      }
      if (vramReleased || cssW <= 0 || cssH <= 0) layout(true);
      if (cssW <= 0 || cssH <= 0) return;

      const active = isActiveMotion(now);
      const typingYield = isTypingYieldActiveAt(now);
      const minGap = resolveFrameMinGap(now, active, typingYield);
      // Match frozen ripple-worker.js VSync tolerance so early-arriving VSync frames (1-8ms) draw immediately
      // instead of dropping a frame into setTimeout(4) + next rAF (+32ms double-wait jitter).
      const minGapTol = max(0, min(minGap * 0.88, minGap - (minGap >= 42 ? 8 : 4)));

      const scrollingNow = isScrollYieldActiveAt(now);
      if (drawnOnce && !firstFramePending && lastDrawClock > 0 && now - lastDrawClock < minGapTol) {
        const rem = ceil(minGap - (now - lastDrawClock));
        // Compensate for ~16ms rAF latency when VSync-driven; when timer-pumping during active scroll, wait exact rem
        const delay = (!isLotusAutonomous() && scrollingNow)
          ? max(8, rem)
          : (rem > 20 ? max(4, rem - 16) : max(4, rem - 8));
        scheduleDelayedWake(now, delay);
        return;
      }

      renderNow(now, false);

      // Decide next frame schedule
      if (disposed || isWindowHidden() || isHardSleeping() || isWheelFrozenAt(nowOf())) {
        if (isWindowHidden()) reclaimVram();
        else enterSleep('sleep');
        return;
      }

      const stillActive = isActiveMotion(now);
      const stillYielding = isTypingYieldActiveAt(now);
      const nextGap = resolveFrameMinGap(now, stillActive, stillYielding);
      if (!isLotusAutonomous() && isScrollYieldActiveAt(nowOf())) {
        scheduleDelayedWake(now, max(16, nextGap - 10));
      } else if (nextGap <= 24 || (!isLotusMode() && stillActive && !stillYielding && opts.perfMode !== 'eco')) {
        scheduleNextRaf();
      } else {
        scheduleDelayedWake(now, max(4, nextGap - 16));
      }
    }

    function renderNow(now, stillOverride) {
      const still = Boolean(stillOverride || reducedMotion || reduceVisualEffects);
      const dtMs = still ? 0 : clamp(now - prevClock, 0, 50);
      prevClock = now;
      animMs += dtMs;
      lastDrawClock = now;
      firstFramePending = false;

      if (waves && dtMs > 0) waves.advance(clamp(dtMs / 1000, 0, 0.05), 12);

      // Tide swell curve
      const te = tideAt > 0 ? now - tideAt : -1;
      const inTide = !still && te >= 0 && te < 480;
      if (tideAt > 0 && !inTide) {
        tideAt = 0;
        tideReach = opts.reach;
        tideStrength = 1;
      } else if (inTide) {
        const e = 1 - pow(1 - clamp(te / 480, 0, 1), 2.2);
        tideReach = +(0.2 + (opts.reach - 0.2) * e).toFixed(4);
        tideStrength = +(0.32 + 0.68 * e).toFixed(4);
      } else {
        tideReach = opts.reach;
        tideStrength = 1;
      }

      const amb = parseAmb();
      syncCanvasVisibility(amb);

      if (amb <= 0.001 && auraState.active) {
        auraState.active = false;
        auraState.f = 0;
      }
      if (!still && amb > 0.001 && auraState.active && lastAuraMove > 0) {
        const age = max(0, now - lastAuraMove);
        if (age >= AURA_IDLE_MS) {
          auraState.active = false;
          auraState.f = 0;
        } else {
          const u = age <= 750 ? 1 : (AURA_IDLE_MS - age) / 450;
          const ramp = auraWakeAt && now - auraWakeAt < 180 ? clamp((now - auraWakeAt) / 180, 0.12, 1) : 1;
          auraState.f = u * u * (3 - 2 * u) * ramp;
        }
      }

      const auraOn = Boolean(auraState.active && auraState.f > 0.005 && !still && amb > 0.001);
      auraPayload.x = auraOn ? auraState.x : 0;
      auraPayload.y = auraOn ? auraState.y : 0;
      auraPayload.strength = auraOn ? amb * auraState.f : 0;
      auraPayload.active = auraOn;

      fieldPalReuse.ink = themeSpec.ink;
      fieldPalReuse.wave = themeSpec.wave;
      fieldPalReuse.dark = themeSpec.dark;
      fieldPalReuse.fontFamily = opts.fontFamily;
      fieldPalReuse.alphaScale = resolveAmbientOpacity(amb);
      fieldPalReuse.prismStrength = amb * (themeSpec.spectrum === 'mono' ? 0.45 : 1);
      fieldPalReuse.ambientIntensity = amb;
      fieldPalReuse.spectrum = themeSpec.spectrum;
      fieldPalReuse.nebula = amb <= 0.001 ? false : undefined;
      fieldPalReuse.auraPhase = animMs * 0.0006;

      if (isLotusMode() && opts.homeRipple) {
        if (!lotusPond) mountLotusPond(false);
        if (lotusPond) {
          safeTry(() => lotusPond.draw(animMs, currentLotusState(), still));
        }
        drawnOnce = true;
        if (!lotusPond?.isWorker) {
          stats.drawCalls += 1;
          if (isActiveMotion(now)) stats.activeDraws += 1;
          else stats.calmIdleDraws += 1;
        }
        return;
      }

      if (glow && opts.homeGlow) {
        if (amb <= 0.001) {
          if (!glowClearedZero) {
            safeTry(() => glow.clear?.());
            glowClearedZero = true;
            lastGlowDrawClock = 0;
          }
        } else {
          glowClearedZero = false;
          const typingYield = isTypingYieldActiveAt(now);
          const calmOrYieldIdle = opts.perfMode !== 'quality' && !auraOn && !inTide && (!isActiveMotion(now) || typingYield);
          const skipGlow = Boolean(
            !still &&
            drawnOnce &&
            calmOrYieldIdle &&
            lastGlowDrawClock > 0 &&
            now - lastGlowDrawClock < IDLE_GLOW_MIN_GAP_MS
          );
          if (skipGlow) {
            stats.glowSkips += 1;
          } else {
            lastGlowDrawClock = now;
            safeTry(() => glow.draw?.(animMs, {
              dark: themeSpec.dark,
              still,
              strength: tideStrength,
              reach: tideReach,
              ambientIntensity: amb,
              spectrum: themeSpec.spectrum,
              semantic: opts.semantic,
            }));
          }
        }
      }

      if (field && opts.homeRipple) {
        safeTry(() => field.draw?.(animMs, fieldPalReuse, still));
      }

      drawnOnce = true;
      stats.drawCalls += 1;
      if (isActiveMotion(now)) stats.activeDraws += 1;
      else stats.calmIdleDraws += 1;
    }

    function scheduleNextRaf() {
      if (rafId || disposed || isWindowHidden() || isHardSleeping() || isWheelFrozenAt(nowOf())) return;
      stats.rafCalls += 1;
      rafId = reqAF(drawFrame);
      if (!rafId) {
        // Environment without rAF fallback
        renderNow(nowOf(), true);
      }
    }

    function wake(immediate = false) {
      if (disposed) return;
      if (isWindowHidden()) return reclaimVram();
      const now = nowOf();
      if (isWheelFrozenAt(now)) return;
      if (isHardSleeping()) return enterSleep('sleep');

      // Coalesce high-frequency wake() calls (e.g. 125Hz pointermove) when a frame/timer is already queued cleanly!
      if (!immediate && !sleeping && !vramReleased && !firstFramePending && cssW > 0 && cssH > 0) {
        if (rafId) return;
        if (idleTimerId) {
          const scrollingNonAuto = !isLotusAutonomous() && isScrollYieldActiveAt(now);
          if (lastDrawClock > 0) {
            const curMinGap = resolveFrameMinGap(now, isActiveMotion(now), isTypingYieldActiveAt(now));
            const targetWake = scrollingNonAuto
              ? max(now + 12, lastDrawClock + curMinGap)
              : lastDrawClock + max(4, curMinGap - 16);
            if (scheduledWakeAt > 0 && scheduledWakeAt <= targetWake + 4) return;
          } else if (scrollingNonAuto && scheduledWakeAt > 0 && scheduledWakeAt <= now + 20) {
            return;
          }
        }
      }

      idleTimerId = clrT(idleTimerId);
      scheduledWakeAt = 0;

      const wasSleeping = sleeping;
      const wasVramReleased = vramReleased;
      if (vramReleased || cssW <= 0 || cssH <= 0) layout(true);
      if (sleeping) {
        sleeping = false;
        prevClock = now;
        setHtmlAttr('data-orca-prism-sleep', null);
        setHtmlAttr('data-ag-cs-win-blur', null);
      }
      if (isLotusAutonomous()) {
        rafId = cancelAF(rafId);
        const st = currentLotusState();
        if (immediate) {
          safeTry(() => lotusPond.draw(animMs, st, false));
        }
        safeTry(() => lotusPond.setPaused?.(false, st));
        return;
      }
      if (immediate) {
        rafId = cancelAF(rafId);
        firstFramePending = true;
        drawFrame(now);
        return;
      }
      if (isScrollYieldActiveAt(now)) {
        rafId = cancelAF(rafId);
        const gap = resolveFrameMinGap(now, isActiveMotion(now), isTypingYieldActiveAt(now));
        const rem = lastDrawClock > 0 ? max(12, gap - max(0, now - lastDrawClock)) : 16;
        scheduleDelayedWake(now, rem);
        return;
      }
      scheduleNextRaf();
    }

    // --- Event Listeners (all passive, clean removal on dispose) ---

    // Host container is fixed inset:0, so avoid forcing synchronous getBoundingClientRect() reflows during pointer interaction!
    const getCanvasRect = (now) => {
      if (cssW > 0 && cssH > 0) {
        return { left: 0, top: 0, width: cssW, height: cssH };
      }
      if (!cachedRect || now - cachedRectAt > RECT_CACHE_MS) {
        cachedRectAt = now;
        const activeCanvas = isLotusMode() && lotusCanvas ? lotusCanvas : fieldCanvas;
        cachedRect = activeCanvas && isFn(activeCanvas.getBoundingClientRect)
          ? activeCanvas.getBoundingClientRect()
          : { left: 0, top: 0, width: cssW, height: cssH };
      }
      return cachedRect;
    };

    const isInsideDialog = (target) => Boolean(target && isFn(target.closest) && target.closest('[role="dialog"], [role="alertdialog"]'));

    const onPointerMove = (ev) => {
      if (disposed || isHardSleeping() || isWheelFrozenAt(nowOf())) return;
      if (isInsideDialog(ev.target)) return;
      const now = nowOf();
      const r = getCanvasRect(now);
      const x = ev.clientX - (r.left || 0);
      const y = ev.clientY - (r.top || 0);
      if (x < 0 || y < 0 || x > (r.width || cssW) || y > (r.height || cssH)) {
        lastPtrX = lastPtrY = null;
        ptrCarry = 0;
        if (auraState.active) {
          auraState.active = false;
          firstFramePending = true;
          wake();
        }
        return;
      }
      if (lastPtrX !== null && lastPtrY !== null && lastPtrClock > 0) {
        const dist = hypot(x - lastPtrX, y - lastPtrY);
        const dtSec = max(0.004, (now - lastPtrClock) / 1000);
        const spd = dist / dtSec;
        if (isLotusMode() && opts.homeRipple) {
          if (spd >= 160 && !(ev.target && isFn(ev.target.closest) && ev.target.closest(CLICK_EXCLUDE_SELECTOR))) {
            ptrCarry += dist;
            if (ptrCarry >= 68) {
              ptrCarry = min(20, ptrCarry - 68);
              lotusPond?.spawnRippleAtPx?.(x, y, { strength: clamp(0.32 + (spd - 160) / 3600, 0.32, 0.56), source: 'brush', nowMs: now });
              wake();
            }
          } else {
            ptrCarry *= 0.85;
          }
        } else if (spd >= 220) {
          ptrCarry += dist;
          if (ptrCarry >= 42) {
            ptrCarry = min(20, ptrCarry - 42);
            waves?.skimmer?.(floor(x / CW), floor(y / CH), clamp((spd - 220) / 1800, 0.05, 1));
          }
        } else {
          ptrCarry *= 0.85;
        }
      }
      lastPtrX = x;
      lastPtrY = y;
      lastPtrClock = now;
      lastAuraMove = now;
      if (parseAmb() > 0.001) {
        if (!auraState.active || sleeping) auraWakeAt = now;
        auraState.x = x;
        auraState.y = y;
        auraState.active = true;
        auraState.f = 1;
        wake();
      }
    };

    const onPointerLeave = () => {
      lastPtrX = lastPtrY = null;
      ptrCarry = 0;
      if (auraState.active) {
        auraState.active = false;
        firstFramePending = true;
        wake();
      }
    };

    const onPointerDown = (ev) => {
      if (disposed || ev.button !== 0 || isHardSleeping() || isWheelFrozenAt(nowOf())) return;
      const target = ev.target;
      if (target && isFn(target.closest) && target.closest(CLICK_EXCLUDE_SELECTOR)) return;
      const now = nowOf();
      const r = getCanvasRect(now);
      const x = ev.clientX - (r.left || 0);
      const y = ev.clientY - (r.top || 0);
      if (x < 0 || y < 0 || x > (r.width || cssW) || y > (r.height || cssH)) return;
      if (sleeping) prevClock = now;
      if (isLotusMode() && opts.homeRipple) {
        lotusPond?.spawnRippleAtPx?.(x, y, { strength: 1.0, source: 'click', nowMs: now });
        if (isLotusAutonomous()) {
          if (sleeping || vramReleased) wake(false);
        } else {
          wake(true);
        }
        return;
      }
      waves?.disturb?.(floor(x / CW), floor(y / CH));
      safeTry(() => field?.invalidate?.());
      wake(true);
    };

    const markScrollActivity = () => {
      if (disposed || opts.wheelFreezeEnabled) return;
      const now = nowOf();
      const wasYielding = scrollYieldUntil > now;
      scrollYieldUntil = now + SCROLL_YIELD_MS;
      if (!wasYielding) stats.scrollYieldCount += 1;
      // If any non-autonomous renderer (code worker/main-thread or lotus fallback) is waiting on a
      // main-thread rAF that Blink can starve during compositor scroll, switch immediately to timer pumping!
      if (!isLotusAutonomous() && !isHardSleeping() && !isWindowHidden()) {
        if (rafId) {
          rafId = cancelAF(rafId);
          const rem = lastDrawClock > 0 ? max(12, CALM_IDLE_GAP_MS - max(0, now - lastDrawClock)) : 16;
          scheduleDelayedWake(now, rem);
        } else if (!idleTimerId && !sleeping) {
          scheduleDelayedWake(now, 16);
        }
      }
    };

    const onWheel = () => {
      if (disposed) return;
      if (!opts.wheelFreezeEnabled) {
        // Never pause animation on scroll; keep autonomous lotus worker or scroll-pumped code worker flowing!
        markScrollActivity();
        return;
      }
      const now = nowOf();
      const wasFrozen = isWheelFrozenAt(now);
      wheelFreezeUntil = now + WHEEL_FREEZE_MS;
      if (!wasFrozen) {
        stats.wheelFreezeCount += 1;
        setHtmlAttr('data-orca-prism-wheel-freeze', '1');
        safeTry(() => glow?.setPaused?.(true));
        safeTry(() => lotusPond?.setPaused?.(true));
      }
      stopTimers();
      wheelTimerId = clrT(wheelTimerId);
      wheelTimerId = setT(() => {
        wheelTimerId = 0;
        wheelFreezeUntil = 0;
        setHtmlAttr('data-orca-prism-wheel-freeze', null);
        if (!disposed && !isWindowHidden() && !isHardSleeping()) {
          prevClock = nowOf();
          wake(true);
        }
      }, WHEEL_FREEZE_MS);
    };

    const onVisibilityChange = () => {
      if (disposed) return;
      if (isWindowHidden()) {
        reclaimVram();
        return;
      }
      layout(true);
      if (!isHardSleeping()) wake(true);
      else {
        renderStaticSnapshotIfNeeded(true);
        enterSleep('sleep');
      }
    };

    // Track window focus telemetry WITHOUT pausing visible background animation on blur/webview/menu/IME focus shifts!
    const setWindowActiveState = (active) => {
      const next = Boolean(active);
      if (windowActive === next) return;
      windowActive = next;
      if (windowActive && !isWindowHidden() && !isHardSleeping() && sleeping) {
        wake(true);
      }
    };

    const onBlur = () => setWindowActiveState(false);
    const onFocus = () => setWindowActiveState(true);

    const scheduleResize = () => {
      if (disposed) return;
      if (isWindowHidden()) return reclaimVram();
      cachedRect = null;
      resizeTimerId = clrT(resizeTimerId);
      resizeTimerId = setT(() => {
        resizeTimerId = 0;
        if (disposed) return;
        if (isWindowHidden()) return reclaimVram();
        const prevResizeCount = stats.resizeExecutions;
        layout(false);
        if (!isHardSleeping() && !isWheelFrozenAt(nowOf())) wake(true);
        else if (isHardSleeping() && stats.resizeExecutions !== prevResizeCount) {
          // Resizing a WebGL canvas clears its backing buffer; repaint 1 static snapshot while staying asleep
          renderStaticSnapshotIfNeeded(true);
        }
      }, RESIZE_DEBOUNCE_MS);
    };

    const onTypingActivity = () => {
      if (disposed) return;
      const now = nowOf();
      const wasYielding = typingYieldUntil > now;
      typingYieldUntil = now + TYPING_YIELD_MS;
      if (!wasYielding) {
        stats.typingYieldCount += 1;
      }
    };

    const cleanupFns = [];
    const bind = (target, event, handler, listenerOpts) => {
      if (!target || !isFn(target.addEventListener)) return;
      target.addEventListener(event, handler, listenerOpts);
      cleanupFns.push(() => safeTry(() => target.removeEventListener(event, handler, listenerOpts)));
    };

    bind(win, 'pointermove', onPointerMove, { passive: true });
    bind(win, 'pointerdown', onPointerDown, { passive: true });
    bind(doc, 'pointerleave', onPointerLeave, { passive: true });
    bind(win, 'wheel', onWheel, { passive: true });
    bind(doc, 'scroll', markScrollActivity, { capture: true, passive: true });
    bind(doc, 'keydown', onTypingActivity, { passive: true });
    bind(doc, 'compositionstart', onTypingActivity, { passive: true });
    bind(doc, 'compositionupdate', onTypingActivity, { passive: true });
    bind(doc, 'input', onTypingActivity, { passive: true });
    bind(doc, 'visibilitychange', onVisibilityChange);
    bind(win, 'blur', onBlur);
    bind(win, 'focus', onFocus);
    bind(win, 'resize', scheduleResize, { passive: true });

    // Reduced-motion media query listener
    safeTry(() => {
      const mq = isFn(win?.matchMedia) ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
      if (mq && isFn(mq.addEventListener)) {
        const onMq = (e) => {
          reducedMotion = Boolean(e.matches);
          if (reducedMotion) {
            renderStaticSnapshotIfNeeded(false);
            enterSleep('reduced-motion');
          } else {
            wake(true);
          }
        };
        mq.addEventListener('change', onMq);
        cleanupFns.push(() => safeTry(() => mq.removeEventListener('change', onMq)));
      }
    });

    // ResizeObserver on documentElement (120ms debounced)
    let ro = null;
    if (isFn(win?.ResizeObserver) && html) {
      ro = new win.ResizeObserver(() => scheduleResize());
      ro.observe(html);
      cleanupFns.push(() => safeTry(() => ro.disconnect()));
    }

    // Helper to apply a resolved theme & notify subscribers (e.g., mascotDock) (P1-1)
    function applyResolvedTheme(nextTheme, triggerRender = true) {
      const valid = Object.prototype.hasOwnProperty.call(THEMES, nextTheme) ? nextTheme : 'obsidian-dark';
      if (resolvedTheme === valid && html?.getAttribute('data-orca-prism-theme') === valid) return false;
      resolvedTheme = valid;
      setHtmlAttr('data-orca-prism-theme', resolvedTheme);
      themeSpec = resolveThemeSpec(resolvedTheme, opts.accentTone);
      syncLotusCanvasFallbackBg();
      if (isFn(opts.onThemeChange)) safeTry(() => opts.onThemeChange(resolvedTheme));
      if (triggerRender && !disposed) {
        safeTry(() => field?.invalidate?.());
        safeTry(() => glow?.invalidate?.());
        firstFramePending = true;
        lastGlowDrawClock = 0;
        if (!isWindowHidden()) {
          if (!isHardSleeping()) wake(true);
          else {
            renderStaticSnapshotIfNeeded(true);
            enterSleep('sleep');
          }
        }
      }
      return true;
    }

    // Lightweight subtree:false body observer watching ONLY direct-child background video mounts & telemetry modal state (NEVER sleeps bg!)
    let bodyMo = null;
    const nodeHasHostVideo = (node) => {
      if (!node || typeof node !== 'object') return false;
      const cls = String(node.className || '');
      if (cls.includes('theme-background-video') || node.tagName === 'VIDEO') return true;
      return Boolean(isFn(node.querySelector) && node.querySelector('.theme-background-video video'));
    };
    const isDirectDialogNode = (node) => {
      if (!node || typeof node !== 'object' || typeof node.getAttribute !== 'function') return false;
      const role = node.getAttribute('role');
      return role === 'dialog' || role === 'alertdialog';
    };
    const flushBodyMutations = (checkVideos) => {
      if (disposed) return;
      modalOpen = detectModalOpen();
      if (checkVideos) suppressHostVideos();
    };
    if (isFn(win?.MutationObserver) && doc.body) {
      let pendingVideoCheck = false;
      bodyMo = new win.MutationObserver((records) => {
        if (disposed) return;
        const list = Array.isArray(records) ? records : [];
        let sawVideoCandidate = false;
        let sawModalAttr = false;
        let sawDialogChange = false;
        for (let i = 0; i < list.length; i += 1) {
          const r = list[i];
          if (!r) continue;
          if (r.type === 'attributes') {
            sawModalAttr = true;
          } else if (r.type === 'childList') {
            const added = r.addedNodes;
            if (added && added.length > 0) {
              for (let j = 0; j < added.length; j += 1) {
                const n = added[j];
                if (!sawVideoCandidate && nodeHasHostVideo(n)) sawVideoCandidate = true;
                if (!sawDialogChange && isDirectDialogNode(n)) sawDialogChange = true;
              }
            }
            const removed = r.removedNodes;
            if (!sawDialogChange && removed && removed.length > 0) {
              for (let j = 0; j < removed.length; j += 1) {
                if (isDirectDialogNode(removed[j])) {
                  sawDialogChange = true;
                  break;
                }
              }
            }
          }
        }
        if (sawVideoCandidate) pendingVideoCheck = true;
        if (!sawModalAttr && !sawVideoCandidate && !sawDialogChange) {
          if (list.length === 0) pendingVideoCheck = true;
          else return;
        }
        if (sawModalAttr) {
          flushBodyMutations(pendingVideoCheck);
          pendingVideoCheck = false;
          return;
        }
        if (bodyMoTimerId) return;
        bodyMoTimerId = setT(() => {
          bodyMoTimerId = 0;
          const vChk = pendingVideoCheck;
          pendingVideoCheck = false;
          flushBodyMutations(vChk);
        }, 120);
      });
      bodyMo.observe(doc.body, {
        childList: true,
        subtree: false,
        attributes: true,
        attributeFilter: ['data-modal-overlay-open', 'data-onboarding-overlay-open'],
      });
      cleanupFns.push(() => safeTry(() => bodyMo.disconnect()));
    }

    // Lightweight html.class observer for real Orca .dark polarity flips (P1-1)
    let htmlThemeMo = null;
    if (isFn(win?.MutationObserver) && html) {
      htmlThemeMo = new win.MutationObserver(() => {
        if (disposed) return;
        const curDark =
          (html.classList && isFn(html.classList.contains))
            ? Boolean(html.classList.contains('dark'))
            : String(html.className || '').split(/\s+/).includes('dark');
        if (curDark === lastHtmlDark) return;
        lastHtmlDark = curDark;
        if (requestedTheme === 'auto') {
          const liveSettings = { ...orcaSettingsCache, theme: curDark ? 'dark' : 'light' };
          applyResolvedTheme(resolveAutoOrcaTheme(liveSettings, html, win, resolvedTheme), true);
        } else {
          // Preserve user's obsidian/warm family while honoring live Orca dark/light toggle
          const isWarmFamily = resolvedTheme === 'warm-dark' || resolvedTheme === 'alabaster-light';
          const mapped = curDark
            ? (isWarmFamily ? 'warm-dark' : 'obsidian-dark')
            : (isWarmFamily ? 'alabaster-light' : 'crystal-light');
          applyResolvedTheme(mapped, true);
        }
      });
      htmlThemeMo.observe(html, { attributes: true, attributeFilter: ['class'], subtree: false });
      cleanupFns.push(() => safeTry(() => htmlThemeMo.disconnect()));
    }

    // Orca Native IPC Bridges (safe fallback when running outside Orca)
    const api = win?.api || null;
    if (api?.ui) {
      safeTry(() => {
        if (isFn(api.ui.isWindowActive)) {
          Promise.resolve(api.ui.isWindowActive()).then((act) => {
            if (!disposed && typeof act === 'boolean') setWindowActiveState(act);
          }).catch(() => {});
        }
      });
      safeTry(() => {
        if (isFn(api.ui.onWindowActiveChanged)) {
          const unsub = api.ui.onWindowActiveChanged((act) => {
            if (!disposed) setWindowActiveState(Boolean(act));
          });
          if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
        }
      });
    }

    const applyOrcaSettingsObj = (s, isLiveChange = false) => {
      if (!s || typeof s !== 'object' || disposed) return;
      const prevThemeSig = `${orcaSettingsCache.theme || ''}|${orcaSettingsCache.pluginAppTheme || ''}|${orcaSettingsCache.pluginAppThemeDark || ''}|${orcaSettingsCache.pluginAppThemeLight || ''}`;
      orcaSettingsCache = { ...orcaSettingsCache, ...s };
      if (typeof s.reduceVisualEffects === 'boolean') {
        const changed = reduceVisualEffects !== s.reduceVisualEffects;
        reduceVisualEffects = s.reduceVisualEffects;
        if (changed) {
          if (reduceVisualEffects) {
            renderStaticSnapshotIfNeeded(false);
            enterSleep('reduce-visual-effects');
          } else {
            wake(true);
          }
        }
      }
      const nextThemeSig = `${orcaSettingsCache.theme || ''}|${orcaSettingsCache.pluginAppTheme || ''}|${orcaSettingsCache.pluginAppThemeDark || ''}|${orcaSettingsCache.pluginAppThemeLight || ''}`;
      const hasThemeField =
        'theme' in s || 'pluginAppTheme' in s || 'pluginAppThemeDark' in s || 'pluginAppThemeLight' in s;
      if (hasThemeField && (requestedTheme === 'auto' || (isLiveChange && nextThemeSig !== prevThemeSig))) {
        const synced = resolveAutoOrcaTheme(orcaSettingsCache, html, win, resolvedTheme);
        applyResolvedTheme(synced, true);
      }
    };

    if (api?.settings) {
      safeTry(() => {
        if (isFn(api.settings.get)) {
          Promise.resolve(api.settings.get()).then((s) => applyOrcaSettingsObj(s, false)).catch(() => {});
        }
      });
      safeTry(() => {
        if (isFn(api.settings.onChanged)) {
          const unsub = api.settings.onChanged((s) => applyOrcaSettingsObj(s, true));
          if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
        }
      });
    }

    // Initial layout & warm render (static 1-frame snapshot before hard sleep so opaque lotus canvas never stays #000000)
    layout(true);
    if (!isWindowHidden() && !isHardSleeping()) {
      wake(true);
    } else if (isWindowHidden()) {
      reclaimVram();
    } else {
      renderStaticSnapshotIfNeeded(true);
      enterSleep('init');
    }

    function updateConfig(patch = {}) {
      if (disposed || !patch || typeof patch !== 'object') return;
      let needLayout = false;
      if (typeof patch.theme === 'string') {
        lastHtmlDark = hasHtmlDarkClass(html);
        if (patch.theme === 'auto') {
          requestedTheme = 'auto';
          resolvedTheme = resolveAutoOrcaTheme(orcaSettingsCache, html, win, resolvedTheme);
          opts.theme = 'auto';
          setHtmlAttr('data-orca-prism-theme', resolvedTheme);
          if (isFn(opts.onThemeChange)) safeTry(() => opts.onThemeChange(resolvedTheme));
        } else if (Object.prototype.hasOwnProperty.call(THEMES, patch.theme)) {
          requestedTheme = patch.theme;
          resolvedTheme = patch.theme;
          opts.theme = patch.theme;
          setHtmlAttr('data-orca-prism-theme', resolvedTheme);
          if (isFn(opts.onThemeChange)) safeTry(() => opts.onThemeChange(resolvedTheme));
        }
      }
      if (typeof patch.bgStyle === 'string' && (patch.bgStyle === 'code' || patch.bgStyle === 'lotus-pond')) {
        if (opts.bgStyle !== patch.bgStyle) {
          opts.bgStyle = patch.bgStyle;
          setHtmlAttr('data-orca-prism-bg', opts.bgStyle);
          cachedRect = null;
          needLayout = true;
        }
      }
      if (typeof patch.accentTone === 'string') opts.accentTone = patch.accentTone;
      if (typeof patch.perfMode === 'string' && ['balanced', 'eco', 'quality'].includes(patch.perfMode)) {
        if (opts.perfMode !== patch.perfMode) {
          opts.perfMode = patch.perfMode;
          needLayout = true;
        }
      }
      if (patch.ambientIntensity !== undefined) opts.ambientIntensity = Number(patch.ambientIntensity);
      if (patch.homeGlow !== undefined) {
        const nextGlow = Boolean(patch.homeGlow);
        if (opts.homeGlow !== nextGlow) {
          opts.homeGlow = nextGlow;
          if (isLotusMode()) needLayout = true;
        }
      }
      if (patch.homeRipple !== undefined) {
        const nextRipple = Boolean(patch.homeRipple);
        if (opts.homeRipple !== nextRipple) {
          opts.homeRipple = nextRipple;
          if (isLotusMode()) needLayout = true;
        }
      }
      if (typeof patch.semantic === 'string') opts.semantic = patch.semantic;
      if (typeof patch.reduceVisualEffects === 'boolean') reduceVisualEffects = patch.reduceVisualEffects;
      if (typeof patch.wheelFreezeEnabled === 'boolean') {
        opts.wheelFreezeEnabled = patch.wheelFreezeEnabled;
        if (!opts.wheelFreezeEnabled) {
          wheelTimerId = clrT(wheelTimerId);
          wheelFreezeUntil = 0;
          setHtmlAttr('data-orca-prism-wheel-freeze', null);
        }
      }

      themeSpec = resolveThemeSpec(resolvedTheme, opts.accentTone);
      lastVisKey = '';
      syncCanvasVisibility(parseAmb());
      if (needLayout) layout(true);
      syncLotusCanvasFallbackBg();
      safeTry(() => field?.invalidate?.());
      safeTry(() => glow?.invalidate?.());
      firstFramePending = true;
      lastGlowDrawClock = 0;
      if (isWindowHidden()) reclaimVram();
      else if (isHardSleeping()) {
        renderStaticSnapshotIfNeeded(true);
        enterSleep('config');
      } else wake(true);
    }

    function triggerTideSwell() {
      if (disposed || isWindowHidden() || isHardSleeping()) return;
      tideAt = nowOf();
      tideReach = 0.2;
      tideStrength = 0.32;
      if (isLotusMode() && opts.homeRipple) {
        safeTry(() => lotusPond?.triggerTideSwell?.(tideAt));
        wake(true);
        return;
      }
      safeTry(() => field?.triggerTideSwell?.());
      safeTry(() => field?.invalidate?.());
      wake(true);
    }

    function triggerLiftoffBurst(nx = 0.5, ny = 0.72) {
      if (disposed || isWindowHidden() || isHardSleeping()) return;
      if (isLotusMode() && opts.homeRipple) {
        safeTry(() => lotusPond?.triggerLiftoffBurst?.(clamp(nx, 0.05, 0.95), clamp(ny, 0.05, 0.95), nowOf()));
        wake(true);
        return;
      }
      safeTry(() => field?.triggerLiftoffBurst?.(clamp(nx, 0.05, 0.95), clamp(ny, 0.05, 0.95)));
      safeTry(() => field?.invalidate?.());
      wake(true);
    }

    function disturbPx(pxX, pxY, waveOpts) {
      if (disposed) return;
      if (isLotusMode() && opts.homeRipple) {
        const now = nowOf();
        if (sleeping) prevClock = now;
        const fired = lotusPond?.spawnRippleAtPx?.(pxX, pxY, {
          strength: Number(waveOpts?.strength) || 0.52,
          source: waveOpts?.source || 'mascot',
          nowMs: now,
        });
        if (fired) wake();
        return;
      }
      if (!waves || cols <= 0 || rows <= 0) return;
      if (sleeping) prevClock = nowOf();
      waves.disturb(floor(pxX / CW), floor(pxY / CH), waveOpts);
      safeTry(() => field?.invalidate?.());
      wake(true);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      stopTimers();
      wheelTimerId = clrT(wheelTimerId);
      resizeTimerId = clrT(resizeTimerId);
      bodyMoTimerId = clrT(bodyMoTimerId);
      scrollYieldUntil = 0;
      typingYieldUntil = 0;
      for (const fn of cleanupFns) safeTry(fn);
      cleanupFns.length = 0;

      disposeLotusPond();
      lotusForce2D = false;
      lotusCtxLossTimestamps = [];
      safeTry(() => field?.dispose?.());
      safeTry(() => glow?.dispose?.());
      field = null;
      glow = null;
      safeTry(() => host.remove());
      if (injectedStyleEl) {
        safeTry(() => injectedStyleEl.remove());
        injectedStyleEl = null;
      } else {
        safeTry(() => doc.getElementById(GLASS_STYLE_ID)?.remove());
      }

      // Restore any official background videos we paused
      for (const v of pausedVideos) {
        safeTry(() => {
          v.removeAttribute('data-orca-prism-paused-video');
          if (isFn(v.play)) v.play()?.catch?.(() => {});
        });
      }
      pausedVideos.clear();

      setHtmlAttr('data-orca-prism', null);
      setHtmlAttr('data-orca-prism-theme', null);
      setHtmlAttr('data-orca-prism-bg', null);
      setHtmlAttr('data-orca-prism-sleep', null);
      setHtmlAttr('data-orca-prism-wheel-freeze', null);
      setHtmlAttr('data-orca-prism-vram-released', null);
      setHtmlAttr('data-ag-cs-win-blur', null);
    }

    return {
      host,
      getGlowCanvas: () => glowCanvas,
      getFieldCanvas: () => fieldCanvas,
      getLotusCanvas: () => lotusCanvas,
      updateConfig,
      setTheme: (t) => updateConfig({ theme: t }),
      setBgStyle: (s) => updateConfig({ bgStyle: s }),
      setPerfMode: (m) => updateConfig({ perfMode: m }),
      setSemantic: (s) => updateConfig({ semantic: s }),
      setAmbientIntensity: (v) => updateConfig({ ambientIntensity: v }),
      setWindowActive: setWindowActiveState,
      triggerTideSwell,
      triggerLiftoffBurst,
      disturbPx,
      layout,
      wake,
      reclaimVram,
      getStats: () => ({
        ...stats,
        disposed,
        sleeping,
        windowActive,
        modalOpen,
        reduceVisualEffects,
        reducedMotion,
        wheelFreezeEnabled: Boolean(opts.wheelFreezeEnabled),
        wheelFrozen: isWheelFrozenAt(nowOf()),
        typingYieldActive: isTypingYieldActiveAt(nowOf()),
        typingYieldCount: stats.typingYieldCount,
        vramReleased,
        width: cssW,
        height: cssH,
        cols,
        rows,
        dpr,
        glowDpr,
        lotusDpr,
        bgStyle: opts.bgStyle,
        fieldMode: field ? field.mode : 'none',
        glowMode: glow ? glow.mode : 'none',
        lotusMode: lotusPond ? lotusPond.mode : 'none',
        lotusWorkerMode: Boolean(lotusPond?.isWorker),
        lotusFallback2D: lotusForce2D,
        lotusStats: lotusPond ? lotusPond.getStats() : null,
        lotusCanvasWidth: lotusPond?.isWorker ? (lotusPond.getStats()?.backingWidth || 0) : (lotusCanvas ? lotusCanvas.width : 0),
        lotusCanvasHeight: lotusPond?.isWorker ? (lotusPond.getStats()?.backingHeight || 0) : (lotusCanvas ? lotusCanvas.height : 0),
        fieldBusy: Boolean(field && isFn(field.busy) && field.busy()),
        fieldCanvasWidth: isWorkerInst(field) && isFn(field.getBufferSize)
          ? field.getBufferSize().width
          : (fieldCanvas ? fieldCanvas.width : 0),
        fieldCanvasHeight: isWorkerInst(field) && isFn(field.getBufferSize)
          ? field.getBufferSize().height
          : (fieldCanvas ? fieldCanvas.height : 0),
        glowCanvasWidth: isWorkerInst(glow) && isFn(glow.getBufferSize)
          ? glow.getBufferSize().width
          : (glowCanvas ? glowCanvas.width : 0),
        glowCanvasHeight: isWorkerInst(glow) && isFn(glow.getBufferSize)
          ? glow.getBufferSize().height
          : (glowCanvas ? glowCanvas.height : 0),
        theme: resolvedTheme,
        requestedTheme,
        perfMode: opts.perfMode,
        semantic: opts.semantic,
        ambientIntensity: opts.ambientIntensity,
        workerPostMessages:
          (isFn(glow?.getStats) ? glow.getStats().postMessageCount || 0 : 0),
      }),
      dispose,
    };
  }

  const api = {
    BG_ROOT_ID,
    GLASS_STYLE_ID,
    THEMES,
    WHEEL_FREEZE_MS,
    ACTIVE_MIN_GAP_MS,
    CALM_IDLE_GAP_MS,
    ECO_CALM_GAP_MS,
    TYPING_YIELD_MS,
    TYPING_YIELD_GAP_MS,
    LOTUS_TYPING_GAP_MS,
    LOTUS_BALANCED_DPR_CAP,
    RESIZE_DEBOUNCE_MS,
    FIELD_DPR_CAP,
    GLOW_DPR_CAP,
    CLICK_EXCLUDE_SELECTOR,
    resolveThemeSpec,
    resolveAutoOrcaTheme,
    mountOrcaBgHost,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  G.__orcaPrismBgHost = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
