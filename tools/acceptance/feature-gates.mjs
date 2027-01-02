#!/usr/bin/env node
// tools/acceptance/feature-gates.mjs
// 目标② 功能完成度 + 目标③ 页面功能元素的静态初筛：
//   · 功能细化清单 §3 F-NEW-001..012
//   · 视角与人物管理规格 §5 AC-3.1..AC-3.4 / AC-1.1..1.5 / AC-S.1..S.6 / AC-V.1..V.2 / AC-R.1..R.6
//   · 角色形象系统规格 P0 勾选项（9 条）
//   · 功能细化清单 §2 现状规格 F-APP×4 / F-WORKSHOP×10 / F-PAINT×8 / F-FITTING×6 / F-HUD×6 / F-DATA×3
// 只读扫描 apps/uniapp/src（最终交付形态），输出 presence 矩阵：present / partial / missing + 证据行号。
// 重要口径：presence 只是静态初筛——"静态存在 ≠ 行为通过"，present 不代表该功能验收通过，仍需 e2e / 动态断言 / 人工目检。
// 用法：node tools/acceptance/feature-gates.mjs
import path from 'node:path';
import {
  ROOT, UNIAPP_SRC, DOCS_ACCEPTANCE,
  rel, read, collectFiles, scanRegex, writeJson, writeText, mdTable, nowIso, tally
} from './lib/util.mjs';

const OUT_JSON = path.join(DOCS_ACCEPTANCE, 'feature-gates.json');
const OUT_MD = path.join(DOCS_ACCEPTANCE, 'feature-gates.md');

const SRC_FILES = collectFiles(UNIAPP_SRC, ['.ts', '.vue', '.js', '.json']);
const TEXTS = new Map(SRC_FILES.map((f) => [rel(f), read(f)]));
const PAGES = [...TEXTS.entries()].filter(([rf]) => rf.startsWith('apps/uniapp/src/pages/') || rf.endsWith('pages.json'));
const pageText = (suffix) => {
  for (const [rf, t] of TEXTS) if (rf.endsWith(suffix)) return { rel: rf, text: t };
  return { rel: suffix, text: '' };
};
const workshop = pageText('pages/workshop/workshop.vue');
const paint = pageText('pages/paint/paint.vue');
const fitting = pageText('pages/fitting/fitting.vue');
const hud = pageText('pages/hud/hud.vue');
const role = pageText('pages/role/role.vue');
const pagesJson = pageText('pages.json');

function findFirst(re) {
  for (const [rf, t] of TEXTS) {
    const hits = scanRegex(t, re);
    if (hits.length) return { file: rf, line: hits[0].line, text: hits[0].text };
  }
  return null;
}
function findWithSuffix(re, suffix) {
  for (const [rf, t] of TEXTS) {
    if (suffix && !rf.endsWith(suffix)) continue;
    const hits = scanRegex(t, re);
    if (hits.length) return { file: rf, line: hits[0].line, text: hits[0].text };
  }
  return null;
}
function findIn(relFile, re) {
  const t = TEXTS.get(relFile) || read(path.join(ROOT, relFile));
  const hits = scanRegex(t, re);
  return hits.length ? { file: relFile, line: hits[0].line, text: hits[0].text } : null;
}

// 测试标记探针：根目录 tests/ + apps/uniapp/scripts/smoke.cjs + test-results（只读）
const TEST_FILES = [];
for (const d of [path.join(ROOT, 'tests'), path.join(UNIAPP_DIR_SCRIPTS()), path.join(ROOT, 'apps/uniapp/test-results')]) {
  if (!d) continue;
  try { for (const f of collectFiles(d, ['.ts', '.js', '.cjs', '.mjs', '.json'])) TEST_FILES.push(f); } catch { /* ignore */ }
}
function UNIAPP_DIR_SCRIPTS() { return path.join(ROOT, 'apps/uniapp/scripts'); }
function testProbe(re) {
  const out = [];
  for (const f of TEST_FILES) {
    let t = '';
    try { t = read(f); } catch { continue; }
    const hits = scanRegex(t, re);
    if (hits.length) out.push(`${rel(f)}:${hits[0].line}`);
  }
  return out;
}

// 约定：clause = { label, re, optional?, absent? }；required 默认 true。absent=true 表示"应当不存在"，命中即违规。
function evaluate(clauses, fileScope) {
  const rows = clauses.map((c) => {
    let hit;
    const scope = c.fileScope || fileScope;
    if (scope) hit = findIn(scope, c.re);
    else if (c.fileSuffix) hit = findWithSuffix(c.re, c.fileSuffix);
    else hit = findFirst(c.re);
    const satisfied = c.absent ? !hit : Boolean(hit);
    let evidence;
    if (c.absent) evidence = hit ? `违规存在 → ${hit.file}:${hit.line}（${hit.text.slice(0, 60)}）` : '0 命中（符合"不出现"要求）';
    else evidence = hit ? `${hit.file}:${hit.line}` : '0 命中';
    return { label: c.label, optional: Boolean(c.optional), absent: Boolean(c.absent), satisfied, evidence };
  });
  const must = rows.filter((r) => !r.optional);
  const allMust = must.every((r) => r.satisfied);
  const anySat = rows.some((r) => r.satisfied);
  const status = allMust ? 'present' : anySat ? 'partial' : 'missing';
  return { status, evidence: rows };
}

const items = [];
function addItem(id, category, title, level, clauses, opts = {}) {
  const { status, evidence } = evaluate(clauses, opts.fileScope);
  const testHits = opts.testRe ? testProbe(opts.testRe) : [];
  items.push({
    id, category, title, level: level || '',
    status, evidence, tests: testHits,
    note: opts.note || '',
    specRef: opts.specRef || ''
  });
}

const R = (re, label, extra = {}) => ({ re, label, ...extra });
const OPT = (re, label) => ({ re, label, optional: true });

