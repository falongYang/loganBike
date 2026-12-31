<template>
  <view class="page" data-testid="page-workshop">
    <view class="stage">
      <view id="bike-stage" class="stage-inner" data-testid="bike-stage" />
    </view>

    <scroll-view scroll-y class="panel">
      <!-- F-NEW-001 贴合 Fitting 入口（装车工坊侧栏顶部） -->
      <view
        class="fitting-entry"
        data-testid="fitting-entry"
        tabindex="0"
        role="button"
        @click="openFitting"
        @keydown.enter="openFitting"
        @keydown.space.prevent="openFitting"
      >
        <view class="fitting-entry-text">
          <text class="fitting-entry-title">📐 贴合 Fitting</text>
          <text class="fitting-entry-sub">输入身高 / 跨高，推荐最贴合车架与偏差建议</text>
        </view>
        <text class="fitting-entry-arrow">→</text>
      </view>

      <!-- F-DATA-002 分享链接 + F-DATA-001 车库入口 -->
      <view class="action-bar">
        <button class="act-btn" data-testid="share-link" @click="shareLink">🔗 分享链接</button>
        <button class="act-btn" data-testid="garage-save" @click="saveGarage">💾 保存车库</button>
      </view>

      <!-- F-NEW-002 组装兼容性检查：error 阻止保存并说明原因；warn 允许保存；合规（无违规）不渲染任何提示 -->
      <text v-if="saveError" class="save-block-hint" data-testid="compat-save-error" role="alert">
        保存被阻止：{{ saveError }}
      </text>
      <CompatibilityPanel :issues="compatibility" />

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
            tabindex="0"
            role="button"
            :aria-pressed="state.frameId === frame.id ? 'true' : 'false'"
            @click="appStore.setFrame(frame.id)"
            @keydown.enter="appStore.setFrame(frame.id)"
            @keydown.space.prevent="appStore.setFrame(frame.id)"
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
              tabindex="0"
              role="button"
              :aria-pressed="(axle === 'front' ? state.frontWheelId === wheel.id : state.rearWheelId === wheel.id) ? 'true' : 'false'"
              @click="appStore.setWheel(axle, wheel.id)"
              @keydown.enter="appStore.setWheel(axle, wheel.id)"
              @keydown.space.prevent="appStore.setWheel(axle, wheel.id)"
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
            tabindex="0"
            role="button"
            :aria-pressed="state.groupsetId === group.id ? 'true' : 'false'"
            @click="appStore.setGroupSet(group.id)"
            @keydown.enter="appStore.setGroupSet(group.id)"
            @keydown.space.prevent="appStore.setGroupSet(group.id)"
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
            <text
              v-if="garageMarks[item.id]"
              class="garage-mark"
              :class="{ error: garageMarks[item.id] === '含错误' }"
              data-testid="garage-compat-mark"
            >{{ garageMarks[item.id] }}</text>
          </view>
          <view class="garage-ops">
            <button class="garage-btn" data-testid="garage-load" @click="loadGarage(item.id)">载入</button>
            <button class="garage-btn danger" data-testid="garage-delete" @click="deleteGarage(item.id)">删除</button>
          </view>
        </view>
      </view>
    </scroll-view>
    <LbToast />
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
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
import LbToast from '../../components/LbToast.vue';
import CompatibilityPanel from '../../components/CompatibilityPanel.vue';
import { showToast } from '../../components/toast';
import {
  checkCompatibility,
  garageCompatMark,
  saveGate
} from '../../features/compatibility';
import type { CompatibilityIssue } from '../../features/compatibility';

const state = ref<BuildState>(appStore.getState());
const summary = ref<BuildSummary>(appStore.getSummary());
const garage = ref<SavedBuild[]>(appStore.getSavedBuilds());

// F-NEW-002：配置每次变更都自动重算兼容性（纯函数，无副作用）
const compatibility = computed<CompatibilityIssue[]>(() => checkCompatibility(state.value));
const saveError = ref('');
// warn 允许保存，但车库卡按当前配置实时计算标记「含警示」（error →「含错误」）
const garageMarks = computed<Record<string, string>>(() => {
  const marks: Record<string, string> = {};
  for (const item of garage.value) {
    marks[item.id] = garageCompatMark(checkCompatibility(item.state));
  }
  return marks;
});

