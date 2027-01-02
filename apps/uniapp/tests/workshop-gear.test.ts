import { describe, expect, it } from 'vitest';
import {
  GEAR_SPEEDS,
  buildCogs,
  clampPercent,
  computeGearState,
  formatGearStep,
  parseTeeth,
  resolveChainrings,
  resolveCogBounds,
  stepGear,
  wrapGear
} from '../src/components/WorkshopGear';
import { GROUPSETS } from '../src/lib/catalog';
import type { GroupSet } from '../src/lib/types';

const duraAce = GROUPSETS.find((group) => group.id === 'dura-ace-di2') as GroupSet;
const redAxs = GROUPSETS.find((group) => group.id === 'sram-red-axs') as GroupSet;

describe('F-WORKSHOP-005 规格解析（catalog 真实字段）', () => {
  it('从 crank / cassette 字符串解析齿数', () => {
    expect(parseTeeth('50/34T')).toEqual([50, 34]);
    expect(parseTeeth('11-34T')).toEqual([11, 34]);
    expect(parseTeeth('10-28T')).toEqual([10, 28]);
    expect(parseTeeth('')).toEqual([]);
    expect(parseTeeth('0-11T')).toEqual([11]);
    expect(parseTeeth('no digits')).toEqual([]);
  });

  it('牙盘降序排列，空输入回退 [50]', () => {
    expect(resolveChainrings('50/34T')).toEqual([50, 34]);
    expect(resolveChainrings('34/52T')).toEqual([52, 34]);
    expect(resolveChainrings('')).toEqual([50]);
  });

  it('飞轮范围取最小/最大值，空输入回退 [11, 34]', () => {
    expect(resolveCogBounds('11-34T')).toEqual([11, 34]);
    expect(resolveCogBounds('10-28T')).toEqual([10, 28]);
    expect(resolveCogBounds('34-11T')).toEqual([11, 34]);
    expect(resolveCogBounds('')).toEqual([11, 34]);
  });

  it('catalog 中每个套件的 crank / cassette 都能解析出有效齿数', () => {
    expect(GROUPSETS.length).toBeGreaterThan(0);
    for (const group of GROUPSETS) {
      const rings = resolveChainrings(group.crank);
      const [minCog, maxCog] = resolveCogBounds(group.cassette);
      expect(rings.length).toBeGreaterThan(0);
      expect(rings.every((n) => n > 0)).toBe(true);
      expect(minCog).toBeGreaterThan(0);
      expect(maxCog).toBeGreaterThanOrEqual(minCog);
    }
  });
});

describe('F-WORKSHOP-005 飞轮插值', () => {
  it('11-34T 在 12 档上插值', () => {
    expect(buildCogs(11, 34, GEAR_SPEEDS)).toEqual([11, 13, 15, 17, 19, 21, 24, 26, 28, 30, 32, 34]);
  });

  it('10-28T 在 12 档上插值', () => {
    expect(buildCogs(10, 28, GEAR_SPEEDS)).toEqual([10, 12, 13, 15, 17, 18, 20, 21, 23, 25, 26, 28]);
  });

  it('11-30T 在 12 档上插值（步进后仍单调不减且首尾精确）', () => {
    const cogs = buildCogs(11, 30, GEAR_SPEEDS);
    expect(cogs).toHaveLength(12);
    expect(cogs[0]).toBe(11);
    expect(cogs[11]).toBe(30);
    for (let i = 1; i < cogs.length; i += 1) {
      expect(cogs[i]).toBeGreaterThanOrEqual(cogs[i - 1]);
    }
  });
});

describe('F-WORKSHOP-005 档位循环（1..12 回绕）', () => {
  it('降档 1 → 12，升档 12 → 1', () => {
    expect(stepGear(1, -1)).toBe(12);
    expect(stepGear(12, 1)).toBe(1);
    expect(stepGear(6, -1)).toBe(5);
    expect(stepGear(6, 1)).toBe(7);
    expect(stepGear(7, -1)).toBe(6);
    expect(stepGear(7, 0)).toBe(7);
  });

  it('连续 12 次升档/降档回到原档位，且始终落在 1..12', () => {
    for (const start of [1, 2, 6, 7, 11, 12]) {
      let up = start;
      let down = start;
      for (let i = 0; i < 12; i += 1) {
        up = stepGear(up, 1);
        down = stepGear(down, -1);
        expect(up).toBeGreaterThanOrEqual(1);
        expect(up).toBeLessThanOrEqual(12);
        expect(down).toBeGreaterThanOrEqual(1);
        expect(down).toBeLessThanOrEqual(12);
      }
      expect(up).toBe(start);
      expect(down).toBe(start);
    }
  });

  it('wrapGear 归一化越界档位', () => {
    expect(wrapGear(0)).toBe(12);
    expect(wrapGear(-1)).toBe(11);
    expect(wrapGear(13)).toBe(1);
    expect(wrapGear(12)).toBe(12);
  });

  it('档位展示文案为两位补零 / 12', () => {
    expect(formatGearStep(1)).toBe('01 / 12');
    expect(formatGearStep(9)).toBe('09 / 12');
    expect(formatGearStep(12)).toBe('12 / 12');
  });
});

