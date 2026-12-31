<template>
  <view class="page" data-testid="page-workshop">
    <view class="stage">
      <view id="bike-stage" class="stage-inner" data-testid="bike-stage" />
    </view>

    <scroll-view scroll-y class="panel">
      <view class="summary-card">
        <view class="summary-row">
          <view class="summary-cell">
            <text class="summary-label">整车重量</text>
            <text class="summary-value">{{ summary.weight.toFixed(2) }} kg</text>
          </view>
          <view class="summary-cell">
            <text class="summary-label">参考总价</text>
            <text class="summary-value">¥ {{ summary.price.toLocaleString('zh-CN') }}</text>
          </view>
        </view>
        <view class="attr-list">
          <view class="attr-row" v-for="key in ATTRIBUTE_KEYS" :key="key">
            <text class="attr-name">{{ ATTRIBUTE_LABELS[key] }}</text>
            <view class="attr-bar">
              <view class="attr-bar-fill" :style="{ width: summary.attributes[key] + '%' }" />
            </view>
            <text class="attr-delta">{{ formatDelta(summary.compareAttributes[key]) }}</text>
          </view>
        </view>
      </view>

      <view class="section">
        <text class="section-title">车架</text>
        <view class="option-grid">
          <view
            v-for="frame in FRAMES"
            :key="frame.id"
            class="option"
            :class="{ active: state.frameId === frame.id }"
            data-testid="frame-option"
            :data-frame-id="frame.id"
            @click="appStore.setFrame(frame.id)"
          >
            <text class="option-name">{{ frame.brand }} {{ frame.name }}</text>
            <text class="option-sub">{{ frame.position }} · {{ frame.weight.toFixed(3) }} kg</text>
            <text class="option-price">¥ {{ frame.price.toLocaleString('zh-CN') }}</text>
          </view>
        </view>
      </view>

      <view class="section">
        <text class="section-title">轮组（前 / 后独立选择）</text>
        <view class="axle-block" v-for="axle in ['front', 'rear'] as const" :key="axle">
          <text class="axle-label">{{ AXLE_LABELS[axle] }}</text>
          <view class="option-grid">
            <view
              v-for="wheel in WHEELSETS"
              :key="wheel.id"
              class="option"
              :class="{ active: axle === 'front' ? state.frontWheelId === wheel.id : state.rearWheelId === wheel.id }"
              :data-testid="`wheel-option-${axle}`"
              @click="appStore.setWheel(axle, wheel.id)"
            >
              <text class="option-name">{{ wheel.brand }} {{ wheel.model }}</text>
              <text class="option-sub">{{ wheel.feature }} · 侧风 {{ wheel.crosswind }}</text>
              <text class="option-price">¥ {{ wheel.price.toLocaleString('zh-CN') }}</text>
            </view>
          </view>
        </view>
      </view>

      <view class="section">
        <text class="section-title">套件</text>
        <view class="option-grid">
          <view
            v-for="group in GROUPSETS"
            :key="group.id"
            class="option"
            :class="{ active: state.groupsetId === group.id }"
            data-testid="groupset-option"
            @click="appStore.setGroupSet(group.id)"
          >
            <text class="option-name">{{ group.name }}</text>
            <text class="option-sub">{{ group.crank }} / {{ group.cassette }} · {{ group.style }}</text>
            <text class="option-price">¥ {{ group.price.toLocaleString('zh-CN') }}</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue';
import { onReady } from '@dcloudio/uni-app';
import { appStore, createBikeScene } from '../../lib/runtime';
import {
  ATTRIBUTE_KEYS,
  ATTRIBUTE_LABELS,
  AXLE_LABELS,
  FRAMES,
  GROUPSETS,
  WHEELSETS
} from '../../lib/catalog';
import type { BikeController, BuildState, BuildSummary } from '../../lib/types';

const state = ref<BuildState>(appStore.getState());
const summary = ref<BuildSummary>(appStore.getSummary());

let bike: BikeController | null = null;
let unsubscribe: (() => void) | null = null;

onReady(() => {
  const host = document.getElementById('bike-stage');
  if (!host) return;
  bike = createBikeScene();
  bike.mount(host);
  bike.update(state.value);
  unsubscribe = appStore.subscribe((next) => {
    state.value = next;
    summary.value = appStore.getSummary();
    bike?.update(next);
  });
});

onUnmounted(() => {
  unsubscribe?.();
  unsubscribe = null;
  bike?.dispose();
  bike = null;
});

function formatDelta(value: number): string {
  const rounded = Number(value.toFixed(1));
  return rounded > 0 ? `+${rounded}` : `${rounded}`;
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
  height: 46vh;
  min-height: 300px;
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

.summary-card {
  background: #141419;
  border: 1rpx solid #26262e;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
}

.summary-row {
  display: flex;
  gap: 24rpx;
  margin-bottom: 20rpx;
}

.summary-cell {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.summary-label {
  font-size: 22rpx;
  color: #8a8f98;
}

.summary-value {
  font-size: 34rpx;
  font-weight: 700;
  color: #e9e7e2;
}

.attr-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.attr-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.attr-name {
  width: 120rpx;
  font-size: 22rpx;
  color: #a7adb8;
}

.attr-bar {
  flex: 1;
  height: 12rpx;
  background: #26262e;
  border-radius: 6rpx;
  overflow: hidden;
}

.attr-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #c8102e, #c8a96a);
  border-radius: 6rpx;
}

.attr-delta {
  width: 64rpx;
  text-align: right;
  font-size: 20rpx;
  color: #8a8f98;
}

.section {
  margin-bottom: 32rpx;
}

.section-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: #e9e7e2;
  margin-bottom: 16rpx;
}

.axle-block {
  margin-bottom: 20rpx;
}

.axle-label {
  display: block;
  font-size: 22rpx;
  color: #c8a96a;
  margin-bottom: 10rpx;
}

.option-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.option {
  width: 340rpx;
  background: #141419;
  border: 1rpx solid #26262e;
  border-radius: 14rpx;
  padding: 18rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.option.active {
  border-color: #c8102e;
  background: #1d1116;
}

.option-name {
  font-size: 26rpx;
  font-weight: 600;
  color: #e9e7e2;
}

.option-sub {
  font-size: 20rpx;
  color: #8a8f98;
}

.option-price {
  font-size: 22rpx;
  color: #c8a96a;
}
</style>
