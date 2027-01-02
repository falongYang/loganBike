// F-PAINT 涂装页纯逻辑：HEX 归一/校验、预设匹配、分拼滑杆规则。
// 不依赖 Vue / DOM，供 paint.vue 与 tests/paint-rules.test.ts 共用。
import { DEFAULT_PAINT, PAINT_PRESETS } from '../lib/catalog';
import type { PaintPreset } from '../lib/catalog';
import type {
  PaintConfig,
  PaintFinish,
  PaintMaterial,
  PaintZone,
  SplitMode
} from '../lib/types';

export type PaintTab = 'color' | 'design' | 'logo';

export type PaintSliderKey = 'gradient' | 'split1' | 'split2' | 'angle1' | 'angle2';

export interface PaintSliderRule {
  key: PaintSliderKey;
  label: string;
  min: number;
  max: number;
  suffix: '%' | '°';
}

export const HEX_INVALID_MESSAGE = '请输入 6 位 HEX 色值';

export const PAINT_TAB_DEFAULT: PaintTab = 'color';

/** F-PAINT-005：gradient∈[0,100]，split1/split2∈[5,95]，angle1/angle2∈[0,180]。 */
export const PAINT_SLIDER_CONFIG: Record<PaintSliderKey, PaintSliderRule> = {
  gradient: { key: 'gradient', label: '渐变范围', min: 0, max: 100, suffix: '%' },
  split1: { key: 'split1', label: '分色位置 1', min: 5, max: 95, suffix: '%' },
  split2: { key: 'split2', label: '分色位置 2', min: 5, max: 95, suffix: '%' },
  angle1: { key: 'angle1', label: '分界线角度 1', min: 0, max: 180, suffix: '°' },
  angle2: { key: 'angle2', label: '分界线角度 2', min: 0, max: 180, suffix: '°' }
};

export const PAINT_SLIDER_LIST: PaintSliderRule[] = [
  PAINT_SLIDER_CONFIG.gradient,
  PAINT_SLIDER_CONFIG.split1,
  PAINT_SLIDER_CONFIG.split2,
  PAINT_SLIDER_CONFIG.angle1,
  PAINT_SLIDER_CONFIG.angle2
];

export const PAINT_ZONE_LABELS: Record<PaintZone, string> = {
  primary: '主色',
  secondary: '中段',
  accent: '副色',
  logo: 'LOGO'
};

export const PAINT_ZONES: PaintZone[] = ['primary', 'secondary', 'accent', 'logo'];

export const PAINT_MATERIAL_LABELS: Record<PaintMaterial, string> = {
  solid: '纯色漆',
  crackle: '冰裂',
  chameleon: '变色龙'
};

export const PAINT_FINISH_LABELS: Record<PaintFinish, string> = {
  gloss: '亮光',
  pearl: '珠光',
  metallic: '金属',
  matte: '哑光'
};

export const SPLIT_MODE_LABELS: Record<SplitMode, string> = {
  single: '单拼',
  dual: '双拼',
  triple: '三拼'
};

/** F-PAINT-002：预设比对只取 5 项（不含 logo / splitMode / 滑杆值）。 */
export const PRESET_MATCH_KEYS: Array<
  'primary' | 'secondary' | 'accent' | 'finish' | 'material'
> = ['primary', 'secondary', 'accent', 'finish', 'material'];

/**
 * F-PAINT-004：HEX 归一为大写 #RRGGBB。
 * 接受 `#E0342B` 与 `E0342B`（大小写不敏感、忽略首尾空白）；
 * 空 / 非 6 位 / 超长 / 含非法字符一律返回 null。
 */
export function normalizeHex(value: string): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (withHash.length !== 7) return null;
  return /^#[0-9a-fA-F]{6}$/.test(withHash) ? withHash.toUpperCase() : null;
}

/** F-PAINT-005：禁用规则 single 全部禁用；dual 禁用 split2 + angle2；triple 全可用。 */
export function isSliderDisabled(mode: SplitMode, key: PaintSliderKey): boolean {
  if (mode === 'single') return true;
  if (mode === 'dual') return key === 'split2' || key === 'angle2';
  return false;
}

/** F-PAINT-005：边界钳制并取整；非有限数返回 null（不产生状态变更）。 */
export function clampSliderValue(key: PaintSliderKey, value: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rule = PAINT_SLIDER_CONFIG[key];
  const clamped = Math.min(rule.max, Math.max(rule.min, value));
  return Math.round(clamped);
}

/** F-PAINT-005：滑杆输入 → setPaint patch；禁用或非法值返回 null（不写 store）。 */
export function buildSliderPatch(
  mode: SplitMode,
  key: PaintSliderKey,
  value: number
): Partial<PaintConfig> | null {
  if (isSliderDisabled(mode, key)) return null;
  const clamped = clampSliderValue(key, value);
  if (clamped === null) return null;
  return { [key]: clamped } as Partial<PaintConfig>;
}

/** F-PAINT-005：滑杆 output 后缀 % / °。 */
export function formatSliderOutput(key: PaintSliderKey, value: number): string {
  const rounded = Number.isFinite(value) ? Math.round(value) : 0;
  return `${rounded}${PAINT_SLIDER_CONFIG[key].suffix}`;
}

/** F-PAINT-002：当前配置与预设的 primary/secondary/accent/finish/material 全等。 */
export function presetMatches(paint: PaintConfig, preset: PaintPreset): boolean {
  return PRESET_MATCH_KEYS.every((key) => paint[key] === preset.paint[key]);
}

export function findActivePresetId(paint: PaintConfig, presets: PaintPreset[]): string {
  return presets.find((preset) => presetMatches(paint, preset))?.id ?? '';
}

/** 新增 crackle 预设，确保 V5 冰裂漆料可从 UI 触达。 */
export const CRACKLE_PAINT_PRESET: PaintPreset = {
  id: 'preset-crackle-black-gold',
  name: '冰裂黑金',
  paint: {
    ...DEFAULT_PAINT,
    primary: '#101014',
    secondary: '#C8A96A',
    accent: '#8A6248',
    logo: '#C8A96A',
    material: 'crackle',
    finish: 'metallic',
    splitMode: 'triple',
    gradient: 60,
    split1: 28,
    split2: 68,
    angle1: 12,
    angle2: 168
  }
};

/** 6 套 PAINT_PRESETS + 1 套 crackle 预设。 */
export const ALL_PAINT_PRESETS: PaintPreset[] = [...PAINT_PRESETS, CRACKLE_PAINT_PRESET];

/** F-PAINT-006 / F-PAINT-008：工艺卡「拼式 / 漆料 / 漆面」。 */
export function paintSpecText(paint: PaintConfig): string {
  return `${SPLIT_MODE_LABELS[paint.splitMode]} / ${PAINT_MATERIAL_LABELS[paint.material]} / ${PAINT_FINISH_LABELS[paint.finish]}`;
}

export function paintColorsText(paint: PaintConfig): string {
  return `${paint.primary.toUpperCase()} · ${paint.secondary.toUpperCase()} · ${paint.accent.toUpperCase()}`;
}

/** F-DATA-003：trim、≤40 字符，空名回退「<车名> 定制方案」。 */
export function resolveBuildName(raw: string, frameName: string): string {
  const trimmed = (typeof raw === 'string' ? raw : '').trim().slice(0, 40).trim();
  return trimmed || `${frameName} 定制方案`;
}
