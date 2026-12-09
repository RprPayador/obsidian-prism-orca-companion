// Assembles idempotent, SHA-256-versioned Route B-CDP injection payload + config update + clean dispose() teardown
'use strict';

const fs = require('fs');
const path = require('path');
const { sha256Text, serializeJsonForEval, readPkgVersionSafe } = require('../utils/fs-safe.cjs');
const { sanitizeConfig } = require('../config/companion-config.cjs');

const DEFAULT_ROOT = path.resolve(__dirname, '..', '..');

const RUNTIME_SOURCE_SPECS = Object.freeze([
  ['rippleCore', ['vendor', 'ripple-core.js']],
  ['rippleWorker', ['src', 'runtime', 'ripple-worker.js']],
  ['dualMascotRig', ['vendor', 'dual-mascot-rig.js']],
  ['piHummingbirdRig', ['vendor', 'pi-hummingbird-rig.js']],
  ['faithful32', ['vendor', 'faithful-32px-originals.js']],
  ['glassCss', ['src', 'runtime', 'orca-glass.css']],
  ['lotusPondBg', ['src', 'runtime', 'orca-lotus-pond-bg.js']],
  ['bgHost', ['src', 'runtime', 'orca-bg-host.js']],
  ['modelInsignia', ['src', 'runtime', 'orca-model-insignia.js']],
  ['terrainPhysics', ['src', 'runtime', 'orca-terrain-physics.js']],
  ['lifecycleFsm', ['src', 'runtime', 'orca-lifecycle-fsm.js']],
  ['behaviorDirector', ['src', 'runtime', 'orca-behavior-director.js']],
  ['comicBubbles', ['src', 'runtime', 'orca-comic-bubbles.js']],
  ['orcaBridge', ['src', 'runtime', 'orca-orca-bridge.js']],
  ['ecosystemStage', ['src', 'runtime', 'orca-ecosystem-stage.js']],
  ['mascotDock', ['src', 'runtime', 'orca-mascot-dock.js']],
  ['settingsUi', ['src', 'runtime', 'orca-settings-ui.js']],
]);

const BUNDLE_CACHE_MAX = 16;
const bundleCache = new Map();
let bundleCacheHits = 0;
let bundleCacheMisses = 0;

function readRuntimeSources(rootDir = DEFAULT_ROOT) {
  const out = {};
  for (let i = 0; i < RUNTIME_SOURCE_SPECS.length; i += 1) {
    const [key, segs] = RUNTIME_SOURCE_SPECS[i];
    out[key] = fs.readFileSync(path.join(rootDir, ...segs), 'utf8');
  }
  return out;
}

function computeSourceStatSignature(rootDir = DEFAULT_ROOT) {
  const parts = new Array(RUNTIME_SOURCE_SPECS.length + 1);
  for (let i = 0; i < RUNTIME_SOURCE_SPECS.length; i += 1) {
    const segs = RUNTIME_SOURCE_SPECS[i][1];
    const st = fs.statSync(path.join(rootDir, ...segs));
    parts[i] = `${st.size}:${st.mtimeMs}`;
  }
  try {
    const pkgSt = fs.statSync(path.join(rootDir, 'package.json'));
    parts[RUNTIME_SOURCE_SPECS.length] = `${pkgSt.size}:${pkgSt.mtimeMs}`;
  } catch {
    parts[RUNTIME_SOURCE_SPECS.length] = 'pkg:missing';
  }
  return parts.join('|');
}

function clearBundleCache() {
  bundleCache.clear();
  bundleCacheHits = 0;
  bundleCacheMisses = 0;
}

function getBundleCacheStats() {
  return {
    hits: bundleCacheHits,
    misses: bundleCacheMisses,
    size: bundleCache.size,
  };
}

function cloneBundleRecord(bundle) {
  return {
    ...bundle,
    config: { ...bundle.config },
  };
}

function wrapBrowserGlobalEval(code) {
  // Mask any accidental CommonJS globals so verbatim UMD vendor scripts always register on window/globalThis
  return `(function(module, exports, require){\n${code}\n})(undefined, undefined, undefined);`;
}

