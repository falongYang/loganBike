// ported from ../../src/share.ts — 契约、数据与口径逐字保持不变（uni-app H5 适配仅调整 import 位置，未改动任何逻辑）
import type { BuildState, PaintConfig } from './types';

export const SHARE_HASH_PREFIX = '#b=';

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
    };
    if (typeof data.f !== 'string' || typeof data.g !== 'string' || typeof data.wf !== 'string' || typeof data.wr !== 'string') {
      return null;
    }
    const paint = normalizeSharedPaint(data.p);
    if (!paint) return null;
    return {
      frameId: data.f,
      groupsetId: data.g,
      frontWheelId: data.wf,
      rearWheelId: data.wr,
      paint
    };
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
