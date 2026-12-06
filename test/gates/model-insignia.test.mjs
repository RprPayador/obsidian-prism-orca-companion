// Gate 4: Bespoke Mainstream Model-Family Crystal Insignia & Crystal-Emitted Falling-Sand Verification
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const insignia = require(path.join(ROOT, 'src', 'runtime', 'orca-model-insignia.js'));

function createTrackingCanvasContext() {
  const fills = [];
  const texts = [];
  const forbiddenPathOps = {
    moveTo: 0,
    lineTo: 0,
    bezierCurveTo: 0,
    quadraticCurveTo: 0,
    stroke: 0,
    arc: 0,
  };
  const ctx = {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    fillStyle: '#000000',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowBlur: 0,
    fillRect(x, y, w, h) {
      fills.push({
        x,
        y,
        w,
        h,
        fillStyle: this.fillStyle,
        alpha: this.globalAlpha,
        smoothing: this.imageSmoothingEnabled,
      });
    },
    fillText(text, x, y) {
      texts.push({ text, x, y, fillStyle: this.fillStyle, font: this.font });
    },
    moveTo() { forbiddenPathOps.moveTo += 1; },
    lineTo() { forbiddenPathOps.lineTo += 1; },
    bezierCurveTo() { forbiddenPathOps.bezierCurveTo += 1; },
    quadraticCurveTo() { forbiddenPathOps.quadraticCurveTo += 1; },
    stroke() { forbiddenPathOps.stroke += 1; },
    arc() { forbiddenPathOps.arc += 1; },
    fills,
    texts,
    forbiddenPathOps,
  };
  return ctx;
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

function gridSilhouetteIoU(gridA, gridB) {
  let inter = 0;
  let union = 0;
  for (let y = 0; y < gridA.length; y++) {
    for (let x = 0; x < gridA[y].length; x++) {
      const a = gridA[y][x] !== '.';
      const b = gridB[y][x] !== '.';
      if (a || b) union++;
      if (a && b) inter++;
    }
  }
  return union ? inter / union : 1;
}

test('Gate 4.1: All 12 mainstream model families + generic fallback have unique crisp 14x14 crystal silhouettes, shimmers, and falling-sand profiles', () => {
  const expectedIds = [
    'gemini',
    'claude',
    'openai',
    'deepseek',
    'qwen',
    'kimi',
    'glm',
    'minimax',
    'grok',
    'llama',
    'mistral',
    'doubao',
    'generic',
  ];

  assert.equal(insignia.MAINSTREAM_FAMILIES.length, 12);
  assert.equal(insignia.MODEL_FAMILIES.length, 13);
  assert.deepEqual(
    insignia.MODEL_FAMILIES.map((f) => f.id),
    expectedIds
  );

  const badges = new Set();
  const shimmers = new Set();
  const trails = new Set();

  for (const fam of insignia.MODEL_FAMILIES) {
    assert.ok(fam.displayName.length > 0, `${fam.id} missing displayName`);
    assert.ok(fam.shortBadge.length >= 1 && fam.shortBadge.length <= 2, `${fam.id} shortBadge must be 1-2 chars`);
    assert.ok(fam.regex instanceof RegExp, `${fam.id} regex must be a RegExp`);
    assert.equal(fam.grid.length, 14, `${fam.id} grid must have 14 rows`);
    for (let r = 0; r < 14; r++) {
      assert.equal(fam.grid[r].length, 14, `${fam.id} row ${r} must have 14 cols`);
    }
    assert.equal(badges.has(fam.shortBadge), false, `Duplicate shortBadge: ${fam.shortBadge}`);
    assert.equal(shimmers.has(fam.shimmerStyle), false, `Duplicate shimmerStyle: ${fam.shimmerStyle}`);
    assert.equal(trails.has(fam.trailStyle), false, `Duplicate trailStyle: ${fam.trailStyle}`);
    badges.add(fam.shortBadge);
    shimmers.add(fam.shimmerStyle);
    trails.add(fam.trailStyle);

    // Verify sandProfile downward-gravity physics bounds
    assert.ok(fam.sandProfile.gravity >= 30 && fam.sandProfile.gravity <= 70, `${fam.id} gravity out of falling-sand range`);
    assert.ok(fam.sandProfile.terminalVy >= 50 && fam.sandProfile.terminalVy <= 100, `${fam.id} terminalVy out of range`);
    assert.ok(fam.sandProfile.lifeMin >= 0.5 && fam.sandProfile.lifeMax <= 1.2, `${fam.id} lifetime out of range`);

    for (const key of ['primary', 'secondary', 'highlight', 'rimDark', 'rimLight']) {
      assert.equal(typeof fam.palette[key], 'string', `${fam.id} missing palette.${key}`);
      assert.ok(fam.palette[key].length > 0, `${fam.id} empty palette.${key}`);
    }
  }

  for (let i = 0; i < insignia.MODEL_FAMILIES.length; i++) {
    for (let j = i + 1; j < insignia.MODEL_FAMILIES.length; j++) {
      const a = insignia.MODEL_FAMILIES[i];
      const b = insignia.MODEL_FAMILIES[j];
      const iou = gridSilhouetteIoU(a.grid, b.grid);
      assert.ok(
        iou < 0.85,
        `Crystal silhouettes for ${a.id} and ${b.id} are too similar (IoU=${iou.toFixed(3)})`
      );
    }
  }
});

test('Gate 4.2: Model resolution covers all 12 families, real CLI/Orca aliases, case-insensitivity, agentHint & safe fallback', () => {
  const cases = [
    ['gemini-2.5-pro', 'gemini'],
    ['GEMINI-3-FLASH-PREVIEW', 'gemini'],
    ['Gemini 4 Neon (XHigh)', 'gemini'],
    ['google/gemma-3-27b-it', 'gemini'],
    ['neon-high', 'gemini'],
    ['claude-opus-4-6', 'claude'],
    ['CLAUDE-3-7-SONNET', 'claude'],
    ['anthropic/claude-3.5-haiku', 'claude'],
    ['opus-4.5-high', 'claude'],
    ['sonnet', 'claude'],
    ['haiku-4', 'claude'],
    ['sol-pro', 'claude'],
    ['gpt-4o', 'openai'],
    ['GPT-5.3-CODEX', 'openai'],
    ['codex-mini-latest', 'openai'],
    ['astra-high', 'openai'],
    ['openai/o1-preview', 'openai'],
    ['o3-mini', 'openai'],
    ['o4-mini-high', 'openai'],
    ['chatgpt-4o-latest', 'openai'],
    ['deepseek-r1', 'deepseek'],
    ['DEEPSEEK-V3.2', 'deepseek'],
    ['ds-r1-0528', 'deepseek'],
    ['ds_v3', 'deepseek'],
    ['ds/r1', 'deepseek'],
    ['deepseek-r1-distill-qwen-32b', 'deepseek'],
    ['qwen-2.5-coder-32b', 'qwen'],
    ['QWEN3-235B-A22B', 'qwen'],
    ['qwq-32b', 'qwen'],
    ['tongyi-deepresearch', 'qwen'],
    ['kimi-k2', 'kimi'],
    ['KIMI-K2-THINKING', 'kimi'],
    ['moonshot-v1-128k', 'kimi'],
    ['glm-4.5', 'glm'],
    ['GLM-4.7-AIR', 'glm'],
    ['chatglm3-6b', 'glm'],
    ['zhipu/glm-4-plus', 'glm'],
    ['codegeex4-all-9b', 'glm'],
    ['MiniMax-M1', 'minimax'],
    ['minimax-m2.5', 'minimax'],
    ['MINIMAX/minimax-01', 'minimax'],
    ['abab6.5s-chat', 'minimax'],
    ['mm-m2', 'minimax'],
    ['grok-3', 'grok'],
    ['GROK-4-FAST', 'grok'],
    ['xai/grok-2', 'grok'],
    ['x-ai/grok-code-fast-1', 'grok'],
    ['llama-3.3-70b-instruct', 'llama'],
    ['META-LLAMA-4-SCOUT', 'llama'],
    ['codellama-34b', 'llama'],
    ['meta/scout-17b', 'llama'],
    ['mistral-large-2411', 'mistral'],
    ['CODESTRAL-2501', 'mistral'],
    ['devstral-small-2505', 'mistral'],
    ['mixtral-8x22b', 'mistral'],
    ['pixtral-large', 'mistral'],
    ['doubao-1.5-pro-32k', 'doubao'],
    ['DOUBAO-SEED-1-6', 'doubao'],
    ['seed-coder-8b', 'doubao'],
    ['skylark-pro', 'doubao'],
    ['bytedance/seed-thinking', 'doubao'],
  ];

  for (const [input, expectedId] of cases) {
    const res = insignia.resolveModelFamily(input);
    assert.equal(res.id, expectedId, `Expected "${input}" -> ${expectedId}, got ${res.id}`);
    assert.equal(res.isFallback, false, `"${input}" should not be marked fallback`);
    assert.equal(res.modelDisplay, input.trim());
  }

  const falsePositives = [
    'console-local-7b',
    'resolve-v1',
    'camera-v3',
    'local-r1',
    'apple-m1-gguf',
    'local-m2',
    'metadata-embed-v2',
    'foo3bar-instruct',
    'seeding-v1',
    'phi-4-mini',
    'command-r-plus',
    '',
    null,
    undefined,
  ];

  for (const input of falsePositives) {
    const res = insignia.resolveModelFamily(input);
    assert.equal(res.id, 'generic', `False-positive guard failed for "${String(input)}": got ${res.id}`);
    assert.equal(res.isFallback, true);
  }

  const modelWins = insignia.resolveModelFamily('deepseek-r1', 'claude-code');
  assert.equal(modelWins.id, 'deepseek');
  assert.equal(modelWins.matchedBy, 'model');

  const hintClaude = insignia.resolveModelFamily('', 'claude-code');
  assert.equal(hintClaude.id, 'claude');
  assert.equal(hintClaude.isFallback, false);
  assert.equal(hintClaude.matchedBy, 'agentHint');

  const hintCodex = insignia.resolveModelFamily('', 'codex');
  assert.equal(hintCodex.id, 'openai');
  assert.equal(hintCodex.isFallback, false);

  const hintAgy = insignia.resolveModelFamily('', 'antigravity');
  assert.equal(hintAgy.id, 'gemini');
  assert.equal(hintAgy.isFallback, false);

  const piUnknown = insignia.resolveModelFamily('local-phi-4', 'pi');
  assert.equal(piUnknown.id, 'generic');
  assert.equal(piUnknown.isFallback, true);
  assert.equal(piUnknown.modelDisplay, 'local-phi-4');
});

test('Gate 4.3: Zero-GC falling-sand pool (capacity >= 24, default 28) reuses slots with 0 allocations, zero lines/ribbons, and genuine downward gravity across all 13 families', () => {
  const pool = insignia.createTrailPool();
  assert.ok(pool.capacity >= 24, `Default pool capacity must be >= 24, got ${pool.capacity}`);
  assert.equal(pool.capacity, 28);
  assert.equal(insignia.createModelTrailPool().capacity, 28);
  assert.equal(typeof pool.render, 'function');
  assert.equal(pool.render, pool.draw);
  assert.equal(pool.activeCount(), 0);

  // Capture exact object references of all 28 pre-allocated grain structs
  const seenRefs = new Set();
  for (let i = 0; i < pool.capacity; i++) {
    const fam = insignia.MODEL_FAMILIES[i % insignia.MODEL_FAMILIES.length];
    const slotRef = pool.emit(200, 120, -20, 0, fam, 'dark');
    seenRefs.add(slotRef);
    assert.equal(pool.activeCount(), i + 1);
  }
  assert.equal(seenRefs.size, 28);

  // Emit 120 more grains while stepping physics: strictly <= capacity AND 0 new slot objects allocated!
  for (let i = 0; i < 120; i++) {
    pool.update(0.016);
    const fam = insignia.MODEL_FAMILIES[i % insignia.MODEL_FAMILIES.length];
    const slotRef = pool.emit(210 + i * 0.5, 120, -25, 0, fam, i % 2 === 0 ? 'dark' : 'light');
    assert.ok(seenRefs.has(slotRef), `Pool allocated a new slot object at emission ${i}`);
    assert.ok(pool.activeCount() <= 28, `Pool exceeded capacity: ${pool.activeCount()}`);
  }

  // Verify genuine downward gravity & 0 connected-line/stroke path ops for EVERY ONE of the 13 families!
  const CRYSTAL_X = 240;
  const CRYSTAL_Y = 100;

  for (const fam of insignia.MODEL_FAMILIES) {
    const famPool = insignia.createTrailPool(28);
    const spawned = [];
    for (let k = 0; k < 10; k++) {
      const s = famPool.emit(CRYSTAL_X, CRYSTAL_Y, 90, 0, fam, 'dark', { isCrystalVelocity: true });
      spawned.push({ slot: s, initVy: s.vy, spawnX: s.spawnX, spawnY: s.spawnY });
      // Crystal-origin emission check: |spawnX - crystalX| <= 5 && |spawnY - crystalY| <= 5
      assert.ok(
        Math.abs(s.spawnX - CRYSTAL_X) <= 5 && Math.abs(s.spawnY - CRYSTAL_Y) <= 5,
        `${fam.id} grain spawned too far from crystal: (${s.spawnX.toFixed(1)}, ${s.spawnY.toFixed(1)}) vs (${CRYSTAL_X}, ${CRYSTAL_Y})`
      );
    }

    // Advance 0.6s in crisp 0.05s steps -> verify positive vy growth AND meanFinalY > spawnY + 8!
    let vyGrewCount = 0;
    let finalYSum = 0;
    let spawnYSum = 0;
    let measured = 0;

    // Sample at 0.50s (guaranteed alive even for Grok's 0.55s min life!) and at 0.60s
    for (let step = 0; step < 10; step++) famPool.update(0.05); // t = 0.50s
    for (const item of spawned) {
      if (item.slot.active && item.slot.vy > item.initVy + 5) vyGrewCount++;
    }
    assert.ok(vyGrewCount >= 8, `${fam.id} grains must accelerate downward under gravity (vy grew on ${vyGrewCount}/10)`);

    // Finish to t = 0.60s and check mean downward displacement (for any grains still active at 0.60s, or last recorded y for any fast grain)
    for (let step = 0; step < 2; step++) famPool.update(0.05); // t = 0.60s
    for (const item of spawned) {
      // Even if a short-lived Grok grain expired right at 0.56s, its final y is stored on the struct!
      finalYSum += item.slot.y;
      spawnYSum += item.spawnY;
      measured++;
    }
    const meanFinalY = finalYSum / measured;
    const meanSpawnY = spawnYSum / measured;
    assert.ok(
      meanFinalY > meanSpawnY + 8,
      `${fam.id} falling sand failed downward gravity check at 0.6s: meanFinalY=${meanFinalY.toFixed(2)} vs meanSpawnY=${meanSpawnY.toFixed(2)}`
    );

    // Render check at t = 0.30s in BOTH dark & light themes:
    // ZERO lineTo/bezierCurveTo/quadraticCurveTo/stroke/arc — 100% fine discrete pixel fillRect grains!
    const drawPool = insignia.createTrailPool(28);
    for (let k = 0; k < 12; k++) {
      drawPool.emit(CRYSTAL_X + k * 2, CRYSTAL_Y, 80, 0, fam, 'dark', { isCrystalVelocity: true });
      drawPool.update(0.05);
    }

    for (const theme of ['dark', 'light']) {
      const ctx = createTrackingCanvasContext();
      ctx.globalAlpha = 0.85;
      drawPool.render(ctx, theme);
      assert.ok(ctx.fills.length > 0, `Falling sand draw emitted 0 fillRect ops for ${fam.id} (${theme})`);
      assert.equal(ctx.forbiddenPathOps.moveTo, 0, `${fam.id} (${theme}) must NOT call moveTo`);
      assert.equal(ctx.forbiddenPathOps.lineTo, 0, `${fam.id} (${theme}) must NOT draw connected lines`);
      assert.equal(ctx.forbiddenPathOps.bezierCurveTo, 0, `${fam.id} (${theme}) must NOT draw bezier ribbons`);
      assert.equal(ctx.forbiddenPathOps.quadraticCurveTo, 0, `${fam.id} (${theme}) must NOT draw curve ribbons`);
      assert.equal(ctx.forbiddenPathOps.stroke, 0, `${fam.id} (${theme}) must NOT stroke connected paths`);
      assert.equal(ctx.forbiddenPathOps.arc, 0, `${fam.id} (${theme}) must NOT draw blurry arcs`);
      for (const f of ctx.fills) {
        assert.ok(
          f.w <= 3 && f.h <= 3,
          `${fam.id} (${theme}) grain rect too large for fine sand (${f.w}x${f.h})`
        );
      }
      assert.equal(ctx.globalAlpha, 0.85, `globalAlpha leaked for ${fam.id} (${theme})`);
      assert.equal(ctx.imageSmoothingEnabled, true, `imageSmoothingEnabled leaked for ${fam.id} (${theme})`);
      assert.equal(ctx.shadowBlur, 0, `shadowBlur must stay 0 for crisp pixel sand ${fam.id}`);
    }

    // Expire cleanly — never leave stuck dots!
    for (let step = 0; step < 30; step++) drawPool.update(0.1);
    assert.equal(drawPool.activeCount(), 0, `Grains failed to expire cleanly for ${fam.id}`);
  }

  pool.clear();
  assert.equal(pool.activeCount(), 0);
});

test('Gate 4.4: Crystal anchor geometry, ambient vs fast emitFromCrystal(), sleeping silence & emitSandBurst() shower', () => {
  // computeCrystalAnchor places crystal cleanly above & behind pet wings/ears (NOT overlapping Pi wings or pet butt!)
  const piRight = insignia.computeCrystalAnchor(300, 200, 'right', { species: 'pi', surfaceKind: 'air' });
  const piLeft = insignia.computeCrystalAnchor(300, 200, 'left', { species: 'pi', surfaceKind: 'air' });
  const piFloor = insignia.computeCrystalAnchor(300, 200, 'right', { species: 'pi', surfaceKind: 'floor' });
  assert.equal(piRight.crystalX, 258);
  assert.equal(piRight.crystalY, 154);
  assert.equal(piLeft.crystalX, 342);
  assert.equal(piLeft.crystalY, 154);
  assert.equal(piFloor.crystalX, 258);
  assert.equal(piFloor.crystalY, 154);
  assert.ok(piRight.crystalY <= 200 - 42 && Math.abs(piRight.crystalX - 300) >= 40, 'Pi aerial crystal must clear wings/tail');

  const catFloor = insignia.computeCrystalAnchor(300, 200, 'right', { species: 'cat', surfaceKind: 'floor' });
  assert.equal(catFloor.crystalX, 266);
  assert.equal(catFloor.crystalY, 156);

  const wallL = insignia.computeCrystalAnchor(10, 200, 'right', { surfaceOrientation: 'wall-left' });
  assert.equal(wallL.crystalX, 62);
  assert.equal(wallL.crystalY, 178);

  // Ambient gentle trickle when hovering/slow (active) vs lush fast cascade vs 0 when sleeping
  const slowPool = insignia.createTrailPool(28);
  let slowEmitted = 0;
  for (let i = 0; i < 60; i++) {
    slowEmitted += insignia.emitFromCrystal(slowPool, 265, 176, 2, 0, 'gemini', 1 / 60, { theme: 'dark' });
    slowPool.update(1 / 60);
  }
  assert.ok(slowEmitted >= 3 && slowEmitted <= 6, `Ambient trickle should be ~3-5 grains/s, got ${slowEmitted}`);

  const fastPool = insignia.createTrailPool(28);
  let fastEmitted = 0;
  for (let i = 0; i < 60; i++) {
    fastEmitted += insignia.emitFromCrystal(fastPool, 265 + i * 2, 176, 120, 0, 'gemini', 1 / 60, { theme: 'dark', isFlying: true });
    fastPool.update(1 / 60);
  }
  assert.ok(fastEmitted >= 18 && fastEmitted <= 26, `Fast flight sand pour should be ~18-26 grains/s, got ${fastEmitted}`);

  // Sleeping emits strictly 0 grains
  const sleepPool = insignia.createTrailPool(28);
  let sleepEmitted = 0;
  for (let i = 0; i < 60; i++) {
    sleepEmitted += insignia.emitFromCrystal(sleepPool, 265, 176, 0, 0, 'claude', 1 / 60, { sleeping: true });
  }
  assert.equal(sleepEmitted, 0, 'Sleeping crystal must emit 0 sand grains');
  assert.equal(sleepPool.activeCount(), 0);

  // emitSandBurst() spawns radial-then-falling crystal sand burst strictly at crystal position
  const burstPool = insignia.createTrailPool(28);
  const bx = 420;
  const by = 180;
  const spawnedCount = insignia.emitSandBurst(burstPool, bx, by, 'mistral', 12, { theme: 'dark' });
  assert.equal(spawnedCount, 12);
  assert.equal(burstPool.activeCount(), 12);

  let leftCount = 0;
  let rightCount = 0;
  burstPool.forEachActive((g) => {
    assert.ok(Math.abs(g.spawnX - bx) <= 5 && Math.abs(g.spawnY - by) <= 5, 'Burst grain must spawn at crystal');
    if (g.vx < 0) leftCount++;
    if (g.vx > 0) rightCount++;
  });
  assert.ok(leftCount >= 4 && rightCount >= 4, `Burst should spread radially (left=${leftCount}, right=${rightCount})`);

  // Advance 0.50s -> burst curves downward cleanly into falling sand shower
  for (let step = 0; step < 10; step++) burstPool.update(0.05);
  let ySum = 0;
  let nActive = 0;
  burstPool.forEachActive((g) => {
    ySum += g.y;
    nActive++;
  });
  assert.ok(nActive > 0, 'Burst grains should remain visibly falling at 0.50s');
  assert.ok(ySum / nActive > by + 8, `Burst grains must fall below crystal (meanY=${(ySum / nActive).toFixed(2)} vs ${by})`);
});

test('Gate 4.5: Theme contrast sanity on Dark (#0B0B0E) and Light (#F4F7FB) + crystal/stars/halo rendering hygiene', () => {
  const DARK_BG = '#0B0B0E';
  const LIGHT_BG = '#F4F7FB';

  for (const fam of insignia.MODEL_FAMILIES) {
    const darkContrast = Math.max(
      insignia.contrastRatio(fam.palette.primary, DARK_BG),
      insignia.contrastRatio(fam.palette.secondary, DARK_BG),
      insignia.contrastRatio(fam.palette.highlight, DARK_BG)
    );
    assert.ok(
      darkContrast >= 4.5,
      `${fam.id} dark contrast too low against ${DARK_BG}: ${darkContrast.toFixed(2)}`
    );

    const lightRimContrast = insignia.contrastRatio(fam.palette.rimDark, LIGHT_BG);
    assert.ok(
      lightRimContrast >= 7.5,
      `${fam.id} rimDark (${fam.palette.rimDark}) light contrast too low against ${LIGHT_BG}: ${lightRimContrast.toFixed(2)}`
    );

    const ctxDark = createTrackingCanvasContext();
    const resDark = insignia.drawModelCrystal(ctxDark, fam, 32, 24, {
      scale: 2,
      timeMs: 350,
      theme: 'dark',
      mood: 'working',
      showShortBadge: true,
    });
    assert.equal(resDark.familyId, fam.id);
    assert.ok(ctxDark.fills.length > 20);
    assert.ok(ctxDark.fills.some((f) => f.fillStyle === fam.palette.rimLight), `${fam.id} dark mode should draw rimLight`);
    assert.equal(ctxDark.texts.length, 1);
    assert.equal(ctxDark.texts[0].text, fam.shortBadge);
    assert.equal(ctxDark.globalAlpha, 1);
    assert.equal(ctxDark.imageSmoothingEnabled, true);

    const ctxLight = createTrackingCanvasContext();
    insignia.drawModelCrystal(ctxLight, fam, 32, 24, {
      scale: 2,
      timeMs: 350,
      theme: 'light',
      mood: 'done',
      showShortBadge: false,
    });
    assert.ok(ctxLight.fills.some((f) => f.fillStyle === fam.palette.rimDark), `${fam.id} light mode should draw rimDark`);
    assert.equal(ctxLight.texts.length, 0);
    assert.equal(ctxLight.globalAlpha, 1);
  }

  const starCtx0 = createTrackingCanvasContext();
  assert.equal(insignia.drawSubagentStars(starCtx0, 50, 50, 0, 1000, 'dark'), 0);
  assert.equal(starCtx0.fills.length, 0);

  const starCtx3 = createTrackingCanvasContext();
  assert.equal(insignia.drawSubagentStars(starCtx3, 50, 50, 7, 1000, 'light'), 3);
  assert.ok(starCtx3.fills.length >= 15);
  assert.equal(starCtx3.globalAlpha, 1);

  const haloCtx = createTrackingCanvasContext();
  insignia.drawAffiliationHalo(haloCtx, 50, 50, '#669DF6', 1200, { theme: 'dark', scale: 1 });
  assert.ok(haloCtx.fills.length >= 18);
  assert.equal(haloCtx.globalAlpha, 1);
});

test('Gate 4.6: Browser/Electron global export and Iron Law zero modification to 5/5 verbatim vendor files', () => {
  assert.equal(globalThis.__ORCA_PRISM_MODEL_INSIGNIA__, insignia);

  const expectedVendorHashes = {
    'vendor/ripple-core.js': '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2',
    'src/runtime/ripple-worker.js': '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39',
    'vendor/dual-mascot-rig.js': 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C',
    'vendor/pi-hummingbird-rig.js': 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8',
    'vendor/faithful-32px-originals.js': 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB',
  };
  for (const [rel, expectedHash] of Object.entries(expectedVendorHashes)) {
    const actualHash = sha256File(path.join(ROOT, rel));
    assert.equal(actualHash, expectedHash, `IRON LAW VIOLATION: ${rel} was modified!`);
  }
});

test('Gate 4.7: Resident Bot mini orbiting session crystals (0..4 + overflow +N badge, wall-left/wall-right open-side placement, Dark & Light hygiene)', () => {
  assert.equal(typeof insignia.computeMiniSessionCrystalPositions, 'function');
  assert.equal(typeof insignia.drawMiniSessionCrystals, 'function');
  assert.equal(globalThis.__ORCA_PRISM_MODEL_INSIGNIA__.drawMiniSessionCrystals, insignia.drawMiniSessionCrystals);

  // 0 sessions -> draws nothing and returns []
  const emptyCtx = createTrackingCanvasContext();
  assert.deepEqual(insignia.drawMiniSessionCrystals(emptyCtx, 300, 200, [], 1.2, 'dark'), []);
  assert.deepEqual(insignia.computeMiniSessionCrystalPositions(300, 200, null, 1.2), []);
  assert.equal(emptyCtx.fills.length, 0);
  assert.equal(emptyCtx.texts.length, 0);

  const distinctSessions = [
    { sessionId: 's-gemini', model: 'gemini-4-neon' },
    { sessionId: 's-deepseek', model: 'remote-magpie/auto/deepseek-v4.1-flash' },
    { sessionId: 's-kimi', model: 'remote-magpie/auto/kimi-k3.1-pro' },
    { sessionId: 's-minimax', model: 'magpie/remote-magpie/auto/minimax-m3.1-flash' },
    { sessionId: 's-claude', model: 'claude-opus-4-6' },
    { sessionId: 's-gpt', model: 'remote-magpie/auto/gpt-6.2-sol' },
  ];

  // Check 1, 2, 3, 4 running sessions across multiple animation phases: exact count, resolved families, >= 12px separation
  for (const count of [1, 2, 3, 4]) {
    const slice = distinctSessions.slice(0, count);
    for (const tSec of [0, 0.7, 1.8, 3.3]) {
      const pos = insignia.computeMiniSessionCrystalPositions(300, 200, slice, tSec, {
        facing: 1,
        orientation: 'floor',
      });
      assert.equal(pos.length, count, `Expected ${count} mini crystal positions`);
      for (let i = 0; i < count; i++) {
        assert.equal(pos[i].sessionId, slice[i].sessionId);
        assert.ok(Number.isFinite(pos[i].x) && Number.isFinite(pos[i].y));
        assert.ok(pos[i].family && pos[i].family.id !== 'generic');
      }
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) {
          const dist = Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y);
          assert.ok(
            dist >= 12,
            `Mini crystals ${i} and ${j} collided for count=${count} at t=${tSec}: dist=${dist.toFixed(2)}px`
          );
        }
      }
    }
  }

  // Single session respects facing direction (behind Bot shoulder)
  const pFaceRight = insignia.computeMiniSessionCrystalPositions(300, 200, [distinctSessions[0]], 0, { facing: 1 });
  const pFaceLeft = insignia.computeMiniSessionCrystalPositions(300, 200, [distinctSessions[0]], 0, { facing: -1 });
  assert.ok(pFaceRight[0].x < 290, 'Facing right should place single mini crystal behind left shoulder');
  assert.ok(pFaceLeft[0].x > 310, 'Facing left should place single mini crystal behind right shoulder');

  // 6 sessions with default maxVisible=4 -> draws 4 mini crystals + "+2" overflow badge in BOTH Dark & Light, 0 polyline strokes
  for (const theme of ['dark', 'light']) {
    const ctx = createTrackingCanvasContext();
    ctx.globalAlpha = 0.9;
    const drawn = insignia.drawMiniSessionCrystals(ctx, 300, 200, distinctSessions, 1.5, theme, {
      facing: 1,
      orientation: 'floor',
    });
    assert.equal(drawn.length, 4);
    assert.deepEqual(
      drawn.map((d) => d.family.id),
      ['gemini', 'deepseek', 'kimi', 'minimax']
    );
    assert.ok(ctx.fills.length > 60, `Expected crisp pixel fills for 4 mini crystals (${theme})`);
    assert.ok(
      ctx.texts.some((t) => t.text === '+2'),
      `Expected "+2" overflow badge for 6 active sessions (${theme})`
    );
    assert.equal(ctx.forbiddenPathOps.moveTo, 0);
    assert.equal(ctx.forbiddenPathOps.lineTo, 0);
    assert.equal(ctx.forbiddenPathOps.bezierCurveTo, 0);
    assert.equal(ctx.forbiddenPathOps.quadraticCurveTo, 0);
    assert.equal(ctx.forbiddenPathOps.stroke, 0);
    assert.equal(ctx.forbiddenPathOps.arc, 0);
    assert.equal(ctx.globalAlpha, 0.9, `globalAlpha leaked in drawMiniSessionCrystals (${theme})`);
    assert.equal(ctx.imageSmoothingEnabled, true, `imageSmoothingEnabled leaked (${theme})`);
  }

  // Wall-left & wall-right open-side placement for 1..4 sessions (with >= 12px separation!)
  for (const count of [1, 2, 3, 4]) {
    const slice = distinctSessions.slice(0, count);
    const leftWallPos = insignia.computeMiniSessionCrystalPositions(100, 260, slice, 0.9, {
      orientation: 'wall-left',
    });
    const rightWallPos = insignia.computeMiniSessionCrystalPositions(900, 260, slice, 0.9, {
      orientation: 'wall-right',
    });
    assert.equal(leftWallPos.length, count);
    assert.equal(rightWallPos.length, count);

    for (let i = 0; i < count; i++) {
      assert.ok(
        leftWallPos[i].x > 112,
        `wall-left crystal ${i} must stay on open right side (x=${leftWallPos[i].x})`
      );
      assert.ok(
        rightWallPos[i].x < 888,
        `wall-right crystal ${i} must stay on open left side (x=${rightWallPos[i].x})`
      );
      for (let j = i + 1; j < count; j++) {
        const dL = Math.hypot(leftWallPos[i].x - leftWallPos[j].x, leftWallPos[i].y - leftWallPos[j].y);
        const dR = Math.hypot(rightWallPos[i].x - rightWallPos[j].x, rightWallPos[i].y - rightWallPos[j].y);
        assert.ok(dL >= 12, `wall-left mini crystals ${i},${j} too close: ${dL.toFixed(2)}px`);
        assert.ok(dR >= 12, `wall-right mini crystals ${i},${j} too close: ${dR.toFixed(2)}px`);
      }
    }
  }

  // Explicit familyId override support
  const explicit = insignia.computeMiniSessionCrystalPositions(200, 150, [{ sessionId: 's-x', familyId: 'qwen' }], 0);
  assert.equal(explicit.length, 1);
  assert.equal(explicit[0].family.id, 'qwen');
});

