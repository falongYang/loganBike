// F-NEW-001 Fitting 贴合建议 验收单测（vitest）
// 运行：cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts tests/fitting.test.ts
import { describe, expect, it } from 'vitest';
import {
  applyFittingRecommendation,
  computeFitting,
  FITTING_LIMITS,
  validateFittingInput
} from '../src/features/fitting';
import { createStore } from '../src/lib/store';

describe('F-NEW-001 Fitting 贴合建议', () => {
  it('178/84 → 确定推荐 top3，目标值与偏差/评分完全可复算', () => {
    const out = computeFitting({ height: 178, inseam: 84 });
    const again = computeFitting({ height: 178, inseam: 84 });
    expect(out.ok).toBe(true);
    expect(out.errors).toEqual([]);
    // 确定性：相同输入结果完全一致
    expect(out).toEqual(again);

    const t = out.targets!;
    // 可选字段缺失 → 默认比例估算并注明
    expect(t.estimated).toEqual({ torso: true, arm: true });
    expect(t.torso).toBe(53.4); // 178 × 0.30
    expect(t.arm).toBe(62.3); // 178 × 0.35
    expect(out.notes.length).toBe(2);
    expect(out.notes[0]).toContain('躯干长度未填写');
    expect(out.notes[1]).toContain('臂长未填写');
    // 姿态系数（躯干占比 = 0.30 基准）→ 1.02
    expect(t.postureFactor).toBe(1.02);
    // stack = inseam × 10 × 0.665 × posture = 84 × 6.65 × 1.02 = 569.772 → 569.8
    expect(t.stack).toBe(Number((84 * 10 * 0.665 * 1.02).toFixed(1)));
    expect(t.stack).toBe(569.8);
    // reach = torso × 7.4 + (arm − height×0.35) × 2 = 53.4 × 7.4 = 395.16 → 395.2
    expect(t.reach).toBe(Number((53.4 * 7.4 + (62.3 - 178 * 0.35) * 2).toFixed(1)));
    expect(t.reach).toBe(395.2);
    // 目标区间 ±10mm
    expect(t.stackRange).toEqual({ min: 559.8, max: 579.8 });
    expect(t.reachRange).toEqual({ min: 385.2, max: 405.2 });

    // 6 款车架全部评估，top3 推荐
    expect(out.results.length).toBe(6);
    expect(out.recommendations.length).toBe(3);
    expect(out.recommendations.map((r) => r.frameId)).toEqual([
      'logan-tarmac-sl8',
      'logan-aethos',
      'logan-tarmac-sl7'
    ]);
    expect(out.results.map((r) => r.score)).toEqual([98.8, 91.8, 85.0, 84.0, 83.6, 60.2]);
    // 排名/推荐标记一致
    out.results.forEach((r, i) => {
      expect(r.rank).toBe(i + 1);
      expect(r.recommended).toBe(i < 3);
    });

    // 具体数值复算
    const sl8 = out.results.find((r) => r.frameId === 'logan-tarmac-sl8')!;
    expect(sl8.stackDelta).toBe(Number((570 - t.stack).toFixed(1))); // +0.2
    expect(sl8.reachDelta).toBe(Number((396 - t.reach).toFixed(1))); // +0.8
    expect(sl8.score).toBe(98.8);
    expect(sl8.badges.stack.tone).toBe('ok');
    expect(sl8.badges.stack.label).toBe('stack +0.2mm · 在 ±10mm 内');
    expect(sl8.badges.reach.label).toBe('reach +0.8mm · 在 ±10mm 内');

    const aethos = out.results.find((r) => r.frameId === 'logan-aethos')!;
    expect(aethos.stackDelta).toBe(-4.8);
    expect(aethos.reachDelta).toBe(2.8);
    expect(aethos.score).toBe(91.8);

    const sl7 = out.results.find((r) => r.frameId === 'logan-tarmac-sl7')!;
    expect(sl7.stackDelta).toBe(-14.8);
    expect(sl7.reachDelta).toBe(-0.2);
    expect(sl7.score).toBe(85.0);
    expect(sl7.badges.stack.tone).toBe('warn');
    expect(sl7.badges.stack.label).toBe('stack 偏低 14.8mm · 建议 +15mm 垫片');

    // VENGE：stack 偏低 15.8mm → 建议加 15mm 垫片（spec L432 示例场景）
    const venge = out.results.find((r) => r.frameId === 'logan-venge')!;
    expect(venge.stackDelta).toBe(-15.8);
    expect(venge.reachDelta).toBe(-0.2);
    expect(venge.score).toBe(84.0);
    expect(venge.recommended).toBe(false);
    expect(venge.badges.stack.tone).toBe('warn');
    expect(venge.badges.stack.label).toBe('stack 偏低 15.8mm · 建议 +15mm 垫片');
    expect(venge.badges.reach.tone).toBe('ok');

    // ROUBAIX：stack 偏高 31.2mm → danger，建议减垫片/换低 stack 车架
    const roubaix = out.results.find((r) => r.frameId === 'logan-roubaix')!;
    expect(roubaix.stackDelta).toBe(31.2);
    expect(roubaix.reachDelta).toBe(-7.2);
    expect(roubaix.score).toBe(60.2);
    expect(roubaix.badges.stack.tone).toBe('danger');
    expect(roubaix.badges.stack.label).toBe('stack 偏高 31.2mm · 建议 −30mm 垫片或选更低 stack 车架');

    // 每款都有偏差徽标；评分公式可复算；结果按分数降序
    for (const r of out.results) {
      expect(r.badges.stack.axis).toBe('stack');
      expect(r.badges.reach.axis).toBe('reach');
      expect(r.badges.stack.label.length).toBeGreaterThan(0);
      expect(r.badges.reach.label.length).toBeGreaterThan(0);
      const recomputed = Number(
        Math.min(100, Math.max(0, 100 - Math.abs(r.stackDelta) - Math.abs(r.reachDelta) * 1.2)).toFixed(1)
      );
      expect(r.score).toBe(recomputed);
    }
    const scores = out.results.map((r) => r.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });

  it('边界值 140/60 与 210/100 合法；越界（height<140/>210、inseam<60/>100）标红且不产生推荐', () => {
    for (const input of [
      { height: 140, inseam: 60 },
      { height: 210, inseam: 100 }
    ]) {
      const out = computeFitting(input);
      expect(out.ok).toBe(true);
      expect(out.errors).toEqual([]);
      expect(out.recommendations.length).toBe(3);
    }

    const invalidCases: Array<{ input: { height: number; inseam: number }; field: string }> = [
      { input: { height: 139, inseam: 84 }, field: 'height' },
      { input: { height: 211, inseam: 84 }, field: 'height' },
      { input: { height: 178, inseam: 59.9 }, field: 'inseam' },
      { input: { height: 178, inseam: 100.1 }, field: 'inseam' },
      { input: { height: Number.NaN, inseam: 84 }, field: 'height' },
      { input: { height: 178, inseam: Number.NaN }, field: 'inseam' },
      { input: { height: 170, inseam: 172 }, field: 'inseam' }
    ];
    for (const { input, field } of invalidCases) {
      const out = computeFitting(input);
      expect(out.ok).toBe(false);
      expect(out.targets).toBeNull();
      expect(out.results).toEqual([]);
      expect(out.recommendations).toEqual([]);
      expect(out.errors.some((e) => e.field === field)).toBe(true);
      expect(validateFittingInput(input).some((e) => e.field === field)).toBe(true);
    }
    // 文案与边界值一致
    const low = computeFitting({ height: 139, inseam: 84 });
    expect(low.errors[0].message).toBe('身高需在 140–210cm 之间');
    const short = computeFitting({ height: 178, inseam: 59 });
    expect(short.errors[0].message).toBe('跨高需在 60–100cm 之间');
    expect(FITTING_LIMITS.height).toEqual({ min: 140, max: 210 });
    expect(FITTING_LIMITS.inseam).toEqual({ min: 60, max: 100 });
  });

  it('可选字段（躯干/臂长）提供时不再估算，姿态系数与 reach 按公式变化；非法可选值被拦截', () => {
    const out = computeFitting({ height: 178, inseam: 84, torso: 56, arm: 65 });
    expect(out.ok).toBe(true);
    expect(out.notes).toEqual([]);
    expect(out.targets!.estimated).toEqual({ torso: false, arm: false });
    expect(out.targets!.torso).toBe(56);
    expect(out.targets!.arm).toBe(65);
    // 姿态系数 = clamp(1.02 − (56/178 − 0.30) × 2, 0.96, 1.08) = 0.9908（4 位小数）
    const posture = Number((1.02 - (56 / 178 - 0.3) * 2).toFixed(4));
    expect(posture).toBe(0.9908);
    expect(out.targets!.postureFactor).toBe(posture);
    expect(out.targets!.stack).toBe(Number((84 * 10 * 0.665 * posture).toFixed(1)));
    expect(out.targets!.stack).toBe(553.5);
    expect(out.targets!.reach).toBe(Number((56 * 7.4 + (65 - 178 * 0.35) * 2).toFixed(1)));
    expect(out.targets!.reach).toBe(419.8);

    // 只给 torso → 仅臂长估算
    const onlyTorso = computeFitting({ height: 178, inseam: 84, torso: 56 });
    expect(onlyTorso.targets!.estimated).toEqual({ torso: false, arm: true });
    expect(onlyTorso.notes.length).toBe(1);
    expect(onlyTorso.notes[0]).toContain('臂长未填写');
    expect(onlyTorso.notes[0]).toContain('62.3cm');

    // 非法可选值：torso 负数 / arm 大于身高 → 拦截，无推荐
    const badTorso = computeFitting({ height: 178, inseam: 84, torso: -1 });
    expect(badTorso.ok).toBe(false);
    expect(badTorso.errors.some((e) => e.field === 'torso')).toBe(true);
    expect(badTorso.results).toEqual([]);
    expect(badTorso.recommendations).toEqual([]);
    const badArm = computeFitting({ height: 178, inseam: 84, arm: 200 });
    expect(badArm.ok).toBe(false);
    expect(badArm.errors.some((e) => e.field === 'arm')).toBe(true);
    expect(badArm.recommendations).toEqual([]);
  });

  it('点击推荐车架 → setFrame 写入共享 store，订阅者/摘要同步切换', () => {
    const store = createStore();
    const seen: string[] = [];
    const unsubscribe = store.subscribe((state) => {
      seen.push(state.frameId);
    });
    expect(seen[0]).toBe('logan-tarmac-sl8');

    const out = computeFitting({ height: 178, inseam: 84 });
    // 切到非默认车架，确认应用推荐确实发生写入
    store.setFrame('logan-venge');
    expect(store.getSummary().frame.id).toBe('logan-venge');

    const second = out.recommendations[1]; // #2 AETHOS
    expect(second.frameId).toBe('logan-aethos');
    applyFittingRecommendation(store, second);

    expect(store.getState().frameId).toBe('logan-aethos');
    expect(store.getSummary().frame.id).toBe('logan-aethos');
    expect(store.getSummary().frame.name).toBe('AETHOS');
    expect(seen[seen.length - 1]).toBe('logan-aethos');
    expect(seen).toContain('logan-venge');
    unsubscribe();
  });
});
