<div align="center">

# ✦ Obsidian Prism — Orca Desktop Companion

**零侵入、完全可逆的 Orca Desktop 原生高清 WebGL2 视觉主题与五物种像素桌宠自治生态伴侣（Windows）。**

<p>
  <a href="package.json"><img src="https://img.shields.io/badge/版本-v1.1.1-7c6cf6?style=flat-square" alt="版本 v1.1.1" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/协议-GPL--3.0--or--later-3b82f6?style=flat-square" alt="开源协议 GPL-3.0-or-later" /></a>
  <img src="https://img.shields.io/badge/Orca_Desktop-v1.4.287_%E2%80%93_v1.4.324-10b981?style=flat-square" alt="兼容 Orca Desktop v1.4.287 至 v1.4.324" />
  <img src="https://img.shields.io/badge/平台-Windows_10_%2F_11-0ea5e9?style=flat-square" alt="支持 Windows 10 和 11" />
  <img src="https://img.shields.io/badge/架构-零改宿主_%C2%B7_零开机自启-f59e0b?style=flat-square" alt="零改宿主与零开机自启" />
</p>

<p>
  <a href="README.md">English</a> &nbsp;|&nbsp; <strong>简体中文</strong>
</p>

<p>
  <a href="#深浅色光学主题">光学主题</a> &nbsp;·&nbsp;
  <a href="#五物种像素桌宠生态">桌宠生态</a> &nbsp;·&nbsp;
  <a href="#原生集成控制中心">原生控制</a> &nbsp;·&nbsp;
  <a href="#快速开始">快速开始</a> &nbsp;·&nbsp;
  <a href="#隐私安全与完全可逆保障">隐私与安全</a>
</p>

<br />

<img src="docs/media/hero-demo.gif" alt="Obsidian Prism 在 Orca Desktop 中的 WebGL2 流动代码波场、地平线极光与实时像素桌宠演示" width="100%" />

<sub><em>实机运行效果：通透黑曜玻璃背后缓慢涌动的 HiDPI WebGL2 流动代码与地平线棱镜极光，搭配实时响应 AI 会话状态的 32px 像素桌宠、悬浮模型微晶、脱敏漫画气泡与空地双姿态 Pi 蜂鸟振翅巡航。</em></sub>

</div>

---

## 核心亮点

- **原生高清 WebGL2 流动代码场与地平线棱镜极光** — 由独立 `OffscreenCanvas` Worker（`src/runtime/ripple-worker.js`，支持自动回退主线程）渲染流动字符波场与柔和折射极光，**零 `backdrop-filter` 显卡性能税**。
- **4 套光学主题 + 跟随系统（Auto）** — 内置 `obsidian-dark`、`crystal-light`、`warm-dark`、`alabaster-light` 与 `auto`，兼顾深浅双色高对比度可读性，完整适配 Orca `v1.4.287 – v1.4.324`（含 `@pierre/highlights` 双模式语法高亮适配、按需懒加载与 xterm 延迟样式抗覆盖、`[data-frame-tinted]` 着色边框与窗口材质卡片通透、分屏 `[data-flush-edges]` 顶边清理、折叠侧栏与 `[data-shell-card-page]` / `[data-main-settings]` 工作区卡片、可自定义侧栏分区、Bot 文件夹、置顶 Bot（`[data-bot-pins-header]`）与侧栏 Threads 吸顶浮层、新版 `[data-agent-launch-card]`、统一嵌套式输入框托盘栈、用户气泡内嵌表格与代码块隔离、发送态 Bot 提及徽章（`--chat-mention-foreground/surface`）与紧凑问答输入框表面变量、全窗格只读 Claude 子智能体视图（`[data-native-chat-subagent-sheet]`）实色遮蔽、智能体接管浏览器标签紫色内发光（`[data-agent-driving]`）、分组设置页与底部固定 `Orca Account` 行及独立 `Stats & Usage` 项、Muse Code / Claude Opus 5.6 / DSH 元组与 `[1m]` 窗口后缀模型 ID、漫游桌宠独立窗口目标隔离、跨窗口拖拽高亮、圆角胶囊标签页、自动隐藏侧栏、浮动工作区、统一浏览器导入、新版工作区清理与多仓多窗口视图）。
- **自适应零浪费性能调度** — 提供 `balanced` / `eco` / `quality` 三档性能模式，支持滚轮滚动瞬时冻结、打字输入法让步、窗口失焦或最小化自动 **0 FPS** 休眠及隐藏释放显存。
- **五物种像素桌宠自治生态舞台** — 与 Orca 活跃 AI 会话实时联动，内置 **12 大主流模型家族微晶徽记**、微晶落沙尾迹、隐私脱敏漫画气泡、四层拖拽抛投叠叠乐、零瞬移错身通行、10 种同伴社交互动与双分支三线悬浮牵引。
- **原生控制体验与零自启随行架构** — 直接融入 Orca **设置 → 外观** 与底部状态栏（`△ 棱镜`），仅经由纯 Node.js `.lnk` 快捷方式启动器（`conhost.exe --headless`）随 Orca 自动启停，卸载按字节精确回滚。