test('Gate 4.8: Real live owner Orca model IDs resolve accurately (including remote-magpie prefixes & gpt-6.2-sol precedence)', () => {
  const realOwnerCases = [
    ['gemini-4-neon', 'gemini'],
    ['gemini-4-hydrogen', 'gemini'],
    ['remote-magpie/auto/kimi-k3.1-pro', 'kimi'],
    ['remote-magpie/auto/deepseek-v4.1-flash', 'deepseek'],
    ['magpie/remote-magpie/auto/deepseek-v4.1-flash', 'deepseek'],
    ['magpie/remote-magpie/auto/minimax-m3.1-flash', 'minimax'],
    ['remote-magpie/auto/gpt-6.2-sol', 'openai'],
    ['claude-6.2-sol', 'claude'],
    ['6.2-sol', 'claude'],
    ['sol-pro', 'claude'],
  ];

  for (const [modelStr, expectedId] of realOwnerCases) {
    const res = insignia.resolveModelFamily(modelStr);
    assert.equal(res.id, expectedId, `Expected live owner model "${modelStr}" -> ${expectedId}, got ${res.id}`);
    assert.equal(res.isFallback, false, `"${modelStr}" should not fall back to generic`);
  }
});

function createRasterCanvasContext(width, height) {
  const buf = new Uint8Array(width * height);
  let state = { tx: 0, ty: 0, rot: 0 };
  const stack = [];

  const ctx = {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    fillStyle: '#000000',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() {
      stack.push({ tx: state.tx, ty: state.ty, rot: state.rot });
    },
    restore() {
      if (stack.length > 0) state = stack.pop();
    },
    translate(dx, dy) {
      const c = Math.cos(state.rot);
      const s = Math.sin(state.rot);
      state.tx += dx * c - dy * s;
      state.ty += dx * s + dy * c;
    },
    rotate(rad) {
      state.rot += rad;
    },
    fillRect(x, y, w, h) {
      if (w <= 0 || h <= 0 || this.globalAlpha <= 0) return;
      const c = Math.cos(state.rot);
      const s = Math.sin(state.rot);
      // Transform 4 corners of [x, x+w] x [y, y+h] into world pixel coordinates
      const corners = [
        [x, y],
        [x + w, y],
        [x, y + h],
        [x + w, y + h],
      ].map(([lx, ly]) => [state.tx + lx * c - ly * s, state.ty + lx * s + ly * c]);

      const minX = Math.max(0, Math.floor(Math.min(...corners.map((p) => p[0]))));
      const maxX = Math.min(width - 1, Math.ceil(Math.max(...corners.map((p) => p[0]))) - 1);
      const minY = Math.max(0, Math.floor(Math.min(...corners.map((p) => p[1]))));
      const maxY = Math.min(height - 1, Math.ceil(Math.max(...corners.map((p) => p[1]))) - 1);

      // Exact Canvas2D half-pixel center inclusion test in inverse local rect space
      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          const dx = px + 0.5 - state.tx;
          const dy = py + 0.5 - state.ty;
          const lx = dx * c + dy * s;
          const ly = -dx * s + dy * c;
          if (lx >= x - 1e-6 && lx <= x + w + 1e-6 && ly >= y - 1e-6 && ly <= y + h + 1e-6) {
            buf[py * width + px] = 1;
          }
        }
      }
    },
    fillText() {},
    getPixel(x, y) {
      if (x < 0 || x >= width || y < 0 || y >= height) return 0;
      return buf[y * width + x];
    },
    getBounds() {
      let minX = width;
      let maxX = -1;
      let minY = height;
      let maxY = -1;
      let count = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (buf[y * width + x]) {
            count++;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      return { count, minX, maxX, minY, maxY };
    },
  };
  return ctx;
}

