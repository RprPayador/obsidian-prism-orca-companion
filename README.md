# Obsidian Prism — Orca Desktop Companion (`v1.0.0`)

**零侵入、完全可逆的 Orca Desktop 视觉与像素桌宠伴侣**  
*Zero-patch, fully reversible WebGL2 visual theme & autonomous 5-mascot ecosystem companion for Orca Desktop on Windows.*

---

## Highlights / 核心亮点

- **Native HiDPI WebGL2 Flowing Code & Prism Aurora / 原生高清 WebGL2 流动代码场与棱镜极光**
  - Powered by an `OffscreenCanvas` worker (`src/runtime/ripple-worker.js`, with automatic main-thread fallback) rendering flowing alphanumeric code fields and a horizon prism aurora behind translucent glass chat surfaces.
  - Supports **4 optical themes + Auto** (`Obsidian Dark` / `Crystal Light` / `Warm Dark` / `Alabaster Light` / `Auto`) with high-contrast readability, **zero `backdrop-filter` overhead**, and **zero overrides of Orca security CSS variables (`--orca-security-*`)**.
- **5-Mascot Autonomous Ecosystem / 五物种像素桌宠生态舞台**
  - **5 faithful 32px pixel mascots**: **Cat** (Antigravity), **Dragon** (Codex), **Clawd** (Claude), **Whale** (Orca/General), plus a custom **dual-stance airborne/grounded Pi Hummingbird** featuring **64 animated poses** across flapping air hover and grounded two-foot standing.
  - **Live Orca session-state binding**: Reacts in real time to active AI sessions (working, deep thinking, running tools, waiting for attention, completion stars, reviewed state, roaming, and resting) with **12 model insignia families**, floating orbiting crystals, and crystal-emitted falling sand trails.
  - **Rich physics & social choreography**: Live comic thinking bubbles (with automatic credential/secret redaction), pointer drag & toss physics with **4-tier stacking towers ("叠叠乐")**, **zero-teleport passing physics** (micro-arch passing, polite dead-end yield turns, autonomous stack hop-up), **10 complementary pet-to-pet interactions**, and **2-branch 3-line worker/bot hover tethers** (simultaneously linking `Worker → Parent Pet → Parent Bot/Session Sidebar` and `Worker → Own Session Row & Top Tab`).
  - Flexible display modes (`ecosystem` full-window terrain stage, `corner-dock`, `wide-rail`, `collapsed`), rendering styles (`Faithful 32px` / `Original 16px`), and mascot lineups (`All 5` / `Quad` / `Duo` / `Pi Solo`).
- **Native Settings & Status-Bar Controls / 原生设置页与状态栏控制中心**
  - Injects a clean **Settings → Appearance** control card and a bottom **status-bar Quick Popover** directly inside Orca for instant live switching of theme, stage mode, lineup, rendering mode, performance profile, and one-click **Visual Standby** (0 FPS pause).
- **Zero-Autostart Launch-with-Orca Architecture / 零自启随 Orca 启停**
  - Patches only your local Orca `.lnk` shortcut via pure Node.js (`conhost.exe --headless`) to launch Orca alongside the companion daemon and exit cleanly as soon as Orca closes — **no startup registry entries, no lingering background services, no host binary patching, and byte-exact uninstall rollback**.
- **Offline All-5-Mascots Inspector Workbench / 离线全桌宠动作与触发器检视台**
  - Build a self-contained offline HTML workbench to inspect all 5 species, every pose, model insignia, and state trigger in Dark and Light themes:
    ```bash
    node scripts/build-all-mascots-inspector-html.mjs
    ```

---

## Requirements / 环境要求

- **OS**: Windows 10 / 11
- **Node.js**: `>= 20.0.0` (zero third-party runtime dependencies; uses built-in Node.js APIs only)
- **Host App**: Orca Desktop (`v1.4.x`)

---

## Quick Start / 快速开始

