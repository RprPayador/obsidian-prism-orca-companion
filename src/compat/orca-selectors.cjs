// Centralized 3-tier resilient selector registry for Orca Desktop v1.4.287-v1.4.324 (L0 readonly data + evaluator, zero deps)
'use strict';

const CONTRACT_TIERS = Object.freeze({
  CRITICAL: 'critical',
  MAJOR: 'major',
  OPTIONAL: 'optional',
});

const PROBE_STATUSES = Object.freeze({
  OK: 'OK',
  FALLBACK_ONLY: 'FALLBACK_ONLY',
  BROKEN_CRITICAL: 'BROKEN_CRITICAL',
});

const mkContract = (id, tier, scope, sinceOrcaVersion, affectedModules, primary, fallback, structural) =>
  Object.freeze({
    id,
    tier,
    scope,
    sinceOrcaVersion,
    affectedModules: Object.freeze(affectedModules),
    primary: Object.freeze({ selector: primary[0], description: primary[1] }),
    fallback: Object.freeze({ selector: fallback[0], description: fallback[1] }),
    structural: Object.freeze({ selector: structural[0], description: structural[1], fragile: true }),
  });

// Orca Desktop v1.4.287 verified DOM anchors (primary -> semantic fallback -> fragile structural fallback)
const ORCA_SELECTOR_CONTRACTS = Object.freeze([
  mkContract(
    'appRoot',
    'critical',
    'shell',
    '1.4.287',
    ['orca-glass.css', 'orca-bg-host.js', 'orca-mascot-dock.js'],
    ['#root', 'Main React mount root container'],
    ['body > div[id="root"], [data-orca-app-root]', 'App root element fallback'],
    ['body > div:first-child', 'Top-level body child structural fallback']
  ),
  mkContract(
    'nativeChatRoot',
    'critical',
    'conversation',
    '1.4.287',
    ['orca-glass.css', 'orca-bg-host.js'],
    ['[data-native-chat-root]', 'Center Native Chat canvas root (overrides 80% gray veil)'],
    ['[data-terminal-chat-pane], [data-structured-agent-session-overlay-tab-id], [data-room-overlay-tab-id]', 'Native chat pane / overlay container'],
    ['#root main, main[class*="chat"]', 'Main chat structural fallback']
  ),
  mkContract(
    'leftColumn',
    'major',
    'shell',
    '1.4.287',
    ['orca-glass.css'],
    ['[data-app-left-column]', 'Left workspace/project column shell'],
    ['[data-worktree-sidebar-container], .bg-worktree-sidebar, .bg-sidebar', 'Worktree sidebar semantic surface'],
    ['#root aside:first-of-type', 'First aside structural fallback']
  ),
  mkContract(
    'worktreeSidebar',
    'major',
    'shell',
    '1.4.287',
    ['orca-glass.css', 'orca-mascot-dock.js'],
    ['[data-worktree-sidebar-container]', 'Left worktree sidebar container'],
    ['.bg-worktree-sidebar, .worktree-sidebar-scrollbar', 'Worktree sidebar surface class'],
    ['[data-app-left-column] nav, [data-app-left-column] > div', 'Left column inner container']
  ),
  mkContract(
    'rightSidebar',
    'major',
    'shell',
    '1.4.287',
    ['orca-glass.css', 'orca-mascot-dock.js'],
    ['[data-right-sidebar-panel], [data-right-sidebar-panel-column], [data-right-sidebar-panel-card]', 'Right inspector / plugin sidebar panel'],
    ['[data-right-sidebar-open], [data-testid="right-sidebar"], .bg-sidebar[data-side="right"]', 'Right sidebar fallback anchor'],
    ['#root aside:last-of-type', 'Last aside structural fallback']
  ),
  mkContract(
    'statusBar',
    'critical',
    'shell',
    '1.4.287',
    ['orca-glass.css', 'orca-mascot-dock.js'],
    ['[data-orca-status-bar]', 'Bottom 24px Orca status bar (mascot stage sits 26px above)'],
    ['footer[data-status-bar], .orca-status-bar', 'Status bar semantic fallback'],
    ['#root footer, body footer', 'Footer structural fallback']
  ),
  mkContract(
    'tabBar',
    'major',
    'shell',
    '1.4.287',
    ['orca-glass.css'],
    ['[data-tab-group-strip-id], .bg-tab-bar, .titlebar-left, .titlebar-left-floating', 'Top window tab bar (v1.4.294 rounded pill strip + v1.4.287 .bg-tab-bar) or left titlebar shell'],
    ['.titlebar, [role="tablist"]', 'Titlebar / tablist semantic fallback'],
    ['#root header', 'Header structural fallback']
  ),
  mkContract(
    'workbenchShell',
    'major',
    'shell',
    '1.4.287',
    ['orca-glass.css'],
    ['[data-workspace-shell-content], [data-terminal-workbench-container]', 'Real Orca center workspace shell container'],
    ['[data-app-page-column], #root main', 'Page column / main structural fallback'],
    ['#root > div', 'Root child shell structural fallback']
  ),
  mkContract(
    'nativeChatDock',
    'major',
    'conversation',
    '1.4.287',
    ['orca-glass.css', 'orca-mascot-dock.js'],
    ['[data-native-chat-dock]', 'Native chat composer dock (mascot corner-dock avoids overlapping)'],
    ['[data-native-chat-prompt-editor], [data-native-chat-root] form', 'Prompt editor / composer form'],
    ['[data-native-chat-root] > div:last-child', 'Chat root tail child fallback']
  ),
  mkContract(
    'themeBackgroundVideo',
    'optional',
    'shell',
    '1.4.287',
    ['orca-glass.css', 'orca-bg-host.js'],
    ['.theme-background-video', 'Official plugin background video host (paused/hidden while Route B active)'],
    ['.theme-background-video video, body > div > video[loop]', 'Background video element'],
    ['body video[muted][loop]', 'Muted looping body video fallback']
  ),
  mkContract(
    'petOverlay',
    'optional',
    'overlay',
    '1.4.287',
    ['orca-mascot-dock.js'],
    ['div[aria-hidden="true"].pointer-events-none.fixed.z-40', 'Orca v1.4.287 built-in PetOverlay (avoided by corner-dock)'],
    ['[data-orca-pet-overlay], .orca-pet-overlay, [data-pet-overlay]', 'Explicit PetOverlay attribute/class fallback'],
    ['body > div.fixed.z-40', 'Fixed z-40 overlay structural fallback']
  ),
  mkContract(
    'settingsNavCurrent',
    'optional',
    'settings',
    '1.4.287',
    ['orca-settings-ui.js'],
    ['button[aria-current="page"][data-current="true"]', 'Orca v1.4.287 active Settings sidebar navigation item'],
    ['button[data-current="true"], button[aria-current="page"], [role="tab"][aria-selected="true"]', 'Settings active nav tab fallback'],
    ['nav button[aria-current]', 'Sidebar nav active button structural fallback']
  ),
  mkContract(
    'settingsGroupHeading',
    'optional',
    'settings',
    '1.4.287',
    ['orca-settings-ui.js'],
    ['[data-settings-group-heading]', 'Orca v1.4.287 native Settings section group heading'],
    ['section.scroll-mt-8 h3, [data-app-page-column] section h3', 'Settings section heading fallback'],
    ['main section h3', 'Main section heading structural fallback']
  ),
  // ---------------------------------------------------------------------------------------------
  // Orca Desktop v1.4.305-v1.4.310 additions (#63447 "main-owned layout and multiple windows",
  // #66804 right-sidebar width, status-bar usage machine switcher, composer popover surfaces).
  // All are `optional`: they are advisory surfaces the companion styles when present, so an
  // older DOM (v1.4.287-v1.4.304) never degrades the probe to FALLBACK_ONLY/BROKEN_CRITICAL.
  // ---------------------------------------------------------------------------------------------
  mkContract(
    'multiWindowShell',
    'optional',
    'shell',
    '1.4.310',
    ['orca-glass.css'],
    ['[data-shell-card][data-workspace-window], [data-shell-card][data-bot-window]', 'v1.4.310 #63447 shell card tagged as a workspace window or bot window'],
    ['[data-workspace-window], [data-bot-window], [data-shell-card]', 'Window-scoped shell card marker fallback'],
    ['.app-shell-frame, [data-shell-card]', 'App shell frame structural fallback']
  ),
  mkContract(
    'tabWindowChip',
    'optional',
    'shell',
    '1.4.310',
    ['orca-glass.css'],
    ['[data-tab-window-chip]', 'v1.4.310 TabWindowStripChips owner-window chip inside the tab strip'],
    ['[data-tab-window-fallback], [data-scoped-window-sidebar]', 'Tab hosted inside the left sidebar (TabWindowSidebarHost)'],
    ['[data-tab-group-strip-id], [data-worktree-sidebar-container]', 'Tab strip / sidebar structural fallback']
  ),
  mkContract(
    'windowMarkerBadge',
    'optional',
    'shell',
    '1.4.310',
    ['orca-glass.css'],
    ['[data-window-marker-badge], [data-window-marker-avatar]', 'v1.4.310 WindowMarkerBadge owner-window avatar/badge'],
    ['[data-worktree-window-marker], [data-project-window-marker], [data-window-number]', 'Sidebar worktree/project window marker fallback'],
    ['[data-worktree-sidebar-container], [data-worktree-id]', 'Sidebar structural fallback']
  ),
  mkContract(
    'usageMachinePicker',
    'optional',
    'shell',
    '1.4.310',
    ['orca-settings-ui.js', 'orca-glass.css'],
    ['[data-usage-machine-picker]', 'v1.4.310 UsageMachineSwitcher inside the status-bar usage area'],
    ['[data-usage-options-menu], [data-usage-area]', 'Usage options menu / usage area fallback'],
    ['[data-orca-status-bar]', 'Status bar structural fallback']
  ),
  mkContract(
    'panelSurfacePopover',
    'optional',
    'conversation',
    '1.4.310',
    ['orca-glass.css'],
    ['.bg-panel-surface', 'v1.4.310 PopoverContent uses --panel-surface/--panel-border-default (composer model & attach pickers)'],
    ['[data-radix-popper-content-wrapper], [role="menu"], [role="listbox"]', 'Radix popper / menu / listbox surface fallback'],
    ['body', 'Document body structural fallback']
  ),
  mkContract(
    'quietBannerSurface',
    'optional',
    'conversation',
    '1.4.310',
    ['orca-glass.css'],
    ['.bg-quiet-banner-surface', 'v1.4.310 PaneTopWarningBanner uses --quiet-banner-surface'],
    ['[data-pane-top-banner], .pane-top-banner', 'Pane top banner fallback'],
    ['[data-terminal-workbench-container], [data-workspace-shell-content]', 'Pane/workbench structural fallback']
  ),
  // ---------------------------------------------------------------------------------------------
  // Orca Desktop v1.4.311-v1.4.314 additions (#68001 unified composer tray stack, v1.4.313 grouped
  // Settings pages with [data-settings-active-section] & CommandDialog [data-command-dialog-surface],
  // and v1.4.314 non-workspace [data-shell-card-page] / .app-layout[data-landing] shell markers).
  // All remain `optional` so v1.4.287-v1.4.310 DOM snapshots always probe OK.
  // ---------------------------------------------------------------------------------------------
  mkContract(
    'composerTrayStack',
    'optional',
    'conversation',
    '1.4.311',
    ['orca-glass.css'],
    ['[data-native-chat-composer-tray-stack], [data-native-chat-composer-tray-frame]', 'v1.4.311 #68001 unified docked composer tray stack above .native-chat-composer-card'],
    ['[data-native-chat-joined-card], [data-native-chat-tasks-slot], [data-native-chat-mcp-tray]', 'Composer joined card / tasks slot / MCP tray fallback'],
    ['[data-native-chat-dock], [data-native-chat-root]', 'Native chat dock structural fallback']
  ),
  mkContract(
    'settingsActiveSection',
    'optional',
    'settings',
    '1.4.313',
    ['orca-settings-ui.js', 'orca-glass.css'],
    ['[data-settings-active-section]', 'v1.4.313 Settings scroll container stamping activeSectionId across grouped pages'],
    ['.settings-content-scroll, [data-settings-section]', 'Settings scroll / section fallback'],
    ['.settings-view-shell, [data-app-page-column]', 'Settings shell / page column structural fallback']
  ),
  mkContract(
    'commandDialogSurface',
    'optional',
    'overlay',
    '1.4.313',
    ['orca-glass.css'],
    ['[data-command-dialog-surface]', 'v1.4.313 CommandDialog overlay & content surface marker'],
    ['[data-slot="command-dialog-content"], [role="dialog"]', 'Command dialog content / dialog fallback'],
    ['body', 'Document body structural fallback']
  ),
  mkContract(
    'shellCardPage',
    'optional',
    'shell',
    '1.4.314',
    ['orca-glass.css'],
    ['[data-shell-card] [data-workspace-shell-content][data-shell-card-page], .app-layout[data-landing]', 'v1.4.314 non-workspace shell card page & Landing layout marker'],
    ['[data-shell-card] [data-workspace-shell-content][data-shell-card-settings], [data-window-controls-inset]', 'Settings shell card / window controls inset fallback'],
    ['[data-workspace-shell-content], [data-shell-card]', 'Workspace shell card structural fallback']
  ),
  // ---------------------------------------------------------------------------------------------
  // Orca Desktop v1.4.315-v1.4.317 additions (Bot Folders [data-bot-folder] / [data-bot-no-folder],
  // Sidebar Threads [data-sidebar-threads-split] / [data-thread-target], redesigned
  // [data-agent-launch-card], and main-window Settings layout [data-main-settings] /
  // [data-settings-navigation-sheet]). All stay `optional` so v1.4.287-v1.4.317 shells probe OK.
  // ---------------------------------------------------------------------------------------------
  mkContract(
    'botFolder',
    'optional',
    'shell',
    '1.4.315',
    ['orca-glass.css'],
    ['[data-bot-folder], [data-bot-folder-header], [data-bot-no-folder]', 'v1.4.315-v1.4.317 Bot Folders row, folder header & sticky No-folder drop bar'],
    ['[data-bot-new-menu], [data-bot-parent-folder], [data-bot-group-header]', 'Bot new menu / parent folder / group header fallback'],
    ['[data-bot-sidebar-list], [data-worktree-sidebar-container]', 'Bot sidebar list / worktree sidebar structural fallback']
  ),
  mkContract(
    'sidebarThreads',
    'optional',
    'shell',
    '1.4.316',
    ['orca-glass.css', 'orca-settings-ui.js'],
    ['[data-sidebar-threads-split], [data-thread-target]', 'v1.4.316-v1.4.317 Sidebar Threads split section & thread card trigger'],
    ['[data-sidebar-bots-split], [data-worktree-sidebar-container]', 'Sidebar bots split / worktree sidebar fallback'],
    ['[data-app-left-column] aside, [data-app-left-column]', 'Left sidebar column structural fallback']
  ),
  mkContract(
    'agentLaunchCard',
    'optional',
    'overlay',
    '1.4.317',
    ['orca-glass.css'],
    ['[data-agent-launch-card]', 'v1.4.316-v1.4.317 redesigned AgentLaunchCard with inline prompt composer & model button'],
    ['[data-agent-launch-picker], [data-agent-launch-setup]', 'Legacy agent launch picker / setup container fallback'],
    ['[data-radix-popper-content-wrapper], [role="dialog"]', 'Popper / dialog structural fallback']
  ),
  mkContract(
    'mainSettingsShell',
    'optional',
    'settings',
    '1.4.317',
    ['orca-glass.css', 'orca-settings-ui.js'],
    ['.app-layout[data-main-settings], [data-settings-navigation-sheet]', 'v1.4.317 main-window Settings layout attribute & navigation sheet marker'],
    ['[data-settings-active-section], .settings-view-shell', 'Settings active section / view shell fallback'],
    ['[data-shell-card] [data-workspace-shell-content], #root', 'Shell content / root structural fallback']
  ),
  // ---------------------------------------------------------------------------------------------
  // Orca Desktop v1.4.318-v1.4.322 additions. `sinceOrcaVersion` records the release where the
  // companion-relevant host rule or layout contract surfaced:
  //   - v1.4.318: user-bubble table/code CSS isolation rule on [data-native-chat-user-bubble]
  //     .native-chat-markdown (attribute itself already existed in v1.4.317)
  //   - v1.4.320: tinted-frame shell (.app-layout[data-frame-tinted] / [data-shell-card-slot]) and
  //     customizable sidebar sections ([data-sidebar-section-sized] added in v1.4.320;
  //     [data-sidebar-content-viewport] already existed in v1.4.317 SidebarContentViewport.tsx)
  //   - v1.4.322: cross-window drag drop-target overlay ([data-window-drop-highlight])
  // All stay `optional` so v1.4.287-v1.4.322 shells probe OK (brokenCritical 0).
  // ---------------------------------------------------------------------------------------------
  mkContract(
    'frameTintedShell',
    'optional',
    'shell',
    '1.4.320',
    ['orca-glass.css'],
    ['.app-layout[data-frame-tinted], [data-shell-card-slot]', 'v1.4.320-v1.4.322 tinted frame root & shell card clip slot'],
    ['[data-shell-card] [data-workspace-shell-content][data-shell-card-right-connected], .app-layout[data-main-settings]', 'Right-connected shell card / main settings layout fallback'],
    ['[data-shell-card], #root > .app-layout', 'Shell card / app layout structural fallback']
  ),
  mkContract(
    'sidebarSectionsViewport',
    'optional',
    'shell',
    '1.4.320',
    ['orca-glass.css'],
    ['[data-sidebar-content-viewport], [data-sidebar-section-sized]', 'v1.4.320 customizable sidebar sections ([data-sidebar-section-sized] added in v1.4.320; [data-sidebar-content-viewport] present since v1.4.317)'],
    ['[data-sidebar-projects-list], [data-sidebar-bots-split], [data-sidebar-threads-split]', 'Sidebar projects / bots / threads split fallback'],
    ['[data-worktree-sidebar-container], [data-app-left-column]', 'Worktree sidebar / left column structural fallback']
  ),
  mkContract(
    'windowDropHighlight',
    'optional',
    'overlay',
    '1.4.322',
    ['orca-glass.css'],
    ['[data-window-drop-highlight]', 'v1.4.322 cross-window drag drop-target highlight overlay'],
    ['[data-tab-id][data-pane-drop-tab], [data-worktree-drag-left-window]', 'Terminal pane-to-tab drop / cross-window worktree drag fallback'],
    ['body', 'Document body structural fallback']
  ),
  mkContract(
    'userBubbleCodeSurface',
    'optional',
    'conversation',
    '1.4.318',
    ['orca-glass.css'],
    ['[data-native-chat-user-bubble] .native-chat-markdown', 'v1.4.318 user-bubble table/code CSS isolation rule on [data-native-chat-user-bubble] .native-chat-markdown (attribute present since v1.4.317)'],
    ['[data-native-chat-root] .bg-chat-user-surface, [data-native-chat-dock-transcript]', 'User bubble surface / native chat dock transcript fallback'],
    ['[data-native-chat-root], #root main', 'Native chat root / main structural fallback']
  ),
  // ---------------------------------------------------------------------------------------------
  // Orca Desktop v1.4.323-v1.4.324 additions:
  //   - v1.4.323: collapsible Pinned Bots section header ([data-bot-pins-header], #81647) and
  //     sent desktop user-bubble bot mention chip ([data-native-chat-user-bubble] [data-orca-mention="bot"], #81754)
  //   - v1.4.324: full-pane read-only Claude subagent sheet ([data-native-chat-subagent-sheet], #83714,
  //     switched from bg-chat-sheet to bg-chat-canvas inside [data-native-chat-root]) and agent-driven
  //     browser tab highlight ([data-tab-strip-slot][data-agent-driving], #83401)
  // All stay `optional` so v1.4.287-v1.4.322 shells probe OK (brokenCritical 0).
  // ---------------------------------------------------------------------------------------------
  mkContract(
    'botPinsHeader',
    'optional',
    'shell',
    '1.4.323',
    ['orca-glass.css'],
    ['[data-bot-pins-header]', 'v1.4.323 #81647 collapsible Pinned Bots section header at top of Bots sidebar'],
    ['[data-bot-filed-in], [data-bot-sidebar-list] [data-bot-row]', 'Pinned bot filed-in marker / bot sidebar row fallback'],
    ['[data-bot-sidebar-list], [data-worktree-sidebar-container]', 'Bot sidebar list / worktree sidebar structural fallback']
  ),
  mkContract(
    'botMentionChip',
    'optional',
    'conversation',
    '1.4.323',
    ['orca-glass.css'],
    ['[data-native-chat-user-bubble] [data-orca-mention="bot"]', 'v1.4.323 #81754 sent desktop user-bubble bot mention chip using --chat-mention-foreground/surface'],
    ['[data-orca-mention="bot"], [data-native-chat-user-bubble] .native-chat-markdown', 'Bot mention span / user bubble markdown fallback'],
    ['[data-native-chat-root], #root main', 'Native chat root / main structural fallback']
  ),
  mkContract(
    'subagentSheet',
    'optional',
    'conversation',
    '1.4.324',
    ['orca-glass.css'],
    ['[data-native-chat-subagent-sheet]', 'v1.4.324 #83714 full-pane read-only Claude subagent sheet (bg-chat-canvas over inert parent chat)'],
    ['[data-native-chat-root] [role="dialog"][aria-modal="true"]', 'In-pane modal dialog sheet fallback'],
    ['[data-native-chat-root], #root main', 'Native chat root / main structural fallback']
  ),
  mkContract(
    'agentDrivingTab',
    'optional',
    'shell',
    '1.4.324',
    ['orca-glass.css'],
    ['[data-tab-strip-slot][data-agent-driving]', 'v1.4.324 #83401 agent-controlled browser tab slot wrapping div[data-tab-id][data-active] with violet --ai-action-accent inner glow'],
    ['[data-agent-driving], [data-tab-group-strip-id] [data-tab-id], [data-tab-group-strip-id] [data-testid="sortable-tab"]', 'Agent-driving marker / browser or sortable tab fallback'],
    ['[data-tab-group-strip-id], #root header', 'Tab group strip / header structural fallback']
  ),
]);