function assertZeroPixelGaps(rasterCtx, sourceGrid, ox, oy, scale, label) {
  const b = rasterCtx.getBounds();
  assert.ok(b.count > 0, `${label}: rendered 0 pixels`);

  // Compute exact rasterized bounding box of the crystal body (excluding floating external shimmer sparks)
  const gridW = sourceGrid[0].length;
  const gridH = sourceGrid.length;
  let srcMinX = gridW;
  let srcMaxX = -1;
  let srcMinY = gridH;
  let srcMaxY = -1;
  for (let gy = 0; gy < gridH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      if (sourceGrid[gy][gx] !== '.') {
        if (gx < srcMinX) srcMinX = gx;
        if (gx > srcMaxX) srcMaxX = gx;
        if (gy < srcMinY) srcMinY = gy;
        if (gy > srcMaxY) srcMaxY = gy;
      }
    }
  }
  const bodyMinX = Math.round(ox + srcMinX * scale);
  const bodyMaxX = Math.round(ox + (srcMaxX + 1) * scale) - 1;
  const bodyMinY = Math.round(oy + srcMinY * scale);
  const bodyMaxY = Math.round(oy + (srcMaxY + 1) * scale) - 1;

  // 1) Zero empty horizontal scanlines anywhere across the crystal body [bodyMinY..bodyMaxY]
  for (let y = bodyMinY; y <= bodyMaxY; y++) {
    let rowHits = 0;
    for (let x = bodyMinX; x <= bodyMaxX; x++) {
      if (rasterCtx.getPixel(x, y)) rowHits++;
    }
    assert.ok(rowHits > 0, `${label}: interior horizontal transparent scanline gap at y=${y} (body y=${bodyMinY}..${bodyMaxY})`);
  }

  // 2) Zero interior vertical split gaps for every grid without intentional full-height bar separators
  let hasIntentionalEmptyCol = false;
  for (let gx = srcMinX; gx <= srcMaxX; gx++) {
    let colOcc = false;
    for (let gy = srcMinY; gy <= srcMaxY; gy++) {
      if (sourceGrid[gy][gx] !== '.') { colOcc = true; break; }
    }
    if (!colOcc) { hasIntentionalEmptyCol = true; break; }
  }
  if (!hasIntentionalEmptyCol) {
    for (let x = bodyMinX; x <= bodyMaxX; x++) {
      let colHits = 0;
      for (let y = bodyMinY; y <= bodyMaxY; y++) {
        if (rasterCtx.getPixel(x, y)) colHits++;
      }
      assert.ok(colHits > 0, `${label}: interior vertical split gap at x=${x} (body x=${bodyMinX}..${bodyMaxX})`);
    }
  }

  // 3) Strict cell-to-cell vertical AND horizontal adjacency continuity (catches ANY 1px seam inside solid facets!)
  for (let gy = 0; gy < gridH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      if (sourceGrid[gy][gx] === '.') continue;
      const x0 = Math.round(ox + gx * scale);
      const y0 = Math.round(oy + gy * scale);

      if (gy + 1 < gridH && sourceGrid[gy + 1][gx] !== '.') {
        const yNext = Math.round(oy + (gy + 1) * scale);
        for (let py = y0; py <= yNext; py++) {
          assert.equal(
            rasterCtx.getPixel(x0, py),
            1,
            `${label}: vertical scanline tear at pixel (${x0},${py}) between grid rows ${gy} and ${gy + 1}`
          );
        }
      }
      if (gx + 1 < gridW && sourceGrid[gy][gx + 1] !== '.') {
        const xNext = Math.round(ox + (gx + 1) * scale);
        for (let px = x0; px <= xNext; px++) {
          assert.equal(
            rasterCtx.getPixel(px, y0),
            1,
            `${label}: horizontal split tear at pixel (${px},${y0}) between grid cols ${gx} and ${gx + 1}`
          );
        }
      }
    }
  }
}

