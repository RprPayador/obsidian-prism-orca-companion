# Obsidian Prism — Orca Desktop Companion (`v1.0.1`)

**English** | [简体中文](README.zh-CN.md)

**Zero-patch, fully reversible WebGL2 visual theme & autonomous 5-mascot ecosystem companion for Orca Desktop on Windows.**  
Adds a native HiDPI flowing-code & prism-aurora backdrop, four curated optical themes, and an autonomous pixel-mascot stage synchronized with live AI sessions — without touching any host binary or database.

---

## Highlights

- **Native HiDPI WebGL2 Flowing Code & Prism Aurora**
  - Powered by an `OffscreenCanvas` worker (`src/runtime/ripple-worker.js`, with automatic main-thread fallback) rendering flowing alphanumeric code fields and a soft horizon prism aurora behind translucent chat surfaces.
  - Supports **4 optical themes + Auto** (`obsidian-dark`, `crystal-light`, `warm-dark`, `alabaster-light`, and `auto`) designed for crisp readability, **zero `backdrop-filter` overhead**, and **zero overrides of Orca security CSS variables (`--orca-security-*`)**.
  - Adaptive performance management: `balanced`, `eco`, and `quality` profiles, scroll-wheel instant freeze, typing-yield throttling, automatic 0 FPS sleep on window blur/minimize, and hidden-window VRAM release.
- **5-Mascot Autonomous Ecosystem**
  - **5 faithful 32px pixel mascots**: **Cat**, **Dragon**, **Clawd**, **Whale**, plus a custom **dual-stance airborne/grounded Pi Hummingbird** featuring **64 animated poses** across open-wing air hovering and tucked-wing grounded standing.
  - Binds live to Orca AI sessions with **12 mainstream model-family crystal insignia**, crystal-emitted falling-sand trails, secret-redacted comic thinking bubbles, drag/toss stacking physics, zero-teleport passing, social encounters, and 3-line worker hover tethers.
- **Native Settings & Status-Bar Controls**
  - Integrates a native-styled **Settings → Appearance** control card and a bottom **status-bar Quick Popover** directly inside Orca for live switching of themes, background effects, mascot stage modes, performance profiles, and one-click **Visual Standby**.
- **Zero-Autostart Launch-with-Orca Architecture**
  - Patches only your local Orca `.lnk` shortcut via pure Node.js (`conhost.exe --headless`) so the companion daemon starts alongside Orca and exits automatically the moment Orca closes — **no startup registry entries, no lingering background services, no host binary patching, and byte-exact uninstall rollback**.
- **Offline All-5-Mascots Inspector Workbench**
  - Build a self-contained offline HTML workbench to inspect all 5 species, every pose, model insignia, and state trigger in Dark and Light themes:
    ```bash
    node scripts/build-all-mascots-inspector-html.mjs
    ```
    Generates `output/all-mascots-poses-and-triggers.html`, ready to open locally in any browser.

---

## 5-Mascot Ecosystem & Live Triggers

### Mascot Lineup & Default Agent Mapping

| Mascot | Default Agent / Role | Key Highlights |
| :--- | :--- | :--- |
| **Cat** | Antigravity (`antigravity` / `agy`) | Classic 32px feline rig with cat stretches, dot-chasing, grooming, and cozy idle stories |
| **Dragon** | Codex (`codex`) | Signature dragon flame, planning blueprints, and sturdy tower-base support |
| **Clawd** | Claude (`claude` / `claude-agent-teams` / `openclaude`) | Dedicated `carry` animation and brisk coding/writing choreography |
| **Whale** | Orca / General (`dsh` & fallback) | Signature water spout and calm anchor behavior across general sessions |
| **Pi Hummingbird** | Pi / OMP (`pi` / `omp`) | Custom 32×32 dual-stance rig separating airborne wing-flapping hover from grounded two-foot standing across **64 animated poses** |

### Live Session States & Model Crystal Insignia

