// F-NEW-001 Fitting 贴合建议 —— 纯函数模块（不依赖 DOM / uni / three，可在 Node 单测复算）
// 规格：docs/spec/功能细化清单.md L430-440
// 约定：输入统一用 cm，输出换算为 mm；所有结果保留 1 位小数，UI 与单测共用同一份舍入结果。
import { FRAMES } from '../lib/catalog';
import type { BikeStore, FrameModel } from '../lib/types';

export interface FittingInput {
  /** 身高 cm */
  height: number;
  /** 跨高（裤裆高）cm */
  inseam: number;
  /** 躯干长 cm（可选；缺失按身高 × 0.30 估算） */
  torso?: number;
  /** 臂长 cm（可选；缺失按身高 × 0.35 估算） */
  arm?: number;
}

export type FittingField = 'height' | 'inseam' | 'torso' | 'arm';

export interface FittingFieldError {
  field: FittingField;
  message: string;
}

export const FITTING_LIMITS = {
  height: { min: 140, max: 210 },
  inseam: { min: 60, max: 100 }
} as const;

/** 可选字段缺失时的默认比例（相对身高）：躯干 30%，臂长 35% */
export const FITTING_DEFAULT_RATIOS = { torso: 0.3, arm: 0.35 } as const;

/**
 * stack 经验公式（spec L432：stack ≈ inseam × 0.665 × 姿态系数）：
 *   目标 stack(mm) = 跨高(cm) × 10 × 0.665 × 姿态系数
 * 姿态系数（均衡姿态基准 1.02）：
 *   系数 = clamp(1.02 − (躯干占比 − 0.30) × 2, 0.96, 1.08)，躯干占比 = 躯干(cm) / 身高(cm)
 *   即躯干占比每高于基准 0.30 一个单位，系数 −0.02（躯干越长越能压低上身 → 目标 stack 更低、更气动）；
 *   反之系数升高（更直立）。系数保留 4 位小数后再代入 stack，保证 UI 展示值可手算复现。
 */
export const FITTING_STACK_RATIO = 0.665;
export const FITTING_POSTURE_BASE = 1.02;
export const FITTING_POSTURE_SLOPE = 2;
export const FITTING_POSTURE_RANGE = { min: 0.96, max: 1.08 } as const;
export const FITTING_TORSO_BASE_RATIO = 0.3;

/**
 * reach 经验公式（reach 由躯干推导）：
 *   目标 reach(mm) = 躯干(cm) × 0.74 × 10 + (臂长(cm) − 身高(cm) × 0.35) × 2
 * 即躯干每 1cm 对应 7.4mm reach；臂长相对默认比例每多 1cm，目标 reach 外移 2mm。
 */
export const FITTING_REACH_TORSO_RATIO = 0.74;
export const FITTING_REACH_ARM_MM_PER_CM = 2;

/** 目标区间公差 ±10mm；偏差 10–20mm 为警示（warn），>20mm 为严重（danger） */
export const FITTING_TOLERANCE_MM = 10;
export const FITTING_WARN_MM = 20;

/**
 * 评分：score = clamp(100 − |stackDelta| × 1.0 − |reachDelta| × 1.2, 0, 100)
 * （reach 权重更高：把位长度对操控/伤害更敏感）。stackDelta 仍按 1.0 计权。
 */
export const FITTING_SCORE = { stackWeight: 1, reachWeight: 1.2, min: 0, max: 100 } as const;

/** 推荐列表长度 1–3 */
export const FITTING_RECOMMEND_COUNT = 3;

export type FittingDeviationTone = 'ok' | 'warn' | 'danger';

export interface FittingBadge {
  axis: 'stack' | 'reach';
  /** 车架值 − 目标值（mm） */
  delta: number;
  tone: FittingDeviationTone;
  label: string;
}

export interface FittingBadges {
  stack: FittingBadge;
  reach: FittingBadge;
}

export interface FittingRange {
  min: number;
  max: number;
}

export interface FittingTargets {
  stack: number;
  reach: number;
  stackRange: FittingRange;
  reachRange: FittingRange;
  postureFactor: number;
  torso: number;
  arm: number;
  estimated: { torso: boolean; arm: boolean };
}

export interface FittingResult {
  frameId: string;
  /** 车架 stack − 目标 stack（mm）：负 = 车架 stack 低于目标（偏低） */
  stackDelta: number;
  /** 车架 reach − 目标 reach（mm）：正 = 车架 reach 长于目标（偏长） */
  reachDelta: number;
  /** 0–100，1 位小数 */
  score: number;
  frameName: string;
  framePosition: string;
  rank: number;
  recommended: boolean;
  badges: FittingBadges;
}

