// 交付总 · 动态验收 round1：独立访问 dev server（默认 5179），对 uni-app 现状做行为断言（只读）
// 输出：docs/acceptance/dynamic-round1.json / .md + 截图 docs/acceptance/screens/round1/
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/loganyang/teleagent/work/loganBike/node_modules/playwright');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5179';
const ROUND = process.env.ROUND || '1';
const OUT = path.resolve('docs/acceptance/screens/round' + ROUND);
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const rec = (id, name, ok, evidence) => { results.push({ id, name, ok, evidence: String(evidence).slice(0, 300) }); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
const tid = (id) => page.locator(`[data-testid="${id}"]`);

async function clickTab(label, wait = 2200) {
  const loc = page.locator('uni-tabbar .uni-tabbar__label, .uni-tabbar__label').filter({ hasText: label }).first();
  if (await loc.count()) await loc.click({ timeout: 5000 });
  else await page.getByText(label, { exact: true }).last().click({ timeout: 5000 });
  await page.waitForTimeout(wait);
}
async function bodyText() { return page.evaluate(() => document.body.innerText); }

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4500);

// ── W 装车工坊 ──
try {
  const frames = tid('frame-option');
  const n = await frames.count();
  const rows = tid('geo-row');
  rec('W1', '装车页：6 车架 + 几何表 6 行 + 3D canvas', n === 6 && (await tid('bike-stage').locator('canvas').count()) >= 1, `frames=${n}, geoRows=${await rows.count()}, canvas=${await tid('bike-stage').locator('canvas').count()}`);
} catch (e) { rec('W1', '装车页', false, e.message); }
try {
  await tid('frame-option').nth(1).click();
  await page.waitForTimeout(900);
  const t = await bodyText();
  const cur = await tid('geo-row').filter({ hasText: 'AETHOS' }).first().innerText().catch(() => '');
  rec('W2', '切车架 AETHOS → 重量 4.54 kg / 几何当前行 AETHOS 565', t.includes('4.54 kg') && /565/.test(cur), `weight4.54=${t.includes('4.54 kg')}; geo=${cur.replace(/\s+/g, ' ').slice(0, 60)}`);
} catch (e) { rec('W2', '切车架', false, e.message); }
try {
  await tid('garage-save').click();
  await page.waitForTimeout(900);
  const builds = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('logan-cycling-builds-v1') || '[]').length; } catch { return -1; } });
  rec('W3', '保存车库 → 本地车库记录 +1、garage-item 出现', builds >= 1 && (await tid('garage-item').count()) >= 1, `builds=${builds}, items=${await tid('garage-item').count()}`);
} catch (e) { rec('W3', '保存车库', false, e.message); }
try {
  await tid('share-link').click();
  await page.waitForTimeout(900);
  const clip = await page.evaluate(async () => { try { return await navigator.clipboard.readText(); } catch (e) { return 'ERR:' + e.message; } });
  const toastTxt = await page.locator('uni-toast, .uni-toast, .uni-sample-toast').innerText().catch(() => '');
  rec('W4', 'F-DATA-002 分享链接 → 复制含 #b= 的链接 + 提示', /#b=/.test(clip), `clipboard=${clip.slice(0, 60)} | toast=${toastTxt.slice(0, 40)}`);
} catch (e) { rec('W4', '分享链接', false, e.message); }

// ── P 涂装工坊 ──
try {
  await clickTab('涂装工坊');
  const sw = tid('paint-swatch'); const pr = tid('paint-preset');
  rec('P1', '涂装页：24 色卡 + 6 预设', (await sw.count()) === 24 && (await pr.count()) === 6, `swatches=${await sw.count()}, presets=${await pr.count()}`);
  const before = (await bodyText()).match(/当前主色：([^\n]*)/)?.[1] || '';
  await page.locator('[data-color-id="logan-red"]').click();
  await page.waitForTimeout(800);
  const after = (await bodyText()).match(/当前主色：([^\n]*)/)?.[1] || '';
  rec('P2', '涂装：点色卡 LOGAN 红 → 当前主色切换', after.includes('LOGAN 红') && !after.includes('#C8102E'), `before=${before} after=${after}`);
  await tid('paint-preset').nth(3).click();
  await page.waitForTimeout(800);
  const after2 = (await bodyText()).match(/当前主色：([^\n]*)/)?.[1] || '';
  rec('P3', '涂装：点预设「变色龙」→ 主色切换', after2 !== after, `after2=${after2}`);
  await page.screenshot({ path: path.join(OUT, 'p-paint.png') });
} catch (e) { rec('P1-3', '涂装页', false, e.message); }
try {
  const t = await bodyText();
  rec('P4', '涂装：规格要求三页签（主色/副色/点缀）与分区、色值编辑', /主色.*副色.*点缀|副色|点缀/.test(t), '页面仅有「主色」单一区');
} catch (e) { rec('P4', '涂装分区', false, e.message); }

// ── F 赛道内改装 ──
let fittingBase = '';
try {
  await clickTab('赛道内改装');
  const t0 = await bodyText();
  fittingBase = (t0.match(/当前配置[\s\S]*?车架\s+([^\n]+)/)?.[1] || '').trim();
  // 选一个与当前不同的整车
  const items = page.locator('[data-testid^="fit-item-"]');
  await items.nth(3).click();
  await page.waitForTimeout(900);
  const rows = page.locator('.delta-row');
  const dr = await rows.count();
  rec('F2', 'F-FITTING-004 试装差值面板：选择配件后出现差值行', dr > 0, `delta-row=${dr}；当前配置车架=${((await bodyText()).match(/当前配置[\s\S]*?车架\s+([^\n]+)/)?.[1] || '').trim()}`);
  await page.screenshot({ path: path.join(OUT, 'f-delta.png') });
  await tid('fitting-cancel').click();
  await page.waitForTimeout(700);
  const t1 = await bodyText();
  const canceled = (t1.match(/当前配置[\s\S]*?车架\s+([^\n]+)/)?.[1] || '').trim();
  rec('F3', 'F-FITTING-005 取消试装 → 配置回滚到基线', canceled === fittingBase, `baseline=${fittingBase} afterCancel=${canceled}`);
  await tid('fit-category-wheels').click();
  await page.waitForTimeout(600);
  const wl = await page.locator('[data-testid^="fit-item-"]').count();
  rec('F6', '试装分类「轮组」→ 卡带切换为轮组', wl > 0 && (await bodyText()).includes('配件卡带（轮组'), `items=${wl}`);
  await tid('fitting-confirm').click();
  await page.waitForTimeout(600);
  const toast = await page.locator('uni-toast, .uni-toast').innerText().catch(() => '');
  rec('F4', 'F-FITTING-005 确认安装 → 反馈提示', /确认|保留/.test(toast) || /确认/.test(await bodyText()), toast.slice(0, 60));
} catch (e) { rec('F', '赛道内改装', false, e.message); }
try {
  const t = await bodyText();
  rec('F5', 'F-NEW-011 车把/码表/码表架分类开放（P2）', !/后续开放/.test(t), /后续开放/.test(t) ? '页面显示「车把 · 后续开放 / 码表 · 后续开放 / 码表架 · 后续开放」占位' : 'ok');
} catch (e) { rec('F5', 'F-NEW-011', false, e.message); }

// ── H 骑行 HUD ──
try {
  await clickTab('骑行 HUD', 2600);
  const toggle = tid('hud-toggle');
  const b1 = await toggle.innerText();
  await toggle.click();
  await page.waitForTimeout(700);
  const b2 = await toggle.innerText();
  rec('H1', 'F-HUD-001 开始/结束试骑切换', /结束/.test(b1) && /开始/.test(b2), `before=${b1.trim()} after=${b2.trim()}`);
  await toggle.click(); // 开始
  await page.waitForTimeout(600);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(2500);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(400);
  const sp = parseFloat(await tid('hud-speed').innerText().catch(() => '0'));
  rec('H2', 'F-HUD-002 ↑ 加速 → 速度 > 0', sp > 0, `hud-speed=${sp}`);
  const recBtn = tid('hud-record');
  await recBtn.click();
  await page.waitForTimeout(900);
  rec('H3', 'F-HUD-005 录制骑行 → 录制中状态', /停止/.test(await recBtn.innerText()), `btn=${(await recBtn.innerText()).trim()}`);
  await recBtn.click();
  await page.waitForTimeout(400);
  const cam = tid('hud-camera');
  const cams = [];
  for (let i = 0; i < 3; i++) { await cam.click(); await page.waitForTimeout(300); cams.push((await cam.innerText()).trim()); }
  rec('H4', 'AC-S.4 / 视角：相机可循环（含第一人称）', cams.some((c) => /第一人称/.test(c)) && new Set(cams).size >= 3, `cams=${JSON.stringify(cams)}`);
  await page.screenshot({ path: path.join(OUT, 'h-hud.png') });
} catch (e) { rec('H', 'HUD 页', false, e.message); }

// ── R 角色页 ──
try {
  try { await clickTab('角色', 1500); } catch { await page.goto(BASE + '/#/pages/role/role', { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500); }
  const t = await bodyText();
  rec('R1', '角色形象系统 P0（捏人编辑器/预设/AvatarStore）', !/占位|开发中|尚未实装/.test(t), /占位|开发中|尚未实装/.test(t) ? '角色页为占位页（文案：开发中·角色系统开发中·功能占位）' : 'ok');
} catch (e) { rec('R1', '角色页', false, e.message); }

// ── U 视觉/UI 溢出 ──
try {
  await clickTab('装车工坊', 2000);
  const m = await page.evaluate(() => ({ vw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth, panelW: Math.round(document.querySelector('.panel').getBoundingClientRect().width), panelCssW: getComputedStyle(document.querySelector('.panel')).width, pad: getComputedStyle(document.querySelector('.panel')).paddingLeft }));
  rec('U2', '移动端 390px 无横向溢出（内容不被裁切）', m.sw <= m.vw + 1, `vw=${m.vw} docScrollW=${m.sw} panel渲染宽=${m.panelW} panel css width=${m.panelCssW} padding=${m.pad}`);
  const panelBox = await page.evaluate(() => { const el = document.querySelector('.panel'); const cs = getComputedStyle(el); return cs.boxSizing; });
  rec('U2b', '根因定位：scroll-view.panel 的 box-sizing', panelBox === 'border-box', `uni-scroll-view.panel box-sizing=${panelBox}（width 390 + padding 24rpx → 渲染 415）`);
} catch (e) { rec('U2', '溢出检查', false, e.message); }

rec('U1', '全程无 pageerror / console error', errors.length === 0, errors.slice(0, 5).join(' | ') || 'none');

await browser.close();

const pass = results.filter((r) => r.ok).length;
const md = [
  '# 交付总 · 动态验收 round1（独立探针）',
  '',
  `- 时点：${new Date().toISOString()} ｜ 目标：${BASE}（uni-app dev server，移动端 390×844@2x）`,
  `- 结论：${pass}/${results.length} 条通过，${results.length - pass} 条未通过`,
  '- 口径：本套断言为交付总独立编写，不等于规格全部验收项；presence（静态门禁）≠ 行为通过，本表仅覆盖本轮实际执行到的路径。',
  '',
  '| ID | 检查项 | 结果 | 证据 |',
  '| --- | --- | --- | --- |',
  ...results.map((r) => `| ${r.id} | ${r.name} | ${r.ok ? 'PASS' : 'FAIL'} | ${r.evidence.replace(/\|/g, '\\|')} |`),
  ''
].join('\n');
fs.writeFileSync(path.join(process.cwd(), 'docs/acceptance/dynamic-round' + ROUND + '.md'), md);
fs.writeFileSync(path.join(process.cwd(), 'docs/acceptance/dynamic-round' + ROUND + '.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, round: ROUND, pass, total: results.length, results, errors }, null, 2));
console.log(md);
