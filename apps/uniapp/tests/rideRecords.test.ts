import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_THRESHOLDS,
  MAX_RIDE_RESULTS,
  RIDES_STORAGE_KEY,
  RIDE_METRICS,
  WEATHER_ALERT_RULES,
  addRideResult,
  achievementById,
  achievementNames,
  compareConfigs,
  compareRides,
  evaluateAchievements,
  evaluateWeatherAlerts,
  explainRideDifference,
  isRideResult,
  loadRideResults,
  makeRideResult,
  normalizeRideResult,
  normalizeRides,
  persistRideResults,
  type AchievementId,
  type RideResult,
  type RideStorage
} from '../src/features/rideRecords';

function makeResult(overrides: Partial<Parameters<typeof makeRideResult>[0]> = {}): RideResult {
  return makeRideResult({
    buildName: 'LOGAN TARMAC SL8',
    telemetry: { time: 120, dist: 1.5, energy: 85 },
    maxSpeed: 36.4,
    groupsetId: 'sram-red-axs',
    groupsetName: 'SRAM RED AXS',
    aero: 92,
    savedAt: 1_000,
    ...overrides
  });
}

function fakeStorage(initial?: string): RideStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(RIDES_STORAGE_KEY, initial);
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    }
  };
}

// ────────────────────────────────────────────────────────────────────────────
// F-NEW-004 RideResult 生成
// ────────────────────────────────────────────────────────────────────────────