test('Gate 4.9: Pixel-continuity regression (0 horizontal scanline / vertical split gaps at scale=1.45, 1.0 & native 9x9 mini crystals) + wall-flush rotated drawAffiliationHalo', () => {
  assert.equal(insignia.MINI_GRID_SIZE, 9);
  assert.equal(typeof insignia.drawMiniModelCrystal, 'function');
  assert.equal(globalThis.__ORCA_PRISM_MODEL_INSIGNIA__.drawMiniModelCrystal, insignia.drawMiniModelCrystal);

  // Validate all 13 native 9x9 miniGrids + rasterize every family at scale=1.45, scale=1.0, and via drawMiniSessionCrystals
  for (const fam of insignia.MODEL_FAMILIES) {
    assert.equal(fam.miniGrid.length, 9, `${fam.id} miniGrid must have 9 rows`);
    for (let r = 0; r < 9; r++) {
      assert.equal(fam.miniGrid[r].length, 9, `${fam.id} miniGrid row ${r} must have 9 cols`);
    }

    for (const scale of [1.5, 1.45, 1.0, 1.25]) {
      const rCtx = createRasterCanvasContext(64, 64);
      const res = insignia.drawModelCrystal(rCtx, fam, 32, 32, {
        scale,
        timeMs: 420,
        theme: 'dark',
        mood: 'working',
        disableBob: true,
      });
      assertZeroPixelGaps(rCtx, fam.grid, res.x, res.y, scale, `${fam.id} drawModelCrystal@${scale}`);
    }

    // Native 9x9 micro-crystal via drawMiniModelCrystal (scale=1, backward compat)
    const miniCtx = createRasterCanvasContext(48, 48);
    const miniRes = insignia.drawMiniModelCrystal(miniCtx, fam, 24, 24, {
      scale: 1,
      timeMs: 420,
      theme: 'light',
      mood: 'working',
      disableBob: true,
    });
    assert.equal(miniRes.width, 9);
    assert.equal(miniRes.height, 9);
    assertZeroPixelGaps(miniCtx, fam.miniGrid, miniRes.x, miniRes.y, 1, `${fam.id} drawMiniModelCrystal@1`);

    // Via drawMiniSessionCrystals (Stage 7 default native 1:1 14x14px satellite crystal @ scale=1.0!)
    const sessCtx = createRasterCanvasContext(128, 128);
    const drawn = insignia.drawMiniSessionCrystals(
      sessCtx,
      64,
      64,
      [{ sessionId: 's-' + fam.id, familyId: fam.id }],
      0.8,
      'dark',
      { aroundMainCrystal: true, petCenterX: 106, petCenterY: 110, orientation: 'floor' }
    );
    assert.equal(drawn.length, 1);
    const ox = Math.round(drawn[0].x - 7);
    const oy = Math.round(drawn[0].y - 7);
    assertZeroPixelGaps(sessCtx, fam.grid, ox, oy, 1, `${fam.id} drawMiniSessionCrystals(native14x14@1.0)`);

    // Explicit opt-in use9x9: true still renders crisp gap-free 9x9
    const sess9Ctx = createRasterCanvasContext(96, 96);
    const drawn9 = insignia.drawMiniSessionCrystals(
      sess9Ctx,
      48,
      48,
      [{ sessionId: 's9-' + fam.id, familyId: fam.id }],
      0.8,
      'dark',
      { use9x9: true, facing: 1, orientation: 'floor' }
    );
    assert.equal(drawn9.length, 1);
    assertZeroPixelGaps(sess9Ctx, fam.miniGrid, Math.round(drawn9[0].x - 4.5), Math.round(drawn9[0].y - 4.5), 1, `${fam.id} drawMiniSessionCrystals(use9x9)`);
  }

  // drawAffiliationHalo: Wall-Left (rotation = +PI/2, clipBelowFoot = true) -> vertical along wall, 0px past x < 40!
  for (const theme of ['dark', 'light']) {
    const leftWallCtx = createRasterCanvasContext(128, 128);
    insignia.drawAffiliationHalo(leftWallCtx, 40, 64, '#669DF6', 900, {
      theme,
      scale: 1,
      radiusX: 22,
      radiusY: 8,
      rotation: Math.PI / 2,
      clipBelowFoot: true,
    });
    const lb = leftWallCtx.getBounds();
    assert.ok(lb.count >= 12, `wall-left halo (${theme}) drew too few pixels (${lb.count})`);
    assert.ok(
      lb.maxY - lb.minY > (lb.maxX - lb.minX) * 1.5,
      `wall-left halo (${theme}) must align vertically along wall (ySpan=${lb.maxY - lb.minY}, xSpan=${lb.maxX - lb.minX})`
    );
    assert.ok(
      lb.minX >= 40,
      `wall-left halo (${theme}) leaked past left wall boundary x=40 (minX=${lb.minX})`
    );

    // Wall-Right (rotation = -PI/2, clipBelowFoot = true) -> vertical along wall, 0px past x >= 88!
    const rightWallCtx = createRasterCanvasContext(128, 128);
    insignia.drawAffiliationHalo(rightWallCtx, 88, 64, '#D97757', 900, {
      theme,
      scale: 1,
      radiusX: 22,
      radiusY: 8,
      rotation: -Math.PI / 2,
      clipBelowFoot: true,
    });
    const rb = rightWallCtx.getBounds();
    assert.ok(rb.count >= 12, `wall-right halo (${theme}) drew too few pixels (${rb.count})`);
    assert.ok(
      rb.maxY - rb.minY > (rb.maxX - rb.minX) * 1.5,
      `wall-right halo (${theme}) must align vertically along wall (ySpan=${rb.maxY - rb.minY}, xSpan=${rb.maxX - rb.minX})`
    );
    assert.ok(
      rb.maxX < 88,
      `wall-right halo (${theme}) leaked past right wall boundary x=88 (maxX=${rb.maxX})`
    );
  }

  // Backward compatibility: default rotation=0 produces standard horizontal floor ellipse
  const floorCtx = createRasterCanvasContext(128, 128);
  insignia.drawAffiliationHalo(floorCtx, 64, 64, '#10B981', 900, { theme: 'dark', scale: 1 });
  const fb = floorCtx.getBounds();
  assert.ok(fb.count >= 20);
  assert.ok(fb.maxX - fb.minX > (fb.maxY - fb.minY) * 1.5, 'Default floor halo must remain horizontal');
});

