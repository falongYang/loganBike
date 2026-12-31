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
            @click="applyPrimary(color)"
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
            data-testid="paint-preset"
            @click="applyPreset(preset)"
          >
            <text>{{ preset.name }}</text>
          </view>
          <view class="preset-chip reset" data-testid="paint-reset" @click="appStore.resetPaint()">
            <text>恢复默认</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { onReady } from '@dcloudio/uni-app';
import { appStore, createBikeScene } from '../../lib/runtime';
import { PAINT_COLORS, PAINT_PRESETS } from '../../lib/catalog';
import type { BikeController, BuildState, PaintConfig } from '../../lib/types';
import type { PaintPreset } from '../../lib/catalog';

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
}
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.stage {
  flex: none;
  height: 42vh;
  min-height: 280px;
  background: radial-gradient(ellipse at center, #171221 0%, #060608 100%);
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
  color: #e9e7e2;
  margin-bottom: 8rpx;
}

.section-sub {
  display: block;
  font-size: 22rpx;
  color: #8a8f98;
  margin-bottom: 16rpx;
}

.swatch-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.swatch {
  width: 150rpx;
  height: 110rpx;
  border-radius: 12rpx;
  border: 2rpx solid #26262e;
  display: flex;
  align-items: flex-end;
  padding: 8rpx;
}

.swatch.active {
  border-color: #e9e7e2;
}

.swatch-name {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.92);
  text-shadow: 0 1rpx 2rpx rgba(0, 0, 0, 0.6);
}

.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.preset-chip {
  padding: 12rpx 24rpx;
  border-radius: 999rpx;
  background: #141419;
  border: 1rpx solid #26262e;
  color: #e9e7e2;
  font-size: 24rpx;
}

.preset-chip.active,
.preset-chip.reset {
  border-color: #c8102e;
}
</style>
