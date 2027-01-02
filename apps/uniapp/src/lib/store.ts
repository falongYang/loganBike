// ported from ../../src/store.ts — 契约、数据与口径逐字保持不变（uni-app H5 适配仅调整 import 位置，未改动任何逻辑）
import {
  DEFAULT_BUILD,
  DEFAULT_PAINT,
  FRAMES,
  GROUPSETS,
  isKnownAccessoryId,
  WHEELSETS
} from './catalog';
import type {
  AttributeKey,
  Attributes,
  Axle,
  BikeStore,
  BuildState,
  BuildSummary,
  CockpitAccessoryKind,
  FrameModel,
  GroupSet,
  PaintConfig,
  SavedBuild,
  WheelSet
} from './types';

export const STORAGE_KEY = 'logan-cycling-builds-v1';

const ATTRIBUTE_KEYS: AttributeKey[] = ['aero', 'lightweight', 'stiffness', 'handling', 'comfort'];
const PAINT_KEYS: (keyof PaintConfig)[] = [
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
];

function cloneBuildState(state: BuildState): BuildState {
  return { ...state, paint: { ...state.paint } };
}

function cloneSavedBuild(build: SavedBuild): SavedBuild {
  return { ...build, state: cloneBuildState(build.state) };
}

function statesEqual(left: BuildState, right: BuildState): boolean {
  return (
    left.frameId === right.frameId &&
    left.frontWheelId === right.frontWheelId &&
    left.rearWheelId === right.rearWheelId &&
    left.groupsetId === right.groupsetId &&
    // F-NEW-011 座舱配件：undefined 与 null 均视为「未装」，不触发无意义通知/重建。
    (left.handlebarId ?? null) === (right.handlebarId ?? null) &&
    (left.computerId ?? null) === (right.computerId ?? null) &&
    (left.mountId ?? null) === (right.mountId ?? null) &&
    PAINT_KEYS.every((key) => left.paint[key] === right.paint[key])
  );
}

function clampAttribute(value: number): number {
  return Math.min(100, Math.max(40, value));
}

function calculateAttributes(
  frame: FrameModel,
  frontWheel: WheelSet,
  rearWheel: WheelSet,
  groupset: GroupSet
): Attributes {
  const attributes = {} as Attributes;
  for (const key of ATTRIBUTE_KEYS) {
    attributes[key] = clampAttribute(
      frame.attributes[key] +
        0.5 * (frontWheel.attributes[key] - 80) +
        0.5 * (rearWheel.attributes[key] - 80) +
        0.4 * (groupset.attributes[key] - 80)
    );
  }
  return attributes;
}

function resolveParts(state: BuildState): {
  frame: FrameModel;
  frontWheel: WheelSet;
  rearWheel: WheelSet;
  groupset: GroupSet;
} {
  const frame =
    FRAMES.find((item) => item.id === state.frameId) ??
    FRAMES.find((item) => item.id === DEFAULT_BUILD.frameId)!;
  const frontWheel =
    WHEELSETS.find((item) => item.id === state.frontWheelId) ??
    WHEELSETS.find((item) => item.id === DEFAULT_BUILD.frontWheelId)!;
  const rearWheel =
    WHEELSETS.find((item) => item.id === state.rearWheelId) ??
    WHEELSETS.find((item) => item.id === DEFAULT_BUILD.rearWheelId)!;
  const groupset =
    GROUPSETS.find((item) => item.id === state.groupsetId) ??
    GROUPSETS.find((item) => item.id === DEFAULT_BUILD.groupsetId)!;
  return { frame, frontWheel, rearWheel, groupset };
}

export function computeSummary(state: BuildState): BuildSummary {
  const { frame, frontWheel, rearWheel, groupset } = resolveParts(state);
  const defaultParts = resolveParts(DEFAULT_BUILD);
  const attributes = calculateAttributes(frame, frontWheel, rearWheel, groupset);
  const defaultAttributes = calculateAttributes(
    defaultParts.frame,
    defaultParts.frontWheel,
    defaultParts.rearWheel,
    defaultParts.groupset
  );
  const compareAttributes = {} as Attributes;
  for (const key of ATTRIBUTE_KEYS) {
    compareAttributes[key] = attributes[key] - defaultAttributes[key];
  }
  const weight = Number(
    (frame.weight + groupset.weight + frontWheel.weight + rearWheel.weight).toFixed(3)
  );
  return {
    frame,
    frontWheel,
    rearWheel,
    groupset,
    weight,
    price: frame.price + groupset.price + frontWheel.price + rearWheel.price,
    attributes,
    compareAttributes
  };
}

