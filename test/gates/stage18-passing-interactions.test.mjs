import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const terrainMod = require('../../src/runtime/orca-terrain-physics.js');
const lifecycleMod = require('../../src/runtime/orca-lifecycle-fsm.js');
const directorMod = require('../../src/runtime/orca-behavior-director.js');
const bubblesMod = require('../../src/runtime/orca-comic-bubbles.js');

function createRect(x, y, width, height) {
  return {
    x,
    y,
    left: x,
    top: y,
    right: x + width,
    bottom: y + height,
    width,
    height,
  };
}

function createStage18MockDoc() {
  const sidebarEl = { getBoundingClientRect: () => createRect(0, 38, 260, 938) };
  const rightRailEl = { getBoundingClientRect: () => createRect(1380, 38, 220, 938) };
  const composerEl = { getBoundingClientRect: () => createRect(360, 770, 920, 128) };
  const tabBarEl = { getBoundingClientRect: () => createRect(0, 0, 1600, 38) };
  const statusBarEl = { getBoundingClientRect: () => createRect(0, 976, 1600, 24) };

  return {
    documentElement: { clientWidth: 1600, clientHeight: 1000 },
    defaultView: { innerWidth: 1600, innerHeight: 1000, devicePixelRatio: 1 },
    querySelector(sel) {
      if (sel.includes('worktree-sidebar')) return sidebarEl;
      if (sel.includes('right') || sel.includes('inspector')) return rightRailEl;
      if (sel.includes('composer') || sel.includes('textarea')) return composerEl;
      if (sel.includes('tab')) return tabBarEl;
      if (sel.includes('status')) return statusBarEl;
      return null;
    },
    querySelectorAll(sel) {
      if (sel.includes('worktree-sidebar')) return [sidebarEl];
      if (sel.includes('composer') || sel.includes('textarea')) return [composerEl];
      if (sel.includes('tab')) return [tabBarEl];
      return [];
    },
  };
}

