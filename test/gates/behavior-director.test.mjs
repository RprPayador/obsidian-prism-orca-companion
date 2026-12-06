// Gate 5: Deep Behavior & Emotion Choreography Engine (Strict Session-State Binding, Calm Cadence, 100% Vendor Validity & Full Lifecycle Coverage)
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const directorMod = require(path.join(ROOT, 'src', 'runtime', 'orca-behavior-director.js'));
const dualRig = require(path.join(ROOT, 'vendor', 'dual-mascot-rig.js'));
const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));
const faithful32 = require(path.join(ROOT, 'vendor', 'faithful-32px-originals.js'));

function createTracking2DCtx() {
  let fillRects = 0;
  let paintedArea = 0;
  return {
    get fillRects() { return fillRects; },
    get paintedArea() { return paintedArea; },
    fillStyle: '#000',
    imageSmoothingEnabled: false,
    clearRect() {},
    fillRect(x, y, w, h) {
      if (w > 0 && h > 0) {
        fillRects += 1;
        paintedArea += w * h;
      }
    },
  };
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

test('Gate 5.1: 100% vendor pose & symbol validity across all 5 species + zero render throws + browser global export', () => {
  const { CATALOG } = directorMod;
  const piValidSet = new Set([...piRig.ALL_POSE_KEYS, ...piRig.IDLE_POSE_KEYS]);
  const dualSyms = new Set(Object.keys(dualRig.SYMS));

  assert.equal(CATALOG.allBasePoses.length, 57, 'Catalog must contain all 57 real base poses');
  for (const pose of CATALOG.allBasePoses) {
    assert.ok(piValidSet.has(pose), `Base pose "${pose}" missing from pi-hummingbird-rig.js`);
  }
  for (const sym of CATALOG.syms) {
    assert.ok(dualSyms.has(sym), `Symbol "${sym}" missing from dual-mascot-rig.js SYMS`);
  }

  let renderedPairs = 0;
  for (const species of CATALOG.speciesList) {
    const spCat = CATALOG.species[species];
    const allPosesToCheck = [...spCat.poses, ...spCat.idleVariants];
    for (const pose of allPosesToCheck) {
      const ctx = createTracking2DCtx();
      if (species === 'pi') {
        assert.ok(piValidSet.has(pose), `Pi pose "${pose}" is not in pi-hummingbird-rig`);
        const res = piRig.drawPiHummingbird(ctx, pose, 4, 14, 20, 1, { clipTick: 4, sym: 'spark' });
        assert.ok(res && Array.isArray(res.grid) && res.grid.length === 32, `Pi failed to resolve 32x32 grid for "${pose}"`);
        assert.ok(ctx.fillRects > 20, `Pi rendered empty canvas for "${pose}"`);
      } else {
        const resolved32 = faithful32.resolveActor32(species, pose, 4, { rig: dualRig, clipTick: 4, sym: 'spark' });
        assert.ok(resolved32 && Array.isArray(resolved32.grid) && resolved32.grid.length === 54, `faithful32 failed for ${species}/${pose}`);
        faithful32.drawActorFrom16Origin(ctx, species, pose, 4, 7, 15, 1, { rig: dualRig, clipTick: 4 });
        assert.ok(ctx.fillRects >= 6 && ctx.paintedArea >= 60, `faithful32 rendered empty canvas for ${species}/${pose}`);

        const rawCtx = createTracking2DCtx();
        const base = pose.includes(':') ? pose.slice(0, pose.indexOf(':')) : pose;
        const layers = dualRig.mascotArt.drawMainActor(rawCtx, species, base, 4, 7, 15, 2, { clipTick: 4 });
        assert.ok(layers > 0 && rawCtx.fillRects >= 6 && rawCtx.paintedArea >= 60, `dualRig rendered empty canvas for ${species}/${base}`);
      }
      renderedPairs += 1;
    }
  }
  assert.ok(renderedPairs >= 300, `Expected >=300 verified (species, pose) render pairs, got ${renderedPairs}`);

  // Browser global registration check
  const src = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-behavior-director.js'), 'utf8');
  const sandbox = {
    window: {},
    globalThis: null,
    Math, Number, String, Boolean, Array, Object, Map, Set, Float64Array, RegExp, Error,
  };
  sandbox.globalThis = sandbox.window;
  vm.runInNewContext(`(function(module, exports, require){\n${src}\n})(undefined, undefined, undefined);`, sandbox);
  assert.ok(sandbox.window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__, 'window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__ must register in browser');
  const browserDir = sandbox.window.__ORCA_PRISM_BEHAVIOR_DIRECTOR__.createBehaviorDirector({ seed: 11 });
  const out = browserDir.resolveBehavior({ sessionId: 'b-1', species: 'dragon', stage: 'working' }, { toolName: 'run_command', command: 'npm run build' }, {}, 0.1);
  assert.equal(out.pose, 'dragonFlame');
  browserDir.reset();
});

test('Gate 5.2: Strict session-state & command-intent binding, semantic thinkingText refinement, zero cloned lockstep & recovery/completion arcs', () => {
  // 1) Verify exact tightened 17 ACTIVITY_REPERTOIRES & exported matrix (incl. runningInspect & runningSync)
  const R = directorMod.ACTIVITY_REPERTOIRES;
  assert.deepEqual([...R.thinking], ['tilt', 'gaze', 'slashLearnBulb']);
  assert.deepEqual([...R.reading], ['readAlong', 'gaze', 'lookNod']);
  assert.deepEqual([...R.searching], ['gaze', 'peek', 'readAlong']);
  assert.deepEqual([...R.writing], ['write', 'polish']);
  assert.deepEqual([...R.responding], ['letter', 'write', 'chatGreet']);
  assert.deepEqual([...R.running], ['slashBoost', 'slashGoal', 'polish']);
  assert.deepEqual([...R.runningInspect], ['gaze', 'slashGrill', 'readAlong', 'peek']);
  assert.deepEqual([...R.runningSync], ['carry', 'letter', 'slashBoost', 'polish']);
  assert.deepEqual([...R.runningHeavy], ['dragonFlame', 'whaleSpout', 'slashBoost', 'slashGoal', 'onFire']);
  assert.deepEqual([...R.web], ['slashBrowser', 'letter', 'gaze']);
  assert.deepEqual([...R.planning], ['slashPlan', 'slashGoal', 'readAlong']);
  assert.deepEqual([...R.scheduling], ['slashSchedule', 'slashPlan', 'lookNod']);
  assert.deepEqual([...R.compacting], ['slashCompact', 'polish', 'squash']);
  assert.deepEqual([...R.learning], ['slashLearnBulb', 'wow', 'slashLearnBook']);
  assert.deepEqual([...R.grilling], ['slashGrill', 'tilt', 'worry']);
  assert.deepEqual([...R.team], ['slashTeam', 'salute', 'chatGreet']);
  assert.deepEqual([...R.monitoring], ['gaze', 'slashSchedule', 'idle:hover', 'peek']);

  const matrix = directorMod.getStateBehaviorMatrix('cat');
  assert.equal(Object.keys(matrix).length, 17, 'State behavior matrix must expose all 17 working categories');
  assert.equal(matrix.searching.primaryPose, 'gaze');
  assert.equal(matrix.responding.primaryPose, 'letter');
  assert.equal(matrix.writing.primaryPose, 'write');
  assert.equal(matrix.runningInspect.primaryPose, 'gaze');
  assert.equal(matrix.runningSync.primaryPose, 'letter');
  assert.equal(directorMod.getStateBehaviorMatrix('clawd').runningSync.primaryPose, 'carry');

  // 2) Command-intent sub-classification + dedicated categories + concrete tools
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'searching' }).category, 'searching');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'grep_search' }).category, 'searching');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'glob' }).category, 'searching');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'find_by_name' }).category, 'searching');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'responding' }).category, 'responding');
  assert.equal(directorMod.detectActivityCategory({ activityKind: 'replying' }).category, 'responding');
  assert.equal(directorMod.detectActivityCategory({ activityKind: 'streaming' }).category, 'responding');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'read_file' }).category, 'reading');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'search_web' }).category, 'web');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'browser_navigate' }).slashKey, 'slashBrowser');
  assert.equal(directorMod.detectActivityCategory({ slashCommand: '/plan' }).slashKey, 'slashPlan');
  assert.equal(directorMod.detectActivityCategory({ slashCommand: '/compact' }).slashKey, 'slashCompact');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'memory_save' }).category, 'learning');
  assert.equal(directorMod.detectActivityCategory({ subagentCount: 2 }).category, 'team');
  assert.equal(directorMod.detectActivityCategory({ workingMode: 'monitoring' }).category, 'monitoring');

  // Running command intent sub-classification (Inspect vs Heavy vs Sync vs General)
  assert.equal(directorMod.detectActivityCategory({ toolName: 'run_command', command: 'node -e "console.log(probe)"' }).category, 'runningInspect');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'execute', command: 'git status' }).category, 'runningInspect');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'run_command', command: 'Get-Content test/gates/behavior-director.test.mjs' }).category, 'runningInspect');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'run_command', command: 'node -e "fetch(\'http://127.0.0.1:9222/json\')"' }).category, 'runningInspect');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'run_command', command: 'biliup upload promo_video.mp4' }).category, 'runningSync');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'run_command', command: 'git fetch origin' }).category, 'runningSync');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'execute', command: 'npm install' }).category, 'runningSync');
  const heavyTest = directorMod.detectActivityCategory({ toolName: 'run_command', command: 'npm run test' });
  assert.equal(heavyTest.category, 'running');
  assert.equal(heavyTest.intensity, 'heavy');
  const heavyColab = directorMod.detectActivityCategory({ toolName: 'execute', command: 'python scripts/dispatch_colab.py --gpu l4' });
  assert.equal(heavyColab.category, 'running');
  assert.equal(heavyColab.intensity, 'heavy');
  const plainRun = directorMod.detectActivityCategory({ toolName: 'run_command', command: 'npm run dev' });
  assert.equal(plainRun.category, 'running');
  assert.equal(plainRun.intensity, 'normal');

  // 2b) Semantic thinkingText / reasoningText intent extraction (ONLY when no concrete tool is active!)
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: 'Fix clipping overlap bug causing 503 error' }).category, 'grilling');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: '排查气泡穿模和重叠报错问题' }).category, 'grilling');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: 'Design a clean layout architecture plan with 3 steps' }).category, 'planning');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: '规划整体方案设计步骤' }).category, 'planning');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: 'Inspect and verify pixel frame alignment' }).category, 'reading');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: '逐帧核验对比渲染检查结果' }).category, 'reading');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: 'Eureka! Found the root cause!' }).category, 'learning');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: '原来根因在这里，定位到了！' }).category, 'learning');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: 'Summarize and explain the answer to reply' }).category, 'responding');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: '整理总结汇报内容准备回复' }).category, 'responding');
  assert.equal(directorMod.detectActivityCategory({ actionKind: 'thinking', thinkingText: 'Just reflecting quietly for a moment' }).category, 'thinking');
  // Concrete tools NEVER get overridden by thinkingText!
  assert.equal(directorMod.detectActivityCategory({ toolName: 'edit_file', actionKind: 'writing', thinkingText: 'Fix overlap bug' }).category, 'writing');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'read_file', actionKind: 'reading', thinkingText: 'Eureka! Found root cause!' }).category, 'reading');
  assert.equal(directorMod.detectActivityCategory({ toolName: 'grep_search', actionKind: 'searching', thinkingText: 'Planning architecture' }).category, 'searching');

  // 3) Strict deterministic primary pose on fresh entry across MULTIPLE seeds + calm 5.2-8.5s per-pet working rhythm
  const primaryChecks = [
    [{ activityKind: 'thinking' }, 'tilt'],
    [{ activityKind: 'reading', toolName: 'read_file' }, 'readAlong'],
    [{ activityKind: 'searching', toolName: 'grep_search' }, 'gaze'],
    [{ activityKind: 'writing', toolName: 'edit_file' }, 'write'],
    [{ activityKind: 'responding' }, 'letter'],
    [{ activityKind: 'running', toolName: 'run_command', command: 'echo ok' }, 'slashBoost'],
    [{ activityKind: 'running', toolName: 'run_command', command: 'node -e "probe()"' }, 'gaze'],
    [{ activityKind: 'running', toolName: 'run_command', command: 'git push origin main' }, 'letter'],
    [{ activityKind: 'running', toolName: 'run_command', command: 'python dispatch_colab.py' }, 'slashGoal'],
    [{ toolName: 'browser_navigate' }, 'slashBrowser'],
    [{ slashCommand: '/plan' }, 'slashPlan'],
    [{ slashCommand: '/schedule' }, 'slashSchedule'],
    [{ slashCommand: '/compact' }, 'slashCompact'],
    [{ slashCommand: '/learn' }, 'slashLearnBook'],
    [{ slashCommand: '/grill' }, 'slashGrill'],
    [{ subagentCount: 2 }, 'slashTeam'],
    [{ workingMode: 'monitoring' }, 'gaze'],
  ];

  for (const seed of [1, 42, 999, 2026]) {
    const d = directorMod.createBehaviorDirector({ seed });
    for (let i = 0; i < primaryChecks.length; i += 1) {
      const [act, expectedPrimary] = primaryChecks[i];
      const res = d.resolveBehavior({ sessionId: `det-${seed}-${i}`, species: 'cat', stage: 'working' }, act, {}, 0.1);
      assert.equal(res.pose, expectedPrimary, `Seed ${seed}: expected deterministic primary "${expectedPrimary}" for ${JSON.stringify(act)}, got "${res.pose}"`);
      assert.ok(res.beatRemainingSec >= 5.2 && res.beatRemainingSec <= 8.5, `Working beat duration must be calm 5.2-8.5s, got ${res.beatRemainingSec}s`);
    }
  }

  // 4) ZERO Cloned Lockstep Proof:
  //    4a) Two Antigravity cats running different shell commands (bot:小叽 node probe vs D:\剪辑 python dispatch_colab) get DIFFERENT poses & timings!
  const antiLockDir = directorMod.createBehaviorDirector({ seed: 2026 });
  const catProbe = { sessionId: 'bot:小叽', species: 'cat', stage: 'working' };
  const catColab = { sessionId: 'D:\\剪辑', species: 'cat', stage: 'working' };
  const actProbe = { toolName: 'execute', actionKind: 'running', command: 'node -e "console.log(probe)"' };
  const actColab = { toolName: 'execute', actionKind: 'running', command: 'python scripts/dispatch_colab.py --gpu l4' };
  const rProbe0 = antiLockDir.resolveBehavior(catProbe, actProbe, {}, 0.1);
  const rColab0 = antiLockDir.resolveBehavior(catColab, actColab, {}, 0.1);
  assert.equal(rProbe0.pose, 'gaze');
  assert.equal(rColab0.pose, 'slashGoal');
  assert.notEqual(rProbe0.pose, rColab0.pose, 'Probe cat vs Colab cat must display distinct poses');
  assert.notEqual(rProbe0.beatRemainingSec, rColab0.beatRemainingSec, 'Two cats must have distinct per-pet beat durations');

  //    4b) Two Antigravity cats thinking different thoughts get distinct semantic poses
  const catThinkA = { sessionId: 'think-cat-1', species: 'cat', stage: 'working' };
  const catThinkB = { sessionId: 'think-cat-2', species: 'cat', stage: 'working' };
  const tA = antiLockDir.resolveBehavior(catThinkA, { actionKind: 'thinking', thinkingText: 'Fix bubble overlap bug' }, {}, 0.1);
  const tB = antiLockDir.resolveBehavior(catThinkB, { actionKind: 'thinking', thinkingText: 'Eureka! Found the root cause!' }, {}, 0.1);
  assert.equal(tA.pose, 'slashGrill');
  assert.equal(tB.pose, 'slashLearnBulb');

  //    4c) Even two cats in the SAME multi-pose category diverge in timing & Beat 2+ sequence (never 0->1->0->1 lockstep!)
  const sameCat1 = { sessionId: 'same-cat-alpha', species: 'cat', stage: 'working' };
  const sameCat2 = { sessionId: 'same-cat-beta', species: 'cat', stage: 'working' };
  const sameAct = { toolName: 'run_command', command: 'git status' }; // runningInspect: 4 poses
  const seq1 = [];
  const seq2 = [];
  const dur1 = new Set();
  const dur2 = new Set();
  let prevBeat1 = 0;
  let prevBeat2 = 0;
  for (let t = 0; t < 60; t += 0.5) {
    const o1 = antiLockDir.resolveBehavior(sameCat1, sameAct, {}, 0.5);
    const o2 = antiLockDir.resolveBehavior(sameCat2, sameAct, {}, 0.5);
    if (o1.beatSeq !== prevBeat1) {
      seq1.push(o1.pose);
      dur1.add(o1.beatRemainingSec);
      prevBeat1 = o1.beatSeq;
    }
    if (o2.beatSeq !== prevBeat2) {
      seq2.push(o2.pose);
      dur2.add(o2.beatRemainingSec);
      prevBeat2 = o2.beatSeq;
    }
    assert.ok(R.runningInspect.includes(o1.pose) && R.runningInspect.includes(o2.pose), 'Sustained poses must stay inside runningInspect repertoire');
  }
  assert.equal(seq1[0], 'gaze');
  assert.equal(seq2[0], 'gaze');
  assert.ok(seq1.length >= 6 && seq2.length >= 6);
  // Check zero back-to-back repeats in sustained work sequences and divergence in timing/sequence
  for (let i = 1; i < seq1.length; i += 1) assert.notEqual(seq1[i], seq1[i - 1]);
  for (let i = 1; i < seq2.length; i += 1) assert.notEqual(seq2[i], seq2[i - 1]);
  assert.notDeepEqual(seq1, seq2, `Two pets in same category must diverge on Beat 2+ instead of cloned lockstep: ${seq1.join(',')} vs ${seq2.join(',')}`);
  assert.notEqual([...dur1][0], [...dur2][0], 'Two pets must not switch in lockstep at identical intervals');

  // Calm idle/rest beat durations (4.2-6.8s)
  const dir = directorMod.createBehaviorDirector({ seed: 2026 });
  const restOut = dir.resolveBehavior({ sessionId: 'calm-rest', species: 'cat', stage: 'post_review_resting' }, {}, {}, 0.1);
  assert.ok(restOut.beatRemainingSec >= 4.2 && restOut.beatRemainingSec <= 6.8, `Resting beat must be calm 4.2-6.8s, got ${restOut.beatRemainingSec}s`);

  // 5) Thinking -> Writing epiphany lightbulb flash -> deterministic 'write' -> editJustFinished micro-bounce
  const catPet = { sessionId: 'cat-1', species: 'cat', stage: 'working' };
  const bThink = dir.resolveBehavior(catPet, { activityKind: 'thinking' }, {}, 0.1);
  assert.equal(bThink.pose, 'tilt');
  const bEpiphany = dir.resolveBehavior(catPet, { activityKind: 'writing', toolName: 'edit_file' }, {}, 0.1);
  assert.equal(bEpiphany.pose, 'slashLearnBulb', 'Thinking -> Writing transition must trigger lightbulb epiphany');
  assert.equal(bEpiphany.emotionBadge, 'eureka');

  const bWrite = dir.resolveBehavior(catPet, { activityKind: 'writing', toolName: 'edit_file' }, {}, 2.0);
  assert.equal(bWrite.pose, 'write', 'After epiphany, writing must settle deterministically on primary pose "write"');
  const bEditDone = dir.resolveBehavior(catPet, { activityKind: 'writing', editJustFinished: true }, {}, 0.1);
  assert.equal(bEditDone.beatKind, 'work_edit_done');
  assert.equal(bEditDone.emotionBadge, 'pride');

  // 6) Species power signatures on heavy build/test runs
  const dHeavy = dir.resolveBehavior(
    { sessionId: 'drg-1', species: 'dragon', stage: 'working' },
    { toolName: 'run_command', command: 'cargo build --release', intensity: 'heavy' },
    {},
    0.1
  );
  assert.equal(dHeavy.pose, 'dragonFlame', 'Codex Dragon must fire dragonFlame on heavy build run');
  assert.equal(dHeavy.emotionBadge, 'power');

  const wHeavy = dir.resolveBehavior(
    { sessionId: 'whl-1', species: 'whale', stage: 'working' },
    { toolName: 'run_command', command: 'npm run test', intensity: 'heavy' },
    {},
    0.1
  );
  assert.equal(wHeavy.pose, 'whaleSpout', 'Blue Whale must trigger whaleSpout on heavy test run');

  // 7) Attention (Approval, Question, Error Distress Arc) -> Resilient Recovery Bounce!
  const clPet = { sessionId: 'cl-1', species: 'clawd', stage: 'attention' };
  const bApprove = dir.resolveBehavior(clPet, { status: 'approval' }, {}, 0.1);
  assert.equal(bApprove.emotionBadge, 'approval');
  assert.equal(bApprove.sym, 'q');

  const bQuest = dir.resolveBehavior({ ...clPet, sessionId: 'cl-q' }, { status: 'question' }, {}, 0.1);
  assert.equal(bQuest.emotionBadge, 'question');
  assert.equal(bQuest.sym, 'q');

  const bErr1 = dir.resolveBehavior({ sessionId: 'err-1', species: 'dragon', stage: 'attention' }, { status: 'error', errorType: 'rate_limit' }, {}, 0.1);
  assert.equal(bErr1.pose, 'siren', 'Initial error attention must trigger siren alert');
  assert.equal(bErr1.emotionBadge, 'alert');

  dir.resolveBehavior({ sessionId: 'err-1', species: 'dragon', stage: 'attention' }, { status: 'error', errorType: 'rate_limit' }, {}, 1.2);
  const bErr2 = dir.resolveBehavior({ sessionId: 'err-1', species: 'dragon', stage: 'attention' }, { status: 'error', errorType: 'rate_limit' }, {}, 1.2);
  assert.equal(bErr2.emotionBadge, 'frustrated', 'Sustained error must escalate to fiery frustration');
  assert.ok(['dragonFlame', 'onFire', 'angry'].includes(bErr2.pose));

  const bRecov = dir.resolveBehavior({ sessionId: 'err-1', species: 'dragon', stage: 'working' }, { activityKind: 'writing' }, {}, 0.1);
  assert.equal(bRecov.beatKind, 'error_recovery');
  assert.equal(bRecov.emotionBadge, 'resilient');
  assert.equal(bRecov.sym, 'spark');

  // 8) Completion variety: Grand multi-beat vs Quick vs Interrupted sigh
  const grandPet = { sessionId: 'g-1', species: 'dragon', stage: 'completed_unread' };
  const g0 = dir.resolveBehavior(grandPet, { turnDurationSec: 35, toolTypesCount: 3 }, {}, 0.1);
  assert.equal(g0.pose, 'cheerSticks');
  const g1 = dir.resolveBehavior(grandPet, { turnDurationSec: 35, toolTypesCount: 3 }, {}, 2.0);
  assert.equal(g1.pose, 'spinHop');
  const g2 = dir.resolveBehavior(grandPet, { turnDurationSec: 35, toolTypesCount: 3 }, {}, 2.0);
  assert.equal(g2.emotionBadge, 'pride');
  const g3 = dir.resolveBehavior(grandPet, { turnDurationSec: 35, toolTypesCount: 3 }, {}, 2.5);
  assert.equal(g3.beatKind, 'completion_unread_calm');

  const intr = dir.resolveBehavior(
    { sessionId: 'i-1', species: 'cat', stage: 'completed_unread' },
    { interrupted: true, status: 'cancelled' },
    {},
    0.1
  );
  assert.equal(intr.emotionBadge, 'sigh');
  assert.notEqual(intr.pose, 'cheerSticks');
  assert.ok(['yawn', 'worry', 'sulk', 'flat', 'squash'].includes(intr.pose));
});

