// Gate 4: Full-Window UI Terrain Physics Engine, Species Behaviors, Affiliation Flocking AI & 7-Stage Lifecycle FSM
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const terrainMod = require(path.join(ROOT, 'src', 'runtime', 'orca-terrain-physics.js'));
const lifecycleMod = require(path.join(ROOT, 'src', 'runtime', 'orca-lifecycle-fsm.js'));
const dualRig = require(path.join(ROOT, 'vendor', 'dual-mascot-rig.js'));
const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));

// Lightweight mock Orca v1.4.287 DOM builder (zero deps)
function createMockOrcaDoc(opts = {}) {
  const vw = opts.width ?? 1600;
  const vh = opts.height ?? 1000;
  const leftCollapsed = Boolean(opts.leftCollapsed);
  const includeModal = Boolean(opts.includeModal);
  const includeRightSidebar = opts.includeRightSidebar !== false;
  const includeSplitDividers = opts.includeSplitDividers !== false;

  const makeEl = (tag, { attrs = {}, className = '', text = '', rect = null } = {}) => {
    const attrMap = new Map(Object.entries(attrs));
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      className,
      textContent: text,
      parentNode: null,
      children,
      _rect: rect,
      getAttribute(k) {
        if (k === 'class') return this.className;
        return attrMap.has(k) ? String(attrMap.get(k)) : null;
      },
      hasAttribute(k) {
        if (k === 'class') return Boolean(this.className);
        return attrMap.has(k);
      },
      setAttribute(k, v) {
        if (k === 'class') this.className = String(v);
        else attrMap.set(k, String(v));
      },
      appendChild(child) {
        child.parentNode = this;
        children.push(child);
        return child;
      },
      getBoundingClientRect() {
        if (!this._rect) return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
        const { x, y, width, height } = this._rect;
        return { x, y, left: x, top: y, width, height, right: x + width, bottom: y + height };
      },
      matchesSingle(sel) {
        let rest = sel.trim();
        if (!rest) return false;
        // Handle descendant selector "A B"
        if (/\s+/.test(rest)) {
          const parts = rest.split(/\s+/);
          const leaf = parts[parts.length - 1];
          if (!this.matchesSingle(leaf)) return false;
          let anc = this.parentNode;
          const parentSel = parts.slice(0, -1).join(' ');
          while (anc) {
            if (anc.matchesSingle && anc.matchesSingle(parentSel)) return true;
            anc = anc.parentNode;
          }
          return false;
        }
        const tagM = /^([a-z][a-z0-9-]*)/i.exec(rest);
        if (tagM) {
          if (this.tagName !== tagM[1].toUpperCase()) return false;
          rest = rest.slice(tagM[0].length);
        }
        const attrRe = /\[([^=\]*~]+)(?:(\*?=)"([^"]*)")?\]/g;
        let am;
        while ((am = attrRe.exec(rest))) {
          const k = am[1];
          const op = am[2];
          const val = am[3];
          if (!this.hasAttribute(k)) return false;
          if (op === '=' && this.getAttribute(k) !== val) return false;
          if (op === '*=' && !String(this.getAttribute(k) || '').includes(val)) return false;
        }
        rest = rest.replace(attrRe, '');
        const clsRe = /\.([A-Za-z0-9_-]+)/g;
        const classes = String(this.className || '').split(/\s+/).filter(Boolean);
        let cm;
        while ((cm = clsRe.exec(rest))) {
          if (!classes.includes(cm[1])) return false;
        }
        return true;
      },
      querySelectorAll(selector) {
        const parts = String(selector || '').split(',').map((s) => s.trim()).filter(Boolean);
        const out = [];
        const walk = (node) => {
          for (const child of node.children) {
            if (parts.some((p) => child.matchesSingle(p))) out.push(child);
            walk(child);
          }
        };
        walk(this);
        return out;
      },
      querySelector(selector) {
        return this.querySelectorAll(selector)[0] || null;
      },
    };
    return el;
  };

  const rootEl = makeEl('div', { attrs: { id: 'root' }, rect: { x: 0, y: 0, width: vw, height: vh } });

  // Top tab bar (y = 0..38)
  const tabBar = makeEl('div', {
    className: 'bg-tab-bar',
    rect: { x: leftCollapsed ? 0 : 260, y: 0, width: leftCollapsed ? vw : vw - 260, height: 38 },
  });
  tabBar.appendChild(
    makeEl('div', {
      attrs: { role: 'tab', 'data-project-key': 'proj-alpha', 'data-tab-id': 'tab-alpha', 'aria-selected': 'true' },
      className: 'tab-active',
      text: 'proj-alpha',
      rect: { x: leftCollapsed ? 120 : 300, y: 4, width: 160, height: 34 },
    })
  );
  tabBar.appendChild(
    makeEl('div', {
      attrs: { role: 'tab', 'data-project-key': 'proj-beta', 'data-tab-id': 'tab-beta', 'aria-selected': 'false' },
      text: 'proj-beta',
      rect: { x: leftCollapsed ? 300 : 480, y: 4, width: 160, height: 34 },
    })
  );
  rootEl.appendChild(tabBar);

  // Left sidebar (x = 0..260, y = 0..976)
  if (!leftCollapsed) {
    const leftCol = makeEl('aside', {
      attrs: { 'data-app-left-column': '1', 'data-worktree-sidebar-container': '1' },
      className: 'bg-worktree-sidebar',
      rect: { x: 0, y: 0, width: 260, height: vh - 24 },
    });
    leftCol.appendChild(
      makeEl('div', {
        attrs: { 'data-project-key': 'proj-alpha', 'data-worktree-id': 'wt-alpha', role: 'treeitem' },
        text: 'proj-alpha',
        rect: { x: 8, y: 204, width: 244, height: 32 },
      })
    );
    leftCol.appendChild(
      makeEl('div', {
        attrs: { 'data-project-key': 'proj-beta', 'data-worktree-id': 'wt-beta', role: 'treeitem' },
        text: 'proj-beta',
        rect: { x: 8, y: 344, width: 244, height: 32 },
      })
    );
    leftCol.appendChild(
      makeEl('div', {
        attrs: { 'data-project-key': 'proj-gamma', 'data-worktree-id': 'wt-gamma', role: 'treeitem' },
        text: 'proj-gamma',
        rect: { x: 8, y: 524, width: 244, height: 32 },
      })
    );
    rootEl.appendChild(leftCol);
  }

  // Right sidebar (x = 1320..1600, y = 38..976)
  if (includeRightSidebar) {
    rootEl.appendChild(
      makeEl('aside', {
        attrs: { 'data-right-sidebar-panel': '1' },
        className: 'bg-sidebar',
        rect: { x: vw - 280, y: 38, width: 280, height: vh - 62 },
      })
    );
  }

  // Split dividers (horizontal & vertical)
  if (includeSplitDividers) {
    rootEl.appendChild(
      makeEl('div', {
        attrs: { role: 'separator', 'aria-orientation': 'horizontal', 'data-split-divider': 'horizontal' },
        rect: { x: leftCollapsed ? 0 : 260, y: 480, width: (includeRightSidebar ? vw - 280 : vw) - (leftCollapsed ? 0 : 260), height: 4 },
      })
    );
    rootEl.appendChild(
      makeEl('div', {
        attrs: { role: 'separator', 'aria-orientation': 'vertical', 'data-split-divider': 'vertical' },
        rect: { x: 820, y: 38, width: 4, height: 442 },
      })
    );
  }

  // Chat composer dock + send button (y = 850..940, x = 420..1240)
  const composerDock = makeEl('div', {
    attrs: { 'data-native-chat-dock': '1' },
    className: 'bg-chat-composer-surface',
    rect: { x: 420, y: 850, width: 820, height: 90 },
  });
  const sendBtn = makeEl('button', {
    attrs: { type: 'submit', 'data-send-button': '1', 'aria-label': 'Send message' },
    text: 'Send',
    rect: { x: 1188, y: 856, width: 36, height: 32 },
  });
  composerDock.appendChild(sendBtn);
  rootEl.appendChild(composerDock);

  // Bottom status bar (y = 976..1000)
  rootEl.appendChild(
    makeEl('footer', {
      attrs: { 'data-orca-status-bar': '1' },
      rect: { x: 0, y: vh - 24, width: vw, height: 24 },
    })
  );

  // Optional open modal dialog right in the center
  if (includeModal) {
    rootEl.appendChild(
      makeEl('div', {
        attrs: { role: 'dialog' },
        rect: { x: 560, y: 320, width: 440, height: 280 },
      })
    );
  }

  return {
    documentElement: { clientWidth: vw, clientHeight: vh },
    defaultView: { innerWidth: vw, innerHeight: vh, devicePixelRatio: 1.6 },
    activeElement: null,
    querySelectorAll: (sel) => rootEl.querySelectorAll(sel),
    querySelector: (sel) => rootEl.querySelector(sel),
  };
}

test('Gate 4.1: Exact 5 Agent->Species fixed mapping & Node/Browser dual-target globals', () => {
  assert.equal(terrainMod.AGENT_TO_SPECIES.codex, 'dragon');
  assert.equal(terrainMod.AGENT_TO_SPECIES.antigravity, 'cat');
  assert.equal(terrainMod.AGENT_TO_SPECIES.agy, 'cat');
  assert.equal(terrainMod.AGENT_TO_SPECIES.pi, 'pi');
  assert.equal(terrainMod.AGENT_TO_SPECIES.claude, 'clawd');
  assert.equal(terrainMod.AGENT_TO_SPECIES.dsh, 'whale');

  assert.equal(terrainMod.resolveAgentSpecies('codex'), 'dragon');
  assert.equal(terrainMod.resolveAgentSpecies('antigravity'), 'cat');
  assert.equal(terrainMod.resolveAgentSpecies('agy'), 'cat');
  assert.equal(terrainMod.resolveAgentSpecies('pi'), 'pi');
  assert.equal(terrainMod.resolveAgentSpecies('claude'), 'clawd');
  assert.equal(terrainMod.resolveAgentSpecies('dsh'), 'whale');

  // Verify browser/Electron global registration when CommonJS globals are masked (matching orca-companion-bundle.cjs)
  const terrainCode = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-terrain-physics.js'), 'utf8');
  const lifecycleCode = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-lifecycle-fsm.js'), 'utf8');
  const sandbox = { window: {}, globalThis: null, Math, Number, String, Boolean, Array, Object, Map, Set, Float64Array, Int32Array, Uint8Array, RegExp, Error };
  sandbox.globalThis = sandbox.window;
  vm.runInNewContext(`(function(module, exports, require){\n${terrainCode}\n})(undefined, undefined, undefined);`, sandbox);
  vm.runInNewContext(`(function(module, exports, require){\n${lifecycleCode}\n})(undefined, undefined, undefined);`, sandbox);

  assert.ok(sandbox.window.__ORCA_PRISM_TERRAIN__, 'window.__ORCA_PRISM_TERRAIN__ must register in browser eval');
  assert.ok(sandbox.window.__ORCA_PRISM_LIFECYCLE__, 'window.__ORCA_PRISM_LIFECYCLE__ must register in browser eval');
  assert.equal(sandbox.window.__ORCA_PRISM_TERRAIN__.AGENT_TO_SPECIES.codex, 'dragon');

  // Smoke-test browser-side controller creation without require()
  const ctrl = sandbox.window.__ORCA_PRISM_LIFECYCLE__.createEcosystemController({ seed: 7 });
  ctrl.upsertSession({ sessionId: 'b1', agent: 'codex', status: 'working', projectKey: 'proj-alpha' });
  assert.equal(ctrl.getPet('b1').species, 'dragon');
  ctrl.dispose();
});

