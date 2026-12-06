// Gate 1: Security, Host Physical Insulation, ADR-002 CDP Allowlist & Verbatim Source Fidelity
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const orcaCdp = require(path.join(ROOT, 'src', 'cdp', 'orca-cdp.cjs'));

function walkFiles(dir, relBase = ROOT) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.git' || ent.name === 'node_modules') continue;
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(abs, relBase));
    else if (ent.isFile()) out.push(path.relative(relBase, abs).replace(/\\/g, '/'));
  }
  return out.sort();
}

function stripJsComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

const ALL_FILES = walkFiles(ROOT);
const FIRST_PARTY_CODE = ALL_FILES.filter(
  (rel) => !rel.startsWith('test/') && !rel.startsWith('vendor/') && /\.(?:mjs|cjs|js)$/.test(rel)
);

test('Gate 1.1: Zero third-party runtime dependencies in package.json', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.deepEqual(pkg.dependencies || {}, {});
  assert.deepEqual(pkg.devDependencies || {}, {});
});

test('Gate 1.2: Zero host binary or database touching (app.asar, Orca.exe writes, profile-state.db, *.sqlite)', () => {
  const violations = [];
  for (const rel of FIRST_PARTY_CODE) {
    const clean = stripJsComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    if (/app\.asar/i.test(clean)) violations.push(`${rel}: forbidden reference to app.asar`);
    if (/profile-state\.db/i.test(clean)) violations.push(`${rel}: forbidden reference to profile-state.db`);
    if (/\.sqlite\b|DatabaseSync/i.test(clean)) violations.push(`${rel}: forbidden sqlite/DatabaseSync usage`);
    // Ensure Orca.exe is never opened/written as a binary (only string-matched as shortcut target basename)
    if (/(?:writeFile|openSync|createWriteStream|copyFile|renameSync|unlinkSync)[^\n]*orca\.exe/i.test(clean)) {
      violations.push(`${rel}: forbidden write/open on Orca.exe`);
    }
  }
  assert.deepEqual(violations, [], `Host physical insulation violated:\n${violations.join('\n')}`);
});