function buildCompanionBundle(rawConfig = {}, opts = {}) {
  const rootDir = path.resolve(opts.rootDir || DEFAULT_ROOT);
  const cfg = sanitizeConfig(rawConfig);
  const cfgJson = serializeJsonForEval(cfg);
  const cacheKey = `${rootDir}\u0000${cfgJson}`;
  const useCache = !opts.noCache;

  let statSig = null;
  if (useCache) {
    try {
      statSig = computeSourceStatSignature(rootDir);
      const cached = bundleCache.get(cacheKey);
      if (cached && cached.statSig === statSig) {
        bundleCacheHits += 1;
        return cloneBundleRecord(cached.bundle);
      }
    } catch {
      statSig = null;
    }
  }

  bundleCacheMisses += 1;
  const version = readPkgVersionSafe(rootDir, '1.1.1');
  const src = readRuntimeSources(rootDir);

  const codeMaterial = [
    version,
    src.rippleCore,
    src.rippleWorker,
    src.dualMascotRig,
    src.piHummingbirdRig,
    src.faithful32,
    src.glassCss,
    src.lotusPondBg,
    src.bgHost,
    src.modelInsignia,
    src.terrainPhysics,
    src.lifecycleFsm,
    src.behaviorDirector,
    src.comicBubbles,
    src.orcaBridge,
    src.ecosystemStage,
    src.mascotDock,
    src.settingsUi,
  ].join('\n/*---BOUNDARY---*/\n');
  const contentHash = sha256Text(codeMaterial);

  const cssJson = serializeJsonForEval(src.glassCss);
  const hashJson = serializeJsonForEval(contentHash);
  const verJson = serializeJsonForEval(version);

  const source = `(function(){
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis;
  const CONTENT_HASH = ${hashJson};
  const VERSION = ${verJson};
  const INITIAL_CFG = ${cfgJson};
  const GLASS_CSS = ${cssJson};

  if (G.__orcaPrismCompanion && G.__orcaPrismCompanion.contentHash === CONTENT_HASH) {
    G.__orcaPrismCompanion.applyConfig(INITIAL_CFG);
    return G.__orcaPrismCompanion.getState();
  }
  if (G.__orcaPrismCompanion && typeof G.__orcaPrismCompanion.dispose === 'function') {
    try { G.__orcaPrismCompanion.dispose(); } catch {}
  }

  function boot() {
    if (!document || !document.body) return null;
    if (!G.__agCsRippleCore) {
      ${wrapBrowserGlobalEval(src.rippleCore)}
    }
    if (!G.__agPrismRippleWorker) {
      ${wrapBrowserGlobalEval(src.rippleWorker)}
    }
    if (!G.__agDualMascotRig) {
      ${wrapBrowserGlobalEval(src.dualMascotRig)}
    }
    if (!G.__piHummingbirdRig) {
      ${wrapBrowserGlobalEval(src.piHummingbirdRig)}
    }
    if (!G.PRISM_FAITHFUL_32PX) {
      ${wrapBrowserGlobalEval(src.faithful32)}
    }
    ${wrapBrowserGlobalEval(src.lotusPondBg)}
    ${wrapBrowserGlobalEval(src.bgHost)}
    ${wrapBrowserGlobalEval(src.modelInsignia)}
    ${wrapBrowserGlobalEval(src.terrainPhysics)}
    ${wrapBrowserGlobalEval(src.lifecycleFsm)}
    ${wrapBrowserGlobalEval(src.behaviorDirector)}
    ${wrapBrowserGlobalEval(src.comicBubbles)}
    ${wrapBrowserGlobalEval(src.orcaBridge)}
    ${wrapBrowserGlobalEval(src.ecosystemStage)}
    ${wrapBrowserGlobalEval(src.mascotDock)}
    ${wrapBrowserGlobalEval(src.settingsUi)}

    let currentCfg = { ...INITIAL_CFG };
    let bgHost = null;
    let mascotDock = null;
    let settingsUi = null;
    let disposed = false;
    let intentRev = 0;
    let ackedIntentRev = 0;
    const bootId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);

    function clearVisualDomArtifacts() {
      try { document.getElementById('orca-prism-bg-root')?.remove(); } catch {}
      try { document.getElementById('orca-prism-ecosystem-canvas')?.remove(); } catch {}
      try { document.getElementById('orca-prism-mascot-host')?.remove(); } catch {}
      try { document.getElementById('orca-prism-glass')?.remove(); } catch {}
      const html = document.documentElement;
      if (html) {
        for (const attr of ['data-orca-prism', 'data-orca-prism-theme', 'data-orca-prism-bg', 'data-orca-prism-sleep', 'data-orca-prism-wheel-freeze', 'data-orca-prism-vram-released', 'data-ag-cs-win-blur']) {
          if (html.hasAttribute(attr)) html.removeAttribute(attr);
        }
      }
    }

    function disposeVisualEffects() {
      try { mascotDock?.dispose?.(); } catch {}
      mascotDock = null;
      try { bgHost?.dispose?.(); } catch {}
      bgHost = null;
      try { G.__agPrismRippleWorker?.disposeAll?.(); } catch {}
      clearVisualDomArtifacts();
    }

    function mountVisualEffects() {
      if (disposed || currentCfg.enabled === false) return;
      if (!bgHost) {
        bgHost = G.__orcaPrismBgHost.mountOrcaBgHost({
          theme: currentCfg.theme,
          bgStyle: currentCfg.bgStyle,
          perfMode: currentCfg.perfMode,
          ambientIntensity: currentCfg.ambientIntensity,
          accentTone: currentCfg.accentTone,
          homeGlow: currentCfg.homeGlow,
          homeRipple: currentCfg.homeRipple,
          glassCssText: GLASS_CSS,
          onThemeChange: (nextResolvedTheme) => {
            mascotDock?.setTheme?.(nextResolvedTheme);
          },
        });
      }
      const resolvedTheme = bgHost.getStats().theme || currentCfg.theme;
      if (currentCfg.showMascots === false) {
        if (mascotDock) {
          try { mascotDock.dispose(); } catch {}
          mascotDock = null;
        }
      } else if (!mascotDock) {
        mascotDock = G.__orcaPrismMascotDock.mountOrcaMascotDock({
          theme: resolvedTheme,
          dockMode: currentCfg.dockMode,
          lineup: currentCfg.lineup,
          renderMode: currentCfg.renderMode,
          perfMode: currentCfg.perfMode,
          showLabels: currentCfg.showLabels,
          bgHost,
        });
      }
    }

    const controller = {
      version: VERSION,
      contentHash: CONTENT_HASH,
      get bgHost() { return bgHost; },
      get mascotDock() { return mascotDock; },
      get settingsUi() { return settingsUi; },
      get ecosystem() { return mascotDock ? mascotDock.ecosystemStage : null; },
      applyConfig(patch, opts = {}) {
        if (disposed || !patch || typeof patch !== 'object') return this.getState();
        currentCfg = { ...currentCfg, ...patch };
        if (currentCfg.enabled === false) {
          disposeVisualEffects();
        } else {
          if (!bgHost) {
            mountVisualEffects();
          } else {
            bgHost.updateConfig(currentCfg);
            const effTheme = bgHost.getStats().theme || currentCfg.theme;
            if (currentCfg.showMascots === false) {
              if (mascotDock) {
                mascotDock.dispose();
                mascotDock = null;
              }
            } else if (!mascotDock) {
              mascotDock = G.__orcaPrismMascotDock.mountOrcaMascotDock({
                theme: effTheme,
                dockMode: currentCfg.dockMode,
                lineup: currentCfg.lineup,
                renderMode: currentCfg.renderMode,
                perfMode: currentCfg.perfMode,
                showLabels: currentCfg.showLabels,
                bgHost,
              });
            } else {
              mascotDock.updateConfig({ ...currentCfg, theme: effTheme });
            }
          }
        }
        try { settingsUi?.updateConfig?.(currentCfg); } catch {}
        if (opts && opts.fromUi === true && opts.commit !== false) {
          intentRev += 1;
          G.__orcaPrismSettingsIntent = {
            bootId,
            rev: intentRev,
            pending: true,
            ackedRev: ackedIntentRev,
            config: { ...currentCfg },
            updatedAt: Date.now(),
          };
        } else if (!opts || opts.fromUi !== true) {
          if (intentRev > ackedIntentRev) ackedIntentRev = intentRev;
          if (G.__orcaPrismSettingsIntent && typeof G.__orcaPrismSettingsIntent === 'object') {
            G.__orcaPrismSettingsIntent = {
              ...G.__orcaPrismSettingsIntent,
              ackedRev: ackedIntentRev,
              pending: false,
            };
          }
        }
        return this.getState();
      },
      ackSettingsIntent(rev) {
        const n = Number(rev) || 0;
        if (n > ackedIntentRev) ackedIntentRev = n;
        if (G.__orcaPrismSettingsIntent && typeof G.__orcaPrismSettingsIntent === 'object') {
          G.__orcaPrismSettingsIntent = {
            ...G.__orcaPrismSettingsIntent,
            ackedRev: ackedIntentRev,
            pending: intentRev > ackedIntentRev,
          };
        }
        return { intentRev, ackedIntentRev };
      },
      setAgentMood(mood) {
        if (disposed || currentCfg.enabled === false) return;
        mascotDock?.setAgentMood?.(mood);
      },
      triggerTideSwell() {
        if (disposed || !bgHost) return;
        bgHost.triggerTideSwell();
      },
      triggerLiftoffBurst(nx, ny) {
        if (disposed || !bgHost) return;
        bgHost.triggerLiftoffBurst(nx, ny);
      },
      getState() {
        return {
          active: !disposed && currentCfg.enabled !== false,
          mounted: !disposed,
          standby: !disposed && currentCfg.enabled === false,
          enabled: currentCfg.enabled !== false,
          version: VERSION,
          contentHash: CONTENT_HASH,
          config: { ...currentCfg },
          intentRev,
          ackedIntentRev,
          bg: bgHost ? bgHost.getStats() : null,
          mascots: mascotDock ? mascotDock.getState() : null,
          mascotStats: mascotDock ? mascotDock.getStats() : null,
          ecosystem: mascotDock && mascotDock.ecosystemStage ? mascotDock.ecosystemStage.getMetrics() : null,
          settingsUi: settingsUi ? settingsUi.getState() : null,
        };
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        disposeVisualEffects();
        try { settingsUi?.dispose?.(); } catch {}
        settingsUi = null;
        try { delete G.__orcaPrismSettingsIntent; } catch { G.__orcaPrismSettingsIntent = undefined; }
        if (G.__orcaPrismCompanion === controller) {
          try { delete G.__orcaPrismCompanion; } catch { G.__orcaPrismCompanion = undefined; }
        }
        if (G.__ORCA_PRISM_COMPANION__ === controller) {
          try { delete G.__ORCA_PRISM_COMPANION__; } catch { G.__ORCA_PRISM_COMPANION__ = undefined; }
        }
      },
    };

    if (G.__orcaPrismSettingsUi && typeof G.__orcaPrismSettingsUi.mountOrcaSettingsUi === 'function') {
      settingsUi = G.__orcaPrismSettingsUi.mountOrcaSettingsUi({
        config: currentCfg,
        onConfigChange: (patch, meta) => {
          controller.applyConfig(patch, { fromUi: true, commit: meta?.commit !== false });
        },
      });
    }

    if (currentCfg.enabled !== false) {
      mountVisualEffects();
    } else {
      disposeVisualEffects();
    }

    G.__orcaPrismCompanion = controller;
    G.__ORCA_PRISM_COMPANION__ = controller;
    return controller.getState();
  }

  if (document.readyState === 'loading') {
    let cancelled = false;
    const onDcl = () => {
      if (cancelled) return;
      boot();
    };
    const pendingController = {
      version: VERSION,
      contentHash: CONTENT_HASH,
      queued: true,
      applyConfig(patch) {
        if (patch && typeof patch === 'object') Object.assign(INITIAL_CFG, patch);
        return this.getState();
      },
      getState() {
        return { active: false, queued: !cancelled, version: VERSION, contentHash: CONTENT_HASH };
      },
      dispose() {
        if (cancelled) return;
        cancelled = true;
        try { document.removeEventListener('DOMContentLoaded', onDcl); } catch {}
        if (G.__orcaPrismCompanion === pendingController) {
          try { delete G.__orcaPrismCompanion; } catch { G.__orcaPrismCompanion = undefined; }
        }
        if (G.__ORCA_PRISM_COMPANION__ === pendingController) {
          try { delete G.__ORCA_PRISM_COMPANION__; } catch { G.__ORCA_PRISM_COMPANION__ = undefined; }
        }
      },
    };
    G.__orcaPrismCompanion = pendingController;
    G.__ORCA_PRISM_COMPANION__ = pendingController;
    document.addEventListener('DOMContentLoaded', onDcl, { once: true });
    return pendingController.getState();
  }
  return boot();
})();`;

  const utf8Bytes = Buffer.byteLength(source, 'utf8');
  const bundle = {
    version,
    contentHash,
    bytes: utf8Bytes,
    utf8Bytes,
    config: cfg,
    source,
  };

  if (useCache && statSig) {
    if (bundleCache.has(cacheKey)) {
      bundleCache.delete(cacheKey);
    } else if (bundleCache.size >= BUNDLE_CACHE_MAX) {
      const oldestKey = bundleCache.keys().next().value;
      if (oldestKey !== undefined) bundleCache.delete(oldestKey);
    }
    bundleCache.set(cacheKey, { statSig, bundle });
  }

  return cloneBundleRecord(bundle);
}

