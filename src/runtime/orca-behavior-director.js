// Obsidian Prism Orca Companion — Deep Behavior & Emotion Choreography Engine
// Maps live conversation states, concrete tools, slash commands, error/recovery arcs, completions,
// ledge geometry, social encounters, and rich idle micro-drama onto 100% verbatim vendor rig poses.
// Zero third-party dependencies. Zero internal timers. Dual Node (CommonJS) & Browser global export.
(function (root) {
  'use strict';

  const G =
    root ||
    (typeof globalThis !== 'undefined'
      ? globalThis
      : typeof window !== 'undefined'
        ? window
        : {});

  const M = Math;
  const clamp = (v, lo, hi) => M.max(lo, M.min(hi, v));
  const isFn = (v) => typeof v === 'function';
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ============================================================================
  // 1. Exhaustive Verbatim Vendor Rig Inventory (57 Base Poses + Idle Variants + SYMS)
  // Verified 1:1 against vendor/dual-mascot-rig.js, vendor/pi-hummingbird-rig.js,
  // and vendor/faithful-32px-originals.js. Zero invented pose keys.
  // ============================================================================

  const ALL_BASE_POSES = Object.freeze([
    // Core / locomotion / posture (5)
    'idle', 'walk', 'squash', 'flat', 'balance',
    // Focus / gaze / reading / writing (6)
    'gaze', 'lookNod', 'peek', 'tilt', 'readAlong', 'write',
    // Resting / sleep / cozy (6)
    'sleep', 'loaf', 'yawn', 'stretch', 'yawnStretch', 'catStretch',
    // Playful / daily micro-drama & stories (14)
    'groom', 'polish', 'plant', 'butterfly', 'chaseDot', 'dangle',
    'jiggle', 'spinHop', 'letter', 'eat', 'eatFish', 'nightSip',
    'feedCoffee', 'feedDonut',
    // Social / expressive emotions (10)
    'happy', 'pet', 'wow', 'wave', 'chatGreet', 'salute',
    'cheerSticks', 'angry', 'sulk', 'worry',
    // Alert / species signatures / special actions (6)
    'siren', 'onFire', 'dragonFlame', 'whaleSpout', 'rickroll', 'carry',
    // All 10 official slash actions (10)
    'slashPlan', 'slashGoal', 'slashBoost', 'slashTeam', 'slashBrowser',
    'slashCompact', 'slashSchedule', 'slashGrill', 'slashLearnBook', 'slashLearnBulb',
  ]);

  const SLASH_POSES = Object.freeze([
    'slashPlan', 'slashGoal', 'slashBoost', 'slashTeam', 'slashBrowser',
    'slashCompact', 'slashSchedule', 'slashGrill', 'slashLearnBook', 'slashLearnBulb',
  ]);

  // Exact per-species unsupported/no-op exclusions derived directly from dual-mascot-rig.js scope flags:
  //   S: cat-only (catStretch, chaseDot)
  //   K: felineRig (cat, dragon, whale — excludes clawd) (groom)
  //   C: clawd-only (carry)
  //   loaf recipe: cat & whale only (plus native handler on pi)
  const SPECIES_EXCLUDED_POSES = Object.freeze({
    dragon: Object.freeze(['catStretch', 'chaseDot', 'loaf', 'carry']),
    cat: Object.freeze(['carry']),
    pi: Object.freeze([]),
    clawd: Object.freeze(['loaf', 'catStretch', 'groom', 'chaseDot']),
    whale: Object.freeze(['catStretch', 'chaseDot', 'carry']),
  });

  const DUAL_IDLE_VARIANTS = Object.freeze([
    'idle:breath', 'idle:blink', 'idle:earL', 'idle:earR', 'idle:crystal',
  ]);

  const PI_IDLE_VARIANTS = Object.freeze([
    'idle:breath', 'idle:blink', 'idle:crest', 'idle:earL', 'idle:earR', 'idle:hover', 'idle:crystal',
  ]);

  // Stage 13: Strict Medium-Appropriate Pi Pose Separation (Air vs. Ground/Stack)
  // Airborne Pi ONLY performs active open-wing/hovering/flight poses (ZERO floor-bolted desks, bowls, pots, walking legs, or tucked-wing sitting/sleeping!).
  const PI_AIR_ALLOWED_POSES = Object.freeze([
    // Hover / Flight (6)
    'idle:hover', 'slashBoost', 'carry', 'balance', 'jiggle', 'dangle',
    // Aerial Expressions / Social (12)
    'happy', 'pet', 'wow', 'angry', 'salute', 'wave', 'chatGreet',
    'spinHop', 'lookNod', 'gaze', 'tilt', 'yawn',
    // Aerial Play / Work / Alert (8)
    'butterfly', 'cheerSticks', 'slashGoal', 'slashTeam', 'slashLearnBulb',
    'siren', 'dragonFlame', 'whaleSpout',
  ]);
  const PI_AIR_ALLOWED_POSE_SET = new Set(PI_AIR_ALLOWED_POSES);

  // Grounded / Stacked Pi strictly forbids mid-air flapping/hovering poses ('dangle' permitted ONLY when dragging or nearLedgeEdge).
  const PI_GROUND_FORBIDDEN_POSES = Object.freeze([
    'idle:hover', 'carry', 'slashBoost', 'dangle',
  ]);
  const PI_GROUND_FORBIDDEN_POSE_SET = new Set(PI_GROUND_FORBIDDEN_POSES);

  const PI_AIR_POSE_REMAP = Object.freeze({
    write: 'slashGoal',
    polish: 'slashGoal',
    readAlong: 'gaze',
    slashLearnBook: 'gaze',
    slashPlan: 'slashLearnBulb',
    slashBrowser: 'gaze',
    peek: 'gaze',
    slashSchedule: 'balance',
    slashCompact: 'balance',
    slashGrill: 'tilt',
    letter: 'wave',
    eat: 'butterfly',
    eatFish: 'butterfly',
    feedCoffee: 'butterfly',
    feedDonut: 'butterfly',
    nightSip: 'butterfly',
    plant: 'butterfly',
    chaseDot: 'butterfly',
    rickroll: 'cheerSticks',
    onFire: 'angry',
    worry: 'angry',
    sulk: 'angry',
    flat: 'wow',
    squash: 'wow',
    loaf: 'idle:hover',
    sleep: 'idle:hover',
    groom: 'idle:hover',
    stretch: 'idle:hover',
    catStretch: 'idle:hover',
    yawnStretch: 'idle:hover',
    walk: 'idle:hover',
    idle: 'idle:hover',
    'idle:breath': 'idle:hover',
    'idle:blink': 'idle:hover',
    'idle:crest': 'idle:hover',
    'idle:earL': 'idle:hover',
    'idle:earR': 'idle:hover',
    'idle:crystal': 'idle:hover',
  });

  function sanitizePiPoseForSurface(pose, surfaceKind, opts = {}) {
    const raw = String(pose || '').trim() || 'idle:hover';
    const sk = String(surfaceKind || '').trim().toLowerCase();
    if (sk === 'air') {
      if (PI_AIR_ALLOWED_POSE_SET.has(raw)) return raw;
      const mapped = PI_AIR_POSE_REMAP[raw] || PI_AIR_POSE_REMAP[basePoseOf(raw)] || 'idle:hover';
      return PI_AIR_ALLOWED_POSE_SET.has(mapped) ? mapped : 'idle:hover';
    }
    if (sk === 'floor' || sk === 'stack') {
      if (raw === 'dangle') {
        return opts?.dragging === true || opts?.nearLedgeEdge === true ? 'dangle' : 'balance';
      }
      if (raw === 'idle:hover') {
        return opts?.isMoving === true ? 'walk' : (opts?.groundIdleFallback || 'idle:crest');
      }
      if (raw === 'slashBoost') {
        return 'slashGoal';
      }
      if (raw === 'carry') {
        return opts?.isMoving === true ? 'walk' : 'balance';
      }
      if (!isPoseSupportedForSpecies('pi', raw)) {
        return opts?.groundIdleFallback || 'idle:crest';
      }
      return raw;
    }
    return raw;
  }

  const SPECIES_LIST = Object.freeze(['dragon', 'cat', 'pi', 'clawd', 'whale']);

  function buildSpeciesPoseList(species) {
    const excluded = new Set(SPECIES_EXCLUDED_POSES[species] || []);
    return Object.freeze(ALL_BASE_POSES.filter((p) => !excluded.has(p)));
  }

  const SPECIES_CATALOG = Object.freeze({
    dragon: Object.freeze({
      species: 'dragon',
      agent: 'codex',
      poses: buildSpeciesPoseList('dragon'),
      poseSet: new Set(buildSpeciesPoseList('dragon')),
      idleVariants: DUAL_IDLE_VARIANTS,
      signaturePower: 'dragonFlame',
      signatureRest: 'sleep',
    }),
    cat: Object.freeze({
      species: 'cat',
      agent: 'antigravity',
      poses: buildSpeciesPoseList('cat'),
      poseSet: new Set(buildSpeciesPoseList('cat')),
      idleVariants: DUAL_IDLE_VARIANTS,
      signaturePower: 'slashGoal',
      signatureRest: 'catStretch',
    }),
    pi: Object.freeze({
      species: 'pi',
      agent: 'pi',
      poses: buildSpeciesPoseList('pi'),
      poseSet: new Set(buildSpeciesPoseList('pi')),
      idleVariants: PI_IDLE_VARIANTS,
      signaturePower: 'slashBoost',
      signatureRest: 'loaf',
    }),
    clawd: Object.freeze({
      species: 'clawd',
      agent: 'claude',
      poses: buildSpeciesPoseList('clawd'),
      poseSet: new Set(buildSpeciesPoseList('clawd')),
      idleVariants: DUAL_IDLE_VARIANTS,
      signaturePower: 'slashBoost',
      signatureRest: 'sleep',
    }),
    whale: Object.freeze({
      species: 'whale',
      agent: 'dsh',
      poses: buildSpeciesPoseList('whale'),
      poseSet: new Set(buildSpeciesPoseList('whale')),
      idleVariants: DUAL_IDLE_VARIANTS,
      signaturePower: 'whaleSpout',
      signatureRest: 'loaf',
    }),
  });

  // Shared SYMS keys verified in both dual-mascot-rig.js (SYMS) and pi-hummingbird-rig.js (PI_SYMS + SYM_ALIAS)
  const SYMS_CATALOG = Object.freeze([
    'heart', 'spark', 'z1', 'z2', 'vein', 'bang', 'q', 'note',
    'sweat', 'tilde', 'fireSpark0', 'fireSpark1', 'fireSpark2',
    'sleepBubble0', 'sleepBubble1',
  ]);

  const EMOTIONS_CATALOG = Object.freeze([
    'focus', 'curious', 'eureka', 'craft', 'power', 'explore', 'plan',
    'compact', 'rally', 'lookout', 'approval', 'question', 'alert',
    'frustrated', 'resilient', 'celebrate', 'pride', 'sigh', 'cozy',
    'playful', 'sleepy', 'affection', 'friendly', 'farewell', 'homing',
  ]);

  // Metadata mapping each verbatim pose -> default semantic prop label, emotion badge, sym, speech emoji & duration
  const POSE_META = Object.freeze({
    idle:           Object.freeze({ prop: null,         emotion: 'cozy',       sym: '',           emoji: '',   dur: 2.2 }),
    walk:           Object.freeze({ prop: null,         emotion: 'playful',    sym: '',           emoji: '',   dur: 1.6 }),
    squash:         Object.freeze({ prop: null,         emotion: 'resilient',  sym: '',           emoji: '💫', dur: 1.4 }),
    flat:           Object.freeze({ prop: null,         emotion: 'sigh',       sym: 'sweat',      emoji: '🫠', dur: 2.2 }),
    balance:        Object.freeze({ prop: null,         emotion: 'playful',    sym: 'sweat',      emoji: '⚖️', dur: 1.8 }),
    gaze:           Object.freeze({ prop: null,         emotion: 'lookout',    sym: '',           emoji: '👀', dur: 2.0 }),
    lookNod:        Object.freeze({ prop: null,         emotion: 'friendly',   sym: 'note',       emoji: '👌', dur: 1.8 }),
    peek:           Object.freeze({ prop: null,         emotion: 'curious',    sym: '',           emoji: '🫣', dur: 2.0 }),
    tilt:           Object.freeze({ prop: null,         emotion: 'curious',    sym: 'q',          emoji: '🤔', dur: 1.9 }),
    readAlong:      Object.freeze({ prop: 'book',       emotion: 'focus',      sym: 'note',       emoji: '📖', dur: 2.4 }),
    write:          Object.freeze({ prop: 'quill',      emotion: 'craft',      sym: '',           emoji: '✍️', dur: 2.4 }),
    sleep:          Object.freeze({ prop: 'sleepBubble',emotion: 'sleepy',     sym: 'z1',         emoji: '💤', dur: 3.4 }),
    loaf:           Object.freeze({ prop: null,         emotion: 'cozy',       sym: '',           emoji: '🍞', dur: 3.0 }),
    yawn:           Object.freeze({ prop: null,         emotion: 'sleepy',     sym: 'tilde',      emoji: '🥱', dur: 1.8 }),
    stretch:        Object.freeze({ prop: null,         emotion: 'cozy',       sym: 'tilde',      emoji: '✨', dur: 1.9 }),
    yawnStretch:    Object.freeze({ prop: null,         emotion: 'sleepy',     sym: 'tilde',      emoji: '🥱', dur: 2.4 }),
    catStretch:     Object.freeze({ prop: null,         emotion: 'cozy',       sym: 'tilde',      emoji: '🐱', dur: 2.4 }),
    groom:          Object.freeze({ prop: null,         emotion: 'cozy',       sym: '',           emoji: '🫧', dur: 2.2 }),
    polish:         Object.freeze({ prop: 'mug',        emotion: 'craft',      sym: 'spark',      emoji: '✨', dur: 2.2 }),
    plant:          Object.freeze({ prop: 'sprout',     emotion: 'playful',    sym: 'spark',      emoji: '🌱', dur: 3.2 }),
    butterfly:      Object.freeze({ prop: 'butterfly',  emotion: 'playful',    sym: 'spark',      emoji: '🦋', dur: 3.0 }),
    chaseDot:       Object.freeze({ prop: 'laser',      emotion: 'playful',    sym: 'spark',      emoji: '🔴', dur: 2.4 }),
    dangle:         Object.freeze({ prop: 'ledge',      emotion: 'playful',    sym: '',           emoji: '🦶', dur: 2.4 }),
    jiggle:         Object.freeze({ prop: null,         emotion: 'playful',    sym: 'note',       emoji: '⚡', dur: 1.6 }),
    spinHop:        Object.freeze({ prop: null,         emotion: 'celebrate',  sym: 'spark',      emoji: '🌀', dur: 1.5 }),
    letter:         Object.freeze({ prop: 'envelope',   emotion: 'explore',    sym: 'heart',      emoji: '✉️', dur: 2.6 }),
    eat:            Object.freeze({ prop: 'bowl',       emotion: 'cozy',       sym: 'heart',      emoji: '🍜', dur: 2.8 }),
    eatFish:        Object.freeze({ prop: 'fish',       emotion: 'cozy',       sym: 'heart',      emoji: '🐟', dur: 2.8 }),
    nightSip:       Object.freeze({ prop: 'hotCup',     emotion: 'cozy',       sym: 'tilde',      emoji: '🍵', dur: 2.6 }),
    feedCoffee:     Object.freeze({ prop: 'hotCup',     emotion: 'affection',  sym: 'heart',      emoji: '☕', dur: 2.4 }),
    feedDonut:      Object.freeze({ prop: 'donut',      emotion: 'affection',  sym: 'heart',      emoji: '🍩', dur: 2.4 }),
    happy:          Object.freeze({ prop: null,         emotion: 'celebrate',  sym: 'spark',      emoji: '😊', dur: 1.8 }),
    pet:            Object.freeze({ prop: null,         emotion: 'affection',  sym: 'heart',      emoji: '💖', dur: 1.8 }),
    wow:            Object.freeze({ prop: null,         emotion: 'eureka',     sym: 'spark',      emoji: '🤩', dur: 1.6 }),
    wave:           Object.freeze({ prop: null,         emotion: 'friendly',   sym: 'note',       emoji: '👋', dur: 1.8 }),
    chatGreet:      Object.freeze({ prop: null,         emotion: 'friendly',   sym: 'heart',      emoji: '💬', dur: 1.8 }),
    salute:         Object.freeze({ prop: null,         emotion: 'pride',      sym: 'spark',      emoji: '🫡', dur: 1.7 }),
    cheerSticks:    Object.freeze({ prop: 'sticks',     emotion: 'celebrate',  sym: 'note',       emoji: '🎉', dur: 2.0 }),
    angry:          Object.freeze({ prop: null,         emotion: 'frustrated', sym: 'vein',       emoji: '💢', dur: 1.8 }),
    sulk:           Object.freeze({ prop: null,         emotion: 'sigh',       sym: 'vein',       emoji: '😤', dur: 2.0 }),
    worry:          Object.freeze({ prop: null,         emotion: 'alert',      sym: 'sweat',      emoji: '😰', dur: 2.0 }),
    siren:          Object.freeze({ prop: 'siren',      emotion: 'alert',      sym: 'bang',       emoji: '🚨', dur: 2.2 }),
    onFire:         Object.freeze({ prop: 'fire',       emotion: 'frustrated', sym: 'fireSpark0', emoji: '🔥', dur: 2.4 }),
    dragonFlame:    Object.freeze({ prop: 'flame',      emotion: 'power',      sym: 'fireSpark1', emoji: '🔥', dur: 2.2 }),
    whaleSpout:     Object.freeze({ prop: 'spout',      emotion: 'power',      sym: 'spark',      emoji: '💧', dur: 2.2 }),
    rickroll:       Object.freeze({ prop: 'mic',        emotion: 'celebrate',  sym: 'note',       emoji: '🎤', dur: 2.6 }),
    carry:          Object.freeze({ prop: 'parcel',     emotion: 'craft',      sym: '',           emoji: '📦', dur: 2.0 }),
    slashPlan:      Object.freeze({ prop: 'blueprint',  emotion: 'plan',       sym: 'spark',      emoji: '📐', dur: 2.4 }),
    slashGoal:      Object.freeze({ prop: 'headband',   emotion: 'plan',       sym: 'spark',      emoji: '🎯', dur: 2.4 }),
    slashBoost:     Object.freeze({ prop: 'crystal',    emotion: 'power',      sym: 'spark',      emoji: '🚀', dur: 2.2 }),
    slashTeam:      Object.freeze({ prop: 'flag',       emotion: 'rally',      sym: 'spark',      emoji: '🚩', dur: 2.2 }),
    slashBrowser:   Object.freeze({ prop: 'surfboard',  emotion: 'explore',    sym: 'spark',      emoji: '🌐', dur: 2.4 }),
    slashCompact:   Object.freeze({ prop: 'cloud',      emotion: 'compact',    sym: 'spark',      emoji: '🗜️', dur: 2.4 }),
    slashSchedule:  Object.freeze({ prop: 'hourglass',  emotion: 'plan',       sym: 'note',       emoji: '⏳', dur: 2.4 }),
    slashGrill:     Object.freeze({ prop: 'spotlight',  emotion: 'curious',    sym: 'q',          emoji: '🎙️', dur: 2.2 }),
    slashLearnBook: Object.freeze({ prop: 'book',       emotion: 'focus',      sym: 'note',       emoji: '📚', dur: 2.4 }),
    slashLearnBulb: Object.freeze({ prop: 'lightbulb',  emotion: 'eureka',     sym: 'spark',      emoji: '💡', dur: 2.4 }),
  });

  const CATALOG = Object.freeze({
    allBasePoses: ALL_BASE_POSES,
    slashPoses: SLASH_POSES,
    speciesList: SPECIES_LIST,
    species: SPECIES_CATALOG,
    syms: SYMS_CATALOG,
    emotions: EMOTIONS_CATALOG,
    poseMeta: POSE_META,
    dualIdleVariants: DUAL_IDLE_VARIANTS,
    piIdleVariants: PI_IDLE_VARIANTS,
  });

  // ============================================================================
  // 2. Deterministic PRNG & Species Resolution Helpers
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
    deepseek: 'whale',
    reasonix: 'whale',
  });

  function resolveSpecies(speciesOrAgent) {
    const s = String(speciesOrAgent || 'clawd').trim().toLowerCase();
    if (hasOwn(SPECIES_CATALOG, s)) return s;
    if (hasOwn(AGENT_TO_SPECIES, s)) return AGENT_TO_SPECIES[s];
    if (s.includes('codex') || s.includes('dragon')) return 'dragon';
    if (s.includes('antigravity') || s.startsWith('agy') || s.startsWith('gemini') || s.includes('cat')) return 'cat';
    if (s === 'pi' || s === 'omp' || s.startsWith('pi-') || s.startsWith('pi_') || s.startsWith('omp-')) return 'pi';
    if (s.includes('claude') || s.includes('clawd')) return 'clawd';
    if (s.includes('dsh') || s.includes('deepseek') || s.includes('reasonix') || s.includes('whale')) return 'whale';
    return 'clawd';
  }

  function createSeededRng(seed = 202612) {
    let a = (Number(seed) || 202612) >>> 0;
    return function nextRng() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = M.imul(a ^ (a >>> 15), 1 | a);
      t = (t + M.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashStr(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = M.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function basePoseOf(poseKey) {
    const s = String(poseKey || 'idle');
    const colon = s.indexOf(':');
    return colon >= 0 ? s.slice(0, colon) : s;
  }

  function isPoseSupportedForSpecies(species, poseKey) {
    const sp = resolveSpecies(species);
    const cat = SPECIES_CATALOG[sp];
    if (!cat) return false;
    const s = String(poseKey || '');
    if (s.includes(':')) {
      return cat.idleVariants.includes(s);
    }
    return cat.poseSet.has(s);
  }

  function filterSupportedPoses(species, candidates) {
    const out = [];
    for (let i = 0; i < candidates.length; i += 1) {
      const p = candidates[i];
      if (isPoseSupportedForSpecies(species, p)) out.push(p);
    }
    return out.length > 0 ? out : ['idle'];
  }

  function resolvePiSurfaceKind(species, pet, worldCtx) {
    if (species !== 'pi') return null;
    const raw = String(pet?.surfaceKind ?? worldCtx?.surfaceKind ?? '').trim().toLowerCase();
    if (raw === 'air') return 'air';
    if (raw === 'floor' || raw === 'stack') return 'floor';
    return null;
  }

  function filterPosesForSurface(species, candidates, surfaceCtx = null) {
    const base = filterSupportedPoses(species, candidates);
    const surface = surfaceCtx && typeof surfaceCtx === 'object' ? surfaceCtx.surface : surfaceCtx;
    if (species !== 'pi' || !surface) return base;

    const out = [];
    const seen = new Set();
    const allowDangle = Boolean(surfaceCtx && (surfaceCtx.dragging || surfaceCtx.nearLedgeEdge));
    for (let i = 0; i < base.length; i += 1) {
      const p = base[i];
      if (surface === 'air') {
        if (PI_AIR_ALLOWED_POSE_SET.has(p) && !seen.has(p)) {
          seen.add(p);
          out.push(p);
        }
      } else if (surface === 'floor' || surface === 'stack') {
        const forbidden = PI_GROUND_FORBIDDEN_POSE_SET.has(p) && !(p === 'dangle' && allowDangle);
        if (!forbidden && !seen.has(p)) {
          seen.add(p);
          out.push(p);
        }
      }
    }
    if (out.length > 0) return out;
    // Fallback: semantically remap each candidate to the target medium without duplicates
    for (let i = 0; i < base.length; i += 1) {
      const remapped = sanitizePiPoseForSurface(base[i], surface, surfaceCtx || {});
      if (!seen.has(remapped)) {
        seen.add(remapped);
        out.push(remapped);
      }
    }
    return out.length > 0 ? out : [surface === 'air' ? 'idle:hover' : 'idle:crest'];
  }

  // ============================================================================
  // 3. Deep Conversation Activity & Concrete Tool Classifier
  // ============================================================================

  const TOOL_WEB_RE = /\b(?:web|search_web|browser|browsing|playwright|fetch|http|url|scrape|crawl|mcp|docs?|query-docs|browser_navigate|browser_click|browser_snapshot)\b/i;
  const TOOL_PLAN_RE = /\b(?:plan|planning|architect|architecture|spec|roadmap|design|goal|milestone|update_steps)\b/i;
  const TOOL_SCHEDULE_RE = /\b(?:schedule|cron|timer|interval|loop|remind|alarm)\b/i;
  const TOOL_COMPACT_RE = /\b(?:compact|compacting|summarize|summary|cleanup|prune|gc|compress|tidy)\b/i;
  const TOOL_LEARN_RE = /\b(?:learn|learning|memory|memory_save|memory_search|explain|study|tutorial|guide|knowledge)\b/i;
  const TOOL_GRILL_RE = /\b(?:grill|interview|review|audit|critique|inspect_diff|ask_question)\b/i;
  const TOOL_TEAM_RE = /\b(?:team|teamwork|swarm|subagent|worker|orchestrat|dispatch|invoke_subagent|send_message|delegate|parallel)\b/i;
  const TOOL_RUN_TOOL_RE = /\b(?:run_command|shell|bash|terminal|exec|execute|command)\b/i;
  const TOOL_RUN_RE = /\b(?:run_command|shell|bash|terminal|exec|execute|command|build|compile|test|vitest|jest|pytest|cargo|tsc|npm|pnpm|yarn|node|python|pip|uv|git|biliup|ffmpeg|make|webpack|vite|docker)\b/i;
  const LEADING_INSPECT_CMD_RE = /^\s*(?:git\s+(?:status|log|diff)|ls|dir|Get-ChildItem|Get-Content|Select-String|cat|head|tail|ps|netstat|node\s+-e|which|where)\b/i;
  const LEADING_SYNC_CMD_RE = /^\s*(?:npm\s+(?:install|i|ci|publish)|pnpm\s+(?:install|add|publish)|yarn\s+(?:install|add|publish)|pip\s+install|uv\s+(?:pip|sync|add)|git\s+(?:push|pull|fetch|clone)|biliup|cp|mv|copy|robocopy|rsync|scp|deploy)\b/i;
  const TOOL_HEAVY_RE = /\b(?:build|compile|bundle|webpack|vite|cargo|test|pytest|vitest|jest|docker|ffmpeg|render|train|colab|dispatch_colab|promo|video|encode|gpu|lint|typecheck|heavy|full)\b/i;
  const TOOL_INSPECT_CMD_RE = /\b(?:probe|status|inspect|check|diff|log|git\s+status|git\s+log|git\s+diff|ls|dir|Get-ChildItem|Get-Content|Select-String|cat|head|tail|ps|netstat|node\s+-e|which|where)\b/i;
  const TOOL_SYNC_CMD_RE = /\b(?:install|publish|upload|biliup|sync|push|pull|fetch|clone|download|copy|cp|mv|deploy|restart|inject)\b/i;
  const TOOL_RESPOND_RE = /\b(?:responding|replying|streaming|composing|answering|final_reply)\b/i;
  const TOOL_WRITE_RE = /\b(?:write|write_file|edit|edit_file|patch|apply_patch|refactor|replace|create|format|fix|implement|polish)\b/i;
  const TOOL_SEARCH_RE = /\b(?:grep|grep_search|glob|find|find_by_name|search|searching|ripgrep|rg|locate|fd)\b/i;
  const TOOL_READ_RE = /\b(?:read|read_file|view|view_file|list|scan|ls|cat|inspect|explore|open)\b/i;

  const CONCRETE_NON_THINK_TOOL_RE = /^(?:thinking|reasoning|think|none|null|undefined)$/i;
  const THINK_EUREKA_RE = /\b(?:eureka|jackpot|root\s+cause|aha|bingo)\b|根因|原来/i;
  const THINK_GRILL_RE = /\b(?:bug|error|fail(?:ed|ure)?|503|crash|clip(?:ping)?|overlap(?:ping)?|fix(?:ing)?|wrong|ghost|mismatch)\b|报错|异常|失败|修复|穿模|重叠|问题|缺陷/i;
  const THINK_PLAN_RE = /\b(?:plan(?:ning)?|architect(?:ure)?|design(?:ing)?|layout|scheme|strategy|roadmap|steps?)\b|方案|规划|设计|架构|步骤|排布/i;
  const THINK_READ_RE = /\b(?:inspect(?:ing)?|evaluat(?:e|ing)|audit(?:ing)?|check(?:ing)?|verif(?:y|ying)|compar(?:e|ing)|frames?|pixels?)\b|核验|审查|排查|对比|评估|检查/i;
  const THINK_DISCOVER_RE = /(?<!\bnot\s)\b(?:found|discover(?:ed|y)?)\b|发现|定位/i;
  const THINK_RESPOND_RE = /\b(?:reply(?:ing)?|answer(?:ing)?|explain(?:ing)?|summar(?:y|ize|izing)|report(?:ing)?)\b|回复|汇报|总结|告诉|解释/i;

  function classifyRunningCommand(rawKind, rawTool, rawCmd, explicitIntensity, explicitHeavy) {
    if (rawKind === 'runninginspect' || rawKind === 'running_inspect') {
      return { category: 'runningInspect', intensity: 'normal' };
    }
    if (rawKind === 'runningsync' || rawKind === 'running_sync') {
      return { category: 'runningSync', intensity: 'normal' };
    }
    if (explicitIntensity === 'heavy' || explicitIntensity === 'high' || explicitHeavy === true) {
      return { category: 'running', intensity: 'heavy' };
    }
    const cmdText = `${rawTool} ${rawCmd}`.trim();
    if (LEADING_INSPECT_CMD_RE.test(rawCmd)) {
      return { category: 'runningInspect', intensity: 'normal' };
    }
    if (LEADING_SYNC_CMD_RE.test(rawCmd)) {
      return { category: 'runningSync', intensity: 'normal' };
    }
    if (TOOL_HEAVY_RE.test(cmdText)) {
      return { category: 'running', intensity: 'heavy' };
    }
    if (TOOL_SYNC_CMD_RE.test(cmdText)) {
      return { category: 'runningSync', intensity: 'normal' };
    }
    if (TOOL_INSPECT_CMD_RE.test(cmdText)) {
      return { category: 'runningInspect', intensity: 'normal' };
    }
    return { category: 'running', intensity: explicitIntensity === 'low' || explicitIntensity === 'calm' ? 'calm' : 'normal' };
  }

  function classifyThinkingSemantics(rawThinking) {
    const t = String(rawThinking || '').trim();
    if (!t) return 'thinking';
    if (THINK_EUREKA_RE.test(t)) return 'learning';
    if (THINK_GRILL_RE.test(t)) return 'grilling';
    if (THINK_PLAN_RE.test(t)) return 'planning';
    if (THINK_READ_RE.test(t)) return 'reading';
    if (THINK_DISCOVER_RE.test(t)) return 'learning';
    if (THINK_RESPOND_RE.test(t)) return 'responding';
    return 'thinking';
  }

  function detectActivityCategory(activity = {}) {
    if (!activity || typeof activity !== 'object') {
      return {
        category: 'thinking',
        slashKey: null,
        intensity: 'normal',
        workingMode: 'active',
        errorKind: null,
        attentionKind: null,
        interrupted: false,
        subagentCount: 0,
      };
    }

    const rawKind = String(activity.activityKind || activity.actionKind || activity.kind || '').trim().toLowerCase();
    const rawStatus = String(activity.status || '').trim().toLowerCase();
    const rawTool = String(activity.toolName || activity.tool || activity.rawToolName || '').trim();
    const rawCmd = String(activity.command || activity.actionTarget || activity.target || activity.text || activity.prompt || '').trim();
    const rawSlash = String(activity.slashCommand || activity.slash || '').trim().toLowerCase().replace(/^\//, '');
    const rawThinking = String(activity.thinkingText || activity.reasoningText || '').trim();
    const workingMode = String(activity.workingMode || '').trim().toLowerCase() || 'active';
    const subagentCount = M.max(0, M.floor(Number(activity.subagentCount) || 0));
    const explicitIntensity = String(activity.intensity || '').trim().toLowerCase();
    const interrupted = Boolean(
      activity.interrupted === true ||
      rawStatus === 'cancelled' ||
      rawStatus === 'canceled' ||
      rawStatus === 'aborted' ||
      rawStatus === 'interrupted'
    );

    // Explicit attention / error sub-classification
    const rawErr = String(activity.errorType || activity.attentionKind || '').trim().toLowerCase();
    let errorKind = null;
    let attentionKind = null;
    if (
      rawStatus === 'error' ||
      rawStatus === 'failed' ||
      rawKind === 'error' ||
      rawKind === 'auth' ||
      rawErr === 'error' ||
      rawErr === 'auth' ||
      rawErr === 'rate_limit' ||
      rawErr === 'timeout' ||
      rawErr === 'crash'
    ) {
      errorKind = rawErr || (rawKind === 'auth' ? 'auth' : 'error');
      attentionKind = 'error';
    } else if (
      rawStatus === 'permission' ||
      rawStatus === 'approval' ||
      rawStatus === 'needs_approval' ||
      rawKind === 'permission' ||
      rawKind === 'approval' ||
      rawErr === 'permission' ||
      rawErr === 'approval'
    ) {
      attentionKind = 'approval';
    } else if (
      rawStatus === 'question' ||
      rawStatus === 'needs_input' ||
      rawStatus === 'waiting' ||
      rawStatus === 'attention' ||
      rawKind === 'question' ||
      rawErr === 'question' ||
      rawErr === 'waiting'
    ) {
      attentionKind = 'question';
    }

    const blob = `${rawKind} ${rawTool} ${rawCmd} ${rawSlash}`;

    // Explicit slash command matching first
    let slashKey = null;
    if (rawSlash === 'plan' || rawSlash === 'slashplan') slashKey = 'slashPlan';
    else if (rawSlash === 'goal' || rawSlash === 'slashgoal') slashKey = 'slashGoal';
    else if (rawSlash === 'boost' || rawSlash === 'slashboost') slashKey = 'slashBoost';
    else if (rawSlash === 'team' || rawSlash === 'teamwork' || rawSlash === 'swarm' || rawSlash === 'slashteam') slashKey = 'slashTeam';
    else if (rawSlash === 'browser' || rawSlash === 'slashbrowser') slashKey = 'slashBrowser';
    else if (rawSlash === 'compact' || rawSlash === 'slashcompact') slashKey = 'slashCompact';
    else if (rawSlash === 'schedule' || rawSlash === 'loop' || rawSlash === 'slashschedule') slashKey = 'slashSchedule';
    else if (rawSlash === 'grill' || rawSlash === 'grill-me' || rawSlash === 'slashgrill') slashKey = 'slashGrill';
    else if (rawSlash === 'learn' || rawSlash === 'learnbook' || rawSlash === 'slashlearnbook') slashKey = 'slashLearnBook';
    else if (rawSlash === 'learnbulb' || rawSlash === 'epiphany' || rawSlash === 'slashlearnbulb') slashKey = 'slashLearnBulb';

    const hasConcreteTool = Boolean(rawTool && !CONCRETE_NON_THINK_TOOL_RE.test(rawTool));

    // Category classification: explicit monitoring / slash / concrete tool / explicit kind before free-text command blob
    let category = 'thinking';
    let intensity = explicitIntensity === 'heavy' || explicitIntensity === 'high' ? 'heavy' : explicitIntensity === 'low' || explicitIntensity === 'calm' ? 'calm' : 'normal';

    if (workingMode === 'monitoring' || rawKind === 'monitoring' || rawKind === 'watching') {
      category = 'monitoring';
    } else if (slashKey === 'slashTeam' || subagentCount >= 1 || rawKind === 'team' || rawKind === 'swarm' || rawKind === 'subagent' || TOOL_TEAM_RE.test(rawTool)) {
      category = 'team';
      if (!slashKey) slashKey = 'slashTeam';
    } else if (slashKey === 'slashBrowser') {
      category = 'web';
    } else if (slashKey === 'slashCompact') {
      category = 'compacting';
    } else if (slashKey === 'slashSchedule') {
      category = 'scheduling';
    } else if (slashKey === 'slashPlan' || slashKey === 'slashGoal') {
      category = 'planning';
    } else if (slashKey === 'slashGrill') {
      category = 'grilling';
    } else if (slashKey === 'slashLearnBulb' || slashKey === 'slashLearnBook') {
      category = 'learning';
    } else if (slashKey === 'slashBoost') {
      category = 'running';
    } else if (
      rawKind === 'running' ||
      rawKind === 'executing' ||
      rawKind === 'runninginspect' ||
      rawKind === 'running_inspect' ||
      rawKind === 'runningsync' ||
      rawKind === 'running_sync' ||
      TOOL_RUN_TOOL_RE.test(rawTool)
    ) {
      const sub = classifyRunningCommand(rawKind, rawTool, rawCmd, explicitIntensity, activity.heavy === true);
      category = sub.category;
      intensity = sub.intensity;
    } else if (hasConcreteTool && TOOL_WEB_RE.test(rawTool)) {
      category = 'web';
      if (!slashKey) slashKey = 'slashBrowser';
    } else if (hasConcreteTool && TOOL_COMPACT_RE.test(rawTool)) {
      category = 'compacting';
      if (!slashKey) slashKey = 'slashCompact';
    } else if (hasConcreteTool && TOOL_SCHEDULE_RE.test(rawTool)) {
      category = 'scheduling';
      if (!slashKey) slashKey = 'slashSchedule';
    } else if (hasConcreteTool && TOOL_PLAN_RE.test(rawTool)) {
      category = 'planning';
      if (!slashKey) slashKey = 'slashPlan';
    } else if (hasConcreteTool && TOOL_GRILL_RE.test(rawTool)) {
      category = 'grilling';
      if (!slashKey) slashKey = 'slashGrill';
    } else if (hasConcreteTool && TOOL_LEARN_RE.test(rawTool)) {
      category = 'learning';
      if (!slashKey) slashKey = /\b(?:bulb|epiphany)\b/i.test(blob) ? 'slashLearnBulb' : 'slashLearnBook';
    } else if (hasConcreteTool && TOOL_RESPOND_RE.test(rawTool)) {
      category = 'responding';
    } else if (hasConcreteTool && TOOL_WRITE_RE.test(rawTool)) {
      category = 'writing';
    } else if (hasConcreteTool && TOOL_SEARCH_RE.test(rawTool)) {
      category = 'searching';
    } else if (hasConcreteTool && TOOL_READ_RE.test(rawTool)) {
      category = 'reading';
    } else if (rawKind === 'web' || rawKind === 'browser' || rawKind === 'browsing') {
      category = 'web';
      if (!slashKey) slashKey = 'slashBrowser';
    } else if (rawKind === 'compacting' || rawKind === 'compact') {
      category = 'compacting';
      if (!slashKey) slashKey = 'slashCompact';
    } else if (rawKind === 'scheduling') {
      category = 'scheduling';
      if (!slashKey) slashKey = 'slashSchedule';
    } else if (rawKind === 'planning' || rawKind === 'goal') {
      category = 'planning';
      if (!slashKey) slashKey = rawKind === 'goal' ? 'slashGoal' : 'slashPlan';
    } else if (rawKind === 'grilling') {
      category = 'grilling';
      if (!slashKey) slashKey = 'slashGrill';
    } else if (rawKind === 'learning') {
      category = 'learning';
      if (!slashKey) slashKey = /\b(?:bulb|epiphany)\b/i.test(blob) ? 'slashLearnBulb' : 'slashLearnBook';
    } else if (rawKind === 'responding' || rawKind === 'replying' || rawKind === 'streaming') {
      category = 'responding';
    } else if (rawKind === 'writing' || rawKind === 'editing' || rawKind === 'refactoring') {
      category = 'writing';
    } else if (rawKind === 'searching') {
      category = 'searching';
    } else if (rawKind === 'reading' || rawKind === 'inspecting') {
      category = 'reading';
    } else if (TOOL_TEAM_RE.test(blob)) {
      category = 'team';
      if (!slashKey) slashKey = 'slashTeam';
    } else if (TOOL_WEB_RE.test(blob)) {
      category = 'web';
      if (!slashKey) slashKey = 'slashBrowser';
    } else if (TOOL_COMPACT_RE.test(blob)) {
      category = 'compacting';
      if (!slashKey) slashKey = 'slashCompact';
    } else if (TOOL_SCHEDULE_RE.test(blob)) {
      category = 'scheduling';
      if (!slashKey) slashKey = 'slashSchedule';
    } else if (TOOL_PLAN_RE.test(blob)) {
      category = 'planning';
      if (!slashKey) slashKey = /\bgoal\b/i.test(blob) ? 'slashGoal' : 'slashPlan';
    } else if (TOOL_GRILL_RE.test(blob)) {
      category = 'grilling';
      if (!slashKey) slashKey = 'slashGrill';
    } else if (TOOL_LEARN_RE.test(blob)) {
      category = 'learning';
      if (!slashKey) slashKey = /\b(?:bulb|epiphany)\b/i.test(blob) ? 'slashLearnBulb' : 'slashLearnBook';
    } else if (TOOL_RUN_RE.test(blob)) {
      const sub = classifyRunningCommand(rawKind, rawTool, rawCmd, explicitIntensity, activity.heavy === true);
      category = sub.category;
      intensity = sub.intensity;
    } else if (TOOL_RESPOND_RE.test(blob)) {
      category = 'responding';
    } else if (TOOL_WRITE_RE.test(blob)) {
      category = 'writing';
    } else if (TOOL_SEARCH_RE.test(blob)) {
      category = 'searching';
    } else if (TOOL_READ_RE.test(blob)) {
      category = 'reading';
    } else {
      category = 'thinking';
    }

    // Refine open thinking using live thinkingText / reasoningText ONLY when no concrete tool is active
    if (!hasConcreteTool && category === 'thinking' && rawThinking) {
      category = classifyThinkingSemantics(rawThinking);
    }

    if (explicitIntensity === 'heavy' || explicitIntensity === 'high' || (category === 'running' && activity.heavy === true)) {
      intensity = 'heavy';
    }

    return {
      category,
      slashKey,
      intensity,
      workingMode,
      errorKind,
      attentionKind,
      interrupted,
      subagentCount,
    };
  }

  // ============================================================================
  // 4. Tightly State-Bound Pose Repertoires (Zero Random Work-Pool Chaos!)
  // ============================================================================

  const ACTIVITY_REPERTOIRES = Object.freeze({
    thinking:       Object.freeze(['tilt', 'gaze', 'slashLearnBulb']),
    reading:        Object.freeze(['readAlong', 'gaze', 'lookNod']),
    searching:      Object.freeze(['gaze', 'peek', 'readAlong']),
    writing:        Object.freeze(['write', 'polish']),
    responding:     Object.freeze(['letter', 'write', 'chatGreet']),
    running:        Object.freeze(['slashBoost', 'slashGoal', 'polish']),
    runningInspect: Object.freeze(['gaze', 'slashGrill', 'readAlong', 'peek']),
    runningSync:    Object.freeze(['carry', 'letter', 'slashBoost', 'polish']),
    runningHeavy:   Object.freeze(['dragonFlame', 'whaleSpout', 'slashBoost', 'slashGoal', 'onFire']),
    web:            Object.freeze(['slashBrowser', 'letter', 'gaze']),
    planning:       Object.freeze(['slashPlan', 'slashGoal', 'readAlong']),
    scheduling:     Object.freeze(['slashSchedule', 'slashPlan', 'lookNod']),
    compacting:     Object.freeze(['slashCompact', 'polish', 'squash']),
    learning:       Object.freeze(['slashLearnBulb', 'wow', 'slashLearnBook']),
    grilling:       Object.freeze(['slashGrill', 'tilt', 'worry']),
    team:           Object.freeze(['slashTeam', 'salute', 'chatGreet']),
    monitoring:     Object.freeze(['gaze', 'slashSchedule', 'idle:hover', 'peek']),
  });

  // Stage 13: Expressive air-only working repertoires for airborne Pi (100% inside PI_AIR_ALLOWED_POSES)
  const PI_AIR_ACTIVITY_REPERTOIRES = Object.freeze({
    thinking:       Object.freeze(['tilt', 'gaze', 'slashLearnBulb', 'idle:hover']),
    reading:        Object.freeze(['gaze', 'tilt', 'lookNod']),
    searching:      Object.freeze(['gaze', 'butterfly', 'tilt']),
    writing:        Object.freeze(['slashGoal', 'slashBoost', 'lookNod']),
    responding:     Object.freeze(['wave', 'chatGreet', 'salute']),
    running:        Object.freeze(['slashBoost', 'slashGoal', 'spinHop']),
    runningInspect: Object.freeze(['gaze', 'tilt', 'lookNod']),
    runningSync:    Object.freeze(['carry', 'slashBoost', 'slashGoal']),
    runningHeavy:   Object.freeze(['slashBoost', 'slashGoal', 'dragonFlame', 'whaleSpout']),
    web:            Object.freeze(['gaze', 'butterfly', 'tilt']),
    planning:       Object.freeze(['slashLearnBulb', 'slashGoal', 'tilt']),
    scheduling:     Object.freeze(['balance', 'idle:hover', 'gaze']),
    compacting:     Object.freeze(['balance', 'idle:hover', 'gaze']),
    learning:       Object.freeze(['slashLearnBulb', 'wow', 'gaze']),
    grilling:       Object.freeze(['tilt', 'gaze', 'angry']),
    team:           Object.freeze(['slashTeam', 'salute', 'chatGreet']),
    monitoring:     Object.freeze(['gaze', 'idle:hover', 'balance']),
  });

  const PI_AIR_ROAM_STORY_POOL = Object.freeze([
    'butterfly', 'spinHop', 'jiggle', 'balance', 'wow', 'happy', 'salute', 'gaze', 'yawn', 'idle:hover',
  ]);

  const PI_AIR_REST_POOL = Object.freeze([
    'idle:hover', 'yawn', 'gaze', 'tilt', 'balance',
  ]);

  // Base working durations (multiplied per pet by 0.82..1.18 -> authentic calm 5.2-8.5s holds, never lockstep!)
  const WORK_BEAT_DURATIONS = Object.freeze({
    thinking:       6.5,
    reading:        6.8,
    searching:      6.4,
    writing:        7.0,
    responding:     6.6,
    running:        6.4,
    runningInspect: 6.4,
    runningSync:    6.5,
    runningHeavy:   6.4,
    web:            6.6,
    planning:       7.0,
    scheduling:     6.6,
    compacting:     6.4,
    learning:       6.8,
    grilling:       6.5,
    team:           6.5,
    monitoring:     7.2,
  });

  function computeCalmIdleDuration(poseKey) {
    const base = basePoseOf(poseKey);
    const meta = POSE_META[base] || POSE_META.idle;
    return +clamp(meta.dur * 2.0, 4.2, 6.8).toFixed(2);
  }

  function getStateBehaviorMatrix(speciesFilter = null) {
    const sp = speciesFilter ? resolveSpecies(speciesFilter) : null;
    const rows = {};
    for (const [cat, rawPool] of Object.entries(ACTIVITY_REPERTOIRES)) {
      const pool = sp ? filterSupportedPoses(sp, rawPool) : [...rawPool];
      const primary =
        sp && cat === 'runningHeavy'
          ? SPECIES_CATALOG[sp].signaturePower
          : pool[0];
      const baseMeta = POSE_META[basePoseOf(primary)] || POSE_META.idle;
      rows[cat] = {
        category: cat,
        primaryPose: primary,
        poses: pool,
        emotion: baseMeta.emotion,
        prop: baseMeta.prop,
        durationSec: WORK_BEAT_DURATIONS[cat] || 4.4,
      };
    }
    return rows;
  }

  // Rich cozy & playful idle/roam story playlists (anti-repeat + coverage-boosted)
  const ROAM_STORY_POOL = Object.freeze([
    'plant', 'butterfly', 'chaseDot', 'spinHop', 'jiggle', 'balance',
    'letter', 'eat', 'eatFish', 'feedCoffee', 'feedDonut', 'polish',
    'rickroll', 'wow', 'happy', 'salute', 'carry', 'whaleSpout', 'dragonFlame',
  ]);

  const REST_COZY_POOL = Object.freeze([
    'groom', 'catStretch', 'stretch', 'yawn', 'yawnStretch', 'loaf',
    'sleep', 'nightSip', 'feedCoffee', 'feedDonut', 'squash', 'flat',
    'eat', 'eatFish', 'idle',
  ]);

  const STACK_TOWER_PERCH_POOL = Object.freeze([
    'balance', 'loaf', 'gaze', 'happy', 'sleep', 'groom', 'idle:breath',
  ]);

  const CELEBRATION_QUICK_POOL = Object.freeze([
    'cheerSticks', 'happy', 'wave', 'spinHop', 'salute', 'wow', 'jiggle',
  ]);

  const CELEBRATION_GRAND_EXTRAS = Object.freeze([
    'rickroll', 'dragonFlame', 'whaleSpout', 'slashBoost', 'eat', 'eatFish', 'feedCoffee', 'feedDonut',
  ]);

  const INTERRUPTED_SIGH_POOL = Object.freeze([
    'yawn', 'worry', 'sulk', 'flat', 'squash',
  ]);

  const ATTENTION_APPROVAL_POOL = Object.freeze([
    'wave', 'salute', 'peek', 'lookNod',
  ]);

  const ATTENTION_QUESTION_POOL = Object.freeze([
    'tilt', 'slashLearnBulb', 'slashGrill', 'peek',
  ]);

  const ERROR_DISTRESS_POOL = Object.freeze([
    'siren', 'onFire', 'angry', 'worry', 'sulk', 'flat', 'dragonFlame', 'wow',
  ]);

  const RECOVERY_BURST_POOL = Object.freeze([
    'squash', 'spinHop', 'salute', 'slashGoal', 'happy',
  ]);

  const AFFILIATED_SOCIAL_PAIRS = Object.freeze([
    Object.freeze(['spinHop', 'cheerSticks']),
    Object.freeze(['feedCoffee', 'feedDonut']),
    Object.freeze(['readAlong', 'readAlong']),
    Object.freeze(['groom', 'loaf']),
    Object.freeze(['slashTeam', 'salute']),
    Object.freeze(['chatGreet', 'happy']),
    Object.freeze(['wave', 'happy']),
  ]);

  const AFFILIATED_AIR_SAFE_SOCIAL_PAIRS = Object.freeze([
    Object.freeze(['spinHop', 'cheerSticks']),
    Object.freeze(['slashTeam', 'salute']),
    Object.freeze(['chatGreet', 'happy']),
    Object.freeze(['wave', 'happy']),
  ]);

  const UNAFFILIATED_SOCIAL_PAIRS = Object.freeze([
    Object.freeze(['lookNod', 'wave']),
    Object.freeze(['tilt', 'gaze']),
    Object.freeze(['wow', 'salute']),
  ]);

  const UNAFFILIATED_SOCIAL_POOL = Object.freeze([
    'lookNod', 'wave', 'gaze', 'tilt', 'wow', 'salute',
  ]);

  const INTERACTION_MAP = Object.freeze({
    pet:             Object.freeze({ pose: 'pet',        emotion: 'affection', sym: 'heart', emoji: '💖', dur: 1.8 }),
    feed_coffee:     Object.freeze({ pose: 'feedCoffee', emotion: 'affection', sym: 'heart', emoji: '☕', dur: 2.2 }),
    feed_donut:      Object.freeze({ pose: 'feedDonut',  emotion: 'affection', sym: 'heart', emoji: '🍩', dur: 2.2 }),
    feed_fish:       Object.freeze({ pose: 'eatFish',    emotion: 'cozy',      sym: 'heart', emoji: '🐟', dur: 2.4 }),
    feed_meal:       Object.freeze({ pose: 'eat',        emotion: 'cozy',      sym: 'heart', emoji: '🍜', dur: 2.4 }),
    night_sip:       Object.freeze({ pose: 'nightSip',   emotion: 'cozy',      sym: 'tilde', emoji: '🍵', dur: 2.4 }),
    surprise:        Object.freeze({ pose: 'wow',        emotion: 'eureka',    sym: 'bang',  emoji: '😲', dur: 1.6 }),
    dance:           Object.freeze({ pose: 'rickroll',   emotion: 'celebrate', sym: 'note',  emoji: '🎤', dur: 2.6 }),
    plant:           Object.freeze({ pose: 'plant',      emotion: 'playful',   sym: 'spark', emoji: '🌱', dur: 3.0 }),
    butterfly:       Object.freeze({ pose: 'butterfly',  emotion: 'playful',   sym: 'spark', emoji: '🦋', dur: 2.8 }),
    laser:           Object.freeze({ pose: 'chaseDot',   emotion: 'playful',   sym: 'spark', emoji: '🔴', dur: 2.4 }),
    dispatch_parent: Object.freeze({ pose: 'slashTeam',  emotion: 'rally',     sym: 'spark', emoji: '🚩', dur: 1.6 }),
    dispatch_child:  Object.freeze({ pose: 'spinHop',    emotion: 'rally',     sym: 'spark', emoji: '⚡', dur: 1.2 }),
    letter:          Object.freeze({ pose: 'letter',     emotion: 'explore',   sym: 'heart', emoji: '✉️', dur: 2.4 }),
    polish:          Object.freeze({ pose: 'polish',     emotion: 'craft',     sym: 'spark', emoji: '✨', dur: 2.2 }),
    stack_land:      Object.freeze({ pose: 'balance',    emotion: 'playful',   sym: 'spark', emoji: '🎪', dur: 1.0 }),
    stack_cushion:   Object.freeze({ pose: 'squash',     emotion: 'friendly',  sym: 'note',  emoji: '🫧', dur: 0.55 }),
    stack_wave_hop:  Object.freeze({ pose: 'spinHop',    emotion: 'celebrate', sym: 'spark', emoji: '🎉', dur: 0.9 }),
    toss_land:       Object.freeze({ pose: 'squash',     emotion: 'resilient', sym: 'note',  emoji: '💫', dur: 0.5 }),
    leaped_over:     Object.freeze({ pose: 'wow',        emotion: 'curious',   sym: 'spark', emoji: '👀', dur: 0.65 }),
  });

  // ============================================================================
  // 5. Coverage Evaluator Helper
  // ============================================================================

  function evaluatePoseCoverage(trace = [], speciesFilter = null) {
    const speciesKeys = speciesFilter ? [resolveSpecies(speciesFilter)] : [...SPECIES_LIST];
    const bySpecies = {};
    const overallSeen = new Set();
    const emotionsSeen = new Set();
    let backToBackIdleRepeats = 0;

    for (let i = 0; i < speciesKeys.length; i += 1) {
      const sp = speciesKeys[i];
      bySpecies[sp] = {
        seenPoses: new Set(),
        seenIdleVariants: new Set(),
        totalCatalogPoses: SPECIES_CATALOG[sp].poses.length,
        lastIdleBeatPose: null,
        backToBackIdleRepeats: 0,
      };
    }

    for (let i = 0; i < trace.length; i += 1) {
      const ev = trace[i];
      if (!ev || !ev.pose) continue;
      const sp = resolveSpecies(ev.species || 'clawd');
      const rec = bySpecies[sp];
      const base = basePoseOf(ev.pose);
      overallSeen.add(base);
      if (ev.emotionBadge) emotionsSeen.add(ev.emotionBadge);
      if (rec) {
        if (SPECIES_CATALOG[sp].poseSet.has(base)) rec.seenPoses.add(base);
        if (ev.pose.includes(':') && SPECIES_CATALOG[sp].idleVariants.includes(ev.pose)) {
          rec.seenIdleVariants.add(ev.pose);
        }
        if (ev.isNewIdleBeat) {
          if (rec.lastIdleBeatPose && rec.lastIdleBeatPose === ev.pose) {
            rec.backToBackIdleRepeats += 1;
            backToBackIdleRepeats += 1;
          }
          rec.lastIdleBeatPose = ev.pose;
        }
      }
    }

    const perSpeciesReport = {};
    for (let i = 0; i < speciesKeys.length; i += 1) {
      const sp = speciesKeys[i];
      const rec = bySpecies[sp];
      const cat = SPECIES_CATALOG[sp].poses;
      const missing = cat.filter((p) => !rec.seenPoses.has(p));
      const missingIdleVariants = SPECIES_CATALOG[sp].idleVariants.filter((v) => !rec.seenIdleVariants.has(v));
      perSpeciesReport[sp] = {
        covered: rec.seenPoses.size,
        total: rec.totalCatalogPoses,
        ratio: +(rec.seenPoses.size / M.max(1, rec.totalCatalogPoses)).toFixed(4),
        missing,
        idleVariantsCovered: rec.seenIdleVariants.size,
        idleVariantsTotal: SPECIES_CATALOG[sp].idleVariants.length,
        missingIdleVariants,
        backToBackIdleRepeats: rec.backToBackIdleRepeats,
      };
    }

    const missingOverall = ALL_BASE_POSES.filter((p) => !overallSeen.has(p));
    const missingEmotions = EMOTIONS_CATALOG.filter((e) => !emotionsSeen.has(e));

    return {
      overall: {
        covered: overallSeen.size,
        total: ALL_BASE_POSES.length,
        ratio: +(overallSeen.size / ALL_BASE_POSES.length).toFixed(4),
        missing: missingOverall,
      },
      emotions: {
        covered: emotionsSeen.size,
        total: EMOTIONS_CATALOG.length,
        ratio: +(emotionsSeen.size / EMOTIONS_CATALOG.length).toFixed(4),
        missing: missingEmotions,
      },
      backToBackIdleRepeats,
      perSpecies: perSpeciesReport,
    };
  }

  // ============================================================================
  // 6. Stateful Choreography Director Factory (Zero Timers, Zero Hot-Path Alloc)
  // ============================================================================

  function createBehaviorDirector(options = {}) {
    const rng = isFn(options.rng)
      ? options.rng
      : options.seed != null
        ? createSeededRng(options.seed)
        : M.random;

    const recentCapacity = M.max(3, M.min(12, M.floor(Number(options.recentBufferSize) || 6)));
    const beatScale = clamp(Number(options.beatDurationScale) || 1.0, 0.25, 3.0);
    const coverageBoost = options.coverageBoost !== false;
    const coverageBoostWorking = options.coverageBoostWorking === true;

    const petStates = new Map(); // petId -> PetDirectorState

    // Telemetry across director lifetime (cleared on reset())
    const seenBySpecies = new Map();
    const seenIdleBySpecies = new Map();
    const seenEmotions = new Set();
    let totalBackToBackIdleRepeats = 0;

    for (let i = 0; i < SPECIES_LIST.length; i += 1) {
      seenBySpecies.set(SPECIES_LIST[i], new Set());
      seenIdleBySpecies.set(SPECIES_LIST[i], new Set());
    }

    function createPetState(petId, species) {
      return {
        petId,
        species,
        timeSec: 0,
        tickCount: 0,
        // Current active beat
        pose: species === 'pi' ? 'idle:hover' : 'idle',
        emotionBadge: 'cozy',
        sym: '',
        prop: null,
        speechBubbleEmoji: '',
        beatKind: 'init',
        beatDurationSec: 1.5,
        beatElapsedSec: 0,
        beatRemainingSec: 0,
        beatSeq: 0,
        isIdleBeat: false,
        // Fixed-size ring buffer for anti-repeat (zero hot-path array allocations)
        recentPoses: new Array(recentCapacity).fill(''),
        recentHead: 0,
        lastIdleBeatPose: '',
        // Transition / emotional arc memory
        lastStage: '',
        lastSurfaceKind: '',
        lastActivityCategory: '',
        lastSlashKey: null,
        lastIntensity: 'normal',
        workCycleCategory: '',
        workCycleIdx: 0,
        hadError: false,
        workingStreakSec: 0,
        toolCategoriesUsed: new Set(),
        celebrationStep: 0,
        celebrationTier: 'quick',
        celebrationSettled: false,
        errorStep: 0,
        // Queued one-shot user/system interaction override
        queuedInteraction: null,
        // Track poses played by THIS pet for anti-repeat fairness
        playedCounts: new Map(),
      };
    }

    function ensurePetState(petId, species) {
      let st = petStates.get(petId);
      if (!st) {
        st = createPetState(petId, species);
        petStates.set(petId, st);
      } else if (st.species !== species) {
        st.species = species;
      }
      return st;
    }

    function pushRecentPose(st, poseKey) {
      st.recentPoses[st.recentHead] = poseKey;
      st.recentHead = (st.recentHead + 1) % recentCapacity;
      st.playedCounts.set(poseKey, (st.playedCounts.get(poseKey) || 0) + 1);
    }

    function isInRecent(st, poseKey, checkDepth = recentCapacity) {
      const lim = M.min(checkDepth, recentCapacity);
      for (let i = 1; i <= lim; i += 1) {
        const idx = (st.recentHead - i + recentCapacity) % recentCapacity;
        if (st.recentPoses[idx] === poseKey) return true;
      }
      return false;
    }

    function recordObservation(st, poseKey, emotionBadge, isNewIdleBeat) {
      const sp = st.species;
      const base = basePoseOf(poseKey);
      const spSet = seenBySpecies.get(sp);
      if (spSet && SPECIES_CATALOG[sp]?.poseSet.has(base)) {
        spSet.add(base);
      }
      if (poseKey.includes(':')) {
        const ivSet = seenIdleBySpecies.get(sp);
        if (ivSet && SPECIES_CATALOG[sp]?.idleVariants.includes(poseKey)) {
          ivSet.add(poseKey);
        }
      }
      if (emotionBadge) seenEmotions.add(emotionBadge);
      if (isNewIdleBeat) {
        if (st.lastIdleBeatPose && st.lastIdleBeatPose === poseKey) {
          totalBackToBackIdleRepeats += 1;
        }
        st.lastIdleBeatPose = poseKey;
      }
    }

    // Weighted anti-repeat picker: strictly forbids back-to-back repeats when pool.length > 1
    // and elevates under-represented poses so EVERY pose gets genuine screen time.
    function pickFromPool(st, rawPool, opts = {}) {
      const pool = filterPosesForSurface(st.species, rawPool, opts.surfaceCtx || null);
      if (pool.length === 1) return pool[0];

      const forbidImmediate = opts.forbidPose || st.pose;
      const spSeen = seenBySpecies.get(st.species);
      const spIdleSeen = seenIdleBySpecies.get(st.species);
      let totalWeight = 0;
      const weights = new Float64Array(pool.length);

      for (let i = 0; i < pool.length; i += 1) {
        const p = pool[i];
        if (p === forbidImmediate && pool.length > 1) {
          weights[i] = 0;
          continue;
        }
        let w = 1.0;
        if (isInRecent(st, p, M.min(4, pool.length - 1))) {
          w *= 0.14;
        } else if (isInRecent(st, p, recentCapacity)) {
          w *= 0.45;
        }
        const count = st.playedCounts.get(p) || 0;
        w /= 1 + count * 0.55;

        if (coverageBoost) {
          const unseen = p.includes(':')
            ? !(spIdleSeen && spIdleSeen.has(p))
            : !(spSeen && spSeen.has(basePoseOf(p)));
          if (unseen) w *= 4.5;
        }

        if (opts.preferredPose && p === opts.preferredPose) {
          w *= 2.4;
        }
        weights[i] = w;
        totalWeight += w;
      }

      if (totalWeight <= 0) {
        for (let i = 0; i < pool.length; i += 1) {
          if (pool[i] !== forbidImmediate) return pool[i];
        }
        return pool[0];
      }

      let r = rng() * totalWeight;
      for (let i = 0; i < pool.length; i += 1) {
        r -= weights[i];
        if (r <= 0) return pool[i];
      }
      return pool[pool.length - 1];
    }

    function applyBeat(st, poseKey, beatKind, overrides = {}, isNewIdleBeat = false, surfaceCtx = null) {
      let safePose = isPoseSupportedForSpecies(st.species, poseKey) ? poseKey : 'idle';
      if (st.species === 'pi' && surfaceCtx && surfaceCtx.surface) {
        safePose = sanitizePiPoseForSurface(safePose, surfaceCtx.surface, surfaceCtx);
      }
      const base = basePoseOf(safePose);
      const meta = POSE_META[base] || POSE_META.idle;

      st.pose = safePose;
      st.prop = overrides.prop !== undefined ? overrides.prop : meta.prop;
      st.emotionBadge = overrides.emotionBadge || meta.emotion;
      st.sym = overrides.sym !== undefined ? overrides.sym : meta.sym;
      st.speechBubbleEmoji = overrides.emoji !== undefined ? overrides.emoji : meta.emoji;
      st.beatKind = beatKind;
      const baseDur = overrides.dur != null ? overrides.dur : meta.dur;
      st.beatDurationSec = M.max(0.35, baseDur * beatScale);
      st.beatElapsedSec = 0;
      st.beatRemainingSec = st.beatDurationSec;
      st.beatSeq += 1;
      st.isIdleBeat = Boolean(isNewIdleBeat);

      pushRecentPose(st, safePose);
      recordObservation(st, safePose, st.emotionBadge, isNewIdleBeat);
    }

    function computeMicroMotion(st, poseKey, energyBase) {
      if (st.beatKind === 'drag_carry') {
        return { bobY: 0, hopY: 0, leanX: 0, pulseScale: 1, energy: 0.85 };
      }
      const base = basePoseOf(poseKey);
      const t = st.timeSec;
      const phase = st.beatDurationSec > 0 ? clamp(st.beatElapsedSec / st.beatDurationSec, 0, 1) : 0;
      let bobY = 0;
      let hopY = 0;
      let leanX = 0;
      let pulseScale = 1;
      let energy = energyBase;

      if (st.species === 'pi' && (poseKey === 'idle:hover' || base === 'slashBoost')) {
        bobY = +(M.sin(t * 9.0) * 3.5).toFixed(2);
      } else if (base === 'sleep' || base === 'loaf' || base === 'idle') {
        bobY = +(M.sin(t * 2.1) * 0.8).toFixed(2);
        energy = 0.15;
      } else if (base === 'spinHop' || base === 'cheerSticks' || base === 'happy' || base === 'jiggle') {
        hopY = +(-M.abs(M.sin(t * 7.5)) * 6.5).toFixed(2);
        pulseScale = +(1 + M.sin(phase * M.PI) * 0.04).toFixed(3);
        energy = 0.92;
      } else if (base === 'siren' || base === 'onFire' || base === 'angry' || base === 'dragonFlame' || base === 'whaleSpout') {
        leanX = +(M.sin(t * 18.0) * 1.6).toFixed(2);
        pulseScale = +(1 + M.abs(M.sin(t * 8.0)) * 0.05).toFixed(3);
        energy = 1.0;
      } else if (base === 'write' || base === 'polish') {
        leanX = +(M.sin(t * 10.0) * 1.1).toFixed(2);
        energy = 0.72;
      } else if (base === 'dangle' || base === 'balance') {
        bobY = +(M.sin(t * 4.2) * 1.8).toFixed(2);
        leanX = +(M.cos(t * 3.1) * 1.2).toFixed(2);
        energy = 0.45;
      } else {
        bobY = +(M.sin(t * 3.8) * 1.2).toFixed(2);
      }

      return { bobY, hopY, leanX, pulseScale, energy: +clamp(energy, 0, 1).toFixed(2) };
    }

    function buildRigOpts(st, pet, poseKey) {
      const base = basePoseOf(poseKey);
      const variant = poseKey.includes(':') ? poseKey.slice(poseKey.indexOf(':') + 1) : '';
      const phaseTick = M.floor(st.timeSec * 10);
      const blinkCycle = phaseTick % 36;
      const blinkStage =
        variant === 'blink'
          ? ((phaseTick % 8) < 2 ? 'closed' : ((phaseTick % 8) === 2 || (phaseTick % 8) === 7) ? 'half' : '')
          : (base === 'idle' || base === 'walk' || base === 'readAlong') && (blinkCycle === 18 || blinkCycle === 19)
            ? 'closed'
            : '';
      const breath =
        variant === 'breath'
          ? (M.floor(phaseTick / 3) % 2 === 0)
          : (base === 'idle' && blinkCycle >= 8 && blinkCycle <= 11);
      const earPhaseOn = (phaseTick % 4) < 2;
      const earTwitch = earPhaseOn ? (variant === 'earL' ? 'L' : variant === 'earR' ? 'R' : '') : '';
      const clawSnap =
        st.species === 'clawd' && earPhaseOn && (variant === 'earL' || variant === 'earR')
          ? variant.slice(3)
          : '';
      const dir = pet?.facing === 'left' || pet?.moveDir === 'left' ? 'left' : 'right';

      return {
        sym: st.sym,
        blinkStage,
        breath,
        earTwitch,
        clawSnap,
        clipTick: M.floor(st.beatElapsedSec * 10),
        dir,
      };
    }

    function resolveWorkEmotion(cat, pose) {
      if (cat === 'thinking') return pose === 'slashLearnBulb' ? 'eureka' : 'curious';
      if (cat === 'reading' || cat === 'searching') return 'focus';
      if (cat === 'writing' || cat === 'responding' || cat === 'runningSync') return 'craft';
      if (cat === 'running') return 'power';
      if (cat === 'runningInspect') return pose === 'slashGrill' ? 'curious' : 'lookout';
      if (cat === 'web') return 'explore';
      if (cat === 'planning' || cat === 'scheduling') return 'plan';
      if (cat === 'compacting') return 'compact';
      if (cat === 'learning') return pose === 'slashLearnBulb' || pose === 'wow' ? 'eureka' : 'focus';
      if (cat === 'grilling') return pose === 'worry' ? 'alert' : 'curious';
      if (cat === 'team') return 'rally';
      if (cat === 'monitoring') return 'lookout';
      return 'focus';
    }

    function pickWorkPoolNextPose(st, effKey, orderedPool) {
      if (orderedPool.length <= 1) return orderedPool[0] || 'idle';
      const candidates = [];
      let minCount = Infinity;
      for (let i = 0; i < orderedPool.length; i += 1) {
        const p = orderedPool[i];
        if (p === st.pose) continue;
        const c = st.playedCounts.get(p) || 0;
        if (c < minCount) {
          minCount = c;
          candidates.length = 0;
          candidates.push(p);
        } else if (c === minCount) {
          candidates.push(p);
        }
      }
      if (candidates.length === 0) return orderedPool[0];
      if (candidates.length === 1) return candidates[0];
      const idx = hashStr(`${st.petId}:${effKey}:${st.beatSeq}`) % candidates.length;
      return candidates[idx];
    }

    function selectWorkingBeat(st, actInfo, activity, isFreshEntry = false, surfaceCtx = null) {
      const spCat = SPECIES_CATALOG[st.species];
      const prevCat = st.lastActivityCategory;
      const cat = actInfo.category;
      const isPiAir = st.species === 'pi' && surfaceCtx?.surface === 'air';
      const isPiGround = st.species === 'pi' && surfaceCtx?.surface === 'floor';

      // 1) Resilient Error -> Working Recovery Arc!
      if (st.hadError) {
        st.hadError = false;
        st.workCycleCategory = '';
        st.workCycleIdx = 0;
        const recPose = pickFromPool(st, RECOVERY_BURST_POOL, { surfaceCtx });
        applyBeat(st, recPose, 'error_recovery', {
          emotionBadge: 'resilient',
          sym: 'spark',
          emoji: '💪',
          dur: 1.5,
        }, false, surfaceCtx);
        return;
      }

      // 2) Thinking -> Action Epiphany Lightbulb Flash!
      if (prevCat === 'thinking' && (cat === 'writing' || cat === 'running' || cat === 'planning') && isPoseSupportedForSpecies(st.species, 'slashLearnBulb')) {
        st.workCycleCategory = '';
        st.workCycleIdx = 0;
        applyBeat(st, 'slashLearnBulb', 'work_epiphany', {
          emotionBadge: 'eureka',
          sym: 'spark',
          emoji: '💡',
          dur: 1.8,
        }, false, surfaceCtx);
        return;
      }

      // 3) Edit-finished brief satisfied micro-bounce!
      if (activity?.editJustFinished === true) {
        st.workCycleCategory = '';
        st.workCycleIdx = 0;
        const bounce = pickFromPool(st, ['happy', 'spinHop', 'lookNod'], { surfaceCtx });
        applyBeat(st, bounce, 'work_edit_done', {
          emotionBadge: 'pride',
          sym: 'spark',
          emoji: '✨',
          dur: 1.2,
        }, false, surfaceCtx);
        return;
      }

      const effKey = cat === 'running' && actInfo.intensity === 'heavy' ? 'runningHeavy' : cat;
      const rhythmMult = 0.82 + ((hashStr(`${st.petId}:${st.beatSeq}`) % 37) / 100);
      const beatDur = +((WORK_BEAT_DURATIONS[effKey] || 6.5) * rhythmMult).toFixed(3);
      const enteringCategory = isFreshEntry || st.workCycleCategory !== effKey;
      const activeTable = isPiAir ? PI_AIR_ACTIVITY_REPERTOIRES : ACTIVITY_REPERTOIRES;

      // 4) Explicit slash command opens cleanly on its exact canonical slash pose (medium-safe for Pi)!
      if (actInfo.slashKey && isPoseSupportedForSpecies(st.species, actInfo.slashKey) && enteringCategory) {
        const effSlash =
          st.species === 'pi' && surfaceCtx?.surface
            ? sanitizePiPoseForSurface(actInfo.slashKey, surfaceCtx.surface, surfaceCtx)
            : actInfo.slashKey;
        const supported = filterPosesForSurface(st.species, activeTable[effKey] || activeTable.thinking, surfaceCtx);
        const idx = supported.indexOf(effSlash);
        st.workCycleCategory = effKey;
        st.workCycleIdx = idx >= 0 ? idx : 0;
        applyBeat(st, effSlash, `work_${effKey}`, {
          emotionBadge: resolveWorkEmotion(cat, effSlash),
          dur: beatDur,
        }, false, surfaceCtx);
        return;
      }

      // 5) Heavy build / compile / test -> Always opens on species power signature, then diverges per pet on beat 2+
      if (effKey === 'runningHeavy') {
        const heavySig = isPiGround ? 'slashGoal' : spCat.signaturePower;
        const heavyBase = activeTable.runningHeavy || ACTIVITY_REPERTOIRES.runningHeavy;
        const orderedHeavy = filterPosesForSurface(
          st.species,
          [heavySig, ...heavyBase.filter((p) => p !== heavySig)],
          surfaceCtx
        );
        if (enteringCategory) {
          st.workCycleCategory = effKey;
          st.workCycleIdx = 0;
          applyBeat(st, orderedHeavy[0], 'work_running_heavy', {
            emotionBadge: 'power',
            dur: beatDur,
          }, false, surfaceCtx);
          return;
        }
        const pose = coverageBoostWorking
          ? pickFromPool(st, orderedHeavy, { preferredPose: heavySig, surfaceCtx })
          : pickWorkPoolNextPose(st, effKey, orderedHeavy);
        applyBeat(st, pose, 'work_running_heavy', {
          emotionBadge: 'power',
          dur: beatDur,
        }, false, surfaceCtx);
        return;
      }

      // 6) Deterministic canonical primary pose on fresh entry; per-pet hashed anti-lockstep progression on beat 2+
      const rawPool = activeTable[cat] || activeTable.thinking;
      const supported = filterPosesForSurface(st.species, rawPool, surfaceCtx);
      let pose;
      if (enteringCategory) {
        st.workCycleCategory = effKey;
        st.workCycleIdx = 0;
        pose = supported[0];
      } else if (coverageBoostWorking) {
        pose = pickFromPool(st, supported, { surfaceCtx });
      } else {
        pose = pickWorkPoolNextPose(st, effKey, supported);
        st.workCycleIdx = M.max(0, supported.indexOf(pose));
      }

      applyBeat(st, pose, `work_${cat}`, {
        emotionBadge: resolveWorkEmotion(cat, pose),
        dur: beatDur,
      }, false, surfaceCtx);
    }

    function selectAttentionBeat(st, actInfo, surfaceCtx = null) {
      const kind = actInfo.attentionKind || 'question';
      if (kind === 'error') {
        st.hadError = true;
        // Multi-beat emotional distress arc: siren -> overheating/frustration -> worried flop
        let pose;
        let emotionBadge;
        if (st.errorStep === 0) {
          pose = 'siren';
          emotionBadge = 'alert';
        } else if (st.errorStep === 1) {
          const frustPool =
            st.species === 'dragon'
              ? ['dragonFlame', 'onFire', 'angry']
              : st.species === 'pi' && surfaceCtx?.surface === 'air'
                ? ['angry', 'wow', 'dragonFlame']
                : ['onFire', 'angry', 'wow'];
          pose = pickFromPool(st, frustPool, { surfaceCtx });
          emotionBadge = 'frustrated';
        } else {
          pose = pickFromPool(st, ERROR_DISTRESS_POOL, { surfaceCtx });
          emotionBadge = pose === 'siren' || pose === 'worry' ? 'alert' : pose === 'angry' || pose === 'onFire' ? 'frustrated' : 'sigh';
        }
        st.errorStep += 1;
        applyBeat(st, pose, `attention_error_${st.errorStep}`, { emotionBadge }, false, surfaceCtx);
        return;
      }

      if (kind === 'approval') {
        const pose = pickFromPool(st, ATTENTION_APPROVAL_POOL, { surfaceCtx });
        applyBeat(st, pose, 'attention_approval', {
          emotionBadge: 'approval',
          sym: 'q',
          emoji: '✋',
        }, false, surfaceCtx);
        return;
      }

      // Structured question waiting for user
      const pose = pickFromPool(st, ATTENTION_QUESTION_POOL, { surfaceCtx });
      applyBeat(st, pose, 'attention_question', {
        emotionBadge: 'question',
        sym: 'q',
        emoji: '❓',
      }, false, surfaceCtx);
    }

    function selectCompletionBeat(st, actInfo, activity, surfaceCtx = null) {
      // Interrupted / cancelled turn -> sympathetic sigh instead of fake cheering!
      if (actInfo.interrupted) {
        const rawIntr =
          st.species === 'pi' && surfaceCtx?.surface === 'air'
            ? ['yawn', 'tilt', 'angry']
            : INTERRUPTED_SIGH_POOL;
        const pose = pickFromPool(st, rawIntr, { surfaceCtx });
        applyBeat(st, pose, 'completion_interrupted', {
          emotionBadge: 'sigh',
          sym: pose === 'yawn' ? 'tilde' : 'sweat',
          emoji: '😮‍💨',
        }, false, surfaceCtx);
        return;
      }

      const turnDur = Number(activity?.turnDurationSec ?? st.workingStreakSec) || 0;
      const toolCount = M.max(Number(activity?.toolTypesCount) || 0, st.toolCategoriesUsed.size);
      const isGrand =
        activity?.celebrationTier === 'grand' ||
        turnDur >= 20 ||
        toolCount >= 2;

      if (st.celebrationStep === 0) {
        st.celebrationTier = isGrand ? 'grand' : 'quick';
        st.celebrationSettled = false;
      }

      if (st.celebrationTier === 'grand') {
        if (st.celebrationStep === 0) {
          st.celebrationStep = 1;
          applyBeat(st, 'cheerSticks', 'celebration_grand_0', { emotionBadge: 'celebrate', dur: 1.4 }, false, surfaceCtx);
          return;
        }
        if (st.celebrationStep === 1) {
          st.celebrationStep = 2;
          applyBeat(st, 'spinHop', 'celebration_grand_1', { emotionBadge: 'celebrate', dur: 1.2 }, false, surfaceCtx);
          return;
        }
        if (st.celebrationStep === 2) {
          st.celebrationStep = 3;
          const sig =
            st.species === 'pi' && surfaceCtx?.surface === 'floor'
              ? 'slashGoal'
              : SPECIES_CATALOG[st.species].signaturePower;
          const grandPool = [sig, ...CELEBRATION_GRAND_EXTRAS];
          const pose = pickFromPool(st, grandPool, { preferredPose: sig, surfaceCtx });
          applyBeat(st, pose, 'celebration_grand_2', { emotionBadge: 'pride', dur: 1.6 }, false, surfaceCtx);
          return;
        }
      } else if (st.celebrationStep === 0) {
        st.celebrationStep = 1;
        const pose = pickFromPool(st, CELEBRATION_QUICK_POOL, { surfaceCtx });
        applyBeat(st, pose, 'celebration_quick', { emotionBadge: 'celebrate', dur: 1.5 }, false, surfaceCtx);
        return;
      }

      // Calm unread greenStar waiting state (strictly medium-aware for Pi!)
      st.celebrationSettled = true;
      const calmPool =
        st.species === 'pi'
          ? surfaceCtx?.surface === 'air'
            ? ['idle:hover', 'happy', 'salute']
            : ['idle:crystal', 'idle:crest', 'idle:breath', 'idle']
          : ['idle:crystal', 'idle:breath', 'idle'];
      const pose = pickFromPool(st, calmPool, { surfaceCtx });
      applyBeat(st, pose, 'completion_unread_calm', {
        emotionBadge: 'pride',
        sym: '',
        emoji: '⭐',
        dur: 2.6,
      }, false, surfaceCtx);
    }

    function selectEncounterBeat(st, encounter, surfaceCtx = null) {
      const affiliated = Boolean(encounter.affiliated);
      const isPiAir = st.species === 'pi' && surfaceCtx?.surface === 'air';
      const dur =
        typeof encounter.durationSec === 'number' && Number.isFinite(encounter.durationSec) && encounter.durationSec > 0
          ? clamp(encounter.durationSec, 0.8, 3.0)
          : affiliated
            ? 2.1
            : 1.9;
      const explicitPose = typeof encounter.pose === 'string' && encounter.pose.trim() ? encounter.pose.trim() : '';
      const explicitSym = typeof encounter.sym === 'string' ? encounter.sym.trim() : '';

      if (affiliated) {
        let desired = explicitPose;
        if (!desired) {
          const idA = st.petId;
          const idB = String(encounter.peerId || 'peer');
          const isFirst = idA <= idB;
          const pairSeed = hashStr(isFirst ? `${idA}:${idB}` : `${idB}:${idA}`) + M.floor(st.timeSec / 8);
          const pairPool = isPiAir ? AFFILIATED_AIR_SAFE_SOCIAL_PAIRS : AFFILIATED_SOCIAL_PAIRS;
          const pair = pairPool[pairSeed % pairPool.length];
          desired = isFirst ? pair[0] : pair[1];
        }
        if (!isPoseSupportedForSpecies(st.species, desired)) {
          desired = desired === 'loaf' ? 'sleep' : desired === 'groom' ? 'pet' : 'chatGreet';
        }
        if (st.species === 'pi' && surfaceCtx?.surface) {
          desired = sanitizePiPoseForSurface(desired, surfaceCtx.surface, surfaceCtx);
        }
        const emo =
          desired === 'slashTeam' || desired === 'salute'
            ? 'rally'
            : desired === 'feedCoffee' || desired === 'feedDonut' || desired === 'groom' || desired === 'pet'
              ? 'affection'
              : desired === 'spinHop' || desired === 'cheerSticks'
                ? 'celebrate'
                : 'friendly';
        const sym =
          explicitSym ||
          (desired === 'wave' || desired === 'chatGreet' || desired === 'feedCoffee' || desired === 'feedDonut' || desired === 'groom'
            ? 'heart'
            : 'spark');
        applyBeat(st, desired, 'social_affiliated', {
          emotionBadge: emo,
          sym,
          emoji: '🤝',
          dur,
        }, false, surfaceCtx);
      } else {
        let desired = explicitPose;
        if (!desired) {
          const idA = st.petId;
          const idB = String(encounter.peerId || 'peer');
          const isFirst = idA <= idB;
          const pairSeed = hashStr(isFirst ? `${idA}:${idB}` : `${idB}:${idA}`) + M.floor(st.timeSec / 8);
          const pair = UNAFFILIATED_SOCIAL_PAIRS[pairSeed % UNAFFILIATED_SOCIAL_PAIRS.length];
          desired = isFirst ? pair[0] : pair[1];
        }
        if (!isPoseSupportedForSpecies(st.species, desired)) {
          desired = pickFromPool(st, UNAFFILIATED_SOCIAL_POOL, { surfaceCtx });
        }
        if (st.species === 'pi' && surfaceCtx?.surface) {
          desired = sanitizePiPoseForSurface(desired, surfaceCtx.surface, surfaceCtx);
        }
        applyBeat(st, desired, 'social_unaffiliated', {
          emotionBadge: desired === 'tilt' || desired === 'gaze' ? 'curious' : 'friendly',
          sym: explicitSym || (desired === 'tilt' ? 'q' : 'note'),
          emoji: '👋',
          dur,
        }, false, surfaceCtx);
      }
    }

    function selectPostReviewBeat(st, pet, worldCtx, surfaceCtx = null) {
      const stage = String(pet?.stage || 'post_review_roaming');
      const isMoving = Boolean(pet?.isMoving || (M.abs(Number(pet?.vx) || 0) + M.abs(Number(pet?.vy) || 0) > 2));
      const nearLedgeEdge = Boolean(worldCtx?.nearLedgeEdge);
      const stackIndex = M.max(0, M.floor(Number(pet?.stackIndex) || 0));
      const carryingStack = pet?.stackAboveId != null && pet.stackAboveId !== '';
      const isNight = isFn(worldCtx?.hourOfDay)
        ? false
        : typeof worldCtx?.hourOfDay === 'number' && (worldCtx.hourOfDay >= 21 || worldCtx.hourOfDay < 6);
      const isPiAir = st.species === 'pi' && surfaceCtx?.surface === 'air';
      const isPiGround = st.species === 'pi' && surfaceCtx?.surface === 'floor';

      // Stacked tower rider when idle -> adorable tower-top perched poses!
      if (stackIndex > 0) {
        const stackCtx = st.species === 'pi' ? { ...(surfaceCtx || {}), surface: 'floor' } : surfaceCtx;
        const pose = pickFromPool(st, STACK_TOWER_PERCH_POOL, { forbidPose: st.lastIdleBeatPose, surfaceCtx: stackCtx });
        applyBeat(st, pose, 'stack_perch', { dur: computeCalmIdleDuration(pose) }, true, stackCtx);
        return;
      }

      // Ledge edge-dangling playful moment (skipped while carrying a stack tower or hovering in air!)
      if (nearLedgeEdge && !isMoving && !carryingStack && !isPiAir && st.beatKind !== 'edge_dangle') {
        const edgePose = pickFromPool(st, ['dangle', 'balance'], { forbidPose: st.lastIdleBeatPose, surfaceCtx });
        applyBeat(st, edgePose, 'edge_dangle', { emotionBadge: 'playful', dur: computeCalmIdleDuration(edgePose) }, true, surfaceCtx);
        return;
      }

      if (stage === 'post_review_resting') {
        if (isPiAir) {
          const pose = pickFromPool(st, PI_AIR_REST_POOL, { forbidPose: st.lastIdleBeatPose, surfaceCtx });
          applyBeat(st, pose, 'idle_rest', { dur: computeCalmIdleDuration(pose) }, true, surfaceCtx);
          return;
        }
        const spIdleVariants = SPECIES_CATALOG[st.species].idleVariants;
        let pool = isNight
          ? ['nightSip', 'sleep', ...REST_COZY_POOL, ...spIdleVariants]
          : [...REST_COZY_POOL, ...spIdleVariants];
        if (carryingStack && isMoving) {
          pool = pool.filter((p) => p !== 'flat' && p !== 'sleep');
        }
        const pose = pickFromPool(st, pool, { forbidPose: st.lastIdleBeatPose, surfaceCtx });
        applyBeat(st, pose, 'idle_rest', { dur: computeCalmIdleDuration(pose) }, true, surfaceCtx);
        return;
      }

      // post_review_roaming: strict air=idle:hover vs ground=walk while traveling, rich story micro-drama at stops
      if (isMoving) {
        const movePose =
          st.species === 'pi'
            ? isPiAir
              ? 'idle:hover'
              : isPiGround
                ? 'walk'
                : (rng() < 0.7 ? 'idle:hover' : 'walk')
            : st.species === 'clawd' && rng() < 0.16
              ? 'carry'
              : 'walk';
        applyBeat(st, movePose, 'roam_move', { emotionBadge: 'playful', dur: 1.8 }, false, surfaceCtx);
        return;
      }

      // Stationary roam micro-drama beat (calm 4.2-6.8s pace, anti-repeat guaranteed!)
      if (isPiAir) {
        const pose = pickFromPool(st, PI_AIR_ROAM_STORY_POOL, { forbidPose: st.lastIdleBeatPose, surfaceCtx });
        applyBeat(st, pose, 'idle_story', { dur: computeCalmIdleDuration(pose) }, true, surfaceCtx);
        return;
      }
      const spIdleVariants = SPECIES_CATALOG[st.species].idleVariants;
      let storyPool = [...ROAM_STORY_POOL, 'dangle', ...spIdleVariants];
      if (carryingStack) {
        storyPool = storyPool.filter((p) => p !== 'flat' && p !== 'sleep' && p !== 'dangle');
      }
      const pose = pickFromPool(st, storyPool, { forbidPose: st.lastIdleBeatPose, surfaceCtx });
      applyBeat(st, pose, 'idle_story', { dur: computeCalmIdleDuration(pose) }, true, surfaceCtx);
    }

    function triggerInteraction(petId, kind, opts = {}) {
      const id = String(petId || '').trim();
      if (!id) return false;
      const spec = INTERACTION_MAP[String(kind || '').trim().toLowerCase()];
      if (!spec) return false;
      const sp = opts.species ? resolveSpecies(opts.species) : (petStates.get(id)?.species || 'clawd');
      const st = ensurePetState(id, sp);
      st.queuedInteraction = {
        kind: String(kind).trim().toLowerCase(),
        spec,
      };
      return true;
    }

    function resolveBehavior(pet = {}, activity = {}, worldCtx = {}, dtSec = 0.1) {
      const petId = String(pet?.sessionId || pet?.id || 'default').trim();
      const species = resolveSpecies(pet?.species || pet?.agent || 'clawd');
      const st = ensurePetState(petId, species);
      const dt = clamp(Number(dtSec) || 0, 0, 2.0);
      st.timeSec += dt;
      st.tickCount += 1;
      st.beatElapsedSec += dt;
      st.beatRemainingSec = M.max(0, st.beatDurationSec - st.beatElapsedSec);

      const stage = String(pet?.stage || activity?.stage || 'working').trim().toLowerCase();
      const actInfo = detectActivityCategory({
        ...activity,
        subagentCount: activity?.subagentCount ?? pet?.subagentCount ?? 0,
      });

      const piSurface = resolvePiSurfaceKind(species, pet, worldCtx);
      const isMovingFlag = Boolean(pet?.isMoving || (M.abs(Number(pet?.vx) || 0) + M.abs(Number(pet?.vy) || 0) > 2));
      const surfaceCtx = piSurface
        ? {
            surface: piSurface,
            dragging: pet?.dragging === true,
            nearLedgeEdge: Boolean(worldCtx?.nearLedgeEdge),
            isMoving: isMovingFlag,
          }
        : null;
      const surfaceChanged = Boolean(piSurface && st.lastSurfaceKind && st.lastSurfaceKind !== piSurface);

      const stageChanged = st.lastStage !== stage;
      const activityChanged =
        stage === 'working' &&
        (st.lastActivityCategory !== actInfo.category ||
          (actInfo.slashKey && st.lastSlashKey !== actInfo.slashKey) ||
          (actInfo.category === 'running' && st.lastIntensity !== actInfo.intensity));

      // Track working streak & tool diversity for grand vs quick celebrations
      if (stage === 'working') {
        st.workingStreakSec += dt;
        st.toolCategoriesUsed.add(actInfo.category);
      } else if (stageChanged && stage === 'post_review_roaming') {
        st.workingStreakSec = 0;
        st.toolCategoriesUsed.clear();
      }
      if (stageChanged && stage !== 'attention') {
        st.errorStep = 0;
      }
      if (stageChanged && stage === 'completed_unread') {
        st.celebrationStep = 0;
        st.celebrationSettled = false;
      }

      const passingMode = String(pet?.passingState?.mode || '').trim();
      const hasActivePassing =
        passingMode === 'leap_over' ||
        passingMode === 'swoop_over' ||
        passingMode === 'polite_pass_yield' ||
        passingMode === 'polite_pass_go' ||
        passingMode === 'yield_turn_mover' ||
        passingMode === 'yield_turn_peer';
      const hasActiveStackHop = pet?.inStackHop === true;
      const isTransientOverrideBeat =
        st.beatKind === 'drag_carry' ||
        st.beatKind === 'toss_fall' ||
        st.beatKind === 'stack_hop' ||
        st.beatKind === 'collision_leap_over' ||
        st.beatKind === 'collision_yield' ||
        st.beatKind === 'collision_pass_go' ||
        st.beatKind === 'collision_yield_turn_mover' ||
        st.beatKind === 'collision_yield_turn_peer';
      const exitedOverride =
        isTransientOverrideBeat &&
        pet?.dragging !== true &&
        pet?.inTossFall !== true &&
        !hasActiveStackHop &&
        !hasActivePassing;
      const activeInteractionBeat =
        typeof st.beatKind === 'string' &&
        st.beatKind.startsWith('interaction_') &&
        st.beatRemainingSec > 0;

      // Priority 1: Explicit user/system one-shot interaction (petting, feeding, dispatch cue, stack cues, dance, etc.)
      if (st.queuedInteraction) {
        const { kind, spec } = st.queuedInteraction;
        st.queuedInteraction = null;
        let pose = spec.pose;
        if (!isPoseSupportedForSpecies(species, pose)) {
          pose = kind === 'laser' ? 'spinHop' : 'happy';
        }
        applyBeat(st, pose, `interaction_${kind}`, {
          emotionBadge: spec.emotion,
          sym: spec.sym,
          emoji: spec.emoji,
          dur: spec.dur,
        }, false, surfaceCtx);
      }
      // Priority 1.5: Active Mouse Dragging (expressive picked-up dangling pose, zero artificial microMotion offset)
      else if (pet?.dragging === true) {
        if (st.beatKind !== 'drag_carry' || st.beatRemainingSec <= 0) {
          const dragPose = isPoseSupportedForSpecies(species, 'dangle')
            ? 'dangle'
            : isPoseSupportedForSpecies(species, 'jiggle')
              ? 'jiggle'
              : 'balance';
          applyBeat(st, dragPose, 'drag_carry', {
            emotionBadge: 'playful',
            sym: 'sweat',
            emoji: '🐾',
            dur: 2.0,
          }, false, surfaceCtx);
        }
      }
      // Priority 1.6: Active Toss / Gravity Fall
      else if (pet?.inTossFall === true) {
        if (st.beatKind !== 'toss_fall' || st.beatRemainingSec <= 0) {
          const fallPose =
            species === 'pi'
              ? 'idle:hover'
              : isPoseSupportedForSpecies(species, 'jiggle')
                ? 'jiggle'
                : 'balance';
          applyBeat(st, fallPose, 'toss_fall', {
            emotionBadge: 'playful',
            sym: 'bang',
            emoji: '💨',
            dur: 1.5,
          }, false, surfaceCtx);
        }
      }
      // Priority 1.65: Smooth Autonomous Stack Hop-Up Arc
      else if (hasActiveStackHop) {
        const hopPose = species === 'pi' ? 'idle:hover' : (isPoseSupportedForSpecies(species, 'spinHop') ? 'spinHop' : 'happy');
        if (st.beatKind !== 'stack_hop' || st.pose !== hopPose || st.beatRemainingSec <= 0 || surfaceChanged) {
          applyBeat(st, hopPose, 'stack_hop', {
            emotionBadge: 'playful',
            sym: 'spark',
            dur: 0.6,
          }, false, surfaceCtx);
        }
      }
      // Priority 1.7: Active Passing Maneuver (leap_over / swoop_over / polite_pass_yield / polite_pass_go / yield_turn)
      else if (hasActivePassing) {
        let desiredKind = 'collision_pass_go';
        let desiredPose = 'lookNod';
        let desiredEmotion = 'friendly';
        let desiredSym = '';
        const passPhase = String(pet.passingState?.phase || '').trim();
        if (passingMode === 'leap_over') {
          desiredKind = 'collision_leap_over';
          if (passPhase === 'anticipation' && isPoseSupportedForSpecies(species, 'squash')) {
            desiredPose = 'squash';
          } else if (passPhase === 'landing') {
            desiredPose = isPoseSupportedForSpecies(species, 'happy') ? 'happy' : 'squash';
          } else {
            desiredPose = isPoseSupportedForSpecies(species, 'spinHop') ? 'spinHop' : 'walk';
          }
          desiredEmotion = 'playful';
          desiredSym = 'spark';
        } else if (passingMode === 'swoop_over') {
          desiredKind = 'collision_leap_over';
          desiredPose = species === 'pi' ? 'slashBoost' : (isPoseSupportedForSpecies(species, 'spinHop') ? 'spinHop' : 'walk');
          desiredEmotion = 'playful';
          desiredSym = 'spark';
        } else if (passingMode === 'polite_pass_yield') {
          desiredKind = 'collision_yield';
          const candYield = String(pet.passingState.yieldPose || 'squash').trim();
          desiredPose =
            passPhase === 'vault' && isPoseSupportedForSpecies(species, 'wow')
              ? 'wow'
              : isPoseSupportedForSpecies(species, candYield)
              ? candYield
              : 'squash';
          desiredEmotion = 'friendly';
          desiredSym = passPhase === 'vault' ? 'spark' : 'note';
        } else if (passingMode === 'yield_turn_peer') {
          desiredKind = 'collision_yield_turn_peer';
          const candYield = String(pet.passingState.yieldPose || 'wave').trim();
          desiredPose = isPoseSupportedForSpecies(species, candYield) ? candYield : 'wave';
          desiredEmotion = 'friendly';
          desiredSym = 'note';
        } else if (passingMode === 'yield_turn_mover') {
          desiredKind = 'collision_yield_turn_mover';
          const candPass = String(pet.passingState.passPose || 'lookNod').trim();
          desiredPose = isPoseSupportedForSpecies(species, candPass) ? candPass : 'lookNod';
          desiredEmotion = 'friendly';
          desiredSym = 'note';
        } else {
          desiredKind = 'collision_pass_go';
          const candPass = String(pet.passingState.passPose || 'lookNod').trim();
          desiredPose = isPoseSupportedForSpecies(species, candPass) ? candPass : 'lookNod';
          desiredEmotion = passPhase === 'vault' ? 'playful' : 'friendly';
          desiredSym = passPhase === 'vault' ? 'spark' : '';
        }
        if (st.beatKind !== desiredKind || st.pose !== desiredPose || st.beatRemainingSec <= 0 || surfaceChanged) {
          applyBeat(st, desiredPose, desiredKind, {
            emotionBadge: desiredEmotion,
            sym: desiredSym,
            dur: 1.0,
          }, false, surfaceCtx);
        }
      }
      // Priority 2: Retiring / Homing / Spawning lifecycle stages
      else if (stage === 'spawning') {
        if (stageChanged || surfaceChanged || exitedOverride || st.beatRemainingSec <= 0) {
          const spPose = species === 'pi' ? (piSurface === 'floor' ? 'walk' : 'idle:hover') : 'walk';
          applyBeat(st, spPose, 'lifecycle_spawning', {
            emotionBadge: 'friendly',
            sym: 'spark',
            emoji: '✨',
            dur: 0.7,
          }, false, surfaceCtx);
        }
      } else if (stage === 'homing') {
        if (stageChanged || surfaceChanged || exitedOverride || st.beatRemainingSec <= 0) {
          const homePose = species === 'pi' ? (piSurface === 'floor' ? 'walk' : 'idle:hover') : 'walk';
          applyBeat(st, homePose, 'lifecycle_homing', {
            emotionBadge: 'homing',
            sym: '',
            emoji: '🏠',
            dur: 1.5,
          }, false, surfaceCtx);
        }
      } else if (stage === 'retiring') {
        const sub = String(pet?.retireSubphase || 'farewell');
        const desiredKind = sub === 'sliding' ? 'lifecycle_retire_slide' : 'lifecycle_retire_farewell';
        if (stageChanged || surfaceChanged || exitedOverride || st.beatKind !== desiredKind) {
          if (sub === 'sliding') {
            applyBeat(st, species === 'pi' ? (piSurface === 'floor' ? 'walk' : 'idle:hover') : 'walk', desiredKind, {
              emotionBadge: 'farewell',
              sym: '',
              emoji: '',
              dur: 0.9,
            }, false, surfaceCtx);
          } else {
            applyBeat(st, 'wave', desiredKind, {
              emotionBadge: 'farewell',
              sym: 'heart',
              emoji: '👋',
              dur: 0.65,
            }, false, surfaceCtx);
          }
        }
      }
      // Priority 3: Active social encounter (synchronized paired choreography vs polite nod; never clobbers explicit user interaction!)
      else if (!activeInteractionBeat && worldCtx?.encounter && (stage === 'post_review_roaming' || stage === 'post_review_resting' || stage === 'working')) {
        const encKind = worldCtx.encounter.affiliated ? 'social_affiliated' : 'social_unaffiliated';
        const encDesiredPose = typeof worldCtx.encounter.pose === 'string' && worldCtx.encounter.pose.trim()
          ? worldCtx.encounter.pose.trim()
          : '';
        const encPoseMismatch = Boolean(
          encDesiredPose &&
          isPoseSupportedForSpecies(species, encDesiredPose) &&
          !(species === 'pi' && surfaceCtx?.surface === 'air' && !PI_AIR_ALLOWED_POSE_SET.has(encDesiredPose)) &&
          st.pose !== encDesiredPose
        );
        if (st.beatKind !== encKind || encPoseMismatch || surfaceChanged || st.beatRemainingSec <= 0) {
          selectEncounterBeat(st, worldCtx.encounter, surfaceCtx);
        }
      }
      // Priority 4: Attention / Error / Approval / Question (preserved even when stacked!)
      else if (stage === 'attention') {
        if (stageChanged || surfaceChanged || exitedOverride || st.beatRemainingSec <= 0) {
          selectAttentionBeat(st, actInfo, surfaceCtx);
        }
      }
      // Priority 5: Completed Unread (Grand vs Quick vs Interrupted celebration -> calm greenStar; preserved even when stacked!)
      else if (stage === 'completed_unread') {
        if (stageChanged || surfaceChanged || exitedOverride || st.beatRemainingSec <= 0) {
          selectCompletionBeat(st, actInfo, activity, surfaceCtx);
        }
      }
      // Priority 6: Active Working (Strict state-bound primary poses + anti-lockstep; preserved even when stacked!)
      else if (stage === 'working') {
        const isFreshEntry = stageChanged || activityChanged || surfaceChanged || exitedOverride;
        const needNewBeat =
          isFreshEntry ||
          activity?.editJustFinished === true ||
          st.beatRemainingSec <= 0 ||
          st.hadError;
        if (needNewBeat) {
          selectWorkingBeat(st, actInfo, activity, isFreshEntry, surfaceCtx);
        }
      }
      // Priority 7: Post-Review Roaming & Resting (Stacked rider perch + Carrier sturdiness + Edge-dangling + Anti-repeat idle)
      else {
        const stackIdx = M.max(0, M.floor(Number(pet?.stackIndex) || 0));
        const carryingStack = pet?.stackAboveId != null && pet.stackAboveId !== '';
        const isMovingNow = isMovingFlag;
        const stackEnteredIdle = !activeInteractionBeat && stackIdx > 0 && st.beatKind !== 'stack_perch';
        const stackExitedIdle = stackIdx === 0 && st.beatKind === 'stack_perch';
        const carrierWake =
          carryingStack &&
          (isMovingNow || stage !== 'post_review_resting') &&
          (basePoseOf(st.pose) === 'flat' || basePoseOf(st.pose) === 'sleep');
        const nearEdgeTrigger =
          !activeInteractionBeat &&
          Boolean(worldCtx?.nearLedgeEdge) &&
          !isMovingNow &&
          !carryingStack &&
          stackIdx === 0 &&
          !(species === 'pi' && piSurface === 'air') &&
          st.beatKind !== 'edge_dangle';
        const moveChanged =
          !activeInteractionBeat &&
          stackIdx === 0 &&
          ((isMovingNow && st.beatKind !== 'roam_move') ||
            (!isMovingNow && st.beatKind === 'roam_move'));
        if (
          stageChanged ||
          surfaceChanged ||
          exitedOverride ||
          stackEnteredIdle ||
          stackExitedIdle ||
          carrierWake ||
          nearEdgeTrigger ||
          moveChanged ||
          st.beatRemainingSec <= 0
        ) {
          selectPostReviewBeat(st, pet, worldCtx, surfaceCtx);
        }
      }

      // Stage 13 final belt-and-suspenders surface safety clamp for Pi!
      if (species === 'pi' && surfaceCtx && surfaceCtx.surface) {
        const clampedPose = sanitizePiPoseForSurface(st.pose, surfaceCtx.surface, surfaceCtx);
        if (clampedPose !== st.pose) {
          st.pose = clampedPose;
        }
      }

      st.lastStage = stage;
      st.lastSurfaceKind = piSurface || st.lastSurfaceKind;
      st.lastActivityCategory = stage === 'working' ? actInfo.category : st.lastActivityCategory;
      st.lastSlashKey = stage === 'working' ? actInfo.slashKey : null;
      st.lastIntensity = stage === 'working' ? actInfo.intensity : 'normal';

      const energyBase =
        stage === 'working' ? (actInfo.intensity === 'heavy' ? 0.95 : 0.72)
        : stage === 'attention' ? 0.90
        : stage === 'completed_unread' ? (st.celebrationSettled ? 0.25 : 0.90)
        : stage === 'post_review_resting' ? 0.18
        : 0.55;

      return {
        petId: st.petId,
        species: st.species,
        pose: st.pose,
        basePose: basePoseOf(st.pose),
        prop: st.prop,
        sym: st.sym,
        emotionBadge: st.emotionBadge,
        speechBubbleEmoji: st.speechBubbleEmoji,
        microMotion: computeMicroMotion(st, st.pose, energyBase),
        rigOpts: buildRigOpts(st, pet, st.pose),
        activityCategory: actInfo.category,
        beatKind: st.beatKind,
        beatSeq: st.beatSeq,
        isIdleBeat: st.isIdleBeat,
        beatRemainingSec: +st.beatRemainingSec.toFixed(3),
      };
    }

    function getSpeciesCatalog(speciesOrAgent) {
      const sp = resolveSpecies(speciesOrAgent);
      return SPECIES_CATALOG[sp];
    }

    function getCoverageReport() {
      const perSpecies = {};
      const overallSeen = new Set();
      for (let i = 0; i < SPECIES_LIST.length; i += 1) {
        const sp = SPECIES_LIST[i];
        const seen = seenBySpecies.get(sp);
        const seenIdle = seenIdleBySpecies.get(sp);
        const cat = SPECIES_CATALOG[sp];
        for (const p of seen) overallSeen.add(p);
        const missing = cat.poses.filter((p) => !seen.has(p));
        const missingIdleVariants = cat.idleVariants.filter((v) => !seenIdle.has(v));
        perSpecies[sp] = {
          covered: seen.size,
          total: cat.poses.length,
          ratio: +(seen.size / cat.poses.length).toFixed(4),
          missing,
          idleVariantsCovered: seenIdle.size,
          idleVariantsTotal: cat.idleVariants.length,
          missingIdleVariants,
        };
      }
      return {
        overall: {
          covered: overallSeen.size,
          total: ALL_BASE_POSES.length,
          ratio: +(overallSeen.size / ALL_BASE_POSES.length).toFixed(4),
          missing: ALL_BASE_POSES.filter((p) => !overallSeen.has(p)),
        },
        emotions: {
          covered: seenEmotions.size,
          total: EMOTIONS_CATALOG.length,
          ratio: +(seenEmotions.size / EMOTIONS_CATALOG.length).toFixed(4),
          missing: EMOTIONS_CATALOG.filter((e) => !seenEmotions.has(e)),
        },
        backToBackIdleRepeats: totalBackToBackIdleRepeats,
        trackedPets: petStates.size,
        perSpecies,
      };
    }

    function removePet(petId) {
      const id = String(petId || '').trim();
      const st = petStates.get(id);
      if (!st) return false;
      st.toolCategoriesUsed.clear();
      st.playedCounts.clear();
      petStates.delete(id);
      return true;
    }

    function reset() {
      for (const st of petStates.values()) {
        st.toolCategoriesUsed.clear();
        st.playedCounts.clear();
      }
      petStates.clear();
      for (const s of seenBySpecies.values()) s.clear();
      for (const s of seenIdleBySpecies.values()) s.clear();
      seenEmotions.clear();
      totalBackToBackIdleRepeats = 0;
    }

    return {
      resolveBehavior,
      triggerInteraction,
      getCoverageReport,
      getSpeciesCatalog,
      getTrackedPetCount: () => petStates.size,
      removePet,
      reset,
    };
  }

  // ============================================================================
  // 7. Public Module Export (Node CommonJS + Browser Global)
  // ============================================================================

  const api = Object.freeze({
    CATALOG,
    ALL_BASE_POSES,
    SLASH_POSES,
    PI_AIR_ALLOWED_POSES,
    PI_GROUND_FORBIDDEN_POSES,
    PI_AIR_ACTIVITY_REPERTOIRES,
    ACTIVITY_REPERTOIRES,
    WORK_BEAT_DURATIONS,
    SPECIES_CATALOG,
    SYMS_CATALOG,
    EMOTIONS_CATALOG,
    POSE_META,
    resolveSpecies,
    isPoseSupportedForSpecies,
    sanitizePiPoseForSurface,
    detectActivityCategory,
    getStateBehaviorMatrix,
    evaluatePoseCoverage,
    createSeededRng,
    createBehaviorDirector,
  });

  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  G.__ORCA_PRISM_BEHAVIOR_DIRECTOR__ = api;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__ = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
