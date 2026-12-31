const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4178';
const RESULTS_DIR = path.resolve(__dirname, '..', 'test-results');
const ACTION_TIMEOUT_MS = Number(process.env.E2E_ACTION_TIMEOUT_MS || 20_000);
const NAVIGATION_TIMEOUT_MS = Number(process.env.E2E_NAV_TIMEOUT_MS || 60_000);
const TEST_TIMEOUT_MS = Number(process.env.E2E_TIMEOUT_MS || 120_000);
const pageErrors = new WeakMap();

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
    await sleep(100);
  }

  const suffix = lastError ? `；最后错误：${lastError.message}` : '';
  throw new Error(`${message}（${timeout}ms 超时）${suffix}`);
}

function withTimeout(promise, timeout, name) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(`用例「${name}」超过 ${timeout}ms`);
      error.code = 'E2E_TEST_TIMEOUT';
      reject(error);
    }, timeout);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function normalizeText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function quotedAttribute(base, attribute, value) {
  const escaped = String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `${base}[${attribute}="${escaped}"]`;
}

function errorsFor(page) {
  return pageErrors.get(page) || [];
}

async function createPage(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(ACTION_TIMEOUT_MS);
  page.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT_MS);
  pageErrors.set(page, []);
  page.on('pageerror', (error) => {
    if (!/favicon.*404|404.*favicon/i.test(error.message)) {
      pageErrors.get(page).push(error);
    }
  });
  return page;
}

async function isSelected(locator) {
  const [pressed, selected] = await Promise.all([
    locator.getAttribute('aria-pressed'),
    locator.getAttribute('aria-selected'),
  ]);
  return pressed === 'true' || selected === 'true';
}

async function isEnabledAndVisible(locator) {
  if (!(await locator.isVisible())) return false;
  const [disabled, ariaDisabled] = await Promise.all([
    locator.getAttribute('disabled'),
    locator.getAttribute('aria-disabled'),
  ]);
  return disabled === null && ariaDisabled !== 'true';
}

async function firstVisible(locator) {
  const count = await locator.count();
  for (let index = 0; index < count; index += 1) {
    const item = locator.nth(index);
    if (await item.isVisible()) return item;
  }
  return null;
}

async function findAlternative(locator, idAttribute, excludedIds = []) {
  const count = await locator.count();
  for (let index = 0; index < count; index += 1) {
    const item = locator.nth(index);
    if (!(await isEnabledAndVisible(item)) || (await isSelected(item))) continue;
    const id = await item.getAttribute(idAttribute);
    if (id && excludedIds.includes(id)) continue;
    return item;
  }
  return null;
}

async function selectedId(page, selector, idAttribute) {
  const items = page.locator(selector);
  const count = await items.count();
  for (let index = 0; index < count; index += 1) {
    const item = items.nth(index);
    if ((await item.isVisible()) && (await isSelected(item))) {
      return item.getAttribute(idAttribute);
    }
  }
  return null;
}

async function assertSelection(locator, expected, label) {
  await poll(
    async () => (await isSelected(locator)) === expected,
    `${label}未变为${expected ? '选中' : '未选中'}状态`,
  );
}

async function readSummary(page) {
  const weight = page.locator('[data-testid="weight"]');
  const price = page.locator('[data-testid="price"]');
  await weight.waitFor({ state: 'visible' });
  await price.waitFor({ state: 'visible' });
  return {
    weight: normalizeText(await weight.innerText()),
    price: normalizeText(await price.innerText()),
  };
}

async function storageSnapshot(page) {
  return page.evaluate(() => {
    const entries = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      entries.push([key, localStorage.getItem(key)]);
    }
    return entries.sort(([left], [right]) => left.localeCompare(right));
  });
}

function assertHealthyStorage(snapshot) {
  assert.ok(Array.isArray(snapshot), 'localStorage 快照格式异常');
  for (const [key, value] of snapshot) {
    assert.equal(typeof key, 'string', 'localStorage 存在非字符串键');
    assert.equal(typeof value, 'string', `localStorage 键 ${key} 的值异常`);
  }
}

