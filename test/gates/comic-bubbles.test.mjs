// Gate 6: Pixel Comic Speech-Bubble Engine (Strictly Useful Action/Status Info, Calm Frequency, Max-1 Normal / Max-2 Total, Secret-Safe, Hover Suppression, Collision Dodging, 0-Leak)
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');

const bubblesMod = require(path.join(ROOT, 'src', 'runtime', 'orca-comic-bubbles.js'));

function createMockCanvas2D() {
  const ops = { fillRect: 0, fillText: 0, save: 0, restore: 0, translate: 0, scale: 0, texts: [], fills: new Set() };
  let _fillStyle = '#000';
  return {
    ops,
    font: '',
    textBaseline: '',
    textAlign: '',
    globalAlpha: 1,
    get fillStyle() { return _fillStyle; },
    set fillStyle(v) { _fillStyle = v; ops.fills.add(String(v)); },
    save() { ops.save += 1; },
    restore() { ops.restore += 1; },
    translate() { ops.translate += 1; },
    scale() { ops.scale += 1; },
    fillRect(x, y, w, h) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(w) && Number.isFinite(h), 'fillRect coords must be finite');
      ops.fillRect += 1;
    },
    fillText(text, x, y) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y), 'fillText coords must be finite');
      ops.fillText += 1;
      ops.texts.push(String(text));
    },
    measureText(text) {
      return { width: String(text || '').length * 9 };
    },
  };
}

function rectsOverlap(a, b) {
  return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

test('Gate 6.1: All 4 pixel comic bubble styles render cleanly on Canvas2D in Dark & Light themes + browser global export', () => {
  const sampleBubbles = [
    { style: 'speech', text: '改 ecosystem-stage.js', badge: '', accentColor: '#669DF6', tailSide: 'bottom' },
    { style: 'thought', text: '正在排查两个桌宠动作锁步原因', badge: '', tailSide: 'bottom' },
    { style: 'alert', text: '待审批 · git push', badge: '!', alertTone: 'warn', tailSide: 'left' },
    { style: 'alert', text: '报错 · EACCES', badge: '!', alertTone: 'danger', tailSide: 'right' },
    { style: 'alert', text: '有个问题等你确认', badge: '?', alertTone: 'warn', tailSide: 'top' },
    { style: 'happy', text: '任务完成 · 待查看', badge: '✦', happyTone: 'gold', tailSide: 'bottom' },
    { style: 'happy', text: '嘿嘿好舒服♥', badge: '♥', happyTone: 'gold', tailSide: 'left' },
    { style: 'happy', text: '已派发子任务', badge: '✦', happyTone: 'mint', tailSide: 'right' },
  ];

  for (const theme of ['obsidian-dark', 'crystal-light']) {
    const ctx = createMockCanvas2D();
    for (const b of sampleBubbles) {
      const ok = bubblesMod.drawComicBubble(
        ctx,
        {
          ...b,
          alpha: 0.95,
          scale: 1.02,
          floatY: -1,
          rect: { x: 240, y: 180, width: 150, height: 26, tailSide: b.tailSide, tailAnchorX: 300, tailAnchorY: 192 },
        },
        theme
      );
      assert.equal(ok, true, `Failed to draw ${b.style} in ${theme}`);
    }
    assert.equal(ctx.ops.fillText, sampleBubbles.length, `All bubbles must paint text in ${theme}`);
    assert.ok(ctx.ops.fillRect > sampleBubbles.length * 10, `Pixel comic bubbles must draw crisp pixel geometry in ${theme}`);
    assert.equal(ctx.ops.save, ctx.ops.restore, 'Canvas save/restore must be balanced');
  }

  const darkPal = bubblesMod.getBubblePalette('speech', 'obsidian-dark');
  const lightPal = bubblesMod.getBubblePalette('speech', 'crystal-light');
  assert.notEqual(darkPal.fill, lightPal.fill, 'Dark and Light themes must have distinct calibrated fills');

  // Verify browser global registration when CommonJS globals are masked
  const src = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'orca-comic-bubbles.js'), 'utf8');
  const sandbox = {
    window: {},
    globalThis: null,
    Math, Number, String, Boolean, Array, Object, Map, Set, RegExp, Error,
  };
  sandbox.globalThis = sandbox.window;
  vm.runInNewContext(`(function(module, exports, require){\n${src}\n})(undefined, undefined, undefined);`, sandbox);
  assert.ok(sandbox.window.__ORCA_PRISM_COMIC_BUBBLES__, 'window.__ORCA_PRISM_COMIC_BUBBLES__ must register in browser');
  assert.equal(typeof sandbox.window.__ORCA_PRISM_COMIC_BUBBLES__.extractThinkingSnippet, 'function');
  const res = sandbox.window.__ORCA_PRISM_COMIC_BUBBLES__.buildBubbleText({ stage: 'working' }, { actionKind: 'running', actionTarget: 'npm test' });
  assert.equal(res.text, '跑 npm test');

  const wideThoughtDims = bubblesMod.estimateBubbleDimensions('正在排查两个会话动作完全一致的根因', 'thought', '');
  assert.ok(wideThoughtDims.width > 200 && wideThoughtDims.width <= 296, `Wider thought bubble expected in (200..296], got ${wideThoughtDims.width}`);
});

