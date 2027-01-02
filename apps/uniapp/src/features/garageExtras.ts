// F-NEW-010 车库管理增强 —— 纯逻辑（重命名/排序/筛选/校验）+ localStorage 绕行持久化
// 背景：lib/store.ts 只读，且无 rename/sort/filter API；排序/筛选为 UI 层纯函数；
// 重命名若需持久化，则读取 localStorage 键 logan-cycling-builds-v1 的副本，改 name 后写回
// （保留 id/savedAt/state/顺序），并用模块级 overlay 屏蔽 store 内存副本中的旧名，
// 通过 installGarageEnhancements 包装 saveBuild/deleteBuild 防止 store 以旧名覆盖已重命名的条目。
import { FRAMES, GROUPSETS, WHEELSETS } from '../lib/catalog';
import type { BikeStore, BuildState, SavedBuild } from '../lib/types';

export const GARAGE_STORAGE_KEY = 'logan-cycling-builds-v1';
export const GARAGE_NAME_MAX = 40;
export const ALL_FRAMES_FILTER = 'all' as const;

export type GarageSortMode = 'time-desc' | 'time-asc' | 'name-asc' | 'name-desc';
export type GarageFrameFilter = string; // 'all' 或 FRAMES[].id

export interface GarageOption<T extends string = string> {
  value: T;
  label: string;
}

export const GARAGE_SORT_OPTIONS: GarageOption<GarageSortMode>[] = [
  { value: 'time-desc', label: '时间：新→旧' },
  { value: 'time-asc', label: '时间：旧→新' },
  { value: 'name-asc', label: '名称：A→Z' },
  { value: 'name-desc', label: '名称：Z→A' }
];

export function isGarageSortMode(value: unknown): value is GarageSortMode {
  return typeof value === 'string' && GARAGE_SORT_OPTIONS.some((option) => option.value === value);
}

/** 去掉首尾空白并按 40 字符上限截断（与 store 的 saveBuild 命名规则一致） */
export function trimBuildName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, GARAGE_NAME_MAX).trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const PAINT_ZONES = ['primary', 'secondary', 'accent', 'logo'] as const;
const PAINT_MATERIALS = ['solid', 'crackle', 'chameleon'] as const;
const PAINT_FINISHES = ['gloss', 'pearl', 'metallic', 'matte'] as const;
const SPLIT_MODES = ['single', 'dual', 'triple'] as const;

function isPaintConfig(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.primary === 'string' &&
    typeof value.secondary === 'string' &&
    typeof value.accent === 'string' &&
    typeof value.logo === 'string' &&
    typeof value.activeZone === 'string' &&
    (PAINT_ZONES as readonly string[]).includes(value.activeZone) &&
    typeof value.material === 'string' &&
    (PAINT_MATERIALS as readonly string[]).includes(value.material) &&
    typeof value.finish === 'string' &&
    (PAINT_FINISHES as readonly string[]).includes(value.finish) &&
    typeof value.splitMode === 'string' &&
    (SPLIT_MODES as readonly string[]).includes(value.splitMode) &&
    typeof value.gradient === 'number' &&
    Number.isFinite(value.gradient) &&
    typeof value.split1 === 'number' &&
    Number.isFinite(value.split1) &&
    typeof value.split2 === 'number' &&
    Number.isFinite(value.split2) &&
    typeof value.angle1 === 'number' &&
    Number.isFinite(value.angle1) &&
    typeof value.angle2 === 'number' &&
    Number.isFinite(value.angle2)
  );
}

/** 与 lib/store.ts 的 isBuildState 同级校验（目录 id + 涂装枚举/有限数） */
export function isGarageBuildState(value: unknown): value is BuildState {
  if (!isRecord(value)) return false;
  return (
    typeof value.frameId === 'string' &&
    FRAMES.some((item) => item.id === value.frameId) &&
    typeof value.frontWheelId === 'string' &&
    WHEELSETS.some((item) => item.id === value.frontWheelId) &&
    typeof value.rearWheelId === 'string' &&
    WHEELSETS.some((item) => item.id === value.rearWheelId) &&
    typeof value.groupsetId === 'string' &&
    GROUPSETS.some((item) => item.id === value.groupsetId) &&
    isPaintConfig(value.paint)
  );
}

/** 与 lib/store.ts 的 isSavedBuild 同级校验 */
export function isGarageSavedBuild(value: unknown): value is SavedBuild {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.name === 'string' &&
    typeof value.savedAt === 'number' &&
    Number.isFinite(value.savedAt) &&
    isGarageBuildState(value.state)
  );
}

function cloneSavedBuild(build: SavedBuild): SavedBuild {
  return { ...build, state: { ...build.state, paint: { ...build.state.paint } } };
}