---

<a id="深浅色光学主题"></a>
## 深浅色光学主题

精准打通宿主不透明遮罩为单层通透玻璃表面，同时完整守护浮层对比度、文字锐度与 Orca 全部原生安全标识（绝不覆写 `--orca-security-*`）。

<table>
  <thead>
    <tr>
      <th width="50%">黑曜深色（<code>obsidian-dark</code>）</th>
      <th width="50%">晶莹浅色（<code>crystal-light</code>）</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><img src="docs/media/theme-dark.png" alt="Orca Desktop v1.4.294 黑曜深色主题实机效果：流动代码、通透面板、悬浮信息卡与三线牵引" width="100%" /></td>
      <td><img src="docs/media/theme-light.png" alt="Orca Desktop v1.4.294 晶莹浅色主题实机效果：通透浅色磨砂玻璃、清晰浮层对比度与三线牵引" width="100%" /></td>
    </tr>
    <tr>
      <td><sub>深邃黑曜通透玻璃、地平线棱镜极光、圆角胶囊标签、悬浮检视卡与双分支三线 Worker 牵引。</sub></td>
      <td><sub>清透日间晶莹玻璃、高对比度浮层与气泡文字，在浅色界面下同样保持像素桌宠清晰锐利。</sub></td>
    </tr>
  </tbody>
</table>

> 同步内置 **暖炭深色**（`warm-dark`）、**象牙浅色**（`alabaster-light`）与 **跟随系统**（`auto`，自动随 Orca 深浅模式切换）。

---

<a id="五物种像素桌宠生态"></a>
## 五物种像素桌宠自治生态

全部 5 只桌宠均直接渲染自仓库原汁原味的 **32×32 高保真像素骨骼**（`vendor/faithful-32px-originals.js` 与 `vendor/pi-hummingbird-rig.js`），自动按当前 Orca Agent 角色出场：

<div align="center">
<table>
  <thead>
    <tr>
      <th align="center" width="20%">小紫猫 Cat</th>
      <th align="center" width="20%">小白龙 Dragon</th>
      <th align="center" width="20%">小螃蟹 Clawd</th>
      <th align="center" width="20%">蜂鸟 Pi</th>
      <th align="center" width="20%">蓝鲸 Whale</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><img src="docs/media/mascot-cat.gif" alt="小紫猫 Cat 32px 像素桌宠书写与欢庆动画" width="128" height="128" /></td>
      <td align="center"><img src="docs/media/mascot-dragon.gif" alt="小白龙 Dragon 32px 像素桌宠龙息喷火动画" width="128" height="128" /></td>
      <td align="center"><img src="docs/media/mascot-clawd.gif" alt="小螃蟹 Clawd 32px 像素桌宠横走搬运与火箭加速动画" width="128" height="128" /></td>
      <td align="center"><img src="docs/media/mascot-pi.gif" alt="蜂鸟 Pi 空地双姿态振翅悬停与双脚站立动画" width="128" height="128" /></td>
      <td align="center"><img src="docs/media/mascot-whale.gif" alt="蓝鲸 Whale 32px 像素桌宠鲸跃喷泉动画" width="128" height="128" /></td>
    </tr>
    <tr>
      <td align="center"><strong>Antigravity / Gemini</strong><br /><sub><code>antigravity</code> · <code>agy</code> · <code>gemini</code></sub></td>
      <td align="center"><strong>Codex</strong><br /><sub><code>codex</code></sub></td>
      <td align="center"><strong>Claude</strong><br /><sub><code>claude</code> · <code>openclaude</code></sub></td>
      <td align="center"><strong>Pi / OMP</strong><br /><sub><code>pi</code> · <code>omp</code></sub></td>
      <td align="center"><strong>Orca / DeepSeek</strong><br /><sub><code>deepseek</code> · <code>dsh</code> · <code>dsb</code> · 兜底</sub></td>
    </tr>
    <tr>
      <td align="center"><sub>灵动攀墙猫系精灵，擅长挥笔编写、拱背猫伸展、追激光红点与轻盈跨跳</sub></td>
      <td align="center"><sub>招牌 <code>dragonFlame</code> 龙息喷火、蓝图规划与沉稳叠叠乐底座承托</sub></td>
      <td align="center"><sub>专属 <code>carry</code> 举物横走、高频编码演出与强力火箭冲刺</sub></td>
      <td align="center"><sub>定制 <strong>64 姿态空地双骨骼</strong>：空中高频振翅悬停，落地收翅双脚稳站</sub></td>
      <td align="center"><sub>招牌 <code>whaleSpout</code> 鲸跃喷泉，稳重的终端与通用会话伙伴</sub></td>
    </tr>
  </tbody>
