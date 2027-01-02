// F-NEW-004 试骑数据对比 / F-NEW-012 成就与单圈提示 / F-NEW-006 天气联动（HUD 提示侧）
// 纯逻辑模块：不依赖 DOM / uni / three，可在 Node 单测中直接调用。
// 规格：docs/spec/功能细化清单.md L468-475（F-NEW-004）、L488-493（F-NEW-006）、L523-526（F-NEW-012）。
//
// 口径说明（均由 bikeScene.rideTick 的 RideTelemetry 推导，不硬编码假数据）：
//   - time(s)/dist(km)/energy(%)/rank/riders 直接取自遥测；
//   - avgSpeed(km/h) = dist / (time / 3600)（等效于对速度积分除以时间；time=0 时为 0）；
//   - maxSpeed(km/h) = 骑行过程中逐帧遥测 speed 的最大值（HUD 循环采样）；
//   - energyUsed(%) = 100 − 结束遥测 energy（每次 setRideMode(true) 时场景把能量重置为 100）。
import type { RideTelemetry, RideWeather } from '../lib/types';

/** 成绩独立存储键（不触碰车库 logan-cycling-builds-v1 / 头像 logan-cycling-avatars-v1） */
export const RIDES_STORAGE_KEY = 'logan-cycling-rides-v1';
/** 成绩上限：超过按 savedAt 淘汰最旧（LRU：越新越靠前，新增即最近使用） */
export const MAX_RIDE_RESULTS = 20;

// ────────────────────────────────────────────────────────────────────────────
// 数据模型
// ────────────────────────────────────────────────────────────────────────────

export type AchievementId = 'max-speed-60' | 'dist-5km' | 'full-ride-no-drop';

/**
 * F-NEW-004 规格原文必填字段：RideResult { buildName, time, dist, avgSpeed, maxSpeed, energyUsed, savedAt }。
 * 可选扩展字段（向后兼容，旧成绩缺省时降级展示）：
 *   - groupsetId / groupsetName：判定「配置不同（套件 vmax 不同）导致成绩不可比」；
 *   - aero：车架气动评分（BuildSummary.attributes.aero），用于「气动高 → 极速高」差异解释；
 *   - achievements：F-NEW-012 本次试骑已达成成就（写入成绩详情并持久化）。
 */
export interface RideResult {
  buildName: string;
  /** 用时，秒 */
  time: number;
  /** 里程，km */
  dist: number;
  /** 均速，km/h */
  avgSpeed: number;
  /** 极速，km/h */
  maxSpeed: number;
  /** 能耗，%（100 − 结束能量） */
  energyUsed: number;
  /** 保存时间戳，ms */
  savedAt: number;
  groupsetId?: string;
  groupsetName?: string;
  aero?: number;
  achievements?: AchievementId[];
}

const round1 = (n: number): number => Math.round(n * 10) / 10;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const finiteOr0 = (n: number): number => (typeof n === 'number' && Number.isFinite(n) ? n : 0);

// ────────────────────────────────────────────────────────────────────────────
// F-NEW-012 成就定义与触发
// ────────────────────────────────────────────────────────────────────────────

export const ACHIEVEMENT_THRESHOLDS = {
  /** 极速成就：极速 > 60 km/h（严格大于） */
  maxSpeedKmh: 60,
  /** 单程成就：单程 ≥ 5 km */
  distKm: 5,
  /** 满程不掉队：骑行 ≥ 60s 且排名保持在前 6（riders=12，遥测 rank 阈值档为 1/2/4/6/9/12） */
  fullRideSeconds: 60,
  fullRideMaxRank: 6,
  riders: 12
} as const;