test('Gate 4.10: Stage 7 DeepSeek readability + Resident Bot satellite crystals aroundMainCrystal (count=1..5 on floor/wall-left/wall-right, >=20px from main, >=17px pairwise, 0px wall breach)', () => {
  // 1) DeepSeek brightened sapphire palette readability against Dark #0B0B0E and Light #F4F7FB
  const ds = insignia.FAMILY_BY_ID.deepseek;
  assert.equal(ds.palette.primary, '#3B82F6');
  assert.equal(ds.palette.secondary, '#60A5FA');
  assert.equal(ds.palette.highlight, '#F0F9FF');
  assert.equal(ds.palette.rimLight, 'rgba(186, 230, 253, 0.80)');
  assert.equal(ds.palette.rimDark, '#172554');
  assert.ok(insignia.contrastRatio(ds.palette.primary, '#0B0B0E') >= 5.0, 'DeepSeek primary must pop clearly on dark bg');
  assert.ok(insignia.contrastRatio(ds.palette.highlight, '#0B0B0E') >= 18.0, 'DeepSeek highlight must gleam crisply on dark bg');
  assert.ok(insignia.contrastRatio(ds.palette.rimDark, '#F4F7FB') >= 12.0, 'DeepSeek rimDark must stay crisp on light bg');

  // 2) aroundMainCrystal satellite geometry across count=1..5 on floor (facing right & left), wall-left, wall-right
  const sessions5 = [
    { sessionId: 'bot-s1', model: 'deepseek-r1' },
    { sessionId: 'bot-s2', model: 'gemini-4-neon' },
    { sessionId: 'bot-s3', model: 'claude-opus-4-6' },
    { sessionId: 'bot-s4', model: 'gpt-5.3-codex' },
    { sessionId: 'bot-s5', model: 'kimi-k3.1-pro' },
  ];

  const scenarios = [
    { name: 'floor-facing-right', bigX: 258, bigY: 154, petX: 300, petY: 200, orient: 'floor', facing: 1, expectedAwaySign: -1 },
    { name: 'floor-facing-left',  bigX: 342, bigY: 154, petX: 300, petY: 200, orient: 'floor', facing: -1, expectedAwaySign: 1 },
    { name: 'wall-left',          bigX: 62,  bigY: 240, petX: 10,  petY: 262, orient: 'wall-left', facing: 1, expectedAwaySign: 1, wallX: 0 },
    { name: 'wall-right',         bigX: 938, bigY: 240, petX: 990, petY: 262, orient: 'wall-right', facing: -1, expectedAwaySign: -1, wallX: 1000 },
  ];

  for (const sc of scenarios) {
    for (const count of [1, 2, 3, 4, 5]) {
      const slice = sessions5.slice(0, count);
      for (const tSec of [0, 0.65, 1.5, 2.9]) {
        const pos = insignia.computeMiniSessionCrystalPositions(sc.bigX, sc.bigY, slice, tSec, {
          aroundMainCrystal: true,
          petCenterX: sc.petX,
          petCenterY: sc.petY,
          orientation: sc.orient,
          facing: sc.facing,
        });
        const expectedVisible = Math.min(count, 4);
        assert.equal(pos.length, expectedVisible, `${sc.name} count=${count}: expected ${expectedVisible} visible satellites`);

        for (let i = 0; i < pos.length; i++) {
          const p = pos[i];
          const distFromBig = Math.hypot(p.x - sc.bigX, p.y - sc.bigY);
          assert.ok(
            distFromBig >= 20,
            `${sc.name} count=${count} t=${tSec} sat[${i}] too close to big crystal: ${distFromBig.toFixed(2)}px (< 20px)`
          );
          // Strictly on the open side AWAY from the pet body!
          assert.ok(
            (p.x - sc.bigX) * sc.expectedAwaySign > 0,
            `${sc.name} count=${count} sat[${i}] moved toward pet/wall side (x=${p.x}, bigX=${sc.bigX}, awaySign=${sc.expectedAwaySign})`
          );
          // Zero wall breach on vertical walls (including full 7px half-width of 14x14px crystal!)
          if (sc.orient === 'wall-left') {
            assert.ok(p.x - 7 > sc.bigX, `wall-left satellite ${i} crossed back past main crystal toward wall (x=${p.x})`);
          } else if (sc.orient === 'wall-right') {
            assert.ok(p.x + 7 < sc.bigX, `wall-right satellite ${i} crossed back past main crystal toward wall (x=${p.x})`);
          }

          for (let j = i + 1; j < pos.length; j++) {
            const pairDist = Math.hypot(p.x - pos[j].x, p.y - pos[j].y);
            assert.ok(
              pairDist >= 17,
              `${sc.name} count=${count} t=${tSec} satellites ${i}&${j} too close: ${pairDist.toFixed(2)}px (< 17px)`
            );
          }
        }
      }
    }

    // Draw count=5 on tracking ctx -> verifies 4 native 14x14 satellites + "+1" badge on open side, 0 polyline strokes
    for (const theme of ['dark', 'light']) {
      const ctx = createTrackingCanvasContext();
      const drawn = insignia.drawMiniSessionCrystals(ctx, sc.bigX, sc.bigY, sessions5, 1.1, theme, {
        aroundMainCrystal: true,
        petCenterX: sc.petX,
        petCenterY: sc.petY,
        orientation: sc.orient,
        facing: sc.facing,
      });
      assert.equal(drawn.length, 4);
      const badge = ctx.texts.find((t) => t.text === '+1');
      assert.ok(badge, `${sc.name} (${theme}) count=5 must draw "+1" overflow badge`);
      const last = drawn[drawn.length - 1];
      assert.ok(
        (badge.x - last.x) * sc.expectedAwaySign > 0,
        `${sc.name} (${theme}) "+1" badge must sit on open away side (badgeX=${badge.x}, lastX=${last.x})`
      );
      assert.equal(ctx.forbiddenPathOps.lineTo, 0);
      assert.equal(ctx.forbiddenPathOps.stroke, 0);
      assert.equal(ctx.forbiddenPathOps.arc, 0);
    }
  }
});

