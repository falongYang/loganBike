// F-NEW-002 组装兼容性检查 —— 纯函数模块
// 规格：docs/spec/功能细化清单.md L441-454
// 规则基于 lib/catalog.ts 的现有字段推导；数据缺失的规则明确跳过、不误报。
import { FRAMES, GROUPSETS, WHEELSETS } from '../lib/catalog';
import type { BuildState, FrameModel, GroupSet, WheelSet } from '../lib/types';

export type CompatibilityLevel = 'error' | 'warn';

export interface CompatibilityIssue {
  level: CompatibilityLevel;
  code: string;
  message: string;
}

/** 规则 ① 需要「内胎 / 真空胎」使用方式；当前 BuildState / catalog 均无此字段 → UI 不传，规则跳过 */
export type TireSetup = 'inner-tube' | 'tubeless';

/** 预留扩展字段：catalog.ts 目前没有（lib 只读，不伪造字段值），补上后规则 ④ 自动启用 */
export interface WheelCompatExt {
  freehub?: string;
  axle?: string;
}
export interface GroupSetCompatExt {
  freehub?: string;
}
export interface FrameCompatExt {
  axle?: string;
}

export interface CompatibilityCatalog {
  frames: (FrameModel & FrameCompatExt)[];
  wheels: (WheelSet & WheelCompatExt)[];
  groupsets: (GroupSet & GroupSetCompatExt)[];
}

export interface CompatibilityOptions {
  /** 内胎/真空胎使用方式；缺省 = 数据缺失 → 规则 ① 跳过（不误报） */
  tireSetup?: TireSetup;
  /** 只读测试/扩展用 catalog 覆盖；缺省使用 lib/catalog 的 FRAMES / WHEELSETS / GROUPSETS */
  catalog?: Partial<CompatibilityCatalog>;
}

export const COMPAT_DEPTH_DIFF_LIMIT_MM = 20;
export const COMPAT_CLIMB_MIN_MAX_COG = 32;

export const COMPAT_CODES = {
  hooklessTube: 'HOOKLESS_TUBE_CONFLICT',
  wheelDepth: 'WHEEL_DEPTH_DIFF',
  climbCassette: 'CLIMB_CASSETTE_MISMATCH',
  freehub: 'FREEHUB_MISMATCH',
  axle: 'AXLE_MISMATCH'
} as const;

export function isHooklessVacuum(wheel: WheelSet): boolean {
  return wheel.feature.includes('无钩真空');
}

/** 解析飞轮齿数范围（如 "11-34T" → 34）；格式不认识 → null（跳过不误报） */
export function parseCassetteMaxCog(cassette: string): number | null {
  const match = /(\d+)\s*-\s*(\d+)\s*T/i.exec(cassette);
  if (!match) return null;
  const max = Number(match[2]);
  return Number.isFinite(max) ? max : null;
}

/** 爬坡定位车架：catalog 里用 position 文案标注（如 AETHOS「轻量爬坡」） */
export function isClimbingFrame(frame: FrameModel): boolean {
  return frame.position.includes('爬坡');
}

function readExtString(value: unknown, key: string): string | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = (value as Record<string, unknown>)[key];
  return typeof raw === 'string' && raw.trim() !== '' ? raw : undefined;
}

/**
 * 组装兼容性规则：
 *  ① 无钩真空轮组 × 内胎使用 → error —— 规则数据缺失跳过：WheelSet 有 feature 可判「无钩真空」，
 *     但 BuildState / WheelSet 均无「内胎 / 真空胎」使用字段；调用方不给 tireSetup 时不评估（不误报）。
 *  ② 前后轮圈高差 > 20mm → warn（依赖 WheelSet.depth，现有字段）。
 *  ③ 爬坡定位车架 × 飞轮最大齿 < 32T → error（依赖 FrameModel.position 与 GroupSet.cassette，现有字段）。
 *  ④ 塔基 / 轴径校验 → error —— 规则数据缺失跳过：catalog.ts 目前没有 freehub / axle 字段；
 *     运行时对象带可选字段且双方都有值时自动启用，缺任一字段即跳过。
 */
