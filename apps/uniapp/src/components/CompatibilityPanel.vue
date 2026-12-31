<template>
  <view v-if="issues.length > 0" class="compat-panel" data-testid="compat-panel">
    <view class="compat-head">
      <text class="compat-title">组装兼容性检查</text>
      <text class="compat-count">{{ issues.length }} 项</text>
    </view>
    <view
      v-for="issue in issues"
      :key="issue.code + issue.message"
      class="compat-issue"
      :class="issue.level"
      data-testid="compat-issue"
      :data-level="issue.level"
      :data-code="issue.code"
      role="alert"
    >
      <text class="compat-tag">{{ issue.level === 'error' ? '错误' : '警示' }}</text>
      <text class="compat-text">{{ issue.message }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { CompatibilityIssue } from '../features/compatibility';

defineProps<{ issues: CompatibilityIssue[] }>();
</script>

<style scoped>
.compat-panel {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  margin-bottom: 24rpx;
  padding: 20rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  box-shadow: var(--lb-e1);
}

.compat-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12rpx;
}

.compat-title {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.compat-count {
  font-size: 21rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.compat-issue {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  padding: 12rpx 14rpx;
  border-radius: 12rpx;
  border: 1rpx solid var(--lb-line);
  border-left-width: 4rpx;
  background: var(--lb-surface-3);
}

.compat-issue.error {
  border-left-color: var(--lb-danger);
  background: rgba(255, 98, 90, .08);
}

.compat-issue.warn {
  border-left-color: var(--lb-warning);
  background: rgba(233, 180, 76, .08);
}

.compat-tag {
  flex: none;
  font-size: 20rpx;
  font-weight: 700;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  line-height: 1.5;
}

.compat-issue.error .compat-tag {
  color: var(--lb-danger);
  background: rgba(255, 98, 90, .14);
}

.compat-issue.warn .compat-tag {
  color: var(--lb-warning);
  background: rgba(233, 180, 76, .14);
}

.compat-text {
  flex: 1;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--lb-text-2);
}
</style>
