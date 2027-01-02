// workshop / paint 数据功能静态接线与样式硬规则单测（vitest；不渲染 SFC，只做源码级断言）
// 运行：cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts tests/workshop-data.test.ts
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

function readSrc(rel: string): string {
  return readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8');
}

const workshop = readSrc('pages/workshop/workshop.vue');
const paint = readSrc('pages/paint/paint.vue');
const textarea = readSrc('components/WorkshopExportTextarea.vue');
const select = readSrc('components/WorkshopGarageSelect.vue');
const exportTs = readSrc('features/dataExport.ts');
const undoTs = readSrc('features/undo.ts');
const garageTs = readSrc('features/garageExtras.ts');

const workshopTemplate = workshop.split('<script')[0];
const paintTemplate = paint.split('<script')[0];
const workshopScript = /<script[^>]*>([\s\S]*?)<\/script>/.exec(workshop)![1];
const paintScript = /<script[^>]*>([\s\S]*?)<\/script>/.exec(paint)![1];

function styleBlocks(sfc: string): string {
  return Array.from(sfc.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g))
    .map((match) => match[1])
    .join('\n');
}

describe('F-NEW-003 方案导出 UI 接线（workshop.vue）', () => {
  it('四个导出/导入入口 testid 齐全并绑定处理函数', () => {
    for (const [testid, handler] of [
      ['workshop-export-json', 'exportJson'],
      ['workshop-import-json', 'openImportJson'],
      ['workshop-export-card', 'exportSpecCard'],
      ['workshop-export-text', 'exportTextManifest']
    ]) {
      expect(workshopTemplate).toContain(`data-testid="${testid}"`);
      const tag = workshopTemplate.slice(workshopTemplate.indexOf(`data-testid="${testid}"`));
      expect(tag.slice(0, 300)).toContain(`@click="${handler}"`);
    }
  });

  it('JSON 导出/导入弹窗：完整状态、行内错误、再导入还原并记为一步', () => {
    for (const testid of [
      'workshop-json-modal',
      'workshop-json-textarea',
      'workshop-json-error',
      'workshop-json-cancel',
      'workshop-import-json-apply',
      'workshop-export-json-copy'
    ]) {
      expect(workshopTemplate).toContain(`data-testid="${testid}"`);
    }
    expect(workshopTemplate).toMatch(/data-testid="workshop-json-error"[^>]*role="alert"/);
    expect(workshopScript).toContain("import {");
    expect(workshopScript).toContain("from '../../features/dataExport'");
    expect(workshopScript).toContain('exportBuildJson({');
    expect(workshopScript).toContain('parseBuildExport(');
    expect(workshopScript).toContain("appUndoHistory.runAsStep('JSON 导入'");
    expect(workshopScript).toContain('applyBuildState(appStore, result.state)');
    expect(workshopScript).toContain('jsonError.value = result.error');
    // exportJson 先复制剪贴板，再打开弹窗展示完整 JSON
    const exportFn = workshopScript.slice(workshopScript.indexOf('async function exportJson'));
    expect(exportFn.slice(0, 600)).toContain('copyTextWithFallback');
    expect(exportFn.slice(0, 600)).toContain('jsonOpen.value = true');
  });

  it('规格卡 PNG 与文本清单：Canvas 绘制当前摘要 + 剪贴板回退文本框', () => {
    expect(exportTs).toContain('export function drawSpecCard');
    expect(exportTs).toContain("canvas.toDataURL('image/png')");
    expect(exportTs).toContain('LOGAN');
    expect(exportTs).toContain('watermark · LOGAN');
    expect(exportTs).toContain("navigator.clipboard?.writeText");
    expect(exportTs).toContain("document.execCommand('copy')");
    expect(exportTs).toContain('export function buildTextManifest');
    expect(exportTs).toContain('整车重量');
    expect(exportTs).toContain('参考总价');

    expect(workshopScript).toContain('exportSpecCardPng({');
    expect(workshopScript).toContain('buildTextManifest(');
    expect(workshopScript).toContain('copyTextWithFallback(text)');
    expect(workshopScript).toContain('textFallbackOpen.value = true');
    expect(workshopTemplate).toContain('data-testid="workshop-text-modal"');
    expect(workshopTemplate).toContain('data-testid="workshop-text-output"');
    expect(workshopTemplate).toContain('data-testid="workshop-text-close"');
  });
});

