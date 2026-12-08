// Obsidian Prism — "Lotus Pond" Flowing Water Background Engine (Stage 6 / v5: Studio 3D Blender-Grade Motifs)
// Pure zero-dependency WebGL2 / WebGL1 single-pass GLSL ES 1.00 shader + graceful Canvas2D fallback.
// Optical Z-Stacking Order (bottom -> top):
//   1) Oblique-perspective elliptical deep-water pool gradient with restful negative-space corners
//   2) 2-Layer Continuous Unbroken Edge-to-Edge Micro-Fine Submerged Kernel Bitstream Rivers
//      (Layer B abyssal +13 deg micro-matrix + Layer A +22 deg 0/1 & 0x...: kernel buses, hardware bus rails,
//       continuous 0.68..1.00 liquid current floor, gliding ice-cyan comets — ZERO wide moat cutouts or gaps!)
//   3) Full-Canvas Airy Mid-Water C1 Snell-Refracted Diagonal BSOD Display Inscriptions (-30 deg, center + edges,
//      ~3.4x scale hierarchy over micro-binary, crisp frost-white / deep slate-cobalt contrast + hairline 2px shadow)
//   4) Strictly single-layer smooth Voronoi (F1 - Smooth F1) rounded pebble caustic web + vein-only meniscus union
//   5) Organically swell-warped broken-arc hairline concentric ripples + tight silky liquid-ribbon wave-crest shimmer
//   6) Studio-Grade 3D-Projected Supersampled Blender-Port Motifs (unified 42 deg oblique 3/4 camera, baked once):
//      - 3 Peripheral 3D Optical CD-ROM Lily Pads (exact build_cd_lotus_pad proportions, smoked translucent clamping hub,
//        frosted stacking ridge, sin(r*340) micro-grooves, pastel-prismatic diffraction + diagonal butterfly specular cones,
//        upturned outer bevel rim, 20 deg beveled 3D V-notch, water bloom & pulsing contact rings)
//      - 4-Tier 22-Petal 3D Sculpted Porcelain Lotus Blossom (exact build_lotus_flower mesh equations, icy cyan water bounce
//        on lowest tier, coral-sakura -> blush -> porcelain-ivory tips, golden stamen heart, rose-mauve anime contours)
//      - 1 Lone 15-Station Closed-Manifold 3D Folded Origami Paper Boat (exact build_origami_boat mesh equations, 28 deg
//        EdgeSplit facets, cobalt water-bounce hull, recessed V-trough shadow, sepia-indigo crease ink, rippled reflection,
//        fading Kelvin V-wake & ripple rocking)
//      - 4 Sculpted Rose-Blush Drifting Petals + 28 Outer-Perimeter Twilight Stardust Pinpoints
// Zero dragonfly, zero fish, zero innerHTML writes, 100% clean GL/DOM/timer/atlas resource disposal with zero leaks.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : window);
  if (!G) return;

  const M = Math;
  const { sin, cos, sqrt, abs, min, max, floor, ceil, round, hypot, atan2, pow, exp, PI } = M;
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

  // Theme-Synchronized Optical Palettes (4 Bespoke Pond Modes)
  const PALETTES = Object.freeze({
    // 1) Classic BSOD Electric Cobalt-Ultramarine Night Pond (hero match to demo_09_bsod_pass5v3_audit.jpg)
    'obsidian-dark': Object.freeze({
      isLight: 0.0,
      corner: [0.008, 0.016, 0.112],
      mid: [0.018, 0.058, 0.320],
      spot: [0.036, 0.124, 0.515],
      causticA: [0.115, 0.295, 0.805],
      causticB: [0.255, 0.535, 0.995],
      ripple: [0.355, 0.695, 1.000],
      spark: [0.680, 0.895, 1.000],
      textA: [0.660, 0.805, 0.995],
      textB: [0.915, 0.955, 1.000],
      petalTip: [0.985, 0.605, 0.725],
      petalBase: [0.995, 0.945, 0.955],
      cdTint: [0.925, 0.960, 1.000],
      boat: [0.965, 0.978, 1.000],
      boatBounce: [0.195, 0.460, 0.960],
      stardust: [0.785, 0.925, 1.000],
      binBaseB: [0.052, 0.175, 0.825],
      binCometB: [0.135, 0.365, 0.975],
      binBaseA: [0.088, 0.295, 0.935],
      binCometA: [0.380, 0.855, 1.000],
      binGainB: 0.12,
      binGainA: 0.29,
      binCometGlow: 0.15,
      causticGain: 0.56,
      textGain: 0.42,
      rippleGain: 0.34,
      petalAlpha: 0.78,
      stardustGain: 0.80,
      cssBg: '#02051b',
    }),
    // 2) Moonlit Ink-Indigo & Champagne-Pearl Pond
    'warm-dark': Object.freeze({
      isLight: 0.0,
      corner: [0.026, 0.032, 0.064],
      mid: [0.054, 0.070, 0.130],
      spot: [0.092, 0.112, 0.186],
      causticA: [0.340, 0.400, 0.525],
      causticB: [0.790, 0.595, 0.385],
      ripple: [0.865, 0.745, 0.575],
      spark: [0.990, 0.905, 0.730],
      textA: [0.745, 0.705, 0.635],
      textB: [0.955, 0.905, 0.815],
      petalTip: [0.970, 0.675, 0.645],
      petalBase: [0.995, 0.950, 0.905],
      cdTint: [0.960, 0.935, 0.895],
      boat: [0.972, 0.946, 0.898],
      boatBounce: [0.310, 0.375, 0.535],
      stardust: [0.970, 0.900, 0.755],
      binBaseB: [0.115, 0.162, 0.315],
      binCometB: [0.235, 0.325, 0.495],
      binBaseA: [0.235, 0.345, 0.520],
      binCometA: [0.745, 0.875, 0.950],
      binGainB: 0.10,
      binGainA: 0.25,
      binCometGlow: 0.12,
      causticGain: 0.54,
      textGain: 0.40,
      rippleGain: 0.32,
      petalAlpha: 0.74,
      stardustGain: 0.74,
      cssBg: '#07080f',
    }),
    // 3) Sunlit Crystal Azure Porcelain Pool
    'crystal-light': Object.freeze({
      isLight: 1.0,
      corner: [0.916, 0.954, 0.992],
      mid: [0.818, 0.904, 0.985],
      spot: [0.735, 0.865, 0.982],
      causticA: [0.180, 0.515, 0.905],
      causticB: [0.995, 1.000, 1.000],
      ripple: [0.175, 0.485, 0.865],
      spark: [1.000, 1.000, 1.000],
      textA: [0.205, 0.405, 0.725],
      textB: [0.095, 0.275, 0.615],
      petalTip: [0.955, 0.565, 0.705],
      petalBase: [1.000, 0.962, 0.978],
      cdTint: [0.935, 0.968, 1.000],
      boat: [0.990, 0.995, 1.000],
      boatBounce: [0.285, 0.535, 0.865],
      stardust: [0.285, 0.635, 0.945],
      binBaseB: [0.540, 0.715, 0.935],
      binCometB: [0.345, 0.605, 0.910],
      binBaseA: [0.305, 0.575, 0.885],
      binCometA: [0.065, 0.640, 0.875],
      binGainB: 0.075,
      binGainA: 0.175,
      binCometGlow: 0.09,
      causticGain: 0.90,
      textGain: 0.36,
      rippleGain: 0.38,
      petalAlpha: 0.82,
      stardustGain: 0.58,
      cssBg: '#ebf4fd',
    }),
    // 4) Morning Mist Celadon Porcelain Pool
    'alabaster-light': Object.freeze({
      isLight: 1.0,
      corner: [0.952, 0.942, 0.908],
      mid: [0.858, 0.916, 0.880],
      spot: [0.785, 0.884, 0.842],
      causticA: [0.195, 0.530, 0.468],
      causticB: [1.000, 0.992, 0.952],
      ripple: [0.185, 0.495, 0.440],
      spark: [1.000, 0.992, 0.955],
      textA: [0.235, 0.415, 0.365],
      textB: [0.120, 0.310, 0.260],
      petalTip: [0.945, 0.595, 0.655],
      petalBase: [0.998, 0.966, 0.946],
      cdTint: [0.955, 0.970, 0.948],
      boat: [0.994, 0.988, 0.962],
      boatBounce: [0.355, 0.555, 0.510],
      stardust: [0.320, 0.625, 0.565],
      binBaseB: [0.580, 0.715, 0.680],
      binCometB: [0.395, 0.605, 0.565],
      binBaseA: [0.335, 0.575, 0.530],
      binCometA: [0.105, 0.615, 0.575],
      binGainB: 0.075,
      binGainA: 0.165,
      binCometGlow: 0.085,
      causticGain: 0.88,
      textGain: 0.35,
      rippleGain: 0.37,
      petalAlpha: 0.80,
      stardustGain: 0.54,
      cssBg: '#f4f1e9',
    }),
  });

  const clamp = (v, lo, hi) => max(lo, min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  };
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
      // Every single lane is continuously populated edge-to-edge (zero empty skipped rows!)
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
      // Guarantee continuous fill past 1024px (~72 monospace chars at 26px Consolas)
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
        // Fill remaining space near tile edge cleanly with a short 4-bit nibble if it fits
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
        // Clip strictly inside [y0 + gutter, y1 - gutter] so boundary gutters stay 100% R=0, G=0!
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
        // Keep rails strictly inside safe interior [y0 + gutter + 1, y1 - gutter - 2]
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

    // Minimal mock 2D fallback without ImageData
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
  //   Evenly balanced across TOP, CENTER, AND BOTTOM (~3.4x leading, zero empty center!)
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

    // Tight hairline ~3-4px glyph micro-cushion strictly hugging each letter stroke (NEVER a wide dark moat!)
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
        dst[o] = gGlyph;     // R: crisp full-canvas BSOD display glyphs
        dst[o + 1] = gHair;  // G: tight ~3px hairline micro-shadow (never cuts holes in binary!)
        dst[o + 2] = gGlyph; // B: glyph mirror
        dst[o + 3] = 255;    // A: opaque for clean mipmap filtering
      }
      outCtx.putImageData(packed, 0, 0);
      safeTry(() => { rCanvas.width = 0; rCanvas.height = 0; });
      safeTry(() => { gCanvas.width = 0; gCanvas.height = 0; });
      return out;
    }

    // Minimal mock 2D fallback without ImageData
    paintHairlineShadow(outCtx, '#00FF00');
    paintGlyphs(outCtx, '#FF0000', '#FF0000', false);
    safeTry(() => { rCanvas.width = 0; rCanvas.height = 0; });
    safeTry(() => { gCanvas.width = 0; gCanvas.height = 0; });
    return out;
  }

  // ============================================================================
  // Studio-Grade 3D Software PBR/Anime-Toon Sprite Baker (Exact Blender Ports!)
  // Unified 42-degree 3/4 Oblique Camera -> POT 1024x1024 4-Quadrant Sprite Atlas:
  //   Q(0,0) [0..512,   0..512]:   3D CD-ROM Lily Pad (notch -38 deg)
  //   Q(1,0) [512..1024,0..512]:   3D Hero CD-ROM Lily Pad + 4-Tier 22-Petal 3D Porcelain Lotus
  //   Q(0,1) [0..512,   512..1024]:3D 15-Station Folded Origami Paper Boat + Rippled Water Reflection
  //   Q(1,1) [512..1024,512..1024]:3D Companion CD-ROM Lily Pad (notch +146 deg)
  // ============================================================================
  const CAM_ELEV_RAD = (42.0 * PI) / 180.0;
  const CAM_SIN = sin(CAM_ELEV_RAD); // 0.6691306
  const CAM_COS = cos(CAM_ELEV_RAD); // 0.7431448
  const CAM_VIEW = [0.0, -CAM_COS, CAM_SIN]; // Vector toward camera

  function linToSrgbByte(v) {
    if (v <= 0) return 0;
    const mapped = v <= 0.90 ? v : 0.90 + (v - 0.90) / (1 + (v - 0.90) * 1.18);
    const c = clamp(mapped, 0, 1);
    const s = c <= 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1 / 2.4) - 0.055;
    return clamp(round(s * 255), 0, 255);
  }

  function evalColorRamp(stops, t) {
    const tc = clamp(t, 0, 1);
    if (tc <= stops[0][0]) return [stops[0][1], stops[0][2], stops[0][3]];
    for (let i = 0; i < stops.length - 1; i += 1) {
      const a = stops[i];
      const b = stops[i + 1];
      if (tc <= b[0]) {
        const f = (tc - a[0]) / max(1e-6, b[0] - a[0]);
        return [lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], b[3], f)];
      }
    }
    const last = stops[stops.length - 1];
    return [last[1], last[2], last[3]];
  }

  function evalColorRampConst(stops, t) {
    let cur = stops[0];
    for (let i = 1; i < stops.length; i += 1) {
      if (t >= stops[i][0]) cur = stops[i];
      else break;
    }
    return [cur[1], cur[2], cur[3]];
  }

  // Exact Blender Linear RGB ColorRamps ported directly from build_scene.py
  const CD_RAINBOW_STOPS = Object.freeze([
    [0.00, 0.28, 0.88, 0.98], // Sky-aqua cyan
    [0.22, 0.98, 0.44, 0.82], // Rose-magenta
    [0.46, 0.99, 0.85, 0.34], // Warm amber-gold
    [0.68, 0.36, 0.94, 0.66], // Mint-emerald
    [0.85, 0.60, 0.68, 0.99], // Lavender-cobalt
    [1.00, 0.72, 0.78, 0.99], // Periwinkle ice
  ]);

  const CD_HUB_COL_STOPS = Object.freeze([
    [0.000, 0.27, 0.30, 0.18],
    [0.146, 0.11, 0.13, 0.055],
    [0.202, 0.33, 0.36, 0.22],
    [0.228, 0.095, 0.115, 0.048],
    [0.296, 0.29, 0.32, 0.19],
  ]);

  const CD_HUB_ALPHA_STOPS = Object.freeze([
    [0.000, 0.88, 0, 0],
    [0.146, 0.72, 0, 0],
    [0.202, 0.86, 0, 0],
    [0.228, 0.76, 0, 0],
    [0.296, 0.90, 0, 0],
  ]);

  const LOTUS_PINK_STOPS = Object.freeze([
    [0.08, 0.90, 0.44, 0.52], // Warm coral-rose heart
    [0.40, 0.99, 0.60, 0.68], // Warm coral-sakura mid-petal
    [0.72, 1.06, 0.85, 0.88], // Soft warm blush upper-petal
    [0.92, 1.18, 1.10, 1.09], // Luminous creamy porcelain-ivory tip
  ]);

  const LOTUS_CEL_STOPS = Object.freeze([
    [0.34, 0.58, 0.48, 0.56], // Dusty mauve-rose shadow pocket
    [0.48, 0.89, 0.76, 0.80], // Warm coral-blush midtone
    [0.62, 1.03, 1.00, 0.99], // Radiant porcelain cream
  ]);

  function normalize3(x, y, z) {
    const l = sqrt(x * x + y * y + z * z) || 1;
    return [x / l, y / l, z / l];
  }

  function cross3(ax, ay, az, bx, by, bz) {
    return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  }

  // Project 3D world point (x, y, z) via unified 42-deg oblique camera to quadrant pixel coords
  function projectOblique(x, y, z, halfQ, scalePx, cxOff, cyOff) {
    const sx = x;
    const sy = y * CAM_SIN + z * CAM_COS;
    const sz = -y * CAM_COS + z * CAM_SIN;
    const persp = 1.0 / (1.0 - sz * 0.11);
    return [
      halfQ + cxOff + sx * scalePx * persp,
      halfQ + cyOff - sy * scalePx * persp,
      sz,
    ];
  }

  // Create isolated quadrant pixel/depth/normal/id render target
  function createQuadTarget(qSize) {
    const n = qSize * qSize;
    return {
      size: qSize,
      rgba: new Uint8ClampedArray(n * 4),
      zBuf: new Float32Array(n).fill(-1e9),
      idBuf: new Int16Array(n),
      nxBuf: new Float32Array(n),
      nyBuf: new Float32Array(n),
      nzBuf: new Float32Array(n),
    };
  }

  function blendOverPixel(rgba, idx4, rByte, gByte, bByte, alpha) {
    const a = clamp(alpha, 0, 1);
    const dstA = rgba[idx4 + 3] / 255;
    const outA = a + dstA * (1 - a);
    if (outA <= 1e-4) return;
    rgba[idx4] = clamp(round((rByte * a + rgba[idx4] * dstA * (1 - a)) / outA), 0, 255);
    rgba[idx4 + 1] = clamp(round((gByte * a + rgba[idx4 + 1] * dstA * (1 - a)) / outA), 0, 255);
    rgba[idx4 + 2] = clamp(round((bByte * a + rgba[idx4 + 2] * dstA * (1 - a)) / outA), 0, 255);
    rgba[idx4 + 3] = clamp(round(outA * 255), 0, 255);
  }

  // Dilate non-transparent neighbor RGB into adjacent alpha=0 border pixels to eliminate dark LINEAR mip/filter fringes
  function dilateTransparentBorders(rgba, qSize) {
    const src = new Uint8ClampedArray(rgba);
    for (let y = 1; y < qSize - 1; y += 1) {
      for (let x = 1; x < qSize - 1; x += 1) {
        const i = (y * qSize + x) * 4;
        if (src[i + 3] > 0) continue;
        let r = 0, g = 0, b = 0, cnt = 0;
        const nIdx = [i - 4, i + 4, i - qSize * 4, i + qSize * 4];
        for (let k = 0; k < 4; k += 1) {
          const ni = nIdx[k];
          if (src[ni + 3] > 24) {
            r += src[ni];
            g += src[ni + 1];
            b += src[ni + 2];
            cnt += 1;
          }
        }
        if (cnt > 0) {
          rgba[i] = round(r / cnt);
          rgba[i + 1] = round(g / cnt);
          rgba[i + 2] = round(b / cnt);
          rgba[i + 3] = 0;
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 1) Hybrid Analytical 3D CD-ROM Lily Pad Baker (build_cd_lotus_pad + materials)
  //    Renders crisp 3D oblique disc, outer front edge wall, inner spindle hole wall,
  //    20 deg 3D beveled V-notch walls, smoked polycarbonate clamping hub + raised
  //    stacking ridge, sin(r*340) micro-grooves, pastel-prismatic sectors & butterfly cones!
  // --------------------------------------------------------------------------
  function bakeCdLotusPadToTarget(target, opts) {
    const qSize = target.size;
    const halfQ = qSize * 0.5;
    const scalePx = qSize * (opts.scaleFrac || 0.415);
    const cyOff = qSize * (opts.cyOffFrac || 0.04);
    const yawRad = (opts.yawDeg || 0) * (PI / 180);
    const cosYaw = cos(yawRad);
    const sinYaw = sin(yawRad);
    const halfNotch = (10.0 * PI) / 180; // Exact 20 deg V-notch
    const discThick = 0.042; // Crisp visible 3D polycarbonate front rim thickness
    const pal = opts.pal;
    const isLight = pal.isLight > 0.5;
    const isWarm = opts.themeKey === 'warm-dark';
    const isAlab = opts.themeKey === 'alabaster-light';
    const hasLotusShadow = Boolean(opts.hasLotusShadow);
    const lotusCx = opts.lotusCx || 0.19;
    const lotusCy = opts.lotusCy || 0.14;

    const shadeDiscSurface = (rx, ry, r, angLocal, isEdgeWall, wallTint) => {
      // Exact build_cd_lotus_material() radial & view-dependent phase
      const wx = rx * cosYaw - ry * sinYaw;
      const wy = rx * sinYaw + ry * cosYaw;
      const vNorm = ((angLocal - halfNotch + TAU) % TAU) / (TAU - 2 * halfNotch);
      const dotIn = CAM_VIEW[0] * rx + CAM_VIEW[1] * ry;
      const phase = 0.5 + 0.5 * sin(vNorm * TAU * 2.0 + dotIn * 1.15 + r * 1.15);
      const rain = evalColorRamp(CD_RAINBOW_STOPS, phase);

      // Luminous pearlescent silver + silky pastel-prismatic sectors
      let silR = isWarm ? 0.84 : 0.78;
      let silG = isWarm ? 0.80 : 0.82;
      let silB = isWarm ? 0.75 : 0.90;
      if (isAlab) { silR = 0.82; silG = 0.85; silB = 0.81; }
      const prismMix = isLight ? 0.48 : 0.56;
      let cr = lerp(silR, rain[0], prismMix);
      let cg = lerp(silG, rain[1], prismMix);
      let cb = lerp(silB, rain[2], prismMix);

      // Fine radial optical data-track micro-grooves: sin(r * 340)
      const groove = 0.955 + 0.045 * sin(r * 340.0);
      cr *= groove;
      cg *= groove;
      cb *= groove;

      // World-locked anisotropic diagonal butterfly specular cones (L1881-1913)
      const wl = hypot(wx, wy) || 1;
      const ani = pow(max(1e-4, abs((wx / wl) * 0.72 + (wy / wl) * 0.69)), 2.4);
      const specF = smoothstep(0.58, 0.92, ani);
      const spR = isWarm ? 1.56 : 1.46;
      const spG = isWarm ? 1.48 : 1.52;
      const spB = isWarm ? 1.38 : 1.72;
      cr = lerp(cr, spR, specF * (isLight ? 0.65 : 0.92));
      cg = lerp(cg, spG, specF * (isLight ? 0.65 : 0.92));
      cb = lerp(cb, spB, specF * (isLight ? 0.65 : 0.92));

      // Inner data-ring collar (0.315..0.338) & luminous upturned outer bevel rim (0.945..1.000)
      if (r < 0.340) {
        const collarMix = smoothstep(0.340, 0.326, r);
        cr *= lerp(1.0, isLight ? 0.62 : 0.42, collarMix);
        cg *= lerp(1.0, isLight ? 0.65 : 0.46, collarMix);
        cb *= lerp(1.0, isLight ? 0.68 : 0.36, collarMix);
      } else if (r > 0.935 && !isEdgeWall) {
        const rimF = smoothstep(0.935, 0.992, r);
        if (!isLight) {
          cr *= lerp(1.0, 1.85, rimF);
          cg *= lerp(1.0, 1.95, rimF);
          cb *= lerp(1.0, 2.20, rimF);
        } else {
          // Crisp frosted crystal bevel rim for light themes
          cr = lerp(cr, 1.05, rimF * 0.45);
          cg = lerp(cg, 1.08, rimF * 0.45);
          cb = lerp(cb, 1.12, rimF * 0.45);
        }
      }

      // Authentic lotus cast shadow on hero CD pad (warm olive-bronze cel split L1943-1955)
      if (hasLotusShadow && !isEdgeWall) {
        const sdx = wx - (lotusCx - 0.06);
        const sdy = wy - (lotusCy - 0.14);
        const sr = hypot(sdx, sdy * 1.18);
        const sa = atan2(sdy, sdx);
        const petalLobe = 0.34 + 0.11 * abs(cos(sa * 2.5 + 0.4));
        const shF = smoothstep(petalLobe + 0.12, petalLobe - 0.08, sr);
        if (shF > 0.001) {
          const shR = isLight ? 0.72 : 0.42;
          const shG = isLight ? 0.70 : 0.45;
          const shB = isLight ? 0.76 : 0.28;
          cr *= lerp(1.0, shR, shF * 0.78);
          cg *= lerp(1.0, shG, shF * 0.78);
          cb *= lerp(1.0, shB, shF * 0.78);
        }
      }

      if (isEdgeWall) {
        cr *= wallTint[0];
        cg *= wallTint[1];
        cb *= wallTint[2];
      }

      return [cr, cg, cb];
    };

    const shadeHubSurface = (r, isEdgeWall) => {
      const base = evalColorRampConst(CD_HUB_COL_STOPS, r);
      const aStop = evalColorRampConst(CD_HUB_ALPHA_STOPS, r)[0];
      let cr = base[0];
      let cg = base[1];
      let cb = base[2];
      if (isLight) {
        // Lighter smoked crystal polycarbonate on sunlit light themes
        cr = lerp(cr, 0.56, 0.52);
        cg = lerp(cg, 0.62, 0.52);
        cb = lerp(cb, 0.66, 0.52);
      }
      // Raised frosted stacking ridge highlight (0.208..0.222)
      const ridgeGlow = smoothstep(0.015, 0.002, abs(r - 0.215));
      cr += ridgeGlow * 0.22;
      cg += ridgeGlow * 0.24;
      cb += ridgeGlow * 0.26;
      if (isEdgeWall) {
        cr *= 0.65; cg *= 0.68; cb *= 0.72;
      }
      return [cr, cg, cb, isLight ? aStop * 0.76 : aStop * 0.92];
    };

    // Cast inverse oblique ray per pixel (with gentle 2-layer z-slice for crisp 3D front rim & notch thickness!)
    const invSin = 1.0 / CAM_SIN;
    const zSlices = [
      { z: -discThick * 0.5, isWall: true, tint: isLight ? [0.68, 0.74, 0.84] : [0.46, 0.54, 0.74] },
      { z: 0.0, isWall: true, tint: isLight ? [0.76, 0.82, 0.90] : [0.58, 0.66, 0.84] },
      { z: +discThick * 0.5, isWall: false, tint: [1, 1, 1] },
    ];

    for (let py = 0; py < qSize; py += 1) {
      const sy0 = -(py - (halfQ + cyOff)) / scalePx;
      if (abs(sy0) > 0.80) continue;
      for (let px = 0; px < qSize; px += 1) {
        const sx0 = (px - halfQ) / scalePx;
        if (abs(sx0) > 1.12 || sx0 * sx0 + (sy0 * 1.42) * (sy0 * 1.42) > 1.28) continue;
        const idx = py * qSize + px;
        const idx4 = idx * 4;

        for (let si = 0; si < zSlices.length; si += 1) {
          const sl = zSlices[si];
          // Solve sy0 = wy * CAM_SIN + z * CAM_COS (approximate persp correction iteratively once)
          let wy = (sy0 - sl.z * CAM_COS) * invSin;
          let wx = sx0;
          const szEst = -wy * CAM_COS + sl.z * CAM_SIN;
          const pInv = 1.0 - szEst * 0.11;
          wx = sx0 * pInv;
          wy = (sy0 * pInv - sl.z * CAM_COS) * invSin;

          // Rotate into disc-local space
          const rx = wx * cosYaw + wy * sinYaw;
          const ry = -wx * sinYaw + wy * cosYaw;
          const rSq = rx * rx + ry * ry;
          if (rSq < 0.0139 || rSq > 1.0363) continue;
          const r = sqrt(rSq);
          // Fast skip flat interior on edge-wall slices (only outer rim, inner hole & notch walls are visible!)
          if (sl.isWall && r > 0.165 && r < 0.940) {
            if (rx < 0 || abs(ry) > rx * 0.34 + 0.06) continue;
          }

          const ang = atan2(ry, rx);
          const notchDist = abs(ang);
          const notchSoft = smoothstep(halfNotch - 0.012, halfNotch + 0.012, notchDist);
          const innerSoft = smoothstep(0.121, 0.130, r);
          const outerSoft = smoothstep(1.010, 0.992, r);
          const mask = outerSoft * innerSoft * mixVal(1.0, notchSoft, smoothstep(0.124, 0.155, r));
          if (mask <= 0.004) continue;

          const zSurf = sl.z + (r > 0.970 && !sl.isWall ? (r - 0.970) * 0.35 : 0)
            + (r > 0.205 && r < 0.225 && !sl.isWall ? 0.008 : 0);
          const sz = -wy * CAM_COS + zSurf * CAM_SIN;
          if (sz <= target.zBuf[idx] - 0.0001) continue;

          let cr, cg, cb, alpha;
          if (r < 0.315) {
            const h = shadeHubSurface(r, sl.isWall);
            cr = h[0]; cg = h[1]; cb = h[2];
            alpha = h[3] * mask;
          } else {
            const d = shadeDiscSurface(rx, ry, r, ang, sl.isWall, sl.tint);
            cr = d[0]; cg = d[1]; cb = d[2];
            alpha = (isLight ? 0.90 : 0.94) * mask;
          }

          // Delicate anime contour outline right on outer rim, hub ring & V-notch edge
          if (!sl.isWall) {
            const rimInk = smoothstep(0.986, 0.998, r) * (isLight ? 0.26 : 0.14);
            const holeInk = smoothstep(0.138, 0.124, r) * (isLight ? 0.38 : 0.45);
            const hubSeamInk = smoothstep(0.010, 0.002, abs(r - 0.315)) * 0.36;
            const notchInk = smoothstep(halfNotch + 0.030, halfNotch + 0.005, notchDist) * smoothstep(0.13, 0.20, r) * 0.34;
            const inkF = clamp(max(max(rimInk, holeInk), max(hubSeamInk, notchInk)), 0, 0.55);
            if (inkF > 0.01) {
              const iR = isLight ? 0.18 : 0.12;
              const iG = isLight ? 0.24 : 0.13;
              const iB = isLight ? 0.34 : 0.22;
              cr = lerp(cr, iR, inkF);
              cg = lerp(cg, iG, inkF);
              cb = lerp(cb, iB, inkF);
            }
          }

          if (sl.isWall) {
            blendOverPixel(target.rgba, idx4, linToSrgbByte(cr), linToSrgbByte(cg), linToSrgbByte(cb), alpha);
          } else {
            blendOverPixel(target.rgba, idx4, linToSrgbByte(cr), linToSrgbByte(cg), linToSrgbByte(cb), alpha);
            target.zBuf[idx] = sz;
            target.idBuf[idx] = r < 0.315 ? -2 : -1;
            target.nxBuf[idx] = 0;
            target.nyBuf[idx] = 0;
            target.nzBuf[idx] = 1;
          }
        }
      }
    }
  }

  function mixVal(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  // Generic barycentric Z-buffered 3D triangle rasterizer with per-pixel shading callback
  function rasterizeTriangle3D(target, p0, p1, p2, v0, v1, v2, idVal, shadeFn) {
    const qSize = target.size;
    const minX = max(0, floor(min(p0[0], p1[0], p2[0])));
    const maxX = min(qSize - 1, ceil(max(p0[0], p1[0], p2[0])));
    const minY = max(0, floor(min(p0[1], p1[1], p2[1])));
    const maxY = min(qSize - 1, ceil(max(p0[1], p1[1], p2[1])));
    if (minX > maxX || minY > maxY) return;

    const area = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1]);
    if (abs(area) < 1e-4) return;
    const invArea = 1.0 / area;

    const zBuf = target.zBuf;
    const rgba = target.rgba;
    const idBuf = target.idBuf;
    const nxBuf = target.nxBuf;
    const nyBuf = target.nyBuf;
    const nzBuf = target.nzBuf;

    for (let py = minY; py <= maxY; py += 1) {
      const sy = py + 0.5;
      for (let px = minX; px <= maxX; px += 1) {
        const sx = px + 0.5;
        const w0 = ((p1[0] - sx) * (p2[1] - sy) - (p2[0] - sx) * (p1[1] - sy)) * invArea;
        const w1 = ((p2[0] - sx) * (p0[1] - sy) - (p0[0] - sx) * (p2[1] - sy)) * invArea;
        const w2 = 1.0 - w0 - w1;
        if (w0 < -0.002 || w1 < -0.002 || w2 < -0.002) continue;

        const z = w0 * p0[2] + w1 * p1[2] + w2 * p2[2];
        const idx = py * qSize + px;
        if (z <= zBuf[idx]) continue;

        const nx = w0 * v0.nx + w1 * v1.nx + w2 * v2.nx;
        const ny = w0 * v0.ny + w1 * v1.ny + w2 * v2.ny;
        const nz = w0 * v0.nz + w1 * v1.nz + w2 * v2.nz;
        const nl = sqrt(nx * nx + ny * ny + nz * nz) || 1;
        const nnx = nx / nl;
        const nny = ny / nl;
        const nnz = nz / nl;

        const col = shadeFn(w0, w1, w2, nnx, nny, nnz);
        zBuf[idx] = z;
        idBuf[idx] = idVal;
        nxBuf[idx] = nnx;
        nyBuf[idx] = nny;
        nzBuf[idx] = nnz;

        const idx4 = idx * 4;
        rgba[idx4] = linToSrgbByte(col[0]);
        rgba[idx4 + 1] = linToSrgbByte(col[1]);
        rgba[idx4 + 2] = linToSrgbByte(col[2]);
        rgba[idx4 + 3] = 255;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2) Exact 4-Tier 22-Petal 3D Sculpted Porcelain Lotus Baker (build_lotus_flower L3299)
  //    Uses the EXACT Blender equations: tiers=[(5,73),(6,44),(6,24),(5,10.5)],
  //    lancet, spoon_cup, spine_keel, belly, arch + M_LotusPetal + M_LotusStamen + M_LotusInkOutline!
  // --------------------------------------------------------------------------
  function bakeLotusFlowerToTarget(target, opts) {
    const qSize = target.size;
    const halfQ = qSize * 0.5;
    const scalePx = qSize * (opts.scaleFrac || 0.415);
    const cyOff = qSize * (opts.cyOffFrac || 0.04);
    const locX = opts.locX ?? 0.19;
    const locY = opts.locY ?? 0.14;
    const locZ = opts.locZ ?? 0.025;
    const lScale = opts.lotusScale ?? 4.15;
    const isLight = opts.pal.isLight > 0.5;
    const isWarm = opts.themeKey === 'warm-dark';
    const isAlab = opts.themeKey === 'alabaster-light';

    // Exact 4 tiers from build_scene.py L3307-3312
    const tiers = [
      [5, 0.105, 0.050, 73.0, 18.0, 0.012, 0.008, -0.025],
      [6, 0.122, 0.056, 44.0, 42.0, 0.015, 0.010, -0.022],
      [6, 0.148, 0.052, 24.0, 12.0, 0.011, 0.014, -0.018],
      [5, 0.106, 0.042, 10.5, 48.0, 0.004, 0.017, -0.016],
    ];

    const nuW = 6;
    const nvL = 8;
    const sunDir = normalize3(0.08, 0.65, 0.755);
    const fillDir = normalize3(-0.60, -0.45, 0.66);
    const cyanBounce = isWarm
      ? [0.64, 0.74, 0.95]
      : isAlab
        ? [0.58, 0.88, 0.84]
        : [0.50, 0.86, 1.12];

    let maxZ = 0.155;
    let petalId = 0;

    for (let ti = 0; ti < tiers.length; ti += 1) {
      const [count, plen, pwid, tiltDeg, phaseDeg, rOff, zOff, curlIn] = tiers[ti];
      for (let ip = 0; ip < count; ip += 1) {
        petalId += 1;
        const seedJ = sin((ti * 13.7 + ip * 7.3) * 1.91);
        const ang = ((phaseDeg + (360.0 * ip) / count + 2.2 * seedJ) * PI) / 180.0;
        const tiltJ = ((tiltDeg + 2.0 * cos(ti * 9.1 + ip * 5.7)) * PI) / 180.0;
        const plenJ = plen * (1.0 + 0.035 * seedJ);

        const cZ = cos(ang), sZ = sin(ang);
        const cY = cos(tiltJ), sY = sin(tiltJ);

        // Build exact 7x9 vertex grid + accumulate smooth normals
        const grid = [];
        for (let iv = 0; iv <= nvL; iv += 1) {
          const v = iv / nvL;
          const lancet = pow(max(1e-4, sin(PI * (0.10 + 0.87 * v))), 0.58) * (1.0 - 0.36 * v * v * v);
          const wV = max(0.0018, pwid * lancet);
          const row = [];
          for (let iu = 0; iu <= nuW; iu += 1) {
            const u = (iu / nuW) * 2.0 - 1.0;
            const py = u * wV * 0.5;
            const pz = v * plenJ;
            const spoonCup = -0.0105 * (u * u) * sin(PI * (0.12 + 0.88 * v));
            const spineKeel = 0.0042 * (1.0 - abs(u)) * sin(PI * v);
            const belly = 0.0065 * sin(PI * v);
            const arch = curlIn * pow(max(1e-4, v), 2.2);
            const px = spoonCup + spineKeel + belly + arch;

            // Matrix.Rotation(tilt, Y) -> Translation(rOff, 0, zOff) -> Matrix.Rotation(ang, Z)
            const tx = px * cY + pz * sY + rOff;
            const ty = py;
            const tz = -px * sY + pz * cY + zOff;

            const ox = tx * cZ - ty * sZ;
            const oy = tx * sZ + ty * cZ;
            const oz = tz;

            const wx = locX + ox * lScale;
            const wy = locY + oy * lScale;
            const wz = locZ + oz * lScale;
            const proj = projectOblique(wx, wy, wz, halfQ, scalePx, 0, cyOff);

            // Analytical inter-tier & petal-base ambient occlusion
            const tierAo = 0.62 + 0.38 * (ti / 3.0);
            const baseAo = smoothstep(0.0, 0.55, v);
            const ao = clamp(lerp(0.40, 1.0, baseAo * tierAo), 0.34, 1.0);

            row.push({
              ox, oy, oz,
              u: iu / nuW,
              v,
              ao,
              proj,
              nx: 0, ny: 0, nz: 0,
            });
          }
          grid.push(row);
        }

        // Accumulate smooth normals from quad triangles
        for (let iv = 0; iv < nvL; iv += 1) {
          for (let iu = 0; iu < nuW; iu += 1) {
            const a = grid[iv][iu];
            const b = grid[iv][iu + 1];
            const c = grid[iv + 1][iu + 1];
            const d = grid[iv + 1][iu];
            const n1 = cross3(b.ox - a.ox, b.oy - a.oy, b.oz - a.oz, c.ox - a.ox, c.oy - a.oy, c.oz - a.oz);
            const n2 = cross3(c.ox - a.ox, c.oy - a.oy, c.oz - a.oz, d.ox - a.ox, d.oy - a.oy, d.oz - a.oz);
            const verts = [a, b, c, d];
            for (let vi = 0; vi < 4; vi += 1) {
              verts[vi].nx += n1[0] + n2[0];
              verts[vi].ny += n1[1] + n2[1];
              verts[vi].nz += n1[2] + n2[2];
            }
          }
        }
        for (let iv = 0; iv <= nvL; iv += 1) {
          for (let iu = 0; iu <= nuW; iu += 1) {
            const vt = grid[iv][iu];
            const nn = normalize3(vt.nx, vt.ny, vt.nz);
            vt.nx = nn[0]; vt.ny = nn[1]; vt.nz = nn[2];
          }
        }

        const shadePetal = (va, vb, vc) => (w0, w1, w2, nnx, nny, nnz) => {
          // Flip normal if back-facing camera (two-sided porcelain petal!)
          let fx = nnx, fy = nny, fz = nnz;
          const vDot = fx * CAM_VIEW[0] + fy * CAM_VIEW[1] + fz * CAM_VIEW[2];
          if (vDot < 0) { fx = -fx; fy = -fy; fz = -fz; }

          const ox = w0 * va.ox + w1 * vb.ox + w2 * vc.ox;
          const oy = w0 * va.oy + w1 * vb.oy + w2 * vc.oy;
          const oz = w0 * va.oz + w1 * vb.oz + w2 * vc.oz;
          const vv = w0 * va.v + w1 * vb.v + w2 * vc.v;
          const ao = w0 * va.ao + w1 * vb.ao + w2 * vc.ao;

          // Exact build_lotus_petal_material() L2059-2101
          const xyLen = hypot(ox, oy);
          const zGen = clamp(oz / maxZ, 0, 1);
          const outerMsk = clamp((xyLen - 0.028) / (0.062 - 0.028), 0, 1) * 0.86;
          const zInv = 1.0 - clamp((zGen - 0.03) / (0.35 - 0.03), 0, 1);
          const cyanFac = outerMsk * zInv * (isLight ? 0.55 : 0.92);

          const hMix = clamp(0.52 * zGen + 0.48 * vv, 0, 1);
          const pink = evalColorRamp(LOTUS_PINK_STOPS, hMix);
          const grR = lerp(pink[0], cyanBounce[0], cyanFac);
          const grG = lerp(pink[1], cyanBounce[1], cyanFac);
          const grB = lerp(pink[2], cyanBounce[2], cyanFac);

          // Wrapped dual sun + fill light * inter-tier AO -> 3-zone cel ramp (L2104-2163)
          const dSun = fx * sunDir[0] + fy * sunDir[1] + fz * sunDir[2];
          const sunW = lerp(0.22, 1.00, clamp((dSun + 0.65) / 1.40, 0, 1));
          const dFill = fx * fillDir[0] + fy * fillDir[1] + fz * fillDir[2];
          const fillW = lerp(0.18, 0.88, clamp((dFill + 0.45) / 1.30, 0, 1));
          const litBlend = lerp(sunW, fillW, 0.40);
          const aoMix = lerp(1.0, ao, 0.56);
          const cel = evalColorRamp(LOTUS_CEL_STOPS, litBlend * aoMix);

          // Porcelain Fresnel rim glow (L2165-2177)
          const facing = 1.0 - clamp(abs(vDot), 0, 1);
          const rim = smoothstep(0.56, 0.90, pow(max(1e-4, facing), 0.78));

          return [
            grR * cel[0] + rim * 0.12,
            grG * cel[1] + rim * 0.14,
            grB * cel[2] + rim * 0.19,
          ];
        };

        for (let iv = 0; iv < nvL; iv += 1) {
          for (let iu = 0; iu < nuW; iu += 1) {
            const a = grid[iv][iu];
            const b = grid[iv][iu + 1];
            const c = grid[iv + 1][iu + 1];
            const d = grid[iv + 1][iu];
            rasterizeTriangle3D(target, a.proj, b.proj, c.proj, a, b, c, petalId, shadePetal(a, b, c));
            rasterizeTriangle3D(target, a.proj, c.proj, d.proj, a, c, d, petalId, shadePetal(a, c, d));
          }
        }
      }
    }

    // Golden-ivory lotus stamen core sphere nestled gracefully inside Tier 4 crown (build_lotus_stamen_material L2186)
    const stR = 0.0128 * lScale;
    const stZ = locZ + 0.050 * lScale;
    const stLat = 8;
    const stLon = 12;
    const stGrid = [];
    for (let il = 0; il <= stLat; il += 1) {
      const phi = (il / stLat) * PI;
      const sp = sin(phi), cp = cos(phi);
      const row = [];
      for (let im = 0; im <= stLon; im += 1) {
        const th = (im / stLon) * TAU;
        const nx = sp * cos(th);
        const ny = sp * sin(th);
        const nz = cp;
        const proj = projectOblique(locX + nx * stR, locY + ny * stR, stZ + nz * stR, halfQ, scalePx, 0, cyOff);
        row.push({ nx, ny, nz, proj });
      }
      stGrid.push(row);
    }
    const shadeStamen = (w0, w1, w2, nnx, nny, nnz) => {
      const facing = 1.0 - clamp(abs(nnx * CAM_VIEW[0] + nny * CAM_VIEW[1] + nnz * CAM_VIEW[2]), 0, 1);
      const f = clamp(facing / 0.8, 0, 1);
      return [lerp(1.05, 1.28, f) * 1.12, lerp(0.72, 0.96, f) * 1.12, lerp(0.24, 0.48, f) * 1.12];
    };
    for (let il = 0; il < stLat; il += 1) {
      for (let im = 0; im < stLon; im += 1) {
        const a = stGrid[il][im];
        const b = stGrid[il][im + 1];
        const c = stGrid[il + 1][im + 1];
        const d = stGrid[il + 1][im];
        rasterizeTriangle3D(target, a.proj, b.proj, c.proj, a, b, c, 99, shadeStamen);
        rasterizeTriangle3D(target, a.proj, c.proj, d.proj, a, c, d, 99, shadeStamen);
      }
    }

    // Delicate warm rose-mauve anime contour linework separating overlapping 3D petals (M_LotusInkOutline L510)
    const inkR = linToSrgbByte(0.24);
    const inkG = linToSrgbByte(0.16);
    const inkB = linToSrgbByte(0.23);
    const idBuf = target.idBuf;
    const zBuf = target.zBuf;
    const rgba = target.rgba;
    const edgeMask = new Float32Array(qSize * qSize);
    for (let y = 1; y < qSize - 1; y += 1) {
      for (let x = 1; x < qSize - 1; x += 1) {
        const i = y * qSize + x;
        const id = idBuf[i];
        if (id <= 0 || id === 99) continue;
        const z = zBuf[i];
        let hit = 0;
        const nbs = [i - 1, i + 1, i - qSize, i + qSize];
        for (let k = 0; k < 4; k += 1) {
          const ni = nbs[k];
          if (idBuf[ni] !== id && z >= zBuf[ni] - 0.008) {
            hit += 1;
          }
        }
        if (hit > 0) edgeMask[i] = min(1, hit * 0.42);
      }
    }
    for (let i = 0; i < edgeMask.length; i += 1) {
      if (edgeMask[i] > 0.01) {
        const f = edgeMask[i] * (isLight ? 0.54 : 0.46);
        const i4 = i * 4;
        rgba[i4] = round(lerp(rgba[i4], inkR, f));
        rgba[i4 + 1] = round(lerp(rgba[i4 + 1], inkG, f));
        rgba[i4 + 2] = round(lerp(rgba[i4 + 2], inkB, f));
      }
    }
  }

  // --------------------------------------------------------------------------
  // 3) Exact 15-Station Closed-Manifold 3D Folded Origami Paper Boat Baker
  //    (build_origami_boat L3887 + build_origami_paper_material L2556 + M_BoatInkOutline L531)
  //    With 28 deg EdgeSplit normals, hollow cobalt-shaded V-trough cockpit,
  //    sepia-indigo fold crease lines & soft wave-rippled water reflection!
  // --------------------------------------------------------------------------
  function bakeOrigamiBoatToTarget(target, opts) {
    const qSize = target.size;
    const halfQ = qSize * 0.5;
    const scalePx = qSize * 5.95; // Frames exact 0.118m boat generously in upper-center of 512x512
    const cyOff = qSize * -0.02;
    const yawRad = (-26.0 * PI) / 180.0; // Iconic 3/4 oblique view showing swept prows, V-trough & central sail!
    const cosY = cos(yawRad);
    const sinY = sin(yawRad);
    const pal = opts.pal;
    const isLight = pal.isLight > 0.5;
    const isWarm = opts.themeKey === 'warm-dark';
    const isAlab = opts.themeKey === 'alabaster-light';

    // Exact geometry constants from build_scene.py L3892-3900
    const halfL = 0.059;
    const halfB = 0.027;
    const paperT = 0.0012;
    const uStations = [
      -1.00, -0.90, -0.76, -0.60, -0.44, -0.30, -0.15,
      0.00,
      0.15, 0.30, 0.44, 0.60, 0.76, 0.90, 1.00,
    ];

    const rings = [];
    for (let iu = 0; iu < uStations.length; iu += 1) {
      const u = uStations[iu];
      const au = abs(u);
      const stemConv = 0.74 + 0.24 * pow(max(1e-6, au), 2.8);
      const xGun = u * halfL;
      const xKeel = u * (halfL * stemConv);

      const env = max(0.042, pow(max(1e-6, 1.0 - pow(max(1e-6, au), 1.85)), 0.74));
      const wGun = halfB * env;
      const wChine = 0.0155 * env;
      const wTrough = 0.0066 * env;

      const zKeel = 0.001 + 0.025 * pow(max(1e-6, au), 2.5);
      const zGun = 0.025 + 0.009 * pow(max(1e-6, au), 1.7);
      const zTrough = max(zKeel + 0.0030, 0.0055 + 0.020 * pow(max(1e-6, au), 2.2));

      let zPeak, xPeak;
      if (au <= 0.44) {
        const pyrFac = 1.0 - au / 0.44;
        zPeak = zTrough + (0.047 - zTrough) * pyrFac;
        xPeak = u * (halfL * 0.58);
      } else {
        zPeak = zTrough + 0.0020 * (1.0 - (au - 0.44) / 0.56);
        xPeak = 0.5 * (xGun + xKeel);
      }
      const xMid = 0.5 * (xGun + xKeel);

      const topPts = [
        [xGun, -wGun, zGun],
        [xKeel, -wChine, zKeel + paperT],
        [xMid, -wTrough, zTrough],
        [xPeak, 0.0, zPeak],
        [xMid, wTrough, zTrough],
        [xKeel, wChine, zKeel + paperT],
        [xGun, wGun, zGun],
      ];
      const wGunOut = wGun + paperT * 0.80;
      const wChOut = wChine + paperT * 0.60;
      const botPts = [
        [xGun, wGunOut, zGun - paperT * 0.7],
        [xKeel, wChOut, zKeel],
        [xMid, wTrough, zKeel + 0.0006],
        [xPeak, 0.0, max(zKeel + 0.0012, au < 0.44 ? zPeak - 0.016 : zKeel + 0.0012)],
        [xMid, -wTrough, zKeel + 0.0006],
        [xKeel, -wChOut, zKeel],
        [xGun, -wGunOut, zGun - paperT * 0.7],
      ];

      const ring = [];
      const allPts = topPts.concat(botPts);
      for (let j = 0; j < 14; j += 1) {
        const p = allPts[j];
        const rx = p[0] * cosY - p[1] * sinY;
        const ry = p[0] * sinY + p[1] * cosY;
        const rz = p[2];
        // Hollow interior cockpit trough AO (indices 1, 2, 4, 5 are the recessed interior V-trough!)
        const isInnerTrough = (j === 1 || j === 2 || j === 4 || j === 5);
        const troughAo = isInnerTrough ? (0.48 + 0.22 * au) : (j === 3 ? 0.98 : 0.88);
        ring.push({
          x: rx,
          y: ry,
          z: rz,
          uUv: (u + 1.0) * 0.5,
          vUv: j / 14.0,
          ao: troughAo,
          proj: projectOblique(rx, ry, rz, halfQ, scalePx, 0, cyOff),
        });
      }
      rings.push(ring);
    }

    // Build quads with exact 28-deg EdgeSplit: smooth vertex normals along curved longitudinal u-stations,
    // razor-crisp hard fold splits across distinct profile panels j (partId = 100 + j)!
    const nU = rings.length;
    const nProf = 14;
    const panelNormals = [];
    for (let iu = 0; iu < nU - 1; iu += 1) {
      const rowN = [];
      const r0 = rings[iu];
      const r1 = rings[iu + 1];
      for (let j = 0; j < nProf; j += 1) {
        const jn = (j + 1) % nProf;
        const a = r0[j], b = r0[jn], c = r1[jn], d = r1[j];
        const fn1 = normalize3(...cross3(b.x - a.x, b.y - a.y, b.z - a.z, c.x - a.x, c.y - a.y, c.z - a.z));
        const fn2 = normalize3(...cross3(c.x - a.x, c.y - a.y, c.z - a.z, d.x - a.x, d.y - a.y, d.z - a.z));
        let qn = normalize3(fn1[0] + fn2[0], fn1[1] + fn2[1], fn1[2] + fn2[2]);
        if (qn[0] * CAM_VIEW[0] + qn[1] * CAM_VIEW[1] + qn[2] * CAM_VIEW[2] < 0) {
          qn = [-qn[0], -qn[1], -qn[2]];
        }
        rowN.push(qn);
      }
      panelNormals.push(rowN);
    }

    // Smooth vertex normals along each panel strip j across u_stations (only averaging when dihedral < 28 deg!)
    const stripVertN = [];
    for (let iu = 0; iu < nU; iu += 1) {
      const rowVN = [];
      for (let j = 0; j < nProf; j += 1) {
        const prev = iu > 0 ? panelNormals[iu - 1][j] : null;
        const next = iu < nU - 1 ? panelNormals[iu][j] : null;
        if (prev && next) {
          const d = prev[0] * next[0] + prev[1] * next[1] + prev[2] * next[2];
          if (d > 0.8829) { // cos(28 deg) = 0.8829
            rowVN.push(normalize3(prev[0] + next[0], prev[1] + next[1], prev[2] + next[2]));
          } else {
            rowVN.push(null); // Sharp longitudinal fold (e.g. pyramid base |u|=0.44): keep crisp split!
          }
        } else {
          rowVN.push(prev || next);
        }
      }
      stripVertN.push(rowVN);
    }

    const rawTris = [];
    const pushQuadSmooth = (a, b, c, d, n0, n1, qn, partId) => {
      const na = n0 || qn;
      const nb = n0 || qn;
      const nc = n1 || qn;
      const nd = n1 || qn;
      rawTris.push({ a, b, c, na, nb, nc, partId });
      rawTris.push({ a, b: c, c: d, na, nb: nc, nc: nd, partId });
    };

    for (let iu = 0; iu < nU - 1; iu += 1) {
      const r0 = rings[iu];
      const r1 = rings[iu + 1];
      for (let j = 0; j < nProf; j += 1) {
        const jn = (j + 1) % nProf;
        const qn = panelNormals[iu][j];
        // Tag pyramid sail faces separately from flat prow deck so the pyramid triangle crease gets crisp ink!
        const isPyr = (j === 2 || j === 3) && abs(uStations[iu]) <= 0.441 && abs(uStations[iu + 1]) <= 0.441;
        const partId = isPyr ? (140 + j) : (100 + j);
        pushQuadSmooth(r0[j], r0[jn], r1[jn], r1[j], stripVertN[iu][j], stripVertN[iu + 1][j], qn, partId);
      }
    }
    const capRing = (r, flip) => {
      for (let j = 0; j < 6; j += 1) {
        const a = r[j], b = r[j + 1], c = r[13 - (j + 1)], d = r[13 - j];
        const va = flip ? d : a, vb = flip ? c : b, vc = flip ? b : c, vd = flip ? a : d;
        let qn = normalize3(...cross3(vb.x - va.x, vb.y - va.y, vb.z - va.z, vc.x - va.x, vc.y - va.y, vc.z - va.z));
        if (qn[0] * CAM_VIEW[0] + qn[1] * CAM_VIEW[1] + qn[2] * CAM_VIEW[2] < 0) qn = [-qn[0], -qn[1], -qn[2]];
        rawTris.push({ a: va, b: vb, c: vc, na: qn, nb: qn, nc: qn, partId: 120 });
        rawTris.push({ a: va, b: vc, c: vd, na: qn, nb: qn, nc: qn, partId: 120 });
      }
    };
    capRing(rings[0], true);
    capRing(rings[nU - 1], false);

    // Theme-harmonized water-bounce & shadow colors (build_origami_paper_material L2579-2631)
    const bounceCol = isWarm
      ? [0.46, 0.56, 0.78]
      : isAlab
        ? [0.56, 0.80, 0.76]
        : isLight
          ? [0.50, 0.76, 1.02]
          : [0.42, 0.70, 1.10];
    const zStops = [
      [0.00, bounceCol[0], bounceCol[1], bounceCol[2]],
      [0.26, 0.94, 0.95, 0.97],
      [0.70, 1.06, 1.03, 0.96],
    ];
    const celLow = isWarm
      ? [0.58, 0.58, 0.72]
      : isAlab
        ? [0.64, 0.72, 0.70]
        : [0.56, 0.62, 0.88];
    const celHigh = isWarm ? [1.04, 0.99, 0.91] : [1.05, 1.02, 0.97];
    const sunDir = normalize3(0.32, 0.55, 0.77);

    // Rasterize silky curved paper panels with razor-crisp 28-deg fold splits!
    for (let ti = 0; ti < rawTris.length; ti += 1) {
      const tr = rawTris[ti];
      const va = { ...tr.a, nx: tr.na[0], ny: tr.na[1], nz: tr.na[2] };
      const vb = { ...tr.b, nx: tr.nb[0], ny: tr.nb[1], nz: tr.nb[2] };
      const vc = { ...tr.c, nx: tr.nc[0], ny: tr.nc[1], nz: tr.nc[2] };

      rasterizeTriangle3D(target, va.proj, vb.proj, vc.proj, va, vb, vc, tr.partId, (w0, w1, w2, nnx, nny, nnz) => {
        const oz = w0 * va.z + w1 * vb.z + w2 * vc.z;
        const uUv = w0 * va.uUv + w1 * vb.uUv + w2 * vc.uUv;
        const ao = w0 * va.ao + w1 * vb.ao + w2 * vc.ao;

        // Ultra-subtle Japanese washi paper-fiber sheen (no heavy vertical striping!)
        const wf = 0.5 + 0.5 * sin(uUv * 24.0 * TAU);
        const lnF = smoothstep(0.86, 0.97, wf);
        const lnR = lerp(1.0, 0.94, lnF);
        const lnG = lerp(1.0, 0.96, lnF);
        const lnB = lerp(1.0, 0.99, lnF);

        // Z-height cobalt water bounce -> luminous porcelain ivory peak (L2579-2590)
        const zN = clamp(oz / 0.045, 0, 1);
        const zCol = evalColorRamp(zStops, zN);

        // Wrapped diffuse * cockpit trough AO -> 2-zone anime cel ramp (L2599-2623)
        const ndl = clamp(0.18 + 0.82 * max(0, nnx * sunDir[0] + nny * sunDir[1] + nnz * sunDir[2]), 0, 1);
        const litAo = ndl * lerp(1.0, ao, 0.52);
        const celF = smoothstep(0.24, 0.46, litAo);
        const cR = lerp(celLow[0], celHigh[0], celF);
        const cG = lerp(celLow[1], celHigh[1], celF);
        const cB = lerp(celLow[2], celHigh[2], celF);

        return [zCol[0] * lnR * cR, zCol[1] * lnG * cG, zCol[2] * lnB * cB];
      });
    }

    // Crisp warm sepia-indigo ink ONLY on true fold ridges (partId changes), depth edges & outer silhouette!
    const inkR = 54;
    const inkG = 48;
    const inkB = 74;
    const rgba = target.rgba;
    const zBuf = target.zBuf;
    const idBuf = target.idBuf;
    const creaseMask = new Float32Array(qSize * qSize);
    let boatMaxY = 0;
    for (let y = 2; y < qSize - 2; y += 1) {
      for (let x = 2; x < qSize - 2; x += 1) {
        const i = y * qSize + x;
        if (rgba[i * 4 + 3] === 0) continue;
        if (y > boatMaxY) boatMaxY = y;
        const z = zBuf[i];
        const id = idBuf[i];
        let edge = 0;
        const nbs = [i - 1, i + 1, i - qSize, i + qSize];
        for (let k = 0; k < 4; k += 1) {
          const ni = nbs[k];
          if (rgba[ni * 4 + 3] === 0) {
            edge = max(edge, 0.90); // Clean outer silhouette contour
          } else {
            const dz = abs(z - zBuf[ni]);
            if (dz > 0.008) edge = max(edge, 0.84);
            else if (idBuf[ni] !== id) edge = max(edge, 0.72); // True folded paper ridge only (zero station ribs!)
          }
        }
        creaseMask[i] = edge;
      }
    }
    for (let i = 0; i < creaseMask.length; i += 1) {
      if (creaseMask[i] > 0.01) {
        const f = creaseMask[i] * (isLight ? 0.82 : 0.74);
        const i4 = i * 4;
        rgba[i4] = round(lerp(rgba[i4], inkR, f));
        rgba[i4 + 1] = round(lerp(rgba[i4 + 1], inkG, f));
        rgba[i4 + 2] = round(lerp(rgba[i4 + 2], inkB, f));
      }
    }

    // Soft, vertically-flipped, gently wave-rippled translucent water reflection right beneath waterline!
    const boatSnap = new Uint8ClampedArray(rgba);
    const mirrorY = min(qSize - 8, boatMaxY - round(qSize * 0.035));
    const bounceTintR = round(pal.boatBounce[0] * 255);
    const bounceTintG = round(pal.boatBounce[1] * 255);
    const bounceTintB = round(pal.boatBounce[2] * 255);

    for (let y = mirrorY; y < qSize - 2; y += 1) {
      const distY = y - mirrorY;
      const srcY = round(mirrorY - distY * 1.18);
      if (srcY < 2 || srcY >= qSize) continue;
      const fade = exp(-distY / (qSize * 0.12)) * (isLight ? 0.24 : 0.32);
      if (fade < 0.015) continue;
      const waveShift = sin(distY * 0.34) * (1.8 + distY * 0.045);
      for (let x = 2; x < qSize - 2; x += 1) {
        const dstIdx4 = (y * qSize + x) * 4;
        if (boatSnap[dstIdx4 + 3] > 20) continue; // Only paint reflection on water below the hull
        const sx = clamp(round(x + waveShift), 0, qSize - 1);
        const srcIdx4 = (srcY * qSize + sx) * 4;
        const sa = boatSnap[srcIdx4 + 3];
        if (sa < 20) continue;
        const rr = round(lerp(boatSnap[srcIdx4], bounceTintR, 0.38));
        const rg = round(lerp(boatSnap[srcIdx4 + 1], bounceTintG, 0.38));
        const rb = round(lerp(boatSnap[srcIdx4 + 2], bounceTintB, 0.38));
        blendOverPixel(rgba, dstIdx4, rr, rg, rb, (sa / 255) * fade);
      }
    }
  }

  // Bake full 4-quadrant POT 1024x1024 3D Motif Sprite Atlas for a theme (cached per theme!)
  function createMotif3DAtlas(doc, themeKey = 'obsidian-dark', size = 1024) {
    const out = doc.createElement('canvas');
    out.width = size;
    out.height = size;
    const outCtx = safeTry(() => out.getContext('2d'));
    if (!outCtx) return out;

    const pal = resolvePalette(themeKey);
    const qSize = max(128, floor(size * 0.5));
    const canPutImageData = isFn(outCtx.createImageData) && isFn(outCtx.putImageData);

    if (!canPutImageData) {
      // Minimal headless mock fallback
      outCtx.clearRect(0, 0, size, size);
      outCtx.fillStyle = '#E8F0FF';
      outCtx.fillRect(16, 16, qSize - 32, qSize - 32);
      return out;
    }

    const writeQuad = (target, qx, qy) => {
      dilateTransparentBorders(target.rgba, qSize);
      const img = outCtx.createImageData(qSize, qSize);
      img.data.set(target.rgba);
      outCtx.putImageData(img, qx, qy);
    };

    // Q(0,0): Studio 3D CD-ROM Lily Pad (notch -38 deg)
    const qCdA = createQuadTarget(qSize);
    bakeCdLotusPadToTarget(qCdA, { pal, themeKey, yawDeg: -38.0, hasLotusShadow: false });
    writeQuad(qCdA, 0, 0);

    // Q(1,0): Studio 3D Hero CD-ROM Lily Pad + 4-Tier 22-Petal 3D Sculpted Porcelain Lotus
    const qHero = createQuadTarget(qSize);
    bakeCdLotusPadToTarget(qHero, { pal, themeKey, yawDeg: 24.0, hasLotusShadow: true, lotusCx: 0.16, lotusCy: 0.14 });
    bakeLotusFlowerToTarget(qHero, { pal, themeKey, locX: 0.16, locY: 0.14, locZ: 0.028, lotusScale: 4.15 });
    writeQuad(qHero, qSize, 0);

    // Q(0,1): Studio 3D 15-Station Closed-Manifold Folded Origami Paper Boat + Rippled Water Reflection
    const qBoat = createQuadTarget(qSize);
    bakeOrigamiBoatToTarget(qBoat, { pal, themeKey });
    writeQuad(qBoat, 0, qSize);

    // Q(1,1): Companion 3D CD-ROM Lily Pad (notch +146 deg) for natural organic variety
    const qCdB = createQuadTarget(qSize);
    bakeCdLotusPadToTarget(qCdB, { pal, themeKey, yawDeg: 146.0, hasLotusShadow: false });
    writeQuad(qCdB, qSize, qSize);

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
precision highp float;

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
uniform vec4 u_binParams;      // (binGainA, binGainB, binCometGlow, unused)
uniform vec4 u_gains;          // (causticGain, textGain, rippleGain, stardustGain)
uniform vec4 u_ecoParams;      // (petalAlpha, activeCdPads, activePetals, stardustMul)

uniform sampler2D u_textTex;   // R = full-canvas airy BSOD glyphs, G = tight ~3px hairline micro-shadow
uniform sampler2D u_binaryTex; // R = continuous edge-to-edge 0/1 & hex words, G = bus rails, B = flat lane phase
uniform sampler2D u_motifTex;  // 4-quadrant 1024x1024 3D-projected Blender-grade CD/Lotus/OrigamiBoat atlas!

uniform vec4 u_ripples[${MAX_RIPPLES}];  // (wx, wy, ageSec, strength)
uniform vec4 u_cdPads[${MAX_CD_PADS}];   // (wx, wy, worldHalfSize, quadIndex 0/1/3)
uniform vec4 u_cdMeta[${MAX_CD_PADS}];   // (rockTilt, hasLotus, diffractPhase, pulsePhase)
uniform vec4 u_boat;                     // (wx, wy, headingRad, worldHalfSize)
uniform vec4 u_boatMeta;                 // (rockTilt, wakeStrength, bob, active)
uniform vec4 u_petals[${MAX_PETALS}];    // (wx, wy, yawRad, scale)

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

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  v += a * vnoise(p); p = m * p * 2.03 + vec2(7.1, 3.3); a *= 0.5;
  v += a * vnoise(p); p = m * p * 2.01 + vec2(2.7, 9.4); a *= 0.5;
  v += a * vnoise(p);
  return v / 0.91;
}

// Smooth Voronoi Caustics (F1 - Smooth F1)
float voronoiCausticDiff(vec2 p, float ph) {
  vec2 n = floor(p);
  vec2 f = fract(p);
  float f1 = 8.0;
  float smoothAcc = 0.0;
  const float k = 15.0;

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      vec2 anim = 0.5 + 0.34 * vec2(sin(ph + TAU_VAL * o.x), cos(ph + TAU_VAL * o.y));
      vec2 r = g + anim - f;
      float d = length(r);
      f1 = min(f1, d);
      smoothAcc += exp(-k * d);
    }
  }
  float smoothF1 = -log(max(smoothAcc, 1e-6)) / k;
  return max(0.0, f1 - smoothF1);
}

// Sculpted floating rose-blush lotus petal
vec4 evalPetalSculpted(vec2 pw, vec4 pt, vec2 swellGrad) {
  vec2 d = pw - pt.xy;
  float sc = pt.w;
  if (dot(d, d) > sc * sc * 2.4) return vec4(0.0);
  float ca = cos(-pt.z);
  float sa = sin(-pt.z);
  vec2 lp = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca) / max(0.001, sc);
  float t = clamp((lp.x + 0.55) / 1.15, 0.0, 1.0);
  float halfW = 0.35 * sin(t * 3.14159265) * (0.72 + 0.42 * (1.0 - t));
  float mask = smoothstep(halfW + 0.04, halfW - 0.03, abs(lp.y)) * smoothstep(-0.62, -0.45, lp.x) * smoothstep(0.66, 0.48, lp.x);
  if (mask <= 0.001) return vec4(0.0);
  float cup = clamp(1.0 - (lp.y * lp.y) / max(0.01, halfW * halfW), 0.0, 1.0);
  float shade = 0.80 + 0.24 * cup + clamp(dot(swellGrad, vec2(ca, sa)) * 1.4, -0.08, 0.10);
  float spec = pow(max(1e-4, cup), 3.0) * smoothstep(0.35, 0.85, t);
  return vec4(mask, t, shade, spec);
}

// Continuous Deep Submerged Kernel Bitstream Bus Layer (3-channel POT atlas: R=0/1 & hex, G=rails, B=flat lane phase)
vec2 evalKernelBusLayer(
  vec2 pw, vec2 binWarp, float tSec,
  float depthPar, vec2 dirU, float uvScale, vec2 flowVel,
  float pulseFreq, float laneJitter, float cometSpeed, float tailPow,
  float steadyFloor, float railGain
) {
  // Canvas2D y=0 (top of glyph) uploads to WebGL v=0 (UNPACK_FLIP_Y_WEBGL=false).
  // In +y-up world space, +v (top->bottom of glyph) is 90 deg CW from +u (left->right): vec2(dirU.y, -dirU.x)!
  vec2 dirV = vec2(dirU.y, -dirU.x);
  vec2 deepPos = pw * (1.0 + depthPar) + binWarp;
  vec2 buv = vec2(dot(deepPos, dirU), dot(deepPos, dirV)) * uvScale + flowVel * tSec;
  vec3 s = texture2D(u_binaryTex, buv).rgb;
  float glyph = s.r;
  float rail = s.g;
  if (glyph < 0.015 && rail < 0.015) return vec2(0.0);

  float lanePhase = s.b;
  float laneSpeed = cometSpeed * (0.86 + 0.28 * fract(lanePhase * 7.31));
  float xHead = fract(buv.x * pulseFreq + lanePhase * (1.0 + laneJitter * 4.0) - tSec * laneSpeed * 0.26);
  float tail = pow(max(1e-4, xHead), tailPow);
  float head = smoothstep(0.84, 0.985, xHead) * smoothstep(1.0, 0.988, xHead);
  float pkt = clamp(tail * 0.56 + head * 0.92, 0.0, 1.0);

  float glyphLum = glyph * mix(steadyFloor, 1.0, pkt);
  float railLum = rail * mix(0.34 * railGain, 0.82 * railGain, pkt);
  return vec2(clamp(glyphLum + railLum, 0.0, 1.0), pkt);
}

// Sample a quadrant [qCol, qRow] of the 1024x1024 3D-projected Blender-grade motif atlas
vec4 sampleMotifQuad(vec2 localNorm, float qCol, float qRow) {
  // localNorm in [-1, +1] (x: left->right, y: bottom->top on screen -> flipped into canvas top-down Y)
  if (abs(localNorm.x) > 0.992 || abs(localNorm.y) > 0.992) return vec4(0.0);
  vec2 uvInQuad = vec2(localNorm.x * 0.5 + 0.5, 0.5 - localNorm.y * 0.5);
  uvInQuad = clamp(uvInQuad, 0.004, 0.996);
  vec2 atlasUv = vec2(qCol * 0.5 + uvInQuad.x * 0.5, qRow * 0.5 + uvInQuad.y * 0.5);
  return texture2D(u_motifTex, atlasUv);
}

// Composite 3D-Baked Optical CD-ROM Lily Pad (with optional 4-tier 22-petal 3D sculpted lotus) + dynamic water bloom/halo
vec3 compose3dCdPad(vec3 col, vec2 pw, vec4 pad, vec4 meta, vec2 swellGrad, float tSec, float amb) {
  vec2 d = pw - pad.xy;
  float halfS = pad.z;
  float maxR = halfS * 1.48;
  if (dot(d, d) > maxR * maxR) return col;

  // Gentle dynamic ripple rocking tilt & buoyancy shift
  float tilt = meta.x * 0.055;
  float ca = cos(tilt);
  float sa = sin(tilt);
  vec2 dr = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca);

  // Oblique disc radial coordinate (matching 42-deg elevation aspect ~0.67)
  float discR = halfS * 0.83;
  vec2 ellD = vec2(dr.x, (dr.y + halfS * 0.08) / 0.67);
  float rNorm = length(ellD) / max(0.001, discR);

  // 1) Soft submerged drop shadow offset gently under the floating 3D CD pad
  vec2 shD = vec2(dr.x - 0.024 - swellGrad.x * 0.035, (dr.y + halfS * 0.08 + 0.032 - swellGrad.y * 0.035) / 0.67);
  float shR = length(shD) / max(0.001, discR);
  if (shR < 1.18) {
    float shMask = smoothstep(1.16, 0.80, shR) * smoothstep(0.11, 0.22, shR);
    col *= (1.0 - shMask * (u_isLight > 0.5 ? 0.10 : 0.18) * amb);
  }

  // 2) Luminous twilight pearlescent water-glow bloom + pulsing concentric water-contact rings
  if (rNorm > 0.78 && rNorm < 1.66) {
    float bDist = max(0.0, rNorm - 0.94);
    float outerBloom = exp(-bDist * bDist / 0.15) * smoothstep(1.66, 0.96, rNorm) * amb;
    if (u_isLight < 0.5) {
      col += mix(u_colSpark, u_colCdTint, 0.52) * (outerBloom * 0.30);
    } else {
      col = mix(col, vec3(1.0), clamp(outerBloom * 0.22, 0.0, 0.20));
    }

    if (rNorm > 0.96 && rNorm < 1.58) {
      float haloEnv = smoothstep(0.98, 1.06, rNorm) * smoothstep(1.58, 1.08, rNorm);
      float hWave = sin((rNorm - 1.0) * 23.0 - tSec * 2.0 + meta.w * TAU_VAL);
      float haloLine = smoothstep(0.85, 0.99, hWave) * haloEnv * amb;
      if (u_isLight < 0.5) {
        col += mix(u_colSpark, u_colCdTint, 0.45) * (haloLine * 0.26);
      } else {
        col = mix(col, u_colRipple, clamp(haloLine * 0.24, 0.0, 0.22));
      }
    }
  }

  // 3) Sample 512x512 studio-grade 3D-projected CD-ROM (+ optional 4-tier 22-petal lotus) sprite!
  vec2 loc = dr / max(0.001, halfS);
  float qIdx = pad.w;
  float qCol = mod(qIdx, 2.0);
  float qRow = floor(qIdx * 0.5);
  vec4 sp = sampleMotifQuad(loc, qCol, qRow);
  if (sp.a > 0.004) {
    // Subtle real-time dynamic iridescent glint modulation when ripples rock the CD disc
    float dynGlint = 1.0 + 0.06 * sin(tSec * 1.1 + meta.z + loc.x * 3.2 - loc.y * 2.6);
    vec3 sCol = clamp(sp.rgb * dynGlint, 0.0, 1.0);
    col = mix(col, sCol, clamp(sp.a * amb, 0.0, 0.98));
  }
  return col;
}

