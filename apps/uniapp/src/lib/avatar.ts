// ported from ../../src/avatar.ts — 契约、数据与口径逐字保持不变（uni-app H5 适配仅调整 import 位置，未改动任何逻辑）
import type {
  AvatarConfig,
  AvatarRecord,
  BodyParams,
  FaceShape,
  GearParams,
  GloveStyle,
  HairStyle,
  HeadParams,
  HelmetStyle,
  JerseyStyle,
  ShoeStyle,
} from './types';

/* ===== 枚举词表（顺序即分享编码索引，只可追加不可重排） ===== */

export const FACE_SHAPES: readonly FaceShape[] = ['oval', 'round', 'square', 'heart', 'long', 'diamond'];
export const HAIR_STYLES: readonly HairStyle[] = [
  'buzz', 'short', 'quiff', 'ponytail', 'bun', 'bob', 'curly', 'helmet-hidden',
];
export const HELMET_STYLES: readonly HelmetStyle[] = ['none', 'aero', 'road', 'mtb', 'classic'];
export const JERSEY_STYLES: readonly JerseyStyle[] = ['club', 'race', 'thermal'];
export const GLOVE_STYLES: readonly GloveStyle[] = ['none', 'short', 'full'];
export const SHOE_STYLES: readonly ShoeStyle[] = ['road', 'mtb', 'casual'];

/** 肤色预设色板（10 档）。 */
export const SKIN_TONES: readonly string[] = [
  '#F7D7C4', '#F2C6A0', '#E8B48C', '#D9A276', '#C68B62',
  '#B07A54', '#9A6745', '#7E523A', '#66422E', '#4E3324',
];

export const HAIR_COLORS: readonly string[] = [
  '#1B1B1F', '#2E2018', '#4A2F1D', '#6B4423', '#8C5A2B',
  '#A9713B', '#C0905A', '#D9B08C', '#B0B4B8', '#E8E2D6',
];

export const AVATAR_STORAGE_KEY = 'logan-cycling-avatars-v1';
export const AVATAR_LIMIT = 8;
export const AVATAR_NAME_MAX = 24;

/* ===== 参数范围常量 ===== */

export const BODY_HEIGHT_MIN = 150;
export const BODY_HEIGHT_MAX = 200;
export const BODY_WEIGHT_MIN = 0;
export const BODY_WEIGHT_MAX = 100;
export const LIMB_RATIO_MIN = 0.9;
export const LIMB_RATIO_MAX = 1.1;
export const ANGLE_MIN = -30;
export const ANGLE_MAX = 30;
export const BROW_HEIGHT_MIN = -10;
export const BROW_HEIGHT_MAX = 10;
export const EYE_SIZE_MIN = 60;
export const EYE_SIZE_MAX = 140;
export const EYE_SPACING_MIN = -15;
export const EYE_SPACING_MAX = 15;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeAvatarHex(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.round(clamp(num, min, max));
}

function pickEnum<T extends string>(value: unknown, table: readonly T[], fallback: T): T {
  return table.includes(value as T) ? (value as T) : fallback;
}

function clampColor(value: unknown, fallback: string): string {
  return normalizeAvatarHex(value, fallback);
}

/* ===== 默认值与预设 ===== */

export function defaultBodyParams(): BodyParams {
  return {
    heightCm: 175,
    weightIndex: 50,
    bodyShape: { slim: 30, athletic: 50, sturdy: 20 },
    armRatio: 1.0,
    legRatio: 1.0,
  };
}

export function defaultHeadParams(): HeadParams {
  return {
    faceShape: 'oval',
    hairStyle: 'short',
    hairColor: '#2E2018',
    skinTone: '#E8B48C',
    brow: { thickness: 50, angle: 0, height: 0 },
    eyes: { size: 100, spacing: 0, lidFold: 50 },
    nose: { width: 50, length: 50 },
    mouth: { width: 50, curve: 0 },
  };
}

export function defaultGearParams(): GearParams {
  return {
    helmet: 'road',
    jersey: { style: 'club', usePaintLink: true },
    gloves: 'short',
    shoes: 'road',
  };
}

