# Obsidian Prism — Orca Desktop Companion (`v1.0.1`)

[English](README.md) | **简体中文**

**零侵入、完全可逆的 Orca Desktop 视觉增强与五物种像素桌宠伴侣（Windows）。**  
无需修改任何宿主程序文件或本地数据库，即可为 Orca Desktop 带来原生高清 WebGL2 流动代码背景、多套光学主题与可实时响应 AI 会话状态的像素桌宠生态舞台。

---

## 核心亮点

- **原生高清 WebGL2 流动代码场与地平线棱镜极光**
  - 由 `OffscreenCanvas` 独立 Worker（`src/runtime/ripple-worker.js`，支持自动回退至主线程）驱动，在通透的聊天界面底层渲染缓慢流动的字符代码波场与柔和的棱镜折射极光。
  - 内置 **4 套光学主题 + 跟随系统（Auto）**：黑曜深色（`obsidian-dark`）、晶莹浅色（`crystal-light`）、暖炭深色（`warm-dark`）、象牙浅色（`alabaster-light`）与跟随系统（`auto`）；兼顾高对比度文字可读性，**零 `backdrop-filter` 性能负担**，且**绝不覆盖 Orca 安全相关 CSS 变量（`--orca-security-*`）**。
  - 内置智能性能节流：支持多档性能模式（`balanced` / `eco` / `quality`）、滚轮滚动瞬时冻结、输入法打字让步、窗口失焦或最小化自动 0 FPS 休眠与隐藏释放显存。
- **五物种像素桌宠自治生态舞台**
  - **5 只 32px 高保真像素桌宠**：紫猫（Cat）、白龙（Dragon）、Clawd、鲸鱼（Whale），以及定制开发的**空地双姿态 Pi 蜂鸟（Pi Hummingbird）**（涵盖空中高频扇翅悬停与地面收翅双脚站立，共 **64 个动画姿态**）。
  - 实时绑定 Orca 中的 AI 会话生命周期，配合 **12 大主流模型家族微晶徽记**、微晶落沙尾迹、脱敏漫画思考气泡、物理抛投叠叠乐、零瞬移礼让通行、同伴社交互动与三线工作流牵引提示。
- **原生融入 Orca 的设置卡片与状态栏快捷面板**
  - 在 Orca 内直接挂载与原生风格一致的 **设置 → 外观（Settings → Appearance）** 控制卡片，以及底部状态栏的 **「棱镜」** 快捷弹窗，支持实时调节主题、背景特效、桌宠活动模式、性能档位与一键**视觉待机**。
- **零自启「随 Orca 启停」架构**
  - 仅通过纯 Node.js 二进制解析器修改本地 Orca 快捷方式（`.lnk`，经 `conhost.exe --headless` 静默启动），实现打开 Orca 时同步启动伴侣守护进程、关闭 Orca 后自动退出。**不写开机自启注册表、不留常驻后台服务、不改动宿主二进制文件，卸载时按字节精确还原快捷方式。**
- **离线全桌宠动作与触发器检视台**
  - 一键生成单文件离线 HTML 检视工作台，可在深色与浅色主题下逐一预览 5 只桌宠的全部动画姿态、12 大模型徽记与各类状态触发效果：
    ```bash
    node scripts/build-all-mascots-inspector-html.mjs
    ```
    生成结果输出至 `output/all-mascots-poses-and-triggers.html`，双击即可在浏览器离线打开。

---

## 五物种像素桌宠生态与实时触发机制

### 桌宠阵容与默认 Agent 映射

| 物种 | 显示名称 | 默认对应 Agent / 场景 | 核心特色 |
| :--- | :--- | :--- | :--- |
| **Cat** | 紫猫 | Antigravity (`antigravity` / `agy`) | 经典 32px 像素精灵，拥有伸懒腰、追光点、舔毛理毛等猫系微动作 |
| **Dragon** | 白龙 | Codex (`codex`) | 龙焰特效、规划蓝图与沉稳底座承托，适配编码与编排任务 |
| **Clawd** | Clawd | Claude (`claude` / `claude-agent-teams` / `openclaude`) | 专属搬运（`carry`）动作与高频代码编写演出 |
| **Whale** | 鲸鱼 | Orca / 通用会话 (`dsh` 及兜底) | 喷水柱标志动作，稳重的通用会话与底座伙伴 |
| **Pi** | Pi 蜂鸟 | Pi / OMP (`pi` / `omp`) | 原生 32×32 双姿态重构：空中开放振翅悬停、落地收翅双脚稳站，共 **64 种动画姿态** |

