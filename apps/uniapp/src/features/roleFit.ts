// F-NEW-005 角色系统 —— 纯逻辑（评分 / 推荐提示 / 维度最优部件高亮 / 车库角色元数据）
//
// 公式（公开、可手工复算）：
//   raw   = Σ(attributes[key] × roleWeights[roleId][key]) / Σ(roleWeights[roleId][key])
//   score = clamp(raw, 0, 100) 四舍五入保留 1 位小数
// 其中 key ∈ ['aero', 'lightweight', 'stiffness', 'handling', 'comfort']，
// attributes 取 computeSummary(state).attributes（0–100 值域，当前 store 实算 40–100）。
// 未选角色（null / undefined / 非法值）时评分返回 null，由 UI 显示「—」。
// 本文件不读写 appStore；所有推荐/高亮函数均为纯函数，不修改入参。
import { ATTRIBUTE_LABELS, FRAMES, GROUPSETS, WHEELSETS } from '../lib/catalog';
import type {
  AttributeKey,
  Attributes,
  BikeStore,
  BuildState,
  FrameModel,
  GroupSet,
  SavedBuild,
  WheelSet
} from '../lib/types';
import { readGarage, writeGarage } from './garageExtras';

export type { RoleId } from '../lib/types';
import type { RoleId } from '../lib/types';

export const ROLE_IDS: readonly RoleId[] = ['sprinter', 'climber', 'timetrial', 'endurance'];

export const ROLE_LABELS: Record<RoleId, string> = {
  sprinter: '冲刺手',
  climber: '爬坡手',
  timetrial: '计时赛车手',
  endurance: '耐力骑游'
};

/** 五维属性顺序（与 lib/catalog.ts ATTRIBUTE_KEYS 一致） */
export const ROLE_ATTRIBUTE_KEYS: readonly AttributeKey[] = [
  'aero',
  'lightweight',
  'stiffness',
  'handling',
  'comfort'
];

export type RoleWeights = Record<AttributeKey, number>;

/**
 * 公开权重表（每角色权重均为正整数，且总和恒为 10；手工复算即 Σ(属性×权重)/10）。
 * 键名 roleWeights 为规格约定的公开常量表；ROLE_WEIGHTS 为同引用别名。
 */
export const roleWeights: Record<RoleId, RoleWeights> = {
  sprinter: { aero: 3, lightweight: 1, stiffness: 3, handling: 2, comfort: 1 },
  climber: { aero: 1, lightweight: 4, stiffness: 3, handling: 1, comfort: 1 },
  timetrial: { aero: 4, lightweight: 1, stiffness: 3, handling: 1, comfort: 1 },
  endurance: { aero: 1, lightweight: 2, stiffness: 2, handling: 2, comfort: 3 }
};

export const ROLE_WEIGHTS: Record<RoleId, RoleWeights> = roleWeights;

/** 各角色推荐配置取向提示（选定角色后与推荐部件一起展示） */
export const ROLE_HINTS: Record<RoleId, string> = {
  sprinter: '平路冲刺取向：高权重看气动与刚性，兼顾操控；优先高刚性气动车架、高框轮组与刚性传动套件。',
  climber: '爬坡取向：高权重看轻量与刚性，气动与舒适让位；优先轻量爬坡车架、超轻轮组与轻量套件。',
  timetrial: '计时赛取向：气动权重最高，其次刚性；优先气动几何车架、高框气动轮组与刚性套件。',
  endurance: '耐力骑游取向：舒适权重最高，轻量/刚性/操控均衡；优先耐力几何车架、舒适轮组与均衡套件。'
};

export function isRoleId(value: unknown): value is RoleId {
  return typeof value === 'string' && (ROLE_IDS as readonly string[]).includes(value);
}

export function roleWeightSum(roleId: RoleId): number {
  return ROLE_ATTRIBUTE_KEYS.reduce((sum, key) => sum + roleWeights[roleId][key], 0);
}

/** 权重文案，例如「空气动力×3 · 轻量化×1 · …」（便于手工复算） */
export function describeRoleWeights(roleId: RoleId | string | null | undefined): string {
  if (!isRoleId(roleId)) return '';
  const weights = roleWeights[roleId];
  return ROLE_ATTRIBUTE_KEYS.map((key) => `${ATTRIBUTE_LABELS[key]}×${weights[key]}`).join(' · ');
}

