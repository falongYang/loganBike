// F-NEW-008 撤销/重做 验收单测（vitest，纯逻辑；使用 lib/store 的 createStore 独立实例）
// 运行：cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts tests/undo.test.ts
import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_REDO_LABEL,
  DEFAULT_UNDO_LABEL,
  UNDO_HISTORY_LIMIT,
  applyBuildState,
  buildStatesEqual,
  cloneBuildState,
  createUndoHistory,
  handleUndoKeydown,
  isEditableTarget
} from '../src/features/undo';
import { DEFAULT_BUILD, DEFAULT_PAINT, FRAMES, GROUPSETS, WHEELSETS } from '../src/lib/catalog';
import { createStore } from '../src/lib/store';
import type { BikeStore, BuildState } from '../src/lib/types';

const tick = () => Promise.resolve();

function customState(): BuildState {
  const frame = FRAMES.find((item) => item.id !== DEFAULT_BUILD.frameId)!;
  const front = WHEELSETS.find((item) => item.id !== DEFAULT_BUILD.frontWheelId)!;
  const rear = WHEELSETS[WHEELSETS.length - 1];
  const groupset = GROUPSETS.find((item) => item.id !== DEFAULT_BUILD.groupsetId)!;
  return {
    frameId: frame.id,
    frontWheelId: front.id,
    rearWheelId: rear.id,
    groupsetId: groupset.id,
    paint: {
      ...DEFAULT_PAINT,
      primary: '#102030',
      secondary: '#405060',
      accent: '#708090',
      logo: '#a0b0c0',
      activeZone: 'accent',
      material: 'chameleon',
      finish: 'matte',
      splitMode: 'triple',
      gradient: 25,
      split1: 20,
      split2: 70,
      angle1: 15,
      angle2: 200
    }
  };
}

interface Harness {
  store: BikeStore;
  history: ReturnType<typeof createUndoHistory>;
}

function setup(): Harness {
  const store = createStore();
  const history = createUndoHistory(store);
  return { store, history };
}

describe('buildStatesEqual / cloneBuildState / applyBuildState', () => {
  it('applyBuildState 通过 setter 逐项恢复完整 BuildState', () => {
    const { store, history } = setup();
    const target = customState();
    applyBuildState(store, target);
    expect(store.getState()).toEqual(target);
    expect(buildStatesEqual(store.getState(), target)).toBe(true);
    // 直接写入会走历史记录外的 store 变更：在 runAsStep 内则作为一步
    history.runAsStep('恢复', () => applyBuildState(store, cloneBuildState(DEFAULT_BUILD)));
    expect(store.getState()).toEqual(DEFAULT_BUILD);
  });

  it('buildStatesEqual 对任一字段差异敏感', () => {
    const base = customState();
    expect(buildStatesEqual(base, cloneBuildState(base))).toBe(true);
    const frameDiff = { ...base, frameId: DEFAULT_BUILD.frameId };
    expect(buildStatesEqual(base, frameDiff)).toBe(false);
    const wheelDiff = { ...base, rearWheelId: DEFAULT_BUILD.rearWheelId };
    expect(buildStatesEqual(base, wheelDiff)).toBe(false);
    const groupDiff = { ...base, groupsetId: DEFAULT_BUILD.groupsetId };
    expect(buildStatesEqual(base, groupDiff)).toBe(false);
    const paintDiff = { ...base, paint: { ...base.paint, angle2: 201 } };
    expect(buildStatesEqual(base, paintDiff)).toBe(false);
  });

  it('cloneBuildState 深拷贝 paint，互不影响', () => {
    const base = customState();
    const copy = cloneBuildState(base);
    expect(copy).toEqual(base);
    copy.paint.primary = '#000000';
    expect(base.paint.primary).toBe('#102030');
  });
});