test('Gate 4.11 (Stage 8): Stack-aware crystal alternating fan-out (L/R/L/R, 0 overlap) & crisp pixel drawStackDropIndicator', () => {
  assert.equal(typeof insignia.drawStackDropIndicator, 'function');
  assert.equal(globalThis.__ORCA_PRISM_MODEL_INSIGNIA__.drawStackDropIndicator, insignia.drawStackDropIndicator);

  // 4-pet stacked tower: Dragon (0) -> Cat (1) -> Clawd (2) -> Pi (3)
  const tower = [
    { species: 'dragon', y: 850, stackIndex: 0 },
    { species: 'cat',    y: 816, stackIndex: 1 },
    { species: 'clawd',  y: 784, stackIndex: 2 },
    { species: 'pi',     y: 756, stackIndex: 3 },
  ];
  const petX = 700;
  const anchors = tower.map((tier) =>
    insignia.computeCrystalAnchor(petX, tier.y, 'right', {
      species: tier.species,
      surfaceKind: tier.stackIndex === 0 ? 'floor' : 'stack',
      inStack: true,
      stackIndex: tier.stackIndex,
    })
  );

  // Strict alternating Left (-1) / Right (+1) / Left (-1) / Right (+1) with +5px wider fan-out!
  assert.ok(anchors[0].crystalX <= petX - 39, `Tier 0 must fan LEFT (got x=${anchors[0].crystalX})`);
  assert.ok(anchors[1].crystalX >= petX + 39, `Tier 1 must fan RIGHT (got x=${anchors[1].crystalX})`);
  assert.ok(anchors[2].crystalX <= petX - 39, `Tier 2 must fan LEFT (got x=${anchors[2].crystalX})`);
  assert.ok(anchors[3].crystalX >= petX + 47, `Tier 3 (Pi) must fan RIGHT (got x=${anchors[3].crystalX})`);

  // Zero crystal overlap across all 6 pairs in the 4-pet tower (main crystal = 21x21px -> min center distance >= 24px!)
  for (let i = 0; i < anchors.length; i += 1) {
    for (let j = i + 1; j < anchors.length; j += 1) {
      const dist = Math.hypot(anchors[i].crystalX - anchors[j].crystalX, anchors[i].crystalY - anchors[j].crystalY);
      assert.ok(
        dist >= 24,
        `Stacked crystals tier ${i} & ${j} overlapped: dist=${dist.toFixed(1)}px (< 24px)`
      );
    }
  }

  // Non-stacked call remains 100% unchanged
  const solo = insignia.computeCrystalAnchor(petX, 850, 'right', { species: 'dragon', inStack: false, stackIndex: 1 });
  assert.equal(solo.crystalX, petX - 34);

  // drawStackDropIndicator: pure fillRect, 0 blur/strokes, theme-aware, animated bob across timeMs
  for (const theme of ['dark', 'light']) {
    const ctx1 = createTrackingCanvasContext();
    ctx1.globalAlpha = 0.88;
    const r1 = insignia.drawStackDropIndicator(ctx1, 500, 760, '#669DF6', 0, { theme, width: 40 });
    assert.ok(ctx1.fills.length >= 16, `drawStackDropIndicator (${theme}) must draw crisp bracket + chevron`);
    assert.equal(ctx1.forbiddenPathOps.lineTo, 0);
    assert.equal(ctx1.forbiddenPathOps.stroke, 0);
    assert.equal(ctx1.forbiddenPathOps.arc, 0);
    assert.equal(ctx1.shadowBlur, 0);
    assert.equal(ctx1.globalAlpha, 0.88, `globalAlpha leaked in drawStackDropIndicator (${theme})`);
    assert.equal(ctx1.imageSmoothingEnabled, true, `imageSmoothingEnabled leaked (${theme})`);
    assert.ok(r1.top < 760 && r1.bottom >= 760);

    const ctx2 = createTrackingCanvasContext();
    const r2 = insignia.drawStackDropIndicator(ctx2, 500, 760, '#669DF6', 270, { theme, width: 40 });
    assert.notEqual(r1.top, r2.top, `drawStackDropIndicator (${theme}) chevron must animate vertically over timeMs`);
  }
});

