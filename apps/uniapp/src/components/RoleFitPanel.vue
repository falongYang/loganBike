<template>
  <view class="role-fit-panel" data-testid="role-fit-panel">
    <view class="role-fit-head">
      <text class="role-fit-title">角色契合度</text>
      <text class="role-fit-subtitle">按角色权重评估当前配置（0–100）</text>
    </view>

    <view class="role-chip-row" role="group" aria-label="选择骑行角色">
      <view
        v-for="id in ROLE_IDS"
        :key="id"
        class="role-chip"
        :class="{ active: roleId === id }"
        :data-testid="`role-chip-${id}`"
        :data-role-id="id"
        role="button"
        tabindex="0"
        :aria-pressed="roleId === id ? 'true' : 'false'"
        :aria-label="`选择角色 ${ROLE_LABELS[id]}`"
        @click="pickRole(id)"
        @keydown.enter.prevent="pickRole(id)"
        @keydown.space.prevent="pickRole(id)"
      >
        <text class="role-chip-text">{{ ROLE_LABELS[id] }}</text>
      </view>
    </view>

    <view class="role-score-row" aria-live="polite">
      <view class="role-score-main">
        <text class="role-score-label">角色契合度评分</text>
        <text class="role-score-scale">0–100</text>
      </view>
      <view class="role-score-side">
        <text
          class="role-score-value"
          data-testid="role-fit-score"
          :data-role-score="score === null ? '' : String(score)"
        >{{ scoreText }}</text>
        <text class="role-score-role">{{ selectedLabel }}</text>
      </view>
    </view>

    <view v-if="roleId" class="role-weights" data-testid="role-weights">
      <text class="role-weights-text">权重（合计 {{ weightSum }}）：{{ weightText }}</text>
    </view>

    <text class="role-fit-hint" data-testid="role-fit-hint">{{ hintText }}</text>

    <view class="role-recommend-row">
      <button
        class="role-recommend-btn"
        :class="{ open: recommendOpen }"
        data-testid="role-recommend-btn"
        :aria-expanded="recommendOpen ? 'true' : 'false'"
        @click="toggleRecommend"
      >按角色推荐</button>
      <text class="role-recommend-note">高亮仅作提示，不修改当前配置</text>
    </view>

    <view
      v-if="recommendOpen"
      class="role-highlights"
      data-testid="role-highlights"
      role="region"
      aria-label="各维度最优部件高亮"
    >
      <text class="role-highlights-title">
        {{ roleId ? '当前配置各维度最优部件（按角色权重排序，仅高亮）' : '请先选择角色后查看推荐高亮' }}
      </text>
      <view
        v-for="item in highlights"
        :key="item.key"
        class="role-highlight-row"
        :class="{ priority: item.isPriority }"
        :data-testid="`role-highlight-${item.key}`"
        :data-dim="item.key"
        :data-best-part="item.bestPart"
      >
        <view class="role-highlight-main">
          <text class="role-highlight-dim">{{ item.label }}</text>
          <text class="role-highlight-weight">×{{ item.weight }}</text>
          <text v-if="item.isPriority" class="role-highlight-badge">核心维度</text>
        </view>
        <text class="role-highlight-part">{{ item.bestPartLabel }} · {{ item.bestPartName }}</text>
        <text class="role-highlight-value">{{ item.bestValue }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { Attributes, BuildState } from '../lib/types';
import {
  ROLE_IDS,
  ROLE_LABELS,
  computeRoleHighlights,
  describeRoleWeights,
  formatRoleScore,
  isRoleId,
  roleFitHint,
  roleWeightSum,
  scoreRoleFit
} from '../features/roleFit';
import type { RoleId } from '../features/roleFit';

const props = defineProps<{
  roleId: RoleId | null;
  attributes: Attributes;
  buildState: BuildState;
}>();

const emit = defineEmits<{
  (event: 'select-role', roleId: RoleId | null): void;
}>();

/** 仅面板内的视觉高亮开关；不写入 appStore、不触发保存 */
const recommendOpen = ref(false);

const score = computed(() => scoreRoleFit(props.attributes, props.roleId));
const scoreText = computed(() => formatRoleScore(score.value));
const selectedLabel = computed(() => (isRoleId(props.roleId) ? ROLE_LABELS[props.roleId] : '未选角色'));
const weightText = computed(() => describeRoleWeights(props.roleId));
const weightSum = computed(() => (isRoleId(props.roleId) ? roleWeightSum(props.roleId) : 0));
const hintText = computed(() => roleFitHint(props.roleId));
const highlights = computed(() => computeRoleHighlights(props.roleId, props.buildState));

function pickRole(id: RoleId): void {
  // 再次点击已选角色 = 取消选择（评分回到「—」）
  emit('select-role', props.roleId === id ? null : id);
}

function toggleRecommend(): void {
  recommendOpen.value = !recommendOpen.value;
}

watch(
  () => props.roleId,
  () => {
    // 换角色/取消角色时收起高亮，避免残留上一个角色的推荐语境
    recommendOpen.value = false;
  }
);
</script>

<style scoped>
.role-fit-panel {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-bottom: 24rpx;
  padding: 24rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  box-shadow: var(--lb-e1);
}

.role-fit-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12rpx;
}