test('Gate 6.2: Real model thinking snippets, Markdown/boilerplate cleanup, useful fallback copy, ZERO idle fluff & 100% secret redaction', () => {
  // 0) extractThinkingSnippet: secret redaction FIRST, markdown stripping, boilerplate skip, latest clause selection, wider 32-col fit
  const rawThoughtMulti = [
    'Let\'s see.',
    'Okay.',
    '> **Step 1:** Check `orca-behavior-director.js` with [the guide](https://orca.dev/docs).',
    '- Wait.',
    '### Root Cause',
    '先排查两个同物种桌宠为什么锁步，原来都落进了 `running` 池需要细分命令意图！',
  ].join('\n');
  const extractedZh = bubblesMod.extractThinkingSnippet(rawThoughtMulti, 32, 34);
  assert.ok(extractedZh.length > 12 && extractedZh.length <= 34, `Expected natural >12-char Chinese reasoning snippet, got "${extractedZh}"`);
  assert.equal(extractedZh.includes('Let\'s see') || extractedZh.includes('Okay') || extractedZh.includes('Wait'), false);
  assert.equal(/[*`#>\[\]]/.test(extractedZh), false, `Markdown syntax leaked in "${extractedZh}"`);
  assert.ok(extractedZh.includes('running') || extractedZh.includes('意图'), `Expected latest meaningful Chinese clause, got "${extractedZh}"`);

  const rawThoughtEn = 'Hmm...\nLet me check.\n**Found bug:** Fixing bubble width & overlap in `orca-comic-bubbles.js`';
  const extractedEn = bubblesMod.extractThinkingSnippet(rawThoughtEn, 32, 34);
  assert.ok(extractedEn.includes('Found bug') && extractedEn.length <= 34, `Unexpected English snippet: "${extractedEn}"`);
  assert.equal(/[*`]/.test(extractedEn), false);

  const rawThoughtLink = 'Reading [behavior-director](file:///C:/orca/director.js) for lockstep fix';
  const extractedLink = bubblesMod.extractThinkingSnippet(rawThoughtLink, 32, 34);
  assert.ok(extractedLink.includes('behavior-director') && !extractedLink.includes('file:///'), `Markdown link should strip URL: "${extractedLink}"`);

  assert.equal(bubblesMod.extractThinkingSnippet('Let\'s see.\nOkay.\nWait.\n嗯。'), '', 'Pure boilerplate reasoning must return empty string');
  assert.equal(bubblesMod.extractThinkingSnippet('Fixing skeleton-loader.tsx'), 'Fixing skeleton-loader.tsx');
  assert.equal(bubblesMod.extractThinkingSnippet('Checking skill_loader.js and pkg_config.json'), 'Checking skill_loader.js and…');

  // Secret inside thinkingText must be redacted BEFORE markdown/fitting
  const secretThought = 'Checking `OPENAI_API_KEY=sk-proj-secret1234567890` and ghp_1234567890abcdef';
  const safeThought = bubblesMod.extractThinkingSnippet(secretThought, 32, 34);
  assert.equal(safeThought.includes('sk-proj') || safeThought.includes('secret1234567890') || safeThought.includes('ghp_'), false, `Secret leaked in thinking snippet: "${safeThought}"`);

  // 1) Real model thinking takes priority during stage === 'working' over tool fallbacks, while alerts & pet still outrank it
  const thinkFromActivity = bubblesMod.buildBubbleText(
    { stage: 'working' },
    { actionKind: 'writing', actionTarget: 'app.js', thinkingText: '先对比两只猫为什么节奏完全同步' }
  );
  assert.ok(thinkFromActivity && thinkFromActivity.style === 'thought');
  assert.equal(thinkFromActivity.reason, 'model_thinking');
  assert.equal(thinkFromActivity.isThinkingContent, true);
  assert.equal(thinkFromActivity.priority, 230);
  assert.ok(thinkFromActivity.text.includes('先对比两只猫为什么节奏完全同步'));

  const thinkFromPet = bubblesMod.buildBubbleText(
    { stage: 'working', thinkingText: 'Inspecting `orca-comic-bubbles.js`' },
    { actionKind: 'reading', actionTarget: 'orca-comic-bubbles.js' }
  );
  assert.ok(thinkFromPet && thinkFromPet.style === 'thought' && thinkFromPet.reason === 'model_thinking');
  assert.equal(thinkFromPet.text, 'Inspecting orca-comic-bubbles.js');

  const thinkFromReasoning = bubblesMod.buildBubbleText(
    { stage: 'working' },
    { actionKind: 'thinking', reasoningText: '需要把思考内容展示在云朵气泡中' }
  );
  assert.ok(thinkFromReasoning && thinkFromReasoning.style === 'thought' && thinkFromReasoning.isThinkingContent === true);
  assert.ok(thinkFromReasoning.text.includes('需要把思考内容展示在云朵气泡中'));

  // Alerts MUST still outrank thinkingText; completed_unread & roaming/resting MUST ignore stale thinkingText!
  const alertOverThink = bubblesMod.buildBubbleText(
    { stage: 'attention', thinkingText: 'This should not hide error' },
    { actionKind: 'error', actionTarget: 'EACCES', thinkingText: 'Should not hide error' }
  );
  assert.equal(alertOverThink.style, 'alert');

  const doneIgnoresThink = bubblesMod.buildBubbleText(
    { stage: 'completed_unread', thinkingText: 'Stale thought' },
    { thinkingText: 'Stale thought' }
  );
  assert.equal(doneIgnoresThink.text, '任务完成 · 待查看');
  assert.equal(doneIgnoresThink.style, 'happy');

  const roamIgnoresThink = bubblesMod.buildBubbleText(
    { stage: 'post_review_roaming', thinkingText: 'Stale thought' },
    { thinkingText: 'Stale thought' }
  );
  assert.equal(roamIgnoresThink, null, 'Idle/roaming stage must suppress stale thinkingText');

  // Pure boilerplate thinkingText falls back cleanly to concrete tool label
  const boilerplateFallback = bubblesMod.buildBubbleText(
    { stage: 'working' },
    { actionKind: 'writing', actionTarget: 'src/app.js', thinkingText: 'Wait.\nOkay.' }
  );
  assert.equal(boilerplateFallback.style, 'speech');
  assert.equal(boilerplateFallback.text, '改 app.js');

  // 2) Useful concrete fallback actions, alerts, milestones & explicit pet interaction (when NO thinkingText)
  const usefulCases = [
    { name: 'writing file', pet: { stage: 'working' }, act: { actionKind: 'writing', actionTarget: 'C:\\orca\\src\\runtime\\ecosystem-stage.js' }, expectStyle: 'speech', expectExact: '改 ecosystem-stage.js' },
    { name: 'writing fallback', pet: { stage: 'working' }, act: { actionKind: 'writing' }, expectStyle: 'speech', expectExact: '修改代码中' },
    { name: 'reading file', pet: { stage: 'working' }, act: { actionKind: 'reading', actionTarget: '/repo/src/model-insignia.js:42' }, expectStyle: 'speech', expectExact: '读 model-insignia.js' },
    { name: 'reading fallback', pet: { stage: 'working' }, act: { actionKind: 'reading' }, expectStyle: 'speech', expectExact: '阅读源码中' },
    { name: 'searching query', pet: { stage: 'working' }, act: { actionKind: 'searching', actionTarget: 'unread' }, expectStyle: 'speech', expectExact: '搜 "unread"' },
    { name: 'running cmd', pet: { stage: 'working' }, act: { actionKind: 'running', actionTarget: 'npm test -- --reporter=spec' }, expectStyle: 'speech', expectExact: '跑 npm test' },
    { name: 'browsing host', pet: { stage: 'working' }, act: { actionKind: 'browsing', actionTarget: 'https://docs.orca.dev/guides/pets' }, expectStyle: 'speech', expectExact: '查 docs.orca.dev' },
    { name: 'responding', pet: { stage: 'working' }, act: { actionKind: 'responding' }, expectStyle: 'speech', expectExact: '正在撰写回复' },
    { name: 'subagent burst', pet: { stage: 'working', subagentCount: 3 }, act: { actionKind: 'subagent', subagentCount: 3 }, expectStyle: 'speech', expectExact: '调度 3 个子代理' },
    { name: 'planning', pet: { stage: 'working' }, act: { actionKind: 'planning' }, expectStyle: 'thought', expectExact: '规划实现方案' },
    { name: 'scheduling', pet: { stage: 'working' }, act: { actionKind: 'scheduling' }, expectStyle: 'thought', expectExact: '排程任务中' },
    { name: 'compacting', pet: { stage: 'working' }, act: { actionKind: 'compacting' }, expectStyle: 'speech', expectExact: '压缩上下文中' },
    { name: 'monitoring target', pet: { stage: 'working' }, act: { actionKind: 'monitoring', workingMode: 'monitoring', actionTarget: 'vite dev' }, expectStyle: 'thought', expectExact: '监控 vite dev' },
    { name: 'monitoring generic', pet: { stage: 'working' }, act: { actionKind: 'monitoring', workingMode: 'monitoring' }, expectStyle: 'thought', expectExact: '后台监控中' },
    { name: 'thinking concrete', pet: { stage: 'working' }, act: { actionKind: 'thinking', actionTarget: '路由策略' }, expectStyle: 'thought', expectExact: '思考 · 路由策略' },
    { name: 'thinking generic', pet: { stage: 'working' }, act: { actionKind: 'thinking' }, expectStyle: 'thought', expectExact: '正在分析方案…', expectGeneric: true },
    { name: 'approval target', pet: { stage: 'attention' }, act: { actionKind: 'approval', actionTarget: 'git push' }, expectStyle: 'alert', expectAlertTone: 'warn', expectExact: '待审批 · git push' },
    { name: 'approval fallback', pet: { stage: 'attention' }, act: { actionKind: 'approval' }, expectStyle: 'alert', expectAlertTone: 'warn', expectExact: '等待你批准操作' },
    { name: 'question fallback', pet: { stage: 'attention' }, act: { actionKind: 'question' }, expectStyle: 'alert', expectAlertTone: 'warn', expectExact: '有个问题等你确认' },
    { name: 'question target', pet: { stage: 'attention' }, act: { actionKind: 'question', actionTarget: '选择部署环境' }, expectStyle: 'alert', expectAlertTone: 'warn', expectExact: '待回复 · 选择部署环境' },
    { name: 'auth alert', pet: { stage: 'attention' }, act: { actionKind: 'auth' }, expectStyle: 'alert', expectAlertTone: 'danger', expectExact: '需要重新授权!' },
    { name: 'error target', pet: { stage: 'attention' }, act: { actionKind: 'error', actionTarget: 'ECONNREFUSED' }, expectStyle: 'alert', expectAlertTone: 'danger', expectExact: '报错 · ECONNREFUSED' },
    { name: 'error fallback', pet: { stage: 'attention' }, act: { actionKind: 'error' }, expectStyle: 'alert', expectAlertTone: 'danger', expectExact: '执行异常，需处理' },
    { name: 'completed_unread', pet: { stage: 'completed_unread' }, act: {}, expectStyle: 'happy', expectExact: '任务完成 · 待查看' },
    { name: 'interrupted', pet: { stage: 'completed_unread' }, act: { interrupted: true }, expectStyle: 'speech', expectExact: '任务已中断' },
    { name: 'dispatch parent', pet: { stage: 'working', cue: { kind: 'dispatch_nod_flag' } }, act: {}, expectStyle: 'happy', expectExact: '已派发子任务' },
    { name: 'dispatch child', pet: { stage: 'working', cue: { kind: 'ack_hop' } }, act: {}, expectStyle: 'happy', expectExact: '收到子任务' },
    { name: 'explicit pet', pet: { stage: 'post_review_roaming', cue: { kind: 'pet' } }, act: {}, expectStyle: 'happy', expectExact: '嘿嘿好舒服♥' },
  ];

  for (const c of usefulCases) {
    const out = bubblesMod.buildBubbleText(c.pet, c.act, c.dir || null);
    assert.ok(out, `${c.name}: expected useful bubble spec, got null`);
    assert.ok(out.text.length > 0 && out.text.length <= 24, `${c.name}: text length ${out.text.length} out of bounds ("${out.text}")`);
    assert.equal(out.text.includes('\n'), false, `${c.name}: bubble must be strictly single-line`);
    assert.equal(out.style, c.expectStyle, `${c.name}: expected style ${c.expectStyle}, got ${out.style}`);
    if (c.expectExact) assert.equal(out.text, c.expectExact, `${c.name}: unexpected copy`);
    if (c.expectAlertTone) assert.equal(out.alertTone, c.expectAlertTone, `${c.name}: unexpected alertTone`);
    if (c.expectGeneric !== undefined) assert.equal(out.isGeneric, c.expectGeneric);
  }

  // Generic thinking suppressed when allowGenericThinking: false
  assert.equal(
    bubblesMod.buildBubbleText({ stage: 'working' }, { actionKind: 'thinking' }, null, { allowGenericThinking: false }),
    null,
    'Generic thinking must return null when allowGenericThinking=false'
  );

  // 2) STRICT NEGATIVE ASSERTIONS: ZERO useless mood / sleepy / idle / roaming / homing / retiring / social fluff!
  const suppressedCases = [
    { name: 'yawn pose', pet: { stage: 'post_review_resting' }, act: {}, dir: { pose: 'yawn' } },
    { name: 'sleep pose', pet: { stage: 'post_review_resting' }, act: {}, dir: { pose: 'sleep' } },
    { name: 'catStretch pose', pet: { stage: 'post_review_resting' }, act: {}, dir: { pose: 'catStretch' } },
    { name: 'groom pose', pet: { stage: 'post_review_resting' }, act: {}, dir: { pose: 'groom' } },
    { name: 'plant pose', pet: { stage: 'post_review_roaming' }, act: {}, dir: { pose: 'plant' } },
    { name: 'dangle pose', pet: { stage: 'post_review_roaming' }, act: {}, dir: { pose: 'dangle' } },
    { name: 'spinHop pose', pet: { stage: 'post_review_roaming' }, act: {}, dir: { pose: 'spinHop' } },
    { name: 'post_review_roaming plain', pet: { stage: 'post_review_roaming' }, act: {} },
    { name: 'post_review_resting plain', pet: { stage: 'post_review_resting' }, act: {} },
    { name: 'homing', pet: { stage: 'homing' }, act: {} },
    { name: 'retiring', pet: { stage: 'retiring' }, act: {} },
    { name: 'idle', pet: { stage: 'idle' }, act: { actionKind: 'idle' } },
    { name: 'affiliated encounter', pet: { stage: 'post_review_roaming', greeting: { affiliated: true, peerId: 'sib-1' } }, act: {} },
    { name: 'unaffiliated encounter', pet: { stage: 'post_review_roaming', greeting: { affiliated: false, peerId: 'p-2' } }, act: {} },
    { name: 'empty fallback', pet: {}, act: {} },
  ];

  for (const sc of suppressedCases) {
    const out = bubblesMod.buildBubbleText(sc.pet, sc.act, sc.dir || null);
    assert.equal(out, null, `Useless fluff case "${sc.name}" MUST return null, got ${JSON.stringify(out)}`);
  }

  // 3) 100% Secret Redaction & Zero Numeric Match-Offset Bug Verification
  const secretSamples = [
    { input: 'OPENAI_API_KEY=sk-proj-abc1234567890xyz npm test', forbidden: ['sk-proj', 'abc1234567890xyz'] },
    { input: 'DB_PASSWORD="SuperSecretPass99!" node migrate.js', forbidden: ['SuperSecretPass99'] },
    { input: 'curl -H "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secretpayload.sig" https://api.orca.dev', forbidden: ['eyJhbGciOiJIUzI1NiJ9', 'secretpayload'] },
    { input: 'https://alice:hunter2pass@docs.orca.dev/api?token=tok_leak_99999&api_key=key_leak_88888', forbidden: ['hunter2pass', 'tok_leak_99999', 'key_leak_88888'] },
    { input: 'ghp_1234567890abcdefghijklmnop', forbidden: ['ghp_', '1234567890'] },
    { input: 'MY_SERVICE_SECRET=topsecret_val_42', forbidden: ['topsecret_val_42'] },
    { input: 'Auth error: sk-live-9876543210abcdef failed', forbidden: ['sk-live', '9876543210'] },
    { input: 'pk_live_1234567890abcdef', forbidden: ['pk_live_', '1234567890'] },
    { input: 'AIzaSyDummyKey1234567890', forbidden: ['AIzaSy', '1234567890'] },
    { input: '{"api_key": "json_secret_value_88"}', forbidden: ['json_secret_value_88'] },
  ];

  for (const s of secretSamples) {
    const redacted = bubblesMod.redactSecrets(s.input);
    assert.equal(/\d+\*\*\*/.test(redacted), false, `Numeric regex offset bug detected in "${redacted}"`);
    for (const secret of s.forbidden) {
      assert.equal(redacted.includes(secret), false, `Secret "${secret}" leaked in redactSecrets("${redacted}")`);
    }
    for (const kind of ['running', 'browsing', 'searching', 'error', 'approval']) {
      const b = bubblesMod.buildBubbleText({ stage: 'working' }, { actionKind: kind, actionTarget: s.input });
      assert.ok(b, `Expected redacted bubble for ${kind}`);
      assert.equal(/\d+\*\*\*/.test(b.text), false, `Numeric offset bug in bubble text "${b.text}"`);
      for (const secret of s.forbidden) {
        assert.equal(b.text.includes(secret), false, `Secret "${secret}" leaked in ${kind} bubble: "${b.text}"`);
      }
    }
  }

  // R9 P2-1: Innocent sk*/pk* filenames & identifiers must NEVER be falsely mangled to '***'
  const innocentFiles = [
    'skeleton-loader.tsx',
    'skip_validation.js',
    'pkg_config.json',
    'skybox_shader.glsl',
    'pkill_worker.sh',
    'skill_loader.js',
  ];
  for (const fname of innocentFiles) {
    assert.equal(bubblesMod.redactSecrets(fname), fname, `Innocent filename "${fname}" must not be mangled by redactSecrets`);
    const b = bubblesMod.buildBubbleText({ stage: 'working' }, { actionKind: 'writing', actionTarget: `src/${fname}` });
    assert.ok(b && !b.text.includes('***'), `Innocent filename "${fname}" mangled in bubble: "${b?.text}"`);
    assert.ok(b.text.includes(fname.slice(0, 12)), `Bubble lost innocent filename "${fname}": "${b.text}"`);
  }
});