### 实时会话状态与模型微晶徽记

- **全周期会话触发**：自动感知活跃 AI 会话的各个阶段——**生成入场、专注工作、深度思考、读写与工具执行、等待用户输入/审批、任务完成庆祝星芒、已阅巡游、静卧休整、归位与优雅退场**——并即时映射到对应桌宠动作与情绪符号。
- **12 大主流模型家族悬浮微晶（+ 通用兜底微晶）**：为每只桌宠在体外伴随悬浮微晶与落沙粒子尾迹，不改动桌宠本体像素；自动识别 **Gemini、Claude、OpenAI / GPT、DeepSeek、Qwen、Kimi、GLM / Zhipu、MiniMax、Grok / xAI、Llama / Meta、Mistral、Doubao / Seed**，未命中时使用确定性通用微晶兜底。
- **物理交互、社交编排与工作流牵引**：
  - **隐私脱敏漫画气泡**：基于 Canvas2D 零 DOM 节点绘制（支持对话、思考、提醒、开心 4 种样式），渲染前自动脱敏 API Key、Token、凭据、私有 URL 与邮箱等敏感信息。
  - **拖拽抛投、四层「叠叠乐」与零瞬移通行**：支持鼠标拖拽与弹性抛投，最多可堆叠 **4 层叠叠乐**；窄道错身采用**零瞬移物理通行**（微弧越过、死角礼貌让行转身、自主跳跃落稳叠层）。
  - **10 种互补式同伴互动**：涵盖同属协作队列的击掌欢呼、茶歇分享、并肩共读、理毛小憩、集结致意、暖心聊天、挥手鼓励，以及陌生同伴相遇时的礼貌点头、好奇张望与惊喜打招呼。
  - **双分支三线悬浮牵引**：鼠标悬停在 Worker/子会话桌宠上时，同步绘制清晰牵引连线——一条链路关联「Worker 桌宠 → 父级桌宠 → 侧边栏父级会话/Bot」，另一条直接指向「Worker 自身会话行与顶部标签页」，复杂多智能体协作关系一目了然。
  - **多形态展示配置**：支持 **4 种舞台形态**（`ecosystem` 全界面自由活动、`corner-dock` 角落停靠、`wide-rail` 底部宽轨、`collapsed` 收起托盘）、**2 种像素渲染风格**（`faithful32` 高保真 32px / `original16` 经典 16px）以及 **4 种出场阵容**（`all5` 全员 5 只 / `quad` 四宠 / `duo` 双宠 / `pi` 蜂鸟独舞）。

---

## 环境要求

- **操作系统**：Windows 10 / 11
- **Node.js**：`>= 20.0.0`（零第三方运行时与开发依赖，仅使用 Node.js 内置模块）
- **宿主应用**：Orca Desktop（`v1.4.x`）

---

## 快速开始

### 1. 预览与安装（默认零自启随 Orca 启停）

```bash
# 1）安全预演：检查本机 Orca 快捷方式，不修改任何 .lnk 文件或运行中进程
node cli/install.mjs --dry-run

# 2）正式安装（默认采用 --with-orca 零自启模式、obsidian-dark 主题、ecosystem 全界面舞台、all5 阵容）
node cli/install.mjs
```

- **默认模式（`--with-orca`）**：通过纯 Node.js 修改本机 Orca `.lnk` 快捷方式指向随附的 `cli/launch-orca.mjs`（经 `conhost.exe --headless` 静默拉起）。此后通过快捷方式启动 Orca 时，伴侣守护进程自动随行启动；Orca 关闭后，守护进程立即自动退出，不留任何后台常驻进程。
- **可选模式（`--args-only`）**：如果只需为快捷方式附加 `--remote-debugging-port=0` 而不经由伴侣启动器拉起，可使用 `node cli/install.mjs --args-only`。
- 若安装时 Orca 已经在可连接的本地调试端口上运行，安装器会直接热注入当前窗口，无需重启。

### 2. 实时命令行切换（无需重启 Orca，即时生效）

