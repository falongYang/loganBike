// 动态探针（容错版）：独立访问 dev server（默认 5179），逐页截图 + 文本快照 + 控制台错误（只读，不启停服务）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/loganyang/teleagent/work/loganBike/node_modules/playwright');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5179';
const OUT = path.resolve('docs/acceptance/screens/round1');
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
  const loc = page.locator('uni-tabbar .uni-tabbar__label, .uni-tabbar__label').filter({ hasText: label }).first();
  if (await loc.count()) { await loc.click({ timeout: 4000 }); }
  else { await page.getByText(label, { exact: true }).last().click({ timeout: 4000 }); }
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
  const items = page.locator('[data-testid^="fit-item-"]');
  console.log('fit-item count =', await items.count());
  if (await items.count()) {
    await items.first().click({ timeout: 4000 });
    await page.waitForTimeout(1000);
    await snap('05-fitting-item');
  }
  const confirm = page.locator('[data-testid="fitting-confirm"]');
  if (await confirm.count()) { await confirm.click({ timeout: 4000 }); await page.waitForTimeout(800); await snap('05b-fitting-confirm'); }
});

await step('hud tab', async () => {
  await clickTab('骑行 HUD');
  await snap('06-hud');
  const t = page.locator('[data-testid="hud-toggle"]');
  console.log('hud-toggle count =', await t.count());
  if (await t.count()) { await t.click({ timeout: 4000 }); await page.waitForTimeout(2000); await snap('07-hud-running'); }
});

await step('role tab', async () => {
  await clickTab('角色');
  await snap('08-role');
});

console.log('\n===== errors =====');
console.log(errors.length ? errors.slice(0, 15).join('\n') : 'none');
await browser.close();