// ============================================================================
// Gate 18.1: Zero-Teleport Passing Torture Gate (All 4 Root Causes + 200+ Events at 60fps)
// ============================================================================
test('Gate 18.1: Zero-Teleport Passing Physics — yield_turn Dead-Ends, Speed-Derived Micro-Arch polite_pass, Smooth 2B Separation, Autonomous Stack Hop-Up & 200+ Event 60fps Torture Soak', () => {
  const terrain = terrainMod.extractOrcaTerrain(createStage18MockDoc(), { width: 1600, height: 1000, dpr: 1 });
  const compFloor = terrain.floors.find((f) => f.role === 'composer') || terrain.floors[0];
  const leftWall = terrain.walls.find((w) => w.role === 'leftSidebar') || terrain.walls[0];
  assert.ok(compFloor, 'Composer floor must exist');
  assert.ok(leftWall, 'Left sidebar wall must exist');

  const dt60 = 1 / 60;

  // --- 1A. Root Cause #1: Dead-end floor edge & vertical wall edge -> yield_turn (ZERO overlap, ZERO snap) ---
  {
    const edgeBlocker = {
      sessionId: 'edge-wh',
      species: 'whale',
      x: compFloor.x2 - 30,
      y: compFloor.y1,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
    };
    const edgeMover = {
      sessionId: 'edge-dr',
      species: 'dragon',
      x: compFloor.x2 - 96,
      y: compFloor.y1,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
    };
    const floorPlan = terrainMod.planCollisionBypass(edgeMover, edgeBlocker, terrain, 1, {
      occupiedPets: [edgeBlocker],
    });
    assert.equal(floorPlan.kind, 'yield_turn', 'Edge-blocked horizontal floor bypass must return yield_turn instead of overlapping polite_pass');
    assert.equal(floorPlan.turnDir, -1, 'Floor yield_turn must direct mover smoothly back away from right edge');

    const wallEdgeBlocker = {
      sessionId: 'wall-b',
      species: 'cat',
      x: leftWall.x1,
      y: leftWall.y2 - 26,
      surfaceId: leftWall.id,
      surfaceKind: 'wall',
      surfaceOrientation: 'wall-left',
    };
    const wallEdgeMover = {
      sessionId: 'wall-m',
      species: 'clawd',
      x: leftWall.x1,
      y: leftWall.y2 - 80,
      vy: 30,
      surfaceId: leftWall.id,
      surfaceKind: 'wall',
      surfaceOrientation: 'wall-left',
    };
    const wallPlan = terrainMod.planCollisionBypass(wallEdgeMover, wallEdgeBlocker, terrain, 1, { desiredDirY: 1 });
    assert.equal(wallPlan.kind, 'yield_turn', 'Dead-end vertical wall bypass must return yield_turn');
    assert.equal(wallPlan.turnDir, -1, 'Bottom wall dead-end must direct mover back up');

    // Run full live FSM floor dead-end encounter at 60fps
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 18001,
      config: { roamPhaseEndSec: 600, homingFullSec: 700, encounterCooldownSec: 999 },
    });
    fsm.upsertSession({ sessionId: 'dr-edge', agent: 'codex', status: 'roaming', projectKey: 'p1' });
    fsm.upsertSession({ sessionId: 'wh-edge', agent: 'dsh', status: 'resting', projectKey: 'p2' });
    fsm.step(0.75);
    const edgeRoute = terrainMod.computeTerrainRoute(
      terrain,
      { x: compFloor.x2 - 120, y: compFloor.y1, surfaceId: compFloor.id },
      { x: compFloor.x2 - 26, y: compFloor.y1, surfaceId: compFloor.id },
      'dragon',
      { mode: 'roam' }
    );
    fsm.stagePetForVerification('wh-edge', {
      x: compFloor.x2 - 30,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });
    fsm.stagePetForVerification('dr-edge', {
      x: compFloor.x2 - 120,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_roaming',
      modeRemainingSec: 60,
      route: edgeRoute,
    });

    let sawYieldMover = false;
    let sawYieldPeer = false;
    let maxStep = 0;
    let prevDr = fsm.getPet('dr-edge');
    let prevWh = fsm.getPet('wh-edge');
    for (let f = 0; f < 160; f += 1) {
      fsm.step(dt60);
      const dr = fsm.getPet('dr-edge');
      const wh = fsm.getPet('wh-edge');
      maxStep = Math.max(
        maxStep,
        Math.hypot(dr.x - prevDr.x, dr.y - prevDr.y),
        Math.hypot(wh.x - prevWh.x, wh.y - prevWh.y)
      );
      if (dr.passingState?.mode === 'yield_turn_mover') sawYieldMover = true;
      if (wh.passingState?.mode === 'yield_turn_peer') sawYieldPeer = true;
      prevDr = dr;
      prevWh = wh;
    }
    const ov = terrainMod.boxesOverlap(fsm.getPetBoundingBox('dr-edge'), fsm.getPetBoundingBox('wh-edge'), 0);
    assert.ok(sawYieldMover && sawYieldPeer, 'Dead-end collision must trigger yield_turn_mover + yield_turn_peer');
    assert.ok(maxStep <= 6.0, `Dead-end yield_turn must have ZERO teleport (maxStep=${maxStep.toFixed(2)}px)`);
    assert.equal(ov.overlaps, false, 'Dead-end yield_turn must end with ZERO AABB overlap');
    assert.ok(fsm.getPet('dr-edge').x < fsm.getPet('wh-edge').x - 50, 'Mover must turn cleanly back away from edge blocker');
    fsm.dispose();
  }

  // --- 1B. Root Cause #2: Dynamic Speed polite_pass & Smooth Micro-Arch (Zero Start/End Snap!) ---
  {
    const clusterBlockers = [
      { sessionId: 'b1', species: 'dragon', x: 640, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' },
      { sessionId: 'b2', species: 'whale', x: 702, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' },
      { sessionId: 'b3', species: 'cat', x: 758, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' },
    ];
    const mover = {
      sessionId: 'm-cluster',
      species: 'whale',
      x: 565,
      y: compFloor.y1,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
    };
    const widePlan = terrainMod.planCollisionBypass(mover, clusterBlockers[0], terrain, 1, {
      occupiedPets: clusterBlockers,
    });
    assert.equal(widePlan.kind, 'polite_pass');
    assert.ok(widePlan.durationSec >= 1.4 && widePlan.durationSec <= 2.2, `Wide multi-pet cluster polite_pass must scale durationSec smoothly (got ${widePlan.durationSec}s)`);

    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 18002,
      config: { roamPhaseEndSec: 600, homingFullSec: 700, encounterCooldownSec: 999 },
    });
    fsm.upsertSession({ sessionId: 'dr-pass', agent: 'codex', status: 'roaming', projectKey: 'p1' });
    fsm.upsertSession({ sessionId: 'wh-yield', agent: 'dsh', status: 'resting', projectKey: 'p2' });
    fsm.step(0.75);
    const route = terrainMod.computeTerrainRoute(
      terrain,
      { x: 540, y: compFloor.y1, surfaceId: compFloor.id },
      { x: 860, y: compFloor.y1, surfaceId: compFloor.id },
      'dragon',
      { mode: 'roam' }
    );
    fsm.stagePetForVerification('wh-yield', {
      x: 620,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });
    fsm.stagePetForVerification('dr-pass', {
      x: 540,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_roaming',
      modeRemainingSec: 60,
      route,
    });

    let minPassY = compFloor.y1;
    let maxStep = 0;
    let sawPolite = false;
    let prev = fsm.getPet('dr-pass');
    for (let f = 0; f < 180; f += 1) {
      fsm.step(dt60);
      const cur = fsm.getPet('dr-pass');
      const d = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      if (d > maxStep) maxStep = d;
      if (cur.passingState?.mode === 'polite_pass_go') {
        sawPolite = true;
        if (cur.y < minPassY) minPassY = cur.y;
      }
      prev = cur;
    }
    assert.ok(sawPolite, 'Dragon must execute polite_pass_go');
    assert.ok(minPassY <= compFloor.y1 - 6.5, `polite_pass_go must smoothly lift along micro-arch (minPassY=${minPassY}, floorY=${compFloor.y1})`);
    assert.ok(maxStep <= 4.5, `polite_pass_go must never flash-dash or snap on start/end (maxStep=${maxStep.toFixed(2)}px)`);
    assert.equal(fsm.getPet('dr-pass').y, compFloor.y1, 'polite_pass_go must land continuously at exact floor.y1');
    fsm.dispose();
  }

  // --- 1C. Root Cause #3: Smooth Velocity-Clamped 2B Penetration Separation (ZERO 1-frame snap) ---
  {
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 18003,
      config: { roamPhaseEndSec: 600, homingFullSec: 700, encounterCooldownSec: 999 },
    });
    fsm.upsertSession({ sessionId: 'ov-a', agent: 'codex', status: 'resting', projectKey: 'p1' });
    fsm.upsertSession({ sessionId: 'ov-b', agent: 'dsh', status: 'resting', projectKey: 'p2' });
    fsm.step(0.75);
    fsm.stagePetForVerification('ov-a', {
      x: 700,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });
    fsm.stagePetForVerification('ov-b', {
      x: 700,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });

    let maxStep = 0;
    let prevA = fsm.getPet('ov-a');
    let prevB = fsm.getPet('ov-b');
    for (let f = 0; f < 30; f += 1) {
      fsm.step(dt60);
      const a = fsm.getPet('ov-a');
      const b = fsm.getPet('ov-b');
      maxStep = Math.max(maxStep, Math.hypot(a.x - prevA.x, a.y - prevA.y), Math.hypot(b.x - prevB.x, b.y - prevB.y));
      prevA = a;
      prevB = b;
    }
    const ov = terrainMod.boxesOverlap(fsm.getPetBoundingBox('ov-a'), fsm.getPetBoundingBox('ov-b'), 0);
    assert.ok(maxStep <= 5.5, `2B separation at 60fps must slide smoothly <= 5.5px/frame (got ${maxStep.toFixed(2)}px)`);
    assert.equal(ov.overlaps, false, '2B separation must cleanly resolve full overlap within 0.5s');
    fsm.dispose();
  }

  // --- 1D. Root Cause #4: Autonomous Stack Smooth Parabolic Hop-Up & Hop-Off (ZERO 64px teleport!) ---
  {
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 18004,
      config: { roamPhaseEndSec: 600, homingFullSec: 700, encounterCooldownSec: 999 },
    });
    fsm.upsertSession({ sessionId: 'base-wh', agent: 'dsh', status: 'resting', projectKey: 'p1' });
    fsm.upsertSession({ sessionId: 'rider-cat', agent: 'antigravity', status: 'roaming', projectKey: 'p1' });
    fsm.step(0.75);
    fsm.stagePetForVerification('base-wh', {
      x: 720,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_resting',
      modeRemainingSec: 60,
      route: null,
    });
    fsm.stagePetForVerification('rider-cat', {
      x: 666,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_roaming',
      modeRemainingSec: 60,
      route: null,
    });

    const prevBefore = fsm.getPet('rider-cat');
    const stRes = fsm.stackPetOn('rider-cat', 'base-wh', { userInitiated: false, holdSec: 12 });
    assert.equal(stRes.ok, true);
    const snapImmediate = fsm.getPet('rider-cat');
    assert.equal(snapImmediate.inStackHop, true, 'Autonomous stackPetOn must enter smooth stackHop instead of 1-frame snap');
    assert.ok(
      Math.hypot(snapImmediate.x - prevBefore.x, snapImmediate.y - prevBefore.y) < 0.01,
      'Autonomous stackPetOn must start with 0.00px initial snap'
    );

    let maxHopStep = 0;
    let sawSpinHop = false;
    let minHopY = compFloor.y1;
    let prev = snapImmediate;
    for (let f = 0; f < 45; f += 1) {
      fsm.step(dt60);
      const cur = fsm.getPet('rider-cat');
      const d = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      if (d > maxHopStep) maxHopStep = d;
      if (cur.inStackHop && cur.pose === 'spinHop') sawSpinHop = true;
      if (cur.y < minHopY) minHopY = cur.y;
      prev = cur;
    }
    const settled = fsm.getPet('rider-cat');
    const base = fsm.getPet('base-wh');
    assert.ok(sawSpinHop, 'Autonomous stackHop must display spinHop pose during ascent');
    assert.ok(maxHopStep <= 8.0, `Autonomous stackHop must never teleport (maxHopStep=${maxHopStep.toFixed(2)}px)`);
    assert.equal(settled.inStackHop, false, 'Autonomous stackHop must finish cleanly within 0.75s');
    assert.ok(Math.abs(settled.x - base.x) <= 3, 'Settled rider must align cleanly above base');
    assert.ok(minHopY < settled.y - 10, `Autonomous stackHop must arc smoothly above target head (minHopY=${minHopY}, settledY=${settled.y})`);

    // Also verify hop_off unstack has ZERO 1-frame snap
    fsm.unstackPet('rider-cat', { mode: 'hop_off' });
    let maxUnstackStep = 0;
    let prevU = fsm.getPet('rider-cat');
    for (let f = 0; f < 60; f += 1) {
      fsm.step(dt60);
      const cur = fsm.getPet('rider-cat');
      const d = Math.hypot(cur.x - prevU.x, cur.y - prevU.y);
      if (d > maxUnstackStep) maxUnstackStep = d;
      prevU = cur;
    }
    assert.ok(maxUnstackStep <= 12.0, `unstackPet(hop_off) must stay <= 12px/frame at 60fps (got ${maxUnstackStep.toFixed(2)}px)`);
    fsm.dispose();
  }

  // --- 1E. 200+ Passing Events Zero-Teleport Torture Soak at 60fps across ALL 5 Species ---
  {
    const dir = directorMod.createBehaviorDirector({ seed: 18005 });
    const passingEvents = { leap_over: 0, swoop_over: 0, polite_pass: 0, yield_turn: 0 };
    let totalPassingEvents = 0;
    let maxSingleFrameStepPx = 0;
    let piMediumViolations = 0;
    let steadyStateOverlaps = 0;

    const speciesAgents = [
      { id: 't-dr', agent: 'codex', species: 'dragon' },
      { id: 't-cat', agent: 'antigravity', species: 'cat' },
      { id: 't-pi', agent: 'pi', species: 'pi' },
      { id: 't-cl', agent: 'claude', species: 'clawd' },
      { id: 't-wh', agent: 'dsh', species: 'whale' },
    ];

    // Run multi-pet collision rounds (each triggers real bypasses across floors, edges, and walls -> 220+ total!)
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 18009,
      config: { roamPhaseEndSec: 3600, homingFullSec: 4000, encounterCooldownSec: 999 },
      onPassing(ev) {
        totalPassingEvents += 1;
        if (ev?.kind && Object.prototype.hasOwnProperty.call(passingEvents, ev.kind)) {
          passingEvents[ev.kind] += 1;
        }
      },
    });
    for (const s of speciesAgents) {
      fsm.upsertSession({ sessionId: s.id, agent: s.agent, status: 'roaming', projectKey: 'proj-torture' });
    }
    fsm.step(0.75);

    const piAirAllowed = new Set(directorMod.PI_AIR_ALLOWED_POSES);
    const piGndForbid = new Set(directorMod.PI_GROUND_FORBIDDEN_POSES);

    for (let round = 0; round < 145 && totalPassingEvents < 225; round += 1) {
      // Cleanly detach any autonomous stack formed in the prior round before re-staging the next round
      for (const s of speciesAgents) {
        const cur = fsm.getPet(s.id);
        if (cur && (cur.stackBelowId || cur.stackAboveId)) {
          fsm.unstackPet(s.id, { mode: 'detach_only' });
        }
      }
      const isWallRound = round % 6 === 5;
      const isEdgeRound = round % 6 === 4;
      const leftToRight = round % 2 === 0;
      const order = speciesAgents.map((_, idx) => speciesAgents[(idx + round) % speciesAgents.length]);

      if (isWallRound) {
        // Place clawd & cat facing each other on left wall (normal & edge dead-end alternating)
        const wallYTop = round % 12 === 5 ? leftWall.y2 - 86 : 340;
        const wallYBot = round % 12 === 5 ? leftWall.y2 - 26 : 415;
        for (const s of speciesAgents) {
          if (s.id === 't-cat' || s.id === 't-cl') continue;
          fsm.stagePetForVerification(s.id, {
            x: 450 + speciesAgents.indexOf(s) * 140,
            y: compFloor.y1,
            vx: 0,
            vy: 0,
            surfaceId: compFloor.id,
            surfaceKind: 'floor',
            surfaceOrientation: 'floor',
            stage: 'post_review_resting',
            modeRemainingSec: 120,
            route: null,
          });
        }
        const rDown = terrainMod.computeTerrainRoute(
          terrain,
          { x: leftWall.x1, y: wallYTop, surfaceId: leftWall.id },
          { x: leftWall.x1, y: Math.min(leftWall.y2 - 24, wallYBot + 100), surfaceId: leftWall.id },
          'clawd',
          { mode: 'roam' }
        );
        fsm.stagePetForVerification('t-cat', {
          x: leftWall.x1,
          y: wallYBot,
          vx: 0,
          vy: 0,
          surfaceId: leftWall.id,
          surfaceKind: 'wall',
          surfaceOrientation: 'wall-left',
          stage: 'post_review_resting',
          modeRemainingSec: 120,
          route: null,
        });
        fsm.stagePetForVerification('t-cl', {
          x: leftWall.x1,
          y: wallYTop,
          vx: 0,
          vy: 0,
          surfaceId: leftWall.id,
          surfaceKind: 'wall',
          surfaceOrientation: 'wall-left',
          stage: 'post_review_roaming',
          modeRemainingSec: 120,
          route: rDown,
        });
      } else {
        // Stage 5 pets on composer floor: stationary blockers + opposing movers to generate dense real passing
        const xs = isEdgeRound
          ? [compFloor.x1 + 30, compFloor.x1 + 115, 760, compFloor.x2 - 115, compFloor.x2 - 30]
          : [430, 565, 700, 835, 970];
        for (let i = 0; i < order.length; i += 1) {
          const sp = order[i];
          const sx = xs[i];
          const isBlocker = isEdgeRound ? (i === 0 || i === 4) : (i === 1 || i === 3);
          let route = null;
          if (!isBlocker) {
            const destX = isEdgeRound
              ? (i === 1 ? compFloor.x1 + 26 : i === 3 ? compFloor.x2 - 26 : leftToRight ? compFloor.x2 - 30 : compFloor.x1 + 30)
              : (i === 0 ? 960 : i === 4 ? 440 : leftToRight ? 960 : 440);
            if (sp.species === 'pi') {
              // Ground-perched Pi walking along the composer rim triggers aerial swoop_over on approach!
              route = {
                species: 'pi',
                mode: 'roam',
                reachable: true,
                isAerial: false,
                totalDistance: Math.abs(destX - sx),
                waypoints: [
                  { x: sx, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', edgeType: 'start' },
                  { x: destX, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', edgeType: 'walk' },
                ],
              };
            } else {
              route = terrainMod.computeTerrainRoute(
                terrain,
                { x: sx, y: compFloor.y1, surfaceId: compFloor.id },
                { x: destX, y: compFloor.y1, surfaceId: compFloor.id },
                sp.species,
                { mode: 'roam' }
              );
            }
          }
          fsm.stagePetForVerification(sp.id, {
            x: sx,
            y: compFloor.y1,
            vx: 0,
            vy: 0,
            surfaceId: compFloor.id,
            surfaceKind: 'floor',
            surfaceOrientation: 'floor',
            stage: isBlocker ? 'post_review_resting' : 'post_review_roaming',
            modeRemainingSec: 120,
            route,
          });
        }
      }

      const prevPos = new Map();
      for (const p of fsm.getAllPets()) prevPos.set(p.sessionId, { x: p.x, y: p.y });

      const framesPerRound = isWallRound ? 110 : 165;
      for (let f = 0; f < framesPerRound; f += 1) {
        fsm.step(dt60);
        const snap = fsm.getAllPets();
        for (const p of snap) {
          const prev = prevPos.get(p.sessionId);
          if (prev && !p.dragging) {
            const stepPx = Math.hypot(p.x - prev.x, p.y - prev.y);
            if (stepPx > maxSingleFrameStepPx) maxSingleFrameStepPx = stepPx;
          }
          prevPos.set(p.sessionId, { x: p.x, y: p.y });

          const bRes = dir.resolveBehavior(p, { stage: p.stage }, { surfaceKind: p.surfaceKind }, dt60);
          if (p.species === 'pi') {
            if (p.surfaceKind === 'air' && !piAirAllowed.has(bRes.pose)) piMediumViolations += 1;
            if ((p.surfaceKind === 'floor' || p.surfaceKind === 'stack') && piGndForbid.has(bRes.pose)) piMediumViolations += 1;
          }
        }
      }

      // Let any active passing / smooth 2B separation settle cleanly while STILL measuring every 60fps step!
      for (const s of speciesAgents) {
        const cur = fsm.getPet(s.id);
        if (cur && !cur.passingState && !cur.inJumpArc && !cur.inTossFall && !cur.inStackHop && !cur.stackBelowId) {
          fsm.stagePetForVerification(s.id, { route: null, stage: 'post_review_resting', modeRemainingSec: 120 });
        }
      }
      for (let f = 0; f < 45; f += 1) {
        fsm.step(dt60);
        const snap = fsm.getAllPets();
        for (const p of snap) {
          const prev = prevPos.get(p.sessionId);
          if (prev && !p.dragging) {
            const stepPx = Math.hypot(p.x - prev.x, p.y - prev.y);
            if (stepPx > maxSingleFrameStepPx) maxSingleFrameStepPx = stepPx;
          }
          prevPos.set(p.sessionId, { x: p.x, y: p.y });
        }
      }

      // Check steady-state overlap among grounded non-passing, non-stacked pairs
      const finalPets = fsm.getAllPets();
      for (let i = 0; i < finalPets.length; i += 1) {
        const a = finalPets[i];
        if (a.surfaceKind !== 'floor' || a.passingState || a.inJumpArc || a.inTossFall || a.stackBelowId) continue;
        for (let j = i + 1; j < finalPets.length; j += 1) {
          const b = finalPets[j];
          if (b.surfaceKind !== 'floor' || b.passingState || b.inJumpArc || b.inTossFall || b.stackBelowId) continue;
          if (Math.abs(a.y - b.y) > 8) continue;
          const ov = terrainMod.boxesOverlap(fsm.getPetBoundingBox(a.sessionId), fsm.getPetBoundingBox(b.sessionId), 0);
          if (ov.overlaps) steadyStateOverlaps += 1;
        }
      }
      // Advance 2.6s rest gap between rounds to expire pass cooldowns cleanly
      for (let c = 0; c < 26; c += 1) fsm.step(0.1);
    }

    assert.ok(
      totalPassingEvents >= 200,
      `Torture soak must exercise >= 200 passing events, got ${totalPassingEvents} (${JSON.stringify(passingEvents)})`
    );
    assert.ok(passingEvents.leap_over >= 15, `Must exercise leap_over (got ${passingEvents.leap_over})`);
    assert.ok(passingEvents.swoop_over >= 10, `Must exercise swoop_over (got ${passingEvents.swoop_over})`);
    assert.ok(passingEvents.polite_pass >= 40, `Must exercise polite_pass (got ${passingEvents.polite_pass})`);
    assert.ok(passingEvents.yield_turn >= 15, `Must exercise yield_turn (got ${passingEvents.yield_turn})`);
    assert.ok(
      maxSingleFrameStepPx <= 12.0,
      `Zero-Teleport Gate FAILED: maxSingleFrameStepPx=${maxSingleFrameStepPx.toFixed(2)}px > 12.0px across ${totalPassingEvents} passing events!`
    );
    assert.equal(steadyStateOverlaps, 0, `Steady-state overlaps must be 0 (got ${steadyStateOverlaps})`);
    assert.equal(piMediumViolations, 0, `Pi air/ground medium violations must be 0 (got ${piMediumViolations})`);
    fsm.dispose();
  }
});

