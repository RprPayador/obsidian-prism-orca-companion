// Pure Node MS-SHLLINK (.lnk) binary reader/writer for Orca.exe shortcuts (ADR-002: zero PowerShell/WMI/taskkill)
'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { IS_WIN, assertSafeRegularFileSync, writeFileAtomicNoSymlinkSync } = require('../utils/fs-safe.cjs');

const CDP_OPT_IN_SWITCH = '--remote-debugging-port=0';
const PATCHED_SHORTCUTS_FILENAME = '.patched-shortcuts.json';
const CONHOST_EXE_PATH = 'C:\\Windows\\System32\\conhost.exe';
const LAUNCHER_SCRIPT_BASENAME = 'launch-orca.mjs';

const LNK_HEADER_SIZE = 0x4c;
const LNK_MAX_FILE_BYTES = 1024 * 1024;
const LNK_SCAN_MAX_DEPTH = 3;
const LNK_SCAN_MAX_FILES = 2000;
const LNK_CLSID = Buffer.from([
  0x01, 0x14, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00,
  0xc0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46,
]);

const LNK_FLAG_HAS_IDLIST = 0x00000001;
const LNK_FLAG_HAS_LINK_INFO = 0x00000002;
const LNK_FLAG_HAS_NAME = 0x00000004;
const LNK_FLAG_HAS_RELATIVE_PATH = 0x00000008;
const LNK_FLAG_HAS_WORKING_DIR = 0x00000010;
const LNK_FLAG_HAS_ARGUMENTS = 0x00000020;
const LNK_FLAG_HAS_ICON_LOCATION = 0x00000040;
const LNK_FLAG_IS_UNICODE = 0x00000080;
const LNK_FLAG_HAS_EXP_STRING = 0x00000200;
const EXTRA_SIG_PROPERTY_STORE = 0xa0000009;
const EXTRA_SIG_ENV_BLOCK = 0xa0000001;

const WIN_DESKTOP_REG_QUERIES = Object.freeze([
  Object.freeze({
    key: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders',
    value: 'Desktop',
  }),
  Object.freeze({
    key: 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders',
    value: 'Common Desktop',
  }),
]);

// --- Lexical flag helpers (linear scan, zero regex ReDoS) ---

function hasRemoteDebuggingPortSwitch(commandLine) {
  const raw = String(commandLine || '');
  if (!raw) return false;
  const low = raw.toLowerCase();
  const needle = '--remote-debugging-port';
  let from = 0;
  while (from <= low.length - needle.length) {
    const idx = low.indexOf(needle, from);
    if (idx < 0) return false;
    const prev = idx === 0 ? ' ' : low[idx - 1];
    const afterIdx = idx + needle.length;
    const next = afterIdx >= low.length ? ' ' : low[afterIdx];
    const prevOk = prev === ' ' || prev === '\t' || prev === '"' || prev === "'";
    const nextOk = next === '=' || next === ' ' || next === '\t' || next === '"' || next === "'";
    if (prevOk && nextOk) return true;
    from = idx + needle.length;
  }
  return false;
}

function appendCdpFlagToArguments(rawArgs) {
  const orig = String(rawArgs || '');
  if (hasRemoteDebuggingPortSwitch(orig)) {
    return { args: orig, changed: false };
  }
  const trimmed = orig.trim();
  if (!trimmed) {
    return { args: CDP_OPT_IN_SWITCH, changed: true };
  }
  return { args: `${trimmed} ${CDP_OPT_IN_SWITCH}`, changed: true };
}

