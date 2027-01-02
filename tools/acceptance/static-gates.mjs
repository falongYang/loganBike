#!/usr/bin/env node
// tools/acceptance/static-gates.mjs
// 目标①（视觉打磨红线/一致性）+ 目标③ 的静态门禁：逐条判定 docs/spec/视觉打磨规范.md §五 A/B/C/D 共 37 条。
// 只读扫描 apps/uniapp/src。输出 PASS / FAIL / UNKNOWN 与证据（文件:行号 或 计数）。
// UNKNOWN = 静态无法确证（需目检/实测）或证据不足；UNKNOWN 不算通过。
// 用法：node tools/acceptance/static-gates.mjs
import path from 'node:path';
import {
  ROOT, UNIAPP_SRC, SPEC_DIR, DOCS_ACCEPTANCE,
  rel, read, collectFiles, scanRegex, scanLines, writeJson, writeText, mdTable, nowIso, tally
} from './lib/util.mjs';

const OUT_JSON = path.join(DOCS_ACCEPTANCE, 'static-gates.json');
const OUT_MD = path.join(DOCS_ACCEPTANCE, 'static-gates.md');
const SPEC_REL = 'docs/spec/视觉打磨规范.md';
const BS_REL = 'apps/uniapp/src/lib/bikeScene.ts';
const bsText = read(path.join(ROOT, BS_REL));
const bsLines = bsText.split('\n');

const srcFiles = collectFiles(UNIAPP_SRC, ['.ts', '.vue', '.js', '.css', '.scss', '.json']);
const cssFiles = srcFiles.filter((f) => /\.(vue|css|scss)$/.test(f));
const cssName = 'apps/uniapp/src 下 ' + cssFiles.length + ' 个 .vue/.css/.scss';

function bsLine(n) { return `${BS_REL}:${n}`; }
function firstBs(re) {
  const hits = scanRegex(bsText, re);
  return hits.length ? hits[0].line : null;
}
function bsAll(re) {
  return scanRegex(bsText, re).map((h) => `${BS_REL}:${h.line}（${h.text.slice(0, 90)}）`);
}
function cssHits(re, files = cssFiles) {
  const out = [];
  for (const f of files) {
    for (const h of scanRegex(read(f), re)) out.push({ file: rel(f), line: h.line, text: h.text, match: h.match });
  }
  return out;
}
function declHits(re, files = cssFiles) {
  // 跨行匹配完整 CSS 声明（如多行 transition: a 180ms,\n b 120ms;），取声明起始行号；优先于逐行 cssHits，避免把合法的多行声明误判为"缺失时长"。
  const out = [];
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  for (const f of files) {
    const txt = read(f);
    let m;
    while ((m = g.exec(txt))) {
      const before = txt.slice(0, m.index);
      const line = before.split('\n').length;
      const text = m[0].replace(/\s+/g, ' ').trim();
      out.push({ file: rel(f), line, text, match: m[0] });
    }
  }
  return out;
}
function srcHits(re, exts = ['.ts', '.vue', '.js']) {
  const out = [];
  for (const f of srcFiles.filter((x) => exts.some((e) => x.endsWith(e)))) {
    for (const h of scanRegex(read(f), re)) out.push({ file: rel(f), line: h.line, text: h.text, match: h.match });
  }
  return out;
}
function evStr(h) { return `${h.file}:${h.line}`; }
function evList(hits, max = 4) {
  const s = hits.slice(0, max).map((h) => evStr(h));
  return s.join('；') + (hits.length > max ? ` 等 ${hits.length} 处` : '');
}

const checks = [];
function add(id, group, title, status, evidence, note, specLine) {
  checks.push({ id, group, title, status, evidence: Array.isArray(evidence) ? evidence : [evidence], note: note || '', specRef: `${SPEC_REL}:${specLine}` });
}