describe('createUndoHistory 基础行为', () => {
  it('初始态无历史，limit 默认 30', () => {
    const { history } = setup();
    expect(history.limit).toBe(UNDO_HISTORY_LIMIT);
    expect(UNDO_HISTORY_LIMIT).toBe(30);
    expect(history.undoDepth).toBe(0);
    expect(history.redoDepth).toBe(0);
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
    expect(history.undoLabel).toBeNull();
    expect(history.redoLabel).toBeNull();
  });

  it('同步突发合并为一步；undo/redo 恢复完整状态', async () => {
    const { store, history } = setup();
    const initial = store.getState();
    const target = customState();
    applyBuildState(store, target);
    await tick();
    expect(history.undoDepth).toBe(1);
    expect(history.canUndo).toBe(true);
    expect(history.undoLabel).toBe(DEFAULT_UNDO_LABEL);

    expect(history.undo()).toBe(true);
    expect(store.getState()).toEqual(initial);
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(true);
    expect(history.redoLabel).toBe(DEFAULT_UNDO_LABEL);

    expect(history.redo()).toBe(true);
    expect(store.getState()).toEqual(target);
    expect(history.canRedo).toBe(false);
    expect(history.canUndo).toBe(true);
    expect(history.undo()).toBe(true);
    expect(history.undo()).toBe(false);
    expect(history.redo()).toBe(true);
    expect(history.redo()).toBe(false);
  });

  it('异步间隔的多秒操作各记一步，按顺序撤销/重做', async () => {
    const { store, history } = setup();
    const frames = FRAMES.map((item) => item.id);
    const frameA = frames.find((id) => id !== DEFAULT_BUILD.frameId)!;
    const wheelFront = WHEELSETS.find((item) => item.id !== DEFAULT_BUILD.frontWheelId)!;
    const groupset = GROUPSETS.find((item) => item.id !== DEFAULT_BUILD.groupsetId)!;
    const s0 = store.getState();
    store.setFrame(frameA);
    await tick();
    const s1 = store.getState();
    store.setPaint({ primary: '#010203' });
    await tick();
    const s2 = store.getState();
    store.setWheel('front', wheelFront.id);
    await tick();
    const s3 = store.getState();
    store.setGroupSet(groupset.id);
    await tick();
    const s4 = store.getState();
    expect(history.undoDepth).toBe(4);

    expect(history.undo()).toBe(true);
    expect(store.getState()).toEqual(s3);
    expect(history.undo()).toBe(true);
    expect(store.getState()).toEqual(s2);
    expect(history.undo()).toBe(true);
    expect(store.getState()).toEqual(s1);
    expect(history.undo()).toBe(true);
    expect(store.getState()).toEqual(s0);
    expect(history.canUndo).toBe(false);

    expect(history.redo()).toBe(true);
    expect(store.getState()).toEqual(s1);
    expect(history.redo()).toBe(true);
    expect(store.getState()).toEqual(s2);
    expect(history.redo()).toBe(true);
    expect(store.getState()).toEqual(s3);
    expect(history.redo()).toBe(true);
    expect(store.getState()).toEqual(s4);
  });

  it('连续同态去重：同值 setter / 无效 setter / 空 push 不产生历史步', async () => {
    const { store, history } = setup();
    store.setFrame(DEFAULT_BUILD.frameId);
    store.setPaint({ primary: DEFAULT_BUILD.paint.primary });
    store.setWheel('front', 'nonexistent-wheel');
    await tick();
    history.push();
    history.push('空标签');
    expect(history.undoDepth).toBe(0);
    expect(history.canUndo).toBe(false);

    // 同步突发内改了又改回去：净变化为零，不记步
    const otherFrame = FRAMES.find((item) => item.id !== DEFAULT_BUILD.frameId)!;
    store.setFrame(otherFrame.id);
    store.setFrame(DEFAULT_BUILD.frameId);
    await tick();
    expect(history.undoDepth).toBe(0);
  });

  it('新改动清空重做栈', async () => {
    const { store, history } = setup();
    const frames = FRAMES.map((item) => item.id);
    const target1 = frames.find((id) => id !== DEFAULT_BUILD.frameId)!;
    const target2 = frames.find((id) => id !== DEFAULT_BUILD.frameId && id !== target1)!;
    store.setFrame(target1);
    await tick();
    store.setFrame(target2);
    await tick();
    expect(history.undoDepth).toBe(2);
    expect(history.undo()).toBe(true);
    expect(history.redoDepth).toBe(1);
    expect(history.canRedo).toBe(true);
    store.setPaint({ accent: '#0a0b0c' });
    await tick();
    expect(history.redoDepth).toBe(0);
    expect(history.canRedo).toBe(false);
    expect(history.redo()).toBe(false);
    // 仍可撤销回 target1 状态
    expect(history.undo()).toBe(true);
    expect(store.getState().frameId).toBe(target1);
  });
});

