// Obsidian Prism — "Lotus Pond" Flowing Water Background Engine (Stage 4: Pass 5.3/6 Deep Kernel Bitstream Buses)
// Pure zero-dependency WebGL2 / WebGL1 single-pass GLSL shader + graceful Canvas2D fallback.
// Optical Z-Stacking Order (bottom -> top):
//   1) Oblique-perspective elliptical deep-water pool gradient with restful negative-space corners
//   2) 2-Layer Deep Submerged Kernel Bitstream Buses (Layer B abyssal micro-matrix + Layer A counter-angled
//      0/1 & 0x...: buses, hardware bus rails, asynchronous gliding ice-cyan comet packets, liquid current corridors)
//   3) Mid-water C1 Snell-refracted diagonal monospace BSOD floor text with caustic-stroke sparkles
//   4) Deep-water diffused + refracted curved fish silhouettes beneath caustics (swerve & trail wake micro-ripples)
//   5) Strictly single-layer smooth Voronoi (F1 - Smooth F1) rounded pebble caustic web with vein-only meniscus union
//   6) Organically swell-warped, broken-arc hairline concentric ripples with tapered ink-wash endpoints
//   7) Tight silky liquid-ribbon wave-slope specular sheen (zero fuzzy oval fog blobs)
//   8) Sculpted translucent floating lotus petals, breathing water motes, and a peripheral gossamer dragonfly
// Zero innerHTML writes. 100% clean GL/DOM/timer resource disposal with zero leaks.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : window);
  if (!G) return;

  const M = Math;
  const { sin, cos, sqrt, abs, min, max, floor, ceil, round, hypot, atan2, PI } = M;
  const TAU = PI * 2;

  const MAX_RIPPLES = 8;
  const MAX_FISH = 5;
  const MAX_PETALS = 3;
  const MAX_MOTES = 7;
  const WAVE_LOOP_SEC = 8.0; // Calm 8.0s periodic wave rhythm
  const PERSPECTIVE_Y = 1.15; // Gentle oblique overhead pond perspective foreshortening

  // Exact 4-frequency traveling swells (irrational angular spacing, calm organic ocean-pond breath)
  const WAVE_SWELLS = Object.freeze([
    Object.freeze({ dx: 0.882948, dy: 0.469472, k: 2.40, cyc: 2.0, amp: 0.0175 }),
    Object.freeze({ dx: 0.615661, dy: -0.788011, k: 3.70, cyc: 3.0, amp: 0.0105 }),
    Object.freeze({ dx: -0.342020, dy: 0.939693, k: 5.40, cyc: 4.0, amp: 0.0052 }),
    Object.freeze({ dx: -0.766044, dy: -0.642788, k: 7.60, cyc: 5.0, amp: 0.0042 }),
  ]);

  // Evocative BSOD & serene kernel-pond monospace floor snippets (strictly generic, zero personal info)
  const POND_TEXT_SNIPPETS = Object.freeze([
    'A problem has been detected and the pond has paused to preserve calm.',
    'The reflection seems to be guided by the following module: LOTUSWAVE.SYS',
    'PAGE_FAULT_IN_NONPAGED_AREA',
    'If this is the first time you have seen this quiet tide, let the ripples settle.',
    'If this surface shimmers again, follow these steps:',
    'Check to make sure every surface wave and caustic lens is smoothly aligned.',
    'Disable harsh glare options such as noise or visual clutter.',
    'Checking memory channels across deep sapphire waters...',
    'Technical information:',
    '*** STOP: 0x00000050 (0xFD3094C2, 0x00000001, 0xF8BFE617, 0x00000000)',
    '*** SPCMDCON.SYS - Address FBFE7617 base at FBFE5000, DateStamp 3d6dd67c',
    'Begin gentle resonance of fluid memory: 0x0000007E (0xC0000005, 0xF8BFE617)',
    'If quietude continues, drift softly along the midnight horizon.',
  ]);

  // Four refined IDE-grade water personalities (distinct poetic mood, crystal legibility)
  const PALETTES = Object.freeze({
    // 1) Classic BSOD Electric Cobalt-Ultramarine Night Pond (deep restful midnight corners, electric sapphire heart)
    'obsidian-dark': Object.freeze({
      isLight: 0.0,
      corner: [0.008, 0.014, 0.104],
      mid: [0.016, 0.052, 0.305],
      spot: [0.032, 0.114, 0.495],
      causticA: [0.110, 0.285, 0.785],
      causticB: [0.245, 0.525, 0.990],
      ripple: [0.340, 0.675, 1.000],
      spark: [0.640, 0.875, 1.000],
      textA: [0.350, 0.485, 0.900],
      textB: [0.715, 0.815, 1.000],
      fishA: [0.135, 0.440, 0.945],
      fishB: [0.068, 0.225, 0.690],
      petalTip: [0.975, 0.720, 0.840],
      petalBase: [0.995, 0.950, 0.968],
      mote: [0.720, 0.915, 1.000],
      dragonfly: [0.780, 0.855, 1.000],
      binBaseB: [0.058, 0.178, 0.845],
      binCometB: [0.148, 0.385, 0.990],
      binBaseA: [0.072, 0.245, 0.895],
      binCometA: [0.355, 0.810, 1.000],
      binGainB: 0.31,
      binGainA: 0.50,
      binCometGlow: 0.24,
      causticGain: 0.58,
      textGain: 0.30,
      rippleGain: 0.34,
      fishAlpha: 0.30,
      petalAlpha: 0.62,
      moteGain: 0.50,
      cssBg: '#02051b',
    }),
    // 2) Moonlit Ink-Indigo & Warm Amber Pond (deep nocturnal indigo-charcoal basin + silver/warm-amber moonlight caustics)
    'warm-dark': Object.freeze({
      isLight: 0.0,
      corner: [0.026, 0.032, 0.064],
      mid: [0.052, 0.068, 0.126],
      spot: [0.088, 0.108, 0.180],
      causticA: [0.335, 0.395, 0.520],
      causticB: [0.785, 0.585, 0.375],
      ripple: [0.855, 0.735, 0.560],
      spark: [0.985, 0.895, 0.715],
      textA: [0.525, 0.540, 0.590],
      textB: [0.850, 0.760, 0.615],
      fishA: [0.240, 0.345, 0.485],
      fishB: [0.455, 0.355, 0.270],
      petalTip: [0.965, 0.745, 0.680],
      petalBase: [0.990, 0.945, 0.900],
      mote: [0.995, 0.865, 0.590],
      dragonfly: [0.925, 0.870, 0.775],
      binBaseB: [0.108, 0.155, 0.315],
      binCometB: [0.225, 0.325, 0.505],
      binBaseA: [0.225, 0.335, 0.505],
      binCometA: [0.705, 0.855, 0.935],
      binGainB: 0.26,
      binGainA: 0.42,
      binCometGlow: 0.15,
      causticGain: 0.56,
      textGain: 0.28,
      rippleGain: 0.32,
      fishAlpha: 0.28,
      petalAlpha: 0.58,
      moteGain: 0.46,
      cssBg: '#07080f',
    }),
    // 3) Sunlit Crystal Azure Lotus Pond (pure spring-water sky azure + crisp luminous sunlit caustic veins, zero grey)
    'crystal-light': Object.freeze({
      isLight: 1.0,
      corner: [0.916, 0.954, 0.992],
      mid: [0.818, 0.904, 0.985],
      spot: [0.735, 0.865, 0.982],
      causticA: [0.180, 0.515, 0.905],
      causticB: [0.995, 1.000, 1.000],
      ripple: [0.175, 0.485, 0.865],
      spark: [1.000, 1.000, 1.000],
      textA: [0.285, 0.465, 0.755],
      textB: [0.165, 0.360, 0.685],
      fishA: [0.170, 0.445, 0.835],
      fishB: [0.275, 0.540, 0.865],
      petalTip: [0.960, 0.625, 0.755],
      petalBase: [1.000, 0.965, 0.978],
      mote: [1.000, 0.990, 0.945],
      dragonfly: [0.420, 0.535, 0.910],
      binBaseB: [0.495, 0.675, 0.915],
      binCometB: [0.320, 0.580, 0.905],
      binBaseA: [0.240, 0.515, 0.875],
      binCometA: [0.055, 0.610, 0.855],
      binGainB: 0.17,
      binGainA: 0.32,
      binCometGlow: 0.15,
      causticGain: 0.92,
      textGain: 0.28,
      rippleGain: 0.38,
      fishAlpha: 0.21,
      petalAlpha: 0.74,
      moteGain: 0.40,
      cssBg: '#ebf4fd',
    }),
    // 4) Morning Celadon Porcelain Pond (warm rice-paper ivory corners + refined Song-celadon water-jade caustics & warm sun glint)
    'alabaster-light': Object.freeze({
      isLight: 1.0,
      corner: [0.952, 0.942, 0.908],
      mid: [0.858, 0.916, 0.880],
      spot: [0.785, 0.884, 0.842],
      causticA: [0.195, 0.530, 0.468],
      causticB: [1.000, 0.992, 0.952],
      ripple: [0.185, 0.495, 0.440],
      spark: [1.000, 0.992, 0.955],
      textA: [0.310, 0.465, 0.415],
      textB: [0.205, 0.385, 0.335],
      fishA: [0.210, 0.465, 0.415],
      fishB: [0.335, 0.530, 0.468],
      petalTip: [0.950, 0.645, 0.695],
      petalBase: [0.998, 0.968, 0.948],
      mote: [0.998, 0.940, 0.760],
      dragonfly: [0.330, 0.560, 0.535],
      binBaseB: [0.545, 0.680, 0.648],
      binCometB: [0.365, 0.575, 0.540],
      binBaseA: [0.275, 0.520, 0.480],
      binCometA: [0.105, 0.585, 0.555],
      binGainB: 0.16,
      binGainA: 0.30,
      binCometGlow: 0.14,
      causticGain: 0.90,
      textGain: 0.27,
      rippleGain: 0.37,
      fishAlpha: 0.20,
      petalAlpha: 0.72,
      moteGain: 0.38,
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
      // Golden-ratio + seeded byte phase IDs (16..240) so adjacent lanes have distinct asynchronous comets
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

  // Build procedural 3-channel Power-Of-Two (1024x1024) kernel bitstream bus atlas:
  //   R = crisp 0/1 & 0x...: monospace bitstream typography
  //   G = delicate horizontal hardware bus-channel border rails & dashed mid-lane dividers
  //   B = flat per-lane deterministic phase ID across the entire lane height (strict >=3px R=0,G=0 vertical gutter!)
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
    const railInset = max(4, round(4 * scale)); // >= 4px away from lane edges so LINEAR never bleeds B phase!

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
          dst[o] = rPx[o + 3];       // R: crisp binary glyphs
          dst[o + 1] = gPx[o + 3];   // G: hardware bus rails
          dst[o + 2] = bVal;         // B: flat per-lane phase ID
          dst[o + 3] = 255;          // A: opaque
        }
      }
      outCtx.putImageData(packed, 0, 0);
      safeTry(() => { rCanvas.width = 0; rCanvas.height = 0; });
      safeTry(() => { gCanvas.width = 0; gCanvas.height = 0; });
      return out;
    }

    // Lightweight fallback for minimal mock 2D contexts without ImageData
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

  // Render a themed 2D binary bus tile for Canvas2D fallback (zero external assets, cached per theme)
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
    const fontPx = max(9, round(19 * scale));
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

  // Generate power-of-two offscreen Courier monospace floor atlas once (crisp oblique readability, airy breathing gaps)
  function createMonospaceTextAtlas(doc, size = 1024, fillColor = '#FFFFFF', strokeColor = 'rgba(255, 255, 255, 0.72)') {
    const canvas = doc.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = safeTry(() => canvas.getContext('2d'));
    if (!ctx) return canvas;

    ctx.clearRect(0, 0, size, size);
    const scale = size / 2048;
    const fontPx = max(14, round(30 * scale));
    ctx.font = `500 ${fontPx}px "Courier New", Courier, Consolas, "Cascadia Mono", monospace`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = max(0.5, 0.75 * scale);

    const nRows = 28;
    const rowH = size / nRows;
    const charW = fontPx * 0.60;

    for (let r = 0; r < nRows; r += 1) {
      if (r % 7 === 5 || r % 7 === 6) continue;
      const y = round(r * rowH + rowH * 0.24);
      const s1 = POND_TEXT_SNIPPETS[(r * 3 + 1) % POND_TEXT_SNIPPETS.length];
      const s2 = POND_TEXT_SNIPPETS[(r * 7 + 5) % POND_TEXT_SNIPPETS.length];
      const paraIdx = floor(r / 7);
      const inPara = r % 7;
      const x1 = round((((paraIdx * 521 + inPara * 97 + 110) % 740) - 90) * scale);
      ctx.fillText(s1, x1, y);
      if (isFn(ctx.strokeText)) ctx.strokeText(s1, x1, y);
      const gap1 = round((230 + ((r * 197) % 190)) * scale);
      const x2 = round(x1 + s1.length * charW + gap1);
      if (x2 < size - 60 * scale) {
        ctx.fillText(s2, x2, y);
        if (isFn(ctx.strokeText)) ctx.strokeText(s2, x2, y);
      }
    }
    return canvas;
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
uniform vec3 u_colFishA;
uniform vec3 u_colFishB;
uniform vec3 u_colPetalTip;
uniform vec3 u_colPetalBase;
uniform vec3 u_colMote;
uniform vec3 u_colDragonfly;
uniform vec3 u_colBinBaseB;
uniform vec3 u_colBinCometB;
uniform vec3 u_colBinBaseA;
uniform vec3 u_colBinCometA;
uniform vec4 u_binParams;    // x: layerAGain, y: layerBGain, z: cometGlowGain, w: reserved
uniform vec4 u_gains;        // x: causticGain, y: textGain, z: rippleGain, w: fishAlpha
uniform vec4 u_ecoParams;    // x: petalAlpha, y: moteGain, z: fishCount, w: petalCount
uniform float u_moteCount;

uniform sampler2D u_textTex;
uniform sampler2D u_binaryTex;
uniform vec4 u_ripples[${MAX_RIPPLES}]; // xy: pond world center, z: age sec, w: strength (>0 active)
uniform vec4 u_fish[${MAX_FISH}];       // xy: pond world center, z: heading rad, w: swim phase
uniform vec4 u_fishMeta[${MAX_FISH}];   // x: scale, y: toneMix (0..1), z: turnBend, w: alphaMul
uniform vec4 u_petals[${MAX_PETALS}];   // xy: pond world pos, z: yaw rad, w: scale
uniform vec4 u_motes[${MAX_MOTES}];     // xy: pond world pos, z: radius, w: alpha
uniform vec4 u_dragonfly;               // xy: pond world pos, z: heading rad, w: alpha (0 = hidden)
uniform vec4 u_dragonflyMeta;           // x: wingFlap (-1..1), y: scale, z: hoverGlow, w: unused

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

// Deep-water curved fish silhouette SDF returning vec2(softCoreMask, deepScatterHalo)
// Soft feathered submerged edge + dorsal-to-tail depth falloff eliminates paper-cutout look!
vec2 evalFishSubmerged(vec2 p, vec4 fishData, vec4 meta) {
  vec2 d = p - fishData.xy;
  float sc = meta.x;
  float maxR = sc * 1.25;
  if (dot(d, d) > maxR * maxR) return vec2(0.0);

  float ca = cos(-fishData.z);
  float sa = sin(-fishData.z);
  vec2 lp = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca) / max(0.001, sc);

  if (lp.x < -0.98 || lp.x > 0.66 || abs(lp.y) > 0.48) return vec2(0.0);

  float tailFactor = smoothstep(0.42, -0.88, lp.x);
  float spineY = (sin(lp.x * 5.2 - fishData.w) * 0.095 + meta.z * 0.14) * tailFactor;
  float ly = lp.y - spineY;
  float aly = abs(ly);

  float bodyW = 0.0;
  if (lp.x >= 0.14 && lp.x <= 0.56) {
    float u = (lp.x - 0.14) / 0.42;
    bodyW = 0.130 * sqrt(max(0.0, 1.0 - u * u));
  } else if (lp.x >= -0.50 && lp.x < 0.14) {
    float u = (0.14 - lp.x) / 0.64;
    bodyW = mix(0.130, 0.023, pow(max(1e-4, u), 0.88));
  } else if (lp.x >= -0.88 && lp.x < -0.50) {
    float u = (-0.50 - lp.x) / 0.38;
    bodyW = mix(0.023, 0.122, smoothstep(0.0, 0.85, u));
    float notch = 0.036 * smoothstep(0.45, 1.0, u);
    if (aly < notch) bodyW *= 0.25;
  }

  float xSpan = smoothstep(-0.92, -0.78, lp.x) * smoothstep(0.60, 0.48, lp.x);
  float dorsalDepth = mix(0.58, 1.0, smoothstep(-0.85, 0.32, lp.x));

  // Soft water-refracted body core + wider deep-water scatter halo
  float coreMask = smoothstep(bodyW + 0.030, bodyW - 0.022, aly) * xSpan * dorsalDepth;
  float haloMask = smoothstep(bodyW + 0.088, bodyW - 0.015, aly) * smoothstep(-0.96, -0.70, lp.x) * smoothstep(0.64, 0.42, lp.x) * 0.45;

  // Gossamer translucent pectoral fins
  vec2 pf = vec2(lp.x - 0.04, aly - 0.112);
  float pc = 0.82;
  float ps = 0.57;
  vec2 pfr = vec2(pf.x * pc + pf.y * ps, -pf.x * ps + pf.y * pc);
  float finD = length(vec2(pfr.x * 1.15, pfr.y * 2.55));
  float finMask = smoothstep(0.145, 0.065, finD) * 0.42;

  return vec2(clamp(max(coreMask, finMask), 0.0, 1.0), clamp(haloMask, 0.0, 1.0)) * meta.w;
}

// Sculpted floating lotus petal SDF returning vec4(mask, tipT, cuppingShade, rimGlow)
vec4 evalPetalSculpted(vec2 p, vec4 petalData, vec2 waveSlope) {
  vec2 d = p - petalData.xy;
  float sc = petalData.w;
  float maxR = sc * 1.8;
  if (dot(d, d) > maxR * maxR) return vec4(0.0);

  float ca = cos(-petalData.z);
  float sa = sin(-petalData.z);
  vec2 lp = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca) / max(0.001, sc);
  if (lp.x < -0.68 || lp.x > 0.72 || abs(lp.y) > 0.52) return vec4(0.0);

  // Organic curled boat-like lotus petal contour with delicate asymmetric arch
  float t = clamp((lp.x + 0.54) / 1.12, 0.0, 1.0);
  float archY = 0.035 * sin(t * PI_VAL) * (lp.x + 0.1);
  float ly = lp.y - archY;
  float halfW = 0.34 * sin(pow(max(1e-4, t), 0.68) * PI_VAL) * (1.0 - 0.14 * t);
  float edgeDist = halfW - abs(ly);

  float mask = smoothstep(-0.030, 0.026, edgeDist) *
               smoothstep(-0.58, -0.46, lp.x) *
               smoothstep(0.64, 0.50, lp.x);
  if (mask <= 0.001) return vec4(0.0);

  // Soft 3D cupping shade + delicate center vein + curled luminous translucent rim
  float crossU = clamp(abs(ly) / max(0.02, halfW), 0.0, 1.0);
  float vein = exp(-crossU * crossU * 26.0) * 0.16 * sin(t * PI_VAL);
  float tiltLight = clamp(0.5 + dot(vec2(lp.x, ly), waveSlope * 3.5 + vec2(0.35, 0.45)), 0.0, 1.0);
  float cupping = mix(0.84, 1.06, crossU * 0.55 + tiltLight * 0.45) - vein;
  float rimGlow = smoothstep(0.68, 0.98, crossU) * smoothstep(0.08, 0.92, t);
  return vec4(mask, t, cupping, rimGlow);
}