// Composite 3D-Baked 15-Station Folded Origami Paper Boat + Rippled Reflection + Dynamic Kelvin V-Wake
vec3 compose3dOrigamiBoat(vec3 col, vec2 pw, vec4 boat, vec4 meta, vec2 swellGrad, float tSec, float amb) {
  if (meta.w < 0.5 || amb <= 0.02) return col;
  vec2 d = pw - boat.xy;
  float halfS = boat.w;
  float maxR = halfS * 2.45;
  if (dot(d, d) > maxR * maxR) return col;

  // 1) Whisper-thin dynamic fading Kelvin V-wake trailing behind the boat's stern
  float head = boat.z;
  float cH = cos(-head);
  float sH = sin(-head);
  vec2 lp = vec2(d.x * cH - d.y * sH, d.x * sH + d.y * cH) / max(0.001, halfS * 0.92);
  if (lp.x < 0.18 && lp.x > -2.25 && abs(lp.y) < 1.15) {
    float aft = 0.18 - lp.x;
    float armY = 0.14 + aft * 0.34;
    float wakeD = abs(abs(lp.y) - armY);
    float wakeInD = abs(abs(lp.y) - armY * 0.62);
    float wakeFade = smoothstep(0.0, 0.28, aft) * smoothstep(2.15, 0.20, aft);
    float wakeLine = (smoothstep(0.072, 0.012, wakeD) + smoothstep(0.055, 0.012, wakeInD) * 0.36)
                   * wakeFade * (0.50 + 0.50 * meta.y) * amb;
    if (wakeLine > 0.001) {
      if (u_isLight < 0.5) {
        col += mix(u_colRipple, u_colSpark, 0.35) * (wakeLine * 0.30);
      } else {
        col = mix(col, u_colRipple, clamp(wakeLine * 0.32, 0.0, 0.26));
      }
    }
  }

  // 2) Soft submerged hull shadow & delicate glowing waterline contact meniscus
  float rock = meta.x * 0.065;
  float cR = cos(rock);
  float sR = sin(rock);
  vec2 dr = vec2(d.x * cR - d.y * sR, d.x * sR + d.y * cR + meta.z * 0.18);
  vec2 shD = vec2((dr.x - 0.018) / (halfS * 0.68), (dr.y + halfS * 0.06 + 0.022) / (halfS * 0.28));
  float shM = smoothstep(1.15, 0.45, length(shD));
  if (shM > 0.001) {
    col *= (1.0 - shM * (u_isLight > 0.5 ? 0.10 : 0.20) * amb);
  }

  // 3) Sample Quadrant (0, 1) of 1024x1024 3D motif atlas (exact 15-station folded boat + rippled water reflection!)
  vec2 loc = dr / max(0.001, halfS);
  // Subtle real-time wave shimmer ONLY on the lower water reflection region (loc.y < -0.14)
  if (loc.y < -0.14) {
    loc.x += sin(loc.y * 28.0 + tSec * 2.2) * 0.012 * smoothstep(-0.14, -0.55, loc.y);
  }
  vec4 sp = sampleMotifQuad(loc, 0.0, 1.0);
  if (sp.a > 0.004) {
    col = mix(col, clamp(sp.rgb, 0.0, 1.0), clamp(sp.a * amb, 0.0, 0.98));
  }
  return col;
}