// ============================================================================
// Gate 18.2: Upgraded Pet-to-Pet Interaction Gate
// ============================================================================
test('Gate 18.2: Upgraded Pet-to-Pet Interactions — 1.9-2.6s Paired Choreographies, Pi Air Guard, Face-to-Face Gap, Instant Yield & Rate-Limited Social Micro-Bubbles', () => {
  const terrain = terrainMod.extractOrcaTerrain(createStage18MockDoc(), { width: 1600, height: 1000, dpr: 1 });
  const compFloor = terrain.floors.find((f) => f.role === 'composer') || terrain.floors[0];
  assert.ok(compFloor);

  // 1. Default config check
  assert.equal(lifecycleMod.DEFAULT_CONFIG.encounterPauseSec, 2.1);
  assert.equal(lifecycleMod.DEFAULT_CONFIG.encounterCooldownSec, 8.0);

  // 2. Affiliated ground encounters: verify 1.9-2.6s duration, rich choreography diversity, face-to-face alignment & clear gap
  {
    const seenAffChoreos = new Set();
    const seenPairs = new Set();
    const greetingsLog = [];
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 18101,
      config: {
        roamPhaseEndSec: 3600,
        homingFullSec: 4000,
        baseEncounterProb: 0.34, // 0.34 * 3 = 1.0 affiliated trigger for deterministic full-catalog sampling
        encounterCooldownSec: 3.0,
      },
      onGreeting(ev) {
        greetingsLog.push(ev);
      },
    });
    fsm.upsertSession({ sessionId: 'cat-a', agent: 'antigravity', status: 'roaming', groupId: 'grp-friends' });
    fsm.upsertSession({ sessionId: 'wh-b', agent: 'dsh', status: 'roaming', groupId: 'grp-friends' });
    fsm.step(0.75);

    const dir = directorMod.createBehaviorDirector({ seed: 18102 });
    let maxNudgeStep = 0;

    for (let trial = 0; trial < 45; trial += 1) {
      // Place slightly cramped (46px) to verify gentle zero-snap conversational spacing + facing
      fsm.stagePetForVerification('cat-a', {
        x: 680,
        y: compFloor.y1,
        vx: 0,
        vy: 0,
        facing: 'left', // intentionally facing away to prove face-to-face alignment fixes it!
        surfaceId: compFloor.id,
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        stage: 'post_review_resting',
        modeRemainingSec: 120,
        route: null,
      });
      fsm.stagePetForVerification('wh-b', {
        x: 726,
        y: compFloor.y1,
        vx: 0,
        vy: 0,
        facing: 'right',
        surfaceId: compFloor.id,
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        stage: 'post_review_resting',
        modeRemainingSec: 120,
        route: null,
      });

      fsm.step(0.05);
      const a = fsm.getPet('cat-a');
      const b = fsm.getPet('wh-b');
      assert.ok(a.greeting && b.greeting, `Trial ${trial} must trigger affiliated greeting`);
      assert.ok(
        a.greeting.durationSec >= 1.9 && a.greeting.durationSec <= 2.6,
        `Affiliated encounter duration must be in [1.9, 2.6]s, got ${a.greeting.durationSec}s`
      );
      assert.equal(a.facing, 'right', 'Left pet must face right toward partner');
      assert.equal(b.facing, 'left', 'Right pet must face left toward partner');
      seenAffChoreos.add(a.greeting.choreography);
      seenPairs.add(`${a.greeting.pose}<->${b.greeting.pose}`);

      // Verify behaviorDirector honors synchronized encounter choreography
      const dA = dir.resolveBehavior(a, { stage: a.stage }, { surfaceKind: a.surfaceKind, encounter: a.greeting }, 0.05);
      const dB = dir.resolveBehavior(b, { stage: b.stage }, { surfaceKind: b.surfaceKind, encounter: b.greeting }, 0.05);
      assert.equal(dA.beatKind, 'social_affiliated');
      assert.equal(dB.beatKind, 'social_affiliated');
      assert.equal(dA.pose, a.greeting.pose, 'Director must mirror synchronized FSM poseA');
      assert.equal(dB.pose, b.greeting.pose, 'Director must mirror synchronized FSM poseB');

      // Step smoothly through encounter (up to 2.75s) & verify zero snap and comfortable non-overlapping gap
      let prevA = a;
      let prevB = b;
      let checkedMidEncounterGap = false;
      for (let s = 0; s < 55; s += 1) {
        fsm.step(0.05);
        const curA = fsm.getPet('cat-a');
        const curB = fsm.getPet('wh-b');
        if (curA.greeting) {
          maxNudgeStep = Math.max(maxNudgeStep, Math.hypot(curA.x - prevA.x, curA.y - prevA.y));
          if (s === 14) {
            checkedMidEncounterGap = true;
            assert.equal(
              terrainMod.boxesOverlap(fsm.getPetBoundingBox('cat-a'), fsm.getPetBoundingBox('wh-b'), 0).overlaps,
              false,
              'Pets must maintain comfortable non-overlapping gap during active encounter'
            );
          }
        }
        if (curB.greeting) {
          maxNudgeStep = Math.max(maxNudgeStep, Math.hypot(curB.x - prevB.x, curB.y - prevB.y));
        }
        prevA = curA;
        prevB = curB;
      }
      assert.ok(checkedMidEncounterGap, 'Encounter must remain active for >= 0.75s');
      // If a post-encounter passing maneuver started, let it complete cleanly before checking steady-state overlap
      for (let w = 0; w < 40 && (fsm.getPet('cat-a').passingState || fsm.getPet('wh-b').passingState); w += 1) {
        fsm.step(0.05);
      }
      assert.equal(
        terrainMod.boxesOverlap(fsm.getPetBoundingBox('cat-a'), fsm.getPetBoundingBox('wh-b'), 0).overlaps,
        false,
        'Pets must maintain comfortable non-overlapping gap after encounter settles'
      );
      // Separate briefly so encounterCooldownSec (3.0s) cleanly expires without accidentally double-firing between trials
      for (const id of ['cat-a', 'wh-b']) {
        const cur = fsm.getPet(id);
        if (cur && (cur.stackBelowId || cur.stackAboveId)) fsm.unstackPet(id, { mode: 'detach_only' });
      }
      fsm.stagePetForVerification('cat-a', { x: 480, y: compFloor.y1, route: null, stage: 'post_review_resting', modeRemainingSec: 120 });
      fsm.stagePetForVerification('wh-b', { x: 960, y: compFloor.y1, route: null, stage: 'post_review_resting', modeRemainingSec: 120 });
      fsm.step(0.9);
    }

    assert.ok(maxNudgeStep <= 5.5, `Encounter spacing nudge must be smooth (maxNudgeStep=${maxNudgeStep.toFixed(2)}px)`);
    assert.ok(seenAffChoreos.has('high_five'), `Must observe high_five (seen: ${[...seenAffChoreos]})`);
    assert.ok(seenAffChoreos.has('tea_break'), `Must observe tea_break (seen: ${[...seenAffChoreos]})`);
    assert.ok(seenAffChoreos.has('co_read'), `Must observe co_read (seen: ${[...seenAffChoreos]})`);
    assert.ok(seenAffChoreos.has('groom_rest'), `Must observe groom_rest (seen: ${[...seenAffChoreos]})`);
    assert.ok(seenPairs.has('feedCoffee<->feedDonut'), `Must observe complementary feedCoffee<->feedDonut (seen: ${[...seenPairs]})`);
    assert.ok(seenPairs.has('spinHop<->cheerSticks'), `Must observe complementary spinHop<->cheerSticks (seen: ${[...seenPairs]})`);
    assert.ok(greetingsLog.length >= 40, 'onGreeting callback must fire with enriched choreography payload');
    fsm.dispose();
  }

  // 3. Strict Pi Airborne Guard: airborne Pi NEVER enters ground-only tea_break / co_read / groom_rest!
  {
    const piAirAllowed = new Set(directorMod.PI_AIR_ALLOWED_POSES);
    const groundOnlyIds = new Set(['tea_break', 'co_read', 'groom_rest']);
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 18103,
      config: {
        roamPhaseEndSec: 3600,
        homingFullSec: 4000,
        baseEncounterProb: 0.34,
        encounterCooldownSec: 2.5,
      },
    });
    fsm.upsertSession({ sessionId: 'pi-air', agent: 'pi', status: 'roaming', groupId: 'grp-air' });
    fsm.upsertSession({ sessionId: 'cl-gnd', agent: 'claude', status: 'roaming', groupId: 'grp-air' });
    fsm.step(0.75);

    const dir = directorMod.createBehaviorDirector({ seed: 18104 });
    let airGreetings = 0;

    for (let t = 0; t < 40; t += 1) {
      fsm.stagePetForVerification('pi-air', {
        x: 690,
        y: compFloor.y1 - 20,
        vx: 0,
        vy: 0,
        surfaceId: null,
        surfaceKind: 'air',
        surfaceOrientation: 'air',
        stage: 'post_review_resting',
        modeRemainingSec: 120,
        route: null,
      });
      fsm.stagePetForVerification('cl-gnd', {
        x: 734,
        y: compFloor.y1,
        vx: 0,
        vy: 0,
        surfaceId: compFloor.id,
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        stage: 'post_review_resting',
        modeRemainingSec: 120,
        route: null,
      });

      fsm.step(0.05);
      const pi = fsm.getPet('pi-air');
      const cl = fsm.getPet('cl-gnd');
      if (pi.greeting) {
        airGreetings += 1;
        assert.equal(
          groundOnlyIds.has(pi.greeting.choreography),
          false,
          `Airborne Pi must NEVER trigger ground-only choreography '${pi.greeting.choreography}'`
        );
        assert.ok(
          piAirAllowed.has(pi.greeting.pose),
          `Airborne Pi encounter pose '${pi.greeting.pose}' must be in PI_AIR_ALLOWED_POSES`
        );
        assert.equal(cl.facing, 'front', 'Clawd must preserve alwaysFaceViewer=front during encounters');
        const dPi = dir.resolveBehavior(pi, { stage: pi.stage }, { surfaceKind: 'air', encounter: pi.greeting }, 0.05);
        assert.ok(piAirAllowed.has(dPi.pose), `Director airborne Pi encounter pose '${dPi.pose}' must stay air-safe`);
      }
      for (let s = 0; s < 48; s += 1) fsm.step(0.05);
      fsm.stagePetForVerification('pi-air', { x: 480, y: compFloor.y1 - 40, surfaceId: null, surfaceKind: 'air', surfaceOrientation: 'air', route: null, stage: 'post_review_resting', modeRemainingSec: 120 });
      fsm.stagePetForVerification('cl-gnd', { x: 960, y: compFloor.y1, route: null, stage: 'post_review_resting', modeRemainingSec: 120 });
      fsm.step(0.6);
    }
    assert.ok(airGreetings >= 30, `Must verify >= 30 airborne Pi encounters (got ${airGreetings})`);
    fsm.dispose();
  }

  // 4. Instant 0-Delay Yield on WORKING, ATTENTION, beginDrag, and petMascot (click)
  {
    const triggers = ['working', 'attention', 'drag', 'pet'];
    for (const trig of triggers) {
      const fsm = lifecycleMod.createEcosystemController({
        terrain,
        seed: 18105,
        config: { roamPhaseEndSec: 3600, homingFullSec: 4000, baseEncounterProb: 0.34 },
      });
      fsm.upsertSession({ sessionId: 'y-a', agent: 'antigravity', status: 'roaming', groupId: 'grp-y' });
      fsm.upsertSession({ sessionId: 'y-b', agent: 'codex', status: 'roaming', groupId: 'grp-y' });
      fsm.step(0.75);
      fsm.stagePetForVerification('y-a', {
        x: 680,
        y: compFloor.y1,
        surfaceId: compFloor.id,
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        stage: 'post_review_resting',
        modeRemainingSec: 120,
        route: null,
      });
      fsm.stagePetForVerification('y-b', {
        x: 734,
        y: compFloor.y1,
        surfaceId: compFloor.id,
        surfaceKind: 'floor',
        surfaceOrientation: 'floor',
        stage: 'post_review_resting',
        modeRemainingSec: 120,
        route: null,
      });
      fsm.step(0.05);
      assert.ok(fsm.getPet('y-a').greeting && fsm.getPet('y-b').greeting, `Pre-condition greeting must be active before ${trig}`);

      if (trig === 'working') {
        fsm.upsertSession({ sessionId: 'y-a', agent: 'antigravity', status: 'working' });
      } else if (trig === 'attention') {
        fsm.upsertSession({ sessionId: 'y-a', agent: 'antigravity', status: 'error', attentionKind: 'error' });
      } else if (trig === 'drag') {
        fsm.beginDrag('y-a', 680, compFloor.y1 - 20);
      } else if (trig === 'pet') {
        fsm.petMascot('y-a');
      }

      assert.equal(fsm.getPet('y-a').greeting, null, `Greeting must yield with 0 delay on ${trig}`);
      assert.equal(fsm.getPet('y-b').greeting, null, `Peer greeting must cleanly release on ${trig}`);
      fsm.dispose();
    }
  }

  // 5. Rate-Limited Social Micro-Bubbles (non-spammy, hover-suppressed, never preempts working/alert, passive step stays quiet!)
  {
    const mgr = bubblesMod.createComicBubbleManager({ seed: 18106 });
    const worldCtx = { viewport: { width: 1600, height: 1000 }, tabBarY: 38, statusBarY: 976, hoveredSessionId: null };
    const petA = { sessionId: 'soc-a', species: 'cat', stage: 'post_review_roaming', visible: true, x: 640, y: 770 };
    const petB = { sessionId: 'soc-b', species: 'whale', stage: 'post_review_roaming', visible: true, x: 700, y: 770 };

    // Passive buildBubbleText MUST still return null for encounters (zero spam!)
    assert.equal(
      bubblesMod.buildBubbleText({ ...petA, greeting: { affiliated: true, peerId: 'soc-b' } }, {}),
      null,
      'Passive buildBubbleText must stay suppressed for encounters'
    );

    // Event-driven triggerSocialBubble emits concise playful micro-bubble
    const b1 = mgr.triggerSocialBubble(petA, { choreography: 'tea_break', affiliated: true, peerId: 'soc-b' }, worldCtx);
    assert.ok(b1 && b1.text === '喝杯茶歇会~', `Expected tea_break social micro-bubble, got ${b1?.text}`);
    assert.equal(b1.priority, 145);

    // Cooldown anti-spam: immediate second trigger must be blocked
    const b2 = mgr.triggerSocialBubble(petB, { choreography: 'high_five', affiliated: true, peerId: 'soc-a' }, worldCtx);
    assert.equal(b2, null, 'Global/pair cooldown must block immediate back-to-back social micro-bubble');

    // Hover suppression must immediately clear social micro-bubble
    mgr.step([petA, petB], { ...worldCtx, hoveredSessionId: 'soc-a' }, 0.1);
    assert.equal(mgr.getActiveBubbles().length, 0, 'Hovering pet must immediately suppress its social micro-bubble');

    // Advance 18s past cooldown, activate a working bubble, and verify social bubble NEVER preempts working bubble!
    for (let s = 0; s < 18; s += 1) mgr.step([petA, petB], worldCtx, 1.0);
    const workPet = { sessionId: 'wk-1', species: 'dragon', stage: 'working', visible: true, x: 500, y: 770 };
    const wb = mgr.triggerBubble(workPet, { actionKind: 'writing', actionTarget: 'app.ts' }, null, worldCtx);
    assert.ok(wb && wb.priority >= 200, 'Working bubble must activate');
    const blockedSoc = mgr.triggerSocialBubble(petA, { choreography: 'high_five', affiliated: true, peerId: 'soc-b' }, worldCtx);
    assert.equal(blockedSoc, null, 'Social micro-bubble must NEVER preempt an active working bubble');
  }
});

