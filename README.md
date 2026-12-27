<div align="center">

# ✦ Obsidian Prism — Orca Desktop Companion

**Zero-patch, fully reversible WebGL2 visual theme & autonomous 5-mascot pixel ecosystem for Orca Desktop on Windows.**

<p>
  <a href="package.json"><img src="https://img.shields.io/badge/version-v1.1.1-7c6cf6?style=flat-square" alt="Version v1.1.1" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-3b82f6?style=flat-square" alt="License GPL-3.0-or-later" /></a>
  <img src="https://img.shields.io/badge/Orca_Desktop-v1.4.287_%E2%80%93_v1.4.324-10b981?style=flat-square" alt="Orca Desktop v1.4.287 to v1.4.324" />
  <img src="https://img.shields.io/badge/platform-Windows_10_%2F_11-0ea5e9?style=flat-square" alt="Windows 10 and 11" />
  <img src="https://img.shields.io/badge/architecture-Zero--Patch_%C2%B7_Zero--Autostart-f59e0b?style=flat-square" alt="Zero-Patch and Zero-Autostart" />
</p>

<p>
  <strong>English</strong> &nbsp;|&nbsp; <a href="README.zh-CN.md">简体中文</a>
</p>

<p>
  <a href="#optical-themes">Optical Themes</a> &nbsp;·&nbsp;
  <a href="#5-mascot-ecosystem">Mascot Ecosystem</a> &nbsp;·&nbsp;
  <a href="#native-in-app-controls">Native Controls</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#privacy-security--reversibility">Privacy &amp; Safety</a>
</p>

<br />

<img src="docs/media/hero-demo.gif" alt="Obsidian Prism flowing WebGL2 code waves, prism aurora, and live animated pixel mascots inside Orca Desktop" width="100%" />

<sub><em>Real-time HiDPI WebGL2 flowing code waves &amp; horizon prism aurora behind translucent glass surfaces, paired with session-synced 32px pixel mascots, orbiting model micro-crystals, comic thinking bubbles, and airborne Pi Hummingbird flight inside Orca Desktop.</em></sub>

</div>

---

## Highlights

- **Native HiDPI WebGL2 Flowing Code & Prism Aurora** — Driven by an isolated `OffscreenCanvas` worker (`src/runtime/ripple-worker.js`, with automatic main-thread fallback), rendering flowing alphanumeric code fields and a gentle horizon prism aurora with **zero `backdrop-filter` GPU tax**.
- **4 Curated Optical Themes + Auto** — Switch live between `obsidian-dark`, `crystal-light`, `warm-dark`, `alabaster-light`, and `auto` (system-synced), tuned for high-contrast readability and full multi-version support across Orca `v1.4.287 – v1.4.324` (including `@pierre/highlights` dual/single-theme syntax adaptation, deferred feature CSS & lazy xterm CSS resilience, tinted-frame `[data-frame-tinted]` & window-material shell-card transparency, `[data-flush-edges]` split-pane borders, below-header collapsed-sidebar & `[data-shell-card-page]` / `[data-main-settings]` cards, customizable sidebar sections, Bot Folders, Pinned Bots (`[data-bot-pins-header]`) & Sidebar Threads sticky overlays, redesigned `[data-agent-launch-card]`, unified tucked composer tray stack, user-bubble embedded table/code isolation, sent bot mention chips (`--chat-mention-foreground/surface`) & compact question answer surface tokens, full-pane read-only Claude subagent sheet (`[data-native-chat-subagent-sheet]`) opaque occlusion, agent-driven browser tab violet inner glow (`[data-agent-driving]`), grouped Settings pages with pinned `Orca Account` row & `Stats & Usage` entry, Muse Code / Claude Opus 5.6 / DSH tuple & `[1m]` window-suffix model IDs, roaming pet window target isolation, cross-window drag highlights, rounded pill tabs, auto-hide rail, floating workspaces, unified browser import, redesigned workspace cleanup, and multi-repo/multi-window sidebars).
- **Adaptive Zero-Waste Performance** — Includes `balanced`, `eco`, and `quality` profiles, scroll-wheel instant freeze, typing-yield throttling, automatic **0 FPS** sleep on window blur/minimize, and hidden-window VRAM release.
- **Autonomous 5-Mascot Pixel Ecosystem** — Live-bound to active Orca AI sessions with **12 mainstream model-family micro-crystal insignia**, crystal-emitted falling-sand trails, privacy-redacted comic bubbles, drag/toss 4-tier stacking, zero-teleport passing, 10 social encounters, and 2-branch 3-line worker hover tethers.
- **Native-Feel Controls & Zero-Autostart Lifecycle** — Embeds directly into Orca's **Settings → Appearance** page and bottom status bar (`△ 棱镜`), starts automatically with Orca via a pure Node.js `.lnk` launcher (`conhost.exe --headless`), exits the moment Orca closes, and rolls back byte-for-byte on uninstall.