test('Gate 5.3: 100% pose (57/57) & emotion (25/25) reachability coverage across ALL 5 species + strictly 0 back-to-back idle repeats', () => {
  const dir = directorMod.createBehaviorDirector({
    seed: 20261204,
    beatDurationScale: 0.25, // fast simulation showcase while exercising default anti-lockstep working cycles
    coverageBoost: true,
  });
  const trace = [];
  const lastSeqPerPet = new Map();

  function stepPet(pet, activity = {}, worldCtx = {}, dt = 1.8) {
    const prevSeq = lastSeqPerPet.get(pet.sessionId) || 0;
    const out = dir.resolveBehavior(pet, activity, worldCtx, dt);
    const isNewIdleBeat = Boolean(out.isIdleBeat && out.beatSeq !== prevSeq);
    trace.push({
      species: out.species,
      pose: out.pose,
      emotionBadge: out.emotionBadge,
      stage: pet.stage,
      beatKind: out.beatKind,
      isNewIdleBeat,
    });
    lastSeqPerPet.set(pet.sessionId, out.beatSeq);
    return out;
  }

  for (const species of directorMod.CATALOG.speciesList) {
    const id = `sim-${species}`;
    const basePet = { sessionId: id, species, stage: 'spawning' };

    // 1. Spawning
    stepPet({ ...basePet, stage: 'spawning' }, {}, {}, 0.4);

    // 2. All 17 live conversation working categories & concrete tools (incl. runningInspect, runningSync, thinkingText semantics)
    const workPhases = [
      { activityKind: 'thinking' },
      { activityKind: 'thinking', thinkingText: 'Fix overlap clipping bug' },
      { activityKind: 'thinking', thinkingText: 'Eureka! Found the root cause!' },
      { activityKind: 'reading', toolName: 'read_file' },
      { activityKind: 'searching', toolName: 'grep_search' },
      { activityKind: 'writing', toolName: 'edit_file' },
      { activityKind: 'writing', toolName: 'edit_file', editJustFinished: true },
      { activityKind: 'responding' },
      { activityKind: 'running', toolName: 'run_command', command: 'npm run dev' },
      { activityKind: 'running', toolName: 'run_command', command: 'node -e "probe()"' },
      { activityKind: 'running', toolName: 'run_command', command: 'npm install' },
      { activityKind: 'running', toolName: 'run_command', command: 'npm run build', intensity: 'heavy' },
      { activityKind: 'web', toolName: 'browser_navigate' },
      { activityKind: 'planning', slashCommand: '/plan' },
      { activityKind: 'planning', slashCommand: '/goal' },
      { activityKind: 'scheduling', slashCommand: '/schedule' },
      { activityKind: 'compacting', slashCommand: '/compact' },
      { activityKind: 'learning', slashCommand: '/learn' },
      { activityKind: 'learning', slashCommand: '/learnbulb' },
      { activityKind: 'grilling', slashCommand: '/grill' },
      { activityKind: 'team', subagentCount: 2 },
      { workingMode: 'monitoring' },
    ];
    for (const act of workPhases) {
      for (let b = 0; b < 7; b += 1) {
        stepPet({ ...basePet, stage: 'working' }, act, {}, 2.0);
      }
    }

    // 3. Attention: approval, question, full error distress arc -> resilient recovery
    for (let b = 0; b < 4; b += 1) stepPet({ ...basePet, stage: 'attention' }, { status: 'approval' }, {}, 2.0);
    for (let b = 0; b < 4; b += 1) stepPet({ ...basePet, stage: 'attention' }, { status: 'question' }, {}, 2.0);
    for (let b = 0; b < 10; b += 1) stepPet({ ...basePet, stage: 'attention' }, { status: 'error', errorType: 'rate_limit' }, {}, 2.0);
    stepPet({ ...basePet, stage: 'working' }, { activityKind: 'writing' }, {}, 1.0);

    // 4. Completions: grand, quick, and interrupted
    for (let b = 0; b < 5; b += 1) stepPet({ ...basePet, stage: 'completed_unread' }, { turnDurationSec: 40, toolTypesCount: 4 }, {}, 1.6);
    stepPet({ ...basePet, stage: 'working' }, { activityKind: 'thinking' }, {}, 1.0);
    for (let b = 0; b < 4; b += 1) stepPet({ ...basePet, stage: 'completed_unread' }, { turnDurationSec: 5 }, {}, 1.6);
    stepPet({ ...basePet, stage: 'working' }, { activityKind: 'thinking' }, {}, 1.0);
    for (let b = 0; b < 4; b += 1) stepPet({ ...basePet, stage: 'completed_unread' }, { interrupted: true }, {}, 1.6);

    // 5. Post-review roaming & resting + ledge edge-dangling + night sip + affiliated/unaffiliated encounters + petting!
    for (let m = 0; m < 6; m += 1) {
      stepPet({ ...basePet, stage: 'post_review_roaming', isMoving: true, vx: 30 }, {}, {}, 1.6);
    }
    stepPet({ ...basePet, stage: 'post_review_roaming', isMoving: false }, {}, { nearLedgeEdge: true }, 2.0);
    stepPet({ ...basePet, stage: 'post_review_roaming', isMoving: false }, {}, { nearLedgeEdge: true }, 2.0);

    for (let r = 0; r < 48; r += 1) {
      stepPet({ ...basePet, stage: 'post_review_roaming', isMoving: false }, {}, {}, 2.0);
    }
    for (let r = 0; r < 44; r += 1) {
      stepPet({ ...basePet, stage: 'post_review_resting', isMoving: false }, {}, { hourOfDay: r < 12 ? 22 : 14 }, 2.0);
    }

    for (let e = 0; e < 8; e += 1) {
      stepPet(
        { ...basePet, stage: 'post_review_roaming' },
        {},
        { encounter: { peerId: `peer-${e}`, affiliated: e < 5 } },
        2.0
      );
    }

    assert.equal(dir.triggerInteraction(id, 'pet'), true);
    stepPet({ ...basePet, stage: 'post_review_roaming' }, {}, {}, 0.2);

    // 6. Homing & 7. Retiring
    stepPet({ ...basePet, stage: 'homing', isMoving: true }, {}, {}, 1.2);
    stepPet({ ...basePet, stage: 'retiring', retireSubphase: 'farewell' }, {}, {}, 0.4);
    stepPet({ ...basePet, stage: 'retiring', retireSubphase: 'sliding' }, {}, {}, 0.6);
  }

  const report = dir.getCoverageReport();
  const evalReport = directorMod.evaluatePoseCoverage(trace);

  assert.equal(report.overall.covered, 57, `Expected 57/57 overall poses, missing: [${report.overall.missing.join(', ')}]`);
  assert.equal(report.overall.ratio, 1);
  assert.equal(evalReport.overall.covered, 57, `evaluatePoseCoverage missing: [${evalReport.overall.missing.join(', ')}]`);

  assert.equal(report.emotions.covered, directorMod.EMOTIONS_CATALOG.length, `Missing emotions: [${report.emotions.missing.join(', ')}]`);
  assert.equal(report.backToBackIdleRepeats, 0, 'Must have strictly ZERO back-to-back idle repeats');
  assert.equal(evalReport.backToBackIdleRepeats, 0, 'Trace evaluator must verify ZERO back-to-back idle repeats');

  for (const species of directorMod.CATALOG.speciesList) {
    const sp = report.perSpecies[species];
    assert.equal(
      sp.covered,
      sp.total,
      `${species} pose coverage incomplete (${sp.covered}/${sp.total}), missing: [${sp.missing.join(', ')}]`
    );
    assert.equal(
      sp.idleVariantsCovered,
      sp.idleVariantsTotal,
      `${species} idle variant coverage incomplete (${sp.idleVariantsCovered}/${sp.idleVariantsTotal}), missing: [${sp.missingIdleVariants.join(', ')}]`
    );
  }
});