- **Full session lifecycle binding**: Reacts in real time to active Orca sessions across **spawning, working, deep thinking, file/tool execution, waiting for input/approval, completion celebration stars, post-review roaming, resting, homing, and graceful retirement**.
- **12 mainstream model-family insignia (+ generic fallback)**: Orbiting micro-crystals with bespoke crystal-emitted falling-sand trails rendered strictly outside each mascot's pixel body — recognizing **Gemini, Claude, OpenAI / GPT, DeepSeek, Qwen, Kimi, GLM / Zhipu, MiniMax, Grok / xAI, Llama / Meta, Mistral, and Doubao / Seed**, with a deterministic generic crystal fallback.
- **Physics, social choreography & worker tethers**:
  - **Privacy-aware comic bubbles**: Canvas2D pixel-art bubbles with zero DOM nodes (`speech`, `thought`, `alert`, `happy`) that automatically redact API keys, tokens, credentials, private URLs, and email addresses before display.
  - **Pointer drag, toss, 4-tier stacking & zero-teleport passing**: Pick up and toss mascots into up to **4-tier stacking towers**, paired with smooth **zero-teleport passing physics** (micro-arch passing, polite dead-end yield turns, and autonomous stack hop-up).
  - **10 complementary pet-to-pet interactions**: Affiliated teammates perform high-fives, tea breaks, co-reading, groom-and-rest, rally salutes, warm chats, and cheer waves; unaffiliated pets exchange polite nods, curious looks, and surprise greetings.
  - **2-branch 3-line worker/bot hover tethers**: Hovering over a worker pet simultaneously draws clean guide lines connecting `Worker → Parent Pet → Parent Bot/Session Sidebar` and `Worker → Own Session Row & Top Tab`.
  - **Flexible display options**: **4 stage modes** (`ecosystem`, `corner-dock`, `wide-rail`, `collapsed`), **2 pixel render styles** (`faithful32` / `original16`), and **4 lineups** (`all5` / `quad` / `duo` / `pi`).

---

## Requirements

- **OS**: Windows 10 / 11
- **Node.js**: `>= 20.0.0` (zero third-party runtime or dev dependencies; uses built-in Node.js APIs only)
- **Host App**: Orca Desktop (`v1.4.x`)

---

## Quick Start

### 1. Preview & Install (Default Zero-Autostart Launch-with-Orca)

```bash
# 1. Preview shortcut changes safely without modifying any live .lnk or running process
node cli/install.mjs --dry-run

# 2. Install (defaults to --with-orca zero-autostart launcher, obsidian-dark theme, ecosystem stage, all5 lineup)
node cli/install.mjs
```

- **Default mode (`--with-orca`)**: Updates local Orca `.lnk` shortcuts via pure Node.js to launch through `cli/launch-orca.mjs` (silently via `conhost.exe --headless`). Launching Orca starts the companion daemon automatically, and closing Orca exits the daemon cleanly with zero background persistence.
- **Optional mode (`--args-only`)**: Pass `node cli/install.mjs --args-only` if you only want `--remote-debugging-port=0` appended to Orca shortcuts without wrapping launch through `launch-orca.mjs`.
- If Orca is already running with an active local debugging port, the installer injects into the live window immediately with no restart required.

### 2. Live Runtime Switching (Applies Immediately Without Restarting Orca)

```bash
# Switch optical themes (auto | obsidian-dark | crystal-light | warm-dark | alabaster-light)
node cli/toggle.mjs --theme auto
node cli/toggle.mjs --theme crystal-light
node cli/toggle.mjs --theme warm-dark
node cli/toggle.mjs --theme alabaster-light

# Switch mascot stage modes (ecosystem | corner-dock | wide-rail | collapsed)
node cli/toggle.mjs --dock ecosystem
node cli/toggle.mjs --dock corner-dock
node cli/toggle.mjs --dock wide-rail
node cli/toggle.mjs --dock collapsed

# Switch mascot lineup, pixel render style, performance profile, and ambient intensity (0-100)
node cli/toggle.mjs --lineup all5 --render-mode faithful32
node cli/toggle.mjs --perf eco
node cli/toggle.mjs --ambient 75

# Show or hide mascots independently
node cli/toggle.mjs --hide-mascots
node cli/toggle.mjs --show-mascots

# Trigger interactive visual cues on demand
node cli/toggle.mjs --tide
node cli/toggle.mjs --liftoff
node cli/toggle.mjs --mood working
```