describe('F-NEW-008 撤销/重做 UI 接线（workshop + paint）', () => {
  it('workshop：undo-btn / redo-btn 带 aria-label、disabled 与点击处理', () => {
    for (const [testid, handler, canFlag] of [
      ['undo-btn', 'doUndo', '!canUndo'],
      ['redo-btn', 'doRedo', '!canRedo']
    ]) {
      expect(workshopTemplate).toContain(`data-testid="${testid}"`);
      const start = workshopTemplate.indexOf(`data-testid="${testid}"`);
      const tag = workshopTemplate.slice(Math.max(0, start - 200), start + 400);
      expect(tag).toContain(`:disabled="${canFlag}"`);
      expect(tag).toContain('aria-label=');
      expect(tag).toContain(`@click="${handler}"`);
    }
    expect(workshopScript).toContain("from '../../features/undo'");
    expect(workshopScript).toContain('handleUndoKeydown(event, appUndoHistory)');
    expect(workshopScript).toContain('appUndoHistory.onChange(');
    expect(workshopScript).toContain('offHistoryChange()');
    expect(workshopScript).toContain('appUndoHistory.undo()');
    expect(workshopScript).toContain('appUndoHistory.redo()');
    // 方案载入记为一步
    expect(workshopScript).toContain("appUndoHistory.runAsStep('方案载入'");
  });

  it('paint：追加撤销/重做按钮接线，不改既有 F-PAINT 功能', () => {
    expect(paintTemplate).toContain('data-testid="undo-btn"');
    expect(paintTemplate).toContain('data-testid="redo-btn"');
    expect(paintTemplate).toContain(':disabled="!canUndo"');
    expect(paintTemplate).toContain(':disabled="!canRedo"');
    expect(paintScript).toContain('handleUndoKeydown(event, appUndoHistory)');
    expect(paintScript).toContain('appUndoHistory.undo()');
    expect(paintScript).toContain('appUndoHistory.redo()');
    expect(paintScript).toContain("window.addEventListener('keydown', handlePaintKeydown)");
    expect(paintScript).toContain("window.removeEventListener('keydown', handlePaintKeydown)");
    expect(paintScript).toMatch(/import { onHide, onReady, onShow } from '@dcloudio\/uni-app'/);
    expect(paintScript).toContain('offHistoryChange()');
    // 既有 F-PAINT 能力与 testid 保留
    for (const existing of ['paint-save-name', 'paint-save', 'paint-reset', 'paint-hex', 'paint-hex-apply', 'paint-tab-color', 'paint-tab-design', 'paint-tab-logo']) {
      expect(paintTemplate).toContain(`data-testid="${existing}"`);
    }
    expect(paintTemplate).toMatch(/data-testid="paint-save-name"[\s\S]{0,300}(maxlength="40"|:maxlength="40")/);
  });

  it('undo 核心：上限 30、微任务合并、输入框聚焦不拦截', () => {
    expect(undoTs).toContain('UNDO_HISTORY_LIMIT = 30');
    expect(undoTs).toContain('createUndoHistory');
    expect(undoTs).toContain('runAsStep');
    expect(undoTs).toContain('appUndoHistory');
    expect(undoTs).toContain("tag === 'INPUT' || tag === 'TEXTAREA'");
    expect(undoTs).toContain('store.setFrame(state.frameId)');
    expect(undoTs).toContain("store.setWheel('front', state.frontWheelId)");
    expect(undoTs).toContain("store.setWheel('rear', state.rearWheelId)");
    expect(undoTs).toContain('store.setGroupSet(state.groupsetId)');
    expect(undoTs).toContain('store.setPaint({ ...state.paint })');
  });
});

