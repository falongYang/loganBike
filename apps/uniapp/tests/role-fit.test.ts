// F-NEW-005 角色系统（契合度评分 / 推荐高亮 / SavedBuild 角色快照）验收单测（vitest）
// 运行：cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts tests/role-fit.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ROLE_ATTRIBUTE_KEYS,
  ROLE_IDS,
  ROLE_LABELS,
  ROLE_WEIGHTS,
  clearSavedRoleMetaOverlay,
  computeRoleHighlights,
  describeRoleWeights,
  formatRoleScore,
  getRoleParts,
  getSavedRoleMetaOverlay,
  installRoleFitEnhancements,
  isRoleFitEnhanced,
  isRoleId,
  recommendComponentsForRole,
  recordRoleMetaForBuild,
  roleFitHint,
  roleWeightSum,
  roleWeights,
  savedRoleLabel,
  scoreRoleFit,
  syncRoleMetaOverlayToStorage,
  withRoleMeta
} from '../src/features/roleFit';
import { DEFAULT_BUILD, FRAMES, GROUPSETS, WHEELSETS } from '../src/lib/catalog';
import { STORAGE_KEY, computeSummary, createStore } from '../src/lib/store';
import { readGarage, writeGarage } from '../src/features/garageExtras';
import type { Attributes, BuildState, SavedBuild } from '../src/lib/types';

class FakeStorage {
  private data = new Map<string, string>();