### 3. Status Check & Offline Inspector Workbench

```bash
# Read-only status check for config, launcher mode, daemon PID, and live window state (supports --json)
node cli/status.mjs

# Build the offline All-5-Mascots Poses & Triggers HTML Workbench (writes to output/all-mascots-poses-and-triggers.html)
node scripts/build-all-mascots-inspector-html.mjs
```

> Convenience npm scripts are also provided in `package.json`: `npm run install:companion`, `npm run toggle -- --theme auto`, `npm run status`, and `npm run uninstall:companion`.

---

## Native In-App Controls

Once active, everyday visual controls live directly inside Orca:

- **Settings → Appearance Card**
  - Mounts cleanly at the top of Orca's **Settings → Appearance** view (and unmounts automatically when switching to other settings tabs).
  - Controls: **Master Switch (On / Visual Standby)**, **5 optical theme swatches**, individual toggles for **Flowing Code Field** and **Horizon Prism Aurora**, **Ambient Intensity slider (0%–100%)**, **Show Mascots**, **Stage Mode** (`ecosystem` / `corner-dock` / `collapsed`), **Performance Profile** (`balanced` / `eco` / `quality`), and **Mascot Name Labels**.
- **Bottom Status-Bar Quick Popover**
  - Adds a non-focus-stealing Prism trigger button to Orca's bottom status bar.
  - Opens a compact popover for instant toggling of Visual Standby, all 5 optical themes, flowing code, mascot visibility, stage mode, and performance profile, with changes persisted automatically to `.companion-config.json`.

---

## Visual Standby vs. Complete Uninstall

| Aspect | Visual Standby | Complete Zero-Residue Uninstall |
| :--- | :--- | :--- |
| **How to Trigger** | Turn off the master switch in **Settings → Appearance** or the status-bar quick popover, or run `node cli/toggle.mjs --disable` | Run `node cli/uninstall.mjs` (preview first with `--dry-run`) |
| **Visual & GPU Load** | Immediately disposes the WebGL2 / `OffscreenCanvas` worker, aurora backdrop, glass CSS, and mascot stage — dropping visual load to **0 FPS** | Immediately disposes all visual layers, mascots, and injected styles across every open Orca main window |
| **In-App Controls** | **Keeps the lightweight Settings card & status-bar switch** so you can re-enable in one click (or via `node cli/toggle.mjs --enable`) | **Removes** the Settings card and status-bar trigger completely, restoring stock Orca UI 100% |
| **Daemon & Shortcuts** | Daemon stays on standby; `.lnk` shortcuts remain ready | Cleanly stops the daemon via PID-locked `SIGTERM`, cleans lock files, and restores every patched `.lnk` shortcut **byte-for-byte** via `.patched-shortcuts.json` |
| **Best For** | Focused writing, screen sharing, recording, or zero-GPU pauses with instant one-click resume | Full removal with zero leftover files, UI nodes, or shortcut edits |

```bash
# Enter / exit 0 FPS Visual Standby at any time
node cli/toggle.mjs --disable
node cli/toggle.mjs --enable

# Complete zero-residue uninstall (preview, then apply)
node cli/uninstall.mjs --dry-run
node cli/uninstall.mjs
```

---

## Privacy, Security & Reversibility Guarantees

