#!/usr/bin/env node
// tools/acceptance/run-all.mjs
// loganBike 验收总门禁：串联 realism-data / static-gates / feature-gates，并在 apps/uniapp 执行 npx tsc --noEmit（只读）。
// 生成 docs/acceptance/gate-latest.md + gate-latest.json（可用 --out 指定基名，如 --out gate-baseline）。
// 用法：
//   node tools/acceptance/run-all.mjs                 # 全量（含 tsc）
//   node tools/acceptance/run-all.mjs --script-only   # 跳过 tsc
//   node tools/acceptance/run-all.mjs --out gate-baseline
// 说明：三项总目标的判定口径见 tools/acceptance/README.md。本脚本只读（tsc --noEmit 不产出文件）；不启动端口、不运行 uni 构建、不写 apps/**。
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  ROOT, UNIAPP_DIR, UNIAPP_SRC, DOCS_ACCEPTANCE,
  rel, read, writeJson, writeText, mdTable, nowIso, ensureDir, collectFiles
} from './lib/util.mjs';

const args = process.argv.slice(2);
const scriptOnly = args.includes('--script-only');
const outIdx = args.indexOf('--out');
let outBase = 'gate-latest';
if (outIdx >= 0 && args[outIdx + 1]) outBase = path.basename(args[outIdx + 1]).replace(/\.(md|json)$/i, '');
if (args.includes('--help') || args.includes('-h')) {
  console.log('用法: node tools/acceptance/run-all.mjs [--script-only] [--out <base>]');
  process.exit(0);
}
ensureDir(DOCS_ACCEPTANCE);
const specDir = path.join(ROOT, 'docs/spec');
function srcTreeHash() {
  const files = collectFiles(UNIAPP_SRC, ['.ts', '.vue', '.js', '.json', '.scss', '.css']).sort();
  const h = createHash('sha256');
  for (const f of files) { h.update(rel(f)); h.update('\\0'); h.update(read(f)); }
  return { hash: h.digest('hex'), files: files.length };
}
const srcHashStart = srcTreeHash();

// ── 1. 依赖脚本 ────────────────────────────────────────────────
const scripts = ['realism-data.mjs', 'static-gates.mjs', 'feature-gates.mjs'];
const scriptRuns = [];
for (const s of scripts) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/acceptance', s)], { cwd: ROOT, encoding: 'utf8', timeout: 300000 });
  scriptRuns.push({
    script: `tools/acceptance/${s}`,
    exitCode: r.status,
    ms: Date.now() - t0,
    stdoutTail: (r.stdout || '').trim().split('\n').slice(-3).join(' | ').slice(0, 400),
    stderrHead: (r.stderr || '').trim().slice(0, 400)
  });
  console.log(`[run-all] ${s} exit=${r.status} (${Date.now() - t0}ms)`);
}
const readJson = (name) => JSON.parse(read(path.join(DOCS_ACCEPTANCE, name)));
let realism = null, staticG = null, feature = null;
try { realism = readJson('realism-data.json'); } catch (e) { console.error('[run-all] 读取 realism-data.json 失败:', e.message); }
try { staticG = readJson('static-gates.json'); } catch (e) { console.error('[run-all] 读取 static-gates.json 失败:', e.message); }
try { feature = readJson('feature-gates.json'); } catch (e) { console.error('[run-all] 读取 feature-gates.json 失败:', e.message); }
const missingDeps = scriptRuns.filter((r) => r.exitCode !== 0).map((r) => r.script);