/**
 * 角色契合度评分（0–100，保留 1 位小数）。
 * 未选角色、非法角色或属性不完整/非有限数时返回 null（UI 显示「—」）。
 */
export function scoreRoleFit(
  attributes: Attributes | null | undefined,
  roleId: RoleId | string | null | undefined
): number | null {
  if (!isRoleId(roleId) || !attributes || typeof attributes !== 'object') return null;
  const weights = roleWeights[roleId];
  let total = 0;
  let weightSum = 0;
  for (const key of ROLE_ATTRIBUTE_KEYS) {
    const value = attributes[key];
    const weight = weights[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    if (typeof weight !== 'number' || !Number.isFinite(weight) || weight <= 0) return null;
    total += value * weight;
    weightSum += weight;
  }
  if (weightSum <= 0) return null;
  const raw = total / weightSum;
  const clamped = Math.min(100, Math.max(0, raw));
  return Math.round(clamped * 10) / 10;
}

/** 评分展示文案：未选角色/无评分 →「—」；否则固定 1 位小数 */
export function formatRoleScore(score: number | null | undefined): string {
  if (typeof score !== 'number' || !Number.isFinite(score)) return '—';
  return score.toFixed(1);
}

// ── 按角色推荐：各维度最优部件高亮（纯函数，不改配置/不改 appStore） ──

export const ROLE_PART_KEYS = ['frame', 'frontWheel', 'rearWheel', 'groupset'] as const;
export type RolePartKey = (typeof ROLE_PART_KEYS)[number];

export const ROLE_PART_LABELS: Record<RolePartKey, string> = {
  frame: '车架',
  frontWheel: '前轮',
  rearWheel: '后轮',
  groupset: '套件'
};

export interface RolePartSnapshot {
  key: RolePartKey;
  id: string;
  name: string;
  attributes: Attributes;
}

/** 当前配置的四个部件快照（只读；目录里查不到的 id 退回各目录首项，行为与 store 缺省兜底一致） */
export function getRoleParts(state: BuildState): RolePartSnapshot[] {
  const frame = FRAMES.find((item) => item.id === state.frameId) ?? FRAMES[0];
  const frontWheel = WHEELSETS.find((item) => item.id === state.frontWheelId) ?? WHEELSETS[0];
  const rearWheel = WHEELSETS.find((item) => item.id === state.rearWheelId) ?? WHEELSETS[0];
  const groupset = GROUPSETS.find((item) => item.id === state.groupsetId) ?? GROUPSETS[0];
  return [
    { key: 'frame', id: frame.id, name: `${frame.brand} ${frame.name}`, attributes: frame.attributes },
    {
      key: 'frontWheel',
      id: frontWheel.id,
      name: `${frontWheel.brand} ${frontWheel.model}`,
      attributes: frontWheel.attributes
    },
    {
      key: 'rearWheel',
      id: rearWheel.id,
      name: `${rearWheel.brand} ${rearWheel.model}`,
      attributes: rearWheel.attributes
    },
    { key: 'groupset', id: groupset.id, name: groupset.name, attributes: groupset.attributes }
  ];
}

export interface RoleHighlight {
  /** 维度 key（aero/lightweight/stiffness/handling/comfort），对应 data-testid="role-highlight-<dim>" */
  key: AttributeKey;
  label: string;
  /** 该角色在该维度上的权重 */
  weight: number;
  /** 当前配置四部件中该维度属性最高者（并列取 车架 → 前轮 → 后轮 → 套件 顺序靠前者） */
  bestPart: RolePartKey;
  bestPartId: string;
  bestPartLabel: string;
  bestPartName: string;
  bestValue: number;
  /** 是否属于该角色最高权重维度（展示为「核心维度」高亮） */
  isPriority: boolean;
}

/**
 * 计算「各维度最优部件」高亮列表（纯函数，不修改 state）：
 * - 未选角色返回 []；
 * - 每个维度在当前配置四部件里取该维度属性值最高者；
 * - 按角色权重大 → 小排序（同权重按固定维度顺序），权重最高维度标记 isPriority。
 */
export function computeRoleHighlights(
  roleId: RoleId | string | null | undefined,
  state: BuildState
): RoleHighlight[] {
  if (!isRoleId(roleId)) return [];
  const weights = roleWeights[roleId];
  const parts = getRoleParts(state);
  const maxWeight = ROLE_ATTRIBUTE_KEYS.reduce((max, key) => Math.max(max, weights[key]), 0);
  const rows: RoleHighlight[] = ROLE_ATTRIBUTE_KEYS.map((key) => {
    let best = parts[0];
    let bestValue = best.attributes[key];
    for (const part of parts) {
      if (part.attributes[key] > bestValue) {
        best = part;
        bestValue = part.attributes[key];
      }
    }
    return {
      key,
      label: ATTRIBUTE_LABELS[key],
      weight: weights[key],
      bestPart: best.key,
      bestPartId: best.id,
      bestPartLabel: ROLE_PART_LABELS[best.key],
      bestPartName: best.name,
      bestValue,
      isPriority: weights[key] === maxWeight
    };
  });
  return rows.sort((a, b) => b.weight - a.weight);
}

export interface RoleRecommendedBuild {
  frame: FrameModel;
  wheelset: WheelSet;
  groupset: GroupSet;
  frameScore: number;
  wheelsetScore: number;
  groupsetScore: number;
}

/**
 * 按角色权重对各品类目录候选独立评分，取最高分部件（并列取目录顺序靠前者）。
 * 仅用于「推荐配置提示」文案；不改配置，也不依赖当前 state。
 */
export function recommendComponentsForRole(
  roleId: RoleId | string | null | undefined
): RoleRecommendedBuild | null {
  if (!isRoleId(roleId)) return null;
  const pick = <T extends { attributes: Attributes }>(items: readonly T[]): { item: T; score: number } => {
    let best = items[0];
    let bestScore = -Infinity;
    for (const item of items) {
      const score = scoreRoleFit(item.attributes, roleId);
      if (score === null) continue;
      if (score > bestScore) {
        best = item;
        bestScore = score;
      }
    }
    return { item: best, score: bestScore };
  };
  const frame = pick(FRAMES);
  const wheel = pick(WHEELSETS);
  const group = pick(GROUPSETS);
  return {
    frame: frame.item,
    wheelset: wheel.item,
    groupset: group.item,
    frameScore: frame.score,
    wheelsetScore: wheel.score,
    groupsetScore: group.score
  };
}

/** 推荐配置提示：未选角色给引导文案；已选角色给取向说明 + 各品类推荐部件（含角色权重下自评分） */
export function roleFitHint(roleId: RoleId | string | null | undefined): string {
  if (!isRoleId(roleId)) return '选择角色后查看契合度评分与推荐配置提示';
  const rec = recommendComponentsForRole(roleId);
  if (!rec) return ROLE_HINTS[roleId];
  return (
    `${ROLE_HINTS[roleId]} ` +
    `推荐配置：${rec.frame.brand} ${rec.frame.name}（${rec.frameScore.toFixed(1)}）· ` +
    `${rec.wheelset.brand} ${rec.wheelset.model}（${rec.wheelsetScore.toFixed(1)}）· ` +
    `${rec.groupset.name}（${rec.groupsetScore.toFixed(1)}）。`
  );
}

// ── SavedBuild 角色元数据（快照 + 绕行持久化） ──
// 背景：lib/store.ts（只读写域）的 saveBuild 只写 id/name/savedAt/state，且内存副本不含角色字段。
// 处理方式与 garageExtras 的重命名 overlay 相同：模块级 overlay + 回写 localStorage 副本的
// roleId/roleScore 字段；并包装 store.saveBuild/deleteBuild，避免后续保存把已写入的角色字段冲掉。
// 旧记录两条字段均缺失时读取/渲染照常工作（评分显示「—」）。

export interface SavedRoleMeta {
  roleId: RoleId;
  roleScore: number;
}

const roleMetaOverlay = new Map<string, SavedRoleMeta>();

export function getSavedRoleMetaOverlay(): ReadonlyMap<string, SavedRoleMeta> {
  return roleMetaOverlay;
}

/** 测试辅助：清空会话内角色元数据 overlay（不触碰存储） */
export function clearSavedRoleMetaOverlay(): void {
  roleMetaOverlay.clear();
}

function defaultStorage(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
  } catch {
    // 隐私模式/禁用存储
  }
  return null;
}