</table>
</div>

### 实机物理交互、错身通行与同伴社交演出

<div align="center">
  <img src="docs/media/ecosystem-interactions.gif" alt="四只像素桌宠在 Orca 输入框平台同台茶歇互动、礼貌借过、微弧跨跳与蜂鸟展翅起飞演示" width="92%" />
  <br />
  <sub><em>输入框平台上的多智能体自治日常：Pi 蜂鸟轻盈落脚与小白龙、小紫猫、小螃蟹同台茶歇互动（甜甜圈、热咖啡、音符与爱心），随后展开礼貌零瞬移错身、微弧跨跳与微晶落沙尾迹，Pi 顺滑振翅离台升空。</em></sub>
</div>

<br />

- **全周期会话触发**：实时感知活跃 AI 会话的每个阶段——生成入场、会话内中途切换智能体、单 Bot 模型/思考力度变更、专注编码、深度思考、读写与工具执行、等待审批/提问、任务完成星芒与荧光棒欢呼、已阅巡游、静卧休整、归位与优雅退场。
- **12 大主流模型家族悬浮微晶（+ 通用兜底）**：在桌宠体外伴随悬浮微晶与专属落沙粒子尾迹，不改动本体像素——自动识别 **Gemini、Claude、OpenAI / GPT、DeepSeek、Qwen、Kimi、GLM / Zhipu、MiniMax、Grok / xAI、Llama / Meta、Mistral 与 Doubao / Seed**。
- **拖拽抛投、四层「叠叠乐」与零瞬移通行**：支持鼠标拖拽与弹性抛投，最多可堆叠 **4 层叠叠乐**；窄道相遇采用零瞬移物理通行（微弧跨跳、死角礼貌让行转身与自主落稳叠层）。
- **10 种互补同伴互动与隐私脱敏气泡**：同属协作队列会触发击掌欢呼、咖啡甜甜圈茶歇、并肩共读、贴贴理毛、摇旗集结、暖心聊天与挥手助威；陌生同伴相遇则礼貌点头与好奇张望。Canvas2D 像素漫画气泡在绘制前自动脱敏 API Key、Token、密码凭据、私有链接与邮箱。
- **双分支三线 Worker 悬浮牵引**：鼠标悬停在 Worker / 子会话桌宠上时，同步连线标出「Worker 桌宠 → 父级桌宠 → 侧边栏父级会话/Bot」与「Worker 自身会话行及顶部标签页」，单击直达对应会话。
- **灵活展示配置与离线检视工作台**：支持 **4 种舞台形态**（`ecosystem` / `corner-dock` / `wide-rail` / `collapsed`）、**2 种像素渲染风格**（`faithful32` / `original16`）与 **4 种阵容**（`all5` / `quad` / `duo` / `pi`）；亦可一键生成单文件离线 HTML 动作与触发器检视台：
  ```bash
  node scripts/build-all-mascots-inspector-html.mjs
  ```

---

<a id="原生集成控制中心"></a>
## 原生集成控制中心

安装完成后，所有日常开关均直接融入 Orca 界面，无需再频繁切回命令行：