// ── 2. tsc --noEmit（只读） ────────────────────────────────────
let tsc = { skipped: true, reason: '--script-only', command: 'npx tsc --noEmit', cwd: 'apps/uniapp', ok: null };
if (!scriptOnly) {
  const t0 = Date.now();
  const r = spawnSync('npx', ['tsc', '--noEmit'], { cwd: UNIAPP_DIR, encoding: 'utf8', timeout: 240000 });
  const out = `${r.stdout || ''}${r.stderr || ''}`.trim();
  tsc = {
    skipped: false,
    command: 'npx tsc --noEmit',
    cwd: 'apps/uniapp',
    exitCode: r.status,
    ms: Date.now() - t0,
    ok: r.status === 0 && !out,
    outputHead: out.split('\n').slice(0, 12).join('\n').slice(0, 900),
    error: r.error ? String(r.error).slice(0, 300) : null
  };
  console.log(`[run-all] tsc exit=${r.status} ok=${tsc.ok} (${Date.now() - t0}ms)`);
}

const srcHashEnd = srcTreeHash();
const srcStable = srcHashStart.hash === srcHashEnd.hash;

// ── 3. 三项总目标判定 ──────────────────────────────────────────
const rSum = realism?.summary || {};
const sSum = staticG?.summary || {};
const fSum = feature?.summary || {};
const rFails = (realism?.items || []).filter((i) => i.status === 'FAIL');
const sChecks = staticG?.checks || [];
const sFails = sChecks.filter((c) => c.status === 'FAIL');
const sUnknown = sChecks.filter((c) => c.status === 'UNKNOWN');
const fItems = feature?.items || [];
const newItems = fItems.filter((i) => i.category === 'new');
const acItems = fItems.filter((i) => i.category === 'ac');
const roleItems = fItems.filter((i) => i.category === 'role');
const legacyItems = fItems.filter((i) => !['new', 'ac', 'role'].includes(i.category));
const notPresent = (arr) => arr.filter((i) => i.status !== 'present');

const g1Fail = rFails.length > 0 || sFails.length > 0 || sUnknown.length > 0;
const goals = [
  {
    id: 'G1',
    title: '① 98% 现实还原度（参数级断言 + 视觉级评分）',
    verdict: g1Fail ? 'FAIL' : 'UNKNOWN',
    failedCount: rFails.length,
    unknownCount: sUnknown.length,
    detail: `参数级：可判分 ${rSum.scored ?? '?'} 项，PASS ${rSum.pass ?? '?'}，FAIL ${rSum.fail ?? '?'}（通过率 ${rSum.passRateScored ?? '?'}%），[待核] ${rSum.pending ?? '?'} 项不计分；` +
      `未过项：${rFails.map((i) => `${i.name || i.id} ${i.param} catalog ${i.catalog} vs 规格真值 ${i.real}（dev ${i.devPct}%）`).join('；') || '无'}。` +
      `视觉级（权重 45%，V1–V8 solid/metallic/pearl/chameleon/crackle/道路/环境/天气）无法由静态脚本给分，必须目检/实测——本门禁记为 UNKNOWN，UNKNOWN 不算通过；` +
      `静态 A 组红线 FAIL ${sSum.groups?.A?.fail ?? '?'} 项（aRedlineClean=${sSum.aRedlineClean}），A 组不干净按规格即拒收。故 98% 判定：${g1Fail ? 'FAIL（参数级未全过和/或视觉前置红线未清）' : 'UNKNOWN（参数级全过但视觉级未取证）'}。`
  },
  {
    id: 'G2',
    title: '② 所有功能开发完成',
    verdict: notPresent(newItems).length > 0 || notPresent(roleItems).length > 0 || notPresent(acItems).length > 0 ? 'FAIL' : 'UNKNOWN',
    failedCount: notPresent(newItems).length + notPresent(roleItems).length + notPresent(acItems).length,
    unknownCount: 0,
    detail: `静态符号 presence 初筛（apps/uniapp/src）：F-NEW-001..012 present ${newItems.filter((i) => i.status === 'present').length}/12（missing ${newItems.filter((i) => i.status === 'missing').length}，partial ${newItems.filter((i) => i.status === 'partial').length}）——` +
      `P0 项：${newItems.filter((i) => i.level === 'P0').map((i) => `${i.id}=${i.status}`).join('，')}；` +
      `角色形象 P0 9 条：${roleItems.map((i) => `${i.id}=${i.status}`).join('，')}；` +
      `视角与人物管理 AC 23 条 present ${acItems.filter((i) => i.status === 'present').length}（非 present：${acItems.filter((i) => i.status !== 'present').map((i) => `${i.id}=${i.status}`).join('、') || '无'}）；` +
      `注意：presence 只是初筛，present ≠ 行为通过，全部条目仍需 e2e 动态断言与人工目检。`
  },
  {
    id: 'G3',
    title: '③ 所有页面元素细节 100% 完善',
    verdict: (sFails.length > 0 || sUnknown.length > 0 || notPresent(legacyItems).length > 0) ? 'FAIL' : 'UNKNOWN',
    failedCount: sFails.length + notPresent(legacyItems.filter((i) => ['workshop', 'paint', 'fitting', 'hud'].includes(i.category))).length,
    unknownCount: sUnknown.length,
    detail: `视觉静态门禁 37 项：PASS ${sSum.pass ?? '?'} / FAIL ${sSum.fail ?? '?'} / UNKNOWN ${sSum.unknown ?? '?'}（通过率 ${sSum.passRate ?? '?'}%）；A 组红线 FAIL ${sSum.groups?.A?.fail ?? '?'}、B 组 3D 打磨 FAIL ${sSum.groups?.B?.fail ?? '?'}、C 组组件规范 FAIL ${sSum.groups?.C?.fail ?? '?'}、D 组可访问性 FAIL ${sSum.groups?.D?.fail ?? '?'}；` +
      `C 组 FAIL：${sChecks.filter((c) => c.group === 'C' && c.status === 'FAIL').map((c) => `${c.id} ${c.title}`).join('；') || '无'}；` +
      `现状页面元素非 present：${legacyItems.filter((i) => i.status !== 'present').map((i) => `${i.id}(${i.status})`).join('、') || '无'}；` +
      `另 ${sUnknown.length} 项需目检/实测（${sUnknown.map((c) => `${c.id} ${c.title}`).join('；')}），不计通过。`
  }
];

