#!/usr/bin/env node
// Runtime live toggle CLI for theme, dock mode, lineup, 32px/16px render mode, perf mode, and instant enable/disable
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');

const configStore = require(path.join(ROOT_DIR, 'src', 'config', 'companion-config.cjs'));
const orcaCdp = require(path.join(ROOT_DIR, 'src', 'cdp', 'orca-cdp.cjs'));
const bundleMod = require(path.join(ROOT_DIR, 'src', 'runtime', 'orca-companion-bundle.cjs'));

function printHelp() {
  console.log(`Obsidian Prism Orca Companion — Live Toggle CLI

Usage:
  node cli/toggle.mjs [options]

Options:
  --theme <auto|obsidian-dark|crystal-light|warm-dark|alabaster-light>
  --bg-style <code|lotus-pond>   Switch flowing background style (default: code)
  --dock <ecosystem|corner-dock|wide-rail|collapsed>
  --lineup <all5|quad|duo|pi>
  --render-mode <faithful32|original16>
  --perf <balanced|eco|quality>
  --ambient <0..100>
  --enable | --disable
  --show-mascots | --hide-mascots
  --tide | --liftoff | --mood <mood>
  --port <cdpPort> | --state-dir <dir> | --json | --help`);
}

function parseArgs(argv) {
  const opts = {
    stateDir: ROOT_DIR,
    port: null,
    json: false,
    help: false,
    patch: {},
    action: null, // tide | liftoff | mood
    mood: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--state-dir' && argv[i + 1]) opts.stateDir = path.resolve(argv[++i]);
    else if (a === '--port' && argv[i + 1]) {
      const p = parseInt(argv[++i], 10);
      opts.port = Number.isFinite(p) ? p : null;
    }
    else if (a === '--theme' && argv[i + 1]) opts.patch.theme = argv[++i];
    else if (a === '--bg-style' && argv[i + 1]) opts.patch.bgStyle = argv[++i];
    else if (a === '--dock' && argv[i + 1]) opts.patch.dockMode = argv[++i];
    else if (a === '--lineup' && argv[i + 1]) opts.patch.lineup = argv[++i];
    else if (a === '--render-mode' && argv[i + 1]) opts.patch.renderMode = argv[++i];
    else if (a === '--perf' && argv[i + 1]) opts.patch.perfMode = argv[++i];
    else if (a === '--ambient' && argv[i + 1]) opts.patch.ambientIntensity = Number(argv[++i]);
    else if (a === '--enable') opts.patch.enabled = true;
    else if (a === '--disable') opts.patch.enabled = false;
    else if (a === '--show-mascots') opts.patch.showMascots = true;
    else if (a === '--hide-mascots') opts.patch.showMascots = false;
    else if (a === '--tide') opts.action = 'tide';
    else if (a === '--liftoff') opts.action = 'liftoff';
    else if (a === '--mood' && argv[i + 1]) { opts.action = 'mood'; opts.mood = argv[++i]; }
  }
  return opts;
}

export async function runToggle(opts = {}) {
  const stateDir = opts.stateDir || ROOT_DIR;
  const nextCfg = configStore.writeCompanionConfig(stateDir, opts.patch || {});
  const activePort = opts.port === 0 ? null : (opts.port || orcaCdp.readOrcaDevToolsPort() || null);
  let pushedTargets = 0;

  if (activePort) {
    const pages = await orcaCdp.listOrcaPages(activePort).catch(() => []);
    for (const p of pages) {
      const session = await orcaCdp.CdpSession.connect(p.webSocketDebuggerUrl, 3000).catch(() => null);
      if (!session) continue;
      try {
        const applied = await session.evaluate(bundleMod.buildConfigApplyExpression(nextCfg), false, 3000);
        if (!applied?.applied) {
          const bundle = bundleMod.buildCompanionBundle(nextCfg, { rootDir: ROOT_DIR });
          await session.evaluate(bundle.source, false, 6000);
        }
        if (nextCfg.enabled) {
          if (opts.action === 'tide') {
            await session.evaluate('window.__orcaPrismCompanion?.triggerTideSwell?.()', false, 2000);
          } else if (opts.action === 'liftoff') {
            await session.evaluate('window.__orcaPrismCompanion?.triggerLiftoffBurst?.()', false, 2000);
          } else if (opts.action === 'mood' && opts.mood) {
            const mJson = JSON.stringify(String(opts.mood));
            await session.evaluate(`window.__orcaPrismCompanion?.setAgentMood?.(${mJson})`, false, 2000);
          }
        }
        pushedTargets += 1;
      } finally {
        session.close();
      }
    }
  }

  return { ok: true, config: nextCfg, activePort, pushedTargets };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }
  runToggle(opts)
    .then((res) => {
      if (opts.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`[obsidian-prism-orca-companion] updated config (live pushed=${res.pushedTargets})`);
        console.log(`  enabled=${res.config.enabled} theme=${res.config.theme} bgStyle=${res.config.bgStyle} dock=${res.config.dockMode} lineup=${res.config.lineup} render=${res.config.renderMode} perf=${res.config.perfMode}`);
      }
    })
    .catch((err) => {
      console.error(`[toggle] ${err.message}`);
      process.exit(1);
    });
}