test('Gate 4.2: Species-distinct physics profiles & real kinematic behaviors (dragon, cat, pi, clawd, whale)', () => {
  const P = terrainMod.SPECIES_PHYSICS;

  // Verify exact required species parameter specs
  assert.equal(P.dragon.speed, 22);
  assert.deepEqual([...P.dragon.speedRange], [18, 26]);
  assert.equal(P.dragon.floorWeight, 0.92);
  assert.equal(P.dragon.wallClimbWeight, 0.08);
  assert.equal(P.dragon.climbSpeed, 12);
  assert.equal(P.dragon.canJump, false);
  assert.equal(P.dragon.canFly, false);

  assert.equal(P.cat.speed, 54);
  assert.deepEqual([...P.cat.speedRange], [44, 64]);
  assert.equal(P.cat.canJump, true);
  assert.equal(P.cat.jumpMaxSpan, 240);
  assert.equal(P.cat.jumpVelocity, -240);
  assert.equal(P.cat.gravity, 520);
  assert.equal(P.cat.wallClimbWeight, 0.55);
  assert.equal(P.cat.climbSpeed, 42);

  assert.equal(P.pi.speed, 92);
  assert.deepEqual([...P.pi.speedRange], [75, 115]);
  assert.equal(P.pi.canFly, true);
  assert.equal(P.pi.wallClimbWeight, 0);

  assert.equal(P.clawd.speed, 40);
  assert.deepEqual([...P.clawd.speedRange], [34, 48]);
  assert.equal(P.clawd.alwaysFaceViewer, true);
  assert.equal(P.clawd.sidewaysWalk, true);
  assert.equal(P.clawd.wallClimbWeight, 0.80);
  assert.equal(P.clawd.climbSpeed, 38);
  assert.equal(P.clawd.jumpMaxSpan, 75);

  assert.equal(P.whale.speed, 27);
  assert.deepEqual([...P.whale.speedRange], [22, 32]);
  assert.equal(P.whale.wallClimbWeight, 0);
  assert.equal(P.whale.jumpMaxSpan, 90);

  const doc = createMockOrcaDoc({ includeModal: true });
  const terrain = terrainMod.extractOrcaTerrain(doc);

  // 1) Cat executes a genuine parabolic jump across the 168px gap from composer left edge (428, 850) -> left sidebar wall (260, 850)
  const catRoute = terrainMod.computeTerrainRoute(
    terrain,
    { x: 520, y: 850, surfaceId: 'floor:composer-0' },
    { x: 260, y: 600, surfaceId: 'wall:left-sidebar' },
    'cat',
    { mode: 'roam' }
  );
  assert.equal(catRoute.reachable, true);
  const catJumpWp = catRoute.waypoints.find((w) => w.edgeType === 'jump');
  assert.ok(catJumpWp, 'Cat must use parabolic jump across 168px composer->left-sidebar gap (<=240px)');
  assert.ok(catJumpWp.jumpMeta.span <= 240 && catJumpWp.jumpMeta.peakHeight > 20, 'Cat jump must have true upward parabolic arc');
  assert.ok(catRoute.waypoints.some((w) => w.edgeType === 'climb'), 'Cat must also climb vertical wall');

  // Step cat through jump and verify y actually rises above launch y=850 before descending!
  const catMover = { x: 520, y: 850, vx: 0, vy: 0, waypointIdx: 0, segElapsed: 0, cruiseSpeed: 54, animTime: 0 };
  let minJumpY = Infinity;
  let sawJumpArc = false;
  for (let i = 0; i < 300; i += 1) {
    const res = terrainMod.advanceAlongRoute(catMover, catRoute, 0.04, 'cat', { terrain });
    if (res.inJumpArc) {
      sawJumpArc = true;
      minJumpY = Math.min(minJumpY, catMover.y);
    }
    if (res.arrived) break;
  }
  assert.equal(sawJumpArc, true, 'Cat must enter parabolic inJumpArc state');
  assert.ok(minJumpY < 835, `Cat parabolic apex must rise above launch ledge (850), got minY=${minJumpY.toFixed(1)}`);

  // 2) Dragon NEVER generates any jump edges and stays strictly on floors during roaming
  const dragonRoute = terrainMod.computeTerrainRoute(
    terrain,
    { x: 520, y: 850, surfaceId: 'floor:composer-0' },
    { x: 260, y: 600, surfaceId: 'wall:left-sidebar' },
    'dragon',
    { mode: 'homing' }
  );
  assert.equal(dragonRoute.reachable, true);
  assert.equal(dragonRoute.waypoints.some((w) => w.edgeType === 'jump'), false, 'Dragon must NEVER jump');

  // 3) Pi flies in smooth 360-degree curved Bezier path avoiding open modal dialog (x: 560..1000, y: 320..600)
  const piRoute = terrainMod.computeTerrainRoute(
    terrain,
    { x: 380, y: 460 },
    { x: 1180, y: 460 },
    'pi',
    { mode: 'roam' }
  );
  assert.equal(piRoute.isAerial, true);
  assert.ok(piRoute.waypoints.length >= 6, 'Pi aerial Bezier must generate smooth curved waypoints');
  const modalRect = terrain.exclusions.find((e) => e.kind === 'modal').rect;
  const piMid = piRoute.waypoints[Math.floor(piRoute.waypoints.length / 2)];
  const midInsideModal =
    piMid.x > modalRect.x && piMid.x < modalRect.x + modalRect.width &&
    piMid.y > modalRect.y && piMid.y < modalRect.y + modalRect.height;
  assert.equal(midInsideModal, false, `Pi Bezier flight must curve around open modal, got mid=(${piMid.x.toFixed(1)}, ${piMid.y.toFixed(1)})`);

  // 4) Compare roaming behavior across all 5 species in live FSM over 75s
  const cleanTerrain = terrainMod.extractOrcaTerrain(createMockOrcaDoc({ includeModal: false }));
  const fsm = lifecycleMod.createEcosystemController({
    terrain: cleanTerrain,
    seed: 2026,
    config: { roamPhaseEndSec: 500, homingFullSec: 600 },
  });

  const speciesAgents = [
    ['s-dragon', 'codex'],
    ['s-cat', 'antigravity'],
    ['s-pi', 'pi'],
    ['s-clawd', 'claude'],
    ['s-whale', 'dsh'],
  ];
  for (const [id, agent] of speciesAgents) {
    fsm.upsertSession({ sessionId: id, agent, status: 'roaming', projectKey: 'proj-alpha' });
  }
  fsm.step(0.75); // Finish 0.65s spawn

  // Place dragon & whale on bottom floor to observe pure roaming preferences cleanly
  const counts = {
    dragon: { floor: 0, wall: 0, air: 0, dist: 0, last: null },
    cat: { floor: 0, wall: 0, air: 0, dist: 0, last: null },
    pi: { floor: 0, wall: 0, air: 0, dist: 0, last: null, perchedRest: 0 },
    clawd: { floor: 0, wall: 0, air: 0, dist: 0, last: null, alwaysFront: true, sideways: true },
    whale: { floor: 0, wall: 0, air: 0, dist: 0, last: null },
  };

  for (let i = 0; i < 750; i += 1) {
    fsm.step(0.1);
    for (const [id] of speciesAgents) {
      const p = fsm.getPet(id);
      const c = counts[p.species];
      if (c.last) c.dist += Math.hypot(p.x - c.last.x, p.y - c.last.y);
      c.last = { x: p.x, y: p.y };
      if (p.stage === 'post_review_roaming') {
        c[p.surfaceKind] = (c[p.surfaceKind] || 0) + 1;
      }
      if (p.species === 'clawd') {
        if (p.facing !== 'front') c.alwaysFront = false;
        if (!p.sidewaysWalk) c.sideways = false;
      }
      if (p.species === 'pi' && p.stage === 'post_review_resting' && p.surfaceKind === 'floor') {
        c.perchedRest += 1;
      }
    }
  }

  assert.equal(counts.clawd.alwaysFront, true, 'Clawd must ALWAYS face viewer (facing === "front")');
  assert.equal(counts.clawd.sideways, true, 'Clawd must always report sidewaysWalk === true');
  assert.ok(counts.clawd.wall > counts.dragon.wall, `Clawd wall roaming (${counts.clawd.wall}) must exceed Dragon (${counts.dragon.wall})`);
  assert.ok(counts.clawd.wall >= 50, `Clawd master climber must spend substantial roam time on vertical walls, got ${counts.clawd.wall}`);
  assert.equal(counts.whale.wall, 0, 'Whale must NEVER climb vertical walls during roaming');
  assert.ok(counts.pi.air > 200, `Pi must spend roaming time in 360-degree air flight, got ${counts.pi.air}`);
  assert.ok(counts.pi.perchedRest > 0, 'Pi must perch softly on horizontal ledge when resting');
  assert.ok(counts.pi.dist > counts.cat.dist * 0.9 && counts.cat.dist > counts.dragon.dist,
    `Speed hierarchy violated: pi=${counts.pi.dist.toFixed(0)}, cat=${counts.cat.dist.toFixed(0)}, dragon=${counts.dragon.dist.toFixed(0)}`);

  // Verify every emitted pose renders valid non-empty layers/grid in the REAL verbatim vendor rigs!
  const validPiPoses = new Set([...(piRig.ALL_POSE_KEYS || []), ...(piRig.IDLE_POSE_KEYS || [])]);
  for (const [id] of speciesAgents) {
    const p = fsm.getPet(id);
    if (p.species === 'pi') {
      assert.ok(validPiPoses.has(p.pose) || p.pose.startsWith('idle'), `Pi emitted unknown rig pose "${p.pose}"`);
      const piRes = piRig.resolvePose(p.pose, 0, p.sym ? { sym: p.sym } : {});
      assert.ok(piRes && Array.isArray(piRes.grid) && piRes.grid.length === 32, 'Pi rig must render 32x32 grid');
    } else {
      const layers = dualRig.mascotArt.buildClipLayers(p.species, p.pose, 0, p.sym ? { sym: p.sym } : {});
      assert.ok(Array.isArray(layers) && layers.length > 0, `${p.species} pose "${p.pose}" must produce non-empty dual-rig layers`);
    }
  }
  fsm.dispose();
});

test('Gate 4.3: UI terrain extraction, left-sidebar collapse portal fallback & automatic 40px pointer sidestep', () => {
  // Open left sidebar DOM
  const docOpen = createMockOrcaDoc({ leftCollapsed: false, includeModal: true });
  const tOpen = terrainMod.extractOrcaTerrain(docOpen);

  assert.equal(tOpen.leftSidebarCollapsed, false);
  assert.ok(tOpen.floors.some((f) => f.role === 'statusBar'));
  assert.ok(tOpen.floors.some((f) => f.role === 'composer'));
  assert.ok(tOpen.floors.some((f) => f.role === 'tabBar'));
  assert.ok(tOpen.floors.some((f) => f.role === 'splitDivider'));
  assert.ok(tOpen.walls.some((w) => w.role === 'leftSidebar' && w.side === 'left'));
  assert.ok(tOpen.walls.some((w) => w.role === 'rightSidebar' && w.side === 'right'));
  assert.ok(tOpen.walls.some((w) => w.role === 'splitDivider'));
  assert.ok(tOpen.exclusions.some((e) => e.kind === 'modal'));
  assert.ok(tOpen.exclusions.some((e) => e.kind === 'button'));

  const alphaPortal = terrainMod.resolveHomePortal(tOpen, 'proj-alpha');
  assert.equal(alphaPortal.edge, 'left');
  assert.equal(alphaPortal.x, 260);
  assert.equal(alphaPortal.y, 220);

  // Collapsed left sidebar -> top tab fallback
  const docCollapsed = createMockOrcaDoc({ leftCollapsed: true });
  const tCollapsed = terrainMod.extractOrcaTerrain(docCollapsed);
  assert.equal(tCollapsed.leftSidebarCollapsed, true);
  const alphaCollapsedPortal = terrainMod.resolveHomePortal(tCollapsed, 'proj-alpha');
  assert.equal(alphaCollapsedPortal.edge, 'top');
  assert.equal(alphaCollapsedPortal.y, 38);

  // Ultimate fallback when document is null
  const tFallback = terrainMod.extractOrcaTerrain(null, { width: 1280, height: 800 });
  assert.equal(tFallback.leftSidebarCollapsed, true);
  const fbPortal = terrainMod.resolveHomePortal(tFallback, 'unknown-project');
  assert.equal(fbPortal.edge, 'left');
  assert.ok(fbPortal.x <= 4);

  // Automatic 40px pointer sidestep when overlapping composer Send button (rect x: 1188..1224, y: 856..888)
  const composerFloor = tOpen.floors.find((f) => f.role === 'composer');
  const sidestep = terrainMod.computePointerSidestep(
    { x: 1200, y: 850 },
    { x: 1205, y: 868 },
    tOpen.exclusions,
    { surface: composerFloor, viewport: tOpen.viewport }
  );
  assert.equal(sidestep.shouldSidestep, true, 'Must trigger sidestep when pointer approaches overlapped button');
  assert.ok(sidestep.distance >= 40, `Sidestep must move pet at least 40px, got ${sidestep.distance.toFixed(1)}px`);
  assert.equal(sidestep.reason, 'button');
});

test('Gate 4.4: Connected graph pathfinder routes ALL 5 species from bottom-right composer to left-sidebar portal WITHOUT teleporting', () => {
  const terrain = terrainMod.extractOrcaTerrain(createMockOrcaDoc({ leftCollapsed: false }));
  const portal = terrainMod.resolveHomePortal(terrain, 'proj-alpha'); // (260, 220) on left sidebar wall
  const startPt = { x: 1150, y: 850, surfaceId: 'floor:composer-0' };

  for (const species of terrainMod.SPECIES_LIST) {
    const route = terrainMod.computeTerrainRoute(terrain, startPt, { x: portal.x, y: portal.y }, species, { mode: 'homing' });
    assert.equal(route.reachable, true, `${species} must have a reachable route from composer to left-sidebar portal`);
    assert.ok(route.waypoints.length >= 3, `${species} route must contain real multi-segment waypoints`);

    if (species !== 'pi') {
      assert.equal(route.isAerial, false);
      assert.ok(
        route.waypoints.some((w) => w.surfaceKind === 'floor') && route.waypoints.some((w) => w.surfaceKind === 'wall'),
        `${species} terrestrial homing must traverse BOTH horizontal ledges and vertical wall`
      );
    }

    // Step along entire route at 50ms intervals and verify ZERO teleportation!
    const prof = terrainMod.SPECIES_PHYSICS[species];
    const mover = { x: startPt.x, y: startPt.y, vx: 0, vy: 0, waypointIdx: 0, segElapsed: 0, cruiseSpeed: prof.speed, animTime: 0 };
    const dt = 0.05;
    let maxStepPx = 0;
    let arrived = false;
    for (let tick = 0; tick < 6000; tick += 1) {
      const px = mover.x;
      const py = mover.y;
      const res = terrainMod.advanceAlongRoute(mover, route, dt, species, { terrain });
      const stepDist = Math.hypot(mover.x - px, mover.y - py);
      if (stepDist > maxStepPx) maxStepPx = stepDist;
      if (res.arrived) {
        arrived = true;
        break;
      }
    }
    assert.equal(arrived, true, `${species} must reach left-sidebar portal cleanly`);
    assert.ok(Math.hypot(mover.x - portal.x, mover.y - portal.y) <= 2, `${species} must arrive exactly at portal`);
    // Max possible physical step in 0.05s (even during gravity fall or cat leap) is < 45px (nowhere near a teleport!)
    assert.ok(maxStepPx < 45, `${species} teleported! max single 50ms step was ${maxStepPx.toFixed(1)}px`);
  }

  // Also verify collapsed-sidebar route to top-tab portal (edge: 'top')
  const collapsedTerrain = terrainMod.extractOrcaTerrain(createMockOrcaDoc({ leftCollapsed: true }));
  const topPortal = terrainMod.resolveHomePortal(collapsedTerrain, 'proj-alpha');
  assert.equal(topPortal.edge, 'top');
  const clawdTopRoute = terrainMod.computeTerrainRoute(collapsedTerrain, startPt, { x: topPortal.x, y: topPortal.y }, 'clawd', { mode: 'homing' });
  assert.equal(clawdTopRoute.reachable, true, 'Collapsed sidebar top-tab homing route must be reachable');
  const endWp = clawdTopRoute.waypoints[clawdTopRoute.waypoints.length - 1];
  assert.ok(Math.hypot(endWp.x - topPortal.x, endWp.y - topPortal.y) <= 2);
});