// ── 4. 阻断项（全量 + Top） ────────────────────────────────────
const blockers = [];
const rankWeight = (b) => ({ P0: 0, P1: 1, P2: 2 }[b.severity] ?? 9);
rFails.forEach((i) => blockers.push({
  severity: 'P0', category: '参数级还原', id: `R:${i.group}:${i.id}:${i.param}`,
  title: `${i.name} ${i.param}：catalog ${i.catalog} vs 规格真值 ${i.real}（dev ${i.devPct}% > 2%）`,
  evidence: `${i.evidence} ／ ${i.specLine}`,
  fix: i.note
}));
['A', 'B', 'C', 'D'].forEach((g) => sChecks.filter((c) => c.group === g && c.status === 'FAIL').forEach((c) => blockers.push({
  severity: g === 'A' ? 'P0' : g === 'D' ? 'P1' : g === 'B' ? 'P1' : 'P1',
  category: `视觉/页面门禁 ${g} 组`, id: `S:${c.id}`, title: c.title, evidence: (c.evidence || []).join('；').slice(0, 500)
})));
newItems.filter((i) => i.status !== 'present').forEach((i) => blockers.push({
  severity: i.level === 'P0' ? 'P0' : 'P2', category: 'F-NEW 新功能',
  id: i.id, title: `${i.title}（presence=${i.status}）`,
  evidence: i.evidence.filter((e) => !e.satisfied || e.optional).map((e) => `${e.label}:${e.evidence}`).join('；').slice(0, 400)
}));
roleItems.filter((i) => i.status !== 'present').forEach((i) => blockers.push({
  severity: 'P0', category: '角色形象系统 P0', id: i.id, title: `${i.title}（presence=${i.status}）`,
  evidence: i.evidence.filter((e) => !e.satisfied || e.optional).map((e) => `${e.label}:${e.evidence}`).join('；').slice(0, 400)
}));
acItems.filter((i) => i.status !== 'present').forEach((i) => blockers.push({
  severity: 'P0', category: '视角/人物 AC', id: i.id, title: `${i.title}（presence=${i.status}）`,
  evidence: i.evidence.filter((e) => !e.satisfied || e.optional).map((e) => `${e.label}:${e.evidence}`).join('；').slice(0, 300),
  note: i.note
}));
legacyItems.filter((i) => ['missing', 'partial'].includes(i.status)).forEach((i) => blockers.push({
  severity: 'P1', category: '现状规格缺口', id: i.id, title: `${i.title}（presence=${i.status}）`,
  evidence: i.evidence.filter((e) => !e.satisfied || e.optional).map((e) => `${e.label}:${e.evidence}`).join('；').slice(0, 300)
}));
blockers.sort((a, b) => rankWeight(a) - rankWeight(b) || a.category.localeCompare(b.category));
const top10 = blockers.slice(0, 10);