function resolveStorage(storage?: Storage | null): Storage | null {
  return storage === undefined ? defaultStorage() : storage;
}

/**
 * 给 SavedBuild 副本附加角色与评分（纯函数，不修改入参）。
 * 未选角色/非法角色原样返回；旧记录（无 roleId/roleScore）保持缺省。
 */
export function withRoleMeta(
  build: SavedBuild,
  roleId: RoleId | string | null | undefined,
  score: number | null | undefined
): SavedBuild {
  if (!isRoleId(roleId)) return build;
  const copy: SavedBuild = { ...build, roleId };
  if (typeof score === 'number' && Number.isFinite(score)) copy.roleScore = score;
  else delete copy.roleScore;
  return copy;
}

/** 车库条目角色展示文案：旧记录/未选角色 →「—」；已存角色 →「冲刺手 · 88.0」 */
export function savedRoleLabel(build: Pick<SavedBuild, 'roleId' | 'roleScore'> | null | undefined): string {
  if (!build || !isRoleId(build.roleId)) return '—';
  const scoreText =
    typeof build.roleScore === 'number' && Number.isFinite(build.roleScore)
      ? build.roleScore.toFixed(1)
      : '—';
  return `${ROLE_LABELS[build.roleId]} · ${scoreText}`;
}

/** 记录某条已保存方案的角色元数据并回写存储副本；返回是否已写入 localStorage */
export function recordRoleMetaForBuild(
  buildId: string,
  roleId: RoleId | string | null | undefined,
  score: number | null | undefined,
  storage?: Storage | null
): boolean {
  if (typeof buildId !== 'string' || !buildId) return false;
  if (!isRoleId(roleId)) return false;
  const roleScore = typeof score === 'number' && Number.isFinite(score) ? score : NaN;
  if (!Number.isFinite(roleScore)) return false;
  roleMetaOverlay.set(buildId, { roleId, roleScore });
  return syncRoleMetaOverlayToStorage(storage);
}