// Restrained gossamer ice-lavender dragonfly SDF returning vec2(bodyMask, wingMask)
vec2 evalDragonfly(vec2 p, vec4 df, vec4 meta) {
  if (df.w <= 0.001) return vec2(0.0);
  vec2 d = p - df.xy;
  float sc = meta.y;
  float maxR = sc * 1.45;
  if (dot(d, d) > maxR * maxR) return vec2(0.0);

  float ca = cos(-df.z);
  float sa = sin(-df.z);
  vec2 lp = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca) / max(0.001, sc);
  if (lp.x < -1.05 || lp.x > 0.65 || abs(lp.y) > 1.15) return vec2(0.0);

  float aly = abs(lp.y);
  // Needle-slender abdomen (-0.95..0.15) + tiny thorax/head (0.15..0.44)
  float bodyW = lp.x > 0.12
    ? mix(0.052, 0.020, smoothstep(0.18, 0.44, lp.x))
    : mix(0.044, 0.014, smoothstep(0.12, -0.92, lp.x));
  float bodyMask = smoothstep(bodyW + 0.018, bodyW - 0.008, aly) *
                   smoothstep(-0.96, -0.88, lp.x) *
                   smoothstep(0.46, 0.36, lp.x);

  // Two pairs of gossamer elongated wings with fluttering span scale & leading-edge costa vein
  float flap = 0.80 + 0.20 * meta.x;
  // Forewing (swept slightly forward)
  vec2 fw = vec2((lp.x - 0.16) * 0.95 - (aly - 0.04) * 0.24, (aly - 0.04) / flap);
  float fwSpan = clamp(fw.y / 0.88, 0.0, 1.0);
  float fwChord = 0.105 * sin(pow(max(1e-4, fwSpan), 0.72) * PI_VAL);
  float fwEdge = fwChord - abs(fw.x);
  float fwFill = smoothstep(-0.016, 0.018, fwEdge) * smoothstep(0.01, 0.07, fwSpan) * smoothstep(1.0, 0.88, fwSpan);
  float fwCosta = smoothstep(0.026, 0.004, abs(fw.x - fwChord * 0.58)) * fwFill;

  // Hindwing (swept slightly aft)
  vec2 hw = vec2((lp.x - 0.01) * 0.95 + (aly - 0.04) * 0.28, (aly - 0.04) / (0.82 + 0.18 * -meta.x));
  float hwSpan = clamp(hw.y / 0.74, 0.0, 1.0);
  float hwChord = 0.098 * sin(pow(max(1e-4, hwSpan), 0.70) * PI_VAL);
  float hwEdge = hwChord - abs(hw.x);
  float hwFill = smoothstep(-0.016, 0.018, hwEdge) * smoothstep(0.01, 0.07, hwSpan) * smoothstep(1.0, 0.88, hwSpan);
  float hwCosta = smoothstep(0.024, 0.004, abs(hw.x - hwChord * 0.55)) * hwFill;

  // Airy translucent wing membrane (0.34) + luminous leading-edge costa vein (0.88)
  float wingMem = max(fwFill, hwFill) * 0.36;
  float wingVein = max(fwCosta, hwCosta) * 0.85;
  return vec2(bodyMask, clamp(max(wingMem, wingVein), 0.0, 1.0));
}