// Interactive controls excluded from background click-ripple trigger
const ORCA_CLICK_EXCLUDE_SELECTOR =
  'button, a, input, textarea, select, [contenteditable="true"], [data-native-chat-prompt-editor], .monaco-editor, .xterm, [role="dialog"], [role="menu"]';

const ORCA_MODAL_SELECTOR = '[role="dialog"], [role="alertdialog"]';

function safeQueryAll(doc, selector) {
  if (!doc || typeof doc.querySelectorAll !== 'function' || !selector) return [];
  try {
    const list = doc.querySelectorAll(selector);
    return list ? Array.from(list) : [];
  } catch {
    return [];
  }
}

function inspectMatchGeometry(nodes) {
  let visibleCount = 0;
  let sampleRect = null;
  for (let i = 0; i < nodes.length; i += 1) {
    const el = nodes[i];
    if (!el || typeof el.getBoundingClientRect !== 'function') continue;
    try {
      const r = el.getBoundingClientRect();
      if (!r || typeof r.width !== 'number' || typeof r.height !== 'number') continue;
      if (r.width > 0 && r.height > 0) {
        visibleCount += 1;
        if (!sampleRect) {
          sampleRect = {
            x: Math.round(r.x ?? r.left ?? 0),
            y: Math.round(r.y ?? r.top ?? 0),
            width: Math.round(r.width),
            height: Math.round(r.height),
          };
        }
      }
    } catch {}
  }
  return { visibleCount, sampleRect };
}