function buildConfigApplyExpression(configPatch) {
  const json = serializeJsonForEval(configPatch || {});
  return `(() => {
    const c = typeof window !== 'undefined' ? window.__orcaPrismCompanion : null;
    if (!c || typeof c.applyConfig !== 'function') return { applied: false };
    return { applied: true, state: c.applyConfig(${json}) };
  })()`;
}

function buildTeardownExpression() {
  return `(() => {
    const G = typeof window !== 'undefined' ? window : globalThis;
    const hadController = Boolean(G.__orcaPrismCompanion);
    try { G.__orcaPrismCompanion?.dispose?.(); } catch {}
    try { G.__ORCA_PRISM_ECOSYSTEM__?.dispose?.(); } catch {}
    try { delete G.__orcaPrismCompanion; } catch { G.__orcaPrismCompanion = undefined; }
    try { delete G.__ORCA_PRISM_COMPANION__; } catch { G.__ORCA_PRISM_COMPANION__ = undefined; }
    try { delete G.__ORCA_PRISM_ECOSYSTEM__; } catch { G.__ORCA_PRISM_ECOSYSTEM__ = undefined; }
    try { delete G.__orcaPrismSettingsIntent; } catch { G.__orcaPrismSettingsIntent = undefined; }
    try { document.getElementById('orca-prism-bg-root')?.remove(); } catch {}
    try { document.getElementById('orca-prism-ecosystem-canvas')?.remove(); } catch {}
    try { document.getElementById('orca-prism-mascot-host')?.remove(); } catch {}
    try { document.getElementById('orca-prism-glass')?.remove(); } catch {}
    try { document.getElementById('orca-prism-appearance-card')?.remove(); } catch {}
    try { document.getElementById('orca-prism-statusbar-trigger')?.remove(); } catch {}
    try { document.getElementById('orca-prism-quick-popover')?.remove(); } catch {}
    try { document.getElementById('orca-prism-ui-style')?.remove(); } catch {}
    const html = document.documentElement;
    if (html) {
      for (const attr of ['data-orca-prism', 'data-orca-prism-theme', 'data-orca-prism-bg', 'data-orca-prism-sleep', 'data-orca-prism-wheel-freeze', 'data-orca-prism-vram-released', 'data-ag-cs-win-blur']) {
        if (html.hasAttribute(attr)) html.removeAttribute(attr);
      }
    }
    const remainingNodes = document.querySelectorAll('#orca-prism-bg-root, #orca-prism-mascot-host, #orca-prism-ecosystem-canvas, #orca-prism-appearance-card, #orca-prism-statusbar-trigger, #orca-prism-quick-popover, [data-orca-prism-managed]').length;
    const remainingStyles = document.querySelectorAll('#orca-prism-glass, #orca-prism-ui-style, [data-orca-prism-style]').length;
    return {
      disposed: true,
      hadController,
      remainingNodes,
      remainingStyles,
      htmlAttrCleared: Boolean(!html || !html.hasAttribute('data-orca-prism')),
    };
  })()`;
}

module.exports = {
  RUNTIME_SOURCE_SPECS,
  readRuntimeSources,
  computeSourceStatSignature,
  clearBundleCache,
  getBundleCacheStats,
  buildCompanionBundle,
  buildConfigApplyExpression,
  buildTeardownExpression,
};
