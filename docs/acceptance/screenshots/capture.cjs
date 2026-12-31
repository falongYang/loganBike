const { chromium } = require('/Users/loganyang/teleagent/work/loganBike/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto('http://127.0.0.1:5179', { waitUntil: 'networkidle', timeout: 60000 }).catch(e => errors.push('goto: ' + e.message));
  await page.waitForTimeout(2500);
  const tabs = ['装车工坊','涂装工坊','赛道内改装','骑行 HUD','角色'];
  for (let i = 0; i < tabs.length; i++) {
    const label = page.locator('.uni-tabbar__label', { hasText: tabs[i] }).first();
    if (await label.count()) { await label.click().catch(()=>{}); await page.waitForTimeout(1500); }
    const title = await page.title();
    const mark = await page.locator('[data-testid^="page-"]').first().getAttribute('data-testid').catch(()=>null);
    console.log(i, tabs[i], '| title:', title, '| page:', mark);
    await page.screenshot({ path: `docs/acceptance/screenshots/baseline-${i}-${tabs[i].replace(/\s/g,'')}.png` });
  }
  console.log('errors:', JSON.stringify(errors.slice(0,10)));
  await browser.close();
})();