test('Gate 4.12 (Stage 10): computeCrystalAnchor viewportBounds clamping — top-edge shoulder drop, left-sidebar & right-panel flip/clamp, and backward compatibility', () => {
  const realOrcaBounds = {
    width: 1870,
    height: 1168,
    sidebarRightX: 455,
    rightPanelLeftX: 1500,
  };

  // 1) Top-edge Cat at y=36 (on shallow floor:tab-bar): crystal MUST stay >= 16 (NEVER -34 or < 0!) with clear horizontal separation
  const topCat = insignia.computeCrystalAnchor(900, 36, 'right', {
    species: 'cat',
    stage: 'working',
    viewportBounds: realOrcaBounds,
  });
  assert.ok(topCat.crystalY >= 16, `Top-edge Cat crystal clipped off top: crystalY=${topCat.crystalY}`);
  assert.equal(topCat.crystalY, 22, 'Top-edge Cat (y=36) should drop crystal smoothly to upper shoulder y=max(16, 36-14)=22');
  assert.ok(Math.abs(topCat.crystalX - 900) >= 34, `Top-edge Cat crystal must keep horizontal shoulder clearance (dx=${Math.abs(topCat.crystalX - 900)})`);

  // Even at extreme y=18 with animated bob across full phase cycle, crystalY MUST stay >= 16!
  for (const tMs of [0, 250, 500, 750, 1000, 1250]) {
    const extremeTop = insignia.computeCrystalAnchor(900, 18, 'right', {
      species: 'cat',
      mood: 'done',
      includeBob: true,
      timeMs: tMs,
      viewportBounds: realOrcaBounds,
    });
    assert.ok(extremeTop.crystalY >= 16, `Extreme top-edge bob at t=${tMs}ms dipped below minY=16 (y=${extremeTop.crystalY})`);
  }

  // 2) Pi near wall:left-sidebar (x=455 & x=475, facing right): flips to clear right side so crystalX >= 469 (ZERO sidebar bleed!)
  for (const piX of [455, 475]) {
    const piNearSidebar = insignia.computeCrystalAnchor(piX, 300, 'right', {
      species: 'pi',
      surfaceKind: 'air',
      stage: 'working',
      viewportBounds: realOrcaBounds,
    });
    assert.ok(
      piNearSidebar.crystalX >= 469,
      `Pi at x=${piX} near sidebarRightX=455 bled into sidebar: crystalX=${piNearSidebar.crystalX} (< 469)`
    );
    assert.equal(
      piNearSidebar.crystalX,
      piX + 42,
      `Pi at x=${piX} should flip cleanly to right side (+42px wing clearance), got ${piNearSidebar.crystalX}`
    );
    assert.equal(piNearSidebar.crystalY, 254);

    // Object pet signature computeCrystalAnchor(pet, opts) produces exact identical result!
    const piObj = insignia.computeCrystalAnchor(
      { x: piX, y: 300, facing: 'right', species: 'pi', surfaceKind: 'air', stage: 'working' },
      { viewportBounds: realOrcaBounds }
    );
    assert.equal(piObj.crystalX, piNearSidebar.crystalX);
    assert.equal(piObj.crystalY, piNearSidebar.crystalY);
  }

  // 3) Pi near right inspector panel (x=1495, facing left): flips cleanly to left side <= rightPanelLeftX - 14 (1486)
  const piNearRight = insignia.computeCrystalAnchor(1495, 300, 'left', {
    species: 'pi',
    surfaceKind: 'air',
    stage: 'working',
    viewportBounds: realOrcaBounds,
  });
  assert.ok(piNearRight.crystalX <= 1486, `Pi near rightPanelLeftX=1500 bled into right panel: crystalX=${piNearRight.crystalX}`);
  assert.equal(piNearRight.crystalX, 1495 - 42);

  // 4) Combined corner case: Cat at top-left workspace corner (x=460, y=36, facing right) -> BOTH flips X >= 469 AND drops Y >= 16!
  const cornerCat = insignia.computeCrystalAnchor(460, 36, 'right', {
    species: 'cat',
    stage: 'working',
    viewportBounds: realOrcaBounds,
  });
  assert.ok(cornerCat.crystalX >= 469, `Corner Cat crystal bled into sidebar: x=${cornerCat.crystalX}`);
  assert.ok(cornerCat.crystalY >= 16, `Corner Cat crystal clipped off top: y=${cornerCat.crystalY}`);
  assert.ok(Math.abs(cornerCat.crystalX - 460) >= 34);

  // 5) Spawning pet at x=455 (emerging from left sidebar portal) is NOT forced past sidebarRightX + 14
  const spawningPi = insignia.computeCrystalAnchor(455, 300, 'right', {
    species: 'pi',
    stage: 'spawning',
    viewportBounds: realOrcaBounds,
  });
  assert.equal(spawningPi.crystalX, 455 - 42, 'Spawning pet should keep natural rear offset while emerging from portal');

  // 6) Explicit minX/maxX/minY/maxY overrides work deterministically
  const customBounds = insignia.computeCrystalAnchor(100, 40, 'right', {
    species: 'dragon',
    viewportBounds: { minX: 90, maxX: 120, minY: 28, maxY: 200 },
  });
  assert.ok(customBounds.crystalX >= 90 && customBounds.crystalX <= 120);
  assert.ok(customBounds.crystalY >= 28 && customBounds.crystalY <= 200);

  // 7) 100% backward compatibility when viewportBounds is omitted
  const legacyPi = insignia.computeCrystalAnchor(455, 300, 'right', { species: 'pi', surfaceKind: 'air' });
  assert.equal(legacyPi.crystalX, 413);
  assert.equal(legacyPi.crystalY, 254);
  const legacyTopCat = insignia.computeCrystalAnchor(900, 36, 'right', { species: 'cat' });
  assert.equal(legacyTopCat.crystalX, 866);
  assert.equal(legacyTopCat.crystalY, -8);
});