<table>
  <thead>
    <tr>
      <th width="50%">设置 → 外观控制卡片</th>
      <th width="50%">底部状态栏快捷弹窗（<code>△ 棱镜</code>）</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><img src="docs/media/settings-appearance.png" alt="原生融入 Orca 设置外观页的 Obsidian Prism 控制卡片" width="100%" /></td>
      <td><img src="docs/media/statusbar-popover.png" alt="Orca 底部状态栏棱镜按钮与悬浮快捷控制面板" width="100%" /></td>
    </tr>
    <tr>
      <td><sub>自动嵌入 <strong>设置 → 外观</strong> 顶部区域（切换其他设置页自动卸载），提供总开关、5 组光学主题色卡、流动代码与极光开关、氛围强度滑块（0–100%）、活动模式、性能档位与桌宠名牌开关。</sub></td>
      <td><sub>不抢占焦点的状态栏快捷触发按钮，一键切换主题、显隐桌宠、调整舞台模式与性能档位，或进入 <strong>视觉待机</strong>；所有改动自动持久化至 <code>.companion-config.json</code>。</sub></td>
    </tr>
  </tbody>
</table>

### 视觉待机 vs. 彻底无残留卸载

| 维度 | 视觉待机（`--disable`） | 彻底无残留卸载（`uninstall.mjs`） |
| :--- | :--- | :--- |
| **触发方式** | 在 **设置 → 外观** / 状态栏「棱镜」面板关闭总开关，或执行 `node cli/toggle.mjs --disable` | `npm run uninstall:companion` 或 `node cli/uninstall.mjs`（可先用 `--dry-run` 预演） |
| **视觉与显卡开销** | 立即销毁 WebGL2 Worker、极光、玻璃样式与桌宠舞台（降至 **0 FPS**） | 立即清理全部已打开 Orca 窗口的所有视觉层、桌宠与注入样式 |
| **界面控制入口** | 保留轻量设置卡片与状态栏开关，随时一键恢复，无需重启 | 彻底卸载设置卡片与状态栏「棱镜」入口，100% 恢复原生 Orca |
| **守护进程与快捷方式** | 守护进程维持待机，不改动 `.lnk` 快捷方式 | 通过 PID 锁向守护进程发送 `SIGTERM` 退出，清理锁文件并**按字节精确还原** `.lnk` |
| **适用场景** | 录屏、屏幕共享或临时需要零显卡负载，稍后一键恢复 | 不再使用本伴侣，要求零文件残留与零快捷方式改动 |

---

<a id="快速开始"></a>
## 快速开始

### 环境要求

- **操作系统**：Windows 10 / 11
- **Node.js**：`>= 20.0.0`（**零**第三方运行时与开发依赖）
- **宿主应用**：Orca Desktop（`v1.4.287 – v1.4.324`）

### 30 秒快速上手

```bash
# 1. 克隆仓库
git clone https://github.com/RprPayador/obsidian-prism-orca-companion.git
cd obsidian-prism-orca-companion

# 2. 安全预演（检查本机 Orca 快捷方式，不修改任何文件）
node cli/install.mjs --dry-run

# 3. 正式安装（默认 --with-orca 零自启模式、obsidian-dark 主题、ecosystem 全界面舞台）
npm run install:companion
```

之后像平常一样从桌面或开始菜单启动 Orca 即可——伴侣守护进程会经由 `conhost.exe --headless` 静默随行启动，并在关闭 Orca 后自动退出。若安装时 Orca 已开启本地调试端口，安装器会直接热注入当前窗口，无需重启。

> 若仅需在快捷方式附加 `--remote-debugging-port=0` 而不经由伴侣启动器，可传入 `node cli/install.mjs --args-only`。

### 命令行实时切换（即时生效，无需重启 Orca）

```bash
# 只读检查当前配置、快捷方式模式、守护进程 PID 与窗口注入状态（支持 --json）
npm run status

# 实时切换光学主题或背景模式（code 代码波场 | lotus-pond 荷塘水波）
npm run toggle -- --theme crystal-light
npm run toggle -- --theme auto
npm run toggle -- --bg-style lotus-pond

# 切换舞台模式、阵容、性能档位与背景氛围强度（0-100）
npm run toggle -- --dock corner-dock
npm run toggle -- --lineup all5 --render-mode faithful32 --perf eco --ambient 75

# 单独隐藏桌宠，或进入 / 退出 0 FPS 视觉待机
npm run toggle -- --hide-mascots
npm run toggle -- --disable
npm run toggle -- --enable

# 彻底无残留卸载（先预演，再执行）
node cli/uninstall.mjs --dry-run
npm run uninstall:companion
```

