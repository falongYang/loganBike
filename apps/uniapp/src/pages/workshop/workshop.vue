<template>
  <view class="page" data-testid="page-workshop">
    <view class="stage">
      <view id="bike-stage" class="stage-inner" data-testid="bike-stage" />
    </view>

    <scroll-view scroll-y class="panel">
      <!-- F-DATA-002 分享链接 + F-DATA-001 车库入口 -->
      <view class="action-bar">
        <button class="act-btn" data-testid="share-link" @click="shareLink">🔗 分享链接</button>
        <button class="act-btn" data-testid="garage-save" @click="saveGarage">💾 保存车库</button>
      </view>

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

      <!-- F-WORKSHOP-002 几何对比表 -->
      <view class="section">
        <text class="section-title">几何对比（56 号标称近似值）</text>
        <view class="geo-table" data-testid="geo-table">
          <view class="geo-row geo-head">
            <text class="geo-cell geo-name">车架</text>
            <text class="geo-cell">stack</text>
            <text class="geo-cell">reach</text>
            <text class="geo-cell">头管角</text>
            <text class="geo-cell">座管角</text>
            <text class="geo-cell">轴距</text>
          </view>
          <view
            v-for="frame in FRAMES"
            :key="frame.id"
            class="geo-row"
            :class="{ 'is-current': state.frameId === frame.id }"
            data-testid="geo-row"
          >
            <text class="geo-cell geo-name">{{ frame.name }}</text>
            <text class="geo-cell">{{ frame.geometry.stack }}</text>
            <text class="geo-cell">{{ frame.geometry.reach }}</text>
            <text class="geo-cell">{{ frame.geometry.headAngle.toFixed(1) }}°</text>
            <text class="geo-cell">{{ frame.geometry.seatAngle.toFixed(1) }}°</text>
            <text class="geo-cell">{{ frame.geometry.wheelbase }}</text>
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

      <!-- F-DATA-001 本地车库 -->
      <view class="section">
        <text class="section-title">本地车库（{{ garage.length }}）</text>
        <view v-if="garage.length === 0" class="garage-empty">
          <text class="garage-empty-text">暂无已保存方案，点击「保存车库」留存当前装配。</text>
        </view>
        <view v-for="item in garage" :key="item.id" class="garage-item" data-testid="garage-item">
          <view class="garage-info">
            <text class="garage-name">{{ item.name }}</text>
            <text class="garage-time">{{ formatSavedAt(item.savedAt) }}</text>
          </view>
          <view class="garage-ops">
            <button class="garage-btn" data-testid="garage-load" @click="loadGarage(item.id)">载入</button>
            <button class="garage-btn danger" data-testid="garage-delete" @click="deleteGarage(item.id)">删除</button>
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
import { encodeBuildState } from '../../lib/share';
import {
  ATTRIBUTE_KEYS,
  ATTRIBUTE_LABELS,
  AXLE_LABELS,
  FRAMES,
  GROUPSETS,
  WHEELSETS
} from '../../lib/catalog';
import type { BikeController, BuildState, BuildSummary, SavedBuild } from '../../lib/types';

const state = ref<BuildState>(appStore.getState());
const summary = ref<BuildSummary>(appStore.getSummary());
const garage = ref<SavedBuild[]>(appStore.getSavedBuilds());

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

// ── F-DATA-002 分享链接 ──
async function shareLink(): Promise<void> {
  const token = encodeBuildState(appStore.getState());
  const url = `${window.location.origin}${window.location.pathname}#b=${token}`;
  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      copied = true;
    }
  } catch {
    copied = false;
  }
  if (!copied) {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      copied = document.execCommand('copy');
      textarea.remove();
    } catch {
      copied = false;
    }
  }
  uni.showToast({
    title: copied ? '分享链接已复制到剪贴板' : '复制失败，请手动复制链接',
    icon: copied ? 'success' : 'none'
  });
}

// ── F-DATA-001 本地车库 ──
function refreshGarage(): void {
  garage.value = appStore.getSavedBuilds();
}

function saveGarage(): void {
  const saved = appStore.saveBuild();
  refreshGarage();
  uni.showToast({ title: `已保存「${saved.name}」`, icon: 'none' });
}

function loadGarage(id: string): void {
  if (appStore.loadBuild(id)) {
    refreshGarage();
    uni.showToast({ title: '方案已载入', icon: 'none' });
  } else {
    refreshGarage();
    uni.showToast({ title: '未找到该方案', icon: 'none' });
  }
}

function deleteGarage(id: string): void {
  appStore.deleteBuild(id);
  refreshGarage();
  uni.showToast({ title: '方案已删除', icon: 'none' });
}

function formatSavedAt(savedAt: number): string {
  const date = new Date(savedAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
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

.action-bar {
  display: flex;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.act-btn {
  flex: 1;
  font-size: 26rpx;
  color: #e9e7e2;
  background: #1a1a20;
  border: 1rpx solid #3a3222;
  border-radius: 14rpx;
  padding: 16rpx 0;
  line-height: 1.4;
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

/* F-WORKSHOP-002 几何对比表 */
.geo-table {
  border: 1rpx solid #26262e;
  border-radius: 12rpx;
  overflow: hidden;
}

.geo-row {
  display: flex;
  border-bottom: 1rpx solid #1e1e26;
}

.geo-row:last-child {
  border-bottom: none;
}

.geo-row.geo-head {
  background: #1a1a20;
}

.geo-row.is-current {
  background: #1d1116;
}

.geo-cell {
  flex: 1;
  padding: 12rpx 8rpx;
  font-size: 20rpx;
  color: #a7adb8;
  text-align: center;
}

.geo-cell.geo-name {
  flex: 1.4;
  text-align: left;
  padding-left: 14rpx;
  font-weight: 600;
  color: #e9e7e2;
}

.geo-head .geo-cell {
  color: #8a8f98;
  font-weight: 400;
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

/* F-DATA-001 本地车库 */
.garage-empty {
  padding: 12rpx 0;
}

.garage-empty-text {
  font-size: 22rpx;
  color: #6a6f78;
}

.garage-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #1a1a20;
  border: 1rpx solid #26262e;
  border-radius: 12rpx;
  padding: 14rpx 18rpx;
  margin-bottom: 12rpx;
}

.garage-info {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.garage-name {
  font-size: 24rpx;
  font-weight: 600;
  color: #e9e7e2;
}

.garage-time {
  font-size: 20rpx;
  color: #8a8f98;
}

.garage-ops {
  display: flex;
  gap: 12rpx;
}

.garage-btn {
  font-size: 22rpx;
  color: #e9e7e2;
  background: #141419;
  border: 1rpx solid #26262e;
  border-radius: 10rpx;
  padding: 8rpx 22rpx;
  margin: 0;
  line-height: 1.4;
}

.garage-btn.danger {
  color: #e0342b;
  border-color: #5a2320;
}
</style>