describe('撤销栈上限 30', () => {
  it('35 次改动后仅保留最近 30 步，最早 5 步不可撤销', async () => {
    const { store, history } = setup();
    const frames = FRAMES.map((item) => item.id);
    expect(frames.length).toBeGreaterThanOrEqual(2);
    expect(history.limit).toBe(30);
    const snapshots: BuildState[] = [];
    for (let i = 0; i < 35; i += 1) {
      const next = frames[(i + 1) % frames.length];
      if (next !== store.getState().frameId) {
        store.setFrame(next);
      } else {
        // 用涂装数值制造真实变化，确保每次都有净变化
        store.setPaint({ gradient: (store.getState().paint.gradient + 1) % 100 });
      }
      await tick();
      snapshots.push(store.getState());
    }
    expect(history.undoDepth).toBe(30);
    let undone = 0;
    while (history.undo()) undone += 1;
    expect(undone).toBe(30);
    expect(history.undoDepth).toBe(0);
    expect(history.canUndo).toBe(false);
    // 35 步只保留最后 30 步的可回退基线：回到第 5 次改动后的状态（snapshots[4]）
    expect(store.getState()).toEqual(snapshots[4]);
    expect(buildStatesEqual(store.getState(), snapshots[4])).toBe(true);
    expect(history.redoDepth).toBe(30);
  });

  it('支持自定义 limit（含非法值回退默认）', async () => {
    const store = createStore();
    const history = createUndoHistory(store, { limit: 3 });
    expect(history.limit).toBe(3);
    for (let i = 0; i < 5; i += 1) {
      store.setPaint({ gradient: i + 1 });
      await tick();
    }
    expect(history.undoDepth).toBe(3);
    expect(history.undo()).toBe(true);
    expect(history.undo()).toBe(true);
    expect(history.undo()).toBe(true);
    expect(history.undo()).toBe(false);
    expect(store.getState().paint.gradient).toBe(2);

    const fallbackStore = createStore();
    const fallback = createUndoHistory(fallbackStore, { limit: 0 });
    expect(fallback.limit).toBe(30);
    fallback.dispose();
    history.dispose();
  });
});

describe('runAsStep / push 标签（方案载入、JSON 导入、分享导入各一步）', () => {
  it('runAsStep 把复合载入记为一步并带标签，可整体撤销/重做', () => {
    const { store, history } = setup();
    const initial = store.getState();
    const target = customState();
    history.runAsStep('方案载入', () => applyBuildState(store, target));
    expect(store.getState()).toEqual(target);
    expect(history.undoDepth).toBe(1);
    expect(history.undoLabel).toBe('方案载入');
    expect(history.canUndo).toBe(true);
    expect(history.undo()).toBe(true);
    expect(store.getState()).toEqual(initial);
    expect(history.redoLabel).toBe('方案载入');
    expect(history.redo()).toBe(true);
    expect(store.getState()).toEqual(target);
  });

  it('runAsStep 净变化为零不记步；runAsStep 会先结算此前的待定突发', async () => {
    const { store, history } = setup();
    history.runAsStep('无变化', () => store.setPaint({ primary: store.getState().paint.primary }));
    expect(history.undoDepth).toBe(0);

    store.setPaint({ gradient: 77 });
    // 未 await：此前突发仍在待定
    history.runAsStep('JSON 导入', () => applyBuildState(store, customState()));
    expect(history.undoDepth).toBe(2);
    expect(history.undoLabel).toBe('JSON 导入');
    expect(history.undo()).toBe(true);
    expect(store.getState().paint.gradient).toBe(77);
    expect(history.undoLabel).toBe(DEFAULT_UNDO_LABEL);
    expect(history.undo()).toBe(true);
    expect(store.getState()).toEqual(DEFAULT_BUILD);
  });

  it('push(label) 给当前待定突发命名', async () => {
    const { store, history } = setup();
    store.setFrame(FRAMES.find((item) => item.id !== DEFAULT_BUILD.frameId)!.id);
    history.push('调整车架');
    expect(history.undoDepth).toBe(1);
    expect(history.undoLabel).toBe('调整车架');
    expect(history.undo()).toBe(true);
    expect(history.redoLabel).toBe('调整车架');
    expect(history.redo()).toBe(true);
    expect(history.redoLabel).toBeNull();
  });

  it('同步五连 setter 突发（如试装回滚）合并为一步', async () => {
    const { store, history } = setup();
    const snapshot = store.getState();
    applyBuildState(store, customState());
    await tick();
    expect(history.undoDepth).toBe(1);
    // 模拟试装：apply 后取消，一次性同步还原所有部件
    applyBuildState(store, snapshot);
    await tick();
    expect(history.undoDepth).toBe(2);
    expect(store.getState()).toEqual(snapshot);
  });

  it('clear 以当前状态为基线清空历史；onChange 通知栈变化；dispose 后不再记录', async () => {
    const { store, history } = setup();
    const changes = vi.fn();
    const off = history.onChange(changes);
    applyBuildState(store, customState());
    await tick();
    expect(changes).toHaveBeenCalled();
    history.clear();
    expect(history.undoDepth).toBe(0);
    expect(history.redoDepth).toBe(0);
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
    off();
    const before = changes.mock.calls.length;
    history.runAsStep('after off', () => store.setPaint({ gradient: 12 }));
    expect(changes.mock.calls.length).toBe(before);
    history.dispose();
    const frozenDepth = history.undoDepth;
    store.setPaint({ gradient: 34 });
    store.setFrame(FRAMES.find((item) => item.id !== DEFAULT_BUILD.frameId)!.id);
    await tick();
    expect(history.undoDepth).toBe(frozenDepth);
    expect(store.getState().paint.gradient).toBe(34);
  });

  it('支持用 DEFAULT_PAINT 恢复默认涂装后再撤销', async () => {
    const { store, history } = setup();
    applyBuildState(store, customState());
    await tick();
    const custom = store.getState();
    history.runAsStep('重置涂装', () => store.setPaint({ ...DEFAULT_PAINT }));
    expect(store.getState().paint).toEqual(DEFAULT_PAINT);
    expect(history.undo()).toBe(true);
    expect(store.getState()).toEqual(custom);
  });
});