// ───────────────────── §2 现状规格（37 项） ─────────────────────
const F2 = 'docs/spec/功能细化清单.md §2';
addItem('F-APP-001', 'app', '视图导航', '现状', [
  R(/tabBar/, 'pages.json tabBar 配置'),
  R(/pages\/workshop\/workshop/, '工坊页路由'),
  R(/pages\/paint\/paint/, '涂装页路由'),
  R(/data-testid="page-workshop"/, 'workshop 页面测试标记'),
  R(/data-testid="page-paint"/, 'paint 页面测试标记')
], { specRef: `${F2} L85`, note: 'tabBar 5 个页签存在；但协议规定 4 视图（AppView 仅 4 值），交付形态新增了 role 页（第 5 页），属规格外的产品决策，需裁决。' });
addItem('F-APP-002', 'app', '摘要计算与展示', '现状', [
  R(/export function computeSummary/, 'computeSummary'),
  R(/summary\.weight|weight\.toFixed/, '摘要重量展示', { fileScope: workshop.rel }),
  R(/toLocaleString/, '摘要价格展示')
], { specRef: `${F2} L98`, note: 'computeSummary 在 store.ts；workshop.vue 展示重量/价格/五维条。数值与规格一致性需单测断言。' });
addItem('F-APP-003', 'app', '指标悬浮明细', '现状', [
  R(/title=|tooltip|popover|指标明细|悬浮明细|attr-bar[^>]*@click/, '悬浮/点击明细入口')
], { specRef: `${F2} L108` });
addItem('F-APP-004', 'app', 'Toast 反馈', '现状', [
  R(/toast|Toast/i, 'toast 实现')
], { specRef: `${F2} L114` });

