<template>
  <view class="page" data-testid="page-paint">
    <view class="stage">
      <view id="paint-stage" class="stage-inner" data-testid="paint-stage" />
    </view>

    <scroll-view scroll-y class="panel">
      <view class="section">
        <text class="section-title">主色（作用于 3D 车身主色区）</text>
        <text class="section-sub">当前主色：{{ activePrimaryName || state.paint.primary }}</text>
        <view class="swatch-grid">
          <view
            v-for="color in PAINT_COLORS"
            :key="color.id"
            class="swatch"
            :class="{ active: state.paint.primary.toLowerCase() === color.hex.toLowerCase() }"
            data-testid="paint-swatch"
            :data-color-id="color.id"
            :style="{ backgroundColor: color.hex }"
            tabindex="0"
            role="button"
            :aria-label="`主色 ${color.name}`"
            :aria-pressed="state.paint.primary.toLowerCase() === color.hex.toLowerCase() ? 'true' : 'false'"
            @click="applyPrimary(color)"
            @keydown.enter="applyPrimary(color)"
            @keydown.space.prevent="applyPrimary(color)"
          >
            <text class="swatch-name">{{ color.name }}</text>
          </view>
        </view>
      </view>

      <view class="section">
        <text class="section-title">涂装预设</text>
        <view class="preset-row">
          <view
            v-for="preset in PAINT_PRESETS"
            :key="preset.id"
            class="preset-chip"
            :class="{ active: presetActive(preset) }"
            data-testid="paint-preset"
            tabindex="0"
            role="button"
            :aria-pressed="presetActive(preset) ? 'true' : 'false'"
            @click="applyPreset(preset)"
            @keydown.enter="applyPreset(preset)"
            @keydown.space.prevent="applyPreset(preset)"
          >
            <text>{{ preset.name }}</text>
          </view>
          <view
            class="preset-chip reset"
            data-testid="paint-reset"
            tabindex="0"
            role="button"
            @click="resetPaint"
            @keydown.enter="resetPaint"
            @keydown.space.prevent="resetPaint"
          >
            <text>恢复默认</text>
          </view>
        </view>
      </view>

      <view class="section">
        <text class="section-title">漆面微调</text>
        <text class="section-sub">拖动滑块实时作用于 3D 车漆</text>
        <view class="slider-row">
          <text class="slider-label">渐变强度</text>
          <text class="slider-value">{{ state.paint.gradient }}</text>
        </view>
        <LbSlider
          :model-value="state.paint.gradient"
          :min="0"
          :max="100"
          :step="1"
          label="渐变强度"
          @update:model-value="setGradient"
        />
        <view class="slider-row">
          <text class="slider-label">分色角度</text>
          <text class="slider-value">{{ state.paint.angle1 }}°</text>
        </view>
        <LbSlider
          :model-value="state.paint.angle1"
          :min="-80"
          :max="80"
          :step="1"
          label="分色角度"
          @update:model-value="setAngle"
        />
      </view>
    </scroll-view>
    <LbToast />
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { onReady } from '@dcloudio/uni-app';
import { appStore, createBikeScene } from '../../lib/runtime';
import { PAINT_COLORS, PAINT_PRESETS } from '../../lib/catalog';
import type { BikeController, BuildState, PaintConfig } from '../../lib/types';
import type { PaintPreset } from '../../lib/catalog';
import LbSlider from '../../components/LbSlider.vue';
import LbToast from '../../components/LbToast.vue';
import { showToast } from '../../components/toast';

const state = ref<BuildState>(appStore.getState());
const activePrimaryName = computed<string>(
  () => PAINT_COLORS.find((color) => color.hex.toLowerCase() === state.value.paint.primary.toLowerCase())?.name ?? ''
);

let bike: BikeController | null = null;
let unsubscribe: (() => void) | null = null;

onReady(() => {
  const host = document.getElementById('paint-stage');
  if (!host) return;
  bike = createBikeScene();
  bike.mount(host);
  bike.update(state.value);
  unsubscribe = appStore.subscribe((next) => {
    state.value = next;
    bike?.update(next);
  });
});

onUnmounted(() => {
  unsubscribe?.();
  unsubscribe = null;
  bike?.dispose();
  bike = null;
});

function applyPrimary(color: { id: string; name: string; hex: string }): void {
  appStore.setPaint({ activeZone: 'primary', primary: color.hex });
}

function applyPreset(preset: PaintPreset): void {
  appStore.setPaint({ ...preset.paint } as Partial<PaintConfig>);
  showToast(`已应用预设「${preset.name}」`, 'success');
}

function resetPaint(): void {
  appStore.resetPaint();
  showToast('已恢复默认涂装', 'info');
}

function presetActive(preset: PaintPreset): boolean {
  const p = preset.paint;
  const c = state.value.paint;
  return p.primary === c.primary
    && p.secondary === c.secondary
    && p.accent === c.accent
    && p.logo === c.logo
    && p.material === c.material
    && p.finish === c.finish
    && p.splitMode === c.splitMode
    && p.gradient === c.gradient
    && p.angle1 === c.angle1;
}

function setGradient(value: number): void {
  if (!Number.isFinite(value)) return;
  appStore.setPaint({ gradient: Math.round(Math.min(100, Math.max(0, value))) });
}

function setAngle(value: number): void {
  if (!Number.isFinite(value)) return;
  appStore.setPaint({ angle1: Math.round(Math.min(80, Math.max(-80, value))) });
}
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--lb-bg);
}

.stage {
  flex: none;
  height: 42vh;
  min-height: 280px;
  background: radial-gradient(ellipse at center, #171221 0%, var(--lb-surface-0) 100%);
}

.stage-inner {
  width: 100%;
  height: 100%;
}

.panel {
  flex: 1;
  padding: 24rpx;
}

.section {
  margin-bottom: 32rpx;
}

.section-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: var(--lb-text);
  margin-bottom: 8rpx;
}

.section-sub {
  display: block;
  font-size: 22rpx;
  color: var(--lb-text-2);
  margin-bottom: 16rpx;
}

.swatch-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.swatch {
  width: 150rpx;
  min-height: 110rpx;
  border-radius: 12rpx;
  border: 2rpx solid var(--lb-line);
  display: flex;
  align-items: flex-end;
  padding: 8rpx;
  box-sizing: border-box;
  transition:
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.swatch:hover {
  border-color: var(--lb-line-strong);
  transform: translateY(-1px);
}

.swatch:active {
  transform: translateY(1px);
}

.swatch:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.swatch.active {
  border-color: var(--lb-brand);
  box-shadow: var(--lb-e1), inset 0 0 0 2rpx var(--lb-brand);
}

/* 色卡名：不透明深底承载，深底上 --lb-text 对比度约 16:1，浅色色卡（#F2F0E9 等）同样可读 */
.swatch-name {
  font-size: 20rpx;
  line-height: 1.3;
  color: var(--lb-text);
  background: #0a0a0d;
  padding: 2rpx 8rpx;
  border-radius: 4px;
}

.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.preset-chip {
  padding: 12rpx 24rpx;
  border-radius: 999rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  color: var(--lb-text);
  font-size: 24rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.preset-chip:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
  transform: translateY(-1px);
}

.preset-chip:active {
  transform: translateY(1px);
}

.preset-chip:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.preset-chip.active,
.preset-chip.reset {
  border-color: var(--lb-brand);
}

.preset-chip.active {
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
}

.slider-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 12rpx 0 4rpx;
}

.slider-row:first-of-type {
  margin-top: 0;
}

.slider-label {
  font-size: 24rpx;
  color: var(--lb-text-2);
}

.slider-value {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}
</style>