.role-fit-title {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.role-fit-subtitle {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.role-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.role-chip {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12rpx 24rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 999rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.role-chip:hover {
  border-color: var(--lb-line-strong);
}

.role-chip:active {
  transform: translateY(1px);
}

.role-chip:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.role-chip.active {
  background: var(--lb-selected-bg);
  border-color: var(--lb-brand);
  box-shadow: var(--lb-e1);
}

.role-chip-text {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.role-chip.active .role-chip-text {
  color: var(--lb-selected-text);
}

.role-score-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
  padding: 16rpx 20rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
}

.role-score-main {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.role-score-label {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.role-score-scale {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.role-score-side {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}

.role-score-value {
  font-size: 48rpx;
  font-weight: 700;
  line-height: 1.2;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.role-score-role {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.role-weights {
  padding: 10rpx 16rpx;
  background: var(--lb-surface-1);
  border: 1rpx solid var(--lb-line);
  border-radius: 8rpx;
}

.role-weights-text {
  font-size: 20rpx;
  line-height: 1.5;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.role-fit-hint {
  font-size: 22rpx;
  line-height: 1.55;
  color: var(--lb-text-2);
}

.role-recommend-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex-wrap: wrap;
}

.role-recommend-btn {
  margin: 0;
  padding: 12rpx 24rpx;
  font-size: 24rpx;
  line-height: 1.4;
  font-weight: 600;
  color: var(--lb-text);
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.role-recommend-btn::after {
  border: none;
}

.role-recommend-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.role-recommend-btn:active {
  transform: translateY(1px);
}

.role-recommend-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.role-recommend-btn.open {
  background: var(--lb-selected-bg);
  border-color: var(--lb-brand);
  color: var(--lb-selected-text);
  box-shadow: var(--lb-e1);
}

.role-recommend-note {
  font-size: 20rpx;
  color: var(--lb-text-3);
}

.role-highlights {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding-top: 4rpx;
}

.role-highlights-title {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.role-highlight-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 12rpx 16rpx;
  background: var(--lb-surface-1);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out);
}

.role-highlight-row.priority {
  background: var(--lb-selected-bg);
  border-color: var(--lb-brand);
  box-shadow: var(--lb-e1);
}

.role-highlight-main {
  display: flex;
  align-items: center;
  gap: 8rpx;
  min-width: 190rpx;
}

.role-highlight-dim {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.role-highlight-row.priority .role-highlight-dim {
  color: var(--lb-selected-text);
}

.role-highlight-weight {
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.role-highlight-row.priority .role-highlight-weight {
  color: var(--lb-selected-text);
}

.role-highlight-badge {
  padding: 2rpx 10rpx;
  font-size: 20rpx;
  line-height: 1.4;
  color: var(--lb-brand);
  background: var(--lb-surface-0);
  border: 1rpx solid var(--lb-brand);
  border-radius: 999rpx;
}

.role-highlight-part {
  flex: 1;
  font-size: 22rpx;
  color: var(--lb-text);
}

.role-highlight-row.priority .role-highlight-part {
  color: var(--lb-selected-text);
}

.role-highlight-value {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.role-highlight-row.priority .role-highlight-value {
  color: var(--lb-selected-text);
}
</style>
