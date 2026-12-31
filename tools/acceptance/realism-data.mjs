#!/usr/bin/env node
// tools/acceptance/realism-data.mjs
// 目标① 参数级现实还原度门禁：从 apps/uniapp/src/lib/catalog.ts 读取 FRAMES / WHEELSETS / GROUPSETS，
// 与 docs/spec/现实还原规格.md §2.2 / §2.3 / §3 / §4 的真值表逐行比对。
// 真值全部由脚本现场解析规格表得到（不手抄、不凭记忆）；规格中 [待核] 项单独列出、不计分。
// 判定口径：dev% = |catalog - real| / real * 100，<= 2% 记 PASS，否则 FAIL。
// 用法：node tools/acceptance/realism-data.mjs
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import {
  ROOT, UNIAPP_DIR, UNIAPP_SRC, SPEC_DIR, DOCS_ACCEPTANCE, CACHE_DIR,
  rel, read, ensureDir, writeJson, writeText, mdTable, fmt, pct, nowIso, tally
} from './lib/util.mjs';

const SPEC_FILE = path.join(SPEC_DIR, '现实还原规格.md');
const CATALOG_FILE = path.join(UNIAPP_SRC, 'lib', 'catalog.ts');
const OUT_JSON = path.join(DOCS_ACCEPTANCE, 'realism-data.json');
const OUT_MD = path.join(DOCS_ACCEPTANCE, 'realism-data.md');

const FRAME_LABEL_TO_ID = {
  SL8: 'logan-tarmac-sl8',
  AETHOS: 'logan-aethos',
  VENGE: 'logan-venge',
  ROUBAIX: 'logan-roubaix',
  'ALLEZ SPRINT': 'logan-allez-sprint',
  SL7: 'logan-tarmac-sl7'
};
const GEOMETRY_KEYS = ['stack', 'reach', 'headAngle', 'seatAngle', 'wheelbase'];

// ────────────────────────────── 1. 加载 catalog 数据 ──────────────────────────────
async function loadCatalogViaEsbuild() {
  const req = createRequire(path.join(UNIAPP_DIR, 'package.json'));
  const esbuild = req('esbuild');
  ensureDir(CACHE_DIR);
  const outfile = path.join(CACHE_DIR, 'catalog.bundle.mjs');
  await esbuild.build({
    entryPoints: [CATALOG_FILE],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile,
    logLevel: 'silent'
  });
  const mod = await import(pathToFileURL(outfile).href + `?t=${Date.now()}`);
  return { mod, loader: 'esbuild bundle → import (apps/uniapp/node_modules/esbuild)' };
}