export function makeAvatarConfig(name: string, overrides?: {
  body?: Partial<BodyParams>;
  head?: Partial<HeadParams>;
  gear?: Partial<GearParams>;
}): AvatarConfig {
  const body = { ...defaultBodyParams(), ...(overrides?.body ?? {}) };
  body.bodyShape = { ...defaultBodyParams().bodyShape, ...(overrides?.body?.bodyShape ?? {}) };
  const head = { ...defaultHeadParams(), ...(overrides?.head ?? {}) };
  head.brow = { ...defaultHeadParams().brow, ...(overrides?.head?.brow ?? {}) };
  head.eyes = { ...defaultHeadParams().eyes, ...(overrides?.head?.eyes ?? {}) };
  head.nose = { ...defaultHeadParams().nose, ...(overrides?.head?.nose ?? {}) };
  head.mouth = { ...defaultHeadParams().mouth, ...(overrides?.head?.mouth ?? {}) };
  const gear = { ...defaultGearParams(), ...(overrides?.gear ?? {}) };
  gear.jersey = { ...defaultGearParams().jersey, ...(overrides?.gear?.jersey ?? {}) };
  return normalizeAvatarConfig({
    version: 1,
    name: name.slice(0, AVATAR_NAME_MAX),
    body,
    head,
    gear,
  } as AvatarConfig);
}

