// ported from ../../src/riders.ts — 契约、数据与口径逐字保持不变（uni-app H5 适配仅调整 import 位置，未改动任何逻辑）
import type {
  RideCameraMode,
  RidePosture,
  RiderHandedness,
  RiderProfile,
} from './types';

/* ===== 骑手档案（需求7）：视点偏好持久化，对齐 avatar.ts store 风格 ===== */

export const RIDER_STORAGE_KEY = 'logan-cycling-riders-v1';
export const RIDER_CURRENT_KEY = 'logan-cycling-riders-current';
export const RIDER_LIMIT = 8;
export const RIDER_NAME_MAX = 16;

export const RIDER_HANDEDNESS: readonly RiderHandedness[] = ['left', 'right'];
export const RIDER_POSTURES: readonly RidePosture[] = ['auto', 'hoods', 'drops'];
export const RIDER_CAMERA_MODES: readonly RideCameraMode[] = ['follow', 'front', 'firstPerson'];

/** 当前骑手 id 兼容旧键内容：非字符串一律视为空。 */
function decodeCurrentId(text: string | null): string | null {
  return typeof text === 'string' && text.startsWith('rider-') ? text : null;
}

export function defaultRiderProfile(name = 'logan-club'): RiderProfile {
  const now = Date.now();
  return {
    id: 'rider-default',
    name: name.slice(0, RIDER_NAME_MAX),
    handedness: 'right',
    posture: 'auto',
    cameraDefault: 'follow',
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  };
}

/** 编辑路径：把任意输入收敛到合法 RiderProfile（clamp 收敛，不拒绝）。 */
export function normalizeRiderProfile(value: unknown): RiderProfile {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const num = (v: unknown, fallback: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  const pick = <T extends string>(v: unknown, table: readonly T[], fallback: T): T =>
    (table as readonly string[]).includes(v as T) ? (v as T) : fallback;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, RIDER_NAME_MAX) : '骑手';
  return {
    id: typeof raw.id === 'string' && raw.id.startsWith('rider-') ? raw.id : 'rider-default',
    name,
    handedness: pick(raw.handedness, RIDER_HANDEDNESS, 'right'),
    posture: pick(raw.posture, RIDER_POSTURES, 'auto'),
    cameraDefault: pick(raw.cameraDefault, RIDER_CAMERA_MODES, 'follow'),
    isDefault: Boolean(raw.isDefault),
    createdAt: num(raw.createdAt, Date.now()),
    updatedAt: num(raw.updatedAt, Date.now()),
  };
}

/** 严格校验单条档案：字段缺失/越界/类型不符返回 null（不抛错、不静默修正）。 */
export function validateRiderProfile(value: unknown): RiderProfile | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== 'string' || !raw.id.startsWith('rider-')) return null;
  if (typeof raw.name !== 'string' || raw.name.length === 0 || raw.name.length > RIDER_NAME_MAX) return null;
  if (!(RIDER_HANDEDNESS as readonly string[]).includes(raw.handedness as string)) return null;
  if (!(RIDER_POSTURES as readonly string[]).includes(raw.posture as string)) return null;
  if (!(RIDER_CAMERA_MODES as readonly string[]).includes(raw.cameraDefault as string)) return null;
  if (typeof raw.isDefault !== 'boolean') return null;
  if (typeof raw.createdAt !== 'number' || !Number.isFinite(raw.createdAt) || raw.createdAt < 0) return null;
  if (typeof raw.updatedAt !== 'number' || !Number.isFinite(raw.updatedAt) || raw.updatedAt < 0) return null;
  // 逐字段原样保留（严格校验不做改写）。
  return JSON.parse(JSON.stringify(value)) as RiderProfile;
}

export interface RidersPayload {
  version: 1;
  riders: RiderProfile[];
  invalidCount: number;
}

/**
 * 解码存储整包：version 不识别时整包弃用返回 null（回退单默认档案）；
 * version 合法时逐条 schema 校验，非法条目丢弃并计数（规格 §3.2）。
 */
export function decodeRidersPayload(text: string | null): RidersPayload | null {
  if (!text) return null;
  try {
    const raw = JSON.parse(text) as unknown;
    if (typeof raw !== 'object' || raw === null) return null;
    const obj = raw as Record<string, unknown>;
    if (obj.version !== 1 || !Array.isArray(obj.riders)) return null;
    const riders: RiderProfile[] = [];
    let invalidCount = 0;
    for (const item of obj.riders) {
      const record = validateRiderProfile(item);
      if (!record) {
        invalidCount += 1;
        continue;
      }
      riders.push(record);
    }
    return { version: 1, riders, invalidCount };
  } catch {
    return null;
  }
}

