#!/usr/bin/env node
// Stage 14 (Upgrade): Self-Contained All-5-Mascots Poses & 4-Source Trigger-Conditions Interactive HTML Workbench
// Strict ADR-002 compliant: zero third-party deps, zero innerHTML/outerHTML/insertAdjacentHTML, 100% file:/// offline capable.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const OUTPUT_DIR = path.join(ROOT, 'output');
const OUTPUT_HTML = path.join(OUTPUT_DIR, 'all-mascots-poses-and-triggers.html');

const director = require(path.join(ROOT, 'src', 'runtime', 'orca-behavior-director.js'));
const piRig = require(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

function escapeInlineScript(src) {
  return String(src).replace(/<\/script/gi, '<\\/script');
}

// Plain-Chinese metadata for every real pose & idle variant (ZERO raw code tokens in human descriptions!)
const POSE_CN = {
  idle:           { name: '平静待机', cat: 'idle', desc: '基础静止呼吸待机；蜂鸟落地后收拢双翅、两只小脚稳稳站在地面基线上' },
  'idle:breath':  { name: '深呼吸待机', cat: 'idle', desc: '柔和起伏的深呼吸节奏；蜂鸟地面双脚轻蹲舒展' },
  'idle:blink':   { name: '眨眼待机', cat: 'idle', desc: '自然眨眼微表情；地面站立时的细腻生命感' },
  'idle:crest':   { name: '竖冠待机', cat: 'idle', desc: '蜂鸟专属：顶羽竖起机敏张望，地面双脚稳站' },
  'idle:earL':    { name: '左耳/左羽微动', cat: 'idle', desc: '左侧耳羽轻抖倾听周围动静' },
  'idle:earR':    { name: '右耳/右羽微动', cat: 'idle', desc: '右侧耳羽轻抖回应远处声响' },
  'idle:hover':   { name: '空中悬停挥翅', cat: 'idle', desc: '蜂鸟专属空中默认态：高位高频扇翅悬停、收起小爪且无地面阴影' },
  'idle:crystal': { name: '地面赏花待机', cat: 'idle', desc: '蜂鸟专属地面彩蛋：收翅双脚稳站，欢喜仰望脚旁盛开的晶花' },
  walk:           { name: '迈步行走', cat: 'idle', desc: '沿桌面或边框稳步移动；蜂鸟落地时收翅双脚交替迈步，升空后改为悬停挥翅' },
  squash:         { name: '压扁缓冲', cat: 'physics', desc: '抛投落地、叠叠乐底座承托、礼貌让路或压缩上下文时的弹性压扁反馈' },
  flat:           { name: '摊平瘫倒', cat: 'social', desc: '任务被打断轻叹、连续报错泄气或边框小憩时彻底摊平放松' },
  balance:        { name: '小心平衡', cat: 'physics', desc: '叠叠乐落稳顶层、停在输入框悬崖边稳住重心，或蜂鸟空中定时/压缩时悬停控衡' },
  gaze:           { name: '专注凝视', cat: 'work', desc: '阅读文件、检索代码、后台监测或远眺观察时的专注凝视动作' },
  lookNod:        { name: '点头确认', cat: 'social', desc: '阅读理解点头、错身通行致意、陌生同伴相遇礼貌点头或待审批回应' },
  peek:           { name: '探头偷看', cat: 'work', desc: '代码检索、窄道礼貌让路、后台值守或等待用户确认时探头张望' },
  tilt:           { name: '歪头思考', cat: 'work', desc: '深度思考、追问审查、等待用户回答问题时歪头冒问号' },
  readAlong:      { name: '翻书精读', cat: 'work', desc: '阅读文件、排查日志或同伴并肩共读；蜂鸟在空中自动改为专注凝视' },
  write:          { name: '挥笔编写', cat: 'work', desc: '编写、修改或重构代码；蜂鸟落地时执笔书写，空中自动改为锁定靶心' },
  sleep:          { name: '安稳入睡', cat: 'idle', desc: '边框小憩深度打盹冒睡意符号；仅限地面或叠叠乐塔顶，蜂鸟空中不会入睡' },
  loaf:           { name: '揣手伏栖', cat: 'idle', desc: '像小面包一样团身缩脚歇息；仅限地面或叠叠乐，蜂鸟空中不会伏栖' },
  yawn:           { name: '打大哈欠', cat: 'idle', desc: '边框小憩犯困或任务被取消后轻叹打哈欠；蜂鸟空中可边扇翅边打哈欠' },
  stretch:        { name: '舒展伸懒腰', cat: 'idle', desc: '边框小憩时舒展身体与翅羽；仅限地面' },
  yawnStretch:    { name: '哈欠伸懒腰', cat: 'idle', desc: '先打大哈欠再伸长懒腰的连贯歇息动作；仅限地面' },
  catStretch:     { name: '拱背猫伸展', cat: 'idle', desc: '经典低头拱背舒展筋骨；仅限地面' },
  groom:          { name: '梳理毛羽', cat: 'idle', desc: '细心整理毛发/羽毛，或同项目伙伴相遇互相理毛；仅限地面或叠叠乐塔顶' },
  polish:         { name: '擦拭打磨', cat: 'work', desc: '编写后打磨润色、执行常规命令或擦亮马克杯；蜂鸟空中自动改为锁定靶心' },
  plant:          { name: '浇水种花', cat: 'play', desc: '趣味小剧场：在地面种出嫩芽并一路开出花朵；仅限地面' },
  butterfly:      { name: '扑蝶戏舞', cat: 'play', desc: '漫游趣味动作：追逐翩翩起舞的小蓝蝶；蜂鸟可在空中悬停追蝶' },
  chaseDot:       { name: '追激光红点', cat: 'play', desc: '地面趣味小剧场：盯着地面跳动的红点扑抓；仅限地面' },
  dangle:         { name: '悬空蹬腿', cat: 'physics', desc: '被鼠标拎起拖拽或停在输入框悬崖边缘晃脚；蜂鸟空中双翅剧烈扑腾' },
  jiggle:         { name: '抖动晃身', cat: 'physics', desc: '抛投半空下落晃动、漫游兴奋抖身或轻快庆祝；蜂鸟空中挥翅晃动' },
  spinHop:        { name: '旋转跳跃', cat: 'physics', desc: '叠叠乐全塔波浪跳、跨跳越过同伴、子助手登场或任务完成转圈欢跳' },
  letter:         { name: '拆信传书', cat: 'work', desc: '撰写回复、同步推送或浏览资料时拆阅信件；蜂鸟空中自动改为挥翅招呼' },
  eat:            { name: '干饭进餐', cat: 'play', desc: '端起饭碗大口进餐；仅限地面' },
  eatFish:        { name: '吃小鱼干', cat: 'play', desc: '津津有味啃小鱼干；仅限地面' },
  nightSip:       { name: '深夜暖饮', cat: 'play', desc: '夜晚手捧热茶/热可可暖身小憩；仅限地面' },
  feedCoffee:     { name: '手捧热咖啡', cat: 'play', desc: '手捧冒热气的热咖啡提神续命；仅限地面' },
  feedDonut:      { name: '品尝甜甜圈', cat: 'play', desc: '开心地啃草莓糖霜甜甜圈；仅限地面' },
  happy:          { name: '开心欢笑', cat: 'social', desc: '任务完成、编辑收尾、恢复正常或同伴欢聚时的开心表情' },
  pet:            { name: '被抚摸撒娇', cat: 'social', desc: '你单击非运行态桌宠或双击任意桌宠时立刻眯眼撒娇冒爱心' },
  wow:            { name: '惊喜睁大眼', cat: 'social', desc: '顿悟发现新线索、被同伴从头顶跳过吃惊抬头或任务轻快庆祝' },
  wave:           { name: '挥手/挥翅招呼', cat: 'social', desc: '等待审批招手、同项目相遇挥手、任务完成致意及退场道别；蜂鸟空中兼作回复动作' },
  chatGreet:      { name: '热情聊招呼', cat: 'social', desc: '撰写回复、团队协作问候或同项目伙伴相遇亲切聊天' },
  salute:         { name: '敬礼致意', cat: 'social', desc: '接受团队指令、待审批回应、报错恢复后重振旗鼓或完成庆祝敬礼' },
  cheerSticks:    { name: '挥荧光棒欢呼', cat: 'social', desc: '长任务完成首拍必出欢呼、短任务庆祝或同项目伙伴助威；蜂鸟支持空中挥棒扇翅' },
  angry:          { name: '气鼓鼓冒火', cat: 'alert', desc: '会话报错受挫或蜂鸟空中审查挑刺时鼓脸生气' },
  sulk:           { name: '闷闷不乐', cat: 'alert', desc: '任务被中途打断或连续报错后的委屈闷气；仅限地面' },
  worry:          { name: '焦急冒冷汗', cat: 'alert', desc: '报错焦虑、任务中断或严格追问审查时的紧张冒汗；仅限地面' },
  siren:          { name: '拉响警灯', cat: 'alert', desc: '会话报错、超时或认证失效时首拍必出，头顶红蓝警灯爆闪' },
  onFire:         { name: '火海淡定喝茶', cat: 'alert', desc: '高负载重度运行或连续报错时的名场面；仅限地面' },
  dragonFlame:    { name: '龙息喷火', cat: 'work', desc: '小白龙重度构建/测试首拍必出招牌大招（其他物种亦可在盛大庆祝或漫游抽到）' },
  whaleSpout:     { name: '鲸跃喷泉', cat: 'work', desc: '蓝鲸重度运行首拍必出招牌大招，且蓝鲸平地行走约每 13 秒会偶尔喷水一次' },
  rickroll:       { name: '麦霸热舞', cat: 'play', desc: '架起立麦忘情高歌的彩蛋演出；仅限地面' },
  carry:          { name: '搬运快递', cat: 'work', desc: '执行安装/推送/部署等同步命令时搬运包裹；小螃蟹平常走动也有 16% 概率举物横走' },
  slashPlan:      { name: '蓝图规划', cat: 'slash', desc: '规划架构方案或输入规划指令时摊开蓝图；蜂鸟空中自动改为灵感亮灯' },
  slashGoal:      { name: '锁定靶心', cat: 'slash', desc: '设定冲刺目标、执行命令或蜂鸟空中编写/推进时瞄准靶心射出光束' },
  slashBoost:     { name: '火箭加速', cat: 'slash', desc: '执行命令、加速指令或重度构建时点燃助推器；蜂鸟空中与小螃蟹的招牌大招' },
  slashTeam:      { name: '摇旗集结', cat: 'slash', desc: '拉起子助手协作、团队分工或输入团队指令时挥旗集结' },
  slashBrowser:   { name: '网页冲浪', cat: 'slash', desc: '联网搜索或调用浏览器查看网页；蜂鸟空中自动改为专注凝视' },
  slashCompact:   { name: '折叠压缩', cat: 'slash', desc: '整理摘要与压缩上下文时折叠光立方；蜂鸟空中自动改为小心平衡' },
  slashSchedule:  { name: '定时沙漏', cat: 'slash', desc: '配置定时任务、循环提醒或后台监测；蜂鸟空中自动改为小心平衡' },
  slashGrill:     { name: '聚光审问', cat: 'slash', desc: '代码审查、深入追问或执行检查排查；蜂鸟空中自动改为歪头思考' },
  slashLearnBook: { name: '埋头研学', cat: 'slash', desc: '查询记忆知识或研读资料教程；蜂鸟空中自动改为专注凝视' },
  slashLearnBulb: { name: '灵感亮灯', cat: 'slash', desc: '思考转行动瞬间必出顿悟、学习发现根因或回答问题启发时头顶亮灯' },
};

const CAT_LABELS = {
  all: '全部分类',
  idle: '基础待机',
  work: '工作工具',
  slash: '斜杠指令',
  social: '情绪社交',
  play: '漫游玩法',
  physics: '物理叠叠乐',
  alert: '警报异常',
};

const SOURCE_META = {
  session:     { key: 'session',     icon: '🔵', label: '会话状态触发', short: '会话状态', desc: '随智能体工作内容、工具调用、审批、报错、完成进度强绑定自动切换' },
  interaction: { key: 'interaction', icon: '🟢', label: '用户交互触发', short: '用户交互', desc: '仅在你主动单击、双击、按住拖起、抛投或叠叠乐操作时立刻触发' },
  physics:     { key: 'physics',     icon: '🟠', label: '物理/社交自动', short: '物理/社交', desc: '日常走动巡航、狭路避让、两宠偶遇打招呼、派发助手与进出场自动触发' },
  random:      { key: 'random',      icon: '🟣', label: '空闲随机轮换', short: '空闲随机', desc: '仅在已阅后的漫游停顿、边框小憩或常驻助手待命时，防连播加权随机抽到' },
};

const EMOTION_CN = {
  focus: '专注', curious: '好奇', eureka: '顿悟', craft: '精工', power: '澎湃',
  explore: '探索', plan: '筹划', compact: '整洁', rally: '集结', lookout: '观察',
  approval: '待批', question: '发问', alert: '警觉', frustrated: '受挫', resilient: '韧性',
  celebrate: '欢庆', pride: '自豪', sigh: '轻叹', cozy: '惬意', playful: '俏皮',
  sleepy: '困倦', affection: '亲昵', friendly: '友善', farewell: '告别', homing: '归巢',
};

const SYM_CN = {
  '': '无', heart: '爱心', spark: '闪光', z1: '小睡意', z2: '大睡意', vein: '怒筋',
  bang: '惊叹号', q: '问号', note: '音符', sweat: '冷汗', tilde: '波浪号',
  fireSpark0: '火花', fireSpark1: '烈焰星', fireSpark2: '火星', sleepBubble0: '睡泡', sleepBubble1: '大睡泡',
};

const PROP_CN = {
  book: '书本', quill: '羽毛笔', sleepBubble: '睡泡', mug: '马克杯', sprout: '幼苗花盆',
  butterfly: '小蓝蝶', laser: '激光红点', ledge: '悬崖边缘', envelope: '信封', bowl: '饭碗',
  fish: '小鱼干', hotCup: '热饮杯', donut: '甜甜圈', sticks: '荧光棒', siren: '红蓝警灯',
  fire: '火焰背景', flame: '吐息烈焰', spout: '喷泉水柱', mic: '立麦', parcel: '包裹',
  blueprint: '规划蓝图', headband: '靶心目标', crystal: '加速火箭', flag: '集结队旗',
  surfboard: '浏览器窗口', cloud: '折叠光方', hourglass: '定时时钟', spotlight: '聚光话筒',
  lightbulb: '灵感灯泡',
};

const SPECIES_INFO = [
  { id: 'pi', name: '蜂鸟 Pi', agent: 'Pi 助手', badge: '空地双姿态', accent: '#5BA4CF', desc: '唯一具备「空中悬停挥翅」与「地面双脚站立」两套独立肢体语言的蜂鸟，随所在位置自动切换。' },
  { id: 'cat', name: '小紫猫 Cat', agent: 'Antigravity', badge: '地面 + 攀墙', accent: '#947FD6', desc: '机灵轻盈的紫晶小猫，支持地面行走、左右边框攀爬与敏捷跨跳避让，招牌休息动作是拱背猫伸展。' },
  { id: 'dragon', name: '小白龙 Dragon', agent: 'Codex', badge: '地面 + 攀墙', accent: '#D7DFEF', desc: '沉稳威风的白晶小龙，重度构建/测试任务首拍必出招牌龙息喷火，相遇时礼貌错身让路。' },
  { id: 'clawd', name: '小螃蟹 Clawd', agent: 'Claude', badge: '地面 + 攀墙', accent: '#D97757', desc: '始终面向你的橙红小螃蟹，走动时有 16% 概率举物横走，重度冲刺任务首拍必出火箭加速。' },
  { id: 'whale', name: '蓝鲸 Whale', agent: 'dsh 终端', badge: '地面 + 攀墙', accent: '#4E6FFF', desc: '憨厚宽厚的蔚蓝小鲸，重度运行首拍必出鲸跃喷泉，平地巡逻约每 13 秒也会偶尔喷水一次。' },
];

// Clean plain-Chinese labels for every real working activity category (zero raw function/tool names!)
const ACTIVITY_CN = {
  thinking:       '深度思考推理',
  reading:        '读取/查看文件',
  searching:      '检索定位代码',
  writing:        '编写/修改文件',
  responding:     '流式撰写回复',
  running:        '执行常规终端命令',
  runningInspect: '执行只读排查命令（看状态/看差异）',
  runningSync:    '执行安装/同步/推送/部署命令',
  runningHeavy:   '执行重度构建/编译/测试/训练',
  web:            '联网搜索/浏览网页',
  planning:       '规划架构方案',
  scheduling:     '定时提醒/循环任务',
  compacting:     '整理摘要/压缩上下文',
  learning:       '查阅记忆/学习顿悟',
  grilling:       '代码审查/深入追问',
  team:           '多助手协作/派发子助手',
  monitoring:     '后台静默监测值守',
};

const SLASH_CN = {
  slashPlan:      '输入「规划方案」斜杠指令（/plan）首拍必出',
  slashGoal:      '输入「冲刺目标」斜杠指令（/goal）首拍必出',
  slashBoost:     '输入「强力加速」斜杠指令（/boost）首拍必出',
  slashTeam:      '输入「团队协作 / 蜂群」斜杠指令（/teamwork、/swarm）首拍必出',
  slashBrowser:   '输入「浏览网页」斜杠指令（/browser）首拍必出',
  slashCompact:   '输入「压缩上下文」斜杠指令（/compact）首拍必出',
  slashSchedule:  '输入「定时循环」斜杠指令（/schedule、/loop）首拍必出',
  slashGrill:     '输入「深入拷问」斜杠指令（/grill-me）首拍必出',
  slashLearnBook: '输入「查阅学习」斜杠指令（/learn）首拍必出',
  slashLearnBulb: '输入「学习顿悟」斜杠指令或在思考中找到根因时必出',
};

// Exact real idle / social / attention / completion pools copied directly from orca-behavior-director.js contracts
const ROAM_STORY_SET = new Set([
  'plant', 'butterfly', 'chaseDot', 'spinHop', 'jiggle', 'balance',
  'letter', 'eat', 'eatFish', 'feedCoffee', 'feedDonut', 'polish',
  'rickroll', 'wow', 'happy', 'salute', 'carry', 'whaleSpout', 'dragonFlame', 'dangle',
]);
const REST_COZY_SET = new Set([
  'groom', 'catStretch', 'stretch', 'yawn', 'yawnStretch', 'loaf',
  'sleep', 'nightSip', 'feedCoffee', 'feedDonut', 'squash', 'flat',
  'eat', 'eatFish', 'idle',
]);
const STACK_PERCH_SET = new Set(['balance', 'loaf', 'gaze', 'happy', 'sleep', 'groom', 'idle:breath']);
const PI_AIR_ROAM_SET = new Set(['butterfly', 'spinHop', 'jiggle', 'balance', 'wow', 'happy', 'salute', 'gaze', 'yawn', 'idle:hover']);
const PI_AIR_REST_SET = new Set(['idle:hover', 'yawn', 'gaze', 'tilt', 'balance']);
const CELEBRATE_QUICK_SET = new Set(['cheerSticks', 'happy', 'wave', 'spinHop', 'salute', 'wow', 'jiggle']);
const CELEBRATE_GRAND_EXTRA_SET = new Set(['rickroll', 'dragonFlame', 'whaleSpout', 'slashBoost', 'eat', 'eatFish', 'feedCoffee', 'feedDonut']);
const INTERRUPT_SIGH_SET = new Set(['yawn', 'worry', 'sulk', 'flat', 'squash']);
const APPROVAL_SET = new Set(['wave', 'salute', 'peek', 'lookNod']);
const QUESTION_SET = new Set(['tilt', 'slashLearnBulb', 'slashGrill', 'peek']);
const ERROR_POOL_SET = new Set(['siren', 'onFire', 'angry', 'worry', 'sulk', 'flat', 'dragonFlame', 'wow']);
const RECOVERY_SET = new Set(['squash', 'spinHop', 'salute', 'slashGoal', 'happy']);
const AFFILIATED_PAIR_DESC = {
  wave: '与同伴同步演出「挥手 + 开心欢笑」（1.9–2.6 秒）',
  chatGreet: '与同伴同步演出「热情聊招呼 + 开心欢笑」（1.9–2.6 秒）',
  spinHop: '与同伴同步演出「击掌：跃起 + 荧光棒欢呼」',
  cheerSticks: '与同伴同步演出「击掌：荧光棒欢呼 + 跃起」',
  feedCoffee: '地面同伴偶遇「茶歇时光：手捧咖啡 + 品尝甜甜圈」（仅限地面）',
  feedDonut: '地面同伴偶遇「茶歇时光：品尝甜甜圈 + 手捧咖啡」（仅限地面）',
  slashTeam: '与同伴同步演出「团队整队：摇旗 + 敬礼」',
  salute: '与同伴同步演出「团队整队：敬礼 + 摇旗」',
  readAlong: '地面双方并肩翻书共读（仅限地面）',
  groom: '地面同伴同步演出「贴贴理毛 + 伏栖歇息」（仅限地面）',
  loaf: '地面同伴同步演出「伏栖歇息 + 贴贴理毛」（仅限地面）',
  happy: '与同伴欢聚互动时的开心欢笑',
};
const UNAFFILIATED_SET = new Set(['lookNod', 'wave', 'gaze', 'tilt', 'wow', 'salute']);
const NO_CLICK_FEED_HONEST_SET = new Set([
  'feedCoffee', 'feedDonut', 'eat', 'eatFish', 'plant', 'chaseDot', 'rickroll', 'butterfly', 'polish', 'nightSip',
]);

const PI_AIR_SET = new Set(director.PI_AIR_ALLOWED_POSES);
const PI_GND_FORBID_SET = new Set(director.PI_GROUND_FORBIDDEN_POSES);

function buildTriggersBySource(poseKey, speciesId) {
  const session = [];
  const interaction = [];
  const physics = [];
  const random = [];
  const badges = [];
  const isPi = speciesId === 'pi';
  const spCat = director.SPECIES_CATALOG[speciesId];
  const isIdleVar = poseKey.includes(':');
  const piAirOnly = isPi && PI_AIR_SET.has(poseKey) && PI_GND_FORBID_SET.has(poseKey) && poseKey !== 'dangle';
  const piGroundOnly = isPi && !PI_AIR_SET.has(poseKey);

  // =========================================================================
  // 1) SESSION (🔵 会话状态触发)
  // =========================================================================
  const firstBeatCats = [];
  const rotateBeatCats = [];

  for (const [cat, rawPool] of Object.entries(director.ACTIVITY_REPERTOIRES)) {
    if (cat === 'runningHeavy') continue; // handled explicitly below by species signature
    const supported = rawPool.filter((p) => director.isPoseSupportedForSpecies(speciesId, p));
    const idx = supported.indexOf(poseKey);
    if (idx === 0) firstBeatCats.push(ACTIVITY_CN[cat] || cat);
    else if (idx > 0) rotateBeatCats.push(ACTIVITY_CN[cat] || cat);
  }

  // Heavy running: species signature is 100% first beat; rest rotate from beat 2+
  const heavySig = spCat.signaturePower;
  const heavySupported = director.ACTIVITY_REPERTOIRES.runningHeavy.filter((p) => director.isPoseSupportedForSpecies(speciesId, p));
  if (poseKey === heavySig && (!isPi || poseKey !== 'slashBoost')) {
    firstBeatCats.push(ACTIVITY_CN.runningHeavy + '（物种招牌大招）');
  } else if (isPi && poseKey === 'slashBoost') {
    firstBeatCats.push(ACTIVITY_CN.runningHeavy + '（蜂鸟空中招牌大招，落地改为锁定靶心）');
  } else if (isPi && poseKey === 'slashGoal') {
    firstBeatCats.push(ACTIVITY_CN.runningHeavy + '（蜂鸟地面招牌大招）');
  } else if (heavySupported.includes(poseKey)) {
    rotateBeatCats.push(ACTIVITY_CN.runningHeavy);
  }

  // Pi airborne activity table differences
  const piAirFirstCats = [];
  const piAirRotCats = [];
  if (isPi && PI_AIR_SET.has(poseKey)) {
    for (const [cat, pool] of Object.entries(director.PI_AIR_ACTIVITY_REPERTOIRES)) {
      if (cat === 'runningHeavy') continue;
      const idx = pool.indexOf(poseKey);
      if (idx === 0) piAirFirstCats.push(ACTIVITY_CN[cat] || cat);
      else if (idx > 0) piAirRotCats.push(ACTIVITY_CN[cat] || cat);
    }
  }

  if (SLASH_CN[poseKey]) {
    const airNote = isPi && piGroundOnly ? '（蜂鸟仅落地出此动作，空中会自动切换对应挥翅动作）' : '';
    session.push('斜杠指令必出：' + SLASH_CN[poseKey] + airNote);
    badges.push({ source: 'session', text: '🔵 斜杠指令必出' });
  }
  if (firstBeatCats.length > 0) {
    const note = isPi && piGroundOnly ? '（仅地面生效）' : '';
    session.push('首拍必出 (100%)：进入「' + [...new Set(firstBeatCats)].join(' / ') + '」立刻播放' + note);
    if (!badges.some((b) => b.source === 'session' && b.text.includes('首拍必出'))) {
      badges.push({ source: 'session', text: '🔵 会话状态 · 首拍必出' });
    }
  }
  if (piAirFirstCats.length > 0) {
    session.push('蜂鸟空中首拍必出 (100%)：悬停状态下进入「' + [...new Set(piAirFirstCats)].join(' / ') + '」');
    if (!badges.some((b) => b.source === 'session' && b.text.includes('首拍必出'))) {
      badges.push({ source: 'session', text: '🔵 会话状态 · 首拍必出' });
    }
  }
  if (rotateBeatCats.length > 0) {
    session.push('持续工作第 2 拍起池内轮换（约每 5–8 秒）：' + [...new Set(rotateBeatCats)].join(' / '));
  }
  if (piAirRotCats.length > 0) {
    session.push('蜂鸟空中持续工作第 2 拍起轮换：' + [...new Set(piAirRotCats)].join(' / '));
  }

  // Special session transitions
  if (poseKey === 'slashLearnBulb') {
    session.push('状态跃迁必出 (100%)：从「深度思考」转为「编写 / 执行命令 / 方案规划」瞬间亮灯顿悟');
  }
  if (['happy', 'spinHop', 'lookNod'].includes(poseKey)) {
    session.push('编辑收尾弹跳：代码刚编辑完成时短促欢欣弹跳（约 1.2 秒）');
  }
  if (RECOVERY_SET.has(poseKey)) {
    session.push('报错恢复重启：会话从报错恢复继续工作时首拍重振旗鼓');
  }

  // Attention & error states
  if (poseKey === 'siren') {
    session.push('报错告警首拍必出 (100%)：会话发生报错、超时或认证失效时第 1 拍立刻拉响警灯');
    badges.push({ source: 'session', text: '🔵 报错首拍必出' });
  } else if (ERROR_POOL_SET.has(poseKey)) {
    const stepNote = (poseKey === 'onFire' || poseKey === 'angry' || poseKey === 'wow' || (speciesId === 'dragon' && poseKey === 'dragonFlame'))
      ? '报错持续第 2 拍起池内切换'
      : '报错持续第 3 拍起池内轮换';
    session.push('报错告警态：' + stepNote);
  }
  if (APPROVAL_SET.has(poseKey)) {
    session.push('等待审批态：需要你点击允许命令/工具权限时在待审批池内抽播');
  }
  if (QUESTION_SET.has(poseKey)) {
    session.push('等待提问回复态：智能体发问等待你输入时在发问池内抽播');
  }

  // Completion & interruption states
  if (poseKey === 'cheerSticks') {
    session.push('长任务盛大庆祝第 1 拍必出 (100%)：超过 20 秒或跨多类工具完成后首拍必出挥棒欢呼；短任务完成亦可在庆祝池抽到');
    badges.push({ source: 'session', text: '🔵 长任务完成必出' });
  } else if (poseKey === 'spinHop') {
    session.push('长任务盛大庆祝第 2 拍必出 (100%)：紧接荧光棒欢呼后连跳；短任务完成亦可在庆祝池抽到');
  } else {
    if (CELEBRATE_QUICK_SET.has(poseKey)) {
      session.push('短任务完成庆祝：任务完成且你尚未查看（挂起绿星）时在轻快庆祝池随机抽 1 拍');
    }
    if (CELEBRATE_GRAND_EXTRA_SET.has(poseKey)) {
      const grandNote = poseKey === heavySig ? '长任务盛大庆祝第 3 拍优先播放（物种招牌收尾）' : '长任务盛大庆祝第 3 拍随机加演池';
      session.push(grandNote);
    }
  }
  if (INTERRUPT_SIGH_SET.has(poseKey)) {
    session.push('任务被打断轻叹：你中途取消/中止生成时在轻叹池随机抽播（绝不假装欢呼）');
  }
  if (
    (isPi && ['idle:hover', 'happy', 'salute', 'idle:crystal', 'idle:crest', 'idle:breath', 'idle'].includes(poseKey)) ||
    (!isPi && ['idle:breath', 'idle'].includes(poseKey))
  ) {
    session.push('完成待阅静候态：庆祝收尾后挂起绿星安静等待你点开查看');
  }

  if (session.length > 0 && !badges.some((b) => b.source === 'session')) {
    badges.push({ source: 'session', text: '🔵 会话状态触发' });
  }

  // =========================================================================
  // 2) INTERACTION (🟢 用户交互触发 — 100% HONEST, ONLY REAL WIRED INTERACTIONS!)
  // =========================================================================
  if (poseKey === 'pet') {
    interaction.push('单击非运行态桌宠 或 双击任意桌宠（含工作中）→ 100% 立刻触发摸头撒娇冒爱心，且不抢占输入框焦点');
    badges.push({ source: 'interaction', text: '🟢 点击/双击必出' });
  }
  if (poseKey === 'spinHop') {
    interaction.push('双击叠叠乐高塔任意一层 → 全塔所有桌宠立刻触发波浪跳');
    badges.push({ source: 'interaction', text: '🟢 双击叠叠乐必出' });
  }
  if (poseKey === 'dangle') {
    interaction.push('按住鼠标左键拖起超过 6 像素 → 100% 立刻进入拎起悬空扑腾（松手瞬间恢复原工作动作）');
    interaction.push('停在输入框/悬浮台最左右悬崖边缘静止时 → 主动坐边晃脚');
    badges.push({ source: 'interaction', text: '🟢 鼠标拎起必出' });
  }
  if (poseKey === 'balance') {
    interaction.push('拖拽并松手落到另一只桌宠头顶（叠叠乐落顶）→ 落顶者 100% 立刻平衡站稳');
    interaction.push('拖到半空松手抛投下落（陆生宠物）或停在悬崖边静止时可触发');
    badges.push({ source: 'interaction', text: '🟢 叠叠乐落顶/抛投' });
  }
  if (poseKey === 'squash') {
    interaction.push('拖拽其他桌宠落到它头顶（叠叠乐底座承托）→ 底座 100% 立刻弹性压扁缓冲');
    interaction.push('抛投下落落地瞬间 → 100% 立刻触发落地缓冲压扁');
    badges.push({ source: 'interaction', text: '🟢 叠叠乐承托/落地' });
  }
  if (poseKey === 'jiggle' && !isPi) {
    interaction.push('拖拽到半空松手抛投下落期间 → 陆生桌宠在空中晃动下落');
    badges.push({ source: 'interaction', text: '🟢 抛投空中下落' });
  }
  if (poseKey === 'idle:hover' && isPi) {
    interaction.push('拖拽蜂鸟到半空松手抛投 → 蜂鸟直接展翅平稳滑翔，不会坠落摔扁');
    badges.push({ source: 'interaction', text: '🟢 抛投空中滑翔' });
  }

  // =========================================================================
  // 3) PHYSICS & SOCIAL (🟠 物理与社交自动触发)
  // =========================================================================
  if (poseKey === 'walk') {
    physics.push(isPi
      ? '蜂鸟落到地面/输入框边缘移动时自动触发双脚迈步（空中飞行则自动切为悬停挥翅）'
      : '日常巡航漫游、超时归巢寻路、新会话出生钻出与侧墙爬行移动时 100% 自动触发');
    physics.push('窄道礼貌错身时通行方保持行走通过');
    badges.push({ source: 'physics', text: '🟠 移动/进出场自动' });
  }
  if (poseKey === 'idle:hover' && isPi) {
    physics.push('蜂鸟空中飞行巡航、出生飞出、归巢飞回与空中掠过同伴避让时 100% 自动触发');
    badges.push({ source: 'physics', text: '🟠 空中飞行自动' });
  }
  if (poseKey === 'carry' && speciesId === 'clawd') {
    physics.push('小螃蟹地面巡航走动时有 16% 概率自动举物横走');
    badges.push({ source: 'physics', text: '🟠 走动 16% 触发' });
  }
  if (poseKey === 'whaleSpout' && speciesId === 'whale') {
    physics.push('蓝鲸平地漫游行走时约每 13 秒自动触发一次喷泉喷水');
    badges.push({ source: 'physics', text: '🟠 行走每 13 秒自动' });
  }
  if (poseKey === 'spinHop') {
    physics.push('狭路相逢避让：敏捷小猫/小螃蟹跨跳越过同伴时自动触发；新子助手被派发登场时自动跃起');
  }
  if (poseKey === 'wow') {
    physics.push('狭路相逢避让：被敏捷同伴从头顶跨跳过时，下方同伴自动吃惊抬头');
  }
  if (poseKey === 'slashTeam') {
    physics.push('多助手协作派发：父会话拉起新子助手的瞬间，父级桌宠自动挥旗派发');
  }
  if (poseKey === 'loaf' || poseKey === 'squash' || poseKey === 'peek') {
    const yieldDesc = poseKey === 'peek'
      ? '侧墙窄道错身避让时，让路方探头贴边让路'
      : '大体型小白龙/蓝鲸地面狭路相逢礼貌错身时，让路方原地缩身让行';
    physics.push('碰撞礼让避让：' + yieldDesc);
  }
  if (poseKey === 'lookNod') {
    physics.push('狭路错身避让或尽头礼让掉头时通行方礼貌点头；非同项目陌生同伴偶遇（25% 概率）礼貌点头');
  }
  if (poseKey === 'wave') {
    physics.push('尽头礼让掉头时礼让方挥手致意；归隐退场道别前 0.6 秒必出挥手道别');
  }
  if (AFFILIATED_PAIR_DESC[poseKey]) {
    physics.push('同归属同伴偶遇（75% 高概率）：' + AFFILIATED_PAIR_DESC[poseKey]);
  }
  if (UNAFFILIATED_SET.has(poseKey) && poseKey !== 'lookNod') {
    physics.push('陌生同伴偶遇（25% 概率）：在礼貌配对池（点头↔挥手 / 歪头↔凝视 / 惊喜↔敬礼）中同步互动 1.9–2.0 秒');
  }

  if (physics.length > 0 && !badges.some((b) => b.source === 'physics')) {
    badges.push({ source: 'physics', text: '🟠 物理/社交自动' });
  }

  // =========================================================================
  // 4) RANDOM IDLE POOLS (🟣 空闲随机轮换)
  // =========================================================================
  const idlePools = [];
  if (isPi) {
    if (PI_AIR_ROAM_SET.has(poseKey)) idlePools.push('蜂鸟空中漫游停顿池');
    if (PI_AIR_REST_SET.has(poseKey)) idlePools.push('蜂鸟空中边框小憩池');
    if (!piAirOnly && (ROAM_STORY_SET.has(poseKey) || isIdleVar)) idlePools.push('地面阅后漫游停顿池');
    if (!piAirOnly && (REST_COZY_SET.has(poseKey) || isIdleVar)) idlePools.push('地面边框小憩池');
  } else {
    if (ROAM_STORY_SET.has(poseKey) || isIdleVar) idlePools.push('阅后漫游停顿池');
    if (REST_COZY_SET.has(poseKey) || isIdleVar) idlePools.push('边框小憩池');
  }

  if (idlePools.length > 0) {
    random.push('仅在会话已阅后进入「' + idlePools.join(' / ') + '」或常驻助手空闲待命时，防连播加权随机抽取（绝不连续两次重复，且优先抽没演过的动作）');
  }
  if (poseKey === 'nightSip' || poseKey === 'sleep') {
    random.push('🌙 夜间加权（21:00–06:00）：深夜进入边框小憩时获得双倍加权概率，更常端起热饮或安稳打盹');
  }
  if (STACK_PERCH_SET.has(poseKey)) {
    random.push('🎪 叠叠乐塔顶空闲池：叠在同伴头顶空闲时，从塔顶专属池中随机轮换');
  }

  // Honest transparency note for playful/food poses not bound to a mouse feeding button today
  const honestNote = NO_CLICK_FEED_HONEST_SET.has(poseKey)
    ? '说明：此动作当前没有独立的鼠标点击/投喂按钮，主要靠空闲随机轮换（部分也会在长任务盛大庆祝或工作池中出现）。'
    : '';

  const isRandomOnly = session.length === 0 && interaction.length === 0 && physics.length === 0 && random.length > 0;
  if (isRandomOnly) {
    badges.push({ source: 'random', text: '🎯 仅空闲随机出现（无固定绑定）' });
  } else if (random.length > 0) {
    badges.push({ source: 'random', text: (poseKey === 'nightSip' || poseKey === 'sleep') ? '🟣 空闲随机 · 夜间加权' : '🟣 空闲随机轮换' });
  }

  return {
    sources: [
      ...(session.length > 0 ? ['session'] : []),
      ...(interaction.length > 0 ? ['interaction'] : []),
      ...(physics.length > 0 ? ['physics'] : []),
      ...(random.length > 0 ? ['random'] : []),
    ],
    isRandomOnly,
    hasNightWeight: poseKey === 'nightSip' || poseKey === 'sleep',
    badges,
    session,
    interaction,
    physics,
    random,
    honestNote,
  };
}

// Pi stance classification (clean plain Chinese, zero raw code identifiers)
function getPiStanceInfo(poseKey) {
  const inAir = PI_AIR_SET.has(poseKey);
  const gndForbid = PI_GND_FORBID_SET.has(poseKey);
  if (inAir && gndForbid) {
    return {
      stance: 'air_only',
      airSupported: true,
      groundSupported: poseKey === 'dangle',
      label: poseKey === 'dangle' ? '✈️ 空中拎起 / 悬崖晃脚' : '✈️ 仅空中悬停挥翅',
      note: poseKey === 'dangle'
        ? '被鼠标拎起时在空中狂扑双翅蹬腿；落地后仅停在悬崖边才允许晃脚。'
        : poseKey === 'idle:hover'
        ? '仅在空中生效；落到地面静止自动切换为竖冠站立，地面移动自动切换为双脚迈步。'
        : poseKey === 'slashBoost'
        ? '仅在空中生效；落到地面时自动改为双脚站立的锁定靶心。'
        : '仅在空中飞运生效；落到地面行走自动切换为双脚迈步，静止切换为小心平衡。',
    };
  }
  if (inAir && !gndForbid) {
    return {
      stance: 'dual',
      airSupported: true,
      groundSupported: true,
      label: '🔀 空地双姿态（空中挥翅 / 地面双脚站）',
      note: '随蜂鸟位置自动切换：在空中时高位悬停、高频扇翅、收爪无阴影；落到地面或输入框边缘时收拢双翅、两只小脚稳稳站在地面上。',
    };
  }
  return {
    stance: 'ground_only',
    airSupported: false,
    groundSupported: true,
    label: '🐾 仅地面双脚站立 / 地面栖息',
    note: '仅在地面或叠叠乐上出现；一旦蜂鸟飞到空中，会自动切换为对应的空中挥翅动作，绝不会在半空掏出饭碗、书桌或站着走路。',
  };
}

// Build comprehensive catalog JSON for all 5 species
const allPoseKeysBySpecies = {};
for (const sp of SPECIES_INFO) {
  const cat = director.SPECIES_CATALOG[sp.id];
  const ordered = [
    'idle',
    ...cat.idleVariants,
    ...cat.poses.filter((p) => p !== 'idle'),
  ];
  allPoseKeysBySpecies[sp.id] = ordered.map((poseKey) => {
    const base = poseKey.includes(':') ? poseKey.split(':')[0] : poseKey;
    const cn = POSE_CN[poseKey] || POSE_CN[base] || { name: poseKey, cat: 'work', desc: '' };
    const meta = director.POSE_META[base] || director.POSE_META.idle;
    const piInfo = sp.id === 'pi' ? getPiStanceInfo(poseKey) : null;
    const triggersBySource = buildTriggersBySource(poseKey, sp.id);
    return {
      poseKey,
      basePose: base,
      name: cn.name,
      cat: cn.cat,
      desc: cn.desc,
      emotion: meta.emotion,
      emotionCn: EMOTION_CN[meta.emotion] || meta.emotion,
      sym: meta.sym || '',
      symCn: SYM_CN[meta.sym || ''] || (meta.sym || '无'),
      prop: meta.prop || '',
      propCn: meta.prop ? (PROP_CN[meta.prop] || meta.prop) : '',
      emoji: meta.emoji || '',
      dur: meta.dur || 2.0,
      triggersBySource,
      piStance: piInfo,
    };
  });
}

// Build complete interactive 34-scenario Trigger-Condition Panorama Matrix grouped under the 4 big source headers!
function resolveScenarioPool(species, poses, surfaceKind = 'floor', opts = {}) {
  const spCat = director.SPECIES_CATALOG[species];
  const filtered = [];
  for (const p of poses) {
    const candidate = species === 'pi'
      ? director.sanitizePiPoseForSurface(p, surfaceKind, opts)
      : (director.isPoseSupportedForSpecies(species, p) ? p : 'idle');
    if (candidate && (species === 'pi' || spCat.poseSet.has(candidate.split(':')[0]))) {
      if (!filtered.includes(candidate)) filtered.push(candidate);
    }
  }
  return filtered.length > 0 ? filtered : [species === 'pi' && surfaceKind === 'air' ? 'idle:hover' : 'idle'];
}

function makeMatrixRow(id, source, group, title, condition, probBadge, rawPools, options = {}) {
  const basePool = Array.isArray(rawPools) ? rawPools : rawPools.default;
  const piAirPool = Array.isArray(rawPools) ? rawPools : (rawPools.piAir || basePool);
  const piGndPool = Array.isArray(rawPools) ? rawPools : (rawPools.piGround || basePool);
  const sym = options.sym || '';
  const perSpecies = {};
  for (const sp of ['cat', 'dragon', 'clawd', 'whale']) {
    const custom = !Array.isArray(rawPools) && rawPools[sp] ? rawPools[sp] : basePool;
    perSpecies[sp] = resolveScenarioPool(sp, custom, 'floor', options);
  }
  return {
    id,
    source,
    group,
    title,
    condition,
    probBadge,
    sym,
    piAir: resolveScenarioPool('pi', piAirPool, 'air', options),
    piGround: resolveScenarioPool('pi', piGndPool, 'floor', options),
    cat: perSpecies.cat,
    dragon: perSpecies.dragon,
    clawd: perSpecies.clawd,
    whale: perSpecies.whale,
  };
}

const G_SESSION = '一、🔵 会话状态触发（跟工作进度、工具、审批、报错、完成强绑定）';
const G_INTERACTION = '二、🟢 用户交互触发（需要你点击、双击、拖拽、叠叠乐主动触发）';
const G_PHYSICS = '三、🟠 物理与社交自动触发（避让、偶遇、派发、进出场自动触发）';
const G_RANDOM = '四、🟣 空闲随机轮换（仅阅后漫游、边框小憩、常驻助手待命时随机抽到）';

const TRIGGER_MATRIX = [
  // =========================================================================
  // 一、🔵 会话状态触发 (20 scenarios)
  // =========================================================================
  makeMatrixRow('work_thinking', 'session', G_SESSION, '深度思考推理', '模型正在思考分析、尚未调用具体工具，或正在纯推理思考', '100% 首拍必出 · 第2拍起轮换', {
    default: [...director.ACTIVITY_REPERTOIRES.thinking],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.thinking],
  }),
  makeMatrixRow('work_reading', 'session', G_SESSION, '读取与查看文件', '智能体调用读取文件、查看目录或检查内容类操作', '100% 首拍必出 · 第2拍起轮换', {
    default: [...director.ACTIVITY_REPERTOIRES.reading],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.reading],
  }),
  makeMatrixRow('work_searching', 'session', G_SESSION, '检索定位代码', '智能体在代码库中执行关键字搜索或文件查找', '100% 首拍必出 · 第2拍起轮换', {
    default: [...director.ACTIVITY_REPERTOIRES.searching],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.searching],
  }),
  makeMatrixRow('work_writing', 'session', G_SESSION, '编写与修改文件', '智能体正在新建、编辑、补丁修复或重构代码文件', '100% 首拍必出 · 第2拍起轮换', {
    default: [...director.ACTIVITY_REPERTOIRES.writing],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.writing],
  }),
  makeMatrixRow('work_responding', 'session', G_SESSION, '流式撰写回复', '智能体正在把分析结论、解释或最终回复流式输出给你', '100% 首拍必出 · 第2拍起轮换', {
    default: [...director.ACTIVITY_REPERTOIRES.responding],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.responding],
  }),
  makeMatrixRow('work_running', 'session', G_SESSION, '执行常规终端命令', '智能体在终端运行普通脚本、命令行或工具指令', '100% 首拍必出 · 第2拍起轮换', {
    default: [...director.ACTIVITY_REPERTOIRES.running],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.running],
  }),
  makeMatrixRow('work_running_inspect', 'session', G_SESSION, '执行只读排查命令', '在终端查看仓库状态、代码差异、日志或目录清单', '100% 首拍必出 · 第2拍起轮换', {
    default: [...director.ACTIVITY_REPERTOIRES.runningInspect],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.runningInspect],
  }),
  makeMatrixRow('work_running_sync', 'session', G_SESSION, '安装/同步/推送部署', '在终端执行依赖安装、拉取推送、文件复制或发布部署', '100% 首拍必出 · 第2拍起轮换', {
    default: [...director.ACTIVITY_REPERTOIRES.runningSync],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.runningSync],
  }),
  makeMatrixRow('work_running_heavy', 'session', G_SESSION, '重度构建/测试/训练', '执行编译打包、全量单测、视频编码或模型训练（首拍优先释放各物种招牌大招）', '100% 招牌大招首拍必出', {
    default: [...director.ACTIVITY_REPERTOIRES.runningHeavy],
    dragon: ['dragonFlame', 'slashBoost', 'slashGoal', 'onFire'],
    whale: ['whaleSpout', 'slashBoost', 'slashGoal', 'onFire'],
    cat: ['slashGoal', 'slashBoost', 'onFire'],
    clawd: ['slashBoost', 'slashGoal', 'onFire'],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.runningHeavy],
    piGround: ['slashGoal', 'dragonFlame', 'whaleSpout', 'onFire'],
  }),
  makeMatrixRow('work_web', 'session', G_SESSION, '联网搜索与浏览网页', '调用网页搜索、拉取文档、控制浏览器查看页面，或输入 /browser', '100% 首拍/指令必出', {
    default: [...director.ACTIVITY_REPERTOIRES.web],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.web],
  }),
  makeMatrixRow('work_planning', 'session', G_SESSION, '方案规划与定目标', '制定架构步骤、更新清单，或输入 /plan、/goal 斜杠指令', '100% 首拍/指令必出', {
    default: [...director.ACTIVITY_REPERTOIRES.planning],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.planning],
  }),
  makeMatrixRow('work_scheduling', 'session', G_SESSION, '定时提醒与循环任务', '设置定时触发、周期轮询，或输入 /schedule、/loop 指令', '100% 首拍/指令必出', {
    default: [...director.ACTIVITY_REPERTOIRES.scheduling],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.scheduling],
  }),
  makeMatrixRow('work_compacting', 'session', G_SESSION, '整理摘要与压缩上下文', '清理会话长度、提炼摘要，或输入 /compact 指令', '100% 首拍/指令必出', {
    default: [...director.ACTIVITY_REPERTOIRES.compacting],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.compacting],
  }),
  makeMatrixRow('work_learning', 'session', G_SESSION, '学习顿悟与思考转行动', '查阅记忆、输入 /learn、发现根因，或从思考转入动手编辑/执行命令的瞬间', '100% 跃迁/首拍必出', {
    default: [...director.ACTIVITY_REPERTOIRES.learning],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.learning],
  }),
  makeMatrixRow('work_grilling', 'session', G_SESSION, '深度审查与追问排查', '审阅代码差异、向你发问澄清、排查缺陷，或输入 /grill-me 指令', '100% 首拍/指令必出', {
    default: [...director.ACTIVITY_REPERTOIRES.grilling],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.grilling],
  }),
  makeMatrixRow('work_team', 'session', G_SESSION, '多助手协作与派发', '拉起子助手并行干活、协调蜂群，或输入 /teamwork、/swarm 指令', '100% 首拍/指令必出', {
    default: [...director.ACTIVITY_REPERTOIRES.team],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.team],
  }),
  makeMatrixRow('work_monitoring', 'session', G_SESSION, '后台静默监测值守', '会话处于后台长期观察等待状态，持续保持安静盯梢', '100% 首拍必出 · 第2拍起轮换', {
    default: [...director.ACTIVITY_REPERTOIRES.monitoring],
    piAir: [...director.PI_AIR_ACTIVITY_REPERTOIRES.monitoring],
  }),
  makeMatrixRow('att_approval', 'session', G_SESSION, '等待你的权限审批', '需要你点「允许」执行敏感命令或高权限工具时停下来招手提醒', '注意态池内轮换', ['wave', 'salute', 'peek', 'lookNod'], { sym: 'q' }),
  makeMatrixRow('att_question', 'session', G_SESSION, '等待你回答问题', '智能体向你提问或等待补充需求说明，停下来冒问号等待', '注意态池内轮换', ['tilt', 'slashLearnBulb', 'slashGrill', 'peek'], { sym: 'q' }),
  makeMatrixRow('att_error', 'session', G_SESSION, '会话报错与故障告警', '工具失败、接口超限或认证失效：第 1 拍必出警灯，第 2 拍起切换生气/冒火，恢复工作后重振旗鼓', '100% 首拍警灯 · 续拍轮换', ['siren', 'onFire', 'angry', 'worry', 'sulk', 'flat'], { sym: 'bang' }),
  makeMatrixRow('life_complete_quick', 'session', G_SESSION, '短任务完成 · 轻快庆祝', '短时任务完成且你尚未查看（挂起绿星），立刻庆祝 1 拍后安静候阅', '完成即触发（池内抽1拍）', ['cheerSticks', 'happy', 'wave', 'spinHop', 'salute', 'wow', 'jiggle'], { sym: 'spark' }),
  makeMatrixRow('life_complete_grand', 'session', G_SESSION, '长任务完成 · 盛大三连庆祝', '连续工作超过 20 秒或跨多类工具完成：必出荧光棒 → 必出转圈跳 → 招牌大招/加演收尾', '前2拍100%必出 · 第3拍加演', {
    default: ['cheerSticks', 'spinHop', 'rickroll', 'dragonFlame', 'whaleSpout', 'slashBoost', 'eat', 'feedCoffee', 'feedDonut'],
    piAir: ['cheerSticks', 'spinHop', 'slashBoost', 'dragonFlame', 'whaleSpout', 'wow', 'happy'],
    piGround: ['cheerSticks', 'spinHop', 'slashGoal', 'rickroll', 'dragonFlame', 'whaleSpout', 'eat', 'feedCoffee', 'feedDonut'],
  }, { sym: 'spark' }),
  makeMatrixRow('life_interrupted', 'session', G_SESSION, '你中途打断/取消任务', '你手动停止生成或中止任务后，轻叹一口气（绝不违和地欢呼）', '打断即触发（轻叹池）', ['yawn', 'worry', 'sulk', 'flat', 'squash'], { sym: 'sweat' }),

  // =========================================================================
  // 二、🟢 用户交互触发 (5 scenarios — 100% real wired interactions!)
  // =========================================================================
  makeMatrixRow('int_pet', 'interaction', G_INTERACTION, '单击闲置桌宠 / 双击任意桌宠', '单击非运行态桌宠，或随时双击任意桌宠摸头，不抢占你的输入框焦点', '你操作时立刻触发 (100%)', ['pet'], { sym: 'heart' }),
  makeMatrixRow('int_stack_wave', 'interaction', G_INTERACTION, '双击叠叠乐高塔任意一层', '双击叠在一起的任意一只桌宠，整座叠叠乐塔同步掀起波浪跳', '你操作时立刻触发 (100%)', ['spinHop'], { sym: 'spark' }),
  makeMatrixRow('int_drag', 'interaction', G_INTERACTION, '按住鼠标左键拖起（>6 像素）', '拎起桌宠悬空移动时四脚晃动/蜂鸟双翅狂扑，松手瞬间恢复原工作动作', '你操作时立刻触发 (100%)', ['dangle'], { dragging: true, sym: 'sweat' }),
  makeMatrixRow('int_stack_drop', 'interaction', G_INTERACTION, '拖到同伴头顶松手叠叠乐', '最高可叠 4 层：落顶者立刻稳住平衡，下方底座同步弹性压扁承托', '你操作时立刻触发 (100%)', ['balance', 'squash'], { sym: 'spark' }),
  makeMatrixRow('int_toss', 'interaction', G_INTERACTION, '拖到半空松手抛投下落与着陆', '陆生桌宠下落时半空晃动、落地瞬间压扁缓冲；蜂鸟直接平稳展翅滑翔', '你操作时立刻触发 (100%)', {
    default: ['jiggle', 'balance', 'squash'],
    piAir: ['idle:hover'],
    piGround: ['squash', 'balance'],
  }, { sym: 'bang' }),

  // =========================================================================
  // 三、🟠 物理与社交自动触发 (5 scenarios)
  // =========================================================================
  makeMatrixRow('phys_move', 'physics', G_PHYSICS, '日常巡航移动（含物种彩蛋）', '地面行走迈步（小螃蟹 16% 概率举物横走、蓝鲸约每 13 秒喷水）；蜂鸟空中持续扇翅悬停飞', '移动自动 · 16% / 每13秒', {
    default: ['walk'],
    clawd: ['walk', 'carry'],
    whale: ['walk', 'whaleSpout'],
    piAir: ['idle:hover'],
    piGround: ['walk'],
  }, { isMoving: true }),
  makeMatrixRow('phys_bypass', 'physics', G_PHYSICS, '狭路相逢自动避让（零闪现）', '小猫/小螃蟹跨跳越过（被跳过吃惊抬头）；白龙/蓝鲸或侧墙窄道按速度平滑微弧错身；若落点靠边受阻则原地礼貌点头↔挥手并平滑掉头；蜂鸟空中掠过', '相遇自动触发 (100%)', {
    default: ['spinHop', 'wow', 'loaf', 'squash', 'peek', 'lookNod', 'wave'],
    piAir: ['idle:hover'],
    piGround: ['wow', 'peek', 'lookNod', 'wave', 'squash'],
  }, { sym: 'spark' }),
  makeMatrixRow('phys_dispatch', 'physics', G_PHYSICS, '派发子助手瞬间联动', '父会话新拉起子助手时，父级桌宠摇旗派发、新生成的子助手跃起报到', '派发瞬间自动触发 (100%)', ['slashTeam', 'spinHop'], { sym: 'spark' }),
  makeMatrixRow('phys_encounter', 'physics', G_PHYSICS, '两宠路过偶遇互动（1.9–2.6 秒）', '同项目/同常驻助手同伴（75% 高概率）同步双人配对演出（击掌/咖啡甜甜圈茶歇/共读/理毛伏栖/摇旗敬礼等）；陌生同伴（25% 概率）礼貌配对招呼，偶发轻气泡且工作即刻让行', '75% 同伴偶遇 · 25% 路人偶遇', {
    default: ['spinHop', 'cheerSticks', 'feedCoffee', 'feedDonut', 'readAlong', 'groom', 'loaf', 'slashTeam', 'salute', 'chatGreet', 'wave', 'happy', 'lookNod', 'tilt', 'gaze', 'wow'],
    piAir: ['spinHop', 'cheerSticks', 'slashTeam', 'salute', 'chatGreet', 'wave', 'happy', 'lookNod', 'tilt', 'gaze', 'wow'],
    piGround: ['spinHop', 'cheerSticks', 'feedCoffee', 'feedDonut', 'readAlong', 'groom', 'loaf', 'slashTeam', 'salute', 'chatGreet', 'wave', 'happy', 'lookNod', 'tilt', 'gaze', 'wow'],
  }, { sym: 'heart' }),
  makeMatrixRow('phys_lifecycle', 'physics', G_PHYSICS, '出生钻出 · 归巢寻路 · 退场道别', '新会话从侧边栏钻出、完成超期后寻路回巢（行走/飞行），退入项目背后前挥手道别 0.6 秒', '进出场自动触发 (100%)', {
    default: ['walk', 'wave'],
    piAir: ['idle:hover', 'wave'],
    piGround: ['walk', 'wave'],
  }),

  // =========================================================================
  // 四、🟣 空闲随机轮换 (5 scenarios)
  // =========================================================================
  makeMatrixRow('rand_roam_story', 'random', G_RANDOM, '阅后漫游停顿小剧场', '你查看过结果进入阅后漫游，停下脚步时每隔 4–7 秒从趣味剧场池中抽 1 个（含种花/干饭/咖啡/甜甜圈/扑蝶/追红点/热舞等）', '防连播加权随机', {
    default: ['butterfly', 'plant', 'chaseDot', 'eat', 'eatFish', 'feedCoffee', 'feedDonut', 'rickroll', 'letter', 'polish'],
    piAir: ['butterfly', 'spinHop', 'jiggle', 'balance', 'wow', 'happy', 'salute', 'gaze', 'yawn', 'idle:hover'],
    piGround: ['idle:crystal', 'plant', 'butterfly', 'chaseDot', 'eat', 'feedCoffee', 'feedDonut', 'rickroll', 'letter'],
  }),
  makeMatrixRow('rand_rest_day', 'random', G_RANDOM, '边框小憩（日间放松）', '长期未操作或常驻助手待命进入边框小憩：地面伏栖/入睡/理毛/伸懒腰/喝咖啡；蜂鸟空中保持轻快悬停挥翅', '防连播加权随机', {
    default: ['loaf', 'sleep', 'groom', 'catStretch', 'stretch', 'yawnStretch', 'feedCoffee', 'idle:breath'],
    piAir: ['idle:hover', 'yawn', 'gaze', 'tilt', 'balance'],
    piGround: ['idle:crest', 'idle:crystal', 'loaf', 'sleep', 'groom', 'stretch', 'yawn'],
  }),
  makeMatrixRow('rand_rest_night', 'random', G_RANDOM, '边框小憩（🌙 深夜 21:00–06:00）', '夜晚时段进入边框小憩，深夜暖饮与安稳入睡获得双倍随机权重，更常端热茶或打盹', '夜间加权随机 (2× 权重)', {
    default: ['nightSip', 'sleep', 'loaf', 'yawn'],
    piAir: ['idle:hover', 'yawn', 'gaze'],
    piGround: ['nightSip', 'sleep', 'loaf', 'idle:crest'],
  }),
  makeMatrixRow('rand_stack_perch', 'random', G_RANDOM, '叠叠乐塔顶空闲池', '叠在同伴头顶处于空闲状态时，只在塔顶专属安稳动作池内随机轮换（不会乱跑或种花）', '防连播加权随机', {
    default: ['balance', 'loaf', 'gaze', 'happy', 'sleep', 'groom', 'idle:breath'],
    piAir: ['balance', 'gaze', 'happy', 'idle:hover'],
    piGround: ['balance', 'loaf', 'gaze', 'happy', 'sleep', 'groom', 'idle:breath'],
  }),
  makeMatrixRow('rand_edge_dangle', 'random', G_RANDOM, '悬崖/输入框边缘静止晃脚', '漫游停在输入框悬浮台最左右边缘且未托举高塔时，偶尔坐到边沿悠闲晃脚或稳住平衡', '边缘静止触发（二选一随机）', ['dangle', 'balance'], { nearLedgeEdge: true }),
];

