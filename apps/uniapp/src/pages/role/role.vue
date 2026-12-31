<template>
  <view class="page" data-testid="page-role">
    <view class="hero">
      <text class="hero-title">角色系统</text>
      <text class="hero-sub">开发中 · 人物形象系统后续接入</text>
    </view>

    <view class="card">
      <text class="card-title">角色系统开发中</text>
      <view class="card-item">
        <text>本页为角色系统的功能占位：骑手形象、装备与成长档案尚未实装，当前不提供捏脸等人物自定义能力。</text>
      </view>
      <view class="card-item">
        <text>页面保持路由可达，后续接入时将在本页替换为完整的人物形象系统界面。</text>
      </view>
    </view>

    <view class="card">
      <text class="card-title">规格要点</text>
      <view class="spec-item" v-for="item in SPEC_POINTS" :key="item.id">
        <text class="spec-id">{{ item.id }}</text>
        <text class="spec-text">{{ item.text }}</text>
      </view>
    </view>

    <view class="card">
      <text class="card-title">与现有系统的关系</text>
      <view class="card-item"><text>· 骑手形象选择与自定义（人物形象系统）</text></view>
      <view class="card-item"><text>· 角色装备与涂装联动（与 BuildState 共享口径）</text></view>
      <view class="card-item"><text>· 成长档案与骑行履历（复用本地车库持久化口径）</text></view>
    </view>
  </view>
</template>

<script setup lang="ts">
const SPEC_POINTS = [
  { id: '角色形象', text: '骑手形象选择与自定义（捏脸系统规划中，暂不实现）' },
  { id: '装备联动', text: '角色装备与整车涂装/部件共享 BuildState 口径' },
  { id: '成长档案', text: '骑行履历与成长数据沿用本地持久化能力' }
];
</script>

<style scoped>
.page {
  padding: 32rpx;
  background: var(--lb-bg);
}

.hero {
  margin-bottom: 32rpx;
}

.hero-title {
  display: block;
  font-size: 44rpx;
  font-weight: 800;
  color: var(--lb-text);
}

.hero-sub {
  display: block;
  font-size: 24rpx;
  color: var(--lb-warning);
  margin-top: 8rpx;
}

.card {
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
  box-shadow: var(--lb-e1);
}

.card-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: var(--lb-text);
  margin-bottom: 14rpx;
}

.card-item {
  margin-bottom: 8rpx;
}

.card-item text {
  font-size: 24rpx;
  color: var(--lb-text-2);
  line-height: 1.6;
}

.spec-item {
  display: flex;
  align-items: baseline;
  gap: 16rpx;
  margin-bottom: 12rpx;
}

.spec-id {
  flex: none;
  font-size: 22rpx;
  color: var(--lb-warning);
  background: rgba(233, 180, 76, .12);
  border: 1rpx solid rgba(233, 180, 76, .32);
  border-radius: 8rpx;
  padding: 4rpx 14rpx;
}

.spec-text {
  font-size: 24rpx;
  color: var(--lb-text-2);
  line-height: 1.6;
}
</style>