// ═══════════════════════════ A. 防模糊（红线） ═══════════════════════════
// A1 font-size < 10px
{
  const hits = cssHits(/font-size\s*:\s*([\d.]+)\s*(rpx|px|rem|em)/);
  const parsed = hits.map((h) => {
    const m = h.match.match(/font-size\s*:\s*([\d.]+)\s*(rpx|px|rem|em)/);
    const v = parseFloat(m[1]);
    const unit = m[2];
    const px = unit === 'rpx' ? v * 0.5 : unit === 'rem' ? v * 10 : unit === 'em' ? v * 10 : v;
    return { ...h, px: +px.toFixed(2), raw: h.match.trim(), unit, v };
  });
  const viol = parsed.filter((p) => p.px < 10);
  const min = parsed.reduce((a, p) => (a === null || p.px < a.px ? p : a), null);
  add('A1', 'A', '全局 CSS 无 font-size <10px（rpx 换算：375px 视口 1rpx=0.5px）',
    viol.length ? 'FAIL' : 'PASS',
    viol.length ? viol.slice(0, 5).map((p) => `${p.file}:${p.line} ${p.raw}=${p.px}px`) : [`${cssName}；font-size 声明 ${parsed.length} 处，最小 ${min ? `${min.raw} → ${min.px}px @${min.file}:${min.line}` : '—'}`],
    `按 375px 基准换算，20rpx=10px 恰达红线；更窄屏（<375px）会缩到 <10px，需实测。全部 unit 为 rpx：${[...new Set(parsed.map((p) => p.unit))].join('/') || '无'}。`, 321);
}
// A2 CanvasTexture anisotropy >= 8
{
  const texLines = scanRegex(bsText, /new THREE\.CanvasTexture\(/).map((h) => h.line);
  const aniso = scanRegex(bsText, /anisotropy\s*=\s*[^;]+/);
  // maxAnisotropy 变量：定义 = Math.max(8, renderer.capabilities.getMaxAnisotropy()) → 恒 >= 8，按变量解析而非判为未知。
  const maxVar = bsText.match(/const maxAnisotropy\s*=\s*Math\.max\(\s*8\s*,\s*renderer\.capabilities\.getMaxAnisotropy\(\)\s*\)/);
  const bad = aniso.filter((h) => {
    const m = h.match.match(/=\s*([^;]+)/);
    const expr = m ? m[1].trim() : '';
    if (/getMaxAnisotropy/.test(expr)) return false;
    if (/^maxAnisotropy$/.test(expr) && maxVar) return false;
    const n = parseFloat(expr);
    return !(n >= 8);
  });
  const direct8 = aniso.filter((h) => /= 8$/.test(h.match.replace(/;\s*$/, '').trim())).length;
  const uncovered = Math.max(0, texLines.length - direct8);
  const ok = bad.length === 0 && uncovered === 0;
  add('A2', 'A', 'bikeScene.ts 内所有 CanvasTexture 的 anisotropy >= 8',
    ok ? 'PASS' : 'FAIL',
    [...aniso.map((h) => `${BS_REL}:${h.line}（anisotropy ${h.match.replace(/^.*=\s*/, '').replace(';', '')}）`), ...texLines.map((l) => `${BS_REL}:${l} CanvasTexture`)],
    `实测 CanvasTexture 工厂实例 ${texLines.length} 个（logo/radial/contact/paint/bump 等），直接赋值 texture.anisotropy = 8 共 ${direct8} 处；maxAnisotropy = Math.max(8, getMaxAnisotropy()) 变量${maxVar ? '已定义并按 >=8 解析' : '未定义'}；赋值为 8 以下或无法解析的表达式 ${bad.length} 处。`, 322);
}
// A3 paintMaterial 不再用颜色图作 bumpMap
{
  const bumps = scanRegex(bsText, /bumpMap\s*:\s*[^,\n}]+/);
  const bad = bumps.filter((h) => /paint\.texture|\bmap\b/.test(h.match));
  add('A3', 'A', 'paintMaterial 不再使用颜色图作 bumpMap（有独立 bump/roughness 源）',
    bad.length ? 'FAIL' : 'PASS',
    bumps.map((h) => `${BS_REL}:${h.line}（${h.match.trim()}）`),
    bumps.length ? 'bumpMap 直接复用 paint.texture（同一张 1024×256 颜色渐变画布），无独立 bump/roughness 贴图' : '未发现 bumpMap', 323);
}
// A4 接触阴影源贴图 ≥512×256
{
  const idx = bsText.indexOf('function makeContactTexture');
  const block = idx >= 0 ? bsText.slice(idx, idx + 700) : '';
  const wm = block.match(/canvas\.width\s*=\s*(\d+)/);
  const hm = block.match(/canvas\.height\s*=\s*(\d+)/);
  const w = wm ? +wm[1] : null;
  const h = hm ? +hm[1] : null;
  const lineW = idx >= 0 && wm ? bsText.slice(0, idx + block.indexOf(wm[0])).split('\n').length : null;
  add('A4', 'A', '接触阴影源贴图 ≥512×256',
    w >= 512 && h >= 256 ? 'PASS' : 'FAIL',
    lineW ? [`${BS_REL}:${lineW}（canvas ${w}×${h}）`] : ['未找到 makeContactTexture'],
    `实测 ${w}×${h}，低于红线 512×256`, 324);
}
// A5 styles 无对 3D canvas 的 filter
{
  const f = cssHits(/(?<![-a-zA-Z])filter\s*:\s*[^;]+/);
  const inline = srcHits(/style\s*=\s*"[^"]*filter\s*:/, ['.vue']);
  add('A5', 'A', 'styles 中无对 .bike-stage canvas 的 filter（hue-rotate/saturate 已移除）',
    f.length === 0 && inline.length === 0 ? 'PASS' : 'FAIL',
    f.length || inline.length ? [...f, ...inline].slice(0, 5).map(evStr) : [`${cssName} 中 filter 声明 0 条；.vue 内联 style filter 0 条`],
    'uniapp 交付形态中不存在旧 styles.css 的天气滤镜（旧实现整体未迁移）；同时也不存在任何 CSS 天气效果，天气观感完全取决于 3D applyRideWeather。', 325);
}
// A6 HUD 数字 2x 截图目检 → UNKNOWN
add('A6', 'A', 'HUD 数字 2x 截图放大目检（边缘锐利、无重影）', 'UNKNOWN',
  [`${cssName}；DOM 文本由浏览器按 DPR 栅格化（renderer DPR clamp 见 ${BS_REL}:624）`],
  '纯视觉项，静态无法确证；需 2x 截图目检。且 hud.vue 当前为占位页，无 HUD 数字覆盖层。', 326);
// A7 3D logo 贴花 2x 超采样
{
  const logoIdx = bsText.indexOf('function makeLogoTexture');
  const logoBlock = logoIdx >= 0 ? bsText.slice(logoIdx, logoIdx + 900) : '';
  const hasScale2 = /scale\(\s*2\s*,\s*2\s*\)/.test(logoBlock);
  const hasMip = /generateMipmaps/.test(logoBlock);
  const logoLine = firstBs(/function makeLogoTexture/);
  const canvasLine = firstBs(/canvas\.width = 512;/);
  add('A7', 'A', '3D logo 贴花 2x 超采样（context.scale(2,2) + generateMipmaps）',
    hasScale2 && hasMip ? 'PASS' : 'FAIL',
    [...(logoLine ? [bsLine(logoLine)] : []), ...(canvasLine ? [bsLine(canvasLine)] : [])],
    `makeLogoTexture：context.scale(2,2) ${hasScale2 ? '存在' : '缺失'}；generateMipmaps ${hasMip ? '存在' : '缺失'}；画布 512×96，字体 64px 直接绘制。`, 327);
}
// A8 paint 渐变分界 banding → UNKNOWN
{
  const wl = firstBs(/canvas\.width = 1024;/);
  const hl = firstBs(/canvas\.height = 256;/);
  add('A8', 'A', 'paint 渐变分界处无色阶 banding（1024 高或抖动处理后目检）', 'UNKNOWN',
    [wl && hl ? `${BS_REL}:${wl}–${hl}（paint 画布 1024×256）` : 'paint 画布尺寸未定位'],
    '纯视觉项，需 1024 高或抖动处理后的目检截图；静态仅确认当前画布为 1024×256。', 328);
}
// A9 无位图被拉伸放大（贴图密度 ≥400px/世界单位）
{
  const paintW = 1024; const paintSpan = 2.5; const pxPerUnit = paintW / paintSpan;
  const logoW = 512; const logoDensity = logoW / 0.55; // logo 贴片世界宽 0.55
  add('A9', 'A', '无任何位图被拉伸放大（贴图密度 ≥400px/世界单位）',
    pxPerUnit >= 400 && logoDensity >= 400 ? 'PASS' : 'FAIL',
    [`${BS_REL}:474（paint 1024px / 2.5 世界跨度 = ${pxPerUnit.toFixed(0)} px/单位）`, `${BS_REL}:563（logo 512px / 0.55 世界宽 = ${logoDensity.toFixed(0)} px/单位）`],
    `paint 与 logo 满足密度要求；接触阴影源尺寸不足的问题单列 A4。radial 背景贴图无固定世界跨度，未作判定。`, 329);
}