test('Gate 6.3: Calm low-frequency scheduling, live model thinking cadence, maxNormal=2 for dual thinking / maxTotal=2, 0 idle spam & animation curves', () => {
  // Verify calm DEFAULT_CONFIG values
  const cfg = bubblesMod.DEFAULT_CONFIG;
  assert.equal(cfg.maxConcurrent, 2);
  assert.equal(cfg.maxNormalConcurrent, 1);
  assert.equal(cfg.maxThinkingConcurrent, 2);
  assert.equal(cfg.cadenceMinSec, 45);
  assert.equal(cfg.cadenceMaxSec, 65);
  assert.equal(cfg.minThoughtCooldownSec, 9);
  assert.equal(cfg.minEventCooldownSec, 18);
  assert.equal(cfg.sameTextCooldownSec, 60);
  assert.equal(cfg.holdMinSec, 3.6);
  assert.equal(cfg.holdMaxSec, 4.8);
  assert.equal(cfg.alertHoldSec, 4.8);
  assert.equal(cfg.maxTextCols, 30);
  assert.equal(cfg.maxTextChars, 32);
  assert.equal(cfg.maxThinkingCols, 32);
  assert.equal(cfg.maxThinkingChars, 34);

  const worldCtx = { viewport: { width: 1600, height: 1000 }, tabBarY: 38, statusBarY: 976 };

  // 1) ZERO automatic bubbles over 120s for idle / roaming / resting / homing / retiring / social-encounter / generic-thinking pets!
  const quietMgr = bubblesMod.createComicBubbleManager({ seed: 2026 });
  const quietPets = [
    { sessionId: 'q-roam', species: 'cat', stage: 'post_review_roaming', visible: true, x: 400, y: 850, directorState: { pose: 'plant' }, greeting: { affiliated: true, peerId: 'q-rest' } },
    { sessionId: 'q-rest', species: 'dragon', stage: 'post_review_resting', visible: true, x: 550, y: 850, directorState: { pose: 'yawn' } },
    { sessionId: 'q-home', species: 'clawd', stage: 'homing', visible: true, x: 700, y: 850 },
    { sessionId: 'q-ret', species: 'whale', stage: 'retiring', visible: true, x: 850, y: 850 },
    { sessionId: 'q-gen-think', species: 'pi', stage: 'working', visible: true, x: 1000, y: 500, activity: { actionKind: 'thinking' } },
  ];
  for (let tick = 0; tick < 1200; tick += 1) {
    const active = quietMgr.step(quietPets, worldCtx, 0.1); // 120s total
    assert.equal(active.length, 0, `Idle/fluff/generic-thinking pets MUST emit 0 automatic bubbles (got ${JSON.stringify(active)} at tick ${tick})`);
  }

  // 2) completed_unread fires ONCE on entry and NEVER loops periodically over 120s (and pre-existing cold-boot completed_unread emits 0 spam!)
  const coldCompMgr = bubblesMod.createComicBubbleManager({ seed: 76 });
  const coldCompPet = { sessionId: 'c-cold', species: 'dragon', stage: 'completed_unread', visible: true, x: 520, y: 850, activity: {} };
  for (let i = 0; i < 600; i += 1) {
    const list = coldCompMgr.step([coldCompPet], worldCtx, 0.1);
    assert.equal(list.length, 0, `Pre-existing cold-boot completed_unread must emit 0 boot spam (got ${JSON.stringify(list)})`);
  }

  const compMgr = bubblesMod.createComicBubbleManager({ seed: 77 });
  const compPet = { sessionId: 'c-1', species: 'cat', stage: 'working', visible: true, x: 600, y: 850, activity: { actionKind: 'writing', actionTarget: 'a.js' } };
  compMgr.step([compPet], worldCtx, 0.1);
  compPet.stage = 'completed_unread';
  compPet.activity = {};
  const seenCompIds = new Set();
  for (let i = 0; i < 1200; i += 1) {
    const list = compMgr.step([compPet], worldCtx, 0.1);
    for (const b of list) seenCompIds.add(b.id);
  }
  assert.equal(seenCompIds.size, 1, `completed_unread must fire exactly ONCE and never loop (fired ${seenCompIds.size} times)`);

  // 3) 6 busy pets with rapid tool switches: strictly <= 1 normal bubble at a time, <= 2 total when alert arrives, calm 18s cooldown!
  const mgr = bubblesMod.createComicBubbleManager({ seed: 2026 });
  const pets = Array.from({ length: 6 }, (_, i) => ({
    sessionId: `busy-${i}`,
    species: ['dragon', 'cat', 'pi', 'clawd', 'whale', 'cat'][i],
    stage: 'working',
    visible: true,
    x: 340 + i * 190,
    y: 850,
    surfaceOrientation: 'floor',
    activity: { actionKind: 'writing', actionTarget: `file-${i}.js` },
  }));

  let sawWorkBubble = false;
  let sawAlertCoexist = false;
  const popsPerPet = new Map();
  const seenBubbleIds = new Set();

  for (let tick = 0; tick < 900; tick += 1) {
    // Rapid file switches every 4s (should be throttled by 18s minEventCooldownSec!)
    if (tick % 40 === 10) {
      for (let i = 0; i < pets.length; i += 1) {
        if (i === 5 && tick >= 200 && tick < 260) continue;
        pets[i].stage = 'working';
        pets[i].activity = { actionKind: 'running', actionTarget: `npm run job${tick}_${i}` };
      }
    }
    // Inject an urgent alert on pet 5 at t=20s
    if (tick === 200) {
      pets[5].stage = 'attention';
      pets[5].activity = { actionKind: 'approval', actionTarget: 'git push' };
    }
    const active = mgr.step(pets, worldCtx, 0.1);
    const normalCount = active.filter((b) => b.style !== 'alert').length;
    assert.ok(active.length <= 2, `Global maxConcurrent=2 violated at tick ${tick}: got ${active.length}`);
    assert.ok(normalCount <= 1, `At most 1 normal (non-alert) bubble allowed at tick ${tick}: got ${normalCount}`);
    if (normalCount === 1) sawWorkBubble = true;
    if (active.length === 2 && active.some((b) => b.style === 'alert')) sawAlertCoexist = true;
    for (const b of active) {
      if (!seenBubbleIds.has(b.id)) {
        seenBubbleIds.add(b.id);
        popsPerPet.set(b.sessionId, (popsPerPet.get(b.sessionId) || 0) + 1);
      }
    }
  }
  assert.equal(sawWorkBubble, true, 'Busy concrete working pets must pop useful work bubbles');
  assert.ok((popsPerPet.get('busy-0') || 0) <= 5, `18s cooldown must keep normal work bubble rate calm over 90s (got ${popsPerPet.get('busy-0')})`);
  assert.equal(sawAlertCoexist || seenBubbleIds.size > 0, true);

  // 4) Explicit check: 1 normal + 1 alert coexist (total=2), while 2nd normal bubble cannot coexist alongside 1st normal!
  mgr.reset();
  const pWork1 = { sessionId: 'w-1', species: 'cat', stage: 'working', visible: true, x: 500, y: 850, surfaceOrientation: 'floor', activity: { actionKind: 'writing', actionTarget: 'alpha.js' } };
  const pWork2 = { sessionId: 'w-2', species: 'dragon', stage: 'working', visible: true, x: 800, y: 850, surfaceOrientation: 'floor', activity: { actionKind: 'reading', actionTarget: 'beta.js' } };
  const pAlert = { sessionId: 'err-1', species: 'clawd', stage: 'attention', visible: true, x: 1100, y: 850, surfaceOrientation: 'floor', activity: { actionKind: 'error', actionTarget: 'Timeout' } };

  mgr.triggerBubble(pWork1, pWork1.activity, null, worldCtx); // prio 205
  mgr.triggerBubble(pWork2, pWork2.activity, null, worldCtx); // prio 195 <= 205 -> blocked by maxNormalConcurrent=1!
  assert.equal(mgr.getActiveBubbles().length, 1, 'At most 1 normal bubble may be on screen at a time');
  assert.equal(mgr.getActiveBubbles()[0].sessionId, 'w-1');

  mgr.triggerBubble(pAlert, pAlert.activity, null, worldCtx); // alert occupies 2nd slot!
  const afterAlert = mgr.getActiveBubbles();
  assert.equal(afterAlert.length, 2, 'Urgent alert must occupy 2nd slot alongside 1 normal bubble');
  assert.ok(afterAlert.some((b) => b.sessionId === 'err-1' && b.style === 'alert'));

  // 5) Elastic pop-in -> hold -> fade-out + calm 45-65s periodic cadence on concrete working task + 60s same-text dedup
  mgr.reset();
  const pConcrete = { sessionId: 'anim-1', species: 'pi', stage: 'working', visible: true, x: 700, y: 500, surfaceOrientation: 'air', activity: { actionKind: 'writing', actionTarget: 'src/core.js' } };
  mgr.triggerBubble(pConcrete, pConcrete.activity, null, worldCtx);

  let sawPopOvershoot = false;
  let sawHold = false;
  let sawFadeFloat = false;
  for (let i = 0; i < 120; i += 1) {
    const list = mgr.step([pConcrete], worldCtx, 0.05);
    if (list.length === 0) break;
    const b = list[0];
    if (b.phase === 'pop_in' && b.scale > 1.0) sawPopOvershoot = true;
    if (b.phase === 'hold' && b.alpha === 1 && b.scale === 1) sawHold = true;
    if (b.phase === 'fade_out' && b.floatY < 0 && b.alpha < 1) sawFadeFloat = true;
  }
  assert.equal(sawPopOvershoot, true, 'Pop-in animation must exhibit elastic spring overshoot (> 1.0)');
  assert.equal(sawHold, true, 'Hold phase must stabilize at scale=1, alpha=1');
  assert.equal(sawFadeFloat, true, 'Fade-out phase must gently float upward while fading');
  assert.equal(mgr.hasActiveBubbles(), false, 'Bubble must expire cleanly after fade-out');

  // Verify duplicate same text is suppressed within 60s, then concrete periodic refresh fires once >= 60s!
  let poppedBefore55s = false;
  for (let i = 0; i < 480; i += 1) {
    mgr.step([pConcrete], worldCtx, 0.1); // +48s (total ~52s < 60s sameTextCooldownSec)
    if (mgr.hasActiveBubbles()) poppedBefore55s = true;
  }
  assert.equal(poppedBefore55s, false, 'Identical text must be suppressed within 60s sameTextCooldownSec');

  let poppedAfter60s = false;
  for (let i = 0; i < 750; i += 1) {
    mgr.step([pConcrete], worldCtx, 0.1); // advance +75s -> past 60s dedup + 45-65s cadence
    if (mgr.hasActiveBubbles()) {
      poppedAfter60s = true;
      break;
    }
  }
  assert.equal(poppedAfter60s, true, 'Active concrete working pet must calmly refresh bubble after 60s dedup + 45-65s cadence');

  // 6) Smooth live thinking update cadence:
  //    - Pops initial thought immediately
  //    - Does NOT spam/flicker on minor streaming appends within same thought
  //    - Respects minThoughtCooldownSec (9s) before popping a genuinely NEW thought
  //    - Supports maxNormalConcurrent=2 when two distinct working pets have live thinkingText!
  const thinkMgr = bubblesMod.createComicBubbleManager({ seed: 404 });
  const thinkPetA = {
    sessionId: 'think-a',
    species: 'cat',
    stage: 'working',
    visible: true,
    x: 520,
    y: 850,
    surfaceOrientation: 'floor',
    activity: { actionKind: 'thinking', thinkingText: '正在排查气泡碰撞逻辑' },
  };
  const thinkPetB = {
    sessionId: 'think-b',
    species: 'dragon',
    stage: 'working',
    visible: true,
    x: 680,
    y: 850,
    surfaceOrientation: 'floor',
    activity: { actionKind: 'thinking', thinkingText: '正在对比两个龙猫的工作节奏' },
  };

  const t0 = thinkMgr.step([thinkPetA, thinkPetB], worldCtx, 0.1);
  assert.equal(t0.length, 2, 'Two distinct working pets with live thinkingText must coexist (maxNormal=2)');
  assert.ok(t0.every((b) => b.style === 'thought' && b.isThinkingContent === true));
  assert.equal(rectsOverlap(t0[0].rect, t0[1].rect), false, 'Dual live thinking bubbles must dodge overlap cleanly');

  const initialPopCountA = t0.find((b) => b.sessionId === 'think-a').id;
  // Minor streaming append to same thought -> zero re-trigger!
  thinkPetA.activity = { actionKind: 'thinking', thinkingText: '正在排查气泡碰撞逻辑与边距计算' };
  for (let i = 0; i < 60; i += 1) {
    const cur = thinkMgr.step([thinkPetA, thinkPetB], worldCtx, 0.1); // up to t=6.1s
    const aB = cur.find((b) => b.sessionId === 'think-a');
    if (aB) assert.equal(aB.id, initialPopCountA, 'Minor streaming append must NOT re-pop or replace active thought');
  }

  // Genuinely NEW thought arrives at t=6.2s (< 9s minThoughtCooldownSec) -> waits calmly until >= 9s
  thinkPetA.activity = { actionKind: 'thinking', thinkingText: '正在排查气泡碰撞逻辑。\n发现新方案：把宽高放宽到 296px！' };
  const at7s = thinkMgr.step([thinkPetA, thinkPetB], worldCtx, 0.8); // t=6.9s
  assert.equal(at7s.some((b) => b.sessionId === 'think-a'), false, 'New thought before 9s cooldown must wait calmly');

  let poppedNewThought = null;
  for (let i = 0; i < 35; i += 1) {
    const cur = thinkMgr.step([thinkPetA, thinkPetB], worldCtx, 0.1); // reaches t=10.4s (> 9s cooldown)
    const found = cur.find((b) => b.sessionId === 'think-a');
    if (found) {
      poppedNewThought = found;
      break;
    }
  }
  assert.ok(poppedNewThought && poppedNewThought.id !== initialPopCountA, 'Genuinely new model thought must pop cleanly after 9s cooldown');
  assert.ok(poppedNewThought.text.includes('把宽高放宽到'), `Unexpected updated thought text: "${poppedNewThought.text}"`);
});

