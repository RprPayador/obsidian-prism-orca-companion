// Obsidian Prism — "Lotus Pond" Flowing Water Background Engine (v7: Pure Optical Water, Zero Petals)
// Pure zero-dependency WebGL2 / WebGL1 single-pass GLSL ES 1.00 shader + graceful Canvas2D fallback.
// Optical Z-Stacking Order (bottom -> top):
//   1) Oblique-perspective elliptical deep-water pool gradient with restful negative-space corners
//   2) 2-Layer Continuous Unbroken Edge-to-Edge Upright Submerged Kernel Bitstream Rivers
//      (Layer B abyssal +13 deg micro-matrix + Layer A +22 deg 0/1 & 0x...: kernel buses, hardware bus rails,
//       continuous 0.68..1.00 liquid current floor, gliding ice-cyan comets — strictly upright & left-to-right!)
//   3) Full-Canvas Airy Mid-Water C1 Snell-Refracted Diagonal BSOD Display Inscriptions (-30 deg, center + edges,
//      crisp frost-white / deep slate-cobalt contrast + hairline 3px micro-shadow with zero dark moats)
//   4) Surface Optical Hero: Strictly single-layer smooth Voronoi (F1 - Smooth F1, k=11.4) luminous rounded-pebble
//      caustic web + vein-only meniscus union + broken-arc hairline concentric ripples + subtle cyan/violet prism glints
//      + silky liquid-ribbon wave-crest shimmer
//   5) Ethereal Surface Accents: Sparse caustic-coupled water stardust motes
// Zero floating petals, zero 3D plastic objects (no CD pads, no lotus sculptures, no paper boat, no fish, no dragonfly),
// zero innerHTML writes, 100% clean GL/DOM/timer/atlas resource disposal with zero leaks.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : window);
  if (!G) return;

  const M = Math;
  const { sin, cos, sqrt, abs, min, max, floor, round, hypot, PI } = M;
  const TAU = PI * 2;

  const MAX_RIPPLES = 8;
  const STARDUST_COUNT = 28;
  const WAVE_LOOP_SEC = 8.0; // Calm 8.0s periodic wave rhythm
  const WAVE_LOOP_MS = WAVE_LOOP_SEC * 1000;
  const PERSPECTIVE_Y = 1.15; // Gentle oblique overhead pond perspective foreshortening

  // Exact 4-frequency traveling swells (irrational angular spacing, calm organic pond breath)
  const WAVE_SWELLS = Object.freeze([
    Object.freeze({ dx: 0.882948, dy: 0.469472, k: 2.40, cyc: 2.0, amp: 0.0175 }),
    Object.freeze({ dx: 0.615661, dy: -0.788011, k: 3.70, cyc: 3.0, amp: 0.0105 }),
    Object.freeze({ dx: -0.342020, dy: 0.939693, k: 5.40, cyc: 4.0, amp: 0.0052 }),
    Object.freeze({ dx: -0.766044, dy: -0.642788, k: 7.60, cyc: 5.0, amp: 0.0042 }),
  ]);

  // Classic full-canvas airy BSOD display inscriptions (distributed evenly across center AND edges)
  const POND_TEXT_SNIPPETS = Object.freeze([
    'A problem has been detected and Windows has been shut down',
    '*** STOP: 0x00000050 (0xFD3094C2, 0x00000001, 0xF8BFE617)',
    'PAGE_FAULT_IN_NONPAGED_AREA  -  to prevent damage to your computer.',
    'If this is the first time you have seen this Stop error screen,',
    '*** SPCMDCON.SYS - Address FBFE7617 base at FBFE5000, DateStamp',
    'Check to make sure any new hardware or software is properly installed.',
    'If problems continue, disable BIOS memory options such as caching.',
    'Beginning dump of physical memory...  Physical memory dump complete.',
    'If quietude continues, let the ripples settle across the pond.',
  ]);

  // Theme-Synchronized Pure Optical Palettes (4 Bespoke Pond Modes)
  const PALETTES = Object.freeze({
    // 1) Electric Cobalt-Ultramarine Night Pond + Bright Ice-Cyan Rounded-Pebble Caustics
    'obsidian-dark': Object.freeze({
      isLight: 0.0,
      corner: [0.007, 0.014, 0.102],
      mid: [0.016, 0.054, 0.308],
      spot: [0.032, 0.118, 0.498],
      causticA: [0.125, 0.330, 0.845],
      causticB: [0.275, 0.595, 0.995],
      ripple: [0.380, 0.720, 1.000],
      spark: [0.700, 0.910, 1.000],
      textA: [0.620, 0.785, 0.990],
      textB: [0.905, 0.955, 1.000],
      stardust: [0.770, 0.925, 1.000],
      binBaseB: [0.048, 0.165, 0.790],
      binCometB: [0.130, 0.355, 0.965],
      binBaseA: [0.082, 0.285, 0.915],
      binCometA: [0.380, 0.865, 1.000],
      binGainB: 0.10,
      binGainA: 0.23,
      binCometGlow: 0.13,
      causticGain: 0.54,
      textGain: 0.37,
      rippleGain: 0.36,
      stardustGain: 0.78,
      cssBg: '#02051b',
    }),
    // 2) Moonlit Ink-Indigo Pond + Warm Moon-Silver Sapphire Caustics
    'warm-dark': Object.freeze({
      isLight: 0.0,
      corner: [0.020, 0.026, 0.056],
      mid: [0.042, 0.060, 0.120],
      spot: [0.074, 0.104, 0.186],
      causticA: [0.285, 0.400, 0.585],
      causticB: [0.680, 0.745, 0.845],
      ripple: [0.780, 0.815, 0.875],
      spark: [0.940, 0.925, 0.880],
      textA: [0.695, 0.720, 0.780],
      textB: [0.925, 0.905, 0.855],
      stardust: [0.955, 0.915, 0.820],
      binBaseB: [0.105, 0.155, 0.305],
      binCometB: [0.220, 0.320, 0.495],
      binBaseA: [0.215, 0.335, 0.525],
      binCometA: [0.730, 0.860, 0.955],
      binGainB: 0.09,
      binGainA: 0.21,
      binCometGlow: 0.11,
      causticGain: 0.51,
      textGain: 0.35,
      rippleGain: 0.34,
      stardustGain: 0.74,
      cssBg: '#07080f',
    }),
    // 3) Sunlit Crystal Azure Porcelain Pool + Crisp Cerulean Water Veins
    'crystal-light': Object.freeze({
      isLight: 1.0,
      corner: [0.920, 0.958, 0.994],
      mid: [0.826, 0.908, 0.986],
      spot: [0.748, 0.872, 0.984],
      causticA: [0.180, 0.495, 0.900],
      causticB: [0.992, 0.998, 1.000],
      ripple: [0.205, 0.515, 0.885],
      spark: [1.000, 1.000, 1.000],
      textA: [0.215, 0.415, 0.735],
      textB: [0.105, 0.290, 0.625],
      stardust: [0.240, 0.610, 0.950],
      binBaseB: [0.545, 0.720, 0.935],
      binCometB: [0.355, 0.615, 0.910],
      binBaseA: [0.310, 0.580, 0.890],
      binCometA: [0.070, 0.640, 0.880],
      binGainB: 0.065,
      binGainA: 0.155,
      binCometGlow: 0.08,
      causticGain: 0.86,
      textGain: 0.31,
      rippleGain: 0.38,
      stardustGain: 0.58,
      cssBg: '#ebf4fd',
    }),
    // 4) Morning Mist Celadon Porcelain Pool + Soft Clear Celadon-Slate Veins
    'alabaster-light': Object.freeze({
      isLight: 1.0,
      corner: [0.950, 0.944, 0.914],
      mid: [0.862, 0.914, 0.892],
      spot: [0.792, 0.880, 0.860],
      causticA: [0.245, 0.510, 0.535],
      causticB: [0.996, 0.994, 0.968],
      ripple: [0.235, 0.505, 0.525],
      spark: [1.000, 0.995, 0.962],
      textA: [0.245, 0.415, 0.410],
      textB: [0.130, 0.310, 0.305],
      stardust: [0.285, 0.585, 0.590],
      binBaseB: [0.580, 0.710, 0.695],
      binCometB: [0.395, 0.600, 0.595],
      binBaseA: [0.335, 0.565, 0.560],
      binCometA: [0.115, 0.605, 0.600],
      binGainB: 0.065,
      binGainA: 0.145,
      binCometGlow: 0.075,
      causticGain: 0.78,
      textGain: 0.30,
      rippleGain: 0.36,
      stardustGain: 0.54,
      cssBg: '#f4f1e9',
    }),
  });

  const clamp = (v, lo, hi) => max(lo, min(hi, v));
  const isFn = (v) => typeof v === 'function';
  const safeTry = (fn) => { try { return fn(); } catch { return undefined; } };

  function resolvePalette(themeKey) {
    if (themeKey && PALETTES[themeKey]) return PALETTES[themeKey];
    return PALETTES['obsidian-dark'];
  }

  function evalWaterWave(wx, wy, phase) {
    let z = 0;
    let dzdx = 0;
    let dzdy = 0;
    let orbx = 0;
    let orby = 0;
    for (let i = 0; i < WAVE_SWELLS.length; i += 1) {
      const s = WAVE_SWELLS[i];
      const arg = s.k * (s.dx * wx + s.dy * wy) - s.cyc * phase;
      const sa = sin(arg);
      const ca = cos(arg);
      z += s.amp * sa;
      dzdx += s.amp * s.k * s.dx * ca;
      dzdy += s.amp * s.k * s.dy * ca;
      orbx -= s.amp * s.dx * ca * 0.45;
      orby -= s.amp * s.dy * ca * 0.45;
    }
    return { z, dzdx, dzdy, orbx, orby };
  }

  function seededRand(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // ============================================================================
  // Continuous Edge-to-Edge 3-Channel POT 1024x1024 Kernel Bitstream Bus Atlas
  //   R = crisp 0/1 binary words + authentic kernel hex prefixes (0..1024 continuous!)
  //   G = delicate 1px hardware bus divider rails (kept strictly inside safe interior)
  //   B = flat per-lane phase ID (constant across every lane; >=5px strict R=0,G=0 gutter!)
  // ============================================================================
  const BINARY_HEX_PREFIXES = Object.freeze([
    '0xF8A0:', '0x00C4:', '0x7FFE:', '0xBFE6:',
    '0xFD30:', '0x0050:', '0x804D:', '0x0040:',
  ]);
  const BINARY_BUS_LANES = 22;

  function buildBinaryBusLayout() {
    const rand = seededRand(20261208);
    const lanes = [];
    for (let lane = 0; lane < BINARY_BUS_LANES; lane += 1) {
      const hasDividerRail = lane % 6 === 0;
      const hasDashedRail = lane % 3 === 1;
      const hasHexPrefix = lane % 3 === 0 || (lane % 5 === 1);
      const hasMidHex = lane % 2 === 1;
      const phaseByte = clamp(round((((lane * 9 + 3) % BINARY_BUS_LANES) + 0.5) * (255 / BINARY_BUS_LANES)), 8, 248);

      const words = [];
      let totalChars = 0;
      if (hasHexPrefix) {
        const prefix = BINARY_HEX_PREFIXES[(lane + floor(rand() * BINARY_HEX_PREFIXES.length)) % BINARY_HEX_PREFIXES.length];
        words.push(prefix);
        totalChars += prefix.length + 1;
      }
      let injectedMidHex = false;
      while (totalChars < 86) {
        if (hasMidHex && !injectedMidHex && totalChars >= 30) {
          const midPrefix = BINARY_HEX_PREFIXES[(lane * 3 + 2 + floor(rand() * BINARY_HEX_PREFIXES.length)) % BINARY_HEX_PREFIXES.length];
          words.push(midPrefix);
          totalChars += midPrefix.length + 1;
          injectedMidHex = true;
          continue;
        }
        const bits = rand() < 0.42 ? 8 : (rand() < 0.78 ? 10 : 12);
        let word = '';
        for (let b = 0; b < bits; b += 1) {
          word += rand() < 0.50 ? '1' : '0';
        }
        words.push(word);
        totalChars += bits + 1;
      }
      lanes.push({
        lane,
        hasDividerRail,
        hasDashedRail,
        phaseByte,
        words,
        text: words.join(' '),
      });
    }
    return lanes;
  }

  let cachedBinaryBusLayout = null;
  function getBinaryBusLayout() {
    if (!cachedBinaryBusLayout) cachedBinaryBusLayout = buildBinaryBusLayout();
    return cachedBinaryBusLayout;
  }

  function fitLaneLineText(ctx, info, maxW) {
    if (!isFn(ctx.measureText) || !Array.isArray(info.words) || info.words.length === 0) {
      return info.text;
    }
    let line = '';
    for (let w = 0; w < info.words.length; w += 1) {
      const word = info.words[w];
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width <= maxW) {
        line = next;
      } else {
        const rem = maxW - ctx.measureText(line).width;
        const nib = (info.lane % 2 === 0) ? '1010' : '0110';
        if (rem >= ctx.measureText(` ${nib}`).width) {
          line = `${line} ${nib}`;
        }
        break;
      }
    }
    return line || info.text;
  }

  // Generate POT 1024x1024 3-channel binary bitstream bus atlas (seamless x=0..1024, zero gaps!)
  function createBinaryBusAtlas(doc, size = 1024) {
    const out = doc.createElement('canvas');
    out.width = size;
    out.height = size;
    const outCtx = safeTry(() => out.getContext('2d'));
    if (!outCtx) return out;

    const lanes = getBinaryBusLayout();
    const scale = size / 1024;
    const gutter = max(5, round(5 * scale)); // Strict >=5px R=0,G=0 boundary gutter per lane
    const fontPx = max(12, round(26 * scale));
    const xPad = round(6 * scale);
    const maxLineW = size - xPad * 2;

    const rCanvas = doc.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rCtx = safeTry(() => rCanvas.getContext('2d'));

    const gCanvas = doc.createElement('canvas');
    gCanvas.width = size;
    gCanvas.height = size;
    const gCtx = safeTry(() => gCanvas.getContext('2d'));

    if (rCtx) {
      rCtx.clearRect(0, 0, size, size);
      rCtx.font = `600 ${fontPx}px Consolas, "Cascadia Mono", "Courier New", monospace`;
      rCtx.textBaseline = 'middle';
      rCtx.textAlign = 'left';
      rCtx.fillStyle = '#FFFFFF';
      rCtx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      rCtx.lineWidth = max(0.4, 0.65 * scale);
      for (let i = 0; i < lanes.length; i += 1) {
        const info = lanes[i];
        const y0 = floor((i * size) / BINARY_BUS_LANES);
        const y1 = floor(((i + 1) * size) / BINARY_BUS_LANES);
        const laneH = y1 - y0;
        const yMid = round(y0 + laneH * 0.52);
        const lineText = fitLaneLineText(rCtx, info, maxLineW);
        rCtx.save();
        if (isFn(rCtx.beginPath) && isFn(rCtx.rect) && isFn(rCtx.clip)) {
          rCtx.beginPath();
          rCtx.rect(0, y0 + gutter, size, max(1, laneH - gutter * 2));
          rCtx.clip();
        }
        rCtx.fillText(lineText, xPad, yMid);
        if (isFn(rCtx.strokeText)) rCtx.strokeText(lineText, xPad, yMid);
        rCtx.restore();
      }
    }

    if (gCtx) {
      gCtx.clearRect(0, 0, size, size);
      for (let i = 0; i < lanes.length; i += 1) {
        const info = lanes[i];
        const y0 = floor((i * size) / BINARY_BUS_LANES);
        const y1 = floor(((i + 1) * size) / BINARY_BUS_LANES);
        if (info.hasDividerRail) {
          const ry = y0 + gutter + 1;
          gCtx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          gCtx.fillRect(0, ry, size, max(1, round(1 * scale)));
        } else if (info.hasDashedRail) {
          const ry = y1 - gutter - max(2, round(2 * scale));
          gCtx.fillStyle = 'rgba(255, 255, 255, 0.38)';
          const segW = max(16, round(30 * scale));
          const gapW = max(12, round(22 * scale));
          for (let dx = 0; dx < size; dx += segW + gapW) {
            gCtx.fillRect(dx, ry, segW, max(1, round(1 * scale)));
          }
        }
      }
    }

    if (
      rCtx && gCtx &&
      isFn(rCtx.getImageData) && isFn(gCtx.getImageData) &&
      isFn(outCtx.createImageData) && isFn(outCtx.putImageData)
    ) {
      const rPx = rCtx.getImageData(0, 0, size, size).data;
      const gPx = gCtx.getImageData(0, 0, size, size).data;
      const packed = outCtx.createImageData(size, size);
      const dst = packed.data;

      for (let laneIdx = 0; laneIdx < BINARY_BUS_LANES; laneIdx += 1) {
        const laneTop = floor((laneIdx * size) / BINARY_BUS_LANES);
        const laneBot = floor(((laneIdx + 1) * size) / BINARY_BUS_LANES);
        const phaseByte = lanes[laneIdx].phaseByte;
        for (let y = laneTop; y < laneBot; y += 1) {
          const inGutter = (y - laneTop) < gutter || (laneBot - 1 - y) < gutter;
          const rowOff = y * size * 4;
          for (let x = 0; x < size; x += 1) {
            const o = rowOff + x * 4;
            dst[o] = inGutter ? 0 : rPx[o + 3];
            dst[o + 1] = inGutter ? 0 : gPx[o + 3];
            dst[o + 2] = phaseByte;
            dst[o + 3] = 255;
          }
        }
      }
      outCtx.putImageData(packed, 0, 0);
      safeTry(() => { rCanvas.width = 0; rCanvas.height = 0; });
      safeTry(() => { gCanvas.width = 0; gCanvas.height = 0; });
      return out;
    }

    outCtx.fillStyle = '#000080';
    outCtx.fillRect(0, 0, size, size);
    if (isFn(outCtx.drawImage)) {
      safeTry(() => outCtx.drawImage(rCanvas, 0, 0));
    }
    safeTry(() => { rCanvas.width = 0; rCanvas.height = 0; });
    safeTry(() => { gCanvas.width = 0; gCanvas.height = 0; });
    return out;
  }

  function createBinaryBus2DTile(doc, textCss, railCss, dashedCss, size = 1024) {
    const tile = doc.createElement('canvas');
    tile.width = size;
    tile.height = size;
    const ctx = safeTry(() => tile.getContext('2d'));
    if (!ctx) return tile;

    const lanes = getBinaryBusLayout();
    const scale = size / 1024;
    const gutter = max(5, round(5 * scale));
    const fontPx = max(12, round(26 * scale));
    const xPad = round(6 * scale);
    const maxLineW = size - xPad * 2;

    ctx.clearRect(0, 0, size, size);
    ctx.font = `600 ${fontPx}px Consolas, "Cascadia Mono", "Courier New", monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    for (let i = 0; i < lanes.length; i += 1) {
      const info = lanes[i];
      const y0 = floor((i * size) / BINARY_BUS_LANES);
      const y1 = floor(((i + 1) * size) / BINARY_BUS_LANES);
      const laneH = y1 - y0;
      const yMid = round(y0 + laneH * 0.52);
      const lineText = fitLaneLineText(ctx, info, maxLineW);
      if (info.hasDividerRail) {
        ctx.fillStyle = railCss;
        ctx.fillRect(0, y0 + gutter + 1, size, max(1, round(1 * scale)));
      } else if (info.hasDashedRail) {
        ctx.fillStyle = dashedCss;
        const segW = max(16, round(30 * scale));
        const gapW = max(12, round(22 * scale));
        for (let dx = 0; dx < size; dx += segW + gapW) {
          ctx.fillRect(dx, y1 - gutter - max(2, round(2 * scale)), segW, max(1, round(1 * scale)));
        }
      }
      ctx.fillStyle = textCss;
      ctx.fillText(lineText, xPad, yMid);
    }
    return tile;
  }

  // ============================================================================
  // Full-Canvas Airy Diagonal BSOD Display Text Atlas (POT 1024x1024)
  //   Evenly balanced across TOP, CENTER, AND BOTTOM (zero empty center!)
  //   R = crisp full-canvas BSOD display glyphs (fontPx = 30)
  //   G = hairline ~3px tight glyph micro-shadow (subtle contrast edge, ZERO wide holes in binary!)
  // ============================================================================
  const FULL_BSOD_LINES = Object.freeze([
    Object.freeze({ text: POND_TEXT_SNIPPETS[0], xNorm: 0.030, yNorm: 0.062 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[1], xNorm: 0.085, yNorm: 0.172 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[2], xNorm: 0.018, yNorm: 0.283 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[3], xNorm: 0.065, yNorm: 0.394 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[4], xNorm: 0.024, yNorm: 0.505 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[5], xNorm: 0.055, yNorm: 0.616 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[6], xNorm: 0.015, yNorm: 0.727 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[7], xNorm: 0.072, yNorm: 0.838 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[8], xNorm: 0.038, yNorm: 0.946 }),
  ]);

  function createMonospaceTextAtlas(doc, size = 1024, fillColor = '#FFFFFF', strokeColor = 'rgba(255, 255, 255, 0.72)', opts = {}) {
    const packed2Channel = opts.packed2Channel !== false;
    const out = doc.createElement('canvas');
    out.width = size;
    out.height = size;
    const outCtx = safeTry(() => out.getContext('2d'));
    if (!outCtx) return out;

    const scale = size / 1024;
    const fontPx = max(16, round(30 * scale));

    const paintGlyphs = (ctx, fill, stroke, clearFirst = false) => {
      if (clearFirst) ctx.clearRect(0, 0, size, size);
      ctx.font = `500 ${fontPx}px "Courier New", Courier, Consolas, "Cascadia Mono", monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = max(0.5, 0.85 * scale);
      for (let i = 0; i < FULL_BSOD_LINES.length; i += 1) {
        const line = FULL_BSOD_LINES[i];
        const x = round(line.xNorm * size);
        const y = round(line.yNorm * size);
        const maxW = max(128, size - x - round(16 * scale));
        ctx.fillText(line.text, x, y, maxW);
        if (isFn(ctx.strokeText)) {
          ctx.strokeText(line.text, x, y, maxW);
        }
      }
    };

    // Tight hairline ~3-4px glyph micro-cushion strictly hugging each letter stroke
    const paintHairlineShadow = (ctx, haloColorCss) => {
      ctx.clearRect(0, 0, size, size);
      ctx.font = `500 ${fontPx}px "Courier New", Courier, Consolas, "Cascadia Mono", monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.lineJoin = 'round';
      const passes = [
        { lw: 9.0, alpha: 0.34 },
        { lw: 5.2, alpha: 0.62 },
        { lw: 2.6, alpha: 0.88 },
      ];
      for (let p = 0; p < passes.length; p += 1) {
        const pass = passes[p];
        ctx.save();
        ctx.globalAlpha = pass.alpha;
        ctx.strokeStyle = haloColorCss;
        ctx.fillStyle = haloColorCss;
        ctx.lineWidth = max(1.0, pass.lw * scale);
        for (let i = 0; i < FULL_BSOD_LINES.length; i += 1) {
          const line = FULL_BSOD_LINES[i];
          const x = round(line.xNorm * size);
          const y = round(line.yNorm * size);
          const maxW = max(128, size - x - round(16 * scale));
          if (isFn(ctx.strokeText)) ctx.strokeText(line.text, x, y, maxW);
          ctx.fillText(line.text, x, y, maxW);
        }
        ctx.restore();
      }
    };

    if (!packed2Channel) {
      if (opts.haloFillCss) {
        paintHairlineShadow(outCtx, opts.haloFillCss);
      } else {
        outCtx.clearRect(0, 0, size, size);
      }
      paintGlyphs(outCtx, fillColor, strokeColor, false);
      return out;
    }

    const rCanvas = doc.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rCtx = safeTry(() => rCanvas.getContext('2d'));

    const gCanvas = doc.createElement('canvas');
    gCanvas.width = size;
    gCanvas.height = size;
    const gCtx = safeTry(() => gCanvas.getContext('2d'));

    if (
      rCtx && gCtx &&
      isFn(rCtx.getImageData) && isFn(gCtx.getImageData) &&
      isFn(outCtx.createImageData) && isFn(outCtx.putImageData)
    ) {
      paintGlyphs(rCtx, '#FFFFFF', 'rgba(255, 255, 255, 0.72)', true);
      paintHairlineShadow(gCtx, '#FFFFFF');
      const rPx = rCtx.getImageData(0, 0, size, size).data;
      const gPx = gCtx.getImageData(0, 0, size, size).data;
      const packed = outCtx.createImageData(size, size);
      const dst = packed.data;
      for (let o = 0; o < dst.length; o += 4) {
        const gGlyph = rPx[o + 3];
        const gHair = gPx[o + 3];
        dst[o] = gGlyph;
        dst[o + 1] = gHair;
        dst[o + 2] = gGlyph;
        dst[o + 3] = 255;
      }
      outCtx.putImageData(packed, 0, 0);
      safeTry(() => { rCanvas.width = 0; rCanvas.height = 0; });
      safeTry(() => { gCanvas.width = 0; gCanvas.height = 0; });
      return out;
    }

    paintHairlineShadow(outCtx, '#00FF00');
    paintGlyphs(outCtx, '#FF0000', '#FF0000', false);
    safeTry(() => { rCanvas.width = 0; rCanvas.height = 0; });
    safeTry(() => { gCanvas.width = 0; gCanvas.height = 0; });
    return out;
  }

  // ============================================================================
  // GLSL ES 1.00 Shaders (100% compatible with both WebGL2 and WebGL1)
  // ============================================================================
  const VERT_SHADER_SRC = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

  function createMotionUpload() {
    const motion = new Float32Array(8 * 4);
    const turn = 2 * Math.PI;
    function grid(offset, horizontal, vertical) {
      const column = Math.floor(horizontal);
      const row = Math.floor(vertical);
      motion[offset] = column % 10000;
      motion[offset + 1] = row % 10000;
      motion[offset + 2] = horizontal - column;
      motion[offset + 3] = vertical - row;
    }
    function harmonic(offset, baseCycles, cyclesPerUnit) {
      motion[offset] = baseCycles % 1;
      motion[offset + 1] = cyclesPerUnit % 1;
      motion[offset + 2] = (cyclesPerUnit * 64) % 1;
      motion[offset + 3] = (cyclesPerUnit * 4096) % 1;
    }
    function stream(offset, seconds, velocity, pulseFreq, cometSpeed) {
      const comet = seconds * cometSpeed * 0.26;
      harmonic(offset, seconds * velocity * pulseFreq - comet * 0.86, -comet * 0.28 / 25500);
    }
    return (gl, location, animMs) => {
      const seconds = animMs * 0.001;
      motion[0] = (-0.056 * seconds) % 1;
      motion[1] = (-0.002 * seconds) % 1;
      motion[2] = (-0.030 * seconds) % 1;
      motion[3] = (-0.001 * seconds) % 1;
      stream(4, seconds, -0.056, 1.45, 2.35);
      stream(8, seconds, -0.030, 1.20, 1.95);
      const horizontal = -0.070 * seconds;
      const vertical = 0.028 * seconds;
      grid(12, horizontal, vertical);
      grid(16, (0.80 * horizontal + 0.60 * vertical) * 2.03, (0.80 * vertical - 0.60 * horizontal) * 2.03);
      grid(20, -0.036 * seconds, -0.022 * seconds);
      harmonic(24, seconds * 0.95 / turn, seconds * 0.85 / (262144 * turn));
      motion[28] = (seconds * 0.48) % turn;
      motion[29] = (seconds * 0.42) % turn;
      gl.uniform4fv(location, motion);
    };
  }

  const FRAG_SHADER_SRC = `
precision highp float;

uniform vec2 u_resolution;
uniform vec4 u_motion[8];
uniform float u_ambient;
uniform float u_spotStrength;
uniform float u_isLight;

uniform vec3 u_colCorner;
uniform vec3 u_colMid;
uniform vec3 u_colSpot;
uniform vec3 u_colCausticA;
uniform vec3 u_colCausticB;
uniform vec3 u_colRipple;
uniform vec3 u_colSpark;
uniform vec3 u_colTextA;
uniform vec3 u_colTextB;
uniform vec3 u_colStardust;
uniform vec3 u_colBinBaseB;
uniform vec3 u_colBinCometB;
uniform vec3 u_colBinBaseA;
uniform vec3 u_colBinCometA;
uniform vec4 u_binParams;      // (binGainA, binGainB, binCometGlow, unused)
uniform vec4 u_gains;          // (causticGain, textGain, rippleGain, stardustGain)
uniform vec4 u_ecoParams;      // (waveTimeMs, unused, stardustMul, activeRippleCount)

uniform sampler2D u_textTex;   // R = full-canvas airy BSOD glyphs, G = tight ~3px hairline micro-shadow
uniform sampler2D u_binaryTex; // R = continuous edge-to-edge 0/1 & hex words, G = bus rails, B = flat lane phase

uniform vec4 u_ripples[${MAX_RIPPLES}];  // (wx, wy, ageSec, strength) — active ripples packed into front slots

const float PI_VAL = 3.141592654;
const float TAU_VAL = 6.283185307;
const float PERSP_Y = ${PERSPECTIVE_Y.toFixed(2)};

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float interpolateNoise(vec2 lower, vec2 upper, vec2 f) {
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(lower), hash21(vec2(upper.x, lower.y)), u.x),
    mix(hash21(vec2(lower.x, upper.y)), hash21(upper), u.x),
    u.y
  );
}

