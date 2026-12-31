<template>
  <view class="fit-body">
    <view class="fit-fields">
      <view class="fit-field">
        <text class="fit-label">身高（cm）<text class="fit-star">*</text></text>
        <input
          class="fit-input"
          :class="{ 'is-invalid': !!fieldError('height') }"
          data-testid="fitting-height"
          type="digit"
          :maxlength="5"
          v-model="heightText"
          placeholder="140–210，如 178"
          placeholder-class="fit-placeholder"
        />
        <text v-if="fieldError('height')" class="fit-error" data-testid="fitting-height-error">{{ fieldError('height') }}</text>
      </view>

      <view class="fit-field">
        <text class="fit-label">跨高 inseam（cm）<text class="fit-star">*</text></text>
        <input
          class="fit-input"
          :class="{ 'is-invalid': !!fieldError('inseam') }"
          data-testid="fitting-inseam"
          type="digit"
          :maxlength="5"
          v-model="inseamText"
          placeholder="60–100，如 84"
          placeholder-class="fit-placeholder"
        />
        <text v-if="fieldError('inseam')" class="fit-error" data-testid="fitting-inseam-error">{{ fieldError('inseam') }}</text>
      </view>

      <view class="fit-field">
        <text class="fit-label">躯干长（cm，可选）</text>
        <input
          class="fit-input"
          :class="{ 'is-invalid': !!fieldError('torso') }"
          data-testid="fitting-torso"
          type="digit"
          :maxlength="5"
          v-model="torsoText"
          placeholder="留空按身高 × 0.30 估算"
          placeholder-class="fit-placeholder"
        />
        <text v-if="fieldError('torso')" class="fit-error" data-testid="fitting-torso-error">{{ fieldError('torso') }}</text>
      </view>

      <view class="fit-field">
        <text class="fit-label">臂长（cm，可选）</text>
        <input
          class="fit-input"
          :class="{ 'is-invalid': !!fieldError('arm') }"
          data-testid="fitting-arm"
          type="digit"
          :maxlength="5"
          v-model="armText"
          placeholder="留空按身高 × 0.35 估算"
          placeholder-class="fit-placeholder"
        />
        <text v-if="fieldError('arm')" class="fit-error" data-testid="fitting-arm-error">{{ fieldError('arm') }}</text>
      </view>
    </view>

    <button class="fit-calc-btn" data-testid="fitting-calc" @click="computeFit">计算贴合</button>

    <view v-if="errors.length > 0" class="fit-errors" data-testid="fitting-errors" role="alert">
      <text v-for="err in errors" :key="err.field + err.message" class="fit-errors-text">✕ {{ err.message }}</text>
    </view>

    <template v-if="outcome && outcome.ok && outcome.targets">
      <view class="fit-result" data-testid="fitting-result">
        <view class="fit-targets">
          <text class="fit-target-line" data-testid="fitting-target-stack">
            目标 stack {{ outcome.targets.stack }}mm（区间 {{ outcome.targets.stackRange.min }}–{{ outcome.targets.stackRange.max }}）
          </text>
          <text class="fit-target-line" data-testid="fitting-target-reach">
            目标 reach {{ outcome.targets.reach }}mm（区间 {{ outcome.targets.reachRange.min }}–{{ outcome.targets.reachRange.max }}）
          </text>
          <text class="fit-target-line dim">
            姿态系数 {{ outcome.targets.postureFactor.toFixed(4) }} · 躯干 {{ outcome.targets.torso }}cm · 臂长 {{ outcome.targets.arm }}cm
          </text>
          <text class="fit-formula" data-testid="fitting-formula">
            公式：stack = 跨高×10×0.665×姿态系数；reach = 躯干×7.4 + (臂长−身高×0.35)×2
          </text>
        </view>

        <view v-if="outcome.notes.length > 0" class="fit-notes" data-testid="fitting-notes">
          <text v-for="note in outcome.notes" :key="note" class="fit-note-text">i {{ note }}</text>
        </view>

        <text class="fit-sub-title">推荐车架（{{ outcome.recommendations.length }}）</text>
        <view
          v-for="rec in outcome.recommendations"
          :key="rec.frameId"
          class="rec-card"
          :class="{ active: rec.frameId === props.currentFrameId }"
          data-testid="fitting-recommendation"
          :data-frame-id="rec.frameId"
          tabindex="0"
          role="button"
          :aria-pressed="rec.frameId === props.currentFrameId ? 'true' : 'false'"
          @click="applyFrame(rec)"
          @keydown.enter="applyFrame(rec)"
          @keydown.space.prevent="applyFrame(rec)"
        >
          <view class="rec-head">
            <text class="rec-rank">#{{ rec.rank }}</text>
            <text class="rec-name">{{ rec.frameName }}</text>
            <text class="rec-score">{{ rec.score.toFixed(1) }} 分</text>
          </view>
          <text class="rec-sub">
            {{ rec.framePosition }} · stack Δ {{ signed(rec.stackDelta) }}mm · reach Δ {{ signed(rec.reachDelta) }}mm
          </text>
          <view class="badge-row">
            <text class="fit-badge" :class="rec.badges.stack.tone" data-testid="fitting-badge">{{ rec.badges.stack.label }}</text>
            <text class="fit-badge" :class="rec.badges.reach.tone" data-testid="fitting-badge">{{ rec.badges.reach.label }}</text>
          </view>
          <text class="rec-apply">{{ rec.frameId === props.currentFrameId ? '当前车架' : '点击应用为当前车架 →' }}</text>
        </view>

        <text class="fit-sub-title">全部车架偏差（{{ outcome.results.length }} 款）</text>
        <view class="all-frames" data-testid="fitting-all-frames">
          <view
            v-for="item in outcome.results"
            :key="item.frameId"
            class="all-row"
            :class="{ active: item.frameId === props.currentFrameId }"
            data-testid="fitting-frame-row"
            :data-frame-id="item.frameId"
          >
            <view class="all-head">
              <text class="all-name">{{ item.frameName }}</text>
              <text class="all-score">#{{ item.rank }} · {{ item.score.toFixed(1) }} 分</text>
            </view>
            <text class="all-delta">stack Δ {{ signed(item.stackDelta) }}mm · reach Δ {{ signed(item.reachDelta) }}mm</text>
            <view class="badge-row">
              <text class="fit-badge" :class="item.badges.stack.tone">{{ item.badges.stack.label }}</text>
              <text class="fit-badge" :class="item.badges.reach.tone">{{ item.badges.reach.label }}</text>
            </view>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { FRAMES } from '../lib/catalog';