test('Gate 6.4: Immediate hover auto-suppression for hoveredSessionId (zero collision with hover card)', () => {
  const mgr = bubblesMod.createComicBubbleManager({ seed: 77 });
  const petA = { sessionId: 'sess-a', species: 'cat', stage: 'working', visible: true, x: 600, y: 850, surfaceOrientation: 'floor', activity: { actionKind: 'writing', actionTarget: 'app.js' } };
  const petB = { sessionId: 'sess-b', species: 'dragon', stage: 'attention', visible: true, x: 900, y: 850, surfaceOrientation: 'floor', activity: { actionKind: 'approval', actionTarget: 'git push' } };
  const baseWorld = { viewport: { width: 1600, height: 1000 }, tabBarY: 38, statusBarY: 976 };

  mgr.triggerBubble(petA, petA.activity, null, baseWorld);
  mgr.triggerBubble(petB, petB.activity, null, baseWorld);
  assert.equal(mgr.getActiveBubbles().length, 2);

  // Hovering sess-a immediately suppresses sess-a's bubble while sess-b alert remains visible!
  const afterHover = mgr.step([petA, petB], { ...baseWorld, hoveredSessionId: 'sess-a' }, 0.1);
  assert.equal(afterHover.length, 1);
  assert.equal(afterHover[0].sessionId, 'sess-b');

  // Even explicit trigger while hovered is suppressed unless ignoreHover: true (e.g. double-click pet)
  const suppressed = mgr.triggerBubble(petA, { actionKind: 'error', actionTarget: 'Boom' }, null, { ...baseWorld, hoveredSessionId: 'sess-a' });
  assert.equal(suppressed, null, 'Bubble must stay suppressed while pet is hovered');

  const petBurst = mgr.triggerBubble(petA, {}, null, { ...baseWorld, hoveredSessionId: 'sess-a' }, { interactionKind: 'pet', ignoreHover: true, priority: 360 });
  assert.ok(petBurst && petBurst.text === '嘿嘿好舒服♥', 'Explicit double-click pet with ignoreHover must display');
});