/** 容错解析车库 JSON：损坏/非数组返回 []，逐项过滤非法条目（与 store 读回口径一致） */
export function parseGarageJson(raw: string | null | undefined): SavedBuild[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isGarageSavedBuild).map(cloneSavedBuild);
  } catch {
    return [];
  }
}

function defaultStorage(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
  } catch {
    // 隐私模式/禁用存储时不可用
  }
  return null;
}

function resolveStorage(storage?: Storage | null): Storage | null {
  return storage === undefined ? defaultStorage() : storage;
}

export function readGarage(storage?: Storage | null): SavedBuild[] {
  const target = resolveStorage(storage);
  if (!target) return [];
  try {
    return parseGarageJson(target.getItem(GARAGE_STORAGE_KEY));
  } catch {
    return [];
  }
}

/** 写车库列表（副本）；成功返回 true。任何异常吞掉并返回 false，不抛出 */
export function writeGarage(builds: SavedBuild[], storage?: Storage | null): boolean {
  const target = resolveStorage(storage);
  if (!target) return false;
  try {
    target.setItem(GARAGE_STORAGE_KEY, JSON.stringify(builds));
    return true;
  } catch {
    return false;
  }
}

// ───────────────────────── 纯函数：重命名 / 排序 / 筛选 ─────────────────────────

export interface RenameResult {
  builds: SavedBuild[];
  renamed: boolean;
}

/** 纯函数：返回重命名后的新数组（不可变）；空名/仅空白不修改；超过 40 字符截断 */
export function renameSavedBuilds(builds: SavedBuild[], id: string, nextName: unknown): RenameResult {
  const name = trimBuildName(nextName);
  if (!name) return { builds: builds.map(cloneSavedBuild), renamed: false };
  let renamed = false;
  const result = builds.map((build) => {
    if (build.id !== id) return cloneSavedBuild(build);
    if (build.name === name) return cloneSavedBuild(build);
    renamed = true;
    return { ...cloneSavedBuild(build), name };
  });
  return { builds: result, renamed };
}

function compareNames(a: string, b: string): number {
  return a.localeCompare(b, 'zh-CN', { numeric: true, sensitivity: 'base' });
}

/** 纯函数：排序（返回新数组）；名称排序不区分大小写、数字自然序；平局按时间新→旧 */
export function sortSavedBuilds(builds: SavedBuild[], mode: GarageSortMode): SavedBuild[] {
  const indexed = builds.map((build, index) => ({ build, index }));
  const byTimeDesc = (a: { build: SavedBuild; index: number }, b: { build: SavedBuild; index: number }) =>
    b.build.savedAt - a.build.savedAt || a.index - b.index;
  const byTimeAsc = (a: { build: SavedBuild; index: number }, b: { build: SavedBuild; index: number }) =>
    a.build.savedAt - b.build.savedAt || a.index - b.index;
  const byNameAsc = (a: { build: SavedBuild; index: number }, b: { build: SavedBuild; index: number }) =>
    compareNames(a.build.name, b.build.name) || b.build.savedAt - a.build.savedAt || a.index - b.index;
  const byNameDesc = (a: { build: SavedBuild; index: number }, b: { build: SavedBuild; index: number }) =>
    compareNames(b.build.name, a.build.name) || b.build.savedAt - a.build.savedAt || a.index - b.index;
  const comparators: Record<GarageSortMode, typeof byTimeDesc> = {
    'time-desc': byTimeDesc,
    'time-asc': byTimeAsc,
    'name-asc': byNameAsc,
    'name-desc': byNameDesc
  };
  const comparator = comparators[mode] ?? byTimeDesc;
  return indexed.sort(comparator).map((entry) => cloneSavedBuild(entry.build));
}

/** 纯函数：按车架（FrameModel id）筛选；'all'/空 返回全部副本 */
export function filterSavedBuilds(builds: SavedBuild[], frameId: GarageFrameFilter): SavedBuild[] {
  if (!frameId || frameId === ALL_FRAMES_FILTER) return builds.map(cloneSavedBuild);
  return builds.filter((build) => build.state.frameId === frameId).map(cloneSavedBuild);
}

/** 车架筛选下拉选项：全部车架 + 仅有保存方案用到的车架（按目录顺序） */
export function availableGarageFrames(builds: SavedBuild[]): GarageOption[] {
  const used = new Set(builds.map((build) => build.state.frameId));
  return [
    { value: ALL_FRAMES_FILTER, label: '全部车架' },
    ...FRAMES.filter((frame) => used.has(frame.id)).map((frame) => ({
      value: frame.id,
      label: `${frame.brand} ${frame.name}`
    }))
  ];
}

