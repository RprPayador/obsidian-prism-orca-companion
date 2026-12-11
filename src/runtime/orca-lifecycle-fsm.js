// Obsidian Prism Orca Companion — 7-Stage Pet Lifecycle FSM, Session/Worker Rules & Affiliation Flocking AI
// Zero external dependencies. Zero internal timers (pure step(dtSec) simulation; 0 memory & 0 timers after retiring).
// Dual-target: Node (CommonJS module.exports) & Browser/Electron (window.__ORCA_PRISM_LIFECYCLE__).
(function (root) {
  'use strict';

  const G = root || (typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
  const M = Math;
  const clamp = (v, lo, hi) => M.max(lo, M.min(hi, v));
  const isFn = (v) => typeof v === 'function';
  const isFin = (v) => typeof v === 'number' && Number.isFinite(v);

  function loadDefaultTerrainPhysics() {
    if (G && G.__ORCA_PRISM_TERRAIN__) return G.__ORCA_PRISM_TERRAIN__;
    if (typeof window !== 'undefined' && window && window.__ORCA_PRISM_TERRAIN__) return window.__ORCA_PRISM_TERRAIN__;
    if (typeof require === 'function') {
      try {
        return require('./orca-terrain-physics.js');
      } catch {}
    }
    return null;
  }

  // ============================================================================
  // 1. Constants, Stages, Priority & Default Config
  // ============================================================================

  const LIFECYCLE_STAGES = Object.freeze({
    SPAWNING: 'spawning',
    WORKING: 'working',
    ATTENTION: 'attention',
    COMPLETED_UNREAD: 'completed_unread',
    POST_REVIEW_ROAMING: 'post_review_roaming',
    POST_REVIEW_RESTING: 'post_review_resting',
    HOMING: 'homing',
    RETIRING: 'retiring',
    RETIRED: 'retired',
  });

  // Stage 9 P2-6: Hoisted module-level species sets (0 per-substep GC allocation!)
  const LIGHT_SPECIES = new Set(['pi', 'cat', 'clawd']);
  const CALM_BASE_SPECIES = new Set(['whale', 'dragon', 'cat']);

  const AFFILIATED_ENCOUNTER_CHOREOGRAPHIES = Object.freeze([
    Object.freeze({ id: 'high_five',    poseA: 'spinHop',    poseB: 'cheerSticks', symA: 'spark', symB: 'note',  dur: 2.0, groundOnly: false }),
    Object.freeze({ id: 'tea_break',    poseA: 'feedCoffee', poseB: 'feedDonut',   symA: 'heart', symB: 'heart', dur: 2.6, groundOnly: true }),
    Object.freeze({ id: 'co_read',      poseA: 'readAlong',  poseB: 'readAlong',   symA: 'spark', symB: 'spark', dur: 2.4, groundOnly: true }),
    Object.freeze({ id: 'groom_rest',   poseA: 'groom',      poseB: 'loaf',        symA: 'heart', symB: 'tilde', dur: 2.4, groundOnly: true }),
    Object.freeze({ id: 'rally_salute', poseA: 'slashTeam',  poseB: 'salute',      symA: 'spark', symB: 'spark', dur: 2.1, groundOnly: false }),
    Object.freeze({ id: 'warm_chat',    poseA: 'chatGreet',  poseB: 'happy',       symA: 'heart', symB: 'heart', dur: 2.2, groundOnly: false }),
    Object.freeze({ id: 'cheer_wave',   poseA: 'wave',       poseB: 'happy',       symA: 'heart', symB: 'spark', dur: 1.9, groundOnly: false }),
  ]);

  const UNAFFILIATED_ENCOUNTER_CHOREOGRAPHIES = Object.freeze([
    Object.freeze({ id: 'polite_nod',   poseA: 'lookNod',    poseB: 'wave',        symA: 'note',  symB: 'note',  dur: 1.9, groundOnly: false }),
    Object.freeze({ id: 'curious_look', poseA: 'tilt',       poseB: 'gaze',        symA: 'q',     symB: 'note',  dur: 2.0, groundOnly: false }),
    Object.freeze({ id: 'surprise_hi',  poseA: 'wow',        poseB: 'salute',      symA: 'spark', symB: 'note',  dur: 1.9, groundOnly: false }),
  ]);

  function resolveSocialPoseForSpecies(species, pose) {
    if (species === 'clawd') {
      if (pose === 'groom') return 'pet';
      if (pose === 'loaf') return 'sleep';
    } else if (species === 'dragon') {
      if (pose === 'loaf') return 'sleep';
    }
    return pose;
  }

  const DEFAULT_CONFIG = Object.freeze({
    maxVisiblePets: 8,
    spawnDurationSec: 0.65,
    celebrationDurationSec: 1.6,
    reviewDwellSec: 2.5,
    roamPhaseEndSec: 20,
    homingFullSec: 40,
    retireFarewellSec: 0.6,
    retireSlideSec: 0.9,
    affiliationCohesionWeight: 0.65,
    affiliationSpacingMin: 44,
    affiliationSpacingMax: 90,
    encounterDistancePx: 66,
    encounterPauseSec: 2.1,
    baseEncounterProb: 0.25,
    affiliatedEncounterMultiplier: 3,
    encounterCooldownSec: 8.0,
    pointerSidestepDistance: 40,
    pointerApproachRadius: 64,
    dispatchCueSec: 0.9,
    ackHopSec: 0.55,
    petBurstSec: 1.4,
    maxSubstepSec: 0.1,
    deferAutoReview: false,
  });

  const WORKING_STATUS_RE = /^(?:working|running|streaming|thinking|executing|active|busy|reading|writing|in_progress)$/;
  const ATTENTION_STATUS_RE = /^(?:attention|waiting|blocked|error|failed|permission|needs_input|needs_approval|approval|question|paused)$/;
  const COMPLETED_STATUS_RE = /^(?:completed|done|succeeded|finished|completed_unread)$/;
  const TERMINAL_SUBAGENT_RE = /^(?:completed|done|succeeded|finished|stopped|idle|retired|cleared|cancelled|failed)$/;

  function easeOutCubic(t) {
    const u = 1 - clamp(t, 0, 1);
    return 1 - u * u * u;
  }

  function easeInCubic(t) {
    const u = clamp(t, 0, 1);
    return u * u * u;
  }

  function createSeededRng(seed = 1337) {
    let a = (Number(seed) || 1337) >>> 0;
    return function nextRng() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = M.imul(a ^ (a >>> 15), 1 | a);
      t = (t + M.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randRange(rng, lo, hi) {
    return lo + rng() * (hi - lo);
  }

  function pairKey(idA, idB) {
    return idA < idB ? `${idA}\x00${idB}` : `${idB}\x00${idA}`;
  }

  function normalizeActivityKind(status, explicitActivity) {
    const a = String(explicitActivity || '').trim().toLowerCase();
    if (
      a === 'reading' ||
      a === 'writing' ||
      a === 'running' ||
      a === 'thinking' ||
      a === 'searching' ||
      a === 'responding' ||
      a === 'browsing' ||
      a === 'planning' ||
      a === 'subagent' ||
      a === 'compacting' ||
      a === 'monitoring'
    ) {
      return a;
    }
    const s = String(status || '').trim().toLowerCase();
    if (s === 'reading') return 'reading';
    if (s === 'writing') return 'writing';
    if (s === 'responding' || s === 'streaming') return 'responding';
    if (s === 'searching') return 'searching';
    if (s === 'running' || s === 'executing') return 'running';
    if (s === 'thinking') return 'thinking';
    return 'thinking';
  }

  function normalizeAttentionKind(status, explicitAttention) {
    const a = String(explicitAttention || '').trim().toLowerCase();
    if (a === 'error' || a === 'permission' || a === 'question' || a === 'waiting') return a;
    const s = String(status || '').trim().toLowerCase();
    if (s === 'error' || s === 'failed') return 'error';
    if (s === 'permission' || s === 'approval' || s === 'needs_approval') return 'permission';
    if (s === 'question' || s === 'needs_input') return 'question';
    return 'waiting';
  }

  function mapStatusToTargetStage(rawStatus, alreadyReviewed = false) {
    const s = String(rawStatus || '').trim().toLowerCase();
    if (!s || WORKING_STATUS_RE.test(s)) return LIFECYCLE_STAGES.WORKING;
    if (ATTENTION_STATUS_RE.test(s)) return LIFECYCLE_STAGES.ATTENTION;
    if (COMPLETED_STATUS_RE.test(s)) {
      return alreadyReviewed ? LIFECYCLE_STAGES.POST_REVIEW_ROAMING : LIFECYCLE_STAGES.COMPLETED_UNREAD;
    }
    if (s === 'roaming' || s === 'post_review_roaming' || s === 'reviewed' || s === 'idle') {
      return LIFECYCLE_STAGES.POST_REVIEW_ROAMING;
    }
    if (s === 'resting' || s === 'post_review_resting') return LIFECYCLE_STAGES.POST_REVIEW_RESTING;
    if (s === 'homing') return LIFECYCLE_STAGES.HOMING;
    if (s === 'retiring') return LIFECYCLE_STAGES.RETIRING;
    return LIFECYCLE_STAGES.WORKING;
  }

  function computeStagePriority(pet) {
    const effStage =
      pet.stage === LIFECYCLE_STAGES.SPAWNING ? (pet.pendingPostSpawnStage || LIFECYCLE_STAGES.WORKING) : pet.stage;
    if (effStage === LIFECYCLE_STAGES.ATTENTION) return 700 + (pet.focused ? 10 : 0);
    if (effStage === LIFECYCLE_STAGES.COMPLETED_UNREAD) return 600 + (pet.focused ? 10 : 0);
    if (effStage === LIFECYCLE_STAGES.WORKING) return 500 + (pet.focused ? 10 : 0);
    if (pet.focused) return 400;
    if (pet.isResident && (effStage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING || effStage === LIFECYCLE_STAGES.POST_REVIEW_RESTING)) {
      return 350;
    }
    if (effStage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING) return 300;
    if (effStage === LIFECYCLE_STAGES.POST_REVIEW_RESTING) return 200;
    if (effStage === LIFECYCLE_STAGES.HOMING) return 100;
    if (effStage === LIFECYCLE_STAGES.RETIRING) return 50;
    return 0;
  }

  function areAffiliated(petA, petB) {
    if (!petA || !petB || petA.sessionId === petB.sessionId) return false;
    const a = petA.affiliation;
    const b = petB.affiliation;
    if (!a || !b) return false;
    if (a.groupId && b.groupId && a.groupId === b.groupId) return true;
    if (a.parentSessionId && a.parentSessionId === petB.sessionId) return true;
    if (b.parentSessionId && b.parentSessionId === petA.sessionId) return true;
    if (a.ownerId && b.ownerId && a.ownerId === b.ownerId && a.ownerKind !== 'user' && b.ownerKind !== 'user') {
      return true;
    }
    return false;
  }

  function resolveWorkingPose(species, activityKind, surfaceKind = null) {
    if (species === 'pi' && surfaceKind === 'air') {
      if (activityKind === 'reading') return 'gaze';
      if (activityKind === 'writing') return 'slashGoal';
      if (activityKind === 'responding') return 'wave';
      if (activityKind === 'searching') return 'gaze';
      if (activityKind === 'browsing') return 'gaze';
      if (activityKind === 'planning') return 'slashLearnBulb';
      if (activityKind === 'subagent') return 'slashTeam';
      if (activityKind === 'compacting') return 'balance';
      if (activityKind === 'monitoring') return 'idle:hover';
      if (activityKind === 'running') return 'slashBoost';
      return 'tilt';
    }
    if (activityKind === 'reading') return 'readAlong';
    if (activityKind === 'writing') return 'write';
    if (activityKind === 'responding') return species === 'pi' ? 'letter' : 'write';
    if (activityKind === 'searching') return species === 'clawd' ? 'peek' : 'gaze';
    if (activityKind === 'browsing') return 'slashBrowser';
    if (activityKind === 'planning') return 'slashPlan';
    if (activityKind === 'subagent') return 'slashTeam';
    if (activityKind === 'compacting') return 'slashCompact';
    if (activityKind === 'monitoring') return 'slashSchedule';
    if (activityKind === 'running') {
      if (species === 'dragon') return 'dragonFlame';
      if (species === 'whale') return 'whaleSpout';
      if (species === 'cat') return 'slashGoal';
      if (species === 'pi' && (surfaceKind === 'floor' || surfaceKind === 'stack')) return 'slashGoal';
      return 'slashBoost';
    }
    // thinking
    return 'slashPlan';
  }

  function resolveRestingPose(species, restVariant, surfaceKind = null) {
    if (species === 'dragon') return restVariant < 0.72 ? 'sleep' : 'yawn';
    if (species === 'cat') return restVariant < 0.35 ? 'catStretch' : restVariant < 0.68 ? 'groom' : 'loaf';
    if (species === 'pi') {
      if (surfaceKind === 'air') {
        if (restVariant < 0.55) return 'idle:hover';
        if (restVariant < 0.80) return 'yawn';
        return 'gaze';
      }
      if (restVariant < 0.35) return 'loaf';
      if (restVariant < 0.65) return 'sleep';
      if (restVariant < 0.85) return 'groom';
      return 'idle:breath';
    }
    if (species === 'clawd') return restVariant < 0.65 ? 'sleep' : 'squash';
    if (species === 'whale') return restVariant < 0.55 ? 'loaf' : 'sleep';
    return 'sleep';
  }

  // ============================================================================
  // 2. Ecosystem Controller Factory
  // ============================================================================

  function createEcosystemController(initialOpts = {}) {
    const terrainPhysics = initialOpts.terrainPhysics || loadDefaultTerrainPhysics();
    if (!terrainPhysics) {
      throw new Error('orca-lifecycle-fsm requires orca-terrain-physics (pass opts.terrainPhysics or load window.__ORCA_PRISM_TERRAIN__)');
    }

    const config = {
      ...DEFAULT_CONFIG,
      ...(initialOpts.config || {}),
    };
    // Allow flat top-level config overrides & intuitive Stage 5 timing aliases
    for (const k of Object.keys(DEFAULT_CONFIG)) {
      if (initialOpts[k] !== undefined) config[k] = initialOpts[k];
    }
    const postReviewRoamAlias = initialOpts.postReviewRoamingDurationSec ?? initialOpts.config?.postReviewRoamingDurationSec;
    const homingStartAlias = initialOpts.homingStartSec ?? initialOpts.config?.homingStartSec;
    if (isFin(postReviewRoamAlias)) config.roamPhaseEndSec = postReviewRoamAlias;
    if (isFin(homingStartAlias)) config.homingFullSec = homingStartAlias;

    const rng = isFn(initialOpts.rng)
      ? initialOpts.rng
      : initialOpts.seed != null
      ? createSeededRng(initialOpts.seed)
      : M.random;
    const stackRng = initialOpts.seed != null
      ? createSeededRng(((Number(initialOpts.seed) || 1) ^ 0x51a7c5) >>> 0)
      : M.random;
    const encounterRng = initialOpts.seed != null
      ? createSeededRng(((Number(initialOpts.seed) || 1) ^ 0x4e7c0a) >>> 0)
      : M.random;

    let terrain = initialOpts.terrain || terrainPhysics.extractOrcaTerrain(initialOpts.document || null, initialOpts.viewport || null);
    let simTimeSec = 0;
    let spawnOrderSeq = 0;

    const pets = new Map(); // sessionId -> PetInstance
    const queuedSubagents = new Map(); // parentSessionId -> { ids: Set<string>, anon: number }
    const encounterCooldowns = new Map(); // pairKey -> expireSimTimeSec
    const passCooldowns = new Map(); // pairKey -> expireSimTimeSec (Stage 8 collision passing cooldowns)
    const syncSeenStackIds = new Set(); // Stage 9 P2-6: Reusable scratch set for syncAllStacks (0 GC churn!)
    const interactionEffects = []; // Pooled interaction micro-particle events drained by stage canvas
    const MAX_INTERACTION_EFFECTS = 64;

    function createAnimTransform() {
      return {
        scaleX: 1,
        scaleY: 1,
        rotateRad: 0,
        offsetX: 0,
        offsetY: 0,
        phase: '',
        variant: '',
        turnSpeaker: false,
        emoteGlyph: '',
      };
    }

    function resetAnimTransform(pet) {
      let at = pet.animTransform;
      if (!at) {
        at = createAnimTransform();
        pet.animTransform = at;
      }
      at.scaleX = 1;
      at.scaleY = 1;
      at.rotateRad = 0;
      at.offsetX = 0;
      at.offsetY = 0;
      at.phase = '';
      at.variant = '';
      at.turnSpeaker = false;
      at.emoteGlyph = '';
      return at;
    }

    function emitInteractionFx(kind, x, y, opts = null) {
      if (interactionEffects.length >= MAX_INTERACTION_EFFECTS) {
        interactionEffects.shift();
      }
      interactionEffects.push({
        kind,
        x: M.round(Number(x) || 0),
        y: M.round(Number(y) || 0),
        vx: Number(opts?.vx) || 0,
        vy: Number(opts?.vy) || 0,
        count: M.max(1, M.min(10, M.floor(Number(opts?.count) || 3))),
        dir: Number(opts?.dir) || 1,
        species: opts?.species || '',
        glyph: opts?.glyph || '',
      });
    }

    function drainInteractionEffects(outArr = null) {
      if (interactionEffects.length === 0) return outArr || [];
      const target = Array.isArray(outArr) ? outArr : [];
      for (let i = 0; i < interactionEffects.length; i += 1) {
        target.push(interactionEffects[i]);
      }
      interactionEffects.length = 0;
      return target;
    }
    const callbacks = {
      onPetSpawned: isFn(initialOpts.onPetSpawned) ? initialOpts.onPetSpawned : null,
      onPetRetired: isFn(initialOpts.onPetRetired) ? initialOpts.onPetRetired : null,
      onStageChange: isFn(initialOpts.onStageChange) ? initialOpts.onStageChange : null,
      onGreeting: isFn(initialOpts.onGreeting) ? initialOpts.onGreeting : null,
      onPassing: isFn(initialOpts.onPassing) ? initialOpts.onPassing : null,
    };

    const stats = {
      totalSpawned: 0,
      totalRetired: 0,
      subagentAttachments: 0,
      subagentBlockedSpawns: 0,
      encountersAffiliated: 0,
      encountersUnaffiliated: 0,
      greetingsTotal: 0,
      greetingsAffiliated: 0,
      greetingsUnaffiliated: 0,
      dispatchCuesTriggered: 0,
      pointerSidesteps: 0,
      cohesionPicks: 0,
      independentPicks: 0,
      collisionBypasses: 0,
      yieldTurns: 0,
      staticSeparations: 0,
      stacksCreated: 0,
      stackUnstacks: 0,
      dragsCompleted: 0,
    };

    function clearGreetingWithPeer(pet) {
      if (!pet || !pet.greeting) return;
      const peerId = pet.greeting.peerId;
      pet.greeting = null;
      resetAnimTransform(pet);
      if (peerId && pets.has(peerId)) {
        const peer = pets.get(peerId);
        if (peer && peer.greeting && peer.greeting.peerId === pet.sessionId) {
          peer.greeting = null;
          resetAnimTransform(peer);
        }
      }
    }

    function dropAirbornePetToFloorIfNeeded(targetPet) {
      if (
        !targetPet ||
        targetPet.species === 'pi' ||
        targetPet.dragging ||
        targetPet.inTossFall ||
        targetPet.stage === LIFECYCLE_STAGES.RETIRING ||
        targetPet.stage === LIFECYCLE_STAGES.RETIRED
      ) {
        return;
      }
      const floorBelow = findNearestFloorAtOrBelow(targetPet.x, targetPet.y);
      const targetY = floorBelow ? floorBelow.y1 : terrain.statusBarY;
      if (targetPet.y < targetY - 2) {
        startGravityDropForPet(targetPet, {
          vx: clamp(targetPet.vx || 0, -90, 90),
          vy: M.max(12, targetPet.vy || 0),
          gravity: 680,
          targetFloorId: floorBelow ? floorBelow.id : 'floor:status-bar',
          targetFloorY: targetY,
        });
      } else if (floorBelow && targetPet.surfaceKind === 'air') {
        targetPet.y = floorBelow.y1;
        targetPet.surfaceId = floorBelow.id;
        targetPet.surfaceKind = 'floor';
        targetPet.surfaceOrientation = 'floor';
        targetPet.inJumpArc = false;
        targetPet.inDrop = false;
      }
    }

    function clearPassingWithPeer(pet, opts = {}) {
      if (!pet) return false;
      const ps = pet.passingState;
      const hadPassing = Boolean(ps);
      const peerId = ps?.peerId || null;
      const wasAirbornePass = Boolean(
        ps &&
        (ps.mode === 'leap_over' || ps.mode === 'polite_pass_go') &&
        pet.species !== 'pi'
      );
      pet.passingState = null;
      resetAnimTransform(pet);

      const clearedPeers = [];
      if (peerId && pets.has(peerId)) {
        const peer = pets.get(peerId);
        if (peer && peer.passingState && peer.passingState.peerId === pet.sessionId) {
          clearedPeers.push({ peer, prevMode: peer.passingState.mode, bypassRoute: peer.passingState.bypassRoute || null });
          peer.passingState = null;
          resetAnimTransform(peer);
        }
      } else {
        for (const other of pets.values()) {
          if (other !== pet && other.passingState && other.passingState.peerId === pet.sessionId) {
            clearedPeers.push({ peer: other, prevMode: other.passingState.mode, bypassRoute: other.passingState.bypassRoute || null });
            other.passingState = null;
            resetAnimTransform(other);
          }
        }
      }

      if (wasAirbornePass && opts.dropIfAirborne !== false) {
        dropAirbornePetToFloorIfNeeded(pet);
      }
      for (let i = 0; i < clearedPeers.length; i += 1) {
        const { peer, prevMode, bypassRoute } = clearedPeers[i];
        const hasActiveJumpArc = Boolean(prevMode === 'leap_over' && bypassRoute && peer.route === bypassRoute);
        if ((prevMode === 'polite_pass_go' || (prevMode === 'leap_over' && !hasActiveJumpArc)) && peer.species !== 'pi') {
          dropAirbornePetToFloorIfNeeded(peer);
        }
      }
      return hadPassing;
    }

    // ============================================================================
    // Stage 8 Volume / Collision / Stack / Drag Adapters (delegate to terrainPhysics,
    // with clean lightweight fallbacks when running against minimal mocks)
    // ============================================================================
    const MAX_STACK_HEIGHT = 4;
    const STACK_WAVE_DURATION_SEC = 0.36;
    const SPECIES_VOLUME_FALLBACK = Object.freeze({
      dragon: Object.freeze({ w: 46, h: 42, headHeight: 32, stackWeight: 3 }),
      whale: Object.freeze({ w: 48, h: 40, headHeight: 30, stackWeight: 3 }),
      cat: Object.freeze({ w: 40, h: 38, headHeight: 30, stackWeight: 2 }),
      clawd: Object.freeze({ w: 40, h: 36, headHeight: 28, stackWeight: 1 }),
      pi: Object.freeze({ w: 34, h: 34, headHeight: 26, stackWeight: 1 }),
    });

    function getSpeciesVolume(species) {
      if (isFn(terrainPhysics.getSpeciesVolume)) {
        const res = terrainPhysics.getSpeciesVolume(species);
        if (res && isFin(res.w) && isFin(res.h)) return res;
      }
      return SPECIES_VOLUME_FALLBACK[species] || SPECIES_VOLUME_FALLBACK.clawd;
    }

    function getStackHeadHeight(species) {
      if (isFn(terrainPhysics.getStackHeadHeight)) {
        const h = terrainPhysics.getStackHeadHeight(species);
        if (isFin(h) && h > 0) return h;
      }
      return getSpeciesVolume(species).headHeight || 30;
    }

    function getPetBoundingBox(pet) {
      if (!pet) return { left: 0, right: 0, top: 0, bottom: 0, cx: 0, cy: 0, w: 0, h: 0 };
      if (isFn(terrainPhysics.getPetBoundingBox)) {
        const b = terrainPhysics.getPetBoundingBox(pet);
        if (b && isFin(b.left) && isFin(b.right)) return b;
      }
      const vol = getSpeciesVolume(pet.species);
      if (pet.surfaceOrientation === 'wall-left') {
        return {
          left: pet.x,
          right: pet.x + vol.h,
          top: pet.y - vol.w * 0.5,
          bottom: pet.y + vol.w * 0.5,
          cx: pet.x + vol.h * 0.5,
          cy: pet.y,
          w: vol.h,
          h: vol.w,
        };
      }
      if (pet.surfaceOrientation === 'wall-right') {
        return {
          left: pet.x - vol.h,
          right: pet.x,
          top: pet.y - vol.w * 0.5,
          bottom: pet.y + vol.w * 0.5,
          cx: pet.x - vol.h * 0.5,
          cy: pet.y,
          w: vol.h,
          h: vol.w,
        };
      }
      return {
        left: pet.x - vol.w * 0.5,
        right: pet.x + vol.w * 0.5,
        top: pet.y - vol.h,
        bottom: pet.y,
        cx: pet.x,
        cy: pet.y - vol.h * 0.5,
        w: vol.w,
        h: vol.h,
      };
    }

    function boxesOverlap(a, b, pad = 0) {
      if (isFn(terrainPhysics.boxesOverlap)) {
        const r = terrainPhysics.boxesOverlap(a, b, pad);
        if (r && typeof r.overlaps === 'boolean') return r;
      }
      const p = Number(pad) || 0;
      const overlapX = M.min(a.right + p * 0.5, b.right + p * 0.5) - M.max(a.left - p * 0.5, b.left - p * 0.5);
      const overlapY = M.min(a.bottom + p * 0.5, b.bottom + p * 0.5) - M.max(a.top - p * 0.5, b.top - p * 0.5);
      return {
        overlaps: overlapX > 0 && overlapY > 0,
        overlapX: M.max(0, overlapX),
        overlapY: M.max(0, overlapY),
        dx: a.cx - b.cx,
        dy: a.cy - b.cy,
      };
    }

    function collectOccupiedPets(excludeIds = null) {
      const out = [];
      for (const p of pets.values()) {
        if (!p.visible) continue;
        if (p.stage === LIFECYCLE_STAGES.RETIRING || p.stage === LIFECYCLE_STAGES.RETIRED) continue;
        if (p.dragging || p.inTossFall) continue;
        if (excludeIds && excludeIds.has(p.sessionId)) continue;
        out.push(p);
      }
      return out;
    }

    function findClearFloorSpot(preferredX, surfaceId, species, excludeIds = null) {
      const occupied = collectOccupiedPets(excludeIds);
      if (isFn(terrainPhysics.findClearFloorSpot)) {
        const res = terrainPhysics.findClearFloorSpot(terrain, preferredX, surfaceId, species, occupied, { pad: 6 });
        if (res && isFin(res.x) && isFin(res.y)) return res;
      }
      const floor =
        (surfaceId && terrain.surfaceById?.get(surfaceId)?.kind === 'floor' ? terrain.surfaceById.get(surfaceId) : null) ||
        terrain.floors.find((f) => f.role === 'composer') ||
        terrain.floors.find((f) => f.role === 'statusBar') ||
        terrain.floors[0] ||
        null;
      if (!floor) {
        return { x: clamp(preferredX, 24, terrain.viewport.width - 24), y: terrain.statusBarY, surfaceId: 'floor:status-bar', foundClear: true };
      }
      const vol = getSpeciesVolume(species);
      const edgePad = M.min(M.max(18, M.ceil(vol.w * 0.5) + 2), M.max(10, floor.length * 0.35));
      const minX = floor.x1 + edgePad;
      const maxX = M.max(minX, floor.x2 - edgePad);
      const baseX = clamp(preferredX, minX, maxX);
      const sameFloorPeers = occupied.filter(
        (p) => p.surfaceKind === 'floor' && !p.stackBelowId && (p.surfaceId === floor.id || M.abs(p.y - floor.y1) <= 10)
      );
      const isClearAt = (candX) => {
        const candBox = {
          left: candX - vol.w * 0.5,
          right: candX + vol.w * 0.5,
          top: floor.y1 - vol.h,
          bottom: floor.y1,
          cx: candX,
          cy: floor.y1 - vol.h * 0.5,
          w: vol.w,
          h: vol.h,
        };
        for (let i = 0; i < sameFloorPeers.length; i += 1) {
          if (boxesOverlap(candBox, getPetBoundingBox(sameFloorPeers[i]), 6).overlaps) return false;
        }
        return true;
      };
      if (isClearAt(baseX)) {
        return { x: M.round(baseX), y: floor.y1, surfaceId: floor.id, foundClear: true };
      }
      const stepPx = 18;
      const maxSpan = M.max(baseX - minX, maxX - baseX);
      for (let d = stepPx; d <= maxSpan + stepPx; d += stepPx) {
        const rightX = baseX + d;
        if (rightX <= maxX && isClearAt(rightX)) {
          return { x: M.round(rightX), y: floor.y1, surfaceId: floor.id, foundClear: true };
        }
        const leftX = baseX - d;
        if (leftX >= minX && isClearAt(leftX)) {
          return { x: M.round(leftX), y: floor.y1, surfaceId: floor.id, foundClear: true };
        }
      }
      return { x: M.round(baseX), y: floor.y1, surfaceId: floor.id, foundClear: false };
    }

    function planCollisionBypassAdapter(mover, blocker, desiredDirX) {
      const occupied = collectOccupiedPets(new Set([mover.sessionId]));
      if (isFn(terrainPhysics.planCollisionBypass)) {
        const res = terrainPhysics.planCollisionBypass(mover, blocker, terrain, desiredDirX, {
          occupiedPets: occupied,
          desiredDirY: mover.surfaceKind === 'wall' ? desiredDirX : undefined,
        });
        if (res && res.kind) return res;
      }
      const boxM = getPetBoundingBox(mover);
      const boxB = getPetBoundingBox(blocker);
      if (mover.surfaceKind === 'wall') {
        const wall = mover.surfaceId ? terrain.surfaceById?.get(mover.surfaceId) : null;
        const dirY = desiredDirX >= 0 ? 1 : -1;
        const minY = wall ? wall.y1 + 24 : terrain.tabBarY + 24;
        const maxY = wall ? M.max(minY, wall.y2 - 24) : terrain.statusBarY - 24;
        let endY = clamp(blocker.y + dirY * ((boxM.h + boxB.h) * 0.5 + 10), minY, maxY);
        if (M.abs(endY - blocker.y) < (boxM.h + boxB.h) * 0.5 + 2) {
          endY = clamp(blocker.y - dirY * ((boxM.h + boxB.h) * 0.5 + 10), minY, maxY);
        }
        return {
          kind: 'polite_pass',
          durationSec: 0.55,
          endX: mover.x,
          endY: M.round(endY),
          archLiftPx: 0,
          archOutPx: mover.surfaceOrientation === 'wall-right' ? -14 : 14,
          passPose: 'walk',
          yieldPose: 'peek',
        };
      }

      const floor =
        (mover.surfaceId && terrain.surfaceById?.get(mover.surfaceId)?.kind === 'floor' ? terrain.surfaceById.get(mover.surfaceId) : null) ||
        terrainPhysics.findNearestSurface(terrain, mover, { allowWalls: false, allowFloors: true })?.surface ||
        terrain.floors[0];
      const dir = desiredDirX >= 0 ? 1 : -1;
      const minX = floor ? floor.x1 + 24 : 24;
      const maxX = floor ? M.max(minX, floor.x2 - 24) : terrain.viewport.width - 24;
      const minClearSpan = (boxM.w + boxB.w) * 0.5 + 14;
      let targetX = blocker.x + dir * minClearSpan;
      if (targetX < minX || targetX > maxX) {
        targetX = clamp(blocker.x - dir * minClearSpan, minX, maxX);
      }
      const clear = findClearFloorSpot(targetX, floor?.id || mover.surfaceId, mover.species, new Set([mover.sessionId]));
      const endX = clamp(clear.x, minX, maxX);
      const endY = floor ? floor.y1 : mover.y;
      const floorId = floor ? floor.id : mover.surfaceId;

      if (mover.species === 'pi') {
        const apexY = M.max(terrain.tabBarY + 24, M.min(mover.y, blocker.y) - boxB.h - 24);
        const midX = (mover.x + endX) * 0.5;
        const wps = [
          { x: mover.x, y: mover.y, surfaceId: null, surfaceKind: 'air', edgeType: 'start' },
          { x: mover.x + (midX - mover.x) * 0.5, y: (mover.y + apexY) * 0.5, surfaceId: null, surfaceKind: 'air', edgeType: 'fly' },
          { x: midX, y: apexY, surfaceId: null, surfaceKind: 'air', edgeType: 'fly' },
          { x: midX + (endX - midX) * 0.5, y: (apexY + endY) * 0.5, surfaceId: null, surfaceKind: 'air', edgeType: 'fly' },
          { x: endX, y: endY, surfaceId: floorId, surfaceKind: 'floor', edgeType: 'fly' },
        ];
        let totalDistance = 0;
        for (let i = 1; i < wps.length; i += 1) totalDistance += M.hypot(wps[i].x - wps[i - 1].x, wps[i].y - wps[i - 1].y);
        return {
          kind: 'swoop_over',
          endX,
          endY,
          route: { species: 'pi', mode: 'bypass', reachable: true, isAerial: true, totalDistance, waypoints: wps },
        };
      }

      if (mover.species === 'cat' || mover.species === 'clawd') {
        const prof = terrainPhysics.getSpeciesPhysics(mover.species);
        const startPt = { x: mover.x, y: mover.y, surfaceId: floorId, surfaceKind: 'floor', edgeType: 'start' };
        const endPt = { x: endX, y: endY, surfaceId: floorId, surfaceKind: 'floor', edgeType: 'jump' };
        const g = prof.gravity || 520;
        const dx = endPt.x - startPt.x;
        const dy = endPt.y - startPt.y;
        const span = M.hypot(dx, dy);
        const jumpHeight = M.max(54, boxB.h + 18);
        const dur = clamp(M.sqrt((8 * jumpHeight) / g), 0.42, 0.72);
        const vy0 = (dy - 0.5 * g * dur * dur) / dur;
        endPt.jumpMeta = { dx, dy, span, duration: dur, vy0, gravity: g };
        return {
          kind: 'leap_over',
          endX,
          endY,
          route: { species: mover.species, mode: 'bypass', reachable: true, isAerial: false, totalDistance: span, waypoints: [startPt, endPt] },
        };
      }

      return {
        kind: 'polite_pass',
        durationSec: 0.65,
        endX,
        endY,
        archLiftPx: 5,
        archOutPx: 0,
        passPose: 'walk',
        yieldPose: 'lookNod',
      };
    }

    function detectDragHoverPreviewAdapter(dragPt, draggedPet) {
      const others = [];
      for (const p of pets.values()) {
        if (p.sessionId === draggedPet.sessionId) continue;
        if (!p.visible || p.stage === LIFECYCLE_STAGES.RETIRING || p.stage === LIFECYCLE_STAGES.RETIRED) continue;
        others.push(p);
      }
      if (isFn(terrainPhysics.detectDragHoverPreview)) {
        const res = terrainPhysics.detectDragHoverPreview(dragPt, draggedPet, others, terrain, { maxStackHeight: MAX_STACK_HEIGHT });
        if (res && res.kind) return res;
      }

      // 1. Check stack head targets (walk to top of each grounded/stacked column, cap height < MAX_STACK_HEIGHT)
      let bestStack = null;
      let bestStackDist = Infinity;
      const checkedBases = new Set();
      for (let i = 0; i < others.length; i += 1) {
        const p = others[i];
        if (p.dragging || p.inTossFall || p.stage === LIFECYCLE_STAGES.SPAWNING) continue;
        if (p.surfaceKind === 'wall' || p.surfaceKind === 'air') continue;
        const baseId = p.stackBaseId || p.sessionId;
        if (checkedBases.has(baseId)) continue;
        checkedBases.add(baseId);
        const chain = getStackChain(baseId);
        if (chain.length === 0 || chain.length >= MAX_STACK_HEIGHT) continue;
        if (chain.includes(draggedPet.sessionId)) continue;
        const topPet = pets.get(chain[chain.length - 1]);
        if (!topPet || topPet.dragging || topPet.inTossFall) continue;
        const hx = topPet.x;
        const hy = topPet.y - getStackHeadHeight(topPet.species);
        const dx = M.abs(dragPt.x - hx);
        if (dx <= 46 && dragPt.y >= hy - 48 && dragPt.y <= topPet.y + 18) {
          const d = M.hypot(dragPt.x - hx, dragPt.y - hy);
          if (d < bestStackDist) {
            bestStackDist = d;
            bestStack = {
              kind: 'stack',
              targetPetId: topPet.sessionId,
              basePetId: baseId,
              stackIndex: chain.length,
              x: M.round(hx),
              y: M.round(hy),
              width: getSpeciesVolume(topPet.species).w,
            };
          }
        }
      }
      if (bestStack) return bestStack;

      // 2. Check wall snap (only for species that climb walls naturally)
      const prof = terrainPhysics.getSpeciesPhysics(draggedPet.species);
      if (prof.wallClimbWeight > 0 && !prof.climbOnlyWhenRequired && Array.isArray(terrain.walls)) {
        let bestWall = null;
        let bestWallDist = 26;
        for (let i = 0; i < terrain.walls.length; i += 1) {
          const w = terrain.walls[i];
          if (w.role === 'viewportWall' || w.length < 60) continue;
          const dx = M.abs(dragPt.x - w.x1);
          if (dx <= bestWallDist && dragPt.y >= w.y1 + 14 && dragPt.y <= w.y2 - 14) {
            bestWallDist = dx;
            bestWall = w;
          }
        }
        if (bestWall) {
          return {
            kind: 'wall',
            surfaceId: bestWall.id,
            side: bestWall.side,
            x: bestWall.x1,
            y: M.round(clamp(dragPt.y, bestWall.y1 + 20, bestWall.y2 - 20)),
          };
        }
      }

      // 3. Nearest floor below
      const floorBelow = findNearestFloorAtOrBelow(dragPt.x, dragPt.y);
      return {
        kind: 'floor',
        surfaceId: floorBelow ? floorBelow.id : 'floor:status-bar',
        x: M.round(floorBelow ? clamp(dragPt.x, floorBelow.x1 + 20, floorBelow.x2 - 20) : clamp(dragPt.x, 24, terrain.viewport.width - 24)),
        y: floorBelow ? floorBelow.y1 : terrain.statusBarY,
      };
    }

    function findNearestFloorAtOrBelow(x, y) {
      const allFloors = Array.isArray(terrain.floors) ? terrain.floors : [];
      const floors = isFn(terrainPhysics.getRoamableFloors) ? terrainPhysics.getRoamableFloors(terrain) : allFloors;
      // Stage 9 P1-1: never drop through a mounted chat composer box onto the status bar below
      for (let i = 0; i < floors.length; i += 1) {
        const f = floors[i];
        if (!f || f.role !== 'composer' || f.length < 32) continue;
        const compBottom = f.rect && isFin(f.rect.bottom) ? f.rect.bottom : f.y1 + 96;
        if (x >= f.x1 - 8 && x <= f.x2 + 8 && y >= f.y1 - 6 && y <= compBottom + 44) {
          return f;
        }
      }
      let best = null;
      let bestY = Infinity;
      for (let i = 0; i < floors.length; i += 1) {
        const f = floors[i];
        if (!f || f.length < 32) continue;
        if (x >= f.x1 - 8 && x <= f.x2 + 8 && f.y1 >= y - 10 && f.y1 < bestY) {
          bestY = f.y1;
          best = f;
        }
      }
      if (best) return best;
      let nearestStatus = null;
      let bestDx = Infinity;
      for (let i = 0; i < floors.length; i += 1) {
        const f = floors[i];
        if (!f || f.role !== 'statusBar') continue;
        const dx = x < f.x1 ? f.x1 - x : x > f.x2 ? x - f.x2 : 0;
        if (dx < bestDx) {
          bestDx = dx;
          nearestStatus = f;
        }
      }
      return nearestStatus || floors[floors.length - 1] || allFloors[allFloors.length - 1] || null;
    }

    function computeDragReleaseTargetAdapter(dropPt, releaseVel, draggedPet) {
      const others = [];
      for (const p of pets.values()) {
        if (p.sessionId === draggedPet.sessionId) continue;
        if (!p.visible || p.stage === LIFECYCLE_STAGES.RETIRING || p.stage === LIFECYCLE_STAGES.RETIRED) continue;
        others.push(p);
      }
      if (isFn(terrainPhysics.computeDragReleaseTarget)) {
        const res = terrainPhysics.computeDragReleaseTarget(dropPt, releaseVel, draggedPet, others, terrain, { maxStackHeight: MAX_STACK_HEIGHT });
        if (res && res.kind) return res;
      }

      const preview = detectDragHoverPreviewAdapter(dropPt, draggedPet);
      if (preview.kind === 'stack') {
        return { kind: 'stack', targetPetId: preview.targetPetId, x: preview.x, y: preview.y };
      }
      if (preview.kind === 'wall') {
        return { kind: 'wall', surfaceId: preview.surfaceId, side: preview.side, x: preview.x, y: preview.y };
      }
      const floorBelow = findNearestFloorAtOrBelow(dropPt.x, dropPt.y);
      const floorY = floorBelow ? floorBelow.y1 : terrain.statusBarY;
      if (draggedPet.species === 'pi' && floorY - dropPt.y > 28) {
        return {
          kind: 'air_glide',
          vx: clamp((releaseVel?.vx || 0) * 0.45, -240, 240),
          vy: clamp((releaseVel?.vy || 0) * 0.45, -180, 180),
        };
      }
      return {
        kind: 'toss_fall',
        vx: clamp(releaseVel?.vx || 0, -560, 560),
        vy: clamp(releaseVel?.vy || 0, -460, 260),
        gravity: 680,
        targetFloorId: floorBelow ? floorBelow.id : 'floor:status-bar',
        targetFloorY: floorY,
      };
    }

    // ============================================================================
    // Stage 8 Stacking Tower FSM (叠叠乐, max height 4, gravity cascade on pull!)
    // ============================================================================

    function getStackChain(petId) {
      const start = pets.get(petId);
      if (!start) return [];
      let root = start;
      const upSeen = new Set([root.sessionId]);
      while (root.stackBelowId && pets.has(root.stackBelowId) && !upSeen.has(root.stackBelowId)) {
        root = pets.get(root.stackBelowId);
        upSeen.add(root.sessionId);
      }
      const chain = [];
      const downSeen = new Set();
      let cur = root;
      while (cur && !downSeen.has(cur.sessionId) && chain.length < MAX_STACK_HEIGHT + 2) {
        downSeen.add(cur.sessionId);
        chain.push(cur.sessionId);
        cur = cur.stackAboveId && pets.has(cur.stackAboveId) ? pets.get(cur.stackAboveId) : null;
      }
      return chain;
    }

    function isInSameStack(idA, idB) {
      const a = pets.get(idA);
      const b = pets.get(idB);
      if (!a || !b) return false;
      const baseA = a.stackBaseId || (a.stackAboveId ? a.sessionId : null);
      const baseB = b.stackBaseId || (b.stackAboveId ? b.sessionId : null);
      return Boolean(baseA && baseB && baseA === baseB);
    }

    function reindexStackFromBase(basePet) {
      if (!basePet) return;
      const visited = new Set();
      let cur = basePet;
      let idx = 0;
      const hasAnyRider = Boolean(basePet.stackAboveId && pets.has(basePet.stackAboveId));
      while (cur && !visited.has(cur.sessionId)) {
        visited.add(cur.sessionId);
        cur.stackIndex = idx;
        if (idx === 0) {
          cur.stackBelowId = null;
          cur.stackBaseId = hasAnyRider ? basePet.sessionId : null;
        } else {
          cur.stackBaseId = basePet.sessionId;
          cur.surfaceKind = 'stack';
          cur.surfaceOrientation = 'floor';
          cur.surfaceId = basePet.surfaceId;
        }
        const nextId = cur.stackAboveId;
        if (nextId && pets.has(nextId) && !visited.has(nextId)) {
          const nxt = pets.get(nextId);
          nxt.stackBelowId = cur.sessionId;
          cur = nxt;
          idx += 1;
        } else {
          cur.stackAboveId = null;
          break;
        }
      }
    }

    function startGravityDropForPet(pet, opts = {}) {
      if (!pet) return;
      const floorBelow = findNearestFloorAtOrBelow(pet.x, pet.y);
      const targetFloorY = isFin(opts.targetFloorY) ? opts.targetFloorY : (floorBelow ? floorBelow.y1 : terrain.statusBarY);
      // Stage 13: Pi has wings — unless explicitly cascading onto a lower stack pet, flare smoothly into mid-air instead of brick-dropping!
      if (pet.species === 'pi' && !opts.restackTargetId && pet.y < targetFloorY - 24) {
        pet.dragging = false;
        pet.route = null;
        pet.waypointIdx = 0;
        pet.segElapsed = 0;
        pet.passingState = null;
        pet.inTossFall = false;
        pet.inDrop = false;
        pet.inJumpArc = false;
        pet.vx = 0;
        pet.vy = 0;
        pet.tossRestackTargetId = null;
        pet.surfaceId = null;
        pet.surfaceKind = 'air';
        pet.surfaceOrientation = 'air';
        pet.pose = 'idle:hover';
        return;
      }
      pet.dragging = false;
      pet.route = null;
      pet.waypointIdx = 0;
      pet.segElapsed = 0;
      pet.passingState = null;
      pet.inTossFall = true;
      pet.inDrop = true;
      pet.inJumpArc = false;
      pet.vx = isFin(opts.vx) ? opts.vx : 0;
      pet.vy = isFin(opts.vy) ? opts.vy : 15;
      pet.tossVx = pet.vx;
      pet.tossVy = pet.vy;
      pet.tossGravity = isFin(opts.gravity) ? opts.gravity : 680;
      pet.tossTargetFloorId = opts.targetFloorId || (floorBelow ? floorBelow.id : 'floor:status-bar');
      pet.tossTargetFloorY = targetFloorY;
      pet.tossRestackTargetId = opts.restackTargetId || null;
      pet.surfaceKind = 'air';
      pet.surfaceOrientation = 'floor';
      pet.surfaceId = null;
    }

    function isValidStackAnchorPet(p) {
      if (!p) return false;
      if (
        p.surfaceKind === 'wall' ||
        p.surfaceKind === 'air' ||
        p.dragging ||
        p.inJumpArc ||
        p.inDrop ||
        p.inTossFall ||
        Boolean(p.passingState)
      ) {
        return false;
      }
      if (
        p.stage === LIFECYCLE_STAGES.SPAWNING ||
        p.stage === LIFECYCLE_STAGES.HOMING ||
        p.stage === LIFECYCLE_STAGES.RETIRING ||
        p.stage === LIFECYCLE_STAGES.RETIRED
      ) {
        return false;
      }
      return true;
    }

    function stackPetOn(topId, targetId, opts = {}) {
      const topPet = pets.get(topId);
      const targetPet = pets.get(targetId);
      if (!topPet || !targetPet || topId === targetId) {
        return { ok: false, reason: 'invalid_pets' };
      }
      if (
        topPet.stage === LIFECYCLE_STAGES.RETIRING ||
        topPet.stage === LIFECYCLE_STAGES.RETIRED ||
        targetPet.stage === LIFECYCLE_STAGES.RETIRING ||
        targetPet.stage === LIFECYCLE_STAGES.RETIRED
      ) {
        return { ok: false, reason: 'retiring' };
      }
      if (!isValidStackAnchorPet(targetPet)) {
        return { ok: false, reason: 'target_not_grounded' };
      }

      // Prevent cycle: cannot stack onto one of own riders
      const targetChain = getStackChain(targetId);
      if (targetChain.includes(topId)) {
        return { ok: false, reason: 'cycle' };
      }
      if (targetChain.length >= MAX_STACK_HEIGHT) {
        return { ok: false, reason: 'max_height', maxHeight: MAX_STACK_HEIGHT };
      }
      const preBase = pets.get(targetChain[0]);
      const preAnchor = pets.get(targetChain[targetChain.length - 1]);
      if (!isValidStackAnchorPet(preBase) || !isValidStackAnchorPet(preAnchor)) {
        return { ok: false, reason: 'target_not_grounded' };
      }

      // If topPet is currently in another stack, detach cleanly first (cascading any riders above it!)
      if (topPet.stackBelowId || topPet.stackAboveId) {
        unstackPet(topId, { mode: 'detach_only' });
      }

      const freshChain = getStackChain(targetId);
      if (freshChain.length === 0 || freshChain.length >= MAX_STACK_HEIGHT) {
        return { ok: false, reason: 'max_height', maxHeight: MAX_STACK_HEIGHT };
      }
      const basePet = pets.get(freshChain[0]);
      const anchorPet = pets.get(freshChain[freshChain.length - 1]);
      if (!basePet || !anchorPet) return { ok: false, reason: 'missing_anchor' };
      if (!isValidStackAnchorPet(basePet) || !isValidStackAnchorPet(anchorPet)) {
        return { ok: false, reason: 'target_not_grounded' };
      }

      anchorPet.stackAboveId = topPet.sessionId;
      topPet.stackBelowId = anchorPet.sessionId;
      topPet.stackAboveId = null;
      reindexStackFromBase(basePet);

      topPet.dragging = false;
      topPet.inTossFall = false;
      topPet.tossRestackTargetId = null;
      topPet.inJumpArc = false;
      topPet.inDrop = false;
      topPet.passingState = null;
      clearGreetingWithPeer(topPet);
      if (anchorPet.passingState) anchorPet.passingState = null;
      if (basePet.passingState) basePet.passingState = null;
      topPet.route = null;
      topPet.waypointIdx = 0;
      topPet.segElapsed = 0;
      topPet.surfaceId = basePet.surfaceId;
      topPet.surfaceKind = 'stack';
      topPet.surfaceOrientation = 'floor';
      topPet.stackUserInitiated = opts.userInitiated !== false;
      topPet.stackHoldRemainingSec = topPet.stackUserInitiated
        ? 0
        : (isFin(opts.holdSec) ? opts.holdSec : randRange(rng, 14, 24));
      topPet.stackWaveDelaySec = 0;
      topPet.stackWaveElapsedSec = -1;

      if (topPet.stage === LIFECYCLE_STAGES.SPAWNING) {
        topPet.clipProgress = 0;
        topPet.stage = topPet.pendingPostSpawnStage || LIFECYCLE_STAGES.POST_REVIEW_ROAMING;
      }

      const targetX = anchorPet.x;
      const targetY = anchorPet.y - getStackHeadHeight(anchorPet.species);
      const hopDist = M.hypot(targetX - topPet.x, targetY - topPet.y);
      const useSmoothHop = !topPet.stackUserInitiated && hopDist > 6;

      if (useSmoothHop) {
        // Stage 18: Smooth parabolic hop-up transition for autonomous stacking (ZERO 1-frame teleport!)
        const hopDur = +clamp(0.34 + hopDist * 0.0018, 0.36, 0.50).toFixed(3);
        topPet.stackHop = {
          startX: topPet.x,
          startY: topPet.y,
          elapsedSec: 0,
          durationSec: hopDur,
          arcLiftPx: +clamp(18 + hopDist * 0.10, 20, 28).toFixed(2),
          anchorId: anchorPet.sessionId,
        };
        topPet.vx = 0;
        topPet.vy = 0;
        topPet.inJumpArc = true;
        topPet.pose = topPet.species === 'pi' ? 'idle:hover' : 'spinHop';
        topPet.sym = 'spark';
      } else {
        topPet.stackHop = null;
        topPet.x = targetX;
        topPet.y = targetY;
        topPet.vx = basePet.vx || 0;
        topPet.vy = 0;

        // Playful cushion squash on anchor + happy land on top rider
        anchorPet.cue = {
          kind: 'stack_cushion',
          pose: 'squash',
          sym: 'spark',
          remainingSec: 0.45,
          durationSec: 0.45,
        };
        topPet.cue = {
          kind: 'stack_land',
          pose: 'happy',
          sym: 'heart',
          remainingSec: 0.55,
          durationSec: 0.55,
        };
      }

      stats.stacksCreated += 1;
      return {
        ok: true,
        stackIndex: topPet.stackIndex,
        baseId: basePet.sessionId,
        anchorId: anchorPet.sessionId,
        towerHeight: freshChain.length + 1,
      };
    }

    function unstackPet(petId, opts = {}) {
      const pet = pets.get(petId);
      if (!pet) return { ok: false, reason: 'not_found' };
      const mode = opts.mode || 'hop_off';
      const below = pet.stackBelowId && pets.has(pet.stackBelowId) ? pets.get(pet.stackBelowId) : null;
      const above = pet.stackAboveId && pets.has(pet.stackAboveId) ? pets.get(pet.stackAboveId) : null;
      const oldBaseId = pet.stackBaseId || (above ? pet.sessionId : null);
      const wasInStack = Boolean(below || above || pet.stackIndex > 0 || pet.surfaceKind === 'stack');

      if (!wasInStack) {
        return { ok: false, reason: 'not_stacked' };
      }

      // Detach pet cleanly from both below and above
      if (below) below.stackAboveId = null;
      if (above) above.stackBelowId = null;
      pet.stackBelowId = null;
      pet.stackAboveId = null;
      pet.stackBaseId = null;
      pet.stackIndex = 0;
      pet.stackHoldRemainingSec = 0;
      pet.stackUserInitiated = false;
      pet.stackWaveDelaySec = 0;
      pet.stackWaveElapsedSec = -1;
      pet.stackHop = null;

      if (below) {
        const lowerBase = pets.get(below.stackBaseId || below.sessionId) || below;
        reindexStackFromBase(lowerBase);
      }

      // Middle / Bottom Pull Gravity Cascade: upper chain NEVER floats in mid-air!
      if (above) {
        // Re-index upper sub-chain with `above` as temporary root while falling together
        reindexStackFromBase(above);
        if (below && !below.dragging && below.stage !== LIFECYCLE_STAGES.RETIRING) {
          // Middle pull: smoothly gravity-drop `above` (with its upper riders) onto `below`'s head!
          startGravityDropForPet(above, {
            vx: 0,
            vy: 18,
            gravity: 680,
            restackTargetId: below.sessionId,
          });
        } else {
          // Bottom pull: smoothly gravity-drop `above` (and its riders) onto the floor below!
          startGravityDropForPet(above, {
            vx: 0,
            vy: 18,
            gravity: 680,
          });
        }
      }

      stats.stackUnstacks += 1;

      // Apply requested exit motion for `pet` itself
      if (mode === 'detach_only') {
        if (pet.surfaceKind === 'stack') {
          pet.surfaceKind = 'air';
          pet.surfaceOrientation = pet.species === 'pi' ? 'air' : 'floor';
        }
      } else if (pet.species === 'pi' && !opts.restackTargetId) {
        // Stage 13: Pi flares smoothly into mid-air flight on unstack instead of brick-dropping with 680 px/s^2 gravity!
        pet.dragging = false;
        pet.route = null;
        pet.waypointIdx = 0;
        pet.segElapsed = 0;
        pet.passingState = null;
        pet.inTossFall = false;
        pet.inDrop = false;
        pet.inJumpArc = false;
        pet.vx = 0;
        pet.vy = 0;
        pet.tossRestackTargetId = null;
        pet.surfaceId = null;
        pet.surfaceKind = 'air';
        pet.surfaceOrientation = 'air';
        pet.pose = 'idle:hover';
      } else if (mode === 'drop') {
        startGravityDropForPet(pet, { vx: 0, vy: 18, gravity: 680 });
      } else {
        // mode === 'hop_off': crisp parabolic hop-off to a clear non-overlapping floor spot!
        const sideSign = stackRng() < 0.5 ? -1 : 1;
        const baseX = below ? below.x : pet.x;
        const preferredX = baseX + sideSign * (getSpeciesVolume(pet.species).w + 18);
        const clear = findClearFloorSpot(preferredX, below?.surfaceId || pet.surfaceId, pet.species, new Set([pet.sessionId]));
        const dy = M.max(0, clear.y - pet.y);
        const g = 680;
        const hopVy = -175;
        const flightT = M.max(0.28, (-hopVy + M.sqrt(hopVy * hopVy + 2 * g * dy)) / g);
        const hopVx = clamp((clear.x - pet.x) / flightT, -260, 260);
        startGravityDropForPet(pet, {
          vx: hopVx,
          vy: hopVy,
          gravity: g,
          targetFloorId: clear.surfaceId,
          targetFloorY: clear.y,
        });
      }

      return { ok: true, mode, cascadedAboveId: above ? above.sessionId : null, previousBaseId: oldBaseId };
    }

    function triggerStackWaveHop(petId) {
      const chain = getStackChain(petId);
      if (chain.length < 2) return false;
      for (let i = 0; i < chain.length; i += 1) {
        const p = pets.get(chain[i]);
        if (!p) continue;
        p.stackWaveDelaySec = +(i * 0.09).toFixed(3);
        p.stackWaveElapsedSec = 0;
        p.cue = {
          kind: 'stack_wave_hop',
          pose: 'happy',
          sym: 'note',
          remainingSec: +(0.45 + i * 0.09).toFixed(3),
          durationSec: +(0.45 + i * 0.09).toFixed(3),
        };
      }
      return true;
    }

    function computeStackWaveOffsetY(pet) {
      if (!pet || pet.stackWaveElapsedSec < 0) return 0;
      const activeT = pet.stackWaveElapsedSec - (pet.stackWaveDelaySec || 0);
      if (activeT <= 0 || activeT >= STACK_WAVE_DURATION_SEC) return 0;
      const u = clamp(activeT / STACK_WAVE_DURATION_SEC, 0, 1);
      return -M.round(M.sin(u * M.PI) * 14);
    }

    function syncAllStacks(dt = 0) {
      // 1. Advance wave-hop timers
      if (dt > 0) {
        for (const p of pets.values()) {
          if (p.stackWaveElapsedSec >= 0) {
            p.stackWaveElapsedSec += dt;
            if (p.stackWaveElapsedSec >= (p.stackWaveDelaySec || 0) + STACK_WAVE_DURATION_SEC) {
              p.stackWaveElapsedSec = -1;
              p.stackWaveDelaySec = 0;
            }
          }
        }
      }

      // 2. Sync each tower strictly bottom-to-top
      for (const base of pets.values()) {
        if (base.stackBelowId || !base.stackAboveId) continue;

        // If base started wall-climbing, attention siren, homing, or retiring while carrying friends, gracefully hop riders off from top down
        if (
          base.surfaceKind === 'wall' ||
          base.stage === LIFECYCLE_STAGES.ATTENTION ||
          base.stage === LIFECYCLE_STAGES.HOMING ||
          base.stage === LIFECYCLE_STAGES.RETIRING
        ) {
          const chain = getStackChain(base.sessionId);
          for (let ci = chain.length - 1; ci >= 1; ci -= 1) {
            unstackPet(chain[ci], { mode: 'hop_off' });
          }
          continue;
        }

        let prev = base;
        let cur = pets.get(base.stackAboveId);
        syncSeenStackIds.clear();
        syncSeenStackIds.add(base.sessionId);
        let idx = 1;
        while (cur && !syncSeenStackIds.has(cur.sessionId) && idx < MAX_STACK_HEIGHT) {
          syncSeenStackIds.add(cur.sessionId);

          // Stacked rider entering urgent/leaving stages hops off gracefully
          if (
            cur.stage === LIFECYCLE_STAGES.ATTENTION ||
            cur.stage === LIFECYCLE_STAGES.HOMING ||
            cur.stage === LIFECYCLE_STAGES.RETIRING
          ) {
            unstackPet(cur.sessionId, { mode: 'hop_off' });
            break;
          }

          // Autonomous (non-user-initiated) stack duration expiry -> top rider hops off first
          if (dt > 0 && !cur.stackUserInitiated && cur.stackHoldRemainingSec > 0) {
            cur.stackHoldRemainingSec = M.max(0, cur.stackHoldRemainingSec - dt);
            if (cur.stackHoldRemainingSec <= 0 && !cur.stackAboveId) {
              unstackPet(cur.sessionId, { mode: 'hop_off' });
              break;
            }
          }

          cur.stackIndex = idx;
          cur.stackBaseId = base.sessionId;
          const swayAmp = M.abs(base.vx || 0) > 2 ? 1.4 * idx : 0.45 * idx;
          const destX = clamp(base.x + M.sin(simTimeSec * 2.8 + idx * 0.75) * swayAmp, 24, terrain.viewport.width - 24);
          const destY = prev.y - getStackHeadHeight(prev.species);

          if (cur.stackHop) {
            if (dt > 0) cur.stackHop.elapsedSec += dt;
            const hopDur = M.max(0.18, cur.stackHop.durationSec || 0.38);
            const u = clamp(cur.stackHop.elapsedSec / hopDur, 0, 1);
            const smooth = u * u * (3 - 2 * u);
            const nx = cur.stackHop.startX + (destX - cur.stackHop.startX) * smooth;
            const ny = cur.stackHop.startY + (destY - cur.stackHop.startY) * smooth - M.sin(M.PI * u) * (cur.stackHop.arcLiftPx || 24);
            cur.vx = dt > 0 ? (nx - cur.x) / dt : 0;
            cur.vy = dt > 0 ? (ny - cur.y) / dt : 0;
            cur.x = nx;
            cur.y = ny;
            const profC = terrainPhysics.getSpeciesPhysics(cur.species);
            if (!profC.alwaysFaceViewer && M.abs(destX - cur.stackHop.startX) > 2) {
              cur.facing = destX < cur.stackHop.startX ? 'left' : 'right';
            }
            cur.surfaceId = base.surfaceId;
            cur.surfaceKind = 'stack';
            cur.surfaceOrientation = 'floor';
            cur.inJumpArc = u < 1 - 1e-5;
            cur.inDrop = false;
            cur.route = null;
            cur.pose = cur.species === 'pi' ? 'idle:hover' : 'spinHop';
            cur.sym = 'spark';
            if (u >= 1 - 1e-5) {
              cur.stackHop = null;
              cur.x = destX;
              cur.y = destY;
              cur.vx = base.vx || 0;
              cur.vy = base.vy || 0;
              cur.inJumpArc = false;
              prev.cue = {
                kind: 'stack_cushion',
                pose: 'squash',
                sym: 'spark',
                remainingSec: 0.45,
                durationSec: 0.45,
              };
              cur.cue = {
                kind: 'stack_land',
                pose: 'happy',
                sym: 'heart',
                remainingSec: 0.55,
                durationSec: 0.55,
              };
            }
          } else {
            cur.x = destX;
            cur.y = destY;
            cur.vx = base.vx || 0;
            cur.vy = base.vy || 0;
            cur.surfaceId = base.surfaceId;
            cur.surfaceKind = 'stack';
            cur.surfaceOrientation = 'floor';
            cur.inJumpArc = false;
            cur.inDrop = false;
            cur.route = null;
            if (!cur.cue && !cur.greeting) {
              cur.pose =
                cur.species === 'pi'
                  ? (cur.stage === LIFECYCLE_STAGES.WORKING ? resolveWorkingPose(cur.species, cur.activityKind, 'stack') : 'loaf')
                  : cur.stage === LIFECYCLE_STAGES.WORKING
                  ? resolveWorkingPose(cur.species, cur.activityKind, 'stack')
                  : 'balance';
            }
          }

          prev = cur;
          cur = cur.stackAboveId && pets.has(cur.stackAboveId) ? pets.get(cur.stackAboveId) : null;
          idx += 1;
        }
      }
    }

    // ============================================================================
    // Stage 8 Mouse Dragging & Parabolic Toss / Gravity Landing Physics
    // ============================================================================

    function beginDrag(sessionId, x, y) {
      const pet = pets.get(sessionId);
      if (!pet || pet.stage === LIFECYCLE_STAGES.RETIRING || pet.stage === LIFECYCLE_STAGES.RETIRED) {
        return null;
      }
      // Detach cleanly from any stack (cascading gravity drop onto any pets above!)
      if (pet.stackBelowId || pet.stackAboveId) {
        unstackPet(sessionId, { mode: 'detach_only' });
      }
      if (pet._savedCruiseSpeed != null) {
        pet.cruiseSpeed = pet._savedCruiseSpeed;
        pet._savedCruiseSpeed = null;
      }
      pet.dragging = true;
      pet.dragVx = 0;
      pet.dragVy = 0;
      pet.inTossFall = false;
      pet.tossRestackTargetId = null;
      pet.inJumpArc = false;
      pet.inDrop = false;
      clearPassingWithPeer(pet, { dropIfAirborne: false });
      pet.stackHop = null;
      clearGreetingWithPeer(pet);
      pet.route = null;
      pet.waypointIdx = 0;
      pet.segElapsed = 0;
      pet.clipProgress = 0;
      if (pet.stage === LIFECYCLE_STAGES.SPAWNING) {
        pet.stage = pet.pendingPostSpawnStage || LIFECYCLE_STAGES.WORKING;
      }
      const nx = isFin(x) ? clamp(x, 20, terrain.viewport.width - 20) : pet.x;
      const ny = isFin(y) ? clamp(y, terrain.tabBarY + 24, terrain.statusBarY) : pet.y;
      pet.x = nx;
      pet.y = ny;
      pet.vx = 0;
      pet.vy = 0;
      pet.surfaceId = null;
      pet.surfaceKind = 'air';
      pet.surfaceOrientation = 'floor';
      pet.pose = 'dangle';
      pet.sym = 'bang';
      return {
        pet: snapshotPet(pet),
        hoverPreview: detectDragHoverPreviewAdapter({ x: nx, y: ny }, pet),
      };
    }

    function updateDrag(sessionId, x, y, dtSec = 0.033) {
      const pet = pets.get(sessionId);
      if (!pet || !pet.dragging) return null;
      const dt = clamp(Number(dtSec) || 0.033, 0.008, 0.12);
      const nx = clamp(Number(x) || pet.x, 20, terrain.viewport.width - 20);
      const ny = clamp(Number(y) || pet.y, terrain.tabBarY + 24, terrain.statusBarY);
      const instVx = clamp((nx - pet.x) / dt, -1400, 1400);
      const instVy = clamp((ny - pet.y) / dt, -1400, 1400);
      pet.dragVx = pet.dragVx * 0.55 + instVx * 0.45;
      pet.dragVy = pet.dragVy * 0.55 + instVy * 0.45;
      pet.x = nx;
      pet.y = ny;
      pet.vx = pet.dragVx;
      pet.vy = pet.dragVy;
      const prof = terrainPhysics.getSpeciesPhysics(pet.species);
      if (!prof.alwaysFaceViewer && M.abs(pet.dragVx) > 25) {
        pet.facing = pet.dragVx < 0 ? 'left' : 'right';
      }
      pet.pose = 'dangle';
      pet.sym = '';
      return detectDragHoverPreviewAdapter({ x: nx, y: ny }, pet);
    }

    function endDrag(sessionId, x, y, vx = null, vy = null) {
      const pet = pets.get(sessionId);
      if (!pet) return { ok: false, kind: 'none' };
      const dropX = isFin(x) ? clamp(x, 20, terrain.viewport.width - 20) : pet.x;
      const dropY = isFin(y) ? clamp(y, terrain.tabBarY + 24, terrain.statusBarY) : pet.y;
      const relVx = isFin(vx) ? vx : pet.dragVx;
      const relVy = isFin(vy) ? vy : pet.dragVy;
      pet.x = dropX;
      pet.y = dropY;
      pet.dragging = false;
      pet.dragVx = 0;
      pet.dragVy = 0;
      stats.dragsCompleted += 1;

      const target = computeDragReleaseTargetAdapter({ x: dropX, y: dropY }, { vx: relVx, vy: relVy }, pet);

      if (target.kind === 'stack' && target.targetPetId) {
        const res = stackPetOn(sessionId, target.targetPetId, { userInitiated: true });
        if (res.ok) {
          return { ok: true, kind: 'stack', ...res };
        }
      }

      if (target.kind === 'wall' && target.surfaceId) {
        const wall = terrain.surfaceById?.get(target.surfaceId);
        if (wall && wall.kind === 'wall') {
          pet.x = wall.x1;
          pet.y = clamp(isFin(target.y) ? target.y : dropY, wall.y1 + 20, M.max(wall.y1 + 20, wall.y2 - 20));
          pet.vx = 0;
          pet.vy = 0;
          pet.surfaceId = wall.id;
          pet.surfaceKind = 'wall';
          pet.surfaceOrientation = wall.side === 'right' ? 'wall-right' : 'wall-left';
          pet.inTossFall = false;
          pet.inDrop = false;
          pet.cue = { kind: 'toss_land', pose: 'squash', sym: 'spark', remainingSec: 0.35, durationSec: 0.35 };
          return { ok: true, kind: 'wall', surfaceId: wall.id, side: wall.side };
        }
      }

      if (target.kind === 'air_glide' && pet.species === 'pi') {
        pet.surfaceId = null;
        pet.surfaceKind = 'air';
        pet.surfaceOrientation = 'air';
        pet.inTossFall = false;
        pet.inDrop = false;
        const endX = clamp(dropX + (target.vx || 0) * 0.45, 40, terrain.viewport.width - 40);
        const endY = clamp(dropY + (target.vy || 0) * 0.45, terrain.tabBarY + 32, terrain.statusBarY - 32);
        const glideRoute = terrainPhysics.computeTerrainRoute(
          terrain,
          { x: dropX, y: dropY, surfaceId: null },
          { x: endX, y: endY },
          'pi',
          { mode: 'roam' }
        );
        assignRoute(pet, glideRoute);
        pet.pose = 'idle:hover';
        return { ok: true, kind: 'air_glide', x: endX, y: endY };
      }

      // Default: 'toss_fall' -> real 2D parabolic toss/gravity simulation
      startGravityDropForPet(pet, {
        vx: isFin(target.vx) ? target.vx : clamp(relVx, -560, 560),
        vy: isFin(target.vy) ? target.vy : clamp(relVy, -460, 260),
        gravity: isFin(target.gravity) ? target.gravity : 680,
        targetFloorId: target.targetFloorId,
        targetFloorY: target.targetFloorY,
      });
      return { ok: true, kind: 'toss_fall', targetFloorId: pet.tossTargetFloorId, targetFloorY: pet.tossTargetFloorY };
    }

    function cancelDrag(sessionId) {
      const pet = pets.get(sessionId);
      if (!pet || !pet.dragging) return false;
      pet.dragging = false;
      pet.dragVx = 0;
      pet.dragVy = 0;
      if (pet.species === 'pi') {
        pet.surfaceId = null;
        pet.surfaceKind = 'air';
        pet.surfaceOrientation = 'air';
        pet.vx = 0;
        pet.vy = 0;
        pet.pose = 'idle:hover';
      } else {
        startGravityDropForPet(pet, { vx: 0, vy: 12, gravity: 680 });
      }
      return true;
    }

    function stepTossFall(pet, dt) {
      const prof = terrainPhysics.getSpeciesPhysics(pet.species);
      const prevY = pet.y;
      const g = pet.tossGravity || 680;
      pet.vy = clamp((pet.vy || 0) + g * dt, -920, 980);
      pet.x += (pet.vx || 0) * dt;
      pet.y += pet.vy * dt;

      // Soft viewport left/right edge bounce (-0.45)
      const minX = 24;
      const maxX = M.max(minX + 10, terrain.viewport.width - 24);
      if (pet.x < minX) {
        pet.x = minX;
        pet.vx = M.abs(pet.vx || 0) * 0.45;
      } else if (pet.x > maxX) {
        pet.x = maxX;
        pet.vx = -M.abs(pet.vx || 0) * 0.45;
      }
      if (pet.y < terrain.tabBarY + 24) {
        pet.y = terrain.tabBarY + 24;
        if (pet.vy < 0) pet.vy = 0;
      }
      if (!prof.alwaysFaceViewer && M.abs(pet.vx) > 12) {
        pet.facing = pet.vx < 0 ? 'left' : 'right';
      }
      pet.inDrop = pet.vy >= 0;
      pet.inJumpArc = pet.vy < 0;
      pet.pose = pet.vy < -20 ? 'spinHop' : prof.canFly ? 'idle:hover' : 'dangle';
      pet.sym = '';

      // 1. Middle-pull cascade re-stack landing check (Stage 9 P1-2 height cap & P1-3 grounded-anchor guard!)
      if (pet.tossRestackTargetId) {
        const anchor = pets.get(pet.tossRestackTargetId);
        const targetChain = anchor ? getStackChain(anchor.sessionId) : [];
        const base = targetChain.length > 0 ? pets.get(targetChain[0]) : null;
        const actualTop = targetChain.length > 0 ? pets.get(targetChain[targetChain.length - 1]) : null;
        const fallingChain = getStackChain(pet.sessionId);
        const anchorValid =
          Boolean(anchor && base && actualTop) &&
          isValidStackAnchorPet(anchor) &&
          isValidStackAnchorPet(base) &&
          isValidStackAnchorPet(actualTop) &&
          !targetChain.includes(pet.sessionId);
        const fitsHeightCap = targetChain.length + fallingChain.length <= MAX_STACK_HEIGHT;

        if (anchorValid && fitsHeightCap) {
          const destY = actualTop.y - getStackHeadHeight(actualTop.species);
          pet.x += (actualTop.x - pet.x) * clamp(dt * 14, 0, 1);
          if (pet.vy >= 0 && pet.y >= destY) {
            actualTop.stackAboveId = pet.sessionId;
            pet.stackBelowId = actualTop.sessionId;
            reindexStackFromBase(base);
            pet.x = actualTop.x;
            pet.y = destY;
            pet.vx = 0;
            pet.vy = 0;
            pet.inTossFall = false;
            pet.inDrop = false;
            pet.inJumpArc = false;
            pet.tossRestackTargetId = null;
            pet.surfaceId = base.surfaceId;
            pet.surfaceKind = 'stack';
            pet.surfaceOrientation = 'floor';
            actualTop.cue = { kind: 'stack_cushion', pose: 'squash', sym: 'spark', remainingSec: 0.4, durationSec: 0.4 };
            pet.cue = { kind: 'toss_land', pose: 'squash', sym: 'spark', remainingSec: 0.35, durationSec: 0.35 };
            return;
          }
          return;
        }
        // Anchor left floor/grounded state or merging would exceed MAX_STACK_HEIGHT (4): drop cleanly to floor!
        pet.tossRestackTargetId = null;
        if (anchor && !fitsHeightCap && M.abs(pet.vx || 0) < 10) {
          const side = stackRng() < 0.5 ? -1 : 1;
          pet.vx = side * 65;
        }
      }

      // 2. Floor landing check (when descending)
      if (pet.vy >= 0) {
        let landedFloor = null;
        const floors = isFn(terrainPhysics.getRoamableFloors)
          ? terrainPhysics.getRoamableFloors(terrain)
          : (Array.isArray(terrain.floors) ? terrain.floors : []);
        let bestY = Infinity;
        for (let i = 0; i < floors.length; i += 1) {
          const f = floors[i];
          if (!f || f.length < 32) continue;
          if (pet.x >= f.x1 - 8 && pet.x <= f.x2 + 8 && prevY <= f.y1 + 8 && pet.y >= f.y1 && f.y1 < bestY) {
            bestY = f.y1;
            landedFloor = f;
          }
        }
        // Stage 9 P1-1: if falling pet enters/starts inside a composer rect, land cleanly on top of the composer!
        if (!landedFloor) {
          for (let i = 0; i < floors.length; i += 1) {
            const f = floors[i];
            if (!f || f.role !== 'composer' || f.length < 32) continue;
            const compBottom = f.rect && isFin(f.rect.bottom) ? f.rect.bottom : f.y1 + 96;
            if (pet.x >= f.x1 - 8 && pet.x <= f.x2 + 8 && pet.y >= f.y1 - 6 && pet.y <= compBottom + 44) {
              landedFloor = f;
              break;
            }
          }
        }
        if (!landedFloor && pet.y >= (pet.tossTargetFloorY || terrain.statusBarY)) {
          const targetFloorCand =
            pet.tossTargetFloorId && terrain.surfaceById?.get(pet.tossTargetFloorId)?.kind === 'floor'
              ? terrain.surfaceById.get(pet.tossTargetFloorId)
              : null;
          if (targetFloorCand && pet.x >= targetFloorCand.x1 - 24 && pet.x <= targetFloorCand.x2 + 24) {
            landedFloor = targetFloorCand;
          } else if (pet.y >= terrain.statusBarY) {
            landedFloor = findNearestFloorAtOrBelow(pet.x, pet.y) || floors[0] || null;
          }
        }
        if (landedFloor) {
          const excludeSet = new Set(getStackChain(pet.sessionId));
          const clear = findClearFloorSpot(pet.x, landedFloor.id, pet.species, excludeSet);
          if (M.abs(clear.x - pet.x) <= 10) {
            pet.x = clear.x;
          } else {
            const pad = M.max(20, getSpeciesVolume(pet.species).w * 0.5 + 2);
            pet.x = clamp(pet.x, landedFloor.x1 + pad, M.max(landedFloor.x1 + pad, landedFloor.x2 - pad));
          }
          pet.y = landedFloor.y1;
          pet.vx = 0;
          pet.vy = 0;
          pet.inTossFall = false;
          pet.inDrop = false;
          pet.inJumpArc = false;
          pet.route = null;
          pet.surfaceId = landedFloor.id;
          pet.surfaceKind = 'floor';
          pet.surfaceOrientation = 'floor';
          if (pet.stackAboveId) {
            reindexStackFromBase(pet);
          }
          pet.cue = { kind: 'toss_land', pose: 'squash', sym: 'spark', remainingSec: 0.35, durationSec: 0.35 };
          if (pet.stage === LIFECYCLE_STAGES.WORKING) {
            pet.workCyclePhase = 'pause';
            pet.workCycleRemainingSec = M.max(pet.workCycleRemainingSec || 0, 1.5);
          }
        }
      }
    }

    // ============================================================================
    // Stage 8 AABB Volume Collision & Non-Overlapping Passing Engine
    // ============================================================================

    function evaluateAndResolveCollisions(dt) {
      // Clean expired pass cooldowns directly in-place (zero spread allocation!)
      for (const [k, exp] of passCooldowns) {
        if (simTimeSec >= exp) passCooldowns.delete(k);
      }

      // 1. Advance active passingState choreography (3 context-aware "借过" multi-phase animations + yield_turn!)
      for (const pet of pets.values()) {
        if (!pet.passingState) continue;
        const ps = pet.passingState;
        if (pet.dragging || pet.inTossFall || pet.stackBelowId || (ps.peerId && isInSameStack(pet.sessionId, ps.peerId))) {
          clearPassingWithPeer(pet, { dropIfAirborne: false });
          continue;
        }
        const at = pet.animTransform || resetAnimTransform(pet);
        const pDir = Number(ps.dir) || (ps.endX != null && ps.startX != null && ps.endX < ps.startX ? -1 : 1);

        if (ps.mode === 'polite_pass_yield') {
          ps.remainingSec -= dt;
          const dur = M.max(0.25, ps.durationSec || 1.2);
          const u = clamp(1 - ps.remainingSec / dur, 0, 1);
          const variant = ps.yieldVariant || 'leapfrog_vault';
          pet.vx = 0;
          pet.vy = 0;
          at.variant = variant;

          if (variant === 'narrow_sidestep') {
            // Variant 2 yielder: polite step-back & lean-back bow (+14deg), then synchronized recovery nod!
            if (u < 0.18) {
              const p = easeOutCubic(u / 0.18);
              at.phase = 'bow';
              at.scaleY = +(1 - 0.22 * p).toFixed(3);
              at.scaleX = +(1 - 0.14 * p).toFixed(3);
              at.rotateRad = +(-pDir * 0.244 * p).toFixed(4);
              at.offsetX = +(-pDir * 7 * p).toFixed(2);
              at.offsetY = +(2 * p).toFixed(2);
              at.emoteGlyph = '~';
              pet.pose = ps.yieldPose || 'lookNod';
              pet.sym = 'note';
            } else if (u < 0.82) {
              at.phase = 'bow';
              at.scaleY = 0.78;
              at.scaleX = 0.86;
              at.rotateRad = +(-pDir * 0.244).toFixed(4);
              at.offsetX = +(-pDir * 7).toFixed(2);
              at.offsetY = 2;
              pet.pose = ps.yieldPose || 'lookNod';
              pet.sym = 'note';
            } else {
              const r = clamp((u - 0.82) / 0.18, 0, 1);
              const spring = M.sin(r * M.PI);
              at.phase = 'recovery';
              at.scaleY = +(0.78 + 0.22 * r + 0.1 * spring).toFixed(3);
              at.scaleX = +(0.86 + 0.14 * r - 0.06 * spring).toFixed(3);
              at.rotateRad = +(-pDir * 0.244 * (1 - r)).toFixed(4);
              at.offsetX = +(-pDir * 7 * (1 - r)).toFixed(2);
              at.offsetY = +(2 * (1 - r)).toFixed(2);
              if (!ps._fxRecover) {
                ps._fxRecover = true;
                emitInteractionFx('spark', pet.x, pet.y - 34, { count: 2, species: pet.species });
              }
              pet.pose = 'lookNod';
              pet.sym = 'spark';
            }
          } else if (variant === 'aerial_swoop') {
            // Variant 3 peer underneath Pi swoop: happy upward glance + cheerful trot bob
            const bob = M.sin(u * M.PI * 3);
            at.phase = 'swoop';
            at.scaleY = +(1 + 0.06 * M.abs(bob)).toFixed(3);
            at.scaleX = +(1 - 0.04 * M.abs(bob)).toFixed(3);
            at.rotateRad = +(pDir * 0.09 * M.sin(u * M.PI)).toFixed(4);
            pet.pose = u > 0.2 && u < 0.8 ? 'wow' : ps.yieldPose || 'lookNod';
            pet.sym = 'spark';
          } else {
            // Variant 1 yielder (leapfrog_vault): Phase 1 polite crouch (scaleY=0.68, scaleX=1.26, tilt ±6deg),
            // Phase 2 subtle shift back + upward glance as peer vaults overhead, Phase 3 spring back upright (scaleY 1.14 -> 1.0)!
            if (u < 0.18) {
              const p = easeOutCubic(u / 0.18);
              at.phase = 'anticipation';
              at.scaleY = +(1 - 0.32 * p).toFixed(3);
              at.scaleX = +(1 + 0.26 * p).toFixed(3);
              at.rotateRad = +(-pDir * 0.105 * p).toFixed(4);
              at.emoteGlyph = '~';
              if (!ps._fxStart) {
                ps._fxStart = true;
                emitInteractionFx('dust', pet.x, pet.y, { count: 2, dir: -pDir, species: pet.species });
              }
              pet.pose = ps.yieldPose || 'squash';
              pet.sym = 'note';
            } else if (u < 0.76) {
              const v = clamp((u - 0.18) / 0.58, 0, 1);
              const shift = M.sin(v * M.PI);
              at.phase = 'vault';
              at.scaleY = +(0.68 + 0.04 * shift).toFixed(3);
              at.scaleX = +(1.26 - 0.04 * shift).toFixed(3);
              at.rotateRad = +(-pDir * 0.105 + pDir * 0.16 * shift).toFixed(4);
              at.offsetX = +(-pDir * 8 * shift).toFixed(2);
              pet.pose = v > 0.22 && v < 0.78 ? 'wow' : ps.yieldPose || 'squash';
              pet.sym = 'spark';
            } else {
              const r = clamp((u - 0.76) / 0.24, 0, 1);
              const overshoot = M.sin(r * M.PI);
              at.phase = 'landing';
              at.scaleY = +(0.72 + 0.28 * r + 0.14 * overshoot).toFixed(3);
              at.scaleX = +(1.22 - 0.22 * r - 0.10 * overshoot).toFixed(3);
              at.rotateRad = +(pDir * 0.05 * overshoot).toFixed(4);
              at.offsetY = +(-3.5 * overshoot).toFixed(2);
              if (!ps._fxRecover) {
                ps._fxRecover = true;
                emitInteractionFx('spark', pet.x, pet.y - 36, { count: 3, species: pet.species });
              }
              pet.pose = 'lookNod';
              pet.sym = 'spark';
            }
          }
          ps.phase = at.phase;
          if (ps.remainingSec <= 0) pet.passingState = null;
        } else if (ps.mode === 'yield_turn_peer') {
          ps.remainingSec -= dt;
          const dur = M.max(0.2, ps.durationSec || 0.75);
          const u = clamp(1 - ps.remainingSec / dur, 0, 1);
          const waveBounce = M.sin(u * M.PI * 2);
          at.variant = 'yield_turn';
          at.phase = u < 0.45 ? 'bow' : 'recovery';
          at.scaleY = +(1 - 0.14 * M.sin(u * M.PI) + 0.06 * M.max(0, waveBounce)).toFixed(3);
          at.scaleX = +(1 + 0.10 * M.sin(u * M.PI)).toFixed(3);
          at.rotateRad = +(pDir * 0.12 * M.sin(u * M.PI * 2)).toFixed(4);
          pet.vx = 0;
          pet.vy = 0;
          pet.pose = ps.yieldPose || 'wave';
          pet.sym = 'note';
          if (ps.remainingSec <= 0) pet.passingState = null;
        } else if (ps.mode === 'yield_turn_mover') {
          ps.remainingSec -= dt;
          const dur = M.max(0.2, ps.durationSec || 0.75);
          const u = clamp(1 - ps.remainingSec / dur, 0, 1);
          at.variant = 'yield_turn';
          at.phase = u < 0.4 ? 'bow' : 'recovery';
          at.scaleY = +(1 - 0.16 * M.sin(u * M.PI) + 0.08 * M.sin(clamp((u - 0.5) * 2, 0, 1) * M.PI)).toFixed(3);
          at.scaleX = +(1 + 0.12 * M.sin(u * M.PI)).toFixed(3);
          at.rotateRad = +(-(Number(ps.turnDir) || -1) * 0.15 * M.sin(u * M.PI)).toFixed(4);
          if (!ps._fxTurnDust && u >= 0.55) {
            ps._fxTurnDust = true;
            emitInteractionFx('dust', pet.x, pet.y, { count: 3, dir: Number(ps.turnDir) || -1, species: pet.species });
          }
          pet.vx = 0;
          pet.vy = 0;
          pet.pose = ps.passPose || 'lookNod';
          pet.sym = 'note';
          // Gentle zero-snap backing nudge only if already overlapping the blocker
          const peer = ps.peerId ? pets.get(ps.peerId) : null;
          if (peer && dt > 0) {
            const boxM = getPetBoundingBox(pet);
            const boxP = getPetBoundingBox(peer);
            const maxNudge = clamp(dt * 120, 1.0, 4.5);
            if ((ps.surfaceKind || pet.surfaceKind) === 'floor' && M.abs(pet.y - peer.y) <= 8) {
              const minSep = (boxM.w + boxP.w) * 0.5 + 4;
              const gap = M.abs(pet.x - peer.x);
              if (gap < minSep) {
                const surf = pet.surfaceId ? terrain.surfaceById?.get(pet.surfaceId) : null;
                const lo = surf ? surf.x1 + 20 : 20;
                const hi = surf ? M.max(lo, surf.x2 - 20) : terrain.viewport.width - 20;
                const awayDir = Number(ps.turnDir) || (pet.x <= peer.x ? -1 : 1);
                const prevX = pet.x;
                pet.x = clamp(pet.x + awayDir * M.min(minSep - gap, maxNudge), lo, hi);
                if (pet.route && M.abs(pet.x - prevX) > 0.05) {
                  pet.route = null;
                  pet.waypointIdx = 0;
                  pet.segElapsed = 0;
                }
              }
            } else if ((ps.surfaceKind || pet.surfaceKind) === 'wall' && pet.surfaceId && pet.surfaceId === peer.surfaceId) {
              const minSepY = (boxM.h + boxP.h) * 0.5 + 4;
              const gapY = M.abs(pet.y - peer.y);
              if (gapY < minSepY) {
                const wall = pet.surfaceId ? terrain.surfaceById?.get(pet.surfaceId) : null;
                const lo = wall ? wall.y1 + 20 : terrain.tabBarY + 20;
                const hi = wall ? M.max(lo, wall.y2 - 20) : terrain.statusBarY - 20;
                const awayDirY = Number(ps.turnDir) || (pet.y <= peer.y ? -1 : 1);
                const prevY = pet.y;
                pet.y = clamp(pet.y + awayDirY * M.min(minSepY - gapY, maxNudge), lo, hi);
                if (pet.route && M.abs(pet.y - prevY) > 0.05) {
                  pet.route = null;
                  pet.waypointIdx = 0;
                  pet.segElapsed = 0;
                }
              }
            }
          }
          if (ps.remainingSec <= 0) {
            const turnDir = Number(ps.turnDir) || -1;
            const surfKind = ps.surfaceKind || pet.surfaceKind;
            pet.passingState = null;
            pet.route = null;
            pet.waypointIdx = 0;
            pet.segElapsed = 0;
            const prof = terrainPhysics.getSpeciesPhysics(pet.species);
            if (surfKind === 'floor') {
              if (!prof.alwaysFaceViewer) pet.facing = turnDir < 0 ? 'left' : 'right';
              pet.moveDir = turnDir < 0 ? 'left' : 'right';
              const surf = pet.surfaceId ? terrain.surfaceById?.get(pet.surfaceId) : null;
              if (surf && surf.kind === 'floor') {
                const margin = M.max(24, getSpeciesVolume(pet.species).w * 0.5 + 6);
                const rawRetreatX = clamp(pet.x + turnDir * randRange(rng, 72, 148), surf.x1 + margin, surf.x2 - margin);
                const clearRetreat = findClearFloorSpot(rawRetreatX, surf.id, pet.species, new Set([pet.sessionId]));
                const destX = clearRetreat && clearRetreat.foundClear ? clearRetreat.x : rawRetreatX;
                if (M.abs(destX - pet.x) >= 16) {
                  const backRoute = terrainPhysics.computeTerrainRoute(
                    terrain,
                    { x: pet.x, y: pet.y, surfaceId: surf.id },
                    { x: destX, y: surf.y1, surfaceId: surf.id },
                    pet.species,
                    { mode: 'roam' }
                  );
                  if (backRoute.reachable && backRoute.waypoints.length >= 2) assignRoute(pet, backRoute);
                }
              }
            } else if (surfKind === 'wall') {
              pet.moveDir = turnDir < 0 ? 'up' : 'down';
              const wall = pet.surfaceId ? terrain.surfaceById?.get(pet.surfaceId) : null;
              if (wall && wall.kind === 'wall') {
                const margin = M.max(24, getSpeciesVolume(pet.species).h * 0.5 + 6);
                const destY = clamp(pet.y + turnDir * randRange(rng, 68, 136), wall.y1 + margin, wall.y2 - margin);
                if (M.abs(destY - pet.y) >= 16) {
                  const backRoute = terrainPhysics.computeTerrainRoute(
                    terrain,
                    { x: pet.x, y: pet.y, surfaceId: wall.id },
                    { x: wall.x1, y: destY, surfaceId: wall.id },
                    pet.species,
                    { mode: 'roam' }
                  );
                  if (backRoute.reachable && backRoute.waypoints.length >= 2) assignRoute(pet, backRoute);
                }
              }
            }
          }
        } else if (ps.mode === 'polite_pass_go') {
          ps.remainingSec -= dt;
          const dur = M.max(0.25, ps.durationSec || 1.24);
          const u = clamp(1 - ps.remainingSec / dur, 0, 1);
          const variant = ps.yieldVariant || ((ps.archLiftPx || 0) >= 24 ? 'leapfrog_vault' : 'narrow_sidestep');
          const isWallPass = ps.surfaceKind === 'wall' || M.abs(ps.archOutPx || 0) > 0.5;
          at.variant = isWallPass ? 'wall_sidestep' : variant;
          let nextX = pet.x;
          let nextY = pet.y;

          if (isWallPass) {
            const smooth = u * u * (3 - 2 * u);
            const archEnv = M.sin(M.PI * u);
            nextX = ps.startX + (ps.endX - ps.startX) * smooth + (ps.archOutPx || 0) * archEnv;
            nextY = ps.startY + (ps.endY - ps.startY) * smooth;
            at.phase = u < 0.2 ? 'anticipation' : u < 0.8 ? 'vault' : 'landing';
            at.scaleY = +(1 + 0.10 * archEnv).toFixed(3);
            at.scaleX = +(1 - 0.08 * archEnv).toFixed(3);
            pet.pose = 'walk';
          } else if (variant === 'narrow_sidestep') {
            // Variant 2 passer: Phase 1 brake/prep -> Phase 2 brisk tiptoe scurry (5 rapid 5-8px hops, ±11deg tilt, footstep dust!) -> Phase 3 polite nod!
            if (u < 0.18) {
              const p = easeOutCubic(u / 0.18);
              nextX = ps.startX;
              nextY = ps.startY;
              at.phase = 'anticipation';
              at.scaleY = +(1 - 0.16 * p).toFixed(3);
              at.scaleX = +(1 + 0.12 * p).toFixed(3);
              at.rotateRad = +(pDir * 0.10 * p).toFixed(4);
              at.emoteGlyph = '!';
              if (!ps._fxStart) {
                ps._fxStart = true;
                emitInteractionFx('dust', pet.x, pet.y, { count: 3, dir: -pDir, species: pet.species });
              }
              pet.pose = 'lookNod';
              ps.passPose = 'lookNod';
            } else if (u < 0.82) {
              const v = clamp((u - 0.18) / 0.64, 0, 1);
              const smooth = v * v * (3 - 2 * v);
              const hopPhase = v * 5 * M.PI;
              const hopLift = M.abs(M.sin(hopPhase)) * clamp(Number(ps.vaultPeakPx) || Number(ps.archLiftPx) || 7.5, 2.5, 8.5);
              nextX = ps.startX + (ps.endX - ps.startX) * smooth;
              nextY = ps.startY + (ps.endY - ps.startY) * smooth - hopLift;
              at.phase = 'scurry';
              at.scaleY = +(0.96 + 0.12 * M.abs(M.sin(hopPhase))).toFixed(3);
              at.scaleX = +(1.04 - 0.10 * M.abs(M.sin(hopPhase))).toFixed(3);
              at.rotateRad = +(M.sin(hopPhase) * 0.192).toFixed(4); // +-11 deg alternating tiptoe tilt
              const stepIdx = M.floor(v * 5);
              if (stepIdx > (ps._fxStepIdx ?? -1)) {
                ps._fxStepIdx = stepIdx;
                emitInteractionFx('dust', nextX, ps.startY, { count: 2, dir: -pDir, species: pet.species });
              }
              pet.pose = 'walk';
              ps.passPose = 'walk';
            } else {
              const r = clamp((u - 0.82) / 0.18, 0, 1);
              const nod = M.sin(r * M.PI);
              nextX = ps.endX;
              nextY = ps.endY;
              at.phase = 'recovery';
              at.scaleY = +(1 - 0.12 * nod + 0.05 * M.sin(clamp((r - 0.5) * 2, 0, 1) * M.PI)).toFixed(3);
              at.scaleX = +(1 + 0.10 * nod).toFixed(3);
              at.rotateRad = +(-pDir * 0.08 * nod).toFixed(4);
              if (!ps._fxLand) {
                ps._fxLand = true;
                emitInteractionFx('spark', nextX, nextY - 34, { count: 2, species: pet.species });
              }
              pet.pose = 'lookNod';
              ps.passPose = 'lookNod';
            }
          } else {
            // Variant 1 passer (leapfrog_vault): Phase 1 coil (0..0.18) -> Phase 2 parabolic vault 36-44px (0.18..0.76) -> Phase 3 landing squash & rebound (0.76..1.0)!
            if (u < 0.18) {
              const p = easeOutCubic(u / 0.18);
              nextX = ps.startX;
              nextY = ps.startY;
              at.phase = 'anticipation';
              at.scaleY = +(1 - 0.24 * p).toFixed(3); // coils to 0.76
              at.scaleX = +(1 + 0.18 * p).toFixed(3); // widens to 1.18
              at.rotateRad = +(pDir * 0.13 * p).toFixed(4);
              at.emoteGlyph = '!';
              if (!ps._fxStart) {
                ps._fxStart = true;
                emitInteractionFx('dust', pet.x, pet.y, { count: 3, dir: -pDir, species: pet.species });
                emitInteractionFx('spark', pet.x, pet.y - 38, { count: 2, species: pet.species });
              }
              pet.pose = 'squash';
              ps.passPose = 'squash';
            } else if (u < 0.76) {
              const v = clamp((u - 0.18) / 0.58, 0, 1);
              const smooth = v * v * (3 - 2 * v);
              const parabola = 4 * v * (1 - v); // exact gravity-curved parabola peaking at 1.0 at v=0.5
              const lift = clamp(Number(ps.vaultPeakPx) || Number(ps.archLiftPx) || 40, 28, 48);
              nextX = ps.startX + (ps.endX - ps.startX) * smooth;
              nextY = ps.startY + (ps.endY - ps.startY) * smooth - lift * parabola;
              at.phase = 'vault';
              if (v < 0.24) {
                const tv = v / 0.24;
                at.scaleY = +(0.90 + 0.34 * M.sin(tv * M.PI * 0.5)).toFixed(3); // takeoff stretch up to 1.24
                at.scaleX = +(1.08 - 0.26 * M.sin(tv * M.PI * 0.5)).toFixed(3); // narrows to 0.82
              } else {
                const midStretch = M.abs(1 - 2 * v);
                at.scaleY = +(1.04 + 0.16 * midStretch).toFixed(3);
                at.scaleX = +(0.96 - 0.12 * midStretch).toFixed(3);
              }
              // Smooth pitch sweep: -20deg (-0.349rad) takeoff -> 0deg apex -> +16deg (+0.279rad) descent
              const pitchDeg = v < 0.5 ? -20 * (1 - 2 * v) : 16 * ((v - 0.5) * 2);
              at.rotateRad = +(pDir * (pitchDeg * M.PI / 180)).toFixed(4);
              if (!ps._fxTakeoff) {
                ps._fxTakeoff = true;
                emitInteractionFx('dust', ps.startX, ps.startY, { count: 4, dir: -pDir, species: pet.species });
              }
              const trailBucket = M.floor(v * 4);
              if (trailBucket > (ps._fxTrailIdx ?? -1) && trailBucket < 4) {
                ps._fxTrailIdx = trailBucket;
                emitInteractionFx('wind', nextX - pDir * 10, nextY - 22, { count: 2, dir: -pDir, species: pet.species });
              }
              pet.pose = 'spinHop';
              ps.passPose = 'spinHop';
            } else {
              const r = clamp((u - 0.76) / 0.24, 0, 1);
              nextX = ps.endX;
              nextY = ps.endY;
              at.phase = 'landing';
              if (!ps._fxLand) {
                ps._fxLand = true;
                emitInteractionFx('dust', nextX - 10, nextY, { count: 3, dir: -1, species: pet.species });
                emitInteractionFx('dust', nextX + 10, nextY, { count: 3, dir: 1, species: pet.species });
                emitInteractionFx('spark', nextX, nextY - 34, { count: 3, species: pet.species });
              }
              if (r < 0.42) {
                const sq = M.sin((r / 0.42) * M.PI);
                at.scaleY = +(1 - 0.26 * sq).toFixed(3); // landing squash to 0.74
                at.scaleX = +(1 + 0.26 * sq).toFixed(3); // widens to 1.26
                at.rotateRad = +(pDir * 0.08 * sq).toFixed(4);
                pet.pose = 'squash';
                ps.passPose = 'squash';
              } else {
                const reb = clamp((r - 0.42) / 0.58, 0, 1);
                const bounce = M.sin(reb * M.PI);
                at.scaleY = +(1 + 0.07 * bounce).toFixed(3); // damped rebound overshoot 1.07 -> 1.0
                at.scaleX = +(1 - 0.05 * bounce).toFixed(3);
                at.offsetY = +(-4.5 * bounce).toFixed(2);
                pet.pose = 'happy';
                ps.passPose = 'happy';
              }
            }
          }

          pet.vx = (nextX - pet.x) / M.max(0.01, dt);
          pet.vy = (nextY - pet.y) / M.max(0.01, dt);
          pet.x = nextX;
          pet.y = nextY;
          ps.phase = at.phase;
          const prof = terrainPhysics.getSpeciesPhysics(pet.species);
          if (!prof.alwaysFaceViewer && M.abs(ps.endX - ps.startX) > 1) {
            pet.facing = ps.endX < ps.startX ? 'left' : 'right';
          }
          if (ps.remainingSec <= 0) {
            pet.x = ps.endX;
            pet.y = ps.endY;
            pet.vx = 0;
            pet.vy = 0;
            pet.passingState = null;
            // Re-plan route cleanly from new post-pass coordinate if route was interrupted
            if (pet.route && Array.isArray(pet.route.waypoints) && pet.route.waypoints.length > 0) {
              const finalWp = pet.route.waypoints[pet.route.waypoints.length - 1];
              if (M.hypot(finalWp.x - pet.x, finalWp.y - pet.y) > 20) {
                const resumed = terrainPhysics.computeTerrainRoute(
                  terrain,
                  { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
                  finalWp,
                  pet.species,
                  { mode: pet.route.mode || 'roam' }
                );
                if (resumed.reachable && resumed.waypoints.length >= 2) assignRoute(pet, resumed);
                else pet.route = null;
              } else {
                pet.route = null;
              }
            }
          }
        } else if (ps.mode === 'leap_over') {
          // Variant 1 (Cat/Clawd): Phase 1 Anticipation Coil (0.20s) -> Phase 2 Zero-Graze Parabolic Vault + 360° Tuck-Flip -> Phase 3 Landing Squash & Rebound (0.34s)!
          at.variant = 'leapfrog_vault';
          if (ps.phase === 'anticipation') {
            ps.anticipationRemainingSec = M.max(0, (ps.anticipationRemainingSec || 0) - dt);
            const aDur = M.max(0.08, ps.anticipationSec || 0.20);
            const p = easeOutCubic(clamp(1 - ps.anticipationRemainingSec / aDur, 0, 1));
            at.phase = 'anticipation';
            at.scaleY = +(1 - 0.24 * p).toFixed(3); // coils to 0.76
            at.scaleX = +(1 + 0.18 * p).toFixed(3); // widens to 1.18
            at.rotateRad = +(pDir * 0.14 * p).toFixed(4);
            at.emoteGlyph = '!';
            pet.vx = 0;
            pet.vy = 0;
            pet.pose = 'squash';
            pet.sym = 'spark';
            if (!ps._fxStart) {
              ps._fxStart = true;
              emitInteractionFx('dust', pet.x, pet.y, { count: 3, dir: -pDir, species: pet.species });
              emitInteractionFx('spark', pet.x, pet.y - 38, { count: 2, species: pet.species });
            }
            if (ps.anticipationRemainingSec <= 0) {
              ps.phase = 'vault';
              ps.vaultElapsedSec = 0;
              assignRoute(pet, ps.bypassRoute);
              emitInteractionFx('dust', pet.x, pet.y, { count: 4, dir: -pDir, species: pet.species });
            }
          } else if (ps.phase === 'landing') {
            ps.landingRemainingSec = M.max(0, (ps.landingRemainingSec || 0) - dt);
            const lDur = M.max(0.12, ps.landingSec || 0.34);
            const r = clamp(1 - ps.landingRemainingSec / lDur, 0, 1);
            at.phase = 'landing';
            pet.vx = 0;
            pet.vy = 0;
            if (!ps._fxLand) {
              ps._fxLand = true;
              emitInteractionFx('dust', pet.x - 10, pet.y, { count: 3, dir: -1, species: pet.species });
              emitInteractionFx('dust', pet.x + 10, pet.y, { count: 3, dir: 1, species: pet.species });
              emitInteractionFx('spark', pet.x, pet.y - 34, { count: 3, species: pet.species });
            }
            if (r < 0.42) {
              const sq = M.sin((r / 0.42) * M.PI);
              at.scaleY = +(1 - 0.26 * sq).toFixed(3);
              at.scaleX = +(1 + 0.26 * sq).toFixed(3);
              at.rotateRad = +(pDir * 0.08 * sq).toFixed(4);
              pet.pose = 'squash';
            } else {
              const reb = clamp((r - 0.42) / 0.58, 0, 1);
              const bounce = M.sin(reb * M.PI);
              at.scaleY = +(1 + 0.07 * bounce).toFixed(3);
              at.scaleX = +(1 - 0.05 * bounce).toFixed(3);
              at.offsetY = +(-5 * bounce).toFixed(2);
              pet.pose = 'happy';
            }
            if (ps.landingRemainingSec <= 0) {
              const resumeTarget = ps.resumeTarget || null;
              const resumeMode = ps.resumeMode || 'roam';
              pet.passingState = null;
              if (!pet.route && resumeTarget && M.hypot(resumeTarget.x - pet.x, resumeTarget.y - pet.y) > 20) {
                const resumed = terrainPhysics.computeTerrainRoute(
                  terrain,
                  { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
                  resumeTarget,
                  pet.species,
                  { mode: resumeMode }
                );
                if (resumed.reachable && resumed.waypoints.length >= 2) {
                  assignRoute(pet, resumed);
                }
              }
            }
          } else {
            // Phase 2: Mid-air vault along bypassRoute!
            ps.vaultElapsedSec = (ps.vaultElapsedSec || 0) + dt;
            const vDur = M.max(0.25, ps.vaultDurSec || 0.56);
            const v = clamp(ps.vaultElapsedSec / vDur, 0, 1);
            at.phase = 'vault';
            if (v < 0.22) {
              const tv = v / 0.22;
              at.scaleY = +(0.90 + 0.34 * M.sin(tv * M.PI * 0.5)).toFixed(3);
              at.scaleX = +(1.08 - 0.26 * M.sin(tv * M.PI * 0.5)).toFixed(3);
            } else {
              at.scaleY = +(1.05 + 0.14 * M.abs(1 - 2 * v)).toFixed(3);
              at.scaleX = +(0.95 - 0.10 * M.abs(1 - 2 * v)).toFixed(3);
            }
            // Expressive agile 360deg mid-air tuck-flip on cat/clawd!
            const flipProgress = clamp((v - 0.12) / 0.74, 0, 1);
            const flipEased = flipProgress * flipProgress * (3 - 2 * flipProgress);
            at.rotateRad = +(pDir * flipEased * M.PI * 2).toFixed(4);
            const trailBucket = M.floor(v * 5);
            if (trailBucket > (ps._fxTrailIdx ?? -1) && trailBucket < 5) {
              ps._fxTrailIdx = trailBucket;
              emitInteractionFx('wind', pet.x - pDir * 10, pet.y - 20, { count: 2, dir: -pDir, species: pet.species });
            }
            if (pet.route !== ps.bypassRoute || (!pet.inJumpArc && !pet.route)) {
              const floorBelow = findNearestFloorAtOrBelow(pet.x, pet.y);
              const targetY = floorBelow ? floorBelow.y1 : terrain.statusBarY;
              if (pet.y < targetY - 6) {
                clearPassingWithPeer(pet, { dropIfAirborne: true });
              } else {
                ps.phase = 'landing';
                ps.landingRemainingSec = ps.landingSec || 0.34;
              }
            }
          }
        } else if (ps.mode === 'swoop_over') {
          // Variant 3 (Pi Hummingbird): Sharp upward bank ±18deg, sleek stretch & wing-shimmer trail!
          ps.swoopElapsedSec = (ps.swoopElapsedSec || 0) + dt;
          const sDur = M.max(0.35, ps.swoopDurSec || 0.75);
          const v = clamp(ps.swoopElapsedSec / sDur, 0, 1);
          at.variant = 'aerial_swoop';
          at.phase = 'swoop';
          // Sharp bank: -18deg climb -> 0deg apex -> +14deg smooth swoop-down
          const bankDeg = v < 0.45 ? -18 * M.sin((v / 0.45) * M.PI * 0.5) : 14 * M.sin(((v - 0.45) / 0.55) * M.PI);
          at.rotateRad = +(pDir * (bankDeg * M.PI / 180)).toFixed(4);
          at.scaleX = +(1 + 0.12 * M.sin(v * M.PI)).toFixed(3);
          at.scaleY = +(1 - 0.08 * M.sin(v * M.PI)).toFixed(3);
          const shimmerBucket = M.floor(v * 6);
          if (shimmerBucket > (ps._fxTrailIdx ?? -1) && shimmerBucket < 6) {
            ps._fxTrailIdx = shimmerBucket;
            emitInteractionFx('wind', pet.x - pDir * 12, pet.y - 18, { count: 2, dir: -pDir, species: 'pi' });
          }
          if (pet.route !== ps.bypassRoute || (!pet.inJumpArc && !pet.route)) {
            const resumeTarget = ps.resumeTarget || null;
            const resumeMode = ps.resumeMode || 'roam';
            pet.passingState = null;
            if (!pet.route && resumeTarget && M.hypot(resumeTarget.x - pet.x, resumeTarget.y - pet.y) > 20) {
              const resumed = terrainPhysics.computeTerrainRoute(
                terrain,
                { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
                resumeTarget,
                pet.species,
                { mode: resumeMode }
              );
              if (resumed.reachable && resumed.waypoints.length >= 2) {
                assignRoute(pet, resumed);
              }
            }
          }
        }
      }

      // 2. Collect eligible grounded/wall pets for pairwise collision detection
      const active = [];
      for (const p of pets.values()) {
        if (!p.visible) continue;
        if (p.dragging || p.inTossFall || p.inJumpArc || p.inDrop) continue;
        if (p.stage === LIFECYCLE_STAGES.SPAWNING || p.stage === LIFECYCLE_STAGES.RETIRING || p.stage === LIFECYCLE_STAGES.RETIRED) continue;
        if (p.stackBelowId) continue; // stacked riders ride on their base column
        active.push(p);
      }

      for (let i = 0; i < active.length; i += 1) {
        const a = active[i];
        for (let j = i + 1; j < active.length; j += 1) {
          const b = active[j];
          if (isInSameStack(a.sessionId, b.sessionId)) continue;
          if (a.passingState || b.passingState) continue;

          const sharedFloor = a.surfaceKind === 'floor' && b.surfaceKind === 'floor' && M.abs(a.y - b.y) <= 8;
          const sharedWall = a.surfaceKind === 'wall' && b.surfaceKind === 'wall' && a.surfaceId && a.surfaceId === b.surfaceId;
          const piLowAirPass =
            (a.species === 'pi' && a.surfaceKind === 'air' && b.surfaceKind === 'floor' && M.abs(a.y - b.y) <= 28) ||
            (b.species === 'pi' && b.surfaceKind === 'air' && a.surfaceKind === 'floor' && M.abs(a.y - b.y) <= 28);
          if (!sharedFloor && !sharedWall && !piLowAirPass) continue;

          const boxA = getPetBoundingBox(a);
          const boxB = getPetBoundingBox(b);
          const pk = pairKey(a.sessionId, b.sessionId);

          // 2A. Proactive Passing Trigger when one pet moves toward the other within edge gap <= 24px
          if (!passCooldowns.has(pk)) {
            let mover = null;
            let blocker = null;
            let desiredDir = 1;
            let edgeGap = Infinity;

            if (sharedFloor || piLowAirPass) {
              const aMovesToB = M.abs(a.vx) > 4 && (b.x - a.x) * a.vx > 0;
              const bMovesToA = M.abs(b.vx) > 4 && (a.x - b.x) * b.vx > 0;
              edgeGap = M.abs(a.x - b.x) - (boxA.w + boxB.w) * 0.5;
              const trigGap = piLowAirPass ? 32 : 24;
              if (edgeGap <= trigGap && (aMovesToB || bMovesToA)) {
                if (piLowAirPass) {
                  if (a.species === 'pi' && aMovesToB) {
                    mover = a; blocker = b; desiredDir = a.vx >= 0 ? 1 : -1;
                  } else if (b.species === 'pi' && bMovesToA) {
                    mover = b; blocker = a; desiredDir = b.vx >= 0 ? 1 : -1;
                  }
                } else if (aMovesToB && (!bMovesToA || M.abs(a.vx) >= M.abs(b.vx))) {
                  mover = a; blocker = b; desiredDir = a.vx >= 0 ? 1 : -1;
                } else {
                  mover = b; blocker = a; desiredDir = b.vx >= 0 ? 1 : -1;
                }
              }
            } else if (sharedWall) {
              const aMovesToB = M.abs(a.vy) > 4 && (b.y - a.y) * a.vy > 0;
              const bMovesToA = M.abs(b.vy) > 4 && (a.y - b.y) * b.vy > 0;
              edgeGap = M.abs(a.y - b.y) - (boxA.h + boxB.h) * 0.5;
              if (edgeGap <= 24 && (aMovesToB || bMovesToA)) {
                if (aMovesToB && (!bMovesToA || M.abs(a.vy) >= M.abs(b.vy))) {
                  mover = a; blocker = b; desiredDir = a.vy >= 0 ? 1 : -1;
                } else {
                  mover = b; blocker = a; desiredDir = b.vy >= 0 ? 1 : -1;
                }
              }
            }

            if (mover && blocker) {
              // Do not trigger proactive passing/stacking when mover's route intentionally stops clear on the near side of blocker
              const moverWps = mover.route && Array.isArray(mover.route.waypoints) ? mover.route.waypoints : null;
              const finalWp = moverWps && moverWps.length > 0 ? moverWps[moverWps.length - 1] : null;
              let stopsClearBeforeBlocker = false;
              if (finalWp && edgeGap > 4) {
                const boxM = getPetBoundingBox(mover);
                const boxBlocker = getPetBoundingBox(blocker);
                if (sharedFloor && M.abs(finalWp.y - blocker.y) <= 12) {
                  const nearGap = (blocker.x - finalWp.x) * desiredDir;
                  if (nearGap >= (boxM.w + boxBlocker.w) * 0.5 + 2) {
                    stopsClearBeforeBlocker = true;
                  }
                } else if (sharedWall && finalWp.surfaceId && finalWp.surfaceId === blocker.surfaceId) {
                  const nearGap = (blocker.y - finalWp.y) * desiredDir;
                  if (nearGap >= (boxM.h + boxBlocker.h) * 0.5 + 2) {
                    stopsClearBeforeBlocker = true;
                  }
                }
              }

              if (!stopsClearBeforeBlocker) {
                // Optional playful autonomous stack on shared horizontal floor!
                const bothIdleRoam =
                  (mover.stage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING || mover.stage === LIFECYCLE_STAGES.POST_REVIEW_RESTING) &&
                  (blocker.stage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING || blocker.stage === LIFECYCLE_STAGES.POST_REVIEW_RESTING);
                const blockerChainLen = getStackChain(blocker.sessionId).length;
                if (
                  sharedFloor &&
                  bothIdleRoam &&
                  !mover.stackAboveId &&
                  LIGHT_SPECIES.has(mover.species) &&
                  CALM_BASE_SPECIES.has(blocker.species) &&
                  M.abs(blocker.vx) < 10 &&
                  blockerChainLen < 3 &&
                  stackRng() < 0.12
                ) {
                  const stacked = stackPetOn(mover.sessionId, blocker.sessionId, {
                    userInitiated: false,
                    holdSec: randRange(stackRng, 14, 24),
                  });
                  if (stacked.ok) {
                    passCooldowns.set(pk, simTimeSec + 3.0);
                    continue;
                  }
                }

                const prevResumeTarget = finalWp ? { x: finalWp.x, y: finalWp.y, surfaceId: finalWp.surfaceId } : null;
                const prevResumeMode = mover.route?.mode || 'roam';
                const bypass = planCollisionBypassAdapter(mover, blocker, desiredDir);
                if (bypass && bypass.kind === 'leap_over' && bypass.route) {
                  const profM = terrainPhysics.getSpeciesPhysics(mover.species);
                  const profB = terrainPhysics.getSpeciesPhysics(blocker.species);
                  if (!profM.alwaysFaceViewer) mover.facing = mover.x <= blocker.x ? 'right' : 'left';
                  if (!profB.alwaysFaceViewer) blocker.facing = blocker.x <= mover.x ? 'right' : 'left';
                  clearGreetingWithPeer(mover);
                  clearGreetingWithPeer(blocker);
                  const antSec = 0.20;
                  const vaultSec = M.max(0.32, Number(bypass.durationSec) || Number(bypass.jumpMeta?.duration) || 0.54);
                  const landSec = 0.34;
                  const totalYieldDur = +(antSec + vaultSec + landSec).toFixed(3);
                  mover.route = null;
                  mover.vx = 0;
                  mover.vy = 0;
                  mover.passingState = {
                    mode: 'leap_over',
                    yieldVariant: 'leapfrog_vault',
                    phase: 'anticipation',
                    dir: desiredDir,
                    peerId: blocker.sessionId,
                    bypassRoute: bypass.route,
                    anticipationSec: antSec,
                    anticipationRemainingSec: antSec,
                    vaultDurSec: vaultSec,
                    vaultElapsedSec: 0,
                    landingSec: landSec,
                    landingRemainingSec: landSec,
                    durationSec: totalYieldDur,
                    remainingSec: totalYieldDur,
                    resumeTarget: prevResumeTarget,
                    resumeMode: prevResumeMode,
                  };
                  blocker.vx = 0;
                  blocker.vy = 0;
                  blocker.passingState = {
                    mode: 'polite_pass_yield',
                    yieldVariant: 'leapfrog_vault',
                    phase: 'anticipation',
                    dir: desiredDir,
                    remainingSec: totalYieldDur,
                    durationSec: totalYieldDur,
                    peerId: mover.sessionId,
                    yieldPose: blocker.species === 'cat' ? 'loaf' : 'squash',
                  };
                  blocker.cue = { kind: 'leaped_over', pose: 'wow', sym: 'spark', remainingSec: 0.65, durationSec: 0.65 };
                  passCooldowns.set(pk, simTimeSec + 2.6);
                  stats.collisionBypasses += 1;
                  if (callbacks.onPassing) {
                    try {
                      callbacks.onPassing({ kind: bypass.kind, yieldVariant: 'leapfrog_vault', moverId: mover.sessionId, blockerId: blocker.sessionId });
                    } catch {}
                  }
                  continue;
                }
                if (bypass && bypass.kind === 'swoop_over' && bypass.route) {
                  assignRoute(mover, bypass.route);
                  const swoopDur = clamp((Number(bypass.route.totalDistance) || 140) / 170, 0.45, 1.15);
                  mover.passingState = {
                    mode: 'swoop_over',
                    yieldVariant: 'aerial_swoop',
                    phase: 'swoop',
                    dir: desiredDir,
                    peerId: blocker.sessionId,
                    bypassRoute: bypass.route,
                    swoopDurSec: swoopDur,
                    swoopElapsedSec: 0,
                    durationSec: swoopDur,
                    remainingSec: swoopDur,
                    resumeTarget: prevResumeTarget,
                    resumeMode: prevResumeMode,
                  };
                  blocker.passingState = {
                    mode: 'polite_pass_yield',
                    yieldVariant: 'aerial_swoop',
                    phase: 'swoop',
                    dir: desiredDir,
                    remainingSec: swoopDur,
                    durationSec: swoopDur,
                    peerId: mover.sessionId,
                    yieldPose: 'wow',
                  };
                  passCooldowns.set(pk, simTimeSec + 2.4);
                  stats.collisionBypasses += 1;
                  if (callbacks.onPassing) {
                    try {
                      callbacks.onPassing({ kind: bypass.kind, yieldVariant: 'aerial_swoop', moverId: mover.sessionId, blockerId: blocker.sessionId });
                    } catch {}
                  }
                  continue;
                }
                if (bypass && bypass.kind === 'yield_turn') {
                  const dur = clamp(Number(bypass.durationSec) || 0.7, 0.55, 0.9);
                  const profM = terrainPhysics.getSpeciesPhysics(mover.species);
                  const profB = terrainPhysics.getSpeciesPhysics(blocker.species);
                  if (sharedFloor) {
                    if (!profM.alwaysFaceViewer) mover.facing = mover.x <= blocker.x ? 'right' : 'left';
                    if (!profB.alwaysFaceViewer) blocker.facing = blocker.x <= mover.x ? 'right' : 'left';
                  }
                  clearGreetingWithPeer(mover);
                  clearGreetingWithPeer(blocker);
                  mover.route = null;
                  mover.waypointIdx = 0;
                  mover.segElapsed = 0;
                  mover.vx = 0;
                  mover.vy = 0;
                  blocker.vx = 0;
                  blocker.vy = 0;
                  blocker.passingState = {
                    mode: 'yield_turn_peer',
                    remainingSec: dur,
                    durationSec: dur,
                    peerId: mover.sessionId,
                    yieldPose: bypass.yieldPose || 'wave',
                  };
                  mover.passingState = {
                    mode: 'yield_turn_mover',
                    remainingSec: dur,
                    durationSec: dur,
                    peerId: blocker.sessionId,
                    passPose: bypass.passPose || 'lookNod',
                    turnDir: Number(bypass.turnDir) || -desiredDir,
                    surfaceKind: bypass.surfaceKind || mover.surfaceKind,
                  };
                  passCooldowns.set(pk, simTimeSec + 3.0);
                  stats.collisionBypasses += 1;
                  stats.yieldTurns += 1;
                  if (callbacks.onPassing) {
                    try {
                      callbacks.onPassing({ kind: 'yield_turn', moverId: mover.sessionId, blockerId: blocker.sessionId });
                    } catch {}
                  }
                  continue;
                }
                if (bypass && bypass.kind === 'polite_pass') {
                  const dur = clamp(Number(bypass.durationSec) || 1.24, 0.55, 2.2);
                  const yieldVariant = bypass.yieldVariant || ((Number(bypass.archLiftPx) || 0) >= 24 ? 'leapfrog_vault' : 'narrow_sidestep');
                  const profM = terrainPhysics.getSpeciesPhysics(mover.species);
                  const profB = terrainPhysics.getSpeciesPhysics(blocker.species);
                  if (sharedFloor) {
                    if (!profM.alwaysFaceViewer) mover.facing = mover.x <= blocker.x ? 'right' : 'left';
                    if (!profB.alwaysFaceViewer) blocker.facing = blocker.x <= mover.x ? 'right' : 'left';
                  }
                  clearGreetingWithPeer(mover);
                  clearGreetingWithPeer(blocker);
                  blocker.passingState = {
                    mode: 'polite_pass_yield',
                    yieldVariant,
                    phase: yieldVariant === 'narrow_sidestep' ? 'bow' : 'anticipation',
                    dir: desiredDir,
                    remainingSec: dur,
                    durationSec: dur,
                    peerId: mover.sessionId,
                    yieldPose: bypass.yieldPose || 'squash',
                  };
                  blocker.vx = 0;
                  blocker.vy = 0;
                  mover.passingState = {
                    mode: 'polite_pass_go',
                    yieldVariant,
                    phase: 'anticipation',
                    dir: desiredDir,
                    remainingSec: dur,
                    durationSec: dur,
                    startX: mover.x,
                    startY: mover.y,
                    endX: isFin(bypass.endX) ? bypass.endX : mover.x,
                    endY: isFin(bypass.endY) ? bypass.endY : mover.y,
                    archLiftPx: Number(bypass.archLiftPx) || 0,
                    vaultPeakPx: Number(bypass.vaultPeakPx) || (yieldVariant === 'leapfrog_vault' ? 40 : 7.5),
                    archOutPx: Number(bypass.archOutPx) || 0,
                    surfaceKind: bypass.surfaceKind || mover.surfaceKind,
                    passPose: bypass.passPose || 'lookNod',
                    peerId: blocker.sessionId,
                  };
                  passCooldowns.set(pk, simTimeSec + 2.6);
                  stats.collisionBypasses += 1;
                  if (callbacks.onPassing) {
                    try {
                      callbacks.onPassing({ kind: 'polite_pass', yieldVariant, moverId: mover.sessionId, blockerId: blocker.sessionId });
                    } catch {}
                  }
                  continue;
                }
              }
            }
          }

          // 2B. Smooth Velocity-Clamped Penetration Separation Guard (ZERO 1-frame teleport!)
          const ov = boxesOverlap(boxA, boxB, 2);
          if (ov.overlaps) {
            const maxStep = clamp(dt * 150, 1.5, 6.0);
            if (sharedFloor) {
              const floor =
                (a.surfaceId && terrain.surfaceById?.get(a.surfaceId)?.kind === 'floor' ? terrain.surfaceById.get(a.surfaceId) : null) ||
                terrainPhysics.findNearestSurface(terrain, a, { allowWalls: false, allowFloors: true })?.surface ||
                null;
              const minSep = (boxA.w + boxB.w) * 0.5 + 4;
              const dx = b.x - a.x;
              const sign = dx > 0.01 ? 1 : dx < -0.01 ? -1 : (a.sessionId < b.sessionId ? 1 : -1);
              const curDist = M.abs(dx);
              const push = M.max(0, minSep - curDist);
              const lo = floor ? floor.x1 + 20 : 20;
              const hi = floor ? M.max(lo, floor.x2 - 20) : terrain.viewport.width - 20;
              const aPinned = M.abs(a.vx) < 2 && M.abs(b.vx) >= 2;
              const bPinned = M.abs(b.vx) < 2 && M.abs(a.vx) >= 2;
              let stepA = 0;
              let stepB = 0;
              if (aPinned) {
                stepB = M.min(push, maxStep);
              } else if (bPinned) {
                stepA = M.min(push, maxStep);
              } else {
                const half = M.min(push * 0.5, maxStep);
                stepA = half;
                stepB = half;
              }
              const prevAx = a.x;
              const prevBx = b.x;
              a.x = clamp(a.x - sign * stepA, lo, hi);
              b.x = clamp(b.x + sign * stepB, lo, hi);
              const actualGain = M.abs(b.x - a.x) - curDist;
              const wantGain = M.min(push, stepA + stepB);
              const deficit = M.max(0, wantGain - actualGain);
              if (deficit > 0.2) {
                if (M.abs(a.x - prevAx) < stepA - 0.1) {
                  const extraB = M.min(deficit, M.max(0, maxStep - stepB));
                  if (extraB > 0) b.x = clamp(b.x + sign * extraB, lo, hi);
                } else if (M.abs(b.x - prevBx) < stepB - 0.1) {
                  const extraA = M.min(deficit, M.max(0, maxStep - stepA));
                  if (extraA > 0) a.x = clamp(a.x - sign * extraA, lo, hi);
                }
              }
              const movedAx = M.abs(a.x - prevAx) > 0.05;
              const movedBx = M.abs(b.x - prevBx) > 0.05;
              if (a.route && (movedAx || (b.x - a.x) * (a.vx || 0) > 2)) {
                a.route = null;
                a.waypointIdx = 0;
                a.segElapsed = 0;
                a.vx = 0;
              }
              if (b.route && (movedBx || (a.x - b.x) * (b.vx || 0) > 2)) {
                b.route = null;
                b.waypointIdx = 0;
                b.segElapsed = 0;
                b.vx = 0;
              }
              stats.staticSeparations += 1;
            } else if (sharedWall) {
              const wall = a.surfaceId ? terrain.surfaceById?.get(a.surfaceId) : null;
              const minSepY = (boxA.h + boxB.h) * 0.5 + 4;
              const dy = b.y - a.y;
              const sign = dy > 0.01 ? 1 : dy < -0.01 ? -1 : (a.sessionId < b.sessionId ? 1 : -1);
              const curDist = M.abs(dy);
              const push = M.max(0, minSepY - curDist);
              const lo = wall ? wall.y1 + 20 : terrain.tabBarY + 20;
              const hi = wall ? M.max(lo, wall.y2 - 20) : terrain.statusBarY - 20;
              const half = M.min(push * 0.5, maxStep);
              const prevAy = a.y;
              const prevBy = b.y;
              a.y = clamp(a.y - sign * half, lo, hi);
              b.y = clamp(b.y + sign * half, lo, hi);
              const actualGain = M.abs(b.y - a.y) - curDist;
              const deficit = M.max(0, M.min(push, half * 2) - actualGain);
              if (deficit > 0.2) {
                if (M.abs(a.y - prevAy) < half - 0.1) {
                  const extraB = M.min(deficit, M.max(0, maxStep - half));
                  if (extraB > 0) b.y = clamp(b.y + sign * extraB, lo, hi);
                } else if (M.abs(b.y - prevBy) < half - 0.1) {
                  const extraA = M.min(deficit, M.max(0, maxStep - half));
                  if (extraA > 0) a.y = clamp(a.y - sign * extraA, lo, hi);
                }
              }
              const movedAy = M.abs(a.y - prevAy) > 0.05;
              const movedBy = M.abs(b.y - prevBy) > 0.05;
              if (a.route && (movedAy || (b.y - a.y) * (a.vy || 0) > 2)) {
                a.route = null;
                a.waypointIdx = 0;
                a.segElapsed = 0;
                a.vy = 0;
              }
              if (b.route && (movedBy || (a.y - b.y) * (b.vy || 0) > 2)) {
                b.route = null;
                b.waypointIdx = 0;
                b.segElapsed = 0;
                b.vy = 0;
              }
              stats.staticSeparations += 1;
            }
          }
        }
      }
    }

    function getPortalForPet(pet) {
      return terrainPhysics.resolveHomePortal(terrain, pet.portalKey || pet.projectKey, {
        tabKey: pet.tabKey,
        sessionId: pet.sessionId,
      });
    }

    function computePetSubagentCount(pet) {
      return pet.activeSubagents.size + pet.anonymousSubagentCount;
    }

    function setPetStage(pet, nextStage, reason = '') {
      const prevStage = pet.stage;
      if (prevStage === nextStage) return;
      if (pet._savedCruiseSpeed != null && nextStage !== LIFECYCLE_STAGES.POST_REVIEW_RESTING) {
        pet.cruiseSpeed = pet._savedCruiseSpeed;
        pet._savedCruiseSpeed = null;
      }
      if (
        nextStage === LIFECYCLE_STAGES.ATTENTION ||
        nextStage === LIFECYCLE_STAGES.HOMING ||
        nextStage === LIFECYCLE_STAGES.RETIRING
      ) {
        if (pet.stackBelowId) {
          unstackPet(pet.sessionId, { mode: 'hop_off' });
        }
        if (
          pet.stackAboveId &&
          (nextStage === LIFECYCLE_STAGES.ATTENTION ||
            nextStage === LIFECYCLE_STAGES.HOMING ||
            nextStage === LIFECYCLE_STAGES.RETIRING)
        ) {
          const chain = getStackChain(pet.sessionId);
          for (let ci = chain.length - 1; ci >= 1; ci -= 1) {
            unstackPet(chain[ci], { mode: 'hop_off' });
          }
        }
      }
      pet.stage = nextStage;
      pet.stageTime = 0;

      if (
        nextStage === LIFECYCLE_STAGES.WORKING ||
        nextStage === LIFECYCLE_STAGES.ATTENTION ||
        nextStage === LIFECYCLE_STAGES.COMPLETED_UNREAD ||
        nextStage === LIFECYCLE_STAGES.HOMING ||
        nextStage === LIFECYCLE_STAGES.RETIRING
      ) {
        clearGreetingWithPeer(pet);
        clearPassingWithPeer(pet, { dropIfAirborne: nextStage !== LIFECYCLE_STAGES.RETIRING });
      }
      if (nextStage === LIFECYCLE_STAGES.WORKING) {
        pet.clipProgress = 0;
        pet.greenStar = false;
        pet.celebrating = false;
        pet.siren = false;
        pet.reviewed = false;
        pet.focusDwellSec = 0;
        pet.postReviewElapsed = 0;
        pet.homingPull = 0;
        pet.retireSubphase = null;
        pet.greeting = null;
        if (!pet.inTossFall) {
          pet.route = null;
          pet.waypointIdx = 0;
          pet.segElapsed = 0;
        }
        pet.workCyclePhase = 'patrol';
        pet.workCycleRemainingSec = randRange(rng, 1.8, 3.2);
        if (pet.pendingAckHop) {
          pet.pendingAckHop = false;
          pet.cue = {
            kind: 'ack_hop',
            pose: 'spinHop',
            sym: 'spark',
            remainingSec: config.ackHopSec,
            durationSec: config.ackHopSec,
          };
        }
        if (!pet.inTossFall) {
          planWorkAnchorRoute(pet);
          if (!pet.route) {
            planWorkingPatrolRoute(pet);
          }
        }
      } else if (nextStage === LIFECYCLE_STAGES.ATTENTION) {
        pet.clipProgress = 0;
        pet.greenStar = false;
        pet.celebrating = false;
        pet.greeting = null;
        pet.facing = 'front';
        pet.siren = pet.attentionKind === 'error';
        pet.pose = pet.siren ? 'siren' : pet.species === 'pi' ? 'tilt' : 'peek';
        pet.sym = pet.siren ? 'bang' : 'q';
        if (!pet.inTossFall) {
          planAttentionRoute(pet);
        }
      } else if (nextStage === LIFECYCLE_STAGES.COMPLETED_UNREAD) {
        pet.clipProgress = 0;
        pet.siren = false;
        pet.celebrating = true;
        pet.celebrationRemaining = config.celebrationDurationSec;
        pet.unreadIdleTime = 0;
        pet.greenStar = false;
        pet.reviewed = false;
        pet.focusDwellSec = 0;
        pet.greeting = null;
        pet.pose = 'cheerSticks';
        pet.sym = 'note';
        if (!pet.inJumpArc && !pet.inDrop) {
          pet.route = null;
          pet.vx = 0;
          pet.vy = 0;
          pet.waypointIdx = 0;
          pet.segElapsed = 0;
        }
      } else if (nextStage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING) {
        pet.clipProgress = 0;
        pet.greenStar = false;
        pet.celebrating = false;
        pet.siren = false;
        pet.reviewed = true;
        const prof = terrainPhysics.getSpeciesPhysics(pet.species);
        pet.modeRemainingSec = randRange(rng, prof.roamDurationRange[0], prof.roamDurationRange[1]);
        planRoamDestination(pet);
      } else if (nextStage === LIFECYCLE_STAGES.POST_REVIEW_RESTING) {
        pet.clipProgress = 0;
        pet.greenStar = false;
        pet.celebrating = false;
        pet.siren = false;
        pet.reviewed = true;
        const prof = terrainPhysics.getSpeciesPhysics(pet.species);
        pet.modeRemainingSec = randRange(rng, prof.restDurationRange[0], prof.restDurationRange[1]);
        pet.restVariant = rng();
        if (prof.canFly) {
          // Stage 13: Smooth natural-speed perch glide (<= 155 px/s) or cozy mid-air hover rest (ZERO supersonic dive-bombs!)
          planPiPerchRoute(pet);
          if (!pet.route) {
            pet.pose = resolveRestingPose(pet.species, pet.restVariant, pet.surfaceKind);
            pet.sym = pet.pose === 'sleep' ? 'z1' : '';
          }
        } else {
          // Affiliated pets prefer settling within 44..90px of an affiliated peer on the same ledge/wall before resting
          const peers = findAffiliatedPeers(pet);
          let settledRoute = false;
          if (peers.length > 0 && rng() < config.affiliationCohesionWeight) {
            const peer = peers[M.floor(rng() * peers.length)];
            const anchor = getPeerAnchor(peer);
            const distToPeer = M.hypot(anchor.x - pet.x, anchor.y - pet.y);
            if (distToPeer > config.affiliationSpacingMax || pet.surfaceId !== anchor.surfaceId) {
              const sign = pet.x <= anchor.x ? -1 : 1;
              const spacing = randRange(rng, config.affiliationSpacingMin, config.affiliationSpacingMax);
              const target = pickPointNearPeer(pet, peer, sign * spacing);
              const route = terrainPhysics.computeTerrainRoute(
                terrain,
                { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
                target,
                pet.species,
                { mode: 'roam' }
              );
              if (route.reachable && route.waypoints.length >= 2) {
                assignRoute(pet, route);
                stats.cohesionPicks += 1;
                settledRoute = true;
              }
            }
          }
          if (!settledRoute) {
            pet.route = null;
            pet.waypointIdx = 0;
            pet.segElapsed = 0;
            pet.vx = 0;
            pet.vy = 0;
          }
        }
      } else if (nextStage === LIFECYCLE_STAGES.HOMING) {
        pet.clipProgress = 0;
        pet.greenStar = false;
        pet.celebrating = false;
        pet.siren = false;
        pet.greeting = null;
        pet.homingPull = 1;
        if (!pet.inTossFall) {
          planHomingRoute(pet);
        }
      } else if (nextStage === LIFECYCLE_STAGES.RETIRING) {
        pet.route = null;
        pet.waypointIdx = 0;
        pet.segElapsed = 0;
        pet.vx = 0;
        pet.vy = 0;
        pet.greeting = null;
        pet.retireSubphase = 'farewell';
        pet.clipProgress = 0;
        pet.pose = 'wave';
        pet.blinkStage = 'closed';
        pet.sym = 'heart';
        const portal = getPortalForPet(pet);
        pet.clipEdge = portal.edge;
      }

      if (callbacks.onStageChange) {
        try {
          callbacks.onStageChange({ sessionId: pet.sessionId, from: prevStage, to: nextStage, reason });
        } catch {}
      }
    }

    function assignRoute(pet, route) {
      pet.route = route;
      pet.waypointIdx = 0;
      pet.segElapsed = 0;
    }

    function findAffiliatedPeers(pet) {
      const peers = [];
      for (const other of pets.values()) {
        if (other.sessionId === pet.sessionId) continue;
        if (other.stage === LIFECYCLE_STAGES.RETIRING || other.stage === LIFECYCLE_STAGES.RETIRED) continue;
        if (isInSameStack(pet.sessionId, other.sessionId)) continue;
        if (areAffiliated(pet, other)) peers.push(other);
      }
      return peers;
    }

    function getPeerAnchor(peer) {
      if (peer.route && Array.isArray(peer.route.waypoints) && peer.route.waypoints.length > 0) {
        const end = peer.route.waypoints[peer.route.waypoints.length - 1];
        return { x: end.x, y: end.y, surfaceId: end.surfaceId || peer.surfaceId };
      }
      return { x: peer.x, y: peer.y, surfaceId: peer.surfaceId };
    }

    function getPiAirMinX() {
      const vw = terrain.viewport?.width || 1600;
      const raw = isFn(terrainPhysics.getAerialWorkspaceMinX)
        ? terrainPhysics.getAerialWorkspaceMinX(terrain)
        : 48;
      return clamp(raw, 48, M.max(48, vw - 60));
    }

    function planWorkAnchorRoute(pet) {
      const prof = terrainPhysics.getSpeciesPhysics(pet.species);
      let target = null;

      // Child workers flock near their parent pet if present and active
      if (pet.affiliation.parentSessionId && pets.has(pet.affiliation.parentSessionId)) {
        const parent = pets.get(pet.affiliation.parentSessionId);
        if (parent && parent.stage !== LIFECYCLE_STAGES.RETIRING) {
          const offset = (rng() < 0.5 ? -1 : 1) * randRange(rng, config.affiliationSpacingMin, config.affiliationSpacingMax);
          target = pickPointNearPeer(pet, parent, offset);
        }
      }

      // Otherwise stay near active session tab / composer / project area
      if (!target) {
        const curSurf = pet.surfaceId ? terrain.surfaceById?.get(pet.surfaceId) : null;
        const tabAnchor = pet.tabKey && terrain.anchors?.tabs?.get(pet.tabKey);
        const composerFloor = terrain.floors.find((f) => f.role === 'composer') || null;
        const composerAnchor = terrain.anchors?.composerCenter;
        const portal = getPortalForPet(pet);
        if (!prof.canJump && !prof.canFly && curSurf && curSurf.kind === 'floor' && curSurf.length >= 120) {
          // Grounded non-jumping species (e.g. Codex Dragon) stay on current floor segment with 0 jumps
          const dir = pet.x > (curSurf.x1 + curSurf.x2) * 0.5 ? -1 : 1;
          target = {
            x: M.round(clamp(pet.x + dir * randRange(rng, 70, M.min(200, curSurf.length * 0.6)), curSurf.x1 + 24, curSurf.x2 - 24)),
            y: curSurf.y1,
            surfaceId: curSurf.id,
          };
        } else if (prof.canFly && pet.surfaceKind === 'floor' && curSurf && curSurf.kind === 'floor') {
          // Perched working Pi stays comfortably on her floor instead of jumping/dropping unexpectedly
          return;
        } else {
          const piMinX = getPiAirMinX();
          const base =
            prof.canFly
              ? {
                  x: clamp((composerAnchor?.x || 800) + randRange(rng, -180, 180), piMinX, M.max(piMinX + 10, terrain.viewport.width - 60)),
                  y: clamp((composerAnchor?.y || 700) - randRange(rng, 80, 220), terrain.tabBarY + 50, terrain.statusBarY - 60),
                }
              : tabAnchor && tabAnchor.y >= 56 && rng() < 0.3
              ? { x: tabAnchor.x, y: tabAnchor.y, surfaceId: 'floor:tab-bar' }
              : composerFloor
              ? {
                  x: clamp(pet.x + randRange(rng, 20, 140), composerFloor.x1 + 28, composerFloor.x2 - 28),
                  y: composerFloor.y1,
                  surfaceId: composerFloor.id,
                }
              : composerAnchor
              ? {
                  x: clamp(composerAnchor.x + randRange(rng, -140, 140), 40, terrain.viewport.width - 40),
                  y: composerAnchor.y,
                }
              : { x: portal.x + 60, y: terrain.statusBarY };
          target = base;
        }
      }

      const dist = M.hypot(target.x - pet.x, target.y - pet.y);
      if (dist > 36) {
        const route = terrainPhysics.computeTerrainRoute(
          terrain,
          { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
          target,
          pet.species,
          { mode: 'work' }
        );
        const forbidsJump =
          !prof.canJump &&
          Array.isArray(route.waypoints) &&
          route.waypoints.some((w) => w.edgeType === 'jump' || w.edgeType === 'stepUp');
        if (!forbidsJump && (route.reachable || route.waypoints.length >= 2)) {
          assignRoute(pet, route);
        }
      }
    }

    function planWorkingPatrolRoute(pet) {
      const prof = terrainPhysics.getSpeciesPhysics(pet.species);
      const vw = terrain.viewport.width;
      const topY = terrain.tabBarY + 32;
      const botY = M.max(topY + 40, terrain.statusBarY - 36);
      const minPatrolDist = 65;

      // Affiliated workers periodically patrol near their parent pet
      const peers = findAffiliatedPeers(pet);
      if (peers.length > 0 && rng() < 0.35) {
        const peer = peers[M.floor(rng() * peers.length)];
        const sign = pet.x <= peer.x ? -1 : 1;
        const target = pickPointNearPeer(pet, peer, sign * randRange(rng, config.affiliationSpacingMin, config.affiliationSpacingMax));
        if (M.hypot(target.x - pet.x, target.y - pet.y) >= 48) {
          const r = terrainPhysics.computeTerrainRoute(
            terrain,
            { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
            target,
            pet.species,
            { mode: 'roam' }
          );
          if (r.reachable && r.waypoints.length >= 2) {
            assignRoute(pet, r);
            return true;
          }
        }
      }

      // Species-authentic working patrol bursts (never glued at vx=0, vy=0!)
      for (let attempt = 0; attempt < 4; attempt += 1) {
        let target = null;
        if (prof.canFly) {
          const piMinX = getPiAirMinX();
          const piMaxX = M.max(piMinX + 20, vw - 48);
          if (pet.surfaceKind === 'floor') {
            // Stage 13: Perched working Pi stays comfortably perched (~72%) or gently lifts UP into workspace airspace (~28%), NEVER diving downward!
            if (attempt === 0 && rng() < 0.72) {
              return false;
            }
            const dx = (rng() < 0.5 ? -1 : 1) * randRange(rng, 90, M.max(140, (piMaxX - piMinX) * 0.35));
            const liftY = clamp(pet.y - randRange(rng, 90, 200), topY, M.max(topY + 16, pet.y - 52));
            target = {
              x: M.round(clamp(pet.x + dx, piMinX, piMaxX)),
              y: M.round(liftY),
            };
          } else {
            // Stage 13: Airborne working Pi cruises strictly in mid-air workspace airspace (ZERO random working floor-dives!)
            const dx = (rng() < 0.5 ? -1 : 1) * randRange(rng, 110, M.max(150, (piMaxX - piMinX) * 0.4));
            const dy = randRange(rng, -120, 110);
            target = {
              x: M.round(clamp(pet.x + dx, piMinX, piMaxX)),
              y: M.round(clamp(pet.y + dy, topY, botY)),
            };
          }
        } else if (prof.species === 'clawd') {
          // Clawd: frequent vertical sidebar wall climbs + sideways scuttles along ledges (stays on floors while carrying a stack!)
          const walls = !pet.stackAboveId ? terrain.walls.filter((w) => w.role !== 'viewportWall' && w.length >= 80) : [];
          const climbNow = walls.length > 0 && rng() < 0.68;
          if (climbNow) {
            const sorted = [...walls].sort((a, b) => M.abs(a.x1 - pet.x) - M.abs(b.x1 - pet.x));
            const w = rng() < 0.7 ? sorted[0] : walls[M.floor(rng() * walls.length)];
            target = {
              x: w.x1,
              y: M.round(randRange(rng, w.y1 + 28, M.max(w.y1 + 28, w.y2 - 28))),
              surfaceId: w.id,
            };
          } else {
            target = pickIndependentRoamTarget(pet);
          }
        } else if (prof.species === 'cat') {
          // Cat: nimble sprints along ledges, periodic parabolic jumps across floor <-> composer, occasional wall climbs (stays on floors when carrying stack!)
          const composer = terrain.floors.find((f) => f.role === 'composer' && f.length >= 80);
          const status = terrain.floors.find((f) => f.role === 'statusBar' && f.length >= 80);
          const walls = !pet.stackAboveId ? terrain.walls.filter((w) => w.role !== 'viewportWall' && w.length >= 80) : [];
          const roll = rng();
          if (roll < 0.42 && composer && pet.surfaceId !== composer.id && !pet.stackAboveId) {
            target = {
              x: M.round(randRange(rng, composer.x1 + 24, composer.x2 - 24)),
              y: composer.y1,
              surfaceId: composer.id,
            };
          } else if (roll < 0.72 && status && pet.surfaceId === composer?.id && !pet.stackAboveId) {
            target = {
              x: M.round(clamp(pet.x + (rng() < 0.5 ? -1 : 1) * randRange(rng, 110, 220), status.x1 + 28, status.x2 - 28)),
              y: status.y1,
              surfaceId: status.id,
            };
          } else if (roll < 0.88 && walls.length > 0) {
            const w = walls[M.floor(rng() * walls.length)];
            target = {
              x: w.x1,
              y: M.round(randRange(rng, w.y1 + 40, M.max(w.y1 + 40, w.y2 - 40))),
              surfaceId: w.id,
            };
          } else {
            target = pickIndependentRoamTarget(pet);
          }
        } else {
          // Dragon (18-26 px/s grounded floor patrol, NO jump) & Whale (smooth horizontal glides)
          const curSurf = pet.surfaceId ? terrain.surfaceById?.get(pet.surfaceId) : null;
          const floor = curSurf && curSurf.kind === 'floor' && curSurf.length >= 120
            ? curSurf
            : terrain.floors.find((f) => f.role === 'statusBar') || terrain.floors[0];
          if (floor) {
            const span = M.min(260, M.max(90, floor.length * 0.35));
            const dir = pet.x > (floor.x1 + floor.x2) * 0.5 ? -1 : 1;
            const nx = clamp(pet.x + dir * randRange(rng, 80, span), floor.x1 + 24, floor.x2 - 24);
            target = { x: M.round(nx), y: floor.y1, surfaceId: floor.id };
          }
        }

        if (!target) continue;
        if (M.hypot(target.x - pet.x, target.y - pet.y) < minPatrolDist && attempt < 3) continue;
        const route = terrainPhysics.computeTerrainRoute(
          terrain,
          { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
          target,
          pet.species,
          { mode: 'roam' }
        );
        if (
          !prof.canJump &&
          Array.isArray(route.waypoints) &&
          route.waypoints.some((w) => w.edgeType === 'jump' || w.edgeType === 'stepUp')
        ) {
          continue;
        }
        if (route.reachable && route.waypoints.length >= 2 && route.totalDistance >= 30) {
          assignRoute(pet, route);
          return true;
        }
      }

      // Deterministic guaranteed motion fallback along current surface
      const curSurf = pet.surfaceId ? terrain.surfaceById?.get(pet.surfaceId) : terrain.floors[0];
      if (curSurf) {
        const alt =
          curSurf.kind === 'floor'
            ? {
                x: pet.x > (curSurf.x1 + curSurf.x2) * 0.5 ? curSurf.x1 + 24 : curSurf.x2 - 24,
                y: curSurf.y1,
                surfaceId: curSurf.id,
              }
            : {
                x: curSurf.x1,
                y: pet.y > (curSurf.y1 + curSurf.y2) * 0.5 ? curSurf.y1 + 28 : curSurf.y2 - 28,
                surfaceId: curSurf.id,
              };
        const r = terrainPhysics.computeTerrainRoute(
          terrain,
          { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
          alt,
          pet.species,
          { mode: 'roam' }
        );
        if (r.waypoints.length >= 2) {
          assignRoute(pet, r);
          return true;
        }
      }
      return false;
    }

    function planAttentionRoute(pet) {
      // Stage 13: Airborne Pi glides smoothly to hover cleanly in front of the foreground composer rim (y = composer.y1 - 56, surfaceKind = 'air')
      if (pet.species === 'pi' && pet.surfaceKind === 'air') {
        const vw = terrain.viewport.width;
        const piMinX = getPiAirMinX();
        const composer = terrain.floors.find((f) => f.role === 'composer' && f.pane !== 'rightPanel') ||
          terrain.floors.find((f) => f.role === 'composer') ||
          terrain.floors[0] ||
          null;
        const anchorX = composer
          ? clamp(pet.x, composer.x1 + 36, composer.x2 - 36)
          : clamp(pet.x, piMinX, M.max(piMinX + 10, vw - 48));
        const targetX = M.round(clamp(anchorX, piMinX, M.max(piMinX + 10, vw - 48)));
        const baseY = composer ? composer.y1 : terrain.statusBarY;
        const targetY = M.round(clamp(baseY - 56, terrain.tabBarY + 40, terrain.statusBarY - 40));
        if (M.hypot(targetX - pet.x, targetY - pet.y) <= 18) {
          pet.route = null;
          pet.vx = 0;
          pet.vy = 0;
          return;
        }
        const route = terrainPhysics.computeTerrainRoute(
          terrain,
          { x: pet.x, y: pet.y, surfaceId: null },
          { x: targetX, y: targetY, surfaceId: null, surfaceKind: 'air' },
          pet.species,
          { mode: 'attention' }
        );
        assignRoute(pet, route);
        return;
      }
      const picked = terrainPhysics.pickForegroundLedgePoint(terrain, pet.x, {
        species: pet.species,
        fromPt: { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
      });
      let target = picked && picked.surfaceId ? { ...picked, surfaceKind: 'floor' } : picked;
      if (target && target.surfaceId) {
        const clear = findClearFloorSpot(target.x, target.surfaceId, pet.species, new Set([pet.sessionId]));
        target = { ...target, x: clear.x, y: clear.y, surfaceId: clear.surfaceId, surfaceKind: 'floor' };
      }
      const route = terrainPhysics.computeTerrainRoute(
        terrain,
        { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
        target,
        pet.species,
        { mode: 'attention' }
      );
      assignRoute(pet, route);
    }

    function planPiPerchRoute(pet) {
      // Stage 13: Graceful natural-speed hummingbird perch glide (<= 155 px/s) OR cozy mid-air hover rest when high in sky
      const nearFloor = terrainPhysics.findNearestSurface(terrain, { x: pet.x, y: pet.y }, { allowWalls: false, allowFloors: true });

      // Already within 10px of a floor -> settle smoothly onto the floor immediately with 0 hover frames!
      if (nearFloor && nearFloor.dist <= 10) {
        if (pet._savedCruiseSpeed != null) {
          pet.cruiseSpeed = pet._savedCruiseSpeed;
          pet._savedCruiseSpeed = null;
        }
        pet.x = clamp(nearFloor.x, nearFloor.surface.x1 + 18, nearFloor.surface.x2 - 18);
        pet.y = nearFloor.surface.y1;
        pet.vx = 0;
        pet.vy = 0;
        pet.route = null;
        pet.waypointIdx = 0;
        pet.segElapsed = 0;
        pet.surfaceId = nearFloor.surface.id;
        pet.surfaceKind = 'floor';
        pet.surfaceOrientation = 'floor';
        pet.pose = resolveRestingPose(pet.species, pet.restVariant, 'floor');
        pet.sym = pet.pose === 'sleep' ? 'z1' : '';
        return;
      }

      // High in mid-air (> 260px from nearest floor): ~45% chance to hover-rest softly in mid-air instead of descending!
      if (nearFloor && nearFloor.dist > 260 && rng() < 0.45) {
        if (pet._savedCruiseSpeed != null) {
          pet.cruiseSpeed = pet._savedCruiseSpeed;
          pet._savedCruiseSpeed = null;
        }
        pet.route = null;
        pet.waypointIdx = 0;
        pet.segElapsed = 0;
        pet.vx = 0;
        pet.vy = 0;
        pet.surfaceId = null;
        pet.surfaceKind = 'air';
        pet.surfaceOrientation = 'air';
        pet.pose = resolveRestingPose(pet.species, pet.restVariant, 'air');
        pet.sym = '';
        if (pet.modeRemainingSec < 5.5) {
          pet.modeRemainingSec = randRange(rng, 5.5, 9.5);
        }
        return;
      }

      // Only pick an affiliated peer's floor if it's close enough for a gentle perch (<= 180px), otherwise nearest floor
      const peers = findAffiliatedPeers(pet);
      let target = null;
      if (peers.length > 0 && rng() < config.affiliationCohesionWeight) {
        const peer = peers[M.floor(rng() * peers.length)];
        const floor = terrainPhysics.findNearestSurface(terrain, { x: peer.x, y: peer.y }, { allowWalls: false, allowFloors: true });
        if (floor) {
          const offset = (rng() < 0.5 ? -1 : 1) * randRange(rng, config.affiliationSpacingMin, config.affiliationSpacingMax);
          const candX = clamp(floor.x + offset, floor.surface.x1 + 18, floor.surface.x2 - 18);
          const candY = floor.surface.y1;
          if (M.hypot(candX - pet.x, candY - pet.y) <= 180) {
            target = {
              x: candX,
              y: candY,
              surfaceId: floor.surface.id,
              surfaceKind: 'floor',
            };
            stats.cohesionPicks += 1;
          }
        }
      }
      if (!target) {
        target = nearFloor
          ? {
              x: clamp(nearFloor.x, nearFloor.surface.x1 + 20, nearFloor.surface.x2 - 20),
              y: nearFloor.surface.y1,
              surfaceId: nearFloor.surface.id,
              surfaceKind: 'floor',
            }
          : { x: clamp(pet.x, getPiAirMinX(), terrain.viewport.width - 24), y: terrain.statusBarY, surfaceId: 'floor:status-bar', surfaceKind: 'floor' };
      }

      const route = terrainPhysics.computeTerrainRoute(
        terrain,
        { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
        target,
        pet.species,
        { mode: 'rest' }
      );
      if (route && Array.isArray(route.waypoints) && route.waypoints.length > 0) {
        const lastWp = route.waypoints[route.waypoints.length - 1];
        lastWp.surfaceKind = 'floor';
        if (target.surfaceId) lastWp.surfaceId = target.surfaceId;
      }
      // Stage 13: Strictly cap Pi gentle perch glide speed at <= 155 px/s (NEVER supersonic 550 px/s dive-bombs!)
      const dist = Number(route?.totalDistance) || M.hypot(target.x - pet.x, target.y - pet.y);
      const origSpeed = Number(pet._savedCruiseSpeed ?? pet.cruiseSpeed) || 92;
      const perchSpeed = clamp(M.max(origSpeed, 128), 96, 150);
      if (pet._savedCruiseSpeed == null) pet._savedCruiseSpeed = origSpeed;
      pet.cruiseSpeed = perchSpeed;
      const estFlightSec = dist / M.max(20, perchSpeed);
      if (pet.modeRemainingSec < estFlightSec + 6.0) {
        pet.modeRemainingSec = estFlightSec + randRange(rng, 6.0, 11.0);
      }
      assignRoute(pet, route);
    }

    function pickPointNearPeer(pet, peer, signedSpacing) {
      const prof = terrainPhysics.getSpeciesPhysics(pet.species);
      const anchor = getPeerAnchor(peer);
      if (prof.canFly) {
        const vw = terrain.viewport.width;
        const piMinX = getPiAirMinX();
        return {
          x: clamp(anchor.x + signedSpacing, piMinX, M.max(piMinX + 10, vw - 32)),
          y: clamp(anchor.y - randRange(rng, 16, 60), terrain.tabBarY + 24, terrain.statusBarY - 24),
        };
      }

      const peerSurf = anchor.surfaceId ? terrain.surfaceById?.get(anchor.surfaceId) : null;
      const canUsePeerWall =
        peerSurf && peerSurf.kind === 'wall' && prof.wallClimbWeight > 0 && !prof.climbOnlyWhenRequired;

      if (peerSurf && (peerSurf.kind === 'floor' || canUsePeerWall)) {
        const volA = getSpeciesVolume(pet.species);
        const volB = getSpeciesVolume(peer.species);
        const sign = signedSpacing < 0 ? -1 : 1;
        if (peerSurf.kind === 'floor') {
          const minClear = (volA.w + volB.w) * 0.5 + 6;
          const adjSpacing = sign * M.max(M.abs(signedSpacing), minClear);
          const x = clamp(anchor.x + adjSpacing, peerSurf.x1 + 18, peerSurf.x2 - 18);
          return { x, y: peerSurf.y1, surfaceId: peerSurf.id };
        }
        const minClearY = (volA.w + volB.w) * 0.5 + 6;
        const adjSpacingY = sign * M.max(M.abs(signedSpacing), minClearY);
        const y = clamp(anchor.y + adjSpacingY, peerSurf.y1 + 18, peerSurf.y2 - 18);
        return { x: peerSurf.x1, y, surfaceId: peerSurf.id };
      }

      // If peer is on a wall or air and this species stays on floors (dragon/whale), pick floor directly near peer
      const nearFloor = terrainPhysics.findNearestSurface(terrain, anchor, { allowWalls: false, allowFloors: true });
      if (nearFloor) {
        const x = clamp(nearFloor.x + signedSpacing, nearFloor.surface.x1 + 18, nearFloor.surface.x2 - 18);
        return { x, y: nearFloor.surface.y1, surfaceId: nearFloor.surface.id };
      }
      return { x: clamp(anchor.x + signedSpacing, 24, terrain.viewport.width - 24), y: terrain.statusBarY };
    }

    function pickIndependentRoamTarget(pet) {
      const prof = terrainPhysics.getSpeciesPhysics(pet.species);
      const vw = terrain.viewport.width;

      // Full 360-degree workspace aerial roam for Pi (strictly >= sidebarRightX + 32!), with ~35% graceful floor perch stops so Pi plays grounded ROAM_STORY_POOL stories in live Orca!
      if (prof.canFly) {
        const minX = getPiAirMinX();
        const maxX = M.max(minX + 10, vw - 48);
        if (rng() < 0.35) {
          const roamFloors = isFn(terrainPhysics.getRoamableFloors) ? terrainPhysics.getRoamableFloors(terrain) : terrain.floors;
          const validFloors = (roamFloors || []).filter((f) => f && f.kind === 'floor' && f.x2 - M.max(f.x1, minX) >= 48);
          if (validFloors.length > 0) {
            const fl = validFloors[M.floor(rng() * validFloors.length)];
            const loX = M.max(fl.x1 + 20, minX);
            const hiX = M.max(loX, fl.x2 - 20);
            return {
              x: M.round(randRange(rng, loX, hiX)),
              y: fl.y1,
              surfaceId: fl.id,
              surfaceKind: 'floor',
            };
          }
        }
        const topY = terrain.tabBarY + 32;
        const botY = M.max(topY + 40, terrain.statusBarY - 40);
        return {
          x: M.round(randRange(rng, minX, maxX)),
          y: M.round(randRange(rng, topY, botY)),
        };
      }

      // Choose between wall vs floor based strictly on species weights (stay on horizontal floors while carrying a stack!)
      const allowRoamWalls = !pet.stackAboveId && prof.wallClimbWeight > 0 && !prof.climbOnlyWhenRequired && terrain.walls.length > 0;
      const chooseWall = allowRoamWalls && rng() < prof.wallClimbWeight;

      if (chooseWall) {
        // Prefer sidebar borders & split dividers over outer viewport walls; bias toward nearby/current wall so climbers spend real time climbing!
        const preferredWalls = terrain.walls.filter((w) => w.role !== 'viewportWall' && w.length >= 60);
        const pool = preferredWalls.length > 0 ? preferredWalls : terrain.walls.filter((w) => w.length >= 40);
        if (pool.length > 0) {
          let w = null;
          if (rng() < 0.72) {
            // Sort by horizontal proximity to current x so master climbers patrol their wall/adjacent divider
            const sorted = [...pool].sort((a, b) => M.abs(a.x1 - pet.x) - M.abs(b.x1 - pet.x));
            w = sorted[0];
          } else {
            w = pool[M.floor(rng() * pool.length)];
          }
          const y = M.round(randRange(rng, w.y1 + 24, M.max(w.y1 + 24, w.y2 - 24)));
          return { x: w.x1, y, surfaceId: w.id };
        }
      }

      // Floor target selection (Stage 10: strictly exclude shallow top tab-bar <56px; allow exploration across all UI divider ledges!)
      const roamFloors = isFn(terrainPhysics.getRoamableFloors) ? terrainPhysics.getRoamableFloors(terrain) : terrain.floors;
      const floors = roamFloors.filter((f) => f.length >= 48);
      if (floors.length > 0) {
        const pickWeightedFloor = (pool) => {
          let totalW = 0;
          for (let i = 0; i < pool.length; i += 1) {
            totalW += M.max(0.1, Number(pool[i].roamWeight) || 0.65);
          }
          let roll = rng() * totalW;
          for (let i = 0; i < pool.length; i += 1) {
            roll -= M.max(0.1, Number(pool[i].roamWeight) || 0.65);
            if (roll <= 0) return pool[i];
          }
          return pool[pool.length - 1];
        };
        const dividerFloors = floors.filter((f) => f.role === 'uiDivider' || f.role === 'splitDivider');
        let chosen = null;
        if (prof.species === 'whale') {
          const wide = floors.filter((f) => f.length >= 110 || f.role === 'composer' || f.role === 'uiDivider');
          const pool = wide.length > 0 ? wide : floors;
          chosen = dividerFloors.length > 0 && rng() < 0.45 ? pickWeightedFloor(dividerFloors) : pickWeightedFloor(pool);
        } else if (prof.climbOnlyWhenRequired) {
          const curFloor = floors.find((f) => f.id === pet.surfaceId);
          const reachableFloors = floors.filter(
            (f) => f.role === 'composer' || f.role === 'uiDivider' || f.y1 >= (curFloor ? curFloor.y1 - 140 : terrain.tabBarY)
          );
          const pool = reachableFloors.length > 0 ? reachableFloors : floors;
          chosen = curFloor && dividerFloors.length === 0 && rng() < 0.55 ? curFloor : pickWeightedFloor(pool);
        } else {
          chosen = dividerFloors.length > 0 && rng() < 0.62 ? pickWeightedFloor(dividerFloors) : pickWeightedFloor(floors);
        }
        const padX = M.min(24, M.max(12, M.floor(chosen.length * 0.2)));
        const rawX = M.round(randRange(rng, chosen.x1 + padX, M.max(chosen.x1 + padX, chosen.x2 - padX)));
        const clear = findClearFloorSpot(rawX, chosen.id, pet.species, new Set([pet.sessionId]));
        return { x: clear.x, y: clear.y, surfaceId: clear.surfaceId };
      }

      return { x: M.round(randRange(rng, 40, vw - 40)), y: terrain.statusBarY };
    }

    function planRoamDestination(pet) {
      const portal = getPortalForPet(pet);
      let target = null;

      // During linear homing-pull window (120..240s), progressively bias destinations toward Home Portal
      if (pet.homingPull > 0 && rng() < pet.homingPull * 0.85) {
        const pull = pet.homingPull;
        const bx = pet.x + (portal.x - pet.x) * clamp(0.35 + pull * 0.65, 0.35, 1);
        const by = pet.y + (portal.y - pet.y) * clamp(0.35 + pull * 0.65, 0.35, 1);
        const prof = terrainPhysics.getSpeciesPhysics(pet.species);
        if (prof.canFly) {
          target = { x: M.round(bx), y: M.round(by) };
        } else {
          const allowWalls = prof.wallClimbWeight > 0 && (!prof.climbOnlyWhenRequired || pull > 0.6);
          const near = terrainPhysics.findNearestSurface(terrain, { x: bx, y: by }, { allowWalls, allowFloors: true });
          target = near ? { x: near.x, y: near.y, surfaceId: near.surface.id } : { x: portal.x, y: terrain.statusBarY };
        }
      }

      // Affiliation cohesion flocking (weight 0.65): share same ledge/wall within 44..90px
      let isCohesionPick = false;
      if (!target) {
        const peers = findAffiliatedPeers(pet);
        if (peers.length > 0 && rng() < config.affiliationCohesionWeight) {
          const peer = peers[M.floor(rng() * peers.length)];
          const sign = pet.x <= peer.x ? -1 : 1;
          const spacing = randRange(rng, config.affiliationSpacingMin, config.affiliationSpacingMax);
          target = pickPointNearPeer(pet, peer, sign * spacing);
          isCohesionPick = true;
          stats.cohesionPicks += 1;
        } else {
          target = pickIndependentRoamTarget(pet);
          stats.independentPicks += 1;
        }
      }

      // Ensure independent roaming immediately picks a lively non-trivial travel target (never override affiliated cohesion!)
      if (!isCohesionPick && target && M.hypot(target.x - pet.x, target.y - pet.y) < 55) {
        const retry = pickIndependentRoamTarget(pet);
        if (retry && M.hypot(retry.x - pet.x, retry.y - pet.y) > M.hypot(target.x - pet.x, target.y - pet.y)) {
          target = retry;
        }
      }

      const route = terrainPhysics.computeTerrainRoute(
        terrain,
        { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
        target,
        pet.species,
        { mode: 'roam' }
      );
      if (target && target.surfaceKind === 'floor' && target.surfaceId && route && Array.isArray(route.waypoints) && route.waypoints.length > 0) {
        const lastWp = route.waypoints[route.waypoints.length - 1];
        lastWp.surfaceKind = 'floor';
        lastWp.surfaceId = target.surfaceId;
      }
      if (route.reachable && route.waypoints.length >= 2 && (isCohesionPick || route.totalDistance >= 24)) {
        assignRoute(pet, route);
      } else {
        // Fallback: roam toward the far end of current surface so species immediately move!
        const curSurf = pet.surfaceId ? terrain.surfaceById?.get(pet.surfaceId) : terrain.floors[0];
        if (curSurf) {
          const alt =
            curSurf.kind === 'floor'
              ? {
                  x: pet.x > (curSurf.x1 + curSurf.x2) * 0.5 ? curSurf.x1 + 24 : curSurf.x2 - 24,
                  y: curSurf.y1,
                  surfaceId: curSurf.id,
                }
              : {
                  x: curSurf.x1,
                  y: pet.y > (curSurf.y1 + curSurf.y2) * 0.5 ? curSurf.y1 + 24 : curSurf.y2 - 24,
                  surfaceId: curSurf.id,
                };
          assignRoute(
            pet,
            terrainPhysics.computeTerrainRoute(terrain, { x: pet.x, y: pet.y, surfaceId: pet.surfaceId }, alt, pet.species, { mode: 'roam' })
          );
        }
      }
    }

    function planHomingRoute(pet) {
      const portal = getPortalForPet(pet);
      pet.homingPortalSnapshot = { x: portal.x, y: portal.y, edge: portal.edge };
      const route = terrainPhysics.computeTerrainRoute(
        terrain,
        { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
        { x: portal.x, y: portal.y },
        pet.species,
        { mode: 'homing', allowEmergencyWallGlide: true }
      );
      assignRoute(pet, route);
    }

    function recomputeVisibilityBudget() {
      const list = Array.from(pets.values());
      for (let i = 0; i < list.length; i += 1) {
        list[i].priority = computeStagePriority(list[i]);
      }
      list.sort((a, b) => b.priority - a.priority || b.lastActiveAt - a.lastActiveAt || a.spawnSeq - b.spawnSeq);
      const maxVis = M.max(0, M.floor(Number(config.maxVisiblePets) ?? DEFAULT_CONFIG.maxVisiblePets));
      for (let i = 0; i < list.length; i += 1) {
        list[i].visible = i < maxVis;
      }
    }

    function retirePetCompletely(sessionId) {
      const pet = pets.get(sessionId);
      if (!pet) return;
      const meta = {
        sessionId: pet.sessionId,
        species: pet.species,
        agent: pet.agent,
        portalKey: pet.portalKey,
        lastTurnKey: pet.lastTurnKey,
      };
      if (pet.dragging) cancelDrag(sessionId);
      clearPassingWithPeer(pet, { dropIfAirborne: false });
      clearGreetingWithPeer(pet);
      if (pet.stackBelowId || pet.stackAboveId) {
        unstackPet(sessionId, { mode: 'detach_only' });
      }
      // Clear parent/child cross-references
      if (pet.affiliation.parentSessionId && pets.has(pet.affiliation.parentSessionId)) {
        pets.get(pet.affiliation.parentSessionId).childSessionIds.delete(sessionId);
      }
      pet.activeSubagents.clear();
      pet.childSessionIds.clear();
      pets.delete(sessionId);
      queuedSubagents.delete(sessionId);
      // Clean encounter & pass cooldowns referencing this pet -> 0 leftover memory!
      for (const k of [...encounterCooldowns.keys()]) {
        if (k.startsWith(sessionId + '\x00') || k.endsWith('\x00' + sessionId)) {
          encounterCooldowns.delete(k);
        }
      }
      for (const k of [...passCooldowns.keys()]) {
        if (k.startsWith(sessionId + '\x00') || k.endsWith('\x00' + sessionId)) {
          passCooldowns.delete(k);
        }
      }
      stats.totalRetired += 1;
      recomputeVisibilityBudget();
      if (callbacks.onPetRetired) {
        try {
          callbacks.onPetRetired(meta);
        } catch {}
      }
    }

    // ============================================================================
    // 3. Public Session / Worker Ingestion & Interaction API
    // ============================================================================

    function upsertSession(desc = {}) {
      if (!desc || typeof desc !== 'object') {
        return { action: 'ignored', spawned: false, pet: null };
      }

      // --- Rule A: In-Session Subagent NEVER Spawns a New Pet! ---
      if (desc.isInSessionSubagent === true) {
        stats.subagentBlockedSpawns += 1;
        const parentId = String(desc.parentSessionId || desc.ownerId || '').trim();
        if (!parentId) {
          return { action: 'subagent_ignored_no_parent', spawned: false, pet: null, subagentCount: 0 };
        }
        const rawSubId = desc.subagentId != null
          ? String(desc.subagentId).trim()
          : desc.sessionId && String(desc.sessionId).trim() !== parentId
          ? String(desc.sessionId).trim()
          : '';
        const isTerminal = TERMINAL_SUBAGENT_RE.test(String(desc.status || '').trim().toLowerCase());

        const parent = pets.get(parentId);
        if (parent) {
          if (rawSubId) {
            if (isTerminal) parent.activeSubagents.delete(rawSubId);
            else parent.activeSubagents.add(rawSubId);
          } else if (isTerminal) {
            parent.anonymousSubagentCount = M.max(0, parent.anonymousSubagentCount - 1);
          } else {
            parent.anonymousSubagentCount += 1;
          }
          parent.subagentCount = computePetSubagentCount(parent);
          stats.subagentAttachments += 1;
          return {
            action: isTerminal ? 'subagent_detached' : 'subagent_attached',
            spawned: false,
            pet: snapshotPet(parent),
            subagentCount: parent.subagentCount,
          };
        }

        // Queue until parent spawns (still ZERO new pet created)
        if (!queuedSubagents.has(parentId)) {
          queuedSubagents.set(parentId, { ids: new Set(), anon: 0 });
        }
        const q = queuedSubagents.get(parentId);
        if (rawSubId) {
          if (isTerminal) q.ids.delete(rawSubId);
          else q.ids.add(rawSubId);
        } else if (isTerminal) {
          q.anon = M.max(0, q.anon - 1);
        } else {
          q.anon += 1;
        }
        const pendingCount = q.ids.size + q.anon;
        if (pendingCount === 0) queuedSubagents.delete(parentId);
        return { action: 'subagent_queued', spawned: false, pet: null, subagentCount: pendingCount };
      }

      // --- Rule B: Standalone Session OR Spawned External Worker -> 1 Pet = 1 Conversation/Worker ---
      const sessionId = String(desc.sessionId || desc.paneKey || desc.id || '').trim();
      if (!sessionId) {
        return { action: 'ignored', spawned: false, pet: null };
      }

      const agent = String(desc.agent || desc.provider || 'claude').trim().toLowerCase();
      const species = terrainPhysics.resolveAgentSpecies(desc.species || agent);
      const profile = terrainPhysics.getSpeciesPhysics(species);
      const rawParentId = desc.parentSessionId ? String(desc.parentSessionId).trim() : null;
      const rawOwnerBot = desc.ownerBot || desc.ownerBotId ? String(desc.ownerBot || desc.ownerBotId).trim() : null;
      const rawOwnerId = desc.ownerId ? String(desc.ownerId).trim() : rawParentId || rawOwnerBot || null;
      const rawOwnerName = desc.ownerName ? String(desc.ownerName).trim() : null;
      const rawOwnerKind = desc.ownerKind ? String(desc.ownerKind).trim().toLowerCase() : '';
      const hasBotRef = Boolean(
        rawOwnerBot ||
          (rawParentId && /^bot:/i.test(rawParentId)) ||
          (rawOwnerId && /^bot:/i.test(rawOwnerId))
      );
      const ownerKind =
        desc.isResident || rawOwnerKind === 'bot-resident'
          ? 'bot-resident'
          : rawOwnerKind === 'bot' || hasBotRef
          ? 'bot'
          : rawOwnerKind === 'session' || rawParentId
          ? 'session'
          : 'user';
      const ownerBot =
        rawOwnerBot ||
        (ownerKind === 'bot' && rawParentId && /^bot:/i.test(rawParentId)
          ? rawParentId.slice(4)
          : ownerKind === 'bot' && rawOwnerId && /^bot:/i.test(rawOwnerId)
          ? rawOwnerId.slice(4)
          : null);
      const parentSessionId = rawParentId || (ownerKind === 'bot' && ownerBot ? `bot:${ownerBot}` : null);
      const ownerId = rawOwnerId || parentSessionId || ownerBot || null;

      const parentPet = parentSessionId ? pets.get(parentSessionId) || null : null;
      let groupId = desc.groupId ? String(desc.groupId).trim() : null;
      if (!groupId && parentPet) {
        if (!parentPet.affiliation.groupId) {
          parentPet.affiliation.groupId = parentPet.sessionId;
        }
        groupId = parentPet.affiliation.groupId;
      } else if (!groupId && parentSessionId) {
        groupId = parentSessionId;
      } else if (!groupId && ownerBot) {
        groupId = ownerBot;
      }

      const projectKey = String(desc.projectKey || desc.portalKey || desc.worktreeId || parentPet?.projectKey || '').trim() || '__default__';
      const tabKey = desc.tabKey ? String(desc.tabKey).trim() : null;
      const model = desc.model != null ? String(desc.model).trim() : undefined;
      const activityKind = normalizeActivityKind(desc.status, desc.activityKind);
      const attentionKind = normalizeAttentionKind(desc.status, desc.attentionKind);

      // Existing pet update
      if (pets.has(sessionId)) {
        const pet = pets.get(sessionId);
        pet.lastActiveAt = simTimeSec;

        // Orca v1.4.304 (#56200 mid-chat agent switch & #62382 Bot Settings agent switch):
        // Morph species & physics cleanly ONLY when an explicit non-empty, non-'unknown' agent/provider/species is supplied.
        const explicitAgentRaw = String(desc.agent || desc.provider || '').trim().toLowerCase();
        const explicitSpeciesRaw = String(desc.species || '').trim().toLowerCase();
        const hasExplicitIdentity =
          (explicitAgentRaw !== '' && explicitAgentRaw !== 'unknown') ||
          (explicitAgentRaw === '' && explicitSpeciesRaw !== '' && explicitSpeciesRaw !== 'unknown');
        if (hasExplicitIdentity) {
          const nextAgent =
            explicitAgentRaw && explicitAgentRaw !== 'unknown' ? explicitAgentRaw : pet.agent;
          const nextSpecies = terrainPhysics.resolveAgentSpecies(
            explicitSpeciesRaw && explicitSpeciesRaw !== 'unknown' ? explicitSpeciesRaw : nextAgent,
            pet.species
          );
          const nextProfile = terrainPhysics.getSpeciesPhysics(nextSpecies);
          const speciesChanged = nextSpecies !== pet.species;
          if (nextAgent && nextAgent !== pet.agent) {
            pet.agent = nextAgent;
          }
          if (speciesChanged) {
            pet.species = nextSpecies;
            pet.sidewaysWalk = Boolean(nextProfile.sidewaysWalk);
            pet.cruiseSpeed = randRange(rng, nextProfile.speedRange[0], nextProfile.speedRange[1]);
            if (nextProfile.alwaysFaceViewer) pet.facing = 'front';
            pet.route = null;
            pet.waypointIdx = 0;
            pet.segElapsed = 0;

            const wasTossing = Boolean(pet.inTossFall);
            if (pet.passingState) {
              clearPassingWithPeer(pet, { dropIfAirborne: false });
            }
            pet.inTossFall = false;
            pet.tossRestackTargetId = null;
            pet.tossTargetFloorId = null;
            pet.tossTargetFloorY = null;

            const snapPetToSafeFloor = () => {
              const floorCand =
                findNearestFloorAtOrBelow(pet.x, pet.y) ||
                terrain.floors.find((f) => f.role === 'statusBar' && f.y1 >= 84) ||
                terrain.floors.find((f) => f.role === 'composer' && f.y1 >= 84) ||
                terrain.floors[0] ||
                null;
              if (floorCand) {
                const pad = M.min(12, M.max(0, floorCand.length * 0.25));
                pet.x = clamp(pet.x, floorCand.x1 + pad, M.max(floorCand.x1 + pad, floorCand.x2 - pad));
                pet.y = floorCand.y1;
                pet.surfaceId = floorCand.id;
              } else {
                pet.x = clamp(pet.x, 20, terrain.viewport.width - 20);
                pet.y = terrain.statusBarY;
                pet.surfaceId = 'floor:status-bar';
              }
              pet.surfaceKind = 'floor';
              pet.surfaceOrientation = 'floor';
              pet.vx = 0;
              pet.vy = 0;
              pet.inJumpArc = false;
              pet.inDrop = false;
            };

            // P2-1: Never teleport a user-dragged pet out of the cursor or overwrite its 'dangle' pose while dragging
            if (!pet.dragging) {
              if ((pet.surfaceKind === 'air' || wasTossing) && !nextProfile.canFly) {
                snapPetToSafeFloor();
              } else if (wasTossing && nextProfile.canFly) {
                pet.surfaceId = null;
                pet.surfaceKind = 'air';
                pet.surfaceOrientation = 'air';
                pet.vx = 0;
                pet.vy = 0;
                pet.inJumpArc = false;
                pet.inDrop = false;
              } else if (pet.surfaceKind === 'wall' && nextProfile.wallClimbWeight <= 0) {
                if (nextProfile.canFly) {
                  pet.surfaceId = null;
                  pet.surfaceKind = 'air';
                  pet.surfaceOrientation = 'air';
                  pet.vx = 0;
                  pet.vy = 0;
                } else {
                  snapPetToSafeFloor();
                }
              }

              if (pet.stage === LIFECYCLE_STAGES.SPAWNING && pet.spawnTarget) {
                const targetBadAir = pet.spawnTarget.surfaceKind === 'air' && !nextProfile.canFly;
                const targetBadWall = pet.spawnTarget.surfaceKind === 'wall' && nextProfile.wallClimbWeight <= 0;
                if (targetBadAir || targetBadWall) {
                  if (targetBadWall && nextProfile.canFly) {
                    pet.spawnTarget = {
                      x: clamp(pet.spawnTarget.x, 32, terrain.viewport.width - 32),
                      y: clamp(pet.spawnTarget.y, terrain.tabBarY + 24, terrain.statusBarY - 24),
                      surfaceId: null,
                      surfaceKind: 'air',
                    };
                  } else {
                    const floorCand =
                      findNearestFloorAtOrBelow(pet.spawnTarget.x, pet.spawnTarget.y) ||
                      terrain.floors.find((f) => f.role === 'statusBar' && f.y1 >= 84) ||
                      terrain.floors[0] ||
                      null;
                    pet.spawnTarget = floorCand
                      ? {
                          x: clamp(pet.spawnTarget.x, floorCand.x1 + 12, M.max(floorCand.x1 + 12, floorCand.x2 - 12)),
                          y: floorCand.y1,
                          surfaceId: floorCand.id,
                          surfaceKind: 'floor',
                        }
                      : {
                          x: clamp(pet.spawnTarget.x, 20, terrain.viewport.width - 20),
                          y: terrain.statusBarY,
                          surfaceId: 'floor:status-bar',
                          surfaceKind: 'floor',
                        };
                  }
                }
              }

              // Refresh species-bound pose cleanly so no stale animation key lingers across morph
              if (pet.stage === LIFECYCLE_STAGES.WORKING) {
                pet.pose = resolveWorkingPose(pet.species, pet.activityKind, pet.surfaceKind);
              } else if (pet.stage === LIFECYCLE_STAGES.POST_REVIEW_RESTING) {
                pet.pose = resolveRestingPose(pet.species, pet.restVariant, pet.surfaceKind);
              } else if (pet.stage === LIFECYCLE_STAGES.SPAWNING || pet.stage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING) {
                pet.pose = nextProfile.canFly && pet.surfaceKind === 'air' ? 'idle:hover' : 'walk';
              }
            }

            emitInteractionFx('spark', pet.x, pet.y - 18, { count: 4, species: pet.species });
          }
        }

        if (model !== undefined) pet.model = model;
        if (desc.projectKey || desc.portalKey) {
          pet.projectKey = projectKey;
          pet.portalKey = projectKey;
        }
        if (tabKey) pet.tabKey = tabKey;
        const prevActivityKind = pet.activityKind;
        if (desc.activityKind || desc.status) pet.activityKind = activityKind;
        if (desc.attentionKind || desc.status) pet.attentionKind = attentionKind;
        if (typeof desc.isResident === 'boolean') pet.isResident = desc.isResident;
        if (pet.stage === LIFECYCLE_STAGES.WORKING && desc.activityKind && activityKind !== prevActivityKind) {
          // New tool/activity kind starts a focused work pose beat immediately (7.0-12.0s)
          pet.workCyclePhase = 'pause';
          pet.workCycleRemainingSec = randRange(rng, 7.0, 12.0);
          if (!pet.inJumpArc && !pet.inDrop) {
            pet.route = null;
            pet.vx = 0;
            pet.vy = 0;
          }
        }
        if (typeof desc.focused === 'boolean') {
          if (!desc.focused) pet.focusDwellSec = 0;
          pet.focused = desc.focused;
        }
        if (typeof desc.subagentCount === 'number' && Number.isFinite(desc.subagentCount)) {
          pet.activeSubagents.clear();
          pet.anonymousSubagentCount = M.max(0, M.floor(desc.subagentCount));
          pet.subagentCount = pet.anonymousSubagentCount;
        }
        if (groupId && (!pet.affiliation.groupId || ownerKind !== 'user')) pet.affiliation.groupId = groupId;
        if (parentSessionId && (!pet.affiliation.parentSessionId || ownerKind === 'bot' || ownerKind === 'session')) {
          pet.affiliation.parentSessionId = parentSessionId;
        }
        if (ownerId && (!pet.affiliation.ownerId || ownerKind !== 'user')) pet.affiliation.ownerId = ownerId;
        if (ownerBot) {
          pet.affiliation.ownerBot = ownerBot;
          pet.affiliation.ownerBotId = ownerBot;
        }
        if (rawOwnerName) pet.affiliation.ownerName = rawOwnerName;
        if (ownerKind !== 'user') {
          pet.affiliation.ownerKind = ownerKind;
        } else if (pet.affiliation.ownerKind === 'user') {
          if (
            pet.affiliation.ownerBot ||
            pet.affiliation.ownerBotId ||
            /^bot:/i.test(pet.affiliation.parentSessionId || '') ||
            /^bot:/i.test(pet.affiliation.ownerId || '')
          ) {
            pet.affiliation.ownerKind = 'bot';
            if (!pet.affiliation.ownerBot) {
              const ref = pet.affiliation.parentSessionId || pet.affiliation.ownerId || '';
              if (/^bot:/i.test(ref)) {
                pet.affiliation.ownerBot = ref.slice(4);
                pet.affiliation.ownerBotId = ref.slice(4);
              }
            }
          } else if (pet.affiliation.parentSessionId) {
            pet.affiliation.ownerKind = 'session';
          }
        }
        if (parentPet && !parentPet.childSessionIds.has(sessionId)) {
          parentPet.childSessionIds.add(sessionId);
        }

        const incomingTurnKey = desc.turnKey != null ? desc.turnKey : null;
        const hasNewTurnKey =
          incomingTurnKey != null && pet.lastTurnKey != null && incomingTurnKey !== pet.lastTurnKey;
        if (incomingTurnKey != null) pet.lastTurnKey = incomingTurnKey;

        // P1-2: Honor explicit reviewed:false / forceUnread:true / new turnKey completion reset
        const explicitUnread = desc.forceUnread === true || desc.reviewed === false || hasNewTurnKey;
        if (explicitUnread && (desc.status == null || COMPLETED_STATUS_RE.test(String(desc.status).trim().toLowerCase()))) {
          pet.reviewed = false;
          pet.focusDwellSec = 0;
          pet.postReviewElapsed = 0;
          pet.homingPull = 0;
          pet.retireSubphase = null;
          pet.clipProgress = 0;
        }

        if (desc.status != null) {
          const nextStage = mapStatusToTargetStage(desc.status, pet.reviewed);
          if (pet.stage === LIFECYCLE_STAGES.SPAWNING) {
            pet.pendingPostSpawnStage = nextStage;
          } else if (nextStage === LIFECYCLE_STAGES.WORKING) {
            // New user message immediately snaps back to Stage 2 (working) from roaming/resting/homing/retiring/etc.
            setPetStage(pet, LIFECYCLE_STAGES.WORKING, 'status_working');
          } else if (nextStage === LIFECYCLE_STAGES.ATTENTION) {
            pet.siren = pet.attentionKind === 'error';
            setPetStage(pet, LIFECYCLE_STAGES.ATTENTION, 'status_attention');
          } else if (nextStage === LIFECYCLE_STAGES.COMPLETED_UNREAD) {
            if (pet.stage !== LIFECYCLE_STAGES.COMPLETED_UNREAD) {
              setPetStage(pet, LIFECYCLE_STAGES.COMPLETED_UNREAD, hasNewTurnKey ? 'new_turn_completed' : 'status_completed');
            } else if (hasNewTurnKey || desc.forceUnread === true) {
              pet.celebrating = true;
              pet.celebrationRemaining = config.celebrationDurationSec;
              pet.greenStar = false;
              pet.pose = 'cheerSticks';
              pet.sym = 'note';
            }
          } else if (nextStage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING && pet.isResident) {
            if (
              pet.stage !== LIFECYCLE_STAGES.POST_REVIEW_ROAMING &&
              pet.stage !== LIFECYCLE_STAGES.POST_REVIEW_RESTING
            ) {
              setPetStage(pet, LIFECYCLE_STAGES.POST_REVIEW_ROAMING, 'resident_idle');
            }
          } else if (nextStage === LIFECYCLE_STAGES.HOMING) {
            if (!pet.isResident) setPetStage(pet, LIFECYCLE_STAGES.HOMING, 'status_homing');
          } else if (nextStage === LIFECYCLE_STAGES.RETIRING) {
            if (!pet.isResident) setPetStage(pet, LIFECYCLE_STAGES.RETIRING, 'status_retiring');
          }
        } else if (desc.forceUnread === true) {
          markSessionUnread(sessionId, 'manual_unread');
        }

        if (desc.reviewed === true && pet.stage === LIFECYCLE_STAGES.COMPLETED_UNREAD) {
          markSessionReviewed(sessionId);
        }

        if (desc.scrolledToBottom === true && pet.focused && pet.stage === LIFECYCLE_STAGES.COMPLETED_UNREAD) {
          markSessionReviewed(sessionId);
        }

        recomputeVisibilityBudget();
        return { action: 'updated', spawned: false, pet: snapshotPet(pet) };
      }

      // Brand-new pet spawn (or clean re-spawn after prior retirement)
      const portal = terrainPhysics.resolveHomePortal(terrain, projectKey, { tabKey, sessionId });
      const targetStage = mapStatusToTargetStage(desc.status, desc.reviewed === true);

      // Determine immediate emergence anchor right at/beside the portal (zero giant leap!)
      let emergeX = portal.x;
      let emergeY = portal.y;
      let emergeSurfaceId = null;
      let emergeSurfaceKind = profile.canFly ? 'air' : 'floor';
      if (profile.canFly) {
        emergeX = clamp(portal.edge === 'left' ? portal.x + 52 : portal.x, 32, terrain.viewport.width - 32);
        emergeY = clamp(portal.edge === 'top' ? portal.y + 40 : portal.y - 10, terrain.tabBarY + 24, terrain.statusBarY - 24);
      } else {
        const isFloorBound = profile.wallClimbWeight === 0 || profile.climbOnlyWhenRequired;
        const nearFloor = terrainPhysics.findNearestSurface(terrain, portal, { allowWalls: false, allowFloors: true });
        const nearFloorIsShallow = Boolean(
          nearFloor &&
          (nearFloor.y < 56 || (isFn(terrainPhysics.isShallowTopFloor) && terrainPhysics.isShallowTopFloor(nearFloor.surface)))
        );
        const nearFloorTouchesPortalX = Boolean(nearFloor && M.abs(nearFloor.x - portal.x) <= 12);
        const safeFallbackFloor =
          terrain.floors.find((f) => f.role === 'statusBar' && f.y1 >= 84 && portal.x >= f.x1 - 12 && portal.x <= f.x2 + 12) ||
          terrain.floors.find((f) => f.role === 'statusBar' && f.y1 >= 84) ||
          terrain.floors.find((f) => f.role === 'composer' && f.y1 >= 84) ||
          null;
        const safeFloor =
          nearFloor && nearFloor.y >= 84 && !nearFloorIsShallow && (!isFloorBound || portal.edge !== 'left' || nearFloorTouchesPortalX)
            ? nearFloor
            : safeFallbackFloor
              ? {
                  surface: safeFallbackFloor,
                  x: clamp(portal.x, safeFallbackFloor.x1, safeFallbackFloor.x2),
                  y: safeFallbackFloor.y1,
                  dist: M.abs(safeFallbackFloor.y1 - portal.y),
                }
              : nearFloor;
        const chosenFloor = (isFloorBound && portal.edge === 'left') || nearFloorIsShallow ? safeFloor : nearFloor;
        const nearWall = !isFloorBound
          ? terrainPhysics.findNearestSurface(terrain, portal, { allowWalls: true, allowFloors: false })
          : null;
        if (chosenFloor && chosenFloor.dist <= 64) {
          emergeX = clamp(portal.edge === 'left' ? chosenFloor.x + 24 : chosenFloor.x, chosenFloor.surface.x1 + 12, chosenFloor.surface.x2 - 12);
          emergeY = chosenFloor.y;
          emergeSurfaceId = chosenFloor.surface.id;
          emergeSurfaceKind = 'floor';
        } else if (nearWall && nearWall.dist <= 36) {
          emergeX = nearWall.x;
          emergeY = nearWall.y;
          emergeSurfaceId = nearWall.surface.id;
          emergeSurfaceKind = 'wall';
        } else if (chosenFloor) {
          emergeX = clamp(chosenFloor.x + 24, chosenFloor.surface.x1 + 12, chosenFloor.surface.x2 - 12);
          emergeY = chosenFloor.y;
          emergeSurfaceId = chosenFloor.surface.id;
          emergeSurfaceKind = 'floor';
        } else {
          emergeX = clamp(portal.x + 24, 20, terrain.viewport.width - 20);
          emergeY = terrain.statusBarY;
          emergeSurfaceId = 'floor:status-bar';
        }
      }

      if (emergeSurfaceKind === 'floor' && emergeSurfaceId) {
        const clearSpawn = findClearFloorSpot(emergeX, emergeSurfaceId, species, null);
        if (clearSpawn && clearSpawn.foundClear) {
          emergeX = clearSpawn.x;
          emergeY = clearSpawn.y;
          emergeSurfaceId = clearSpawn.surfaceId;
        }
      }

      // P2-5: For floor-only / wall-averse species (dragon, whale), start left-edge emergence at the
      // bottom-left floor junction (portal.x, emergeY) so there is ZERO vertical snap when spawning completes!
      const isFloorBoundSpecies = !profile.canFly && (profile.wallClimbWeight === 0 || profile.climbOnlyWhenRequired);
      const spawnOriginX = portal.x;
      const spawnOriginY =
        isFloorBoundSpecies && portal.edge === 'left' && M.abs(emergeY - portal.y) > 64
          ? emergeY
          : portal.y;

      // Absorb any queued in-session subagents
      const queued = queuedSubagents.get(sessionId);
      const activeSubagents = queued ? new Set(queued.ids) : new Set();
      const anonymousSubagentCount = (queued ? queued.anon : 0) + (isFin(desc.subagentCount) ? M.max(0, M.floor(desc.subagentCount)) : 0);
      if (queued) queuedSubagents.delete(sessionId);

      const cruiseSpeed = randRange(rng, profile.speedRange[0], profile.speedRange[1]);

      const pet = {
        sessionId,
        spawnSeq: ++spawnOrderSeq,
        agent,
        species,
        model: model || '',
        projectKey,
        portalKey: projectKey,
        tabKey,
        stage: LIFECYCLE_STAGES.SPAWNING,
        stageTime: 0,
        pendingPostSpawnStage: targetStage,
        activityKind,
        attentionKind,
        x: spawnOriginX,
        y: spawnOriginY,
        vx: 0,
        vy: 0,
        spawnOrigin: { x: spawnOriginX, y: spawnOriginY, edge: portal.edge },
        spawnTarget: { x: emergeX, y: emergeY, surfaceId: emergeSurfaceId, surfaceKind: emergeSurfaceKind },
        facing: profile.alwaysFaceViewer ? 'front' : portal.edge === 'left' ? 'right' : 'front',
        moveDir: portal.edge === 'left' ? 'right' : 'down',
        sidewaysWalk: Boolean(profile.sidewaysWalk),
        surfaceId: emergeSurfaceId,
        surfaceKind: emergeSurfaceKind,
        surfaceOrientation: emergeSurfaceKind === 'air' ? 'air' : emergeSurfaceKind === 'wall' ? 'wall-left' : 'floor',
        cruiseSpeed,
        inJumpArc: false,
        inDrop: false,
        pose: profile.canFly ? 'idle:hover' : 'walk',
        sym: '',
        blinkStage: '',
        greenStar: false,
        celebrating: false,
        celebrationRemaining: 0,
        siren: false,
        clipProgress: 1,
        clipEdge: portal.edge,
        retireSubphase: null,
        activeSubagents,
        anonymousSubagentCount,
        subagentCount: activeSubagents.size + anonymousSubagentCount,
        affiliation: {
          ownerKind,
          ownerId,
          groupId,
          parentSessionId,
          ownerBot,
          ownerBotId: ownerBot,
          ownerName: rawOwnerName,
        },
        childSessionIds: new Set(),
        focused: Boolean(desc.focused),
        isResident: Boolean(desc.isResident),
        focusDwellSec: 0,
        reviewed: desc.reviewed === true,
        lastTurnKey: desc.turnKey != null ? desc.turnKey : null,
        postReviewElapsed: 0,
        modeRemainingSec: 0,
        workCyclePhase: 'patrol',
        workCycleRemainingSec: randRange(rng, 1.8, 3.2),
        unreadIdleTime: 0,
        restVariant: 0,
        homingPull: 0,
        homingPortalSnapshot: null,
        greeting: null,
        cue: null,
        animTransform: createAnimTransform(),
        pendingAckHop: false,
        sidestepping: false,
        sidestepCooldownSec: 0,
        route: null,
        waypointIdx: 0,
        segElapsed: 0,
        animTime: rng() * 10,
        lastActiveAt: simTimeSec,
        priority: 0,
        visible: true,
        // Stage 8: Dragging, Toss/Gravity, Stacking Tower (叠叠乐), and Passing State
        dragging: false,
        dragVx: 0,
        dragVy: 0,
        inTossFall: false,
        tossVx: 0,
        tossVy: 0,
        tossGravity: 680,
        tossTargetFloorY: 0,
        tossTargetFloorId: null,
        tossRestackTargetId: null,
        stackBelowId: null,
        stackAboveId: null,
        stackBaseId: null,
        stackIndex: 0,
        stackHoldRemainingSec: 0,
        stackUserInitiated: false,
        stackWaveDelaySec: 0,
        stackWaveElapsedSec: -1,
        stackHop: null,
        passingState: null,
      };

      pets.set(sessionId, pet);
      stats.totalSpawned += 1;

      // Parent Dispatch Cue + Child Ack-Hop when a parent spawns a child worker
      if (parentPet) {
        parentPet.childSessionIds.add(sessionId);
        parentPet.cue = {
          kind: 'dispatch_nod_flag',
          pose: 'slashTeam',
          sym: 'spark',
          remainingSec: config.dispatchCueSec,
          durationSec: config.dispatchCueSec,
          childSessionId: sessionId,
        };
        pet.pendingAckHop = true;
        stats.dispatchCuesTriggered += 1;
      }

      recomputeVisibilityBudget();
      const snap = snapshotPet(pet);
      if (callbacks.onPetSpawned) {
        try {
          callbacks.onPetSpawned(snap);
        } catch {}
      }
      return { action: 'spawned', spawned: true, pet: snap };
    }

    function markSessionReviewed(sessionId) {
      const pet = pets.get(sessionId);
      if (!pet) return false;
      pet.reviewed = true;
      pet.greenStar = false;
      pet.celebrating = false;
      pet.celebrationRemaining = 0;
      pet.focusDwellSec = 0;
      pet.postReviewElapsed = 0;
      pet.homingPull = 0;

      if (pet.stage === LIFECYCLE_STAGES.SPAWNING && pet.pendingPostSpawnStage === LIFECYCLE_STAGES.COMPLETED_UNREAD) {
        pet.pendingPostSpawnStage = LIFECYCLE_STAGES.POST_REVIEW_ROAMING;
        recomputeVisibilityBudget();
        return true;
      }
      if (pet.stage === LIFECYCLE_STAGES.COMPLETED_UNREAD) {
        setPetStage(pet, LIFECYCLE_STAGES.POST_REVIEW_ROAMING, 'reviewed');
        recomputeVisibilityBudget();
        return true;
      }
      return false;
    }

    function markSessionUnread(sessionId, reason = 'manual_unread') {
      const pet = pets.get(sessionId);
      if (!pet) return false;
      pet.reviewed = false;
      pet.focusDwellSec = 0;
      pet.postReviewElapsed = 0;
      pet.homingPull = 0;
      pet.retireSubphase = null;
      pet.clipProgress = 0;

      if (pet.stage === LIFECYCLE_STAGES.SPAWNING) {
        pet.pendingPostSpawnStage = LIFECYCLE_STAGES.COMPLETED_UNREAD;
        recomputeVisibilityBudget();
        return true;
      }
      if (pet.stage !== LIFECYCLE_STAGES.COMPLETED_UNREAD) {
        setPetStage(pet, LIFECYCLE_STAGES.COMPLETED_UNREAD, reason);
      } else {
        pet.celebrating = true;
        pet.celebrationRemaining = config.celebrationDurationSec;
        pet.greenStar = false;
        pet.pose = 'cheerSticks';
        pet.sym = 'note';
      }
      recomputeVisibilityBudget();
      return true;
    }

    function setSessionFocus(sessionId, isFocused) {
      for (const [id, pet] of pets.entries()) {
        if (id === sessionId) {
          pet.focused = Boolean(isFocused);
          if (!pet.focused) pet.focusDwellSec = 0;
        } else if (isFocused) {
          pet.focused = false;
          pet.focusDwellSec = 0;
        }
      }
      recomputeVisibilityBudget();
    }

    function notifySessionScroll(sessionId, scrollInfo = {}) {
      const pet = pets.get(sessionId);
      if (!pet) return false;
      if ((scrollInfo.atBottom === true || scrollInfo.scrolledToBottom === true) && pet.focused && pet.stage === LIFECYCLE_STAGES.COMPLETED_UNREAD) {
        return markSessionReviewed(sessionId);
      }
      return false;
    }

    function petMascot(sessionId) {
      const pet = pets.get(sessionId);
      if (!pet || pet.stage === LIFECYCLE_STAGES.RETIRING) return false;
      clearGreetingWithPeer(pet);
      pet.cue = {
        kind: 'pet',
        pose: 'pet',
        sym: 'heart',
        remainingSec: config.petBurstSec,
        durationSec: config.petBurstSec,
      };
      return true;
    }

    function removeSession(sessionId, opts = {}) {
      if (!pets.has(sessionId)) return false;
      if (opts.immediate === true) {
        retirePetCompletely(sessionId);
        return true;
      }
      const pet = pets.get(sessionId);
      setPetStage(pet, LIFECYCLE_STAGES.HOMING, 'session_removed');
      recomputeVisibilityBudget();
      return true;
    }

    function setTerrain(nextTerrain) {
      if (!nextTerrain) return;
      const prevTerrain = terrain;
      terrain = nextTerrain;
      // Fix 4 + Stage 8: Immediately carry standing/wall-attached pets with dynamic UI boundaries (e.g., composer resize)
      // while letting syncAllStacks(0) lift entire 2-4 pet towers synchronously with 0.0px vertical drift!
      if (isFn(terrainPhysics.reconcilePetsWithTerrain)) {
        const reconcileTargets = [];
        for (const p of pets.values()) {
          if (p.dragging || p.inTossFall || p.stackBelowId || p.surfaceKind === 'stack') continue;
          reconcileTargets.push(p);
        }
        terrainPhysics.reconcilePetsWithTerrain(reconcileTargets, prevTerrain, nextTerrain);
        // Cleanly cancel any active passing/greeting interaction ONLY if a pet's standing ledge genuinely vanished (p.inDrop)
        // or a non-flying grounded pet became detached without an active jump arc — NEVER abort active leap_over arcs or flying Pi!
        for (let i = 0; i < reconcileTargets.length; i += 1) {
          const p = reconcileTargets[i];
          if (p.inDrop || (p.surfaceKind === 'air' && !p.inJumpArc && p.species !== 'pi')) {
            if (p.passingState && p.passingState.mode !== 'swoop_over') {
              clearPassingWithPeer(p, { dropIfAirborne: false });
            }
            if (p.greeting) clearGreetingWithPeer(p);
          }
        }
      }
      syncAllStacks(0);
      // Re-plan homing routes if portal moved (e.g., left sidebar collapsed -> top tab fallback)
      for (const pet of pets.values()) {
        if (pet.stage === LIFECYCLE_STAGES.HOMING) {
          const portal = getPortalForPet(pet);
          const prev = pet.homingPortalSnapshot;
          if (!prev || M.hypot(portal.x - prev.x, portal.y - prev.y) > 8 || portal.edge !== prev.edge) {
            planHomingRoute(pet);
          }
        }
      }
    }

    function updateConfig(patch = {}) {
      if (!patch || typeof patch !== 'object') return;
      for (const [k, v] of Object.entries(patch)) {
        if (Object.prototype.hasOwnProperty.call(config, k) && v !== undefined) {
          config[k] = v;
        }
      }
      recomputeVisibilityBudget();
    }

    // ============================================================================
    // 4. Simulation Stepper (7-Stage FSM + Affiliation Encounters + Pointer Avoid)
    // ============================================================================

    function evaluateEncounters() {
      const candidates = [];
      for (const pet of pets.values()) {
        if (
          pet.stage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING ||
          pet.stage === LIFECYCLE_STAGES.POST_REVIEW_RESTING
        ) {
          if (!pet.greeting && !pet.dragging && !pet.inTossFall && !pet.passingState && !pet.stackHop && !pet.cue) {
            candidates.push(pet);
          }
        }
      }
      if (candidates.length < 2) return;

      // Clean expired cooldowns
      for (const [k, exp] of [...encounterCooldowns.entries()]) {
        if (simTimeSec >= exp) encounterCooldowns.delete(k);
      }

      const pauseScale =
        isFin(config.encounterPauseSec) && config.encounterPauseSec > 0 ? config.encounterPauseSec / 2.1 : 1;

      for (let i = 0; i < candidates.length; i += 1) {
        const a = candidates[i];
        if (a.greeting) continue;
        for (let j = i + 1; j < candidates.length; j += 1) {
          const b = candidates[j];
          if (b.greeting) continue;
          if (isInSameStack(a.sessionId, b.sessionId)) continue;
          const boxA = getPetBoundingBox(a);
          const boxB = getPetBoundingBox(b);
          const effectiveDistLimit =
            config.encounterDistancePx > 100
              ? config.encounterDistancePx
              : M.min(M.max(config.encounterDistancePx, (boxA.w + boxB.w) * 0.5 + 18), (boxA.w + boxB.w) * 0.5 + 18);
          const d = M.hypot(a.x - b.x, a.y - b.y);
          if (d > effectiveDistLimit) continue;

          const pk = pairKey(a.sessionId, b.sessionId);
          if (encounterCooldowns.has(pk)) continue;
          encounterCooldowns.set(pk, simTimeSec + config.encounterCooldownSec);

          const affiliated = areAffiliated(a, b);
          if (affiliated) stats.encountersAffiliated += 1;
          else stats.encountersUnaffiliated += 1;

          const prob = affiliated
            ? clamp(config.baseEncounterProb * config.affiliatedEncounterMultiplier, 0, 1)
            : clamp(config.baseEncounterProb, 0, 1);

          if (rng() < prob) {
            const hasAirbornePi =
              (a.species === 'pi' && a.surfaceKind === 'air') ||
              (b.species === 'pi' && b.surfaceKind === 'air');
            const bothGroundedFloor =
              !hasAirbornePi &&
              a.surfaceKind === 'floor' &&
              b.surfaceKind === 'floor' &&
              M.abs(a.y - b.y) <= 8;

            const rawPool = affiliated ? AFFILIATED_ENCOUNTER_CHOREOGRAPHIES : UNAFFILIATED_ENCOUNTER_CHOREOGRAPHIES;
            const eligiblePool = bothGroundedFloor ? rawPool : rawPool.filter((c) => !c.groundOnly);
            const pool = eligiblePool.length > 0 ? eligiblePool : rawPool.filter((c) => !c.groundOnly);
            const choreo = pool[M.floor(encounterRng() * pool.length) % pool.length];

            // Assign complementary roles cleanly (for groom_rest, give loaf to cat/whale/pi when paired with dragon/clawd)
            let swapRoles = false;
            if (choreo.id === 'groom_rest') {
              const aSupportsLoaf = a.species === 'cat' || a.species === 'whale' || a.species === 'pi';
              const bSupportsLoaf = b.species === 'cat' || b.species === 'whale' || b.species === 'pi';
              if (aSupportsLoaf && !bSupportsLoaf) swapRoles = true;
            }
            const rawPoseA = swapRoles ? choreo.poseB : choreo.poseA;
            const rawPoseB = swapRoles ? choreo.poseA : choreo.poseB;
            const symA = swapRoles ? choreo.symB : choreo.symA;
            const symB = swapRoles ? choreo.symA : choreo.symB;
            const poseA = resolveSocialPoseForSpecies(a.species, rawPoseA);
            const poseB = resolveSocialPoseForSpecies(b.species, rawPoseB);
            const pauseSec = +clamp(choreo.dur * pauseScale, 0.35, 3.2).toFixed(3);

            a.greeting = {
              peerId: b.sessionId,
              peerSpecies: b.species,
              choreography: choreo.id,
              role: swapRoles ? 'B' : 'A',
              remainingSec: pauseSec,
              durationSec: pauseSec,
              affiliated,
              pose: poseA,
              spark: true,
              sym: symA,
            };
            b.greeting = {
              peerId: a.sessionId,
              peerSpecies: a.species,
              choreography: choreo.id,
              role: swapRoles ? 'A' : 'B',
              remainingSec: pauseSec,
              durationSec: pauseSec,
              affiliated,
              pose: poseB,
              spark: true,
              sym: symB,
            };

            const profA = terrainPhysics.getSpeciesPhysics(a.species);
            const profB = terrainPhysics.getSpeciesPhysics(b.species);
            if (!profA.alwaysFaceViewer) a.facing = a.x <= b.x ? 'right' : 'left';
            if (!profB.alwaysFaceViewer) b.facing = b.x <= a.x ? 'right' : 'left';
            a.vx = 0; a.vy = 0;
            b.vx = 0; b.vy = 0;

            stats.greetingsTotal += 1;
            if (affiliated) stats.greetingsAffiliated += 1;
            else stats.greetingsUnaffiliated += 1;

            if (callbacks.onGreeting) {
              try {
                callbacks.onGreeting({
                  petA: a.sessionId,
                  petB: b.sessionId,
                  affiliated,
                  choreography: choreo.id,
                  pose: poseA,
                  poseA,
                  poseB,
                  durationSec: pauseSec,
                });
              } catch {}
            }
          }
        }
      }
    }

    function stepSingleSubstep(dt, ctx) {
      simTimeSec += dt;
      const pointerPos = ctx?.pointerPos || null;
      const toRetire = [];

      for (const pet of pets.values()) {
        const prof = terrainPhysics.getSpeciesPhysics(pet.species);
        resetAnimTransform(pet);
        pet.animTime += dt;
        pet.stageTime += dt;
        pet.inJumpArc = false;
        pet.inDrop = false;
        pet.blinkStage = '';
        pet.sidestepping = false;
        if (pet.sidestepCooldownSec > 0) pet.sidestepCooldownSec = M.max(0, pet.sidestepCooldownSec - dt);

        // Decrement active cue (dispatch nod/flag, ack-hop, petting)
        if (pet.cue) {
          pet.cue.remainingSec -= dt;
          if (pet.cue.remainingSec <= 0) pet.cue = null;
        }

        // Stage 8: Skip autonomous FSM locomotion for dragged pets, tossing/falling pets, stacked riders, and active passing phases
        if (pet.dragging) {
          pet.pose = 'dangle';
          pet.sym = '';
          continue;
        }
        if (pet.inTossFall) {
          stepTossFall(pet, dt);
          continue;
        }
        if (pet.stackBelowId) {
          // Stacked rider position/pose is synced bottom-to-top by syncAllStacks(dt)
          continue;
        }
        if (
          pet.passingState &&
          (pet.passingState.mode === 'polite_pass_yield' ||
            pet.passingState.mode === 'polite_pass_go' ||
            pet.passingState.mode === 'yield_turn_peer' ||
            pet.passingState.mode === 'yield_turn_mover' ||
            (pet.passingState.mode === 'leap_over' &&
              (pet.passingState.phase === 'anticipation' || pet.passingState.phase === 'landing')))
        ) {
          continue;
        }

        // Helper: scale cruiseSpeed cleanly to 0.55x when carrying a stacked tower!
        const advanceWithStackSpeed = (routeObj) => {
          if (!pet.stackAboveId) {
            return terrainPhysics.advanceAlongRoute(pet, routeObj, dt, pet.species, { terrain });
          }
          const origSpeed = pet.cruiseSpeed;
          pet.cruiseSpeed = M.max(8, (Number(origSpeed) || prof.speed) * 0.55);
          try {
            return terrainPhysics.advanceAlongRoute(pet, routeObj, dt, pet.species, { terrain });
          } finally {
            pet.cruiseSpeed = origSpeed;
          }
        };

        // Pointer avoidance on overlapped buttons (auto sidestep >= 40px)
        if (
          pointerPos &&
          pet.sidestepCooldownSec <= 0 &&
          pet.stage !== LIFECYCLE_STAGES.SPAWNING &&
          pet.stage !== LIFECYCLE_STAGES.HOMING &&
          pet.stage !== LIFECYCLE_STAGES.RETIRING
        ) {
          const curSurf = pet.surfaceId ? terrain.surfaceById?.get(pet.surfaceId) : null;
          const avoid = terrainPhysics.computePointerSidestep(
            { x: pet.x, y: pet.y },
            pointerPos,
            terrain.exclusions,
            {
              sidestepDistance: config.pointerSidestepDistance,
              approachRadius: config.pointerApproachRadius,
              bodyWidth: prof.bodyWidth,
              bodyHeight: prof.bodyHeight,
              surface: curSurf,
              viewport: terrain.viewport,
            }
          );
          if (avoid.shouldSidestep && avoid.distance >= 4) {
            pet.sidestepping = true;
            pet.sidestepCooldownSec = 0.65;
            stats.pointerSidesteps += 1;
            const route = terrainPhysics.computeTerrainRoute(
              terrain,
              { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
              { x: avoid.targetX, y: avoid.targetY, surfaceId: pet.surfaceId },
              pet.species,
              { mode: 'sidestep' }
            );
            assignRoute(pet, route);
          }
        }

        // --- Stage 1: SPAWNING (0.65s clipProgress 1 -> 0 from portal) ---
        if (pet.stage === LIFECYCLE_STAGES.SPAWNING) {
          const dur = M.max(0.05, config.spawnDurationSec);
          const u = clamp(pet.stageTime / dur, 0, 1);
          const eased = easeOutCubic(u);
          pet.clipProgress = +(1 - eased).toFixed(4);
          pet.x = pet.spawnOrigin.x + (pet.spawnTarget.x - pet.spawnOrigin.x) * eased;
          pet.y = pet.spawnOrigin.y + (pet.spawnTarget.y - pet.spawnOrigin.y) * eased;
          pet.pose = prof.canFly ? 'idle:hover' : 'walk';
          pet.sym = '';

          if (pet.stageTime >= dur - 1e-5) {
            pet.clipProgress = 0;
            pet.x = pet.spawnTarget.x;
            pet.y = pet.spawnTarget.y;
            pet.surfaceId = pet.spawnTarget.surfaceId;
            pet.surfaceKind = pet.spawnTarget.surfaceKind;
            setPetStage(pet, pet.pendingPostSpawnStage || LIFECYCLE_STAGES.WORKING, 'spawn_complete');
          }
          continue;
        }

        // --- Active Encounter Greeting Pause (1.9-2.6s expressive multi-phase choreography, 0-delay yield on urgent stages) ---
        if (pet.greeting) {
          if (
            pet.stage !== LIFECYCLE_STAGES.POST_REVIEW_ROAMING &&
            pet.stage !== LIFECYCLE_STAGES.POST_REVIEW_RESTING
          ) {
            clearGreetingWithPeer(pet);
          } else {
            const g = pet.greeting;
            g.remainingSec -= dt;
            pet.vx = 0;
            pet.vy = 0;
            pet.pose = g.pose;
            pet.sym = g.sym;
            const peer = g.peerId && pets.has(g.peerId) ? pets.get(g.peerId) : null;
            if (peer) {
              if (!prof.alwaysFaceViewer && M.abs(peer.x - pet.x) > 1) {
                pet.facing = pet.x <= peer.x ? 'right' : 'left';
              }
              // Gentle zero-snap conversational spacing on shared horizontal floor (44-56px+ clear gap)
              if (pet.surfaceKind === 'floor' && peer.surfaceKind === 'floor' && M.abs(pet.y - peer.y) <= 8) {
                const boxP = getPetBoundingBox(pet);
                const boxPeer = getPetBoundingBox(peer);
                const desiredGap = M.max(46, (boxP.w + boxPeer.w) * 0.5 + 8);
                const curGap = M.abs(peer.x - pet.x);
                if (curGap < desiredGap - 1) {
                  const surf = pet.surfaceId ? terrain.surfaceById?.get(pet.surfaceId) : null;
                  const lo = surf ? surf.x1 + 20 : 20;
                  const hi = surf ? M.max(lo, surf.x2 - 20) : terrain.viewport.width - 20;
                  const away = pet.x <= peer.x ? -1 : 1;
                  const prevGx = pet.x;
                  const stepNudge = M.min((desiredGap - curGap) * 0.5, clamp(dt * 90, 0.5, 2.5));
                  pet.x = clamp(pet.x + away * stepNudge, lo, hi);
                  if (pet.route && M.abs(pet.x - prevGx) > 0.05) {
                    pet.route = null;
                    pet.waypointIdx = 0;
                    pet.segElapsed = 0;
                  }
                }
              }
            }

            // Expressive Multi-Phase Social Interaction Kinematics (High-Five, Alternating Chat, Cheer/Comfort, Tandem Play)
            const at = pet.animTransform || resetAnimTransform(pet);
            const gDur = M.max(0.35, Number(g.durationSec) || 2.1);
            const u = clamp(1 - g.remainingSec / gDur, 0, 1);
            const towardSign = peer ? (peer.x >= pet.x ? 1 : -1) : pet.facing === 'left' ? -1 : 1;
            const cid = String(g.choreography || 'warm_chat');

            if (cid === 'high_five' || cid === 'rally_salute') {
              // Synchronized prep crouch -> mirror leap toward midpoint -> ~80ms apex hang-time with pixel star-burst -> bouncy squash landing!
              at.variant = 'high_five';
              if (u < 0.22) {
                const p = easeOutCubic(u / 0.22);
                at.phase = 'prep';
                at.scaleY = +(1 - 0.26 * p).toFixed(3);
                at.scaleX = +(1 + 0.22 * p).toFixed(3);
                at.rotateRad = +(-towardSign * 0.12 * p).toFixed(4);
                if (!g._fxPrep && u >= 0.06) {
                  g._fxPrep = true;
                  emitInteractionFx('dust', pet.x, pet.y, { count: 2, dir: -towardSign, species: pet.species });
                }
              } else if (u < 0.72) {
                const v = clamp((u - 0.22) / 0.50, 0, 1);
                // Hang-time plateau around v in [0.40, 0.56] (~160ms across 2.0s encounter -> ~80ms true apex hang!)
                let arcH;
                if (v < 0.40) {
                  const up = v / 0.40;
                  arcH = M.sin(up * M.PI * 0.5);
                } else if (v <= 0.56) {
                  arcH = 1.0;
                } else {
                  const dn = (v - 0.56) / 0.44;
                  arcH = M.cos(dn * M.PI * 0.5);
                }
                at.phase = v >= 0.40 && v <= 0.56 ? 'apex' : 'leap';
                at.offsetX = +(towardSign * 11 * arcH).toFixed(2);
                at.offsetY = +(-28 * arcH).toFixed(2);
                at.scaleY = +(1 + 0.20 * M.sin(v * M.PI)).toFixed(3);
                at.scaleX = +(1 - 0.15 * M.sin(v * M.PI)).toFixed(3);
                at.rotateRad = +(towardSign * 0.22 * arcH).toFixed(4);
                at.emoteGlyph = at.phase === 'apex' ? '★' : '';
                if (!g._fxApex && v >= 0.42 && g.role === 'A') {
                  g._fxApex = true;
                  const midX = peer ? (pet.x + peer.x) * 0.5 : pet.x + towardSign * 20;
                  const midY = (peer ? M.min(pet.y, peer.y) : pet.y) - 44;
                  emitInteractionFx('star', midX, midY, { count: 6, species: pet.species });
                }
              } else {
                const r = clamp((u - 0.72) / 0.28, 0, 1);
                at.phase = 'landing';
                if (!g._fxLand) {
                  g._fxLand = true;
                  emitInteractionFx('dust', pet.x, pet.y, { count: 3, dir: -towardSign, species: pet.species });
                }
                if (r < 0.45) {
                  const sq = M.sin((r / 0.45) * M.PI);
                  at.scaleY = +(1 - 0.24 * sq).toFixed(3);
                  at.scaleX = +(1 + 0.24 * sq).toFixed(3);
                } else {
                  const reb = clamp((r - 0.45) / 0.55, 0, 1);
                  const b = M.sin(reb * M.PI);
                  at.scaleY = +(1 + 0.08 * b).toFixed(3);
                  at.scaleX = +(1 - 0.06 * b).toFixed(3);
                  at.offsetY = +(-4 * b).toFixed(2);
                }
              }
            } else if (cid === 'cheer_wave' || cid === 'groom_rest') {
              // Supportive pep-hops + rising warm heart/sparkle particles while peer perks up with grateful stretch-bounce!
              at.variant = 'cheer_comfort';
              const isSupporter = g.role === 'A';
              if (isSupporter) {
                const hopCycle = u * 3.5 * M.PI;
                const hop = M.abs(M.sin(hopCycle));
                at.phase = 'cheer';
                at.offsetY = +(-12 * hop).toFixed(2);
                at.scaleY = +(0.92 + 0.22 * hop).toFixed(3);
                at.scaleX = +(1.08 - 0.16 * hop).toFixed(3);
                at.rotateRad = +(towardSign * M.sin(hopCycle) * 0.20).toFixed(4);
                at.emoteGlyph = '♥';
                const waveIdx = M.floor(u * 3);
                if (waveIdx > (g._fxWaveIdx ?? -1) && waveIdx < 3) {
                  g._fxWaveIdx = waveIdx;
                  emitInteractionFx('heart', pet.x + towardSign * 10, pet.y - 38, { count: 2, dir: towardSign, species: pet.species });
                  emitInteractionFx('spark', pet.x + towardSign * 14, pet.y - 30, { count: 2, dir: towardSign, species: pet.species });
                }
              } else if (u < 0.45) {
                const p = M.sin((u / 0.45) * M.PI * 0.5);
                at.phase = 'comfort_receive';
                at.scaleY = +(1 - 0.14 * p).toFixed(3);
                at.scaleX = +(1 + 0.10 * p).toFixed(3);
                at.rotateRad = +(towardSign * 0.08 * p).toFixed(4);
              } else {
                const perk = clamp((u - 0.45) / 0.55, 0, 1);
                const lift = M.sin(perk * M.PI);
                at.phase = 'perk_up';
                at.offsetY = +(-11 * lift).toFixed(2);
                at.scaleY = +(0.88 + 0.30 * lift).toFixed(3);
                at.scaleX = +(1.08 - 0.16 * lift).toFixed(3);
                at.rotateRad = +(-towardSign * 0.10 * lift).toFixed(4);
                at.emoteGlyph = '♥';
                if (!g._fxPerk) {
                  g._fxPerk = true;
                  emitInteractionFx('heart', pet.x, pet.y - 40, { count: 3, species: pet.species });
                }
              }
            } else if (cid === 'surprise_hi') {
              // Playful tandem double-hop rhythm with mirrored banking tilts & sparkle puffs!
              at.variant = 'tandem_play';
              const hopPhase = u * 2.5 * M.PI;
              const hop = M.abs(M.sin(hopPhase));
              const isContact = hop < 0.16;
              at.phase = 'tandem';
              at.offsetY = +(-18 * hop).toFixed(2);
              at.scaleY = isContact ? 0.80 : +(0.96 + 0.22 * hop).toFixed(3);
              at.scaleX = isContact ? 1.20 : +(1.04 - 0.14 * hop).toFixed(3);
              at.rotateRad = +(towardSign * M.sin(hopPhase * 2) * 0.22).toFixed(4);
              const bounceIdx = M.floor(u * 2.5);
              if (bounceIdx > (g._fxBounceIdx ?? -1)) {
                g._fxBounceIdx = bounceIdx;
                emitInteractionFx('spark', pet.x, pet.y - 36, { count: 2, species: pet.species });
                emitInteractionFx('dust', pet.x, pet.y, { count: 2, dir: -towardSign, species: pet.species });
              }
            } else {
              // Alternating Huddle Chat (warm_chat, tea_break, co_read, polite_nod, curious_look):
              // Turn 1 (0..0.48): Role A speaks with lively mini-hops + speech glyphs while Role B gives rhythmic nods;
              // Turn 2 (0.50..0.96): Roles SWAP cleanly!
              at.variant = 'huddle_chat';
              const inTurn1 = u < 0.49;
              const isSpeaker = inTurn1 ? g.role === 'A' : g.role === 'B';
              const turnU = inTurn1 ? clamp(u / 0.49, 0, 1) : clamp((u - 0.49) / 0.51, 0, 1);
              at.turnSpeaker = isSpeaker;
              if (isSpeaker) {
                at.phase = 'speak';
                const talkCycle = turnU * 3 * M.PI;
                const hop = M.abs(M.sin(talkCycle));
                at.offsetY = +(-10 * hop).toFixed(2);
                at.scaleY = +(0.96 + 0.16 * hop).toFixed(3);
                at.scaleX = +(1.04 - 0.10 * hop).toFixed(3);
                at.rotateRad = +(towardSign * M.sin(talkCycle * 2) * 0.17).toFixed(4);
                at.emoteGlyph = '♪';
                const speakBeat = (inTurn1 ? 0 : 2) + M.floor(turnU * 2);
                if (speakBeat > (g._fxSpeakBeat ?? -1)) {
                  g._fxSpeakBeat = speakBeat;
                  emitInteractionFx('note', pet.x + towardSign * 14, pet.y - 38, { count: 2, dir: towardSign, species: pet.species });
                }
              } else {
                at.phase = 'listen';
                const nod = M.pow(M.sin(turnU * 2 * M.PI), 2);
                at.scaleY = +(1 - 0.10 * nod).toFixed(3);
                at.scaleX = +(1 + 0.07 * nod).toFixed(3);
                at.rotateRad = +(towardSign * 0.12 * nod).toFixed(4);
              }
            }

            if (g.remainingSec <= 0) {
              const wasAffiliated = g.affiliated;
              const peerId = g.peerId;
              pet.greeting = null;
              // After affiliated greeting, gently align motion together with guaranteed non-overlapping clearance
              if (wasAffiliated && pet.stage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING && pets.has(peerId)) {
                const peerAfter = pets.get(peerId);
                const boxSelf = getPetBoundingBox(pet);
                const boxPeerAfter = getPetBoundingBox(peerAfter);
                const minSafeSpacing = M.max(config.affiliationSpacingMin, (boxSelf.w + boxPeerAfter.w) * 0.5 + 12);
                const maxSafeSpacing = M.max(minSafeSpacing + 24, config.affiliationSpacingMax);
                const sideSign = pet.x <= peerAfter.x ? -1 : 1;
                const sharedTarget = pickPointNearPeer(pet, peerAfter, sideSign * randRange(rng, minSafeSpacing, maxSafeSpacing));
                assignRoute(
                  pet,
                  terrainPhysics.computeTerrainRoute(terrain, { x: pet.x, y: pet.y, surfaceId: pet.surfaceId }, sharedTarget, pet.species, { mode: 'roam' })
                );
              }
            }
            continue;
          }
        }

        // --- Stage 2: WORKING (organic alternating focused work pauses 7.0-12.0s + lively species patrol shifts 1.8-3.2s) ---
        if (pet.stage === LIFECYCLE_STAGES.WORKING) {
          pet.workCycleRemainingSec = (isFin(pet.workCycleRemainingSec) ? pet.workCycleRemainingSec : 8.0) - dt;

          if (pet.route) {
            const activeRoute = pet.route;
            const mv = advanceWithStackSpeed(activeRoute);
            pet.inJumpArc = mv.inJumpArc;
            pet.inDrop = mv.inDrop;
            const isLandingRoute = Boolean(
              prof.canFly &&
              activeRoute.waypoints &&
              activeRoute.waypoints[activeRoute.waypoints.length - 1]?.surfaceKind === 'floor'
            );
            if (mv.arrived) {
              const endWp = activeRoute.waypoints?.[activeRoute.waypoints.length - 1] || null;
              pet.route = null;
              pet.vx = 0;
              pet.vy = 0;
              if (endWp && endWp.surfaceKind === 'floor' && endWp.surfaceId) {
                const floorSurf = terrain.surfaceById?.get(endWp.surfaceId);
                if (floorSurf && floorSurf.kind === 'floor' && (!prof.canFly || M.abs(pet.y - floorSurf.y1) <= 8)) {
                  pet.surfaceId = endWp.surfaceId;
                  pet.surfaceKind = 'floor';
                  pet.surfaceOrientation = 'floor';
                  pet.y = floorSurf.y1;
                } else if (prof.canFly) {
                  pet.surfaceId = null;
                  pet.surfaceKind = 'air';
                  pet.surfaceOrientation = 'air';
                }
              }
              if (pet.workCyclePhase === 'patrol') {
                pet.workCyclePhase = 'pause';
                pet.workCycleRemainingSec = randRange(rng, 7.0, 12.0);
              }
            } else if (pet.workCyclePhase === 'patrol' && pet.workCycleRemainingSec <= 0 && !pet.inJumpArc && !pet.inDrop && !isLandingRoute) {
              pet.route = null;
              pet.vx = 0;
              pet.vy = 0;
              if (pet.surfaceKind === 'floor' && pet.surfaceId) {
                const floorSurf = terrain.surfaceById?.get(pet.surfaceId);
                if (floorSurf && floorSurf.kind === 'floor') pet.y = floorSurf.y1;
              }
              pet.workCyclePhase = 'pause';
              pet.workCycleRemainingSec = randRange(rng, 7.0, 12.0);
            }
          } else if (pet.workCyclePhase === 'patrol') {
            if (pet.workCycleRemainingSec <= 0) {
              pet.workCyclePhase = 'pause';
              pet.workCycleRemainingSec = randRange(rng, 7.0, 12.0);
            } else if (!planWorkingPatrolRoute(pet)) {
              pet.workCyclePhase = 'pause';
              pet.workCycleRemainingSec = randRange(rng, 7.0, 12.0);
            }
          } else if (pet.workCycleRemainingSec <= 0) {
            pet.workCyclePhase = 'patrol';
            pet.workCycleRemainingSec = randRange(rng, 1.8, 3.2);
            planWorkingPatrolRoute(pet);
          }

          pet.pose = pet.route
            ? (prof.canFly && pet.surfaceKind === 'air' ? 'idle:hover' : 'walk')
            : resolveWorkingPose(pet.species, pet.activityKind, pet.surfaceKind);
          pet.sym = '';
          if (pet.cue) {
            pet.pose = pet.cue.pose;
            pet.sym = pet.cue.sym;
          }
          continue;
        }

        // --- Stage 3: ATTENTION (error / waiting / permission) ---
        if (pet.stage === LIFECYCLE_STAGES.ATTENTION) {
          if (pet.route) {
            const activeRoute = pet.route;
            const mv = advanceWithStackSpeed(activeRoute);
            pet.inJumpArc = mv.inJumpArc;
            pet.inDrop = mv.inDrop;
            if (mv.arrived) {
              const endWp = activeRoute.waypoints?.[activeRoute.waypoints.length - 1] || null;
              pet.route = null;
              pet.vx = 0;
              pet.vy = 0;
              if (prof.canFly) {
                const floorMatch =
                  (endWp && endWp.surfaceKind === 'floor' && endWp.surfaceId && terrain.surfaceById?.get(endWp.surfaceId)) ||
                  terrainPhysics.findNearestSurface(terrain, pet, { allowWalls: false, allowFloors: true })?.surface ||
                  null;
                // Stage 13: NEVER teleport Pi to a floor unless already within <= 14px of floorMatch.y1!
                if (floorMatch && floorMatch.kind === 'floor' && M.abs(pet.y - floorMatch.y1) <= 14) {
                  pet.surfaceId = floorMatch.id;
                  pet.y = floorMatch.y1;
                  pet.surfaceKind = 'floor';
                  pet.surfaceOrientation = 'floor';
                } else {
                  pet.surfaceId = null;
                  pet.surfaceKind = 'air';
                  pet.surfaceOrientation = 'air';
                }
              }
            }
          }
          pet.facing = 'front';
          if (pet.attentionKind === 'error') {
            pet.siren = true;
            pet.pose = 'siren';
            pet.sym = 'bang';
          } else {
            pet.siren = false;
            pet.pose = pet.route
              ? (prof.canFly && pet.surfaceKind === 'air' ? 'idle:hover' : 'walk')
              : (pet.species === 'pi' ? 'tilt' : 'peek');
            pet.sym = 'q';
          }
          continue;
        }

        // --- Stage 4: COMPLETED_UNREAD (1.6s cheerSticks -> calm greenStar + subtle living micro-hops/bob) ---
        if (pet.stage === LIFECYCLE_STAGES.COMPLETED_UNREAD) {
          if (pet.route) {
            const mv = terrainPhysics.advanceAlongRoute(pet, pet.route, dt, pet.species, { terrain });
            pet.inJumpArc = mv.inJumpArc;
            pet.inDrop = mv.inDrop;
            if (mv.arrived) {
              pet.route = null;
              pet.vx = 0;
              pet.vy = 0;
            }
          } else {
            pet.vx = 0;
            pet.vy = 0;
          }
          if (pet.celebrating) {
            pet.celebrationRemaining -= dt;
            pet.pose = 'cheerSticks';
            pet.sym = 'note';
            pet.greenStar = false;
            if (pet.celebrationRemaining <= 0) {
              pet.celebrating = false;
              pet.celebrationRemaining = 0;
              pet.unreadIdleTime = 0;
              pet.greenStar = true;
            }
          } else {
            pet.unreadIdleTime = (isFin(pet.unreadIdleTime) ? pet.unreadIdleTime : 0) + dt;
            pet.greenStar = true;
            if (pet.species === 'pi') {
              pet.pose = (pet.surfaceKind === 'floor' || pet.surfaceKind === 'stack') && !pet.route ? 'idle:crystal' : 'idle:hover';
            } else {
              // Periodic cheerful micro-hop/wave every ~4.2s after 3.5s calm wait so unread pets feel alive
              const cycle = pet.unreadIdleTime >= 3.5 ? (pet.unreadIdleTime - 3.5) % 4.2 : -1;
              pet.pose = cycle >= 0 && cycle < 0.48 ? 'wave' : 'idle';
            }
            pet.sym = '';
          }

          if (pet.focused && !config.deferAutoReview) {
            pet.focusDwellSec += dt;
            if (pet.focusDwellSec >= config.reviewDwellSec) {
              markSessionReviewed(pet.sessionId);
            }
          }
          continue;
        }

        // --- Stage 5: POST_REVIEW_ROAMING & POST_REVIEW_RESTING (resident Bots never retire; regular pets home after homingFullSec) ---
        if (pet.stage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING || pet.stage === LIFECYCLE_STAGES.POST_REVIEW_RESTING) {
          if (pet.isResident) {
            pet.homingPull = 0;
          } else {
            pet.postReviewElapsed += dt;

            // Compute linear homing pull over [roamPhaseEndSec, homingFullSec]
            if (pet.postReviewElapsed >= config.homingFullSec) {
              pet.homingPull = 1;
              setPetStage(pet, LIFECYCLE_STAGES.HOMING, 'post_review_timeout');
              continue;
            } else if (pet.postReviewElapsed > config.roamPhaseEndSec) {
              const span = M.max(1e-3, config.homingFullSec - config.roamPhaseEndSec);
              pet.homingPull = clamp((pet.postReviewElapsed - config.roamPhaseEndSec) / span, 0, 1);
            } else {
              pet.homingPull = 0;
            }
          }

          pet.modeRemainingSec -= dt;

          if (pet.stage === LIFECYCLE_STAGES.POST_REVIEW_ROAMING) {
            if (isFin(pet.roamPauseRemainingSec) && pet.roamPauseRemainingSec > 0) {
              pet.roamPauseRemainingSec = M.max(0, pet.roamPauseRemainingSec - dt);
              pet.route = null;
              pet.vx = 0;
              pet.vy = 0;
            } else if (!pet.route) {
              planRoamDestination(pet);
            }
            if (pet.route) {
              const mv = advanceWithStackSpeed(pet.route);
              pet.inJumpArc = mv.inJumpArc;
              pet.inDrop = mv.inDrop;
              if (mv.arrived) {
                const endWp = pet.route.waypoints?.[pet.route.waypoints.length - 1] || null;
                const finishedBypass =
                  pet.passingState &&
                  (pet.passingState.mode === 'leap_over' || pet.passingState.mode === 'swoop_over') &&
                  pet.route === pet.passingState.bypassRoute
                    ? pet.passingState
                    : null;
                pet.route = null;
                pet.vx = 0;
                pet.vy = 0;
                if (endWp && endWp.surfaceKind === 'floor' && endWp.surfaceId) {
                  const endFloor = terrain.surfaceById?.get(endWp.surfaceId);
                  if (endFloor && endFloor.kind === 'floor') {
                    pet.surfaceId = endFloor.id;
                    pet.surfaceKind = 'floor';
                    pet.surfaceOrientation = 'floor';
                    pet.y = endFloor.y1;
                  }
                } else if (pet.surfaceKind === 'floor' && pet.surfaceId) {
                  const floorSurf = terrain.surfaceById?.get(pet.surfaceId);
                  if (floorSurf && floorSurf.kind === 'floor') pet.y = floorSurf.y1;
                }
                if (finishedBypass) {
                  if (finishedBypass.mode === 'leap_over' && finishedBypass.phase !== 'landing') {
                    // Transition cleanly into Phase 3 landing squash & rebound!
                    finishedBypass.phase = 'landing';
                    finishedBypass.landingRemainingSec = finishedBypass.landingSec || 0.34;
                  } else {
                    pet.passingState = null;
                    const rt = finishedBypass.resumeTarget;
                    if (rt && M.hypot(rt.x - pet.x, rt.y - pet.y) > 20) {
                      const resumed = terrainPhysics.computeTerrainRoute(
                        terrain,
                        { x: pet.x, y: pet.y, surfaceId: pet.surfaceId },
                        rt,
                        pet.species,
                        { mode: finishedBypass.resumeMode || 'roam' }
                      );
                      if (resumed.reachable && resumed.waypoints.length >= 2) {
                        assignRoute(pet, resumed);
                      }
                    }
                  }
                }
                if (!pet.route && !finishedBypass && pet.modeRemainingSec > 1.2) {
                  // Stage 16: Natural 4.4-6.2s stationary roam story pause on arrival so ROAM_STORY_POOL
                  // (plant bloom, butterfly, chaseDot, rickroll, letter, eat, etc.) plays out completely in live Orca!
                  pet.roamPauseRemainingSec = 4.4 + (M.floor(rng() * 18) * 0.1);
                }
              }
            }
            if (pet.cue) {
              pet.pose = pet.cue.pose;
              pet.sym = pet.cue.sym;
            } else if (prof.species === 'whale' && !pet.inJumpArc && M.floor(pet.animTime) % 13 === 0 && (pet.animTime % 1) < 0.7) {
              pet.pose = 'whaleSpout';
              pet.sym = '';
            } else if (isFin(pet.roamPauseRemainingSec) && pet.roamPauseRemainingSec > 0) {
              pet.pose = prof.canFly && pet.surfaceKind === 'air' ? 'idle:hover' : 'idle';
              pet.sym = '';
            } else {
              pet.pose = prof.canFly && pet.surfaceKind === 'air' ? 'idle:hover' : 'walk';
              pet.sym = '';
            }

            if (pet.modeRemainingSec <= 0) {
              pet.roamPauseRemainingSec = 0;
              setPetStage(pet, LIFECYCLE_STAGES.POST_REVIEW_RESTING, 'alternate_rest');
            }
          } else {
            // POST_REVIEW_RESTING
            if (pet.route) {
              // e.g. Pi gliding down to perch softly on a horizontal ledge or sidestepping pointer
              const activeRoute = pet.route;
              const mv = terrainPhysics.advanceAlongRoute(pet, activeRoute, dt, pet.species, { terrain });
              pet.inJumpArc = mv.inJumpArc;
              pet.inDrop = mv.inDrop;
              if (mv.arrived) {
                const endWp = activeRoute.waypoints?.[activeRoute.waypoints.length - 1] || null;
                pet.route = null;
                pet.vx = 0;
                pet.vy = 0;
                if (pet._savedCruiseSpeed != null) {
                  pet.cruiseSpeed = pet._savedCruiseSpeed;
                  pet._savedCruiseSpeed = null;
                }
                if (prof.canFly) {
                  const floorMatch =
                    (endWp && endWp.surfaceKind === 'floor' && endWp.surfaceId && terrain.surfaceById?.get(endWp.surfaceId)) ||
                    terrainPhysics.findNearestSurface(terrain, pet, { allowWalls: false, allowFloors: true })?.surface ||
                    null;
                  // Stage 13 + Stage 18: NEVER snap Pi to floorMatch.y1 unless already within <= 8px!
                  if (floorMatch && floorMatch.kind === 'floor' && M.abs(pet.y - floorMatch.y1) <= 8) {
                    pet.surfaceId = floorMatch.id;
                    pet.y = floorMatch.y1;
                    pet.surfaceKind = 'floor';
                    pet.surfaceOrientation = 'floor';
                  } else {
                    pet.surfaceId = null;
                    pet.surfaceKind = 'air';
                    pet.surfaceOrientation = 'air';
                  }
                }
              }
            }
            if (pet.cue) {
              pet.pose = pet.cue.pose;
              pet.sym = pet.cue.sym;
            } else if (pet.route) {
              pet.pose = prof.canFly && pet.surfaceKind === 'air' ? 'idle:hover' : 'walk';
              pet.sym = '';
            } else {
              if (prof.canFly) {
                if (pet.surfaceKind === 'floor' && pet.surfaceId) {
                  const floorMatch = terrain.surfaceById?.get(pet.surfaceId) || null;
                  if (floorMatch && floorMatch.kind === 'floor' && M.abs(pet.y - floorMatch.y1) <= 8) {
                    pet.y = floorMatch.y1;
                    pet.surfaceOrientation = 'floor';
                  } else {
                    pet.surfaceId = null;
                    pet.surfaceKind = 'air';
                    pet.surfaceOrientation = 'air';
                  }
                } else {
                  const near = terrainPhysics.findNearestSurface(terrain, pet, { allowWalls: false, allowFloors: true });
                  if (near && near.surface && near.surface.kind === 'floor' && M.abs(pet.y - near.surface.y1) <= 8 && near.dist <= 8) {
                    pet.surfaceId = near.surface.id;
                    pet.y = near.surface.y1;
                    pet.surfaceKind = 'floor';
                    pet.surfaceOrientation = 'floor';
                  } else {
                    pet.surfaceId = null;
                    pet.surfaceKind = 'air';
                    pet.surfaceOrientation = 'air';
                  }
                }
              }
              pet.pose = resolveRestingPose(pet.species, pet.restVariant, pet.surfaceKind);
              pet.sym = pet.pose === 'sleep' ? 'z1' : '';
            }

            if (pet.modeRemainingSec <= 0) {
              setPetStage(pet, LIFECYCLE_STAGES.POST_REVIEW_ROAMING, 'alternate_roam');
            }
          }
          continue;
        }

        // --- Stage 6: HOMING (exact terrain route back to Home Portal) ---
        if (pet.stage === LIFECYCLE_STAGES.HOMING) {
          const portal = getPortalForPet(pet);
          if (!pet.route) {
            planHomingRoute(pet);
          }
          if (pet.route) {
            const mv = terrainPhysics.advanceAlongRoute(pet, pet.route, dt, pet.species, { terrain });
            pet.inJumpArc = mv.inJumpArc;
            pet.inDrop = mv.inDrop;
            pet.pose = prof.canFly ? 'idle:hover' : 'walk';
            pet.sym = '';
            const distToPortal = M.hypot(pet.x - portal.x, pet.y - portal.y);
            if (mv.arrived || distToPortal <= 6) {
              pet.x = portal.x;
              pet.y = portal.y;
              setPetStage(pet, LIFECYCLE_STAGES.RETIRING, 'arrived_home_portal');
            }
          }
          continue;
        }

        // --- Stage 7: RETIRING (0.6s farewell blink/wave + 0.9s clipProgress 0 -> 1 behind border) -> RETIRED ---
        if (pet.stage === LIFECYCLE_STAGES.RETIRING) {
          const farewellDur = M.max(0.05, config.retireFarewellSec);
          const slideDur = M.max(0.05, config.retireSlideSec);
          const totalDur = farewellDur + slideDur;

          if (pet.stageTime < farewellDur) {
            pet.retireSubphase = 'farewell';
            pet.clipProgress = 0;
            pet.pose = 'wave';
            pet.blinkStage = pet.stageTime < farewellDur * 0.45 ? 'closed' : '';
            pet.sym = 'heart';
          } else {
            pet.retireSubphase = 'sliding';
            const u = clamp((pet.stageTime - farewellDur) / slideDur, 0, 1);
            pet.clipProgress = +easeInCubic(u).toFixed(4);
            pet.pose = prof.canFly ? 'idle:hover' : 'walk';
            pet.blinkStage = '';
            pet.sym = '';
          }

          if (pet.stageTime >= totalDur - 1e-5) {
            pet.clipProgress = 1;
            pet.stage = LIFECYCLE_STAGES.RETIRED;
            toRetire.push(pet.sessionId);
          }
        }
      }

      // Stage 8: Evaluate AABB volume collisions & non-overlapping passing choreography, then sync all 叠叠乐 stacks bottom-to-top
      evaluateAndResolveCollisions(dt);
      syncAllStacks(dt);

      // Evaluate social encounters between roaming/active pets
      evaluateEncounters();

      // Remove fully retired pets completely (0 memory, 0 timers!)
      if (toRetire.length > 0) {
        for (let i = 0; i < toRetire.length; i += 1) {
          retirePetCompletely(toRetire[i]);
        }
      }

      recomputeVisibilityBudget();
    }

    function step(dtSec, ctx = {}) {
      if (ctx && ctx.terrain && ctx.terrain !== terrain) {
        setTerrain(ctx.terrain);
      }
      const totalDt = M.max(0, Number(dtSec) || 0);
      if (totalDt <= 0) return getSnapshot();
      const maxSub = M.max(0.02, Number(config.maxSubstepSec) || 0.1);
      const maxSteps = M.max(5000, M.ceil(totalDt / maxSub) + 16);
      let rem = totalDt;
      let guard = 0;
      while (rem > 1e-6 && guard++ < maxSteps) {
        const sub = M.min(rem, maxSub);
        stepSingleSubstep(sub, ctx);
        rem -= sub;
      }
      return getSnapshot();
    }

    // ============================================================================
    // 5. Read-Only Snapshots & Telemetry
    // ============================================================================

    function snapshotPet(pet) {
      let hopOffsetY = computeStackWaveOffsetY(pet);
      if (hopOffsetY === 0 && pet.cue && pet.cue.kind === 'ack_hop' && pet.cue.durationSec > 0) {
        const u = 1 - clamp(pet.cue.remainingSec / pet.cue.durationSec, 0, 1);
        hopOffsetY = -M.round(M.sin(u * M.PI) * 24);
      } else if (pet.stage === LIFECYCLE_STAGES.COMPLETED_UNREAD && !pet.celebrating && pet.greenStar) {
        if (pet.species === 'pi' && pet.surfaceKind === 'air') {
          hopOffsetY = M.round(M.sin(pet.animTime * 2.8) * 3.5);
        } else if (pet.unreadIdleTime >= 3.5) {
          const cycle = (pet.unreadIdleTime - 3.5) % 4.2;
          if (cycle < 0.42) {
            hopOffsetY = -M.round(M.sin((cycle / 0.42) * M.PI) * 6);
          }
        }
      }
      return {
        sessionId: pet.sessionId,
        agent: pet.agent,
        species: pet.species,
        model: pet.model,
        projectKey: pet.projectKey,
        portalKey: pet.portalKey,
        isResident: Boolean(pet.isResident),
        stage: pet.stage,
        stageTime: +pet.stageTime.toFixed(4),
        visible: pet.visible,
        priority: pet.priority,
        x: +pet.x.toFixed(2),
        y: +(pet.y + hopOffsetY).toFixed(2),
        baseY: +pet.y.toFixed(2),
        vx: +pet.vx.toFixed(2),
        vy: +pet.vy.toFixed(2),
        facing: pet.facing,
        moveDir: pet.moveDir,
        sidewaysWalk: pet.sidewaysWalk,
        surfaceId: pet.surfaceId,
        surfaceKind: pet.surfaceKind,
        surfaceOrientation: pet.surfaceOrientation,
        inJumpArc: pet.inJumpArc,
        inDrop: pet.inDrop,
        pose: pet.pose,
        sym: pet.sym,
        blinkStage: pet.blinkStage,
        greenStar: pet.greenStar,
        celebrating: pet.celebrating,
        siren: pet.siren,
        clipProgress: pet.clipProgress,
        clipEdge: pet.clipEdge,
        retireSubphase: pet.retireSubphase,
        subagentCount: pet.subagentCount,
        orbitingStars: pet.subagentCount,
        affiliation: { ...pet.affiliation },
        focused: pet.focused,
        reviewed: pet.reviewed,
        focusDwellSec: +pet.focusDwellSec.toFixed(3),
        postReviewElapsed: +pet.postReviewElapsed.toFixed(3),
        homingPull: +pet.homingPull.toFixed(4),
        greeting: pet.greeting ? { ...pet.greeting } : null,
        cue: pet.cue ? { ...pet.cue } : null,
        sidestepping: pet.sidestepping,
        routeLength: pet.route ? pet.route.waypoints.length : 0,
        // Stage 8 fields
        dragging: Boolean(pet.dragging),
        dragVx: +(pet.dragVx || 0).toFixed(2),
        dragVy: +(pet.dragVy || 0).toFixed(2),
        inTossFall: Boolean(pet.inTossFall),
        tossVx: +(pet.tossVx || 0).toFixed(2),
        tossVy: +(pet.tossVy || 0).toFixed(2),
        tossGravity: pet.tossGravity || 680,
        tossTargetFloorY: pet.tossTargetFloorY || 0,
        tossTargetFloorId: pet.tossTargetFloorId || null,
        tossRestackTargetId: pet.tossRestackTargetId || null,
        stackBelowId: pet.stackBelowId || null,
        stackAboveId: pet.stackAboveId || null,
        stackBaseId: pet.stackBaseId || null,
        stackIndex: pet.stackIndex || 0,
        stackHoldRemainingSec: +(pet.stackHoldRemainingSec || 0).toFixed(3),
        stackUserInitiated: Boolean(pet.stackUserInitiated),
        stackWaveDelaySec: +(pet.stackWaveDelaySec || 0).toFixed(3),
        stackWaveElapsedSec: +(pet.stackWaveElapsedSec ?? -1).toFixed(3),
        inStackHop: Boolean(pet.stackHop),
        passingState: pet.passingState
          ? {
              mode: pet.passingState.mode,
              yieldVariant: pet.passingState.yieldVariant || '',
              phase: pet.passingState.phase || '',
              peerId: pet.passingState.peerId || null,
              remainingSec: isFin(pet.passingState.remainingSec) ? +pet.passingState.remainingSec.toFixed(3) : 0,
              durationSec: isFin(pet.passingState.durationSec) ? +pet.passingState.durationSec.toFixed(3) : 0,
              archLiftPx: Number(pet.passingState.archLiftPx) || 0,
              archOutPx: Number(pet.passingState.archOutPx) || 0,
              yieldPose: pet.passingState.yieldPose || '',
              passPose: pet.passingState.passPose || '',
            }
          : null,
        animTransform: pet.animTransform
          ? {
              scaleX: pet.animTransform.scaleX,
              scaleY: pet.animTransform.scaleY,
              rotateRad: pet.animTransform.rotateRad,
              offsetX: pet.animTransform.offsetX,
              offsetY: pet.animTransform.offsetY,
              phase: pet.animTransform.phase,
              variant: pet.animTransform.variant,
              turnSpeaker: Boolean(pet.animTransform.turnSpeaker),
              emoteGlyph: pet.animTransform.emoteGlyph || '',
            }
          : { scaleX: 1, scaleY: 1, rotateRad: 0, offsetX: 0, offsetY: 0, phase: '', variant: '', turnSpeaker: false, emoteGlyph: '' },
      };
    }

    function getPet(sessionId) {
      const pet = pets.get(sessionId);
      return pet ? snapshotPet(pet) : null;
    }

    function getAllPets() {
      const out = [];
      for (const pet of pets.values()) out.push(snapshotPet(pet));
      return out;
    }

    function getVisiblePets() {
      const out = [];
      for (const pet of pets.values()) {
        if (pet.visible) out.push(snapshotPet(pet));
      }
      out.sort((a, b) => b.priority - a.priority);
      return out;
    }

    function getSnapshot() {
      const all = getAllPets();
      const visible = all.filter((p) => p.visible).sort((a, b) => b.priority - a.priority);
      return {
        simTimeSec: +simTimeSec.toFixed(3),
        totalPets: all.length,
        visibleCount: visible.length,
        maxVisiblePets: config.maxVisiblePets,
        pets: all,
        visiblePets: visible,
        stats: { ...stats },
      };
    }

    function getInternalCounts() {
      return {
        pets: pets.size,
        queuedSubagents: queuedSubagents.size,
        encounterCooldowns: encounterCooldowns.size + passCooldowns.size,
        timers: 0,
      };
    }

    function stagePetForVerification(sessionId, patch = {}) {
      const pet = pets.get(sessionId);
      if (!pet || !patch || typeof patch !== 'object') return null;
      if (isFin(patch.x) || isFin(patch.y)) {
        if (isFin(patch.x)) pet.x = patch.x;
        if (isFin(patch.y)) pet.y = patch.y;
        pet.passingState = null;
        pet.stackHop = null;
        if (patch.inTossFall === undefined) pet.inTossFall = false;
        clearGreetingWithPeer(pet);
        for (const k of [...passCooldowns.keys()]) {
          if (k.startsWith(`${sessionId}\x00`) || k.endsWith(`\x00${sessionId}`)) {
            passCooldowns.delete(k);
          }
        }
      }
      if (isFin(patch.vx)) pet.vx = patch.vx;
      if (isFin(patch.vy)) pet.vy = patch.vy;
      if (typeof patch.surfaceId === 'string' || patch.surfaceId === null) pet.surfaceId = patch.surfaceId;
      if (typeof patch.surfaceKind === 'string') pet.surfaceKind = patch.surfaceKind;
      if (typeof patch.surfaceOrientation === 'string') pet.surfaceOrientation = patch.surfaceOrientation;
      if (typeof patch.facing === 'string') pet.facing = patch.facing;
      if (typeof patch.stage === 'string') {
        pet.stage = patch.stage;
        pet.stageTime = isFin(patch.stageTime) ? patch.stageTime : 0;
      }
      if (typeof patch.pose === 'string') pet.pose = patch.pose;
      if (typeof patch.sym === 'string') pet.sym = patch.sym;
      if (typeof patch.greenStar === 'boolean') pet.greenStar = patch.greenStar;
      if (typeof patch.celebrating === 'boolean') pet.celebrating = patch.celebrating;
      if (isFin(patch.celebrationRemaining)) pet.celebrationRemaining = patch.celebrationRemaining;
      if (isFin(patch.clipProgress)) pet.clipProgress = patch.clipProgress;
      if (typeof patch.clipEdge === 'string') pet.clipEdge = patch.clipEdge;
      if (typeof patch.retireSubphase === 'string' || patch.retireSubphase === null) pet.retireSubphase = patch.retireSubphase;
      if (isFin(patch.postReviewElapsed)) pet.postReviewElapsed = patch.postReviewElapsed;
      if (isFin(patch.modeRemainingSec)) pet.modeRemainingSec = patch.modeRemainingSec;
      if (isFin(patch.cruiseSpeed)) pet.cruiseSpeed = patch.cruiseSpeed;
      if (isFin(patch.restVariant)) pet.restVariant = patch.restVariant;
      if (patch.route !== undefined) {
        if (patch.route) assignRoute(pet, patch.route);
        else {
          pet.route = null;
          pet.waypointIdx = 0;
          pet.segElapsed = 0;
          if (patch.workCyclePhase === undefined) {
            pet.workCyclePhase = 'pause';
            pet.workCycleRemainingSec = isFin(patch.workCycleRemainingSec) ? patch.workCycleRemainingSec : 3.5;
          }
        }
      }
      if (typeof patch.workCyclePhase === 'string') pet.workCyclePhase = patch.workCyclePhase;
      if (isFin(patch.workCycleRemainingSec)) pet.workCycleRemainingSec = patch.workCycleRemainingSec;
      if (typeof patch.inJumpArc === 'boolean') pet.inJumpArc = patch.inJumpArc;
      if (typeof patch.inDrop === 'boolean') pet.inDrop = patch.inDrop;
      if (typeof patch.inTossFall === 'boolean') pet.inTossFall = patch.inTossFall;
      if (patch.passingState !== undefined) pet.passingState = patch.passingState ? { ...patch.passingState } : null;
      recomputeVisibilityBudget();
      return snapshotPet(pet);
    }

    function getPortalForSession(sessionId) {
      const pet = pets.get(sessionId);
      return pet ? getPortalForPet(pet) : null;
    }

    function dispose() {
      for (const pet of pets.values()) {
        pet.activeSubagents.clear();
        pet.childSessionIds.clear();
      }
      pets.clear();
      queuedSubagents.clear();
      encounterCooldowns.clear();
      passCooldowns.clear();
      syncSeenStackIds.clear();
      interactionEffects.length = 0;
    }

    function computePetViewY(pet) {
      let hopOffsetY = computeStackWaveOffsetY(pet);
      if (hopOffsetY === 0 && pet.cue && pet.cue.kind === 'ack_hop' && pet.cue.durationSec > 0) {
        const u = 1 - clamp(pet.cue.remainingSec / pet.cue.durationSec, 0, 1);
        hopOffsetY = -M.round(M.sin(u * M.PI) * 24);
      } else if (pet.stage === LIFECYCLE_STAGES.COMPLETED_UNREAD && !pet.celebrating && pet.greenStar) {
        if (pet.species === 'pi' && pet.surfaceKind === 'air') {
          hopOffsetY = M.round(M.sin(pet.animTime * 2.8) * 3.5);
        } else if (pet.unreadIdleTime >= 3.5) {
          const cycle = (pet.unreadIdleTime - 3.5) % 4.2;
          if (cycle < 0.42) {
            hopOffsetY = -M.round(M.sin((cycle / 0.42) * M.PI) * 6);
          }
        }
      }
      return pet.y + hopOffsetY;
    }

    function stepFast(dtSec, ctx = {}) {
      if (ctx && ctx.terrain && ctx.terrain !== terrain) {
        setTerrain(ctx.terrain);
      }
      const totalDt = M.max(0, Number(dtSec) || 0);
      if (totalDt <= 0) return;
      const maxSub = M.max(0.02, Number(config.maxSubstepSec) || 0.1);
      const maxSteps = M.max(5000, M.ceil(totalDt / maxSub) + 16);
      let rem = totalDt;
      let guard = 0;
      while (rem > 1e-6 && guard++ < maxSteps) {
        const sub = M.min(rem, maxSub);
        stepSingleSubstep(sub, ctx);
        rem -= sub;
      }
    }

    return {
      config,
      upsertSession,
      markSessionReviewed,
      markSessionUnread,
      setSessionFocus,
      notifySessionScroll,
      petMascot,
      removeSession,
      setTerrain,
      updateTerrain: setTerrain,
      updateConfig,
      step,
      stepFast,
      drainInteractionEffects,
      computePetViewY,
      getInternalPetsMap: () => pets,
      getSimTimeSec: () => simTimeSec,
      // Stage 8 Stacking, Dragging & Volume API
      stackPetOn,
      unstackPet,
      triggerStackWaveHop,
      getStackChain,
      beginDrag,
      updateDrag,
      endDrag,
      cancelDrag,
      getPetBoundingBox: (sessionId) => {
        const p = pets.get(sessionId);
        return p ? getPetBoundingBox(p) : null;
      },
      getPet,
      getAllPets,
      getVisiblePets,
      getPetCount: () => pets.size,
      getActivePetIds: () => Array.from(pets.keys()),
      getStats: () => ({ ...stats }),
      getInternalCounts,
      getSnapshot,
      stagePetForVerification,
      getPortalForSession,
      dispose,
    };
  }

  // ============================================================================
  // 6. Public Module Export (Node CJS + Window Global)
  // ============================================================================

  const api = Object.freeze({
    LIFECYCLE_STAGES,
    DEFAULT_CONFIG,
    createSeededRng,
    areAffiliated,
    computeStagePriority,
    resolveWorkingPose,
    resolveRestingPose,
    createEcosystemController,
  });

  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  G.__ORCA_PRISM_LIFECYCLE__ = api;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__ORCA_PRISM_LIFECYCLE__ = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