/** 把会话 overlay 中的角色元数据回写到 localStorage 车库副本（保留其余字段/顺序） */
export function syncRoleMetaOverlayToStorage(storage?: Storage | null): boolean {
  if (roleMetaOverlay.size === 0) return true;
  const target = resolveStorage(storage);
  if (!target) return false;
  const list = readGarage(target);
  if (list.length === 0) return false;
  let touched = false;
  const merged = list.map((build) => {
    const meta = roleMetaOverlay.get(build.id);
    if (!meta) return build;
    if (build.roleId === meta.roleId && build.roleScore === meta.roleScore) return build;
    touched = true;
    return { ...build, roleId: meta.roleId, roleScore: meta.roleScore };
  });
  if (!touched) return true;
  return writeGarage(merged, target);
}

/** 读取车库列表时合并会话 overlay（不修改入参数组） */
export function applyRoleMetaOverlay(builds: SavedBuild[]): SavedBuild[] {
  return builds.map((build) => {
    const meta = roleMetaOverlay.get(build.id);
    if (!meta) return build;
    if (build.roleId === meta.roleId && build.roleScore === meta.roleScore) return build;
    return { ...build, roleId: meta.roleId, roleScore: meta.roleScore };
  });
}

const roleEnhancedStores = new WeakSet<BikeStore>();

/**
 * 包装 appStore 实例的 saveBuild / deleteBuild（不动 lib/store.ts；幂等）：
 * - saveBuild：原实现 persist 后立刻把 overlay 里的角色元数据补写回存储副本；
 * - deleteBuild：同步清理该 id 的 overlay。
 */
export function installRoleFitEnhancements(store: BikeStore): void {
  if (!store || roleEnhancedStores.has(store)) return;
  roleEnhancedStores.add(store);
  try {
    const originalSave = store.saveBuild.bind(store);
    store.saveBuild = (name?: string): SavedBuild => {
      const saved = originalSave(name);
      syncRoleMetaOverlayToStorage();
      const meta = roleMetaOverlay.get(saved.id);
      return meta ? { ...saved, roleId: meta.roleId, roleScore: meta.roleScore } : saved;
    };
    const originalDelete = store.deleteBuild.bind(store);
    store.deleteBuild = (id: string): void => {
      originalDelete(id);
      roleMetaOverlay.delete(id);
      syncRoleMetaOverlayToStorage();
    };
  } catch {
    // 方法只读时退回仅 UI 层 overlay（本次会话有效）
  }
}

export function isRoleFitEnhanced(store: BikeStore): boolean {
  return roleEnhancedStores.has(store);
}