---

<a id="隐私安全与完全可逆保障"></a>
## 隐私、安全与完全可逆保障

- **零宿主程序与数据库篡改**：绝不读写或修改 `Orca.exe`、`app.asar`、`app.asar.unpacked`、`profile-state.db` 或任何 `*.sqlite` 文件。
- **严格回环与协议白名单**：仅通过 Orca 本地 `DevToolsActivePort` 连接 `127.0.0.1`，代码层硬限制仅放行 `Page.*`、`Runtime.*`、`Target.*`，显式阻断 `Network.*`、`Fetch.*`、`Debugger.*`、`Storage.*` 与 `Cookies.*`。零遥测，零外网通信。
- **严格目标过滤与 DOM 安全边界**：仅附着 Orca 主渲染窗口（`out/renderer/index.html`，排除弹窗、开发者工具、webview、插件 iframe 与远程页面）；运行时**零 `innerHTML` 写入**（纯 `createElement` / `textContent` / Shadow DOM），绝不覆写 `--orca-security-*`。
- **零隐藏 Shell 原语的按字节回滚**：采用纯 Node.js Windows `.lnk` 二进制读写器（`src/platform/orca-lnk.cjs`）并配合 `.patched-shortcuts.json` 按字节精确还原——全程零 PowerShell、零 WMI、零 `WScript.Shell`、零 `taskkill`。
- **敏感信息自动脱敏**：漫画思考气泡与悬浮检视卡在渲染前自动脱敏 API 密钥、访问令牌、密码凭据、私有链接与电子邮箱。

---

## 自动化验证与目录结构

运行完整自动化测试套件（基于 Node 内置 `node:test`，共 **203 项测试**，覆盖安全隔离边界、上游资产 SHA-256 一致性、完全可逆性、性能健康度、荷塘水波独立线程 WebGL2 渲染、滚轮与打字零停帧流畅度、通透聊天正文质感、浅色主题跨宿主适配、地形与零瞬移通行物理、四层叠叠乐、气泡脱敏、原生控制中心、零自启启停、三线 Worker 牵引与 Orca `v1.4.287–v1.4.324` 兼容）：

```bash
npm run test:gates
```

<details>
<summary><strong>目录结构与诊断脚本</strong></summary>

```text
cli/            面向用户的命令行工具（install、launch-orca、toggle、status、uninstall）
src/cdp/        仅限 127.0.0.1 回环且带协议白名单的 CDP 客户端（orca-cdp.cjs）
src/compat/     具备容错回退能力的 Orca DOM 选择器注册表（orca-selectors.cjs）
src/config/     伴侣配置原子持久化与参数清洗校验
src/daemon/     单实例 PID 锁守护进程（--exit-with-orca 随宿主启停）
src/platform/   纯 Node.js Windows .lnk 快捷方式二进制读写与按字节还原
src/runtime/    WebGL2 流动代码宿主、通透玻璃样式、模型微晶、地形物理、
                生命周期状态机、行为编排、脱敏漫画气泡、桌宠舞台与原生设置 UI
src/utils/      拒绝符号链接的安全原子文件读写工具
vendor/         上游 WebGL2 流动代码引擎与高保真 32px 像素桌宠骨骼资源
scripts/        离线桌宠检视台构建脚本、兼容性探测与视觉验证工具
test/gates/     完整的 203 项自动化验证测试套件
docs/media/     动态演示 GIF、五物种像素桌宠动图与深浅主题 / 原生 UI 实机截图
```

其他只读诊断与视觉基准命令：

```bash
npm run probe:compat       # 只读探测本机 Orca DOM 选择器兼容性
npm run verify:visual      # 无头浏览器 HiDPI 渲染与帧率基准验证
npm run verify:ecosystem   # 隔离环境下的 Orca Desktop 生态联合验证
```

</details>

---

## 开源协议与致谢

- 本项目采用 **GNU General Public License v3.0 or later（`GPL-3.0-or-later`）** 开源协议，详见 [LICENSE](LICENSE)。
- 致谢上游项目 **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)**，本伴侣在其 WebGL2 流动代码核心、光学主题基础与高保真像素桌宠骨骼之上构建并适配 Orca Desktop。