test('Gate 4.5: In-session subagent NEVER spawns pet (increments subagentCount), external worker DOES spawn + affiliation + cues + maxVisiblePets priority', () => {
  const terrain = terrainMod.extractOrcaTerrain(createMockOrcaDoc());
  const fsm = lifecycleMod.createEcosystemController({
    terrain,
    seed: 42,
    config: { maxVisiblePets: 8 },
  });

  // 1) Create parent Claude session
  const rParent = fsm.upsertSession({
    sessionId: 'sess-main',
    agent: 'claude',
    model: 'claude-opus-4-6',
    status: 'working',
    activityKind: 'thinking',
    projectKey: 'proj-alpha',
  });
  assert.equal(rParent.spawned, true);
  assert.equal(fsm.getPetCount(), 1);
  assert.equal(fsm.getPet('sess-main').species, 'clawd');
  assert.equal(fsm.getPet('sess-main').model, 'claude-opus-4-6');

  // 2) In-session subagents MUST NOT create new pets — only increment subagentCount on parent!
  const sub1 = fsm.upsertSession({
    sessionId: 'in-sub-1',
    parentSessionId: 'sess-main',
    agent: 'claude',
    isInSessionSubagent: true,
    status: 'working',
  });
  const sub2 = fsm.upsertSession({
    sessionId: 'in-sub-2',
    parentSessionId: 'sess-main',
    agent: 'claude',
    isInSessionSubagent: true,
    status: 'working',
  });
  assert.equal(sub1.spawned, false);
  assert.equal(sub2.spawned, false);
  assert.equal(fsm.getPetCount(), 1, 'In-session subagents must NEVER increase pet count');
  assert.equal(fsm.getPet('sess-main').subagentCount, 2);
  assert.equal(fsm.getPet('sess-main').orbitingStars, 2);

  // Completing sub1 decrements subagentCount cleanly back to 1
  fsm.upsertSession({
    sessionId: 'in-sub-1',
    parentSessionId: 'sess-main',
    isInSessionSubagent: true,
    status: 'completed',
  });
  assert.equal(fsm.getPet('sess-main').subagentCount, 1);
  assert.equal(fsm.getPetCount(), 1);

  // 3) Spawned external worker (isInSessionSubagent: false) DOES spawn a dedicated pet + binds affiliation + cues!
  fsm.step(0.7); // let parent finish spawning into working
  const rWorker = fsm.upsertSession({
    sessionId: 'worker-codex-1',
    parentSessionId: 'sess-main',
    agent: 'codex',
    model: 'gpt-5.4',
    isInSessionSubagent: false,
    status: 'working',
    projectKey: 'proj-alpha',
  });
  assert.equal(rWorker.spawned, true);
  assert.equal(fsm.getPetCount(), 2, 'External worker MUST spawn its own dedicated pet');
  const workerPet = fsm.getPet('worker-codex-1');
  const parentPet = fsm.getPet('sess-main');
  assert.equal(workerPet.species, 'dragon');
  assert.equal(workerPet.model, 'gpt-5.4');
  assert.equal(workerPet.affiliation.parentSessionId, 'sess-main');
  assert.equal(workerPet.affiliation.groupId, parentPet.affiliation.groupId);
  assert.equal(lifecycleMod.areAffiliated(parentPet, workerPet), true);
  assert.equal(parentPet.cue?.kind, 'dispatch_nod_flag', 'Parent must trigger dispatch nod/flag cue on worker spawn');

  // After worker finishes 0.65s spawn, child performs quick ack_hop cue before steady working
  fsm.step(0.7);
  assert.equal(fsm.getPet('worker-codex-1').cue?.kind, 'ack_hop', 'Child worker must perform ack-hop cue upon entering working');

  // 4) Visibility budget prioritization: attention > completed_unread > working > focused > roaming > resting > homing
  const prioFsm = lifecycleMod.createEcosystemController({
    terrain,
    seed: 99,
    config: { maxVisiblePets: 4 },
  });
  const specs = [
    { sessionId: 'p-homing', agent: 'dsh', status: 'homing' },
    { sessionId: 'p-resting', agent: 'codex', status: 'resting' },
    { sessionId: 'p-roaming', agent: 'pi', status: 'roaming' },
    { sessionId: 'p-focused', agent: 'antigravity', status: 'roaming', focused: true },
    { sessionId: 'p-working', agent: 'claude', status: 'working' },
    { sessionId: 'p-unread', agent: 'codex', status: 'completed' },
    { sessionId: 'p-attention', agent: 'antigravity', status: 'attention' },
  ];
  for (const s of specs) prioFsm.upsertSession({ ...s, projectKey: 'proj-alpha' });
  prioFsm.step(0.75); // settle all spawns

  const visIds = prioFsm.getVisiblePets().map((p) => p.sessionId);
  assert.deepEqual(visIds, ['p-attention', 'p-unread', 'p-working', 'p-focused']);

  // Verify exact strict priority monotonicity across all 7 ranks
  const ranks = ['p-attention', 'p-unread', 'p-working', 'p-focused', 'p-roaming', 'p-resting', 'p-homing'].map(
    (id) => prioFsm.getPet(id).priority
  );
  for (let i = 0; i < ranks.length - 1; i += 1) {
    assert.ok(ranks[i] > ranks[i + 1], `Priority rank order broken at index ${i}: ${ranks.join(' > ')}`);
  }

  fsm.dispose();
  prioFsm.dispose();
});

test('Gate 4.6: Affiliation flocking AI yields higher ledge cohesion & ~3x encounter greeting rate vs unaffiliated pets', () => {
  const terrain = terrainMod.extractOrcaTerrain(createMockOrcaDoc());

  // --- Part A: Ledge Cohesion & Pairwise Clustering (affiliated vs unaffiliated) ---
  function runCohesionTrial(affiliated) {
    const fsm = lifecycleMod.createEcosystemController({
      terrain,
      seed: 12345,
      config: { roamPhaseEndSec: 500, homingFullSec: 600 },
    });
    fsm.upsertSession({
      sessionId: 'pet-a',
      agent: 'antigravity',
      status: 'roaming',
      projectKey: 'proj-alpha',
      groupId: affiliated ? 'team-prism' : null,
    });
    fsm.upsertSession({
      sessionId: 'pet-b',
      agent: 'claude',
      status: 'roaming',
      projectKey: 'proj-beta',
      groupId: affiliated ? 'team-prism' : null,
    });
    fsm.step(0.75);

    let samples = 0;
    let sameSurface = 0;
    let totalDist = 0;
    for (let i = 0; i < 1200; i += 1) {
      fsm.step(0.1); // 120 seconds simulated roaming
      const a = fsm.getPet('pet-a');
      const b = fsm.getPet('pet-b');
      if (a && b) {
        samples += 1;
        if (a.surfaceId && a.surfaceId === b.surfaceId) sameSurface += 1;
        totalDist += Math.hypot(a.x - b.x, a.y - b.y);
      }
    }
    const stats = fsm.getStats();
    fsm.dispose();
    return {
      sameSurfaceRate: sameSurface / Math.max(1, samples),
      meanDist: totalDist / Math.max(1, samples),
      cohesionPicks: stats.cohesionPicks,
    };
  }

  const affCohesion = runCohesionTrial(true);
  const unaffCohesion = runCohesionTrial(false);

  assert.ok(affCohesion.cohesionPicks > 0, 'Affiliated pets must execute affiliation cohesion target picks');
  assert.equal(unaffCohesion.cohesionPicks, 0, 'Unaffiliated pets must have 0 cohesion target picks');
  assert.ok(
    affCohesion.sameSurfaceRate > unaffCohesion.sameSurfaceRate + 0.15,
    `Affiliated ledge cohesion (${(affCohesion.sameSurfaceRate * 100).toFixed(1)}%) must significantly exceed unaffiliated (${(unaffCohesion.sameSurfaceRate * 100).toFixed(1)}%)`
  );
  assert.ok(
    affCohesion.meanDist < unaffCohesion.meanDist * 0.75,
    `Affiliated mean distance (${affCohesion.meanDist.toFixed(0)}px) must be significantly tighter than unaffiliated (${unaffCohesion.meanDist.toFixed(0)}px)`
  );

  // --- Part B: Exact ~3x Encounter Greeting Probability (affiliated 0.75 vs unaffiliated 0.25) ---
  function runEncounterTrial(affiliated, trials = 240) {
    // Minimal single-floor terrain so both pets stay within encounter range (<= 52px) cleanly across repeated cooldown windows
    const compactDoc = {
      documentElement: { clientWidth: 1600, clientHeight: 1000 },
      defaultView: { innerWidth: 1600, innerHeight: 1000, devicePixelRatio: 1 },
      querySelectorAll: () => [],
      querySelector: () => null,
    };
    const t = terrainMod.extractOrcaTerrain(compactDoc, { width: 320, height: 240 });
    const fsm = lifecycleMod.createEcosystemController({
      terrain: t,
      seed: 7777,
      config: {
        roamPhaseEndSec: 10000,
        homingFullSec: 12000,
        encounterCooldownSec: 1.5,
        encounterPauseSec: 0.8,
        encounterDistancePx: 500, // guarantee pair evaluation every cooldown cycle
      },
    });
    fsm.upsertSession({
      sessionId: 'e-1',
      agent: 'codex',
      status: 'roaming',
      groupId: affiliated ? 'grp-enc' : null,
    });
    fsm.upsertSession({
      sessionId: 'e-2',
      agent: 'dsh',
      status: 'roaming',
      groupId: affiliated ? 'grp-enc' : null,
    });
    fsm.step(0.75);

    let observedPause = false;
    let observedSpark = false;
    for (let i = 0; i < trials * 17; i += 1) {
      fsm.step(0.1);
      const p1 = fsm.getPet('e-1');
      if (p1?.greeting) {
        observedPause = true;
        if (p1.greeting.spark) observedSpark = true;
      }
    }
    const st = fsm.getStats();
    fsm.dispose();
    const encounters = affiliated ? st.encountersAffiliated : st.encountersUnaffiliated;
    const greetings = affiliated ? st.greetingsAffiliated : st.greetingsUnaffiliated;
    return { encounters, greetings, rate: greetings / Math.max(1, encounters), observedPause, observedSpark };
  }

  const affEnc = runEncounterTrial(true);
  const unaffEnc = runEncounterTrial(false);
  const ratio = affEnc.rate / Math.max(1e-6, unaffEnc.rate);

  assert.equal(affEnc.observedPause, true, 'Affiliated encounter must trigger 0.8s greeting pause');
  assert.equal(affEnc.observedSpark, true, 'Affiliated greeting must emit micro-spark');
  assert.ok(affEnc.encounters >= 150 && unaffEnc.encounters >= 150, 'Must collect large statistical sample');
  assert.ok(
    ratio >= 2.3 && ratio <= 3.7,
    `Affiliated encounter greeting ratio must be ~3x unaffiliated, got ${ratio.toFixed(2)}x (aff=${(affEnc.rate * 100).toFixed(1)}%, unaff=${(unaffEnc.rate * 100).toFixed(1)}%)`
  );
});