import { appStore } from '../lib/runtime';
import {
  applyFittingRecommendation,
  computeFitting,
  validateFittingInput
} from '../features/fitting';
import type { FittingField, FittingInput, FittingOutcome, FittingResult } from '../features/fitting';
import { showToast } from './toast';

const props = defineProps<{ currentFrameId?: string }>();

const heightText = ref('');
const inseamText = ref('');
const torsoText = ref('');
const armText = ref('');

/** 是否点过「计算贴合」：未点前不标红，点后按实时输入标红 */
const touched = ref(false);
const outcome = ref<FittingOutcome | null>(null);

function parseRequired(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

function parseOptional(text: string): number | undefined {
  const trimmed = text.trim();
  return trimmed === '' ? undefined : Number(trimmed);
}

const draftInput = computed<FittingInput>(() => ({
  height: parseRequired(heightText.value),
  inseam: parseRequired(inseamText.value),
  torso: parseOptional(torsoText.value),
  arm: parseOptional(armText.value)
}));

const errors = computed(() => (touched.value ? validateFittingInput(draftInput.value) : []));

function fieldError(field: FittingField): string {
  return errors.value.find((item) => item.field === field)?.message ?? '';
}

// 输入变化后清除旧结果，避免推荐与当前输入不一致；须重新点「计算贴合」
watch([heightText, inseamText, torsoText, armText], () => {
  outcome.value = null;
});

function computeFit(): void {
  touched.value = true;
  const next = computeFitting(draftInput.value);
  if (!next.ok) {
    outcome.value = null;
    showToast(next.errors[0]?.message ?? '输入无效，请检查身高与跨高', 'warning');
    return;
  }
  outcome.value = next;
}

function applyFrame(rec: FittingResult): void {
  applyFittingRecommendation(appStore, rec);
  const frame = FRAMES.find((item) => item.id === rec.frameId);
  const name = frame ? `${frame.brand} ${frame.name}` : rec.frameName;
  showToast(`已应用车架「${name}」，所有面板已同步`, 'success');
}

function signed(value: number): string {
  return value > 0 ? `+${value.toFixed(1)}` : value.toFixed(1);
}
</script>

<style scoped>
.fit-body {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.fit-fields {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.fit-field {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.fit-label {
  font-size: 22rpx;
  color: var(--lb-text-2);
}

.fit-star {
  color: var(--lb-brand);
}

.fit-input {
  height: 68rpx;
  line-height: 68rpx;
  padding: 0 18rpx;
  font-size: 26rpx;
  color: var(--lb-text);
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  font-variant-numeric: tabular-nums;
  transition: border-color 180ms var(--lb-ease-out), box-shadow 180ms var(--lb-ease-out);
}

.fit-input:focus {
  border-color: var(--lb-line-strong);
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.fit-input.is-invalid {
  border-color: var(--lb-danger);
  background: rgba(255, 98, 90, .08);
  box-shadow: var(--lb-e1);
}

.fit-placeholder {
  color: var(--lb-text-4);
  font-size: 22rpx;
}

.fit-error {
  font-size: 20rpx;
  color: var(--lb-danger);
}

.fit-calc-btn {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--lb-text);
  background: rgba(224, 52, 43, .18);
  border: 1rpx solid var(--lb-brand);
  border-radius: 16rpx;
  padding: 16rpx 0;
  line-height: 1.4;
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.fit-calc-btn:hover {
  background: rgba(224, 52, 43, .28);
  border-color: var(--lb-brand-hover);
}

.fit-calc-btn:active {
  transform: translateY(1px);
}

.fit-calc-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.fit-errors {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 14rpx 16rpx;
  background: rgba(255, 98, 90, .10);
  border: 1rpx solid rgba(255, 98, 90, .4);
  border-radius: 12rpx;
}

.fit-errors-text {
  font-size: 22rpx;
  color: var(--lb-danger);
}

.fit-result {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.fit-targets {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 16rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
}

.fit-target-line {
  font-size: 23rpx;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.fit-target-line.dim {
  color: var(--lb-text-2);
  font-size: 21rpx;
}

.fit-formula {
  font-size: 20rpx;
  color: var(--lb-text-3);
  line-height: 1.5;
}

.fit-notes {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  padding: 12rpx 16rpx;
  background: rgba(233, 180, 76, .10);
  border: 1rpx solid rgba(233, 180, 76, .32);
  border-radius: 12rpx;
}

.fit-note-text {
  font-size: 21rpx;
  color: var(--lb-warning);
}

.fit-sub-title {
  display: block;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--lb-text);
  margin-top: 8rpx;
}

.rec-card {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 16rpx 18rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.rec-card:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
  transform: translateY(-1px);
}

.rec-card:active {
  transform: translateY(1px);
}

.rec-card:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.rec-card.active {
  border-color: var(--lb-brand);
  background: rgba(224, 52, 43, .14);
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
}

.rec-head {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
}

.rec-rank {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--lb-warning);
  font-variant-numeric: tabular-nums;
}

.rec-name {
  flex: 1;
  font-size: 26rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.rec-score {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.rec-sub {
  font-size: 21rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.rec-apply {
  font-size: 21rpx;
  color: var(--lb-warning);
}

.badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.fit-badge {
  font-size: 20rpx;
  line-height: 1.4;
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  border: 1rpx solid var(--lb-line);
  color: var(--lb-text-2);
  background: var(--lb-surface-3);
  font-variant-numeric: tabular-nums;
}

.fit-badge.ok {
  color: var(--lb-success);
  border-color: rgba(72, 207, 123, .4);
  background: rgba(72, 207, 123, .08);
}

.fit-badge.warn {
  color: var(--lb-warning);
  border-color: rgba(233, 180, 76, .4);
  background: rgba(233, 180, 76, .08);
}

.fit-badge.danger {
  color: var(--lb-danger);
  border-color: rgba(255, 98, 90, .4);
  background: rgba(255, 98, 90, .08);
}

.all-frames {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.all-row {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 14rpx 16rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
}

.all-row.active {
  border-color: var(--lb-brand);
  background: rgba(224, 52, 43, .12);
}

.all-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12rpx;
}

.all-name {
  font-size: 23rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.all-score {
  font-size: 21rpx;
  color: var(--lb-warning);
  font-variant-numeric: tabular-nums;
}

.all-delta {
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}
</style>
