// F-NEW-006 天气物理联动单测：computeWeatherPhysics / weatherBrakeDecel。
import { describe, expect, it } from 'vitest';
import {
  computeWeatherPhysics,
  weatherBrakeDecel,
  DRY_BRAKE_DECEL,
  WET_BRAKE_DISTANCE_MULTIPLIER,
  HIGH_SIDEWIND_SPEED_KMH,
  MAX_LATERAL_OFFSET_M,
} from '../src/features/weatherPhysics';

describe('F-NEW-006 weatherPhysics', () => {
  it('高侧风 + v>40：产生可见横向偏移且 ≤0.3m', () => {
    const p = computeWeatherPhysics(50, '高', 'sunny', 0.5);
    expect(HIGH_SIDEWIND_SPEED_KMH).toBe(40);
    expect(p.crosswindFactor).toBeCloseTo(0.5, 5);
    expect(Math.abs(p.lateralOffset)).toBeGreaterThan(0);
    expect(Math.abs(p.lateralOffset)).toBeLessThanOrEqual(0.3);
    const peak = computeWeatherPhysics(60, '高', 'sunny', Math.PI / 6);
    expect(Math.abs(peak.lateralOffset)).toBeCloseTo(MAX_LATERAL_OFFSET_M, 5);
  });

  it('v≤40 或 前轮 crosswind 非高 时无横向偏移', () => {
    expect(computeWeatherPhysics(40, '高', 'sunny', 0.5).lateralOffset).toBe(0);
    expect(computeWeatherPhysics(55, '中', 'sunny', 0.5).lateralOffset).toBe(0);
    expect(computeWeatherPhysics(55, '低', 'sunny', 0.5).lateralOffset).toBe(0);
    expect(computeWeatherPhysics(55, undefined, 'sunny', 0.5).lateralOffset).toBe(0);
  });

  it('reducedMotion 时横向偏移为 0', () => {
    expect(computeWeatherPhysics(60, '高', 'sunny', Math.PI / 6, true).lateralOffset).toBe(0);
  });

  it('雨夜制动距离 ×1.3 → 减速度系数 1/1.3；干燥为 1', () => {
    expect(WET_BRAKE_DISTANCE_MULTIPLIER).toBe(1.3);
    const wet = computeWeatherPhysics(30, '中', 'rain', 0);
    expect(wet.brakeDistanceFactor).toBe(1.3);
    expect(wet.brakeFactor).toBeCloseTo(1 / 1.3, 6);
    expect(weatherBrakeDecel('rain')).toBeCloseTo(DRY_BRAKE_DECEL / 1.3, 6);
    expect(weatherBrakeDecel('sunny')).toBe(DRY_BRAKE_DECEL);
    expect(computeWeatherPhysics(30, '中', 'sunny', 0).brakeFactor).toBe(1);
    expect(computeWeatherPhysics(30, '中', 'dusk', 0).brakeFactor).toBe(1);
  });

  it('高侧风 60km/h 时降雨不改变横向偏移（仅由速度与侧风决定）', () => {
    const sunny = computeWeatherPhysics(60, '高', 'sunny', 0.2);
    const rain = computeWeatherPhysics(60, '高', 'rain', 0.2);
    expect(rain.lateralOffset).toBe(sunny.lateralOffset);
    expect(rain.crosswindFactor).toBe(sunny.crosswindFactor);
  });

  it('非法速度输入归一为无偏移', () => {
    expect(computeWeatherPhysics(NaN, '高', 'sunny', 0.5).lateralOffset).toBe(0);
    expect(computeWeatherPhysics(-10, '高', 'sunny', 0.5).lateralOffset).toBe(0);
  });
});