// ── 5. 需目检 / 实测 / 动态验证清单 ────────────────────────────
const manualChecks = [];
sUnknown.forEach((c) => manualChecks.push(`【静态 UNKNOWN】${c.id} ${c.title} —— ${(c.evidence || []).join('；').slice(0, 260)}`));
(staticG?.checks || []).filter((c) => c.status === 'PASS' && /需目检|目检|实测|截图/.test((c.note || '') + (c.evidence || []).join('')))
  .forEach((c) => manualChecks.push(`【静态 PASS 但含目检/实测要求】${c.id} ${c.title} —— 注：${(c.note || '').slice(0, 160)}`));
manualChecks.push('【视觉级 V1–V8】solid / metallic / pearl / chameleon / crackle / 道路 / 环境 / 天气 视觉评分（权重 45%）无法静态取证，需浏览器实渲染截图评分（视觉打磨规范 §五 A/B + 现实还原规格 §7）。');
manualChecks.push('【动态 e2e】F-NEW-001/002 行为、F-WORKSHOP-006..010 场景交互、F-DATA-001..003 车库/分享、F-PAINT 分区/分拼着色结果、F-HUD 遥测/录制——需真实浏览器 e2e 与人工目检；仓库内仅有根 tests/{catalog,share}.test.ts、e2e.cjs（针对旧 src）与 apps/uniapp/scripts/smoke.cjs（5 页签冒烟，需要 dev server），无覆盖新功能的测试。');
manualChecks.push('【视角 AC 动态项】AC-3.1 急刹 1.5s 稳定无过冲、AC-3.3 镜头侧摆 ≤0.3m、AC-S.1 0.8s±0.05s smoothstep、AC-S.3 遥测连续、AC-S.5 PNG/WebM 实际内容、AC-V.1 拖拽打断 tween —— 均需动态录制/采样实测。');
manualChecks.push('【运行时性能与目检】CanvasTexture 锐度/HUD 数字 2x 截图、paint 渐变 1024 高 banding、prefers-reduced-motion 下 3D 补间（CSS 侧 0 条媒体查询）、DPR clamp 仅 min(dpr,2) 无 <480px→3 分支、本机 DPR 与 setPixelRatio 实际生效值需实测。');

// ── 6. 规格矛盾（来自 realism 解析结果） ───────────────────────
const rawContradictions = realism?.contradictions || [];
const staleCatalog = rawContradictions.filter((c) => /catalog 列=.*代码=/.test(c));
const contradictions = rawContradictions.filter((c) => !/catalog 列=.*代码=/.test(c));
const extraNotes = [
  '现状规格（功能细化清单 §2）要求 4 视图（AppView 4 值）与 tabBar 4 页签，但交付形态 apps/uniapp/src/pages.json 注册 5 个页（新增 pages/role/role），role 页在规格中无对应页面定义 → 页面数与视图模型不一致，需交付总裁决。',
  '规格 A 组红线 vs 3D 打磨项：B3（clearcoat）与 B14（2048 shadow map）静态 PASS 仅代表代码参数达标，画面观感仍需目检。'
];