float vnoise(vec2 p) {
  return interpolateNoise(floor(p), floor(p) + 1.0, fract(p));
}

vec2 wrapCell(vec2 cell) {
  return mod(cell + 5000.0, 10000.0) - 5000.0;
}

float movingNoise(vec2 position, vec4 grid) {
  vec2 local = position + grid.zw;
  vec2 cell = floor(local) + grid.xy;
  return interpolateNoise(wrapCell(cell), wrapCell(cell + 1.0), fract(local));
}

float harmonicPhase(vec4 cycles, float units) {
  vec3 digits = vec3(mod(units, 64.0), mod(floor(units / 64.0), 64.0), floor(units / 4096.0));
  return fract(cycles.x + dot(cycles.yzw, digits));
}

float fbm2Soft(vec2 p) {
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  float v = 0.667 * vnoise(p);
  p = m * p * 2.03 + vec2(7.1, 3.3);
  v += 0.333 * vnoise(p);
  return v;
}

// Strictly single-layer smooth Voronoi (F1 - Smooth F1) rounded-pebble caustic field
// Single-pass online numerically-stable log-sum-exp with k=11.4 (exact, zero underflow/overflow, 2x faster!):
// cell interior -> 0.0, pebble edge -> log(2)/11.4 (~0.0608), triple junction -> log(3)/11.4 (~0.0964)
float voronoiCausticDiff(vec2 p, float phase) {
  vec2 n = floor(p);
  vec2 f = fract(p);
  float k = 11.4;
  float dMin = 8.0;
  float sumExp = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 h = hash22(n + g);
      vec2 anim = 0.085 * vec2(sin(phase + h.x * TAU_VAL), cos(phase + h.y * TAU_VAL));
      vec2 o = 0.5 + (h - 0.5) * 0.88 + anim;
      float d = length(g + o - f);
      if (d < dMin) {
        sumExp = sumExp * exp(-k * (dMin - d)) + 1.0;
        dMin = d;
      } else {
        sumExp += exp(-k * (d - dMin));
      }
    }
  }
  return log(max(1.0, sumExp)) / k;
}