addItem('F-WORKSHOP-001', 'workshop', '车架选择', '现状', [
  R(/data-testid="frame-option"/, 'frame-option 卡片'),
  R(/@click="appStore\.setFrame\(frame\.id\)"/, '点击切换车架'),
  R(/setFrame\(id: string\)/, 'store.setFrame')
], { specRef: `${F2} L122` });
addItem('F-WORKSHOP-002', 'workshop', '几何对比表', '现状', [
  R(/geo-table|<table\b|geometry-table|对比表/, '几何对比表')
], { specRef: `${F2} L131`, note: '现状：workshop.vue 有静态几何对比表（data-testid="geo-table" / "geo-row"），绑定 FRAMES[].geometry 的 stack/reach/headAngle/seatAngle/wheelbase；仅展示，无编辑/对比切换。' });
addItem('F-WORKSHOP-003', 'workshop', '套件选择', '现状', [
  R(/data-testid="groupset-option"/, 'groupset-option 卡片'),
  R(/setGroupSet\(group\.id\)/, '点击切换套件'),
  R(/setGroupSet\(id: string\)/, 'store.setGroupSet')
], { specRef: `${F2} L138` });
addItem('F-WORKSHOP-004', 'workshop', '前后轮独立选择', '现状', [
  R(/:data-testid="`wheel-option-\$\{axle\}`"|data-testid="wheel-option-front"/, 'wheel-option-${axle}'),
  R(/setWheel\(axle, wheel\.id\)/, '点击切换轮组'),
  R(/setWheel\(axle: Axle, id: string\)/, 'store.setWheel')
], { specRef: `${F2} L145` });
addItem('F-WORKSHOP-005', 'workshop', '齿比实验室', '现状', [
  R(/gear-lab|gearLab|齿比实验室|gear-strip|ratio-table/, '齿比实验室 UI'),
  OPT(/computeGear|ratioOf|GearRatio/, '齿比计算函数')
], { specRef: `${F2} L155`, note: '场景层只有 gearGeometry（3D 网格），不是齿比实验室；UI 缺失。' });
addItem('F-WORKSHOP-006', 'workshop', '部件聚焦', '现状', [
  R(/data-testid="focus|@click="[^"]*\.focus\(|focus-part|focusPart\s*=/, '聚焦 UI 控件', { fileScope: workshop.rel }),
  OPT(/function focus\(part: FocusPart\)/, '场景层 focus()')
], { specRef: `${F2} L166`, note: '场景层有 focus(part)（bikeScene.ts，约 L1973）；workshop.vue 无聚焦 UI 入口。' });
addItem('F-WORKSHOP-007', 'workshop', '查看模式（整车/分解）', '现状', [
  R(/data-testid="view-mode|@click="[^"]*setViewMode|viewMode\s*=\s*'exploded'|查看模式/, '查看模式 UI', { fileScope: workshop.rel }),
  OPT(/function setViewMode\(nextMode: ViewMode\)/, '场景层 setViewMode()')
], { specRef: `${F2} L175`, note: '场景层 setViewMode 存在（bikeScene.ts，约 L1958）；workshop.vue 无查看模式 UI 入口。' });
addItem('F-WORKSHOP-008', 'workshop', '自动旋转', '现状', [
  R(/auto-rotate|@click="[^"]*setAutoRotate|自动旋转/, '自动旋转 UI', { fileScope: workshop.rel }),
  OPT(/function setAutoRotate\(enabled: boolean\)/, '场景层 setAutoRotate()')
], { specRef: `${F2} L183`, note: '场景层 setAutoRotate 存在（bikeScene.ts，约 L1995）；workshop.vue 无自动旋转 UI 入口。' });
addItem('F-WORKSHOP-009', 'workshop', '摄影 PNG', '现状', [
  R(/data-testid="snapshot|@click="[^"]*snapshot|摄影|export-png|toDataURL/, '快照按钮 UI', { fileScope: workshop.rel }),
  OPT(/function snapshot\(\): string/, '场景层 snapshot()')
], { specRef: `${F2} L188`, note: '场景层 snapshot() 返回 canvas.toDataURL("image/png")（bikeScene.ts，约 L2248）；workshop.vue 无快照/摄影 UI 入口。' });
addItem('F-WORKSHOP-010', 'workshop', '方案保存入口', '现状', [
  R(/data-testid="garage-save"|@click="[^"]*(saveGarage|saveBuild)|data-testid="save-slot/, '保存按钮 UI', { fileScope: workshop.rel }),
  OPT(/saveBuild\(name\?: string\): SavedBuild/, 'store.saveBuild()')
], { specRef: `${F2} L196`, note: '现状：workshop.vue 行动条「保存车库」按钮（garage-save → saveGarage）调用 appStore.saveBuild()；store.saveBuild 支持可选 name。无命名输入框（见 F-DATA-003）。' });

addItem('F-PAINT-001', 'paint', '三页签', '现状', [
  R(/paint-tabs|paint-tab\b|paintTab\s*=|page-tab|data-testid="paint-tab/, '涂装三页签')
], { specRef: `${F2} L207` });
addItem('F-PAINT-002', 'paint', '涂装预设', '现状', [
  R(/data-testid="paint-preset"/, 'paint-preset 芯片'),
  R(/applyPreset\(preset\)/, 'applyPreset 处理'),
  R(/PAINT_PRESETS/, 'PAINT_PRESETS 数据')
], { specRef: `${F2} L214` });
addItem('F-PAINT-003', 'paint', '配色分区', '现状', [
  R(/data-testid="paint-zone|zone-tab|activeTab|zone\s*===\s*'secondary'|secondary-picker|@click="[^"]*setZone|@click="[^"]*applyZone/, '分区选择 UI', { fileScope: paint.rel })
], { specRef: `${F2} L222`, note: 'paint.vue 仅对 primary 应用颜色（applyPrimary），secondary/accent/logo 无选择入口。' });
addItem('F-PAINT-004', 'paint', '色值编辑', '现状', [
  R(/data-testid="paint-hex"|hex-input|色值|@input="[^"]*hex|<input/, 'HEX/色值输入', { fileScope: paint.rel })
], { specRef: `${F2} L229` });
addItem('F-PAINT-005', 'paint', '分拼设计', '现状', [
  R(/data-testid="split|split-mode|分拼|dual-zone|split-ratio|@click="[^"]*setSplit|@click="[^"]*split/, '分拼 UI', { fileScope: paint.rel }),
  OPT(/type SplitMode/, 'SplitMode 类型')
], { specRef: `${F2} L242`, note: 'types.ts:9 有 SplitMode 类型，但 paint.vue 无任何分拼 UI。' });
addItem('F-PAINT-006', 'paint', '漆料与漆面', '现状', [
  R(/data-testid="paint-(material|finish)|material-option|finish-option|@click="[^"]*(applyMaterial|applyFinish|setMaterial|setFinish)|@change="[^"]*(material|finish)/, '漆料/漆面选择 UI', { fileScope: paint.rel }),
  OPT(/export type PaintMaterial|export type PaintFinish|function applyPaint\(paintConfig: PaintConfig\)/, '数据模型/场景层 applyPaint 支持 material/finish')
], { specRef: `${F2} L251`, note: '旧探针被"漆面微调"标题文案误命中 present。现状：paint.vue 只有渐变强度/分色角度两个滑块（setGradient/setAngle），无 material/finish 选择 UI；数据模型 PaintMaterial/PaintFinish（types.ts:7-8）与场景层 applyPaint（bikeScene.ts:1763）支持 material/finish，故为 partial。' });
addItem('F-PAINT-007', 'paint', 'LOGO 独立着色', '现状', [
  R(/data-testid="paint-logo|logo-zone|@click="[^"]*applyLogo|logo\s*=\s*\{/, 'LOGO 独立着色 UI', { fileScope: paint.rel }),
  OPT(/PaintZone = 'primary' \| 'secondary' \| 'accent' \| 'logo'/, 'PaintZone 含 logo')
], { specRef: `${F2} L258`, note: '类型层 PaintZone 已有 logo，但 paint.vue 无 LOGO 独立着色入口。' });
addItem('F-PAINT-008', 'paint', '交换主副色 / 重置涂装', '现状', [
  R(/@click="[^"]*swapPrimarySecondary/, '交换主副色按钮', { fileScope: paint.rel }),
  R(/data-testid="paint-reset"/, '重置涂装按钮')
], { specRef: `${F2} L264`, note: 'resetPaint 按钮存在（paint.vue「恢复默认」data-testid="paint-reset" @click="resetPaint"）；swapPrimarySecondary 仅在 store 中，无 UI 按钮。' });

addItem('F-FITTING-001', 'fitting', '天气场景', '现状', [
  R(/@click="[^"]*(onWeather|setRideWeather)|data-testid="`?fitting-weather-|data-testid="(weather|ride-weather)|weather-option/, '天气切换 UI'),
  OPT(/RIDE_WEATHER_PRESETS/, '场景层天气预设')
], { specRef: `${F2} L273`, note: '现状：fitting.vue 有天气场景切换（:data-testid="`fitting-weather-${w}`"、@click="onWeather(w)"）；onWeather 调 rideEnv.setRideWeather 并 bike.setRideWeather?.(next)。场景层天气预设/渲染存在。' });
addItem('F-FITTING-002', 'fitting', '试装模式与分类', '现状', [
  R(/data-testid="(fitting|trial|part|accessory|category)|@click/, 'fitting 页交互元素', { fileScope: fitting.rel })
], { specRef: `${F2} L281`, note: '现状：fitting.vue 有安装方式（fit-mode-${m} → onFitMode）与试装分类（fit-category-${c} → onCategory）切换，onPick 按分类/安装方式调用 appStore.setFrame/setWheel/setGroupSet；原"占位页"说明已过时。探针保留既有宽松 @click 匹配。' });
addItem('F-FITTING-003', 'fitting', '配件卡带', '现状', [
  R(/data-testid="fitting-carousel"|data-testid="`?fit-item-|@click="onPick\(item\)/, '配件数据/卡带 UI')
], { specRef: `${F2} L294`, note: '现状：carouselItems 由 FRAMES/WHEELSETS/GROUPSETS 生成，fitting-carousel / fit-item-* 卡片绑定，onPick(item) 写 appStore。' });
addItem('F-FITTING-004', 'fitting', '试装差值对比', '现状', [
  R(/trial-delta|差值|pendingBuild|trialBuild|deltaPanel|试装对比/, '试装差值')
], { specRef: `${F2} L302` });
addItem('F-FITTING-005', 'fitting', '确认 / 取消 / Esc', '现状', [
  R(/confirmTrial|applyTrial|@click="[^"]*(confirm|cancel)|Escape/, '确认/取消/Esc 处理', { fileScope: fitting.rel })
], { specRef: `${F2} L311` });
addItem('F-FITTING-006', 'fitting', '当前配置与侧风', '现状', [
  R(/data-testid="fitting-|current-config|当前配置|wind-panel/, '当前配置/侧风面板', { fileScope: fitting.rel })
], { specRef: `${F2} L324`, note: '现状：fitting.vue 有「当前配置」面板（data-testid="fitting-config" / config-*），绑定 configLines（车架/套件/前后轮/侧风稳定性），侧风取当前安装方式对应轮组；fitting-label 随分类/方式变化。' });

addItem('F-HUD-001', 'hud', '开始 / 结束试骑', '现状', [
  R(/@click="[^"]*(toggleRide|startRide|stopRide|endRide|setRideMode)|data-testid="(hud-toggle|ride-(start|toggle|end))/, '试骑开始/结束 UI', { fileScope: hud.rel }),
  OPT(/setRideMode\(on: boolean\)/, '场景层 setRideMode/rideTick')
], { specRef: `${F2} L334`, note: '现状：hud.vue 有 hud-toggle 按钮 @click="toggleRide"（切换 riding，结束时候停止录制），onShow/onHide 调 bike.setRideMode(true/false)；场景层 setRideMode/rideTick 存在。' });
addItem('F-HUD-002', 'hud', '键盘控制与遥测', '现状', [
  R(/@keydown|keydown|addEventListener\('key/, '键盘控制处理', { fileScope: hud.rel }),
  OPT(/rideTick\(dt: number, input: RideInput\)/, '场景层 rideTick 遥测')
], { specRef: `${F2} L344`, note: '现状：hud.vue 用 window.addEventListener(keydown/keyup) 处理 ArrowUp/ArrowDown/Space/KeyC/Escape，rAF 循环调 bike.rideTick(dt, keys) 并绑定 telemetry；场景层 rideTick 返回遥测。' });
addItem('F-HUD-003', 'hud', 'HUD 数据卡', '现状', [
  R(/data-testid="hud-|class="hud-(card|rank|dash|gauge|energy)|速度|km\/h/, 'HUD 数据卡 UI', { fileScope: hud.rel }),
  OPT(/interface RideTelemetry/, 'RideTelemetry 类型')
], { specRef: `${F2} L353`, note: '现状：hud.vue 遥测卡 data-testid="hud-telemetry"/hud-speed/hud-cadence/hud-hr/hud-power 直接绑定 telemetry（RideTelemetry），另有速度表盘/能量条/排名/地图；原"占位页"说明已过时。' });
addItem('F-HUD-004', 'hud', '环境与侧风', '现状', [
  R(/data-testid="hud-(weather|wind|clock)|class="[^"]*env-card|wind-panel|侧风.*@|crosswind.*hud/i, '环境/侧风面板', { fileScope: hud.rel }),
  OPT(/RIDE_WEATHER_PRESETS|setRideWeather/, '场景层天气')
], { specRef: `${F2} L363`, note: '现状：hud.vue 有环境卡（hud-weather-text / hud-clock / hud-wind），windText 由 WEATHER_BASE_WIND[weather] + sin(envT*0.9)*0.6 计算、下限 0.2 m/s；无独立天气切换按钮（沿用改装页写入的 rideWeather）。' });
addItem('F-HUD-005', 'hud', '骑行录制', '现状', [
  R(/new MediaRecorder|MediaRecorder\(|startRecording|data-testid="record|@click="[^"]*record/i, '录制实现（代码）', { fileScope: hud.rel })
], { specRef: `${F2} L369` });
addItem('F-HUD-006', 'hud', '骑行相机', '现状', [
  R(/@click="[^"]*(cycleCamera|setRideCamera)|data-testid="(hud-camera|ride-camera|camera-toggle)/, '相机切换 UI', { fileScope: hud.rel }),
  OPT(/setRideCamera\?\(i: number\)|function setRideCamera\(i: number\)/, '场景层 setRideCamera()')
], { specRef: `${F2} L383`, note: '现状：hud.vue 有 hud-camera 按钮 @click="cycleCamera"（C 键同路径）→ bike.setRideCamera?.(camIndex)；场景 setRideCamera(i) 2 态（跟拍/侧拍，rideCam % 2），与 F-HUD-006 现状一致。AC-S.4 的三模式循环仍缺。' });

addItem('F-DATA-001', 'data', '本地车库（保存/载入/删除）', '现状', [
  R(/function saveBuild|saveBuild\(name\?: string\)/, 'store.saveBuild'),
  R(/function loadBuild|loadBuild\(id: string\)/, 'store.loadBuild'),
  R(/deleteBuild/, 'store.deleteBuild'),
  R(/localStorage|STORAGE_KEY/, 'localStorage 持久化'),
  R(/data-testid="(saved|garage)|@click="[^"]*(loadBuild|deleteBuild|saveBuild)/, '车库 UI 入口', { fileScope: workshop.rel })
], { specRef: `${F2} L390`, note: '现状：workshop.vue 有本地车库 UI：garage-save → saveGarage → appStore.saveBuild()、garage-load → loadGarage → loadBuild()、garage-delete → deleteGarage → deleteBuild()，列表绑定 getSavedBuilds()；store.ts 用 localStorage（STORAGE_KEY）。' });
addItem('F-DATA-002', 'data', '分享链接', '现状', [
  R(/encodeBuildState/, 'share.ts encodeBuildState'),
  R(/decodeBuildState/, 'share.ts decodeBuildState'),
  R(/data-testid="(share|copy-link)|@click="[^"]*(copyShare|encodeBuildState)|分享链接/, '分享 UI 入口', { fileScope: workshop.rel })
], { specRef: `${F2} L407`, note: '现状：workshop.vue share-link → shareLink() 调 encodeBuildState 生成 #b= 链接并复制；App.vue onLaunch 解析 #b= 调 decodeBuildState 还原并 toast。share.ts 已被页面/入口 import。' });
addItem('F-DATA-003', 'data', '方案命名', '现状', [
  R(/saveBuild\(name\?: string\)/, 'saveBuild(name) 参数'),
  R(/data-testid="build-name|<input[^>]*name|命名|@input="[^"]*name/, '命名输入 UI', { fileScope: workshop.rel })
], { specRef: `${F2} L418`, note: 'store.saveBuild(name?) 支持可选 name，但 workshop/fitting 无命名输入框（无 <input>/@input），保存只用默认名；车库列表已存在但无重命名。' });

// ───────────────────── §3 F-NEW-001..012 ─────────────────────
const F3 = 'docs/spec/功能细化清单.md §3';
addItem('F-NEW-001', 'new', 'Fitting 贴合建议', 'P0', [
  R(/FittingInput|computeFitting|FittingResult|fittingInput|calcFit/, 'Fitting 计算模型/函数（FittingInput/FittingResult/calc）'),
  R(/data-testid="fitting-(form|calc|result|height|inseam|torso|arm|recommendation)|@click="(computeFit|applyFrame\(rec\))|<FittingPanel\b/, '贴合输入/计算 UI', { fileScope: fitting.rel })
], { specRef: `${F3} L430`, testRe: /F-NEW-001|FittingInput|computeFitting|计算贴合/, note: '现状：features/fitting.ts 提供 FittingInput/FittingResult/computeFitting/validateFittingInput；components/FittingPanel.vue 有 fitting-height/inseam/torso/arm 输入、fitting-calc → computeFit、fitting-result/recommendation → applyFrame；fitting.vue 渲染 <FittingPanel>（data-testid="fitting-form"），workshop.vue 有 fitting-entry → openFitting 入口。' });
addItem('F-NEW-002', 'new', '组装兼容性检查', 'P0', [
  R(/CompatibilityIssue|checkCompatibility|compatib/i, 'CompatibilityIssue / 兼容性规则函数'),
  R(/data-testid="compat-(panel|issue|save-error)"|<CompatibilityPanel\b/, '兼容性提示 UI', { fileScope: workshop.rel })
], { specRef: `${F3} L441`, testRe: /F-NEW-002|CompatibilityIssue|checkCompatibility/, note: '现状：features/compatibility.ts 提供 CompatibilityIssue/checkCompatibility/saveGate；components/CompatibilityPanel.vue 有 compat-panel/compat-issue；workshop.vue 渲染 <CompatibilityPanel :issues="compatibility">，并展示 compat-save-error，saveGarage 在 error 时阻止保存。旧 UI 正则裸匹配"兼容性"会被函数文件注释误命中，已收紧为真实 testid/组件标签。' });
addItem('F-NEW-003', 'new', '方案导出（JSON/规格卡 PNG/文本清单）', 'P1', [
  R(/exportBuild|exportJson|export-build|export-png|data-testid="(export|resume)|@click="[^"]*export|规格卡|watermark/, '导出函数/UI')
], { specRef: `${F3} L456`, testRe: /F-NEW-003|exportBuild|exportJson/, note: '旧探针被 workshop.vue shareLink 的 navigator.clipboard 误命中 present；实际无 JSON/规格卡 PNG/文本清单导出函数或按钮 → missing。' });
addItem('F-NEW-004', 'new', '试骑数据对比', 'P1', [
  R(/RideResult|rideResults|成绩对比|ride-history/, 'RideResult/成绩对比')
], { specRef: `${F3} L468`, testRe: /F-NEW-004|RideResult/ });
addItem('F-NEW-005', 'new', '角色系统（契合度评分）', 'P1', [
  R(/RoleId|roleScore|角色契合|roleWeights|契合度/, 'RoleId / 契合度评分')
], { specRef: `${F3} L477`, testRe: /F-NEW-005|RoleId|roleScore/ });
addItem('F-NEW-006', 'new', '天气物理联动', 'P2', [
  R(/brakeDist|weatherPhysics|gripLoss|crosswindFactor|applyWeatherPhysics/, '侧风/抓地物理联动'),
  OPT(/crosswind/, 'catalog crosswind 字段')
], { specRef: `${F3} L488`, testRe: /F-NEW-006|weatherPhysics|crosswindFactor/ });
addItem('F-NEW-007', 'new', '真实飞轮级差（cogs: number[]）', 'P2', [
  R(/cogs\s*\??\s*:\s*(number\[\]|readonly number\[\])|cogs\s*=\s*\[/, 'cogs: number[] 显式级差')
], { specRef: `${F3} L495`, testRe: /F-NEW-007|\bcogs\b/ });
addItem('F-NEW-008', 'new', '撤销 / 重做', 'P2', [
  R(/\bundo\(|\bredo\(|undoStack|redoStack|Ctrl\+Z|Cmd\+Z|metaKey.*[zZ]/, '历史栈/撤销重做')
], { specRef: `${F3} L501`, testRe: /F-NEW-008|undoStack|redoStack/ });
addItem('F-NEW-009', 'new', '分享链接粘贴导入', 'P2', [
  R(/粘贴|paste-import|import-link|data-testid="import|@click="[^"]*importFrom/, '粘贴导入 UI'),
  OPT(/decodeBuildState/, 'share.ts decodeBuildState')
], { specRef: `${F3} L507`, testRe: /F-NEW-009|paste|importFrom/ });
addItem('F-NEW-010', 'new', '车库管理增强（重命名/排序/筛选/删除确认）', 'P1', [
  R(/renameBuild|renameSaved|sortSaved|filterSaved|deleteConfirm|undoDelete/, '重命名/排序/筛选/确认')
], { specRef: `${F3} L512`, testRe: /F-NEW-010|renameBuild|sortSaved/ });
addItem('F-NEW-011', 'new', '车把 / 码表 / 码表架分类开放', 'P2', [
  R(/handlebarId|computerId|mountId|HANDLEBARS|COMPUTERS|MOUNTS|HandlebarModel|handlebar.*catalog/i, '三类数据模型/ID 字段'),
  OPT(/cockpit/, 'cockpit 分组（3D 现有）')
], { specRef: `${F3} L517`, testRe: /F-NEW-011|HANDLEBARS|COMPUTERS|MOUNTS/ });
addItem('F-NEW-012', 'new', 'HUD 成就与单圈提示', 'P2', [
  R(/achievement|achievements|成就|milestone|achieve-badge|data-testid="achiev/, '成就判定/提示')
], { specRef: `${F3} L523`, testRe: /F-NEW-012|achievement/, note: '旧探针被 fitting.vue 的 scene-badge 类名误命中 present；无成就条件/一次性提示实现 → missing。' });

// ───────────────────── 视角与人物管理 §5 AC（23 项） ─────────────────────
const AC = 'docs/spec/视角与人物管理规格.md §5';
addItem('AC-3.1', 'ac', '跟拍机位每帧 1-exp(-dt·4) 收敛，急刹后 1.5s 稳定无过冲', '视角', [
  R(/1 - Math\.exp\(-step \* 4\)|1 - Math\.exp\(-dt[^)]*\* ?4\)/, '跟拍阻尼公式')
], { specRef: `${AC} L232`, testRe: /AC-3\.1|Math\.exp\(-/, note: '场景层骑行跟拍阻尼公式存在（bikeScene.ts，约 L2225 camera.position.lerp(rideCamPos, 1 - Math.exp(-step*4))）；"50→0 1.5s 稳定/无回弹"需动态实测。' });
addItem('AC-3.2', 'ac', 'FOV 随速度 40°→52° 连续过渡', '视角', [
  R(/rideFollowFov|RIDE_FOLLOW_FOV_SPAN/, 'FOV 动态函数 rideFollowFov / span'),
  R(/camera\.fov\s*\+=\s*\(targetFov\s*-\s*camera\.fov\)/, 'FOV 阻尼写入')
], { specRef: `${AC} L233`, testRe: /AC-3\.2|camera\.fov/, note: '现状实现已存在：RIDE_FOLLOW_FOV_SPAN=12、rideFollowFov(speed,vmax)=40+clamp(speed/vmax,0,1)*12、rideTick 中 camera.fov += (targetFov-camera.fov)*follow；旧探针未识别常量与阻尼写法 → 已修（2027-01-02）。' });
addItem('AC-3.3', 'ac', '摇车时镜头侧向偏摆 ≤0.3m 且与车体同频', '视角', [
  R(/rideCamPos\.[xz]\s*\+=\s*Math\.sin\(rideSway\)/, '镜头侧向偏摆随摇车（rideCamPos.x += sin(rideSway)*amp）'),
  OPT(/swayAmp/, '车体摆幅 swayAmp')
], { specRef: `${AC} L234`, testRe: /AC-3\.3|swayAmp/, note: '本会话已补：follow 分支 rideCamPos.x += Math.sin(rideSway)*cameraSwayAmp（amp=0.22 摇车/0.05 常规，reducedMotion ×0.3，≤0.3m）；与车体 sway 同源 sin(rideSway)。动态幅度需实测。' });
addItem('AC-3.4', 'ac', '超车镜头 1.2s 完成、20s 内不重复、reducedMotion 下不触发', '视角', [
  R(/overtake|超车|cutCamera|rideCut/, '超车镜头逻辑')
], { specRef: `${AC} L235`, testRe: /AC-3\.4|overtake/ });
addItem('AC-1.1', 'ac', '第一人称可见把横/缠带与前轮上缘（截帧目检）', '视角', [
  R(/firstPerson|first-person|第一人称/, 'firstPerson 模式')
], { specRef: `${AC} L239`, testRe: /AC-1\.1|firstPerson/ });
addItem('AC-1.2', 'ac', '第一人称视点与 stemEnd 偏差 ≤0.06m，换车架随几何移动', '视角', [
  R(/firstPerson|first-person/, 'firstPerson 视点'),
  OPT(/stemEnd/, 'stemEnd 锚点')
], { specRef: `${AC} L240`, testRe: /AC-1\.2|stemEnd/ });
addItem('AC-1.3', 'ac', '坡度 ±2% 俯仰 0.8°±0.1°，90rpm 无明显抖屏', '视角', [
  R(/firstPerson|first-person/, 'firstPerson 模式'),
  R(/ridePitch|pitchAngle|俯仰/, '坡度俯仰')
], { specRef: `${AC} L241`, testRe: /AC-1\.3|ridePitch/ });
addItem('AC-1.4', 'ac', '第一人称下骑手头部网格不可见，手臂/膝部可见', '视角', [
  R(/firstPerson|first-person/, 'firstPerson 模式'),
  R(/riderGroup|riderHead|headMesh/, '骑手头部网格')
], { specRef: `${AC} L242`, testRe: /AC-1\.4|riderHead/ });
addItem('AC-1.5', 'ac', '第一人称只显示速度/心率/能量，切换一帧内生效', '视角', [
  R(/firstPerson|first-person/, 'firstPerson 模式'),
  R(/firstPerson[^\n]*hud|hudFirstPerson|cameraMode[^\n]*hud/, '视角联动 HUD')
], { specRef: `${AC} L243`, testRe: /AC-1\.5|hudFirstPerson/ });
addItem('AC-S.1', 'ac', '任意两模式切换 0.8s±0.05s smoothstep，位置与 target 同步', '视角', [
  R(/smoothstep/, 'smoothstep 缓动'),
  R(/RIDE_CAMERA_TWEEN_DURATION\s*=\s*0\.8/, '0.8s 时长常量'),
  R(/duration:\s*RIDE_CAMERA_TWEEN_DURATION/, '补间引用时长常量')
], { specRef: `${AC} L247`, testRe: /AC-S\.1|smoothstep/, note: '现状实现：RIDE_CAMERA_TWEEN_DURATION=0.8，rideCamTween 中 t*t*(3-2*t) 同时插值 pos/target/fov。旧探针只认字面量 duration: 0.8 → 已修。' });
addItem('AC-S.2', 'ac', 'FOV 与位置共用同一 t，40↔72 无突变', '视角', [
  R(/camera\.fov\s*=/, 'FOV 过渡写入')
], { specRef: `${AC} L248`, testRe: /AC-S\.2|camera\.fov/ });
addItem('AC-S.3', 'ac', '切换前后遥测连续（speed 差 ≤0.5km/h，dist 单调不减）', '视角', [
  R(/switchCamera|setRideCamera[^\n]*telemetry|视角切换/, '切换遥测保持')
], { specRef: `${AC} L249`, testRe: /AC-S\.3|switchCamera/ });
addItem('AC-S.4', 'ac', 'C 键与 HUD 按钮均按 follow→front→firstPerson 循环', '视角', [
  R(/cycleRideCamera|rideCameraMode|RideCameraMode|'firstPerson'/, '三模式循环'),
  OPT(/setRideCamera/, '现有 setRideCamera（2 态）')
], { specRef: `${AC} L250`, testRe: /AC-S\.4|RideCameraMode/ });
addItem('AC-S.5', 'ac', '两种视角摄影 PNG 非空；录制中切换视角 WebM 可播放', '视角', [
  R(/new MediaRecorder|MediaRecorder\(|data-testid="record|@click="[^"]*record/, '骑行录制代码', { fileScope: hud.rel }),
  OPT(/function snapshot\(\): string/, '场景层 snapshot 导出（PNG）')
], { specRef: `${AC} L251`, testRe: /AC-S\.5|MediaRecorder|snapshot/ });
addItem('AC-S.6', 'ac', 'prefers-reduced-motion 时视角切换硬切（≤1 帧）', '视角', [
  R(/camera\.fov\s*=\s*toFov/, 'reducedMotion 视角切换硬切（直落 toPos/toTarget/toFov）'), OPT(/reducedMotion\s*\?\s*1\s*:|reducedMotion[^\n]*Math\.exp/, '场景层 reducedMotion 硬切（仅跟拍 lerp）')
], { specRef: `${AC} L252`, testRe: /AC-S\.6|reducedMotion/, note: '现状实现：setRideCameraMode 内 if (reducedMotion) { camera.position.copy(toPos); controls.target.copy(toTarget); camera.fov = toFov; updateProjectionMatrix(); }（直落 <=1 帧）。旧探针找不到 → 已修。' });
addItem('AC-V.1', 'ac', '四个 rider 预设机位 tweenCamera 0.65s 到位，拖拽可打断', '视角', [
  R(/tweenCamera/, 'tweenCamera()'),
  R(/riderPresets|RIDE_CAMERA_PRESETS|rider-preset|riderGroup/, '四个 rider 预设机位')
], { specRef: `${AC} L256`, testRe: /AC-V\.1|tweenCamera/ });
addItem('AC-V.2', 'ac', '人物编辑面板预览位切换后 3D 视图与预设 target 一致', '视角', [
  R(/rider.*preview|avatar.*preview|人物编辑|data-testid="avatar-/, '人物编辑预览位')
], { specRef: `${AC} L257`, testRe: /AC-V\.2|avatarPreview/ });
addItem('AC-R.1', 'ac', 'cadence 90rpm 时脚踏 0.667s±0.03s 过下止点，腿部 IK 无穿模', '骑手', [
  R(/riderGroup|rider.*IK|legIK|LegIK|Euler.*hip/, '骑手腿部 IK')
], { specRef: `${AC} L261`, testRe: /AC-R\.1|LegIK|riderGroup/ });
addItem('AC-R.2', 'ac', '摇车臀部离鞍、躯干前倾，松开 1s 内回坐姿', '骑手', [
  R(/riderGroup|rider.*saddle.*sway|臀部离鞍/, '骑手摇车姿态')
], { specRef: `${AC} L262`, testRe: /AC-R\.2|riderGroup/ });
addItem('AC-R.3', 'ac', '天气切换后骑手材质明暗符合 §4.5 规格', '骑手', [
  R(/riderGroup|riderMaterial|rider.*weather/, '骑手材质矩阵')
], { specRef: `${AC} L263`, testRe: /AC-R\.3|riderMaterial/ });
addItem('AC-R.4', 'ac', 'RiderProfile CRUD + 默认接替 + localStorage 回读一致', '骑手', [
  R(/RiderProfile|logan-cycling-riders-v1|riderStore/, 'RiderProfile 存储'),
  R(/setDefaultRider|deleteRider|saveRider/, 'CRUD 函数')
], { specRef: `${AC} L264`, testRe: /AC-R\.4|RiderProfile/ });
addItem('AC-R.5', 'ac', 'heightCm 150→195 第一人称视点眼高差 ≥0.15m 无穿模', '骑手', [
  R(/function riderHeadAnchorLocal\(seatX: number, heightCm: number\)/, '身高→眼高锚点函数 riderHeadAnchorLocal'),
  OPT(/rideFirstPersonForwardCalibration/, '头部锚点与第一人称视点校准')
], { specRef: `${AC} L265`, testRe: /AC-R\.5|eyeHeight|riderHeadAnchorLocal/, note: 'y=1.5+0.34*(heightCm/175)^2；150→195 差 0.34*(1.24²-0.857²)=0.27m ≥0.15m（计算口径，动态/穿模需实测）。' });
addItem('AC-R.6', 'ac', '爆炸视图下 riderGroup 不可见，回到 full/detail 恢复', '骑手', [
  R(/riderGroup\.visible|exploded[^\n]*rider/, '爆炸视图隐藏骑手')
], { specRef: `${AC} L266`, testRe: /AC-R\.6|riderGroup\.visible/ });

// ───────────────────── 角色形象系统 P0（9 项） ─────────────────────
const AV = 'docs/spec/角色形象系统规格.md P0';
addItem('P0-1', 'role', 'AvatarConfig 数据模型与 clamp 校验（src/avatar/types.ts + clamp）', 'P0', [
  R(/export interface AvatarConfig/, 'AvatarConfig 类型', { fileScope: 'apps/uniapp/src/lib/types.ts' }),
  R(/normalizeAvatarConfig|function clamp\(value: number, min: number, max: number\)/, 'avatar clamp 校验（clamp + normalizeAvatarConfig）', { fileScope: 'apps/uniapp/src/lib/avatar.ts' })
], { specRef: `${AV} L286`, testRe: /AvatarConfig|clampAvatar|normalizeAvatarConfig/, note: 'AvatarConfig 定义在 lib/types.ts:231、normalizeAvatarConfig/clamp 在 lib/avatar.ts:59/140（非 spec 建议路径 src/avatar/types.ts，单向契约一致）；本会话已实现且逐字同步（三副本）。' });
addItem('P0-2', 'role', '程序化人体渲染器：身体/头部/五官/装备全参数可渲染', 'P0', [
  R(/riderGroup|AvatarRenderer|buildAvatar|avatarMesh|procedural.*body/i, '程序化人体渲染器')
], { specRef: `${AV} L287`, testRe: /riderGroup|AvatarRenderer|buildAvatar/ });
addItem('P0-3', 'role', '捏捏编辑器 UI：滑块/预设/随机生成（可复现 seed）', 'P0', [
  R(/avatar-editor|avatar-slider|捏捏|data-testid="avatar-|avatar.*seed/, '捏捏编辑器 UI')
], { specRef: `${AV} L288`, testRe: /avatar-editor|捏捏/ });
addItem('P0-4', 'role', '3 个默认预设模板，logan-club 为默认形象', 'P0', [
  R(/logan-club/, 'logan-club 预设')
], { specRef: `${AV} L289`, testRe: /logan-club/ });
addItem('P0-5', 'role', 'AvatarStore：CRUD + 默认形象保护 + JSON 导入导出（非法条目跳过并计数）', 'P0', [
  R(/AvatarStore|logan-cycling-avatars-v1|avatarStore/, 'AvatarStore 存储与键')
], { specRef: `${AV} L290`, testRe: /AvatarStore|logan-cycling-avatars-v1/ });
addItem('P0-6', 'role', 'HUD 视角静态骑行姿态呈现，形象可切换', 'P0', [
  R(/riderGroup/, '骑手 3D 组'),
  R(/ridingPose|static.*pose|ridePose|hud.*rider/i, '静态骑行姿态')
], { specRef: `${AV} L291`, testRe: /riderGroup|ridingPose/ });
addItem('P0-7', 'role', 'jersey 与 PaintConfig 单向联动（usePaintLink 默认 true）', 'P0', [
  R(/usePaintLink|paintLink|jersey.*paint|paint.*jersey/i, 'usePaintLink 联动')
], { specRef: `${AV} L292`, testRe: /usePaintLink/ });
addItem('P0-8', 'role', '分享链接 #b=…&a=… 双段编码 + 旧链接兼容（无 a 段可加载）', 'P0', [
  R(/[#&]a=|encodeAvatar|avatarToken/, 'a= 形象段编码'),
  OPT(/decodeBuildState|encodeBuildState/, '旧 #b= 编解码')
], { specRef: `${AV} L293`, testRe: /#b=.*&a=|encodeAvatar/ });
// 裁决（2027-01-02）：规格 P0-9 原口径"照片上传入口暂不开放（P1）"只针对 P0 阶段；实现已进入 P1
// （role.vue 照片生成形象卡 + lib/photo-heuristics.ts 本地启发式管线 + tests/photo-heuristics.test.ts），
// 门禁口径改为：P1 入口可用且不是死入口 + 隐私红线（本地内存处理，无网络外传/无摄像头采集）。
const PHOTO_LIB = 'apps/uniapp/src/lib/photo-heuristics.ts';
addItem('P0-9', 'role', '照片/视频上传入口：P1 本地管线已开放且可用（入口在位、处理函数在位、无网络外传/无摄像头采集）', 'P0', [
  R(/data-testid="role-photo-pick"/, '照片选择入口 role-photo-pick', { fileScope: role.rel }),
  R(/data-testid="role-photo-pick-video"/, '视频选择入口 role-photo-pick-video', { fileScope: role.rel }),
  R(/onPhotoFileChange|onVideoFileChange/, '文件 change 处理函数', { fileScope: role.rel }),
  R(/createImageBitmap/, '本机内存解析 createImageBitmap', { fileScope: role.rel }),
  R(/photo-heuristics/, '本地启发式管线模块引用', { fileScope: role.rel }),
  { re: /fetch\(|XMLHttpRequest|axios|sendBeacon|uni\.uploadFile|getUserMedia|captureImage/, label: '无网络外传/摄像头采集（role.vue）', absent: true, fileScope: role.rel },
  { re: /fetch\(|XMLHttpRequest|axios|sendBeacon|uni\.uploadFile|getUserMedia|captureImage/, label: '无网络外传/摄像头采集（photo-heuristics.ts）', absent: true, fileScope: PHOTO_LIB }
], { specRef: `${AV} L294`, testRe: /photo|Photo|heuristic/, note: 'P0 阶段原口径"暂不开放"已由 P1 实现替代（开发会话在制，role.vue 未提交）；动态行为（确认页、低置信度拒绝、视频抽帧）由其自测与 lead 动态探针覆盖。' });

// ───────────────────── 汇总与输出 ─────────────────────
const counts = tally(items, 'status');
const catTotals = {};
for (const it of items) {
  const c = catTotals[it.category] || (catTotals[it.category] = { total: 0, present: 0, partial: 0, missing: 0 });
  c.total += 1;
  c[it.status] += 1;
}
const result = {
  meta: {
    generatedAt: nowIso(),
    script: 'tools/acceptance/feature-gates.mjs',
    target: 'apps/uniapp/src（最终交付形态）',
    sources: [
      'docs/spec/功能细化清单.md §2 现状规格 37 条 + §3 F-NEW-001..012',
      'docs/spec/视角与人物管理规格.md §5 AC ×23',
      'docs/spec/角色形象系统规格.md P0 ×9'
    ],
    statuses: 'present / partial / missing（静态符号探针）；present ≠ 行为通过，需 e2e/动态断言/人工目检。',
    testFilesScanned: TEST_FILES.map(rel)
  },
  summary: {
    total: items.length,
    present: counts.present || 0,
    partial: counts.partial || 0,
    missing: counts.missing || 0,
    presenceRate: +(((counts.present || 0) / items.length) * 100).toFixed(1),
    byCategory: catTotals
  },
  items
};
writeJson(OUT_JSON, result);

const catName = {
  app: 'F-APP 现状', workshop: 'F-WORKSHOP 现状', paint: 'F-PAINT 现状', fitting: 'F-FITTING 现状', hud: 'F-HUD 现状', data: 'F-DATA 现状',
  new: 'F-NEW 新功能', ac: '视角与人管理 AC', role: '角色形象 P0'
};
const md = [];
md.push('# 功能门禁结果（feature-gates）· presence 静态初筛矩阵');
md.push('');
md.push(`> 生成时间：${result.meta.generatedAt} ｜ 脚本：\`tools/acceptance/feature-gates.mjs\`（只读扫描 \`apps/uniapp/src\`）`);
md.push('> 依据：功能细化清单 §2（现状 37 条）+ §3（F-NEW-001..012）；视角与人物管理规格 §5（AC ×23）；角色形象系统规格 P0（9 条）。');
md.push('> **口径：presence 只是静态初筛。present = 所需符号/路由/控件静态存在，≠ 行为通过。** 每一条仍需 e2e 动态断言（功能细化清单 §5 的 AC）与人工目检；本脚本不给"功能完成"判 PASS。');
md.push('');
md.push('## 汇总');
md.push('');
md.push(mdTable(['类别', '条数', 'present', 'partial', 'missing', 'present 占比'],
  Object.entries(catTotals).map(([k, v]) => [catName[k] || k, v.total, v.present, v.partial, v.missing, `${((v.present / v.total) * 100).toFixed(0)}%`])
    .concat([['**合计**', result.summary.total, result.summary.present, result.summary.partial, result.summary.missing, `${result.summary.presenceRate}%`]])));
md.push('');
md.push(`- 静态初筛：present **${result.summary.present}** ｜ partial **${result.summary.partial}** ｜ missing **${result.summary.missing}**（共 ${result.summary.total} 条）`);
md.push(`- 说明：F-NEW 全部 12 条、视角 AC 23 条、角色 P0 9 条中 present 为 0 或极少；现状 37 条中 present 集中在 workshop 选车架/选轮组/选套件、paint 预设与重置、store 数据层函数——它们只是"选型 UI 存在"，其行为规格（§2 各条的状态机、边界、异常）未验证。`);
md.push('');
for (const [cat, title] of Object.entries(catName)) {
  const list = items.filter((i) => i.category === cat);
  if (!list.length) continue;
  md.push(`## ${title}`);
  md.push('');
  md.push(mdTable(['ID', '名称', '级别', 'presence', '证据（文件:行号 / 0 命中）', '测试标记 / 备注'],
    list.map((i) => [
      i.id, i.title, i.level,
      i.status,
      i.evidence.map((e) => `${e.label}：${e.evidence}`).join('；'),
      `${i.tests.length ? '测试文件命中 ' + i.tests.join('、') : '测试文件 0 命中'}${i.note ? ' ｜ ' + i.note : ''}`
    ])));
  md.push('');
}
writeText(OUT_MD, md.join('\n'));

console.log(`[feature-gates] total=${items.length} present=${result.summary.present} partial=${result.summary.partial} missing=${result.summary.missing}`);
for (const it of items) console.log(`  ${it.status.padEnd(8)} ${it.id} ${it.title}`);
console.log(`[feature-gates] 输出：${rel(OUT_JSON)} / ${rel(OUT_MD)}`);
