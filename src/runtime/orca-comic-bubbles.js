// Obsidian Prism Orca Companion — Pixel-Art Comic Speech-Bubble Engine (Canvas2D, 0 DOM Nodes, 0 Reflow)
// Supports 4 pixel-art comic styles (speech, thought, alert, happy), secret-safe concise copy,
// anti-spam periodic + event-triggered scheduling (maxConcurrent=2), hover auto-suppression,
// wall-climber side placement, and collision dodging.
// Zero third-party dependencies. Dual Node (CommonJS) & Browser global (window.__ORCA_PRISM_COMIC_BUBBLES__).
(function (root) {
  'use strict';

  const G =
    root ||
    (typeof globalThis !== 'undefined'
      ? globalThis
      : typeof window !== 'undefined'
        ? window
        : {});

  const M = Math;
  const clamp = (v, lo, hi) => M.max(lo, M.min(hi, v));
  const isFn = (v) => typeof v === 'function';
  const isFin = (v) => typeof v === 'number' && Number.isFinite(v);

  // ============================================================================
  // 1. Constants, Styles, Config & Theme Palettes
  // ============================================================================

  const BUBBLE_STYLES = Object.freeze(['speech', 'thought', 'alert', 'happy']);

  const DEFAULT_CONFIG = Object.freeze({
    maxConcurrent: 2,
    maxNormalConcurrent: 1,
    maxThinkingConcurrent: 2,
    cadenceMinSec: 45,
    cadenceMaxSec: 65,
    minThoughtCooldownSec: 9,
    minEventCooldownSec: 18,
    urgentEventCooldownSec: 0.8,
    sameTextCooldownSec: 60,
    socialGlobalCooldownSec: 12,
    socialPairCooldownSec: 16,
    socialHoldSec: 2.0,
    popInSec: 0.18,
    holdMinSec: 3.6,
    holdMaxSec: 4.8,
    alertHoldSec: 4.8,
    fadeOutSec: 0.26,
    maxTextCols: 30,
    maxTextChars: 32,
    maxThinkingCols: 32,
    maxThinkingChars: 34,
    maxThinkingAsciiCols: 40,
    maxThinkingAsciiChars: 42,
    bubbleHeight: 26,
    fontSpec: '600 11px "Segoe UI", "Microsoft YaHei", system-ui, -apple-system, sans-serif',
  });

  function isLightTheme(theme) {
    return theme === 'crystal-light' || theme === 'alabaster-light' || theme === 'light' || theme === false;
  }

  function createSeededRng(seed = 20261204) {
    let a = (Number(seed) || 20261204) >>> 0;
    return function nextRng() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = M.imul(a ^ (a >>> 15), 1 | a);
      t = (t + M.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randRange(rng, lo, hi) {
    return lo + rng() * (hi - lo);
  }

  function getBubblePalette(style, theme = 'obsidian-dark', opts = {}) {
    const light = isLightTheme(theme);
    const accent = typeof opts.accentColor === 'string' && opts.accentColor.trim() ? opts.accentColor.trim() : '#669DF6';

    if (style === 'thought') {
      return light
        ? {
            fill: 'rgba(252, 253, 255, 0.97)',
            border: '#334155',
            innerAccent: 'rgba(148, 163, 184, 0.28)',
            highlight: 'rgba(255, 255, 255, 0.95)',
            shadow: 'rgba(15, 23, 42, 0.14)',
            ink: '#0F172A',
            badgeBg: '#6366F1',
            badgeInk: '#FFFFFF',
            dotColor: accent,
          }
        : {
            fill: 'rgba(244, 246, 255, 0.95)',
            border: '#2B3452',
            innerAccent: 'rgba(129, 140, 248, 0.26)',
            highlight: 'rgba(255, 255, 255, 0.85)',
            shadow: 'rgba(5, 7, 12, 0.38)',
            ink: '#181E30',
            badgeBg: '#6366F1',
            badgeInk: '#FFFFFF',
            dotColor: accent,
          };
    }

    if (style === 'alert') {
      const danger = opts.alertTone === 'danger';
      const rim = danger ? '#EF4444' : '#F59E0B';
      return light
        ? {
            fill: danger ? 'rgba(255, 245, 245, 0.98)' : 'rgba(255, 251, 235, 0.98)',
            border: danger ? '#B91C1C' : '#B45309',
            innerAccent: rim,
            highlight: 'rgba(255, 255, 255, 0.88)',
            shadow: 'rgba(15, 23, 42, 0.18)',
            ink: danger ? '#7F1D1D' : '#1C1917',
            badgeBg: rim,
            badgeInk: danger ? '#FFFFFF' : '#18120B',
            dotColor: rim,
          }
        : {
            fill: danger ? 'rgba(255, 244, 244, 0.97)' : 'rgba(255, 250, 235, 0.97)',
            border: danger ? '#DC2626' : '#D97706',
            innerAccent: rim,
            highlight: 'rgba(255, 255, 255, 0.82)',
            shadow: 'rgba(5, 7, 12, 0.45)',
            ink: danger ? '#7F1D1D' : '#1C1917',
            badgeBg: rim,
            badgeInk: danger ? '#FFFFFF' : '#18120B',
            dotColor: rim,
          };
    }

    if (style === 'happy') {
      const happyAccent = opts.happyTone === 'gold' ? '#F59E0B' : '#10B981';
      return light
        ? {
            fill: 'rgba(255, 255, 255, 0.97)',
            border: '#1E293B',
            innerAccent: happyAccent,
            highlight: 'rgba(236, 253, 245, 0.90)',
            shadow: 'rgba(15, 23, 42, 0.15)',
            ink: '#0F172A',
            badgeBg: happyAccent,
            badgeInk: '#FFFFFF',
            dotColor: happyAccent,
          }
        : {
            fill: 'rgba(247, 253, 249, 0.96)',
            border: '#1D2B28',
            innerAccent: happyAccent,
            highlight: 'rgba(255, 255, 255, 0.80)',
            shadow: 'rgba(5, 7, 12, 0.40)',
            ink: '#13241E',
            badgeBg: happyAccent,
            badgeInk: '#FFFFFF',
            dotColor: happyAccent,
          };
    }

    // Default: 'speech'
    return light
      ? {
          fill: 'rgba(255, 255, 255, 0.96)',
          border: '#1E293B',
          innerAccent: 'rgba(148, 163, 184, 0.22)',
          highlight: 'rgba(255, 255, 255, 0.95)',
          shadow: 'rgba(15, 23, 42, 0.16)',
          ink: '#0F172A',
          badgeBg: accent,
          badgeInk: '#FFFFFF',
          dotColor: accent,
        }
      : {
          fill: 'rgba(249, 246, 238, 0.95)',
          border: '#1B2030',
          innerAccent: 'rgba(218, 224, 240, 0.35)',
          highlight: 'rgba(255, 255, 255, 0.78)',
          shadow: 'rgba(5, 7, 12, 0.42)',
          ink: '#171A24',
          badgeBg: accent,
          badgeInk: '#FFFFFF',
          dotColor: accent,
        };
  }

  // ============================================================================
  // 2. Secret-Safe Sanitizer & Concise Display-Width Text Fitter
  // Explicit function replacers mirror orca-orca-bridge.js (ZERO numeric offset bugs!)
  // ============================================================================

  const SECRET_RULES = [
    {
      re: /(\bhttps?:\/\/[^/\s:@]+:)[^@\s/]+(@)/gi,
      replacer: (_m, p1, p2) => `${p1}***${p2}`,
    },
    {
      re: /\b([A-Za-z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PASSCODE|AUTH_HEADER|COOKIE)[A-Za-z0-9_]*["']?\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|`[^`\r\n]*`|\S+)/gi,
      replacer: (_m, prefix) => `${typeof prefix === 'string' ? prefix : ''}***`,
    },
    {
      re: /\b(Bearer\s+)[A-Za-z0-9._\-]{8,}\b/gi,
      replacer: (_m, prefix) => `${typeof prefix === 'string' ? prefix : ''}***`,
    },
    {
      re: /([?&](?:token|key|api_?key|secret|auth|password|passwd|passcode|sig|access_token)=)[^&\s]+/gi,
      replacer: (_m, prefix) => `${typeof prefix === 'string' ? prefix : ''}***`,
    },
    {
      re: /\b(?:(?:sk|pk)[_\-]|gh[pous]_|glpat-|xox[baprs]-|AIza|AKIA)[A-Za-z0-9_\-]{8,}\b/g,
      replacer: () => '***',
    },
    {
      re: /\b(?:sk-|pk-|ghp_|gho_|ghu_|ghs_|glpat-|xox[baprs]-)[A-Za-z0-9_\-]{4,}\b/g,
      replacer: () => '***',
    },
    {
      // Natural-language English credential disclosures (single token or quoted multi-word passphrase)
      re: /\b(password|passwd|pwd|passcode|secret|api[_\s-]?key|access[_\s-]?token|auth[_\s-]?token)\s+(?:(?:(?:given|provided)\s+(?:is|was|are)|is|was|are|given|set\s+to|equals)(?:\s*[:=：])?\s+|[:=：]\s*)(?:"[^"\r\n]{3,}"|'[^'\r\n]{3,}'|`[^`\r\n]{3,}`|“[^”\r\n]{3,}”|[`'"“”]?[^\s,.;:()[\]{}`'"“”]{3,}[`'"“”]?)/gi,
      replacer: (_m, label) => `${typeof label === 'string' ? label : 'secret'} ***`,
    },
    {
      // Directly quoted English credentials (single token or quoted multi-word passphrase)
      re: /\b(password|passwd|pwd|passcode|secret|api[_\s-]?key|access[_\s-]?token|auth[_\s-]?token)\s+(?:"[^"\r\n]{3,}"|'[^'\r\n]{3,}'|`[^`\r\n]{3,}`|“[^”\r\n]{3,}”)/gi,
      replacer: (_m, label) => `${typeof label === 'string' ? label : 'secret'} ***`,
    },
    {
      // Natural-language Chinese credential disclosures (quoted multi-word passphrase or unquoted token)
      re: /(密码|口令|密钥|令牌|秘钥)\s*(?:均为|都是|均是|设为|为|是|:|：)\s*(?:"[^"\r\n]{3,}"|'[^'\r\n]{3,}'|`[^`\r\n]{3,}`|“[^”\r\n]{3,}”|[`'"“”]?[^\s,.;:，。；、()（）[\]{}`'"“”]{3,}[`'"“”]?)/g,
      replacer: (_m, label) => `${typeof label === 'string' ? label : '密码'} ***`,
    },
    {
      // Bare email addresses (after URL basic-auth rule so https://user:***@host stays intact)
      re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      replacer: () => '***@***',
    },
  ];

  const PRE_MD_BACKTICK_CRED_RE =
    /\b(password|passwd|pwd|passcode|secret|api[_\s-]?key|access[_\s-]?token|auth[_\s-]?token)\s+(?:(?:(?:given|provided)\s+(?:is|was|are)|is|was|are|given|set\s+to|equals)(?:\s*[:=：])?\s+|[:=：]\s*)?`([^`\r\n]{3,})`/gi;
  const PRE_MD_BACKTICK_CRED_ZH_RE =
    /(密码|口令|密钥|令牌|秘钥)\s*(?:均为|都是|均是|设为|为|是|:|：)\s*`([^`\r\n]{3,})`/g;
  const PRE_MD_BACKTICK_KV_RE =
    /\b([A-Za-z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PASSCODE|AUTH_HEADER|COOKIE)[A-Za-z0-9_]*\s*[:=]\s*)`([^`\r\n]+)`/gi;

  function applySecretRules(raw) {
    let text = String(raw || '');
    for (let i = 0; i < SECRET_RULES.length; i += 1) {
      const rule = SECRET_RULES[i];
      rule.re.lastIndex = 0;
      text = text.replace(rule.re, rule.replacer);
    }
    return text;
  }

  function redactSecrets(raw) {
    if (typeof raw !== 'string') return '';
    const text = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (!text) return '';
    return applySecretRules(text);
  }

  function isWideCharCode(code) {
    return (
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0x9fff) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe10 && code <= 0xfe6f) ||
      (code >= 0xff01 && code <= 0xff60) ||
      code >= 0x20000
    );
  }

  function measureDisplayCols(text) {
    let cols = 0;
    for (let i = 0; i < text.length; i += 1) {
      const c = text.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff) {
        cols += 2;
        i += 1;
      } else {
        cols += isWideCharCode(c) ? 2 : 1;
      }
    }
    return cols;
  }

  function stripUnmatchedQuotes(str) {
    let s = String(str || '').trim();
    if (!s) return '';
    const dqMatches = s.match(/"/g);
    if (dqMatches && dqMatches.length % 2 === 1) {
      if (s.endsWith('"')) s = s.slice(0, -1).trimEnd();
      else if (s.startsWith('"')) s = s.slice(1).trimStart();
      else {
        const lastIdx = s.lastIndexOf('"');
        if (lastIdx >= 0) s = (s.slice(0, lastIdx) + s.slice(lastIdx + 1)).replace(/\s{2,}/g, ' ').trim();
      }
    }
    const openCurlyD = (s.match(/“/g) || []).length;
    const closeCurlyD = (s.match(/”/g) || []).length;
    if (openCurlyD > closeCurlyD) {
      const idx = s.lastIndexOf('“');
      if (idx >= 0) s = (s.slice(0, idx) + s.slice(idx + 1)).trim();
    } else if (closeCurlyD > openCurlyD) {
      const idx = s.indexOf('”');
      if (idx >= 0) s = (s.slice(0, idx) + s.slice(idx + 1)).trim();
    }
    const sqPositions = [];
    for (let i = 0; i < s.length; i += 1) {
      if (s[i] !== "'") continue;
      const prevIsAlpha = i > 0 && /[A-Za-z]/.test(s[i - 1]);
      const nextIsAlpha = i + 1 < s.length && /[A-Za-z]/.test(s[i + 1]);
      if (prevIsAlpha && nextIsAlpha) continue; // keep English contractions (it's, Alice's)
      sqPositions.push(i);
    }
    if (sqPositions.length % 2 === 1) {
      const idx = sqPositions[sqPositions.length - 1];
      s = (s.slice(0, idx) + s.slice(idx + 1)).replace(/\s{2,}/g, ' ').trim();
    }
    const openCurlyS = (s.match(/‘/g) || []).length;
    const closeCurlyS = (s.match(/’/g) || []).length;
    if (openCurlyS > closeCurlyS) {
      const idx = s.lastIndexOf('‘');
      if (idx >= 0) s = (s.slice(0, idx) + s.slice(idx + 1)).trim();
    }
    return s.replace(/[\s,，:：;；—\-([（【"“'‘]+$/, '').trimEnd();
  }

  function isLatinTokenChar(ch) {
    return Boolean(ch) && /[A-Za-z0-9_'\-.]/.test(ch);
  }

  function fitBubbleText(raw, maxCols = DEFAULT_CONFIG.maxTextCols, maxChars = DEFAULT_CONFIG.maxTextChars) {
    const clean = redactSecrets(String(raw || ''));
    if (!clean) return '';
    if (clean.length <= maxChars && measureDisplayCols(clean) <= maxCols) {
      return clean;
    }
    let out = '';
    let cols = 0;
    let cutIdx = 0;
    const colBudget = M.max(4, maxCols - 1);
    const charBudget = M.max(4, maxChars - 1);
    for (let i = 0; i < clean.length; i += 1) {
      const c = clean.charCodeAt(i);
      const isSurrogate = c >= 0xd800 && c <= 0xdbff && i + 1 < clean.length;
      const stepCols = isSurrogate ? 2 : isWideCharCode(c) ? 2 : 1;
      const stepChars = isSurrogate ? 2 : 1;
      if (cols + stepCols > colBudget || out.length + stepChars > charBudget) {
        cutIdx = i;
        break;
      }
      out += isSurrogate ? clean.slice(i, i + 2) : clean[i];
      cols += stepCols;
      cutIdx = i + stepChars;
      if (isSurrogate) i += 1;
    }

    // Never cut Latin/English words in half: back up to nearest word boundary unless single unbroken token > 18 chars
    if (
      cutIdx < clean.length &&
      out.length > 0 &&
      /[A-Za-z0-9_'\-]/.test(out[out.length - 1]) &&
      isLatinTokenChar(clean[cutIdx])
    ) {
      let tokenStart = out.length;
      while (tokenStart > 0 && isLatinTokenChar(out[tokenStart - 1])) {
        tokenStart -= 1;
      }
      let tokenEnd = cutIdx;
      while (tokenEnd < clean.length && isLatinTokenChar(clean[tokenEnd])) {
        tokenEnd += 1;
      }
      const fullTokenLen = tokenEnd - tokenStart;
      const prefix = out.slice(0, tokenStart).trimEnd();
      if (tokenStart > 0 && prefix.length > 0 && (fullTokenLen <= 18 || measureDisplayCols(prefix) >= 10)) {
        out = prefix;
      }
    }

    const cleaned = stripUnmatchedQuotes(out);
    const finalOut = cleaned || out.trimEnd();
    return `${finalOut}…`;
  }

  function extractBasename(raw) {
    const clean = redactSecrets(String(raw || '')).replace(/^["'`]|["'`]$/g, '').replace(/\\/g, '/');
    if (!clean) return '';
    // Strip trailing :line or (line) suffix for ultra-crisp comic label
    const noLine = clean.replace(/:\d+(?::\d+)?$/, '').replace(/\/+$/, '');
    const parts = noLine.split('/').filter(Boolean);
    const base = parts.length > 0 ? parts[parts.length - 1] : noLine;
    return base === '***' ? '' : base;
  }

  function extractShortCmd(raw) {
    const clean = redactSecrets(String(raw || ''));
    if (!clean) return '';
    // Strip leading redacted env assignments like "OPENAI_API_KEY=*** npm test" -> "npm test"
    const tokens = clean.split(/\s+/).filter(Boolean);
    const filtered = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      if (filtered.length === 0 && /^[A-Za-z0-9_]+=\*\*\*$/.test(tok)) continue;
      filtered.push(tok);
      if (filtered.length >= 2) break;
    }
    const chosen = filtered.length > 0 ? filtered.join(' ') : tokens.slice(0, 2).join(' ');
    return chosen;
  }

  function extractShortHost(raw) {
    const clean = redactSecrets(String(raw || ''));
    if (!clean) return '';
    const m = /^https?:\/\/(?:[^@\s/]+@)?([^/\s:?#]+)/i.exec(clean);
    if (m && m[1]) return m[1].replace(/^www\./i, '');
    return clean.split(/[/?#\s]/)[0] || clean;
  }

  function extractShortQuery(raw) {
    const clean = redactSecrets(String(raw || '')).replace(/^["']|["']$/g, '').trim();
    if (!clean) return '';
    return `"${clean}"`;
  }

  const THINKING_BOILERPLATE_EN_RE =
    /^(?:ok(?:ay)?|alright|right|well|so|now|wait|hold on|one sec(?:ond)?|hmm+|um+|uh+|ah+|oh+|let'?s see|let me see|let'?s check|let me check|let'?s think|let me think|got it|i see|actually|basically|interesting|sure|yes|no|thinking|analyzing|processing|waiting)[.!?。！？…~]*$/i;
  const THINKING_BOILERPLATE_ZH_RE =
    /^(?:嗯+|啊+|哦+|好吧|好的|行|等一下|等等|看下|看看|让我看看|我看看|让我想想|我想想|想一下|思考中|处理中|分析中|等待中|首先|接下来|那么|其实|原来如此|明白了|收到)[.!?。！？…~]*$/;
  const THINKING_LEAD_PREFIX_RE =
    /^(?:ok(?:ay)?|wait|well|so|now|hmm+|um+|uh+|let'?s see|let me see|嗯+|好的?|等一下|那么)[,，:：\s]+/i;
  const REDACT_TOKEN_SENTINEL = '\u0000ORCA_REDACT3\u0000';

  function isBoilerplateThought(sentence) {
    const s = String(sentence || '').trim().replace(/\.{2,}/g, '…');
    if (!s) return true;
    const alnum = s.replace(/[^A-Za-z0-9\u4e00-\u9fff]/g, '');
    if (alnum.length <= 1) return true;
    return THINKING_BOILERPLATE_EN_RE.test(s) || THINKING_BOILERPLATE_ZH_RE.test(s);
  }

  function stripMarkdownFromLine(line) {
    return String(line || '')
      // Protect intact literal *** redaction tokens before stripping Markdown emphasis
      .replace(/\*\*\*/g, REDACT_TOKEN_SENTINEL)
      .replace(/```[^\s]*/g, ' ')
      .replace(/!\[([^\]]*)\]\((?:[^)]+)\)/g, (_m, alt) => alt || '')
      .replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, (_m, label) => label || '')
      .replace(/^\s{0,3}#{1,6}\s+/, '')
      .replace(/^\s*>\s?/, '')
      .replace(/^\s*(?:[-*+•]|\d+[.)])\s+/, '')
      .replace(/\*\*([^*]+)\*\*/g, (_m, inner) => inner)
      .replace(/__([^_]+)__/g, (_m, inner) => inner)
      .replace(/\*([^*\n]+)\*/g, (_m, inner) => inner)
      .replace(/(^|[\s(])_([^_\s][^_\n]*?)_(?=[\s).,!?:;]|$)/g, (_m, p1, inner) => `${p1}${inner}`)
      .replace(/\*\*/g, '')
      .replace(/`+/g, '')
      .replace(/\u0000ORCA_REDACT3\u0000/g, '***')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function computeThinkingSignature(snippet) {
    const clean = String(snippet || '')
      .replace(/…+$/, '')
      .toLowerCase()
      .replace(/[\s.,!?;:'"`~…·—\-_/\\()[\]{}<>，。！？；：、“”‘’（）【】《》]+/g, '');
    return clean.slice(0, 36);
  }

  function isSameThoughtStream(prevSig, nextSig) {
    if (!prevSig || !nextSig) return false;
    if (prevSig === nextSig) return true;
    if (nextSig.startsWith(prevSig) || prevSig.startsWith(nextSig)) return true;
    const minLen = M.min(prevSig.length, nextSig.length);
    const hasWide = /[^\x00-\x7f]/.test(nextSig) || /[^\x00-\x7f]/.test(prevSig);
    const threshold = hasWide ? 6 : 12;
    if (minLen < threshold) return false;
    return prevSig.slice(0, threshold) === nextSig.slice(0, threshold);
  }

  const DANGLING_LATIN_START_RE =
    /^(?:and|but|or|so|yet|nor|for|the|a|an|to|of|in|on|at|by|with|from|into|onto|that|which|who|whom|whose|where|when|while|if|then|than|as|is|are|was|were|be|been|being|it|its|this|these|those|he|she|they|we|you|my|our|their)\b/;

  function isDanglingFragment(sentence) {
    const s = String(sentence || '').trim();
    if (!s) return true;
    const cols = measureDisplayCols(s);
    const isPureLatin = cols === s.length;
    if (isPureLatin) {
      const visibleLen = s.replace(/\s+/g, ' ').length;
      if (visibleLen < 10) return true;
      if (DANGLING_LATIN_START_RE.test(s)) return true;
      // Lowercase stub ending in a cut 1-2 char word or unmatched quote (e.g. 'the "verify it\'s y')
      const dq = (s.match(/"/g) || []).length;
      if (/^[a-z]/.test(s) && (dq % 2 === 1 || /\s[a-z]{1,2}$/.test(s))) return true;
      return false;
    }
    // CJK / mixed: reject tiny <10 display-col stubs (<5 CJK chars) when a fuller sentence exists
    return cols < 10;
  }

  function extractThinkingSnippet(rawThinking, maxCols, maxChars, opts = {}) {
    if (typeof rawThinking !== 'string') return '';
    // 0. Pre-redact backtick-wrapped credentials (single or multi-word) before backticks are stripped
    PRE_MD_BACKTICK_KV_RE.lastIndex = 0;
    PRE_MD_BACKTICK_CRED_RE.lastIndex = 0;
    PRE_MD_BACKTICK_CRED_ZH_RE.lastIndex = 0;
    const preRedacted = rawThinking
      .replace(/\r\n?/g, '\n')
      .replace(PRE_MD_BACKTICK_KV_RE, (_m, prefix) => `${typeof prefix === 'string' ? prefix : ''}***`)
      .replace(PRE_MD_BACKTICK_CRED_RE, (_m, label) => `${typeof label === 'string' ? label : 'secret'} ***`)
      .replace(PRE_MD_BACKTICK_CRED_ZH_RE, (_m, label) => `${typeof label === 'string' ? label : '密码'} ***`);

    // 1. Strip Markdown emphasis FIRST (while protecting pre-redacted ***) so secret redaction keeps intact ***
    const markdownStripped = preRedacted
      .split(/\n+/)
      .map((line) => stripMarkdownFromLine(line))
      .filter(Boolean)
      .join('\n');
    if (!markdownStripped) return '';

    // 2. Redact ALL secrets (including natural-language passwords & emails) AFTER Markdown strip so *** stays 100% intact
    const redactedMultiline = applySecretRules(markdownStripped);
    if (!redactedMultiline.trim()) return '';

    const rawLines = redactedMultiline.split(/\n+/);
    const meaningful = [];
    for (let i = 0; i < rawLines.length; i += 1) {
      const cleanedLine = redactSecrets(rawLines[i]);
      if (!cleanedLine) continue;
      // Split sentences on CJK sentence terminators or ASCII .!? / ... followed by whitespace/EOL (preserves file.js, v2.0)
      const parts = cleanedLine.split(/(?:[。！？；]+|[!?]+(?=\s|$)|\.+(?=\s|$))/);
      for (let j = 0; j < parts.length; j += 1) {
        let seg = String(parts[j] || '').trim().replace(/^[,，:：;；—\-\s]+|[,，:：;；—\-\s]+$/g, '');
        if (!seg || isBoilerplateThought(seg)) continue;
        const stripped = seg.replace(THINKING_LEAD_PREFIX_RE, '').trim();
        if (stripped && !isBoilerplateThought(stripped)) seg = stripped;
        if (!isBoilerplateThought(seg)) meaningful.push(seg);
      }
    }

    if (meaningful.length === 0) return '';

    // 3. Prefer the latest CLEAN complete sentence; skip dangling/sliced tail fragments when an earlier complete sentence exists
    let chosen = '';
    for (let i = meaningful.length - 1; i >= 0; i -= 1) {
      if (!isDanglingFragment(meaningful[i])) {
        chosen = meaningful[i];
        break;
      }
    }
    if (!chosen) {
      chosen = meaningful[meaningful.length - 1];
      if (meaningful.length >= 2 && measureDisplayCols(chosen) < 4) {
        chosen = meaningful[meaningful.length - 2];
      }
    }

    // 4. Compute comfortable budget: pure-Latin gets ~40-42 ASCII chars inside 296px cloud unless caller set an explicit cap
    const hasExplicitBudget = maxCols !== undefined || maxChars !== undefined;
    const baseCols = maxCols == null ? DEFAULT_CONFIG.maxThinkingCols : Number(maxCols);
    const baseChars = maxChars == null ? DEFAULT_CONFIG.maxThinkingChars : Number(maxChars);
    const asciiCols = Number(opts?.maxAsciiCols) || DEFAULT_CONFIG.maxThinkingAsciiCols;
    const asciiChars = Number(opts?.maxAsciiChars) || DEFAULT_CONFIG.maxThinkingAsciiChars;
    const isPureLatin = measureDisplayCols(chosen) === chosen.length;
    const effCols = isPureLatin && (!hasExplicitBudget || opts?.allowAsciiExpand === true) ? M.max(baseCols, asciiCols) : baseCols;
    const effChars = isPureLatin && (!hasExplicitBudget || opts?.allowAsciiExpand === true) ? M.max(baseChars, asciiChars) : baseChars;

    // 5. If a single latest sentence is long and multi-clause, extract its freshest clean substantial clause
    if (measureDisplayCols(chosen) > M.round(effCols * 1.35)) {
      const clauses = chosen.split(/(?:[；，]|;\s+|\s+—\s+|,\s+)/).map((c) => c.trim()).filter(Boolean);
      if (clauses.length >= 2) {
        const lastClause = clauses[clauses.length - 1];
        if (!isBoilerplateThought(lastClause) && !isDanglingFragment(lastClause) && measureDisplayCols(lastClause) >= 8) {
          chosen = lastClause;
        }
      }
    }

    const balanced = stripUnmatchedQuotes(chosen) || chosen;
    return fitBubbleText(balanced, effCols, effChars);
  }

  // ============================================================================
  // 3. Strictly Useful Action/Status Comic Copy Engine (`buildBubbleText`)
  // Emits ONLY concrete work, urgent alerts, actionable milestones, or explicit pet reactions.
  // Returns null for all idle/sleepy/roaming/resting/homing/retiring/social fluff.
  // ============================================================================

  const SUPPRESSED_STAGES = new Set([
    'post_review_roaming',
    'post_review_resting',
    'homing',
    'retiring',
    'retired',
    'idle',
    'spawning',
  ]);

  function buildBubbleText(petCtx = {}, activity = {}, directorState = null, opts = {}) {
    if (petCtx?.dragging === true || petCtx?.inTossFall === true) {
      return null;
    }
    const stage = String(petCtx?.stage || activity?.stage || '').trim().toLowerCase();
    const rawKind = String(
      activity?.actionKind || activity?.activityKind || directorState?.activityCategory || ''
    ).trim().toLowerCase();
    const rawTarget = String(activity?.actionTarget || activity?.target || activity?.command || activity?.filePath || '').trim();
    const rawThinking = String(
      activity?.thinkingText ||
      petCtx?.thinkingText ||
      activity?.reasoningText ||
      petCtx?.reasoningText ||
      petCtx?.activityDetail?.thinkingText ||
      petCtx?.activityDetail?.reasoningText ||
      ''
    ).trim();
    const subagentCount = M.max(0, M.floor(Number(activity?.subagentCount ?? petCtx?.subagentCount) || 0));
    const maxCols = Number(opts.maxTextCols) || DEFAULT_CONFIG.maxTextCols;
    const maxChars = Number(opts.maxTextChars) || DEFAULT_CONFIG.maxTextChars;
    const thinkCols = Number(opts.maxThinkingCols) || M.max(DEFAULT_CONFIG.maxThinkingCols, maxCols);
    const thinkChars = Number(opts.maxThinkingChars) || M.max(DEFAULT_CONFIG.maxThinkingChars, maxChars);
    const thinkAsciiCols = Number(opts.maxThinkingAsciiCols) || DEFAULT_CONFIG.maxThinkingAsciiCols;
    const thinkAsciiChars = Number(opts.maxThinkingAsciiChars) || DEFAULT_CONFIG.maxThinkingAsciiChars;

    const finalize = (text, style, meta = {}) => {
      const colLim = meta.maxCols || maxCols;
      const charLim = meta.maxChars || maxChars;
      const fitted = fitBubbleText(text, colLim, charLim);
      if (!fitted) return null;
      return {
        text: fitted,
        style: BUBBLE_STYLES.includes(style) ? style : 'speech',
        alertTone: meta.alertTone || null,
        happyTone: meta.happyTone || null,
        badge: meta.badge || '',
        priority: meta.priority ?? 100,
        reason: meta.reason || rawKind || stage || 'action',
        isUrgent: Boolean(meta.isUrgent),
        isGeneric: Boolean(meta.isGeneric),
        isExplicitInteraction: Boolean(meta.isExplicitInteraction),
        isThinkingContent: Boolean(meta.isThinkingContent),
        thinkingSig: meta.thinkingSig || '',
        holdSec: isFin(meta.holdSec) && meta.holdSec > 0 ? meta.holdSec : null,
      };
    };

    // 1. Explicit user interactions ONLY (petting & 叠叠乐 stack land / wave hop — never automatic during idle!)
    if (opts.interactionKind === 'pet' || petCtx?.cue?.kind === 'pet') {
      return finalize('嘿嘿好舒服♥', 'happy', {
        badge: '♥',
        happyTone: 'gold',
        priority: 310,
        reason: 'pet',
        isUrgent: true,
        isExplicitInteraction: true,
      });
    }
    if (opts.interactionKind === 'stack_wave_hop' || petCtx?.cue?.kind === 'stack_wave_hop') {
      return finalize('叠叠乐起飞!', 'happy', {
        badge: '✦',
        happyTone: 'gold',
        priority: 270,
        reason: 'stack_wave_hop',
        holdSec: 2.0,
        isUrgent: true,
        isExplicitInteraction: true,
      });
    }
    if (opts.interactionKind === 'stack_land' || petCtx?.cue?.kind === 'stack_land') {
      const stackIdx = M.max(1, M.floor(Number(petCtx?.cue?.stackIndex ?? petCtx?.stackIndex ?? opts.stackIndex) || 1));
      const stackText = stackIdx >= 2 ? `叠到第 ${stackIdx + 1} 层咯!` : '稳稳叠上去啦!';
      return finalize(stackText, 'happy', {
        badge: '✦',
        happyTone: 'gold',
        priority: 265,
        reason: 'stack_land',
        holdSec: 2.2,
        isUrgent: true,
        isExplicitInteraction: true,
      });
    }

    // 2. Urgent Attention / Alert States (auth, error, approval, question)
    const isAuth = rawKind === 'auth' || activity?.errorType === 'auth' || activity?.attentionKind === 'auth';
    const isErr = !isAuth && (rawKind === 'error' || activity?.attentionKind === 'error' || petCtx?.siren === true || activity?.status === 'error');
    const isApproval =
      rawKind === 'approval' ||
      rawKind === 'permission' ||
      activity?.attentionKind === 'approval' ||
      activity?.attentionKind === 'permission' ||
      activity?.status === 'approval' ||
      activity?.status === 'permission';
    const isQuestion =
      rawKind === 'question' ||
      activity?.attentionKind === 'question' ||
      activity?.status === 'question' ||
      (stage === 'attention' && !isErr && !isAuth && !isApproval);

    if (isAuth) {
      return finalize('需要重新授权!', 'alert', { alertTone: 'danger', badge: '!', priority: 420, reason: 'auth', isUrgent: true });
    }
    if (isErr) {
      const shortErr = redactSecrets(rawTarget);
      const text = shortErr ? `报错 · ${shortErr}` : '执行异常，需处理';
      return finalize(text, 'alert', { alertTone: 'danger', badge: '!', priority: 430, reason: 'error', isUrgent: true });
    }
    if (isApproval) {
      const shortT = redactSecrets(rawTarget);
      const text = shortT ? `待审批 · ${shortT}` : '等待你批准操作';
      return finalize(text, 'alert', { alertTone: 'warn', badge: '!', priority: 410, reason: 'approval', isUrgent: true });
    }
    if (isQuestion) {
      const shortQ = redactSecrets(rawTarget);
      const text = shortQ && shortQ.length <= 14 ? `待回复 · ${shortQ}` : '有个问题等你确认';
      return finalize(text, 'alert', { alertTone: 'warn', badge: '?', priority: 400, reason: 'question', isUrgent: true });
    }

    // Parent / Child transient actionable dispatch cues
    if (petCtx?.cue?.kind === 'dispatch_nod_flag') {
      return finalize('已派发子任务', 'happy', {
        badge: '✦',
        happyTone: 'gold',
        priority: 260,
        reason: 'dispatch',
        isUrgent: true,
      });
    }
    if (petCtx?.cue?.kind === 'ack_hop') {
      return finalize('收到子任务', 'happy', {
        badge: '✦',
        happyTone: 'mint',
        priority: 260,
        reason: 'ack_hop',
        isUrgent: true,
      });
    }

    // 3. Real Model Thinking Content (`stage === 'working'` + live thinkingText / reasoningText)
    if (stage === 'working' && rawThinking) {
      const thoughtSnippet = extractThinkingSnippet(rawThinking, thinkCols, thinkChars, {
        allowAsciiExpand: true,
        maxAsciiCols: thinkAsciiCols,
        maxAsciiChars: thinkAsciiChars,
      });
      if (thoughtSnippet) {
        const isPureLatinThought = measureDisplayCols(thoughtSnippet) === thoughtSnippet.length;
        return finalize(thoughtSnippet, 'thought', {
          priority: 230,
          reason: 'model_thinking',
          isThinkingContent: true,
          thinkingSig: computeThinkingSignature(thoughtSnippet),
          maxCols: isPureLatinThought ? M.max(thinkCols, thinkAsciiCols) : thinkCols,
          maxChars: isPureLatinThought ? M.max(thinkChars, thinkAsciiChars) : thinkChars,
        });
      }
    }

    // 4. Actionable Completion Milestone (`completed_unread`)
    if (stage === 'completed_unread' || rawKind === 'completed_unread' || rawKind === 'completed') {
      if (activity?.interrupted === true) {
        return finalize('任务已中断', 'speech', { priority: 280, reason: 'interrupted', isUrgent: true });
      }
      return finalize('任务完成 · 待查看', 'happy', {
        badge: '✦',
        happyTone: 'gold',
        priority: 320,
        reason: 'completed_unread',
        isUrgent: true,
      });
    }

    // 5. Strictly suppress ALL non-working idle / roaming / resting / homing / retiring / social fluff!
    if (
      SUPPRESSED_STAGES.has(stage) ||
      rawKind === 'idle' ||
      rawKind === 'homing' ||
      rawKind === 'retiring' ||
      opts.affiliatedEncounter === true ||
      opts.encounter === true ||
      activity?.affiliatedEncounter === true
    ) {
      return null;
    }

    // 6. Graceful Concrete Work Fallbacks ONLY when no live thinkingText is available
    if (rawKind === 'subagent' || rawKind === 'team' || subagentCount >= 1) {
      const n = M.max(1, subagentCount);
      return finalize(`调度 ${n} 个子代理`, 'speech', { priority: 210, reason: 'subagent' });
    }
    if (rawKind === 'monitoring' || activity?.workingMode === 'monitoring') {
      const cmd = extractShortCmd(rawTarget);
      return finalize(cmd ? `监控 ${cmd}` : '后台监控中', 'thought', {
        priority: 150,
        reason: 'monitoring',
        isGeneric: !cmd,
      });
    }
    if (rawKind === 'compacting' || rawKind === 'compact') {
      return finalize('压缩上下文中', 'speech', { priority: 200, reason: 'compacting' });
    }
    if (rawKind === 'scheduling') {
      return finalize('排程任务中', 'thought', { priority: 180, reason: 'scheduling' });
    }
    if (rawKind === 'planning') {
      return finalize('规划实现方案', 'thought', { priority: 180, reason: 'planning' });
    }
    if (rawKind === 'writing' || rawKind === 'editing') {
      const base = extractBasename(rawTarget);
      if (!base && stage !== 'working') return null;
      return finalize(base ? `改 ${base}` : '修改代码中', 'speech', {
        priority: 205,
        reason: 'writing',
        isGeneric: !base,
      });
    }
    if (rawKind === 'reading') {
      const base = extractBasename(rawTarget);
      if (!base && stage !== 'working') return null;
      return finalize(base ? `读 ${base}` : '阅读源码中', 'speech', {
        priority: 195,
        reason: 'reading',
        isGeneric: !base,
      });
    }
    if (rawKind === 'searching') {
      const q = extractShortQuery(rawTarget);
      if (!q && stage !== 'working') return null;
      return finalize(q ? `搜 ${q}` : '检索代码中', 'speech', {
        priority: 195,
        reason: 'searching',
        isGeneric: !q,
      });
    }
    if (rawKind === 'running' || rawKind === 'executing' || rawKind === 'runninginspect' || rawKind === 'runningsync') {
      const cmd = extractShortCmd(rawTarget);
      if (!cmd && stage !== 'working') return null;
      return finalize(cmd ? `跑 ${cmd}` : '执行命令中', 'speech', {
        priority: 210,
        reason: 'running',
        isGeneric: !cmd,
      });
    }
    if (rawKind === 'browsing' || rawKind === 'web') {
      const host = extractShortHost(rawTarget);
      if (!host && stage !== 'working') return null;
      return finalize(host ? `查 ${host}` : '联网查资料', 'speech', {
        priority: 195,
        reason: 'browsing',
        isGeneric: !host,
      });
    }
    if (rawKind === 'responding' || rawKind === 'replying' || rawKind === 'streaming') {
      return finalize('正在撰写回复', 'speech', { priority: 190, reason: 'responding' });
    }
    if (rawKind === 'thinking' || rawKind === 'learning' || rawKind === 'grilling' || stage === 'working') {
      const shortTarget = redactSecrets(rawTarget);
      if (shortTarget) {
        return finalize(`思考 · ${shortTarget}`, 'thought', {
          priority: 170,
          reason: 'thinking',
          isGeneric: false,
        });
      }
      if (opts.allowGenericThinking === false) return null;
      return finalize('正在分析方案…', 'thought', {
        priority: 155,
        reason: 'thinking',
        isGeneric: true,
      });
    }

    return null;
  }

  // Stage 18: Calm, Playful, Event-Driven Social Micro-Bubbles (Strictly separate from passive buildBubbleText!)
  const SOCIAL_BUBBLE_LINES = Object.freeze({
    high_five:    Object.freeze(['击掌!', '漂亮!']),
    tea_break:    Object.freeze(['喝杯茶歇会~', '好香!']),
    co_read:      Object.freeze(['一起看看~', '有思路了!']),
    groom_rest:   Object.freeze(['贴贴理毛~', '好舒服~']),
    rally_salute: Object.freeze(['出发干活!', '收到!']),
    warm_chat:    Object.freeze(['嗨伙伴~', '一起加油!']),
    cheer_wave:   Object.freeze(['嗨呀~', '元气满满!']),
    polite_nod:   Object.freeze(['你好呀~', '打个招呼~']),
    curious_look: Object.freeze(['咦,你好~', '看看你~']),
    surprise_hi:  Object.freeze(['哇,你好!', '嗨!']),
    polite_pass:  Object.freeze(['借过!', '请~']),
    yield_turn:   Object.freeze(['你先请~', '客气啦!']),
    leap_over:    Object.freeze(['借过!', '请~']),
    swoop_over:   Object.freeze(['借过~', '请~']),
  });

  function buildSocialBubbleText(petCtx = {}, socialOpts = {}, opts = {}) {
    if (petCtx?.dragging === true || petCtx?.inTossFall === true) return null;
    const rawKey = String(socialOpts?.choreography || socialOpts?.kind || (socialOpts?.affiliated ? 'warm_chat' : 'polite_nod'))
      .trim()
      .toLowerCase();
    const lines = SOCIAL_BUBBLE_LINES[rawKey] || SOCIAL_BUBBLE_LINES.polite_nod;
    const roleIdx = socialOpts?.role === 'B' ? 1 : (Number(opts.rotateIdx) || 0) % lines.length;
    const text = fitBubbleText(lines[roleIdx % lines.length], Number(opts.maxTextCols) || DEFAULT_CONFIG.maxTextCols, Number(opts.maxTextChars) || DEFAULT_CONFIG.maxTextChars);
    if (!text) return null;
    const isAffiliated = Boolean(socialOpts?.affiliated);
    const isPassing = rawKey === 'polite_pass' || rawKey === 'yield_turn' || rawKey === 'leap_over' || rawKey === 'swoop_over';
    return {
      text,
      style: isAffiliated && !isPassing ? 'happy' : 'speech',
      alertTone: null,
      happyTone: isAffiliated && !isPassing ? 'emerald' : null,
      badge: isAffiliated && !isPassing ? '♥' : '',
      priority: 145,
      reason: `social_${rawKey}`,
      isUrgent: false,
      isGeneric: false,
      isExplicitInteraction: false,
      isThinkingContent: false,
      isSocialMicroBubble: true,
      holdSec: isFin(Number(socialOpts?.holdSec)) && Number(socialOpts.holdSec) > 0
        ? clamp(Number(socialOpts.holdSec), 1.0, 2.8)
        : DEFAULT_CONFIG.socialHoldSec,
    };
  }

  // ============================================================================
  // 4. Geometry, Smart Wall Placement & Collision Dodging
  // ============================================================================

  function rectsOverlap(a, b, margin = 0) {
    if (!a || !b) return false;
    return !(
      a.x + a.width + margin <= b.x ||
      b.x + b.width + margin <= a.x ||
      a.y + a.height + margin <= b.y ||
      b.y + b.height + margin <= a.y
    );
  }

  function overlapArea(a, b, margin = 0) {
    if (!a || !b) return 0;
    const ox = M.max(0, M.min(a.x + a.width + margin, b.x + b.width) - M.max(a.x - margin, b.x));
    const oy = M.max(0, M.min(a.y + a.height + margin, b.y + b.height) - M.max(a.y - margin, b.y));
    return ox * oy;
  }

  function estimateBubbleDimensions(text, style, badge, ctx = null) {
    let textW = 0;
    if (ctx && isFn(ctx.measureText)) {
      try {
        ctx.font = DEFAULT_CONFIG.fontSpec;
        textW = M.ceil(ctx.measureText(text).width);
      } catch {
        textW = 0;
      }
    }
    if (!textW) {
      // Deterministic crisp width approximation: CJK ~11.2px, ASCII ~6.6px
      let w = 0;
      for (let i = 0; i < text.length; i += 1) {
        const c = text.charCodeAt(i);
        w += isWideCharCode(c) ? 11.2 : 6.6;
      }
      textW = M.ceil(w);
    }
    const leadingW = style === 'alert' ? 18 : style === 'happy' || style === 'speech' ? 12 : 6;
    const padX = style === 'thought' ? 20 : 16;
    const width = M.round(clamp(textW + leadingW + padX, 56, 296));
    const height = style === 'thought' ? 28 : DEFAULT_CONFIG.bubbleHeight;
    return { width, height, textW };
  }

  function computeBubbleLayout(pet, dims, worldCtx = {}, placedRects = []) {
    const vw = M.max(320, Number(worldCtx?.viewport?.width ?? worldCtx?.width) || 1600);
    const vh = M.max(240, Number(worldCtx?.viewport?.height ?? worldCtx?.height) || 1000);
    const tabBarY = Number(worldCtx?.tabBarY) || 38;
    const statusBarY = Number(worldCtx?.statusBarY) || (vh - 24);

    const safeLeft = 8;
    const safeRight = M.max(safeLeft + dims.width, vw - 8);
    const safeTop = clamp(tabBarY + 8, 8, vh - dims.height - 8);
    const safeBottom = clamp(statusBarY - 8, safeTop + dims.height, vh - 8);

    const px = Number(pet?.x) || vw * 0.5;
    const py = Number(pet?.y) || statusBarY;
    const petW = Number(pet?.bodyWidth) || 48;
    const petH = Number(pet?.bodyHeight) || 44;
    const orient = String(pet?.surfaceOrientation || 'floor');

    const clampRect = (rx, ry, tailSide) => {
      const cx = M.round(clamp(rx, safeLeft, safeRight - dims.width));
      const cy = M.round(clamp(ry, safeTop, safeBottom - dims.height));
      return {
        x: cx,
        y: cy,
        width: dims.width,
        height: dims.height,
        tailSide,
        tailAnchorX: M.round(clamp(px, cx + 12, cx + dims.width - 12)),
        tailAnchorY: M.round(clamp(py - petH * 0.55, cy + 8, cy + dims.height - 8)),
      };
    };

    // Build priority-ordered placement candidates respecting wall orientation
    const candidates = [];
    if (orient === 'wall-left') {
      const rightX = px + petW * 0.5 + 14;
      const midY = py - petH * 0.65 - dims.height * 0.5;
      candidates.push(clampRect(rightX, midY, 'left'));
      candidates.push(clampRect(rightX, midY - dims.height - 10, 'left'));
      candidates.push(clampRect(rightX, midY + dims.height + 10, 'left'));
      candidates.push(clampRect(rightX + 36, midY, 'left'));
    } else if (orient === 'wall-right') {
      const leftX = px - petW * 0.5 - 14 - dims.width;
      const midY = py - petH * 0.65 - dims.height * 0.5;
      candidates.push(clampRect(leftX, midY, 'right'));
      candidates.push(clampRect(leftX, midY - dims.height - 10, 'right'));
      candidates.push(clampRect(leftX, midY + dims.height + 10, 'right'));
      candidates.push(clampRect(leftX - 36, midY, 'right'));
    } else {
      const aboveY = py - petH - 14 - dims.height;
      const centerX = px - dims.width * 0.5;
      if (aboveY >= safeTop) {
        candidates.push(clampRect(centerX, aboveY, 'bottom'));
        candidates.push(clampRect(centerX, aboveY - dims.height - 10, 'bottom'));
        candidates.push(clampRect(centerX - dims.width * 0.65, aboveY, 'bottom'));
        candidates.push(clampRect(centerX + dims.width * 0.65, aboveY, 'bottom'));
        candidates.push(clampRect(centerX - dims.width - 12, aboveY, 'bottom'));
        candidates.push(clampRect(centerX + dims.width + 12, aboveY, 'bottom'));
      } else {
        // Pet perched right under top tab bar -> place cleanly below or beside
        const belowY = py + 14;
        candidates.push(clampRect(centerX, belowY, 'top'));
        candidates.push(clampRect(px + petW * 0.5 + 12, py - dims.height * 0.5, 'left'));
        candidates.push(clampRect(px - petW * 0.5 - 12 - dims.width, py - dims.height * 0.5, 'right'));
      }
    }

    // Collect obstacles: other active bubbles, hovered tooltip rect, visible modal exclusions
    const obstacles = [];
    for (let i = 0; i < placedRects.length; i += 1) {
      if (placedRects[i]) obstacles.push({ rect: placedRects[i], margin: 6 });
    }
    if (worldCtx?.hoveredTooltipRect && worldCtx.hoveredTooltipRect.width > 0) {
      obstacles.push({ rect: worldCtx.hoveredTooltipRect, margin: 8 });
    }
    const excl = worldCtx?.exclusionRects || worldCtx?.exclusions || [];
    for (let i = 0; i < excl.length; i += 1) {
      const item = excl[i];
      const r = item?.rect || item;
      if (!r || !isFin(r.width) || r.width <= 0 || r.height <= 0) continue;
      if (item?.kind && item.kind !== 'modal') continue;
      obstacles.push({ rect: r, margin: 6 });
    }

    // Also add extra dodge candidates directly outside any intersecting obstacle
    if (obstacles.length > 0 && candidates.length > 0) {
      const c0 = candidates[0];
      for (let i = 0; i < obstacles.length; i += 1) {
        const ob = obstacles[i];
        if (!rectsOverlap(c0, ob.rect, ob.margin)) continue;
        const m = ob.margin + 4;
        candidates.push(clampRect(c0.x, ob.rect.y - dims.height - m, c0.tailSide));
        candidates.push(clampRect(ob.rect.x - dims.width - m, c0.y, c0.tailSide));
        candidates.push(clampRect(ob.rect.x + ob.rect.width + m, c0.y, c0.tailSide));
        candidates.push(clampRect(c0.x, ob.rect.y + ob.rect.height + m, c0.tailSide));
      }
    }

    let best = candidates[0];
    let bestOverlap = Infinity;
    for (let i = 0; i < candidates.length; i += 1) {
      const cand = candidates[i];
      let totalOv = 0;
      for (let j = 0; j < obstacles.length; j += 1) {
        totalOv += overlapArea(cand, obstacles[j].rect, obstacles[j].margin);
      }
      if (totalOv === 0) return cand;
      if (totalOv < bestOverlap) {
        bestOverlap = totalOv;
        best = cand;
      }
    }
    return best;
  }

  // ============================================================================
  // 5. Pixel-Art Comic Canvas2D Renderer (`drawComicBubble`) — 0 DOM Nodes!
  // ============================================================================

  function fillPixelRoundedRect(ctx, x, y, w, h, p, color) {
    ctx.fillStyle = color;
    // Main horizontal band
    ctx.fillRect(x, y + p, w, h - p * 2);
    // Main vertical band
    ctx.fillRect(x + p, y, w - p * 2, h);
  }

  function strokePixelRoundedRect(ctx, x, y, w, h, p, color) {
    ctx.fillStyle = color;
    // Top & bottom straight borders
    ctx.fillRect(x + p * 2, y, w - p * 4, p);
    ctx.fillRect(x + p * 2, y + h - p, w - p * 4, p);
    // Left & right straight borders
    ctx.fillRect(x, y + p * 2, p, h - p * 4);
    ctx.fillRect(x + w - p, y + p * 2, p, h - p * 4);
    // 4 crisp pixel chamfer corners
    ctx.fillRect(x + p, y + p, p, p);
    ctx.fillRect(x + w - p * 2, y + p, p, p);
    ctx.fillRect(x + p, y + h - p * 2, p, p);
    ctx.fillRect(x + w - p * 2, y + h - p * 2, p, p);
  }

  function drawSpeechTail(ctx, x, y, w, h, tailSide, tailAnchorX, tailAnchorY, pal, p) {
    if (tailSide === 'left') {
      const ty = M.round(clamp(tailAnchorY, y + 6, y + h - 8));
      ctx.fillStyle = pal.border;
      ctx.fillRect(x - p, ty - p, p, p * 3);
      ctx.fillRect(x - p * 2, ty - p * 0.5, p, p * 2);
      ctx.fillRect(x - p * 3, ty, p, p);
      ctx.fillStyle = pal.fill;
      ctx.fillRect(x - p, ty, p * 2, p);
    } else if (tailSide === 'right') {
      const ty = M.round(clamp(tailAnchorY, y + 6, y + h - 8));
      ctx.fillStyle = pal.border;
      ctx.fillRect(x + w, ty - p, p, p * 3);
      ctx.fillRect(x + w + p, ty - p * 0.5, p, p * 2);
      ctx.fillRect(x + w + p * 2, ty, p, p);
      ctx.fillStyle = pal.fill;
      ctx.fillRect(x + w - p, ty, p * 2, p);
    } else if (tailSide === 'top') {
      const tx = M.round(clamp(tailAnchorX, x + 10, x + w - 12));
      ctx.fillStyle = pal.border;
      ctx.fillRect(tx - p * 2, y - p, p * 4, p);
      ctx.fillRect(tx - p, y - p * 2, p * 2, p);
      ctx.fillRect(tx, y - p * 3, p, p);
      ctx.fillStyle = pal.fill;
      ctx.fillRect(tx - p, y - p, p * 2, p * 2);
    } else {
      // Bottom tail pointing toward pet head
      const tx = M.round(clamp(tailAnchorX, x + 10, x + w - 12));
      ctx.fillStyle = pal.shadow;
      ctx.fillRect(tx - p + p, y + h + p, p * 2, p);
      ctx.fillStyle = pal.border;
      ctx.fillRect(tx - p * 2, y + h, p * 4, p);
      ctx.fillRect(tx - p, y + h + p, p * 2, p);
      ctx.fillRect(tx, y + h + p * 2, p, p);
      ctx.fillStyle = pal.fill;
      ctx.fillRect(tx - p, y + h - p, p * 2, p * 2);
    }
  }

  function drawThoughtCloud(ctx, x, y, w, h, tailSide, tailAnchorX, tailAnchorY, pal, p) {
    // Pixel shadow
    fillPixelRoundedRect(ctx, x + p, y + p, w, h, p, pal.shadow);
    // Scalloped cloud bumps along top & bottom
    ctx.fillStyle = pal.border;
    const step = 14;
    for (let bx = x + 8; bx < x + w - 12; bx += step) {
      ctx.fillRect(bx, y - p, 8, p);
      ctx.fillRect(bx + 2, y + h, 8, p);
    }
    fillPixelRoundedRect(ctx, x, y, w, h, p, pal.fill);
    strokePixelRoundedRect(ctx, x, y, w, h, p, pal.border);
    // Fill bump interiors so scallops blend seamlessly into cloud body
    ctx.fillStyle = pal.fill;
    for (let bx = x + 10; bx < x + w - 14; bx += step) {
      ctx.fillRect(bx, y, 4, p);
      ctx.fillRect(bx + 2, y + h - p, 4, p);
    }
    // 3 tiny trailing pixel thought dots (o o .)
    const drawDot = (dx, dy, size) => {
      ctx.fillStyle = pal.border;
      ctx.fillRect(dx - 1, dy - 1, size + 2, size + 2);
      ctx.fillStyle = pal.fill;
      ctx.fillRect(dx, dy, size, size);
    };
    if (tailSide === 'left') {
      const ty = M.round(clamp(tailAnchorY, y + 6, y + h - 8));
      drawDot(x - 6, ty - 2, 4);
      drawDot(x - 12, ty + 1, 3);
      drawDot(x - 16, ty + 3, 2);
    } else if (tailSide === 'right') {
      const ty = M.round(clamp(tailAnchorY, y + 6, y + h - 8));
      drawDot(x + w + 2, ty - 2, 4);
      drawDot(x + w + 9, ty + 1, 3);
      drawDot(x + w + 14, ty + 3, 2);
    } else if (tailSide === 'top') {
      const tx = M.round(clamp(tailAnchorX, x + 10, x + w - 12));
      drawDot(tx - 2, y - 6, 4);
      drawDot(tx, y - 12, 3);
      drawDot(tx + 1, y - 16, 2);
    } else {
      const tx = M.round(clamp(tailAnchorX, x + 10, x + w - 12));
      drawDot(tx - 2, y + h + 3, 4);
      drawDot(tx, y + h + 9, 3);
      drawDot(tx + 1, y + h + 14, 2);
    }
  }

  function drawLeadingEmblem(ctx, style, badge, x, y, h, pal) {
    const cy = M.round(y + h * 0.5);
    if (style === 'alert') {
      // Crisp 12x12 pixel alert badge box with '!' or '?'
      const bx = x + 6;
      const by = cy - 6;
      ctx.fillStyle = pal.badgeBg;
      ctx.fillRect(bx, by, 12, 12);
      ctx.fillStyle = pal.badgeInk;
      if (badge === '?') {
        ctx.fillRect(bx + 4, by + 2, 4, 2);
        ctx.fillRect(bx + 7, by + 4, 2, 2);
        ctx.fillRect(bx + 5, by + 5, 2, 2);
        ctx.fillRect(bx + 5, by + 9, 2, 2);
      } else {
        ctx.fillRect(bx + 5, by + 2, 2, 5);
        ctx.fillRect(bx + 5, by + 9, 2, 2);
      }
      return 21;
    }
    if (style === 'happy') {
      // Crisp pixel sparkle / heart / note emblem
      const ex = x + 7;
      const ey = cy - 3;
      ctx.fillStyle = pal.badgeBg;
      if (badge === '♥') {
        ctx.fillRect(ex, ey, 2, 2);
        ctx.fillRect(ex + 3, ey, 2, 2);
        ctx.fillRect(ex, ey + 2, 5, 2);
        ctx.fillRect(ex + 1, ey + 4, 3, 1);
        ctx.fillRect(ex + 2, ey + 5, 1, 1);
      } else if (badge === '♪') {
        ctx.fillRect(ex + 2, ey, 2, 5);
        ctx.fillRect(ex + 4, ey, 2, 2);
        ctx.fillRect(ex, ey + 4, 3, 2);
      } else {
        // 4-point pixel sparkle star ✦
        ctx.fillRect(ex + 2, ey, 2, 6);
        ctx.fillRect(ex, ey + 2, 6, 2);
      }
      return 16;
    }
    if (style === 'speech') {
      // Tiny crisp 4x4 model-accent pixel dot
      ctx.fillStyle = pal.dotColor;
      ctx.fillRect(x + 7, cy - 2, 4, 4);
      return 15;
    }
    // thought style: clean open margin
    return 10;
  }

  function drawComicBubble(ctx, bubble, theme = 'obsidian-dark') {
    if (!ctx || !bubble || !bubble.text) return false;
    const alpha = clamp(Number(bubble.alpha ?? 1), 0, 1);
    if (alpha <= 0.01) return false;

    const style = BUBBLE_STYLES.includes(bubble.style) ? bubble.style : 'speech';
    const pal = getBubblePalette(style, theme, {
      accentColor: bubble.accentColor,
      alertTone: bubble.alertTone,
      happyTone: bubble.happyTone,
    });
    const rect = bubble.rect || {
      x: M.round(Number(bubble.x) || 40),
      y: M.round(Number(bubble.y) || 40),
      width: M.round(Number(bubble.width) || 120),
      height: M.round(Number(bubble.height) || DEFAULT_CONFIG.bubbleHeight),
      tailSide: bubble.tailSide || 'bottom',
      tailAnchorX: M.round((Number(bubble.x) || 40) + 40),
      tailAnchorY: M.round((Number(bubble.y) || 40) + 12),
    };

    const p = 2;
    const scale = clamp(Number(bubble.scale ?? 1), 0.5, 1.25);
    const floatY = Number(bubble.floatY) || 0;
    const x = M.round(rect.x);
    const y = M.round(rect.y + floatY);
    const w = M.round(rect.width);
    const h = M.round(rect.height);

    const hasSave = isFn(ctx.save) && isFn(ctx.restore);
    if (hasSave) ctx.save();
    const prevAlpha = ctx.globalAlpha;
    if (typeof prevAlpha === 'number') ctx.globalAlpha = prevAlpha * alpha;

    if (scale !== 1 && isFn(ctx.translate) && isFn(ctx.scale)) {
      const pivX = rect.tailSide === 'left' ? x : rect.tailSide === 'right' ? x + w : M.round(x + w * 0.5);
      const pivY = rect.tailSide === 'top' ? y : y + h;
      ctx.translate(pivX, pivY);
      ctx.scale(scale, scale);
      ctx.translate(-pivX, -pivY);
    }

    if (style === 'thought') {
      drawThoughtCloud(ctx, x, y, w, h, rect.tailSide, rect.tailAnchorX, rect.tailAnchorY, pal, p);
    } else {
      // Crisp 2px pixel drop shadow
      fillPixelRoundedRect(ctx, x + p, y + p, w, h, p, pal.shadow);
      // Bubble body fill
      fillPixelRoundedRect(ctx, x, y, w, h, p, pal.fill);
      // Subtle top inner specular highlight
      ctx.fillStyle = pal.highlight;
      ctx.fillRect(x + p * 2, y + p, w - p * 4, 1);

      if (style === 'alert') {
        // Double pixel accent rim for unmistakable alert visibility
        strokePixelRoundedRect(ctx, x + p, y + p, w - p * 2, h - p * 2, 1, pal.innerAccent);
      } else if (style === 'happy') {
        // Cheerful pastel inner accent stripe + tiny corner sparkle pixel
        ctx.fillStyle = pal.innerAccent;
        ctx.fillRect(x + p * 2, y + h - p - 2, w - p * 4, 2);
        ctx.fillRect(x + w - 7, y + 4, 2, 2);
      }

      strokePixelRoundedRect(ctx, x, y, w, h, p, pal.border);
      drawSpeechTail(ctx, x, y, w, h, rect.tailSide, rect.tailAnchorX, rect.tailAnchorY, pal, p);
    }

    const textOffsetX = drawLeadingEmblem(ctx, style, bubble.badge, x, y, h, pal);

    if (isFn(ctx.fillText)) {
      ctx.font = DEFAULT_CONFIG.fontSpec;
      ctx.fillStyle = pal.ink;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(bubble.text, x + textOffsetX, M.round(y + h * 0.5 + 0.5));
    }

    if (hasSave) {
      ctx.restore();
    } else if (typeof prevAlpha === 'number') {
      ctx.globalAlpha = prevAlpha;
    }
    return true;
  }

  // ============================================================================
  // 6. Anti-Spam Comic Bubble Scheduler (`createComicBubbleManager`)
  // ============================================================================

  function evaluateAnimation(b, cfg) {
    const popIn = M.max(0.04, cfg.popInSec);
    const hold = M.max(0.4, b.holdSec);
    const fadeOut = M.max(0.05, cfg.fadeOutSec);
    const t = b.elapsedSec;

    if (t < popIn) {
      const u = clamp(t / popIn, 0, 1);
      // Elastic spring: 0.72 -> 1.05 (at u~0.68) -> 1.0
      let scale;
      if (u < 0.68) {
        const p = u / 0.68;
        scale = 0.72 + (1.05 - 0.72) * (1 - (1 - p) * (1 - p));
      } else {
        const p = (u - 0.68) / 0.32;
        scale = 1.05 - 0.05 * p;
      }
      return {
        phase: 'pop_in',
        scale: +scale.toFixed(3),
        alpha: +clamp(0.18 + (u / 0.72) * 0.82, 0.18, 1).toFixed(3),
        floatY: +((1 - u) * 3.5).toFixed(2),
        expired: false,
      };
    }

    if (t < popIn + hold) {
      const ht = t - popIn;
      return {
        phase: 'hold',
        scale: 1,
        alpha: 1,
        floatY: +(M.sin(ht * 2.2) * 0.7).toFixed(2),
        expired: false,
      };
    }

    const ft = t - (popIn + hold);
    const u = clamp(ft / fadeOut, 0, 1);
    return {
      phase: 'fade_out',
      scale: +(1 - 0.04 * u).toFixed(3),
      alpha: +(1 - u).toFixed(3),
      floatY: +(-4 * u).toFixed(2),
      expired: ft >= fadeOut - 1e-5,
    };
  }

  function createComicBubbleManager(initialOpts = {}) {
    const config = {
      ...DEFAULT_CONFIG,
      ...(initialOpts.config || {}),
    };
    for (const k of Object.keys(DEFAULT_CONFIG)) {
      if (initialOpts[k] !== undefined) config[k] = initialOpts[k];
    }

    const rng = isFn(initialOpts.rng)
      ? initialOpts.rng
      : initialOpts.seed != null
        ? createSeededRng(initialOpts.seed)
        : M.random;

    let simTimeSec = 0;
    let seq = 0;
    let lastSocialBubbleAt = -999;
    const socialPairCooldowns = new Map(); // pairKey -> expireSimTimeSec
    const petMemory = new Map();     // sessionId -> PerPetBubbleMemory
    const activeBubbles = new Map(); // sessionId -> ActiveBubble

    function ensurePetMemory(sessionId) {
      let mem = petMemory.get(sessionId);
      if (!mem) {
        mem = {
          sessionId,
          nextPeriodicAt: simTimeSec + randRange(rng, config.cadenceMinSec, config.cadenceMaxSec),
          lastPopAt: -999,
          lastShownText: '',
          lastShownTextAt: -999,
          lastActionKey: '',
          lastThinkingSig: '',
          lastStage: '',
          lastCueKind: '',
          completedBubbleShown: false,
          rotateIdx: 0,
        };
        petMemory.set(sessionId, mem);
      }
      return mem;
    }

    function computeHoldSec(style) {
      if (style === 'alert') return config.alertHoldSec;
      return randRange(rng, config.holdMinSec, config.holdMaxSec);
    }

    function activateBubble(pet, spec, worldCtx, ctxForMeasure = null, activateOpts = null) {
      const sessionId = String(pet?.sessionId || pet?.id || '').trim();
      if (!sessionId || !spec || !spec.text) return null;
      const maxC = M.max(1, M.floor(Number(config.maxConcurrent) || 2));
      const maxNormalBase = M.max(1, M.min(maxC, M.floor(Number(config.maxNormalConcurrent) || 1)));
      const isAlertStyle = spec.style === 'alert';
      const isThinkingBubble = Boolean(spec.isThinkingContent);
      let hasActiveThinking = false;
      for (const b of activeBubbles.values()) {
        if (b.isThinkingContent) {
          hasActiveThinking = true;
          break;
        }
      }
      const maxNormal =
        initialOpts.maxNormalConcurrent === undefined &&
        initialOpts.config?.maxNormalConcurrent === undefined &&
        (isThinkingBubble || hasActiveThinking)
          ? M.max(maxNormalBase, M.min(maxC, M.floor(Number(config.maxThinkingConcurrent) || 2)))
          : maxNormalBase;

      const allowEqualPreempt = Boolean(activateOpts && activateOpts.explicitTrigger);

      // Enforce maxNormalConcurrent (1 for tool fallback; 2 when distinct working pets have live thinking content)
      if (!isAlertStyle && !activeBubbles.has(sessionId)) {
        let normalCount = 0;
        let lowestNormalId = null;
        let lowestNormalPrio = Infinity;
        let oldestNormalAt = Infinity;
        for (const [id, b] of activeBubbles.entries()) {
          if (b.style === 'alert') continue;
          normalCount += 1;
          if (b.priority < lowestNormalPrio || (b.priority === lowestNormalPrio && b.createdAt < oldestNormalAt)) {
            lowestNormalPrio = b.priority;
            oldestNormalAt = b.createdAt;
            lowestNormalId = id;
          }
        }
        if (normalCount >= maxNormal) {
          const prioWins = allowEqualPreempt ? spec.priority >= lowestNormalPrio : spec.priority > lowestNormalPrio;
          const canPreemptNormal =
            Boolean(lowestNormalId) &&
            (prioWins ||
              Boolean(spec.isExplicitInteraction) ||
              Boolean(activateOpts && activateOpts.force));
          if (canPreemptNormal) {
            activeBubbles.delete(lowestNormalId);
          } else {
            return null;
          }
        }
      }

      // Enforce overall maxConcurrent (default 2) strictly (alerts can occupy 2nd slot or preempt lower priority)
      if (!activeBubbles.has(sessionId) && activeBubbles.size >= maxC) {
        let lowestId = null;
        let lowestPrio = Infinity;
        let oldestCreated = Infinity;
        for (const [id, b] of activeBubbles.entries()) {
          if (b.priority < lowestPrio || (b.priority === lowestPrio && b.createdAt < oldestCreated)) {
            lowestPrio = b.priority;
            oldestCreated = b.createdAt;
            lowestId = id;
          }
        }
        const totalPrioWins = allowEqualPreempt ? spec.priority >= lowestPrio : spec.priority > lowestPrio;
        if (lowestId && (totalPrioWins || Boolean(spec.isExplicitInteraction) || Boolean(activateOpts && activateOpts.force))) {
          activeBubbles.delete(lowestId);
        } else {
          return null;
        }
      }

      const mem = ensurePetMemory(sessionId);
      mem.lastPopAt = simTimeSec;
      mem.lastShownText = spec.text;
      mem.lastShownTextAt = simTimeSec;
      if (isThinkingBubble && spec.thinkingSig) {
        mem.lastThinkingSig = spec.thinkingSig;
      }
      mem.rotateIdx += 1;
      mem.nextPeriodicAt = simTimeSec + randRange(rng, config.cadenceMinSec, config.cadenceMaxSec);

      const dims = estimateBubbleDimensions(spec.text, spec.style, spec.badge, ctxForMeasure);
      const placed = [];
      for (const [id, b] of activeBubbles.entries()) {
        if (id !== sessionId && b.rect) placed.push(b.rect);
      }
      const rect = computeBubbleLayout(pet, dims, worldCtx, placed);

      const bubble = {
        id: ++seq,
        sessionId,
        species: pet?.species || 'clawd',
        text: spec.text,
        style: spec.style,
        alertTone: spec.alertTone,
        happyTone: spec.happyTone,
        badge: spec.badge,
        accentColor: pet?.accentColor || pet?.modelAccent || null,
        priority: spec.priority,
        reason: spec.reason,
        isThinkingContent: isThinkingBubble,
        ignoreHover: Boolean(activateOpts && activateOpts.ignoreHover),
        createdAt: simTimeSec,
        elapsedSec: 0,
        holdSec: isFin(spec.holdSec) && spec.holdSec > 0 ? spec.holdSec : computeHoldSec(spec.style),
        phase: 'pop_in',
        scale: 0.72,
        alpha: 0.18,
        floatY: 3.5,
        dims,
        rect,
      };
      activeBubbles.set(sessionId, bubble);
      return snapshotBubble(bubble);
    }

    function triggerBubble(pet, activity = {}, directorState = null, worldCtx = {}, opts = {}) {
      const sessionId = String(pet?.sessionId || pet?.id || '').trim();
      if (!sessionId) return null;
      if (pet?.dragging === true || pet?.inTossFall === true) {
        activeBubbles.delete(sessionId);
        return null;
      }
      if (worldCtx?.hoveredSessionId && worldCtx.hoveredSessionId === sessionId && !opts.ignoreHover) {
        activeBubbles.delete(sessionId);
        return null;
      }
      const mem = ensurePetMemory(sessionId);
      const spec = buildBubbleText(pet, activity, directorState, {
        ...opts,
        rotateIdx: mem.rotateIdx,
        lastText: mem.lastShownText,
        maxTextCols: config.maxTextCols,
        maxTextChars: config.maxTextChars,
        maxThinkingCols: config.maxThinkingCols,
        maxThinkingChars: config.maxThinkingChars,
        maxThinkingAsciiCols: config.maxThinkingAsciiCols,
        maxThinkingAsciiChars: config.maxThinkingAsciiChars,
      });
      if (!spec || !spec.text) return null;
      if (opts.priority != null) spec.priority = opts.priority;
      return activateBubble(pet, spec, worldCtx, opts.ctx || null, { ...opts, explicitTrigger: true });
    }

    function triggerSocialBubble(pet, socialOpts = {}, worldCtx = {}, opts = {}) {
      const sessionId = String(pet?.sessionId || pet?.id || '').trim();
      if (!sessionId) return null;
      if (pet?.visible === false || pet?.dragging === true || pet?.inTossFall === true) return null;
      if (worldCtx?.hoveredSessionId && worldCtx.hoveredSessionId === sessionId) return null;
      // Never crowd or preempt active working/thinking/completion/alert bubbles!
      for (const b of activeBubbles.values()) {
        if (b.priority >= 145) return null;
      }
      const bypassCooldown = Boolean(opts.bypassCooldown);
      const peerId = String(socialOpts?.peerId || '').trim();
      const pk = peerId ? (sessionId < peerId ? `${sessionId}\x00${peerId}` : `${peerId}\x00${sessionId}`) : sessionId;
      if (!bypassCooldown) {
        if (simTimeSec - lastSocialBubbleAt < config.socialGlobalCooldownSec) return null;
        const pairExp = socialPairCooldowns.get(pk) || -999;
        if (simTimeSec < pairExp) return null;
      }
      const mem = ensurePetMemory(sessionId);
      const spec = buildSocialBubbleText(pet, socialOpts, {
        rotateIdx: mem.rotateIdx,
        maxTextCols: config.maxTextCols,
        maxTextChars: config.maxTextChars,
      });
      if (!spec || !spec.text) return null;
      const res = activateBubble(pet, spec, worldCtx, opts.ctx || null, { ignoreHover: false, explicitTrigger: false });
      if (res) {
        lastSocialBubbleAt = simTimeSec;
        socialPairCooldowns.set(pk, simTimeSec + config.socialPairCooldownSec);
        if (socialPairCooldowns.size > 64) {
          for (const [k, exp] of socialPairCooldowns.entries()) {
            if (simTimeSec >= exp) socialPairCooldowns.delete(k);
          }
        }
      }
      return res;
    }

    function step(pets = [], worldCtx = {}, dtSec = 0.1) {
      const dt = clamp(Number(dtSec) || 0, 0, 2.0);
      simTimeSec += dt;
      const hoveredId = worldCtx?.hoveredSessionId ? String(worldCtx.hoveredSessionId) : null;
      const petById = new Map();

      // 1. Index visible pets and immediately suppress hovered pet's bubble (except explicit ignoreHover pet bursts!)
      for (let i = 0; i < pets.length; i += 1) {
        const p = pets[i];
        const id = String(p?.sessionId || p?.id || '').trim();
        if (!id) continue;
        petById.set(id, p);
      }

      if (hoveredId && activeBubbles.has(hoveredId)) {
        const hoveredBubble = activeBubbles.get(hoveredId);
        if (!hoveredBubble || !hoveredBubble.ignoreHover) {
          activeBubbles.delete(hoveredId);
        }
      }

      // 2. Advance existing active bubbles & prune vanished/hidden/dragged/tossed/expired ones
      for (const [id, b] of [...activeBubbles.entries()]) {
        const pet = petById.get(id);
        if (
          !pet ||
          pet.visible === false ||
          pet.dragging === true ||
          pet.inTossFall === true ||
          (id === hoveredId && !b.ignoreHover)
        ) {
          activeBubbles.delete(id);
          continue;
        }
        b.elapsedSec += dt;
        const anim = evaluateAnimation(b, config);
        if (anim.expired) {
          activeBubbles.delete(id);
          continue;
        }
        b.phase = anim.phase;
        b.scale = anim.scale;
        b.alpha = anim.alpha;
        b.floatY = anim.floatY;
      }

      // 3. Collect strictly useful event-triggered & calm periodic candidates (ZERO idle/fluff spam)
      const candidates = [];
      for (const [id, pet] of petById.entries()) {
        if (pet.dragging === true || pet.inTossFall === true) {
          const dragMem = petMemory.get(id);
          if (dragMem) dragMem.lastCueKind = '';
          continue;
        }
        if (pet.visible === false || pet.stage === 'spawning' || id === hoveredId) continue;
        const mem = ensurePetMemory(id);
        const activity = pet.activity || pet.liveActivity || {};
        const directorState = pet.directorState || pet.behavior || null;
        const stage = String(pet.stage || '').trim().toLowerCase();
        const actKind = String(activity.actionKind || activity.activityKind || directorState?.activityCategory || '').trim().toLowerCase();
        const actTarget = redactSecrets(String(activity.actionTarget || activity.target || activity.command || activity.filePath || ''));
        const actionKey = `${actKind}|${actTarget}`;
        const cueKind = pet.cue?.kind ? String(pet.cue.kind) : '';
        const rawThinking = String(
          activity.thinkingText ||
          pet.thinkingText ||
          activity.reasoningText ||
          pet.reasoningText ||
          pet.activityDetail?.thinkingText ||
          pet.activityDetail?.reasoningText ||
          ''
        ).trim();
        const thoughtSnippet =
          stage === 'working' && rawThinking
            ? extractThinkingSnippet(rawThinking, config.maxThinkingCols, config.maxThinkingChars, {
                allowAsciiExpand: true,
                maxAsciiCols: config.maxThinkingAsciiCols,
                maxAsciiChars: config.maxThinkingAsciiChars,
              })
            : '';
        const thoughtSig = thoughtSnippet ? computeThinkingSignature(thoughtSnippet) : '';

        if (stage !== 'completed_unread') {
          mem.completedBubbleShown = false;
        }
        if (stage !== 'working') {
          mem.lastThinkingSig = '';
        }

        const stageChanged = mem.lastStage !== '' && mem.lastStage !== stage;
        const actionChanged = mem.lastActionKey !== '' && mem.lastActionKey !== actionKey && Boolean(actKind);
        const hasLiveThought = stage === 'working' && Boolean(thoughtSnippet && thoughtSig);
        const thoughtChanged = hasLiveThought && !isSameThoughtStream(mem.lastThinkingSig, thoughtSig);

        const isAlertEvent =
          stage === 'attention' ||
          actKind === 'error' ||
          actKind === 'auth' ||
          actKind === 'approval' ||
          actKind === 'permission' ||
          actKind === 'question';
        const isCompletedEntry = stage === 'completed_unread' && stageChanged && !mem.completedBubbleShown;
        const isExplicitCue =
          Boolean(cueKind) &&
          cueKind !== mem.lastCueKind &&
          (cueKind === 'pet' || cueKind === 'stack_land' || cueKind === 'stack_wave_hop');
        const isActionableCue =
          Boolean(cueKind) &&
          cueKind !== mem.lastCueKind &&
          (cueKind === 'dispatch_nod_flag' || cueKind === 'ack_hop');

        const sinceLastPop = simTimeSec - mem.lastPopAt;
        const urgentCooledDown = sinceLastPop >= config.urgentEventCooldownSec;
        const thoughtCooledDown = sinceLastPop >= config.minThoughtCooldownSec;
        const normalCooledDown = sinceLastPop >= config.minEventCooldownSec;

        let triggerMode = '';
        if (isExplicitCue || (isActionableCue && urgentCooledDown)) {
          triggerMode = 'cue';
        } else if (isAlertEvent && (stageChanged || actionChanged || mem.lastStage === '') && urgentCooledDown) {
          triggerMode = 'alert';
        } else if (isCompletedEntry && urgentCooledDown) {
          triggerMode = 'completed';
        } else if (thoughtChanged && thoughtCooledDown) {
          triggerMode = 'thought';
        } else if (stage === 'working' && !hasLiveThought && (actionChanged || stageChanged) && normalCooledDown) {
          triggerMode = 'work_change';
        } else if (stage === 'working' && simTimeSec >= mem.nextPeriodicAt && !activeBubbles.has(id)) {
          triggerMode = 'periodic';
        }

        mem.lastStage = stage;
        mem.lastActionKey = actionKey;
        mem.lastCueKind = cueKind;

        if (!triggerMode) continue;

        const spec = buildBubbleText(pet, activity, directorState, {
          rotateIdx: mem.rotateIdx,
          lastText: mem.lastShownText,
          maxTextCols: config.maxTextCols,
          maxTextChars: config.maxTextChars,
          maxThinkingCols: config.maxThinkingCols,
          maxThinkingChars: config.maxThinkingChars,
          maxThinkingAsciiCols: config.maxThinkingAsciiCols,
          maxThinkingAsciiChars: config.maxThinkingAsciiChars,
          // Periodic ticks NEVER pop generic target-less thinking; only concrete work or real thinking!
          allowGenericThinking: triggerMode === 'work_change' && stageChanged,
        });

        if (!spec || !spec.text) {
          // Reschedule calm periodic timer if quiet/generic so we don't spin every frame
          if (triggerMode === 'periodic') {
            mem.nextPeriodicAt = simTimeSec + randRange(rng, config.cadenceMinSec, config.cadenceMaxSec);
          }
          continue;
        }

        // Periodic refresh is strictly for concrete (non-generic) active work only
        if (triggerMode === 'periodic' && spec.isGeneric) {
          mem.nextPeriodicAt = simTimeSec + randRange(rng, config.cadenceMinSec, config.cadenceMaxSec);
          continue;
        }

        // Suppress duplicate identical text within sameTextCooldownSec (60s), except explicit pet or fresh alert
        const isDuplicateRecent =
          !spec.isExplicitInteraction &&
          triggerMode !== 'alert' &&
          triggerMode !== 'completed' &&
          mem.lastShownText === spec.text &&
          (simTimeSec - mem.lastShownTextAt) < config.sameTextCooldownSec;
        if (isDuplicateRecent) {
          if (triggerMode === 'periodic') {
            mem.nextPeriodicAt = simTimeSec + randRange(rng, config.cadenceMinSec, config.cadenceMaxSec);
          }
          continue;
        }

        if (triggerMode === 'completed') {
          mem.completedBubbleShown = true;
        }

        candidates.push({ pet, spec });
      }

      // Sort candidates highest priority first so alerts/completions win the budget!
      candidates.sort((a, b) => b.spec.priority - a.spec.priority);
      for (let i = 0; i < candidates.length; i += 1) {
        activateBubble(candidates[i].pet, candidates[i].spec, worldCtx, worldCtx?.ctx || null);
      }

      // 4. Recompute live positions & mutual collision dodging for all active bubbles
      const ordered = Array.from(activeBubbles.values()).sort((a, b) => b.priority - a.priority || a.createdAt - b.createdAt);
      const placed = [];
      for (let i = 0; i < ordered.length; i += 1) {
        const b = ordered[i];
        const pet = petById.get(b.sessionId);
        if (!pet) continue;
        b.rect = computeBubbleLayout(pet, b.dims, worldCtx, placed);
        placed.push(b.rect);
      }

      return getActiveBubbles();
    }

    function render(ctx, theme = 'obsidian-dark') {
      if (!ctx || activeBubbles.size === 0) return 0;
      const ordered = Array.from(activeBubbles.values()).sort((a, b) => a.priority - b.priority || a.createdAt - b.createdAt);
      let drawn = 0;
      for (let i = 0; i < ordered.length; i += 1) {
        if (drawComicBubble(ctx, ordered[i], theme)) drawn += 1;
      }
      return drawn;
    }

    function snapshotBubble(b) {
      return {
        id: b.id,
        sessionId: b.sessionId,
        species: b.species,
        text: b.text,
        style: b.style,
        alertTone: b.alertTone,
        happyTone: b.happyTone,
        badge: b.badge,
        accentColor: b.accentColor,
        priority: b.priority,
        reason: b.reason,
        isThinkingContent: Boolean(b.isThinkingContent),
        phase: b.phase,
        scale: b.scale,
        alpha: b.alpha,
        floatY: b.floatY,
        elapsedSec: +b.elapsedSec.toFixed(3),
        holdSec: +b.holdSec.toFixed(3),
        tailSide: b.rect ? b.rect.tailSide : 'bottom',
        rect: b.rect ? { ...b.rect } : null,
      };
    }

    function getActiveBubbles() {
      const out = [];
      for (const b of activeBubbles.values()) out.push(snapshotBubble(b));
      out.sort((a, b) => b.priority - a.priority || a.id - b.id);
      return out;
    }

    function hasActiveBubbles() {
      return activeBubbles.size > 0;
    }

    function getRenderSignature() {
      if (activeBubbles.size === 0) return 'none';
      const parts = [];
      for (const b of activeBubbles.values()) {
        const rx = b.rect ? M.round(b.rect.x) : 0;
        const ry = b.rect ? M.round(b.rect.y + b.floatY) : 0;
        const aq = M.round(b.alpha * 20);
        const sq = M.round(b.scale * 20);
        parts.push(`${b.id}:${b.style}:${rx},${ry}:${aq}:${sq}:${b.text}`);
      }
      parts.sort();
      return parts.join('|');
    }

    function removePet(sessionId) {
      const id = String(sessionId || '').trim();
      const hadActive = activeBubbles.delete(id);
      const hadMem = petMemory.delete(id);
      return hadActive || hadMem;
    }

    function reset() {
      activeBubbles.clear();
      petMemory.clear();
      socialPairCooldowns.clear();
      lastSocialBubbleAt = -999;
      simTimeSec = 0;
    }

    return {
      config,
      step,
      render,
      triggerBubble,
      triggerSocialBubble,
      hasActiveBubbles,
      getActiveBubbles,
      getRenderSignature,
      getTrackedPetCount: () => petMemory.size,
      removePet,
      reset,
    };
  }

  // ============================================================================
  // 7. Public Module Export (Node CommonJS + Browser Global)
  // ============================================================================

  const api = Object.freeze({
    BUBBLE_STYLES,
    SOCIAL_BUBBLE_LINES,
    DEFAULT_CONFIG,
    isLightTheme,
    getBubblePalette,
    redactSecrets,
    measureDisplayCols,
    fitBubbleText,
    extractThinkingSnippet,
    buildBubbleText,
    buildSocialBubbleText,
    estimateBubbleDimensions,
    computeBubbleLayout,
    drawComicBubble,
    createSeededRng,
    createComicBubbleManager,
  });

  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  G.__ORCA_PRISM_COMIC_BUBBLES__ = api;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__ORCA_PRISM_COMIC_BUBBLES__ = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