function newRiderId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `rider-${crypto.randomUUID()}`;
  }
  return `rider-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface RiderStore {
  getRiders(): RiderProfile[];
  getCurrentId(): string | null;
  getCurrent(): RiderProfile | null;
  setCurrentId(id: string): boolean;
  createRider(name?: string): RiderProfile | null;
  updateRider(id: string, patch: Partial<Pick<RiderProfile, 'name' | 'handedness' | 'posture' | 'cameraDefault'>>): boolean;
  deleteRider(id: string): boolean;
  setDefaultRider(id: string): boolean;
  subscribe(listener: () => void): () => void;
}

/**
 * RiderStore（需求7 P0）：localStorage 键 logan-cycling-riders-v1 + 当前骑手独立键
 * logan-cycling-riders-current，上限 8 条。解码严格校验、非法条目丢弃并计数；
 * 编辑路径 clamp 收敛；写入失败保留内存副本（对齐 store.ts 容错风格）。
 */
export function createRiderStore(storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage): RiderStore {
  let riders: RiderProfile[];
  {
    const payload = decodeRidersPayload(storage?.getItem(RIDER_STORAGE_KEY) ?? null);
    if (payload) {
      riders = payload.riders;
    } else {
      // 首次运行或版本不识别：回退单默认档案（规格 §3.4）。
      riders = [defaultRiderProfile()];
      persist();
    }
  }

  const listeners = new Set<() => void>();

  function persist(): void {
    try {
      storage?.setItem(RIDER_STORAGE_KEY, JSON.stringify({ version: 1, riders }));
    } catch {
      /* 容量满/隐私模式：保留内存态，下次变更重试 */
    }
  }

  function notify(): void {
    listeners.forEach((listener) => listener());
  }

  function find(id: string): RiderProfile | undefined {
    return riders.find((item) => item.id === id);
  }

  function ensureCurrentId(): string | null {
    const stored = decodeCurrentId(storage?.getItem(RIDER_CURRENT_KEY) ?? null);
    if (stored && find(stored)) return stored;
    const fallback = riders.find((item) => item.isDefault) ?? riders[0];
    return fallback ? fallback.id : null;
  }

  const store: RiderStore = {
    getRiders: () => riders.map((item) => ({ ...item })),
    getCurrentId: () => ensureCurrentId(),
    getCurrent: () => {
      const id = ensureCurrentId();
      return id ? find(id) ?? null : null;
    },
    setCurrentId(id: string): boolean {
      if (!find(id)) return false;
      try {
        storage?.setItem(RIDER_CURRENT_KEY, id);
      } catch {
        /* 保留内存态 */
      }
      notify();
      return true;
    },
    createRider(name?: string): RiderProfile | null {
      if (riders.length >= RIDER_LIMIT) return null;
      const now = Date.now();
      const isFirst = riders.length === 0;
      const record: RiderProfile = {
        ...defaultRiderProfile(name && name.trim() ? name.trim() : '新骑手'),
        id: newRiderId(),
        name: (name && name.trim() ? name.trim() : '新骑手').slice(0, RIDER_NAME_MAX),
        isDefault: isFirst,
        createdAt: now,
        updatedAt: now,
      };
      riders.push(record);
      persist();
      notify();
      return record;
    },
    updateRider(id, patch): boolean {
      const existing = find(id);
      if (!existing) return false;
      const updated = normalizeRiderProfile({
        ...existing,
        ...patch,
        name: patch.name !== undefined ? patch.name : existing.name,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: Date.now(),
        isDefault: existing.isDefault,
      });
      riders = riders.map((item) => (item.id === id ? updated : item));
      persist();
      notify();
      return true;
    },
    deleteRider(id: string): boolean {
      const existing = find(id);
      if (!existing || riders.length <= 1) return false;
      riders = riders.filter((item) => item.id !== id);
      if (existing.isDefault) {
        // 删除默认项时自动指派最新一项为默认（规格 §3.3）。
        const newest = riders[riders.length - 1];
        if (newest) {
          riders = riders.map((item) => (item.id === newest.id ? { ...item, isDefault: true } : item));
        }
      }
      persist();
      notify();
      return true;
    },
    setDefaultRider(id: string): boolean {
      if (!find(id)) return false;
      riders = riders.map((item) => ({ ...item, isDefault: item.id === id }));
      persist();
      notify();
      return true;
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  return store;
}
