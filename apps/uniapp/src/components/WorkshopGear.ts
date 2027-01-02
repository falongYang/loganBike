import type { GroupSet } from '../lib/types';

/**
 * F-WORKSHOP-005 齿比实验室纯计算模块（无 Vue / DOM / store 依赖）。
 * 牙盘与飞轮数据全部来自 catalog 的 GROUPSETS 字段（crank / cassette），
 * 不内置任何虚构套件数据；解析不到时只做最小可运行回退（[50] / [11, 34]）。
 */

export const GEAR_SPEEDS = 12;

/** 前半段用大牙盘，后半段用小牙盘（旧版 src/ui.ts 的换挡手感，阈值为第 6 档）。 */
export const BIG_RING_MAX_GEAR = 6;

const FALLBACK_CHAINRINGS: readonly number[] = [50];
const FALLBACK_COG_BOUNDS: readonly [number, number] = [11, 34];

export interface GearState {
  /** 当前档位（1..12） */
  gear: number;
  speeds: number;
  /** 车架套件牙盘齿数，降序（大牙盘在前） */
  chainrings: number[];
  /** 飞轮 12 片齿数（由 cassette 范围插值而来） */
  cogs: number[];
  /** 当前牙盘齿数 */
  ring: number;
  /** 当前飞轮齿数 */
  cog: number;
  /** 当前齿比 = ring / cog */
  ratio: number;
  minRatio: number;
  maxRatio: number;
  /** 当前齿比在 [minRatio, maxRatio] 区间中的位置，已 clamp 到 0..100 */
  percent: number;
  /** 展示用档位文案，如 "01 / 12" */
  stepLabel: string;
}

/** 从 "50/34T" / "11-34T" 之类的规格字符串中提取正整数齿数。 */
export function parseTeeth(spec: string): number[] {
  const matches = spec.match(/\d+/g) ?? [];
  return matches
    .map((token) => Number(token))
    .filter((value) => Number.isFinite(value) && value > 0);
}

/** 牙盘齿数列表：解析 catalog 的 crank 字段，降序（大牙盘优先）。 */
export function resolveChainrings(crank: string): number[] {
  const teeth = parseTeeth(crank).sort((a, b) => b - a);
  return teeth.length > 0 ? teeth : [...FALLBACK_CHAINRINGS];
}

/** 飞轮齿数范围 [最小飞轮, 最大飞轮]：解析 catalog 的 cassette 字段。 */
export function resolveCogBounds(cassette: string): [number, number] {
  const teeth = parseTeeth(cassette);
  if (teeth.length === 0) return [...FALLBACK_COG_BOUNDS] as [number, number];
  return [Math.min(...teeth), Math.max(...teeth)];
}

/** 按飞轮范围在 12 片飞轮上等距插值取整（末片精确等于最大飞轮）。 */
export function buildCogs(minCog: number, maxCog: number, speeds: number = GEAR_SPEEDS): number[] {
  if (speeds <= 1) return [maxCog];
  return Array.from({ length: speeds }, (_, index) =>
    Math.round(minCog + ((maxCog - minCog) * index) / (speeds - 1))
  );
}

/** 把任意整数档位回绕到 1..speeds（12→1、1→12 的循环语义）。 */
export function wrapGear(gear: number, speeds: number = GEAR_SPEEDS): number {
  const safeSpeeds = Number.isFinite(speeds) && speeds >= 1 ? Math.trunc(speeds) : GEAR_SPEEDS;
  const base = Number.isFinite(gear) ? Math.trunc(gear) : 1;
  const offset = (((base - 1) % safeSpeeds) + safeSpeeds) % safeSpeeds;
  return offset + 1;
}

/** 降档（delta=-1）或升档（delta=+1），在 1..12 档循环回绕。 */
export function stepGear(gear: number, delta: number): number {
  return wrapGear(wrapGear(gear) + Math.trunc(delta));
}

/** 比例条宽度百分比 clamp 到 0..100（非有限值按 0 处理）。 */
export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/** 展示用档位文案：两位补零 + 总档数。 */
export function formatGearStep(gear: number, speeds: number = GEAR_SPEEDS): string {
  return `${String(wrapGear(gear, speeds)).padStart(2, '0')} / ${speeds}`;
}

/** 给定套件（crank/cassette）与档位，计算齿比实验室全部展示状态。 */
export function computeGearState(
  groupset: Pick<GroupSet, 'crank' | 'cassette'>,
  gear: number
): GearState {
  const speed = wrapGear(gear);
  const chainrings = resolveChainrings(groupset.crank);
  const [minCog, maxCog] = resolveCogBounds(groupset.cassette);
  const cogs = buildCogs(minCog, maxCog, GEAR_SPEEDS);
  const cog = cogs[speed - 1];
  const ring =
    speed <= BIG_RING_MAX_GEAR ? chainrings[0] : chainrings[Math.min(1, chainrings.length - 1)];
  const ratio = ring / cog;
  const minRatio = Math.min(...chainrings) / maxCog;
  const maxRatio = Math.max(...chainrings) / minCog;
  const span = maxRatio - minRatio;
  const percent = clampPercent(span > 0 ? ((ratio - minRatio) / span) * 100 : 0);
  return {
    gear: speed,
    speeds: GEAR_SPEEDS,
    chainrings,
    cogs,
    ring,
    cog,
    ratio,
    minRatio,
    maxRatio,
    percent,
    stepLabel: formatGearStep(speed)
  };
}
