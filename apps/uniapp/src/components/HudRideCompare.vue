<template>
  <view class="result-panel" data-testid="hud-result-panel">
    <view class="panel-head">
      <view class="panel-title-wrap">
        <text class="panel-title">成绩对比</text>
        <text class="panel-sub">F-NEW-004 · 结束试骑自动保存到本机（上限 20 条，淘汰最旧）</text>
      </view>
      <text class="panel-count" data-testid="hud-rides-count">已存 {{ rides.length }} / {{ MAX_RIDE_RESULTS }}</text>
    </view>

    <!-- 成绩列表 -->
    <view v-if="rides.length === 0" class="empty" data-testid="hud-rides-empty">
      <text class="empty-title">暂无试骑成绩</text>
      <text class="empty-text">结束一次试骑后会自动保存成绩（用时 / 里程 / 均速 / 极速 / 能耗），刷新页面不丢。</text>
    </view>
    <view v-else class="rides-list" data-testid="hud-rides-list">
      <view
        v-for="(ride, idx) in rides"
        :key="ride.savedAt"
        class="ride-item"
        :class="{ selected: isSelected(ride.savedAt) }"
        data-testid="hud-ride-item"
        :data-index="idx"
        :data-saved-at="ride.savedAt"
        :data-selected="isSelected(ride.savedAt) ? 'true' : 'false'"
      >
        <button
          class="hud-act ride-select"
          :class="{ selected: isSelected(ride.savedAt) }"
          :aria-pressed="isSelected(ride.savedAt) ? 'true' : 'false'"
          data-testid="hud-ride-select"
          :data-saved-at="ride.savedAt"
          @click="onToggle(ride.savedAt)"
        >
          {{ isSelected(ride.savedAt) ? '✓ 已选' : '＋ 对比' }}
        </button>
        <view class="ride-info">
          <view class="ride-line">
            <text class="ride-name">{{ ride.buildName }}</text>
            <text class="ride-time">{{ formatSavedAt(ride.savedAt) }}</text>
          </view>
          <text class="ride-metrics">
            用时 {{ ride.time.toFixed(1) }}s · 里程 {{ ride.dist.toFixed(2) }}km · 均速 {{ ride.avgSpeed.toFixed(1) }} · 极速 {{ ride.maxSpeed.toFixed(1) }} km/h · 能耗 {{ ride.energyUsed.toFixed(1) }}%
          </text>
          <text v-if="ride.groupsetName" class="ride-groupset">套件 {{ ride.groupsetName }}<text v-if="ride.aero !== undefined"> · 气动 {{ ride.aero }}</text></text>
          <text v-if="ride.achievements && ride.achievements.length > 0" class="ride-achievements" data-testid="hud-ride-achievements">
            成就：{{ achievementText(ride.achievements) }}
          </text>
        </view>
      </view>
    </view>

    <!-- 对比区 -->
    <view class="compare" data-testid="hud-ride-compare">
      <view v-if="!comparison" class="empty compare-empty" data-testid="hud-compare-empty">
        <text class="empty-title">{{ compareEmptyTitle }}</text>
        <text class="empty-text">在上方成绩列表点「＋ 对比」选择 2–3 条成绩，即可查看各指标数值、差值与条形对比图。</text>
      </view>
      <template v-else>
        <view v-if="comparison.configNote" class="config-note" data-testid="hud-compare-config-note" role="note">
          <text class="config-note-text">{{ comparison.configNote }}</text>
        </view>

        <view class="compare-table" data-testid="hud-compare-table">
          <view class="compare-row compare-head">
            <view class="col col-label">
              <text class="col-head-text">指标</text>
            </view>
            <view
              v-for="(ride, i) in comparison.series"
              :key="ride.savedAt"
              class="col col-value"
            >
              <text class="series-name" data-testid="hud-compare-series-name" :data-index="i">{{ shortName(ride.buildName) }}</text>
              <text class="series-sub">#{{ i + 1 }} · {{ formatSavedAt(ride.savedAt) }}</text>
            </view>
          </view>
          <view
            v-for="row in comparison.rows"
            :key="row.key"
            class="compare-row"
            data-testid="hud-compare-row"
            :data-metric="row.key"
          >
            <view class="col col-label">
              <text class="metric-name">{{ row.label }}</text>
              <text class="metric-unit">{{ row.unit }}</text>
            </view>
            <view
              v-for="(cell, i) in row.cells"
              :key="i"
              class="col col-value"
              :class="{ best: row.bestIndex === i }"
            >
              <text class="cell-value" data-testid="hud-compare-value" :data-metric="row.key" :data-index="i">{{ formatMetric(row.key, cell.value) }}</text>
              <text
                class="cell-delta"
                :class="{ best: row.bestIndex === i, base: i === 0 }"
                data-testid="hud-compare-delta"
                :data-metric="row.key"
                :data-index="i"
                :data-delta="cell.delta === null ? '' : cell.delta.toFixed(row.decimals)"
              >
                {{ formatDelta(row, cell) }}
              </text>
            </view>
          </view>
        </view>

        <view class="chart" data-testid="hud-compare-chart">
          <text class="chart-title">条形对比（每项指标按最大值归一）</text>
          <view v-for="row in comparison.rows" :key="row.key" class="chart-group" :data-metric="row.key">
            <text class="chart-label">{{ row.label }}（{{ row.unit }}）</text>
            <view v-for="(cell, i) in row.cells" :key="i" class="chart-row">
              <view class="chart-track">
                <view
                  class="chart-bar"
                  :class="`series-${i}`"
                  :style="{ width: barWidth(cell) }"
                  data-testid="hud-compare-bar"
                  :data-metric="row.key"
                  :data-index="i"
                  :data-value="cell.value"
                />
              </view>
              <text class="chart-value">{{ formatMetric(row.key, cell.value) }}</text>
            </view>
          </view>
        </view>

        <view v-if="comparison.explanations.length > 0" class="explain" data-testid="hud-compare-explain">
          <text class="explain-title">差异说明</text>
          <text v-for="(line, i) in comparison.explanations" :key="i" class="explain-line">· {{ line }}</text>
        </view>
      </template>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  MAX_RIDE_RESULTS,
  RIDE_METRICS,
  achievementNames,
  compareRides,
  type AchievementId,
  type RideCompareCell,
  type RideCompareRow,
  type RideMetricKey,
  type RideResult
} from '../features/rideRecords';

