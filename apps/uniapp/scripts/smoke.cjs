// uni-app H5 smoke 验收脚本（写法风格参照根仓库 tests/e2e.cjs）
// 运行前提：npm run dev:h5 已在 127.0.0.1:5179 起服务。
// 断言：页面标题出现、四个业务 tab 均可点击切换、装车页出现车架选项按钮、3D canvas 元素存在。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5179';
const ACTION_TIMEOUT_MS = Number(process.env.SMOKE_ACTION_TIMEOUT_MS || 20_000);
const RESULTS_DIR = path.resolve(__dirname, '..', 'test-results');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function poll(check, message, timeout = ACTION_TIMEOUT_MS) {
  const deadline = Date.now() + timeout;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const result = await check();
      if (result) return result;
    } catch (error) {
      lastError = error;
    }
    await sleep(200);
  }
  const suffix = lastError ? `；最后错误：${lastError.message}` : '';
  throw new Error(`${message}（${timeout}ms 超时）${suffix}`);
}

// 四个业务 tab：文字 → 目标页 data-testid 标记 → 期望出现在标题中的关键词
const TABS = [
  { label: '装车工坊', marker: 'page-workshop', titlePart: '装车工坊' },
  { label: '涂装工坊', marker: 'page-paint', titlePart: '涂装工坊' },
  { label: '赛道内改装', marker: 'page-fitting', titlePart: '赛道内改装' },
  { label: '骑行 HUD', marker: 'page-hud', titlePart: '骑行 HUD' }
];

(async () => {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const results = [];
  const pageErrors = [];

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on('pageerror', (error) => pageErrors.push(`pageerror: ${error.message}`));

  const record = (name, ok, detail = '') => {
    results.push({ name, ok: Boolean(ok), detail });
    console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
  };

  try {
    // ── 断言 1：dev 服务可达且页面标题出现（uni-app 会以页面级标题覆盖 document.title）──
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    const title = await poll(
      async () => {
        const value = await page.title();
        return value.includes('LOGAN BIKE') || value.includes('装车工坊') ? value : null;
      },
      '页面标题应包含 LOGAN BIKE 或页面标题「装车工坊」'
    );
    record('页面标题出现', true, `title="${title}"`);

    // ── 断言 2：四个业务 tab 均可点击切换 ──
    for (const tab of TABS) {
      const tabLabel = page.locator('.uni-tabbar__label', { hasText: tab.label }).first();
      await tabLabel.click({ timeout: ACTION_TIMEOUT_MS });
      await poll(
        async () => {
          const marker = await page.locator(`[data-testid="${tab.marker}"]`).count();
          const currentTitle = await page.title();
          return marker > 0 && currentTitle.includes(tab.titlePart);
        },
        `tab「${tab.label}」应可点击切换（标记 ${tab.marker} + 标题含「${tab.titlePart}」）`
      );
      record(`tab 切换：${tab.label}`, true);
    }

    // ── 断言 3：装车页出现车架选项按钮 ──
    await page.locator('.uni-tabbar__label', { hasText: '装车工坊' }).first().click({ timeout: ACTION_TIMEOUT_MS });
    const frameCount = await poll(
      async () => {
        const count = await page.locator('[data-testid="frame-option"]').count();
        return count >= 6 ? count : null;
      },
      '装车页应出现车架选项按钮（≥6 个）'
    );
    record('装车页车架选项按钮出现', true, `count=${frameCount}`);

    // ── 断言 4：3D canvas 元素存在（bikeScene 标记 data-testid=bike-canvas）──
    await poll(
      async () => {
        const canvas = page.locator('canvas[data-testid="bike-canvas"]');
        return (await canvas.count()) > 0 && (await canvas.first().boundingBox()) !== null;
      },
      '3D canvas 元素（data-testid=bike-canvas）应存在且可见'
    );
    record('3D canvas 元素存在', true);

    // ── 断言 5：fitting 页天气按钮存在且点击后 HUD 环境文案变化（F-FITTING-001）──
    await page.locator('.uni-tabbar__label', { hasText: '赛道内改装' }).first().click({ timeout: ACTION_TIMEOUT_MS });
    const weatherBtnCount = await poll(
      async () => {
        const count = await page.locator('[data-testid^="fitting-weather-"]').count();
        return count === 3 ? count : null;
      },
      '改装页应出现 3 个天气场景按钮'
    );
    await page.locator('[data-testid="fitting-weather-rain"]').click({ timeout: ACTION_TIMEOUT_MS });
    await page.locator('.uni-tabbar__label', { hasText: '骑行 HUD' }).first().click({ timeout: ACTION_TIMEOUT_MS });
    const weatherText = await poll(
      async () => {
        const text = await page.locator('[data-testid="hud-weather-text"]').first().textContent();
        return text && text.includes('雨') ? text : null;
      },
      '改装页切换雨夜后 HUD 环境卡应显示雨天文案'
    );
    record('fitting 天气切换同步 HUD 环境文案', true, `buttons=${weatherBtnCount} weatherText="${weatherText}"`);

    // ── 断言 6：HUD 页开始骑行后遥测数字出现（F-HUD-001/002）──
    await page.keyboard.down('ArrowUp');
    const speedText = await poll(
      async () => {
        const text = await page.locator('[data-testid="hud-speed"]').first().textContent();
        const speed = Number(text);
        return Number.isFinite(speed) && speed > 3 ? text : null;
      },
      '按住 ↑ 加速后遥测速度应大于 3 km/h'
    );
    await page.keyboard.up('ArrowUp');
    record('HUD 骑行遥测数字出现', true, `speed=${speedText} km/h`);

    // ── 断言 7：几何对比表格行数=6（F-WORKSHOP-002）──
    await page.locator('.uni-tabbar__label', { hasText: '装车工坊' }).first().click({ timeout: ACTION_TIMEOUT_MS });
    const geoRows = await poll(
      async () => {
        const count = await page.locator('[data-testid="geo-row"]').count();
        return count === 6 ? count : null;
      },
      '几何对比表应包含 6 行车架数据'
    );
    record('几何对比表行数=6', true, `rows=${geoRows}`);
  } catch (error) {
    record('未通过', false, error.message);
  } finally {
    await browser.close();
  }

  if (pageErrors.length > 0) {
    console.log('\n页面脚本错误:');
    for (const item of pageErrors) console.log(`  ${item}`);
  }

  const report = {
    baseUrl: BASE_URL,
    ranAt: new Date().toISOString(),
    pageErrors,
    results
  };
  fs.writeFileSync(path.join(RESULTS_DIR, 'smoke-report.json'), JSON.stringify(report, null, 2));

  const failed = results.filter((item) => !item.ok);
  console.log(`\nsmoke 结果：${results.length - failed.length}/${results.length} 通过`);
  assert.equal(failed.length, 0, `存在未通过断言：${failed.map((item) => item.name).join('、')}`);
  assert.equal(pageErrors.length, 0, '页面存在未捕获脚本错误');
})().catch((error) => {
  console.error(`smoke 失败：${error.message}`);
  process.exitCode = 1;
});
