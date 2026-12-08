// Local JSON config store for Obsidian Prism Orca Companion (zero external deps, atomic writes)
'use strict';

const fs = require('fs');
const path = require('path');
const { writeFileAtomicNoSymlinkSync } = require('../utils/fs-safe.cjs');

const CONFIG_FILENAME = '.companion-config.json';

const VALID_THEMES = Object.freeze(['auto', 'obsidian-dark', 'crystal-light', 'warm-dark', 'alabaster-light']);
const VALID_BG_STYLES = Object.freeze(['code', 'lotus-pond']);
const VALID_DOCK_MODES = Object.freeze(['ecosystem', 'corner-dock', 'wide-rail', 'collapsed']);
const VALID_LINEUPS = Object.freeze(['all5', 'quad', 'duo', 'pi']);
const VALID_RENDER_MODES = Object.freeze(['faithful32', 'original16']);
const VALID_PERF_MODES = Object.freeze(['balanced', 'eco', 'quality']);

const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  theme: 'obsidian-dark',
  bgStyle: 'code',
  dockMode: 'ecosystem',
  lineup: 'all5',
  renderMode: 'faithful32',
  perfMode: 'balanced',
  ambientIntensity: 100,
  accentTone: 'follow',
  showMascots: true,
  showLabels: false,
  homeGlow: true,
  homeRipple: true,
});

function sanitizeConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const ambNum = Number(src.ambientIntensity);
  const ambientIntensity = Number.isFinite(ambNum) ? Math.max(0, Math.min(100, Math.round(ambNum))) : DEFAULT_CONFIG.ambientIntensity;
  return {
    enabled: src.enabled !== false,
    theme: VALID_THEMES.includes(src.theme) ? src.theme : DEFAULT_CONFIG.theme,
    bgStyle: VALID_BG_STYLES.includes(src.bgStyle) ? src.bgStyle : DEFAULT_CONFIG.bgStyle,
    dockMode: VALID_DOCK_MODES.includes(src.dockMode) ? src.dockMode : DEFAULT_CONFIG.dockMode,
    lineup: VALID_LINEUPS.includes(src.lineup) ? src.lineup : DEFAULT_CONFIG.lineup,
    renderMode: VALID_RENDER_MODES.includes(src.renderMode) ? src.renderMode : DEFAULT_CONFIG.renderMode,
    perfMode: VALID_PERF_MODES.includes(src.perfMode) ? src.perfMode : DEFAULT_CONFIG.perfMode,
    ambientIntensity,
    accentTone: ['follow', 'mono', 'cobalt', 'iris', 'amber'].includes(src.accentTone) ? src.accentTone : DEFAULT_CONFIG.accentTone,
    showMascots: src.showMascots !== false,
    showLabels: Boolean(src.showLabels),
    homeGlow: src.homeGlow !== false,
    homeRipple: src.homeRipple !== false,
  };
}

function getConfigPath(rootDir) {
  return path.join(rootDir || path.resolve(__dirname, '..', '..'), CONFIG_FILENAME);
}

function readCompanionConfig(rootDir) {
  const cfgPath = getConfigPath(rootDir);
  try {
    if (!fs.existsSync(cfgPath)) return sanitizeConfig(DEFAULT_CONFIG);
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    return sanitizeConfig({ ...DEFAULT_CONFIG, ...parsed });
  } catch {
    return sanitizeConfig(DEFAULT_CONFIG);
  }
}

function writeCompanionConfig(rootDir, patchOrFull) {
  const cfgPath = getConfigPath(rootDir);
  const cur = readCompanionConfig(rootDir);
  const next = sanitizeConfig({ ...cur, ...(patchOrFull || {}) });
  writeFileAtomicNoSymlinkSync(cfgPath, JSON.stringify(next, null, 2) + '\n', {
    mkdir: true,
    mode: 0o600,
    checkExistingRegular: true,
  });
  return next;
}

module.exports = {
  CONFIG_FILENAME,
  VALID_THEMES,
  VALID_BG_STYLES,
  VALID_DOCK_MODES,
  VALID_LINEUPS,
  VALID_RENDER_MODES,
  VALID_PERF_MODES,
  DEFAULT_CONFIG,
  sanitizeConfig,
  getConfigPath,
  readCompanionConfig,
  writeCompanionConfig,
};