// O(1) Procedural Twilight Prism Stardust Pinpoints around the outer pond perimeter (0 center clutter!)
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

  vec2 fadeP = pw + vec2(0.28, -0.12);
  float fadeN = fbm2(fadeP * 0.68 + vec2(0.025 * cos(ph), 0.025 * sin(ph)));
  float bsodBreath = mix(0.72, 1.00, smoothstep(0.20, 0.74, fadeN));

  vec2 txtSpotP = (pScreen - vec2(0.01, -0.02)) * vec2(0.50 / max(1.0, aspect * 0.62), 0.80);
  float txtSpot = smoothstep(1.28, 0.26, length(txtSpotP));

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
  // 4. Single-Layer Smooth Voronoi Caustic Web + Vein-Only Meniscus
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
  // 5. Pool Floor Base Color
  // -------------------------------------------------------------------------
  vec3 col = mix(u_colCorner, u_colMid, yGrad);
  col = mix(col, u_colSpot, spotFalloff * u_spotStrength);
  float seaVarMask = bsodBreath * spotFalloff * 0.14 * u_spotStrength;
  col = mix(col, u_colSpot * (u_isLight > 0.5 ? 0.96 : 1.12), seaVarMask);

  // Pre-sample full-canvas BSOD atlas (R = crisp display glyphs across center+edges, G = hairline ~3px micro-shadow!)
  vec2 refractPos = pw + warpVec * 0.056 + vec2(0.075, -0.065) * cDiff + swellGrad * 0.35 + ringTxtRefract;
  vec2 txtU = vec2(0.866025, -0.500000);
  vec2 txtV = vec2(-0.500000, -0.866025);
  vec2 txtUv = vec2(dot(refractPos, txtU), dot(refractPos, txtV)) * 0.255 + vec2(0.42, 0.48);
  vec2 txtSample = texture2D(u_textTex, txtUv).rg;
  float rawGlyph = txtSample.r;
  // Hairline micro-duck ONLY (<=24% directly behind the 3px glyph edge — ZERO dark holes or breaks in binary!)
  float hairShadow = txtSample.g * bsodBreath * txtSpot;
  float binaryMicroDuck = mix(1.0, 0.76, smoothstep(0.12, 0.85, hairShadow));

  // -------------------------------------------------------------------------
  // 5B. 2-Layer Continuous Unbroken Micro-Fine Deep Submerged Kernel Bitstream Rivers
  //     Gentle 0.68..1.00 continuous ocean-current floor — ZERO bald patches or gaps!
  // -------------------------------------------------------------------------
  float binCorridorN = fbm2(pw * 0.40 + vec2(-0.070 * u_time, 0.028 * u_time));
  float binCorridor = mix(0.68, 1.00, smoothstep(0.22, 0.78, binCorridorN));
  float binOuterVig = mix(0.32, 1.00, smoothstep(1.62, 0.46, vigLen));
  float binSpatial = binCorridor * binOuterVig * binaryMicroDuck * u_ambient;

  vec2 binWarpA = swellGrad * 0.12 + warpVec * 0.018 + ringTxtRefract * 0.48;
  vec2 binWarpB = swellGrad * 0.16 + warpVec * 0.024 + ringTxtRefract * 0.34;

  // Layer B: Abyssal Deep Core Bitstream Matrix (+13 deg, deeper parallax, 0.5x smaller & slower)
  vec2 busB = evalKernelBusLayer(
    pw, binWarpB, u_time,
    0.22, vec2(0.974370, 0.224951), 0.82, vec2(-0.030, -0.001),
    1.20, 0.18, 1.95, 0.30,
    0.46, 0.44
  );
  vec3 colBinB = mix(u_colBinBaseB, u_colBinCometB, busB.y);
  col = mix(col, colBinB, clamp(busB.x * binSpatial * u_binParams.y, 0.0, 0.24));

  // Layer A: Continuous Mid-Deep Parallel Kernel Bitstream Buses (+22 deg counter-angled vs -30 deg BSOD, ~12-13px crisp right-side-up!)
  vec2 busA = evalKernelBusLayer(
    pw, binWarpA, u_time,
    0.08, vec2(0.927184, 0.374607), 0.48, vec2(-0.056, -0.002),
    1.45, 0.34, 2.35, 0.54,
    0.54, 0.72
  );
  vec3 colBinA = mix(u_colBinBaseA, u_colBinCometA, busA.y);
  float facA = clamp(busA.x * binSpatial * u_binParams.x, 0.0, 0.58);
  col = mix(col, colBinA, facA);
  float cometCrest = busA.x * busA.y * busA.y * binSpatial * u_binParams.z;
  if (u_isLight < 0.5) {
    col += u_colBinCometA * cometCrest;
  } else {
    col = mix(col, u_colBinCometA, clamp(cometCrest * 0.78, 0.0, 0.24));
    col = mix(col, u_colSpark, clamp(cometCrest * 0.30, 0.0, 0.14));
  }

  // -------------------------------------------------------------------------
  // 6. Full-Canvas Airy Mid-Water C1 Snell-Refracted Diagonal BSOD Display Text
  //    (Center AND edges evenly balanced; separated by 3.4x scale + crisp frost-white vs deep cobalt!)
  // -------------------------------------------------------------------------
  float glyphCrisp = smoothstep(0.18, 0.80, rawGlyph);
  float txtVis = glyphCrisp * bsodBreath * txtSpot * u_gains.y * u_ambient;
  vec3 txtCol = mix(u_colTextA, u_colTextB, txtSpot);
  col = mix(col, txtCol, clamp(txtVis, 0.0, 0.84));

  float txtSpark = smoothstep(0.28, 0.72, glyphCrisp) * smoothstep(0.24, 0.66, txtSpot * bsodBreath) * ridgeCore * u_ambient;
  if (u_isLight < 0.5) {
    col += u_colSpark * (txtSpark * 0.44);
  } else {
    col = mix(col, u_colSpark, txtSpark * 0.32);
  }

  // -------------------------------------------------------------------------
  // 7. Surface Optical Layer: Voronoi Caustics + Hairline Ripples + Silky Specular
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
  // 8. Studio-Grade 3D-Projected Peripheral Y2K/Dreamcore Motifs
  //    (3D CD-ROM Lily Pads + 4-Tier 22-Petal Porcelain Lotus, 15-Station 3D
  //     Origami Paper Boat + Rippled Reflection, Rose Petals, Outer Stardust)
  // -------------------------------------------------------------------------
  for (int i = 0; i < ${MAX_CD_PADS}; i++) {
    if (float(i) >= u_ecoParams.y) break;
    col = compose3dCdPad(col, pw, u_cdPads[i], u_cdMeta[i], swellGrad, u_time, u_ambient);
  }

  col = compose3dOrigamiBoat(col, pw, u_boat, u_boatMeta, swellGrad, u_time, u_ambient);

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
  // Shared Pond Ecology Simulation (Ripples, 3D CD-ROM Pads, 3D Origami Boat, Petals)
  // Zero dragonfly, zero fish!
  // ============================================================================
  function createPondEcology() {
    const rand = seededRand(20261113);

    const ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i += 1) {
      ripples.push({ x: 0, y: 0, age: 99, strength: 0, source: 'none' });
    }

    // 3 Peripheral Studio 3D CD-ROM Lily Pads (quadIdx: 1 = Hero CD+4-tier Lotus, 0 = Clean CD A, 3 = Companion CD B)
    const cdPads = [
      { bx: -0.90, by: -0.44, x: -0.90, y: -0.44, halfSize: 0.255, quadIdx: 1, hasLotus: 1, diffractPhase: 0.40, rockTilt: 0, rockVel: 0, pulsePhase: 0.0, driftSeed: 0.5 },
      { bx: 0.86, by: 0.26, x: 0.86, y: 0.26, halfSize: 0.202, quadIdx: 0, hasLotus: 0, diffractPhase: 2.15, rockTilt: 0, rockVel: 0, pulsePhase: 0.37, driftSeed: 2.3 },
      { bx: 0.78, by: -0.58, x: 0.78, y: -0.58, halfSize: 0.168, quadIdx: 3, hasLotus: 0, diffractPhase: 4.10, rockTilt: 0, rockVel: 0, pulsePhase: 0.71, driftSeed: 4.1 },
    ];

    // 1 Lone Studio 3D 15-Station Folded Origami Paper Boat drifting serenely along the upper-left margin
    const boat = {
      bx: -0.88,
      by: 0.52,
      x: -0.88,
      y: 0.52,
      heading: -0.42,
      halfSize: 0.238,
      rockTilt: 0,
      rockVel: 0,
      wakeStrength: 0.44,
      bob: 0,
      wakeCooldown: 0,
      active: true,
    };

    // 4 Sculpted rose-blush drifting lotus petals around calm peripheral pond edges
    const petals = [
      { bx: -0.44, by: -0.70, x: -0.44, y: -0.70, yaw: 0.58, scale: 0.062, driftPhase: 0.4 },
      { bx: 0.46, by: 0.64, x: 0.46, y: 0.64, yaw: -0.85, scale: 0.056, driftPhase: 2.6 },
      { bx: -0.92, by: 0.04, x: -0.92, y: 0.04, yaw: 1.95, scale: 0.054, driftPhase: 4.5 },
      { bx: 0.86, by: -0.04, x: 0.86, y: -0.04, yaw: -2.15, scale: 0.052, driftPhase: 1.7 },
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
      r.age = 0.02;
      r.strength = strength;
      r.source = source;

      counters.totalRipplesSpawned += 1;
      if (source === 'click') counters.clickRipples += 1;
      else if (source === 'brush') counters.brushRipples += 1;
      else if (source === 'mascot') counters.mascotRipples += 1;
      else if (source === 'boat-wake') counters.boatWakeRipples += 1;
      else if (source === 'ambient') counters.ambientRipples += 1;

      if (source !== 'boat-wake') {
        for (let i = 0; i < cdPads.length; i += 1) {
          const pad = cdPads[i];
          const d = hypot(pad.x - wx, pad.y - wy);
          if (d < 1.35) {
            const imp = (1 - d / 1.35) * strength;
            pad.rockVel += (pad.x >= wx ? 1 : -1) * imp * 2.2;
          }
        }
        const db = hypot(boat.x - wx, boat.y - wy);
        if (db < 1.45) {
          const impB = (1 - db / 1.45) * strength;
          boat.rockVel += (boat.x >= wx ? 1 : -1) * impB * 2.6;
          boat.wakeStrength = min(1.0, boat.wakeStrength + impB * 0.48);
        }
      }
      return true;
    }

    function step(animMs, aspect, still) {
      if (lastSimMs < 0) lastSimMs = animMs;
      const dt = still ? 0 : clamp((animMs - lastSimMs) * 0.001, 0, 0.1);
      lastSimMs = animMs;

      const tSec = animMs * 0.001;
      const phase = tSec * (TAU / WAVE_LOOP_SEC);
      const boundX = max(1.2, aspect * 1.15);
      const boundY = 1.18 * PERSPECTIVE_Y;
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

      for (let i = 0; i < cdPads.length; i += 1) {
        const pad = cdPads[i];
        const anchorX = pad.bx * sideScale;
        const anchorY = pad.by;
        const wv = evalWaterWave(anchorX, anchorY, phase);
        pad.x = anchorX + wv.orbx * 1.1 + sin(tSec * 0.16 + pad.driftSeed) * 0.020;
        pad.y = anchorY + wv.orby * 1.1 + cos(tSec * 0.13 + pad.driftSeed) * 0.016;
        if (dt > 0) {
          const springAcc = -pad.rockTilt * 5.2 - pad.rockVel * 2.4 + wv.dzdx * 1.2;
          pad.rockVel += springAcc * dt;
          pad.rockTilt = clamp(pad.rockTilt + pad.rockVel * dt, -1.2, 1.2);
          pad.diffractPhase = (pad.diffractPhase + dt * (0.14 + abs(pad.rockTilt) * 0.55)) % TAU;
        }
      }

      const bArcX = boat.bx * sideScale + sin(tSec * 0.14 + 0.4) * 0.075;
      const bArcY = boat.by + cos(tSec * 0.11 + 0.9) * 0.042;
      const bWv = evalWaterWave(bArcX, bArcY, phase);
      const prevBx = boat.x;
      const prevBy = boat.y;
      boat.x = bArcX + bWv.orbx * 1.35;
      boat.y = bArcY + bWv.orby * 1.35;
      boat.bob = bWv.z;
      const vx = cos(tSec * 0.14 + 0.4) * 0.075 * 0.14;
      const vy = -sin(tSec * 0.11 + 0.9) * 0.042 * 0.11;
      boat.heading = -0.40 + sin(tSec * 0.12) * 0.12 + atan2(vy, max(0.012, abs(vx) + 0.025)) * 0.25;
      if (dt > 0) {
        const bAcc = -boat.rockTilt * 6.0 - boat.rockVel * 2.6 + bWv.dzdy * 1.5;
        boat.rockVel += bAcc * dt;
        boat.rockTilt = clamp(boat.rockTilt + boat.rockVel * dt, -1.2, 1.2);
        boat.wakeStrength = max(0.38, boat.wakeStrength - dt * 0.25);
        boat.wakeCooldown = max(0, boat.wakeCooldown - dt);
        if (!still && boat.wakeStrength > 0.52 && boat.wakeCooldown <= 0 && hypot(boat.x - prevBx, boat.y - prevBy) >= 0) {
          boat.wakeCooldown = 0.75;
          const sternX = boat.x - cos(boat.heading) * boat.halfSize * 0.55;
          const sternY = boat.y - sin(boat.heading) * boat.halfSize * 0.55;
          spawnRippleWorld(sternX, sternY, { strength: 0.28 + boat.wakeStrength * 0.14, source: 'boat-wake', nowMs: animMs });
        }
      }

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
    let motifTex = null;
    let textAtlasCanvas = null;
    let binaryAtlasCanvas = null;
    let motifAtlasCanvas = null;
    let motifAtlasKey = '';
    const motifAtlasCache = new Map();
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

    function ensureMotifAtlas(themeKey) {
      if (!doc) return null;
      const key = PALETTES[themeKey] ? themeKey : 'obsidian-dark';
      if (motifAtlasCanvas && motifAtlasKey === key) return motifAtlasCanvas;
      let cached = motifAtlasCache.get(key);
      if (!cached) {
        cached = createMotif3DAtlas(doc, key, 1024);
        motifAtlasCache.set(key, cached);
      }
      motifAtlasCanvas = cached;
      motifAtlasKey = key;
      if (gl && motifTex && !gl.isContextLost?.()) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, motifTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, motifAtlasCanvas);
      }
      return motifAtlasCanvas;
    }

    function cleanupGlResources(loseContext = false) {
      if (!gl) return;
      safeTry(() => {
        if (textTex) gl.deleteTexture(textTex);
        if (binaryTex) gl.deleteTexture(binaryTex);
        if (motifTex) gl.deleteTexture(motifTex);
        if (quadBuf) gl.deleteBuffer(quadBuf);
        if (prog) gl.deleteProgram(prog);
        if (loseContext && !gl.isContextLost?.()) {
          const ext = gl.getExtension('WEBGL_lose_context');
          ext?.loseContext?.();
        }
      });
      textTex = null;
      binaryTex = null;
      motifTex = null;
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

      // Unit 2: Studio 3D-Projected 4-Quadrant Motif Sprite Atlas (CD pads + 4-tier 22-petal Lotus + 15-station Origami Boat)
      motifTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, motifTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const mCanvas = ensureMotifAtlas(lastThemeKey);
      if (mCanvas) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mCanvas);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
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
        motifTex: loc('u_motifTex'),
        ripples: loc('u_ripples[0]') || loc('u_ripples'),
        cdPads: loc('u_cdPads[0]') || loc('u_cdPads'),
        cdMeta: loc('u_cdMeta[0]') || loc('u_cdMeta'),
        boat: loc('u_boat'),
        boatMeta: loc('u_boatMeta'),
        petals: loc('u_petals[0]') || loc('u_petals'),
      };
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
      const bw = max(1, round(cssW * dpr));
      const bh = max(1, round(cssH * dpr));
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
      if (canvas.style) {
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;
      }
    }
    applyBackingSize();

    function rgbCss(rgb, a = 1) {
      return `rgba(${round(rgb[0] * 255)}, ${round(rgb[1] * 255)}, ${round(rgb[2] * 255)}, ${clamp(a, 0, 1).toFixed(3)})`;
    }

    // Graceful Canvas2D Fallback using the EXACT SAME studio 3D Blender-grade motif atlas!
    function drawCanvas2D(pal, state, animMs, counts) {
      if (!ctx2d) return;
      const w = max(1, canvas.width);
      const h = max(1, canvas.height);
      const aspect = w / h;
      const amb = clamp(Number(state.ambientIntensity ?? 1), 0, 1);
      const spotOn = state.homeGlow !== false ? 1 : 0.45;
      const tSec = animMs * 0.001;
      const ph = tSec * (TAU / WAVE_LOOP_SEC);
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
        // 1) Continuous Edge-to-Edge Micro-Fine Submerged Binary Rivers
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
            // Exact screen-scale & orientation parity with WebGL Layer B (+13 deg) & Layer A (+22 deg)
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

        // 4) Blit EXACT SAME Studio-Grade 3D Blender-Port Sprites (CD Pads + 4-Tier 22-Petal Lotus + 3D Origami Boat!)
        const mAtlas = ensureMotifAtlas(lastThemeKey);
        if (mAtlas && isFn(ctx2d.drawImage)) {
          const qSrc = mAtlas.width * 0.5;
          for (let i = 0; i < counts.cdPads; i += 1) {
            const pad = eco.cdPads[i];
            const cx = worldToPxX(pad.x);
            const cy = worldToPxY(pad.y);
            const halfPx = pad.halfSize * unitPx;
            const qCol = pad.quadIdx % 2;
            const qRow = floor(pad.quadIdx * 0.5);
            ctx2d.save();
            ctx2d.translate(cx, cy);
            ctx2d.rotate(-pad.rockTilt * 0.055);
            if (isFn(ctx2d.createRadialGradient)) {
              const bgBloom = ctx2d.createRadialGradient(0, halfPx * 0.08, halfPx * 0.52, 0, halfPx * 0.08, halfPx * 1.18);
              bgBloom.addColorStop(0, rgbCss(pal.cdTint, (pal.isLight > 0.5 ? 0.22 : 0.30) * amb));
              bgBloom.addColorStop(1, rgbCss(pal.cdTint, 0));
              ctx2d.fillStyle = bgBloom;
              ctx2d.beginPath();
              if (isFn(ctx2d.ellipse)) ctx2d.ellipse(0, halfPx * 0.08, halfPx * 1.15, halfPx * 0.78, 0, 0, TAU);
              else ctx2d.arc(0, 0, halfPx * 1.1, 0, TAU);
              ctx2d.fill();
            }
            ctx2d.globalAlpha = amb;
            ctx2d.drawImage(mAtlas, qCol * qSrc, qRow * qSrc, qSrc, qSrc, -halfPx, -halfPx, halfPx * 2, halfPx * 2);
            ctx2d.restore();
          }

          if (counts.boat > 0) {
            const bt = eco.boat;
            const bx = worldToPxX(bt.x);
            const by = worldToPxY(bt.y);
            const halfPx = bt.halfSize * unitPx;
            ctx2d.save();
            ctx2d.translate(bx, by);
            // Subtle Kelvin V-wake
            ctx2d.save();
            ctx2d.rotate(-bt.heading);
            ctx2d.strokeStyle = rgbCss(pal.ripple, 0.28 * amb);
            ctx2d.lineWidth = max(0.8, 1.1 * dpr);
            ctx2d.beginPath();
            ctx2d.moveTo(-halfPx * 0.25, 0);
            ctx2d.lineTo(-halfPx * 1.45, -halfPx * 0.45);
            ctx2d.moveTo(-halfPx * 0.25, 0);
            ctx2d.lineTo(-halfPx * 1.45, halfPx * 0.45);
            ctx2d.stroke();
            ctx2d.restore();
            ctx2d.rotate(-bt.rockTilt * 0.065);
            ctx2d.globalAlpha = amb;
            ctx2d.drawImage(mAtlas, 0, qSrc, qSrc, qSrc, -halfPx, -halfPx, halfPx * 2, halfPx * 2);
            ctx2d.restore();
          }
        }

        // 5) Drifting Rose-Blush Petals & Outer-Perimeter Twilight Stardust Pinpoints
        if (isFn(ctx2d.beginPath) && isFn(ctx2d.arc)) {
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

    function draw(animMs = 0, state = {}, still = false) {
      if (disposed || contextLost) return false;
      if (canvas.width <= 0 || canvas.height <= 0) applyBackingSize();
      const themeKey = state.theme || lastThemeKey || 'obsidian-dark';
      lastThemeKey = themeKey;
      const pal = resolvePalette(themeKey);
      const perfMode = state.perfMode || 'balanced';
      const counts = perfTierCounts(perfMode);
      const aspect = max(1, cssW) / max(1, cssH);

      // Ensure 3D motif atlas is warm for this theme BEFORE measuring GPU per-frame render time
      if (gl && prog && uLoc) ensureMotifAtlas(themeKey);
      else if (ctx2d) ensureMotifAtlas(themeKey);

      const t0 = typeof performance !== 'undefined' && isFn(performance.now) ? performance.now() : Date.now();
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
        gl.uniform4f(uLoc.binParams, pal.binGainA, pal.binGainB, pal.binCometGlow, 0);
        gl.uniform4f(uLoc.gains, pal.causticGain, pal.textGain, pal.rippleGain, pal.stardustGain * counts.stardustMul);
        gl.uniform4f(uLoc.ecoParams, pal.petalAlpha, counts.cdPads, counts.petals, counts.stardustMul);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textTex);
        gl.uniform1i(uLoc.textTex, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, binaryTex);
        gl.uniform1i(uLoc.binaryTex, 1);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, motifTex);
        gl.uniform1i(uLoc.motifTex, 2);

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
          const p = eco.cdPads[i];
          const o = i * 4;
          uCdPadsBuf[o] = p.x;
          uCdPadsBuf[o + 1] = p.y;
          uCdPadsBuf[o + 2] = p.halfSize;
          uCdPadsBuf[o + 3] = p.quadIdx;
          uCdMetaBuf[o] = p.rockTilt;
          uCdMetaBuf[o + 1] = p.hasLotus;
          uCdMetaBuf[o + 2] = p.diffractPhase;
          uCdMetaBuf[o + 3] = p.pulsePhase;
        }
        gl.uniform4fv(uLoc.cdPads, uCdPadsBuf);
        gl.uniform4fv(uLoc.cdMeta, uCdMetaBuf);

        gl.uniform4f(uLoc.boat, eco.boat.x, eco.boat.y, eco.boat.heading, eco.boat.halfSize);
        gl.uniform4f(uLoc.boatMeta, eco.boat.rockTilt, eco.boat.wakeStrength, eco.boat.bob, counts.boat > 0 && eco.boat.active ? 1 : 0);

        for (let i = 0; i < MAX_PETALS; i += 1) {
          const p = eco.petals[i];
          const o = i * 4;
          uPetalsBuf[o] = p.x;
          uPetalsBuf[o + 1] = p.y;
          uPetalsBuf[o + 2] = p.yaw;
          uPetalsBuf[o + 3] = p.scale;
        }
        gl.uniform4fv(uLoc.petals, uPetalsBuf);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else if (ctx2d) {
        drawCanvas2D(pal, state, animMs, counts);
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
      if (motifAtlasCanvas) { safeTry(() => { motifAtlasCanvas.width = 0; motifAtlasCanvas.height = 0; }); }
      for (const c of motifAtlasCache.values()) {
        safeTry(() => { c.width = 0; c.height = 0; });
      }
      motifAtlasCache.clear();
      if (tintedTextAtlasCanvas) { safeTry(() => { tintedTextAtlasCanvas.width = 0; tintedTextAtlasCanvas.height = 0; }); }
      if (binary2DCanvas) { safeTry(() => { binary2DCanvas.width = 0; binary2DCanvas.height = 0; }); }
      textAtlasCanvas = null;
      binaryAtlasCanvas = null;
      motifAtlasCanvas = null;
      motifAtlasKey = '';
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
        motifAtlasSize: motifAtlasCanvas ? motifAtlasCanvas.width : 0,
        hasMotifTex: Boolean(motifTex || motifAtlasCanvas),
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
    createMotif3DAtlas,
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