test('Gate 1.3: ADR-002 strict CDP allowlist (static scan across repo: ONLY Page.*, Runtime.*, Target.*)', () => {
  const KNOWN_CDP_DOMAINS = new Set([
    'Accessibility', 'Animation', 'Audits', 'Autofill', 'BackgroundService', 'Browser',
    'CSS', 'CacheStorage', 'Cast', 'Console', 'Cookies', 'DOM', 'DOMDebugger', 'DOMSnapshot', 'DOMStorage',
    'Database', 'Debugger', 'DeviceAccess', 'DeviceOrientation', 'Emulation', 'EventBreakpoints',
    'Extensions', 'FedCm', 'Fetch', 'FileSystem', 'HeadlessExperimental', 'HeapProfiler', 'IO',
    'IndexedDB', 'Input', 'Inspector', 'LayerTree', 'Log', 'Media', 'Memory', 'Network', 'Overlay',
    'PWA', 'Page', 'Performance', 'PerformanceTimeline', 'Preload', 'Profiler', 'Runtime', 'Schema',
    'Security', 'ServiceWorker', 'Storage', 'SystemInfo', 'Target', 'Tethering', 'Tracing',
    'WebAudio', 'WebAuthn',
  ]);
  const ALLOWED = new Set(['Page', 'Runtime', 'Target']);
  const cdpCallRe = /(?:\.(?:send(?:Async)?|on)\s*\(\s*|['"]?method['"]?\s*[:=]\s*)['"]([A-Z][A-Za-z0-9]+\.[a-z][A-Za-z0-9]+)['"]/g;
  const rawLiteralRe = /['"]([A-Z][A-Za-z0-9]+\.[a-z][A-Za-z0-9]+)['"]/g;

  const violations = [];
  for (const rel of FIRST_PARTY_CODE) {
    const clean = stripJsComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    for (const m of clean.matchAll(cdpCallRe)) {
      const domain = m[1].split('.')[0];
      if (!ALLOWED.has(domain)) violations.push(`${rel}: disallowed CDP call "${m[1]}"`);
    }
    for (const m of clean.matchAll(rawLiteralRe)) {
      const domain = m[1].split('.')[0];
      if (KNOWN_CDP_DOMAINS.has(domain) && !ALLOWED.has(domain)) {
        violations.push(`${rel}: disallowed CDP literal "${m[1]}"`);
      }
    }
  }
  assert.deepEqual(violations, [], `CDP allowlist violations:\n${violations.join('\n')}`);
});

test('Gate 1.4: ADR-002 runtime CDP allowlist enforcement & strict loopback/target filtering', async () => {
  assert.equal(orcaCdp.isAllowedCdpMethod('Page.enable'), true);
  assert.equal(orcaCdp.isAllowedCdpMethod('Page.addScriptToEvaluateOnNewDocument'), true);
  assert.equal(orcaCdp.isAllowedCdpMethod('Page.removeScriptToEvaluateOnNewDocument'), true);
  assert.equal(orcaCdp.isAllowedCdpMethod('Runtime.evaluate'), true);
  assert.equal(orcaCdp.isAllowedCdpMethod('Target.getTargets'), true);

  for (const blocked of [
    'Network.enable',
    'Fetch.enable',
    'Debugger.enable',
    'Storage.getCookies',
    'Cookies.get',
    'DOM.getDocument',
    'Emulation.setDeviceMetricsOverride',
    'Input.dispatchMouseEvent',
  ]) {
    assert.equal(orcaCdp.isAllowedCdpMethod(blocked), false, `${blocked} must be blocked`);
    assert.throws(() => orcaCdp.assertAllowedCdpMethod(blocked), /blocked by ADR-002 allowlist/);
  }

  // Verify CdpSession.send rejects forbidden domains before touching the socket
  const fakeWs = {
    sent: [],
    addEventListener() {},
    send(d) { this.sent.push(d); },
    close() {},
  };
  const sess = new orcaCdp.CdpSession(fakeWs);
  await assert.rejects(() => sess.send('Network.enable'), /blocked by ADR-002 allowlist/);
  await assert.rejects(() => sess.send('Fetch.enable'), /blocked by ADR-002 allowlist/);
  await assert.rejects(() => sess.send('Debugger.enable'), /blocked by ADR-002 allowlist/);
  await assert.rejects(() => sess.send('Storage.getCookies'), /blocked by ADR-002 allowlist/);
  assert.throws(() => sess.on('Network.requestWillBeSent', () => {}), /blocked by ADR-002 allowlist/);
  assert.equal(fakeWs.sent.length, 0);

  // Refuses non-loopback WebSocket URL
  await assert.rejects(() => orcaCdp.CdpSession.connect('ws://192.168.1.99:9222/devtools/page/1'), /non-loopback/);

  // Strict target filter: accepts ONLY file://*/out/renderer/index.html
  assert.equal(
    orcaCdp.isEligibleOrcaTarget({
      type: 'page',
      url: 'file:///C:/Users/Test/AppData/Local/Programs/orca/resources/app.asar.unpacked/out/renderer/index.html',
      webSocketDebuggerUrl: 'ws://127.0.0.1:51234/devtools/page/ABC',
    }),
    true
  );
  for (const bad of [
    { type: 'page', url: 'file:///C:/orca/out/renderer/popout.html', webSocketDebuggerUrl: 'ws://127.0.0.1:51234/devtools/page/1' },
    { type: 'page', url: 'devtools://devtools/bundled/inspector.html', webSocketDebuggerUrl: 'ws://127.0.0.1:51234/devtools/page/2' },
    { type: 'iframe', url: 'file:///C:/orca/out/renderer/index.html', webSocketDebuggerUrl: 'ws://127.0.0.1:51234/devtools/page/3' },
    { type: 'page', url: 'orca-preview://plugin/panel.html', webSocketDebuggerUrl: 'ws://127.0.0.1:51234/devtools/page/4' },
    { type: 'page', url: 'https://example.com/out/renderer/index.html', webSocketDebuggerUrl: 'ws://127.0.0.1:51234/devtools/page/5' },
    { type: 'page', url: 'file:///C:/orca/out/renderer/index.html', webSocketDebuggerUrl: 'ws://10.0.0.5:51234/devtools/page/6' },
  ]) {
    assert.equal(orcaCdp.isEligibleOrcaTarget(bad), false, `Target should be rejected: ${JSON.stringify(bad)}`);
  }
});

test('Gate 1.5: Zero PowerShell, WMI, taskkill, WScript.Shell, or hidden shell primitives', () => {
  const RULES = [
    { id: 'powershell', re: /\b(?:powershell|pwsh)(?:\.exe)?\b/gi },
    { id: 'encodedCmd', re: /-(?:EncodedCommand|enc)\b/gi },
    { id: 'hiddenPs', re: /-WindowStyle\s+Hidden\b/gi },
    { id: 'addType', re: /\bAdd-Type\b/gi },
    { id: 'wmi', re: /\b(?:Win32_Process|Get-CimInstance|Get-WmiObject|wmic)\b/gi },
    { id: 'wscript', re: /\bWScript\.Shell\b/gi },
    { id: 'taskkill', re: /\b(?:taskkill|Stop-Process)\b/gi },
  ];
  const violations = [];
  for (const rel of FIRST_PARTY_CODE) {
    const clean = stripJsComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    for (const rule of RULES) {
      if (rule.re.test(clean)) violations.push(`${rel}: forbidden primitive "${rule.id}"`);
      rule.re.lastIndex = 0;
    }
  }
  assert.deepEqual(violations, [], `AV/Shell redline violations:\n${violations.join('\n')}`);
});

test('Gate 1.6: Zero runtime innerHTML / outerHTML / insertAdjacentHTML writes and zero --orca-security-* overrides', () => {
  const violations = [];
  for (const rel of ALL_FILES) {
    if (rel.startsWith('test/') || rel.startsWith('vendor/')) continue;
    if (!/\.(?:mjs|cjs|js|css)$/.test(rel)) continue;
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const clean = rel.endsWith('.css') ? raw.replace(/\/\*[\s\S]*?\*\//g, '') : stripJsComments(raw);
    if (/\.(?:innerHTML|outerHTML)\s*=|\binsertAdjacentHTML\s*\(/i.test(clean)) {
      violations.push(`${rel}: forbidden innerHTML/outerHTML/insertAdjacentHTML usage`);
    }
    if (/--orca-security-/i.test(clean)) {
      violations.push(`${rel}: forbidden override/reference to --orca-security-*`);
    }
  }
  assert.deepEqual(violations, [], `DOM/CSS security violations:\n${violations.join('\n')}`);
});

test('Gate 1.7: 1:1 verbatim source fidelity SHA-256 verification (ripple-core, ripple-worker, 5-mascot rigs)', () => {
  const expected = [
    {
      local: 'vendor/ripple-core.js',
      upstream: 'C:\\orca\\obsidian-prism\\ripple-core.js',
      sha256: '0B1674EADF60343112B7896464D33E6962AC2AB17FDF628B063D66E2BED973B2',
    },
    {
      local: 'src/runtime/ripple-worker.js',
      upstream: 'C:\\orca\\obsidian-prism\\src\\runtime\\ripple-worker.js',
      sha256: '7A015B952A67AF5EAA3896641B10F36AB947428688DECE52171F57AB36199C39',
    },
    {
      local: 'vendor/dual-mascot-rig.js',
      upstream: 'C:\\orca\\obsidian-prism\\dual-mascot-rig.js',
      sha256: 'BAD31FD169B70F9FD417950DF5520AA8F26C85108B24F86909D181C65766B89C',
    },
    {
      local: 'vendor/pi-hummingbird-rig.js',
      upstream: 'C:\\orca\\design\\pi-pet-prism-r3-20261203\\pi-hummingbird-rig.js',
      sha256: 'FA423E5FAF0D3E7AE83A599FD057A0927DCCB4616F6E790F0903462FF08F98A8',
    },
    {
      local: 'vendor/faithful-32px-originals.js',
      upstream: 'C:\\orca\\design\\pi-pet-prism-r3-20261203\\faithful-32px-originals.js',
      sha256: 'EF1A7D60681CF71579CA9BC3E9A8BB1BC6F9502E848490C11C1CB4E30436D2AB',
    },
  ];

  for (const item of expected) {
    const localAbs = path.join(ROOT, item.local);
    assert.equal(fs.existsSync(localAbs), true, `Missing verbatim vendor file: ${item.local}`);
    const localHash = sha256File(localAbs);
    assert.equal(localHash, item.sha256, `SHA-256 mismatch for ${item.local}`);
    if (fs.existsSync(item.upstream)) {
      const upstreamHash = sha256File(item.upstream);
      assert.equal(localHash, upstreamHash, `Drift detected between ${item.local} and ${item.upstream}`);
    }
  }
});