export interface AchievementDef {
  id: AchievementId;
  /** 成就条标题 */
  name: string;
  /** 规格内枚举的达成条件文案 */
  condition: string;
  description: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'max-speed-60',
    name: '极速 60+',
    condition: '极速 > 60 km/h',
    description: '单次试骑最高速度超过 60 km/h'
  },
  {
    id: 'dist-5km',
    name: '单程 5km',
    condition: '单程 ≥ 5.00 km',
    description: '单次试骑累计里程达到 5 km'
  },
  {
    id: 'full-ride-no-drop',
    name: '满程不掉队',
    condition: '骑行 ≥ 60s 且保持前 6 名（共 12 人）',
    description: '骑行满 60 秒且排名保持在前 6 名集团内，视为满程不掉队'
  }
];

export function achievementById(id: AchievementId): AchievementDef | undefined {
  return ACHIEVEMENTS.find((item) => item.id === id);
}

export function achievementNames(ids: readonly AchievementId[] | undefined): string[] {
  if (!ids || ids.length === 0) return [];
  return ids.map((id) => achievementById(id)?.name ?? id);
}

export type AchievementTelemetry = Pick<RideTelemetry, 'speed' | 'dist' | 'time' | 'rank' | 'riders'>;

/**
 * 返回本次判定「新达成」的成就 id（已解锁的不再返回 → 每项一次试骑只提示一次）。
 * 纯函数、无副作用：unlocked 由调用方（HUD）在每次试骑开始时清空。
 */
export function evaluateAchievements(
  telemetry: AchievementTelemetry,
  unlocked: readonly AchievementId[]
): AchievementId[] {
  const hit: AchievementId[] = [];
  const speed = finiteOr0(telemetry.speed);
  const dist = finiteOr0(telemetry.dist);
  const time = finiteOr0(telemetry.time);
  const rank = finiteOr0(telemetry.rank);
  const riders = finiteOr0(telemetry.riders) || 0;

  if (
    speed > ACHIEVEMENT_THRESHOLDS.maxSpeedKmh
    && !unlocked.includes('max-speed-60')
  ) {
    hit.push('max-speed-60');
  }
  if (
    dist >= ACHIEVEMENT_THRESHOLDS.distKm
    && !unlocked.includes('dist-5km')
  ) {
    hit.push('dist-5km');
  }
  if (
    time >= ACHIEVEMENT_THRESHOLDS.fullRideSeconds
    && rank > 0
    && rank <= ACHIEVEMENT_THRESHOLDS.fullRideMaxRank
    && riders >= ACHIEVEMENT_THRESHOLDS.riders
    && !unlocked.includes('full-ride-no-drop')
  ) {
    hit.push('full-ride-no-drop');
  }
  return hit;
}

// ────────────────────────────────────────────────────────────────────────────
// F-NEW-004 成绩生成 / 校验 / 存储 / LRU
// ────────────────────────────────────────────────────────────────────────────

export interface RideResultInput {
  /** 当前车架/整车名称（车架 brand + name） */
  buildName: string;
  /** 结束时的遥测（time/dist/energy 必填，其余忽略） */
  telemetry: Pick<RideTelemetry, 'time' | 'dist' | 'energy'>;
  /** 骑行过程采样到的最高速度（km/h），由 HUD 循环维护 */
  maxSpeed: number;
  groupsetId?: string;
  groupsetName?: string;
  aero?: number;
  achievements?: readonly AchievementId[];
  savedAt?: number;
}

