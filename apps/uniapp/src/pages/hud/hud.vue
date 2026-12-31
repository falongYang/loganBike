<template>
  <view class="page" data-testid="page-hud">
    <view class="hero">
      <text class="hero-title">骑行 HUD</text>
      <text class="hero-sub">占位页 · 骑行遥测界面接入中</text>
    </view>
    <view class="card">
      <text class="card-title">规划能力</text>
      <view class="card-item"><text>· 骑行遥测实时显示（speed / cadence / power / hr，RideTelemetry 口径）</text></view>
      <view class="card-item"><text>· 天气与镜头切换（setRideWeather / setRideCamera）</text></view>
      <view class="card-item"><text>· 录制与分享（MediaRecorder + #b= 分享链接）</text></view>
    </view>
    <view class="card">
      <text class="card-title">数据预览（只读汇总）</text>
      <view class="card-item"><text>当前整车：{{ summary.frame.brand }} {{ summary.frame.name }}</text></view>
      <view class="card-item"><text>五维属性以装车工坊汇总为准</text></view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { appStore } from '../../lib/runtime';
import type { BuildSummary } from '../../lib/types';

const summary = ref<BuildSummary>(appStore.getSummary());
const unsubscribe = appStore.subscribe(() => {
  summary.value = appStore.getSummary();
});

computed(() => summary.value);

onUnmounted(() => {
  unsubscribe();
});
</script>

<style scoped>
.page {
  padding: 32rpx;
}

.hero {
  margin-bottom: 32rpx;
}

.hero-title {
  display: block;
  font-size: 44rpx;
  font-weight: 800;
  color: #e9e7e2;
}

.hero-sub {
  display: block;
  font-size: 24rpx;
  color: #c8a96a;
  margin-top: 8rpx;
}

.card {
  background: #141419;
  border: 1rpx solid #26262e;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
}

.card-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: #e9e7e2;
  margin-bottom: 14rpx;
}

.card-item {
  margin-bottom: 8rpx;
}

.card-item text {
  font-size: 24rpx;
  color: #a7adb8;
}
</style>
