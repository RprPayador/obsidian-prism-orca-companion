// Native Visual Control Center for Obsidian Prism Orca Companion:
//   1. Native Card inside Orca Settings -> Appearance (#orca-prism-appearance-card)
//   2. Bottom Status-Bar Quick Trigger (#orca-prism-statusbar-trigger) + Floating Quick Popover (#orca-prism-quick-popover)
// Zero third-party deps, zero innerHTML/outerHTML/insertAdjacentHTML, zero animations when idle, 100% clean dispose().
(function (root) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const STYLE_ID = 'orca-prism-ui-style';
  const CARD_ID = 'orca-prism-appearance-card';
  const TRIGGER_ID = 'orca-prism-statusbar-trigger';
  const POPOVER_ID = 'orca-prism-quick-popover';
  const APPEARANCE_TEXT_RE = /^(?:外观|外觀|Appearance)$/i;
  const SETTINGS_EXCLUDE_TAB_RE = /^(?:通用|一般|General|入门清单|新手指南|Onboarding\s*checklist|代理|代理程式|智能体|Agents?|MCP(?:\s*(?:服务器|servers?))?|技能与\s*MCP|技能與\s*MCP|Skills?\s*&\s*MCP|AI\s*提供商账户.*|AI\s*Provider\s*Accounts?.*|Accounts?|账户|Orca\s*账户|Orca\s*帳戶|Orca\s*Account|用量与账户|用量與帳戶|Usage\s*&\s*Accounts?|编排|編排|Orchestration|Linear|Discord|计算机控制|电脑操控|Computer\s*Use|浏览器与电脑操控|瀏覽器與電腦操控|Browser\s*&\s*Computer\s*Use|语音|語音|Voice|聊天与语音|聊天與語音|Chat\s*&\s*Voice|工作区清理.*|Workspace\s*Cleanup.*|工作区与输入|工作區與輸入|Workspaces?\s*&\s*Input|集成|整合|Integrations?|移动端|行動裝置|Mobile|Bots|机器人|機器人|自动化|自動化|Automations?|产物.*|Artifacts?.*|分享技能.*|Shared\s*Skills?.*|Share\s*Skills?.*|分享链接|Shared\s*Links?|共享|分享|Sharing|代理会话搜索|Agent\s*Session\s*Search|Git\s*和源代码控制|Git\s*&\s*Source\s*Control|Git\s*与代码审查|Git\s*與審查|Git\s*&\s*Review|Source\s*Control|任务来源|Task\s*Sources?|终端|終端機|Terminal|快捷命令|Quick\s*Commands?|浏览器|Browser|手机模拟器|Mobile\s*Simulator|Mobile\s*Emulator|浮动工作区|悬浮工作区|Floating\s*Workspace|聊天界面|Chat\s*(?:Interface|UI)|输入与编辑|Input\s*&\s*Editing|通知|Notifications?|快捷键|键盘快捷键|鍵盤快速鍵|Shortcuts?|Keyboard\s*Shortcuts?|统计和使用情况|统计与使用情况|統計與用量|Usage(?:\s*&\s*Stats)?|Stats\s*&\s*Usage|SSH(?:\s*(?:主机|Hosts?))?|远程主机|遠端主機|Remote\s*Hosts?|远程(?:\s*Orca\s*服务器)?|Remote(?:\s*Orca\s*Servers?)?|macOS\s*(?:Permissions|权限)|隐私(?:与遥测|与安全)?|隱私權與安全性|Privacy(?:\s*&\s*(?:Telemetry|Security))?|插件.*|外掛.*|Plugins?.*|实验性|Experimental|高级|Advanced|开发工具.*|Dev\s*Tools.*|项目设置|Project\s*Settings|项目|Projects?|脚本(?:\s*[（(][^）)]*[）)])?|Scripts(?:\s*[（(][^）)]*[）)])?)$/i;

  const THEME_OPTIONS = Object.freeze([
    { id: 'auto',            label: '跟随系统', short: '跟随', c1: '#151924', c2: '#eef3fb', accent: '#5ba4cf' },
    { id: 'obsidian-dark',   label: '黑曜深色', short: '黑曜', c1: '#0d111a', c2: '#5ba4cf', accent: '#5ba4cf' },
    { id: 'crystal-light',   label: '晶莹浅色', short: '晶莹', c1: '#f2f6fd', c2: '#3b82f6', accent: '#3b82f6' },
    { id: 'warm-dark',       label: '暖炭深色', short: '暖炭', c1: '#1b1714', c2: '#d99252', accent: '#d99252' },
    { id: 'alabaster-light', label: '象牙浅色', short: '象牙', c1: '#f8f4ec', c2: '#b4783c', accent: '#b4783c' },
  ]);

  const BG_STYLE_OPTIONS = Object.freeze([
    { id: 'code',       label: '代码波场', short: '代码波场' },
    { id: 'lotus-pond', label: '荷塘水波', short: '荷塘水波' },
  ]);

  const DOCK_OPTIONS = Object.freeze([
    { id: 'ecosystem',   label: '全界面自由活动', short: '全界面' },
    { id: 'corner-dock', label: '角落停靠',       short: '角落' },
    { id: 'collapsed',   label: '收起托盘',       short: '收起' },
  ]);

  const PERF_OPTIONS = Object.freeze([
    { id: 'balanced', label: '均衡流畅', short: '均衡' },
    { id: 'eco',      label: '省电轻量', short: '省电' },
    { id: 'quality',  label: '高画质',   short: '高画质' },
  ]);

  const UI_CSS = `
#${CARD_ID} {
  --op-ui-bg: var(--card, #171717);
  --op-ui-surface: var(--secondary, #242428);
  --op-ui-border: var(--border, rgba(255, 255, 255, 0.10));
  --op-ui-fg: var(--foreground, #f0f0f0);
  --op-ui-muted: var(--muted-foreground, #a3a3a3);
  --op-ui-accent: #5ba4cf;
  --op-ui-accent-soft: rgba(91, 164, 207, 0.16);
  --op-ui-accent-ring: rgba(91, 164, 207, 0.50);
  --op-ui-switch-off: rgba(255, 255, 255, 0.18);
  --op-ui-switch-on: #5ba4cf;
  font-family: var(--app-font-family, "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif);
  color: var(--op-ui-fg);
  margin: 0;
}
:root:not(.dark):not([data-orca-prism-theme="obsidian-dark"]):not([data-orca-prism-theme="warm-dark"]):not([data-orca-prism-theme="alabaster-light"]) #${CARD_ID},
:root[data-orca-prism-theme="crystal-light"] #${CARD_ID} {
  --op-ui-bg: var(--card, #ffffff);
  --op-ui-surface: var(--secondary, #f1f5f9);
  --op-ui-border: var(--border, rgba(15, 23, 42, 0.10));
  --op-ui-fg: var(--foreground, #111827);
  --op-ui-muted: var(--muted-foreground, #64748b);
  --op-ui-accent: #2563eb;
  --op-ui-accent-soft: rgba(37, 99, 235, 0.11);
  --op-ui-accent-ring: rgba(37, 99, 235, 0.45);
  --op-ui-switch-off: rgba(15, 23, 42, 0.18);
  --op-ui-switch-on: #2563eb;
}
:root[data-orca-prism-theme="alabaster-light"] #${CARD_ID} {
  --op-ui-bg: var(--card, #fdfbf7);
  --op-ui-surface: var(--secondary, #e9e2d4);
  --op-ui-border: var(--border, rgba(42, 32, 20, 0.12));
  --op-ui-fg: var(--foreground, #1c1814);
  --op-ui-muted: var(--muted-foreground, #574f45);
  --op-ui-accent: #b54d28;
  --op-ui-accent-soft: rgba(181, 77, 40, 0.12);
  --op-ui-accent-ring: rgba(181, 77, 40, 0.45);
  --op-ui-switch-off: rgba(42, 32, 20, 0.18);
  --op-ui-switch-on: #b54d28;
}
#${CARD_ID} .op-group-heading {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.25;
  margin: 0 0 10px 0;
  color: var(--op-ui-fg);
}
#${CARD_ID} .op-card {
  background: var(--op-ui-bg);
  border: 1px solid var(--op-ui-border);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}
#${CARD_ID} .op-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--op-ui-border);
}
#${CARD_ID} .op-brand-wrap {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}
#${CARD_ID} .op-logo-badge {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: var(--op-ui-accent-soft);
  border: 1px solid var(--op-ui-accent-ring);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
#${CARD_ID}[data-enabled="false"] .op-logo-badge {
  background: var(--op-ui-surface);
  border-color: var(--op-ui-border);
  opacity: 0.72;
}
#${CARD_ID} .op-title-col { min-width: 0; }
#${CARD_ID} .op-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
#${CARD_ID} .op-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--op-ui-fg);
}
#${CARD_ID} .op-status-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--op-ui-accent-soft);
  color: var(--op-ui-accent);
  border: 1px solid var(--op-ui-accent-ring);
}
#${CARD_ID}[data-enabled="false"] .op-status-pill {
  background: var(--op-ui-surface);
  color: var(--op-ui-muted);
  border-color: var(--op-ui-border);
}
#${CARD_ID} .op-subtitle {
  font-size: 12px;
  color: var(--op-ui-muted);
  margin-top: 2px;
  line-height: 1.35;
}
#${CARD_ID} .op-body {
  transition: opacity 150ms ease;
}
#${CARD_ID}[data-enabled="false"] .op-body {
  opacity: 0.45;
  pointer-events: none;
  user-select: none;
}
#${CARD_ID} .op-section {
  padding: 13px 16px;
  border-bottom: 1px solid var(--op-ui-border);
}
#${CARD_ID} .op-section:last-child { border-bottom: none; }
#${CARD_ID} .op-sec-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--op-ui-muted);
  margin: 0 0 10px 0;
  letter-spacing: 0.02em;
}
#${CARD_ID} .op-theme-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}
#${CARD_ID} .op-theme-card {
  cursor: pointer;
  font: inherit;
  background: var(--op-ui-surface);
  color: var(--op-ui-fg);
  border: 1px solid var(--op-ui-border);
  border-radius: 9px;
  padding: 9px 6px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  transition: border-color 120ms ease, background 120ms ease, box-shadow 120ms ease;
}
#${CARD_ID} .op-theme-card:hover {
  border-color: var(--op-ui-accent-ring);
}
#${CARD_ID} .op-theme-card[data-active="true"] {
  background: var(--op-ui-accent-soft);
  border-color: var(--op-ui-accent);
  box-shadow: 0 0 0 1px var(--op-ui-accent);
}
#${CARD_ID} .op-swatch {
  width: 30px;
  height: 18px;
  border-radius: 999px;
  border: 1px solid rgba(128, 128, 128, 0.35);
  display: flex;
  overflow: hidden;
  flex-shrink: 0;
}
#${CARD_ID} .op-swatch-half,
#${POPOVER_ID} .op-swatch-half { flex: 1; height: 100%; }
#${CARD_ID} .op-theme-name {
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
#${CARD_ID} .op-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 9px 0;
  border-top: 1px solid var(--op-ui-border);
}
#${CARD_ID} .op-row:first-of-type { border-top: none; padding-top: 2px; }
#${CARD_ID} .op-row:last-child { padding-bottom: 2px; }
#${CARD_ID} .op-row-text { min-width: 0; flex: 1; }
#${CARD_ID} .op-row-label {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--op-ui-fg);
  line-height: 1.3;
}
#${CARD_ID} .op-row-desc {
  font-size: 12px;
  color: var(--op-ui-muted);
  margin-top: 2px;
  line-height: 1.35;
}
#${CARD_ID} .op-slider-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 210px;
}
#${CARD_ID} .op-slider {
  flex: 1;
  height: 5px;
  accent-color: var(--op-ui-accent);
  cursor: pointer;
}
#${CARD_ID} .op-slider-val {
  font-size: 12px;
  font-weight: 600;
  min-width: 38px;
  text-align: right;
  color: var(--op-ui-fg);
  font-variant-numeric: tabular-nums;
}

/* Native-matching Switch & Segmented Controls (shared by Card & Popover) */
.op-switch {
  position: relative;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: var(--op-ui-switch-off, rgba(255, 255, 255, 0.18));
  padding: 0;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 140ms ease, border-color 140ms ease;
}
.op-switch[aria-checked="true"] {
  background: var(--op-ui-switch-on, #5ba4cf);
}
.op-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.32);
  transition: transform 140ms ease;
}
.op-switch[aria-checked="true"] .op-switch-thumb {
  transform: translateX(16px);
}
.op-seg {
  display: inline-flex;
  align-items: center;
  background: var(--op-ui-surface, #242428);
  border: 1px solid var(--op-ui-border, rgba(255, 255, 255, 0.10));
  border-radius: 8px;
  padding: 2px;
  gap: 2px;
  flex-shrink: 0;
}
.op-seg-btn {
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--op-ui-muted, #a3a3a3);
  white-space: nowrap;
  transition: background 120ms ease, color 120ms ease;
}
.op-seg-btn:hover { color: var(--op-ui-fg, #f0f0f0); }
.op-seg-btn[data-active="true"] {
  background: var(--op-ui-bg, #171717);
  color: var(--op-ui-fg, #f0f0f0);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.22);
}

/* Status-Bar Quick Trigger */
#${TRIGGER_ID} {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 18px;
  padding: 0 7px;
  border-radius: 5px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--foreground, #e5e5e5);
  font-family: var(--app-font-family, "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif);
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
  user-select: none;
  transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;
}
#${TRIGGER_ID}:hover,
#${TRIGGER_ID}[aria-expanded="true"] {
  background: var(--accent, rgba(255, 255, 255, 0.10));
  border-color: var(--border, rgba(255, 255, 255, 0.12));
}
#${TRIGGER_ID}[data-enabled="false"] {
  opacity: 0.56;
  color: var(--muted-foreground, #9ca3af);
}
#${TRIGGER_ID} .op-sb-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

/* Floating Quick Popover */
#${POPOVER_ID} {
  --op-ui-bg: var(--popover, #171717);
  --op-ui-surface: var(--secondary, #242428);
  --op-ui-border: var(--border, rgba(255, 255, 255, 0.12));
  --op-ui-fg: var(--popover-foreground, var(--foreground, #f0f0f0));
  --op-ui-muted: var(--muted-foreground, #a3a3a3);
  --op-ui-accent: #5ba4cf;
  --op-ui-accent-soft: rgba(91, 164, 207, 0.18);
  --op-ui-accent-ring: rgba(91, 164, 207, 0.50);
  --op-ui-switch-off: rgba(255, 255, 255, 0.18);
  --op-ui-switch-on: #5ba4cf;
  position: fixed;
  z-index: 2147483000;
  width: 296px;
  max-width: calc(100vw - 16px);
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  overflow-x: hidden;
  background: var(--op-ui-bg);
  color: var(--op-ui-fg);
  border: 1px solid var(--op-ui-border);
  border-radius: 12px;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.42), 0 2px 8px rgba(0, 0, 0, 0.24);
  font-family: var(--app-font-family, "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif);
  user-select: none;
}
:root:not(.dark):not([data-orca-prism-theme="obsidian-dark"]):not([data-orca-prism-theme="warm-dark"]):not([data-orca-prism-theme="alabaster-light"]) #${POPOVER_ID},
:root[data-orca-prism-theme="crystal-light"] #${POPOVER_ID} {
  --op-ui-bg: var(--popover, #ffffff);
  --op-ui-surface: var(--secondary, #f1f5f9);
  --op-ui-border: var(--border, rgba(15, 23, 42, 0.12));
  --op-ui-fg: var(--popover-foreground, #111827);
  --op-ui-muted: var(--muted-foreground, #64748b);
  --op-ui-accent: #2563eb;
  --op-ui-accent-soft: rgba(37, 99, 235, 0.12);
  --op-ui-accent-ring: rgba(37, 99, 235, 0.45);
  --op-ui-switch-off: rgba(15, 23, 42, 0.18);
  --op-ui-switch-on: #2563eb;
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.16), 0 2px 8px rgba(15, 23, 42, 0.08);
}
:root[data-orca-prism-theme="alabaster-light"] #${POPOVER_ID} {
  --op-ui-bg: var(--popover, #fdfbf7);
  --op-ui-surface: var(--secondary, #e9e2d4);
  --op-ui-border: var(--border, rgba(42, 32, 20, 0.13));
  --op-ui-fg: var(--popover-foreground, #1c1814);
  --op-ui-muted: var(--muted-foreground, #574f45);
  --op-ui-accent: #b54d28;
  --op-ui-accent-soft: rgba(181, 77, 40, 0.12);
  --op-ui-accent-ring: rgba(181, 77, 40, 0.45);
  --op-ui-switch-off: rgba(42, 32, 20, 0.18);
  --op-ui-switch-on: #b54d28;
  box-shadow: 0 14px 34px rgba(42, 32, 20, 0.16), 0 2px 8px rgba(42, 32, 20, 0.08);
}
#${POPOVER_ID} .op-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 13px;
  border-bottom: 1px solid var(--op-ui-border);
}
#${POPOVER_ID} .op-pop-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
}
#${POPOVER_ID} .op-pop-state {
  font-size: 11px;
  color: var(--op-ui-muted);
  font-weight: 500;
}
#${POPOVER_ID} .op-pop-body {
  padding: 10px 13px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
#${POPOVER_ID}[data-enabled="false"] .op-pop-body {
  opacity: 0.44;
  pointer-events: none;
}
#${POPOVER_ID} .op-pop-themes {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 5px;
}
#${POPOVER_ID} .op-pop-theme-btn {
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  color: var(--op-ui-fg);
  background: var(--op-ui-surface);
  border: 1px solid var(--op-ui-border);
  border-radius: 7px;
  padding: 5px 2px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
#${POPOVER_ID} .op-pop-theme-btn[data-active="true"] {
  background: var(--op-ui-accent-soft);
  border-color: var(--op-ui-accent);
  color: var(--op-ui-accent);
}
#${POPOVER_ID} .op-pop-dot {
  width: 22px;
  height: 12px;
  border-radius: 999px;
  border: 1px solid rgba(128, 128, 128, 0.35);
  display: flex;
  overflow: hidden;
  flex-shrink: 0;
}
#${POPOVER_ID} .op-pop-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12.5px;
}
#${POPOVER_ID} .op-pop-foot {
  padding: 8px 13px;
  border-top: 1px solid var(--op-ui-border);
  font-size: 11px;
  color: var(--op-ui-muted);
  text-align: center;
  background: var(--op-ui-surface);
}
`;

  function mkSvg(doc, tag) {
    return typeof doc.createElementNS === 'function' ? doc.createElementNS(SVG_NS, tag) : doc.createElement(tag);
  }

  function createPrismLogoSvg(doc, size, muted) {
    const svg = mkSvg(doc, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');

    const outer = mkSvg(doc, 'polygon');
    outer.setAttribute('points', '10,1.6 17.8,14.8 10,18.4 2.2,14.8');
    outer.setAttribute('stroke', muted ? 'currentColor' : '#5ba4cf');
    outer.setAttribute('stroke-width', '1.45');
    outer.setAttribute('fill', muted ? 'none' : 'rgba(91, 164, 207, 0.16)');
    svg.appendChild(outer);

    const facetL = mkSvg(doc, 'polygon');
    facetL.setAttribute('points', '10,1.6 10,18.4 2.2,14.8');
    facetL.setAttribute('fill', muted ? 'none' : 'rgba(148, 127, 214, 0.24)');
    svg.appendChild(facetL);

    const ridge = mkSvg(doc, 'line');
    ridge.setAttribute('x1', '10');
    ridge.setAttribute('y1', '1.8');
    ridge.setAttribute('x2', '10');
    ridge.setAttribute('y2', '18.2');
    ridge.setAttribute('stroke', muted ? 'currentColor' : '#a6dcff');
    ridge.setAttribute('stroke-width', '1.15');
    svg.appendChild(ridge);

    return svg;
  }

  function makeEl(doc, tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function preventFocusSteal(el) {
    el.addEventListener('mousedown', (ev) => {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    });
  }

  function createSwitch(doc, checked, ariaLabel, onToggle) {
    const btn = makeEl(doc, 'button', 'op-switch');
    btn.type = 'button';
    btn.setAttribute('role', 'switch');
    btn.setAttribute('aria-label', ariaLabel);
    btn.setAttribute('aria-checked', checked ? 'true' : 'false');
    const thumb = makeEl(doc, 'span', 'op-switch-thumb');
    btn.appendChild(thumb);
    preventFocusSteal(btn);
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const next = btn.getAttribute('aria-checked') !== 'true';
      onToggle(next);
    });
    return btn;
  }

  function createSegmented(doc, options, currentValue, shortLabels, onSelect) {
    const wrap = makeEl(doc, 'div', 'op-seg');
    wrap.setAttribute('role', 'radiogroup');
    const buttons = [];
    for (let i = 0; i < options.length; i += 1) {
      const opt = options[i];
      const b = makeEl(doc, 'button', 'op-seg-btn', shortLabels ? opt.short : opt.label);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.value = opt.id;
      const active = opt.id === currentValue;
      b.dataset.active = active ? 'true' : 'false';
      b.setAttribute('aria-checked', active ? 'true' : 'false');
      preventFocusSteal(b);
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelect(opt.id);
      });
      wrap.appendChild(b);
      buttons.push(b);
    }
    return {
      el: wrap,
      update(val) {
        for (let i = 0; i < buttons.length; i += 1) {
          const act = buttons[i].dataset.value === val;
          buttons[i].dataset.active = act ? 'true' : 'false';
          buttons[i].setAttribute('aria-checked', act ? 'true' : 'false');
        }
      },
    };
  }

  function isElementVisible(el) {
    if (!el) return false;
    if (typeof el.getBoundingClientRect !== 'function') return true;
    try {
      const r = el.getBoundingClientRect();
      return Boolean(r && r.width > 0 && r.height > 0);
    } catch {
      return true;
    }
  }

  function getTrimmedText(el) {
    return String(el?.textContent || '').trim();
  }

  function findAppearanceMountPoint(doc) {
    if (!doc || typeof doc.querySelectorAll !== 'function') return null;

    // Fast short-circuit when no Settings container or <section> exists in the DOM (0 getBoundingClientRect reflows during chat/typing!)
    if (typeof doc.querySelector === 'function') {
      const hasSettingsOrSection = doc.querySelector(
        '[data-settings-appearance], [data-settings-section="appearance"], [data-settings-active-section], [data-settings-group-heading], [data-settings-sidebar], [data-settings-card], .settings-view-shell, section'
      );
      if (!hasSettingsOrSection) return null;
    }

    // 0) Orca v1.4.313+ locale-independent active Settings section attribute on .settings-content-scroll
    let sawActiveAppearanceSection = false;
    if (typeof doc.querySelector === 'function') {
      const activeSectionEl = doc.querySelector('[data-settings-active-section]');
      if (activeSectionEl) {
        const activeSectionId = String(activeSectionEl.getAttribute?.('data-settings-active-section') || '').trim().toLowerCase();
        if (activeSectionId === 'appearance') {
          sawActiveAppearanceSection = true;
        } else if (activeSectionId) {
          const explicitAppearanceSec = doc.querySelector('[data-settings-appearance], [data-settings-section="appearance"]');
          if (!explicitAppearanceSec || !isElementVisible(explicitAppearanceSec)) {
            return null;
          }
        }
      }
    }

    // 1) Check active Settings navigation item first (strictly unmounts when user switches to another tab!)
    //    Check text BEFORE isElementVisible() so normal workspace tabs trigger ZERO forced layout reflows!
    const activeNavs = Array.from(
      doc.querySelectorAll('button[aria-current="page"], button[data-current="true"], [role="tab"][aria-selected="true"]')
    );
    let sawActiveAppearanceNav = sawActiveAppearanceSection;
    let sawOtherSettingsNav = false;
    for (let i = 0; i < activeNavs.length; i += 1) {
      const nav = activeNavs[i];
      // Orca v1.4.316+ Sidebar Threads ThreadCard stamps button[data-thread-target][data-current="true"]
      if (nav.hasAttribute?.('data-thread-target')) continue;
      const txt = getTrimmedText(nav);
      // Orca v1.4.324 pinned SettingsSidebarAccountRow renders displayName/email as textContent while keeping page.title first in aria-label
      const ariaLead = String(nav.getAttribute?.('aria-label') || '').split(',')[0].trim();
      const isApp = APPEARANCE_TEXT_RE.test(txt) || (!txt && APPEARANCE_TEXT_RE.test(ariaLead));
      const isOther = !isApp && (SETTINGS_EXCLUDE_TAB_RE.test(txt) || (ariaLead && SETTINGS_EXCLUDE_TAB_RE.test(ariaLead)));
      if (!isApp && !isOther) continue;
      if (!isElementVisible(nav)) continue;
      if (isApp) {
        sawActiveAppearanceNav = true;
        break;
      }
      sawOtherSettingsNav = true;
    }
    if (sawOtherSettingsNav && !sawActiveAppearanceNav) return null;

    // 2) Locate visible Settings -> Appearance <section> or container with matching heading
    const sections = Array.from(doc.querySelectorAll('section, [data-settings-appearance], [data-settings-section="appearance"]'));
    for (let i = 0; i < sections.length; i += 1) {
      const sec = sections[i];
      if (sec.id === CARD_ID) continue;
      const explicitMatch =
        sec.hasAttribute?.('data-settings-appearance') ||
        sec.getAttribute?.('data-settings-section') === 'appearance';
      let headingMatch = false;
      let headingNode = null;
      const headings = Array.from(sec.querySelectorAll('h1, h2, [role="heading"]'));
      for (let j = 0; j < headings.length; j += 1) {
        if (APPEARANCE_TEXT_RE.test(getTrimmedText(headings[j]))) {
          headingMatch = true;
          headingNode = headings[j];
          break;
        }
      }
      if (!explicitMatch && !headingMatch) continue;
      const hasSettingsCue =
        sawActiveAppearanceNav ||
        explicitMatch ||
        Boolean(sec.querySelector('[data-settings-group-heading]')) ||
        Boolean(doc.querySelector('[data-settings-group-heading]'));
      if (!hasSettingsCue) continue;
      if (!isElementVisible(sec)) continue;

      // Insert cleanly right after the Appearance title header block (1st child of section), before native "界面" group!
      let insertBeforeNode = null;
      if (headingNode) {
        let topChild = headingNode;
        while (topChild && topChild.parentNode && topChild.parentNode !== sec) {
          topChild = topChild.parentNode;
        }
        if (topChild && topChild.parentNode === sec) {
          const children = Array.from(sec.children || []);
          const idx = children.indexOf(topChild);
          if (idx >= 0 && idx + 1 < children.length) {
            insertBeforeNode = children[idx + 1];
            if (insertBeforeNode && insertBeforeNode.id === CARD_ID) {
              insertBeforeNode = children[idx + 2] || null;
            }
          }
        }
      }
      return { parent: sec, insertBefore: insertBeforeNode };
    }

    // 3) Structural fallback if Appearance nav is explicitly active inside a scrollable Settings column
    if (sawActiveAppearanceNav) {
      const headings = Array.from(doc.querySelectorAll('h1, h2'));
      for (let i = 0; i < headings.length; i += 1) {
        const h = headings[i];
        if (!APPEARANCE_TEXT_RE.test(getTrimmedText(h))) continue;
        if (!isElementVisible(h)) continue;
        const host = h.parentNode?.parentNode || h.parentNode;
        if (host && host !== doc.body && host !== doc.documentElement) {
          return { parent: host, insertBefore: null };
        }
      }
    }

    return null;
  }

  function findStatusBar(doc) {
    if (!doc || typeof doc.querySelector !== 'function') return null;
    return (
      doc.querySelector('[data-orca-status-bar]') ||
      doc.querySelector('footer[data-status-bar], .orca-status-bar') ||
      null
    );
  }

  function mountOrcaSettingsUi(opts = {}) {
    const doc = opts.document || (typeof document !== 'undefined' ? document : null);
    const win = opts.window || (typeof window !== 'undefined' ? window : root);
    if (!doc || !doc.body) return null;

    let currentCfg = {
      enabled: true,
      theme: 'obsidian-dark',
      bgStyle: 'code',
      dockMode: 'ecosystem',
      perfMode: 'balanced',
      ambientIntensity: 100,
      showMascots: true,
      showLabels: false,
      homeGlow: true,
      homeRipple: true,
      ...(opts.config || {}),
    };
    const onConfigChange = typeof opts.onConfigChange === 'function' ? opts.onConfigChange : () => {};

    let disposed = false;
    let popoverOpen = false;
    let sliderDebounceTimer = null;
    let scanTimer = null;
    let observer = null;

    // UI references
    let styleEl = null;
    let cardState = null;
    let triggerEl = null;
    let triggerLogoWrap = null;
    let triggerDot = null;
    let popoverState = null;
    let lastTriggerLogoOn = null;
    let lastTriggerDotBg = '';
    let lastTriggerExpanded = null;
    let lastTriggerEnabledAttr = null;

    function emitPatch(patch, { debounceMs = 0 } = {}) {
      if (disposed || !patch || typeof patch !== 'object') return;
      currentCfg = { ...currentCfg, ...patch };
      syncAllViews();
      if (debounceMs > 0) {
        // Immediate live visual update, debounced persistent intent commit
        onConfigChange(patch, { commit: false });
        if (sliderDebounceTimer) clearTimeout(sliderDebounceTimer);
        sliderDebounceTimer = setTimeout(() => {
          sliderDebounceTimer = null;
          if (!disposed) onConfigChange({ ambientIntensity: currentCfg.ambientIntensity }, { commit: true });
        }, debounceMs);
      } else {
        onConfigChange(patch, { commit: true });
      }
    }

    function ensureStyle() {
      if (styleEl && styleEl.parentNode) return;
      const existing = doc.getElementById(STYLE_ID);
      if (existing) {
        styleEl = existing;
        styleEl.textContent = UI_CSS;
        return;
      }
      styleEl = doc.createElement('style');
      styleEl.id = STYLE_ID;
      styleEl.setAttribute('data-orca-prism-style', 'ui');
      styleEl.textContent = UI_CSS;
      (doc.head || doc.documentElement || doc.body).appendChild(styleEl);
    }

    function getThemeAccent(themeId) {
      const hit = THEME_OPTIONS.find((t) => t.id === themeId);
      return hit ? hit.accent : '#5ba4cf';
    }

    // --- A) Native Card inside Settings -> Appearance ---
    function buildAppearanceCard() {
      const rootWrap = makeEl(doc, 'div');
      rootWrap.id = CARD_ID;
      rootWrap.setAttribute('data-orca-prism-managed', 'ui');
      rootWrap.dataset.enabled = currentCfg.enabled !== false ? 'true' : 'false';

      const groupHeading = makeEl(doc, 'h3', 'op-group-heading', 'Obsidian Prism');
      groupHeading.setAttribute('data-settings-group-heading', '');
      rootWrap.appendChild(groupHeading);

      const card = makeEl(doc, 'div', 'op-card');
      rootWrap.appendChild(card);

      // Header
      const header = makeEl(doc, 'div', 'op-card-header');
      const brandWrap = makeEl(doc, 'div', 'op-brand-wrap');
      const logoBadge = makeEl(doc, 'div', 'op-logo-badge');
      logoBadge.appendChild(createPrismLogoSvg(doc, 19, currentCfg.enabled === false));
      const titleCol = makeEl(doc, 'div', 'op-title-col');
      const titleRow = makeEl(doc, 'div', 'op-title-row');
      titleRow.appendChild(makeEl(doc, 'span', 'op-title', 'Obsidian Prism 外观与桌宠'));
      const statusPill = makeEl(doc, 'span', 'op-status-pill', currentCfg.enabled !== false ? '已开启' : '已关闭');
      titleRow.appendChild(statusPill);
      titleCol.appendChild(titleRow);
      titleCol.appendChild(makeEl(doc, 'div', 'op-subtitle', '流动背景、通透界面与全界面像素桌宠'));
      brandWrap.appendChild(logoBadge);
      brandWrap.appendChild(titleCol);
      header.appendChild(brandWrap);

      const masterSwitch = createSwitch(doc, currentCfg.enabled !== false, '开启或关闭 Obsidian Prism', (next) => {
        emitPatch({ enabled: next });
      });
      masterSwitch.setAttribute('data-op-control', 'enabled');
      header.appendChild(masterSwitch);
      card.appendChild(header);

      // Body
      const body = makeEl(doc, 'div', 'op-body');
      card.appendChild(body);

      // Section 1: 外观配色 (5 theme cards)
      const secTheme = makeEl(doc, 'div', 'op-section');
      secTheme.appendChild(makeEl(doc, 'div', 'op-sec-title', '外观配色'));
      const themeGrid = makeEl(doc, 'div', 'op-theme-grid');
      const themeButtons = [];
      for (let i = 0; i < THEME_OPTIONS.length; i += 1) {
        const t = THEME_OPTIONS[i];
        const tb = makeEl(doc, 'button', 'op-theme-card');
        tb.type = 'button';
        tb.dataset.themeId = t.id;
        tb.dataset.active = currentCfg.theme === t.id ? 'true' : 'false';
        tb.setAttribute('aria-pressed', currentCfg.theme === t.id ? 'true' : 'false');
        const sw = makeEl(doc, 'span', 'op-swatch');
        const h1 = makeEl(doc, 'span', 'op-swatch-half');
        h1.style.background = t.c1;
        const h2 = makeEl(doc, 'span', 'op-swatch-half');
        h2.style.background = t.c2;
        sw.appendChild(h1);
        sw.appendChild(h2);
        tb.appendChild(sw);
        tb.appendChild(makeEl(doc, 'span', 'op-theme-name', t.label));
        preventFocusSteal(tb);
        tb.addEventListener('click', () => emitPatch({ theme: t.id }));
        themeGrid.appendChild(tb);
        themeButtons.push(tb);
      }
      secTheme.appendChild(themeGrid);
      body.appendChild(secTheme);

      // Section 2: 流动背景
      const secBg = makeEl(doc, 'div', 'op-section');
      secBg.appendChild(makeEl(doc, 'div', 'op-sec-title', '流动背景'));

      const addSwitchRow = (sec, label, desc, ctrlKey, checked, onChange) => {
        const row = makeEl(doc, 'div', 'op-row');
        const txt = makeEl(doc, 'div', 'op-row-text');
        txt.appendChild(makeEl(doc, 'div', 'op-row-label', label));
        if (desc) txt.appendChild(makeEl(doc, 'div', 'op-row-desc', desc));
        row.appendChild(txt);
        const sw = createSwitch(doc, checked, label, onChange);
        sw.setAttribute('data-op-control', ctrlKey);
        row.appendChild(sw);
        sec.appendChild(row);
        return sw;
      };

      const rowBgStyle = makeEl(doc, 'div', 'op-row');
      const bgStyleTxt = makeEl(doc, 'div', 'op-row-text');
      bgStyleTxt.appendChild(makeEl(doc, 'div', 'op-row-label', '背景风格'));
      bgStyleTxt.appendChild(makeEl(doc, 'div', 'op-row-desc', '在原版流动字符波场与静谧荷塘水波之间随时切换'));
      rowBgStyle.appendChild(bgStyleTxt);
      const segBgStyle = createSegmented(doc, BG_STYLE_OPTIONS, currentCfg.bgStyle || 'code', false, (val) => emitPatch({ bgStyle: val }));
      segBgStyle.el.setAttribute('data-op-control', 'bgStyle');
      rowBgStyle.appendChild(segBgStyle.el);
      secBg.appendChild(rowBgStyle);

      const swRipple = addSwitchRow(secBg, '开启流动背景', '页面底层缓慢流动的交互背景动效，支持点击泛起涟漪', 'homeRipple', currentCfg.homeRipple !== false, (v) => emitPatch({ homeRipple: v }));
      const swGlow = addSwitchRow(secBg, '地平线棱镜极光', '窗口底部与池心区域的柔和棱镜折射微光', 'homeGlow', currentCfg.homeGlow !== false, (v) => emitPatch({ homeGlow: v }));

      const rowAmb = makeEl(doc, 'div', 'op-row');
      const ambTxt = makeEl(doc, 'div', 'op-row-text');
      ambTxt.appendChild(makeEl(doc, 'div', 'op-row-label', '背景氛围强度'));
      ambTxt.appendChild(makeEl(doc, 'div', 'op-row-desc', '调节背景光波与极光的整体亮度与存在感'));
      rowAmb.appendChild(ambTxt);
      const sliderWrap = makeEl(doc, 'div', 'op-slider-wrap');
      const slider = doc.createElement('input');
      slider.type = 'range';
      slider.min = '0';
      slider.max = '100';
      slider.step = '1';
      slider.className = 'op-slider';
      slider.value = String(currentCfg.ambientIntensity ?? 100);
      slider.setAttribute('aria-label', '背景氛围强度');
      slider.setAttribute('data-op-control', 'ambientIntensity');
      const sliderVal = makeEl(doc, 'span', 'op-slider-val', `${currentCfg.ambientIntensity ?? 100}%`);
      slider.addEventListener('input', () => {
        const val = Math.max(0, Math.min(100, Math.round(Number(slider.value) || 0)));
        sliderVal.textContent = `${val}%`;
        emitPatch({ ambientIntensity: val }, { debounceMs: 150 });
      });
      slider.addEventListener('change', () => {
        const val = Math.max(0, Math.min(100, Math.round(Number(slider.value) || 0)));
        if (sliderDebounceTimer) {
          clearTimeout(sliderDebounceTimer);
          sliderDebounceTimer = null;
        }
        emitPatch({ ambientIntensity: val });
      });
      sliderWrap.appendChild(slider);
      sliderWrap.appendChild(sliderVal);
      rowAmb.appendChild(sliderWrap);
      secBg.appendChild(rowAmb);
      body.appendChild(secBg);

      // Section 3: 全界面桌宠
      const secPet = makeEl(doc, 'div', 'op-section');
      secPet.appendChild(makeEl(doc, 'div', 'op-sec-title', '全界面桌宠'));

      const swMascots = addSwitchRow(secPet, '显示桌宠', '在工作区边缘、输入框上方与侧边栏展示 5 只实时像素桌宠', 'showMascots', currentCfg.showMascots !== false, (v) => emitPatch({ showMascots: v }));

      const rowDock = makeEl(doc, 'div', 'op-row');
      const dockTxt = makeEl(doc, 'div', 'op-row-text');
      dockTxt.appendChild(makeEl(doc, 'div', 'op-row-label', '活动模式'));
      dockTxt.appendChild(makeEl(doc, 'div', 'op-row-desc', '选择桌宠是在全窗口自由活动、角落停靠还是收起为小托盘'));
      rowDock.appendChild(dockTxt);
      const segDock = createSegmented(doc, DOCK_OPTIONS, currentCfg.dockMode, false, (val) => emitPatch({ dockMode: val }));
      rowDock.appendChild(segDock.el);
      secPet.appendChild(rowDock);

      const rowPerf = makeEl(doc, 'div', 'op-row');
      const perfTxt = makeEl(doc, 'div', 'op-row-text');
      perfTxt.appendChild(makeEl(doc, 'div', 'op-row-label', '性能档位'));
      perfTxt.appendChild(makeEl(doc, 'div', 'op-row-desc', '按电脑负载在均衡、省电与高画质之间随时切换'));
      rowPerf.appendChild(perfTxt);
      const segPerf = createSegmented(doc, PERF_OPTIONS, currentCfg.perfMode, false, (val) => emitPatch({ perfMode: val }));
      rowPerf.appendChild(segPerf.el);
      secPet.appendChild(rowPerf);

      const swLabels = addSwitchRow(secPet, '显示桌宠名牌', '在桌宠上方常驻显示简短名称标签', 'showLabels', Boolean(currentCfg.showLabels), (v) => emitPatch({ showLabels: v }));
      body.appendChild(secPet);

      let lastCardLogoOn = currentCfg.enabled !== false;
      return {
        el: rootWrap,
        sync(cfg) {
          const on = cfg.enabled !== false;
          const onStr = on ? 'true' : 'false';
          if (rootWrap.dataset.enabled !== onStr) rootWrap.dataset.enabled = onStr;
          const pillText = on ? '已开启' : '已关闭';
          if (statusPill.textContent !== pillText) statusPill.textContent = pillText;
          if (masterSwitch.getAttribute('aria-checked') !== onStr) masterSwitch.setAttribute('aria-checked', onStr);
          if (lastCardLogoOn !== on || !logoBadge.firstChild) {
            lastCardLogoOn = on;
            logoBadge.replaceChildren(createPrismLogoSvg(doc, 19, !on));
          }
          for (let i = 0; i < themeButtons.length; i += 1) {
            const act = themeButtons[i].dataset.themeId === cfg.theme ? 'true' : 'false';
            if (themeButtons[i].dataset.active !== act) themeButtons[i].dataset.active = act;
            if (themeButtons[i].getAttribute('aria-pressed') !== act) themeButtons[i].setAttribute('aria-pressed', act);
          }
          segBgStyle.update(cfg.bgStyle || 'code');
          const rStr = cfg.homeRipple !== false ? 'true' : 'false';
          const gStr = cfg.homeGlow !== false ? 'true' : 'false';
          if (swRipple.getAttribute('aria-checked') !== rStr) swRipple.setAttribute('aria-checked', rStr);
          if (swGlow.getAttribute('aria-checked') !== gStr) swGlow.setAttribute('aria-checked', gStr);
          const amb = Math.max(0, Math.min(100, Math.round(Number(cfg.ambientIntensity ?? 100))));
          if (doc.activeElement !== slider && slider.value !== String(amb)) slider.value = String(amb);
          const ambTxtVal = `${amb}%`;
          if (sliderVal.textContent !== ambTxtVal) sliderVal.textContent = ambTxtVal;
          const mStr = cfg.showMascots !== false ? 'true' : 'false';
          const lStr = cfg.showLabels ? 'true' : 'false';
          if (swMascots.getAttribute('aria-checked') !== mStr) swMascots.setAttribute('aria-checked', mStr);
          segDock.update(cfg.dockMode);
          segPerf.update(cfg.perfMode);
          if (swLabels.getAttribute('aria-checked') !== lStr) swLabels.setAttribute('aria-checked', lStr);
        },
      };
    }

    function syncAppearanceCardMount() {
      if (disposed) return;
      const mountPt = findAppearanceMountPoint(doc);
      if (!mountPt) {
        if (cardState && cardState.el.parentNode) {
          cardState.el.remove();
        }
        return;
      }
      // Clean any stray duplicate before mounting
      const existing = doc.getElementById(CARD_ID);
      if (existing && (!cardState || existing !== cardState.el)) {
        existing.remove();
      }
      if (!cardState) {
        cardState = buildAppearanceCard();
      }
      if (cardState.el.parentNode !== mountPt.parent) {
        if (mountPt.insertBefore && mountPt.insertBefore.parentNode === mountPt.parent) {
          mountPt.parent.insertBefore(cardState.el, mountPt.insertBefore);
        } else {
          mountPt.parent.appendChild(cardState.el);
        }
      }
      cardState.sync(currentCfg);
    }

    // --- B) Bottom Status-Bar Quick Trigger & Floating Popover ---
    function syncTriggerStyle() {
      if (!triggerEl) return;
      const on = currentCfg.enabled !== false;
      const onStr = on ? 'true' : 'false';
      const expStr = popoverOpen ? 'true' : 'false';
      if (lastTriggerEnabledAttr !== onStr) {
        lastTriggerEnabledAttr = onStr;
        triggerEl.dataset.enabled = onStr;
      }
      if (lastTriggerExpanded !== expStr) {
        lastTriggerExpanded = expStr;
        triggerEl.setAttribute('aria-expanded', expStr);
      }
      // Only rebuild SVG when enabled state actually flips (eliminates infinite 10Hz MutationObserver self-trigger loop!)
      if (triggerLogoWrap && (lastTriggerLogoOn !== on || !triggerLogoWrap.firstChild)) {
        lastTriggerLogoOn = on;
        triggerLogoWrap.replaceChildren(createPrismLogoSvg(doc, 13, !on));
      }
      if (triggerDot) {
        const nextBg = on ? getThemeAccent(currentCfg.theme) : 'rgba(156, 163, 175, 0.55)';
        if (lastTriggerDotBg !== nextBg) {
          lastTriggerDotBg = nextBg;
          triggerDot.style.background = nextBg;
        }
      }
    }

    function ensureStatusBarTrigger() {
      if (disposed) return;
      const sb = findStatusBar(doc);
      if (!sb) return;
      const existing = doc.getElementById(TRIGGER_ID);
      if (existing && existing !== triggerEl) existing.remove();

      if (!triggerEl) {
        triggerEl = makeEl(doc, 'button');
        triggerEl.type = 'button';
        triggerEl.id = TRIGGER_ID;
        triggerEl.setAttribute('data-orca-prism-managed', 'ui');
        triggerEl.setAttribute('aria-label', 'Obsidian Prism 快捷开关');
        triggerEl.setAttribute('aria-haspopup', 'dialog');
        triggerEl.title = 'Obsidian Prism 快捷开关';

        triggerLogoWrap = makeEl(doc, 'span');
        triggerLogoWrap.style.display = 'inline-flex';
        triggerLogoWrap.style.alignItems = 'center';
        triggerEl.appendChild(triggerLogoWrap);
        triggerEl.appendChild(makeEl(doc, 'span', '', '棱镜'));
        triggerDot = makeEl(doc, 'span', 'op-sb-dot');
        triggerEl.appendChild(triggerDot);

        preventFocusSteal(triggerEl);
        triggerEl.addEventListener('click', (ev) => {
          ev.stopPropagation();
          setPopoverOpen(!popoverOpen);
        });
      }

      if (triggerEl.parentNode !== sb) {
        // Place cleanly right after [data-usage-area] (immediately left of the right-side icons)
        const usageArea = sb.querySelector('[data-usage-area]');
        const kids = Array.from(sb.children || []);
        const uIdx = usageArea ? kids.indexOf(usageArea) : -1;
        const rightCluster = uIdx >= 0 && uIdx + 1 < kids.length ? kids[uIdx + 1] : null;
        if (rightCluster && rightCluster.parentNode === sb) {
          sb.insertBefore(triggerEl, rightCluster);
        } else {
          sb.appendChild(triggerEl);
        }
      }
      syncTriggerStyle();
    }

    function positionPopover() {
      if (!popoverState || !popoverOpen) return;
      const pop = popoverState.el;
      const vw = Number(win?.innerWidth) || 1280;
      const vh = Number(win?.innerHeight) || 800;
      const popW = 296;
      let left = vw - popW - 12;
      let bottom = 32;
      if (triggerEl && typeof triggerEl.getBoundingClientRect === 'function') {
        try {
          const r = triggerEl.getBoundingClientRect();
          if (r && r.width > 0) {
            left = Math.round(r.left + r.width / 2 - popW / 2);
            bottom = Math.max(30, Math.round(vh - r.top + 8));
          }
        } catch {}
      }
      left = Math.max(8, Math.min(vw - popW - 8, left));
      pop.style.left = `${left}px`;
      pop.style.bottom = `${bottom}px`;
    }

    function buildQuickPopover() {
      const pop = makeEl(doc, 'div');
      pop.id = POPOVER_ID;
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-label', 'Obsidian Prism 快捷控制面板');
      pop.setAttribute('data-orca-prism-managed', 'ui');
      preventFocusSteal(pop);

      const head = makeEl(doc, 'div', 'op-pop-head');
      const brand = makeEl(doc, 'div', 'op-pop-brand');
      const logoHolder = makeEl(doc, 'span');
      logoHolder.style.display = 'inline-flex';
      brand.appendChild(logoHolder);
      brand.appendChild(makeEl(doc, 'span', '', 'Obsidian Prism'));
      const stateSpan = makeEl(doc, 'span', 'op-pop-state', '');
      brand.appendChild(stateSpan);
      head.appendChild(brand);

      const masterSw = createSwitch(doc, currentCfg.enabled !== false, '总开关', (v) => emitPatch({ enabled: v }));
      masterSw.setAttribute('data-op-pop-control', 'enabled');
      head.appendChild(masterSw);
      pop.appendChild(head);

      const body = makeEl(doc, 'div', 'op-pop-body');
      pop.appendChild(body);

      // 5-swatch compact theme bar
      const themesRow = makeEl(doc, 'div', 'op-pop-themes');
      const themeBtns = [];
      for (let i = 0; i < THEME_OPTIONS.length; i += 1) {
        const t = THEME_OPTIONS[i];
        const b = makeEl(doc, 'button', 'op-pop-theme-btn');
        b.type = 'button';
        b.dataset.themeId = t.id;
        const dot = makeEl(doc, 'span', 'op-pop-dot');
        const h1 = makeEl(doc, 'span', 'op-swatch-half');
        h1.style.background = t.c1;
        const h2 = makeEl(doc, 'span', 'op-swatch-half');
        h2.style.background = t.c2;
        dot.appendChild(h1);
        dot.appendChild(h2);
        b.appendChild(dot);
        b.appendChild(makeEl(doc, 'span', '', t.short));
        preventFocusSteal(b);
        b.addEventListener('click', (ev) => {
          ev.stopPropagation();
          emitPatch({ theme: t.id });
        });
        themesRow.appendChild(b);
        themeBtns.push(b);
      }
      body.appendChild(themesRow);

      // Quick background style switcher: 代码波场 / 荷塘水波
      const rBgStyle = makeEl(doc, 'div', 'op-pop-row');
      rBgStyle.appendChild(makeEl(doc, 'span', '', '背景风格'));
      const segBgStyle = createSegmented(doc, BG_STYLE_OPTIONS, currentCfg.bgStyle || 'code', true, (v) => emitPatch({ bgStyle: v }));
      segBgStyle.el.setAttribute('data-op-pop-control', 'bgStyle');
      rBgStyle.appendChild(segBgStyle.el);
      body.appendChild(rBgStyle);

      // Quick switches: 流动背景 & 显示桌宠
      const rRipple = makeEl(doc, 'div', 'op-pop-row');
      rRipple.appendChild(makeEl(doc, 'span', '', '流动背景'));
      const swRipple = createSwitch(doc, currentCfg.homeRipple !== false, '流动背景', (v) => emitPatch({ homeRipple: v }));
      swRipple.setAttribute('data-op-pop-control', 'homeRipple');
      rRipple.appendChild(swRipple);
      body.appendChild(rRipple);

      const rMascots = makeEl(doc, 'div', 'op-pop-row');
      rMascots.appendChild(makeEl(doc, 'span', '', '显示桌宠'));
      const swMascots = createSwitch(doc, currentCfg.showMascots !== false, '显示桌宠', (v) => emitPatch({ showMascots: v }));
      swMascots.setAttribute('data-op-pop-control', 'showMascots');
      rMascots.appendChild(swMascots);
      body.appendChild(rMascots);

      // Compact segmented pills: 活动模式 & 性能档位
      const rDock = makeEl(doc, 'div', 'op-pop-row');
      rDock.appendChild(makeEl(doc, 'span', '', '活动模式'));
      const segDock = createSegmented(doc, DOCK_OPTIONS, currentCfg.dockMode, true, (v) => emitPatch({ dockMode: v }));
      rDock.appendChild(segDock.el);
      body.appendChild(rDock);

      const rPerf = makeEl(doc, 'div', 'op-pop-row');
      rPerf.appendChild(makeEl(doc, 'span', '', '性能档位'));
      const segPerf = createSegmented(doc, PERF_OPTIONS.slice(0, 2), currentCfg.perfMode, true, (v) => emitPatch({ perfMode: v }));
      rPerf.appendChild(segPerf.el);
      body.appendChild(rPerf);

      const foot = makeEl(doc, 'div', 'op-pop-foot', '完整选项已集成至「设置 → 外观」');
      pop.appendChild(foot);

      let lastPopLogoOn = null;
      return {
        el: pop,
        sync(cfg) {
          const on = cfg.enabled !== false;
          pop.dataset.enabled = on ? 'true' : 'false';
          stateSpan.textContent = on ? '已开启' : '已关闭';
          if (lastPopLogoOn !== on || !logoHolder.firstChild) {
            lastPopLogoOn = on;
            logoHolder.replaceChildren(createPrismLogoSvg(doc, 16, !on));
          }
          masterSw.setAttribute('aria-checked', on ? 'true' : 'false');
          for (let i = 0; i < themeBtns.length; i += 1) {
            themeBtns[i].dataset.active = themeBtns[i].dataset.themeId === cfg.theme ? 'true' : 'false';
          }
          segBgStyle.update(cfg.bgStyle || 'code');
          swRipple.setAttribute('aria-checked', cfg.homeRipple !== false ? 'true' : 'false');
          swMascots.setAttribute('aria-checked', cfg.showMascots !== false ? 'true' : 'false');
          segDock.update(cfg.dockMode);
          segPerf.update(cfg.perfMode);
        },
      };
    }

    function setPopoverOpen(next) {
      if (disposed) return;
      const want = Boolean(next);
      if (want === popoverOpen) return;
      popoverOpen = want;
      if (popoverOpen) {
        if (!popoverState) popoverState = buildQuickPopover();
        popoverState.sync(currentCfg);
        if (popoverState.el.parentNode !== doc.body) {
          doc.body.appendChild(popoverState.el);
        }
        positionPopover();
      } else if (popoverState && popoverState.el.parentNode) {
        popoverState.el.remove();
      }
      syncTriggerStyle();
    }

    function syncAllViews() {
      if (disposed) return;
      ensureStyle();
      syncTriggerStyle();
      if (cardState && cardState.el.parentNode) cardState.sync(currentCfg);
      if (popoverState && popoverOpen) popoverState.sync(currentCfg);
    }

    const CHAT_OR_MANAGED_SKIP_SEL =
      '#orca-prism-appearance-card, #orca-prism-statusbar-trigger, #orca-prism-quick-popover, #orca-prism-bg-root, #orca-prism-mascot-host, [data-orca-prism-managed], [data-native-chat-prompt-editor], [data-native-chat-scroll], [data-native-chat-message-id], [data-native-chat-dock], [data-native-chat-root], .monaco-editor, .xterm, [contenteditable="true"], textarea, input, [data-sonner-toaster]';
    const TRIVIAL_INLINE_TAGS = new Set(['SPAN', 'BR', 'B', 'I', 'EM', 'STRONG', 'CODE', 'P', 'A', 'SVG', 'PATH', 'LINE', 'POLYGON', 'CIRCLE', 'RECT']);

    let lastIgnoredContainer = null;

    function isInsideIgnoredSubtree(node) {
      if (!node || typeof node !== 'object') return false;
      const el = node.nodeType === 3 ? node.parentNode : node;
      if (!el || typeof el !== 'object') return false;
      if (el.id === CARD_ID || el.id === TRIGGER_ID || el.id === POPOVER_ID) return true;
      // O(1) native contains fast-path for active typing editor & last ignored chat subtree (zero CSS selector matching!)
      const activeEl = doc.activeElement;
      if (activeEl && activeEl !== doc.body && activeEl !== doc.documentElement) {
        if (el === activeEl || (typeof activeEl.contains === 'function' && activeEl.contains(el))) {
          const tag = String(activeEl.tagName || '').toUpperCase();
          if (tag === 'TEXTAREA' || tag === 'INPUT' || activeEl.isContentEditable || activeEl.getAttribute?.('contenteditable') === 'true' || activeEl.hasAttribute?.('data-native-chat-prompt-editor')) {
            return true;
          }
        }
      }
      if (lastIgnoredContainer && lastIgnoredContainer.isConnected && (el === lastIgnoredContainer || (typeof lastIgnoredContainer.contains === 'function' && lastIgnoredContainer.contains(el)))) {
        return true;
      }
      if (typeof el.closest === 'function') {
        try {
          const hit = el.closest(CHAT_OR_MANAGED_SKIP_SEL);
          if (hit) {
            lastIgnoredContainer = hit;
            return true;
          }
        } catch {}
      }
      return false;
    }

    function isRelevantMutationBatch(records) {
      // Always remount if status bar trigger was detached from DOM
      if (!triggerEl || !triggerEl.parentNode) return true;
      if (!Array.isArray(records) || records.length === 0) return true;
      const cardMounted = Boolean(cardState && cardState.el && cardState.el.parentNode);
      for (let i = 0; i < records.length; i += 1) {
        const rec = records[i];
        if (!rec) continue;
        if (isInsideIgnoredSubtree(rec.target)) continue;
        if (rec.type === 'attributes') return true;
        if (rec.type === 'childList') {
          if (cardMounted) return true;
          const added = rec.addedNodes;
          const removed = rec.removedNodes;
          if ((!added || added.length === 0) && (!removed || removed.length === 0)) return true;
          if (added) {
            for (let j = 0; j < added.length; j += 1) {
              const n = added[j];
              if (!n || n.nodeType === 3) continue;
              const tag = String(n.tagName || '').toUpperCase();
              if (!tag || TRIVIAL_INLINE_TAGS.has(tag)) continue;
              if (n.id === CARD_ID || n.id === TRIGGER_ID || n.id === POPOVER_ID) continue;
              return true;
            }
          }
          if (removed) {
            for (let j = 0; j < removed.length; j += 1) {
              const n = removed[j];
              if (n === triggerEl || (typeof n?.contains === 'function' && n.contains(triggerEl))) return true;
            }
          }
        }
      }
      return false;
    }

    function scheduleDomScan() {
      if (disposed || scanTimer) return;
      scanTimer = setTimeout(() => {
        scanTimer = null;
        if (disposed) return;
        ensureStyle();
        ensureStatusBarTrigger();
        syncAppearanceCardMount();
      }, 150);
    }

    const onDocPointerDown = (ev) => {
      if (!popoverOpen) return;
      const target = ev?.target;
      if (!target) return;
      if (popoverState && (popoverState.el === target || popoverState.el.contains?.(target))) return;
      if (triggerEl && (triggerEl === target || triggerEl.contains?.(target))) return;
      setPopoverOpen(false);
    };

    const onDocKeyDown = (ev) => {
      if (popoverOpen && ev?.key === 'Escape') {
        setPopoverOpen(false);
      }
    };

    const onWinResize = () => {
      if (popoverOpen) positionPopover();
    };

    // Initial mount
    ensureStyle();
    ensureStatusBarTrigger();
    syncAppearanceCardMount();

    if (typeof doc.addEventListener === 'function') {
      doc.addEventListener('pointerdown', onDocPointerDown, true);
      doc.addEventListener('keydown', onDocKeyDown, true);
    }
    if (win && typeof win.addEventListener === 'function') {
      win.addEventListener('resize', onWinResize);
    }
    if (typeof win?.MutationObserver === 'function') {
      try {
        observer = new win.MutationObserver((records) => {
          if (!disposed && isRelevantMutationBatch(records)) scheduleDomScan();
        });
        observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current', 'data-current', 'aria-selected', 'data-settings-active-section'] });
      } catch {
        observer = null;
      }
    }

    return {
      updateConfig(nextCfg) {
        if (disposed || !nextCfg || typeof nextCfg !== 'object') return;
        currentCfg = { ...currentCfg, ...nextCfg };
        syncAllViews();
      },
      rescan() {
        if (disposed) return;
        ensureStyle();
        ensureStatusBarTrigger();
        syncAppearanceCardMount();
      },
      setPopoverOpen,
      isPopoverOpen() {
        return popoverOpen;
      },
      getState() {
        return {
          mounted: !disposed,
          appearanceCardMounted: Boolean(cardState && cardState.el.parentNode),
          statusBarTriggerMounted: Boolean(triggerEl && triggerEl.parentNode),
          popoverOpen,
          enabled: currentCfg.enabled !== false,
        };
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        if (sliderDebounceTimer) { clearTimeout(sliderDebounceTimer); sliderDebounceTimer = null; }
        if (scanTimer) { clearTimeout(scanTimer); scanTimer = null; }
        if (observer) { try { observer.disconnect(); } catch {} observer = null; }
        if (typeof doc.removeEventListener === 'function') {
          doc.removeEventListener('pointerdown', onDocPointerDown, true);
          doc.removeEventListener('keydown', onDocKeyDown, true);
        }
        if (win && typeof win.removeEventListener === 'function') {
          win.removeEventListener('resize', onWinResize);
        }
        try { cardState?.el?.remove?.(); } catch {}
        try { triggerEl?.remove?.(); } catch {}
        try { popoverState?.el?.remove?.(); } catch {}
        try { styleEl?.remove?.(); } catch {}
        cardState = null;
        triggerEl = null;
        triggerLogoWrap = null;
        triggerDot = null;
        popoverState = null;
        styleEl = null;
        popoverOpen = false;
      },
    };
  }

  const api = {
    STYLE_ID,
    CARD_ID,
    TRIGGER_ID,
    POPOVER_ID,
    THEME_OPTIONS,
    BG_STYLE_OPTIONS,
    DOCK_OPTIONS,
    PERF_OPTIONS,
    findAppearanceMountPoint,
    mountOrcaSettingsUi,
  };

  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  root.__orcaPrismSettingsUi = api;
  if (typeof window !== 'undefined' && window && window !== root) {
    window.__orcaPrismSettingsUi = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
