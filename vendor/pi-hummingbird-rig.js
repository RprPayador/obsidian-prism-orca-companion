(function (global) {
  'use strict';

  // Pi 蜂鸟 R3 (Stage 14 双姿态重设计) — 原生 32×32 网格，严格区分「空中悬停挥翅」与「地面双脚站立」。
  const PALETTE = Object.create(null);
  for (const p of (
    '#5ba4cf;s3d789e;Ud6ecfb;bf0c569;o141413;Wffffff;A3d8bff;C2753a8;Ea6dcff;Rd9382e;' +
    'N5b738f;Qc78a1e;Pff6bd6;pffb3eb;G5ce882;gb4f9c7;k232120;z756f69;cf5efe2;d9a8e80;' +
    'D5e7e99;n8b5e3c;Fb82e1e;fe66e28;Yf2b838;Vfff3d6;Lff3b30;Hffc4bf;S3f8f63;Tef7b5c;' +
    'K9b72f2;J5d8ca7;j75a3ba;mrgba(130, 128, 124, 0.58)'
  ).split(';')) PALETTE[p[0]] = p[1] === 'r' ? p.slice(1) : '#' + p.slice(1);

  const IDLE_VARIANTS = Object.freeze({
    breath: { breath: true }, blink: { blinkStage: 'closed' }, crest: { crest: true },
    earL: { earTwitch: 'L' }, earR: { earTwitch: 'R' }, hover: { hover: true }, crystal: { crystal: true },
  });
  const MAIN_IDLE_KEYS = Object.freeze(['idle:breath', 'idle:blink', 'idle:crest', 'idle:hover']);
  const IDLE_POSE_KEYS = Object.freeze(Object.keys(IDLE_VARIANTS).map((variant) => `idle:${variant}`));

  // Inherently aerial pose keys when caller does not explicitly pass opts.airborne
  const INHERENT_AIR_KEYS = new Set(['slashBoost', 'carry', 'dangle']);

  const BLINKABLE = new Set(['idle', 'walk', 'lookNod', 'readAlong', 'gaze']);
  const SYM_ALIAS = { q: 'qmark', dozeZ0: 'z1', dozeZ1: 'z2', dozeZ2: 'z2' };

  const decodePats = (raw) => {
    const out = {};
    for (const seg of raw.split('|')) {
      const i = seg.indexOf(':');
      out[seg.slice(0, i)] = seg.slice(i + 1).split('/');
    }
    return out;
  };

  // 在浅底和深底上都有清楚轮廓的两像素符号。
  const PI_SYMS = decodePats(
    'sweat:  AA  / AWCA / AEEC / AEEC /  CC  |' +
    'vein:RR    RR/RR    RR/  RRRR  /  RRRR  /RR    RR/RR    RR|' +
    'vein2: RR  RR / RRRRRR /   RR   /   RR   / RRRRRR / RR  RR |' +
    'heart: RR RR /RWRRRRR/ RRRRR /  RRR  /   R   |' +
    'spark:  YY  /  YY  /YYWWYY/  YY  /  YY  |' +
    'note:   NNNN/   NN N/   NN  /NNNN   /NNNN   |' +
    'z1:NNNNNN/NNNNNN/  NNN / NN   /NNNNNN/NNNNNN|' +
    'z2:NNNNNNNN/NNNNNNNN/    NNN /   NNN  /  NNN   /NNNNNNNN/NNNNNNNN|' +
    'tilde:NN   NN / NN NN N/  NNN NN|' +
    'qmark: QQQQ /QQQQQQ/QQ  QQ/   QQQ/  QQ  /  QQ  /      /  QQ  /  QQ  |' +
    'bang: RR / RR / RR / RR /    / RR |' +
    'smoke:  mm / mmm / mm  /  mm |' +
    'fireSpark0:  YY /f  V /  f  |' +
    'fireSpark1: V f /  YY / f   |' +
    'fireSpark2: f Y /   V /  f  |' +
    'sleepBubble0:  EE / EWEE/  EE |' +
    'sleepBubble1: EEE /EWEEE/EEEE / EEE '
  );

  // 道具直接绘入 32×32 网格，随喙、翼尖或地面基线对齐。
  const PROPS32 = decodePats(
    'bloom:   PP  /TT PP  /TYYYYPP/TYVVYPP/ TYYTT /  SSTT /  SS   |' +
    'gem:  AA  / AEEA /AEWWEA/ AEEA /  CC  |' +
    'mug:  DDDD / DWWDDD/ DEED D/ DEEDDD/ DDDDD /  DDD  |' +
    'cupHot0: m  m  / m  m  / DDDDDD / DcWWDDn/ DnnnDn /  DDDD  |' +
    'cupHot1:  m  m /  m  m / DDDDDD / DcWWDDn/ DnnnDn /  DDDD  |' +
    'donut0:  PPPP / PPWPPP/ PP  Pn/ Pnnnnn/  nnnn |' +
    'donut1:  PP   / PPW   / PP  Pn/ Pnnnnn/  nnnn |' +
    'bowlFull:  cccc / cWccWc/ DDDDDD/  DDDD |' +
    'bowlEmp: DzzzzD/ DDDDDD/  DDDD |' +
    'fishFull:  TTT  / TTWTTT/  TTT T/DDDDDDD/ DDDDD |' +
    'fishBone: c c c / cccccc/ c c c /DDDDDDD/ DDDDD |' +
    'envSeal:dddddddd/ddccccdd/dcdccdcd/dccccccd/dddddddd|' +
    'envOpen:  dddd  / dcccd  /dddddddd/dccccccd/dccccccd/dddddddd|' +
    'letter:dddddddd/dccccccd/dczzzzcd/dccccccd/dczzzRcd/dccccccd/dddddddd|' +
    'sheet: cccccccc /cczzzzzzcc/cccccccc  /dddddddd  |' +
    'blueprint:AAAAAAAAA/AEEEEEAAA/AEAAAEAEA/AEEEEEAAA/AEAAAEAEA/AAAAAAAAA|' +
    'book0:AAAAAAA/AWWWWWA/AWzWzWA/AWWWWWA/AAAAAAA|' +
    'book1:AAA AAA/AWW WWA/AWz zWA/AWW WWA/AAA AAA|' +
    'bulbOff:  zzzz  / zz  zz / zz  zz /  cccc  /  zzzz  |' +
    'bulbOn:Y  YY  Y/  YYYY  /YYVVVVYY/  YYYY  /  cccc  /  zzzz  |' +
    'clock:  DDDD  / DccccD /DcDcccD/DcDDccD/DcccccD/ DccccD /  DDDD  |' +
    'target:  RRRR  / RRccRR /RRcRRcRR/RcRYYRcR/RcRYYRcR/RRcRRcRR/ RRccRR /  RRRR  |' +
    'rocket:    RR  /  RRHH  /ARRHHD  /ARHWWD  / RRDDDA /YYDDAAA /ffA   A |' +
    'browser:DDDDDDDDDD/DAWAWAAAAD/DWWWWWWWWD/DWWDDEWWWD/DWWEAAAWWD/DWWWWWWWWD/DDDDDDDDDD|' +
    'cubeGlow:  Y  Y  / AEEEEE / AEYYEA / AEEEEE /  AAAA  |' +
    'foldOpen: DDDDDDDD/DWWEWWEWD/DWWEWWEWD/DWWEWWEWD/DWWEWWEWD/ DDDDDDDD|' +
    'foldMid: DDDDDD /DWEWED  /DEWEWD  /DWEWED  / DDDDDD |' +
    'bfUp:AA  AA/AAKKAA/  kk  |' +
    'bfDn:      /AAkkAA/ AAAA |' +
    'bfRest:  AA  / AAKA /  kk  |' +
    'mic:  kk  / kWkk /  kk  /  zz  /  zz  / zzzz |' +
    'micHand:  kk / kWkk/  zz /  zz |' +
    'sirenR:  HH  / LHHL / LLLL / kkkk |' +
    'sirenB:  EE  / AEEA / AAAA / kkkk |' +
    'sirenDim:  zz  / zzzz / kkkk |' +
    'flag0:kAAAAA /kAAYYAA/kAAAAA /k      /k      /k      /k      |' +
    'flag1:k  AAAA/kAAYYA /kAAA   /k      /k      /k      /k      '
  );

  const mk32 = () => Array.from({ length: 32 }, () => Array(32).fill('.'));
  const setPx = (g, x, y, ch) => {
    const px = Math.round(x), py = Math.round(y);
    if (px >= 0 && px < 32 && py >= 0 && py < 32) g[py][px] = ch;
  };
  const rect = (g, x, y, w, h, ch) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) setPx(g, x + dx, y + dy, ch);
  };
  const ell = (g, cx, cy, rx, ry, ch) => {
    for (let y = Math.max(0, Math.ceil(cy - ry)); y <= Math.min(31, Math.floor(cy + ry)); y++) {
      for (let x = Math.max(0, Math.ceil(cx - rx)); x <= Math.min(31, Math.floor(cx + rx)); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1.0) g[y][x] = ch;
      }
    }
  };
  const poly = (g, pts, ch) => {
    const minY = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[1]))));
    const maxY = Math.min(31, Math.ceil(Math.max(...pts.map((p) => p[1]))));
    for (let y = minY; y <= maxY; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length; i += 2) {
        const a = Math.max(0, Math.round(xs[i])), b = Math.min(31, Math.round(xs[i + 1]));
        for (let x = a; x <= b; x++) g[y][x] = ch;
      }
    }
  };
  const stampPat = (g, pat, sx, sy) => {
    if (!pat) return;
    for (let dy = 0; dy < pat.length; dy++) {
      const row = pat[dy];
      for (let dx = 0; dx < row.length; dx++) {
        const ch = row[dx];
        if (ch !== ' ' && ch !== '.') setPx(g, sx + dx, sy + dy, ch);
      }
    }
  };
  const mirrorGrid = (g) => g.map((r) => r.slice().reverse());
  const overlayGrid = (dst, src) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (src[y][x] !== '.') dst[y][x] = src[y][x];
  };

  function drawBeak(g, x0, yTop, len, mode, ch = 'b') {
    const mid = Math.ceil(len * 0.42);
    if (mode === 'up' || mode === 'down') {
      const k = mode === 'up' ? -0.42 : 0.42;
      for (let dx = 0; dx < len; dx++) {
        const yy = yTop + Math.floor(dx * k);
        setPx(g, x0 + dx, yy, ch);
        if (dx < mid) setPx(g, x0 + dx, yy + 1, ch);
      }
      return;
    }
    if (mode === 'small') {
      for (let dx = 0; dx < len - 1; dx++) { setPx(g, x0 + dx, yTop, ch); setPx(g, x0 + dx, yTop + 2, ch); }
      setPx(g, x0, yTop + 1, 'o');
      return;
    }
    if (mode === 'yawn') {
      // 大哈欠宽口 V 形张喙 + 清晰可见的暖珊瑚/粉红口腔内部！
      const jawLen = Math.max(7, len);
      rect(g, x0, yTop - 1, 2, 4, 'R');
      for (let dx = 0; dx < jawLen; dx++) {
        const upY = yTop - 1 - Math.round(dx * 0.50);
        const loY = yTop + 2 + Math.round(dx * 0.50);
        if (dx >= 1 && dx <= jawLen - 3) {
          for (let my = upY + 1; my < loY; my++) {
            const isDeep = dx <= 2;
            const isTongue = dx >= 2 && dx <= 4 && my >= loY - 2;
            setPx(g, x0 + dx, my, isTongue ? 'H' : isDeep ? 'R' : 'T');
          }
        }
        setPx(g, x0 + dx, upY, ch);
        if (dx < 3) setPx(g, x0 + dx, upY + 1, ch);
        setPx(g, x0 + dx, loY, ch);
        if (dx < 3) setPx(g, x0 + dx, loY - 1, ch);
      }
      return;
    }
    if (mode === 'open') {
      setPx(g, x0, yTop, ch); setPx(g, x0, yTop + 1, 'R'); setPx(g, x0, yTop + 2, ch);
      for (let dx = 1; dx < len - 1; dx++) {
        if (dx <= 3) setPx(g, x0 + dx, yTop + 1, dx === 1 ? 'R' : 'T');
        setPx(g, x0 + dx, yTop - Math.floor(dx * 0.30), ch);
        setPx(g, x0 + dx, yTop + 2 + Math.floor(dx * 0.35), ch);
      }
      return;
    }
    for (let dx = 0; dx < len; dx++) {
      setPx(g, x0 + dx, yTop, ch);
      if (dx < mid) setPx(g, x0 + dx, yTop + 1, ch);
    }
  }

  function drawEye(g, ex, ey, mode) {
    if (mode.startsWith('blink') || mode.startsWith('half')) {
      const scan = mode.endsWith('L') ? -1 : mode.endsWith('R') ? 1 : 0;
      rect(g, ex + scan, ey + 2, 2, mode.startsWith('half') ? 2 : 1, 'o');
    } else if (mode === 'shut') rect(g, ex, ey + 2, 2, 1, 'o');
    else if (mode === 'wide') rect(g, ex - 1, ey, 3, 4, 'o');
    else if (mode === 'happy') { setPx(g, ex - 1, ey + 2, 'o'); rect(g, ex, ey + 1, 2, 1, 'o'); setPx(g, ex + 2, ey + 2, 'o'); }
    else if (mode === 'squint') { setPx(g, ex - 1, ey + 1, 'o'); rect(g, ex, ey + 2, 2, 1, 'o'); setPx(g, ex + 1, ey + 1, 'o'); }
    else if (mode === 'up') rect(g, ex, ey - 1, 2, 4, 'o');
    else if (mode === 'openL') rect(g, ex - 1, ey, 2, 4, 'o');
    else if (mode === 'openR') rect(g, ex + 1, ey, 2, 4, 'o');
    else rect(g, ex, ey, 2, 4, 'o');
  }

  // 清晰区分地面收拢翼（tuck/forward/wave/salute）与空中高频扇翅虚影（hoverA/hoverB/flailA/flailB）
  const WINGS = {
    tuck:    [[[14,16],[9,20],[10,23],[14,21],[15,17],'s']],
    mid:     [[[14,16],[8,8],[6,9],[9,15],[13,17],'s'], [[13,17],[5,12],[4,14],[10,17],[13,19],'s']],
    high:    [[[14,15],[10,5],[8,6],[11,14],'s'], [[14,16],[6,8],[5,10],[11,16],'s']],
    wide:    [[[14,15],[5,6],[3,8],[10,16],'s'], [[13,17],[2,14],[2,16],[11,18],'s']],
    down:    [[[14,16],[6,14],[5,16],[12,18],'s'], [[13,18],[6,18],[6,20],[12,20],'s']],
    spread:  [[[13,16],[3,14],[3,17],[12,19],'s'], [[19,16],[28,14],[28,17],[20,19],'s']],
    wave:    [[[14,16],[9,20],[10,23],[14,21],[15,17],'s'], [[16,17],[22,11],[24,12],[19,18],'s']],
    salute:  [[[14,16],[9,20],[10,23],[14,21],[15,17],'s'], [[16,17],[21,11],[23,12],[18,18],'s']],
    angry:   [[[14,16],[8,14],[7,17],[12,19],'s'], [[14,18],[9,20],[10,22],[14,21],'s']],
    earL:    [[[14,16],[9,14],[8,16],[12,19],'s'], [[14,18],[9,20],[10,23],[14,21],'s']],
    earR:    [[[14,16],[9,20],[10,23],[14,21],'s'], [[17,17],[23,13],[24,15],[19,19],'s']],
    flailA:  [[[14,15],[3,4],[1,7],[10,15],'s'], [[18,16],[27,9],[29,12],[21,18],'s'], [[13,15],[5,8],[4,11],[11,16],'E']],
    flailB:  [[[14,16],[2,14],[3,17],[11,18],'s'], [[18,15],[26,5],[28,8],[20,16],'s'], [[18,17],[25,14],[26,16],[20,18],'E']],
    forward: [[[14,16],[9,19],[10,22],[14,21],'s'], [[17,18],[22,17],[23,19],[18,21],'s']],
    // hoverA = 高位上扑（翅尖直扬至头后上方 y=4..13 + 晶蓝气流虚影）；hoverB = 宽幅下拍（翅面横扫至腹侧 y=12..21 + 上方残影）
    hoverA:  [[[14,15],[5,4],[2,7],[10,15],'E'], [[14,16],[8,3],[5,5],[11,15],'s'], [[13,16],[3,9],[2,12],[11,17],'U']],
    hoverB:  [[[14,15],[6,7],[4,9],[11,15],'E'], [[13,16],[2,13],[2,17],[12,19],'s'], [[13,18],[5,19],[6,21],[12,20],'U']],
  };
  const FOLDED_WING_OVERLAY = new Set(['tuck', 'forward', 'wave', 'salute', 'angry', 'earL', 'earR']);
  function drawWingPose(g, wingPose, dx, dy) {
    for (const sh of (WINGS[wingPose] || WINGS.tuck)) {
      poly(g, sh.slice(0, -1).map(([x, y]) => [x + dx, y + dy]), sh[sh.length - 1]);
    }
  }
  function drawFoldedFlankWing(g, dx, dy) {
    // 地面收拢翅翼贴合体侧（位于主体之上，一眼看出翅膀乖乖收起！）
    poly(g, [[12 + dx, 17 + dy], [10 + dx, 20 + dy], [11 + dx, 22 + dy], [15 + dx, 21 + dy], [16 + dx, 18 + dy]], 's');
    setPx(g, 13 + dx, 18 + dy, 'E');
    setPx(g, 12 + dx, 19 + dy, 'E');
  }

  // 清晰双脚腿杆：地面站立时矮壮比例（3px 小鸟腿 + 清晰分离双爪稳踩第 29 行），空中悬停时收拢藏于腹下。
  function drawLeg(g, x, hip, foot, dir) {
    rect(g, x, hip, 1, Math.max(1, foot - hip + 1), 'J');
    rect(g, x + dir, foot, 1, 1, 'j');
  }
  function drawGroundFeet(g, dx, hip, legs) {
    const backFoot = legs === 'stepA' ? 27 : 29;
    const frontFoot = legs === 'stepB' ? 27 : 29;
    // 后脚 (x=13) 与前脚 (x=18) 清晰分离 2px，脚趾外展，稳稳踩在第 29 行地面基线！
    drawLeg(g, 13 + dx, hip, backFoot, 1);
    setPx(g, 12 + dx, backFoot, 'j');
    drawLeg(g, 18 + dx, hip, frontFoot, 1);
    setPx(g, 17 + dx, frontFoot, 'j');
  }
  function drawAirTuckLegs(g, dx, dy) {
    const hip = 23 + dy;
    drawLeg(g, 14 + dx, hip, 24 + dy, -1);
    drawLeg(g, 17 + dx, hip, 24 + dy, 1);
  }

  // 伏栖鸟团的头、胸、收拢的翼尖分别抬起，最后展开翅羽。
  function buildLoaf(eye, bob = 0, swell = 0, rise = 0) {
    const g = mk32(), bodyY = 23 + bob - rise * 0.35, headY = 18 + bob - rise * 0.48;
    const headX = 19.5 - rise * 0.20, neck = Math.round(headX - 2);
    poly(g, [[10, bodyY], [4 - rise * 0.25, bodyY + 3], [6, bodyY + 5], [12, bodyY + 2]], 's');
    if (rise > 1) {
      drawGroundFeet(g, 0, 24, 'stand');
      poly(g, [[14, bodyY - 3], [10 - rise, 19 - rise], [9 - rise, 21 - rise], [12, bodyY + 1]], 's');
    }
    ell(g, 15.5, bodyY, 6.5 + swell * 0.5, 5.7, '#');
    ell(g, 12.9, bodyY + 0.5, 3.7, 3.0, 's');
    ell(g, 18.6, bodyY + 0.6, 3.0, 3.5, 'U');
    rect(g, neck, Math.round(headY + 2), 5, 4, '#');
    ell(g, headX, headY, 4.4, 4.0, '#');
    drawBeak(g, Math.round(headX + 3.5), Math.round(headY), 7, rise > 3 ? 'up' : 'normal');
    drawEye(g, Math.round(headX) - 1, Math.round(headY) - 1, eye);
    return g;
  }

  function buildFront(eye, dy = 0, wingUp = false, grips = null, airborne = false, f2 = 0) {
    const g = mk32();
    const effDy = airborne ? Math.min(dy, -2 + (f2 ? -1 : 0)) : Math.min(2, dy + 1);
    if (airborne) {
      // 空中正面高频扇翅虚影（hoverFrontA ↔ hoverFrontB，每帧剧烈交替扇动！）
      if (f2 === 0) {
        poly(g, [[11, 16 + effDy], [2, 6 + effDy], [1, 10 + effDy], [10, 18 + effDy]], 'E');
        poly(g, [[11, 16 + effDy], [4, 9 + effDy], [3, 13 + effDy], [11, 19 + effDy]], 's');
        poly(g, [[20, 16 + effDy], [29, 6 + effDy], [30, 10 + effDy], [21, 18 + effDy]], 'E');
        poly(g, [[20, 16 + effDy], [27, 9 + effDy], [28, 13 + effDy], [20, 19 + effDy]], 's');
      } else {
        poly(g, [[11, 17 + effDy], [1, 15 + effDy], [3, 19 + effDy], [11, 20 + effDy]], 's');
        poly(g, [[11, 16 + effDy], [4, 9 + effDy], [3, 12 + effDy], [10, 17 + effDy]], 'E');
        poly(g, [[20, 17 + effDy], [30, 15 + effDy], [28, 19 + effDy], [20, 20 + effDy]], 's');
        poly(g, [[20, 16 + effDy], [27, 9 + effDy], [28, 12 + effDy], [21, 17 + effDy]], 'E');
      }
      if (grips) {
        const [lx, ly, rx, ry] = grips;
        poly(g, [[11, 17 + effDy], [lx - 1, ly - 1], [lx - 1, ly + 2], [11, 20 + effDy]], 's');
        poly(g, [[20, 17 + effDy], [rx + 1, ry - 1], [rx + 1, ry + 2], [20, 20 + effDy]], 's');
      }
    } else if (grips) {
      const [lx, ly, rx, ry] = grips;
      poly(g, [[11, 17 + effDy], [lx - 1, ly - 1], [lx - 1, ly + 2], [10, 20 + effDy], [13, 19 + effDy]], 's');
      poly(g, [[20, 17 + effDy], [rx + 1, ry - 1], [rx + 1, ry + 2], [21, 20 + effDy], [18, 19 + effDy]], 's');
    } else if (wingUp) {
      poly(g, [[11, 17 + effDy], [7, 13 + effDy], [7, 16 + effDy], [11, 20 + effDy]], 's');
      poly(g, [[20, 17 + effDy], [24, 13 + effDy], [24, 16 + effDy], [20, 20 + effDy]], 's');
    } else {
      // 地面正面收拢小翅
      poly(g, [[11, 17 + effDy], [8, 20 + effDy], [9, 23 + effDy], [12, 22 + effDy]], 's');
      poly(g, [[20, 17 + effDy], [23, 20 + effDy], [22, 23 + effDy], [19, 22 + effDy]], 's');
    }
    ell(g, 15.5, 20.5 + effDy, 4.6, 4.8, '#'); ell(g, 15.5, 14.8 + effDy, 4.4, 3.9, '#');
    ell(g, 15.5, 21.0 + effDy, 2.8, 3.0, 'U'); rect(g, 12, 16 + effDy, 7, 2, '#');
    drawEye(g, 12, 13 + effDy, eye); drawEye(g, 17, 13 + effDy, eye);
    rect(g, 15, 15 + effDy, 2, 2, 'b');
    if (airborne) {
      drawAirTuckLegs(g, 0, effDy);
    } else {
      // 地面正面双脚稳踩第 29 行（3px 小鸟腿）
      drawLeg(g, 13, 25 + effDy, 29, -1); setPx(g, 14, 29, 'j');
      drawLeg(g, 18, 25 + effDy, 29, 1); setPx(g, 17, 29, 'j');
    }
    return g;
  }

  // 近眼睁开，远眼略眯；支持地面双脚站立与空中悬停挥翅双姿态。
  function buildTilt(shrug, airborne = false, f2 = 0) {
    const g = mk32();
    const dy = airborne ? (-2 + (f2 ? -1 : 0)) : 2;
    poly(g, [[11, 22 + dy], [5, Math.min(27, 25 + dy)], [6, Math.min(28, 26 + dy)], [12, 23 + dy]], 's');
    if (airborne) {
      if (f2 === 0) {
        poly(g, [[11, 16 + dy], [2, 6 + dy], [1, 10 + dy], [11, 19 + dy]], 'E');
        poly(g, [[11, 17 + dy], [4, 10 + dy], [4, 14 + dy], [11, 20 + dy]], 's');
        poly(g, [[20, 16 + dy], [29, 7 + dy], [29, 11 + dy], [20, 19 + dy]], 'E');
        poly(g, [[20, 17 + dy], [26, 11 - shrug + dy], [27, 14 - shrug + dy], [20, 20 + dy]], 's');
      } else {
        poly(g, [[11, 17 + dy], [2, 14 + dy], [3, 18 + dy], [11, 20 + dy]], 's');
        poly(g, [[11, 16 + dy], [5, 8 + dy], [4, 10 + dy], [11, 17 + dy]], 'E');
        poly(g, [[20, 17 + dy], [29, 14 + dy], [28, 18 + dy], [20, 20 + dy]], 's');
        poly(g, [[20, 16 + dy], [26, 8 + dy], [27, 10 + dy], [20, 17 + dy]], 'E');
      }
    } else {
      poly(g, [[11, 17 + dy], [8, 20 + dy], [9, 23 + dy], [12, 21 + dy]], 's');
      poly(g, [[20, 17 + dy], [24, 15 - shrug + dy], [25, 17 - shrug + dy], [21, 20 + dy]], 's');
    }
    ell(g, 15.5, 20.6 + dy, 4.5, 4.5, '#'); ell(g, 15.8, 21.1 + dy, 2.7, 2.8, 'U');
    ell(g, 16.0, 13.4 + dy, 4.8, 4.0, '#');
    rect(g, 11, 8 + dy, 2, 2, '#'); rect(g, 13, 9 + dy, 2, 1, '#');
    drawEye(g, 12, 11 + dy, 'open'); drawEye(g, 18, 12 + dy, 'half');
    drawBeak(g, 21, 15 + dy, 6, 'down');
    if (airborne) {
      drawAirTuckLegs(g, 0, dy);
    } else {
      drawLeg(g, 13, 25 + dy, 29, -1); setPx(g, 14, 29, 'j');
      drawLeg(g, 18, 25 + dy, 29, 1); setPx(g, 17, 29, 'j');
    }
    return g;
  }

  // 饱和外层与浅色芯，握柄在两侧翼尖。
  function drawGlowStick(g, hx, hy, dir, outerCh, coreCh) {
    for (let i = 1; i <= 9; i++) {
      const sx = hx + Math.round(dir * i * 0.42), sy = hy - i;
      rect(g, sx - 1, sy, 4, 1, outerCh);
      if (i >= 2 && i <= 8) rect(g, sx, sy, 2, 1, coreCh);
    }
    rect(g, hx, hy, 2, 2, 'k');
  }

  function buildCheerSticks(phase, airborne = false, f2 = 0) {
    const dir = [-1, 0, 1, 0][phase];
    const dy = airborne ? (-2 + (f2 ? -1 : 0)) : (1 - (phase % 2));
    const lx = 6 + Math.max(0, dir * 2), rx = 24 + Math.min(0, dir * 2), y = 13 + dy;
    const g = buildFront('happy', dy, false, [lx, y, rx, y], airborne, f2);
    drawGlowStick(g, lx, y, dir, 'P', 'p');
    drawGlowStick(g, rx, y, dir, 'G', 'g');
    return g;
  }

  // 猫式伸懒腰弓背（低胸伏前 + 翘尾拱背 + 翅羽向后舒展，与直立展翅 stretch 轮廓完全不同！）
  function buildCatBow(depth = 1, eye = 'shut') {
    const g = mk32();
    const dip = Math.round(depth * 2);
    // 高高翘起的尾羽（后半身拱起）
    poly(g, [[10, 19 - dip], [3, 13 - dip], [4, 16 - dip], [11, 21 - dip]], 's');
    poly(g, [[11, 20 - dip], [4, 17 - dip], [5, 19 - dip], [12, 22 - dip]], 's');
    // 向后高拱的舒展双翼
    poly(g, [[13, 19 - dip], [6, 10 - dip], [9, 9 - dip], [15, 17 - dip]], 's');
    poly(g, [[14, 19 - dip], [9, 12 - dip], [11, 11 - dip], [16, 18 - dip]], 'E');
    // 低伏向前的胸腹 + 翘起后臀
    ell(g, 13.0, 20.5 - dip * 0.6, 5.2, 4.4, '#');
    ell(g, 17.5, 23.0 + dip * 0.4, 5.0, 3.8, '#');
    ell(g, 18.8, 24.0 + dip * 0.4, 3.0, 2.5, 'U');
    // 低探向前的小脑袋与鸟喙
    ell(g, 21.5, 20.2 + dip * 0.5, 4.1, 3.6, '#');
    drawBeak(g, 25, Math.round(21 + dip * 0.5), 6, 'down');
    drawEye(g, 21, Math.round(19 + dip * 0.5), eye);
    // 双脚稳稳扎根第 29 行地面（前脚前伸、后脚后蹬）
    drawLeg(g, 12, 24 - Math.round(dip * 0.4), 29, 1); setPx(g, 11, 29, 'j');
    drawLeg(g, 19, 26, 29, 1); setPx(g, 18, 29, 'j');
    return g;
  }

  function buildFlat(breath = 0, tailWag = 0) {
    const g = mk32();
    poly(g, [[9, 27], [3, 28 - tailWag], [4, 29 - tailWag], [10, 28]], 's');
    ell(g, 16.5, 26.5 - breath * 0.4, 7.6 + breath * 0.4, 3.0 + breath * 0.35, '#'); rect(g, 9, 28, 15, 2, '#');
    ell(g, 17.5, 27.4, 4.2 + breath * 0.3, 1.6, 'U');
    poly(g, [[13, 25 - breath], [8, 25 - breath], [8, 27], [14, 27]], 's');
    drawBeak(g, 24, 25 - breath, 7, 'normal'); rect(g, 19, 25 - breath, 2, 1, 'o');
    return g;
  }

  function buildGroom(phase) {
    if (!phase) return buildBase({ wing: 'tuck', eye: 'openL', lean: -1 });
    const g = mk32(), fold = phase === 2 ? 2 : 0;
    poly(g, [[11,23],[4,26],[5,28],[12,24]], 's');
    poly(g, [[14,19],[6,14+fold],[5,17+fold],[9,22+fold],[14,22]], 's');
    ell(g, 16, 21, 4.7, 4.8, '#'); ell(g, 18, 21, 2.6, 3.3, 'U');
    const hx = phase === 3 ? 17 : 14, hy = phase === 3 ? 14 : 15 + fold;
    ell(g, hx, hy, 4.3, 3.8, '#');
    drawEye(g, hx - 2, hy - 1, phase === 3 ? 'half' : 'shut');
    for (let i = 0; i < 6; i++) {
      const y = hy + 1 + Math.floor(i * 0.45);
      setPx(g, hx - 3 - i, y, 'b');
      if (i < 2) setPx(g, hx - 3 - i, y + 1, 'b');
    }
    if (phase === 2) rect(g, 5, 15, 2, 2, 'U');
    drawGroundFeet(g, 0, 24, 'stand');
    return g;
  }

  function buildBase(o) {
    const g = mk32(), rawDy = o.dy || 0, dx = o.dx || 0, lean = o.lean || 0, tailUp = o.tailUp || 0;
    const beak = o.beak || 'normal', legs = o.legs || 'stand', wingPose = o.wing || 'tuck';
    const isAirLeg = legs === 'tuck' || legs === 'dangle' || legs === 'dangleB';
    // 地面姿态重心自然下沉（dy + 3，上限 4），使蜂鸟呈萌态短腿稳站（3px 腿杆 + 第 29 行双爪），而非高跷长腿；空中姿态保持高悬！
    const dy = isAirLeg ? rawDy : Math.min(4, rawDy + 3);
    const tailTipA = isAirLeg ? (25 + dy + tailUp) : Math.min(26, 25 + dy + tailUp - 1);
    const tailTipB = isAirLeg ? (27 + dy + tailUp) : Math.min(28, 27 + dy + tailUp - 1);
    const tailMidA = isAirLeg ? (22 + dy + tailUp) : Math.min(24, 22 + dy + tailUp - 1);
    const tailMidB = isAirLeg ? (24 + dy + tailUp) : Math.min(26, 24 + dy + tailUp - 1);
    poly(g, [[11+dx,21+dy],[4+dx,tailTipA],[5+dx,tailTipB],[12+dx,22+dy]], 's');
    poly(g, [[11+dx,20+dy],[5+dx,tailMidA],[5+dx,tailMidB],[12+dx,21+dy]], 's');
    drawWingPose(g, wingPose, dx, dy);
    poly(g, [[11+dx,19+dy],[14+dx+lean,13+dy],[20+dx+lean,13+dy],[21+dx+lean,18+dy],[17+dx,24+dy],[12+dx,23+dy]], '#');
    ell(g, 17.5+dx+lean, 13.5+dy, 4.2, 3.8, '#');
    if (o.crest) {
      rect(g, 14+dx+lean, 8+dy, 2, 2, '#'); rect(g, 16+dx+lean, 7+dy, 2, 3, '#'); rect(g, 18+dx+lean, 8+dy, 2, 2, '#');
    } else if (o.earTuft === 'L') {
      rect(g, 12+dx+lean, 8+dy, 2, 2, 's'); rect(g, 13+dx+lean, 9+dy, 2, 2, '#'); setPx(g, 10+dx+lean, 7+dy, 'U');
    } else if (o.earTuft === 'R') {
      rect(g, 19+dx+lean, 8+dy, 2, 2, 's'); rect(g, 18+dx+lean, 9+dy, 2, 2, '#'); setPx(g, 22+dx+lean, 7+dy, 'U');
    }
    const puff = o.puff ? 0.75 : 0;
    ell(g, 15.6+dx, 19.3+dy, 4.2 + puff, 4.4 + puff * 0.35, '#');
    ell(g, 17.3+dx, 19.3+dy, 2.7 + puff * 0.75, 3.3 + puff * 0.25, 'U');
    rect(g, 16+dx, 15+dy, 5, 2, '#');
    if (FOLDED_WING_OVERLAY.has(wingPose)) {
      drawFoldedFlankWing(g, dx, dy);
    }
    drawBeak(g, 21+dx+lean, 13+dy + (beak === 'down' ? 1 : 0), o.beakLen || 9, beak);
    drawEye(g, 17+dx+lean, 12+dy, o.eye || 'open');
    const hip = 23 + dy;
    if (legs === 'dangle' || legs === 'dangleB') {
      const swing = legs === 'dangleB' ? 1 : 0;
      const maxFoot = Math.min(29, 28 + dy + swing);
      const maxFoot2 = Math.min(29, 28 + dy - swing);
      drawLeg(g, 14+dx-swing, hip, maxFoot, -1);
      drawLeg(g, 17+dx+swing, hip, maxFoot2, 1);
    } else if (legs === 'tuck') {
      drawAirTuckLegs(g, dx, dy);
    } else if (legs !== 'none') {
      drawGroundFeet(g, dx, hip, legs);
    }
    return o.flip ? mirrorGrid(g) : g;
  }

  function drawPlantStage(g, lt) {
    const gx = 25;
    if (lt < 5) { rect(g, gx, 28, 3, 2, 'n'); setPx(g, gx + 1, 27, 'S'); }
    else if (lt < 9) { rect(g, gx + 1, 25, 2, 5, 'S'); rect(g, gx, 24, 3, 2, 'G'); }
    else if (lt < 13) { rect(g, gx + 1, 22, 2, 8, 'S'); rect(g, gx - 1, 23, 2, 2, 'S'); rect(g, gx + 3, 22, 2, 2, 'S'); rect(g, gx, 20, 4, 2, 'G'); }
    else if (lt < 17) { rect(g, gx + 1, 19, 2, 11, 'S'); rect(g, gx - 1, 23, 2, 2, 'S'); rect(g, gx + 3, 21, 2, 2, 'S'); rect(g, gx, 16, 4, 3, 'T'); rect(g, gx + 1, 17, 2, 1, 'Y'); }
    else if (lt < 23) { rect(g, gx + 1, 19, 2, 11, 'S'); rect(g, gx - 1, 23, 2, 2, 'S'); rect(g, gx + 3, 22, 2, 2, 'S'); rect(g, gx - 1, 15, 6, 4, 'T'); rect(g, gx, 14, 4, 6, 'P'); rect(g, gx + 1, 16, 2, 2, 'Y'); }
    else if (lt < 27) { rect(g, gx + 1, 21, 2, 9, 'S'); rect(g, gx + 2, 19, 3, 2, 'p'); rect(g, gx + 3, 21, 2, 2, 'T'); }
    else { rect(g, gx + 1, 24, 2, 6, 'd'); rect(g, gx + 2, 24, 3, 2, 'd'); setPx(g, gx, 29, 'p'); setPx(g, gx + 4, 29, 'T'); }
  }

  function drawFireBackdrop(g, lv, f4) {
    const hBase = lv === 1 ? 7 : lv === 2 ? 13 : 20, cols = [2, 6, 10, 15, 20, 25, 29];
    for (let i = 0; i < cols.length; i++) {
      const cx = cols[i], sway = Math.round(Math.sin((f4 * Math.PI) / 2 + i * 1.4) * 1.6);
      const th = Math.max(4, hBase + ((i * 5 + f4 * 3) % 6) - 2);
      for (let dy = 0; dy < th; dy++) {
        const y = 29 - dy;
        if (y < 1) break;
        const t = dy / th, hw = Math.max(1, Math.round((1 - t) * 2.6));
        rect(g, cx + Math.round(sway * t * t) - hw, y, hw * 2 + 1, 1, t > 0.72 ? 'F' : t > 0.36 ? 'f' : t > 0.14 ? 'Y' : 'V');
      }
    }
  }

  function normalizePose(poseKey, opts) {
    const [key = 'idle', variant] = String(poseKey || 'idle').split(':', 2);
    return {
      key,
      variant: key === 'idle' && Object.hasOwn(IDLE_VARIANTS, variant) ? variant : null,
      opts: key === 'idle' && Object.hasOwn(IDLE_VARIANTS, variant)
        ? { ...opts, ...IDLE_VARIANTS[variant], ...(variant === 'blink' && opts.blinkStage ? { blinkStage: opts.blinkStage } : {}) }
        : opts,
    };
  }

  // 翼尖接触道具的左缘。落地道具由自身基线支撑。
  function hold(g, x, y, dx = 0, dy = 0) {
    poly(g, [[16 + dx, 17 + dy], [x, y - 1], [x + 1, y + 2], [16 + dx, 21 + dy]], 's');
    rect(g, x, y, 2, 2, 's');
  }

  function propScene(birdOpts, patKey, x, y, sym, grip = [2, 3], shadowW = 20) {
    const bird = { beakLen: 7, dx: -4, dy: 0, wing: 'tuck', legs: 'stand', ...birdOpts }, grid = buildBase(bird);
    const isAir = bird.legs === 'tuck' || bird.legs === 'dangle' || bird.legs === 'dangleB';
    const effDy = isAir ? (bird.dy || 0) : Math.min(4, (bird.dy || 0) + 3);
    if (patKey) {
      if (grip) hold(grid, x + grip[0], y + grip[1], bird.dx, effDy);
      stampPat(grid, PROPS32[patKey], x, y);
    }
    return { grid, sym, shadowW };
  }

  const HANDLERS = {
    idle({ opts, variant, tickIdx, f2, reduced, scanEye, applyBlink, airborne, airWing, airDy }) {
      // 空中悬停（idle:hover 或 airborne===true）：纯高频扇翅悬停 + 收爪 + 无地面阴影（绝不粘死粉色花朵！）
      if (airborne) {
        let airEye = opts.hover || opts.crystal ? 'happy' : scanEye;
        if (variant === 'blink' && !reduced) {
          const bc = tickIdx % 8;
          airEye = bc < 2 ? 'blink' : (bc === 2 || bc === 7) ? 'half' : scanEye;
        } else {
          airEye = applyBlink(airEye);
        }
        const airCrest = variant === 'crest' && !reduced ? (Math.floor(tickIdx / 3) % 2 === 0) : Boolean(opts.crest);
        const grid = buildBase({
          wing: airWing,
          eye: airEye,
          crest: airCrest,
          puff: variant === 'breath' && !reduced && Math.floor(tickIdx / 3) % 2 === 0,
          dx: -1,
          dy: airDy,
          lean: 1,
          beak: opts.crystal ? 'up' : 'normal',
          legs: 'tuck',
        });
        const sym = opts.crystal ? { name: 'spark', x: 22, y: 2 } : null;
        return { grid, sym, shadowW: 0 };
      }
      // 地面晶花待机（idle:crystal）：稳站两只小脚，收拢翅膀，欢喜仰望前方地上盛开的晶花/宝石
      if (opts.crystal) {
        const bob = !reduced && Math.floor(tickIdx / 5) % 2 ? 1 : 0;
        const grid = buildBase({ wing: 'tuck', eye: applyBlink('happy'), dx: -3, dy: bob, lean: 1, beak: 'up', legs: 'stand' });
        stampPat(grid, PROPS32.bloom, 24, 22);
        return { grid, sym: { name: 'spark', x: 23, y: 12 }, shadowW: 20 };
      }
      // 地面双脚站立待机（idle / breath / blink / crest / earL / earR）：收拢翅膀 + 清晰两只站立小脚 + 自然周期呼吸/眨眼/竖冠/抖耳羽！
      const side = opts.earTwitch || opts.clawSnap;
      const hasTuft = !opts.crest && (side === 'L' || side === 'R');
      const tuftActive = hasTuft && (reduced || (tickIdx % 4) < 2);
      const tuft = tuftActive ? side : null;
      const wing = tuft ? `ear${tuft}` : 'tuck';
      const crestOn = variant === 'crest'
        ? (reduced ? true : Math.floor(tickIdx / 3) % 2 === 0)
        : Boolean(opts.crest);
      const breathInhale = variant === 'breath'
        ? (reduced ? true : Math.floor(tickIdx / 3) % 2 === 0)
        : Boolean(opts.breath);
      let groundEye = applyBlink(scanEye);
      if (variant === 'blink' && !reduced) {
        const bc = tickIdx % 8;
        groundEye = bc < 2 ? 'blink' : (bc === 2 || bc === 7) ? 'half' : scanEye;
      }
      const bob = variant === 'breath'
        ? (breathInhale ? 1 : 0)
        : variant === 'crest'
          ? (crestOn ? 0 : 1)
          : opts.breath
            ? 1
            : !reduced && !hasTuft && !opts.crest
              ? Math.floor(tickIdx / 4) % 2
              : 0;
      const grid = buildBase({
        wing,
        eye: groundEye,
        crest: crestOn,
        earTuft: tuft,
        puff: breathInhale,
        dy: bob,
        legs: 'stand',
      });
      return { grid, shadowW: breathInhale ? 24 : 20 };
    },

    walk({ opts, tickIdx, reduced, scanEye, applyBlink, airborne, airWing, airDy }) {
      if (airborne) {
        return {
          grid: buildBase({ wing: airWing, eye: applyBlink(scanEye), dy: airDy, lean: 1, tailUp: 1, legs: 'tuck', flip: opts.dir === 'left' }),
          shadowW: 0,
        };
      }
      // 地面小鸟双脚迈步：收拢双翅，双脚清晰交替跨步！
      const step = Math.floor(tickIdx / 2) % 4;
      const legs = reduced ? 'stand' : ['stepA', 'stand', 'stepB', 'stand'][step];
      return {
        grid: buildBase({ wing: 'tuck', eye: applyBlink(scanEye), dy: -(step % 2), lean: 1, tailUp: 1, legs, flip: opts.dir === 'left' }),
        shadowW: 20,
      };
    },

    lookNod({ opts, lt, applyBlink, airborne, airWing, airDy }) {
      const left = opts.dir === 'left', at = Number(opts.clipParam ?? 9), nod = lt >= at && lt < at + 2;
      const grid = buildBase({
        wing: airborne ? airWing : 'tuck',
        eye: nod ? 'happy' : applyBlink('openR'),
        dy: airborne ? airDy + (nod ? 1 : 0) : (nod ? 1 : 0),
        legs: airborne ? 'tuck' : 'stand',
        flip: left,
      });
      return { grid, sym: lt >= at + 2 && lt < at + 8 ? { name: 'heart', x: left ? 8 : 17, y: 2 } : null, shadowW: airborne ? 0 : 20 };
    },

    gaze({ opts, tickIdx, reduced, applyBlink, airborne, airWing, airDy }) {
      const up = opts.clipParam === 1 || opts.dir === 'up';
      const gp = reduced ? 0 : tickIdx % 12;
      const baseEye = up ? 'up' : 'openR';
      const eye = !reduced && gp === 9 ? 'blink' : applyBlink(baseEye);
      const dy = airborne ? airDy : (gp >= 4 && gp <= 7 ? 1 : 0);
      const lean = !reduced && gp >= 2 && gp <= 5 ? 1 : 0;
      return {
        grid: buildBase({
          wing: airborne ? airWing : 'tuck',
          eye,
          beak: up ? 'up' : opts.dir === 'down' ? 'down' : 'normal',
          earTuft: opts.earTwitch,
          lean,
          dy,
          legs: airborne ? 'tuck' : 'stand',
          flip: opts.dir === 'left',
        }),
        shadowW: airborne ? 0 : 20,
      };
    },

    happy: ({ f2, airborne, airWing, airDy }) => ({
      grid: buildBase({
        wing: airborne ? airWing : 'tuck',
        eye: 'happy',
        crest: !airborne && Boolean(f2),
        dy: airborne ? airDy : 0,
        legs: airborne ? 'tuck' : 'stand',
      }),
      shadowW: airborne ? 0 : 20,
    }),

    pet: ({ f2, airborne, airWing, airDy }) => ({
      grid: buildBase({
        wing: airborne ? airWing : 'tuck',
        eye: 'happy',
        dy: airborne ? airDy : (f2 ? 1 : 0),
        legs: airborne ? 'tuck' : 'stand',
      }),
      shadowW: airborne ? 0 : 20,
    }),

    angry: ({ f2, airborne, airWing, airDy }) => ({
      grid: buildBase({
        wing: airborne ? airWing : 'angry',
        crest: true,
        eye: 'squint',
        dy: airborne ? airDy : (f2 ? 0 : 1),
        tailUp: -2,
        legs: airborne ? 'tuck' : 'stand',
      }),
      shadowW: airborne ? 0 : 20,
    }),

    wow: ({ f2, reduced, airborne, airWing, airDy }) => ({
      grid: buildBase({
        wing: airborne ? airWing : (f2 && !reduced ? 'earR' : 'tuck'),
        eye: 'wide',
        beak: f2 && !reduced ? 'open' : 'up',
        dy: airborne ? airDy - 1 : (f2 && !reduced ? -1 : 0),
        crest: true,
        legs: airborne ? 'tuck' : 'stand',
      }),
      sym: { name: 'bang', x: 22, y: 2 + (f2 && !reduced ? 0 : 1) },
      shadowW: airborne ? 0 : 20,
    }),

    sulk: ({ c2 }) => ({ grid: buildBase({ wing: 'tuck', eye: c2 ? 'squint' : 'shut', beak: 'down', beakLen: 7, lean: -1, dy: 1, earTuft: 'L', legs: 'stand' }), sym: { name: c2 ? 'vein2' : 'vein', x: 17, y: 2 }, shadowW: 20 }),
    worry: ({ c2 }) => ({ grid: buildBase({ wing: 'tuck', eye: c2 ? 'half' : 'squint', dx: c2 ? -1 : 0, dy: 1, legs: 'stand' }), sym: { name: 'sweat', x: 10 + (c2 ? -1 : 0), y: 8 + c2 }, shadowW: 20 }),
    tilt: ({ c2, f2, airborne }) => ({ grid: buildTilt(c2, airborne, f2), sym: { name: 'qmark', x: 22, y: 1 + c2 }, shadowW: airborne ? 0 : 20 }),

    salute: ({ lt, reduced, airborne, airWing, airDy }) => {
      const sp = reduced ? 4 : lt % 12;
      const raised = sp >= 2 && sp < 10;
      const nod = sp >= 7 && sp <= 9;
      return {
        grid: buildBase({
          wing: airborne ? airWing : (raised ? 'salute' : 'tuck'),
          eye: 'happy',
          beak: raised && !nod ? 'up' : 'normal',
          crest: airborne || (sp >= 3 && sp <= 6),
          dy: airborne ? airDy : (nod ? 1 : 0),
          legs: airborne ? 'tuck' : 'stand',
        }),
        sym: raised ? { name: 'spark', x: 22, y: 2 + (sp % 2) } : null,
        shadowW: airborne ? 0 : 20,
      };
    },

    wave: ({ lt, airborne, airWing, airDy }) => ({
      grid: buildBase({
        wing: airborne ? airWing : (lt < 12 ? ((lt % 4) < 2 ? 'wave' : 'tuck') : 'tuck'),
        eye: 'happy',
        dy: airborne ? airDy : 0,
        legs: airborne ? 'tuck' : 'stand',
      }),
      sym: { name: lt < 12 ? 'note' : 'heart', x: 22, y: 3 },
      shadowW: airborne ? 0 : 20,
    }),

    chatGreet: ({ c2, airborne, airWing, airDy }) => ({
      grid: buildBase({
        wing: airborne ? airWing : 'tuck',
        eye: 'happy',
        beak: !airborne && c2 ? 'small' : 'normal',
        dy: airborne ? airDy : (c2 ? 1 : 0),
        legs: airborne ? 'tuck' : 'stand',
      }),
      sym: { name: c2 ? 'heart' : 'note', x: 22, y: 3 },
      shadowW: airborne ? 0 : 20,
    }),

    jiggle: ({ p3, f2, airborne, airWing, airDy }) => ({
      grid: buildBase({
        wing: airborne ? airWing : 'tuck',
        eye: 'happy',
        dx: p3 === 1 ? -1 : p3 === 2 ? 1 : 0,
        dy: airborne ? airDy : 0,
        legs: airborne ? (f2 ? 'dangle' : 'dangleB') : 'stand',
      }),
      shadowW: airborne ? 0 : 20,
    }),

    spinHop: ({ p4, f2, airborne, airWing, airDy }) => ({
      grid: p4 === 0
        ? buildBase({ wing: airborne ? airWing : 'tuck', eye: 'open', dy: airborne ? airDy : 0, legs: airborne ? 'tuck' : 'stand' })
        : p4 === 1
          ? buildFront('open', airborne ? airDy : 0, false, null, airborne, f2)
          : p4 === 2
            ? buildBase({ wing: airborne ? airWing : 'tuck', eye: 'open', dy: airborne ? airDy : 0, legs: airborne ? 'tuck' : 'stand', flip: true })
            : buildFront('happy', airborne ? airDy : -1, true, null, airborne, f2),
      shadowW: airborne ? 0 : 20,
    }),

    cheerSticks: ({ p4, f2, airborne }) => ({
      grid: buildCheerSticks(p4, airborne, f2),
      sym: { name: 'note', x: 13, y: (p4 % 2 === 1) ? 1 : 2 },
      shadowW: airborne ? 0 : 20,
    }),

    balance: ({ f2, p4, reduced, airborne, airWing, airDy }) => {
      const sway = reduced ? 0 : [-1, 0, 1, 0][p4];
      const gWing = reduced ? 'spread' : (p4 === 1 ? 'earL' : p4 === 3 ? 'earR' : 'spread');
      return {
        grid: buildBase({
          wing: airborne ? airWing : gWing,
          eye: p4 === 2 && !reduced ? 'open' : 'wide',
          dx: airborne ? (f2 ? -1 : 1) : sway,
          dy: airborne ? airDy : (p4 === 2 && !reduced ? 1 : 0),
          legs: airborne ? 'tuck' : 'stand',
        }),
        shadowW: airborne ? 0 : 20,
      };
    },

    dangle: ({ lt, f2, p4, airborne }) => ({
      grid: buildBase({
        wing: airborne ? (f2 ? 'flailB' : 'flailA') : 'tuck',
        eye: airborne ? 'wide' : 'happy',
        beak: airborne ? (f2 ? 'open' : 'up') : 'normal',
        beakLen: 7,
        dy: airborne ? [-4, -3, -4, -5][p4] : 1,
        dx: airborne ? [-1, 0, 1, 0][p4] : 0,
        legs: f2 ? 'dangleB' : 'dangle',
        crest: airborne,
      }),
      sym: airborne && lt < 4 ? { name: 'bang', x: 25, y: 2 } : null,
      shadowW: airborne ? 0 : 20,
    }),

    flat: ({ tickIdx, reduced }) => ({
      grid: buildFlat(reduced ? 0 : Math.floor(tickIdx / 3) % 2, reduced ? 0 : Math.floor(tickIdx / 2) % 2),
      shadowW: 24,
    }),
    squash: ({ p4, reduced }) => {
      const sq = reduced ? 2 : [3, 2, 0, 1][p4];
      return {
        grid: buildBase({
          wing: 'tuck',
          eye: sq >= 2 ? 'shut' : sq === 1 ? 'half' : 'open',
          puff: sq >= 2,
          dy: sq,
          legs: 'stand',
        }),
        shadowW: sq >= 2 ? 24 : 20,
      };
    },
    peek: ({ p4 }) => ({ grid: buildBase({ wing: 'tuck', eye: p4 === 3 ? 'half' : 'open', dy: 2, tailUp: -2, beak: 'down', legs: 'none' }), shadowW: 20 }),
    loaf: ({ tickIdx, reduced }) => ({ grid: buildLoaf('shut', 0, reduced ? 0 : (Math.floor(tickIdx / 5) % 2)), shadowW: 22 }),
    sleep: ({ tickIdx, reduced }) => {
      const sDy = reduced ? 0 : (Math.floor(tickIdx / 6) % 2), z2 = Math.floor(tickIdx / 5) % 2;
      return { grid: buildLoaf('shut', sDy, sDy), sym: z2 ? { name: 'z2', x: 23, y: 4 + sDy } : { name: 'z1', x: 21, y: 8 + sDy }, shadowW: 22 };
    },

    yawn: ({ lt, reduced, airborne, airWing, airDy }) => {
      const yl = reduced ? 5 : lt % 16;
      const peak = yl >= 2 && yl <= 11;
      const transition = yl === 1 || yl === 12 || yl === 13;
      const sym = !peak
        ? null
        : yl >= 5 && yl <= 8
          ? { name: 'z1', x: 23, y: 2 }
          : { name: 'tilde', x: 23, y: yl < 5 ? 4 : 3 };
      const grid = buildBase({
        wing: airborne ? airWing : 'tuck',
        eye: peak ? 'shut' : transition ? 'half' : 'open',
        beak: peak ? 'yawn' : transition ? 'small' : 'normal',
        lean: peak ? -1 : 0,
        puff: yl >= 3 && yl <= 10,
        dy: airborne ? airDy : (peak ? 1 : 0),
        legs: airborne ? 'tuck' : 'stand',
      });
      return { grid, sym, shadowW: airborne ? 0 : (peak ? 22 : 20) };
    },

    stretch: ({ lt, reduced }) => {
      const sl = reduced ? 8 : lt % 18;
      if (sl < 4) {
        return {
          grid: buildBase({ wing: 'tuck', eye: 'half', beak: 'down', dy: 2, puff: true, legs: 'stand' }),
          sym: null,
          shadowW: 22,
        };
      }
      if (sl < 7) {
        return {
          grid: buildBase({ wing: 'mid', eye: 'shut', beak: 'up', dy: 0, lean: -1, legs: 'stand' }),
          sym: null,
          shadowW: 20,
        };
      }
      if (sl < 13) {
        return {
          grid: buildBase({ wing: 'spread', eye: 'shut', beak: 'up', dy: -1, lean: -1, crest: true, puff: true, legs: 'stand' }),
          sym: { name: 'tilde', x: 21, y: 2 + (sl % 2) },
          shadowW: 18,
        };
      }
      if (sl < 16) {
        return {
          grid: buildBase({ wing: 'down', eye: 'happy', beak: 'normal', dy: 0, legs: 'stand' }),
          sym: { name: 'spark', x: 22, y: 4 },
          shadowW: 20,
        };
      }
      return {
        grid: buildBase({ wing: 'tuck', eye: 'open', beak: 'normal', dy: 1, legs: 'stand' }),
        sym: null,
        shadowW: 20,
      };
    },

    catStretch({ lt, reduced }) {
      const cl = reduced ? 10 : lt % 26;
      if (cl < 6) {
        return {
          grid: buildLoaf('shut', 0, cl % 3 === 0 ? 1 : 0, 0),
          sym: { name: 'z1', x: 23, y: 7 + (cl % 2) },
          shadowW: 22,
        };
      }
      if (cl < 16) {
        const depth = cl < 9 ? 0.6 : cl < 14 ? 1.15 : 0.8;
        return {
          grid: buildCatBow(depth, cl < 8 ? 'half' : 'shut'),
          sym: cl >= 10 && cl <= 14 ? { name: 'tilde', x: 22, y: 5 } : null,
          shadowW: 24,
        };
      }
      if (cl < 22) {
        const rise = Math.min(8, 3 + (cl - 16) * 2);
        return {
          grid: buildLoaf('shut', 0, 0, rise),
          sym: { name: 'tilde', x: 20, y: 3 + (cl % 2) },
          shadowW: 22,
        };
      }
      const settle = Math.max(0, 6 - (cl - 22) * 2);
      return {
        grid: buildLoaf('happy', 0, 0, settle),
        sym: null,
        shadowW: 22,
      };
    },
    groom: ({ tickIdx }) => ({ grid: buildGroom(Math.floor(tickIdx / 2) % 4), shadowW: 20 }),

    // ---- 18 PROP POSES (Native 32x32, Grounded Two-Feet + Airborne Hover Variants) ----
    write({ f2 }) {
      const res = propScene({ wing: 'forward', eye: 'openR', beak: 'down', dx: -3, dy: 1, lean: 1 }, 'sheet', 19, 25, null, null);
      const x = 24 + f2;
      poly(res.grid, [[x-3,25],[x-1,19],[x+2,17],[x,23]], 'A');
      rect(res.grid, x, 17, 2, 3, 'E'); rect(res.grid, x - 3, 24, 2, 2, 'k');
      return res;
    },
    polish({ c2, p4 }) {
      const res = propScene({ wing: 'forward', eye: p4 === 2 ? 'happy' : 'openR', lean: 1 }, 'mug', 23, 23, p4 === 2 ? { name: 'spark', x: 23, y: 12 } : null);
      rect(res.grid, 22 + c2, 21 + c2, 5, 3, 'd'); rect(res.grid, 23 + c2, 21 + c2, 3, 2, 'c');
      return res;
    },
    readAlong({ lt, applyBlink }) {
      const nod = lt >= 2 && lt < 14 && (lt % 4) >= 2;
      return propScene({ wing: 'tuck', eye: applyBlink(nod ? 'half' : 'openR'), beak: nod ? 'down' : 'normal', dx: -3, dy: nod ? 2 : 1 }, 'book0', 22, 23, { name: 'note', x: 21, y: 4 });
    },
    eat({ lt, c2 }) {
      const done = lt >= 21, pk = !done && c2 === 1;
      const res = propScene({ wing: pk ? 'forward' : 'tuck', eye: done ? 'happy' : pk ? 'half' : 'openR', beak: pk ? 'down' : 'normal', dx: -3, dy: pk ? 2 : 1, lean: pk ? 1 : 0 }, done ? 'bowlEmp' : 'bowlFull', 23, 25, done ? { name: 'heart', x: 18, y: 3 } : null);
      if (!done) { rect(res.grid, 22 + c2, 20 - c2, 1, 4, 'n'); rect(res.grid, 24 + c2, 20 - c2, 1, 4, 'n'); }
      return res;
    },
    eatFish({ lt, c2 }) {
      const done = lt >= 19, pk = !done && c2 === 1;
      return propScene({ wing: pk ? 'forward' : 'tuck', eye: done ? 'happy' : 'half', beak: pk ? 'down' : 'normal', dy: pk ? 2 : 1, lean: pk ? 1 : 0 }, done ? 'fishBone' : 'fishFull', 22, pk ? 21 : 24, done ? { name: 'heart', x: 18, y: 3 } : null);
    },
    feedCoffee: ({ c2 }) => propScene({ wing: 'forward', eye: 'happy' }, c2 ? 'cupHot1' : 'cupHot0', 23, 22, { name: 'heart', x: 18, y: 3 }),
    feedDonut: ({ lt, c2 }) => propScene({ wing: 'forward', eye: 'happy', beak: c2 ? 'down' : 'normal', dy: c2 ? 2 : 1 }, lt >= 10 ? 'donut1' : 'donut0', 23, c2 ? 18 : 20, { name: 'heart', x: 18, y: 3 }),
    nightSip: ({ c2 }) => propScene({ wing: 'tuck', eye: c2 ? 'happy' : 'half', beak: 'down', dy: 1 + c2 }, c2 ? 'cupHot1' : 'cupHot0', 22, 18 + c2, { name: 'tilde', x: 19, y: 4 }),
    letter({ lt }) {
      const st = lt < 6 ? 0 : lt < 11 ? 1 : 2;
      const pat = st === 0 ? 'envSeal' : st === 1 ? 'envOpen' : 'letter';
      return propScene({ wing: st === 2 ? 'forward' : 'tuck', eye: lt >= 19 ? 'happy' : lt >= 10 ? 'half' : 'openR', beak: st === 1 ? 'up' : 'normal' }, pat, 22, st === 0 ? 24 : st === 1 ? 22 : 18, lt >= 19 ? { name: 'heart', x: 18, y: 3 } : null);
    },
    plant({ lt }) {
      const pl = lt < 8, bl = lt >= 17 && lt <= 22, wi = lt >= 27;
      const res = propScene({ wing: bl ? 'wave' : 'tuck', eye: bl ? 'happy' : wi ? 'half' : 'openR', beak: pl ? 'down' : 'normal', dy: pl ? 2 : 1 }, null, 0, 0, bl ? { name: 'spark', x: 23, y: 6 } : wi ? { name: 'sweat', x: 10, y: 8 } : null);
      drawPlantStage(res.grid, lt);
      return res;
    },
    butterfly({ lt, c2, airborne, airWing, airDy }) {
      const rest = !airborne && lt >= 24, leftSide = !rest && (lt % 16 >= 8);
      const grid = buildBase({
        wing: airborne ? airWing : 'tuck',
        eye: rest ? 'happy' : 'openR',
        beak: rest ? 'normal' : 'up',
        beakLen: 8,
        dx: -2,
        dy: airborne ? airDy : 0,
        legs: airborne ? 'tuck' : 'stand',
        flip: leftSide,
      });
      if (rest) { stampPat(grid, PROPS32.bfRest, 24, 11); return { grid, sym: { name: 'spark', x: 19, y: 2 }, shadowW: 20 }; }
      stampPat(grid, c2 ? PROPS32.bfUp : PROPS32.bfDn, leftSide ? 3 : 24, (leftSide ? 4 : 5) + c2);
      return { grid, shadowW: airborne ? 0 : 20 };
    },
    chaseDot({ lt, c2 }) {
      const dx = [25, 28, 23][lt % 3], dy = [27, 28, 26][lt % 3];
      const grid = buildBase({ wing: 'tuck', eye: 'wide', beak: 'down', beakLen: 8, dx: c2 ? -1 : -3, dy: 2, lean: 1, legs: c2 ? 'stepA' : 'stand' });
      rect(grid, dx, dy, 2, 2, 'L'); setPx(grid, dx - 1, dy, 'P'); setPx(grid, dx + 2, dy + 1, 'P');
      return { grid, sym: { name: 'spark', x: 20, y: 4 }, shadowW: 20 };
    },
    dragonFlame({ lt, airborne, airWing, airDy }) {
      const fl = lt % 3;
      const grid = buildBase({
        wing: airborne ? airWing : 'tuck',
        eye: fl === 2 ? 'squint' : 'happy',
        beak: 'open',
        beakLen: 6,
        dx: -5,
        dy: airborne ? airDy : 0,
        crest: true,
        legs: airborne ? 'tuck' : 'stand',
      });
      const len = fl === 0 ? 6 : fl === 1 ? 10 : 9;
      const fy = 13 + (airborne ? airDy : 3);
      for (let i = 0; i < len; i++) {
        const sp = Math.min(3, Math.floor(i * 0.4) + (fl === 1 ? 1 : 0));
        for (let dy = -sp; dy <= sp; dy++) {
          const r = Math.abs(dy) / Math.max(1, sp);
          setPx(grid, 21 + i, fy + dy, i < 2 ? 'V' : r < 0.35 ? 'Y' : r < 0.72 ? 'f' : 'F');
        }
      }
      return { grid, sym: { name: 'fireSpark' + fl, x: 18, y: 3 }, shadowW: airborne ? 0 : 20 };
    },
    whaleSpout({ lt, c2, airborne, airWing, airDy }) {
      const phase = lt % 3, spread = 3 * phase, drop = [1, 0, 5][phase];
      const grid = buildBase({
        wing: airborne ? airWing : 'tuck',
        eye: 'happy',
        beak: 'up',
        dy: airborne ? airDy : c2,
        legs: airborne ? 'tuck' : 'stand',
      });
      const droplets = [[8 - spread, 8 + drop], [12 - spread, 5 + drop], [24 + spread, 9 + drop], [20 + spread, 5 + drop]];
      for (const [x, y] of droplets) {
        rect(grid, x, y, 2, 3, 'A'); rect(grid, x, y, 2, 1, 'E');
      }
      return { grid, shadowW: airborne ? 0 : 20 };
    },
    onFire({ lt }) {
      const cool = lt >= 30, bg = mk32();
      if (!cool) drawFireBackdrop(bg, lt < 5 ? 1 : lt < 10 ? 2 : 3, lt % 4);
      overlayGrid(bg, buildBase({ wing: 'tuck', eye: 'open', beakLen: 7, dx: -3, dy: 0, legs: 'stand' }));
      hold(bg, 24, 26, -3, 3);
      stampPat(bg, PROPS32.mug, 22, 23);
      return { grid: bg, sym: cool ? { name: 'smoke', x: 15, y: 4 } : { name: 'fireSpark' + (lt % 3), x: 14, y: 2 }, shadowW: 20 };
    },
    siren({ lt, c2, airborne, airWing, airDy }) {
      const blue = Math.floor(lt / 6) % 2 === 1, step = lt % 4;
      const dy = airborne ? airDy : (c2 ? 1 : 0);
      const effDy = airborne ? dy : Math.min(4, dy + 3);
      const grid = buildBase({
        wing: airborne ? airWing : 'angry',
        eye: 'wide',
        dy,
        legs: airborne ? 'tuck' : 'stand',
      });
      stampPat(grid, PROPS32[step === 3 ? 'sirenDim' : blue ? 'sirenB' : 'sirenR'], 14, 7 + effDy);
      const bCh = blue ? 'A' : 'L', hCh = blue ? 'E' : 'H';
      if (step === 0) { poly(grid, [[14, 6 + effDy], [2, 2 + effDy], [2, 7 + effDy], [14, 8 + effDy]], bCh); rect(grid, 4, 4 + effDy, 4, 2, hCh); }
      else if (step === 1) { rect(grid, 13, 1 + Math.max(0, effDy), 8, 3, hCh); rect(grid, 11, Math.max(0, effDy), 12, 2, bCh); }
      else if (step === 2) { poly(grid, [[20, 6 + effDy], [30, 2 + effDy], [30, 7 + effDy], [20, 8 + effDy]], bCh); rect(grid, 24, 4 + effDy, 4, 2, hCh); }
      return { grid, sym: { name: c2 ? 'bang' : 'sweat', x: 24, y: airborne ? 10 : 7 }, shadowW: airborne ? 0 : 20 };
    },
    rickroll({ lt, c2, p4 }) {
      const y = lt >= 34 ? 26 : lt >= 31 ? 23 : 14;
      const { grid } = propScene({ wing: p4 % 2 ? 'wave' : 'forward', eye: c2 ? 'happy' : 'open', beak: c2 ? 'open' : 'normal', dx: -3, dy: [0, 1, 0, 0][p4], lean: [1, 0, -1, 0][p4] });
      rect(grid, 25, y + 3, 2, Math.max(0, 29 - (y + 3)), 'z');
      rect(grid, 23, 28, 6, 2, 'z');
      stampPat(grid, PROPS32.mic, 23, y);
      return { grid, sym: { name: 'note', x: 21, y: 2 + c2 }, shadowW: 20 };
    },
    carry: ({ f2, reduced, airborne, airWing, airDy }) => ({
      grid: buildBase({
        wing: airborne ? airWing : (f2 && !reduced ? 'forward' : 'tuck'),
        eye: 'up',
        beak: 'up',
        beakLen: 8,
        dy: airborne ? airDy - 1 : (f2 && !reduced ? -1 : 0),
        legs: airborne ? 'tuck' : 'stand',
      }),
      shadowW: airborne ? 0 : 20,
    }),

    // ---- 10 SLASH COMMAND POSES (Native 32x32) ----
    slashPlan({ lt }) {
      const nod = lt >= 8 && lt < 11, ok = lt >= 14;
      return propScene({ wing: 'forward', eye: ok ? 'happy' : 'openR', beak: nod ? 'down' : 'normal', dy: nod ? 2 : 1 }, 'blueprint', 22, 18, { name: ok ? 'spark' : 'note', x: 18, y: 3 });
    },
    slashGoal({ lt, c2, airborne, airWing, airDy }) {
      const fired = lt >= 8, hit = lt >= 14;
      const res = propScene(
        {
          wing: airborne ? airWing : 'tuck',
          eye: hit ? 'happy' : 'squint',
          beak: fired ? 'up' : 'normal',
          dy: airborne ? airDy : 1,
          legs: airborne ? 'tuck' : 'stand',
        },
        'target',
        24,
        7,
        hit ? { name: 'spark', x: 24, y: 1 } : null,
        null,
        airborne ? 0 : 20
      );
      if (fired) {
        const x = Math.min(26, 21 + lt - 8);
        rect(res.grid, x - 3, 11 - c2, 4, 2, 'Y');
        rect(res.grid, x, 11 - c2, 2, 2, 'V');
      } else rect(res.grid, 13, 10 + c2, 7, 2, 'R');
      return res;
    },
    slashBoost({ lt, f2, c2, airborne, airWing, airDy }) {
      const dx = Math.min(2, Math.floor(lt / 3)) - 2;
      const dy = airborne ? airDy : 0;
      const effDy = airborne ? dy : Math.min(4, dy + 3);
      const grid = buildBase({
        wing: airborne ? airWing : 'forward',
        eye: 'wide',
        dx,
        dy,
        legs: airborne ? 'tuck' : 'stand',
      });
      stampPat(grid, PROPS32.rocket, 23 + dx, 15 + effDy);
      hold(grid, 23 + dx, 17 + effDy, dx, effDy);
      rect(grid, 1, 21 + f2, 7, 2, 'E'); rect(grid, 4, 25 - c2, 6, 2, 'Y');
      return { grid, sym: { name: 'spark', x: 23, y: 2 }, shadowW: airborne ? 0 : 20 };
    },
    slashTeam({ c2, airborne, airWing, airDy }) {
      const res = propScene(
        {
          wing: airborne ? airWing : 'salute',
          eye: 'happy',
          beak: 'up',
          dx: -3,
          dy: airborne ? airDy : 0,
          legs: airborne ? 'tuck' : 'stand',
        },
        c2 ? 'flag1' : 'flag0',
        22,
        8,
        { name: 'spark', x: 15, y: 1 },
        [0, 6],
        airborne ? 0 : 20
      );
      const y = 7 + c2;
      rect(res.grid, 3, y + 1, 5, 4, '#'); rect(res.grid, 1, y - 1 + c2, 3, 3, 's');
      rect(res.grid, 7, y + 2, 3, 1, 'b'); rect(res.grid, 5, y + 1, 2, 2, 'o');
      return res;
    },
    slashBrowser({ c2 }) {
      const res = propScene({ wing: 'forward', eye: 'openR', dy: 1 + c2 }, 'browser', 22, 17, null, [0, 5]);
      rect(res.grid, 26 + c2 * 2, 21 - c2, 2, 2, 'C');
      setPx(res.grid, 28 + c2 * 2, 22 - c2, 'A');
      return res;
    },
    slashCompact({ lt, c2 }) {
      const stage = lt < 9 ? 0 : lt < 16 ? 1 : 2;
      return propScene({ wing: stage === 2 ? 'wave' : 'forward', eye: stage === 2 ? 'happy' : 'squint', dy: stage < 2 ? 1 + c2 : 0 }, ['foldOpen', 'foldMid', 'cubeGlow'][stage], 22, 18 + stage, stage === 2 ? { name: 'spark', x: 22, y: 5 } : null);
    },
    slashSchedule({ lt, c2 }) {
      const nod = lt >= 10 && lt < 14;
      const res = propScene({ wing: 'tuck', eye: nod ? 'happy' : 'openR', beak: nod ? 'down' : 'normal', dy: 1 + Number(nod) }, 'clock', 23, 15 + c2, null, [1, 5]);
      rect(res.grid, 26, 17 + c2, 2, 4, 'D');
      rect(res.grid, c2 ? 25 : 27, 18 + c2, 2, 2, 'D');
      return res;
    },
    slashGrill({ lt, c2 }) {
      const answer = lt >= 8 && lt < 14;
      const res = propScene({ wing: 'forward', eye: answer ? 'wide' : 'squint', beak: answer ? 'small' : 'normal', dy: 1 + c2 }, 'micHand', 23 - c2, 14 + c2, { name: answer ? 'bang' : 'qmark', x: 24, y: 2 }, [2, 3]);
      rect(res.grid, 11, 1, 9, 2, 'Y'); rect(res.grid, 13, 3, 5, 2, 'V');
      return res;
    },
    slashLearnBook: ({ c2 }) => propScene({ wing: 'tuck', eye: c2 ? 'half' : 'openR', beak: 'down' }, c2 ? 'book1' : 'book0', 22, 20, { name: 'note', x: 20, y: 3 }, [0, 3]),
    slashLearnBulb: ({ lt, airborne, airWing, airDy }) => propScene(
      {
        wing: airborne ? airWing : (lt >= 9 ? 'wave' : 'tuck'),
        eye: lt >= 9 ? 'happy' : 'half',
        beak: lt >= 9 ? 'up' : 'normal',
        dx: 0,
        dy: airborne ? airDy : (lt >= 9 ? 0 : 1),
        legs: airborne ? 'tuck' : 'stand',
      },
      lt >= 9 ? 'bulbOn' : 'bulbOff',
      12,
      1,
      { name: lt >= 9 ? 'spark' : 'qmark', x: 23, y: 3 },
      null,
      airborne ? 0 : 20
    ),
  };
  const ALL_POSE_KEYS = Object.freeze([...Object.keys(HANDLERS), 'yawnStretch']);

  const frameIndex = (value) => Math.max(0, Math.floor(Number(value)) || 0);

  function resolvePose(rawPoseKey, tickIdx, rawOpts = {}) {
    const { key: poseKey, variant, opts } = normalizePose(rawPoseKey, rawOpts || {});
    const reduced = !!opts.reduced;
    tickIdx = reduced || !Number.isFinite(Number(tickIdx)) ? 0 : frameIndex(tickIdx);
    const lt = Number.isFinite(Number(opts.clipTick ?? tickIdx)) ? frameIndex(opts.clipTick ?? tickIdx) : tickIdx;
    if (poseKey === 'yawnStretch') {
      const yl = reduced ? 5 : lt % 26;
      const first = yl < 12;
      return {
        ...resolvePose(first ? 'yawn' : 'stretch', tickIdx, {
          ...opts,
          airborne: false,
          clipTick: first ? yl : Math.min(17, Math.floor(((yl - 12) * 18) / 14)),
        }),
        poseKey,
      };
    }
    const f2 = tickIdx % 2, c2 = reduced ? 0 : lt % 2, p3 = tickIdx % 3, p4 = tickIdx % 4;
    const blinkStage = opts.blinkStage || (opts.blink ? 'closed' : null);
    const scanEye = opts.eyeScan === -1 ? 'openL' : opts.eyeScan === 1 ? 'openR' : 'open';
    const applyBlink = (eye) => {
      if (!blinkStage || !BLINKABLE.has(poseKey)) return eye;
      const side = eye === 'openL' || eye === 'openR' ? eye.at(-1) : '';
      return (blinkStage === 'half' ? 'half' : 'blink') + side;
    };
    const explicitAir = typeof opts.airborne === 'boolean' ? opts.airborne : null;
    const airborne = explicitAir !== null ? explicitAir : Boolean(opts.hover || INHERENT_AIR_KEYS.has(poseKey));
    const airWing = !reduced && f2 ? 'hoverB' : 'hoverA';
    const airDy = reduced ? -2 : (-2 + (f2 ? -1 : 0));
    const ctx = {
      opts, variant, tickIdx, lt, reduced, f2, c2, p3, p4,
      wSeq: ['high', 'wide', 'down'][p3],
      scanEye, applyBlink, airborne, airWing, airDy,
    };
    const handler = Object.hasOwn(HANDLERS, poseKey) ? HANDLERS[poseKey] : HANDLERS.idle;
    const { grid, shadowW = airborne ? 0 : 20, sym } = handler(ctx);
    const name = SYM_ALIAS[opts.sym] || opts.sym;
    const override = Object.hasOwn(PI_SYMS, name);
    if (override || sym) stampPat(grid, PI_SYMS[override ? name : sym.name], sym?.x ?? 21, sym?.y ?? 3);
    return {
      grid: opts.mirror ? mirrorGrid(grid) : grid,
      shadowW: opts.noShadow || airborne ? 0 : shadowW,
      poseKey,
      airborne,
    };
  }

  // Pi 阴影的 y30 与原版相对原点的 y10 × 2 对齐。
  const alignPrismOrigin = (ox16, oy16) => ({ ox: ox16 * 2, oy: oy16 * 2 - 10 });

  function drawPiHummingbird(ctx, poseKey, tickIdx, oxGrid, oyGrid, pxSize, opts = {}) {
    const res = resolvePose(poseKey, tickIdx, opts), g = res.grid;
    if (res.shadowW > 0) {
      const sx = Math.floor((32 - res.shadowW) / 2);
      ctx.fillStyle = 'rgba(20, 20, 19, 0.19)';
      ctx.fillRect((oxGrid + sx) * pxSize, (oyGrid + 30) * pxSize, res.shadowW * pxSize, 2 * pxSize);
    }
    let lastFill = '';
    for (let y = 0; y < 32; y++) {
      const row = g[y];
      for (let x = 0; x < 32; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        const col = PALETTE[ch];
        if (!col) continue;
        let run = 1;
        while (x + run < 32 && row[x + run] === ch) run++;
        if (col !== lastFill) ctx.fillStyle = lastFill = col;
        ctx.fillRect((oxGrid + x) * pxSize, (oyGrid + y) * pxSize, run * pxSize, pxSize);
        x += run - 1;
      }
    }
    return res;
  }

  const api = { PALETTE: Object.freeze(PALETTE), ALL_POSE_KEYS, MAIN_IDLE_KEYS, IDLE_POSE_KEYS, alignPrismOrigin, drawPiHummingbird, resolvePose };
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  else global.__piHummingbirdRig = api;
})(typeof window !== 'undefined' ? window : globalThis);