/** 编辑路径：把任意输入收敛到合法 AvatarConfig（clamp 收敛，不拒绝）。 */
export function normalizeAvatarConfig(value: unknown): AvatarConfig {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const bodyRaw = (typeof raw.body === 'object' && raw.body !== null ? raw.body : {}) as Record<string, unknown>;
  const shapeRaw = (typeof bodyRaw.bodyShape === 'object' && bodyRaw.bodyShape !== null ? bodyRaw.bodyShape : {}) as Record<string, unknown>;
  const headRaw = (typeof raw.head === 'object' && raw.head !== null ? raw.head : {}) as Record<string, unknown>;
  const browRaw = (typeof headRaw.brow === 'object' && headRaw.brow !== null ? headRaw.brow : {}) as Record<string, unknown>;
  const eyesRaw = (typeof headRaw.eyes === 'object' && headRaw.eyes !== null ? headRaw.eyes : {}) as Record<string, unknown>;
  const noseRaw = (typeof headRaw.nose === 'object' && headRaw.nose !== null ? headRaw.nose : {}) as Record<string, unknown>;
  const mouthRaw = (typeof headRaw.mouth === 'object' && headRaw.mouth !== null ? headRaw.mouth : {}) as Record<string, unknown>;
  const gearRaw = (typeof raw.gear === 'object' && raw.gear !== null ? raw.gear : {}) as Record<string, unknown>;
  const jerseyRaw = (typeof gearRaw.jersey === 'object' && gearRaw.jersey !== null ? gearRaw.jersey : {}) as Record<string, unknown>;

  const jersey: GearParams['jersey'] = {
    style: pickEnum(jerseyRaw.style, JERSEY_STYLES, 'club'),
    usePaintLink: jerseyRaw.usePaintLink === undefined ? true : Boolean(jerseyRaw.usePaintLink),
  };
  if (jerseyRaw.primaryOverride !== undefined && jerseyRaw.primaryOverride !== null) {
    jersey.primaryOverride = clampColor(jerseyRaw.primaryOverride, '#E9E7E2');
  }
  if (jerseyRaw.secondaryOverride !== undefined && jerseyRaw.secondaryOverride !== null) {
    jersey.secondaryOverride = clampColor(jerseyRaw.secondaryOverride, '#C8A96A');
  }
  if (jerseyRaw.accentOverride !== undefined && jerseyRaw.accentOverride !== null) {
    jersey.accentOverride = clampColor(jerseyRaw.accentOverride, '#C8102E');
  }

  const shapeSumBase = clampInt(shapeRaw.slim, 0, 100, 30)
    + clampInt(shapeRaw.athletic, 0, 100, 50)
    + clampInt(shapeRaw.sturdy, 0, 100, 20);
  const scale = shapeSumBase > 0 ? 100 / shapeSumBase : 1;

  return {
    version: 1,
    name: typeof raw.name === 'string' ? raw.name.slice(0, AVATAR_NAME_MAX) : '骑手',
    body: {
      heightCm: clampInt(bodyRaw.heightCm, BODY_HEIGHT_MIN, BODY_HEIGHT_MAX, 175),
      weightIndex: clampInt(bodyRaw.weightIndex, BODY_WEIGHT_MIN, BODY_WEIGHT_MAX, 50),
      bodyShape: {
        slim: Math.round(clampInt(shapeRaw.slim, 0, 100, 30) * scale),
        athletic: Math.round(clampInt(shapeRaw.athletic, 0, 100, 50) * scale),
        sturdy: Math.round(clampInt(shapeRaw.sturdy, 0, 100, 20) * scale),
      },
      armRatio: clamp(typeof bodyRaw.armRatio === 'number' && Number.isFinite(bodyRaw.armRatio) ? bodyRaw.armRatio : 1.0, LIMB_RATIO_MIN, LIMB_RATIO_MAX),
      legRatio: clamp(typeof bodyRaw.legRatio === 'number' && Number.isFinite(bodyRaw.legRatio) ? bodyRaw.legRatio : 1.0, LIMB_RATIO_MIN, LIMB_RATIO_MAX),
    },
    head: {
      faceShape: pickEnum(headRaw.faceShape, FACE_SHAPES, 'oval'),
      hairStyle: pickEnum(headRaw.hairStyle, HAIR_STYLES, 'short'),
      hairColor: clampColor(headRaw.hairColor, '#2E2018'),
      skinTone: clampColor(headRaw.skinTone, '#E8B48C'),
      brow: {
        thickness: clampInt(browRaw.thickness, 0, 100, 50),
        angle: clampInt(browRaw.angle, ANGLE_MIN, ANGLE_MAX, 0),
        height: clampInt(browRaw.height, BROW_HEIGHT_MIN, BROW_HEIGHT_MAX, 0),
      },
      eyes: {
        size: clampInt(eyesRaw.size, EYE_SIZE_MIN, EYE_SIZE_MAX, 100),
        spacing: clampInt(eyesRaw.spacing, EYE_SPACING_MIN, EYE_SPACING_MAX, 0),
        lidFold: clampInt(eyesRaw.lidFold, 0, 100, 50),
      },
      nose: {
        width: clampInt(noseRaw.width, 0, 100, 50),
        length: clampInt(noseRaw.length, 0, 100, 50),
      },
      mouth: {
        width: clampInt(mouthRaw.width, 0, 100, 50),
        curve: clampInt(mouthRaw.curve, ANGLE_MIN, ANGLE_MAX, 0),
      },
    },
    gear: {
      helmet: pickEnum(gearRaw.helmet, HELMET_STYLES, 'road'),
      jersey,
      gloves: pickEnum(gearRaw.gloves, GLOVE_STYLES, 'short'),
      shoes: pickEnum(gearRaw.shoes, SHOE_STYLES, 'road'),
    },
  };
}

