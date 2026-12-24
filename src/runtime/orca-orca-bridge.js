// Obsidian Prism Orca Companion — Verified Orca Desktop v1.4.287-v1.4.322 Live Data & Interaction Bridge
// Zero external dependencies. Dual Node (CommonJS module.exports) + Browser/Electron (window.__ORCA_PRISM_BRIDGE__).
// Event-driven subscriptions ONLY (zero per-frame DOM polling). Never calls popout-gated revealAgent.
(function (root) {
  'use strict';

  const G =
    root ||
    (typeof globalThis !== 'undefined'
      ? globalThis
      : typeof window !== 'undefined'
        ? window
        : {});

  const isFn = (v) => typeof v === 'function';
  const safeTry = (fn) => {
    try {
      return fn();
    } catch {
      return undefined;
    }
  };

  const STRUCTURED_PREFIX = 'structured-agent-session-';
  const SUBAGENT_MARKER = '\u0000subagent:';

  const SEARCH_TOOL_RE = /^(?:grep|glob|find|search|session_search)/i;
  const READ_TOOL_RE = /^(?:read|view|list|ls|cat|inspect|web_?search|fetch|read_file|view_file)/i;
  const WRITE_TOOL_RE = /^(?:edit|write|patch|replace|create|multi_edit|notebook|apply_patch|write_to_file)/i;
  const RUN_TOOL_RE = /^(?:bash|shell|exec|run|terminal|command|run_command|test|build|deploy|computer|browser)/i;
  const RESPONDING_ACTIVITY_RE = /^(?:responding|writing|typing|streaming|generating|drafting(?:\s+a\s+response)?|回复中|撰写回复)/i;
  const GENERIC_ACTIVITY_BOILERPLATE_RE =
    /^(?:thinking|working|stopping|responding|loading|processing|处理中|思考中|运行中|停止中)[….\s]*$/i;

  const AGENT_SPECIES_MAP = Object.freeze({
    codex: 'dragon',
    antigravity: 'cat',
    agy: 'cat',
    gemini: 'cat',
    'gemini-cli': 'cat',
    pi: 'pi',
    omp: 'pi',
    claude: 'clawd',
    'claude-agent-teams': 'clawd',
    openclaude: 'clawd',
    dsh: 'whale',
    dsb: 'whale',
    deepseek: 'whale',
    reasonix: 'whale',
  });

  const STORE_WATCH_KEYS = Object.freeze([
    'agentStatusByPaneKey',
    'unifiedTabsByWorktree',
    'tabsByWorktree',
    'runtimeAgentOrchestrationByPaneKey',
    'remoteAgentOrchestrationByHost',
    'agentLaunchConfigByPaneKey',
    'paneForegroundAgentByPaneKey',
    'activeView',
    'activeWorktreeId',
    'activeTabId',
    'activeGroupIdByWorktree',
    'activeTabIdByWorktree',
    'groupsByWorktree',
    'acknowledgedAgentsByPaneKey',
    'manuallyUnreadTurnsByPaneKey',
    'repos',
    'worktreesByRepo',
    'folderWorkspaces',
    'worktreeLineageById',
    'workspaceLineageByChildKey',
    'runtimePaneTitlesByTabId',
  ]);

  function cssEscape(value) {
    const str = String(value == null ? '' : value);
    if (typeof CSS !== 'undefined' && CSS && isFn(CSS.escape)) {
      return CSS.escape(str);
    }
    return str.replace(/["\\#.:[\]()>~+*=^$|,\s]/g, '\\$&');
  }

  // ============================================================================
  // 1. Exact paneKey Parser, Agent Species Mapping & Packet Filtering (R4 P2 #1)
  // ============================================================================

  function parsePaneKey(paneKey) {
    if (typeof paneKey !== 'string' || !paneKey) return null;
    const subIdx = paneKey.indexOf(SUBAGENT_MARKER);
    if (subIdx !== -1) {
      return {
        kind: 'subagent',
        parentPaneKey: paneKey.slice(0, subIdx),
        subagentId: paneKey.slice(subIdx + SUBAGENT_MARKER.length),
      };
    }
    const colon = paneKey.lastIndexOf(':');
    if (colon <= 0 || colon === paneKey.length - 1) return null;
    const tabId = paneKey.slice(0, colon);
    const leafId = paneKey.slice(colon + 1);
    if (tabId.startsWith(STRUCTURED_PREFIX)) {
      return {
        kind: 'structured',
        sessionId: tabId.slice(STRUCTURED_PREFIX.length),
        tabId,
        leafId,
      };
    }
    return {
      kind: 'terminal',
      sessionId: null,
      tabId,
      leafId,
    };
  }

  function resolveAgentSpecies(agentType, fallback = 'clawd') {
    const raw = String(agentType || '').trim().toLowerCase();
    if (!raw) return fallback;
    if (Object.prototype.hasOwnProperty.call(AGENT_SPECIES_MAP, raw)) {
      return AGENT_SPECIES_MAP[raw];
    }
    if (raw === 'dragon' || raw === 'cat' || raw === 'pi' || raw === 'clawd' || raw === 'whale') {
      return raw;
    }
    if (raw.includes('codex')) return 'dragon';
    if (raw.startsWith('antigravity') || raw === 'agy' || raw.startsWith('agy-') || raw.startsWith('agy_') || raw.startsWith('gemini')) return 'cat';
    if (raw === 'omp' || raw.startsWith('omp-') || raw.startsWith('pi-') || raw.startsWith('pi_')) return 'pi';
    if (raw.includes('claude') || raw.includes('clawd')) return 'clawd';
    if (raw.startsWith('dsh') || raw.startsWith('dsb') || raw.includes('deepseek') || raw.includes('reasonix') || raw.includes('whale')) return 'whale';
    return fallback;
  }

  // R4 P2 Fix #1 & R5 P2-2: Unconditional metadata-only & unconfirmed-ghost packet guard
  function shouldIgnoreAgentStatusPacket(payload) {
    if (!payload || typeof payload !== 'object') return true;
    if (payload.restoredUnconfirmed === true) return true;
    if (payload.rowSource === 'subagent') return true;
    if (payload.providerSessionOnly === true || payload.programStatusOnly === true) {
      return true;
    }
    return false;
  }

  function extractExplicitAgentState(payload) {
    if (typeof payload === 'string') {
      const s = payload.trim();
      return s || null;
    }
    if (shouldIgnoreAgentStatusPacket(payload)) return null;
    const rawState = payload.state ?? payload.status;
    const str = typeof rawState === 'string' ? rawState.trim() : '';
    return str || null;
  }

  // ============================================================================
  // 2. Hash-, Bundler- (Rollup v1.4.287 + Rolldown v1.4.294) & Minifier-Resilient Live Zustand Store Discovery
  // ============================================================================

  const MAX_TIER4_STORE_CANDIDATES = 16;
  const MAX_STORE_IMPORT_ATTEMPTS = 24;
  const DISALLOWED_MODULE_SCHEME_RE = /^\s*(?:data|blob|javascript|vbscript|about|chrome|chrome-extension|devtools|ws|wss|ftp):/i;

  function normalizeFilePathname(pathname) {
    let decoded;
    try {
      decoded = decodeURIComponent(String(pathname || ''));
    } catch {
      return null;
    }
    if (!decoded || decoded.includes('\0') || decoded.includes('\\')) return null;
    if (/(?:^|\/)\.\.(?:\/|$)/.test(decoded)) return null;
    // Lowercase only Windows drive letter (/C:/ -> /c:/) while preserving path case sensitivity elsewhere
    return decoded.replace(/^\/([A-Z]):\//, (_, d) => `/${d.toLowerCase()}:/`);
  }

  function parseTrustedBaseUrl(doc, win) {
    const rawBase = String(doc?.baseURI || win?.location?.href || '').trim();
    if (!rawBase) return null;
    let baseUrl;
    try {
      baseUrl = new URL(rawBase);
    } catch {
      return null;
    }
    if (baseUrl.protocol !== 'file:' && baseUrl.protocol !== 'http:' && baseUrl.protocol !== 'https:') {
      return null;
    }
    return baseUrl;
  }

  function resolveModuleHref(rawHref, doc, win) {
    if (typeof rawHref !== 'string') return null;
    const trimmed = rawHref.trim();
    if (!trimmed || DISALLOWED_MODULE_SCHEME_RE.test(trimmed)) return null;

    const baseUrl = parseTrustedBaseUrl(doc, win);
    if (!baseUrl) return null;

    let resolved;
    try {
      resolved = new URL(trimmed, baseUrl);
    } catch {
      return null;
    }

    if (baseUrl.protocol === 'file:') {
      if (resolved.protocol !== 'file:') return null;
      // Reject remote SMB/UNC file hosts or mismatched hostnames
      if (String(resolved.host || '').toLowerCase() !== String(baseUrl.host || '').toLowerCase()) return null;
      const basePath = normalizeFilePathname(baseUrl.pathname);
      const resolvedPath = normalizeFilePathname(resolved.pathname);
      if (!basePath || !resolvedPath) return null;
      const baseDir = basePath.endsWith('/') ? basePath : basePath.slice(0, basePath.lastIndexOf('/') + 1);
      if (!baseDir || !resolvedPath.startsWith(baseDir)) return null;
      return resolved.href;
    }

    // http: / https: — require exact same protocol & origin
    if (resolved.protocol !== baseUrl.protocol) return null;
    if (resolved.origin !== baseUrl.origin) return null;
    return resolved.href;
  }

  function classifyStoreChunkTier(url) {
    const s = String(url || '');
    if (!/\.m?js(?:\?|$)/i.test(s)) return 0;
    // Tier 1: Orca v1.4.287 Rollup exact store-<hash>.js (excluding decoy chunks like store-patch-*.js)
    if (/(?:^|\/)store-(?!patch-|helper-|utils-|types-)[A-Za-z0-9_-]+\.m?js(?:\?|$)/i.test(s)) return 1;
    // Tier 2: Orca v1.4.294 Rolldown core shell chunks (client-*.js holds useAppStore)
    if (/(?:^|\/)(?:client|index|App)-[A-Za-z0-9_-]+\.m?js(?:\?|$)/i.test(s)) return 2;
    // Tier 3: Other store-* chunks
    if (/(?:^|\/)store-[A-Za-z0-9_-]+\.m?js(?:\?|$)/i.test(s)) return 3;
    // Tier 4: Tightly bounded local renderer asset fallback (skip runtime-only stubs)
    if (/(?:^|\/)rolldown-runtime-/i.test(s)) return 0;
    return 4;
  }

  function findStoreCandidateUrlsInDocument(doc, win) {
    const buckets = { 1: [], 2: [], 3: [], 4: [] };
    const seen = new Set();
    const pushUrl = (rawHref) => {
      const resolved = resolveModuleHref(rawHref, doc, win);
      if (!resolved || seen.has(resolved)) return;
      const tier = classifyStoreChunkTier(resolved);
      if (!tier) return;
      if (tier === 4 && buckets[4].length >= MAX_TIER4_STORE_CANDIDATES) return;
      seen.add(resolved);
      buckets[tier].push(resolved);
    };

    if (doc) {
      const qsaNodes = safeTry(() =>
        isFn(doc.querySelectorAll)
          ? Array.from(doc.querySelectorAll('link[rel="modulepreload"], script[type="module"]'))
          : []
      ) || [];
      for (let i = 0; i < qsaNodes.length; i += 1) {
        const el = qsaNodes[i];
        const href = safeTry(() => el?.getAttribute?.('href') || el?.getAttribute?.('src')) || null;
        if (href) pushUrl(href);
      }

      // Compatibility fallback for minimal unit-test DOM stubs that implement querySelector only
      if (seen.size === 0 && isFn(doc.querySelector)) {
        const single =
          safeTry(() => doc.querySelector('link[rel="modulepreload"][href*="/store-"]')) ||
          safeTry(() => doc.querySelector('link[rel="modulepreload"][href^="assets/store-"]')) ||
          safeTry(() => doc.querySelector('link[rel="modulepreload"][href*="./assets/store-"]')) ||
          safeTry(() => doc.querySelector('link[rel="modulepreload"][href*="/client-"]')) ||
          safeTry(() => doc.querySelector('link[rel="modulepreload"][href*="./assets/client-"]')) ||
          safeTry(() => doc.querySelector('script[type="module"][src*="store-"]')) ||
          safeTry(() => doc.querySelector('script[type="module"][src*="client-"]'));
        const href = single ? safeTry(() => single.getAttribute?.('href') || single.getAttribute?.('src')) : null;
        if (href) pushUrl(href);
      }
    }

    const perf = win?.performance || (typeof performance !== 'undefined' ? performance : null);
    if (perf && isFn(perf.getEntriesByType)) {
      const entries = safeTry(() => perf.getEntriesByType('resource')) || [];
      for (let i = 0; i < entries.length; i += 1) {
        const name = String(entries[i]?.name || '');
        if (/\/assets\/[^/?#]+\.m?js(?:\?|$)/i.test(name)) {
          pushUrl(name);
        }
      }
    }

    return [...buckets[1], ...buckets[2], ...buckets[3], ...buckets[4]].slice(0, MAX_STORE_IMPORT_ATTEMPTS);
  }

  function findStoreUrlInDocument(doc, win) {
    const candidates = findStoreCandidateUrlsInDocument(doc, win);
    return candidates.length > 0 ? candidates[0] : null;
  }

  function isValidOrcaAppStore(candidate) {
    if (!candidate || !isFn(candidate.getState) || !isFn(candidate.subscribe)) return false;
    const st = safeTry(() => candidate.getState());
    return Boolean(st && st.agentStatusByPaneKey && st.unifiedTabsByWorktree);
  }

  function extractValidStoreFromModule(mod) {
    if (!mod || typeof mod !== 'object') return null;
    for (const val of Object.values(mod)) {
      const candidate =
        val && typeof val === 'object' && isFn(val.useAppStore) ? val.useAppStore : val;
      if (isValidOrcaAppStore(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  async function acquireOrcaAppStore(opts = {}) {
    const win = opts.window || (typeof window !== 'undefined' ? window : G);
    const doc = opts.document || win?.document || (typeof document !== 'undefined' ? document : null);

    if (win && isValidOrcaAppStore(win.__store)) {
      return win.__store;
    }

    const rawCandidates = opts.storeUrl
      ? [opts.storeUrl]
      : findStoreCandidateUrlsInDocument(doc, win);
    if (!rawCandidates.length) return null;

    const maxAttempts = Math.min(rawCandidates.length, MAX_STORE_IMPORT_ATTEMPTS);
    for (let i = 0; i < maxAttempts; i += 1) {
      const safeUrl = resolveModuleHref(rawCandidates[i], doc, win);
      if (!safeUrl) continue;
      let mod = null;
      try {
        if (isFn(opts.importModule)) {
          mod = await opts.importModule(safeUrl);
        } else {
          mod = await import(/* @vite-ignore */ safeUrl);
        }
      } catch {
        continue;
      }
      const hit = extractValidStoreFromModule(mod);
      if (hit) return hit;
    }
    return null;
  }

  // ============================================================================
  // 3. Bots Catalog & Worktree Lineage Ownership Resolution
  // ============================================================================

  async function fetchBotsCatalog(win) {
    const w = win || (typeof window !== 'undefined' ? window : G);
    try {
      const call = w?.api?.runtime?.call;
      if (!isFn(call)) return [];
      const res = await call({ method: 'bots.list', params: undefined });
      return res && res.ok && Array.isArray(res.result?.bots) ? res.result.bots : [];
    } catch {
      return [];
    }
  }

  function stripWorkspacePrefix(id) {
    return String(id || '').trim().replace(/^folder:/i, '');
  }

  function resolveBotOwnerForWorktree(state, worktreeId, bots) {
    if (!worktreeId || !Array.isArray(bots) || bots.length === 0) return null;
    const botByFolderId = new Map();
    const botById = new Map();
    for (let i = 0; i < bots.length; i += 1) {
      const b = bots[i];
      if (!b) continue;
      if (b.id) {
        const rawBid = String(b.id).trim();
        const normBid = normalizeBotSidebarId(rawBid);
        if (rawBid) botById.set(rawBid, b);
        if (normBid && !botById.has(normBid)) botById.set(normBid, b);
      }
      if (b.folderWorkspaceId) {
        const rawFid = String(b.folderWorkspaceId).trim();
        const strippedFid = stripWorkspacePrefix(rawFid);
        if (rawFid) botByFolderId.set(rawFid, b);
        if (strippedFid) botByFolderId.set(strippedFid, b);
      }
    }
    const rawWt = String(worktreeId).trim();
    const strippedWt = stripWorkspacePrefix(rawWt);
    if (botByFolderId.has(rawWt)) return botByFolderId.get(rawWt);
    if (botByFolderId.has(strippedWt)) return botByFolderId.get(strippedWt);

    const isReleasedBotOwner = (rec) => Boolean(rec?.botOwner && rec.botOwner.released === true);
    const matchStampedBotOwner = (rec) => {
      // Orca v1.4.304 (#61113): honor botOwner.released so workspaces released from a Bot no longer bind to it
      if (!rec?.botOwner || rec.botOwner.released) return null;
      const ownerBid = rec.botOwner.botId ? String(rec.botOwner.botId).trim() : '';
      if (!ownerBid) return null;
      return botById.get(ownerBid) || botById.get(normalizeBotSidebarId(ownerBid)) || null;
    };

    const allFolders = new Map();
    const folderList = Array.isArray(state?.folderWorkspaces) ? state.folderWorkspaces : [];
    for (const f of folderList) {
      if (!f || !f.id) continue;
      allFolders.set(f.id, f);
      const sf = stripWorkspacePrefix(f.id);
      if (sf && !allFolders.has(sf)) allFolders.set(sf, f);
    }

    const allWts = new Map();
    const byRepo = state?.worktreesByRepo || {};
    for (const list of Object.values(byRepo)) {
      if (!Array.isArray(list)) continue;
      for (let i = 0; i < list.length; i += 1) {
        const wt = list[i];
        if (wt && wt.id) {
          allWts.set(wt.id, wt);
          const sw = stripWorkspacePrefix(wt.id);
          if (sw && !allWts.has(sw)) allWts.set(sw, wt);
        }
      }
    }

    const seen = new Set();
    let cur = rawWt;
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      const curStripped = stripWorkspacePrefix(cur);
      if (curStripped) seen.add(curStripped);
      if (botByFolderId.has(cur)) return botByFolderId.get(cur);
      if (curStripped && botByFolderId.has(curStripped)) return botByFolderId.get(curStripped);
      const wtRec = allWts.get(cur) || (curStripped ? allWts.get(curStripped) : null) || null;
      const folderRec = allFolders.get(cur) || (curStripped ? allFolders.get(curStripped) : null) || null;
      // Orca v1.4.304 (#61113 bot-homes.ts): explicit botOwner.released === true stops ownership immediately
      // and MUST NOT climb parentWorktreeId / worktreeLineageById / workspaceLineageByChildKey back to the former Bot
      if (isReleasedBotOwner(wtRec) || isReleasedBotOwner(folderRec)) {
        return null;
      }
      // Orca v1.4.295: durable Worktree.botOwner / FolderWorkspace.botOwner stamp on created/handed-over workspaces
      const stampedBot = matchStampedBotOwner(wtRec) || matchStampedBotOwner(folderRec);
      if (stampedBot) return stampedBot;
      const lineageParent =
        state?.worktreeLineageById?.[cur]?.parentWorktreeId ||
        (curStripped ? state?.worktreeLineageById?.[curStripped]?.parentWorktreeId : null) ||
        state?.workspaceLineageByChildKey?.[cur]?.parentWorktreeId ||
        (curStripped ? state?.workspaceLineageByChildKey?.[curStripped]?.parentWorktreeId : null) ||
        allWts.get(cur)?.parentWorktreeId ||
        (curStripped ? allWts.get(curStripped)?.parentWorktreeId : null) ||
        null;
      cur = lineageParent;
    }
    return null;
  }

  // ============================================================================
  // 4. 4-Tier Verified Active Model ID Waterfall
  // ============================================================================

  // Stage 17: Reject generic UI placeholder labels from Orca's unloaded model selector dropdown
  const MODEL_PLACEHOLDER_RE =
    /^(?:模型|选择模型|默认模型|默认|加载中[….\s]*|model|models|select\s+model|choose\s+model|default|loading[….\s]*)$/i;

  // Orca v1.4.311+ (dsh-model-id.ts): DSH wire IDs encode `[provider, model]` JSON tuples
  // such as `["deepseek-official","deepseek-flash"]`. Unwrap to the model element cleanly.
  function parseDshModelTuple(raw) {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed.startsWith('[')) return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (
        Array.isArray(parsed) &&
        parsed.length === 2 &&
        typeof parsed[0] === 'string' &&
        typeof parsed[1] === 'string'
      ) {
        const provider = parsed[0].trim();
        const model = parsed[1].trim();
        if (provider || model) return [provider, model];
      }
    } catch {}
    return null;
  }

  // Orca v1.4.315-v1.4.317 (model-id-label.ts): strip trailing context-window bracket suffixes (`claude-opus-5-5[1m]`).
  const MODEL_WINDOW_SUFFIX_RE = /\[[^\]]*\]$/;

  function stripModelWindowSuffix(raw) {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('[')) return trimmed;
    const stripped = trimmed.replace(MODEL_WINDOW_SUFFIX_RE, '').trim();
    return stripped || trimmed;
  }

  function sanitizeResolvedModelLabel(raw) {
    if (typeof raw !== 'string') return null;
    const tuple = parseDshModelTuple(raw);
    const unwrapped = (tuple ? (tuple[1] || tuple[0]) : raw).trim();
    const txt = stripModelWindowSuffix(unwrapped);
    if (!txt || MODEL_PLACEHOLDER_RE.test(txt)) return null;
    return txt;
  }

  function readDomComposerModelLabel(doc, tabId) {
    if (!doc || !tabId || !isFn(doc.querySelector)) return null;
    const rootEl = safeTry(() =>
      doc.querySelector(`[data-structured-agent-session-overlay-tab-id="${cssEscape(tabId)}"]`)
    );
    if (!rootEl || !isFn(rootEl.querySelector)) return null;
    const lbl = safeTry(() =>
      rootEl.querySelector('[data-composer-control="model"] [data-composer-label]')
    );
    if (!lbl) return null;
    // Orca v1.4.294-v1.4.295 NativeChatSessionOptionPickerTrigger renders multi-span labels:
    // v1.4.294: <span class="truncate text-chat-foreground">{model}</span> + optional "· {agent}" + "· {effort}"
    // v1.4.295: <span data-agent-icon="..."/> + <span class="truncate text-chat-foreground">{model}</span> + optional "{effort}"
    const primarySpan = isFn(lbl.querySelector)
      ? safeTry(() => lbl.querySelector('.truncate.text-chat-foreground, span.truncate'))
      : null;
    const rawPrimary = primarySpan && primarySpan.textContent ? String(primarySpan.textContent).trim() : '';
    const rawFull = lbl.textContent ? String(lbl.textContent).trim() : '';
    const rawCandidate = rawPrimary || (rawFull.includes('·') ? rawFull.split(/\s*·\s*/)[0] : rawFull);
    const candidate = rawCandidate.replace(/\s+\(default\)$/i, '').trim();
    return sanitizeResolvedModelLabel(candidate);
  }

  async function fetchStructuredSessionModel(win, sessionId) {
    if (!sessionId) return null;
    const w = win || (typeof window !== 'undefined' ? window : G);
    const call = w?.api?.runtime?.call;
    if (!isFn(call)) return null;
    try {
      const res = await call({
        method: 'agentSession.options',
        params: { sessionId },
      });
      if (!res || !res.ok || !res.result) return null;
      const r = res.result;
      const val = r.values?.model?.value ?? r.options?.model ?? r.model ?? null;
      return typeof val === 'string' && val.trim() ? val.trim() : null;
    } catch {
      return null;
    }
  }

  function resolveModelSync({ entry, agentType, state, paneKey, sessionId, tabId, ownerBot, modelCache, doc, preferBotLaunch = false }) {
    const entryAgent = String(agentType || entry?.agentType || entry?.agent || '').trim().toLowerCase();
    const hasEntryAgent = Boolean(entryAgent && entryAgent !== 'unknown');
    // Tier 1: Live entry.model (synchronous; covers Native Chat + CLI hooks)
    const liveModel = sanitizeResolvedModelLabel(entry?.model);
    if (liveModel) return liveModel;
    // Bot launch config helper (Orca v1.4.304 #56200/#62029/#62387: guard provider switch & read launch.options.model)
    const botAgent = String(ownerBot?.agent || ownerBot?.launch?.agent || '').trim().toLowerCase();
    const botAgentMatches = !hasEntryAgent || !botAgent || botAgent === entryAgent;
    const botModel = botAgentMatches
      ? sanitizeResolvedModelLabel(ownerBot?.launch?.model || ownerBot?.launch?.options?.model)
      : null;
    if (preferBotLaunch && botModel) return botModel;
    // Tier 2: Launch config fallback before first hook/turn (Orca v1.4.304 #56200: skip stale pre-switch agent config)
    const launchRec = state?.agentLaunchConfigByPaneKey?.[paneKey];
    const launchAgent = String(launchRec?.agent || launchRec?.launchConfig?.agent || '').trim().toLowerCase();
    const launchAgentMatches = !hasEntryAgent || !launchAgent || launchAgent === entryAgent;
    const launchModel = launchAgentMatches
      ? sanitizeResolvedModelLabel(launchRec?.launchConfig?.model)
      : null;
    if (launchModel) return launchModel;
    // Tier 3 (cached): Async agentSession.options result
    if (sessionId && modelCache && modelCache.has(sessionId)) {
      const cached = sanitizeResolvedModelLabel(modelCache.get(sessionId));
      if (cached) return cached;
    }
    // Tier 3b: Bot launch model fallback
    if (botModel) return botModel;
    // Tier 4: Mounted Native Chat composer label DOM fallback
    const domLabel = readDomComposerModelLabel(doc, tabId);
    if (domLabel) return domLabel;

    return null;
  }

  // ============================================================================
  // 5. Phase & Sub-Phase Classifier (Spec Section 2.3)
  // ============================================================================

  function resolveDomTabId(conv) {
    if (!conv) return null;
    return conv.surfaceKind === 'structured'
      ? (conv.tabId || null)
      : (conv.termTabId || conv.tabId || null);
  }

  function findMountedContainerForConv(doc, conv) {
    if (!doc || !conv || !isFn(doc.querySelector)) return null;
    const tid = resolveDomTabId(conv);
    if (!tid) return null;
    if (conv.surfaceKind === 'structured') {
      return safeTry(() =>
        doc.querySelector(`[data-structured-agent-session-overlay-tab-id="${cssEscape(tid)}"]`)
      ) || null;
    }
    return safeTry(() =>
      doc.querySelector(`[data-terminal-overlay-tab-id="${cssEscape(tid)}"]`)
    ) || null;
  }

  // Orca v1.4.300 (#60760 withApprovalTitle): terminal approval-wait title signals that outrank hook state.
  // Matches upstream Gemini permission glyph (\u270b) at start, pipe, tmux prefix, or two-space prefix,
  // Pi/OMP `π !` / `Pi !` / `OMP !` (upstream hnt), Grok/Pi/OMP `- action required`,
  // and MiniMax Code `Needs approval|input|login | <session> | MCode`.
  const APPROVAL_TITLE_GEMINI_RE =
    /(?:^\s*\u270b(?:\s|$)|\|\s*\u270b(?:\s|$)|^\s*[^\s|]+:\s*\u270b(?:\s|$)|["'\s]\u270b  )/u;
  const APPROVAL_TITLE_PI_SEP_RE = /(?:^|[\s|])(?:\u03c0|Pi|OMP)[ \t]+!(?=\s|$)/u;
  const APPROVAL_TITLE_SYNTH_RE = /^\s*(?:grok|pi|omp)\s*-\s*action\s+required\s*$/i;
  const APPROVAL_TITLE_MCODE_RE = /^\s*Needs\s+(?:approval|input|login)\s+\|\s+.+\s+\|\s+MCode\s*$/;

  function hasApprovalWaitTerminalTitle(rawTitle) {
    if (typeof rawTitle !== 'string') return false;
    const title = rawTitle.trim();
    if (!title) return false;
    return (
      APPROVAL_TITLE_GEMINI_RE.test(title) ||
      APPROVAL_TITLE_PI_SEP_RE.test(title) ||
      APPROVAL_TITLE_SYNTH_RE.test(title) ||
      APPROVAL_TITLE_MCODE_RE.test(title)
    );
  }

  // Real Orca stores runtimePaneTitlesByTabId as Record<tabId, Record<paneIdOrLeafId, title>>
  // (while older/flat test shapes may pass Record<tabId, title>). Resolve strictly per pane to prevent split bleed.
  function resolveRuntimeTerminalTitle(state, tabId, termTabId, leafId) {
    const map = state?.runtimePaneTitlesByTabId;
    if (!map || typeof map !== 'object') return '';
    const raw =
      (tabId && map[tabId] !== undefined ? map[tabId] : undefined) ??
      (termTabId && map[termTabId] !== undefined ? map[termTabId] : undefined);
    if (typeof raw === 'string') return raw;
    if (!raw || typeof raw !== 'object') return '';

    if (leafId !== undefined && leafId !== null && leafId !== '') {
      const leafKey = String(leafId);
      if (typeof raw[leafKey] === 'string') return raw[leafKey];

      const layout =
        (termTabId && state?.terminalLayoutsByTabId?.[termTabId]) ||
        (tabId && state?.terminalLayoutsByTabId?.[tabId]) ||
        null;
      if (layout && typeof layout === 'object') {
        const mappedIds = [];
        if (layout.paneIdsByLeafId && layout.paneIdsByLeafId[leafKey] !== undefined) {
          mappedIds.push(layout.paneIdsByLeafId[leafKey]);
        }
        if (layout.ptyIdsByLeafId && layout.ptyIdsByLeafId[leafKey] !== undefined) {
          mappedIds.push(layout.ptyIdsByLeafId[leafKey]);
        }
        if (layout.numericIdByLeafId && layout.numericIdByLeafId[leafKey] !== undefined) {
          mappedIds.push(layout.numericIdByLeafId[leafKey]);
        }
        if (layout.root && typeof layout.root === 'object') {
          const stack = [layout.root];
          let guard = 0;
          while (stack.length > 0 && guard < 128) {
            guard += 1;
            const node = stack.pop();
            if (!node || typeof node !== 'object') continue;
            if (node.id === leafKey || node.leafId === leafKey) {
              if (node.paneId !== undefined) mappedIds.push(node.paneId);
              if (node.numericId !== undefined) mappedIds.push(node.numericId);
              if (node.ptyId !== undefined) mappedIds.push(node.ptyId);
              break;
            }
            if (node.first) stack.push(node.first);
            if (node.second) stack.push(node.second);
            if (Array.isArray(node.children)) {
              for (let i = 0; i < node.children.length; i += 1) stack.push(node.children[i]);
            }
          }
        }
        for (let i = 0; i < mappedIds.length; i += 1) {
          const mappedKey = String(mappedIds[i]);
          if (typeof raw[mappedKey] === 'string') return raw[mappedKey];
        }
      }
    }

    // Single-pane terminal tab fallback only (strictly avoids cross-pane bleed in multi-pane splits)
    const keys = Object.keys(raw);
    if (keys.length === 1 && typeof raw[keys[0]] === 'string') {
      return raw[keys[0]];
    }
    return '';
  }

  function classifyWorkPhase(entry, mountedContainerEl = null, opts = null) {
    if (!entry) return { phase: 'idle', subPhase: 'idle', error: null };

    const state = entry.state;
    const outcome = entry.mainAgent?.outcome || null;
    const failure = entry.mainAgent?.failure || null;
    const prog = entry.programStatus || null;
    const allowApprovalTitle =
      opts?.allowApprovalTitle !== false && opts?.surfaceKind !== 'structured';
    const resolvedTerminalTitle = allowApprovalTitle
      ? typeof entry.terminalTitle === 'string' && entry.terminalTitle.trim()
        ? entry.terminalTitle
        : typeof opts?.terminalTitle === 'string'
        ? opts.terminalTitle
        : ''
      : '';
    const titleNeedsApproval =
      allowApprovalTitle &&
      entry.sessionBoundary !== true &&
      hasApprovalWaitTerminalTitle(resolvedTerminalTitle);

    // 1. Attention — Error / Failure / Interruption (highest priority)
    const domHasError = Boolean(
      mountedContainerEl &&
      isFn(mountedContainerEl.querySelector) &&
      safeTry(() =>
        mountedContainerEl.querySelector(
          '[data-chat-open-failure-card], [data-antigravity-auth-recovery], [data-bot-server-outage], [data-agent-launch-pane-notice]'
        )
      )
    );
    if (outcome === 'failure' || outcome === 'interruption' || Boolean(failure) || domHasError) {
      return {
        phase: 'attention',
        subPhase: 'error',
        error: failure?.message || failure?.error || outcome || 'error',
      };
    }

    // 2. Attention — Needs Approval / Question / Auth / Blocked / Waiting
    const domNeedsApproval = Boolean(
      mountedContainerEl &&
      isFn(mountedContainerEl.querySelector) &&
      safeTry(() => mountedContainerEl.querySelector('[data-native-chat-approval-card="true"]'))
    );
    const domNeedsQuestion = Boolean(
      mountedContainerEl &&
      isFn(mountedContainerEl.querySelector) &&
      safeTry(() => mountedContainerEl.querySelector('[data-native-chat-question-card]'))
    );
    const progBlocked = prog?.state === 'blocked';
    if (
      state === 'blocked' ||
      state === 'waiting' ||
      entry.interactivePrompt != null ||
      progBlocked ||
      domNeedsApproval ||
      domNeedsQuestion ||
      titleNeedsApproval
    ) {
      const kind =
        domNeedsQuestion || prog?.kind === 'question'
          ? 'question'
          : domNeedsApproval || prog?.kind === 'permission' || titleNeedsApproval
          ? 'approval'
          : prog?.kind === 'auth'
          ? 'auth'
          : 'waiting';
      return {
        phase: 'attention',
        subPhase: kind,
        error: null,
        attentionMessage: prog?.message || null,
      };
    }

    // 3. Working — Differentiate reading / writing / running / thinking / monitoring
    const nativeRoot =
      mountedContainerEl && isFn(mountedContainerEl.querySelector)
        ? safeTry(() => mountedContainerEl.querySelector('[data-native-chat-root="true"]'))
        : null;
    const domWorking = Boolean(
      nativeRoot && isFn(nativeRoot.getAttribute) && nativeRoot.getAttribute('data-native-chat-working') === 'true'
    );
    if (state === 'working' || domWorking) {
      if (entry.workingMode === 'monitoring') {
        return { phase: 'working', subPhase: 'monitoring', error: null };
      }
      const tool = String(entry.toolName || '').trim();
      let subPhase = WRITE_TOOL_RE.test(tool)
        ? 'writing'
        : RUN_TOOL_RE.test(tool)
        ? 'running'
        : SEARCH_TOOL_RE.test(tool)
        ? 'searching'
        : READ_TOOL_RE.test(tool)
        ? 'reading'
        : entry.commandOnly === true
        ? 'compacting'
        : 'thinking';
      if (!tool && subPhase === 'thinking') {
        const domAct =
          mountedContainerEl && isFn(mountedContainerEl.querySelector)
            ? String(
                safeTry(() => mountedContainerEl.querySelector('[data-native-chat-turn-activity="true"] > span')?.textContent) ||
                  safeTry(() => mountedContainerEl.querySelector('[data-native-chat-turn-activity="true"] span')?.textContent) ||
                  safeTry(() => mountedContainerEl.querySelector('[data-native-chat-turn-activity="true"]')?.textContent) ||
                  ''
              ).trim()
            : '';
        if (entry.workingSubState === 'responding' || RESPONDING_ACTIVITY_RE.test(domAct)) {
          subPhase = 'responding';
        }
      }
      return {
        phase: 'working',
        subPhase,
        ...(entry.commandOnly === true ? { commandOnly: true } : {}),
        toolName: tool || null,
        progress: typeof prog?.progress === 'number' ? prog.progress : null,
        error: null,
      };
    }

    // 4. Completed (exclude sessionBoundary!)
    if (state === 'done') {
      if (entry.sessionBoundary === true) {
        return { phase: 'idle', subPhase: 'session_boundary', error: null };
      }
      if (entry.interrupted === true || outcome === 'cancellation' || outcome === 'superseded') {
        return {
          phase: 'completed',
          subPhase: 'interrupted',
          turnKey: entry.turnCompletedAt || entry.stateStartedAt || entry.updatedAt || 0,
          error: null,
        };
      }
      return {
        phase: 'completed',
        subPhase: 'success',
        turnKey: entry.turnCompletedAt || entry.stateStartedAt || entry.updatedAt || 0,
        error: null,
      };
    }

    return { phase: 'idle', subPhase: 'idle', error: null };
  }

  // ============================================================================
  // 5B. Live Concrete Operation Detail, 6-Tier Task Summary & UI Highlight Anchors
  // Verified against Orca Desktop v1.4.287 (orca-v2-rich-hover-contract-spec.md)
  // ============================================================================

  const TOOL_KIND_EXACT = Object.freeze({
    // Reading / Inspecting
    read: 'reading', read_file: 'reading', read_many_files: 'reading',
    view: 'reading', view_file: 'reading', view_image: 'reading', list_dir: 'reading',
    // Writing / Editing
    write: 'writing', write_file: 'writing', write_to_file: 'writing',
    create: 'writing', edit: 'writing', edit_file: 'writing',
    multiedit: 'writing', notebookedit: 'writing', replace: 'writing',
    search_replace: 'writing', replace_file_content: 'writing',
    multi_replace_file_content: 'writing', apply_patch: 'writing', patch: 'writing',
    // Running commands / code
    bash: 'running', execute: 'running', execute_code: 'running',
    run_shell_command: 'running', run_command: 'running', exec_command: 'running',
    shell_command: 'running', run_terminal_cmd: 'running', run_terminal_command: 'running',
    terminal: 'running', shell: 'running', manage_task: 'running', schedule: 'running',
    // Searching code / files
    glob: 'searching', grep: 'searching', grep_search: 'searching',
    search_file_content: 'searching', search_files: 'searching',
    find_by_name: 'searching', session_search: 'searching',
    // Web / Browser
    webfetch: 'browsing', web_fetch: 'browsing', fetchurl: 'browsing',
    fetch_content: 'browsing', read_url_content: 'browsing',
    websearch: 'browsing', web_search: 'browsing', google_web_search: 'browsing',
    search_web: 'browsing', browser_navigate: 'browsing', browser_click: 'browsing',
    browser_type: 'browsing', open_page: 'browsing',
    // Planning (incl. Orca v1.4.299 #58809 Antigravity update_steps & ACP plan task updates)
    enterplanmode: 'planning', exitplanmode: 'planning',
    update_steps: 'planning', update_plan: 'planning', todowrite: 'planning',
    // Subagent delegation
    spawn_subagent: 'subagent', delegate_task: 'subagent',
    invoke_subagent: 'subagent', agent: 'subagent', task: 'subagent',
    // Interactive ask / approval
    askuser: 'question', ask_user: 'question', askuserquestion: 'question',
    ask_user_question: 'question', ask_question: 'question',
    request_user_input: 'question', ask: 'question',
    ask_permission: 'approval',
  });

  const ACTION_LABEL_CN = Object.freeze({
    thinking: '深度思考',
    responding: '撰写回复',
    reading: '阅读文件',
    writing: '修改文件',
    running: '执行命令',
    searching: '搜索代码',
    browsing: '网页检索',
    planning: '规划方案',
    subagent: '子代理协作',
    compacting: '压缩上下文',
    approval: '待审批',
    question: '等待回答',
    auth: '需要授权',
    error: '报错异常',
    monitoring: '后台监测',
    completed: '已完成',
    idle: '空闲待命',
  });

  const KNOWN_SLASH_COMMANDS = new Set([
    '/plan', '/compact', '/learn', '/goal', '/browser', '/team', '/teamwork',
    '/debug', '/review', '/swarm', '/boost', '/grill-me', '/schedule',
    '/orchestration', '/autopilot', '/visualize', '/split-to-prs',
  ]);

  // R7 P1-2 + R17 P1-1/P2-1: Exact mirrored 10-rule SECRET_RULES shared with orca-comic-bubbles.js
  // Explicit replacers prevent numeric match offsets ("11***") and redact ALL secrets & bare emails BEFORE truncation
  const SECRET_RULES = [
    {
      re: /(\bhttps?:\/\/[^/\s:@]+:)[^@\s/]+(@)/gi,
      replacer: (_m, p1, p2) => `${p1}***${p2}`,
    },
    {
      re: /\b([A-Za-z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PASSCODE|AUTH_HEADER|COOKIE)[A-Za-z0-9_]*["']?\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|`[^`\r\n]*`|\S+)/gi,
      replacer: (_m, prefix) => `${typeof prefix === 'string' ? prefix : ''}***`,
    },
    {
      re: /\b(Bearer\s+)[A-Za-z0-9._\-]{8,}\b/gi,
      replacer: (_m, prefix) => `${typeof prefix === 'string' ? prefix : ''}***`,
    },
    {
      re: /([?&](?:token|key|api_?key|secret|auth|password|passwd|passcode|sig|access_token)=)[^&\s]+/gi,
      replacer: (_m, prefix) => `${typeof prefix === 'string' ? prefix : ''}***`,
    },
    {
      re: /\b(?:(?:sk|pk)[_\-]|gh[pous]_|glpat-|xox[baprs]-|AIza|AKIA)[A-Za-z0-9_\-]{8,}\b/g,
      replacer: () => '***',
    },
    {
      re: /\b(?:sk-|pk-|ghp_|gho_|ghu_|ghs_|glpat-|xox[baprs]-)[A-Za-z0-9_\-]{4,}\b/g,
      replacer: () => '***',
    },
    {
      // Natural-language English credential disclosures (single token or quoted multi-word passphrase)
      re: /\b(password|passwd|pwd|passcode|secret|api[_\s-]?key|access[_\s-]?token|auth[_\s-]?token)\s+(?:(?:(?:given|provided)\s+(?:is|was|are)|is|was|are|given|set\s+to|equals)(?:\s*[:=：])?\s+|[:=：]\s*)(?:"[^"\r\n]{3,}"|'[^'\r\n]{3,}'|`[^`\r\n]{3,}`|“[^”\r\n]{3,}”|[`'"“”]?[^\s,.;:()[\]{}`'"“”]{3,}[`'"“”]?)/gi,
      replacer: (_m, label) => `${typeof label === 'string' ? label : 'secret'} ***`,
    },
    {
      // Directly quoted English credentials (single token or quoted multi-word passphrase)
      re: /\b(password|passwd|pwd|passcode|secret|api[_\s-]?key|access[_\s-]?token|auth[_\s-]?token)\s+(?:"[^"\r\n]{3,}"|'[^'\r\n]{3,}'|`[^`\r\n]{3,}`|“[^”\r\n]{3,}”)/gi,
      replacer: (_m, label) => `${typeof label === 'string' ? label : 'secret'} ***`,
    },
    {
      // Natural-language Chinese credential disclosures (quoted multi-word passphrase or unquoted token)
      re: /(密码|口令|密钥|令牌|秘钥)\s*(?:均为|都是|均是|设为|为|是|:|：)\s*(?:"[^"\r\n]{3,}"|'[^'\r\n]{3,}'|`[^`\r\n]{3,}`|“[^”\r\n]{3,}”|[`'"“”]?[^\s,.;:，。；、()（）[\]{}`'"“”]{3,}[`'"“”]?)/g,
      replacer: (_m, label) => `${typeof label === 'string' ? label : '密码'} ***`,
    },
    {
      // Bare email addresses (after URL basic-auth rule so https://user:***@host stays intact)
      re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      replacer: () => '***@***',
    },
  ];

  const PRE_MD_BACKTICK_CRED_RE =
    /\b(password|passwd|pwd|passcode|secret|api[_\s-]?key|access[_\s-]?token|auth[_\s-]?token)\s+(?:(?:(?:given|provided)\s+(?:is|was|are)|is|was|are|given|set\s+to|equals)(?:\s*[:=：])?\s+|[:=：]\s*)?`([^`\r\n]{3,})`/gi;
  const PRE_MD_BACKTICK_CRED_ZH_RE =
    /(密码|口令|密钥|令牌|秘钥)\s*(?:均为|都是|均是|设为|为|是|:|：)\s*`([^`\r\n]{3,})`/g;
  const PRE_MD_BACKTICK_KV_RE =
    /\b([A-Za-z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PASSCODE|AUTH_HEADER|COOKIE)[A-Za-z0-9_]*\s*[:=]\s*)`([^`\r\n]+)`/gi;
  const REDACT_TOKEN_SENTINEL = '\u0000ORCA_REDACT3\u0000';

  function applySecretRules(raw) {
    let text = String(raw || '');
    for (let i = 0; i < SECRET_RULES.length; i += 1) {
      const rule = SECRET_RULES[i];
      rule.re.lastIndex = 0;
      text = text.replace(rule.re, rule.replacer);
    }
    return text;
  }

  function sanitizeTargetText(raw, maxChars = 44) {
    if (typeof raw !== 'string') return '';
    let text = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (!text) return '';
    text = applySecretRules(text);
    if (text.length <= maxChars) return text;
    let cut = text.slice(0, maxChars - 1);
    const last = cut.charCodeAt(cut.length - 1);
    if (last >= 0xd800 && last <= 0xdbff) cut = cut.slice(0, -1);
    return `${cut.trimEnd()}…`;
  }

  function isWideCharCode(code) {
    return (
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0x9fff) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe10 && code <= 0xfe6f) ||
      (code >= 0xff01 && code <= 0xff60) ||
      code >= 0x20000
    );
  }

  function measureDisplayCols(str) {
    let cols = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i += 1) {
      const code = s.codePointAt(i);
      if (code > 0xffff) i += 1;
      cols += isWideCharCode(code) ? 2 : 1;
    }
    return cols;
  }

  function stripUnmatchedEdgeQuotes(str) {
    let s = String(str || '').trim();
    const pairs = [['"', '"'], ["'", "'"], ['`', '`'], ['“', '”'], ['‘', '’']];
    for (let p = 0; p < pairs.length; p += 1) {
      const [openQ, closeQ] = pairs[p];
      if (openQ === closeQ) {
        if (openQ === "'" && /\w'\w/.test(s)) continue;
        const count = s.split(openQ).length - 1;
        if (count % 2 === 1) {
          if (s.endsWith(openQ)) s = s.slice(0, -1).trimEnd();
          else if (s.startsWith(openQ)) s = s.slice(1).trimStart();
        }
      } else {
        const opens = s.split(openQ).length - 1;
        const closes = s.split(closeQ).length - 1;
        if (opens > closes && s.endsWith(openQ)) s = s.slice(0, -1).trimEnd();
        if (closes > opens && s.startsWith(closeQ)) s = s.slice(1).trimStart();
      }
    }
    return s.replace(/[,，、:：;；\-\s]+$/, '').trimEnd();
  }

  function fitTurnTaskText(raw, maxCols = 54, maxChars = 56) {
    const s = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    if (s.length <= maxChars && measureDisplayCols(s) <= maxCols) {
      return s;
    }
    const targetCols = Math.max(8, maxCols - 1);
    const targetChars = Math.max(8, maxChars - 1);
    let out = '';
    let cols = 0;
    let cutIdx = 0;
    for (let i = 0; i < s.length; i += 1) {
      const code = s.codePointAt(i);
      const ch = code > 0xffff ? s.slice(i, i + 2) : s[i];
      const w = isWideCharCode(code) ? 2 : 1;
      if (out.length + ch.length > targetChars || cols + w > targetCols) break;
      out += ch;
      cols += w;
      cutIdx = i + ch.length;
      if (code > 0xffff) i += 1;
    }
    // Preserve clean Latin word boundaries (avoid mid-word slicing like "bili…")
    if (cutIdx < s.length && /[A-Za-z0-9]/.test(s[cutIdx]) && /[A-Za-z0-9]$/.test(out)) {
      const lastSpace = out.lastIndexOf(' ');
      if (lastSpace >= Math.max(6, Math.floor(out.length * 0.45))) {
        out = out.slice(0, lastSpace);
      }
    }
    const cleaned = stripUnmatchedEdgeQuotes(out);
    const finalOut = cleaned || out.trimEnd();
    return `${finalOut}…`;
  }

  const TURN_TASK_BOILERPLATE_RE =
    /^(?:ok(?:ay)?|alright|yes|no|sure|thanks|thank you|got it|thinking|processing|waiting|continue|go ahead|好的?|收到|嗯+|谢谢|继续|思考中|处理中|分析中|等待中)[.!?。！？…~]*$/i;
  const TURN_TASK_TRIVIAL_SUBJECT_RE = /^(?:re:\s*)?(?:question|status|update|reply|ack|hi|hello|ping)$/i;
  const TURN_TASK_ZH_OPENERS_RE =
    /^(?:(?:早安|早上好|下午好|晚上好|你好|您好|哈喽|嗨|请问|麻烦你|麻烦|请帮我|帮我|请先|请|现在|先|那么|嗯+|好吧|好的)[！!，,。.\s]*)+/;
  const TURN_TASK_EN_OPENERS_RE =
    /^(?:(?:hi|hello|hey|good morning|please|can you|could you|would you|help me(?:\s+to)?|i need you to|now)\b[,!:\s]+)+/i;
  const ABS_PATH_IN_PROSE_RE =
    /(?:[A-Za-z]:\\|\/(?:Users|home|var|tmp|opt|etc)\/)[^\s"'`<>()[\]{}，。！？；：]+/g;

  function stripMarkdownForTurnTask(line) {
    return String(line || '')
      .replace(/\*\*\*/g, REDACT_TOKEN_SENTINEL)
      .replace(/```[^\s]*/g, ' ')
      .replace(/!\[([^\]]*)\]\((?:[^)]+)\)/g, (_m, alt) => alt || '')
      .replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, (_m, label) => label || '')
      .replace(/^\s{0,3}#{1,6}\s+/, '')
      .replace(/^\s*>\s?/, '')
      .replace(/^\s*(?:[-*+•]|\d+[.)])\s+/, '')
      .replace(/\*\*([^*]+)\*\*/g, (_m, inner) => inner)
      .replace(/__([^_]+)__/g, (_m, inner) => inner)
      .replace(/\*([^*\n]+)\*/g, (_m, inner) => inner)
      .replace(/(^|[\s(])_([^_\s][^_\n]*?)_(?=[\s).,!?:;]|$)/g, (_m, p1, inner) => `${p1}${inner}`)
      .replace(/\*\*/g, '')
      .replace(/`+/g, '')
      .replace(/\u0000ORCA_REDACT3\u0000/g, '***')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function summarizeTurnTask(rawText, opts = {}) {
    if (typeof rawText !== 'string') return '';
    const maxCols = Number(opts?.maxCols) || 54;
    const maxChars = Number(opts?.maxChars) || 56;
    let s = rawText.replace(/\r\n?/g, '\n').trim();
    if (!s) return '';

    // 1. Strip system/context envelope blocks & extract <USER_REQUEST> inner text if present
    s = s
      .replace(/<\s*(?:CONTEXT_SUMMARY|SYSTEM_MESSAGE|ADDITIONAL_METADATA)\b[^>]*>[\s\S]*?<\/\s*(?:CONTEXT_SUMMARY|SYSTEM_MESSAGE|ADDITIONAL_METADATA)\s*>/gi, '\n')
      .trim();
    const userReqMatch = /<\s*USER_REQUEST\b[^>]*>([\s\S]*?)<\/\s*USER_REQUEST\s*>/i.exec(s);
    if (userReqMatch && userReqMatch[1] && userReqMatch[1].trim()) {
      s = userReqMatch[1].trim();
    } else {
      s = s.replace(/<\/?\s*USER_REQUEST\b[^>]*>/gi, '\n').trim();
    }

    if (s.startsWith('Orca: you were just created.')) return '首次初始化设置';

    // Handle Orca workspace handoff envelope
    if (s.startsWith('[Orca: your owner just handed you the workspace ')) {
      const goalIdx = s.indexOf("Your owner's words:");
      if (goalIdx !== -1) {
        s = s.slice(goalIdx + "Your owner's words:".length).trim();
      } else {
        const end = s.indexOf(' (id:');
        const ws = s.slice(
          '[Orca: your owner just handed you the workspace '.length,
          end === -1 ? undefined : end
        );
        return fitTurnTaskText(applySecretRules(`接管 ${ws}`), maxCols, maxChars);
      }
    }

    // Handle Orca dispatched worker preamble ("=== TASK ===" or truncated preamble with no task marker)
    const taskMarker = s.indexOf('=== TASK ===');
    if (taskMarker !== -1) {
      s = s.slice(taskMarker + '=== TASK ==='.length).trim();
    } else if (
      s.startsWith('Please carry out this task from my Orca coordinator') ||
      s.startsWith('<pasted_content') ||
      s.startsWith('You are working inside Orca, a multi-agent IDE.')
    ) {
      return '';
    } else {
      // Handle Agent mail / orchestration Subject header when present
      const isMailEnvelope =
        /^\s*(?:[\u2500\-]{3,}\s*From:|\[Agent mail\b|Subject:)/im.test(s);
      if (isMailEnvelope) {
        const subjMatch = /^\s*Subject:\s*([^\r\n]+)/im.exec(s);
        const subjRaw = subjMatch ? subjMatch[1].trim() : '';
        if (subjRaw && !TURN_TASK_TRIVIAL_SUBJECT_RE.test(subjRaw)) {
          s = subjRaw;
        } else {
          s = s.replace(/^\s*Subject:\s*[^\r\n]*$/gim, '');
        }
      }
    }

    // Strip Orca bracket notes, image tags, pasted_content tags, reply footers, code fences & dividers
    s = s
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/\[Orca:[^\]]*\]/gi, ' ')
      .replace(/\[Agent mail[^\]]*\]/gi, ' ')
      .replace(/\[Payload:[^\]]*\]/gi, ' ')
      .replace(/\[Reply:[^\]]*\]/gi, ' ')
      .replace(/\[Image\s*#\d+\]/gi, ' ')
      .replace(/<\/?pasted_content[^>]*>/gi, ' ')
      .replace(/^\s*[\u2500\u2501\-=]{4,}.*$/gm, ' ')
      .trim();
    if (!s) return '';

    // 2. Pre-redact backtick-wrapped credentials BEFORE stripping Markdown backticks
    PRE_MD_BACKTICK_KV_RE.lastIndex = 0;
    PRE_MD_BACKTICK_CRED_RE.lastIndex = 0;
    PRE_MD_BACKTICK_CRED_ZH_RE.lastIndex = 0;
    s = s
      .replace(PRE_MD_BACKTICK_KV_RE, (_m, prefix) => `${typeof prefix === 'string' ? prefix : ''}***`)
      .replace(PRE_MD_BACKTICK_CRED_RE, (_m, label) => `${typeof label === 'string' ? label : 'secret'} ***`)
      .replace(PRE_MD_BACKTICK_CRED_ZH_RE, (_m, label) => `${typeof label === 'string' ? label : '密码'} ***`);

    // 3. Strip Markdown formatting per line (protecting literal ***) & run FULL 10-rule SECRET_RULES BEFORE any slicing!
    const rawLines = s.split(/\n+/);
    const cleanLines = [];
    for (let i = 0; i < rawLines.length; i += 1) {
      let line = stripMarkdownForTurnTask(rawLines[i]);
      if (!line) continue;
      line = applySecretRules(line);
      if (!line || TURN_TASK_BOILERPLATE_RE.test(line)) continue;
      if (/^[{}\[\]<>.,;:!?`~"'()（）\s\-_=+*/\\|]+$/.test(line)) continue;
      if (GENERIC_TITLE_RE.test(line) || UUID_ONLY_RE.test(line)) continue;
      cleanLines.push(line);
    }
    if (cleanLines.length === 0) return '';

    let chosen = cleanLines[0];
    if (measureDisplayCols(chosen) < 10 && cleanLines.length > 1) {
      chosen = `${chosen} ${cleanLines[1]}`.replace(/\s+/g, ' ').trim();
    }

    // Condense verbose absolute file paths to basename when surrounded by prose
    const withoutPaths = chosen.replace(ABS_PATH_IN_PROSE_RE, '').replace(/\s+/g, ' ').trim();
    if (withoutPaths.length >= 6) {
      chosen = chosen.replace(ABS_PATH_IN_PROSE_RE, (m) => {
        const parts = m.replace(/\\/g, '/').split('/').filter(Boolean);
        return parts.length > 0 ? parts[parts.length - 1] : m;
      });
    }

    // Strip leading slash commands & "Task:" / "Track X:" labels when substantive text follows
    chosen = chosen
      .replace(/^(?:Task|Track\s+[A-Z0-9]+(?:\s*\([^)]*\))?)\s*[:：]\s*/i, '')
      .replace(/^\/[a-z][a-z0-9-]{1,24}\s+/i, '')
      .replace(/\s+/g, ' ')
      .trim();

    // Strip trivial conversational openers ONLY when substantive content remains
    const strippedZh = chosen.replace(TURN_TASK_ZH_OPENERS_RE, '').trim();
    if (strippedZh && strippedZh.replace(/[\s,，。！？!?]/g, '').length >= 4) {
      chosen = strippedZh;
    }
    const strippedEn = chosen.replace(TURN_TASK_EN_OPENERS_RE, '').trim();
    if (strippedEn && strippedEn.replace(/[\s,.;:!?]/g, '').length >= 6) {
      chosen = strippedEn;
    }

    if (!chosen || TURN_TASK_BOILERPLATE_RE.test(chosen) || GENERIC_TITLE_RE.test(chosen)) return '';

    // If multi-sentence and exceeds budget, prefer stopping at the first substantive sentence boundary
    if (measureDisplayCols(chosen) > maxCols || chosen.length > maxChars) {
      const firstSentMatch = /^(.+?)(?:[。！？；]+|[!?]+(?=\s|$)|\.(?=\s|$))/.exec(chosen);
      if (firstSentMatch && firstSentMatch[1]) {
        const firstSent = firstSentMatch[1].trim();
        if (measureDisplayCols(firstSent) >= 10 && measureDisplayCols(firstSent) <= maxCols) {
          chosen = firstSent;
        }
      }
    }

    // Belt-and-suspenders final secret pass + crisp word-boundary fit
    chosen = applySecretRules(chosen);
    return fitTurnTaskText(chosen, maxCols, maxChars);
  }

  function shortenPathTarget(raw, maxChars = 44) {
    if (typeof raw !== 'string') return '';
    const cleaned = raw.trim().replace(/^["']|["']$/g, '').replace(/\\/g, '/');
    if (!cleaned) return '';
    const norm = cleaned
      .replace(/^[A-Za-z]:\/Users\/[^/]+\//i, '~/')
      .replace(/^\/(?:Users|home)\/[^/]+\//i, '~/');
    if (norm.length <= maxChars) return sanitizeTargetText(norm, maxChars);
    const parts = norm.split('/').filter(Boolean);
    if (parts.length >= 3) {
      const tail3 = parts.slice(-3).join('/');
      if (tail3.length <= maxChars) return sanitizeTargetText(tail3, maxChars);
      const tail2 = parts.slice(-2).join('/');
      if (tail2.length <= maxChars) return sanitizeTargetText(tail2, maxChars);
    }
    return sanitizeTargetText(parts[parts.length - 1] || norm, maxChars);
  }

  function shortenUrlTarget(raw, maxChars = 44) {
    if (typeof raw !== 'string') return '';
    const s = raw.trim();
    try {
      const u = new URL(s);
      const short = `${u.hostname}${u.pathname === '/' ? '' : u.pathname}`;
      return sanitizeTargetText(short, maxChars);
    } catch {
      return sanitizeTargetText(s, maxChars);
    }
  }

  function parseInteractivePromptDetail(rawPrompt) {
    if (typeof rawPrompt !== 'string' || !rawPrompt.trim()) return null;
    let obj = null;
    try {
      obj = JSON.parse(rawPrompt);
    } catch {
      return { kind: 'question', target: sanitizeTargetText(rawPrompt, 44) };
    }
    if (!obj || typeof obj !== 'object') return null;

    if (obj.planReview && typeof obj.planReview === 'object') {
      return { kind: 'approval', target: '审核执行计划', slashCommand: '/plan' };
    }
    if (obj.folderTrust && typeof obj.folderTrust === 'object') {
      return { kind: 'approval', target: '信任当前工作目录' };
    }
    if (obj.approval && typeof obj.approval === 'object') {
      const tool = typeof obj.approval.tool === 'string' ? obj.approval.tool : '';
      const sum = typeof obj.approval.summary === 'string' ? obj.approval.summary : '';
      const detail = sum ? `允许 ${tool}: ${sum}` : tool ? `允许 ${tool}` : '需要确认执行';
      return { kind: 'approval', target: sanitizeTargetText(detail, 44) };
    }
    if (obj.startupMenu && typeof obj.startupMenu === 'object') {
      const desc = typeof obj.startupMenu.description === 'string' ? obj.startupMenu.description : '终端菜单等待选择';
      return { kind: 'question', target: sanitizeTargetText(desc, 44) };
    }
    if (Array.isArray(obj.questions) && obj.questions.length > 0) {
      const q0 = obj.questions[0];
      const qText = q0?.question || q0?.header || q0?.prompt || '';
      return { kind: 'question', target: sanitizeTargetText(String(qText), 44) };
    }
    const directQ = obj.question || obj.prompt || obj.message || obj.description || obj.summary;
    if (typeof directQ === 'string' && directQ.trim()) {
      return { kind: 'question', target: sanitizeTargetText(directQ, 44) };
    }
    return null;
  }

  function classifyToolName(rawToolName) {
    const raw = String(rawToolName || '').trim();
    if (!raw) return null;
    const lower = raw.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(TOOL_KIND_EXACT, lower)) {
      return TOOL_KIND_EXACT[lower];
    }
    const mcpMatch = /^mcp__([^_]+(?:_[^_]+)*)__(.+)$/i.exec(raw);
    const core = mcpMatch ? mcpMatch[2].toLowerCase() : lower;
    if (Object.prototype.hasOwnProperty.call(TOOL_KIND_EXACT, core)) {
      return TOOL_KIND_EXACT[core];
    }
    if (/^(?:browser_|web_|search_web|fetch|open_url|navigate)/.test(core)) return 'browsing';
    if (/^(?:read|view|list|cat|inspect|get_|show_)/.test(core)) return 'reading';
    if (/^(?:write|edit|patch|replace|create|update|delete|save|apply)/.test(core)) return 'writing';
    if (/^(?:grep|glob|find|search|query)/.test(core)) return 'searching';
    if (/^(?:bash|shell|exec|run|cmd|terminal|test|build)|shell$/.test(core)) return 'running';
    if (/plan/.test(core)) return 'planning';
    if (/compact/.test(core)) return 'compacting';
    if (/subagent|delegate|swarm|worker/.test(core)) return 'subagent';
    if (/ask|question/.test(core)) return 'question';
    if (/approv|perm/.test(core)) return 'approval';
    return 'running';
  }

  function detectSlashCommand(entry, structuredStatus, mountedDomEl) {
    const prompt = String(structuredStatus?.latestPrompt || entry?.prompt || '').trim();
    const slashMatch = /^(\/[a-z][a-z0-9-]{1,24})(?=\s|$)/i.exec(prompt);
    if (slashMatch) {
      const cmd = slashMatch[1].toLowerCase();
      if (KNOWN_SLASH_COMMANDS.has(cmd)) return cmd;
    }
    if (structuredStatus?.interactionMode === 'plan') return '/plan';
    const toolLower = String(entry?.toolName || '').toLowerCase();
    if (toolLower === 'enterplanmode' || toolLower === 'exitplanmode') return '/plan';
    if (/browser_/.test(toolLower)) return '/browser';
    if (mountedDomEl && isFn(mountedDomEl.querySelector)) {
      if (safeTry(() => mountedDomEl.querySelector('[data-native-chat-approval-plan="true"]'))) return '/plan';
      const actText =
        safeTry(() => mountedDomEl.querySelector('[data-native-chat-turn-activity="true"] > span')?.textContent) ||
        safeTry(() => mountedDomEl.querySelector('[data-native-chat-turn-activity="true"] span')?.textContent) ||
        safeTry(() => mountedDomEl.querySelector('[data-native-chat-turn-activity="true"]')?.textContent) ||
        '';
      if (/compact/i.test(actText)) return '/compact';
    }
    return null;
  }

  function extractHistoryItemText(it) {
    const body = it?.body;
    if (!body) return '';
    if (Array.isArray(body.blocks) && body.blocks.length > 0) {
      const parts = [];
      for (let b = 0; b < body.blocks.length; b += 1) {
        const blk = body.blocks[b];
        if (blk && blk.type === 'text' && typeof blk.text === 'string' && blk.text.trim()) {
          parts.push(blk.text.trim());
        }
      }
      if (parts.length > 0) return parts.join('\n');
    }
    if (typeof body.text === 'string') return body.text;
    return '';
  }

  function extractTurnTaskFromHistoryPage(rawPage, opts = {}) {
    const page = rawPage?.result?.page || rawPage?.page || rawPage || null;
    const items = Array.isArray(page?.items) ? page.items : [];
    const turnId = String(page?.latestTurn?.turn?.turnId || page?.latestTurn?.turnId || '').trim();
    const targetUserItemId = String(
      opts?.targetUserItemId || page?.latestTurn?.turn?.userItemId || page?.latestTurn?.userItemId || ''
    ).trim();
    const hasOlder = Boolean(page?.hasOlder);
    const nextCursor = page?.window?.nextCursor || page?.nextCursor || null;

    // 1. Exact userItemId match for the current turn
    if (targetUserItemId) {
      for (let i = items.length - 1; i >= 0; i -= 1) {
        const it = items[i];
        if (it?.itemId === targetUserItemId && it?.body?.kind === 'message') {
          const summary = summarizeTurnTask(extractHistoryItemText(it), opts);
          return {
            foundUser: true,
            source: 'user_item_id',
            summary,
            turnId,
            userItemId: targetUserItemId,
            hasOlder,
            nextCursor,
          };
        }
      }
    }

    // 2. When no explicit targetUserItemId is provided (or single-page history without cursor), take latest message:user
    if (!targetUserItemId || opts?.allowLatestUserFallback === true) {
      for (let i = items.length - 1; i >= 0; i -= 1) {
        const it = items[i];
        if (it?.body?.kind === 'message' && it.body.role === 'user') {
          const summary = summarizeTurnTask(extractHistoryItemText(it), opts);
          if (summary || !hasOlder) {
            return {
              foundUser: true,
              source: 'latest_user',
              summary,
              turnId,
              userItemId: it.itemId || targetUserItemId || '',
              hasOlder,
              nextCursor,
            };
          }
        }
      }
    }

    // 3. Fallback (massive turn >240 items or system-woken turn): latest clean assistant headline or reasoning goal
    let fallbackSummary = '';
    let fallbackSource = 'none';
    if (opts?.allowFallbackToAssistant !== false) {
      for (let i = items.length - 1; i >= 0; i -= 1) {
        const it = items[i];
        if (it?.body?.kind === 'message' && it.body.role === 'assistant') {
          const cand = summarizeTurnTask(extractHistoryItemText(it), opts);
          if (cand) {
            fallbackSummary = cand;
            fallbackSource = 'assistant';
            break;
          }
        }
      }
      if (!fallbackSummary) {
        for (let i = items.length - 1; i >= 0; i -= 1) {
          const it = items[i];
          if (it?.body?.kind === 'message' && (it.body.role === 'reasoning' || it.body.role === 'thinking')) {
            const cand = summarizeTurnTask(extractHistoryItemText(it), opts);
            if (cand) {
              fallbackSummary = cand;
              fallbackSource = 'reasoning';
              break;
            }
          }
        }
      }
    }

    return {
      foundUser: false,
      source: fallbackSource,
      summary: fallbackSummary,
      turnId,
      userItemId: targetUserItemId,
      hasOlder,
      nextCursor,
    };
  }

  function extractLatestTurnReasoningFromHistoryPage(page) {
    const items = Array.isArray(page?.items)
      ? page.items
      : Array.isArray(page?.page?.items)
      ? page.page.items
      : Array.isArray(page?.result?.page?.items)
      ? page.result.page.items
      : [];
    if (items.length === 0) return null;

    let lastUserIdx = -1;
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const body = items[i]?.body;
      if (body && body.kind === 'message' && body.role === 'user') {
        lastUserIdx = i;
        break;
      }
    }

    for (let i = items.length - 1; i > lastUserIdx; i -= 1) {
      const it = items[i];
      const body = it?.body;
      if (!body || body.kind !== 'message') continue;
      if (body.role !== 'reasoning' && body.role !== 'thinking') continue;

      let rawText = '';
      if (Array.isArray(body.blocks) && body.blocks.length > 0) {
        const parts = [];
        for (let b = 0; b < body.blocks.length; b += 1) {
          const blk = body.blocks[b];
          if (blk && blk.type === 'text' && typeof blk.text === 'string' && blk.text.trim()) {
            parts.push(blk.text.trim());
          }
        }
        rawText = parts.join(' ');
      } else if (typeof body.text === 'string') {
        rawText = body.text;
      }

      const cleaned = sanitizeTargetText(rawText, 180);
      if (cleaned) {
        return {
          text: cleaned,
          observedAt: Number(it.observedAt || 0),
          itemId: it.itemId || null,
        };
      }
    }
    return null;
  }

  function extractLiveActivityDetail(entry, conv = null, mountedDomEl = null, opts = {}) {
    const structuredStatus = opts?.structuredStatus || null;
    const reasoningRecord = opts?.reasoningRecord || null;
    const slashCommand = detectSlashCommand(entry, structuredStatus, mountedDomEl);
    const progress =
      typeof entry?.programStatus?.progress === 'number' ? entry.programStatus.progress : null;

    if (!entry) {
      return {
        actionKind: 'idle',
        actionLabelCn: ACTION_LABEL_CN.idle,
        actionTarget: '',
        thinkingText: '',
        thinkingObservedAt: 0,
        slashCommand: null,
        rawToolName: null,
        progress: null,
      };
    }

    const state = entry.state;
    const outcome = entry.mainAgent?.outcome || structuredStatus?.turnOutcome || null;
    const failure = entry.mainAgent?.failure || null;
    const prog = entry.programStatus || null;
    const domQuery = (sel) =>
      mountedDomEl && isFn(mountedDomEl.querySelector) ? safeTry(() => mountedDomEl.querySelector(sel)) || null : null;

    // 1. Error / Failure / Interruption
    const domErrorEl = domQuery(
      '[data-chat-open-failure-card], [data-antigravity-auth-recovery], [data-bot-server-outage], [data-agent-launch-pane-notice]'
    );
    if (outcome === 'failure' || outcome === 'interruption' || Boolean(failure) || Boolean(domErrorEl)) {
      const errText =
        failure?.message ||
        failure?.error ||
        domErrorEl?.textContent ||
        (entry.lastAssistantMessageIsToolOutput ? entry.lastAssistantMessage : '') ||
        (outcome === 'interruption' ? '进程意外中断' : '执行失败');
      return {
        actionKind: 'error',
        actionLabelCn: ACTION_LABEL_CN.error,
        actionTarget: sanitizeTargetText(errText, 44),
        thinkingText: '',
        thinkingObservedAt: 0,
        slashCommand,
        rawToolName: entry.toolName || null,
        progress: null,
      };
    }

    // 2. Attention: Approval / Question / Auth
    const parsedPrompt = parseInteractivePromptDetail(entry.interactivePrompt);
    const domApprovalCard = domQuery('[data-native-chat-approval-card="true"]');
    const domQuestionCard = domQuery('[data-native-chat-question-card]');
    const progBlocked = prog?.state === 'blocked';
    const awaitsApproval = structuredStatus?.awaitsApproval || null;
    const awaitsQuestion = structuredStatus?.awaitsBlockingQuestion || structuredStatus?.awaitsQuestion || null;
    const allowApprovalTitle =
      opts?.allowApprovalTitle !== false &&
      opts?.surfaceKind !== 'structured' &&
      conv?.surfaceKind !== 'structured';
    const resolvedTerminalTitle = allowApprovalTitle
      ? typeof entry.terminalTitle === 'string' && entry.terminalTitle.trim()
        ? entry.terminalTitle
        : typeof opts?.terminalTitle === 'string'
        ? opts.terminalTitle
        : ''
      : '';
    const titleNeedsApproval =
      allowApprovalTitle &&
      entry.sessionBoundary !== true &&
      hasApprovalWaitTerminalTitle(resolvedTerminalTitle);

    if (
      state === 'blocked' ||
      state === 'waiting' ||
      parsedPrompt ||
      progBlocked ||
      awaitsApproval ||
      awaitsQuestion ||
      domApprovalCard ||
      domQuestionCard ||
      titleNeedsApproval
    ) {
      if (prog?.kind === 'auth') {
        return {
          actionKind: 'auth',
          actionLabelCn: ACTION_LABEL_CN.auth,
          actionTarget: sanitizeTargetText(prog.message || '需要重新登录授权', 44),
          thinkingText: '',
          thinkingObservedAt: 0,
          slashCommand,
          rawToolName: null,
          progress: null,
        };
      }
      const isApproval =
        Boolean(awaitsApproval) ||
        Boolean(domApprovalCard) ||
        parsedPrompt?.kind === 'approval' ||
        prog?.kind === 'permission' ||
        titleNeedsApproval;

      if (isApproval) {
        const domDetail =
          safeTry(() => domApprovalCard?.querySelector('[data-native-chat-approval-detail="true"]')?.textContent) ||
          (safeTry(() => domApprovalCard?.querySelector('[data-native-chat-approval-plan="true"]')) ? '审核执行计划' : '') ||
          safeTry(() => domApprovalCard?.getAttribute?.('aria-label')) ||
          '';
        const target =
          (awaitsApproval
            ? sanitizeTargetText(
                awaitsApproval.input
                  ? `允许 ${awaitsApproval.tool}: ${awaitsApproval.input}`
                  : `允许 ${awaitsApproval.tool}`,
                44
              )
            : '') ||
          parsedPrompt?.target ||
          sanitizeTargetText(domDetail, 44) ||
          sanitizeTargetText(
            entry.toolName && entry.toolInput
              ? `允许 ${entry.toolName}: ${entry.toolInput}`
              : prog?.message || entry.toolName || '等待批准操作',
            44
          );
        return {
          actionKind: 'approval',
          actionLabelCn: ACTION_LABEL_CN.approval,
          actionTarget: target,
          thinkingText: '',
          thinkingObservedAt: 0,
          slashCommand: parsedPrompt?.slashCommand || slashCommand,
          rawToolName: entry.toolName || awaitsApproval?.tool || null,
          progress,
        };
      }

      const domQText =
        safeTry(() => domQuestionCard?.querySelector('p, h3, h4, [role="heading"]')?.textContent) ||
        safeTry(() => domQuestionCard?.getAttribute?.('aria-label')) ||
        '';
      const qTarget =
        sanitizeTargetText(awaitsQuestion?.text || '', 44) ||
        parsedPrompt?.target ||
        sanitizeTargetText(domQText, 44) ||
        sanitizeTargetText(prog?.message || entry.toolInput || '等待你的回复', 44);
      return {
        actionKind: 'question',
        actionLabelCn: ACTION_LABEL_CN.question,
        actionTarget: qTarget,
        thinkingText: '',
        thinkingObservedAt: 0,
        slashCommand,
        rawToolName: entry.toolName || null,
        progress,
      };
    }

    // 3. Working — Concrete tool, subagent, compaction, monitoring, responding, or thinking
    const domWorking =
      safeTry(() => domQuery('[data-native-chat-root="true"]')?.getAttribute?.('data-native-chat-working')) === 'true';

    if (state === 'working' || domWorking) {
      const domActivityLine = String(
        domQuery('[data-native-chat-turn-activity="true"] > span')?.textContent ||
        domQuery('[data-native-chat-turn-activity="true"] span')?.textContent ||
        domQuery('[data-native-chat-turn-activity="true"]')?.textContent ||
        ''
      ).trim();
      const domThinkingSupplement =
        domActivityLine && !GENERIC_ACTIVITY_BOILERPLATE_RE.test(domActivityLine)
          ? sanitizeTargetText(domActivityLine, 180)
          : '';
      const cachedThinkingText =
        reasoningRecord && typeof reasoningRecord.text === 'string' && reasoningRecord.text.trim()
          ? sanitizeTargetText(reasoningRecord.text, 180)
          : '';
      const thinkingText = cachedThinkingText || domThinkingSupplement || '';
      const thinkingObservedAt = cachedThinkingText
        ? Number(reasoningRecord.observedAt || 0)
        : domThinkingSupplement
        ? Date.now()
        : 0;

      if (entry.workingMode === 'monitoring') {
        const bgCmd =
          Array.isArray(entry.backgroundCommands) && entry.backgroundCommands[0]
            ? sanitizeTargetText(entry.backgroundCommands[0], 44)
            : '后台任务运行中';
        return {
          actionKind: 'monitoring',
          actionLabelCn: ACTION_LABEL_CN.monitoring,
          actionTarget: bgCmd,
          thinkingText,
          thinkingObservedAt,
          slashCommand,
          rawToolName: entry.toolName || null,
          progress,
        };
      }

      const rawTool = String(entry.toolName || structuredStatus?.toolName || '').trim();
      const rawInput = String(entry.toolInput || structuredStatus?.toolInput || '').trim();

      if (rawTool) {
        const actionKind = classifyToolName(rawTool) || 'running';
        let actionTarget = '';
        if (actionKind === 'reading' || actionKind === 'writing') {
          actionTarget = shortenPathTarget(rawInput, 44);
        } else if (actionKind === 'browsing') {
          actionTarget = /^https?:\/\//i.test(rawInput)
            ? shortenUrlTarget(rawInput, 44)
            : sanitizeTargetText(rawInput, 44);
        } else if (actionKind === 'searching') {
          actionTarget = rawInput ? `"${sanitizeTargetText(rawInput, 40)}"` : '';
        } else {
          actionTarget = sanitizeTargetText(rawInput, 44);
        }
        if (!actionTarget) actionTarget = sanitizeTargetText(rawTool, 44);
        return {
          actionKind,
          actionLabelCn: ACTION_LABEL_CN[actionKind] || '执行操作',
          actionTarget,
          thinkingText,
          thinkingObservedAt,
          slashCommand,
          rawToolName: rawTool,
          progress,
        };
      }

      // Synchronous mounted Native Chat live tool run & turn activity DOM fallbacks
      const domLiveToolText = String(
        domQuery('button[data-native-chat-tool-run-state="live"] span.line-clamp-2')?.textContent ||
        domQuery('button[data-native-chat-tool-run-state="live"]')?.textContent ||
        ''
      ).trim();
      if (domLiveToolText) {
        const inferred =
          /^(?:edit|writ|patch|creat|updat)/i.test(domLiveToolText)
            ? 'writing'
            : /^(?:read|view|list|inspect)/i.test(domLiveToolText)
            ? 'reading'
            : /^(?:search|grep|glob|find)/i.test(domLiveToolText)
            ? 'searching'
            : /^(?:fetch|web|brows|open)/i.test(domLiveToolText)
            ? 'browsing'
            : 'running';
        return {
          actionKind: inferred,
          actionLabelCn: ACTION_LABEL_CN[inferred],
          actionTarget: sanitizeTargetText(domLiveToolText, 44),
          thinkingText,
          thinkingObservedAt,
          slashCommand,
          rawToolName: null,
          progress,
        };
      }

      if ((domActivityLine && /compact/i.test(domActivityLine)) || entry.commandOnly === true) {
        return {
          actionKind: 'compacting',
          actionLabelCn: ACTION_LABEL_CN.compacting,
          actionTarget: sanitizeTargetText(domActivityLine, 44) || (entry.commandOnly === true ? '压缩上下文' : ''),
          thinkingText,
          thinkingObservedAt,
          slashCommand: slashCommand || '/compact',
          rawToolName: null,
          progress,
        };
      }

      const activeSubs =
        conv?.activeSubagents ||
        (Array.isArray(entry.subagents) ? entry.subagents.filter((s) => s && s.state === 'working') : []);
      if (activeSubs.length > 0) {
        const subDesc = activeSubs[0]?.description || activeSubs[0]?.agentType || `${activeSubs.length} 个子代理`;
        return {
          actionKind: 'subagent',
          actionLabelCn: ACTION_LABEL_CN.subagent,
          actionTarget: sanitizeTargetText(subDesc, 44),
          thinkingText,
          thinkingObservedAt,
          slashCommand,
          rawToolName: null,
          progress,
        };
      }

      const isResponding =
        entry.workingSubState === 'responding' ||
        structuredStatus?.isStreaming === true ||
        RESPONDING_ACTIVITY_RE.test(domActivityLine);
      if (isResponding) {
        const respDetail =
          (prog?.state === 'working' && prog.message ? sanitizeTargetText(prog.message, 44) : '') ||
          (domActivityLine && !/^(?:responding|writing|typing|streaming|generating)[….\s]*$/i.test(domActivityLine)
            ? sanitizeTargetText(domActivityLine, 44)
            : '');
        return {
          actionKind: 'responding',
          actionLabelCn: ACTION_LABEL_CN.responding,
          actionTarget: respDetail,
          thinkingText,
          thinkingObservedAt,
          slashCommand,
          rawToolName: null,
          progress,
        };
      }

      const slashKindMap = {
        '/plan': 'planning',
        '/goal': 'planning',
        '/compact': 'compacting',
        '/browser': 'browsing',
        '/team': 'subagent',
        '/teamwork': 'subagent',
        '/swarm': 'subagent',
        '/orchestration': 'subagent',
      };
      const slashDefaultDetailMap = {
        '/plan': '梳理实现步骤',
        '/goal': '设定目标路线',
        '/compact': '压缩上下文',
        '/browser': '浏览器检索',
        '/learn': '深度学习总结',
        '/grill-me': '深度追问评审',
        '/boost': '加速执行推进',
        '/schedule': '规划定时任务',
      };
      const thinkDetail =
        (prog?.state === 'working' && prog.message ? sanitizeTargetText(prog.message, 44) : '') ||
        (domActivityLine && !GENERIC_ACTIVITY_BOILERPLATE_RE.test(domActivityLine)
          ? sanitizeTargetText(domActivityLine, 44)
          : '') ||
        (slashCommand && slashDefaultDetailMap[slashCommand] ? slashDefaultDetailMap[slashCommand] : '');

      const kind = (slashCommand && slashKindMap[slashCommand]) || 'thinking';
      return {
        actionKind: kind,
        actionLabelCn: ACTION_LABEL_CN[kind],
        actionTarget: thinkDetail,
        thinkingText,
        thinkingObservedAt,
        slashCommand,
        rawToolName: null,
        progress,
      };
    }

    // 4. Completed / Idle
    if (state === 'done' && entry.sessionBoundary !== true) {
      const doneTarget =
        entry.interrupted === true || outcome === 'cancellation'
          ? '已由用户中断'
          : sanitizeTargetText(
              !entry.lastAssistantMessageIsToolOutput ? entry.lastAssistantMessage || '' : '',
              44
            );
      return {
        actionKind: 'completed',
        actionLabelCn: ACTION_LABEL_CN.completed,
        actionTarget: doneTarget,
        thinkingText: '',
        thinkingObservedAt: 0,
        slashCommand,
        rawToolName: null,
        progress: null,
      };
    }

    return {
      actionKind: 'idle',
      actionLabelCn: ACTION_LABEL_CN.idle,
      actionTarget: '',
      thinkingText: '',
      thinkingObservedAt: 0,
      slashCommand: null,
      rawToolName: null,
      progress: null,
    };
  }

  // --- 6-Tier Task Summary Extraction (Spec Section 2.2) ---
  const GENERIC_TITLE_RE =
    /^(?:new\s+chat|untitled|terminal\s*\d*|agent|ready|idle|done|working|thinking|running|claude(?:\s+code)?|codex|antigravity|agy|pi|omp|dsh|cursor|opencode|grok)(?:\s+(?:ready|idle|done|working|thinking|running|-\s*action\s+required))?(?:\s+\([^)]*\))?$/i;
  const PATH_LIKE_RE = /^(?:~|[\\/]|[A-Za-z]:[\\/])/;
  const UUID_ONLY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const SPINNER_PREFIX_RE = /^[\s\u2800-\u28FF\u25D0-\u25D3\u{1F40B}\u2733\u273B\u273D\u25CF\u25CB•·]+/u;
  const PI_PREFIX_RE = /^(?:π|Pi|OMP)\s*[:!>]\s*/u;

  function cleanCandidateTitle(raw) {
    if (typeof raw !== 'string') return '';
    const s = raw
      .replace(/[\r\n\t]+/g, ' ')
      .replace(SPINNER_PREFIX_RE, '')
      .replace(PI_PREFIX_RE, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (!s) return '';
    if (GENERIC_TITLE_RE.test(s) || PATH_LIKE_RE.test(s) || UUID_ONLY_RE.test(s)) return '';
    if (!/\s/.test(s) && /[\\/]/.test(s)) return '';
    return s;
  }

  function cleanPromptToTaskSummary(rawPrompt) {
    if (typeof rawPrompt !== 'string') return '';
    let s = rawPrompt.trim();
    if (!s) return '';

    if (s.startsWith('Orca: you were just created.')) return '首次初始化设置';

    if (s.startsWith('[Orca: your owner just handed you the workspace ')) {
      const goalIdx = s.indexOf("Your owner's words:");
      if (goalIdx !== -1) {
        s = s.slice(goalIdx + "Your owner's words:".length).trim();
      } else {
        const end = s.indexOf(' (id:');
        const ws = s.slice(
          '[Orca: your owner just handed you the workspace '.length,
          end === -1 ? undefined : end
        );
        return sanitizeTargetText(`接管 ${ws}`, 48);
      }
    }

    if (
      s.startsWith('Please carry out this task from my Orca coordinator') ||
      s.startsWith('<pasted_content') ||
      s.startsWith('You are working inside Orca, a multi-agent IDE.')
    ) {
      const taskMarker = s.indexOf('=== TASK ===');
      if (taskMarker !== -1) {
        s = s.slice(taskMarker + '=== TASK ==='.length).trim();
      } else {
        return '';
      }
    }

    s = s.replace(/<\/?pasted_content[^>]*>/gi, ' ').trim();
    const firstLine = s.split(/\r?\n/).find((l) => l.trim().length > 0) || s;
    const cleaned = firstLine
      .trim()
      .replace(/^#{1,6}\s*/, '')
      .replace(/^(?:Task|Track\s+[A-Z0-9]+(?:\s*\([^)]*\))?)\s*[:：]\s*/i, '')
      .replace(/^\/[a-z][a-z0-9-]{1,24}\s+/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!cleaned || GENERIC_TITLE_RE.test(cleaned)) return '';
    return sanitizeTargetText(cleaned, 48);
  }

  function extractTaskSummary(conv, entry, state, opts = {}) {
    const structuredStatus = opts?.structuredStatus || null;
    const doc = opts?.document || (typeof document !== 'undefined' ? document : null);
    const worktreeId = conv?.worktreeId || entry?.worktreeId || null;

    const unifiedTabs = (worktreeId && state?.unifiedTabsByWorktree?.[worktreeId]) || [];
    const matchedUnified = unifiedTabs.find((t) =>
      conv?.surfaceKind === 'structured'
        ? t.contentType === 'agent-session' && (t.id === conv.tabId || t.entityId === conv.sessionId)
        : t.contentType === 'terminal' && (t.id === conv?.tabId || t.entityId === conv?.termTabId || t.entityId === conv?.tabId)
    );
    const termTabs = (worktreeId && state?.tabsByWorktree?.[worktreeId]) || [];
    const termTabId = conv?.termTabId || matchedUnified?.entityId || conv?.tabId;
    const matchedTerm = termTabs.find((t) => t.id === termTabId);

    const orch =
      entry?.orchestration ||
      state?.runtimeAgentOrchestrationByPaneKey?.[conv?.paneKey] ||
      null;

    // Priority 1: Orchestration taskTitle / displayName (spawned workers)
    const p1 = cleanCandidateTitle(orch?.taskTitle) || cleanCandidateTitle(orch?.displayName);
    if (p1) return sanitizeTargetText(p1, 48);

    // Priority 2: Explicit user custom tab title (Orca v1.4.295: host user rename conversationNameSource==='user' outranks legacy tab.customLabel)
    const userNamedHostTitle =
      structuredStatus?.conversationNameSource === 'user'
        ? cleanCandidateTitle(structuredStatus?.conversationName)
        : opts?.namingSnapshot?.conversationNameSource === 'user'
        ? cleanCandidateTitle(opts?.namingSnapshot?.conversationName)
        : '';
    const p2 =
      userNamedHostTitle ||
      cleanCandidateTitle(matchedUnified?.customLabel) ||
      cleanCandidateTitle(matchedUnified?.customTitle) ||
      cleanCandidateTitle(matchedTerm?.customTitle);
    if (p2) return sanitizeTargetText(p2, 48);

    // Priority 3: Native Chat / Bot Chat saved or generated conversation name
    const botChatDomTitle =
      conv?.sessionId && doc && isFn(doc.querySelector)
        ? String(
            safeTry(() => doc.querySelector(`[data-bot-sidebar-chat="${cssEscape(conv.sessionId)}"] > span`)?.textContent) ||
            safeTry(() => doc.querySelector(`[data-bot-sidebar-chat="${cssEscape(conv.sessionId)}"] span`)?.textContent) ||
            safeTry(() => doc.querySelector(`[data-bot-sidebar-chat="${cssEscape(conv.sessionId)}"]`)?.textContent) ||
            ''
          ).trim()
        : '';
    const p3 =
      cleanCandidateTitle(structuredStatus?.conversationName) ||
      cleanCandidateTitle(opts?.namingSnapshot?.conversationName) ||
      cleanCandidateTitle(botChatDomTitle) ||
      cleanCandidateTitle(matchedUnified?.generatedLabel) ||
      cleanCandidateTitle(matchedUnified?.label);
    if (p3) return sanitizeTargetText(p3, 48);

    // Priority 4: AI Vault named session title / quick command / auto-generated terminal title
    const aiVault = matchedTerm?.aiVaultTitle;
    const aiVaultValid =
      aiVault &&
      aiVault.agent === (conv?.agentType || entry?.agentType) &&
      (!entry?.providerSession?.id || aiVault.sessionId === entry.providerSession.id);
    const p4 =
      (aiVaultValid && aiVault.kind === 'named' ? cleanCandidateTitle(aiVault.title) : '') ||
      cleanCandidateTitle(matchedTerm?.quickCommandLabel) ||
      (aiVaultValid ? cleanCandidateTitle(aiVault.title) : '') ||
      cleanCandidateTitle(matchedTerm?.generatedTitle);
    if (p4) return sanitizeTargetText(p4, 48);

    // Priority 5: Cleaned user prompt (strips Orca dispatch/handoff/bot boilerplate)
    const p5 = cleanPromptToTaskSummary(structuredStatus?.latestPrompt || entry?.prompt || '');
    if (p5) return p5;

    // Priority 6: Live pane / terminal title (spinner-stripped & noise-filtered)
    const livePaneTitle =
      (termTabId && conv?.leafId && state?.runtimePaneTitlesByTabId?.[termTabId]?.[conv.leafId]) || '';
    const p6 =
      cleanCandidateTitle(livePaneTitle) ||
      cleanCandidateTitle(matchedTerm?.title) ||
      cleanCandidateTitle(entry?.terminalTitle);
    if (p6) return sanitizeTargetText(p6, 48);

    return sanitizeTargetText(conv?.projectName || conv?.worktreeName || '', 64);
  }

  function extractSessionName(conv, entry, state, opts = {}) {
    const structuredStatus = opts?.structuredStatus || null;
    const doc = opts?.document || (typeof document !== 'undefined' ? document : null);
    const worktreeId = conv?.worktreeId || entry?.worktreeId || null;

    const unifiedTabs = (worktreeId && state?.unifiedTabsByWorktree?.[worktreeId]) || [];
    const matchedUnified = unifiedTabs.find((t) =>
      conv?.surfaceKind === 'structured'
        ? t.contentType === 'agent-session' && (t.id === conv.tabId || t.entityId === conv.sessionId)
        : t.contentType === 'terminal' && (t.id === conv?.tabId || t.entityId === conv?.termTabId || t.entityId === conv?.tabId)
    );
    const termTabs = (worktreeId && state?.tabsByWorktree?.[worktreeId]) || [];
    const termTabId = conv?.termTabId || matchedUnified?.entityId || conv?.tabId;
    const matchedTerm = termTabs.find((t) => t.id === termTabId);

    const botChatDomTitle =
      conv?.sessionId && doc && isFn(doc.querySelector)
        ? String(
            safeTry(() => doc.querySelector(`[data-bot-sidebar-chat="${cssEscape(conv.sessionId)}"] > span`)?.textContent) ||
            safeTry(() => doc.querySelector(`[data-bot-sidebar-chat="${cssEscape(conv.sessionId)}"] span`)?.textContent) ||
            safeTry(() => doc.querySelector(`[data-bot-sidebar-chat="${cssEscape(conv.sessionId)}"]`)?.textContent) ||
            ''
          ).trim()
        : '';

    const aiVault = matchedTerm?.aiVaultTitle;
    const aiVaultValid =
      aiVault &&
      aiVault.agent === (conv?.agentType || entry?.agentType) &&
      (!entry?.providerSession?.id || aiVault.sessionId === entry.providerSession.id);
    const livePaneTitle =
      (termTabId && conv?.leafId && state?.runtimePaneTitlesByTabId?.[termTabId]?.[conv.leafId]) || '';

    const candidate =
      cleanCandidateTitle(structuredStatus?.conversationName) ||
      cleanCandidateTitle(opts?.namingSnapshot?.conversationName) ||
      cleanCandidateTitle(botChatDomTitle) ||
      cleanCandidateTitle(matchedUnified?.customLabel) ||
      cleanCandidateTitle(matchedUnified?.customTitle) ||
      cleanCandidateTitle(matchedTerm?.customTitle) ||
      cleanCandidateTitle(matchedUnified?.generatedLabel) ||
      cleanCandidateTitle(matchedUnified?.label) ||
      cleanCandidateTitle(matchedUnified?.title) ||
      (aiVaultValid && aiVault.kind === 'named' ? cleanCandidateTitle(aiVault.title) : '') ||
      cleanCandidateTitle(matchedTerm?.quickCommandLabel) ||
      (aiVaultValid ? cleanCandidateTitle(aiVault.title) : '') ||
      cleanCandidateTitle(matchedTerm?.generatedTitle) ||
      cleanCandidateTitle(livePaneTitle) ||
      cleanCandidateTitle(matchedTerm?.title) ||
      cleanCandidateTitle(entry?.terminalTitle) ||
      (opts?.fallbackName ? String(opts.fallbackName).trim() : '') ||
      conv?.projectName ||
      conv?.worktreeName ||
      '';

    return sanitizeTargetText(candidate, 44);
  }

  function resolveTurnTaskSummaryForConv(conv, entry, opts = {}) {
    const structuredStatus = opts?.structuredStatus || null;
    const reasoningRecord = opts?.reasoningRecord || null;
    const cachedTurnTask = opts?.cachedTurnTask || null;
    const orch = opts?.orch || entry?.orchestration || null;
    const sessionName = conv?.sessionName || '';

    if (cachedTurnTask && typeof cachedTurnTask.summary === 'string' && cachedTurnTask.summary.trim()) {
      return sanitizeTargetText(cachedTurnTask.summary, 56);
    }

    const orchTitle = summarizeTurnTask(orch?.taskTitle || orch?.taskSubject || '');
    if (orchTitle && orchTitle !== sessionName) {
      return orchTitle;
    }

    const promptTask = summarizeTurnTask(structuredStatus?.latestPrompt || entry?.prompt || '');
    if (promptTask) {
      return promptTask;
    }

    const reasoningTask = summarizeTurnTask(reasoningRecord?.text || '');
    if (reasoningTask) {
      return reasoningTask;
    }

    const ad = conv?.activityDetail || null;
    if (
      ad &&
      ad.actionKind &&
      ad.actionKind !== 'idle' &&
      ad.actionKind !== 'completed' &&
      ad.actionKind !== 'thinking' &&
      ad.actionTarget
    ) {
      const opSummary = sanitizeTargetText(`${ad.actionLabelCn || ''} ${ad.actionTarget}`.trim(), 56);
      if (opSummary && opSummary !== sessionName) return opSummary;
    }

    if (conv?.taskSummary && conv.taskSummary !== sessionName && conv.taskSummary !== conv.projectName) {
      return sanitizeTargetText(conv.taskSummary, 56);
    }

    return '';
  }

  // --- Scroller-Clipped Zero-Reflow Highlight Anchors (Spec Section 3.3) ---
  function intersectRects(a, b) {
    if (!a || !b) return a || null;
    const left = Math.max(a.left, b.left);
    const top = Math.max(a.top, b.top);
    const right = Math.min(a.right, b.right);
    const bottom = Math.min(a.bottom, b.bottom);
    if (right - left < 4 || bottom - top < 4) return null;
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  function isElementVisiblyPainted(el, win) {
    if (!el) return false;
    if (el.isConnected === false) return false;
    if (el.isConnected === undefined && el.parentNode === null) return false;
    // Orca v1.4.299 (#57500): closed floating workspace & inactive panes stay mounted with [inert] / aria-hidden="true"
    let anc = el;
    while (anc) {
      if (isFn(anc.hasAttribute)) {
        if (anc.hasAttribute('inert')) return false;
        if (anc.hasAttribute('data-floating-terminal-panel') && anc.getAttribute('aria-hidden') === 'true') {
          return false;
        }
      }
      anc = anc.parentNode || anc.parentElement || null;
    }
    if (!isFn(el.getBoundingClientRect)) return false;
    const r = safeTry(() => el.getBoundingClientRect());
    if (!r || r.width < 8 || r.height < 8) return false;

    const w = win || (typeof window !== 'undefined' ? window : null);
    if (w && isFn(w.getComputedStyle)) {
      const cs = safeTry(() => w.getComputedStyle(el));
      if (cs) {
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        const op = parseFloat(cs.opacity);
        if (Number.isFinite(op) && op <= 0.05) return false;
      }
    } else if (el.style) {
      if (el.style.display === 'none' || el.style.visibility === 'hidden') return false;
      if (el.style.opacity !== '' && el.style.opacity !== undefined && Number(el.style.opacity) <= 0.05) return false;
    }
    return {
      left: r.left,
      top: r.top,
      right: r.right != null ? r.right : r.left + r.width,
      bottom: r.bottom != null ? r.bottom : r.top + r.height,
      width: r.width,
      height: r.height,
    };
  }

  function findClosestAncestor(el, selector) {
    if (!el) return null;
    if (isFn(el.closest)) return safeTry(() => el.closest(selector)) || null;
    let cur = el.parentNode;
    while (cur) {
      if (isFn(cur.matchesSingle) && cur.matchesSingle(selector)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  function normalizeBotSidebarId(raw) {
    return String(raw || '')
      .trim()
      .replace(/^bot:/i, '')
      .replace(/^local\//i, '')
      .trim();
  }

  function extractBotEntryCardSurface(entryEl) {
    if (!entryEl) return null;
    if (isFn(entryEl.querySelectorAll)) {
      const surfaces = safeTry(() => Array.from(entryEl.querySelectorAll('[data-worktree-card-surface]'))) || [];
      for (let i = 0; i < surfaces.length; i += 1) {
        if (!findClosestAncestor(surfaces[i], '[data-bot-sidebar-line]')) {
          return surfaces[i];
        }
      }
      return entryEl;
    }
    const card = isFn(entryEl.querySelector)
      ? safeTry(() => entryEl.querySelector('[data-worktree-card-surface]'))
      : null;
    if (card && !findClosestAncestor(card, '[data-bot-sidebar-line]')) {
      return card;
    }
    return entryEl;
  }

  // Orca v1.4.295: workspaces created by or handed over to a Bot render under [data-bot-sidebar-list]
  // inside <div data-bot-sidebar-line="<hostIdentity>"> when hidden from Projects. Match strictly by exact worktree ID!
  function findBotSidebarLineForWorktree(botListEl, wtCandidates) {
    if (!botListEl || !Array.isArray(wtCandidates) || wtCandidates.length === 0) return null;
    const lines = isFn(botListEl.querySelectorAll)
      ? safeTry(() => Array.from(botListEl.querySelectorAll('[data-bot-sidebar-line]'))) || []
      : [];
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const attr = String(safeTry(() => line.getAttribute?.('data-bot-sidebar-line')) || '').trim();
      const attrStripped = stripWorkspacePrefix(attr);
      let matched = false;
      for (let wi = 0; wi < wtCandidates.length; wi += 1) {
        const cand = wtCandidates[wi];
        if (!cand) continue;
        if (
          attr === cand ||
          attrStripped === cand ||
          attr === `local/${cand}` ||
          attr.endsWith(`/${cand}`)
        ) {
          matched = true;
          break;
        }
        if (
          isFn(line.querySelector) &&
          safeTry(() => line.querySelector(`[data-worktree-id="${cssEscape(cand)}"]`))
        ) {
          matched = true;
          break;
        }
      }
      if (matched) {
        const surf = isFn(line.querySelector)
          ? safeTry(() => line.querySelector('[data-worktree-card-surface]'))
          : null;
        return surf || line;
      }
    }
    return null;
  }

  function findBotSidebarEntryCard(scrollerEl, opts = {}) {
    if (!scrollerEl || (!isFn(scrollerEl.querySelectorAll) && !isFn(scrollerEl.querySelector))) {
      return null;
    }
    const targetBotId = normalizeBotSidebarId(opts?.botId);
    const targetBotName = String(opts?.botName || '').trim();
    const entries = isFn(scrollerEl.querySelectorAll)
      ? safeTry(() => Array.from(scrollerEl.querySelectorAll('[data-bot-sidebar-entry]'))) || []
      : [];

    // Priority 1: Exact Bot ID match (supports "<id>", "local/<id>", or "<ns>/<id>")
    if (targetBotId && entries.length > 0) {
      for (let i = 0; i < entries.length; i += 1) {
        const ent = entries[i];
        const attr = String(safeTry(() => ent.getAttribute?.('data-bot-sidebar-entry')) || '').trim();
        if (!attr) continue;
        if (
          attr === targetBotId ||
          attr === `local/${targetBotId}` ||
          attr.endsWith(`/${targetBotId}`)
        ) {
          return extractBotEntryCardSurface(ent);
        }
      }
    }

    // Priority 2: Exact Bot Chat session ID match -> walk up to closest [data-bot-sidebar-entry]
    const rawChatIds = [];
    if (opts?.sessionId) rawChatIds.push(opts.sessionId);
    if (Array.isArray(opts?.directSessionIds)) {
      for (let i = 0; i < opts.directSessionIds.length; i += 1) {
        if (opts.directSessionIds[i]) rawChatIds.push(opts.directSessionIds[i]);
      }
    }
    const seenChatIds = new Set();
    for (let i = 0; i < rawChatIds.length; i += 1) {
      const sid = String(rawChatIds[i] || '').trim();
      if (!sid || seenChatIds.has(sid)) continue;
      seenChatIds.add(sid);
      const chatEl = isFn(scrollerEl.querySelector)
        ? safeTry(() => scrollerEl.querySelector(`[data-bot-sidebar-chat="${cssEscape(sid)}"]`))
        : null;
      if (chatEl) {
        const parentEntry = findClosestAncestor(chatEl, '[data-bot-sidebar-entry]');
        return parentEntry ? extractBotEntryCardSurface(parentEntry) : chatEl;
      }
    }

    // Priority 3: Exact Bot display name match via [data-worktree-title-inline-rename]
    if (targetBotName && entries.length > 0) {
      for (let i = 0; i < entries.length; i += 1) {
        const ent = entries[i];
        const titleEl = isFn(ent.querySelector)
          ? safeTry(() => ent.querySelector('[data-worktree-title-inline-rename]'))
          : null;
        const txt = String(titleEl?.textContent || '').trim();
        if (txt && txt === targetBotName) {
          return extractBotEntryCardSurface(ent);
        }
      }
    }

    // Strictly NO blind fallback: never hijack another Bot's sidebar card!
    return null;
  }

  function resolveHighlightAnchorsForConversation(conv, doc, win) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    const w = win || d?.defaultView || (typeof window !== 'undefined' ? window : null);
    if (!conv || !d || !isFn(d.querySelector)) return { sidebar: null, tab: null, pane: null };

    // 1. Left Sidebar Row Anchor (Exact Bot Entry / Worktree Card / Repo Header fallback)
    let sidebarRect = null;
    const leftCol = safeTry(() => d.querySelector('[data-app-left-column]'));
    const leftColRect = leftCol && isFn(leftCol.getBoundingClientRect) ? safeTry(() => leftCol.getBoundingClientRect()) : null;
    if (!leftCol || (leftColRect && leftColRect.width > 16)) {
      let rowEl = null;
      let scrollerEl = null;

      const isBotResident = Boolean(conv.isResident || conv.affiliation?.ownerKind === 'bot-resident');

      if (isBotResident) {
        // ONLY Bot Resident Pets resolve their sidebar anchor to [data-bot-sidebar-list]!
        scrollerEl = safeTry(() => d.querySelector('[data-bot-sidebar-list]')) || null;
        const botId =
          conv.botId ||
          conv.affiliation?.ownerBotId ||
          conv.affiliation?.ownerBot ||
          conv.affiliation?.ownerId ||
          conv.sessionId ||
          '';
        const botName =
          conv.botName ||
          conv.affiliation?.ownerName ||
          conv.projectName ||
          '';
        const directSessionIds = [];
        if (conv.jumpSessionId) directSessionIds.push(conv.jumpSessionId);
        if (conv.homeSessionId) directSessionIds.push(conv.homeSessionId);
        if (Array.isArray(conv.activeBotSessions)) {
          for (let bi = 0; bi < conv.activeBotSessions.length; bi += 1) {
            if (conv.activeBotSessions[bi]?.sessionId) {
              directSessionIds.push(conv.activeBotSessions[bi].sessionId);
            }
          }
        }
        if (scrollerEl) {
          rowEl = findBotSidebarEntryCard(scrollerEl, {
            botId,
            botName,
            sessionId: conv.jumpSessionId || conv.homeSessionId || '',
            directSessionIds,
          });
        }
      } else {
        // Non-resident Sessions & Workers (EVEN Bot-spawned workers!) resolve their OWN sidebar anchor
        // strictly inside [data-worktree-sidebar] (NEVER matching [data-bot-sidebar-entry] or v1.4.294
        // tab strips / workspace bodies which also carry data-worktree-id!).
        scrollerEl = safeTry(() => d.querySelector('[data-worktree-sidebar]')) || null;
        const sidebarContainer =
          scrollerEl ||
          safeTry(() => d.querySelector('[data-worktree-sidebar-container]')) ||
          leftCol ||
          null;
        const scope =
          sidebarContainer && isFn(sidebarContainer.querySelector) ? sidebarContainer : d;
        const isNotBotOrWorkspace = (el) =>
          Boolean(
            el &&
            !findClosestAncestor(el, '[data-bot-sidebar-entry]') &&
            !findClosestAncestor(el, '[data-workspace-shell-content]') &&
            !findClosestAncestor(el, '[data-floating-terminal-panel]') &&
            !findClosestAncestor(el, '[data-tab-group-strip-id]') &&
            !findClosestAncestor(el, '[data-tab-group-body-id]') &&
            !(isFn(el.hasAttribute) && (el.hasAttribute('data-tab-group-strip-id') || el.hasAttribute('data-tab-group-body-id') || el.hasAttribute('data-floating-terminal-panel')))
          );
        const pickSafe = (el) => (isNotBotOrWorkspace(el) ? el : null);

        // Multi-repo / folder workspace ID candidates (exact, stripped, folder:-prefixed)
        const wtCandidates = [];
        if (conv.worktreeId) {
          const rawWt = String(conv.worktreeId).trim();
          const strippedWt = stripWorkspacePrefix(rawWt);
          if (rawWt) wtCandidates.push(rawWt);
          if (strippedWt && !wtCandidates.includes(strippedWt)) wtCandidates.push(strippedWt);
          const prefixedWt = strippedWt ? `folder:${strippedWt}` : '';
          if (prefixedWt && !wtCandidates.includes(prefixedWt)) wtCandidates.push(prefixedWt);
        }

        const queryWtEl = (suffix = '') => {
          for (let wi = 0; wi < wtCandidates.length; wi += 1) {
            const hit = pickSafe(
              safeTry(() => scope.querySelector(`[data-worktree-id="${cssEscape(wtCandidates[wi])}"]${suffix}`))
            );
            if (hit) return hit;
          }
          return null;
        };

        const wtContainer = wtCandidates.length > 0 ? queryWtEl('') : null;
        const sessionScope = wtContainer || scrollerEl || null;

        // Priority 1: Exact visible session sub-row inside [data-worktree-id="<conv.worktreeId>"] (or [data-worktree-sidebar])
        if (sessionScope && isFn(sessionScope.querySelector)) {
          const rawSid = String(conv.sessionId || '').trim();
          const rawTab = String(conv.tabId || '').trim();
          const rawPane = String(conv.paneKey || '').trim();
          if (rawSid) {
            rowEl =
              pickSafe(safeTry(() => sessionScope.querySelector(`[data-session-id="${cssEscape(rawSid)}"]`))) ||
              pickSafe(safeTry(() => sessionScope.querySelector(`[data-agent-session-id="${cssEscape(rawSid)}"]`)));
          }
          if (!rowEl && rawTab) {
            rowEl = pickSafe(safeTry(() => sessionScope.querySelector(`[data-tab-id="${cssEscape(rawTab)}"]`)));
          }
          if (!rowEl && rawPane) {
            rowEl = pickSafe(safeTry(() => sessionScope.querySelector(`[data-pane-key="${cssEscape(rawPane)}"]`)));
          }
          const targetTitle = String(conv.sessionName || conv.label || '').trim();
          if (!rowEl && wtContainer && targetTitle && isFn(wtContainer.querySelectorAll)) {
            const subRows =
              safeTry(() =>
                Array.from(
                  wtContainer.querySelectorAll('[data-worktree-session-row], [data-session-row], [data-sidebar-session-row], li, button')
                )
              ) || [];
            for (let si = 0; si < subRows.length; si += 1) {
              const sr = subRows[si];
              if (!isNotBotOrWorkspace(sr)) continue;
              if (isFn(sr.hasAttribute) && sr.hasAttribute('data-worktree-card-surface')) continue;
              const txt = String(sr.textContent || '').trim();
              if (txt && (txt === targetTitle || txt.includes(targetTitle))) {
                if (isElementVisiblyPainted(sr, w)) {
                  rowEl = sr;
                  break;
                }
              }
            }
          }
        }

        // Priority 2: Worktree card surface inside [data-worktree-sidebar] (supports both classic & v1.4.294 minimal v2 cards + multi-repo folders)
        if (!rowEl && wtCandidates.length > 0) {
          rowEl = queryWtEl(' [data-worktree-card-surface]') || queryWtEl('');
        }

        // Priority 2b (v1.4.295): Workspaces created by / handed over to a Bot and nested under [data-bot-sidebar-line]
        // (strictly matches ONLY the workspace's own [data-bot-sidebar-line] row, NEVER the Bot's own header card!)
        if (!rowEl && wtCandidates.length > 0) {
          const botListEl = safeTry(() => d.querySelector('[data-bot-sidebar-list]')) || null;
          const nestedLine = findBotSidebarLineForWorktree(botListEl, wtCandidates);
          if (nestedLine) {
            rowEl = nestedLine;
            scrollerEl = botListEl;
          }
        }

        // Priority 3: Repo header fallback inside [data-worktree-sidebar]
        if (!rowEl && conv.projectId) {
          rowEl = pickSafe(safeTry(() => scope.querySelector(`[data-repo-header-id="${cssEscape(conv.projectId)}"]`)));
        }
      }
      if (rowEl) {
        const r = isElementVisiblyPainted(rowEl, w);
        if (r) {
          const clipRect =
            scrollerEl && isFn(scrollerEl.getBoundingClientRect)
              ? safeTry(() => scrollerEl.getBoundingClientRect())
              : leftColRect;
          sidebarRect = clipRect ? intersectRects(r, clipRect) : r;
        }
      }
    }

    // 2. Top Tab Button Anchor (EXACT data-tab-id: unifiedTab.id for structured, termTab.id for terminal!)
    let tabRect = null;
    const domTabId = resolveDomTabId(conv);
    if (domTabId) {
      const tabEl = safeTry(() => d.querySelector(`[data-testid="sortable-tab"][data-tab-id="${cssEscape(domTabId)}"]`));
      const r = isElementVisiblyPainted(tabEl, w);
      if (r) {
        const scroller = findClosestAncestor(tabEl, '[data-tab-strip-scroller]');
        const scrollerRect = scroller && isFn(scroller.getBoundingClientRect) ? safeTry(() => scroller.getBoundingClientRect()) : null;
        tabRect = scrollerRect ? intersectRects(r, scrollerRect) : r;
      }
    }

    // 3. Mounted Visible Chat / Terminal Pane Anchor (strictly excludes hidden / opacity:0 inactive tabs!)
    let paneRect = null;
    if (conv.surfaceKind === 'structured' && conv.tabId) {
      const overlayEl = safeTry(() =>
        d.querySelector(`[data-structured-agent-session-overlay-tab-id="${cssEscape(conv.tabId)}"]`)
      );
      const r = isElementVisiblyPainted(overlayEl, w);
      if (r && r.width > 20 && r.height > 20) paneRect = r;
    } else if (domTabId) {
      const overlayEl = safeTry(() =>
        d.querySelector(`[data-terminal-overlay-tab-id="${cssEscape(domTabId)}"]`)
      );
      const overlayRect = isElementVisiblyPainted(overlayEl, w);
      if (overlayRect && overlayRect.width > 20 && overlayRect.height > 20) {
        const leafEl =
          conv.leafId && isFn(overlayEl.querySelector)
            ? safeTry(() => overlayEl.querySelector(`.pane[data-leaf-id="${cssEscape(conv.leafId)}"]`))
            : null;
        const leafRect = isElementVisiblyPainted(leafEl, w);
        paneRect = leafRect && leafRect.width > 20 && leafRect.height > 20 ? leafRect : overlayRect;
      }
    }

    return { sidebar: sidebarRect, tab: tabRect, pane: paneRect };
  }

  // ============================================================================
  // 6. Live Conversation & Affiliation Discovery (Spec Section 1.6)
  // ============================================================================

  function iterateStatusEntries(statusMap) {
    if (!statusMap) return [];
    if (isFn(statusMap.entries)) return Array.from(statusMap.entries());
    if (typeof statusMap === 'object') return Object.entries(statusMap);
    return [];
  }

  function isExternalWorkerEntry(paneKey, parsed, entry, orch) {
    if (orch && (orch.taskId || orch.dispatchId)) return true;
    const pk = String(paneKey || '');
    const sid = String(parsed?.sessionId || entry?.sessionId || '');
    return /structworker_/i.test(pk) || /structworker_/i.test(sid);
  }

  function isBotPaused(bot) {
    if (!bot || !bot.id) return true;
    if (bot.paused === true || bot.enabled === false) return true;
    const st = String(bot.status || '').trim().toLowerCase();
    return st === 'paused' || st === 'disabled';
  }

  function discoverLiveConversations(store, bots = [], opts = {}) {
    if (!store || !isFn(store.getState)) return [];
    const state = store.getState();
    if (!state) return [];
    const statusMap = state.agentStatusByPaneKey;
    const entries = iterateStatusEntries(statusMap);
    const botsArr = Array.isArray(bots) ? bots : [];
    const includeResidentBots = opts.includeResidentBots !== false;
    const activeBots = includeResidentBots ? botsArr.filter((b) => !isBotPaused(b)) : [];
    if (entries.length === 0 && activeBots.length === 0) return [];

    const doc = opts.document || (typeof document !== 'undefined' ? document : null);
    const modelCache = opts.modelCache || null;
    const ackMap = state.acknowledgedAgentsByPaneKey || {};
    const manualUnreadMap = state.manuallyUnreadTurnsByPaneKey || {};
    const hasExplicitBootAt = Number.isFinite(opts.bootAtMs);
    const bootAtMs = hasExplicitBootAt ? Number(opts.bootAtMs) : Date.now();
    const staleAgeMs = Number.isFinite(opts.historicalStaleMs) ? Number(opts.historicalStaleMs) : 180000;
    const seenActivePaneKeys = opts.seenActivePaneKeys || null;
    const retiredTurnKeys = opts.retiredTurnKeys || null;
    const filterHistorical = opts.filterHistorical !== false;
    const statsOut = opts.statsOut || null;

    const reposById = new Map((state.repos || []).map((r) => [r.id, r]));
    const foldersById = new Map();
    for (const f of state.folderWorkspaces || []) {
      if (!f || !f.id) continue;
      foldersById.set(f.id, f);
      const sf = stripWorkspacePrefix(f.id);
      if (sf && !foldersById.has(sf)) foldersById.set(sf, f);
    }
    const worktreesById = new Map();
    for (const [repoId, list] of Object.entries(state.worktreesByRepo || {})) {
      if (!Array.isArray(list)) continue;
      for (let i = 0; i < list.length; i += 1) {
        const wt = list[i];
        if (wt && wt.id) {
          const rec = { ...wt, repoId: wt.repoId || repoId };
          worktreesById.set(wt.id, rec);
          const sw = stripWorkspacePrefix(wt.id);
          if (sw && !worktreesById.has(sw)) worktreesById.set(sw, rec);
        }
      }
    }

    const orchMap = { ...(state.runtimeAgentOrchestrationByPaneKey || {}) };
    for (const hostEntries of Object.values(state.remoteAgentOrchestrationByHost || {})) {
      if (hostEntries && typeof hostEntries === 'object') {
        Object.assign(orchMap, hostEntries);
      }
    }

    const paneKeyByHandle = new Map();
    for (let i = 0; i < entries.length; i += 1) {
      const [pk, entry] = entries[i];
      if (entry && entry.terminalHandle) paneKeyByHandle.set(entry.terminalHandle, pk);
    }

    const directChatsByBotId = new Map();
    const collapsedPaneToBotKey = new Map();
    const directBotByPaneKey = new Map();
    const directBotBySessionId = new Map();
    const absorbedPaneKeysOut = opts.absorbedPaneKeysOut || null;
    const regularConvs = [];

    // Seed directBotBySessionId from each active Bot's chatSessionId and home folder tabs
    for (let i = 0; i < activeBots.length; i += 1) {
      const b = activeBots[i];
      const homeSid = String(b.chatSessionId || b.homeChatSessionId || b.homeSessionId || '').trim();
      if (homeSid) directBotBySessionId.set(homeSid, b);
      if (b.folderWorkspaceId) {
        const rawFid = String(b.folderWorkspaceId).trim();
        const strippedFid = stripWorkspacePrefix(rawFid);
        const prefFid = strippedFid ? `folder:${strippedFid}` : '';
        const botTabs =
          state.unifiedTabsByWorktree?.[prefFid] ||
          state.unifiedTabsByWorktree?.[rawFid] ||
          state.unifiedTabsByWorktree?.[strippedFid] ||
          [];
        for (let ti = 0; ti < botTabs.length; ti += 1) {
          const t = botTabs[ti];
          if (t && t.contentType === 'agent-session' && t.entityId && !/structworker_/i.test(String(t.entityId))) {
            if (!directBotBySessionId.has(t.entityId)) {
              directBotBySessionId.set(t.entityId, b);
            }
          }
        }
      }
    }

    const resolveDirectBotForParent = (parentKey, orchObj) => {
      const candidates = [];
      if (parentKey) candidates.push(String(parentKey).trim());
      if (orchObj?.parentPaneKey) candidates.push(String(orchObj.parentPaneKey).trim());
      if (orchObj?.coordinatorHandle) candidates.push(String(orchObj.coordinatorHandle).trim());
      for (let ci = 0; ci < candidates.length; ci += 1) {
        const cand = candidates[ci];
        if (!cand) continue;
        if (directBotByPaneKey.has(cand)) return directBotByPaneKey.get(cand);
        const parsedCand = parsePaneKey(cand);
        if (parsedCand?.sessionId && directBotBySessionId.has(parsedCand.sessionId)) {
          return directBotBySessionId.get(parsedCand.sessionId);
        }
        const strippedSession = cand
          .replace(/^orca_session_id:/i, '')
          .replace(/^structured-agent-session-/i, '')
          .split(':')[0]
          .trim();
        if (strippedSession && directBotBySessionId.has(strippedSession)) {
          return directBotBySessionId.get(strippedSession);
        }
      }
      return null;
    };

    for (let i = 0; i < entries.length; i += 1) {
      const [paneKey, entry] = entries[i];
      if (!entry) continue;

      const parsed = parsePaneKey(paneKey);
      if (!parsed || parsed.kind === 'subagent') continue;
      if (shouldIgnoreAgentStatusPacket(entry)) continue;

      const worktreeId = entry.worktreeId || null;
      const strippedWtId = stripWorkspacePrefix(worktreeId);
      const wt = worktreeId ? worktreesById.get(worktreeId) || worktreesById.get(strippedWtId) || null : null;
      const folder = worktreeId ? foldersById.get(worktreeId) || foldersById.get(strippedWtId) || null : null;
      const repo = wt?.repoId ? reposById.get(wt.repoId) : null;

      const unifiedTabs =
        (worktreeId && state.unifiedTabsByWorktree?.[worktreeId]) ||
        (strippedWtId && state.unifiedTabsByWorktree?.[strippedWtId]) ||
        [];
      const matchedUnified = unifiedTabs.find((t) =>
        parsed.kind === 'structured'
          ? t.contentType === 'agent-session' && t.entityId === parsed.sessionId
          : t.contentType === 'terminal' && t.entityId === parsed.tabId
      );
      const termTabs =
        (worktreeId && state.tabsByWorktree?.[worktreeId]) ||
        (strippedWtId && state.tabsByWorktree?.[strippedWtId]) ||
        [];
      const matchedTerm = termTabs.find((t) => t.id === (entry.tabId || parsed.tabId));

      const tabId = matchedUnified?.id || entry.tabId || parsed.tabId;
      const termTabId = parsed.kind === 'terminal' ? (matchedUnified?.entityId || entry.tabId || parsed.tabId) : null;
      const agentType =
        entry.agentType ||
        matchedUnified?.agentSessionAgent ||
        matchedTerm?.launchAgent ||
        state.paneForegroundAgentByPaneKey?.[paneKey]?.agent ||
        'unknown';
      const species = resolveAgentSpecies(agentType);

      const ownerBot =
        resolveBotOwnerForWorktree(state, worktreeId, botsArr) ||
        (parsed.sessionId ? directBotBySessionId.get(parsed.sessionId) || null : null);
      const model = resolveModelSync({
        entry,
        agentType,
        state,
        paneKey,
        sessionId: parsed.sessionId,
        tabId,
        ownerBot,
        modelCache,
        doc,
      });

      const activeSubagents = Array.isArray(entry.subagents)
        ? entry.subagents.filter(
            (s) => s && (s.state === 'working' || s.state === 'blocked' || s.state === 'waiting')
          )
        : [];

      const orch = entry.orchestration || orchMap[paneKey] || null;
      const parentPaneKey =
        (orch?.parentPaneKey && orch.parentPaneKey !== paneKey ? orch.parentPaneKey : null) ||
        (orch?.parentTerminalHandle ? paneKeyByHandle.get(orch.parentTerminalHandle) || null : null) ||
        (orch?.coordinatorHandle ? paneKeyByHandle.get(orch.coordinatorHandle) || null : null);

      const isDirectBotWorkspace = Boolean(
        ownerBot &&
          !isBotPaused(ownerBot) &&
          ((ownerBot.folderWorkspaceId &&
            strippedWtId &&
            strippedWtId === stripWorkspacePrefix(ownerBot.folderWorkspaceId)) ||
            (parsed.sessionId && directBotBySessionId.get(parsed.sessionId)?.id === ownerBot.id))
      );
      const isExtWorker = isExternalWorkerEntry(paneKey, parsed, entry, orch);

      let affiliation = null;
      if (parentPaneKey || orch?.taskId || orch?.dispatchId) {
        affiliation = {
          ownerKind: ownerBot ? 'bot' : 'session',
          ownerId: parentPaneKey || ownerBot?.id || orch?.coordinatorHandle || null,
          ownerBotId: ownerBot?.id || null,
          ownerName: ownerBot?.name || orch?.displayName || null,
          parentSessionId: parentPaneKey || (ownerBot ? `bot:${ownerBot.id}` : null),
          groupId: orch?.orchestrationRunId || parentPaneKey || (ownerBot ? `bot:${ownerBot.id}` : null),
          taskId: orch?.taskId || null,
          dispatchId: orch?.dispatchId || null,
          dispatchStatus: orch?.dispatchStatus || null,
          taskTitle: orch?.taskTitle || null,
        };
      } else if (ownerBot) {
        affiliation = {
          ownerKind: 'bot',
          ownerId: ownerBot.id,
          ownerBotId: ownerBot.id,
          ownerName: ownerBot.name,
          parentSessionId: `bot:${ownerBot.id}`,
          groupId: `bot:${ownerBot.id}`,
          taskId: null,
          dispatchId: null,
          dispatchStatus: null,
          taskTitle: null,
        };
      }

      const conv = {
        entityKind: 'session',
        isResident: false,
        paneKey,
        surfaceKind: parsed.kind,
        sessionId: parsed.sessionId,
        tabId,
        termTabId,
        leafId: parsed.leafId,
        groupId: matchedUnified?.groupId || null,
        worktreeId,
        projectId: repo?.id || folder?.id || worktreeId,
        projectName: repo?.displayName || folder?.displayName || wt?.displayName || 'Workspace',
        worktreeName: wt?.displayName || folder?.displayName || '',
        projectColor: ownerBot?.avatarColor || repo?.badgeColor || null,
        label:
          sanitizeTargetText(
            cleanCandidateTitle(orch?.displayName) ||
              cleanCandidateTitle(orch?.taskTitle) ||
              cleanCandidateTitle(matchedUnified?.customLabel) ||
              cleanCandidateTitle(matchedUnified?.customTitle) ||
              cleanCandidateTitle(matchedUnified?.label) ||
              cleanCandidateTitle(matchedTerm?.customTitle) ||
              cleanCandidateTitle(matchedTerm?.generatedTitle) ||
              cleanCandidateTitle(matchedTerm?.title) ||
              cleanCandidateTitle(entry.terminalTitle) ||
              cleanPromptToTaskSummary(entry.prompt || '') ||
              '',
            48
          ) || agentType,
        agentType,
        species,
        model,
        activeSubagentCount: activeSubagents.length,
        activeSubagents,
        affiliation,
        entry,
      };

      const containerEl = findMountedContainerForConv(doc, conv);
      const structuredStatus =
        parsed.sessionId && opts.structuredStatusBySessionId
          ? opts.structuredStatusBySessionId.get(parsed.sessionId) || null
          : null;
      const reasoningRecord =
        parsed.sessionId && opts.reasoningBySessionId
          ? opts.reasoningBySessionId.get(parsed.sessionId) || null
          : null;
      const cachedTurnTask =
        parsed.sessionId && opts.turnTaskCacheBySid
          ? opts.turnTaskCacheBySid.get(parsed.sessionId) || null
          : null;
      const isTerminalSurface = parsed.kind === 'terminal';
      const runtimeTerminalTitle = isTerminalSurface
        ? resolveRuntimeTerminalTitle(state, tabId, termTabId, parsed.leafId)
        : '';
      conv.phaseInfo = classifyWorkPhase(entry, containerEl, {
        surfaceKind: parsed.kind,
        allowApprovalTitle: isTerminalSurface,
        terminalTitle: runtimeTerminalTitle,
      });
      conv.activityDetail = extractLiveActivityDetail(entry, conv, containerEl, {
        structuredStatus,
        reasoningRecord,
        surfaceKind: parsed.kind,
        allowApprovalTitle: isTerminalSurface,
        terminalTitle: runtimeTerminalTitle,
      });
      conv.taskSummary = extractTaskSummary(conv, entry, state, { document: doc, structuredStatus });
      conv.sessionName = extractSessionName(conv, entry, state, { document: doc, structuredStatus });
      conv.turnTaskSummary = resolveTurnTaskSummaryForConv(conv, entry, {
        structuredStatus,
        reasoningRecord,
        cachedTurnTask,
        orch,
      });
      conv.recentTools = [];

      const turnKey = Number(entry.turnCompletedAt || entry.stateStartedAt || entry.updatedAt || 0);
      if (conv.phaseInfo && !conv.phaseInfo.turnKey && turnKey > 0) {
        conv.phaseInfo.turnKey = turnKey;
      }
      const ackTs = ackMap[paneKey];
      const manualUnread = Boolean(manualUnreadMap[paneKey]);
      const isAcknowledgedInOrca =
        !manualUnread &&
        typeof ackTs === 'number' &&
        ackTs > 0 &&
        (turnKey <= 0 || ackTs >= turnKey - 2000);
      conv.turnKey = turnKey;
      conv.ackTs = typeof ackTs === 'number' ? ackTs : null;
      conv.manualUnread = manualUnread;
      conv.isAcknowledgedInOrca = isAcknowledgedInOrca;
      conv.historicalRetired = false;

      // Fix 3: Direct chats inside a Bot's home folder collapse into that Bot's ONE permanent Resident Bot mascot!
      if (includeResidentBots && isDirectBotWorkspace && !isExtWorker) {
        const botKey = `bot:${ownerBot.id}`;
        collapsedPaneToBotKey.set(paneKey, botKey);
        directBotByPaneKey.set(paneKey, ownerBot);
        if (parsed.sessionId) directBotBySessionId.set(parsed.sessionId, ownerBot);
        if (absorbedPaneKeysOut) {
          if (isFn(absorbedPaneKeysOut.add)) absorbedPaneKeysOut.add(paneKey);
          else if (Array.isArray(absorbedPaneKeysOut)) absorbedPaneKeysOut.push(paneKey);
        }
        if (!directChatsByBotId.has(ownerBot.id)) directChatsByBotId.set(ownerBot.id, []);
        directChatsByBotId.get(ownerBot.id).push(conv);
        continue;
      }

      // Fix 1: Active tracking + Retired turn guard + Boot-time historical ghost filter for regular non-Bot sessions
      const phase = conv.phaseInfo?.phase || 'idle';
      if (phase === 'working' || phase === 'attention') {
        if (seenActivePaneKeys) seenActivePaneKeys.add(paneKey);
        if (retiredTurnKeys) retiredTurnKeys.delete(paneKey);
      } else if (manualUnread) {
        if (retiredTurnKeys) retiredTurnKeys.delete(paneKey);
      } else {
        // Retired turn guard: never re-spawn a previously retired session for the same or older turnKey
        if (retiredTurnKeys && retiredTurnKeys.has(paneKey)) {
          const prevRetiredTurn = Number(retiredTurnKeys.get(paneKey) || 0);
          if (turnKey <= 0 || turnKey <= prevRetiredTurn) {
            conv.historicalRetired = true;
            if (statsOut) statsOut.retiredSuppressed = (statsOut.retiredSuppressed || 0) + 1;
            continue;
          }
          retiredTurnKeys.delete(paneKey);
        }

        // Boot-time historical filter: already-acknowledged or stale completed/idle sessions do NOT spawn
        const neverObservedActive = !seenActivePaneKeys || !seenActivePaneKeys.has(paneKey);
        const sameClockScale = turnKey >= 1e11 || (hasExplicitBootAt && bootAtMs < 1e11);
        const isStaleEpoch = turnKey > 0 && sameClockScale && bootAtMs - turnKey > staleAgeMs;
        if (filterHistorical && neverObservedActive && (isAcknowledgedInOrca || isStaleEpoch)) {
          conv.historicalRetired = true;
          if (statsOut) statsOut.historicalFiltered = (statsOut.historicalFiltered || 0) + 1;
          continue;
        }
      }

      regularConvs.push(conv);
    }

    // Re-point any external worker whose parent pane / coordinator is a Bot direct chat (on ANY repo!)
    for (let i = 0; i < regularConvs.length; i += 1) {
      const c = regularConvs[i];
      if (!c.affiliation) continue;
      const cOrch = c.entry?.orchestration || orchMap[c.paneKey] || null;
      const parentBot = resolveDirectBotForParent(c.affiliation.parentSessionId, cOrch);
      if (parentBot) {
        const botKey = `bot:${parentBot.id}`;
        c.affiliation.ownerKind = 'bot';
        c.affiliation.ownerId = botKey;
        c.affiliation.ownerBotId = parentBot.id;
        c.affiliation.ownerName = parentBot.name || c.affiliation.ownerName;
        c.affiliation.parentSessionId = botKey;
        c.affiliation.groupId = cOrch?.orchestrationRunId || botKey;
      } else if (c.affiliation.parentSessionId && collapsedPaneToBotKey.has(c.affiliation.parentSessionId)) {
        const botKey = collapsedPaneToBotKey.get(c.affiliation.parentSessionId);
        const bId = botKey.slice(4);
        const stripId = (v) => String(v || '').trim().replace(/^bot:/i, '').replace(/^local\//i, '');
        const ownerB = activeBots.find((b) => stripId(b.id) === stripId(bId)) || null;
        c.affiliation.ownerKind = 'bot';
        c.affiliation.parentSessionId = botKey;
        c.affiliation.ownerId = botKey;
        c.affiliation.ownerBotId = ownerB?.id || bId;
        c.affiliation.ownerName = ownerB?.name || c.affiliation.ownerName || null;
        c.affiliation.groupId = cOrch?.orchestrationRunId || botKey;
      }

      // Defensive affiliation invariant: NEVER leave ownerKind degraded to 'user' when a bot:/parent reference exists!
      const pRef = String(c.affiliation.parentSessionId || '').trim();
      const oRef = String(c.affiliation.ownerId || '').trim();
      if (c.affiliation.ownerBotId || /^bot:/i.test(pRef) || /^bot:/i.test(oRef)) {
        c.affiliation.ownerKind = 'bot';
        if (!c.affiliation.ownerBotId) {
          const rawRef = /^bot:/i.test(pRef) ? pRef.slice(4) : oRef.slice(4);
          if (rawRef) c.affiliation.ownerBotId = rawRef;
        }
      } else if (pRef) {
        c.affiliation.ownerKind = 'session';
      }
    }

    const results = [];

    // Fix 3: Build ONE permanent Resident Bot entity for each non-paused Bot
    for (let i = 0; i < activeBots.length; i += 1) {
      const b = activeBots[i];
      const botKey = `bot:${b.id}`;
      const directList = directChatsByBotId.get(b.id) || [];
      const activeSessions = directList
        .filter((s) => s.phaseInfo?.phase === 'working' || s.phaseInfo?.phase === 'attention')
        .sort((a, z) => {
          const pa = a.phaseInfo?.phase === 'attention' ? 2 : 1;
          const pz = z.phaseInfo?.phase === 'attention' ? 2 : 1;
          if (pz !== pa) return pz - pa;
          return (z.turnKey || 0) - (a.turnKey || 0);
        });
      const primaryActive = activeSessions[0] || null;

      const homeSid = String(b.chatSessionId || b.homeChatSessionId || b.homeSessionId || '').trim();
      const homeDirectChat = homeSid ? directList.find((s) => s.sessionId === homeSid) || null : null;

      const botRawFid = b.folderWorkspaceId ? String(b.folderWorkspaceId).trim() : '';
      const botStrippedFid = stripWorkspacePrefix(botRawFid);
      const botPrefFid = botStrippedFid ? `folder:${botStrippedFid}` : '';
      const botUnified = botRawFid
        ? state.unifiedTabsByWorktree?.[botPrefFid] ||
          state.unifiedTabsByWorktree?.[botRawFid] ||
          state.unifiedTabsByWorktree?.[botStrippedFid] ||
          []
        : [];
      const botWorktreeKey = botRawFid
        ? state.unifiedTabsByWorktree?.[botPrefFid]
          ? botPrefFid
          : botRawFid
        : null;

      const buildIdleChatFromTab = (tab) => {
        if (!tab) return null;
        const idlePaneKey =
          tab.contentType === 'agent-session'
            ? `${STRUCTURED_PREFIX}${tab.entityId}:default`
            : `${tab.entityId}:default`;
        const idleSid = tab.entityId || null;
        const isHomeTab = Boolean(!homeSid || (idleSid && idleSid === homeSid));
        const idleAgentType = b.agent || b.launch?.agent || tab.agentSessionAgent || 'claude';
        const idleModel = resolveModelSync({
          entry: null,
          agentType: idleAgentType,
          state,
          paneKey: idlePaneKey,
          sessionId: idleSid,
          tabId: tab.id || null,
          ownerBot: b,
          modelCache,
          doc,
          preferBotLaunch: isHomeTab,
        });
        const idleStructuredStatus =
          idleSid && opts.structuredStatusBySessionId
            ? opts.structuredStatusBySessionId.get(idleSid) || null
            : null;
        const idleCachedTurnTask =
          idleSid && opts.turnTaskCacheBySid ? opts.turnTaskCacheBySid.get(idleSid) || null : null;
        return {
          paneKey: idlePaneKey,
          surfaceKind: tab.contentType === 'agent-session' ? 'structured' : 'terminal',
          sessionId: idleSid,
          tabId: tab.id || null,
          termTabId: tab.contentType === 'terminal' ? tab.entityId : null,
          leafId: null,
          groupId: tab.groupId || null,
          worktreeId: botWorktreeKey,
          agentType: idleAgentType,
          model: idleModel || '',
          sessionName: extractSessionName(
            {
              surfaceKind: tab.contentType === 'agent-session' ? 'structured' : 'terminal',
              sessionId: idleSid,
              tabId: tab.id || null,
              worktreeId: botWorktreeKey,
            },
            null,
            state,
            {
              document: doc,
              structuredStatus: idleStructuredStatus,
              fallbackName: tab.customLabel || tab.customTitle || tab.label || tab.title || 'Home',
            }
          ),
          turnTaskSummary: idleCachedTurnTask?.summary
            ? sanitizeTargetText(idleCachedTurnTask.summary, 56)
            : summarizeTurnTask(idleStructuredStatus?.latestPrompt || ''),
        };
      };

      // Orca v1.4.301 (#61736): switching bots restores the bot workspace's last active tab
      // (side chat or Home) via selectActiveTabForWorktree; fall back to Home on v1.4.287-v1.4.299 or cold start.
      const rawLastActiveBotTab = botRawFid
        ? selectActiveTabForWorktree(state, [botPrefFid, botRawFid, botStrippedFid])
        : null;
      const lastActiveBotTab =
        rawLastActiveBotTab &&
        (rawLastActiveBotTab.contentType === 'agent-session' || rawLastActiveBotTab.contentType === 'terminal') &&
        !/structworker_/i.test(String(rawLastActiveBotTab.entityId || ''))
          ? rawLastActiveBotTab
          : null;
      const lastActiveDirectChat = lastActiveBotTab
        ? directList.find(
            (s) =>
              (lastActiveBotTab.id && s.tabId === lastActiveBotTab.id) ||
              (lastActiveBotTab.contentType === 'agent-session' &&
                lastActiveBotTab.entityId &&
                s.sessionId === lastActiveBotTab.entityId)
          ) || null
        : null;

      let primaryIdleChat = null;
      if (lastActiveDirectChat) {
        primaryIdleChat = lastActiveDirectChat;
      } else if (lastActiveBotTab) {
        primaryIdleChat = buildIdleChatFromTab(lastActiveBotTab);
      } else if (directList.length > 0) {
        const sortedAll = [...directList].sort((a, z) => (z.turnKey || 0) - (a.turnKey || 0));
        primaryIdleChat = homeDirectChat || sortedAll[0];
      } else if (botUnified.length > 0) {
        const firstTab =
          (homeSid ? botUnified.find((t) => t && t.contentType === 'agent-session' && t.entityId === homeSid) : null) ||
          botUnified.find(
            (t) =>
              t &&
              t.contentType === 'agent-session' &&
              !/structworker_/i.test(String(t.entityId || ''))
          ) ||
          botUnified.find((t) => t && t.contentType === 'terminal') ||
          null;
        primaryIdleChat = buildIdleChatFromTab(firstTab);
      }

      // Stage 7: Permanent Resident Bot big crystal ALWAYS reflects its Home / Primary Chat model (even when idle or running sub-chats!)
      const primaryIdleIsHome =
        Boolean(primaryIdleChat) && (!homeSid || primaryIdleChat.sessionId === homeSid);
      let launchConfigHomeModel = '';
      if (state.agentLaunchConfigByPaneKey && typeof state.agentLaunchConfigByPaneKey === 'object') {
        const candidateKeys = [];
        if (homeSid) {
          const prefix = `${STRUCTURED_PREFIX}${homeSid}:`;
          for (const k of Object.keys(state.agentLaunchConfigByPaneKey)) {
            if (k === homeSid || k.startsWith(prefix)) candidateKeys.push(k);
          }
        }
        if (primaryIdleIsHome && primaryIdleChat?.paneKey && !candidateKeys.includes(primaryIdleChat.paneKey)) {
          candidateKeys.push(primaryIdleChat.paneKey);
        }
        const botHomeAgent = String(b.agent || b.launch?.agent || '').trim().toLowerCase();
        for (let ci = 0; ci < candidateKeys.length; ci += 1) {
          const rec = state.agentLaunchConfigByPaneKey[candidateKeys[ci]];
          const recAgent = String(rec?.agent || rec?.launchConfig?.agent || '').trim().toLowerCase();
          if (botHomeAgent && recAgent && recAgent !== botHomeAgent) continue;
          const lm = rec?.launchConfig?.model;
          if (typeof lm === 'string' && lm.trim()) {
            launchConfigHomeModel = lm.trim();
            break;
          }
        }
      }
      const cachedHomeModel =
        (homeSid && modelCache?.get(homeSid)) ||
        (primaryIdleIsHome && primaryIdleChat?.sessionId && modelCache?.get(primaryIdleChat.sessionId)) ||
        '';
      const botHomeAgentNorm = String(b.agent || b.launch?.agent || '').trim().toLowerCase();
      const homeDirectAgentNorm = String(homeDirectChat?.agentType || '').trim().toLowerCase();
      const homeDirectMatchesBot =
        !botHomeAgentNorm ||
        !homeDirectAgentNorm ||
        homeDirectAgentNorm === 'unknown' ||
        homeDirectAgentNorm === botHomeAgentNorm;
      const homeDirectLiveModel =
        homeDirectMatchesBot && homeDirectChat?.entry?.model
          ? sanitizeResolvedModelLabel(homeDirectChat.entry.model)
          : null;
      const botConfiguredModel = sanitizeResolvedModelLabel(
        b.launch?.model || b.launch?.options?.model || b.model
      );
      const homeModel =
        homeDirectLiveModel ||
        botConfiguredModel ||
        (homeDirectMatchesBot ? homeDirectChat?.model : '') ||
        (primaryIdleIsHome ? primaryIdleChat?.model : '') ||
        launchConfigHomeModel ||
        cachedHomeModel ||
        primaryIdleChat?.model ||
        primaryActive?.model ||
        '';

      const jumpTarget = primaryActive || primaryIdleChat || null;
      const botAgentType = b.agent || b.launch?.agent || jumpTarget?.agentType || 'claude';
      const botSpecies = resolveAgentSpecies(botAgentType);
      const rawFid = b.folderWorkspaceId ? String(b.folderWorkspaceId).trim() : '';
      const strippedFid = stripWorkspacePrefix(rawFid);
      const botWorktreeId =
        jumpTarget?.worktreeId ||
        (rawFid
          ? foldersById.has(`folder:${strippedFid}`)
            ? `folder:${strippedFid}`
            : rawFid
          : null);
      const botName = b.name || b.displayName || b.id;
      const botHomeSid = homeSid || primaryIdleChat?.sessionId || primaryActive?.sessionId || null;
      const botTargetSid = jumpTarget?.sessionId || botHomeSid;
      const botSessionName =
        sanitizeTargetText(
          primaryActive?.sessionName ||
            primaryIdleChat?.sessionName ||
            (botHomeSid && opts.structuredStatusBySessionId?.get(botHomeSid)?.conversationName) ||
            'Home',
          44
        ) || 'Home';
      const botCachedTurnTask =
        (botTargetSid && opts.turnTaskCacheBySid?.get(botTargetSid)?.summary) ||
        (botHomeSid && opts.turnTaskCacheBySid?.get(botHomeSid)?.summary) ||
        '';
      const botTurnTaskSummary =
        primaryActive?.turnTaskSummary ||
        (botCachedTurnTask ? sanitizeTargetText(botCachedTurnTask, 56) : '') ||
        primaryIdleChat?.turnTaskSummary ||
        '';

      results.push({
        entityKind: 'bot-resident',
        isResident: true,
        botId: b.id,
        botName,
        paneKey: botKey,
        surfaceKind: jumpTarget?.surfaceKind || 'structured',
        sessionId: botKey,
        homeSessionId: botHomeSid,
        jumpSessionId: jumpTarget?.sessionId || null,
        jumpPaneKey: jumpTarget?.paneKey || null,
        tabId: jumpTarget?.tabId || null,
        termTabId: jumpTarget?.termTabId || null,
        leafId: jumpTarget?.leafId || null,
        groupId: jumpTarget?.groupId || null,
        worktreeId: botWorktreeId,
        projectId: rawFid || botKey,
        projectName: botName,
        worktreeName: botName,
        projectColor: b.avatarColor || null,
        label: `Bot · ${botName}`,
        agentType: botAgentType,
        species: botSpecies,
        model: homeModel,
        activeSubagentCount: activeSessions.reduce((acc, s) => acc + (s.activeSubagentCount || 0), 0),
        activeSubagents: primaryActive?.activeSubagents || [],
        activeBotSessions: activeSessions.map((s) => ({
          paneKey: s.paneKey,
          sessionId: s.sessionId,
          tabId: s.tabId,
          worktreeId: s.worktreeId,
          model: s.model,
          agent: s.agentType,
          agentType: s.agentType,
          species: s.species,
          phaseInfo: s.phaseInfo,
          activityDetail: s.activityDetail,
          taskSummary: s.taskSummary,
          sessionName: s.sessionName,
          turnTaskSummary: s.turnTaskSummary,
        })),
        directChatCount: directList.length,
        directPaneKeys: directList.map((s) => s.paneKey),
        jumpTargetConv: jumpTarget,
        affiliation: {
          ownerKind: 'bot-resident',
          ownerId: b.id,
          ownerBotId: b.id,
          ownerName: botName,
          parentSessionId: null,
          groupId: botKey,
          taskId: null,
          dispatchId: null,
          dispatchStatus: null,
          taskTitle: null,
        },
        phaseInfo: primaryActive
          ? primaryActive.phaseInfo
          : { phase: 'idle', subPhase: 'idle', turnKey: 0 },
        activityDetail: primaryActive ? primaryActive.activityDetail : null,
        taskSummary: primaryActive ? primaryActive.taskSummary : '',
        sessionName: botSessionName,
        turnTaskSummary: botTurnTaskSummary,
        recentTools: primaryActive ? primaryActive.recentTools : [],
        entry: primaryActive?.entry || null,
        turnKey: primaryActive?.turnKey || 0,
        ackTs: null,
        manualUnread: false,
        isAcknowledgedInOrca: false,
        historicalRetired: false,
      });
    }

    for (let i = 0; i < regularConvs.length; i += 1) {
      results.push(regularConvs[i]);
    }

    return results;
  }

  // ============================================================================
  // 7. Visible Active PaneKeys, Last-Active Tab Selection (#61736) & Reviewed-Session Tracker
  // ============================================================================

  // Mirrors Orca v1.4.301 (#61736) selectActiveTabForWorktree while remaining 100% compatible
  // with both TabGroup[] arrays (real Orca) and legacy plain-object maps + folder: prefix variants.
  function selectActiveTabForWorktree(state, worktreeIdOrCandidates) {
    if (!state || typeof state !== 'object') return null;
    const rawList = Array.isArray(worktreeIdOrCandidates)
      ? worktreeIdOrCandidates
      : [worktreeIdOrCandidates];
    const candidates = [];
    for (let i = 0; i < rawList.length; i += 1) {
      const raw = String(rawList[i] || '').trim();
      if (!raw) continue;
      if (!candidates.includes(raw)) candidates.push(raw);
      const stripped = stripWorkspacePrefix(raw);
      if (stripped && !candidates.includes(stripped)) candidates.push(stripped);
      const prefixed = stripped ? `folder:${stripped}` : '';
      if (prefixed && !candidates.includes(prefixed)) candidates.push(prefixed);
    }
    for (let i = 0; i < candidates.length; i += 1) {
      const key = candidates[i];
      const tabs = state.unifiedTabsByWorktree?.[key];
      if (!Array.isArray(tabs) || tabs.length === 0) continue;
      let activeTabId = null;
      const groups = state.groupsByWorktree?.[key];
      const activeGroupId = state.activeGroupIdByWorktree?.[key];
      if (Array.isArray(groups)) {
        const grp =
          (activeGroupId ? groups.find((g) => g && g.id === activeGroupId) : null) ||
          (groups.length === 1 ? groups[0] : groups.find((g) => g && g.activeTabId)) ||
          groups[0];
        if (grp?.activeTabId) activeTabId = grp.activeTabId;
      } else if (groups && typeof groups === 'object') {
        const grp =
          (activeGroupId ? groups[activeGroupId] : null) ||
          Object.values(groups).find((g) => g && g.activeTabId);
        if (grp?.activeTabId) activeTabId = grp.activeTabId;
      }
      if (!activeTabId && state.activeTabIdByWorktree?.[key]) {
        activeTabId = state.activeTabIdByWorktree[key];
      }
      if (activeTabId) {
        const matched = tabs.find((t) => t && t.id === activeTabId);
        if (matched) return matched;
      }
    }
    return null;
  }

  function getVisibleActivePaneKeys(store) {
    const visible = new Set();
    if (!store || !isFn(store.getState)) return visible;
    const s = store.getState();
    if (!s || s.activeView !== 'terminal' || !s.activeWorktreeId) return visible;

    const wtId = s.activeWorktreeId;
    const groups = s.groupsByWorktree?.[wtId] || {};
    const unifiedTabs = s.unifiedTabsByWorktree?.[wtId] || [];
    const tabById = new Map(unifiedTabs.map((t) => [t.id, t]));

    const activeTabIds = new Set();
    for (const g of Object.values(groups)) {
      if (g && g.activeTabId) activeTabIds.add(g.activeTabId);
    }
    if (activeTabIds.size === 0 && s.activeTabId) activeTabIds.add(s.activeTabId);

    const statusKeys =
      s.agentStatusByPaneKey && isFn(s.agentStatusByPaneKey.keys)
        ? Array.from(s.agentStatusByPaneKey.keys())
        : Object.keys(s.agentStatusByPaneKey || {});

    for (const tid of activeTabIds) {
      const ut = tabById.get(tid);
      if (ut && ut.contentType === 'agent-session') {
        const prefix = `${STRUCTURED_PREFIX}${ut.entityId}:`;
        for (let i = 0; i < statusKeys.length; i += 1) {
          if (statusKeys[i].startsWith(prefix)) visible.add(statusKeys[i]);
        }
      } else {
        const termTabId = ut?.entityId || tid;
        const layout = s.terminalLayoutsByTabId?.[termTabId];
        if (layout && layout.ptyIdsByLeafId && typeof layout.ptyIdsByLeafId === 'object') {
          for (const leafId of Object.keys(layout.ptyIdsByLeafId)) {
            visible.add(`${termTabId}:${leafId}`);
          }
        } else if (layout && layout.activeLeafId) {
          visible.add(`${termTabId}:${layout.activeLeafId}`);
        }
      }
    }
    return visible;
  }

  function isOverlayScrolledToBottom(doc, conv) {
    const rawTid = resolveDomTabId(conv);
    if (!doc || !rawTid || !isFn(doc.querySelector)) return false;
    const tid = cssEscape(rawTid);
    if (conv.surfaceKind === 'structured') {
      const overlay = safeTry(() =>
        doc.querySelector(`[data-structured-agent-session-overlay-tab-id="${tid}"]`)
      );
      if (!overlay) return false;
      const jumpLatest = safeTry(() => overlay.querySelector('[data-native-chat-jump-latest]'));
      if (jumpLatest) {
        const jr = safeTry(() => jumpLatest.getBoundingClientRect?.());
        if (!jr || (jr.width > 0 && jr.height > 0)) return false;
      }
      const scroller = safeTry(() => overlay.querySelector('[data-native-chat-scroll]'));
      if (!scroller) return false;
      return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 48;
    }
    const termViewport = safeTry(() =>
      doc.querySelector(`[data-terminal-overlay-tab-id="${tid}"] .xterm-viewport`)
    );
    if (!termViewport) return false;
    return termViewport.scrollHeight - termViewport.scrollTop - termViewport.clientHeight <= 48;
  }

  function isOverlayRectVisible(doc, conv) {
    const rawTid = resolveDomTabId(conv);
    if (!doc || !rawTid || !isFn(doc.querySelector)) return true;
    const tid = cssEscape(rawTid);
    const sel =
      conv.surfaceKind === 'structured'
        ? `[data-structured-agent-session-overlay-tab-id="${tid}"]`
        : `[data-terminal-overlay-tab-id="${tid}"]`;
    const overlay = safeTry(() => doc.querySelector(sel));
    if (!overlay) {
      // If document has no overlay containers mounted at all (e.g. unit test), trust visiblePaneKeys
      const anyOverlay = safeTry(() =>
        doc.querySelector('[data-structured-agent-session-overlay-tab-id], [data-terminal-overlay-tab-id]')
      );
      return !anyOverlay;
    }
    const r = safeTry(() => overlay.getBoundingClientRect?.());
    return Boolean(r && r.width > 0 && r.height > 0);
  }

  function createReviewedSessionTracker(opts = {}) {
    const reviewDwellMs = Math.max(200, Number(opts.reviewDwellMs) || 2500);
    const ackReviewDwellMs = Math.max(200, Number(opts.ackReviewDwellMs) || 1200);
    const minAckSwitchDwellMs = Math.max(50, Number(opts.minAckSwitchDwellMs) || 200);
    const atBottomHoldMs = Math.max(100, Number(opts.atBottomHoldMs) || 600);
    const clickRevealMs = Math.max(100, Number(opts.clickRevealMs) || 400);
    const domProbeIntervalMs = Math.max(50, Number(opts.domProbeIntervalMs) || 200);
    const doc = opts.document || (typeof document !== 'undefined' ? document : null);
    const onReviewed = isFn(opts.onReviewed) ? opts.onReviewed : null;
    const onManuallyUnread = isFn(opts.onManuallyUnread) ? opts.onManuallyUnread : null;
    const resolveVisibleKeys = isFn(opts.getVisibleActivePaneKeys)
      ? opts.getVisibleActivePaneKeys
      : getVisibleActivePaneKeys;

    let windowActive = opts.windowActive !== false;
    let domProbeAccumMs = domProbeIntervalMs; // probe immediately on first unreviewed tick
    const stats = {
      visiblePaneKeyCalls: 0,
      domProbeCalls: 0,
    };
    // paneKey -> { turnKey, reviewed, dwellMs, maxFocusedDwellMs, wasFocused, bottomHoldMs, clickedAtMs, clickVisibleMs, lastManualUnreadToken, cachedOverlayVis, cachedAtBottom }
    const records = new Map();

    function isPaneAckedInStore(store, paneKey, turnKey) {
      if (!store || !isFn(store.getState)) return false;
      const st = store.getState();
      if (!st) return false;
      if (st.manuallyUnreadTurnsByPaneKey && st.manuallyUnreadTurnsByPaneKey[paneKey]) return false;
      const ackTs = st.acknowledgedAgentsByPaneKey?.[paneKey];
      if (typeof ackTs !== 'number' || ackTs <= 0) return false;
      const tk = Number(turnKey || 0);
      return tk <= 0 || ackTs >= tk - 2000;
    }

    function getOrCreate(paneKey, turnKey) {
      let rec = records.get(paneKey);
      if (!rec) {
        rec = {
          turnKey: turnKey ?? 0,
          reviewed: false,
          dwellMs: 0,
          maxFocusedDwellMs: 0,
          wasFocused: false,
          bottomHoldMs: 0,
          clickedAtMs: -1,
          clickVisibleMs: 0,
          lastManualUnreadToken: null,
          cachedOverlayVis: null,
          cachedAtBottom: false,
        };
        records.set(paneKey, rec);
        domProbeAccumMs = domProbeIntervalMs;
      } else if (turnKey != null && turnKey !== rec.turnKey) {
        // Brand-new completed turn resets review state
        rec.turnKey = turnKey;
        rec.reviewed = false;
        rec.dwellMs = 0;
        rec.maxFocusedDwellMs = 0;
        rec.wasFocused = false;
        rec.bottomHoldMs = 0;
        rec.clickedAtMs = -1;
        rec.clickVisibleMs = 0;
        rec.cachedOverlayVis = null;
        rec.cachedAtBottom = false;
        domProbeAccumMs = domProbeIntervalMs;
      }
      return rec;
    }

    function hasUnreviewed() {
      for (const rec of records.values()) {
        if (!rec.reviewed) return true;
      }
      return false;
    }

    function isContextReviewable() {
      if (!windowActive) return false;
      if (doc) {
        if (doc.hidden || doc.visibilityState === 'hidden') return false;
        if (doc.body) {
          if (
            safeTry(() => doc.body.hasAttribute('data-modal-overlay-open')) ||
            safeTry(() => doc.body.hasAttribute('data-onboarding-overlay-open'))
          ) {
            return false;
          }
        }
      }
      return true;
    }

    function markReviewed(paneKey, reason) {
      const rec = records.get(paneKey);
      if (!rec || rec.reviewed) return false;
      rec.reviewed = true;
      if (onReviewed) safeTry(() => onReviewed(paneKey, { turnKey: rec.turnKey, reason }));
      return true;
    }

    function syncManualUnreadFromStore(store) {
      if (records.size === 0 || !store || !isFn(store.getState)) return;
      const manualMap = store.getState()?.manuallyUnreadTurnsByPaneKey;
      if (!manualMap || typeof manualMap !== 'object') return;
      for (const [paneKey, rec] of records.entries()) {
        const token = manualMap[paneKey];
        if (token && token !== rec.lastManualUnreadToken) {
          rec.lastManualUnreadToken = token;
          const wasReviewed = rec.reviewed;
          rec.reviewed = false;
          rec.dwellMs = 0;
          rec.maxFocusedDwellMs = 0;
          rec.wasFocused = false;
          rec.bottomHoldMs = 0;
          rec.clickedAtMs = -1;
          rec.clickVisibleMs = 0;
          rec.cachedOverlayVis = null;
          rec.cachedAtBottom = false;
          domProbeAccumMs = domProbeIntervalMs;
          if (wasReviewed && onManuallyUnread) {
            safeTry(() => onManuallyUnread(paneKey, { token }));
          }
        }
      }
    }

    function registerCompletedTurn(paneKey, turnKey) {
      if (!paneKey) return null;
      return getOrCreate(paneKey, turnKey);
    }

    function clearTurn(paneKey) {
      records.delete(paneKey);
    }

    function notifyMascotClick(paneKey, nowMs = Date.now()) {
      const rec = records.get(paneKey);
      if (!rec || rec.reviewed) return false;
      rec.clickedAtMs = nowMs;
      rec.clickVisibleMs = 0;
      domProbeAccumMs = domProbeIntervalMs;
      return true;
    }

    function notifyScroll(paneKey, conv, store) {
      const rec = records.get(paneKey);
      if (!rec || rec.reviewed) return false;
      if (!isContextReviewable()) return false;
      stats.visiblePaneKeyCalls += 1;
      const visibleSet = resolveVisibleKeys(store);
      if (!visibleSet.has(paneKey)) return false;
      stats.domProbeCalls += 1;
      if (!isOverlayRectVisible(doc, conv)) return false;
      if (isOverlayScrolledToBottom(doc, conv)) {
        return markReviewed(paneKey, 'scroll_to_bottom');
      }
      return false;
    }

    function tick(dtMs, store, convByPaneKey) {
      if (records.size === 0) return [];
      syncManualUnreadFromStore(store);
      // P1-1 short-circuit: 0 allocations & 0 visible-key/DOM probes when 0 unreviewed sessions exist
      if (!hasUnreviewed()) return [];

      const stepMs = Math.max(0, Number(dtMs) || 0);
      if (stepMs <= 0) return [];
      if (!isContextReviewable()) return [];

      domProbeAccumMs += stepMs;
      const shouldProbeDom = domProbeAccumMs >= domProbeIntervalMs;
      if (shouldProbeDom) domProbeAccumMs = 0;

      stats.visiblePaneKeyCalls += 1;
      const visibleSet = resolveVisibleKeys(store);
      const newlyReviewed = [];

      for (const [paneKey, rec] of records.entries()) {
        if (rec.reviewed) continue;
        const conv = convByPaneKey ? convByPaneKey.get(paneKey) : null;
        const inActivePane = visibleSet.has(paneKey);
        const orcaAcked = isPaneAckedInStore(store, paneKey, rec.turnKey);

        if (!inActivePane) {
          // If user viewed this pane (>= 200ms, blocking accidental rapid tab flicks) and Orca acknowledged it,
          // switching away confirms review cleanly!
          if (rec.wasFocused && rec.maxFocusedDwellMs >= minAckSwitchDwellMs && orcaAcked) {
            if (markReviewed(paneKey, 'orca_ack_switch')) newlyReviewed.push(paneKey);
            continue;
          }
          if (rec.dwellMs < minAckSwitchDwellMs) {
            rec.dwellMs = 0;
          }
          rec.cachedOverlayVis = false;
          rec.cachedAtBottom = false;
          rec.bottomHoldMs = 0;
          continue;
        }

        if (shouldProbeDom || rec.cachedOverlayVis === null) {
          stats.domProbeCalls += 1;
          rec.cachedOverlayVis = isOverlayRectVisible(doc, conv);
          rec.cachedAtBottom = rec.cachedOverlayVis && conv ? isOverlayScrolledToBottom(doc, conv) : false;
        }

        if (!rec.cachedOverlayVis) {
          rec.bottomHoldMs = 0;
          continue;
        }

        rec.wasFocused = true;
        rec.dwellMs += stepMs;
        if (rec.dwellMs > rec.maxFocusedDwellMs) rec.maxFocusedDwellMs = rec.dwellMs;

        if (rec.dwellMs >= reviewDwellMs) {
          if (markReviewed(paneKey, 'dwell')) newlyReviewed.push(paneKey);
          continue;
        }

        if (orcaAcked && rec.dwellMs >= ackReviewDwellMs) {
          if (markReviewed(paneKey, 'orca_ack_dwell')) newlyReviewed.push(paneKey);
          continue;
        }

        if (rec.clickedAtMs >= 0) {
          rec.clickVisibleMs += stepMs;
          if (rec.clickVisibleMs >= (orcaAcked ? Math.min(clickRevealMs, 200) : clickRevealMs)) {
            if (markReviewed(paneKey, 'mascot_click')) newlyReviewed.push(paneKey);
            continue;
          }
        }

        if (rec.cachedAtBottom) {
          rec.bottomHoldMs += stepMs;
          if (rec.bottomHoldMs >= atBottomHoldMs) {
            if (markReviewed(paneKey, 'at_bottom_hold')) newlyReviewed.push(paneKey);
            continue;
          }
        } else {
          rec.bottomHoldMs = 0;
        }
      }

      return newlyReviewed;
    }

    function isReviewed(paneKey) {
      return Boolean(records.get(paneKey)?.reviewed);
    }

    function setWindowActive(active) {
      windowActive = Boolean(active);
    }

    function getRecord(paneKey) {
      const r = records.get(paneKey);
      return r ? { ...r } : null;
    }

    function clear() {
      records.clear();
    }

    return {
      registerCompletedTurn,
      clearTurn,
      hasUnreviewed,
      notifyMascotClick,
      notifyScroll,
      syncManualUnreadFromStore,
      tick,
      isReviewed,
      setWindowActive,
      getRecord,
      getStats: () => ({ ...stats }),
      clear,
    };
  }

  // ============================================================================
  // 8. 1-Click Jump to Conversation (Direct Store Primary + PointerDown Fallback)
  //    NEVER calls popout-gated window.api.dashboard.revealAgent!
  // ============================================================================

  function createPrimaryPointerEvent(win, type) {
    const PE = win?.PointerEvent || (typeof PointerEvent !== 'undefined' ? PointerEvent : null);
    if (isFn(PE)) {
      return new PE(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        pointerType: 'mouse',
      });
    }
    const Ev = win?.Event || (typeof Event !== 'undefined' ? Event : null);
    if (isFn(Ev)) {
      const e = new Ev(type, { bubbles: true, cancelable: true });
      e.button = 0;
      e.pointerType = 'mouse';
      return e;
    }
    return { type, bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' };
  }

  async function jumpToConversationViaDom(conv, opts = {}) {
    const doc = opts.document || (typeof document !== 'undefined' ? document : null);
    const win = opts.window || doc?.defaultView || (typeof window !== 'undefined' ? window : G);
    if (!conv || !doc || !isFn(doc.querySelector)) return false;

    const activateTabEl = (el) => {
      if (!el) return false;
      if (isFn(el.dispatchEvent)) {
        safeTry(() => el.dispatchEvent(createPrimaryPointerEvent(win, 'pointerdown')));
        safeTry(() => el.dispatchEvent(createPrimaryPointerEvent(win, 'pointerup')));
      }
      if (isFn(el.click)) safeTry(() => el.click());
      return true;
    };

    const { worktreeId, sessionId } = conv;
    const domTabId = resolveDomTabId(conv);
    const botChatCandidates = [];
    if (conv.isResident) {
      if (conv.jumpSessionId) botChatCandidates.push(conv.jumpSessionId);
      if (conv.homeSessionId && !botChatCandidates.includes(conv.homeSessionId)) {
        botChatCandidates.push(conv.homeSessionId);
      }
    } else if (sessionId) {
      botChatCandidates.push(sessionId);
    }

    if (domTabId) {
      const existingTab = safeTry(() =>
        doc.querySelector(`[data-testid="sortable-tab"][data-tab-id="${cssEscape(domTabId)}"]`)
      );
      if (existingTab) return activateTabEl(existingTab);
    }

    const tryClickBotEntryCard = () => {
      if (!conv.isResident) return false;
      const botListEl = safeTry(() => doc.querySelector('[data-bot-sidebar-list]')) || null;
      const botEntryCard = findBotSidebarEntryCard(botListEl, {
        botId: conv.botId || conv.affiliation?.ownerBotId || '',
        botName: conv.botName || conv.projectName || '',
        sessionId: conv.jumpSessionId || conv.homeSessionId || '',
        directSessionIds: botChatCandidates,
      });
      if (botEntryCard) {
        if (isFn(botEntryCard.click)) safeTry(() => botEntryCard.click());
        return true;
      }
      return false;
    };

    // #61736: when a Resident Bot's last active tab is a terminal tab, clicking the Bot entry card
    // restores that terminal tab directly instead of jumping back to Home Chat via [data-bot-sidebar-chat].
    if (conv.isResident && conv.surfaceKind === 'terminal') {
      if (tryClickBotEntryCard()) return true;
    }

    for (let bi = 0; bi < botChatCandidates.length; bi += 1) {
      const sid = String(botChatCandidates[bi] || '').trim();
      if (!sid) continue;
      const botChat = safeTry(() =>
        doc.querySelector(`[data-bot-sidebar-list] [data-bot-sidebar-chat="${cssEscape(sid)}"]`)
      );
      if (botChat) {
        if (isFn(botChat.click)) safeTry(() => botChat.click());
        return true;
      }
    }

    if (tryClickBotEntryCard()) return true;

    if (!worktreeId) return false;
    const rawWt = String(worktreeId).trim();
    const strippedWt = stripWorkspacePrefix(rawWt);
    const wtCands = [rawWt];
    if (strippedWt && !wtCands.includes(strippedWt)) wtCands.push(strippedWt);
    if (strippedWt && !wtCands.includes(`folder:${strippedWt}`)) wtCands.push(`folder:${strippedWt}`);
    let wtCard = null;
    for (let wi = 0; wi < wtCands.length; wi += 1) {
      wtCard =
        safeTry(() =>
          doc.querySelector(
            `[data-worktree-sidebar] [data-worktree-id="${cssEscape(wtCands[wi])}"] [data-worktree-card-surface]`
          )
        ) ||
        safeTry(() =>
          doc.querySelector(`[data-worktree-sidebar] [data-worktree-id="${cssEscape(wtCands[wi])}"]`)
        );
      if (wtCard) break;
    }
    if (!wtCard) {
      const botListEl = safeTry(() => doc.querySelector('[data-bot-sidebar-list]')) || null;
      wtCard = findBotSidebarLineForWorktree(botListEl, wtCands);
    }
    if (!wtCard) return false;
    if (isFn(wtCard.click)) safeTry(() => wtCard.click());

    const raf = isFn(win?.requestAnimationFrame)
      ? (fn) => win.requestAnimationFrame(fn)
      : (fn) => setTimeout(fn, 16);
    await new Promise((resolve) => raf(() => raf(resolve)));

    if (domTabId) {
      const mountedTab = safeTry(() =>
        doc.querySelector(`[data-testid="sortable-tab"][data-tab-id="${cssEscape(domTabId)}"]`)
      );
      if (mountedTab) return activateTabEl(mountedTab);
    }
    return true;
  }

  async function jumpToConversation(store, conv, opts = {}) {
    if (!conv) return false;
    const doc = opts.document || (typeof document !== 'undefined' ? document : null);
    const win = opts.window || doc?.defaultView || (typeof window !== 'undefined' ? window : G);
    const raf = isFn(win?.requestAnimationFrame)
      ? (fn) => win.requestAnimationFrame(fn)
      : (fn) => setTimeout(fn, 0);

    // Strategy A: Direct Zustand store actions (Primary)
    if (store && isFn(store.getState)) {
      const s = store.getState();
      if (s) {
        const { worktreeId, tabId, leafId, sessionId, surfaceKind } = conv;
        const targetSessionId = conv.isResident
          ? conv.jumpSessionId || conv.homeSessionId || null
          : sessionId;

        if (s.activeView !== 'terminal' && isFn(s.setActiveView)) {
          s.setActiveView('terminal');
        }

        if (worktreeId && s.activeWorktreeId !== worktreeId) {
          const wtStripped = stripWorkspacePrefix(worktreeId);
          const matchedFolder = (s.folderWorkspaces || []).find(
            (f) => f && (f.id === worktreeId || stripWorkspacePrefix(f.id) === wtStripped)
          );
          if (matchedFolder && isFn(s.setActiveFolderWorkspace)) {
            s.setActiveFolderWorkspace(matchedFolder.id);
          } else if (isFn(s.setActiveWorktree)) {
            s.setActiveWorktree(worktreeId);
          }
        }

        const s2 = store.getState();
        const wtStripped2 = stripWorkspacePrefix(worktreeId);
        const unified =
          (worktreeId && s2?.unifiedTabsByWorktree?.[worktreeId]) ||
          (wtStripped2 && s2?.unifiedTabsByWorktree?.[`folder:${wtStripped2}`]) ||
          (wtStripped2 && s2?.unifiedTabsByWorktree?.[wtStripped2]) ||
          [];
        const targetUnified = unified.find((t) =>
          surfaceKind === 'structured'
            ? t.contentType === 'agent-session' && (t.id === tabId || (targetSessionId && t.entityId === targetSessionId))
            : t.id === tabId || (t.contentType === 'terminal' && t.entityId === tabId)
        );

        if (surfaceKind === 'structured' && targetUnified) {
          if (targetUnified.groupId && isFn(s2.focusGroup)) {
            s2.focusGroup(worktreeId, targetUnified.groupId);
          }
          if (isFn(s2.activateTab)) {
            s2.activateTab(targetUnified.id, { worktreeId });
          }
          if (isFn(s2.setActiveTabType)) {
            s2.setActiveTabType('agent-session', worktreeId);
          }
          if (doc && isFn(doc.querySelector)) {
            raf(() => {
              const el = safeTry(() =>
                doc.querySelector(
                  `[data-structured-agent-session-overlay-tab-id="${cssEscape(targetUnified.id)}"]`
                )
              );
              if (el && el.classList) {
                el.classList.remove('pane-focus-rim-flash');
                void el.offsetWidth;
                el.classList.add('pane-focus-rim-flash');
                const setT = isFn(win?.setTimeout) ? win.setTimeout.bind(win) : setTimeout;
                setT(() => safeTry(() => el.classList.remove('pane-focus-rim-flash')), 1500);
              }
            });
          }
          return true;
        }

        const termTabId = targetUnified?.entityId || tabId;
        if (targetUnified?.groupId && isFn(s2.focusGroup)) {
          s2.focusGroup(worktreeId, targetUnified.groupId);
        }
        if (isFn(s2.setActiveTabType)) {
          s2.setActiveTabType('terminal', worktreeId);
        }
        if (termTabId && isFn(s2.setActiveTab)) {
          s2.setActiveTab(termTabId);
        }
        if (leafId && win && isFn(win.dispatchEvent)) {
          raf(() => {
            const CE = win.CustomEvent || (typeof CustomEvent !== 'undefined' ? CustomEvent : null);
            const ev = isFn(CE)
              ? new CE('orca-focus-terminal-pane', {
                  detail: { tabId: termTabId, leafId, flashFocusedPane: true },
                })
              : { type: 'orca-focus-terminal-pane', detail: { tabId: termTabId, leafId, flashFocusedPane: true } };
            safeTry(() => win.dispatchEvent(ev));
          });
        }
        return true;
      }
    }

    // Strategy B: Pure DOM fallback (with primary pointerdown!)
    return jumpToConversationViaDom(conv, { document: doc, window: win });
  }

  // ============================================================================
  // 9. Event-Driven Live Bridge Controller (Zero Per-Frame DOM Polling)
  // ============================================================================

  function createLiveOrcaBridge(opts = {}) {
    const win = opts.window || (typeof window !== 'undefined' ? window : G);
    const doc = opts.document || win?.document || (typeof document !== 'undefined' ? document : null);
    const onChange = isFn(opts.onChange) ? opts.onChange : null;
    const onReviewed = isFn(opts.onReviewed) ? opts.onReviewed : null;
    const onManuallyUnread = isFn(opts.onManuallyUnread) ? opts.onManuallyUnread : null;
    const onWindowActive = isFn(opts.onWindowActive) ? opts.onWindowActive : null;
    const onLayoutContextChange = isFn(opts.onLayoutContextChange) ? opts.onLayoutContextChange : null;

    let disposed = false;
    let store = opts.store || null;
    let storeConnected = Boolean(store);
    let bots = [];
    let botsLoaded = false;
    let bootBotsTimerId = 0;
    const botsTimeoutMs = Math.max(20, Number(opts.botsTimeoutMs) || 400);
    let lastAbsorbedPaneKeys = [];
    let conversations = [];
    let windowActive = opts.windowActive !== false;
    const reasoningPollMs = Math.max(150, Number(opts.reasoningPollMs) || 2500);
    const MAX_CONCURRENT_REASONING_POLLS = 4;
    const reasoningBySessionId = new Map();
    const reasoningInFlight = new Set();
    const turnTaskCacheBySid = new Map(); // sid -> { turnId, userItemId, summary, source, foundUser, walkedTurnId, fetchedAt }
    const turnTaskInFlight = new Set();
    const MAX_BACKWARD_TURN_PAGES = 3;
    let reasoningTimerId = 0;
    let emitDebounceTimerId = 0;
    const bootAtMs = Number.isFinite(opts.bootAtMs) ? Number(opts.bootAtMs) : Date.now();
    const seenActivePaneKeys = new Set();
    const retiredTurnKeys = new Map();
    const filterStats = { historicalFiltered: 0, retiredSuppressed: 0 };
    const convByPaneKey = new Map();
    const modelCache = new Map();
    const pendingModelLookups = new Set();
    const lastAgentBySessionId = new Map();
    const fallbackStatusMap = new Map();
    const structuredStatusBySessionId = new Map();
    const recentToolsByPaneKey = new Map();
    const cleanupFns = [];

    function pushRecentToolForPane(paneKey, detail) {
      if (!paneKey || !detail) return [];
      const concrete =
        detail.actionKind &&
        detail.actionKind !== 'idle' &&
        detail.actionKind !== 'thinking' &&
        detail.actionKind !== 'completed' &&
        (detail.actionTarget || detail.rawToolName);
      let list = recentToolsByPaneKey.get(paneKey);
      if (!list) {
        list = [];
        recentToolsByPaneKey.set(paneKey, list);
      }
      if (concrete) {
        const sig = `${detail.actionKind}|${detail.actionTarget || ''}|${detail.rawToolName || ''}`;
        const prev = list[list.length - 1];
        if (!prev || prev.sig !== sig) {
          list.push({
            sig,
            actionKind: detail.actionKind,
            actionLabelCn: detail.actionLabelCn,
            actionTarget: detail.actionTarget,
            rawToolName: detail.rawToolName || null,
          });
          if (list.length > 3) list.shift();
        }
      }
      return list.map((x) => ({
        actionKind: x.actionKind,
        actionLabelCn: x.actionLabelCn,
        actionTarget: x.actionTarget,
        rawToolName: x.rawToolName,
      }));
    }

    const reviewTracker = createReviewedSessionTracker({
      document: doc,
      reviewDwellMs: opts.reviewDwellMs || 2500,
      onReviewed: (paneKey, info) => {
        if (!disposed && onReviewed) safeTry(() => onReviewed(paneKey, info));
      },
      onManuallyUnread: (paneKey, info) => {
        if (!disposed && onManuallyUnread) safeTry(() => onManuallyUnread(paneKey, info));
      },
    });

    function scheduleAsyncModelLookups(convs) {
      if (disposed || !win?.api?.runtime?.call) return;
      for (let i = 0; i < convs.length; i += 1) {
        const c = convs[i];
        const lookupSid = c.isResident ? (c.homeSessionId || c.jumpSessionId) : c.sessionId;
        if (c.surfaceKind !== 'structured' || !lookupSid || c.model) continue;
        if (modelCache.has(lookupSid) || pendingModelLookups.has(lookupSid)) continue;
        pendingModelLookups.add(lookupSid);
        fetchStructuredSessionModel(win, lookupSid)
          .then((model) => {
            pendingModelLookups.delete(lookupSid);
            if (disposed) return;
            modelCache.set(lookupSid, model || '');
            if (model) recompute('model_rpc');
          })
          .catch(() => {
            pendingModelLookups.delete(lookupSid);
          });
      }
    }

    function clearReasoningTimer() {
      if (reasoningTimerId) {
        const clr = isFn(win?.clearTimeout) ? win.clearTimeout : clearTimeout;
        safeTry(() => clr(reasoningTimerId));
        reasoningTimerId = 0;
      }
    }

    function clearEmitTimer() {
      if (emitDebounceTimerId) {
        const clr = isFn(win?.clearTimeout) ? win.clearTimeout : clearTimeout;
        safeTry(() => clr(emitDebounceTimerId));
        emitDebounceTimerId = 0;
      }
    }

    function scheduleEmit(reason = 'reasoning_rpc') {
      if (disposed || emitDebounceTimerId) return;
      const setT = isFn(win?.setTimeout) ? win.setTimeout : setTimeout;
      emitDebounceTimerId = setT(() => {
        emitDebounceTimerId = 0;
        if (!disposed) recompute(reason);
      }, 16);
    }

    function collectWorkingStructuredSessionIds(convs) {
      const ids = new Set();
      if (!Array.isArray(convs)) return ids;
      for (let i = 0; i < convs.length; i += 1) {
        const c = convs[i];
        if (!c) continue;
        if (c.isResident && Array.isArray(c.activeBotSessions)) {
          for (let j = 0; j < c.activeBotSessions.length; j += 1) {
            const s = c.activeBotSessions[j];
            if (s && s.sessionId && s.phaseInfo?.phase === 'working') {
              ids.add(s.sessionId);
            }
          }
        } else if (!c.isResident && c.surfaceKind === 'structured' && c.sessionId && c.phaseInfo?.phase === 'working') {
          ids.add(c.sessionId);
        }
      }
      return ids;
    }

    function resolveTurnTaskFromTailPage(sid, tailPage) {
      if (!sid || !tailPage || disposed) return;
      const parsed = extractTurnTaskFromHistoryPage(tailPage);
      const existing = turnTaskCacheBySid.get(sid) || null;
      const walkKey = parsed.turnId || parsed.userItemId || '__no_turn__';

      // Fast-path: already resolved for this exact turnId -> 0 extra RPCs
      if (
        parsed.turnId &&
        existing &&
        existing.turnId === parsed.turnId &&
        existing.summary &&
        (existing.foundUser || existing.walkedTurnId === walkKey)
      ) {
        existing.fetchedAt = Date.now();
        return;
      }

      if (parsed.foundUser) {
        const prevSummary = existing?.summary || '';
        turnTaskCacheBySid.set(sid, {
          turnId: parsed.turnId,
          userItemId: parsed.userItemId,
          summary: parsed.summary,
          source: parsed.source,
          foundUser: true,
          walkedTurnId: walkKey,
          fetchedAt: Date.now(),
        });
        if (parsed.summary !== prevSummary) {
          scheduleEmit('turn_task_rpc');
        }
        return;
      }

      // Immediately seed any tail assistant/reasoning fallback while (optionally) walking backwards
      if (parsed.summary && (!existing || !existing.summary || (parsed.turnId && existing.turnId !== parsed.turnId))) {
        const prevSummary = existing?.summary || '';
        turnTaskCacheBySid.set(sid, {
          turnId: parsed.turnId,
          userItemId: parsed.userItemId,
          summary: parsed.summary,
          source: parsed.source,
          foundUser: false,
          walkedTurnId: existing?.walkedTurnId || '',
          fetchedAt: Date.now(),
        });
        if (parsed.summary !== prevSummary) {
          scheduleEmit('turn_task_rpc');
        }
      }

      if (
        !parsed.hasOlder ||
        !parsed.nextCursor ||
        !windowActive ||
        !isFn(win?.api?.runtime?.call) ||
        turnTaskInFlight.has(sid) ||
        existing?.walkedTurnId === walkKey
      ) {
        if (existing) {
          existing.walkedTurnId = walkKey;
          existing.fetchedAt = Date.now();
        } else {
          turnTaskCacheBySid.set(sid, {
            turnId: parsed.turnId,
            userItemId: parsed.userItemId,
            summary: parsed.summary || '',
            source: parsed.source || 'none',
            foundUser: false,
            walkedTurnId: walkKey,
            fetchedAt: Date.now(),
          });
        }
        return;
      }

      turnTaskInFlight.add(sid);
      (async () => {
        let cursor = parsed.nextCursor;
        let found = null;
        try {
          for (let step = 0; step < MAX_BACKWARD_TURN_PAGES && cursor && !disposed && windowActive; step += 1) {
            const res = await safeTry(() =>
              win.api.runtime.call({
                method: 'agentSession.history',
                params: { sessionId: sid, direction: 'before', cursor, limit: 80 },
              })
            );
            if (disposed) return;
            const bPage = res?.result?.page || res?.page || null;
            if (!bPage) break;
            const bParsed = extractTurnTaskFromHistoryPage(bPage, {
              targetUserItemId: parsed.userItemId,
              allowFallbackToAssistant: false,
            });
            if (bParsed.foundUser) {
              found = bParsed;
              break;
            }
            if (!bParsed.hasOlder || !bParsed.nextCursor || bParsed.nextCursor === cursor) break;
            cursor = bParsed.nextCursor;
          }
        } catch {
          // ignore transient RPC errors
        } finally {
          turnTaskInFlight.delete(sid);
        }
        if (disposed) return;
        const prev = turnTaskCacheBySid.get(sid);
        const prevSummary = prev?.summary || '';
        const finalSummary = found?.summary || parsed.summary || prevSummary || '';
        const finalSource = found ? found.source : parsed.summary ? parsed.source : prev?.source || 'none';
        turnTaskCacheBySid.set(sid, {
          turnId: parsed.turnId,
          userItemId: parsed.userItemId,
          summary: finalSummary,
          source: finalSource,
          foundUser: Boolean(found),
          walkedTurnId: walkKey,
          fetchedAt: Date.now(),
        });
        if (finalSummary !== prevSummary) {
          scheduleEmit('turn_task_rpc');
        }
      })();
    }

    function ensureTurnTask(paneKeyOrConv) {
      if (disposed || !windowActive || !isFn(win?.api?.runtime?.call)) return false;
      const conv =
        typeof paneKeyOrConv === 'string'
          ? convByPaneKey.get(paneKeyOrConv) || conversations.find((c) => c.paneKey === paneKeyOrConv || c.sessionId === paneKeyOrConv) || null
          : paneKeyOrConv;
      if (!conv) return false;
      const sid = conv.isResident
        ? conv.jumpSessionId || conv.homeSessionId
        : conv.surfaceKind === 'structured'
        ? conv.sessionId
        : null;
      if (!sid) return false;
      if (turnTaskInFlight.has(sid) || reasoningInFlight.has(sid)) return false;
      const cached = turnTaskCacheBySid.get(sid);
      if (cached && Date.now() - cached.fetchedAt < 15000) return false;

      turnTaskInFlight.add(sid);
      Promise.resolve(
        safeTry(() =>
          win.api.runtime.call({
            method: 'agentSession.history',
            params: { sessionId: sid, direction: 'tail', limit: 14 },
          })
        )
      )
        .then((res) => {
          turnTaskInFlight.delete(sid);
          if (disposed) return;
          const page = res?.result?.page || res?.page || null;
          if (page) resolveTurnTaskFromTailPage(sid, page);
        })
        .catch(() => {
          turnTaskInFlight.delete(sid);
        });
      return true;
    }

    function syncReasoningPolling() {
      if (disposed) {
        clearReasoningTimer();
        return;
      }
      const activeIds = collectWorkingStructuredSessionIds(conversations);
      // Clean stale reasoning cache entries whenever a session leaves 'working'
      for (const sid of [...reasoningBySessionId.keys()]) {
        if (!activeIds.has(sid)) reasoningBySessionId.delete(sid);
      }

      if (!windowActive || activeIds.size === 0 || !isFn(win?.api?.runtime?.call)) {
        clearReasoningTimer();
        return;
      }

      const now = Date.now();
      let slots = Math.max(0, MAX_CONCURRENT_REASONING_POLLS - reasoningInFlight.size);
      for (const sid of activeIds) {
        if (slots <= 0) break;
        if (reasoningInFlight.has(sid)) continue;
        const cached = reasoningBySessionId.get(sid);
        if (cached && now - cached.fetchedAt < reasoningPollMs) continue;
        slots -= 1;
        reasoningInFlight.add(sid);
        Promise.resolve(
          safeTry(() =>
            win.api.runtime.call({
              method: 'agentSession.history',
              params: { sessionId: sid, direction: 'tail', limit: 14 },
            })
          )
        )
          .then((res) => {
            reasoningInFlight.delete(sid);
            if (disposed) return;
            const page = res?.result?.page || res?.page || null;
            if (page) resolveTurnTaskFromTailPage(sid, page);
            const stillWorking = collectWorkingStructuredSessionIds(conversations).has(sid);
            if (!stillWorking) {
              reasoningBySessionId.delete(sid);
              return;
            }
            const latest = extractLatestTurnReasoningFromHistoryPage(page);
            const prevText = reasoningBySessionId.get(sid)?.text || '';
            const nextText = latest?.text || '';
            reasoningBySessionId.set(sid, {
              text: nextText,
              observedAt: latest?.observedAt || 0,
              itemId: latest?.itemId || null,
              fetchedAt: Date.now(),
            });
            if (nextText !== prevText) {
              scheduleEmit('reasoning_rpc');
            }
          })
          .catch(() => {
            reasoningInFlight.delete(sid);
          });
      }

      if (!reasoningTimerId && !disposed && windowActive && activeIds.size > 0) {
        const setT = isFn(win?.setTimeout) ? win.setTimeout : setTimeout;
        reasoningTimerId = setT(() => {
          reasoningTimerId = 0;
          syncReasoningPolling();
        }, reasoningPollMs);
      }
    }

    function buildFallbackConversations() {
      const out = [];
      for (const [paneKey, entry] of fallbackStatusMap.entries()) {
        if (!entry || shouldIgnoreAgentStatusPacket(entry)) continue;
        const parsed = parsePaneKey(paneKey);
        if (parsed && parsed.kind === 'subagent') continue;
        const agentType = entry.agentType || entry.agent || 'claude';
        const tabId = entry.tabId || (parsed ? parsed.tabId : paneKey);
        const sessionId = parsed ? parsed.sessionId : null;
        // P2-6: Consult Tier-3 modelCache and Tier-4 DOM composer label in store-less fallback mode
        const resolvedModel = resolveModelSync({
          entry,
          state: null,
          paneKey,
          sessionId,
          tabId,
          ownerBot: null,
          modelCache,
          doc,
        });
        const conv = {
          paneKey,
          surfaceKind: parsed ? parsed.kind : 'terminal',
          sessionId,
          tabId,
          termTabId: parsed && parsed.kind === 'terminal' ? tabId : null,
          leafId: parsed ? parsed.leafId : null,
          groupId: null,
          worktreeId: entry.worktreeId || null,
          projectId: entry.worktreeId || 'workspace',
          projectName: entry.projectName || 'Workspace',
          worktreeName: entry.worktreeName || '',
          projectColor: null,
          label:
            sanitizeTargetText(
              cleanCandidateTitle(entry.terminalTitle) ||
                cleanCandidateTitle(entry.label) ||
                cleanPromptToTaskSummary(entry.prompt || '') ||
                '',
              48
            ) || agentType,
          agentType,
          species: resolveAgentSpecies(agentType),
          model: resolvedModel,
          activeSubagentCount: Array.isArray(entry.subagents)
            ? entry.subagents.filter((s) => s && (s.state === 'working' || s.state === 'blocked' || s.state === 'waiting')).length
            : 0,
          activeSubagents: Array.isArray(entry.subagents) ? entry.subagents : [],
          affiliation: entry.orchestration
            ? {
                ownerKind: 'session',
                ownerId: entry.orchestration.parentPaneKey || entry.orchestration.coordinatorHandle || null,
                ownerBotId: null,
                ownerName: entry.orchestration.displayName || null,
                parentSessionId: entry.orchestration.parentPaneKey || null,
                groupId: entry.orchestration.orchestrationRunId || entry.orchestration.parentPaneKey || null,
                taskId: entry.orchestration.taskId || null,
                dispatchId: entry.orchestration.dispatchId || null,
                dispatchStatus: entry.orchestration.dispatchStatus || null,
                taskTitle: entry.orchestration.taskTitle || null,
              }
            : null,
          entry,
        };
        const containerEl = findMountedContainerForConv(doc, conv);
        const structuredStatus = sessionId ? structuredStatusBySessionId.get(sessionId) || null : null;
        const reasoningRecord = sessionId ? reasoningBySessionId.get(sessionId) || null : null;
        const cachedTurnTask = sessionId ? turnTaskCacheBySid.get(sessionId) || null : null;
        const isTerminalFallback = conv.surfaceKind === 'terminal';
        conv.phaseInfo = classifyWorkPhase(entry, containerEl, {
          surfaceKind: conv.surfaceKind,
          allowApprovalTitle: isTerminalFallback,
        });
        conv.activityDetail = extractLiveActivityDetail(entry, conv, containerEl, {
          structuredStatus,
          reasoningRecord,
          surfaceKind: conv.surfaceKind,
          allowApprovalTitle: isTerminalFallback,
        });
        conv.taskSummary = extractTaskSummary(conv, entry, null, { document: doc, structuredStatus });
        conv.sessionName = extractSessionName(conv, entry, null, { document: doc, structuredStatus });
        conv.turnTaskSummary = resolveTurnTaskSummaryForConv(conv, entry, {
          structuredStatus,
          reasoningRecord,
          cachedTurnTask,
          orch: entry.orchestration || null,
        });
        conv.recentTools = [];
        out.push(conv);
      }
      return out;
    }

    function evictStaleModelsForAgentSwitches() {
      const observedAgents = new Map();
      const recordAgent = (sid, rawAgent) => {
        if (!sid) return;
        const ag = String(rawAgent || '').trim().toLowerCase();
        if (!ag || ag === 'unknown') return;
        if (!observedAgents.has(sid)) observedAgents.set(sid, ag);
      };

      if (store && isFn(store.getState)) {
        const st = store.getState();
        const entries = iterateStatusEntries(st?.agentStatusByPaneKey);
        for (let i = 0; i < entries.length; i += 1) {
          const [pk, entry] = entries[i];
          const parsed = parsePaneKey(pk);
          if (!parsed || parsed.kind !== 'structured' || !parsed.sessionId) continue;
          const ag = entry?.agentType || entry?.agent || st?.paneForegroundAgentByPaneKey?.[pk]?.agent || '';
          recordAgent(parsed.sessionId, ag);
        }
        const byWt = st?.unifiedTabsByWorktree;
        if (byWt && typeof byWt === 'object') {
          for (const tabs of Object.values(byWt)) {
            if (!Array.isArray(tabs)) continue;
            for (let i = 0; i < tabs.length; i += 1) {
              const t = tabs[i];
              if (t && t.contentType === 'agent-session' && t.entityId && t.agentSessionAgent) {
                recordAgent(String(t.entityId).trim(), t.agentSessionAgent);
              }
            }
          }
        }
      } else {
        for (const [pk, entry] of fallbackStatusMap.entries()) {
          const parsed = parsePaneKey(pk);
          if (parsed && parsed.kind === 'structured' && parsed.sessionId) {
            recordAgent(parsed.sessionId, entry?.agentType || entry?.agent || '');
          }
        }
      }
      for (const [sid, rec] of structuredStatusBySessionId.entries()) {
        recordAgent(sid, rec?.agentType || rec?.agent || '');
      }

      for (const [sid, nextAg] of observedAgents.entries()) {
        const prevAg = lastAgentBySessionId.get(sid);
        if (prevAg && prevAg !== nextAg) {
          modelCache.delete(sid);
          pendingModelLookups.delete(sid);
        }
        lastAgentBySessionId.set(sid, nextAg);
      }
      for (const sid of [...lastAgentBySessionId.keys()]) {
        if (!observedAgents.has(sid)) {
          lastAgentBySessionId.delete(sid);
        }
      }
    }

    function recompute(reason = 'update') {
      if (disposed) return conversations;
      // Hold initial onChange snapshots until bots.list resolves (or 400ms guard expires) so
      // Bot direct chats never spawn briefly as duplicate user pets before collapsing into bot:<id>.
      if (!botsLoaded && reason !== 'manual') {
        return conversations;
      }
      // Orca v1.4.304 (#56200): evict stale modelCache entries before recomputing when a chat switches agent mid-chat
      evictStaleModelsForAgentSwitches();
      const absorbedSet = new Set();
      conversations = store
        ? discoverLiveConversations(store, bots, {
            document: doc,
            modelCache,
            structuredStatusBySessionId,
            reasoningBySessionId,
            turnTaskCacheBySid,
            bootAtMs,
            seenActivePaneKeys,
            retiredTurnKeys,
            statsOut: filterStats,
            absorbedPaneKeysOut: absorbedSet,
          })
        : buildFallbackConversations();
      lastAbsorbedPaneKeys = Array.from(absorbedSet);

      convByPaneKey.clear();
      const visibleKeys = store ? getVisibleActivePaneKeys(store) : new Set();
      const activeWtStripped = store ? stripWorkspacePrefix(store.getState?.()?.activeWorktreeId) : '';

      for (let i = 0; i < conversations.length; i += 1) {
        const c = conversations[i];
        if (c.isResident) {
          const directVis = Array.isArray(c.directPaneKeys) && c.directPaneKeys.some((pk) => visibleKeys.has(pk));
          const wtMatch = Boolean(activeWtStripped && c.projectId && activeWtStripped === stripWorkspacePrefix(c.projectId));
          c.focused = directVis || wtMatch;
        } else {
          c.focused = visibleKeys.has(c.paneKey) && isOverlayRectVisible(doc, c);
        }
        c.recentTools = pushRecentToolForPane(c.paneKey, c.activityDetail);
        convByPaneKey.set(c.paneKey, c);
        if (!c.isResident && c.phaseInfo?.phase === 'completed') {
          reviewTracker.registerCompletedTurn(c.paneKey, c.phaseInfo.turnKey);
        } else {
          reviewTracker.clearTurn(c.paneKey);
        }
      }

      // Prune recentTools ring buffers & turnTaskCacheBySid for closed sessions (0-leak guarantee)
      for (const pk of [...recentToolsByPaneKey.keys()]) {
        if (!convByPaneKey.has(pk)) recentToolsByPaneKey.delete(pk);
      }
      const liveTurnTaskSids = new Set();
      for (let i = 0; i < conversations.length; i += 1) {
        const c = conversations[i];
        if (c.sessionId && !c.isResident) liveTurnTaskSids.add(c.sessionId);
        if (c.homeSessionId) liveTurnTaskSids.add(c.homeSessionId);
        if (c.jumpSessionId) liveTurnTaskSids.add(c.jumpSessionId);
        if (Array.isArray(c.activeBotSessions)) {
          for (let j = 0; j < c.activeBotSessions.length; j += 1) {
            if (c.activeBotSessions[j]?.sessionId) liveTurnTaskSids.add(c.activeBotSessions[j].sessionId);
          }
        }
      }
      for (const sid of [...turnTaskCacheBySid.keys()]) {
        if (!liveTurnTaskSids.has(sid)) turnTaskCacheBySid.delete(sid);
      }

      // P1-2: Sync manual-unread BEFORE reading reviewTracker.isReviewed() so onChange sees fresh reviewed:false!
      if (store) reviewTracker.syncManualUnreadFromStore(store);

      for (let i = 0; i < conversations.length; i += 1) {
        const c = conversations[i];
        c.reviewed = !c.isResident && c.phaseInfo?.phase === 'completed' ? reviewTracker.isReviewed(c.paneKey) : false;
      }

      scheduleAsyncModelLookups(conversations);
      syncReasoningPolling();

      if (onChange) {
        safeTry(() =>
          onChange(conversations, {
            reason,
            storeConnected,
            botsLoaded,
            absorbedPaneKeys: lastAbsorbedPaneKeys,
          })
        );
      }
      return conversations;
    }

    function markSessionRetired(paneKey, turnKey) {
      const pk = String(paneKey || '').trim();
      if (!pk || pk.startsWith('bot:')) return false;
      const tk = Number(turnKey || convByPaneKey.get(pk)?.turnKey || convByPaneKey.get(pk)?.phaseInfo?.turnKey || 0);
      retiredTurnKeys.set(pk, tk);
      seenActivePaneKeys.delete(pk);
      reviewTracker.clearTurn(pk);
      return true;
    }

    function attachStoreSubscription() {
      if (!store || !isFn(store.subscribe)) return;
      const unsub = store.subscribe((next, prev) => {
        if (disposed) return;
        let changed = false;
        for (let i = 0; i < STORE_WATCH_KEYS.length; i += 1) {
          const k = STORE_WATCH_KEYS[i];
          if (next?.[k] !== prev?.[k]) {
            changed = true;
            break;
          }
        }
        const layoutChanged =
          next?.activeView !== prev?.activeView ||
          next?.activeWorktreeId !== prev?.activeWorktreeId ||
          next?.activeTabId !== prev?.activeTabId ||
          next?.activeGroupIdByWorktree !== prev?.activeGroupIdByWorktree ||
          next?.activeTabIdByWorktree !== prev?.activeTabIdByWorktree ||
          next?.groupsByWorktree !== prev?.groupsByWorktree;
        if (changed) recompute('store_change');
        if (layoutChanged && onLayoutContextChange) {
          safeTry(() =>
            onLayoutContextChange({
              activeView: next?.activeView,
              activeWorktreeId: next?.activeWorktreeId,
              activeTabId: next?.activeTabId,
            })
          );
        }
      });
      if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
    }

    let structuredFeedAttached = false;
    function attachStructuredFeedSubscription() {
      if (structuredFeedAttached) return;
      const api = win?.api;
      if (!api?.runtime || !isFn(api.runtime.subscribe)) return;
      structuredFeedAttached = true;

      let subDisposed = false;
      let resolvedSubHandle = null;
      const invokeUnsubHandle = (h) => {
        if (!h) return;
        if (isFn(h)) safeTry(h);
        else if (typeof h === 'object' && isFn(h.unsubscribe)) safeTry(() => h.unsubscribe());
      };

      const applySessionStatusRecord = (sessObj, replaceVolatile) => {
        if (!sessObj || typeof sessObj !== 'object') return false;
        const sessId = String(sessObj.sessionId || sessObj.id || '').trim();
        if (!sessId) return false;
        const prev = structuredStatusBySessionId.get(sessId) || {};
        const nextSt = String(sessObj.status || sessObj.state || '').trim().toLowerCase();
        const isNonBlocked =
          nextSt === 'working' || nextSt === 'done' || nextSt === 'idle' || nextSt === 'ready' || nextSt === 'completed';

        const merged = replaceVolatile
          ? {
              conversationName: prev.conversationName || undefined,
              conversationNameSource: prev.conversationNameSource || undefined,
              ...sessObj,
              sessionId: sessId,
              awaitsApproval: sessObj.awaitsApproval ?? null,
              awaitsQuestion: sessObj.awaitsQuestion ?? null,
              awaitsBlockingQuestion: sessObj.awaitsBlockingQuestion ?? null,
              toolName: sessObj.toolName ?? null,
              toolInput: sessObj.toolInput ?? null,
              turnOutcome: sessObj.turnOutcome ?? null,
            }
          : {
              ...prev,
              ...sessObj,
              sessionId: sessId,
            };

        if (!replaceVolatile && isNonBlocked) {
          if (!Object.prototype.hasOwnProperty.call(sessObj, 'awaitsApproval')) merged.awaitsApproval = null;
          if (!Object.prototype.hasOwnProperty.call(sessObj, 'awaitsQuestion')) merged.awaitsQuestion = null;
          if (!Object.prototype.hasOwnProperty.call(sessObj, 'awaitsBlockingQuestion')) merged.awaitsBlockingQuestion = null;
        }
        if (!merged.conversationName && prev.conversationName) {
          merged.conversationName = prev.conversationName;
        }
        if (!merged.conversationNameSource && prev.conversationNameSource) {
          merged.conversationNameSource = prev.conversationNameSource;
        }
        structuredStatusBySessionId.set(sessId, merged);

        if (!storeConnected) {
          const pk = `${STRUCTURED_PREFIX}${sessId}:default`;
          if (!shouldIgnoreAgentStatusPacket(sessObj)) {
            const prevFb = fallbackStatusMap.get(pk) || {};
            const stateVal = sessObj.state || sessObj.status || prevFb.state;
            fallbackStatusMap.set(pk, {
              ...prevFb,
              ...sessObj,
              ...(stateVal ? { state: stateVal } : {}),
              paneKey: pk,
            });
          }
        }
        return true;
      };

      const applyConversationNames = (names) => {
        if (!names) return;
        const entries = Array.isArray(names)
          ? names.map((item) => [item?.sessionId || item?.id, item])
          : isFn(names.entries)
            ? Array.from(names.entries())
            : typeof names === 'object'
              ? Object.entries(names)
              : [];
        for (let i = 0; i < entries.length; i += 1) {
          const [rawId, rawVal] = entries[i];
          const sid = rawId ? String(rawId).trim() : '';
          const cname =
            typeof rawVal === 'string'
              ? rawVal.trim()
              : typeof rawVal?.conversationName === 'string'
                ? rawVal.conversationName.trim()
                : typeof rawVal?.name === 'string'
                  ? rawVal.name.trim()
                  : '';
          const csource =
            rawVal && typeof rawVal === 'object' && typeof rawVal.conversationNameSource === 'string'
              ? rawVal.conversationNameSource.trim()
              : '';
          if (!sid || !cname) continue;
          const prev = structuredStatusBySessionId.get(sid) || { sessionId: sid };
          structuredStatusBySessionId.set(sid, {
            ...prev,
            conversationName: cname,
            ...(csource ? { conversationNameSource: csource } : {}),
          });
        }
      };

      const onStructuredEvent = (ev) => {
        if (disposed || subDisposed || !ev || typeof ev !== 'object') return;
        // R7 P1-1: Ignore failed runtime envelopes cleanly
        if (ev.ok === false) return;
        const msg = ev.ok === true && ev.result && typeof ev.result === 'object' ? ev.result : ev;
        if (!msg || typeof msg !== 'object') return;

        // Real Orca v1.4.287 discriminated union: snapshot | status | removed | end
        if (msg.type === 'end') return;
        if (msg.type === 'snapshot') {
          structuredStatusBySessionId.clear();
          if (Array.isArray(msg.sessions)) {
            for (let i = 0; i < msg.sessions.length; i += 1) {
              applySessionStatusRecord(msg.sessions[i], true);
            }
          }
          applyConversationNames(msg.conversationNames);
          recompute('runtime_agent_session_snapshot');
          return;
        }
        if (msg.type === 'status') {
          const sess = msg.session && typeof msg.session === 'object' ? msg.session : null;
          if (sess && applySessionStatusRecord(sess, true)) {
            recompute('runtime_agent_session_status');
          }
          return;
        }
        if (msg.type === 'removed') {
          const ids = Array.isArray(msg.sessionIds) ? msg.sessionIds : [];
          let removedAny = false;
          for (let i = 0; i < ids.length; i += 1) {
            const sid = String(ids[i] || '').trim();
            if (!sid) continue;
            if (structuredStatusBySessionId.delete(sid)) removedAny = true;
            if (!storeConnected && fallbackStatusMap.delete(`${STRUCTURED_PREFIX}${sid}:default`)) removedAny = true;
          }
          if (removedAny) recompute('runtime_agent_session_removed');
          return;
        }

        // Backward-compatible flat { sessionId, ... } event shape
        const sessId = msg.sessionId || msg.params?.sessionId;
        if (!sessId) return;
        const sid = String(sessId).trim();
        if (!sid) return;
        if (msg.cleared) {
          structuredStatusBySessionId.delete(sid);
          if (!storeConnected) fallbackStatusMap.delete(`${STRUCTURED_PREFIX}${sid}:default`);
          recompute('runtime_agent_session');
          return;
        }
        if (applySessionStatusRecord({ ...msg, sessionId: sid }, false)) {
          recompute('runtime_agent_session');
        }
      };

      cleanupFns.push(() => {
        subDisposed = true;
        const h = resolvedSubHandle;
        resolvedSubHandle = null;
        invokeUnsubHandle(h);
      });

      const subResult = safeTry(() =>
        api.runtime.subscribe({ method: 'agentSession.subscribeStatus', params: {} }, onStructuredEvent)
      );
      if (subResult && isFn(subResult.then)) {
        subResult
          .then((handle) => {
            if (subDisposed || disposed) {
              invokeUnsubHandle(handle);
            } else {
              resolvedSubHandle = handle;
            }
          })
          .catch(() => {});
      } else if (subResult) {
        if (subDisposed || disposed) {
          invokeUnsubHandle(subResult);
        } else {
          resolvedSubHandle = subResult;
        }
      }
    }

    function attachFallbackIpc() {
      const api = win?.api;
      if (!api) return;

      if (api.agentStatus) {
        if (isFn(api.agentStatus.getSnapshot)) {
          Promise.resolve(safeTry(() => api.agentStatus.getSnapshot()))
            .then((snap) => {
              if (disposed || !snap) return;
              const items = Array.isArray(snap) ? snap : Object.entries(snap).map(([k, v]) => ({ paneKey: k, ...(v || {}) }));
              let any = false;
              for (let i = 0; i < items.length; i += 1) {
                const it = items[i];
                if (!it || shouldIgnoreAgentStatusPacket(it)) continue;
                const pk = String(it.paneKey || it.sessionId || it.id || '').trim();
                if (!pk) continue;
                fallbackStatusMap.set(pk, it);
                any = true;
              }
              if (any) recompute('ipc_snapshot');
            })
            .catch(() => {});
        }
        if (isFn(api.agentStatus.onSet)) {
          const unsub = safeTry(() =>
            api.agentStatus.onSet((payload) => {
              if (disposed || !payload || shouldIgnoreAgentStatusPacket(payload)) return;
              const pk = String(payload.paneKey || payload.sessionId || payload.id || '').trim();
              if (!pk) return;
              const prev = fallbackStatusMap.get(pk) || {};
              fallbackStatusMap.set(pk, { ...prev, ...payload });
              recompute('ipc_set');
            })
          );
          if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
        }
        if (isFn(api.agentStatus.onClear)) {
          const unsub = safeTry(() =>
            api.agentStatus.onClear((payload) => {
              if (disposed || payload == null) return;
              let changed = false;
              if (typeof payload === 'string') {
                if (fallbackStatusMap.delete(payload.trim())) changed = true;
              } else if (typeof payload === 'object') {
                if (payload.transient === true && payload.connectionId) {
                  for (const [k, v] of [...fallbackStatusMap.entries()]) {
                    if (v && v.connectionId === payload.connectionId) {
                      fallbackStatusMap.delete(k);
                      changed = true;
                    }
                  }
                } else {
                  const pk = String(payload.paneKey || payload.sessionId || payload.id || '').trim();
                  if (pk && fallbackStatusMap.delete(pk)) changed = true;
                }
              }
              if (changed) recompute('ipc_clear');
            })
          );
          if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
        }
      }
    }

    function clearBootBotsTimer() {
      if (bootBotsTimerId) {
        const clr = isFn(win?.clearTimeout) ? win.clearTimeout : clearTimeout;
        safeTry(() => clr(bootBotsTimerId));
        bootBotsTimerId = 0;
      }
    }

    function loadInitialBotsWithGuard() {
      const call = win?.api?.runtime?.call;
      if (!isFn(call)) {
        botsLoaded = true;
        return Promise.resolve({ timedOut: false });
      }
      const catalogPromise = fetchBotsCatalog(win);
      return new Promise((resolve) => {
        let settled = false;
        const finish = (list, timedOut) => {
          if (settled) return;
          settled = true;
          clearBootBotsTimer();
          if (Array.isArray(list)) bots = list;
          botsLoaded = true;
          resolve({ timedOut });
        };
        const setT = isFn(win?.setTimeout) ? win.setTimeout : setTimeout;
        bootBotsTimerId = setT(() => {
          bootBotsTimerId = 0;
          finish(bots, true);
        }, botsTimeoutMs);
        catalogPromise.then(
          (list) => {
            if (disposed) {
              finish([], false);
              return;
            }
            if (!settled) {
              finish(list, false);
            } else {
              bots = Array.isArray(list) ? list : [];
              recompute('bots_refresh');
            }
          },
          () => finish(bots, false)
        );
      });
    }

    function botLaunchSignature(bot) {
      if (!bot || typeof bot !== 'object') return '';
      const optsObj = bot.launch?.options && typeof bot.launch.options === 'object' ? bot.launch.options : null;
      const optsSig = optsObj
        ? Object.keys(optsObj)
            .sort()
            .map((k) => `${k}=${String(optsObj[k] ?? '')}`)
            .join('&')
        : '';
      return `${String(bot.agent || '')}|${String(bot.launch?.agent || '')}|${String(bot.launch?.model || '')}|${String(bot.model || '')}|${optsSig}`;
    }

    async function refreshBots() {
      if (disposed) return;
      const prevById = new Map();
      for (let i = 0; i < bots.length; i += 1) {
        if (bots[i]?.id) prevById.set(bots[i].id, bots[i]);
      }
      const nextBots = await fetchBotsCatalog(win);
      if (disposed) return;
      // Orca v1.4.304 (#62029/#62387/#62382): evict cached Home/direct models when Bot agent or launch model/effort changes
      const st = store && isFn(store.getState) ? store.getState() : null;
      for (let i = 0; i < nextBots.length; i += 1) {
        const nb = nextBots[i];
        if (!nb || !nb.id) continue;
        const pb = prevById.get(nb.id);
        if (!pb || botLaunchSignature(pb) === botLaunchSignature(nb)) continue;
        const sidsToEvict = new Set();
        for (const rec of [pb, nb]) {
          for (const rawSid of [rec.chatSessionId, rec.homeChatSessionId, rec.homeSessionId]) {
            const s = String(rawSid || '').trim();
            if (s) sidsToEvict.add(s);
          }
          if (st?.unifiedTabsByWorktree && rec.folderWorkspaceId) {
            const rawFid = String(rec.folderWorkspaceId).trim();
            const strippedFid = stripWorkspacePrefix(rawFid);
            const prefFid = strippedFid ? `folder:${strippedFid}` : '';
            const tabs =
              st.unifiedTabsByWorktree[prefFid] ||
              st.unifiedTabsByWorktree[rawFid] ||
              st.unifiedTabsByWorktree[strippedFid] ||
              [];
            for (let ti = 0; ti < tabs.length; ti += 1) {
              if (tabs[ti]?.contentType === 'agent-session' && tabs[ti].entityId) {
                sidsToEvict.add(String(tabs[ti].entityId).trim());
              }
            }
          }
        }
        for (const sid of sidsToEvict) {
          modelCache.delete(sid);
          pendingModelLookups.delete(sid);
        }
      }
      bots = nextBots;
      botsLoaded = true;
      clearBootBotsTimer();
      if (!disposed) recompute('bots_refresh');
    }

    // Window active + botChanges + passive scroll review hooks
    const api = win?.api;
    if (api?.ui && isFn(api.ui.onWindowActiveChanged)) {
      const unsub = safeTry(() =>
        api.ui.onWindowActiveChanged((act) => {
          if (disposed) return;
          windowActive = Boolean(act);
          reviewTracker.setWindowActive(windowActive);
          syncReasoningPolling();
          if (onWindowActive) safeTry(() => onWindowActive(windowActive));
        })
      );
      if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
    }
    if (win && isFn(win.addEventListener)) {
      const onWinBlur = () => {
        if (disposed) return;
        windowActive = false;
        reviewTracker.setWindowActive(false);
        syncReasoningPolling();
      };
      const onWinFocus = () => {
        if (disposed) return;
        windowActive = true;
        reviewTracker.setWindowActive(true);
        syncReasoningPolling();
      };
      win.addEventListener('blur', onWinBlur);
      win.addEventListener('focus', onWinFocus);
      cleanupFns.push(() => {
        safeTry(() => win.removeEventListener('blur', onWinBlur));
        safeTry(() => win.removeEventListener('focus', onWinFocus));
      });
    }

    if (api?.botChanges && isFn(api.botChanges.onChanged)) {
      const unsub = safeTry(() =>
        api.botChanges.onChanged(() => {
          if (!disposed) refreshBots();
        })
      );
      if (isFn(unsub)) cleanupFns.push(() => safeTry(unsub));
    }

    if (doc && isFn(doc.addEventListener)) {
      const onScrollCapture = () => {
        if (disposed || !store || !reviewTracker.hasUnreviewed()) return;
        const visible = getVisibleActivePaneKeys(store);
        for (const pk of visible) {
          const conv = convByPaneKey.get(pk);
          if (conv) reviewTracker.notifyScroll(pk, conv, store);
        }
      };
      doc.addEventListener('scroll', onScrollCapture, { passive: true, capture: true });
      cleanupFns.push(() => safeTry(() => doc.removeEventListener('scroll', onScrollCapture, { capture: true })));
    }

    const readyPromise = (async () => {
      if (!store) {
        store = await acquireOrcaAppStore({
          window: win,
          document: doc,
          storeUrl: opts.storeUrl,
          importModule: opts.importModule,
        });
      }
      if (disposed) return { storeConnected: false };
      storeConnected = Boolean(store);
      attachStructuredFeedSubscription();
      if (storeConnected) {
        attachStoreSubscription();
      } else {
        attachFallbackIpc();
      }
      await loadInitialBotsWithGuard();
      if (disposed) return { storeConnected, conversationsCount: 0, botsCount: 0 };
      recompute('boot');
      return { storeConnected, conversationsCount: conversations.length, botsCount: bots.length };
    })();

    return {
      ready: readyPromise,
      isStoreConnected: () => storeConnected,
      isBotsLoaded: () => botsLoaded,
      getAbsorbedPaneKeys: () => [...lastAbsorbedPaneKeys],
      getStore: () => store,
      getBots: () => [...bots],
      getConversations: () => [...conversations],
      getConversation: (paneKey) => convByPaneKey.get(paneKey) || null,
      refresh: () => recompute('manual'),
      tickReview: (dtMs) => reviewTracker.tick(dtMs, store, convByPaneKey),
      getReviewStats: () => reviewTracker.getStats(),
      getBridgeStats: () => ({
        bootAtMs,
        historicalFiltered: filterStats.historicalFiltered,
        retiredSuppressed: filterStats.retiredSuppressed,
        retiredTurnKeysCount: retiredTurnKeys.size,
        seenActiveCount: seenActivePaneKeys.size,
        reasoningCacheSize: reasoningBySessionId.size,
        turnTaskCacheSize: turnTaskCacheBySid.size,
      }),
      ensureTurnTask,
      markSessionRetired,
      notifyMascotClick: (paneKey) => reviewTracker.notifyMascotClick(paneKey),
      setWindowActive: (act) => {
        windowActive = Boolean(act);
        reviewTracker.setWindowActive(windowActive);
        syncReasoningPolling();
      },
      jumpTo: async (paneKeyOrConv) => {
        const conv = typeof paneKeyOrConv === 'string' ? convByPaneKey.get(paneKeyOrConv) : paneKeyOrConv;
        if (!conv) return false;
        const targetConv = conv.isResident && conv.jumpTargetConv ? conv.jumpTargetConv : conv;
        if (!conv.isResident) reviewTracker.notifyMascotClick(conv.paneKey);
        return jumpToConversation(store, targetConv, { document: doc, window: win });
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        clearBootBotsTimer();
        clearReasoningTimer();
        clearEmitTimer();
        for (let i = 0; i < cleanupFns.length; i += 1) safeTry(cleanupFns[i]);
        cleanupFns.length = 0;
        reviewTracker.clear();
        convByPaneKey.clear();
        modelCache.clear();
        pendingModelLookups.clear();
        lastAgentBySessionId.clear();
        reasoningBySessionId.clear();
        reasoningInFlight.clear();
        turnTaskCacheBySid.clear();
        turnTaskInFlight.clear();
        fallbackStatusMap.clear();
        structuredStatusBySessionId.clear();
        recentToolsByPaneKey.clear();
        seenActivePaneKeys.clear();
        retiredTurnKeys.clear();
        lastAbsorbedPaneKeys = [];
        conversations = [];
        bots = [];
      },
    };
  }

  const api = Object.freeze({
    VERSION: '2.0.0',
    STRUCTURED_PREFIX,
    SUBAGENT_MARKER,
    AGENT_SPECIES_MAP,
    STORE_WATCH_KEYS,
    parsePaneKey,
    resolveAgentSpecies,
    shouldIgnoreAgentStatusPacket,
    extractExplicitAgentState,
    resolveModuleHref,
    findStoreUrlInDocument,
    findStoreCandidateUrlsInDocument,
    acquireOrcaAppStore,
    fetchBotsCatalog,
    stripWorkspacePrefix,
    resolveBotOwnerForWorktree,
    fetchStructuredSessionModel,
    parseDshModelTuple,
    stripModelWindowSuffix,
    sanitizeResolvedModelLabel,
    readDomComposerModelLabel,
    hasApprovalWaitTerminalTitle,
    resolveRuntimeTerminalTitle,
    classifyWorkPhase,
    resolveDomTabId,
    selectActiveTabForWorktree,
    TOOL_KIND_EXACT,
    ACTION_LABEL_CN,
    sanitizeTargetText,
    summarizeTurnTask,
    cleanCandidateTitle,
    shortenPathTarget,
    shortenUrlTarget,
    classifyToolName,
    extractTurnTaskFromHistoryPage,
    extractLatestTurnReasoningFromHistoryPage,
    extractLiveActivityDetail,
    extractSessionName,
    extractTaskSummary,
    intersectRects,
    isElementVisiblyPainted,
    findBotSidebarEntryCard,
    findBotSidebarLineForWorktree,
    resolveHighlightAnchorsForConversation,
    discoverLiveConversations,
    getVisibleActivePaneKeys,
    findMountedContainerForConv,
    isOverlayScrolledToBottom,
    isOverlayRectVisible,
    createReviewedSessionTracker,
    jumpToConversation,
    jumpToConversationViaDom,
    createLiveOrcaBridge,
  });

  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  if (G) G.__ORCA_PRISM_BRIDGE__ = api;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__ORCA_PRISM_BRIDGE__ = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
