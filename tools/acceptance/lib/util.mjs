// tools/acceptance/lib/util.mjs
// 只读验收门禁共享工具：路径、文件读取、行号定位、markdown 表格、统计。
// 仅使用 Node 内置模块，零新增 npm 依赖。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ACCEPTANCE_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const ROOT = path.resolve(ACCEPTANCE_DIR, '..', '..');
export const UNIAPP_DIR = path.join(ROOT, 'apps', 'uniapp');
export const UNIAPP_SRC = path.join(UNIAPP_DIR, 'src');
export const SPEC_DIR = path.join(ROOT, 'docs', 'spec');
export const DOCS_ACCEPTANCE = path.join(ROOT, 'docs', 'acceptance');
export const CACHE_DIR = path.join(ACCEPTANCE_DIR, '.cache');

export function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

export function read(p) {
  return fs.readFileSync(p, 'utf8');
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function writeText(file, content) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, content, 'utf8');
}

export function writeJson(file, data) {
  writeText(file, JSON.stringify(data, null, 2) + '\n');
}

/** 递归收集指定扩展名的文件（按字典序） */
export function collectFiles(dir, exts) {
  const out = [];
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (!exts || exts.some((e) => entry.name.endsWith(e))) out.push(full);
    }
  };
  walk(dir);
  return out.sort();
}

/** 行号映射：offset -> 1-based line */
export function makeLineOf(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) if (text[i] === '\n') starts.push(i + 1);
  return (offset) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

/** 逐行正则扫描，返回 [{line, text}]（每行最多一个命中，避免全局状态问题） */
export function scanLines(text, re) {
  const hits = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const r = new RegExp(re.source, re.flags.replace('g', ''));
    if (r.test(lines[i])) hits.push({ line: i + 1, text: lines[i].trim() });
  }
  return hits;
}

/** 全文本全局正则扫描，返回 [{line, match, text}] */
export function scanRegex(text, re) {
  const lineOf = makeLineOf(text);
  const lines = text.split('\n');
  const out = [];
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m;
  while ((m = g.exec(text)) !== null) {
    const line = lineOf(m.index);
    out.push({ line, match: m[0], text: (lines[line - 1] || '').trim() });
    if (m[0].length === 0) g.lastIndex += 1;
  }
  return out;
}

export function fmt(n, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return Number(n).toFixed(digits);
}

export function pct(part, total) {
  if (!total) return '—';
  return `${((part / total) * 100).toFixed(1)}%`;
}

export function mdTable(headers, rows) {
  const esc = (v) => String(v === null || v === undefined ? '' : v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const out = [];
  out.push(`| ${headers.map(esc).join(' | ')} |`);
  out.push(`| ${headers.map(() => '---').join(' | ')} |`);
  for (const row of rows) out.push(`| ${row.map(esc).join(' | ')} |`);
  return out.join('\n');
}

export function nowIso() {
  const d = new Date();
  const tz = -d.getTimezoneOffset();
  const sign = tz >= 0 ? '+' : '-';
  const pad = (n, l = 2) => String(Math.abs(n)).padStart(l, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(Math.floor(Math.abs(tz) / 60))}:${pad(Math.abs(tz) % 60)}`
  );
}

/** 统计 PASS / FAIL / UNKNOWN（或 present/partial/missing） */
export function tally(items, key = 'status') {
  const counts = {};
  for (const item of items) {
    const v = item[key];
    counts[v] = (counts[v] || 0) + 1;
  }
  return counts;
}