const props = defineProps<{
  rides: RideResult[];
  selected: number[];
}>();

const emit = defineEmits<{
  (e: 'toggle', savedAt: number): void;
}>();

const selectedRecords = computed<RideResult[]>(() => {
  const byKey = new Map<number, RideResult>();
  for (const ride of props.rides) byKey.set(ride.savedAt, ride);
  const out: RideResult[] = [];
  for (const key of props.selected) {
    const ride = byKey.get(key);
    if (ride && !out.includes(ride)) out.push(ride);
  }
  return out;
});

const comparison = computed(() => compareRides(selectedRecords.value));

const compareEmptyTitle = computed(() => {
  const count = selectedRecords.value.length;
  if (count === 0) return '至少选择 2 条成绩开始对比';
  return '还需再选 1 条成绩（最多 3 条）';
});

function isSelected(savedAt: number): boolean {
  return props.selected.includes(savedAt);
}

function onToggle(savedAt: number): void {
  emit('toggle', savedAt);
}

function formatMetric(key: RideMetricKey, value: number): string {
  const def = RIDE_METRICS.find((item) => item.key === key);
  return value.toFixed(def ? def.decimals : 1);
}

function formatDelta(row: RideCompareRow, cell: RideCompareCell): string {
  if (cell.delta === null) return '基准';
  const rounded = Number(cell.delta.toFixed(row.decimals));
  if (rounded === 0) return `±${(0).toFixed(row.decimals)}`;
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded).toFixed(row.decimals)}`;
}

function barWidth(cell: RideCompareCell): string {
  const pct = Math.max(cell.ratio * 100, cell.value > 0 ? 4 : 0);
  return `${pct.toFixed(1)}%`;
}

function shortName(buildName: string): string {
  const name = buildName.trim();
  return name.length > 16 ? `${name.slice(0, 14)}…` : name;
}

function achievementText(ids: readonly AchievementId[]): string {
  return achievementNames(ids).join('、');
}

function formatSavedAt(savedAt: number): string {
  const d = new Date(savedAt);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
</script>

<style scoped>
.result-panel {
  background: var(--lb-glass);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  padding: 20rpx;
  margin-bottom: 16rpx;
  box-shadow: var(--lb-e1);
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 12rpx;
}

.panel-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  flex: 1;
  min-width: 0;
}

.panel-title {
  font-size: 26rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.panel-sub {
  font-size: 20rpx;
  color: var(--lb-text-2);
  line-height: 1.4;
}

.panel-count {
  flex: none;
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
  padding: 4rpx 10rpx;
  border: 1rpx solid var(--lb-line);
  border-radius: 999rpx;
}

.empty {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 16rpx;
  border: 1rpx dashed var(--lb-line-strong);
  border-radius: 12rpx;
  background: var(--lb-surface-3);
}

.compare-empty {
  margin-top: 16rpx;
}

.empty-title {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.empty-text {
  font-size: 20rpx;
  color: var(--lb-text-2);
  line-height: 1.5;
}

.rides-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.ride-item {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  padding: 12rpx;
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  background: var(--lb-surface-3);
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out);
}

.ride-item.selected {
  border-color: var(--lb-success);
  background: var(--lb-surface-4);
}

.ride-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.ride-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8rpx;
}

.ride-name {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.ride-time {
  flex: none;
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.ride-metrics {
  font-size: 20rpx;
  color: var(--lb-text-2);
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}

.ride-groupset {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.ride-achievements {
  font-size: 20rpx;
  color: var(--lb-success);
  line-height: 1.4;
}

.hud-act {
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.hud-act:active {
  transform: translateY(1px);
}

.hud-act:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.ride-select {
  flex: none;
  margin: 0;
  padding: 8rpx 14rpx;
  font-size: 20rpx;
  line-height: 1.4;
  color: var(--lb-text);
  background: var(--lb-surface-4);
  border: 1rpx solid var(--lb-line-strong);
  border-radius: 999rpx;
}

.ride-select:hover {
  background: var(--lb-surface-3);
  border-color: var(--lb-line-focus);
}

.ride-select.selected {
  color: var(--lb-selected-text);
  background: var(--lb-selected-bg);
  border-color: var(--lb-selected-bg);
}

.compare {
  margin-top: 16rpx;
}

.config-note {
  margin-bottom: 12rpx;
  padding: 10rpx 14rpx;
  border: 1rpx solid var(--lb-warning);
  border-left: 6rpx solid var(--lb-warning);
  border-radius: 12rpx;
  background: var(--lb-surface-3);
}

.config-note-text {
  font-size: 20rpx;
  color: var(--lb-text);
  line-height: 1.5;
}

.compare-table {
  display: flex;
  flex-direction: column;
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  overflow: hidden;
}

.compare-row {
  display: flex;
  align-items: stretch;
  border-bottom: 1rpx solid var(--lb-line);
}

.compare-row:last-child {
  border-bottom: none;
}

.compare-head {
  background: var(--lb-surface-3);
}

.col {
  padding: 10rpx 8rpx;
  min-width: 0;
}

.col-label {
  flex: none;
  width: 124rpx;
  display: flex;
  flex-direction: column;
  gap: 2rpx;
}

.col-value {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rpx;
  text-align: center;
}

.col-value.best {
  background: rgba(72, 207, 123, .08);
}

.col-head-text {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.series-name {
  font-size: 20rpx;
  font-weight: 700;
  color: var(--lb-text);
  line-height: 1.3;
  word-break: break-all;
}

.series-sub {
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.metric-name {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.metric-unit {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.cell-value {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.col-value.best .cell-value {
  color: var(--lb-success);
}

.cell-delta {
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.cell-delta.base {
  color: var(--lb-text-2);
}

.cell-delta.best {
  color: var(--lb-success);
}

.chart {
  margin-top: 16rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.chart-title {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.chart-group {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.chart-label {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.chart-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.chart-track {
  flex: 1;
  height: 16rpx;
  background: var(--lb-surface-4);
  border-radius: 8rpx;
  overflow: hidden;
}

.chart-bar {
  height: 100%;
  border-radius: 8rpx;
  transition: width 300ms var(--lb-ease-out);
}

.chart-bar.series-0 {
  background: linear-gradient(90deg, var(--lb-success), var(--lb-success));
}

.chart-bar.series-1 {
  background: linear-gradient(90deg, var(--lb-warning), var(--lb-warning));
}

.chart-bar.series-2 {
  background: linear-gradient(90deg, var(--lb-info), var(--lb-info));
}

.chart-value {
  flex: none;
  width: 96rpx;
  text-align: right;
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.explain {
  margin-top: 16rpx;
  padding: 12rpx;
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  background: var(--lb-surface-3);
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.explain-title {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.explain-line {
  font-size: 20rpx;
  color: var(--lb-text-2);
  line-height: 1.5;
}
</style>