/** 解码路径：严格校验，非法返回 null（不抛错、不静默修正）。 */
export function validateAvatarConfig(value: unknown): AvatarConfig | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (raw.version !== 1) return null;
  if (typeof raw.name !== 'string' || raw.name.length > AVATAR_NAME_MAX) return null;
  const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
  const inRange = (v: unknown, min: number, max: number): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
  const inEnum = <T extends string>(v: unknown, table: readonly T[]): v is T =>
    typeof v === 'string' && (table as readonly string[]).includes(v);

  const body = raw.body;
  const head = raw.head;
  const gear = raw.gear;
  if (typeof body !== 'object' || body === null || typeof head !== 'object' || head === null || typeof gear !== 'object' || gear === null) return null;
  const b = body as Record<string, unknown>;
  const h = head as Record<string, unknown>;
  const g = gear as Record<string, unknown>;
  if (!inRange(b.heightCm, BODY_HEIGHT_MIN, BODY_HEIGHT_MAX)) return null;
  if (!inRange(b.weightIndex, BODY_WEIGHT_MIN, BODY_WEIGHT_MAX)) return null;
  if (typeof b.armRatio !== 'number' || b.armRatio < LIMB_RATIO_MIN || b.armRatio > LIMB_RATIO_MAX) return null;
  if (typeof b.legRatio !== 'number' || b.legRatio < LIMB_RATIO_MIN || b.legRatio > LIMB_RATIO_MAX) return null;
  const shape = b.bodyShape;
  if (typeof shape !== 'object' || shape === null) return null;
  const s = shape as Record<string, unknown>;
  if (!inRange(s.slim, 0, 100) || !inRange(s.athletic, 0, 100) || !inRange(s.sturdy, 0, 100)) return null;

  if (!inEnum(h.faceShape, FACE_SHAPES)) return null;
  if (!inEnum(h.hairStyle, HAIR_STYLES)) return null;
  if (!isHex(h.hairColor) || !isHex(h.skinTone)) return null;
  const brow = h.brow;
  const eyes = h.eyes;
  const nose = h.nose;
  const mouth = h.mouth;
  if (typeof brow !== 'object' || brow === null || typeof eyes !== 'object' || eyes === null
    || typeof nose !== 'object' || nose === null || typeof mouth !== 'object' || mouth === null) return null;
  const br = brow as Record<string, unknown>;
  const ey = eyes as Record<string, unknown>;
  const no = nose as Record<string, unknown>;
  const mo = mouth as Record<string, unknown>;
  if (!inRange(br.thickness, 0, 100) || !inRange(br.angle, ANGLE_MIN, ANGLE_MAX) || !inRange(br.height, BROW_HEIGHT_MIN, BROW_HEIGHT_MAX)) return null;
  if (!inRange(ey.size, EYE_SIZE_MIN, EYE_SIZE_MAX) || !inRange(ey.spacing, EYE_SPACING_MIN, EYE_SPACING_MAX) || !inRange(ey.lidFold, 0, 100)) return null;
  if (!inRange(no.width, 0, 100) || !inRange(no.length, 0, 100)) return null;
  if (!inRange(mo.width, 0, 100) || !inRange(mo.curve, ANGLE_MIN, ANGLE_MAX)) return null;

  if (!inEnum(g.helmet, HELMET_STYLES)) return null;
  if (!inEnum(g.gloves, GLOVE_STYLES)) return null;
  if (!inEnum(g.shoes, SHOE_STYLES)) return null;
  const jersey = g.jersey;
  if (typeof jersey !== 'object' || jersey === null) return null;
  const j = jersey as Record<string, unknown>;
  if (!inEnum(j.style, JERSEY_STYLES)) return null;
  if (typeof j.usePaintLink !== 'boolean') return null;
  if (j.primaryOverride !== undefined && !isHex(j.primaryOverride)) return null;
  if (j.secondaryOverride !== undefined && !isHex(j.secondaryOverride)) return null;
  if (j.accentOverride !== undefined && !isHex(j.accentOverride)) return null;

  // 逐字段原样保留（严格校验不做改写；数值精度由调用方保证）。
  return JSON.parse(JSON.stringify(value)) as AvatarConfig;
}

/* ===== 预设（3 个，logan-club 为默认） ===== */

export function presetAvatarRecords(): AvatarRecord[] {
  const now = Date.now();
  const mk = (
    id: string,
    name: string,
    overrides: { body?: Partial<BodyParams>; head?: Partial<HeadParams>; gear?: Partial<GearParams> },
    isDefault: boolean,
  ): AvatarRecord => ({
    ...makeAvatarConfig(name, overrides),
    id,
    createdAt: now,
    updatedAt: now,
    isDefault,
  });
  return [
    mk('preset-logan-club', 'logan-club', {
      body: { heightCm: 175, bodyShape: { slim: 30, athletic: 50, sturdy: 20 } },
      head: { hairStyle: 'quiff' },
      gear: { helmet: 'road', jersey: { style: 'club', usePaintLink: true } },
    }, true),
    mk('preset-sprint-ace', 'sprint-ace', {
      body: { heightCm: 172, bodyShape: { slim: 55, athletic: 40, sturdy: 5 } },
      head: { hairStyle: 'ponytail', hairColor: '#4A2F1D' },
      gear: { helmet: 'aero', jersey: { style: 'race', usePaintLink: true } },
    }, false),
    mk('preset-endure-veteran', 'endure-veteran', {
      body: { heightCm: 183, bodyShape: { slim: 15, athletic: 40, sturdy: 45 } },
      head: { hairStyle: 'short', hairColor: '#6B4423' },
      gear: { helmet: 'road', jersey: { style: 'thermal', usePaintLink: false, primaryOverride: '#1F4E79', secondaryOverride: '#C8A96A', accentOverride: '#C8102E' } },
    }, false),
  ];
}