export function makeRideResult(input: RideResultInput): RideResult {
  const time = Math.max(0, finiteOr0(input.telemetry.time));
  const dist = Math.max(0, finiteOr0(input.telemetry.dist));
  const energy = Math.min(100, Math.max(0, finiteOr0(input.telemetry.energy)));
  const avgSpeed = time > 0 ? dist / (time / 3600) : 0;
  const maxSpeed = Math.max(0, finiteOr0(input.maxSpeed));
  const result: RideResult = {
    buildName: input.buildName.trim() || '未命名整车',
    time: round1(time),
    dist: round2(dist),
    avgSpeed: round1(avgSpeed),
    maxSpeed: round1(maxSpeed),
    energyUsed: round1(100 - energy),
    savedAt: typeof input.savedAt === 'number' && Number.isFinite(input.savedAt) ? input.savedAt : Date.now()
  };
  if (typeof input.groupsetId === 'string' && input.groupsetId.trim()) {
    result.groupsetId = input.groupsetId.trim();
  }
  if (typeof input.groupsetName === 'string' && input.groupsetName.trim()) {
    result.groupsetName = input.groupsetName.trim();
  }
  if (typeof input.aero === 'number' && Number.isFinite(input.aero)) {
    result.aero = input.aero;
  }
  const achievements = (input.achievements ?? []).filter(
    (id, index, all): id is AchievementId => Boolean(achievementById(id)) && all.indexOf(id) === index
  );
  if (achievements.length > 0) result.achievements = achievements;
  return result;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isRideResult(value: unknown): value is RideResult {
  if (!value || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.buildName === 'string'
    && r.buildName.trim().length > 0
    && isFiniteNumber(r.time) && r.time >= 0
    && isFiniteNumber(r.dist) && r.dist >= 0
    && isFiniteNumber(r.avgSpeed) && r.avgSpeed >= 0
    && isFiniteNumber(r.maxSpeed) && r.maxSpeed >= 0
    && isFiniteNumber(r.energyUsed)
    && isFiniteNumber(r.savedAt)
  );
}

/** 规范化单条成绩：丢弃非法可选字段，避免损坏/注入数据进入对比与展示 */
export function normalizeRideResult(value: unknown): RideResult | null {
  if (!isRideResult(value)) return null;
  const raw = value as RideResult;
  const out: RideResult = {
    buildName: raw.buildName.trim(),
    time: finiteOr0(raw.time),
    dist: finiteOr0(raw.dist),
    avgSpeed: finiteOr0(raw.avgSpeed),
    maxSpeed: finiteOr0(raw.maxSpeed),
    energyUsed: finiteOr0(raw.energyUsed),
    savedAt: finiteOr0(raw.savedAt)
  };
  if (typeof raw.groupsetId === 'string' && raw.groupsetId.trim()) out.groupsetId = raw.groupsetId.trim();
  if (typeof raw.groupsetName === 'string' && raw.groupsetName.trim()) out.groupsetName = raw.groupsetName.trim();
  if (isFiniteNumber(raw.aero)) out.aero = raw.aero;
  if (Array.isArray(raw.achievements)) {
    const achievements = raw.achievements.filter(
      (id, index, all): id is AchievementId =>
        typeof id === 'string' && Boolean(achievementById(id as AchievementId)) && all.indexOf(id) === index
    );
    if (achievements.length > 0) out.achievements = achievements;
  }
  return out;
}

/**
 * 规范化成绩列表：丢弃非法条目 → 按 savedAt 降序（最新在前，即 LRU 的最近使用序）→ 截断到 20 条（淘汰最旧）。
 */
export function normalizeRides(raw: unknown): RideResult[] {
  if (!Array.isArray(raw)) return [];
  const valid: RideResult[] = [];
  for (const item of raw) {
    const normalized = normalizeRideResult(item);
    if (normalized) valid.push(normalized);
  }
  valid.sort((a, b) => b.savedAt - a.savedAt);
  return valid.slice(0, MAX_RIDE_RESULTS);
}

/**
 * 追加一条成绩并保持 LRU：新成绩置顶，超过 20 条淘汰最旧（savedAt 最小）。
 * 新成绩 savedAt 若与现有记录冲突则顺延 1ms，保证列表 key 唯一、可被选中对比。
 */
export function addRideResult(
  records: readonly RideResult[],
  result: RideResult
): RideResult[] {
  const current = normalizeRides(records);
  const normalized = normalizeRideResult(result);
  if (!normalized) return current;
  const newest = current.length > 0 ? current[0].savedAt : 0;
  const next: RideResult = { ...normalized, savedAt: Math.max(normalized.savedAt, newest + 1) };
  return normalizeRides([next, ...current]);
}

export interface RideStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** 安全获取 localStorage：不可用/被禁/非浏览器环境返回 null（调用方降级为仅内存保存） */
export function resolveRideStorage(): RideStorage | null {
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return null;
    const probe = '__lb_rides_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    return null;
  }
}