function assertNoNewErrors(page, previousCount) {
  const errors = errorsFor(page).slice(previousCount);
  assert.deepEqual(
    errors.map((error) => error.message),
    [],
    '操作过程中出现 pageerror',
  );
}

async function goToView(page, view) {
  const navigation = page.locator(`[data-view="${view}"]`).first();
  await navigation.waitFor({ state: 'visible' });
  await navigation.click();

  const markers = {
    workshop: '[data-frame-id]',
    paint: '[data-paint-zone]',
    fitting: '[data-wheel-id][data-axle="front"]',
  };
  await page.locator(markers[view]).first().waitFor({ state: 'visible' });
}

async function resetApp(page) {
  errorsFor(page).length = 0;
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-testid="bike-canvas"]').waitFor({ state: 'visible' });
  await goToView(page, 'workshop');
}

async function waitForStatus(page) {
  return poll(async () => {
    const statuses = page.locator('[role="status"]');
    const count = await statuses.count();
    for (let index = 0; index < count; index += 1) {
      const status = statuses.nth(index);
      if ((await status.isVisible()) && normalizeText(await status.innerText())) {
        return normalizeText(await status.innerText());
      }
    }
    return null;
  }, '保存后未出现可见的状态提示');
}

async function changeRange(locator, label) {
  assert.ok(locator, `未找到${label} range`);
  if (!(await isEnabledAndVisible(locator))) {
    console.log(`  SKIP ${label} range 已禁用`);
    return;
  }

  const before = await locator.inputValue();
  await locator.evaluate((element) => {
    const min = Number.isFinite(Number(element.min)) && element.min !== '' ? Number(element.min) : 0;
    const max = Number.isFinite(Number(element.max)) && element.max !== '' ? Number(element.max) : 100;
    const current = Number(element.value);
    const next = current < max ? max : min;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(element, String(next));
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
  assert.notEqual(await locator.inputValue(), before, `${label} range 的值未变化`);
}

async function buildFingerprint(page) {
  return {
    frame: await selectedId(page, '[data-frame-id]', 'data-frame-id'),
    groupset: await selectedId(page, '[data-groupset-id]', 'data-groupset-id'),
    front: await selectedId(
      page,
      '[data-wheel-id][data-axle="front"]',
      'data-wheel-id',
    ),
    rear: await selectedId(
      page,
      '[data-wheel-id][data-axle="rear"]',
      'data-wheel-id',
    ),
  };
}

async function dimensionsAreVisible(page) {
  const body = await page.locator('body').innerText();
  const dimensions = [
    ['气动', 'aero'],
    ['轻量', 'lightweight'],
    ['刚性', 'stiffness'],
    ['操控', 'handling'],
    ['舒适', 'comfort'],
  ];
  const allLabelsVisible = dimensions.every((labels) =>
    labels.some((label) => body.toLowerCase().includes(label.toLowerCase())),
  );
  return allLabelsVisible && /(?:差值|变化|delta|Δ|[+−-]\s*\d)/i.test(body);
}

async function testInitialPage(page) {
  await resetApp(page);
  const title = await page.title();
  assert.ok(title.includes('LOGAN'), `页面标题不包含 LOGAN：${title}`);

  const canvas = page.locator('[data-testid="bike-canvas"]').first();
  await canvas.waitFor({ state: 'visible' });
  const box = await canvas.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0, '3D canvas 尺寸必须大于 0');
  await sleep(250);
  assert.deepEqual(errorsFor(page).map((error) => error.message), [], '页面出现 pageerror');
}

async function testWorkshop(page) {
  await resetApp(page);
  const initialSummary = await readSummary(page);
  const initialGroupId = await selectedId(page, '[data-groupset-id]', 'data-groupset-id');
  const groupAlternative = await findAlternative(
    page.locator('[data-groupset-id]'),
    'data-groupset-id',
  );

  if (groupAlternative) {
    const groupId = await groupAlternative.getAttribute('data-groupset-id');
    await groupAlternative.click();
    const selectedGroup = page.locator(
      quotedAttribute('[data-groupset-id]', 'data-groupset-id', groupId),
    );
    await assertSelection(selectedGroup, true, '新套件');
    await poll(async () => {
      const current = await readSummary(page);
      return current.weight !== initialSummary.weight || current.price !== initialSummary.price;
    }, '切换套件后重量和价格均未变化');
    if (initialGroupId && initialGroupId !== groupId) {
      const previous = page.locator(
        quotedAttribute('[data-groupset-id]', 'data-groupset-id', initialGroupId),
      );
      await assertSelection(previous, false, '原套件');
    }
  } else {
    console.log('  SKIP 没有可用的非当前套件');
  }

  const beforeFrameBody = await page.locator('body').innerText();
  const initialFrameId = await selectedId(page, '[data-frame-id]', 'data-frame-id');
  const frameAlternative = await findAlternative(page.locator('[data-frame-id]'), 'data-frame-id');
  if (frameAlternative) {
    const frameId = await frameAlternative.getAttribute('data-frame-id');
    const frameName = normalizeText(await frameAlternative.innerText());
    assert.ok(frameName, '新车架名称不能为空');
    await frameAlternative.click();
    const selectedFrame = page.locator(quotedAttribute('[data-frame-id]', 'data-frame-id', frameId));
    await assertSelection(selectedFrame, true, '新车架');
    assert.notEqual(frameId, initialFrameId, '换车架后当前车架名称/标识未变化');
    await poll(
      async () => (await page.locator('body').innerText()) !== beforeFrameBody,
      '换车架后名称或汇总未变化',
    );
  } else {
    console.log('  SKIP 没有可用的非当前车架');
  }

  const beforeStorage = await storageSnapshot(page);
  assertHealthyStorage(beforeStorage);
  const previousErrorCount = errorsFor(page).length;
  const frontSelector = '[data-wheel-id][data-axle="front"]';
  const rearSelector = '[data-wheel-id][data-axle="rear"]';
  const initialRearId = await selectedId(page, rearSelector, 'data-wheel-id');
  const frontAlternative = await findAlternative(page.locator(frontSelector), 'data-wheel-id');

  if (frontAlternative) {
    const frontId = await frontAlternative.getAttribute('data-wheel-id');
    await frontAlternative.click();
    const selectedFront = page.locator(quotedAttribute(frontSelector, 'data-wheel-id', frontId));
    await assertSelection(selectedFront, true, '前轮组');
    assert.equal(
      await selectedId(page, rearSelector, 'data-wheel-id'),
      initialRearId,
      '更换前轮不应影响后轮',
    );

    const rearAlternative = await findAlternative(
      page.locator(rearSelector),
      'data-wheel-id',
      [frontId],
    );
    if (rearAlternative) {
      const rearId = await rearAlternative.getAttribute('data-wheel-id');
      await rearAlternative.click();
      const selectedRear = page.locator(quotedAttribute(rearSelector, 'data-wheel-id', rearId));
      await assertSelection(selectedRear, true, '后轮组');
      assert.notEqual(rearId, frontId, '前后轮应能选择不同轮组');
      assert.equal(
        await selectedId(page, frontSelector, 'data-wheel-id'),
        frontId,
        '更换后轮不应影响前轮',
      );
    } else {
      console.log('  SKIP 没有与前轮不同的可用后轮组');
    }
  } else {
    console.log('  SKIP 没有可用的非当前前轮组');
  }

  assertHealthyStorage(await storageSnapshot(page));
  assertNoNewErrors(page, previousErrorCount);
}

async function testPaint(page) {
  await resetApp(page);
  await goToView(page, 'paint');

  const zoneAlternative = await findAlternative(
    page.locator('[data-paint-zone]'),
    'data-paint-zone',
  );
  const zone = zoneAlternative || (await firstVisible(page.locator('[data-paint-zone]')));
  assert.ok(zone, '涂装工坊没有可选分区');
  const zoneId = await zone.getAttribute('data-paint-zone');
  await zone.click();
  const selectedZone = page.locator(quotedAttribute('[data-paint-zone]', 'data-paint-zone', zoneId));
  await assertSelection(selectedZone, true, '涂装分区');

  const colorAlternative = await findAlternative(page.locator('[data-color]'), 'data-color');
  if (colorAlternative) {
    const colorId = await colorAlternative.getAttribute('data-color');
    const beforeColorStorage = await storageSnapshot(page);
    await colorAlternative.click();
    let selectedColor = page.locator(quotedAttribute('[data-color]', 'data-color', colorId));
    await assertSelection(selectedColor, true, '色卡');
    const afterColorStorage = await storageSnapshot(page);
    assertHealthyStorage(afterColorStorage);

    const persistedImmediately =
      JSON.stringify(beforeColorStorage) !== JSON.stringify(afterColorStorage);
    if (persistedImmediately) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await goToView(page, 'paint');
      const reloadedZone = page.locator(
        quotedAttribute('[data-paint-zone]', 'data-paint-zone', zoneId),
      );
      await reloadedZone.click();
      await assertSelection(reloadedZone, true, '重载后的涂装分区');
      selectedColor = page.locator(quotedAttribute('[data-color]', 'data-color', colorId));
      await assertSelection(selectedColor, true, '重载后的色卡');
    }
  } else {
    console.log('  SKIP 没有可用的非当前色卡');
  }

  const gradientRange = await firstVisible(page.locator('[data-paint-range="gradient"]'));
  await changeRange(gradientRange, '渐变');
  const angleRange =
    (await firstVisible(page.locator('[data-paint-range="angle1"]'))) ||
    (await firstVisible(page.locator('[data-paint-range*="angle"]')));
  await changeRange(angleRange, '角度');

  const crackle = page.locator('[data-material="crackle"]').first();
  await crackle.click();
  await assertSelection(crackle, true, '冰裂材质');
  const matte = page.locator('[data-finish="matte"]').first();
  await matte.click();
  await assertSelection(matte, true, '哑光漆面');
  const triple = page.locator('[data-split="triple"]').first();
  await triple.click();
  await assertSelection(triple, true, '三拼模式');

  await page.locator('[data-action="save-build"]').click();
  await waitForStatus(page);
}