/* ===== localStorage 持久化 ===== */

interface AvatarStorePayload {
  version: 1;
  activeId: string | null;
  avatars: AvatarRecord[];
}

function decodePayload(text: string | null): AvatarStorePayload | null {
  if (!text) return null;
  try {
    const raw = JSON.parse(text) as unknown;
    if (typeof raw !== 'object' || raw === null) return null;
    const obj = raw as Record<string, unknown>;
    if (obj.version !== 1 || !Array.isArray(obj.avatars)) return null;
    const avatars: AvatarRecord[] = [];
    for (const item of obj.avatars) {
      if (typeof item !== 'object' || item === null) return null;
      const record = item as Record<string, unknown>;
      if (typeof record.id !== 'string' || !record.id) return null;
      if (typeof record.createdAt !== 'number' || typeof record.updatedAt !== 'number') return null;
      if (typeof record.isDefault !== 'boolean') return null;
      const config = validateAvatarConfig(record);
      if (!config) return null;
      avatars.push({ ...config, id: record.id, createdAt: record.createdAt, updatedAt: record.updatedAt, isDefault: record.isDefault });
    }
    const activeId = typeof obj.activeId === 'string' && avatars.some((a) => a.id === obj.activeId)
      ? obj.activeId
      : null;
    return { version: 1, activeId, avatars };
  } catch {
    return null;
  }
}

