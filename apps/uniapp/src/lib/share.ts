// ported from ../../src/share.ts — 契约、数据与口径逐字保持不变（uni-app H5 适配仅调整 import 位置，未改动任何逻辑）
import type { AvatarConfig, BuildState, PaintConfig } from './types';
import { decodeAvatarConfig, encodeAvatarConfig } from './avatar';
import { isKnownAccessoryId } from './catalog';

export const SHARE_HASH_PREFIX = '#b=';
export const SHARE_AVATAR_SEGMENT_PREFIX = '&a=';

function normalizeHex(value: string): string | null {
  const trimmed = value.trim();
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return /^#[0-9a-fA-F]{6}$/.test(withHash) ? withHash : null;
}

export function encodeBuildState(state: BuildState): string {
  const payload = {
    v: 1,
    f: state.frameId,
    g: state.groupsetId,
    wf: state.frontWheelId,
    wr: state.rearWheelId,
    p: state.paint
  };
  // F-NEW-011：座舱配件为可选字段，仅在已安装且 id 有效时追加（排在 p 之后，旧字段序列不变）。
  if (isKnownAccessoryId('handlebar', state.handlebarId)) {
    (payload as Record<string, unknown>).hb = state.handlebarId;
  }
  if (isKnownAccessoryId('computer', state.computerId)) {
    (payload as Record<string, unknown>).cp = state.computerId;
  }
  if (isKnownAccessoryId('mount', state.mountId)) {
    (payload as Record<string, unknown>).mt = state.mountId;
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeBuildState(token: string): BuildState | null {
  try {
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(bytes)) as {
      f?: unknown;
      g?: unknown;
      wf?: unknown;
      wr?: unknown;
      p?: unknown;
      hb?: unknown;
      cp?: unknown;
      mt?: unknown;
    };
    if (typeof data.f !== 'string' || typeof data.g !== 'string' || typeof data.wf !== 'string' || typeof data.wr !== 'string') {
      return null;
    }
    const paint = normalizeSharedPaint(data.p);
    if (!paint) return null;
    const state: BuildState = {
      frameId: data.f,
      groupsetId: data.g,
      frontWheelId: data.wf,
      rearWheelId: data.wr,
      paint
    };
    // F-NEW-011：旧 token 无 hb/cp/mt 字段 → 三个配件保持缺省（未装）；
    // 字段存在但非字符串或不在目录内 → 该件按未装处理，其余字段仍照常载入。
    if (typeof data.hb === 'string' && isKnownAccessoryId('handlebar', data.hb)) {
      state.handlebarId = data.hb;
    }
    if (typeof data.cp === 'string' && isKnownAccessoryId('computer', data.cp)) {
      state.computerId = data.cp;
    }
    if (typeof data.mt === 'string' && isKnownAccessoryId('mount', data.mt)) {
      state.mountId = data.mt;
    }
    return state;
  } catch {
    return null;
  }
}

function normalizeSharedPaint(raw: unknown): PaintConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const hex = (key: string): string | null => {
    const value = typeof source[key] === 'string' ? normalizeHex(source[key] as string) : null;
    return value ? value.toLowerCase() : null;
  };
  const colors: Record<string, string> = {};
  for (const key of ['primary', 'secondary', 'accent', 'logo']) {
    const value = hex(key);
    if (!value) return null;
    colors[key] = value;
  }
  const pick = <T extends string>(key: string, allowed: readonly T[]): T | null =>
    allowed.includes(source[key] as T) ? (source[key] as T) : null;
  const activeZone = pick('activeZone', ['primary', 'secondary', 'accent', 'logo'] as const);
  const material = pick('material', ['solid', 'crackle', 'chameleon'] as const);
  const finish = pick('finish', ['gloss', 'pearl', 'metallic', 'matte'] as const);
  const splitMode = pick('splitMode', ['single', 'dual', 'triple'] as const);
  const num = (key: string): number | null =>
    typeof source[key] === 'number' && Number.isFinite(source[key] as number) ? (source[key] as number) : null;
  const gradient = num('gradient');
  const split1 = num('split1');
  const split2 = num('split2');
  const angle1 = num('angle1');
  const angle2 = num('angle2');
  if (!activeZone || !material || !finish || !splitMode) return null;
  if (gradient === null || split1 === null || split2 === null || angle1 === null || angle2 === null) return null;
  return {
    primary: colors.primary,
    secondary: colors.secondary,
    accent: colors.accent,
    logo: colors.logo,
    activeZone,
    material,
    finish,
    splitMode,
    gradient,
    split1,
    split2,
    angle1,
    angle2
  };
}

/* ===== 双段分享链接：#b=<bike>&a=<avatar>（a 段非法不影响 b 段载入） ===== */

export interface ParsedShareHash {
  bike: BuildState | null;
  avatar: AvatarConfig | null;
  /** a 段是否存在于链接中（存在但解码失败时 avatar 为 null）。 */
  hasAvatarSegment: boolean;
}

/** 构建完整分享 hash：avatar 为 null/undefined 时只输出 #b= 段。 */
export function buildShareHash(state: BuildState, avatar?: AvatarConfig | null): string {
  const bikeToken = encodeBuildState(state);
  if (!avatar) return `${SHARE_HASH_PREFIX}${bikeToken}`;
  return `${SHARE_HASH_PREFIX}${bikeToken}${SHARE_AVATAR_SEGMENT_PREFIX}${encodeAvatarConfig(avatar)}`;
}

/** 解析分享 hash，b 段与 a 段独立解码；a 段非法返回 avatar=null 且不影响 bike。 */
export function parseShareHash(hash: string): ParsedShareHash {
  const result: ParsedShareHash = { bike: null, avatar: null, hasAvatarSegment: false };
  if (typeof hash !== 'string') return result;
  const body = hash.startsWith('#') ? hash.slice(1) : hash;
  for (const segment of body.split('&')) {
    if (segment.startsWith('b=')) {
      result.bike = decodeBuildState(segment.slice(2));
    } else if (segment.startsWith('a=')) {
      result.hasAvatarSegment = true;
      result.avatar = decodeAvatarConfig(segment.slice(2));
    }
  }
  return result;
}