// Continuous Deep Submerged Kernel Bitstream Bus Layer (3-channel POT atlas: R=0/1 & hex, G=rails, B=flat lane phase)
vec2 evalKernelBusLayer(
  vec2 pw, vec2 binWarp, vec2 translation, vec4 cycles,
  float depthPar, vec2 dirU, float uvScale,
  float pulseFreq, float laneJitter, float tailPow,
  float steadyFloor, float railGain
) {
  // Canvas2D y=0 (top of glyph) uploads to WebGL v=0 (UNPACK_FLIP_Y_WEBGL=false).
  // In +y-up world space, +v (top->bottom of glyph) is 90 deg CW from +u (left->right): vec2(dirU.y, -dirU.x)!
  vec2 dirV = vec2(dirU.y, -dirU.x);
  vec2 deepPos = pw * (1.0 + depthPar) + binWarp;
  vec2 buv = vec2(dot(deepPos, dirU), dot(deepPos, dirV)) * uvScale;
  vec3 s = texture2D(u_binaryTex, buv + translation).rgb;
  float glyph = s.r;
  float rail = s.g;
  if (glyph < 0.015 && rail < 0.015) return vec2(0.0);

  float laneByte = floor(s.b * 255.0 + 0.5);
  float lanePhase = laneByte / 255.0;
  float pulse = harmonicPhase(cycles, mod(laneByte * 731.0, 25500.0));
  float xHead = fract(buv.x * pulseFreq + lanePhase * (1.0 + laneJitter * 4.0) + pulse);
  float tail = pow(max(1e-4, xHead), tailPow);
  float head = smoothstep(0.84, 0.985, xHead);
  float pkt = clamp(tail * 0.56 + head * 0.92, 0.0, 1.0) * (1.0 - smoothstep(0.96, 1.0, xHead));

  float glyphLum = glyph * mix(steadyFloor, 1.0, pkt);
  float railLum = rail * mix(0.34 * railGain, 0.82 * railGain, pkt);
  return vec2(clamp(glyphLum + railLum, 0.0, 1.0), pkt);
}

