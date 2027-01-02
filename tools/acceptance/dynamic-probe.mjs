// 动态探针（容错版）：独立访问 dev server（默认 5179），逐页截图 + 文本快照 + 控制台错误（只读，不启停服务）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/loganyang/teleagent/work/loganBike/node_modules/playwright');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5179';
const OUT = path.resolve(process.env.OUT_DIR || 'docs/acceptance/screens/round1');
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });

async function snap(name) {
  try {
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    const text = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 1400));
    fs.writeFileSync(path.join(OUT, name + '.txt'), text);
    console.log('SNAP ' + name + ' (' + text.length + ' chars)');
  } catch (e) { console.log('SNAP FAIL ' + name + ': ' + e.message.slice(0, 160)); }
}
async function step(label, fn) { try { await fn(); } catch (e) { console.log('STEP FAIL [' + label + ']: ' + e.message.slice(0, 200)); } }
async function clickTab(label, wait = 2200) {
  // tabbar 在底部：用 role/文字定位可见的 tab 项
  // HUD 遥测数字每帧变化导致按钮 box 不稳定，Playwright 可点击性检查会超时；这里统一用原生 click 派发
  const loc = page.locator('uni-tabbar .uni-tabbar__label, .uni-tabbar__label').filter({ hasText: label }).first();
  if (await loc.count()) { await loc.evaluate((el) => el.click()); }
  else { await page.getByText(label, { exact: true }).last().evaluate((el) => el.click()); }
  await page.waitForTimeout(wait);
}

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4500);
await snap('01-workshop');

await step('frame click', async () => {
  const frames = page.locator('[data-testid="frame-option"]');
  console.log('frame-option count =', await frames.count());
  await frames.nth(1).click({ timeout: 4000 });
  await page.waitForTimeout(1000);
  await snap('02-workshop-aethos');
});

await step('paint tab', async () => {
  await clickTab('涂装工坊');
  await snap('03-paint');
});

await step('fitting tab', async () => {
  await clickTab('赛道内改装');
  await snap('04-fitting');

  // F-NEW-001 贴合建议：填表(178/84) → 计算 → 推荐/目标值出现
  const hIn = page.locator('[data-testid="fitting-height"] input').first();
  const iIn = page.locator('[data-testid="fitting-inseam"] input').first();
  await hIn.fill('178');
  await iIn.fill('84');
  await page.locator('[data-testid="fitting-calc"]').first().click({ timeout: 4000 });
  await page.waitForTimeout(700);
  const recs = page.locator('[data-testid="fitting-recommendation"]');
  const recText = (await recs.first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 140);
  const stackTxt = (await page.locator('[data-testid="fitting-target-stack"]').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 90);
  console.log('fitting-recommendation count =', await recs.count(), '|', recText);
  console.log('fitting-target-stack =', stackTxt);
  await snap('04b-fitting-result');
  // 非法输入拦截：身高 300 越界
  await hIn.fill('300');
  await page.locator('[data-testid="fitting-calc"]').first().click({ timeout: 4000 });
  await page.waitForTimeout(500);
  const ferr = page.locator('[data-testid="fitting-errors"]');
  console.log('fitting-errors count =', await ferr.count(), '|', (await ferr.first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 140));
  await snap('04c-fitting-invalid');
  // 恢复合法值再算一次
  await hIn.fill('178');
  await page.locator('[data-testid="fitting-calc"]').first().click({ timeout: 4000 });
  await page.waitForTimeout(500);

  const items = page.locator('[data-testid^="fit-item-"]');
  console.log('fit-item count =', await items.count());
  if (await items.count()) {
    await items.first().click({ timeout: 4000 });
    await page.waitForTimeout(1000);
    await snap('05-fitting-item');
  }
  const confirm = page.locator('[data-testid="fitting-confirm"]');
  if (await confirm.count()) {
    await confirm.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await confirm.click({ timeout: 4000 }).catch(async (e) => {
      console.log('confirm click retry via dispatch: ' + e.message.slice(0, 80));
      await confirm.evaluate((el) => el.click());
    });
    await page.waitForTimeout(800);
    await snap('05b-fitting-confirm');
  }
});

await step('hud tab', async () => {
  await clickTab('骑行 HUD');
  await snap('06-hud');
  const t = page.locator('[data-testid="hud-toggle"]');
  console.log('hud-toggle count =', await t.count());
  // 进入 HUD 自动开始试骑：按住 ↑ 加速 1.6s，验证速度/踏频遥测变化
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(1600);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(250);
  const sp = (await page.locator('[data-testid="hud-speed"]').first().innerText().catch(() => '')).trim();
  const cd = (await page.locator('[data-testid="hud-cadence"]').first().innerText().catch(() => '')).trim();
  console.log('hud riding speed =', sp, 'cadence =', cd);
  await snap('06b-hud-riding');
  // 结束试骑：应退出骑乘场景回摄影棚且不黑屏
  if (await t.count()) { await t.evaluate((el) => el.click()); await page.waitForTimeout(1400); await snap('07-hud-ended');
    const after = await page.locator('[data-testid="hud-speed"]').first().innerText().catch(() => '');
    console.log('hud toggle after ended text =', (await t.innerText().catch(() => '')).trim(), '| speed =', after.trim()); }
});

await step('role tab', async () => {
  await clickTab('角色');
  await snap('08-role');
});