test('Gate 5.4: Affiliated synchronized social beats vs unaffiliated polite nods + ledge edge-dangling', () => {
  const dir = directorMod.createBehaviorDirector({ seed: 99 });

  const pA = dir.resolveBehavior(
    { sessionId: 'alpha-parent', species: 'cat', stage: 'post_review_roaming' },
    {},
    { encounter: { peerId: 'beta-child', affiliated: true } },
    0.1
  );
  const pB = dir.resolveBehavior(
    { sessionId: 'beta-child', species: 'dragon', stage: 'post_review_roaming' },
    {},
    { encounter: { peerId: 'alpha-parent', affiliated: true } },
    0.1
  );
  assert.equal(pA.beatKind, 'social_affiliated');
  assert.equal(pB.beatKind, 'social_affiliated');
  assert.equal(pA.speechBubbleEmoji, '🤝');
  assert.equal(pB.speechBubbleEmoji, '🤝');

  const pU = dir.resolveBehavior(
    { sessionId: 'stranger-1', species: 'clawd', stage: 'post_review_roaming' },
    {},
    { encounter: { peerId: 'stranger-2', affiliated: false } },
    0.1
  );
  assert.equal(pU.beatKind, 'social_unaffiliated');
  assert.ok(['lookNod', 'wave', 'gaze', 'tilt'].includes(pU.pose));

  const edge = dir.resolveBehavior(
    { sessionId: 'edge-cat', species: 'cat', stage: 'post_review_roaming', isMoving: false },
    {},
    { nearLedgeEdge: true },
    0.1
  );
  assert.equal(edge.beatKind, 'edge_dangle');
  assert.ok(edge.pose === 'dangle' || edge.pose === 'balance');
});