- **Zero host binary or database edits**: Never touches `Orca.exe`, `app.asar`, `app.asar.unpacked`, `profile-state.db`, or any `*.sqlite` database.
- **Zero third-party dependencies**: `package.json` has `0` runtime and `0` dev dependencies; all tests run on Node's built-in `node:test`.
- **Strict loopback CDP allowlist**: Connects strictly to `127.0.0.1` via Orca's local `DevToolsActivePort` and hard-enforces `Page.*`, `Runtime.*`, and `Target.*` only — explicitly blocking `Network.*`, `Fetch.*`, `Debugger.*`, `Storage.*`, and `Cookies.*`.
- **Strict target & DOM safety**: Attaches exclusively to Orca's main renderer (`out/renderer/index.html`, excluding `popout.html`, `devtools://`, plugin iframes, webviews, and remote URLs), performs **zero runtime `innerHTML` writes** (DOM built strictly via `createElement`, `textContent`, `replaceChildren`, and Shadow DOM), and never overrides `--orca-security-*`.
- **Zero hidden shell primitives**: Pure Node.js MS-SHLLINK `.lnk` parser/writer (`src/platform/orca-lnk.cjs`) with `.patched-shortcuts.json` byte-exact rollback — zero PowerShell, WMI, `WScript.Shell`, or `taskkill` calls.
- **Privacy-aware thinking bubbles**: Automatically redacts API keys, tokens, credentials, private URLs, and email addresses before rendering any session thinking or activity snippet.

---

## Automated Verification

Run the complete automated verification suite (**131 tests** covering security boundaries, SHA-256 vendor fidelity, reversibility, performance fitness, terrain and zero-teleport passing physics, 4-tier stacking/drag/toss, comic bubbles, native UI controls, zero-autostart launcher, 3-line worker tether topology, Orca `v1.4.287`/`v1.4.294` dual-version compatibility, and dual-theme overlay contrast):

```bash
npm run test:gates
```

Additional read-only diagnostic and visual verification scripts:

```bash
# Read-only Orca DOM selector compatibility probe
npm run probe:compat

# Headless Edge HiDPI visual & FPS benchmark
npm run verify:visual

# Isolated Orca Desktop ecosystem verification
npm run verify:ecosystem
```

---

## Directory Overview

- `cli/` — User-facing CLI commands (`install.mjs`, `launch-orca.mjs`, `toggle.mjs`, `status.mjs`, `uninstall.mjs`)
- `src/cdp/` — Loopback-only allowlisted CDP client (`orca-cdp.cjs`)
- `src/compat/` — Resilient Orca DOM selector registry (`orca-selectors.cjs`)
- `src/config/` — Companion configuration persistence & sanitization (`companion-config.cjs`)
- `src/daemon/` — Single-instance PID-locked companion daemon with `--exit-with-orca` lifecycle (`orca-companion-daemon.mjs`)
- `src/platform/` — Pure Node.js Windows `.lnk` parser/writer & byte-exact rollback (`orca-lnk.cjs`)
- `src/runtime/` — Runtime bundle & renderer modules (`orca-bg-host.js`, `orca-glass.css`, `ripple-worker.js`, `orca-model-insignia.js`, `orca-terrain-physics.js`, `orca-lifecycle-fsm.js`, `orca-behavior-director.js`, `orca-comic-bubbles.js`, `orca-orca-bridge.js`, `orca-ecosystem-stage.js`, `orca-mascot-dock.js`, `orca-settings-ui.js`, `orca-companion-bundle.cjs`)
- `src/utils/` — Symlink-safe atomic file I/O helpers (`fs-safe.cjs`)
- `vendor/` — Upstream WebGL2 flowing code engine and pixel mascot rigs (`ripple-core.js`, `dual-mascot-rig.js`, `faithful-32px-originals.js`, `pi-hummingbird-rig.js`)
- `scripts/` — Offline mascot HTML workbench builder, compatibility probe, and visual verification harnesses
- `test/gates/` — Complete 131-test automated verification suite

---

## License & Attribution

- Licensed under the **GNU General Public License v3.0 or later (`GPL-3.0-or-later`)** — see [LICENSE](LICENSE).
- Built upon and attributing the upstream **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** project (WebGL2 flowing code core, visual optical themes, and faithful pixel mascot rigs).