/** 车架显示名（garage-frame 文案） */
export function garageFrameLabel(frameId: string): string {
  const frame = FRAMES.find((item) => item.id === frameId);
  return frame ? `${frame.brand} ${frame.name}` : '未知车架';
}

// ───────────────────────── 持久化绕行：localStorage 副本 + 内存 overlay ─────────────────────────

// 本次会话中被重命名条目的覆盖名：id → name。store 内存副本不感知，getGarageBuilds 合并返回。
const overlayNames = new Map<string, string>();

export interface GarageRenameOutcome {
  ok: boolean;
  persisted: boolean;
  error?: string;
}

/** 仅在本次会话生效（存储不可用时），供测试与 UI 判断 */
export function clearGarageRenameOverlay(): void {
  overlayNames.clear();
}

export function getGarageRenameOverlay(): ReadonlyMap<string, string> {
  return overlayNames;
}

/** 把 overlay 名回写到 localStorage 副本（不改 id/savedAt/state/顺序）；返回是否写成功 */
function syncOverlayToStorage(storage?: Storage | null): boolean {
  if (overlayNames.size === 0) return true;
  const target = resolveStorage(storage);
  if (!target) return false;
  const list = readGarage(target);
  if (list.length === 0) return false;
  let touched = false;
  const merged = list.map((build) => {
    const override = overlayNames.get(build.id);
    if (!override || override === build.name) return build;
    touched = true;
    return { ...build, name: override };
  });
  if (!touched) return true;
  const written = writeGarage(merged, target);
  if (!written) overlayNames.clear();
  return written;
}

/**
 * 重命名车库条目（持久化绕行）：
 * - 读 localStorage 键 logan-cycling-builds-v1 的副本 → 改对应条目的 name → 写回；
 * - 同时记录 overlay，供 getGarageBuilds 合并到 store 内存列表；
 * - 存储不可用或写入失败：ok=true、persisted=false（仅本次会话 overlay 生效）。
 */
export function renameGarageBuild(id: string, nextName: unknown, storage?: Storage | null): GarageRenameOutcome {
  const name = trimBuildName(nextName);
  if (!name) return { ok: false, persisted: false, error: '方案名称不能为空' };
  const target = resolveStorage(storage);
  if (target) {
    const list = readGarage(target);
    const index = list.findIndex((build) => build.id === id);
    if (index < 0) {
      // 存储里没有该条目（例如刚从内存保存且写入失败）：仍允许本次会话重命名
      overlayNames.set(id, name);
      return { ok: true, persisted: false };
    }
    if (list[index].name === name) {
      overlayNames.set(id, name);
      return { ok: true, persisted: true };
    }
    const updated = list.map((build, i) => (i === index ? { ...build, name } : build));
    const written = writeGarage(updated, target);
    if (written) {
      overlayNames.set(id, name);
      return { ok: true, persisted: true };
    }
  }
  overlayNames.set(id, name);
  return { ok: true, persisted: false };
}

/** 读取 store 车库并合并 overlay 重命名名（不改库存对象，返回副本） */
export function getGarageBuilds(store: BikeStore): SavedBuild[] {
  return store.getSavedBuilds().map((build) => {
    const override = overlayNames.get(build.id);
    const copy = cloneSavedBuild(build);
    if (override && override !== copy.name) copy.name = override;
    return copy;
  });
}

const enhancedStores = new WeakSet<BikeStore>();

/**
 * 包装 store.saveBuild 与 store.deleteBuild（仅改 appStore 实例方法，不动 lib/store.ts）：
 * - saveBuild 后重新把 overlay 名回写到存储副本，避免 store 用内存旧名覆盖已重命名条目；
 * - deleteBuild 时同步清理该 id 的 overlay。
 * 幂等：同一 store 实例只包装一次。若 store 的 saveBuild 本身不可写则静默跳过。
 */
export function installGarageEnhancements(store: BikeStore): void {
  if (!store || enhancedStores.has(store)) return;
  enhancedStores.add(store);
  try {
    const originalSave = store.saveBuild.bind(store);
    store.saveBuild = (name?: string): SavedBuild => {
      const saved = originalSave(name);
      syncOverlayToStorage();
      return saved;
    };
    const originalDelete = store.deleteBuild.bind(store);
    store.deleteBuild = (id: string): void => {
      originalDelete(id);
      if (overlayNames.delete(id)) syncOverlayToStorage();
    };
  } catch {
    // 方法只读时退回仅 UI 层 overlay（本次会话有效）
  }
}

/** 测试辅助：重置指定 store 的包装标记不必要（WeakSet 随实例回收） */
export function isGarageEnhanced(store: BikeStore): boolean {
  return enhancedStores.has(store);
}