```bash
# 1. Preview shortcut changes safely without modifying any live .lnk or process
node cli/install.mjs --dry-run

# 2. Install (defaults to zero-autostart --with-orca launcher, obsidian-dark theme, ecosystem stage, all5 lineup)
node cli/install.mjs

# 3. Live runtime switching (applies immediately without restarting Orca)
node cli/toggle.mjs --theme auto
node cli/toggle.mjs --theme crystal-light
node cli/toggle.mjs --theme warm-dark
node cli/toggle.mjs --theme alabaster-light
node cli/toggle.mjs --dock ecosystem
node cli/toggle.mjs --dock corner-dock
node cli/toggle.mjs --dock wide-rail
node cli/toggle.mjs --dock collapsed
node cli/toggle.mjs --lineup all5 --render-mode faithful32
node cli/toggle.mjs --perf eco

# 4. Check live companion & daemon status
node cli/status.mjs

# 5. Build the offline All-5-Mascots Poses & Triggers HTML Workbench (writes to output/)
node scripts/build-all-mascots-inspector-html.mjs

# 6. Fully reversible uninstall (live UI teardown + byte-exact .lnk restoration)
node cli/uninstall.mjs
```

---

## Security & Reversibility Guarantees / 安全与完全可逆保障

- **Zero host binary or database edits**: Never touches `Orca.exe`, `app.asar`, `app.asar.unpacked`, `profile-state.db`, or any `*.sqlite` database.
- **Zero third-party dependencies**: `package.json` has `0` runtime and `0` dev dependencies; all tests run on Node's built-in `node:test`.
- **Strict loopback CDP allowlist**: Connects strictly to `127.0.0.1` via Orca's local `DevToolsActivePort` and hard-enforces `Page.*`, `Runtime.*`, and `Target.*` only (explicitly blocking `Network.*`, `Fetch.*`, `Debugger.*`, `Storage.*`, and `Cookies.*`).
- **Strict target & DOM safety**: Attaches exclusively to Orca's main renderer (`out/renderer/index.html`, excluding `popout.html`, `devtools://`, and iframes), performs **zero runtime `innerHTML` writes** (DOM built strictly via `createElement`, `textContent`, `replaceChildren`, and Shadow DOM), and never overrides `--orca-security-*`.
- **Zero hidden shell primitives**: Pure Node.js MS-SHLLINK `.lnk` parser/writer (`src/platform/orca-lnk.cjs`) with `.patched-shortcuts.json` byte-exact rollback — zero PowerShell, WMI, `WScript.Shell`, or `taskkill` calls.
- **Privacy-aware thinking bubbles**: Automatically redacts API keys, tokens, credentials, private URLs, and email addresses before rendering any session thinking or activity snippet.

---

## Automated Verification / 自动化测试

Run the complete automated gate suite (121 tests covering security boundaries, SHA-256 vendor fidelity, reversibility, performance fitness, terrain/passing physics, stacking/drag/toss, comic bubbles, native UI controls, and 3-line worker tether topology):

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

## Directory Layout / 目录结构

- `cli/` — User-facing CLI commands (`install.mjs`, `launch-orca.mjs`, `toggle.mjs`, `status.mjs`, `uninstall.mjs`)
- `src/cdp/` — Loopback-only allowlisted CDP client (`orca-cdp.cjs`)
- `src/compat/` — Resilient Orca DOM selector registry (`orca-selectors.cjs`)
- `src/config/` — Companion configuration persistence & sanitization (`companion-config.cjs`)
- `src/daemon/` — Single-instance PID-locked companion daemon with `--exit-with-orca` lifecycle (`orca-companion-daemon.mjs`)
- `src/platform/` — Pure Node.js Windows `.lnk` parser/writer & byte-exact rollback (`orca-lnk.cjs`)
- `src/runtime/` — Runtime bundle & renderer modules (`orca-bg-host.js`, `orca-glass.css`, `ripple-worker.js`, `orca-model-insignia.js`, `orca-terrain-physics.js`, `orca-lifecycle-fsm.js`, `orca-behavior-director.js`, `orca-comic-bubbles.js`, `orca-orca-bridge.js`, `orca-ecosystem-stage.js`, `orca-mascot-dock.js`, `orca-settings-ui.js`, `orca-companion-bundle.cjs`)
- `vendor/` — Upstream WebGL2 flowing code engine and pixel mascot rigs (`ripple-core.js`, `dual-mascot-rig.js`, `faithful-32px-originals.js`, `pi-hummingbird-rig.js`)
- `scripts/` — Offline mascot HTML workbench builder, compatibility probe, and visual verification harnesses
- `test/gates/` — Full 121-test automated verification suite

---

## License & Attribution / 开源协议与致谢

- Licensed under the **GNU General Public License v3.0 or later (`GPL-3.0-or-later`)** — see [LICENSE](./LICENSE).
- Built upon and attributing the upstream **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** project (WebGL2 flowing code core, visual optical themes, and faithful pixel mascot rigs).