function num(s) {
  const m = String(s).match(/-?\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

/** esbuild 不可用时的兜底：正则解析 catalog.ts 三个数组（仅作 fallback，结果带 loader 标记） */
function loadCatalogViaRegex(text) {
  const slice = (name) => {
    const s = text.indexOf(`export const ${name}`);
    if (s < 0) throw new Error(`catalog.ts 缺少 ${name}`);
    const e = text.indexOf('\n];', s);
    return text.slice(s, e < 0 ? undefined : e);
  };
  const framesBlock = slice('FRAMES');
  const frames = [];
  const frameRe = /id: '([^']+)',\s*brand: '([^']+)',\s*name: '([^']+)',[\s\S]*?geometry: \{ stack: ([\d.]+), reach: ([\d.]+), headAngle: ([\d.]+), seatAngle: ([\d.]+), wheelbase: ([\d.]+) \},\s*weight: ([\d.]+)/g;
  let m;
  while ((m = frameRe.exec(framesBlock))) {
    frames.push({
      id: m[1], name: m[3], weight: parseFloat(m[9]),
      geometry: { stack: +m[4], reach: +m[5], headAngle: +m[6], seatAngle: +m[7], wheelbase: +m[8] }
    });
  }
  const wheelsBlock = slice('WHEELSETS');
  const wheels = [];
  const wheelRe = /id: '([^']+)',\s*brand: '([^']+)',\s*model: '([^']+)',\s*depth: ([\d.]+),[\s\S]*?weight: ([\d.]+)/g;
  while ((m = wheelRe.exec(wheelsBlock))) {
    wheels.push({ id: m[1], model: m[3], depth: +m[4], weight: +m[5] });
  }
  const groupsBlock = slice('GROUPSETS');
  const groups = [];
  const groupRe = /id: '([^']+)',\s*name: '([^']+)',\s*crank: '([^']+)',\s*cassette: '([^']+)',[\s\S]*?weight: ([\d.]+)/g;
  while ((m = groupRe.exec(groupsBlock))) {
    groups.push({ id: m[1], name: m[2], crank: m[3], cassette: m[4], weight: +m[5] });
  }
  return { FRAMES: frames, WHEELSETS: wheels, GROUPSETS: groups };
}

// ────────────────────────────── 2. 解析规格表 ──────────────────────────────
function parseSpec(text) {
  const lines = text.split('\n');
  const findIndex = (re) => {
    const i = lines.findIndex((l) => re.test(l));
    if (i < 0) throw new Error(`规格缺少章节：${re}`);
    return i;
  };
  const section = (startRe, endRe) => {
    const s = findIndex(startRe);
    let e = lines.length;
    for (let i = s + 1; i < lines.length; i += 1) {
      if (endRe.test(lines[i])) { e = i; break; }
    }
    return { start: s + 1, end: e + 1 };
  };
  const tableRows = ({ start, end }) => {
    const rows = [];
    for (let i = start - 1; i < end - 1 && i < lines.length; i += 1) {
      const raw = lines[i];
      if (!raw.trim().startsWith('|')) continue;
      const cells = raw.split('|').slice(1, -1).map((c) => c.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
      rows.push({ cells, line: i + 1 });
    }
    return rows;
  };
  return {
    lines,
    geometry: tableRows(section(/^### 2\.2 /, /^### 2\.3 /)),
    frameWeights: tableRows(section(/^### 2\.3 /, /^## 3\./)),
    wheels: tableRows(section(/^## 3\. /, /^## 4\. /)),
    groupsets: tableRows(section(/^## 4\. /, /^## 5\. /)),
    notes: {
      geometrySummaryLine: lines.findIndex((l) => l.includes('几何修正建议共')) + 1,
      wheelsSummaryLine: lines.findIndex((l) => l.includes('轮组硬修正建议')) + 1
    }
  };
}

// ────────────────────────────── 3. 组装逐项结果 ──────────────────────────────
function makeItem(o) {
  return {
    group: o.group,
    id: o.id,
    name: o.name,
    param: o.param,
    catalog: o.catalog,
    real: o.real,
    devPct: o.devPct === undefined ? null : o.devPct,
    status: o.status, // PASS | FAIL | PENDING
    scored: o.status !== 'PENDING',
    hardFix: Boolean(o.hardFix),
    note: o.note || '',
    evidence: o.evidence || '',
    specLine: o.specLine || ''
  };
}

function devStatus(catalog, real, tol = 2) {
  const dev = (Math.abs(catalog - real) / real) * 100;
  return { dev, status: dev <= tol ? 'PASS' : 'FAIL' };
}

function main() {
  const catalogText = read(CATALOG_FILE);
  const specText = read(SPEC_FILE);
  const spec = parseSpec(specText);
  return { catalogText, specText, spec };
}

const src = main();

async function build() {
  let catalog;
  let loader;
  try {
    const r = await loadCatalogViaEsbuild();
    catalog = {
      FRAMES: r.mod.FRAMES, WHEELSETS: r.mod.WHEELSETS, GROUPSETS: r.mod.GROUPSETS
    };
    loader = r.loader;
  } catch (err) {
    catalog = loadCatalogViaRegex(src.catalogText);
    loader = `regex fallback（esbuild 失败：${String(err && err.message).slice(0, 120)}）`;
  }
  if (!catalog.FRAMES || !catalog.WHEELSETS || !catalog.GROUPSETS) {
    throw new Error('catalog 数据缺失 FRAMES / WHEELSETS / GROUPSETS');
  }

  const catalogLines = src.catalogText.split('\n');
  const lineOfId = (id) => {
    const i = catalogLines.findIndex((l) => l.includes(`id: '${id}'`) || l.includes(`id: "${id}"`));
    return i >= 0 ? i + 1 : null;
  };
  const ev = (id) => (lineOfId(id) ? `${rel(CATALOG_FILE)}:${lineOfId(id)}` : rel(CATALOG_FILE));
  const specEv = (line) => `${rel(SPEC_FILE)}:${line}`;

  const items = [];
  const contradictions = [];

  // ── §2.2 几何 30 项 ──
  const frameById = new Map(catalog.FRAMES.map((f) => [f.id, f]));
  const geomRows = src.spec.geometry.filter(
    (r) => r.cells.length === 6 && FRAME_LABEL_TO_ID[r.cells[0]] && GEOMETRY_KEYS.includes(r.cells[1])
  );
  if (geomRows.length !== 30) {
    contradictions.push(`§2.2 几何真值表解析到 ${geomRows.length} 行（预期 30 行：6 款 × 5 参数）`);
  }
  for (const row of geomRows) {
    const [label, key, specCatalog, realRaw, specDevRaw, verdict] = row.cells;
    const id = FRAME_LABEL_TO_ID[label];
    const frame = frameById.get(id);
    const real = num(realRaw);
    const specCatalogVal = num(specCatalog);
    if (!frame || !frame.geometry || real === null) {
      items.push(makeItem({
        group: 'geometry', id, name: frame ? `${label} ${frame.name || ''}` : label, param: key,
        catalog: frame ? frame.geometry?.[key] : null, real, status: 'FAIL', hardFix: true,
        note: '规格真值表存在但 catalog 缺少该车架/参数', evidence: ev(id), specLine: specEv(row.line)
      }));
      continue;
    }
    const cat = frame.geometry[key];
    const { dev, status } = devStatus(cat, real);
    const notes = [];
    if (status === 'FAIL') notes.push(`规格判定：${verdict.replace(/\*\*/g, '')}`);
    else if (/临界/.test(verdict)) notes.push(`规格判定：${verdict.replace(/\*\*/g, '')}`);
    if (specCatalogVal !== null && Math.abs(specCatalogVal - cat) > 1e-9) {
      notes.push(`规格 catalog 列(${specCatalogVal}) 与代码(${cat})不一致`);
      contradictions.push(`§2.2 ${label} ${key}：规格表 catalog 列=${specCatalogVal}，代码=${cat}`);
    }
    if (Math.abs(dev - num(specDevRaw)) > 0.011) {
      notes.push(`规格偏差列(${specDevRaw}) 与重算(${fmt(dev)}%)不一致`);
    }
    items.push(makeItem({
      group: 'geometry', id, name: `${label} ${frame.name || ''}`.trim(), param: key,
      catalog: cat, real, devPct: +dev.toFixed(3),
      status, hardFix: status === 'FAIL',
      note: notes.join('；'), evidence: ev(id), specLine: specEv(row.line)
    }));
  }

  // ── §2.3 车架重量 6 项 ──
  const weightRows = src.spec.frameWeights.filter(
    (r) => r.cells.length === 5 && FRAME_LABEL_TO_ID[r.cells[0]] && r.cells[1] !== 'catalog (kg)'
  );
  if (weightRows.length !== 6) contradictions.push(`§2.3 车架重量真值表解析到 ${weightRows.length} 行（预期 6 行）`);
  for (const row of weightRows) {
    const [label, specCatalogKg, realRaw, _source, verdict] = row.cells;
    const id = FRAME_LABEL_TO_ID[label];
    const frame = frameById.get(id);
    const cat = frame ? frame.weight : null;
    const specKg = num(specCatalogKg);
    if (specKg !== null && cat !== null && Math.abs(specKg - cat) > 1e-9) {
      contradictions.push(`§2.3 ${label} 重量：规格 catalog 列=${specKg} kg，代码=${cat} kg`);
    }
    if (/^\[待核\]/.test(realRaw) || /\[待核\]/.test(verdict)) {
      items.push(makeItem({
        group: 'frame-weight', id, name: `${label} ${frame ? frame.name : ''}`.trim(), param: 'weight(kg)',
        catalog: cat, real: null, status: 'PENDING',
        note: `规格标记 [待核]，不计分：${realRaw.replace(/\*\*/g, '').slice(0, 80)}`,
        evidence: ev(id), specLine: specEv(row.line)
      }));
      continue;
    }
    const gm = realRaw.match(/^(\d{3,4})\s*g/);
    const realKg = gm ? parseFloat(gm[1]) / 1000 : null;
    if (realKg === null || cat === null) {
      items.push(makeItem({
        group: 'frame-weight', id, name: label, param: 'weight(kg)', catalog: cat, real: realKg,
        status: 'FAIL', hardFix: true, note: '真值解析失败或 catalog 缺重量',
        evidence: ev(id), specLine: specEv(row.line)
      }));
      continue;
    }
    const { dev, status } = devStatus(cat, realKg);
    items.push(makeItem({
      group: 'frame-weight', id, name: `${label} ${frame.name || ''}`.trim(), param: 'weight(kg)',
      catalog: cat, real: realKg, devPct: +dev.toFixed(3), status, hardFix: status === 'FAIL',
      note: `规格判定：${verdict.replace(/\*\*/g, '')}`,
      evidence: ev(id), specLine: specEv(row.line)
    }));
  }

  // ── §3 轮组 19 款 × (depth, weight) ──
  const wheelById = new Map(catalog.WHEELSETS.map((w) => [w.id, w]));
  const wheelRows = src.spec.wheels.filter(
    (r) => r.cells.length === 5 && /^[a-z0-9-]+$/.test(r.cells[0]) && r.cells[0] !== 'catalog id'
  );
  if (wheelRows.length !== 19) contradictions.push(`§3 轮组真值表解析到 ${wheelRows.length} 行（预期 19 行）`);
  let wheelPendingRows = 0;
  const wheelHardFails = [];
  for (const row of wheelRows) {
    const [id, prototype, specCat, realRaw, verdictRaw] = row.cells;
    const verdict = verdictRaw.replace(/\*\*/g, '');
    const wheel = wheelById.get(id);
    const mCat = specCat.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    const specDepth = mCat ? parseFloat(mCat[1]) : null;
    const specWeight = mCat ? parseFloat(mCat[2]) : null;
    if (!wheel) {
      for (const param of ['depth', 'weight(kg)']) {
        items.push(makeItem({
          group: 'wheels', id, name: prototype, param, catalog: null, real: null,
          status: 'FAIL', hardFix: true, note: '规格表存在但 catalog 缺少该轮组',
          evidence: rel(CATALOG_FILE), specLine: specEv(row.line)
        }));
      }
      continue;
    }
    if (specDepth !== null && Math.abs(specDepth - wheel.depth) > 1e-9) {
      contradictions.push(`§3 ${id} depth：规格 catalog 列=${specDepth}，代码=${wheel.depth}`);
    }
    if (specWeight !== null && Math.abs(specWeight - wheel.weight) > 1e-9) {
      contradictions.push(`§3 ${id} weight：规格 catalog 列=${specWeight} kg，代码=${wheel.weight} kg`);
    }

    // depth：仅当规格 real 列明确给出框高（前 X mm 后 Y mm）时判分；代际二义/未给出 → PENDING
    const dep = realRaw.match(/前\s*(\d+(?:\.\d+)?)\s*mm\s*后\s*(\d+(?:\.\d+)?)\s*mm/);
    if (dep && !/旧代|新款/.test(realRaw)) {
      const realDepth = parseFloat(dep[1]);
      const { dev, status } = devStatus(wheel.depth, realDepth);
      items.push(makeItem({
        group: 'wheels', id, name: prototype, param: 'depth(mm)', catalog: wheel.depth, real: realDepth,
        devPct: +dev.toFixed(3), status, hardFix: status === 'FAIL',
        note: status === 'PASS' ? '框高真值取自规格 real 列"前 X mm 后 Y mm"' : `规格判定：${verdict}`,
        evidence: ev(id), specLine: specEv(row.line)
      }));
    } else {
      const ambiguous = /旧代|新款|版本/.test(realRaw) && /\d+\s*\/\s*\d+\s*mm/.test(realRaw);
      items.push(makeItem({
        group: 'wheels', id, name: prototype, param: 'depth(mm)', catalog: wheel.depth, real: null,
        status: 'PENDING',
        note: ambiguous ? '规格 real 列存在新旧代际两套框高，版本二义 [待核]，不计分'
          : '规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分',
        evidence: ev(id), specLine: specEv(row.line)
      }));
      wheelPendingRows += 1;
    }

    // weight：官方对重 ÷ 2（规格 §3 口径）；对重 [待核] → PENDING
    let realWeight = null;
    let pending = false;
    let pendingNote = '';
    if (/对重\s*\[待核\]/.test(realRaw)) {
      pending = true;
      pendingNote = '规格对重 [待核]，不计分';
    } else {
      const mG = realRaw.match(/对重\s*(\d{3,4})\s*g/);
      if (mG) {
        const after = realRaw.slice(mG.index + mG[0].length, mG.index + mG[0].length + 12);
        if (/待核/.test(after)) {
          pending = true;
          pendingNote = '规格对重精确值 [待核]，不计分';
        } else {
          realWeight = parseFloat(mG[1]) / 2000;
        }
      } else {
        const mHalf = realRaw.match(/对重\/2\s*=\s*([\d.]+)/);
        if (mHalf) {
          if (/待核/.test(verdict) && !/FAIL/.test(verdict)) {
            pending = true;
            pendingNote = '规格判定 [待核]（版本二义），不计分';
          } else {
            realWeight = parseFloat(mHalf[1]) / 1000;
          }
        } else {
          pending = true;
          pendingNote = '规格未给出可解析的对重真值，[待核] 不计分';
        }
      }
    }
    if (pending) {
      wheelPendingRows += 1;
      items.push(makeItem({
        group: 'wheels', id, name: prototype, param: 'weight(kg)', catalog: wheel.weight, real: null,
        status: 'PENDING', note: `${pendingNote}；规格判定：${verdict.slice(0, 60)}`,
        evidence: ev(id), specLine: specEv(row.line)
      }));
    } else {
      const { dev, status } = devStatus(wheel.weight, realWeight);
      const isHard = status === 'FAIL' && /FAIL/.test(verdict);
      if (isHard) wheelHardFails.push(`${id} weight ${wheel.weight}→${realWeight}`);
      items.push(makeItem({
        group: 'wheels', id, name: prototype, param: 'weight(kg)', catalog: wheel.weight, real: realWeight,
        devPct: +dev.toFixed(3), status, hardFix: isHard,
        note: `规格判定：${verdict}`,
        evidence: ev(id), specLine: specEv(row.line)
      }));
    }
  }

  // ── §4 套件齿数（4 × 2）+ 整组重量（4，全部 [待核] 不计分）──
  const groupById = new Map(catalog.GROUPSETS.map((g) => [g.id, g]));
  const groupRows = src.spec.groupsets.filter(
    (r) => r.cells.length === 5 && /^(105-di2|ultegra-di2|dura-ace-di2|sram-red-axs)$/.test(r.cells[0])
  );
  if (groupRows.length !== 4) contradictions.push(`§4 套件真值表解析到 ${groupRows.length} 行（预期 4 行）`);
  for (const row of groupRows) {
    const [id, prototype, specCat, realRaw, verdictRaw] = row.cells;
    const verdict = verdictRaw.replace(/\*\*/g, '');
    const group = groupById.get(id);
    const crank = (specCat.match(/(\d+\s*\/\s*\d+)\s*T/) || [])[1] || '';
    const cassette = (specCat.match(/(\d+\s*-\s*\d+)\s*T/) || [])[1] || '';
    const cleanCrank = crank.replace(/\s+/g, '');
    const cleanCassette = cassette.replace(/\s+/g, '');

    const crankSlice = realRaw.slice(realRaw.indexOf('曲柄'), realRaw.indexOf('飞轮'));
    const flyEnd = realRaw.indexOf('对重');
    const cassetteSlice = realRaw.slice(realRaw.indexOf('飞轮'), flyEnd > 0 ? flyEnd : undefined);
    const allowedCranks = (crankSlice.match(/\d+\/\d+/g) || []);
    const allowedCassettes = (cassetteSlice.match(/\d+-\d+/g) || []);

    if (!group) {
      for (const param of ['crank', 'cassette']) {
        items.push(makeItem({
          group: 'groupset-teeth', id, name: prototype, param, catalog: null, real: null,
          status: 'FAIL', hardFix: true, note: '规格表存在但 catalog 缺少该套件',
          evidence: rel(CATALOG_FILE), specLine: specEv(row.line)
        }));
      }
      continue;
    }
    const codeCrank = String(group.crank).replace(/\s+/g, '').replace(/T$/, '');
    const codeCassette = String(group.cassette).replace(/\s+/g, '').replace(/T$/, '');
    if (codeCrank !== cleanCrank) contradictions.push(`§4 ${id} crank：规格 catalog 列=${crank}，代码=${group.crank}`);
    if (codeCassette !== cleanCassette) contradictions.push(`§4 ${id} cassette：规格 catalog 列=${cassette}，代码=${group.cassette}`);

    for (const [param, codeVal, allowed, specVal] of [
      ['crank', codeCrank, allowedCranks, cleanCrank],
      ['cassette', codeCassette, allowedCassettes, cleanCassette]
    ]) {
      const ok = allowed.includes(codeVal);
      items.push(makeItem({
        group: 'groupset-teeth', id, name: prototype, param, catalog: codeVal,
        real: allowed.join(' / '), devPct: ok ? 0 : null, status: ok ? 'PASS' : 'FAIL', hardFix: !ok,
        note: `齿数口径：属于厂商可选清单（规格判定：${verdict.split('；')[0]}）；规格 catalog 列=${specVal}`,
        evidence: ev(id), specLine: specEv(row.line)
      }));
    }
    // 整组重量：真值来自规格 real 列 "整组对重 NNNN g"；[待核] 或口径不匹配 → PENDING
    const wm = realRaw.match(/整组对重\s*(\d{3,4})\s*g/);
    const sramMismatch = id === 'sram-red-axs' && codeCassette !== '10-28';
    if (wm && !sramMismatch) {
      const realKg = parseFloat(wm[1]) / 1000;
      const { dev: wdev, status: wstatus } = devStatus(group.weight, realKg);
      items.push(makeItem({
        group: 'groupset-weight', id, name: prototype, param: 'weight(kg)', catalog: group.weight, real: realKg,
        devPct: +wdev.toFixed(3), status: wstatus, hardFix: wstatus === 'FAIL',
        note: `规格判定：${verdict.replace(/\*\*/g, '')}`,
        evidence: ev(id), specLine: specEv(row.line)
      }));
    } else {
      items.push(makeItem({
        group: 'groupset-weight', id, name: prototype, param: 'weight(kg)', catalog: group.weight, real: null,
        status: 'PENDING',
        note: sramMismatch ? 'SRAM 重量口径仅对 10-28T 标准配置成立，catalog 齿数不匹配 → 不计分' : '规格判定：整组对重 [待核]，不计分（禁止宣称 g 级还原）',
        evidence: ev(id), specLine: specEv(row.line)
      }));
    }
  }

  // ── 规格自述 vs 逐行解析的矛盾点 ──
  const scored = items.filter((i) => i.scored);
  const passed = scored.filter((i) => i.status === 'PASS');
  const failed = scored.filter((i) => i.status === 'FAIL');
  const pending = items.filter((i) => i.status === 'PENDING');
  const wheelWeightPending = items.filter((i) => i.group === 'wheels' && i.param === 'weight(kg)' && i.status === 'PENDING').length;
  const wheelDepthPending = items.filter((i) => i.group === 'wheels' && i.param === 'depth(mm)' && i.status === 'PENDING').length;

  if (wheelHardFails.length > 0) contradictions.push(`§3 逐行判定仍有 ${wheelHardFails.length} 条轮组重量硬修正未落地：${wheelHardFails.join('；')}`);
  if (!/对重 \[待核\] 项 3 项/.test(src.specText) || wheelWeightPending !== 3) {
    contradictions.push(`§3 文末称"对重 [待核] 项 3 项"，但逐行解析得到 weight 待核 ${wheelWeightPending} 项（depth 另有 ${wheelDepthPending} 项规格未给真值）`);
  }
  contradictions.push('角色形象系统规格（未实现、全为规划）与功能细化清单 §3 F-NEW-005（角色系统：冲刺手/爬坡手权重评分）不是同一系统：前者为 3D 形象捏人，后者为角色契合度评分；验收时需分别计分，不能互相抵扣');

  // 分组汇总
  const groups = {};
  for (const g of ['geometry', 'frame-weight', 'wheels', 'groupset-teeth', 'groupset-weight']) {
    const list = items.filter((i) => i.group === g);
    const sc = list.filter((i) => i.scored);
    groups[g] = {
      total: list.length,
      scored: sc.length,
      pass: sc.filter((i) => i.status === 'PASS').length,
      fail: sc.filter((i) => i.status === 'FAIL').length,
      pending: list.filter((i) => i.status === 'PENDING').length
    };
  }

  const result = {
    meta: {
      generatedAt: nowIso(),
      script: 'tools/acceptance/realism-data.mjs',
      catalogFile: rel(CATALOG_FILE),
      specFile: rel(SPEC_FILE),
      loader,
      catalogCounts: { frames: catalog.FRAMES.length, wheelsets: catalog.WHEELSETS.length, groupsets: catalog.GROUPSETS.length },
      formula: 'dev% = |catalog - real| / real * 100; PASS <= 2%; [待核] 不计分',
      countingNote: 'PENDING（规格 [待核] 或未给真值）不计入通过率分母；UNKNOWN 不计分。'
    },
    summary: {
      totalItems: items.length,
      scored: scored.length,
      pass: passed.length,
      fail: failed.length,
      pending: pending.length,
      passRateScored: scored.length ? +((passed.length / scored.length) * 100).toFixed(2) : null,
      hardFixCount: items.filter((i) => i.hardFix).length,
      groups
    },
    contradictions,
    items
  };

  writeJson(OUT_JSON, result);

  // ── Markdown ──
  const md = [];
  md.push('# 现实还原 · 参数级门禁结果（realism-data）');
  md.push('');
  md.push(`> 生成时间：${result.meta.generatedAt} ｜ 脚本：\`tools/acceptance/realism-data.mjs\`（只读）`);
  md.push(`> 数据源：\`${result.meta.catalogFile}\`（loader：${loader}）；真值源：\`${result.meta.specFile}\` §2.2 / §2.3 / §3 / §4（脚本现场解析规格表，未手抄）`);
  md.push(`> 口径：dev% = |catalog − real| / real × 100，≤2% 记 PASS；[待核] 与规格未给真值的项记 PENDING，不计分。`);
  md.push('');
  md.push('## 汇总');
  md.push('');
  md.push(mdTable(
    ['组', '总项', '计分项', 'PASS', 'FAIL', '[待核]/未给真值', '组通过率'],
    ['geometry', 'frame-weight', 'wheels', 'groupset-teeth', 'groupset-weight'].map((g) => {
      const s = groups[g];
      return [g, s.total, s.scored, s.pass, s.fail, s.pending, s.scored ? pct(s.pass, s.scored) : '—'];
    }).concat([['**合计**', items.length, scored.length, passed.length, failed.length, pending.length, pct(passed.length, scored.length)]])
  ));
  md.push('');
  md.push(`- 计分项通过率：**${pct(passed.length, scored.length)}**（${passed.length} / ${scored.length}）；PASS ${passed.length} ｜ FAIL ${failed.length} ｜ PENDING ${pending.length}（不计分）`);
  md.push(`- 硬修正（FAIL 且规格判定为硬修正）：**${result.summary.hardFixCount}** 项`);
  md.push('');

  const sections = [
    ['geometry', '§2.2 车架几何（6 款 × 5 参数 = 30 项）', true],
    ['frame-weight', '§2.3 车架重量（6 项）', false],
    ['wheels', '§3 轮组 depth / weight（19 款）', false],
    ['groupset-teeth', '§4 套件齿数（4 款 × 2）', true],
    ['groupset-weight', '§4 套件整组重量（4 项，[待核] 不计分）', false]
  ];
  for (const [g, title, showDev] of sections) {
    const list = items.filter((i) => i.group === g);
    md.push(`## ${title}`);
    md.push('');
    const rows = list.map((i) => [
      i.name || i.id,
      i.param,
      i.catalog === null ? '—' : i.catalog,
      i.real === null ? '—' : i.real,
      showDev ? (i.devPct === null ? '—' : fmt(i.devPct) + '%') : (i.devPct === null ? '—' : fmt(i.devPct) + '%'),
      i.status === 'PENDING' ? '[待核]/PENDING' : (i.status === 'FAIL' && i.hardFix ? 'FAIL（硬修正）' : i.status),
      i.specLine || '—',
      i.evidence || '—',
      i.note
    ]);
    md.push(mdTable(['对象', '参数', 'catalog', 'real', 'dev%', '判定', '规格行', '代码证据', '说明'], rows));
    md.push('');
  }

  md.push('## 规格自相矛盾 / 口径冲突（供交付总裁决）');
  md.push('');
  for (const c of contradictions) md.push(`- ${c}`);
  md.push('');
  md.push('## 参数级得分映射（§7.1）');
  md.push('');
  md.push(mdTable(['编号', '验收项', '权重', '计分项', 'PASS', '组通过率', '是否满分带内'], [
    ['P1', '车架几何 30 项', '20%', groups.geometry.scored, groups.geometry.pass, pct(groups.geometry.pass, groups.geometry.scored), groups.geometry.pass === 30 ? '是' : '否'],
    ['P2', '车架重量 6 项（3 项待核）', '10%', groups['frame-weight'].scored, groups['frame-weight'].pass, pct(groups['frame-weight'].pass, groups['frame-weight'].scored), groups['frame-weight'].pass === groups['frame-weight'].scored ? '是（按可判项）' : '否'],
    ['P3', '轮组重量/框高（待核 13 项 weight + 18 项 depth 无真值）', '12%', groups.wheels.scored, groups.wheels.pass, pct(groups.wheels.pass, groups.wheels.scored), groups.wheels.pass === groups.wheels.scored ? '是（按可判项）' : '否'],
    ['P4', '套件齿数 8 项', '8%', groups['groupset-teeth'].scored, groups['groupset-teeth'].pass, pct(groups['groupset-teeth'].pass, groups['groupset-teeth'].scored), groups['groupset-teeth'].pass === 8 ? '是' : '否'],
    ['P5', '光照色温 3 档（需截屏取色 CCT 实测）', '3%', '—', '—', '—', 'UNKNOWN（动态）'],
    ['P6', '风速 3 档（需运行时读取 RIDE_WEATHER_PRESETS）', '2%', '—', '—', '—', 'UNKNOWN（动态）']
  ]));
  md.push('');
  md.push('> P5/P6 不在静态参数表内：P5 需截屏取色转 CCT（双人目检），P6 需运行时断言 wind 落在蒲福风级区间；本脚本不对其给 PASS。98% 还要求视觉级加权 ≥95/100（§7.2 V1–V8 目检），当前未测 → 目标① 不能判 PASS。');
  md.push('');
  md.push('## 本轮 FAIL（硬修正 / 阻断）清单');
  md.push('');
  for (const i of failed) md.push(`- \`${i.id}\` ${i.name} · ${i.param}: catalog=${i.catalog} vs real=${i.real}，dev=${fmt(i.devPct)}% → FAIL（${i.note || '超出 2% 偏差带'}）`);
  md.push('');
  writeText(OUT_MD, md.join('\n'));

  // 控制台摘要
  console.log(`[realism-data] loader: ${loader}`);
  console.log(`[realism-data] items=${items.length} scored=${scored.length} PASS=${passed.length} FAIL=${failed.length} PENDING=${pending.length} passRate=${pct(passed.length, scored.length)}`);
  for (const i of failed) console.log(`  FAIL ${i.id} ${i.param} catalog=${i.catalog} real=${i.real} dev=${fmt(i.devPct)}%`);
  console.log(`[realism-data] 输出：${rel(OUT_JSON)} / ${rel(OUT_MD)}`);
}

build().catch((err) => {
  console.error('[realism-data] 运行失败：', err);
  process.exit(1);
});