function evaluateSelectorsInDoc(doc, opts = {}) {
  const contracts = Array.isArray(opts.contracts) ? opts.contracts : ORCA_SELECTOR_CONTRACTS;
  const snapshotShellOnly = opts.snapshotShellOnly === true;
  const results = [];
  let primary = 0;
  let fallback = 0;
  let structural = 0;
  let missing = 0;
  let deferred = 0;
  let brokenCritical = 0;
  let degradedCore = 0;

  for (let i = 0; i < contracts.length; i += 1) {
    const c = contracts[i];
    const pNodes = safeQueryAll(doc, c.primary?.selector);
    const fNodes = pNodes.length ? [] : safeQueryAll(doc, c.fallback?.selector);
    const sNodes = pNodes.length || fNodes.length ? [] : safeQueryAll(doc, c.structural?.selector);

    let matchedLayer = 'none';
    let matchedNodes = [];
    let status = 'MISSING';
    let fragile = false;
    let matchedSelector = '';

    if (pNodes.length > 0) {
      matchedLayer = 'primary';
      matchedNodes = pNodes;
      status = 'OK';
      matchedSelector = c.primary.selector;
      primary += 1;
    } else if (fNodes.length > 0) {
      matchedLayer = 'fallback';
      matchedNodes = fNodes;
      status = 'FALLBACK_ONLY';
      matchedSelector = c.fallback.selector;
      fallback += 1;
      if (c.tier === 'critical' || c.tier === 'major') degradedCore += 1;
    } else if (sNodes.length > 0) {
      matchedLayer = 'structural';
      matchedNodes = sNodes;
      status = 'FALLBACK_ONLY';
      fragile = c.structural?.fragile !== false;
      matchedSelector = c.structural.selector;
      structural += 1;
      if (c.tier === 'critical' || c.tier === 'major') degradedCore += 1;
    } else if (snapshotShellOnly && c.scope !== 'shell') {
      status = 'DEFERRED_DYNAMIC';
      deferred += 1;
    } else {
      status = c.tier === 'critical' ? 'BROKEN_CRITICAL' : 'MISSING';
      missing += 1;
      if (c.tier === 'critical') brokenCritical += 1;
    }

    const geom = inspectMatchGeometry(matchedNodes);
    results.push({
      id: c.id,
      tier: c.tier,
      scope: c.scope || 'shell',
      status,
      matchedLayer,
      fragile,
      count: matchedNodes.length,
      visibleCount: geom.visibleCount,
      sampleRect: geom.sampleRect,
      sinceOrcaVersion: c.sinceOrcaVersion,
      affectedModules: Array.isArray(c.affectedModules) ? [...c.affectedModules] : [],
      matchedSelector,
    });
  }

  const overallStatus =
    brokenCritical > 0
      ? PROBE_STATUSES.BROKEN_CRITICAL
      : degradedCore > 0
      ? PROBE_STATUSES.FALLBACK_ONLY
      : PROBE_STATUSES.OK;

  return {
    overallStatus,
    mode: snapshotShellOnly ? 'shell-snapshot' : 'strict',
    total: contracts.length,
    counts: { primary, fallback, structural, missing, deferred, brokenCritical },
    results,
  };
}

