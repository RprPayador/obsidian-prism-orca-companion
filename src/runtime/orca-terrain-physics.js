// Obsidian Prism Orca Companion — Full-Window UI Terrain Scanner, Species Physics & Connected Graph Pathfinder
// Zero external dependencies. Dual-target: Node (CommonJS module.exports) & Browser/Electron (window.__ORCA_PRISM_TERRAIN__).
(function (root) {
  'use strict';

  const G = root || (typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
  const M = Math;
  const clamp = (v, lo, hi) => M.max(lo, M.min(hi, v));
  const isFn = (v) => typeof v === 'function';
  const isFin = (v) => typeof v === 'number' && Number.isFinite(v);

  // ============================================================================
  // 1. Canonical Agent <-> Species Mapping & Species Physics Profiles
  // ============================================================================

  const AGENT_TO_SPECIES = Object.freeze({
    codex: 'dragon',
    antigravity: 'cat',
    agy: 'cat',
    gemini: 'cat',
    'gemini-cli': 'cat',
    pi: 'pi',
    omp: 'pi',
    claude: 'clawd',
    'claude-agent-teams': 'clawd',
    openclaude: 'clawd',
    dsh: 'whale',
    dsb: 'whale',
    deepseek: 'whale',
    reasonix: 'whale',
  });

  const SPECIES_LIST = Object.freeze(['dragon', 'cat', 'pi', 'clawd', 'whale']);

  const SPECIES_META = Object.freeze({
    dragon: Object.freeze({ id: 'dragon', agent: 'codex', en: 'White Dragon', cn: '小白龙', color: '#D7DFEF' }),
    cat: Object.freeze({ id: 'cat', agent: 'antigravity', en: 'Violet Cat', cn: '小紫猫', color: '#947FD6' }),
    pi: Object.freeze({ id: 'pi', agent: 'pi', en: 'Hummingbird', cn: '蜂鸟', color: '#5BA4CF' }),
    clawd: Object.freeze({ id: 'clawd', agent: 'claude', en: 'Crab Clawd', cn: '小螃蟹', color: '#D97757' }),
    whale: Object.freeze({ id: 'whale', agent: 'dsh', en: 'Blue Whale', cn: '蓝鲸', color: '#4E6FFF' }),
  });

  const SPECIES_PHYSICS = Object.freeze({
    dragon: Object.freeze({
      species: 'dragon',
      agent: 'codex',
      speed: 22,
      speedRange: Object.freeze([18, 26]),
      floorWeight: 0.92,
      wallClimbWeight: 0.08,
      climbSpeed: 12,
      climbOnlyWhenRequired: true,
      canJump: false,
      jumpMaxSpan: 0,
      jumpVelocity: 0,
      gravity: 560,
      maxJumpRise: 0,
      canFly: false,
      alwaysFaceViewer: false,
      sidewaysWalk: false,
      hoverAmplitudeY: 0,
      hoverFrequencyHz: 0,
      swimAmplitudeY: 0,
      swimFrequencyHz: 0,
      restRatio: 0.48,
      restDurationRange: Object.freeze([9, 18]),
      roamDurationRange: Object.freeze([7, 14]),
      bodyWidth: 48,
      bodyHeight: 44,
    }),
    cat: Object.freeze({
      species: 'cat',
      agent: 'antigravity',
      speed: 54,
      speedRange: Object.freeze([44, 64]),
      floorWeight: 0.45,
      wallClimbWeight: 0.55,
      climbSpeed: 42,
      climbOnlyWhenRequired: false,
      canJump: true,
      jumpMaxSpan: 240,
      jumpVelocity: -240,
      gravity: 520,
      maxJumpRise: 145,
      canFly: false,
      alwaysFaceViewer: false,
      sidewaysWalk: false,
      hoverAmplitudeY: 0,
      hoverFrequencyHz: 0,
      swimAmplitudeY: 0,
      swimFrequencyHz: 0,
      restRatio: 0.36,
      restDurationRange: Object.freeze([4, 10]),
      roamDurationRange: Object.freeze([6, 13]),
      bodyWidth: 46,
      bodyHeight: 44,
    }),
    pi: Object.freeze({
      species: 'pi',
      agent: 'pi',
      speed: 92,
      speedRange: Object.freeze([75, 115]),
      floorWeight: 0.15,
      wallClimbWeight: 0,
      climbSpeed: 0,
      climbOnlyWhenRequired: false,
      canJump: false,
      jumpMaxSpan: 0,
      jumpVelocity: 0,
      gravity: 0,
      maxJumpRise: 0,
      canFly: true,
      alwaysFaceViewer: false,
      sidewaysWalk: false,
      hoverAmplitudeY: 7,
      hoverFrequencyHz: 1.45,
      swimAmplitudeY: 0,
      swimFrequencyHz: 0,
      restRatio: 0.35,
      restDurationRange: Object.freeze([4, 9]),
      roamDurationRange: Object.freeze([8, 15]),
      bodyWidth: 44,
      bodyHeight: 42,
    }),
    clawd: Object.freeze({
      species: 'clawd',
      agent: 'claude',
      speed: 40,
      speedRange: Object.freeze([34, 48]),
      floorWeight: 0.20,
      wallClimbWeight: 0.80,
      climbSpeed: 38,
      climbOnlyWhenRequired: false,
      canJump: true,
      jumpMaxSpan: 75,
      jumpVelocity: -170,
      gravity: 560,
      maxJumpRise: 56,
      canFly: false,
      alwaysFaceViewer: true,
      sidewaysWalk: true,
      hoverAmplitudeY: 0,
      hoverFrequencyHz: 0,
      swimAmplitudeY: 0,
      swimFrequencyHz: 0,
      restRatio: 0.38,
      restDurationRange: Object.freeze([5, 11]),
      roamDurationRange: Object.freeze([7, 14]),
      bodyWidth: 46,
      bodyHeight: 42,
    }),
    whale: Object.freeze({
      species: 'whale',
      agent: 'dsh',
      speed: 27,
      speedRange: Object.freeze([22, 32]),
      floorWeight: 1.0,
      wallClimbWeight: 0,
      climbSpeed: 0,
      climbOnlyWhenRequired: false,
      canJump: true,
      jumpMaxSpan: 90,
      jumpVelocity: -135,
      gravity: 480,
      maxJumpRise: 44,
      canFly: false,
      alwaysFaceViewer: false,
      sidewaysWalk: false,
      hoverAmplitudeY: 0,
      hoverFrequencyHz: 0,
      swimAmplitudeY: 3,
      swimFrequencyHz: 0.85,
      restRatio: 0.40,
      restDurationRange: Object.freeze([6, 13]),
      roamDurationRange: Object.freeze([8, 16]),
      bodyWidth: 50,
      bodyHeight: 42,
    }),
  });

  function resolveAgentSpecies(agentOrKind, fallback = 'clawd') {
    const raw = String(agentOrKind || '').trim().toLowerCase();
    if (!raw) return SPECIES_PHYSICS[fallback] ? fallback : 'clawd';
    if (Object.prototype.hasOwnProperty.call(AGENT_TO_SPECIES, raw)) {
      return AGENT_TO_SPECIES[raw];
    }
    if (Object.prototype.hasOwnProperty.call(SPECIES_PHYSICS, raw)) {
      return raw;
    }
    if (raw.startsWith('codex') || raw.includes('codex')) return 'dragon';
    if (raw.startsWith('antigravity') || raw === 'agy' || raw.startsWith('agy-') || raw.startsWith('agy_') || raw.startsWith('gemini')) return 'cat';
    if (raw.startsWith('claude') || raw.includes('clawd')) return 'clawd';
    if (raw === 'pi' || raw === 'omp' || raw.startsWith('pi-') || raw.startsWith('pi_') || raw.startsWith('omp-')) return 'pi';
    if (raw.startsWith('dsh') || raw.startsWith('dsb') || raw.includes('deepseek') || raw.includes('reasonix') || raw.includes('whale')) return 'whale';
    return SPECIES_PHYSICS[fallback] ? fallback : 'clawd';
  }

  function getSpeciesPhysics(speciesOrAgent) {
    const sp = resolveAgentSpecies(speciesOrAgent);
    return SPECIES_PHYSICS[sp] || SPECIES_PHYSICS.clawd;
  }

  // Calibrated Species Volume & Stacking Metadata (Stage 8 AABB + Stacking)
  const SPECIES_VOLUME = Object.freeze({
    dragon: Object.freeze({ w: 46, h: 42, headHeight: 34, stackWeight: 3 }),
    cat: Object.freeze({ w: 40, h: 40, headHeight: 32, stackWeight: 2 }),
    clawd: Object.freeze({ w: 44, h: 36, headHeight: 28, stackWeight: 2 }),
    whale: Object.freeze({ w: 50, h: 36, headHeight: 28, stackWeight: 4 }),
    pi: Object.freeze({ w: 38, h: 34, headHeight: 26, stackWeight: 1 }),
  });

  function getSpeciesVolume(speciesOrAgent) {
    const sp = resolveAgentSpecies(speciesOrAgent);
    return SPECIES_VOLUME[sp] || SPECIES_VOLUME.clawd;
  }

  function getStackHeadHeight(speciesOrAgent) {
    return getSpeciesVolume(speciesOrAgent).headHeight;
  }

  // Orientation-Aware AABB Bounding Box & Overlap Detection
  function getPetBoundingBox(pet) {
    const vol = getSpeciesVolume(pet?.species || pet?.agent);
    const x = Number(pet?.x) || 0;
    const y = Number(pet?.y) || 0;
    const rawOrient = String(
      pet?.surfaceOrientation ||
      (pet?.surfaceKind === 'wall' ? 'wall-left' : 'floor')
    ).toLowerCase();

    if (rawOrient === 'wall-left') {
      // Rotated +90deg: feet at wall x, body extends +X into workspace
      return {
        left: x,
        right: x + vol.h,
        top: y - vol.w * 0.5,
        bottom: y + vol.w * 0.5,
        cx: x + vol.h * 0.5,
        cy: y,
        w: vol.h,
        h: vol.w,
      };
    }
    if (rawOrient === 'wall-right') {
      // Rotated -90deg: feet at wall x, body extends -X into workspace
      return {
        left: x - vol.h,
        right: x,
        top: y - vol.w * 0.5,
        bottom: y + vol.w * 0.5,
        cx: x - vol.h * 0.5,
        cy: y,
        w: vol.h,
        h: vol.w,
      };
    }
    // Upright: floor, air, stack
    return {
      left: x - vol.w * 0.5,
      right: x + vol.w * 0.5,
      top: y - vol.h,
      bottom: y,
      cx: x,
      cy: y - vol.h * 0.5,
      w: vol.w,
      h: vol.h,
    };
  }

  function boxesOverlap(a, b, pad = 2) {
    if (!a || !b) {
      return { overlaps: false, overlapX: 0, overlapY: 0, dx: 0, dy: 0 };
    }
    const p = isFin(Number(pad)) ? Number(pad) : 2;
    const dx = b.cx - a.cx;
    const dy = b.cy - a.cy;
    const rawX = M.min(a.right, b.right) - M.max(a.left, b.left) + p;
    const rawY = M.min(a.bottom, b.bottom) - M.max(a.top, b.top) + p;
    const overlaps = rawX > 0 && rawY > 0;
    return {
      overlaps,
      overlapX: rawX > 0 ? rawX : 0,
      overlapY: rawY > 0 ? rawY : 0,
      dx,
      dy,
    };
  }

  // ============================================================================
  // 2. Safe Geometry & DOM Helpers
  // ============================================================================

  function safeQsa(rootEl, selector) {
    if (!rootEl || !isFn(rootEl.querySelectorAll) || !selector) return [];
    try {
      const list = rootEl.querySelectorAll(selector);
      return list ? Array.from(list) : [];
    } catch {
      return [];
    }
  }

  function safeQs(rootEl, selector) {
    if (!rootEl || !isFn(rootEl.querySelector) || !selector) return null;
    try {
      return rootEl.querySelector(selector);
    } catch {
      return null;
    }
  }

  function hasAncestorAttr(el, attrName, expectedValue) {
    let cur = el;
    while (cur) {
      if (isFn(cur.hasAttribute) && cur.hasAttribute(attrName)) {
        if (expectedValue === undefined) return true;
        if (cur.getAttribute(attrName) === expectedValue) return true;
      }
      cur = cur.parentNode || cur.parentElement || null;
    }
    return false;
  }

  function isInertOrHiddenFloating(el) {
    if (!el) return false;
    if (hasAncestorAttr(el, 'inert')) return true;
    let cur = el;
    while (cur) {
      if (
        isFn(cur.hasAttribute) &&
        cur.hasAttribute('data-floating-terminal-panel') &&
        cur.getAttribute('aria-hidden') === 'true'
      ) {
        return true;
      }
      cur = cur.parentNode || cur.parentElement || null;
    }
    return false;
  }

  function isInsideFloatingPanel(el) {
    return hasAncestorAttr(el, 'data-floating-terminal-panel');
  }

  function readRect(el, vw, vh) {
    if (!el || !isFn(el.getBoundingClientRect)) return null;
    try {
      const r = el.getBoundingClientRect();
      if (!r || !isFin(r.width) || !isFin(r.height)) return null;
      if (r.width <= 0 || r.height <= 0) return null;
      const left = isFin(r.left) ? r.left : (isFin(r.x) ? r.x : 0);
      const top = isFin(r.top) ? r.top : (isFin(r.y) ? r.y : 0);
      const right = isFin(r.right) ? r.right : left + r.width;
      const bottom = isFin(r.bottom) ? r.bottom : top + r.height;
      // Ignore elements completely outside viewport
      if (right <= 0 || bottom <= 0 || left >= vw || top >= vh) return null;
      const cl = clamp(left, 0, vw);
      const ct = clamp(top, 0, vh);
      const cr = clamp(right, 0, vw);
      const cb = clamp(bottom, 0, vh);
      if (cr - cl <= 0 || cb - ct <= 0) return null;
      return {
        x: cl,
        y: ct,
        left: cl,
        top: ct,
        right: cr,
        bottom: cb,
        width: cr - cl,
        height: cb - ct,
      };
    } catch {
      return null;
    }
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = M.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function rectContainsPoint(rect, x, y, pad = 0) {
    if (!rect) return false;
    return (
      x >= rect.x - pad &&
      x <= rect.x + rect.width + pad &&
      y >= rect.y - pad &&
      y <= rect.y + rect.height + pad
    );
  }

  function segmentIntersectsRect(x1, y1, x2, y2, rect, pad = 0) {
    if (!rect) return false;
    const rx1 = rect.x - pad;
    const ry1 = rect.y - pad;
    const rx2 = rect.x + rect.width + pad;
    const ry2 = rect.y + rect.height + pad;
    // Liang-Barsky clipping test
    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;
    const p = [-dx, dx, -dy, dy];
    const q = [x1 - rx1, rx2 - x1, y1 - ry1, ry2 - y1];
    for (let i = 0; i < 4; i += 1) {
      if (M.abs(p[i]) < 1e-9) {
        if (q[i] < 0) return false;
      } else {
        const t = q[i] / p[i];
        if (p[i] < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return t0 <= t1;
  }

  function distPt(a, b) {
    return M.hypot(b.x - a.x, b.y - a.y);
  }

  function projectPointToSurface(pt, surface) {
    if (surface.kind === 'floor') {
      const x = clamp(pt.x, surface.x1, surface.x2);
      const y = surface.y1;
      return { x, y, dist: M.hypot(pt.x - x, pt.y - y) };
    }
    const x = surface.x1;
    const y = clamp(pt.y, surface.y1, surface.y2);
    return { x, y, dist: M.hypot(pt.x - x, pt.y - y) };
  }

  const SHALLOW_TOP_FLOOR_Y = 64;
  const MIN_DIVIDER_LEDGE_WIDTH = 60;
  const MIN_DIVIDER_LEDGE_TOP_Y = 64;
  const MAX_TOTAL_FLOOR_LEDGES = 48;
  const DIVIDER_SCAN_BUDGET_MS = 6.0;
  const DIVIDER_SCROLL_SYNC_BUDGET_MS = 4.0;
  const DIVIDER_SCAN_MIN_NODES = 48;
  const DIVIDER_VERTICAL_MERGE_TOL = 6;
  const DIVIDER_HORIZONTAL_GAP_TOL = 12;
  const DIVIDER_MIN_VERTICAL_SPACING = 24;

  function isShallowTopFloor(floor) {
    return Boolean(floor && floor.kind === 'floor' && floor.y1 < SHALLOW_TOP_FLOOR_Y);
  }

  function getRoamableFloors(terrain) {
    const floors = Array.isArray(terrain?.floors) ? terrain.floors : [];
    const safe = floors.filter((f) => f && f.kind === 'floor' && !isShallowTopFloor(f) && f.roamable !== false);
    return safe.length > 0 ? safe : floors;
  }

  function defaultLedgeTagForRole(role) {
    if (role === 'statusBar') return 'floor';
    if (role === 'tabBar') return 'tab-bar';
    if (role === 'composer') return 'composer';
    if (role === 'splitDivider') return 'split-divider';
    return 'separator';
  }

  function makeFloor(id, role, x1, x2, y, opts = {}) {
    const a = M.min(x1, x2);
    const b = M.max(x1, x2);
    const ry = M.round(y);
    const shallowTop = ry < SHALLOW_TOP_FLOOR_Y;
    const roamable = opts.roamable !== undefined ? Boolean(opts.roamable) : !shallowTop;
    const defaultRoamWeight =
      role === 'composer'
        ? 1.35
        : role === 'statusBar'
        ? 1.0
        : role === 'splitDivider'
        ? 0.78
        : role === 'uiDivider'
        ? shallowTop
          ? 0
          : 0.72
        : shallowTop
        ? 0
        : 0.4;
    return {
      id,
      kind: 'floor',
      role,
      ledgeTag: opts.ledgeTag || defaultLedgeTagForRole(role),
      zone: opts.zone || 'center',
      x1: M.round(a),
      y1: ry,
      x2: M.round(b),
      y2: ry,
      length: M.max(0, M.round(b - a)),
      normalX: 0,
      normalY: -1,
      priority: opts.priority ?? 0.5,
      roamWeight: opts.roamWeight ?? defaultRoamWeight,
      shallowTop,
      roamable,
      fallback: Boolean(opts.fallback),
      scrollKey: opts.scrollKey || null,
      rect: opts.rect || { x: M.round(a), y: ry, width: M.max(1, M.round(b - a)), height: 2 },
    };
  }

  function makeWall(id, role, side, x, y1, y2, opts = {}) {
    const a = M.min(y1, y2);
    const b = M.max(y1, y2);
    const s = side === 'right' ? 'right' : 'left';
    return {
      id,
      kind: 'wall',
      side: s,
      role,
      x1: M.round(x),
      y1: M.round(a),
      x2: M.round(x),
      y2: M.round(b),
      length: M.max(0, M.round(b - a)),
      normalX: s === 'left' ? 1 : -1,
      normalY: 0,
      priority: opts.priority ?? 0.5,
      fallback: Boolean(opts.fallback),
      rect: opts.rect || { x: M.round(x), y: M.round(a), width: 2, height: M.max(1, M.round(b - a)) },
    };
  }

  // ============================================================================
  // 3. UI Terrain Mesh Scanner (Orca v1.4.287 Landmarks + Clean Fallbacks)
  // ============================================================================

  const STATUS_BAR_SEL = '[data-orca-status-bar], footer[data-status-bar], [data-status-bar], .orca-status-bar';
  const COMPOSER_SEL = '[data-native-chat-root="true"] [data-native-chat-dock], .bg-chat-composer-surface, [data-native-chat-dock], [data-native-chat-composer-scope], [data-native-chat-prompt-editor], [data-composer-textarea]';
  const PROMPT_EDITOR_SEL = '[data-native-chat-prompt-editor], [data-composer-textarea]';
  const COMPOSER_CONTAINER_CLOSEST_SEL = '[data-native-chat-dock], .bg-chat-composer-surface, [data-native-chat-composer-scope], form, [class*="rounded"]';
  const TAB_BAR_SEL = '[data-tab-group-strip-id], [data-tab-strip-scroller], .bg-tab-bar, .titlebar, [role="tablist"]';
  const LEFT_SIDEBAR_SEL = '[data-app-left-column], [data-worktree-sidebar-container], .bg-worktree-sidebar';
  const RIGHT_SIDEBAR_SEL = '[data-right-sidebar-panel], [data-right-sidebar-panel-column], [data-right-sidebar-panel-card], [data-right-sidebar-open], [data-plugin-panel-surface], [data-testid="right-sidebar"], .bg-sidebar[data-side="right"], .side-activity-bar-windows-inset';
  const SPLIT_DIVIDER_SEL = '[data-panel-resize-handle-id], [data-sidebar-bots-resize-handle], [role="separator"], [data-split-divider], .orca-split-divider-horizontal, .orca-split-divider-vertical';
  const MODAL_EXCLUSION_SEL = '[role="dialog"], [role="alertdialog"], [role="menu"], [data-radix-popper-content-wrapper], [data-sonner-toaster], [data-floating-terminal-panel], [data-client-hosted-browser-overlays], [data-workspace-board-sheet], [data-contextual-tour-panel], [data-app-rail-auto-hide="peeking"] > nav';
  const SECURITY_CHROME_SEL = '.plugin-security-chrome';
  const COMPANION_OWNED_IDS = new Set([
    'orca-prism-bg-root',
    'orca-prism-mascot-host',
    'orca-prism-ecosystem-canvas',
    'orca-prism-appearance-card',
    'orca-prism-statusbar-trigger',
    'orca-prism-quick-popover',
    'orca-prism-ecosystem-hitlayer',
    'orca-prism-ecosystem-tooltip',
  ]);
  const DIVIDER_SKIP_TAGS = new Set([
    'SCRIPT',
    'STYLE',
    'LINK',
    'META',
    'NOSCRIPT',
    'TEMPLATE',
    'SVG',
    'PATH',
    'CIRCLE',
    'RECT',
    'LINE',
    'POLYLINE',
    'POLYGON',
    'G',
    'DEFS',
    'CLIPPATH',
    'CANVAS',
    'IMG',
    'VIDEO',
    'AUDIO',
    'SOURCE',
    'BR',
    'WBR',
    'SPAN',
    'STRONG',
    'EM',
    'B',
    'I',
    'CODE',
    'SMALL',
    'LABEL',
    'ABBR',
    'A',
    'BUTTON',
    'OPTION',
    'OPTGROUP',
  ]);
  const DIVIDER_SEMANTIC_SEL =
    'hr, [role="separator"], [data-sidebar-bots-split], [data-sidebar-bots-resize-handle], [data-panel-resize-handle-id], ' +
    '.border-b, .border-t, .border, .h-px, .divide-y, ' +
    '.bg-chat-user-surface, .native-chat-question-card-surface, .bots-onboarding-card, [data-native-chat-tool-run-state], ' +
    '[data-native-chat-code-block], .bg-chat-code-surface, [data-worker-dock-chip], ' +
    '[data-item-card], [data-bot-panel-sticky-header], [data-worktree-sticky-header], ' +
    '[data-testid="hidden-projects"], [data-window-controls], .after\\:h-px, .before\\:h-px, header, footer, pre';
  const DIVIDER_SEMANTIC_CLASSES = Object.freeze([
    'border-b',
    'border-t',
    'border',
    'h-px',
    'divide-y',
    'bg-chat-user-surface',
    'native-chat-question-card-surface',
    'bg-chat-code-surface',
    'bots-onboarding-card',
    'after:h-px',
    'before:h-px',
  ]);
  const DIVIDER_SEMANTIC_TAGS = Object.freeze(['hr', 'header', 'footer', 'pre']);
  const DIVIDER_DATA_ATTR_SEL =
    '[data-sidebar-bots-split], [data-native-chat-tool-run-state], [data-native-chat-code-block], ' +
    '[data-worker-dock-chip], [data-item-card], [data-bot-panel-sticky-header], [data-worktree-sticky-header], ' +
    '[data-testid="hidden-projects"], [data-window-controls]';
  const WINDOW_CONTROLS_SEL = '.window-controls, [data-window-controls]';
  const COLOR_ALPHA_CACHE = new Map();
  const COLOR_RGBA_CACHE = new Map();
  const LAYOUT_WRAPPER_CLS_CACHE = new Map();
  // Strict whitelist of pure non-visual, non-clipping, non-border Tailwind layout/spacing/flex tokens.
  // Explicitly EXCLUDES h-px, hidden, invisible, opacity-*, overflow-*, sticky, border*, ring*, shadow*, bg-*, divide*, after:*, before:*, rounded*.
  const PURE_LAYOUT_TOKEN_RE =
    /^(?:flex|flex-1|flex-auto|flex-initial|flex-none|flex-col|flex-row|flex-wrap|flex-nowrap|shrink|shrink-0|grow|grow-0|grid|grid-cols-\d+|block|inline-flex|inline-block|relative|absolute|static|inset-0|w-(?:full|screen|auto|min|max|fit|\d+(?:\.\d+)?)|h-(?:full|screen|auto|min|max|fit|\d+(?:\.\d+)?)|min-w-(?:0|full|min|max|fit)|min-h-(?:0|full|screen|min|max|fit)|max-w-[a-z0-9.-]+|max-h-[a-z0-9.-]+|p[xytrbl]?-\d+(?:\.\d+)?|m[xytrbl]?-(?:auto|\d+(?:\.\d+)?)|gap-(?:[xy]-)?\d+(?:\.\d+)?|space-[xy]-\d+(?:\.\d+)?|items-(?:start|end|center|baseline|stretch)|justify-(?:start|end|center|between|around|evenly)|self-(?:auto|start|end|center|stretch)|content-(?:start|end|center|between|around|evenly)|text-(?:xs|sm|base|lg|xl|left|center|right)|font-(?:normal|medium|semibold|bold)|leading-[a-z0-9.-]+|tracking-[a-z-]+|whitespace-[a-z-]+|select-[a-z-]+|pointer-events-[a-z-]+|cursor-[a-z-]+|z-\d+|group|peer|size-\d+(?:\.\d+)?)$/;

  function isPureTailwindLayoutWrapper(el) {
    if (!el || el.tagName !== 'DIV') return false;
    // Guaranteed zero id, zero inline style, zero role, zero inert, zero aria-*, zero data-*!
    if (!el.attributes || el.attributes.length !== 1) return false;
    const cls = typeof el.className === 'string' ? el.className : '';
    if (!cls) return false;
    const cached = LAYOUT_WRAPPER_CLS_CACHE.get(cls);
    if (cached !== undefined) return cached;
    const parts = cls.trim().split(/\s+/);
    let ok = parts.length > 0;
    for (let i = 0; i < parts.length; i += 1) {
      if (!PURE_LAYOUT_TOKEN_RE.test(parts[i])) {
        ok = false;
        break;
      }
    }
    if (LAYOUT_WRAPPER_CLS_CACHE.size >= 256) LAYOUT_WRAPPER_CLS_CACHE.clear();
    LAYOUT_WRAPPER_CLS_CACHE.set(cls, ok);
    return ok;
  }

  function clearTerrainCaches() {
    COLOR_ALPHA_CACHE.clear();
    COLOR_RGBA_CACHE.clear();
    LAYOUT_WRAPPER_CLS_CACHE.clear();
  }

  function hasDivideYClass(el) {
    if (!el) return false;
    const cls = typeof el.className === 'string' ? el.className : '';
    return cls.length > 0 && cls.includes('divide-y');
  }

  function isNodeVisiblyHidden(el, cs, hasPositiveRect = false) {
    if (!el) return true;
    const st = el.style;
    if (st) {
      if ((!hasPositiveRect && st.display === 'none') || st.visibility === 'hidden') return true;
      if (st.opacity !== undefined && st.opacity !== '' && st.opacity !== '1') {
        const op = parseFloat(st.opacity);
        if (isFin(op) && op <= 0.1) return true;
      }
    }
    if (cs) {
      if ((!hasPositiveRect && cs.display === 'none') || cs.visibility === 'hidden') return true;
      const copRaw = cs.opacity;
      if (copRaw !== '1' && copRaw !== undefined && copRaw !== '') {
        const op = parseFloat(copRaw);
        if (isFin(op) && op <= 0.1) return true;
      }
    }
    return false;
  }

  function parseCssColorAlpha(raw) {
    if (!raw) return 0;
    if (raw === 'transparent' || raw === 'none' || raw === 'rgba(0, 0, 0, 0)' || raw === 'rgb(0 0 0 / 0)') return 0;
    const cached = COLOR_ALPHA_CACHE.get(raw);
    if (cached !== undefined) return cached;
    const s = String(raw).trim().toLowerCase();
    let res = 1;
    if (!s || s === 'transparent' || s === 'none') {
      res = 0;
    } else {
      // CSS Color 4 slash-alpha syntax FIRST: handles rgb(0 0 0 / 0), hsl(... / 0.1), oklab(... / 60%), color(srgb ... / 1e-05)
      const slashM = /\/\s*([-+\d.eE]+%?)\s*\)$/.exec(s);
      if (slashM) {
        const a = slashM[1].endsWith('%') ? parseFloat(slashM[1]) / 100 : parseFloat(slashM[1]);
        res = isFin(a) ? clamp(a, 0, 1) : 1;
      } else {
        // Legacy comma-separated rgba(...) / hsla(...)
        const legacyAlphaM = /^(?:rgba|hsla)\([^,]+,[^,]+,[^,]+,\s*([-+\d.eE]+%?)\s*\)$/.exec(s);
        if (legacyAlphaM) {
          const a = legacyAlphaM[1].endsWith('%') ? parseFloat(legacyAlphaM[1]) / 100 : parseFloat(legacyAlphaM[1]);
          res = isFin(a) ? clamp(a, 0, 1) : 1;
        } else if (s.startsWith('#')) {
          if (s.length === 9) {
            const a = parseInt(s.slice(7, 9), 16) / 255;
            res = isFin(a) ? a : 1;
          } else if (s.length === 5) {
            const a = parseInt(s[4] + s[4], 16) / 255;
            res = isFin(a) ? a : 1;
          }
        }
      }
    }
    if (COLOR_ALPHA_CACHE.size >= 256) COLOR_ALPHA_CACHE.clear();
    COLOR_ALPHA_CACHE.set(raw, res);
    return res;
  }

  function relativeLuminance(rgb) {
    if (rgb && isFin(rgb.lum)) return rgb.lum;
    const lin = (c) => {
      const s = clamp(c, 0, 255) / 255;
      return s <= 0.03928 ? s / 12.92 : M.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
  }

  const ZERO_RGBA = Object.freeze({ r: 0, g: 0, b: 0, a: 0, lum: 0 });

  function parseCssColorRgba(raw) {
    if (!raw || raw === 'transparent' || raw === 'none' || raw === 'rgba(0, 0, 0, 0)' || raw === 'rgb(0 0 0 / 0)') {
      return ZERO_RGBA;
    }
    if (COLOR_RGBA_CACHE.has(raw)) return COLOR_RGBA_CACHE.get(raw);
    const s = String(raw).trim().toLowerCase();
    let parsed = null;
    if (!s || s === 'transparent' || s === 'none') {
      parsed = ZERO_RGBA;
    } else {
      const a = parseCssColorAlpha(s);
      const rgbM = /^rgba?\(\s*([-+\d.eE]+%?)\s*[,\s]\s*([-+\d.eE]+%?)\s*[,\s]\s*([-+\d.eE]+%?)(?:\s*[,/]\s*[-+\d.eE]+%?)?\s*\)$/.exec(s);
      if (rgbM) {
        const ch = (tok) => (tok.endsWith('%') ? clamp((parseFloat(tok) / 100) * 255, 0, 255) : clamp(parseFloat(tok), 0, 255));
        const r = ch(rgbM[1]);
        const g = ch(rgbM[2]);
        const b = ch(rgbM[3]);
        if (isFin(r) && isFin(g) && isFin(b)) parsed = { r, g, b, a, lum: relativeLuminance({ r, g, b }) };
      } else {
        const srgbM = /^color\(\s*srgb\s+([-+\d.eE]+%?)\s+([-+\d.eE]+%?)\s+([-+\d.eE]+%?)(?:\s*\/\s*[-+\d.eE]+%?)?\s*\)$/.exec(s);
        if (srgbM) {
          const ch = (tok) => (tok.endsWith('%') ? clamp((parseFloat(tok) / 100) * 255, 0, 255) : clamp(parseFloat(tok) * 255, 0, 255));
          const r = ch(srgbM[1]);
          const g = ch(srgbM[2]);
          const b = ch(srgbM[3]);
          if (isFin(r) && isFin(g) && isFin(b)) parsed = { r, g, b, a, lum: relativeLuminance({ r, g, b }) };
        } else if (s.startsWith('#')) {
          const hex = s.slice(1);
          if (hex.length === 3 || hex.length === 4) {
            const r = parseInt(hex[0] + hex[0], 16);
            const g = parseInt(hex[1] + hex[1], 16);
            const b = parseInt(hex[2] + hex[2], 16);
            if (isFin(r) && isFin(g) && isFin(b)) parsed = { r, g, b, a, lum: relativeLuminance({ r, g, b }) };
          } else if (hex.length === 6 || hex.length === 8) {
            const r = parseInt(hex.slice(0, 2), 16);
            const g = parseInt(hex.slice(2, 4), 16);
            const b = parseInt(hex.slice(4, 6), 16);
            if (isFin(r) && isFin(g) && isFin(b)) parsed = { r, g, b, a, lum: relativeLuminance({ r, g, b }) };
          }
        }
      }
    }
    if (COLOR_RGBA_CACHE.size >= 256) COLOR_RGBA_CACHE.clear();
    COLOR_RGBA_CACHE.set(raw, parsed);
    return parsed;
  }

  function colorContrastRatio(c1, c2) {
    const l1 = relativeLuminance(c1);
    const l2 = relativeLuminance(c2);
    const hi = M.max(l1, l2);
    const lo = M.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function hasVisibleShadowEdge(cs, rawShadow) {
    const shRaw = rawShadow !== undefined ? rawShadow : cs ? cs.boxShadow : '';
    if (!shRaw || shRaw === 'none') return false;
    const sh = String(shRaw).trim().toLowerCase();
    if (!sh || sh === 'none') return false;
    const colorMatches = sh.match(/(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^)]+\)|#[0-9a-f]{3,8}\b/gi);
    if (!colorMatches || colorMatches.length === 0) return false;
    for (let i = 0; i < colorMatches.length; i += 1) {
      if (parseCssColorAlpha(colorMatches[i]) > 0.04) return true;
    }
    return false;
  }

  function hasVisibleBoxShadowRing(cs, rawShadow) {
    const shRaw = rawShadow !== undefined ? rawShadow : cs ? cs.boxShadow : '';
    if (!shRaw || shRaw === 'none') return false;
    const sh = String(shRaw).trim().toLowerCase();
    if (!sh || sh === 'none') return false;
    // Detect real computed 1-2px ring layers (e.g. "rgba(...) 0px 0px 0px 1px" or "0px 0px 0px 1px rgba(...)")
    const hasRingSpread = /\b0(?:px)?\s+0(?:px)?\s+0(?:px)?\s+([0-9.]+)px\b/.exec(sh);
    if (!hasRingSpread) return false;
    const spread = parseFloat(hasRingSpread[1]);
    if (!isFin(spread) || spread < 0.45 || spread > 3) return false;
    return hasVisibleShadowEdge(cs, sh);
  }

  function hasVisibleInlineOrComputedBorder(side, cs, inlineStyle) {
    if (cs) {
      let st;
      let col;
      let wRaw;
      if (side === 'top') {
        st = cs.borderTopStyle;
        if (!st || st === 'none' || st === 'hidden') return false;
        col = cs.borderTopColor;
        if (!col || col === 'rgba(0, 0, 0, 0)' || col === 'transparent') return false;
        wRaw = cs.borderTopWidth;
      } else if (side === 'bottom') {
        st = cs.borderBottomStyle;
        if (!st || st === 'none' || st === 'hidden') return false;
        col = cs.borderBottomColor;
        if (!col || col === 'rgba(0, 0, 0, 0)' || col === 'transparent') return false;
        wRaw = cs.borderBottomWidth;
      } else if (side === 'left') {
        st = cs.borderLeftStyle;
        if (!st || st === 'none' || st === 'hidden') return false;
        col = cs.borderLeftColor;
        if (!col || col === 'rgba(0, 0, 0, 0)' || col === 'transparent') return false;
        wRaw = cs.borderLeftWidth;
      } else {
        st = cs.borderRightStyle;
        if (!st || st === 'none' || st === 'hidden') return false;
        col = cs.borderRightColor;
        if (!col || col === 'rgba(0, 0, 0, 0)' || col === 'transparent') return false;
        wRaw = cs.borderRightWidth;
      }
      const stLo = st.toLowerCase();
      if (stLo === 'none' || stLo === 'hidden') return false;
      const bw = parseFloat(wRaw);
      // Support 1-physical-px borders on HiDPI Windows/macOS (0.667px @ 1.5x, 0.5px @ 2.0x)
      if (!isFin(bw) || bw < 0.45) return false;
      return parseCssColorAlpha(col) > 0.04;
    }
    if (inlineStyle) {
      const cap = side === 'top' ? 'Top' : side === 'bottom' ? 'Bottom' : side === 'left' ? 'Left' : 'Right';
      const wKey = `border${cap}Width`;
      const sKey = `border${cap}Style`;
      const cKey = `border${cap}Color`;
      const shortKey = `border${cap}`;
      const rawShort = String(inlineStyle[shortKey] || inlineStyle.border || '').trim();
      const rawW = inlineStyle[wKey];
      const rawS = String(inlineStyle[sKey] || '').toLowerCase();
      const rawC = String(inlineStyle[cKey] || '');
      if (rawW !== undefined && rawW !== '') {
        const bw = parseFloat(rawW);
        if (!isFin(bw) || bw < 0.45) return false;
        if (rawS === 'none' || rawS === 'hidden') return false;
        return !rawC || parseCssColorAlpha(rawC) > 0.04;
      }
      if (rawShort && rawShort !== 'none' && rawShort !== '0' && rawShort !== '0px') {
        const wm = /(\d+(?:\.\d+)?)px/.exec(rawShort);
        if (!wm || parseFloat(wm[1]) < 0.45) return false;
        if (/\b(?:none|hidden|transparent)\b/i.test(rawShort)) return false;
        const rgbaM = /rgba?\([^)]+\)/i.exec(rawShort);
        if (rgbaM && parseCssColorAlpha(rgbaM[0]) <= 0.04) return false;
        return true;
      }
    }
    return false;
  }

  function isCompanionOwnedEl(el) {
    if (!el) return false;
    if (el.id && COMPANION_OWNED_IDS.has(el.id)) return true;
    if (isFn(el.hasAttribute) && (el.hasAttribute('data-orca-prism-managed') || el.hasAttribute('data-orca-prism-style'))) {
      return true;
    }
    return false;
  }

  function hasClassToken(el, token) {
    if (!el) return false;
    if (el.classList && isFn(el.classList.contains)) {
      return el.classList.contains(token);
    }
    const cls = typeof el.className === 'string' ? el.className : '';
    return cls ? cls.split(/\s+/).includes(token) : false;
  }

  function isExcludedDividerNode(el) {
    if (!el) return true;
    if (isCompanionOwnedEl(el)) return true;
    if (hasClassToken(el, 'plugin-security-chrome')) return true;
    if (hasClassToken(el, 'orca-contextual-tour-panel')) return true;
    const rawCls = typeof el.className === 'string' ? el.className : '';
    if (rawCls && rawCls.includes('notice-border')) return true;
    if (isFn(el.hasAttribute)) {
      if (el.hasAttribute('inert')) return true;
      if (el.getAttribute('aria-hidden') === 'true') return true;
      if (el.hasAttribute('data-floating-terminal-panel')) return true;
      if (el.hasAttribute('data-client-hosted-browser-overlays')) return true;
      if (el.hasAttribute('data-radix-popper-content-wrapper')) return true;
      if (el.hasAttribute('data-sonner-toaster') || el.hasAttribute('data-sonner-toast')) return true;
      if (el.hasAttribute('data-workspace-board-sheet')) return true;
      if (el.hasAttribute('data-contextual-tour-panel')) return true;
      if (el.getAttribute('data-app-rail-auto-hide') === 'peeking') return true;
      const role = el.getAttribute('role');
      if (role === 'dialog' || role === 'alertdialog' || role === 'menu' || role === 'status') return true;
    }
    return false;
  }

  function hasExcludedDividerAncestor(el) {
    let cur = el;
    while (cur) {
      if (isExcludedDividerNode(cur)) return true;
      cur = cur.parentElement || cur.parentNode || null;
    }
    return false;
  }
  const BUTTON_EXCLUSION_SEL = '[data-native-chat-dock] button, .bg-chat-composer-surface button, [data-native-chat-critical-action], [data-native-chat-jump-latest], [data-composer-control], [data-send-button], button[type="submit"]';
  const DIRECT_BUTTON_EXCLUSION_SEL = '[data-native-chat-critical-action], [data-native-chat-jump-latest], [data-composer-control], [data-send-button], button[type="submit"]';
  const SIDEBAR_PROJECT_ROW_SEL = '[data-bot-sidebar-chat], [data-bot-sidebar-line], [data-worktree-id], [data-repo-header-id], [data-project-group-header-id], [data-bot-sidebar-entry], [data-project-key], [data-project-id], [data-workspace-id], [data-repo-id], [data-sidebar-project-key], [data-worktree-path], [role="treeitem"], [role="option"]';
  const TAB_ITEM_SEL = '[data-testid="sortable-tab"][data-tab-id], [data-project-key], [data-worktree-id], [data-tab-id], [data-session-id], [role="tab"]';

  function extractAttr(el, names) {
    if (!el) return '';
    for (let i = 0; i < names.length; i += 1) {
      const k = names[i];
      try {
        const v = isFn(el.getAttribute) ? el.getAttribute(k) : null;
        if (v && String(v).trim()) return String(v).trim();
      } catch {}
    }
    return '';
  }

  function extractOrcaTerrain(doc, viewport = null) {
    const vw = M.max(
      320,
      M.round(
        Number(
          viewport?.width ??
          doc?.defaultView?.innerWidth ??
          doc?.documentElement?.clientWidth ??
          1600
        ) || 1600
      )
    );
    const vh = M.max(
      240,
      M.round(
        Number(
          viewport?.height ??
          doc?.defaultView?.innerHeight ??
          doc?.documentElement?.clientHeight ??
          1000
        ) || 1000
      )
    );
    const dpr = Number(viewport?.dpr ?? doc?.defaultView?.devicePixelRatio ?? 1) || 1;

    const floors = [];
    const walls = [];
    const exclusions = [];
    const portals = new Map();
    const tabPortals = [];
    const tabAnchors = new Map();

    // --- 3.1 Status Bar Measurement (carved & emitted after composer scan) ---
    let statusBarY = vh - 24;
    let statusBarFound = false;
    let statusBarRect = null;
    let statusLeftX = 0;
    let statusRightX = vw;
    for (const el of safeQsa(doc, STATUS_BAR_SEL)) {
      const r = readRect(el, vw, vh);
      if (r && r.width >= vw * 0.4 && r.top >= vh * 0.6) {
        statusBarY = clamp(M.round(r.top), 80, vh - 4);
        statusBarRect = r;
        statusLeftX = clamp(M.round(r.left), 0, vw);
        statusRightX = clamp(M.round(r.right), statusLeftX, vw);
        if (statusLeftX <= 4) statusLeftX = 0;
        if (vw - statusRightX <= 4) statusRightX = vw;
        statusBarFound = true;
        break;
      }
    }

    // --- 3.2 Left Sidebar / Docked App Rail Right Border ---
    // v1.4.294: [data-app-left-column] can be 40px when App Rail is docked & worktree sidebar is closed,
    // OR 0px when App Rail is auto-hidden (in which case the floating peeking <nav class="bg-worktree-sidebar">
    // inside [data-app-rail-auto-hide] MUST be ignored here so wall:left-sidebar never teleports!).
    let leftSidebarRect = null;
    let leftSidebarEl = null;
    for (const el of safeQsa(doc, LEFT_SIDEBAR_SEL)) {
      if (isFn(el.closest)) {
        try {
          if (el.closest('[data-app-rail-auto-hide]')) continue;
        } catch {}
      } else {
        let cur = el;
        let inAutoHide = false;
        while (cur) {
          if (isFn(cur.hasAttribute) && cur.hasAttribute('data-app-rail-auto-hide')) {
            inAutoHide = true;
            break;
          }
          cur = cur.parentNode || cur.parentElement || null;
        }
        if (inAutoHide) continue;
      }
      const r = readRect(el, vw, vh);
      const isLeftCol = Boolean(isFn(el.hasAttribute) && el.hasAttribute('data-app-left-column'));
      const minW = isLeftCol ? 32 : 44;
      if (r && r.width >= minW && r.height >= 100 && r.left <= vw * 0.35) {
        leftSidebarRect = r;
        leftSidebarEl = el;
        break;
      }
    }
    const leftSidebarCollapsed = !leftSidebarRect;
    const leftInnerX = leftSidebarRect ? M.round(leftSidebarRect.right) : 0;

    // --- 3.3 Right Sidebar Left Border ---
    let rightSidebarRect = null;
    let rightSidebarEl = null;
    for (const el of safeQsa(doc, RIGHT_SIDEBAR_SEL)) {
      const r = readRect(el, vw, vh);
      if (r && r.width > 16 && r.height >= 100 && r.left >= vw * 0.5) {
        if (!rightSidebarRect || r.left < rightSidebarRect.left) {
          rightSidebarRect = r;
          rightSidebarEl = el;
        }
      }
    }
    const rightInnerX = rightSidebarRect ? M.round(rightSidebarRect.left) : vw;

    // --- 3.4 Top Tab Bar Bottom Ledge ---
    let tabBarY = 38;
    let tabBarEl = null;
    let tabBarFound = false;
    for (const el of safeQsa(doc, TAB_BAR_SEL)) {
      if (isInsideFloatingPanel(el) || isInertOrHiddenFloating(el)) continue;
      const r = readRect(el, vw, vh);
      if (r && r.width >= 60 && r.bottom <= vh * 0.25 && r.height >= 16) {
        tabBarY = clamp(M.round(r.bottom), 20, statusBarY - 60);
        const tx1 = M.min(M.round(r.left), leftInnerX);
        const tx2 = M.max(M.round(r.right), rightInnerX);
        floors.push(makeFloor('floor:tab-bar', 'tabBar', tx1, tx2, tabBarY, { priority: 0.72, rect: r }));
        tabBarEl = el;
        tabBarFound = true;
        break;
      }
    }
    if (!tabBarFound) {
      floors.push(makeFloor('floor:tab-bar', 'tabBar', leftInnerX, vw, tabBarY, { priority: 0.65, fallback: true }));
    }

    // --- 3.5 Chat Composer Top Ledge(s) ---
    // Deduplicate nested composer elements ([data-native-chat-dock] wrapping banners + .bg-chat-composer-surface +
    // [data-native-chat-composer-scope] + prompt editor container fallback) into ONE clean ledge per chat pane!
    const hasLeftSidebar = Boolean(leftSidebarRect && leftInnerX > 0);
    const hasRightSidebar = Boolean(rightSidebarRect && rightInnerX < vw);
    // Keep grounded workspace status-bar floor out of the open left sidebar or 40px docked App Rail (wall:left-sidebar is the left boundary)
    if (leftInnerX >= 32) {
      statusLeftX = M.max(statusLeftX, leftInnerX + 2);
    }

    function isValidComposerContainerRect(r) {
      return Boolean(
        r &&
        r.width >= 240 &&
        r.height >= 40 &&
        r.height <= vh * 0.55 &&
        r.top > tabBarY + 24 &&
        r.top < statusBarY - 12
      );
    }

    function isComposerAncestorEl(el) {
      if (!el) return false;
      const cls = String(el.className || '');
      const tag = String(el.tagName || '').toUpperCase();
      return (
        (isFn(el.hasAttribute)
          ? el.hasAttribute('data-native-chat-dock') || el.hasAttribute('data-native-chat-composer-scope')
          : Boolean(extractAttr(el, ['data-native-chat-dock', 'data-native-chat-composer-scope']))) ||
        cls.includes('bg-chat-composer-surface') ||
        tag === 'FORM' ||
        cls.includes('rounded')
      );
    }

    function findPromptEditorComposerBox(editorEl) {
      if (!editorEl) return null;
      if (isFn(editorEl.closest)) {
        try {
          const hit = editorEl.closest(COMPOSER_CONTAINER_CLOSEST_SEL);
          if (hit) {
            const hr = readRect(hit, vw, vh);
            if (isValidComposerContainerRect(hr)) return hr;
          }
        } catch {}
      }
      let cur = editorEl.parentElement || editorEl.parentNode;
      let directParentRect = null;
      let depth = 0;
      while (cur && depth < 6) {
        const cr = readRect(cur, vw, vh);
        if (isValidComposerContainerRect(cr)) {
          if (isComposerAncestorEl(cur)) return cr;
          if (!directParentRect && depth === 0) directParentRect = cr;
        }
        cur = cur.parentElement || cur.parentNode;
        depth += 1;
      }
      return directParentRect;
    }

    const composerWin = doc?.defaultView || (typeof window !== 'undefined' ? window : null);
    const hasComposerCS = Boolean(composerWin && isFn(composerWin.getComputedStyle));
    function getComposerStyle(el) {
      if (!el || !hasComposerCS) return null;
      try {
        return composerWin.getComputedStyle(el);
      } catch {
        return null;
      }
    }
    // RC-6 / P1-1: Only lift floor:composer-0 above .bg-chat-composer-surface when an actually painted visible banner/question card
    // (width >= 50% of composer card, height >= 6px, not display:none/visibility:hidden/opacity<=0.1/excluded) sits above it inside
    // [data-native-chat-dock] — never for transparent pt-2 gutter padding or invisible ghost overlays!
    function findPaintedComposerBannerTop(dockEl, dockRect, surfaceRect) {
      if (!dockEl || !dockRect || !surfaceRect) return null;
      if (isExcludedDividerNode(dockEl)) return null;
      const minW = surfaceRect.width * 0.5;
      const dockCs = getComposerStyle(dockEl);
      if (isNodeVisiblyHidden(dockEl, dockCs)) return null;
      const dockBgA = dockCs && dockCs.backgroundColor ? parseCssColorAlpha(dockCs.backgroundColor) : 0;
      if (hasVisibleInlineOrComputedBorder('top', dockCs, dockEl.style || null) || dockBgA >= 0.08) {
        return dockRect.top;
      }
      const q = [];
      const kids = dockEl.children || [];
      for (let i = 0; i < kids.length; i += 1) q.push(kids[i]);
      let bestTop = null;
      let checked = 0;
      while (q.length > 0 && checked < 24) {
        const ch = q.shift();
        if (!ch || (ch.nodeType !== undefined && ch.nodeType !== 1)) continue;
        checked += 1;
        const chCls = typeof ch.className === 'string' ? ch.className : '';
        if (chCls.includes('bg-chat-composer-surface')) continue;
        if (isFn(ch.hasAttribute) && ch.hasAttribute('data-worker-dock-chip')) continue;
        if (isExcludedDividerNode(ch)) continue;
        const cr = readRect(ch, vw, vh);
        if (!cr || cr.height < 6 || cr.width < minW || cr.top >= surfaceRect.top - 4 || cr.top < dockRect.top - 4) continue;
        const ccs = getComposerStyle(ch);
        if (isNodeVisiblyHidden(ch, ccs)) continue;
        const cBgA = ccs && ccs.backgroundColor ? parseCssColorAlpha(ccs.backgroundColor) : 0;
        const hasPaintedEdge =
          hasVisibleInlineOrComputedBorder('top', ccs, ch.style || null) ||
          cBgA >= 0.08 ||
          hasVisibleShadowEdge(ccs);
        const wrapsSurface = cr.bottom >= surfaceRect.bottom - 4 && cr.top <= surfaceRect.top - 2;
        if (!wrapsSurface && (hasPaintedEdge || chCls.includes('native-chat-question-card-surface'))) {
          if (bestTop === null || cr.top < bestTop) bestTop = cr.top;
        } else if (wrapsSurface && hasPaintedEdge && (cBgA >= 0.08 || hasVisibleInlineOrComputedBorder('top', ccs, ch.style || null))) {
          if (bestTop === null || cr.top < bestTop) bestTop = cr.top;
        } else if ((!hasPaintedEdge || wrapsSurface) && ch.children && ch.children.length > 0) {
          for (let j = 0; j < ch.children.length; j += 1) q.push(ch.children[j]);
        }
      }
      return bestTop;
    }

    let composerCenter = null;
    const composerCandidates = [];
    const composerDockEls = [];
    const promptEditorEls = [];
    for (const el of safeQsa(doc, COMPOSER_SEL)) {
      if (isInsideFloatingPanel(el) || isInertOrHiddenFloating(el)) continue;
      const cls0 = String(el.className || '');
      if (cls0.includes('bg-chat-composer-surface') || (isFn(el.hasAttribute) && el.hasAttribute('data-native-chat-dock'))) {
        composerDockEls.push(el);
      }
      if (isFn(el.hasAttribute) && (el.hasAttribute('data-native-chat-prompt-editor') || el.hasAttribute('data-composer-textarea'))) {
        promptEditorEls.push(el);
      }
      const r = readRect(el, vw, vh);
      if (r && r.width >= 120 && r.height >= 28 && r.height <= vh * 0.55 && r.top > tabBarY + 24 && r.top < statusBarY - 12) {
        const isSurface = cls0.includes('bg-chat-composer-surface');
        const isDock = isFn(el.hasAttribute) ? el.hasAttribute('data-native-chat-dock') : Boolean(extractAttr(el, ['data-native-chat-dock']));
        const isScope = isFn(el.hasAttribute)
          ? el.hasAttribute('data-native-chat-composer-scope')
          : Boolean(extractAttr(el, ['data-native-chat-composer-scope']));
        const weight = isSurface ? 4 : isDock ? 3 : isScope ? 2 : 1;
        composerCandidates.push({ el, rect: r, isSurface, isDock, isScope, isFallbackBox: false, weight });
      }
    }
    // Cold-start / empty-chat fallback: walk up from any visible [data-native-chat-prompt-editor] to its rounded composer card
    for (let pi = 0; pi < promptEditorEls.length; pi += 1) {
      const editorEl = promptEditorEls[pi];
      const er = readRect(editorEl, vw, vh);
      if (!er || er.width < 40 || er.height < 12) continue;
      const boxRect = findPromptEditorComposerBox(editorEl);
      if (boxRect) {
        composerCandidates.push({
          el: editorEl,
          rect: boxRect,
          isSurface: false,
          isDock: false,
          isScope: false,
          isFallbackBox: true,
          weight: 2,
        });
      }
    }
    // Prefer tightest centered visible composer card (.bg-chat-composer-surface), only lifting top for genuinely painted banners!
    composerCandidates.sort((a, b) => b.weight - a.weight || a.rect.width - b.rect.width);
    const mergedComposers = [];
    for (let i = 0; i < composerCandidates.length; i += 1) {
      const cand = composerCandidates[i];
      const r = cand.rect;
      const existing = mergedComposers.find((prev) => {
        const xOverlap = M.min(prev.right, r.right) - M.max(prev.left, r.left);
        const minW = M.max(1, M.min(prev.width, r.width));
        const yOverlap = M.min(prev.bottom, r.bottom) - M.max(prev.top, r.top);
        return xOverlap / minW > 0.55 && (yOverlap > -16 || M.abs(prev.top - r.top) <= 16);
      });
      if (existing) {
        if (r.top < existing.top && (cand.isDock || cand.isFallbackBox) && (existing.top - r.top) <= 160) {
          if (existing._isSurface) {
            // Never lift above painted .bg-chat-composer-surface for transparent dock pt-2 gutter padding!
            const bannerTop = cand.isDock ? findPaintedComposerBannerTop(cand.el, r, existing) : null;
            if (bannerTop !== null && bannerTop < existing.top) {
              existing.top = bannerTop;
              existing.y = bannerTop;
              existing.height = existing.bottom - existing.top;
            }
          } else {
            existing.top = r.top;
            existing.y = r.top;
            existing.height = existing.bottom - existing.top;
          }
        }
        if (r.bottom > existing.bottom && (cand.isSurface || cand.isDock || cand.isFallbackBox) && (r.bottom - existing.bottom) <= 160) {
          existing.bottom = r.bottom;
          existing.height = existing.bottom - existing.top;
        }
        if (r.width < existing.width && cand.isSurface) {
          existing.left = r.left;
          existing.right = r.right;
          existing.x = r.left;
          existing.width = r.width;
          existing._isSurface = true;
        }
        continue;
      }
      mergedComposers.push({ ...r, _isSurface: cand.isSurface });
    }
    const validComposers = [];
    for (let i = 0; i < mergedComposers.length; i += 1) {
      const r = mergedComposers[i];
      // Strictly inside left sidebar -> skip (never emit a composer floor inside the left sidebar!)
      if (hasLeftSidebar && r.right <= leftInnerX + 8) continue;

      let pane = 'workspace';
      let paneMinX;
      let paneMaxX;
      if (hasRightSidebar && r.left >= rightInnerX - 8) {
        // Strictly inside right inspector/items panel -> clamp cleanly to [rightPanelLeftX + 8, vw - 8]
        pane = 'rightPanel';
        paneMinX = rightInnerX + 8;
        paneMaxX = vw - 8;
      } else {
        // Main workspace pane -> clamp cleanly to [sidebarRightX + 8, rightPanelLeftX ? rightPanelLeftX - 8 : vw - 8]
        paneMinX = hasLeftSidebar ? leftInnerX + 8 : 8;
        paneMaxX = hasRightSidebar ? rightInnerX - 8 : vw - 8;
      }

      if (paneMaxX <= paneMinX) continue;
      const cx1 = clamp(M.round(r.left + 8), paneMinX, paneMaxX);
      const cx2 = clamp(M.round(r.right - 8), paneMinX, paneMaxX);
      // Discard corrupt narrow composer stubs (< 100px clamped width)
      if (cx2 - cx1 < 100) continue;

      const rectLeft = clamp(r.left, M.max(0, paneMinX - 8), vw);
      const rectRight = clamp(r.right, rectLeft + 1, M.min(vw, paneMaxX + 8));
      const clampedRect = {
        ...r,
        x: rectLeft,
        left: rectLeft,
        right: rectRight,
        width: rectRight - rectLeft,
      };
      validComposers.push({ cx1, cx2, cy: M.round(r.top), rect: clampedRect, pane });
    }
    // Emit main workspace composer(s) first (floor:composer-0) before right-panel comment boxes
    validComposers.sort((a, b) => (a.pane === 'workspace' ? 0 : 1) - (b.pane === 'workspace' ? 0 : 1));

    const composerFloors = [];
    for (let i = 0; i < validComposers.length; i += 1) {
      const vc = validComposers[i];
      const cf = makeFloor(`floor:composer-${i}`, 'composer', vc.cx1, vc.cx2, vc.cy, {
        priority: vc.pane === 'workspace' ? 1.0 : 0.88,
        rect: vc.rect,
      });
      cf.pane = vc.pane;
      floors.push(cf);
      composerFloors.push(cf);
      if (!composerCenter) {
        composerCenter = { x: M.round((vc.cx1 + vc.cx2) / 2), y: vc.cy, rect: vc.rect, pane: vc.pane };
      }
    }

    // --- 3.5b Carve Out Status Bar Floor Around Mounted Composers ---
    // Any composer whose bottom sits within 56px of statusBarY would be overlapped by grounded sprites on statusBarY.
    // Subtract [compLeft - 14, compRight + 14] from [statusLeftX, statusRightX] and emit clean unobstructed segments >= 60px.
    const carveIntervals = [];
    for (let i = 0; i < composerFloors.length; i += 1) {
      const cf = composerFloors[i];
      if (!cf || !cf.rect) continue;
      const compBottom = cf.rect.y + cf.rect.height;
      if (statusBarY - compBottom <= 56) {
        const ivL = clamp(M.round(M.min(cf.x1, cf.rect.x) - 14), statusLeftX, statusRightX);
        const ivR = clamp(M.round(M.max(cf.x2, cf.rect.x + cf.rect.width) + 14), statusLeftX, statusRightX);
        if (ivR > ivL) {
          carveIntervals.push([ivL, ivR]);
        }
      }
    }
    carveIntervals.sort((a, b) => a[0] - b[0]);
    const mergedCarves = [];
    for (let i = 0; i < carveIntervals.length; i += 1) {
      const iv = carveIntervals[i];
      const last = mergedCarves[mergedCarves.length - 1];
      if (last && iv[0] <= last[1]) {
        last[1] = M.max(last[1], iv[1]);
      } else {
        mergedCarves.push([iv[0], iv[1]]);
      }
    }
    const rawStatusSegments = [];
    let segCursor = statusLeftX;
    for (let i = 0; i < mergedCarves.length; i += 1) {
      const [cl, cr] = mergedCarves[i];
      if (cl > segCursor) rawStatusSegments.push([segCursor, cl]);
      segCursor = M.max(segCursor, cr);
    }
    if (segCursor < statusRightX) {
      rawStatusSegments.push([segCursor, statusRightX]);
    }
    const statusSegments = rawStatusSegments.filter(([a, b]) => b - a >= 60);
    if (statusSegments.length > 0) {
      let widestIdx = 0;
      let widestSpan = statusSegments[0][1] - statusSegments[0][0];
      for (let i = 1; i < statusSegments.length; i += 1) {
        const span = statusSegments[i][1] - statusSegments[i][0];
        if (span > widestSpan) {
          widestSpan = span;
          widestIdx = i;
        }
      }
      const usedIds = new Set(['floor:status-bar']);
      const statusBarFloors = [];
      const sbHeight = statusBarRect ? statusBarRect.height : M.max(2, vh - statusBarY);
      for (let i = 0; i < statusSegments.length; i += 1) {
        const [sx1, sx2] = statusSegments[i];
        let segId = 'floor:status-bar';
        if (i !== widestIdx) {
          const preferred = i < widestIdx ? 'floor:status-bar-left' : 'floor:status-bar-right';
          segId = usedIds.has(preferred) ? `floor:status-bar-${i}` : preferred;
          usedIds.add(segId);
        }
        statusBarFloors.push(
          makeFloor(segId, 'statusBar', sx1, sx2, statusBarY, {
            priority: statusBarFound ? 0.9 : 0.85,
            fallback: !statusBarFound,
            rect: { x: sx1, y: statusBarY, width: sx2 - sx1, height: sbHeight },
          })
        );
      }
      floors.unshift(...statusBarFloors);
    }

    // --- 3.6 Vertical Walls (Left Sidebar, Right Sidebar, Viewport Edges) ---
    if (leftSidebarRect) {
      walls.push(
        makeWall(
          'wall:left-sidebar',
          'leftSidebar',
          'left',
          leftInnerX,
          M.min(tabBarY, M.round(leftSidebarRect.top)),
          M.max(statusBarY, M.round(leftSidebarRect.bottom)),
          { priority: 0.95, rect: leftSidebarRect }
        )
      );
    }
    if (rightSidebarRect) {
      walls.push(
        makeWall(
          'wall:right-sidebar',
          'rightSidebar',
          'right',
          rightInnerX,
          M.min(tabBarY, M.round(rightSidebarRect.top)),
          M.max(statusBarY, M.round(rightSidebarRect.bottom)),
          { priority: 0.85, rect: rightSidebarRect }
        )
      );
    }
    // Always include viewport inner left/right walls as outer boundaries
    walls.push(makeWall('wall:viewport-left', 'viewportWall', 'left', 2, tabBarY, statusBarY, { priority: 0.35 }));
    walls.push(makeWall('wall:viewport-right', 'viewportWall', 'right', vw - 2, tabBarY, statusBarY, { priority: 0.35 }));

    // --- 3.7 Horizontal & Vertical Split Dividers ---
    function clipHorizontalSplitSpan(rawX1, rawX2) {
      const x1 = M.min(rawX1, rawX2);
      const x2 = M.max(rawX1, rawX2);
      const hasLeftSidebar = Boolean(leftSidebarRect && leftInnerX > 0);
      const hasRightSidebar = Boolean(rightSidebarRect && rightInnerX < vw);
      // Exclude horizontal dividers strictly inside left sidebar or right inspector panel
      if (hasLeftSidebar && x2 <= leftInnerX + 6) return null;
      if (hasRightSidebar && x1 >= rightInnerX - 6) return null;
      const clippedX1 = hasLeftSidebar ? M.max(x1, leftInnerX + 4) : x1;
      const clippedX2 = hasRightSidebar ? M.min(x2, rightInnerX - 4) : x2;
      if (clippedX2 - clippedX1 < 100) return null;
      return { x1: M.round(clippedX1), x2: M.round(clippedX2) };
    }

    let hSplitIdx = 0;
    let vSplitIdx = 0;
    const splitDividerEls = safeQsa(doc, SPLIT_DIVIDER_SEL);
    for (const el of splitDividerEls) {
      if (isInsideFloatingPanel(el) || isInertOrHiddenFloating(el)) continue;
      const r = readRect(el, vw, vh);
      if (!r) continue;
      const dirAttr = extractAttr(el, ['data-panel-group-direction', 'aria-orientation', 'data-split-divider']).toLowerCase();
      const cls = String(el.className || '');
      const isHoriz =
        dirAttr === 'horizontal' ||
        dirAttr === 'vertical-group-h' ||
        cls.includes('horizontal') ||
        (r.width >= 80 && r.height <= 20 && r.width / M.max(1, r.height) >= 4);
      const isVert =
        !isHoriz &&
        (dirAttr === 'vertical' ||
          cls.includes('vertical') ||
          (r.height >= 80 && r.width <= 20 && r.height / M.max(1, r.width) >= 4));

      if (isHoriz && r.top > tabBarY + 20 && r.top < statusBarY - 20) {
        const span = clipHorizontalSplitSpan(r.left, r.right);
        if (span) {
          const isExplicitHandle =
            isFn(el.hasAttribute) &&
            (el.hasAttribute('data-sidebar-bots-resize-handle') || el.hasAttribute('data-panel-resize-handle-id'));
          // RC-5: Multi-px transparent resize handles align vertically at their center (matches vertical handle centering below)
          const hSplitY = isExplicitHandle || r.height > 4.5 ? r.top + r.height * 0.5 : r.top;
          const clippedRect = {
            ...r,
            x: span.x1,
            left: span.x1,
            right: span.x2,
            width: span.x2 - span.x1,
          };
          floors.push(
            makeFloor(`floor:hsplit-${hSplitIdx++}`, 'splitDivider', span.x1, span.x2, hSplitY, {
              priority: 0.65,
              rect: clippedRect,
            })
          );
        }
      } else if (isVert && r.left > leftInnerX + 24 && r.left < rightInnerX - 24) {
        const sx = M.round(r.left + r.width / 2);
        const side = sx < vw * 0.5 ? 'left' : 'right';
        walls.push(
          makeWall(`wall:vsplit-${vSplitIdx++}`, 'splitDivider', side, sx, M.max(tabBarY, r.top), M.min(statusBarY, r.bottom), {
            priority: 0.78,
            rect: r,
          })
        );
      }
    }

    // Detect Orca v1.4.287 split group seams between adjacent [data-tab-group-body-id] / .pane[data-leaf-id]
    const splitBodies = safeQsa(doc, '[data-tab-group-body-id], [data-terminal-overlay-tab-id] .pane[data-leaf-id]')
      .filter((el) => !isInsideFloatingPanel(el) && !isInertOrHiddenFloating(el))
      .map((el) => readRect(el, vw, vh))
      .filter((r) => r && r.width >= 80 && r.height >= 80);
    for (let i = 0; i < splitBodies.length; i += 1) {
      for (let j = i + 1; j < splitBodies.length; j += 1) {
        const a = splitBodies[i];
        const b = splitBodies[j];
        const overlapY1 = M.max(a.top, b.top);
        const overlapY2 = M.min(a.bottom, b.bottom);
        if (overlapY2 - overlapY1 >= 80) {
          if (M.abs(a.right - b.left) <= 12) {
            const sx = M.round((a.right + b.left) / 2);
            if (sx > leftInnerX + 24 && sx < rightInnerX - 24 && !walls.some((w) => M.abs(w.x1 - sx) <= 10)) {
              walls.push(
                makeWall(`wall:vsplit-${vSplitIdx++}`, 'splitDivider', sx < vw * 0.5 ? 'left' : 'right', sx, M.max(tabBarY, overlapY1), M.min(statusBarY, overlapY2), {
                  priority: 0.78,
                })
              );
            }
          } else if (M.abs(b.right - a.left) <= 12) {
            const sx = M.round((b.right + a.left) / 2);
            if (sx > leftInnerX + 24 && sx < rightInnerX - 24 && !walls.some((w) => M.abs(w.x1 - sx) <= 10)) {
              walls.push(
                makeWall(`wall:vsplit-${vSplitIdx++}`, 'splitDivider', sx < vw * 0.5 ? 'left' : 'right', sx, M.max(tabBarY, overlapY1), M.min(statusBarY, overlapY2), {
                  priority: 0.78,
                })
              );
            }
          }
        }
        const overlapX1 = M.max(a.left, b.left);
        const overlapX2 = M.min(a.right, b.right);
        const hSpan = overlapX2 - overlapX1 >= 80 ? clipHorizontalSplitSpan(overlapX1, overlapX2) : null;
        if (hSpan) {
          if (M.abs(a.bottom - b.top) <= 12) {
            const sy = M.round((a.bottom + b.top) / 2);
            if (sy > tabBarY + 24 && sy < statusBarY - 24 && !floors.some((f) => M.abs(f.y1 - sy) <= 10)) {
              floors.push(makeFloor(`floor:hsplit-${hSplitIdx++}`, 'splitDivider', hSpan.x1, hSpan.x2, sy, { priority: 0.65 }));
            }
          } else if (M.abs(b.bottom - a.top) <= 12) {
            const sy = M.round((b.bottom + a.top) / 2);
            if (sy > tabBarY + 24 && sy < statusBarY - 24 && !floors.some((f) => M.abs(f.y1 - sy) <= 10)) {
              floors.push(makeFloor(`floor:hsplit-${hSplitIdx++}`, 'splitDivider', hSpan.x1, hSpan.x2, sy, { priority: 0.65 }));
            }
          }
        }
      }
    }

    // --- 3.7b Full-UI Horizontal Divider-Line Ledge Discovery (Budgeted <= 4ms, Scroll-Clipped, Security-Chrome-Safe) ---
    const scanStartMs = typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now();
    const scanWin = doc?.defaultView || (typeof window !== 'undefined' ? window : null);
    const hasGetCS = Boolean(scanWin && isFn(scanWin.getComputedStyle));

    // Collect .plugin-security-chrome and .window-controls rects using O(1) getElementsByClassName when available (0 extra full-DOM QSA!)
    const securityChromeRects = [];
    const secEls = isFn(doc?.getElementsByClassName)
      ? Array.from(doc.getElementsByClassName('plugin-security-chrome'))
      : safeQsa(doc, SECURITY_CHROME_SEL);
    for (let i = 0; i < secEls.length; i += 1) {
      const sr = readRect(secEls[i], vw, vh);
      if (sr && sr.width > 0 && sr.height > 0) {
        securityChromeRects.push(sr);
      }
    }
    const windowControlRects = [];
    const windowControlSeen = new Set();
    if (isFn(doc?.getElementsByClassName)) {
      const wcClassEls = doc.getElementsByClassName('window-controls');
      for (let i = 0; i < wcClassEls.length; i += 1) {
        const wcEl = wcClassEls[i];
        windowControlSeen.add(wcEl);
        const wr = readRect(wcEl, vw, vh);
        if (wr && wr.width > 0 && wr.height > 0 && wr.top <= tabBarY + 24) {
          windowControlRects.push(wr);
        }
      }
    } else {
      for (const wcEl of safeQsa(doc, WINDOW_CONTROLS_SEL)) {
        windowControlSeen.add(wcEl);
        const wr = readRect(wcEl, vw, vh);
        if (wr && wr.width > 0 && wr.height > 0 && wr.top <= tabBarY + 24) {
          windowControlRects.push(wr);
        }
      }
    }

    const styleCache = new Map();
    const rectCache = new Map();
    const clipCache = new Map();
    const scrollKeyCache = new Map();
    const stickyHeaderCache = new Map();
    const effectiveBgCache = new Map();
    const scrollOffsets = {};
    const scrollContainerByKey = new Map();
    const scrollKeyByEl = new WeakMap();
    const scanBudgetMs =
      isFin(viewport?.dividerBudgetMs) && viewport.dividerBudgetMs > 0
        ? viewport.dividerBudgetMs
        : viewport?.scrollSync
        ? DIVIDER_SCROLL_SYNC_BUDGET_MS
        : DIVIDER_SCAN_BUDGET_MS;
    const minBudgetNodes = viewport?.scrollSync ? 32 : DIVIDER_SCAN_MIN_NODES;

    function getCachedStyle(el) {
      if (!el || !hasGetCS) return null;
      if (styleCache.has(el)) return styleCache.get(el);
      let cs = null;
      try {
        cs = scanWin.getComputedStyle(el);
      } catch {}
      styleCache.set(el, cs);
      return cs;
    }

    function getCachedRect(el) {
      if (!el) return null;
      if (rectCache.has(el)) return rectCache.get(el);
      const r = readRect(el, vw, vh);
      rectCache.set(el, r);
      return r;
    }

    function getEffectiveSurfaceBg(el) {
      if (!el || !hasGetCS) return null;
      if (effectiveBgCache.has(el)) return effectiveBgCache.get(el);
      const visited = [];
      let cur = el;
      let hops = 0;
      let found = null;
      while (cur && hops < 7) {
        if (effectiveBgCache.has(cur)) {
          found = effectiveBgCache.get(cur);
          break;
        }
        visited.push(cur);
        const cs = getCachedStyle(cur);
        if (cs && cs.backgroundColor) {
          const parsed = parseCssColorRgba(cs.backgroundColor);
          if (parsed && parsed.a >= 0.45) {
            found = parsed;
            break;
          }
        }
        cur = cur.parentElement || cur.parentNode || null;
        hops += 1;
      }
      if (!found && doc?.body) {
        if (effectiveBgCache.has(doc.body)) {
          found = effectiveBgCache.get(doc.body);
        } else {
          const bcs = getCachedStyle(doc.body);
          if (bcs && bcs.backgroundColor) {
            const parsed = parseCssColorRgba(bcs.backgroundColor);
            if (parsed && parsed.a >= 0.45) found = parsed;
          }
          effectiveBgCache.set(doc.body, found);
        }
      }
      for (let i = 0; i < visited.length; i += 1) {
        effectiveBgCache.set(visited[i], found);
      }
      return found;
    }

    function isLowContrastBorder(borderColorRaw, el) {
      if (!borderColorRaw || !hasGetCS) return false;
      const borderRgba = parseCssColorRgba(borderColorRaw);
      if (!borderRgba) return false;
      if (borderRgba.a <= 0.04) return true;
      const selfBg = getEffectiveSurfaceBg(el);
      const parentEl = el ? (el.parentElement || el.parentNode || null) : null;
      const parentBg = parentEl ? getEffectiveSurfaceBg(parentEl) : null;
      if (!selfBg && !parentBg) return false;
      const a = borderRgba.a;
      const evalBg = (bgRgba) => {
        const comp = {
          r: bgRgba.r * (1 - a) + borderRgba.r * a,
          g: bgRgba.g * (1 - a) + borderRgba.g * a,
          b: bgRgba.b * (1 - a) + borderRgba.b * a,
          a: 1,
        };
        return {
          contrast: colorContrastRatio(comp, bgRgba),
          rawLumDelta: M.abs(relativeLuminance(borderRgba) - relativeLuminance(bgRgba)),
        };
      };
      let bestContrast = 0;
      let bestLumDelta = 0;
      if (selfBg) {
        const m = evalBg(selfBg);
        bestContrast = m.contrast;
        bestLumDelta = m.rawLumDelta;
      }
      if (parentBg && parentBg !== selfBg) {
        const m = evalBg(parentBg);
        if (m.contrast > bestContrast) bestContrast = m.contrast;
        if (m.rawLumDelta > bestLumDelta) bestLumDelta = m.rawLumDelta;
      }
      if (a >= 0.85) {
        // P0-1: Require BOTH low contrast AND tiny luminance delta for opaque rejection so near-black same-tone borders
        // (#24211E over #141413, #1B1F2B over #0B0B0E) stay rejected while real light borders (#D1DDEC / #D5DFEE / #DDD5C6 / #e5e5e5)
        // and dark .border.bg-card cards contrasting against darker parent canvases are preserved!
        return bestContrast < 1.22 && bestLumDelta < 0.05;
      }
      // For translucent hairlines, reject dark-on-dark/light-on-light same-luminance washes while keeping crisp luminous hairlines
      return bestContrast < 1.05 && bestLumDelta < 0.04;
    }

    function isOverflowClippingStyle(ov) {
      const s = String(ov || '').toLowerCase();
      return s === 'hidden' || s === 'clip' || s === 'scroll' || s === 'auto';
    }

    // RC-10: Populated from the single DIVIDER_SEMANTIC_SEL QSA below (0 extra full-DOM scans!)
    const knownStickyHeaderEls = [];

    // RC-10 / P2-3: Detect mounted position:sticky top headers inside scroll containers (including generic sticky headers
    // nested up to 3 shallow wrapper levels deep) so scrolled-behind cards are clipped cleanly
    function getScrollContainerStickyHeaders(containerNode, containerRect) {
      if (!containerNode || !containerRect) return [];
      if (stickyHeaderCache.has(containerNode)) return stickyHeaderCache.get(containerNode);
      const found = [];
      const seen = new Set();
      const checkStickyEl = (cand) => {
        if (!cand || seen.has(cand)) return false;
        seen.add(cand);
        const cs = getCachedStyle(cand);
        const pos = String((cs && cs.position) || (cand.style && cand.style.position) || '').toLowerCase();
        const isKnownStickyAttr =
          isFn(cand.hasAttribute) &&
          (cand.hasAttribute('data-bot-panel-sticky-header') || cand.hasAttribute('data-worktree-sticky-header'));
        if (pos !== 'sticky' && !isKnownStickyAttr) return false;
        if (isNodeVisiblyHidden(cand, cs)) return false;
        const sr = getCachedRect(cand);
        if (!sr || sr.height < 12 || sr.height > 140) return false;
        if (sr.top <= containerRect.top + 14 && sr.bottom > containerRect.top + 8 && sr.bottom < containerRect.bottom - 16) {
          found.push({ el: cand, bottom: sr.bottom });
          return true;
        }
        return false;
      };
      for (let i = 0; i < knownStickyHeaderEls.length; i += 1) {
        const sh = knownStickyHeaderEls[i];
        if (sh !== containerNode && isDescendantOf(sh, containerNode)) {
          checkStickyEl(sh);
        }
      }
      const shallowQ = [];
      const kids = containerNode.children || [];
      for (let i = 0; i < kids.length && shallowQ.length < 4; i += 1) {
        const ch = kids[i];
        if (!ch || (ch.nodeType !== undefined && ch.nodeType !== 1)) continue;
        const cTag = ch.tagName ? String(ch.tagName).toUpperCase() : '';
        if (DIVIDER_SKIP_TAGS.has(cTag)) continue;
        shallowQ.push({ el: ch, depth: 1 });
      }
      let qIdx = 0;
      let checked = 0;
      while (qIdx < shallowQ.length && checked < 12) {
        const { el: ch, depth } = shallowQ[qIdx++];
        checked += 1;
        const isPureWrap = isPureTailwindLayoutWrapper(ch);
        if (!isPureWrap) {
          const matchedSticky = checkStickyEl(ch);
          if (matchedSticky || depth >= 3) continue;
          const chCs = getCachedStyle(ch);
          if (isNodeVisiblyHidden(ch, chCs)) continue;
          const ovY = String((chCs && chCs.overflowY) || (ch.style && (ch.style.overflowY || ch.style.overflow)) || '').toLowerCase();
          if (ovY === 'auto' || ovY === 'scroll') continue;
          const chr = getCachedRect(ch);
          if (chr && chr.top > containerRect.top + 120) continue;
        } else if (depth >= 3) {
          continue;
        }
        const subKids = ch.children || [];
        let pushed = 0;
        for (let j = 0; j < subKids.length && pushed < 3; j += 1) {
          const sub = subKids[j];
          if (!sub || (sub.nodeType !== undefined && sub.nodeType !== 1)) continue;
          const sTag = sub.tagName ? String(sub.tagName).toUpperCase() : '';
          if (DIVIDER_SKIP_TAGS.has(sTag)) continue;
          shallowQ.push({ el: sub, depth: depth + 1 });
          pushed += 1;
        }
      }
      stickyHeaderCache.set(containerNode, found);
      return found;
    }

    const VIEWPORT_CLIP = { left: 4, top: 0, right: vw - 4, bottom: vh };
    const EMPTY_STICKY = [];

    function computeNodeChildClip(node, entry) {
      if (entry.childClipReady) return entry;
      entry.childClipReady = true;
      if (entry.excluded) return entry;
      const selfRawClip = entry.rawClip;
      const selfScrollKey = entry.scrollKey;
      const selfStickyHeaders = entry.stickyHeaders;
      const selfInsideSticky = entry.insideSticky;
      let nextChildClip = selfRawClip;
      let nextChildScrollKey = selfScrollKey;
      let nextChildStickyHeaders = selfInsideSticky ? EMPTY_STICKY : selfStickyHeaders;
      let nextChildInsideSticky = selfInsideSticky;

      const cs = getCachedStyle(node);
      const inlineSt = node.style || null;
      const ovX = cs ? cs.overflowX : inlineSt ? inlineSt.overflowX || inlineSt.overflow : '';
      const ovY = cs ? cs.overflowY : inlineSt ? inlineSt.overflowY || inlineSt.overflow : '';
      const clipsX = isOverflowClippingStyle(ovX);
      const clipsY = isOverflowClippingStyle(ovY);
      if (clipsX || clipsY) {
        const nr = getCachedRect(node);
        if (nr) {
          nextChildClip = {
            left: clipsX ? M.max(selfRawClip.left, nr.left) : selfRawClip.left,
            right: clipsX ? M.min(selfRawClip.right, nr.right) : selfRawClip.right,
            top: clipsY ? M.max(selfRawClip.top, nr.top) : selfRawClip.top,
            bottom: clipsY ? M.min(selfRawClip.bottom, nr.bottom) : selfRawClip.bottom,
          };
          if (ovY === 'auto' || ovY === 'scroll') {
            // RC-11: Key scrollKey by unique id or marker attribute NAME + geometry (NEVER raw attribute value "true"!)
            let sk = scrollKeyCache.get(node);
            if (!sk) {
              const idVal = isFn(node.getAttribute) ? String(node.getAttribute('id') || '').trim() : '';
              if (idVal) {
                sk = `id:${idVal}`;
              } else {
                const markerAttrs = [
                  'data-native-chat-scroll',
                  'data-worktree-sidebar',
                  'data-bot-sidebar-list',
                  'data-bot-items-scroller',
                  'data-sidebar-content-viewport',
                  'data-right-sidebar-panel',
                  'data-right-sidebar-panel-card',
                ];
                let matchedAttr = '';
                if (isFn(node.hasAttribute)) {
                  for (let ma = 0; ma < markerAttrs.length; ma += 1) {
                    if (node.hasAttribute(markerAttrs[ma])) {
                      matchedAttr = markerAttrs[ma];
                      break;
                    }
                  }
                }
                const geomSuffix = `${M.round(nr.left)}-${M.round(nr.top)}`;
                sk = matchedAttr ? `${matchedAttr}:${geomSuffix}` : `scroll-${geomSuffix}`;
              }
              scrollKeyCache.set(node, sk);
            }
            nextChildScrollKey = sk;
            scrollContainerByKey.set(sk, node);
            if (node && typeof node === 'object') scrollKeyByEl.set(node, sk);
            if (isFin(node.scrollTop)) {
              scrollOffsets[sk] = node.scrollTop;
            }
            // RC-10: Capture mounted sticky headers inside this scroll container for non-sticky sibling clipping
            const stickies = getScrollContainerStickyHeaders(node, nr);
            if (stickies.length > 0) {
              nextChildStickyHeaders = selfStickyHeaders.length > 0 ? selfStickyHeaders.concat(stickies) : stickies;
              nextChildInsideSticky = false;
            }
          }
        }
      }
      entry.childClip = nextChildClip;
      entry.childScrollKey = nextChildScrollKey;
      entry.childStickyHeaders = nextChildStickyHeaders;
      entry.childInsideSticky = nextChildInsideSticky;
      return entry;
    }

    function getAncestorClipInfo(el, needSelfChildClip = false) {
      if (!el) {
        return {
          clip: VIEWPORT_CLIP,
          rawClip: VIEWPORT_CLIP,
          childClip: VIEWPORT_CLIP,
          excluded: false,
          scrollKey: null,
          childScrollKey: null,
          stickyHeaders: EMPTY_STICKY,
          childStickyHeaders: EMPTY_STICKY,
          insideSticky: false,
          childInsideSticky: false,
          childClipReady: true,
        };
      }
      if (clipCache.has(el)) {
        const hit = clipCache.get(el);
        return needSelfChildClip && !hit.childClipReady ? computeNodeChildClip(el, hit) : hit;
      }

      const chain = [];
      let cur = el;
      let base = {
        clip: VIEWPORT_CLIP,
        rawClip: VIEWPORT_CLIP,
        childClip: VIEWPORT_CLIP,
        excluded: false,
        scrollKey: null,
        childScrollKey: null,
        stickyHeaders: EMPTY_STICKY,
        childStickyHeaders: EMPTY_STICKY,
        insideSticky: false,
        childInsideSticky: false,
        childClipReady: true,
      };
      while (cur && cur !== doc && cur !== doc?.documentElement) {
        if (clipCache.has(cur)) {
          const hit = clipCache.get(cur);
          base = hit.childClipReady ? hit : computeNodeChildClip(cur, hit);
          break;
        }
        chain.push(cur);
        cur = cur.parentElement || cur.parentNode || null;
      }

      let curChildClip = base.childClip || base.rawClip || base.clip;
      let curExcluded = base.excluded;
      let curChildScrollKey = base.childScrollKey !== undefined ? base.childScrollKey : base.scrollKey;
      let curChildStickyHeaders = base.childStickyHeaders || EMPTY_STICKY;
      let curChildInsideSticky = Boolean(base.childInsideSticky);

      for (let i = chain.length - 1; i >= 0; i -= 1) {
        const node = chain[i];
        const selfRawClip = curChildClip;
        const selfStickyHeaders = curChildStickyHeaders;
        let selfInsideSticky = curChildInsideSticky;
        if (!selfInsideSticky && selfStickyHeaders.length > 0) {
          for (let si = 0; si < selfStickyHeaders.length; si += 1) {
            if (selfStickyHeaders[si].el === node) {
              selfInsideSticky = true;
              break;
            }
          }
        }
        // Pinned sticky headers stay fixed visually when their scroll container moves -> clear scrollKey on sticky header itself
        const selfScrollKey = selfInsideSticky ? null : curChildScrollKey;
        let selfClip = selfRawClip;
        if (!selfInsideSticky && selfStickyHeaders.length > 0) {
          let maxStickyBottom = selfRawClip.top;
          for (let si = 0; si < selfStickyHeaders.length; si += 1) {
            if (selfStickyHeaders[si].bottom > maxStickyBottom) {
              maxStickyBottom = selfStickyHeaders[si].bottom;
            }
          }
          if (maxStickyBottom > selfRawClip.top) {
            selfClip = {
              left: selfRawClip.left,
              right: selfRawClip.right,
              top: maxStickyBottom,
              bottom: selfRawClip.bottom,
            };
          }
        }

        const isPureWrapper = !curExcluded && isPureTailwindLayoutWrapper(node);
        if (!curExcluded && !isPureWrapper) {
          if (isExcludedDividerNode(node)) {
            curExcluded = true;
          } else {
            const cs = getCachedStyle(node);
            if (isNodeVisiblyHidden(node, cs, true)) {
              curExcluded = true;
            }
          }
        }

        const entry = {
          clip: selfClip,
          rawClip: selfRawClip,
          childClip: selfRawClip,
          excluded: curExcluded,
          scrollKey: selfScrollKey,
          childScrollKey: selfScrollKey,
          stickyHeaders: selfStickyHeaders,
          childStickyHeaders: selfInsideSticky ? EMPTY_STICKY : selfStickyHeaders,
          insideSticky: selfInsideSticky,
          childInsideSticky: selfInsideSticky,
          childClipReady: curExcluded || isPureWrapper,
          _selfChecked: true,
        };
        if (!curExcluded && !isPureWrapper && (i > 0 || needSelfChildClip)) {
          computeNodeChildClip(node, entry);
        }
        clipCache.set(node, entry);
        curChildClip = entry.childClip;
        curChildScrollKey = entry.childScrollKey;
        curChildStickyHeaders = entry.childStickyHeaders;
        curChildInsideSticky = entry.childInsideSticky;
      }

      return clipCache.get(el) || base;
    }

    function classifyDividerZone(x1, x2) {
      const cx = (x1 + x2) * 0.5;
      if (hasLeftSidebar && cx <= leftInnerX + 6) return 'left';
      if (hasRightSidebar && cx >= rightInnerX - 6) return 'right';
      if (!hasRightSidebar && x1 >= vw * 0.68 && x2 - x1 <= vw * 0.34) return 'right';
      return 'center';
    }

    function classifyDividerTag(el, zone, isExplicitSep, r) {
      if (isExplicitSep) {
        if (zone === 'left') return 'sidebar-divider';
        return 'separator';
      }
      const tag = String(el.tagName || '').toUpperCase();
      const cls = typeof el.className === 'string' ? el.className : '';
      if (
        tag === 'HEADER' ||
        (isFn(el.hasAttribute) && (el.hasAttribute('data-bot-panel-sticky-header') || el.hasAttribute('data-worktree-sticky-header'))) ||
        (r && r.height <= 46 && r.top <= tabBarY + 64)
      ) {
        return 'header';
      }
      if (zone === 'left') return 'sidebar-divider';
      if (zone === 'right') {
        if (r && r.height <= 44 && r.top <= tabBarY + 56) return 'header';
        return 'right-panel-card';
      }
      if (
        cls.includes('bg-chat-user-surface') ||
        cls.includes('native-chat-question-card-surface') ||
        cls.includes('bg-chat-code-surface') ||
        cls.includes('group/chat-card') ||
        tag === 'PRE' ||
        (isFn(el.hasAttribute) &&
          (el.hasAttribute('data-native-chat-tool-run-state') ||
            el.hasAttribute('data-native-chat-code-block') ||
            el.hasAttribute('data-worker-dock-chip')))
      ) {
        return 'chat-card';
      }
      if (r && r.height <= 46) return 'header';
      return 'chat-card';
    }

    function subtractSecurityChrome(x1, x2, y) {
      let segs = [[x1, x2]];
      for (let i = 0; i < securityChromeRects.length; i += 1) {
        const sr = securityChromeRects[i];
        // Never allow a ledge on top of, through, or within standing mascot+crystal height (56px) below .plugin-security-chrome!
        if (y < sr.top - 8 || y > sr.bottom + 56) continue;
        const nextSegs = [];
        const sx1 = sr.left - 6;
        const sx2 = sr.right + 6;
        for (let k = 0; k < segs.length; k += 1) {
          const [a, b] = segs[k];
          if (b <= sx1 || a >= sx2) {
            nextSegs.push([a, b]);
          } else {
            if (sx1 - a >= MIN_DIVIDER_LEDGE_WIDTH) nextSegs.push([a, sx1]);
            if (b - sx2 >= MIN_DIVIDER_LEDGE_WIDTH) nextSegs.push([sx2, b]);
          }
        }
        segs = nextSegs;
        if (segs.length === 0) break;
      }
      // RC-3: Carve fixed top-right .window-controls rects (standing mascot headroom 56px below window controls)
      for (let i = 0; i < windowControlRects.length && segs.length > 0; i += 1) {
        const wr = windowControlRects[i];
        if (y < wr.top - 8 || y > wr.bottom + 56) continue;
        const nextSegs = [];
        const wx1 = wr.left - 8;
        const wx2 = wr.right + 8;
        for (let k = 0; k < segs.length; k += 1) {
          const [a, b] = segs[k];
          if (b <= wx1 || a >= wx2) {
            nextSegs.push([a, b]);
          } else {
            if (wx1 - a >= MIN_DIVIDER_LEDGE_WIDTH) nextSegs.push([a, wx1]);
            if (b - wx2 >= MIN_DIVIDER_LEDGE_WIDTH) nextSegs.push([wx2, b]);
          }
        }
        segs = nextSegs;
      }
      return segs;
    }

    function subtractComposerInteriors(segsIn, y) {
      if (!composerFloors.length || !segsIn.length) return segsIn;
      let segs = segsIn;
      for (let i = 0; i < composerFloors.length; i += 1) {
        const cf = composerFloors[i];
        if (!cf) continue;
        const compLeft = (cf.rect ? M.min(cf.x1, cf.rect.x) : cf.x1) - 10;
        const compRight = (cf.rect ? M.max(cf.x2, cf.rect.x + cf.rect.width) : cf.x2) + 10;
        const compBottom = cf.rect && isFin(cf.rect.height) ? cf.rect.y + cf.rect.height : cf.y1 + 96;
        if (y <= cf.y1 - 8 || y > compBottom + 52) continue;
        const nextSegs = [];
        for (let k = 0; k < segs.length; k += 1) {
          const [a, b] = segs[k];
          if (b <= compLeft || a >= compRight) {
            nextSegs.push([a, b]);
          } else {
            if (compLeft - a >= MIN_DIVIDER_LEDGE_WIDTH) nextSegs.push([a, compLeft]);
            if (b - compRight >= MIN_DIVIDER_LEDGE_WIDTH) nextSegs.push([compRight, b]);
          }
        }
        segs = nextSegs;
        if (segs.length === 0) break;
      }
      return segs;
    }

    const rawDividerCandidates = [];
    const inspectedDividerEls = new Set();
    const zoneVertBuckets = { left: new Set(), center: new Set(), right: new Set() };
    const minDividerTopY = M.max(MIN_DIVIDER_LEDGE_TOP_Y, tabBarY + 28);

    function emitDividerLine(el, yRaw, x1Raw, x2Raw, clip, scrollKey, isExplicitSep, r, isBottomEdge, isPaintedLine = true) {
      const y = M.round(yRaw);
      if (y < minDividerTopY || y > statusBarY - 12) return;
      // Strict vertical visibility inside scroll/overflow clipping ancestor!
      if (y < clip.top + 2 || y > clip.bottom - 2) return;
      // Keep raw clipped bounds during co-linear merging so adjacent horizontal segments (gap <= 12px) merge cleanly,
      // then apply final inset AFTER merging!
      const cx1 = M.round(M.max(clip.left + 2, x1Raw));
      const cx2 = M.round(M.min(clip.right - 2, x2Raw));
      if (cx2 - cx1 < MIN_DIVIDER_LEDGE_WIDTH) return;

      const secCleanSegs = subtractSecurityChrome(cx1, cx2, y);
      if (secCleanSegs.length === 0) return;
      const cleanSegs = subtractComposerInteriors(secCleanSegs, y);
      if (cleanSegs.length === 0) return;

      for (let sIdx = 0; sIdx < cleanSegs.length; sIdx += 1) {
        const [sx1, sx2] = cleanSegs[sIdx];
        if (sx2 - sx1 < MIN_DIVIDER_LEDGE_WIDTH) continue;
        const zone = classifyDividerZone(sx1, sx2);
        const ledgeTag = classifyDividerTag(el, zone, isExplicitSep, r);
        let priority = 0.56;
        if (ledgeTag === 'separator') priority = 0.72;
        else if (ledgeTag === 'header') priority = 0.68;
        else if (ledgeTag === 'chat-card') priority = isBottomEdge ? 0.54 : 0.66;
        else if (ledgeTag === 'right-panel-card') priority = isBottomEdge ? 0.54 : 0.64;
        else if (ledgeTag === 'sidebar-divider') priority = 0.62;
        zoneVertBuckets[zone].add(M.floor(y / DIVIDER_MIN_VERTICAL_SPACING));
        rawDividerCandidates.push({
          x1: sx1,
          x2: sx2,
          y,
          zone,
          ledgeTag,
          priority,
          scrollKey,
          inset: isExplicitSep ? 2 : 3,
          isPaintedLine: Boolean(isPaintedLine),
        });
      }
    }

    // RC-9: Inspect ::after and ::before 1px horizontal hairlines on targeted sticky/section headers
    function inspectPseudoDivider(el, r, clip, scrollKey) {
      if (!hasGetCS || !el || !r) return false;
      let emittedAny = false;
      const pseudos = ['::after', '::before'];
      for (let pi = 0; pi < pseudos.length; pi += 1) {
        const pseudo = pseudos[pi];
        let pcs = null;
        try {
          pcs = scanWin.getComputedStyle(el, pseudo);
        } catch {}
        if (!pcs) continue;
        const content = String(pcs.content || '').trim();
        if (!content || content === 'none' || content === 'normal') continue;
        if (pcs.display === 'none' || pcs.visibility === 'hidden') continue;
        const op = parseFloat(pcs.opacity);
        if (isFin(op) && op <= 0.1) continue;

        const ph = parseFloat(pcs.height);
        const pw = parseFloat(pcs.width);
        const pBgA = pcs.backgroundColor ? parseCssColorAlpha(pcs.backgroundColor) : 0;
        const hasPseudoBgBar = isFin(ph) && ph >= 0.45 && ph <= 3.5 && pBgA > 0.04 && !isLowContrastBorder(pcs.backgroundColor, el);
        const hasPseudoTopB = hasVisibleInlineOrComputedBorder('top', pcs, null) && !isLowContrastBorder(pcs.borderTopColor, el);
        const hasPseudoBotB = hasVisibleInlineOrComputedBorder('bottom', pcs, null) && !isLowContrastBorder(pcs.borderBottomColor, el);
        if (!hasPseudoBgBar && !hasPseudoTopB && !hasPseudoBotB) continue;

        const pLeft = parseFloat(pcs.left);
        const pRight = parseFloat(pcs.right);
        const px1 = isFin(pLeft) ? r.left + pLeft : r.left;
        const px2 = isFin(pw) && pw >= MIN_DIVIDER_LEDGE_WIDTH ? px1 + pw : isFin(pRight) ? r.right - pRight : r.right;
        if (px2 - px1 < MIN_DIVIDER_LEDGE_WIDTH) continue;

        const pTop = parseFloat(pcs.top);
        const pBot = parseFloat(pcs.bottom);
        const barH = isFin(ph) ? ph : 1;
        let py;
        if (isFin(pTop)) {
          py = r.top + pTop;
        } else if (isFin(pBot)) {
          py = r.bottom - pBot - barH;
        } else {
          py = pseudo === '::after' ? r.bottom - barH : r.top;
        }
        emitDividerLine(el, py, px1, px2, clip, scrollKey, false, r, false, true);
        emittedAny = true;
      }
      return emittedAny;
    }

    function isDescendantOf(el, ancestor) {
      if (!el || !ancestor) return false;
      if (el === ancestor) return true;
      if (isFn(ancestor.contains)) {
        try { return ancestor.contains(el); } catch {}
      }
      let cur = el.parentElement || el.parentNode || null;
      let hops = 0;
      while (cur && hops < 16) {
        if (cur === ancestor) return true;
        cur = cur.parentElement || cur.parentNode || null;
        hops += 1;
      }
      return false;
    }

    function inspectDividerElement(el, precomputedClipInfo = null, precomputedRect = null) {
      if (!el || inspectedDividerEls.has(el)) return false;
      inspectedDividerEls.add(el);
      const tag = el.tagName ? String(el.tagName).toUpperCase() : '';
      if (DIVIDER_SKIP_TAGS.has(tag)) return false;
      if (el === doc?.documentElement || el === doc?.body) return false;

      // Fast pure-JS self rejections BEFORE any ancestor clip walk or getComputedStyle!
      if (!precomputedClipInfo && isExcludedDividerNode(el)) return false;
      if (hasClassToken(el, 'right-sidebar-activity-strip')) return false;
      const inlineSt = el.style || null;
      if (inlineSt && (inlineSt.display === 'none' || inlineSt.visibility === 'hidden')) return false;

      const r = precomputedRect || getCachedRect(el);
      if (!r || r.width < MIN_DIVIDER_LEDGE_WIDTH) return false;
      if (r.bottom <= minDividerTopY || r.top >= statusBarY - 12 || r.right <= 4 || r.left >= vw - 4) return false;

      const roleAttr = isFn(el.getAttribute) ? String(el.getAttribute('role') || '').toLowerCase() : '';
      // RC-3: Exclude thin interactive navigation/tab strips (e.g. .right-sidebar-activity-strip, right-panel top tab strip)
      if ((roleAttr === 'tablist' || roleAttr === 'menubar' || roleAttr === 'toolbar') && r.height < 52) return false;
      if (r.top <= tabBarY + 8 && r.bottom <= tabBarY + 52 && rightSidebarEl && isDescendantOf(el, rightSidebarEl)) {
        return false;
      }

      const cs = getCachedStyle(el);

      // Defer ancestor clip walk & visibility checks until element actually has a candidate visual feature!
      let resolvedClipInfo = precomputedClipInfo;
      let clipChecked = false;
      let selfHiddenChecked = Boolean(precomputedClipInfo && precomputedClipInfo._selfChecked);
      const ensureVisibleClip = () => {
        if (!clipChecked) {
          clipChecked = true;
          if (!resolvedClipInfo) {
            resolvedClipInfo = getAncestorClipInfo(el, false);
            selfHiddenChecked = true;
          }
          if (resolvedClipInfo.excluded) return null;
          const cl = resolvedClipInfo.clip;
          if (cl.right - cl.left < MIN_DIVIDER_LEDGE_WIDTH || cl.bottom - cl.top < 8) return null;
          if (r.right <= cl.left || r.left >= cl.right || r.bottom <= cl.top || r.top >= cl.bottom) return null;
          if (!selfHiddenChecked) {
            selfHiddenChecked = true;
            if (isNodeVisiblyHidden(el, cs, true)) return null;
          }
        }
        if (!resolvedClipInfo || resolvedClipInfo.excluded) return null;
        const cl = resolvedClipInfo.clip;
        if (cl.right - cl.left < MIN_DIVIDER_LEDGE_WIDTH || cl.bottom - cl.top < 8) return null;
        if (r.right <= cl.left || r.left >= cl.right || r.bottom <= cl.top || r.top >= cl.bottom) return null;
        return resolvedClipInfo;
      };

      const isResizeHandle =
        isFn(el.hasAttribute) &&
        (el.hasAttribute('data-sidebar-bots-resize-handle') || el.hasAttribute('data-panel-resize-handle-id'));
      const isExplicitSep =
        tag === 'HR' ||
        roleAttr === 'separator' ||
        isResizeHandle;

      if (isExplicitSep) {
        const orient = extractAttr(el, ['aria-orientation', 'data-panel-group-direction']).toLowerCase();
        const isHorizSep =
          tag === 'HR' ||
          orient === 'horizontal' ||
          (r.width >= MIN_DIVIDER_LEDGE_WIDTH && r.height <= 20 && r.width / M.max(1, r.height) >= 3);
        if (isHorizSep) {
          const ci = ensureVisibleClip();
          if (!ci) return false;
          const sepHasTop = hasVisibleInlineOrComputedBorder('top', cs, inlineSt);
          const sepHasBot = hasVisibleInlineOrComputedBorder('bottom', cs, inlineSt);
          const sepBgAlpha = !sepHasTop && !sepHasBot && r.height <= 2.5 && cs && cs.backgroundColor ? parseCssColorAlpha(cs.backgroundColor) : 0;
          const isPaintedSep = tag === 'HR' || sepHasTop || sepHasBot || (r.height <= 2.5 && sepBgAlpha > 0.04);
          // RC-5: Center transparent/multi-px resize handles vertically instead of emitting top edge (-5px shift!)
          const sepY =
            isResizeHandle || (!isPaintedSep && r.height > 2.5)
              ? r.top + r.height * 0.5
              : sepHasBot && !sepHasTop
              ? r.bottom
              : r.top;
          emitDividerLine(el, sepY, r.left, r.right, ci.clip, ci.scrollKey, true, r, false, isPaintedSep);
        }
        return true;
      }

      const rawHasTopBorder = hasVisibleInlineOrComputedBorder('top', cs, inlineSt);
      const hasTopBorder = rawHasTopBorder && !(cs && isLowContrastBorder(cs.borderTopColor, el));

      // Lazy backgroundColor read: skip Blink style read on bordered cards & tall layout wrappers!
      let bgAlphaRead = false;
      let cachedBgAlpha = 0;
      const getBgAlpha = () => {
        if (!bgAlphaRead) {
          bgAlphaRead = true;
          cachedBgAlpha = cs && cs.backgroundColor ? parseCssColorAlpha(cs.backgroundColor) : 0;
        }
        return cachedBgAlpha;
      };

      // Recognize 1-2.5px Tailwind hairline divider bars (e.g. <div class="h-px bg-border">)
      if (!hasTopBorder && r.height >= 0.5 && r.height <= 2.5) {
        if (getBgAlpha() > 0.04 && !(cs && isLowContrastBorder(cs.backgroundColor, el.parentElement || el))) {
          const ci = ensureVisibleClip();
          if (!ci) return false;
          emitDividerLine(el, r.top, r.left, r.right, ci.clip, ci.scrollKey, true, r, false, true);
          return true;
        }
      }

      const cls = typeof el.className === 'string' ? el.className : '';
      // RC-9: Check ::after / ::before 1px dividers on targeted sticky/section headers
      const isStickyOrPseudoCandidate =
        tag === 'HEADER' ||
        (isFn(el.hasAttribute) &&
          (el.hasAttribute('data-bot-panel-sticky-header') || el.hasAttribute('data-worktree-sticky-header'))) ||
        (cls.length > 0 &&
          (cls.includes('after:h-px') ||
            cls.includes('after:bg-') ||
            cls.includes('before:h-px') ||
            cls.includes('before:bg-')));
      if (isStickyOrPseudoCandidate) {
        const ci = ensureVisibleClip();
        if (ci) inspectPseudoDivider(el, r, ci.clip, ci.scrollKey);
      }

      // RC-1: Remove blind [data-worktree-card-surface] & .right-sidebar-activity-strip from semantic cards;
      // require real painted visibility (visible border, bgAlpha >= 0.08, or visible box-shadow) before emitting any card top!
      const isSemanticCard =
        (cls.length > 0 &&
          (cls.includes('bg-chat-user-surface') ||
            cls.includes('native-chat-question-card-surface') ||
            cls.includes('bg-chat-code-surface') ||
            cls.includes('bots-onboarding-card'))) ||
        (isFn(el.hasAttribute) &&
          (el.hasAttribute('data-native-chat-tool-run-state') ||
            el.hasAttribute('data-native-chat-code-block') ||
            el.hasAttribute('data-worker-dock-chip') ||
            el.hasAttribute('data-item-card')));

      let emitTop = hasTopBorder;
      if (!emitTop && isSemanticCard && r.height >= 20) {
        emitTop = !cs ? true : getBgAlpha() >= 0.08 || hasVisibleShadowEdge(cs);
      }

      // RC-4: Never match focus-visible:ring-1 via substring; require real computed 1px box-shadow ring or rounded shadowed card with bgAlpha >= 0.12
      // Single cs.boxShadow read short-circuits both backgroundColor & borderTopLeftRadius when boxShadow === 'none'!
      if (!emitTop && !isSemanticCard && cs && tag !== 'BUTTON' && r.width >= 110 && r.width < vw * 0.78 && r.height >= 28 && r.height <= 280) {
        const shRaw = cs.boxShadow;
        if (shRaw && shRaw !== 'none') {
          if (hasVisibleBoxShadowRing(cs, shRaw)) {
            emitTop = true;
          } else if (getBgAlpha() >= 0.12) {
            const radPx = parseFloat(cs.borderTopLeftRadius) || 0;
            if (radPx >= 6 && hasVisibleShadowEdge(cs, shRaw)) emitTop = true;
          }
        }
      }

      if (emitTop) {
        const ci = ensureVisibleClip();
        if (!ci) return false;
        emitDividerLine(el, r.top, r.left, r.right, ci.clip, ci.scrollKey, false, r, false, true);
      }

      // RC-2: Never emit r.bottom on enclosed 4-sided cards/bubbles (mascots standing above r.bottom cover interior text!).
      // Lazy-read bottom & side borders ONLY when !hasTopBorder && !isSemanticCard && r.height >= 16!
      if (!hasTopBorder && !isSemanticCard && r.height >= 16) {
        const rawHasBotBorder = hasVisibleInlineOrComputedBorder('bottom', cs, inlineSt);
        if (rawHasBotBorder && !(cs && isLowContrastBorder(cs.borderBottomColor, el))) {
          const hasSideBorder =
            hasVisibleInlineOrComputedBorder('left', cs, inlineSt) ||
            hasVisibleInlineOrComputedBorder('right', cs, inlineSt);
          if (!hasSideBorder) {
            const ci = ensureVisibleClip();
            if (!ci) return false;
            emitDividerLine(el, r.bottom, r.left, r.right, ci.clip, ci.scrollKey, false, r, true, true);
          }
        }
      }
      return true;
    }

    // Resolve #root scan root once for both Pass A (O(1) cached live collections), clipCache pre-seeding, and Pass B (budgeted BFS)
    let scanRoot = null;
    if (isFn(doc?.getElementById)) {
      try {
        scanRoot = doc.getElementById('root');
      } catch {}
    }
    if (!scanRoot) scanRoot = safeQs(doc, '#root') || doc?.body || null;
    if (scanRoot && scanRoot.id === 'root') {
      clipCache.set(scanRoot, {
        clip: VIEWPORT_CLIP,
        rawClip: VIEWPORT_CLIP,
        childClip: VIEWPORT_CLIP,
        excluded: false,
        scrollKey: null,
        childScrollKey: null,
        stickyHeaders: EMPTY_STICKY,
        childStickyHeaders: EMPTY_STICKY,
        insideSticky: false,
        childInsideSticky: false,
        childClipReady: true,
        _selfChecked: true,
      });
    }

    // Pass A: Region-partitioned & round-robin interleaved semantic scan using O(1) Blink cached collections
    // (skip DIVIDER_SKIP_TAGS BEFORE counting budget so dense sidebars & inline spans NEVER starve center/right or Pass B!)
    const qsaStartMs = typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now();
    const zoneQueues = { center: [], right: [], left: [] };
    const semanticQueued = new Set();
    const enqueueSemanticEl = (el) => {
      if (!el || semanticQueued.has(el)) return;
      semanticQueued.add(el);
      if (isFn(el.hasAttribute)) {
        if (el.hasAttribute('data-window-controls') && !windowControlSeen.has(el)) {
          windowControlSeen.add(el);
          const wr = getCachedRect(el);
          if (wr && wr.width > 0 && wr.height > 0 && wr.top <= tabBarY + 24) {
            windowControlRects.push(wr);
          }
          return;
        }
        if (el.hasAttribute('data-bot-panel-sticky-header') || el.hasAttribute('data-worktree-sticky-header')) {
          knownStickyHeaderEls.push(el);
        }
      }
      const tag = el.tagName ? String(el.tagName).toUpperCase() : '';
      if (DIVIDER_SKIP_TAGS.has(tag)) return;
      if (leftSidebarEl && isDescendantOf(el, leftSidebarEl)) {
        zoneQueues.left.push(el);
      } else if (rightSidebarEl && isDescendantOf(el, rightSidebarEl)) {
        zoneQueues.right.push(el);
      } else {
        zoneQueues.center.push(el);
      }
    };

    const queryScope = scanRoot || doc;
    if (queryScope && isFn(queryScope.getElementsByClassName) && isFn(queryScope.getElementsByTagName)) {
      // Reuse splitDividerEls from Section 3.7 (0ms extra QSA!)
      for (let i = 0; i < splitDividerEls.length; i += 1) {
        enqueueSemanticEl(splitDividerEls[i]);
      }
      // O(1) cached live ClassCollections for Tailwind border, divide-y, pseudo-hairline & chat surface classes
      for (let ci = 0; ci < DIVIDER_SEMANTIC_CLASSES.length; ci += 1) {
        const clsName = DIVIDER_SEMANTIC_CLASSES[ci];
        const col = queryScope.getElementsByClassName(clsName);
        const isDivideYCol = clsName === 'divide-y';
        for (let i = 0; i < col.length; i += 1) {
          const el = col[i];
          const t = el?.tagName;
          if (t === 'SPAN' || t === 'BUTTON' || t === 'SVG' || t === 'PATH') continue;
          enqueueSemanticEl(el);
          if (isDivideYCol && el.children && el.children.length > 0) {
            const maxDirect = M.min(el.children.length, 24);
            for (let di = 0; di < maxDirect; di += 1) {
              const dch = el.children[di];
              const dt = dch?.tagName;
              if (!dch || dt === 'SPAN' || dt === 'BUTTON' || dt === 'SVG' || dt === 'PATH') continue;
              enqueueSemanticEl(dch);
            }
          }
        }
      }
      // O(1) cached live TagCollections for semantic divider tags
      for (let ti = 0; ti < DIVIDER_SEMANTIC_TAGS.length; ti += 1) {
        const col = queryScope.getElementsByTagName(DIVIDER_SEMANTIC_TAGS[ti]);
        for (let i = 0; i < col.length; i += 1) enqueueSemanticEl(col[i]);
      }
      // Compact 9-attribute QSA scoped to #root for Orca semantic markers without border classes
      const attrEls = safeQsa(queryScope, DIVIDER_DATA_ATTR_SEL);
      for (let i = 0; i < attrEls.length; i += 1) enqueueSemanticEl(attrEls[i]);
    } else {
      const semanticEls = safeQsa(doc, DIVIDER_SEMANTIC_SEL);
      for (let i = 0; i < semanticEls.length; i += 1) enqueueSemanticEl(semanticEls[i]);
    }
    const qsaMs = (typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now()) - qsaStartMs;

    const zoneHeads = { center: 0, right: 0, left: 0 };
    const zoneScanned = { center: 0, right: 0, left: 0 };
    const zoneScanCap = { center: 96, right: 64, left: 64 };
    const zoneSatBuckets = { center: 28, right: 16, left: 16 };
    const zoneOrder = ['center', 'right', 'left'];

    let dividerScannedNodes = 0;
    let passANodes = 0;
    let passBNodes = 0;
    let budgetExceeded = false;
    while (!budgetExceeded) {
      let advancedAny = false;
      for (let zi = 0; zi < zoneOrder.length; zi += 1) {
        const zk = zoneOrder[zi];
        const q = zoneQueues[zk];
        while (zoneHeads[zk] < q.length && inspectedDividerEls.has(q[zoneHeads[zk]])) {
          zoneHeads[zk] += 1;
        }
        if (zoneHeads[zk] >= q.length) continue;
        if (zoneScanned[zk] >= zoneScanCap[zk] || zoneVertBuckets[zk].size >= zoneSatBuckets[zk]) continue;
        const el = q[zoneHeads[zk]++];
        advancedAny = true;
        inspectDividerElement(el);
        zoneScanned[zk] += 1;
        dividerScannedNodes += 1;
        passANodes += 1;
        if (dividerScannedNodes >= minBudgetNodes && (dividerScannedNodes & 15) === 0) {
          const elapsed = (typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now()) - scanStartMs;
          if (elapsed >= scanBudgetMs) {
            budgetExceeded = true;
            break;
          }
        }
      }
      if (!advancedAny) break;
    }

    // Pass B: Deterministic budgeted BFS structural DOM walk so Left, Center, and Right UI panels (including custom-width borders) are scanned evenly!
    const PASS_B_MAX_VISITED = 56;
    const PASS_B_MAX_PASSTHROUGH = 128;
    let passBVisited = 0;
    let passBPassthrough = 0;
    if (!budgetExceeded && scanRoot && (scanRoot.children || scanRoot.childNodes)) {
      const rootClipBase = getAncestorClipInfo(scanRoot, true);
      const queue = [];
      const parentClipQueue = [];
      let qHead = 0;
      const rootKids = scanRoot.children || scanRoot.childNodes || [];
      for (let i = 0; i < rootKids.length; i += 1) {
        queue.push(rootKids[i]);
        parentClipQueue.push(rootClipBase);
      }
      while (qHead < queue.length && !budgetExceeded && passBVisited < PASS_B_MAX_VISITED) {
        const node = queue[qHead];
        const parentClipEntry = parentClipQueue[qHead] || rootClipBase;
        qHead += 1;
        if (!node || (node.nodeType !== undefined && node.nodeType !== 1)) continue;
        const tag = node.tagName ? String(node.tagName).toUpperCase() : '';
        if (DIVIDER_SKIP_TAGS.has(tag)) continue;

        // Zero-cost pass-through for pure Tailwind flex/layout wrappers (0 getBoundingClientRect, 0 getComputedStyle!),
        // EXCEPT direct children of Tailwind divide-y containers whose borders come from parent's .divide-y > * selector (P1-2)!
        if (!parentClipEntry.inDivideY && isPureTailwindLayoutWrapper(node)) {
          if (passBPassthrough < PASS_B_MAX_PASSTHROUGH) {
            passBPassthrough += 1;
            const wKids = node.children || [];
            for (let ki = 0; ki < wKids.length; ki += 1) {
              const ch = wKids[ki];
              if (!ch || (ch.nodeType !== undefined && ch.nodeType !== 1)) continue;
              const cTag = ch.tagName ? String(ch.tagName).toUpperCase() : '';
              if (DIVIDER_SKIP_TAGS.has(cTag)) continue;
              queue.push(ch);
              parentClipQueue.push(parentClipEntry);
            }
          }
          continue;
        }

        if (isExcludedDividerNode(node)) continue;
        // Fast inline style check before any getBoundingClientRect / getComputedStyle
        const inl = node.style;
        if (inl && (inl.display === 'none' || inl.visibility === 'hidden')) continue;

        passBVisited += 1;
        if (passBVisited >= 16 && (passBVisited & 15) === 0) {
          const elapsed = (typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now()) - scanStartMs;
          if (elapsed >= scanBudgetMs) {
            budgetExceeded = true;
            break;
          }
        }

        // Skip entire narrow/offscreen/scrolled-out subtrees BEFORE getComputedStyle or recursing into children!
        const r = getCachedRect(node);
        if (!r || r.width < MIN_DIVIDER_LEDGE_WIDTH) continue;
        const parentWalkClip = parentClipEntry.childClip || VIEWPORT_CLIP;
        if (r.right <= parentWalkClip.left || r.left >= parentWalkClip.right || r.bottom <= parentWalkClip.top || r.top >= parentWalkClip.bottom) {
          continue;
        }

        // Check whether node has any non-skip structural children before paying for overflow/childClip resolution!
        const kids = node.children || [];
        let hasStructChild = false;
        for (let ki = 0; ki < kids.length; ki += 1) {
          const ch = kids[ki];
          if (!ch || (ch.nodeType !== undefined && ch.nodeType !== 1)) continue;
          const cTag = ch.tagName ? String(ch.tagName).toUpperCase() : '';
          if (!DIVIDER_SKIP_TAGS.has(cTag)) {
            hasStructChild = true;
            break;
          }
        }

        if (!hasStructChild) {
          // Leaf node in Pass B: reuse parent's clip/scrollKey directly without allocating clipCache or reading overflowX/Y!
          if (!inspectedDividerEls.has(node)) {
            // Fast-skip anonymous unclassed compact text/flex filler rows (2.5px < h < 16px, no class/id/inline border),
            // except direct children of divide-y containers whose borders come from parent's CSS selector
            const isAnonCompactFiller =
              !parentClipEntry.inDivideY &&
              r.height > 2.5 &&
              r.height < 16 &&
              !node.id &&
              !(typeof node.className === 'string' && node.className.length > 0) &&
              !(inl && (inl.border || inl.borderTop || inl.borderTopWidth || inl.borderBottom || inl.borderBottomWidth));
            if (isAnonCompactFiller) {
              inspectedDividerEls.add(node);
              continue;
            }
            const pStickies = parentClipEntry.childStickyHeaders || EMPTY_STICKY;
            let leafClip = parentWalkClip;
            let leafScrollKey = parentClipEntry.childScrollKey;
            if (pStickies.length > 0) {
              let isSelfSticky = Boolean(parentClipEntry.childInsideSticky);
              if (!isSelfSticky) {
                for (let si = 0; si < pStickies.length; si += 1) {
                  if (pStickies[si].el === node) { isSelfSticky = true; break; }
                }
              }
              if (isSelfSticky) {
                leafScrollKey = null;
              } else {
                let maxStickyBottom = parentWalkClip.top;
                for (let si = 0; si < pStickies.length; si += 1) {
                  if (pStickies[si].bottom > maxStickyBottom) maxStickyBottom = pStickies[si].bottom;
                }
                if (maxStickyBottom > parentWalkClip.top) {
                  leafClip = { left: parentWalkClip.left, right: parentWalkClip.right, top: maxStickyBottom, bottom: parentWalkClip.bottom };
                }
              }
            }
            inspectDividerElement(node, { clip: leafClip, excluded: false, scrollKey: leafScrollKey, _selfChecked: false }, r);
            dividerScannedNodes += 1;
            passBNodes += 1;
          }
          continue;
        }

        const clipInfo = getAncestorClipInfo(node, true);
        if (clipInfo.excluded) continue;
        clipInfo._selfChecked = true;
        const walkClip = clipInfo.rawClip || clipInfo.clip;
        if (r.right <= walkClip.left || r.left >= walkClip.right || r.bottom <= walkClip.top || r.top >= walkClip.bottom) continue;

        if (!inspectedDividerEls.has(node)) {
          inspectDividerElement(node, clipInfo, r);
          dividerScannedNodes += 1;
          passBNodes += 1;
        }

        const nextWalkClip = clipInfo.childClip || walkClip;
        const childParentEntry = hasDivideYClass(node) ? { ...clipInfo, inDivideY: true } : clipInfo;
        // Bound dense overflow-clipped list fan-out in Pass B (e.g. 280+ transcript filler rows):
        // stop after 4 consecutive children strictly below clip.bottom OR after enqueueing 6 visible rows from a dense list!
        const isDenseList = kids.length > 24 && nextWalkClip.bottom < vh;
        let belowRun = 0;
        let pushedFromList = 0;
        for (let i = 0; i < kids.length; i += 1) {
          const ch = kids[i];
          if (!ch || (ch.nodeType !== undefined && ch.nodeType !== 1)) continue;
          const cTag = ch.tagName ? String(ch.tagName).toUpperCase() : '';
          if (DIVIDER_SKIP_TAGS.has(cTag)) continue;
          if (isDenseList) {
            if (pushedFromList >= 6) break;
            const cr = getCachedRect(ch);
            if (cr && cr.top >= nextWalkClip.bottom) {
              belowRun += 1;
              if (belowRun >= 4) break;
              continue;
            }
            belowRun = 0;
            pushedFromList += 1;
          }
          queue.push(ch);
          parentClipQueue.push(childParentEntry);
        }
      }
    }

    // Co-linear snapping & merging (|dy| <= 6px, horizontal gap <= 12px within same zone)
    // RC-5: Painted borders/hairlines ALWAYS beat invisible resize-handle hit-boxes on Y alignment!
    rawDividerCandidates.sort((a, b) => (a.zone < b.zone ? -1 : a.zone > b.zone ? 1 : a.y - b.y || a.x1 - b.x1));
    const mergedDividers = [];
    for (let i = 0; i < rawDividerCandidates.length; i += 1) {
      const cand = rawDividerCandidates[i];
      let merged = false;
      for (let j = mergedDividers.length - 1; j >= 0; j -= 1) {
        const prev = mergedDividers[j];
        if (prev.zone !== cand.zone) break;
        if (cand.y - prev.y > DIVIDER_VERTICAL_MERGE_TOL) break;
        if (cand.x1 <= prev.x2 + DIVIDER_HORIZONTAL_GAP_TOL && cand.x2 >= prev.x1 - DIVIDER_HORIZONTAL_GAP_TOL) {
          prev.x1 = M.min(prev.x1, cand.x1);
          prev.x2 = M.max(prev.x2, cand.x2);
          const candBeatsPrev =
            (cand.isPaintedLine && !prev.isPaintedLine) ||
            (cand.isPaintedLine === prev.isPaintedLine && cand.priority > prev.priority);
          if (candBeatsPrev) {
            prev.priority = M.max(prev.priority, cand.priority);
            prev.ledgeTag = cand.ledgeTag;
            prev.y = cand.y;
            prev.isPaintedLine = cand.isPaintedLine;
          } else if (cand.priority > prev.priority) {
            prev.priority = cand.priority;
          }
          if (!prev.scrollKey && cand.scrollKey) prev.scrollKey = cand.scrollKey;
          merged = true;
          break;
        }
      }
      if (!merged) {
        mergedDividers.push({ ...cand });
      }
    }

    // Filter out duplicates of built-in floors (statusBar, tabBar, composer, splitDivider) & enforce anti-clutter vertical spacing!
    const existingFloorsSnapshot = floors.slice();
    function conflictsWithAccepted(cand, acceptedList, minVertSpace) {
      for (let i = 0; i < acceptedList.length; i += 1) {
        const f = acceptedList[i];
        const dy = M.abs(f.y1 - cand.y);
        if (dy >= minVertSpace) continue;
        const ov = M.min(f.x2, cand.x2) - M.max(f.x1, cand.x1);
        const minW = M.max(1, M.min(f.x2 - f.x1, cand.x2 - cand.x1));
        if (ov >= M.min(44, minW * 0.32)) return true;
      }
      return false;
    }

    for (let i = 0; i < mergedDividers.length; i += 1) {
      const m = mergedDividers[i];
      const pad = m.inset || 2;
      if (m.x2 - m.x1 > MIN_DIVIDER_LEDGE_WIDTH + pad * 2) {
        m.x1 += pad;
        m.x2 -= pad;
      }
    }

    // Score by semantic priority + readable walkable width
    mergedDividers.sort((a, b) => {
      const scoreA = a.priority + M.min(0.22, (a.x2 - a.x1) / 1600);
      const scoreB = b.priority + M.min(0.22, (b.x2 - b.x1) / 1600);
      return scoreB - scoreA || a.y - b.y;
    });

    const maxNewDividers = M.max(0, MAX_TOTAL_FLOOR_LEDGES - floors.length);
    const zoneQuota = { left: 12, center: 24, right: 12 };
    const zoneAccepted = { left: 0, center: 0, right: 0 };
    const acceptedDividers = [];
    const overflowDividers = [];

    function computeDividerRoamWeight(cand) {
      if (cand.y < SHALLOW_TOP_FLOOR_Y) return 0;
      // RC-13: Center workspace cards/dividers naturally balance higher than narrow sidebar dividers
      if (cand.zone === 'center') {
        const w = cand.x2 - cand.x1;
        return w >= 360 ? 0.98 : 0.88;
      }
      return 0.42;
    }

    for (let i = 0; i < mergedDividers.length; i += 1) {
      const cand = mergedDividers[i];
      if (cand.x2 - cand.x1 < MIN_DIVIDER_LEDGE_WIDTH) continue;
      if (conflictsWithAccepted(cand, existingFloorsSnapshot, 18)) continue;
      if (conflictsWithAccepted(cand, acceptedDividers, DIVIDER_MIN_VERTICAL_SPACING)) continue;

      if (zoneAccepted[cand.zone] < zoneQuota[cand.zone] && acceptedDividers.length < maxNewDividers) {
        const id = `floor:divider-${cand.zone}-${cand.ledgeTag}-${acceptedDividers.length}`;
        const df = makeFloor(id, 'uiDivider', cand.x1, cand.x2, cand.y, {
          priority: cand.priority,
          ledgeTag: cand.ledgeTag,
          zone: cand.zone,
          scrollKey: cand.scrollKey,
          roamWeight: computeDividerRoamWeight(cand),
        });
        acceptedDividers.push(df);
        zoneAccepted[cand.zone] += 1;
      } else {
        overflowDividers.push(cand);
      }
    }

    // Fill any remaining budget up to MAX_TOTAL_FLOOR_LEDGES cleanly
    for (let i = 0; i < overflowDividers.length && acceptedDividers.length < maxNewDividers; i += 1) {
      const cand = overflowDividers[i];
      if (conflictsWithAccepted(cand, existingFloorsSnapshot, 18)) continue;
      if (conflictsWithAccepted(cand, acceptedDividers, DIVIDER_MIN_VERTICAL_SPACING)) continue;
      const id = `floor:divider-${cand.zone}-${cand.ledgeTag}-${acceptedDividers.length}`;
      const df = makeFloor(id, 'uiDivider', cand.x1, cand.x2, cand.y, {
        priority: cand.priority,
        ledgeTag: cand.ledgeTag,
        zone: cand.zone,
        scrollKey: cand.scrollKey,
        roamWeight: computeDividerRoamWeight(cand),
      });
      acceptedDividers.push(df);
      zoneAccepted[cand.zone] += 1;
    }

    // Tag zones on built-in floors too for uniform inspection (RC-13: center-spanning statusBar stays zone:'center')
    for (let i = 0; i < floors.length; i += 1) {
      const f = floors[i];
      if (f.role === 'composer' && f.pane === 'rightPanel') {
        f.zone = 'right';
      } else if (f.role === 'statusBar' && hasRightSidebar && f.x1 < rightInnerX - 24 && f.x2 > rightInnerX + 24) {
        f.zone = 'center';
      } else {
        f.zone = classifyDividerZone(f.x1, f.x2);
      }
    }

    for (let i = 0; i < acceptedDividers.length; i += 1) {
      floors.push(acceptedDividers[i]);
    }
    const dividerScanMs =
      (typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now()) - scanStartMs;

    // --- 3.8 Home Portals (Left Sidebar Project/Worktree/Bot Rows with Scroll-Viewport Guard -> Top Tab Fallback -> Left Edge Fallback) ---
    if (leftSidebarEl && !leftSidebarCollapsed) {
      const vpEl =
        safeQs(leftSidebarEl, '[data-sidebar-content-viewport]') ||
        safeQs(leftSidebarEl, '[data-worktree-sidebar]') ||
        safeQs(leftSidebarEl, '[data-bot-sidebar-list]') ||
        leftSidebarEl;
      const vpRect = readRect(vpEl, vw, vh) || leftSidebarRect;
      const vpTop = vpRect ? M.max(tabBarY + 12, M.round(vpRect.top) + 12) : tabBarY + 14;
      const vpBot = vpRect ? M.min(statusBarY - 12, M.round(vpRect.bottom) - 12) : statusBarY - 14;

      const rows = safeQsa(leftSidebarEl, SIDEBAR_PROJECT_ROW_SEL);
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        const r = readRect(row, vw, vh);
        if (!r || r.width < 20 || r.height < 10) continue;
        // Scroll-Viewport Visibility Guard: skip rows scrolled completely outside visible sidebar viewport
        if (vpRect && (r.bottom <= vpRect.top + 2 || r.top >= vpRect.bottom - 2)) continue;
        const rowKeys = [];
        const keyAttrs = [
          'data-project-key',
          'data-bot-sidebar-chat',
          'data-worktree-id',
          'data-repo-header-id',
          'data-project-group-header-id',
          'data-bot-sidebar-line',
          'data-project-id',
          'data-workspace-id',
          'data-repo-id',
          'data-sidebar-project-key',
          'data-worktree-path',
        ];
        for (let kIdx = 0; kIdx < keyAttrs.length; kIdx += 1) {
          const val = extractAttr(row, [keyAttrs[kIdx]]);
          if (val && !rowKeys.includes(val)) rowKeys.push(val);
        }
        if (rowKeys.length === 0) {
          const txt = String(row.textContent || '').trim();
          if (txt) rowKeys.push(txt);
        }
        if (rowKeys.length === 0) continue;
        const py = clamp(M.round(r.top + r.height / 2), M.min(vpTop, vpBot), M.max(vpTop, vpBot));
        const portalObj = {
          projectKey: rowKeys[0],
          x: leftInnerX,
          y: py,
          edge: 'left',
          rect: { x: r.left, y: r.top, width: r.width, height: r.height },
          fallback: false,
        };
        for (let kIdx = 0; kIdx < rowKeys.length; kIdx += 1) {
          if (!portals.has(rowKeys[kIdx])) {
            portals.set(rowKeys[kIdx], portalObj);
          }
        }
      }
    }

    // Collect top tab anchors & fallback portals
    const tabContainer = tabBarEl || doc;
    let activeTabAnchor = null;
    const tabs = safeQsa(tabContainer, TAB_ITEM_SEL);
    for (let i = 0; i < tabs.length; i += 1) {
      const tab = tabs[i];
      if (isInsideFloatingPanel(tab) || isInertOrHiddenFloating(tab)) continue;
      // v1.4.294 puts data-worktree-id on the tab-strip & tab-body containers themselves; never treat a container as a tab item
      if (
        tab === tabBarEl ||
        (isFn(tab.hasAttribute) &&
          (tab.hasAttribute('data-tab-group-strip-id') || tab.hasAttribute('data-tab-group-body-id')))
      ) {
        continue;
      }
      const r = readRect(tab, vw, vh);
      if (!r || r.bottom > tabBarY + 24 || r.width < 20) continue;
      const key =
        extractAttr(tab, ['data-project-key', 'data-worktree-id', 'data-session-id', 'data-tab-id']) ||
        String(tab.textContent || '').trim() ||
        `tab-${i}`;
      const tx = clamp(M.round(r.left + r.width / 2), 20, vw - 20);
      const ty = tabBarY;
      const tabPortal = {
        projectKey: key,
        x: tx,
        y: ty,
        edge: 'top',
        rect: { x: r.left, y: r.top, width: r.width, height: r.height },
        fallback: leftSidebarCollapsed,
      };
      tabPortals.push(tabPortal);
      tabAnchors.set(key, tabPortal);
      const isSelected =
        extractAttr(tab, ['aria-selected', 'data-active']) === 'true' ||
        String(tab.className || '').includes('tab-active');
      if (isSelected && !activeTabAnchor) activeTabAnchor = tabPortal;
      if (leftSidebarCollapsed || !portals.has(key)) {
        portals.set(key, tabPortal);
      }
    }

    // Ultimate viewport left-edge default portal
    const defaultPortalY = clamp(M.round(tabBarY + (statusBarY - tabBarY) * 0.32), tabBarY + 24, statusBarY - 24);
    const defaultPortal = leftSidebarCollapsed && tabPortals.length > 0
      ? { ...tabPortals[0], fallback: true }
      : {
          projectKey: '__default__',
          x: leftSidebarRect ? leftInnerX : 2,
          y: defaultPortalY,
          edge: 'left',
          rect: { x: 0, y: defaultPortalY - 16, width: leftSidebarRect ? leftInnerX : 12, height: 32 },
          fallback: true,
        };
    if (!portals.has('__default__')) {
      portals.set('__default__', defaultPortal);
    }

    // --- 3.9 No-Block Exclusion Rects (Modals, Buttons, Active Caret) ---
    for (const el of safeQsa(doc, MODAL_EXCLUSION_SEL)) {
      if (isInertOrHiddenFloating(el)) continue;
      const r = readRect(el, vw, vh);
      if (r && r.width >= 30 && r.height >= 24) {
        exclusions.push({ kind: 'modal', rect: { x: r.left, y: r.top, width: r.width, height: r.height } });
      }
    }

    // Built-in Orca PetOverlay exclusion (avoid colliding with Orca's native pet if user enabled both — supports DetectedSpriteFrame <canvas>, <img>, <svg>, and manifest SpriteFrame background-image div; skips hidden/0x0/full-viewport overlays)
    const petWin = doc?.defaultView || (typeof window !== 'undefined' ? window : null);
    const isPetElHidden = (node) => {
      if (!node) return true;
      try {
        const inline = node.style;
        if (inline) {
          if (inline.display === 'none' || inline.visibility === 'hidden') return true;
          const iop = parseFloat(inline.opacity);
          if (isFin(iop) && iop <= 0.05) return true;
        }
        if (petWin && isFn(petWin.getComputedStyle)) {
          const cs = petWin.getComputedStyle(node);
          if (cs) {
            if (cs.display === 'none' || cs.visibility === 'hidden') return true;
            const cop = parseFloat(cs.opacity);
            if (isFin(cop) && cop <= 0.05) return true;
          }
        }
      } catch {}
      return false;
    };
    for (const el of safeQsa(doc, 'div[aria-hidden="true"].fixed.z-40.pointer-events-none')) {
      if (!el || el.id === 'orca-prism-mascot-host' || el.id === 'orca-prism-bg-root') continue;
      if (isPetElHidden(el)) continue;
      const r = readRect(el, vw, vh);
      if (!r || r.width < 16 || r.height < 16 || r.width > vw * 0.45 || r.height > vh * 0.45) continue;
      const visualChildren = safeQsa(el, 'canvas, img, svg, [style*="background-image"]');
      let hasVisibleVisualChild = false;
      for (const ch of visualChildren) {
        if (!ch || isPetElHidden(ch)) continue;
        if (isFn(ch.getBoundingClientRect)) {
          const cr = readRect(ch, vw, vh);
          if (cr && cr.width > 0 && cr.height > 0) {
            hasVisibleVisualChild = true;
            break;
          }
        } else {
          hasVisibleVisualChild = true;
          break;
        }
      }
      if (hasVisibleVisualChild) {
        exclusions.push({ kind: 'modal', rect: { x: r.left, y: r.top, width: r.width, height: r.height } });
      }
    }

    const excludedButtonsSeen = new Set();
    const recordButtonExclusion = (el) => {
      if (!el || excludedButtonsSeen.has(el)) return;
      excludedButtonsSeen.add(el);
      if (isInsideFloatingPanel(el) || isInertOrHiddenFloating(el)) return;
      const r = getCachedRect(el);
      if (r && r.width >= 10 && r.height >= 10) {
        exclusions.push({ kind: 'button', rect: { x: r.left, y: r.top, width: r.width, height: r.height } });
      }
    };
    if (composerDockEls.length > 0 && isFn(doc?.getElementsByTagName)) {
      for (let ci = 0; ci < composerDockEls.length; ci += 1) {
        const dockEl = composerDockEls[ci];
        if (isFn(dockEl.getElementsByTagName)) {
          const btns = dockEl.getElementsByTagName('button');
          for (let bi = 0; bi < btns.length; bi += 1) recordButtonExclusion(btns[bi]);
        } else {
          for (const b of safeQsa(dockEl, 'button')) recordButtonExclusion(b);
        }
      }
      for (const el of safeQsa(scanRoot || doc, DIRECT_BUTTON_EXCLUSION_SEL)) {
        recordButtonExclusion(el);
      }
    } else {
      for (const el of safeQsa(doc, BUTTON_EXCLUSION_SEL)) {
        recordButtonExclusion(el);
      }
    }

    // Active text caret proximity exclusion
    try {
      const activeEl = doc?.activeElement || null;
      const isEditable =
        activeEl &&
        (activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'INPUT' ||
          extractAttr(activeEl, ['contenteditable']) === 'true' ||
          Boolean(extractAttr(activeEl, ['data-native-chat-prompt-editor'])));
      if (isEditable) {
        let caretRect = null;
        const sel = isFn(doc?.getSelection) ? doc.getSelection() : null;
        if (sel && sel.rangeCount > 0 && isFn(sel.getRangeAt)) {
          const range = sel.getRangeAt(0);
          if (range && isFn(range.getBoundingClientRect)) {
            const cr = range.getBoundingClientRect();
            if (cr && isFin(cr.left) && isFin(cr.top) && (cr.width > 0 || cr.height > 0)) {
              caretRect = {
                x: clamp(cr.left - 24, 0, vw),
                y: clamp(cr.top - 24, 0, vh),
                width: M.max(48, (cr.width || 2) + 48),
                height: M.max(48, (cr.height || 18) + 48),
              };
            }
          }
        }
        if (!caretRect) {
          const ar = readRect(activeEl, vw, vh);
          if (ar) {
            caretRect = {
              x: ar.left,
              y: M.max(0, ar.top - 16),
              width: M.min(ar.width, 160),
              height: M.min(ar.height + 32, 80),
            };
          }
        }
        if (caretRect) {
          exclusions.push({ kind: 'caret', rect: caretRect });
        }
      }
    } catch {}

    const surfaces = [...floors, ...walls];
    const surfaceById = new Map();
    for (let i = 0; i < surfaces.length; i += 1) {
      surfaceById.set(surfaces[i].id, surfaces[i]);
    }
    const floorsByY = floors.slice().sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1);

    return {
      viewport: { width: vw, height: vh, dpr },
      floors,
      floorsByY,
      walls,
      surfaces,
      surfaceById,
      portals,
      tabPortals,
      exclusions,
      securityChromeRects,
      leftSidebarRect,
      leftSidebarCollapsed,
      rightSidebarRect,
      statusBarY,
      tabBarY,
      scrollOffsets,
      scrollContainerByKey,
      scrollKeyByEl,
      dividerScanStats: {
        scannedNodes: dividerScannedNodes,
        passANodes,
        passBNodes,
        qsaMs: +qsaMs.toFixed(3),
        scanMs: +dividerScanMs.toFixed(3),
        budgetMs: scanBudgetMs,
        budgetExceeded,
        dividerCount: acceptedDividers.length,
        totalFloors: floors.length,
        zones: zoneAccepted,
      },
      anchors: {
        composerCenter: composerCenter || { x: M.round((leftInnerX + rightInnerX) / 2), y: statusBarY },
        activeTab: activeTabAnchor || tabPortals[0] || { x: M.round((leftInnerX + rightInnerX) / 2), y: tabBarY },
        tabs: tabAnchors,
        statusBarY,
        tabBarY,
        leftBorderX: leftInnerX,
        rightBorderX: rightInnerX,
      },
    };
  }

  function computeHeadroomAbove(terrain, x, y, excludeSurfaceId = null) {
    const px = Number(x) || 0;
    const py = Number(y) || 0;
    const list = Array.isArray(terrain?.floorsByY)
      ? terrain.floorsByY
      : Array.isArray(terrain?.floors)
      ? terrain.floors
      : [];
    let ceilingY = 0;
    // Binary search upper bound for y1 < py - 4 when sorted by y1
    let hi = list.length;
    if (Array.isArray(terrain?.floorsByY) && list.length > 8) {
      let lo = 0;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (list[mid].y1 < py - 4) lo = mid + 1;
        else hi = mid;
      }
      hi = lo;
    }
    for (let i = hi - 1; i >= 0; i -= 1) {
      const f = list[i];
      if (!f || f.id === excludeSurfaceId) continue;
      if (f.y1 >= py - 4) continue;
      if (px >= f.x1 - 14 && px <= f.x2 + 14) {
        if (f.y1 > ceilingY) ceilingY = f.y1;
        if (Array.isArray(terrain?.floorsByY)) break;
      }
    }
    return M.max(0, py - ceilingY);
  }

  function resolveHomePortal(terrain, projectKey, opts = {}) {
    if (!terrain || !terrain.portals) {
      return {
        projectKey: projectKey || '__default__',
        x: 2,
        y: 260,
        edge: 'left',
        rect: { x: 0, y: 244, width: 12, height: 32 },
        fallback: true,
      };
    }

    const key = String(projectKey || '').trim();
    if (key && terrain.portals.has(key)) {
      return terrain.portals.get(key);
    }

    // Case-insensitive or basename lookup
    if (key) {
      const lower = key.toLowerCase();
      const base = lower.split(/[\\/]/).filter(Boolean).pop() || lower;
      for (const [k, portal] of terrain.portals.entries()) {
        if (k === '__default__') continue;
        const kl = k.toLowerCase();
        if (kl === lower || kl.endsWith('/' + base) || kl.endsWith('\\' + base)) {
          return portal;
        }
      }
    }

    const tabKey = String(opts.tabKey || '').trim();
    if (tabKey && terrain.portals.has(tabKey)) {
      return terrain.portals.get(tabKey);
    }

    if (terrain.leftSidebarCollapsed && terrain.tabPortals && terrain.tabPortals.length > 0) {
      const idx = hashString(key || opts.sessionId || 'tab') % terrain.tabPortals.length;
      return { ...terrain.tabPortals[idx], fallback: true };
    }

    if (terrain.leftSidebarRect && !terrain.leftSidebarCollapsed) {
      const yMin = terrain.tabBarY + 36;
      const yMax = M.max(yMin + 20, terrain.statusBarY - 36);
      const frac = ((hashString(key || opts.sessionId || 'proj') % 1000) / 1000) * 0.72 + 0.12;
      const py = M.round(yMin + (yMax - yMin) * frac);
      return {
        projectKey: key || '__default__',
        x: M.round(terrain.leftSidebarRect.right),
        y: py,
        edge: 'left',
        rect: { x: terrain.leftSidebarRect.left, y: py - 16, width: terrain.leftSidebarRect.width, height: 32 },
        fallback: true,
      };
    }

    // Ultimate viewport left-edge fallback
    const yMin = (terrain.tabBarY || 38) + 36;
    const yMax = M.max(yMin + 20, (terrain.statusBarY || 976) - 36);
    const frac = ((hashString(key || opts.sessionId || 'edge') % 1000) / 1000) * 0.7 + 0.15;
    const py = M.round(yMin + (yMax - yMin) * frac);
    return {
      projectKey: key || '__default__',
      x: 2,
      y: py,
      edge: 'left',
      rect: { x: 0, y: py - 16, width: 12, height: 32 },
      fallback: true,
    };
  }

  // ============================================================================
  // 4. Pointer Avoidance (Automatic 40px Sidestep Around Overlapped Buttons)
  // ============================================================================

  function computePointerSidestep(petPos, pointerPos, exclusions = [], opts = {}) {
    const none = {
      shouldSidestep: false,
      dx: 0,
      dy: 0,
      targetX: petPos?.x ?? 0,
      targetY: petPos?.y ?? 0,
      distance: 0,
      reason: null,
    };
    if (!petPos || !pointerPos || !isFin(pointerPos.x) || !isFin(pointerPos.y)) return none;
    const sidestepPx = M.max(40, Number(opts.sidestepDistance) || 40);
    const approachRadius = Number(opts.approachRadius) || 64;
    const petHalfW = (Number(opts.bodyWidth) || 46) * 0.5;
    const petHalfH = (Number(opts.bodyHeight) || 42) * 0.5;
    const surface = opts.surface || null;
    const vw = Number(opts.viewport?.width) || 1600;
    const vh = Number(opts.viewport?.height) || 1000;

    for (let i = 0; i < exclusions.length; i += 1) {
      const ex = exclusions[i];
      if (!ex || !ex.rect) continue;
      if (ex.kind !== 'button' && ex.kind !== 'caret') continue;
      const r = ex.rect;
      const overlapsPet = rectContainsPoint(r, petPos.x, petPos.y, M.max(petHalfW * 0.65, 16));
      if (!overlapsPet) continue;

      const rcx = r.x + r.width * 0.5;
      const rcy = r.y + r.height * 0.5;
      const ptrNearBtn =
        rectContainsPoint(r, pointerPos.x, pointerPos.y, approachRadius) ||
        M.hypot(pointerPos.x - petPos.x, pointerPos.y - petPos.y) <= approachRadius;
      if (!ptrNearBtn) continue;

      // Choose direction away from both button center and pointer along pet's active surface
      let dx = 0;
      let dy = 0;
      if (!surface || surface.kind === 'floor') {
        const awaySign = petPos.x >= pointerPos.x ? (petPos.x >= rcx ? 1 : -1) : -1;
        const dir = awaySign === 0 ? 1 : awaySign;
        const minX = surface ? surface.x1 + 12 : 16;
        const maxX = surface ? surface.x2 - 12 : vw - 16;
        let candX = petPos.x + dir * sidestepPx;
        if (candX < minX || candX > maxX) {
          candX = clamp(petPos.x - dir * sidestepPx, minX, maxX);
        }
        dx = candX - petPos.x;
        // Guarantee at least sidestepPx if surface space allows
        if (M.abs(dx) < sidestepPx && maxX - minX >= sidestepPx) {
          const alt = clamp(petPos.x + (dx >= 0 ? -sidestepPx : sidestepPx), minX, maxX);
          if (M.abs(alt - petPos.x) > M.abs(dx)) dx = alt - petPos.x;
        }
      } else if (surface.kind === 'wall') {
        const dir = petPos.y >= pointerPos.y ? 1 : -1;
        const minY = surface.y1 + 12;
        const maxY = surface.y2 - 12;
        let candY = petPos.y + dir * sidestepPx;
        if (candY < minY || candY > maxY) {
          candY = clamp(petPos.y - dir * sidestepPx, minY, maxY);
        }
        dy = candY - petPos.y;
      } else {
        // Free-flight (pi): step away radially by sidestepPx
        let vx = petPos.x - pointerPos.x;
        let vy = petPos.y - pointerPos.y;
        const len = M.hypot(vx, vy);
        if (len < 1e-3) { vx = 1; vy = -0.4; }
        else { vx /= len; vy /= len; }
        const candX = clamp(petPos.x + vx * sidestepPx, 20, vw - 20);
        const candY = clamp(petPos.y + vy * sidestepPx, 20, vh - 20);
        dx = candX - petPos.x;
        dy = candY - petPos.y;
      }

      const dist = M.hypot(dx, dy);
      return {
        shouldSidestep: true,
        dx,
        dy,
        targetX: petPos.x + dx,
        targetY: petPos.y + dy,
        distance: dist,
        reason: ex.kind,
      };
    }

    return none;
  }

  // ============================================================================
  // 5. Connected Graph Pathfinder (Aerial Bezier + Terrestrial Dijkstra)
  // ============================================================================

  function createJumpMeta(p1, p2, profile, isDrop = false) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const span = M.hypot(dx, dy);
    const g = M.max(180, Number(profile?.gravity) || 520);

    if (isDrop) {
      const dropH = M.max(12, dy);
      const duration = clamp(M.sqrt((2 * dropH) / g), 0.16, 1.25);
      return {
        isDrop: true,
        dx,
        dy,
        span,
        gravity: g,
        vy0: (dy - 0.5 * g * duration * duration) / duration,
        peakHeight: 0,
        duration,
      };
    }

    // Parabolic jump hitting exact endpoint p2 = (p1.x + dx, p1.y + dy)
    const rise = M.max(0, -dy);
    const baseVy = M.abs(Number(profile?.jumpVelocity) || 200);
    // Ensure apex clears destination height by at least 22px
    const minVyForRise = rise > 0 ? M.sqrt(2 * g * (rise + 22)) : baseVy * 0.55;
    const maxVyCap = M.max(460, minVyForRise + 10);
    const scaledVy = clamp(
      M.max(minVyForRise, baseVy * clamp(0.65 + (span / M.max(60, profile?.jumpMaxSpan || 120)) * 0.4, 0.65, 1.15)),
      110,
      maxVyCap
    );
    const vy0 = -scaledVy;
    // Solve 0.5*g*t^2 + vy0*t - dy = 0 -> positive root
    const disc = M.max(0, vy0 * vy0 + 2 * g * dy);
    const duration = clamp((-vy0 + M.sqrt(disc)) / g, 0.22, 1.35);
    // Re-solve exact vy0 for clamped duration so endpoint match is 100% exact
    const exactVy0 = (dy - 0.5 * g * duration * duration) / duration;
    const peakHeight = exactVy0 < 0 ? (exactVy0 * exactVy0) / (2 * g) : 0;

    return {
      isDrop: false,
      dx,
      dy,
      span,
      gravity: g,
      vy0: exactVy0,
      peakHeight,
      duration,
    };
  }

  function findNearestSurface(terrain, pt, opts = {}) {
    if (!terrain || !Array.isArray(terrain.surfaces) || terrain.surfaces.length === 0) return null;
    const allowWalls = opts.allowWalls !== false;
    const allowFloors = opts.allowFloors !== false;
    const preferSurfaceId = opts.surfaceId || null;
    const includeShallowTop = Boolean(opts.includeShallowTop);
    const hasSafeFloor = Array.isArray(terrain.floors) && terrain.floors.some((f) => f && !isShallowTopFloor(f));

    if (preferSurfaceId && terrain.surfaceById?.has(preferSurfaceId)) {
      const s = terrain.surfaceById.get(preferSurfaceId);
      const ok =
        ((s.kind === 'floor' && allowFloors) || (s.kind === 'wall' && allowWalls)) &&
        (includeShallowTop || !hasSafeFloor || !isShallowTopFloor(s));
      if (ok) {
        const proj = projectPointToSurface(pt, s);
        if (proj.dist <= (opts.stickyTolerance ?? 36)) {
          return { surface: s, x: proj.x, y: proj.y, dist: proj.dist };
        }
      }
    }

    let best = null;
    for (let i = 0; i < terrain.surfaces.length; i += 1) {
      const s = terrain.surfaces[i];
      if (s.kind === 'floor' && !allowFloors) continue;
      if (s.kind === 'wall' && !allowWalls) continue;
      if (!includeShallowTop && hasSafeFloor && isShallowTopFloor(s)) continue;
      const proj = projectPointToSurface(pt, s);
      if (!best || proj.dist < best.dist) {
        best = { surface: s, x: proj.x, y: proj.y, dist: proj.dist };
      }
    }
    return best;
  }

  function getAerialWorkspaceMinX(terrain) {
    const sidebarRightX = Number(
      terrain?.anchors?.leftBorderX ??
      (terrain?.leftSidebarRect ? M.round(terrain.leftSidebarRect.right) : 0)
    ) || 0;
    const vw = terrain?.viewport?.width || 1600;
    const rawMinX = sidebarRightX > 40 ? M.max(40, sidebarRightX + 32) : 40;
    return M.min(rawMinX, M.max(40, vw - 40));
  }

  function computeAerialBezierRoute(terrain, fromPt, toPt, species, mode) {
    const vw = terrain?.viewport?.width || 1600;
    const vh = terrain?.viewport?.height || 1000;
    const modals = (terrain?.exclusions || []).filter((e) => e.kind === 'modal' && e.rect);
    const constrainLeft = mode !== 'homing' && mode !== 'spawn' && mode !== 'drag' && mode !== 'bypass';
    const minAirX = constrainLeft ? getAerialWorkspaceMinX(terrain) : 4;

    const destSurf = toPt && toPt.surfaceId ? terrain?.surfaceById?.get(toPt.surfaceId) || null : null;
    const landingFloor = destSurf && destSurf.kind === 'floor' ? destSurf : null;
    const isFloorLanding = Boolean(landingFloor || (toPt && toPt.surfaceKind === 'floor' && toPt.surfaceId));
    const endPad = landingFloor ? M.min(18, M.max(4, landingFloor.length * 0.15)) : 4;
    const endX = landingFloor
      ? clamp(toPt.x, M.max(landingFloor.x1 + endPad, constrainLeft ? M.min(minAirX, landingFloor.x2 - endPad) : landingFloor.x1 + endPad), landingFloor.x2 - endPad)
      : clamp(toPt.x, minAirX, vw - 4);
    const endY = landingFloor ? landingFloor.y1 : clamp(toPt.y, 4, vh - 4);
    const endSurfaceId = landingFloor ? landingFloor.id : isFloorLanding ? toPt.surfaceId : null;
    const endSurfaceKind = isFloorLanding ? 'floor' : 'air';

    const dx = endX - fromPt.x;
    const dy = endY - fromPt.y;
    const dist = M.hypot(dx, dy);

    if (dist < 4) {
      const sameFloorStart = Boolean(isFloorLanding && fromPt.surfaceId && fromPt.surfaceId === endSurfaceId);
      return {
        species,
        mode,
        reachable: true,
        isAerial: true,
        totalDistance: dist,
        waypoints: [
          {
            x: fromPt.x,
            y: fromPt.y,
            surfaceId: sameFloorStart ? endSurfaceId : null,
            surfaceKind: sameFloorStart ? 'floor' : 'air',
            edgeType: 'start',
          },
          { x: endX, y: endY, surfaceId: endSurfaceId, surfaceKind: endSurfaceKind, edgeType: 'fly' },
        ],
      };
    }

    // Default avian swoop control point (Stage 13: gentle curved descent on floor landings, never a steep vertical plunge!)
    const lift = isFloorLanding ? clamp(dist * 0.16, 18, 72) : clamp(dist * 0.22, 24, 110);
    let cpx = clamp((fromPt.x + endX) * 0.5, minAirX, vw - 20);
    let cpy;
    if (isFloorLanding && fromPt.y < endY) {
      // Gentle monotonic diagonal glide slope down to the perch (zero upward-then-plunge spike!)
      if (dy > 40 && M.abs(dx) < dy * 0.55) {
        const wsMid = (minAirX + (vw - 24)) * 0.5;
        const sideSign = fromPt.x <= wsMid ? 1 : -1;
        const lateralSweep = clamp(dy * 0.35, 36, 120);
        cpx = clamp((fromPt.x + endX) * 0.5 + sideSign * lateralSweep, minAirX, vw - 20);
      }
      cpy = clamp(fromPt.y + dy * 0.32, 22, M.max(22, endY - 14));
    } else if (isFloorLanding) {
      cpy = clamp(M.min(fromPt.y, endY) - lift, 22, M.max(22, endY - 14));
    } else {
      cpy = clamp((fromPt.y + endY) * 0.5 - lift, 22, vh - 28);
    }

    // Check if chord or curve hits any modal; deflect smoothly around blocking modal
    for (let i = 0; i < modals.length; i += 1) {
      const r = modals[i].rect;
      const pad = 26;
      const hitsChord = segmentIntersectsRect(fromPt.x, fromPt.y, endX, endY, r, pad);
      const hitsCtrl = rectContainsPoint(r, cpx, cpy, pad);
      if (!hitsChord && !hitsCtrl) continue;

      const candidates = [
        { x: clamp(r.x + r.width * 0.5, minAirX, vw - 20), y: clamp(r.y - pad - 24, 20, vh - 24) },
        { x: clamp(r.x + r.width * 0.5, minAirX, vw - 20), y: clamp(r.y + r.height + pad + 24, 20, vh - 24) },
        { x: clamp(r.x - pad - 24, minAirX, vw - 20), y: r.y + r.height * 0.5 },
        { x: clamp(r.x + r.width + pad + 24, minAirX, vw - 20), y: r.y + r.height * 0.5 },
      ];
      let bestCand = candidates[0];
      let bestScore = Infinity;
      for (let c = 0; c < candidates.length; c += 1) {
        const pt = candidates[c];
        if (rectContainsPoint(r, pt.x, pt.y, 8)) continue;
        const sc = distPt(fromPt, pt) + distPt(pt, { x: endX, y: endY });
        if (sc < bestScore) {
          bestScore = sc;
          bestCand = pt;
        }
      }
      // Pull quadratic control point past bestCand so curve midpoint clears the modal
      cpx = clamp(2 * bestCand.x - 0.5 * (fromPt.x + endX), minAirX, vw - 20);
      cpy = clamp(2 * bestCand.y - 0.5 * (fromPt.y + endY), 20, vh - 20);
    }

    if (isFloorLanding && fromPt.y <= endY + 2) {
      // Keep flare strictly above floor so Pi never dips below floor.y1 during descent
      cpy = M.min(cpy, M.max(22, endY - 12));
    }

    const segments = clamp(M.ceil(dist / 32), 5, 28);
    const waypoints = [{ x: fromPt.x, y: fromPt.y, surfaceId: null, surfaceKind: 'air', edgeType: 'start' }];
    let totalDistance = 0;
    let prev = fromPt;
    const maxDescentY = isFloorLanding ? (fromPt.y <= endY + 2 ? endY : M.max(fromPt.y, endY)) : vh - 4;
    const wpMinX = constrainLeft && fromPt.x >= minAirX - 1 ? minAirX : 4;

    for (let i = 1; i <= segments; i += 1) {
      const t = i / segments;
      const mt = 1 - t;
      const isFinal = i === segments;
      const x = isFinal ? endX : mt * mt * fromPt.x + 2 * mt * t * cpx + t * t * endX;
      let y = isFinal ? endY : mt * mt * fromPt.y + 2 * mt * t * cpy + t * t * endY;
      if (!isFinal && isFloorLanding) {
        // Gentle flare: approach strictly from above endY (when descending) and never sink below endY near touchdown
        const floorCap = fromPt.y <= endY + 2 || t >= 0.5 ? endY - 1 : maxDescentY;
        y = M.min(y, floorCap);
      }
      const pt = {
        x: clamp(x, isFinal ? minAirX : wpMinX, vw - 4),
        y: clamp(y, 4, isFinal ? vh - 4 : M.min(vh - 4, maxDescentY)),
      };
      totalDistance += distPt(prev, pt);
      waypoints.push({
        x: pt.x,
        y: pt.y,
        surfaceId: isFinal ? endSurfaceId : null,
        surfaceKind: isFinal ? endSurfaceKind : 'air',
        edgeType: 'fly',
      });
      prev = pt;
    }

    return {
      species,
      mode,
      reachable: true,
      isAerial: true,
      totalDistance,
      waypoints,
    };
  }

  const BASE_TERRESTRIAL_GRAPH_CACHE = new WeakMap();

  function buildBaseTerrestrialGraph(terrain, profile, mode, emergencyWallGlide, startWallSurface) {
    const forbidEnteringWalls = Boolean(profile.climbOnlyWhenRequired && mode === 'roam' && !emergencyWallGlide);
    const canClimb = (profile.wallClimbWeight > 0 && !forbidEnteringWalls) || emergencyWallGlide;
    const canJump = Boolean(profile.canJump && profile.jumpMaxSpan > 0);
    const jumpMaxSpan = profile.jumpMaxSpan || 0;
    const maxJumpRise = profile.maxJumpRise || 0;
    const wallCostMult =
      emergencyWallGlide
        ? 5.5
        : profile.species === 'clawd'
        ? 0.85
        : profile.species === 'cat'
        ? 1.05
        : profile.climbOnlyWhenRequired
        ? 4.2
        : 1.5;

    const modals = (terrain.exclusions || []).filter((e) => e.kind === 'modal' && e.rect);
    const activeSurfaces = canClimb
      ? terrain.surfaces
      : startWallSurface
      ? [...terrain.floors, startWallSurface]
      : terrain.floors;

    const nodes = [];
    const edges = []; // adjacency list: edges[nodeId] = [{ to, cost, edgeType, jumpMeta? }]
    const surfaceNodes = new Map(); // surfaceId -> array of nodeIds

    for (let i = 0; i < activeSurfaces.length; i += 1) {
      surfaceNodes.set(activeSurfaces[i].id, []);
    }

    function addNode(surface, x, y, exact = false) {
      const list = surfaceNodes.get(surface.id);
      if (!list) return -1;
      const cx = surface.kind === 'floor' ? clamp(x, surface.x1, surface.x2) : surface.x1;
      const cy = surface.kind === 'floor' ? surface.y1 : clamp(y, surface.y1, surface.y2);
      const mergeTol = exact ? 0.5 : 8;
      for (let i = 0; i < list.length; i += 1) {
        const n = nodes[list[i]];
        if (M.hypot(n.x - cx, n.y - cy) <= mergeTol) return n.id;
      }
      const id = nodes.length;
      nodes.push({ id, x: cx, y: cy, surfaceId: surface.id, surfaceKind: surface.kind, surface });
      edges.push([]);
      list.push(id);
      return id;
    }

    function addEdge(fromId, toId, cost, edgeType, jumpMeta = null) {
      if (fromId < 0 || toId < 0 || fromId === toId) return;
      edges[fromId].push({ to: toId, cost, edgeType, jumpMeta });
    }

    function segmentBlockedByModal(p1, p2) {
      for (let i = 0; i < modals.length; i += 1) {
        if (segmentIntersectsRect(p1.x, p1.y, p2.x, p2.y, modals[i].rect, 4)) return true;
      }
      return false;
    }

    // 1. Seed endpoints for all active surfaces
    for (let i = 0; i < activeSurfaces.length; i += 1) {
      const s = activeSurfaces[i];
      addNode(s, s.x1, s.y1);
      addNode(s, s.x2, s.y2);
    }

    // 2. Floor <-> Wall corner junctions / T-intersections
    const blockShallowTopEntry =
      (mode === 'roam' || mode === 'rest' || mode === 'work' || mode === 'attention') &&
      terrain.floors.some((fl) => fl && !isShallowTopFloor(fl));
    if (canClimb || startWallSurface) {
      const wallsToConnect = canClimb ? terrain.walls : [startWallSurface];
      for (let fi = 0; fi < terrain.floors.length; fi += 1) {
        const f = terrain.floors[fi];
        for (let wi = 0; wi < wallsToConnect.length; wi += 1) {
          const w = wallsToConnect[wi];
          const nearX = w.x1 >= f.x1 - 36 && w.x1 <= f.x2 + 36;
          const nearY = f.y1 >= w.y1 - 30 && f.y1 <= w.y2 + 30;
          if (!nearX || !nearY) continue;
          const fn = addNode(f, clamp(w.x1, f.x1, f.x2), f.y1);
          const wn = addNode(w, w.x1, clamp(f.y1, w.y1, w.y2));
          const d = distPt(nodes[fn], nodes[wn]);
          if (d <= 40) {
            const turnCost = d + 6;
            if (canClimb) addEdge(fn, wn, turnCost * wallCostMult, 'climb');
            // Never climb UP onto a shallow top tab bar (y1 < 56) during autonomous roam/rest
            if (!(blockShallowTopEntry && isShallowTopFloor(f))) {
              addEdge(wn, fn, turnCost, 'walk');
            }
          }
        }
      }
    }

    // 3. Floor <-> Floor direct overlap/touch & gravity drops (sorted by Y for compact, fast connectivity!)
    const sortedFloors = Array.isArray(terrain.floorsByY)
      ? terrain.floorsByY
      : terrain.floors.slice().sort((a, b) => a.y1 - b.y1);

    for (let i = 0; i < sortedFloors.length; i += 1) {
      const f1 = sortedFloors[i];
      let dropTargetsAdded = 0;
      const maxDropsPerFloor = f1.role === 'tabBar' ? 8 : 4;
      for (let j = 0; j < sortedFloors.length; j += 1) {
        if (i === j) continue;
        const f2 = sortedFloors[j];
        // Same-height near-touching walk link
        if (j > i && M.abs(f1.y1 - f2.y1) <= 18) {
          const x1 = clamp(f2.x1, f1.x1, f1.x2);
          const x2 = clamp(x1, f2.x1, f2.x2);
          const d = M.hypot(x2 - x1, f2.y1 - f1.y1);
          if (d <= 32) {
            const n1 = addNode(f1, x1, f1.y1);
            const n2 = addNode(f2, x2, f2.y1);
            addEdge(n1, n2, d + 4, 'walk');
            addEdge(n2, n1, d + 4, 'walk');
          }
        }
        if (j <= i) continue;
        // Gravity drop from higher floor f1 down to lower floor f2
        const dropH = f2.y1 - f1.y1;
        const maxDropH = f1.role === 'tabBar' ? M.max(1200, (terrain.viewport?.height || 1000) + 120) : 640;
        if (dropH > 16 && dropH <= maxDropH) {
          const isAlwaysKeepTarget = f2.role === 'composer' || f2.role === 'statusBar';
          if (dropTargetsAdded >= maxDropsPerFloor && !isAlwaysKeepTarget) continue;
          const dropXs = [];
          const ovLeft = M.max(f1.x1, f2.x1);
          const ovRight = M.min(f1.x2, f2.x2);
          if (ovRight >= ovLeft) {
            dropXs.push(f1.x1, f1.x2);
            if (f1.role === 'tabBar' || f1.role === 'splitDivider' || f1.role === 'uiDivider') {
              dropXs.push(M.round((ovLeft + ovRight) * 0.5));
            }
          } else {
            const closest1 = f1.x2 < f2.x1 ? f1.x2 : f1.x1;
            const closest2 = f1.x2 < f2.x1 ? f2.x1 : f2.x2;
            if (M.abs(closest2 - closest1) <= 36) {
              dropXs.push(closest1);
            }
          }
          let linkedThisFloor = false;
          for (let k = 0; k < dropXs.length; k += 1) {
            const sx = clamp(dropXs[k], f1.x1, f1.x2);
            const tx = clamp(sx, f2.x1, f2.x2);
            if (M.abs(tx - sx) > 36) continue;
            const p1 = { x: sx, y: f1.y1 };
            const p2 = { x: tx, y: f2.y1 };
            if (segmentBlockedByModal(p1, p2)) continue;
            const n1 = addNode(f1, p1.x, p1.y);
            const n2 = addNode(f2, p2.x, p2.y);
            const jMeta = createJumpMeta(nodes[n1], nodes[n2], profile, true);
            addEdge(n1, n2, jMeta.span * 1.15 + 14, 'drop', jMeta);
            linkedThisFloor = true;
          }
          if (linkedThisFloor) dropTargetsAdded += 1;
        }
      }
    }

    // 3b. Adjacent StatusBar <-> Composer Rim Connectivity & Multi-Ledge Divider Step-Ups
    for (let i = 0; i < sortedFloors.length; i += 1) {
      const upper = sortedFloors[i];
      if (!upper || (blockShallowTopEntry && isShallowTopFloor(upper))) continue;
      for (let j = i + 1; j < sortedFloors.length; j += 1) {
        const lower = sortedFloors[j];
        if (!lower) continue;
        const rise = lower.y1 - upper.y1;
        const isCompStatusPair = upper.role === 'composer' && lower.role === 'statusBar';
        const maxRise = isCompStatusPair ? 280 : 145;
        if (rise <= 12 || rise > maxRise) continue;
        if (!isCompStatusPair && upper.role !== 'uiDivider' && upper.role !== 'splitDivider' && upper.role !== 'composer') {
          continue;
        }
        // Keep stepUp compact: connect nearby overlapping/adjacent ledges
        const pairs = [];
        const ovLeft = M.max(lower.x1, upper.x1);
        const ovRight = M.min(lower.x2, upper.x2);
        if (ovRight >= ovLeft) {
          pairs.push([ovLeft, ovLeft]);
          if (ovRight > ovLeft + 8) pairs.push([ovRight, ovRight]);
        } else {
          const lowX = lower.x2 < upper.x1 ? lower.x2 : lower.x1;
          const upX = lower.x2 < upper.x1 ? upper.x1 : upper.x2;
          if (M.abs(upX - lowX) <= 72) {
            pairs.push([lowX, upX]);
          }
        }
        if (pairs.length === 0) continue;

        const upEdgeType = profile.canJump ? 'jump' : 'stepUp';
        for (let k = 0; k < pairs.length; k += 1) {
          const [lowX, upX] = pairs[k];
          const pLow = { x: lowX, y: lower.y1 };
          const pUp = { x: upX, y: upper.y1 };
          if (segmentBlockedByModal(pLow, pUp)) continue;

          const nLow = addNode(lower, lowX, lower.y1);
          const nUp = addNode(upper, upX, upper.y1);

          const upMeta = createJumpMeta(nodes[nLow], nodes[nUp], profile, false);
          const upPenalty = profile.species === 'cat' ? 1.05 : isCompStatusPair ? 1.25 : 1.38;
          addEdge(nLow, nUp, upMeta.span * upPenalty + 12, upEdgeType, upMeta);

          const downMeta = createJumpMeta(nodes[nUp], nodes[nLow], profile, true);
          addEdge(nUp, nLow, downMeta.span * 1.15 + 14, 'drop', downMeta);
        }
      }
    }

    // 4. Parabolic Jump Links (only for canJump species: cat, clawd, whale)
    if (canJump) {
      const jumpSurfaces = activeSurfaces;
      const maxPairVertSpan = M.max(maxJumpRise, jumpMaxSpan);
      for (let i = 0; i < jumpSurfaces.length; i += 1) {
        const s1 = jumpSurfaces[i];
        let linksFromS1 = 0;
        for (let j = i + 1; j < jumpSurfaces.length; j += 1) {
          const s2 = jumpSurfaces[j];
          // Fast AABB rejection before allocating candidate point pairs!
          const gapX = s1.x2 < s2.x1 ? s2.x1 - s1.x2 : s2.x2 < s1.x1 ? s1.x1 - s2.x2 : 0;
          if (gapX > jumpMaxSpan) continue;
          const gapY = s1.y2 < s2.y1 ? s2.y1 - s1.y2 : s2.y2 < s1.y1 ? s1.y1 - s2.y2 : 0;
          if (gapY > maxPairVertSpan) continue;
          if (s1.kind === 'floor' && s2.kind === 'floor' && M.abs(s1.y1 - s2.y1) > maxJumpRise + 12 && gapX > 24 && linksFromS1 >= 10) {
            continue;
          }

          const p1a = { x: s1.x1, y: s1.y1 };
          const p1b = { x: s1.x2, y: s1.y2 };
          const p2a = { x: s2.x1, y: s2.y1 };
          const p2b = { x: s2.x2, y: s2.y2 };
          const candPairs = [
            [p1a, projectPointToSurface(p1a, s2)],
            [p1b, projectPointToSurface(p1b, s2)],
            [projectPointToSurface(p2a, s1), p2a],
            [projectPointToSurface(p2b, s1), p2b],
          ];
          let linkedPair = false;
          for (let c = 0; c < candPairs.length; c += 1) {
            const [p1, p2] = candPairs[c];
            const span = distPt(p1, p2);
            if (span <= 8 || span > jumpMaxSpan) continue;
            if (segmentBlockedByModal(p1, p2)) continue;

            const rise12 = p1.y - p2.y;
            if (rise12 <= maxJumpRise && !(blockShallowTopEntry && isShallowTopFloor(s2))) {
              const n1 = addNode(s1, p1.x, p1.y);
              const n2 = addNode(s2, p2.x, p2.y);
              const jMeta = createJumpMeta(nodes[n1], nodes[n2], profile, false);
              const jumpPenalty = profile.species === 'cat' ? 1.05 : 1.35;
              addEdge(n1, n2, span * jumpPenalty + 12, 'jump', jMeta);
              linkedPair = true;
            }
            const rise21 = p2.y - p1.y;
            if (rise21 <= maxJumpRise && !(blockShallowTopEntry && isShallowTopFloor(s1))) {
              const n1 = addNode(s1, p1.x, p1.y);
              const n2 = addNode(s2, p2.x, p2.y);
              const jMeta = createJumpMeta(nodes[n2], nodes[n1], profile, false);
              const jumpPenalty = profile.species === 'cat' ? 1.05 : 1.35;
              addEdge(n2, n1, span * jumpPenalty + 12, 'jump', jMeta);
              linkedPair = true;
            }
            if (linkedPair && s1.role === 'uiDivider' && s2.role === 'uiDivider') break;
          }
          if (linkedPair) linksFromS1 += 1;
        }
      }
    }

    // 5. Pre-finalize ALL base intra-surface walk/climb edges ONCE!
    for (let i = 0; i < activeSurfaces.length; i += 1) {
      const s = activeSurfaces[i];
      const list = surfaceNodes.get(s.id);
      if (!list || list.length < 2) continue;
      if (s.kind === 'floor') {
        list.sort((a, b) => nodes[a].x - nodes[b].x);
      } else {
        list.sort((a, b) => nodes[a].y - nodes[b].y);
      }
      for (let k = 0; k < list.length - 1; k += 1) {
        const a = list[k];
        const b = list[k + 1];
        const d = distPt(nodes[a], nodes[b]);
        if (d <= 0.1) continue;
        const blockedPenalty = segmentBlockedByModal(nodes[a], nodes[b]) && mode !== 'homing' ? 420 : 0;
        const mult = s.kind === 'wall' ? wallCostMult : 1.0;
        const eType = s.kind === 'wall' ? 'climb' : 'walk';
        addEdge(a, b, d * mult + blockedPenalty, eType);
        addEdge(b, a, d * mult + blockedPenalty, eType);
      }
    }

    return {
      nodes,
      edges,
      surfaceNodes,
      activeSurfaces,
      canClimb,
      modals,
      wallCostMult,
      mode,
    };
  }

  function buildTerrestrialGraph(terrain, profile, opts = {}) {
    const mode = opts.mode || 'roam';
    const emergencyWallGlide = Boolean(opts.emergencyWallGlide);
    const startSurfaceId = opts.startSurfaceId || null;
    const forbidEnteringWalls = Boolean(profile.climbOnlyWhenRequired && mode === 'roam' && !emergencyWallGlide);
    const startWallSurface =
      forbidEnteringWalls && startSurfaceId
        ? terrain.walls.find((w) => w.id === startSurfaceId) || null
        : null;

    let terrainCache = BASE_TERRESTRIAL_GRAPH_CACHE.get(terrain);
    if (!terrainCache) {
      terrainCache = new Map();
      BASE_TERRESTRIAL_GRAPH_CACHE.set(terrain, terrainCache);
    }
    const cacheKey = `${profile.species}|${mode}|${emergencyWallGlide ? 1 : 0}|${startWallSurface ? startWallSurface.id : ''}`;
    let base = terrainCache.get(cacheKey);
    if (!base) {
      base = buildBaseTerrestrialGraph(terrain, profile, mode, emergencyWallGlide, startWallSurface);
      terrainCache.set(cacheKey, base);
    }

    // Lightweight working view cloned lazily only on mutated nodes/surfaces
    const nodes = base.nodes.slice();
    const edges = new Array(base.edges.length);
    for (let i = 0; i < base.edges.length; i += 1) {
      edges[i] = base.edges[i];
    }
    const clonedEdgeSlots = new Set();
    const touchedSurfaces = new Map(); // surfaceId -> { surface, list: cloned nodeIds }

    function ensureMutableEdgeSlot(fromId) {
      if (!clonedEdgeSlots.has(fromId)) {
        edges[fromId] = edges[fromId].slice();
        clonedEdgeSlots.add(fromId);
      }
    }

    function addEdge(fromId, toId, cost, edgeType, jumpMeta = null) {
      if (fromId < 0 || toId < 0 || fromId === toId) return;
      ensureMutableEdgeSlot(fromId);
      edges[fromId].push({ to: toId, cost, edgeType, jumpMeta });
    }

    function segmentBlockedByModal(p1, p2) {
      const modals = base.modals;
      for (let i = 0; i < modals.length; i += 1) {
        if (segmentIntersectsRect(p1.x, p1.y, p2.x, p2.y, modals[i].rect, 4)) return true;
      }
      return false;
    }

    function addNode(surface, x, y, exact = false) {
      const baseList = base.surfaceNodes.get(surface.id);
      if (!baseList) return -1;
      let entry = touchedSurfaces.get(surface.id);
      const list = entry ? entry.list : baseList;
      const cx = surface.kind === 'floor' ? clamp(x, surface.x1, surface.x2) : surface.x1;
      const cy = surface.kind === 'floor' ? surface.y1 : clamp(y, surface.y1, surface.y2);
      const mergeTol = exact ? 0.5 : 8;
      for (let i = 0; i < list.length; i += 1) {
        const n = nodes[list[i]];
        if (M.hypot(n.x - cx, n.y - cy) <= mergeTol) return n.id;
      }
      if (!entry) {
        entry = { surface, list: baseList.slice() };
        touchedSurfaces.set(surface.id, entry);
      }
      const id = nodes.length;
      nodes.push({ id, x: cx, y: cy, surfaceId: surface.id, surfaceKind: surface.kind, surface });
      edges.push([]);
      clonedEdgeSlots.add(id);
      entry.list.push(id);
      return id;
    }

    function finalizeIntraSurfaceEdges() {
      // Only link newly inserted endpoint nodes on their 1-2 touched surfaces!
      for (const entry of touchedSurfaces.values()) {
        const s = entry.surface;
        const list = entry.list;
        if (!list || list.length < 2) continue;
        if (s.kind === 'floor') {
          list.sort((a, b) => nodes[a].x - nodes[b].x);
        } else {
          list.sort((a, b) => nodes[a].y - nodes[b].y);
        }
        const mult = s.kind === 'wall' ? base.wallCostMult : 1.0;
        const eType = s.kind === 'wall' ? 'climb' : 'walk';
        for (let k = 0; k < list.length - 1; k += 1) {
          const a = list[k];
          const b = list[k + 1];
          // Skip pairs that were already base nodes (they already have base edges!)
          if (a < base.nodes.length && b < base.nodes.length) continue;
          const d = distPt(nodes[a], nodes[b]);
          if (d <= 0.1) continue;
          const blockedPenalty = segmentBlockedByModal(nodes[a], nodes[b]) && base.mode !== 'homing' ? 420 : 0;
          addEdge(a, b, d * mult + blockedPenalty, eType);
          addEdge(b, a, d * mult + blockedPenalty, eType);
        }
      }
    }

    return {
      nodes,
      edges,
      surfaceNodes: base.surfaceNodes,
      activeSurfaces: base.activeSurfaces,
      canClimb: base.canClimb,
      addNode,
      addEdge,
      finalizeIntraSurfaceEdges,
    };
  }

  function runDijkstra(nodes, edges, startId, goalId) {
    const n = nodes.length;
    const dist = new Float64Array(n).fill(Infinity);
    const prevNode = new Int32Array(n).fill(-1);
    const prevEdge = new Array(n).fill(null);
    const visited = new Uint8Array(n);

    dist[startId] = 0;

    for (let iter = 0; iter < n; iter += 1) {
      let u = -1;
      let best = Infinity;
      for (let i = 0; i < n; i += 1) {
        if (!visited[i] && dist[i] < best) {
          best = dist[i];
          u = i;
        }
      }
      if (u === -1 || u === goalId) break;
      visited[u] = 1;
      const adj = edges[u];
      for (let j = 0; j < adj.length; j += 1) {
        const e = adj[j];
        const nd = best + e.cost;
        if (nd < dist[e.to]) {
          dist[e.to] = nd;
          prevNode[e.to] = u;
          prevEdge[e.to] = e;
        }
      }
    }

    const reachable = Number.isFinite(dist[goalId]);
    let targetId = goalId;
    if (!reachable) {
      // Find closest reachable node to goalPt so caller gets graceful best-effort without teleporting
      let bestDistToGoal = Infinity;
      for (let i = 0; i < n; i += 1) {
        if (!Number.isFinite(dist[i])) continue;
        const dg = distPt(nodes[i], nodes[goalId]);
        if (dg < bestDistToGoal) {
          bestDistToGoal = dg;
          targetId = i;
        }
      }
    }

    const chain = [];
    let cur = targetId;
    while (cur !== -1) {
      chain.push({ node: nodes[cur], incomingEdge: prevEdge[cur] });
      cur = prevNode[cur];
    }
    chain.reverse();

    // Build simplified waypoints (collapse collinear same-surface walk/climb segments)
    const waypoints = [];
    let totalDistance = 0;
    for (let i = 0; i < chain.length; i += 1) {
      const { node, incomingEdge } = chain[i];
      const wp = {
        x: node.x,
        y: node.y,
        surfaceId: node.surfaceId,
        surfaceKind: node.surfaceKind,
        edgeType: i === 0 ? 'start' : incomingEdge.edgeType,
      };
      if (incomingEdge && incomingEdge.jumpMeta) {
        wp.jumpMeta = incomingEdge.jumpMeta;
      }
      if (waypoints.length >= 2) {
        const a = waypoints[waypoints.length - 2];
        const b = waypoints[waypoints.length - 1];
        const sameFlatRun =
          a.surfaceId === b.surfaceId &&
          b.surfaceId === wp.surfaceId &&
          b.edgeType === wp.edgeType &&
          (wp.edgeType === 'walk' || wp.edgeType === 'climb');
        if (sameFlatRun) {
          waypoints[waypoints.length - 1] = wp;
          continue;
        }
      }
      waypoints.push(wp);
    }

    for (let i = 1; i < waypoints.length; i += 1) {
      totalDistance += distPt(waypoints[i - 1], waypoints[i]);
    }

    return { reachable, totalDistance, waypoints };
  }

  function computeTerrainRoute(terrain, fromPt, toPt, speciesOrAgent = 'clawd', opts = {}) {
    const profile = getSpeciesPhysics(speciesOrAgent);
    const species = profile.species;
    const mode = opts.mode || 'roam';

    if (profile.canFly) {
      const destSurf = toPt && toPt.surfaceId ? terrain?.surfaceById?.get(toPt.surfaceId) || null : null;
      const hasSafeFloor = Array.isArray(terrain?.floors) && terrain.floors.some((f) => f && !isShallowTopFloor(f));
      if ((mode === 'roam' || mode === 'rest' || mode === 'work' || mode === 'attention') && hasSafeFloor && isShallowTopFloor(destSurf)) {
        return {
          species,
          mode,
          reachable: false,
          isAerial: true,
          totalDistance: 0,
          waypoints: [{ x: fromPt.x, y: fromPt.y, surfaceId: null, surfaceKind: 'air', edgeType: 'start' }],
        };
      }
      return computeAerialBezierRoute(terrain, fromPt, toPt, species, mode);
    }

    const allowShallowGoal = mode === 'homing' || mode === 'spawn' || opts.includeShallowTop === true;

    const runWithGraph = (emergencyWallGlide) => {
      const graph = buildTerrestrialGraph(terrain, profile, {
        mode,
        emergencyWallGlide,
        startSurfaceId: fromPt.surfaceId || null,
      });
      const allowWalls = graph.canClimb;

      const startAttach = findNearestSurface(terrain, fromPt, {
        allowWalls: allowWalls || Boolean(fromPt.surfaceId && terrain.walls.some((w) => w.id === fromPt.surfaceId)),
        allowFloors: true,
        surfaceId: fromPt.surfaceId,
        includeShallowTop: true,
      });
      const goalAttach = findNearestSurface(terrain, toPt, {
        allowWalls,
        allowFloors: true,
        surfaceId: toPt.surfaceId,
        includeShallowTop: allowShallowGoal,
      });

      if (!startAttach || !goalAttach) {
        return {
          species,
          mode,
          reachable: false,
          isAerial: false,
          totalDistance: 0,
          waypoints: [{ x: fromPt.x, y: fromPt.y, surfaceId: null, surfaceKind: 'floor', edgeType: 'start' }],
        };
      }

      const startId = graph.addNode(startAttach.surface, startAttach.x, startAttach.y, true);
      const goalId = graph.addNode(goalAttach.surface, goalAttach.x, goalAttach.y, true);
      graph.finalizeIntraSurfaceEdges();

      const res = runDijkstra(graph.nodes, graph.edges, startId, goalId);
      const goalSnapDist = distPt({ x: goalAttach.x, y: goalAttach.y }, toPt);
      // If whale had walls disabled and goal is far up on a wall (> 36px away from nearest floor), consider unreachable so homing can invoke emergency glide
      const exactReachable = res.reachable && goalSnapDist <= 42;

      return {
        species,
        mode,
        reachable: exactReachable,
        isAerial: false,
        emergencyWallGlide,
        totalDistance: res.totalDistance,
        waypoints: res.waypoints,
      };
    };

    const primary = runWithGraph(false);
    if (primary.reachable) return primary;

    // For species with wallClimbWeight === 0 (whale), allow gentle wall buoyancy glide ONLY during homing so it never teleports
    if (profile.wallClimbWeight === 0 && (mode === 'homing' || opts.allowEmergencyWallGlide)) {
      const fallback = runWithGraph(true);
      if (fallback.reachable) return fallback;
    }

    return primary;
  }

  // ============================================================================
  // 6. Foreground Ledge Picker (for Attention Stage) & Kinematic Route Stepper
  // ============================================================================

  function pickForegroundLedgePoint(terrain, preferredX = null, opts = {}) {
    if (!terrain || !Array.isArray(terrain.floors) || terrain.floors.length === 0) {
      return { x: preferredX ?? 800, y: 976, surfaceId: null, surfaceKind: 'floor' };
    }
    const species = opts.species ? resolveAgentSpecies(opts.species) : null;
    const fromPt = opts.fromPt || null;
    const exclusions = terrain.exclusions || [];

    // Order candidates: composer top > tab bar > status bar
    // (For climb-averse species like dragon currently on lower floor, prefer same-floor foreground if composer unreachable)
    const profile = species ? getSpeciesPhysics(species) : null;
    const preferLocalFloor = Boolean(profile && profile.climbOnlyWhenRequired && fromPt && fromPt.y > terrain.statusBarY - 60);
    const roleRank = preferLocalFloor
      ? { composer: 3, statusBar: 2, tabBar: 1, splitDivider: 0 }
      : { composer: 3, tabBar: 2, statusBar: 1, splitDivider: 0 };
    const safeFloors = terrain.floors.filter((f) => f && f.length >= 36 && !isShallowTopFloor(f));
    const poolFloors = safeFloors.length > 0 ? safeFloors : terrain.floors;
    const candidates = [...poolFloors].sort(
      (a, b) => (roleRank[b.role] ?? 0) - (roleRank[a.role] ?? 0) || b.priority - a.priority
    );

    for (let i = 0; i < candidates.length; i += 1) {
      const f = candidates[i];
      if (f.length < 36) continue;
      const anchorX = preferredX != null ? clamp(preferredX, f.x1 + 24, f.x2 - 24) : M.round((f.x1 + f.x2) * 0.5);
      // Nudge away from any button/modal exclusion along this ledge
      let chosenX = anchorX;
      for (let e = 0; e < exclusions.length; e += 1) {
        const r = exclusions[e].rect;
        if (r && rectContainsPoint(r, chosenX, f.y1, 24)) {
          const leftCand = clamp(r.x - 36, f.x1 + 20, f.x2 - 20);
          const rightCand = clamp(r.x + r.width + 36, f.x1 + 20, f.x2 - 20);
          chosenX = M.abs(leftCand - anchorX) <= M.abs(rightCand - anchorX) ? leftCand : rightCand;
        }
      }
      const target = { x: M.round(chosenX), y: f.y1, surfaceId: f.id, surfaceKind: 'floor' };
      if (species && fromPt) {
        const route = computeTerrainRoute(terrain, fromPt, target, species, { mode: 'attention' });
        if (!route.reachable) continue;
      }
      return target;
    }

    const fb = candidates[candidates.length - 1];
    return {
      x: M.round(clamp(preferredX ?? (fb.x1 + fb.x2) * 0.5, fb.x1 + 16, fb.x2 - 16)),
      y: fb.y1,
      surfaceId: fb.id,
      surfaceKind: 'floor',
    };
  }

  function advanceAlongRoute(mover, route, dtSec, speciesOrAgent, opts = {}) {
    const profile = getSpeciesPhysics(speciesOrAgent);
    const terrain = opts.terrain || null;
    if (!route || !Array.isArray(route.waypoints) || route.waypoints.length < 2) {
      // Snap grounded Whale cleanly onto exact floor rim when stationary / idle (zero sub-rim offset!)
      if (profile.species === 'whale' && mover && mover.surfaceKind === 'floor' && mover.surfaceId && terrain?.surfaceById?.has(mover.surfaceId)) {
        const surf = terrain.surfaceById.get(mover.surfaceId);
        if (surf && surf.kind === 'floor') {
          mover.y = surf.y1;
        }
      }
      return { arrived: true, edgeType: 'idle', inJumpArc: false, inDrop: false, dx: 0, dy: 0 };
    }

    const wps = route.waypoints;
    if (!isFin(mover.waypointIdx) || mover.waypointIdx < 0) mover.waypointIdx = 0;
    if (!isFin(mover.segElapsed)) mover.segElapsed = 0;

    let remainingDt = M.max(0, dtSec);
    let lastEdgeType = 'walk';
    let inJumpArc = false;
    let inDrop = false;
    const startX = mover.x;
    const startY = mover.y;

    let guard = 0;
    while (remainingDt > 1e-6 && mover.waypointIdx < wps.length - 1 && guard++ < 32) {
      let a = wps[mover.waypointIdx];
      const b = wps[mover.waypointIdx + 1];
      const edgeType = b.edgeType || 'walk';
      lastEdgeType = edgeType;

      if (edgeType === 'jump' || edgeType === 'drop' || edgeType === 'stepUp') {
        let jm = b.jumpMeta || createJumpMeta(a, b, profile, edgeType === 'drop');
        if (mover.segElapsed <= 1e-6 && isFin(mover.x) && isFin(mover.y) && M.hypot(mover.x - a.x, mover.y - a.y) > 4) {
          a = { ...a, x: mover.x, y: mover.y };
          wps[mover.waypointIdx] = a;
          jm = createJumpMeta(a, b, profile, edgeType === 'drop');
          b.jumpMeta = jm;
        }
        const dur = M.max(0.08, jm.duration);
        const need = M.max(0, dur - mover.segElapsed);
        const step = M.min(remainingDt, need);
        mover.segElapsed += step;
        remainingDt -= step;
        const t = clamp(mover.segElapsed, 0, dur);
        const u = t / dur;
        mover.x = a.x + jm.dx * u;
        mover.y = a.y + jm.vy0 * t + 0.5 * jm.gravity * t * t;
        mover.vx = jm.dx / dur;
        mover.vy = jm.vy0 + jm.gravity * t;
        mover.surfaceKind = 'air';
        mover.surfaceOrientation = 'air';
        inJumpArc = edgeType === 'jump' || edgeType === 'stepUp';
        inDrop = edgeType === 'drop';
        if (mover.segElapsed >= dur - 1e-5) {
          mover.x = b.x;
          mover.y = b.y;
          mover.vx = 0;
          mover.vy = 0;
          mover.surfaceId = b.surfaceId;
          mover.surfaceKind = b.surfaceKind;
          mover.waypointIdx += 1;
          mover.segElapsed = 0;
          inJumpArc = false;
          inDrop = false;
        }
      } else {
        let speed = Number(mover.cruiseSpeed) || profile.speed;
        if (edgeType === 'climb') {
          speed = profile.climbSpeed > 0 ? profile.climbSpeed : 18;
        }
        speed = M.max(6, speed);

        // Belt-and-suspenders continuity guard: if external displacement (e.g. 2B overlap separation
        // or greeting nudge) shifted mover away from its expected segment coordinate by > 4px,
        // rebase the segment start to mover's true live coordinate so it can NEVER 1-frame snap.
        if (isFin(mover.x) && isFin(mover.y)) {
          const rawDx = b.x - a.x;
          const rawDy = b.y - a.y;
          const rawSegLen = M.hypot(rawDx, rawDy);
          const yBobSlack =
            edgeType === 'fly'
              ? (profile.hoverAmplitudeY || 0) + 1
              : profile.species === 'whale' && edgeType === 'walk'
              ? (profile.swimAmplitudeY || 0) + 1
              : 0;
          const prevU = mover.segElapsed > 1e-6 && rawSegLen > 1e-4 ? clamp(mover.segElapsed / (rawSegLen / speed), 0, 1) : 0;
          const expectedX = a.x + rawDx * prevU;
          const expectedY = a.y + rawDy * prevU;
          const errX = mover.x - expectedX;
          const excessY = M.max(0, M.abs(mover.y - expectedY) - yBobSlack);
          if (M.hypot(errX, excessY) > 4) {
            const rebaseY = edgeType === 'walk' && M.abs(mover.y - a.y) <= yBobSlack + 1 ? a.y : mover.y;
            a = { ...a, x: mover.x, y: rebaseY };
            wps[mover.waypointIdx] = a;
            mover.segElapsed = 0;
          }
        }

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const segLen = M.hypot(dx, dy);

        if (segLen < 1e-4) {
          mover.x = b.x;
          mover.y = b.y;
          mover.surfaceId = b.surfaceId;
          mover.surfaceKind = b.surfaceKind;
          mover.waypointIdx += 1;
          mover.segElapsed = 0;
          continue;
        }

        const segDur = segLen / speed;
        const need = M.max(0, segDur - mover.segElapsed);
        const step = M.min(remainingDt, need);
        mover.segElapsed += step;
        remainingDt -= step;
        const u = clamp(mover.segElapsed / segDur, 0, 1);

        let nx = a.x + dx * u;
        let ny = a.y + dy * u;

        // Add subtle sinusoidal hover for pi during flight (fades smoothly to 0 at start & end of route)
        if (edgeType === 'fly' && profile.hoverAmplitudeY > 0) {
          const routeProgress = (mover.waypointIdx + u) / M.max(1, wps.length - 1);
          const env = M.sin(clamp(routeProgress, 0, 1) * M.PI);
          const phase = (mover.animTime || 0) * M.PI * 2 * profile.hoverFrequencyHz;
          let hoverDy = M.sin(phase) * profile.hoverAmplitudeY * env;
          const finalWp = wps[wps.length - 1];
          if (finalWp && finalWp.surfaceKind === 'floor') {
            // Smoothly damp hover excursion during landing descent so Pi touches down silky-smooth without dipping below floor.y1
            // Guard `ny <= finalWp.y` so flying UPWARD from a lower floor onto a higher divider/composer NEVER snaps upward!
            const landingDamp = clamp((1 - routeProgress) * 2.5, 0, 1) * 0.45;
            hoverDy *= landingDamp;
            if (ny <= finalWp.y && ny + hoverDy > finalWp.y) hoverDy = M.min(0, finalWp.y - ny);
          }
          ny += hoverDy;
        } else if (profile.species === 'whale' && edgeType === 'walk' && profile.swimAmplitudeY > 0) {
          const phase = (mover.animTime || 0) * M.PI * 2 * profile.swimFrequencyHz;
          // Upward-only buoyant swim bob: NEVER dip below the horizontal floor rim (ny <= floor.y1)!
          const floorRimY = M.min(a.y, b.y);
          ny = M.min(floorRimY, ny - M.abs(M.sin(phase)) * profile.swimAmplitudeY);
        }

        mover.x = nx;
        mover.y = ny;
        mover.vx = (dx / segLen) * speed;
        mover.vy = (dy / segLen) * speed;

        if (edgeType === 'fly') {
          // Remain cleanly airborne until exact touchdown on final waypoint (handles both takeoff & floor landing!)
          mover.surfaceId = null;
          mover.surfaceKind = 'air';
          mover.surfaceOrientation = 'air';
        } else {
          mover.surfaceId = b.surfaceId;
          mover.surfaceKind = b.surfaceKind;
          if (b.surfaceKind === 'wall') {
            const wall = terrain?.surfaceById?.get(b.surfaceId);
            mover.surfaceOrientation = wall?.side === 'right' ? 'wall-right' : 'wall-left';
          } else if (b.surfaceKind === 'air') {
            mover.surfaceOrientation = 'air';
          } else {
            mover.surfaceOrientation = 'floor';
          }
        }

        if (mover.segElapsed >= segDur - 1e-5) {
          mover.x = b.x;
          mover.y = b.y;
          mover.waypointIdx += 1;
          mover.segElapsed = 0;
        }
      }
    }

    const totalDx = mover.x - startX;
    const totalDy = mover.y - startY;
    const arrived = mover.waypointIdx >= wps.length - 1;
    if (arrived) {
      const end = wps[wps.length - 1];
      const endFloor =
        end.surfaceKind === 'floor' && end.surfaceId && terrain?.surfaceById?.get(end.surfaceId)?.kind === 'floor'
          ? terrain.surfaceById.get(end.surfaceId)
          : null;
      mover.x = end.x;
      mover.y = endFloor ? endFloor.y1 : end.y;
      mover.vx = 0;
      mover.vy = 0;
      mover.surfaceId = end.surfaceId;
      mover.surfaceKind = end.surfaceKind;
      if (end.surfaceKind === 'wall') {
        const wall = terrain?.surfaceById?.get(end.surfaceId);
        mover.surfaceOrientation = wall?.side === 'right' ? 'wall-right' : 'wall-left';
      } else if (end.surfaceKind === 'air') {
        mover.surfaceOrientation = 'air';
      } else {
        mover.surfaceOrientation = 'floor';
      }
    }

    // Update facing & sidewaysWalk flags
    if (M.abs(totalDx) > 0.15) {
      mover.moveDir = totalDx < 0 ? 'left' : 'right';
    } else if (M.abs(totalDy) > 0.15) {
      mover.moveDir = totalDy < 0 ? 'up' : 'down';
    }
    if (profile.alwaysFaceViewer) {
      mover.facing = 'front';
      mover.sidewaysWalk = true;
    } else if (M.abs(totalDx) > 0.15) {
      mover.facing = totalDx < 0 ? 'left' : 'right';
      mover.sidewaysWalk = false;
    }

    return {
      arrived,
      edgeType: lastEdgeType,
      inJumpArc,
      inDrop,
      dx: totalDx,
      dy: totalDy,
    };
  }

  function reconcilePetsWithTerrain(petsIterable, prevTerrain, nextTerrain, opts = {}) {
    const summary = {
      carriedFloors: 0,
      carriedWalls: 0,
      dropsInitiated: 0,
      antiSinkLifts: 0,
    };
    if (!petsIterable || !nextTerrain || !Array.isArray(nextTerrain.floors)) return summary;

    const petsList = Array.isArray(petsIterable) ? petsIterable : Array.from(petsIterable);
    const vw = nextTerrain.viewport?.width || 1600;
    const vh = nextTerrain.viewport?.height || 1000;
    const tabBarY = nextTerrain.tabBarY || 38;
    const statusBarY = nextTerrain.statusBarY || vh - 24;
    const composerFloors = nextTerrain.floors.filter((f) => f && f.role === 'composer');

    function inferFloorRole(surfaceId, prevFloor) {
      if (prevFloor && prevFloor.role) return prevFloor.role;
      const sid = String(surfaceId || '');
      if (sid.startsWith('floor:composer')) return 'composer';
      if (sid.startsWith('floor:status-bar')) return 'statusBar';
      if (sid === 'floor:tab-bar') return 'tabBar';
      if (sid.startsWith('floor:hsplit')) return 'splitDivider';
      if (sid.startsWith('floor:divider-')) return 'uiDivider';
      return null;
    }

    function findMatchingFloor(prevFloor, pet) {
      const prevY = prevFloor ? prevFloor.y1 : pet.y;
      const sk = prevFloor?.scrollKey || null;
      const hasScrollDelta =
        Boolean(sk) &&
        isFin(prevTerrain?.scrollOffsets?.[sk]) &&
        isFin(nextTerrain?.scrollOffsets?.[sk]);
      // When a container scrolls down (scrollTop increases), children shift up by (prevScrollTop - nextScrollTop)
      const scrollDeltaY = hasScrollDelta ? prevTerrain.scrollOffsets[sk] - nextTerrain.scrollOffsets[sk] : 0;
      const expectedY = prevY + scrollDeltaY;
      const matchTol = hasScrollDelta && M.abs(scrollDeltaY) > 4 ? 28 : 48;

      if (pet.surfaceId && nextTerrain.surfaceById?.has(pet.surfaceId)) {
        const exact = nextTerrain.surfaceById.get(pet.surfaceId);
        if (exact && exact.kind === 'floor') {
          if (exact.role === 'uiDivider') {
            // P2-3: Never let a pet on a scrollable divider (sk !== null) cross-snap onto a static divider (scrollKey === null)
            const sameScroller = sk ? exact.scrollKey === sk : !exact.scrollKey;
            // Divider IDs are index-assigned per scan; verify spatial & scroll-delta continuity!
            if (sameScroller && pet.x >= exact.x1 - 20 && pet.x <= exact.x2 + 20 && M.abs(exact.y1 - expectedY) <= matchTol) {
              return exact;
            }
          } else if (exact.role !== 'statusBar' || (pet.x >= exact.x1 - 24 && pet.x <= exact.x2 + 24)) {
            return exact;
          }
        }
      }
      const role = inferFloorRole(pet.surfaceId, prevFloor);
      if (role === 'composer' || role === 'statusBar' || role === 'tabBar') {
        const cands = nextTerrain.floors.filter((f) => f && f.role === role);
        if (cands.length === 1) return cands[0];
        if (cands.length > 1) {
          let best = cands[0];
          let bestDist = Infinity;
          for (let i = 0; i < cands.length; i += 1) {
            const c = cands[i];
            const clampedX = clamp(pet.x, c.x1, c.x2);
            const d = M.abs(pet.x - clampedX) + M.abs(pet.x - (c.x1 + c.x2) * 0.5) * 0.01;
            if (d < bestDist) {
              bestDist = d;
              best = c;
            }
          }
          return best;
        }
      } else if (role === 'uiDivider' || role === 'splitDivider') {
        // Track gentle & fast scroll motion on divider ledges (matching scrollKey + scrollDeltaY);
        // if scrolled out of view or clipped behind a sticky header, return null so mascot drops cleanly!
        let best = null;
        let bestDy = matchTol + 1;
        for (let i = 0; i < nextTerrain.floors.length; i += 1) {
          const f = nextTerrain.floors[i];
          if (!f || (f.role !== 'uiDivider' && f.role !== 'splitDivider')) continue;
          if (prevFloor && prevFloor.zone && f.zone && f.zone !== prevFloor.zone) continue;
          // P2-3: Prevent scrollable -> static (and static -> scrollable) cross-snapping during active scroll
          if (sk) {
            if (f.scrollKey !== sk) continue;
          } else if (prevFloor && prevFloor.role === 'uiDivider' && f.scrollKey) {
            continue;
          }
          if (pet.x < f.x1 - 20 || pet.x > f.x2 + 20) continue;
          const dy = M.abs(f.y1 - expectedY);
          if (dy < bestDy) {
            bestDy = dy;
            best = f;
          }
        }
        return best;
      }
      return null;
    }

    function findOverlappingComposerFloor(pet, profile) {
      if (profile.canFly || pet.inJumpArc || pet.inDrop) return null;
      const vol = getSpeciesVolume(pet.species);
      const petTop = pet.y - vol.h;
      for (let c = 0; c < composerFloors.length; c += 1) {
        const cf = composerFloors[c];
        if (!cf) continue;
        const rect = cf.rect;
        const compLeft = rect ? M.min(cf.x1, rect.x) : cf.x1;
        const compRight = rect ? M.max(cf.x2, rect.x + rect.width) : cf.x2;
        const compBottom = rect ? rect.y + rect.height : cf.y1 + 90;
        if (
          pet.x >= compLeft - 8 &&
          pet.x <= compRight + 8 &&
          pet.y > cf.y1 &&
          petTop < compBottom + 2
        ) {
          return cf;
        }
      }
      return null;
    }

    function findMatchingWall(prevWall, pet) {
      if (pet.surfaceId && nextTerrain.surfaceById?.has(pet.surfaceId)) {
        const exact = nextTerrain.surfaceById.get(pet.surfaceId);
        if (exact && exact.kind === 'wall') return exact;
      }
      const role = prevWall?.role || (pet.surfaceId === 'wall:left-sidebar' ? 'leftSidebar' : pet.surfaceId === 'wall:right-sidebar' ? 'rightSidebar' : null);
      if (role) {
        const side = prevWall?.side || (pet.surfaceOrientation === 'wall-right' ? 'right' : 'left');
        const match = nextTerrain.walls.find((w) => w && w.role === role && (!side || w.side === side));
        if (match) return match;
      }
      return null;
    }

    function findNearestFloorBelow(x, y) {
      const containingComposer = findContainingComposerFloor(nextTerrain, x, y);
      if (containingComposer) return containingComposer;
      const hasSafeFloor = nextTerrain.floors.some((fl) => fl && !isShallowTopFloor(fl));
      let best = null;
      let bestY = Infinity;
      for (let i = 0; i < nextTerrain.floors.length; i += 1) {
        const f = nextTerrain.floors[i];
        if (!f || f.y1 < y - 4) continue;
        if (hasSafeFloor && isShallowTopFloor(f)) continue;
        if (x >= f.x1 - 24 && x <= f.x2 + 24 && f.y1 < bestY) {
          bestY = f.y1;
          best = f;
        }
      }
      if (best) return best;
      const statusFloors = nextTerrain.floors.filter((f) => f && f.role === 'statusBar');
      if (statusFloors.length > 0) {
        let nearest = statusFloors[0];
        let nearestDist = M.abs(x - clamp(x, nearest.x1, nearest.x2));
        for (let i = 1; i < statusFloors.length; i += 1) {
          const sf = statusFloors[i];
          const d = M.abs(x - clamp(x, sf.x1, sf.x2));
          if (d < nearestDist) {
            nearestDist = d;
            nearest = sf;
          }
        }
        return nearest;
      }
      return nextTerrain.floors.find((f) => f && !isShallowTopFloor(f)) || nextTerrain.floors[0] || null;
    }

    function syncRouteForMovedSurface(pet, oldSurfId, nextSurf, pad, profile) {
      if (!pet.route || !Array.isArray(pet.route.waypoints)) return;
      const wps = pet.route.waypoints;
      let touched = false;
      for (let i = 0; i < wps.length; i += 1) {
        const wp = wps[i];
        if (!wp) continue;
        if (wp.surfaceId === oldSurfId || wp.surfaceId === nextSurf.id) {
          wp.surfaceId = nextSurf.id;
          if (nextSurf.kind === 'floor') {
            wp.y = nextSurf.y1;
            wp.x = clamp(wp.x, nextSurf.x1 + pad, nextSurf.x2 - pad);
          } else if (nextSurf.kind === 'wall') {
            wp.x = nextSurf.x1;
            wp.y = clamp(wp.y, nextSurf.y1 + pad, nextSurf.y2 - pad);
          }
          touched = true;
        }
      }
      if (touched) {
        for (let i = 1; i < wps.length; i += 1) {
          const prevWp = wps[i - 1];
          const curWp = wps[i];
          if (curWp && (curWp.edgeType === 'jump' || curWp.edgeType === 'drop' || curWp.edgeType === 'stepUp')) {
            curWp.jumpMeta = createJumpMeta(prevWp, curWp, profile, curWp.edgeType === 'drop');
          }
        }
      }
    }

    function startGravityDropToFloor(pet, targetFloor, profile) {
      if (!targetFloor) return;
      const pad = M.min(18, M.max(4, targetFloor.length * 0.15));
      const tx = clamp(pet.x, targetFloor.x1 + pad, targetFloor.x2 - pad);
      const ty = targetFloor.y1;
      if (M.abs(ty - pet.y) <= 4) {
        pet.x = tx;
        pet.y = ty;
        pet.surfaceId = targetFloor.id;
        pet.surfaceKind = 'floor';
        pet.surfaceOrientation = 'floor';
        pet.inDrop = false;
        pet.route = null;
        pet.waypointIdx = 0;
        pet.segElapsed = 0;
        return;
      }
      const startPt = { x: pet.x, y: pet.y, surfaceId: null, surfaceKind: 'air', edgeType: 'start' };
      const endPt = { x: tx, y: ty, surfaceId: targetFloor.id, surfaceKind: 'floor', edgeType: 'drop' };
      const jm = createJumpMeta(startPt, endPt, profile, true);
      endPt.jumpMeta = jm;
      pet.route = {
        species: profile.species,
        mode: 'drop',
        reachable: true,
        isAerial: false,
        totalDistance: jm.span,
        waypoints: [startPt, endPt],
      };
      pet.waypointIdx = 0;
      pet.segElapsed = 0;
      pet.surfaceId = null;
      pet.surfaceKind = 'air';
      pet.surfaceOrientation = 'air';
      pet.inDrop = true;
      summary.dropsInitiated += 1;
    }

    for (let i = 0; i < petsList.length; i += 1) {
      const pet = petsList[i];
      if (!pet) continue;
      if (pet.stage === 'spawning' || pet.stage === 'retiring' || pet.stage === 'retired') continue;

      const profile = getSpeciesPhysics(pet.species);

      // Airborne flying Pi: keep clamped safely inside updated workspace bounds (out of left sidebar unless homing/spawning) & track moving landing floor
      if (profile.canFly && pet.surfaceKind === 'air') {
        const airMinX = pet.stage === 'homing' || pet.stage === 'spawning' || pet.dragging ? 16 : getAerialWorkspaceMinX(nextTerrain);
        pet.x = clamp(pet.x, airMinX, vw - 16);
        pet.y = clamp(pet.y, tabBarY + 20, statusBarY - 20);
        if (pet.route && Array.isArray(pet.route.waypoints) && pet.route.waypoints.length >= 2) {
          const lastWp = pet.route.waypoints[pet.route.waypoints.length - 1];
          if (lastWp && lastWp.surfaceId && nextTerrain.surfaceById?.has(lastWp.surfaceId)) {
            const ns = nextTerrain.surfaceById.get(lastWp.surfaceId);
            if (ns && ns.kind === 'floor') {
              const pad = M.min(18, M.max(4, ns.length * 0.15));
              syncRouteForMovedSurface(pet, lastWp.surfaceId, ns, pad, profile);
            }
          }
        }
        continue;
      }

      // Active jump/drop arc: update landing endpoint if its target floor moved, never snap mid-air
      if (pet.inJumpArc || pet.inDrop) {
        if (pet.route && Array.isArray(pet.route.waypoints) && pet.route.waypoints.length >= 2) {
          const lastWp = pet.route.waypoints[pet.route.waypoints.length - 1];
          if (lastWp && lastWp.surfaceId && nextTerrain.surfaceById?.has(lastWp.surfaceId)) {
            const ns = nextTerrain.surfaceById.get(lastWp.surfaceId);
            const pad = M.min(18, M.max(4, ns.length * 0.15));
            syncRouteForMovedSurface(pet, lastWp.surfaceId, ns, pad, profile);
          }
        }
        continue;
      }

      const prevSurf = pet.surfaceId && prevTerrain?.surfaceById ? prevTerrain.surfaceById.get(pet.surfaceId) : null;

      if (pet.surfaceKind === 'wall') {
        const nextWall = findMatchingWall(prevSurf, pet);
        if (nextWall) {
          const pad = M.min(18, M.max(4, nextWall.length * 0.15));
          const oldId = pet.surfaceId;
          pet.x = nextWall.x1;
          pet.y = clamp(pet.y, nextWall.y1 + pad, nextWall.y2 - pad);
          pet.surfaceId = nextWall.id;
          pet.surfaceKind = 'wall';
          pet.surfaceOrientation = nextWall.side === 'right' ? 'wall-right' : 'wall-left';
          syncRouteForMovedSurface(pet, oldId, nextWall, pad, profile);
          summary.carriedWalls += 1;
        } else {
          // Wall disappeared (e.g., sidebar collapsed) -> smoothly drop onto nearest floor below
          const below = findNearestFloorBelow(pet.x, pet.y);
          startGravityDropToFloor(pet, below, profile);
        }
      } else {
        // Grounded on a horizontal floor (including perched Pi)
        // Check composer overlap BEFORE matching/clamping onto a carved status-bar flank so pets parked under a newly
        // mounted composer lift straight up onto floor:composer-0 instead of teleporting sideways!
        const preOverlapComp = findOverlappingComposerFloor(pet, profile);
        if (preOverlapComp && pet.surfaceId !== preOverlapComp.id) {
          const pad = M.min(18, M.max(4, preOverlapComp.length * 0.15));
          const oldId = pet.surfaceId;
          pet.y = preOverlapComp.y1;
          pet.x = clamp(pet.x, preOverlapComp.x1 + pad, preOverlapComp.x2 - pad);
          pet.surfaceId = preOverlapComp.id;
          pet.surfaceKind = 'floor';
          pet.surfaceOrientation = 'floor';
          syncRouteForMovedSurface(pet, oldId, preOverlapComp, pad, profile);
          summary.antiSinkLifts += 1;
          continue;
        }

        const nextFloor = findMatchingFloor(prevSurf, pet);
        if (nextFloor) {
          const pad = M.min(18, M.max(4, nextFloor.length * 0.15));
          const oldId = pet.surfaceId;
          pet.y = nextFloor.y1;
          pet.x = clamp(pet.x, nextFloor.x1 + pad, nextFloor.x2 - pad);
          pet.surfaceId = nextFloor.id;
          pet.surfaceKind = 'floor';
          pet.surfaceOrientation = 'floor';
          syncRouteForMovedSurface(pet, oldId, nextFloor, pad, profile);
          summary.carriedFloors += 1;
        } else if (profile.canFly) {
          // Perched Pi whose ledge vanished -> hover cleanly into air
          pet.surfaceId = null;
          pet.surfaceKind = 'air';
          pet.surfaceOrientation = 'air';
          pet.route = null;
        } else {
          // Floor disappeared (e.g., Native Chat switched to Terminal -> composer unmounted!)
          const below = findNearestFloorBelow(pet.x, pet.y);
          startGravityDropToFloor(pet, below, profile);
        }
      }

      // Anti-sink safety guard: NEVER allow any grounded non-flying pet's sprite top (pet.y - vol.h) to overlap a composer card
      if (!profile.canFly && !pet.inJumpArc && !pet.inDrop && pet.surfaceKind === 'floor') {
        const cf = findOverlappingComposerFloor(pet, profile);
        if (cf) {
          const pad = M.min(18, M.max(4, cf.length * 0.15));
          const oldId = pet.surfaceId;
          pet.y = cf.y1;
          pet.x = clamp(pet.x, cf.x1 + pad, cf.x2 - pad);
          pet.surfaceId = cf.id;
          pet.surfaceKind = 'floor';
          pet.surfaceOrientation = 'floor';
          syncRouteForMovedSurface(pet, oldId, cf, pad, profile);
          summary.antiSinkLifts += 1;
        }
      }
    }

    return summary;
  }

  // ============================================================================
  // 6b. Stage 8 Collision-Free Spot Finder, Smart Collision-Bypass & Drag/Stack Physics
  // ============================================================================

  function normalizeIgnoreIdSet(ignoreIds) {
    const set = new Set();
    if (!ignoreIds) return set;
    if (typeof ignoreIds === 'string') {
      set.add(ignoreIds);
      return set;
    }
    if (ignoreIds instanceof Set) {
      for (const id of ignoreIds) {
        if (id != null) set.add(String(id));
      }
      return set;
    }
    if (Array.isArray(ignoreIds)) {
      for (let i = 0; i < ignoreIds.length; i += 1) {
        if (ignoreIds[i] != null) set.add(String(ignoreIds[i]));
      }
    }
    return set;
  }

  function findContainingComposerFloor(terrain, x, y) {
    const floors = Array.isArray(terrain?.floors) ? terrain.floors : [];
    for (let i = 0; i < floors.length; i += 1) {
      const cf = floors[i];
      if (!cf || cf.role !== 'composer') continue;
      const compLeft = cf.rect ? M.min(cf.x1, cf.rect.x) : cf.x1;
      const compRight = cf.rect ? M.max(cf.x2, cf.rect.x + cf.rect.width) : cf.x2;
      const compBottom = cf.rect ? cf.rect.y + cf.rect.height : cf.y1 + 90;
      if (x >= compLeft - 8 && x <= compRight + 8 && y >= cf.y1 - 8 && y <= compBottom + 48) {
        return cf;
      }
    }
    return null;
  }

  function findNearestFloorBelowPoint(terrain, x, y) {
    const containingComposer = findContainingComposerFloor(terrain, x, y);
    if (containingComposer) return containingComposer;
    const floors = Array.isArray(terrain?.floors) ? terrain.floors : [];
    const hasSafeFloor = floors.some((fl) => fl && !isShallowTopFloor(fl));
    let best = null;
    let bestY = Infinity;
    for (let i = 0; i < floors.length; i += 1) {
      const f = floors[i];
      if (!f || f.y1 < y - 6) continue;
      if (hasSafeFloor && isShallowTopFloor(f)) continue;
      if (x >= f.x1 - 28 && x <= f.x2 + 28 && f.y1 < bestY) {
        bestY = f.y1;
        best = f;
      }
    }
    if (best) return best;
    const statusFloors = floors.filter((f) => f && f.role === 'statusBar');
    if (statusFloors.length > 0) {
      let nearest = statusFloors[0];
      let nearestDist = M.abs(x - clamp(x, nearest.x1, nearest.x2));
      for (let i = 1; i < statusFloors.length; i += 1) {
        const sf = statusFloors[i];
        const d = M.abs(x - clamp(x, sf.x1, sf.x2));
        if (d < nearestDist) {
          nearestDist = d;
          nearest = sf;
        }
      }
      return nearest;
    }
    const nonShallow = floors.find((f) => f && !isShallowTopFloor(f));
    if (nonShallow) return nonShallow;
    if (floors.length > 0) return floors[0];
    const fbLeft = terrain?.anchors?.leftBorderX > 40 ? terrain.anchors.leftBorderX + 2 : 0;
    const fbWidth = terrain?.viewport?.width || 1600;
    return {
      id: null,
      kind: 'floor',
      role: 'statusBar',
      x1: fbLeft,
      x2: fbWidth,
      y1: terrain?.statusBarY || 976,
      y2: terrain?.statusBarY || 976,
      length: M.max(0, fbWidth - fbLeft),
    };
  }

  function findClearFloorSpot(terrain, preferredX, surfaceId, species, occupiedPets = [], opts = {}) {
    let floor = null;
    if (surfaceId && terrain?.surfaceById?.has(surfaceId)) {
      const candidate = terrain.surfaceById.get(surfaceId);
      if (candidate && candidate.kind === 'floor') floor = candidate;
    }
    const prefX = isFin(Number(preferredX)) ? Number(preferredX) : (terrain?.viewport?.width || 1600) * 0.5;
    if (!floor && terrain && Array.isArray(terrain.floors) && terrain.floors.length > 0) {
      const nearest = findNearestSurface(
        terrain,
        { x: prefX, y: isFin(Number(opts.preferredY)) ? Number(opts.preferredY) : (terrain.statusBarY || 976) },
        { allowWalls: false, allowFloors: true }
      );
      floor = nearest?.surface || terrain.floors[0];
    }
    if (!floor) {
      return {
        x: M.round(prefX),
        y: isFin(Number(opts.preferredY)) ? M.round(Number(opts.preferredY)) : 976,
        surfaceId: surfaceId || null,
        foundClear: true,
      };
    }

    const vol = getSpeciesVolume(species);
    const halfW = vol.w * 0.5;
    const rawMinX = floor.x1 + halfW + 4;
    const rawMaxX = floor.x2 - halfW - 4;
    const minX = rawMinX <= rawMaxX ? rawMinX : (floor.x1 + floor.x2) * 0.5;
    const maxX = rawMinX <= rawMaxX ? rawMaxX : (floor.x1 + floor.x2) * 0.5;
    const startX = clamp(prefX, minX, maxX);
    const pad = isFin(Number(opts.pad)) ? Number(opts.pad) : 4;
    const step = M.max(4, Number(opts.step) || 16);
    const ignoreSet = normalizeIgnoreIdSet(opts.ignoreIds);

    const occList = Array.isArray(occupiedPets) ? occupiedPets : [];
    const blockerBoxes = [];
    for (let i = 0; i < occList.length; i += 1) {
      const p = occList[i];
      if (!p) continue;
      const pid = p.sessionId != null ? String(p.sessionId) : p.id != null ? String(p.id) : null;
      if (pid && ignoreSet.has(pid)) continue;
      if (p.dragging === true || p.isDragging === true) continue;
      if ((Number(p.stackIndex) || 0) > 0) continue;
      if (p.stage === 'retired' || p.stage === 'retiring') continue;
      if (p.surfaceOrientation === 'wall-left' || p.surfaceOrientation === 'wall-right' || p.surfaceKind === 'wall') continue;
      if (p.surfaceKind === 'air' || p.surfaceOrientation === 'air') continue;
      blockerBoxes.push(getPetBoundingBox({ ...p, surfaceOrientation: 'floor' }));
    }

    const maxOffsetSteps = M.ceil((maxX - minX) / step) + 2;
    const tried = new Set();
    let bestFallbackX = startX;
    let bestOverlapScore = Infinity;

    function testCandidate(candX) {
      if (candX < minX - 1e-6 || candX > maxX + 1e-6) return false;
      const key = M.round(candX * 4);
      if (tried.has(key)) return false;
      tried.add(key);

      const candBox = getPetBoundingBox({ x: candX, y: floor.y1, species, surfaceOrientation: 'floor' });
      let totalOverlap = 0;
      for (let b = 0; b < blockerBoxes.length; b += 1) {
        const ov = boxesOverlap(candBox, blockerBoxes[b], pad);
        if (ov.overlaps) {
          totalOverlap += ov.overlapX * ov.overlapY;
        }
      }
      if (totalOverlap === 0) return true;
      if (totalOverlap < bestOverlapScore) {
        bestOverlapScore = totalOverlap;
        bestFallbackX = candX;
      }
      return false;
    }

    if (testCandidate(startX)) {
      return { x: M.round(startX), y: floor.y1, surfaceId: floor.id, foundClear: true };
    }

    for (let k = 1; k <= maxOffsetSteps; k += 1) {
      const rightX = startX + k * step;
      if (testCandidate(rightX)) {
        return { x: M.round(rightX), y: floor.y1, surfaceId: floor.id, foundClear: true };
      }
      const leftX = startX - k * step;
      if (testCandidate(leftX)) {
        return { x: M.round(leftX), y: floor.y1, surfaceId: floor.id, foundClear: true };
      }
    }

    // Final boundary edge checks
    if (testCandidate(minX)) {
      return { x: M.round(minX), y: floor.y1, surfaceId: floor.id, foundClear: true };
    }
    if (testCandidate(maxX)) {
      return { x: M.round(maxX), y: floor.y1, surfaceId: floor.id, foundClear: true };
    }

    return {
      x: M.round(clamp(bestFallbackX, minX, maxX)),
      y: floor.y1,
      surfaceId: floor.id,
      foundClear: false,
    };
  }

  function planCollisionBypass(mover, blocker, terrain, desiredDirX = 1, opts = {}) {
    const profile = getSpeciesPhysics(mover?.species || mover?.agent);
    const blockerSpecies = resolveAgentSpecies(blocker?.species || blocker?.agent);
    const boxA = getPetBoundingBox(mover);
    const boxB = getPetBoundingBox(blocker);
    const dir = (Number(desiredDirX) || 0) >= 0 ? 1 : -1;
    const vw = terrain?.viewport?.width || 1600;
    const vh = terrain?.viewport?.height || 1000;
    const tabBarY = terrain?.tabBarY || 38;
    const orientA = String(mover?.surfaceOrientation || (mover?.surfaceKind === 'wall' ? 'wall-left' : 'floor')).toLowerCase();
    const isWall = mover?.surfaceKind === 'wall' || orientA === 'wall-left' || orientA === 'wall-right';
    const yieldPose = blockerSpecies === 'cat' || blockerSpecies === 'whale' || blockerSpecies === 'pi' ? 'loaf' : 'squash';

    // Vertical Wall Bypass -> Polite Pass along Y arching cleanly into open workspace
    if (isWall) {
      let wall = null;
      if (mover?.surfaceId && terrain?.surfaceById?.has(mover.surfaceId)) {
        const s = terrain.surfaceById.get(mover.surfaceId);
        if (s && s.kind === 'wall') wall = s;
      }
      if (!wall && blocker?.surfaceId && terrain?.surfaceById?.has(blocker.surfaceId)) {
        const s = terrain.surfaceById.get(blocker.surfaceId);
        if (s && s.kind === 'wall') wall = s;
      }
      if (!wall && terrain?.walls?.length) {
        const near = findNearestSurface(terrain, { x: mover.x, y: mover.y }, { allowWalls: true, allowFloors: false });
        wall = near?.surface || null;
      }

      const halfH = boxA.h * 0.5;
      const minY = wall ? wall.y1 + halfH + 4 : tabBarY + halfH + 4;
      const maxY = wall ? wall.y2 - halfH - 4 : (terrain?.statusBarY || vh - 24) - halfH - 4;
      const desiredDirY = isFin(Number(opts.desiredDirY))
        ? (Number(opts.desiredDirY) >= 0 ? 1 : -1)
        : isFin(Number(mover?.vy)) && M.abs(Number(mover.vy)) > 0.5
        ? (Number(mover.vy) >= 0 ? 1 : -1)
        : blocker.y >= mover.y
        ? 1
        : -1;

      const passOffsetY = (boxA.h + boxB.h) * 0.5 + 14;
      const minClearY = (boxA.h + boxB.h) * 0.5 + 4;
      const rawTargetY = blocker.y + desiredDirY * passOffsetY;
      const canLandFarSideWall =
        (desiredDirY > 0 ? rawTargetY <= maxY : rawTargetY >= minY) &&
        M.abs(clamp(rawTargetY, minY, maxY) - blocker.y) >= minClearY;
      const endX = wall ? wall.x1 : mover.x;
      const side = wall?.side || (orientA === 'wall-right' ? 'right' : 'left');

      if (!canLandFarSideWall) {
        return {
          kind: 'yield_turn',
          durationSec: 0.7,
          startX: mover.x,
          startY: mover.y,
          endX: mover.x,
          endY: mover.y,
          turnDir: -desiredDirY,
          turnDirY: -desiredDirY,
          surfaceId: wall ? wall.id : mover?.surfaceId || null,
          surfaceKind: 'wall',
          archLiftPx: 0,
          archOutPx: 0,
          yieldPose: 'wave',
          passPose: 'lookNod',
        };
      }

      const endY = clamp(rawTargetY, minY, maxY);
      const wallDist = M.hypot(endX - mover.x, endY - mover.y);
      const wallPassSpeed = clamp((Number(profile.speed) || 65) * 1.35, 56, 115);
      const wallDur = +clamp(wallDist / wallPassSpeed, 0.55, 2.2).toFixed(3);

      return {
        kind: 'polite_pass',
        durationSec: wallDur,
        startX: mover.x,
        startY: mover.y,
        endX: M.round(endX),
        endY: M.round(endY),
        surfaceId: wall ? wall.id : mover?.surfaceId || null,
        surfaceKind: 'wall',
        archLiftPx: 0,
        archOutPx: side === 'right' ? -14 : 14,
        yieldPose,
        passPose: 'lookNod',
      };
    }

    // Horizontal Floor / Air Bypass
    let surface = null;
    if (mover?.surfaceId && terrain?.surfaceById?.has(mover.surfaceId)) {
      const s = terrain.surfaceById.get(mover.surfaceId);
      if (s && s.kind === 'floor') surface = s;
    }
    if (!surface && blocker?.surfaceId && terrain?.surfaceById?.has(blocker.surfaceId)) {
      const s = terrain.surfaceById.get(blocker.surfaceId);
      if (s && s.kind === 'floor') surface = s;
    }
    if (!surface && terrain?.floors?.length) {
      const near = findNearestSurface(terrain, { x: blocker.x, y: blocker.y }, { allowWalls: false, allowFloors: true });
      surface = near?.surface || null;
    }

    const halfW = boxA.w * 0.5;
    const floorY = surface ? surface.y1 : mover.y;
    const rawMinX = surface ? surface.x1 + halfW + 4 : halfW + 4;
    const rawMaxX = surface ? surface.x2 - halfW - 4 : vw - halfW - 4;
    const minX = rawMinX <= rawMaxX ? rawMinX : (rawMinX + rawMaxX) * 0.5;
    const maxX = rawMinX <= rawMaxX ? rawMaxX : (rawMinX + rawMaxX) * 0.5;
    const rawLandX = blocker.x + dir * ((boxA.w + boxB.w) * 0.5 + 22);
    const farSideThreshold = blocker.x + dir * ((boxA.w + boxB.w) * 0.5 + 4);

    // Check far-side landing clearance using findClearFloorSpot
    const ignoreIds = [mover?.sessionId, mover?.id].filter((v) => v != null);
    const occInput = Array.isArray(opts.occupiedPets) ? opts.occupiedPets : [blocker];
    const hasBlocker = occInput.some((p) => p === blocker || (blocker?.sessionId && p?.sessionId === blocker.sessionId));
    const occupied = hasBlocker ? occInput : [...occInput, blocker];

    let landX = clamp(rawLandX, minX, maxX);
    let canLandFarSide = dir > 0 ? rawLandX <= maxX : rawLandX >= minX;

    if (canLandFarSide && surface) {
      const clearSpot = findClearFloorSpot(terrain, rawLandX, surface.id, profile.species, occupied, {
        ignoreIds,
        pad: 4,
      });
      const spotIsFarSide = dir > 0 ? clearSpot.x >= farSideThreshold : clearSpot.x <= farSideThreshold;
      if (clearSpot.foundClear && spotIsFarSide) {
        landX = clamp(clearSpot.x, minX, maxX);
      } else if (!clearSpot.foundClear) {
        canLandFarSide = false;
      } else {
        // Clear spot jumped to the near side of blocker -> test direct clamped far-side spot
        const directClear = findClearFloorSpot(terrain, clamp(rawLandX, minX, maxX), surface.id, profile.species, occupied, {
          ignoreIds,
          pad: 2,
          step: 8,
        });
        const directFar = dir > 0 ? directClear.x >= farSideThreshold : directClear.x <= farSideThreshold;
        if (directClear.foundClear && directFar) {
          landX = clamp(directClear.x, minX, maxX);
        } else {
          canLandFarSide = false;
        }
      }
    }

    // Compute real headroom above blocker (respects BOTH top tabBar AND overhead UI divider ledges for ALL variants!)
    const tabHeadroom = boxB.top - tabBarY;
    const dividerHeadroom = computeHeadroomAbove(terrain, blocker.x, boxB.top, surface ? surface.id : null);
    const headroomPx = M.max(0, M.min(tabHeadroom, dividerHeadroom));
    const overheadY = M.max(tabBarY, boxB.top - headroomPx);

    // Case A — Aerial Swoop-Over (Pi Hummingbird / canFly) — Variant 3: steep upward bank +40..54px over peer (head-safe!)
    if (profile.canFly) {
      const minSafeY = M.max(tabBarY + boxA.h + 8, overheadY + boxA.h + 6);
      const landOnFloor = Boolean(surface && canLandFarSide);
      const swoopEndX = landOnFloor
        ? clamp(landX, minX, maxX)
        : clamp(blocker.x - dir * 16, minX, maxX);
      const swoopEndY = landOnFloor
        ? floorY
        : clamp(boxB.top - 42, minSafeY, M.max(minSafeY, (surface ? floorY : mover.y) - 20));
      const desiredClimb = M.min(54, M.max(40, (surface ? floorY : mover.y) - boxB.top + 14));
      const lowRefY = M.min(mover.y, swoopEndY);
      const rawApexTarget = M.min(boxB.top - 32, lowRefY - desiredClimb);
      const apexY = minSafeY >= lowRefY
        ? lowRefY
        : clamp(rawApexTarget, minSafeY, M.max(minSafeY, lowRefY - 24));
      const midX = (mover.x + swoopEndX) * 0.5;
      const cpx = midX;
      const cpy = 2 * apexY - 0.5 * (mover.y + swoopEndY);

      const segments = 10;
      const waypoints = [{ x: mover.x, y: mover.y, surfaceId: null, surfaceKind: 'air', edgeType: 'start' }];
      let totalDistance = 0;
      let prev = { x: mover.x, y: mover.y };

      for (let i = 1; i <= segments; i += 1) {
        const t = i / segments;
        const mt = 1 - t;
        const isFinal = i === segments;
        const px = isFinal ? swoopEndX : mt * mt * mover.x + 2 * mt * t * cpx + t * t * swoopEndX;
        const py = isFinal
          ? swoopEndY
          : clamp(mt * mt * mover.y + 2 * mt * t * cpy + t * t * swoopEndY, minSafeY, vh - 8);
        const pt = { x: clamp(px, 4, vw - 4), y: py };
        totalDistance += distPt(prev, pt);
        waypoints.push({
          x: pt.x,
          y: pt.y,
          surfaceId: isFinal && landOnFloor ? surface.id : null,
          surfaceKind: isFinal && landOnFloor ? 'floor' : 'air',
          edgeType: 'fly',
        });
        prev = pt;
      }

      return {
        kind: 'swoop_over',
        yieldVariant: 'aerial_swoop',
        headroomPx: M.round(headroomPx),
        startX: mover.x,
        startY: mover.y,
        endX: M.round(swoopEndX),
        endY: M.round(swoopEndY),
        apexY: M.round(apexY),
        climbPx: M.round(M.max(0, M.max(mover.y, swoopEndY) - apexY)),
        surfaceId: landOnFloor ? surface.id : null,
        route: {
          species: profile.species,
          mode: 'bypass',
          reachable: true,
          isAerial: true,
          totalDistance,
          waypoints,
        },
      };
    }

    // Case B — Parabolic Leap-Over (Cat & Clawd) with strict head-safe ceiling clearance (minHeadY >= overheadY + 10!)
    const canSpeciesLeap = profile.species === 'cat' || profile.species === 'clawd';
    const leapEndX = M.round(clamp(landX, minX, maxX));
    const minSafeFeetY = overheadY + boxA.h + 10;
    const maxAllowedRise = M.max(0, mover.y - minSafeFeetY);
    const blockerH = M.max(0, mover.y - boxB.top);
    const baseRise = M.max(46, blockerH + 26);
    if (canSpeciesLeap && headroomPx >= 46 && maxAllowedRise >= baseRise && canLandFarSide && M.abs(leapEndX - mover.x) <= 185) {
      const endX = leapEndX;
      const dx = endX - mover.x;
      const dy = floorY - mover.y;
      const g = M.max(200, Number(profile.gravity) || 520);
      const spanX = M.max(1, M.abs(dx));
      const halfSumW = (boxA.w + boxB.w) * 0.5;
      const uExit = clamp((dir * ((blocker.x + dir * halfSumW) - mover.x)) / spanX, 0.5, 0.99);
      const factorExit = 4 * uExit * (1 - uExit);
      const exitRise = factorExit >= 0.2 ? M.ceil((blockerH + 4) / factorExit) : baseRise;
      const nearMargin = dir * ((blocker.x - dir * halfSumW) - mover.x);
      let enterRise = baseRise;
      if (nearMargin > 4) {
        const uEnter = clamp(nearMargin / spanX, 0.01, 0.5);
        const factorEnter = 4 * uEnter * (1 - uEnter);
        if (factorEnter >= 0.25) {
          enterRise = M.ceil((blockerH + 4) / factorEnter);
        }
      }
      const riseNeeded = M.min(maxAllowedRise, M.min(148, M.max(baseRise, exitRise, enterRise)));
      const vy0 = -M.sqrt(2 * g * riseNeeded);
      const disc = M.max(0, vy0 * vy0 + 2 * g * dy);
      // Enforce maxSafeDur so spanX/220 can NEVER inflate parabolic peakHeight above maxAllowedRise!
      const vyMax = -M.sqrt(2 * g * maxAllowedRise);
      const maxSafeDur = M.max(0.18, (-vyMax + M.sqrt(M.max(0, vyMax * vyMax + 2 * g * dy))) / g);
      const dur = M.min(M.max(0.18, (-vy0 + M.sqrt(disc)) / g, spanX / 220), maxSafeDur);
      const exactVy0 = (dy - 0.5 * g * dur * dur) / dur;
      const midT = dur * 0.5;
      const apexY = mover.y + exactVy0 * midT + 0.5 * g * midT * midT;
      const jumpMeta = {
        isDrop: false,
        dx,
        dy,
        span: M.hypot(dx, dy),
        gravity: g,
        vy0: exactVy0,
        peakHeight: exactVy0 < 0 ? (exactVy0 * exactVy0) / (2 * g) : riseNeeded,
        duration: dur,
      };
      const surfId = surface ? surface.id : mover?.surfaceId || null;
      const waypoints = [
        { x: mover.x, y: mover.y, surfaceId: surfId, surfaceKind: 'floor', edgeType: 'start' },
        { x: endX, y: floorY, surfaceId: surfId, surfaceKind: 'floor', edgeType: 'jump', jumpMeta },
      ];

      return {
        kind: 'leap_over',
        yieldVariant: 'leapfrog_vault',
        headroomPx: M.round(headroomPx),
        edgeType: 'jump',
        startX: mover.x,
        startY: mover.y,
        endX,
        endY: floorY,
        apexY,
        durationSec: dur,
        jumpMeta,
        surfaceId: surfId,
        route: {
          species: profile.species,
          mode: 'bypass',
          reachable: true,
          isAerial: false,
          totalDistance: jumpMeta.span,
          waypoints,
        },
      };
    }

    // Case C — Dead-End / Edge-Blocked Yield-Turn OR Expressive Multi-Phase Polite Pass (Leap-Frog Vault / Narrow Side-Step)
    if (!canLandFarSide) {
      return {
        kind: 'yield_turn',
        yieldVariant: 'yield_turn',
        headroomPx: M.round(headroomPx),
        durationSec: 0.75,
        startX: mover.x,
        startY: mover.y,
        endX: mover.x,
        endY: mover.y,
        turnDir: -dir,
        surfaceId: surface ? surface.id : mover?.surfaceId || null,
        surfaceKind: 'floor',
        archLiftPx: 0,
        archOutPx: 0,
        yieldPose: 'wave',
        passPose: 'lookNod',
      };
    }

    const politeEndX = M.round(clamp(landX, minX, maxX));
    const passDist = M.hypot(politeEndX - mover.x, floorY - mover.y);
    const passSpeed = clamp((Number(profile.speed) || 65) * 1.35, 56, 115);
    // P2-4: Account for mover vs blocker height delta (tall-over-short pairs like dragon over pi!) so head never grazes ceiling!
    const headSafeClearance = M.max(0, (mover.y - overheadY) - boxA.h - 6);
    const tallDelta = M.max(0, boxA.h - boxB.h);
    const isNarrowClearance = headroomPx < 44 + tallDelta || headSafeClearance < 36;
    const minPhaseDur = isNarrowClearance ? 1.08 : 1.24;
    const passDurationSec = +clamp(M.max(minPhaseDur, passDist / passSpeed), 0.55, 2.2).toFixed(3);
    // For Variant 1 (leapfrog_vault): expressive gravity-curved 36-44px vault arc calibrated for BOTH 60fps <= 4.3px step AND >=6px head clearance!
    // For Variant 2 (narrow_sidestep): brisk <=7.5px tiptoe scurry micro-hops (head-safe under tight ceilings!)
    const vaultWindowSec = passDurationSec * 0.58;
    const stepSafeMaxLift = M.floor((4.05 * 60 * vaultWindowSec) / 4);
    const vaultLiftPx = isNarrowClearance
      ? M.min(7.5, M.max(3, M.floor(headSafeClearance)))
      : clamp(M.min(44, M.floor(headSafeClearance), stepSafeMaxLift), 36, 44);

    return {
      kind: 'polite_pass',
      yieldVariant: isNarrowClearance ? 'narrow_sidestep' : 'leapfrog_vault',
      headroomPx: M.round(headroomPx),
      durationSec: passDurationSec,
      startX: mover.x,
      startY: mover.y,
      endX: politeEndX,
      endY: floorY,
      surfaceId: surface ? surface.id : mover?.surfaceId || null,
      surfaceKind: 'floor',
      archLiftPx: 8,
      vaultPeakPx: vaultLiftPx,
      archOutPx: 0,
      yieldPose,
      passPose: 'lookNod',
    };
  }

  function detectDragHoverPreview(dragPt, draggedPet, otherPets = [], terrain, opts = {}) {
    const pt = { x: Number(dragPt?.x) || 0, y: Number(dragPt?.y) || 0 };
    const maxStackHeight = isFin(Number(opts.maxStackHeight)) ? M.max(1, M.floor(Number(opts.maxStackHeight))) : 4;
    const draggedId = draggedPet?.sessionId != null ? String(draggedPet.sessionId) : draggedPet?.id != null ? String(draggedPet.id) : null;
    const draggedSpecies = resolveAgentSpecies(draggedPet?.species || draggedPet?.agent);
    const volDragged = getSpeciesVolume(draggedSpecies);
    const list = Array.isArray(otherPets) ? otherPets : [];

    const petById = new Map();
    for (let i = 0; i < list.length; i += 1) {
      const p = list[i];
      if (!p) continue;
      if (p.sessionId != null) petById.set(String(p.sessionId), p);
      if (p.id != null) petById.set(String(p.id), p);
    }

    function isEligibleStackMember(p) {
      if (!p) return false;
      const pid = p.sessionId != null ? String(p.sessionId) : p.id != null ? String(p.id) : null;
      if (draggedId && pid === draggedId) return false;
      if (p.visible === false) return false;
      if (p.dragging === true || p.isDragging === true) return false;
      if (p.stage === 'retiring' || p.stage === 'retired' || p.stage === 'spawning' || p.stage === 'homing') return false;
      if (p.surfaceKind === 'wall' || p.surfaceOrientation === 'wall-left' || p.surfaceOrientation === 'wall-right') return false;
      const isPerchedStack = p.surfaceKind === 'stack' || p.surfaceOrientation === 'stack' || Boolean(p.stackBelowId);
      if (!isPerchedStack && (p.surfaceKind === 'air' || p.surfaceOrientation === 'air' || p.inJumpArc || p.inDrop)) {
        return false;
      }
      return true;
    }

    // 1) Stack Capture FIRST
    const visitedTops = new Set();
    let bestStack = null;
    let bestStackDist = Infinity;

    for (let i = 0; i < list.length; i += 1) {
      const cand = list[i];
      if (!isEligibleStackMember(cand)) continue;

      // Walk down stackBelowId to base pet
      let base = cand;
      const seenDown = new Set([base]);
      let guard = 0;
      while (base.stackBelowId != null && guard++ < 16) {
        const below = petById.get(String(base.stackBelowId));
        if (!below || seenDown.has(below) || !isEligibleStackMember(below)) break;
        seenDown.add(below);
        base = below;
      }

      // Walk up stackAboveId to topmost pet in column and count towerHeight
      let topPet = base;
      let towerH = 1;
      const seenUp = new Set([topPet]);
      guard = 0;
      while (topPet.stackAboveId != null && guard++ < 16) {
        const above = petById.get(String(topPet.stackAboveId));
        if (!above || seenUp.has(above) || !isEligibleStackMember(above)) break;
        seenUp.add(above);
        topPet = above;
        towerH += 1;
      }

      const topId = topPet.sessionId != null ? String(topPet.sessionId) : topPet.id != null ? String(topPet.id) : `idx-${i}`;
      if (visitedTops.has(topId)) continue;
      visitedTops.add(topId);

      if (towerH >= maxStackHeight) continue;

      const volTop = getSpeciesVolume(topPet.species || topPet.agent);
      const topBox = getPetBoundingBox({ ...topPet, surfaceOrientation: 'floor' });
      const horizOk = M.abs(pt.x - topPet.x) <= (volDragged.w + volTop.w) * 0.62;
      const vertOk = pt.y >= topBox.top - 64 && pt.y <= topBox.bottom + 18;
      if (!horizOk || !vertOk) continue;

      const d = M.hypot(pt.x - topPet.x, pt.y - topBox.top);
      if (d < bestStackDist) {
        bestStackDist = d;
        bestStack = {
          kind: 'stack',
          targetPetId: topPet.sessionId ?? topPet.id,
          towerHeight: towerH,
          x: topPet.x,
          y: topPet.y - getStackHeadHeight(topPet.species || topPet.agent),
          width: volTop.w,
        };
      }
    }

    if (bestStack) return bestStack;

    // 2) Wall Snap for Wall-Climbers (Cat, Clawd)
    const canSnapWall = draggedSpecies === 'cat' || draggedSpecies === 'clawd';
    if (canSnapWall && Array.isArray(terrain?.walls)) {
      let bestWall = null;
      let bestWallDist = Infinity;
      for (let i = 0; i < terrain.walls.length; i += 1) {
        const w = terrain.walls[i];
        if (!w || w.role === 'viewportWall') continue;
        const dx = M.abs(pt.x - w.x1);
        if (dx <= 28 && pt.y >= w.y1 + 22 && pt.y <= w.y2 - 22) {
          if (dx < bestWallDist) {
            bestWallDist = dx;
            bestWall = w;
          }
        }
      }
      if (bestWall) {
        return {
          kind: 'wall',
          surfaceId: bestWall.id,
          side: bestWall.side,
          x: bestWall.x1,
          y: clamp(pt.y, bestWall.y1 + 24, bestWall.y2 - 24),
        };
      }
    }

    // 3) Default Floor Landing Preview
    const nearestFloorBelow = findNearestFloorBelowPoint(terrain, pt.x, pt.y);
    return {
      kind: 'floor',
      x: clamp(pt.x, nearestFloorBelow.x1, nearestFloorBelow.x2),
      y: nearestFloorBelow.y1,
      surfaceId: nearestFloorBelow.id,
    };
  }

  function findClearWallY(wall, preferredY, species, otherPets, ignoreId) {
    const vol = getSpeciesVolume(species);
    const halfSpan = vol.w * 0.5;
    const minY = wall ? wall.y1 + M.max(24, halfSpan + 4) : preferredY;
    const maxY = wall ? wall.y2 - M.max(24, halfSpan + 4) : preferredY;
    const startY = minY <= maxY ? clamp(preferredY, minY, maxY) : (minY + maxY) * 0.5;
    const orient = wall?.side === 'right' ? 'wall-right' : 'wall-left';
    const wallX = wall ? wall.x1 : 0;

    const blockerBoxes = [];
    const list = Array.isArray(otherPets) ? otherPets : [];
    for (let i = 0; i < list.length; i += 1) {
      const p = list[i];
      if (!p) continue;
      const pid = p.sessionId != null ? String(p.sessionId) : p.id != null ? String(p.id) : null;
      if (ignoreId && pid === ignoreId) continue;
      if (p.dragging === true || p.isDragging === true || p.stage === 'retired' || p.stage === 'retiring') continue;
      const sameWall = (wall && p.surfaceId === wall.id) || (p.surfaceOrientation === orient && M.abs((Number(p.x) || 0) - wallX) <= 12);
      if (!sameWall) continue;
      blockerBoxes.push(getPetBoundingBox({ ...p, x: wallX, surfaceOrientation: orient }));
    }

    if (blockerBoxes.length === 0) return M.round(startY);

    const step = 16;
    const maxSteps = M.ceil(M.abs(maxY - minY) / step) + 2;
    const isClear = (candY) => {
      if (candY < minY - 1e-6 || candY > maxY + 1e-6) return false;
      const box = getPetBoundingBox({ x: wallX, y: candY, species, surfaceOrientation: orient });
      for (let b = 0; b < blockerBoxes.length; b += 1) {
        if (boxesOverlap(box, blockerBoxes[b], 4).overlaps) return false;
      }
      return true;
    };

    if (isClear(startY)) return M.round(startY);
    for (let k = 1; k <= maxSteps; k += 1) {
      if (isClear(startY + k * step)) return M.round(startY + k * step);
      if (isClear(startY - k * step)) return M.round(startY - k * step);
    }
    return M.round(startY);
  }

  function computeDragReleaseTarget(dropPt, releaseVel, draggedPet, otherPets = [], terrain, opts = {}) {
    const pt = { x: Number(dropPt?.x) || 0, y: Number(dropPt?.y) || 0 };
    const vel = { vx: Number(releaseVel?.vx) || 0, vy: Number(releaseVel?.vy) || 0 };
    const draggedId = draggedPet?.sessionId != null ? String(draggedPet.sessionId) : draggedPet?.id != null ? String(draggedPet.id) : null;
    const draggedSpecies = resolveAgentSpecies(draggedPet?.species || draggedPet?.agent);
    const profile = getSpeciesPhysics(draggedSpecies);

    const preview = detectDragHoverPreview(pt, draggedPet, otherPets, terrain, opts);
    if (preview.kind === 'stack') {
      return {
        kind: 'stack',
        targetPetId: preview.targetPetId,
        towerHeight: preview.towerHeight,
        snapX: preview.x,
        snapY: preview.y,
      };
    }

    if (preview.kind === 'wall') {
      const wall = preview.surfaceId && terrain?.surfaceById?.get(preview.surfaceId) || null;
      const clearY = findClearWallY(wall, preview.y, draggedSpecies, otherPets, draggedId);
      return {
        kind: 'wall',
        surfaceId: preview.surfaceId,
        side: preview.side,
        x: preview.x,
        y: clearY,
      };
    }

    const nearestFloorBelow = findNearestFloorBelowPoint(terrain, pt.x, pt.y);
    if (profile.canFly && pt.y < nearestFloorBelow.y1 - 24) {
      return {
        kind: 'air_glide',
        vx: clamp(vel.vx * 0.45, -180, 180),
        vy: clamp(vel.vy * 0.35, -120, 120),
      };
    }

    return {
      kind: 'toss_fall',
      vx: clamp(vel.vx * 0.55, -240, 240),
      vy: clamp(vel.vy * 0.45, -210, 120),
      gravity: 680,
      targetFloorId: nearestFloorBelow.id,
      targetFloorY: nearestFloorBelow.y1,
    };
  }

  // ============================================================================
  // 7. Public Module Export (Node CJS + Window Global)
  // ============================================================================

  const api = Object.freeze({
    AGENT_TO_SPECIES,
    SPECIES_LIST,
    SPECIES_META,
    SPECIES_PHYSICS,
    SPECIES_VOLUME,
    resolveAgentSpecies,
    getSpeciesPhysics,
    getSpeciesVolume,
    getStackHeadHeight,
    getPetBoundingBox,
    boxesOverlap,
    findClearFloorSpot,
    planCollisionBypass,
    detectDragHoverPreview,
    computeDragReleaseTarget,
    extractOrcaTerrain,
    parseCssColorAlpha,
    parseCssColorRgba,
    clearTerrainCaches,
    dispose: clearTerrainCaches,
    computeHeadroomAbove,
    isShallowTopFloor,
    getRoamableFloors,
    getAerialWorkspaceMinX,
    resolveHomePortal,
    findNearestSurface,
    findNearestFloorBelowPoint,
    pickForegroundLedgePoint,
    computePointerSidestep,
    createJumpMeta,
    computeTerrainRoute,
    advanceAlongRoute,
    reconcilePetsWithTerrain,
  });

  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  G.__ORCA_PRISM_TERRAIN__ = api;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__ORCA_PRISM_TERRAIN__ = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