async function testFitting(page) {
  await resetApp(page);
  await goToView(page, 'fitting');
  const frontSelector = '[data-wheel-id][data-axle="front"]';
  const originalFrontId = await selectedId(page, frontSelector, 'data-wheel-id');
  const originalSummary = await readSummary(page);
  const frontAlternative = await findAlternative(page.locator(frontSelector), 'data-wheel-id');

  if (!frontAlternative) {
    console.log('  SKIP 赛道内没有可用的非当前前轮组');
    await goToView(page, 'workshop');
    return;
  }

  assert.ok(originalFrontId, '赛道内改装前应有已选前轮');
  const candidateId = await frontAlternative.getAttribute('data-wheel-id');
  await frontAlternative.click();
  await poll(() => dimensionsAreVisible(page), '换前轮后五维差值不可见');

  await page.locator('[data-action="cancel-fit"]').click();
  await poll(
    async () => (await selectedId(page, frontSelector, 'data-wheel-id')) === originalFrontId,
    '取消改装后前轮未回滚',
  );
  assert.deepEqual(await readSummary(page), originalSummary, '取消改装后重量/价格未回滚');

  const candidate = page.locator(quotedAttribute(frontSelector, 'data-wheel-id', candidateId));
  await candidate.click();
  await poll(() => dimensionsAreVisible(page), '重新换装后五维差值不可见');
  await page.locator('[data-action="confirm-fit"]').click();
  await poll(
    async () => (await selectedId(page, frontSelector, 'data-wheel-id')) === candidateId,
    '确认安装后前轮未更新',
  );

  await goToView(page, 'workshop');
  await page.locator('[data-testid="bike-canvas"]').waitFor({ state: 'visible' });
}