// Pure read-only expression for CDP Runtime.evaluate against a live Orca window (zero writes, zero clicks)
function buildLiveProbeExpression(contracts = ORCA_SELECTOR_CONTRACTS, opts = {}) {
  const payload = JSON.stringify(
    contracts.map((c) => ({
      id: c.id,
      tier: c.tier,
      scope: c.scope || 'shell',
      sinceOrcaVersion: c.sinceOrcaVersion,
      affectedModules: c.affectedModules,
      primary: c.primary.selector,
      fallback: c.fallback.selector,
      structural: c.structural.selector,
      structuralFragile: c.structural.fragile !== false,
    }))
  );
  const shellOnlyFlag = opts.snapshotShellOnly === true ? 'true' : 'false';
  return `(() => {
  const contracts = ${payload}, shellOnly = ${shellOnlyFlag};
  const qsa = (sel) => { try { return sel ? Array.from(document.querySelectorAll(sel)) : []; } catch { return []; } };
  const geom = (nodes) => {
    let visibleCount = 0, sampleRect = null;
    for (let i = 0; i < nodes.length; i++) {
      try {
        const r = nodes[i].getBoundingClientRect();
        if (r && r.width > 0 && r.height > 0) {
          visibleCount += 1;
          if (!sampleRect) sampleRect = { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
        }
      } catch {}
    }
    return { visibleCount, sampleRect };
  };
  let primary = 0, fallback = 0, structural = 0, missing = 0, deferred = 0, brokenCritical = 0, degradedCore = 0;
  const results = contracts.map((c) => {
    const p = qsa(c.primary), f = p.length ? [] : qsa(c.fallback), s = p.length || f.length ? [] : qsa(c.structural);
    let matchedLayer = 'none', nodes = [], status = 'MISSING', fragile = false, matchedSelector = '';
    if (p.length) { matchedLayer = 'primary'; nodes = p; status = 'OK'; matchedSelector = c.primary; primary += 1; }
    else if (f.length) { matchedLayer = 'fallback'; nodes = f; status = 'FALLBACK_ONLY'; matchedSelector = c.fallback; fallback += 1; if (c.tier === 'critical' || c.tier === 'major') degradedCore += 1; }
    else if (s.length) { matchedLayer = 'structural'; nodes = s; status = 'FALLBACK_ONLY'; fragile = c.structuralFragile; matchedSelector = c.structural; structural += 1; if (c.tier === 'critical' || c.tier === 'major') degradedCore += 1; }
    else if (shellOnly && c.scope !== 'shell') { status = 'DEFERRED_DYNAMIC'; deferred += 1; }
    else { status = c.tier === 'critical' ? 'BROKEN_CRITICAL' : 'MISSING'; missing += 1; if (c.tier === 'critical') brokenCritical += 1; }
    const g = geom(nodes);
    return { id: c.id, tier: c.tier, scope: c.scope, status, matchedLayer, fragile, count: nodes.length, visibleCount: g.visibleCount, sampleRect: g.sampleRect, sinceOrcaVersion: c.sinceOrcaVersion, affectedModules: c.affectedModules, matchedSelector };
  });
  const overallStatus = brokenCritical > 0 ? 'BROKEN_CRITICAL' : (degradedCore > 0 ? 'FALLBACK_ONLY' : 'OK');
  return {
    overallStatus, mode: shellOnly ? 'shell-snapshot' : 'live', total: contracts.length,
    counts: { primary, fallback, structural, missing, deferred, brokenCritical },
    host: {
      title: String(document.title || ''),
      protocol: String((location && location.protocol) || ''),
      userAgent: typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '',
      hasWindowApi: Boolean(typeof window !== 'undefined' && window.api),
      hasAgentStatusApi: Boolean(typeof window !== 'undefined' && window.api && window.api.agentStatus),
      hasWindowActiveApi: Boolean(typeof window !== 'undefined' && window.api && window.api.ui && window.api.ui.onWindowActiveChanged),
      companionActive: Boolean(document.documentElement && document.documentElement.getAttribute('data-orca-prism') === '1'),
    },
    results,
  };
})()`;
}

module.exports = {
  CONTRACT_TIERS,
  PROBE_STATUSES,
  ORCA_SELECTOR_CONTRACTS,
  ORCA_CLICK_EXCLUDE_SELECTOR,
  ORCA_MODAL_SELECTOR,
  evaluateSelectorsInDoc,
  buildLiveProbeExpression,
};
