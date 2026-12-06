(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.PRISM_FAITHFUL_32PX = api;
  if (typeof window !== 'undefined' && window && window !== root) {
    window.PRISM_FAITHFUL_32PX = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (root) {
  'use strict';

  /**
   * Prism 原版四宠「严格保形、仅升分至 32×32」精准像素艺术升分管线
   * - 唯一真理来源：C:\orca\obsidian-prism\dual-mascot-rig.js 的真实图层输出与原版色板 PALETTES
   * - 严禁改变任何原版角色体型、轮廓、比例、神态或色板，严禁添加描边/高光/外来颜色
   * - 层级分离 + 轮廓优先斜率精确 2× 升分 + 保护眼睛/窄脚底/细对角线 + 半透明尾迹/光束独立平滑
   * - 与 Pi 蜂鸟 32×32 共享对齐公式 alignPrismOrigin(ox16, oy16) = { ox: ox16 * 2, oy: oy16 * 2 - 10 }
   */

  const ACTORS = Object.freeze(['dragon', 'clawd', 'cat', 'whale']);
  const GRID_W16 = 30;
  const GRID_H16 = 27;
  const GRID_W32 = GRID_W16 * 2; // 60
  const GRID_H32 = GRID_H16 * 2; // 54
  const BASE_OX16 = 7;
  const BASE_OY16 = 15;
  const CACHE_LIMIT = 1024;

  // 原版色板中仅有的半透明 RGBA 字符（其余全部为不透明 #rrggbb）
  const SEMI_TOKENS = new Set(['h', 'm', 't', 'u', 'i', 'I', 'j', 'J']);

  // 兼容带冒号变体的 idle 姿态键（与 prism-originals-gallery.html 和 pi-hummingbird-rig.js 对齐）
  const IDLE_VARIANTS = Object.freeze({
    breath: { breath: true },
    blink: { blinkStage: 'closed' },
    earL: { earTwitch: 'L', clawSnap: 'L' },
    earR: { earTwitch: 'R', clawSnap: 'R' },
    crystal: { crystal: true },
  });

  // 32×32 保护眼部模板：与 2× 直放同像素面积（12px/眼）、同包围盒，消除 2×2 锯齿断开
  const HAPPY_EYE_32 = Object.freeze([
    '..oo..',
    '.oooo.',
    'oo..oo',
    'o....o',
  ]);
  const SQUINT_EYE_L_32 = Object.freeze([
    'oo..',
    '.oo.',
    '..oo',
    '..oo',
    '.oo.',
    'oo..',
  ]);
  const SQUINT_EYE_R_32 = Object.freeze([
    '..oo',
    '.oo.',
    'oo..',
    'oo..',
    '.oo.',
    '..oo',
  ]);

  let cachedDefaultRig = null;
  const rigMetaCache = new WeakMap();
  const frameCache = new Map();

  function resolveRig(explicitRig) {
    if (explicitRig && explicitRig.buildClipLayers && explicitRig.PALETTES) return explicitRig;
    if (root && root.__agDualMascotRig) return root.__agDualMascotRig;
    if (typeof window !== 'undefined' && window && window.__agDualMascotRig) return window.__agDualMascotRig;
    if (cachedDefaultRig) return cachedDefaultRig;
    if (typeof require === 'function') {
      try {
        cachedDefaultRig = require('../../obsidian-prism/dual-mascot-rig.js');
        return cachedDefaultRig;
      } catch (_) {
        try {
          cachedDefaultRig = require('C:/orca/obsidian-prism/dual-mascot-rig.js');
          return cachedDefaultRig;
        } catch (__) {
          // fall through
        }
      }
    }
    throw new Error('PRISM_FAITHFUL_32PX: 无法定位原版 dual-mascot-rig.js，请先加载脚本或传入 opts.rig');
  }

  function getRigMeta(rig) {
    let meta = rigMetaCache.get(rig);
    if (meta) return meta;
    const shadowRows = new WeakSet();
    const eyeRows = new WeakMap();
    const propRows = new WeakSet();
    const symRows = new WeakSet();
    const rowSigMap = new WeakMap();

    if (rig.CLAWD_PARTS && rig.CLAWD_PARTS.shadow) {
      for (const part of Object.values(rig.CLAWD_PARTS.shadow)) {
        if (part && part.rows) shadowRows.add(part.rows);
      }
    }
    for (const parts of [rig.CLAWD_PARTS, rig.CAT_PARTS, rig.DRAGON_PARTS, rig.WHALE_PARTS]) {
      if (!parts || !parts.eyes) continue;
      for (const [eyeName, part] of Object.entries(parts.eyes)) {
        if (part && part.rows && !eyeRows.has(part.rows)) {
          eyeRows.set(part.rows, eyeName);
        }
      }
    }
    if (rig.PROPS) {
      for (const part of Object.values(rig.PROPS)) {
        if (part && part.rows) propRows.add(part.rows);
      }
    }
    if (rig.SYMS) {
      for (const part of Object.values(rig.SYMS)) {
        if (part && part.rows) symRows.add(part.rows);
      }
    }
    meta = { shadowRows, eyeRows, propRows, symRows, rowSigMap };
    rigMetaCache.set(rig, meta);
    return meta;
  }

  function getRowsSignature(meta, rows) {
    let sig = meta.rowSigMap.get(rows);
    if (sig === undefined) {
      sig = rows.join('/');
      meta.rowSigMap.set(rows, sig);
    }
    return sig;
  }

  function computeLayersKey(meta, kind, mirror, layers) {
    let key = kind + '|' + (mirror ? '1' : '0');
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i];
      if (!l || !l.rows || !l.rows.length) continue;
      key += '|' + l.ox + ',' + l.oy + ':' + getRowsSignature(meta, l.rows);
    }
    return key;
  }

  function normalizePoseInput(poseKey, rawOpts) {
    const opts = rawOpts && typeof rawOpts === 'object' ? rawOpts : {};
    const str = String(poseKey || 'idle');
    const colon = str.indexOf(':');
    if (colon < 0) return { pose: str, opts };
    const base = str.slice(0, colon);
    const variant = str.slice(colon + 1);
    if (base === 'idle' && Object.prototype.hasOwnProperty.call(IDLE_VARIANTS, variant)) {
      const merged = { ...IDLE_VARIANTS[variant], ...opts };
      if (variant === 'blink' && !opts.blinkStage) merged.blinkStage = 'closed';
      return { pose: 'idle', opts: merged };
    }
    return { pose: base, opts };
  }

  // 与 Pi 蜂鸟 (pi-hummingbird-rig.js) 完全一致的接地阴影基线对齐公式：
  // 原版 shadow 位于 y16 = oy16 + 10（高 1），2× 映射后位于 y32 = 2*oy16 + 20 = oy32 + 30（高 2）
  function alignPrismOrigin(ox16, oy16) {
    return { ox: ox16 * 2, oy: oy16 * 2 - 10 };
  }

  function getPalette(kind, explicitRig) {
    const rig = resolveRig(explicitRig);
    return rig.PALETTES[kind] || rig.PALETTES.clawd;
  }

  /**
   * 核心像素艺术保形 2× 升分器（零外来颜色、水平镜像严格对称）
   * - Stage A：二值轮廓优先平滑（保护对角连通、保护窄竖脚底平贴阴影、保护 1px 缝隙、1:1/2:1/1:2 精确斜率、1px 细斜线等宽平滑）
   * - Stage B：不透明内部色彩曲线平滑（绝不改变外轮廓，保护 90° 矩形边框如书本/蓝图/护目镜）
   */
  function upscaleGrid2x(src) {
    const H = src.length;
    const W = H ? src[0].length : 0;
    const outH = H * 2;
    const outW = W * 2;
    const out = new Array(outH);
    for (let y = 0; y < outH; y++) {
      out[y] = new Array(outW).fill('.');
    }
    if (!H || !W) return out;

    const at = (x, y) => (y >= 0 && y < H && x >= 0 && x < W ? src[y][x] : '.');
    const occ = (x, y) => (y >= 0 && y < H && x >= 0 && x < W && src[y][x] !== '.' ? 1 : 0);

    // 初始化 2× 最近邻（保形基准 IoU = 1.0）
    for (let y = 0; y < H; y++) {
      const sRow = src[y];
      const o0 = out[y * 2];
      const o1 = out[y * 2 + 1];
      for (let x = 0; x < W; x++) {
        const ch = sRow[x];
        if (ch === '.') continue;
        const x2 = x * 2;
        o0[x2] = ch;
        o0[x2 + 1] = ch;
        o1[x2] = ch;
        o1[x2 + 1] = ch;
      }
    }

    // Stage A: Silhouette-first 2× smoothing
    for (let y = 0; y < H; y++) {
      const o0 = out[y * 2];
      const o1 = out[y * 2 + 1];
      for (let x = 0; x < W; x++) {
        const E = src[y][x];
        const mE = E !== '.' ? 1 : 0;
        const A = at(x - 1, y - 1);
        const B = at(x, y - 1);
        const C = at(x + 1, y - 1);
        const D = at(x - 1, y);
        const F = at(x + 1, y);
        const G = at(x - 1, y + 1);
        const Hc = at(x, y + 1);
        const I = at(x + 1, y + 1);

        const mA = A !== '.' ? 1 : 0;
        const mB = B !== '.' ? 1 : 0;
        const mC = C !== '.' ? 1 : 0;
        const mD = D !== '.' ? 1 : 0;
        const mF = F !== '.' ? 1 : 0;
        const mG = G !== '.' ? 1 : 0;
        const mH = Hc !== '.' ? 1 : 0;
        const mI = I !== '.' ? 1 : 0;

        const x2 = x * 2;

        if (mE) {
          // 保护 2px 宽竖直脚掌底面平贴地面阴影（如白龙脚掌），不误伤弧形鲸鱼肚或宽体趴姿
          const isFlatFootL = !mA && !occ(x + 2, y);
          const isFlatFootR = !mC && !occ(x - 2, y);

          // A1: 凸 90° 外角 1px 柔化（同时通过 !mA/!mC/!mG/!mI 保护对角连通不捏断）
          if (!mB && !mD && mF && mH && !mA) o0[x2] = '.';
          if (!mB && !mF && mD && mH && !mC) o0[x2 + 1] = '.';
          if (!mH && !mD && mF && mB && !mG && !isFlatFootL) o1[x2] = '.';
          if (!mH && !mF && mD && mB && !mI && !isFlatFootR) o1[x2 + 1] = '.';

          // A1b: 斜向尖端收尖（猫耳尖、白龙小翼/尾尖、鲸鱼尾鳍尖、胸鳍尖）
          if (!mB && !mD && !mF && mH) {
            if (mI && !mG) o0[x2 + 1] = '.';
            else if (mG && !mI) o0[x2] = '.';
          }
          if (!mH && !mD && !mF && mB) {
            if (mC && !mA) o1[x2 + 1] = '.';
            else if (mA && !mC) o1[x2] = '.';
          }
          if (!mD && !mB && !mH && mF) {
            if (mC && !mI) o0[x2] = '.';
            else if (mI && !mC) o1[x2] = '.';
          }
          if (!mF && !mB && !mH && mD) {
            if (mA && !mG) o0[x2 + 1] = '.';
            else if (mG && !mA) o1[x2 + 1] = '.';
          }

          // A2: 1px 细斜线底侧修边（水平严格镜像对称，配合空腔上侧搭桥形成等宽 2px 45° 斜线）
          if (!mD && !mH && !mG && ((!mF && mI) || (!mB && mA))) {
            o1[x2] = '.';
          }
          if (!mF && !mH && !mI && ((!mD && mG) || (!mB && mC))) {
            o1[x2 + 1] = '.';
          }
        } else {
          // 严格守卫 mB !== mH && mD !== mF：绝不堵死任何 1px 腿缝、角缝、翼缝、杯柄孔、甜甜圈孔
          if (mB !== mH && mD !== mF) {
            // 下左 [0,1]：D 与 H 不透明
            if (mD && mH) {
              if (!mG) {
                // 1px "\" 斜线上侧搭桥（如龙左角、荧光棒、Z 字符）
                o1[x2] = D;
              } else if ((mA || mI) && D === Hc) {
                // 2:1 / 1:2 斜坡或同色内 L 圆角（排除 1:1 45° 阶梯的重复补角与异色窜色）
                o1[x2] = D;
              }
            }
            // 下右 [1,1]：F 与 H 不透明
            if (mF && mH) {
              if (!mI) {
                // 1px "/" 斜线上侧搭桥（如龙右角、荧光棒、Z 字符）
                o1[x2 + 1] = F;
              } else if ((mC || mG) && F === Hc) {
                o1[x2 + 1] = F;
              }
            }
            // 上左 [0,0]：仅同色实心内 L 圆角，不填 1px 斜线底侧
            if (mB && mD && mA && (mC || mG) && B === D) {
              o0[x2] = B;
            }
            // 上右 [1,0]：仅同色实心内 L 圆角，不填 1px 斜线底侧
            if (mB && mF && mC && (mA || mI) && B === F) {
              o0[x2 + 1] = B;
            }
          }
        }
      }
    }

    // Stage B: 内部色块曲线平滑（绝不改动透明掩码；通过 !(ext1===c && ext2===c) 保护 90° 矩形边框）
    for (let y = 0; y < H; y++) {
      const o0 = out[y * 2];
      const o1 = out[y * 2 + 1];
      for (let x = 0; x < W; x++) {
        const E = src[y][x];
        if (E === '.') continue;
        const A = at(x - 1, y - 1);
        const B = at(x, y - 1);
        const C = at(x + 1, y - 1);
        const D = at(x - 1, y);
        const F = at(x + 1, y);
        const G = at(x - 1, y + 1);
        const Hc = at(x, y + 1);
        const I = at(x + 1, y + 1);

        if (B !== Hc && D !== F) {
          const x2 = x * 2;
          if (o0[x2] !== '.' && B !== '.' && D === B && B !== E && !(C === B && G === D)) {
            o0[x2] = B;
          }
          if (o0[x2 + 1] !== '.' && B !== '.' && F === B && B !== E && !(A === B && I === F)) {
            o0[x2 + 1] = B;
          }
          if (o1[x2] !== '.' && Hc !== '.' && D === Hc && Hc !== E && !(A === D && I === Hc)) {
            o1[x2] = Hc;
          }
          if (o1[x2 + 1] !== '.' && Hc !== '.' && F === Hc && Hc !== E && !(C === F && G === Hc)) {
            o1[x2 + 1] = Hc;
          }
        }
      }
    }

    return out;
  }

  /**
   * 仅对单图层紧凑包围盒（四周 +1px 哨兵）执行 2× 升分并叠加到目标画布，性能极高
   */
  function upscaleLayersInto(layers, target32, ox16, oy16, filterMode) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (let li = 0; li < layers.length; li++) {
      const l = layers[li];
      if (!l || !l.rows) continue;
      for (let ry = 0; ry < l.rows.length; ry++) {
        const row = l.rows[ry];
        for (let rx = 0; rx < row.length; rx++) {
          const ch = row[rx];
          if (ch === '.' || ch === ' ') continue;
          if (filterMode === 'semi' && !SEMI_TOKENS.has(ch)) continue;
          if (filterMode === 'opaque' && SEMI_TOKENS.has(ch)) continue;
          const gx = l.ox + rx;
          const gy = l.oy + ry;
          if (gx < minX) minX = gx;
          if (gx > maxX) maxX = gx;
          if (gy < minY) minY = gy;
          if (gy > maxY) maxY = gy;
        }
      }
    }
    if (minX === Infinity) return null;

    const padX = minX - 1;
    const padY = minY - 1;
    const w = maxX - minX + 3;
    const h = maxY - minY + 3;
    const grid = new Array(h);
    for (let y = 0; y < h; y++) grid[y] = new Array(w).fill('.');

    for (let li = 0; li < layers.length; li++) {
      const l = layers[li];
      if (!l || !l.rows) continue;
      for (let ry = 0; ry < l.rows.length; ry++) {
        const row = l.rows[ry];
        for (let rx = 0; rx < row.length; rx++) {
          const ch = row[rx];
          if (ch === '.' || ch === ' ') continue;
          if (filterMode === 'semi' && !SEMI_TOKENS.has(ch)) continue;
          if (filterMode === 'opaque' && SEMI_TOKENS.has(ch)) continue;
          grid[l.oy + ry - padY][l.ox + rx - padX] = ch;
        }
      }
    }

    const up = upscaleGrid2x(grid);
    const dstH = target32.length;
    const dstW = target32[0].length;
    const baseDstX = (ox16 + padX) * 2;
    const baseDstY = (oy16 + padY) * 2;

    for (let uy = 0; uy < up.length; uy++) {
      const dy = baseDstY + uy;
      if (dy < 0 || dy >= dstH) continue;
      const uRow = up[uy];
      const dRow = target32[dy];
      for (let ux = 0; ux < uRow.length; ux++) {
        const ch = uRow[ux];
        if (ch === '.') continue;
        const dx = baseDstX + ux;
        if (dx >= 0 && dx < dstW) dRow[dx] = ch;
      }
    }
    return { up, padX, padY };
  }

  function stampRaw2x(layer, target32, ox16, oy16) {
    if (!layer || !layer.rows) return;
    const dstH = target32.length;
    const dstW = target32[0].length;
    for (let ry = 0; ry < layer.rows.length; ry++) {
      const row = layer.rows[ry];
      const y0 = (oy16 + layer.oy + ry) * 2;
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch === '.' || ch === ' ') continue;
        const x0 = (ox16 + layer.ox + rx) * 2;
        if (y0 >= 0 && y0 < dstH) {
          if (x0 >= 0 && x0 < dstW) target32[y0][x0] = ch;
          if (x0 + 1 >= 0 && x0 + 1 < dstW) target32[y0][x0 + 1] = ch;
        }
        if (y0 + 1 >= 0 && y0 + 1 < dstH) {
          if (x0 >= 0 && x0 < dstW) target32[y0 + 1][x0] = ch;
          if (x0 + 1 >= 0 && x0 + 1 < dstW) target32[y0 + 1][x0 + 1] = ch;
        }
      }
    }
  }

  function stampPattern32(pat, target32, sx, sy, tokenOverride) {
    const dstH = target32.length;
    const dstW = target32[0].length;
    for (let py = 0; py < pat.length; py++) {
      const dy = sy + py;
      if (dy < 0 || dy >= dstH) continue;
      const pRow = pat[py];
      const dRow = target32[dy];
      for (let px = 0; px < pRow.length; px++) {
        const ch = pRow[px];
        if (ch === '.' || ch === ' ') continue;
        const dx = sx + px;
        if (dx >= 0 && dx < dstW) dRow[dx] = tokenOverride || ch;
      }
    }
  }

  function paintProtectedEyes(eyeLayer, eyeName, target32, ox16, oy16) {
    if (!eyeLayer || !eyeLayer.rows) return;
    if (eyeName === 'happy' && eyeLayer.rows.length === 2 && eyeLayer.rows[0].length === 10) {
      const sy = (oy16 + eyeLayer.oy) * 2;
      const sxL = (ox16 + eyeLayer.ox) * 2;
      const sxR = (ox16 + eyeLayer.ox + 7) * 2;
      stampPattern32(HAPPY_EYE_32, target32, sxL, sy, 'o');
      stampPattern32(HAPPY_EYE_32, target32, sxR, sy, 'o');
      return;
    }
    if (eyeName === 'squint' && eyeLayer.rows.length === 3 && eyeLayer.rows[0].length === 8) {
      const sy = (oy16 + eyeLayer.oy) * 2;
      const sxL = (ox16 + eyeLayer.ox) * 2;
      const sxR = (ox16 + eyeLayer.ox + 6) * 2;
      stampPattern32(SQUINT_EYE_L_32, target32, sxL, sy, 'o');
      stampPattern32(SQUINT_EYE_R_32, target32, sxR, sy, 'o');
      return;
    }
    // 其余所有眼型（open 2×4, half 2×2, shut/blink/flatEyes/loafShut 4×2, wide 4×4）保持精确整倍锐利像素
    stampRaw2x(eyeLayer, target32, ox16, oy16);
  }

  function hasSemiTokens(layer) {
    if (!layer || !layer.rows) return false;
    for (let ry = 0; ry < layer.rows.length; ry++) {
      const row = layer.rows[ry];
      for (let rx = 0; rx < row.length; rx++) {
        if (SEMI_TOKENS.has(row[rx])) return true;
      }
    }
    return false;
  }

  function paintPropLayer(layer, target32, ox16, oy16) {
    if (hasSemiTokens(layer)) {
      upscaleLayersInto([layer], target32, ox16, oy16, 'semi');
      upscaleLayersInto([layer], target32, ox16, oy16, 'opaque');
    } else {
      upscaleLayersInto([layer], target32, ox16, oy16, null);
    }
  }

  function mirrorGridAroundCenter(grid32, ox16) {
    // 围绕原版角色中心 x16 = 8（即画布 x32 = 2*ox16 + 16，双像素镜像中心 sum = 4*ox16 + 31）
    const H = grid32.length;
    const W = grid32[0].length;
    const mirrorSum = 4 * ox16 + 31;
    const out = new Array(H);
    for (let y = 0; y < H; y++) {
      const srcRow = grid32[y];
      const dstRow = new Array(W).fill('.');
      for (let x = 0; x < W; x++) {
        const ch = srcRow[x];
        if (ch === '.') continue;
        const mx = mirrorSum - x;
        if (mx >= 0 && mx < W) dstRow[mx] = ch;
      }
      out[y] = dstRow;
    }
    return out;
  }

  function buildRuns(grid32) {
    const runs = [];
    const H = grid32.length;
    const W = grid32[0].length;
    for (let y = 0; y < H; y++) {
      const row = grid32[y];
      for (let x = 0; x < W; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        let len = 1;
        while (x + len < W && row[x + len] === ch) len++;
        runs.push(x, y, len, ch);
        x += len - 1;
      }
    }
    return runs;
  }

  /**
   * 将原版角色姿态精确升分至 32×32（完整 60×54 扩展画布，锚点与 Pi alignPrismOrigin 完全一致）
   * 坐标系：画布像素 (cx, cy) 对应 32px 局部坐标 x32 = cx - 2*BASE_OX16，y32 = cy - (2*BASE_OY16 - 10)
   * 故接地阴影固定位于 y32 = 30..31（即 cy = 50..51）
   */
  function resolveActor32(kind, poseKey, tickIdx, rawOpts) {
    const { pose, opts } = normalizePoseInput(poseKey, rawOpts);
    const rig = resolveRig(opts.rig);
    const meta = getRigMeta(rig);
    const mirror = !!opts.mirror;
    const safeTick = Number.isFinite(Number(tickIdx)) ? Math.max(0, Math.floor(Number(tickIdx))) : 0;
    const layers = rig.buildClipLayers(kind, pose, safeTick, {
      ...opts,
      clipTick: opts.clipTick !== undefined ? opts.clipTick : safeTick,
    });

    const useCache = opts.noCache !== true;
    const cacheKey = useCache ? computeLayersKey(meta, kind, mirror, layers) : '';
    if (useCache) {
      const hit = frameCache.get(cacheKey);
      if (hit) {
        frameCache.delete(cacheKey);
        frameCache.set(cacheKey, hit);
        return hit;
      }
    }

    // 1. 按语义对原版图层分类（完全忠于原版 z-order）
    const backProps = [];
    const shadows = [];
    const bodyParts = [];
    const eyeEntries = [];
    const postEyeBodyParts = [];
    const fgProps = [];
    const syms = [];

    let seenBody = false;
    let seenEye = false;
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i];
      if (!l || !l.rows || !l.rows.length) continue;
      if (meta.shadowRows.has(l.rows)) {
        shadows.push(l);
      } else if (meta.eyeRows.has(l.rows)) {
        seenEye = true;
        eyeEntries.push({ layer: l, name: meta.eyeRows.get(l.rows) });
      } else if (meta.symRows.has(l.rows)) {
        syms.push(l);
      } else if (meta.propRows.has(l.rows)) {
        if (!seenBody) backProps.push(l);
        else fgProps.push(l);
      } else {
        seenBody = true;
        bodyParts.push(l);
        if (seenEye) postEyeBodyParts.push(l);
      }
    }

    // 检查是否存在后置于眼睛的爪部遮挡眼睛（如 cat:groom 擦眼）
    const eyeOverlapCells = [];
    if (eyeEntries.length && postEyeBodyParts.length) {
      const eyeCoordSet = new Set();
      for (const { layer } of eyeEntries) {
        for (let ry = 0; ry < layer.rows.length; ry++) {
          const row = layer.rows[ry];
          for (let rx = 0; rx < row.length; rx++) {
            const ch = row[rx];
            if (ch !== '.' && ch !== ' ') eyeCoordSet.add((layer.ox + rx) + ',' + (layer.oy + ry));
          }
        }
      }
      for (const pl of postEyeBodyParts) {
        for (let ry = 0; ry < pl.rows.length; ry++) {
          const row = pl.rows[ry];
          for (let rx = 0; rx < row.length; rx++) {
            const ch = row[rx];
            if (ch === '.' || ch === ' ') continue;
            const gx = pl.ox + rx;
            const gy = pl.oy + ry;
            if (eyeCoordSet.has(gx + ',' + gy)) eyeOverlapCells.push([gx, gy]);
          }
        }
      }
    }

    let canvas32 = new Array(GRID_H32);
    for (let y = 0; y < GRID_H32; y++) canvas32[y] = new Array(GRID_W32).fill('.');

    // 2. 背景道具（如 onFire 火焰、slashGoal 斗志焰、slashBrowser 浪花）独立升分
    for (let i = 0; i < backProps.length; i++) {
      paintPropLayer(backProps[i], canvas32, BASE_OX16, BASE_OY16);
    }

    // 3. 接地阴影：精确 2× 实心矩形，高度 2px，严格对齐 y32 = 30..31
    for (let i = 0; i < shadows.length; i++) {
      stampRaw2x(shadows[i], canvas32, BASE_OX16, BASE_OY16);
    }

    // 4. 角色本体（尾/腿/躯干/嘴/耳角/翼爪）联合轮廓优先升分
    const bodyMeta = upscaleLayersInto(bodyParts, canvas32, BASE_OX16, BASE_OY16, null);

    // 5. 眼睛保护层：单独以 32px 锐利规范绘制
    for (let i = 0; i < eyeEntries.length; i++) {
      paintProtectedEyes(eyeEntries[i].layer, eyeEntries[i].name, canvas32, BASE_OX16, BASE_OY16);
    }

    // 若存在后置于眼睛的爪部遮挡（cat:groom），按原版 z-order 恢复该 2×2 爪像素覆盖在眼睛之上
    if (eyeOverlapCells.length && bodyMeta) {
      const { up, padX, padY } = bodyMeta;
      for (let i = 0; i < eyeOverlapCells.length; i++) {
        const [gx, gy] = eyeOverlapCells[i];
        const ux0 = (gx - padX) * 2;
        const uy0 = (gy - padY) * 2;
        const dx0 = (BASE_OX16 + gx) * 2;
        const dy0 = (BASE_OY16 + gy) * 2;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const ch = up[uy0 + dy]?.[ux0 + dx];
            if (ch && ch !== '.') canvas32[dy0 + dy][dx0 + dx] = ch;
          }
        }
      }
    }

    // 6. 前景道具（荧光棒、咖啡杯、队旗、蓝图、护目镜、墨镜、水柱、喷火等）逐层独立升分
    for (let i = 0; i < fgProps.length; i++) {
      paintPropLayer(fgProps[i], canvas32, BASE_OX16, BASE_OY16);
    }

    // 7. 若开启左右镜像：主体与道具沿角色中心翻转；情绪符号保持字形正向、仅镜像水平锚点（与原版 renderPixelLayers 完全一致）
    if (mirror) {
      canvas32 = mirrorGridAroundCenter(canvas32, BASE_OX16);
    }

    for (let i = 0; i < syms.length; i++) {
      const s = syms[i];
      let placed = s;
      if (mirror) {
        let w = 1;
        for (let ry = 0; ry < s.rows.length; ry++) {
          if (s.rows[ry].length > w) w = s.rows[ry].length;
        }
        placed = { ...s, ox: 16 - (s.ox + w) };
      }
      paintPropLayer(placed, canvas32, BASE_OX16, BASE_OY16);
    }

    const runs = buildRuns(canvas32);
    const palette = rig.PALETTES[kind] || rig.PALETTES.clawd;
    const origin32 = alignPrismOrigin(BASE_OX16, BASE_OY16); // { ox: 14, oy: 20 }

    const result = {
      kind,
      poseKey: pose,
      width: GRID_W32,
      height: GRID_H32,
      originX32: origin32.ox,
      originY32: origin32.oy,
      shadowY32: 30,
      grid: canvas32,
      runs,
      palette,
      layerCount: layers.length,
    };

    if (useCache) {
      if (frameCache.size >= CACHE_LIMIT) {
        const oldestKey = frameCache.keys().next().value;
        frameCache.delete(oldestKey);
      }
      frameCache.set(cacheKey, result);
    }
    return result;
  }

  /**
   * 直接在任意 CanvasRenderingContext2D（或 Node Mock ctx）上绘制保形 32×32 原版角色
   * @param {CanvasRenderingContext2D} ctx
   * @param {'dragon'|'clawd'|'cat'|'whale'} kind
   * @param {string} poseKey
   * @param {number} tickIdx
   * @param {number} ox32  32×32 网格原点 X（与 Pi 蜂鸟 drawPiHummingbird 一致，来自 alignPrismOrigin(OX, OY).ox）
   * @param {number} oy32  32×32 网格原点 Y（与 Pi 蜂鸟 drawPiHummingbird 一致，来自 alignPrismOrigin(OX, OY).oy）
   * @param {number} pxSize 单个 32px 像素的渲染缩放倍数（整数，默认 1）
   * @param {object} opts
   */
  function drawActor32(ctx, kind, poseKey, tickIdx, ox32, oy32, pxSize = 1, opts = {}) {
    if (!ctx) return null;
    const res = resolveActor32(kind, poseKey, tickIdx, opts);
    const { runs, palette, originX32, originY32 } = res;
    const shiftX = ox32 - originX32;
    const shiftY = oy32 - originY32;
    let lastFill = '';
    for (let i = 0; i < runs.length; i += 4) {
      const ch = runs[i + 3];
      const col = palette[ch];
      if (!col) continue;
      if (col !== lastFill) ctx.fillStyle = lastFill = col;
      ctx.fillRect((shiftX + runs[i]) * pxSize, (shiftY + runs[i + 1]) * pxSize, runs[i + 2] * pxSize, pxSize);
    }
    return res;
  }

  /**
   * 以原版 16×16 网格原点 (ox16, oy16) 直接绘制 32×32 升分版（自动换算 alignPrismOrigin）
   */
  function drawActorFrom16Origin(ctx, kind, poseKey, tickIdx, ox16, oy16, pxSize = 1, opts = {}) {
    const { ox, oy } = alignPrismOrigin(ox16, oy16);
    return drawActor32(ctx, kind, poseKey, tickIdx, ox, oy, pxSize, opts);
  }

  /**
   * 渲染原版 16×16 的等比 2× 整数直放网格（作为轮廓 IoU 与色板分布校验基准）
   */
  function resolveOriginal2x(kind, poseKey, tickIdx, rawOpts) {
    const { pose, opts } = normalizePoseInput(poseKey, rawOpts);
    const rig = resolveRig(opts.rig);
    const meta = getRigMeta(rig);
    const mirror = !!opts.mirror;
    const safeTick = Number.isFinite(Number(tickIdx)) ? Math.max(0, Math.floor(Number(tickIdx))) : 0;
    const layers = rig.buildClipLayers(kind, pose, safeTick, {
      ...opts,
      clipTick: opts.clipTick !== undefined ? opts.clipTick : safeTick,
    });

    let canvas32 = new Array(GRID_H32);
    for (let y = 0; y < GRID_H32; y++) canvas32[y] = new Array(GRID_W32).fill('.');

    const syms = [];
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i];
      if (!l || !l.rows || !l.rows.length) continue;
      if (mirror && meta.symRows.has(l.rows)) {
        syms.push(l);
        continue;
      }
      stampRaw2x(l, canvas32, BASE_OX16, BASE_OY16);
    }
    if (mirror) {
      canvas32 = mirrorGridAroundCenter(canvas32, BASE_OX16);
      for (let i = 0; i < syms.length; i++) {
        const s = syms[i];
        let w = 1;
        for (let ry = 0; ry < s.rows.length; ry++) if (s.rows[ry].length > w) w = s.rows[ry].length;
        stampRaw2x({ ...s, ox: 16 - (s.ox + w) }, canvas32, BASE_OX16, BASE_OY16);
      }
    }
    const palette = rig.PALETTES[kind] || rig.PALETTES.clawd;
    return { kind, poseKey: pose, width: GRID_W32, height: GRID_H32, grid: canvas32, palette };
  }

  /**
   * 量化保真校验：计算本次 32×32 升分版相对原版 16×16（2× 直放）的：
   * - silhouetteIoU：全像素轮廓交并比（含/不含阴影）
   * - opaqueSilhouetteIoU：仅不透明像素轮廓交并比
   * - colorMatchRate：共同有效区域内颜色完全一致比例
   * - foreignColors：非原版色板外来颜色列表（应恒为 []）
   * - colorDistribution：主色占比对照
   */
  function computeFidelityMetrics(kind, poseKey, tickIdx, rawOpts) {
    const raw = resolveOriginal2x(kind, poseKey, tickIdx, rawOpts);
    const up = resolveActor32(kind, poseKey, tickIdx, rawOpts);
    const pal = raw.palette;
    const validColors = new Set(Object.values(pal));

    let interAll = 0;
    let unionAll = 0;
    let interNoShadow = 0;
    let unionNoShadow = 0;
    let colorExact = 0;
    const rawCounts = Object.create(null);
    const upCounts = Object.create(null);
    const foreign = new Set();
    let rawTotal = 0;
    let upTotal = 0;

    for (let y = 0; y < GRID_H32; y++) {
      const rRow = raw.grid[y];
      const uRow = up.grid[y];
      for (let x = 0; x < GRID_W32; x++) {
        const rc = rRow[x];
        const uc = uRow[x];
        const rOn = rc !== '.';
        const uOn = uc !== '.';
        if (rOn || uOn) unionAll++;
        if (rOn && uOn) {
          interAll++;
          if (rc === uc) colorExact++;
        }
        const rNoSh = rOn && rc !== 'h';
        const uNoSh = uOn && uc !== 'h';
        if (rNoSh || uNoSh) unionNoShadow++;
        if (rNoSh && uNoSh) interNoShadow++;

        if (rNoSh) {
          rawCounts[rc] = (rawCounts[rc] || 0) + 1;
          rawTotal++;
        }
        if (uNoSh) {
          upCounts[uc] = (upCounts[uc] || 0) + 1;
          upTotal++;
          const col = pal[uc];
          if (!col || !validColors.has(col)) foreign.add(uc + ':' + String(col));
        }
      }
    }

    const allTokens = new Set([...Object.keys(rawCounts), ...Object.keys(upCounts)]);
    const colorDistribution = {};
    let maxShareDelta = 0;
    for (const tok of allTokens) {
      const rShare = rawTotal ? (rawCounts[tok] || 0) / rawTotal : 0;
      const uShare = upTotal ? (upCounts[tok] || 0) / upTotal : 0;
      const delta = Math.abs(uShare - rShare);
      if (delta > maxShareDelta) maxShareDelta = delta;
      colorDistribution[tok] = {
        color: pal[tok] || null,
        rawShare: Number(rShare.toFixed(4)),
        upShare: Number(uShare.toFixed(4)),
        delta: Number(delta.toFixed(4)),
      };
    }

    return {
      kind,
      poseKey: raw.poseKey,
      tickIdx,
      iou: unionAll ? interAll / unionAll : 1,
      iouNoShadow: unionNoShadow ? interNoShadow / unionNoShadow : 1,
      colorExactInOverlap: interAll ? colorExact / interAll : 1,
      maxColorShareDelta: Number(maxShareDelta.toFixed(4)),
      foreignColors: Array.from(foreign),
      colorDistribution,
    };
  }

  function clearCache() {
    frameCache.clear();
  }

  return {
    ACTORS,
    GRID_W16,
    GRID_H16,
    GRID_W32,
    GRID_H32,
    BASE_OX16,
    BASE_OY16,
    alignPrismOrigin,
    getPalette,
    upscaleGrid2x,
    resolveActor32,
    resolveOriginal2x,
    drawActor32,
    drawActorFrom16Origin,
    computeFidelityMetrics,
    clearCache,
  };
});