// F-NEW-002 组装兼容性检查：AETHOS(爬坡车架) + ULTEGRA(11-30 最大齿 30<32) → error 阻断保存并给出行内说明
await step('workshop compat', async () => {
  await clickTab('装车工坊');
  const groups = page.locator('[data-testid="groupset-option"]');
  const gn = await groups.count();
  let gidx = -1;
  for (let i = 0; i < gn; i++) {
    const t = (await groups.nth(i).innerText()).toUpperCase();
    if (t.includes('ULTEGRA')) { gidx = i; break; }
  }
  console.log('groupset count =', gn, 'ULTEGRA idx =', gidx);
  if (gidx >= 0) { await groups.nth(gidx).click({ timeout: 4000 }); await page.waitForTimeout(700); }
  const frames = page.locator('[data-testid="frame-option"]');
  const fn = await frames.count();
  let fidx = -1;
  for (let i = 0; i < fn; i++) {
    const t = await frames.nth(i).innerText();
    if (t.includes('AETHOS')) { fidx = i; break; }
  }
  console.log('frame count =', fn, 'AETHOS idx =', fidx);
  if (fidx >= 0) { await frames.nth(fidx).click({ timeout: 4000 }); await page.waitForTimeout(700); }
  const issues = page.locator('[data-testid="compat-issue"]');
  console.log('compat-issue count =', await issues.count(), '|', (await issues.first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200));
  await snap('09-workshop-compat');
  const save = page.locator('[data-testid="garage-save"]');
  await save.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await save.click({ timeout: 4000 }).catch(async (e) => {
    console.log('save click via dispatch: ' + e.message.slice(0, 80));
    await save.evaluate((el) => el.click());
  });
  await page.waitForTimeout(800);
  const err = page.locator('[data-testid="compat-save-error"]');
  console.log('compat-save-error count =', await err.count(), '|', (await err.first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200));
  await snap('10-workshop-compat-blocked');
});


await step('role fit', async () => {
  await clickTab('装车工坊');
  await page.waitForTimeout(1200);
  const chip = page.locator('[data-testid="role-chip-climber"]');
  console.log('role chip count =', await chip.count());
  if (await chip.count()) {
    const beforeWeight = (await page.locator('[data-testid="summary-weight"]').first().innerText().catch(() => '')).trim();
    await chip.click({ timeout: 4000 });
    await page.waitForTimeout(600);
    const score1 = (await page.locator('[data-testid="role-fit-score"]').first().innerText().catch(() => '')).trim();
    const weights = (await page.locator('[data-testid="role-weights"]').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 140);
    await page.locator('[data-testid="role-recommend-btn"]').first().evaluate((el) => el.click());
    await page.waitForTimeout(500);
    const hl = await page.locator('[data-testid^="role-highlight-"]').count();
    const hlText = (await page.locator('[data-testid="role-highlights"]').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 220);
    console.log('role highlights text =', hlText);
    console.log('role-fit score =', score1, '| weights =', weights, '| highlights =', hl);
    await snap('11-rolefit-climber');
    await page.locator('[data-testid="role-chip-sprinter"]').first().click({ timeout: 4000 });
    await page.waitForTimeout(500);
    const score2 = (await page.locator('[data-testid="role-fit-score"]').first().innerText().catch(() => '')).trim();
    console.log('role-fit sprinter score =', score2);
    await snap('11b-rolefit-sprinter');
    // 前面兼容性步骤可能把配置留在 AETHOS+ULTEGRA 的 error 态；切回 DURA-ACE 套件使配置合规后再保存
    const gs = page.locator('[data-testid="groupset-option"]');
    const gn = await gs.count();
    for (let i = 0; i < gn; i++) {
      const t = (await gs.nth(i).innerText()).toUpperCase();
      if (t.includes('DURA-ACE')) { await gs.nth(i).evaluate((el) => el.click()); await page.waitForTimeout(600); break; }
    }
    const save = page.locator('[data-testid="garage-save"]').first();
    await save.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await save.click({ timeout: 4000 }).catch(async () => { await save.evaluate((el) => el.click()); });
    await page.waitForTimeout(800);
    const afterWeight = (await page.locator('[data-testid="summary-weight"]').first().innerText().catch(() => '')).trim();
    const garageRole = page.locator('[data-testid="garage-role"]').first();
    console.log('role save: weight before/after =', beforeWeight, '/', afterWeight, '| garage-role =', (await garageRole.innerText().catch(() => '')).trim());
    await snap('11c-rolefit-saved');
  }
});

await step('cockpit categories', async () => {
  await clickTab('赛道内改装');
  await page.waitForTimeout(1200);
  for (const cat of ['handlebar', 'computer', 'mount']) {
    const tab = page.locator(`[data-testid="fit-category-${cat}"]`);
    if (!(await tab.count())) { console.log('cockpit: missing category tab', cat); continue; }
    await tab.click({ timeout: 4000 });
    await page.waitForTimeout(600);
    const items = page.locator(`[data-testid="fit-item-${cat}"]`);
    const n = await items.count();
    const names = [];
    for (let i = 0; i < n; i++) names.push((await items.nth(i).innerText()).replace(/\s+/g, ' ').slice(0, 40));
    console.log(`cockpit ${cat}: items =`, n, '|', names.join(' || '));
    const pick = n >= 2 ? items.nth(1) : items.first();
    if (n) { await pick.click({ timeout: 4000 }); await page.waitForTimeout(500); }
    await snap(`12-cockpit-${cat}`);
  }
  const cfg = (await page.locator('[data-testid="fitting-config"]').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200);
  console.log('cockpit config after picks =', cfg);
});

console.log('\n===== errors =====');
console.log(errors.length ? errors.slice(0, 15).join('\n') : 'none');
await browser.close();