/** 读取成绩：存储不可用/内容损坏（非 JSON/非数组）→ 空列表，不抛异常 */
export function loadRideResults(storage?: RideStorage | null): RideResult[] {
  const target = storage === undefined ? resolveRideStorage() : storage;
  if (!target) return [];
  try {
    const raw = target.getItem(RIDES_STORAGE_KEY);
    if (!raw) return [];
    return normalizeRides(JSON.parse(raw));
  } catch {
    return [];
  }
}

/** 写入成绩；存储不可用/写入失败返回 false（不抛异常，内存态仍可用） */
export function persistRideResults(
  records: readonly RideResult[],
  storage?: RideStorage | null
): boolean {
  const target = storage === undefined ? resolveRideStorage() : storage;
  if (!target) return false;
  try {
    target.setItem(RIDES_STORAGE_KEY, JSON.stringify(normalizeRides(records)));
    return true;
  } catch {
    return false;
  }
}

// ────────────────────────────────────────────────────────────────────────────
// F-NEW-004 对比
// ────────────────────────────────────────────────────────────────────────────

export type RideMetricKey = 'time' | 'dist' | 'avgSpeed' | 'maxSpeed' | 'energyUsed';

export interface RideMetricDef {
  key: RideMetricKey;
  label: string;
  unit: string;
  decimals: number;
  higherIsBetter: boolean;
}

export const RIDE_METRICS: readonly RideMetricDef[] = [
  { key: 'time', label: '用时', unit: 's', decimals: 1, higherIsBetter: false },
  { key: 'dist', label: '里程', unit: 'km', decimals: 2, higherIsBetter: true },
  { key: 'avgSpeed', label: '均速', unit: 'km/h', decimals: 1, higherIsBetter: true },
  { key: 'maxSpeed', label: '极速', unit: 'km/h', decimals: 1, higherIsBetter: true },
  { key: 'energyUsed', label: '能耗', unit: '%', decimals: 1, higherIsBetter: false }
];

export interface RideCompareCell {
  value: number;
  /** 相对基准（首条选中成绩）的差值；基准自身为 null */
  delta: number | null;
  /** 该指标内按最大值归一（0..1），供条形图宽度使用 */
  ratio: number;
  /** 是否为该指标最优（并列或全等时不标最优） */
  best: boolean;
}

export interface RideCompareRow {
  key: RideMetricKey;
  label: string;
  unit: string;
  decimals: number;
  higherIsBetter: boolean;
  cells: RideCompareCell[];
  bestIndex: number | null;
}

export interface RideComparison {
  series: RideResult[];
  rows: RideCompareRow[];
  comparable: boolean;
  configNote: string | null;
  explanations: string[];
}

export function compareConfigs(series: readonly RideResult[]): {
  comparable: boolean;
  configNote: string | null;
} {
  const ids = series.map((r) => (r.groupsetId ?? '').trim());
  const missing = ids.some((id) => id.length === 0);
  const present = ids.filter((id) => id.length > 0);
  if (missing) {
    return {
      comparable: false,
      configNote: '配置信息缺失：部分成绩未记录套件信息，无法确认是否同配置，请谨慎比较。'
    };
  }
  if (new Set(present).size > 1) {
    const names = series.map((r) => r.groupsetName?.trim() || r.groupsetId || '未知套件').join(' / ');
    return {
      comparable: false,
      configNote: `配置不同：套件 vmax 不同，成绩不可直接横向比较（${names}）。`
    };
  }
  return { comparable: true, configNote: null };
}

/**
 * 按整车属性解释成绩差异（气动高 → 极速高）。
 * 数据来自成绩里记录的车架气动评分 aero；缺失时明确说明无法据此解释，不编造。
 */