// error 解除后清掉保存被阻止的行内原因
watch(compatibility, (issues) => {
  if (!issues.some((issue) => issue.level === 'error')) saveError.value = '';
});

// 配置变更后出现新的违规项 → 弹出提示（合规配置无任何提示）
let compatWatchReady = false;
let knownCompatCodes = new Set<string>();
watch(compatibility, (issues) => {
  if (!compatWatchReady) {
    knownCompatCodes = new Set(issues.map((issue) => issue.code));
    return;
  }
  const fresh = issues.filter((issue) => !knownCompatCodes.has(issue.code));
  knownCompatCodes = new Set(issues.map((issue) => issue.code));
  if (fresh.length > 0) {
    const first = fresh[0];
    showToast(first.message, first.level === 'error' ? 'danger' : 'warning');
  }
});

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
  compatWatchReady = true;
  knownCompatCodes = new Set(compatibility.value.map((issue) => issue.code));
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
  if (copied) {
    showToast('分享链接已复制到剪贴板', 'success');
  } else {
    showToast('复制失败，请手动复制链接', 'warning');
  }
}

// ── F-DATA-001 本地车库 ──
function openFitting(): void {
  uni.switchTab({ url: '/pages/fitting/fitting' });
}

function refreshGarage(): void {
  garage.value = appStore.getSavedBuilds();
}

function saveGarage(): void {
  // F-NEW-002：error 级兼容性问题未解决 → 阻止保存并说明原因（showToast + 行内提示）
  const gate = saveGate(compatibility.value);
  if (!gate.allowed) {
    saveError.value = gate.reason;
    showToast(`保存被阻止：${gate.reason}`, 'danger');
    return;
  }
  saveError.value = '';
  const warns = compatibility.value.filter((issue) => issue.level === 'warn');
  const saved = appStore.saveBuild();
  refreshGarage();
  if (warns.length > 0) {
    showToast(`已保存「${saved.name}」，含 ${warns.length} 条兼容性警示`, 'warning');
  } else {
    showToast(`已保存「${saved.name}」`, 'success');
  }
}

function loadGarage(id: string): void {
  if (appStore.loadBuild(id)) {
    refreshGarage();
    showToast('方案已载入', 'success');
  } else {
    refreshGarage();
    showToast('未找到该方案', 'warning');
  }
}

function deleteGarage(id: string): void {
  appStore.deleteBuild(id);
  refreshGarage();
  showToast('方案已删除', 'danger');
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
  background: var(--lb-bg);
}

.stage {
  flex: none;
  height: 46vh;
  min-height: 300px;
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

/* F-NEW-001 贴合 Fitting 入口 */
.fitting-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 24rpx;
  padding: 20rpx 24rpx;
  background: linear-gradient(135deg, rgba(224, 52, 43, .18), rgba(224, 52, 43, .06));
  border: 1rpx solid rgba(224, 52, 43, .45);
  border-radius: 16rpx;
  box-shadow: var(--lb-e1);
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.fitting-entry:hover {
  border-color: var(--lb-brand);
  transform: translateY(-1px);
}

.fitting-entry:active {
  transform: translateY(1px);
}

.fitting-entry:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.fitting-entry-text {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.fitting-entry-title {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.fitting-entry-sub {
  font-size: 21rpx;
  color: var(--lb-text-2);
}

.fitting-entry-arrow {
  flex: none;
  font-size: 30rpx;
  color: var(--lb-warning);
}

/* F-NEW-002 保存被阻止行内原因 */
.save-block-hint {
  display: block;
  margin-bottom: 20rpx;
  padding: 14rpx 18rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--lb-danger);
  background: rgba(255, 98, 90, .10);
  border: 1rpx solid rgba(255, 98, 90, .4);
  border-radius: 12rpx;
}

.action-bar {
  display: flex;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.act-btn {
  flex: 1;
  font-size: 26rpx;
  color: var(--lb-text);
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  padding: 16rpx 0;
  line-height: 1.4;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.act-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
  transform: translateY(-1px);
}

.act-btn:active {
  transform: translateY(1px);
}

.act-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.summary-card {
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
  box-shadow: var(--lb-e1);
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
  color: var(--lb-text-2);
}

.summary-value {
  font-size: 34rpx;
  font-weight: 700;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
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
  color: var(--lb-text-2);
}

.attr-bar {
  flex: 1;
  height: 12rpx;
  background: var(--lb-surface-4);
  border-radius: 8rpx;
  overflow: hidden;
}

.attr-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--lb-brand), var(--lb-warning));
  border-radius: 8rpx;
}

