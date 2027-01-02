// F-NEW-008 撤销 / 重做 —— 包装 appStore（仅通过 getState/subscribe/setFrame/setWheel/setGroupSet/setPaint 交互，不改 lib/store.ts）
// 设计要点：
// 1. 历史栈只记录「配置态」（BuildState：4 个部件 id + 13 个涂装字段），不记录瞬态 UI 态/骑行数据。
// 2. 同步突发合并：同一调用栈内连续多次 setter（例如试装取消 cancelFitting 依次恢复 5 个字段）通过微任务合并为「一步」。
// 3. 语义步骤：push(label?) 给当前突发打标签；runAsStep(label, fn) 把一次复合操作（方案载入 / JSON 导入 / 分享链接导入）记为一步。
// 4. 上限 30 步，超限丢弃最旧；连续同态（与当前历史态相同）不产生新步；产生新步时清空重做栈。
// 5. Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z 重做；输入框/文本域/下拉/可编辑元素聚焦时不拦截。
import type { BikeStore, BuildState } from '../lib/types';
import { appStore } from '../lib/runtime';

export const UNDO_HISTORY_LIMIT = 30;
export const DEFAULT_UNDO_LABEL = '调整方案';
export const DEFAULT_REDO_LABEL = '重做调整';

export interface UndoHistoryEntry {
  label: string;
  state: BuildState;
}

export interface UndoHistoryOptions {
  limit?: number;
}

export interface UndoHistory {
  /** 历史步上限（默认 30） */
  readonly limit: number;
  /** 撤销栈深度（历史中可回退的步数） */
  readonly undoDepth: number;
  /** 重做栈深度 */
  readonly redoDepth: number;
  /** 下一次撤销将回退的步标签 */
  readonly undoLabel: string | null;
  /** 下一次重做将恢复的步标签 */
  readonly redoLabel: string | null;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** 立即结算当前待定突发，并可给该步打标签；无待定变化时为无操作 */
  push(label?: string): void;
  /** 把一次复合操作为一步记录（先结算此前突发；期间内部通知被吞掉，净变化才记一步） */
  runAsStep(label: string, fn: () => void): void;
  /** 撤销一步；无可撤销时返回 false */
  undo(): boolean;
  /** 重做一步；无可重做时返回 false */
  redo(): boolean;
  /** 清空撤销/重做栈（以当前 store 状态为基线） */
  clear(): void;
  /** 订阅栈变化（用于刷新按钮 disabled 状态）；返回取消订阅函数 */
  onChange(listener: () => void): () => void;
  /** 停止监听 store 并作废待定突发 */
  dispose(): void;
}

/** 用 store 现有 API 逐项恢复完整 BuildState */
export function applyBuildState(store: BikeStore, state: BuildState): void {
  store.setFrame(state.frameId);
  store.setWheel('front', state.frontWheelId);
  store.setWheel('rear', state.rearWheelId);
  store.setGroupSet(state.groupsetId);
  store.setPaint({ ...state.paint });
}

export function cloneBuildState(state: BuildState): BuildState {
  return { ...state, paint: { ...state.paint } };
}

const PAINT_KEYS = [
  'primary',
  'secondary',
  'accent',
  'logo',
  'activeZone',
  'material',
  'finish',
  'splitMode',
  'gradient',
  'split1',
  'split2',
  'angle1',
  'angle2'
] as const;

export function buildStatesEqual(a: BuildState, b: BuildState): boolean {
  if (
    a.frameId !== b.frameId ||
    a.frontWheelId !== b.frontWheelId ||
    a.rearWheelId !== b.rearWheelId ||
    a.groupsetId !== b.groupsetId
  ) {
    return false;
  }
  return PAINT_KEYS.every((key) => a.paint[key] === b.paint[key]);
}