test('Gate 5.5: Zero side effects, removePet() 0-leak cleanup & 5/5 verbatim vendor SHA-256 verification', () => {
  const dir = directorMod.createBehaviorDirector({ seed: 7 });
  dir.resolveBehavior({ sessionId: 'tmp-1', species: 'dragon', stage: 'working' }, { activityKind: 'writing' }, {}, 0.1);
  dir.resolveBehavior({ sessionId: 'tmp-2', species: 'pi', stage: 'working' }, { activityKind: 'web' }, {}, 0.1);
  assert.equal(dir.getTrackedPetCount(), 2);

  assert.equal(dir.removePet('tmp-1'), true);
  assert.equal(dir.getTrackedPetCount(), 1);
  assert.equal(dir.removePet('tmp-1'), false);
  assert.equal(dir.removePet('tmp-2'), true);
  assert.equal(dir.getTrackedPetCount(), 0, 'removePet must leave 0 lingering pet states');

  dir.reset();
  assert.equal(dir.getCoverageReport().trackedPets, 0);
  assert.equal(dir.getCoverageReport().overall.covered, 0);

  // Verify 5/5 verbatim vendor SHA-256 hashes remain 100% untouched
  const expected = [
    ['vendor/ripple-core.js', '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2'],
    ['src/runtime/ripple-worker.js', '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39'],
    ['vendor/dual-mascot-rig.js', 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C'],
    ['vendor/pi-hummingbird-rig.js', 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8'],
    ['vendor/faithful-32px-originals.js', 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB'],
  ];
  for (const [rel, hash] of expected) {
    assert.equal(sha256File(path.join(ROOT, rel)), hash, `Vendor SHA-256 drift detected on ${rel}`);
  }
});

test('Gate 5.6 (Stage 8): Drag carry, toss fall, passing maneuvers, 叠叠乐 stack cues, stacked working preservation & base carrier sturdiness', () => {
  const dir = directorMod.createBehaviorDirector({ seed: 202608 });

  // 1) All 5 new INTERACTION_MAP one-shot cues fire exact poses/emotions/syms cleanly
  const cueExpects = [
    ['stack_land', 'balance', 'playful', 'spark'],
    ['stack_cushion', 'squash', 'friendly', 'note'],
    ['stack_wave_hop', 'spinHop', 'celebrate', 'spark'],
    ['toss_land', 'squash', 'resilient', 'note'],
    ['leaped_over', 'wow', 'curious', 'spark'],
  ];
  for (const [kind, pose, emotion, sym] of cueExpects) {
    const id = `cue-${kind}`;
    assert.equal(dir.triggerInteraction(id, kind, { species: 'cat' }), true, `triggerInteraction(${kind}) must succeed`);
    const out = dir.resolveBehavior({ sessionId: id, species: 'cat', stage: 'post_review_roaming' }, {}, {}, 0.1);
    assert.equal(out.pose, pose, `${kind}: expected pose ${pose}, got ${out.pose}`);
    assert.equal(out.emotionBadge, emotion, `${kind}: expected emotion ${emotion}`);
    assert.equal(out.sym, sym, `${kind}: expected sym ${sym}`);
    assert.equal(out.beatKind, `interaction_${kind}`);
  }

  // 2) Priority 1.5: Active mouse dragging -> dangling pose, sweat sym, zero artificial microMotion offset, immediate recovery on release
  const workCat = { sessionId: 'drag-cat', species: 'cat', stage: 'working', dragging: true };
  const dragOut = dir.resolveBehavior(workCat, { toolName: 'edit_file', activityKind: 'writing' }, {}, 0.1);
  assert.equal(dragOut.beatKind, 'drag_carry');
  assert.equal(dragOut.pose, 'dangle');
  assert.equal(dragOut.sym, 'sweat');
  assert.equal(dragOut.emotionBadge, 'playful');
  assert.deepEqual(dragOut.microMotion, { bobY: 0, hopY: 0, leanX: 0, pulseScale: 1, energy: 0.85 });

  // Release drag -> IMMEDIATELY resumes authentic working pose ('write') without waiting for drag beat timer!
  const releasedOut = dir.resolveBehavior({ ...workCat, dragging: false }, { toolName: 'edit_file', activityKind: 'writing' }, {}, 0.1);
  assert.equal(releasedOut.pose, 'write', `Expected immediate recovery to "write" after drag release, got "${releasedOut.pose}"`);

  // 3) Priority 1.6: Toss / Gravity fall -> Pi uses idle:hover, terrestrial pets use jiggle/balance with bang sym
  const piFall = dir.resolveBehavior({ sessionId: 'fall-pi', species: 'pi', stage: 'post_review_roaming', inTossFall: true }, {}, {}, 0.1);
  assert.equal(piFall.beatKind, 'toss_fall');
  assert.equal(piFall.pose, 'idle:hover');
  assert.equal(piFall.sym, 'bang');
  assert.equal(piFall.emotionBadge, 'playful');

  const dragonFall = dir.resolveBehavior({ sessionId: 'fall-drg', species: 'dragon', stage: 'working', inTossFall: true }, { activityKind: 'writing' }, {}, 0.1);
  assert.equal(dragonFall.beatKind, 'toss_fall');
  assert.ok(dragonFall.pose === 'jiggle' || dragonFall.pose === 'balance');
  assert.equal(dragonFall.sym, 'bang');

  // 4) Priority 1.7: Passing maneuvers (leap_over, polite_pass_yield, polite_pass_go)
  const leapOut = dir.resolveBehavior(
    { sessionId: 'pass-leap', species: 'cat', stage: 'post_review_roaming', passingState: { mode: 'leap_over' } },
    {},
    {},
    0.1
  );
  assert.equal(leapOut.beatKind, 'collision_leap_over');
  assert.ok(leapOut.pose === 'spinHop' || leapOut.pose === 'walk');
  assert.equal(leapOut.sym, 'spark');

  const yieldOut = dir.resolveBehavior(
    { sessionId: 'pass-yield', species: 'clawd', stage: 'post_review_roaming', passingState: { mode: 'polite_pass_yield', yieldPose: 'peek' } },
    {},
    {},
    0.1
  );
  assert.equal(yieldOut.beatKind, 'collision_yield');
  assert.equal(yieldOut.pose, 'peek');
  assert.equal(yieldOut.sym, 'note');
  assert.equal(yieldOut.emotionBadge, 'friendly');

  const yieldDefaultOut = dir.resolveBehavior(
    { sessionId: 'pass-yield-def', species: 'dragon', stage: 'post_review_roaming', passingState: { mode: 'polite_pass_yield' } },
    {},
    {},
    0.1
  );
  assert.equal(yieldDefaultOut.beatKind, 'collision_yield');
  assert.equal(yieldDefaultOut.pose, 'squash');

  const passGoOut = dir.resolveBehavior(
    { sessionId: 'pass-go', species: 'whale', stage: 'post_review_roaming', passingState: { mode: 'polite_pass_go' } },
    {},
    {},
    0.1
  );
  assert.equal(passGoOut.beatKind, 'collision_pass_go');
  assert.equal(passGoOut.pose, 'lookNod');
  assert.equal(passGoOut.sym, '');
  assert.equal(passGoOut.emotionBadge, 'friendly');

  // 5) CRITICAL: Stacked rider (stackIndex > 0) preserves authentic working / attention / completed_unread poses!
  const stackedWork = dir.resolveBehavior(
    { sessionId: 'stk-work', species: 'cat', stage: 'working', stackIndex: 1 },
    { toolName: 'edit_file', activityKind: 'writing' },
    {},
    0.1
  );
  assert.equal(stackedWork.pose, 'write', 'Stacked working pet MUST preserve exact session-driven pose');

  const stackedAttn = dir.resolveBehavior(
    { sessionId: 'stk-attn', species: 'dragon', stage: 'attention', stackIndex: 2 },
    { status: 'error', errorType: 'rate_limit' },
    {},
    0.1
  );
  assert.equal(stackedAttn.pose, 'siren', 'Stacked attention pet MUST preserve exact alert pose');

  const stackedDone = dir.resolveBehavior(
    { sessionId: 'stk-done', species: 'clawd', stage: 'completed_unread', stackIndex: 1 },
    { turnDurationSec: 30, toolTypesCount: 3 },
    {},
    0.1
  );
  assert.equal(stackedDone.pose, 'cheerSticks', 'Stacked completed_unread pet MUST preserve celebration pose');

  // 6) Stacked idle rider favors cozy tower-top perched poses (even if base is moving with vx != 0!)
  const allowedPerch = new Set(['balance', 'loaf', 'gaze', 'happy', 'sleep', 'groom', 'idle:breath']);
  const stackedIdlePet = { sessionId: 'stk-idle', species: 'cat', stage: 'post_review_roaming', stackIndex: 1, vx: 30, isMoving: true };
  for (let i = 0; i < 14; i += 1) {
    const out = dir.resolveBehavior(stackedIdlePet, {}, {}, 2.0);
    assert.equal(out.beatKind, 'stack_perch');
    assert.ok(allowedPerch.has(out.pose), `Stacked idle rider emitted non-perch pose "${out.pose}"`);
  }

  // 7) Base carrier (stackAboveId != null) keeps sturdy grounded demeanor while roaming/moving (no flat/sleep/edge_dangle!)
  const carrierPet = { sessionId: 'base-carrier', species: 'cat', stage: 'post_review_roaming', stackIndex: 0, stackAboveId: 'stk-idle', isMoving: false };
  for (let i = 0; i < 20; i += 1) {
    const out = dir.resolveBehavior(carrierPet, {}, { nearLedgeEdge: true }, 2.0);
    assert.notEqual(out.basePose, 'flat', 'Carrier base pet must avoid flat while carrying stack in roaming');
    assert.notEqual(out.basePose, 'sleep', 'Carrier base pet must avoid sleep while carrying stack in roaming');
    assert.notEqual(out.beatKind, 'edge_dangle', 'Carrier base pet must not edge-dangle while carrying a tower');
  }
});

test('Gate 5.7 (Stage 13): Strict Pi Air vs Ground/Stack Pose Separation across ALL stages, tools, alerts, completions, encounters & immediate surface transitions', () => {
  const airAllowed = new Set(directorMod.PI_AIR_ALLOWED_POSES);
  const groundForbidden = new Set(directorMod.PI_GROUND_FORBIDDEN_POSES);
  assert.equal(typeof directorMod.sanitizePiPoseForSurface, 'function');
  assert.ok(airAllowed.has('idle:hover') && airAllowed.has('slashBoost') && airAllowed.has('slashGoal') && airAllowed.has('butterfly'));
  assert.ok(!airAllowed.has('loaf') && !airAllowed.has('sleep') && !airAllowed.has('write') && !airAllowed.has('walk') && !airAllowed.has('plant'));
  assert.ok(groundForbidden.has('idle:hover') && groundForbidden.has('carry') && groundForbidden.has('slashBoost') && groundForbidden.has('dangle'));

  // 1) Unit checks on sanitizePiPoseForSurface
  assert.equal(directorMod.sanitizePiPoseForSurface('loaf', 'air'), 'idle:hover');
  assert.equal(directorMod.sanitizePiPoseForSurface('write', 'air'), 'slashGoal');
  assert.equal(directorMod.sanitizePiPoseForSurface('readAlong', 'air'), 'gaze');
  assert.equal(directorMod.sanitizePiPoseForSurface('slashPlan', 'air'), 'slashLearnBulb');
  assert.equal(directorMod.sanitizePiPoseForSurface('letter', 'air'), 'wave');
  assert.equal(directorMod.sanitizePiPoseForSurface('eat', 'air'), 'butterfly');
  assert.equal(directorMod.sanitizePiPoseForSurface('idle:hover', 'floor', { isMoving: false }), 'idle:crest');
  assert.equal(directorMod.sanitizePiPoseForSurface('idle:hover', 'floor', { isMoving: true }), 'walk');
  assert.equal(directorMod.sanitizePiPoseForSurface('slashBoost', 'floor'), 'slashGoal');
  assert.equal(directorMod.sanitizePiPoseForSurface('carry', 'stack'), 'balance');
  assert.equal(directorMod.sanitizePiPoseForSurface('dangle', 'floor', { dragging: false, nearLedgeEdge: false }), 'balance');
  assert.equal(directorMod.sanitizePiPoseForSurface('dangle', 'floor', { dragging: true }), 'dangle');
  assert.equal(directorMod.sanitizePiPoseForSurface('dangle', 'floor', { nearLedgeEdge: true }), 'dangle');

  // 2) Exhaustive scenario sweep for Pi in AIR vs FLOOR vs STACK
  const dir = directorMod.createBehaviorDirector({ seed: 202613, beatDurationScale: 0.25 });
  const workActs = [
    { activityKind: 'thinking' },
    { activityKind: 'reading', toolName: 'read_file' },
    { activityKind: 'searching', toolName: 'grep_search' },
    { activityKind: 'writing', toolName: 'edit_file' },
    { activityKind: 'writing', toolName: 'edit_file', editJustFinished: true },
    { activityKind: 'responding' },
    { activityKind: 'running', toolName: 'run_command', command: 'npm run dev' },
    { activityKind: 'running', toolName: 'run_command', command: 'git status' },
    { activityKind: 'running', toolName: 'run_command', command: 'npm install' },
    { activityKind: 'running', toolName: 'run_command', command: 'npm run build', intensity: 'heavy' },
    { activityKind: 'web', toolName: 'browser_navigate' },
    { activityKind: 'planning', slashCommand: '/plan' },
    { activityKind: 'planning', slashCommand: '/goal' },
    { activityKind: 'scheduling', slashCommand: '/schedule' },
    { activityKind: 'compacting', slashCommand: '/compact' },
    { activityKind: 'learning', slashCommand: '/learn' },
    { activityKind: 'learning', slashCommand: '/learnbulb' },
    { activityKind: 'grilling', slashCommand: '/grill' },
    { activityKind: 'team', subagentCount: 2 },
    { workingMode: 'monitoring' },
  ];

  const airPosesSeen = new Set();
  const groundPosesSeen = new Set();

  for (const surfaceKind of ['air', 'floor', 'stack']) {
    const petId = `pi-strict-${surfaceKind}`;
    const stackIndex = surfaceKind === 'stack' ? 1 : 0;
    const verifyOut = (out, ctxLabel, allowEdgeDangle = false) => {
      if (surfaceKind === 'air') {
        assert.ok(airAllowed.has(out.pose), `AIR violation [${ctxLabel}]: emitted forbidden pose "${out.pose}"`);
        airPosesSeen.add(out.pose);
      } else {
        const forbidden = groundForbidden.has(out.pose) && !(out.pose === 'dangle' && allowEdgeDangle);
        assert.equal(forbidden, false, `${surfaceKind.toUpperCase()} violation [${ctxLabel}]: emitted forbidden aerial pose "${out.pose}"`);
        groundPosesSeen.add(out.pose);
      }
    };

    // Working categories
    for (const act of workActs) {
      for (let b = 0; b < 4; b += 1) {
        const out = dir.resolveBehavior(
          { sessionId: petId, species: 'pi', stage: 'working', surfaceKind, stackIndex },
          act,
          { surfaceKind },
          2.0
        );
        verifyOut(out, `working:${JSON.stringify(act)}`);
      }
    }
    // Attention (approval, question, error multi-beat arc)
    for (const attn of [{ status: 'approval' }, { status: 'question' }, { status: 'error', errorType: 'crash' }]) {
      for (let b = 0; b < 5; b += 1) {
        const out = dir.resolveBehavior(
          { sessionId: petId, species: 'pi', stage: 'attention', surfaceKind, stackIndex },
          attn,
          { surfaceKind },
          2.0
        );
        verifyOut(out, `attention:${attn.status}`);
      }
    }
    // Completions (grand, quick, interrupted)
    for (const comp of [{ turnDurationSec: 40, toolTypesCount: 4 }, { turnDurationSec: 5 }, { interrupted: true }]) {
      dir.resolveBehavior({ sessionId: petId, species: 'pi', stage: 'working', surfaceKind, stackIndex }, { activityKind: 'thinking' }, { surfaceKind }, 0.5);
      for (let b = 0; b < 5; b += 1) {
        const out = dir.resolveBehavior(
          { sessionId: petId, species: 'pi', stage: 'completed_unread', surfaceKind, stackIndex },
          comp,
          { surfaceKind },
          2.0
        );
        verifyOut(out, `completion:${JSON.stringify(comp)}`);
      }
    }
    // Post-review roaming (moving + stationary) & resting (day + night) & encounters
    for (let m = 0; m < 4; m += 1) {
      const out = dir.resolveBehavior(
        { sessionId: petId, species: 'pi', stage: 'post_review_roaming', surfaceKind, stackIndex, isMoving: true, vx: 40 },
        {},
        { surfaceKind },
        2.0
      );
      verifyOut(out, 'roam_moving');
    }
    for (let r = 0; r < 18; r += 1) {
      const out = dir.resolveBehavior(
        { sessionId: petId, species: 'pi', stage: 'post_review_roaming', surfaceKind, stackIndex, isMoving: false },
        {},
        { surfaceKind },
        2.0
      );
      verifyOut(out, 'roam_stop');
    }
    for (let r = 0; r < 18; r += 1) {
      const out = dir.resolveBehavior(
        { sessionId: petId, species: 'pi', stage: 'post_review_resting', surfaceKind, stackIndex, isMoving: false },
        {},
        { surfaceKind, hourOfDay: r < 6 ? 23 : 14 },
        2.0
      );
      verifyOut(out, 'resting');
    }
    for (let e = 0; e < 8; e += 1) {
      const out = dir.resolveBehavior(
        { sessionId: petId, species: 'pi', stage: 'post_review_roaming', surfaceKind, stackIndex },
        {},
        { surfaceKind, encounter: { peerId: `p-${e}`, affiliated: e < 5 } },
        2.0
      );
      verifyOut(out, 'encounter');
    }
    // Near ledge edge on floor allows dangle cleanly, while in air NEVER triggers grounded-only pose
    const edgeOut = dir.resolveBehavior(
      { sessionId: petId, species: 'pi', stage: 'post_review_roaming', surfaceKind, stackIndex: 0, isMoving: false },
      {},
      { surfaceKind, nearLedgeEdge: true },
      2.0
    );
    verifyOut(edgeOut, 'nearLedgeEdge', surfaceKind !== 'air');
  }

  assert.ok(airPosesSeen.size >= 10, `Airborne Pi must keep expressive variety (>=10 poses), got ${airPosesSeen.size}: ${[...airPosesSeen].join(',')}`);
  assert.ok(groundPosesSeen.size >= 12, `Grounded Pi must keep rich perched variety (>=12 poses), got ${groundPosesSeen.size}: ${[...groundPosesSeen].join(',')}`);

  // 3) Instant surface transition clamp (floor -> air and air -> floor with 0 stale ticks!)
  const transId = 'pi-transition';
  const onFloor = dir.resolveBehavior(
    { sessionId: transId, species: 'pi', stage: 'working', surfaceKind: 'floor' },
    { activityKind: 'writing', toolName: 'edit_file' },
    { surfaceKind: 'floor' },
    0.1
  );
  assert.equal(onFloor.pose, 'write', 'Grounded writing Pi should use write');
  const liftedToAir = dir.resolveBehavior(
    { sessionId: transId, species: 'pi', stage: 'working', surfaceKind: 'air' },
    { activityKind: 'writing', toolName: 'edit_file' },
    { surfaceKind: 'air' },
    0.1
  );
  assert.ok(airAllowed.has(liftedToAir.pose), `Switching floor -> air mid-beat must immediately emit air-safe pose, got "${liftedToAir.pose}"`);
  assert.notEqual(liftedToAir.pose, 'write');

  const landedOnFloor = dir.resolveBehavior(
    { sessionId: transId, species: 'pi', stage: 'post_review_resting', surfaceKind: 'floor' },
    {},
    { surfaceKind: 'floor' },
    0.1
  );
  assert.equal(groundForbidden.has(landedOnFloor.pose), false, `Switching air -> floor must immediately emit ground-safe pose, got "${landedOnFloor.pose}"`);
});

test('Gate 5.8 (Stage 14): Pi Hummingbird True Dual-Stance Rig — Airborne Flapping Hover vs. Grounded Two-Foot Standing & Stage Wiring', () => {
  const airAllowed = directorMod.PI_AIR_ALLOWED_POSES;
  assert.equal(airAllowed.length, 26, 'PI_AIR_ALLOWED_POSES must have all 26 aerial poses');

  // 1) Every airborne pose: shadowW === 0, zero row-29 leg pixels (except explicit dangle/jiggle), and active flapping diff between tick 0 & tick 1!
  for (const poseKey of airAllowed) {
    const r0 = piRig.resolvePose(poseKey, 0, { clipTick: 0, airborne: true });
    const r1 = piRig.resolvePose(poseKey, 1, { clipTick: 1, airborne: true });
    assert.equal(r0.airborne, true, `${poseKey}: expected airborne=true at tick 0`);
    assert.equal(r1.airborne, true, `${poseKey}: expected airborne=true at tick 1`);
    assert.equal(r0.shadowW, 0, `${poseKey} airborne tick 0 must have shadowW === 0`);
    assert.equal(r1.shadowW, 0, `${poseKey} airborne tick 1 must have shadowW === 0`);

    if (poseKey !== 'dangle' && poseKey !== 'jiggle') {
      const row29_0 = (r0.grid[29] || []).join('');
      const row29_1 = (r1.grid[29] || []).join('');
      assert.equal(/[Jj]/.test(row29_0), false, `${poseKey} airborne tick 0 must have zero J/j feet pixels at row 29, got ${row29_0}`);
      assert.equal(/[Jj]/.test(row29_1), false, `${poseKey} airborne tick 1 must have zero J/j feet pixels at row 29, got ${row29_1}`);
    }

    let diffPixels = 0;
    for (let y = 0; y < 32; y += 1) {
      for (let x = 0; x < 32; x += 1) {
        if (r0.grid[y][x] !== r1.grid[y][x]) diffPixels += 1;
      }
    }
    assert.ok(diffPixels >= 8, `${poseKey} airborne must visibly flap wings between tick 0 and tick 1 (diff=${diffPixels})`);
  }

  // 2) idle:hover no longer has a permanently glued pink flower ('P'), while grounded idle:crystal retains bloom on the ground!
  const hoverRes = piRig.resolvePose('idle:hover', 0, { airborne: true });
  const hoverPinkCount = hoverRes.grid.flat().filter((c) => c === 'P').length;
  assert.equal(hoverPinkCount, 0, 'Airborne idle:hover must NOT carry a permanently glued pink flower');
  const crystalRes = piRig.resolvePose('idle:crystal', 0, { airborne: false });
  const crystalPinkCount = crystalRes.grid.flat().filter((c) => c === 'P').length;
  assert.ok(crystalPinkCount >= 4, 'Grounded idle:crystal should render blooming flower on the ground');

  // 3) Grounded two-foot standing poses clearly show standing feet at row y = 29 and shadowW >= 20
  const twoFootGrounded = [
    'idle', 'idle:breath', 'idle:blink', 'idle:crest', 'idle:earL', 'idle:earR', 'idle:crystal',
    'write', 'gaze', 'happy', 'readAlong', 'slashPlan', 'slashGoal', 'tilt', 'cheerSticks',
  ];
  for (const poseKey of twoFootGrounded) {
    const res = piRig.resolvePose(poseKey, 0, { clipTick: 0, airborne: false });
    assert.equal(res.airborne, false, `${poseKey}: expected airborne=false`);
    assert.ok(res.shadowW >= 20, `${poseKey} grounded must have shadowW >= 20, got ${res.shadowW}`);
    const row29 = (res.grid[29] || []).join('');
    // Must contain two distinct foot clusters on row 29 (separated by '.')
    const footClusters = row29.match(/[Jj]+/g) || [];
    assert.ok(footClusters.length >= 2, `${poseKey} grounded must show two distinct feet on row 29, got "${row29}"`);
  }

  // Grounded walk alternates stepping foot lift (tick 0 -> 1 planted foot, tick 2 -> 2 planted feet)
  const walk0 = piRig.resolvePose('walk', 0, { clipTick: 0, airborne: false });
  const walk2 = piRig.resolvePose('walk', 2, { clipTick: 2, airborne: false });
  assert.equal(walk0.shadowW >= 20 && walk2.shadowW >= 20, true, 'Grounded walk must have ground shadow');
  assert.ok(/[Jj]/.test((walk0.grid[29] || []).join('')), 'Grounded walk tick 0 must have planted foot at row 29');
  assert.ok(((walk2.grid[29] || []).join('').match(/[Jj]+/g) || []).length >= 2, 'Grounded walk tick 2 must plant both feet at row 29');

  // 4) Dual-stance shared poses produce genuinely distinct airborne vs grounded silhouettes
  for (const shared of ['gaze', 'happy', 'wave', 'tilt', 'slashGoal', 'siren', 'butterfly', 'salute']) {
    const airG = piRig.resolvePose(shared, 0, { clipTick: 0, airborne: true }).grid;
    const gndG = piRig.resolvePose(shared, 0, { clipTick: 0, airborne: false }).grid;
    let diff = 0;
    for (let y = 0; y < 32; y += 1) {
      for (let x = 0; x < 32; x += 1) {
        if (airG[y][x] !== gndG[y][x]) diff += 1;
      }
    }
    assert.ok(diff >= 40, `Dual-stance pose "${shared}" must visibly differ between airborne and grounded (diff=${diff})`);
  }

  // 5) Ecosystem stage wires drawOpts.airborne, separates LRU sprite cache keys by air/gnd, and keeps airborne wingbeats active during resting
  const stageSrc = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-ecosystem-stage.js'), 'utf8');
  assert.ok(stageSrc.includes('drawOpts.airborne = piAirborne'), 'Stage must wire drawOpts.airborne = piAirborne for Pi');
  assert.ok(stageSrc.includes("const piStanceKey = pet.species === 'pi' ? (piAirborne ? 'air' : 'gnd') : ''"), 'Stage must key sprite cache by air/gnd stance for Pi');
  assert.ok(stageSrc.includes('!piAirborne'), 'Stage must not slow down airborne Pi wingbeats during post_review_resting');
});