async function mutateSavedState(page) {
  const candidates = [
    ['[data-groupset-id]', 'data-groupset-id'],
    ['[data-frame-id]', 'data-frame-id'],
    ['[data-wheel-id][data-axle="front"]', 'data-wheel-id'],
  ];

  for (const [selector, idAttribute] of candidates) {
    const alternative = await findAlternative(page.locator(selector), idAttribute);
    if (!alternative) continue;
    const id = await alternative.getAttribute(idAttribute);
    await alternative.click();
    const selected = page.locator(quotedAttribute(selector, idAttribute, id));
    await assertSelection(selected, true, '载入前修改的配置');
    return true;
  }
  return false;
}

async function testSavedBuilds(page) {
  await resetApp(page);
  const savedFingerprint = await buildFingerprint(page);
  assert.ok(Object.values(savedFingerprint).some(Boolean), '保存前未找到当前配置');

  await page.locator('[data-action="save-build"]').click();
  await waitForStatus(page);
  const firstSaved = await firstVisible(page.locator('[data-load-build]'));
  assert.ok(firstSaved, '保存后已保存列表为空');
  const savedId = await firstSaved.getAttribute('data-load-build');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await goToView(page, 'workshop');
  const persistedSaved = await firstVisible(page.locator('[data-load-build]'));
  assert.ok(persistedSaved, '页面 reload 后已保存列表为空');
  const loadButton = savedId
    ? page.locator(quotedAttribute('[data-load-build]', 'data-load-build', savedId)).first()
    : persistedSaved;
  await loadButton.waitFor({ state: 'visible' });

  if (!(await mutateSavedState(page))) {
    console.log('  SKIP 没有可用于区分载入前后的替代配置');
  }
  await loadButton.click();
  await poll(async () => {
    const current = await buildFingerprint(page);
    return JSON.stringify(current) === JSON.stringify(savedFingerprint);
  }, '载入方案后配置未恢复');
}

