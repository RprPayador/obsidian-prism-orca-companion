// Obsidian Prism Orca Companion — Full-Window Interactive Ecosystem Stage (v2.0)
// Single fixed full-window Canvas2D (#orca-prism-ecosystem-canvas, z-index: 36, pointer-events: none, DPR <= 2.0).
// Wires orca-terrain-physics.js + orca-lifecycle-fsm.js + orca-model-insignia.js + orca-orca-bridge.js + verbatim vendor rigs.
// Zero innerHTML writes, zero backdrop-filter, zero per-frame DOM polling, strict 0fps sleep, 0-leak dispose().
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
  const safeTry = (fn) => {
    try {
      return fn();
    } catch {
      return undefined;
    }
  };

  const CANVAS_ID = 'orca-prism-ecosystem-canvas';
  const TILE_W = 60;
  const TILE_H = 54;
  const OX16 = 7;
  const OY16 = 15;
  const TILE_ANCHOR_X = 30;
  const TILE_ANCHOR_Y = 50;
  const SPRITE_SCALE = 1.65; // ~52px logical body size (crisp 48-56px range)
  const CRYSTAL_SCALE = 1.5; // ~21px crisp 14x14 pixel crystal (distinctly larger than 14px satellite mini crystals)
  const MAX_DPR = 1.5; // Stage 12: Crisp HiDPI up to 1.5x (e.g. 1.37x Windows scale) with physical-pixel dirty-rect clears
  const BITMAP_CACHE_LIMIT = 384; // Bounded 384-entry LRU cache with evicted canvas pooling (0 steady-state canvas allocations!)
  const PHYSICS_STEP_SEC = 1 / 30; // 30Hz logical physics
  const INTERACTIVE_STEP_SEC = 1 / 60; // Stage 12: 60Hz interactive smooth step during drag/toss/jump/hover
  const INTERACTIVE_MIN_GAP_MS = 16; // Stage 12: ~60fps VSync interactive burst
  const ACTIVE_MIN_GAP_MS = 30; // Stage 12: ~33fps timer-paced active walking/working (0 wasted 60Hz/120Hz rAF wakes)
  const TYPING_YIELD_GAP_MS = 50; // Stage 12: 20fps gentle yield during active keyboard/IME composition
  const TYPING_YIELD_WINDOW_MS = 600; // Stage 12: 600ms passive IME/typing yield window
  const CALM_REST_GAP_MS = 84; // ~12fps calm/resting setTimeout pacing in balanced mode
  const ANIM_TICK_HZ = 8; // Stage 5: 8Hz quantized pixel-art frame cadence while (x, y) moves smoothly at 30fps
  const HITBOX_SYNC_MS = 100; // <= 10Hz hitbox & tooltip transform sync with 6px deadband (low DOM mutation churn!)
  const TERRAIN_DEBOUNCE_MS = 150;
  const COMPOSER_RESIZE_SYNC_MS = 16; // Stage 5: fast next-rAF sync when chat composer grows/shrinks
  const SCROLL_DIVIDER_SYNC_MS = 36; // RC-14: leading/throttled scroll sync while pets stand on scrollable dividers
  const DIRTY_CLEAR_AREA_RATIO = 0.55;
  const WHEEL_FREEZE_MS = 120;
  const COMPOSER_OBSERVE_SEL =
    '[data-native-chat-root="true"] [data-native-chat-dock], [data-native-chat-dock], .bg-chat-composer-surface, [data-native-chat-prompt-editor]';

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

  const SPECIES_DISPLAY = Object.freeze({
    dragon: Object.freeze({ agentLabel: 'Codex', cn: '小白龙', en: 'White Dragon', accent: '#D7DFEF' }),
    cat: Object.freeze({ agentLabel: 'Antigravity', cn: '小紫猫', en: 'Violet Cat', accent: '#947FD6' }),
    pi: Object.freeze({ agentLabel: 'Pi', cn: '蜂鸟', en: 'Hummingbird', accent: '#5BA4CF' }),
    clawd: Object.freeze({ agentLabel: 'Claude', cn: '小螃蟹', en: 'Crab Clawd', accent: '#D97757' }),
    whale: Object.freeze({ agentLabel: 'dsh', cn: '蓝鲸', en: 'Blue Whale', accent: '#4E6FFF' }),
  });

  const STAGE_LABEL_CN = Object.freeze({
    spawning: '诞生钻出',
    working: '工作中',
    attention: '需关注',
    completed_unread: '完成待阅',
    post_review_roaming: '阅后漫游',
    post_review_resting: '边框小憩',
    homing: '归巢寻路',
    retiring: '退入项目背后',
    retired: '已归隐',
  });

  const SUBPHASE_LABEL_CN = Object.freeze({
    reading: '阅读代码',
    writing: '编写修改',
    responding: '撰写回复',
    running: '执行命令',
    runningInspect: '运行检查',
    runninginspect: '运行检查',
    runningSync: '同步构建',
    runningsync: '同步构建',
    searching: '搜索代码',
    browsing: '网页检索',
    planning: '规划方案',
    subagent: '子代理协作',
    compacting: '压缩上下文',
    thinking: '深度思考',
    monitoring: '后台监测',
    approval: '待审批',
    permission: '待审批',
    question: '等待回答',
    auth: '需要授权',
    waiting: '等待处理',
    error: '异常报错',
  });

  const ACTION_COLOR_MAP = Object.freeze({
    writing: '#A78BFA',
    responding: '#A78BFA',
    reading: '#60A5FA',
    running: '#F59E0B',
    runningInspect: '#38BDF8',
    runninginspect: '#38BDF8',
    runningSync: '#F59E0B',
    runningsync: '#F59E0B',
    searching: '#38BDF8',
    browsing: '#2DD4BF',
    planning: '#818CF8',
    subagent: '#C084FC',
    compacting: '#94A3B8',
    approval: '#FB923C',
    question: '#FBBF24',
    auth: '#F87171',
    error: '#EF4444',
    monitoring: '#34D399',
    completed: '#10B981',
    thinking: '#93C5FD',
    idle: '#94A3B8',
  });

  const POSE_ACTION_CN = Object.freeze({
    idle: '安静陪伴中',
    walk: '轻快巡游中',
    squash: '蓄力回弹中',
    flat: '松口气摊平',
    balance: '小心平衡中',
    gaze: '巡视观察中',
    lookNod: '点头赞同',
    peek: '探头等待反馈',
    tilt: '歪头思考疑问',
    readAlong: '专注阅读源码',
    write: '伏案编写代码',
    sleep: '安稳打盹中',
    loaf: '揣手歇息中',
    yawn: '打哈欠犯困',
    stretch: '舒展筋骨',
    yawnStretch: '哈欠伸懒腰',
    catStretch: '伸懒腰放松',
    groom: '理毛小憩中',
    polish: '细致打磨代码',
    plant: '种花发芽中',
    butterfly: '追蝶嬉戏中',
    chaseDot: '追光点玩耍',
    dangle: '挂边晃脚小憩',
    jiggle: '跃跃欲试',
    spinHop: '转圈雀跃',
    letter: '递送消息中',
    eat: '干饭充能中',
    eatFish: '啃小鱼干中',
    nightSip: '品茶小憩中',
    feedCoffee: '喝咖啡提神',
    feedDonut: '享用甜甜圈',
    happy: '开心欢呼',
    pet: '被摸头很开心',
    wow: '眼前一亮',
    wave: '挥手致意',
    chatGreet: '团队交流中',
    salute: '敬礼就绪',
    cheerSticks: '挥棒庆祝完成',
    angry: '眉头紧锁攻关',
    sulk: '小声嘀咕中',
    worry: '紧张待协助',
    siren: '警灯待处理',
    onFire: '紧急排错中',
    dragonFlame: '喷火跑构建',
    whaleSpout: '浪花冲刺中',
    rickroll: '欢唱庆功中',
    carry: '搬运模块中',
    slashPlan: '蓝图规划方案',
    slashGoal: '全力冲刺目标',
    slashBoost: '能量增幅加速',
    slashTeam: '高举队旗协作',
    slashBrowser: '戴墨镜查网页',
    slashCompact: '云团压缩上下文',
    slashSchedule: '沙漏排程监测',
    slashGrill: '聚光灯深度审视',
    slashLearnBook: '翻书钻研文档',
    slashLearnBulb: '灵感灯泡思考',
  });

  function basePoseName(poseKey) {
    const s = String(poseKey || 'idle');
    const idx = s.indexOf(':');
    return idx >= 0 ? s.slice(0, idx) : s;
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    if (!ctx || !isFn(ctx.beginPath)) return;
    const rad = M.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    if (isFn(ctx.moveTo) && isFn(ctx.arcTo)) {
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      if (isFn(ctx.closePath)) ctx.closePath();
    } else if (isFn(ctx.rect)) {
      ctx.rect(x, y, w, h);
    }
  }

  function drawHoverHighlights(ctx, anchors, petPoint, accentHex, nowMs, light, alphaMul = 1, drawOpts = null) {
    const mul = clamp(Number(alphaMul), 0, 1);
    if (!ctx || !anchors || mul <= 0.01) return false;
    const hasAny = Boolean(anchors.sidebar || anchors.tab || anchors.pane);
    if (!hasAny) return false;
    const pulse = 0.78 + 0.22 * M.sin(nowMs * 0.005);
    const rgba = (a) => hexToRgba(accentHex, clamp(a * mul, 0, 1));

    safeTry(() => ctx.save?.());

    // 1. Mounted Visible Chat / Terminal Pane Surface (subtle inset luminous rim)
    if (anchors.pane) {
      const r = anchors.pane;
      drawRoundedRectPath(ctx, r.left + 1.5, r.top + 1.5, M.max(4, r.width - 3), M.max(4, r.height - 3), 4);
      ctx.strokeStyle = rgba((light ? 0.52 : 0.48) * pulse);
      ctx.lineWidth = 1.5;
      if (isFn(ctx.stroke)) ctx.stroke();
    }

    // 2. Top Tab Button (rounded luminous frame + soft tint + bright bottom accent bar + beam if no sidebar anchor)
    if (anchors.tab) {
      const r = anchors.tab;
      drawRoundedRectPath(ctx, r.left + 0.5, r.top + 1, M.max(4, r.width - 1), M.max(4, r.height - 2), 6);
      ctx.fillStyle = rgba(light ? 0.14 : 0.12);
      if (isFn(ctx.fill)) ctx.fill();
      ctx.strokeStyle = rgba(0.88 * pulse);
      ctx.lineWidth = 1.5;
      if (isFn(ctx.stroke)) ctx.stroke();
      ctx.fillStyle = rgba(0.95 * pulse);
      ctx.fillRect(M.round(r.left + 6), M.round(r.bottom - 3), M.max(6, M.round(r.width - 12)), 2.5);

      if (!anchors.sidebar && petPoint && isFn(ctx.beginPath) && isFn(ctx.quadraticCurveTo) && isFn(ctx.stroke)) {
        const tx = r.left + r.width * 0.5;
        const ty = r.bottom;
        const mx = (petPoint.x + tx) * 0.5 + clamp((petPoint.x - tx) * 0.12, -36, 36);
        const my = (petPoint.y + ty) * 0.5;

        ctx.beginPath();
        ctx.moveTo(petPoint.x, petPoint.y);
        ctx.quadraticCurveTo(mx, my, tx, ty);
        ctx.strokeStyle = rgba(0.22 * pulse);
        ctx.lineWidth = 4.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(petPoint.x, petPoint.y);
        ctx.quadraticCurveTo(mx, my, tx, ty);
        ctx.strokeStyle = rgba(0.76 * pulse);
        ctx.lineWidth = 1.5;
        if (isFn(ctx.setLineDash)) {
          ctx.setLineDash([5, 4]);
          ctx.lineDashOffset = -(nowMs * 0.028);
        }
        ctx.stroke();
        if (isFn(ctx.setLineDash)) ctx.setLineDash([]);

        if (isFn(ctx.arc) && isFn(ctx.fill)) {
          ctx.beginPath();
          ctx.arc(tx, ty, 5.5, 0, M.PI * 2);
          ctx.fillStyle = rgba(0.28 * pulse);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(tx, ty, 3, 0, M.PI * 2);
          ctx.fillStyle = rgba(0.96);
          ctx.fill();
        }
      }
    }

    // 3. Left Sidebar Project / Worktree / Bot Row + curved directional pointer beam
    if (anchors.sidebar) {
      const r = anchors.sidebar;
      drawRoundedRectPath(ctx, r.left + 0.5, r.top + 0.5, M.max(4, r.width - 1), M.max(4, r.height - 1), 8);
      ctx.fillStyle = rgba(light ? 0.13 : 0.11);
      if (isFn(ctx.fill)) ctx.fill();
      ctx.strokeStyle = rgba(0.92 * pulse);
      ctx.lineWidth = 1.75;
      if (isFn(ctx.stroke)) ctx.stroke();

      if (petPoint && isFn(ctx.beginPath) && isFn(ctx.quadraticCurveTo) && isFn(ctx.stroke)) {
        const tx = r.right;
        const ty = r.top + r.height * 0.5;
        const mx = (petPoint.x + tx) * 0.5;
        const arcLift =
          drawOpts && Number.isFinite(drawOpts.sidebarArcLift)
            ? drawOpts.sidebarArcLift
            : M.min(48, M.abs(petPoint.x - tx) * 0.16);
        const my = M.min(petPoint.y, ty) - arcLift;

        // Soft outer glow
        ctx.beginPath();
        ctx.moveTo(petPoint.x, petPoint.y);
        ctx.quadraticCurveTo(mx, my, tx, ty);
        ctx.strokeStyle = rgba(0.22 * pulse);
        ctx.lineWidth = 4.5;
        ctx.stroke();

        // Crisp dashed pointer beam
        ctx.beginPath();
        ctx.moveTo(petPoint.x, petPoint.y);
        ctx.quadraticCurveTo(mx, my, tx, ty);
        ctx.strokeStyle = rgba(0.76 * pulse);
        ctx.lineWidth = 1.5;
        if (isFn(ctx.setLineDash)) {
          ctx.setLineDash([5, 4]);
          ctx.lineDashOffset = -(nowMs * 0.028);
        }
        ctx.stroke();
        if (isFn(ctx.setLineDash)) ctx.setLineDash([]);

        // Glowing anchor dot on sidebar card right-center edge
        if (isFn(ctx.arc) && isFn(ctx.fill)) {
          ctx.beginPath();
          ctx.arc(tx, ty, 5.5, 0, M.PI * 2);
          ctx.fillStyle = rgba(0.28 * pulse);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(tx, ty, 3, 0, M.PI * 2);
          ctx.fillStyle = rgba(0.96);
          ctx.fill();
        } else {
          ctx.fillStyle = rgba(0.96);
          ctx.fillRect(M.round(tx - 3), M.round(ty - 3), 6, 6);
        }
      }
    }

    safeTry(() => ctx.restore?.());
    return true;
  }

  function drawRelayGlowRing(ctx, pt, accentHex, nowMs, light, alphaMul = 1) {
    const mul = clamp(Number(alphaMul), 0, 1);
    if (!ctx || !pt || mul <= 0.01) return false;
    const pulse = 0.78 + 0.22 * M.sin(nowMs * 0.0055);
    const rgba = (a) => hexToRgba(accentHex, clamp(a * mul, 0, 1));
    safeTry(() => ctx.save?.());
    if (isFn(ctx.beginPath) && isFn(ctx.arc) && isFn(ctx.stroke)) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 26, 0, M.PI * 2);
      ctx.strokeStyle = rgba((light ? 0.26 : 0.24) * pulse);
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 22, 0, M.PI * 2);
      ctx.strokeStyle = rgba(0.86 * pulse);
      ctx.lineWidth = 1.6;
      if (isFn(ctx.setLineDash)) {
        ctx.setLineDash([4, 3]);
        ctx.lineDashOffset = -(nowMs * 0.022);
      }
      ctx.stroke();
      if (isFn(ctx.setLineDash)) ctx.setLineDash([]);
    } else if (isFn(ctx.strokeRect)) {
      ctx.strokeStyle = rgba(0.82 * pulse);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(M.round(pt.x - 22), M.round(pt.y - 22), 44, 44);
    }
    safeTry(() => ctx.restore?.());
    return true;
  }

  function isLightTheme(theme) {
    return theme === 'crystal-light' || theme === 'alabaster-light' || theme === 'light';
  }

  function hexToRgba(hex, alpha) {
    if (typeof hex !== 'string') return `rgba(102, 157, 246, ${alpha})`;
    const clean = hex.trim().replace(/^#/, '');
    if (clean.length === 3) {
      const r = parseInt(clean[0] + clean[0], 16) || 102;
      const g = parseInt(clean[1] + clean[1], 16) || 157;
      const b = parseInt(clean[2] + clean[2], 16) || 246;
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    if (clean.length >= 6) {
      const r = parseInt(clean.slice(0, 2), 16) || 102;
      const g = parseInt(clean.slice(2, 4), 16) || 157;
      const b = parseInt(clean.slice(4, 6), 16) || 246;
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return `rgba(102, 157, 246, ${alpha})`;
  }

  function createSpriteTileCache(doc, limit = BITMAP_CACHE_LIMIT) {
    const map = new Map();
    const freeTiles = [];
    const MAX_FREE_TILES = 32;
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
          const oldestKey = map.keys().next().value;
          const evicted = map.get(oldestKey);
          map.delete(oldestKey);
          if (evicted && evicted.canvas && evicted.ctx && freeTiles.length < MAX_FREE_TILES) {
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

  // Zero-GC 96-slot pooled pixel-art interaction micro-particle engine (dust, wind, star, heart, note, spark)
  function createInteractionFxPool(capacity = 96) {
    const slots = new Array(capacity);
    for (let i = 0; i < capacity; i += 1) {
      slots[i] = {
        active: false,
        kind: 'dust',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        gravity: 0,
        age: 0,
        life: 0.5,
        size: 2,
        dir: 1,
        colorA: '#FFFFFF',
        colorB: '#E2E8F0',
        phase: 0,
      };
    }
    let activeCount = 0;
    let seq = 0;

    function allocSlot() {
      for (let i = 0; i < capacity; i += 1) {
        if (!slots[i].active) return slots[i];
      }
      let oldest = slots[0];
      let bestRatio = oldest.life > 0 ? oldest.age / oldest.life : 1;
      for (let i = 1; i < capacity; i += 1) {
        const s = slots[i];
        const r = s.life > 0 ? s.age / s.life : 1;
        if (r > bestRatio) {
          bestRatio = r;
          oldest = s;
        }
      }
      return oldest;
    }

    function hash01(n) {
      let x = (n * 2654435761) >>> 0;
      x ^= x >>> 13;
      x = M.imul(x, 1274126177) >>> 0;
      return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
    }

    function spawnEvent(ev, light) {
      if (!ev) return;
      const kind = String(ev.kind || 'dust');
      const count = M.max(1, M.min(8, M.floor(Number(ev.count) || 3)));
      const dir = Number(ev.dir) >= 0 ? 1 : -1;
      const baseX = Number(ev.x) || 0;
      const baseY = Number(ev.y) || 0;

      for (let i = 0; i < count; i += 1) {
        const s = allocSlot();
        const wasActive = s.active;
        const n = ++seq;
        const r1 = hash01(n);
        const r2 = hash01(n + 73);
        const r3 = hash01(n + 199);

        s.active = true;
        s.kind = kind;
        s.age = 0;
        s.dir = dir;
        s.phase = r3 * M.PI * 2;

        if (kind === 'dust') {
          s.x = baseX + (r1 - 0.5) * 10;
          s.y = baseY - 2 - r2 * 4;
          s.vx = dir * (16 + r1 * 34) + (r2 - 0.5) * 18;
          s.vy = -(14 + r3 * 24);
          s.gravity = 58;
          s.life = 0.34 + r2 * 0.22;
          s.size = r3 > 0.45 ? 3 : 2;
          s.colorA = light ? '#94A3B8' : '#CBD5E1';
          s.colorB = light ? '#CBD5E1' : '#F8FAFC';
        } else if (kind === 'wind') {
          s.x = baseX + (r1 - 0.5) * 8;
          s.y = baseY + (r2 - 0.5) * 12;
          s.vx = dir * (38 + r1 * 42);
          s.vy = (r2 - 0.5) * 14;
          s.gravity = 0;
          s.life = 0.28 + r3 * 0.16;
          s.size = 2;
          s.colorA = light ? '#38BDF8' : '#E0F2FE';
          s.colorB = light ? '#0284C7' : '#FFFFFF';
        } else if (kind === 'star') {
          const angle = (i / count) * M.PI * 2 + r1 * 0.4;
          const spd = 28 + r2 * 36;
          s.x = baseX + M.cos(angle) * 3;
          s.y = baseY + M.sin(angle) * 3;
          s.vx = M.cos(angle) * spd;
          s.vy = M.sin(angle) * spd - 8;
          s.gravity = 42;
          s.life = 0.44 + r3 * 0.22;
          s.size = 2;
          s.colorA = light ? '#D97706' : '#FDE047';
          s.colorB = '#FFFFFF';
        } else if (kind === 'heart') {
          s.x = baseX + (r1 - 0.5) * 14;
          s.y = baseY + (r2 - 0.5) * 6;
          s.vx = dir * (6 + r1 * 12) + (r2 - 0.5) * 10;
          s.vy = -(24 + r3 * 18);
          s.gravity = -6;
          s.life = 0.68 + r2 * 0.26;
          s.size = 2;
          s.colorA = light ? '#E11D48' : '#FB7185';
          s.colorB = '#FFE4E6';
        } else if (kind === 'note') {
          s.x = baseX + (r1 - 0.5) * 10;
          s.y = baseY + (r2 - 0.5) * 6;
          s.vx = dir * (10 + r1 * 14);
          s.vy = -(22 + r3 * 16);
          s.gravity = 0;
          s.life = 0.56 + r2 * 0.22;
          s.size = 2;
          s.colorA = light ? '#2563EB' : '#60A5FA';
          s.colorB = light ? '#7C3AED' : '#FDE047';
        } else {
          // spark
          const angle = (i / count) * M.PI * 2 + r2 * 0.5;
          const spd = 22 + r1 * 28;
          s.x = baseX;
          s.y = baseY;
          s.vx = M.cos(angle) * spd;
          s.vy = M.sin(angle) * spd - 10;
          s.gravity = 36;
          s.life = 0.34 + r3 * 0.18;
          s.size = 2;
          s.colorA = light ? '#F59E0B' : '#FEF08A';
          s.colorB = '#FFFFFF';
        }
        if (!wasActive) activeCount += 1;
      }
    }

    function update(dtSec) {
      if (activeCount === 0) return;
      const dt = clamp(Number(dtSec) || 0, 0, 0.12);
      if (dt <= 0) return;
      const drag = M.max(0, 1 - 1.8 * dt);
      for (let i = 0; i < capacity; i += 1) {
        const s = slots[i];
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.life) {
          s.active = false;
          activeCount = M.max(0, activeCount - 1);
          continue;
        }
        s.vy += s.gravity * dt;
        s.vx *= drag;
        const sway = s.kind === 'heart' || s.kind === 'note' ? M.sin(s.age * 9 + s.phase) * 12 : 0;
        s.x += (s.vx + sway) * dt;
        s.y += s.vy * dt;
      }
    }

    function draw(ctx, boundsOut, pushRectCb) {
      if (!ctx || activeCount === 0) return false;
      const prevAlpha = ctx.globalAlpha;
      const prevFill = ctx.fillStyle;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      const hasPushCb = isFn(pushRectCb);

      for (let i = 0; i < capacity; i += 1) {
        const s = slots[i];
        if (!s.active) continue;
        const t = clamp(s.age / M.max(0.05, s.life), 0, 1);
        const fade = t < 0.15 ? 0.55 + (t / 0.15) * 0.45 : 1 - (t - 0.15) / 0.85;
        if (fade <= 0.04) continue;
        const px = M.round(s.x);
        const py = M.round(s.y);
        if (hasPushCb) {
          pushRectCb(px - 9, py - 9, 18, 18);
        } else {
          if (px - 8 < minX) minX = px - 8;
          if (py - 8 < minY) minY = py - 8;
          if (px + 10 > maxX) maxX = px + 10;
          if (py + 10 > maxY) maxY = py + 10;
        }

        ctx.globalAlpha = +(fade * 0.94).toFixed(3);
        if (s.kind === 'dust') {
          const sz = t > 0.6 ? M.max(1, s.size - 1) : s.size;
          ctx.fillStyle = s.colorA;
          ctx.fillRect(px, py, sz, sz);
          if (sz >= 2) {
            ctx.fillStyle = s.colorB;
            ctx.fillRect(px, py, 1, 1);
          }
        } else if (s.kind === 'wind') {
          const len = t < 0.5 ? 6 : 4;
          ctx.fillStyle = s.colorA;
          ctx.fillRect(px - (s.dir > 0 ? len : 0), py, len, 2);
          ctx.fillStyle = s.colorB;
          ctx.fillRect(px - (s.dir > 0 ? 2 : 0), py, 2, 1);
        } else if (s.kind === 'star') {
          ctx.fillStyle = s.colorA;
          ctx.fillRect(px - 3, py, 7, 1);
          ctx.fillRect(px, py - 3, 1, 7);
          ctx.fillStyle = s.colorB;
          ctx.fillRect(px - 1, py - 1, 3, 3);
        } else if (s.kind === 'heart') {
          // Crisp 5x4 pixel heart!
          ctx.fillStyle = s.colorA;
          ctx.fillRect(px - 2, py - 2, 2, 2);
          ctx.fillRect(px + 1, py - 2, 2, 2);
          ctx.fillRect(px - 2, py - 1, 5, 2);
          ctx.fillRect(px - 1, py + 1, 3, 1);
          ctx.fillRect(px, py + 2, 1, 1);
          ctx.fillStyle = s.colorB;
          ctx.fillRect(px - 1, py - 2, 1, 1);
        } else if (s.kind === 'note') {
          // Crisp pixel musical note!
          ctx.fillStyle = s.colorA;
          ctx.fillRect(px, py - 4, 1, 5);
          ctx.fillRect(px + 1, py - 4, 3, 1);
          ctx.fillRect(px - 2, py, 3, 2);
          ctx.fillStyle = s.colorB;
          ctx.fillRect(px + 1, py - 3, 2, 1);
        } else {
          // spark cross
          ctx.fillStyle = s.colorA;
          ctx.fillRect(px - 2, py, 5, 1);
          ctx.fillRect(px, py - 2, 1, 5);
          ctx.fillStyle = s.colorB;
          ctx.fillRect(px, py, 1, 1);
        }
      }

      ctx.globalAlpha = prevAlpha;
      ctx.fillStyle = prevFill;
      if (hasPushCb) return true;
      if (boundsOut && Number.isFinite(minX)) {
        boundsOut.minX = minX;
        boundsOut.minY = minY;
        boundsOut.maxX = maxX;
        boundsOut.maxY = maxY;
        return true;
      }
      return false;
    }

    function clear() {
      for (let i = 0; i < capacity; i += 1) {
        slots[i].active = false;
        slots[i].age = 0;
      }
      activeCount = 0;
    }

    return {
      spawnEvent,
      update,
      draw,
      clear,
      activeCount: () => activeCount,
    };
  }

  function drawVerbatimSpriteToTile(ctx, species, poseKey, tickIdx, drawOpts, renderMode, rigs) {
    if (!ctx) return false;
    ctx.clearRect(0, 0, TILE_W, TILE_H);
    ctx.imageSmoothingEnabled = false;
    const resolvedClipTick =
      drawOpts && Number.isFinite(Number(drawOpts.clipTick))
        ? M.max(0, M.floor(Number(drawOpts.clipTick)))
        : tickIdx;
    const mergedOpts = { ...(drawOpts || {}), clipTick: resolvedClipTick };

    if (species === 'pi') {
      const piRig = rigs.piRig;
      if (!piRig || !isFn(piRig.drawPiHummingbird)) return false;
      const origin = piRig.alignPrismOrigin(OX16, OY16);
      piRig.drawPiHummingbird(ctx, poseKey || 'idle:hover', tickIdx, origin.ox, origin.oy, 1, mergedOpts);
      return true;
    }

    const faithful = rigs.faithful32;
    const baseNonPi = basePoseName(poseKey || 'idle');
    const nonPiRenderPose = baseNonPi === 'idle' ? 'idle' : (poseKey || 'idle');
    if (poseKey === 'idle:crystal') mergedOpts.crystal = true;
    if (renderMode !== 'original16' && faithful && isFn(faithful.drawActorFrom16Origin)) {
      faithful.drawActorFrom16Origin(ctx, species, nonPiRenderPose, tickIdx, OX16, OY16, 1, mergedOpts);
      return true;
    }

    const dualRig = rigs.dualRig;
    if (!dualRig || !dualRig.mascotArt || !isFn(dualRig.mascotArt.drawMainActor)) return false;
    dualRig.mascotArt.drawMainActor(ctx, species, nonPiRenderPose, tickIdx, OX16, OY16, 2, mergedOpts);
    return true;
  }

  function resolveSpriteMirror(pet) {
    if (pet.species === 'clawd') return false; // Always faces viewer
    if (pet.surfaceOrientation === 'wall-left') {
      // Rotated +90 deg: local -X points UP, local +X points DOWN
      const goingUp = pet.vy < -2 || pet.moveDir === 'up';
      return pet.species === 'pi' ? goingUp : !goingUp;
    }
    if (pet.surfaceOrientation === 'wall-right') {
      // Rotated -90 deg: local +X points UP, local -X points DOWN
      const goingUp = pet.vy < -2 || pet.moveDir === 'up';
      return pet.species === 'pi' ? !goingUp : goingUp;
    }
    if (pet.species === 'pi') {
      // Pi beak natively faces RIGHT (mirror: false)
      return pet.facing === 'left';
    }
    // Dragon / Cat / Whale tails are on RIGHT natively (face LEFT when mirror: false)
    return pet.facing === 'right';
  }

  function isVividNonGreyColor(colorStr) {
    const s = String(colorStr || '').trim();
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
    if (!m) return false;
    let hex = m[1];
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const maxC = M.max(r, g, b);
    const minC = M.min(r, g, b);
    const chroma = maxC - minC;
    const sat = maxC > 0 ? chroma / maxC : 0;
    return chroma >= 48 && sat >= 0.30;
  }

  function drawDynamicContactShadow(ctx, pet, drawX, drawY, terrain, light) {
    if (!ctx || !pet) return null;
    if (pet.stage === 'retiring' || pet.stage === 'retired') return null;
    if (pet.surfaceOrientation === 'wall-left' || pet.surfaceOrientation === 'wall-right') return null;

    const baseRx =
      pet.species === 'dragon'
        ? 21
        : pet.species === 'whale'
          ? 20
          : pet.species === 'pi'
            ? 12
            : 15;
    const baseAlpha = light ? 0.16 : 0.24;
    let rx = baseRx;
    let alpha = baseAlpha;
    let shadowY = drawY;
    const isAirbornePi = pet.species === 'pi' && pet.surfaceKind === 'air';
    const isPoliteFloorArch =
      pet.surfaceKind === 'floor' &&
      pet.surfaceOrientation === 'floor' &&
      pet.passingState &&
      pet.passingState.mode === 'polite_pass_go' &&
      (pet.passingState.archLiftPx || 0) > 0;

    if (pet.inJumpArc || pet.dragging || pet.inTossFall || isAirbornePi || isPoliteFloorArch) {
      let groundY = terrain?.statusBarY || drawY;
      if (isPoliteFloorArch && pet.surfaceId && terrain?.surfaceById?.has(pet.surfaceId)) {
        const sf = terrain.surfaceById.get(pet.surfaceId);
        if (sf && sf.kind === 'floor') groundY = sf.y1;
      } else {
        let bestY = Infinity;
        const floors = Array.isArray(terrain?.floors) ? terrain.floors : [];
        for (let i = 0; i < floors.length; i += 1) {
          const f = floors[i];
          if (!f) continue;
          if (drawX >= f.x1 - 24 && drawX <= f.x2 + 24 && f.y1 >= drawY - 4 && f.y1 < bestY) {
            bestY = f.y1;
          }
        }
        if (Number.isFinite(bestY)) groundY = bestY;
        else if (isAirbornePi) return null;
      }
      const altitude = M.max(0, groundY - drawY);
      if (isAirbornePi && altitude > 340) return null;
      const maxAlt = isAirbornePi ? 340 : 240;
      const altFrac = clamp(1 - altitude / maxAlt, isAirbornePi ? 0.12 : 0.20, 1.0);
      rx = M.max(4, M.round(baseRx * (0.42 + 0.58 * altFrac)));
      alpha = baseAlpha * (isAirbornePi ? 0.14 + 0.86 * altFrac : 0.28 + 0.72 * altFrac);
      shadowY = groundY;
    } else if (pet.surfaceKind !== 'floor' || pet.surfaceOrientation !== 'floor' || pet.inDrop) {
      return null;
    }

    const cx = M.round(drawX);
    const cy = M.round(shadowY);
    const prevAlpha = ctx.globalAlpha;
    const prevFill = ctx.fillStyle;
    const ink = light ? '#0F172A' : '#000000';

    ctx.fillStyle = ink;
    ctx.globalAlpha = +(alpha * 0.55).toFixed(3);
    ctx.fillRect(cx - rx, cy - 1, rx * 2, 2);
    const midRx = M.max(3, M.round(rx * 0.76));
    ctx.globalAlpha = +(alpha * 0.90).toFixed(3);
    ctx.fillRect(cx - midRx, cy - 2, midRx * 2, 4);
    const coreRx = M.max(2, M.round(rx * 0.44));
    ctx.globalAlpha = +alpha.toFixed(3);
    ctx.fillRect(cx - coreRx, cy - 1, coreRx * 2, 2);

    ctx.globalAlpha = prevAlpha;
    ctx.fillStyle = prevFill;
    return shadowY;
  }

  function drawGreenCompletionStar(ctx, cx, cy, timeMs, light) {
    const px = 2;
    const pulse = 0.78 + 0.22 * M.sin(timeMs * 0.0055);
    const bob = M.round(M.sin(timeMs * 0.0038) * 2);
    const x = M.round(cx);
    const y = M.round(cy + bob);
    const prevAlpha = ctx.globalAlpha;
    const prevFill = ctx.fillStyle;

    ctx.globalAlpha = 0.32 * pulse;
    ctx.fillStyle = light ? '#059669' : '#34D399';
    ctx.fillRect(x - px * 3, y - px, px * 7, px * 3);
    ctx.fillRect(x - px, y - px * 3, px * 3, px * 7);

    ctx.globalAlpha = 0.96 * pulse;
    ctx.fillStyle = light ? '#047857' : '#10B981';
    ctx.fillRect(x - px * 3, y, px * 7, px);
    ctx.fillRect(x, y - px * 3, px, px * 7);
    ctx.fillStyle = '#34D399';
    ctx.fillRect(x - px * 2, y, px * 5, px);
    ctx.fillRect(x, y - px * 2, px, px * 5);
    ctx.fillStyle = '#ECFDF5';
    ctx.fillRect(x - 1, y - 1, px + 1, px + 1);

    ctx.globalAlpha = prevAlpha;
    ctx.fillStyle = prevFill;
  }

  function drawPortalDoorwayGlint(ctx, portal, alpha, timeMs, accentHex) {
    if (!portal || alpha <= 0.02) return;
    const prevAlpha = ctx.globalAlpha;
    const prevFill = ctx.fillStyle;
    const pulse = 0.72 + 0.28 * M.sin(timeMs * 0.01);
    ctx.globalAlpha = clamp(alpha * pulse, 0, 1);
    ctx.fillStyle = accentHex || '#669DF6';

    if (portal.edge === 'top') {
      const x = M.round(portal.x - 28);
      const y = M.round(portal.y);
      ctx.fillRect(x, y, 56, 2);
      ctx.globalAlpha = clamp(alpha * 0.45 * pulse, 0, 1);
      ctx.fillRect(x + 6, y + 2, 44, 3);
    } else {
      const x = M.round(portal.x);
      const y = M.round(portal.y - 28);
      ctx.fillRect(x, y, 2, 56);
      ctx.globalAlpha = clamp(alpha * 0.45 * pulse, 0, 1);
      ctx.fillRect(x + 2, y + 6, 3, 44);
    }

    ctx.globalAlpha = prevAlpha;
    ctx.fillStyle = prevFill;
  }

  function drawAffiliationSilkTether(ctx, fromPt, toPt, color, labelText, timeMs, light, isPulseOnly) {
    if (!ctx || !isFn(ctx.beginPath) || !isFn(ctx.quadraticCurveTo) || !isFn(ctx.stroke)) return;
    const mx = (fromPt.x + toPt.x) * 0.5;
    const dist = M.hypot(toPt.x - fromPt.x, toPt.y - fromPt.y);
    const lift = clamp(dist * 0.22, 26, 92);
    const cpx = mx;
    const cpy = M.min(fromPt.y, toPt.y) - lift;

    safeTry(() => ctx.save?.());
    // Soft outer glow ribbon
    ctx.beginPath();
    ctx.moveTo(fromPt.x, fromPt.y);
    ctx.quadraticCurveTo(cpx, cpy, toPt.x, toPt.y);
    ctx.strokeStyle = hexToRgba(color, isPulseOnly ? 0.30 : light ? 0.24 : 0.28);
    ctx.lineWidth = isPulseOnly ? 6 : 5;
    ctx.stroke();

    // Crisp core dashed silk thread
    ctx.beginPath();
    ctx.moveTo(fromPt.x, fromPt.y);
    ctx.quadraticCurveTo(cpx, cpy, toPt.x, toPt.y);
    if (isFn(ctx.setLineDash)) {
      ctx.setLineDash(isPulseOnly ? [6, 5] : [7, 4]);
      ctx.lineDashOffset = -(timeMs * 0.03);
    }
    ctx.strokeStyle = hexToRgba(color, isPulseOnly ? 0.92 : light ? 0.88 : 0.92);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    if (isFn(ctx.setLineDash)) ctx.setLineDash([]);

    // 3 traveling luminous pearls along the quadratic Bezier
    for (let i = 0; i < 3; i += 1) {
      const t = ((timeMs * 0.00055) + i / 3) % 1;
      const mt = 1 - t;
      const px = mt * mt * fromPt.x + 2 * mt * t * cpx + t * t * toPt.x;
      const py = mt * mt * fromPt.y + 2 * mt * t * cpy + t * t * toPt.y;
      ctx.fillStyle = color;
      ctx.fillRect(M.round(px - 2), M.round(py - 2), 4, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(M.round(px - 1), M.round(py - 1), 2, 2);
    }

    // Anchor node diamonds at endpoints
    for (const pt of [fromPt, toPt]) {
      ctx.fillStyle = color;
      ctx.fillRect(M.round(pt.x - 3), M.round(pt.y - 3), 6, 6);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(M.round(pt.x - 1), M.round(pt.y - 1), 2, 2);
    }

    // Midpoint mini-badge pill on hover tether
    if (labelText && !isPulseOnly && isFn(ctx.fillText)) {
      const t = 0.5;
      const bx = 0.25 * fromPt.x + 0.5 * cpx + 0.25 * toPt.x;
      const by = 0.25 * fromPt.y + 0.5 * cpy + 0.25 * toPt.y - 12;
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      const tw = isFn(ctx.measureText) ? M.ceil(ctx.measureText(labelText).width) : labelText.length * 7;
      const pw = tw + 16;
      const ph = 20;
      const rx = M.round(bx - pw * 0.5);
      const ry = M.round(by - ph * 0.5);

      ctx.fillStyle = light ? 'rgba(255, 255, 255, 0.94)' : 'rgba(13, 15, 23, 0.92)';
      ctx.fillRect(rx, ry, pw, ph);
      ctx.strokeStyle = hexToRgba(color, 0.72);
      ctx.lineWidth = 1;
      if (isFn(ctx.strokeRect)) ctx.strokeRect(rx + 0.5, ry + 0.5, pw - 1, ph - 1);

      ctx.fillStyle = light ? '#0F172A' : '#F1F5F9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, M.round(bx), M.round(by + 0.5));
    }

    safeTry(() => ctx.restore?.());
  }

  function mountOrcaEcosystemStage(initialOpts = {}) {
    const doc = initialOpts.document || (typeof document !== 'undefined' ? document : null);
    const win = initialOpts.window || doc?.defaultView || (typeof window !== 'undefined' ? window : G);
    const hostEl = initialOpts.host || doc?.body;
    if (!doc || !hostEl) {
      throw new Error('mountOrcaEcosystemStage requires document and host container');
    }

    const terrainPhysics = initialOpts.terrainPhysics || G.__ORCA_PRISM_TERRAIN__ || null;
    const lifecycleMod = initialOpts.lifecycleMod || G.__ORCA_PRISM_LIFECYCLE__ || null;
    const behaviorDirectorMod = initialOpts.behaviorDirectorMod || G.__ORCA_PRISM_BEHAVIOR_DIRECTOR__ || null;
    const comicBubblesMod = initialOpts.comicBubblesMod || G.__ORCA_PRISM_COMIC_BUBBLES__ || null;
    const insignia = initialOpts.insignia || G.__ORCA_PRISM_MODEL_INSIGNIA__ || null;
    const bridgeMod = initialOpts.bridgeMod || G.__ORCA_PRISM_BRIDGE__ || null;

    if (!terrainPhysics || !lifecycleMod || !insignia) {
      throw new Error('mountOrcaEcosystemStage requires terrainPhysics, lifecycleMod, and insignia modules');
    }

    const rigs = {
      dualRig: initialOpts.dualRig || G.__agDualMascotRig || null,
      piRig: initialOpts.piRig || G.__piHummingbirdRig || null,
      faithful32: initialOpts.faithful32 || G.PRISM_FAITHFUL_32PX || null,
    };

    const opts = {
      theme: 'obsidian-dark',
      renderMode: 'faithful32',
      perfMode: 'balanced',
      dockMode: 'corner-dock',
      maxVisiblePets: 8,
      bgHost: null,
      onActiveCountChange: null,
      autoStart: true,
      wheelFreezeEnabled: false,
      enableLiveBridge: true,
      ...initialOpts,
    };

    // Clean any stale canvas
    safeTry(() => doc.getElementById?.(CANVAS_ID)?.remove?.());

    // 1. Single fixed full-window Canvas2D (z-index: 36, pointer-events: none)
    const canvas = doc.createElement('canvas');
    canvas.id = CANVAS_ID;
    canvas.setAttribute('data-orca-prism-managed', '1');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:fixed;inset:0;width:100%;height:100%;z-index:36;pointer-events:none;image-rendering:pixelated;image-rendering:crisp-edges;';
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.imageSmoothingEnabled = false;
    hostEl.appendChild(canvas);

    // 2. Lightweight pointer-events:none hitbox layer (auto ONLY on active pet buttons)
    const hitLayer = doc.createElement('div');
    hitLayer.className = 'op-eco-hit-layer';
    hitLayer.setAttribute('data-orca-prism-managed', '1');
    hitLayer.style.cssText = 'position:fixed;inset:0;z-index:37;pointer-events:none;contain:layout style;';
    hostEl.appendChild(hitLayer);

    // 3. Zero-backdrop-filter theme-aware hover tooltip card
    const tooltipEl = doc.createElement('div');
    tooltipEl.className = 'op-eco-tooltip';
    tooltipEl.setAttribute('data-orca-prism-managed', '1');
    tooltipEl.setAttribute('role', 'tooltip');
    tooltipEl.style.cssText =
      'position:fixed;left:0;top:0;z-index:38;pointer-events:none;display:none;box-sizing:border-box;overflow:hidden;min-width:288px;max-width:372px;padding:10px 13px;border-radius:11px;font-family:"Segoe UI",system-ui,-apple-system,sans-serif;font-size:12px;line-height:1.45;';
    hostEl.appendChild(tooltipEl);

    const spriteCache = createSpriteTileCache(doc, BITMAP_CACHE_LIMIT);
    const trailPools = new Map(); // sessionId -> falling-sand pool (28 grains)
    const crystalSprings = new Map(); // sessionId -> { x, y, vx, vy, initialized, originDistSum, originSamples, maxOriginDist }
    const petMeta = new Map(); // sessionId -> { label, projectName, worktreeName, projectColor, ownerName, agentType, phaseInfo, activityDetail, taskSummary, recentTools, conv, ... }
    const hitboxes = new Map(); // sessionId -> { btn, lastX, lastY, lastLabel }
    const behaviorBySession = new Map(); // sessionId -> latest behaviorDirector output
    const workingSinceSec = new Map(); // sessionId -> simTimeSec
    const lastWorkDurationBySession = new Map(); // sessionId -> last completed work streak duration
    const anchorsBySessionId = new Map(); // sessionId -> { sidebar, tab, pane }
    const anchorVersionBySessionId = new Map(); // sessionId -> epoch number
    let anchorEpoch = 1;
    // Stage 9 P2-6: Stage-scoped reusable scratch containers to avoid per-frame renderFrame GC churn
    const scratchPetById = new Map();
    const scratchPosById = new Map();
    const scratchFamilyCounts = new Map();
    const scratchDrawnTethers = new Set();
    const scratchSortedPets = [];
    const scratchEffBehaviors = new Map();
    const layerRankOf = (p) => {
      if (p.dragging) return 20;
      if (p.passingState && p.passingState.mode === 'polite_pass_go') return 10;
      if (p.inStackHop) return 9;
      if ((p.stackIndex || 0) > 0) return 1 + (p.stackIndex || 0);
      return 0;
    };
    const comparePetRenderLayer = (a, b) => layerRankOf(a) - layerRankOf(b);

    const behaviorDirector =
      behaviorDirectorMod && isFn(behaviorDirectorMod.createBehaviorDirector)
        ? behaviorDirectorMod.createBehaviorDirector({ seed: opts.seed != null ? opts.seed : 202612 })
        : null;
    const bubbleManager =
      comicBubblesMod && isFn(comicBubblesMod.createComicBubbleManager)
        ? comicBubblesMod.createComicBubbleManager({ seed: opts.seed != null ? opts.seed : 20261204 })
        : null;

    let disposed = false;
    let syntheticMode = false;
    let manualPaused = false;
    let windowActive = true;
    let modalOpen = false;
    let wheelFrozen = false;
    let reducedMotion = false;
    let reduceVisualEffects = false;
    let rafId = 0;
    let calmTimerId = 0;
    let wheelTimerId = 0;
    let hoverLeaveTimerId = 0;
    let terrainDebounceId = 0;
    let fastTerrainTimerId = 0;
    let scrollTerrainTimerId = 0;
    let scrollTerrainRafId = 0;
    let lastScrollSyncMs = -9999;
    let prevDirtyRects = [];
    let forceFullClear = true;
    let lastFrameMs = 0;
    let lastDrawPerfMs = -9999;
    let latestSimTimeSec = 0;
    let simAccumSec = 0;
    let clockMs = 0;
    let lastHitboxSyncMs = 0;
    let hoveredSessionId = null;
    let hoverHighlightAlpha = 0;
    let hoverEnterPerfMs = 0;
    let fadingHighlight = null; // { anchors, petPoint, accentHex, startAlpha, alpha, startPerfMs, durationMs }
    let tooltipVisible = false;
    let tooltipSig = '';
    let tooltipMeasuredW = 324;
    let tooltipMeasuredH = 176;
    let tooltipLastX = -9999;
    let tooltipLastY = -9999;
    let lastTooltipPosMs = -9999;
    let lastSceneKey = '';
    let lastActiveCount = 0;
    let lastHoverHighlightAnchors = { sidebar: false, tab: false, pane: false };
    let lastHoverBeamMeta = {
      sidebarBeamOriginPetId: null,
      parentRelayPetId: null,
      parentRelayIsBot: false,
      parentRelayChain: false,
      parentRelayAnchors: { sidebar: false, tab: false },
      workerDirectSessionAnchors: { sidebar: false, tab: false, pane: false },
      twoHopBotChain: false,
    };
    let typingYieldUntilMs = 0;
    let pointerPos = null;
    let dragState = null; // Stage 8: { sessionId, pointerId, startX, startY, lastX, lastY, lastTimeMs, active, hoverPreview, cleanup }
    let suppressClickSessionId = null;
    let suppressClickUntilMs = 0;
    let vw = 1600;
    let vh = 1000;
    let dpr = 1;

    const metrics = {
      drawCalls: 0,
      skippedFrames: 0,
      rafCalls: 0,
      physicsSteps: 0,
      terrainRebuilds: 0,
      cacheHits: 0,
      cacheMisses: 0,
      hoverHighlightDraws: 0,
      contactShadowDraws: 0,
      comicBubbleDraws: 0,
      doubleClickBursts: 0,
      dirtyRectClears: 0,
      fullClears: 0,
      wheelFreezeCount: 0,
      composerTerrainSyncs: 0,
      scrollTerrainSyncs: 0,
      miniCrystalDraws: 0,
      recentFrameTimestamps: [],
    };

    const setT = (fn, ms) => (isFn(win?.setTimeout) ? win.setTimeout(fn, ms) : setTimeout(fn, ms));
    const clrT = (id) => {
      if (id) (isFn(win?.clearTimeout) ? win.clearTimeout(id) : clearTimeout(id));
      return 0;
    };
    const reqAF = (fn) => (isFn(win?.requestAnimationFrame) ? win.requestAnimationFrame(fn) : 0);
    const caf = (id) => {
      if (id && isFn(win?.cancelAnimationFrame)) win.cancelAnimationFrame(id);
      return 0;
    };
    const nowPerf = () => (win?.performance && isFn(win.performance.now) ? win.performance.now() : Date.now());

    safeTry(() => {
      if (isFn(win?.matchMedia)) {
        reducedMotion = Boolean(win.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
      }
    });

    function readModalOpen() {
      if (!doc.body || !isFn(doc.body.hasAttribute)) return false;
      return Boolean(
        doc.body.hasAttribute('data-modal-overlay-open') ||
        doc.body.hasAttribute('data-onboarding-overlay-open')
      );
    }
    modalOpen = readModalOpen();

    function syncCanvasSize() {
      vw = M.max(320, M.round(Number(win?.innerWidth || doc?.documentElement?.clientWidth || 1600)));
      vh = M.max(240, M.round(Number(win?.innerHeight || doc?.documentElement?.clientHeight || 1000)));
      dpr = clamp(Number(win?.devicePixelRatio || 1) || 1, 1, MAX_DPR);
      const pw = M.round(vw * dpr);
      const ph = M.round(vh * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
        lastSceneKey = '';
        forceFullClear = true;
        prevDirtyRects = [];
      }
    }

    function stripBotIdPrefix(raw) {
      return String(raw || '')
        .trim()
        .replace(/^bot:/i, '')
        .replace(/^local\//i, '')
        .trim();
    }

    function enrichBotPortals(terrainObj) {
      if (!terrainObj || !terrainObj.portals || !doc || !isFn(doc.querySelector)) return;
      const botList = safeTry(() => doc.querySelector('[data-bot-sidebar-list]'));
      if (!botList || !isFn(botList.querySelectorAll)) return;
      const entries = safeTry(() => Array.from(botList.querySelectorAll('[data-bot-sidebar-entry]'))) || [];
      if (entries.length === 0) return;
      const leftWall = terrainObj.walls?.find((w) => w.role === 'leftSidebar');
      const leftX = leftWall ? leftWall.x1 : 260;
      const minY = (terrainObj.tabBarY || 38) + 14;
      const maxY = (terrainObj.statusBarY || vh - 24) - 14;

      for (let i = 0; i < entries.length; i += 1) {
        const ent = entries[i];
        const rawAttr = String(safeTry(() => ent.getAttribute?.('data-bot-sidebar-entry')) || '').trim();
        const shortId = stripBotIdPrefix(rawAttr);
        const card =
          (isFn(ent.querySelector) ? safeTry(() => ent.querySelector('[data-worktree-card-surface]')) : null) || ent;
        const r = isFn(card.getBoundingClientRect) ? safeTry(() => card.getBoundingClientRect()) : null;
        if (!r || r.width < 8 || r.height < 8) continue;
        const portal = {
          x: leftX,
          y: clamp(M.round(r.top + r.height * 0.5), minY, maxY),
          edge: 'left',
          surfaceId: leftWall?.id || 'wall:left-sidebar',
          key: shortId ? `bot:${shortId}` : rawAttr,
        };
        if (shortId) {
          terrainObj.portals.set(`bot:${shortId}`, portal);
          terrainObj.portals.set(shortId, portal);
        }
        if (rawAttr) {
          terrainObj.portals.set(`bot:${rawAttr}`, portal);
          terrainObj.portals.set(rawAttr, portal);
        }
        const titleEl = isFn(ent.querySelector)
          ? safeTry(() => ent.querySelector('[data-worktree-title-inline-rename]'))
          : null;
        const bName = String(titleEl?.textContent || '').trim();
        for (const [sid, m] of petMeta.entries()) {
          if (!m || !m.isResident) continue;
          const mId = stripBotIdPrefix(m.botId || sid);
          if ((shortId && mId === shortId) || (bName && m.botName === bName)) {
            terrainObj.portals.set(sid, portal);
            if (m.conv?.worktreeId) terrainObj.portals.set(m.conv.worktreeId, portal);
            if (m.conv?.projectId) terrainObj.portals.set(m.conv.projectId, portal);
          }
        }
      }
    }

    syncCanvasSize();
    let terrain = terrainPhysics.extractOrcaTerrain(doc, { width: vw, height: vh, dpr });
    enrichBotPortals(terrain);
    metrics.terrainRebuilds += 1;
    const interactionFxPool = createInteractionFxPool(96);
    const fxDrainScratch = [];
    const fxBoundsScratch = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    const scratchVisiblePets = [];
    const scratchPetViewPool = [];
    const scratchActiveHitboxIds = new Set();
    let cachedHourOfDay = new Date().getHours();
    let lastHourCheckMs = nowPerf();
    let cachedCrystalBoundsTerrain = null;
    let cachedCrystalBoundsVw = 0;
    let cachedCrystalBoundsVh = 0;
    let cachedCrystalBoundsObj = null;

    function getVisiblePetsZeroAlloc(outArr) {
      outArr.length = 0;
      if (isFn(controller.getInternalPetsMap)) {
        const pMap = controller.getInternalPetsMap();
        const computeY = isFn(controller.computePetViewY) ? controller.computePetViewY : null;
        let idx = 0;
        for (const p of pMap.values()) {
          if (!p.visible) continue;
          let view = scratchPetViewPool[idx];
          if (!view) {
            view = {};
            scratchPetViewPool[idx] = view;
          }
          idx += 1;
          view.sessionId = p.sessionId;
          view.agent = p.agent;
          view.species = p.species;
          view.model = p.model;
          view.projectKey = p.projectKey;
          view.portalKey = p.portalKey;
          view.isResident = Boolean(p.isResident);
          view.stage = p.stage;
          view.stageTime = p.stageTime;
          view.visible = p.visible;
          view.priority = p.priority;
          view.x = p.x;
          view.y = computeY ? computeY(p) : p.y;
          view.baseY = p.y;
          view.vx = p.vx;
          view.vy = p.vy;
          view.facing = p.facing;
          view.moveDir = p.moveDir;
          view.sidewaysWalk = p.sidewaysWalk;
          view.surfaceId = p.surfaceId;
          view.surfaceKind = p.surfaceKind;
          view.surfaceOrientation = p.surfaceOrientation;
          view.inJumpArc = p.inJumpArc;
          view.inDrop = p.inDrop;
          view.pose = p.pose;
          view.sym = p.sym;
          view.blinkStage = p.blinkStage;
          view.greenStar = p.greenStar;
          view.celebrating = p.celebrating;
          view.siren = p.siren;
          view.clipProgress = p.clipProgress;
          view.clipEdge = p.clipEdge;
          view.retireSubphase = p.retireSubphase;
          view.subagentCount = p.subagentCount;
          view.orbitingStars = p.subagentCount;
          view.affiliation = p.affiliation;
          view.focused = p.focused;
          view.reviewed = p.reviewed;
          view.greeting = p.greeting;
          view.cue = p.cue;
          view.dragging = Boolean(p.dragging);
          view.dragVx = p.dragVx || 0;
          view.dragVy = p.dragVy || 0;
          view.inTossFall = Boolean(p.inTossFall);
          view.stackBelowId = p.stackBelowId || null;
          view.stackAboveId = p.stackAboveId || null;
          view.stackBaseId = p.stackBaseId || null;
          view.stackIndex = p.stackIndex || 0;
          view.stackWaveElapsedSec = p.stackWaveElapsedSec ?? -1;
          view.inStackHop = Boolean(p.stackHop);
          view.passingState = p.passingState;
          view.animTransform = p.animTransform || null;
          outArr.push(view);
        }
        if (outArr.length > 1) {
          outArr.sort((a, b) => b.priority - a.priority);
        }
        return outArr;
      }
      const vis = controller.getVisiblePets();
      for (let i = 0; i < vis.length; i += 1) outArr.push(vis[i]);
      return outArr;
    }

    const absorbingSessionIds = new Set();
    const controller = lifecycleMod.createEcosystemController({
      terrainPhysics,
      terrain,
      seed: opts.seed != null ? opts.seed : 2026,
      maxVisiblePets: opts.maxVisiblePets,
      deferAutoReview: Boolean(opts.enableLiveBridge && bridgeMod),
      onPetRetired(meta) {
        if (!absorbingSessionIds.has(meta.sessionId)) {
          liveBridge?.markSessionRetired?.(meta.sessionId, meta.lastTurnKey);
        }
        trailPools.delete(meta.sessionId);
        crystalSprings.delete(meta.sessionId);
        petMeta.delete(meta.sessionId);
        behaviorBySession.delete(meta.sessionId);
        workingSinceSec.delete(meta.sessionId);
        lastWorkDurationBySession.delete(meta.sessionId);
        anchorsBySessionId.delete(meta.sessionId);
        anchorVersionBySessionId.delete(meta.sessionId);
        behaviorDirector?.removePet?.(meta.sessionId);
        bubbleManager?.removePet?.(meta.sessionId);
        removeHitbox(meta.sessionId);
        if (hoveredSessionId === meta.sessionId) {
          hoveredSessionId = null;
          hoverHighlightAlpha = 0;
          fadingHighlight = null;
          lastHoverHighlightAnchors = { sidebar: false, tab: false, pane: false };
          lastHoverBeamMeta = {
            sidebarBeamOriginPetId: null,
            parentRelayPetId: null,
            parentRelayIsBot: false,
            parentRelayChain: false,
            parentRelayAnchors: { sidebar: false, tab: false },
            workerDirectSessionAnchors: { sidebar: false, tab: false, pane: false },
            twoHopBotChain: false,
          };
          hideTooltip();
        }
        notifyActiveCountMaybe();
      },
      onStageChange(ev) {
        if (ev.to === 'completed_unread') {
          triggerCrystalSandBurst(ev.sessionId, 10);
          if (opts.bgHost && isFn(opts.bgHost.triggerLiftoffBurst)) {
            const p = controller.getPet(ev.sessionId);
            const nx = p ? clamp(p.x / M.max(1, vw), 0.1, 0.9) : 0.5;
            const ny = p ? clamp(p.y / M.max(1, vh), 0.1, 0.9) : 0.7;
            opts.bgHost.triggerLiftoffBurst(nx, ny);
          }
        }
      },
      onGreeting(ev) {
        if (!bubbleManager || !isFn(bubbleManager.triggerSocialBubble) || !ev?.petA) return;
        const pA = controller.getPet(ev.petA);
        if (!pA || !pA.visible) return;
        bubbleManager.triggerSocialBubble(
          buildBubblePetPayload(pA),
          {
            choreography: ev.choreography || (ev.affiliated ? 'warm_chat' : 'polite_nod'),
            affiliated: Boolean(ev.affiliated),
            peerId: ev.petB || '',
            role: 'A',
            holdSec: M.min(2.3, Number(ev.durationSec) || 2.0),
          },
          buildBubbleWorldCtx(),
          { ctx }
        );
      },
      onPassing(ev) {
        if (!ev) return;
        if (ev.kind === 'leap_over' && ev.blockerId && behaviorDirector) {
          const bPet = controller.getPet(ev.blockerId);
          if (bPet) {
            behaviorDirector.triggerInteraction(ev.blockerId, 'leaped_over', { species: bPet.species });
          }
        }
        if ((ev.kind === 'polite_pass' || ev.kind === 'yield_turn' || ev.kind === 'leap_over' || ev.kind === 'swoop_over') && ev.moverId && bubbleManager && isFn(bubbleManager.triggerSocialBubble)) {
          const mPet = controller.getPet(ev.moverId);
          if (mPet && mPet.visible) {
            bubbleManager.triggerSocialBubble(
              buildBubblePetPayload(mPet),
              {
                kind: ev.kind,
                affiliated: false,
                peerId: ev.blockerId || '',
                role: 'A',
                holdSec: 1.25,
              },
              buildBubbleWorldCtx(),
              { ctx }
            );
          }
        }
      },
    });

    function notifyActiveCountMaybe() {
      const count = controller.getPetCount();
      if (count !== lastActiveCount) {
        lastActiveCount = count;
        if (isFn(opts.onActiveCountChange)) {
          safeTry(() => opts.onActiveCountChange(count, { syntheticMode }));
        }
      }
    }

    function invalidateAnchors() {
      anchorEpoch += 1;
    }

    function resolveDemoLiveUiAnchors(meta) {
      const empty = { sidebar: null, tab: null, pane: null };
      if (!doc || !isFn(doc.querySelector)) return empty;
      const isVis = bridgeMod?.isElementVisiblyPainted;
      const inter = bridgeMod?.intersectRects;
      const checkVis = (el) => {
        if (!el) return null;
        if (isFn(isVis)) return isVis(el, win) || null;
        const r = safeTry(() => el.getBoundingClientRect?.());
        return r && r.width >= 8 && r.height >= 8 ? r : null;
      };
      const clip = (a, b) => (isFn(inter) ? inter(a, b) : a);

      let anchors =
        meta?.demoAnchorSpec && bridgeMod && isFn(bridgeMod.resolveHighlightAnchorsForConversation)
          ? bridgeMod.resolveHighlightAnchorsForConversation(meta.demoAnchorSpec, doc, win)
          : { sidebar: null, tab: null, pane: null };

      if (!meta?.bindLiveUiAnchors) return anchors;

      // Auto-bind to real mounted Orca sidebar row, active top tab, and visible chat pane for isolated verification
      if (!anchors.sidebar) {
        const scroller = safeTry(() => doc.querySelector('[data-worktree-sidebar]'));
        const leftCol = scroller || safeTry(() => doc.querySelector('[data-worktree-sidebar-container]')) || safeTry(() => doc.querySelector('[data-app-left-column]'));
        const scope = leftCol && isFn(leftCol.querySelector) ? leftCol : null;
        const rowEl = scope
          ? safeTry(() => scope.querySelector('[data-worktree-id] [data-worktree-card-surface]')) ||
            safeTry(() => scope.querySelector('[data-worktree-card-surface]')) ||
            safeTry(() => scope.querySelector('[data-worktree-id]'))
          : null;
        const r = checkVis(rowEl);
        if (r) {
          const clipR = scroller && isFn(scroller.getBoundingClientRect) ? safeTry(() => scroller.getBoundingClientRect()) : null;
          anchors = { ...anchors, sidebar: clipR ? clip(r, clipR) : r };
        }
      }
      if (!anchors.tab) {
        const tabEl =
          safeTry(() => doc.querySelector('[data-testid="sortable-tab"][data-active="true"]')) ||
          safeTry(() => doc.querySelector('[data-testid="sortable-tab"]'));
        const r = checkVis(tabEl);
        if (r) {
          const scroller = isFn(tabEl?.closest) ? safeTry(() => tabEl.closest('[data-tab-strip-scroller]')) : null;
          const clipR = scroller && isFn(scroller.getBoundingClientRect) ? safeTry(() => scroller.getBoundingClientRect()) : null;
          anchors = { ...anchors, tab: clipR ? clip(r, clipR) : r };
        }
      }
      if (!anchors.pane) {
        const overlays = safeTry(() => doc.querySelectorAll('[data-structured-agent-session-overlay-tab-id], [data-native-chat-root="true"]')) || [];
        for (let i = 0; i < overlays.length; i += 1) {
          const r = checkVis(overlays[i]);
          if (r && r.width > 40 && r.height > 40) {
            anchors = { ...anchors, pane: r };
            break;
          }
        }
      }
      return anchors;
    }

    function resolveAnchorsForPet(sessionId) {
      if (!sessionId) return { sidebar: null, tab: null, pane: null };
      if (anchorVersionBySessionId.get(sessionId) === anchorEpoch && anchorsBySessionId.has(sessionId)) {
        return anchorsBySessionId.get(sessionId);
      }
      const meta = petMeta.get(sessionId) || null;
      let anchors = { sidebar: null, tab: null, pane: null };
      if (meta?.conv && bridgeMod && isFn(bridgeMod.resolveHighlightAnchorsForConversation)) {
        anchors = bridgeMod.resolveHighlightAnchorsForConversation(meta.conv, doc, win);
      } else if (meta?.demoAnchorSpec || meta?.bindLiveUiAnchors) {
        anchors = resolveDemoLiveUiAnchors(meta);
      } else if (bridgeMod && isFn(bridgeMod.resolveHighlightAnchorsForConversation)) {
        const pObj = controller.getPet(sessionId);
        const isRes = Boolean(meta?.isResident || pObj?.isResident || pObj?.affiliation?.ownerKind === 'bot-resident');
        const hasLookupKey = Boolean(
          isRes ||
            meta?.worktreeId ||
            meta?.projectId ||
            meta?.tabId ||
            pObj?.tabKey ||
            pObj?.affiliation?.ownerKind === 'bot' ||
            pObj?.affiliation?.ownerKind === 'session'
        );
        if (hasLookupKey) {
          const synthConv = {
            sessionId: pObj?.sessionId || sessionId,
            paneKey: meta?.paneKey || pObj?.sessionId || sessionId,
            isResident: isRes,
            botId: meta?.botId || pObj?.affiliation?.ownerBot || pObj?.affiliation?.ownerId || (isRes ? sessionId : null),
            botName: meta?.botName || meta?.ownerName || pObj?.affiliation?.ownerName || null,
            projectName: meta?.projectName || '',
            projectId: meta?.projectId || null,
            worktreeId: meta?.worktreeId || null,
            tabId: meta?.tabId || pObj?.tabKey || null,
            sessionName: meta?.sessionName || meta?.label || '',
            label: meta?.label || '',
            surfaceKind: 'structured',
            affiliation: pObj?.affiliation
              ? {
                  ...pObj.affiliation,
                  ownerBotId: pObj.affiliation.ownerBot || pObj.affiliation.ownerBotId || pObj.affiliation.ownerId || meta?.botId || null,
                  ownerName: meta?.ownerName || pObj.affiliation.ownerName || null,
                }
              : isRes
              ? { ownerKind: 'bot-resident', ownerBotId: meta?.botId || sessionId, ownerName: meta?.botName || null }
              : null,
          };
          anchors = bridgeMod.resolveHighlightAnchorsForConversation(synthConv, doc, win);
        }
      }
      anchorsBySessionId.set(sessionId, anchors);
      anchorVersionBySessionId.set(sessionId, anchorEpoch);
      return anchors;
    }

    function warmAnchorsForActivePets() {
      if (disposed) return;
      const ids = controller.getActivePetIds();
      for (let i = 0; i < ids.length; i += 1) {
        resolveAnchorsForPet(ids[i]);
      }
    }

    let refreshComposerObserversFn = () => {};

    let terrainDirty = false;

    function rebuildTerrainNow(isComposerSync = false, rebuildOpts = null) {
      if (disposed) return terrain;
      const isScrollSync = Boolean(rebuildOpts && rebuildOpts.scrollSync);
      terrainDirty = false;
      syncCanvasSize();
      const beforePos = new Map();
      for (const p of controller.getAllPets()) {
        beforePos.set(p.sessionId, { x: p.x, y: p.y });
      }
      terrain = terrainPhysics.extractOrcaTerrain(doc, {
        width: vw,
        height: vh,
        dpr,
        scrollSync: isScrollSync,
      });
      enrichBotPortals(terrain);
      controller.setTerrain(terrain);
      // Carry crystal springs synchronously with any pet moved by dynamic boundary reconciliation!
      for (const p of controller.getAllPets()) {
        const prev = beforePos.get(p.sessionId);
        const sp = crystalSprings.get(p.sessionId);
        if (prev && sp) {
          const dx = p.x - prev.x;
          const dy = p.y - prev.y;
          if (M.abs(dx) > 0.5 || M.abs(dy) > 0.5) {
            const clamped = clampCrystalPointToViewportBounds(sp.x + dx, sp.y + dy, p);
            sp.x = clamped.x;
            sp.y = clamped.y;
          }
        }
      }
      // Stage 9 P2-5: Reposition active comic bubbles immediately on frame 0 when terrain/composer lifts
      if (bubbleManager && bubbleManager.hasActiveBubbles()) {
        const visPets = controller.getVisiblePets();
        const bPets = new Array(visPets.length);
        for (let i = 0; i < visPets.length; i += 1) {
          bPets[i] = buildBubblePetPayload(visPets[i]);
        }
        bubbleManager.step(bPets, buildBubbleWorldCtx(), 0);
      }
      metrics.terrainRebuilds += 1;
      if (isComposerSync) metrics.composerTerrainSyncs += 1;
      // P1-3: Scrolling never remounts composer nodes; skip heavy observer/anchor scans on 36ms scroll ticks
      // (trailing 150ms settle rebuild still refreshes composer observers & highlight anchors once scroll stops)
      if (!isScrollSync) {
        refreshComposerObserversFn();
        invalidateAnchors();
        warmAnchorsForActivePets();
      }
      lastSceneKey = '';
      forceFullClear = true;
      if (!isSleeping() && controller.getPetCount() > 0) renderFrame(clockMs, true);
      return terrain;
    }

    function hasAnyPetOnComposer() {
      if (isFn(controller.getInternalPetsMap)) {
        for (const p of controller.getInternalPetsMap().values()) {
          if (p.visible && p.surfaceId && String(p.surfaceId).includes('composer')) return true;
        }
        return false;
      }
      const pets = controller.getVisiblePets();
      for (let i = 0; i < pets.length; i += 1) {
        const sid = String(pets[i]?.surfaceId || '');
        if (sid.includes('composer')) return true;
      }
      return false;
    }

    function scheduleTerrainRebuild() {
      if (disposed) return;
      if (controller.getPetCount() === 0 && !syntheticMode) {
        terrainDirty = true;
        return;
      }
      terrainDebounceId = clrT(terrainDebounceId);
      terrainDebounceId = setT(() => {
        terrainDebounceId = 0;
        if (!disposed) rebuildTerrainNow(false);
      }, TERRAIN_DEBOUNCE_MS);
    }

    function isSameOrAncestorNode(ancestor, node) {
      if (!ancestor || !node) return false;
      if (ancestor === node) return true;
      if (isFn(ancestor.contains)) {
        try { return ancestor.contains(node); } catch {}
      }
      let cur = node.parentElement || node.parentNode || null;
      let hops = 0;
      while (cur && hops < 16) {
        if (cur === ancestor) return true;
        cur = cur.parentElement || cur.parentNode || null;
        hops += 1;
      }
      return false;
    }

    function hasPetOnMatchingScrollableDivider(scrollTarget = null) {
      if (!terrain || !terrain.surfaceById) return false;
      const targetKey = scrollTarget && terrain.scrollKeyByEl ? terrain.scrollKeyByEl.get(scrollTarget) || null : null;
      const pets = isFn(controller.getInternalPetsMap)
        ? controller.getInternalPetsMap().values()
        : controller.getVisiblePets();
      for (const p of pets) {
        if (!p || !p.visible || p.inJumpArc || p.inDrop || !p.surfaceId) continue;
        const surf = terrain.surfaceById.get(p.surfaceId);
        if (!surf || surf.kind !== 'floor' || surf.role !== 'uiDivider' || !surf.scrollKey) continue;
        if (!scrollTarget) return true;
        if (targetKey && targetKey === surf.scrollKey) return true;
        const containerEl = terrain.scrollContainerByKey ? terrain.scrollContainerByKey.get(surf.scrollKey) : null;
        if (containerEl && isSameOrAncestorNode(scrollTarget, containerEl)) return true;
        if (!containerEl && isFn(scrollTarget.getAttribute)) {
          const sk = surf.scrollKey;
          if (sk.startsWith('id:') && String(scrollTarget.getAttribute('id') || '').trim() === sk.slice(3)) return true;
          const colonIdx = sk.indexOf(':');
          if (colonIdx > 0 && isFn(scrollTarget.hasAttribute) && scrollTarget.hasAttribute(sk.slice(0, colonIdx))) {
            return true;
          }
        }
      }
      return false;
    }

    function runScrollTerrainSync() {
      scrollTerrainTimerId = 0;
      scrollTerrainRafId = 0;
      if (disposed) return;
      lastScrollSyncMs = nowPerf();
      metrics.scrollTerrainSyncs += 1;
      rebuildTerrainNow(false, { scrollSync: true });
    }

    function scheduleScrollTerrainSync(scrollTarget = null, preMatchedPet = null, isPortalScroller = false) {
      if (disposed) return;
      if (controller.getPetCount() === 0 && !syntheticMode) {
        terrainDirty = true;
        return;
      }
      const matchesPet = preMatchedPet !== null ? preMatchedPet : hasPetOnMatchingScrollableDivider(scrollTarget);
      // P1-3: Scrolling an unrelated container that matches neither a perched pet's scrollKey nor a portal scroller does ZERO terrain rebuilds!
      if (!matchesPet && !isPortalScroller) return;
      // Schedule a trailing settle rebuild so the final resting scroll offset / sidebar portal anchors are guaranteed synced
      scheduleTerrainRebuild();
      // RC-14 / P1-3: Only run leading/rAF-paced 36ms scroll sync when the scrolling target corresponds to an active perched pet's scrollKey!
      if (!matchesPet) return;
      if (scrollTerrainTimerId || scrollTerrainRafId) return;
      const elapsed = nowPerf() - lastScrollSyncMs;
      if (elapsed >= SCROLL_DIVIDER_SYNC_MS) {
        if (isFn(win?.requestAnimationFrame) && !doc.hidden && doc.visibilityState !== 'hidden') {
          scrollTerrainRafId = reqAF(() => runScrollTerrainSync());
        } else {
          scrollTerrainTimerId = setT(() => runScrollTerrainSync(), 0);
        }
      } else {
        const waitMs = M.max(16, M.round(SCROLL_DIVIDER_SYNC_MS - elapsed));
        scrollTerrainTimerId = setT(() => runScrollTerrainSync(), waitMs);
      }
    }

    function scheduleFastTerrainRebuild(force = false) {
      if (disposed) return;
      if (!force && controller.getPetCount() === 0 && !syntheticMode) {
        terrainDirty = true;
        return;
      }
      if (fastTerrainTimerId) return;
      const delayMs = !force && isTypingYieldActive(nowPerf()) && !hasAnyPetOnComposer() ? TERRAIN_DEBOUNCE_MS : COMPOSER_RESIZE_SYNC_MS;
      fastTerrainTimerId = setT(() => {
        fastTerrainTimerId = 0;
        if (!disposed) rebuildTerrainNow(true);
      }, delayMs);
    }

    // --- Sleep / Freeze Guard ---
    function getSleepReasons() {
      const reasons = [];
      if (disposed) reasons.push('disposed');
      if (doc.hidden || doc.visibilityState === 'hidden') reasons.push('hidden');
      if (!windowActive) reasons.push('blur');
      if (modalOpen) reasons.push('modal');
      if (wheelFrozen) reasons.push('wheel');
      if (reducedMotion) reasons.push('reduced_motion');
      if (reduceVisualEffects) reasons.push('reduce_visual_effects');
      if (opts.dockMode === 'collapsed') reasons.push('collapsed');
      if (opts.dockMode !== 'ecosystem' && !syntheticMode) reasons.push('legacy_dock_mode');
      if (controller.getPetCount() === 0) reasons.push('no_pets');
      if (opts.perfMode === 'eco' && reasons.length === 0) {
        const pets = controller.getVisiblePets();
        const anyMoving = pets.some(
          (p) =>
            p.stage === 'working' ||
            p.stage === 'attention' ||
            p.stage === 'spawning' ||
            p.stage === 'homing' ||
            p.stage === 'retiring' ||
            p.celebrating ||
            M.hypot(p.vx, p.vy) > 1
        );
        if (
          !anyMoving &&
          !hoveredSessionId &&
          !(fadingHighlight && fadingHighlight.alpha > 0.01) &&
          !hasAnyActiveTrail() &&
          !(bubbleManager && bubbleManager.hasActiveBubbles())
        ) {
          reasons.push('eco_idle');
        }
      }
      return reasons;
    }

    function hasAnyActiveTrail() {
      for (const pool of trailPools.values()) {
        if (pool && pool.activeCount() > 0) return true;
      }
      return false;
    }

    function isSceneCalmResting() {
      if (hoveredSessionId) return false;
      if (dragState && dragState.active) return false;
      if (fadingHighlight && fadingHighlight.alpha > 0.01) return false;
      if (hasAnyActiveTrail()) return false;
      if (interactionFxPool.activeCount() > 0) return false;
      if (bubbleManager && bubbleManager.hasActiveBubbles()) return false;
      const iter = isFn(controller.getInternalPetsMap) ? controller.getInternalPetsMap().values() : controller.getVisiblePets();
      for (const p of iter) {
        if (!p.visible) continue;
        if (
          p.stage === 'working' ||
          p.stage === 'attention' ||
          p.stage === 'spawning' ||
          p.stage === 'homing' ||
          p.stage === 'retiring' ||
          p.celebrating ||
          p.inJumpArc ||
          p.inDrop ||
          p.dragging ||
          p.inTossFall ||
          Boolean(p.passingState) ||
          Boolean(p.greeting) ||
          (p.stackWaveElapsedSec != null && p.stackWaveElapsedSec >= 0) ||
          M.hypot(p.vx, p.vy) > 0.5
        ) {
          return false;
        }
      }
      return true;
    }

    function isTypingYieldActive(perfNow) {
      const t = Number.isFinite(perfNow) ? perfNow : nowPerf();
      return t < typingYieldUntilMs;
    }

    function isInteractiveBurstActive() {
      if (dragState && dragState.active) return true;
      if (hoveredSessionId) return true;
      if (fadingHighlight && fadingHighlight.alpha > 0.01) return true;
      if (interactionFxPool.activeCount() > 0) return true;
      const iter = isFn(controller.getInternalPetsMap) ? controller.getInternalPetsMap().values() : controller.getVisiblePets();
      for (const p of iter) {
        if (!p.visible) continue;
        if (
          p.dragging ||
          p.inTossFall ||
          p.inJumpArc ||
          Boolean(p.passingState) ||
          Boolean(p.greeting) ||
          (p.stackWaveElapsedSec != null && p.stackWaveElapsedSec >= 0)
        ) {
          return true;
        }
      }
      return false;
    }

    function isSleeping() {
      return getSleepReasons().length > 0;
    }

    function stopLoop() {
      rafId = caf(rafId);
      calmTimerId = clrT(calmTimerId);
    }

    function pauseManual() {
      manualPaused = true;
      stopLoop();
    }

    function resumeManual() {
      manualPaused = false;
      syncLoopState();
    }

    function startLoop() {
      if (rafId || calmTimerId || manualPaused || isSleeping() || !opts.autoStart) return;
      lastFrameMs = nowPerf();
      const scheduleNext = (tickFn, now) => {
        if (isSleeping() || manualPaused) return;
        const interactive = isInteractiveBurstActive();
        if (interactive) {
          rafId = reqAF(tickFn);
          return;
        }
        const delayMs =
          opts.perfMode === 'balanced' && isSceneCalmResting()
            ? CALM_REST_GAP_MS
            : isTypingYieldActive(now)
            ? TYPING_YIELD_GAP_MS
            : ACTIVE_MIN_GAP_MS;
        calmTimerId = setT(() => {
          calmTimerId = 0;
          if (!isSleeping() && !manualPaused) {
            rafId = reqAF(tickFn);
          }
        }, delayMs);
      };

      const tick = (ts) => {
        rafId = 0;
        if (isSleeping() || manualPaused) return;
        metrics.rafCalls += 1;
        const now = typeof ts === 'number' && Number.isFinite(ts) ? ts : nowPerf();
        const dtSec = clamp((now - lastFrameMs) / 1000, 0, 0.12);
        lastFrameMs = now;
        clockMs += dtSec * 1000;

        const interactive = isInteractiveBurstActive();
        const typingYield = !interactive && isTypingYieldActive(now);
        const stepUnit = interactive ? INTERACTIVE_STEP_SEC : PHYSICS_STEP_SEC;
        const minGap = interactive
          ? INTERACTIVE_MIN_GAP_MS
          : typingYield
          ? TYPING_YIELD_GAP_MS
          : ACTIVE_MIN_GAP_MS;

        simAccumSec += dtSec;
        let stepped = false;
        while (simAccumSec >= stepUnit) {
          stepSimulationInternal(stepUnit);
          simAccumSec -= stepUnit;
          stepped = true;
        }

        if ((stepped || interactive) && (lastDrawPerfMs < 0 || now - lastDrawPerfMs >= minGap)) {
          lastDrawPerfMs = now;
          renderFrame(clockMs, false);
        }

        scheduleNext(tick, now);
      };
      rafId = reqAF(tick);
    }

    function syncLoopState() {
      if (manualPaused || isSleeping()) {
        stopLoop();
        if (controller.getPetCount() === 0 && ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          lastSceneKey = '';
        }
      } else if (opts.autoStart) {
        if (terrainDirty) rebuildTerrainNow(false);
        startLoop();
      }
    }

    // --- Live Orca Bridge Integration ---
    function syncFromBridgeConversations(convs, bridgeMeta = null) {
      if (disposed || syntheticMode) return;
      const seenIds = new Set();
      const absorbedSet = new Set();
      if (Array.isArray(bridgeMeta?.absorbedPaneKeys)) {
        for (let ai = 0; ai < bridgeMeta.absorbedPaneKeys.length; ai += 1) {
          if (bridgeMeta.absorbedPaneKeys[ai]) absorbedSet.add(bridgeMeta.absorbedPaneKeys[ai]);
        }
      }
      for (let i = 0; i < convs.length; i += 1) {
        const c = convs[i];
        if (!c || !c.paneKey) continue;
        seenIds.add(c.paneKey);
        if (c.isResident && Array.isArray(c.directPaneKeys)) {
          for (let di = 0; di < c.directPaneKeys.length; di += 1) {
            if (c.directPaneKeys[di]) absorbedSet.add(c.directPaneKeys[di]);
          }
        }

        petMeta.set(c.paneKey, {
          label: c.label || c.agentType,
          projectName: c.projectName || 'Workspace',
          projectId: c.projectId || null,
          worktreeId: c.worktreeId || null,
          worktreeName: c.worktreeName || '',
          tabId: c.tabId || null,
          paneKey: c.paneKey,
          projectColor: c.projectColor || null,
          ownerName: c.affiliation?.ownerName || null,
          agentType: c.agentType || c.species,
          isResident: Boolean(c.isResident),
          botId: c.botId || null,
          botName: c.botName || null,
          activeBotSessions: Array.isArray(c.activeBotSessions) ? c.activeBotSessions : [],
          phaseInfo: c.phaseInfo || { phase: 'idle', subPhase: 'idle' },
          activityDetail: c.activityDetail || null,
          taskSummary: c.taskSummary || '',
          sessionName: c.sessionName || '',
          turnTaskSummary: c.turnTaskSummary || '',
          recentTools: Array.isArray(c.recentTools) ? c.recentTools : [],
          conv: c,
        });

        const phase = c.phaseInfo?.phase || 'idle';
        const subPhase = c.phaseInfo?.subPhase || 'idle';
        let status = c.isResident ? 'roaming' : 'idle';
        // R7 P2-3: Keep workingMode='monitoring' in 'working' stage (never retire while actively monitoring)
        if (phase === 'working') status = 'working';
        else if (phase === 'attention') status = subPhase === 'error' ? 'error' : subPhase;
        else if (phase === 'completed') status = c.isResident ? 'roaming' : (c.reviewed ? 'reviewed' : 'completed');

        const rawAff = c.affiliation || {};
        const rawAffParent = rawAff.parentSessionId ? String(rawAff.parentSessionId).trim() : null;
        const rawAffOwnerId = rawAff.ownerId ? String(rawAff.ownerId).trim() : null;
        const rawAffBot = rawAff.ownerBotId || rawAff.ownerBot ? String(rawAff.ownerBotId || rawAff.ownerBot).trim() : null;
        const hasBotAff = Boolean(rawAffBot || /^bot:/i.test(rawAffParent || '') || /^bot:/i.test(rawAffOwnerId || ''));
        const effOwnerKind =
          c.isResident || rawAff.ownerKind === 'bot-resident'
            ? 'bot-resident'
            : rawAff.ownerKind === 'bot' || hasBotAff
            ? 'bot'
            : rawAff.ownerKind === 'session' || rawAffParent
            ? 'session'
            : 'user';
        const effOwnerBot =
          rawAffBot ||
          (effOwnerKind === 'bot' && /^bot:/i.test(rawAffParent || '')
            ? rawAffParent.slice(4)
            : effOwnerKind === 'bot' && /^bot:/i.test(rawAffOwnerId || '')
            ? rawAffOwnerId.slice(4)
            : null);

        controller.upsertSession({
          sessionId: c.paneKey,
          agent: c.agentType,
          species: c.species,
          model: c.model || '',
          projectKey: c.worktreeId || c.projectId || '__default__',
          tabKey: c.tabId || null,
          status,
          isResident: Boolean(c.isResident),
          reviewed: !c.isResident && phase === 'completed' ? Boolean(c.reviewed) : undefined,
          turnKey: c.phaseInfo?.turnKey ?? null,
          activityKind: phase === 'working' ? (c.activityDetail?.actionKind || subPhase) : undefined,
          attentionKind: phase === 'attention' ? subPhase : undefined,
          subagentCount: c.activeSubagentCount || 0,
          focused: Boolean(c.focused),
          ownerKind: effOwnerKind,
          ownerId: rawAffOwnerId || rawAffParent || (effOwnerBot ? `bot:${effOwnerBot}` : null),
          ownerBot: effOwnerBot,
          ownerBotId: effOwnerBot,
          ownerName: rawAff.ownerName || null,
          parentSessionId: rawAffParent || (effOwnerKind === 'bot' && effOwnerBot ? `bot:${effOwnerBot}` : null),
          groupId: rawAff.groupId || null,
        });
      }

      // Immediately purge direct Bot chats absorbed into bot:<id> (0 homing ghost!);
      // gently home regular pets whose conversation closed.
      let purgedAbsorbed = false;
      for (const id of [...controller.getActivePetIds()]) {
        if (!seenIds.has(id)) {
          if (absorbedSet.has(id)) {
            absorbingSessionIds.add(id);
            controller.removeSession(id, { immediate: true });
            absorbingSessionIds.delete(id);
            purgedAbsorbed = true;
          } else {
            const p = controller.getPet(id);
            if (p && p.stage !== 'homing' && p.stage !== 'retiring') {
              controller.removeSession(id);
            }
          }
        }
      }
      if (purgedAbsorbed) {
        forceFullClear = true;
        prevDirtyRects = [];
      }

      notifyActiveCountMaybe();
      warmAnchorsForActivePets();
      syncLoopState();
      if (!isSleeping() && (controller.getPetCount() > 0 || purgedAbsorbed)) {
        renderFrame(clockMs, true);
      }
    }

    let liveBridge = null;
    if (opts.enableLiveBridge && bridgeMod && isFn(bridgeMod.createLiveOrcaBridge)) {
      liveBridge = bridgeMod.createLiveOrcaBridge({
        window: win,
        document: doc,
        store: opts.store || null,
        botsTimeoutMs: opts.botsTimeoutMs,
        onChange: (convs, meta) => syncFromBridgeConversations(convs, meta),
        onReviewed: (paneKey) => {
          if (!disposed && !syntheticMode) {
            controller.markSessionReviewed(paneKey);
          }
        },
        onManuallyUnread: (paneKey) => {
          if (!disposed && !syntheticMode) {
            controller.markSessionUnread(paneKey, 'manual_unread');
            syncLoopState();
            if (!isSleeping()) renderFrame(clockMs, true);
          }
        },
        onLayoutContextChange: () => {
          if (!disposed) {
            refreshComposerObserversFn();
            invalidateAnchors();
            scheduleFastTerrainRebuild();
          }
        },
        onWindowActive: (active) => {
          windowActive = Boolean(active);
          if (!windowActive) cancelActiveDragSafe();
          syncLoopState();
        },
      });
    }

    // --- Tooltip Builder (ZERO innerHTML, ZERO per-frame DOM rebuild/layout thrash — P1-1, P2-1, P2-4) ---
    function hideTooltip() {
      if (!tooltipVisible && !tooltipSig) return;
      tooltipVisible = false;
      tooltipSig = '';
      tooltipLastX = -9999;
      tooltipLastY = -9999;
      tooltipEl.style.display = 'none';
      tooltipEl.replaceChildren();
    }

    function resolveClickActionForPet(pet, meta) {
      const hasLiveConv = Boolean(liveBridge && meta && meta.conv);
      if (hasLiveConv && (!pet.focused || (pet.stage !== 'post_review_roaming' && pet.stage !== 'post_review_resting'))) {
        return 'jump';
      }
      if (pet.stage === 'post_review_roaming' || pet.stage === 'post_review_resting') {
        return 'pet';
      }
      return hasLiveConv ? 'jump' : 'pet';
    }

    function resolveEffectiveBehaviorForPet(pet, meta) {
      if (!pet) return null;
      if (meta && meta.forcedPose) {
        return {
          pose: meta.forcedPose,
          basePose: basePoseName(meta.forcedPose),
          sym: meta.forcedSym !== undefined ? meta.forcedSym : (pet.sym || ''),
          emotionBadge: meta.forcedEmotionBadge || 'focus',
          speechBubbleEmoji: meta.forcedEmoji || '',
          rigOpts: meta.forcedRigOpts || {},
          microMotion: meta.forcedMicroMotion || null,
        };
      }
      const dir = behaviorBySession.get(pet.sessionId) || null;
      const speed = M.hypot(pet.vx || 0, pet.vy || 0);
      const finalizeBehavior = (res) => {
        if (!res || pet.species !== 'pi') return res;
        if (!behaviorDirectorMod || !isFn(behaviorDirectorMod.sanitizePiPoseForSurface)) return res;
        const sk = pet.surfaceKind;
        if (sk !== 'air' && sk !== 'floor' && sk !== 'stack') return res;
        const safe = behaviorDirectorMod.sanitizePiPoseForSurface(res.pose, sk, {
          dragging: Boolean(pet.dragging),
          nearLedgeEdge: Boolean(res.beatKind === 'edge_dangle'),
          isMoving: speed > 12,
        });
        if (safe === res.pose) return res;
        return {
          ...res,
          pose: safe,
          basePose: basePoseName(safe),
        };
      };

      // Stage 8: Dragged, toss-falling, or actively passing pets use their exact FSM expressive pose!
      if (pet.dragging) {
        return finalizeBehavior({
          pose: 'dangle',
          basePose: 'dangle',
          sym: pet.sym || '',
          emotionBadge: 'playful',
          speechBubbleEmoji: '',
          rigOpts: {},
          microMotion: null,
        });
      }
      if (pet.inTossFall) {
        const tossPose = pet.pose || (pet.vy < -20 ? 'spinHop' : pet.species === 'pi' ? 'idle:hover' : 'dangle');
        return finalizeBehavior({
          pose: tossPose,
          basePose: basePoseName(tossPose),
          sym: pet.sym || '',
          emotionBadge: 'playful',
          speechBubbleEmoji: '',
          rigOpts: {},
          microMotion: null,
        });
      }
      if (pet.passingState && (pet.passingState.mode === 'polite_pass_yield' || pet.passingState.mode === 'polite_pass_go')) {
        const pPose = pet.pose || (pet.passingState.mode === 'polite_pass_yield' ? 'lookNod' : 'walk');
        return finalizeBehavior({
          pose: pPose,
          basePose: basePoseName(pPose),
          sym: '',
          emotionBadge: 'friendly',
          speechBubbleEmoji: '',
          rigOpts: {},
          microMotion: null,
        });
      }
      if (pet.cue && (pet.cue.kind === 'stack_cushion' || pet.cue.kind === 'stack_land' || pet.cue.kind === 'stack_wave_hop' || pet.cue.kind === 'toss_land' || pet.cue.kind === 'leaped_over')) {
        return finalizeBehavior({
          pose: pet.cue.pose || 'happy',
          basePose: basePoseName(pet.cue.pose || 'happy'),
          sym: pet.cue.sym || '',
          emotionBadge: 'playful',
          speechBubbleEmoji: '',
          rigOpts: {},
          microMotion: null,
        });
      }
      // Only override behaviorDirector poses when the pet is ACTUALLY moving (NEVER lock stationary wall-perched pets to walk!)
      const isLocomoting =
        pet.inJumpArc ||
        pet.inDrop ||
        pet.stage === 'spawning' ||
        pet.stage === 'homing' ||
        (pet.stage === 'retiring' && pet.retireSubphase === 'sliding') ||
        speed > 12;

      if (!dir) {
        const fallbackPose = pet.pose || (pet.species === 'pi' ? (pet.surfaceKind === 'air' ? 'idle:hover' : 'idle:crest') : 'idle');
        return finalizeBehavior({
          pose: fallbackPose,
          basePose: basePoseName(fallbackPose),
          sym: pet.sym || '',
          emotionBadge: '',
          speechBubbleEmoji: '',
          rigOpts: {},
          microMotion: null,
        });
      }

      if (isLocomoting && dir.beatKind !== 'interaction_pet') {
        const moveFallback = pet.species === 'pi' ? (pet.surfaceKind === 'air' ? 'idle:hover' : 'walk') : 'walk';
        const movePose = pet.pose || moveFallback;
        return finalizeBehavior({
          ...dir,
          pose: movePose,
          basePose: basePoseName(movePose),
          sym: pet.sym || '',
          microMotion: null,
        });
      }

      if (
        pet.stage === 'post_review_resting' &&
        pet.species === 'pi' &&
        (pet.surfaceKind === 'floor' || pet.surfaceKind === 'stack') &&
        !isLocomoting &&
        !pet.route &&
        dir.pose === 'idle:hover'
      ) {
        const perchedPose = pet.pose && pet.pose !== 'idle:hover' ? pet.pose : 'loaf';
        return finalizeBehavior({
          ...dir,
          pose: perchedPose,
          basePose: basePoseName(perchedPose),
          sym: perchedPose === 'sleep' ? 'z1' : dir.sym,
        });
      }

      if (pet.stage === 'completed_unread' && pet.greenStar && !pet.celebrating) {
        // R7 P2-4: Allow behaviorDirector's multi-beat grand celebration (cheerSticks -> spinHop -> signaturePower)
        // to complete cleanly before settling into calm unread pose!
        const inActiveCelebrationBeat =
          typeof dir.beatKind === 'string' &&
          (dir.beatKind.startsWith('celebration_grand_') || dir.beatKind === 'celebration_quick') &&
          dir.beatRemainingSec > 0;
        if (!inActiveCelebrationBeat) {
          const defaultCalm = pet.species === 'pi' && pet.surfaceKind === 'air' ? 'idle:hover' : 'idle:crystal';
          return finalizeBehavior({
            ...dir,
            pose: dir.beatKind === 'completion_unread_calm' ? dir.pose : defaultCalm,
            basePose: 'idle',
            sym: '',
          });
        }
      }

      return finalizeBehavior(dir);
    }

    function renderTooltipForPet(pet, screenX, screenY, forcePos = false) {
      if (!pet) {
        hideTooltip();
        return;
      }
      const light = isLightTheme(opts.theme);
      const spMeta = SPECIES_DISPLAY[pet.species] || SPECIES_DISPLAY.clawd;
      const meta = petMeta.get(pet.sessionId) || {};
      const fam = insignia.resolveModelFamily(pet.model, pet.agent);
      const accentColor = fam.palette?.primary || spMeta.accent;
      const effBehavior = resolveEffectiveBehaviorForPet(pet, meta);

      // P2-1 + R7 P2-5: Append localized Chinese sub-phase; prefer specific detail actionKind over generic 'waiting'
      const stageCn = STAGE_LABEL_CN[pet.stage] || pet.stage;
      let subPhaseCn = '';
      if (pet.stage === 'working' || pet.stage === 'attention') {
        const phaseSub = String(meta.phaseInfo?.subPhase || '').trim().toLowerCase();
        const detailKind = String(meta.activityDetail?.actionKind || '').trim().toLowerCase();
        const rawSub =
          pet.stage === 'attention' && detailKind && SUBPHASE_LABEL_CN[detailKind]
            ? detailKind
            : phaseSub && phaseSub !== 'waiting' && SUBPHASE_LABEL_CN[phaseSub]
              ? phaseSub
              : detailKind && SUBPHASE_LABEL_CN[detailKind]
                ? detailKind
                : phaseSub;
        if (rawSub && SUBPHASE_LABEL_CN[rawSub]) {
          subPhaseCn = SUBPHASE_LABEL_CN[rawSub];
        }
      }

      // R17 P1-1: Defense-in-depth tooltip credential/email redaction before DOM textContent render
      const redactTooltipText = (raw) => {
        if (typeof raw !== 'string' || !raw) return '';
        if (isFn(comicBubblesMod?.redactSecrets)) return comicBubblesMod.redactSecrets(raw);
        if (isFn(bridgeMod?.sanitizeTargetText)) return bridgeMod.sanitizeTargetText(raw, 180);
        return raw;
      };

      // Stage 3: Pre-warmed task summary, live concrete operation detail & mascot action mood chip
      const actDetail = meta.activityDetail || null;
      const actKind = actDetail?.actionKind || '';
      const actVerbCn = actDetail?.actionLabelCn || '';
      const actTarget = redactTooltipText(actDetail?.actionTarget || '');
      const slashCmd = actDetail?.slashCommand || '';
      const recentTools = Array.isArray(meta.recentTools) ? meta.recentTools : [];
      const prevStep = recentTools.length > 1 ? recentTools[recentTools.length - 2] : null;
      const prevStepRaw = prevStep
        ? `${prevStep.actionLabelCn || ''}${prevStep.actionTarget ? ` ${prevStep.actionTarget}` : ''}`.trim()
        : '';
      const prevStepText = redactTooltipText(prevStepRaw);

      const projLabel = meta.projectName || pet.projectKey || 'Workspace';
      // Stage 11: Clean short model name (strips router prefixes like magpie/remote-magpie/auto/)
      const rawShortModel = isFn(insignia.formatShortModelName)
        ? insignia.formatShortModelName(pet.model, fam.shortBadge)
        : (pet.model || fam.shortBadge);
      const shortModel = redactTooltipText(rawShortModel) || fam.shortBadge;

      // Stage 11: Explicit Conversation / Session Name ("会话:") & Current-Turn Task Summary ("任务:")
      const sessionName = meta.sessionName ? redactTooltipText(meta.sessionName) : '';
      let turnTaskSummary = '';
      if (meta.turnTaskSummary && meta.turnTaskSummary !== projLabel && meta.turnTaskSummary !== pet.agent) {
        turnTaskSummary = redactTooltipText(meta.turnTaskSummary);
      }

      // R7 P1-2 + R17 P1-1: Never bypass extractTaskSummary with unsanitized meta.label and always redact tooltip fields
      let taskSummary = '';
      if (meta.taskSummary && meta.taskSummary !== projLabel && meta.taskSummary !== pet.agent) {
        taskSummary = redactTooltipText(meta.taskSummary);
      } else if (!meta.conv && meta.label && meta.label !== pet.agent && meta.label !== projLabel) {
        const cleaned = isFn(bridgeMod?.cleanCandidateTitle) ? bridgeMod.cleanCandidateTitle(meta.label) : meta.label;
        taskSummary = cleaned
          ? redactTooltipText(isFn(bridgeMod?.sanitizeTargetText) ? bridgeMod.sanitizeTargetText(cleaned, 48) : cleaned)
          : '';
      }

      let displayTaskSummary = turnTaskSummary || taskSummary;
      if (
        sessionName &&
        !turnTaskSummary &&
        displayTaskSummary === sessionName &&
        meta.conv &&
        pet.stage !== 'working' &&
        pet.stage !== 'attention'
      ) {
        displayTaskSummary = '';
      }

      const poseBase = effBehavior ? basePoseName(effBehavior.pose) : basePoseName(pet.pose);
      const poseCn = POSE_ACTION_CN[poseBase] || '专注工作中';
      const poseEmoji = effBehavior?.speechBubbleEmoji || '';
      const moodChipText = poseEmoji ? `${poseEmoji} ${poseCn}` : poseCn;

      const isResidentBot = Boolean(meta.isResident || pet.isResident);
      const botActiveList = isResidentBot && Array.isArray(meta.activeBotSessions) ? meta.activeBotSessions : [];
      const botDisplayName = meta.botName || meta.projectName || spMeta.cn;
      const botModelsSig = botActiveList.map((s) => `${s.sessionId || ''}:${s.model || ''}`).join(',');

      // Stage 10 R16 P2-2: Stack tier badge pill & discoverability hints
      const isInStack = Boolean((pet.stackIndex || 0) > 0 || pet.stackAboveId || pet.stackBelowId);
      const stackChain = isInStack && isFn(controller.getStackChain) ? controller.getStackChain(pet.sessionId) : [];
      const stackLen = stackChain.length >= 2 ? stackChain.length : 0;
      const stackTierIdx = stackLen >= 2 ? stackChain.indexOf(pet.sessionId) : -1;
      const stackBadgeText = stackLen >= 2 && stackTierIdx >= 0 ? `叠叠乐 · 第 ${stackTierIdx + 1}/${stackLen} 层` : '';

      const clickAction = resolveClickActionForPet(pet, meta);
      const baseClickHint = isResidentBot
        ? botActiveList.length > 0
          ? '单击直达当前运行中的 Bot 对话 · 双击摸头互动'
          : '单击打开 Bot 主对话 · 双击摸头互动'
        : clickAction === 'jump' || pet.stage === 'working' || pet.stage === 'attention' || pet.stage === 'completed_unread'
          ? '单击直达该会话标签页'
          : '单击摸头互动 · 唤起背景波纹';
      const clickHint = stackBadgeText
        ? `${baseClickHint} · 可拖拽拆层 · 双击全塔波浪跳`
        : `${baseClickHint} · 可拖拽抛投/叠叠乐`;

      const aff = pet.affiliation;
      const affKey = aff ? `${aff.ownerKind || ''}:${meta.ownerName || aff.ownerBot || aff.parentSessionId || aff.ownerId || ''}` : '';
      const sig = `${pet.sessionId}|${isResidentBot ? 1 : 0}|${botDisplayName}|${botModelsSig}|${pet.stage}|${subPhaseCn}|${shortModel}|${fam.id}|${pet.subagentCount}|${projLabel}|${sessionName}|${displayTaskSummary}|${actKind}|${actVerbCn}|${actTarget}|${slashCmd}|${prevStepText}|${moodChipText}|${stackBadgeText}|${affKey}|${clickHint}|${opts.theme}`;

      let needPosition = forcePos;
      if (!tooltipVisible || sig !== tooltipSig) {
        tooltipEl.style.background = light ? 'rgba(250, 252, 255, 0.96)' : 'rgba(13, 15, 23, 0.96)';
        tooltipEl.style.color = light ? '#0F172A' : '#F1F5F9';
        tooltipEl.style.border = `1px solid ${hexToRgba(accentColor, light ? 0.42 : 0.50)}`;
        tooltipEl.style.boxShadow = light
          ? '0 10px 28px rgba(15, 23, 42, 0.16), inset 0 1px 0 rgba(255,255,255,0.9)'
          : '0 12px 34px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255,255,255,0.08)';

        const frag = doc.createDocumentFragment();

        // Header row: Resident Bot ("Bot · <name>") OR Regular Species + Agent + Clean Overflow-Proof Model Pill
        const hdr = doc.createElement('div');
        hdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;min-width:0;max-width:100%;';

        const titleWrap = doc.createElement('div');
        titleWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:12.5px;white-space:nowrap;flex-shrink:0;';

        const dotColor = isResidentBot && meta.projectColor ? meta.projectColor : spMeta.accent;
        const dot = doc.createElement('span');
        dot.style.cssText = `display:inline-block;width:8px;height:8px;flex-shrink:0;border-radius:999px;background:${dotColor};box-shadow:0 0 8px ${hexToRgba(dotColor, 0.65)};`;
        const nameSpan = doc.createElement('span');
        nameSpan.textContent = isResidentBot
          ? `Bot · ${botDisplayName} · ${spMeta.cn}`
          : `${spMeta.agentLabel} · ${spMeta.cn}`;
        titleWrap.appendChild(dot);
        titleWrap.appendChild(nameSpan);

        // P2-4: Crisp WCAG contrast on dark theme for grok (#F8FAFC) & mistral (#FEF08A)
        const pillInk = light
          ? fam.palette.rimDark
          : fam.id === 'grok'
          ? '#F8FAFC'
          : fam.id === 'mistral'
          ? '#FEF08A'
          : fam.palette.highlight;

        const modelPill = doc.createElement('span');
        modelPill.setAttribute('data-orca-model-pill', '1');
        const badgeAccent = isResidentBot
          ? (botActiveList.length > 0 ? '#10B981' : (meta.projectColor || spMeta.accent))
          : accentColor;
        const badgeTextColor = isResidentBot
          ? (light ? '#0F172A' : '#E2E8F0')
          : pillInk;
        modelPill.style.cssText = `display:inline-block;max-width:210px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex-shrink:1;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:700;font-family:Consolas,monospace;background:${hexToRgba(badgeAccent, light ? 0.14 : 0.22)};color:${badgeTextColor};border:1px solid ${hexToRgba(badgeAccent, 0.45)};`;
        modelPill.textContent = isResidentBot
          ? (botActiveList.length > 0 ? `运行中 ${botActiveList.length} 个对话` : '常驻待命中')
          : `${fam.displayName} · ${shortModel}`;

        hdr.appendChild(titleWrap);
        hdr.appendChild(modelPill);
        frag.appendChild(hdr);

        // Resident Bot active session (or permanent Home) short model badges row
        const showBotHomeChip = isResidentBot && botActiveList.length === 0 && Boolean(pet.model);
        if (isResidentBot && (botActiveList.length > 0 || showBotHomeChip)) {
          const modelsRow = doc.createElement('div');
          modelsRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-bottom:5px;min-width:0;max-width:100%;';
          if (botActiveList.length > 0) {
            const showMax = M.min(botActiveList.length, 4);
            for (let mi = 0; mi < showMax; mi += 1) {
              const sEntry = botActiveList[mi];
              const sFam = insignia.resolveModelFamily(sEntry.model, sEntry.agent || sEntry.agentType || pet.agent);
              const sCol = sFam.palette?.primary || accentColor;
              const sShortRaw = isFn(insignia.formatShortModelName)
                ? insignia.formatShortModelName(sEntry.model, sFam.shortBadge)
                : (sEntry.model || sFam.shortBadge);
              const sShortModel = redactTooltipText(sShortRaw) || sFam.shortBadge;
              const chip = doc.createElement('span');
              chip.setAttribute('data-orca-bot-model-chip', '1');
              chip.style.cssText = `display:inline-block;max-width:100%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:600;font-family:Consolas,monospace;background:${hexToRgba(sCol, light ? 0.12 : 0.20)};color:${light ? sFam.palette.rimDark : (sFam.id === 'grok' ? '#F8FAFC' : sFam.palette.highlight)};border:1px solid ${hexToRgba(sCol, 0.42)};`;
              chip.textContent = `${sFam.displayName} · ${sShortModel}`;
              modelsRow.appendChild(chip);
            }
            if (botActiveList.length > showMax) {
              const moreChip = doc.createElement('span');
              moreChip.style.cssText = `display:inline-flex;align-items:center;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;font-family:Consolas,monospace;background:${light ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.10)'};color:${light ? '#334155' : '#E2E8F0'};`;
              moreChip.textContent = `+${botActiveList.length - showMax}`;
              modelsRow.appendChild(moreChip);
            }
          } else {
            const chip = doc.createElement('span');
            chip.setAttribute('data-orca-bot-model-chip', '1');
            chip.style.cssText = `display:inline-block;max-width:100%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:600;font-family:Consolas,monospace;background:${hexToRgba(accentColor, light ? 0.12 : 0.20)};color:${pillInk};border:1px solid ${hexToRgba(accentColor, 0.42)};`;
            chip.textContent = `${fam.displayName} · ${shortModel}`;
            modelsRow.appendChild(chip);
          }
          frag.appendChild(modelsRow);
        }

        // Project + Stage row
        const rowProj = doc.createElement('div');
        rowProj.style.cssText = `font-size:11.5px;opacity:${light ? '0.84' : '0.88'};margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
        rowProj.textContent = isResidentBot
          ? (subPhaseCn ? `常驻 Bot: ${botDisplayName}  ·  ${stageCn} · ${subPhaseCn}` : `常驻 Bot: ${botDisplayName}  ·  ${botActiveList.length > 0 ? stageCn : '常驻漫游待命'}`)
          : subPhaseCn
            ? `项目: ${projLabel}  ·  ${stageCn} · ${subPhaseCn}`
            : `项目: ${projLabel}  ·  ${stageCn}`;
        frag.appendChild(rowProj);

        // Session / Conversation name row (Stage 11)
        if (sessionName) {
          const rowSess = doc.createElement('div');
          rowSess.setAttribute('data-orca-tooltip-session', '1');
          rowSess.style.cssText = `font-size:11px;color:${light ? '#475569' : '#94A3B8'};margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
          rowSess.textContent = `会话: ${sessionName}`;
          frag.appendChild(rowSess);
        }

        // Current-turn task summary row (Stage 3 + Stage 11)
        if (displayTaskSummary) {
          const rowTask = doc.createElement('div');
          rowTask.setAttribute('data-orca-tooltip-task', '1');
          rowTask.style.cssText = `font-size:11.5px;font-weight:600;color:${light ? '#1E293B' : '#E2E8F0'};margin-bottom:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
          rowTask.textContent = `任务: ${displayTaskSummary}`;
          frag.appendChild(rowTask);
        }

        // Live concrete operation inset box (Stage 3)
        if (actVerbCn && (actKind !== 'idle' || actTarget)) {
          const statusCol = ACTION_COLOR_MAP[actKind] || accentColor;
          const opBox = doc.createElement('div');
          opBox.style.cssText = `padding:5px 8px;margin-bottom:5px;border-radius:7px;border-left:2.5px solid ${statusCol};background:${light ? hexToRgba(statusCol, 0.08) : hexToRgba(statusCol, 0.12)};`;

          const opLine = doc.createElement('div');
          opLine.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;line-height:1.35;';

          const opDot = doc.createElement('span');
          opDot.style.cssText = `display:inline-block;width:6px;height:6px;flex-shrink:0;border-radius:999px;background:${statusCol};`;
          const opVerb = doc.createElement('span');
          opVerb.style.cssText = `font-weight:700;flex-shrink:0;color:${light ? '#0F172A' : '#F8FAFC'};`;
          opVerb.textContent = `此刻操作 · ${actVerbCn}`;
          opLine.appendChild(opDot);
          opLine.appendChild(opVerb);

          if (slashCmd) {
            const slashPill = doc.createElement('span');
            slashPill.style.cssText = `font-family:Consolas,monospace;font-size:10px;padding:0 5px;border-radius:4px;background:${hexToRgba(statusCol, light ? 0.18 : 0.28)};color:${light ? '#0F172A' : '#F8FAFC'};flex-shrink:0;`;
            slashPill.textContent = slashCmd;
            opLine.appendChild(slashPill);
          }
          opBox.appendChild(opLine);

          if (actTarget) {
            const opTargetEl = doc.createElement('div');
            opTargetEl.style.cssText = `font-family:Consolas,"Cascadia Code",monospace;font-size:10.5px;margin-top:2px;color:${light ? '#334155' : '#CBD5E1'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
            opTargetEl.textContent = actTarget;
            opBox.appendChild(opTargetEl);
          }

          if (prevStepText) {
            const prevEl = doc.createElement('div');
            prevEl.style.cssText = `font-size:10px;opacity:0.68;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
            prevEl.textContent = `上一步: ${prevStepText}`;
            opBox.appendChild(prevEl);
          }

          frag.appendChild(opBox);
        }

        // Mascot action / mood chip row (Stage 3 + Stage 10 R16 P2-2 stack tier badge pill)
        const moodRow = doc.createElement('div');
        moodRow.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:3px;font-size:10.5px;';
        const moodChip = doc.createElement('span');
        moodChip.style.cssText = `display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;font-weight:600;background:${light ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.08)'};color:${light ? '#334155' : '#E2E8F0'};`;
        moodChip.textContent = `萌宠动作 · ${moodChipText}`;
        moodRow.appendChild(moodChip);
        if (stackBadgeText) {
          const stackBadge = doc.createElement('span');
          stackBadge.setAttribute('data-orca-stack-badge', '1');
          stackBadge.style.cssText = light
            ? 'display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;font-weight:700;background:rgba(37,99,235,0.12);color:#1D4ED8;border:1px solid rgba(37,99,235,0.36);'
            : 'display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;font-weight:700;background:rgba(167,139,250,0.20);color:#E9D5FF;border:1px solid rgba(167,139,250,0.48);';
          stackBadge.textContent = stackBadgeText;
          moodRow.appendChild(stackBadge);
        }
        frag.appendChild(moodRow);

        // Affiliation row
        if (aff && (aff.ownerKind === 'session' || aff.ownerKind === 'bot')) {
          const rowAff = doc.createElement('div');
          rowAff.style.cssText = `font-size:11px;font-weight:600;color:${light ? '#2563EB' : '#93C5FD'};margin-top:4px;padding-top:4px;border-top:1px solid ${light ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.10)'};`;
          const ownerDesc = meta.ownerName || aff.ownerBot || aff.parentSessionId || aff.ownerId || '主会话';
          rowAff.textContent =
            aff.ownerKind === 'bot'
              ? `从属 · Bot「${ownerDesc}」派发`
              : `从属 · 由「${ownerDesc}」拉起的 Worker`;
          frag.appendChild(rowAff);
        }

        // In-session subagents row
        if (pet.subagentCount > 0) {
          const rowSub = doc.createElement('div');
          rowSub.style.cssText = `font-size:11px;font-weight:600;color:${light ? '#7C3AED' : '#C4B5FD'};margin-top:3px;`;
          rowSub.textContent = `协作子代理: ${pet.subagentCount} 个活跃绕转星点`;
          frag.appendChild(rowSub);
        }

        // Footer interaction hint (Stage 10 R16 P2-2: crisp contrast on both obsidian-dark and crystal-light)
        const footer = doc.createElement('div');
        footer.style.cssText = `font-size:10px;color:${light ? '#475569' : '#94A3B8'};margin-top:5px;`;
        footer.textContent = clickHint;
        frag.appendChild(footer);

        tooltipEl.replaceChildren(frag);
        tooltipEl.style.display = 'block';
        tooltipEl.style.opacity = '1';
        // Stage 3 + R7 P2-5: Deterministic zero-reflow size estimate clamped to max-width (372px)
        const hasOpBox = Boolean(actVerbCn && (actKind !== 'idle' || actTarget));
        const hasAffRow = Boolean(aff && (aff.ownerKind === 'session' || aff.ownerKind === 'bot'));
        const hasSubRow = pet.subagentCount > 0;
        tooltipMeasuredW = 372;
        tooltipMeasuredH =
          64 +
          (isResidentBot && (botActiveList.length > 0 || showBotHomeChip) ? 24 : 0) +
          (sessionName ? 20 : 0) +
          (displayTaskSummary ? 22 : 0) +
          (hasOpBox ? (prevStepText ? 66 : actTarget ? 48 : 30) : 0) +
          26 +
          (hasAffRow ? 26 : 0) +
          (hasSubRow ? 20 : 0) +
          22;
        tooltipSig = sig;
        tooltipVisible = true;
        needPosition = true;
      }

      if (!needPosition && clockMs - lastTooltipPosMs < HITBOX_SYNC_MS) {
        return;
      }

      // Place cleanly above pet inside the main workspace lane (zero overlap with right-wall climbers & 0 layout reflow!)
      const rightWall = terrain.walls.find((w) => w.role === 'rightSidebar');
      const laneRight = rightWall && screenX < rightWall.x1 - 8 ? rightWall.x1 - 28 : vw - 16;
      let tx = M.round(screenX + 26);
      if (tx + tooltipMeasuredW > laneRight) tx = M.round(screenX - tooltipMeasuredW - 26);
      const hasTetherLift = Boolean(aff && (aff.ownerKind === 'session' || aff.ownerKind === 'bot'));
      let ty = M.round(screenY - tooltipMeasuredH - (hasTetherLift ? 104 : 72));
      if (ty < 46) ty = M.round(screenY + 34);
      tx = clamp(tx, 12, M.max(12, laneRight - tooltipMeasuredW));
      ty = clamp(ty, 12, M.max(12, vh - tooltipMeasuredH - 34));

      if (needPosition || M.abs(tx - tooltipLastX) > 1 || M.abs(ty - tooltipLastY) > 1) {
        tooltipLastX = tx;
        tooltipLastY = ty;
        tooltipEl.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      }
      lastTooltipPosMs = clockMs;
    }

    // --- Crystal Spring-Follow, Strictly Crystal-Emitted Falling Sand & Pixel Comic Bubble Helpers ---
    function ensureTrailPool(sessionId) {
      let pool = trailPools.get(sessionId);
      if (!pool) {
        pool = isFn(insignia.createTrailPool) ? insignia.createTrailPool(28) : insignia.createModelTrailPool(28);
        trailPools.set(sessionId, pool);
      }
      return pool;
    }

    function getCrystalViewportBounds() {
      if (
        cachedCrystalBoundsObj &&
        cachedCrystalBoundsTerrain === terrain &&
        cachedCrystalBoundsVw === vw &&
        cachedCrystalBoundsVh === vh
      ) {
        return cachedCrystalBoundsObj;
      }
      const walls = Array.isArray(terrain?.walls) ? terrain.walls : [];
      let leftWall = null;
      let rightWall = null;
      for (let i = 0; i < walls.length; i += 1) {
        const w = walls[i];
        if (!leftWall && (w.id === 'wall:left-sidebar' || w.role === 'leftSidebar')) leftWall = w;
        if (!rightWall && (w.id === 'wall:right-sidebar' || w.role === 'rightSidebar')) rightWall = w;
      }
      const sidebarRightX =
        leftWall && Number.isFinite(leftWall.x1)
          ? leftWall.x1
          : terrain?.anchors && Number.isFinite(terrain.anchors.leftBorderX)
            ? terrain.anchors.leftBorderX
            : undefined;
      const rightPanelLeftX = rightWall && Number.isFinite(rightWall.x1) ? rightWall.x1 : undefined;
      cachedCrystalBoundsTerrain = terrain;
      cachedCrystalBoundsVw = vw;
      cachedCrystalBoundsVh = vh;
      cachedCrystalBoundsObj = {
        width: vw,
        height: vh,
        ...(sidebarRightX !== undefined ? { sidebarRightX } : {}),
        ...(rightPanelLeftX !== undefined ? { rightPanelLeftX } : {}),
      };
      return cachedCrystalBoundsObj;
    }

    function clampCrystalPointToViewportBounds(x, y, pet, coordsArg) {
      const c = coordsArg || computeDrawCoordinates(pet);
      if (c.useClip) return { x, y };
      const bounds = getCrystalViewportBounds();
      const petStage = String(pet?.stage || '').toLowerCase();
      const px = Number(c.drawX) || 0;
      const hasSidebarRight = bounds.sidebarRightX != null && Number.isFinite(Number(bounds.sidebarRightX));
      const hasRightPanel = bounds.rightPanelLeftX != null && Number.isFinite(Number(bounds.rightPanelLeftX));
      const minX = hasSidebarRight && petStage !== 'spawning' && px >= Number(bounds.sidebarRightX) - 4
        ? Number(bounds.sidebarRightX) + 14
        : 16;
      const maxX = hasRightPanel && petStage !== 'spawning' && px <= Number(bounds.rightPanelLeftX) + 4
        ? Number(bounds.rightPanelLeftX) - 14
        : vw - 16;
      const clampedX = minX <= maxX ? clamp(x, minX, maxX) : minX;
      const clampedY = clamp(y, 16, M.max(16, vh - 16));
      return { x: clampedX, y: clampedY };
    }

    function computeCrystalTargetForPet(pet, coordsArg) {
      const c = coordsArg || computeDrawCoordinates(pet);
      const inStack = Boolean((pet.stackIndex || 0) > 0 || pet.stackAboveId);
      const stackIdx = pet.stackIndex || 0;
      const effFacing = inStack ? (stackIdx % 2 === 1 ? 'left' : 'right') : pet.facing;
      const viewportBounds = getCrystalViewportBounds();
      if (isFn(insignia.computeCrystalAnchor)) {
        return insignia.computeCrystalAnchor(c.drawX, c.drawY, effFacing, {
          species: pet.species,
          stage: pet.stage,
          surfaceKind: pet.surfaceKind,
          surfaceOrientation: pet.surfaceOrientation,
          orientation: pet.surfaceOrientation,
          inStack,
          stackIndex: stackIdx,
          scale: 1,
          viewportW: vw,
          viewportH: vh,
          viewportPad: 16,
          viewportBounds,
          useClip: c.useClip,
          includeBob: false,
        });
      }
      const backOffsetX = pet.species === 'pi' ? 35 : 30;
      let cx = c.drawX + (effFacing === 'left' ? backOffsetX : -backOffsetX);
      let cy = c.drawY - 40;
      if (pet.surfaceOrientation === 'wall-left') {
        cx = c.drawX + 52;
        cy = c.drawY - 22;
      } else if (pet.surfaceOrientation === 'wall-right') {
        cx = c.drawX - 52;
        cy = c.drawY - 22;
      }
      const clamped = clampCrystalPointToViewportBounds(cx, cy, pet, c);
      return { x: clamped.x, y: clamped.y, crystalX: clamped.x, crystalY: clamped.y };
    }

    function ensureCrystalSpring(pet, coordsArg) {
      const c = coordsArg || computeDrawCoordinates(pet);
      let spring = crystalSprings.get(pet.sessionId);
      if (!spring || !spring.initialized) {
        const target = computeCrystalTargetForPet(pet, c);
        spring = {
          x: target.x,
          y: target.y,
          vx: 0,
          vy: 0,
          initialized: true,
          originDistSum: 0,
          originSamples: 0,
          maxOriginDist: 0,
          lastRecordedSeed: 0,
        };
        crystalSprings.set(pet.sessionId, spring);
      } else if (!c.useClip) {
        const clamped = clampCrystalPointToViewportBounds(spring.x, spring.y, pet, c);
        spring.x = clamped.x;
        spring.y = clamped.y;
      }
      return spring;
    }

    function updateCrystalSpring(pet, coordsArg, dtSec) {
      const c = coordsArg || computeDrawCoordinates(pet);
      const target = computeCrystalTargetForPet(pet, c);
      let spring = crystalSprings.get(pet.sessionId);
      if (!spring || !spring.initialized) {
        spring = {
          x: target.x,
          y: target.y,
          vx: 0,
          vy: 0,
          initialized: true,
          originDistSum: 0,
          originSamples: 0,
          maxOriginDist: 0,
          lastRecordedSeed: 0,
        };
        crystalSprings.set(pet.sessionId, spring);
        return spring;
      }
      const dx = spring.x - target.x;
      const dy = spring.y - target.y;
      if (c.useClip || M.hypot(dx, dy) > 220) {
        spring.x = target.x;
        spring.y = target.y;
        spring.vx = 0;
        spring.vy = 0;
        return spring;
      }
      const dt = clamp(Number(dtSec) || 0, 0, 0.12);
      if (dt > 0) {
        // Closed-form critically-damped spring (~0.14s smooth responsiveness, unconditionally stable)
        const omega = 14.5;
        const exp = M.exp(-omega * dt);
        const tx = (spring.vx + omega * dx) * dt;
        const ty = (spring.vy + omega * dy) * dt;
        spring.vx = (spring.vx - omega * tx) * exp;
        spring.vy = (spring.vy - omega * ty) * exp;
        spring.x = target.x + (dx + tx) * exp;
        spring.y = target.y + (dy + ty) * exp;
      }
      if (!c.useClip) {
        const clamped = clampCrystalPointToViewportBounds(spring.x, spring.y, pet, c);
        spring.x = clamped.x;
        spring.y = clamped.y;
      }
      return spring;
    }

    function recordFreshGrainOrigins(pool, spring) {
      if (!pool || !spring || !isFn(pool.forEachActive)) return;
      let maxSeed = spring.lastRecordedSeed || 0;
      pool.forEachActive((g) => {
        if (g.seed > (spring.lastRecordedSeed || 0)) {
          const d = M.hypot(g.spawnX - spring.x, g.spawnY - spring.y);
          spring.originDistSum += d;
          spring.originSamples += 1;
          if (d > spring.maxOriginDist) spring.maxOriginDist = d;
          if (g.seed > maxSeed) maxSeed = g.seed;
        }
      });
      spring.lastRecordedSeed = maxSeed;
    }

    function triggerCrystalSandBurst(sessionId, count = 10) {
      const pet = controller.getPet(sessionId);
      if (!pet || !isFn(insignia.emitSandBurst)) return 0;
      const coords = computeDrawCoordinates(pet);
      const spring = ensureCrystalSpring(pet, coords);
      const pool = ensureTrailPool(sessionId);
      const fam = insignia.resolveModelFamily(pet.model, pet.agent);
      const themeKey = isLightTheme(opts.theme) ? 'light' : 'dark';
      const n = insignia.emitSandBurst(pool, spring.x, spring.y, fam, count, { theme: themeKey });
      recordFreshGrainOrigins(pool, spring);
      lastSceneKey = '';
      return n;
    }

    function buildBubbleWorldCtx() {
      // Pure cached tooltip coordinates — ZERO DOM getBoundingClientRect() calls!
      const hoveredTooltipRect =
        tooltipVisible && tooltipLastX > -9000
          ? {
              x: tooltipLastX,
              y: tooltipLastY,
              left: tooltipLastX,
              top: tooltipLastY,
              right: tooltipLastX + tooltipMeasuredW,
              bottom: tooltipLastY + tooltipMeasuredH,
              width: tooltipMeasuredW,
              height: tooltipMeasuredH,
            }
          : null;
      return {
        viewport: terrain.viewport,
        tabBarY: terrain.tabBarY,
        statusBarY: terrain.statusBarY,
        hoveredSessionId,
        hoveredTooltipRect,
        exclusionRects: terrain.exclusions,
        ctx,
      };
    }

    function buildBubblePetPayload(pet, coordsArg) {
      const coords = coordsArg || computeDrawCoordinates(pet);
      const meta = petMeta.get(pet.sessionId) || {};
      const fam = insignia.resolveModelFamily(pet.model, pet.agent);
      const spMeta = SPECIES_DISPLAY[pet.species] || SPECIES_DISPLAY.clawd;
      const effB = resolveEffectiveBehaviorForPet(pet, meta);
      const ad = meta.activityDetail || null;
      const actKind = ad?.actionKind || meta.phaseInfo?.subPhase || '';
      const bubbleActivity = {
        stage: pet.stage,
        actionKind: actKind,
        activityKind: actKind,
        actionTarget: ad?.actionTarget || '',
        thinkingText: ad?.thinkingText || '',
        attentionKind: pet.stage === 'attention' ? actKind || 'question' : undefined,
        errorType: actKind === 'error' ? 'error' : undefined,
        workingMode: actKind === 'monitoring' ? 'monitoring' : 'active',
        interrupted: meta.phaseInfo?.subPhase === 'interrupted',
        subagentCount: pet.subagentCount || 0,
        affiliatedEncounter: Boolean(pet.greeting?.affiliated),
      };
      return {
        sessionId: pet.sessionId,
        x: coords.drawX,
        y: coords.drawY,
        drawX: coords.drawX,
        drawY: coords.drawY,
        width: 52,
        height: 48,
        bodyWidth: 52,
        bodyHeight: 48,
        surfaceOrientation: pet.surfaceOrientation,
        visible: pet.visible,
        stage: pet.stage,
        species: pet.species,
        subagentCount: pet.subagentCount || 0,
        modelFamily: fam.id,
        accentColor: fam.palette?.primary || spMeta.accent,
        pose: effB?.pose || pet.pose,
        thinkingText: ad?.thinkingText || '',
        activity: bubbleActivity,
        activityDetail: ad,
        directorState: effB,
        behaviorState: effB,
        greeting: pet.greeting || null,
        affiliatedEncounter: Boolean(pet.greeting?.affiliated),
        cue: pet.cue || null,
        dragging: Boolean(pet.dragging),
        inTossFall: Boolean(pet.inTossFall),
        stackIndex: pet.stackIndex || 0,
        stackBelowId: pet.stackBelowId || null,
        stackAboveId: pet.stackAboveId || null,
        passingState: pet.passingState || null,
      };
    }

    function updateHoverFadeState(perfNow) {
      const t = Number.isFinite(perfNow) ? perfNow : nowPerf();
      if (hoveredSessionId) {
        const elapsed = M.max(0, t - hoverEnterPerfMs);
        if (elapsed <= 0) {
          hoverHighlightAlpha = 0.55;
        } else if (elapsed >= 110) {
          hoverHighlightAlpha = 1.0;
        } else {
          const u = elapsed / 110;
          const eased = 1 - (1 - u) * (1 - u) * (1 - u);
          hoverHighlightAlpha = +(0.55 + 0.45 * eased).toFixed(3);
        }
      } else {
        hoverHighlightAlpha = 0;
      }
      if (fadingHighlight) {
        const elapsed = M.max(0, t - fadingHighlight.startPerfMs);
        const u = clamp(elapsed / M.max(1, fadingHighlight.durationMs), 0, 1);
        const nextAlpha = fadingHighlight.startAlpha * (1 - u);
        if (u >= 1 || nextAlpha <= 0.01) {
          fadingHighlight = null;
        } else {
          fadingHighlight.alpha = +nextAlpha.toFixed(3);
        }
      }
    }

    // --- Instant Hover Controller (0ms enter latency, 0.55->1.0 110ms ease-in, 120ms leave grace + 140ms smooth exit fade) ---
    function enterHover(sid) {
      if (disposed || !sid) return;
      hoverLeaveTimerId = clrT(hoverLeaveTimerId);
      fadingHighlight = null;
      hoveredSessionId = sid;
      hoverEnterPerfMs = nowPerf();
      hoverHighlightAlpha = 0.55; // Instant frame-1 alpha preserves <20ms pop!
      // Immediately cancel any calm-idle setTimeout so hover wakes without waiting 84ms
      calmTimerId = clrT(calmTimerId);
      safeTry(() => liveBridge?.ensureTurnTask?.(sid));
      resolveAnchorsForPet(sid);
      const cur = controller.getPet(sid);
      if (cur) {
        const coords = computeDrawCoordinates(cur);
        renderTooltipForPet(cur, coords.drawX, coords.drawY, true);
      }
      // Immediately suppress hovered pet's comic bubble & dodge newly positioned cached tooltip rect (0 DOM reads!)
      if (bubbleManager && bubbleManager.hasActiveBubbles()) {
        const vis = controller.getVisiblePets();
        const bPets = new Array(vis.length);
        for (let i = 0; i < vis.length; i += 1) bPets[i] = buildBubblePetPayload(vis[i]);
        bubbleManager.step(bPets, buildBubbleWorldCtx(), 0);
      }
      renderFrame(clockMs, true, { skipHitboxes: true, skipTooltip: true });
      syncLoopState();
    }

    function resolveParentRelayPet(pet, petById) {
      if (!pet || !petById) return null;
      const aff = pet.affiliation;
      if (!aff) return null;
      const isResSelf = Boolean(pet.isResident || petMeta.get(pet.sessionId)?.isResident || aff.ownerKind === 'bot-resident');
      if (isResSelf) return null;

      const parentId = String(aff.parentSessionId || '').trim();
      const rawOwnerId = String(aff.ownerId || '').trim();
      const hasBotRef = Boolean(
        aff.ownerKind === 'bot' ||
          aff.ownerBot ||
          aff.ownerBotId ||
          /^bot:/i.test(parentId) ||
          /^bot:/i.test(rawOwnerId)
      );

      // Priority 1: Direct parentSessionId lookup in visible petById (works for BOTH bot:<id> AND parent session pets!)
      if (parentId && parentId !== pet.sessionId && petById.has(parentId)) {
        const cand = petById.get(parentId);
        if (cand && cand.sessionId !== pet.sessionId) {
          const cMeta = petMeta.get(cand.sessionId);
          const isParentBot = Boolean(
            cand.isResident || cMeta?.isResident || cand.affiliation?.ownerKind === 'bot-resident' || /^bot:/i.test(cand.sessionId)
          );
          return { parentPet: cand, isParentBot };
        }
      }

      // Priority 2: Bot resident ID / ownerName match (handles bot:<id>, local/<id>, raw UUID)
      if (hasBotRef) {
        const rawOwner = aff.ownerBot || aff.ownerBotId || rawOwnerId || parentId || '';
        const normOwner = stripBotIdPrefix(rawOwner);
        if (normOwner) {
          const directCand = petById.get(`bot:${normOwner}`) || petById.get(`bot:local/${normOwner}`) || null;
          if (directCand && directCand.sessionId !== pet.sessionId) {
            return { parentPet: directCand, isParentBot: true };
          }
          for (const cand of petById.values()) {
            if (!cand || cand.sessionId === pet.sessionId) continue;
            const cMeta = petMeta.get(cand.sessionId);
            if (!cand.isResident && !cMeta?.isResident && cand.affiliation?.ownerKind !== 'bot-resident') continue;
            const candId = stripBotIdPrefix(cMeta?.botId || cand.affiliation?.ownerBotId || cand.affiliation?.ownerBot || cand.affiliation?.ownerId || cand.sessionId);
            if (candId && candId === normOwner) return { parentPet: cand, isParentBot: true };
          }
        }
        const ownerName = String(petMeta.get(pet.sessionId)?.ownerName || aff.ownerName || '').trim();
        if (ownerName) {
          for (const cand of petById.values()) {
            if (!cand || cand.sessionId === pet.sessionId) continue;
            const cMeta = petMeta.get(cand.sessionId);
            if (!cand.isResident && !cMeta?.isResident && cand.affiliation?.ownerKind !== 'bot-resident') continue;
            if (String(cMeta?.botName || '').trim() === ownerName) return { parentPet: cand, isParentBot: true };
          }
        }
      }

      // Priority 3: Session ownerId lookup when ownerKind === 'session'
      if (aff.ownerKind === 'session' && rawOwnerId && rawOwnerId !== pet.sessionId && petById.has(rawOwnerId)) {
        const cand = petById.get(rawOwnerId);
        if (cand && cand.sessionId !== pet.sessionId) {
          const cMeta = petMeta.get(cand.sessionId);
          const isParentBot = Boolean(
            cand.isResident || cMeta?.isResident || cand.affiliation?.ownerKind === 'bot-resident' || /^bot:/i.test(cand.sessionId)
          );
          return { parentPet: cand, isParentBot };
        }
      }
      return null;
    }

    function clearHoverImmediate(withFade = false) {
      hoverLeaveTimerId = clrT(hoverLeaveTimerId);
      if (withFade && hoveredSessionId) {
        const prevPet = controller.getPet(hoveredSessionId);
        const prevAnchors = anchorsBySessionId.get(hoveredSessionId) || null;
        const visMap = new Map(controller.getVisiblePets().map((p) => [p.sessionId, p]));
        const relayInfo = prevPet ? resolveParentRelayPet(prevPet, visMap) : null;
        const relayParent = relayInfo ? relayInfo.parentPet : null;
        const relayParentAnchorsRaw = relayParent
          ? anchorsBySessionId.get(relayParent.sessionId) || resolveAnchorsForPet(relayParent.sessionId)
          : null;
        const relayParentAnchors = relayParent
          ? {
              sidebar: relayParentAnchorsRaw?.sidebar || null,
              tab: relayInfo.isParentBot ? null : relayParentAnchorsRaw?.tab || null,
              pane: null,
            }
          : null;
        const hasPrimary = Boolean(
          prevPet && prevAnchors && (prevAnchors.sidebar || prevAnchors.tab || prevAnchors.pane)
        );
        const hasRelay = Boolean(relayParent && (relayParentAnchors?.sidebar || relayParentAnchors?.tab));
        if (prevPet && (hasPrimary || hasRelay)) {
          const pCoords = computeDrawCoordinates(prevPet);
          const pFam = insignia.resolveModelFamily(prevPet.model, prevPet.agent);
          const pSp = SPECIES_DISPLAY[prevPet.species] || SPECIES_DISPLAY.clawd;
          const startA = clamp(hoverHighlightAlpha || 1, 0.25, 1);
          let relayPayload = null;
          if (relayParent) {
            const bCoords = computeDrawCoordinates(relayParent);
            const bFam = insignia.resolveModelFamily(relayParent.model, relayParent.agent);
            const bSp = SPECIES_DISPLAY[relayParent.species] || SPECIES_DISPLAY.clawd;
            relayPayload = {
              anchors: relayParentAnchors,
              sidebar: relayParentAnchors?.sidebar || null,
              botPoint: { x: bCoords.drawX, y: bCoords.drawY - 24 },
              botColor: bFam?.palette?.primary || bSp.accent,
            };
          }
          const prevPetPt = { x: pCoords.drawX, y: pCoords.drawY - 24 };
          const fadeArcLift =
            prevAnchors?.sidebar &&
            relayPayload?.botPoint &&
            relayPayload.botPoint.x < prevPetPt.x &&
            relayPayload.botPoint.x > prevAnchors.sidebar.right
              ? 112
              : null;
          fadingHighlight = {
            anchors: prevAnchors
              ? { sidebar: prevAnchors.sidebar || null, tab: prevAnchors.tab || null, pane: prevAnchors.pane || null }
              : null,
            petPoint: prevPetPt,
            accentHex: pFam?.palette?.primary || pSp.accent,
            sidebarArcLift: fadeArcLift,
            relay: relayPayload,
            startAlpha: startA,
            alpha: startA,
            startPerfMs: nowPerf(),
            durationMs: 140,
          };
        } else {
          fadingHighlight = null;
        }
      } else {
        fadingHighlight = null;
      }
      hoveredSessionId = null;
      hoverHighlightAlpha = 0;
      lastHoverHighlightAnchors = { sidebar: false, tab: false, pane: false };
      lastHoverBeamMeta = {
        sidebarBeamOriginPetId: null,
        parentRelayPetId: null,
        parentRelayIsBot: false,
        parentRelayChain: false,
        parentRelayAnchors: { sidebar: false, tab: false },
        workerDirectSessionAnchors: { sidebar: false, tab: false, pane: false },
        twoHopBotChain: false,
      };
      forceFullClear = true;
      prevDirtyRects = [];
      hideTooltip();
      renderFrame(clockMs, true, { skipHitboxes: true, skipTooltip: true });
      syncLoopState();
    }

    function scheduleLeaveHover(sid) {
      hoverLeaveTimerId = clrT(hoverLeaveTimerId);
      hoverLeaveTimerId = setT(() => {
        hoverLeaveTimerId = 0;
        if (!disposed && hoveredSessionId === sid) {
          clearHoverImmediate(true);
        }
      }, 120);
    }

    // --- Interactive Hitboxes (56x56px centered, <= 15Hz throttled) & Stage 8 Drag Controller ---
    function detachDragListeners() {
      if (dragState && isFn(dragState.cleanup)) {
        safeTry(() => dragState.cleanup());
        dragState.cleanup = null;
      }
    }

    function cancelActiveDragSafe() {
      if (!dragState) return false;
      const sid = dragState.sessionId;
      const wasActive = Boolean(dragState.active);
      detachDragListeners();
      dragState = null;
      const rec = hitboxes.get(sid);
      if (rec?.btn) rec.btn.style.cursor = 'grab';
      if (wasActive && isFn(controller.cancelDrag)) {
        controller.cancelDrag(sid);
        lastSceneKey = '';
        forceFullClear = true;
        if (!disposed && !isSleeping()) renderFrame(clockMs, true);
        syncLoopState();
        return true;
      }
      return false;
    }

    function emitDragSandTrail(sessionId, dtSec = 0.033) {
      const pet = controller.getPet(sessionId);
      if (!pet || !isFn(insignia.emitFromCrystal)) return;
      const coords = computeDrawCoordinates(pet);
      const spring = updateCrystalSpring(pet, coords, dtSec);
      const pool = ensureTrailPool(sessionId);
      const fam = insignia.resolveModelFamily(pet.model, pet.agent);
      const themeKey = isLightTheme(opts.theme) ? 'light' : 'dark';
      const emitted = insignia.emitFromCrystal(pool, spring.x, spring.y, spring.vx || pet.dragVx || 0, spring.vy || pet.dragVy || 0, fam, dtSec, {
        theme: themeKey,
        sleeping: false,
        inJumpArc: true,
        speedPxPerSec: M.max(40, M.hypot(pet.dragVx || 0, pet.dragVy || 0)),
      });
      if (emitted > 0) recordFreshGrainOrigins(pool, spring);
    }

    function beginDragPet(sessionId, x, y) {
      if (disposed || !sessionId || !isFn(controller.beginDrag)) return null;
      if (dragState && dragState.sessionId !== sessionId) cancelActiveDragSafe();
      clearHoverImmediate(false);
      const res = controller.beginDrag(sessionId, x, y);
      if (!res) return null;
      dragState = {
        sessionId,
        pointerId: -1,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        lastTimeMs: nowPerf(),
        active: true,
        hoverPreview: res.hoverPreview || null,
        cleanup: null,
      };
      const rec = hitboxes.get(sessionId);
      if (rec?.btn) rec.btn.style.cursor = 'grabbing';
      calmTimerId = clrT(calmTimerId);
      lastSceneKey = '';
      syncLoopState();
      if (!isSleeping()) renderFrame(clockMs, true);
      return res;
    }

    function moveDragPet(sessionId, x, y, dtSec = 1 / 30) {
      if (disposed || !sessionId || !isFn(controller.updateDrag)) return null;
      if (!dragState || dragState.sessionId !== sessionId || !dragState.active) {
        beginDragPet(sessionId, x, y);
      }
      const preview = controller.updateDrag(sessionId, x, y, dtSec);
      if (dragState) {
        dragState.lastX = x;
        dragState.lastY = y;
        dragState.lastTimeMs = nowPerf();
        dragState.hoverPreview = preview;
      }
      emitDragSandTrail(sessionId, dtSec);
      lastSceneKey = '';
      if (!isSleeping()) renderFrame(clockMs, true);
      return preview;
    }

    function endDragPet(sessionId, x, y, vx = null, vy = null) {
      if (disposed || !sessionId || !isFn(controller.endDrag)) return null;
      detachDragListeners();
      dragState = null;
      const rec = hitboxes.get(sessionId);
      if (rec?.btn) rec.btn.style.cursor = 'grab';
      const res = controller.endDrag(sessionId, x, y, vx, vy);
      if (res && res.kind === 'stack') {
        triggerCrystalSandBurst(sessionId, 10);
      }
      lastSceneKey = '';
      syncLoopState();
      if (!isSleeping()) renderFrame(clockMs, true);
      return res;
    }

    function cancelDragPet(sessionId) {
      if (dragState && (!sessionId || dragState.sessionId === sessionId)) {
        return cancelActiveDragSafe();
      }
      if (sessionId && isFn(controller.cancelDrag)) {
        const ok = controller.cancelDrag(sessionId);
        if (ok) {
          lastSceneKey = '';
          if (!disposed && !isSleeping()) renderFrame(clockMs, true);
          syncLoopState();
        }
        return ok;
      }
      return false;
    }

    function removeHitbox(sessionId) {
      if (dragState && dragState.sessionId === sessionId) {
        cancelActiveDragSafe();
      }
      const rec = hitboxes.get(sessionId);
      if (!rec) return;
      if (rec.onMouseDown) safeTry(() => rec.btn.removeEventListener('mousedown', rec.onMouseDown));
      if (rec.onPointerDown) safeTry(() => rec.btn.removeEventListener('pointerdown', rec.onPointerDown));
      safeTry(() => rec.btn.remove());
      hitboxes.delete(sessionId);
    }

    function handlePetClick(sessionId) {
      const pet = controller.getPet(sessionId);
      if (!pet) return;
      const meta = petMeta.get(sessionId);
      if (opts.bgHost && isFn(opts.bgHost.disturbPx)) {
        opts.bgHost.disturbPx(pet.x, pet.y);
      }
      // Crystal emits joyful sand burst confirmation on click
      triggerCrystalSandBurst(sessionId, 10);
      const action = resolveClickActionForPet(pet, meta);
      if (action === 'jump' && liveBridge && meta?.conv) {
        liveBridge.jumpTo(sessionId);
      } else {
        controller.petMascot(sessionId);
        behaviorDirector?.triggerInteraction?.(sessionId, 'pet', { species: pet.species });
        if (behaviorDirector) {
          const nextB = behaviorDirector.resolveBehavior(pet, {}, { surfaceKind: pet.surfaceKind }, 0.016);
          behaviorBySession.set(sessionId, nextB);
        }
      }
      syncLoopState();
      renderFrame(clockMs, true);
    }

    function handlePetDoubleClick(sessionId) {
      const pet = controller.getPet(sessionId);
      if (!pet) return null;
      metrics.doubleClickBursts += 1;
      if (opts.bgHost && isFn(opts.bgHost.disturbPx)) {
        opts.bgHost.disturbPx(pet.x, pet.y);
      }
      controller.petMascot(sessionId);
      if ((pet.stackIndex > 0 || pet.stackAboveId) && isFn(controller.triggerStackWaveHop)) {
        controller.triggerStackWaveHop(sessionId);
      }
      behaviorDirector?.triggerInteraction?.(sessionId, 'pet', { species: pet.species });
      if (behaviorDirector) {
        const nextB = behaviorDirector.resolveBehavior(pet, {}, { surfaceKind: pet.surfaceKind }, 0.016);
        behaviorBySession.set(sessionId, nextB);
      }
      const burstCount = triggerCrystalSandBurst(sessionId, 10);
      let bubble = null;
      if (bubbleManager) {
        const payload = buildBubblePetPayload(pet);
        const worldCtx = buildBubbleWorldCtx();
        bubble = bubbleManager.triggerBubble(payload, payload.activity, payload.directorState, worldCtx, {
          interactionKind: 'pet',
          ignoreHover: true,
          priority: 360,
          ctx,
        });
      }
      lastSceneKey = '';
      syncLoopState();
      if (!isSleeping()) renderFrame(clockMs, true);
      return { burstCount, bubble };
    }

    function triggerDemoBubble(sessionId, triggerOpts = {}) {
      if (disposed || !bubbleManager || !sessionId) return null;
      const pet = controller.getPet(sessionId);
      if (!pet) return null;
      const payload = buildBubblePetPayload(pet);
      const worldCtx = buildBubbleWorldCtx();
      const act = triggerOpts.activity || payload.activity;
      const effectivePayload =
        triggerOpts.activity && (triggerOpts.activity.stage || triggerOpts.activity.actionKind)
          ? {
              ...payload,
              stage: triggerOpts.activity.stage || 'working',
              subagentCount:
                triggerOpts.activity.subagentCount !== undefined
                  ? triggerOpts.activity.subagentCount
                  : triggerOpts.activity.actionKind && triggerOpts.activity.actionKind !== 'subagent'
                    ? 0
                    : payload.subagentCount,
            }
          : payload;
      const dirState = triggerOpts.directorState !== undefined ? triggerOpts.directorState : payload.directorState;
      const res = bubbleManager.triggerBubble(effectivePayload, act, dirState, worldCtx, {
        priority: 350,
        ...triggerOpts,
        ctx,
      });
      const settleSec = Number(triggerOpts.settleSec);
      if (res && Number.isFinite(settleSec) && settleSec > 0) {
        const vis = controller.getVisiblePets();
        const bPets = new Array(vis.length);
        for (let i = 0; i < vis.length; i += 1) bPets[i] = buildBubblePetPayload(vis[i]);
        bubbleManager.step(bPets, worldCtx, settleSec);
      }
      lastSceneKey = '';
      syncLoopState();
      if (!isSleeping()) renderFrame(clockMs, true);
      return res;
    }

    function syncHitboxes(pets, force) {
      if (!force && clockMs - lastHitboxSyncMs < HITBOX_SYNC_MS) return;
      lastHitboxSyncMs = clockMs;
      const activeIds = scratchActiveHitboxIds;
      activeIds.clear();

      for (let i = 0; i < pets.length; i += 1) {
        const pet = pets[i];
        if (!pet.visible || pet.stage === 'retiring' || pet.stage === 'retired') continue;
        activeIds.add(pet.sessionId);

        let rec = hitboxes.get(pet.sessionId);
        if (!rec) {
          const btn = doc.createElement('button');
          btn.type = 'button';
          btn.setAttribute('role', 'button');
          btn.setAttribute('tabindex', '-1');
          btn.setAttribute('data-orca-pet-id', pet.sessionId);
          btn.style.cssText =
            'position:fixed;left:0;top:0;width:56px;height:56px;padding:0;margin:0;border:0;background:transparent;cursor:grab;pointer-events:auto;outline:none;border-radius:14px;touch-action:none;';

          const sid = pet.sessionId;
          const onMouseDown = (ev) => {
            // Prevent stealing keyboard focus from Orca's active chat composer or terminal on click/double-click/drag
            safeTry(() => ev.preventDefault());
          };
          const onPointerDown = (ev) => {
            if (disposed) return;
            if (ev && typeof ev.button === 'number' && ev.button !== 0) return;
            const pid = typeof ev?.pointerId === 'number' ? ev.pointerId : null;
            // Stage 9 P2-2: Ignore secondary pointers while a primary pointer drag is already active
            if (dragState && dragState.active && dragState.pointerId !== null && pid !== null && pid !== dragState.pointerId) {
              return;
            }
            safeTry(() => ev.preventDefault());
            safeTry(() => ev.stopPropagation());
            detachDragListeners();
            const sx = Number(ev?.clientX) || 0;
            const sy = Number(ev?.clientY) || 0;
            const curPet = controller.getPet(sid);
            // Stage 9 P2-1: Preserve pointer-to-feet scruff grab offset for 0.0px pickup snap
            const grabOffsetX = curPet ? clamp(curPet.x - sx, -24, 24) : 0;
            const grabOffsetY = curPet ? clamp(curPet.y - sy, 0, 36) : 0;
            const localDrag = {
              sessionId: sid,
              pointerId: pid,
              startX: sx,
              startY: sy,
              grabOffsetX,
              grabOffsetY,
              lastX: sx + grabOffsetX,
              lastY: sy + grabOffsetY,
              lastTimeMs: nowPerf(),
              active: false,
              hoverPreview: null,
              cleanup: null,
            };
            dragState = localDrag;

            const isOtherPointer = (pev) =>
              localDrag.pointerId !== null && pev && typeof pev.pointerId === 'number' && pev.pointerId !== localDrag.pointerId;

            const onMove = (mev) => {
              if (disposed || dragState !== localDrag) return;
              if (isOtherPointer(mev)) return;
              const cx = Number(mev?.clientX);
              const cy = Number(mev?.clientY);
              if (!Number.isFinite(cx) || !Number.isFinite(cy)) return;
              const dragX = cx + localDrag.grabOffsetX;
              const dragY = cy + localDrag.grabOffsetY;
              if (!localDrag.active) {
                if (M.hypot(cx - localDrag.startX, cy - localDrag.startY) < 6) return;
                localDrag.active = true;
                clearHoverImmediate(false);
                if (isFn(controller.beginDrag)) {
                  const bRes = controller.beginDrag(sid, dragX, dragY);
                  localDrag.hoverPreview = bRes?.hoverPreview || null;
                }
                btn.style.cursor = 'grabbing';
              }
              const now = nowPerf();
              const dtS = clamp((now - localDrag.lastTimeMs) / 1000, 0.008, 0.1);
              localDrag.lastX = dragX;
              localDrag.lastY = dragY;
              localDrag.lastTimeMs = now;
              if (isFn(controller.updateDrag)) {
                localDrag.hoverPreview = controller.updateDrag(sid, dragX, dragY, dtS);
              }
              emitDragSandTrail(sid, dtS);
              calmTimerId = clrT(calmTimerId);
              lastSceneKey = '';
              syncLoopState();
              if (!isSleeping()) renderFrame(clockMs, true);
            };
            const finishDrag = (uev, isCancel) => {
              if (dragState !== localDrag) return;
              if (uev && isOtherPointer(uev)) return;
              const wasActive = localDrag.active;
              detachDragListeners();
              dragState = null;
              btn.style.cursor = 'grab';
              if (wasActive) {
                suppressClickSessionId = sid;
                suppressClickUntilMs = nowPerf() + 350;
                if (isCancel) {
                  if (isFn(controller.cancelDrag)) controller.cancelDrag(sid);
                } else {
                  const rawX = Number(uev?.clientX);
                  const rawY = Number(uev?.clientY);
                  const ux = Number.isFinite(rawX) ? rawX + localDrag.grabOffsetX : localDrag.lastX;
                  const uy = Number.isFinite(rawY) ? rawY + localDrag.grabOffsetY : localDrag.lastY;
                  const endRes = isFn(controller.endDrag) ? controller.endDrag(sid, ux, uy) : null;
                  if (endRes && endRes.kind === 'stack') {
                    triggerCrystalSandBurst(sid, 10);
                  }
                }
                lastSceneKey = '';
                syncLoopState();
                if (!disposed && !isSleeping()) renderFrame(clockMs, true);
              }
            };
            const onUp = (uev) => finishDrag(uev, false);
            const onCancel = (cev) => finishDrag(cev, true);
            const onBlurCancel = () => finishDrag(null, true);

            if (win && isFn(win.addEventListener)) {
              win.addEventListener('pointermove', onMove);
              win.addEventListener('pointerup', onUp);
              win.addEventListener('pointercancel', onCancel);
              win.addEventListener('blur', onBlurCancel);
              localDrag.cleanup = () => {
                safeTry(() => win.removeEventListener('pointermove', onMove));
                safeTry(() => win.removeEventListener('pointerup', onUp));
                safeTry(() => win.removeEventListener('pointercancel', onCancel));
                safeTry(() => win.removeEventListener('blur', onBlurCancel));
              };
            }
          };
          btn.addEventListener('mousedown', onMouseDown);
          btn.addEventListener('pointerdown', onPointerDown);
          btn.addEventListener('pointerenter', () => {
            if (!dragState?.active) enterHover(sid);
          });
          btn.addEventListener('pointerleave', () => scheduleLeaveHover(sid));
          btn.addEventListener('focus', () => {
            if (!dragState?.active) enterHover(sid);
          });
          btn.addEventListener('blur', () => {
            if (hoveredSessionId === sid) clearHoverImmediate();
          });
          btn.addEventListener('click', (ev) => {
            safeTry(() => ev.stopPropagation());
            if (suppressClickSessionId === sid && nowPerf() <= suppressClickUntilMs) {
              suppressClickSessionId = null;
              return;
            }
            handlePetClick(sid);
          });
          btn.addEventListener('dblclick', (ev) => {
            safeTry(() => ev.stopPropagation());
            if (suppressClickSessionId === sid && nowPerf() <= suppressClickUntilMs) {
              return;
            }
            handlePetDoubleClick(sid);
          });

          hitLayer.appendChild(btn);
          rec = { btn, onMouseDown, onPointerDown, lastX: -9999, lastY: -9999, lastLabel: '' };
          hitboxes.set(pet.sessionId, rec);
        }

        const coords = computeDrawCoordinates(pet);
        let bx = M.round(coords.drawX - 28);
        let by = M.round(coords.drawY - 48);
        if (pet.surfaceOrientation === 'wall-left') {
          bx = M.round(coords.drawX - 4);
          by = M.round(coords.drawY - 28);
        } else if (pet.surfaceOrientation === 'wall-right') {
          bx = M.round(coords.drawX - 52);
          by = M.round(coords.drawY - 28);
        }
        if (force || M.abs(bx - rec.lastX) >= 6 || M.abs(by - rec.lastY) >= 6) {
          rec.lastX = bx;
          rec.lastY = by;
          rec.btn.style.transform = `translate3d(${bx}px, ${by}px, 0)`;
        }
        const spMeta = SPECIES_DISPLAY[pet.species] || SPECIES_DISPLAY.clawd;
        const label = `${spMeta.agentLabel} (${spMeta.cn}) ${pet.model || ''} — ${STAGE_LABEL_CN[pet.stage] || pet.stage}`.trim();
        if (rec.lastLabel !== label) {
          rec.lastLabel = label;
          rec.btn.setAttribute('aria-label', label);
        }
      }

      for (const id of [...hitboxes.keys()]) {
        if (!activeIds.has(id)) removeHitbox(id);
      }
    }

    // --- Physics & Trail Step (Zero-GC hot loop!) ---
    function stepSimulationInternal(dtSec, extraCtx) {
      metrics.physicsSteps += 1;
      if (isFn(controller.stepFast)) {
        controller.stepFast(dtSec, { pointerPos, ...(extraCtx || {}) });
      } else {
        controller.step(dtSec, { pointerPos, ...(extraCtx || {}) });
      }
      if (liveBridge && !syntheticMode) {
        liveBridge.tickReview(dtSec * 1000);
      }

      const light = isLightTheme(opts.theme);
      const themeKey = light ? 'light' : 'dark';
      // Drain FSM interaction micro-particle events into our pooled zero-GC particle engine
      if (isFn(controller.drainInteractionEffects)) {
        fxDrainScratch.length = 0;
        controller.drainInteractionEffects(fxDrainScratch);
        for (let fi = 0; fi < fxDrainScratch.length; fi += 1) {
          interactionFxPool.spawnEvent(fxDrainScratch[fi], light);
        }
      }
      interactionFxPool.update(dtSec);

      const visiblePets = getVisiblePetsZeroAlloc(scratchVisiblePets);
      const nowSec = isFn(controller.getSimTimeSec) ? controller.getSimTimeSec() : latestSimTimeSec + dtSec;
      latestSimTimeSec = nowSec;
      const perfNow = nowPerf();
      if (perfNow - lastHourCheckMs >= 60000) {
        cachedHourOfDay = new Date().getHours();
        lastHourCheckMs = perfNow;
      }
      const effHour = typeof extraCtx?.hourOfDay === 'number' ? extraCtx.hourOfDay : cachedHourOfDay;

      for (let i = 0; i < visiblePets.length; i += 1) {
        const pet = visiblePets[i];
        const meta = petMeta.get(pet.sessionId) || {};

        // Stage 3 + R7 P2-4: Drive full-coverage behavior & emotion choreography director (preserving work duration on completion!)
        if (behaviorDirector && !meta.forcedPose) {
          if (pet.stage === 'working') {
            if (!workingSinceSec.has(pet.sessionId)) workingSinceSec.set(pet.sessionId, nowSec);
            lastWorkDurationBySession.set(pet.sessionId, M.max(0, nowSec - workingSinceSec.get(pet.sessionId)));
          } else {
            if (workingSinceSec.has(pet.sessionId)) {
              lastWorkDurationBySession.set(pet.sessionId, M.max(0, nowSec - workingSinceSec.get(pet.sessionId)));
              workingSinceSec.delete(pet.sessionId);
            }
            if (pet.stage === 'post_review_roaming' || pet.stage === 'post_review_resting') {
              lastWorkDurationBySession.delete(pet.sessionId);
            }
          }
          const recordedWorkDur = lastWorkDurationBySession.get(pet.sessionId) || 0;

          let nearLedgeEdge = false;
          if (pet.surfaceKind === 'floor' && pet.surfaceId) {
            const fl = terrain.surfaceById?.get(pet.surfaceId) || null;
            if (fl && fl.kind === 'floor' && fl.role !== 'statusBar' && (pet.x - fl.x1 <= 26 || fl.x2 - pet.x <= 26)) {
              nearLedgeEdge = true;
            }
          }

          const ad = meta.activityDetail || null;
          const speed = M.hypot(pet.vx, pet.vy);
          const actPayload = {
            stage: pet.stage,
            activityKind: ad?.actionKind || meta.phaseInfo?.subPhase || undefined,
            toolName: ad?.rawToolName || undefined,
            command: ad?.actionTarget || undefined,
            thinkingText: ad?.thinkingText || '',
            slashCommand: ad?.slashCommand || undefined,
            workingMode: ad?.actionKind === 'monitoring' || meta.phaseInfo?.subPhase === 'monitoring' ? 'monitoring' : 'active',
            attentionKind: pet.stage === 'attention' ? (ad?.actionKind || meta.phaseInfo?.subPhase || 'question') : undefined,
            errorType: ad?.actionKind === 'error' ? 'error' : undefined,
            interrupted: meta.phaseInfo?.subPhase === 'interrupted',
            subagentCount: pet.subagentCount || 0,
            ...(recordedWorkDur > 0 ? { turnDurationSec: recordedWorkDur } : {}),
            ...(ad?.editJustFinished === true ? { editJustFinished: true } : {}),
            ...(ad?.celebrationTier ? { celebrationTier: ad.celebrationTier } : {}),
            toolTypesCount: Array.isArray(meta.recentTools) ? meta.recentTools.length : 0,
          };
          const worldCtx = {
            nearLedgeEdge,
            surfaceKind: pet.surfaceKind,
            hourOfDay: effHour,
            encounter: pet.greeting?.peerId
              ? {
                  affiliated: Boolean(pet.greeting.affiliated),
                  peerId: pet.greeting.peerId,
                  choreography: pet.greeting.choreography || '',
                  role: pet.greeting.role || 'A',
                  pose: pet.greeting.pose || '',
                  sym: pet.greeting.sym || '',
                  durationSec: pet.greeting.durationSec || 2.1,
                }
              : null,
          };
          pet.isMoving = speed > 8 || pet.inJumpArc;
          const dirRes = behaviorDirector.resolveBehavior(
            pet,
            actPayload,
            worldCtx,
            dtSec
          );
          behaviorBySession.set(pet.sessionId, dirRes);
        }

        const pool = ensureTrailPool(pet.sessionId);
        pool.update(dtSec);

        // Stage 4 + Stage 5: Smooth crystal follow & sand emission (mini crystals for Resident Bots; primary crystal for regular pets)
        const coords = computeDrawCoordinates(pet);
        const spring = updateCrystalSpring(pet, coords, dtSec);
        const fam = insignia.resolveModelFamily(pet.model, pet.agent);
        const effB = resolveEffectiveBehaviorForPet(pet, meta);
        const effBasePose = basePoseName(effB?.pose || pet.pose);
        const speedPxPerSec = M.max(M.hypot(pet.vx || 0, pet.vy || 0), M.hypot(spring.vx, spring.vy));
        const isPetSleeping =
          isSleeping() ||
          pet.stage === 'retiring' ||
          pet.stage === 'retired' ||
          pet.stage === 'post_review_resting' ||
          effBasePose === 'sleep';

        const isResBot = Boolean(meta.isResident || pet.isResident);
        const resActiveSessions = isResBot && Array.isArray(meta.activeBotSessions) ? meta.activeBotSessions : [];

        if (isFn(insignia.emitFromCrystal)) {
          // Stage 7: ALWAYS emit sand from the permanent BIG crystal (including Resident Bots!)
          const emitted = insignia.emitFromCrystal(
            pool,
            spring.x,
            spring.y,
            spring.vx || pet.vx || 0,
            spring.vy || pet.vy || 0,
            fam,
            dtSec,
            {
              theme: themeKey,
              sleeping: isPetSleeping,
              inJumpArc: Boolean(pet.inJumpArc),
              isFlying: Boolean(pet.species === 'pi' && pet.surfaceKind === 'air'),
              speedPxPerSec,
            }
          );
          if (emitted > 0) recordFreshGrainOrigins(pool, spring);

          // Resident Bots with active chats ALSO emit finer sand from their satellite mini crystals around (spring.x, spring.y)
          if (isResBot && resActiveSessions.length > 0 && !isPetSleeping) {
            const miniPosList = computeMiniCrystalPositionsFallback(
              spring.x,
              spring.y,
              resActiveSessions,
              nowSec,
              pet,
              coords
            );
            for (let mi = 0; mi < miniPosList.length; mi += 1) {
              const mc = miniPosList[mi];
              insignia.emitFromCrystal(
                pool,
                mc.x,
                mc.y,
                pet.vx || 0,
                pet.vy || 0,
                mc.family,
                dtSec,
                {
                  theme: themeKey,
                  sleeping: false,
                  ambientRate: 1.8,
                  fastRate: 8.0,
                  inJumpArc: Boolean(pet.inJumpArc),
                  isFlying: Boolean(pet.species === 'pi' && pet.surfaceKind === 'air'),
                  speedPxPerSec,
                }
              );
            }
          }
        }
      }

      // Stage 4: Step Pixel Comic Speech-Bubble Engine (0 DOM reads, cached tooltip rect!)
      if (bubbleManager && visiblePets.length > 0) {
        const bubblePets = new Array(visiblePets.length);
        for (let i = 0; i < visiblePets.length; i += 1) {
          bubblePets[i] = buildBubblePetPayload(visiblePets[i]);
        }
        bubbleManager.step(bubblePets, buildBubbleWorldCtx(), dtSec);
      }

      notifyActiveCountMaybe();
    }

    // --- Canvas2D Full-Window Renderer ---
    function computeDrawCoordinates(pet) {
      let drawX = pet.x;
      let drawY = pet.y;
      let portal = null;
      let useClip = false;

      if (pet.stage === 'retiring' || pet.stage === 'spawning') {
        portal = controller.getPortalForSession(pet.sessionId) || terrainPhysics.resolveHomePortal(terrain, pet.projectKey);
        if (pet.isResident) {
          const botAnchor = resolveAnchorsForPet(pet.sessionId)?.sidebar;
          if (botAnchor) {
            const leftWall = terrain.walls?.find((w) => w.role === 'leftSidebar');
            const leftX = leftWall ? leftWall.x1 : (portal?.x || 260);
            portal = {
              x: leftX,
              y: clamp(M.round(botAnchor.top + botAnchor.height * 0.5), (terrain.tabBarY || 38) + 14, (terrain.statusBarY || vh - 24) - 14),
              edge: 'left',
              surfaceId: leftWall?.id || portal?.surfaceId || 'wall:left-sidebar',
            };
          }
        }
        useClip = Boolean(portal);
        if (portal) {
          if (portal.edge === 'top') {
            drawX = pet.stage === 'retiring' ? portal.x : pet.x;
            if (pet.stage === 'retiring') {
              drawY = pet.retireSubphase === 'farewell'
                ? portal.y + 42
                : portal.y + 42 - pet.clipProgress * 72;
            } else {
              // P2-5: Smoothly slide from hidden behind top tab bar into exact pet.y (zero vertical snap!)
              drawY = (portal.y - 26) * pet.clipProgress + pet.y * (1 - pet.clipProgress);
            }
          } else {
            if (pet.stage === 'retiring') {
              drawY = portal.y + 14;
              drawX = pet.retireSubphase === 'farewell'
                ? portal.x + 28
                : portal.x + 28 - pet.clipProgress * 66;
            } else {
              // P2-5: Follow smooth FSM pet.y (for floor-only dragon/whale, already aligned to statusBarY -> 0px snap!)
              drawY = pet.y;
              drawX = (portal.x - 38) * pet.clipProgress + pet.x * (1 - pet.clipProgress);
            }
          }
        }
      }

      return { drawX, drawY, portal, useClip };
    }

    function computeMiniCrystalPositionsFallback(cx, cy, activeSessions, timeSec, pet, coords = null) {
      if (!Array.isArray(activeSessions) || activeSessions.length === 0) return [];
      const petCenterX = coords ? coords.drawX : pet.x;
      const petCenterY = (coords ? coords.drawY : pet.y) - 26;
      if (isFn(insignia.computeMiniSessionCrystalPositions)) {
        return insignia.computeMiniSessionCrystalPositions(cx, cy, activeSessions, timeSec, {
          aroundMainCrystal: true,
          petCenterX,
          petCenterY,
          orientation: pet.surfaceOrientation,
          facing: pet.facing,
          viewportW: vw,
          viewportH: vh,
          viewportBounds: getCrystalViewportBounds(),
        });
      }
      const n = M.min(4, activeSessions.length);
      const orient = String(pet.surfaceOrientation || 'floor').toLowerCase();
      const awaySign =
        orient === 'wall-left' ? 1 : orient === 'wall-right' ? -1 : cx >= petCenterX ? 1 : -1;
      const out = [];
      for (let i = 0; i < n; i += 1) {
        const s = activeSessions[i];
        const fam = insignia.resolveModelFamily(s?.model, s?.agent || s?.agentType || pet.agent);
        let mx;
        let my;
        if (n === 1) {
          mx = cx + awaySign * 21.5;
          my = cy - 4;
        } else if (n === 2) {
          mx = cx + awaySign * 20.5;
          my = cy + (i === 0 ? -11 : 9.5);
        } else {
          const halfSpan = n === 3 ? 56 : 67.5;
          const r = n === 3 ? 22.5 : 24.5;
          const rad = ((-halfSpan + (halfSpan * 2 * i) / (n - 1)) * M.PI) / 180;
          mx = cx + awaySign * M.cos(rad) * r;
          my = cy + M.sin(rad) * r;
        }
        out.push({
          sessionId: s?.sessionId || '',
          x: M.round(mx * 10) / 10,
          y: M.round(my * 10) / 10,
          family: fam,
        });
      }
      return out;
    }

    function pushDirtyRect(list, x, y, w, h) {
      const x0 = clamp(M.floor(x) - 1, 0, vw);
      const y0 = clamp(M.floor(y) - 1, 0, vh);
      const x1 = clamp(M.ceil(x + w) + 1, 0, vw);
      const y1 = clamp(M.ceil(y + h) + 1, 0, vh);
      const rw = x1 - x0;
      const rh = y1 - y0;
      if (rw > 0 && rh > 0) list.push({ x: x0, y: y0, w: rw, h: rh });
    }

    // Coalesce overlapping / touching dirty rects so clearRect never double-clears pixels or inflates area ratio!
    function mergeDirtyRects(rects) {
      if (!rects || rects.length <= 1) return rects || [];
      const merged = [];
      for (let i = 0; i < rects.length; i += 1) {
        let cur = rects[i];
        let didMerge = true;
        while (didMerge) {
          didMerge = false;
          for (let j = merged.length - 1; j >= 0; j -= 1) {
            const m = merged[j];
            const ax2 = cur.x + cur.w;
            const ay2 = cur.y + cur.h;
            const bx2 = m.x + m.w;
            const by2 = m.y + m.h;
            // Overlap or within 6px margin
            if (cur.x <= bx2 + 6 && ax2 + 6 >= m.x && cur.y <= by2 + 6 && ay2 + 6 >= m.y) {
              const ux = M.min(cur.x, m.x);
              const uy = M.min(cur.y, m.y);
              const uw = M.max(ax2, bx2) - ux;
              const uh = M.max(ay2, by2) - uy;
              const unionArea = uw * uh;
              const sumArea = cur.w * cur.h + m.w * m.h;
              if (unionArea <= sumArea + 4096) {
                cur = { x: ux, y: uy, w: uw, h: uh };
                merged.splice(j, 1);
                didMerge = true;
              }
            }
          }
        }
        merged.push(cur);
      }
      return merged;
    }

    function computeDirtyAreaApprox(rects) {
      let sum = 0;
      for (let i = 0; i < rects.length; i += 1) {
        sum += rects[i].w * rects[i].h;
      }
      return sum;
    }

    function pushAnchorDirtyRects(list, anchors, petPoint, sidebarArcLift = null) {
      if (!anchors) return;
      if (anchors.pane) {
        pushDirtyRect(list, anchors.pane.left - 4, anchors.pane.top - 4, anchors.pane.width + 8, anchors.pane.height + 8);
      }
      if (anchors.tab) {
        const r = anchors.tab;
        pushDirtyRect(list, r.left - 4, r.top - 4, r.width + 8, r.height + 8);
        if (!anchors.sidebar && petPoint) {
          const tx = r.left + r.width * 0.5;
          const ty = r.bottom;
          const minX = M.min(petPoint.x, tx) - 44;
          const maxX = M.max(petPoint.x, tx) + 44;
          const minY = M.min(petPoint.y, ty) - 16;
          const maxY = M.max(petPoint.y, ty) + 16;
          pushDirtyRect(list, minX, minY, maxX - minX, maxY - minY);
        }
      }
      if (anchors.sidebar) {
        const r = anchors.sidebar;
        pushDirtyRect(list, r.left - 4, r.top - 4, r.width + 8, r.height + 8);
        if (petPoint) {
          const tx = r.right;
          const ty = r.top + r.height * 0.5;
          const liftPad = Number.isFinite(sidebarArcLift) ? M.max(56, M.ceil(sidebarArcLift) + 12) : 56;
          const minX = M.min(petPoint.x, tx) - 16;
          const maxX = M.max(petPoint.x, tx) + 16;
          const minY = M.min(petPoint.y, ty) - liftPad;
          const maxY = M.max(petPoint.y, ty) + 16;
          pushDirtyRect(list, minX, minY, maxX - minX, maxY - minY);
        }
      }
    }

    function buildSceneDirtyKey(pets, animTick) {
      // P1-1 + Stage 4 + Stage 5: Key trails to quantized latestSimTimeSec (30Hz) + comic bubble signature + hover fade + resident mini crystals
      const bubbleSig = bubbleManager ? bubbleManager.getRenderSignature() : 'none';
      const hlFadeQ = `${M.round(hoverHighlightAlpha * 20)}:${fadingHighlight ? M.round(fadingHighlight.alpha * 20) : 0}`;
      const dragSig = dragState?.active
        ? `${dragState.sessionId}:${dragState.hoverPreview?.kind || ''}:${dragState.hoverPreview?.x || 0},${dragState.hoverPreview?.y || 0}`
        : '';
      let key = `${opts.theme}|${opts.renderMode}|${vw}x${vh}@${dpr.toFixed(2)}|${hoveredSessionId || ''}|${lastHoverBeamMeta.sidebarBeamOriginPetId || ''}:${lastHoverBeamMeta.twoHopBotChain ? 1 : 0}|${hlFadeQ}|${dragSig}|${hasAnyActiveTrail() || interactionFxPool.activeCount() > 0 ? latestSimTimeSec.toFixed(3) : '0'}|${bubbleSig}`;
      scratchEffBehaviors.clear();
      for (let i = 0; i < pets.length; i += 1) {
        const p = pets[i];
        const meta = petMeta.get(p.sessionId);
        const resCnt = meta?.isResident && Array.isArray(meta.activeBotSessions) ? meta.activeBotSessions.length : 0;
        const piAir = p.species === 'pi' && (p.surfaceKind === 'air' || Boolean(p.dragging) || Boolean(p.inJumpArc) || Boolean(p.inTossFall));
        const resting = !piAir && p.stage === 'post_review_resting' && M.hypot(p.vx, p.vy) < 0.5 && !p.cue && !p.greeting && !p.dragging && !p.inTossFall && !p.passingState && resCnt === 0;
        const petTick = resting ? M.floor(animTick / 8) : animTick;
        const effB = resolveEffectiveBehaviorForPet(p, meta);
        scratchEffBehaviors.set(p.sessionId, effB);
        const bPose = effB ? effB.pose : p.pose;
        const bSym = effB ? effB.sym : p.sym;
        const sp = crystalSprings.get(p.sessionId);
        const cxq = sp ? sp.x.toFixed(1) : '0';
        const cyq = sp ? sp.y.toFixed(1) : '0';
        const at = p.animTransform;
        const atSig =
          at && (at.scaleX !== 1 || at.scaleY !== 1 || at.rotateRad !== 0 || at.offsetX !== 0 || at.offsetY !== 0)
            ? `${at.scaleX},${at.scaleY},${at.rotateRad},${at.offsetX},${at.offsetY}`
            : '';
        key += `;${p.sessionId}:${p.x.toFixed(1)},${p.y.toFixed(1)},${cxq},${cyq},${bPose},${bSym},${p.facing},${p.surfaceKind || ''},${p.surfaceOrientation},${p.stage},${p.clipProgress.toFixed(2)},${p.greenStar ? 1 : 0},${p.subagentCount},${resCnt},${p.stackIndex || 0},${p.inStackHop ? 1 : 0},${p.dragging ? 1 : 0},${p.inTossFall ? 1 : 0},${p.passingState?.mode || ''},${p.greeting?.choreography || ''},${atSig},${petTick}`;
      }
      return key;
    }

    function renderFrame(timeMs, force = false, renderOpts = null) {
      if (disposed || !ctx) return;
      const perfNow = nowPerf();
      updateHoverFadeState(perfNow);
      const pets = getVisiblePetsZeroAlloc(scratchVisiblePets);
      const animTick = M.floor((timeMs / 1000) * ANIM_TICK_HZ);

      if (pets.length === 0 && !hasAnyActiveTrail() && interactionFxPool.activeCount() === 0 && !fadingHighlight && !(bubbleManager && bubbleManager.hasActiveBubbles())) {
        if (lastSceneKey !== 'EMPTY') {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          metrics.fullClears += 1;
          prevDirtyRects = [];
          forceFullClear = true;
          lastSceneKey = 'EMPTY';
          syncHitboxes([], true);
          hideTooltip();
        }
        return;
      }

      const sceneKey = buildSceneDirtyKey(pets, animTick);
      if (!force && sceneKey === lastSceneKey) {
        metrics.skippedFrames += 1;
        return;
      }
      lastSceneKey = sceneKey;
      metrics.drawCalls += 1;
      metrics.recentFrameTimestamps.push(perfNow);
      while (metrics.recentFrameTimestamps.length > 0 && perfNow - metrics.recentFrameTimestamps[0] > 1000) {
        metrics.recentFrameTimestamps.shift();
      }

      const light = isLightTheme(opts.theme);
      const themeKey = light ? 'light' : 'dark';

      // Stage 5 + Stage 12 Dirty-Rect Clearing in exact physical backing-store pixels (0 sub-pixel seams on 1.37x/1.5x DPR!)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const viewportArea = M.max(1, vw * vh);
      const prevDirtyArea = computeDirtyAreaApprox(prevDirtyRects);
      if (!forceFullClear && prevDirtyRects.length > 0 && prevDirtyArea < viewportArea * DIRTY_CLEAR_AREA_RATIO) {
        for (let d = 0; d < prevDirtyRects.length; d += 1) {
          const dr = prevDirtyRects[d];
          const px0 = clamp(M.floor(dr.x * dpr), 0, canvas.width);
          const py0 = clamp(M.floor(dr.y * dpr), 0, canvas.height);
          const px1 = clamp(M.ceil((dr.x + dr.w) * dpr), 0, canvas.width);
          const py1 = clamp(M.ceil((dr.y + dr.h) * dpr), 0, canvas.height);
          if (px1 > px0 && py1 > py0) {
            ctx.clearRect(px0, py0, px1 - px0, py1 - py0);
          }
        }
        metrics.dirtyRectClears += 1;
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        metrics.fullClears += 1;
        forceFullClear = false;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      const nextDirtyRects = [];

      // Index visible pets + count (species, family) collisions using stage-scoped scratch containers (P2-6)
      const petById = scratchPetById;
      const familyCounts = scratchFamilyCounts;
      const posById = scratchPosById;
      petById.clear();
      familyCounts.clear();
      posById.clear();
      for (let i = 0; i < pets.length; i += 1) {
        const p = pets[i];
        petById.set(p.sessionId, p);
        const fam = insignia.resolveModelFamily(p.model, p.agent);
        const ck = `${p.species}|${fam.id}`;
        familyCounts.set(ck, (familyCounts.get(ck) || 0) + 1);
        posById.set(p.sessionId, computeDrawCoordinates(p));
      }

      // Layer 1: Zero-Reflow Canvas2D Related-UI Highlighting for Hovered Pet
      // Stage 12: Exact 2-Hop Chain for Bot-Spawned Workers (Worker Pet -> Owner Bot Pet -> Left Sidebar Exact Bot Card)
      const hoveredPet = hoveredSessionId ? petById.get(hoveredSessionId) || null : null;
      if (hoveredPet) {
        const anchors = resolveAnchorsForPet(hoveredPet.sessionId);
        const hCoords = posById.get(hoveredPet.sessionId);
        const hFam = insignia.resolveModelFamily(hoveredPet.model, hoveredPet.agent);
        const hSp = SPECIES_DISPLAY[hoveredPet.species] || SPECIES_DISPLAY.clawd;
        const hColor = hFam?.palette?.primary || hSp.accent;
        const petPt = hCoords ? { x: hCoords.drawX, y: hCoords.drawY - 24 } : null;
        const alpha = hoverHighlightAlpha || 0.55;

        const relayInfo = resolveParentRelayPet(hoveredPet, petById);
        if (relayInfo && relayInfo.parentPet) {
          const relayPet = relayInfo.parentPet;
          const isParentBot = relayInfo.isParentBot;
          const parentAnchorsRaw = resolveAnchorsForPet(relayPet.sessionId);
          const relayCoords = posById.get(relayPet.sessionId);
          const parentPt = relayCoords ? { x: relayCoords.drawX, y: relayCoords.drawY - 24 } : null;
          const parentFam = insignia.resolveModelFamily(relayPet.model, relayPet.agent);
          const parentSp = SPECIES_DISPLAY[relayPet.species] || SPECIES_DISPLAY.clawd;
          const parentColor = parentFam?.palette?.primary || parentSp.accent;

          // Branch 2 — Worker's Direct Session Line ("另外一条线直接连接到对应的会话"):
          // Connects W directly to W's OWN session sidebar row / tab / pane (NEVER parent Bot card!).
          const workerOwnAnchors = {
            sidebar: anchors?.sidebar || null,
            tab: anchors?.tab || null,
            pane: anchors?.pane || null,
          };
          const relayBlocksDirectBeam = Boolean(
            workerOwnAnchors.sidebar &&
              parentPt &&
              petPt &&
              parentPt.x < petPt.x &&
              parentPt.x > workerOwnAnchors.sidebar.right
          );
          const workerSidebarArcLift = relayBlocksDirectBeam ? 112 : null;
          const drewWorkerUi = drawHoverHighlights(
            ctx,
            workerOwnAnchors,
            petPt,
            hColor,
            timeMs,
            light,
            alpha,
            workerSidebarArcLift != null ? { sidebarArcLift: workerSidebarArcLift } : null
          );
          if (drewWorkerUi) {
            pushAnchorDirtyRects(nextDirtyRects, workerOwnAnchors, petPt, workerSidebarArcLift);
          }

          // Branch 1 (Hop 2) — Parent Pet P ---> P's OWN Sidebar Bot Card OR P's OWN Session Sidebar/Tab + Relay Ring
          const parentRelayAnchors = {
            sidebar: parentAnchorsRaw?.sidebar || null,
            tab: isParentBot ? null : parentAnchorsRaw?.tab || null,
            pane: null,
          };
          let drewRelayUi = false;
          if ((parentRelayAnchors.sidebar || parentRelayAnchors.tab) && parentPt) {
            drewRelayUi = drawHoverHighlights(ctx, parentRelayAnchors, parentPt, parentColor, timeMs, light, alpha);
            if (drewRelayUi) {
              pushAnchorDirtyRects(nextDirtyRects, parentRelayAnchors, parentPt);
            }
          }
          if (parentPt) {
            drawRelayGlowRing(ctx, parentPt, parentColor, timeMs, light, alpha);
            pushDirtyRect(nextDirtyRects, parentPt.x - 34, parentPt.y - 34, 68, 68);
          }

          const hasParentUi = Boolean(parentRelayAnchors.sidebar || parentRelayAnchors.tab);
          lastHoverHighlightAnchors = {
            sidebar: Boolean(parentRelayAnchors.sidebar || workerOwnAnchors.sidebar),
            tab: Boolean(workerOwnAnchors.tab || parentRelayAnchors.tab),
            pane: Boolean(workerOwnAnchors.pane),
          };
          lastHoverBeamMeta = {
            sidebarBeamOriginPetId: parentRelayAnchors.sidebar
              ? relayPet.sessionId
              : workerOwnAnchors.sidebar
              ? hoveredPet.sessionId
              : null,
            parentRelayPetId: relayPet.sessionId,
            parentRelayIsBot: isParentBot,
            parentRelayChain: hasParentUi,
            parentRelayAnchors: {
              sidebar: Boolean(parentRelayAnchors.sidebar),
              tab: Boolean(parentRelayAnchors.tab),
            },
            workerDirectSessionAnchors: {
              sidebar: Boolean(workerOwnAnchors.sidebar),
              tab: Boolean(workerOwnAnchors.tab),
              pane: Boolean(workerOwnAnchors.pane),
            },
            twoHopBotChain: Boolean(isParentBot && parentRelayAnchors.sidebar),
          };
          if (drewWorkerUi || drewRelayUi) {
            metrics.hoverHighlightDraws += 1;
          }
        } else {
          const drewAny = drawHoverHighlights(ctx, anchors, petPt, hColor, timeMs, light, alpha);
          lastHoverHighlightAnchors = {
            sidebar: Boolean(anchors?.sidebar),
            tab: Boolean(anchors?.tab),
            pane: Boolean(anchors?.pane),
          };
          lastHoverBeamMeta = {
            sidebarBeamOriginPetId: anchors?.sidebar ? hoveredPet.sessionId : null,
            parentRelayPetId: null,
            parentRelayIsBot: false,
            parentRelayChain: false,
            parentRelayAnchors: { sidebar: false, tab: false },
            workerDirectSessionAnchors: {
              sidebar: Boolean(anchors?.sidebar),
              tab: Boolean(anchors?.tab),
              pane: Boolean(anchors?.pane),
            },
            twoHopBotChain: false,
          };
          if (drewAny) {
            metrics.hoverHighlightDraws += 1;
            pushAnchorDirtyRects(nextDirtyRects, anchors, petPt);
          }
        }
      } else {
        lastHoverHighlightAnchors = { sidebar: false, tab: false, pane: false };
        lastHoverBeamMeta = {
          sidebarBeamOriginPetId: null,
          parentRelayPetId: null,
          parentRelayIsBot: false,
          parentRelayChain: false,
          parentRelayAnchors: { sidebar: false, tab: false },
          workerDirectSessionAnchors: { sidebar: false, tab: false, pane: false },
          twoHopBotChain: false,
        };
        if (fadingHighlight && fadingHighlight.alpha > 0.01) {
          if (fadingHighlight.anchors) {
            drawHoverHighlights(
              ctx,
              fadingHighlight.anchors,
              fadingHighlight.petPoint,
              fadingHighlight.accentHex,
              timeMs,
              light,
              fadingHighlight.alpha,
              fadingHighlight.sidebarArcLift != null ? { sidebarArcLift: fadingHighlight.sidebarArcLift } : null
            );
            pushAnchorDirtyRects(nextDirtyRects, fadingHighlight.anchors, fadingHighlight.petPoint, fadingHighlight.sidebarArcLift);
          }
          if (fadingHighlight.relay && fadingHighlight.relay.botPoint) {
            const relAnch = fadingHighlight.relay.anchors || (fadingHighlight.relay.sidebar ? { sidebar: fadingHighlight.relay.sidebar, tab: null, pane: null } : null);
            if (relAnch && (relAnch.sidebar || relAnch.tab)) {
              drawHoverHighlights(
                ctx,
                relAnch,
                fadingHighlight.relay.botPoint,
                fadingHighlight.relay.botColor,
                timeMs,
                light,
                fadingHighlight.alpha
              );
              pushAnchorDirtyRects(nextDirtyRects, relAnch, fadingHighlight.relay.botPoint);
            }
            drawRelayGlowRing(
              ctx,
              fadingHighlight.relay.botPoint,
              fadingHighlight.relay.botColor,
              timeMs,
              light,
              fadingHighlight.alpha
            );
            pushDirtyRect(
              nextDirtyRects,
              fadingHighlight.relay.botPoint.x - 34,
              fadingHighlight.relay.botPoint.y - 34,
              68,
              68
            );
          }
        }
      }

      // Layer 2: Affiliation Tethers (on hover of ANY group member, plus brief dispatch pulse arc!)
      const drawnTethers = scratchDrawnTethers;
      drawnTethers.clear();
      for (let i = 0; i < pets.length; i += 1) {
        const pet = pets[i];
        const aff = pet.affiliation;
        if (!aff) continue;

        // Brief dispatch pulse arc when parent just dispatched a child
        if (pet.cue && pet.cue.kind === 'dispatch_nod_flag' && pet.cue.childSessionId) {
          const child = petById.get(pet.cue.childSessionId);
          if (child) {
            const pA = posById.get(pet.sessionId);
            const pB = posById.get(child.sessionId);
            const fam = insignia.resolveModelFamily(child.model, child.agent);
            const fromT = { x: pA.drawX, y: pA.drawY - 22 };
            const toT = { x: pB.drawX, y: pB.drawY - 22 };
            drawAffiliationSilkTether(
              ctx,
              fromT,
              toT,
              fam.palette.primary,
              '',
              timeMs,
              light,
              true
            );
            const tLift = clamp(M.hypot(toT.x - fromT.x, toT.y - fromT.y) * 0.22, 26, 92);
            pushDirtyRect(
              nextDirtyRects,
              M.min(fromT.x, toT.x) - 18,
              M.min(fromT.y, toT.y) - tLift - 18,
              M.abs(toT.x - fromT.x) + 36,
              M.abs(toT.y - fromT.y) + tLift + 36
            );
          }
        }

        // Hover silk tether for affiliated group (Branch 1 Hop 1: Worker <-> Parent Bot OR Parent Session Pet!)
        const relayRes = resolveParentRelayPet(pet, petById);
        const resolvedParentPet =
          relayRes?.parentPet || (aff.parentSessionId && petById.get(aff.parentSessionId)) || null;
        const isHoveredGroupMember = Boolean(
          hoveredPet &&
            (hoveredPet.sessionId === pet.sessionId ||
              (resolvedParentPet && hoveredPet.sessionId === resolvedParentPet.sessionId) ||
              lifecycleMod.areAffiliated(hoveredPet, pet))
        );
        if (isHoveredGroupMember && resolvedParentPet) {
          const parentId = resolvedParentPet.sessionId;
          const tk = `${parentId}->${pet.sessionId}`;
          if (!drawnTethers.has(tk)) {
            drawnTethers.add(tk);
            const parentPos = posById.get(parentId);
            const childPos = posById.get(pet.sessionId);
            const meta = petMeta.get(pet.sessionId) || {};
            const pBotMeta = petMeta.get(parentId) || {};
            const parentMeta = SPECIES_DISPLAY[resolvedParentPet.species] || SPECIES_DISPLAY.cat;
            const fam = insignia.resolveModelFamily(pet.model, pet.agent);
            const isParentBot = Boolean(relayRes?.isParentBot || aff.ownerKind === 'bot');
            const rawSessionOwner = String(
              meta.ownerName || aff.ownerName || pBotMeta.sessionName || pBotMeta.label || parentMeta.agentLabel || '主会话'
            ).trim();
            const shortSessionOwner =
              rawSessionOwner.length > 14 ? `${rawSessionOwner.slice(0, 13)}…` : rawSessionOwner;
            const tetherLabel = isParentBot
              ? `由 ${meta.ownerName || pBotMeta.botName || aff.ownerName || aff.ownerBot || 'Bot'} 派发`
              : `隶属 · ${shortSessionOwner} 派发`;
            const fromT = { x: parentPos.drawX, y: parentPos.drawY - 22 };
            const toT = { x: childPos.drawX, y: childPos.drawY - 22 };
            drawAffiliationSilkTether(
              ctx,
              fromT,
              toT,
              fam.palette.primary,
              tetherLabel,
              timeMs,
              light,
              false
            );
            const tLift = clamp(M.hypot(toT.x - fromT.x, toT.y - fromT.y) * 0.22, 26, 92);
            pushDirtyRect(
              nextDirtyRects,
              M.min(fromT.x, toT.x) - 96,
              M.min(fromT.y, toT.y) - tLift - 34,
              M.abs(toT.x - fromT.x) + 192,
              M.abs(toT.y - fromT.y) + tLift + 68
            );
          }
        }
      }

      // Layer 3: Affiliation Halos + Verbatim 1:1 Pixel Mascot Sprites + Crystals + Subagent Stars
      // Stage 8 Render Layer Order: grounded/base (0) -> stacked riders ascending (1..3) -> polite_pass_go (10) -> dragged pet LAST on top (20)!
      const orderedPets = scratchSortedPets;
      orderedPets.length = 0;
      for (let i = 0; i < pets.length; i += 1) orderedPets.push(pets[i]);
      orderedPets.sort(comparePetRenderLayer);
      let drewDropIndicator = false;
      const drawDropIndicatorNow = () => {
        if (drewDropIndicator || !dragState?.active || dragState.hoverPreview?.kind !== 'stack') return;
        drewDropIndicator = true;
        const hp = dragState.hoverPreview;
        const draggedP = petById.get(dragState.sessionId);
        const dFam = draggedP ? insignia.resolveModelFamily(draggedP.model, draggedP.agent) : null;
        const dSp = draggedP ? SPECIES_DISPLAY[draggedP.species] || SPECIES_DISPLAY.clawd : SPECIES_DISPLAY.clawd;
        const indColor = dFam?.palette?.primary || dSp.accent || '#60A5FA';
        if (isFn(insignia.drawStackDropIndicator)) {
          insignia.drawStackDropIndicator(ctx, hp.x, hp.y - 6, indColor, timeMs, {
            theme: themeKey,
            width: hp.width || 42,
          });
        } else {
          // Crisp zero-blur pixel-art dashed bracket + pulsing down chevron fallback
          const bob = M.round(M.sin(timeMs * 0.008) * 2);
          const ix = M.round(hp.x);
          const iy = M.round(hp.y - 6 + bob);
          const halfW = M.max(14, M.round((hp.width || 40) * 0.45));
          const prevA = ctx.globalAlpha;
          ctx.globalAlpha = 0.92;
          ctx.fillStyle = indColor;
          ctx.fillRect(ix - halfW, iy, 6, 2);
          ctx.fillRect(ix + halfW - 6, iy, 6, 2);
          ctx.fillRect(ix - 3, iy - 6, 7, 2);
          ctx.fillRect(ix - 2, iy - 4, 5, 2);
          ctx.fillRect(ix - 1, iy - 2, 3, 2);
          ctx.globalAlpha = prevA;
        }
        pushDirtyRect(nextDirtyRects, hp.x - 42, hp.y - 36, 84, 52);
      };

      for (let i = 0; i < orderedPets.length; i += 1) {
        const pet = orderedPets[i];
        if (pet.dragging) drawDropIndicatorNow();
        const coords = posById.get(pet.sessionId);
        let { drawX, drawY, portal, useClip } = coords;
        // Stage 18: polite_pass_go micro-arch is already integrated smoothly into pet.x/pet.y by FSM (zero double-offset & zero end snap!)
        const fam = insignia.resolveModelFamily(pet.model, pet.agent);
        const meta = petMeta.get(pet.sessionId) || {};

        // Portal doorway glow when emerging or retiring
        if (useClip && portal && (pet.stage === 'retiring' || pet.stage === 'spawning')) {
          const glowAlpha = pet.stage === 'retiring' ? 0.85 * (1 - pet.clipProgress * 0.45) : 0.85 * pet.clipProgress;
          const glintPortal =
            pet.stage === 'spawning' && portal.edge !== 'top'
              ? { ...portal, y: drawY - 14 }
              : portal;
          drawPortalDoorwayGlint(ctx, glintPortal, glowAlpha, timeMs, fam.palette.primary);
        }

        safeTry(() => ctx.save?.());

        // Real Canvas Clip Mask for Spawn-From-Behind & Retire-Behind-UI!
        if (useClip && portal && isFn(ctx.beginPath) && isFn(ctx.rect) && isFn(ctx.clip)) {
          ctx.beginPath();
          if (portal.edge === 'top') {
            ctx.rect(0, portal.y, vw, M.max(0, vh - portal.y));
          } else {
            ctx.rect(portal.x, 0, M.max(0, vw - portal.x), vh);
          }
          ctx.clip();
        }

        // Dynamic Grounded Contact Shadow (including altitude-shrinking projected shadow for jump arcs & flying Pi!)
        const projectedShadowY = drawDynamicContactShadow(ctx, pet, drawX, drawY, terrain, light);
        if (projectedShadowY !== null) {
          metrics.contactShadowDraws += 1;
          if (projectedShadowY > drawY + 10) {
            pushDirtyRect(nextDirtyRects, drawX - 30, projectedShadowY - 8, 60, 18);
          }
        }

        // Resolve behavior, surface orientation, rotation & micro-motion BEFORE drawing halo so halo aligns strictly with feet!
        const effBehavior = scratchEffBehaviors.has(pet.sessionId)
          ? scratchEffBehaviors.get(pet.sessionId)
          : resolveEffectiveBehaviorForPet(pet, meta);
        const mirror = resolveSpriteMirror(pet);
        const isWall = pet.surfaceOrientation === 'wall-left' || pet.surfaceOrientation === 'wall-right';

        let rot = 0;
        if (pet.dragging) {
          // Stage 8: Smooth pendulum swing rotation proportional to horizontal drag velocity!
          rot = clamp(-(pet.dragVx || 0) * 0.00075, -0.34, 0.34);
        } else if (pet.stage !== 'retiring' && pet.stage !== 'spawning') {
          if (pet.surfaceOrientation === 'wall-left') {
            rot = M.PI * 0.5;
          } else if (pet.surfaceOrientation === 'wall-right') {
            rot = -M.PI * 0.5;
          } else if (pet.species === 'pi' && pet.surfaceKind === 'air') {
            rot = clamp((pet.vy / 200) * 0.22 * (pet.facing === 'left' ? -1 : 1), -0.24, 0.24);
          } else if (pet.inJumpArc || pet.inTossFall) {
            rot = clamp((pet.vy / 420) * 0.22 * (pet.facing === 'left' ? -1 : 1), -0.22, 0.22);
          }
        }

        // Apply subtle expressive micro-motion when stationed on floors (zero drift on walls or portal clips)
        const mm = !isWall && !pet.inJumpArc && !useClip ? effBehavior?.microMotion || null : null;
        const mmX = mm ? M.round(mm.leanX || 0) : 0;
        const mmY = mm ? M.round((mm.bobY || 0) + (mm.hopY || 0)) : 0;

        // Foot-Aligned Rotated Affiliation Disc (0px protrusion into left/right sidebar on walls!)
        const hasAffiliation = Boolean(
          pet.affiliation &&
          (pet.affiliation.ownerKind === 'session' ||
            pet.affiliation.ownerKind === 'bot' ||
            pet.affiliation.groupId)
        );
        if (hasAffiliation && pet.stage !== 'retiring') {
          const haloColor = meta.projectColor || fam.palette.primary;
          safeTry(() => ctx.save?.());
          if (isFn(ctx.translate)) ctx.translate(M.round(drawX + mmX), M.round(drawY + mmY));
          if (rot !== 0 && isFn(ctx.rotate)) ctx.rotate(rot);
          if (isWall && isFn(ctx.beginPath) && isFn(ctx.rect) && isFn(ctx.clip)) {
            // Clip strictly to workspace side of wall border (local y <= 0 -> 0px protrusion into sidebar!)
            ctx.beginPath();
            ctx.rect(-40, -18, 80, 18);
            ctx.clip();
          }
          if (isWall) {
            insignia.drawAffiliationHalo(ctx, 0, -3, haloColor, timeMs, {
              scale: 1.0,
              radiusX: 19,
              radiusY: 3.5,
              theme: themeKey,
              clipBelowFoot: true,
            });
          } else if (pet.surfaceKind === 'air') {
            insignia.drawAffiliationHalo(ctx, 0, -1, haloColor, timeMs, {
              scale: 1.0,
              radiusX: 17,
              radiusY: 4.5,
              theme: themeKey,
            });
          } else {
            insignia.drawAffiliationHalo(ctx, 0, -1, haloColor, timeMs, {
              scale: 1.05,
              radiusX: 20,
              radiusY: 5.5,
              theme: themeKey,
            });
          }
          safeTry(() => ctx.restore?.());
        }

        // Build / fetch cached 60x54 verbatim sprite tile driven by behaviorDirector
        const piAirborne = pet.species === 'pi' && (pet.surfaceKind === 'air' || Boolean(pet.dragging) || Boolean(pet.inJumpArc) || Boolean(pet.inTossFall));
        const noShadow = piAirborne || isWall || pet.inJumpArc || pet.inTossFall || pet.dragging || pet.surfaceKind === 'stack' || pet.stage === 'retiring';
        const rawEffectivePose = effBehavior?.pose || pet.pose || (pet.species === 'pi' ? (pet.surfaceKind === 'air' ? 'idle:hover' : 'idle:crest') : 'idle');
        const effectivePose =
          pet.species === 'pi' && !meta?.forcedPose && behaviorDirectorMod && isFn(behaviorDirectorMod.sanitizePiPoseForSurface) && (pet.surfaceKind === 'air' || pet.surfaceKind === 'floor' || pet.surfaceKind === 'stack')
            ? behaviorDirectorMod.sanitizePiPoseForSurface(rawEffectivePose, pet.surfaceKind, {
                dragging: Boolean(pet.dragging),
                nearLedgeEdge: Boolean(effBehavior?.beatKind === 'edge_dangle'),
                isMoving: M.hypot(pet.vx || 0, pet.vy || 0) > 12,
              })
            : rawEffectivePose;
        const rigOpts = effBehavior?.rigOpts || {};
        const effectiveSym = effBehavior?.sym !== undefined ? effBehavior.sym : (pet.sym || '');
        const isMovingFast = pet.inJumpArc || pet.inDrop || M.hypot(pet.vx || 0, pet.vy || 0) > 12;
        const effectiveBlink = isMovingFast ? '' : (rigOpts.blinkStage || pet.blinkStage || '');
        const effectiveBreath = isMovingFast ? false : Boolean(rigOpts.breath);
        const effectiveEar = isMovingFast ? '' : (rigOpts.earTwitch || '');
        const effectiveClaw = isMovingFast ? '' : (rigOpts.clawSnap || '');
        const effectiveTick =
          pet.stage === 'post_review_resting' && !piAirborne && M.hypot(pet.vx, pet.vy) < 0.5
            ? M.floor(animTick / 6)
            : animTick;
        const rMode = pet.species === 'pi' ? 'native32' : opts.renderMode;
        const baseEffectivePose = basePoseName(effectivePose);
        const storyCycle = STORY_POSE_CYCLE[baseEffectivePose] || 0;
        const poseMod =
          storyCycle > 0
            ? storyCycle
            : effectivePose === 'walk' || effectivePose === 'idle' || effectivePose === 'idle:hover'
              ? 8
              : 12;
        const hasDirectorClipTick = rigOpts && Number.isFinite(Number(rigOpts.clipTick));
        const rawPoseTick =
          hasDirectorClipTick && (storyCycle > 0 || (baseEffectivePose !== 'walk' && baseEffectivePose !== 'idle'))
            ? M.max(0, M.floor(Number(rigOpts.clipTick)))
            : effectiveTick;
        const quantizedTick = rawPoseTick % poseMod;
        const piStanceKey = pet.species === 'pi' ? (piAirborne ? 'air' : 'gnd') : '';
        const tileKey = `${pet.species}|${rMode}|${piStanceKey}|${effectivePose}|${quantizedTick}|${mirror ? 1 : 0}|${effectiveBlink}|${effectiveBreath ? 1 : 0}|${effectiveEar}|${effectiveClaw}|${effectiveSym}|${noShadow ? 1 : 0}`;

        let cachedTile = spriteCache.get(tileKey);
        if (cachedTile) {
          metrics.cacheHits += 1;
        } else {
          metrics.cacheMisses += 1;
          const tile = spriteCache.createTile();
          const drawOpts = { clipTick: quantizedTick };
          if (mirror) drawOpts.mirror = true;
          if (effectiveBlink) drawOpts.blinkStage = effectiveBlink;
          if (effectiveBreath) drawOpts.breath = true;
          if (effectiveEar) drawOpts.earTwitch = effectiveEar;
          if (effectiveClaw) drawOpts.clawSnap = effectiveClaw;
          if (effectiveSym) drawOpts.sym = effectiveSym;
          if (noShadow) drawOpts.noShadow = true;
          if (pet.species === 'pi') drawOpts.airborne = piAirborne;
          drawVerbatimSpriteToTile(tile.ctx, pet.species, effectivePose, quantizedTick, drawOpts, opts.renderMode, rigs);
          spriteCache.set(tileKey, tile);
          cachedTile = tile.canvas;
        }

        // Stage 4: Draw Crystal-Emitted Falling Sand BEFORE Sprite & Floating Crystal (never obscures face or crystal facets!)
        const pool = trailPools.get(pet.sessionId);
        if (pool && pool.activeCount() > 0) {
          pool.draw(ctx, themeKey);
          if (isFn(pool.forEachActive)) {
            let minGx = Infinity;
            let minGy = Infinity;
            let maxGx = -Infinity;
            let maxGy = -Infinity;
            pool.forEachActive((g) => {
              if (g.x < minGx) minGx = g.x;
              if (g.x > maxGx) maxGx = g.x;
              if (g.y < minGy) minGy = g.y;
              if (g.y > maxGy) maxGy = g.y;
            });
            if (Number.isFinite(minGx)) {
              if (maxGx - minGx > 140 || maxGy - minGy > 140) {
                pool.forEachActive((g) => {
                  pushDirtyRect(nextDirtyRects, g.x - 6, g.y - 6, 12, 12);
                });
              } else {
                pushDirtyRect(nextDirtyRects, minGx - 6, minGy - 6, maxGx - minGx + 12, maxGy - minGy + 12);
              }
            }
          }
        }

        // Draw verbatim pixel sprite anchored uniformly at true feet baseline (TILE_ANCHOR_Y=50 -> 0.0px sink & 0.0px pop for Pi!)
        // Apply multi-phase interaction kinematics (feet-anchored scaleX/scaleY squash-stretch + body-center rotateRad tilt/flip + offsetX/offsetY!)
        const anchorY = TILE_ANCHOR_Y;
        const drawW = M.round(TILE_W * SPRITE_SCALE);
        const drawH = M.round(TILE_H * SPRITE_SCALE);
        const offX = -M.round(TILE_ANCHOR_X * SPRITE_SCALE);
        const offY = -M.round(anchorY * SPRITE_SCALE);
        const at = pet.animTransform;
        const atOffX = at ? Number(at.offsetX) || 0 : 0;
        const atOffY = at ? Number(at.offsetY) || 0 : 0;
        const atScaleX = at && Number.isFinite(at.scaleX) && at.scaleX > 0.2 ? at.scaleX : 1;
        const atScaleY = at && Number.isFinite(at.scaleY) && at.scaleY > 0.2 ? at.scaleY : 1;
        const atRot = at && Number.isFinite(at.rotateRad) ? at.rotateRad : 0;
        const hasAnimTransform = atOffX !== 0 || atOffY !== 0 || atScaleX !== 1 || atScaleY !== 1 || atRot !== 0;

        safeTry(() => ctx.save?.());
        if (isFn(ctx.translate)) ctx.translate(M.round(drawX + mmX + atOffX), M.round(drawY + mmY + atOffY));
        if (rot !== 0 && isFn(ctx.rotate)) ctx.rotate(rot);
        if (isWall && isFn(ctx.beginPath) && isFn(ctx.rect) && isFn(ctx.clip)) {
          // Keep wall-perched props (e.g. write notepad below paw baseline) strictly on the workspace side (0px sidebar spill!)
          ctx.beginPath();
          ctx.rect(-96, -110, 192, 110);
          ctx.clip();
        }
        // Pivot interaction tilt/360-flip cleanly around body center (0, -24), then squash/stretch cleanly from feet (0, 0)!
        if (atRot !== 0 && isFn(ctx.translate) && isFn(ctx.rotate)) {
          ctx.translate(0, -24);
          ctx.rotate(atRot);
          ctx.translate(0, 24);
        }
        if ((atScaleX !== 1 || atScaleY !== 1) && isFn(ctx.scale)) {
          ctx.scale(atScaleX, atScaleY);
        }
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(cachedTile, 0, 0, TILE_W, TILE_H, offX, offY, drawW, drawH);
        safeTry(() => ctx.restore?.());

        // Tight dirty bounds around actual visual sprite + transform/rotation/shadow footprint (merged cleanly before clear!)
        const txCenter = drawX + mmX + atOffX;
        const tyBase = drawY + mmY + atOffY;
        if (isWall) {
          pushDirtyRect(nextDirtyRects, txCenter - 96, tyBase - 68, 192, 136);
        } else if (hasAnimTransform && (M.abs(atRot) > 0.35 || atScaleX > 1.2 || atScaleY > 1.2 || M.abs(rot) > 0.15)) {
          // Exact 4-corner transformed AABB matching translate(txCenter,tyBase)->rotate(rot)->translate(0,-24)->rotate(atRot)->translate(0,24)->scale(atScaleX,atScaleY)
          const cosA = atRot !== 0 ? M.cos(atRot) : 1;
          const sinA = atRot !== 0 ? M.sin(atRot) : 0;
          const cosR = rot !== 0 ? M.cos(rot) : 1;
          const sinR = rot !== 0 ? M.sin(rot) : 0;
          const sx0 = offX * atScaleX;
          const sx1 = (offX + drawW) * atScaleX;
          const py0 = offY * atScaleY + 24;
          const py1 = (offY + drawH) * atScaleY + 24;
          let minWx = Infinity;
          let maxWx = -Infinity;
          let minWy = Infinity;
          let maxWy = -Infinity;
          for (let ci = 0; ci < 4; ci += 1) {
            const sx = (ci & 1) ? sx1 : sx0;
            const py = (ci & 2) ? py1 : py0;
            const rx1 = sx * cosA - py * sinA;
            const ry1 = sx * sinA + py * cosA - 24;
            const wx = txCenter + (rx1 * cosR - ry1 * sinR);
            const wy = tyBase + (rx1 * sinR + ry1 * cosR);
            if (wx < minWx) minWx = wx;
            if (wx > maxWx) maxWx = wx;
            if (wy < minWy) minWy = wy;
            if (wy > maxWy) maxWy = wy;
          }
          pushDirtyRect(nextDirtyRects, minWx - 6, minWy - 6, maxWx - minWx + 12, maxWy - minWy + 12);
          if (projectedShadowY !== null) {
            pushDirtyRect(nextDirtyRects, drawX - 30, projectedShadowY - 8, 60, 18);
          }
        } else if (pet.dragging || pet.inTossFall || pet.inJumpArc || pet.inDrop || pet.passingState || hasAnimTransform) {
          pushDirtyRect(nextDirtyRects, txCenter - 78, tyBase - 102, 156, 126);
          if (projectedShadowY !== null) {
            pushDirtyRect(nextDirtyRects, drawX - 30, projectedShadowY - 8, 60, 18);
          }
        } else {
          pushDirtyRect(nextDirtyRects, txCenter - 62, tyBase - 90, 124, 108);
        }
        if (hasAffiliation && pet.stage !== 'retiring' && (M.abs(atOffX) > 4 || M.abs(atOffY) > 8 || M.abs(atRot) > 0.35)) {
          // Foot-anchored affiliation halo stays at (drawX+mmX, drawY+mmY) even when animTransform displaces or flips the sprite
          pushDirtyRect(nextDirtyRects, drawX + mmX - 28, drawY + mmY - 12, 56, 24);
        }
        if (useClip && portal) {
          const glintY = pet.stage === 'spawning' && portal.edge !== 'top' ? drawY - 14 : portal.y;
          pushDirtyRect(nextDirtyRects, portal.x - 40, glintY - 44, 80, 88);
        }

        // Stage 7: EVERY pet (INCLUDING Resident Bots!) ALWAYS displays its permanent BIG companion crystal
        // (scale = CRYSTAL_SCALE = 1.5, ~21px) at (spring.x, spring.y). When a Resident Bot runs 1+ active
        // sessions, smaller native satellite mini crystals orbit right beside (crystalX, crystalY) on the open side!
        const crystalMood =
          pet.stage === 'working' ? 'working' : pet.stage === 'completed_unread' ? 'done' : 'idle';
        const isResBot = Boolean(meta.isResident || pet.isResident);
        const resActiveSessions = isResBot && Array.isArray(meta.activeBotSessions) ? meta.activeBotSessions : [];

        const spring = ensureCrystalSpring(pet, coords);
        const crystalX = spring.x;
        const crystalY = spring.y;
        insignia.drawModelCrystal(ctx, fam, crystalX, crystalY, {
          scale: CRYSTAL_SCALE,
          timeMs,
          theme: themeKey,
          mood: crystalMood,
          showShortBadge: false,
        });
        pushDirtyRect(nextDirtyRects, crystalX - 26, crystalY - 26, 56, 56);

        if (isResBot) {
          if (resActiveSessions.length > 0) {
            let drawnMinis = [];
            if (isFn(insignia.drawMiniSessionCrystals)) {
              drawnMinis =
                insignia.drawMiniSessionCrystals(ctx, crystalX, crystalY, resActiveSessions, timeMs / 1000, themeKey, {
                  aroundMainCrystal: true,
                  petCenterX: coords.drawX,
                  petCenterY: coords.drawY - 26,
                  orientation: pet.surfaceOrientation,
                  facing: pet.facing,
                  viewportW: vw,
                  viewportH: vh,
                  viewportBounds: getCrystalViewportBounds(),
                  mood: crystalMood,
                }) || [];
            } else {
              drawnMinis = computeMiniCrystalPositionsFallback(
                crystalX,
                crystalY,
                resActiveSessions,
                timeMs / 1000,
                pet,
                coords
              );
              for (let mi = 0; mi < drawnMinis.length; mi += 1) {
                const mc = drawnMinis[mi];
                insignia.drawModelCrystal(ctx, mc.family, mc.x, mc.y, {
                  scale: 1.0,
                  timeMs,
                  theme: themeKey,
                  mood: crystalMood,
                  showShortBadge: false,
                  disableBob: true,
                });
              }
            }
            metrics.miniCrystalDraws += drawnMinis.length;
            for (let mi = 0; mi < drawnMinis.length; mi += 1) {
              pushDirtyRect(nextDirtyRects, drawnMinis[mi].x - 36, drawnMinis[mi].y - 22, 84, 46);
            }
          }
        } else {
          // Same-species + same-model project disambiguation: delicate 3x3 corner gem diamond ONLY for vivid non-grey colors (R13 P2-2 scaled offset)
          const ck = `${pet.species}|${fam.id}`;
          if ((familyCounts.get(ck) || 0) >= 2 && isVividNonGreyColor(meta.projectColor)) {
            const gemOff = M.round(4.2 * CRYSTAL_SCALE);
            const px = M.round(crystalX + gemOff);
            const py = M.round(crystalY + gemOff);
            const prevA = ctx.globalAlpha;
            ctx.globalAlpha = 0.94;
            ctx.fillStyle = meta.projectColor;
            ctx.fillRect(px, py - 1, 1, 3);
            ctx.fillRect(px - 1, py, 3, 1);
            ctx.globalAlpha = 0.72;
            ctx.fillStyle = light ? '#FFFFFF' : '#F8FAFC';
            ctx.fillRect(px, py, 1, 1);
            ctx.globalAlpha = prevA;
          }
        }

        // Active in-session subagent orbiting stars (1..3 micro-stars, NEVER spawning an extra pet!)
        if (pet.subagentCount > 0) {
          const starCx =
            pet.surfaceOrientation === 'wall-left'
              ? drawX + 26
              : pet.surfaceOrientation === 'wall-right'
              ? drawX - 26
              : drawX;
          const starCy = drawY - 42;
          insignia.drawSubagentStars(ctx, starCx, starCy, pet.subagentCount, timeMs, themeKey, {
            scale: 1.35,
            radiusX: 25,
            radiusY: 9.5,
          });
        }

        // Calm pulsing green completion star (completed_unread after 1.6s cheerSticks)
        if (pet.greenStar && !pet.celebrating) {
          drawGreenCompletionStar(ctx, drawX, drawY - 54, timeMs, light);
        }

        safeTry(() => ctx.restore?.());
      }
      drawDropIndicatorNow();

      // Layer 3b: Pooled Pixel-Art Interaction Micro-Particles (dust puffs, wind streaks, star bursts, hearts, musical notes, sparks)
      if (interactionFxPool.activeCount() > 0) {
        interactionFxPool.draw(ctx, fxBoundsScratch, (fx, fy, fw, fh) => {
          pushDirtyRect(nextDirtyRects, fx, fy, fw, fh);
        });
      }

      // Layer 4: Pixel Comic Speech Bubbles (Canvas2D, rendered AFTER mascots, crystals & affiliation tethers!)
      if (bubbleManager && bubbleManager.hasActiveBubbles()) {
        const drawnBubbles = Number(bubbleManager.render(ctx, opts.theme)) || 0;
        if (drawnBubbles > 0) {
          metrics.comicBubbleDraws += drawnBubbles;
          const bList = bubbleManager.getActiveBubbles() || [];
          for (let bi = 0; bi < bList.length; bi += 1) {
            const b = bList[bi];
            const br = b?.rect || b;
            if (!br) continue;
            const bx = Number(br.x) || 0;
            const by = (Number(br.y) || 0) + (Number(b.floatY) || 0);
            const bw = Number(br.width) || 160;
            const bh = Number(br.height) || 34;
            pushDirtyRect(nextDirtyRects, bx - 20, by - 20, bw + 40, bh + 40);
          }
        }
      }

      prevDirtyRects = mergeDirtyRects(nextDirtyRects);

      // Update hitboxes (<= 15Hz throttled) & active hover card position (0 layout thrash!)
      if (!renderOpts || !renderOpts.skipHitboxes) {
        syncHitboxes(pets, force);
      }
      if (!renderOpts || !renderOpts.skipTooltip) {
        if (hoveredSessionId) {
          const hp = petById.get(hoveredSessionId);
          const hPos = hp ? posById.get(hoveredSessionId) : null;
          if (hp && hPos) renderTooltipForPet(hp, hPos.drawX, hPos.drawY, force);
          else hideTooltip();
        }
      }
    }

    // --- Event-Driven Listeners & Observers (ZERO per-frame DOM polling!) ---
    const cleanupFns = [];
    const bind = (target, event, handler, listenerOpts) => {
      if (!target || !isFn(target.addEventListener)) return;
      target.addEventListener(event, handler, listenerOpts);
      cleanupFns.push(() => safeTry(() => target.removeEventListener(event, handler, listenerOpts)));
    };

    bind(doc, 'visibilitychange', () => {
      if (doc.hidden || doc.visibilityState === 'hidden') cancelActiveDragSafe();
      syncLoopState();
    });
    bind(win, 'blur', () => {
      windowActive = false;
      cancelActiveDragSafe();
      liveBridge?.setWindowActive?.(false);
      syncLoopState();
    });
    bind(win, 'focus', () => {
      windowActive = true;
      liveBridge?.setWindowActive?.(true);
      syncLoopState();
    });
    if (win?.api?.ui) {
      // P2-6: Query boot window active state + subscribe to changes
      if (isFn(win.api.ui.isWindowActive)) {
        Promise.resolve(safeTry(() => win.api.ui.isWindowActive()))
          .then((act) => {
            if (disposed || typeof act !== 'boolean') return;
            windowActive = act;
            if (!windowActive) cancelActiveDragSafe();
            liveBridge?.setWindowActive?.(windowActive);
            syncLoopState();
          })
          .catch(() => {});
      }
      if (isFn(win.api.ui.onWindowActiveChanged)) {
        safeTry(() => {
          const unsub = win.api.ui.onWindowActiveChanged((act) => {
            if (disposed) return;
            windowActive = Boolean(act);
            if (!windowActive) cancelActiveDragSafe();
            liveBridge?.setWindowActive?.(windowActive);
            syncLoopState();
          });
          if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
        });
      }
    }

    // P2-6: Live prefers-reduced-motion media query listener + Orca reduceVisualEffects mirror
    safeTry(() => {
      if (isFn(win?.matchMedia)) {
        const mql = win.matchMedia('(prefers-reduced-motion: reduce)');
        if (mql) {
          reducedMotion = Boolean(mql.matches);
          const onMqlChange = (ev) => {
            if (disposed) return;
            reducedMotion = Boolean(ev ? ev.matches : mql.matches);
            syncLoopState();
          };
          if (isFn(mql.addEventListener)) {
            mql.addEventListener('change', onMqlChange);
            cleanupFns.push(() => safeTry(() => mql.removeEventListener('change', onMqlChange)));
          }
        }
      }
    });

    if (win?.api?.settings) {
      if (isFn(win.api.settings.get)) {
        Promise.resolve(safeTry(() => win.api.settings.get()))
          .then((st) => {
            if (disposed || !st || typeof st !== 'object') return;
            if (typeof st.reduceVisualEffects === 'boolean') {
              reduceVisualEffects = st.reduceVisualEffects;
              syncLoopState();
            }
          })
          .catch(() => {});
      }
      if (isFn(win.api.settings.onChanged)) {
        safeTry(() => {
          const unsub = win.api.settings.onChanged((st) => {
            if (disposed || !st || typeof st !== 'object') return;
            if (typeof st.reduceVisualEffects === 'boolean') {
              reduceVisualEffects = st.reduceVisualEffects;
              syncLoopState();
            }
          });
          if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
        });
      }
    }

    // R7 P2-2 + Divider Ledges + RC-14 + P1-3: Single passive capture scroll listener with 0 sync layout reads;
    // scopes 36ms scroll sync strictly to containers matching a perched pet's scrollKey and ignores unrelated scrollers!
    const PORTAL_SCROLLER_SEL =
      '[data-worktree-sidebar], [data-bot-sidebar-list], [data-tab-strip-scroller], [data-sidebar-content-viewport]';
    const matchesPortalScroller = (el) => {
      if (!el) return false;
      if (isFn(el.matches) && safeTry(() => el.matches(PORTAL_SCROLLER_SEL))) return true;
      if (isFn(el.matchesSingle)) {
        if (PORTAL_SCROLLER_SEL.split(',').some((s) => Boolean(safeTry(() => el.matchesSingle(s.trim()))))) return true;
      }
      return false;
    };
    bind(
      doc,
      'scroll',
      (ev) => {
        if (disposed) return;
        const tgt = ev?.target;
        if (!tgt || tgt === doc || tgt === doc?.documentElement || tgt === doc?.body) return;
        const matchesPet = hasPetOnMatchingScrollableDivider(tgt);
        const isPortal = matchesPortalScroller(tgt);
        if (!matchesPet && !isPortal) return;
        if (isPortal) invalidateAnchors();
        scheduleScrollTerrainSync(tgt, matchesPet, isPortal);
      },
      { capture: true, passive: true }
    );
    bind(win, 'resize', () => scheduleTerrainRebuild(), { passive: true });
    bind(
      win,
      'wheel',
      () => {
        if (disposed || !opts.wheelFreezeEnabled) return;
        metrics.wheelFreezeCount += 1;
        wheelFrozen = true;
        stopLoop();
        wheelTimerId = clrT(wheelTimerId);
        wheelTimerId = setT(() => {
          wheelTimerId = 0;
          wheelFrozen = false;
          syncLoopState();
        }, WHEEL_FREEZE_MS);
      },
      { passive: true }
    );
    bind(
      win,
      'pointermove',
      (ev) => {
        if (ev && typeof ev.clientX === 'number' && typeof ev.clientY === 'number') {
          pointerPos = { x: ev.clientX, y: ev.clientY };
        }
      },
      { passive: true }
    );

    // Stage 12: Passive IME & keyboard typing yield (relaxes non-interactive cadence to 20fps for instant Windows IME!)
    const onTypingActivity = () => {
      if (disposed) return;
      typingYieldUntilMs = nowPerf() + TYPING_YIELD_WINDOW_MS;
    };
    bind(doc, 'keydown', onTypingActivity, { capture: true, passive: true });
    bind(doc, 'compositionstart', onTypingActivity, { capture: true, passive: true });
    bind(doc, 'compositionupdate', onTypingActivity, { capture: true, passive: true });

    // ResizeObserver on real Orca layout landmarks + Stage 5 dynamic ResizeObserver on mounted chat composers!
    if (isFn(win?.ResizeObserver)) {
      safeTry(() => {
        const ro = new win.ResizeObserver(() => scheduleTerrainRebuild());
        const landmarkSelectors = [
          '[data-app-left-column]',
          '[data-right-sidebar-panel]',
          '[data-right-sidebar-panel-card]',
          '[data-right-sidebar-open]',
          '[data-workspace-shell-content]',
          '[data-orca-status-bar]',
        ];
        for (let i = 0; i < landmarkSelectors.length; i += 1) {
          const el = safeTry(() => doc.querySelector(landmarkSelectors[i]));
          if (el) safeTry(() => ro.observe(el));
        }
        cleanupFns.push(() => safeTry(() => ro.disconnect()));
      });

      safeTry(() => {
        const observedComposerEls = new Set();
        const composerRo = new win.ResizeObserver(() => scheduleFastTerrainRebuild());
        refreshComposerObserversFn = () => {
          if (disposed) return;
          const found = new Set(safeTry(() => Array.from(doc.querySelectorAll(COMPOSER_OBSERVE_SEL))) || []);
          for (const el of [...observedComposerEls]) {
            if (!found.has(el)) {
              safeTry(() => composerRo.unobserve?.(el));
              observedComposerEls.delete(el);
            }
          }
          for (const el of found) {
            if (!observedComposerEls.has(el)) {
              safeTry(() => composerRo.observe(el));
              observedComposerEls.add(el);
            }
          }
        };
        refreshComposerObserversFn();
        cleanupFns.push(() => {
          observedComposerEls.clear();
          refreshComposerObserversFn = () => {};
          safeTry(() => composerRo.disconnect());
        });
      });
    }

    // MutationObserver on document.body (strict subtree:false, modal/onboarding attributes ONLY!)
    if (isFn(win?.MutationObserver) && doc.body) {
      safeTry(() => {
        const bodyMo = new win.MutationObserver(() => {
          if (disposed) return;
          const nextModal = readModalOpen();
          if (nextModal !== modalOpen) {
            modalOpen = nextModal;
            if (modalOpen) cancelActiveDragSafe();
            syncLoopState();
          }
        });
        bodyMo.observe(doc.body, {
          attributes: true,
          subtree: false,
          attributeFilter: ['data-modal-overlay-open', 'data-onboarding-overlay-open'],
        });
        cleanupFns.push(() => safeTry(() => bodyMo.disconnect()));
      });

      // Structural MutationObserver on workspace shell (debounced 150ms for terrain rebuild)
      safeTry(() => {
        const shell =
          safeTry(() => doc.querySelector('[data-workspace-shell-content]')) ||
          safeTry(() => doc.getElementById?.('root')) ||
          null;
        if (shell) {
          const shellMo = new win.MutationObserver(() => {
            if (controller.getPetCount() === 0 && !syntheticMode) {
              terrainDirty = true;
              return;
            }
            refreshComposerObserversFn();
            scheduleFastTerrainRebuild();
          });
          shellMo.observe(shell, { childList: true, subtree: false });
          cleanupFns.push(() => safeTry(() => shellMo.disconnect()));
        }
      });

      // v1.4.294 collapsible App Rail & Right Sidebar toggle observer
      // AppRailFrame keeps its root wrapper mounted as a grandchild of [data-app-left-column] and toggles
      // data-app-rail-auto-hide in place (never mutating direct childList of leftColEl), so observe
      // attributeFilter: ['data-app-rail-auto-hide'] directly with subtree:true on the shell container.
      safeTry(() => {
        const leftColEl = safeTry(() => doc.querySelector('[data-app-left-column]'));
        const shellFrameEl = safeTry(() => doc.querySelector('.app-shell-frame, [data-shell-card]'));
        const railAttrTarget = shellFrameEl || leftColEl || safeTry(() => doc.getElementById?.('root')) || null;
        if (railAttrTarget) {
          const railAttrObserver = new win.MutationObserver(() => {
            if (!disposed) scheduleFastTerrainRebuild(true);
          });
          safeTry(() =>
            railAttrObserver.observe(railAttrTarget, {
              attributes: true,
              subtree: true,
              attributeFilter: ['data-app-rail-auto-hide'],
            })
          );
          cleanupFns.push(() => safeTry(() => railAttrObserver.disconnect()));
        }
        if (leftColEl || shellFrameEl) {
          const chromeMo = new win.MutationObserver(() => {
            if (!disposed) scheduleFastTerrainRebuild();
          });
          if (leftColEl) {
            safeTry(() => chromeMo.observe(leftColEl, { childList: true, subtree: false }));
          }
          if (shellFrameEl && shellFrameEl !== leftColEl) {
            safeTry(() => chromeMo.observe(shellFrameEl, { childList: true, subtree: false }));
          }
          cleanupFns.push(() => safeTry(() => chromeMo.disconnect()));
        }
      });
    }

    // --- Safe Isolated Verification & Demo Helpers ---
    function setSyntheticSessions(list = [], scenarioOpts = {}) {
      syntheticMode = true;
      cancelActiveDragSafe();
      hoveredSessionId = null;
      hoverHighlightAlpha = 0;
      fadingHighlight = null;
      forceFullClear = true;
      prevDirtyRects = [];
      hideTooltip();

      // Clear existing pets cleanly
      for (const id of [...controller.getActivePetIds()]) {
        controller.removeSession(id, { immediate: true });
      }
      trailPools.clear();
      interactionFxPool.clear();
      crystalSprings.clear();
      petMeta.clear();
      behaviorBySession.clear();
      workingSinceSec.clear();
      lastWorkDurationBySession.clear();
      anchorsBySessionId.clear();
      anchorVersionBySessionId.clear();
      scratchPetById.clear();
      scratchPosById.clear();
      scratchFamilyCounts.clear();
      scratchDrawnTethers.clear();
      scratchSortedPets.length = 0;
      scratchEffBehaviors.clear();
      invalidateAnchors();
      behaviorDirector?.reset?.();
      bubbleManager?.reset?.();

      if (scenarioOpts.rebuildTerrain !== false) {
        rebuildTerrainNow();
      }

      for (let i = 0; i < list.length; i += 1) {
        const item = list[i];
        if (!item || !item.sessionId) continue;
        petMeta.set(item.sessionId, {
          label: item.label || item.sessionId,
          projectName: item.projectName || item.projectKey || 'orca',
          projectId: item.projectId || null,
          worktreeId: item.worktreeId || null,
          worktreeName: item.worktreeName || '',
          tabId: item.tabId || item.tabKey || null,
          paneKey: item.paneKey || item.sessionId,
          projectColor: item.projectColor || null,
          ownerName: item.ownerName || null,
          agentType: item.agent || item.species || 'claude',
          isResident: Boolean(item.isResident),
          botId: item.botId || null,
          botName: item.botName || null,
          activeBotSessions: Array.isArray(item.activeBotSessions) ? item.activeBotSessions : [],
          phaseInfo: item.phaseInfo || { phase: item.status || 'working', subPhase: item.activityKind || 'thinking' },
          activityDetail: item.activityDetail || null,
          taskSummary: item.taskSummary || '',
          sessionName: item.sessionName || '',
          turnTaskSummary: item.turnTaskSummary || '',
          recentTools: Array.isArray(item.recentTools) ? item.recentTools : [],
          demoAnchorSpec: item.demoAnchorSpec || null,
          bindLiveUiAnchors: Boolean(item.bindLiveUiAnchors),
          forcedPose: item.forcedPose || null,
          forcedSym: item.forcedSym,
          forcedEmotionBadge: item.forcedEmotionBadge || null,
          forcedEmoji: item.forcedEmoji || null,
          forcedRigOpts: item.forcedRigOpts || null,
          forcedMicroMotion: item.forcedMicroMotion || null,
          conv: null,
        });
        controller.upsertSession(item);
        if (item.initialStagePatch) {
          controller.stagePetForVerification(item.sessionId, item.initialStagePatch);
        }
        if (behaviorDirector && !item.forcedPose) {
          const curP = controller.getPet(item.sessionId);
          if (curP) {
            const ad = item.activityDetail || null;
            const seeded = behaviorDirector.resolveBehavior(
              { ...curP, isMoving: M.hypot(curP.vx || 0, curP.vy || 0) > 8 },
              {
                stage: curP.stage,
                activityKind: ad?.actionKind || item.activityKind || item.phaseInfo?.subPhase,
                toolName: ad?.rawToolName,
                command: ad?.actionTarget,
                thinkingText: ad?.thinkingText || '',
                slashCommand: ad?.slashCommand,
                attentionKind: curP.stage === 'attention' ? (ad?.actionKind || item.attentionKind || 'question') : undefined,
                subagentCount: curP.subagentCount || 0,
                toolTypesCount: Array.isArray(item.recentTools) ? item.recentTools.length : 0,
              },
              { surfaceKind: curP.surfaceKind },
              0.05
            );
            behaviorBySession.set(item.sessionId, seeded);
          }
        }
      }

      if (scenarioOpts.skipSpawn !== false) {
        // Advance past initial spawn emergence if caller didn't override stage explicitly
        const hasSpawning = controller.getAllPets().some((p) => p.stage === 'spawning');
        if (hasSpawning) {
          stepSimulationInternal(0.75);
        }
      }

      notifyActiveCountMaybe();
      warmAnchorsForActivePets();
      syncLoopState();
      renderFrame(clockMs, true);
      return getSnapshot();
    }

    function runDemoScenario(name = 'hero-cast', scenarioOpts = {}) {
      rebuildTerrainNow();
      const statusFloor = terrain.floors.find((f) => f.role === 'statusBar') || terrain.floors[0];
      const composerFloor = terrain.floors.find((f) => f.role === 'composer') || null;
      const rightWall =
        terrain.walls.find((w) => w.role === 'rightSidebar') ||
        terrain.walls.find((w) => w.id === 'wall:viewport-right') ||
        terrain.walls[terrain.walls.length - 1];
      const leftX = terrain.anchors.leftBorderX || 260;
      const rightX = rightWall ? rightWall.x1 : vw - 2;
      const midX = M.round((leftX + rightX) * 0.5);
      const statusY = statusFloor ? statusFloor.y1 : vh - 24;
      const tabY = terrain.tabBarY || 44;

      // Pick a real left-sidebar portal key if discovered
      const realPortalKey =
        Array.from(terrain.portals.keys()).find((k) => k !== '__default__') || 'orca-main';

      if (name === 'retire-lifecycle') {
        const startFloor = composerFloor || statusFloor;
        const startX = composerFloor
          ? clamp(M.round(composerFloor.x1 + 140), composerFloor.x1 + 40, composerFloor.x2 - 40)
          : clamp(leftX + 260, leftX + 60, rightX - 80);
        const startY = startFloor ? startFloor.y1 : statusY;

        setSyntheticSessions(
          [
            {
              sessionId: 'retire-cat-1',
              agent: 'antigravity',
              species: 'cat',
              model: 'gemini-3.1-pro',
              projectKey: realPortalKey,
              projectName: 'obsidian-prism-orca',
              label: 'Stage 2 Ecosystem Verification',
              status: 'completed',
              recentTools: [
                { actionKind: 'reading', actionLabelCn: '阅读文件', actionTarget: 'src/runtime/orca-ecosystem-stage.js' },
                { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/runtime/orca-ecosystem-stage.js' },
              ],
              phaseInfo: { phase: 'completed', subPhase: 'success' },
              initialStagePatch: {
                stage: 'completed_unread',
                stageTime: 0,
                celebrating: true,
                celebrationRemaining: 1.6,
                greenStar: false,
                x: startX,
                y: startY,
                surfaceId: startFloor ? startFloor.id : 'floor:status-bar',
                surfaceKind: 'floor',
                surfaceOrientation: 'floor',
                facing: 'left',
                pose: 'cheerSticks',
                sym: 'note',
                clipProgress: 0,
              },
            },
          ],
          { skipSpawn: false, rebuildTerrain: false }
        );
        return getSnapshot();
      }

      // Default: 'hero-cast' — 6-pet multi-species, multi-model, subagent, affiliation cast on REAL Orca terrain!
      const statusFloors = terrain.floors.filter((f) => f.role === 'statusBar');
      const compX1 = composerFloor ? composerFloor.x1 : clamp(leftX + 120, 120, midX - 80);
      const compX2 = composerFloor ? composerFloor.x2 : clamp(rightX - 120, midX + 80, vw - 120);
      const compY = composerFloor ? composerFloor.y1 : statusY - 120;
      const compSurfaceId = composerFloor ? composerFloor.id : statusFloor?.id || 'floor:status-bar';

      // Real parabolic jump route for Antigravity Cat onto composer ledge!
      // Launch from unobstructed left status-bar segment (0px composer overlap) -> parabolic jump arc -> composer ledge!
      const statusLeft = composerFloor
        ? statusFloors.find((f) => f.x2 <= composerFloor.x1 + 24 && f.length >= 60) || null
        : null;
      const statusRight = composerFloor
        ? statusFloors.find((f) => f.x1 >= composerFloor.x2 - 24 && f.length >= 120) || null
        : null;
      const catStartFloor = statusLeft || statusFloor;
      const catStartSurfaceId = catStartFloor?.id || 'floor:status-bar';
      const catWalkStartX = statusLeft
        ? clamp(M.round(statusLeft.x2 - 42), statusLeft.x1 + 18, statusLeft.x2 - 20)
        : clamp(M.round(compX1 + 22), leftX + 54, rightX - 280);
      const catTakeoffX = statusLeft
        ? clamp(M.round(statusLeft.x2 - 12), catWalkStartX + 12, statusLeft.x2 - 6)
        : clamp(M.round(compX1 + 42), catWalkStartX + 12, rightX - 240);
      const catLandX = statusLeft
        ? clamp(M.round(compX1 + 96), compX1 + 48, compX2 - 160)
        : clamp(M.round(compX1 + 195), compX1 + 80, compX2 - 160);
      const catJumpStart = { x: catTakeoffX, y: statusY, surfaceId: catStartSurfaceId, surfaceKind: 'floor' };
      const catJumpEnd = { x: catLandX, y: compY, surfaceId: compSurfaceId, surfaceKind: 'floor' };
      const catProfile = terrainPhysics.getSpeciesPhysics('cat');
      const catJumpMeta = terrainPhysics.createJumpMeta(catJumpStart, catJumpEnd, catProfile, false);
      const catJumpRoute = {
        species: 'cat',
        mode: 'roam',
        reachable: true,
        isAerial: false,
        totalDistance: M.hypot(catLandX - catTakeoffX, compY - statusY) + 120,
        waypoints: [
          { x: catWalkStartX, y: statusY, surfaceId: catStartSurfaceId, surfaceKind: 'floor', edgeType: 'start' },
          { ...catJumpStart, edgeType: 'walk' },
          { ...catJumpEnd, edgeType: 'jump', jumpMeta: catJumpMeta },
          { x: clamp(catLandX + 120, compX1 + 90, compX2 - 60), y: compY, surfaceId: compSurfaceId, surfaceKind: 'floor', edgeType: 'walk' },
        ],
      };

      // Dragon slow steady walk along unobstructed bottom status bar segment (never inside composer!)
      const dragonFloor = statusRight || (statusLeft && statusLeft.length >= 160 ? statusLeft : null) || composerFloor || statusFloor;
      const dragonSurfaceId = dragonFloor?.id || 'floor:status-bar';
      const dragonY = dragonFloor ? dragonFloor.y1 : statusY;
      const dragonX0 = dragonFloor
        ? clamp(M.round(dragonFloor.x1 + 36), dragonFloor.x1 + 24, M.max(dragonFloor.x1 + 24, dragonFloor.x2 - 90))
        : clamp(M.round(leftX + 115), leftX + 60, midX - 80);
      const dragonX1 = dragonFloor
        ? clamp(M.round(dragonX0 + M.min(360, M.max(80, dragonFloor.length - 64))), dragonX0 + 40, dragonFloor.x2 - 24)
        : clamp(dragonX0 + 360, dragonX0 + 120, rightX - 90);
      const dragonRoute = {
        species: 'dragon',
        mode: 'roam',
        reachable: true,
        isAerial: false,
        totalDistance: M.abs(dragonX1 - dragonX0),
        waypoints: [
          { x: dragonX0, y: dragonY, surfaceId: dragonSurfaceId, surfaceKind: 'floor', edgeType: 'start' },
          { x: dragonX1, y: dragonY, surfaceId: dragonSurfaceId, surfaceKind: 'floor', edgeType: 'walk' },
        ],
      };

      // Affiliated Spawned Worker Cat flocking along composer ledge toward parent Cat
      const workerX0 = clamp(M.round(compX2 - 150), catLandX + 130, compX2 - 80);
      const workerTargetX = clamp(M.round(catLandX + 125), compX1 + 80, compX2 - 60);
      const workerRoute = {
        species: 'cat',
        mode: 'roam',
        reachable: true,
        isAerial: false,
        totalDistance: M.abs(workerTargetX - workerX0),
        waypoints: [
          { x: workerX0, y: compY, surfaceId: compSurfaceId, surfaceKind: 'floor', edgeType: 'start' },
          { x: workerTargetX, y: compY, surfaceId: compSurfaceId, surfaceKind: 'floor', edgeType: 'walk' },
        ],
      };

      // Claude Clawd sideways vertical climb along real right wall / sidebar seam!
      const wallX = rightWall ? rightWall.x1 : rightX;
      const wallStartY = clamp(M.round(tabY + (statusY - tabY) * 0.72), tabY + 200, statusY - 80);
      const wallEndY = clamp(M.round(tabY + (statusY - tabY) * 0.16), tabY + 60, wallStartY - 180);
      const clawdWallRoute = {
        species: 'clawd',
        mode: 'roam',
        reachable: true,
        isAerial: false,
        totalDistance: M.abs(wallStartY - wallEndY),
        waypoints: [
          { x: wallX, y: wallStartY, surfaceId: rightWall?.id || 'wall:viewport-right', surfaceKind: 'wall', edgeType: 'start' },
          { x: wallX, y: wallEndY, surfaceId: rightWall?.id || 'wall:viewport-right', surfaceKind: 'wall', edgeType: 'climb' },
        ],
      };

      // Pi #1 (Gemini) & Pi #2 (DeepSeek) flying side-by-side in real Orca airspace along distinct Bezier paths!
      const airYBase = clamp(M.round(tabY + (compY - tabY) * 0.38), tabY + 90, compY - 130);
      const pi1Start = { x: clamp(M.round(leftX + 165), leftX + 75, midX - 60), y: airYBase - 28 };
      const pi1End = { x: clamp(M.round(rightX - 160), midX + 80, rightX - 70), y: airYBase - 96 };
      const pi1Route = terrainPhysics.computeTerrainRoute(terrain, pi1Start, pi1End, 'pi', { mode: 'roam' });

      const pi2Start = { x: clamp(M.round(leftX + 205), leftX + 95, midX - 20), y: airYBase + 62 };
      const pi2End = { x: clamp(M.round(rightX - 130), midX + 100, rightX - 60), y: airYBase + 140 };
      const pi2Route = terrainPhysics.computeTerrainRoute(terrain, pi2Start, pi2End, 'pi', { mode: 'roam' });

      setSyntheticSessions(
        [
          {
            sessionId: 'demo-codex-dragon',
            agent: 'codex',
            species: 'dragon',
            model: 'gpt-5.4',
            projectKey: realPortalKey,
            projectName: 'obsidian-prism-orca',
            label: 'Codex · 架构与边界校验',
            status: 'roaming',
            phaseInfo: { phase: 'working', subPhase: 'thinking' },
            initialStagePatch: {
              stage: 'post_review_roaming',
              x: dragonX0,
              y: dragonY,
              surfaceId: dragonSurfaceId,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              facing: 'right',
              pose: 'walk',
              clipProgress: 0,
              modeRemainingSec: 45,
              route: dragonRoute,
            },
          },
          {
            sessionId: 'demo-agy-parent',
            agent: 'antigravity',
            species: 'cat',
            model: 'gemini-3.1-pro',
            projectKey: realPortalKey,
            projectName: 'obsidian-prism-orca',
            label: 'Antigravity · 主协调会话',
            status: 'roaming',
            subagentCount: 2,
            groupId: 'demo-aff-team',
            phaseInfo: { phase: 'working', subPhase: 'writing' },
            initialStagePatch: {
              stage: 'post_review_roaming',
              x: catWalkStartX,
              y: statusY,
              surfaceId: catStartSurfaceId,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              facing: 'right',
              pose: 'walk',
              clipProgress: 0,
              modeRemainingSec: 45,
              route: catJumpRoute,
            },
          },
          {
            sessionId: 'demo-agy-worker',
            agent: 'antigravity',
            species: 'cat',
            model: 'claude-opus-4-6',
            projectKey: realPortalKey,
            projectName: 'obsidian-prism-orca',
            label: 'Worker · 视觉审校子任务',
            taskSummary: '微调 12 大家族微晶与尾迹样式',
            activityDetail: {
              actionKind: 'writing',
              actionLabelCn: '修改文件',
              actionTarget: 'src/runtime/orca-ecosystem-stage.js',
              slashCommand: null,
              rawToolName: 'edit_file',
              progress: null,
            },
            recentTools: [
              { actionKind: 'searching', actionLabelCn: '搜索代码', actionTarget: '"manuallyUnreadTurnsByPaneKey"', rawToolName: 'grep_search' },
              { actionKind: 'writing', actionLabelCn: '修改文件', actionTarget: 'src/runtime/orca-ecosystem-stage.js', rawToolName: 'edit_file' },
            ],
            bindLiveUiAnchors: true,
            ownerKind: 'session',
            ownerId: 'demo-agy-parent',
            parentSessionId: 'demo-agy-parent',
            ownerName: 'Antigravity (gemini-3.1-pro)',
            groupId: 'demo-aff-team',
            status: 'working',
            activityKind: 'writing',
            phaseInfo: { phase: 'working', subPhase: 'writing' },
            initialStagePatch: {
              stage: 'working',
              x: workerX0,
              y: compY,
              surfaceId: compSurfaceId,
              surfaceKind: 'floor',
              surfaceOrientation: 'floor',
              facing: 'left',
              pose: 'walk',
              clipProgress: 0,
              modeRemainingSec: 45,
              route: workerRoute,
            },
          },
          {
            sessionId: 'demo-claude-clawd',
            agent: 'claude',
            species: 'clawd',
            model: 'claude-sonnet-4-6',
            projectKey: realPortalKey,
            projectName: 'obsidian-prism-orca',
            label: 'Claude · 右墙攀岩巡检',
            status: 'roaming',
            phaseInfo: { phase: 'working', subPhase: 'reading' },
            initialStagePatch: {
              stage: 'post_review_roaming',
              x: wallX,
              y: wallStartY,
              surfaceId: rightWall?.id || 'wall:viewport-right',
              surfaceKind: 'wall',
              surfaceOrientation: 'wall-right',
              facing: 'front',
              pose: 'walk',
              clipProgress: 0,
              modeRemainingSec: 45,
              route: clawdWallRoute,
            },
          },
          {
            sessionId: 'demo-pi-gemini',
            agent: 'pi',
            species: 'pi',
            model: 'gemini-2.5-pro',
            projectKey: realPortalKey,
            projectName: 'obsidian-prism-orca',
            label: 'Pi #1 · Gemini 极光巡航',
            status: 'roaming',
            phaseInfo: { phase: 'working', subPhase: 'running' },
            initialStagePatch: {
              stage: 'post_review_roaming',
              x: pi1Start.x,
              y: pi1Start.y,
              surfaceId: null,
              surfaceKind: 'air',
              surfaceOrientation: 'air',
              facing: 'right',
              pose: 'idle:hover',
              clipProgress: 0,
              modeRemainingSec: 45,
              route: pi1Route,
            },
          },
          {
            sessionId: 'demo-pi-deepseek',
            agent: 'pi',
            species: 'pi',
            model: 'deepseek-r1',
            projectKey: realPortalKey,
            projectName: 'obsidian-prism-orca',
            label: 'Pi #2 · DeepSeek 声呐推演',
            status: 'roaming',
            phaseInfo: { phase: 'working', subPhase: 'thinking' },
            initialStagePatch: {
              stage: 'post_review_roaming',
              x: pi2Start.x,
              y: pi2Start.y,
              surfaceId: null,
              surfaceKind: 'air',
              surfaceOrientation: 'air',
              facing: 'right',
              pose: 'idle:hover',
              clipProgress: 0,
              modeRemainingSec: 45,
              route: pi2Route,
            },
          },
        ],
        { skipSpawn: false, rebuildTerrain: false }
      );

      // Warm up trails cleanly over 0.20s so Pi & terrestrial trails are crisp right from frame 0 while Cat is just starting its jump approach!
      for (let s = 0; s < 4; s += 1) {
        clockMs += 50;
        stepSimulationInternal(0.05);
      }
      renderFrame(clockMs, true);
      return getSnapshot();
    }

    function stepSimulationForTest(dtSec, ctxArg) {
      const total = M.max(0, Number(dtSec) || 0);
      const stepSize = total > 10 ? 0.1 : 0.05;
      const maxSteps = M.max(4000, M.ceil(total / stepSize) + 16);
      let rem = total;
      let guard = 0;
      while (rem > 1e-6 && guard++ < maxSteps) {
        const sub = M.min(rem, stepSize);
        clockMs += sub * 1000;
        stepSimulationInternal(sub, ctxArg);
        rem -= sub;
      }
      renderFrame(clockMs, true);
      return getSnapshot();
    }

    function setHoverPet(sessionId) {
      hoverLeaveTimerId = clrT(hoverLeaveTimerId);
      if (!sessionId) {
        clearHoverImmediate();
        return null;
      }
      enterHover(String(sessionId));
      return hoveredSessionId;
    }

    function clearSyntheticSessions() {
      syntheticMode = false;
      hoverLeaveTimerId = clrT(hoverLeaveTimerId);
      hoveredSessionId = null;
      hoverHighlightAlpha = 0;
      fadingHighlight = null;
      lastHoverHighlightAnchors = { sidebar: false, tab: false, pane: false };
      lastHoverBeamMeta = {
        sidebarBeamOriginPetId: null,
        parentRelayPetId: null,
        parentRelayIsBot: false,
        parentRelayChain: false,
        parentRelayAnchors: { sidebar: false, tab: false },
        workerDirectSessionAnchors: { sidebar: false, tab: false, pane: false },
        twoHopBotChain: false,
      };
      forceFullClear = true;
      prevDirtyRects = [];
      hideTooltip();
      for (const id of [...controller.getActivePetIds()]) {
        controller.removeSession(id, { immediate: true });
      }
      trailPools.clear();
      interactionFxPool.clear();
      crystalSprings.clear();
      petMeta.clear();
      behaviorBySession.clear();
      workingSinceSec.clear();
      lastWorkDurationBySession.clear();
      anchorsBySessionId.clear();
      anchorVersionBySessionId.clear();
      scratchPetById.clear();
      scratchPosById.clear();
      scratchFamilyCounts.clear();
      scratchDrawnTethers.clear();
      scratchSortedPets.length = 0;
      scratchEffBehaviors.clear();
      invalidateAnchors();
      behaviorDirector?.reset?.();
      bubbleManager?.reset?.();
      if (liveBridge) liveBridge.refresh();
      notifyActiveCountMaybe();
      warmAnchorsForActivePets();
      syncLoopState();
      renderFrame(clockMs, true);
      return getSnapshot();
    }

    function getSnapshot() {
      const snap = controller.getSnapshot();
      const enrichedPets = snap.pets.map((p) => {
        const fam = insignia.resolveModelFamily(p.model, p.agent);
        const meta = petMeta.get(p.sessionId) || {};
        const effB = resolveEffectiveBehaviorForPet(p, meta);
        const spring = ensureCrystalSpring(p);
        const pool = trailPools.get(p.sessionId) || null;
        return {
          ...p,
          isResident: Boolean(meta.isResident || p.isResident),
          botName: meta.botName || null,
          activeBotSessionsCount: Array.isArray(meta.activeBotSessions) ? meta.activeBotSessions.length : 0,
          miniCrystalCount: meta.isResident && Array.isArray(meta.activeBotSessions) ? M.min(4, meta.activeBotSessions.length) : 0,
          renderedPose: effB?.pose || p.pose,
          renderedBeatKind: effB?.beatKind || '',
          emotionBadge: effB?.emotionBadge || '',
          speechBubbleEmoji: effB?.speechBubbleEmoji || '',
          taskSummary: meta.taskSummary || '',
          sessionName: meta.sessionName || '',
          turnTaskSummary: meta.turnTaskSummary || '',
          activityDetail: meta.activityDetail || null,
          modelFamily: fam.id,
          modelDisplayName: fam.displayName,
          shortModelName: isFn(insignia.formatShortModelName)
            ? insignia.formatShortModelName(p.model, fam.shortBadge)
            : (p.model || fam.shortBadge),
          projectName: meta.projectName || p.projectKey,
          label: meta.label || p.agent,
          crystalX: +spring.x.toFixed(1),
          crystalY: +spring.y.toFixed(1),
          sandGrainCount: pool ? pool.activeCount() : 0,
          meanGrainOriginDistFromCrystal:
            spring.originSamples > 0 ? +(spring.originDistSum / spring.originSamples).toFixed(2) : 0,
          maxGrainOriginDistFromCrystal: +spring.maxOriginDist.toFixed(2),
        };
      });
      return {
        ...snap,
        pets: enrichedPets,
        activeBubbles: bubbleManager ? bubbleManager.getActiveBubbles() : [],
        hoveredSessionId,
        hoverHighlightAlpha,
        hoverHighlightAnchors: { ...lastHoverHighlightAnchors },
        storeConnected: Boolean(liveBridge?.isStoreConnected?.()),
        syntheticMode,
        theme: opts.theme,
        sleeping: isSleeping(),
        sleepReasons: getSleepReasons(),
      };
    }

    function getTerrain() {
      return {
        viewport: { ...terrain.viewport },
        floors: terrain.floors.map((f) => ({
          id: f.id,
          role: f.role,
          ledgeTag: f.ledgeTag,
          zone: f.zone,
          x1: f.x1,
          x2: f.x2,
          y1: f.y1,
          length: f.length,
          roamWeight: f.roamWeight,
          scrollKey: f.scrollKey || null,
          fallback: f.fallback,
          rect: f.rect ? { ...f.rect } : null,
        })),
        walls: terrain.walls.map((w) => ({ id: w.id, role: w.role, side: w.side, x1: w.x1, y1: w.y1, y2: w.y2 })),
        portalKeys: Array.from(terrain.portals.keys()),
        portalCount: terrain.portals.size,
        exclusionCount: terrain.exclusions.length,
        leftSidebarCollapsed: terrain.leftSidebarCollapsed,
        statusBarY: terrain.statusBarY,
        tabBarY: terrain.tabBarY,
        scrollOffsets: terrain.scrollOffsets ? { ...terrain.scrollOffsets } : {},
        dividerScanStats: terrain.dividerScanStats ? { ...terrain.dividerScanStats } : null,
      };
    }

    function getMetrics() {
      const totalLookups = metrics.cacheHits + metrics.cacheMisses;
      return {
        drawCalls: metrics.drawCalls,
        skippedFrames: metrics.skippedFrames,
        rafCalls: metrics.rafCalls,
        physicsSteps: metrics.physicsSteps,
        activeFps: metrics.recentFrameTimestamps.length,
        sleeping: isSleeping(),
        sleepReasons: getSleepReasons(),
        activePetsCount: controller.getPetCount(),
        cacheSize: spriteCache.size(),
        cacheHits: metrics.cacheHits,
        cacheMisses: metrics.cacheMisses,
        spriteCacheHitRate: totalLookups > 0 ? +(metrics.cacheHits / totalLookups).toFixed(4) : 1,
        dirtyRectClears: metrics.dirtyRectClears,
        fullClears: metrics.fullClears,
        wheelFreezeEnabled: Boolean(opts.wheelFreezeEnabled),
        wheelFreezeCount: metrics.wheelFreezeCount,
        composerTerrainSyncs: metrics.composerTerrainSyncs,
        scrollTerrainSyncs: metrics.scrollTerrainSyncs,
        miniCrystalDraws: metrics.miniCrystalDraws,
        terrainRebuilds: metrics.terrainRebuilds,
        hoverHighlightDraws: metrics.hoverHighlightDraws,
        hoverHighlightAlpha,
        fadingHighlightAlpha: fadingHighlight ? fadingHighlight.alpha : 0,
        contactShadowDraws: metrics.contactShadowDraws,
        comicBubbleDraws: metrics.comicBubbleDraws,
        doubleClickBursts: metrics.doubleClickBursts,
        activeBubbleCount: bubbleManager ? bubbleManager.getActiveBubbles().length : 0,
        trackedBubblePets: bubbleManager ? bubbleManager.getTrackedPetCount() : 0,
        lastHoverHighlightAnchors: { ...lastHoverHighlightAnchors },
        lastHoverBeamMeta: {
          ...lastHoverBeamMeta,
          parentRelayAnchors: { ...(lastHoverBeamMeta.parentRelayAnchors || { sidebar: false, tab: false }) },
          workerDirectSessionAnchors: { ...(lastHoverBeamMeta.workerDirectSessionAnchors || { sidebar: false, tab: false, pane: false }) },
        },
        sidebarBeamOriginPetId: lastHoverBeamMeta.sidebarBeamOriginPetId,
        twoHopBotChain: lastHoverBeamMeta.twoHopBotChain,
        parentRelayChain: lastHoverBeamMeta.parentRelayChain,
        workerDirectSessionAnchors: { ...(lastHoverBeamMeta.workerDirectSessionAnchors || { sidebar: false, tab: false, pane: false }) },
        interactiveBurstActive: isInteractiveBurstActive(),
        typingYieldActive: isTypingYieldActive() && !isInteractiveBurstActive(),
        behaviorPosesSeen: behaviorDirector ? behaviorDirector.getCoverageReport().overall.covered : 0,
        storeConnected: Boolean(liveBridge?.isStoreConnected?.()),
        hitboxCount: hitboxes.size,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        dpr,
      };
    }

    function updateConfig(patch = {}) {
      if (disposed || !patch || typeof patch !== 'object') return;
      if (typeof patch.theme === 'string') opts.theme = patch.theme;
      if (typeof patch.renderMode === 'string') opts.renderMode = patch.renderMode === 'original16' ? 'original16' : 'faithful32';
      if (typeof patch.perfMode === 'string') opts.perfMode = patch.perfMode;
      if (typeof patch.dockMode === 'string') opts.dockMode = patch.dockMode;
      if (typeof patch.wheelFreezeEnabled === 'boolean') {
        opts.wheelFreezeEnabled = patch.wheelFreezeEnabled;
        if (!opts.wheelFreezeEnabled) {
          wheelTimerId = clrT(wheelTimerId);
          wheelFrozen = false;
        }
      }
      if (typeof patch.maxVisiblePets === 'number') {
        opts.maxVisiblePets = patch.maxVisiblePets;
        controller.updateConfig({ maxVisiblePets: patch.maxVisiblePets });
      }
      lastSceneKey = '';
      forceFullClear = true;
      if (opts.dockMode !== 'ecosystem' && !syntheticMode && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        syncHitboxes([], true);
        hideTooltip();
      }
      syncLoopState();
      if (!isSleeping() && controller.getPetCount() > 0) renderFrame(clockMs, true);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      cancelActiveDragSafe();
      stopLoop();
      wheelTimerId = clrT(wheelTimerId);
      hoverLeaveTimerId = clrT(hoverLeaveTimerId);
      terrainDebounceId = clrT(terrainDebounceId);
      fastTerrainTimerId = clrT(fastTerrainTimerId);
      scrollTerrainTimerId = clrT(scrollTerrainTimerId);
      scrollTerrainRafId = caf(scrollTerrainRafId);
      prevDirtyRects = [];
      forceFullClear = true;
      for (let i = 0; i < cleanupFns.length; i += 1) safeTry(cleanupFns[i]);
      cleanupFns.length = 0;
      safeTry(() => liveBridge?.dispose?.());
      liveBridge = null;
      safeTry(() => behaviorDirector?.reset?.());
      safeTry(() => bubbleManager?.reset?.());
      safeTry(() => controller.dispose());
      trailPools.clear();
      interactionFxPool.clear();
      crystalSprings.clear();
      petMeta.clear();
      behaviorBySession.clear();
      workingSinceSec.clear();
      lastWorkDurationBySession.clear();
      anchorsBySessionId.clear();
      anchorVersionBySessionId.clear();
      scratchPetById.clear();
      scratchPosById.clear();
      scratchFamilyCounts.clear();
      scratchDrawnTethers.clear();
      scratchSortedPets.length = 0;
      scratchEffBehaviors.clear();
      fadingHighlight = null;
      hoverHighlightAlpha = 0;
      for (const id of [...hitboxes.keys()]) removeHitbox(id);
      spriteCache.clear();
      safeTry(() => insignia?.clearCrystalBitmapCache?.());
      safeTry(() => terrainPhysics?.clearTerrainCaches?.());
      safeTry(() => terrain?.scrollContainerByKey?.clear?.());
      safeTry(() => canvas.remove());
      safeTry(() => hitLayer.remove());
      safeTry(() => tooltipEl.remove());
      if (G.__ORCA_PRISM_ECOSYSTEM__ === stageApi) {
        try { delete G.__ORCA_PRISM_ECOSYSTEM__; } catch { G.__ORCA_PRISM_ECOSYSTEM__ = undefined; }
      }
      if (win && win.__ORCA_PRISM_ECOSYSTEM__ === stageApi) {
        try { delete win.__ORCA_PRISM_ECOSYSTEM__; } catch { win.__ORCA_PRISM_ECOSYSTEM__ = undefined; }
      }
    }

    const stageApi = {
      canvas,
      hitLayer,
      tooltipEl,
      controller,
      behaviorDirector,
      bubbleManager,
      getBehaviorReport: () => (behaviorDirector ? behaviorDirector.getCoverageReport() : null),
      getBridge: () => liveBridge,
      ready: liveBridge ? liveBridge.ready : Promise.resolve({ storeConnected: false }),
      getSnapshot,
      getTerrain,
      getMetrics,
      rebuildTerrain: rebuildTerrainNow,
      setSyntheticSessions,
      runDemoScenario,
      stepSimulationForTest,
      setHoverPet,
      clickPet: handlePetClick,
      doubleClickPet: handlePetDoubleClick,
      // Stage 8 Drag, Stack & Volume Helpers
      beginDragPet,
      moveDragPet,
      endDragPet,
      cancelDragPet,
      stackPetsForTest: (topId, targetId, stackOpts) => {
        const res = isFn(controller.stackPetOn) ? controller.stackPetOn(topId, targetId, stackOpts) : null;
        lastSceneKey = '';
        if (!disposed && !isSleeping()) renderFrame(clockMs, true);
        return res;
      },
      unstackPetForTest: (petId, unstackOpts) => {
        const res = isFn(controller.unstackPet) ? controller.unstackPet(petId, unstackOpts) : null;
        lastSceneKey = '';
        if (!disposed && !isSleeping()) renderFrame(clockMs, true);
        return res;
      },
      getPetBoundingBox: (sessionId) => (isFn(controller.getPetBoundingBox) ? controller.getPetBoundingBox(sessionId) : null),
      triggerSandBurst: triggerCrystalSandBurst,
      triggerDemoBubble,
      clearSyntheticSessions,
      setTheme: (t) => updateConfig({ theme: t }),
      setWindowActive: (act) => {
        windowActive = Boolean(act);
        if (!windowActive) cancelActiveDragSafe();
        liveBridge?.setWindowActive?.(windowActive);
        syncLoopState();
      },
      updateConfig,
      renderNow: () => renderFrame(clockMs, true),
      start: resumeManual,
      stop: pauseManual,
      dispose,
    };

    G.__ORCA_PRISM_ECOSYSTEM__ = stageApi;
    if (win && win !== G) win.__ORCA_PRISM_ECOSYSTEM__ = stageApi;

    syncLoopState();
    return stageApi;
  }

  const api = Object.freeze({
    VERSION: '2.0.0',
    CANVAS_ID,
    SPRITE_SCALE,
    CRYSTAL_SCALE,
    MAX_DPR,
    SPECIES_DISPLAY,
    STORY_POSE_CYCLE,
    STAGE_LABEL_CN,
    mountOrcaEcosystemStage,
  });

  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  if (G) G.__ORCA_PRISM_ECOSYSTEM_STAGE__ = api;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__ORCA_PRISM_ECOSYSTEM_STAGE__ = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