describe('F-NEW-004 makeRideResult（字段按规格原文，数值取自遥测不硬编码）', () => {
  it('由遥测 time/dist/energy 与过程极速计算均速/极速/能耗', () => {
    const r = makeRideResult({
      buildName: 'LOGAN TARMAC SL8',
      telemetry: { time: 180, dist: 1.5, energy: 82.5 },
      maxSpeed: 41.26,
      savedAt: 5_000
    });
    expect(r).toEqual({
      buildName: 'LOGAN TARMAC SL8',
      time: 180,
      dist: 1.5,
      avgSpeed: 30, // 1.5 km / (180s / 3600) = 30 km/h
      maxSpeed: 41.3,
      energyUsed: 17.5, // 100 - 82.5
      savedAt: 5_000
    });
  });

  it('time=0 时均速为 0 而不是 NaN/Infinity；空车架名回退占位', () => {
    const r = makeRideResult({
      buildName: '   ',
      telemetry: { time: 0, dist: 0, energy: 100 },
      maxSpeed: 0,
      savedAt: 1
    });
    expect(r.avgSpeed).toBe(0);
    expect(r.energyUsed).toBe(0);
    expect(r.buildName).toBe('未命名整车');
  });

  it('可选扩展字段：记录套件/气动/成就，成就去重且丢弃未知 id', () => {
    const r = makeResult({
      achievements: ['max-speed-60', 'dist-5km', 'max-speed-60', 'bogus' as AchievementId]
    });
    expect(r.groupsetId).toBe('sram-red-axs');
    expect(r.aero).toBe(92);
    expect(r.achievements).toEqual(['max-speed-60', 'dist-5km']);
  });

  it('无成就时不写入 achievements 键（保持规格 7 必填字段最小形状）', () => {
    const r = makeResult({ achievements: [] });
    expect('achievements' in r).toBe(false);
  });

  it('isRideResult / normalizeRideResult 校验必填字段并丢弃非法可选字段', () => {
    expect(isRideResult(makeResult())).toBe(true);
    expect(isRideResult({ buildName: 'x', time: 1 })).toBe(false);
    expect(isRideResult(null)).toBe(false);
    expect(isRideResult({ ...makeResult(), maxSpeed: Number.NaN })).toBe(false);
    const dirty = { ...makeResult(), groupsetId: 123, achievements: ['nope', 'dist-5km'] };
    const clean = normalizeRideResult(dirty);
    expect(clean?.groupsetId).toBeUndefined();
    expect(clean?.achievements).toEqual(['dist-5km']);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// F-NEW-004 存储 / LRU
// ────────────────────────────────────────────────────────────────────────────

describe('F-NEW-004 成绩持久化：独立 key、上限 20 LRU 淘汰最旧', () => {
  it('使用独立存储键，不改动 builds/avatars 的键', () => {
    expect(RIDES_STORAGE_KEY).toBe('logan-cycling-rides-v1');
    const storage = fakeStorage();
    storage.data.set('logan-cycling-builds-v1', 'KEEP_BUILDS');
    storage.data.set('logan-cycling-avatars-v1', 'KEEP_AVATARS');
    persistRideResults([makeResult()], storage);
    expect(storage.data.get('logan-cycling-builds-v1')).toBe('KEEP_BUILDS');
    expect(storage.data.get('logan-cycling-avatars-v1')).toBe('KEEP_AVATARS');
    expect(JSON.parse(storage.data.get(RIDES_STORAGE_KEY) ?? '[]')).toHaveLength(1);
  });

  it('addRideResult 置顶新成绩，超过 20 条淘汰 savedAt 最旧的一条', () => {
    let list: RideResult[] = [];
    for (let i = 1; i <= 25; i += 1) {
      list = addRideResult(list, makeResult({ savedAt: i * 1000, buildName: `BIKE ${i}` }));
    }
    expect(list).toHaveLength(MAX_RIDE_RESULTS);
    expect(list).toHaveLength(20);
    expect(list[0].savedAt).toBe(25_000);
    expect(list[0].buildName).toBe('BIKE 25');
    expect(list.map((r) => r.savedAt)).toEqual(
      Array.from({ length: 20 }, (_, i) => (25 - i) * 1000)
    );
    // 最旧的 1..5 已被淘汰
    expect(list.some((r) => r.savedAt <= 5_000)).toBe(false);
  });

  it('同一 savedAt 连续保存时顺延 1ms，保证 key 唯一且保持置顶', () => {
    const a = addRideResult([], makeResult({ savedAt: 10_000 }));
    const b = addRideResult(a, makeResult({ savedAt: 10_000 }));
    const c = addRideResult(b, makeResult({ savedAt: 10_000 }));
    expect(c.map((r) => r.savedAt)).toEqual([10_002, 10_001, 10_000]);
    expect(new Set(c.map((r) => r.savedAt)).size).toBe(3);
  });

  it('loadRideResults 容错：缺键/损坏 JSON/非数组/混入脏数据均不抛错', () => {
    expect(loadRideResults(fakeStorage())).toEqual([]);
    expect(loadRideResults(fakeStorage('{not json'))).toEqual([]);
    expect(loadRideResults(fakeStorage('{"a":1}'))).toEqual([]);
    expect(loadRideResults({ getItem: () => { throw new Error('denied'); }, setItem: () => undefined })).toEqual([]);
    const mixed = JSON.stringify([makeResult({ savedAt: 3 }), { bad: true }, null, makeResult({ savedAt: 1 })]);
    expect(loadRideResults(fakeStorage(mixed)).map((r) => r.savedAt)).toEqual([3, 1]);
  });

  it('normalizeRides 按 savedAt 降序并截断为 20 条', () => {
    const raw = Array.from({ length: 30 }, (_, i) => makeResult({ savedAt: i }));
    const out = normalizeRides(raw);
    expect(out).toHaveLength(20);
    expect(out[0].savedAt).toBe(29);
  });

  it('persistRideResults 在存储不可用/写入抛错时返回 false 不抛错', () => {
    const throwing: RideStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      }
    };
    expect(persistRideResults([makeResult()], throwing)).toBe(false);
    expect(persistRideResults([makeResult()], null)).toBe(false);
    const ok = fakeStorage();
    expect(persistRideResults([makeResult(), makeResult({ savedAt: 2 })], ok)).toBe(true);
    expect(loadRideResults(ok)).toHaveLength(2);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// F-NEW-004 对比
// ────────────────────────────────────────────────────────────────────────────

describe('F-NEW-004 compareRides：2–3 条对比、差值/最优/条形比例与配置提示', () => {
  const A = makeResult({
    buildName: 'A',
    telemetry: { time: 100, dist: 1.0, energy: 90 },
    maxSpeed: 50,
    groupsetId: 'sram-red-axs',
    aero: 80,
    savedAt: 1
  });
  const B = makeResult({
    buildName: 'B',
    telemetry: { time: 80, dist: 1.2, energy: 80 },
    maxSpeed: 62,
    groupsetId: 'sram-red-axs',
    aero: 95,
    savedAt: 2
  });
  const C = makeResult({
    buildName: 'C',
    telemetry: { time: 90, dist: 1.1, energy: 85 },
    maxSpeed: 55,
    groupsetId: 'sram-red-axs',
    aero: 90,
    savedAt: 3
  });

  it('不足 2 条返回 null（UI 空态）', () => {
    expect(compareRides([])).toBeNull();
    expect(compareRides([A])).toBeNull();
  });

  it('只取最多 3 条参与对比', () => {
    const cmp = compareRides([A, B, C, A]);
    expect(cmp?.series).toHaveLength(3);
  });

  it('包含 5 项指标，以首条为基准计算差值、比例与最优列', () => {
    const cmp = compareRides([A, B])!;
    expect(cmp.rows.map((r) => r.key)).toEqual(RIDE_METRICS.map((m) => m.key));
    const avg = cmp.rows.find((r) => r.key === 'avgSpeed')!;
    // A: 1.0km / 100s = 36 km/h；B: 1.2km / 80s = 54 km/h
    expect(A.avgSpeed).toBe(36);
    expect(B.avgSpeed).toBe(54);
    expect(avg.cells[0]).toMatchObject({ value: 36, delta: null, ratio: 36 / 54, best: false });
    expect(avg.cells[1].delta).toBeCloseTo(18, 6);
    expect(avg.cells[1].ratio).toBe(1);
    expect(avg.cells[1].best).toBe(true);
    expect(avg.bestIndex).toBe(1);

    const time = cmp.rows.find((r) => r.key === 'time')!;
    expect(time.higherIsBetter).toBe(false);
    expect(time.bestIndex).toBe(1);
    expect(time.cells[1].delta).toBeCloseTo(-20, 6);

    const max = cmp.rows.find((r) => r.key === 'maxSpeed')!;
    expect(max.cells[1].delta).toBeCloseTo(12, 6);
    expect(max.cells[1].best).toBe(true);
    expect(max.cells[0].ratio).toBeCloseTo(50 / 62, 6);
  });

  it('三条数据中能耗最低为最优、极速最高为最优', () => {
    const cmp = compareRides([A, B, C])!;
    const energy = cmp.rows.find((r) => r.key === 'energyUsed')!;
    // A 能耗 10%、C 15%、B 20% → 能耗越低越好，最优为 A
    expect(energy.cells.map((c) => c.value)).toEqual([10, 20, 15]);
    expect(energy.bestIndex).toBe(0);
    expect(energy.cells[2].delta).toBeCloseTo(5, 6);
    expect(energy.cells[2].ratio).toBeCloseTo(0.75, 6);

    const maxSpeed = cmp.rows.find((r) => r.key === 'maxSpeed')!;
    expect(maxSpeed.bestIndex).toBe(1);
    expect(maxSpeed.cells[2].delta).toBeCloseTo(5, 6);
    expect(maxSpeed.cells[2].ratio).toBeCloseTo(55 / 62, 6);
  });

  it('指标全等时不标记最优、比例统一为 1', () => {
    const cmp = compareRides([A, { ...A, savedAt: 9 }])!;
    for (const row of cmp.rows) {
      expect(row.bestIndex).toBeNull();
      expect(row.cells.every((c) => c.best === false)).toBe(true);
      expect(row.cells[0].ratio).toBe(1);
      expect(row.cells[1].ratio).toBe(1);
    }
  });

  it('同套件可比；不同套件提示「配置不同」；缺套件提示配置缺失', () => {
    const same = compareRides([A, B])!;
    expect(same.comparable).toBe(true);
    expect(same.configNote).toBeNull();

    const diff = compareRides([A, { ...B, groupsetId: 'shimano-dura-ace', groupsetName: 'Shimano Dura-Ace' }])!;
    expect(diff.comparable).toBe(false);
    expect(diff.configNote).toContain('配置不同');
    expect(diff.configNote).toContain('SRAM RED AXS');
    expect(diff.configNote).toContain('Shimano Dura-Ace');

    const legacyA = { ...A } as Partial<RideResult>;
    delete legacyA.groupsetId;
    const legacyB = { ...B } as Partial<RideResult>;
    delete legacyB.groupsetId;
    const missing = compareConfigs([legacyA as RideResult, legacyB as RideResult]);
    expect(missing.comparable).toBe(false);
    expect(missing.configNote).toContain('配置信息缺失');
  });

  it('差异解释：气动评分高 → 极速高（来自成绩记录的真实 aero）', () => {
    const cmp = compareRides([A, B])!;
    expect(cmp.explanations.some((line) => line.includes('气动高 → 极速高'))).toBe(true);
    expect(cmp.explanations.some((line) => line.includes('极速差 12 km/h'))).toBe(true);
    expect(cmp.explanations.some((line) => line.includes('均速差 18 km/h'))).toBe(true);
  });

  it('缺 aero 时不编造解释，明确说明无法按属性解释', () => {
    const noAeroA = { ...A, aero: undefined };
    const noAeroB = { ...B, aero: undefined };
    const lines = explainRideDifference([noAeroA, noAeroB]);
    expect(lines[0]).toContain('无法按整车属性解释');
  });
});

// ────────────────────────────────────────────────────────────────────────────
// F-NEW-012 成就
// ────────────────────────────────────────────────────────────────────────────

describe('F-NEW-012 成就阈值与「一次试骑只提示一次」', () => {
  const base = { speed: 30, dist: 1, time: 10, rank: 6, riders: 12 };

  it('极速严格 >60 km/h 才触发；60.0 不触发，60.1 触发', () => {
    expect(evaluateAchievements({ ...base, speed: 60 }, [])).toEqual([]);
    expect(evaluateAchievements({ ...base, speed: 60.1 }, [])).toEqual(['max-speed-60']);
    expect(ACHIEVEMENT_THRESHOLDS.maxSpeedKmh).toBe(60);
  });

  it('单程 ≥5km 触发（4.99 不触发）', () => {
    expect(evaluateAchievements({ ...base, dist: 4.99 }, [])).toEqual([]);
    expect(evaluateAchievements({ ...base, dist: 5 }, [])).toContain('dist-5km');
  });

  it('满程不掉队：需 time≥60 且 rank∈[1,6] 且 riders≥12', () => {
    expect(evaluateAchievements({ ...base, time: 59.9, rank: 1 }, [])).toEqual([]);
    expect(evaluateAchievements({ ...base, time: 60, rank: 1 }, [])).toEqual(['full-ride-no-drop']);
    expect(evaluateAchievements({ ...base, time: 60, rank: 6 }, [])).toEqual(['full-ride-no-drop']);
    expect(evaluateAchievements({ ...base, time: 60, rank: 7 }, [])).toEqual([]);
    expect(evaluateAchievements({ ...base, time: 60, rank: 0 }, [])).toEqual([]);
    expect(evaluateAchievements({ ...base, time: 60, rank: 1, riders: 8 }, [])).toEqual([]);
  });

  it('已解锁的成就不再返回（模拟一次试骑内多次判定只提示一次）', () => {
    const unlocked: AchievementId[] = [];
    const t = { ...base, speed: 66, dist: 5.2, time: 61, rank: 2, riders: 12 };
    const first = evaluateAchievements(t, unlocked);
    expect(first).toEqual(['max-speed-60', 'dist-5km', 'full-ride-no-drop']);
    unlocked.push(...first);
    expect(evaluateAchievements(t, unlocked)).toEqual([]);
    expect(evaluateAchievements({ ...t, speed: 80, dist: 9 }, unlocked)).toEqual([]);
  });

  it('新一次试骑传入空的 unlocked 可再次触发', () => {
    expect(evaluateAchievements({ ...base, speed: 61 }, [])).toEqual(['max-speed-60']);
  });

  it('成就定义齐全且可读名映射', () => {
    expect(ACHIEVEMENTS.map((a) => a.id)).toEqual(['max-speed-60', 'dist-5km', 'full-ride-no-drop']);
    expect(achievementById('dist-5km')?.name).toBe('单程 5km');
    expect(achievementNames(['max-speed-60', 'full-ride-no-drop'])).toEqual(['极速 60+', '满程不掉队']);
    expect(achievementNames(undefined)).toEqual([]);
  });

  it('成就随成绩写入 RideResult.achievements 并可持久化回读', () => {
    const result = makeResult({ achievements: ['max-speed-60'] });
    const storage = fakeStorage();
    persistRideResults([result], storage);
    const loaded = loadRideResults(storage);
    expect(loaded[0].achievements).toEqual(['max-speed-60']);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// F-NEW-006 HUD 侧天气联动提示
// ────────────────────────────────────────────────────────────────────────────

describe('F-NEW-006 天气联动 HUD 提示（雨夜 ×1.3 / 高侧风 >40）', () => {
  it('晴天无提示', () => {
    expect(evaluateWeatherAlerts({ weather: 'sunny', windMs: 2.1, speedKmh: 45, wheelCrosswind: '低' })).toEqual([]);
  });

  it('雨夜给出湿滑制动提示：刹车距离 ×1.3、testid=hud-wet-alert', () => {
    expect(WEATHER_ALERT_RULES.wetBrakeFactor).toBe(1.3);
    const alerts = evaluateWeatherAlerts({ weather: 'rain', windMs: 3.8, speedKmh: 10, wheelCrosswind: '中' });
    expect(alerts).toHaveLength(1);
    expect(alerts[0].kind).toBe('wet-brake');
    expect(alerts[0].testid).toBe('hud-wet-alert');
    expect(alerts[0].title).toContain('×1.3');
    expect(alerts[0].detail).toContain('1.3 倍');
  });

  it('高侧风轮组 + 速度严格 >40 km/h 才出现高侧风提示', () => {
    const at40 = evaluateWeatherAlerts({ weather: 'sunny', windMs: 2.1, speedKmh: 40, wheelCrosswind: '高' });
    expect(at40.some((a) => a.kind === 'high-wind')).toBe(false);

    const above = evaluateWeatherAlerts({ weather: 'sunny', windMs: 2.1, speedKmh: 40.1, wheelCrosswind: '高' });
    expect(above).toHaveLength(1);
    expect(above[0].kind).toBe('high-wind');
    expect(above[0].testid).toBe('hud-wind-alert');
    expect(above[0].title).toContain('高侧风');
    expect(above[0].detail).toContain('40.1 km/h');
    expect(above[0].detail).toContain('lib/bikeScene');
  });

  it('中/低侧风轮组高速不触发；缺失轮组不触发', () => {
    for (const level of ['中', '低', null, undefined] as const) {
      const alerts = evaluateWeatherAlerts({ weather: 'dusk', windMs: 1.4, speedKmh: 70, wheelCrosswind: level });
      expect(alerts.some((a) => a.kind === 'high-wind')).toBe(false);
    }
  });

  it('雨夜 + 高侧风高速可同时给出两条提示', () => {
    const alerts = evaluateWeatherAlerts({ weather: 'rain', windMs: 3.8, speedKmh: 44, wheelCrosswind: '高' });
    expect(alerts.map((a) => a.kind)).toEqual(['high-wind', 'wet-brake']);
  });
});