export interface FittingOutcome {
  ok: boolean;
  errors: FittingFieldError[];
  /** 可选字段缺失时按默认比例估算的说明 */
  notes: string[];
  targets: FittingTargets | null;
  /** 全部车架（6 款）按 score 降序，rank 从 1 开始 */
  results: FittingResult[];
  /** 1–3 名推荐（results 的前 N 名） */
  recommendations: FittingResult[];
}

function round1(value: number): number {
  return Number(value.toFixed(1));
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function nearestFive(value: number): number {
  return Math.max(5, Math.round(value / 5) * 5);
}

function formatSigned(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

/** 输入校验：必填越界 / 非法数值 → 返回逐字段错误（UI 据此标红且不产生推荐） */
export function validateFittingInput(input: FittingInput): FittingFieldError[] {
  const errors: FittingFieldError[] = [];
  const { height, inseam, torso, arm } = input;
  const heightOk = Number.isFinite(height);
  const inseamOk = Number.isFinite(inseam);

  if (!heightOk) {
    errors.push({ field: 'height', message: '请输入身高（cm）' });
  } else if (height < FITTING_LIMITS.height.min || height > FITTING_LIMITS.height.max) {
    errors.push({
      field: 'height',
      message: `身高需在 ${FITTING_LIMITS.height.min}–${FITTING_LIMITS.height.max}cm 之间`
    });
  }

  if (!inseamOk) {
    errors.push({ field: 'inseam', message: '请输入跨高（cm）' });
  } else if (inseam < FITTING_LIMITS.inseam.min || inseam > FITTING_LIMITS.inseam.max) {
    errors.push({
      field: 'inseam',
      message: `跨高需在 ${FITTING_LIMITS.inseam.min}–${FITTING_LIMITS.inseam.max}cm 之间`
    });
  }

  if (heightOk && inseamOk && inseam >= height) {
    errors.push({ field: 'inseam', message: '跨高需小于身高' });
  }

  if (torso !== undefined) {
    if (!Number.isFinite(torso) || torso <= 0 || (heightOk && torso >= height)) {
      errors.push({ field: 'torso', message: '躯干长度需为大于 0 且小于身高的数值（cm）' });
    }
  }

  if (arm !== undefined) {
    if (!Number.isFinite(arm) || arm <= 0 || (heightOk && arm >= height)) {
      errors.push({ field: 'arm', message: '臂长需为大于 0 且小于身高的数值（cm）' });
    }
  }

  return errors;
}

function deviationTone(absDelta: number): FittingDeviationTone {
  if (absDelta <= FITTING_TOLERANCE_MM) return 'ok';
  if (absDelta <= FITTING_WARN_MM) return 'warn';
  return 'danger';
}

/**
 * 偏差徽标（可复算）：
 *   |Δ| ≤ 10mm → 在 ±10mm 目标区间内；
 *   stack 偏低 → 建议加垫片（取整到 5mm 档）；stack 偏高 → 建议减垫片或换低 stack 车架；
 *   reach 偏长 → 建议缩短把立；reach 偏短 → 建议加长把立（均取整到 5mm 档）。
 */
export function buildFittingBadge(axis: 'stack' | 'reach', delta: number): FittingBadge {
  const abs = Math.abs(delta);
  const tone = deviationTone(abs);
  let label: string;
  if (abs <= FITTING_TOLERANCE_MM) {
    label = `${axis} ${formatSigned(round1(delta))}mm · 在 ±${FITTING_TOLERANCE_MM}mm 内`;
  } else if (axis === 'stack') {
    const mm = nearestFive(abs);
    label =
      delta < 0
        ? `stack 偏低 ${abs.toFixed(1)}mm · 建议 +${mm}mm 垫片`
        : `stack 偏高 ${abs.toFixed(1)}mm · 建议 −${mm}mm 垫片或选更低 stack 车架`;
  } else {
    const mm = nearestFive(abs);
    label =
      delta > 0
        ? `reach 偏长 ${abs.toFixed(1)}mm · 建议缩短把立 ${mm}mm`
        : `reach 偏短 ${abs.toFixed(1)}mm · 建议加长把立 ${mm}mm`;
  }
  return { axis, delta, tone, label };
}

/** 计算贴合：校验 → 目标 stack/reach 区间 → 与车架 geometry 比对 → 评分排序 → top3 推荐 */
export function computeFitting(input: FittingInput, frames: FrameModel[] = FRAMES): FittingOutcome {
  const errors = validateFittingInput(input);
  if (errors.length > 0) {
    // 非法输入：不计算、不产生任何推荐
    return { ok: false, errors, notes: [], targets: null, results: [], recommendations: [] };
  }

  const { height, inseam } = input;
  const estimated = { torso: input.torso === undefined, arm: input.arm === undefined };
  const torso = input.torso ?? height * FITTING_DEFAULT_RATIOS.torso;
  const arm = input.arm ?? height * FITTING_DEFAULT_RATIOS.arm;

  const torsoRatio = torso / height;
  const postureFactor = Number(
    clampNumber(
      FITTING_POSTURE_BASE - (torsoRatio - FITTING_TORSO_BASE_RATIO) * FITTING_POSTURE_SLOPE,
      FITTING_POSTURE_RANGE.min,
      FITTING_POSTURE_RANGE.max
    ).toFixed(4)
  );

  const stack = round1(inseam * 10 * FITTING_STACK_RATIO * postureFactor);
  const reach = round1(
    torso * FITTING_REACH_TORSO_RATIO * 10 +
      (arm - height * FITTING_DEFAULT_RATIOS.arm) * FITTING_REACH_ARM_MM_PER_CM
  );

  const targets: FittingTargets = {
    stack,
    reach,
    stackRange: {
      min: round1(stack - FITTING_TOLERANCE_MM),
      max: round1(stack + FITTING_TOLERANCE_MM)
    },
    reachRange: {
      min: round1(reach - FITTING_TOLERANCE_MM),
      max: round1(reach + FITTING_TOLERANCE_MM)
    },
    postureFactor,
    torso: round1(torso),
    arm: round1(arm),
    estimated
  };

  const notes: string[] = [];
  if (estimated.torso) {
    notes.push(
      `躯干长度未填写：按身高 ${height}cm × ${FITTING_DEFAULT_RATIOS.torso} = ${round1(torso)}cm 估算`
    );
  }
  if (estimated.arm) {
    notes.push(
      `臂长未填写：按身高 ${height}cm × ${FITTING_DEFAULT_RATIOS.arm} = ${round1(arm)}cm 估算`
    );
  }

  const scored = frames.map((frame, index) => {
    const stackDelta = round1(frame.geometry.stack - stack);
    const reachDelta = round1(frame.geometry.reach - reach);
    const raw =
      100 -
      Math.abs(stackDelta) * FITTING_SCORE.stackWeight -
      Math.abs(reachDelta) * FITTING_SCORE.reachWeight;
    return {
      frame,
      index,
      stackDelta,
      reachDelta,
      score: round1(clampNumber(raw, FITTING_SCORE.min, FITTING_SCORE.max))
    };
  });

  // 高分优先；同分时偏差绝对值之和更小优先；仍相同按 catalog 原顺序（稳定、确定性）
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      Math.abs(a.stackDelta) + Math.abs(a.reachDelta) -
        (Math.abs(b.stackDelta) + Math.abs(b.reachDelta)) ||
      a.index - b.index
  );

  const results: FittingResult[] = scored.map((entry, position) => {
    const rank = position + 1;
    return {
      frameId: entry.frame.id,
      frameName: `${entry.frame.brand} ${entry.frame.name}`,
      framePosition: entry.frame.position,
      stackDelta: entry.stackDelta,
      reachDelta: entry.reachDelta,
      score: entry.score,
      rank,
      recommended: rank <= FITTING_RECOMMEND_COUNT,
      badges: {
        stack: buildFittingBadge('stack', entry.stackDelta),
        reach: buildFittingBadge('reach', entry.reachDelta)
      }
    };
  });

  return {
    ok: true,
    errors: [],
    notes,
    targets,
    results,
    recommendations: results.slice(0, FITTING_RECOMMEND_COUNT)
  };
}

/**
 * 点击推荐车架：写入共享 store（appStore.setFrame）。
 * workshop / paint / fitting / hud 页面与 3D 场景都订阅同一个 store，因此写入后自动同步所有面板。
 */
export function applyFittingRecommendation(
  store: Pick<BikeStore, 'setFrame'>,
  result: Pick<FittingResult, 'frameId'>
): void {
  store.setFrame(result.frameId);
}
