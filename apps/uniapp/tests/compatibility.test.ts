// F-NEW-002 组装兼容性检查 验收单测（vitest）
// 运行：cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts tests/compatibility.test.ts
import { describe, expect, it } from 'vitest';
import {
  checkCompatibility,
  COMPAT_CLIMB_MIN_MAX_COG,
  COMPAT_CODES,
  COMPAT_DEPTH_DIFF_LIMIT_MM,
  garageCompatMark,
  isSaveBlocked,
  parseCassetteMaxCog,
  saveGate
} from '../src/features/compatibility';
import { DEFAULT_BUILD, FRAMES, GROUPSETS, WHEELSETS } from '../src/lib/catalog';
import type { BuildState } from '../src/lib/types';

function build(patch: Partial<BuildState> = {}): BuildState {
  return { ...DEFAULT_BUILD, paint: { ...DEFAULT_BUILD.paint }, ...patch };
}

describe('F-NEW-002 组装兼容性检查', () => {
  it('合规配置（默认装配）完全无提示、允许保存、无车库标记', () => {
    const issues = checkCompatibility(build());
    expect(issues).toEqual([]);
    expect(isSaveBlocked(issues)).toBe(false);
    expect(saveGate(issues)).toEqual({ allowed: true, reason: '' });
    expect(garageCompatMark(issues)).toBe('');
  });

  it('规则②：前后轮圈高差 > 20mm 触发 warn「操控差异」提示；warn 允许保存但车库卡标「含警示」', () => {
    // 前 58mm（ZIPP 404 FIRECREST） / 后 33mm（ROVAL ALPINIST CLX II）→ 25mm > 20mm
    const issues = checkCompatibility(
      build({ frontWheelId: 'zipp-404-firecrest', rearWheelId: 'roval-alpinist-clx-ii' })
    );
    expect(issues.length).toBe(1);
    const issue = issues[0];
    expect(issue.level).toBe('warn');
    expect(issue.code).toBe(COMPAT_CODES.wheelDepth);
    expect(issue.message).toContain('25mm');
    expect(issue.message).toContain('前 58mm / 后 33mm');
    expect(issue.message).toContain('超过 20mm');
    expect(issue.message).toContain('操控差异');
    // warn：不阻止保存，但车库卡带「含警示」标记
    expect(isSaveBlocked(issues)).toBe(false);
    expect(saveGate(issues)).toEqual({ allowed: true, reason: '' });
    expect(garageCompatMark(issues)).toBe('含警示');

    // 临界值：53 vs 33 = 20mm，不大于 20 → 不触发
    expect(
      checkCompatibility(build({ frontWheelId: 'zipp-454-nsw', rearWheelId: 'roval-alpinist-clx-ii' }))
    ).toEqual([]);
    // 反向（前 33 / 后 60 = 27mm）同样触发
    const reverse = checkCompatibility(
      build({ frontWheelId: 'roval-alpinist-clx-ii', rearWheelId: 'bora-ultra-wto-60' })
    );
    expect(reverse.length).toBe(1);
    expect(reverse[0].code).toBe(COMPAT_CODES.wheelDepth);
    expect(reverse[0].message).toContain('27mm');

    // 数据支撑确认（现有 catalog 字段，无伪造）
    expect(WHEELSETS.find((w) => w.id === 'zipp-404-firecrest')!.depth).toBe(58);
    expect(WHEELSETS.find((w) => w.id === 'roval-alpinist-clx-ii')!.depth).toBe(33);
    expect(WHEELSETS.find((w) => w.id === 'bora-ultra-wto-60')!.depth).toBe(60);
    expect(COMPAT_DEPTH_DIFF_LIMIT_MM).toBe(20);
  });

  it('规则③：爬坡定位车架 × 飞轮最大齿不足 → error，阻止保存并说明原因', () => {
    // AETHOS（轻量爬坡）+ ULTEGRA Di2（52/36T × 11-30T）
    const issues = checkCompatibility(build({ frameId: 'logan-aethos', groupsetId: 'ultegra-di2' }));
    expect(issues.length).toBe(1);
    const issue = issues[0];
    expect(issue.level).toBe('error');
    expect(issue.code).toBe(COMPAT_CODES.climbCassette);
    expect(issue.message).toContain('飞轮与爬坡定位不符');
    expect(issue.message).toContain('AETHOS');
    expect(issue.message).toContain('轻量爬坡');
    expect(issue.message).toContain('52/36T');
    expect(issue.message).toContain('11-30T');
    expect(issue.message).toContain('30T');
    expect(issue.message).toContain('32T');
    expect(issue.message).toContain('11-34T');

    // error：保存被阻止，原因即该文案
    expect(isSaveBlocked(issues)).toBe(true);
    const gate = saveGate(issues);
    expect(gate.allowed).toBe(false);
    expect(gate.reason).toBe(issue.message);
    expect(garageCompatMark(issues)).toBe('含错误');

    // 解决 error：换 105 Di2 11-34T（34T ≥ 32T）→ 合规
    expect(checkCompatibility(build({ frameId: 'logan-aethos', groupsetId: '105-di2' }))).toEqual([]);
    // DURA-ACE 54/40T × 11-34T 最大齿 34T → 合规
    expect(
      checkCompatibility(build({ frameId: 'logan-aethos', groupsetId: 'dura-ace-di2' }))
    ).toEqual([]);
    // SRAM RED AXS 10-28T（28T < 32T）→ error
    const sram = checkCompatibility(build({ frameId: 'logan-aethos', groupsetId: 'sram-red-axs' }));
    expect(sram.some((i) => i.code === COMPAT_CODES.climbCassette && i.level === 'error')).toBe(true);
    expect(sram[0].message).toContain('10-28T');
    // 非爬坡定位车架（TARMAC SL8 全能竞赛）+ 11-30T → 不触发
    expect(checkCompatibility(build({ groupsetId: 'ultegra-di2' }))).toEqual([]);
    expect(checkCompatibility(build({ frameId: 'logan-roubaix', groupsetId: 'ultegra-di2' }))).toEqual([]);

    // 数据支撑确认
    expect(FRAMES.find((f) => f.id === 'logan-aethos')!.position).toBe('轻量爬坡');
    expect(GROUPSETS.find((g) => g.id === 'ultegra-di2')!.cassette).toBe('11-30T');
    expect(parseCassetteMaxCog('11-30T')).toBe(30);
    expect(parseCassetteMaxCog('10-28T')).toBe(28);
    expect(parseCassetteMaxCog('11-34T')).toBe(34);
    expect(parseCassetteMaxCog('未知格式')).toBeNull();
    expect(COMPAT_CLIMB_MIN_MAX_COG).toBe(32);
  });

  it('规则①：无钩真空轮组 × 内胎冲突（缺「内胎使用」数据默认跳过不误报；显式提供时 error）', () => {
    const hookless = build({ frontWheelId: 'zipp-454-nsw', rearWheelId: 'zipp-454-nsw' });
    // 当前 BuildState 无内胎/真空胎字段 → 规则数据缺失跳过（UI 静默，不误报）
    expect(checkCompatibility(hookless)).toEqual([]);
    expect(checkCompatibility(hookless, { tireSetup: 'tubeless' })).toEqual([]);

    // 显式给出「内胎使用」→ error，文案含无钩真空与真空胎/真空垫
    const issues = checkCompatibility(hookless, { tireSetup: 'inner-tube' });
    expect(issues.length).toBe(1);
    expect(issues[0].level).toBe('error');
    expect(issues[0].code).toBe(COMPAT_CODES.hooklessTube);
    expect(issues[0].message).toContain('无钩真空');
    expect(issues[0].message).toContain('内胎');
    expect(issues[0].message).toContain('真空胎/真空垫');
    expect(saveGate(issues).allowed).toBe(false);

    // 有钩真空轮组（ROVAL RAPIDE CLX II）与内胎不冲突
    const hooked = build({
      frontWheelId: 'roval-rapide-clx-ii',
      rearWheelId: 'roval-rapide-clx-ii'
    });
    expect(checkCompatibility(hooked, { tireSetup: 'inner-tube' })).toEqual([]);
    // 前后轮不同：仅无钩真空的那一侧也触发
    const mixed = checkCompatibility(
      build({ frontWheelId: 'zipp-454-nsw', rearWheelId: 'roval-rapide-clx-ii' }),
      { tireSetup: 'inner-tube' }
    );
    expect(mixed.some((i) => i.code === COMPAT_CODES.hooklessTube)).toBe(true);
    // 数据支撑确认：feature 文案含「无钩真空」
    expect(WHEELSETS.find((w) => w.id === 'zipp-454-nsw')!.feature).toContain('无钩真空');
  });

  it('规则④：freehub/axle 预留校验位——catalog 缺字段时跳过不误报，补字段后启用', () => {
    const state = build({
      frameId: 'logan-venge',
      frontWheelId: 'zipp-454-nsw',
      rearWheelId: 'zipp-404-firecrest',
      groupsetId: 'sram-red-axs'
    });
    // 现状 catalog 无 freehub / axle 字段 → 跳过（不编造、不误报）
    expect(checkCompatibility(state)).toEqual([]);
    expect('freehub' in WHEELSETS[0]).toBe(false);
    expect('axle' in FRAMES[0]).toBe(false);

    // 模拟 catalog 未来补字段后：后轮 HG 塔基 × 套件 XDR 飞轮；车架 12mm-thru × 后轮 QR
    const frames = FRAMES.map((f) => ({
      ...f,
      ...(f.id === 'logan-venge' ? { axle: '12mm-thru' } : {})
    }));
    const wheels = WHEELSETS.map((w) => ({
      ...w,
      ...(w.id === 'zipp-404-firecrest' ? { freehub: 'HG', axle: 'QR' } : {}),
      ...(w.id === 'zipp-454-nsw' ? { freehub: 'XDR', axle: '12mm-thru' } : {})
    }));
    const groupsets = GROUPSETS.map((g) => ({
      ...g,
      ...(g.id === 'sram-red-axs' ? { freehub: 'XDR' } : {})
    }));
    const issues = checkCompatibility(state, { catalog: { frames, wheels, groupsets } });
    expect(
      issues.some(
        (i) =>
          i.code === COMPAT_CODES.freehub &&
          i.level === 'error' &&
          i.message.includes('HG') &&
          i.message.includes('XDR') &&
          i.message.includes('塔基规格不匹配')
      )
    ).toBe(true);
    expect(
      issues.some(
        (i) =>
          i.code === COMPAT_CODES.axle &&
          i.level === 'error' &&
          i.message.includes('12mm-thru') &&
          i.message.includes('QR') &&
          i.message.includes('轴径规格不匹配')
      )
    ).toBe(true);
    // 这些 error 同样阻止保存
    expect(saveGate(issues).allowed).toBe(false);
    // 只补一半字段（仅 freehub 缺 axle）→ 只评估已提供的规则，无 freehub 冲突（XDR=XDR）
    const half = checkCompatibility(
      build({ frameId: 'logan-venge', groupsetId: 'sram-red-axs', rearWheelId: 'zipp-454-nsw' }),
      { catalog: { wheels, groupsets } }
    );
    expect(half).toEqual([]);
  });

  it('保存闸门：error 阻止并只列 error 原因；解决 error 后 warn 放行；合规空态无提示', () => {
    // 同时触发 warn（② 58/33）与 error（③ AETHOS + 11-30）
    const state = build({
      frameId: 'logan-aethos',
      groupsetId: 'ultegra-di2',
      frontWheelId: 'zipp-404-firecrest',
      rearWheelId: 'roval-alpinist-clx-ii'
    });
    const issues = checkCompatibility(state);
    expect(issues.map((i) => i.code).sort()).toEqual(
      [COMPAT_CODES.climbCassette, COMPAT_CODES.wheelDepth].sort()
    );
    const gate = saveGate(issues);
    expect(gate.allowed).toBe(false);
    expect(gate.reason).toContain('飞轮与爬坡定位不符');
    expect(gate.reason).not.toContain('操控差异');

    // 解决 error（换 105 Di2 11-34T）→ 仅剩 warn：允许保存，车库卡标「含警示」
    const warnOnly = checkCompatibility({ ...state, groupsetId: '105-di2' });
    expect(warnOnly.length).toBe(1);
    expect(warnOnly[0].level).toBe('warn');
    expect(saveGate(warnOnly).allowed).toBe(true);
    expect(garageCompatMark(warnOnly)).toBe('含警示');

    // 合规（默认配置 + 105 Di2）
    const clean = checkCompatibility(build({ groupsetId: '105-di2' }));
    expect(clean).toEqual([]);
    expect(saveGate(clean)).toEqual({ allowed: true, reason: '' });
    expect(garageCompatMark(clean)).toBe('');
  });
});