function stripCdpFlagFromArguments(rawArgs) {
  const s = String(rawArgs || '');
  if (!s) return { args: '', changed: false };
  const tokens = [];
  let i = 0;
  const len = s.length;
  let removed = false;
  while (i < len) {
    while (i < len && (s[i] === ' ' || s[i] === '\t' || s[i] === '\r' || s[i] === '\n')) i += 1;
    if (i >= len) break;
    const start = i;
    let inQuote = '';
    while (i < len) {
      const ch = s[i];
      if (inQuote) {
        if (ch === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (ch === inQuote) inQuote = '';
        i += 1;
      } else {
        if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') break;
        if (ch === '"' || ch === "'") inQuote = ch;
        i += 1;
      }
    }
    const tok = s.slice(start, i);
    const unquoted =
      (tok.startsWith('"') && tok.endsWith('"')) || (tok.startsWith("'") && tok.endsWith("'"))
        ? tok.slice(1, -1)
        : tok;
    if (unquoted.toLowerCase() === CDP_OPT_IN_SWITCH) {
      removed = true;
    } else {
      tokens.push(tok);
    }
  }
  if (!removed) return { args: s, changed: false };
  return { args: tokens.join(' '), changed: true };
}

// Strict matcher for Orca Desktop main executable shortcuts only (excludes uninstallers/updaters/helpers)
function isOrcaShortcutTarget(targetPath) {
  const cleaned = String(targetPath || '').trim().replace(/^["']+|["']+$/g, '');
  if (!cleaned) return false;
  const norm = cleaned.replace(/\\/g, '/').toLowerCase();
  if (
    norm.includes('uninstall') ||
    norm.includes('squirrel') ||
    norm.includes('chrome_crashpad_handler') ||
    norm.includes('obsidian-prism')
  ) {
    return false;
  }
  const parts = norm.split('/');
  const base = (parts[parts.length - 1] || '').trim();
  return base === 'orca.exe';
}

function isLauncherShortcut(targetPath, argsStr = '') {
  const normTarget = String(targetPath || '').trim().replace(/^["']+|["']+$/g, '').replace(/\\/g, '/').toLowerCase();
  const base = normTarget.split('/').pop() || '';
  if (base !== 'conhost.exe') return false;
  const lowArgs = String(argsStr || '').toLowerCase();
  return lowArgs.includes(LAUNCHER_SCRIPT_BASENAME);
}

function extractExtraDataBlocksBySig(extraBuf, targetSig) {
  const blocks = [];
  if (!Buffer.isBuffer(extraBuf) || extraBuf.length < 4) return blocks;
  let off = 0;
  while (off + 4 <= extraBuf.length) {
    const blockSize = extraBuf.readUInt32LE(off);
    if (blockSize < 4 || off + blockSize > extraBuf.length) break;
    if (blockSize >= 8 && extraBuf.readUInt32LE(off + 4) === targetSig) {
      blocks.push(Buffer.from(extraBuf.subarray(off, off + blockSize)));
    }
    off += blockSize;
  }
  return blocks;
}

function buildFileIdListBuffer(winFilePath) {
  const normalized = String(winFilePath || '').replace(/\//g, '\\').trim();
  const m = /^([A-Za-z]:)\\(.+)$/.exec(normalized);
  if (!m) return null;
  const driveStr = `${m[1].toUpperCase()}\\`;
  const segments = m[2].split('\\').filter(Boolean);
  if (segments.length === 0) return null;

  const items = [];
  // 1) Root item: CLSID_MyComputer (20 bytes)
  items.push(Buffer.from([
    0x14, 0x00, 0x1f, 0x50,
    0xe0, 0x4f, 0xd0, 0x20, 0xea, 0x3a, 0x69, 0x10, 0xa2, 0xd8, 0x08, 0x00, 0x2b, 0x30, 0x30, 0x9d,
  ]));
  // 2) Drive item (25 bytes, type 0x2F)
  const driveItem = Buffer.alloc(25);
  driveItem.writeUInt16LE(25, 0);
  driveItem[2] = 0x2f;
  driveItem.write(driveStr, 3, 'latin1');
  items.push(driveItem);

  // 3) Directory (0x31) & File (0x32) items with BEEF0004 v3 Unicode extension block
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    const isLast = i === segments.length - 1;
    const typeByte = isLast ? 0x32 : 0x31;
    const fileAttr = isLast ? 0x0020 : 0x0010;
    const asciiSafe = seg.replace(/[^\x20-\x7e]/g, '_');
    const shortNameBuf = Buffer.concat([Buffer.from(asciiSafe, 'latin1'), Buffer.from([0])]);
    const shortPadded = shortNameBuf.length % 2 === 1 ? Buffer.concat([shortNameBuf, Buffer.from([0])]) : shortNameBuf;

    // Primary item body: 2(size) + 1(type) + 1(0) + 4(fileSize) + 2(date) + 2(time) + 2(attr) + shortPadded
    const baseLen = 14 + shortPadded.length;
    // Standard Windows 10/11 BEEF0004 v9 extension block: 46-byte header + UTF-16LE name\0 + 2-byte extOffset
    const uniNameBuf = Buffer.concat([Buffer.from(seg, 'utf16le'), Buffer.from([0, 0])]);
    const extLen = 46 + uniNameBuf.length + 2;
    const totalItemLen = baseLen + extLen;
    const item = Buffer.alloc(totalItemLen);
    item.writeUInt16LE(totalItemLen, 0);
    item[2] = typeByte;
    item[3] = 0;
    item.writeUInt32LE(0, 4);
    item.writeUInt16LE(0, 8);
    item.writeUInt16LE(0, 10);
    item.writeUInt16LE(fileAttr, 12);
    shortPadded.copy(item, 14);

    // Extension block (BEEF0004 v9) at baseLen
    item.writeUInt16LE(extLen, baseLen);
    item.writeUInt16LE(9, baseLen + 2);
    item.writeUInt32LE(0xbeef0004, baseLen + 4);
    item.writeUInt32LE(0x0000002e, baseLen + 16); // v9 sub-header length = 46
    uniNameBuf.copy(item, baseLen + 46);
    item.writeUInt16LE(baseLen, totalItemLen - 2);
    items.push(item);
  }

  // Terminator uint16 = 0
  items.push(Buffer.alloc(2));
  const payload = Buffer.concat(items);
  const sizeHdr = Buffer.alloc(2);
  sizeHdr.writeUInt16LE(payload.length, 0);
  return Buffer.concat([sizeHdr, payload]);
}

function buildEnvVarDataBlock(targetPath) {
  // MS-SHLLINK EnvironmentVariableDataBlock (788 bytes = 0x0314, sig = 0xA0000001)
  const blk = Buffer.alloc(0x0314);
  blk.writeUInt32LE(0x0314, 0);
  blk.writeUInt32LE(EXTRA_SIG_ENV_BLOCK, 4);
  const ansi = Buffer.from(String(targetPath || ''), 'latin1').subarray(0, 259);
  ansi.copy(blk, 8);
  const uni = Buffer.from(String(targetPath || ''), 'utf16le').subarray(0, 518);
  uni.copy(blk, 268);
  return blk;
}

function quoteWinArg(arg) {
  const s = String(arg || '');
  if (!s) return '""';
  if (!/[\s"&|<>^()]/.test(s)) return s;
  return `"${s.replace(/"/g, '\\"')}"`;
}

function buildLauncherArguments({ nodeExe, launcherScriptPath, forwardedArgs = '' }) {
  const base = `--headless ${quoteWinArg(nodeExe)} ${quoteWinArg(launcherScriptPath)}`;
  const extra = String(forwardedArgs || '').trim();
  return extra ? `${base} ${extra}` : base;
}

// Pure-Node MS-SHLLINK launcher shortcut builder (Target = C:\Windows\System32\conhost.exe, Icon = Orca.exe, preserves PropertyStoreDataBlock!)
function buildLauncherWindowsLnkBuffer({
  targetPath = CONHOST_EXE_PATH,
  argumentsStr = '',
  workingDir = '',
  iconLocation = '',
  description = '',
  extraBlocks = [],
} = {}) {
  const target = String(targetPath || CONHOST_EXE_PATH);
  const idListBuf = buildFileIdListBuffer(target);

  // Build valid LinkInfo with BOTH ANSI and UTF-16LE LocalBasePath offsets (hdrSz = 0x24)
  const volId = Buffer.alloc(17);
  volId.writeUInt32LE(17, 0);
  volId.writeUInt32LE(3, 4); // DRIVE_FIXED
  volId.writeUInt32LE(0x20261205, 8);
  volId.writeUInt32LE(16, 12);

  const baseAnsi = Buffer.concat([Buffer.from(target, 'latin1'), Buffer.from([0])]);
  const sufAnsi = Buffer.from([0]);
  const baseUni = Buffer.concat([Buffer.from(target, 'utf16le'), Buffer.from([0, 0])]);
  const sufUni = Buffer.from([0, 0]);
  const hdrSz = 0x24;
  const volOff = hdrSz;
  const baseAnsiOff = volOff + volId.length;
  const sufAnsiOff = baseAnsiOff + baseAnsi.length;
  const baseUniOff = sufAnsiOff + sufAnsi.length;
  const sufUniOff = baseUniOff + baseUni.length;
  const totalLi = sufUniOff + sufUni.length;

  const liHdr = Buffer.alloc(hdrSz);
  liHdr.writeUInt32LE(totalLi, 0);
  liHdr.writeUInt32LE(hdrSz, 4);
  liHdr.writeUInt32LE(0x01, 8); // VolumeIDAndLocalBasePath
  liHdr.writeUInt32LE(volOff, 12);
  liHdr.writeUInt32LE(baseAnsiOff, 16);
  liHdr.writeUInt32LE(0, 20);
  liHdr.writeUInt32LE(sufAnsiOff, 24);
  liHdr.writeUInt32LE(baseUniOff, 28);
  liHdr.writeUInt32LE(sufUniOff, 32);
  const linkInfo = Buffer.concat([liHdr, volId, baseAnsi, sufAnsi, baseUni, sufUni]);

  let flags = LNK_FLAG_IS_UNICODE | LNK_FLAG_HAS_LINK_INFO | LNK_FLAG_HAS_EXP_STRING;
  const parts = [];
  if (idListBuf) {
    flags |= LNK_FLAG_HAS_IDLIST;
    parts.push(idListBuf);
  }
  parts.push(linkInfo);
  if (description) {
    flags |= LNK_FLAG_HAS_NAME;
    parts.push(encodeLnkStringDataField(description, true));
  }
  if (workingDir) {
    flags |= LNK_FLAG_HAS_WORKING_DIR;
    parts.push(encodeLnkStringDataField(workingDir, true));
  }
  if (argumentsStr) {
    flags |= LNK_FLAG_HAS_ARGUMENTS;
    parts.push(encodeLnkStringDataField(argumentsStr, true));
  }
  if (iconLocation) {
    flags |= LNK_FLAG_HAS_ICON_LOCATION;
    parts.push(encodeLnkStringDataField(iconLocation, true));
  }

  // ExtraData: EnvironmentVariableDataBlock + preserved PropertyStoreDataBlock(s) + TerminalBlock (4 zero bytes)
  parts.push(buildEnvVarDataBlock(target));
  for (const blk of Array.isArray(extraBlocks) ? extraBlocks : []) {
    if (Buffer.isBuffer(blk) && blk.length >= 8) parts.push(blk);
  }
  parts.push(Buffer.alloc(4));

  const header = Buffer.alloc(LNK_HEADER_SIZE);
  header.writeUInt32LE(LNK_HEADER_SIZE, 0);
  LNK_CLSID.copy(header, 4);
  header.writeUInt32LE(flags >>> 0, 20);
  header.writeUInt32LE(0x00000020, 24); // FILE_ATTRIBUTE_ARCHIVE
  header.writeUInt32LE(0, 56);          // IconIndex = 0
  header.writeUInt32LE(1, 60);          // SW_SHOWNORMAL = 1
  return Buffer.concat([header, ...parts]);
}

// --- MS-SHLLINK Binary Parser & Lossless Writer ---

function readNullTerminatedAnsi(buf, start, limit) {
  if (start < 0 || start >= limit || limit > buf.length) return '';
  let end = start;
  while (end < limit && buf[end] !== 0) end += 1;
  return buf.subarray(start, end).toString('latin1');
}

function readNullTerminatedUtf16LE(buf, start, limit) {
  if (start < 0 || start + 1 >= limit || limit > buf.length) return '';
  let end = start;
  while (end + 1 < limit && buf.readUInt16LE(end) !== 0) end += 2;
  return buf.subarray(start, end).toString('utf16le');
}

function joinWinPathParts(base, suffix) {
  const b = String(base || '');
  const s = String(suffix || '');
  if (!b) return s;
  if (!s) return b;
  if (b.endsWith('\\') || b.endsWith('/') || s.startsWith('\\') || s.startsWith('/')) {
    return b + s;
  }
  return `${b}\\${s}`;
}

function expandWindowsEnvVars(rawPath, env = process.env) {
  const s = String(rawPath || '');
  if (!s.includes('%') || !env || typeof env !== 'object') return s;
  const envMap = new Map();
  for (const [k, v] of Object.entries(env)) {
    if (typeof v === 'string') envMap.set(k.toLowerCase(), v);
  }
  return s.replace(/%([A-Za-z0-9_()-]+)%/g, (match, name) => {
    const val = envMap.get(String(name).toLowerCase());
    return typeof val === 'string' && val.length > 0 ? val : match;
  });
}

function extractTargetFromLinkInfo(liBuf) {
  if (!Buffer.isBuffer(liBuf) || liBuf.length < 0x1c) return '';
  const liSize = liBuf.readUInt32LE(0);
  const liHeaderSize = liBuf.readUInt32LE(4);
  const liFlags = liBuf.readUInt32LE(8);
  if (liSize < 0x1c || liHeaderSize < 0x1c || liSize > liBuf.length) return '';

  const hasUniOffsets = liHeaderSize >= 0x24 && liBuf.length >= 0x24;
  const commonSuffixOff = liBuf.readUInt32LE(24);
  let commonSuffix = '';
  if (hasUniOffsets) {
    const commonSuffixUniOff = liBuf.readUInt32LE(32);
    if (commonSuffixUniOff >= liHeaderSize && commonSuffixUniOff < liSize) {
      commonSuffix = readNullTerminatedUtf16LE(liBuf, commonSuffixUniOff, liSize);
    }
  }
  if (!commonSuffix && commonSuffixOff >= liHeaderSize && commonSuffixOff < liSize) {
    commonSuffix = readNullTerminatedAnsi(liBuf, commonSuffixOff, liSize);
  }

  if (liFlags & 0x01) {
    let localBase = '';
    if (hasUniOffsets) {
      const localBaseUniOff = liBuf.readUInt32LE(28);
      if (localBaseUniOff >= liHeaderSize && localBaseUniOff < liSize) {
        localBase = readNullTerminatedUtf16LE(liBuf, localBaseUniOff, liSize);
      }
    }
    if (!localBase) {
      const localBaseOff = liBuf.readUInt32LE(16);
      if (localBaseOff >= liHeaderSize && localBaseOff < liSize) {
        localBase = readNullTerminatedAnsi(liBuf, localBaseOff, liSize);
      }
    }
    if (localBase) return joinWinPathParts(localBase, commonSuffix);
  }

  if (liFlags & 0x02) {
    const cnrlOff = liBuf.readUInt32LE(20);
    if (cnrlOff >= liHeaderSize && cnrlOff + 20 <= liSize) {
      const cnrlSize = liBuf.readUInt32LE(cnrlOff);
      const cnrlEnd = Math.min(liSize, cnrlOff + cnrlSize);
      if (cnrlSize >= 20 && cnrlEnd <= liSize) {
        const netNameOff = liBuf.readUInt32LE(cnrlOff + 8);
        let netName = '';
        if (netNameOff > 0x14 && cnrlOff + 24 <= cnrlEnd) {
          const netNameUniOff = liBuf.readUInt32LE(cnrlOff + 20);
          if (netNameUniOff > 0 && cnrlOff + netNameUniOff < cnrlEnd) {
            netName = readNullTerminatedUtf16LE(liBuf, cnrlOff + netNameUniOff, cnrlEnd);
          }
        }
        if (!netName && netNameOff >= 20 && cnrlOff + netNameOff < cnrlEnd) {
          netName = readNullTerminatedAnsi(liBuf, cnrlOff + netNameOff, cnrlEnd);
        }
        if (netName) return joinWinPathParts(netName, commonSuffix);
      }
    }
  }
  return '';
}

function extractTargetFromExtraData(extraBuf) {
  if (!Buffer.isBuffer(extraBuf) || extraBuf.length < 4) return '';
  let off = 0;
  while (off + 4 <= extraBuf.length) {
    const blockSize = extraBuf.readUInt32LE(off);
    if (blockSize < 4 || off + blockSize > extraBuf.length) break;
    if (blockSize >= 8) {
      const sig = extraBuf.readUInt32LE(off + 4);
      if (sig === 0xa0000001 && blockSize >= 0x0314) {
        const uni = readNullTerminatedUtf16LE(extraBuf, off + 268, off + 268 + 520);
        if (uni) return expandWindowsEnvVars(uni);
        const ansi = readNullTerminatedAnsi(extraBuf, off + 8, off + 8 + 260);
        if (ansi) return expandWindowsEnvVars(ansi);
      }
    }
    off += blockSize;
  }
  return '';
}

function extractTargetFromIdList(idListBuf) {
  if (!Buffer.isBuffer(idListBuf) || idListBuf.length < 4) return '';
  let off = 0;
  let drive = '';
  const segments = [];
  while (off + 2 <= idListBuf.length) {
    const itemSize = idListBuf.readUInt16LE(off);
    if (itemSize === 0 || itemSize < 3 || off + itemSize > idListBuf.length) break;
    const item = idListBuf.subarray(off, off + itemSize);
    const type = item[2];
    if (type >= 0x20 && type <= 0x2f && itemSize >= 6) {
      const drv = readNullTerminatedAnsi(item, 3, itemSize).trim();
      if (/^[A-Za-z]:\\?$/.test(drv)) {
        drive = drv.endsWith('\\') ? drv : `${drv}\\`;
      }
    } else if (type >= 0x30 && type <= 0x3f && itemSize >= 16) {
      let name = '';
      if (itemSize >= 20) {
        const extOff = item.readUInt16LE(itemSize - 2);
        if (extOff >= 14 && extOff + 10 <= itemSize - 2) {
          const extSize = item.readUInt16LE(extOff);
          const extVer = item.readUInt16LE(extOff + 2);
          const extSig = item.readUInt32LE(extOff + 4);
          if (extSig === 0xbeef0004 && extSize >= 16 && extOff + extSize <= itemSize) {
            let nameOff = 0;
            if (extVer === 3) nameOff = extOff + 20;
            else if (extVer === 7) nameOff = extOff + 38;
            else if (extVer === 8) nameOff = extOff + 42;
            else if (extVer >= 9) nameOff = extOff + 46;
            if (nameOff > 0 && nameOff + 2 <= extOff + extSize) {
              name = readNullTerminatedUtf16LE(item, nameOff, extOff + extSize);
            }
          }
        }
      }
      if (!name) {
        name = (type & 0x04) !== 0
          ? readNullTerminatedUtf16LE(item, 14, itemSize)
          : readNullTerminatedAnsi(item, 14, itemSize);
      }
      if (name) segments.push(name);
    }
    off += itemSize;
  }
  if (!drive || segments.length === 0) return '';
  return `${drive}${segments.join('\\')}`;
}

function parseWindowsLnkBuffer(buf, lnkPath = '') {
  if (!Buffer.isBuffer(buf) || buf.length < LNK_HEADER_SIZE) {
    throw new Error('Invalid .lnk file: shorter than 76-byte ShellLinkHeader');
  }
  if (buf.length > LNK_MAX_FILE_BYTES) {
    throw new Error(`Invalid .lnk file: exceeds ${LNK_MAX_FILE_BYTES} bytes`);
  }
  const headerSize = buf.readUInt32LE(0);
  if (headerSize !== LNK_HEADER_SIZE) {
    throw new Error(`Invalid .lnk HeaderSize: 0x${headerSize.toString(16)}`);
  }
  if (!buf.subarray(4, 20).equals(LNK_CLSID)) {
    throw new Error('Invalid .lnk LinkCLSID');
  }
  const flags = buf.readUInt32LE(20);
  const isUnicode = Boolean(flags & LNK_FLAG_IS_UNICODE);
  let offset = LNK_HEADER_SIZE;

  let idListStart = offset;
  let idListEnd = offset;
  let idListPayload = null;
  if (flags & LNK_FLAG_HAS_IDLIST) {
    if (offset + 2 > buf.length) throw new Error('Truncated LinkTargetIDList size');
    const idListSize = buf.readUInt16LE(offset);
    if (offset + 2 + idListSize > buf.length) throw new Error('Truncated LinkTargetIDList payload');
    idListStart = offset;
    idListPayload = buf.subarray(offset + 2, offset + 2 + idListSize);
    offset += 2 + idListSize;
    idListEnd = offset;
  }

  let linkInfoStart = offset;
  let linkInfoEnd = offset;
  let linkInfoBuf = null;
  if (flags & LNK_FLAG_HAS_LINK_INFO) {
    if (offset + 4 > buf.length) throw new Error('Truncated LinkInfo size');
    const liSize = buf.readUInt32LE(offset);
    if (liSize < 0x1c || offset + liSize > buf.length) throw new Error('Invalid or truncated LinkInfo');
    linkInfoStart = offset;
    linkInfoBuf = buf.subarray(offset, offset + liSize);
    offset += liSize;
    linkInfoEnd = offset;
  }

  const stringDataStart = offset;
  const stringSpecs = [
    [LNK_FLAG_HAS_NAME, 'name'],
    [LNK_FLAG_HAS_RELATIVE_PATH, 'relativePath'],
    [LNK_FLAG_HAS_WORKING_DIR, 'workingDir'],
    [LNK_FLAG_HAS_ARGUMENTS, 'arguments'],
    [LNK_FLAG_HAS_ICON_LOCATION, 'iconLocation'],
  ];
  const strings = {
    name: null,
    relativePath: null,
    workingDir: null,
    arguments: null,
    iconLocation: null,
  };
  const stringOffsets = {};
  let argsStart = -1;
  let argsEnd = -1;

  for (const [bit, field] of stringSpecs) {
    if (field === 'arguments' && !(flags & bit)) {
      argsStart = offset;
      argsEnd = offset;
    }
    if (!(flags & bit)) continue;
    if (offset + 2 > buf.length) throw new Error(`Truncated StringData count for ${field}`);
    const countChars = buf.readUInt16LE(offset);
    const byteLen = isUnicode ? countChars * 2 : countChars;
    if (offset + 2 + byteLen > buf.length) throw new Error(`Truncated StringData payload for ${field}`);
    const fieldStart = offset;
    const rawStr = buf.subarray(offset + 2, offset + 2 + byteLen).toString(isUnicode ? 'utf16le' : 'latin1');
    offset += 2 + byteLen;
    strings[field] = rawStr;
    stringOffsets[field] = { start: fieldStart, end: offset, countChars };
    if (field === 'arguments') {
      argsStart = fieldStart;
      argsEnd = offset;
    }
  }

  const extraDataStart = offset;
  const extraDataBuf = buf.subarray(extraDataStart);

  let targetPath = linkInfoBuf ? extractTargetFromLinkInfo(linkInfoBuf) : '';
  if (!targetPath) targetPath = extractTargetFromExtraData(extraDataBuf);
  if (!targetPath && strings.relativePath) {
    targetPath = lnkPath
      ? path.win32.resolve(path.win32.dirname(String(lnkPath)), strings.relativePath)
      : strings.relativePath;
  }
  if (!targetPath && idListPayload) targetPath = extractTargetFromIdList(idListPayload);

  if (targetPath && /[^\x00-\x7f]/.test(targetPath) && linkInfoBuf && linkInfoBuf.readUInt32LE(4) < 0x24) {
    const unicodeFallback =
      extractTargetFromExtraData(extraDataBuf) ||
      (isUnicode && strings.relativePath && lnkPath
        ? path.win32.resolve(path.win32.dirname(String(lnkPath)), strings.relativePath)
        : '') ||
      (idListPayload ? extractTargetFromIdList(idListPayload) : '');
    if (unicodeFallback) targetPath = unicodeFallback;
  }

  return {
    flags,
    isUnicode,
    hasArguments: Boolean(flags & LNK_FLAG_HAS_ARGUMENTS),
    targetPath: String(targetPath || ''),
    arguments: strings.arguments || '',
    name: strings.name,
    relativePath: strings.relativePath,
    workingDir: strings.workingDir,
    iconLocation: strings.iconLocation,
    offsets: {
      idListStart,
      idListEnd,
      linkInfoStart,
      linkInfoEnd,
      stringDataStart,
      argsStart,
      argsEnd,
      extraDataStart,
      stringOffsets,
    },
  };
}

function encodeLnkStringDataField(text, isUnicode) {
  const s = String(text || '');
  if (isUnicode) {
    if (s.length > 0xffff) throw new Error('StringData exceeds 65535 UTF-16 code units');
    const header = Buffer.allocUnsafe(2);
    header.writeUInt16LE(s.length, 0);
    return Buffer.concat([header, Buffer.from(s, 'utf16le')]);
  }
  const payload = Buffer.from(s, 'latin1');
  if (payload.length > 0xffff) throw new Error('StringData exceeds 65535 ANSI bytes');
  const header = Buffer.allocUnsafe(2);
  header.writeUInt16LE(payload.length, 0);
  return Buffer.concat([header, payload]);
}

function updateWindowsLnkArguments(buf, nextArguments) {
  const parsed = parseWindowsLnkBuffer(buf);
  const nextStr = String(nextArguments || '');
  const wantHasArgs = nextStr.length > 0;
  const needUnicodeUpgrade = !parsed.isUnicode && wantHasArgs && /[^\x00-\x7f]/.test(nextStr);

  if (!needUnicodeUpgrade) {
    const nextFlags = wantHasArgs
      ? (parsed.flags | LNK_FLAG_HAS_ARGUMENTS) >>> 0
      : (parsed.flags & ~LNK_FLAG_HAS_ARGUMENTS) >>> 0;
    const prefix = Buffer.from(buf.subarray(0, parsed.offsets.argsStart));
    prefix.writeUInt32LE(nextFlags, 20);
    const suffix = buf.subarray(parsed.offsets.argsEnd);
    const argChunk = wantHasArgs ? encodeLnkStringDataField(nextStr, parsed.isUnicode) : Buffer.alloc(0);
    return Buffer.concat([prefix, argChunk, suffix]);
  }

  const nextFlags = (parsed.flags | LNK_FLAG_IS_UNICODE | LNK_FLAG_HAS_ARGUMENTS) >>> 0;
  const beforeStrings = Buffer.from(buf.subarray(0, parsed.offsets.stringDataStart));
  beforeStrings.writeUInt32LE(nextFlags, 20);
  const parts = [beforeStrings];
  if (parsed.flags & LNK_FLAG_HAS_NAME) parts.push(encodeLnkStringDataField(parsed.name || '', true));
  if (parsed.flags & LNK_FLAG_HAS_RELATIVE_PATH) parts.push(encodeLnkStringDataField(parsed.relativePath || '', true));
  if (parsed.flags & LNK_FLAG_HAS_WORKING_DIR) parts.push(encodeLnkStringDataField(parsed.workingDir || '', true));
  parts.push(encodeLnkStringDataField(nextStr, true));
  if (parsed.flags & LNK_FLAG_HAS_ICON_LOCATION) parts.push(encodeLnkStringDataField(parsed.iconLocation || '', true));
  parts.push(buf.subarray(parsed.offsets.extraDataStart));
  return Buffer.concat(parts);
}

function readWindowsLnkFileSync(lnkPath) {
  const { resolved } = assertSafeRegularFileSync(lnkPath, LNK_MAX_FILE_BYTES);
  const buf = fs.readFileSync(resolved);
  const parsed = parseWindowsLnkBuffer(buf, resolved);
  return {
    lnkPath: resolved,
    targetPath: parsed.targetPath,
    arguments: parsed.arguments,
    parsed,
  };
}

function writeWindowsLnkArgumentsSync(lnkPath, nextArguments) {
  const { resolved } = assertSafeRegularFileSync(lnkPath, LNK_MAX_FILE_BYTES);
  const origBuf = fs.readFileSync(resolved);
  const nextBuf = updateWindowsLnkArguments(origBuf, nextArguments);
  const verify = parseWindowsLnkBuffer(nextBuf, resolved);
  if (verify.arguments !== String(nextArguments || '')) {
    throw new Error('Updated .lnk verification mismatch');
  }
  writeFileAtomicNoSymlinkSync(resolved, nextBuf, { maxBytes: LNK_MAX_FILE_BYTES });
  return { lnkPath: resolved, bytes: nextBuf.length, arguments: verify.arguments };
}

// --- Windows Shortcut Discovery (Pure Node + optional read-only reg.exe for redirected Desktop) ---

function parseRegQueryValue(output, valueName) {
  const expectedName = String(valueName || '').trim().toLowerCase();
  for (const line of String(output || '').split(/\r?\n/)) {
    const m = /^\s*(.+?)\s+REG_(?:EXPAND_)?SZ\s+(.+?)\s*$/i.exec(line);
    if (!m) continue;
    if (expectedName && m[1].trim().toLowerCase() !== expectedName) continue;
    return m[2].trim();
  }
  return '';
}

function queryRedirectedDesktopDirsSync(env = process.env, opts = null) {
  if (!IS_WIN || (opts && opts.skipRegistry === true)) return [];
  const expandEnv = {
    ...env,
    USERPROFILE: env.USERPROFILE || os.homedir(),
    PUBLIC: env.PUBLIC || 'C:\\Users\\Public',
  };
  const dirs = [];
  for (const q of WIN_DESKTOP_REG_QUERIES) {
    try {
      const out = execFileSync('reg.exe', ['query', q.key, '/v', q.value], {
        encoding: 'buffer',
        windowsHide: true,
        timeout: 1500,
        maxBuffer: 64 * 1024,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      let text = '';
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(out);
      } catch {
        text = new TextDecoder('gb18030').decode(out);
      }
      const val = expandWindowsEnvVars(parseRegQueryValue(text, q.value), expandEnv).trim();
      if (val && !/%[A-Za-z0-9_()-]+%/.test(val)) dirs.push(val);
    } catch {}
  }
  return dirs;
}

function getDefaultOrcaShortcutDirs(env = process.env, opts = null) {
  const e = env || process.env;
  const userProfile = e.USERPROFILE || os.homedir();
  const appData = e.APPDATA || path.join(userProfile, 'AppData', 'Roaming');
  const publicDir = e.PUBLIC || 'C:\\Users\\Public';
  const programData = e.ProgramData || 'C:\\ProgramData';
  const rawDirs = [
    ...queryRedirectedDesktopDirsSync(e, opts),
    path.join(userProfile, 'Desktop'),
    e.OneDrive ? path.join(e.OneDrive, 'Desktop') : '',
    e.OneDriveConsumer ? path.join(e.OneDriveConsumer, 'Desktop') : '',
    path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    path.join(appData, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar'),
    path.join(publicDir, 'Desktop'),
    path.join(programData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
  ].filter(Boolean);
  const seen = new Set();
  const uniq = [];
  for (const d of rawDirs) {
    const resolved = path.resolve(d);
    const key = resolved.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniq.push(resolved);
  }
  return uniq;
}

function collectLnkFilesSync(searchDirs, extraFiles = []) {
  const dirs = Array.isArray(searchDirs)
    ? searchDirs.filter((d) => typeof d === 'string' && d.trim()).map((d) => path.resolve(d))
    : getDefaultOrcaShortcutDirs();
  const seenFiles = new Set();
  const seenDirs = new Set();
  const files = [];

  const pushIfValid = (candidate) => {
    if (files.length >= LNK_SCAN_MAX_FILES) return;
    if (!candidate || !String(candidate).toLowerCase().endsWith('.lnk')) return;
    try {
      const { resolved } = assertSafeRegularFileSync(candidate, LNK_MAX_FILE_BYTES);
      const key = resolved.toLowerCase();
      if (seenFiles.has(key)) return;
      seenFiles.add(key);
      files.push(resolved);
    } catch {}
  };

  for (const f of Array.isArray(extraFiles) ? extraFiles : []) pushIfValid(f);

  const walk = (dirPath, depth) => {
    if (depth > LNK_SCAN_MAX_DEPTH || files.length >= LNK_SCAN_MAX_FILES) return;
    let resolvedDir;
    try {
      resolvedDir = path.resolve(dirPath);
      const key = resolvedDir.toLowerCase();
      if (seenDirs.has(key)) return;
      const st = fs.lstatSync(resolvedDir);
      if (st.isSymbolicLink() || !st.isDirectory()) return;
      seenDirs.add(key);
    } catch {
      return;
    }
    let entries;
    try {
      entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (files.length >= LNK_SCAN_MAX_FILES) break;
      if (!entry || entry.isSymbolicLink()) continue;
      const fullPath = path.join(resolvedDir, entry.name);
      if (entry.isDirectory()) {
        if (depth < LNK_SCAN_MAX_DEPTH) walk(fullPath, depth + 1);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.lnk')) {
        pushIfValid(fullPath);
      }
    }
  };

  for (const d of dirs) walk(d, 0);
  return files;
}

function discoverOrcaShortcutsSync({ searchDirs, extraFiles } = {}) {
  const lnkFiles = collectLnkFilesSync(searchDirs, extraFiles);
  const matches = [];
  for (const lnkPath of lnkFiles) {
    try {
      const info = readWindowsLnkFileSync(lnkPath);
      const isDirectOrca = Boolean(info.targetPath && isOrcaShortcutTarget(info.targetPath));
      const isLauncher = Boolean(info.targetPath && isLauncherShortcut(info.targetPath, info.arguments));
      if (!isDirectOrca && !isLauncher) continue;
      matches.push({
        lnkPath: info.lnkPath,
        targetPath: info.targetPath,
        arguments: info.arguments,
        workingDir: info.parsed?.workingDir || '',
        iconLocation: info.parsed?.iconLocation || '',
        hasCdpFlag: isLauncher || hasRemoteDebuggingPortSwitch(info.arguments),
        isLauncher,
        mode: isLauncher ? 'with-orca' : (hasRemoteDebuggingPortSwitch(info.arguments) ? 'args-only' : 'pristine'),
      });
    } catch {}
  }
  return matches;
}

// --- Rollback metadata (.patched-shortcuts.json) ---

function getPatchedShortcutsFilePath(stateDir) {
  return path.join(stateDir || path.resolve(__dirname, '..', '..'), PATCHED_SHORTCUTS_FILENAME);
}

function readPatchedShortcutsRecord(stateDir) {
  const recFile = getPatchedShortcutsFilePath(stateDir);
  const empty = {
    launcherMode: 'args-only',
    originalOrcaExe: '',
    patchedPaths: [],
    originalArguments: {},
    originalLnkBase64: {},
    updatedAt: 0,
  };
  try {
    if (!fs.existsSync(recFile)) return empty;
    const parsed = JSON.parse(fs.readFileSync(recFile, 'utf8'));
    const patchedPaths = Array.isArray(parsed?.patchedPaths)
      ? parsed.patchedPaths.filter((p) => typeof p === 'string' && p.length > 0)
      : [];
    const originalArguments =
      parsed && typeof parsed.originalArguments === 'object' && parsed.originalArguments !== null
        ? parsed.originalArguments
        : {};
    const originalLnkBase64 =
      parsed && typeof parsed.originalLnkBase64 === 'object' && parsed.originalLnkBase64 !== null
        ? parsed.originalLnkBase64
        : {};
    return {
      launcherMode: typeof parsed?.launcherMode === 'string' ? parsed.launcherMode : 'args-only',
      originalOrcaExe: typeof parsed?.originalOrcaExe === 'string' ? parsed.originalOrcaExe : '',
      patchedPaths,
      originalArguments,
      originalLnkBase64,
      updatedAt: Number(parsed?.updatedAt) || 0,
    };
  } catch {
    return empty;
  }
}

function writePatchedShortcutsRecord(stateDir, record) {
  const recFile = getPatchedShortcutsFilePath(stateDir);
  const uniq = Array.from(new Set((record?.patchedPaths || []).filter((p) => typeof p === 'string' && p.length > 0)));
  const payload = {
    launcherMode: record?.launcherMode || 'args-only',
    originalOrcaExe: record?.originalOrcaExe || '',
    patchedPaths: uniq,
    originalArguments: record?.originalArguments || {},
    originalLnkBase64: record?.originalLnkBase64 || {},
    updatedAt: Date.now(),
  };
  writeFileAtomicNoSymlinkSync(recFile, JSON.stringify(payload, null, 2) + '\n', {
    mkdir: true,
    mode: 0o600,
    checkExistingRegular: true,
  });
  return payload;
}

function lookupPathMapEntry(mapObj, targetPath) {
  if (!mapObj || typeof mapObj !== 'object' || !targetPath) {
    return { found: false, key: null, value: undefined };
  }
  if (Object.prototype.hasOwnProperty.call(mapObj, targetPath)) {
    return { found: true, key: targetPath, value: mapObj[targetPath] };
  }
  if (process.platform === 'win32') {
    const lower = String(targetPath).toLowerCase();
    for (const k of Object.keys(mapObj)) {
      if (String(k).toLowerCase() === lower) {
        return { found: true, key: k, value: mapObj[k] };
      }
    }
  }
  return { found: false, key: null, value: undefined };
}

function patchOrcaShortcutsSync({
  searchDirs,
  extraFiles,
  stateDir,
  dryRun = false,
  mode = 'args-only',
  launcherScriptPath = '',
  nodeExe = process.execPath,
  conhostExe = CONHOST_EXE_PATH,
} = {}) {
  const shortcuts = discoverOrcaShortcutsSync({ searchDirs, extraFiles });
  const prevRec = readPatchedShortcutsRecord(stateDir);
  const patchedPaths = new Set(prevRec.patchedPaths);
  const originalArguments = { ...prevRec.originalArguments };
  const originalLnkBase64 = { ...prevRec.originalLnkBase64 };
  let originalOrcaExe = prevRec.originalOrcaExe || '';

  const patched = [];
  const alreadyEnabled = [];
  const skipped = [];

  const wantLauncher = mode === 'with-orca';
  const effLauncherScript = launcherScriptPath || path.resolve(__dirname, '..', '..', 'cli', LAUNCHER_SCRIPT_BASENAME);

  for (const sc of shortcuts) {
    if (wantLauncher) {
      if (sc.isLauncher) {
        alreadyEnabled.push(sc.lnkPath);
        continue;
      }
      const { args: cleanOrigArgs } = stripCdpFlagFromArguments(sc.arguments);
      const nextArgs = buildLauncherArguments({
        nodeExe,
        launcherScriptPath: effLauncherScript,
        forwardedArgs: cleanOrigArgs,
      });
      if (dryRun) {
        patched.push({
          lnkPath: sc.lnkPath,
          mode: 'with-orca',
          beforeTarget: sc.targetPath,
          afterTarget: conhostExe,
          before: sc.arguments,
          after: nextArgs,
          dryRun: true,
        });
        continue;
      }
      try {
        const { resolved } = assertSafeRegularFileSync(sc.lnkPath, LNK_MAX_FILE_BYTES);
        const curBuf = fs.readFileSync(resolved);
        const curParsed = parseWindowsLnkBuffer(curBuf, resolved);
        // If upgrading an already --remote-debugging-port=0-patched .lnk, strip flag FIRST to save pristine original bytes!
        const pristineBuf = hasRemoteDebuggingPortSwitch(curParsed.arguments)
          ? updateWindowsLnkArguments(curBuf, cleanOrigArgs)
          : curBuf;
        if (!lookupPathMapEntry(originalLnkBase64, sc.lnkPath).found) {
          originalLnkBase64[sc.lnkPath] = pristineBuf.toString('base64');
        }
        if (!lookupPathMapEntry(originalArguments, sc.lnkPath).found) {
          originalArguments[sc.lnkPath] = cleanOrigArgs;
        }
        if (!originalOrcaExe && isOrcaShortcutTarget(sc.targetPath)) {
          originalOrcaExe = sc.targetPath;
        }
        const extraDataBuf = curBuf.subarray(curParsed.offsets.extraDataStart);
        const propStores = extractExtraDataBlocksBySig(extraDataBuf, EXTRA_SIG_PROPERTY_STORE);
        const nextBuf = buildLauncherWindowsLnkBuffer({
          targetPath: conhostExe,
          argumentsStr: nextArgs,
          workingDir: curParsed.workingDir || path.win32.dirname(sc.targetPath),
          iconLocation: curParsed.iconLocation || sc.targetPath,
          description: curParsed.name || '',
          extraBlocks: propStores,
        });
        const verify = parseWindowsLnkBuffer(nextBuf, resolved);
        if (!isLauncherShortcut(verify.targetPath, verify.arguments)) {
          throw new Error('Launcher .lnk verification mismatch');
        }
        writeFileAtomicNoSymlinkSync(resolved, nextBuf, { maxBytes: LNK_MAX_FILE_BYTES });
        patchedPaths.add(sc.lnkPath);
        patched.push({
          lnkPath: sc.lnkPath,
          mode: 'with-orca',
          beforeTarget: sc.targetPath,
          afterTarget: verify.targetPath,
          before: sc.arguments,
          after: verify.arguments,
          iconLocation: verify.iconLocation,
          dryRun: false,
        });
      } catch (err) {
        skipped.push({ lnkPath: sc.lnkPath, error: String(err?.message || err) });
      }
      continue;
    }

    // Legacy args-only mode
    if (sc.isLauncher) {
      alreadyEnabled.push(sc.lnkPath);
      continue;
    }
    const { args: nextArgs, changed } = appendCdpFlagToArguments(sc.arguments);
    if (!changed) {
      alreadyEnabled.push(sc.lnkPath);
      continue;
    }
    if (dryRun) {
      patched.push({ lnkPath: sc.lnkPath, mode: 'args-only', before: sc.arguments, after: nextArgs, dryRun: true });
      continue;
    }
    try {
      if (!lookupPathMapEntry(originalArguments, sc.lnkPath).found) {
        originalArguments[sc.lnkPath] = sc.arguments;
      }
      if (!originalOrcaExe && isOrcaShortcutTarget(sc.targetPath)) {
        originalOrcaExe = sc.targetPath;
      }
      writeWindowsLnkArgumentsSync(sc.lnkPath, nextArgs);
      patchedPaths.add(sc.lnkPath);
      patched.push({ lnkPath: sc.lnkPath, mode: 'args-only', before: sc.arguments, after: nextArgs, dryRun: false });
    } catch (err) {
      skipped.push({ lnkPath: sc.lnkPath, error: String(err?.message || err) });
    }
  }

  if (!dryRun && patched.length > 0 && stateDir) {
    writePatchedShortcutsRecord(stateDir, {
      launcherMode: wantLauncher ? 'with-orca' : (prevRec.launcherMode || 'args-only'),
      originalOrcaExe,
      patchedPaths: [...patchedPaths],
      originalArguments,
      originalLnkBase64,
    });
  }

  return { discovered: shortcuts.length, mode: wantLauncher ? 'with-orca' : 'args-only', patched, alreadyEnabled, skipped };
}

function restoreOrcaShortcutsSync({ searchDirs, extraFiles, stateDir, dryRun = false } = {}) {
  const prevRec = readPatchedShortcutsRecord(stateDir);
  const extraCombined = [...(Array.isArray(extraFiles) ? extraFiles : []), ...prevRec.patchedPaths];
  const discovered = discoverOrcaShortcutsSync({ searchDirs, extraFiles: extraCombined });

  const restored = [];
  const unchanged = [];
  const skipped = [];
  let unrestoredLauncherCount = 0;

  for (const sc of discovered) {
    const b64Hit = lookupPathMapEntry(prevRec.originalLnkBase64, sc.lnkPath);
    const argHit = lookupPathMapEntry(prevRec.originalArguments, sc.lnkPath);
    const backedUpB64 = b64Hit.found ? b64Hit.value : null;
    if (backedUpB64 && (sc.isLauncher || sc.hasCdpFlag)) {
      if (dryRun) {
        restored.push({ lnkPath: sc.lnkPath, mode: 'byte-exact-backup', before: sc.arguments, after: (argHit.found ? argHit.value : '') || '', dryRun: true });
        continue;
      }
      try {
        const { resolved } = assertSafeRegularFileSync(sc.lnkPath, LNK_MAX_FILE_BYTES);
        const origBuf = Buffer.from(backedUpB64, 'base64');
        parseWindowsLnkBuffer(origBuf, resolved); // verify integrity before writing
        writeFileAtomicNoSymlinkSync(resolved, origBuf, { maxBytes: LNK_MAX_FILE_BYTES });
        restored.push({ lnkPath: sc.lnkPath, mode: 'byte-exact-backup', bytes: origBuf.length, dryRun: false });
      } catch (err) {
        if (sc.isLauncher) unrestoredLauncherCount += 1;
        skipped.push({ lnkPath: sc.lnkPath, error: String(err?.message || err) });
      }
      continue;
    }

    if (sc.isLauncher) {
      unrestoredLauncherCount += 1;
      skipped.push({ lnkPath: sc.lnkPath, error: 'Missing original shortcut backup for launcher .lnk' });
      continue;
    }

    const { args: strippedArgs, changed } = stripCdpFlagFromArguments(sc.arguments);
    if (!changed) {
      unchanged.push(sc.lnkPath);
      continue;
    }
    if (dryRun) {
      restored.push({ lnkPath: sc.lnkPath, mode: 'strip-flag', before: sc.arguments, after: strippedArgs, dryRun: true });
      continue;
    }
    try {
      writeWindowsLnkArgumentsSync(sc.lnkPath, strippedArgs);
      restored.push({ lnkPath: sc.lnkPath, mode: 'strip-flag', before: sc.arguments, after: strippedArgs, dryRun: false });
    } catch (err) {
      skipped.push({ lnkPath: sc.lnkPath, error: String(err?.message || err) });
    }
  }

  if (!dryRun && stateDir && unrestoredLauncherCount === 0 && skipped.length === 0) {
    const recFile = getPatchedShortcutsFilePath(stateDir);
    try {
      if (fs.existsSync(recFile)) fs.unlinkSync(recFile);
    } catch {}
  }

  return { discovered: discovered.length, restored, unchanged, skipped };
}

// Pure Node synthetic .lnk builder helper (for deterministic unit/gate tests without touching host files)
function buildSyntheticWindowsLnkBuffer(targetPath, argsStr = '', opts = {}) {
  const isUnicode = opts.isUnicode !== false;
  const volId = Buffer.alloc(17);
  volId.writeUInt32LE(17, 0);
  volId.writeUInt32LE(3, 4);
  volId.writeUInt32LE(0x20261204, 8);
  volId.writeUInt32LE(16, 12);

  const baseAnsi = Buffer.concat([Buffer.from(targetPath, 'latin1'), Buffer.from([0])]);
  const sufAnsi = Buffer.from([0]);
  const baseUni = Buffer.concat([Buffer.from(targetPath, 'utf16le'), Buffer.from([0, 0])]);
  const sufUni = Buffer.from([0, 0]);
  const hdrSz = 0x24;
  const volOff = hdrSz;
  const baseAnsiOff = volOff + volId.length;
  const sufAnsiOff = baseAnsiOff + baseAnsi.length;
  const baseUniOff = sufAnsiOff + sufAnsi.length;
  const sufUniOff = baseUniOff + baseUni.length;
  const totalLi = sufUniOff + sufUni.length;

  const liHdr = Buffer.alloc(hdrSz);
  liHdr.writeUInt32LE(totalLi, 0);
  liHdr.writeUInt32LE(hdrSz, 4);
  liHdr.writeUInt32LE(0x01, 8);
  liHdr.writeUInt32LE(volOff, 12);
  liHdr.writeUInt32LE(baseAnsiOff, 16);
  liHdr.writeUInt32LE(0, 20);
  liHdr.writeUInt32LE(sufAnsiOff, 24);
  liHdr.writeUInt32LE(baseUniOff, 28);
  liHdr.writeUInt32LE(sufUniOff, 32);
  const linkInfo = Buffer.concat([liHdr, volId, baseAnsi, sufAnsi, baseUni, sufUni]);

  let flags = (isUnicode ? LNK_FLAG_IS_UNICODE : 0) | LNK_FLAG_HAS_LINK_INFO;
  const parts = [linkInfo];
  if (opts.workingDir) {
    flags |= LNK_FLAG_HAS_WORKING_DIR;
    parts.push(encodeLnkStringDataField(opts.workingDir, isUnicode));
  }
  if (argsStr) {
    flags |= LNK_FLAG_HAS_ARGUMENTS;
    parts.push(encodeLnkStringDataField(argsStr, isUnicode));
  }
  if (opts.iconLocation) {
    flags |= LNK_FLAG_HAS_ICON_LOCATION;
    parts.push(encodeLnkStringDataField(opts.iconLocation, isUnicode));
  }
  parts.push(Buffer.alloc(4)); // ExtraData TerminalBlock

  const header = Buffer.alloc(LNK_HEADER_SIZE);
  header.writeUInt32LE(LNK_HEADER_SIZE, 0);
  LNK_CLSID.copy(header, 4);
  header.writeUInt32LE(flags >>> 0, 20);
  return Buffer.concat([header, ...parts]);
}

module.exports = {
  CDP_OPT_IN_SWITCH,
  CONHOST_EXE_PATH,
  LAUNCHER_SCRIPT_BASENAME,
  PATCHED_SHORTCUTS_FILENAME,
  LNK_MAX_FILE_BYTES,
  hasRemoteDebuggingPortSwitch,
  appendCdpFlagToArguments,
  stripCdpFlagFromArguments,
  isOrcaShortcutTarget,
  isLauncherShortcut,
  extractExtraDataBlocksBySig,
  buildFileIdListBuffer,
  buildLauncherArguments,
  buildLauncherWindowsLnkBuffer,
  parseWindowsLnkBuffer,
  updateWindowsLnkArguments,
  readWindowsLnkFileSync,
  writeWindowsLnkArgumentsSync,
  getDefaultOrcaShortcutDirs,
  collectLnkFilesSync,
  discoverOrcaShortcutsSync,
  getPatchedShortcutsFilePath,
  readPatchedShortcutsRecord,
  writePatchedShortcutsRecord,
  patchOrcaShortcutsSync,
  restoreOrcaShortcutsSync,
  buildSyntheticWindowsLnkBuffer,
};