function getLocalStorage(): Storage | null {
  try {
    const storage = globalThis.localStorage;
    if (
      !storage ||
      typeof storage.getItem !== 'function' ||
      typeof storage.setItem !== 'function'
    ) {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPaintConfig(value: unknown): value is PaintConfig {
  if (!isRecord(value)) return false;
  const zones = ['primary', 'secondary', 'accent', 'logo'];
  const materials = ['solid', 'crackle', 'chameleon'];
  const finishes = ['gloss', 'pearl', 'metallic', 'matte'];
  const splits = ['single', 'dual', 'triple'];
  return (
    typeof value.primary === 'string' &&
    typeof value.secondary === 'string' &&
    typeof value.accent === 'string' &&
    typeof value.logo === 'string' &&
    zones.includes(value.activeZone as string) &&
    materials.includes(value.material as string) &&
    finishes.includes(value.finish as string) &&
    splits.includes(value.splitMode as string) &&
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

function isBuildState(value: unknown): value is BuildState {
  if (!isRecord(value)) return false;
  // F-NEW-011：三个座舱配件字段可选；缺省/null = 未装；出现时必须是目录内有效 id。
  const accessoryOk = (kind: CockpitAccessoryKind, raw: unknown): boolean =>
    raw === undefined || raw === null || (typeof raw === 'string' && isKnownAccessoryId(kind, raw));
  return (
    FRAMES.some((item) => item.id === value.frameId) &&
    WHEELSETS.some((item) => item.id === value.frontWheelId) &&
    WHEELSETS.some((item) => item.id === value.rearWheelId) &&
    GROUPSETS.some((item) => item.id === value.groupsetId) &&
    isPaintConfig(value.paint) &&
    accessoryOk('handlebar', value.handlebarId) &&
    accessoryOk('computer', value.computerId) &&
    accessoryOk('mount', value.mountId)
  );
}

function isSavedBuild(value: unknown): value is SavedBuild {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.name === 'string' &&
    typeof value.savedAt === 'number' &&
    Number.isFinite(value.savedAt) &&
    isBuildState(value.state)
  );
}

function readSavedBuilds(storage: Storage | null): SavedBuild[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSavedBuild).map(cloneSavedBuild);
  } catch {
    return [];
  }
}

let fallbackIdCounter = 0;

function createSavedId(): string {
  try {
    const id = globalThis.crypto?.randomUUID?.();
    if (id) return id;
  } catch {
    // Fall through to a dependency-free id.
  }
  fallbackIdCounter += 1;
  return `build-${Date.now().toString(36)}-${fallbackIdCounter.toString(36)}`;
}

export function createStore(): BikeStore {
  const storage = getLocalStorage();
  let state = cloneBuildState(DEFAULT_BUILD);
  let savedBuilds = readSavedBuilds(storage);
  const listeners = new Set<(state: BuildState) => void>();

  function notify(): void {
    for (const listener of [...listeners]) {
      listener(cloneBuildState(state));
    }
  }

  function commit(next: BuildState): void {
    if (statesEqual(state, next)) return;
    state = cloneBuildState(next);
    notify();
  }

  function persist(): void {
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(savedBuilds));
    } catch {
      // Keep the in-memory copy when persistence is unavailable.
    }
  }

  return {
    getState(): BuildState {
      return cloneBuildState(state);
    },

    getSummary(): BuildSummary {
      return computeSummary(state);
    },

    getSavedBuilds(): SavedBuild[] {
      return savedBuilds.map(cloneSavedBuild);
    },

    subscribe(listener: (state: BuildState) => void): () => void {
      listeners.add(listener);
      listener(cloneBuildState(state));
      return () => {
        listeners.delete(listener);
      };
    },

    setFrame(id: string): void {
      if (!FRAMES.some((item) => item.id === id)) return;
      commit({ ...state, frameId: id });
    },

    setWheel(axle: Axle, id: string): void {
      if ((axle !== 'front' && axle !== 'rear') || !WHEELSETS.some((item) => item.id === id)) {
        return;
      }
      commit(axle === 'front' ? { ...state, frontWheelId: id } : { ...state, rearWheelId: id });
    },

    setGroupSet(id: string): void {
      if (!GROUPSETS.some((item) => item.id === id)) return;
      commit({ ...state, groupsetId: id });
    },

    setPaint(patch: Partial<PaintConfig>): void {
      if (!patch || typeof patch !== 'object') return;
      const paint = { ...state.paint, ...patch };
      if (PAINT_KEYS.every((key) => paint[key] === state.paint[key])) return;
      commit({ ...state, paint });
    },

    setAccessory(kind: CockpitAccessoryKind, id: string | null): void {
      if (kind !== 'handlebar' && kind !== 'computer' && kind !== 'mount') return;
      const next: BuildState = { ...state };
      if (id == null || id === '') {
        // 清空 = 未装：直接移除键，保持「缺省即未装」的形状。
        if (kind === 'handlebar') delete next.handlebarId;
        else if (kind === 'computer') delete next.computerId;
        else delete next.mountId;
        commit(next);
        return;
      }
      if (typeof id !== 'string' || !isKnownAccessoryId(kind, id)) return;
      if (kind === 'handlebar') next.handlebarId = id;
      else if (kind === 'computer') next.computerId = id;
      else next.mountId = id;
      commit(next);
    },

    swapPrimarySecondary(): void {
      commit({
        ...state,
        paint: {
          ...state.paint,
          primary: state.paint.secondary,
          secondary: state.paint.primary
        }
      });
    },

    saveBuild(name?: string): SavedBuild {
      const trimmed = typeof name === 'string' ? name.trim() : '';
      const saved: SavedBuild = {
        id: createSavedId(),
        name: trimmed || `方案 ${savedBuilds.length + 1}`,
        savedAt: Date.now(),
        state: cloneBuildState(state)
      };
      savedBuilds = [saved, ...savedBuilds];
      persist();
      return cloneSavedBuild(saved);
    },

    loadBuild(id: string): boolean {
      const saved = savedBuilds.find((item) => item.id === id);
      if (!saved) return false;
      commit(cloneBuildState(saved.state));
      return true;
    },

    deleteBuild(id: string): void {
      const next = savedBuilds.filter((item) => item.id !== id);
      if (next.length === savedBuilds.length) return;
      savedBuilds = next;
      persist();
    },

    resetBuild(): void {
      commit(cloneBuildState(DEFAULT_BUILD));
    },

    resetPaint(): void {
      commit({ ...state, paint: { ...DEFAULT_PAINT } });
    }
  };
}