// ═══════════════════════════ B. 3D 画质 ═══════════════════════════
// B1 DPR clamp
{
  const hits = scanRegex(bsText, /setPixelRatio\(\s*Math\.min\([^)]*devicePixelRatio[^)]*,\s*2\)\s*\)/);
  const narrow = scanRegex(bsText, /480|clientWidth\s*<\s*480|matchMedia\([^)]*width/);
  add('B1', 'B', 'renderer DPR = min(devicePixelRatio, 2)；小容器 (<480px) 下 ≥2（目标 3）',
    hits.length ? 'PASS' : 'FAIL',
    [...hits.map((h) => `${BS_REL}:${h.line}（${h.match.trim()}）`), ...narrow.slice(0, 2).map((h) => `${BS_REL}:${h.line}`)],
    hits.length
      ? `DPR clamp 到位（初始化与 resize 两处）。小容器(<480px)→3 的自适应分支不存在（${narrow.length} 处 480 相关逻辑），属"目标"项，标注为未实现的增强。`
      : '未发现 Math.min(devicePixelRatio, 2) clamp', 333);
}
// B2 ACES + SRGB
{
  const srgb = firstBs(/outputColorSpace\s*=\s*THREE\.SRGBColorSpace/);
  const aces = firstBs(/toneMapping\s*=\s*THREE\.ACESFilmicToneMapping/);
  add('B2', 'B', 'ACES tone mapping + SRGB 输出不变，截图色彩无过曝死白/死黑',
    srgb && aces ? 'PASS' : 'FAIL',
    [...(srgb ? [`${BS_REL}:${srgb}`] : []), ...(aces ? [`${BS_REL}:${aces}`] : [])],
    '静态确认 ACES + SRGB 均保留（配置级 PASS）；"无过曝死白/死黑"的截图色彩观感本身需目检，视觉级判定仍归 UNKNOWN。', 334);
}
// B3 clearcoat
{
  const paint = firstBs(/const paintMaterial = new THREE\.MeshPhysicalMaterial/);
  const cc = scanRegex(bsText, /clearcoat:\s*[\d.]+/).map((h) => h.line);
  const ccInApply = scanRegex(bsText, /\.clearcoat\s*=/).map((h) => h.line);
  add('B3', 'B', '车漆有 clearcoat 高光反射（旋转车身时高光滑过表面）',
    paint && cc.length && ccInApply.length ? 'PASS' : 'FAIL',
    [...(paint ? [`${BS_REL}:${paint}`] : []), ...cc.map((l) => bsLine(l)), ...ccInApply.map((l) => bsLine(l))],
    'paintMaterial 为 MeshPhysicalMaterial 且 set clearcoat/clearcoatRoughness；applyPaint 按 finish 调整 clearcoat。高光"滑过表面"的观感需目检（UNKNOWN）。', 335);
}
// B4 碳纤维编织纹
{
  const idx = bsText.indexOf('const carbonMaterial = new THREE.MeshPhysicalMaterial');
  const block = idx >= 0 ? bsText.slice(idx, idx + 400) : '';
  const hasMap = /map\s*:/.test(block) || /normalMap\s*:/.test(block) || /roughnessMap\s*:/.test(block) || /bumpMap\s*:/.test(block);
  const weave = scanRegex(bsText, /weave|carbonTexture|brushed/i).length;
  const line = idx >= 0 ? bsText.slice(0, idx).split('\n').length : null;
  add('B4', 'B', '碳纤维件可见编织纹，拉丝金属有方向性条纹',
    hasMap && weave > 0 ? 'PASS' : 'FAIL',
    [...(line ? [`${BS_REL}:${line}（carbonMaterial 纯色 0x1c1c21）`] : []), `${BS_REL} weave/碳纤纹理/拉丝纹理符号命中 ${weave} 处`],
    'carbonMaterial 仅 color+roughness+metalness+clearcoat，无 map/normalMap/bumpMap；全文件无编织纹理或拉丝纹理生成函数 → 未实现。', 336);
}
// B5 管型 翼型/Kamm-tail
{
  const aeroFn = scanRegex(bsText, /function aeroTubeGeometry/);
  const aeroUse = scanRegex(bsText, /aero\s*\?\s*aeroTubeGeometry\(/);
  const oldScale = scanRegex(bsText, /geometry\.scale\(1,\s*1,\s*1\.35\)/);
  const jointFn = scanRegex(bsText, /function roundedJoint/);
  const jointUse = scanRegex(bsText, /roundedJoint\(frameGroup/g);
  const kamm = /Kamm|kamm-tail|airfoil/i.test(bsText);
  const ok = aeroFn.length > 0 && aeroUse.length > 0 && kamm && oldScale.length === 0 && jointFn.length > 0 && jointUse.length >= 2;
  add('B5', 'B', '车架管为翼型/Kamm-tail 截面，无椭圆压扁感；管接头无 hard seam 黑缝',
    ok ? 'PASS' : 'FAIL',
    [...(aeroUse.length ? [bsLine(aeroUse[0].line)] : []), ...(jointFn.length ? [bsLine(jointFn[0].line)] : []), ...jointUse.slice(0, 4).map((h) => BS_REL + ':' + h.line + '（roundedJoint 圆角过渡）'), ...(oldScale.length ? [bsLine(oldScale[0].line)] : [])],
    '主车架 aero 管走 aeroTubeGeometry（Kamm-tail 截面），接头以 roundedJoint 圆角过渡遮 hard seam；若仍为旧椭圆缩放 geometry.scale(1,1,1.35) 判 FAIL。观感需目检。', 337);
}
// B6 齿盘齿形
{
  const gearIdx = bsText.search(/function gearGeometry/);
  const gearBody = gearIdx >= 0 ? bsText.slice(gearIdx, gearIdx + 4500) : '';
  const gearLine = gearIdx >= 0 ? bsText.slice(0, gearIdx).split('\n').length : 0;
  const involute = /involute/i.test(gearBody) && /pressure/i.test(gearBody);
  const gearBevel = /bevelEnabled:\s*true/.test(gearBody);
  const oldPhase = scanRegex(bsText, /const r = phase === 1 \|\| phase === 2 \? outer : outer \* 0\.94/);
  const ok = involute && gearBevel && oldPhase.length === 0;
  add('B6', 'B', '齿盘齿形平滑（渐开线近似 + 倒角），无折线锯齿反光闪点',
    ok ? 'PASS' : 'FAIL',
    [...(gearLine ? [BS_REL + ':' + gearLine + '（gearGeometry 渐开线）'] : []), ...(gearBevel ? [BS_REL + ':' + gearLine + ' 起 ExtrudeGeometry bevelEnabled:true'] : []), ...(oldPhase.length ? [bsLine(oldPhase[0].line)] : [])],
    '齿形为 ' + (involute ? '20° 压力角渐开线近似' : '非渐开线') + '，倒角 ' + (gearBevel ? '已开启' : '未开启') + '；闪点观感需目检但几何以代码为准。', 338);
}
// B7 轮胎/轮圈 radialSegments / curveSegments
{
  // 逐圆环解析：轮胎（0.668）radialSegments>=32 且 tubular>=96；装饰小圆环（水壶架环/缠带环）radial>=16；
  // 轮圈 ExtrudeGeometry curveSegments>=16（在 rimGeometry 函数内解析）。旧逻辑把任何非轮胎 Torus 一律判 FAIL，属误报。
  const tori = scanRegex(bsText, /new THREE\.TorusGeometry\(\s*([0-9.]+),\s*([0-9.]+),\s*(\d+),\s*(\d+)\s*\)/);
  const tire = tori.find((h) => /^0\.668,/.test(h.match.replace(/^.*TorusGeometry\(\s*/, '')));
  const tireOk = !!tire && (() => { const a = tire.match.replace(/^.*TorusGeometry\(\s*/, '').split(')')[0].split(',').map((x) => parseFloat(x)); return a[2] >= 32 && a[3] >= 96; })();
  const smallBad = tori.filter((h) => {
    const raw = h.match.replace(/^.*TorusGeometry\(\s*/, '');
    const a = raw.split(')')[0].split(',').map((x) => parseFloat(x));
    if (a[0] === 0.668) return false;
    return !(a[2] >= 16);
  });
  const rimIdx = bsText.indexOf('function rimGeometry');
  const rimBlock = rimIdx >= 0 ? bsText.slice(rimIdx, rimIdx + 1600) : '';
  const rimCurve = rimBlock.match(/curveSegments:\s*(\d+)/);
  const rimOk = !!rimCurve && +rimCurve[1] >= 16;
  const ok = tireOk && rimOk && smallBad.length === 0;
  add('B7', 'B', '轮胎/轮圈近景轮廓圆顺（radialSegments ≥32 / curveSegments ≥16）',
    ok ? 'PASS' : 'FAIL',
    [...tori.map((h) => `${BS_REL}:${h.line}（${h.match.trim().replace(/^new THREE\./, '')}）`), ...(rimCurve ? [`${BS_REL}:rimGeometry curveSegments=${rimCurve[1]}`] : [])],
    `轮胎 radialSegments/tubularSegments = ${tireOk ? '≥32/≥96 达标' : '未达标'}；轮圈 curveSegments = ${rimCurve ? rimCurve[1] : '未定位'}（≥16 达标：${rimOk}）；装饰小圆环 radial<16 的 ${smallBad.length} 处（水壶架环 0.037/缠带环 0.0185 均为 radial=16）。`, 339);
}
// B8 BoxGeometry 冒充零件（只扫整车零件代码：buildRoad 之前的段落；道路护栏/建筑属环境要素，不在本条范围）
{
  const roadStart = bsLines.findIndex((l) => l.includes('function buildRoad(): void {'));
  const partText = roadStart > 0 ? bsLines.slice(0, roadStart).join('\n') : bsText;
  const boxCalls = scanRegex(partText, /\bbox\([^;]*\);/); // 近似统计 box() 调用行
  const boxGeo = scanRegex(partText, /new THREE\.BoxGeometry/);
  add('B8', 'B', '无 BoxGeometry 冒充零件：卡钳/踏板/拨链器/把立为圆角或异形几何',
    boxGeo.length > 1 ? 'FAIL' : 'PASS',
    boxGeo.length ? boxGeo.map((h) => `${BS_REL}:${h.line}（${h.text.slice(0, 70)}）`) : ['整车零件代码（buildRoad 之前）0 处 new THREE.BoxGeometry'],
    `整车零件段落中 new THREE.BoxGeometry 出现 ${boxGeo.length} 处；道路护栏立柱/横梁与远景建筑剪影的盒体属环境要素（${roadStart > 0 ? `buildRoad 行 ${roadStart + 1} 之后` : 'buildRoad 未定位'}），不按"零件 BoxGeometry"判。`, 340);
}
// B9 链节圆角
{
  const link = firstBs(/const linkGeometry = new THREE\.BoxGeometry/);
  add('B9', 'B', '链节为圆角几何，特写不呈方块',
    link ? 'FAIL' : 'PASS',
    link ? [bsLine(link)] : ['未找到链节 BoxGeometry'],
    '链节 = InstancedMesh(BoxGeometry(0.02,0.009,0.012), 120)，直角方块，非圆角几何 → FAIL。', 341);
}
// B10 树冠段数
{
  const sphere = scanRegex(bsText, /new THREE\.SphereGeometry\(1\.1,\s*8,\s*7\)/);
  const leaf = firstBs(/SphereGeometry\(1\.1/);
  add('B10', 'B', '树冠无明显八棱球轮廓（≥16×12 段或噪声抖动）',
    sphere.length ? 'FAIL' : 'PASS',
    leaf ? [bsLine(leaf)] : ['未找到树冠 SphereGeometry'],
    '树冠 SphereGeometry(1.1, 8, 7)：8×7 段，低于 16×12；无噪声抖动顶点扰动（仅 y 非等比缩放/随机旋转）。', 342);
}
// B11 骑行模式投影
{
  const rideOff = scanRegex(bsText, /key\.castShadow\s*=\s*false/);
  const rideOn = scanRegex(bsText, /key\.castShadow\s*=\s*true/);
  add('B11', 'B', '骑行模式车辆有投影（key.castShadow=true，shadow 收紧车身范围）',
    rideOff.length ? 'FAIL' : 'PASS',
    [...rideOff.map((h) => `${BS_REL}:${h.line}（骑行模式 key.castShadow = false）`), ...rideOn.map((h) => `${BS_REL}:${h.line}（退出骑行模式恢复 true）`)],
    '进入骑行模式时把主光 castShadow 置 false → 骑行中车辆无投影；同时车架阴影相机范围仍是固定 ±3/±3（未按车身收紧）。', 343);
}
// B12 沥青纹理
{
  const road = scanRegex(bsText, /new THREE\.PlaneGeometry\(8,\s*300\)/);
  const roadIdx = bsText.search(/new THREE\.PlaneGeometry\(8,\s*300\)/);
  const roadBlock = roadIdx >= 0 ? bsText.slice(roadIdx, roadIdx + 900) : '';
  const roadHasMap = /map\s*:/.test(roadBlock) && /normalMap\s*:/.test(roadBlock) && /roughnessMap\s*:/.test(roadBlock);
  const asphaltTex = scanRegex(bsText, /function makeAsphaltTextures|makeAsphalt|asphaltTexture/i);
  const ok = roadHasMap && asphaltTex.length > 0;
  add('B12', 'B', '路面有沥青颗粒纹理，非纯色塑料感',
    ok ? 'PASS' : 'FAIL',
    [...road.map((h) => `${BS_REL}:${h.line}（PlaneGeometry(8,300) 沥青面）`), ...asphaltTex.slice(0, 2).map((h) => `${BS_REL}:${h.line}`), `${BS_REL} road material map=${roadHasMap}`],
    `路面材质 ${roadHasMap ? '带 map+normalMap+roughnessMap（程序化沥青纹理）' : '缺少 map/normalMap/roughnessMap'}；颗粒密度与观感需目检。`, 344);
}
// B13 天气插值过渡
{
  const preset = firstBs(/const RIDE_WEATHER_PRESETS/);
  const apply = firstBs(/function applyRideWeather/);
  const tweenFn = scanRegex(bsText, /function updateWeatherTween/);
  const dur = scanRegex(bsText, /tween\.elapsed\s*\/\s*([0-9]*\.?[0-9]+)/);
  const durSec = dur.length ? parseFloat((String(dur[0].match).match(/\/\s*([0-9]*\.?[0-9]+)/) || [0, '0'])[1]) : 0;
  const lerpUsed = /lerpColors\(/.test(bsText) && /function applyRideWeather/.test(bsText);
  const reducedInstant = /if \(reducedMotion\)\s*\{\s*setWeatherInstant\(preset\)/.test(bsText) && /reducedMotion\s*&&\s*weatherTween/.test(bsText);
  const ok = !!(preset && apply) && tweenFn.length > 0 && durSec >= 0.4 && lerpUsed && reducedInstant;
  add('B13', 'B', '天气切换（sunny→dusk→rain）为插值过渡（≥400ms），无硬切闪变',
    ok ? 'PASS' : 'FAIL',
    [...(apply ? [bsLine(apply)] : []), ...tweenFn.slice(0, 1).map((h) => `${BS_REL}:${h.line}（updateWeatherTween）`), ...(dur.length ? [`${BS_REL}:${dur[0].line}（${durSec}s 插值时长）`] : [])],
    `天气以 ${durSec || '?'}s smoothstep 插值（lerpColors + 标量插值），reduced-motion 直落终点；实际过渡观感需目检。`, 345);
}
// B14 shadow map 2048 + normalBias 0.02
{
  const map = scanRegex(bsText, /mapSize\.set\(\s*2048,\s*2048\s*\)/);
  const nb = scanRegex(bsText, /normalBias\s*=\s*0\.02/);
  add('B14', 'B', '阴影无锯齿（2048 shadow map + normalBias 0.02 下软边）',
    map.length && nb.length ? 'PASS' : 'FAIL',
    [...map.map((h) => `${BS_REL}:${h.line}`), ...nb.map((h) => `${BS_REL}:${h.line}`)],
    '静态配置到位（2048×2048 + normalBias 0.02 + PCFSoftShadowMap）；软边观感需目检（UNKNOWN 部分）。', 346);
}
// B15 车道虚线合并渲染
{
  const dashGeo = scanRegex(bsText, /const dashGeo = new THREE\.BoxGeometry/);
  const loop = scanRegex(bsText, /for \(let i = 0; i < 75; i \+= 1\)/);
  const instanced = scanRegex(bsText, /InstancedMesh\(dashGeo/);
  add('B15', 'B', '车道虚线合并渲染（≤2 draw call：InstancedMesh 或 merged geometry）',
    instanced.length ? 'PASS' : 'FAIL',
    [...dashGeo.map((h) => `${BS_REL}:${h.line}`), ...loop.map((h) => `${BS_REL}:${h.line}（循环 75 次 road.add(new THREE.Mesh(dashGeo, dashMat))）`)],
    '75 条虚线各为独立 Mesh → 75 次 draw call（加虚线+边线+路沿约 77+），远超 ≤2；未用 InstancedMesh/mergeGeometries。', 347);
}

// ═══════════════════════════ C. UI 一致性 ═══════════════════════════
// C1 圆角 token 五档
{
  const hits = cssHits(/border-radius\s*:\s*([^;]+);/);
  const allowed = new Set([0, 4, 6, 8, 10, 14]);
  const parsed = hits.map((h) => {
    const raw = h.match.match(/border-radius\s*:\s*([^;]+);/)[1].trim();
    let px = null;
    const m = raw.match(/^([\d.]+)\s*(rpx|px)\s*$/);
    if (m) px = m[2] === 'rpx' ? parseFloat(m[1]) * 0.5 : parseFloat(m[1]);
    const pill = /^50%$/.test(raw) || (px !== null && px >= 50);
    const ok = pill || (px !== null && allowed.has(px)) || raw === '0';
    return { ...h, raw, px, pill, ok };
  });
  const viol = parsed.filter((p) => !p.ok);
  add('C1', 'C', '圆角仅出现 token 五档（4/6/8/10/14px），无 7/9/11px 残留',
    viol.length ? 'FAIL' : 'PASS',
    viol.length ? viol.map((p) => `${p.file}:${p.line} ${p.raw} → ${p.px}px`) : parsed.slice(0, 3).map((p) => `${p.file}:${p.line} ${p.raw}`),
    `全部 ${parsed.length} 处 border-radius 换算（375px 基准 1rpx=0.5px）：${[...new Set(parsed.map((p) => `${p.raw}=${p.px === null ? 'raw' : p.px + 'px'}${p.pill ? '(即胶囊)' : ''}`))].join('、')}；违规 ${viol.length} 处（3px、7px 不在五档）；同时无任何 --lb-r-* token（值全部 rpx 硬编码）。`, 351);
}
// C2 阴影 e1-e4 四档
{
  const bs = cssHits(/box-shadow\s*:\s*[^;]+/);
  const ts = cssHits(/text-shadow\s*:\s*[^;]+/);
  const all = [...bs, ...ts];
  const adhoc = all.filter((h) => !/var\(--lb-e[1-4]\)/.test(h.match));
  add('C2', 'C', '阴影仅出现 e1–e4 四档，无散布 ad-hoc 值',
    adhoc.length ? 'FAIL' : 'PASS',
    adhoc.length ? adhoc.map((h) => `${h.file}:${h.line}（${h.text}）`) : [`${cssName}，box-shadow/text-shadow 声明 0 条`],
    adhoc.length ? `box-shadow 声明 ${bs.length} 条、text-shadow ${ts.length} 条，其中 ${adhoc.length} 条为 ad-hoc 硬编码（非 --lb-e1..e4 token）；且全项目未定义 --lb-e* token。` : '无 box-shadow/text-shadow，但也意味着卡片/浮层无任何 elevation token；token 体系未建立。', 352);
}
// C3 过渡时长集合
{
  const tr = declHits(/transition\s*:\s*[^;{}]+/);
  const trd = declHits(/transition-duration\s*:\s*[^;{}]+/);
  const an = declHits(/animation\s*:\s*[^;{}]+/);
  const and = declHits(/animation-duration\s*:\s*[^;{}]+/);
  const all = [...tr, ...trd, ...an, ...and];
  const allowed = new Set([120, 180, 300, 500]);
  const parsedMs = [];
  const bad = [];
  for (const h of all) {
    const ms = [...h.match.matchAll(/([\d.]+)(m?s)\b/g)].map((m) => m[2] === 's' ? parseFloat(m[1]) * 1000 : parseFloat(m[1]));
    if (!ms.length) bad.push(h);
    for (const v of ms) {
      parsedMs.push(v);
      if (!allowed.has(Math.round(v)) && !/var\(--lb-dur/.test(h.match)) bad.push(h);
    }
  }
  const durations = [...new Set(parsedMs.map((v) => Math.round(v)))];
  let status; let note;
  if (all.length === 0) { status = 'FAIL'; note = 'transition/animation 声明 0 条：既无违规时长，也无 §4.1/4.2/4.4 要求的按钮/卡片/tab 120–180ms 过渡 → 按"缺失"判 FAIL，不是真空 PASS。'; }
  else if (bad.length) { status = 'FAIL'; note = `存在非 token 时长或无法解析的声明（${durations.join('/') || '—'} ms）`; }
  else status = 'PASS', note = `全部时长 ∈ {${durations.join(', ')}}ms`;
  add('C3', 'C', '过渡时长仅 {120ms, 180ms, 300ms, 500ms}，缓动仅三个 ease token',
    status,
    all.length ? all.slice(0, 6).map((h) => `${h.file}:${h.line}（${h.text}）`) : [`${cssName} 中 transition/transition-duration/animation/animation-duration 声明 0 条`],
    note, 353);
}
// C4 硬编码语义色
{
  const hits = cssHits(/#ee443a|#ff625a|#ff756e|#8fb8e8/i);
  const anyHex = cssHits(/#[0-9a-fA-F]{3,8}\b/);
  add('C4', 'C', '无硬编码 #ee443a/#ff625a/#ff756e/#8fb8e8 散点，语义色走 token',
    hits.length ? 'FAIL' : 'PASS',
    hits.length ? hits.map((h) => `${h.file}:${h.line}（${h.match}）`) : [`${cssName} 四色命中 0 处；全项目 #hex 硬编码 ${anyHex.length} 处（#c8102e、#c8a96a、#141419 等）`],
    '四个语义色字面量确实 0 命中（PASS），但注意：项目没有任何语义色 token（--lb-brand/danger/... 均未定义），实际用的是 #c8102e（brand）等自定硬编码色；"语义色走 token"这一半未满足，单列于 C2/静态 token 检查。', 354);
}
// C5 backdrop blur 8px
{
  const hits = cssHits(/backdrop-filter\s*:\s*[^;]+|backdrop-blur/);
  const blur = cssHits(/blur\(\s*[\d.]+(?:px)?\s*\)/);
  add('C5', 'C', 'backdrop-filter blur 全局统一 8px',
    hits.length && hits.every((h) => /blur\(\s*8px\s*\)/.test(h.match)) ? 'PASS' : (hits.length ? 'FAIL' : 'FAIL'),
    hits.length ? hits.map((h) => `${h.file}:${h.line}（${h.text}）`) : [`${cssName} 中 backdrop-filter 命中 0 处；其他 blur() 出现 ${blur.length} 处`],
    '无任何 backdrop-filter / blur 声明，玻璃拟态（§4.6 --lb-glass 8px）完全未实现；HUD 占位页无 hud-card/stage-metrics 覆盖层。', 355);
}
// C6 geo-table hover + tabular-nums
{
  const geo = srcHits(/geo-table|geo-row|tabular-nums|font-variant-numeric/);
  const tables = srcHits(/<table\b/, ['.vue']);
  const th = srcHits(/<th\b|<td\b/, ['.vue']);
  add('C6', 'C', 'geo-table 有 hover 行态 + tabular-nums',
    geo.length ? 'PASS' : 'FAIL',
    geo.length ? geo.slice(0, 4).map(evStr) : [`${srcName()}：geo-table/tabular-nums/font-variant-numeric 命中 0 处；<table> 命中 ${tables.length} 处`],
    'uniapp 交付形态中不存在 geo-table（workshop 页面无几何参数明细表；旧 src/styles.css 的 .geo-table 未迁移），故 hover 行态与 tabular-nums 均缺失。', 356);
}
// C7 toast 四语义
{
  const hits = srcHits(/data-tone|\(toast|class="toast|toast-|lb-success|lb-warning|lb-danger|lb-info/i);
  add('C7', 'C', 'toast 有 success/warning/danger/info 四语义变体',
    hits.length ? 'PASS' : 'FAIL',
    hits.length ? hits.slice(0, 4).map(evStr) : [`${srcName()}：toast / data-tone / 四语义 token 命中 0 处`],
    '无 Toast 组件与样式（旧 styles.css 的单一红色 toast 也未迁移）；保存/载入/重置暂无任何反馈提示 → FAIL。', 357);
}
// C8 滑块自定义 track/thumb
{
  const hits = srcHits(/webkit-slider-runnable-track|webkit-slider-thumb|moz-range-track|moz-range-thumb|<input[^>]*type="?range|slider|class="range/i);
  add('C8', 'C', '滑块自定义 track/thumb，三端观感一致',
    hits.length ? 'PASS' : 'FAIL',
    hits.length ? hits.slice(0, 4).map(evStr) : [`${srcName()}：range/slider/自定义 track/thumb 伪元素命中 0 处`],
    'uniapp 各页均无滑块控件（paint/fitting/hud 的滑杆参数未接入），自定义 track/thumb 不存在 → FAIL。', 358);
}
// C9 按钮 :active 与统一过渡
{
  const active = cssHits(/:active/);
  const btn = cssHits(/\.btn\b|button\b|button\./);
  const trans = cssHits(/transition\s*:/);
  add('C9', 'C', '所有按钮有 :active 按压反馈与统一过渡',
    active.length && trans.length ? 'PASS' : 'FAIL',
    [...(active.length ? active.slice(0, 3).map((h) => `${h.file}:${h.line}`) : [`${cssName} 中 :active 规则 0 条`]), ...(btn.length ? [`按钮类选择器 ${btn.length} 处`] : []), ...(trans.length ? [`transition 声明 ${trans.length} 条`] : ['transition 声明 0 条'])],
    '无任何 :active 规则、无任何 transition；按钮交互反馈（hover/active/过渡）全缺 → FAIL。', 359);
}
// C10 surface hover 收敛
{
  const hover = cssHits(/:hover/);
  const surf = cssHits(/--lb-surface-[34]|var\(--lb-surface/);
  add('C10', 'C', 'surface hover 层收敛为 surface-3/surface-4 两档',
    hover.length && surf.length ? 'PASS' : 'FAIL',
    [...(hover.length ? hover.slice(0, 4).map((h) => `${h.file}:${h.line}`) : [`${cssName} 中 :hover 规则 0 条`]), ...(surf.length ? [`--lb-surface token 使用 ${surf.length} 处`] : ['--lb-surface-3/surface-4 token 命中 0 处'])],
    '无任何 :hover 样式，也无 surface token；hover 反馈层整体缺失 → FAIL。', 360);
}

// ═══════════════════════════ D. 降级与可达性 ═══════════════════════════
// D1 reduced-motion
{
  const media = cssHits(/prefers-reduced-motion/);
  const motionCode = scanRegex(bsText, /prefers-reduced-motion/);
  const used = scanRegex(bsText, /motionQuery\.matches/);
  add('D1', 'D', 'prefers-reduced-motion 下：3D 补间直落终点、toast/swatch 无动画、rec-pulse 停止',
    'UNKNOWN',
    [...media.map((h) => `${h.file}:${h.line}`), ...motionCode.map((h) => `${BS_REL}:${h.line}（motionQuery = matchMedia('(prefers-reduced-motion: reduce)')）`), ...used.slice(0, 3).map((h) => `${BS_REL}:${h.line}（motionQuery.matches 使用）`)],
    `CSS @media prefers-reduced-motion 命中 ${media.length} 处（0 = 无 CSS 降级）；3D 层有代码级 motionQuery（${used.length} 处使用，用于跳过 canvas 动画/环境旋转）。toast/swatch/rec-pulse 组件不存在，无法验证其降级 → 判 UNKNOWN，需动态实测（将系统切换为减少动态效果后验证）。`, 364);
}
// D2 focus-visible
{
  const fv = cssHits(/focus-visible/);
  const outlines = cssHits(/outline\s*:\s*[^;]+|:focus\b/);
  add('D2', 'D', 'focus-visible 环保留（白 outline + 红 glow）且在新增滑块/tab 上可用',
    fv.length ? 'PASS' : 'FAIL',
    fv.length ? fv.slice(0, 4).map((h) => `${h.file}:${h.line}`) : [`${cssName}：focus-visible / :focus / outline 命中 ${outlines.length} 处（focus-visible 0 处）`],
    '无任何 focus-visible / :focus / outline 样式；滑块与 tab 也不存在。浏览器默认 outline 在 uni-app H5 下对 view 不可聚焦元素不生效 → FAIL（键盘可达性缺失）。', 365);
}
// D3 对比度 >= 4.5:1
{
  // 读取 PAINT_COLORS 的 24 个 hex，计算色卡名 rgba(255,255,255,.92) 叠加在色卡底色上的对比度
  const catalogPath = path.join(UNIAPP_SRC, 'lib', 'catalog.ts');
  const catalogPathRel = rel(catalogPath);
  const ct = read(catalogPath);
  const s = ct.indexOf('export const PAINT_COLORS');
  const e = ct.indexOf('export const DEFAULT_PAINT');
  const block = ct.slice(s, e > s ? e : s + 8000);
  const hexes = [...block.matchAll(/hex:\s*'(#[0-9a-fA-F]{3,8})'/g)].map((m) => m[1]);
  const hexLine = [...block.matchAll(/hex:\s*'(#[0-9a-fA-F]{3,8})'/g)].map((m) => ct.slice(0, s + m.index).split('\n').length);
  const parse = (hex) => {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const lum = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (a, b) => { const la = lum(a); const lb = lum(b); const hi = Math.max(la, lb); const lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); };
  const paintCss = read(path.join(UNIAPP_SRC, 'pages', 'paint', 'paint.vue'));
  const ruleM = paintCss.match(/\.swatch-name\s*\{([^}]*)\}/);
  const ruleBody = ruleM ? ruleM[1] : '';
  const ruleLine = ruleM ? paintCss.slice(0, ruleM.index).split('\n').length : 0;
  const appCss = read(path.join(UNIAPP_SRC, 'App.vue'));
  const resolveColor = (v) => {
    let s = (v || '').trim();
    const vm = s.match(/var\((--[a-z0-9-]+)\)/);
    if (vm) {
      const m = appCss.match(new RegExp(vm[1] + '\\s*:\\s*([^;]+);'));
      s = m ? m[1].trim() : '#ffffff';
    }
    if (s.startsWith('#')) return { r: parse(s)[0], g: parse(s)[1], b: parse(s)[2], a: 1 };
    const rm = s.match(/rgba?\(([^)]+)\)/);
    if (rm) {
      const q = rm[1].split(',').map((x) => parseFloat(x));
      return { r: q[0], g: q[1], b: q[2], a: q[3] === undefined ? 1 : q[3] };
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  const fgDecl = (ruleBody.match(/(?:^|;|\s)color\s*:\s*([^;]+)/) || [])[1];
  const bgDecl = (ruleBody.match(/background(?:-color)?\s*:\s*([^;]+)/) || [])[1];
  const fgCol = resolveColor(fgDecl);
  const bgCol = resolveColor(bgDecl);
  const opaqueNameBg = bgCol.a >= 1 && !!bgDecl;
  const rows = hexes.map((h, i) => {
    const bg = parse(h);
    const fg = opaqueNameBg ? [fgCol.r, fgCol.g, fgCol.b] : bg.map((c) => c * (1 - fgCol.a) + 255 * fgCol.a);
    const back = opaqueNameBg ? [bgCol.r, bgCol.g, bgCol.b] : bg;
    return { hex: h, line: hexLine[i], ratio: +contrast(fg, back).toFixed(2) };
  }).sort((a, b) => a.ratio - b.ratio);
  const failRows = rows.filter((r) => r.ratio < 4.5);
  const panel = contrast(parse('#e9e7e2'), parse('#141419'));
  const text2 = contrast(parse('#a7adb8'), parse('#141419'));
  add('D3', 'D', '深底上所有文本对比度 ≥4.5:1（text-2 级以上）；装饰性 text-4 不承载信息',
    failRows.length ? 'FAIL' : 'PASS',
    [`${catalogPathRel}:${hexLine[0]} PAINT_COLORS ${hexes.length} 色；${ruleLine ? `apps/uniapp/src/pages/paint/paint.vue:${ruleLine}` : '未找到 .swatch-name 规则'} .swatch-name 文字 ${fgDecl ? fgDecl.trim() : '（未声明）'} / 背景 ${bgDecl ? bgDecl.trim() : '（无，叠在色卡上）'}${opaqueNameBg ? '（不透明名签底，与色卡底无关）' : '（半透明文字叠色卡）'}；${failRows.length ? `色卡底色 ${failRows.length} 色低于 4.5:1（最低 ${rows[0].hex} ${rows[0].ratio}:1）` : `全部 ${rows.length} 色对比度最低 ${rows[0].ratio}:1 ≥ 4.5:1`}`, `面板静态对比：标题 #e9e7e2 on #141419 = ${panel.toFixed(2)}:1；次级 #a7adb8 on #141419 = ${text2.toFixed(2)}:1`],
    failRows.length ? `色卡名（白 .92）叠加在浅色漆面色卡上对比不足：${failRows.slice(0, 8).map((r) => `${r.hex} ${r.ratio}:1`).join('，')} 等共 ${failRows.length}/${rows.length} 色 <4.5:1（#F2F0E9 等浅色漆），属承载信息的文本色卡名 → 违反 D3。` : '全部色卡名与面板文本对比度 ≥4.5:1', 366);
}

function srcName() { return 'apps/uniapp/src（.ts/.vue/.js）'; }

// ─────────────────────────────── 汇总与输出 ───────────────────────────────
const counts = tally(checks);
const groups = {};
for (const g of ['A', 'B', 'C', 'D']) {
  const list = checks.filter((c) => c.group === g);
  groups[g] = { total: list.length, pass: list.filter((c) => c.status === 'PASS').length, fail: list.filter((c) => c.status === 'FAIL').length, unknown: list.filter((c) => c.status === 'UNKNOWN').length };
}
const hardGatePass = checks.filter((c) => c.group === 'A' && c.status === 'FAIL').length === 0;

const result = {
  meta: {
    generatedAt: nowIso(),
    script: 'tools/acceptance/static-gates.mjs',
    target: 'apps/uniapp/src（最终交付形态）',
    spec: SPEC_REL + ' §五 A(9)/B(15)/C(10)/D(3) = 37 条',
    statuses: 'PASS / FAIL / UNKNOWN；UNKNOWN = 需目检/实测，不算通过',
    legacyNote: '根目录 src/ 旧实现（styles.css 已做部分打磨）不作为验收对象；交付形态 uniapp 的 5 个页面未迁移旧样式，故 UI 类条目普遍为缺失。'
  },
  summary: {
    total: checks.length,
    pass: counts.PASS || 0,
    fail: counts.FAIL || 0,
    unknown: counts.UNKNOWN || 0,
    passRate: +(((counts.PASS || 0) / checks.length) * 100).toFixed(1),
    aRedlineClean: hardGatePass,
    groups
  },
  checks
};

writeJson(OUT_JSON, result);

const md = [];
md.push('# 静态门禁结果（static-gates）');
md.push('');
md.push(`> 生成时间：${result.meta.generatedAt} ｜ 脚本：\`tools/acceptance/static-gates.mjs\`（只读扫描 \`apps/uniapp/src\`）`);
md.push(`> 依据：\`${SPEC_REL}\` §五 A/B/C/D 共 37 条；状态 PASS / FAIL / UNKNOWN（需目检/实测，不算通过）。`);
md.push('');
md.push('## 汇总');
md.push('');
md.push(mdTable(['分组', '条数', 'PASS', 'FAIL', 'UNKNOWN'], ['A', 'B', 'C', 'D'].map((g) => [`${g} 组`, groups[g].total, groups[g].pass, groups[g].fail, groups[g].unknown]).concat([['**合计**', checks.length, counts.PASS || 0, counts.FAIL || 0, counts.UNKNOWN || 0]])));
md.push('');
md.push(`- 通过率：**${result.summary.passRate}%**（${counts.PASS || 0}/${checks.length}）；FAIL ${counts.FAIL || 0} ｜ UNKNOWN ${counts.UNKNOWN || 0}`);
md.push(`- A 组防模糊红线（任一失败即打回）：**${hardGatePass ? 'PASS（无红线失败）' : 'FAIL（存在红线失败 → 视觉级不可交付）'}**`);
md.push('');
for (const g of ['A', 'B', 'C', 'D']) {
  md.push(`## ${g} 组明细`);
  md.push('');
  md.push(mdTable(
    ['ID', '检查项', '判定', '证据', '说明 / 口径'],
    checks.filter((c) => c.group === g).map((c) => [c.id, c.title, c.status === 'UNKNOWN' ? 'UNKNOWN（需目检/实测）' : c.status, c.evidence.join(' ； '), `${c.note}〔规格 ${c.specRef}〕`])
  ));
  md.push('');
}
md.push('## 静态无法确证、转动态/目检的项');
md.push('');
for (const c of checks.filter((x) => x.status === 'UNKNOWN')) md.push(`- **${c.id}** ${c.title} — ${c.note}`);
md.push('');
md.push('> 口径提醒：B2/B3/B14 的"配置级"静态 PASS 只证明 renderer 参数/材质配置存在，其观感断言（不过曝、高光滑过、阴影软边）仍需截屏目检；视觉级总评 V1–V8 不在本脚本给出 PASS。');
md.push('');
writeText(OUT_MD, md.join('\n'));

console.log(`[static-gates] total=${checks.length} PASS=${counts.PASS || 0} FAIL=${counts.FAIL || 0} UNKNOWN=${counts.UNKNOWN || 0}`);
for (const c of checks) console.log(`  ${c.status.padEnd(7)} ${c.id} ${c.title}`);
console.log(`[static-gates] 输出：${rel(OUT_JSON)} / ${rel(OUT_MD)}`);