test('Gate 4.7: Full 7-stage lifecycle (spawning -> working -> attention -> completed_unread -> roam/rest -> homing -> retiring -> retired 0-leak) + clean re-wake', () => {
  const terrain = terrainMod.extractOrcaTerrain(createMockOrcaDoc());
  const retiredEvents = [];
  const stageHistory = [];

  const fsm = lifecycleMod.createEcosystemController({
    terrain,
    seed: 202612,
    config: { roamPhaseEndSec: 120, homingFullSec: 240 },
    onPetRetired: (ev) => retiredEvents.push(ev),
    onStageChange: (ev) => stageHistory.push(`${ev.from}->${ev.to}`),
  });

  // STAGE 1: spawning (0.65s, clipProgress 1 -> 0 from owning project portal)
  fsm.upsertSession({
    sessionId: 'life-1',
    agent: 'antigravity',
    model: 'gemini-3-pro',
    status: 'working',
    activityKind: 'reading',
    projectKey: 'proj-alpha',
  });
  const pSpawn0 = fsm.getPet('life-1');
  assert.equal(pSpawn0.stage, 'spawning');
  assert.equal(pSpawn0.clipProgress, 1);
  assert.equal(pSpawn0.clipEdge, 'left');
  assert.equal(pSpawn0.x, 260);
  assert.equal(pSpawn0.y, 220);

  fsm.step(0.3);
  const pSpawnMid = fsm.getPet('life-1');
  assert.equal(pSpawnMid.stage, 'spawning');
  assert.ok(pSpawnMid.clipProgress > 0 && pSpawnMid.clipProgress < 1, 'clipProgress must ease smoothly 1 -> 0');

  // Complete spawn -> STAGE 2: working
  fsm.step(0.4);
  const pWork = fsm.getPet('life-1');
  assert.equal(pWork.stage, 'working');
  assert.equal(pWork.clipProgress, 0);

  // Verify activityKind -> pose binding (pet alternates lively patrol bursts + focused work pauses)
  let sawReadAlong = false;
  for (let i = 0; i < 120; i += 1) {
    fsm.step(0.1);
    if (fsm.getPet('life-1').pose === 'readAlong') {
      sawReadAlong = true;
      break;
    }
  }
  assert.equal(sawReadAlong, true, 'Working pet must play focused readAlong pose during work-pause beat');
  fsm.upsertSession({ sessionId: 'life-1', agent: 'antigravity', status: 'working', activityKind: 'writing' });
  fsm.step(0.1);
  assert.equal(fsm.getPet('life-1').pose, 'write');
  fsm.upsertSession({ sessionId: 'life-1', agent: 'antigravity', status: 'working', activityKind: 'running' });
  fsm.step(0.1);
  assert.equal(fsm.getPet('life-1').pose, 'slashGoal');
  fsm.upsertSession({ sessionId: 'life-1', agent: 'antigravity', status: 'working', activityKind: 'thinking' });
  fsm.step(0.1);
  assert.equal(fsm.getPet('life-1').pose, 'slashPlan');

  // STAGE 3: attention (waiting -> '?', error -> siren)
  fsm.upsertSession({ sessionId: 'life-1', agent: 'antigravity', status: 'waiting' });
  fsm.step(0.2);
  let pAtt = fsm.getPet('life-1');
  assert.equal(pAtt.stage, 'attention');
  assert.equal(pAtt.facing, 'front');
  assert.equal(pAtt.sym, 'q');
  assert.equal(pAtt.siren, false);

  fsm.upsertSession({ sessionId: 'life-1', agent: 'antigravity', status: 'error' });
  fsm.step(0.2);
  pAtt = fsm.getPet('life-1');
  assert.equal(pAtt.siren, true);
  assert.equal(pAtt.pose, 'siren');

  // STAGE 4: completed_unread (1.6s cheerSticks -> calm greenStar waiting for review)
  fsm.upsertSession({ sessionId: 'life-1', agent: 'antigravity', status: 'completed' });
  fsm.step(0.5);
  const pCheer = fsm.getPet('life-1');
  assert.equal(pCheer.stage, 'completed_unread');
  assert.equal(pCheer.celebrating, true);
  assert.equal(pCheer.pose, 'cheerSticks');
  assert.equal(pCheer.greenStar, false);

  // After 1.6s total celebration -> calm greenStar: true
  fsm.step(1.3);
  const pWaitReview = fsm.getPet('life-1');
  assert.equal(pWaitReview.stage, 'completed_unread');
  assert.equal(pWaitReview.celebrating, false);
  assert.equal(pWaitReview.greenStar, true);

  // Verify focus dwell auto-review (>= 2.5s focused triggers Stage 5 automatically!)
  fsm.setSessionFocus('life-1', true);
  fsm.step(2.0);
  assert.equal(fsm.getPet('life-1').stage, 'completed_unread', 'Must wait full 2.5s focus dwell before auto-review');
  fsm.step(0.6);
  assert.equal(fsm.getPet('life-1').stage, 'post_review_roaming', '2.5s focus dwell must transition cleanly into post_review_roaming');
  assert.equal(fsm.getPet('life-1').greenStar, false);
  fsm.setSessionFocus('life-1', false);

  // STAGE 5: post_review_roaming & post_review_resting (0..120s), petting, and instant snap-back on new user message!
  let roamTicks = 0;
  let restTicks = 0;
  for (let i = 0; i < 600; i += 1) {
    fsm.step(0.1); // 60s
    const p = fsm.getPet('life-1');
    if (p.stage === 'post_review_roaming') roamTicks += 1;
    if (p.stage === 'post_review_resting') restTicks += 1;
  }
  assert.ok(roamTicks > 150 && restTicks > 80, `Must alternate freely between roaming (${roamTicks}) and resting (${restTicks})`);

  // Mouse petting during Stage 5
  assert.equal(fsm.petMascot('life-1'), true);
  fsm.step(0.1);
  assert.equal(fsm.getPet('life-1').pose, 'pet');
  assert.equal(fsm.getPet('life-1').sym, 'heart');

  // New user message immediately snaps back to Stage 2 (working)!
  fsm.upsertSession({ sessionId: 'life-1', agent: 'antigravity', status: 'working', activityKind: 'writing' });
  fsm.step(0.1);
  assert.equal(fsm.getPet('life-1').stage, 'working', 'New user message must immediately snap back to working');

  // Complete again -> test explicit markSessionReviewed -> advance through linear homing pull (120..240s) -> Stage 6 (homing)
  fsm.upsertSession({ sessionId: 'life-1', agent: 'antigravity', status: 'completed' });
  fsm.step(0.1);
  assert.equal(fsm.markSessionReviewed('life-1'), true);
  assert.equal(fsm.getPet('life-1').stage, 'post_review_roaming');

  // Advance to t=120s: homingPull still 0
  fsm.step(120);
  assert.equal(fsm.getPet('life-1').homingPull, 0);

  // Advance to t=180s: linear homingPull === 0.5
  fsm.step(60);
  const pMidPull = fsm.getPet('life-1');
  assert.ok(Math.abs(pMidPull.homingPull - 0.5) < 0.02, `Expected homingPull ~0.5 at 180s, got ${pMidPull.homingPull}`);

  // Advance to t=240.1s: full STAGE 6 homing!
  fsm.step(60.1);
  const pHoming = fsm.getPet('life-1');
  assert.equal(pHoming.stage, 'homing', 'At >=240s post-review, pet must enter full homing stage');
  assert.equal(pHoming.homingPull, 1);

  // Step through homing + STAGE 7 retiring (0.6s farewell wave + 0.9s slide clipProgress 0 -> 1) -> retired!
  let sawFarewell = false;
  let sawSliding = false;
  let maxSlideClip = 0;
  let prevX = pHoming.x;
  let prevY = pHoming.y;
  let maxHomingStep = 0;

  for (let i = 0; i < 4000; i += 1) {
    fsm.step(0.05);
    const p = fsm.getPet('life-1');
    if (!p) break;
    if (p.stage === 'homing') {
      maxHomingStep = Math.max(maxHomingStep, Math.hypot(p.x - prevX, p.y - prevY));
      prevX = p.x;
      prevY = p.y;
    } else if (p.stage === 'retiring') {
      if (p.retireSubphase === 'farewell') {
        sawFarewell = true;
        assert.equal(p.pose, 'wave');
        assert.equal(p.clipProgress, 0);
      } else if (p.retireSubphase === 'sliding') {
        sawSliding = true;
        maxSlideClip = Math.max(maxSlideClip, p.clipProgress);
      }
    }
  }

  assert.equal(sawFarewell, true, 'Retiring must play 0.6s farewell wave/blink phase');
  assert.equal(sawSliding, true, 'Retiring must play 0.9s sliding phase behind left-sidebar border');
  assert.ok(maxSlideClip > 0.8, `Slide phase must smoothly clip toward 1, saw max ${maxSlideClip}`);
  assert.ok(maxHomingStep < 45, `Homing must never teleport, max step=${maxHomingStep.toFixed(1)}px`);

  // Verify COMPLETE instance removal (0 instances, 0 memory, 0 timers!)
  assert.equal(fsm.getPet('life-1'), null);
  assert.equal(fsm.getPetCount(), 0);
  assert.deepEqual(fsm.getInternalCounts(), { pets: 0, queuedSubagents: 0, encounterCooldowns: 0, timers: 0 });
  assert.equal(retiredEvents.length, 1);
  assert.equal(retiredEvents[0].sessionId, 'life-1');

  // Re-wake: sending a new message to the SAME sessionId cleanly re-spawns it from its project portal!
  const rewake = fsm.upsertSession({
    sessionId: 'life-1',
    agent: 'antigravity',
    model: 'gemini-3-pro',
    status: 'working',
    projectKey: 'proj-alpha',
  });
  assert.equal(rewake.spawned, true);
  assert.equal(fsm.getPetCount(), 1);
  const pReborn = fsm.getPet('life-1');
  assert.equal(pReborn.stage, 'spawning');
  assert.equal(pReborn.clipProgress, 1);
  assert.equal(pReborn.x, 260);
  assert.equal(pReborn.y, 220);

  // Also test scroll-to-bottom immediate review trigger
  fsm.step(0.7);
  fsm.upsertSession({ sessionId: 'life-1', agent: 'antigravity', status: 'completed' });
  fsm.setSessionFocus('life-1', true);
  assert.equal(fsm.notifySessionScroll('life-1', { atBottom: true }), true);
  assert.equal(fsm.getPet('life-1').stage, 'post_review_roaming');

  fsm.dispose();
});

test('Gate 4.8 (Stage 8): SPECIES_VOLUME, orientation-aware getPetBoundingBox, boxesOverlap & findClearFloorSpot', () => {
  // Exact calibrated species volumes & stack head heights
  assert.deepEqual(terrainMod.SPECIES_VOLUME.dragon, { w: 46, h: 42, headHeight: 34, stackWeight: 3 });
  assert.deepEqual(terrainMod.SPECIES_VOLUME.cat, { w: 40, h: 40, headHeight: 32, stackWeight: 2 });
  assert.deepEqual(terrainMod.SPECIES_VOLUME.clawd, { w: 44, h: 36, headHeight: 28, stackWeight: 2 });
  assert.deepEqual(terrainMod.SPECIES_VOLUME.whale, { w: 50, h: 36, headHeight: 28, stackWeight: 4 });
  assert.deepEqual(terrainMod.SPECIES_VOLUME.pi, { w: 38, h: 34, headHeight: 26, stackWeight: 1 });
  assert.equal(terrainMod.getStackHeadHeight('codex'), 34);
  assert.equal(terrainMod.getStackHeadHeight('antigravity'), 32);
  assert.equal(terrainMod.getStackHeadHeight('pi'), 26);

  // Upright floor/air/stack AABB
  const catBox = terrainMod.getPetBoundingBox({ x: 500, y: 850, species: 'cat', surfaceOrientation: 'floor' });
  assert.deepEqual(catBox, { left: 480, right: 520, top: 810, bottom: 850, cx: 500, cy: 830, w: 40, h: 40 });

  // Wall-left (+90deg: feet at wall x, extends +X into workspace)
  const wallLBox = terrainMod.getPetBoundingBox({ x: 260, y: 400, species: 'clawd', surfaceOrientation: 'wall-left' });
  assert.deepEqual(wallLBox, { left: 260, right: 296, top: 378, bottom: 422, cx: 278, cy: 400, w: 36, h: 44 });

  // Wall-right (-90deg: feet at wall x, extends -X into workspace)
  const wallRBox = terrainMod.getPetBoundingBox({ x: 1320, y: 400, species: 'cat', surfaceOrientation: 'wall-right' });
  assert.deepEqual(wallRBox, { left: 1280, right: 1320, top: 380, bottom: 420, cx: 1300, cy: 400, w: 40, h: 40 });

  // boxesOverlap: physical overlap, pad clearance, symmetry, and clear separation
  const boxNear = terrainMod.getPetBoundingBox({ x: 541, y: 850, species: 'cat', surfaceOrientation: 'floor' }); // 1px gap
  const ovNearPad2 = terrainMod.boxesOverlap(catBox, boxNear, 2);
  assert.equal(ovNearPad2.overlaps, true);
  assert.equal(ovNearPad2.overlapX, 1);
  assert.equal(ovNearPad2.dx, 41);
  assert.equal(terrainMod.boxesOverlap(catBox, boxNear, 0).overlaps, false);
  assert.equal(terrainMod.boxesOverlap(boxNear, catBox, 2).overlaps, true);

  const boxFar = terrainMod.getPetBoundingBox({ x: 600, y: 850, species: 'cat', surfaceOrientation: 'floor' });
  assert.equal(terrainMod.boxesOverlap(catBox, boxFar, 4).overlaps, false);

  // findClearFloorSpot: nudges outward past blockers, ignores dragged & stacked riders & ignoreIds
  const doc = createMockOrcaDoc();
  const terrain = terrainMod.extractOrcaTerrain(doc);
  const compFloor = terrain.floors.find((f) => f.role === 'composer');
  const occupied = [
    { sessionId: 'p1', x: 700, y: compFloor.y1, species: 'dragon', surfaceOrientation: 'floor', stackIndex: 0 },
    { sessionId: 'p2', x: 700, y: compFloor.y1 - 34, species: 'cat', surfaceOrientation: 'stack', stackIndex: 1 }, // rider ignored
    { sessionId: 'p3', x: 760, y: compFloor.y1, species: 'clawd', surfaceOrientation: 'floor', dragging: true }, // dragged ignored
    { sessionId: 'self', x: 640, y: compFloor.y1, species: 'cat', surfaceOrientation: 'floor' }, // ignored via ignoreIds
  ];

  const spot = terrainMod.findClearFloorSpot(terrain, 700, compFloor.id, 'cat', occupied, { ignoreIds: ['self'] });
  assert.equal(spot.foundClear, true);
  assert.equal(spot.surfaceId, compFloor.id);
  assert.equal(spot.y, compFloor.y1);
  assert.ok(spot.x >= compFloor.x1 + 24 && spot.x <= compFloor.x2 - 24);
  const placedBox = terrainMod.getPetBoundingBox({ x: spot.x, y: spot.y, species: 'cat', surfaceOrientation: 'floor' });
  const p1Box = terrainMod.getPetBoundingBox(occupied[0]);
  assert.equal(terrainMod.boxesOverlap(placedBox, p1Box, 4).overlaps, false, 'Cleared spot must have 0 overlap with p1');
});