.attr-delta {
  width: 64rpx;
  text-align: right;
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.section {
  margin-bottom: 32rpx;
}

.section-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: var(--lb-text);
  margin-bottom: 16rpx;
}

/* F-WORKSHOP-002 几何对比表 */
.geo-table {
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  overflow: hidden;
  background: var(--lb-surface-2);
  box-shadow: var(--lb-e1);
}

.geo-row {
  display: flex;
  border-bottom: 1rpx solid var(--lb-line);
  transition: background-color 120ms var(--lb-ease-out);
}

.geo-row:hover {
  background: var(--lb-surface-3);
}

.geo-row:last-child {
  border-bottom: none;
}

.geo-row.geo-head {
  background: var(--lb-surface-3);
}

.geo-row.is-current {
  background: rgba(224, 52, 43, .14);
}

.geo-cell {
  flex: 1;
  padding: 12rpx 8rpx;
  font-size: 20rpx;
  color: var(--lb-text-2);
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.geo-cell.geo-name {
  flex: 1.4;
  text-align: left;
  padding-left: 14rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.geo-head .geo-cell {
  color: var(--lb-text-3);
  font-weight: 400;
}

.axle-block {
  margin-bottom: 20rpx;
}

.axle-label {
  display: block;
  font-size: 22rpx;
  color: var(--lb-warning);
  margin-bottom: 10rpx;
}

.option-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.option {
  width: 340rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  padding: 18rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.option:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
  transform: translateY(-1px);
}

.option:active {
  transform: translateY(1px);
}

.option:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.option.active {
  border-color: var(--lb-brand);
  background: rgba(224, 52, 43, .16);
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
}

.option-name {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.option-sub {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.option-price {
  font-size: 22rpx;
  color: var(--lb-warning);
  font-variant-numeric: tabular-nums;
}

/* F-DATA-001 本地车库 */
.garage-empty {
  padding: 12rpx 0;
}

.garage-empty-text {
  font-size: 22rpx;
  color: var(--lb-text-2);
}

.garage-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  padding: 14rpx 18rpx;
  margin-bottom: 12rpx;
  transition: background-color 120ms var(--lb-ease-out), border-color 120ms var(--lb-ease-out);
}

.garage-item:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.garage-info {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.garage-name {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.garage-time {
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.garage-mark {
  align-self: flex-start;
  margin-top: 2rpx;
  padding: 2rpx 12rpx;
  font-size: 20rpx;
  line-height: 1.5;
  border-radius: 999rpx;
  color: var(--lb-warning);
  background: rgba(233, 180, 76, .12);
  border: 1rpx solid rgba(233, 180, 76, .4);
}

.garage-mark.error {
  color: var(--lb-danger);
  background: rgba(255, 98, 90, .10);
  border-color: rgba(255, 98, 90, .4);
}

.garage-ops {
  display: flex;
  gap: 12rpx;
}

.garage-btn {
  font-size: 22rpx;
  color: var(--lb-text);
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  padding: 8rpx 22rpx;
  margin: 0;
  line-height: 1.4;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.garage-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.garage-btn:active {
  transform: translateY(1px);
}

.garage-btn.danger {
  color: var(--lb-danger);
  border-color: rgba(255, 98, 90, .4);
}
</style>