describe('F-NEW-009 分享链接粘贴导入 UI 接线', () => {
  it('入口与弹窗 testid 齐全，三形态解析、行内报错、Esc/取消关闭', () => {
    for (const testid of [
      'share-import-open',
      'share-import-modal',
      'share-import-input',
      'share-import-error',
      'share-import-cancel',
      'share-import-apply'
    ]) {
      expect(workshopTemplate).toContain(`data-testid="${testid}"`);
    }
    expect(workshopTemplate).toMatch(/data-testid="share-import-error"[^>]*role="alert"/);
    expect(workshopScript).toContain('parseShareImport(');
    expect(workshopScript).toContain('shareImportError.value = result.error');
    expect(workshopScript).toContain("appUndoHistory.runAsStep('分享链接导入'");
    expect(workshopScript).toContain('applyBuildState(appStore, result.state)');
    // Esc 关闭弹窗（在撤销快捷键处理之前）
    const keydown = workshopScript.slice(workshopScript.indexOf('function handleWindowKeydown'));
    expect(keydown.slice(0, 700)).toContain("event.key === 'Escape'");
    expect(keydown.slice(0, 700)).toContain('closeShareImport()');
    expect(keydown.slice(0, 700)).toContain('closeJsonPanel()');
    // 取消按钮
    expect(workshopTemplate).toMatch(/data-testid="share-import-cancel"[\s\S]{0,120}@click="closeShareImport"/);
    // 三形态解析纯函数
    expect(exportTs).toContain('export function parseShareImport');
    expect(exportTs).toContain('decodeBuildState');
    expect(exportTs).toContain('SHARE_HASH_PREFIX');
  });
});

describe('F-NEW-010 车库管理增强 UI 接线', () => {
  it('排序 / 筛选下拉绑定纯函数与选项', () => {
    expect(workshopTemplate).toContain('data-testid="garage-sort"');
    expect(workshopTemplate).toContain('data-testid="garage-filter"');
    expect(workshopScript).toContain('sortSavedBuilds(filterSavedBuilds(garage.value, garageFilter.value), garageSort.value)');
    expect(workshopScript).toContain('GARAGE_SORT_OPTIONS');
    expect(workshopScript).toContain('availableGarageFrames(garage.value)');
    expect(garageTs).toContain("'time-desc'");
    expect(garageTs).toContain("'time-asc'");
    expect(garageTs).toContain("'name-asc'");
    expect(garageTs).toContain("'name-desc'");
    // 空筛选提示
    expect(workshopTemplate).toContain('data-testid="garage-empty-filtered"');
  });

  it('行内重命名：输入控件、回车/失焦提交、保存按钮、40 字上限', () => {
    expect(workshopTemplate).toContain('data-testid="garage-rename"');
    expect(workshopTemplate).toContain('data-testid="garage-rename-input"');
    expect(workshopTemplate).toContain('data-testid="garage-rename-save"');
    expect(workshopTemplate).toMatch(/data-testid="garage-rename-input"[\s\S]{0,260}:maxlength="40"/);
    expect(workshopTemplate).toContain('@commit="commitRename(item.id)"');
    const renameFn = workshopScript.slice(workshopScript.indexOf('function commitRename'));
    expect(renameFn.slice(0, 700)).toContain('renameGarageBuild(');
    expect(renameFn.slice(0, 700)).toContain('refreshGarage()');
    expect(garageTs).toContain('GARAGE_STORAGE_KEY');
    expect(garageTs).toContain('logan-cycling-builds-v1');
    expect(workshopScript).toContain('installGarageEnhancements(appStore)');
    expect(workshopScript).toContain('getGarageBuilds(appStore)');
  });

  it('删除两步确认或取消：不直接删除，确认才调用 deleteBuild', () => {
    expect(workshopTemplate).toContain('data-testid="garage-delete"');
    expect(workshopTemplate).toContain('data-testid="garage-delete-confirm"');
    expect(workshopTemplate).toContain('data-testid="garage-delete-cancel"');
    const deleteBtn = workshopTemplate.slice(workshopTemplate.indexOf('data-testid="garage-delete"'));
    expect(deleteBtn.slice(0, 250)).toContain('@click="askDelete(item.id)"');
    expect(workshopTemplate).not.toContain('@click="deleteGarage');
    const confirmFn = workshopScript.slice(workshopScript.indexOf('function confirmDelete'));
    expect(confirmFn.slice(0, 500)).toContain('appStore.deleteBuild(id)');
    expect(confirmFn.slice(0, 500)).toContain('refreshGarage()');
    const askFn = workshopScript.slice(workshopScript.indexOf('function askDelete'));
    expect(askFn.slice(0, 300)).toContain('pendingDeleteId');
    expect(askFn.slice(0, 300)).not.toContain('deleteBuild');
  });

  it('既有车库能力保留：载入 / 兼容标记 / 时间 / 车架名 / 保存 / 分享', () => {
    for (const existing of [
      'garage-save',
      'share-link',
      'garage-load',
      'garage-name',
      'garage-time',
      'garage-compat-mark',
      'garage-item',
      'page-workshop'
    ]) {
      expect(workshopTemplate).toContain(`data-testid="${existing}"`);
    }
    expect(workshopTemplate).toContain('data-testid="garage-frame"');
    expect(workshopScript).toContain('appStore.loadBuild(id)');
  });
});