---

<a id="optical-themes"></a>
## Dark & Light Optical Themes

Obsidian Prism shatters opaque host panels cleanly into single-layer translucent glass surfaces while preserving sharp typography, floating popover contrast, and every native Orca security indicator (`--orca-security-*` untouched).

<table>
  <thead>
    <tr>
      <th width="50%">Obsidian Dark (<code>obsidian-dark</code>)</th>
      <th width="50%">Crystal Light (<code>crystal-light</code>)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><img src="docs/media/theme-dark.png" alt="Obsidian Dark theme inside Orca Desktop v1.4.294 with flowing code, translucent panes, hover card, and worker tether" width="100%" /></td>
      <td><img src="docs/media/theme-light.png" alt="Crystal Light theme inside Orca Desktop v1.4.294 with crisp frosted glass contrast, hover card, and worker tether" width="100%" /></td>
    </tr>
    <tr>
      <td><sub>Deep obsidian glass, glowing prism horizon, rounded pill tabs, live hover inspector card, and 2-branch 3-line worker tether.</sub></td>
      <td><sub>Crisp daylight frosted glass, high-contrast popovers &amp; tooltips, and clear pixel mascot legibility across light surfaces.</sub></td>
    </tr>
  </tbody>
</table>

> Also ships with **Warm Dark** (`warm-dark`), **Alabaster Light** (`alabaster-light`), and **Auto** (`auto`, synced automatically to Orca's dark/light mode).

---

<a id="5-mascot-ecosystem"></a>
## 5-Mascot Autonomous Ecosystem

Each mascot is rendered directly from faithful **32×32 pixel-art rigs** (`vendor/faithful-32px-originals.js` and `vendor/pi-hummingbird-rig.js`) and maps automatically to your active Orca agents:

<div align="center">
<table>
  <thead>
    <tr>
      <th align="center" width="20%">Cat</th>
      <th align="center" width="20%">Dragon</th>
      <th align="center" width="20%">Clawd</th>
      <th align="center" width="20%">Pi Hummingbird</th>
      <th align="center" width="20%">Whale</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><img src="docs/media/mascot-cat.gif" alt="Animated Cat 32px pixel mascot writing and celebrating" width="128" height="128" /></td>
      <td align="center"><img src="docs/media/mascot-dragon.gif" alt="Animated Dragon 32px pixel mascot breathing dragon flame" width="128" height="128" /></td>
      <td align="center"><img src="docs/media/mascot-clawd.gif" alt="Animated Clawd 32px pixel mascot walking, carrying, and rocket boosting" width="128" height="128" /></td>
      <td align="center"><img src="docs/media/mascot-pi.gif" alt="Animated Pi Hummingbird dual-stance airborne hover and grounded perch" width="128" height="128" /></td>
      <td align="center"><img src="docs/media/mascot-whale.gif" alt="Animated Whale 32px pixel mascot spouting water fountain" width="128" height="128" /></td>
    </tr>
    <tr>
      <td align="center"><strong>Antigravity / Gemini</strong><br /><sub><code>antigravity</code> · <code>agy</code> · <code>gemini</code></sub></td>
      <td align="center"><strong>Codex</strong><br /><sub><code>codex</code></sub></td>
      <td align="center"><strong>Claude</strong><br /><sub><code>claude</code> · <code>openclaude</code></sub></td>
      <td align="center"><strong>Pi / OMP</strong><br /><sub><code>pi</code> · <code>omp</code></sub></td>
      <td align="center"><strong>Orca / DeepSeek</strong><br /><sub><code>deepseek</code> · <code>dsh</code> · <code>dsb</code> · fallback</sub></td>
    </tr>
    <tr>
      <td align="center"><sub>Agile wall-climber with quill coding, cat stretches, laser-dot chases, and agile leap-overs</sub></td>
      <td align="center"><sub>Signature <code>dragonFlame</code> burst, blueprint planning, and sturdy stacking-tower base</sub></td>
      <td align="center"><sub>Signature <code>carry</code> scuttle, brisk coding rhythm, and high-energy rocket boost</sub></td>
      <td align="center"><sub>Custom <strong>64-pose dual-stance</strong> rig: open-wing air hover &amp; tucked-wing grounded perch</sub></td>
      <td align="center"><sub>Signature <code>whaleSpout</code> water fountain and calm anchor presence for general sessions</sub></td>
    </tr>
  </tbody>
</table>
</div>

### Live Physics, Passing & Social Choreography

<div align="center">
  <img src="docs/media/ecosystem-interactions.gif" alt="Four pixel mascots sharing donut and coffee tea breaks, politely passing, leaping in micro-arcs, and taking flight on Orca composer bar" width="92%" />
  <br />
  <sub><em>Autonomous multi-agent life on the composer bar: Pi swoops in to perch beside Dragon, Cat, and Clawd for social tea breaks, polite zero-teleport passing, micro-arch leap-overs with crystal falling-sand trails, and airborne takeoff.</em></sub>
</div>

<br />

- **Full Session Lifecycle Binding**: Reacts instantaneously across spawning, mid-chat agent switching, per-bot model/effort updates, focused coding, deep thinking, file/tool calls, waiting for input/approval, task-completion celebration stars & cheersticks, post-review roaming, resting, homing, and graceful retirement.
- **12 Mainstream Model-Family Crystal Insignia (+ Generic Fallback)**: Orbiting micro-crystals with bespoke crystal-emitted falling-sand trails rendered cleanly outside each mascot's body — recognizing **Gemini, Claude, OpenAI / GPT, DeepSeek, Qwen, Kimi, GLM / Zhipu, MiniMax, Grok / xAI, Llama / Meta, Mistral, and Doubao / Seed**.
- **Interactive Physics & 4-Tier Stacking**: Drag and toss mascots into up to **4-tier stacking towers**, paired with smooth zero-teleport passing physics (micro-arch leap-overs, polite dead-end yield turns, and autonomous hop-ups).
- **10 Complementary Social Encounters & Privacy-Redacted Bubbles**: Affiliated teammates share high-fives, coffee-and-donut tea breaks, co-reading, groom-and-rest, rally salutes, warm chats, and cheer waves; unaffiliated pets exchange polite nods and curious looks. Canvas2D pixel bubbles automatically redact API keys, tokens, credentials, private URLs, and email addresses before display.
- **2-Branch 3-Line Worker Hover Tethers**: Hovering a worker or sub-session mascot simultaneously illuminates `Worker → Parent Pet → Parent Sidebar Row` and `Worker → Own Session Row & Top Tab`, with one-click jump directly to the conversation.
- **Flexible Display & Offline Inspector Workbench**: Choose **4 stage modes** (`ecosystem`, `corner-dock`, `wide-rail`, `collapsed`), **2 pixel styles** (`faithful32` / `original16`), and **4 lineups** (`all5` / `quad` / `duo` / `pi`), or build a standalone offline HTML pose & trigger inspector:
  ```bash
  node scripts/build-all-mascots-inspector-html.mjs
  ```

---

<a id="native-in-app-controls"></a>
## Native In-App Controls

Everyday controls integrate natively into Orca Desktop — no terminal needed once installed:

<table>
  <thead>
    <tr>
      <th width="50%">Settings → Appearance Card</th>
      <th width="50%">Status-Bar Quick Popover (<code>△ 棱镜</code>)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><img src="docs/media/settings-appearance.png" alt="Obsidian Prism native control card mounted inside Orca Settings Appearance view" width="100%" /></td>
      <td><img src="docs/media/statusbar-popover.png" alt="Bottom status bar Prism trigger and compact floating quick popover inside Orca Desktop" width="100%" /></td>
    </tr>
    <tr>
      <td><sub>Mounts cleanly inside <strong>Settings → Appearance</strong> (unmounting automatically on other tabs) with master switch, 5 theme swatches, flowing code &amp; aurora toggles, ambient slider (0–100%), stage mode, performance profile, and name labels.</sub></td>
      <td><sub>Non-focus-stealing bottom status-bar trigger for instant theme swaps, mascot toggle, stage mode, performance profile, and one-click <strong>Visual Standby</strong> — persisted automatically to <code>.companion-config.json</code>.</sub></td>
    </tr>
  </tbody>
</table>

### Visual Standby vs. Complete Zero-Residue Uninstall

| Aspect | Visual Standby (`--disable`) | Complete Zero-Residue Uninstall (`uninstall.mjs`) |
| :--- | :--- | :--- |
| **Trigger** | Master switch in **Settings → Appearance** / status-bar popover, or `node cli/toggle.mjs --disable` | `npm run uninstall:companion` or `node cli/uninstall.mjs` (preview with `--dry-run`) |
| **Visual & GPU Load** | Immediately disposes WebGL2 worker, aurora, glass CSS & mascot stage (**0 FPS**) | Immediately strips every visual layer, mascot & injected style across all Orca windows |
| **In-App Controls** | Keeps the lightweight Settings card & status-bar switch for instant 1-click resume | Removes Settings card & status-bar trigger completely — 100% stock Orca UI |
| **Daemon & Shortcuts** | Daemon stays idle on standby; `.lnk` shortcuts stay ready | Cleanly stops daemon (`SIGTERM`), clears lock files, restores `.lnk` shortcuts **byte-for-byte** |
| **Best For** | Screen sharing, recording, or zero-GPU focus pauses | Full removal with zero leftover files, UI nodes, or shortcut edits |

---

<a id="quick-start"></a>
## Quick Start

### Requirements

- **OS**: Windows 10 / 11
- **Node.js**: `>= 20.0.0` (**zero** third-party runtime or dev dependencies)
- **Host App**: Orca Desktop (`v1.4.287 – v1.4.324`)

### 30-Second Setup

```bash
# 1. Clone the repository
git clone https://github.com/RprPayador/obsidian-prism-orca-companion.git
cd obsidian-prism-orca-companion

# 2. Preview local Orca shortcut updates safely (no files modified)
node cli/install.mjs --dry-run

# 3. Install (default --with-orca zero-autostart launcher, obsidian-dark theme, ecosystem stage)
npm run install:companion
```

Launch Orca from your usual Desktop or Start Menu shortcut — the companion daemon starts silently alongside Orca (`conhost.exe --headless`) and exits automatically the moment Orca closes. If Orca is already running with an active local debugging port, the installer attaches immediately with no restart required.

> Need `--remote-debugging-port=0` on shortcuts without the companion wrapper? Pass `node cli/install.mjs --args-only`.

### Live CLI Controls (No Restart Required)

```bash
# Check config, shortcut mode, daemon PID, and live window state (supports --json)
npm run status

# Switch optical themes or background style live (code | lotus-pond)
npm run toggle -- --theme crystal-light
npm run toggle -- --theme auto
npm run toggle -- --bg-style lotus-pond

# Switch mascot stage mode, lineup, performance profile, or ambient intensity (0-100)
npm run toggle -- --dock corner-dock
npm run toggle -- --lineup all5 --render-mode faithful32 --perf eco --ambient 75

# Show/hide mascots or enter/exit 0 FPS Visual Standby
npm run toggle -- --hide-mascots
npm run toggle -- --disable
npm run toggle -- --enable

# Complete zero-residue rollback (preview, then uninstall)
node cli/uninstall.mjs --dry-run
npm run uninstall:companion
```

---

<a id="privacy-security--reversibility"></a>
## Privacy, Security & Reversibility

- **Zero Host Binary or Database Touches**: Never modifies `Orca.exe`, `app.asar`, `app.asar.unpacked`, `profile-state.db`, or any `*.sqlite` database.
- **Pure Local Loopback & Strict Protocol Allowlist**: Connects strictly to `127.0.0.1` via Orca's local `DevToolsActivePort` and hard-enforces `Page.*`, `Runtime.*`, and `Target.*` only — explicitly blocking `Network.*`, `Fetch.*`, `Debugger.*`, `Storage.*`, and `Cookies.*`. Zero telemetry, zero external network calls.
- **Strict Target Isolation & DOM Safety**: Attaches exclusively to Orca's main renderer (`out/renderer/index.html`, excluding popouts, devtools, webviews, plugin iframes, and remote URLs), writes **zero runtime `innerHTML`** (strict `createElement` / `textContent` / Shadow DOM construction), and never overrides `--orca-security-*`.
- **Byte-Exact Rollback Without Shell Primitives**: Pure Node.js Windows `.lnk` parser/writer (`src/platform/orca-lnk.cjs`) backed by `.patched-shortcuts.json` — zero PowerShell, WMI, `WScript.Shell`, or `taskkill`.
- **Automatic Credential Redaction**: Mascot thinking bubbles and hover cards automatically scrub API keys, bearer tokens, passwords, private URLs, and email addresses before rendering.

---

## Verification & Project Layout

Run the complete automated test suite (**203 tests** on Node's built-in `node:test` — covering security isolation, upstream asset SHA-256 fidelity, reversibility, performance fitness, Lotus Pond autonomous OffscreenCanvas WebGL2 rendering, non-pausing scroll/typing fluidity, seamless chat typography, cross-host light theme adaptation, terrain & passing physics, 4-tier stacking, bubble redaction, native controls, zero-autostart lifecycle, 3-line worker tethers, and Orca `v1.4.287–v1.4.324` compatibility):

```bash
npm run test:gates
```

<details>
<summary><strong>Directory Overview & Diagnostic Scripts</strong></summary>

```text
cli/            User-facing CLI commands (install, launch-orca, toggle, status, uninstall)
src/cdp/        Loopback-only allowlisted CDP client (orca-cdp.cjs)
src/compat/     Resilient Orca DOM selector registry (orca-selectors.cjs)
src/config/     Atomic companion configuration persistence & sanitization
src/daemon/     Single-instance PID-locked companion daemon (--exit-with-orca)
src/platform/   Pure Node.js Windows .lnk parser/writer & byte-exact rollback
src/runtime/    WebGL2 background host, glass CSS, model insignia, terrain physics,
                lifecycle FSM, behavior director, comic bubbles, stage & native UI
src/utils/      Symlink-safe atomic file I/O helpers
vendor/         Upstream WebGL2 flowing code engine & faithful 32px pixel mascot rigs
scripts/        Offline mascot HTML inspector builder, compatibility probe & visual harnesses
test/gates/     Complete 203-test automated verification suite
docs/media/     Visual showcase GIFs, animated pixel mascots & theme/UI screenshots
```

Additional read-only diagnostic commands:

```bash
npm run probe:compat       # Read-only Orca DOM selector compatibility probe
npm run verify:visual      # Headless browser HiDPI rendering & FPS benchmark
npm run verify:ecosystem   # Isolated Orca Desktop ecosystem check
```

</details>

---

## License & Attribution

- Licensed under the **GNU General Public License v3.0 or later (`GPL-3.0-or-later`)** — see [LICENSE](LICENSE).
- Built upon and attributing the upstream **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** project (WebGL2 flowing code core, optical theme foundations, and faithful pixel mascot rigs).