export function createUndoHistory(store: BikeStore, options: UndoHistoryOptions = {}): UndoHistory {
  const limit =
    typeof options.limit === 'number' && Number.isFinite(options.limit) && options.limit >= 1
      ? Math.floor(options.limit)
      : UNDO_HISTORY_LIMIT;

  const undoStack: UndoHistoryEntry[] = [];
  const redoStack: UndoHistoryEntry[] = [];
  const listeners = new Set<() => void>();

  // 当前已记录的历史基线（最近一次进入历史的 store 状态）
  let current: BuildState = cloneBuildState(store.getState());
  // 最近一次 store 通知的原始状态（突发结束时的净结果）
  let latest: BuildState = cloneBuildState(store.getState());
  // 待定突发：base 为突发前的历史基线，label 为该步标签（null → 默认标签）
  let pendingBase: BuildState | null = null;
  let pendingLabel: string | null = null;
  let pendingScheduled = false;
  // runAsStep 期间挂起记录
  let suspended = false;
  // undo/redo 回放期间忽略 store 通知
  let restoring = false;
  let disposed = false;

  function emit(): void {
    listeners.forEach((listener) => {
      try {
        listener();
      } catch {
        // 监听器异常不影响历史记录
      }
    });
  }

  function trimUndoStack(): void {
    while (undoStack.length > limit) undoStack.shift();
  }

  function pushEntry(label: string, base: BuildState): void {
    undoStack.push({ label: label || DEFAULT_UNDO_LABEL, state: cloneBuildState(base) });
    trimUndoStack();
    redoStack.length = 0;
  }

  function flushPending(labelOverride?: string): boolean {
    pendingScheduled = false;
    if (!pendingBase) return false;
    const base = pendingBase;
    const label = labelOverride ?? pendingLabel ?? DEFAULT_UNDO_LABEL;
    pendingBase = null;
    pendingLabel = null;
    if (buildStatesEqual(base, latest)) {
      // 净变化为零：不产生历史步
      return false;
    }
    pushEntry(label, base);
    current = cloneBuildState(latest);
    return true;
  }

  function handleStoreChange(next: BuildState): void {
    if (disposed) return;
    latest = cloneBuildState(next);
    if (suspended || restoring) return;
    if (!buildStatesEqual(current, latest)) {
      if (!pendingBase) {
        pendingBase = cloneBuildState(current);
        pendingLabel = null;
      }
      if (!pendingScheduled) {
        pendingScheduled = true;
        queueMicrotask(() => {
          if (disposed) return;
          const changed = flushPending();
          if (changed) emit();
        });
      }
    }
  }

  const unsubscribeStore = store.subscribe(handleStoreChange);

  const history: UndoHistory = {
    get limit() {
      return limit;
    },
    get undoDepth() {
      flushPending();
      return undoStack.length;
    },
    get redoDepth() {
      flushPending();
      return redoStack.length;
    },
    get undoLabel() {
      flushPending();
      return undoStack.length ? undoStack[undoStack.length - 1].label : null;
    },
    get redoLabel() {
      flushPending();
      return redoStack.length ? redoStack[redoStack.length - 1].label : null;
    },
    get canUndo() {
      flushPending();
      return undoStack.length > 0;
    },
    get canRedo() {
      flushPending();
      return redoStack.length > 0;
    },
    push(label?: string) {
      if (disposed) return;
      const changed = flushPending(label);
      if (changed) emit();
    },
    runAsStep(label: string, fn: () => void) {
      if (disposed) {
        fn();
        return;
      }
      flushPending();
      const base = cloneBuildState(latest);
      suspended = true;
      try {
        fn();
      } finally {
        suspended = false;
        latest = cloneBuildState(store.getState());
        pendingBase = null;
        pendingLabel = null;
        pendingScheduled = false;
        if (!buildStatesEqual(base, latest)) {
          pushEntry(label || DEFAULT_UNDO_LABEL, base);
          current = cloneBuildState(latest);
          emit();
        }
      }
    },
    undo() {
      if (disposed) return false;
      flushPending();
      const entry = undoStack.pop();
      if (!entry) return false;
      redoStack.push({ label: entry.label, state: cloneBuildState(current) });
      current = cloneBuildState(entry.state);
      latest = cloneBuildState(entry.state);
      restoring = true;
      try {
        applyBuildState(store, entry.state);
      } finally {
        restoring = false;
      }
      // 回放后以 store 实际状态为准（store 对非法 id 会忽略）
      latest = cloneBuildState(store.getState());
      current = cloneBuildState(latest);
      emit();
      return true;
    },
    redo() {
      if (disposed) return false;
      flushPending();
      const entry = redoStack.pop();
      if (!entry) return false;
      undoStack.push({ label: entry.label, state: cloneBuildState(current) });
      trimUndoStack();
      current = cloneBuildState(entry.state);
      latest = cloneBuildState(entry.state);
      restoring = true;
      try {
        applyBuildState(store, entry.state);
      } finally {
        restoring = false;
      }
      latest = cloneBuildState(store.getState());
      current = cloneBuildState(latest);
      emit();
      return true;
    },
    clear() {
      undoStack.length = 0;
      redoStack.length = 0;
      pendingBase = null;
      pendingLabel = null;
      pendingScheduled = false;
      latest = cloneBuildState(store.getState());
      current = cloneBuildState(latest);
      emit();
    },
    onChange(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose() {
      disposed = true;
      pendingBase = null;
      pendingScheduled = false;
      listeners.clear();
      unsubscribeStore();
    }
  };

  return history;
}

// ───────────── 键盘绑定（workshop / paint 共用；输入控件聚焦时不拦截） ─────────────

export type UndoKeyAction = 'undo' | 'redo';

/** 判断事件目标是否是可编辑元素（输入框聚焦时不拦截 Ctrl/Cmd+Z） */
export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: unknown;
    nodeName?: unknown;
    isContentEditable?: unknown;
    getAttribute?: (name: string) => string | null;
  };
  const tag = String(el.tagName ?? el.nodeName ?? '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION') return true;
  if (el.isContentEditable === true) return true;
  if (typeof el.getAttribute === 'function') {
    const editable = el.getAttribute('contenteditable');
    if (editable === '' || editable === 'true' || editable === 'plaintext-only') return true;
  }
  return false;
}

export interface UndoKeyEventLike {
  key?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  target?: unknown;
  preventDefault?: () => void;
  defaultPrevented?: boolean;
}

/** Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z 重做；返回匹配的动作（未匹配/输入框聚焦返回 null） */
export function handleUndoKeydown(event: UndoKeyEventLike, history: UndoHistory): UndoKeyAction | null {
  if (!event || event.altKey) return null;
  if (!(event.ctrlKey || event.metaKey)) return null;
  const key = typeof event.key === 'string' ? event.key.toLowerCase() : '';
  if (key !== 'z') return null;
  if (isEditableTarget(event.target)) return null;
  const action: UndoKeyAction = event.shiftKey ? 'redo' : 'undo';
  const performed = action === 'undo' ? history.undo() : history.redo();
  if (performed && typeof event.preventDefault === 'function') event.preventDefault();
  return action;
}

// 应用级单例：workshop.vue 与 paint.vue 共用同一历史栈
export const appUndoHistory: UndoHistory = createUndoHistory(appStore);
