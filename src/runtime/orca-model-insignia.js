// Obsidian Prism — Bespoke Mainstream Model-Family Crystal Insignia & Crystal-Emitted Falling-Sand Engine
// Zero external dependencies. Dual Node (CommonJS) + Browser/Electron (`window.__ORCA_PRISM_MODEL_INSIGNIA__`).
// STRICT IRON LAW: Strictly external companion micro-crystals, crystal-emitted falling sand, collaboration stars & affiliation rings.
// Never modifies any mascot pixel body, face, proportions, or vendor palette.
(function (root) {
  'use strict';

  const G =
    root ||
    (typeof globalThis !== 'undefined'
      ? globalThis
      : typeof window !== 'undefined'
        ? window
        : null);

  const M = Math;
  const TAU = M.PI * 2;
  const GRID_SIZE = 14;
  const MINI_GRID_SIZE = 9;
  const DEFAULT_TRAIL_CAPACITY = 28;
  const MAX_TRAIL_CAPACITY = 96;

  // =========================================================================
  // 1. Theme & Color Helpers
  // =========================================================================

  function normalizeTheme(theme) {
    if (theme === 'light' || theme === 'crystal-light' || theme === 'alabaster-light') {
      return 'light';
    }
    if (theme === false) return 'light';
    return 'dark';
  }

  function hexToRgb(hex) {
    if (typeof hex !== 'string') return { r: 148, g: 163, b: 184 };
    const clean = hex.trim().replace(/^#/, '');
    if (clean.length === 3) {
      return {
        r: parseInt(clean[0] + clean[0], 16) || 0,
        g: parseInt(clean[1] + clean[1], 16) || 0,
        b: parseInt(clean[2] + clean[2], 16) || 0,
      };
    }
    if (clean.length >= 6) {
      return {
        r: parseInt(clean.slice(0, 2), 16) || 0,
        g: parseInt(clean.slice(2, 4), 16) || 0,
        b: parseInt(clean.slice(4, 6), 16) || 0,
      };
    }
    return { r: 148, g: 163, b: 184 };
  }

  function relativeLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const lin = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : M.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  function contrastRatio(hexA, hexB) {
    const l1 = relativeLuminance(hexA);
    const l2 = relativeLuminance(hexB);
    const hi = M.max(l1, l2);
    const lo = M.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  // =========================================================================
  // 2. All 12 Mainstream Model Families + Deterministic Generic Fallback
  //    Each grid is strictly 14x14 logical pixels:
  //      '.' = transparent
  //      'o' = adaptive contrast rim (rimDark on light bg, rimLight on dark bg)
  //      '1' = palette.primary
  //      '2' = palette.secondary
  //      '3' = palette.highlight
  //      '4' = palette.accent (deep facet / eclipse dark core / flame red base)
  //    Each family also defines bespoke falling-sand physics (sandProfile):
  //      gravity (32..68 px/s^2), terminalVy (55..95 px/s), driftBack (0.10..0.24),
  //      initVyMin..Max, flutterAmp/Freq, breezeX, lifeMin..Max (0.55..1.15s).
  // =========================================================================

  const RAW_FAMILIES = [
    {
      id: 'gemini',
      displayName: 'Gemini',
      shortBadge: 'Ge',
      primaryRegex: /gemini|gemma/i,
      regex: /gemini|\bneon\b|gemma/i,
      agentHintRegex: /(?:^|[^a-z0-9])(?:gemini|antigravity|agy|gemma)(?:$|[^a-z0-9]|[_-])/i,
      crystalShape: '4-point prismatic starburst crystal',
      shimmerStyle: 'prismaticGlint',
      trailStyle: 'prismaticSand',
      sandProfile: {
        gravity: 44,
        terminalVy: 72,
        initVyMin: 7,
        initVyMax: 15,
        driftBack: 0.16,
        flutterAmp: 10,
        flutterFreq: 8.5,
        breezeX: 0,
        lifeMin: 0.68,
        lifeMax: 1.02,
      },
      palette: {
        primary: '#669DF6',
        secondary: '#38BDF8',
        highlight: '#C4B5FD',
        accent: '#F5F3FF',
        rimDark: '#1E2B5C',
        rimLight: 'rgba(196, 181, 253, 0.44)',
        lightTrailInk: '#2563EB',
      },
      grid: [
        '......oo......',
        '.....o32o.....',
        '.....o13o.....',
        '....o1122o....',
        '...o133322o...',
        '.oo13344322oo.',
        'o311344443223o',
        'o211344443213o',
        '.oo22344311oo.',
        '...o223331o...',
        '....o2211o....',
        '.....o31o.....',
        '.....o23o.....',
        '......oo......',
      ],
    },
    {
      id: 'claude',
      displayName: 'Claude',
      shortBadge: 'Cl',
      primaryRegex: /claude|fable|opus|sonnet|haiku|anthropic/i,
      regex: /claude|fable|opus|sonnet|haiku|anthropic|(?:^|[^a-z0-9])sol(?:$|[^a-z0-9])/i,
      agentHintRegex: /\b(?:claude|claude-code|anthropic|clawd)\b/i,
      crystalShape: 'Warm terracotta flare diamond-spark',
      shimmerStyle: 'emberBreath',
      trailStyle: 'emberSand',
      sandProfile: {
        gravity: 36,
        terminalVy: 60,
        initVyMin: 6,
        initVyMax: 13,
        driftBack: 0.15,
        flutterAmp: 13,
        flutterFreq: 6.8,
        breezeX: 0,
        lifeMin: 0.78,
        lifeMax: 1.12,
      },
      palette: {
        primary: '#D97757',
        secondary: '#F59E0B',
        highlight: '#FDE68A',
        accent: '#FFFBEB',
        rimDark: '#5C2412',
        rimLight: 'rgba(253, 230, 138, 0.42)',
        lightTrailInk: '#C25934',
      },
      grid: [
        '......oo......',
        '..o..o22o..o..',
        '.o2o.o11o.o2o.',
        '..o1oo12oo1o..',
        '...o112311o...',
        '.ooo123321ooo.',
        'o211234432112o',
        'o211234432112o',
        '.ooo123321ooo.',
        '...o113211o...',
        '..o1oo21oo1o..',
        '.o2o.o11o.o2o.',
        '..o..o22o..o..',
        '......oo......',
      ],
    },
    {
      id: 'openai',
      displayName: 'OpenAI / GPT',
      shortBadge: 'GP',
      primaryRegex: /gpt|codex|chatgpt|openai|(?:^|[^a-z0-9])o[134](?:$|[^a-z0-9]|[-_.]?(?:mini|pro|preview|high|low|medium|max|nano|turbo|flex))/i,
      regex: /gpt|astra|codex|chatgpt|openai|(?:^|[^a-z0-9])o[134](?:$|[^a-z0-9]|[-_.]?(?:mini|pro|preview|high|low|medium|max|nano|turbo|flex))/i,
      agentHintRegex: /\b(?:codex|openai|chatgpt|gpt)\b/i,
      crystalShape: 'Emerald hexagonal matrix core',
      shimmerStyle: 'matrixScan',
      trailStyle: 'matrixSand',
      sandProfile: {
        gravity: 52,
        terminalVy: 78,
        initVyMin: 9,
        initVyMax: 17,
        driftBack: 0.12,
        flutterAmp: 3.5,
        flutterFreq: 6.0,
        breezeX: 0,
        lifeMin: 0.62,
        lifeMax: 0.92,
      },
      palette: {
        primary: '#10B981',
        secondary: '#34D399',
        highlight: '#D1FAE5',
        accent: '#047857',
        rimDark: '#064E3B',
        rimLight: 'rgba(167, 243, 208, 0.42)',
        lightTrailInk: '#059669',
      },
      grid: [
        '....oooooo....',
        '...o122221o...',
        '..o12333321o..',
        '.o123oooo321o.',
        'o123o....o321o',
        'o12o..33..o21o',
        'o12o.3223.o21o',
        'o12o.3223.o21o',
        'o12o..33..o21o',
        'o123o....o321o',
        '.o123oooo321o.',
        '..o12333321o..',
        '...o122221o...',
        '....oooooo....',
      ],
    },
    {
      id: 'deepseek',
      displayName: 'DeepSeek',
      shortBadge: 'DS',
      regex: /deepseek|(?:^|[^a-z0-9])ds[-_.\s/:]?(?:r1|v[234]|chat|coder|reasoner)(?:$|[^a-z0-9])/i,
      agentHintRegex: /\b(?:deepseek|reasonix|dsh|dsb|ds)\b/i,
      crystalShape: 'Deep-ocean droplet + concentric ripple arc',
      shimmerStyle: 'ripplePulse',
      trailStyle: 'oceanSplashSand',
      sandProfile: {
        gravity: 50,
        terminalVy: 82,
        initVyMin: 8,
        initVyMax: 18,
        driftBack: 0.14,
        flutterAmp: 7,
        flutterFreq: 7.2,
        breezeX: 0,
        lifeMin: 0.68,
        lifeMax: 1.0,
      },
      palette: {
        primary: '#3B82F6',
        secondary: '#60A5FA',
        highlight: '#F0F9FF',
        accent: '#1D4ED8',
        rimDark: '#172554',
        rimLight: 'rgba(186, 230, 253, 0.80)',
        lightTrailInk: '#1D4ED8',
      },
      grid: [
        '......oo......',
        '.....o32o.....',
        '....o3112o....',
        '....o3111o....',
        '...o331112o...',
        '...o131112o...',
        '...o111122o...',
        '...o411224o...',
        '....o4224o....',
        '.....oooo.....',
        '..oo......oo..',
        '.o32oooooo23o.',
        '..oo123321oo..',
        '....oooooo....',
      ],
    },
    {
      id: 'qwen',
      displayName: 'Qwen',
      shortBadge: 'Qw',
      regex: /qwen|\bqwq\b|\bqvq\b|tongyi/i,
      agentHintRegex: /\b(?:qwen|qwen-code|qwq|tongyi)\b/i,
      crystalShape: 'Violet double-ringed star nucleus',
      shimmerStyle: 'orbitalNucleus',
      trailStyle: 'helicalStardustSand',
      sandProfile: {
        gravity: 42,
        terminalVy: 68,
        initVyMin: 7,
        initVyMax: 14,
        driftBack: 0.17,
        flutterAmp: 18,
        flutterFreq: 10.5,
        breezeX: 0,
        lifeMin: 0.74,
        lifeMax: 1.08,
      },
      palette: {
        primary: '#7C3AED',
        secondary: '#C084FC',
        highlight: '#F3E8FF',
        accent: '#5B21B6',
        rimDark: '#2E1065',
        rimLight: 'rgba(216, 180, 254, 0.46)',
        lightTrailInk: '#6D28D9',
      },
      grid: [
        '..ooo....ooo..',
        '.o232o..o121o.',
        '.o3o21oo12o3o.',
        '..oo.o22o.oo..',
        '....o2332o....',
        '...o133331o...',
        '..o12333321o..',
        '..o12333321o..',
        '...o133331o...',
        '....o2332o....',
        '..oo.o22o.oo..',
        '.o3o12oo21o3o.',
        '.o121o..o232o.',
        '..ooo....ooo..',
      ],
    },
    {
      id: 'kimi',
      displayName: 'Kimi',
      shortBadge: 'Ki',
      regex: /kimi|moonshot/i,
      agentHintRegex: /\b(?:kimi|kimi-cli|moonshot)\b/i,
      crystalShape: 'Silver crescent moon crystal',
      shimmerStyle: 'lunarSheen',
      trailStyle: 'lunarCrescentSand',
      sandProfile: {
        gravity: 32,
        terminalVy: 55,
        initVyMin: 6,
        initVyMax: 12,
        driftBack: 0.18,
        flutterAmp: 12,
        flutterFreq: 5.2,
        breezeX: 0,
        lifeMin: 0.85,
        lifeMax: 1.15,
      },
      palette: {
        primary: '#E2E8F0',
        secondary: '#38BDF8',
        highlight: '#FFFFFF',
        accent: '#94A3B8',
        rimDark: '#1E293B',
        rimLight: 'rgba(226, 232, 240, 0.46)',
        lightTrailInk: '#0284C7',
      },
      grid: [
        '.....ooooo....',
        '...oo33112o...',
        '..o331122o....',
        '.o33112o..oo..',
        '.o3112o..o33o.',
        'o3312o....oo..',
        'o3112o........',
        'o3112o........',
        'o3312o........',
        '.o3112o.......',
        '.o33112o..oo..',
        '..o331122o2o..',
        '...oo11222o...',
        '.....ooooo....',
      ],
    },
    {
      id: 'glm',
      displayName: 'GLM / Zhipu',
      shortBadge: 'GL',
      regex: /chatglm|zhipu|bigmodel|codegeex|(?:^|[^a-z0-9])glm(?:$|[^a-z0-9]|[-_.\s]?\d)/i,
      agentHintRegex: /\b(?:glm|zhipu|bigmodel|chatglm|codegeex|zcode|z\.?ai)\b/i,
      crystalShape: 'Jade-cyan beveled prism bar',
      shimmerStyle: 'prismSweep',
      trailStyle: 'jadeShardSand',
      sandProfile: {
        gravity: 48,
        terminalVy: 76,
        initVyMin: 8,
        initVyMax: 16,
        driftBack: 0.21,
        flutterAmp: 8,
        flutterFreq: 7.5,
        breezeX: -10,
        lifeMin: 0.64,
        lifeMax: 0.96,
      },
      palette: {
        primary: '#06B6D4',
        secondary: '#3B82F6',
        highlight: '#CFFAFE',
        accent: '#0E7490',
        rimDark: '#083344',
        rimLight: 'rgba(103, 232, 249, 0.46)',
        lightTrailInk: '#0891B2',
      },
      grid: [
        '........oooo..',
        '.......o3311o.',
        '......o331122o',
        '.....o331122o.',
        '....o331122o..',
        '...o331122o...',
        '..o331122o..o.',
        '.o331122o..o3o',
        'o331122o..o32o',
        'o311224o.o12o.',
        '.o1224o..o2o..',
        '..oooo....o...',
        '..............',
        '..............',
      ],
    },
    {
      id: 'minimax',
      displayName: 'MiniMax',
      shortBadge: 'MM',
      regex: /mini[-_\s]?max|abab|(?:mini[-_\s]?max|mm)[-_\s./:]?m[123](?:$|[^a-z0-9])/i,
      agentHintRegex: /\b(?:minimax|minimax-code|mcode|abab)\b/i,
      crystalShape: 'Crimson-coral acoustic wave crystal',
      shimmerStyle: 'acousticPulse',
      trailStyle: 'acousticPulseSand',
      sandProfile: {
        gravity: 46,
        terminalVy: 74,
        initVyMin: 7,
        initVyMax: 16,
        driftBack: 0.16,
        flutterAmp: 9,
        flutterFreq: 12.0,
        breezeX: 0,
        lifeMin: 0.64,
        lifeMax: 0.96,
      },
      palette: {
        primary: '#F43F5E',
        secondary: '#FB923C',
        highlight: '#FFE4E6',
        accent: '#BE123C',
        rimDark: '#4C0519',
        rimLight: 'rgba(253, 164, 175, 0.46)',
        lightTrailInk: '#E11D48',
      },
      grid: [
        '.....oooo.....',
        '.....o33o.....',
        '.....o31o.....',
        '.oo..o11o..oo.',
        'o32o.o11o.o23o',
        'o21o.o11o.o12o',
        'o21o.o11o.o12o',
        'o11o.o11o.o11o',
        'o14o.o14o.o41o',
        'o44o.o44o.o44o',
        '.oo..o44o..oo.',
        '.....o44o.....',
        '.....o44o.....',
        '.....oooo.....',
      ],
    },
    {
      id: 'grok',
      displayName: 'Grok / xAI',
      shortBadge: 'Gk',
      regex: /grok|(?:^|[^a-z0-9])x-?ai(?:$|[^a-z0-9])/i,
      agentHintRegex: /\b(?:grok|xai|x-ai)\b/i,
      crystalShape: 'Solar-eclipse tilted ring + dark core',
      shimmerStyle: 'eclipseCorona',
      trailStyle: 'eclipseSparkSand',
      sandProfile: {
        gravity: 66,
        terminalVy: 95,
        initVyMin: 12,
        initVyMax: 24,
        driftBack: 0.22,
        flutterAmp: 6,
        flutterFreq: 9.0,
        breezeX: 0,
        lifeMin: 0.55,
        lifeMax: 0.82,
      },
      palette: {
        primary: '#F8FAFC',
        secondary: '#F97316',
        highlight: '#111827',
        accent: '#111827',
        rimDark: '#0F172A',
        rimLight: 'rgba(249, 115, 22, 0.54)',
        lightTrailInk: '#EA580C',
      },
      grid: [
        '..........ooo.',
        '....oooo.o12o.',
        '...o1111o12o..',
        '..o1444412o...',
        '.o1444442o1o..',
        '.o144442141o..',
        '.o144421442o..',
        '.o244124441o..',
        '.o141244441o..',
        '..o12444441o..',
        '..o2144441o...',
        '.o21o1111o....',
        '.o21o.oooo....',
        '.ooo..........',
      ],
    },
    {
      id: 'llama',
      displayName: 'Llama / Meta',
      shortBadge: 'Ll',
      regex: /llama|(?:^|[^a-z0-9])(?:meta|muse)(?:$|[^a-z0-9])/i,
      agentHintRegex: /\b(?:llama|meta|muse(?:[-_]?code)?|musecode)\b/i,
      crystalShape: 'Ice-blue twin chevron feather crystal',
      shimmerStyle: 'featherDrift',
      trailStyle: 'frostFeatherSand',
      sandProfile: {
        gravity: 35,
        terminalVy: 58,
        initVyMin: 6,
        initVyMax: 13,
        driftBack: 0.18,
        flutterAmp: 17,
        flutterFreq: 5.8,
        breezeX: 0,
        lifeMin: 0.8,
        lifeMax: 1.14,
      },
      palette: {
        primary: '#0284C7',
        secondary: '#7DD3FC',
        highlight: '#F0F9FF',
        accent: '#0369A1',
        rimDark: '#0C4A6E',
        rimLight: 'rgba(125, 211, 252, 0.46)',
        lightTrailInk: '#0369A1',
      },
      grid: [
        '......oo......',
        '.....o33o.....',
        '....o3223o....',
        '...o321123o...',
        '..o211oo112o..',
        '.o21oo33oo12o.',
        '.o1o.o22o.o1o.',
        '..o.o3223o.o..',
        '...o321123o...',
        '..o211oo112o..',
        '.o214o..o412o.',
        '.o14o....o41o.',
        '..oo......oo..',
        '..............',
      ],
    },
    {
      id: 'mistral',
      displayName: 'Mistral',
      shortBadge: 'Ms',
      regex: /mistral|codestral|devstral|mixtral|pixtral|ministral|magistral/i,
      agentHintRegex: /\b(?:mistral(?:[-_]?vibe)?|codestral|devstral|mixtral|pixtral)\b/i,
      crystalShape: 'Flame stepped-chevron triple crystal',
      shimmerStyle: 'flameStep',
      trailStyle: 'flameCascadeSand',
      sandProfile: {
        gravity: 60,
        terminalVy: 88,
        initVyMin: 10,
        initVyMax: 20,
        driftBack: 0.18,
        flutterAmp: 8,
        flutterFreq: 10.0,
        breezeX: 0,
        lifeMin: 0.58,
        lifeMax: 0.88,
      },
      palette: {
        primary: '#EA580C',
        secondary: '#FACC15',
        highlight: '#EF4444',
        accent: '#EF4444',
        rimDark: '#7C2D12',
        rimLight: 'rgba(250, 204, 21, 0.46)',
        lightTrailInk: '#C2410C',
      },
      grid: [
        '.oooo....oooo.',
        '.o22o....o22o.',
        '.o22oo..oo22o.',
        '.o222oooo222o.',
        '.o1122222211o.',
        '.o1112222111o.',
        '.o1111221111o.',
        '.o411o11o114o.',
        '.o441o11o144o.',
        '.o444oooo444o.',
        '.o444o..o444o.',
        '.o444o..o444o.',
        '.ooooo..ooooo.',
        '..............',
      ],
    },
    {
      id: 'doubao',
      displayName: 'Doubao / Seed',
      shortBadge: 'Db',
      regex: /doubao|skylark|bytedance|(?:^|[^a-z0-9])seed(?:$|[^a-z0-9])/i,
      agentHintRegex: /\b(?:doubao|seed|skylark|bytedance)\b/i,
      crystalShape: 'Clear-sky twin-leaf sprout crystal',
      shimmerStyle: 'dewBounce',
      trailStyle: 'dewDropSand',
      sandProfile: {
        gravity: 34,
        terminalVy: 56,
        initVyMin: 6,
        initVyMax: 12,
        driftBack: 0.15,
        flutterAmp: 11,
        flutterFreq: 6.2,
        breezeX: 0,
        lifeMin: 0.8,
        lifeMax: 1.12,
      },
      palette: {
        primary: '#3B82F6',
        secondary: '#2DD4BF',
        highlight: '#CCFBF1',
        accent: '#1D4ED8',
        rimDark: '#1E3A8A',
        rimLight: 'rgba(45, 212, 191, 0.46)',
        lightTrailInk: '#0D9488',
      },
      grid: [
        '.oooo....oooo.',
        'o3111o..o2223o',
        'o13111oo22232o',
        'o11111oo22222o',
        '.o1111oo2222o.',
        '..oo113322oo..',
        '....oo33oo....',
        '.....o12o.....',
        '.....o12o.....',
        '....o3123o....',
        '...o411222o...',
        '....oooooo....',
        '..............',
        '..............',
      ],
    },
    {
      id: 'generic',
      displayName: 'Generic Model',
      shortBadge: 'AI',
      regex: /.^/, // Never matches directly; used strictly as deterministic fallback
      agentHintRegex: /.^/,
      crystalShape: 'Clean silver-slate octahedron',
      shimmerStyle: 'neutralGlint',
      trailStyle: 'neutralFineSand',
      sandProfile: {
        gravity: 44,
        terminalVy: 70,
        initVyMin: 7,
        initVyMax: 14,
        driftBack: 0.15,
        flutterAmp: 7,
        flutterFreq: 6.5,
        breezeX: 0,
        lifeMin: 0.66,
        lifeMax: 0.98,
      },
      palette: {
        primary: '#94A3B8',
        secondary: '#CBD5E1',
        highlight: '#F8FAFC',
        accent: '#64748B',
        rimDark: '#334155',
        rimLight: 'rgba(226, 232, 240, 0.40)',
        lightTrailInk: '#475569',
      },
      grid: [
        '......oo......',
        '.....o32o.....',
        '....o3321o....',
        '...o332211o...',
        '..o33221144o..',
        '.o3322211144o.',
        '.o2222111144o.',
        '.o2221111444o.',
        '..o21111444o..',
        '...o111444o...',
        '....o1144o....',
        '.....o44o.....',
        '......oo......',
        '..............',
      ],
    },
  ];

  // Dedicated hand-crafted native 9x9 integer micro-crystal grids (ZERO fractional downscaling!)
  const MINI_GRIDS_BY_ID = Object.freeze({
    gemini: Object.freeze([
      '....o....',
      '...o3o...',
      '...o1o...',
      '.oo132oo.',
      'o3134323o',
      '.oo231oo.',
      '...o2o...',
      '...o3o...',
      '....o....',
    ]),
    claude: Object.freeze([
      '....o....',
      '.2.o2o.2.',
      '..o131o..',
      '.o12321o.',
      'o2134312o',
      '.o12321o.',
      '..o131o..',
      '.2.o2o.2.',
      '....o....',
    ]),
    openai: Object.freeze([
      '..ooooo..',
      '.o12221o.',
      'o1233321o',
      'o12o.o21o',
      'o12.3.21o',
      'o12o.o21o',
      'o1233321o',
      '.o12221o.',
      '..ooooo..',
    ]),
    deepseek: Object.freeze([
      '....o....',
      '...o3o...',
      '..o312o..',
      '..o311o..',
      '..o112o..',
      '...o4o...',
      '.oo...oo.',
      'o3211123o',
      '..ooooo..',
    ]),
    qwen: Object.freeze([
      '.oo...oo.',
      'o23o.o12o',
      '.oo232oo.',
      '..o131o..',
      '.o12321o.',
      '..o131o..',
      '.oo232oo.',
      'o12o.o23o',
      '.oo...oo.',
    ]),
    kimi: Object.freeze([
      '...oooo..',
      '..o3312o.',
      '.o3312o..',
      'o3312o.3.',
      'o3112o...',
      'o3312o...',
      '.o3312o..',
      '..o1122o.',
      '...oooo..',
    ]),
    glm: Object.freeze([
      '.....ooo.',
      '....o311o',
      '...o3122o',
      '..o3122o.',
      '.o3122o..',
      'o3122o.o.',
      'o3124oo3o',
      '.o124o.o.',
      '..ooo....',
    ]),
    minimax: Object.freeze([
      '...ooo...',
      '...o3o...',
      'oo.o1o.oo',
      'o2.o1o.2o',
      'o1.o1o.1o',
      'o4.o4o.4o',
      'oo.o4o.oo',
      '...o4o...',
      '...ooo...',
    ]),
    grok: Object.freeze([
      '......oo.',
      '..oooo12o',
      '.o14412o.',
      '.o1442o1o',
      '.o142141o',
      '.o214441o',
      '.o24441o.',
      'o21oooo..',
      '.oo......',
    ]),
    llama: Object.freeze([
      '....o....',
      '...o3o...',
      '..o323o..',
      '.o21o12o.',
      '.o1o3o1o.',
      '..o323o..',
      '.o21o12o.',
      '.o14o41o.',
      '..oo.oo..',
    ]),
    mistral: Object.freeze([
      'oo.....oo',
      'o2o...o2o',
      'o22ooo22o',
      'o1222221o',
      'o1112111o',
      'o41o1o14o',
      'o44ooo44o',
      'o44o.o44o',
      'ooo...ooo',
    ]),
    doubao: Object.freeze([
      '.oo...oo.',
      'o31o.o23o',
      'o111o222o',
      '.o11322o.',
      '..oo3oo..',
      '...o12o..',
      '...o32o..',
      '..o4122o.',
      '...oooo..',
    ]),
    generic: Object.freeze([
      '....o....',
      '...o3o...',
      '..o321o..',
      '.o32214o.',
      'o3221144o',
      '.o22114o.',
      '..o214o..',
      '...o4o...',
      '....o....',
    ]),
  });

  const MINI_GLINT_PTS = Object.freeze({
    gemini: Object.freeze([[4, 4], [4, 1], [7, 4], [4, 7], [1, 4]]),
    claude: Object.freeze([[4, 4], [1, 1], [7, 1], [7, 7], [1, 7]]),
    openai: Object.freeze([[4, 4], [4, 2], [4, 6]]),
    deepseek: Object.freeze([[4, 1], [4, 2], [4, 7]]),
    qwen: Object.freeze([[4, 4], [2, 1], [6, 7]]),
    kimi: Object.freeze([[7, 3], [2, 2], [1, 4]]),
    glm: Object.freeze([[6, 1], [4, 3], [2, 5]]),
    minimax: Object.freeze([[4, 1], [1, 3], [7, 3]]),
    grok: Object.freeze([[7, 1], [4, 4], [1, 7]]),
    llama: Object.freeze([[4, 1], [4, 5]]),
    mistral: Object.freeze([[1, 1], [7, 1], [4, 4]]),
    doubao: Object.freeze([[4, 3], [1, 1], [7, 1]]),
    generic: Object.freeze([[4, 1], [3, 3]]),
  });

  function compileGridRuns(grid) {
    const runs = [];
    for (let y = 0; y < grid.length; y++) {
      const row = grid[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        let len = 1;
        while (x + len < row.length && row[x + len] === ch) len++;
        runs.push(Object.freeze({ x, y, len, ch }));
        x += len - 1;
      }
    }
    return Object.freeze(runs);
  }

  // Freeze descriptors & pre-compile horizontal pixel runs per family for fast zero-GC rendering
  const FAMILY_BY_ID = Object.create(null);
  const MODEL_FAMILIES = Object.freeze(
    RAW_FAMILIES.map((raw, index) => {
      const miniGrid = MINI_GRIDS_BY_ID[raw.id] || MINI_GRIDS_BY_ID.generic;
      const frozen = Object.freeze({
        index,
        id: raw.id,
        displayName: raw.displayName,
        shortBadge: raw.shortBadge,
        primaryRegex: raw.primaryRegex || raw.regex,
        regex: raw.regex,
        agentHintRegex: raw.agentHintRegex,
        crystalShape: raw.crystalShape,
        shimmerStyle: raw.shimmerStyle,
        trailStyle: raw.trailStyle,
        sandProfile: Object.freeze({ ...raw.sandProfile }),
        palette: Object.freeze({ ...raw.palette }),
        grid: Object.freeze(raw.grid.slice()),
        miniGrid,
        _runs: compileGridRuns(raw.grid),
        _miniRuns: compileGridRuns(miniGrid),
      });
      FAMILY_BY_ID[raw.id] = frozen;
      return frozen;
    })
  );
  Object.freeze(FAMILY_BY_ID);

  const MAINSTREAM_FAMILIES = Object.freeze(MODEL_FAMILIES.filter((f) => f.id !== 'generic'));
  const GENERIC_FAMILY = FAMILY_BY_ID.generic;

  // =========================================================================
  // 3. Model Family Resolution & Crystal Anchor Geometry
  // =========================================================================

  const PROVIDER_COLON_PREFIX_RE = /^([a-z][a-z_-]{1,24}):(.*)$/i;
  const PURE_MODEL_TAG_RE = /^(?:\d+(?:\.\d+)?[a-z0-9_-]*|latest|free|beta|alpha|preview|thinking|instruct|chat|fast|mini|pro|max|high|low|medium)$/i;
  // Orca v1.4.315-v1.4.317 (model-id-label.ts): context-window bracket suffixes like `claude-opus-5-5[1m]`
  const MODEL_WINDOW_SUFFIX_RE = /\[[^\]]*\]$/;

  // Orca v1.4.311+ (dsh-model-id.ts): DSH names models by JSON `[provider, model]` wire tuples,
  // e.g. `["deepseek-official","deepseek-flash"]`. Unwrap cleanly to [provider, model].
  function parseDshModelTuple(rawModel) {
    if (typeof rawModel !== 'string') return null;
    const trimmed = rawModel.trim();
    if (!trimmed.startsWith('[')) return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (
        Array.isArray(parsed) &&
        parsed.length === 2 &&
        typeof parsed[0] === 'string' &&
        typeof parsed[1] === 'string'
      ) {
        const provider = parsed[0].trim();
        const model = parsed[1].trim();
        if (provider || model) return [provider, model];
      }
    } catch {}
    return null;
  }

  function stripModelWindowSuffix(rawModel) {
    if (typeof rawModel !== 'string') return '';
    const trimmed = rawModel.trim();
    if (!trimmed || trimmed.startsWith('[')) return trimmed;
    const stripped = trimmed.replace(MODEL_WINDOW_SUFFIX_RE, '').trim();
    return stripped || trimmed;
  }

  function formatShortModelName(rawModel, fallback) {
    const fb = fallback == null ? '' : String(fallback).trim();
    const tuple = parseDshModelTuple(rawModel);
    const unwrapped = tuple ? (tuple[1] || tuple[0]) : rawModel;
    const raw = stripModelWindowSuffix(String(unwrapped == null ? '' : unwrapped).replace(/\s+/g, ' ').trim());
    if (!raw) return fb;
    let s = raw;
    if (s.includes('/')) {
      const parts = s.split('/').map((p) => p.trim()).filter(Boolean);
      s = parts.length > 0 ? parts[parts.length - 1] : '';
    }
    const colonMatch = PROVIDER_COLON_PREFIX_RE.exec(s);
    if (colonMatch) {
      const rhs = String(colonMatch[2] || '').trim();
      if (rhs && !PURE_MODEL_TAG_RE.test(rhs)) {
        s = rhs;
      }
    }
    s = stripModelWindowSuffix(s.replace(/\s+\(default\)$/i, '').replace(/\s+/g, ' ').trim());
    return s || fb;
  }

  function cleanModelDisplay(rawModel, fallbackName) {
    const tuple = parseDshModelTuple(rawModel);
    const unwrapped = tuple ? (tuple[1] || tuple[0]) : rawModel;
    const s = stripModelWindowSuffix(String(unwrapped == null ? '' : unwrapped).replace(/\s+/g, ' ').trim());
    if (!s) return fallbackName;
    if (s.length <= 48) return s;
    return s.slice(0, 45) + '...';
  }

  const RESOLVE_FAMILY_CACHE = new Map();
  const RESOLVE_FAMILY_CACHE_MAX = 128;

  function resolveModelFamily(modelName, agentHint) {
    const rawModel = String(modelName == null ? '' : modelName).trim();
    const rawHint = String(agentHint == null ? '' : agentHint).trim();
    const cacheKey = `${rawModel}\x00${rawHint}`;
    const cached = RESOLVE_FAMILY_CACHE.get(cacheKey);
    if (cached) return cached;

    const dshTuple = parseDshModelTuple(rawModel);
    const effectiveModel = dshTuple ? (dshTuple[1] || dshTuple[0]) : rawModel;
    const effectiveHint = rawHint || (dshTuple ? dshTuple[0] : '');

    let matched = null;
    let matchedBy = 'fallback';

    if (effectiveModel) {
      // Pass 1: explicit provider/family names take precedence (e.g. gpt-6.2-sol -> openai, not claude via sol)
      for (let i = 0; i < MAINSTREAM_FAMILIES.length; i++) {
        const fam = MAINSTREAM_FAMILIES[i];
        if (fam.primaryRegex.test(effectiveModel)) {
          matched = fam;
          matchedBy = 'model';
          break;
        }
      }
      // Pass 2: short codename aliases (e.g. bare 6.2-sol -> claude, neon-high -> gemini, astra -> openai)
      if (!matched) {
        for (let i = 0; i < MAINSTREAM_FAMILIES.length; i++) {
          const fam = MAINSTREAM_FAMILIES[i];
          if (fam.regex.test(effectiveModel)) {
            matched = fam;
            matchedBy = 'model';
            break;
          }
        }
      }
    }

    if (!matched && effectiveHint) {
      for (let i = 0; i < MAINSTREAM_FAMILIES.length; i++) {
        const fam = MAINSTREAM_FAMILIES[i];
        if (fam.primaryRegex.test(effectiveHint)) {
          matched = fam;
          matchedBy = 'agentHint';
          break;
        }
      }
      if (!matched) {
        for (let i = 0; i < MAINSTREAM_FAMILIES.length; i++) {
          const fam = MAINSTREAM_FAMILIES[i];
          if (fam.regex.test(effectiveHint) || fam.agentHintRegex.test(effectiveHint)) {
            matched = fam;
            matchedBy = 'agentHint';
            break;
          }
        }
      }
    }

    const family = matched || GENERIC_FAMILY;
    const isFallback = family.id === 'generic';

    const result = Object.freeze({
      index: family.index,
      id: family.id,
      familyId: family.id,
      displayName: family.displayName,
      shortBadge: family.shortBadge,
      regex: family.regex,
      crystalShape: family.crystalShape,
      shimmerStyle: family.shimmerStyle,
      trailStyle: family.trailStyle,
      sandProfile: family.sandProfile,
      palette: family.palette,
      grid: family.grid,
      miniGrid: family.miniGrid,
      _runs: family._runs,
      _miniRuns: family._miniRuns,
      modelDisplay: cleanModelDisplay(rawModel, family.displayName),
      shortModelDisplay: formatShortModelName(rawModel, family.shortBadge),
      modelRaw: rawModel,
      agentHint: rawHint,
      isFallback,
      matchedBy,
    });
    if (RESOLVE_FAMILY_CACHE.size >= RESOLVE_FAMILY_CACHE_MAX) {
      const oldest = RESOLVE_FAMILY_CACHE.keys().next().value;
      if (oldest !== undefined) RESOLVE_FAMILY_CACHE.delete(oldest);
    }
    RESOLVE_FAMILY_CACHE.set(cacheKey, result);
    return result;
  }

  function coerceFamily(familyOrId) {
    if (!familyOrId) return GENERIC_FAMILY;
    if (typeof familyOrId === 'string') {
      if (Object.prototype.hasOwnProperty.call(FAMILY_BY_ID, familyOrId)) {
        return FAMILY_BY_ID[familyOrId];
      }
      const res = resolveModelFamily(familyOrId);
      return FAMILY_BY_ID[res.id] || GENERIC_FAMILY;
    }
    if (typeof familyOrId === 'object' && familyOrId.id && Object.prototype.hasOwnProperty.call(FAMILY_BY_ID, familyOrId.id)) {
      return FAMILY_BY_ID[familyOrId.id];
    }
    return GENERIC_FAMILY;
  }

  function moodRate(mood) {
    if (mood === 'working') return 1.85;
    if (mood === 'done') return 2.2;
    if (mood === 'waiting' || mood === 'blocked') return 0.65;
    return 1.0;
  }

  // Computes exact world-space floating crystal anchor (upper-rear shoulder of pet; NEVER at pet's tail/feet)
  // Supports both computeCrystalAnchor(petX, petY, facing, opts) AND computeCrystalAnchor(petObj, opts).
  function computeCrystalAnchor(petOrX, petYOrOpts, facingArg, optsArg) {
    let o;
    let px;
    let py;
    let facing;
    let petStage;

    if (petOrX && typeof petOrX === 'object') {
      const pet = petOrX;
      const rawOpts = petYOrOpts && typeof petYOrOpts === 'object' ? petYOrOpts : {};
      px = Number(pet.x !== undefined ? pet.x : pet.drawX) || 0;
      py = Number(pet.y !== undefined ? pet.y : pet.drawY) || 0;
      facing = rawOpts.facing !== undefined ? rawOpts.facing : pet.facing;
      petStage = String(rawOpts.stage !== undefined ? rawOpts.stage : (pet.stage || '')).toLowerCase();
      o = {
        species: pet.species,
        surfaceKind: pet.surfaceKind,
        surfaceOrientation: pet.surfaceOrientation || pet.orientation,
        inStack: pet.inStack !== undefined ? pet.inStack : Boolean((pet.stackIndex || 0) > 0 || pet.stackAboveId),
        stackIndex: pet.stackIndex,
        mood: pet.mood,
        stage: petStage,
        ...rawOpts,
      };
    } else {
      o = optsArg && typeof optsArg === 'object' ? optsArg : {};
      px = Number(petOrX) || 0;
      py = Number(petYOrOpts) || 0;
      facing = facingArg;
      petStage = String(o.stage || '').toLowerCase();
    }

    const isLeft = facing === 'left' || facing === -1 || facing === true;
    const species = String(o.species || '').toLowerCase();
    const surfaceOrientation = String(o.surfaceOrientation || o.orientation || 'floor').toLowerCase();
    const scale = M.max(0.5, Number(o.scale) || 1);

    let cx;
    let cy;
    let horizOffset;
    if (surfaceOrientation === 'wall-left') {
      horizOffset = (o.wallOffsetX !== undefined ? Number(o.wallOffsetX) : 52) * scale;
      cx = px + horizOffset;
      cy = py - (o.wallOffsetY !== undefined ? Number(o.wallOffsetY) : 22) * scale;
    } else if (surfaceOrientation === 'wall-right') {
      horizOffset = (o.wallOffsetX !== undefined ? Number(o.wallOffsetX) : 52) * scale;
      cx = px - horizOffset;
      cy = py - (o.wallOffsetY !== undefined ? Number(o.wallOffsetY) : 22) * scale;
    } else {
      // Uniform aerial & floor clearance: Pi uses uniform TILE_ANCHOR_Y=50, so keep crystal clearly
      // above & behind flapping wings/tail (42px back, 46px up) and Cat/Dragon ears (34px back, 44px up)
      const defaultBack = species === 'pi' ? 42 : 34;
      const backOffsetX = (o.backOffsetX !== undefined ? Number(o.backOffsetX) : defaultBack) * scale;
      const defaultUp = species === 'pi' ? 46 : 44;
      const offsetY = (o.offsetY !== undefined ? Number(o.offsetY) : defaultUp) * scale;
      if (o.inStack === true) {
        // Stage 8 Stack-Aware Crystal Alternating Fan-Out: Left / Right / Left / Right by tier -> ZERO overlap!
        const stackIdx = M.max(0, M.floor(Number(o.stackIndex) || 0));
        const stackSide = stackIdx % 2 === 0 ? -1 : 1;
        horizOffset = backOffsetX + 5 * scale;
        cx = px + stackSide * horizOffset;
      } else {
        horizOffset = backOffsetX;
        cx = px + (isLeft ? horizOffset : -horizOffset);
      }
      cy = py - offsetY;
    }

    const bounds = o.viewportBounds && typeof o.viewportBounds === 'object' ? o.viewportBounds : null;
    let clampMinY = -Infinity;
    let clampMaxY = Infinity;

    if (!o.useClip) {
      if (bounds) {
        const bWidth = Number(bounds.width !== undefined ? bounds.width : o.viewportW) || 0;
        const bHeight = Number(bounds.height !== undefined ? bounds.height : o.viewportH) || 0;
        const hasMinY = bounds.minY != null && Number.isFinite(Number(bounds.minY));
        const hasMaxY = bounds.maxY != null && Number.isFinite(Number(bounds.maxY));
        const hasMinX = bounds.minX != null && Number.isFinite(Number(bounds.minX));
        const hasMaxX = bounds.maxX != null && Number.isFinite(Number(bounds.maxX));
        const hasSidebarRight = bounds.sidebarRightX != null && Number.isFinite(Number(bounds.sidebarRightX));
        const hasRightPanel = bounds.rightPanelLeftX != null && Number.isFinite(Number(bounds.rightPanelLeftX));
        const sidebarRightX = hasSidebarRight ? Number(bounds.sidebarRightX) : NaN;
        const rightPanelLeftX = hasRightPanel ? Number(bounds.rightPanelLeftX) : NaN;

        const minY = M.max(16, hasMinY ? Number(bounds.minY) : 16);
        const maxY = hasMaxY ? Number(bounds.maxY) : (bHeight > 40 ? bHeight - 16 : Infinity);
        const minX = hasMinX
          ? Number(bounds.minX)
          : (hasSidebarRight && petStage !== 'spawning' && px >= sidebarRightX - 4 ? sidebarRightX + 14 : 16);
        const maxX = hasMaxX
          ? Number(bounds.maxX)
          : (hasRightPanel && petStage !== 'spawning' && px <= rightPanelLeftX + 4
              ? rightPanelLeftX - 14
              : (bWidth > 40 ? bWidth - 16 : Infinity));

        clampMinY = minY;
        clampMaxY = maxY;

        // Flip horizontal offset to clear side before clamping so sprite/wing clearance is preserved!
        const absOffX = M.abs(horizOffset);
        if (cx < minX) {
          const flippedRight = px + absOffX;
          if (flippedRight >= minX && flippedRight <= maxX) {
            cx = flippedRight;
          } else {
            cx = minX <= maxX ? M.max(minX, M.min(maxX, flippedRight > cx ? flippedRight : cx)) : minX;
          }
        } else if (cx > maxX) {
          const flippedLeft = px - absOffX;
          if (flippedLeft <= maxX && flippedLeft >= minX) {
            cx = flippedLeft;
          } else {
            cx = minX <= maxX ? M.max(minX, M.min(maxX, flippedLeft < cx ? flippedLeft : cx)) : maxX;
          }
        }

        // Top-edge shoulder drop: never clip crystal above y=0 when pet is near top of viewport!
        if (cy < minY) {
          cy = M.max(minY, py - 14 * scale);
          const minShoulderSep = (species === 'pi' ? 42 : 34) * scale;
          if (M.abs(cx - px) < minShoulderSep) {
            const prefSign = cx >= px ? 1 : -1;
            const candA = px + prefSign * minShoulderSep;
            const candB = px - prefSign * minShoulderSep;
            if (candA >= minX && candA <= maxX) cx = candA;
            else if (candB >= minX && candB <= maxX) cx = candB;
            else if (minX <= maxX) cx = M.max(minX, M.min(maxX, cx));
          }
        }
        if (cy > maxY) {
          cy = maxY;
        }
      } else {
        const pad = Number(o.viewportPad) || 16;
        const vw = Number(o.viewportW) || 0;
        const vh = Number(o.viewportH) || 0;
        if (vw > pad * 2) cx = M.max(pad, M.min(vw - pad, cx));
        if (vh > pad * 2) cy = M.max(pad, M.min(vh - pad, cy));
      }
    }

    if (o.includeBob && Number.isFinite(Number(o.timeMs))) {
      const mood = String(o.mood || 'idle');
      const rate = moodRate(mood);
      const tSec = (Number(o.timeMs) / 1000) * rate;
      const bobAmp = mood === 'working' ? 1.15 : mood === 'done' ? 1.4 : 0.65;
      const famIdx = o.family ? coerceFamily(o.family).index : 0;
      cy += M.sin(tSec * 2.6 + famIdx * 0.7) * bobAmp * scale;
      if (bounds && !o.useClip) {
        cy = M.max(clampMinY, M.min(clampMaxY, cy));
      }
    }

    return {
      x: cx,
      y: cy,
      crystalX: cx,
      crystalY: cy,
    };
  }

  // =========================================================================
  // 4. Pixel-Crisp Crystal Renderer + Bespoke Per-Family Idle Shimmer
  // =========================================================================

  function pxRect(ctx, x, y, w, h) {
    // Exact edge-to-edge telescoping integer spans: zero scanline gaps or tearing at any fractional scale!
    const x0 = M.round(x);
    const x1 = M.round(x + w);
    const y0 = M.round(y);
    const y1 = M.round(y + h);
    ctx.fillRect(x0, y0, M.max(1, x1 - x0), M.max(1, y1 - y0));
  }

  function drawShimmerOverlay(ctx, family, ox, oy, s, tSec, mood, isLight) {
    const pal = family.palette;
    const glint = family.id === 'grok' ? '#FFFFFF' : family.id === 'mistral' ? '#FEF08A' : pal.highlight;
    const altGlint = pal.secondary;
    const pulse = 0.5 + 0.5 * M.sin(tSec * 3.8);
    const fast = 0.5 + 0.5 * M.sin(tSec * 7.2);

    switch (family.shimmerStyle) {
      case 'prismaticGlint': {
        const idx = M.floor(tSec * 3.2) & 3;
        const tips = [
          [6, 1],
          [12, 6],
          [6, 12],
          [1, 6],
        ];
        const tip = tips[idx];
        ctx.globalAlpha = 0.72 + 0.28 * fast;
        ctx.fillStyle = '#FFFFFF';
        pxRect(ctx, ox + tip[0] * s, oy + tip[1] * s, s * 2, s);
        const corner = idx & 1 ? [11, 2] : [2, 11];
        ctx.globalAlpha = 0.55 + 0.45 * pulse;
        ctx.fillStyle = isLight ? pal.primary : pal.highlight;
        pxRect(ctx, ox + corner[0] * s, oy + corner[1] * s, s, s);
        break;
      }

      case 'emberBreath': {
        ctx.globalAlpha = 0.48 + 0.45 * pulse;
        ctx.fillStyle = '#FFFBEB';
        pxRect(ctx, ox + 6 * s, oy + 6 * s, s * 2, s * 2);
        const lift = (tSec * 2.4) % 1;
        const sy = 1 - lift * 3.2;
        const sx = 6.5 + M.sin(tSec * 5.0) * 1.4;
        ctx.globalAlpha = (1 - lift) * 0.92;
        ctx.fillStyle = isLight ? pal.primary : pal.highlight;
        pxRect(ctx, ox + sx * s, oy + sy * s, s, s);
        break;
      }

      case 'matrixScan': {
        const step = M.floor(tSec * 4.0) % 6;
        const verts = [
          [5, 1],
          [10, 3],
          [11, 7],
          [8, 12],
          [3, 10],
          [2, 5],
        ];
        const v = verts[step];
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#FFFFFF';
        pxRect(ctx, ox + v[0] * s, oy + v[1] * s, s, s);
        if ((step & 1) === 0) {
          ctx.globalAlpha = 0.75;
          ctx.fillStyle = pal.highlight;
          pxRect(ctx, ox + 6 * s, oy + 6 * s, s * 2, s * 2);
        }
        break;
      }

      case 'ripplePulse': {
        const cyc = (tSec * 0.95) % 1;
        const rx = 1 + cyc * 3.0;
        ctx.globalAlpha = (1 - cyc) * (isLight ? 0.72 : 0.82);
        ctx.fillStyle = isLight ? pal.primary : pal.highlight;
        pxRect(ctx, ox + (2 - rx * 0.6) * s, oy + 12 * s, s, s);
        pxRect(ctx, ox + (11 + rx * 0.6) * s, oy + 12 * s, s, s);
        const dropY = 2 + M.floor(cyc * 5);
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = '#FFFFFF';
        pxRect(ctx, ox + 5 * s, oy + dropY * s, s, s);
        break;
      }

      case 'orbitalNucleus': {
        const a1 = tSec * 2.8;
        const a2 = a1 + M.PI;
        const x1 = 6.5 + M.cos(a1) * 5.8;
        const y1 = 6.5 + M.sin(a1) * 3.4;
        const x2 = 6.5 + M.cos(a2) * 3.4;
        const y2 = 6.5 + M.sin(a2) * 5.8;
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = isLight ? pal.rimDark : '#FFFFFF';
        pxRect(ctx, ox + x1 * s, oy + y1 * s, s, s);
        ctx.fillStyle = pal.secondary;
        pxRect(ctx, ox + x2 * s, oy + y2 * s, s, s);
        break;
      }

      case 'lunarSheen': {
        const sheenIdx = M.floor(tSec * 4.5) % 8;
        const spineY = 2 + sheenIdx;
        const spineX = spineY < 5 ? 3 : spineY < 9 ? 1 : 3;
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = '#FFFFFF';
        pxRect(ctx, ox + spineX * s, oy + spineY * s, s, s * 2);
        const starOn = pulse > 0.42;
        ctx.globalAlpha = starOn ? 0.95 : 0.45;
        ctx.fillStyle = isLight ? pal.secondary : '#FFFFFF';
        pxRect(ctx, ox + 10 * s, oy + 4 * s, s * 2, s);
        if (starOn) {
          pxRect(ctx, ox + 10.5 * s, oy + 3 * s, s, s * 3);
        }
        break;
      }

      case 'prismSweep': {
        const sweep = (tSec * 1.15) % 1;
        const idx = M.floor(sweep * 8);
        const gx = 9 - idx;
        const gy = 1 + idx;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#FFFFFF';
        pxRect(ctx, ox + gx * s, oy + gy * s, s * 2, s);
        pxRect(ctx, ox + (gx - 1) * s, oy + (gy + 1) * s, s, s);
        break;
      }

      case 'acousticPulse': {
        const beatA = M.sin(tSec * 6.0) > 0 ? 1 : 0;
        const beatB = beatA ? 0 : 1;
        ctx.globalAlpha = 0.94;
        ctx.fillStyle = isLight ? pal.primary : '#FFFFFF';
        if (beatA) {
          pxRect(ctx, ox + 6 * s, oy + 0 * s, s * 2, s);
          ctx.fillStyle = pal.secondary;
          pxRect(ctx, ox + 1 * s, oy + 4 * s, s * 2, s);
          pxRect(ctx, ox + 11 * s, oy + 4 * s, s * 2, s);
        } else {
          pxRect(ctx, ox + 1 * s, oy + 2 * s, s * 2, s);
          pxRect(ctx, ox + 11 * s, oy + 2 * s, s * 2, s);
          ctx.fillStyle = pal.highlight;
          pxRect(ctx, ox + 6 * s, oy + 1 * s, s * 2, s);
        }
        if (beatB) {
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = pal.secondary;
          pxRect(ctx, ox + 1 * s, oy + 11 * s, s * 2, s);
          pxRect(ctx, ox + 11 * s, oy + 11 * s, s * 2, s);
        }
        break;
      }

      case 'eclipseCorona': {
        const p = (tSec * 1.7) % 1;
        const fx = 2 + p * 9;
        const fy = 11 - p * 9;
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#FFFFFF';
        pxRect(ctx, ox + fx * s, oy + fy * s, s * 2, s);
        ctx.globalAlpha = 0.68 + 0.32 * fast;
        ctx.fillStyle = pal.secondary;
        pxRect(ctx, ox + 11 * s, oy + 1 * s, s, s);
        pxRect(ctx, ox + 2 * s, oy + 12 * s, s, s);
        break;
      }

      case 'featherDrift': {
        const phase = M.floor(tSec * 3.0) % 4;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#FFFFFF';
        if (phase === 0) {
          pxRect(ctx, ox + 6 * s, oy + 1 * s, s * 2, s);
        } else if (phase === 1) {
          pxRect(ctx, ox + 4 * s, oy + 3 * s, s, s);
          pxRect(ctx, ox + 9 * s, oy + 3 * s, s, s);
        } else if (phase === 2) {
          pxRect(ctx, ox + 6 * s, oy + 7 * s, s * 2, s);
        } else {
          pxRect(ctx, ox + 3 * s, oy + 9 * s, s, s);
          pxRect(ctx, ox + 10 * s, oy + 9 * s, s, s);
        }
        break;
      }

      case 'flameStep': {
        const step = M.floor(tSec * 5.2) % 3;
        ctx.globalAlpha = 0.94;
        ctx.fillStyle = '#FEF08A';
        if (step === 0) {
          pxRect(ctx, ox + 2 * s, oy + 0 * s, s * 2, s);
          ctx.fillStyle = pal.secondary;
          pxRect(ctx, ox + 10 * s, oy + 1 * s, s, s);
        } else if (step === 1) {
          pxRect(ctx, ox + 10 * s, oy + 0 * s, s * 2, s);
          ctx.fillStyle = pal.primary;
          pxRect(ctx, ox + 6 * s, oy + 3 * s, s * 2, s);
        } else {
          pxRect(ctx, ox + 6 * s, oy + 4 * s, s * 2, s);
          ctx.fillStyle = pal.secondary;
          pxRect(ctx, ox + 2 * s, oy + 1 * s, s, s);
          pxRect(ctx, ox + 11 * s, oy + 1 * s, s, s);
        }
        break;
      }

      case 'dewBounce': {
        const cyc = (tSec * 1.1) % 1;
        const bx = 6.5 + M.sin(cyc * TAU) * 0.9;
        const by = 4.5 - cyc * 4.5;
        ctx.globalAlpha = (1 - cyc * 0.85) * 0.92;
        ctx.fillStyle = isLight ? pal.primary : pal.highlight;
        pxRect(ctx, ox + bx * s, oy + by * s, s, s);
        ctx.globalAlpha = 0.65 + 0.35 * pulse;
        ctx.fillStyle = '#FFFFFF';
        pxRect(ctx, ox + 1 * s, oy + 1 * s, s, s);
        pxRect(ctx, ox + 12 * s, oy + 1 * s, s, s);
        break;
      }

      default: {
        ctx.globalAlpha = 0.55 + 0.4 * pulse;
        ctx.fillStyle = glint;
        pxRect(ctx, ox + 5 * s, oy + 2 * s, s, s * 2);
        pxRect(ctx, ox + 4 * s, oy + 4 * s, s, s);
        break;
      }
    }

    if (mood === 'done') {
      const f = M.floor(tSec * 6) & 1;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = f ? '#FFFFFF' : altGlint;
      pxRect(ctx, ox + (f ? 0 : 13) * s, oy + (f ? 1 : 0) * s, s, s);
      pxRect(ctx, ox + (f ? 13 : 0) * s, oy + (f ? 12 : 11) * s, s, s);
    }
  }

  // Bounded offscreen bitmap cache for static pixel-crystal silhouettes (cuts ~80 fillRects/crystal -> 1 drawImage!)
  const CRYSTAL_BITMAP_CACHE = new Map();
  const CRYSTAL_BITMAP_FREE = [];
  const CRYSTAL_BITMAP_CACHE_MAX = 96;

  function canUseCrystalBitmapCache(ctx) {
    return Boolean(
      ctx &&
      typeof ctx.drawImage === 'function' &&
      ctx.canvas &&
      typeof ctx.canvas.getContext === 'function' &&
      typeof document !== 'undefined' &&
      document &&
      typeof document.createElement === 'function'
    );
  }

  function getCachedCrystalBitmap(family, isLight, scale, isMini) {
    const qScale = M.round(scale * 20) / 20;
    const key = `${family.id}|${isLight ? 1 : 0}|${qScale}|${isMini ? 1 : 0}`;
    let entry = CRYSTAL_BITMAP_CACHE.get(key);
    if (entry) {
      // Promote hit to MRU for true LRU eviction instead of FIFO
      CRYSTAL_BITMAP_CACHE.delete(key);
      CRYSTAL_BITMAP_CACHE.set(key, entry);
      return entry;
    }

    const gridSz = isMini ? MINI_GRID_SIZE : GRID_SIZE;
    const w = M.max(1, M.round(gridSz * qScale));
    const h = M.max(1, M.round(gridSz * qScale));
    let tile = CRYSTAL_BITMAP_FREE.length > 0 ? CRYSTAL_BITMAP_FREE.pop() : null;
    if (!tile) {
      const c = document.createElement('canvas');
      const tCtx = c.getContext('2d');
      if (!tCtx) return null;
      tile = { canvas: c, ctx: tCtx };
    }
    if (tile.canvas.width !== w || tile.canvas.height !== h) {
      tile.canvas.width = w;
      tile.canvas.height = h;
    } else {
      tile.ctx.clearRect(0, 0, w, h);
    }
    const tCtx = tile.ctx;
    tCtx.imageSmoothingEnabled = false;

    const pal = family.palette;
    const rimColor = isLight ? pal.rimDark : pal.rimLight;
    const runs = isMini ? family._miniRuns : family._runs;
    let lastFill = '';
    for (let i = 0; i < runs.length; i++) {
      const r = runs[i];
      let col;
      if (r.ch === 'o') col = rimColor;
      else if (r.ch === '1') col = pal.primary;
      else if (r.ch === '2') col = pal.secondary;
      else if (r.ch === '3') col = pal.highlight;
      else if (r.ch === '4') col = pal.accent || pal.rimDark;
      else continue;
      if (col !== lastFill) {
        tCtx.fillStyle = lastFill = col;
      }
      const x0 = M.round(r.x * qScale);
      const x1 = M.round((r.x + r.len) * qScale);
      const y0 = M.round(r.y * qScale);
      const y1 = M.round((r.y + 1) * qScale);
      tCtx.fillRect(x0, y0, M.max(1, x1 - x0), M.max(1, y1 - y0));
    }

    if (CRYSTAL_BITMAP_CACHE.size >= CRYSTAL_BITMAP_CACHE_MAX) {
      const oldestKey = CRYSTAL_BITMAP_CACHE.keys().next().value;
      if (oldestKey !== undefined) {
        const evicted = CRYSTAL_BITMAP_CACHE.get(oldestKey);
        CRYSTAL_BITMAP_CACHE.delete(oldestKey);
        if (evicted && CRYSTAL_BITMAP_FREE.length < 16) CRYSTAL_BITMAP_FREE.push(evicted);
      }
    }
    entry = { canvas: tile.canvas, ctx: tCtx, w, h };
    CRYSTAL_BITMAP_CACHE.set(key, entry);
    return entry;
  }

  function clearCrystalBitmapCache() {
    for (const entry of CRYSTAL_BITMAP_CACHE.values()) {
      if (entry && entry.canvas) {
        try {
          entry.canvas.width = 0;
          entry.canvas.height = 0;
        } catch {}
      }
    }
    CRYSTAL_BITMAP_CACHE.clear();
    for (let i = 0; i < CRYSTAL_BITMAP_FREE.length; i += 1) {
      const tile = CRYSTAL_BITMAP_FREE[i];
      if (tile && tile.canvas) {
        try {
          tile.canvas.width = 0;
          tile.canvas.height = 0;
        } catch {}
      }
    }
    CRYSTAL_BITMAP_FREE.length = 0;
  }

  function getCrystalBitmapCacheSize() {
    return CRYSTAL_BITMAP_CACHE.size;
  }

  function drawModelCrystal(ctx, familyInput, x, y, opts) {
    if (!ctx) return null;
    const family = coerceFamily(familyInput);
    const o = opts && typeof opts === 'object' ? opts : {};
    const scale = M.max(0.5, Number(o.scale) || 1);
    const timeMs = Number(o.timeMs) || 0;
    const theme = normalizeTheme(o.theme);
    const isLight = theme === 'light';
    const mood = String(o.mood || 'idle');
    const showShortBadge = Boolean(o.showShortBadge);

    const rate = moodRate(mood);
    const tSec = (timeMs / 1000) * rate;
    const bobAmp = mood === 'working' ? 1.15 : mood === 'done' ? 1.4 : 0.65;
    const bobY = o.disableBob ? 0 : M.sin(tSec * 2.6 + family.index * 0.7) * bobAmp * scale;
    const half = GRID_SIZE * scale * 0.5;
    const ox = M.round(x - half);
    const oy = M.round(y - half + bobY);

    const pal = family.palette;
    const rimColor = isLight ? pal.rimDark : pal.rimLight;
    const prevSmoothing = ctx.imageSmoothingEnabled;
    const prevAlpha = ctx.globalAlpha;
    const prevFill = ctx.fillStyle;

    ctx.imageSmoothingEnabled = false;

    const cachedBmp = canUseCrystalBitmapCache(ctx) ? getCachedCrystalBitmap(family, isLight, scale, false) : null;
    if (cachedBmp) {
      const targetSize = M.max(1, M.round(GRID_SIZE * scale));
      ctx.drawImage(cachedBmp.canvas, ox, oy, targetSize, targetSize);
    } else {
      const runs = family._runs;
      let lastFill = '';
      for (let i = 0; i < runs.length; i++) {
        const r = runs[i];
        let col;
        if (r.ch === 'o') col = rimColor;
        else if (r.ch === '1') col = pal.primary;
        else if (r.ch === '2') col = pal.secondary;
        else if (r.ch === '3') col = pal.highlight;
        else if (r.ch === '4') col = pal.accent || pal.rimDark;
        else continue;

        if (col !== lastFill) {
          ctx.fillStyle = lastFill = col;
        }
        const x0 = M.round(ox + r.x * scale);
        const x1 = M.round(ox + (r.x + r.len) * scale);
        const y0 = M.round(oy + r.y * scale);
        const y1 = M.round(oy + (r.y + 1) * scale);
        ctx.fillRect(x0, y0, M.max(1, x1 - x0), M.max(1, y1 - y0));
      }
    }

    drawShimmerOverlay(ctx, family, ox, oy, scale, tSec, mood, isLight);

    if (showShortBadge && typeof ctx.fillText === 'function') {
      const fontSize = M.max(8, M.round(6.5 * scale));
      const bw = M.max(14, M.round(fontSize * 1.95));
      const bh = M.max(10, M.round(fontSize * 1.25));
      const bx = M.round(x - bw * 0.5);
      const by = M.round(oy + GRID_SIZE * scale + M.max(2, M.round(scale)));

      ctx.globalAlpha = 0.94;
      ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(11, 11, 14, 0.88)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = isLight ? pal.rimDark : pal.primary;
      ctx.fillRect(bx, by, bw, 1);
      ctx.fillRect(bx, by + bh - 1, bw, 1);
      ctx.fillRect(bx, by, 1, bh);
      ctx.fillRect(bx + bw - 1, by, 1, bh);

      ctx.globalAlpha = 1;
      ctx.fillStyle = isLight ? pal.rimDark : family.id === 'grok' ? '#F8FAFC' : pal.highlight;
      ctx.font = `700 ${fontSize}px Consolas, "Segoe UI", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(family.shortBadge, M.round(x), M.round(by + bh * 0.52));
    }

    ctx.globalAlpha = prevAlpha;
    ctx.fillStyle = prevFill;
    ctx.imageSmoothingEnabled = prevSmoothing;

    return {
      familyId: family.id,
      x: ox,
      y: oy,
      width: M.round(GRID_SIZE * scale),
      height: M.round(GRID_SIZE * scale),
    };
  }

  // Native integer 9x9 micro-crystal renderer (ZERO fractional row skipping or scanline gaps!)
  function drawMiniModelCrystal(ctx, familyInput, x, y, opts) {
    if (!ctx) return null;
    const family = coerceFamily(familyInput);
    const o = opts && typeof opts === 'object' ? opts : {};
    const scale = M.max(1, Number(o.scale) || 1);
    const timeMs = Number(o.timeMs) || 0;
    const theme = normalizeTheme(o.theme);
    const isLight = theme === 'light';
    const mood = String(o.mood || 'working');

    const rate = moodRate(mood);
    const tSec = (timeMs / 1000) * rate;
    const bobAmp = mood === 'working' ? 0.9 : mood === 'done' ? 1.1 : 0.5;
    const bobY = o.disableBob ? 0 : M.sin(tSec * 2.6 + family.index * 0.7) * bobAmp * scale;
    const half = MINI_GRID_SIZE * scale * 0.5;
    const ox = M.round(x - half);
    const oy = M.round(y - half + bobY);

    const pal = family.palette;
    const rimColor = isLight ? pal.rimDark : pal.rimLight;
    const prevSmoothing = ctx.imageSmoothingEnabled;
    const prevAlpha = ctx.globalAlpha;
    const prevFill = ctx.fillStyle;

    ctx.imageSmoothingEnabled = false;

    const cachedMiniBmp = canUseCrystalBitmapCache(ctx) ? getCachedCrystalBitmap(family, isLight, scale, true) : null;
    if (cachedMiniBmp) {
      const targetSize = M.max(1, M.round(MINI_GRID_SIZE * scale));
      ctx.drawImage(cachedMiniBmp.canvas, ox, oy, targetSize, targetSize);
    } else {
      const runs = family._miniRuns;
      let lastFill = '';
      for (let i = 0; i < runs.length; i++) {
        const r = runs[i];
        let col;
        if (r.ch === 'o') col = rimColor;
        else if (r.ch === '1') col = pal.primary;
        else if (r.ch === '2') col = pal.secondary;
        else if (r.ch === '3') col = pal.highlight;
        else if (r.ch === '4') col = pal.accent || pal.rimDark;
        else continue;

        if (col !== lastFill) {
          ctx.fillStyle = lastFill = col;
        }
        const x0 = M.round(ox + r.x * scale);
        const x1 = M.round(ox + (r.x + r.len) * scale);
        const y0 = M.round(oy + r.y * scale);
        const y1 = M.round(oy + (r.y + 1) * scale);
        ctx.fillRect(x0, y0, M.max(1, x1 - x0), M.max(1, y1 - y0));
      }
    }

    // Subtle crisp 1px interior shimmer glint (always on an occupied facet cell)
    const glintPts = MINI_GLINT_PTS[family.id] || MINI_GLINT_PTS.generic;
    const gIdx = M.floor(tSec * 3.0 + family.index) % glintPts.length;
    const gp = glintPts[gIdx];
    const pulse = 0.55 + 0.45 * M.sin(tSec * 4.2 + family.index);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = isLight && family.id === 'kimi' ? pal.secondary : '#FFFFFF';
    pxRect(ctx, ox + gp[0] * scale, oy + gp[1] * scale, scale, scale);

    ctx.globalAlpha = prevAlpha;
    ctx.fillStyle = prevFill;
    ctx.imageSmoothingEnabled = prevSmoothing;

    return {
      familyId: family.id,
      x: ox,
      y: oy,
      width: M.round(MINI_GRID_SIZE * scale),
      height: M.round(MINI_GRID_SIZE * scale),
    };
  }

  // =========================================================================
  // 5. Zero-GC Pooled Crystal-Emitted Falling Sand Engine (13 Unique Signatures!)
  //    ZERO connected lines/polylines/ribbons — 100% discrete pixel sand grains!
  //    Genuine gravity + soft air drift + sinusoidal flutter + crisp twinkle!
  // =========================================================================

  function createGrainSlot() {
    return {
      active: false,
      age: 0,
      life: 0.85,
      spawnX: 0,
      spawnY: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      gravity: 44,
      terminalVy: 72,
      flutterAmp: 10,
      flutterFreq: 8,
      breezeX: 0,
      size: 2,
      kind: 0, // 0 = fine 1px grain, 1 = crisp 2px crystal grain, 2 = sparkling 3px micro-glint
      seed: 0,
      phase: 0,
      familyIdx: GENERIC_FAMILY.index,
      themeLight: false,
    };
  }

  // Deterministic lightweight integer hash in [0, 1) — zero object allocation
  function hash01(seq) {
    let n = (seq * 2654435761) >>> 0;
    n ^= n >>> 13;
    n = (n * 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function createTrailPool(maxParticles) {
    const cap = M.max(1, M.min(MAX_TRAIL_CAPACITY, M.floor(Number(maxParticles) || DEFAULT_TRAIL_CAPACITY)));
    const slots = new Array(cap);
    for (let i = 0; i < cap; i++) {
      slots[i] = createGrainSlot();
    }
    let activeTotal = 0;
    let emitSeq = 0;
    let emitAccum = 0;

    function pickSlot() {
      for (let i = 0; i < cap; i++) {
        if (!slots[i].active) return slots[i];
      }
      // Pool full: reuse oldest grain (highest normalized life progress) — strictly bounded, zero GC
      let oldest = slots[0];
      let bestRatio = oldest.life > 0 ? oldest.age / oldest.life : 1;
      for (let i = 1; i < cap; i++) {
        const s = slots[i];
        const r = s.life > 0 ? s.age / s.life : 1;
        if (r > bestRatio) {
          bestRatio = r;
          oldest = s;
        }
      }
      return oldest;
    }

    function emit(crystalX, crystalY, vx, vy, familyInput, theme, opts) {
      const fam = coerceFamily(familyInput);
      const prof = fam.sandProfile;
      const slot = pickSlot();
      const wasActive = slot.active;
      const seq = ++emitSeq;

      const r1 = hash01(seq);
      const r2 = hash01(seq + 97);
      const r3 = hash01(seq + 251);
      const r4 = hash01(seq + 523);

      const cx = Number(crystalX) || 0;
      const cy = Number(crystalY) || 0;
      const inVx = Number(vx) || 0;
      const inVy = Number(vy) || 0;
      const isBurst = Boolean(opts && opts.burst);
      const isCrystalVel = Boolean(opts && opts.isCrystalVelocity);

      // Scatter strictly across the floating crystal's lower/trailing facet (within +-3px!)
      const scatterX = (r1 - 0.5) * 6.0;
      const scatterY = isBurst ? (r2 - 0.5) * 5.0 : 1.0 + (r2 - 0.5) * 4.4;
      const sx = cx + scatterX;
      const sy = cy + scatterY;

      slot.active = true;
      slot.age = 0;
      slot.spawnX = sx;
      slot.spawnY = sy;
      slot.x = sx;
      slot.y = sy;
      slot.familyIdx = fam.index;
      slot.themeLight = normalizeTheme(theme) === 'light';
      slot.seed = seq;
      slot.phase = r3 * TAU;

      // Fine pixel grain classification: 0 (1px fine dust), 1 (2px heavier crystal grain), 2 (sparkle glint)
      slot.kind = r4 > 0.74 ? 2 : r4 > 0.32 ? 1 : 0;
      slot.size = slot.kind === 0 ? 1 : 2;

      // Physical mass-dispersion: heavier 2px sand grains fall steeper (1.32x g),
      // medium sparkle grains fall at 1.0x g, fine 1px stardust lingers gently higher (0.68x g)
      // so the wake reads as a true multi-layered sifting sand veil instead of a single dotted curve!
      const massFactor = slot.kind === 1 ? 1.32 : slot.kind === 0 ? 0.68 : 1.0;
      const gVar = massFactor * (0.88 + r3 * 0.24);
      slot.gravity = prof.gravity * gVar;
      slot.terminalVy = prof.terminalVy * (0.84 + massFactor * 0.22);
      slot.flutterAmp = prof.flutterAmp * (slot.kind === 0 ? 1.25 : 0.8) * (0.75 + r4 * 0.5);
      slot.flutterFreq = prof.flutterFreq * (0.85 + r1 * 0.3);
      slot.breezeX = prof.breezeX;
      slot.life = prof.lifeMin + r2 * (prof.lifeMax - prof.lifeMin);

      if (isBurst) {
        // Celebration / click radial sand puff that arcs cleanly downward under gravity
        const angle = opts.burstAngle !== undefined ? Number(opts.burstAngle) : r1 * TAU;
        const speed = (Number(opts.burstSpeed) || 26) * (0.65 + r3 * 0.65);
        slot.vx = M.cos(angle) * speed;
        // Upward components kept gentle so gravity pulls burst cleanly into a downward falling shower
        slot.vy = M.sin(angle) * speed * 0.42 + (prof.initVyMin + 4);
      } else {
        const initVy = (prof.initVyMin + r3 * (prof.initVyMax - prof.initVyMin)) * (0.72 + massFactor * 0.34);
        const jitterX = (r4 - 0.5) * 18;
        if (isCrystalVel) {
          // Slight opposite horizontal drift from crystal motion (-crystalVx * 0.10..0.24)
          slot.vx = -inVx * prof.driftBack * (0.75 + r1 * 0.5) + jitterX;
          slot.vy = initVy + M.max(-3, M.min(8, -inVy * 0.08));
        } else {
          // Backward-compatible direct pool.emit(x, y, backVx, backVy, fam, theme)
          slot.vx = inVx * 0.45 + jitterX;
          slot.vy = initVy + M.max(-3, M.min(8, inVy * 0.12));
        }
      }

      if (!wasActive) activeTotal++;
      return slot;
    }

    function update(dtSec) {
      const dt = Number(dtSec);
      if (!Number.isFinite(dt) || dt <= 0) return;
      const step = M.min(dt, 0.25);
      const horizDrag = M.max(0, 1 - 1.35 * step);

      for (let i = 0; i < cap; i++) {
        const p = slots[i];
        if (!p.active) continue;
        p.age += step;
        if (p.age >= p.life) {
          p.active = false;
          activeTotal = M.max(0, activeTotal - 1);
          continue;
        }

        // Genuine continuous downward gravity with soft terminal speed cap
        p.vy = M.min(p.terminalVy, p.vy + p.gravity * step);
        // Soft air drag damps initial horizontal trailing kick so grains curve gracefully downward
        p.vx *= horizDrag;

        // Gentle sinusoidal air-flutter so sand grains separate & shimmer downward like stardust
        const flutter = M.sin(p.age * p.flutterFreq + p.phase) * p.flutterAmp;
        p.x += (p.vx + p.breezeX + flutter) * step;
        p.y += p.vy * step;
      }
    }

    function draw(ctx, themeOverride, scaleArg) {
      if (!ctx || activeTotal === 0) return;
      const hasOverride = themeOverride !== undefined && themeOverride !== null;
      const overrideLight = hasOverride ? normalizeTheme(themeOverride) === 'light' : false;
      const ps = Number(scaleArg) > 0 ? Number(scaleArg) : 1;
      const p1 = M.max(1, M.round(1 * ps));
      const p2 = M.max(1, M.round(2 * ps));

      const prevSmoothing = ctx.imageSmoothingEnabled;
      const prevAlpha = ctx.globalAlpha;
      const prevFill = ctx.fillStyle;
      ctx.imageSmoothingEnabled = false;

      // 100% discrete pixel sand grains via fillRect ONLY — ZERO lines, polylines, strokes, or ribbons!
      for (let i = 0; i < cap; i++) {
        const p = slots[i];
        if (!p.active) continue;
        const t = M.min(1, M.max(0, p.age / p.life));

        // Crisp spawn -> sparkle hold -> smooth fade-out near bottom of fall
        const spawnIn = t < 0.08 ? 0.55 + (t / 0.08) * 0.45 : 1;
        const tailOut = t > 0.62 ? 1 - (t - 0.62) / 0.38 : 1;
        const fade = spawnIn * tailOut * tailOut;
        if (fade <= 0.03) continue;

        const fam = MODEL_FAMILIES[p.familyIdx] || GENERIC_FAMILY;
        const pal = fam.palette;
        const isLight = hasOverride ? overrideLight : p.themeLight;
        const px = M.round(p.x);
        const py = M.round(p.y);
        const gSize = p.size === 1 ? p1 : p2;
        const twinkle = 0.62 + 0.38 * M.sin(p.age * 16 + p.phase);
        const isGlintPeak = p.kind === 2 && twinkle > 0.78;

        switch (fam.trailStyle) {
          case 'prismaticSand': {
            // Gemini: Prismatic sapphire/cyan/lavender diamond micro-grains + occasional 3px '+' glint
            const cyc = (p.seed + M.floor(p.age * 5)) % 3;
            const col =
              cyc === 0
                ? isLight ? pal.lightTrailInk : pal.primary
                : cyc === 1
                  ? pal.secondary
                  : isLight ? pal.rimDark : pal.highlight;
            ctx.globalAlpha = fade * twinkle;
            if (isGlintPeak) {
              ctx.fillStyle = col;
              ctx.fillRect(px - p1, py, p1 * 3, p1);
              ctx.fillRect(px, py - p1, p1, p1 * 3);
              ctx.fillStyle = isLight ? pal.rimDark : '#FFFFFF';
              ctx.fillRect(px, py, p1, p1);
            } else {
              ctx.fillStyle = col;
              ctx.fillRect(px, py, gSize, gSize);
              if (p.kind >= 1 && !isLight) {
                ctx.fillStyle = pal.highlight;
                ctx.fillRect(px, py, p1, p1);
              }
            }
            break;
          }

          case 'emberSand': {
            // Claude: Warm terracotta/amber/gold ember sand grains with pulsing golden twinkle
            const warmPulse = 0.58 + 0.42 * M.sin(p.age * 13 + p.phase);
            ctx.globalAlpha = fade * warmPulse;
            if (isLight && t < 0.35) {
              ctx.fillStyle = pal.rimDark;
              ctx.fillRect(px, py, gSize, gSize);
            }
            ctx.fillStyle =
              warmPulse > 0.86
                ? isLight ? pal.secondary : pal.highlight
                : t < 0.45
                  ? pal.secondary
                  : isLight ? pal.lightTrailInk : pal.primary;
            ctx.fillRect(px, py, gSize, gSize);
            if (isGlintPeak) {
              ctx.fillStyle = isLight ? pal.rimDark : '#FFFBEB';
              ctx.fillRect(px, py, p1, p1);
            }
            break;
          }

          case 'matrixSand': {
            // OpenAI: Crisp emerald/mint 2x2 pixel-matrix sand grains aligned to clean 2px horizontal steps
            const step2 = M.max(2, p2);
            const qx = M.round(p.x / step2) * step2;
            const matrixBlink = M.sin(p.age * 20 + p.phase) > -0.35 ? 1 : 0.42;
            ctx.globalAlpha = fade * matrixBlink;
            ctx.fillStyle = isLight ? pal.lightTrailInk : pal.primary;
            ctx.fillRect(qx, py, p2, p2);
            if (p.kind >= 1) {
              ctx.fillStyle = t < 0.35 ? (isLight ? pal.rimDark : pal.highlight) : pal.secondary;
              ctx.fillRect(qx, py, p1, p1);
            }
            break;
          }

          case 'oceanSplashSand': {
            // DeepSeek: Deep-ocean cobalt/indigo crystal sand grains + tiny delicate splash-glint specks near end of fall
            ctx.globalAlpha = fade * twinkle;
            const bodyCol = (p.seed & 1) ? (isLight ? pal.lightTrailInk : pal.primary) : pal.secondary;
            ctx.fillStyle = bodyCol;
            ctx.fillRect(px, py, gSize, gSize);
            if (t < 0.32 || isGlintPeak) {
              ctx.fillStyle = isLight ? pal.rimDark : pal.highlight;
              ctx.fillRect(px, py, p1, p1);
            }
            // Delicate microscopic splash-glint specks near end of fall (NO big rings or boxes!)
            if (t > 0.68 && p.kind >= 1) {
              const spread = p1 * 2;
              ctx.globalAlpha = fade * 0.72;
              ctx.fillStyle = isLight ? pal.primary : pal.highlight;
              ctx.fillRect(px - spread, py, p1, p1);
              ctx.fillRect(px + spread, py, p1, p1);
            }
            break;
          }

          case 'helicalStardustSand': {
            // Qwen: Violet/amethyst stardust grains swaying helically with tiny companion speck
            ctx.globalAlpha = fade * twinkle;
            ctx.fillStyle = (p.seed & 1) ? (isLight ? pal.lightTrailInk : pal.primary) : pal.secondary;
            if (isGlintPeak) {
              ctx.fillRect(px - p1, py, p1 * 3, p1);
              ctx.fillRect(px, py - p1, p1, p1 * 3);
              ctx.fillStyle = isLight ? pal.rimDark : pal.highlight;
              ctx.fillRect(px, py, p1, p1);
            } else {
              ctx.fillRect(px, py, gSize, gSize);
              if (p.kind === 1) {
                ctx.globalAlpha = fade * 0.62;
                ctx.fillStyle = isLight ? pal.primary : pal.highlight;
                ctx.fillRect(px + ((p.seed & 2) ? p2 : -p2), py - p1, p1, p1);
              }
            }
            break;
          }

          case 'lunarCrescentSand': {
            // Kimi: Feather-light silver/ice-blue lunar sand grains with delicate silver crescent micro-glints
            const lunarGlow = 0.64 + 0.36 * M.sin(p.age * 11 + p.phase);
            ctx.globalAlpha = fade * lunarGlow;
            if (isGlintPeak) {
              // Delicate 2x3 micro-crescent speck (3 discrete pixels, crisp rim on light bg)
              if (isLight) {
                ctx.fillStyle = pal.rimDark;
                ctx.fillRect(px - p1, py - p1, p1, p1 * 3);
              }
              ctx.fillStyle = isLight ? pal.lightTrailInk : '#FFFFFF';
              ctx.fillRect(px, py - p1, p1, p1);
              ctx.fillRect(px - p1, py, p1, p1);
              ctx.fillRect(px, py + p1, p1, p1);
            } else {
              if (isLight) {
                ctx.fillStyle = (p.seed & 1) ? pal.rimDark : pal.lightTrailInk;
                ctx.fillRect(px, py, gSize, gSize);
                if (p.kind >= 1) {
                  ctx.fillStyle = pal.secondary;
                  ctx.fillRect(px, py, p1, p1);
                }
              } else {
                ctx.fillStyle = (p.seed & 1) ? pal.primary : pal.secondary;
                ctx.fillRect(px, py, gSize, gSize);
                if (p.kind >= 1) {
                  ctx.fillStyle = '#FFFFFF';
                  ctx.fillRect(px, py, p1, p1);
                }
              }
            }
            break;
          }

          case 'jadeShardSand': {
            // GLM: Jade-cyan micro-shard grains drifting gently in diagonal breeze
            ctx.globalAlpha = fade * twinkle;
            ctx.fillStyle = (p.seed & 1) ? (isLight ? pal.lightTrailInk : pal.primary) : pal.secondary;
            ctx.fillRect(px, py, p1, p1);
            if (p.kind >= 1) {
              // Crisp 2-pixel staggered diagonal micro-shard dust (NOT a long line!)
              ctx.fillRect(px + p1, py + p1, p1, p1);
              if (isGlintPeak) {
                ctx.fillStyle = isLight ? pal.rimDark : pal.highlight;
                ctx.fillRect(px, py, p1, p1);
              }
            }
            break;
          }

          case 'acousticPulseSand': {
            // MiniMax: Vibrant coral/peach rhythmic sand grains with lively staggered twinkle bursts
            const beat = M.sin(p.age * 19 + p.phase);
            const pulseAlpha = 0.45 + 0.55 * (beat * beat);
            ctx.globalAlpha = fade * pulseAlpha;
            ctx.fillStyle = (p.seed & 1) ? (isLight ? pal.lightTrailInk : pal.primary) : pal.secondary;
            ctx.fillRect(px, py, gSize, gSize);
            if (beat * beat > 0.72 && p.kind >= 1) {
              ctx.fillStyle = isLight ? pal.rimDark : pal.highlight;
              ctx.fillRect(px + p2, py, p1, p1);
            }
            break;
          }

          case 'eclipseSparkSand': {
            // Grok: High-contrast solar-eclipse white/orange/obsidian fast spark sand shower
            const sparkMod = p.seed % 3;
            ctx.globalAlpha = fade * (0.72 + 0.28 * twinkle);
            if (isLight) {
              // On light bg: obsidian #111827 + blazing orange #EA580C grains pop razor-sharp!
              ctx.fillStyle = sparkMod === 0 ? pal.accent : sparkMod === 1 ? pal.lightTrailInk : pal.secondary;
              ctx.fillRect(px, py, gSize, gSize);
              if (isGlintPeak) {
                ctx.fillStyle = pal.accent;
                ctx.fillRect(px - p1, py, p1 * 3, p1);
                ctx.fillRect(px, py - p1, p1, p1 * 3);
                ctx.fillStyle = pal.secondary;
                ctx.fillRect(px, py, p1, p1);
              }
            } else {
              // On dark bg: blazing white #F8FAFC + solar orange #F97316 + subtle dark eclipse center
              if (isGlintPeak) {
                ctx.fillStyle = pal.secondary;
                ctx.fillRect(px - p1, py, p1 * 3, p1);
                ctx.fillRect(px, py - p1, p1, p1 * 3);
                ctx.fillStyle = pal.primary;
                ctx.fillRect(px, py, p1, p1);
              } else {
                ctx.fillStyle = sparkMod === 0 ? pal.primary : pal.secondary;
                ctx.fillRect(px, py, gSize, gSize);
              }
            }
            break;
          }

          case 'frostFeatherSand': {
            // Llama: Airy ice-blue frost dust grains fluttering softly downward
            ctx.globalAlpha = fade * (0.65 + 0.35 * twinkle);
            ctx.fillStyle = (p.seed & 1) ? pal.primary : (isLight ? pal.lightTrailInk : pal.secondary);
            ctx.fillRect(px, py, gSize, gSize);
            if (isGlintPeak) {
              ctx.fillStyle = isLight ? pal.rimDark : pal.highlight;
              ctx.fillRect(px - p1, py, p1 * 3, p1);
              ctx.fillRect(px, py - p1, p1, p1 * 3);
            } else if (p.kind === 1) {
              ctx.fillStyle = isLight ? pal.primary : pal.highlight;
              ctx.fillRect(px + p1, py - p1, p1, p1);
            }
            break;
          }

          case 'flameCascadeSand': {
            // Mistral: Tri-color flame-orange/gold/crimson ember sand cascade (Gold -> Flame -> Red as it falls!)
            ctx.globalAlpha = fade * (0.72 + 0.28 * twinkle);
            const col =
              t < 0.30
                ? isLight ? '#D97706' : pal.secondary
                : t < 0.65
                  ? isLight ? pal.lightTrailInk : pal.primary
                  : pal.highlight; // Crimson Red #EF4444
            ctx.fillStyle = col;
            ctx.fillRect(px, py, gSize, gSize);
            if (isGlintPeak && t < 0.45) {
              ctx.fillStyle = isLight ? pal.rimDark : '#FEF08A';
              ctx.fillRect(px, py, p1, p1);
            }
            break;
          }

          case 'dewDropSand': {
            // Doubao: Clear-sky azure/turquoise dew-sand grains with tiny mint specular gleam
            ctx.globalAlpha = fade * (0.68 + 0.32 * twinkle);
            ctx.fillStyle = (p.seed & 1) ? pal.primary : (isLight ? pal.lightTrailInk : pal.secondary);
            ctx.fillRect(px, py, gSize, gSize);
            if (p.kind >= 1) {
              ctx.fillStyle = isLight ? pal.rimDark : pal.highlight;
              ctx.fillRect(px, py, p1, p1);
            }
            break;
          }

          default: {
            // Generic: Clean silver-slate fine neutral crystal sand grains
            ctx.globalAlpha = fade * (0.65 + 0.35 * twinkle);
            ctx.fillStyle = (p.seed & 1) ? (isLight ? pal.lightTrailInk : pal.primary) : (isLight ? pal.rimDark : pal.secondary);
            ctx.fillRect(px, py, gSize, gSize);
            if (isGlintPeak) {
              ctx.fillStyle = isLight ? pal.rimDark : pal.highlight;
              ctx.fillRect(px, py, p1, p1);
            }
            break;
          }
        }
      }

      ctx.globalAlpha = prevAlpha;
      ctx.fillStyle = prevFill;
      ctx.imageSmoothingEnabled = prevSmoothing;
    }

    function clear() {
      for (let i = 0; i < cap; i++) {
        slots[i].active = false;
        slots[i].age = 0;
      }
      activeTotal = 0;
      emitAccum = 0;
    }

    function activeCount() {
      return activeTotal;
    }

    function forEachActive(cb) {
      if (typeof cb !== 'function') return;
      for (let i = 0; i < cap; i++) {
        if (slots[i].active) cb(slots[i]);
      }
    }

    function _stepEmitAccum(grainsToAdd) {
      emitAccum += grainsToAdd;
      let count = M.floor(emitAccum);
      if (count > 0) {
        emitAccum -= count;
        if (count > 6) count = 6; // clamp single-tick burst on resume
      }
      return count;
    }

    return {
      capacity: cap,
      emit,
      update,
      draw,
      render: draw, // Stage 4 alias
      clear,
      activeCount,
      forEachActive,
      _stepEmitAccum,
    };
  }

  // Backward-compatible alias
  const createModelTrailPool = createTrailPool;

  // =========================================================================
  // 6. Crystal-Origin Continuous Emission & Celebration Sand Burst Helpers
  // =========================================================================

  // Reusable zero-GC scratch option structs passed internally into pool.emit
  const CRYSTAL_EMIT_OPTS = Object.freeze({ isCrystalVelocity: true });
  const BURST_EMIT_SCRATCH = { burst: true, burstAngle: 0, burstSpeed: 28 };

  function emitFromCrystal(pool, crystalX, crystalY, vx, vy, familyInput, dtSec, opts) {
    if (!pool || typeof pool.emit !== 'function') return 0;
    const dt = Number(dtSec);
    if (!Number.isFinite(dt) || dt <= 0) return 0;

    const o = opts && typeof opts === 'object' ? opts : null;
    if (o && (o.sleeping === true || o.active === false || o.mood === 'sleeping' || o.stage === 'retiring')) {
      return 0;
    }

    const theme = o && o.theme !== undefined ? o.theme : 'dark';
    const cvx = Number(vx) || 0;
    const cvy = Number(vy) || 0;
    const speed = M.hypot(cvx, cvy);

    // Adaptive grain pour rate:
    //  - Hovering / slow active trickle: ~3.5..5 grains/s
    //  - Fast flight / jump / climb cascade: ~18..26 grains/s
    let rate;
    if (o && Number.isFinite(Number(o.rate)) && Number(o.rate) >= 0) {
      rate = Number(o.rate);
    } else {
      const ambientRate = o && Number.isFinite(Number(o.ambientRate)) ? Number(o.ambientRate) : 4.2;
      const fastRate = o && Number.isFinite(Number(o.fastRate)) ? Number(o.fastRate) : 23.0;
      const motionBoost = o && (o.inJumpArc || o.isFlying) ? 0.72 : 0;
      const speedNorm = M.min(1, M.max(motionBoost, M.max(0, speed - 6) / 96));
      rate = ambientRate + speedNorm * (fastRate - ambientRate);
    }

    if (rate <= 0) return 0;
    const step = M.min(dt, 0.25);
    const toEmit = typeof pool._stepEmitAccum === 'function'
      ? pool._stepEmitAccum(rate * step)
      : M.min(6, M.floor(rate * step));

    for (let i = 0; i < toEmit; i++) {
      pool.emit(crystalX, crystalY, cvx, cvy, familyInput, theme, CRYSTAL_EMIT_OPTS);
    }
    return toEmit;
  }

  function emitSandBurst(pool, crystalX, crystalY, familyInput, count, opts) {
    if (!pool || typeof pool.emit !== 'function') return 0;
    const cap = Number(pool.capacity) || DEFAULT_TRAIL_CAPACITY;
    const n = M.max(1, M.min(cap, M.floor(Number(count) || 10)));
    const theme =
      typeof opts === 'string'
        ? opts
        : opts && typeof opts === 'object' && opts.theme !== undefined
          ? opts.theme
          : 'dark';
    const baseSpeed =
      opts && typeof opts === 'object' && Number.isFinite(Number(opts.spreadSpeed))
        ? Number(opts.spreadSpeed)
        : 28;

    for (let i = 0; i < n; i++) {
      BURST_EMIT_SCRATCH.burstAngle = (i / n) * TAU + (i % 2 === 0 ? 0.14 : -0.11);
      BURST_EMIT_SCRATCH.burstSpeed = baseSpeed;
      pool.emit(crystalX, crystalY, 0, 0, familyInput, theme, BURST_EMIT_SCRATCH);
    }
    return n;
  }

  // =========================================================================
  // 7. In-Session Subagent Orbiting Collaboration Stars (1..3 stars, NO extra mascot!)
  // =========================================================================

  const SUBAGENT_STAR_COLORS_DARK = Object.freeze(['#669DF6', '#C4B5FD', '#34D399']);
  const SUBAGENT_STAR_COLORS_LIGHT = Object.freeze(['#2563EB', '#7C3AED', '#059669']);

  function drawSubagentStars(ctx, x, y, count, timeMs, theme, opts) {
    if (!ctx) return 0;
    const n = M.max(0, M.min(3, M.floor(Number(count) || 0)));
    if (n === 0) return 0;

    const o = opts && typeof opts === 'object' ? opts : {};
    const scale = M.max(0.5, Number(o.scale) || 1);
    const radiusX = (Number(o.radiusX) || Number(o.radius) || 18) * scale;
    const radiusY = (Number(o.radiusY) || (Number(o.radius) ? Number(o.radius) * 0.48 : 8.5)) * scale;
    const isLight = normalizeTheme(theme) === 'light';
    const tSec = (Number(timeMs) || 0) / 1000;
    const colors = isLight ? SUBAGENT_STAR_COLORS_LIGHT : SUBAGENT_STAR_COLORS_DARK;
    const rim = isLight ? '#0F172A' : 'rgba(255, 255, 255, 0.42)';

    const prevSmoothing = ctx.imageSmoothingEnabled;
    const prevAlpha = ctx.globalAlpha;
    const prevFill = ctx.fillStyle;
    ctx.imageSmoothingEnabled = false;

    ctx.globalAlpha = isLight ? 0.24 : 0.22;
    ctx.fillStyle = isLight ? '#334155' : '#94A3B8';
    for (let d = 0; d < 6; d++) {
      const a = (d / 6) * TAU + tSec * 0.45;
      const dx = M.round(x + M.cos(a) * radiusX);
      const dy = M.round(y + M.sin(a) * radiusY);
      ctx.fillRect(dx, dy, M.max(1, M.round(scale)), M.max(1, M.round(scale)));
    }

    const px = M.max(1, M.round(scale));
    for (let i = 0; i < n; i++) {
      const angle = tSec * 2.1 + (i * TAU) / n;
      const sx = M.round(x + M.cos(angle) * radiusX);
      const sy = M.round(y + M.sin(angle) * radiusY);
      const depthAlpha = 0.72 + 0.28 * ((M.sin(angle) + 1) * 0.5);
      const col = o.color || colors[i % colors.length];

      ctx.globalAlpha = depthAlpha * (isLight ? 0.65 : 0.40);
      ctx.fillStyle = rim;
      ctx.fillRect(sx - px, sy - px, px * 3, px * 3);

      ctx.globalAlpha = depthAlpha;
      ctx.fillStyle = col;
      ctx.fillRect(sx - px * 2, sy, px * 5, px);
      ctx.fillRect(sx, sy - px * 2, px, px * 5);

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(sx, sy, px, px);
    }

    ctx.globalAlpha = prevAlpha;
    ctx.fillStyle = prevFill;
    ctx.imageSmoothingEnabled = prevSmoothing;
    return n;
  }

  // =========================================================================
  // 8. Crisp Subtle Parent / Worker Affiliation Halo Ring
  // =========================================================================

  function drawAffiliationHalo(ctx, x, y, color, timeMs, opts) {
    if (!ctx) return;
    const o = opts && typeof opts === 'object' ? opts : {};
    const scale = M.max(0.5, Number(o.scale) || 1);
    const rx = (Number(o.radiusX) || Number(o.radius) || 20) * scale;
    const ry = (Number(o.radiusY) || (Number(o.radius) ? Number(o.radius) * 0.42 : 7.5)) * scale;
    const tSec = (Number(timeMs) || 0) / 1000;
    const ringColor = typeof color === 'string' && color.trim() ? color.trim() : '#669DF6';
    const isLight = normalizeTheme(o.theme) === 'light';
    const pulse = 0.74 + 0.26 * M.sin(tSec * 2.8);
    const rotation = Number(o.rotation) || 0;
    const clipBelowFoot = Boolean(o.clipBelowFoot);

    const hasRotation = rotation !== 0 && M.abs(rotation) > 1e-6;
    const canCanvasRotate =
      hasRotation &&
      typeof ctx.save === 'function' &&
      typeof ctx.translate === 'function' &&
      typeof ctx.rotate === 'function' &&
      typeof ctx.restore === 'function';

    const prevSmoothing = ctx.imageSmoothingEnabled;
    const prevAlpha = ctx.globalAlpha;
    const prevFill = ctx.fillStyle;

    const anchorX = M.round(x);
    const anchorY = M.round(y);
    let baseX = x;
    let baseY = y;

    if (canCanvasRotate) {
      ctx.save();
      ctx.translate(anchorX, anchorY);
      ctx.rotate(rotation);
      baseX = 0;
      baseY = 0;
    }

    ctx.imageSmoothingEnabled = false;

    const px = M.max(1, M.round(scale));
    const segments = 24;
    const rot = tSec * 0.85;
    const manualRotate = hasRotation && !canCanvasRotate;
    const cosR = manualRotate ? M.cos(rotation) : 1;
    const sinR = manualRotate ? M.sin(rotation) : 0;

    function putLocalRect(lx, ly, lw, lh) {
      if (!manualRotate) {
        ctx.fillRect(M.round(baseX + lx), M.round(baseY + ly), lw, lh);
        return;
      }
      // Manual rotation fallback for minimal mock contexts lacking ctx.rotate
      const rcx = lx + lw * 0.5;
      const rcy = ly + lh * 0.5;
      const wx = anchorX + rcx * cosR - rcy * sinR;
      const wy = anchorY + rcx * sinR + rcy * cosR;
      const swap = M.abs(sinR) > 0.707;
      const rw = swap ? lh : lw;
      const rh = swap ? lw : lh;
      ctx.fillRect(M.round(wx - rw * 0.5), M.round(wy - rh * 0.5), rw, rh);
    }

    for (let i = 0; i < segments; i++) {
      if ((i & 3) === 3) continue;
      const a = (i / segments) * TAU + rot;
      const lx = M.round(M.cos(a) * rx);
      const ly = M.round(M.sin(a) * ry);
      // When clipBelowFoot is enabled (e.g. wall-flush halo), drop dots past local y > 0
      // and clamp edge rects to [-px, 0] so 0 halo pixels cross past the wall boundary!
      if (clipBelowFoot && ly > 0) continue;
      const drawLy = clipBelowFoot ? M.min(ly, -px) : ly;
      const frontBoost = 0.55 + 0.45 * ((M.sin(a) + 1) * 0.5);

      if (isLight && (!clipBelowFoot || drawLy + px * 2 <= 0)) {
        ctx.globalAlpha = 0.22 * pulse * frontBoost;
        ctx.fillStyle = '#0F172A';
        putLocalRect(lx, drawLy + px, px, px);
      }

      ctx.globalAlpha = (isLight ? 0.86 : 0.84) * pulse * frontBoost;
      ctx.fillStyle = ringColor;
      putLocalRect(lx, drawLy, px * 2, px);
    }

    // 2 crisp cardinal node ticks on left/right edges (clamped to [-px, 0] when clipBelowFoot)
    const tickY = clipBelowFoot ? -px : 0;
    ctx.globalAlpha = 0.96 * pulse;
    ctx.fillStyle = ringColor;
    putLocalRect(M.round(-rx - px * 2), tickY, px * 3, px);
    putLocalRect(M.round(rx), tickY, px * 3, px);

    if (canCanvasRotate) {
      ctx.restore();
    }

    ctx.globalAlpha = prevAlpha;
    ctx.fillStyle = prevFill;
    ctx.imageSmoothingEnabled = prevSmoothing;
  }

  // =========================================================================
  // 8b. Satellite Model Crystals for Resident Bot Pets
  //     One resident mascot per Bot with its permanent main crystal (scale=1.5, ~21px);
  //     each active Bot session adds a native 1:1 14x14px satellite crystal right beside
  //     the main crystal on the open side away from the mascot body (ZERO overlap!).
  // =========================================================================

  function resolveSessionEntryFamily(entry) {
    if (!entry || typeof entry !== 'object') return resolveModelFamily('', '');
    if (entry.familyId && Object.prototype.hasOwnProperty.call(FAMILY_BY_ID, entry.familyId)) {
      const fam = FAMILY_BY_ID[entry.familyId];
      const rawModel = String(entry.model == null ? '' : entry.model).trim();
      const rawHint = String(entry.agent == null ? '' : entry.agent).trim();
      return {
        index: fam.index,
        id: fam.id,
        familyId: fam.id,
        displayName: fam.displayName,
        shortBadge: fam.shortBadge,
        regex: fam.regex,
        crystalShape: fam.crystalShape,
        shimmerStyle: fam.shimmerStyle,
        trailStyle: fam.trailStyle,
        sandProfile: fam.sandProfile,
        palette: fam.palette,
        grid: fam.grid,
        miniGrid: fam.miniGrid,
        _runs: fam._runs,
        _miniRuns: fam._miniRuns,
        modelDisplay: cleanModelDisplay(rawModel, fam.displayName),
        modelRaw: rawModel,
        agentHint: rawHint,
        isFallback: fam.id === 'generic',
        matchedBy: 'familyId',
      };
    }
    return resolveModelFamily(entry.model, entry.agent);
  }

  function resolveSatelliteAwaySign(anchorX, orient, backSign, opts) {
    if (orient === 'wall-left') return 1;
    if (orient === 'wall-right') return -1;
    if (opts && opts.petCenterX !== undefined && Number.isFinite(Number(opts.petCenterX))) {
      return anchorX >= Number(opts.petCenterX) ? 1 : -1;
    }
    return backSign;
  }

  function computeMiniSessionCrystalPositions(petCenterX, petCenterY, activeSessions, timeSec, opts) {
    if (!Array.isArray(activeSessions) || activeSessions.length === 0) {
      return [];
    }

    const o = opts && typeof opts === 'object' ? opts : {};
    const maxVisible = M.max(1, M.floor(Number(o.maxVisible) || 4));
    const count = M.min(activeSessions.length, maxVisible);
    const cx = Number(petCenterX) || 0;
    const cy = Number(petCenterY) || 0;
    const tSec = Number(timeSec) || 0;
    const facingSign = o.facing === -1 || o.facing === 'left' ? -1 : 1;
    const backSign = -facingSign;
    const orient = String(o.orientation || o.surfaceOrientation || 'floor').toLowerCase();
    const pad = Number(o.viewportPad) || 12;
    const vw = Number(o.viewportW) || 0;
    const vh = Number(o.viewportH) || 0;
    const isWallLeft = orient === 'wall-left';
    const isWallRight = orient === 'wall-right';

    const results = new Array(count);

    // Stage 7 Satellite Mode: anchor (cx, cy) IS the Bot's permanent main crystal (bigX, bigY).
    // Place 1..4 native 14x14px satellite crystals cleanly on the open side AWAY from the pet body
    // and walls, guaranteeing >= 20px from (bigX, bigY) and >= 17px pairwise between satellites!
    if (o.aroundMainCrystal === true) {
      const awaySign = resolveSatelliteAwaySign(cx, orient, backSign, o);
      const sway = M.sin(tSec * 1.6) * 0.03;

      for (let i = 0; i < count; i++) {
        const entry = activeSessions[i];
        const family = resolveSessionEntryFamily(entry);
        let x;
        let y;

        if (count === 1) {
          // Single running session perched gracefully right beside the big crystal (>= 21px away)
          x = cx + awaySign * 21.5;
          y = cy - 4 + M.sin(tSec * 2.4) * 1.2;
        } else if (count === 2) {
          // Tidy vertical twin pair beside the big crystal (>= 22px from big, 20px pairwise!)
          const syncBob = M.sin(tSec * 2.2) * 1.1;
          x = cx + awaySign * 20.5;
          y = cy + (i === 0 ? -11 : 9.5) + syncBob;
        } else if (count === 3) {
          // Clean open-side 3-satellite arc at radius 22.5px (-56, 0, +56 deg -> >= 21px pairwise!)
          const r = 22.5;
          const angleDeg = i === 0 ? -56 : i === 1 ? 0 : 56;
          const rad = (angleDeg * M.PI) / 180 + sway;
          x = cx + awaySign * M.cos(rad) * r;
          y = cy + M.sin(rad) * r;
        } else {
          // Clean open-side 4+-satellite arc at radius >= 24.5px (-67.5..+67.5 deg -> >= 18.7px pairwise!)
          const r = 24.5 + M.max(0, count - 4) * 5;
          const halfSpan = count === 4 ? 67.5 : M.min(74, 67.5 + (count - 4) * 2.5);
          const angleDeg = -halfSpan + (halfSpan * 2 * i) / (count - 1);
          const rad = (angleDeg * M.PI) / 180 + sway;
          x = cx + awaySign * M.cos(rad) * r;
          y = cy + M.sin(rad) * r;
        }

        // Never cross toward vertical walls
        if (isWallLeft && x < cx + 8) x = cx + 8;
        if (isWallRight && x > cx - 8) x = cx - 8;
        if (vw > pad * 2) x = M.max(pad, M.min(vw - pad, x));
        if (vh > pad * 2) y = M.max(pad, M.min(vh - pad, y));

        results[i] = {
          sessionId: entry && entry.sessionId != null ? String(entry.sessionId) : '',
          x: M.round(x * 10) / 10,
          y: M.round(y * 10) / 10,
          family,
        };
      }
      return results;
    }

    // Legacy Pet-Centered Crown Mode (backward compatible, widened cleanly for 14x14px satellites)
    const rx = M.max(22, Number(o.orbitRadiusX) || 30);
    const ry = M.max(12, Number(o.orbitRadiusY) || 16);

    if (isWallLeft || isWallRight) {
      const openSign = isWallLeft ? 1 : -1;
      const arcCx = cx + openSign * 14;
      const arcRx = M.max(20, M.round(rx * 0.72));
      const arcRy = M.max(30, M.round(ry * 1.9)) + M.max(0, count - 4) * 7;
      const sway = M.sin(tSec * 1.6) * 0.04;

      for (let i = 0; i < count; i++) {
        const entry = activeSessions[i];
        const family = resolveSessionEntryFamily(entry);
        let angleDeg;
        if (count === 1) {
          angleDeg = -22;
        } else if (count === 2) {
          angleDeg = i === 0 ? -36 : 36;
        } else {
          const span = count === 3 ? 108 : M.min(144, 132 + (count - 4) * 8);
          const startDeg = -span * 0.5;
          angleDeg = startDeg + (span * i) / (count - 1);
        }
        const rad = (angleDeg * M.PI) / 180 + sway;
        const bobX = M.sin(tSec * 2.4 + i * 1.35) * 1.1;
        const bobY = M.cos(tSec * 2.1 + i * 1.1) * 1.1;
        let x = arcCx + openSign * M.cos(rad) * arcRx + bobX;
        let y = cy + M.sin(rad) * arcRy + bobY;

        if (isWallLeft && x < cx + 16) x = cx + 16;
        if (isWallRight && x > cx - 16) x = cx - 16;
        if (vw > pad * 2) x = M.max(pad, M.min(vw - pad, x));
        if (vh > pad * 2) y = M.max(pad, M.min(vh - pad, y));

        results[i] = {
          sessionId: entry && entry.sessionId != null ? String(entry.sessionId) : '',
          x: M.round(x * 10) / 10,
          y: M.round(y * 10) / 10,
          family,
        };
      }
      return results;
    }

    const sway = M.sin(tSec * 1.7) * 0.038;
    for (let i = 0; i < count; i++) {
      const entry = activeSessions[i];
      const family = resolveSessionEntryFamily(entry);
      let x;
      let y;

      if (count === 1) {
        x = cx + backSign * M.round(rx * 0.92);
        y = cy - M.round(ry * 1.15) + M.sin(tSec * 2.5) * 1.6;
      } else if (count === 2) {
        const angleDeg = i === 0 ? -145 : -35;
        const rad = (angleDeg * M.PI) / 180 + sway;
        x = cx + M.cos(rad) * rx;
        y = cy - 10 + M.sin(rad) * ry + M.sin(tSec * 2.4 + i * M.PI) * 1.4;
      } else {
        const arcRx = M.max(rx, count >= 4 ? 32 : 28) + M.max(0, count - 4) * 6;
        const arcRy = M.max(ry, count >= 4 ? 18 : 16);
        const startDeg = count === 3 ? -148 : -154;
        const endDeg = count === 3 ? -32 : -26;
        const angleDeg = startDeg + ((endDeg - startDeg) * i) / (count - 1);
        const rad = (angleDeg * M.PI) / 180 + sway;
        x = cx + M.cos(rad) * arcRx;
        y = cy - 12 + M.sin(rad) * arcRy + M.sin(tSec * 2.4 + i * 1.25) * 1.1;
      }

      if (vw > pad * 2) x = M.max(pad, M.min(vw - pad, x));
      if (vh > pad * 2) y = M.max(pad, M.min(vh - pad, y));

      results[i] = {
        sessionId: entry && entry.sessionId != null ? String(entry.sessionId) : '',
        x: M.round(x * 10) / 10,
        y: M.round(y * 10) / 10,
        family,
      };
    }

    return results;
  }

  function drawMiniSessionCrystals(ctx, petCenterX, petCenterY, activeSessions, timeSec, theme, opts) {
    const positions = computeMiniSessionCrystalPositions(petCenterX, petCenterY, activeSessions, timeSec, opts);
    if (positions.length === 0) return [];
    if (!ctx) return positions;

    const o = opts && typeof opts === 'object' ? opts : {};
    const effTheme = normalizeTheme(theme);
    const isLight = effTheme === 'light';
    const use9x9 = o.use9x9 === true;
    // Default Stage 7 native 1:1 14x14px satellite crystal (scale=1.0 -> clearly smaller than 21px main
    // crystal at scale=1.5 while keeping 100% crisp full-detail brand silhouette and ZERO scanline gaps!)
    const rawScale = Number(o.miniScale ?? o.scale);
    const drawScale = Number.isFinite(rawScale) && rawScale > 1 ? rawScale : 1;
    const mood = String(o.mood || 'working');
    const timeMs = (Number(timeSec) || 0) * 1000;
    const orient = String(o.orientation || o.surfaceOrientation || 'floor').toLowerCase();
    const facingSign = o.facing === -1 || o.facing === 'left' ? -1 : 1;
    const backSign = -facingSign;

    for (let i = 0; i < positions.length; i++) {
      const item = positions[i];
      if (use9x9) {
        drawMiniModelCrystal(ctx, item.family, item.x, item.y, {
          scale: drawScale,
          timeMs,
          theme: effTheme,
          mood,
          disableBob: true,
        });
      } else {
        drawModelCrystal(ctx, item.family, item.x, item.y, {
          scale: drawScale,
          timeMs,
          theme: effTheme,
          mood,
          showShortBadge: false,
          disableBob: true,
        });
      }
    }

    // Crisp tiny +N overflow badge cleanly outside the last mini crystal on the open side
    const overflow = activeSessions.length - positions.length;
    if (overflow > 0) {
      const last = positions[positions.length - 1];
      const badgeText = '+' + overflow;
      const bw = overflow >= 10 ? 22 : 17;
      const bh = 11;
      const sidePad = use9x9 ? 7 : 10;
      let bx;
      let by;

      if (o.aroundMainCrystal === true) {
        const awaySign = resolveSatelliteAwaySign(Number(petCenterX) || 0, orient, backSign, o);
        bx = awaySign >= 0 ? M.round(last.x + sidePad) : M.round(last.x - bw - sidePad);
        by = M.round(last.y - bh * 0.5);
      } else if (orient === 'wall-right') {
        bx = M.round(last.x - bw - sidePad);
        by = M.round(last.y - bh * 0.5 + 3);
      } else if (orient === 'wall-left') {
        bx = M.round(last.x + sidePad);
        by = M.round(last.y - bh * 0.5 + 3);
      } else {
        bx = M.round(last.x + sidePad);
        by = M.round(last.y - bh * 0.5);
      }

      const prevSmoothing = ctx.imageSmoothingEnabled;
      const prevAlpha = ctx.globalAlpha;
      const prevFill = ctx.fillStyle;
      const prevFont = ctx.font;
      const prevAlign = ctx.textAlign;
      const prevBaseline = ctx.textBaseline;

      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.96)' : 'rgba(11, 11, 14, 0.92)';
      ctx.fillRect(bx, by, bw, bh);

      const borderCol = isLight
        ? last.family.palette.rimDark
        : last.family.id === 'grok'
          ? '#F97316'
          : last.family.palette.primary;
      ctx.fillStyle = borderCol;
      ctx.fillRect(bx, by, bw, 1);
      ctx.fillRect(bx, by + bh - 1, bw, 1);
      ctx.fillRect(bx, by, 1, bh);
      ctx.fillRect(bx + bw - 1, by, 1, bh);

      if (typeof ctx.fillText === 'function') {
        ctx.globalAlpha = 1;
        ctx.fillStyle = isLight ? '#0F172A' : '#F8FAFC';
        ctx.font = '700 8px Consolas, "Segoe UI", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, M.round(bx + bw * 0.5), M.round(by + bh * 0.55));
      }

      ctx.globalAlpha = prevAlpha;
      ctx.fillStyle = prevFill;
      ctx.font = prevFont;
      ctx.textAlign = prevAlign;
      ctx.textBaseline = prevBaseline;
      ctx.imageSmoothingEnabled = prevSmoothing;
    }

    return positions;
  }

  // =========================================================================
  // 8c. Crisp Pixel Stack-Drop Target Indicator (Stage 8 Drag-to-Stack Cue)
  //     Pure integer fillRect landing bracket + pulsing down-chevron, 0 blur/strokes!
  // =========================================================================

  function drawStackDropIndicator(ctx, x, y, color, timeMs, opts) {
    if (!ctx) return null;
    const o = opts && typeof opts === 'object' ? opts : {};
    const scale = M.max(1, M.round(Number(o.scale) || 1));
    const theme = normalizeTheme(o.theme);
    const isLight = theme === 'light';
    const accent = typeof color === 'string' && color.trim() ? color.trim() : isLight ? '#2563EB' : '#669DF6';
    const contrastRim = isLight ? '#0F172A' : '#0B0B0E';
    const glintCol = isLight ? '#FFFFFF' : '#F8FAFC';
    const tSec = (Number(timeMs) || 0) / 1000;
    const pulse = 0.72 + 0.28 * M.sin(tSec * 5.2);
    const chevronBob = M.round(M.sin(tSec * 5.8) * 2 * scale);

    const cx = M.round(Number(x) || 0);
    const cy = M.round(Number(y) || 0);
    const bracketW = M.max(24, M.round((Number(o.width) || 38) * scale));
    const halfW = M.round(bracketW * 0.5);
    const px = scale;
    const legH = 4 * px;
    const footW = 6 * px;

    const prevSmoothing = ctx.imageSmoothingEnabled;
    const prevAlpha = ctx.globalAlpha;
    const prevFill = ctx.fillStyle;
    ctx.imageSmoothingEnabled = false;

    // 1) Crisp pixel landing bracket [ · · · ] centered at (cx, cy)
    const lx = cx - halfW;
    const rx = cx + halfW;
    const by = cy;

    // Subtle 1px contrast backing on light theme (and dark backdrop crispness)
    ctx.globalAlpha = (isLight ? 0.52 : 0.45) * pulse;
    ctx.fillStyle = contrastRim;
    ctx.fillRect(lx - px, by - legH, px * 3, legH + px * 2);
    ctx.fillRect(lx, by + px, footW + px, px);
    ctx.fillRect(rx - px * 2, by - legH, px * 3, legH + px * 2);
    ctx.fillRect(rx - footW - px, by + px, footW + px, px);

    // Main left/right bracket corners
    ctx.globalAlpha = 0.96 * pulse;
    ctx.fillStyle = accent;
    // Left vertical tick + bottom inward lip
    ctx.fillRect(lx, by - legH, px, legH + px);
    ctx.fillRect(lx, by, footW, px);
    // Right vertical tick + bottom inward lip
    ctx.fillRect(rx - px, by - legH, px, legH + px);
    ctx.fillRect(rx - footW, by, footW, px);

    // Center pixel-dashed landing rail between lips
    const dashStep = 4 * px;
    const railStart = lx + footW + 2 * px;
    const railEnd = rx - footW - 2 * px;
    ctx.globalAlpha = 0.68 * pulse;
    for (let dx = railStart; dx + 2 * px <= railEnd; dx += dashStep) {
      ctx.fillRect(dx, by, 2 * px, px);
    }

    // 2) Pulsing pixel down-chevron pointing cleanly onto (cx, cy)
    const chevTipY = by - 5 * px + chevronBob;
    // Dark/light backing for chevron sharpness
    ctx.globalAlpha = (isLight ? 0.48 : 0.42) * pulse;
    ctx.fillStyle = contrastRim;
    ctx.fillRect(cx - 4 * px, chevTipY - 3 * px, 9 * px, px);
    ctx.fillRect(cx - 3 * px, chevTipY - 2 * px, 7 * px, px);
    ctx.fillRect(cx - 2 * px, chevTipY - px, 5 * px, px);
    ctx.fillRect(cx - px, chevTipY, 3 * px, px);

    // Crisp 3-row pixel chevron body
    ctx.globalAlpha = 0.98 * pulse;
    ctx.fillStyle = accent;
    ctx.fillRect(cx - 3 * px, chevTipY - 3 * px, 7 * px, px);
    ctx.fillRect(cx - 2 * px, chevTipY - 2 * px, 5 * px, px);
    ctx.fillRect(cx - px, chevTipY - px, 3 * px, px);
    ctx.fillRect(cx, chevTipY, px, px);

    // Inner bright 1px glint at chevron core
    ctx.globalAlpha = 0.9 * pulse;
    ctx.fillStyle = glintCol;
    ctx.fillRect(cx - px, chevTipY - 2 * px, 3 * px, px);
    ctx.fillRect(cx, chevTipY - px, px, px);

    ctx.globalAlpha = prevAlpha;
    ctx.fillStyle = prevFill;
    ctx.imageSmoothingEnabled = prevSmoothing;

    return {
      x: cx,
      y: cy,
      left: lx,
      right: rx,
      top: chevTipY - 3 * px,
      bottom: by + px,
    };
  }

  // =========================================================================
  // 9. Public API Export (CommonJS + Browser/Electron Global)
  // =========================================================================

  const api = Object.freeze({
    VERSION: '2.4.0',
    GRID_SIZE,
    MINI_GRID_SIZE,
    DEFAULT_TRAIL_CAPACITY,
    MODEL_FAMILIES,
    MAINSTREAM_FAMILIES,
    FAMILY_BY_ID,
    normalizeTheme,
    relativeLuminance,
    contrastRatio,
    formatShortModelName,
    parseDshModelTuple,
    stripModelWindowSuffix,
    resolveModelFamily,
    computeCrystalAnchor,
    drawModelCrystal,
    drawMiniModelCrystal,
    clearCrystalBitmapCache,
    getCrystalBitmapCacheSize,
    createTrailPool,
    createModelTrailPool,
    emitFromCrystal,
    emitSandBurst,
    drawSubagentStars,
    drawAffiliationHalo,
    drawStackDropIndicator,
    computeMiniSessionCrystalPositions,
    drawMiniSessionCrystals,
  });

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (G) {
    G.__ORCA_PRISM_MODEL_INSIGNIA__ = api;
  }
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__ORCA_PRISM_MODEL_INSIGNIA__ = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
