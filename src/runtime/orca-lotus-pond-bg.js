// Obsidian Prism — "Lotus Pond" Flowing Water Background Engine (Stage 5: Zero-Clash BSOD & Authentic Motifs)
// Pure zero-dependency WebGL2 / WebGL1 single-pass GLSL ES 1.00 shader + graceful Canvas2D fallback.
// Optical Z-Stacking Order (bottom -> top):
//   1) Oblique-perspective elliptical deep-water pool gradient with restful negative-space corners
//   2) 2-Layer Micro-Fine Deep Submerged Kernel Bitstream Buses (Layer B abyssal micro-matrix + Layer A counter-angled
//      0/1 & 0x...: buses, hardware bus rails, gliding ice-cyan comets, liquid current corridors) optically ducked
//      beneath surface BSOD zones via u_textTex.g pre-baked exclusion halo (zero letter-on-letter overlap!)
//   3) Sparse, airy mid-water C1 Snell-refracted diagonal BSOD display inscriptions (~65-70% open breathing water!)
//   4) Strictly single-layer smooth Voronoi (F1 - Smooth F1) rounded pebble caustic web + vein-only meniscus union
//   5) Organically swell-warped broken-arc hairline concentric ripples + tight silky liquid-ribbon wave-crest shimmer
//   6) Authentic Y2K/Dreamcore peripheral BSOD Lotus Boat motifs:
//      - 2-3 Iridescent Optical CD-ROM Lily Pads (spindle hole, lily notch, micro-grooves, prism wedges, contact halo,
//        with a sculpted porcelain-pink lotus blossom nestled on the hero pad)
//      - 1 Lone Minimalist Folded Porcelain Origami Paper Boat with subtle V-wake & ripple rocking
//      - Sculpted rose-blush drifting lotus petals & O(1) procedural outer-perimeter twilight stardust pinpoints
// Zero dragonfly, zero fish, zero innerHTML writes, 100% clean GL/DOM/timer resource disposal with zero leaks.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : window);
  if (!G) return;

  const M = Math;
  const { sin, cos, sqrt, abs, min, max, floor, ceil, round, hypot, atan2, PI } = M;
  const TAU = PI * 2;

  const MAX_RIPPLES = 8;
  const MAX_CD_PADS = 3;
  const MAX_PETALS = 4;
  const STARDUST_COUNT = 28;
  const WAVE_LOOP_SEC = 8.0; // Calm 8.0s periodic wave rhythm
  const PERSPECTIVE_Y = 1.15; // Gentle oblique overhead pond perspective foreshortening

  // Exact 4-frequency traveling swells (irrational angular spacing, calm organic pond breath)
  const WAVE_SWELLS = Object.freeze([
    Object.freeze({ dx: 0.882948, dy: 0.469472, k: 2.40, cyc: 2.0, amp: 0.0175 }),
    Object.freeze({ dx: 0.615661, dy: -0.788011, k: 3.70, cyc: 3.0, amp: 0.0105 }),
    Object.freeze({ dx: -0.342020, dy: 0.939693, k: 5.40, cyc: 4.0, amp: 0.0052 }),
    Object.freeze({ dx: -0.766044, dy: -0.642788, k: 7.60, cyc: 5.0, amp: 0.0042 }),
  ]);

  // Sparse, iconic BSOD water inscriptions (generous airy breathing space, strictly generic, zero personal info)
  const POND_TEXT_SNIPPETS = Object.freeze([
    '*** STOP: 0x00000050 (0xFD3094C2, 0x00000001)',
    'PAGE_FAULT_IN_NONPAGED_AREA',
    'If quietude continues, let the ripples settle.',
    '*** SPCMDCON.SYS - Address FBFE7617 base at FBFE5000',
    'Checking memory channels across deep sapphire waters...',
  ]);

  // Four refined IDE-grade water personalities calibrated for zero-clash depth & 100% UI legibility
  const PALETTES = Object.freeze({
    // 1) Classic BSOD Electric Cobalt-Ultramarine Night Pond (hero match to BSOD Lotus Boat showreel)
    'obsidian-dark': Object.freeze({
      isLight: 0.0,
      corner: [0.008, 0.014, 0.104],
      mid: [0.016, 0.052, 0.305],
      spot: [0.032, 0.114, 0.495],
      causticA: [0.110, 0.285, 0.785],
      causticB: [0.245, 0.525, 0.990],
      ripple: [0.340, 0.675, 1.000],
      spark: [0.640, 0.875, 1.000],
      textA: [0.420, 0.560, 0.940],
      textB: [0.785, 0.865, 1.000],
      petalTip: [0.975, 0.620, 0.765],
      petalBase: [0.995, 0.935, 0.955],
      cdTint: [0.935, 0.965, 1.000],
      boat: [0.965, 0.980, 1.000],
      boatBounce: [0.175, 0.420, 0.935],
      stardust: [0.760, 0.915, 1.000],
      binBaseB: [0.055, 0.165, 0.810],
      binCometB: [0.130, 0.345, 0.965],
      binBaseA: [0.088, 0.275, 0.915],
      binCometA: [0.365, 0.835, 1.000],
      binGainB: 0.11,
      binGainA: 0.36,
      binCometGlow: 0.14,
      causticGain: 0.56,
      textGain: 0.36,
      rippleGain: 0.34,
      petalAlpha: 0.76,
      stardustGain: 0.78,
      cssBg: '#02051b',
    }),
    // 2) Moonlit Ink-Indigo & Champagne-Pearl Pond
    'warm-dark': Object.freeze({
      isLight: 0.0,
      corner: [0.026, 0.032, 0.064],
      mid: [0.052, 0.068, 0.126],
      spot: [0.088, 0.108, 0.180],
      causticA: [0.335, 0.395, 0.520],
      causticB: [0.785, 0.585, 0.375],
      ripple: [0.855, 0.735, 0.560],
      spark: [0.985, 0.895, 0.715],
      textA: [0.625, 0.595, 0.545],
      textB: [0.905, 0.815, 0.665],
      petalTip: [0.960, 0.695, 0.655],
      petalBase: [0.992, 0.945, 0.895],
      cdTint: [0.965, 0.935, 0.890],
      boat: [0.970, 0.942, 0.895],
      boatBounce: [0.295, 0.355, 0.510],
      stardust: [0.965, 0.895, 0.745],
      binBaseB: [0.110, 0.155, 0.305],
      binCometB: [0.225, 0.315, 0.485],
      binBaseA: [0.235, 0.345, 0.515],
      binCometA: [0.720, 0.865, 0.940],
      binGainB: 0.09,
      binGainA: 0.31,
      binCometGlow: 0.12,
      causticGain: 0.54,
      textGain: 0.34,
      rippleGain: 0.32,
      petalAlpha: 0.72,
      stardustGain: 0.72,
      cssBg: '#07080f',
    }),
    // 3) Sunlit Crystal Azure Porcelain Pool (clean sky-cobalt depth, zero white blowout)
    'crystal-light': Object.freeze({
      isLight: 1.0,
      corner: [0.916, 0.954, 0.992],
      mid: [0.818, 0.904, 0.985],
      spot: [0.735, 0.865, 0.982],
      causticA: [0.180, 0.515, 0.905],
      causticB: [0.995, 1.000, 1.000],
      ripple: [0.175, 0.485, 0.865],
      spark: [1.000, 1.000, 1.000],
      textA: [0.265, 0.455, 0.755],
      textB: [0.145, 0.345, 0.675],
      petalTip: [0.950, 0.575, 0.735],
      petalBase: [1.000, 0.962, 0.978],
      cdTint: [0.935, 0.968, 1.000],
      boat: [0.988, 0.994, 1.000],
      boatBounce: [0.315, 0.545, 0.855],
      stardust: [0.285, 0.635, 0.945],
      binBaseB: [0.505, 0.680, 0.920],
      binCometB: [0.305, 0.580, 0.905],
      binBaseA: [0.220, 0.505, 0.865],
      binCometA: [0.050, 0.625, 0.860],
      binGainB: 0.08,
      binGainA: 0.25,
      binCometGlow: 0.10,
      causticGain: 0.90,
      textGain: 0.34,
      rippleGain: 0.38,
      petalAlpha: 0.80,
      stardustGain: 0.58,
      cssBg: '#ebf4fd',
    }),
    // 4) Morning Mist Celadon Porcelain Pool (warm rice-paper edges + jade-slate clarity)
    'alabaster-light': Object.freeze({
      isLight: 1.0,
      corner: [0.952, 0.942, 0.908],
      mid: [0.858, 0.916, 0.880],
      spot: [0.785, 0.884, 0.842],
      causticA: [0.195, 0.530, 0.468],
      causticB: [1.000, 0.992, 0.952],
      ripple: [0.185, 0.495, 0.440],
      spark: [1.000, 0.992, 0.955],
      textA: [0.290, 0.455, 0.405],
      textB: [0.185, 0.375, 0.325],
      petalTip: [0.940, 0.610, 0.675],
      petalBase: [0.998, 0.966, 0.946],
      cdTint: [0.955, 0.970, 0.948],
      boat: [0.992, 0.986, 0.960],
      boatBounce: [0.385, 0.565, 0.525],
      stardust: [0.320, 0.625, 0.565],
      binBaseB: [0.550, 0.690, 0.655],
      binCometB: [0.355, 0.580, 0.540],
      binBaseA: [0.255, 0.510, 0.470],
      binCometA: [0.095, 0.600, 0.560],
      binGainB: 0.08,
      binGainA: 0.23,
      binCometGlow: 0.09,
      causticGain: 0.88,
      textGain: 0.33,
      rippleGain: 0.37,
      petalAlpha: 0.78,
      stardustGain: 0.54,
      cssBg: '#f4f1e9',
    }),
  });

  const clamp = (v, lo, hi) => max(lo, min(hi, v));
  const isFn = (v) => typeof v === 'function';
  const safeTry = (fn) => { try { return fn(); } catch { return undefined; } };

  function resolvePalette(themeKey) {
    return Object.prototype.hasOwnProperty.call(PALETTES, themeKey) ? PALETTES[themeKey] : PALETTES['obsidian-dark'];
  }

  // Analytical evaluation of the shared 4-swell water field (height, gradient, orbital drift)
  function evalWaterWave(wx, wy, phase) {
    let z = 0;
    let dzdx = 0;
    let dzdy = 0;
    let orbx = 0;
    let orby = 0;
    for (let i = 0; i < WAVE_SWELLS.length; i += 1) {
      const w = WAVE_SWELLS[i];
      const arg = w.k * (w.dx * wx + w.dy * wy) - w.cyc * phase;
      const s = sin(arg);
      const c = cos(arg);
      z += w.amp * s;
      const sm = w.amp * w.k;
      dzdx += sm * w.dx * c;
      dzdy += sm * w.dy * c;
      orbx += w.amp * w.dx * c;
      orby += w.amp * w.dy * c;
    }
    return { z, dzdx, dzdy, orbx, orby };
  }

  function seededRand(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  const BINARY_HEX_PREFIXES = Object.freeze([
    '0xF8A0:', '0x00C4:', '0x7FFE:', '0xBFE6:',
    '0xFD30:', '0x0050:', '0x804D:', '0xC000:',
  ]);

  const BINARY_BUS_LANES = 32;

  // Deterministic 32-lane kernel bitstream bus layout (4 asymmetric bus groups separated by blank corridors)
  function buildBinaryBusLayout() {
    const rand = seededRand(20260503);
    const blankSet = new Set([7, 14, 23, 31]);
    const groupStartSet = new Set([0, 8, 15, 24]);
    const groupEndSet = new Set([6, 13, 22, 30]);
    const dashedMidSet = new Set([4, 11, 19, 28]);
    const prefixLaneMap = {
      0: 0, 4: 1, 8: 2, 11: 3, 15: 4, 19: 5, 24: 6, 28: 7,
    };

    const lanes = [];
    for (let i = 0; i < BINARY_BUS_LANES; i += 1) {
      const rawPhase = ((i * 0.61803398875 + rand() * 0.37) % 1 + 1) % 1;
      const phaseByte = clamp(round(16 + rawPhase * 224), 16, 240);
      const isBlank = blankSet.has(i);
      let text = '';
      let indentChars = 0;
      let maxChars = 76;

      if (!isBlank) {
        const hasPrefix = Object.prototype.hasOwnProperty.call(prefixLaneMap, i);
        const parts = [];
        if (hasPrefix) {
          parts.push(BINARY_HEX_PREFIXES[prefixLaneMap[i]]);
        } else if (rand() < 0.24) {
          indentChars = 6 + floor(rand() * 18);
        }
        if (!hasPrefix && rand() < 0.20) {
          maxChars = 44 + floor(rand() * 18);
        }
        let len = indentChars + (parts.length ? parts[0].length + 1 : 0);
        const wordLengths = [8, 12, 16, 16, 8, 12];
        while (len < maxChars) {
          const wLen = wordLengths[floor(rand() * wordLengths.length)];
          if (len + wLen > maxChars + 2) break;
          let word = '';
          for (let b = 0; b < wLen; b += 1) {
            word += rand() < 0.51 ? '1' : '0';
          }
          parts.push(word);
          len += wLen + 1;
        }
        text = parts.join(' ');
      }

      lanes.push({
        index: i,
        phaseByte,
        isBlank,
        topRail: groupStartSet.has(i),
        bottomRail: groupEndSet.has(i),
        dashedRail: dashedMidSet.has(i),
        indentChars,
        text,
      });
    }
    return lanes;
  }

  // Procedural 3-channel Power-Of-Two (1024x1024) micro-fine kernel bitstream bus atlas:
  //   R = crisp 0/1 & 0x...: monospace bitstream typography
  //   G = delicate horizontal hardware bus-channel border rails & dashed mid-lane dividers
  //   B = flat per-lane deterministic phase ID across the entire lane height (strict >=4px R=0,G=0 gutter!)
  function createBinaryBusAtlas(doc, size = 1024) {
    const out = doc.createElement('canvas');
    out.width = size;
    out.height = size;
    const outCtx = safeTry(() => out.getContext('2d'));
    if (!outCtx) return out;

    const lanes = buildBinaryBusLayout();
    const laneH = size / BINARY_BUS_LANES;
    const scale = size / 1024;
    const fontPx = max(11, round(19 * scale));
    const charW = fontPx * 0.602;
    const padX = round(10 * scale);
    const railInset = max(4, round(4 * scale));

    const drawTextLayer = (ctx, color) => {
      ctx.clearRect(0, 0, size, size);
      ctx.font = `600 ${fontPx}px "Consolas", "Cascadia Mono", "Courier New", Courier, monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = color;
      for (let i = 0; i < lanes.length; i += 1) {
        const ln = lanes[i];
        if (ln.isBlank || !ln.text) continue;
        const cy = round((i + 0.52) * laneH);
        const x = round(padX + ln.indentChars * charW);
        ctx.fillText(ln.text, x, cy, max(32, size - x - padX));
      }
    };

    const drawRailLayer = (ctx, solidColor, dashedColor) => {
      ctx.clearRect(0, 0, size, size);
      ctx.lineWidth = max(1.3, 1.85 * scale);
      for (let i = 0; i < lanes.length; i += 1) {
        const ln = lanes[i];
        const yTop = round(i * laneH) + railInset + 0.5;
        const yBot = round((i + 1) * laneH) - railInset - 0.5;
        if (ln.topRail) {
          if (isFn(ctx.setLineDash)) ctx.setLineDash([]);
          ctx.strokeStyle = solidColor;
          ctx.beginPath();
          ctx.moveTo(0, yTop);
          ctx.lineTo(size, yTop);
          ctx.stroke();
        }
        if (ln.bottomRail) {
          if (isFn(ctx.setLineDash)) ctx.setLineDash([]);
          ctx.strokeStyle = solidColor;
          ctx.beginPath();
          ctx.moveTo(0, yBot);
          ctx.lineTo(size, yBot);
          ctx.stroke();
        }
        if (ln.dashedRail) {
          if (isFn(ctx.setLineDash)) ctx.setLineDash([round(14 * scale), round(12 * scale)]);
          ctx.strokeStyle = dashedColor;
          ctx.beginPath();
          ctx.moveTo(0, yTop);
          ctx.lineTo(size, yTop);
          ctx.stroke();
          if (isFn(ctx.setLineDash)) ctx.setLineDash([]);
        }
      }
    };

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
      drawTextLayer(rCtx, '#FFFFFF');
      drawRailLayer(gCtx, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0.52)');
      const rPx = rCtx.getImageData(0, 0, size, size).data;
      const gPx = gCtx.getImageData(0, 0, size, size).data;
      const packed = outCtx.createImageData(size, size);
      const dst = packed.data;

      for (let y = 0; y < size; y += 1) {
        const laneIdx = min(BINARY_BUS_LANES - 1, floor(y / laneH));
        const bVal = lanes[laneIdx].phaseByte;
        const rowOff = y * size * 4;
        for (let x = 0; x < size; x += 1) {
          const o = rowOff + x * 4;
          dst[o] = rPx[o + 3];
          dst[o + 1] = gPx[o + 3];
          dst[o + 2] = bVal;
          dst[o + 3] = 255;
        }
      }
      outCtx.putImageData(packed, 0, 0);
      safeTry(() => { rCanvas.width = 0; rCanvas.height = 0; });
      safeTry(() => { gCanvas.width = 0; gCanvas.height = 0; });
      return out;
    }

    for (let i = 0; i < lanes.length; i += 1) {
      outCtx.fillStyle = `rgb(0,0,${lanes[i].phaseByte})`;
      outCtx.fillRect(0, round(i * laneH), size, ceil(laneH));
    }
    drawRailLayer(outCtx, '#00FF80', 'rgba(0,180,128,0.55)');
    drawTextLayer(outCtx, '#FF0080');
    safeTry(() => { rCanvas.width = 0; rCanvas.height = 0; });
    safeTry(() => { gCanvas.width = 0; gCanvas.height = 0; });
    return out;
  }

  // Themed 2D micro-fine binary bus tile for Canvas2D fallback (zero external assets, cached per theme)
  function createBinaryBus2DTile(doc, textCss, railCss, dashedCss, size = 512) {
    const canvas = doc.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = safeTry(() => canvas.getContext('2d'));
    if (!ctx) return canvas;
    ctx.clearRect(0, 0, size, size);
    const lanes = buildBinaryBusLayout();
    const laneH = size / BINARY_BUS_LANES;
    const scale = size / 1024;
    const fontPx = max(8, round(18 * scale));
    const charW = fontPx * 0.602;
    const padX = round(10 * scale);
    const railInset = max(2, round(4 * scale));

    ctx.lineWidth = max(0.8, 1.3 * scale);
    for (let i = 0; i < lanes.length; i += 1) {
      const ln = lanes[i];
      const yTop = round(i * laneH) + railInset + 0.5;
      const yBot = round((i + 1) * laneH) - railInset - 0.5;
      if (ln.topRail || ln.bottomRail) {
        if (isFn(ctx.setLineDash)) ctx.setLineDash([]);
        ctx.strokeStyle = railCss;
        ctx.beginPath();
        if (ln.topRail) { ctx.moveTo(0, yTop); ctx.lineTo(size, yTop); }
        if (ln.bottomRail) { ctx.moveTo(0, yBot); ctx.lineTo(size, yBot); }
        ctx.stroke();
      }
      if (ln.dashedRail) {
        if (isFn(ctx.setLineDash)) ctx.setLineDash([round(14 * scale), round(12 * scale)]);
        ctx.strokeStyle = dashedCss;
        ctx.beginPath();
        ctx.moveTo(0, yTop);
        ctx.lineTo(size, yTop);
        ctx.stroke();
        if (isFn(ctx.setLineDash)) ctx.setLineDash([]);
      }
    }

    ctx.font = `600 ${fontPx}px "Consolas", "Cascadia Mono", "Courier New", Courier, monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = textCss;
    for (let i = 0; i < lanes.length; i += 1) {
      const ln = lanes[i];
      if (ln.isBlank || !ln.text) continue;
      const cy = round((i + 0.52) * laneH);
      const x = round(padX + ln.indentChars * charW);
      ctx.fillText(ln.text, x, cy, max(24, size - x - padX));
    }
    return canvas;
  }

  // Sparse iconic BSOD inscription layout (~68% open breathing water, leading >= 2.45x, 2 airy ribbons)
  const SPARSE_BSOD_RIBBONS = Object.freeze([
    // Ribbon 1 (upper airy trio — sweeps gracefully above center chat & upper-right CD lily pad)
    Object.freeze({ text: POND_TEXT_SNIPPETS[0], xNorm: 0.075, yNorm: 0.145 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[1], xNorm: 0.140, yNorm: 0.222 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[2], xNorm: 0.095, yNorm: 0.298 }),
    // ~46% open water corridor (0.31 .. 0.77) where micro-fine deep binary rivers, comets & peripheral motifs breathe!
    // Ribbon 2 (lower staggered pair — sweeps gracefully below hero lower-left CD lotus pad)
    Object.freeze({ text: POND_TEXT_SNIPPETS[3], xNorm: 0.155, yNorm: 0.780 }),
    Object.freeze({ text: POND_TEXT_SNIPPETS[4], xNorm: 0.215, yNorm: 0.858 }),
  ]);

  function drawRoundedCapsule(ctx, x, y, w, h, r) {
    const rad = min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    if (isFn(ctx.quadraticCurveTo)) {
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
    } else {
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Generate POT 1024x1024 2-channel BSOD display text atlas:
  //   R = crisp sparse display BSOD glyphs (3.5-4.0x larger than deep binary!)
  //   G = wide soft optical anti-clash exclusion zone halo (ducks deep binary to 1.5% strictly beneath BSOD zones!)
  // Pass opts.packed2Channel = false to render a transparent-background tinted glyph canvas for Canvas2D fallback.
  function createMonospaceTextAtlas(doc, size = 1024, fillColor = '#FFFFFF', strokeColor = 'rgba(255, 255, 255, 0.72)', opts = {}) {
    const packed2Channel = opts.packed2Channel !== false;
    const out = doc.createElement('canvas');
    out.width = size;
    out.height = size;
    const outCtx = safeTry(() => out.getContext('2d'));
    if (!outCtx) return out;

    const scale = size / 1024;
    const fontPx = max(16, round(30 * scale));
    const charW = fontPx * 0.604;

    const paintGlyphs = (ctx, fill, stroke, clearFirst = false) => {
      if (clearFirst) ctx.clearRect(0, 0, size, size);
      ctx.font = `500 ${fontPx}px "Courier New", Courier, Consolas, "Cascadia Mono", monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = max(0.5, 0.85 * scale);
      for (let i = 0; i < SPARSE_BSOD_RIBBONS.length; i += 1) {
        const line = SPARSE_BSOD_RIBBONS[i];
        const x = round(line.xNorm * size);
        const y = round(line.yNorm * size);
        ctx.fillText(line.text, x, y, max(64, size - x - round(24 * scale)));
        if (isFn(ctx.strokeText)) {
          ctx.strokeText(line.text, x, y, max(64, size - x - round(24 * scale)));
        }
      }
    };

    const paintExclusionHalo = (ctx, haloColorCss) => {
      ctx.clearRect(0, 0, size, size);
      // 6 nested expanding soft-alpha capsules produce a wide velvety open-water moat around every BSOD line
      const rings = [
        { padX: 64, padY: 42, alpha: 0.12 },
        { padX: 48, padY: 34, alpha: 0.20 },
        { padX: 34, padY: 26, alpha: 0.30 },
        { padX: 22, padY: 20, alpha: 0.45 },
        { padX: 12, padY: 15, alpha: 0.76 },
        { padX: 6, padY: 11, alpha: 0.96 },
      ];
      for (let i = 0; i < SPARSE_BSOD_RIBBONS.length; i += 1) {
        const line = SPARSE_BSOD_RIBBONS[i];
        const x = line.xNorm * size;
        const y = line.yNorm * size;
        const textW = min(size - x - 20 * scale, line.text.length * charW);
        for (let k = 0; k < rings.length; k += 1) {
          const rg = rings[k];
          const px = rg.padX * scale;
          const py = rg.padY * scale;
          ctx.save();
          ctx.globalAlpha = rg.alpha;
          ctx.fillStyle = haloColorCss;
          drawRoundedCapsule(ctx, x - px, y - py, textW + px * 2, py * 2, py);
          ctx.restore();
        }
      }
    };

    if (!packed2Channel) {
      if (opts.haloFillCss) {
        paintExclusionHalo(outCtx, opts.haloFillCss);
      } else {
        outCtx.clearRect(0, 0, size, size);
      }
      paintGlyphs(outCtx, fillColor, strokeColor);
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
      paintExclusionHalo(gCtx, '#FFFFFF');
      const rPx = rCtx.getImageData(0, 0, size, size).data;
      const gPx = gCtx.getImageData(0, 0, size, size).data;
      const packed = outCtx.createImageData(size, size);
      const dst = packed.data;
      for (let o = 0; o < dst.length; o += 4) {
        const gGlyph = rPx[o + 3];
        const gZone = gPx[o + 3];
        dst[o] = gGlyph;      // R: crisp BSOD display glyphs
        dst[o + 1] = gZone;   // G: wide soft anti-clash exclusion halo
        dst[o + 2] = gGlyph;  // B: glyph mirror
        dst[o + 3] = 255;     // A: opaque for clean mipmap filtering
      }
      outCtx.putImageData(packed, 0, 0);
      safeTry(() => { rCanvas.width = 0; rCanvas.height = 0; });
      safeTry(() => { gCanvas.width = 0; gCanvas.height = 0; });
      return out;
    }

    // Minimal mock 2D fallback without ImageData
    paintExclusionHalo(outCtx, '#00FF00');
    paintGlyphs(outCtx, '#FF0000', '#FF0000');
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

  const FRAG_SHADER_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_time;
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
uniform vec3 u_colPetalTip;
uniform vec3 u_colPetalBase;
uniform vec3 u_colCdTint;
uniform vec3 u_colBoat;
uniform vec3 u_colBoatBounce;
uniform vec3 u_colStardust;
uniform vec3 u_colBinBaseB;
uniform vec3 u_colBinCometB;
uniform vec3 u_colBinBaseA;
uniform vec3 u_colBinCometA;
uniform vec4 u_binParams;    // x: layerAGain, y: layerBGain, z: cometGlowGain, w: reserved
uniform vec4 u_gains;        // x: causticGain, y: textGain, z: rippleGain, w: stardustGain
uniform vec4 u_ecoParams;    // x: petalAlpha, y: cdCount, z: petalCount, w: boatActive

uniform sampler2D u_textTex;
uniform sampler2D u_binaryTex;
uniform vec4 u_ripples[${MAX_RIPPLES}]; // xy: pond world center, z: age sec, w: strength (>0 active)
uniform vec4 u_cdPads[${MAX_CD_PADS}];  // xy: pond world center, z: radius, w: lily notch angle rad
uniform vec4 u_cdMeta[${MAX_CD_PADS}];  // x: diffractPhase, y: hasLotus (>0.5), z: rockTilt, w: pulsePhase
uniform vec4 u_boat;                    // xy: pond world pos, z: heading rad, w: scale
uniform vec4 u_boatMeta;                // x: rockTilt, y: wakeStrength, z: bob, w: active
uniform vec4 u_petals[${MAX_PETALS}];   // xy: pond world pos, z: yaw rad, w: scale

const float PI_VAL = 3.14159265;
const float TAU_VAL = 6.28318530;
const float PERSP_Y = ${PERSPECTIVE_Y.toFixed(2)};

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2(vec2 p) {
  float v = 0.0;
  v += 0.65 * vnoise(p);
  v += 0.35 * vnoise(p * 2.03 + vec2(17.1, 31.7));
  return v;
}

// Strictly single-layer smooth Voronoi (F1 - Smooth F1) via order-independent exp-smin
float voronoiCausticDiff(vec2 x, float phase) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float dMin = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 h = hash22(n + g);
      vec2 anim = 0.085 * vec2(
        sin(phase + h.x * TAU_VAL),
        cos(phase + h.y * TAU_VAL)
      );
      vec2 o = 0.5 + (h - 0.5) * 0.88 + anim;
      vec2 r = g + o - f;
      float d = length(r);
      if (d < dMin) dMin = d;
    }
  }
  float k = 11.4;
  float sumExp = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 h = hash22(n + g);
      vec2 anim = 0.085 * vec2(
        sin(phase + h.x * TAU_VAL),
        cos(phase + h.y * TAU_VAL)
      );
      vec2 o = 0.5 + (h - 0.5) * 0.88 + anim;
      vec2 r = g + o - f;
      float d = length(r);
      sumExp += exp(-k * (d - dMin));
    }
  }
  return log(max(1.0, sumExp)) / k;
}

// Sculpted floating rose-blush lotus petal SDF returning vec4(mask, tipT, cuppingShade, rimGlow)
vec4 evalPetalSculpted(vec2 p, vec4 petalData, vec2 waveSlope) {
  vec2 d = p - petalData.xy;
  float sc = petalData.w;
  float maxR = sc * 1.8;
  if (dot(d, d) > maxR * maxR) return vec4(0.0);

  float ca = cos(-petalData.z);
  float sa = sin(-petalData.z);
  vec2 lp = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca) / max(0.001, sc);
  if (lp.x < -0.68 || lp.x > 0.72 || abs(lp.y) > 0.52) return vec4(0.0);

  float t = clamp((lp.x + 0.54) / 1.12, 0.0, 1.0);
  float archY = 0.035 * sin(t * PI_VAL) * (lp.x + 0.1);
  float ly = lp.y - archY;
  float halfW = 0.34 * sin(pow(max(1e-4, t), 0.68) * PI_VAL) * (1.0 - 0.14 * t);
  float edgeDist = halfW - abs(ly);

  float mask = smoothstep(-0.030, 0.026, edgeDist) *
               smoothstep(-0.58, -0.46, lp.x) *
               smoothstep(0.64, 0.50, lp.x);
  if (mask <= 0.001) return vec4(0.0);

  float crossU = clamp(abs(ly) / max(0.02, halfW), 0.0, 1.0);
  float vein = exp(-crossU * crossU * 26.0) * 0.16 * sin(t * PI_VAL);
  float tiltLight = clamp(0.5 + dot(vec2(lp.x, ly), waveSlope * 3.5 + vec2(0.35, 0.45)), 0.0, 1.0);
  float cupping = mix(0.84, 1.06, crossU * 0.55 + tiltLight * 0.45) - vein;
  float rimGlow = smoothstep(0.68, 0.98, crossU) * smoothstep(0.08, 0.92, t);
  return vec4(mask, t, cupping, rimGlow);
}

// Smooth asymmetric comet data-packet pulse gliding forward (+U) along each independent bus lane
float evalCometPulse(float busU, float lanePhase, float tSec, float freq, float speed, float phMult, float tailPow) {
  float p = fract(busU * freq - tSec * speed + lanePhase * phMult);
  float tailBase = clamp((p - 0.10) / 0.78, 0.0, 1.0);
  float tail = pow(max(1e-4, tailBase), tailPow) * smoothstep(0.10, 0.125, p);
  float head = smoothstep(0.99, 0.88, p);
  return tail * head;
}

// Evaluate one deep submerged micro-fine kernel bitstream bus layer: returns vec2(combinedMask, packetCrest)
vec2 evalKernelBusLayer(
  vec2 pWorld,
  vec2 waveWarp,
  float tSec,
  float parallaxScale,
  vec2 rotCS,
  float uvScale,
  vec2 flowVel,
  float pkt1Freq,
  float pkt1Speed,
  float pkt2Freq,
  float pkt2Speed,
  float steadyFloor,
  float railGain
) {
  vec2 pDeep = pWorld * (1.0 + parallaxScale) + vec2(0.0, -parallaxScale * 0.28);
  vec2 busRot = vec2(
    pDeep.x * rotCS.x + pDeep.y * rotCS.y,
    pDeep.x * rotCS.y - pDeep.y * rotCS.x
  ) * uvScale;

  vec2 uvSample = busRot + flowVel * tSec + waveWarp;
  vec3 busTex = texture2D(u_binaryTex, uvSample).rgb;
  float glyph = smoothstep(0.10, 0.88, busTex.r);
  float rail = busTex.g;
  float lanePh = busTex.b;

  float p1 = evalCometPulse(busRot.x, lanePh, tSec, pkt1Freq, pkt1Speed, 5.37, 2.3);
  float p2 = evalCometPulse(busRot.x, lanePh, tSec, pkt2Freq, pkt2Speed, 11.13, 3.1);
  float pkt = clamp(p1 + 0.45 * p2, 0.0, 1.0);

  float glyphLum = glyph * mix(steadyFloor, 1.0, pkt);
  float railLum = rail * mix(0.32 * railGain, 0.78 * railGain, pkt);
  return vec2(clamp(glyphLum + railLum, 0.0, 1.0), pkt);
}

// Analytical lanceolate / pointed teardrop lotus petal pointing along +x (q.x in [0, len]):
// returns vec3(mask, longitudinal_t, vein_and_rim_sheen)
vec3 evalLancePetal(vec2 q, float len, float halfW) {
  float t = q.x / max(0.001, len);
  if (t < -0.05 || t > 1.05) return vec3(0.0);
  float tc = clamp(t, 0.0, 1.0);
  // True botanical lanceolate taper: graceful waist near t=0.38 narrowing to a delicate pointed lotus tip at t=1.0
  float wProf = pow(max(1e-4, sin(tc * 3.14159265)), 0.78) * mix(1.08, 0.56, tc * tc);
  float curW = halfW * wProf;
  float ay = abs(q.y);
  float edgeSoft = max(0.014, halfW * 0.13);
  float mask = smoothstep(curW + edgeSoft, curW - edgeSoft * 0.65, ay)
             * smoothstep(-0.04, 0.06, t)
             * smoothstep(1.03, 0.92, t);
  if (mask <= 0.001) return vec3(0.0);
  float yNorm = clamp(ay / max(0.004, curW), 0.0, 1.0);
  float centerVein = exp(-yNorm * yNorm * 8.0) * smoothstep(0.06, 0.30, tc) * smoothstep(0.98, 0.64, tc);
  float rimSheen = smoothstep(0.56, 0.96, yNorm) * smoothstep(0.14, 0.88, tc);
  return vec3(mask, tc, centerVein * 0.38 + rimSheen * 0.62);
}

// Sculpted 3-Tier Pointed Porcelain Lotus Blossom nestled gently on the hero optical CD pad:
//   Tier 1 (Outer): 8 slender pointed lanceolate petals radiating softly over the pearl disc
//   Tier 2 (Mid):   6 staggered cupped pointed petals lifted upward with pearlescent rim catch-lights
//   Tier 3 (Crown): 5 tightly cupped upright ivory-blush inner petals embracing a dreamy pearl-rose/ivory glow
// returns vec4(rgb, alpha)
vec4 evalLotusBlossom(vec2 dPad, float padR, vec3 colBase, vec3 colTip) {
  vec2 blP = (dPad - vec2(0.17 * padR, 0.16 * padR)) / max(0.001, padR * 0.64);
  if (dot(blP, blP) > 1.38) return vec4(0.0);

  vec3 accCol = vec3(0.0);
  float accA = 0.0;

  vec3 roseDepth = mix(colTip, vec3(0.84, 0.44, 0.62), 0.48);
  vec3 roseMid = mix(colTip, colBase, 0.36);
  vec3 pearlTip = mix(colBase, vec3(1.00, 0.96, 0.98), 0.56);

  // Tier 1: 8 slender outer pointed lanceolate petals
  vec2 p1 = vec2(blP.x, blP.y * 1.12);
  for (int k = 0; k < 8; k++) {
    float ang = float(k) * 0.78539816 + 0.19;
    float ca = cos(-ang);
    float sa = sin(-ang);
    vec2 q = vec2(p1.x * ca - p1.y * sa, p1.x * sa + p1.y * ca);
    vec3 res = evalLancePetal(q - vec2(0.07, 0.0), 0.96, 0.215);
    if (res.x > 0.001) {
      float t = res.y;
      float liftLight = 0.84 + 0.18 * sin(ang + 0.55);
      vec3 pCol = mix(roseDepth, roseMid, smoothstep(0.0, 0.45, t));
      pCol = mix(pCol, pearlTip, smoothstep(0.42, 0.94, t)) * liftLight;
      pCol += vec3(1.00, 0.96, 0.98) * (res.z * 0.18);
      float a = res.x * 0.90;
      accCol = mix(accCol, pCol, a / max(0.001, accA + a * (1.0 - accA)));
      accA = accA + a * (1.0 - accA);
    }
  }

  // Soft chalice ambient-occlusion cast by Tier 2 onto Tier 1
  vec2 p2 = blP - vec2(0.0, 0.075);
  float aoMid = exp(-dot(p2, p2) / 0.24) * 0.22;
  accCol *= (1.0 - aoMid * accA);

  // Tier 2: 6 staggered cupped mid-ring pointed petals (lifted slightly upward for 3D chalice volume)
  for (int k = 0; k < 6; k++) {
    float ang = float(k) * 1.04719755 + 0.56;
    float ca = cos(-ang);
    float sa = sin(-ang);
    vec2 q = vec2(p2.x * ca - p2.y * sa, p2.x * sa + p2.y * ca);
    vec3 res = evalLancePetal(q - vec2(0.05, 0.0), 0.71, 0.195);
    if (res.x > 0.001) {
      float t = res.y;
      float liftLight = 0.90 + 0.16 * sin(ang + 0.65);
      vec3 pCol = mix(roseMid, colBase, smoothstep(0.10, 0.65, t));
      pCol = mix(pCol, vec3(1.00, 0.97, 0.99), smoothstep(0.62, 0.98, t) * 0.68) * liftLight;
      pCol += vec3(1.00, 0.98, 1.00) * (res.z * 0.24);
      float a = res.x * 0.94;
      accCol = mix(accCol, pCol, a);
      accA = max(accA, a);
    }
  }

  // Tier 3: 5 tightly cupped upright ivory-blush crown petals embracing a dreamy pearl-rose/ivory inner aura
  vec2 p3 = blP - vec2(0.0, 0.135);
  float innerShade = exp(-dot(p3, p3) / 0.095) * 0.16;
  accCol *= (1.0 - innerShade * accA);

  for (int k = 0; k < 5; k++) {
    float ang = float(k) * 1.25663706 + 0.92;
    float ca = cos(-ang);
    float sa = sin(-ang);
    vec2 q = vec2(p3.x * ca - p3.y * sa, p3.x * sa + p3.y * ca);
    vec3 res = evalLancePetal(q - vec2(0.03, 0.0), 0.44, 0.145);
    if (res.x > 0.001) {
      float t = res.y;
      vec3 pCol = mix(vec3(0.99, 0.80, 0.87), vec3(1.00, 0.97, 0.99), smoothstep(0.15, 0.86, t));
      pCol += vec3(1.00, 0.99, 1.00) * (res.z * 0.20);
      float a = res.x * 0.96;
      accCol = mix(accCol, pCol, a);
      accA = max(accA, a);
    }
  }

  // Dreamy soft warm pearl-rose & ivory-gold inner chalice glow (zero hard flat yellow dot!)
  float heartAura = exp(-dot(p3, p3) / 0.038);
  vec3 auraCol = vec3(1.00, 0.95, 0.88);
  accCol = mix(accCol, auraCol, clamp(heartAura * 0.56, 0.0, 0.56));
  accA = clamp(max(accA, heartAura * 0.42), 0.0, 0.97);
  return vec4(clamp(accCol, 0.0, 1.0), accA);
}

// Luminous Pearlescent Silver-Glass Optical CD-ROM Lily Pad (matching BSOD Lotus Boat optical soul:
// soft pearlescent water bloom, feathered translucent glass rim, restrained pastel cyan/lilac/rose prism flares,
// spindle hole, lily-pad V-notch, frosted clamping hub ring, concentric micro-grooves + sculpted 3-tier lotus)
vec3 composeCdLotusPad(vec3 col, vec2 pw, vec4 pad, vec4 meta, vec2 swellGrad, float tSec, float amb) {
  vec2 d = pw - pad.xy;
  float R = pad.z;
  float maxR = R * 1.82;
  if (dot(d, d) > maxR * maxR) return col;

  float r = length(d);
  float rNorm = r / max(0.001, R);

  // 1) Gentle diffused submerged water shadow (softly offset — never a harsh dark sticker rim!)
  vec2 dSh = d - (vec2(0.026, -0.032) + swellGrad * 0.045);
  float rShNorm = length(dSh) / max(0.001, R);
  if (rShNorm < 1.18) {
    float shAng = atan(dSh.y, dSh.x);
    float shNotch = smoothstep(0.08, 0.18, abs(atan(sin(shAng - pad.w), cos(shAng - pad.w))));
    float shMask = smoothstep(1.16, 0.78, rShNorm) * smoothstep(0.14, 0.24, rShNorm) * mix(1.0, shNotch, smoothstep(0.18, 0.34, rShNorm));
    col *= (1.0 - shMask * (u_isLight > 0.5 ? 0.08 : 0.15) * amb);
  }

  // 2) Dreamy pearlescent water-glow outer bloom + whisper-thin pulsing water-contact micro-halo rings
  if (rNorm > 0.78 && rNorm < 1.78) {
    float bloomDist = max(0.0, rNorm - 0.92);
    float outerBloom = exp(-bloomDist * bloomDist / 0.16) * smoothstep(1.78, 0.96, rNorm) * amb;
    if (u_isLight < 0.5) {
      col += mix(u_colSpark, u_colCdTint, 0.55) * (outerBloom * 0.32);
    } else {
      col = mix(col, vec3(1.0), clamp(outerBloom * 0.24, 0.0, 0.22));
    }

    if (rNorm > 0.96 && rNorm < 1.66) {
      float haloEnv = smoothstep(0.98, 1.06, rNorm) * smoothstep(1.66, 1.08, rNorm);
      float hWave = sin((rNorm - 1.0) * 23.0 - tSec * 2.0 + meta.w * TAU_VAL);
      float haloLine = smoothstep(0.85, 0.99, hWave) * haloEnv * amb;
      if (u_isLight < 0.5) {
        col += mix(u_colSpark, u_colCdTint, 0.45) * (haloLine * 0.28);
      } else {
        col = mix(col, u_colRipple, clamp(haloLine * 0.24, 0.0, 0.22));
      }
    }
  }

  // 3) Luminous pearlescent polycarbonate disc with softly feathered edge, spindle hole & lily-pad V-notch
  if (rNorm < 1.05) {
    float ang = atan(d.y, d.x);
    float notchDiff = abs(atan(sin(ang - pad.w), cos(ang - pad.w)));
    float notchCut = smoothstep(0.095, 0.145, notchDiff);
    float spindleMask = smoothstep(0.155, 0.184, rNorm);
    float outerMask = smoothstep(1.032, 0.946, rNorm);
    float discMask = outerMask * spindleMask * mix(1.0, notchCut, smoothstep(0.18, 0.28, rNorm));

    if (discMask > 0.001) {
      // Frosted polycarbonate clamping hub ring (0.16..0.355) vs luminous pearlescent data track (0.355..0.99)
      float hubZone = smoothstep(0.365, 0.320, rNorm);
      float clampBevel = smoothstep(0.022, 0.004, abs(rNorm - 0.352)) + smoothstep(0.020, 0.004, abs(rNorm - 0.182)) * 0.78;
      float outerRim = smoothstep(0.885, 0.985, rNorm);
      float grooves = 0.968 + 0.032 * sin(rNorm * 155.0) * (1.0 - hubZone);

      // Restrained airy pastel prism diffraction (~48% less saturation than raw rainbow: ice-cyan, pearl-lavender, soft rose, pale mint)
      float diffAng = ang - meta.x - meta.z * 0.65 + (rNorm - 0.5) * 0.36;
      float lobe = pow(max(1e-4, abs(cos(diffAng + 0.42))), 2.35);
      float specArg = diffAng * 1.95 + rNorm * 2.25;
      float tSpec = fract(specArg / TAU_VAL);
      vec3 pCyan = vec3(0.65, 0.90, 1.00);
      vec3 pMint = vec3(0.76, 0.97, 0.93);
      vec3 pLilac = vec3(0.87, 0.78, 1.00);
      vec3 pRose = vec3(1.00, 0.80, 0.91);
      vec3 pastelGrad = mix(pCyan, pMint, smoothstep(0.0, 0.26, tSpec));
      pastelGrad = mix(pastelGrad, pLilac, smoothstep(0.26, 0.54, tSpec));
      pastelGrad = mix(pastelGrad, pRose, smoothstep(0.54, 0.80, tSpec));
      pastelGrad = mix(pastelGrad, pCyan, smoothstep(0.80, 1.00, tSpec));

      // High-key directional moonlight sheen across pearlescent polycarbonate
      float dirLight = clamp(0.66 + 0.34 * dot(normalize(d + vec2(1e-4)), normalize(vec2(-0.55, 0.84))), 0.0, 1.0);
      vec3 prismTarget = u_isLight > 0.5 ? mix(pastelGrad, u_colRipple, 0.16) : mix(u_colCdTint, pastelGrad, 0.72);
      vec3 dataCol = mix(u_colCdTint, prismTarget, (0.20 + 0.54 * lobe) * (1.0 - hubZone * 0.80));
      dataCol *= grooves * mix(0.92, 1.05, dirLight);

      // Translucent frosted clamping hub & gossamer pearlescent rim (zero harsh dark outline!)
      vec3 hubCol = u_isLight > 0.5 ? mix(u_colCdTint, u_colTextA, 0.16) : mix(u_colCdTint * 0.84, u_colSpark, 0.20);
      vec3 cdCol = mix(dataCol, hubCol, hubZone * 0.62);

      if (u_isLight < 0.5) {
        cdCol += mix(u_colCdTint, u_colSpark, 0.40) * (clampBevel * 0.16 + outerRim * 0.22 + lobe * 0.08);
        float bodyAlpha = mix(0.74, 0.36, hubZone) * discMask * amb;
        col = mix(col, clamp(cdCol, 0.0, 1.0), clamp(bodyAlpha, 0.0, 0.78));
        // Dreamy silver-pearl surface highlight lifting dark-theme discs to luminous glass without washing out pastel prism
        col += mix(u_colCdTint, pastelGrad, 0.36 * lobe) * ((0.075 + 0.095 * lobe + 0.09 * outerRim) * (1.0 - hubZone * 0.55) * discMask * amb);
      } else {
        // Frosted crystal-glass refraction on light themes with gossamer translucent rim definition
        vec3 frostEdge = mix(u_colRipple, u_colTextA, 0.30);
        cdCol = mix(cdCol, frostEdge, clamp(clampBevel * 0.22 + outerRim * 0.18, 0.0, 0.28));
        float bodyAlpha = mix(0.68, 0.32, hubZone) * discMask * amb;
        col = mix(col, clamp(cdCol, 0.0, 1.0), clamp(bodyAlpha, 0.0, 0.72));
      }
    }

    // 4) Sculpted 3-tier pointed porcelain lotus blossom nestled gently on the hero CD pad
    if (meta.y > 0.5) {
      vec4 blSh = evalLotusBlossom(d - vec2(0.014, -0.018), R, u_colPetalBase, u_colPetalTip);
      if (blSh.a > 0.001) {
        col *= (1.0 - blSh.a * (u_isLight > 0.5 ? 0.12 : 0.18) * amb);
      }
      vec4 bl = evalLotusBlossom(d, R, u_colPetalBase, u_colPetalTip);
      if (bl.a > 0.001) {
        col = mix(col, clamp(bl.rgb, 0.0, 1.0), clamp(bl.a * amb * 0.92, 0.0, 0.94));
      }
    }
  }
  return col;
}

// Ethereal Translucent Folded Porcelain-White Origami Paper Boat (GEO_OrigamiBoat tribute) + Fading Kelvin V-Wake
vec3 composeOrigamiBoat(vec3 col, vec2 pw, vec4 boat, vec4 meta, vec2 swellGrad, float amb) {
  if (meta.w < 0.5 || amb <= 0.02) return col;
  vec2 d = pw - boat.xy;
  float sc = boat.w;
  float maxR = sc * 2.60;
  if (dot(d, d) > maxR * maxR) return col;

  float head = boat.z + meta.x * 0.14;
  float ca = cos(-head);
  float sa = sin(-head);
  vec2 lp = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca) / max(0.001, sc);

  // 1) Whisper-thin fading Kelvin V-wake trailing behind the stern
  if (lp.x < 0.28 && lp.x > -2.40 && abs(lp.y) < 1.18) {
    float aft = 0.28 - lp.x;
    float armY = 0.13 + aft * 0.34;
    float wakeD = abs(abs(lp.y) - armY);
    float wakeInnerD = abs(abs(lp.y) - armY * 0.62);
    float wakeFade = smoothstep(0.0, 0.30, aft) * smoothstep(2.30, 0.20, aft);
    float wakeLine = (smoothstep(0.072, 0.012, wakeD) + smoothstep(0.055, 0.012, wakeInnerD) * 0.38)
                   * wakeFade * (0.50 + 0.50 * meta.y) * amb;
    if (wakeLine > 0.001) {
      if (u_isLight < 0.5) {
        col += mix(u_colRipple, u_colSpark, 0.35) * (wakeLine * 0.30);
      } else {
        col = mix(col, u_colRipple, clamp(wakeLine * 0.32, 0.0, 0.26));
      }
    }
  }

  // 2) Soft recessed submerged water shadow beneath the floating origami hull
  vec2 dSh = d - (vec2(0.022, -0.028) + swellGrad * 0.04);
  vec2 lpSh = vec2(dSh.x * ca - dSh.y * sa, dSh.x * sa + dSh.y * ca) / max(0.001, sc);
  if (abs(lpSh.x) < 0.74 && abs(lpSh.y) < 0.42) {
    float shHalfW = 0.31 * smoothstep(0.70, 0.02, abs(lpSh.x));
    float shMask = smoothstep(shHalfW + 0.09, shHalfW - 0.04, abs(lpSh.y)) * smoothstep(0.72, 0.48, abs(lpSh.x));
    col *= (1.0 - shMask * (u_isLight > 0.5 ? 0.11 : 0.20) * amb);
  }

  // 3) Whisper-soft glowing water-contact rim + translucent porcelain diamond hull & triangular sail
  if (abs(lp.x) < 0.74 && abs(lp.y) < 0.48) {
    float ax = abs(lp.x);
    float hullHalfW = 0.285 * smoothstep(0.62, 0.015, ax);
    float innerHalfW = 0.130 * smoothstep(0.45, 0.015, ax);

    // Delicate glowing waterline contact meniscus aura so the boat seats organically IN the water
    float contactAura = smoothstep(hullHalfW + 0.11, hullHalfW - 0.015, abs(lp.y))
                      * smoothstep(0.73, 0.46, ax) * amb;
    if (contactAura > 0.001) {
      if (u_isLight < 0.5) {
        col += mix(u_colSpark, u_colBoat, 0.40) * (contactAura * 0.18);
      } else {
        col = mix(col, vec3(1.0), clamp(contactAura * 0.20, 0.0, 0.18));
      }
    }

    float hullMask = smoothstep(hullHalfW + 0.028, hullHalfW - 0.016, abs(lp.y)) * smoothstep(0.64, 0.52, ax);
    if (hullMask > 0.001) {
      float inCockpit = smoothstep(innerHalfW + 0.018, innerHalfW - 0.012, abs(lp.y));
      float sideShade = smoothstep(-0.05, 0.06, lp.y);
      float waterlineTint = smoothstep(hullHalfW * 0.45, hullHalfW, abs(lp.y));
      vec3 litPaper = mix(u_colBoat, vec3(1.0), 0.18);
      vec3 bouncePaper = mix(u_colBoat, u_colBoatBounce, u_isLight > 0.5 ? 0.34 : 0.44);
      vec3 troughPaper = mix(u_colBoat, u_colBoatBounce, u_isLight > 0.5 ? 0.50 : 0.58);
      vec3 hullCol = mix(bouncePaper, litPaper, sideShade);
      hullCol = mix(hullCol, troughPaper, inCockpit * 0.74);
      hullCol = mix(hullCol, u_colBoatBounce, waterlineTint * (u_isLight > 0.5 ? 0.34 : 0.22));
      col = mix(col, clamp(hullCol, 0.0, 1.0), clamp(hullMask * amb * 0.84, 0.0, 0.86));
    }

    // Central translucent folded porcelain triangular sail rising softly above the hull
    vec2 sp = vec2(lp.x, lp.y + 0.035);
    float sailMaxY = 0.34 * max(0.0, 1.0 - abs(sp.x) / 0.245);
    float sailMask = smoothstep(-0.026, 0.018, sp.y)
                   * smoothstep(sailMaxY + 0.024, sailMaxY - 0.014, sp.y)
                   * smoothstep(0.260, 0.220, abs(sp.x));
    if (sailMask > 0.001) {
      float foldSide = smoothstep(-0.016, 0.016, sp.x);
      float tipGlow = smoothstep(0.05, 0.32, sp.y);
      vec3 sailRight = mix(u_colBoat, vec3(1.0), 0.22 * tipGlow + 0.08);
      vec3 sailLeft = mix(u_colBoat, u_colBoatBounce, u_isLight > 0.5 ? 0.35 : 0.34);
      vec3 sailCol = mix(sailLeft, sailRight, foldSide);
      float ridgeLine = smoothstep(0.022, 0.003, abs(sp.x));
      sailCol = mix(sailCol, u_isLight > 0.5 ? u_colBoatBounce : vec3(1.0), ridgeLine * (u_isLight > 0.5 ? 0.32 : 0.16));
      col = mix(col, clamp(sailCol, 0.0, 1.0), clamp(sailMask * amb * 0.86, 0.0, 0.88));
    }
  }
  return col;
}

// O(1) Procedural Twilight Prism Stardust Pinpoints around the outer pond perimeter (BSOD_Stardust tribute)
// Zero extra uniforms, zero center clutter!
vec3 evalTwilightStardust(vec2 pScreen, float periMask, float tSec, vec3 tintBase) {
  if (periMask <= 0.005) return vec3(0.0);
  vec2 grid = pScreen * 3.15 + vec2(0.0, -tSec * 0.048);
  vec2 cell = floor(grid);
  vec2 f = fract(grid);
  vec2 h = hash22(cell + vec2(13.7, 29.3));
  float occ = hash21(cell + vec2(71.1, 41.9));
  if (occ < 0.54) return vec3(0.0);

  vec2 jitter = 0.16 + 0.68 * h + 0.045 * vec2(sin(tSec * 0.55 + h.x * TAU_VAL), cos(tSec * 0.48 + h.y * TAU_VAL));
  vec2 diff = f - jitter;
  float r = length(diff);
  float starRad = mix(0.013, 0.024, fract(occ * 7.3));
  if (r > starRad * 3.8) return vec3(0.0);

  float tw = 0.42 + 0.58 * pow(max(1e-4, 0.5 + 0.5 * sin(tSec * (1.15 + h.x * 1.1) + h.y * TAU_VAL)), 1.8);
  float core = exp(-r * r / max(1e-5, starRad * starRad * 0.52));
  float halo = exp(-r * r / max(1e-5, starRad * starRad * 3.4)) * 0.34;
  float lum = (core + halo) * tw * periMask;

  // Authentic 3-tint BSOD_Stardust palette: ice-blue / pearl-white / faint rose
  vec3 tintCol = tintBase;
  if (occ > 0.86) tintCol = mix(tintBase, vec3(1.0, 0.78, 0.90), 0.72);
  else if (occ > 0.70) tintCol = mix(tintBase, vec3(0.92, 0.96, 1.0), 0.65);
  return tintCol * lum;
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 pScreen = (uv - 0.5) * vec2(aspect * 2.45, 2.45);
  vec2 pw = vec2(pScreen.x, pScreen.y * PERSP_Y);
  float ph = u_time * (TAU_VAL / ${WAVE_LOOP_SEC.toFixed(1)});

  // -------------------------------------------------------------------------
  // 1. Unified 4-Frequency Traveling Swell Field (height + analytical gradient)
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
  float nWarpX = fbm2(pw * 1.12 + wShift) - 0.5;
  float nWarpY = fbm2(pw * 1.12 + vec2(11.3, 7.7) - wShift) - 0.5;
  vec2 warpVec = vec2(nWarpX, nWarpY);

  float ripWobble = (vnoise(pw * 1.85 + vec2(0.07 * cos(ph), 0.07 * sin(ph))) - 0.5) * 0.052;
  float ripBreak = fbm2(pw * 1.65 + vec2(5.2, -3.4) + vec2(0.08 * sin(ph)));

  // -------------------------------------------------------------------------
  // 2. Elliptical Artistic Negative Space & Pool Spotlight Envelopes
  // -------------------------------------------------------------------------
  float yGrad = smoothstep(1.38, -1.24, pw.y);
  vec2 spotP = (pScreen - vec2(0.02, -0.05)) * vec2(0.49 / max(1.0, aspect * 0.62), 0.78);
  float spotFalloff = smoothstep(1.30, 0.22, length(spotP));

  vec2 vigP = (pScreen - vec2(0.02, -0.03)) * vec2(0.56 / max(1.0, aspect * 0.62), 0.86);
  float vigLen = length(vigP);
  float radVignette = smoothstep(1.34, 0.42, vigLen);
  float fgBoost = mix(0.62, 1.06, smoothstep(1.30, -1.15, pw.y));

  // Gentle organic breath for sparse BSOD display inscriptions
  vec2 fadeP = pw + vec2(0.28, -0.12);
  float fadeN = fbm2(fadeP * 0.68 + vec2(0.025 * cos(ph), 0.025 * sin(ph)));
  float bsodBreath = mix(0.58, 1.00, smoothstep(0.26, 0.70, fadeN));

  vec2 txtSpotP = (pScreen - vec2(0.01, -0.02)) * vec2(0.52 / max(1.0, aspect * 0.62), 0.82);
  float txtSpot = smoothstep(1.18, 0.34, length(txtSpotP));

  // -------------------------------------------------------------------------
  // 3. Organically Warped, Broken-Arc Hairline Concentric Ripples
  // -------------------------------------------------------------------------
  float ringHairTotal = 0.0;
  float ringMenTotal = 0.0;
  float ringShimmer = 0.0;
  vec2 ringCausticFlex = vec2(0.0);
  vec2 ringTxtRefract = vec2(0.0);
  vec2 ringSlopeGrad = vec2(0.0);

  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 rp = u_ripples[i];
    if (rp.w <= 0.001) continue;
    float age = rp.z;
    if (age < 0.0 || age > 7.4) continue;

    vec2 diffR = pw - rp.xy;
    float dist = length(diffR);
    float front = age * 0.32 + 0.08;
    if (dist > front + 0.24 || dist < 0.05) continue;

    vec2 rDir = diffR / max(0.0001, dist);
    float lowWarp = (vnoise(pw * 0.92 + rp.xy * 1.8 + vec2(0.05 * cos(ph))) - 0.5) * 0.072;
    float dOrganic = dist + ripWobble * 1.25 + lowWarp + swellH * 2.4;
    float wavePhase = 24.5 * dOrganic - age * 7.6;
    float rCos = cos(wavePhase);
    float rSin = sin(wavePhase);

    float trail = front - dist;
    float bandEnv = smoothstep(-0.02, 0.05, trail) * smoothstep(0.50, 0.05, trail);
    float radialFade = smoothstep(0.05, 0.17, dist) * smoothstep(1.42, 0.24, dist);
    float ageFade = smoothstep(0.0, 0.22, age) * smoothstep(6.4, 1.3, age);
    float env = bandEnv * radialFade * ageFade * rp.w;
    if (env <= 0.001) continue;

    float ang = atan(diffR.y, diffR.x);
    float rSeed = float(i) * 1.97 + rp.x * 3.1 - rp.y * 2.7;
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

    ringCausticFlex += rDir * (rSin * env * 0.068);
    ringTxtRefract += rDir * (rSin * env * -0.025);
    ringSlopeGrad += rDir * (-rSin * env * arcTaper * 0.012);
  }

  // -------------------------------------------------------------------------
  // 4. Single-Layer Smooth Voronoi (F1 - Smooth F1) Caustic Web + Vein-Only Meniscus
  // -------------------------------------------------------------------------
  vec2 warpedPos = pw + warpVec * 0.145 + ringCausticFlex + swellGrad * 0.38;
  float cDiff = voronoiCausticDiff(warpedPos * 3.95, ph);

  float veinProximity = smoothstep(0.015, 0.036, cDiff);
  float cDiffLinked = cDiff + ringMenTotal * 0.013 * veinProximity;
  float ridgeSoft = smoothstep(0.034, 0.062, cDiffLinked);
  float ridgeCore = smoothstep(0.047, 0.068, cDiffLinked);
  float ridge = mix(ridgeSoft * 0.36, 1.0, ridgeCore) * smoothstep(0.030, 0.042, cDiffLinked);

  float webCloud = smoothstep(0.30, 0.66, fbm2(pw * 0.54 + vec2(0.045 * sin(ph), -0.045 * cos(ph))));
  float webCloudMod = mix(0.22, 1.0, webCloud);
  float webEnv = radVignette * fgBoost * webCloudMod * (1.0 + ringShimmer);
  float webPatch = smoothstep(0.38, 0.66, fbm2(pw * 1.02 + wShift));

  // -------------------------------------------------------------------------
  // 5. Pool Floor Base Color (Elliptical Depth Gradient + Subtle Cloud Lift)
  // -------------------------------------------------------------------------
  vec3 col = mix(u_colCorner, u_colMid, yGrad);
  col = mix(col, u_colSpot, spotFalloff * u_spotStrength);
  float seaVarMask = bsodBreath * spotFalloff * 0.15 * u_spotStrength;
  col = mix(col, u_colSpot * (u_isLight > 0.5 ? 0.96 : 1.12), seaVarMask);

  // Pre-sample 2-channel sparse BSOD atlas (R = large crisp glyphs, G = wide soft exclusion halo!)
  vec2 refractPos = pw + warpVec * 0.056 + vec2(0.075, -0.065) * cDiff + swellGrad * 0.35 + ringTxtRefract;
  vec2 txtU = vec2(0.866025, -0.500000);
  vec2 txtV = vec2(-0.500000, -0.866025);
  vec2 txtUv = vec2(dot(refractPos, txtU), dot(refractPos, txtV)) * 0.255 + vec2(0.42, 0.535);
  vec2 txtSample = texture2D(u_textTex, txtUv).rg;
  float rawGlyph = txtSample.r;
  // Optical Anti-Clash Ducking: anywhere BSOD display text is visible, submerge deep binary into calm open water!
  float bsodZone = txtSample.g * smoothstep(0.08, 0.34, bsodBreath * txtSpot);
  float binaryDuck = mix(1.0, 0.015, smoothstep(0.03, 0.46, bsodZone));

  // -------------------------------------------------------------------------
  // 5B. 2-Layer Micro-Fine Deep Submerged Kernel Bitstream Buses + Traveling Comets
  //     ~3.8x finer scale than sparse surface BSOD text, ducked cleanly under BSOD zones!
  // -------------------------------------------------------------------------
  float binCorridorN = fbm2(pw * 0.42 + vec2(-0.072 * u_time, 0.030 * u_time));
  float binCorridor = mix(0.36, 1.00, smoothstep(0.28, 0.74, binCorridorN));
  float binOuterVig = mix(0.16, 1.00, smoothstep(1.48, 0.50, vigLen));
  float binSpatial = binCorridor * binOuterVig * binaryDuck * u_ambient;

  vec2 binWarpA = swellGrad * 0.12 + warpVec * 0.018 + ringTxtRefract * 0.48;
  vec2 binWarpB = swellGrad * 0.16 + warpVec * 0.024 + ringTxtRefract * 0.34;

  // Layer B: Whispered Abyssal Deep Core Micro-Matrix (~2.7x deeper parallax, +13 deg, 1.65x denser, 0.52x slower)
  vec2 busB = evalKernelBusLayer(
    pw, binWarpB, u_time,
    0.22, vec2(0.974370, 0.224951), 1.15, vec2(-0.044, 0.003),
    1.05, 0.18, 1.95, 0.30,
    0.34, 0.42
  );
  vec3 colBinB = mix(u_colBinBaseB, u_colBinCometB, busB.y);
  col = mix(col, colBinB, clamp(busB.x * binSpatial * u_binParams.y, 0.0, 0.24));

  // Layer A: Micro-Fine Mid-Deep Parallel Kernel Bitstream Buses (+22 deg counter-angled vs -30 deg BSOD text!)
  vec2 busA = evalKernelBusLayer(
    pw, binWarpA, u_time,
    0.08, vec2(0.927184, 0.374607), 0.70, vec2(-0.088, 0.005),
    1.25, 0.34, 2.35, 0.54,
    0.42, 0.72
  );
  vec3 colBinA = mix(u_colBinBaseA, u_colBinCometA, busA.y);
  float facA = clamp(busA.x * binSpatial * u_binParams.x, 0.0, 0.62);
  col = mix(col, colBinA, facA);
  float cometCrest = busA.x * busA.y * busA.y * binSpatial * u_binParams.z;
  if (u_isLight < 0.5) {
    col += u_colBinCometA * cometCrest;
  } else {
    col = mix(col, u_colBinCometA, clamp(cometCrest * 0.80, 0.0, 0.26));
    col = mix(col, u_colSpark, clamp(cometCrest * 0.32, 0.0, 0.14));
  }

  // -------------------------------------------------------------------------
  // 6. Sparse Airy Mid-Water C1 Snell-Refracted Diagonal BSOD Display Text
  // -------------------------------------------------------------------------
  float glyphCrisp = smoothstep(0.18, 0.82, rawGlyph);
  float txtVis = glyphCrisp * bsodBreath * txtSpot * u_gains.y * u_ambient;
  vec3 txtCol = mix(u_colTextA, u_colTextB, txtSpot);
  col = mix(col, txtCol, clamp(txtVis, 0.0, 0.80));

  // Crisp spark_hit where sunlit Voronoi caustic filaments sweep directly across BSOD display strokes
  float txtSpark = smoothstep(0.28, 0.72, glyphCrisp) * smoothstep(0.24, 0.66, txtSpot * bsodBreath) * ridgeCore * u_ambient;
  if (u_isLight < 0.5) {
    col += u_colSpark * (txtSpark * 0.44);
  } else {
    col = mix(col, u_colSpark, txtSpark * 0.32);
  }

  // -------------------------------------------------------------------------
  // 7. Surface Optical Layer: Voronoi Caustics + Hairline Ripples + Silky Ribbon Specular
  // -------------------------------------------------------------------------
  float ringStr = ringHairTotal * radVignette * u_gains.z * u_ambient;
  float interStr = ridge * (ringHairTotal * 0.72 + ringMenTotal * 0.32) * radVignette * u_ambient;

  float capA = sin(dot(pw, vec2(11.4, -7.8)) - 4.0 * ph + warpVec.x * 3.0);
  float capB = cos(dot(pw, vec2(-8.6, 13.2)) - 5.0 * ph + warpVec.y * 3.0);
  vec2 capGrad = vec2(capA * 0.022 - capB * 0.016, capB * 0.022 + capA * 0.014);

  vec2 totalSlope = swellGrad + ringSlopeGrad + capGrad;
  vec3 surfN = normalize(vec3(-totalSlope.x * 1.55, -totalSlope.y * 1.55, 1.0));
  vec3 halfV = normalize(vec3(0.115, -0.095, 0.9888));
  float specS = smoothstep(0.9964, 0.9999, dot(surfN, halfV));
  float specRaw = specS * specS * specS;
  float ribbonGate = (0.20 + 0.80 * ridgeSoft) * smoothstep(0.002, 0.028, swellH + 0.009);
  float glint = specRaw * ribbonGate * radVignette * u_ambient;

  if (u_isLight < 0.5) {
    vec3 webCol = mix(u_colCausticA, u_colCausticB, webPatch);
    col += webCol * (ridge * webEnv * u_gains.x * u_ambient);
    col += u_colRipple * (ringStr * 0.42);
    col += u_colSpark * (interStr * 0.54);
    col += u_colSpark * (glint * 0.50);
  } else {
    float webAlpha = ridgeSoft * webEnv * u_gains.x * u_ambient;
    col = mix(col, u_colCausticA, clamp(webAlpha * 0.48, 0.0, 0.56));
    col = mix(col, u_colCausticB, clamp(ridgeCore * webEnv * u_gains.x * u_ambient * 0.72, 0.0, 0.80));
    col = mix(col, u_colRipple, clamp(ringStr * 0.58, 0.0, 0.46));
    col = mix(col, u_colSpark, clamp(interStr * 0.48 + glint * 0.60, 0.0, 0.72));
  }

  // -------------------------------------------------------------------------
  // 8. Authentic Peripheral Y2K / Dreamcore BSOD Lotus Boat Motifs
  //    (Iridescent CD-ROM Lily Pads + Porcelain Lotus, Lone Origami Paper Boat,
  //     Sculpted Rose-Blush Drifting Petals, Outer-Perimeter Twilight Stardust)
  // -------------------------------------------------------------------------
  for (int i = 0; i < ${MAX_CD_PADS}; i++) {
    if (float(i) >= u_ecoParams.y) break;
    col = composeCdLotusPad(col, pw, u_cdPads[i], u_cdMeta[i], swellGrad, u_time, u_ambient);
  }

  col = composeOrigamiBoat(col, pw, u_boat, u_boatMeta, swellGrad, u_ambient);

  for (int i = 0; i < ${MAX_PETALS}; i++) {
    if (float(i) >= u_ecoParams.z) break;
    vec2 shOff = vec2(0.014, -0.018) + swellGrad * 0.035;
    vec4 shRes = evalPetalSculpted(pw - shOff, u_petals[i], swellGrad);
    if (shRes.x > 0.001) {
      float shAmt = shRes.x * u_ecoParams.x * 0.22 * radVignette * u_ambient;
      col *= (1.0 - shAmt);
    }
    vec4 pRes = evalPetalSculpted(pw, u_petals[i], swellGrad);
    if (pRes.x > 0.001) {
      vec3 pCol = mix(u_colPetalBase, u_colPetalTip, smoothstep(0.20, 0.90, pRes.y)) * pRes.z;
      pCol = mix(pCol, vec3(1.0), pRes.w * 0.24);
      float pAlpha = pRes.x * u_ecoParams.x * radVignette * u_ambient;
      col = mix(col, clamp(pCol, 0.0, 1.0), clamp(pAlpha, 0.0, 0.82));
    }
  }

  // Ultra-fine rising twilight stardust pinpoints strictly along visible outer pond perimeter (0 center clutter!)
  float periStarMask = smoothstep(0.40, 0.74, vigLen) * smoothstep(1.38, 0.92, vigLen) * u_gains.w * u_ambient;
  vec3 starCol = evalTwilightStardust(pScreen, periStarMask, u_time, u_colStardust);
  if (u_isLight < 0.5) {
    col += starCol;
  } else {
    float sLum = clamp(max(starCol.r, max(starCol.g, starCol.b)), 0.0, 0.65);
    col = mix(col, mix(u_colStardust, vec3(1.0), 0.35), sLum);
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
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(gl) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SHADER_SRC);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return null;
    }
    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return null;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return null;
    }
    return prog;
  }

  // ============================================================================
  // Shared Pond Ecology Simulation (Ripples, CD-ROM Lily Pads, Origami Boat, Petals)
  // Zero dragonfly, zero fish!
  // ============================================================================
  function createPondEcology() {
    const rand = seededRand(20261113);

    const ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i += 1) {
      ripples.push({ x: 0, y: 0, age: 99, strength: 0, source: 'none' });
    }

    // 3 Peripheral Pearlescent Optical CD-ROM Lily Pads — tucked into calm outer margins (0 center clutter, 0 BSOD overlap!)
    const cdPads = [
      { bx: -0.92, by: -0.38, x: -0.92, y: -0.38, radius: 0.148, notchAngle: 0.62, hasLotus: 1, diffractPhase: 0.40, rockTilt: 0, rockVel: 0, pulsePhase: 0.0, driftSeed: 0.5 },
      { bx: 0.86, by: 0.22, x: 0.86, y: 0.22, radius: 0.116, notchAngle: -2.35, hasLotus: 0, diffractPhase: 2.15, rockTilt: 0, rockVel: 0, pulsePhase: 0.37, driftSeed: 2.3 },
      { bx: 0.80, by: -0.62, x: 0.80, y: -0.62, radius: 0.094, notchAngle: 2.48, hasLotus: 0, diffractPhase: 4.10, rockTilt: 0, rockVel: 0, pulsePhase: 0.71, driftSeed: 4.1 },
    ];

    // 1 Lone Ethereal Porcelain Origami Paper Boat drifting serenely along the upper-left peripheral sanctuary
    const boat = {
      bx: -0.88,
      by: 0.56,
      x: -0.88,
      y: 0.56,
      heading: -0.44,
      scale: 0.175,
      rockTilt: 0,
      rockVel: 0,
      wakeStrength: 0.42,
      bob: 0,
      wakeCooldown: 0,
      active: true,
    };

    // 4 Sculpted rose-blush drifting lotus petals around calm peripheral pond edges
    const petals = [
      { bx: -0.42, by: -0.68, x: -0.42, y: -0.68, yaw: 0.58, scale: 0.062, driftPhase: 0.4 },
      { bx: 0.44, by: 0.62, x: 0.44, y: 0.62, yaw: -0.85, scale: 0.056, driftPhase: 2.6 },
      { bx: -0.88, by: 0.04, x: -0.88, y: 0.04, yaw: 1.95, scale: 0.054, driftPhase: 4.5 },
      { bx: 0.84, by: -0.02, x: 0.84, y: -0.02, yaw: -2.15, scale: 0.052, driftPhase: 1.7 },
    ];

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
      boatWakeRipples: 0,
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
      r.age = 0.01;
      r.strength = strength;
      r.source = source;

      counters.totalRipplesSpawned += 1;
      if (source === 'click') counters.clickRipples += 1;
      else if (source === 'brush') counters.brushRipples += 1;
      else if (source === 'mascot') counters.mascotRipples += 1;
      else if (source === 'boat-wake') counters.boatWakeRipples += 1;
      else counters.ambientRipples += 1;

      // Interactive ripple response: gently rock nearby CD-ROM pads (shifting rainbow diffraction) & origami boat!
      if (source === 'click' || source === 'mascot' || source === 'tide') {
        for (let i = 0; i < cdPads.length; i += 1) {
          const pad = cdPads[i];
          const dist = hypot(pad.x - wx, pad.y - wy);
          if (dist < 1.35) {
            const closeness = 1 - dist / 1.35;
            const sign = pad.x >= wx ? 1 : -1;
            pad.rockVel = clamp(pad.rockVel + sign * closeness * 2.2 * strength, -3.2, 3.2);
          }
        }
        const bDist = hypot(boat.x - wx, boat.y - wy);
        if (bDist < 1.35) {
          const closeness = 1 - bDist / 1.35;
          const sign = boat.y >= wy ? 1 : -1;
          boat.rockVel = clamp(boat.rockVel + sign * closeness * 2.4 * strength, -3.5, 3.5);
          boat.wakeStrength = min(1.0, boat.wakeStrength + closeness * 0.55);
          boat.wakeCooldown = min(boat.wakeCooldown, 0.15);
        }
      }
      return true;
    }

    // Seed one subtle opening pond ripple so the first frame displays delicate organic water arcs
    spawnRippleWorld(-0.22, -0.10, { strength: 0.58, source: 'ambient', nowMs: 0 });
    ripples[0].age = 1.9;

    function step(animMs, aspect, still) {
      const tSec = animMs * 0.001;
      let dt = lastSimMs < 0 ? 0.016 : clamp((animMs - lastSimMs) * 0.001, 0, 0.065);
      if (still) dt = 0;
      lastSimMs = animMs;

      const phase = tSec * (TAU / WAVE_LOOP_SEC);
      const boundX = max(1.15, aspect * 0.92);
      const boundY = 0.92 * PERSPECTIVE_Y;
      // Keep peripheral motifs framed comfortably inside the visible open pond across aspect ratios
      const sideScale = clamp(aspect / 1.60, 0.72, 1.08);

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
          ambientTimer = 5.6 + rand() * 2.4;
          const rx = (rand() - 0.5) * boundX * 1.12;
          const ry = (rand() - 0.5) * boundY * 0.98;
          spawnRippleWorld(rx, ry, { strength: 0.48 + rand() * 0.16, source: 'ambient', nowMs: animMs });
        }
      }

      // Advance peripheral iridescent CD-ROM lily pads (slow buoyancy + spring-damped ripple rocking & prism shift)
      for (let i = 0; i < cdPads.length; i += 1) {
        const pad = cdPads[i];
        const anchorX = pad.bx * sideScale;
        const anchorY = pad.by;
        const wv = evalWaterWave(anchorX, anchorY, phase);
        pad.x = anchorX + wv.orbx * 1.1 + sin(tSec * 0.16 + pad.driftSeed) * 0.022;
        pad.y = anchorY + wv.orby * 1.1 + cos(tSec * 0.13 + pad.driftSeed) * 0.018;
        if (dt > 0) {
          const springAcc = -pad.rockTilt * 5.2 - pad.rockVel * 2.4 + wv.dzdx * 1.2;
          pad.rockVel += springAcc * dt;
          pad.rockTilt = clamp(pad.rockTilt + pad.rockVel * dt, -1.2, 1.2);
          pad.diffractPhase = (pad.diffractPhase + dt * (0.14 + abs(pad.rockTilt) * 0.55)) % TAU;
        }
      }

      // Advance lone translucent origami paper boat along a serene upper-left peripheral drift arc
      const bArcX = boat.bx * sideScale + sin(tSec * 0.14 + 0.4) * 0.085;
      const bArcY = boat.by + cos(tSec * 0.11 + 0.9) * 0.048;
      const bWv = evalWaterWave(bArcX, bArcY, phase);
      const prevBx = boat.x;
      const prevBy = boat.y;
      boat.x = bArcX + bWv.orbx * 1.4;
      boat.y = bArcY + bWv.orby * 1.4;
      boat.bob = bWv.z;
      const vx = cos(tSec * 0.14 + 0.4) * 0.085 * 0.14;
      const vy = -sin(tSec * 0.11 + 0.9) * 0.048 * 0.11;
      boat.heading = -0.38 + sin(tSec * 0.12) * 0.18 + atan2(vy, max(0.012, abs(vx) + 0.025)) * 0.35;
      if (dt > 0) {
        const bAcc = -boat.rockTilt * 6.0 - boat.rockVel * 2.6 + bWv.dzdy * 1.5;
        boat.rockVel += bAcc * dt;
        boat.rockTilt = clamp(boat.rockTilt + boat.rockVel * dt, -1.2, 1.2);
        boat.wakeStrength = max(0.38, boat.wakeStrength - dt * 0.25);
        boat.wakeCooldown = max(0, boat.wakeCooldown - dt);
        if (!still && boat.wakeStrength > 0.52 && boat.wakeCooldown <= 0 && hypot(boat.x - prevBx, boat.y - prevBy) >= 0) {
          boat.wakeCooldown = 0.75;
          const sternX = boat.x - cos(boat.heading) * boat.scale * 0.60;
          const sternY = boat.y - sin(boat.heading) * boat.scale * 0.60;
          spawnRippleWorld(sternX, sternY, { strength: 0.28 + boat.wakeStrength * 0.14, source: 'boat-wake', nowMs: animMs });
        }
      }

      // Advance sculpted rose-blush drifting petals
      for (let i = 0; i < petals.length; i += 1) {
        const pt = petals[i];
        const px0 = pt.bx * sideScale;
        const wv = evalWaterWave(px0, pt.by, phase);
        pt.x = px0 + wv.orbx * 1.8 + sin(tSec * 0.18 + pt.driftPhase) * 0.052;
        pt.y = pt.by + wv.orby * 1.8 + cos(tSec * 0.15 + pt.driftPhase) * 0.042;
        pt.yaw += dt * 0.032 * (i % 2 === 0 ? 1 : -1) + wv.dzdx * 0.02 * dt;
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
      cdPads,
      boat,
      petals,
      counters,
      spawnRippleWorld,
      step,
      hasInteractiveRipple,
    };
  }

  // ============================================================================
  // Main Renderer Factory (WebGL2 -> WebGL1 -> Canvas2D Graceful Fallback)
  // ============================================================================
  function createLotusPondRenderer(canvas, opts = {}) {
    if (!canvas) throw new Error('createLotusPondRenderer requires a canvas element');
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
      if (perfMode === 'eco') return { cdPads: 2, petals: 2, boat: 1, stardustMul: 0.65 };
      if (perfMode === 'quality' || perfMode === 'high') return { cdPads: 3, petals: 4, boat: 1, stardustMul: 1.0 };
      return { cdPads: 3, petals: 4, boat: 1, stardustMul: 0.90 };
    };

    const uRipplesBuf = new Float32Array(MAX_RIPPLES * 4);
    const uCdPadsBuf = new Float32Array(MAX_CD_PADS * 4);
    const uCdMetaBuf = new Float32Array(MAX_CD_PADS * 4);
    const uPetalsBuf = new Float32Array(MAX_PETALS * 4);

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

      // 2-channel sparse BSOD atlas (R = crisp display glyphs, G = wide soft exclusion halo!)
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

      // 3-channel POT micro-fine binary bus atlas (strictly LINEAR without mipmaps to preserve flat B lane phase IDs!)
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
        time: loc('u_time'),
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
        colPetalTip: loc('u_colPetalTip'),
        colPetalBase: loc('u_colPetalBase'),
        colCdTint: loc('u_colCdTint'),
        colBoat: loc('u_colBoat'),
        colBoatBounce: loc('u_colBoatBounce'),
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
        cdPads: loc('u_cdPads[0]') || loc('u_cdPads'),
        cdMeta: loc('u_cdMeta[0]') || loc('u_cdMeta'),
        boat: loc('u_boat'),
        boatMeta: loc('u_boatMeta'),
        petals: loc('u_petals[0]') || loc('u_petals'),
      };
      return true;
    }

    if (!prefer2D && isFn(canvas.getContext)) {
      gl = safeTry(() => canvas.getContext('webgl2', glCtxOpts)) || null;
      if (gl) {
        if (initGlPipeline()) mode = 'webgl2';
        else { cleanupGlResources(true); gl = null; }
      }
      if (!gl) {
        gl = safeTry(() => canvas.getContext('webgl', glCtxOpts)) || null;
        if (gl) {
          if (initGlPipeline()) mode = 'webgl';
          else { cleanupGlResources(true); gl = null; }
        }
      }
    }

    if (!gl && isFn(canvas.getContext)) {
      ctx2d = safeTry(() => canvas.getContext('2d')) || null;
      if (ctx2d) {
        mode = '2d';
      }
    }

    const onCtxLost = (ev) => {
      if (ev && isFn(ev.preventDefault)) ev.preventDefault();
      contextLost = true;
      contextLostCount += 1;
      cleanupGlResources(false);
      if (onContextLostCb) safeTry(() => onContextLostCb(ev));
    };
    const onCtxRestored = (ev) => {
      if (disposed || !gl) return;
      contextLost = false;
      if (initGlPipeline()) {
        applyCanvasSize();
      }
      if (onContextRestoredCb) safeTry(() => onContextRestoredCb(ev));
    };

    if (gl && isFn(canvas.addEventListener)) {
      canvas.addEventListener('webglcontextlost', onCtxLost, false);
      canvas.addEventListener('webglcontextrestored', onCtxRestored, false);
    }

    function applyCanvasSize() {
      if (disposed) return;
      const bw = max(1, round(cssW * dpr));
      const bh = max(1, round(cssH * dpr));
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      if (gl && !contextLost) {
        safeTry(() => gl.viewport(0, 0, bw, bh));
      }
    }

    applyCanvasSize();

    // ========================================================================
    // Graceful Canvas2D Fallback Renderer (Full Stage 5 Parity: Zero Fish/Dragonfly,
    // Sparse BSOD Anti-Clash Ducking over Micro Binary, CD-ROM Pads, Origami Boat & Stardust)
    // ========================================================================
    const rgbCss = (arr, a = 1) =>
      `rgba(${round(arr[0] * 255)},${round(arr[1] * 255)},${round(arr[2] * 255)},${clamp(a, 0, 1).toFixed(3)})`;

    function drawCanvas2D(animMs, state, pal, counts) {
      if (!ctx2d) return;
      const w = max(1, canvas.width);
      const h = max(1, canvas.height);
      const aspect = w / h;
      const tSec = animMs * 0.001;
      const ph = tSec * (TAU / WAVE_LOOP_SEC);
      const amb = clamp(Number(state.ambientIntensity ?? 1), 0, 1);
      const spotOn = state.homeGlow !== false ? 1.0 : 0.45;
      const worldToPxX = (wx) => (wx / (aspect * 2.45) + 0.5) * w;
      const worldToPxY = (wy) => (0.5 - wy / (2.45 * PERSPECTIVE_Y)) * h;
      const unitPx = h / (2.45 * PERSPECTIVE_Y);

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
        // 1) Micro-Fine Deep Submerged Binary Bus Layer (Layer B + Layer A + Gliding Comets)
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
              512
            );
            binary2DKey = binKey;
          }
          if (binary2DCanvas) {
            const tileSpan = max(w, h) * 0.46; // Micro-fine scale (~3.5x smaller than sparse BSOD text!)
            ctx2d.save();
            ctx2d.globalAlpha = pal.binGainB * amb * 0.85;
            ctx2d.translate(w * 0.5, h * 0.5);
            ctx2d.rotate(-0.2269);
            const offB = ((tSec * 20) % tileSpan + tileSpan) % tileSpan;
            for (let gx = -2; gx <= 2; gx += 1) {
              for (let gy = -2; gy <= 2; gy += 1) {
                ctx2d.drawImage(binary2DCanvas, gx * tileSpan + offB, gy * tileSpan, tileSpan * 0.72, tileSpan * 0.72);
              }
            }
            ctx2d.restore();

            ctx2d.save();
            ctx2d.globalAlpha = pal.binGainA * amb * 0.78;
            ctx2d.translate(w * 0.5, h * 0.5);
            ctx2d.rotate(-0.3840);
            const offA = ((tSec * 40) % tileSpan + tileSpan) % tileSpan;
            for (let gx = -2; gx <= 2; gx += 1) {
              for (let gy = -2; gy <= 2; gy += 1) {
                ctx2d.drawImage(binary2DCanvas, gx * tileSpan + offA, gy * tileSpan, tileSpan, tileSpan);
              }
            }
            const streakSpan = max(w, h) * 1.4;
            for (let c = 0; c < 3; c += 1) {
              const frac = ((tSec * (0.24 + c * 0.07) + c * 0.37) % 1 + 1) % 1;
              const cx = (frac - 0.5) * streakSpan;
              const cy = (c - 1) * (h * 0.24) + sin(ph + c * 2.1) * 12;
              const bandW = tileSpan * 0.65;
              const bandH = max(12, h * 0.038);
              if (isFn(ctx2d.createLinearGradient)) {
                const lg = ctx2d.createLinearGradient(cx - bandW, cy, cx + bandW * 0.16, cy);
                lg.addColorStop(0, rgbCss(pal.binCometA, 0));
                lg.addColorStop(0.76, rgbCss(pal.binCometA, 0.30 * amb));
                lg.addColorStop(0.92, rgbCss(pal.binCometA, 0.52 * amb));
                lg.addColorStop(1, rgbCss(pal.binCometA, 0));
                ctx2d.fillStyle = lg;
              } else {
                ctx2d.fillStyle = rgbCss(pal.binCometA, 0.22 * amb);
              }
              ctx2d.fillRect(cx - bandW, cy - bandH * 0.5, bandW * 1.16, bandH);
            }
            ctx2d.restore();
          }
        }

        // 2) Sparse Airy Diagonal BSOD Display Text with Soft Optical Anti-Clash Water Cushion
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
              { packed2Channel: false, haloFillCss: rgbCss(pal.spot, 0.94) }
            );
            tintedTextAtlasKey = tintKey;
          }
          if (tintedTextAtlasCanvas) {
            ctx2d.save();
            ctx2d.globalAlpha = pal.textGain * amb * 1.25;
            ctx2d.translate(w * 0.5 + sin(ph) * 5, h * 0.5 + cos(ph) * 4);
            ctx2d.rotate(0.5236);
            const span = max(w, h) * 1.25;
            ctx2d.drawImage(tintedTextAtlasCanvas, -span * 0.5, -span * 0.5, span, span);
            ctx2d.restore();
          }
        }

        // 3) Voronoi-Style Surface Caustics & Broken Hairline Ripple Arcs
        if (isFn(ctx2d.beginPath) && isFn(ctx2d.ellipse || ctx2d.arc)) {
          ctx2d.save();
          ctx2d.lineWidth = max(1, 1.3 * dpr);
          const cols = 10;
          const rows = 7;
          const cellW = w / cols;
          const cellH = h / rows;
          for (let r = 0; r < rows; r += 1) {
            for (let c = 0; c < cols; c += 1) {
              const cx = (c + 0.5 + 0.24 * sin(r * 2.1 + c * 1.7 + ph)) * cellW;
              const cy = (r + 0.5 + 0.24 * cos(c * 2.3 - r * 1.5 + ph)) * cellH;
              const nx = (cx / w - 0.5) * 1.85;
              const ny = (cy / h - 0.5) * 1.95;
              const vig = clamp(1 - hypot(nx, ny), 0, 1);
              if (vig <= 0.04) continue;
              const radX = cellW * (0.42 + 0.06 * sin(ph + c + r));
              const radY = cellH * (0.38 + 0.05 * cos(ph - c + r));
              ctx2d.strokeStyle = rgbCss(pal.causticB, vig * vig * pal.causticGain * amb * 0.50 * spotOn);
              ctx2d.beginPath();
              if (isFn(ctx2d.ellipse)) ctx2d.ellipse(cx, cy, radX, radY, 0.25 * sin(ph + r), 0, TAU);
              else ctx2d.arc(cx, cy, min(radX, radY), 0, TAU);
              ctx2d.stroke();
            }
          }
          ctx2d.restore();
        }

        if (isFn(ctx2d.beginPath) && isFn(ctx2d.arc)) {
          ctx2d.save();
          ctx2d.lineWidth = max(0.75, 1.0 * dpr);
          for (let i = 0; i < MAX_RIPPLES; i += 1) {
            const rp = eco.ripples[i];
            if (rp.strength <= 0.001 || rp.age > 6.4) continue;
            const rx = worldToPxX(rp.x);
            const ry = worldToPxY(rp.y);
            const ageFade = clamp(rp.age / 0.22, 0, 1) * clamp((6.4 - rp.age) / 5.0, 0, 1);
            for (let k = 0; k < 2; k += 1) {
              const ringR = (rp.age * 0.32 - k * 0.14) * unitPx;
              if (ringR <= 10) continue;
              const alpha = ageFade * rp.strength * (1 - k * 0.35) * pal.rippleGain * amb * 0.50;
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

        // 4) Peripheral Iridescent Optical CD-ROM Lily Pads + Porcelain Lotus Blossom
        if (isFn(ctx2d.beginPath) && isFn(ctx2d.arc)) {
          for (let i = 0; i < counts.cdPads; i += 1) {
            const pad = eco.cdPads[i];
            const cx = worldToPxX(pad.x);
            const cy = worldToPxY(pad.y);
            const rad = pad.radius * unitPx;
            ctx2d.save();
            ctx2d.translate(cx, cy);
            if (isFn(ctx2d.scale)) ctx2d.scale(1, 1 / PERSPECTIVE_Y);
            // Soft pearlescent water-glow bloom + pulsing contact halo
            if (isFn(ctx2d.createRadialGradient)) {
              const bgBloom = ctx2d.createRadialGradient(0, 0, rad * 0.72, 0, 0, rad * 1.55);
              bgBloom.addColorStop(0, rgbCss(pal.cdTint, (pal.isLight > 0.5 ? 0.24 : 0.34) * amb));
              bgBloom.addColorStop(1, rgbCss(pal.cdTint, 0));
              ctx2d.fillStyle = bgBloom;
              ctx2d.beginPath();
              ctx2d.arc(0, 0, rad * 1.55, 0, TAU);
              ctx2d.fill();
            }
            ctx2d.strokeStyle = rgbCss(pal.spark, 0.24 * amb);
            ctx2d.lineWidth = max(0.8, 1.0 * dpr);
            ctx2d.beginPath();
            ctx2d.arc(0, 0, rad * (1.16 + 0.06 * sin(tSec * 2.0 + pad.pulsePhase * TAU)), 0, TAU);
            ctx2d.stroke();
            // Luminous translucent pearlescent disc with lily notch & spindle hole
            ctx2d.fillStyle = rgbCss(pal.cdTint, (pal.isLight > 0.5 ? 0.66 : 0.74) * amb);
            ctx2d.beginPath();
            ctx2d.arc(0, 0, rad, pad.notchAngle + 0.14, pad.notchAngle + TAU - 0.14);
            ctx2d.lineTo(0, 0);
            ctx2d.closePath();
            ctx2d.fill();
            // Restrained pastel prism flares (ice-cyan + pearl-lavender, never neon rainbow!)
            ctx2d.strokeStyle = `rgba(190, 236, 255, ${0.34 * amb})`;
            ctx2d.lineWidth = max(2, rad * 0.24);
            ctx2d.beginPath();
            ctx2d.arc(0, 0, rad * 0.66, pad.diffractPhase, pad.diffractPhase + 0.68);
            ctx2d.stroke();
            ctx2d.strokeStyle = `rgba(235, 216, 255, ${0.26 * amb})`;
            ctx2d.beginPath();
            ctx2d.arc(0, 0, rad * 0.66, pad.diffractPhase + PI, pad.diffractPhase + PI + 0.68);
            ctx2d.stroke();
            // Center spindle hole cutout & delicate frosted clamping ring
            ctx2d.fillStyle = rgbCss(pal.mid, 0.90);
            ctx2d.beginPath();
            ctx2d.arc(0, 0, rad * 0.16, 0, TAU);
            ctx2d.fill();
            ctx2d.strokeStyle = rgbCss(pal.isLight > 0.5 ? pal.ripple : pal.spark, pal.isLight > 0.5 ? 0.24 : 0.22);
            ctx2d.lineWidth = max(0.9, 1.0 * dpr);
            ctx2d.beginPath();
            ctx2d.arc(0, 0, rad, 0, TAU);
            ctx2d.stroke();
            // Sculpted 3-tier pointed porcelain lotus blossom on hero pad (8 outer + 6 mid + 5 inner)
            if (pad.hasLotus) {
              const drawPointedRing = (count, offsetY, pLen, pW, rotOff, fillCss) => {
                ctx2d.fillStyle = fillCss;
                for (let p = 0; p < count; p += 1) {
                  const a = (p / count) * TAU + rotOff;
                  ctx2d.save();
                  ctx2d.translate(rad * 0.17, -rad * (0.16 + offsetY));
                  ctx2d.rotate(a);
                  ctx2d.beginPath();
                  ctx2d.moveTo(rad * 0.04, 0);
                  if (isFn(ctx2d.quadraticCurveTo)) {
                    ctx2d.quadraticCurveTo(pLen * 0.45, -pW, pLen, 0);
                    ctx2d.quadraticCurveTo(pLen * 0.45, pW, rad * 0.04, 0);
                  } else {
                    ctx2d.lineTo(pLen, 0);
                    ctx2d.lineTo(pLen * 0.45, pW);
                  }
                  ctx2d.closePath();
                  ctx2d.fill();
                  ctx2d.restore();
                }
              };
              drawPointedRing(8, 0.0, rad * 0.58, rad * 0.14, 0.19, rgbCss(pal.petalTip, 0.88 * amb));
              drawPointedRing(6, 0.05, rad * 0.43, rad * 0.12, 0.56, rgbCss(pal.petalBase, 0.92 * amb));
              drawPointedRing(5, 0.09, rad * 0.27, rad * 0.09, 0.92, `rgba(255, 245, 250, ${0.95 * amb})`);
              if (isFn(ctx2d.createRadialGradient)) {
                const heartG = ctx2d.createRadialGradient(rad * 0.17, -rad * 0.25, 0, rad * 0.17, -rad * 0.25, rad * 0.15);
                heartG.addColorStop(0, `rgba(255, 242, 224, ${0.72 * amb})`);
                heartG.addColorStop(1, 'rgba(255, 242, 224, 0)');
                ctx2d.fillStyle = heartG;
                ctx2d.beginPath();
                ctx2d.arc(rad * 0.17, -rad * 0.25, rad * 0.15, 0, TAU);
                ctx2d.fill();
              }
            }
            ctx2d.restore();
          }

          // 5) Lone Folded Porcelain Origami Paper Boat + V-Wake
          if (counts.boat > 0) {
            const bt = eco.boat;
            const bx = worldToPxX(bt.x);
            const by = worldToPxY(bt.y);
            const bLen = bt.scale * unitPx;
            ctx2d.save();
            ctx2d.translate(bx, by);
            ctx2d.rotate(-(bt.heading + bt.rockTilt * 0.12));
            // Subtle V-wake
            ctx2d.strokeStyle = rgbCss(pal.ripple, 0.28 * amb);
            ctx2d.lineWidth = max(0.8, 1.1 * dpr);
            ctx2d.beginPath();
            ctx2d.moveTo(-bLen * 0.2, 0);
            ctx2d.lineTo(-bLen * 1.45, -bLen * 0.45);
            ctx2d.moveTo(-bLen * 0.2, 0);
            ctx2d.lineTo(-bLen * 1.45, bLen * 0.45);
            ctx2d.stroke();
            // Folded diamond hull
            ctx2d.fillStyle = rgbCss(pal.boat, 0.90 * amb);
            ctx2d.beginPath();
            ctx2d.moveTo(bLen * 0.60, 0);
            ctx2d.lineTo(0, -bLen * 0.26);
            ctx2d.lineTo(-bLen * 0.60, 0);
            ctx2d.lineTo(0, bLen * 0.26);
            ctx2d.closePath();
            ctx2d.fill();
            // Shaded lower facet + central triangular sail
            ctx2d.fillStyle = rgbCss(pal.boatBounce, 0.34 * amb);
            ctx2d.beginPath();
            ctx2d.moveTo(bLen * 0.60, 0);
            ctx2d.lineTo(-bLen * 0.60, 0);
            ctx2d.lineTo(0, bLen * 0.26);
            ctx2d.closePath();
            ctx2d.fill();
            ctx2d.fillStyle = rgbCss(pal.boat, 0.95 * amb);
            ctx2d.beginPath();
            ctx2d.moveTo(-bLen * 0.22, 0);
            ctx2d.lineTo(0, -bLen * 0.32);
            ctx2d.lineTo(bLen * 0.22, 0);
            ctx2d.closePath();
            ctx2d.fill();
            ctx2d.restore();
          }

          // 6) Drifting Rose-Blush Petals & Peripheral Twilight Stardust Pinpoints
          for (let i = 0; i < counts.petals; i += 1) {
            const pt = eco.petals[i];
            const px = worldToPxX(pt.x);
            const py = worldToPxY(pt.y);
            const pr = pt.scale * unitPx;
            ctx2d.save();
            ctx2d.translate(px, py);
            ctx2d.rotate(-pt.yaw);
            ctx2d.fillStyle = rgbCss(pal.petalTip, pal.petalAlpha * amb);
            ctx2d.beginPath();
            if (isFn(ctx2d.ellipse)) ctx2d.ellipse(0, 0, pr * 0.56, pr * 0.25, 0, 0, TAU);
            else ctx2d.arc(0, 0, pr * 0.35, 0, TAU);
            ctx2d.fill();
            ctx2d.restore();
          }
          for (let s = 0; s < STARDUST_COUNT; s += 1) {
            const ang = (s / STARDUST_COUNT) * TAU + 0.31;
            const ringR = 0.38 + 0.09 * sin(s * 3.7);
            const sx = w * (0.5 + cos(ang) * ringR);
            const sy = h * (0.5 + sin(ang) * ringR - ((tSec * 0.015 + s * 0.07) % 0.08));
            const tw = 0.35 + 0.65 * (0.5 + 0.5 * sin(tSec * 1.4 + s * 2.3));
            ctx2d.fillStyle = rgbCss(pal.stardust, tw * pal.stardustGain * counts.stardustMul * amb * 0.72);
            ctx2d.beginPath();
            ctx2d.arc(sx, sy, max(1.0, (1.2 + (s % 3) * 0.45) * dpr), 0, TAU);
            ctx2d.fill();
          }
        }
      }

      ctx2d.restore();
    }

    // ========================================================================
    // Main Draw Entrypoint (WebGL2/WebGL1 or Canvas2D)
    // ========================================================================
    function draw(animMs, state = {}, still = false) {
      if (disposed || contextLost) return;
      const t0 = typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now();
      const themeKey = state.theme || lastThemeKey || 'obsidian-dark';
      lastThemeKey = themeKey;
      const pal = resolvePalette(themeKey);
      const perfMode = state.perfMode || 'balanced';
      const counts = perfTierCounts(perfMode);
      const aspect = max(1, cssW) / max(1, cssH);

      activeRipplesCount = eco.step(animMs, aspect, Boolean(still));

      if (gl && prog && uLoc) {
        const bw = max(1, canvas.width);
        const bh = max(1, canvas.height);
        gl.viewport(0, 0, bw, bh);
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
        if (aPosLoc >= 0) {
          gl.enableVertexAttribArray(aPosLoc);
          gl.vertexAttribPointer(aPosLoc, 2, gl.FLOAT, false, 0, 0);
        }

        const amb = clamp(Number(state.ambientIntensity ?? 1), 0, 1);
        const spotStrength = state.homeGlow !== false ? 1.0 : 0.42;

        gl.uniform2f(uLoc.resolution, bw, bh);
        gl.uniform1f(uLoc.time, animMs * 0.001);
        gl.uniform1f(uLoc.ambient, amb);
        gl.uniform1f(uLoc.spotStrength, spotStrength);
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
        gl.uniform3f(uLoc.colPetalTip, pal.petalTip[0], pal.petalTip[1], pal.petalTip[2]);
        gl.uniform3f(uLoc.colPetalBase, pal.petalBase[0], pal.petalBase[1], pal.petalBase[2]);
        gl.uniform3f(uLoc.colCdTint, pal.cdTint[0], pal.cdTint[1], pal.cdTint[2]);
        gl.uniform3f(uLoc.colBoat, pal.boat[0], pal.boat[1], pal.boat[2]);
        gl.uniform3f(uLoc.colBoatBounce, pal.boatBounce[0], pal.boatBounce[1], pal.boatBounce[2]);
        gl.uniform3f(uLoc.colStardust, pal.stardust[0], pal.stardust[1], pal.stardust[2]);
        gl.uniform3f(uLoc.colBinBaseB, pal.binBaseB[0], pal.binBaseB[1], pal.binBaseB[2]);
        gl.uniform3f(uLoc.colBinCometB, pal.binCometB[0], pal.binCometB[1], pal.binCometB[2]);
        gl.uniform3f(uLoc.colBinBaseA, pal.binBaseA[0], pal.binBaseA[1], pal.binBaseA[2]);
        gl.uniform3f(uLoc.colBinCometA, pal.binCometA[0], pal.binCometA[1], pal.binCometA[2]);
        gl.uniform4f(uLoc.binParams, pal.binGainA, pal.binGainB, pal.binCometGlow, 1.0);
        gl.uniform4f(uLoc.gains, pal.causticGain, pal.textGain, pal.rippleGain, pal.stardustGain * counts.stardustMul);
        gl.uniform4f(uLoc.ecoParams, pal.petalAlpha, counts.cdPads, counts.petals, counts.boat);

        for (let i = 0; i < MAX_RIPPLES; i += 1) {
          const r = eco.ripples[i];
          const o = i * 4;
          uRipplesBuf[o] = r.x;
          uRipplesBuf[o + 1] = r.y;
          uRipplesBuf[o + 2] = r.age;
          uRipplesBuf[o + 3] = r.strength;
        }
        gl.uniform4fv(uLoc.ripples, uRipplesBuf);

        for (let i = 0; i < MAX_CD_PADS; i += 1) {
          const pad = eco.cdPads[i];
          const o = i * 4;
          uCdPadsBuf[o] = pad.x;
          uCdPadsBuf[o + 1] = pad.y;
          uCdPadsBuf[o + 2] = pad.radius;
          uCdPadsBuf[o + 3] = pad.notchAngle;
          uCdMetaBuf[o] = pad.diffractPhase;
          uCdMetaBuf[o + 1] = pad.hasLotus;
          uCdMetaBuf[o + 2] = pad.rockTilt;
          uCdMetaBuf[o + 3] = pad.pulsePhase;
        }
        gl.uniform4fv(uLoc.cdPads, uCdPadsBuf);
        gl.uniform4fv(uLoc.cdMeta, uCdMetaBuf);

        gl.uniform4f(uLoc.boat, eco.boat.x, eco.boat.y, eco.boat.heading, eco.boat.scale);
        gl.uniform4f(uLoc.boatMeta, eco.boat.rockTilt, eco.boat.wakeStrength, eco.boat.bob, counts.boat);

        for (let i = 0; i < MAX_PETALS; i += 1) {
          const pt = eco.petals[i];
          const o = i * 4;
          uPetalsBuf[o] = pt.x;
          uPetalsBuf[o + 1] = pt.y;
          uPetalsBuf[o + 2] = pt.yaw;
          uPetalsBuf[o + 3] = pt.scale;
        }
        gl.uniform4fv(uLoc.petals, uPetalsBuf);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textTex);
        gl.uniform1i(uLoc.textTex, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, binaryTex);
        gl.uniform1i(uLoc.binaryTex, 1);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else if (ctx2d) {
        drawCanvas2D(animMs, state, pal, counts);
      }

      const t1 = typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now();
      lastFrameMs = max(0, +(t1 - t0).toFixed(3));
      avgFrameMs = drawCalls === 0 ? lastFrameMs : +(avgFrameMs * 0.88 + lastFrameMs * 0.12).toFixed(3);
      drawCalls += 1;
    }

    function resize(nextCssW, nextCssH, nextDpr) {
      if (disposed) return;
      cssW = max(1, round(Number(nextCssW) || cssW));
      cssH = max(1, round(Number(nextCssH) || cssH));
      if (nextDpr !== undefined) dpr = clamp(Number(nextDpr) || 1, 0.5, 1.5);
      applyCanvasSize();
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
      if (gl && isFn(canvas.removeEventListener)) {
        safeTry(() => canvas.removeEventListener('webglcontextlost', onCtxLost, false));
        safeTry(() => canvas.removeEventListener('webglcontextrestored', onCtxRestored, false));
      }
      cleanupGlResources(Boolean(loseContext));
      gl = null;
      ctx2d = null;
      if (textAtlasCanvas) {
        safeTry(() => {
          textAtlasCanvas.width = 0;
          textAtlasCanvas.height = 0;
        });
        textAtlasCanvas = null;
      }
      if (binaryAtlasCanvas) {
        safeTry(() => {
          binaryAtlasCanvas.width = 0;
          binaryAtlasCanvas.height = 0;
        });
        binaryAtlasCanvas = null;
      }
      if (tintedTextAtlasCanvas) {
        safeTry(() => {
          tintedTextAtlasCanvas.width = 0;
          tintedTextAtlasCanvas.height = 0;
        });
        tintedTextAtlasCanvas = null;
        tintedTextAtlasKey = '';
      }
      if (binary2DCanvas) {
        safeTry(() => {
          binary2DCanvas.width = 0;
          binary2DCanvas.height = 0;
        });
        binary2DCanvas = null;
        binary2DKey = '';
      }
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
        cdPadCount: eco.cdPads.length,
        origamiBoatActive: eco.boat.active,
        petalCount: eco.petals.length,
        stardustCount: STARDUST_COUNT,
        width: cssW,
        height: cssH,
        backingWidth: canvas.width || 0,
        backingHeight: canvas.height || 0,
        binaryAtlasSize: binaryAtlasCanvas ? binaryAtlasCanvas.width : (binary2DCanvas ? binary2DCanvas.width : 0),
        hasBinaryTex: Boolean(binaryTex || binary2DCanvas),
        dpr,
        theme: lastThemeKey,
      }),
      dispose,
    };
  }

  const api = {
    MAX_RIPPLES,
    MAX_CD_PADS,
    MAX_PETALS,
    STARDUST_COUNT,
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