// Smooth asymmetric comet data-packet pulse gliding forward (+U) along each independent bus lane
float evalCometPulse(float busU, float lanePhase, float tSec, float freq, float speed, float phMult, float tailPow) {
  float p = fract(busU * freq - tSec * speed + lanePhase * phMult);
  float tailBase = clamp((p - 0.10) / 0.78, 0.0, 1.0);
  float tail = pow(max(1e-4, tailBase), tailPow) * smoothstep(0.10, 0.125, p);
  float head = smoothstep(0.99, 0.88, p);
  return tail * head;
}

// Evaluate one deep submerged kernel bitstream bus layer: returns vec2(combinedMask, packetCrest)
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
  float glyph = smoothstep(0.08, 0.86, busTex.r);
  float rail = busTex.g;
  float lanePh = busTex.b;

  float p1 = evalCometPulse(busRot.x, lanePh, tSec, pkt1Freq, pkt1Speed, 5.37, 2.3);
  float p2 = evalCometPulse(busRot.x, lanePh, tSec, pkt2Freq, pkt2Speed, 11.13, 3.1);
  float pkt = clamp(p1 + 0.45 * p2, 0.0, 1.0);

  float glyphLum = glyph * mix(steadyFloor, 1.0, pkt);
  float railLum = rail * mix(0.32 * railGain, 0.78 * railGain, pkt);
  return vec2(clamp(glyphLum + railLum, 0.0, 1.0), pkt);
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  // Centered screen-space coordinates + gentle oblique pond perspective foreshortening (PERSP_Y = 1.15)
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
  float radVignette = smoothstep(1.34, 0.42, length(vigP));
  float fgBoost = mix(0.62, 1.06, smoothstep(1.30, -1.15, pw.y));

  // Balanced 3-zone airy submerged text clearings (upper-left, center-right, lower-left; calm breathable center!)
  vec2 fadeP = pw + vec2(0.32, -0.14);
  float fadeN1 = fbm2(fadeP * 0.78 + vec2(0.03 * cos(ph), 0.03 * sin(ph)));
  float fadeN2 = fbm2(fadeP * 1.56 + vec2(9.1, -4.3));
  float fadeMix = mix(fadeN1, fadeN2, 0.34);

  float lobeUL = exp(-dot(pScreen - vec2(-0.84, 0.40), pScreen - vec2(-0.84, 0.40)) * 1.35);
  float lobeCR = exp(-dot(pScreen - vec2(0.70, 0.08), pScreen - vec2(0.70, 0.08)) * 1.20);
  float lobeLL = exp(-dot(pScreen - vec2(-0.46, -0.52), pScreen - vec2(-0.46, -0.52)) * 1.40);
  float clearingField = clamp((lobeUL + lobeCR + lobeLL) * 0.56 + 0.16, 0.0, 1.0);
  float fadeRamp = smoothstep(0.42, 0.66, fadeMix * 0.64 + clearingField * 0.46);

  vec2 txtSpotP = (pScreen - vec2(0.01, -0.03)) * vec2(0.54 / max(1.0, aspect * 0.62), 0.84);
  float txtSpot = smoothstep(1.16, 0.30, length(txtSpotP));

  // -------------------------------------------------------------------------
  // 3. Organically Warped, Broken-Arc Hairline Concentric Ripples (Zero Compass Circles!)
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
    // Swell-coupled organic radius warp so arcs undulate naturally with passing swells
    float lowWarp = (vnoise(pw * 0.92 + rp.xy * 1.8 + vec2(0.05 * cos(ph))) - 0.5) * 0.072;
    float dOrganic = dist + ripWobble * 1.25 + lowWarp + swellH * 2.4;
    float wavePhase = 24.5 * dOrganic - age * 7.6;
    float rCos = cos(wavePhase);
    float rSin = sin(wavePhase);

    // Smooth wave-packet envelope: 2-3 gentle trailing crests, zero center dot
    float trail = front - dist;
    float bandEnv = smoothstep(-0.02, 0.05, trail) * smoothstep(0.50, 0.05, trail);
    float radialFade = smoothstep(0.05, 0.17, dist) * smoothstep(1.42, 0.24, dist);
    float ageFade = smoothstep(0.0, 0.22, age) * smoothstep(6.4, 1.3, age);
    float env = bandEnv * radialFade * ageFade * rp.w;
    if (env <= 0.001) continue;

    // Dual-scale angular + spatial broken-arc mask with tapered ink-wash endpoints (true open breaks, 0% closed ring halo!)
    float ang = atan(diffR.y, diffR.x);
    float rSeed = float(i) * 1.97 + rp.x * 3.1 - rp.y * 2.7;
    float angHarm = 0.5 + 0.32 * sin(ang * 2.0 + rSeed + dist * 2.8 - age * 0.42)
                        + 0.22 * cos(ang * 3.0 - rSeed * 1.35 + ripWobble * 12.0);
    float arcRaw = angHarm * 0.60 + ripBreak * 0.52;
    float arcTaper = smoothstep(0.56, 0.85, arcRaw);
    arcTaper = arcTaper * arcTaper * (3.0 - 2.0 * arcTaper);

    // Razor-delicate hairline crest (broken into 2-3 calligraphic tapering organic arcs!)
    float hair = smoothstep(0.976, 0.999, rCos) * env * arcTaper;
    float men = smoothstep(0.86, 0.994, rCos) * env * mix(0.05, 1.0, arcTaper);

    ringHairTotal = max(ringHairTotal, hair);
    ringMenTotal = min(1.0, ringMenTotal + men);
    ringShimmer += rCos * env * arcTaper * 0.18;

    // Linkage 1: Stronger physical radial flexing of Voronoi caustics as wave fronts glide across!
    ringCausticFlex += rDir * (rSin * env * 0.068);
    // Snell refraction of submerged diagonal text by passing ripple slopes
    ringTxtRefract += rDir * (rSin * env * -0.025);
    // Ultra-subtle micro wave-slope (zero bubble ring glare!)
    ringSlopeGrad += rDir * (-rSin * env * arcTaper * 0.012);
  }

  // -------------------------------------------------------------------------
  // 4. Single-Layer Smooth Voronoi (F1 - Smooth F1) Caustic Web + Vein-Only Meniscus
  // -------------------------------------------------------------------------
  vec2 warpedPos = pw + warpVec * 0.145 + ringCausticFlex + swellGrad * 0.38;
  float cDiff = voronoiCausticDiff(warpedPos * 3.95, ph);

  // Linkage 2: Liquid meniscus union strictly along existing Voronoi veins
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
  float seaVarMask = fadeRamp * spotFalloff * 0.18 * u_spotStrength;
  col = mix(col, u_colSpot * (u_isLight > 0.5 ? 0.96 : 1.12), seaVarMask);

  // -------------------------------------------------------------------------
  // 5B. 2-Layer Deep Submerged Kernel Bitstream Buses + Traveling Ice-Cyan Comets
  //     Strictly BELOW diagonal BSOD text, underwater fish, and Voronoi caustics!
  // -------------------------------------------------------------------------
  float binCorridorN = fbm2(pw * 0.42 + vec2(-0.072 * u_time, 0.030 * u_time));
  float binCorridor = mix(0.36, 1.00, smoothstep(0.28, 0.74, binCorridorN));
  float binOuterVig = mix(0.16, 1.00, smoothstep(1.48, 0.50, length(vigP)));
  float binSpatial = binCorridor * binOuterVig * u_ambient;

  // Subtle liquid wave-refraction warp keeping micro 0/1 & 0x...: prefixes razor crisp
  vec2 binWarpA = swellGrad * 0.13 + warpVec * 0.020 + ringTxtRefract * 0.52;
  vec2 binWarpB = swellGrad * 0.18 + warpVec * 0.028 + ringTxtRefract * 0.38;

  // Layer B: Abyssal Deep Core Micro-Matrix (~2.7x deeper parallax, +13 deg, 1.7x denser, 0.52x slower)
  vec2 busB = evalKernelBusLayer(
    pw, binWarpB, u_time,
    0.22, vec2(0.974370, 0.224951), 0.80, vec2(-0.048, 0.003),
    1.05, 0.18, 1.95, 0.30,
    0.30, 0.46
  );
  vec3 colBinB = mix(u_colBinBaseB, u_colBinCometB, busB.y);
  col = mix(col, colBinB, clamp(busB.x * binSpatial * u_binParams.y, 0.0, 0.65));

  // Layer A: Mid-Deep Parallel Kernel Bitstream Buses (+22 deg counter-angled vs -30 deg BSOD text!)
  vec2 busA = evalKernelBusLayer(
    pw, binWarpA, u_time,
    0.08, vec2(0.927184, 0.374607), 0.47, vec2(-0.092, 0.005),
    1.25, 0.34, 2.35, 0.54,
    0.29, 0.74
  );
  vec3 colBinA = mix(u_colBinBaseA, u_colBinCometA, busA.y);
  float facA = clamp(busA.x * binSpatial * u_binParams.x, 0.0, 0.78);
  col = mix(col, colBinA, facA);
  // Soft luminous ice-cyan / translucent aqua surge right on traveling comet crests
  float cometCrest = busA.x * busA.y * busA.y * binSpatial * u_binParams.z;
  if (u_isLight < 0.5) {
    col += u_colBinCometA * cometCrest;
  } else {
    col = mix(col, u_colBinCometA, clamp(cometCrest * 0.85, 0.0, 0.32));
    col = mix(col, u_colSpark, clamp(cometCrest * 0.35, 0.0, 0.18));
  }

  // -------------------------------------------------------------------------
  // 6. C1-Continuous Snell-Refracted Submerged Diagonal Monospace Text
  // -------------------------------------------------------------------------
  vec2 refractPos = pw + warpVec * 0.056 + vec2(0.075, -0.065) * cDiff + swellGrad * 0.35 + ringTxtRefract;
  vec2 txtU = vec2(0.866025, -0.500000);
  vec2 txtV = vec2(-0.500000, -0.866025);
  vec2 txtUv = vec2(dot(refractPos, txtU), dot(refractPos, txtV)) * 0.30 + vec2(0.46, 0.45);
  float rawGlyph = texture2D(u_textTex, txtUv).a;
  float glyphCrisp = smoothstep(0.20, 0.84, rawGlyph);

  float txtVis = glyphCrisp * fadeRamp * txtSpot * u_gains.y * u_ambient;
  vec3 txtCol = mix(u_colTextA, u_colTextB, txtSpot);
  col = mix(col, txtCol, clamp(txtVis, 0.0, 0.78));

  // Crisp spark_hit where sunlit Voronoi caustic filaments sweep directly across monospace strokes
  float txtSpark = smoothstep(0.28, 0.72, glyphCrisp) * smoothstep(0.28, 0.66, txtSpot * fadeRamp) * ridgeCore * u_ambient;
  if (u_isLight < 0.5) {
    col += u_colSpark * (txtSpark * 0.42);
  } else {
    col = mix(col, u_colSpark, txtSpark * 0.30);
  }

  // -------------------------------------------------------------------------
  // 7. Deep-Water Diffused & Refracted Fish Silhouettes (STRICTLY BELOW Caustics!)
  // -------------------------------------------------------------------------
  vec2 fishRefractP = pw + swellGrad * 0.19 + ringTxtRefract * 0.70;
  for (int i = 0; i < ${MAX_FISH}; i++) {
    if (float(i) >= u_ecoParams.z) break;
    // Soft deep-water floor shadow slightly offset beneath the fish
    vec2 fSh = evalFishSubmerged(fishRefractP - vec2(0.016, -0.022), u_fish[i], u_fishMeta[i]);
    if (fSh.y > 0.001) {
      float shMul = fSh.y * u_gains.w * radVignette * u_ambient * (u_isLight > 0.5 ? 0.14 : 0.24);
      col *= (1.0 - clamp(shMul, 0.0, 0.28));
    }
    vec2 fm = evalFishSubmerged(fishRefractP, u_fish[i], u_fishMeta[i]);
    if (fm.x > 0.001 || fm.y > 0.001) {
      vec3 fCol = mix(u_colFishA, u_colFishB, u_fishMeta[i].y);
      // Blend wide water-scattering halo first, then soft refracted dorsal body
      float hAlpha = fm.y * u_gains.w * 0.42 * radVignette * u_ambient;
      float cAlpha = fm.x * u_gains.w * radVignette * u_ambient;
      col = mix(col, mix(col, fCol, 0.65), clamp(hAlpha, 0.0, 0.30));
      col = mix(col, fCol, clamp(cAlpha, 0.0, 0.48));
    }
  }

  // -------------------------------------------------------------------------
  // 8. Surface Optical Layer: Voronoi Caustics + Hairline Ripples + Silky Ribbon Specular
  // -------------------------------------------------------------------------
  float ringStr = ringHairTotal * radVignette * u_gains.z * u_ambient;
  float interStr = ridge * (ringHairTotal * 0.72 + ringMenTotal * 0.32) * radVignette * u_ambient;

  // High-frequency capillary wave perturbation + sharp silky ribbon specular (ZERO fuzzy oval blobs!)
  float capA = sin(dot(pw, vec2(11.4, -7.8)) - 4.0 * ph + warpVec.x * 3.0);
  float capB = cos(dot(pw, vec2(-8.6, 13.2)) - 5.0 * ph + warpVec.y * 3.0);
  vec2 capGrad = vec2(capA * 0.022 - capB * 0.016, capB * 0.022 + capA * 0.014);

  vec2 totalSlope = swellGrad + ringSlopeGrad + capGrad;
  vec3 surfN = normalize(vec3(-totalSlope.x * 1.55, -totalSlope.y * 1.55, 1.0));
  vec3 halfV = normalize(vec3(0.115, -0.095, 0.9888));
  float specS = smoothstep(0.9964, 0.9999, dot(surfN, halfV));
  float specRaw = specS * specS * specS;
  // Confine specular strictly to crisp wave crests & caustic filament edges (silk ribbon shimmer, never hazy fog!)
  float ribbonGate = (0.20 + 0.80 * ridgeSoft) * smoothstep(0.002, 0.028, swellH + 0.009);
  float glint = specRaw * ribbonGate * radVignette * u_ambient;

  if (u_isLight < 0.5) {
    vec3 webCol = mix(u_colCausticA, u_colCausticB, webPatch);
    col += webCol * (ridge * webEnv * u_gains.x * u_ambient);
    // Restrained delicate broken hairline water arcs
    col += u_colRipple * (ringStr * 0.42);
    // Crisp ice-blue intersection sparks where ripple crests bend & cross Voronoi veins
    col += u_colSpark * (interStr * 0.54);
    col += u_colSpark * (glint * 0.52);
  } else {
    float webAlpha = ridgeSoft * webEnv * u_gains.x * u_ambient;
    col = mix(col, u_colCausticA, clamp(webAlpha * 0.48, 0.0, 0.56));
    col = mix(col, u_colCausticB, clamp(ridgeCore * webEnv * u_gains.x * u_ambient * 0.72, 0.0, 0.80));
    col = mix(col, u_colRipple, clamp(ringStr * 0.58, 0.0, 0.46));
    col = mix(col, u_colSpark, clamp(interStr * 0.48 + glint * 0.60, 0.0, 0.72));
  }

  // -------------------------------------------------------------------------
  // 9. Sculpted Translucent Floating Lotus Petals, Breathing Motes & Peripheral Dragonfly
  // -------------------------------------------------------------------------
  for (int i = 0; i < ${MAX_PETALS}; i++) {
    if (float(i) >= u_ecoParams.w) break;
    // Soft wave-shifted water cast shadow & subtle contact meniscus beneath petal
    vec2 shOff = vec2(0.014, -0.018) + swellGrad * 0.035;
    vec4 shRes = evalPetalSculpted(pw - shOff, u_petals[i], swellGrad);
    if (shRes.x > 0.001) {
      float shAmt = shRes.x * u_ecoParams.x * 0.24 * radVignette * u_ambient;
      col *= (1.0 - shAmt);
    }
    vec4 pRes = evalPetalSculpted(pw, u_petals[i], swellGrad);
    if (pRes.x > 0.001) {
      vec3 pCol = mix(u_colPetalBase, u_colPetalTip, smoothstep(0.22, 0.90, pRes.y)) * pRes.z;
      pCol = mix(pCol, vec3(1.0), pRes.w * 0.26);
      float pAlpha = pRes.x * u_ecoParams.x * radVignette * u_ambient;
      col = mix(col, clamp(pCol, 0.0, 1.0), clamp(pAlpha, 0.0, 0.78));
    }
  }

  for (int i = 0; i < ${MAX_MOTES}; i++) {
    if (float(i) >= u_moteCount) break;
    vec4 mt = u_motes[i];
    vec2 dm = pw - mt.xy;
    float rMax = mt.z * 4.2;
    if (dot(dm, dm) > rMax * rMax) continue;
    float dM = length(dm) / max(0.0005, mt.z);
    float glowM = exp(-dM * dM * 1.55) * mt.w * u_ecoParams.y * radVignette * u_ambient;
    if (u_isLight < 0.5) {
      col += u_colMote * glowM;
    } else {
      col = mix(col, u_colMote, clamp(glowM * 0.72, 0.0, 0.62));
    }
  }

  // Gossamer translucent ice-lavender dragonfly gliding briefly along peripheral open space
  if (u_dragonfly.w > 0.001 && u_ambient > 0.05) {
    // Soft elevated shadow on water below the hovering dragonfly
    vec2 dfSh = evalDragonfly(pw - vec2(0.032, -0.044), u_dragonfly, u_dragonflyMeta);
    float dfShA = max(dfSh.x, dfSh.y * 0.55) * u_dragonfly.w * 0.18 * u_ambient;
    if (dfShA > 0.001) col *= (1.0 - dfShA);

    vec2 dfRes = evalDragonfly(pw, u_dragonfly, u_dragonflyMeta);
    float dfWingA = dfRes.y * u_dragonfly.w * u_ambient;
    float dfBodyA = dfRes.x * u_dragonfly.w * u_ambient;
    if (u_isLight < 0.5) {
      col += u_colDragonfly * (dfWingA * 0.58 + dfBodyA * 0.85);
    } else {
      col = mix(col, u_colDragonfly, clamp(dfWingA * 0.42 + dfBodyA * 0.68, 0.0, 0.76));
    }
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
  // Shared Pond Ecology Simulation (Ripples, Deep-Water Fish + Wakes, Petals, Motes, Dragonfly)
  // ============================================================================
  function createPondEcology() {
    const rand = seededRand(20261113);

    const ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i += 1) {
      ripples.push({ x: 0, y: 0, age: 99, strength: 0, source: 'none' });
    }

    const fishSpecs = [
      { x: -0.78, y: -0.50, angle: 0.42, speed: 0.072, scale: 0.25, tone: 0.15, phase: 0.4, orbitDir: 1 },
      { x: 0.64, y: -0.56, angle: 2.55, speed: 0.064, scale: 0.22, tone: 0.80, phase: 2.1, orbitDir: -1 },
      { x: 0.88, y: 0.36, angle: -2.42, speed: 0.058, scale: 0.20, tone: 0.55, phase: 3.9, orbitDir: 1 },
      { x: -0.92, y: 0.44, angle: -0.55, speed: 0.062, scale: 0.21, tone: 0.90, phase: 5.0, orbitDir: -1 },
      { x: 0.12, y: 0.68, angle: -1.85, speed: 0.055, scale: 0.19, tone: 0.35, phase: 1.3, orbitDir: 1 },
    ];
    const fish = fishSpecs.map((f) => ({
      ...f,
      baseSpeed: f.speed,
      turnRate: 0,
      turnBend: 0,
      boost: 0,
      wakeCooldown: 0,
      wanderSeed: rand() * TAU,
    }));

    const petals = [
      { bx: -0.66, by: -0.46, x: -0.66, y: -0.46, yaw: 0.58, scale: 0.066, driftPhase: 0.4 },
      { bx: 0.74, by: -0.22, x: 0.74, y: -0.22, yaw: -0.85, scale: 0.060, driftPhase: 2.6 },
      { bx: -0.18, by: 0.58, x: -0.18, y: 0.58, yaw: 1.95, scale: 0.058, driftPhase: 4.5 },
    ];

    const motes = [];
    const motePos = [
      [-0.86, 0.22], [-0.46, -0.60], [0.50, -0.38],
      [0.84, 0.26], [-0.20, 0.48], [0.22, -0.72], [-0.68, 0.58],
    ];
    for (let i = 0; i < MAX_MOTES; i += 1) {
      motes.push({
        bx: motePos[i][0],
        by: motePos[i][1],
        x: motePos[i][0],
        y: motePos[i][1],
        radius: 0.0046 + (i % 3) * 0.0014,
        phase: rand() * TAU,
        speed: 0.45 + rand() * 0.35,
        alpha: 0.5,
      });
    }

    // Restrained peripheral dragonfly (glides in along outer right margin every ~15s, hovers briefly, darts away)
    const dragonfly = {
      x: 1.65,
      y: 0.32,
      angle: 2.6,
      alpha: 0,
      wingFlap: 0,
      scale: 0.145,
      active: false,
    };

    let nextRippleSlot = 0;
    let ambientTimer = 2.2;
    let lastBrushAt = -1000;
    let lastMascotAt = -1000;
    let lastSimMs = -1;

    const counters = {
      totalRipplesSpawned: 0,
      clickRipples: 0,
      brushRipples: 0,
      mascotRipples: 0,
      wakeRipples: 0,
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
      else if (source === 'wake') counters.wakeRipples += 1;
      else counters.ambientRipples += 1;

      if (source === 'click' || source === 'mascot' || source === 'tide') {
        for (let i = 0; i < fish.length; i += 1) {
          const f = fish[i];
          const dx = f.x - wx;
          const dy = f.y - wy;
          const dist = hypot(dx, dy);
          if (dist > 0.02 && dist < 1.05) {
            const awayAng = atan2(dy, dx);
            let diff = awayAng - f.angle;
            while (diff > PI) diff -= TAU;
            while (diff < -PI) diff += TAU;
            const closeness = 1 - dist / 1.05;
            const turnSign = diff >= 0 ? 1 : -1;
            f.turnRate = clamp(f.turnRate + turnSign * (1.35 + closeness * 1.55), -2.5, 2.5);
            f.boost = min(1.0, f.boost + 0.62 * closeness + 0.28);
            f.wakeCooldown = min(f.wakeCooldown, 0.12);
          }
        }
      }
      return true;
    }

    // Seed one restrained opening pond ripple so the very first frame shows gentle organic liquid arcs
    spawnRippleWorld(-0.24, -0.10, { strength: 0.62, source: 'ambient', nowMs: 0 });
    ripples[0].age = 1.9;

    function stepDragonfly(tSec, aspect, allowDragonfly, still) {
      if (!allowDragonfly || still) {
        dragonfly.alpha = 0;
        dragonfly.active = false;
        return;
      }
      // 15.0s calm cycle: active window ~5.6s along outer right peripheral space (never blocks center chat/code!)
      const cycle = 15.0;
      const u = ((tSec + 1.2) % cycle);
      const edgeX = clamp(aspect * 0.50, 0.68, 0.84);

      if (u > 5.8) {
        dragonfly.alpha = 0;
        dragonfly.active = false;
        return;
      }

      dragonfly.active = true;
      let px;
      let py;
      let vx;
      let vy;
      let alpha;

      if (u < 1.9) {
        // Phase 1: Graceful curved peripheral glide-in from upper-right margin to outer right hover perch
        const k = u / 1.9;
        const ease = 1 - (1 - k) * (1 - k) * (1 - k);
        px = edgeX + 0.55 - ease * 0.58;
        py = 0.72 - ease * 0.44 + sin(k * PI) * 0.12;
        vx = -0.30 * (1 - k * 0.75);
        vy = -0.22 * (1 - k * 0.75) + cos(k * PI) * 0.14;
        alpha = clamp(k / 0.28, 0, 1);
      } else if (u < 4.2) {
        // Phase 2: Tranquil brief hover with delicate figure-8 breath near right peripheral margin
        const hT = u - 1.9;
        px = edgeX - 0.03 + sin(hT * 1.45) * 0.038;
        py = 0.28 + sin(hT * 2.9) * 0.020;
        vx = -0.18 + cos(hT * 1.45) * 0.04;
        vy = 0.06 + cos(hT * 2.9) * 0.03;
        alpha = 1.0;
      } else {
        // Phase 3: Light effortless dart-out toward upper-right edge
        const k = (u - 4.2) / 1.6;
        const ease = k * k;
        px = edgeX - 0.03 + ease * 0.68;
        py = 0.28 + ease * 0.52 + sin(k * PI) * 0.08;
        vx = 0.42 * k + 0.10;
        vy = 0.34 * k + 0.08;
        alpha = clamp((1 - k) / 0.32, 0, 1);
      }

      dragonfly.x = px;
      dragonfly.y = py;
      dragonfly.angle = atan2(vy, vx);
      dragonfly.alpha = alpha * 0.82;
      dragonfly.wingFlap = sin(tSec * 28.0);
    }

    function step(animMs, aspect, still, perfMode) {
      const tSec = animMs * 0.001;
      let dt = lastSimMs < 0 ? 0.016 : clamp((animMs - lastSimMs) * 0.001, 0, 0.065);
      if (still) dt = 0;
      lastSimMs = animMs;

      const phase = tSec * (TAU / WAVE_LOOP_SEC);
      const boundX = max(1.15, aspect * 0.92);
      const boundY = 0.92 * PERSPECTIVE_Y;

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
          ambientTimer = 5.4 + rand() * 2.2;
          const rx = (rand() - 0.5) * boundX * 1.12;
          const ry = (rand() - 0.5) * boundY * 0.98;
          spawnRippleWorld(rx, ry, { strength: 0.52 + rand() * 0.16, source: 'ambient', nowMs: animMs });
        }
      }

      // Advance deep-water fish + startled wake micro-ripples
      for (let i = 0; i < fish.length; i += 1) {
        const f = fish[i];
        const curSpeed = f.baseSpeed * (1.0 + f.boost * 1.45);
        f.boost = max(0, f.boost - dt * 0.58);
        f.wakeCooldown = max(0, f.wakeCooldown - dt);

        const nx = f.x / (boundX * 0.95);
        const ny = f.y / (boundY * 0.92);
        const rNorm = hypot(nx, ny);
        let steer = sin(tSec * 0.28 + f.wanderSeed) * 0.22 + f.orbitDir * 0.06;
        if (rNorm > 0.72) {
          const toCenter = atan2(-f.y, -f.x);
          let angDiff = toCenter - f.angle;
          while (angDiff > PI) angDiff -= TAU;
          while (angDiff < -PI) angDiff += TAU;
          steer += angDiff * (rNorm - 0.72) * 2.2;
        }
        f.turnRate += (steer - f.turnRate) * min(1, dt * 2.6);
        f.angle += f.turnRate * dt;
        f.turnBend += (clamp(f.turnRate * 0.55, -0.9, 0.9) - f.turnBend) * min(1, dt * 4.5);

        f.x += cos(f.angle) * curSpeed * dt;
        f.y += sin(f.angle) * curSpeed * dt;
        f.phase += dt * (4.2 + f.boost * 7.2);

        // Emit subtle trailing wake micro-ripple behind startled accelerating fish tail
        if (!still && dt > 0 && f.boost > 0.34 && f.wakeCooldown <= 0) {
          f.wakeCooldown = 0.42;
          const tailX = f.x - cos(f.angle) * f.scale * 0.65;
          const tailY = f.y - sin(f.angle) * f.scale * 0.65;
          spawnRippleWorld(tailX, tailY, { strength: 0.32 + f.boost * 0.16, source: 'wake', nowMs: animMs });
        }
      }

      for (let i = 0; i < petals.length; i += 1) {
        const pt = petals[i];
        const wv = evalWaterWave(pt.bx, pt.by, phase);
        pt.x = pt.bx + wv.orbx * 1.9 + sin(tSec * 0.19 + pt.driftPhase) * 0.055;
        pt.y = pt.by + wv.orby * 1.9 + cos(tSec * 0.16 + pt.driftPhase) * 0.045;
        pt.yaw += dt * 0.035 * (i % 2 === 0 ? 1 : -1) + wv.dzdx * 0.02 * dt;
      }

      for (let i = 0; i < motes.length; i += 1) {
        const mt = motes[i];
        mt.x = mt.bx + sin(tSec * 0.22 * mt.speed + mt.phase) * 0.07;
        mt.y = mt.by + cos(tSec * 0.18 * mt.speed + mt.phase * 1.3) * 0.055;
        const breath = 0.5 + 0.5 * sin(tSec * 0.75 * mt.speed + mt.phase);
        mt.alpha = 0.22 + 0.78 * breath * breath;
      }

      const allowDragonfly = perfMode !== 'eco';
      stepDragonfly(tSec, aspect, allowDragonfly, still);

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
      fish,
      petals,
      motes,
      dragonfly,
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
      if (perfMode === 'eco') return { fish: 3, petals: 2, motes: 3 };
      if (perfMode === 'quality' || perfMode === 'high') return { fish: 5, petals: 3, motes: 7 };
      return { fish: 4, petals: 3, motes: 5 };
    };

    const uRipplesBuf = new Float32Array(MAX_RIPPLES * 4);
    const uFishBuf = new Float32Array(MAX_FISH * 4);
    const uFishMetaBuf = new Float32Array(MAX_FISH * 4);
    const uPetalsBuf = new Float32Array(MAX_PETALS * 4);
    const uMotesBuf = new Float32Array(MAX_MOTES * 4);

    // Coordinate converter: CSS pixel (pxX, pxY) -> oblique pond world space (pw.x, pw.y)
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
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      }

      // 3-channel POT binary bitstream bus atlas (strictly LINEAR without mipmaps to preserve flat B lane phase IDs!)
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
        colFishA: loc('u_colFishA'),
        colFishB: loc('u_colFishB'),
        colPetalTip: loc('u_colPetalTip'),
        colPetalBase: loc('u_colPetalBase'),
        colMote: loc('u_colMote'),
        colDragonfly: loc('u_colDragonfly'),
        colBinBaseB: loc('u_colBinBaseB'),
        colBinCometB: loc('u_colBinCometB'),
        colBinBaseA: loc('u_colBinBaseA'),
        colBinCometA: loc('u_colBinCometA'),
        binParams: loc('u_binParams'),
        gains: loc('u_gains'),
        ecoParams: loc('u_ecoParams'),
        moteCount: loc('u_moteCount'),
        textTex: loc('u_textTex'),
        binaryTex: loc('u_binaryTex'),
        ripples: loc('u_ripples[0]') || loc('u_ripples'),
        fish: loc('u_fish[0]') || loc('u_fish'),
        fishMeta: loc('u_fishMeta[0]') || loc('u_fishMeta'),
        petals: loc('u_petals[0]') || loc('u_petals'),
        motes: loc('u_motes[0]') || loc('u_motes'),
        dragonfly: loc('u_dragonfly'),
        dragonflyMeta: loc('u_dragonflyMeta'),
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
        if (!textAtlasCanvas && doc) {
          textAtlasCanvas = createMonospaceTextAtlas(doc, 1024);
        }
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
    // Graceful Canvas2D Fallback Renderer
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
        // Layer B + Layer A deep submerged binary bitstream buses + gliding comet bands (strictly beneath BSOD text & caustics!)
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
              rgbCss(pal.binBaseA, 0.92),
              rgbCss(pal.binCometA, 0.56),
              rgbCss(pal.binBaseA, 0.34),
              512
            );
            binary2DKey = binKey;
          }
          if (binary2DCanvas) {
            const tileSpan = max(w, h) * 0.82;
            // Layer B: Abyssal slower counter-angled (+13 deg) deep matrix
            ctx2d.save();
            ctx2d.globalAlpha = pal.binGainB * amb * 0.72;
            ctx2d.translate(w * 0.5, h * 0.5);
            ctx2d.rotate(-0.2269); // +13 deg upward slope in Canvas Y-down
            const offB = ((tSec * 24) % tileSpan + tileSpan) % tileSpan;
            for (let gx = -2; gx <= 1; gx += 1) {
              for (let gy = -1; gy <= 1; gy += 1) {
                ctx2d.drawImage(binary2DCanvas, gx * tileSpan + offB, gy * tileSpan, tileSpan * 0.78, tileSpan * 0.78);
              }
            }
            ctx2d.restore();

            // Layer A: Mid-deep counter-angled (+22 deg) kernel bitstream buses + gliding comet streaks
            ctx2d.save();
            ctx2d.globalAlpha = pal.binGainA * amb * 0.85;
            ctx2d.translate(w * 0.5, h * 0.5);
            ctx2d.rotate(-0.3840); // +22 deg upward slope crossing -30 deg BSOD text
            const offA = ((tSec * 48) % tileSpan + tileSpan) % tileSpan;
            for (let gx = -2; gx <= 1; gx += 1) {
              for (let gy = -1; gy <= 1; gy += 1) {
                ctx2d.drawImage(binary2DCanvas, gx * tileSpan + offA, gy * tileSpan, tileSpan, tileSpan);
              }
            }
            // Gliding asymmetric comet packet streaks along the +22 deg bus lanes
            const streakSpan = tileSpan * 1.8;
            for (let c = 0; c < 3; c += 1) {
              const frac = ((tSec * (0.24 + c * 0.07) + c * 0.37) % 1 + 1) % 1;
              const cx = (frac - 0.5) * streakSpan;
              const cy = (c - 1) * (h * 0.24) + sin(ph + c * 2.1) * 14;
              const bandW = tileSpan * 0.42;
              const bandH = max(14, h * 0.045);
              if (isFn(ctx2d.createLinearGradient)) {
                const lg = ctx2d.createLinearGradient(cx - bandW, cy, cx + bandW * 0.18, cy);
                lg.addColorStop(0, rgbCss(pal.binCometA, 0));
                lg.addColorStop(0.75, rgbCss(pal.binCometA, 0.36 * amb));
                lg.addColorStop(0.92, rgbCss(pal.binCometA, 0.62 * amb));
                lg.addColorStop(1, rgbCss(pal.binCometA, 0));
                ctx2d.fillStyle = lg;
              } else {
                ctx2d.fillStyle = rgbCss(pal.binCometA, 0.26 * amb);
              }
              ctx2d.fillRect(cx - bandW, cy - bandH * 0.5, bandW * 1.18, bandH);
            }
            ctx2d.restore();
          }
        }

        let atlasFor2D = textAtlasCanvas;
        if (doc && pal.isLight > 0.5) {
          const tintKey = `${lastThemeKey}|light`;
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
              rgbCss(pal.textB, 0.95),
              rgbCss(pal.textA, 0.62)
            );
            tintedTextAtlasKey = tintKey;
          }
          atlasFor2D = tintedTextAtlasCanvas;
        }
        if (atlasFor2D && isFn(ctx2d.drawImage)) {
          ctx2d.save();
          ctx2d.globalAlpha = pal.textGain * amb * (pal.isLight > 0.5 ? 0.92 : 0.80);
          ctx2d.translate(w * 0.5 + sin(ph) * 6, h * 0.5 + cos(ph) * 5);
          ctx2d.rotate(0.5236);
          const span = max(w, h) * 1.15;
          ctx2d.drawImage(atlasFor2D, -span * 0.5, -span * 0.5, span, span);
          ctx2d.restore();
        }

        if (isFn(ctx2d.beginPath)) {
          for (let i = 0; i < counts.fish; i += 1) {
            const f = eco.fish[i];
            const fx = worldToPxX(f.x);
            const fy = worldToPxY(f.y);
            const fLen = f.scale * unitPx;
            ctx2d.save();
            ctx2d.translate(fx, fy);
            ctx2d.rotate(-f.angle);
            ctx2d.fillStyle = rgbCss(i % 2 === 0 ? pal.fishA : pal.fishB, pal.fishAlpha * amb * 0.85);
            ctx2d.beginPath();
            const wag = sin(f.phase) * fLen * 0.08;
            ctx2d.moveTo(fLen * 0.55, 0);
            if (isFn(ctx2d.quadraticCurveTo)) {
              ctx2d.quadraticCurveTo(fLen * 0.12, -fLen * 0.15, -fLen * 0.50, wag * 0.5);
              ctx2d.lineTo(-fLen * 0.86, wag - fLen * 0.12);
              ctx2d.lineTo(-fLen * 0.72, wag);
              ctx2d.lineTo(-fLen * 0.86, wag + fLen * 0.12);
              ctx2d.lineTo(-fLen * 0.50, wag * 0.5);
              ctx2d.quadraticCurveTo(fLen * 0.12, fLen * 0.15, fLen * 0.55, 0);
            } else {
              ctx2d.lineTo(-fLen * 0.8, wag);
            }
            ctx2d.closePath();
            ctx2d.fill();
            ctx2d.restore();
          }
        }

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
              ctx2d.strokeStyle = rgbCss(pal.causticB, vig * vig * pal.causticGain * amb * 0.52 * spotOn);
              ctx2d.beginPath();
              if (isFn(ctx2d.ellipse)) {
                ctx2d.ellipse(cx, cy, radX, radY, 0.25 * sin(ph + r), 0, TAU);
              } else {
                ctx2d.arc(cx, cy, min(radX, radY), 0, TAU);
              }
              ctx2d.stroke();
            }
          }
          ctx2d.restore();
        }

        // Broken hairline elliptical ripple arcs (zero rigid closed bullseyes!)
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
              const alpha = ageFade * rp.strength * (1 - k * 0.35) * pal.rippleGain * amb * 0.52;
              if (alpha <= 0.01) continue;
              ctx2d.strokeStyle = rgbCss(pal.ripple, alpha);
              for (let a = 0; a < 3; a += 1) {
                const startA = i * 1.4 + a * (TAU / 3) + k * 0.6;
                ctx2d.beginPath();
                if (isFn(ctx2d.ellipse)) {
                  ctx2d.ellipse(rx, ry, ringR, ringR / PERSPECTIVE_Y, 0, startA, startA + 1.15);
                } else {
                  ctx2d.arc(rx, ry, ringR, startA, startA + 1.15);
                }
                ctx2d.stroke();
              }
            }
          }
          ctx2d.restore();
        }

        if (isFn(ctx2d.beginPath)) {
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
            if (isFn(ctx2d.ellipse)) {
              ctx2d.ellipse(0, 0, pr * 0.56, pr * 0.25, 0, 0, TAU);
            } else {
              ctx2d.arc(0, 0, pr * 0.35, 0, TAU);
            }
            ctx2d.fill();
            ctx2d.restore();
          }
          for (let i = 0; i < counts.motes; i += 1) {
            const mt = eco.motes[i];
            const mx = worldToPxX(mt.x);
            const my = worldToPxY(mt.y);
            const mr = max(1.5, mt.radius * unitPx * 1.4);
            ctx2d.fillStyle = rgbCss(pal.mote, mt.alpha * pal.moteGain * amb);
            ctx2d.beginPath();
            ctx2d.arc(mx, my, mr, 0, TAU);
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

      activeRipplesCount = eco.step(animMs, aspect, Boolean(still), perfMode);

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
        gl.uniform3f(uLoc.colFishA, pal.fishA[0], pal.fishA[1], pal.fishA[2]);
        gl.uniform3f(uLoc.colFishB, pal.fishB[0], pal.fishB[1], pal.fishB[2]);
        gl.uniform3f(uLoc.colPetalTip, pal.petalTip[0], pal.petalTip[1], pal.petalTip[2]);
        gl.uniform3f(uLoc.colPetalBase, pal.petalBase[0], pal.petalBase[1], pal.petalBase[2]);
        gl.uniform3f(uLoc.colMote, pal.mote[0], pal.mote[1], pal.mote[2]);
        gl.uniform3f(uLoc.colDragonfly, pal.dragonfly[0], pal.dragonfly[1], pal.dragonfly[2]);
        gl.uniform3f(uLoc.colBinBaseB, pal.binBaseB[0], pal.binBaseB[1], pal.binBaseB[2]);
        gl.uniform3f(uLoc.colBinCometB, pal.binCometB[0], pal.binCometB[1], pal.binCometB[2]);
        gl.uniform3f(uLoc.colBinBaseA, pal.binBaseA[0], pal.binBaseA[1], pal.binBaseA[2]);
        gl.uniform3f(uLoc.colBinCometA, pal.binCometA[0], pal.binCometA[1], pal.binCometA[2]);
        gl.uniform4f(uLoc.binParams, pal.binGainA, pal.binGainB, pal.binCometGlow, 1.0);
        gl.uniform4f(uLoc.gains, pal.causticGain, pal.textGain, pal.rippleGain, pal.fishAlpha);
        gl.uniform4f(uLoc.ecoParams, pal.petalAlpha, pal.moteGain, counts.fish, counts.petals);
        gl.uniform1f(uLoc.moteCount, counts.motes);

        for (let i = 0; i < MAX_RIPPLES; i += 1) {
          const r = eco.ripples[i];
          const o = i * 4;
          uRipplesBuf[o] = r.x;
          uRipplesBuf[o + 1] = r.y;
          uRipplesBuf[o + 2] = r.age;
          uRipplesBuf[o + 3] = r.strength;
        }
        gl.uniform4fv(uLoc.ripples, uRipplesBuf);

        for (let i = 0; i < MAX_FISH; i += 1) {
          const f = eco.fish[i];
          const o = i * 4;
          uFishBuf[o] = f.x;
          uFishBuf[o + 1] = f.y;
          uFishBuf[o + 2] = f.angle;
          uFishBuf[o + 3] = f.phase;
          uFishMetaBuf[o] = f.scale;
          uFishMetaBuf[o + 1] = f.tone;
          uFishMetaBuf[o + 2] = f.turnBend;
          uFishMetaBuf[o + 3] = 1.0;
        }
        gl.uniform4fv(uLoc.fish, uFishBuf);
        gl.uniform4fv(uLoc.fishMeta, uFishMetaBuf);

        for (let i = 0; i < MAX_PETALS; i += 1) {
          const pt = eco.petals[i];
          const o = i * 4;
          uPetalsBuf[o] = pt.x;
          uPetalsBuf[o + 1] = pt.y;
          uPetalsBuf[o + 2] = pt.yaw;
          uPetalsBuf[o + 3] = pt.scale;
        }
        gl.uniform4fv(uLoc.petals, uPetalsBuf);

        for (let i = 0; i < MAX_MOTES; i += 1) {
          const mt = eco.motes[i];
          const o = i * 4;
          uMotesBuf[o] = mt.x;
          uMotesBuf[o + 1] = mt.y;
          uMotesBuf[o + 2] = mt.radius;
          uMotesBuf[o + 3] = mt.alpha;
        }
        gl.uniform4fv(uLoc.motes, uMotesBuf);

        gl.uniform4f(uLoc.dragonfly, eco.dragonfly.x, eco.dragonfly.y, eco.dragonfly.angle, eco.dragonfly.alpha);
        gl.uniform4f(uLoc.dragonflyMeta, eco.dragonfly.wingFlap, eco.dragonfly.scale, 1.0, 0.0);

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
        fishCount: eco.fish.length,
        petalCount: eco.petals.length,
        moteCount: eco.motes.length,
        dragonflyActive: eco.dragonfly.active,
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
    MAX_FISH,
    MAX_PETALS,
    MAX_MOTES,
    WAVE_LOOP_SEC,
    PERSPECTIVE_Y,
    WAVE_SWELLS,
    POND_TEXT_SNIPPETS,
    PALETTES,
    resolvePalette,
    evalWaterWave,
    createMonospaceTextAtlas,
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