// ============================================================================
// Gate 18.3: Stage 18B P1-1 Stale-Route Continuity & Natural-Spawn 60fps Soak
// ============================================================================
test('Gate 18.3: Zero Stale-Route Greeting/2B Teleport (Floor & Wall), advanceAlongRoute Continuity Guard & Crowded Normal-Cooldown 60fps Soak', () => {
  const terrain = terrainMod.extractOrcaTerrain(createStage18MockDoc(), { width: 1600, height: 1000, dpr: 1 });
  const compFloor = terrain.floors.find((f) => f.role === 'composer') || terrain.floors[0];
  const leftWall = terrain.walls.find((w) => w.role === 'leftSidebar') || terrain.walls[0];
  const dt60 = 1 / 60;

  // --- 3A. Explicit 2B Separation During Active Greeting With Live pet.route (Floor) ---
  {
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 18301,
      config: {
        roamPhaseEndSec: 600,
        homingFullSec: 700,
        baseEncounterProb: 1.0,
        encounterCooldownSec: 6.0,
      },
    });
    fsm.upsertSession({ sessionId: 'gr-cat', agent: 'antigravity', status: 'roaming', projectKey: 'p1', groupId: 'g-1' });
    fsm.upsertSession({ sessionId: 'gr-dr', agent: 'codex', status: 'roaming', projectKey: 'p1', groupId: 'g-1' });
    fsm.step(0.75);

    const routeCat = terrainMod.computeTerrainRoute(
      terrain,
      { x: 684, y: compFloor.y1, surfaceId: compFloor.id },
      { x: 460, y: compFloor.y1, surfaceId: compFloor.id },
      'cat',
      { mode: 'roam' }
    );
    const routeDr = terrainMod.computeTerrainRoute(
      terrain,
      { x: 724, y: compFloor.y1, surfaceId: compFloor.id },
      { x: 960, y: compFloor.y1, surfaceId: compFloor.id },
      'dragon',
      { mode: 'roam' }
    );

    // Stage overlapping affiliated pets BOTH holding live routes so greeting triggers & 2B separation + greeting nudge displace them while vx=0
    fsm.stagePetForVerification('gr-cat', {
      x: 684,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_roaming',
      modeRemainingSec: 60,
      route: routeCat,
    });
    fsm.stagePetForVerification('gr-dr', {
      x: 724,
      y: compFloor.y1,
      vx: 0,
      vy: 0,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
      stage: 'post_review_roaming',
      modeRemainingSec: 60,
      route: routeDr,
    });

    let sawGreeting = false;
    let sawResumeAfterGreeting = false;
    let maxStep = 0;
    let prevCat = fsm.getPet('gr-cat');
    let prevDr = fsm.getPet('gr-dr');

    for (let f = 0; f < 240; f += 1) {
      fsm.step(dt60);
      const c = fsm.getPet('gr-cat');
      const d = fsm.getPet('gr-dr');
      const sc = Math.hypot(c.x - prevCat.x, c.y - prevCat.y);
      const sd = Math.hypot(d.x - prevDr.x, d.y - prevDr.y);
      if (sc > maxStep) maxStep = sc;
      if (sd > maxStep) maxStep = sd;
      if (c.greeting || d.greeting) sawGreeting = true;
      if (sawGreeting && !c.greeting && !d.greeting) sawResumeAfterGreeting = true;
      prevCat = c;
      prevDr = d;
    }

    assert.ok(sawGreeting, 'Floor overlap greeting test must enter an active greeting');
    assert.ok(sawResumeAfterGreeting, 'Floor overlap greeting test must complete and resume locomotion');
    assert.ok(maxStep <= 6.0, `Floor 2B+greeting resume must have ZERO stale-route snap (maxStep=${maxStep.toFixed(2)}px)`);
    fsm.dispose();
  }

  // --- 3B. Explicit 2B Separation With Live Wall Climb Route ---
  {
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 18302,
      config: { roamPhaseEndSec: 600, homingFullSec: 700, encounterCooldownSec: 8.0 },
    });
    fsm.upsertSession({ sessionId: 'wl-cat', agent: 'antigravity', status: 'roaming', projectKey: 'p1' });
    fsm.upsertSession({ sessionId: 'wl-cl', agent: 'claude', status: 'roaming', projectKey: 'p2' });
    fsm.step(0.75);

    const wallRouteA = terrainMod.computeTerrainRoute(
      terrain,
      { x: leftWall.x1, y: 420, surfaceId: leftWall.id },
      { x: leftWall.x1, y: 240, surfaceId: leftWall.id },
      'cat',
      { mode: 'roam' }
    );
    const wallRouteB = terrainMod.computeTerrainRoute(
      terrain,
      { x: leftWall.x1, y: 428, surfaceId: leftWall.id },
      { x: leftWall.x1, y: 620, surfaceId: leftWall.id },
      'clawd',
      { mode: 'roam' }
    );

    fsm.stagePetForVerification('wl-cat', {
      x: leftWall.x1,
      y: 420,
      vx: 0,
      vy: 0,
      surfaceId: leftWall.id,
      surfaceKind: 'wall',
      surfaceOrientation: 'wall-left',
      stage: 'post_review_roaming',
      modeRemainingSec: 60,
      route: wallRouteA,
    });
    fsm.stagePetForVerification('wl-cl', {
      x: leftWall.x1,
      y: 428,
      vx: 0,
      vy: 0,
      surfaceId: leftWall.id,
      surfaceKind: 'wall',
      surfaceOrientation: 'wall-left',
      stage: 'post_review_roaming',
      modeRemainingSec: 60,
      route: wallRouteB,
    });

    let maxStep = 0;
    let prevA = fsm.getPet('wl-cat');
    let prevB = fsm.getPet('wl-cl');
    for (let f = 0; f < 180; f += 1) {
      fsm.step(dt60);
      const a = fsm.getPet('wl-cat');
      const b = fsm.getPet('wl-cl');
      maxStep = Math.max(maxStep, Math.hypot(a.x - prevA.x, a.y - prevA.y), Math.hypot(b.x - prevB.x, b.y - prevB.y));
      prevA = a;
      prevB = b;
    }
    assert.ok(maxStep <= 6.0, `Wall 2B separation with live route must have ZERO stale-route snap (maxStep=${maxStep.toFixed(2)}px)`);
    fsm.dispose();
  }

  // --- 3C. Direct advanceAlongRoute Belt-and-Suspenders Continuity Guard ---
  {
    const walkRoute = {
      reachable: true,
      waypoints: [
        { x: 600, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor' },
        { x: 900, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', edgeType: 'walk' },
      ],
    };
    // Case 1: externally displaced 25px at segElapsed = 0
    const mover0 = { x: 575, y: compFloor.y1, vx: 0, vy: 0, waypointIdx: 0, segElapsed: 0, surfaceId: compFloor.id, surfaceKind: 'floor', animTime: 0 };
    terrainMod.advanceAlongRoute(mover0, walkRoute, dt60, 'cat', { terrain });
    const step0 = Math.hypot(mover0.x - 575, mover0.y - compFloor.y1);
    assert.ok(step0 <= 4.0 && mover0.x > 575, `advanceAlongRoute(segElapsed=0) must rebase instead of snapping 25px (step=${step0.toFixed(2)}px)`);

    // Case 2: externally displaced 22px mid-segment (segElapsed > 0)
    const walkRouteMid = {
      reachable: true,
      waypoints: [
        { x: 600, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor' },
        { x: 900, y: compFloor.y1, surfaceId: compFloor.id, surfaceKind: 'floor', edgeType: 'walk' },
      ],
    };
    const moverMid = { x: 600, y: compFloor.y1, vx: 0, vy: 0, waypointIdx: 0, segElapsed: 0, surfaceId: compFloor.id, surfaceKind: 'floor', animTime: 0 };
    for (let i = 0; i < 30; i += 1) terrainMod.advanceAlongRoute(moverMid, walkRouteMid, dt60, 'cat', { terrain });
    const displacedX = moverMid.x - 22;
    moverMid.x = displacedX;
    terrainMod.advanceAlongRoute(moverMid, walkRouteMid, dt60, 'cat', { terrain });
    const stepMid = Math.hypot(moverMid.x - displacedX, moverMid.y - compFloor.y1);
    assert.ok(stepMid <= 4.0 && moverMid.x > displacedX, `advanceAlongRoute(segElapsed>0) must rebase mid-segment displacement (step=${stepMid.toFixed(2)}px)`);

    // Case 3: Pi sinusoidal flight hover must NEVER trigger false rebase
    const piRoute = terrainMod.computeTerrainRoute(
      terrain,
      { x: 400, y: 360, surfaceId: null },
      { x: 1100, y: 360, surfaceId: null },
      'pi',
      { mode: 'roam' }
    );
    const piMover = { x: 400, y: 360, vx: 0, vy: 0, waypointIdx: 0, segElapsed: 0, surfaceId: null, surfaceKind: 'air', animTime: 0 };
    let piMaxStep = 0;
    for (let i = 0; i < 120; i += 1) {
      const px = piMover.x;
      const py = piMover.y;
      piMover.animTime += dt60;
      const res = terrainMod.advanceAlongRoute(piMover, piRoute, dt60, 'pi', { terrain });
      piMaxStep = Math.max(piMaxStep, Math.hypot(piMover.x - px, piMover.y - py));
      if (res.arrived) break;
    }
    assert.ok(piMaxStep <= 6.0, `Pi sinusoidal flight must stay silky smooth (maxStep=${piMaxStep.toFixed(2)}px)`);
    assert.ok(piMover.x > 560, `Pi flight must make uninterrupted progress at ~92px/s (x=${piMover.x.toFixed(1)})`);
    assert.equal(piRoute.waypoints[0].x, 400, 'Pi sinusoidal flight hover must NOT falsely rebase waypoints[0]');
  }

  // --- 3D. Crowded Natural-Spawn 60fps Soak With Normal encounterCooldownSec (Reproducing R27 seed 18002 + multi-seed!) ---
  {
    const seeds = [18002, 18006, 18007];
    const piAirAllowed = new Set(directorMod.PI_AIR_ALLOWED_POSES);
    let totalGreetings = 0;
    let globalMaxStep = 0;
    let worstInfo = '';

    for (const seed of seeds) {
      let seedGreetings = 0;
      const fsm = lifecycleMod.createEcosystemController({
        terrain,
        seed,
        config: {
          roamPhaseEndSec: 600,
          homingFullSec: 700,
          baseEncounterProb: 0.34,
          encounterCooldownSec: 8.0,
        },
        onGreeting() {
          seedGreetings += 1;
        },
      });
      const dir = directorMod.createBehaviorDirector({ seed: seed + 100 });
      const specs = [
        { sessionId: 'n-cat', agent: 'antigravity', groupId: 'grp-shared', projectKey: 'proj-a' },
        { sessionId: 'n-dr', agent: 'codex', groupId: 'grp-shared', projectKey: 'proj-a' },
        { sessionId: 'n-cl', agent: 'claude', groupId: 'grp-shared', projectKey: 'proj-b' },
        { sessionId: 'n-pi', agent: 'pi', groupId: 'grp-shared', projectKey: 'proj-b' },
        { sessionId: 'n-wh', agent: 'dsh', groupId: 'grp-other', projectKey: 'proj-c' },
      ];
      for (const sp of specs) {
        fsm.upsertSession({ ...sp, status: 'roaming' });
      }
      // Natural spawn completion (no manual staging — mirrors real live Orca!)
      for (let i = 0; i < 60; i += 1) fsm.step(dt60);

      const prevPos = new Map();
      for (const sp of specs) {
        const p = fsm.getPet(sp.sessionId);
        prevPos.set(sp.sessionId, { x: p.x, y: p.y, stage: p.stage, hadGreeting: Boolean(p.greeting) });
      }

      // 30 simulated seconds (1800 frames at 60fps) of natural roaming + encounters + 2B separation + passing
      for (let f = 0; f < 1800; f += 1) {
        fsm.step(dt60);
        for (const sp of specs) {
          const p = fsm.getPet(sp.sessionId);
          const prev = prevPos.get(sp.sessionId);
          const stepPx = Math.hypot(p.x - prev.x, p.y - prev.y);
          if (stepPx > globalMaxStep) {
            globalMaxStep = stepPx;
            worstInfo = `seed=${seed} f=${f} id=${sp.sessionId} step=${stepPx.toFixed(2)}px stage=${p.stage} hadGreeting=${prev.hadGreeting} curGreeting=${Boolean(p.greeting)} pass=${p.passingState?.mode || 'none'}`;
          }
          if (p.species === 'pi' && p.surfaceKind === 'air' && !p.dragging) {
            const dec = dir.resolveBehavior(p, { stage: p.stage }, { surfaceKind: 'air', encounter: p.greeting }, dt60);
            assert.ok(piAirAllowed.has(dec.pose), `Airborne Pi pose '${dec.pose}' must stay air-safe in soak (seed=${seed})`);
          }
          prevPos.set(sp.sessionId, { x: p.x, y: p.y, stage: p.stage, hadGreeting: Boolean(p.greeting) });
        }
      }

      totalGreetings += seedGreetings;
      fsm.dispose();
    }

    assert.ok(totalGreetings >= 4, `Crowded natural-spawn soak must naturally exercise greetings (got ${totalGreetings})`);
    assert.ok(globalMaxStep <= 12.0, `Crowded natural-spawn 60fps soak must stay <= 12.0px/frame everywhere (${worstInfo})`);
  }
});

// ============================================================================
// Gate 18.4: Stage 18C Worker 2-Branch Tether Topology (Bot-Spawned & Session-Spawned Workers)
// ============================================================================
test('Gate 18.4 (Stage 18C): Bug 1 ownerKind Preservation, Bug 2 Worker Own-Session Sidebar Isolation & Bug 3 2-Branch 3-Line Tether Topology (Bot & Session Parents)', () => {
  const bridgeMod = require('../../src/runtime/orca-orca-bridge.js');
  const stageMod = require('../../src/runtime/orca-ecosystem-stage.js');
  const insigniaMod = require('../../src/runtime/orca-model-insignia.js');

  const XIAOJI_ID = '22222222-2222-4222-8222-222222222222';
  const LAIN_ID = '11111111-1111-4111-8111-111111111111';
  const BOT_XIAOJI_KEY = `bot:${XIAOJI_ID}`;

  // --- 4A. Bug 1 Regression: Live Late-Arriving Bot / Session Affiliation NEVER Degrades ownerKind to 'user' ---
  {
    const terrain = terrainMod.extractOrcaTerrain(createStage18MockDoc(), { width: 1600, height: 1000, dpr: 1 });
    const fsm = lifecycleMod.createEcosystemController({ terrain, seed: 18401 });
    // Simulate live Orca race: worker first spawns before orchestration metadata arrives (ownerKind: 'user'),
    // then receives a subsequent upsert with parentSessionId: 'bot:<id>' (even with ownerKind omitted or 'user'!).
    fsm.upsertSession({ sessionId: 'worker-444e', agent: 'antigravity', status: 'working', ownerKind: 'user' });
    assert.equal(fsm.getPet('worker-444e').affiliation.ownerKind, 'user');

    fsm.upsertSession({
      sessionId: 'worker-444e',
      agent: 'antigravity',
      status: 'working',
      ownerKind: 'user', // intentionally degraded raw input — FSM MUST self-heal via bot: prefix!
      ownerId: BOT_XIAOJI_KEY,
      parentSessionId: BOT_XIAOJI_KEY,
    });
    const botWorkerAfter = fsm.getPet('worker-444e');
    assert.equal(botWorkerAfter.affiliation.ownerKind, 'bot', 'parentSessionId starting with bot: MUST upgrade ownerKind to bot');
    assert.equal(botWorkerAfter.affiliation.ownerBot, XIAOJI_ID, 'ownerBot must be extracted from bot:<id> prefix');
    assert.equal(botWorkerAfter.affiliation.parentSessionId, BOT_XIAOJI_KEY);

    // Non-bot session parent upgrade
    fsm.upsertSession({ sessionId: 'child-sess-1', agent: 'codex', status: 'working', ownerKind: 'user' });
    fsm.upsertSession({
      sessionId: 'child-sess-1',
      agent: 'codex',
      status: 'working',
      ownerKind: 'user',
      parentSessionId: 'structured-agent-session-parent-1',
    });
    const sessChildAfter = fsm.getPet('child-sess-1');
    assert.equal(sessChildAfter.affiliation.ownerKind, 'session', 'Non-bot parentSessionId MUST upgrade ownerKind to session');
    assert.equal(sessChildAfter.affiliation.parentSessionId, 'structured-agent-session-parent-1');
    fsm.dispose();
  }

  // Build minimal interactive DOM supporting Bot cards, Worktree/Session sub-rows, Top Tabs, and Canvas2D curve recording
  function createStage18CTestDom() {
    const listeners = new Map();
    const makeEl = (tag, rect = null) => {
      const attrs = new Map();
      const children = [];
      const style = {};
      const el = {
        tagName: String(tag).toUpperCase(),
        children,
        parentElement: null,
        style,
        textContent: '',
        _rect: rect ? { ...rect } : { x: 0, y: 0, width: 0, height: 0 },
        setAttribute(k, v) { attrs.set(String(k), String(v)); },
        getAttribute(k) { return attrs.has(String(k)) ? attrs.get(String(k)) : null; },
        hasAttribute(k) { return attrs.has(String(k)); },
        removeAttribute(k) { attrs.delete(String(k)); },
        appendChild(ch) {
          if (ch && ch.tagName === 'FRAGMENT') {
            for (const sub of [...(ch.children || [])]) {
              sub.parentElement = el;
              children.push(sub);
            }
            ch.children.length = 0;
            return ch;
          }
          ch.parentElement = el;
          children.push(ch);
          return ch;
        },
        replaceChildren(...nodes) {
          for (const c of children) c.parentElement = null;
          children.length = 0;
          for (const n of nodes) if (n) el.appendChild(n);
        },
        remove() {
          if (el.parentElement) {
            const idx = el.parentElement.children.indexOf(el);
            if (idx >= 0) el.parentElement.children.splice(idx, 1);
            el.parentElement = null;
          }
        },
        addEventListener() {},
        removeEventListener() {},
        getBoundingClientRect() {
          const r = el._rect;
          return { x: r.x, y: r.y, left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height, width: r.width, height: r.height };
        },
        matches(sel) {
          return matchesSimpleSelector(el, sel);
        },
        closest(sel) {
          let cur = el;
          while (cur) {
            if (matchesSimpleSelector(cur, sel)) return cur;
            cur = cur.parentElement;
          }
          return null;
        },
        querySelector(sel) { return queryAllFrom(el, sel)[0] || null; },
        querySelectorAll(sel) { return queryAllFrom(el, sel); },
      };
      return el;
    };

    function matchesSimpleSelector(el, rawSel) {
      const parts = String(rawSel || '').split(',').map((s) => s.trim()).filter(Boolean);
      for (const p of parts) {
        // Support single compound selector like [data-testid="sortable-tab"][data-tab-id="x"] or tag
        const tokens = p.match(/\[[^\]]+\]|[a-zA-Z0-9_-]+/g) || [];
        if (tokens.length === 0) continue;
        let ok = true;
        for (const tk of tokens) {
          if (tk.startsWith('[')) {
            const eq = tk.match(/^\[([^\]=]+)="([^"]*)"\]$/);
            const has = tk.match(/^\[([^\]]+)\]$/);
            if (eq) {
              if (el.getAttribute(eq[1]) !== eq[2]) { ok = false; break; }
            } else if (has) {
              if (!el.hasAttribute(has[1])) { ok = false; break; }
            }
          } else if (el.tagName !== tk.toUpperCase()) {
            ok = false; break;
          }
        }
        if (ok) return true;
      }
      return false;
    }

    function queryAllFrom(root, rawSel) {
      const out = [];
      const selectors = String(rawSel || '').split(',').map((s) => s.trim()).filter(Boolean);
      const walk = (node, fn) => {
        for (const ch of node.children || []) {
          fn(ch);
          walk(ch, fn);
        }
      };
      for (const sel of selectors) {
        const descParts = sel.split(/\s+/).filter(Boolean);
        if (descParts.length === 1) {
          walk(root, (n) => { if (matchesSimpleSelector(n, descParts[0]) && !out.includes(n)) out.push(n); });
        } else if (descParts.length === 2) {
          walk(root, (anc) => {
            if (!matchesSimpleSelector(anc, descParts[0])) return;
            walk(anc, (desc) => { if (matchesSimpleSelector(desc, descParts[1]) && !out.includes(desc)) out.push(desc); });
          });
        }
      }
      return out;
    }

    const drawnCurves = [];
    const drawnTexts = [];
    const body = makeEl('body', { x: 0, y: 0, width: 1600, height: 1000 });
    const leftCol = makeEl('div', { x: 0, y: 38, width: 260, height: 938 });
    leftCol.setAttribute('data-app-left-column', '1');
    const composer = makeEl('div', { x: 360, y: 770, width: 920, height: 128 });
    composer.setAttribute('data-composer', '1');
    const statusBar = makeEl('div', { x: 0, y: 976, width: 1600, height: 24 });
    statusBar.setAttribute('data-orca-status-bar', '1');
    body.appendChild(leftCol);
    body.appendChild(composer);
    body.appendChild(statusBar);

    const makeMockCtx = () => {
      let curMove = null;
      return {
        save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {},
        beginPath() {}, closePath() {}, arc() {}, fill() {}, stroke() {}, setLineDash() {}, setTransform() {},
        translate() {}, scale() {}, rotate() {}, rect() {}, clip() {}, drawImage() {},
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
        measureText(t) { return { width: String(t || '').length * 8 }; },
        moveTo(x, y) { curMove = { x, y }; },
        lineTo() {},
        quadraticCurveTo(cx, cy, ex, ey) {
          if (curMove) drawnCurves.push({ fromX: curMove.x, fromY: curMove.y, toX: ex, toY: ey });
        },
        fillText(t, x, y) { drawnTexts.push({ text: String(t || ''), x, y }); },
      };
    };

    const doc = {
      body,
      documentElement: { clientWidth: 1600, clientHeight: 1000, getAttribute: () => null },
      createDocumentFragment() { return makeEl('fragment'); },
      createTextNode(t) { const n = makeEl('#text'); n.textContent = String(t || ''); return n; },
      createElement(tag) {
        const el = makeEl(tag);
        if (String(tag).toLowerCase() === 'canvas') {
          let cached = null;
          el.width = 1600;
          el.height = 1000;
          el.getContext = () => (cached || (cached = makeMockCtx()));
        }
        return el;
      },
      querySelector(sel) {
        if (sel.includes('composer') || sel.includes('textarea')) return composer;
        if (sel.includes('status')) return statusBar;
        return body.querySelector(sel);
      },
      querySelectorAll(sel) {
        if (sel.includes('composer') || sel.includes('textarea')) return [composer];
        return body.querySelectorAll(sel);
      },
      addEventListener() {},
      removeEventListener() {},
    };

    const win = {
      innerWidth: 1600,
      innerHeight: 1000,
      devicePixelRatio: 1,
      document: doc,
      getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {},
      setTimeout: (fn) => 1,
      clearTimeout: () => {},
      addEventListener(k, fn) { listeners.set(k, fn); },
      removeEventListener(k) { listeners.delete(k); },
    };
    doc.defaultView = win;

    return { doc, win, body, leftCol, makeEl, drawnCurves, drawnTexts };
  }

  // --- 4B. Bot-Spawned Worker: ALL 3 Lines Simultaneously (Worker -> Bot Pet -> Sidebar Bot Card AND Worker -> Own Session Sub-Row + Top Tab) ---
  {
    const env = createStage18CTestDom();
    const botList = env.makeEl('div', { x: 0, y: 180, width: 260, height: 240 });
    botList.setAttribute('data-bot-sidebar-list', '1');
    const makeBotCard = (id, name, y) => {
      const ent = env.makeEl('div', { x: 4, y, width: 252, height: 44 });
      ent.setAttribute('data-bot-sidebar-entry', `local/${id}`);
      const card = env.makeEl('div', { x: 8, y, width: 244, height: 40 });
      card.setAttribute('data-worktree-card-surface', 'true');
      const title = env.makeEl('span', { x: 16, y: y + 10, width: 120, height: 20 });
      title.setAttribute('data-worktree-title-inline-rename', '1');
      title.textContent = name;
      card.appendChild(title);
      ent.appendChild(card);
      return ent;
    };
    botList.appendChild(makeBotCard(LAIN_ID, 'lain', 220));
    botList.appendChild(makeBotCard(XIAOJI_ID, '小叽', 347));
    env.leftCol.appendChild(botList);

    const wtSidebar = env.makeEl('div', { x: 0, y: 450, width: 260, height: 480 });
    wtSidebar.setAttribute('data-worktree-sidebar', '1');
    const wtOrca = env.makeEl('div', { x: 4, y: 500, width: 252, height: 96 });
    wtOrca.setAttribute('data-worktree-id', 'wt-orca-main');
    const wtOrcaCard = env.makeEl('div', { x: 8, y: 500, width: 244, height: 40 });
    wtOrcaCard.setAttribute('data-worktree-card-surface', 'true');
    const workerSessionSubRow = env.makeEl('div', { x: 18, y: 552, width: 230, height: 26 });
    workerSessionSubRow.setAttribute('data-session-id', 'worker-444e');
    workerSessionSubRow.textContent = 'Antigravity Worker';
    wtOrca.appendChild(wtOrcaCard);
    wtOrca.appendChild(workerSessionSubRow);
    wtSidebar.appendChild(wtOrca);
    env.leftCol.appendChild(wtSidebar);

    const workerTab = env.makeEl('div', { x: 480, y: 4, width: 170, height: 30 });
    workerTab.setAttribute('data-testid', 'sortable-tab');
    workerTab.setAttribute('data-tab-id', 'tab-worker-444e');
    env.body.appendChild(workerTab);

    // Verify Bug 2 directly at bridge level: Bot worker resolves strictly to its OWN session sub-row (y=552), NEVER Bot card (y=347)!
    const wAnch = bridgeMod.resolveHighlightAnchorsForConversation(
      {
        isResident: false,
        sessionId: 'worker-444e',
        worktreeId: 'wt-orca-main',
        tabId: 'tab-worker-444e',
        surfaceKind: 'structured',
        affiliation: { ownerKind: 'bot', ownerBotId: XIAOJI_ID, ownerName: '小叽', parentSessionId: BOT_XIAOJI_KEY },
      },
      env.doc,
      env.win
    );
    assert.ok(wAnch.sidebar && wAnch.sidebar.top === 552, `Bot worker must resolve own sidebar to exact session sub-row y=552, got ${JSON.stringify(wAnch.sidebar)}`);
    assert.ok(wAnch.tab && wAnch.tab.left === 480, 'Bot worker must resolve own top tab');

    const host = env.makeEl('div', { x: 0, y: 0, width: 1600, height: 1000 });
    env.body.appendChild(host);
    const stage = stageMod.mountOrcaEcosystemStage({
      host,
      document: env.doc,
      window: env.win,
      terrainPhysics: terrainMod,
      lifecycleMod,
      behaviorDirectorMod: directorMod,
      comicBubblesMod: bubblesMod,
      modelInsigniaMod: insigniaMod,
      bridgeMod,
      enableLiveBridge: false,
      autoStart: false,
      theme: 'obsidian-dark',
    });

    // Even when raw worker session descriptor omits ownerKind and only sets parentSessionId: "bot:<id>", Bug 1 fix MUST resolve it!
    stage.setSyntheticSessions([
      {
        sessionId: BOT_XIAOJI_KEY,
        agent: 'antigravity',
        species: 'cat',
        model: 'gemini-3.1-pro',
        status: 'working',
        isResident: true,
        botId: XIAOJI_ID,
        botName: '小叽',
        projectName: '小叽',
        ownerKind: 'bot-resident',
      },
      {
        sessionId: 'worker-444e',
        agent: 'codex',
        species: 'dragon',
        model: 'gpt-5.4',
        status: 'working',
        worktreeId: 'wt-orca-main',
        tabId: 'tab-worker-444e',
        parentSessionId: BOT_XIAOJI_KEY,
        ownerId: BOT_XIAOJI_KEY,
        ownerName: '小叽',
      },
    ], { skipSpawn: true, rebuildTerrain: false });

    const compY = stage.getTerrain().floors.find((f) => f.role === 'composer').y1;
    const compId = stage.getTerrain().floors.find((f) => f.role === 'composer').id;
    stage.controller.stagePetForVerification(BOT_XIAOJI_KEY, { x: 600, y: compY, surfaceId: compId, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });
    stage.controller.stagePetForVerification('worker-444e', { x: 940, y: compY, surfaceId: compId, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });

    assert.equal(stage.controller.getPet('worker-444e').affiliation.ownerKind, 'bot', 'Worker with parentSessionId=bot:<id> must resolve ownerKind=bot');

    env.drawnCurves.length = 0;
    env.drawnTexts.length = 0;
    stage.setHoverPet('worker-444e');
    const m = stage.getMetrics();
    assert.equal(m.twoHopBotChain, true);
    assert.equal(m.parentRelayChain, true);
    assert.equal(m.sidebarBeamOriginPetId, BOT_XIAOJI_KEY);
    assert.equal(m.workerDirectSessionAnchors.sidebar, true);
    assert.equal(m.workerDirectSessionAnchors.tab, true);

    const botCardY = 347 + 20; // 367
    const workerRowY = 552 + 13; // 565
    const hasHop1 = env.drawnCurves.some((c) => (Math.abs(c.fromX - 600) < 6 && Math.abs(c.toX - 940) < 6) || (Math.abs(c.fromX - 940) < 6 && Math.abs(c.toX - 600) < 6));
    const hasHop2 = env.drawnCurves.some((c) => Math.abs(c.fromX - 600) < 6 && Math.abs(c.toX - 252) < 6 && Math.abs(c.toY - botCardY) < 4);
    const hasBranch2 = env.drawnCurves.some((c) => Math.abs(c.fromX - 940) < 6 && Math.abs(c.toX - 248) < 6 && Math.abs(c.toY - workerRowY) < 4);
    assert.equal(hasHop1, true, `Bot worker must draw Branch 1 Hop 1 (Worker 940 <-> Bot 小叽 600), curves=${JSON.stringify(env.drawnCurves)}`);
    assert.equal(hasHop2, true, `Bot worker must draw Branch 1 Hop 2 (Bot 小叽 600 -> 小叽 Bot Card 367), curves=${JSON.stringify(env.drawnCurves)}`);
    assert.equal(hasBranch2, true, `Bot worker must draw Branch 2 Direct Session (Worker 940 -> Own session sub-row 565), curves=${JSON.stringify(env.drawnCurves)}`);
    assert.ok(env.drawnTexts.some((t) => t.text.includes('小叽')), 'Hop 1 midpoint pill must label parent Bot 小叽');

    stage.setHoverPet(null);
    stage.dispose();
  }

  // --- 4C. Session-Spawned Child Worker: ALL 3 Lines Simultaneously (Child -> Parent Session Pet -> Parent Sidebar/Tab AND Child -> Own Sidebar/Tab) ---
  {
    const env = createStage18CTestDom();
    const wtSidebar = env.makeEl('div', { x: 0, y: 420, width: 260, height: 480 });
    wtSidebar.setAttribute('data-worktree-sidebar', '1');
    const makeWt = (id, y) => {
      const wt = env.makeEl('div', { x: 4, y, width: 252, height: 44 });
      wt.setAttribute('data-worktree-id', id);
      const card = env.makeEl('div', { x: 8, y, width: 244, height: 40 });
      card.setAttribute('data-worktree-card-surface', 'true');
      wt.appendChild(card);
      return wt;
    };
    wtSidebar.appendChild(makeWt('wt-parent-sess', 480));
    wtSidebar.appendChild(makeWt('wt-child-worker', 590));
    env.leftCol.appendChild(wtSidebar);

    const parentTab = env.makeEl('div', { x: 340, y: 4, width: 150, height: 30 });
    parentTab.setAttribute('data-testid', 'sortable-tab');
    parentTab.setAttribute('data-tab-id', 'tab-parent-sess');
    const childTab = env.makeEl('div', { x: 510, y: 4, width: 150, height: 30 });
    childTab.setAttribute('data-testid', 'sortable-tab');
    childTab.setAttribute('data-tab-id', 'tab-child-worker');
    env.body.appendChild(parentTab);
    env.body.appendChild(childTab);

    const host = env.makeEl('div', { x: 0, y: 0, width: 1600, height: 1000 });
    env.body.appendChild(host);
    const stage = stageMod.mountOrcaEcosystemStage({
      host,
      document: env.doc,
      window: env.win,
      terrainPhysics: terrainMod,
      lifecycleMod,
      behaviorDirectorMod: directorMod,
      comicBubblesMod: bubblesMod,
      modelInsigniaMod: insigniaMod,
      bridgeMod,
      enableLiveBridge: false,
      autoStart: false,
      theme: 'obsidian-dark',
    });

    stage.setSyntheticSessions([
      {
        sessionId: 'structured-agent-session-parent',
        agent: 'claude',
        species: 'clawd',
        model: 'claude-opus-4.6',
        status: 'working',
        sessionName: 'Coordinator',
        worktreeId: 'wt-parent-sess',
        tabId: 'tab-parent-sess',
        ownerKind: 'user',
      },
      {
        sessionId: 'structured-agent-session-child',
        agent: 'codex',
        species: 'dragon',
        model: 'gpt-5.4',
        status: 'working',
        sessionName: 'SubWorker',
        worktreeId: 'wt-child-worker',
        tabId: 'tab-child-worker',
        parentSessionId: 'structured-agent-session-parent',
      },
    ], { skipSpawn: true, rebuildTerrain: false });

    const compY = stage.getTerrain().floors.find((f) => f.role === 'composer').y1;
    const compId = stage.getTerrain().floors.find((f) => f.role === 'composer').id;
    stage.controller.stagePetForVerification('structured-agent-session-parent', { x: 610, y: compY, surfaceId: compId, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });
    stage.controller.stagePetForVerification('structured-agent-session-child', { x: 930, y: compY, surfaceId: compId, surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', route: null });

    assert.equal(stage.controller.getPet('structured-agent-session-child').affiliation.ownerKind, 'session');

    env.drawnCurves.length = 0;
    env.drawnTexts.length = 0;
    stage.setHoverPet('structured-agent-session-child');
    const m = stage.getMetrics();
    assert.equal(m.parentRelayChain, true, 'Session-spawned child hover must activate parentRelayChain');
    assert.equal(m.twoHopBotChain, false, 'Non-bot session parent must set twoHopBotChain: false');
    assert.equal(m.lastHoverBeamMeta.parentRelayPetId, 'structured-agent-session-parent');
    assert.equal(m.lastHoverBeamMeta.parentRelayIsBot, false);
    assert.equal(m.lastHoverBeamMeta.parentRelayAnchors.sidebar, true);
    assert.equal(m.lastHoverBeamMeta.parentRelayAnchors.tab, true);
    assert.equal(m.workerDirectSessionAnchors.sidebar, true);
    assert.equal(m.workerDirectSessionAnchors.tab, true);

    const parentCardY = 480 + 20; // 500
    const childCardY = 590 + 20; // 610
    const hasHop1 = env.drawnCurves.some((c) => (Math.abs(c.fromX - 610) < 6 && Math.abs(c.toX - 930) < 6) || (Math.abs(c.fromX - 930) < 6 && Math.abs(c.toX - 610) < 6));
    const hasHop2ParentSidebar = env.drawnCurves.some((c) => Math.abs(c.fromX - 610) < 6 && Math.abs(c.toX - 252) < 6 && Math.abs(c.toY - parentCardY) < 4);
    const hasBranch2ChildSidebar = env.drawnCurves.some((c) => Math.abs(c.fromX - 930) < 6 && Math.abs(c.toX - 252) < 6 && Math.abs(c.toY - childCardY) < 4);
    assert.equal(hasHop1, true, `Session child must draw Branch 1 Hop 1 (Child 930 <-> Parent 610), curves=${JSON.stringify(env.drawnCurves)}`);
    assert.equal(hasHop2ParentSidebar, true, `Session child must draw Branch 1 Hop 2 (Parent 610 -> Parent sidebar 500), curves=${JSON.stringify(env.drawnCurves)}`);
    assert.equal(hasBranch2ChildSidebar, true, `Session child must draw Branch 2 Direct Session (Child 930 -> Own sidebar 610), curves=${JSON.stringify(env.drawnCurves)}`);
    assert.ok(env.drawnTexts.some((t) => t.text.includes('Coordinator')), 'Hop 1 midpoint pill must label parent session');

    stage.setHoverPet(null);
    stage.dispose();
  }
});