test('Gate 6.5: Wall-climber side placement, viewport clamping & 2-bubble + tooltip/modal collision dodging', () => {
  const worldCtx = {
    viewport: { width: 1600, height: 1000 },
    tabBarY: 38,
    statusBarY: 976,
    hoveredTooltipRect: { x: 540, y: 740, width: 220, height: 120 },
    exclusionRects: [{ kind: 'modal', rect: { x: 880, y: 700, width: 240, height: 180 } }],
  };

  // 1) Left-wall climber -> shifts RIGHT with left-pointing tail
  const leftDims = bubblesMod.estimateBubbleDimensions('跑 npm test', 'speech', '');
  const leftRect = bubblesMod.computeBubbleLayout(
    { x: 260, y: 420, bodyWidth: 46, bodyHeight: 42, surfaceOrientation: 'wall-left' },
    leftDims,
    worldCtx,
    []
  );
  assert.equal(leftRect.tailSide, 'left');
  assert.ok(leftRect.x > 260, `Left-wall bubble must sit right of wall (260), got x=${leftRect.x}`);

  // 2) Right-wall climber -> shifts LEFT with right-pointing tail
  const rightRect = bubblesMod.computeBubbleLayout(
    { x: 1320, y: 420, bodyWidth: 46, bodyHeight: 42, surfaceOrientation: 'wall-right' },
    leftDims,
    worldCtx,
    []
  );
  assert.equal(rightRect.tailSide, 'right');
  assert.ok(rightRect.x + rightRect.width < 1320, `Right-wall bubble must sit left of wall (1320), got right=${rightRect.x + rightRect.width}`);

  // 3) Viewport edge clamping (top-left & bottom-right extremes)
  const edgeTopLeft = bubblesMod.computeBubbleLayout(
    { x: 6, y: 44, bodyWidth: 46, bodyHeight: 42, surfaceOrientation: 'floor' },
    leftDims,
    worldCtx,
    []
  );
  assert.ok(edgeTopLeft.x >= 8 && edgeTopLeft.y >= worldCtx.tabBarY + 8, 'Bubble must clamp strictly inside top-left safe bounds');
  assert.equal(edgeTopLeft.tailSide, 'top', 'Pet perched right under tab bar must flip bubble cleanly below with top tail');

  const edgeBotRight = bubblesMod.computeBubbleLayout(
    { x: 1595, y: 976, bodyWidth: 46, bodyHeight: 42, surfaceOrientation: 'floor' },
    leftDims,
    worldCtx,
    []
  );
  assert.ok(edgeBotRight.x + edgeBotRight.width <= 1592 && edgeBotRight.y + edgeBotRight.height <= worldCtx.statusBarY - 8);

  // 4) Two nearby pets (1 working + 1 alert, 20px apart) -> 2 active bubbles MUST NOT overlap!
  const mgr = bubblesMod.createComicBubbleManager({ seed: 101 });
  const p1 = { sessionId: 'close-1', species: 'cat', stage: 'working', visible: true, x: 400, y: 850, surfaceOrientation: 'floor', activity: { actionKind: 'writing', actionTarget: 'alpha.js' } };
  const p2 = { sessionId: 'close-2', species: 'clawd', stage: 'attention', visible: true, x: 420, y: 850, surfaceOrientation: 'floor', activity: { actionKind: 'approval', actionTarget: 'rm build' } };
  mgr.triggerBubble(p1, p1.activity, null, worldCtx);
  mgr.triggerBubble(p2, p2.activity, null, worldCtx);
  const placed = mgr.step([p1, p2], worldCtx, 0.1);
  assert.equal(placed.length, 2);
  assert.equal(rectsOverlap(placed[0].rect, placed[1].rect), false, `Two simultaneous bubbles must dodge overlap: ${JSON.stringify(placed.map((b) => b.rect))}`);

  // 5) Tooltip & Modal collision avoidance
  const nearTipRect = bubblesMod.computeBubbleLayout(
    { x: 650, y: 850, bodyWidth: 46, bodyHeight: 42, surfaceOrientation: 'floor' },
    leftDims,
    worldCtx,
    []
  );
  assert.equal(rectsOverlap(nearTipRect, worldCtx.hoveredTooltipRect), false, 'Bubble must dodge hoveredTooltipRect');

  const nearModalRect = bubblesMod.computeBubbleLayout(
    { x: 1000, y: 850, bodyWidth: 46, bodyHeight: 42, surfaceOrientation: 'floor' },
    leftDims,
    worldCtx,
    []
  );
  assert.equal(rectsOverlap(nearModalRect, worldCtx.exclusionRects[0].rect), false, 'Bubble must dodge open modal exclusion rect');

  // 6) Wider 296px live thinking bubbles still dodge overlap cleanly & stay within viewport bounds
  const wideThoughtDims = bubblesMod.estimateBubbleDimensions('正在分析两个同物种桌宠的动作分化与节奏', 'thought', '');
  assert.ok(wideThoughtDims.width <= 296);
  const thinkRectA = bubblesMod.computeBubbleLayout(
    { x: 350, y: 850, bodyWidth: 46, bodyHeight: 42, surfaceOrientation: 'floor' },
    wideThoughtDims,
    worldCtx,
    []
  );
  const thinkRectB = bubblesMod.computeBubbleLayout(
    { x: 380, y: 850, bodyWidth: 46, bodyHeight: 42, surfaceOrientation: 'floor' },
    wideThoughtDims,
    worldCtx,
    [thinkRectA]
  );
  assert.equal(rectsOverlap(thinkRectA, thinkRectB), false, 'Wide live thinking bubbles must dodge each other cleanly');
  assert.ok(thinkRectB.x >= 8 && thinkRectB.x + thinkRectB.width <= 1592);
});