// Restrained Caustic-Coupled Water Stardust / Bokeh Motes (sparse & breathing, never noisy snow!)
vec3 evalWaterStardust(vec2 pw, float causticEnergy, float vigMask, vec3 tintBase) {
  if (vigMask <= 0.005) return vec3(0.0);
  vec2 driftP = pw * 2.55 + u_motion[5].zw;
  vec2 cell = wrapCell(floor(driftP) + u_motion[5].xy);
  vec2 f = fract(driftP);
  vec2 h = hash22(cell + vec2(17.3, 31.7));
  float occ = hash21(cell + vec2(73.1, 47.9));
  if (occ < 0.78) return vec3(0.0);

  vec2 jitter = 0.18 + 0.64 * h + 0.055 * vec2(sin(u_motion[7].x + h.x * TAU_VAL), cos(u_motion[7].y + h.y * TAU_VAL));
  vec2 diff = f - jitter;
  float r = length(diff);
  float starRad = mix(0.015, 0.028, fract(occ * 11.7));
  if (r > starRad * 4.5) return vec3(0.0);

  float breathPhase = harmonicPhase(u_motion[6], floor(h.x * 262144.0 + 0.5));
  float breath = 0.30 + 0.70 * pow(max(1e-4, 0.5 + 0.5 * sin((breathPhase + h.y) * TAU_VAL)), 2.0);
  // Gently brightens when drifting over caustic veins & intersections, whispers softly in open troughs!
  float causticBoost = mix(0.36, 1.25, clamp(causticEnergy, 0.0, 1.0));
  float core = exp(-r * r / max(1e-5, starRad * starRad * 0.48));
  float bokeh = exp(-r * r / max(1e-5, starRad * starRad * 4.2)) * 0.30;
  float lum = (core + bokeh) * breath * causticBoost * vigMask;

  vec3 tintCol = tintBase;
  if (occ > 0.93) tintCol = mix(tintBase, vec3(0.98, 0.82, 0.94), 0.58);
  else if (occ > 0.85) tintCol = mix(tintBase, vec3(0.90, 0.97, 1.0), 0.55);
  return tintCol * lum;
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 pScreen = (uv - 0.5) * vec2(aspect * 2.45, 2.45);
  vec2 pw = vec2(pScreen.x, pScreen.y * PERSP_Y);
  float ph = u_ecoParams.x * (TAU_VAL / ${WAVE_LOOP_MS.toFixed(1)});

  // -------------------------------------------------------------------------
  // 1. Unified 4-Frequency Traveling Swell Field
  // -------------------------------------------------------------------------
  float swellH = 0.0;
  vec2 swellGrad = vec2(0.0);
  {
    vec2 d0 = vec2(0.882948, 0.469472);
    float a0 = 2.40 * dot(d0, pw) - 2.0 * ph;
    swellH += 0.0175 * sin(a0);
    swellGrad += d0 * (0.0175 * 2.40 * cos(a0));

    vec2 d1 = vec2(0.615661, -0.788011);
    float a1 = 3.70 * dot(d1, pw) - 3.0 * ph;
    swellH += 0.0105 * sin(a1);
    swellGrad += d1 * (0.0105 * 3.70 * cos(a1));

    vec2 d2 = vec2(-0.342020, 0.939693);
    float a2 = 5.40 * dot(d2, pw) - 4.0 * ph;
    swellH += 0.0052 * sin(a2);
    swellGrad += d2 * (0.0052 * 5.40 * cos(a2));

    vec2 d3 = vec2(-0.766044, -0.642788);
    float a3 = 7.60 * dot(d3, pw) - 5.0 * ph;
    swellH += 0.0042 * sin(a3);
    swellGrad += d3 * (0.0042 * 7.60 * cos(a3));
  }

  vec2 wShift = vec2(0.11 * cos(ph), 0.11 * sin(ph));
  float nWarpX = fbm2Soft(pw * 1.12 + wShift) - 0.5;
  float nWarpY = fbm2Soft(pw * 1.12 + vec2(11.3, 7.7) - wShift) - 0.5;
  vec2 warpVec = vec2(nWarpX, nWarpY);

  // -------------------------------------------------------------------------
  // 2. Elliptical Artistic Negative Space & Pool Spotlight Envelopes
  // -------------------------------------------------------------------------
  float yGrad = smoothstep(1.38, -1.24, pw.y);
  vec2 spotP = (pScreen - vec2(0.02, -0.05)) * vec2(0.49 / max(1.0, aspect * 0.62), 0.78);
  float spotFalloff = smoothstep(1.30, 0.22, length(spotP));

  vec2 vigP = (pScreen - vec2(0.02, -0.03)) * vec2(0.55 / max(1.0, aspect * 0.62), 0.85);
  float vigLen = length(vigP);
  float radVignette = smoothstep(1.38, 0.42, vigLen);
  float fgBoost = mix(0.68, 1.06, smoothstep(1.30, -1.15, pw.y));

  vec2 fadeP = pw + vec2(0.28, -0.12);
  float fadeN = fbm2Soft(fadeP * 0.68 + vec2(0.025 * cos(ph), 0.025 * sin(ph)));
  float bsodBreath = mix(0.72, 1.00, smoothstep(0.20, 0.74, fadeN));

  vec2 txtSpotP = (pScreen - vec2(0.01, -0.02)) * vec2(0.50 / max(1.0, aspect * 0.62), 0.80);
  float txtSpot = smoothstep(1.28, 0.26, length(txtSpotP));

  // -------------------------------------------------------------------------
  // 3. Organically Warped, Broken-Arc Hairline Concentric Ripples
  //    (Early exit when activeRippleCount == 0 + lazy noise evaluation!)
  // -------------------------------------------------------------------------
  float ringHairTotal = 0.0;
  float ringMenTotal = 0.0;
  float ringShimmer = 0.0;
  vec2 ringCausticFlex = vec2(0.0);
  vec2 ringTxtRefract = vec2(0.0);
  vec2 ringSlopeGrad = vec2(0.0);

  if (u_ecoParams.w > 0.5) {
    float ripWobble = 0.0;
    float ripBreak = 0.0;
    bool ripNoiseInit = false;
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      if (float(i) >= u_ecoParams.w) break;
      vec4 rp = u_ripples[i];
      if (rp.w <= 0.001) continue;
      float age = rp.z;
      if (age < 0.0 || age > 7.4) continue;

      vec2 diffR = pw - rp.xy;
      float dist = length(diffR);
      float front = age * 0.32 + 0.08;
      if (dist > front + 0.24 || dist < 0.05) continue;

      float trail = front - dist;
      float bandEnv = smoothstep(-0.02, 0.05, trail) * smoothstep(0.50, 0.05, trail);
      float radialFade = smoothstep(0.05, 0.17, dist) * smoothstep(1.42, 0.24, dist);
      float ageFade = smoothstep(0.0, 0.22, age) * smoothstep(6.4, 1.3, age);
      float env = bandEnv * radialFade * ageFade * rp.w;
      if (env <= 0.001) continue;

      if (!ripNoiseInit) {
        ripWobble = (vnoise(pw * 1.85 + vec2(0.07 * cos(ph), 0.07 * sin(ph))) - 0.5) * 0.052;
        ripBreak = fbm2Soft(pw * 1.65 + vec2(5.2, -3.4) + vec2(0.08 * sin(ph)));
        ripNoiseInit = true;
      }

      vec2 rDir = diffR / max(0.0001, dist);
      float lowWarp = (vnoise(pw * 0.92 + rp.xy * 1.8 + vec2(0.05 * cos(ph))) - 0.5) * 0.072;
      float dOrganic = dist + ripWobble * 1.25 + lowWarp + swellH * 2.4;
      float wavePhase = 24.5 * dOrganic - age * 7.6;
      float rCos = cos(wavePhase);
      float rSin = sin(wavePhase);

      float ang = atan(diffR.y, diffR.x);
      float rSeed = rp.x * 3.1 - rp.y * 2.7 + rp.w * 5.3;
      float angHarm = 0.5 + 0.32 * sin(ang * 2.0 + rSeed + dist * 2.8 - age * 0.42)
                          + 0.22 * cos(ang * 3.0 - rSeed * 1.35 + ripWobble * 12.0);
      float arcRaw = angHarm * 0.60 + ripBreak * 0.52;
      float arcTaper = smoothstep(0.56, 0.85, arcRaw);
      arcTaper = arcTaper * arcTaper * (3.0 - 2.0 * arcTaper);

      float hair = smoothstep(0.976, 0.999, rCos) * env * arcTaper;
      float men = smoothstep(0.86, 0.994, rCos) * env * mix(0.05, 1.0, arcTaper);

      ringHairTotal = max(ringHairTotal, hair);
      ringMenTotal = min(1.0, ringMenTotal + men);
      ringShimmer += rCos * env * arcTaper * 0.18;

      ringCausticFlex += rDir * (rSin * env * 0.072);
      ringTxtRefract += rDir * (rSin * env * -0.025);
      ringSlopeGrad += rDir * (-rSin * env * arcTaper * 0.012);
    }
  }

  // -------------------------------------------------------------------------
  // 4. Single-Layer Smooth Voronoi (F1 - Smooth F1) Rounded-Pebble Caustic Web
  // -------------------------------------------------------------------------
  vec2 warpedPos = pw + warpVec * 0.145 + ringCausticFlex + swellGrad * 0.38;
  float cDiff = voronoiCausticDiff(warpedPos * 3.95, ph);

  // Vein-only liquid meniscus union as ripple crests pass across slender pebble veins (exact v2 rounded profile!)
  float veinProximity = smoothstep(0.015, 0.036, cDiff);
  float cDiffLinked = cDiff + ringMenTotal * 0.013 * veinProximity;
  float ridgeHalo = smoothstep(0.026, 0.058, cDiffLinked);
  float ridgeSoft = smoothstep(0.034, 0.062, cDiffLinked);
  float ridgeCore = smoothstep(0.047, 0.068, cDiffLinked);
  float ridgeSunCore = smoothstep(0.055, 0.077, cDiffLinked);
  float junctionStar = smoothstep(0.065, 0.091, cDiffLinked);
  float ridge = mix(ridgeSoft * 0.36, 1.0, ridgeCore) * smoothstep(0.030, 0.042, cDiffLinked);

  float webCloud = smoothstep(0.30, 0.67, fbm2Soft(pw * 0.54 + vec2(0.045 * sin(ph), -0.045 * cos(ph))));
  float webCloudMod = mix(0.28, 1.0, webCloud);
  float webEnv = radVignette * fgBoost * webCloudMod * (1.0 + ringShimmer);

  // -------------------------------------------------------------------------
  // 5. Layer 1: Pool Floor Base Color
  // -------------------------------------------------------------------------
  vec3 col = mix(u_colCorner, u_colMid, yGrad);
  col = mix(col, u_colSpot, spotFalloff * u_spotStrength);
  float seaVarMask = bsodBreath * spotFalloff * 0.14 * u_spotStrength;
  col = mix(col, u_colSpot * (u_isLight > 0.5 ? 0.96 : 1.12), seaVarMask);

  // Pre-sample full-canvas BSOD atlas (R = crisp display glyphs across center+edges, G = tight 3px micro-shadow)
  vec2 refractPos = pw + warpVec * 0.056 + vec2(0.075, -0.065) * cDiff + swellGrad * 0.35 + ringTxtRefract;
  vec2 txtU = vec2(0.866025, -0.500000);
  vec2 txtV = vec2(-0.500000, -0.866025);
  vec2 txtUv = vec2(dot(refractPos, txtU), dot(refractPos, txtV)) * 0.255 + vec2(0.42, 0.48);
  vec2 txtSample = texture2D(u_textTex, txtUv).rg;
  float rawGlyph = txtSample.r;
  float hairShadow = txtSample.g * bsodBreath * txtSpot;
  float binaryMicroDuck = mix(1.0, 0.78, smoothstep(0.12, 0.85, hairShadow));

  // -------------------------------------------------------------------------
  // 5B. Layer 2: Continuous Upright Deep Submerged Kernel Bitstream Rivers
  //     Gentle 0.68..1.00 ocean-current floor, settled deeply beneath caustics!
  // -------------------------------------------------------------------------
  vec2 corridorPos = pw * 0.40;
  vec2 octavePos = mat2(0.80, -0.60, 0.60, 0.80) * corridorPos * 2.03 + vec2(7.1, 3.3);
  float binCorridorN = 0.667 * movingNoise(corridorPos, u_motion[3]) + 0.333 * movingNoise(octavePos, u_motion[4]);
  float binCorridor = mix(0.68, 1.00, smoothstep(0.22, 0.78, binCorridorN));
  float binOuterVig = mix(0.32, 1.00, smoothstep(1.62, 0.46, vigLen));
  float binSpatial = binCorridor * binOuterVig * binaryMicroDuck * u_ambient;

  vec2 binWarpA = swellGrad * 0.12 + warpVec * 0.018 + ringTxtRefract * 0.48;
  vec2 binWarpB = swellGrad * 0.16 + warpVec * 0.024 + ringTxtRefract * 0.34;

  // Layer B: Abyssal Deep Core Bitstream Matrix (+13 deg)
  vec2 busB = evalKernelBusLayer(
    pw, binWarpB, u_motion[0].zw, u_motion[2],
    0.22, vec2(0.974370, 0.224951), 0.82,
    1.20, 0.18, 0.30,
    0.46, 0.44
  );
  vec3 colBinB = mix(u_colBinBaseB, u_colBinCometB, busB.y);
  col = mix(col, colBinB, clamp(busB.x * binSpatial * u_binParams.y, 0.0, 0.22));

  // Layer A: Continuous Mid-Deep Parallel Kernel Bitstream Buses (+22 deg, strictly upright & left-to-right!)
  vec2 busA = evalKernelBusLayer(
    pw, binWarpA, u_motion[0].xy, u_motion[1],
    0.08, vec2(0.927184, 0.374607), 0.48,
    1.45, 0.34, 0.54,
    0.54, 0.72
  );
  vec3 colBinA = mix(u_colBinBaseA, u_colBinCometA, busA.y);
  float facA = clamp(busA.x * binSpatial * u_binParams.x, 0.0, 0.52);
  col = mix(col, colBinA, facA);
  float cometCrest = busA.x * busA.y * busA.y * binSpatial * u_binParams.z;
  if (u_isLight < 0.5) {
    col += u_colBinCometA * cometCrest;
  } else {
    col = mix(col, u_colBinCometA, clamp(cometCrest * 0.72, 0.0, 0.22));
    col = mix(col, u_colSpark, clamp(cometCrest * 0.28, 0.0, 0.12));
  }

  // -------------------------------------------------------------------------
  // 6. Layer 3: Full-Canvas Airy Mid-Water Snell-Refracted Diagonal BSOD Text
  // -------------------------------------------------------------------------
  float glyphCrisp = smoothstep(0.18, 0.80, rawGlyph);
  float txtVis = glyphCrisp * bsodBreath * txtSpot * u_gains.y * u_ambient;
  vec3 txtCol = mix(u_colTextA, u_colTextB, txtSpot);
  col = mix(col, txtCol, clamp(txtVis, 0.0, 0.80));

  // Refracted caustic light catching BSOD letter strokes
  float txtSpark = smoothstep(0.28, 0.72, glyphCrisp) * smoothstep(0.24, 0.66, txtSpot * bsodBreath) * ridgeCore * u_gains.x * u_ambient;
  if (u_isLight < 0.5) {
    col += u_colSpark * (txtSpark * 0.24);
  } else {
    col = mix(col, u_colSpark, clamp(txtSpark * 0.22, 0.0, 0.26));
  }

  // -------------------------------------------------------------------------
  // 7. Layer 4 (Optical Hero): Luminous Rounded-Pebble Voronoi Caustic Web,
  //    Broken-Arc Ripples, Subtle Prism Dispersion & Silky Wave-Crest Shimmer
  // -------------------------------------------------------------------------
  float webStrength = webEnv * u_gains.x * u_ambient;
  float ringStr = ringHairTotal * radVignette * u_gains.z * u_ambient;
  float interStr = ridge * (ringHairTotal * 0.75 + ringMenTotal * 0.36) * radVignette * u_gains.x * u_ambient;

  float capA = sin(dot(pw, vec2(11.4, -7.8)) - 4.0 * ph + warpVec.x * 3.0);
  float capB = cos(dot(pw, vec2(-8.6, 13.2)) - 5.0 * ph + warpVec.y * 3.0);
  vec2 capGrad = vec2(capA * 0.022 - capB * 0.016, capB * 0.022 + capA * 0.014);

  vec2 totalSlope = swellGrad + ringSlopeGrad + capGrad;
  vec3 surfN = normalize(vec3(-totalSlope.x * 1.55, -totalSlope.y * 1.55, 1.0));
  vec3 halfV = normalize(vec3(0.115, -0.095, 0.9888));
  float specS = smoothstep(0.9964, 0.9999, dot(surfN, halfV));
  float specRaw = specS * specS * specS;
  float ribbonGate = (0.22 + 0.78 * ridgeSoft) * smoothstep(0.002, 0.028, swellH + 0.009);
  float glint = specRaw * ribbonGate * radVignette * u_ambient;

  // Hair-thin optical cyan/violet prism sheen strictly along bright caustic junctions & ripple crossings
  float prismPhase = 0.5 + 0.5 * sin(dot(pw, vec2(4.2, -3.1)) + dot(totalSlope, vec2(18.0, -14.0)) + ph);
  vec3 prismTint = mix(vec3(0.46, 0.93, 1.0), vec3(0.78, 0.72, 1.0), prismPhase);
  float prismSpark = (junctionStar * (0.30 + 0.70 * ringMenTotal) + interStr * 0.60) * webStrength;

  if (u_isLight < 0.5) {
    float webPatch = smoothstep(0.36, 0.68, fbm2Soft(pw * 1.02 + wShift));
    vec3 webCol = mix(u_colCausticA, u_colCausticB, webPatch);
    // Sheer serene water-light veil + slender rounded-pebble veins (calm & readable, zero harsh grid glare!)
    col += u_colCausticA * (ridgeHalo * webStrength * 0.11);
    col += webCol * (ridge * webStrength * 0.92);
    col += u_colSpark * (ridgeCore * (0.07 + 0.14 * junctionStar) * webStrength);
    // Broken hairline concentric ripples & restrained prism-tinted caustic crossings
    col += u_colRipple * (ringStr * 0.42);
    col += mix(u_colSpark, prismTint, 0.32) * (interStr * 0.40 + prismSpark * 0.11);
    col += u_colSpark * (glint * 0.44);
  } else {
    // Delicate translucent cerulean / celadon-slate pebble water veins (clear yet calm and airy!)
    float veinAlpha = (ridgeHalo * 0.15 + ridgeSoft * 0.46) * webStrength;
    col = mix(col, u_colCausticA, clamp(veinAlpha, 0.0, 0.48));
    // Soft sparkling sunlit filament strictly along the innermost crest
    col = mix(col, u_colCausticB, clamp(ridgeSunCore * webStrength * 0.38, 0.0, 0.46));
    // Broken hairline ripples
    col = mix(col, u_colRipple, clamp(ringStr * 0.54, 0.0, 0.42));
    // Restrained sunlit prism sparkles & silky crest ribbon glints
    vec3 lightSparkCol = mix(u_colSpark, mix(u_colCausticA, prismTint, 0.45), 0.14);
    col = mix(col, lightSparkCol, clamp(interStr * 0.36 + glint * 0.48 + prismSpark * 0.12, 0.0, 0.54));
  }

  // -------------------------------------------------------------------------
  // 8. Pure Optical Surface Accents: Caustic-Coupled Water Stardust ONLY
  //    (Zero floating petals, zero plastic objects: no CD pads, no lotus sculptures, no paper boat!)
  // -------------------------------------------------------------------------
  float causticEnergy = ridgeHalo * 0.60 + ridgeCore * 0.60 + junctionStar * 0.80;
  float dustMask = radVignette * u_gains.w * u_ecoParams.z * u_ambient;
  vec3 starCol = evalWaterStardust(pw, causticEnergy, dustMask, u_colStardust);
  if (u_isLight < 0.5) {
    col += starCol;
  } else {
    float sLum = clamp(max(starCol.r, max(starCol.g, starCol.b)), 0.0, 0.52);
    col = mix(col, mix(u_colStardust, vec3(1.0), 0.45), sLum);
  }

  vec3 baseFallback = mix(u_colCorner, u_colMid, yGrad * 0.45);
  col = mix(baseFallback, col, smoothstep(0.0, 0.14, u_ambient));

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      safeTry(() => gl.deleteShader(sh));
      return null;
    }
    return sh;
  }

  function createProgram(gl) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SHADER_SRC);
    if (!vs) return null;
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SHADER_SRC);
    if (!fs) {
      safeTry(() => gl.deleteShader(vs));
      return null;
    }
    const prog = gl.createProgram();
    if (!prog) {
      safeTry(() => gl.deleteShader(vs));
      safeTry(() => gl.deleteShader(fs));
      return null;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    safeTry(() => gl.deleteShader(vs));
    safeTry(() => gl.deleteShader(fs));
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      safeTry(() => gl.deleteProgram(prog));
      return null;
    }
    return prog;
  }

  // ============================================================================
  // Pure Optical Pond Simulation (Ripples ONLY)
  // Zero floating petals, zero CD pads, zero lotus sculptures, zero origami boat, zero fish, zero dragonfly!
  // ============================================================================
  function createPondEcology() {
    const rand = seededRand(20261113);

    const ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i += 1) {
      ripples.push({ x: 0, y: 0, age: 99, strength: 0, source: 'none' });
    }

    let nextRippleSlot = 0;
    let ambientTimer = 2.4;
    let lastBrushAt = -1000;
    let lastMascotAt = -1000;
    let lastSimMs = -1;

    const counters = {
      totalRipplesSpawned: 0,
      clickRipples: 0,
      brushRipples: 0,
      mascotRipples: 0,
      ambientRipples: 0,
    };

    function spawnRippleWorld(wx, wy, opts = {}) {
      const source = opts.source || 'click';
      const nowMs = Number(opts.nowMs) || 0;
      if (source === 'brush' && nowMs - lastBrushAt < 220) return false;
      if (source === 'mascot' && nowMs - lastMascotAt < 680) return false;
      if (source === 'brush') lastBrushAt = nowMs;
      if (source === 'mascot') lastMascotAt = nowMs;

      let slotIdx = -1;
      let oldestAge = -1;
      for (let i = 0; i < MAX_RIPPLES; i += 1) {
        if (ripples[i].strength <= 0.001 || ripples[i].age > 6.5) {
          slotIdx = i;
          break;
        }
        if (ripples[i].age > oldestAge) {
          oldestAge = ripples[i].age;
          slotIdx = i;
        }
      }
      if (slotIdx < 0) {
        slotIdx = nextRippleSlot % MAX_RIPPLES;
        nextRippleSlot += 1;
      }

      const strength = clamp(Number(opts.strength ?? 0.90), 0.12, 1.25);
      const r = ripples[slotIdx];
      r.x = wx;
      r.y = wy;
      r.age = 0.02;
      r.strength = strength;
      r.source = source;

      counters.totalRipplesSpawned += 1;
      if (source === 'click') counters.clickRipples += 1;
      else if (source === 'brush') counters.brushRipples += 1;
      else if (source === 'mascot') counters.mascotRipples += 1;
      else if (source === 'ambient') counters.ambientRipples += 1;

      return true;
    }

    function step(animMs, aspect, still) {
      if (lastSimMs < 0) lastSimMs = animMs;
      const dt = still ? 0 : clamp((animMs - lastSimMs) * 0.001, 0, 0.1);
      lastSimMs = animMs;

      const boundX = max(1.2, aspect * 1.15);
      const boundY = 1.18 * PERSPECTIVE_Y;

      let activeRipples = 0;
      for (let i = 0; i < MAX_RIPPLES; i += 1) {
        const r = ripples[i];
        if (r.strength > 0.001) {
          r.age += dt;
          if (r.age > 6.8) {
            r.strength = 0;
          } else {
            activeRipples += 1;
          }
        }
      }

      if (!still && dt > 0) {
        ambientTimer -= dt;
        if (ambientTimer <= 0) {
          ambientTimer = 5.4 + rand() * 2.4;
          const rx = (rand() - 0.5) * boundX * 1.12;
          const ry = (rand() - 0.5) * boundY * 0.98;
          spawnRippleWorld(rx, ry, { strength: 0.48 + rand() * 0.16, source: 'ambient', nowMs: animMs });
        }
      }

      return activeRipples;
    }

    function hasInteractiveRipple() {
      for (let i = 0; i < MAX_RIPPLES; i += 1) {
        const r = ripples[i];
        if (r.strength > 0.001 && r.age < 5.5 && r.source !== 'ambient') return true;
      }
      return false;
    }

    return {
      ripples,
      counters,
      spawnRippleWorld,
      step,
      hasInteractiveRipple,
    };
  }

  // ============================================================================
  // Autonomous OffscreenCanvas WebGL2 Worker Renderer
  // Runs its own self.requestAnimationFrame loop off the main thread so real
  // chat scrolling, React virtual-list churn & Blink BeginMainFrame deferral
  // can NEVER stall or freeze the Lotus Pond water animation!
  // ============================================================================
  const LOTUS_WORKER_SRC = [
    "'use strict';",
    `const WAVE_LOOP_MS=${WAVE_LOOP_MS};`,
    `const uploadMotion=(${createMotionUpload.toString()})();`,
    "var MAX_RIPPLES=8,PERSP_Y=1.15,M=Math,cl=(v,a,b)=>M.max(a,M.min(b,v));",
    "var cv=null,gl=null,prog=null,qBuf=null,tTex=null,bTex=null,u=null,aPos=-1;",
    "var pals=null,cssW=1280,cssH=800,dpr=1,rafId=0,disposed=false,ctxLost=false,paused=false,released=false,stillMode=false,drawnOnce=false;",
    "var state={theme:'obsidian-dark',perfMode:'balanced',ambientIntensity:1,homeGlow:true,causticScale:1};",
    "var animMs=0,prevTs=0,lastDrawTs=0,drawCalls=0,lastFrameMs=0,avgFrameMs=0,lastPalKey='',staticBound=false;",
    "var ripBuf=new Float32Array(MAX_RIPPLES*4),ripples=[],nextSlot=0,ambTimer=2.4,lastSimMs=-1,seed=20261113>>>0;",
    "var ambRipples=0,totRipples=0,clickR=0,brushR=0,mascotR=0;",
    "for(var _i=0;_i<MAX_RIPPLES;_i++)ripples.push({x:0,y:0,age:99,strength:0,source:'none'});",
    "var rand=()=>{seed=(seed+0x6d2b79f5)>>>0;var t=M.imul(seed^(seed>>>15),1|seed);t=(t+M.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};",
    "var nowMs=()=>typeof performance!=='undefined'&&performance.now?performance.now():Date.now();",
    "var stopRaf=()=>{if(rafId&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(rafId);rafId=0;};",
    "var pm=o=>{try{self.postMessage(o)}catch{}};",
    "pm({type:'boot'});",
    "var spawnRip=(wx,wy,str,src)=>{var s=-1,oa=-1;for(var i=0;i<MAX_RIPPLES;i++){if(ripples[i].strength<=0.001||ripples[i].age>6.5){s=i;break}if(ripples[i].age>oa){oa=ripples[i].age;s=i}}if(s<0){s=nextSlot%MAX_RIPPLES;nextSlot++}var r=ripples[s];r.x=wx;r.y=wy;r.age=0.02;r.strength=cl(Number(str??0.9),0.12,1.25);r.source=src||'click';totRipples++;if(src==='click')clickR++;else if(src==='brush')brushR++;else if(src==='mascot')mascotR++;else if(src==='ambient')ambRipples++;};",
    "var hasInter=()=>{for(var i=0;i<MAX_RIPPLES;i++){var r=ripples[i];if(r.strength>0.001&&r.age<5.5&&r.source!=='ambient')return true}return false;};",
    "var stepEco=(ms,aspect,st)=>{if(lastSimMs<0)lastSimMs=ms;var dt=st?0:cl((ms-lastSimMs)*0.001,0,0.1);lastSimMs=ms;var bx=M.max(1.2,aspect*1.15),by=1.18*PERSP_Y,act=0;for(var i=0;i<MAX_RIPPLES;i++){var r=ripples[i];if(r.strength>0.001){r.age+=dt;if(r.age>6.8)r.strength=0;else act++}}if(!st&&dt>0){ambTimer-=dt;if(ambTimer<=0){ambTimer=5.4+rand()*2.4;spawnRip((rand()-0.5)*bx*1.12,(rand()-0.5)*by*0.98,0.48+rand()*0.16,'ambient');act=M.min(MAX_RIPPLES,act+1)}}return act;};",
    "var applySize=()=>{if(!cv||released)return;var bw=M.max(1,M.round(cssW*dpr)),bh=M.max(1,M.round(cssH*dpr));if(cv.width!==bw||cv.height!==bh){cv.width=bw;cv.height=bh;}};",
    "var cleanGl=(lose)=>{if(!gl)return;try{tTex&&gl.deleteTexture(tTex);bTex&&gl.deleteTexture(bTex);qBuf&&gl.deleteBuffer(qBuf);prog&&gl.deleteProgram(prog);if(lose&&!gl.isContextLost?.())gl.getExtension('WEBGL_lose_context')?.loseContext?.()}catch{}tTex=bTex=qBuf=prog=u=null;aPos=-1;staticBound=false;lastPalKey='';};",
    "var compile=(t,s)=>{var sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){var l=gl.getShaderInfoLog(sh)||'sh';gl.deleteShader(sh);throw new Error(l)}return sh;};",
    "var renderOne=(stFlag)=>{if(disposed||ctxLost||!gl||!prog||!u||!cv||released)return false;if(cv.width<=0||cv.height<=0)applySize();var bw=M.max(1,cv.width),bh=M.max(1,cv.height);var pal=(pals&&pals[state.theme])||(pals&&pals['obsidian-dark']);if(!pal)return false;var t0=nowMs();var aspect=M.max(1,cssW)/M.max(1,cssH);var act=stepEco(animMs,aspect,Boolean(stFlag));gl.viewport(0,0,bw,bh);if(!staticBound){gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,qBuf);if(aPos>=0){gl.enableVertexAttribArray(aPos);gl.vertexAttribPointer(aPos,2,gl.FLOAT,false,0,0)}gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tTex);gl.uniform1i(u.textTex,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bTex);gl.uniform1i(u.binaryTex,1);staticBound=true;}var amb=cl(Number(state.ambientIntensity??1),0,1),spot=state.homeGlow!==false?1.0:0.42,cs=state.causticScale!==undefined?cl(Number(state.causticScale),0,1):1.0;gl.uniform2f(u.resolution,bw,bh);uploadMotion(gl,u.motion,animMs);gl.uniform1f(u.ambient,amb);gl.uniform1f(u.spotStrength,spot);var pk=state.theme+'|'+cs;if(lastPalKey!==pk){lastPalKey=pk;gl.uniform1f(u.isLight,pal.isLight);gl.uniform3f(u.colCorner,pal.corner[0],pal.corner[1],pal.corner[2]);gl.uniform3f(u.colMid,pal.mid[0],pal.mid[1],pal.mid[2]);gl.uniform3f(u.colSpot,pal.spot[0],pal.spot[1],pal.spot[2]);gl.uniform3f(u.colCausticA,pal.causticA[0],pal.causticA[1],pal.causticA[2]);gl.uniform3f(u.colCausticB,pal.causticB[0],pal.causticB[1],pal.causticB[2]);gl.uniform3f(u.colRipple,pal.ripple[0],pal.ripple[1],pal.ripple[2]);gl.uniform3f(u.colSpark,pal.spark[0],pal.spark[1],pal.spark[2]);gl.uniform3f(u.colTextA,pal.textA[0],pal.textA[1],pal.textA[2]);gl.uniform3f(u.colTextB,pal.textB[0],pal.textB[1],pal.textB[2]);gl.uniform3f(u.colStardust,pal.stardust[0],pal.stardust[1],pal.stardust[2]);gl.uniform3f(u.colBinBaseB,pal.binBaseB[0],pal.binBaseB[1],pal.binBaseB[2]);gl.uniform3f(u.colBinCometB,pal.binCometB[0],pal.binCometB[1],pal.binCometB[2]);gl.uniform3f(u.colBinBaseA,pal.binBaseA[0],pal.binBaseA[1],pal.binBaseA[2]);gl.uniform3f(u.colBinCometA,pal.binCometA[0],pal.binCometA[1],pal.binCometA[2]);gl.uniform4f(u.binParams,pal.binGainA,pal.binGainB,pal.binCometGlow,0);gl.uniform4f(u.gains,pal.causticGain*cs,pal.textGain,pal.rippleGain,pal.stardustGain);}var packed=0;for(var i=0;i<MAX_RIPPLES;i++){var r=ripples[i];if(r.strength>0.001&&r.age>=0&&r.age<=7.4){var o=packed*4;ripBuf[o]=r.x;ripBuf[o+1]=r.y;ripBuf[o+2]=r.age;ripBuf[o+3]=r.strength;packed++}}var sm=state.perfMode==='eco'?0.55:(state.perfMode==='quality'||state.perfMode==='high')?1.0:0.88;",
    "gl.uniform4f(u.ecoParams,animMs%WAVE_LOOP_MS,0,sm,packed);",
    "if(packed>0)gl.uniform4fv(u.ripples,ripBuf);gl.drawArrays(gl.TRIANGLES,0,6);var dt=nowMs()-t0;drawCalls++;drawnOnce=true;lastFrameMs=+dt.toFixed(3);avgFrameMs=drawCalls===1?lastFrameMs:+(avgFrameMs*0.92+lastFrameMs*0.08).toFixed(3);pm({type:'frame',drawCalls,lastFrameMs,avgFrameMs,activeRipples:act,hasInteractive:hasInter(),backingWidth:bw,backingHeight:bh,theme:state.theme,ambientRipples:ambRipples,totalRipplesSpawned:totRipples,clickRipples:clickR,brushRipples:brushR,mascotRipples:mascotR});return true;};",
    "var targetGap=()=>{var act=hasInter();if(state.perfMode==='eco')return act?56:78;if(state.perfMode==='quality'||state.perfMode==='high')return act?20:33;return act?33:42;};",
    "var tick=(ts)=>{rafId=0;if(disposed||ctxLost||paused||released||stillMode)return;var n=typeof ts==='number'&&isFinite(ts)?ts:nowMs();var g=targetGap();var tol=M.max(0,M.min(g*0.88,g-(g>=42?8:4)));if(drawnOnce&&lastDrawTs>0&&n-lastDrawTs<tol){if(typeof requestAnimationFrame==='function')rafId=requestAnimationFrame(tick);return}var dt=prevTs>0?cl(n-prevTs,0,50):16;prevTs=n;lastDrawTs=n;animMs+=dt;renderOne(false);if(!disposed&&!ctxLost&&!paused&&!released&&!stillMode&&typeof requestAnimationFrame==='function')rafId=requestAnimationFrame(tick);};",
    "var kick=()=>{if(disposed||ctxLost||paused||released||stillMode||rafId)return;prevTs=nowMs();if(typeof requestAnimationFrame==='function')rafId=requestAnimationFrame(tick);};",
    "self.onmessage=(ev)=>{var m=ev&&ev.data;if(!m||disposed)return;var tp=m.type;",
    "if(tp==='init'){try{cv=m.canvas;pals=m.palettes;cssW=M.max(1,m.cssW||1280);cssH=M.max(1,m.cssH||800);dpr=cl(m.dpr||1,0.5,1.5);if(m.state)Object.assign(state,m.state);paused=Boolean(m.paused);stillMode=Boolean(m.still);released=Boolean(m.released);cv.addEventListener&&cv.addEventListener('webglcontextlost',e=>{e&&e.preventDefault&&e.preventDefault();ctxLost=true;stopRaf();cleanGl(false);pm({type:'contextlost'})});var opts={alpha:false,antialias:false,depth:false,stencil:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'default'};gl=cv.getContext('webgl2',opts)||cv.getContext('webgl',opts)||null;if(!gl||gl.isContextLost?.())throw new Error('worker-webgl-null');var vs=compile(gl.VERTEX_SHADER,m.vs),fs=compile(gl.FRAGMENT_SHADER,m.fs);prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog)||'link');qBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,qBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);aPos=gl.getAttribLocation(prog,'a_pos');tTex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tTex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);if(m.textBitmap){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m.textBitmap);try{m.textBitmap.close&&m.textBitmap.close()}catch{}if(gl.generateMipmap){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)}else{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]))}bTex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bTex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);if(m.binaryBitmap){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m.binaryBitmap);try{m.binaryBitmap.close&&m.binaryBitmap.close()}catch{}}else{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,128,255]))}var loc=n=>gl.getUniformLocation(prog,n);u={resolution:loc('u_resolution'),motion:loc('u_motion[0]'),ambient:loc('u_ambient'),spotStrength:loc('u_spotStrength'),isLight:loc('u_isLight'),colCorner:loc('u_colCorner'),colMid:loc('u_colMid'),colSpot:loc('u_colSpot'),colCausticA:loc('u_colCausticA'),colCausticB:loc('u_colCausticB'),colRipple:loc('u_colRipple'),colSpark:loc('u_colSpark'),colTextA:loc('u_colTextA'),colTextB:loc('u_colTextB'),colStardust:loc('u_colStardust'),colBinBaseB:loc('u_colBinBaseB'),colBinCometB:loc('u_colBinCometB'),colBinBaseA:loc('u_colBinBaseA'),colBinCometA:loc('u_colBinCometA'),binParams:loc('u_binParams'),gains:loc('u_gains'),ecoParams:loc('u_ecoParams'),textTex:loc('u_textTex'),binaryTex:loc('u_binaryTex'),ripples:loc('u_ripples[0]')||loc('u_ripples')};if(released){cv.width=0;cv.height=0;}else{applySize();renderOne(stillMode||paused);}pm({type:'ready',glMode:(typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext)?'webgl2':'webgl'});if(!paused&&!stillMode&&!released)kick()}catch(er){try{m.textBitmap&&m.textBitmap.close&&m.textBitmap.close();m.binaryBitmap&&m.binaryBitmap.close&&m.binaryBitmap.close()}catch{}stopRaf();cleanGl(false);pm({type:'error',reason:String(er&&er.message||er||'init-err')})}return}",
    "if(tp==='resize'){cssW=M.max(1,m.cssW||cssW);cssH=M.max(1,m.cssH||cssH);if(m.dpr!==undefined)dpr=cl(m.dpr||1,0.5,1.5);if(!released){applySize();renderOne(stillMode||paused);}return}",
    "if(tp==='draw'){if(m.state)Object.assign(state,m.state);if(m.still){stillMode=true;paused=true;stopRaf();if(released){released=false;applySize();}renderOne(true);return}stillMode=false;if(released){released=false;applySize();}lastDrawTs=nowMs();prevTs=lastDrawTs;renderOne(false);if(!paused)kick();return}",
    "if(tp==='pause'){paused=true;stopRaf();return}",
    "if(tp==='resume'){if(m.state)Object.assign(state,m.state);paused=false;stillMode=false;if(released){released=false;applySize();lastDrawTs=nowMs();prevTs=lastDrawTs;renderOne(false);}kick();return}",
    "if(tp==='release'){paused=true;released=true;stopRaf();if(cv){cv.width=0;cv.height=0;}return}",
    "if(tp==='ripple'){spawnRip(m.wx,m.wy,m.strength,m.source);if(!paused&&!stillMode&&!released){lastDrawTs=nowMs();renderOne(false);kick();}return}",
    "if(tp==='dispose'){disposed=true;paused=true;stopRaf();cleanGl(true);gl=cv=null;try{self.close&&self.close()}catch{}return}",
    "};",
  ].join('\n');

  function isNativeCanvasGetContext() {
    try {
      const proto = G.HTMLCanvasElement && G.HTMLCanvasElement.prototype;
      if (!proto || !isFn(proto.getContext)) return true;
      return /\[native code\]/.test(Function.prototype.toString.call(proto.getContext));
    } catch {
      return false;
    }
  }

  function canUseLotusWorker(canvas, opts) {
    if (!opts || opts.allowWorker !== true || opts.prefer2D) return false;
    if (!canvas || !isFn(canvas.transferControlToOffscreen)) return false;
    if (!isFn(G.Worker) || !isFn(G.Blob) || !isFn(G.URL?.createObjectURL) || !isFn(G.createImageBitmap)) return false;
    if (!isNativeCanvasGetContext()) return false;
    return true;
  }

  function createLotusPondWorkerRenderer(canvas, opts = {}) {
    const doc = opts.document || canvas.ownerDocument || (typeof document !== 'undefined' ? document : null);
    const onWorkerFrameCb = isFn(opts.onWorkerFrame) ? opts.onWorkerFrame : null;
    const onWorkerFallbackCb = isFn(opts.onWorkerFallback) ? opts.onWorkerFallback : null;
    const onContextLostCb = isFn(opts.onContextLost) ? opts.onContextLost : null;

    let cssW = max(1, round(Number(opts.width) || 1280));
    let cssH = max(1, round(Number(opts.height) || 800));
    let dpr = clamp(Number(opts.dpr) || 1, 0.5, 1.5);
    let disposed = false;
    let failed = false;
    let booted = false;
    let initPosted = false;
    let ready = false;
    let released = false;
    let contextLost = false;
    let contextLostCount = 0;
    let mode = 'webgl2';
    let lastThemeKey = opts.theme || 'obsidian-dark';
    let paused = Boolean(opts.startPaused);
    let stillMode = Boolean(opts.startStill);
    let drawCalls = 0;
    let lastFrameMs = 0;
    let avgFrameMs = 0;
    let activeRipplesCount = 0;
    let hasInteractive = false;
    let backingWidth = max(1, round(cssW * dpr));
    let backingHeight = max(1, round(cssH * dpr));
    let lastBrushAt = -1000;
    let lastMascotAt = -1000;
    const counters = {
      totalRipplesSpawned: 0,
      clickRipples: 0,
      brushRipples: 0,
      mascotRipples: 0,
      ambientRipples: 0,
    };

    let worker = null;
    let workerUrl = '';
    let bootTimer = 0;
    let initTimer = 0;
    let queuedMsgs = [];
    let pendingState = {
      theme: lastThemeKey,
      perfMode: opts.perfMode || 'balanced',
      ambientIntensity: clamp(Number(opts.ambientIntensity ?? 1), 0, 1),
      homeGlow: opts.homeGlow !== false,
      causticScale: 1.0,
    };

    const revokeUrl = () => {
      if (workerUrl) {
        safeTry(() => G.URL.revokeObjectURL(workerUrl));
        workerUrl = '';
      }
    };

    const failWorker = (reason) => {
      if (failed || disposed) return;
      failed = true;
      ready = false;
      if (bootTimer) { clearTimeout(bootTimer); bootTimer = 0; }
      if (initTimer) { clearTimeout(initTimer); initTimer = 0; }
      if (reason === 'contextlost') {
        contextLost = true;
        contextLostCount += 1;
      }
      if (worker) {
        safeTry(() => { worker.onmessage = worker.onerror = null; worker.terminate(); });
        worker = null;
      }
      revokeUrl();
      queuedMsgs = [];
      if (onWorkerFallbackCb) safeTry(() => onWorkerFallbackCb({ reason, count: contextLostCount }));
      else if (reason === 'contextlost' && onContextLostCb) safeTry(() => onContextLostCb({ count: contextLostCount, mode }));
    };

    const post = (msg, transfer) => {
      if (disposed || failed) return false;
      if (!worker || (!initPosted && msg.type !== 'init')) {
        if (queuedMsgs.length < 32) queuedMsgs.push(msg);
        return true;
      }
      try {
        if (transfer) worker.postMessage(msg, transfer);
        else worker.postMessage(msg);
        return true;
      } catch {
        failWorker('post-error');
        return false;
      }
    };

    let offscreen = null;
    try {
      const blob = new G.Blob([LOTUS_WORKER_SRC], { type: 'application/javascript' });
      workerUrl = G.URL.createObjectURL(blob);
      worker = new G.Worker(workerUrl);
      offscreen = canvas.transferControlToOffscreen();
    } catch {
      if (worker) {
        safeTry(() => { worker.onmessage = worker.onerror = null; worker.terminate(); });
        worker = null;
      }
      revokeUrl();
      return null;
    }

    worker.onmessage = (ev) => {
      const d = ev && ev.data;
      if (!d || disposed || failed) return;
      if (d.type === 'boot') {
        booted = true;
        if (bootTimer) { clearTimeout(bootTimer); bootTimer = 0; }
      } else if (d.type === 'ready') {
        booted = true;
        if (bootTimer) { clearTimeout(bootTimer); bootTimer = 0; }
        if (initTimer) { clearTimeout(initTimer); initTimer = 0; }
        ready = true;
        if (d.glMode) mode = d.glMode;
      } else if (d.type === 'frame') {
        drawCalls = d.drawCalls || (drawCalls + 1);
        lastFrameMs = d.lastFrameMs || 0;
        avgFrameMs = d.avgFrameMs || 0;
        activeRipplesCount = d.activeRipples || 0;
        hasInteractive = Boolean(d.hasInteractive);
        if (d.backingWidth >= 0) backingWidth = d.backingWidth;
        if (d.backingHeight >= 0) backingHeight = d.backingHeight;
        if (d.theme) lastThemeKey = d.theme;
        if (typeof d.ambientRipples === 'number') counters.ambientRipples = d.ambientRipples;
        if (typeof d.totalRipplesSpawned === 'number') counters.totalRipplesSpawned = max(counters.totalRipplesSpawned, d.totalRipplesSpawned);
        if (onWorkerFrameCb) safeTry(() => onWorkerFrameCb(d));
      } else if (d.type === 'contextlost') {
        failWorker('contextlost');
      } else if (d.type === 'error') {
        failWorker(d.reason || 'worker-error');
      }
    };
    worker.onerror = () => failWorker('worker-onerror');
    bootTimer = setTimeout(() => {
      if (!booted && !disposed && !failed) failWorker('boot-timeout');
    }, 2500);
    // Cold ANGLE D3D11 shader linking can take ~4.5-10s on a fresh profile; allow ample Worker link headroom
    initTimer = setTimeout(() => {
      if (!ready && !disposed && !failed) failWorker('init-timeout');
    }, 15000);

    // Prepare static BSOD + binary bus bitmaps once and transfer zero-copy to worker
    const textCanvas = doc ? createMonospaceTextAtlas(doc, 1024) : null;
    const binCanvas = doc ? createBinaryBusAtlas(doc, 1024) : null;
    const bitmapTasks = [
      textCanvas ? G.createImageBitmap(textCanvas).catch(() => null) : Promise.resolve(null),
      binCanvas ? G.createImageBitmap(binCanvas).catch(() => null) : Promise.resolve(null),
    ];
    Promise.all(bitmapTasks).then(([textBitmap, binaryBitmap]) => {
      if (textCanvas) safeTry(() => { textCanvas.width = 0; textCanvas.height = 0; });
      if (binCanvas) safeTry(() => { binCanvas.width = 0; binCanvas.height = 0; });
      if (disposed || failed || !worker || !offscreen) {
        safeTry(() => textBitmap?.close?.());
        safeTry(() => binaryBitmap?.close?.());
        return;
      }
      const xfer = [offscreen];
      if (textBitmap) xfer.push(textBitmap);
      if (binaryBitmap) xfer.push(binaryBitmap);
      const offRef = offscreen;
      offscreen = null;
      const sent = post({
        type: 'init',
        canvas: offRef,
        vs: VERT_SHADER_SRC,
        fs: FRAG_SHADER_SRC,
        palettes: PALETTES,
        cssW,
        cssH,
        dpr,
        state: pendingState,
        paused,
        still: stillMode,
        released,
        textBitmap,
        binaryBitmap,
      }, xfer);
      if (sent) {
        initPosted = true;
        const flush = queuedMsgs;
        queuedMsgs = [];
        for (let i = 0; i < flush.length; i += 1) post(flush[i]);
      } else {
        safeTry(() => textBitmap?.close?.());
        safeTry(() => binaryBitmap?.close?.());
      }
    }).catch(() => failWorker('bitmap-init-error'));

    function pxToWorld(pxX, pxY) {
      const w = max(1, cssW);
      const h = max(1, cssH);
      const aspect = w / h;
      const u = clamp(pxX / w, 0, 1);
      const v = clamp(1 - pxY / h, 0, 1);
      return {
        wx: (u - 0.5) * aspect * 2.45,
        wy: (v - 0.5) * 2.45 * PERSPECTIVE_Y,
      };
    }

    function draw(_animMs = 0, st = {}, still = false) {
      if (disposed || failed || contextLost) return false;
      const nextState = {
        theme: st.theme || lastThemeKey || 'obsidian-dark',
        perfMode: st.perfMode || pendingState.perfMode || 'balanced',
        ambientIntensity: clamp(Number(st.ambientIntensity ?? pendingState.ambientIntensity ?? 1), 0, 1),
        homeGlow: st.homeGlow !== undefined ? st.homeGlow !== false : pendingState.homeGlow,
        causticScale: st.causticScale !== undefined ? clamp(Number(st.causticScale), 0, 1) : 1.0,
      };
      lastThemeKey = nextState.theme;
      pendingState = nextState;
      stillMode = Boolean(still);
      released = false;
      backingWidth = max(1, round(cssW * dpr));
      backingHeight = max(1, round(cssH * dpr));
      if (stillMode) paused = true;
      if (!initPosted) return true;
      return post({ type: 'draw', state: nextState, still: stillMode });
    }

    function setPaused(flag, st) {
      if (disposed || failed) return;
      const nextPaused = Boolean(flag);
      let stateChanged = false;
      if (st && typeof st === 'object') {
        const nextSt = {
          theme: st.theme || lastThemeKey || 'obsidian-dark',
          perfMode: st.perfMode || pendingState.perfMode || 'balanced',
          ambientIntensity: clamp(Number(st.ambientIntensity ?? pendingState.ambientIntensity ?? 1), 0, 1),
          homeGlow: st.homeGlow !== undefined ? st.homeGlow !== false : pendingState.homeGlow,
          causticScale: st.causticScale !== undefined ? clamp(Number(st.causticScale), 0, 1) : 1.0,
        };
        stateChanged = nextSt.theme !== pendingState.theme
          || nextSt.perfMode !== pendingState.perfMode
          || nextSt.ambientIntensity !== pendingState.ambientIntensity
          || nextSt.homeGlow !== pendingState.homeGlow
          || nextSt.causticScale !== pendingState.causticScale;
        pendingState = nextSt;
        lastThemeKey = pendingState.theme;
      }
      if (nextPaused === paused && !released && !stillMode && !stateChanged) return;
      paused = nextPaused;
      if (!paused) {
        stillMode = false;
        released = false;
      }
      if (!initPosted) return;
      if (paused) post({ type: 'pause' });
      else post({ type: 'resume', state: pendingState });
    }

    function resize(nextCssW, nextCssH, nextDpr) {
      if (disposed || failed) return;
      cssW = max(1, round(Number(nextCssW) || cssW));
      cssH = max(1, round(Number(nextCssH) || cssH));
      if (nextDpr !== undefined) dpr = clamp(Number(nextDpr) || 1, 0.5, 1.5);
      if (!released) {
        backingWidth = max(1, round(cssW * dpr));
        backingHeight = max(1, round(cssH * dpr));
      }
      if (!initPosted) return;
      post({ type: 'resize', cssW, cssH, dpr });
    }

    function releaseBackingStore() {
      if (disposed || failed) return;
      paused = true;
      released = true;
      backingWidth = 0;
      backingHeight = 0;
      if (!initPosted) return;
      post({ type: 'release' });
    }

    function spawnRippleAtPx(pxX, pxY, rippleOpts = {}) {
      if (disposed || failed) return false;
      const source = rippleOpts.source || 'click';
      const nowMs = Number(rippleOpts.nowMs) || 0;
      if (source === 'brush' && nowMs - lastBrushAt < 220) return false;
      if (source === 'mascot' && nowMs - lastMascotAt < 680) return false;
      if (source === 'brush') lastBrushAt = nowMs;
      if (source === 'mascot') lastMascotAt = nowMs;
      const { wx, wy } = pxToWorld(pxX, pxY);
      const strength = clamp(Number(rippleOpts.strength ?? 0.90), 0.12, 1.25);
      counters.totalRipplesSpawned += 1;
      if (source === 'click') counters.clickRipples += 1;
      else if (source === 'brush') counters.brushRipples += 1;
      else if (source === 'mascot') counters.mascotRipples += 1;
      else if (source === 'ambient') counters.ambientRipples += 1;
      hasInteractive = source !== 'ambient';
      return post({ type: 'ripple', wx, wy, strength, source });
    }

    function spawnRippleNorm(nx, ny, rippleOpts = {}) {
      if (disposed || failed) return false;
      return spawnRippleAtPx(clamp(nx, 0.04, 0.96) * cssW, clamp(ny, 0.04, 0.96) * cssH, rippleOpts);
    }

    function triggerTideSwell(nowMs = 0) {
      return spawnRippleNorm(0.5, 0.52, { strength: 1.05, source: 'tide', nowMs });
    }

    function triggerLiftoffBurst(nx = 0.5, ny = 0.72, nowMs = 0) {
      return spawnRippleNorm(nx, ny, { strength: 0.95, source: 'mascot', nowMs });
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      if (bootTimer) { clearTimeout(bootTimer); bootTimer = 0; }
      if (initTimer) { clearTimeout(initTimer); initTimer = 0; }
      if (worker) {
        if (!failed) safeTry(() => worker.postMessage({ type: 'dispose' }));
        safeTry(() => { worker.onmessage = worker.onerror = null; worker.terminate(); });
        worker = null;
      }
      revokeUrl();
      queuedMsgs = [];
      offscreen = null;
      backingWidth = 0;
      backingHeight = 0;
    }

    return {
      get mode() { return mode; },
      isWorker: true,
      resize,
      draw,
      setPaused,
      spawnRippleAtPx,
      spawnRippleNorm,
      triggerTideSwell,
      triggerLiftoffBurst,
      hasInteractiveRipple: () => hasInteractive,
      invalidate() {},
      releaseBackingStore,
      getStats: () => ({
        mode,
        workerMode: true,
        disposed,
        contextLost,
        contextLostCount,
        drawCalls,
        lastFrameMs,
        avgFrameMs,
        activeRipples: activeRipplesCount,
        ...counters,
        fishCount: 0,
        dragonflyActive: false,
        cdPadCount: 0,
        lotusFlowerCount: 0,
        origamiBoatActive: false,
        petalCount: 0,
        stardustCount: STARDUST_COUNT,
        width: cssW,
        height: cssH,
        backingWidth,
        backingHeight,
        binaryAtlasSize: 1024,
        hasBinaryTex: true,
        motifAtlasSize: 0,
        hasMotifTex: false,
        dpr,
        theme: lastThemeKey,
      }),
      dispose,
    };
  }

  // ============================================================================
  // Main Renderer Factory (Autonomous Worker WebGL2 -> Main-Thread WebGL2 -> WebGL1 -> Canvas2D)
  // ============================================================================
  function createLotusPondRenderer(canvas, opts = {}) {
    if (!canvas) throw new Error('createLotusPondRenderer requires a canvas element');
    if (canUseLotusWorker(canvas, opts)) {
      const workerInst = createLotusPondWorkerRenderer(canvas, opts);
      if (workerInst) return workerInst;
    }
    const doc = opts.document || canvas.ownerDocument || (typeof document !== 'undefined' ? document : null);
    const prefer2D = Boolean(opts.prefer2D);
    const onContextLostCb = isFn(opts.onContextLost) ? opts.onContextLost : null;
    const onContextRestoredCb = isFn(opts.onContextRestored) ? opts.onContextRestored : null;

    let cssW = max(1, round(Number(opts.width) || 1280));
    let cssH = max(1, round(Number(opts.height) || 800));
    let dpr = clamp(Number(opts.dpr) || 1, 0.5, 1.5);
    let disposed = false;
    let contextLost = false;
    let contextLostCount = 0;
    let drawCalls = 0;
    let lastFrameMs = 0;
    let avgFrameMs = 0;
    let lastThemeKey = opts.theme || 'obsidian-dark';
    let activeRipplesCount = 0;

    const eco = createPondEcology();
    const perfTierCounts = (perfMode) => {
      if (perfMode === 'eco') return { stardustMul: 0.55 };
      if (perfMode === 'quality' || perfMode === 'high') return { stardustMul: 1.0 };
      return { stardustMul: 0.88 };
    };

    const uRipplesBuf = new Float32Array(MAX_RIPPLES * 4);
    const uploadMotion = createMotionUpload();
    let lastUploadedPaletteKey = '';
    let glStaticStateBound = false;

    function pxToWorld(pxX, pxY) {
      const w = max(1, cssW);
      const h = max(1, cssH);
      const aspect = w / h;
      const u = clamp(pxX / w, 0, 1);
      const v = clamp(1 - pxY / h, 0, 1);
      return {
        wx: (u - 0.5) * aspect * 2.45,
        wy: (v - 0.5) * 2.45 * PERSPECTIVE_Y,
      };
    }

    let mode = 'none';
    let gl = null;
    let ctx2d = null;
    let prog = null;
    let quadBuf = null;
    let textTex = null;
    let binaryTex = null;
    let textAtlasCanvas = null;
    let binaryAtlasCanvas = null;
    let tintedTextAtlasCanvas = null;
    let tintedTextAtlasKey = '';
    let binary2DCanvas = null;
    let binary2DKey = '';
    let uLoc = null;
    let aPosLoc = -1;

    const glCtxOpts = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'default',
    };

    function cleanupGlResources(loseContext = false) {
      if (!gl) return;
      safeTry(() => {
        if (textTex) gl.deleteTexture(textTex);
        if (binaryTex) gl.deleteTexture(binaryTex);
        if (quadBuf) gl.deleteBuffer(quadBuf);
        if (prog) gl.deleteProgram(prog);
        if (loseContext && !gl.isContextLost?.()) {
          const ext = gl.getExtension('WEBGL_lose_context');
          ext?.loseContext?.();
        }
      });
      textTex = null;
      binaryTex = null;
      quadBuf = null;
      prog = null;
      uLoc = null;
      aPosLoc = -1;
    }

    function initGlPipeline() {
      if (!gl || gl.isContextLost?.()) return false;
      prog = createProgram(gl);
      if (!prog) return false;

      quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      aPosLoc = gl.getAttribLocation(prog, 'a_pos');

      // Unit 0: Full-canvas airy BSOD atlas (R = glyphs, G = tight 3px hairline micro-shadow)
      if (!textAtlasCanvas && doc) {
        textAtlasCanvas = createMonospaceTextAtlas(doc, 1024);
      }
      textTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (textAtlasCanvas) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textAtlasCanvas);
        if (isFn(gl.generateMipmap)) {
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        } else {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        }
      } else {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      }

      // Unit 1: Continuous edge-to-edge 3-channel binary bus atlas (strictly LINEAR without mipmaps!)
      if (!binaryAtlasCanvas && doc) {
        binaryAtlasCanvas = createBinaryBusAtlas(doc, 1024);
      }
      binaryTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, binaryTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (binaryAtlasCanvas) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, binaryAtlasCanvas);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 128, 255]));
      }

      const loc = (n) => gl.getUniformLocation(prog, n);
      uLoc = {
        resolution: loc('u_resolution'),
        motion: loc('u_motion[0]'),
        ambient: loc('u_ambient'),
        spotStrength: loc('u_spotStrength'),
        isLight: loc('u_isLight'),
        colCorner: loc('u_colCorner'),
        colMid: loc('u_colMid'),
        colSpot: loc('u_colSpot'),
        colCausticA: loc('u_colCausticA'),
        colCausticB: loc('u_colCausticB'),
        colRipple: loc('u_colRipple'),
        colSpark: loc('u_colSpark'),
        colTextA: loc('u_colTextA'),
        colTextB: loc('u_colTextB'),
        colStardust: loc('u_colStardust'),
        colBinBaseB: loc('u_colBinBaseB'),
        colBinCometB: loc('u_colBinCometB'),
        colBinBaseA: loc('u_colBinBaseA'),
        colBinCometA: loc('u_colBinCometA'),
        binParams: loc('u_binParams'),
        gains: loc('u_gains'),
        ecoParams: loc('u_ecoParams'),
        textTex: loc('u_textTex'),
        binaryTex: loc('u_binaryTex'),
        ripples: loc('u_ripples[0]') || loc('u_ripples'),
      };
      lastUploadedPaletteKey = '';
      glStaticStateBound = false;
      return true;
    }

    const onContextLost = (ev) => {
      if (ev && isFn(ev.preventDefault)) ev.preventDefault();
      contextLost = true;
      contextLostCount += 1;
      cleanupGlResources(false);
      if (onContextLostCb) safeTry(() => onContextLostCb({ count: contextLostCount, mode }));
    };

    const onContextRestored = () => {
      if (disposed) return;
      contextLost = false;
      if (initGlPipeline()) {
        if (onContextRestoredCb) safeTry(() => onContextRestoredCb({ count: contextLostCount, mode }));
      }
    };

    if (!prefer2D && isFn(canvas.getContext)) {
      const gl2 = safeTry(() => canvas.getContext('webgl2', glCtxOpts));
      if (gl2) {
        gl = gl2;
        mode = 'webgl2';
      } else {
        const gl1 = safeTry(() => canvas.getContext('webgl', glCtxOpts))
          || safeTry(() => canvas.getContext('experimental-webgl', glCtxOpts));
        if (gl1) {
          gl = gl1;
          mode = 'webgl';
        }
      }
    }

    if (gl) {
      if (!initGlPipeline()) {
        cleanupGlResources(false);
        gl = null;
        mode = 'none';
      } else if (isFn(canvas.addEventListener)) {
        canvas.addEventListener('webglcontextlost', onContextLost, false);
        canvas.addEventListener('webglcontextrestored', onContextRestored, false);
      }
    }

    if (!gl && isFn(canvas.getContext)) {
      ctx2d = safeTry(() => canvas.getContext('2d', { alpha: false })) || safeTry(() => canvas.getContext('2d'));
      if (ctx2d) mode = '2d';
    }

    function applyBackingSize() {
      if (mode === 'none') return;
      const bw = max(1, round(cssW * dpr));
      const bh = max(1, round(cssH * dpr));
      safeTry(() => {
        if (canvas.width !== bw) canvas.width = bw;
        if (canvas.height !== bh) canvas.height = bh;
      });
      if (canvas.style) {
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;
      }
    }
    applyBackingSize();

    function rgbCss(rgb, a = 1) {
      return `rgba(${round(rgb[0] * 255)}, ${round(rgb[1] * 255)}, ${round(rgb[2] * 255)}, ${clamp(a, 0, 1).toFixed(3)})`;
    }

    // Graceful Canvas2D Fallback: Full 4-layer pure optical water parity (upright binary, full BSOD,
    // non-overlapping rounded-pebble Voronoi dual caustic web, broken hairline ripples & sparse water stardust)
    function drawCanvas2D(pal, state, animMs, counts, causticScale) {
      if (!ctx2d) return;
      const w = max(1, canvas.width);
      const h = max(1, canvas.height);
      const aspect = w / h;
      const amb = clamp(Number(state.ambientIntensity ?? 1), 0, 1);
      const spotOn = state.homeGlow !== false ? 1 : 0.45;
      const tSec = animMs * 0.001;
      const ph = (animMs % WAVE_LOOP_MS) * (TAU / WAVE_LOOP_MS);
      const worldToPxX = (wx) => (0.5 + wx / (aspect * 2.45)) * w;
      const worldToPxY = (wy) => (0.5 - wy / (2.45 * PERSPECTIVE_Y)) * h;
      const unitPx = h / 2.45;

      ctx2d.save();
      ctx2d.setTransform(1, 0, 0, 1, 0, 0);

      if (isFn(ctx2d.createRadialGradient)) {
        const rg = ctx2d.createRadialGradient(w * 0.52, h * 0.53, min(w, h) * 0.05, w * 0.50, h * 0.50, max(w, h) * 0.72);
        rg.addColorStop(0, rgbCss(pal.spot, 1));
        rg.addColorStop(0.55, rgbCss(pal.mid, 1));
        rg.addColorStop(1, rgbCss(pal.corner, 1));
        ctx2d.fillStyle = rg;
      } else {
        ctx2d.fillStyle = pal.cssBg;
      }
      ctx2d.fillRect(0, 0, w, h);

      if (amb > 0.001) {
        // 1) Continuous Edge-to-Edge Upright Submerged Binary Rivers
        if (doc && isFn(ctx2d.drawImage)) {
          const binKey = `${lastThemeKey}|2d`;
          if (!binary2DCanvas || binary2DKey !== binKey) {
            if (binary2DCanvas) {
              safeTry(() => {
                binary2DCanvas.width = 0;
                binary2DCanvas.height = 0;
              });
            }
            binary2DCanvas = createBinaryBus2DTile(
              doc,
              rgbCss(pal.binBaseA, 0.90),
              rgbCss(pal.binCometA, 0.52),
              rgbCss(pal.binBaseA, 0.30),
              1024
            );
            binary2DKey = binKey;
          }
          if (binary2DCanvas) {
            const tileSpanA = max(360, h * 0.72);
            const tileSpanB = max(210, h * 0.40);
            ctx2d.save();
            ctx2d.globalAlpha = pal.binGainB * amb * 0.90;
            ctx2d.translate(w * 0.5, h * 0.5);
            ctx2d.rotate(-0.2269);
            const offB = ((tSec * 22) % tileSpanB + tileSpanB) % tileSpanB;
            for (let gx = -4; gx <= 4; gx += 1) {
              for (let gy = -4; gy <= 4; gy += 1) {
                ctx2d.drawImage(binary2DCanvas, gx * tileSpanB + offB, gy * tileSpanB, tileSpanB, tileSpanB);
              }
            }
            ctx2d.restore();

            ctx2d.save();
            ctx2d.globalAlpha = pal.binGainA * amb * 0.85;
            ctx2d.translate(w * 0.5, h * 0.5);
            ctx2d.rotate(-0.3840);
            const offA = ((tSec * 42) % tileSpanA + tileSpanA) % tileSpanA;
            for (let gx = -3; gx <= 3; gx += 1) {
              for (let gy = -3; gy <= 3; gy += 1) {
                ctx2d.drawImage(binary2DCanvas, gx * tileSpanA + offA, gy * tileSpanA, tileSpanA, tileSpanA);
              }
            }
            const streakSpan = max(w, h) * 1.4;
            for (let c = 0; c < 3; c += 1) {
              const frac = ((tSec * (0.24 + c * 0.07) + c * 0.37) % 1 + 1) % 1;
              const cx = (frac - 0.5) * streakSpan;
              const cy = (c - 1) * (h * 0.24) + sin(ph + c * 2.1) * 12;
              const bandW = tileSpanA * 0.65;
              const bandH = max(12, h * 0.038);
              if (isFn(ctx2d.createLinearGradient)) {
                const lg = ctx2d.createLinearGradient(cx - bandW, cy, cx + bandW * 0.16, cy);
                lg.addColorStop(0, rgbCss(pal.binCometA, 0));
                lg.addColorStop(0.76, rgbCss(pal.binCometA, 0.28 * amb));
                lg.addColorStop(0.92, rgbCss(pal.binCometA, 0.48 * amb));
                lg.addColorStop(1, rgbCss(pal.binCometA, 0));
                ctx2d.fillStyle = lg;
              } else {
                ctx2d.fillStyle = rgbCss(pal.binCometA, 0.20 * amb);
              }
              ctx2d.fillRect(cx - bandW, cy - bandH * 0.5, bandW * 1.16, bandH);
            }
            ctx2d.restore();
          }
        }

        // 2) Full-Canvas Airy Diagonal BSOD Display Text (with tight hairline micro-shadow cushion)
        if (doc && isFn(ctx2d.drawImage)) {
          const tintKey = `${lastThemeKey}|bsod2d`;
          if (!tintedTextAtlasCanvas || tintedTextAtlasKey !== tintKey) {
            if (tintedTextAtlasCanvas) {
              safeTry(() => {
                tintedTextAtlasCanvas.width = 0;
                tintedTextAtlasCanvas.height = 0;
              });
            }
            tintedTextAtlasCanvas = createMonospaceTextAtlas(
              doc,
              1024,
              rgbCss(pal.textB, 0.94),
              rgbCss(pal.textA, 0.62),
              { packed2Channel: false, haloFillCss: rgbCss(pal.spot, 0.45) }
            );
            tintedTextAtlasKey = tintKey;
          }
          if (tintedTextAtlasCanvas) {
            ctx2d.save();
            ctx2d.globalAlpha = pal.textGain * amb * 1.22;
            ctx2d.translate(w * 0.5 + sin(ph) * 5, h * 0.5 + cos(ph) * 4);
            ctx2d.rotate(0.5236);
            const span = max(w, h) * 1.25;
            ctx2d.drawImage(tintedTextAtlasCanvas, -span * 0.5, -span * 0.5, span, span);
            ctx2d.restore();
          }
        }

        // 3) Single-Layer Rounded-Pebble Voronoi Dual Caustic Web (bright in both dark & light themes!)
        const effCausticGain = pal.causticGain * causticScale;
        if (effCausticGain > 0.001 && isFn(ctx2d.beginPath) && isFn(ctx2d.moveTo)) {
          ctx2d.save();
          const cols = 12;
          const rows = 8;
          const cellW = w / (cols - 2);
          const cellH = h / (rows - 2);
          const ptsX = new Float32Array(cols * rows);
          const ptsY = new Float32Array(cols * rows);
          for (let r = 0; r < rows; r += 1) {
            for (let c = 0; c < cols; c += 1) {
              const idx = r * cols + c;
              const jx = sin(r * 2.13 + c * 3.71) * 0.24 + 0.08 * sin(ph + r * 1.7 + c * 2.3);
              const jy = cos(c * 2.41 - r * 3.19) * 0.24 + 0.08 * cos(ph - c * 1.9 + r * 1.4);
              ptsX[idx] = (c - 0.5 + jx) * cellW;
              ptsY[idx] = (r - 0.5 + jy) * cellH;
            }
          }
          // Dual centroids form seamless non-overlapping organic rounded pebble cells
          const vCols = cols - 1;
          const vRows = rows - 1;
          const vx = new Float32Array(vCols * vRows);
          const vy = new Float32Array(vCols * vRows);
          for (let r = 0; r < vRows; r += 1) {
            for (let c = 0; c < vCols; c += 1) {
              const i00 = r * cols + c;
              const i10 = i00 + 1;
              const i01 = i00 + cols;
              const i11 = i01 + 1;
              const vi = r * vCols + c;
              vx[vi] = (ptsX[i00] + ptsX[i10] + ptsX[i01] + ptsX[i11]) * 0.25;
              vy[vi] = (ptsY[i00] + ptsY[i10] + ptsY[i01] + ptsY[i11]) * 0.25;
            }
          }

          const isLight = pal.isLight > 0.5;
          const traceRoundedQuad = (x0, y0, x1, y1, x2, y2, x3, y3) => {
            const m0x = (x0 + x1) * 0.5;
            const m0y = (y0 + y1) * 0.5;
            const m1x = (x1 + x2) * 0.5;
            const m1y = (y1 + y2) * 0.5;
            const m2x = (x2 + x3) * 0.5;
            const m2y = (y2 + y3) * 0.5;
            const m3x = (x3 + x0) * 0.5;
            const m3y = (y3 + y0) * 0.5;
            ctx2d.beginPath();
            ctx2d.moveTo(m0x, m0y);
            if (isFn(ctx2d.quadraticCurveTo)) {
              ctx2d.quadraticCurveTo(x1, y1, m1x, m1y);
              ctx2d.quadraticCurveTo(x2, y2, m2x, m2y);
              ctx2d.quadraticCurveTo(x3, y3, m3x, m3y);
              ctx2d.quadraticCurveTo(x0, y0, m0x, m0y);
            } else {
              ctx2d.lineTo(m1x, m1y);
              ctx2d.lineTo(m2x, m2y);
              ctx2d.lineTo(m3x, m3y);
              ctx2d.closePath();
            }
          };

          ctx2d.lineCap = 'round';
          ctx2d.lineJoin = 'round';
          for (let r = 1; r < vRows; r += 1) {
            for (let c = 1; c < vCols; c += 1) {
              const cx = ptsX[r * cols + c];
              const cy = ptsY[r * cols + c];
              const nx = (cx / w - 0.5) * 1.72;
              const ny = (cy / h - 0.5) * 1.82;
              const vig = clamp(1.12 - hypot(nx, ny), 0, 1);
              if (vig <= 0.05) continue;

              const v0 = (r - 1) * vCols + (c - 1);
              const v1 = (r - 1) * vCols + c;
              const v2 = r * vCols + c;
              const v3 = r * vCols + (c - 1);
              traceRoundedQuad(vx[v0], vy[v0], vx[v1], vy[v1], vx[v2], vy[v2], vx[v3], vy[v3]);

              const env = vig * vig * effCausticGain * amb * spotOn;
              // Pass 1: Delicate sheer caustic vein (synchronized with WebGL v6.1 softness)
              ctx2d.lineWidth = max(1.8, 3.0 * dpr);
              ctx2d.strokeStyle = rgbCss(pal.causticA, env * (isLight ? 0.34 : 0.36));
              ctx2d.stroke();
              // Pass 2: Fine optical core filament
              ctx2d.lineWidth = max(0.75, 1.15 * dpr);
              ctx2d.strokeStyle = rgbCss(pal.causticB, env * (isLight ? 0.26 : 0.58));
              ctx2d.stroke();
            }
          }
          ctx2d.restore();
        }

        // 4) Broken-Arc Hairline Concentric Ripples
        if (isFn(ctx2d.beginPath) && isFn(ctx2d.arc)) {
          ctx2d.save();
          ctx2d.lineWidth = max(0.8, 1.1 * dpr);
          for (let i = 0; i < MAX_RIPPLES; i += 1) {
            const rp = eco.ripples[i];
            if (rp.strength <= 0.001 || rp.age > 6.4) continue;
            const rx = worldToPxX(rp.x);
            const ry = worldToPxY(rp.y);
            const ageFade = clamp(rp.age / 0.22, 0, 1) * clamp((6.4 - rp.age) / 5.0, 0, 1);
            for (let k = 0; k < 2; k += 1) {
              const ringR = (rp.age * 0.32 - k * 0.14) * unitPx;
              if (ringR <= 10) continue;
              const alpha = ageFade * rp.strength * (1 - k * 0.35) * pal.rippleGain * amb * 0.52;
              if (alpha <= 0.01) continue;
              ctx2d.strokeStyle = rgbCss(pal.ripple, alpha);
              for (let a = 0; a < 3; a += 1) {
                const startA = i * 1.4 + a * (TAU / 3) + k * 0.6;
                ctx2d.beginPath();
                if (isFn(ctx2d.ellipse)) ctx2d.ellipse(rx, ry, ringR, ringR / PERSPECTIVE_Y, 0, startA, startA + 1.15);
                else ctx2d.arc(rx, ry, ringR, startA, startA + 1.15);
                ctx2d.stroke();
              }
            }
          }
          ctx2d.restore();
        }

        // 5) Sparse Caustic-Coupled Water Stardust ONLY (zero floating petals)
        if (isFn(ctx2d.beginPath) && isFn(ctx2d.arc)) {
          const driftPhase = (tSec * 0.15 % 1) * TAU;
          const breathPhase = (tSec * 1.15) % TAU;
          for (let s = 0; s < STARDUST_COUNT; s += 1) {
            const ang = (s / STARDUST_COUNT) * TAU + 0.31;
            const ringR = 0.22 + 0.26 * (0.5 + 0.5 * sin(s * 3.7));
            const sx = w * (0.5 + cos(ang) * ringR);
            const drift = 0.04 * (1 - cos(driftPhase - (s % 8) * TAU / 8));
            const sy = h * (0.5 + sin(ang) * ringR - drift);
            const tw = 0.30 + 0.70 * (0.5 + 0.5 * sin(breathPhase + s * 2.3));
            ctx2d.fillStyle = rgbCss(pal.stardust, tw * pal.stardustGain * counts.stardustMul * amb * 0.68);
            ctx2d.beginPath();
            ctx2d.arc(sx, sy, max(1.0, (1.1 + (s % 3) * 0.45) * dpr), 0, TAU);
            ctx2d.fill();
          }
        }
      }

      ctx2d.restore();
    }

    function draw(animMs = 0, state = {}, still = false) {
      if (disposed || contextLost) return false;
      if (canvas.width <= 0 || canvas.height <= 0) applyBackingSize();
      const themeKey = state.theme || lastThemeKey || 'obsidian-dark';
      lastThemeKey = themeKey;
      const pal = resolvePalette(themeKey);
      const perfMode = state.perfMode || 'balanced';
      const counts = perfTierCounts(perfMode);
      const aspect = max(1, cssW) / max(1, cssH);
      const causticScale = state.causticScale !== undefined ? clamp(Number(state.causticScale), 0, 1) : 1.0;

      const t0 = typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now();
      activeRipplesCount = eco.step(animMs, aspect, Boolean(still));

      if (gl && prog && uLoc) {
        const bw = max(1, canvas.width);
        const bh = max(1, canvas.height);
        gl.viewport(0, 0, bw, bh);
        if (!glStaticStateBound) {
          gl.useProgram(prog);
          gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
          if (aPosLoc >= 0) {
            gl.enableVertexAttribArray(aPosLoc);
            gl.vertexAttribPointer(aPosLoc, 2, gl.FLOAT, false, 0, 0);
          }
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, textTex);
          gl.uniform1i(uLoc.textTex, 0);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, binaryTex);
          gl.uniform1i(uLoc.binaryTex, 1);
          glStaticStateBound = true;
        }

        const amb = clamp(Number(state.ambientIntensity ?? 1), 0, 1);
        const spotStrength = state.homeGlow !== false ? 1.0 : 0.42;

        gl.uniform2f(uLoc.resolution, bw, bh);
        uploadMotion(gl, uLoc.motion, animMs);
        gl.uniform1f(uLoc.ambient, amb);
        gl.uniform1f(uLoc.spotStrength, spotStrength);

        const palKey = `${themeKey}|${causticScale}`;
        if (lastUploadedPaletteKey !== palKey) {
          lastUploadedPaletteKey = palKey;
          gl.uniform1f(uLoc.isLight, pal.isLight);
          gl.uniform3f(uLoc.colCorner, pal.corner[0], pal.corner[1], pal.corner[2]);
          gl.uniform3f(uLoc.colMid, pal.mid[0], pal.mid[1], pal.mid[2]);
          gl.uniform3f(uLoc.colSpot, pal.spot[0], pal.spot[1], pal.spot[2]);
          gl.uniform3f(uLoc.colCausticA, pal.causticA[0], pal.causticA[1], pal.causticA[2]);
          gl.uniform3f(uLoc.colCausticB, pal.causticB[0], pal.causticB[1], pal.causticB[2]);
          gl.uniform3f(uLoc.colRipple, pal.ripple[0], pal.ripple[1], pal.ripple[2]);
          gl.uniform3f(uLoc.colSpark, pal.spark[0], pal.spark[1], pal.spark[2]);
          gl.uniform3f(uLoc.colTextA, pal.textA[0], pal.textA[1], pal.textA[2]);
          gl.uniform3f(uLoc.colTextB, pal.textB[0], pal.textB[1], pal.textB[2]);
          gl.uniform3f(uLoc.colStardust, pal.stardust[0], pal.stardust[1], pal.stardust[2]);
          gl.uniform3f(uLoc.colBinBaseB, pal.binBaseB[0], pal.binBaseB[1], pal.binBaseB[2]);
          gl.uniform3f(uLoc.colBinCometB, pal.binCometB[0], pal.binCometB[1], pal.binCometB[2]);
          gl.uniform3f(uLoc.colBinBaseA, pal.binBaseA[0], pal.binBaseA[1], pal.binBaseA[2]);
          gl.uniform3f(uLoc.colBinCometA, pal.binCometA[0], pal.binCometA[1], pal.binCometA[2]);
          gl.uniform4f(uLoc.binParams, pal.binGainA, pal.binGainB, pal.binCometGlow, 0);
          gl.uniform4f(uLoc.gains, pal.causticGain * causticScale, pal.textGain, pal.rippleGain, pal.stardustGain);
        }

        // Pack active ripples into front slots so fragment shader early-exits immediately!
        let packedRipples = 0;
        for (let i = 0; i < MAX_RIPPLES; i += 1) {
          const r = eco.ripples[i];
          if (r.strength > 0.001 && r.age >= 0 && r.age <= 7.4) {
            const o = packedRipples * 4;
            uRipplesBuf[o] = r.x;
            uRipplesBuf[o + 1] = r.y;
            uRipplesBuf[o + 2] = r.age;
            uRipplesBuf[o + 3] = r.strength;
            packedRipples += 1;
          }
        }
        gl.uniform4f(uLoc.ecoParams, animMs % WAVE_LOOP_MS, 0, counts.stardustMul, packedRipples);
        if (packedRipples > 0) {
          gl.uniform4fv(uLoc.ripples, uRipplesBuf);
        }

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else if (ctx2d) {
        drawCanvas2D(pal, state, animMs, counts, causticScale);
      } else {
        return false;
      }

      const dtMs = (typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now()) - t0;
      drawCalls += 1;
      lastFrameMs = +dtMs.toFixed(3);
      avgFrameMs = drawCalls === 1 ? lastFrameMs : +(avgFrameMs * 0.92 + lastFrameMs * 0.08).toFixed(3);
      return true;
    }

    function resize(nextCssW, nextCssH, nextDpr) {
      if (disposed) return;
      cssW = max(1, round(Number(nextCssW) || cssW));
      cssH = max(1, round(Number(nextCssH) || cssH));
      if (nextDpr !== undefined) dpr = clamp(Number(nextDpr) || 1, 0.5, 1.5);
      applyBackingSize();
    }

    function releaseBackingStore() {
      if (disposed) return;
      canvas.width = 0;
      canvas.height = 0;
    }

    function spawnRippleAtPx(pxX, pxY, rippleOpts = {}) {
      if (disposed) return false;
      const { wx, wy } = pxToWorld(pxX, pxY);
      return eco.spawnRippleWorld(wx, wy, rippleOpts);
    }

    function spawnRippleNorm(nx, ny, rippleOpts = {}) {
      if (disposed) return false;
      return spawnRippleAtPx(clamp(nx, 0.04, 0.96) * cssW, clamp(ny, 0.04, 0.96) * cssH, rippleOpts);
    }

    function triggerTideSwell(nowMs = 0) {
      return spawnRippleNorm(0.5, 0.52, { strength: 1.05, source: 'tide', nowMs });
    }

    function triggerLiftoffBurst(nx = 0.5, ny = 0.72, nowMs = 0) {
      return spawnRippleNorm(nx, ny, { strength: 0.95, source: 'mascot', nowMs });
    }

    function dispose(loseContext = true) {
      if (disposed) return;
      disposed = true;
      if (isFn(canvas.removeEventListener)) {
        safeTry(() => canvas.removeEventListener('webglcontextlost', onContextLost, false));
        safeTry(() => canvas.removeEventListener('webglcontextrestored', onContextRestored, false));
      }
      cleanupGlResources(Boolean(loseContext));
      gl = null;
      ctx2d = null;
      if (textAtlasCanvas) { safeTry(() => { textAtlasCanvas.width = 0; textAtlasCanvas.height = 0; }); }
      if (binaryAtlasCanvas) { safeTry(() => { binaryAtlasCanvas.width = 0; binaryAtlasCanvas.height = 0; }); }
      if (tintedTextAtlasCanvas) { safeTry(() => { tintedTextAtlasCanvas.width = 0; tintedTextAtlasCanvas.height = 0; }); }
      if (binary2DCanvas) { safeTry(() => { binary2DCanvas.width = 0; binary2DCanvas.height = 0; }); }
      textAtlasCanvas = null;
      binaryAtlasCanvas = null;
      tintedTextAtlasCanvas = null;
      tintedTextAtlasKey = '';
      binary2DCanvas = null;
      binary2DKey = '';
      safeTry(() => {
        canvas.width = 0;
        canvas.height = 0;
      });
    }

    return {
      mode,
      resize,
      draw,
      spawnRippleAtPx,
      spawnRippleNorm,
      triggerTideSwell,
      triggerLiftoffBurst,
      hasInteractiveRipple: () => eco.hasInteractiveRipple(),
      invalidate() {},
      releaseBackingStore,
      getStats: () => ({
        mode,
        disposed,
        contextLost,
        contextLostCount,
        drawCalls,
        lastFrameMs,
        avgFrameMs,
        activeRipples: activeRipplesCount,
        ...eco.counters,
        fishCount: 0,
        dragonflyActive: false,
        cdPadCount: 0,
        lotusFlowerCount: 0,
        origamiBoatActive: false,
        petalCount: 0,
        stardustCount: STARDUST_COUNT,
        width: cssW,
        height: cssH,
        backingWidth: canvas.width || 0,
        backingHeight: canvas.height || 0,
        binaryAtlasSize: binaryAtlasCanvas ? binaryAtlasCanvas.width : (binary2DCanvas ? binary2DCanvas.width : 0),
        hasBinaryTex: Boolean(binaryTex || binary2DCanvas),
        motifAtlasSize: 0,
        hasMotifTex: false,
        dpr,
        theme: lastThemeKey,
      }),
      dispose,
    };
  }

  const api = {
    MAX_RIPPLES,
    STARDUST_COUNT,
    BINARY_BUS_LANES,
    WAVE_LOOP_SEC,
    PERSPECTIVE_Y,
    WAVE_SWELLS,
    POND_TEXT_SNIPPETS,
    PALETTES,
    resolvePalette,
    evalWaterWave,
    createMonospaceTextAtlas,
    createBsodTextAtlas: createMonospaceTextAtlas,
    createBinaryBusAtlas,
    createLotusPondRenderer,
  };

  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  G.__orcaPrismLotusPondBg = api;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__orcaPrismLotusPondBg = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
