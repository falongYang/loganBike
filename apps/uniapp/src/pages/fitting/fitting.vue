<template>
  <view class="page" data-testid="page-fitting">
    <view class="hero">
      <text class="hero-title">赛道内改装</text>
      <text class="hero-sub">占位页 · 业务逻辑接入中</text>
    </view>
    <view class="card">
      <text class="card-title">规划能力</text>
      <view class="card-item"><text>· 基于当前装配的赛道场景切换（接入 bikeScene.setRideMode）</text></view>
      <view class="card-item"><text>· 改装参数实时反馈（骑行空气动力 / 刚性增益）</text></view>
      <view class="card-item"><text>· 圈速对比与遥测面板（复用 RideTelemetry 口径）</text></view>
    </view>
    <view class="card">
      <text class="card-title">当前装配</text>
      <view class="card-item"><text>车架：{{ summary.frame.brand }} {{ summary.frame.name }}</text></view>
      <view class="card-item"><text>套件：{{ summary.groupset.name }}</text></view>
      <view class="card-item"><text>整车重量：{{ summary.weight.toFixed(2) }} kg</text></view>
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