function newAvatarId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `av-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface AvatarStore {
  getAvatars(): AvatarRecord[];
  getActiveAvatar(): AvatarRecord | null;
  getActiveAvatarId(): string | null;
  setActiveAvatar(id: string): boolean;
  createAvatar(config: AvatarConfig, name?: string): AvatarRecord | null;
  updateAvatar(id: string, patch: Partial<AvatarConfig>): boolean;
  deleteAvatar(id: string): boolean;
  setDefaultAvatar(id: string): boolean;
  exportJson(): string;
  importJson(text: string): { imported: number; skipped: number };
  subscribe(listener: () => void): () => void;
}

/**
 * AvatarStore（P0）：localStorage 键 logan-cycling-avatars-v1，上限 8 条。
 * 解码严格校验（非法整体视为空库，不抛错）；编辑路径 clamp 收敛。
 * 超上限 createAvatar 时淘汰最早的非默认形象（默认形象受保护）。
 */
export function createAvatarStore(storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage): AvatarStore {
  let payload: AvatarStorePayload = decodePayload(storage?.getItem(AVATAR_STORAGE_KEY) ?? null)
    ?? { version: 1, activeId: null, avatars: [] };
  if (payload.avatars.length === 0 && storage) {
    // 首次运行：注入 3 个预设，logan-club 为默认形象。
    const seeds = presetAvatarRecords();
    payload = { version: 1, activeId: seeds[0].id, avatars: seeds };
    persist();
  }

  const listeners = new Set<() => void>();

  function persist(): void {
    try {
      storage?.setItem(AVATAR_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* 容量满/隐私模式：保留内存态，下次变更重试 */
    }
  }

  function notify(): void {
    listeners.forEach((listener) => listener());
  }

  function find(id: string): AvatarRecord | undefined {
    return payload.avatars.find((item) => item.id === id);
  }

  function ensureActive(): void {
    if (payload.activeId && !find(payload.activeId)) payload.activeId = null;
    if (!payload.activeId) {
      const fallback = payload.avatars.find((item) => item.isDefault) ?? payload.avatars[0];
      payload.activeId = fallback ? fallback.id : null;
    }
  }

  const store: AvatarStore = {
    getAvatars: () => payload.avatars.map((item) => ({ ...item, body: { ...item.body, bodyShape: { ...item.body.bodyShape } }, head: JSON.parse(JSON.stringify(item.head)), gear: JSON.parse(JSON.stringify(item.gear)) })),
    getActiveAvatar: () => {
      ensureActive();
      return payload.activeId ? store.getAvatars().find((item) => item.id === payload.activeId) ?? null : null;
    },
    getActiveAvatarId: () => {
      ensureActive();
      return payload.activeId;
    },
    setActiveAvatar(id: string): boolean {
      if (!find(id)) return false;
      payload.activeId = id;
      persist();
      notify();
      return true;
    },
    createAvatar(config: AvatarConfig, name?: string): AvatarRecord | null {
      if (payload.avatars.length >= AVATAR_LIMIT) {
        const evictable = payload.avatars.find((item) => !item.isDefault);
        if (!evictable) return null;
        payload.avatars = payload.avatars.filter((item) => item.id !== evictable.id);
      }
      const now = Date.now();
      const isFirst = payload.avatars.length === 0;
      const record: AvatarRecord = {
        ...normalizeAvatarConfig(config),
        name: (name ?? config.name ?? '').slice(0, AVATAR_NAME_MAX) || '骑手',
        id: newAvatarId(),
        createdAt: now,
        updatedAt: now,
        isDefault: isFirst,
      };
      payload.avatars.push(record);
      payload.activeId = record.id;
      persist();
      notify();
      return record;
    },
    updateAvatar(id: string, patch: Partial<AvatarConfig>): boolean {
      const existing = find(id);
      if (!existing) return false;
      const merged = normalizeAvatarConfig({
        ...existing,
        ...patch,
        body: { ...existing.body, ...(patch.body ?? {}) },
        head: { ...existing.head, ...(patch.head ?? {}) },
        gear: { ...existing.gear, ...(patch.gear ?? {}) },
      });
      const mergedJersey = {
        ...existing.gear.jersey,
        ...(patch.gear?.jersey ?? {}),
      };
      merged.gear.jersey = mergedJersey;
      const updated: AvatarRecord = {
        ...merged,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: Date.now(),
        isDefault: existing.isDefault,
      };
      payload.avatars = payload.avatars.map((item) => (item.id === id ? updated : item));
      persist();
      notify();
      return true;
    },
    deleteAvatar(id: string): boolean {
      const existing = find(id);
      if (!existing || existing.isDefault) return false;
      payload.avatars = payload.avatars.filter((item) => item.id !== id);
      ensureActive();
      persist();
      notify();
      return true;
    },
    setDefaultAvatar(id: string): boolean {
      if (!find(id)) return false;
      payload.avatars = payload.avatars.map((item) => ({ ...item, isDefault: item.id === id }));
      persist();
      notify();
      return true;
    },
    exportJson: () => JSON.stringify(payload, null, 2),
    importJson(text: string): { imported: number; skipped: number } {
      let imported = 0;
      let skipped = 0;
      try {
        const raw = JSON.parse(text) as unknown;
        const arr = Array.isArray(raw) ? raw : (typeof raw === 'object' && raw !== null && Array.isArray((raw as Record<string, unknown>).avatars) ? (raw as Record<string, unknown>).avatars as unknown[] : null);
        if (!arr) return { imported: 0, skipped: 1 };
        for (const item of arr) {
          const config = validateAvatarConfig(item);
          if (!config) {
            skipped += 1;
            continue;
          }
          const existing = typeof (item as Record<string, unknown>).id === 'string'
            ? find((item as Record<string, unknown>).id as string)
            : undefined;
          if (existing) {
            store.updateAvatar(existing.id, config);
          } else {
            const record: AvatarRecord = {
              ...normalizeAvatarConfig(config),
              id: newAvatarId(),
              createdAt: Date.now(),
              updatedAt: Date.now(),
              isDefault: false,
            };
            payload.avatars.push(record);
          }
          imported += 1;
        }
      } catch {
        return { imported: 0, skipped: 1 };
      }
      ensureActive();
      persist();
      notify();
      return { imported, skipped };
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

/* ===== 分享链接 a 段编解码（紧凑 base64url，目标 ≤120 字符） ===== */

const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toChar(index: number): string {
  return B64_ALPHABET.charAt(index);
}

function fromChar(ch: string): number {
  const index = B64_ALPHABET.indexOf(ch);
  return index < 0 ? -1 : index;
}

function quant63(value: number, min: number, max: number): number {
  return Math.round(((clamp(value, min, max) - min) / (max - min)) * 63);
}

function dequant63(index: number, min: number, max: number): number {
  return min + (index / 63) * (max - min);
}

function colorToChars(hex: string): string {
  const value = parseInt(hex.slice(1), 16);
  return [
    toChar((value >> 18) & 63),
    toChar((value >> 12) & 63),
    toChar((value >> 6) & 63),
    toChar(value & 63),
  ].join('');
}

function colorFromChars(text: string, offset: number): string | null {
  const parts: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const v = fromChar(text.charAt(offset + i));
    if (v < 0) return null;
    parts.push(v);
  }
  const value = (parts[0] << 18) | (parts[1] << 12) | (parts[2] << 6) | parts[3];
  return `#${value.toString(16).padStart(6, '0').toUpperCase()}`;
}