// ── 7. 输出 JSON ───────────────────────────────────────────────
const outJson = {
  meta: {
    generatedAt: nowIso(),
    mode: scriptOnly ? 'script-only（跳过 tsc）' : 'full（含 tsc --noEmit）',
    outBase,
    scripts: scriptRuns,
    missingDeps,
    tsc,
    srcSnapshot: { algorithm: 'sha256(relPath + NUL + content) over apps/uniapp/src (.ts/.vue/.js/.json/.scss/.css)', startHash: srcHashStart.hash, endHash: srcHashEnd.hash, fileCount: srcHashStart.files, stableDuringRun: srcStable },
    standard: 'tools/acceptance/README.md：≤2% dev PASS；[待核] 不计分；UNKNOWN 不算通过；presence 只是初筛',
    subReports: {
      realism: rel(path.join(DOCS_ACCEPTANCE, 'realism-data.md')),
      static: rel(path.join(DOCS_ACCEPTANCE, 'static-gates.md')),
      feature: rel(path.join(DOCS_ACCEPTANCE, 'feature-gates.md'))
    }
  },
  goals,
  blockerSummary: {
    total: blockers.length,
    bySeverity: { P0: blockers.filter((b) => b.severity === 'P0').length, P1: blockers.filter((b) => b.severity === 'P1').length, P2: blockers.filter((b) => b.severity === 'P2').length },
    top10
  },
  blockers,
  manualChecks,
  contradictions: [...contradictions, ...extraNotes],
  staleCatalogColumnMismatches: staleCatalog,
  snapshots: {
    realism: { summary: rSum, failures: rFails.map((i) => ({ group: i.group, id: i.id, name: i.name, param: i.param, catalog: i.catalog, real: i.real, devPct: i.devPct, hardFix: i.hardFix, evidence: i.evidence, specLine: i.specLine, note: i.note })) },
    static: { summary: sSum, failed: sFails.map((c) => ({ id: c.id, group: c.group, title: c.title, evidence: c.evidence })), unknown: sUnknown.map((c) => ({ id: c.id, group: c.group, title: c.title, evidence: c.evidence })) },
    feature: { summary: fSum, byId: Object.fromEntries(fItems.map((i) => [i.id, { status: i.status, title: i.title, level: i.level }])) }
  }
};
writeJson(path.join(DOCS_ACCEPTANCE, `${outBase}.json`), outJson);