const dualRigSrc = escapeInlineScript(fs.readFileSync(path.join(ROOT, 'vendor', 'dual-mascot-rig.js'), 'utf8'));
const faithful32Src = escapeInlineScript(fs.readFileSync(path.join(ROOT, 'vendor', 'faithful-32px-originals.js'), 'utf8'));
const piRigSrc = escapeInlineScript(fs.readFileSync(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'), 'utf8'));

const piSha = sha256File(path.join(ROOT, 'vendor', 'pi-hummingbird-rig.js'));
const poseNames = Object.fromEntries(Object.entries(POSE_CN).map(([k, v]) => [k, v.name]));
const WORKBENCH_DATA = {
  generatedAt: new Date().toISOString(),
  piRigSha256: piSha,
  piAirCount: director.PI_AIR_ALLOWED_POSES.length,
  piGroundForbidCount: director.PI_GROUND_FORBIDDEN_POSES.length,
  speciesInfo: SPECIES_INFO,
  catLabels: CAT_LABELS,
  sourceMeta: SOURCE_META,
  poseNames,
  posesBySpecies: allPoseKeysBySpecies,
  triggerMatrix: TRIGGER_MATRIX,
};

const clientScript = `
(function () {
  'use strict';
  const DATA = window.__ORCA_POSE_WORKBENCH_DATA__;
  const DUAL_RIG = window.__agDualMascotRig || null;
  const FAITHFUL32 = window.PRISM_FAITHFUL_32PX || null;
  const PI_RIG = window.__piHummingbirdRig || null;
  const STORAGE_KEY = 'orca_prism_stage14_pose_annotations_v1';

  const state = {
    tab: 'pi',
    piSubFilter: 'all', // 'all' | 'air' | 'ground' | 'compare'
    sourceFilter: 'all', // 'all' | 'session' | 'interaction' | 'physics' | 'random' | 'random_only'
    category: 'all',
    search: '',
    theme: 'dark',
    playing: true,
    speed: 1,
    zoom: 3,
    tickFloat: 0,
    tickIdx: 0,
    annotations: {},
    drawerOpen: false,
    editingTarget: null,
    matrixSelections: {},
  };

  function loadAnnotations() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') state.annotations = parsed;
      }
    } catch {}
  }
  function saveAnnotations() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.annotations));
    } catch {}
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'className') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'style' && typeof v === 'object') {
          for (const [sk, sv] of Object.entries(v)) node.style[sk] = sv;
        } else if (k.startsWith('on') && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (k === 'dataset' && typeof v === 'object') {
          for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      }
    }
    if (children !== undefined && children !== null) {
      const list = Array.isArray(children) ? children : [children];
      for (const c of list) {
        if (c === null || c === undefined || c === false) continue;
        if (typeof c === 'string' || typeof c === 'number') {
          node.appendChild(document.createTextNode(String(c)));
        } else {
          node.appendChild(c);
        }
      }
    }
    return node;
  }

  const activeCanvases = [];

  // Canonical 60x54 tile coordinates matching ecosystem stage (feet at y=49, shadow at y=50..51)
  const TILE_W = 60;
  const TILE_H = 54;
  const OX16 = 7;
  const OY16 = 15;
  const CROP_X = 6;
  const CROP_Y = 8;
  const CROP_W = 48;
  const CROP_H = 46;
  const GROUND_Y_IN_CROP = 50 - CROP_Y;

  const scratchTile = document.createElement('canvas');
  scratchTile.width = TILE_W;
  scratchTile.height = TILE_H;
  const scratchCtx = scratchTile.getContext('2d');

  function drawStageBackdrop(ctx, w, h, scale, mode, theme, tickIdx) {
    ctx.clearRect(0, 0, w, h);
    if (mode === 'air') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      if (theme === 'dark') {
        grad.addColorStop(0, 'rgba(30, 58, 95, 0.44)');
        grad.addColorStop(1, 'rgba(13, 18, 28, 0.10)');
      } else {
        grad.addColorStop(0, 'rgba(147, 210, 255, 0.38)');
        grad.addColorStop(1, 'rgba(241, 248, 255, 0.12)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      const drift = (tickIdx * 4) % w;
      ctx.fillStyle = theme === 'dark' ? 'rgba(166, 220, 255, 0.34)' : 'rgba(59, 130, 246, 0.25)';
      ctx.fillRect((w - drift + 12) % w, Math.round(h * 0.20), 7, 1.5);
      ctx.fillRect((w - drift + Math.round(w * 0.56)) % w, Math.round(h * 0.64), 9, 1.5);
      ctx.fillRect((w - drift + Math.round(w * 0.31)) % w, Math.round(h * 0.44), 5, 1.5);
    } else {
      const gy = GROUND_Y_IN_CROP * scale;
      ctx.fillStyle = theme === 'dark' ? 'rgba(148, 163, 184, 0.09)' : 'rgba(15, 23, 42, 0.05)';
      ctx.fillRect(0, gy, w, h - gy);
      ctx.fillStyle = theme === 'dark' ? 'rgba(148, 197, 232, 0.38)' : 'rgba(71, 85, 105, 0.34)';
      ctx.fillRect(6, gy, w - 12, Math.max(1.5, scale * 0.5));
    }
  }

  const CLIP_CYCLE_BY_POSE = Object.freeze({
    plant: 34,
    onFire: 36,
    rickroll: 40,
    butterfly: 32,
    eat: 28,
    eatFish: 26,
    letter: 26,
    catStretch: 26,
    yawnStretch: 26,
    stretch: 18,
    slashCompact: 24,
    slashPlan: 22,
    slashGoal: 22,
    slashSchedule: 20,
    slashGrill: 20,
    wave: 20,
    lookNod: 20,
    slashLearnBulb: 18,
    feedDonut: 18,
    readAlong: 18,
    yawn: 16,
  });

  function resolveWrappedClipTick(poseKey, tickIdx) {
    const safeTick = Math.max(0, Math.floor(Number(tickIdx) || 0));
    const basePose = String(poseKey || '').split(':')[0];
    const cycle = CLIP_CYCLE_BY_POSE[basePose] || 32;
    return safeTick % cycle;
  }

  function buildWorkbenchDrawOpts(species, poseKey, safeTick, localClipTick, sym, airborne) {
    const [basePose, variant = ''] = String(poseKey || 'idle').split(':', 2);
    const opts = { clipTick: localClipTick };
    if (sym) opts.sym = sym;

    if (basePose === 'idle') {
      if (variant === 'breath') {
        opts.breath = Math.floor(safeTick / 3) % 2 === 0;
      } else if (variant === 'blink') {
        const bc = safeTick % 8;
        if (bc < 2) opts.blinkStage = 'closed';
        else if (bc === 2 || bc === 7) opts.blinkStage = 'half';
      } else if (variant === 'earL' || variant === 'earR') {
        const side = variant === 'earL' ? 'L' : 'R';
        if ((safeTick % 4) < 2) {
          opts.earTwitch = side;
          opts.clawSnap = side;
        }
      } else if (variant === 'crest') {
        opts.crest = Math.floor(safeTick / 3) % 2 === 0;
      } else if (!variant) {
        if ((safeTick % 12) >= 4 && (safeTick % 12) <= 7) opts.breath = true;
        const bc = safeTick % 16;
        if (bc === 10) opts.blinkStage = 'closed';
        else if (bc === 9 || bc === 11) opts.blinkStage = 'half';
      }
    }

    if (species === 'pi') {
      opts.airborne = Boolean(airborne);
      if (airborne) opts.noShadow = true;
    }
    return opts;
  }

  function renderSpriteEntry(entry, tickIdx) {
    const { canvas, species, poseKey, airborne, sym, compact } = entry;
    const ctx = canvas.getContext('2d');
    if (!ctx || !scratchCtx) return;
    ctx.imageSmoothingEnabled = false;
    const scale = compact ? 2 : state.zoom;
    const targetW = CROP_W * scale;
    const targetH = CROP_H * scale;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      canvas.style.width = targetW + 'px';
      canvas.style.height = targetH + 'px';
    }

    const safeTick = Math.max(0, Math.floor(Number(tickIdx) || 0));
    const basePose = String(poseKey || '').split(':')[0];
    const hasStoryCycle = Object.prototype.hasOwnProperty.call(CLIP_CYCLE_BY_POSE, basePose);
    const localClipTick = resolveWrappedClipTick(poseKey, safeTick);
    const drawTick = hasStoryCycle ? localClipTick : safeTick;
    const renderPoseKey = species !== 'pi' && basePose === 'idle' ? 'idle' : poseKey;

    const backdropMode = species === 'pi' && airborne ? 'air' : 'ground';
    drawStageBackdrop(ctx, targetW, targetH, scale, backdropMode, state.theme, safeTick);

    scratchCtx.clearRect(0, 0, TILE_W, TILE_H);
    scratchCtx.imageSmoothingEnabled = false;
    const opts = buildWorkbenchDrawOpts(species, poseKey, safeTick, localClipTick, sym, airborne);

    if (species === 'pi' && PI_RIG) {
      const origin = PI_RIG.alignPrismOrigin(OX16, OY16);
      PI_RIG.drawPiHummingbird(scratchCtx, renderPoseKey, drawTick, origin.ox, origin.oy, 1, opts);
    } else if (FAITHFUL32 && DUAL_RIG) {
      FAITHFUL32.drawActorFrom16Origin(scratchCtx, species, renderPoseKey, drawTick, OX16, OY16, 1, {
        ...opts,
        rig: DUAL_RIG,
      });
    } else if (DUAL_RIG && DUAL_RIG.mascotArt) {
      DUAL_RIG.mascotArt.drawMainActor(scratchCtx, species, renderPoseKey, drawTick, OX16, OY16, 2, opts);
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(scratchTile, CROP_X, CROP_Y, CROP_W, CROP_H, 0, 0, targetW, targetH);
    ctx.restore();
  }

  function renderAllCanvases() {
    for (let i = 0; i < activeCanvases.length; i += 1) {
      renderSpriteEntry(activeCanvases[i], state.tickIdx);
    }
    const tickEl = document.getElementById('hud-tick-badge');
    if (tickEl) {
      tickEl.textContent = '帧 #' + String(state.tickIdx % 24).padStart(2, '0') + ' · 翅相 ' + (state.tickIdx % 2 === 0 ? '上扑(A)' : '下拍(B)');
    }
  }

  function makeCanvasWidget(species, poseKey, airborne, sym, compact) {
    const c = el('canvas', { className: compact ? 'mini-canvas' : 'pose-canvas' });
    const entry = { canvas: c, species, poseKey, airborne: Boolean(airborne), sym: sym || '', compact: Boolean(compact) };
    activeCanvases.push(entry);
    renderSpriteEntry(entry, state.tickIdx);
    return c;
  }

  function getAnnotationCount() {
    return Object.keys(state.annotations).length;
  }

  function updateAnnotationFab() {
    const btn = document.getElementById('fab-annotations');
    if (btn) {
      const cnt = getAnnotationCount();
      btn.textContent = '📋 批注清单 (' + cnt + ')';
      btn.classList.toggle('has-notes', cnt > 0);
    }
  }

  function openAnnotationModal(targetId, targetLabel) {
    state.editingTarget = { id: targetId, label: targetLabel };
    const existing = state.annotations[targetId] || { status: 'tweak', text: '' };
    const modal = document.getElementById('note-modal-backdrop');
    const title = document.getElementById('note-modal-title');
    const textarea = document.getElementById('note-modal-text');
    const radios = modal.querySelectorAll('button[data-status]');
    title.textContent = '标记批注 · ' + targetLabel;
    textarea.value = existing.text || '';
    modal.dataset.selectedStatus = existing.status || 'tweak';
    radios.forEach((b) => {
      b.classList.toggle('active', b.dataset.status === (existing.status || 'tweak'));
    });
    modal.classList.add('open');
    textarea.focus();
  }

  function closeAnnotationModal() {
    const modal = document.getElementById('note-modal-backdrop');
    if (modal) modal.classList.remove('open');
    state.editingTarget = null;
  }

  function statusLabel(st) {
    if (st === 'ok') return '✅ 满意';
    if (st === 'redo') return '🔄 建议重做';
    return '🔧 需微调';
  }

  function formatAnnotationsExport() {
    const keys = Object.keys(state.annotations);
    if (keys.length === 0) return '（当前暂无批注）';
    const lines = [
      '# Obsidian Prism × Orca 桌宠动作与触发条件检视批注清单',
      '生成时间: ' + new Date().toLocaleString(),
      '共 ' + keys.length + ' 条批注：',
      '',
    ];
    for (const k of keys) {
      const item = state.annotations[k];
      lines.push('- [' + statusLabel(item.status) + '] ' + item.label + ' (' + k + ')' + (item.text ? '：' + item.text : ''));
    }
    return lines.join('\\n');
  }

  function renderDrawerBody() {
    const body = document.getElementById('drawer-list');
    if (!body) return;
    body.replaceChildren();
    const keys = Object.keys(state.annotations);
    if (keys.length === 0) {
      body.appendChild(el('div', { className: 'drawer-empty', text: '点击任意动作卡片或对照表行上的「📝 标记/批注」即可记录你的修改意见，完成后点击下方按钮一键复制发给助手。' }));
      return;
    }
    for (const k of keys) {
      const item = state.annotations[k];
      body.appendChild(el('div', { className: 'drawer-item' }, [
        el('div', { className: 'drawer-item-head' }, [
          el('span', { className: 'note-status-chip st-' + (item.status || 'tweak'), text: statusLabel(item.status) }),
          el('strong', { text: item.label }),
        ]),
        item.text ? el('div', { className: 'drawer-item-text', text: item.text }) : null,
        el('div', { className: 'drawer-item-actions' }, [
          el('button', { className: 'mini-btn', text: '编辑', onClick: () => openAnnotationModal(k, item.label) }),
          el('button', { className: 'mini-btn danger', text: '删除', onClick: () => {
            delete state.annotations[k];
            saveAnnotations();
            updateAnnotationFab();
            renderDrawerBody();
            renderMainView();
          } }),
        ]),
      ]));
    }
  }

  function matchesSourceFilter(tbs) {
    if (state.sourceFilter === 'all') return true;
    if (state.sourceFilter === 'random_only') return Boolean(tbs && tbs.isRandomOnly);
    return Boolean(tbs && Array.isArray(tbs.sources) && tbs.sources.includes(state.sourceFilter));
  }

  function matchesFilters(item) {
    if (state.category !== 'all' && item.cat !== state.category) return false;
    if (!matchesSourceFilter(item.triggersBySource)) return false;
    if (state.search) {
      const q = state.search.toLowerCase();
      const tbs = item.triggersBySource || {};
      const trigBlob = [
        ...(tbs.session || []),
        ...(tbs.interaction || []),
        ...(tbs.physics || []),
        ...(tbs.random || []),
        tbs.honestNote || '',
      ].join(' ');
      const hay = (
        item.poseKey + ' ' + item.name + ' ' + item.desc + ' ' +
        item.emotionCn + ' ' + item.symCn + ' ' + item.propCn + ' ' + trigBlob
      ).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function buildSourceFilterBar(itemsForCount, isMatrix) {
    const counts = {
      all: itemsForCount.length,
      session: 0,
      interaction: 0,
      physics: 0,
      random: 0,
      random_only: 0,
    };
    for (const item of itemsForCount) {
      if (isMatrix) {
        if (counts[item.source] !== undefined) counts[item.source] += 1;
      } else {
        const tbs = item.triggersBySource;
        if (!tbs) continue;
        for (const s of tbs.sources) if (counts[s] !== undefined) counts[s] += 1;
        if (tbs.isRandomOnly) counts.random_only += 1;
      }
    }
    const defs = isMatrix
      ? [
          ['all', '全部触发源', 'src-all'],
          ['session', '🔵 会话状态触发', 'src-session'],
          ['interaction', '🟢 用户交互触发', 'src-interaction'],
          ['physics', '🟠 物理/社交自动', 'src-physics'],
          ['random', '🟣 空闲随机轮换', 'src-random'],
        ]
      : [
          ['all', '全部来源', 'src-all'],
          ['session', '🔵 会话状态触发', 'src-session'],
          ['interaction', '🟢 用户交互触发', 'src-interaction'],
          ['physics', '🟠 物理/社交自动', 'src-physics'],
          ['random', '🟣 空闲随机轮换', 'src-random'],
          ['random_only', '🎯 仅随机出现(无固定绑定)', 'src-random-only'],
        ];

    return el('div', { className: 'source-filter-bar' }, [
      el('span', { className: 'source-filter-label', text: '按触发来源筛选：' }),
      ...defs.map(([key, label, cls]) => el('button', {
        className: 'source-pill-btn ' + cls + (state.sourceFilter === key ? ' active' : ''),
        dataset: { sourceFilter: key },
        text: label + ' (' + counts[key] + ')',
        onClick: () => {
          state.sourceFilter = key;
          renderMainView();
        },
      })),
    ]);
  }

  function buildStructuredTriggersBlock(tbs) {
    const box = el('div', { className: 'trigger-box' });

    // Prominent color-coded trigger source pills
    const pillRow = el('div', { className: 'src-badges-row' });
    for (const b of (tbs.badges || [])) {
      const cls = b.text.includes('仅空闲随机') ? 'src-tag-random-only' : 'src-tag-' + b.source;
      pillRow.appendChild(el('span', { className: 'src-tag ' + cls, text: b.text }));
    }
    box.appendChild(pillRow);

    // Structured 1-line plain-Chinese explanations grouped by source
    const groups = [
      { key: 'session', label: '【会话状态】', cls: 'tg-session', lines: tbs.session || [] },
      { key: 'interaction', label: '【用户交互】', cls: 'tg-interaction', lines: tbs.interaction || [] },
      { key: 'physics', label: '【物理/社交】', cls: 'tg-physics', lines: tbs.physics || [] },
      { key: 'random', label: '【空闲随机】', cls: 'tg-random', lines: tbs.random || [] },
    ];
    const listWrap = el('div', { className: 'trigger-groups' });
    for (const g of groups) {
      if (g.lines.length === 0) continue;
      for (const line of g.lines) {
        listWrap.appendChild(el('div', { className: 'trigger-line ' + g.cls }, [
          el('span', { className: 'tg-prefix', text: g.label }),
          el('span', { className: 'tg-text', text: line }),
        ]));
      }
    }
    box.appendChild(listWrap);

    if (tbs.honestNote) {
      box.appendChild(el('div', { className: 'honest-note', text: tbs.honestNote }));
    }
    return box;
  }

  function buildPoseCard(speciesId, item, forceMode) {
    const isPi = speciesId === 'pi';
    const noteId = speciesId + ':' + item.poseKey + (forceMode === 'air' ? '@air' : forceMode === 'ground' ? '@gnd' : '');
    const noteLabel = (isPi ? '蜂鸟' : DATA.speciesInfo.find((s) => s.id === speciesId).name) + ' · ' + item.name + ' (' + item.poseKey + ')';
    const existingNote = state.annotations[noteId];

    let showCompare = forceMode === 'compare';
    let airborne = false;
    if (isPi && !showCompare) {
      if (forceMode === 'air') airborne = true;
      else if (forceMode === 'ground') airborne = false;
      else airborne = item.piStance.stance === 'air_only' || item.piStance.stance === 'dual';
    }

    const card = el('article', { className: 'pose-card' + (existingNote ? ' annotated' : '') + (showCompare ? ' compare-card' : '') });

    const badges = el('div', { className: 'card-badges' });
    if (isPi) {
      const stClass = showCompare ? 'badge-dual' : (airborne ? 'badge-air' : 'badge-ground');
      const stText = showCompare ? '🔀 空地左右对照' : (airborne ? '✈️ 空中悬停挥翅' : '🐾 地面双脚站立');
      badges.appendChild(el('span', { className: 'pill ' + stClass, text: stText }));
      if (!showCompare && item.piStance.stance === 'dual') {
        badges.appendChild(el('span', { className: 'pill badge-dual-sub', text: '支持空地双态' }));
      }
    } else {
      badges.appendChild(el('span', { className: 'pill badge-ground', text: '🐾 地面 / 攀墙' }));
    }
    badges.appendChild(el('span', { className: 'pill badge-cat', text: DATA.catLabels[item.cat] || item.cat }));
    if (existingNote) {
      badges.appendChild(el('span', { className: 'pill badge-note', text: statusLabel(existingNote.status) }));
    }
    card.appendChild(badges);

    const stageWrap = el('div', { className: showCompare ? 'stage-compare-wrap' : 'stage-wrap' });
    let singleEntry = null;
    if (showCompare) {
      const leftPose = item.poseKey === 'idle' ? 'idle:hover' : item.poseKey;
      const leftBox = el('div', { className: 'compare-pane air-pane' }, [
        el('div', { className: 'compare-pane-label', text: item.poseKey === 'idle' ? '✈️ 空中默认（悬停挥翅）' : '✈️ 空中悬停挥翅' }),
        makeCanvasWidget('pi', leftPose, true, '', false),
      ]);
      const rightBox = el('div', { className: 'compare-pane gnd-pane' }, [
        el('div', { className: 'compare-pane-label', text: item.poseKey === 'idle' ? '🐾 地面默认（双脚站立）' : '🐾 地面双脚站立' }),
        makeCanvasWidget('pi', item.poseKey, false, '', false),
      ]);
      stageWrap.appendChild(leftBox);
      stageWrap.appendChild(rightBox);
    } else {
      const canvasEl = makeCanvasWidget(speciesId, item.poseKey, airborne, '', false);
      singleEntry = activeCanvases[activeCanvases.length - 1];
      stageWrap.appendChild(canvasEl);
    }
    card.appendChild(stageWrap);

    card.appendChild(el('div', { className: 'card-title-row' }, [
      el('h3', { className: 'card-title', text: (item.emoji ? item.emoji + ' ' : '') + item.name }),
      el('code', { className: 'pose-key', title: '批注索引编号', text: item.poseKey }),
    ]));

    if (item.desc) {
      card.appendChild(el('p', { className: 'card-desc', text: item.desc }));
    }

    // 4-Source structured trigger conditions block
    card.appendChild(buildStructuredTriggersBlock(item.triggersBySource));

    if (isPi && item.piStance && item.piStance.note) {
      card.appendChild(el('div', { className: 'stance-note', text: item.piStance.note }));
    }

    const metaRow = el('div', { className: 'meta-tags' }, [
      el('span', { className: 'meta-tag', text: '情绪：' + item.emotionCn }),
      item.sym ? el('span', { className: 'meta-tag', text: '头顶符号：' + item.symCn }) : null,
      item.propCn ? el('span', { className: 'meta-tag', text: '道具：' + item.propCn }) : null,
    ]);
    card.appendChild(metaRow);

    const actions = el('div', { className: 'card-actions' });
    if (isPi && !showCompare && item.piStance.stance === 'dual') {
      const toggleBtn = el('button', {
        className: 'card-btn stance-toggle-btn',
        text: airborne ? '🐾 切到地面双脚站' : '✈️ 切到空中悬停挥翅',
        onClick: () => {
          airborne = !airborne;
          singleEntry.airborne = airborne;
          renderSpriteEntry(singleEntry, state.tickIdx);
          const pill = card.querySelector('.card-badges .pill');
          if (pill) {
            pill.className = 'pill ' + (airborne ? 'badge-air' : 'badge-ground');
            pill.textContent = airborne ? '✈️ 空中悬停挥翅' : '🐾 地面双脚站立';
          }
          toggleBtn.textContent = airborne ? '🐾 切到地面双脚站' : '✈️ 切到空中悬停挥翅';
        },
      });
      actions.appendChild(toggleBtn);
    }
    actions.appendChild(el('button', {
      className: 'card-btn note-btn' + (existingNote ? ' active' : ''),
      text: existingNote ? '📝 修改批注' : '📝 标记/批注',
      onClick: () => openAnnotationModal(noteId, noteLabel),
    }));
    card.appendChild(actions);

    return card;
  }

  function buildSummaryStrip() {
    const cards = [
      { key: 'session', cls: 'sum-session', icon: '🔵', title: '会话状态触发', line: '干活工具、斜杠指令、审批、报错与完成庆祝强绑定（首拍 100% 必出，持续工作第 2 拍起池内轮换）' },
      { key: 'interaction', cls: 'sum-interaction', icon: '🟢', title: '用户交互触发', line: '仅你主动操作时立刻出：点击/双击摸头、双击叠叠乐波浪跳、拖起拎高、叠顶平衡、抛投缓冲' },
      { key: 'physics', cls: 'sum-physics', icon: '🟠', title: '物理/社交自动', line: '日常走动巡航、狭路跳越/错身避让、两宠偶遇（同伴 75% / 路人 25%）、派发子助手与进出场' },
      { key: 'random', cls: 'sum-random', icon: '🟣', title: '空闲随机轮换', line: '仅阅后漫游停顿、边框小憩或常驻待命时防连播加权随机抽（含干饭/咖啡/种花，夜间 21–06 点加权睡饮）' },
    ];
    return el('section', { className: 'summary-strip', id: 'trigger-summary-strip' }, cards.map((c) => el('button', {
      className: 'summary-card ' + c.cls + (state.sourceFilter === c.key ? ' active' : ''),
      onClick: () => {
        state.sourceFilter = state.sourceFilter === c.key ? 'all' : c.key;
        renderMainView();
      },
    }, [
      el('div', { className: 'sum-head' }, [
        el('span', { className: 'sum-icon', text: c.icon }),
        el('strong', { text: c.title }),
      ]),
      el('div', { className: 'sum-line', text: c.line }),
    ])));
  }

  function renderSpeciesView(speciesId) {
    const container = document.getElementById('main-content');
    container.replaceChildren();
    activeCanvases.length = 0;

    container.appendChild(buildSummaryStrip());

    const info = DATA.speciesInfo.find((s) => s.id === speciesId);
    const allItems = DATA.posesBySpecies[speciesId] || [];

    const banner = el('section', { className: 'species-banner' }, [
      el('div', { className: 'banner-main' }, [
        el('div', { className: 'banner-title-row' }, [
          el('h2', { text: info.name }),
          el('span', { className: 'banner-agent', text: info.agent }),
          el('span', { className: 'banner-badge', text: info.badge }),
        ]),
        el('p', { className: 'banner-desc', text: info.desc }),
      ]),
      speciesId === 'pi' ? el('div', { className: 'pi-subfilters' }, [
        ['all', '全部动作 (' + allItems.length + ')'],
        ['air', '✈️ 空中悬停挥翅 (' + DATA.piAirCount + ')'],
        ['ground', '🐾 地面双脚站立 (' + allItems.filter((x) => x.piStance.groundSupported).length + ')'],
        ['compare', '🔀 同动作空地左右对比 (' + (allItems.filter((x) => x.piStance.stance === 'dual').length + 1) + ')'],
      ].map(([key, label]) => el('button', {
        className: 'subfilter-btn' + (state.piSubFilter === key ? ' active' : ''),
        text: label,
        onClick: () => {
          state.piSubFilter = key;
          renderMainView();
        },
      }))) : null,
    ]);
    container.appendChild(banner);

    // Apply Pi sub-filter first so source filter counts match current stance pool
    let stancePool = allItems;
    let forceMode = null;
    if (speciesId === 'pi') {
      if (state.piSubFilter === 'air') {
        stancePool = allItems.filter((x) => x.piStance.airSupported);
        forceMode = 'air';
      } else if (state.piSubFilter === 'ground') {
        stancePool = allItems.filter((x) => x.piStance.groundSupported);
        forceMode = 'ground';
      } else if (state.piSubFilter === 'compare') {
        stancePool = allItems.filter((x) => x.piStance.stance === 'dual' || x.poseKey === 'idle');
        forceMode = 'compare';
      }
    }

    // Prominent 4-source + random-only filter bar right above pose grid!
    container.appendChild(buildSourceFilterBar(stancePool, false));

    const items = stancePool.filter(matchesFilters);
    const summaryBar = el('div', { className: 'result-summary', text: '当前展示 ' + items.length + ' 个动作' + (speciesId === 'pi' && state.piSubFilter === 'compare' ? '（左：空中悬停挥翅 · 右：地面双脚站立）' : '') });
    container.appendChild(summaryBar);

    if (items.length === 0) {
      container.appendChild(el('div', { className: 'empty-state', text: '没有匹配当前触发来源或筛选条件的动作，可点击「全部来源 / 全部分类」或清空搜索框。' }));
      return;
    }

    const grid = el('div', { className: forceMode === 'compare' ? 'pose-grid compare-grid' : 'pose-grid' });
    for (const item of items) {
      grid.appendChild(buildPoseCard(speciesId, item, forceMode));
    }
    container.appendChild(grid);
  }

  function renderTriggerMatrixView() {
    const container = document.getElementById('main-content');
    container.replaceChildren();
    activeCanvases.length = 0;

    container.appendChild(buildSummaryStrip());

    container.appendChild(el('section', { className: 'species-banner' }, [
      el('div', { className: 'banner-main' }, [
        el('div', { className: 'banner-title-row' }, [
          el('h2', { text: '🎯 触发条件全景对照表（按 4 大触发来源分组 · 5 只桌宠实时同步）' }),
          el('span', { className: 'banner-badge', text: DATA.triggerMatrix.length + ' 个真实触发场景' }),
        ]),
        el('p', { className: 'banner-desc', text: '每一行均严格对应真实运行规则并标明「触发方式 / 概率」：一眼看清哪些动作是会话状态必出、哪些需要你鼠标交互、哪些靠物理/社交自动触发、哪些仅在空闲时随机抽到。点击小画布下方的标签可切换预览该池里的其他备选动作。' }),
      ]),
    ]));

    container.appendChild(buildSourceFilterBar(DATA.triggerMatrix, true));

    const q = state.search.trim().toLowerCase();
    const rows = DATA.triggerMatrix.filter((r) => {
      if (state.sourceFilter !== 'all' && state.sourceFilter !== 'random_only' && r.source !== state.sourceFilter) return false;
      if (state.sourceFilter === 'random_only' && r.source !== 'random') return false;
      if (!q) return true;
      const allRowPoses = [...r.piAir, ...r.piGround, ...r.cat, ...r.dragon, ...r.clawd, ...r.whale];
      const cnNames = allRowPoses.map((p) => (DATA.poseNames && DATA.poseNames[p]) || p);
      const hay = (r.group + ' ' + r.title + ' ' + r.condition + ' ' + r.probBadge + ' ' + allRowPoses.join(' ') + ' ' + cnNames.join(' ')).toLowerCase();
      return hay.includes(q);
    });

    const cols = [
      { key: 'piAir', species: 'pi', airborne: true, title: '🐦 蜂鸟（空中）' },
      { key: 'piGround', species: 'pi', airborne: false, title: '🐾 蜂鸟（地面）' },
      { key: 'cat', species: 'cat', airborne: false, title: '🐱 小紫猫' },
      { key: 'dragon', species: 'dragon', airborne: false, title: '🐉 小白龙' },
      { key: 'clawd', species: 'clawd', airborne: false, title: '🦀 小螃蟹' },
      { key: 'whale', species: 'whale', airborne: false, title: '🐋 蓝鲸' },
    ];

    const tableWrap = el('div', { className: 'matrix-wrap' });
    const table = el('table', { className: 'matrix-table' });
    const thead = el('thead', null, el('tr', null, [
      el('th', { className: 'col-scenario', text: '触发场景、真实条件与概率' }),
      ...cols.map((c) => el('th', { text: c.title })),
      el('th', { className: 'col-action', text: '批注' }),
    ]));
    table.appendChild(thead);

    const tbody = el('tbody');
    let lastGroup = '';
    for (const row of rows) {
      if (row.group !== lastGroup) {
        lastGroup = row.group;
        tbody.appendChild(el('tr', { className: 'matrix-group-row mg-' + row.source }, [
          el('td', { colSpan: cols.length + 2, text: row.group }),
        ]));
      }
      const tr = el('tr', { className: 'matrix-row' });
      tr.appendChild(el('td', { className: 'cell-scenario' }, [
        el('div', { className: 'sc-head-row' }, [
          el('span', { className: 'prob-badge src-tag-' + row.source, text: row.probBadge }),
        ]),
        el('div', { className: 'sc-title', text: row.title }),
        el('div', { className: 'sc-cond', text: row.condition }),
      ]));

      for (const col of cols) {
        const pool = row[col.key] || ['idle'];
        const selKey = row.id + ':' + col.key;
        const idx = state.matrixSelections[selKey] || 0;
        const activePose = pool[idx % pool.length];
        const cellCanvas = makeCanvasWidget(col.species, activePose, col.airborne, row.sym, true);
        const canvasEntry = activeCanvases[activeCanvases.length - 1];

        const chips = el('div', { className: 'pool-chips' }, pool.map((p, pIdx) => {
          const cnName = (DATA.poseNames && DATA.poseNames[p]) || p;
          return el('button', {
            className: 'pool-chip' + (pIdx === (idx % pool.length) ? ' active' : ''),
            text: cnName,
            title: cnName + ' (' + p + ') · 点击切换预览',
            onClick: (ev) => {
              state.matrixSelections[selKey] = pIdx;
              canvasEntry.poseKey = p;
              renderSpriteEntry(canvasEntry, state.tickIdx);
              const parent = ev.currentTarget.parentElement;
              if (parent) {
                parent.querySelectorAll('.pool-chip').forEach((b, bi) => b.classList.toggle('active', bi === pIdx));
              }
            },
          });
        }));

        tr.appendChild(el('td', { className: 'cell-pet' + (col.airborne ? ' cell-air' : '') }, [
          el('div', { className: 'cell-pet-inner' }, [cellCanvas, chips]),
        ]));
      }

      const noteId = 'trigger:' + row.id;
      const existing = state.annotations[noteId];
      tr.appendChild(el('td', { className: 'cell-action' }, [
        el('button', {
          className: 'mini-btn' + (existing ? ' active' : ''),
          text: existing ? statusLabel(existing.status) : '📝 批注',
          onClick: () => openAnnotationModal(noteId, '触发场景 · ' + row.title),
        }),
      ]));
      tbody.appendChild(tr);
    }

    table.appendChild(tbody);
    tableWrap.appendChild(table);
    container.appendChild(tableWrap);
  }

  function renderMainView() {
    if (state.tab === 'triggers') {
      renderTriggerMatrixView();
    } else {
      renderSpeciesView(state.tab);
    }
    document.querySelectorAll('.top-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === state.tab);
    });
    document.querySelectorAll('.cat-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.cat === state.category);
    });
    const catBar = document.getElementById('cat-filter-bar');
    if (catBar) catBar.style.display = state.tab === 'triggers' ? 'none' : 'flex';
  }

  function buildChrome() {
    const root = document.getElementById('app');
    root.replaceChildren();

    const header = el('header', { className: 'topbar' }, [
      el('div', { className: 'topbar-head' }, [
        el('div', { className: 'brand' }, [
          el('h1', { text: 'Obsidian Prism × Orca · 桌宠全动作与触发条件检视台' }),
          el('div', { className: 'brand-meta' }, [
            el('span', { className: 'meta-pill', text: '5 只桌宠全量收录 · 4 大触发源标注' }),
            el('span', { className: 'meta-pill accent', text: '蜂鸟空地双姿态 · ' + DATA.piAirCount + ' 空中 / ' + DATA.posesBySpecies.pi.filter((x) => x.piStance.groundSupported).length + ' 地面' }),
            el('span', { className: 'meta-pill', id: 'hud-tick-badge', text: '帧 #00 · 翅相 上扑(A)' }),
          ]),
        ]),
        el('div', { className: 'controls-group' }, [
          el('button', {
            id: 'btn-theme',
            className: 'ctrl-btn',
            text: state.theme === 'dark' ? '☀️ 晶莹浅色' : '🌙 黑曜深色',
            onClick: () => {
              state.theme = state.theme === 'dark' ? 'light' : 'dark';
              document.documentElement.dataset.theme = state.theme;
              document.getElementById('btn-theme').textContent = state.theme === 'dark' ? '☀️ 晶莹浅色' : '🌙 黑曜深色';
              renderAllCanvases();
            },
          }),
          el('button', {
            id: 'btn-play',
            className: 'ctrl-btn primary',
            text: '⏸ 暂停',
            onClick: () => {
              state.playing = !state.playing;
              document.getElementById('btn-play').textContent = state.playing ? '⏸ 暂停' : '▶ 播放';
            },
          }),
          el('button', {
            className: 'ctrl-btn',
            text: '⏭ 单帧步进',
            title: '逐帧观察翅膀上扑/下拍与双脚交替',
            onClick: () => {
              state.playing = false;
              document.getElementById('btn-play').textContent = '▶ 播放';
              state.tickIdx += 1;
              renderAllCanvases();
            },
          }),
          el('div', { className: 'seg-group', title: '播放倍速' }, [0.25, 0.5, 1].map((sp) => el('button', {
            className: 'seg-btn' + (state.speed === sp ? ' active' : ''),
            dataset: { speed: sp },
            text: sp + '×',
            onClick: (ev) => {
              state.speed = sp;
              ev.currentTarget.parentElement.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.speed) === sp));
            },
          }))),
          el('div', { className: 'seg-group', title: '像素缩放倍率' }, [2, 3, 4].map((zm) => el('button', {
            className: 'seg-btn' + (state.zoom === zm ? ' active' : ''),
            dataset: { zoom: zm },
            text: zm + '× 放大',
            onClick: (ev) => {
              state.zoom = zm;
              ev.currentTarget.parentElement.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.zoom) === zm));
              renderAllCanvases();
            },
          }))),
        ]),
      ]),

      el('nav', { className: 'tabs-bar' }, [
        ['pi', '🐦 蜂鸟 Pi · 双姿态'],
        ['cat', '🐱 小紫猫 Cat'],
        ['dragon', '🐉 小白龙 Dragon'],
        ['clawd', '🦀 小螃蟹 Clawd'],
        ['whale', '🐋 蓝鲸 Whale'],
        ['triggers', '🎯 触发条件全景对照表'],
      ].map(([tabKey, label]) => el('button', {
        className: 'top-tab' + (state.tab === tabKey ? ' active' : ''),
        dataset: { tab: tabKey },
        text: label,
        onClick: () => {
          state.tab = tabKey;
          if (tabKey === 'triggers' && state.sourceFilter === 'random_only') state.sourceFilter = 'all';
          renderMainView();
        },
      }))),

      el('div', { className: 'filter-row' }, [
        el('div', { id: 'cat-filter-bar', className: 'cat-chips' }, Object.entries(DATA.catLabels).map(([ck, cl]) => el('button', {
          className: 'cat-chip' + (state.category === ck ? ' active' : ''),
          dataset: { cat: ck },
          text: cl,
          onClick: () => {
            state.category = ck;
            renderMainView();
          },
        }))),
        el('input', {
          id: 'search-input',
          className: 'search-input',
          type: 'search',
          placeholder: '🔍 搜索动作名、触发条件、随机/交互/报错/叠叠乐/夜间…',
          onInput: (ev) => {
            state.search = ev.currentTarget.value || '';
            renderMainView();
          },
        }),
      ]),
    ]);
    root.appendChild(header);

    root.appendChild(el('main', { id: 'main-content', className: 'main-content' }));

    root.appendChild(el('button', {
      id: 'fab-annotations',
      className: 'fab-annotations',
      text: '📋 批注清单 (0)',
      onClick: () => {
        state.drawerOpen = !state.drawerOpen;
        document.getElementById('note-drawer').classList.toggle('open', state.drawerOpen);
        renderDrawerBody();
      },
    }));

    const drawer = el('aside', { id: 'note-drawer', className: 'note-drawer' }, [
      el('div', { className: 'drawer-header' }, [
        el('h3', { text: '📝 我的检视批注清单' }),
        el('button', { className: 'mini-btn', text: '关闭', onClick: () => {
          state.drawerOpen = false;
          drawer.classList.remove('open');
        } }),
      ]),
      el('div', { id: 'drawer-list', className: 'drawer-list' }),
      el('div', { className: 'drawer-footer' }, [
        el('button', {
          id: 'btn-export-notes',
          className: 'ctrl-btn primary full-w',
          text: '📋 导出全部批注（一键复制）',
          onClick: async () => {
            const text = formatAnnotationsExport();
            let copied = false;
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
                copied = true;
              }
            } catch {}
            if (!copied) {
              const ta = el('textarea', { style: { position: 'fixed', left: '-9999px', top: '0' } });
              ta.value = text;
              document.body.appendChild(ta);
              ta.select();
              try { document.execCommand('copy'); copied = true; } catch {}
              ta.remove();
            }
            const btn = document.getElementById('btn-export-notes');
            btn.textContent = copied ? '✅ 已复制到剪贴板！' : '已生成（请查看导出框）';
            setTimeout(() => { btn.textContent = '📋 导出全部批注（一键复制）'; }, 1800);
          },
        }),
        el('button', {
          className: 'ctrl-btn full-w',
          text: '清空全部批注',
          onClick: () => {
            state.annotations = {};
            saveAnnotations();
            updateAnnotationFab();
            renderDrawerBody();
            renderMainView();
          },
        }),
      ]),
    ]);
    root.appendChild(drawer);

    const modalBackdrop = el('div', { id: 'note-modal-backdrop', className: 'modal-backdrop' }, [
      el('div', { className: 'modal-card' }, [
        el('h3', { id: 'note-modal-title', text: '标记批注' }),
        el('div', { className: 'modal-status-row' }, [
          ['ok', '✅ 满意'],
          ['tweak', '🔧 需微调'],
          ['redo', '🔄 建议重做'],
        ].map(([st, label]) => el('button', {
          className: 'status-opt',
          dataset: { status: st },
          text: label,
          onClick: () => {
            modalBackdrop.dataset.selectedStatus = st;
            modalBackdrop.querySelectorAll('.status-opt').forEach((b) => b.classList.toggle('active', b.dataset.status === st));
          },
        }))),
        el('textarea', { id: 'note-modal-text', className: 'modal-textarea', rows: 4, placeholder: '写下具体修改建议（例如：希望这个动作改成某种触发条件、动作幅度微调等）…' }),
        el('div', { className: 'modal-footer' }, [
          el('button', { className: 'ctrl-btn', text: '取消', onClick: closeAnnotationModal }),
          el('button', {
            className: 'ctrl-btn primary',
            text: '保存批注',
            onClick: () => {
              if (!state.editingTarget) return;
              const status = modalBackdrop.dataset.selectedStatus || 'tweak';
              const text = (document.getElementById('note-modal-text').value || '').trim();
              state.annotations[state.editingTarget.id] = {
                status,
                text,
                label: state.editingTarget.label,
                updatedAt: new Date().toISOString(),
              };
              saveAnnotations();
              updateAnnotationFab();
              renderDrawerBody();
              closeAnnotationModal();
              renderMainView();
            },
          }),
        ]),
      ]),
    ]);
    modalBackdrop.addEventListener('click', (ev) => {
      if (ev.target === modalBackdrop) closeAnnotationModal();
    });
    root.appendChild(modalBackdrop);
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (state.playing) {
      state.tickFloat += dt * 8 * state.speed;
      const nextTick = Math.floor(state.tickFloat);
      if (nextTick !== state.tickIdx) {
        state.tickIdx = nextTick;
        renderAllCanvases();
      }
    }
    requestAnimationFrame(loop);
  }

  window.__ALL_MASCOTS_WORKBENCH__ = {
    CLIP_CYCLE_BY_POSE,
    resolveWrappedClipTick,
    renderSpriteEntry,
    setTick(n) {
      state.playing = false;
      state.tickIdx = Math.max(0, Math.floor(Number(n) || 0));
      state.tickFloat = state.tickIdx;
      renderAllCanvases();
    },
    setPlaying(flag) {
      state.playing = Boolean(flag);
    },
    getActiveCanvases() {
      return activeCanvases;
    },
    getState() {
      return state;
    },
  };

  loadAnnotations();
  document.documentElement.dataset.theme = state.theme;
  buildChrome();
  updateAnnotationFab();
  renderMainView();
  requestAnimationFrame(loop);
})();
`;

const styles = `
:root, :root[data-theme="dark"] {
  --bg: #0b0e14;
  --bg-elev: #131924;
  --bg-card: #161d2b;
  --bg-stage: #0e1420;
  --border: rgba(148, 163, 184, 0.16);
  --border-strong: rgba(91, 164, 207, 0.42);
  --text: #eef2f8;
  --text-muted: #94a3b8;
  --accent: #5ba4cf;
  --accent-soft: rgba(91, 164, 207, 0.16);
  --air-bg: rgba(56, 189, 248, 0.16);
  --air-fg: #7dd3fc;
  --gnd-bg: rgba(52, 211, 153, 0.16);
  --gnd-fg: #6ee7b7;
  --dual-bg: rgba(167, 139, 250, 0.18);
  --dual-fg: #c4b5fd;
  --warn-bg: rgba(251, 191, 36, 0.18);
  --warn-fg: #fcd34d;

  /* 4 Trigger Source Colors */
  --src-session-bg: rgba(59, 130, 246, 0.18);
  --src-session-bd: rgba(96, 165, 250, 0.45);
  --src-session-fg: #93c5fd;

  --src-interaction-bg: rgba(16, 185, 129, 0.18);
  --src-interaction-bd: rgba(52, 211, 153, 0.45);
  --src-interaction-fg: #6ee7b7;

  --src-physics-bg: rgba(249, 115, 22, 0.18);
  --src-physics-bd: rgba(251, 146, 60, 0.48);
  --src-physics-fg: #fdba74;

  --src-random-bg: rgba(168, 85, 247, 0.18);
  --src-random-bd: rgba(192, 132, 252, 0.48);
  --src-random-fg: #d8b4fe;

  --shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
}
:root[data-theme="light"] {
  --bg: #f3f6fb;
  --bg-elev: #ffffff;
  --bg-card: #ffffff;
  --bg-stage: #f6f9fe;
  --border: rgba(15, 23, 42, 0.11);
  --border-strong: rgba(37, 99, 235, 0.38);
  --text: #111827;
  --text-muted: #4b5563;
  --accent: #2563eb;
  --accent-soft: rgba(37, 99, 235, 0.10);
  --air-bg: rgba(14, 165, 233, 0.14);
  --air-fg: #0369a1;
  --gnd-bg: rgba(16, 185, 129, 0.14);
  --gnd-fg: #047857;
  --dual-bg: rgba(124, 58, 237, 0.12);
  --dual-fg: #6d28d9;
  --warn-bg: rgba(245, 158, 11, 0.16);
  --warn-fg: #b45309;

  --src-session-bg: rgba(37, 99, 235, 0.12);
  --src-session-bd: rgba(37, 99, 235, 0.36);
  --src-session-fg: #1d4ed8;

  --src-interaction-bg: rgba(5, 150, 105, 0.12);
  --src-interaction-bd: rgba(5, 150, 105, 0.36);
  --src-interaction-fg: #047857;

  --src-physics-bg: rgba(234, 88, 12, 0.12);
  --src-physics-bd: rgba(234, 88, 12, 0.36);
  --src-physics-fg: #c2410c;

  --src-random-bg: rgba(147, 51, 234, 0.12);
  --src-random-bd: rgba(147, 51, 234, 0.36);
  --src-random-fg: #7e22ce;

  --shadow: 0 8px 24px rgba(15, 23, 42, 0.07);
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.45;
}
.topbar {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--bg-elev);
  border-bottom: 1px solid var(--border);
  box-shadow: var(--shadow);
  padding: 11px 20px 10px;
}
.topbar-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px 16px;
}
.brand h1 { margin: 0; font-size: 17.5px; font-weight: 700; letter-spacing: 0.2px; }
.brand-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.meta-pill {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--bg-stage);
  border: 1px solid var(--border);
  color: var(--text-muted);
}
.meta-pill.accent {
  background: var(--accent-soft);
  border-color: var(--border-strong);
  color: var(--accent);
  font-weight: 600;
}
.controls-group { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
.ctrl-btn, .seg-btn, .top-tab, .cat-chip, .subfilter-btn, .card-btn, .mini-btn, .pool-chip, .status-opt, .source-pill-btn {
  cursor: pointer;
  font: inherit;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-stage);
  color: var(--text);
  transition: background 120ms ease, border-color 120ms ease;
}
.ctrl-btn { padding: 5px 10px; font-size: 12px; font-weight: 600; }
.ctrl-btn:hover, .subfilter-btn:hover, .card-btn:hover { border-color: var(--border-strong); }
.ctrl-btn.primary { background: var(--accent); color: #fff; border-color: transparent; }
.seg-group { display: inline-flex; border-radius: 8px; overflow: hidden; border: 1px solid var(--border); }
.seg-btn { border: 0; border-radius: 0; padding: 5px 9px; font-size: 12px; }
.seg-btn.active { background: var(--accent); color: #fff; font-weight: 600; }
.tabs-bar { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
.top-tab { padding: 6px 13px; font-size: 13px; font-weight: 600; }
.top-tab.active { background: var(--accent); color: #fff; border-color: transparent; }
.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  margin-top: 8px;
}
.cat-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.cat-chip { padding: 4px 10px; font-size: 12px; border-radius: 999px; }
.cat-chip.active { background: var(--accent-soft); border-color: var(--border-strong); color: var(--accent); font-weight: 600; }
.search-input {
  flex: 1 1 260px;
  max-width: 440px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-stage);
  color: var(--text);
  font-size: 12.5px;
  outline: none;
}
.search-input:focus { border-color: var(--accent); }
.main-content {
  max-width: 1620px;
  margin: 0 auto;
  padding: 14px 20px 88px;
}

/* 4-Card Summary Strip */
.summary-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
@media (max-width: 1080px) {
  .summary-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.summary-card {
  cursor: pointer;
  text-align: left;
  font: inherit;
  color: var(--text);
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 11px;
  padding: 9px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  transition: border-color 120ms ease, background 120ms ease;
}
.summary-card.sum-session { border-left: 3.5px solid var(--src-session-fg); }
.summary-card.sum-interaction { border-left: 3.5px solid var(--src-interaction-fg); }
.summary-card.sum-physics { border-left: 3.5px solid var(--src-physics-fg); }
.summary-card.sum-random { border-left: 3.5px solid var(--src-random-fg); }
.summary-card.sum-session.active { background: var(--src-session-bg); border-color: var(--src-session-bd); }
.summary-card.sum-interaction.active { background: var(--src-interaction-bg); border-color: var(--src-interaction-bd); }
.summary-card.sum-physics.active { background: var(--src-physics-bg); border-color: var(--src-physics-bd); }
.summary-card.sum-random.active { background: var(--src-random-bg); border-color: var(--src-random-bd); }
.sum-head { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.sum-line { font-size: 11.5px; color: var(--text-muted); line-height: 1.38; }

/* Trigger Source Filter Bar */
.source-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 9px 12px;
  margin-bottom: 12px;
}
.source-filter-label { font-size: 12px; font-weight: 700; color: var(--text-muted); margin-right: 2px; }
.source-pill-btn { padding: 5px 11px; font-size: 12px; font-weight: 600; border-radius: 999px; }
.source-pill-btn.src-all.active { background: var(--accent); color: #fff; border-color: transparent; }
.source-pill-btn.src-session { border-color: var(--src-session-bd); color: var(--src-session-fg); }
.source-pill-btn.src-session.active { background: var(--src-session-bg); box-shadow: inset 0 0 0 1px var(--src-session-fg); }
.source-pill-btn.src-interaction { border-color: var(--src-interaction-bd); color: var(--src-interaction-fg); }
.source-pill-btn.src-interaction.active { background: var(--src-interaction-bg); box-shadow: inset 0 0 0 1px var(--src-interaction-fg); }
.source-pill-btn.src-physics { border-color: var(--src-physics-bd); color: var(--src-physics-fg); }
.source-pill-btn.src-physics.active { background: var(--src-physics-bg); box-shadow: inset 0 0 0 1px var(--src-physics-fg); }
.source-pill-btn.src-random, .source-pill-btn.src-random-only { border-color: var(--src-random-bd); color: var(--src-random-fg); }
.source-pill-btn.src-random.active, .source-pill-btn.src-random-only.active { background: var(--src-random-bg); box-shadow: inset 0 0 0 1px var(--src-random-fg); }

.species-banner {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 13px;
  padding: 12px 16px;
  margin-bottom: 10px;
  box-shadow: var(--shadow);
}
.banner-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.banner-title-row h2 { margin: 0; font-size: 16.5px; }
.banner-agent { font-size: 12px; padding: 2px 8px; border-radius: 6px; background: var(--bg-stage); color: var(--text-muted); border: 1px solid var(--border); }
.banner-badge { font-size: 12px; padding: 2px 9px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.banner-desc { margin: 5px 0 0; font-size: 12.5px; color: var(--text-muted); }
.pi-subfilters { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
.subfilter-btn { padding: 6px 12px; font-size: 12px; font-weight: 600; border-radius: 999px; }
.subfilter-btn.active { background: var(--accent); color: #fff; border-color: transparent; }
.result-summary { font-size: 12px; color: var(--text-muted); margin: 0 2px 10px; }

.pose-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 14px;
}
.pose-grid.compare-grid {
  grid-template-columns: repeat(auto-fill, minmax(440px, 1fr));
}
.pose-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-shadow: var(--shadow);
}
.pose-card.annotated {
  border-color: var(--warn-fg);
  box-shadow: 0 0 0 1px var(--warn-fg), var(--shadow);
}
.card-badges { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
.pill { font-size: 11px; padding: 2px 8px; border-radius: 999px; font-weight: 600; }
.badge-air { background: var(--air-bg); color: var(--air-fg); }
.badge-ground { background: var(--gnd-bg); color: var(--gnd-fg); }
.badge-dual, .badge-dual-sub { background: var(--dual-bg); color: var(--dual-fg); }
.badge-cat { background: var(--bg-stage); color: var(--text-muted); border: 1px solid var(--border); font-weight: 500; }
.badge-note { background: var(--warn-bg); color: var(--warn-fg); }
.stage-wrap {
  background: var(--bg-stage);
  border: 1px solid var(--border);
  border-radius: 10px;
  min-height: 126px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  overflow: hidden;
}
.stage-compare-wrap { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.compare-pane {
  background: var(--bg-stage);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.compare-pane.air-pane { border-color: rgba(56, 189, 248, 0.35); }
.compare-pane.gnd-pane { border-color: rgba(52, 211, 153, 0.35); }
.compare-pane-label { font-size: 11px; font-weight: 600; color: var(--text-muted); }
.pose-canvas, .mini-canvas { image-rendering: pixelated; display: block; border-radius: 6px; }
.card-title-row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.card-title { margin: 0; font-size: 14.5px; font-weight: 700; }
.pose-key {
  font-family: Consolas, "Cascadia Code", monospace;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 6px;
  background: var(--bg-stage);
  border: 1px solid var(--border);
  color: var(--text-muted);
}
.card-desc { margin: 0; font-size: 12px; color: var(--text-muted); }

/* 4-Source Trigger Box on Cards */
.trigger-box {
  background: var(--bg-stage);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 8px 9px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.src-badges-row { display: flex; flex-wrap: wrap; gap: 5px; }
.src-tag, .prob-badge {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid transparent;
}
.src-tag-session { background: var(--src-session-bg); border-color: var(--src-session-bd); color: var(--src-session-fg); }
.src-tag-interaction { background: var(--src-interaction-bg); border-color: var(--src-interaction-bd); color: var(--src-interaction-fg); }
.src-tag-physics { background: var(--src-physics-bg); border-color: var(--src-physics-bd); color: var(--src-physics-fg); }
.src-tag-random, .src-tag-random-only { background: var(--src-random-bg); border-color: var(--src-random-bd); color: var(--src-random-fg); }
.trigger-groups { display: flex; flex-direction: column; gap: 4px; }
.trigger-line { font-size: 11.5px; line-height: 1.42; color: var(--text); }
.tg-prefix { font-weight: 700; margin-right: 2px; }
.tg-session .tg-prefix { color: var(--src-session-fg); }
.tg-interaction .tg-prefix { color: var(--src-interaction-fg); }
.tg-physics .tg-prefix { color: var(--src-physics-fg); }
.tg-random .tg-prefix { color: var(--src-random-fg); }
.honest-note {
  font-size: 11px;
  color: var(--warn-fg);
  background: var(--warn-bg);
  border-radius: 6px;
  padding: 4px 7px;
  line-height: 1.38;
}

.stance-note {
  font-size: 11.5px;
  color: var(--text-muted);
  border-left: 2.5px solid var(--accent);
  padding-left: 8px;
}
.meta-tags { display: flex; flex-wrap: wrap; gap: 5px; }
.meta-tag { font-size: 11px; padding: 2px 7px; border-radius: 6px; background: var(--bg-stage); color: var(--text-muted); }
.card-actions { display: flex; gap: 6px; margin-top: auto; padding-top: 4px; }
.card-btn { flex: 1; padding: 6px 8px; font-size: 12px; font-weight: 600; }
.card-btn.note-btn.active { background: var(--warn-bg); color: var(--warn-fg); border-color: var(--warn-fg); }

/* Trigger Matrix Table */
.matrix-wrap {
  overflow-x: auto;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 14px;
  box-shadow: var(--shadow);
}
.matrix-table { width: 100%; border-collapse: collapse; font-size: 12px; min-width: 1100px; }
.matrix-table th {
  position: sticky;
  top: 0;
  background: var(--bg-elev);
  padding: 10px 8px;
  border-bottom: 1px solid var(--border);
  text-align: center;
  font-weight: 700;
}
.matrix-table th.col-scenario { text-align: left; padding-left: 14px; width: 295px; }
.matrix-group-row td {
  font-weight: 700;
  font-size: 13px;
  padding: 9px 14px;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
}
.matrix-group-row.mg-session td { background: var(--src-session-bg); color: var(--src-session-fg); }
.matrix-group-row.mg-interaction td { background: var(--src-interaction-bg); color: var(--src-interaction-fg); }
.matrix-group-row.mg-physics td { background: var(--src-physics-bg); color: var(--src-physics-fg); }
.matrix-group-row.mg-random td { background: var(--src-random-bg); color: var(--src-random-fg); }
.matrix-row td { border-bottom: 1px solid var(--border); padding: 8px 6px; vertical-align: middle; }
.cell-scenario { padding-left: 14px !important; }
.sc-head-row { margin-bottom: 4px; }
.sc-title { font-weight: 700; font-size: 13px; margin-bottom: 3px; }
.sc-cond { font-size: 11.5px; color: var(--text-muted); line-height: 1.4; }
.cell-pet { text-align: center; }
.cell-pet.cell-air { background: rgba(56, 189, 248, 0.05); }
.cell-pet-inner { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.pool-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 3px; max-width: 174px; }
.pool-chip { font-family: inherit; font-size: 10.5px; line-height: 1.25; padding: 2px 5px; border-radius: 5px; white-space: nowrap; }
.pool-chip.active { background: var(--accent); color: #fff; border-color: transparent; }
.cell-action { text-align: center; }
.mini-btn { padding: 4px 8px; font-size: 11.5px; font-weight: 600; }
.mini-btn.active { background: var(--warn-bg); color: var(--warn-fg); border-color: var(--warn-fg); }
.mini-btn.danger { color: #f87171; }

/* Floating Drawer & Modal */
.fab-annotations {
  position: fixed;
  right: 22px;
  bottom: 22px;
  z-index: 60;
  cursor: pointer;
  padding: 10px 16px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg-elev);
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  box-shadow: var(--shadow);
}
.fab-annotations.has-notes { background: var(--accent); color: #fff; border-color: transparent; }
.note-drawer {
  position: fixed;
  right: 0;
  top: 0;
  bottom: 0;
  width: 360px;
  max-width: 92vw;
  z-index: 70;
  background: var(--bg-elev);
  border-left: 1px solid var(--border);
  box-shadow: var(--shadow);
  transform: translateX(105%);
  transition: transform 180ms ease;
  display: flex;
  flex-direction: column;
}
.note-drawer.open { transform: translateX(0); }
.drawer-header { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; border-bottom: 1px solid var(--border); }
.drawer-header h3 { margin: 0; font-size: 15px; }
.drawer-list { flex: 1; overflow-y: auto; padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
.drawer-empty { font-size: 12.5px; color: var(--text-muted); padding: 20px 6px; text-align: center; }
.drawer-item { background: var(--bg-card); border: 1px solid var(--border); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 6px; }
.drawer-item-head { display: flex; align-items: center; gap: 6px; font-size: 12.5px; }
.drawer-item-text { font-size: 12px; color: var(--text-muted); white-space: pre-wrap; }
.drawer-item-actions { display: flex; gap: 6px; justify-content: flex-end; }
.drawer-footer { padding: 12px 14px; border-top: 1px solid var(--border); display: flex; flex-direction: column; gap: 8px; }
.full-w { width: 100%; }
.note-status-chip { font-size: 11px; padding: 1px 6px; border-radius: 999px; font-weight: 600; }
.note-status-chip.st-ok { background: var(--gnd-bg); color: var(--gnd-fg); }
.note-status-chip.st-tweak { background: var(--warn-bg); color: var(--warn-fg); }
.note-status-chip.st-redo { background: rgba(248, 113, 113, 0.2); color: #f87171; }
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(0, 0, 0, 0.56);
  display: none;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.modal-backdrop.open { display: flex; }
.modal-card {
  width: 440px;
  max-width: 100%;
  background: var(--bg-elev);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 16px;
  box-shadow: var(--shadow);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.modal-card h3 { margin: 0; font-size: 15px; }
.modal-status-row { display: flex; gap: 8px; }
.status-opt { flex: 1; padding: 7px 8px; font-size: 12.5px; font-weight: 600; }
.status-opt.active { background: var(--accent); color: #fff; border-color: transparent; }
.modal-textarea {
  width: 100%;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-stage);
  color: var(--text);
  padding: 10px;
  font: inherit;
  font-size: 13px;
  resize: vertical;
}
.modal-footer { display: flex; justify-content: flex-end; gap: 8px; }
.empty-state { padding: 48px 16px; text-align: center; color: var(--text-muted); font-size: 14px; }
`;

const html = `<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Obsidian Prism × Orca · 桌宠全动作与触发条件检视台</title>
<style>${styles}</style>
</head>
<body>
<div id="app"></div>
<script>window.__ORCA_POSE_WORKBENCH_DATA__ = ${escapeInlineScript(JSON.stringify(WORKBENCH_DATA))};</script>
<script>${dualRigSrc}</script>
<script>${faithful32Src}</script>
<script>${piRigSrc}</script>
<script>${escapeInlineScript(clientScript)}</script>
</body>
</html>
`;

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
fs.writeFileSync(OUTPUT_HTML, html, 'utf8');

const htmlBytes = Buffer.byteLength(html, 'utf8');
const htmlSha = sha256File(OUTPUT_HTML);
const piSummary = {
  total: allPoseKeysBySpecies.pi.length,
  session: allPoseKeysBySpecies.pi.filter((x) => x.triggersBySource.sources.includes('session')).length,
  interaction: allPoseKeysBySpecies.pi.filter((x) => x.triggersBySource.sources.includes('interaction')).length,
  physics: allPoseKeysBySpecies.pi.filter((x) => x.triggersBySource.sources.includes('physics')).length,
  random: allPoseKeysBySpecies.pi.filter((x) => x.triggersBySource.sources.includes('random')).length,
  randomOnly: allPoseKeysBySpecies.pi.filter((x) => x.triggersBySource.isRandomOnly).length,
};
console.log(JSON.stringify({
  ok: true,
  outputPath: OUTPUT_HTML,
  bytes: htmlBytes,
  sha256: htmlSha,
  piRigSha256: piSha,
  piSourceBreakdown: piSummary,
  speciesCounts: Object.fromEntries(Object.entries(allPoseKeysBySpecies).map(([k, v]) => [k, v.length])),
  triggerScenarios: TRIGGER_MATRIX.length,
  triggerGroupBreakdown: {
    session: TRIGGER_MATRIX.filter((r) => r.source === 'session').length,
    interaction: TRIGGER_MATRIX.filter((r) => r.source === 'interaction').length,
    physics: TRIGGER_MATRIX.filter((r) => r.source === 'physics').length,
    random: TRIGGER_MATRIX.filter((r) => r.source === 'random').length,
  },
  piAllPoses: piRig.ALL_POSE_KEYS.length,
  piIdleVariants: piRig.IDLE_POSE_KEYS.length,
}, null, 2));