describe('handleUndoKeydown / isEditableTarget', () => {
  function keyEvent(patch: Record<string, unknown> = {}) {
    return {
      key: 'z',
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      altKey: false,
      preventDefault: vi.fn(),
      ...patch
    };
  }

  it('isEditableTarget 识别输入控件与 contenteditable', () => {
    expect(isEditableTarget({ tagName: 'input' })).toBe(true);
    expect(isEditableTarget({ tagName: 'TEXTAREA' })).toBe(true);
    expect(isEditableTarget({ nodeName: 'SELECT' })).toBe(true);
    expect(isEditableTarget({ isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ getAttribute: (name: string) => (name === 'contenteditable' ? 'true' : null) })).toBe(true);
    expect(isEditableTarget({ getAttribute: (name: string) => (name === 'contenteditable' ? '' : null) })).toBe(true);
    expect(isEditableTarget({ tagName: 'DIV' })).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
    expect(isEditableTarget(undefined)).toBe(false);
  });

  it('Ctrl+Z / Cmd+Z 撤销，Ctrl+Shift+Z / Cmd+Shift+Z 重做', async () => {
    const { store, history } = setup();
    store.setPaint({ gradient: 10 });
    await tick();
    store.setPaint({ gradient: 20 });
    await tick();
    const last = store.getState();

    const ctrlZ = keyEvent({ ctrlKey: true });
    expect(handleUndoKeydown(ctrlZ, history)).toBe('undo');
    expect(ctrlZ.preventDefault).toHaveBeenCalledTimes(1);
    expect(store.getState().paint.gradient).toBe(10);

    const metaZ = keyEvent({ metaKey: true, key: 'Z' });
    expect(handleUndoKeydown(metaZ, history)).toBe('undo');
    expect(store.getState()).toEqual(DEFAULT_BUILD);
    expect(history.canUndo).toBe(false);

    const emptyUndo = keyEvent({ ctrlKey: true });
    expect(handleUndoKeydown(emptyUndo, history)).toBe('undo');
    expect(emptyUndo.preventDefault).not.toHaveBeenCalled();
    expect(history.canRedo).toBe(true);

    const ctrlShiftZ = keyEvent({ ctrlKey: true, shiftKey: true, key: 'Z' });
    expect(handleUndoKeydown(ctrlShiftZ, history)).toBe('redo');
    expect(ctrlShiftZ.preventDefault).toHaveBeenCalledTimes(1);
    expect(store.getState().paint.gradient).toBe(10);

    const metaShiftZ = keyEvent({ metaKey: true, shiftKey: true });
    expect(handleUndoKeydown(metaShiftZ, history)).toBe('redo');
    expect(store.getState()).toEqual(last);

    const emptyRedo = keyEvent({ metaKey: true, shiftKey: true });
    expect(handleUndoKeydown(emptyRedo, history)).toBe('redo');
    expect(emptyRedo.preventDefault).not.toHaveBeenCalled();
  });

  it('输入框聚焦时不拦截（不撤销、不 preventDefault）', async () => {
    const { store, history } = setup();
    store.setPaint({ gradient: 33 });
    await tick();
    for (const target of [
      { tagName: 'INPUT' },
      { tagName: 'TEXTAREA' },
      { isContentEditable: true },
      { getAttribute: () => 'plaintext-only' }
    ]) {
      const event = keyEvent({ ctrlKey: true, target });
      expect(handleUndoKeydown(event, history)).toBeNull();
      expect(event.preventDefault).not.toHaveBeenCalled();
    }
    expect(store.getState().paint.gradient).toBe(33);
    expect(history.canUndo).toBe(true);
  });

  it('无修饰键 / Alt 组合 / 非 z 键不触发', async () => {
    const { store, history } = setup();
    store.setPaint({ gradient: 44 });
    await tick();
    expect(handleUndoKeydown(keyEvent(), history)).toBeNull();
    expect(handleUndoKeydown(keyEvent({ ctrlKey: true, altKey: true }), history)).toBeNull();
    expect(handleUndoKeydown(keyEvent({ ctrlKey: true, key: 'x' }), history)).toBeNull();
    expect(handleUndoKeydown(keyEvent({ ctrlKey: true, shiftKey: true, key: 'y' }), history)).toBeNull();
    expect(store.getState().paint.gradient).toBe(44);
    expect(history.canUndo).toBe(true);
  });
});