// ── 8. 输出 Markdown ───────────────────────────────────────────
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const md = [];
md.push(`# loganBike 验收门禁总览（${outBase}）`);
md.push('');
md.push(`> 生成时间：${outJson.meta.generatedAt} ｜ 模式：${outJson.meta.mode} ｜ 目标：\`apps/uniapp\`（最终交付形态），根 \`src/\` 仅作旧版参考未纳入评分。`);
md.push(`> 依据：docs/spec/ 五份规格（现实还原规格 §2–§7、视觉打磨规范 §五 A/B/C/D 与 §2 token、功能细化清单 §2/§3、视角与人物管理规格 §5、角色形象系统规格 P0/P1/P2）。`);
md.push(`> 源码树指纹（apps/uniapp/src，${srcHashStart.files} 个文件）：\`${srcHashStart.hash.slice(0, 16)}\` ｜ 运行期间${srcStable ? '稳定' : '**检测到并发修改**（结束指纹 \`${srcHashEnd.hash.slice(0, 16)}\`）——本报告为该时点的快照，复现需冻结源码树'}`);
md.push('> 口径：参数 dev%=|catalog−real|/real×100，≤2% 记 PASS；[待核] 不计分但单列；UNKNOWN 不算通过；feature presence 只是静态初筛，**presence ≠ 行为通过**。');
md.push('');
md.push('## 0. 本次运行');
md.push('');
md.push(mdTable(['项', '命令', '结果', '耗时/备注'], [
  ...scriptRuns.map((r) => [`${r.script}`, `node ${r.script}`, r.exitCode === 0 ? 'exit 0' : `exit ${r.exitCode}`, `${r.ms}ms${r.stderrHead ? ' ｜ ' + esc(r.stderrHead) : ''}`]),
  ['类型检查（只读）', 'cd apps/uniapp && npx tsc --noEmit', tsc.skipped ? `skipped（${tsc.reason}）` : tsc.ok ? 'PASS（exit 0，无输出）' : `FAIL（exit ${tsc.exitCode}）`, tsc.skipped ? '—' : `${tsc.ms}ms${tsc.outputHead ? ' ｜ ' + esc(tsc.outputHead).slice(0, 240) : ''}`]
]));
md.push('');
md.push(`- 未通过/失败的子脚本：${missingDeps.length ? missingDeps.join('、') : '无'}`);
md.push('');
md.push('## 1. 三项总目标的当前判定');
md.push('');
md.push(mdTable(['目标', '判定', '未通过条目计数', '依据摘要'], goals.map((g) => [g.title, `**${g.verdict}**`, `未通过 ${g.failedCount}${g.unknownCount ? ` ／ UNKNOWN ${g.unknownCount}` : ''}`, esc(g.detail)])));
md.push('');
md.push('### G1 参数级未通过明细（现实还原规格 §2.2 / §2.3 / §3 / §4）');
md.push('');
md.push(mdTable(['组', 'ID', '参数', 'catalog', '规格真值', 'dev%', '硬修正', '代码证据', '规格行'],
  rFails.map((i) => [i.group, i.id, i.param, i.catalog, i.real, `${i.devPct}%`, i.hardFix ? '是' : '否', i.evidence, i.specLine])));
md.push('');
md.push('参数级汇总（realism-data.json）：');
md.push('');
md.push(mdTable(['组', '总数', '可判分', 'PASS', 'FAIL', '[待核]'], Object.entries(rSum.groups || {}).map(([k, v]) => [k, v.total, v.scored, v.pass, v.fail, v.pending])));
md.push('');
md.push('> G1 视觉级（45% 权重）本门禁**无法给分**：静态 A 组红线只作前置拒收条件，V1–V8 需真实渲染截图评分（见 §4 需目检清单）。');
md.push('');
md.push('### G3 视觉静态门禁分组（视觉打磨规范 §五）');
md.push('');
md.push(mdTable(['组', '检查数', 'PASS', 'FAIL', 'UNKNOWN'], ['A', 'B', 'C', 'D'].map((g) => [`${g} 组`, sSum.groups?.[g]?.total, sSum.groups?.[g]?.pass, sSum.groups?.[g]?.fail, sSum.groups?.[g]?.unknown])));
md.push('');
md.push(mdTable(['ID', '检查项', '判定', '证据摘要'],
  sChecks.filter((c) => c.status !== 'PASS').map((c) => [c.id, c.title, c.status, esc((c.evidence || []).join('；')).slice(0, 300)])));
md.push('');
md.push('### G2 功能 presence 初筛（apps/uniapp/src，详见 feature-gates.md）');
md.push('');
const catName = { app: 'F-APP 现状', workshop: 'F-WORKSHOP 现状', paint: 'F-PAINT 现状', fitting: 'F-FITTING 现状', hud: 'F-HUD 现状', data: 'F-DATA 现状', new: 'F-NEW 新功能', ac: '视角与人物管理 AC', role: '角色形象 P0' };
md.push(mdTable(['类别', '条数', 'present', 'partial', 'missing'], Object.entries(fSum.byCategory || {}).map(([k, v]) => [catName[k] || k, v.total, v.present, v.partial, v.missing])
  .concat([['**合计**', fSum.total, fSum.present, fSum.partial, fSum.missing]])));