```bash
# 切换光学主题（支持 auto / obsidian-dark / crystal-light / warm-dark / alabaster-light）
node cli/toggle.mjs --theme auto
node cli/toggle.mjs --theme crystal-light
node cli/toggle.mjs --theme warm-dark
node cli/toggle.mjs --theme alabaster-light

# 切换桌宠活动舞台（支持 ecosystem / corner-dock / wide-rail / collapsed）
node cli/toggle.mjs --dock ecosystem
node cli/toggle.mjs --dock corner-dock
node cli/toggle.mjs --dock wide-rail
node cli/toggle.mjs --dock collapsed

# 切换出场阵容、像素风格、性能档位与背景氛围强度（0-100）
node cli/toggle.mjs --lineup all5 --render-mode faithful32
node cli/toggle.mjs --perf eco
node cli/toggle.mjs --ambient 75

# 单独显示或隐藏桌宠
node cli/toggle.mjs --hide-mascots
node cli/toggle.mjs --show-mascots

# 手动触发视觉波纹与情绪演出
node cli/toggle.mjs --tide
node cli/toggle.mjs --liftoff
node cli/toggle.mjs --mood working
```

### 3. 查看状态与生成离线桌宠检视台

```bash
# 只读检查当前配置、快捷方式模式、守护进程 PID 与活跃窗口注入状态（支持 --json）
node cli/status.mjs

# 生成离线全桌宠动作与触发器 HTML 工作台（输出至 output/all-mascots-poses-and-triggers.html）
node scripts/build-all-mascots-inspector-html.mjs
```

> 以上常用命令也可通过 `package.json` 脚本调用：`npm run install:companion`、`npm run toggle -- --theme auto`、`npm run status`、`npm run uninstall:companion`。

---

## Orca 原生集成控制中心

安装启用后，绝大多数日常开关无需再回到命令行，可直接在 Orca 界面中完成：

- **设置 → 外观（`Settings → Appearance`）控制卡片**
  - 自动嵌入外观设置页顶部区域（切换至其他设置分页时自动卸载，不污染无关页面）。
  - 提供**总开关（开启 / 视觉待机）**、**5 组光学主题色卡**、**流动代码波场**与**地平线棱镜极光**独立开关、**背景氛围强度（0%–100%）滑块**、**显示桌宠**、**活动模式**（全界面自由活动 / 角落停靠 / 收起托盘）、**性能档位**（均衡流畅 / 省电轻量 / 高画质）以及**显示桌宠名牌**开关。
- **底部状态栏「棱镜」快捷弹窗**
  - 位于 Orca 底部状态栏右侧，不抢占输入焦点。
  - 点击即可展开轻量悬浮面板，一键切换总开关（视觉待机）、5 套光学主题、流动代码、桌宠显隐、活动模式与性能档位；改动自动持久化到本地 `.companion-config.json`。

---

## 视觉待机与彻底无残留卸载

| 维度 | 视觉待机（Visual Standby） | 彻底无残留卸载（Complete Uninstall） |
| :--- | :--- | :--- |
| **触发方式** | 在 `设置 → 外观` 或底部状态栏「棱镜」面板关闭总开关，或执行 `node cli/toggle.mjs --disable` | 执行 `node cli/uninstall.mjs`（可先用 `--dry-run` 预演） |
| **视觉与性能开销** | 立即销毁 WebGL2 / `OffscreenCanvas` Worker、背景极光、玻璃样式与桌宠画布，视觉开销降至 **0 FPS** | 立即向所有已打开的 Orca 主窗口执行完整清理，彻底移除全部视觉层、桌宠与注入样式 |
| **设置卡片与状态栏开关** | **保留轻量开关入口**，随时可一键重新开启（或执行 `node cli/toggle.mjs --enable`），无需重启 | **彻底卸载**设置卡片与状态栏「棱镜」入口，界面 100% 恢复为原生 Orca |
| **守护进程与快捷方式** | 守护进程维持待机状态，不改动 `.lnk` 快捷方式 | 通过 PID 锁向守护进程发送 `SIGTERM` 干净退出，清理锁文件，并依据 `.patched-shortcuts.json` **按字节精确还原**全部 `.lnk` 快捷方式 |
| **适用场景** | 临时专注写作、屏幕共享、录屏或希望零显卡负载，稍后还要一键恢复 | 不再需要本伴侣，要求零文件残留、零配置干扰地完全回滚 |

```bash
# 随时进入 / 退出视觉待机（0 FPS）
node cli/toggle.mjs --disable
node cli/toggle.mjs --enable

# 彻底无残留卸载（先预演，再执行）
node cli/uninstall.mjs --dry-run
node cli/uninstall.mjs
```

---

## 隐私、安全与完全可逆保障