export function explainRideDifference(series: readonly RideResult[]): string[] {
  const out: string[] = [];
  if (series.length < 2) return out;
  const fastest = series.reduce((a, b) => (b.maxSpeed > a.maxSpeed ? b : a));
  const slowest = series.reduce((a, b) => (b.maxSpeed < a.maxSpeed ? b : a));
  const maxDiff = fastest.maxSpeed - slowest.maxSpeed;
  if (maxDiff > 0.05) {
    if (typeof fastest.aero === 'number' && typeof slowest.aero === 'number') {
      if (fastest.aero === slowest.aero) {
        out.push(
          `极速差 ${round1(maxDiff)} km/h：${fastest.buildName} 与 ${slowest.buildName} 气动评分同为 ${fastest.aero}，差异更可能来自套件 vmax 或本次输出。`
        );
      } else if (fastest.aero > slowest.aero) {
        out.push(
          `极速差 ${round1(maxDiff)} km/h：${fastest.buildName} 气动评分 ${fastest.aero} 高于 ${slowest.buildName} 的 ${slowest.aero}（气动高 → 极速高）。`
        );
      } else {
        out.push(
          `极速差 ${round1(maxDiff)} km/h：${fastest.buildName} 气动评分 ${fastest.aero} 低于 ${slowest.buildName} 的 ${slowest.aero}，极速仍更高，差异可能来自套件 vmax 或本次输出。`
        );
      }
    } else {
      out.push(`极速差 ${round1(maxDiff)} km/h：部分成绩未记录气动评分，无法按整车属性解释差异。`);
    }
  }
  const fastestAvg = series.reduce((a, b) => (b.avgSpeed > a.avgSpeed ? b : a));
  const slowestAvg = series.reduce((a, b) => (b.avgSpeed < a.avgSpeed ? b : a));
  const avgDiff = fastestAvg.avgSpeed - slowestAvg.avgSpeed;
  if (avgDiff > 0.05) {
    out.push(
      `均速差 ${round1(avgDiff)} km/h：均速 = 里程 ÷ 用时，受本次油门/刹车输入与套件 vmax 影响。`
    );
  }
  const maxEnergy = series.reduce((a, b) => (b.energyUsed > a.energyUsed ? b : a));
  const minEnergy = series.reduce((a, b) => (b.energyUsed < a.energyUsed ? b : a));
  const energyDiff = maxEnergy.energyUsed - minEnergy.energyUsed;
  if (energyDiff > 0.05) {
    out.push(
      `能耗差 ${round1(energyDiff)} 个百分点：能耗 = 100% − 结束能量，${maxEnergy.buildName} 本次踩踏/骑行时长更多。`
    );
  }
  return out;
}

/**
 * 选中 2–3 条成绩横向对比；不足 2 条返回 null（UI 显示空态）。
 * 以选中顺序第一条为基准计算差值；超过 3 条只取前 3 条（UI 亦限制最多选 3 条）。
 */
export function compareRides(input: readonly RideResult[]): RideComparison | null {
  const series = input.slice(0, 3);
  if (series.length < 2) return null;
  const rows: RideCompareRow[] = RIDE_METRICS.map((def) => {
    const values = series.map((r) => finiteOr0(r[def.key]));
    const max = Math.max(...values);
    const allEqual = values.every((v) => Math.abs(v - values[0]) < 1e-9);
    let bestIndex: number | null = null;
    if (!allEqual) {
      let best = 0;
      for (let i = 1; i < values.length; i += 1) {
        const better = def.higherIsBetter ? values[i] > values[best] : values[i] < values[best];
        if (better) best = i;
      }
      bestIndex = best;
    }
    const baseline = values[0];
    const cells: RideCompareCell[] = values.map((v, i) => ({
      value: v,
      delta: i === 0 ? null : v - baseline,
      ratio: max > 0 ? v / max : 0,
      best: bestIndex === i
    }));
    return { ...def, cells, bestIndex };
  });
  const { comparable, configNote } = compareConfigs(series);
  const explanations = explainRideDifference(series);
  return { series, rows, comparable, configNote, explanations };
}