md.push('');
md.push(`- F-NEW-001..012：${newItems.map((i) => `${i.id}=${i.status}`).join('，')}`);
md.push(`- 角色形象 P0：${roleItems.map((i) => `${i.id}=${i.status}`).join('，')}`);
md.push(`- 视角/人物 AC 非 present：${notPresent(acItems).map((i) => `${i.id}=${i.status}`).join('，')}`);
md.push('- **presence 只是初筛：静态存在 ≠ 行为通过，每一条仍需 e2e 动态断言与人工目检；本报告对 G2 的 FAIL 判定只基于 presence 缺失（P0 断点），不对任何 present 条目背书。**');
md.push('');
md.push('## 2. 未通过条目总数与 Top 10 阻断项');
md.push('');
md.push(`全量阻断项 **${blockers.length}** 条（P0 ${outJson.blockerSummary.bySeverity.P0} ／ P1 ${outJson.blockerSummary.bySeverity.P1} ／ P2 ${outJson.blockerSummary.bySeverity.P2}），按严重度排序后 Top 10 如下（完整列表见 ${outBase}.json → blockers）：`);
md.push('');
md.push(mdTable(['#', '严重度', '类别', 'ID', '问题', '证据/定位', '修复建议'],
  top10.map((b, n) => [n + 1, b.severity, b.category, b.id, b.title, esc(b.evidence), esc(b.fix || '')])));
md.push('');
md.push('## 3. 规格自相矛盾 / 与代码不符（供交付总裁决）');
md.push('');
md.push('### 3.1 规格自相矛盾 / 规格歧义（需裁决）');
md.push('');
contradictions.concat(extraNotes).forEach((c, i) => md.push(`${i + 1}. ${c}`));
md.push('');
md.push('### 3.2 规格表 catalog 列与当前代码不一致（规格表记录的是修正前旧值；代码已被并行修正，规格表未同步）');
md.push('');
if (staleCatalog.length) staleCatalog.forEach((c, i) => md.push(`${i + 1}. ${c}`)); else md.push('无');
md.push('');
md.push('> 说明：§2.2 / §3 规格表的"catalog 列"是写规格时旧代码的快照；当前 apps/uniapp/src/lib/catalog.ts 已被并行修正到与"真实值"一致，因此出现"规格表 catalog 列 ≠ 当前代码"。判定以"真实值"为准，规格表 catalog 列建议同步刷新。');
md.push('');
md.push('## 4. 需目检 / 实测 / 动态 e2e 清单（本门禁无法自动判定）');
md.push('');
manualChecks.forEach((m) => md.push(`- ${m}`));
md.push('');
md.push('## 5. 复现');
md.push('');
md.push('```bash');
md.push('node tools/acceptance/run-all.mjs                 # 全量（含 tsc --noEmit）→ gate-latest.md/.json');
md.push('node tools/acceptance/run-all.mjs --script-only   # 仅脚本（跳过 tsc）');
md.push('node tools/acceptance/run-all.mjs --out gate-baseline');
md.push('```');
md.push('');
md.push('子报告：`docs/acceptance/realism-data.md`（逐项真值表）、`docs/acceptance/static-gates.md`（逐条 PASS/FAIL/UNKNOWN + 证据）、`docs/acceptance/feature-gates.md`（presence 矩阵）。说明与口径见 `tools/acceptance/README.md`。');
writeText(path.join(DOCS_ACCEPTANCE, `${outBase}.md`), md.join('\n'));

console.log('[run-all] 目标判定：');
goals.forEach((g) => console.log(`  ${g.id} ${g.verdict} 未通过=${g.failedCount}${g.unknownCount ? ' UNKNOWN=' + g.unknownCount : ''}`));
console.log(`[run-all] 阻断项 total=${blockers.length} P0=${outJson.blockerSummary.bySeverity.P0} P1=${outJson.blockerSummary.bySeverity.P1} P2=${outJson.blockerSummary.bySeverity.P2}`);
console.log(`[run-all] 输出：${rel(path.join(DOCS_ACCEPTANCE, `${outBase}.json`))} / ${rel(path.join(DOCS_ACCEPTANCE, `${outBase}.md`))}`);