- **零宿主程序与数据库篡改**：绝不读写或修改 `Orca.exe`、`app.asar`、`app.asar.unpacked`、`profile-state.db` 或任何 `*.sqlite` 数据库文件。
- **零第三方依赖**：`package.json` 的 `dependencies` 与 `devDependencies` 均为 `0`，所有核心逻辑与自动化测试全部基于 Node.js 内置能力构建。
- **严格回环 CDP 白名单**：仅通过 Orca 本地 `DevToolsActivePort` 连接 `127.0.0.1` 回环地址，代码层硬限制仅允许调用 `Page.*`、`Runtime.*` 与 `Target.*` 三个协议域，显式阻断 `Network.*`、`Fetch.*`、`Debugger.*`、`Storage.*` 与 `Cookies.*`。
- **严格目标过滤与 DOM 安全边界**：仅附着 Orca 主渲染窗口（`out/renderer/index.html`），严格排除 `popout.html`、`devtools://`、插件 iframe、webview 及一切远程页面；运行时**零 `innerHTML` 写入**（全部通过 `createElement`、`textContent`、`replaceChildren` 与 Shadow DOM 构造），且绝不覆写 `--orca-security-*` 安全样式变量。
- **零隐藏 Shell 危险原语**：采用纯 Node.js 实现的 MS-SHLLINK `.lnk` 二进制读写器（`src/platform/orca-lnk.cjs`）并配合 `.patched-shortcuts.json` 实现按字节精确回滚——全程零 PowerShell、零 WMI、零 `WScript.Shell`、零 `taskkill`。
- **隐私脱敏气泡**：桌宠漫画气泡在展示会话思考或活动摘要前，自动脱敏 API 密钥、访问令牌、认证凭据、私有链接与电子邮箱。

---

## 自动化验证

运行完整的自动化门禁测试套件（共 **131 项测试**，覆盖安全隔离边界、上游资产 SHA-256 一致性、完全可逆性、性能健康度、地形与零瞬移通行物理、四层叠叠乐与拖拽抛投、脱敏漫画气泡、原生设置控制中心、零自启启动器、三线工作流牵引拓扑、Orca `v1.4.287`/`v1.4.294` 双版本兼容与双主题悬停浮层对比度校验）：

```bash
npm run test:gates
```

其他只读诊断与视觉基准校验脚本：

```bash
# 只读探测本机 Orca DOM 选择器兼容性
npm run probe:compat

# 无头浏览器 HiDPI 视觉渲染与帧率基准验证
npm run verify:visual

# 隔离环境下的 Orca Desktop 生态联合验证
npm run verify:ecosystem
```

---

## 目录结构

- `cli/` — 面向用户的命令行入口（`install.mjs`、`launch-orca.mjs`、`toggle.mjs`、`status.mjs`、`uninstall.mjs`）
- `src/cdp/` — 仅限 `127.0.0.1` 回环且带协议白名单的 CDP 客户端（`orca-cdp.cjs`）
- `src/compat/` — 具备容错回退能力的 Orca DOM 选择器注册表（`orca-selectors.cjs`）
- `src/config/` — 伴侣配置原子持久化与参数清洗校验（`companion-config.cjs`）
- `src/daemon/` — 带单实例 PID 锁与 `--exit-with-orca` 生命周期的守护进程（`orca-companion-daemon.mjs`）
- `src/platform/` — 纯 Node.js Windows `.lnk` 快捷方式二进制读写与按字节还原模块（`orca-lnk.cjs`）
- `src/runtime/` — 注入组装器与渲染端核心模块（`orca-bg-host.js`、`orca-glass.css`、`ripple-worker.js`、`orca-model-insignia.js`、`orca-terrain-physics.js`、`orca-lifecycle-fsm.js`、`orca-behavior-director.js`、`orca-comic-bubbles.js`、`orca-orca-bridge.js`、`orca-ecosystem-stage.js`、`orca-mascot-dock.js`、`orca-settings-ui.js`、`orca-companion-bundle.cjs`）
- `src/utils/` — 拒绝符号链接的原子安全文件读写工具（`fs-safe.cjs`）
- `vendor/` — 上游 WebGL2 流动代码引擎与高保真像素桌宠骨骼资源（`ripple-core.js`、`dual-mascot-rig.js`、`faithful-32px-originals.js`、`pi-hummingbird-rig.js`）
- `scripts/` — 离线全桌宠 HTML 检视台构建脚本、兼容性探测与视觉验证工具
- `test/gates/` — 完整的 131 项自动化验证测试套件

---

## 开源协议与致谢

- 本项目采用 **GNU General Public License v3.0 or later（`GPL-3.0-or-later`）** 开源协议，详见 [LICENSE](LICENSE)。
- 致谢上游项目 **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)**，本伴侣在其 WebGL2 流动代码核心、光学主题体系与高保真像素桌宠资源基础上构建并适配 Orca Desktop。