export function checkCompatibility(
  state: BuildState,
  options: CompatibilityOptions = {}
): CompatibilityIssue[] {
  const catalog: CompatibilityCatalog = {
    frames: options.catalog?.frames ?? FRAMES,
    wheels: options.catalog?.wheels ?? WHEELSETS,
    groupsets: options.catalog?.groupsets ?? GROUPSETS
  };
  const frame = catalog.frames.find((item) => item.id === state.frameId);
  const frontWheel = catalog.wheels.find((item) => item.id === state.frontWheelId);
  const rearWheel = catalog.wheels.find((item) => item.id === state.rearWheelId);
  const groupset = catalog.groupsets.find((item) => item.id === state.groupsetId);
  const issues: CompatibilityIssue[] = [];

  // ── ① 无钩真空轮组 × 内胎使用 ──
  // 规则数据缺失跳过：BuildState/catalog 无内胎使用字段；仅当调用方显式给出 tireSetup 时启用。
  if (options.tireSetup === 'inner-tube') {
    const hooklessWheels = [frontWheel, rearWheel].filter(
      (wheel): wheel is WheelSet & WheelCompatExt => Boolean(wheel && isHooklessVacuum(wheel))
    );
    const names = [...new Set(hooklessWheels.map((wheel) => `${wheel.brand} ${wheel.model}`))];
    if (names.length > 0) {
      issues.push({
        level: 'error',
        code: COMPAT_CODES.hooklessTube,
        message: `内胎使用冲突：${names.join('、')} 为无钩真空轮组，不可搭配内胎，需使用真空胎/真空垫。`
      });
    }
  }

  // ── ② 前后轮组圈高差 > 20mm ──
  if (frontWheel && rearWheel) {
    const diff = Math.abs(frontWheel.depth - rearWheel.depth);
    if (diff > COMPAT_DEPTH_DIFF_LIMIT_MM) {
      issues.push({
        level: 'warn',
        code: COMPAT_CODES.wheelDepth,
        message: `前后轮圈高差 ${diff}mm（前 ${frontWheel.depth}mm / 后 ${rearWheel.depth}mm，超过 ${COMPAT_DEPTH_DIFF_LIMIT_MM}mm），混搭会产生操控差异，请留意转向与侧风稳定性。`
      });
    }
  }

  // ── ③ 爬坡定位车架的飞轮最大齿不足 ──
  if (frame && groupset && isClimbingFrame(frame)) {
    const maxCog = parseCassetteMaxCog(groupset.cassette);
    if (maxCog !== null && maxCog < COMPAT_CLIMB_MIN_MAX_COG) {
      issues.push({
        level: 'error',
        code: COMPAT_CODES.climbCassette,
        message: `飞轮与爬坡定位不符：${frame.name}（${frame.position}）搭配 ${groupset.name} ${groupset.crank} × ${groupset.cassette}，最大齿 ${maxCog}T 低于爬坡建议 ${COMPAT_CLIMB_MIN_MAX_COG}T，建议改用 11-34T 及以上飞轮。`
      });
    }
  }

  // ── ④ 预留：塔基 / 轴径校验 ──
  // 规则数据缺失跳过：catalog.ts 目前无 freehub / axle 字段（不伪造字段值）。
  if (rearWheel && groupset) {
    const wheelFreehub = readExtString(rearWheel, 'freehub');
    const groupFreehub = readExtString(groupset, 'freehub');
    if (wheelFreehub && groupFreehub && wheelFreehub !== groupFreehub) {
      issues.push({
        level: 'error',
        code: COMPAT_CODES.freehub,
        message: `塔基规格不匹配：后轮塔基（${wheelFreehub}）与套件飞轮塔基（${groupFreehub}）不一致，请更换匹配塔基或飞轮。`
      });
    }
  }
  if (frame) {
    const frameAxle = readExtString(frame, 'axle');
    if (frameAxle) {
      const wheelChecks: Array<[string, (WheelSet & WheelCompatExt) | undefined]> = [
        ['前轮', frontWheel],
        ['后轮', rearWheel]
      ];
      for (const [label, wheel] of wheelChecks) {
        const wheelAxle = wheel ? readExtString(wheel, 'axle') : undefined;
        if (wheelAxle && wheelAxle !== frameAxle) {
          issues.push({
            level: 'error',
            code: COMPAT_CODES.axle,
            message: `轴径规格不匹配：车架轴径（${frameAxle}）与${label}轴径（${wheelAxle}）不一致。`
          });
        }
      }
    }
  }

  return issues;
}

export function blockingIssues(issues: CompatibilityIssue[]): CompatibilityIssue[] {
  return issues.filter((issue) => issue.level === 'error');
}

export function isSaveBlocked(issues: CompatibilityIssue[]): boolean {
  return issues.some((issue) => issue.level === 'error');
}

export interface SaveGateResult {
  allowed: boolean;
  reason: string;
}

/** 保存闸门：error 级阻止保存并给出原因；仅有 warn 或无问题 → 允许保存 */
export function saveGate(issues: CompatibilityIssue[]): SaveGateResult {
  const blocking = blockingIssues(issues);
  if (blocking.length === 0) return { allowed: true, reason: '' };
  return { allowed: false, reason: blocking.map((issue) => issue.message).join('；') };
}

/** 车库卡标记：error（历史遗留）> warn →「含警示」；合规 → 空串（不渲染） */
export function garageCompatMark(issues: CompatibilityIssue[]): string {
  if (issues.some((issue) => issue.level === 'error')) return '含错误';
  if (issues.some((issue) => issue.level === 'warn')) return '含警示';
  return '';
}
