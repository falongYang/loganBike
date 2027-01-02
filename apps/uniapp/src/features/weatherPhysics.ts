// F-NEW-006 天气物理联动（侧风扰动 + 雨夜制动）。
// 与 lib/bikeScene.ts 的骑行循环解耦为纯函数，便于单测与手工复算。
// 口径（规格 L488-493 / rideRecords.ts WEATHER_ALERT_RULES）：
//   · 高侧风：前轮 crosswind === '高' 且速度 > 40 km/h → 车体横向扰动可见（幅值 ≤ 0.3m，与车体摆动同频）；
//   · 雨夜制动距离 ×1.3 → 制动减速度 = 16 / 1.3（距离与减速度成反比，dry 16 m/s² 口径不变）；
//   · 中/低侧风或 v ≤ 40 无横向偏移；reducedMotion 下不叠加扰动。

export const WET_BRAKE_DISTANCE_MULTIPLIER = 1.3;
/** 干燥路面制动减速度（m/s²，与 bikeScene dispatch 原常量 16 一致）。 */
export const DRY_BRAKE_DECEL = 16;
export const HIGH_SIDEWIND_SPEED_KMH = 40;
/** 高速段最大横向偏移（m）；规格要求 ≤ 0.3m。 */
export const MAX_LATERAL_OFFSET_M = 0.22;
export const SIDEWIND_SWAY_FREQ = 3;

export interface WeatherPhysics {
  /** 速度 > 40 且前轮 crosswind=高 时为 (v-40)/20 归一化 0..1，否则 0 */
  crosswindFactor: number;
  /** 车体横向偏移（m），无高侧风或 reducedMotion 时为 0 */
  lateralOffset: number;
  /** 制动减速度系数：雨 = 1/1.3（制动距离 ×1.3），其余 = 1 */
  brakeFactor: number;
  /** 制动距离倍数（雨 = 1.3，其余 = 1） */
  brakeDistanceFactor: number;
}

export function computeWeatherPhysics(
  speedKmh: number,
  wheelCrosswind: '低' | '中' | '高' | null | undefined,
  weather: 'sunny' | 'dusk' | 'rain',
  timeSec: number,
  reducedMotion = false,
): WeatherPhysics {
  const speed = Number.isFinite(speedKmh) ? Math.max(0, speedKmh) : 0;
  const wet = weather === 'rain';
  const brakeFactor = wet ? 1 / WET_BRAKE_DISTANCE_MULTIPLIER : 1;
  const brakeDistanceFactor = wet ? WET_BRAKE_DISTANCE_MULTIPLIER : 1;
  const highSidewind = wheelCrosswind === '高' && speed > HIGH_SIDEWIND_SPEED_KMH;
  const crosswindFactor = highSidewind
    ? Math.min(1, Math.max(0, (speed - HIGH_SIDEWIND_SPEED_KMH) / (60 - HIGH_SIDEWIND_SPEED_KMH)))
    : 0;
  const t = Number.isFinite(timeSec) ? timeSec : 0;
  const lateralOffset = crosswindFactor > 0 && !reducedMotion
    ? Math.sin(t * SIDEWIND_SWAY_FREQ) * MAX_LATERAL_OFFSET_M * crosswindFactor
    : 0;
  return { crosswindFactor, lateralOffset, brakeFactor, brakeDistanceFactor };
}

/** 雨夜制动减速度（m/s²）：16 / 1.3 ≈ 12.31。 */
export function weatherBrakeDecel(weather: 'sunny' | 'dusk' | 'rain'): number {
  return DRY_BRAKE_DECEL / (weather === 'rain' ? WET_BRAKE_DISTANCE_MULTIPLIER : 1);
}