/**
 * 编码 AvatarConfig 为紧凑 base64url（33 字符，不含 name）。
 * 字段序：版本|脸型|发型|头盔|骑行服|手套|锁鞋|涂装联动|身高|体重|体型×3|臂比|腿比
 *        |眉×3|眼×3|鼻×2|嘴×2|肤色|发色
 */
export function encodeAvatarConfig(config: AvatarConfig): string {
  const c = normalizeAvatarConfig(config);
  const chars: string[] = [];
  chars.push(toChar(0)); // version 1
  chars.push(toChar(FACE_SHAPES.indexOf(c.head.faceShape)));
  chars.push(toChar(HAIR_STYLES.indexOf(c.head.hairStyle)));
  chars.push(toChar(HELMET_STYLES.indexOf(c.gear.helmet)));
  chars.push(toChar(JERSEY_STYLES.indexOf(c.gear.jersey.style)));
  chars.push(toChar(GLOVE_STYLES.indexOf(c.gear.gloves)));
  chars.push(toChar(SHOE_STYLES.indexOf(c.gear.shoes)));
  chars.push(toChar(c.gear.jersey.usePaintLink ? 1 : 0));
  chars.push(toChar(clamp(c.body.heightCm - BODY_HEIGHT_MIN, 0, 50)));
  chars.push(toChar(quant63(c.body.weightIndex, BODY_WEIGHT_MIN, BODY_WEIGHT_MAX)));
  chars.push(toChar(quant63(c.body.bodyShape.slim, 0, 100)));
  chars.push(toChar(quant63(c.body.bodyShape.athletic, 0, 100)));
  chars.push(toChar(quant63(c.body.bodyShape.sturdy, 0, 100)));
  chars.push(toChar(Math.round(((c.body.armRatio - LIMB_RATIO_MIN) / (LIMB_RATIO_MAX - LIMB_RATIO_MIN)) * 40)));
  chars.push(toChar(Math.round(((c.body.legRatio - LIMB_RATIO_MIN) / (LIMB_RATIO_MAX - LIMB_RATIO_MIN)) * 40)));
  chars.push(toChar(quant63(c.head.brow.thickness, 0, 100)));
  chars.push(toChar(quant63(c.head.brow.angle, ANGLE_MIN, ANGLE_MAX)));
  chars.push(toChar(quant63(c.head.brow.height, BROW_HEIGHT_MIN, BROW_HEIGHT_MAX)));
  chars.push(toChar(quant63(c.head.eyes.size, EYE_SIZE_MIN, EYE_SIZE_MAX)));
  chars.push(toChar(quant63(c.head.eyes.spacing, EYE_SPACING_MIN, EYE_SPACING_MAX)));
  chars.push(toChar(quant63(c.head.eyes.lidFold, 0, 100)));
  chars.push(toChar(quant63(c.head.nose.width, 0, 100)));
  chars.push(toChar(quant63(c.head.nose.length, 0, 100)));
  chars.push(toChar(quant63(c.head.mouth.width, 0, 100)));
  chars.push(toChar(quant63(c.head.mouth.curve, ANGLE_MIN, ANGLE_MAX)));
  chars.push(colorToChars(c.head.skinTone));
  chars.push(colorToChars(c.head.hairColor));
  return chars.join('');
}