describe('F-DATA-001 / F-DATA-003 命名输入与本地车库回读', () => {
  it('workshop 方案命名输入（maxlength 40）并用于保存与导出', () => {
    expect(workshopTemplate).toContain('data-testid="build-name"');
    expect(workshopTemplate).toMatch(/data-testid="build-name"[\s\S]{0,220}:maxlength="40"/);
    expect(workshopScript).toContain('onBuildNameInput');
    expect(workshopScript).toContain('resolveBuildName(buildNameDraft.value');
    expect(workshopScript).toContain('appStore.saveBuild(currentBuildName())');
    // 导出携带命名
    expect(workshopScript).toContain('name: currentBuildName()');
    // 载入/删除后刷新车库与计数
    expect(workshopScript).toContain('garage.value = getGarageBuilds(appStore)');
  });

  it('paint 页命名输入保持（paint-save-name maxlength 40）', () => {
    expect(paintTemplate).toContain('data-testid="paint-save-name"');
    expect(paintScript).toContain('resolveBuildName');
    expect(paintScript).toContain('appStore.saveBuild(');
  });
});

describe('视觉硬规则（静态扫描新增样式与相关组件）', () => {
  const css = [
    ['workshop.vue', styleBlocks(workshop)],
    ['paint.vue', styleBlocks(paint)],
    ['WorkshopExportTextarea.vue', styleBlocks(textarea)],
    ['WorkshopGarageSelect.vue', styleBlocks(select)]
  ] as const;

  it('font-size 不小于 20rpx', () => {
    for (const [name, block] of css) {
      const sizes = Array.from(block.matchAll(/font-size\s*:\s*([0-9.]+)(rpx|px)/g));
      for (const match of sizes) {
        const value = Number(match[1]);
        if (match[2] === 'rpx') {
          expect(value, `${name}: font-size ${match[0]}`).toBeGreaterThanOrEqual(20);
        }
      }
    }
  });

  it('border-radius 只用白名单取值', () => {
    const allowed = new Set(['8rpx', '12rpx', '16rpx', '20rpx', '28rpx', '32rpx', '50%', '999rpx', '4px', '6px', '8px', '10px', '14px']);
    for (const [name, block] of css) {
      for (const match of block.matchAll(/border-radius\s*:\s*([^;]+);/g)) {
        const value = match[1].trim();
        expect(allowed.has(value), `${name}: border-radius ${value}`).toBe(true);
      }
    }
  });

  it('box-shadow 必须含 var(--lb-e1..e4)', () => {
    for (const [name, block] of css) {
      for (const match of block.matchAll(/box-shadow\s*:\s*([^;]+);/g)) {
        const value = match[1].trim();
        if (value === 'none') continue;
        expect(value, `${name}: box-shadow ${value}`).toMatch(/var\(--lb-e[1-4]\)/);
      }
    }
  });

  it('transition / animation 时长仅 120/180/300/500ms 且使用 var(--lb-ease-out)（无声明 easing 时由简写继承规则约束）', () => {
    for (const [name, block] of css) {
      for (const match of block.matchAll(/(?:transition|animation)(?:-duration)?\s*:\s*([^;]+);/g)) {
        const value = match[1].trim();
        const durations = Array.from(value.matchAll(/(\d+)ms/g)).map((m) => Number(m[1]));
        for (const duration of durations) {
          expect([120, 180, 300, 500], `${name}: ${value}`).toContain(duration);
        }
        if (value !== 'none' && /\d+ms/.test(value)) {
          expect(value, `${name}: ${value}`).toContain('var(--lb-ease-out)');
        }
      }
    }
  });

  it('不出现禁用色值', () => {
    for (const [name, source] of [
      ['workshop.vue', workshop],
      ['paint.vue', paint],
      ['WorkshopExportTextarea.vue', textarea],
      ['WorkshopGarageSelect.vue', select]
    ] as const) {
      const lower = source.toLowerCase();
      for (const forbidden of ['#ee443a', '#ff625a', '#ff756e', '#8fb8e8']) {
        expect(lower.includes(forbidden), `${name} contains ${forbidden}`).toBe(false);
      }
    }
  });

  it('新增可点控件具备 :active 与 :focus-visible（全局检查按钮类样式）', () => {
    const workshopCss = styleBlocks(workshop);
    // 新增的撤销/重做、导出按钮复用 .act-btn 基类（折线回归由基类提供）
    expect(workshopCss).toContain('.act-btn:active');
    expect(workshopCss).toContain('.act-btn:focus-visible');
    expect(workshopCss).toContain('.hist-btn {');
    expect(workshopCss).toContain('.export-btn {');
    expect(workshopTemplate).toMatch(/class="act-btn hist-btn"/);
    expect(workshopTemplate).toMatch(/class="act-btn export-btn"/);
    // 车库空态按钮复用 .garage-btn 基类；弹窗按钮自有规则
    expect(workshopCss).toContain('.garage-btn:active');
    expect(workshopCss).toContain('.garage-btn:focus-visible');
    expect(workshopCss).toContain('.garage-paste-btn {');
    expect(workshopTemplate).toMatch(/class="[^"]*garage-paste-btn[^"]*"/);
    expect(workshopCss).toContain('.modal-btn:active');
    expect(workshopCss).toContain('.modal-btn:focus-visible');
    expect(styleBlocks(textarea)).toContain('.workshop-textarea:focus-visible');
    const selectCss = styleBlocks(select);
    expect(selectCss).toContain('.garage-select:active');
    expect(selectCss).toContain('.garage-select:focus-visible');
    const paintCss = styleBlocks(paint);
    // paint 撤销/重做按钮复用 .chip-btn 基类
    expect(paintCss).toContain('.chip-btn:active');
    expect(paintCss).toContain('.chip-btn:focus-visible');
    expect(paintCss).toContain('.history-btn {');
    expect(paintTemplate).toMatch(/class="[^"]*chip-btn[^"]*history-btn[^"]*"|class="[^"]*history-btn[^"]*chip-btn[^"]*"/);
  });

  it('复用 --lb-* token 与 LbToast/showToast', () => {
    expect(workshopScript).toContain('showToast(');
    expect(styleBlocks(workshop)).toContain('var(--lb-e3)');
    expect(styleBlocks(workshop)).toContain('var(--lb-selected-bg)');
    expect(styleBlocks(textarea)).toContain('var(--lb-e1)');
    expect(styleBlocks(select)).toContain('var(--lb-surface-3)');
    expect(paintScript).toContain('showToast(');
  });
});