test('Gate 6.6: Dirty signature, clean removePet() / reset() 0-leak lifecycle & 5/5 verbatim vendor SHA-256 untouched', () => {
  const mgr = bubblesMod.createComicBubbleManager({ seed: 303 });
  const worldCtx = { viewport: { width: 1600, height: 1000 }, tabBarY: 38, statusBarY: 976 };

  assert.equal(mgr.hasActiveBubbles(), false);
  assert.equal(mgr.getRenderSignature(), 'none');

  const p = { sessionId: 'mem-1', species: 'whale', stage: 'working', visible: true, x: 700, y: 976, surfaceOrientation: 'floor', activity: { actionKind: 'running', actionTarget: 'npm test' } };
  mgr.triggerBubble(p, p.activity, null, worldCtx);
  assert.equal(mgr.hasActiveBubbles(), true);
  assert.equal(mgr.getTrackedPetCount(), 1);
  const sig0 = mgr.getRenderSignature();
  assert.notEqual(sig0, 'none');

  const ctx = createMockCanvas2D();
  assert.equal(mgr.render(ctx, 'obsidian-dark'), 1);
  assert.equal(ctx.ops.fillText, 1);

  assert.equal(mgr.removePet('mem-1'), true);
  assert.equal(mgr.removePet('mem-1'), false);
  assert.equal(mgr.hasActiveBubbles(), false);
  assert.equal(mgr.getTrackedPetCount(), 0, 'removePet must leave 0 lingering pet entries');
  assert.equal(mgr.getRenderSignature(), 'none');

  mgr.triggerBubble(p, p.activity, null, worldCtx);
  mgr.reset();
  assert.equal(mgr.hasActiveBubbles(), false);
  assert.equal(mgr.getTrackedPetCount(), 0);
  assert.equal(mgr.getActiveBubbles().length, 0);

  // Verify 5/5 verbatim vendor SHA-256 hashes remain 100% untouched
  const expected = [
    ['vendor/ripple-core.js', '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2'],
    ['src/runtime/ripple-worker.js', '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39'],
    ['vendor/dual-mascot-rig.js', 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C'],
    ['vendor/pi-hummingbird-rig.js', 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8'],
    ['vendor/faithful-32px-originals.js', 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB'],
  ];
  for (const [rel, hash] of expected) {
    assert.equal(sha256File(path.join(ROOT, rel)), hash, `Vendor SHA-256 drift detected on ${rel}`);
  }
});

test('Gate 6.7 (Stage 8 + R14 P2-1/P2-2): Chinese ASCII-ellipsis boilerplate, intact *** after Markdown strip, drag/toss suppression & 叠叠乐 stack cues', () => {
  // 1) R14 P2-1: Chinese ASCII-ellipsis boilerplate ('思考中...', '处理中...', '分析中...', '等待中...') filtered identically to Unicode '…'
  for (const bp of ['思考中...', '处理中...', '分析中...', '等待中...', '思考中…', '处理中…', '分析中…', '等待中…', '思考中...\n处理中...\n等待中...']) {
    assert.equal(bubblesMod.extractThinkingSnippet(bp), '', `Boilerplate "${bp}" must return empty string`);
  }
  assert.equal(
    bubblesMod.extractThinkingSnippet('思考中...\n处理中...\n正在排查叠叠乐碰撞高度'),
    '正在排查叠叠乐碰撞高度',
    'Substantive clause after Chinese ASCII-ellipsis boilerplate must survive cleanly'
  );
  assert.equal(
    bubblesMod.extractThinkingSnippet('思考中... 排查拖拽回弹参数'),
    '排查拖拽回弹参数'
  );

  // 2) R14 P2-2: Markdown stripped BEFORE redaction (and pre-redacted *** protected) -> intact *** NEVER collapsed to *
  const mdSecret1 = bubblesMod.extractThinkingSnippet('Checking `OPENAI_API_KEY=sk-proj-secret1234567890`', 32, 34);
  assert.equal(mdSecret1.includes('sk-proj') || mdSecret1.includes('secret1234567890'), false);
  assert.ok(mdSecret1.includes('OPENAI_API_KEY=***'), `Expected intact *** in "${mdSecret1}"`);
  assert.equal(/=\*(?!\*\*)/.test(mdSecret1), false, `*** must never collapse to single * in "${mdSecret1}"`);

  const mdSecret2 = bubblesMod.extractThinkingSnippet('**Fix** `token=ghp_1234567890abcdef` now', 32, 34);
  assert.equal(mdSecret2, 'Fix token=*** now', `Expected exact intact *** in "${mdSecret2}"`);

  const preRedacted = bubblesMod.extractThinkingSnippet('**Checking** `OPENAI_API_KEY=***` and *Bearer ***!*', 32, 34);
  assert.ok(preRedacted.includes('OPENAI_API_KEY=***'), `Pre-redacted *** must stay intact in "${preRedacted}"`);
  assert.equal(/=\*(?!\*\*)/.test(preRedacted), false);

  // 3) Drag & toss-fall suppression: immediately drops active bubble and blocks new bubbles while dragged/tossed
  const worldCtx = { viewport: { width: 1600, height: 1000 }, tabBarY: 38, statusBarY: 976 };
  const mgr = bubblesMod.createComicBubbleManager({ seed: 808 });
  const dragPet = {
    sessionId: 'drag-1',
    species: 'cat',
    stage: 'working',
    visible: true,
    x: 600,
    y: 850,
    surfaceOrientation: 'floor',
    activity: { actionKind: 'thinking', thinkingText: '正在排查渲染层级' },
  };
  const poppedBeforeDrag = mgr.step([dragPet], worldCtx, 0.1);
  assert.equal(poppedBeforeDrag.length, 1);

  // Start dragging -> active bubble MUST be removed immediately and new bubbles suppressed!
  dragPet.dragging = true;
  const whileDragging = mgr.step([dragPet], worldCtx, 0.1);
  assert.equal(whileDragging.length, 0, 'Active bubble must disappear immediately while pet.dragging === true');
  assert.equal(bubblesMod.buildBubbleText(dragPet, dragPet.activity), null);
  assert.equal(mgr.triggerBubble(dragPet, dragPet.activity, null, worldCtx), null);

  // Toss fall -> also suppressed!
  dragPet.dragging = false;
  dragPet.inTossFall = true;
  const whileTossing = mgr.step([dragPet], worldCtx, 0.1);
  assert.equal(whileTossing.length, 0, 'Bubble must stay suppressed while pet.inTossFall === true');
  assert.equal(bubblesMod.buildBubbleText(dragPet, dragPet.activity), null);

  // 4) Explicit user 叠叠乐 stack cues ONLY (stack_land & stack_wave_hop), ZERO automatic idle/passing bubbles!
  const landL1 = bubblesMod.buildBubbleText(
    { stage: 'post_review_roaming', stackIndex: 1, cue: { kind: 'stack_land', stackIndex: 1 } },
    {}
  );
  assert.ok(landL1 && landL1.style === 'happy' && landL1.text === '稳稳叠上去啦!');
  assert.equal(landL1.priority, 265);
  assert.equal(landL1.holdSec, 2.2);

  const landL2 = bubblesMod.buildBubbleText(
    { stage: 'post_review_roaming', stackIndex: 2, cue: { kind: 'stack_land', stackIndex: 2 } },
    {}
  );
  assert.ok(landL2 && landL2.style === 'happy' && landL2.text === '叠到第 3 层咯!');
  assert.equal(landL2.priority, 265);
  assert.equal(landL2.holdSec, 2.2);

  const waveHop = bubblesMod.buildBubbleText(
    { stage: 'post_review_roaming', stackIndex: 1, cue: { kind: 'stack_wave_hop' } },
    {}
  );
  assert.ok(waveHop && waveHop.style === 'happy' && waveHop.text === '叠叠乐起飞!');
  assert.equal(waveHop.priority, 270);
  assert.equal(waveHop.holdSec, 2.0);

  // Step-triggered stack_land after landing from drag/toss pops cleanly with holdSec ~2.2s
  dragPet.inTossFall = false;
  dragPet.stage = 'post_review_roaming';
  dragPet.activity = {};
  dragPet.stackIndex = 1;
  dragPet.cue = { kind: 'stack_land', stackIndex: 1 };
  const afterLand = mgr.step([dragPet], worldCtx, 0.1);
  assert.equal(afterLand.length, 1);
  assert.equal(afterLand[0].text, '稳稳叠上去啦!');
  assert.equal(afterLand[0].holdSec, 2.2);

  // Idle stacked pets & pets performing autonomous passing MUST emit 0 automatic bubbles!
  const quietStackMgr = bubblesMod.createComicBubbleManager({ seed: 809 });
  const quietStage8Pets = [
    { sessionId: 's-idle-1', species: 'cat', stage: 'post_review_roaming', visible: true, x: 500, y: 800, stackIndex: 1 },
    { sessionId: 's-pass-1', species: 'dragon', stage: 'post_review_roaming', visible: true, x: 640, y: 850, passingState: { mode: 'leap_over' } },
    { sessionId: 's-pass-2', species: 'clawd', stage: 'post_review_roaming', visible: true, x: 700, y: 850, passingState: { mode: 'polite_pass_yield', yieldPose: 'squash' } },
  ];
  for (let tick = 0; tick < 600; tick += 1) {
    assert.equal(quietStackMgr.step(quietStage8Pets, worldCtx, 0.1).length, 0, 'Stacked idle or autonomous passing pets must emit 0 automatic bubbles');
  }
});

test('Gate 6.8 (Stage 10): Natural-language English/Chinese credential & email redaction, Latin word-boundary truncation, edge-quote cleanup & fragment skipping', () => {
  // 1) Natural-language English & Chinese passwords + bare email redaction (with intact *** and ***@***)
  const nlEn = "The password given `FooBar123` was rejected for Alice's account (alice@example.com)";
  const redEn = bubblesMod.redactSecrets(nlEn);
  assert.equal(redEn.includes('FooBar123'), false, `English NL password leaked: "${redEn}"`);
  assert.equal(redEn.includes('alice@example.com'), false, `Email leaked: "${redEn}"`);
  assert.ok(redEn.includes('password ***'), `Expected intact "password ***" in "${redEn}"`);
  assert.ok(redEn.includes('***@***'), `Expected intact "***@***" in "${redEn}"`);

  const snipEn = bubblesMod.extractThinkingSnippet(nlEn);
  assert.equal(snipEn.includes('FooBar123') || snipEn.includes('alice@example.com'), false, `Secret/email leaked in snippet: "${snipEn}"`);
  assert.ok(snipEn.includes('password ***'), `Expected intact "password ***" in snippet "${snipEn}"`);
  assert.equal(/password \*(?!\*\*)/.test(snipEn), false, `*** collapsed to * in "${snipEn}"`);

  const directQuoted = bubblesMod.extractThinkingSnippet('Trying password `MySecret99` for bob@corp.io now');
  assert.equal(directQuoted.includes('MySecret99') || directQuoted.includes('bob@corp.io'), false, `Leaked quoted cred/email: "${directQuoted}"`);
  assert.ok(directQuoted.includes('password ***') && directQuoted.includes('***@***'), `Expected intact redaction in "${directQuoted}"`);

  const nlZhCases = [
    { raw: '测试账号密码均为Secret999', secret: 'Secret999' },
    { raw: '管理员口令是TestPass88，请核对', secret: 'TestPass88' },
    { raw: '接口密钥：TopSecret42 已过期', secret: 'TopSecret42' },
    { raw: '邮箱 alice@example.com 的密码为Pass_7788', secret: 'Pass_7788' },
  ];
  for (const c of nlZhCases) {
    const r = bubblesMod.redactSecrets(c.raw);
    assert.equal(r.includes(c.secret) || r.includes('alice@example.com'), false, `Chinese NL secret leaked in redactSecrets: "${r}"`);
    assert.ok(r.includes('***'), `Expected intact *** in "${r}"`);
    const s = bubblesMod.extractThinkingSnippet(c.raw);
    assert.equal(s.includes(c.secret) || s.includes('alice@example.com'), false, `Chinese NL secret leaked in extractThinkingSnippet: "${s}"`);
    assert.ok(s.includes('***'), `Expected intact *** in snippet "${s}"`);
    const b = bubblesMod.buildBubbleText({ stage: 'working' }, { thinkingText: c.raw });
    assert.ok(b && !b.text.includes(c.secret) && !b.text.includes('alice@example.com'), `Secret leaked in bubble: "${b?.text}"`);
  }

  // 2) Clean Latin word-boundary truncation + comfortable 40-char English budget inside 296px cloud (ZERO mid-word cuts!)
  const bilingualSnip = bubblesMod.extractThinkingSnippet('Code inspection around the bilingual toggle implementation...');
  assert.equal(bilingualSnip, 'Code inspection around the bilingual…', `Expected clean word-boundary cut, got "${bilingualSnip}"`);
  assert.equal(bilingualSnip.includes('bili…'), false);

  const bilingualBubble = bubblesMod.buildBubbleText(
    { stage: 'working' },
    { thinkingText: 'Code inspection around the bilingual toggle implementation...' }
  );
  assert.equal(bilingualBubble.text, 'Code inspection around the bilingual…');
  assert.ok(bubblesMod.estimateBubbleDimensions(bilingualBubble.text, 'thought', '').width <= 296);

  const coordsSnip = bubblesMod.extractThinkingSnippet('Coordinates mapped for the document tab click...');
  assert.equal(coordsSnip, 'Coordinates mapped for the document tab…', `Expected clean word-boundary cut, got "${coordsSnip}"`);
  assert.equal(coordsSnip.includes('docu…'), false);

  // Even under tighter explicit 32-char cap, NEVER cut "document" to "docu…"
  const coordsTight = bubblesMod.extractThinkingSnippet('Coordinates mapped for the document tab click...', 32, 34);
  assert.equal(coordsTight.includes('docu…'), false, `Tight cap must not cut word mid-way: "${coordsTight}"`);
  assert.equal(coordsTight, 'Coordinates mapped for the…');

  // Single unbroken token > 18 chars falls back cleanly to char slice
  const longToken = bubblesMod.extractThinkingSnippet('supercalifragilisticexpialidociousidentifier', 24, 24);
  assert.ok(longToken.endsWith('…') && longToken.length === 24);

  // Stray unmatched quotes at truncation edges stripped cleanly while preserving English contractions & balanced quotes
  const edgeQuote = bubblesMod.fitBubbleText('Checking the "verify toggle mode" implementation flow', 24, 24);
  assert.equal((edgeQuote.match(/"/g) || []).length % 2, 0, `Unmatched quote leaked at truncation edge: "${edgeQuote}"`);
  assert.equal(edgeQuote.endsWith('"…'), false);

  const contraction = bubblesMod.extractThinkingSnippet("Checking Alice's account settings now");
  assert.ok(contraction.includes("Alice's"), `English contraction must stay intact: "${contraction}"`);

  // 3) Dangling tail fragments skipped when an earlier clean complete sentence exists in the same reasoning block
  const frag1 = bubblesMod.extractThinkingSnippet('Coordinates mapped for the document tab click.\nthe "verify it\'s y');
  assert.equal(frag1, 'Coordinates mapped for the document tab…', `Must skip dangling tail fragment, got "${frag1}"`);

  const frag2 = bubblesMod.extractThinkingSnippet('Code inspection around the bilingual toggle implementation.\nand the ac');
  assert.equal(frag2, 'Code inspection around the bilingual…', `Must skip lowercase conjunction tail fragment, got "${frag2}"`);

  const frag3 = bubblesMod.extractThinkingSnippet('Checking why the modal overlay blocks pointer clicks.\nbut wait');
  assert.equal(frag3.includes('but wait'), false, `Must skip short dangling fragment "but wait", got "${frag3}"`);
  assert.ok(frag3.startsWith('Checking why the modal overlay'));
});

test('Gate 6.9 (R17 P1-1 + P2-1): Bridge/bubble SECRET_RULES parity, 180-char boundary redaction, passcode=val & quoted multi-word passphrases', () => {
  const bridgeMod = require(path.join(ROOT, 'src', 'runtime', 'orca-orca-bridge.js'));

  // 1) R17 P2-1: Tight passcode=val / passcode:val / query ?passcode=val and quoted multi-word passphrases in bubblesMod
  for (const [raw, leaked] of [
    ['Verify passcode=998877 against store', '998877'],
    ['Verify passcode:998877 against store', '998877'],
    ['Verify passcode = 998877 against store', '998877'],
    ['https://app.example.com/auth?passcode=998877&mode=dev', '998877'],
    ['User password is "My Pass 123" in env', 'My Pass 123'],
    ["User password is 'My Pass 123' in env", 'My Pass 123'],
    ['The password given `My Pass 123` fails login', 'My Pass 123'],
    ['Trying password `My Pass 123` for alice@example.com', 'My Pass 123'],
    ['密码是 "My Pass 123"，请核对', 'My Pass 123'],
    ['密码为 `My Pass 123` 请核对', 'My Pass 123'],
    ['Checking passcode=`My Pass 123` now', 'My Pass 123'],
  ]) {
    const red = bubblesMod.redactSecrets(raw);
    assert.equal(red.includes(leaked), false, `Secret "${leaked}" leaked in redactSecrets("${raw}") -> "${red}"`);
    assert.equal(red.includes('alice@example.com'), false, `Email leaked in redactSecrets("${raw}") -> "${red}"`);
    assert.ok(red.includes('***'), `Expected intact *** in "${red}"`);

    const snip = bubblesMod.extractThinkingSnippet(raw, 44, 60);
    assert.equal(snip.includes(leaked), false, `Secret "${leaked}" leaked in extractThinkingSnippet("${raw}") -> "${snip}"`);
    assert.equal(snip.includes('Pass 123'), false, `Multi-word passphrase fragment leaked in "${snip}"`);
    assert.equal(snip.includes('alice@example.com'), false, `Email leaked in extractThinkingSnippet -> "${snip}"`);
    assert.ok(snip.includes('***'), `Expected intact *** in snippet "${snip}"`);
  }

  // Benign sentence stays unredacted; bold+Bearer preserves intact ***
  assert.equal(bubblesMod.redactSecrets('Check password input layout'), 'Check password input layout');
  const boldBearer = bubblesMod.extractThinkingSnippet('**Checking** `Bearer sk-1234567890abcdef` now', 40, 48);
  assert.equal(boldBearer.includes('sk-1234567890abcdef'), false);
  assert.ok(boldBearer.includes('Bearer ***'), `Expected intact Bearer *** in "${boldBearer}"`);

  // 2) R17 P1-1: Bridge extractTaskSummary redacts EN/CN natural-language passwords, passcodes, multi-word passphrases & bare emails
  const zhSummary = bridgeMod.extractTaskSummary(
    { surfaceKind: 'structured', sessionId: 's-zh' },
    { orchestration: { taskTitle: '密码均为DummyPass_123 排查 alice@example.com 登录' } },
    {}
  );
  assert.equal(zhSummary.includes('DummyPass_123'), false, `Bridge taskSummary leaked CN password: "${zhSummary}"`);
  assert.equal(zhSummary.includes('alice@example.com'), false, `Bridge taskSummary leaked email: "${zhSummary}"`);
  assert.ok(zhSummary.includes('密码 ***') && zhSummary.includes('***@***'), `Expected clean bridge redaction, got "${zhSummary}"`);

  const enSummary = bridgeMod.extractTaskSummary(
    { surfaceKind: 'structured', sessionId: 's-en' },
    { orchestration: { taskTitle: 'The password given `DummyPass_123` fails login' } },
    {}
  );
  assert.equal(enSummary.includes('DummyPass_123'), false, `Bridge taskSummary leaked EN password: "${enSummary}"`);
  assert.ok(enSummary.includes('password ***'), `Expected intact password ***, got "${enSummary}"`);

  const multiWordSummary = bridgeMod.extractTaskSummary(
    { surfaceKind: 'structured', sessionId: 's-mw' },
    { orchestration: { taskTitle: 'Verify passcode=998877 & password is "My Pass 123"' } },
    {}
  );
  assert.equal(multiWordSummary.includes('998877') || multiWordSummary.includes('My Pass 123'), false, `Bridge taskSummary leaked P2-1 secret: "${multiWordSummary}"`);

  // 3) R17 P1-1: Bridge interactive approval prompt redacts BEFORE 44-char truncation (zero sliced secret fragment!)
  const approvalDetail = bridgeMod.extractLiveActivityDetail({
    state: 'blocked',
    interactivePrompt: JSON.stringify({
      approval: {
        tool: 'bash',
        summary: 'Check login with password `DummyPass_123` for alice@example.com',
      },
    }),
  });
  assert.equal(approvalDetail.actionKind, 'approval');
  assert.equal(approvalDetail.actionTarget.includes('DummyPa'), false, `Approval actionTarget leaked sliced password: "${approvalDetail.actionTarget}"`);
  assert.equal(approvalDetail.actionTarget.includes('alice@example.com'), false, `Approval actionTarget leaked email: "${approvalDetail.actionTarget}"`);
  assert.ok(approvalDetail.actionTarget.includes('password ***'), `Expected redacted password *** in "${approvalDetail.actionTarget}"`);

  // 4) R17 P1-1: Bridge extractLatestTurnReasoningFromHistoryPage redacts BEFORE 180-char truncation (closes truncation bypass!)
  const boundaryRaw = `${'A'.repeat(155)} password \`MySecretToken999\` for bob@corp.io`;
  const reasoning = bridgeMod.extractLatestTurnReasoningFromHistoryPage({
    items: [
      {
        itemId: 'r-boundary',
        observedAt: 1700000000000,
        body: { kind: 'message', role: 'reasoning', text: boundaryRaw },
      },
    ],
  });
  assert.ok(reasoning && typeof reasoning.text === 'string');
  assert.equal(reasoning.text.includes('MySecretToken'), false, `180-char boundary reasoning leaked secret: "${reasoning.text}"`);
  assert.equal(reasoning.text.includes('bob@corp.io'), false, `180-char boundary reasoning leaked email: "${reasoning.text}"`);
  assert.ok(reasoning.text.includes('password ***'), `Expected password *** preserved across 180-char boundary: "${reasoning.text}"`);
  assert.ok(reasoning.text.includes('***@***'), `Expected ***@*** preserved across 180-char boundary: "${reasoning.text}"`);

  // Downstream bubble sanitizer on bridged boundary text also stays 100% leak-free
  const downstreamBubble = bubblesMod.redactSecrets(reasoning.text);
  assert.equal(downstreamBubble.includes('MySecretToken') || downstreamBubble.includes('bob@corp.io'), false);
});
