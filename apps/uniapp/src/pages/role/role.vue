<template>
  <view class="page" data-testid="page-role">
    <view class="hero">
      <text class="hero-title">角色</text>
      <text class="hero-sub">占位页 · 人物形象系统后续接入</text>
    </view>
    <view class="card">
      <text class="card-title">规划能力</text>
      <view class="card-item"><text>· 骑手形象选择与自定义（人物形象系统）</text></view>
      <view class="card-item"><text>· 角色装备与涂装联动（与 BuildState 共享口径）</text></view>
      <view class="card-item"><text>· 成长档案与骑行履历</text></view>
    </view>
    <view class="card">
      <text class="card-title">接入说明</text>
      <view class="card-item"><text>本页为路由可达的功能占位，不承载业务逻辑；人物形象系统接入后替换本页内容。</text></view>
    </view>
  </view>
</template>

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