test('Gate 4.14 (Stage 11): formatShortModelName strips router/provider prefixes cleanly while preserving model accuracy', () => {
  assert.equal(typeof insignia.formatShortModelName, 'function');
  assert.equal(insignia.formatShortModelName('magpie/remote-magpie/auto/minimax-m3.1-flash', 'MM'), 'minimax-m3.1-flash');
  assert.equal(insignia.formatShortModelName('magpie/remote-magpie/auto/deepseek-v4.1-flash', 'DS'), 'deepseek-v4.1-flash');
  assert.equal(insignia.formatShortModelName('openrouter/anthropic/claude-sonnet-4-6', 'CL'), 'claude-sonnet-4-6');
  assert.equal(insignia.formatShortModelName('openrouter/anthropic:claude-sonnet-4-6', 'CL'), 'claude-sonnet-4-6');
  assert.equal(insignia.formatShortModelName('anthropic:claude-opus-4-6', 'CL'), 'claude-opus-4-6');
  assert.equal(insignia.formatShortModelName('openai:gpt-5.4', 'GP'), 'gpt-5.4');
  assert.equal(insignia.formatShortModelName('gemini-4-neon', 'GM'), 'gemini-4-neon');
  assert.equal(insignia.formatShortModelName('deepseek-r1:32b', 'DS'), 'deepseek-r1:32b');
  assert.equal(insignia.formatShortModelName('   ', 'MM'), 'MM');
  assert.equal(insignia.formatShortModelName(null, 'DS'), 'DS');

  const resolvedMm = insignia.resolveModelFamily('magpie/remote-magpie/auto/minimax-m3.1-flash', 'pi');
  assert.equal(resolvedMm.id, 'minimax');
  assert.equal(resolvedMm.displayName, 'MiniMax');
  assert.equal(resolvedMm.shortModelDisplay, 'minimax-m3.1-flash');
});