describe('F-WORKSHOP-005 比例条 clamp', () => {
  it('越界值被夹到 0..100，非有限值归零', () => {
    expect(clampPercent(150)).toBe(100);
    expect(clampPercent(-20)).toBe(0);
    expect(clampPercent(0)).toBe(0);
    expect(clampPercent(100)).toBe(100);
    expect(clampPercent(42.4)).toBeCloseTo(42.4, 5);
    expect(clampPercent(Number.NaN)).toBe(0);
    expect(clampPercent(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('F-WORKSHOP-005 齿比状态（DURA-ACE Di2: 54/40T + 11-34T）', () => {
  it('第 1 档 = 最大牙盘 / 最小飞轮，比例条满格；第 12 档 = 最小牙盘 / 最大飞轮，比例条清零', () => {
    const first = computeGearState(duraAce, 1);
    expect(first.gear).toBe(1);
    expect(first.ring).toBe(54);
    expect(first.cog).toBe(11);
    expect(first.ratio).toBeCloseTo(54 / 11, 6);
    expect(first.minRatio).toBeCloseTo(40 / 34, 6);
    expect(first.maxRatio).toBeCloseTo(54 / 11, 6);
    expect(first.percent).toBe(100);
    expect(first.stepLabel).toBe('01 / 12');

    const last = computeGearState(duraAce, 12);
    expect(last.gear).toBe(12);
    expect(last.ring).toBe(40);
    expect(last.cog).toBe(34);
    expect(last.ratio).toBeCloseTo(40 / 34, 6);
    expect(last.percent).toBe(0);
    expect(last.stepLabel).toBe('12 / 12');
  });

  it('前 6 档用大牙盘 54T，后 6 档切换小牙盘 40T，同一牙盘内齿比随飞轮增大单调下降', () => {
    const states = Array.from({ length: 12 }, (_, i) => computeGearState(duraAce, i + 1));
    expect(states.slice(0, 6).every((s) => s.ring === 54)).toBe(true);
    expect(states.slice(6).every((s) => s.ring === 40)).toBe(true);
    for (let i = 1; i < 6; i += 1) {
      expect(states[i].ratio).toBeLessThan(states[i - 1].ratio);
    }
    for (let i = 7; i < 12; i += 1) {
      expect(states[i].ratio).toBeLessThan(states[i - 1].ratio);
    }
    expect(states[6].ratio).toBeLessThan(states[5].ratio);
    for (const state of states) {
      expect(state.percent).toBeGreaterThanOrEqual(0);
      expect(state.percent).toBeLessThanOrEqual(100);
      expect(state.percent).toBeCloseTo(((state.ratio - state.minRatio) / (state.maxRatio - state.minRatio)) * 100, 6);
    }
  });
});

describe('F-WORKSHOP-005 套件切换后立即重算（SRAM RED AXS: 48/35T + 10-28T）', () => {
  it('同一档位下牙盘/飞轮/齿比/范围随套件变化', () => {
    const duraFifth = computeGearState(duraAce, 5);
    const redFifth = computeGearState(redAxs, 5);
    expect(redFifth.ring).toBe(48);
    expect(redFifth.cog).toBe(17);
    expect(redFifth.ratio).toBeCloseTo(48 / 17, 6);
    expect(redFifth.maxRatio).toBeCloseTo(48 / 10, 6);
    expect(redFifth.minRatio).toBeCloseTo(35 / 28, 6);
    expect(redFifth.ratio).not.toBeCloseTo(duraFifth.ratio, 3);
    expect(redFifth.chainrings).toEqual([48, 35]);
    expect(redFifth.cogs[0]).toBe(10);
    expect(redFifth.cogs[11]).toBe(28);

    const redSeventh = computeGearState(redAxs, 7);
    expect(redSeventh.ring).toBe(35);
    expect(redSeventh.cog).toBe(20);
  });

  it('所有套件第 1 档比例条 100、第 12 档 0，其余档位在区间内', () => {
    for (const group of GROUPSETS) {
      expect(computeGearState(group, 1).percent).toBe(100);
      expect(computeGearState(group, 12).percent).toBe(0);
      for (let gear = 1; gear <= 12; gear += 1) {
        const state = computeGearState(group, gear);
        expect(Number.isFinite(state.ratio)).toBe(true);
        expect(state.percent).toBeGreaterThanOrEqual(0);
        expect(state.percent).toBeLessThanOrEqual(100);
      }
    }
  });

  it('异常规格回退为 [50] / [11, 34]，不产生 NaN 或越界比例', () => {
    const state = computeGearState({ crank: '', cassette: '' }, 5);
    expect(state.chainrings).toEqual([50]);
    expect(state.ring).toBe(50);
    expect(state.cogs).toHaveLength(12);
    expect(state.cogs[0]).toBe(11);
    expect(state.cogs[11]).toBe(34);
    expect(Number.isFinite(state.ratio)).toBe(true);
    expect(state.percent).toBeGreaterThanOrEqual(0);
    expect(state.percent).toBeLessThanOrEqual(100);
  });
});