/** 解码 a 段：严格校验，非法返回 null（不抛错）。 */
export function decodeAvatarConfig(token: string): AvatarConfig | null {
  if (typeof token !== 'string' || token.length !== 33) return null;
  for (const ch of token) {
    if (!B64_ALPHABET.includes(ch)) return null;
  }
  const idx = (i: number): number => fromChar(token.charAt(i));
  if (idx(0) !== 0) return null; // version 1
  const faceShapeIdx = idx(1);
  const hairIdx = idx(2);
  const helmetIdx = idx(3);
  const jerseyIdx = idx(4);
  const glovesIdx = idx(5);
  const shoesIdx = idx(6);
  if (faceShapeIdx >= FACE_SHAPES.length || hairIdx >= HAIR_STYLES.length
    || helmetIdx >= HELMET_STYLES.length || jerseyIdx >= JERSEY_STYLES.length
    || glovesIdx >= GLOVE_STYLES.length || shoesIdx >= SHOE_STYLES.length) return null;
  const skinTone = colorFromChars(token, 25);
  const hairColor = colorFromChars(token, 29);
  if (!skinTone || !hairColor) return null;

  const q = (i: number, min: number, max: number): number => dequant63(idx(i), min, max);
  const round1 = (v: number): number => Math.round(v * 100) / 100;
  const ratio = (i: number): number => round1(LIMB_RATIO_MIN + (idx(i) / 40) * (LIMB_RATIO_MAX - LIMB_RATIO_MIN));
  if (ratio(13) < LIMB_RATIO_MIN || ratio(13) > LIMB_RATIO_MAX) return null;
  const candidate: AvatarConfig = {
    version: 1,
    name: '',
    body: {
      heightCm: BODY_HEIGHT_MIN + idx(8),
      weightIndex: Math.round(q(9, BODY_WEIGHT_MIN, BODY_WEIGHT_MAX)),
      bodyShape: {
        slim: Math.round(q(10, 0, 100)),
        athletic: Math.round(q(11, 0, 100)),
        sturdy: Math.round(q(12, 0, 100)),
      },
      armRatio: ratio(13),
      legRatio: ratio(14),
    },
    head: {
      faceShape: FACE_SHAPES[faceShapeIdx],
      hairStyle: HAIR_STYLES[hairIdx],
      hairColor,
      skinTone,
      brow: {
        thickness: Math.round(q(15, 0, 100)),
        angle: Math.round(q(16, ANGLE_MIN, ANGLE_MAX)),
        height: Math.round(q(17, BROW_HEIGHT_MIN, BROW_HEIGHT_MAX)),
      },
      eyes: {
        size: Math.round(q(18, EYE_SIZE_MIN, EYE_SIZE_MAX)),
        spacing: Math.round(q(19, EYE_SPACING_MIN, EYE_SPACING_MAX)),
        lidFold: Math.round(q(20, 0, 100)),
      },
      nose: {
        width: Math.round(q(21, 0, 100)),
        length: Math.round(q(22, 0, 100)),
      },
      mouth: {
        width: Math.round(q(23, 0, 100)),
        curve: Math.round(q(24, ANGLE_MIN, ANGLE_MAX)),
      },
    },
    gear: {
      helmet: HELMET_STYLES[helmetIdx],
      jersey: { style: JERSEY_STYLES[jerseyIdx], usePaintLink: idx(7) === 1 },
      gloves: GLOVE_STYLES[glovesIdx],
      shoes: SHOE_STYLES[shoesIdx],
    },
  };
  return validateAvatarConfig(candidate);
}