test('Gate 4.9 (Stage 8): planCollisionBypass — Pi swoop-over, Cat/Clawd parabolic leap-over, Dragon/Whale/tight-ceiling/wall polite_pass', () => {
  const doc = createMockOrcaDoc();
  const terrain = terrainMod.extractOrcaTerrain(doc);
  const compFloor = terrain.floors.find((f) => f.role === 'composer'); // x=428..1232, y=850
  const tabFloor = terrain.floors.find((f) => f.role === 'tabBar'); // y=38 (tight ceiling!)
  const leftWall = terrain.walls.find((w) => w.role === 'leftSidebar');
  const rightWall = terrain.walls.find((w) => w.role === 'rightSidebar');

  const blocker = { sessionId: 'blk', x: 760, y: compFloor.y1, species: 'dragon', surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' };
  const blkBox = terrainMod.getPetBoundingBox(blocker);

  // Case A: Pi Aerial Swoop-Over
  const piMover = { sessionId: 'pi-1', x: 690, y: compFloor.y1, species: 'pi', surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' };
  const piBypass = terrainMod.planCollisionBypass(piMover, blocker, terrain, 1, { occupiedPets: [blocker] });
  assert.equal(piBypass.kind, 'swoop_over');
  assert.ok(piBypass.endX > blocker.x + 40, 'Pi must land cleanly past blocker');
  assert.ok(piBypass.apexY <= blkBox.top - 26, `Pi swoop apex (${piBypass.apexY}) must clear blocker top (${blkBox.top}) by >=26px`);
  assert.ok(piBypass.apexY >= terrain.tabBarY + 24);
  assert.ok(piBypass.route && piBypass.route.isAerial && piBypass.route.waypoints.length >= 5);

  // Case B: Cat & Clawd Parabolic Leap-Over (exact midpoint apex clears blocker top by >=10px!)
  for (const sp of ['cat', 'clawd']) {
    const mover = { sessionId: `m-${sp}`, x: 700, y: compFloor.y1, species: sp, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' };
    const bypass = terrainMod.planCollisionBypass(mover, blocker, terrain, 1, { occupiedPets: [blocker] });
    assert.equal(bypass.kind, 'leap_over', `${sp} must perform parabolic leap_over`);
    assert.equal(bypass.edgeType, 'jump');
    assert.ok(bypass.endX > blocker.x + 40, `${sp} must land cleanly past blocker`);
    const jm = bypass.jumpMeta;
    const tMid = jm.duration * 0.5;
    const midApexY = mover.y + jm.vy0 * tMid + 0.5 * jm.gravity * tMid * tMid;
    assert.ok(midApexY <= blkBox.top - 10, `${sp} parabolic midpoint apex (${midApexY.toFixed(1)}) must be <= ${blkBox.top - 10}`);
    // Verify advanceAlongRoute executes the leap smoothly to exact endpoint
    const sim = { ...mover, waypointIdx: 0, segElapsed: 0, animTime: 0 };
    for (let s = 0; s < 120; s += 1) {
      const stepRes = terrainMod.advanceAlongRoute(sim, bypass.route, 0.02, sp, { terrain });
      if (stepRes.arrived) break;
    }
    assert.equal(sim.x, bypass.endX);
    assert.equal(sim.y, bypass.endY);
  }

  // Case C1: Dragon & Whale -> polite_pass
  for (const sp of ['dragon', 'whale']) {
    const mover = { sessionId: `m-${sp}`, x: 700, y: compFloor.y1, species: sp, surfaceId: compFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' };
    const bypass = terrainMod.planCollisionBypass(mover, blocker, terrain, 1, { occupiedPets: [blocker] });
    assert.equal(bypass.kind, 'polite_pass', `${sp} must use polite_pass`);
    assert.ok(
      bypass.durationSec >= 0.55 && bypass.durationSec <= 2.2,
      `${sp} polite_pass must use smooth speed-derived durationSec in [0.55, 2.2], got ${bypass.durationSec}`
    );
    assert.equal(bypass.archLiftPx, 8);
    assert.equal(bypass.archOutPx, 0);
    assert.equal(bypass.yieldPose, 'squash'); // dragon blocker -> squash
    assert.equal(bypass.passPose, 'lookNod');
  }

  // Case C2: Tight ceiling (on tabBar floor where clearance < 46px) forces Cat into polite_pass + cat blocker yieldPose='loaf'
  const tabBlocker = { sessionId: 'tb', x: 760, y: tabFloor.y1, species: 'cat', surfaceId: tabFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' };
  const tabCat = { sessionId: 'tc', x: 700, y: tabFloor.y1, species: 'cat', surfaceId: tabFloor.id, surfaceKind: 'floor', surfaceOrientation: 'floor' };
  const tightBypass = terrainMod.planCollisionBypass(tabCat, tabBlocker, terrain, 1, { occupiedPets: [tabBlocker] });
  assert.equal(tightBypass.kind, 'polite_pass');
  assert.equal(tightBypass.yieldPose, 'loaf');

  // Case C3: Vertical Walls (wall-left archOut=+14, wall-right archOut=-14, passing along Y!)
  const wallLMover = { sessionId: 'wl1', x: leftWall.x1, y: 360, species: 'clawd', surfaceId: leftWall.id, surfaceKind: 'wall', surfaceOrientation: 'wall-left' };
  const wallLBlocker = { sessionId: 'wl2', x: leftWall.x1, y: 410, species: 'cat', surfaceId: leftWall.id, surfaceKind: 'wall', surfaceOrientation: 'wall-left' };
  const wallLBypass = terrainMod.planCollisionBypass(wallLMover, wallLBlocker, terrain, 1);
  assert.equal(wallLBypass.kind, 'polite_pass');
  assert.equal(wallLBypass.archLiftPx, 0);
  assert.equal(wallLBypass.archOutPx, 14);
  assert.equal(wallLBypass.yieldPose, 'loaf');
  assert.ok(wallLBypass.endY > wallLBlocker.y + 30);

  const wallRMover = { sessionId: 'wr1', x: rightWall.x1, y: 360, species: 'cat', surfaceId: rightWall.id, surfaceKind: 'wall', surfaceOrientation: 'wall-right' };
  const wallRBlocker = { sessionId: 'wr2', x: rightWall.x1, y: 410, species: 'clawd', surfaceId: rightWall.id, surfaceKind: 'wall', surfaceOrientation: 'wall-right' };
  const wallRBypass = terrainMod.planCollisionBypass(wallRMover, wallRBlocker, terrain, 1);
  assert.equal(wallRBypass.kind, 'polite_pass');
  assert.equal(wallRBypass.archOutPx, -14);
  assert.equal(wallRBypass.yieldPose, 'squash');
});

test('Gate 4.10 (Stage 8): detectDragHoverPreview & computeDragReleaseTarget (stacking tower height cap, wall snap + nudge, Pi air_glide & terrestrial toss_fall)', () => {
  const doc = createMockOrcaDoc();
  const terrain = terrainMod.extractOrcaTerrain(doc);
  const compFloor = terrain.floors.find((f) => f.role === 'composer');
  const leftWall = terrain.walls.find((w) => w.role === 'leftSidebar');

  // Build a 2-pet stack (dragon base + cat rider) and verify hover walks up stackAboveId to topmost pet!
  const basePet = { sessionId: 'base', x: 700, y: compFloor.y1, species: 'dragon', surfaceKind: 'floor', surfaceOrientation: 'floor', stage: 'working', stackBelowId: null, stackAboveId: 'mid' };
  const midPet = { sessionId: 'mid', x: 700, y: compFloor.y1 - 34, species: 'cat', surfaceKind: 'stack', surfaceOrientation: 'stack', stage: 'working', stackBelowId: 'base', stackAboveId: null };
  const draggedClawd = { sessionId: 'drag-1', x: 706, y: compFloor.y1 - 80, species: 'clawd' };

  const stackPrev = terrainMod.detectDragHoverPreview({ x: 708, y: compFloor.y1 - 78 }, draggedClawd, [basePet, midPet], terrain);
  assert.equal(stackPrev.kind, 'stack');
  assert.equal(stackPrev.targetPetId, 'mid');
  assert.equal(stackPrev.towerHeight, 2);
  assert.equal(stackPrev.x, 700);
  assert.equal(stackPrev.y, midPet.y - terrainMod.getStackHeadHeight('cat'));

  const stackRel = terrainMod.computeDragReleaseTarget({ x: 708, y: compFloor.y1 - 78 }, { vx: 10, vy: 20 }, draggedClawd, [basePet, midPet], terrain);
  assert.equal(stackRel.kind, 'stack');
  assert.equal(stackRel.targetPetId, 'mid');
  assert.equal(stackRel.snapX, 700);
  assert.equal(stackRel.snapY, midPet.y - 32);

  // Max stack height = 4 guard: a 4-pet tower refuses stacking and falls through to floor!
  const t1 = { sessionId: 't1', x: 700, y: compFloor.y1, species: 'whale', surfaceKind: 'floor', stage: 'working', stackBelowId: null, stackAboveId: 't2' };
  const t2 = { sessionId: 't2', x: 700, y: compFloor.y1 - 28, species: 'dragon', surfaceKind: 'stack', stage: 'working', stackBelowId: 't1', stackAboveId: 't3' };
  const t3 = { sessionId: 't3', x: 700, y: compFloor.y1 - 62, species: 'cat', surfaceKind: 'stack', stage: 'working', stackBelowId: 't2', stackAboveId: 't4' };
  const t4 = { sessionId: 't4', x: 700, y: compFloor.y1 - 94, species: 'pi', surfaceKind: 'stack', stage: 'working', stackBelowId: 't3', stackAboveId: null };
  const fullPrev = terrainMod.detectDragHoverPreview({ x: 700, y: compFloor.y1 - 130 }, draggedClawd, [t1, t2, t3, t4], terrain, { maxStackHeight: 4 });
  assert.equal(fullPrev.kind, 'floor', 'Tower already at maxStackHeight=4 must not accept a 5th rider');

  // Wall snap for Cat/Clawd within 28px of leftSidebar wall + vertical nudge when another wall pet occupies Y
  const existingWallCat = { sessionId: 'wc', x: leftWall.x1, y: 400, species: 'cat', surfaceId: leftWall.id, surfaceKind: 'wall', surfaceOrientation: 'wall-left', stage: 'working' };
  const wallPrev = terrainMod.detectDragHoverPreview({ x: leftWall.x1 + 18, y: 400 }, draggedClawd, [existingWallCat], terrain);
  assert.equal(wallPrev.kind, 'wall');
  assert.equal(wallPrev.surfaceId, leftWall.id);
  assert.equal(wallPrev.side, 'left');

  const wallRel = terrainMod.computeDragReleaseTarget({ x: leftWall.x1 + 18, y: 400 }, { vx: -20, vy: 0 }, draggedClawd, [existingWallCat], terrain);
  assert.equal(wallRel.kind, 'wall');
  assert.equal(wallRel.surfaceId, leftWall.id);
  assert.ok(Math.abs(wallRel.y - 400) >= 36, `Wall release must nudge clear of existing wall pet (got y=${wallRel.y})`);

  // Non-climbers (dragon) must NOT snap to walls -> toss_fall to floor
  const draggedDragon = { sessionId: 'dd', x: leftWall.x1 + 14, y: 400, species: 'dragon' };
  const dragonRel = terrainMod.computeDragReleaseTarget({ x: leftWall.x1 + 14, y: 400 }, { vx: 500, vy: -600 }, draggedDragon, [], terrain);
  assert.equal(dragonRel.kind, 'toss_fall');
  assert.equal(dragonRel.gravity, 680);
  assert.equal(dragonRel.vx, 240); // clamped
  assert.equal(dragonRel.vy, -210); // clamped
  assert.ok(dragonRel.targetFloorY >= 400);

  // Flying Pi released in open air (>24px above floor) -> air_glide
  const draggedPi = { sessionId: 'dp', x: 700, y: 500, species: 'pi' };
  const piRel = terrainMod.computeDragReleaseTarget({ x: 700, y: 500 }, { vx: 300, vy: -200 }, draggedPi, [], terrain);
  assert.equal(piRel.kind, 'air_glide');
  assert.equal(piRel.vx, 135);
  assert.equal(piRel.vy, -70);
});

test('Gate 4.11 (Stage 9 P1-1): Composer floor carve-out, cold-start editor fallback, cross-composer connectivity, drop-inside-composer & anti-sink lift', () => {
  // Build realistic 1707x1067 Orca DOM: composer x=[463, 1177], y=[932, 1030], statusBarY=1043
  function buildR15ComposerDoc({ mode = 'dock', composerRect = { x: 463, y: 932, width: 714, height: 98 }, includeComposer = true } = {}) {
    const vw = 1707;
    const vh = 1067;
    const makeEl = (tag, { attrs = {}, className = '', rect = null } = {}) => {
      const attrMap = new Map(Object.entries(attrs));
      const children = [];
      return {
        tagName: tag.toUpperCase(),
        className,
        parentNode: null,
        children,
        _rect: rect,
        getAttribute(k) {
          if (k === 'class') return this.className;
          return attrMap.has(k) ? String(attrMap.get(k)) : null;
        },
        hasAttribute(k) {
          if (k === 'class') return Boolean(this.className);
          return attrMap.has(k);
        },
        appendChild(child) {
          child.parentNode = this;
          children.push(child);
          return child;
        },
        getBoundingClientRect() {
          if (!this._rect) return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
          const { x, y, width, height } = this._rect;
          return { x, y, left: x, top: y, width, height, right: x + width, bottom: y + height };
        },
        matchesSingle(sel) {
          let rest = sel.trim();
          if (!rest) return false;
          if (/\s+/.test(rest)) {
            const parts = rest.split(/\s+/);
            const leaf = parts[parts.length - 1];
            if (!this.matchesSingle(leaf)) return false;
            let anc = this.parentNode;
            const parentSel = parts.slice(0, -1).join(' ');
            while (anc) {
              if (anc.matchesSingle && anc.matchesSingle(parentSel)) return true;
              anc = anc.parentNode;
            }
            return false;
          }
          const tagM = /^([a-z][a-z0-9-]*)/i.exec(rest);
          if (tagM) {
            if (this.tagName !== tagM[1].toUpperCase()) return false;
            rest = rest.slice(tagM[0].length);
          }
          const attrRe = /\[([^=\]*~]+)(?:(\*?=)"([^"]*)")?\]/g;
          let am;
          while ((am = attrRe.exec(rest))) {
            const k = am[1];
            const op = am[2];
            const val = am[3];
            if (!this.hasAttribute(k)) return false;
            if (op === '=' && this.getAttribute(k) !== val) return false;
            if (op === '*=' && !String(this.getAttribute(k) || '').includes(val)) return false;
          }
          rest = rest.replace(attrRe, '');
          const clsRe = /\.([A-Za-z0-9_-]+)/g;
          const classes = String(this.className || '').split(/\s+/).filter(Boolean);
          let cm;
          while ((cm = clsRe.exec(rest))) {
            if (!classes.includes(cm[1])) return false;
          }
          return true;
        },
        querySelectorAll(selector) {
          const parts = String(selector || '').split(',').map((s) => s.trim()).filter(Boolean);
          const out = [];
          const walk = (node) => {
            for (const child of node.children) {
              if (parts.some((p) => child.matchesSingle(p))) out.push(child);
              walk(child);
            }
          };
          walk(this);
          return out;
        },
        querySelector(selector) {
          return this.querySelectorAll(selector)[0] || null;
        },
      };
    };

    const rootEl = makeEl('div', { attrs: { id: 'root' }, rect: { x: 0, y: 0, width: vw, height: vh } });
    rootEl.appendChild(makeEl('div', { className: 'bg-tab-bar', rect: { x: 260, y: 0, width: vw - 260, height: 38 } }));
    rootEl.appendChild(makeEl('aside', {
      attrs: { 'data-app-left-column': '1' },
      className: 'bg-worktree-sidebar',
      rect: { x: 0, y: 0, width: 260, height: 1043 },
    }));
    rootEl.appendChild(makeEl('footer', {
      attrs: { 'data-orca-status-bar': '1' },
      rect: { x: 0, y: 1043, width: vw, height: 24 },
    }));

    if (includeComposer) {
      if (mode === 'dock') {
        const dock = makeEl('div', {
          attrs: { 'data-native-chat-dock': '1' },
          className: 'bg-chat-composer-surface rounded-2xl',
          rect: composerRect,
        });
        dock.appendChild(makeEl('div', {
          attrs: { 'data-native-chat-prompt-editor': '1' },
          rect: { x: composerRect.x + 18, y: composerRect.y + 18, width: composerRect.width - 60, height: 24 },
        }));
        rootEl.appendChild(dock);
      } else if (mode === 'cold-start-editor') {
        // Cold-start empty chat: NO data-native-chat-dock / .bg-chat-composer-surface, only rounded card + prompt editor
        const roundedCard = makeEl('div', {
          className: 'rounded-2xl border',
          rect: composerRect,
        });
        roundedCard.appendChild(makeEl('div', {
          attrs: { 'data-native-chat-prompt-editor': '1' },
          rect: { x: composerRect.x + 18, y: composerRect.y + 22, width: composerRect.width - 60, height: 22 },
        }));
        rootEl.appendChild(roundedCard);
      } else if (mode === 'scope') {
        rootEl.appendChild(makeEl('div', {
          attrs: { 'data-native-chat-composer-scope': '1' },
          rect: composerRect,
        }));
      }
    }

    return {
      documentElement: { clientWidth: vw, clientHeight: vh },
      defaultView: { innerWidth: vw, innerHeight: vh, devicePixelRatio: 1.5 },
      querySelectorAll: (sel) => rootEl.querySelectorAll(sel),
      querySelector: (sel) => rootEl.querySelector(sel),
    };
  }

  // 1) Mounted composer carves out [449, 1191] from status bar (0 statusBar coverage under composer!)
  const terrain = terrainMod.extractOrcaTerrain(buildR15ComposerDoc({ mode: 'dock' }));
  const compFloor = terrain.floors.find((f) => f.id === 'floor:composer-0');
  assert.ok(compFloor, 'Must extract floor:composer-0');
  assert.equal(compFloor.y1, 932);
  assert.equal(compFloor.rect.x, 463);
  assert.equal(compFloor.rect.y, 932);
  assert.equal(compFloor.rect.width, 714);
  assert.equal(compFloor.rect.height, 98);

  const statusFloors = terrain.floors.filter((f) => f.role === 'statusBar');
  assert.equal(statusFloors.length, 2, 'Status bar must split into left & right unobstructed flanks');
  assert.ok(statusFloors.some((f) => f.id === 'floor:status-bar'), 'Widest unobstructed segment must keep id floor:status-bar');
  const leftFlank = statusFloors.find((f) => f.x2 === 449);
  const rightFlank = statusFloors.find((f) => f.x2 === 1707);
  assert.ok(leftFlank && rightFlank, 'Both left [262, 449] and right [1191, 1707] flanks must exist');
  assert.equal(leftFlank.x1, 262, 'Left flank must start past open left sidebar (sidebarRightX + 2 = 262)');
  assert.equal(leftFlank.x2, 449, 'Left flank must end cleanly at composerLeft - 14 = 449');
  assert.equal(rightFlank.x1, 1191, 'Right flank must start cleanly at composerRight + 14 = 1191');
  for (const sf of statusFloors) {
    const overlapUnderComposer = Math.min(sf.x2, 1191) - Math.max(sf.x1, 449);
    assert.ok(overlapUnderComposer <= 0, `Status bar segment ${sf.id} [${sf.x1}, ${sf.x2}] must have 0 coverage under composer [449, 1191]`);
  }

  // 1b) Cold-start empty chat fallback ([data-native-chat-prompt-editor] inside rounded card) & [data-native-chat-composer-scope]
  for (const mode of ['cold-start-editor', 'scope']) {
    const tAlt = terrainMod.extractOrcaTerrain(buildR15ComposerDoc({ mode }));
    const altComp = tAlt.floors.find((f) => f.id === 'floor:composer-0');
    assert.ok(altComp, `${mode} must extract floor:composer-0`);
    assert.equal(altComp.y1, 932);
    const altStatus = tAlt.floors.filter((f) => f.role === 'statusBar');
    for (const sf of altStatus) {
      assert.ok(Math.min(sf.x2, 1191) - Math.max(sf.x1, 449) <= 0, `${mode} must also carve out [449, 1191]`);
    }
  }

  // 1c) Full-width composer leaves no >=36px flanks -> omit obstructed status bar so floor:composer-0 is bottom floor
  const fullWidthTerrain = terrainMod.extractOrcaTerrain(
    buildR15ComposerDoc({ mode: 'dock', composerRect: { x: 16, y: 932, width: 1675, height: 98 } })
  );
  assert.equal(fullWidthTerrain.floors.filter((f) => f.role === 'statusBar').length, 0);
  assert.ok(fullWidthTerrain.floors.some((f) => f.id === 'floor:composer-0'));

  // 2) Cross-composer walk routes cleanly UP over floor:composer-0 and down the opposite flank for Cat, Dragon, and Whale!
  for (const species of ['cat', 'dragon', 'whale', 'clawd']) {
    const route = terrainMod.computeTerrainRoute(
      terrain,
      { x: 320, y: 1043, surfaceId: leftFlank.id },
      { x: 1300, y: 1043, surfaceId: rightFlank.id },
      species,
      { mode: 'roam' }
    );
    assert.equal(route.reachable, true, `${species} must route across mounted composer without stranding`);
    assert.ok(
      route.waypoints.some((w) => w.surfaceId === 'floor:composer-0'),
      `${species} cross-composer route must traverse floor:composer-0`
    );

    const prof = terrainMod.SPECIES_PHYSICS[species];
    const mover = { x: 320, y: 1043, vx: 0, vy: 0, waypointIdx: 0, segElapsed: 0, cruiseSpeed: prof.speed, animTime: 0 };
    let maxStepPx = 0;
    let arrived = false;
    for (let tick = 0; tick < 3000; tick += 1) {
      const px = mover.x;
      const py = mover.y;
      const res = terrainMod.advanceAlongRoute(mover, route, 0.05, species, { terrain });
      maxStepPx = Math.max(maxStepPx, Math.hypot(mover.x - px, mover.y - py));
      // Must NEVER walk along y=1043 underneath the composer card!
      if (!res.inJumpArc && !res.inDrop && mover.x > 455 && mover.x < 1185) {
        assert.ok(mover.y <= 936, `${species} walked through composer interior at (${mover.x.toFixed(1)}, ${mover.y.toFixed(1)})`);
      }
      if (res.arrived) {
        arrived = true;
        break;
      }
    }
    assert.equal(arrived, true, `${species} must arrive cleanly on right flank`);
    assert.ok(Math.hypot(mover.x - 1300, mover.y - 1043) <= 2);
    assert.ok(maxStepPx < 45, `${species} must not teleport during cross-composer traversal (maxStep=${maxStepPx.toFixed(1)}px)`);
  }

  // 3) Drag hover & drop inside composer at (820, 975) resolves to floor:composer-0 (y=932, NOT 1043!)
  const draggedCat = { sessionId: 'drag-cat', x: 820, y: 975, species: 'cat' };
  const hoverPrev = terrainMod.detectDragHoverPreview({ x: 820, y: 975 }, draggedCat, [], terrain);
  assert.equal(hoverPrev.kind, 'floor');
  assert.equal(hoverPrev.surfaceId, 'floor:composer-0');
  assert.equal(hoverPrev.y, 932);

  const dropRel = terrainMod.computeDragReleaseTarget({ x: 820, y: 975 }, { vx: 0, vy: 20 }, draggedCat, [], terrain);
  assert.equal(dropRel.kind, 'toss_fall');
  assert.equal(dropRel.targetFloorId, 'floor:composer-0');
  assert.equal(dropRel.targetFloorY, 932);

  // Flying Pi dropped inside composer textarea also lands on floor:composer-0 (never hovers inside textarea)
  const draggedPi = { sessionId: 'drag-pi', x: 820, y: 975, species: 'pi' };
  const piDrop = terrainMod.computeDragReleaseTarget({ x: 820, y: 975 }, { vx: 0, vy: 0 }, draggedPi, [], terrain);
  assert.equal(piDrop.targetFloorId, 'floor:composer-0');
  assert.equal(piDrop.targetFloorY, 932);

  // 4) reconcilePetsWithTerrain lifts pet parked at (820, 1043) straight up to y=932 (antiSinkLifts >= 1)
  //    AND keeps a pet parked on the left flank (320, 1043) on leftFlank without teleporting sideways!
  const prevNoComposerTerrain = terrainMod.extractOrcaTerrain(buildR15ComposerDoc({ includeComposer: false }));
  const underComposerPet = {
    sessionId: 'sink-dragon',
    species: 'dragon',
    stage: 'working',
    x: 820,
    y: 1043,
    surfaceId: 'floor:status-bar',
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    inJumpArc: false,
    inDrop: false,
    route: null,
  };
  const leftFlankPet = {
    sessionId: 'flank-cat',
    species: 'cat',
    stage: 'working',
    x: 320,
    y: 1043,
    surfaceId: 'floor:status-bar',
    surfaceKind: 'floor',
    surfaceOrientation: 'floor',
    inJumpArc: false,
    inDrop: false,
    route: null,
  };
  const recSummary = terrainMod.reconcilePetsWithTerrain([underComposerPet, leftFlankPet], prevNoComposerTerrain, terrain);
  assert.ok(recSummary.antiSinkLifts >= 1, `Expected antiSinkLifts >= 1, got ${recSummary.antiSinkLifts}`);
  assert.equal(underComposerPet.y, 932, 'Pet parked under newly mounted composer must lift cleanly to y=932');
  assert.equal(underComposerPet.surfaceId, 'floor:composer-0');
  assert.equal(underComposerPet.x, 820, 'Anti-sink lift must preserve X rather than teleporting sideways to a flank');
  assert.equal(leftFlankPet.x, 320, 'Pet on unobstructed left flank must stay at x=320');
  assert.equal(leftFlankPet.y, 1043);
  assert.equal(leftFlankPet.surfaceId, leftFlank.id);
});

test('Gate 4.12 (Stage 9 P2-4): Zero-graze leap_over clearance — 0px AABB overlap on EVERY frame of ascent, apex, descent & touchdown', () => {
  const terrain = terrainMod.extractOrcaTerrain(createMockOrcaDoc());
  const compFloor = terrain.floors.find((f) => f.role === 'composer'); // x=428..1232, y=850

  const scenarios = [
    { moverSp: 'cat', blockerSp: 'dragon', dir: 1, edgeGap: 24 },
    { moverSp: 'cat', blockerSp: 'dragon', dir: -1, edgeGap: 24 },
    { moverSp: 'cat', blockerSp: 'dragon', dir: 1, edgeGap: 17 },
    { moverSp: 'cat', blockerSp: 'whale', dir: 1, edgeGap: 20 },
    { moverSp: 'clawd', blockerSp: 'dragon', dir: 1, edgeGap: 20 },
    { moverSp: 'clawd', blockerSp: 'whale', dir: 1, edgeGap: 20 },
  ];

  for (const sc of scenarios) {
    const volA = terrainMod.SPECIES_VOLUME[sc.moverSp];
    const volB = terrainMod.SPECIES_VOLUME[sc.blockerSp];
    const halfSum = (volA.w + volB.w) * 0.5;
    const blockerX = 800;
    const startX = blockerX - sc.dir * (halfSum + sc.edgeGap);

    const blocker = {
      sessionId: `blk-${sc.blockerSp}`,
      x: blockerX,
      y: compFloor.y1,
      species: sc.blockerSp,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
    };
    const mover = {
      sessionId: `mov-${sc.moverSp}`,
      x: startX,
      y: compFloor.y1,
      species: sc.moverSp,
      surfaceId: compFloor.id,
      surfaceKind: 'floor',
      surfaceOrientation: 'floor',
    };

    const bypass = terrainMod.planCollisionBypass(mover, blocker, terrain, sc.dir, { occupiedPets: [blocker] });
    assert.equal(bypass.kind, 'leap_over', `${sc.moverSp} over ${sc.blockerSp} (dir=${sc.dir}) must plan leap_over`);
    assert.ok(bypass.apexY >= terrain.tabBarY + 20, `Apex (${bypass.apexY.toFixed(1)}) must remain safely below tabBarY + 20`);
    const farDist = sc.dir * (bypass.endX - blockerX);
    assert.ok(
      farDist >= halfSum + 22 - 1,
      `${sc.moverSp} over ${sc.blockerSp} far-side landing margin must be >= 22px, got ${(farDist - halfSum).toFixed(1)}px`
    );

    const blkBox = terrainMod.getPetBoundingBox(blocker);
    const sim = { ...mover, waypointIdx: 0, segElapsed: 0, animTime: 0 };
    let frames = 0;
    let arrived = false;
    for (let step = 0; step < 300; step += 1) {
      const res = terrainMod.advanceAlongRoute(sim, bypass.route, 0.01, sc.moverSp, { terrain });
      frames += 1;
      const curBox = terrainMod.getPetBoundingBox({
        x: sim.x,
        y: sim.y,
        species: sc.moverSp,
        surfaceOrientation: 'floor',
      });
      const ov = terrainMod.boxesOverlap(curBox, blkBox, 0);
      assert.equal(
        ov.overlaps,
        false,
        `Zero-graze violation for ${sc.moverSp} leaping over ${sc.blockerSp} (dir=${sc.dir}, gap=${sc.edgeGap}) at frame ${frames} (t=${(frames * 0.01).toFixed(2)}s): x=${sim.x.toFixed(1)}, y=${sim.y.toFixed(1)}, overlap=(${ov.overlapX.toFixed(2)}x${ov.overlapY.toFixed(2)})`
      );
      if (res.arrived) {
        arrived = true;
        break;
      }
    }
    assert.equal(arrived, true, `${sc.moverSp} leap_over ${sc.blockerSp} must complete cleanly`);
    assert.equal(sim.x, bypass.endX);
    assert.equal(sim.y, bypass.endY);
  }
});

test('Gate 4.13 (Stage 10): Sidebar-interior hsplit exclusion, shallow tab-bar protection, Whale upward-only rim bob & tall-composer heavy roam step-up', () => {
  // Build real-world 1870x1168 Orca Desktop mock DOM reproducing live probe findings:
  // - left sidebar x=[0, 455], right inspector x=[1500, 1870]
  // - shallow top tab bar y=[0, 36]
  // - sidebar-interior divider [0, 454, y=495], right-panel divider [1502, 1868, y=520]
  // - partially crossing narrow divider [0, 520, y=600] (clipped width 61 < 100 -> discarded)
  // - partially crossing wide divider [200, 1600, y=560] (clipped to [459, 1496] -> kept!)
  // - genuine workspace divider [470, 1480, y=420] -> kept!
  // - tall 162px carved multiline composer x=[580, 1340], y=[980, 1130] above statusBarY=1142 (rise=162px!)
  function buildLive1870Doc({ includeWorkspaceSplit = true, leftCollapsed = false } = {}) {
    const vw = 1870;
    const vh = 1168;
    const makeEl = (tag, { attrs = {}, className = '', rect = null } = {}) => {
      const attrMap = new Map(Object.entries(attrs));
      const children = [];
      return {
        tagName: tag.toUpperCase(),
        className,
        parentNode: null,
        children,
        _rect: rect,
        getAttribute(k) {
          if (k === 'class') return this.className;
          return attrMap.has(k) ? String(attrMap.get(k)) : null;
        },
        hasAttribute(k) {
          if (k === 'class') return Boolean(this.className);
          return attrMap.has(k);
        },
        appendChild(child) {
          child.parentNode = this;
          children.push(child);
          return child;
        },
        getBoundingClientRect() {
          if (!this._rect) return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
          const { x, y, width, height } = this._rect;
          return { x, y, left: x, top: y, width, height, right: x + width, bottom: y + height };
        },
        matchesSingle(sel) {
          let rest = sel.trim();
          if (!rest) return false;
          if (/\s+/.test(rest)) {
            const parts = rest.split(/\s+/);
            const leaf = parts[parts.length - 1];
            if (!this.matchesSingle(leaf)) return false;
            let anc = this.parentNode;
            const parentSel = parts.slice(0, -1).join(' ');
            while (anc) {
              if (anc.matchesSingle && anc.matchesSingle(parentSel)) return true;
              anc = anc.parentNode;
            }
            return false;
          }
          const tagM = /^([a-z][a-z0-9-]*)/i.exec(rest);
          if (tagM) {
            if (this.tagName !== tagM[1].toUpperCase()) return false;
            rest = rest.slice(tagM[0].length);
          }
          const attrRe = /\[([^=\]*~]+)(?:(\*?=)"([^"]*)")?\]/g;
          let am;
          while ((am = attrRe.exec(rest))) {
            const k = am[1];
            const op = am[2];
            const val = am[3];
            if (!this.hasAttribute(k)) return false;
            if (op === '=' && this.getAttribute(k) !== val) return false;
            if (op === '*=' && !String(this.getAttribute(k) || '').includes(val)) return false;
          }
          rest = rest.replace(attrRe, '');
          const clsRe = /\.([A-Za-z0-9_-]+)/g;
          const classes = String(this.className || '').split(/\s+/).filter(Boolean);
          let cm;
          while ((cm = clsRe.exec(rest))) {
            if (!classes.includes(cm[1])) return false;
          }
          return true;
        },
        querySelectorAll(selector) {
          const parts = String(selector || '').split(',').map((s) => s.trim()).filter(Boolean);
          const out = [];
          const walk = (node) => {
            for (const child of node.children) {
              if (parts.some((p) => child.matchesSingle(p))) out.push(child);
              walk(child);
            }
          };
          walk(this);
          return out;
        },
        querySelector(selector) {
          return this.querySelectorAll(selector)[0] || null;
        },
      };
    };

    const rootEl = makeEl('div', { attrs: { id: 'root' }, rect: { x: 0, y: 0, width: vw, height: vh } });
    const tabBar = makeEl('div', {
      className: 'bg-tab-bar',
      rect: { x: leftCollapsed ? 0 : 455, y: 0, width: leftCollapsed ? vw : vw - 455, height: 36 },
    });
    tabBar.appendChild(makeEl('div', {
      attrs: { role: 'tab', 'data-project-key': 'proj-live', 'data-tab-id': 'tab-live' },
      rect: { x: 640, y: 4, width: 180, height: 32 },
    }));
    rootEl.appendChild(tabBar);

    if (!leftCollapsed) {
      rootEl.appendChild(makeEl('aside', {
        attrs: { 'data-app-left-column': '1' },
        className: 'bg-worktree-sidebar',
        rect: { x: 0, y: 0, width: 455, height: 1142 },
      }));
    }
    rootEl.appendChild(makeEl('aside', {
      attrs: { 'data-right-sidebar-panel': '1' },
      className: 'bg-sidebar',
      rect: { x: 1500, y: 36, width: 370, height: 1106 },
    }));

    // 1) Sidebar-interior horizontal divider (MUST be excluded!)
    rootEl.appendChild(makeEl('div', {
      attrs: { 'data-sidebar-bots-resize-handle': '1', 'aria-orientation': 'horizontal' },
      rect: { x: 0, y: 495, width: 454, height: 4 },
    }));
    // 2) Right-panel-interior horizontal divider (MUST be excluded!)
    rootEl.appendChild(makeEl('div', {
      attrs: { role: 'separator', 'aria-orientation': 'horizontal' },
      rect: { x: 1502, y: 520, width: 366, height: 4 },
    }));
    // 3) Partially crossing narrow divider (clipped width 520 - 459 = 61 < 100 -> MUST be discarded!)
    rootEl.appendChild(makeEl('div', {
      attrs: { role: 'separator', 'aria-orientation': 'horizontal' },
      rect: { x: 0, y: 600, width: 520, height: 4 },
    }));
    if (includeWorkspaceSplit) {
      // 4) Partially crossing wide divider (MUST be clipped cleanly to [459, 1496]!)
      rootEl.appendChild(makeEl('div', {
        attrs: { role: 'separator', 'aria-orientation': 'horizontal' },
        rect: { x: 200, y: 560, width: 1400, height: 4 },
      }));
      // 5) Genuine workspace-interior horizontal divider (MUST be kept!)
      rootEl.appendChild(makeEl('div', {
        attrs: { role: 'separator', 'aria-orientation': 'horizontal' },
        rect: { x: 470, y: 420, width: 1010, height: 4 },
      }));
    }

    // Tall 162px carved multiline composer: y=980..1130 above statusBarY=1142 (rise = 162px!)
    rootEl.appendChild(makeEl('div', {
      attrs: { 'data-native-chat-dock': '1' },
      className: 'bg-chat-composer-surface',
      rect: { x: 580, y: 980, width: 760, height: 150 },
    }));
    rootEl.appendChild(makeEl('footer', {
      attrs: { 'data-orca-status-bar': '1' },
      rect: { x: 0, y: 1142, width: vw, height: 26 },
    }));

    return {
      documentElement: { clientWidth: vw, clientHeight: vh },
      defaultView: { innerWidth: vw, innerHeight: vh, devicePixelRatio: 1.5 },
      querySelectorAll: (sel) => rootEl.querySelectorAll(sel),
      querySelector: (sel) => rootEl.querySelector(sel),
    };
  }

  // --- (a) Sidebar-interior horizontal dividers excluded; crossing clipped; genuine workspace splits kept ---
  const terrain = terrainMod.extractOrcaTerrain(buildLive1870Doc({ includeWorkspaceSplit: true }));
  const hSplits = terrain.floors.filter((f) => f.role === 'splitDivider');
  assert.equal(hSplits.length, 2, `Expected exactly 2 valid workspace hsplits, got ${hSplits.map((s) => `${s.id}[${s.x1}..${s.x2}@${s.y1}]`).join(', ')}`);
  assert.equal(hSplits.some((f) => f.y1 === 495), false, 'Left-sidebar-interior hsplit (y=495) must be excluded');
  assert.equal(hSplits.some((f) => f.y1 === 520), false, 'Right-panel-interior hsplit (y=520) must be excluded');
  assert.equal(hSplits.some((f) => f.y1 === 600), false, 'Narrow clipped hsplit (<100px) must be discarded');
  const clippedSplit = hSplits.find((f) => f.y1 === 560);
  assert.ok(clippedSplit, 'Wide partially-crossing divider (y=560) must be kept after clipping');
  assert.equal(clippedSplit.x1, 459, 'Partially crossing divider must clip left to sidebarRightX + 4 = 459');
  assert.equal(clippedSplit.x2, 1496, 'Partially crossing divider must clip right to rightPanelLeftX - 4 = 1496');
  const workspaceSplit = hSplits.find((f) => f.y1 === 420);
  assert.ok(workspaceSplit && workspaceSplit.x1 === 470 && workspaceSplit.x2 === 1480, 'Genuine workspace hsplit must be kept verbatim');

  // --- (b) Shallow floor:tab-bar (y1=36 < 56) excluded from roam/drop/resting targets, kept for spawn drop & homing ---
  const tabFloor = terrain.floors.find((f) => f.id === 'floor:tab-bar');
  assert.ok(tabFloor && tabFloor.y1 === 36);
  assert.equal(tabFloor.shallowTop, true);
  assert.equal(tabFloor.roamable, false);
  const roamFloors = terrainMod.getRoamableFloors(terrain);
  assert.equal(roamFloors.some((f) => f.id === 'floor:tab-bar'), false, 'getRoamableFloors must exclude shallow y=36 tab bar');

  // Drag hover & drop near top of screen (900, 20) must NOT land on shallow y=36 tab bar!
  const topHover = terrainMod.detectDragHoverPreview({ x: 900, y: 20 }, { sessionId: 'c1', species: 'cat' }, [], terrain);
  assert.equal(topHover.kind, 'floor');
  assert.notEqual(topHover.surfaceId, 'floor:tab-bar');
  assert.ok(topHover.y >= 56, `Top-edge drag hover must target a non-shallow workspace floor (got y=${topHover.y})`);

  const topDrop = terrainMod.computeDragReleaseTarget({ x: 900, y: 20 }, { vx: 0, vy: 10 }, { sessionId: 'c1', species: 'cat' }, [], terrain);
  assert.equal(topDrop.kind, 'toss_fall');
  assert.notEqual(topDrop.targetFloorId, 'floor:tab-bar');
  assert.ok(topDrop.targetFloorY >= 56);

  // Autonomous roam routes must refuse shallow floor:tab-bar (both terrestrial & Pi), while spawn drop OFF tab-bar works!
  const catRoamToTab = terrainMod.computeTerrainRoute(
    terrain,
    { x: 900, y: 980, surfaceId: 'floor:composer-0' },
    { x: 900, y: 36, surfaceId: 'floor:tab-bar' },
    'cat',
    { mode: 'roam' }
  );
  assert.equal(catRoamToTab.reachable, false, 'Autonomous roam must NOT route onto shallow y=36 floor:tab-bar');

  const piRoamToTab = terrainMod.computeTerrainRoute(
    terrain,
    { x: 900, y: 500 },
    { x: 900, y: 36, surfaceId: 'floor:tab-bar' },
    'pi',
    { mode: 'roam' }
  );
  assert.equal(piRoamToTab.reachable, false, 'Pi autonomous roam must NOT land on shallow y=36 floor:tab-bar');

  // Top-edge SPAWNING emergence: dropping OFF floor:tab-bar down to floor:composer-0 works even with NO mid-screen hsplit!
  const noSplitTerrain = terrainMod.extractOrcaTerrain(buildLive1870Doc({ includeWorkspaceSplit: false, leftCollapsed: true }));
  const spawnDrop = terrainMod.computeTerrainRoute(
    noSplitTerrain,
    { x: 900, y: 36, surfaceId: 'floor:tab-bar' },
    { x: 900, y: 980, surfaceId: 'floor:composer-0' },
    'cat',
    { mode: 'roam' }
  );
  assert.equal(spawnDrop.reachable, true, 'Pet emerging from shallow floor:tab-bar must cleanly drop onto floor:composer-0');
  assert.ok(spawnDrop.waypoints.some((w) => w.edgeType === 'drop'));

  // Collapsed-sidebar HOMING to top-tab portal still works cleanly!
  const topPortal = terrainMod.resolveHomePortal(noSplitTerrain, 'proj-live');
  assert.equal(topPortal.edge, 'top');
  assert.equal(topPortal.y, 36);
  const homingToTop = terrainMod.computeTerrainRoute(
    noSplitTerrain,
    { x: 900, y: 980, surfaceId: 'floor:composer-0' },
    { x: topPortal.x, y: topPortal.y },
    'clawd',
    { mode: 'homing' }
  );
  assert.equal(homingToTop.reachable, true, 'HOMING to collapsed-sidebar top-tab portal must remain reachable');

  // --- (c) R16 P2-1: Whale upward-only swim bob (maxDipBelowFloor <= 0) & clean arrival/stop rim snap ---
  const compFloor = terrain.floors.find((f) => f.id === 'floor:composer-0'); // y1 = 980
  const whaleWalkRoute = terrainMod.computeTerrainRoute(
    terrain,
    { x: compFloor.x1 + 30, y: compFloor.y1, surfaceId: compFloor.id },
    { x: compFloor.x2 - 30, y: compFloor.y1, surfaceId: compFloor.id },
    'whale',
    { mode: 'roam' }
  );
  assert.equal(whaleWalkRoute.reachable, true);
  const whaleMover = {
    x: compFloor.x1 + 30,
    y: compFloor.y1,
    vx: 0,
    vy: 0,
    waypointIdx: 0,
    segElapsed: 0,
    cruiseSpeed: terrainMod.SPECIES_PHYSICS.whale.speed,
    animTime: 0,
    surfaceId: compFloor.id,
    surfaceKind: 'floor',
  };
  let maxDipBelowFloor = 0;
  let minWhaleY = Infinity;
  let whaleArrived = false;
  for (let i = 0; i < 1200; i += 1) {
    whaleMover.animTime += 0.05;
    const res = terrainMod.advanceAlongRoute(whaleMover, whaleWalkRoute, 0.05, 'whale', { terrain });
    maxDipBelowFloor = Math.max(maxDipBelowFloor, whaleMover.y - compFloor.y1);
    minWhaleY = Math.min(minWhaleY, whaleMover.y);
    if (res.arrived) {
      whaleArrived = true;
      break;
    }
  }
  assert.equal(whaleArrived, true, 'Whale must complete composer walk');
  assert.ok(maxDipBelowFloor <= 0, `Whale swim bob must NEVER dip below floor.y1 (maxDip=${maxDipBelowFloor.toFixed(3)}px)`);
  assert.ok(compFloor.y1 - minWhaleY >= 2.0, `Whale must still gently bob upward above rim (lift=${(compFloor.y1 - minWhaleY).toFixed(2)}px)`);
  assert.equal(whaleMover.y, compFloor.y1, 'Whale must snap cleanly to exact floor.y1 upon arrival');

  // Even if stopped mid-bob with a stale offset, stationary advanceAlongRoute(..., null) snaps cleanly back to floor.y1
  whaleMover.y = compFloor.y1 - 1.75;
  terrainMod.advanceAlongRoute(whaleMover, null, 0.05, 'whale', { terrain });
  assert.equal(whaleMover.y, compFloor.y1, 'Stationary Whale must snap cleanly to exact floor.y1');

  // --- (d) R16 P2-3: Dragon & Whale cross tall 162px carved composer during normal ROAM (and visit composer ledge!) ---
  const statusFlanks = terrain.floors.filter((f) => f.role === 'statusBar');
  const leftFlank = statusFlanks.find((f) => f.x2 < compFloor.x1);
  const rightFlank = statusFlanks.find((f) => f.x2 === 1870);
  assert.ok(leftFlank && rightFlank, 'Tall 162px composer must carve status bar into left & right flanks');
  assert.equal(leftFlank.x1, 457, 'Left status-bar flank must stay outside left sidebar (455 + 2 = 457)');
  assert.equal(leftFlank.y1 - compFloor.y1, 162, 'Composer rise above status bar must be 162px');
  assert.ok(compFloor.roamWeight > leftFlank.roamWeight, 'Composer floor must carry healthy roam weight above statusBar');

  for (const sp of ['dragon', 'whale']) {
    // 1) Direct flank -> composer roam target
    const upRoute = terrainMod.computeTerrainRoute(
      terrain,
      { x: 480, y: 1142, surfaceId: leftFlank.id },
      { x: 960, y: 980, surfaceId: compFloor.id },
      sp,
      { mode: 'roam' }
    );
    assert.equal(upRoute.reachable, true, `${sp} on left flank must be able to roam UP onto tall 162px composer`);
    if (sp === 'dragon') {
      assert.equal(upRoute.waypoints.some((w) => w.edgeType === 'jump'), false, 'Dragon step-up must NEVER emit jump edgeType');
    }

    // 2) Full cross-composer left-flank -> right-flank roam route
    const crossRoute = terrainMod.computeTerrainRoute(
      terrain,
      { x: 480, y: 1142, surfaceId: leftFlank.id },
      { x: 1420, y: 1142, surfaceId: rightFlank.id },
      sp,
      { mode: 'roam' }
    );
    assert.equal(crossRoute.reachable, true, `${sp} must traverse tall 162px carved composer across flanks in roam mode`);
    assert.ok(crossRoute.waypoints.some((w) => w.surfaceId === compFloor.id), `${sp} cross route must walk over floor:composer-0`);

    const mover = {
      x: 480,
      y: 1142,
      vx: 0,
      vy: 0,
      waypointIdx: 0,
      segElapsed: 0,
      cruiseSpeed: terrainMod.SPECIES_PHYSICS[sp].speed,
      animTime: 0,
      surfaceId: leftFlank.id,
      surfaceKind: 'floor',
    };
    let maxStep = 0;
    let arrived = false;
    for (let tick = 0; tick < 3000; tick += 1) {
      const px = mover.x;
      const py = mover.y;
      mover.animTime += 0.05;
      const res = terrainMod.advanceAlongRoute(mover, crossRoute, 0.05, sp, { terrain });
      maxStep = Math.max(maxStep, Math.hypot(mover.x - px, mover.y - py));
      if (res.arrived) {
        arrived = true;
        break;
      }
    }
    assert.equal(arrived, true, `${sp} must complete tall-composer cross roam`);
    assert.ok(Math.hypot(mover.x - 1420, mover.y - 1142) <= 2);
    assert.ok(maxStep < 45, `${sp} must step cleanly over 162px composer without teleporting (maxStep=${maxStep.toFixed(1)}px)`);
  }
});

test('Gate 4.14 (Stage 12): Right-panel composer pane-aware clamping, left-sidebar composer exclusion, status-bar workspace clamp & Pi aerial workspace minX', () => {
  function buildStage12RealWindowDoc({ includeMainComposer = true, includeLeftComposer = true, includeNarrowStub = true, leftCollapsed = false } = {}) {
    const vw = 1870;
    const vh = 1168;
    const makeEl = (tag, { attrs = {}, className = '', rect = null } = {}) => {
      const attrMap = new Map(Object.entries(attrs));
      const children = [];
      return {
        tagName: tag.toUpperCase(),
        className,
        parentNode: null,
        children,
        _rect: rect,
        getAttribute(k) {
          if (k === 'class') return this.className;
          return attrMap.has(k) ? String(attrMap.get(k)) : null;
        },
        hasAttribute(k) {
          if (k === 'class') return Boolean(this.className);
          return attrMap.has(k);
        },
        appendChild(child) {
          child.parentNode = this;
          children.push(child);
          return child;
        },
        getBoundingClientRect() {
          if (!this._rect) return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
          const { x, y, width, height } = this._rect;
          return { x, y, left: x, top: y, width, height, right: x + width, bottom: y + height };
        },
        matchesSingle(sel) {
          let rest = sel.trim();
          if (!rest) return false;
          if (/\s+/.test(rest)) {
            const parts = rest.split(/\s+/);
            const leaf = parts[parts.length - 1];
            if (!this.matchesSingle(leaf)) return false;
            let anc = this.parentNode;
            const parentSel = parts.slice(0, -1).join(' ');
            while (anc) {
              if (anc.matchesSingle && anc.matchesSingle(parentSel)) return true;
              anc = anc.parentNode;
            }
            return false;
          }
          const tagM = /^([a-z][a-z0-9-]*)/i.exec(rest);
          if (tagM) {
            if (this.tagName !== tagM[1].toUpperCase()) return false;
            rest = rest.slice(tagM[0].length);
          }
          const attrRe = /\[([^=\]*~]+)(?:(\*?=)"([^"]*)")?\]/g;
          let am;
          while ((am = attrRe.exec(rest))) {
            const k = am[1];
            const op = am[2];
            const val = am[3];
            if (!this.hasAttribute(k)) return false;
            if (op === '=' && this.getAttribute(k) !== val) return false;
            if (op === '*=' && !String(this.getAttribute(k) || '').includes(val)) return false;
          }
          rest = rest.replace(attrRe, '');
          const clsRe = /\.([A-Za-z0-9_-]+)/g;
          const classes = String(this.className || '').split(/\s+/).filter(Boolean);
          let cm;
          while ((cm = clsRe.exec(rest))) {
            if (!classes.includes(cm[1])) return false;
          }
          return true;
        },
        querySelectorAll(selector) {
          const parts = String(selector || '').split(',').map((s) => s.trim()).filter(Boolean);
          const out = [];
          const walk = (node) => {
            for (const child of node.children) {
              if (parts.some((p) => child.matchesSingle(p))) out.push(child);
              walk(child);
            }
          };
          walk(this);
          return out;
        },
        querySelector(selector) {
          return this.querySelectorAll(selector)[0] || null;
        },
      };
    };

    const rootEl = makeEl('div', { attrs: { id: 'root' }, rect: { x: 0, y: 0, width: vw, height: vh } });
    rootEl.appendChild(makeEl('div', {
      className: 'bg-tab-bar',
      rect: { x: leftCollapsed ? 0 : 455, y: 0, width: leftCollapsed ? vw : vw - 455, height: 36 },
    }));
    if (!leftCollapsed) {
      rootEl.appendChild(makeEl('aside', {
        attrs: { 'data-app-left-column': '1' },
        className: 'bg-worktree-sidebar',
        rect: { x: 0, y: 0, width: 455, height: 1142 },
      }));
    }
    // Right Items detail panel at x=1286..1870
    rootEl.appendChild(makeEl('aside', {
      attrs: { 'data-right-sidebar-panel': '1' },
      className: 'bg-sidebar',
      rect: { x: 1286, y: 36, width: 584, height: 1106 },
    }));

    // 1) Left-sidebar composer (MUST be excluded!)
    if (includeLeftComposer && !leftCollapsed) {
      rootEl.appendChild(makeEl('div', {
        attrs: { 'data-native-chat-dock': '1' },
        className: 'bg-chat-composer-surface',
        rect: { x: 10, y: 980, width: 410, height: 80 },
      }));
    }
    // 2) Corrupt narrow stub straddling left sidebar border (clamped width < 100px -> MUST be discarded!)
    if (includeNarrowStub && !leftCollapsed) {
      rootEl.appendChild(makeEl('div', {
        attrs: { 'data-native-chat-dock': '1' },
        rect: { x: 400, y: 800, width: 140, height: 60 },
      }));
    }
    // 3) Main workspace composer (x=560..1200, y=980..1130)
    if (includeMainComposer) {
      rootEl.appendChild(makeEl('div', {
        attrs: { 'data-native-chat-dock': '1' },
        className: 'bg-chat-composer-surface',
        rect: { x: 560, y: 980, width: 640, height: 150 },
      }));
    }
    // 4) Real right-panel "评论" comment box (x=1306..1850, y=1074..1131, width=544, height=57)
    rootEl.appendChild(makeEl('div', {
      attrs: { 'data-native-chat-dock': '1' },
      className: 'bg-chat-composer-surface',
      rect: { x: 1306, y: 1074, width: 544, height: 57 },
    }));

    rootEl.appendChild(makeEl('footer', {
      attrs: { 'data-orca-status-bar': '1' },
      rect: { x: 0, y: 1142, width: vw, height: 26 },
    }));

    return {
      documentElement: { clientWidth: vw, clientHeight: vh },
      defaultView: { innerWidth: vw, innerHeight: vh, devicePixelRatio: 1.5 },
      querySelectorAll: (sel) => rootEl.querySelectorAll(sel),
      querySelector: (sel) => rootEl.querySelector(sel),
    };
  }

  // --- (1) Both main workspace composer & right-panel comment box extracted cleanly; left-sidebar composer & narrow stub excluded ---
  const terrain = terrainMod.extractOrcaTerrain(buildStage12RealWindowDoc());
  const composers = terrain.floors.filter((f) => f.role === 'composer');
  assert.equal(composers.length, 2, `Expected 2 valid composers (workspace + rightPanel), got ${composers.map((c) => `${c.id}[${c.x1}..${c.x2}]`).join(', ')}`);

  // Main workspace composer gets floor:composer-0
  const mainComp = composers.find((c) => c.id === 'floor:composer-0');
  assert.ok(mainComp && mainComp.pane === 'workspace');
  assert.ok(mainComp.x1 >= 463 && mainComp.x2 <= 1278 && mainComp.length >= 600, `Main composer corrupted: [${mainComp.x1}, ${mainComp.x2}]`);

  // Right-panel comment box produces a clean ~528px rim (>= 500px, NOT a 48px stub!)
  const rightComp = composers.find((c) => c.pane === 'rightPanel');
  assert.ok(rightComp, 'Right-panel comment composer must be extracted cleanly');
  assert.ok(rightComp.length >= 500, `Right-panel comment composer must be >= 500px wide (NOT a 48px stub!), got ${rightComp.length}px [${rightComp.x1}..${rightComp.x2}]`);
  assert.ok(rightComp.x1 >= 1294 && rightComp.x2 <= 1862, `Right-panel rim must clamp cleanly to [1294, 1862], got [${rightComp.x1}, ${rightComp.x2}]`);
  assert.equal(rightComp.y1, 1074);

  // Zero composer floors inside left sidebar!
  assert.equal(composers.some((c) => c.x2 <= 463), false, 'Left-sidebar composer must be excluded');
  assert.equal(composers.some((c) => c.length < 100), false, 'No composer fragment < 100px may ever be emitted');

  // --- (2) Right-panel comment box with NO main composer preserves main workspace status bar! ---
  const termWithRightPanel = terrainMod.extractOrcaTerrain(buildStage12RealWindowDoc({ includeMainComposer: false }));
  const termStatus = termWithRightPanel.floors.filter((f) => f.role === 'statusBar');
  assert.equal(termStatus.length, 1, 'Main workspace status bar must remain intact when only right-panel comment box is open');
  assert.equal(termStatus[0].id, 'floor:status-bar');
  assert.ok(termStatus[0].x1 >= 457 && termStatus[0].x2 === 1292 && termStatus[0].length >= 800,
    `Main workspace status bar must span [457, 1292], got [${termStatus[0].x1}, ${termStatus[0].x2}]`);

  // --- (3) Ground floor:status-bar starts >= sidebarRightX when sidebar is open, and all segments >= 60px ---
  const statusFloors = terrain.floors.filter((f) => f.role === 'statusBar');
  assert.ok(statusFloors.length >= 2, 'Unobstructed workspace flanks around main composer should survive');
  for (const sf of statusFloors) {
    assert.ok(sf.x1 >= 455, `Status bar floor ${sf.id} bled into open left sidebar (x1=${sf.x1} < 455)`);
    assert.ok(sf.length >= 60, `Status bar segment ${sf.id} narrower than 60px (${sf.length}px)`);
  }

  // Collapsed sidebar starts status bar cleanly at x1 = 0
  const collapsedTerrain = terrainMod.extractOrcaTerrain(buildStage12RealWindowDoc({ leftCollapsed: true, includeMainComposer: false }));
  const collapsedSb = collapsedTerrain.floors.find((f) => f.role === 'statusBar');
  assert.equal(collapsedSb.x1, 0, 'Collapsed sidebar must allow status bar from x1 = 0');

  // --- (4) Flying Pi autonomous cruise/roam/work stays >= sidebarRightX + 24 (actually >= sidebarRightX + 32 = 487), while HOMING stays unconstrained! ---
  assert.equal(terrainMod.getAerialWorkspaceMinX(terrain), 487);
  for (const mode of ['roam', 'work', 'attention']) {
    const piCruise = terrainMod.computeTerrainRoute(
      terrain,
      { x: 820, y: 600 },
      { x: 176, y: 809 }, // target deep inside left sidebar!
      'pi',
      { mode }
    );
    assert.equal(piCruise.reachable, true);
    for (let i = 0; i < piCruise.waypoints.length; i += 1) {
      const wp = piCruise.waypoints[i];
      assert.ok(
        wp.x >= 455 + 24,
        `Pi autonomous ${mode} waypoint ${i} entered left sidebar (x=${wp.x.toFixed(1)} < ${455 + 24})`
      );
    }
  }

  // Reconcile also nudges airborne roaming Pi out of left sidebar, while leaving homing/spawning unconstrained!
  const roamPi = { sessionId: 'pi-roam', species: 'pi', stage: 'post_review_roaming', surfaceKind: 'air', x: 176, y: 809, route: null };
  const homingPi = { sessionId: 'pi-home', species: 'pi', stage: 'homing', surfaceKind: 'air', x: 455, y: 260, route: null };
  terrainMod.reconcilePetsWithTerrain([roamPi, homingPi], terrain, terrain);
  assert.ok(roamPi.x >= 455 + 32, `Roaming airborne Pi must stay out of left sidebar (x=${roamPi.x})`);
  assert.equal(homingPi.x, 455, 'Homing Pi must remain free to reach wall:left-sidebar portal');

  // Pi HOMING route to wall:left-sidebar portal (455, 260) remains 100% unconstrained
  const piHoming = terrainMod.computeTerrainRoute(
    terrain,
    { x: 820, y: 600 },
    { x: 455, y: 260 },
    'pi',
    { mode: 'homing' }
  );
  const lastHomeWp = piHoming.waypoints[piHoming.waypoints.length - 1];
  assert.equal(lastHomeWp.x, 455, 'Pi HOMING must reach exact left-sidebar portal x=455');
});