// ────────────────────────────────────────────────────────────────────────────
// F-NEW-006 天气物理联动 —— HUD 提示侧判定（真实物理改动属 lib/bikeScene.ts，未改）
// 规格 L490：侧风高（天气基准 + 轮组 crosswind≥高）时高速段加横向扰动（车体偏移 + 操控难度提示）；
// 验收 L492：高侧风轮组在 v>40 时可见偏移且 HUD 出现提示。
// 因此 HUD 提示口径 = 前轮 crosswind === '高' 且当前速度 > 40 km/h；
// 雨夜（weather === 'rain'）固定给出 刹车距离 ×1.3 的湿滑提示。
// 注：规格没有「风速 > 40 km/h」的数值阈值；HUD 遥测侧风为 m/s（晴 2.1 / 黄昏 1.4 / 雨夜 3.8 基准 ±0.6），
//     40 km/h ≈ 11.1 m/s 在此遥测口径下不可达，故采用规格原文的轮组等级 + v>40 口径。
// ────────────────────────────────────────────────────────────────────────────

export type WeatherAlertKind = 'high-wind' | 'wet-brake';
export type WeatherAlertTestId = 'hud-wind-alert' | 'hud-wet-alert';

export interface WeatherAlert {
  kind: WeatherAlertKind;
  testid: WeatherAlertTestId;
  tone: 'warning' | 'danger';
  title: string;
  detail: string;
}

export const WEATHER_ALERT_RULES = {
  /** 高侧风轮组等级（WheelSet.crosswind；F-FITTING-006 整套取前轮） */
  highSidewindCrosswind: '高' as const,
  /** 高速段阈值（严格大于），km/h */
  highSidewindSpeedKmh: 40,
  /** 雨夜制动距离倍数（规格原文 ×1.3） */
  wetBrakeFactor: 1.3
} as const;

export type WheelCrosswindLevel = '低' | '中' | '高';

export interface WeatherAlertInput {
  weather: RideWeather;
  /** 当前显示侧风（m/s，天气基准 ± sin 摆动） */
  windMs: number;
  /** 当前骑行速度（km/h） */
  speedKmh: number;
  /** 前轮 crosswind 等级；缺失时不做高侧风提示 */
  wheelCrosswind?: WheelCrosswindLevel | null;
}

export function evaluateWeatherAlerts(input: WeatherAlertInput): WeatherAlert[] {
  const alerts: WeatherAlert[] = [];
  const wind = Number.isFinite(input.windMs) ? Math.max(0, input.windMs) : 0;
  const speed = Number.isFinite(input.speedKmh) ? Math.max(0, input.speedKmh) : 0;
  if (
    input.wheelCrosswind === WEATHER_ALERT_RULES.highSidewindCrosswind
    && speed > WEATHER_ALERT_RULES.highSidewindSpeedKmh
  ) {
    alerts.push({
      kind: 'high-wind',
      testid: 'hud-wind-alert',
      tone: 'warning',
      title: `高侧风警示 · ${wind.toFixed(1)} m/s`,
      detail: `高侧风轮组 + 高速 ${speed.toFixed(1)} km/h（>40）：强侧风易造成车体横偏、操控难度上升，请降速并稳住车把。车体横向偏移与操控系数属 lib/bikeScene，本页仅做 HUD 提示。`
    });
  }
  if (input.weather === 'rain') {
    alerts.push({
      kind: 'wet-brake',
      testid: 'hud-wet-alert',
      tone: 'danger',
      title: '雨夜湿滑 · 刹车距离 ×1.3',
      detail: '雨夜路面湿滑、抓地力下降，制动距离约为干燥路面的 1.3 倍（×1.3），请提前刹车并加大跟车距离。制动系数实际改动属 lib/bikeScene，本页仅做 HUD 提示。'
    });
  }
  return alerts;
}