  getItem(key: string): string | null {
    const value = this.data.get(key);
    return value === undefined ? null : value;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  clear(): void {
    this.data.clear();
  }
}

function makeState(patch: Partial<BuildState> = {}): BuildState {
  return { ...DEFAULT_BUILD, paint: { ...DEFAULT_BUILD.paint }, ...patch };
}

function fixedAttributes(patch: Partial<Attributes> = {}): Attributes {
  return { aero: 60, lightweight: 70, stiffness: 80, handling: 90, comfort: 100, ...patch };
}

function manualScore(attr: Attributes, weights: Record<string, number>): number {
  let total = 0;
  let sum = 0;
  for (const key of ROLE_ATTRIBUTE_KEYS) {
    total += attr[key] * weights[key];
    sum += weights[key];
  }
  return Math.round((total / sum) * 10) / 10;
}

beforeEach(() => {
  clearSavedRoleMetaOverlay();
});

afterEach(() => {
  clearSavedRoleMetaOverlay();
  vi.unstubAllGlobals();
});

describe('角色维度与权重表（公开、可手工复算）', () => {
  it('四个角色：冲刺手/爬坡手/计时赛车手/耐力骑游', () => {
    expect([...ROLE_IDS]).toEqual(['sprinter', 'climber', 'timetrial', 'endurance']);
    expect(ROLE_LABELS).toEqual({
      sprinter: '冲刺手',
      climber: '爬坡手',
      timetrial: '计时赛车手',
      endurance: '耐力骑游'
    });
    expect(ROLE_IDS.every(isRoleId)).toBe(true);
    expect(isRoleId('unknown')).toBe(false);
    expect(isRoleId(null)).toBe(false);
  });

  it('角色权重五维均为正数且权重和恒为 10（score = Σ(属性×权重)/10）', () => {
    for (const id of ROLE_IDS) {
      for (const key of ROLE_ATTRIBUTE_KEYS) {
        expect(roleWeights[id][key]).toBeGreaterThan(0);
      }
      expect(roleWeightSum(id)).toBe(10);
      expect(ROLE_WEIGHTS[id]).toBe(roleWeights[id]);
    }
    expect(roleWeights.sprinter).toEqual({ aero: 3, lightweight: 1, stiffness: 3, handling: 2, comfort: 1 });
    expect(roleWeights.climber).toEqual({ aero: 1, lightweight: 4, stiffness: 3, handling: 1, comfort: 1 });
    expect(roleWeights.timetrial).toEqual({ aero: 4, lightweight: 1, stiffness: 3, handling: 1, comfort: 1 });
    expect(roleWeights.endurance).toEqual({ aero: 1, lightweight: 2, stiffness: 2, handling: 2, comfort: 3 });
  });

  it('describeRoleWeights 文案含五维权重；未选角色为空串', () => {
    const text = describeRoleWeights('sprinter');
    expect(text).toContain('×3');
    expect(text).toContain('×2');
    expect(text).toContain('×1');
    expect(describeRoleWeights(null)).toBe('');
    expect(describeRoleWeights('bogus')).toBe('');
  });
});

describe('scoreRoleFit 契合度评分（0–100，可手工复算）', () => {
  it('四角色评分与手工复算一致（固定属性）', () => {
    const attr = fixedAttributes();
    for (const id of ROLE_IDS) {
      expect(scoreRoleFit(attr, id)).toBe(manualScore(attr, roleWeights[id]));
    }
    // 手工：sprinter = (60*3 + 70*1 + 80*3 + 90*2 + 100*1) / 10 = 770/10 = 77.0
    expect(scoreRoleFit(attr, 'sprinter')).toBe(77);
    // 手工：climber = (60*1 + 70*4 + 80*3 + 90*1 + 100*1) / 10 = 770/10 = 77.0
    expect(scoreRoleFit(attr, 'climber')).toBe(77);
    // 手工：timetrial = (60*4 + 70*1 + 80*3 + 90*1 + 100*1) / 10 = 740/10 = 74.0
    expect(scoreRoleFit(attr, 'timetrial')).toBe(74);
    // 手工：endurance = (60*1 + 70*2 + 80*2 + 90*2 + 100*3) / 10 = 840/10 = 84.0
    expect(scoreRoleFit(attr, 'endurance')).toBe(84);
  });

  it('四舍五入保留 1 位小数；超出 0–100 时 clamp', () => {
    // 手工：sprinter = (61*3 + 62*1 + 63*3 + 64*2 + 63*1) / 10 = 625/10 = 62.5
    const attr = fixedAttributes({ aero: 61, lightweight: 62, stiffness: 63, handling: 64, comfort: 63 });
    expect(scoreRoleFit(attr, 'sprinter')).toBe(62.5);
    expect(scoreRoleFit(fixedAttributes({ aero: 0, lightweight: 0, stiffness: 0, handling: 0, comfort: 0 }), 'climber')).toBe(0);
    expect(scoreRoleFit(fixedAttributes({ aero: 120, lightweight: 120, stiffness: 120, handling: 120, comfort: 120 }), 'climber')).toBe(100);
    expect(scoreRoleFit(fixedAttributes({ aero: 101, lightweight: 101, stiffness: 101, handling: 101, comfort: 101 }), 'sprinter')).toBe(100);
  });

  it('未选角色 / 非法角色 / 属性不完整 → null（UI 显示「—」）', () => {
    const attr = fixedAttributes();
    expect(scoreRoleFit(attr, null)).toBeNull();
    expect(scoreRoleFit(attr, undefined)).toBeNull();
    expect(scoreRoleFit(attr, 'sprinter2')).toBeNull();
    expect(scoreRoleFit(null, 'sprinter')).toBeNull();
    expect(scoreRoleFit({ aero: 60 } as unknown as Attributes, 'sprinter')).toBeNull();
    expect(scoreRoleFit({ ...attr, aero: NaN }, 'sprinter')).toBeNull();
  });

  it('formatRoleScore：null/非法 →「—」，数值固定 1 位小数', () => {
    expect(formatRoleScore(null)).toBe('—');
    expect(formatRoleScore(undefined)).toBe('—');
    expect(formatRoleScore(88)).toBe('88.0');
    expect(formatRoleScore(79.04)).toBe('79.0');
    expect(formatRoleScore(79.06)).toBe('79.1');
  });

  it('评分随配置变化：换车架/轮组/套件后属性与评分更新（computeSummary 口径）', () => {
    const base = makeState();
    const baseScore = scoreRoleFit(computeSummary(base).attributes, 'climber')!;
    const otherFrame = FRAMES.find((item) => item.id !== base.frameId)!;
    const changed = makeState({ frameId: otherFrame.id });
    const changedScore = scoreRoleFit(computeSummary(changed).attributes, 'climber')!;
    // 只要属性变化，评分反映新属性（可能升或降，但必须与手工复算一致）
    expect(changedScore).toBe(manualScore(computeSummary(changed).attributes, roleWeights.climber));
    expect(typeof baseScore).toBe('number');
  });
});

describe('高亮与推荐：不改变配置/入参', () => {
  it('未选角色 → 高亮为空；roleFitHint 给引导文案', () => {
    const state = makeState();
    expect(computeRoleHighlights(null, state)).toEqual([]);
    expect(computeRoleHighlights('bogus', state)).toEqual([]);
    expect(roleFitHint(null)).toContain('选择角色');
  });

  it('computeRoleHighlights：五维各一条，按权重大→小排序，最高权重维度标 isPriority，且不改 state', () => {
    const state = makeState();
    const snapshot = JSON.stringify(state);
    const rows = computeRoleHighlights('timetrial', state);
    expect(rows).toHaveLength(5);
    expect(rows.map((r) => r.key).sort()).toEqual([...ROLE_ATTRIBUTE_KEYS].sort());
    expect(rows[0].key).toBe('aero');
    expect(rows[0].weight).toBe(4);
    expect(rows[0].isPriority).toBe(true);
    for (let i = 1; i < rows.length; i += 1) expect(rows[i - 1].weight).toBeGreaterThanOrEqual(rows[i].weight);
    expect(rows.filter((r) => r.isPriority)).toHaveLength(1);
    // bestPart 与手算四部件该维度最大值一致
    const parts = getRoleParts(state);
    for (const row of rows) {
      const expected = parts.reduce((best, p) => (p.attributes[row.key] > best.attributes[row.key] ? p : best), parts[0]);
      expect(row.bestPart).toBe(expected.key);
      expect(row.bestPartId).toBe(expected.id);
      expect(row.bestValue).toBe(expected.attributes[row.key]);
    }
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('getRoleParts 四部件快照；未知 id 退回目录首项不抛错', () => {
    const parts = getRoleParts(makeState({ frameId: 'nope', frontWheelId: 'nope', rearWheelId: 'nope', groupsetId: 'nope' }));
    expect(parts.map((p) => p.key)).toEqual(['frame', 'frontWheel', 'rearWheel', 'groupset']);
    expect(parts[0].id).toBe(FRAMES[0].id);
    expect(parts[1].id).toBe(WHEELSETS[0].id);
    expect(parts[3].id).toBe(GROUPSETS[0].id);
  });

  it('recommendComponentsForRole：按角色权重选最高分部件，返回纯数据不修改目录', () => {
    const before = JSON.stringify([FRAMES, WHEELSETS, GROUPSETS]);
    const rec = recommendComponentsForRole('climber')!;
    expect(rec).not.toBeNull();
    expect(FRAMES.some((f) => f.id === rec.frame.id)).toBe(true);
    expect(WHEELSETS.some((w) => w.id === rec.wheelset.id)).toBe(true);
    expect(GROUPSETS.some((g) => g.id === rec.groupset.id)).toBe(true);
    expect(rec.frameScore).toBe(scoreRoleFit(rec.frame.attributes, 'climber'));
    expect(recommendComponentsForRole(null)).toBeNull();
    expect(roleFitHint('climber')).toContain('推荐配置');
    expect(JSON.stringify([FRAMES, WHEELSETS, GROUPSETS])).toBe(before);
  });
});

describe('SavedBuild 角色快照（向后兼容旧记录）', () => {
  function saved(id: string, name: string, state: BuildState = makeState()): SavedBuild {
    return { id, name, savedAt: 1000, state };
  }

  it('withRoleMeta 纯函数：附加 roleId/roleScore；未选角色原样返回', () => {
    const build = saved('b1', '方案一');
    const snapshot = JSON.stringify(build);
    const withMeta = withRoleMeta(build, 'sprinter', 88.66);
    expect(withMeta.roleId).toBe('sprinter');
    expect(withMeta.roleScore).toBe(88.66);
    expect(withMeta).not.toBe(build);
    expect(JSON.stringify(build)).toBe(snapshot);
    expect(withRoleMeta(build, null, 90)).toBe(build);
    expect(withRoleMeta(build, 'bogus', 90)).toBe(build);
    expect(withRoleMeta(build, 'climber', null)).toEqual({ ...build, roleId: 'climber' });
  });

  it('savedRoleLabel：旧记录/未选角色 →「—」；有角色 →「冲刺手 · 88.0」', () => {
    expect(savedRoleLabel(saved('old', '旧方案'))).toBe('—');
    expect(savedRoleLabel(null)).toBe('—');
    expect(savedRoleLabel(saved('x', 'x'))).toBe('—');
    expect(savedRoleLabel({ ...saved('y', 'y'), roleId: 'sprinter', roleScore: 88 })).toBe('冲刺手 · 88.0');
    expect(savedRoleLabel({ ...saved('z', 'z'), roleId: 'sprinter' })).toBe('冲刺手 · —');
  });

  it('recordRoleMetaForBuild + overlay 回写到 localStorage 副本，保留旧条目形状', () => {
    const storage = new FakeStorage();
    const old = saved('old', '旧方案');
    writeGarage([old], storage);
    expect(recordRoleMetaForBuild('old', 'climber', 91.2, storage)).toBe(true);
    const stored = readGarage(storage);
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe('old');
    expect(stored[0].name).toBe('旧方案');
    expect(stored[0].roleId).toBe('climber');
    expect(stored[0].roleScore).toBe(91.2);
    expect(getSavedRoleMetaOverlay().get('old')).toEqual({ roleId: 'climber', roleScore: 91.2 });
    // 非法角色/分数不写
    expect(recordRoleMetaForBuild('old', 'bogus', 90, storage)).toBe(false);
    expect(recordRoleMetaForBuild('old', 'climber', NaN, storage)).toBe(false);
    expect(recordRoleMetaForBuild('', 'climber', 90, storage)).toBe(false);
  });

  it('旧车库记录（无 roleId/roleScore）读回不受影响；带角色的记录字段可往返', () => {
    const storage = new FakeStorage();
    const old = saved('legacy', '旧方案');
    const withRole: SavedBuild = { ...saved('new', '新方案'), roleId: 'endurance', roleScore: 93.4 };
    writeGarage([old, withRole], storage);
    const back = readGarage(storage);
    expect(back).toHaveLength(2);
    expect(back[0].roleId).toBeUndefined();
    expect(back[0].roleScore).toBeUndefined();
    expect(back[1].roleId).toBe('endurance');
    expect(back[1].roleScore).toBe(93.4);
    // 角色字段写入后 store 读回仍完整（SavedBuild 允许可选字段）
    expect(back.map((b) => savedRoleLabel(b))).toEqual(['—', '耐力骑游 · 93.4']);
  });

  it('installRoleFitEnhancements：saveBuild 后回写角色字段；deleteBuild 清理 overlay 且幂等', () => {
    const storage = new FakeStorage();
    vi.stubGlobal('localStorage', storage);
    try {
      const store = createStore();
      expect(isRoleFitEnhanced(store)).toBe(false);
      installRoleFitEnhancements(store);
      expect(isRoleFitEnhanced(store)).toBe(true);
      installRoleFitEnhancements(store); // 幂等

      const state = makeState({ frameId: FRAMES.find((f) => f.id !== DEFAULT_BUILD.frameId)!.id });
      store.setFrame(state.frameId);
      const score = scoreRoleFit(store.getSummary().attributes, 'sprinter')!;
      const created = store.saveBuild('带角色方案');
      expect(recordRoleMetaForBuild(created.id, 'sprinter', score)).toBe(true);

      // 再次保存另一个方案：store 用内存旧数据重写存储，包装器必须把已存角色回写
      const second = store.saveBuild('第二个方案');
      const stored = readGarage(storage);
      expect(stored.map((b) => b.id)).toEqual([second.id, created.id]);
      expect(stored.find((b) => b.id === created.id)!.roleId).toBe('sprinter');
      expect(stored.find((b) => b.id === created.id)!.roleScore).toBe(score);
      expect(stored.find((b) => b.id === second.id)!.roleId).toBeUndefined();

      // 新会话（清空 overlay）读回仍保留角色快照
      clearSavedRoleMetaOverlay();
      const back = readGarage(storage).find((b) => b.id === created.id)!;
      expect(back.roleId).toBe('sprinter');
      expect(back.roleScore).toBe(score);

      // 删除：overlay 清理 + 存储同步
      recordRoleMetaForBuild(created.id, 'sprinter', score);
      store.deleteBuild(created.id);
      expect(getSavedRoleMetaOverlay().has(created.id)).toBe(false);
      expect(readGarage(storage).map((b) => b.id)).toEqual([second.id]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('syncRoleMetaOverlayToStorage 无 overlay / 无存储时安全', () => {
    expect(syncRoleMetaOverlayToStorage(new FakeStorage())).toBe(true);
    const storage = new FakeStorage();
    writeGarage([saved('s1', '方案')], storage);
    expect(syncRoleMetaOverlayToStorage(null)).toBe(true); // 无 overlay 直接 true
    expect(readGarage(storage)).toHaveLength(1);
  });
});

describe('STORE 契约：真实 store 状态 + 角色评分联动（非伪造）', () => {
  it('换车架 → 属性变化 → 角色评分按公式变化且与手工复算一致', () => {
    const store = createStore();
    store.setFrame(DEFAULT_BUILD.frameId);
    const attr1 = store.getSummary().attributes;
    const score1 = scoreRoleFit(attr1, 'sprinter')!;
    expect(score1).toBe(manualScore(attr1, roleWeights.sprinter));

    const another = FRAMES.find((f) => f.id !== DEFAULT_BUILD.frameId)!;
    store.setFrame(another.id);
    const attr2 = store.getSummary().attributes;
    const score2 = scoreRoleFit(attr2, 'sprinter')!;
    expect(score2).toBe(manualScore(attr2, roleWeights.sprinter));
    expect(JSON.stringify(attr1)).not.toBe(JSON.stringify(attr2));
  });
});