async function assertNoDocumentOverflow(page, label) {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: Math.max(
      document.documentElement.scrollWidth,
      document.body ? document.body.scrollWidth : 0,
    ),
  }));
  assert.ok(
    dimensions.scrollWidth <= dimensions.clientWidth + 1,
    `${label}存在横向 document overflow：${dimensions.scrollWidth} > ${dimensions.clientWidth}`,
  );
}

async function testResponsiveAndScreenshots(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await resetApp(page);
  await assertNoDocumentOverflow(page, '390×844 装车工坊');

  for (const view of ['paint', 'fitting', 'workshop']) {
    await goToView(page, view);
    await assertNoDocumentOverflow(page, `390×844 ${view}`);
  }
  await page.screenshot({ path: path.join(RESULTS_DIR, 'mobile.png') });

  await page.setViewportSize({ width: 1440, height: 900 });
  await goToView(page, 'workshop');
  await page.locator('[data-testid="bike-canvas"]').waitFor({ state: 'visible' });
  await assertNoDocumentOverflow(page, '1440×900 装车工坊');
  await page.screenshot({ path: path.join(RESULTS_DIR, 'desktop.png') });
}

const tests = [
  ['页面打开与 3D canvas', testInitialPage],
  ['装车工坊配置联动', testWorkshop],
  ['涂装工坊与保存提示', testPaint],
  ['赛道内改装确认与回滚', testFitting],
  ['已保存方案载入与持久化', testSavedBuilds],
  ['移动适配、主要导航与截图', testResponsiveAndScreenshots],
];

async function main() {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  let browser;
  let failures = 0;

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    let page = await createPage(context);

    for (const [name, test] of tests) {
      const startedAt = Date.now();
      try {
        await withTimeout(test(page), TEST_TIMEOUT_MS, name);
        console.log(`PASS ${name} (${Date.now() - startedAt}ms)`);
      } catch (error) {
        failures += 1;
        console.log(`FAIL ${name}`);
        console.error(String(error.stack || error).replace(/^/gm, '  '));
        if (error.code === 'E2E_TEST_TIMEOUT') {
          await page.close().catch(() => {});
          page = await createPage(context);
        }
      }
    }
  } finally {
    if (browser) await browser.close();
  }

  console.log(`E2E 完成：${tests.length - failures} 通过，${failures} 失败`);
  process.exitCode = failures > 0 ? 1 : 0;
}

main().catch((error) => {
  console.log('FAIL 测试运行器');
  console.error(String(error.stack || error).replace(/^/gm, '  '));
  process.exitCode = 1;
});
