<template>
  <view class="page" data-testid="page-paint" :data-active-paint-tab="paintTab">
    <view class="stage">
      <view id="paint-stage" class="stage-inner" data-testid="paint-stage" />
      <view class="stage-spec-card" data-testid="paint-spec-card">
        <text class="stage-spec-label">当前工艺</text>
        <text class="stage-spec-value" data-testid="paint-spec">{{ specText }}</text>
        <text class="stage-spec-colors" data-testid="paint-spec-colors">{{ colorsText }}</text>
      </view>
    </view>

    <scroll-view scroll-y class="panel">
      <view class="tabs" role="tablist" aria-label="涂装工具" data-testid="paint-tabs">
        <view
          class="tab"
          :class="{ active: paintTab === 'design' }"
          role="tab"
          tabindex="0"
          data-testid="paint-tab-design"
          data-paint-tab="design"
          :aria-selected="paintTab === 'design' ? 'true' : 'false'"
          @click="selectTab('design')"
          @keydown.enter="selectTab('design')"
          @keydown.space.prevent="selectTab('design')"
        >
          <text>分色设计</text>
        </view>
        <view
          class="tab"
          :class="{ active: paintTab === 'color' }"
          role="tab"
          tabindex="0"
          data-testid="paint-tab-color"
          data-paint-tab="color"
          :aria-selected="paintTab === 'color' ? 'true' : 'false'"
          @click="selectTab('color')"
          @keydown.enter="selectTab('color')"
          @keydown.space.prevent="selectTab('color')"
        >
          <text>颜色与漆面</text>
        </view>
        <view
          class="tab"
          :class="{ active: paintTab === 'logo' }"
          role="tab"
          tabindex="0"
          data-testid="paint-tab-logo"
          data-paint-tab="logo"
          :aria-selected="paintTab === 'logo' ? 'true' : 'false'"
          @click="selectTab('logo')"
          @keydown.enter="selectTab('logo')"
          @keydown.space.prevent="selectTab('logo')"
        >
          <text>车标 LOGO</text>
        </view>
      </view>

      <!-- F-NEW-008 撤销 / 重做（与 workshop 共用同一历史栈；涂装每步调整各记一步） -->
      <view class="history-bar" role="group" aria-label="撤销重做" data-testid="paint-history-bar">
        <button
          class="chip-btn history-btn"
          data-testid="undo-btn"
          :disabled="!canUndo"
          :aria-disabled="canUndo ? 'false' : 'true'"
          aria-label="撤销（Ctrl/Cmd+Z）"
          @click="doUndo"
        >↶ 撤销</button>
        <button
          class="chip-btn history-btn"
          data-testid="redo-btn"
          :disabled="!canRedo"
          :aria-disabled="canRedo ? 'false' : 'true'"
          aria-label="重做（Ctrl/Cmd+Shift+Z）"
          @click="doRedo"
        >↷ 重做</button>
      </view>

      <view class="section">
        <text class="section-title">涂装预设</text>
        <view class="preset-row">
          <view
            v-for="preset in ALL_PRESETS"
            :key="preset.id"
            class="preset-chip"
            :class="{ active: presetActive(preset) }"
            data-testid="paint-preset"
            :data-preset-id="preset.id"
            tabindex="0"
            role="button"
            :aria-pressed="presetActive(preset) ? 'true' : 'false'"
            @click="applyPreset(preset)"
            @keydown.enter="applyPreset(preset)"
            @keydown.space.prevent="applyPreset(preset)"
          >
            <view class="preset-dot" :style="{ backgroundColor: preset.paint.primary }" />
            <text>{{ preset.name }}</text>
          </view>
        </view>
      </view>

      <view class="section">
        <view class="section-head">
          <text class="section-title">配色分区</text>
          <view
            class="chip-btn"
            data-testid="paint-swap"
            role="button"
            tabindex="0"
            @click="swapPrimarySecondary"
            @keydown.enter="swapPrimarySecondary"
            @keydown.space.prevent="swapPrimarySecondary"
          >
            <text>交换主副色</text>
          </view>
        </view>
        <text class="section-sub" data-testid="paint-primary-name">当前主色：{{ primaryColorName || paint.primary }}</text>
        <view class="zone-grid">
          <view
            class="zone-btn"
            :class="{ active: effectiveZone === 'primary', 'is-disabled': paintTab === 'logo' }"
            data-testid="paint-zone-primary"
            data-zone="primary"
            role="button"
            tabindex="0"
            :aria-pressed="effectiveZone === 'primary' ? 'true' : 'false'"
            :aria-disabled="paintTab === 'logo' ? 'true' : 'false'"
            @click="applyZone('primary')"
            @keydown.enter="applyZone('primary')"
            @keydown.space.prevent="applyZone('primary')"
          >
            <view class="zone-dot" data-testid="paint-zone-swatch-primary" data-zone-swatch="primary" :style="{ backgroundColor: paint.primary }" />
            <text class="zone-name">主色</text>
            <text class="zone-hex">{{ paint.primary.toUpperCase() }}</text>
          </view>
          <view
            class="zone-btn"
            :class="{ active: effectiveZone === 'secondary', 'is-disabled': paintTab === 'logo' }"
            data-testid="paint-zone-secondary"
            data-zone="secondary"
            role="button"
            tabindex="0"
            :aria-pressed="effectiveZone === 'secondary' ? 'true' : 'false'"
            :aria-disabled="paintTab === 'logo' ? 'true' : 'false'"
            @click="applyZone('secondary')"
            @keydown.enter="applyZone('secondary')"
            @keydown.space.prevent="applyZone('secondary')"
          >
            <view class="zone-dot" data-testid="paint-zone-swatch-secondary" data-zone-swatch="secondary" :style="{ backgroundColor: paint.secondary }" />
            <text class="zone-name">中段</text>
            <text class="zone-hex">{{ paint.secondary.toUpperCase() }}</text>
          </view>
          <view
            class="zone-btn"
            :class="{ active: effectiveZone === 'accent', 'is-disabled': paintTab === 'logo' }"
            data-testid="paint-zone-accent"
            data-zone="accent"
            role="button"
            tabindex="0"
            :aria-pressed="effectiveZone === 'accent' ? 'true' : 'false'"
            :aria-disabled="paintTab === 'logo' ? 'true' : 'false'"
            @click="applyZone('accent')"
            @keydown.enter="applyZone('accent')"
            @keydown.space.prevent="applyZone('accent')"
          >
            <view class="zone-dot" data-testid="paint-zone-swatch-accent" data-zone-swatch="accent" :style="{ backgroundColor: paint.accent }" />
            <text class="zone-name">副色</text>
            <text class="zone-hex">{{ paint.accent.toUpperCase() }}</text>
          </view>
          <view
            class="zone-btn"
            :class="{ active: effectiveZone === 'logo' }"
            data-testid="paint-zone-logo"
            data-zone="logo"
            role="button"
            tabindex="0"
            :aria-pressed="effectiveZone === 'logo' ? 'true' : 'false'"
            @click="applyZone('logo')"
            @keydown.enter="applyZone('logo')"
            @keydown.space.prevent="applyZone('logo')"
          >
            <view class="zone-dot" data-testid="paint-zone-swatch-logo" data-zone-swatch="logo" :style="{ backgroundColor: paint.logo }" />
            <text class="zone-name">LOGO</text>
            <text class="zone-hex">{{ paint.logo.toUpperCase() }}</text>
          </view>
        </view>
      </view>

      <view class="section">
        <text class="section-title">{{ zoneLabel }}色值</text>
        <view class="color-input-row">
          <PaintTextField
            data-testid="paint-hex"
            :value="hexDraft"
            :invalid="hexInvalid"
            :maxlength="7"
            placeholder="#E0342B"
            aria-label="当前分区 HEX 色值"
            autocomplete="off"
            spellcheck="false"
            @update:value="onHexInput"
            @commit="commitHex"
          />
          <view
            class="chip-btn hex-apply"
            data-testid="paint-hex-apply"
            role="button"
            tabindex="0"
            @click="applyHexDraft"
            @keydown.enter="applyHexDraft"
            @keydown.space.prevent="applyHexDraft"
          >
            <text>应用</text>
          </view>
          <view class="color-picker-wrap">
            <PaintColorField
              data-testid="paint-color"
              :value="activeHex.toLowerCase()"
              aria-label="打开当前分区取色器"
              @update:value="onColorInput"
            />
            <text class="color-picker-label">取色</text>
          </view>
        </view>
        <text v-if="hexInvalid" class="hex-hint" data-testid="paint-hex-hint" role="alert">{{ HEX_INVALID_MESSAGE }}</text>
        <view class="swatch-grid">
          <view
            v-for="color in PAINT_COLORS"
            :key="color.id"
            class="swatch"
            :class="{ active: swatchActive(color.hex) }"
            data-testid="paint-swatch"
            :data-color-id="color.id"
            :style="{ backgroundColor: color.hex }"
            tabindex="0"
            role="button"
            :aria-label="`${zoneLabel} ${color.name}`"
            :aria-pressed="swatchActive(color.hex) ? 'true' : 'false'"
            @click="applySwatch(color)"
            @keydown.enter="applySwatch(color)"
            @keydown.space.prevent="applySwatch(color)"
          >
            <text class="swatch-name">{{ color.name }}</text>
          </view>
        </view>
      </view>

      <view
        v-show="paintTab === 'design'"
        class="paint-panel"
        data-testid="paint-panel-design"
        data-paint-panel="design"
        :aria-hidden="paintTab !== 'design' ? 'true' : 'false'"
      >
        <view class="section">
          <view class="section-head">
            <text class="section-title">分拼方式</text>
            <text class="section-note">渐变与硬边</text>
          </view>
          <view class="option-grid">
            <view
              class="option-btn"
              :class="{ active: paint.splitMode === 'single' }"
              data-testid="paint-split-single"
              data-split="single"
              role="button"
              tabindex="0"
              :aria-pressed="paint.splitMode === 'single' ? 'true' : 'false'"
              @click="applySplitMode('single')"
              @keydown.enter="applySplitMode('single')"
              @keydown.space.prevent="applySplitMode('single')"
            >
              <text>单拼</text>
            </view>
            <view
              class="option-btn"
              :class="{ active: paint.splitMode === 'dual' }"
              data-testid="paint-split-dual"
              data-split="dual"
              role="button"
              tabindex="0"
              :aria-pressed="paint.splitMode === 'dual' ? 'true' : 'false'"
              @click="applySplitMode('dual')"
              @keydown.enter="applySplitMode('dual')"
              @keydown.space.prevent="applySplitMode('dual')"
            >
              <text>双拼</text>
            </view>
            <view
              class="option-btn"
              :class="{ active: paint.splitMode === 'triple' }"
              data-testid="paint-split-triple"
              data-split="triple"
              role="button"
              tabindex="0"
              :aria-pressed="paint.splitMode === 'triple' ? 'true' : 'false'"
              @click="applySplitMode('triple')"
              @keydown.enter="applySplitMode('triple')"
              @keydown.space.prevent="applySplitMode('triple')"
            >
              <text>三拼</text>
            </view>
          </view>
        </view>
        <view class="section">
          <text class="section-title">分色滑杆</text>
          <view
            v-for="slider in SLIDERS"
            :key="slider.key"
            class="range-control"
            :class="{ 'is-disabled': sliderDisabled(slider.key) }"
            :data-range-control="slider.key"
            :data-disabled="sliderDisabled(slider.key) ? 'true' : 'false'"
          >
            <view class="slider-row">
              <text class="slider-label">{{ slider.label }}</text>
              <text
                class="slider-value"
                :data-testid="`paint-range-output-${slider.key}`"
                :data-range-output="slider.key"
              >{{ sliderOutput(slider.key) }}</text>
            </view>
            <PaintSlider
              :data-testid="`paint-slider-${slider.key}`"
              :data-slider-key="slider.key"
              :model-value="paint[slider.key]"
              :min="slider.min"
              :max="slider.max"
              :step="1"
              :label="slider.label"
              :disabled="sliderDisabled(slider.key)"
              :value-text="sliderOutput(slider.key)"
              @update:model-value="onSliderInput(slider.key, $event)"
            />
          </view>
        </view>
      </view>

      <view
        v-show="paintTab === 'color'"
        class="paint-panel"
        data-testid="paint-panel-color"
        data-paint-panel="color"
        :aria-hidden="paintTab !== 'color' ? 'true' : 'false'"
      >
        <view class="section">
          <view class="section-head">
            <text class="section-title">漆料</text>
            <text class="section-note">表面工艺</text>
          </view>
          <view class="option-grid">
            <view
              class="option-btn"
              :class="{ active: paint.material === 'solid' }"
              data-testid="paint-material-solid"
              data-material="solid"
              role="button"
              tabindex="0"
              :aria-pressed="paint.material === 'solid' ? 'true' : 'false'"
              @click="applyMaterial('solid')"
              @keydown.enter="applyMaterial('solid')"
              @keydown.space.prevent="applyMaterial('solid')"
            >
              <text>纯色漆</text>
            </view>
            <view
              class="option-btn"
              :class="{ active: paint.material === 'crackle' }"
              data-testid="paint-material-crackle"
              data-material="crackle"
              role="button"
              tabindex="0"
              :aria-pressed="paint.material === 'crackle' ? 'true' : 'false'"
              @click="applyMaterial('crackle')"
              @keydown.enter="applyMaterial('crackle')"
              @keydown.space.prevent="applyMaterial('crackle')"
            >
              <text>冰裂</text>
            </view>
            <view
              class="option-btn"
              :class="{ active: paint.material === 'chameleon' }"
              data-testid="paint-material-chameleon"
              data-material="chameleon"
              role="button"
              tabindex="0"
              :aria-pressed="paint.material === 'chameleon' ? 'true' : 'false'"
              @click="applyMaterial('chameleon')"
              @keydown.enter="applyMaterial('chameleon')"
              @keydown.space.prevent="applyMaterial('chameleon')"
            >
              <text>变色龙</text>
            </view>
          </view>
        </view>
        <view class="section">
          <view class="section-head">
            <text class="section-title">漆面质感</text>
            <text class="section-note">四区同步</text>
          </view>
          <view class="option-grid">
            <view
              class="option-btn"
              :class="{ active: paint.finish === 'gloss' }"
              data-testid="paint-finish-gloss"
              data-finish="gloss"
              role="button"
              tabindex="0"
              :aria-pressed="paint.finish === 'gloss' ? 'true' : 'false'"
              @click="applyFinish('gloss')"
              @keydown.enter="applyFinish('gloss')"
              @keydown.space.prevent="applyFinish('gloss')"
            >
              <text>亮光</text>
            </view>
            <view
              class="option-btn"
              :class="{ active: paint.finish === 'pearl' }"
              data-testid="paint-finish-pearl"
              data-finish="pearl"
              role="button"
              tabindex="0"
              :aria-pressed="paint.finish === 'pearl' ? 'true' : 'false'"
              @click="applyFinish('pearl')"
              @keydown.enter="applyFinish('pearl')"
              @keydown.space.prevent="applyFinish('pearl')"
            >
              <text>珠光</text>
            </view>
            <view
              class="option-btn"
              :class="{ active: paint.finish === 'metallic' }"
              data-testid="paint-finish-metallic"
              data-finish="metallic"
              role="button"
              tabindex="0"
              :aria-pressed="paint.finish === 'metallic' ? 'true' : 'false'"
              @click="applyFinish('metallic')"
              @keydown.enter="applyFinish('metallic')"
              @keydown.space.prevent="applyFinish('metallic')"
            >
              <text>金属</text>
            </view>
            <view
              class="option-btn"
              :class="{ active: paint.finish === 'matte' }"
              data-testid="paint-finish-matte"
              data-finish="matte"
              role="button"
              tabindex="0"
              :aria-pressed="paint.finish === 'matte' ? 'true' : 'false'"
              @click="applyFinish('matte')"
              @keydown.enter="applyFinish('matte')"
              @keydown.space.prevent="applyFinish('matte')"
            >
              <text>哑光</text>
            </view>
          </view>
        </view>
      </view>

      <view
        v-show="paintTab === 'logo'"
        class="paint-panel"
        data-testid="paint-panel-logo"
        data-paint-panel="logo"
        :aria-hidden="paintTab !== 'logo' ? 'true' : 'false'"
      >
        <view class="section">
          <view class="section-head">
            <text class="section-title">LOGO 独立着色</text>
            <view
              class="logo-chip"
              data-testid="paint-logo-chip"
              data-logo-color-chip
              :style="{ backgroundColor: paint.logo }"
            />
          </view>
          <text class="logo-desc">当前编辑车标分区。上方色卡、HEX 与取色器仅更新 LOGO，车架其他分区保持不变。</text>
          <view
            class="ghost-btn"
            data-testid="paint-back-color"
            role="button"
            tabindex="0"
            @click="backToColor"
            @keydown.enter="backToColor"
            @keydown.space.prevent="backToColor"
          >
            <text>返回漆面设置</text>
          </view>
        </view>
      </view>

      <view class="section save-section">
        <text class="section-title">保存涂装方案</text>
        <view class="save-row">
          <PaintTextField
            data-testid="paint-save-name"
            :value="saveName"
            :maxlength="40"
            placeholder="涂装方案名称"
            aria-label="方案名称"
            autocomplete="off"
            spellcheck="false"
            @update:value="onSaveNameInput"
          />
          <view
            class="primary-btn"
            data-testid="paint-save"
            role="button"
            tabindex="0"
            @click="savePaintBuild"
            @keydown.enter="savePaintBuild"
            @keydown.space.prevent="savePaintBuild"
          >
            <text>保存方案</text>
          </view>
        </view>
        <view class="action-row">
          <text class="section-sub save-hint">方案将连同当前涂装写入本地车库</text>
          <view
            class="ghost-btn reset-btn"
            data-testid="paint-reset"
            role="button"
            tabindex="0"
            @click="resetPaint"
            @keydown.enter="resetPaint"
            @keydown.space.prevent="resetPaint"
          >
            <text>重置涂装</text>
          </view>
        </view>
      </view>
    </scroll-view>
    <LbToast />
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { onHide, onReady, onShow } from '@dcloudio/uni-app';
import { appStore, createBikeScene } from '../../lib/runtime';
import { computeSummary } from '../../lib/store';
import { PAINT_COLORS } from '../../lib/catalog';
import type { PaintColor, PaintPreset } from '../../lib/catalog';
import type {
  BikeController,
  BuildState,
  PaintConfig,
  PaintFinish,
  PaintMaterial,
  PaintZone,
  SplitMode
} from '../../lib/types';
import PaintTextField from '../../components/PaintTextField.vue';
import PaintColorField from '../../components/PaintColorField.vue';
import PaintSlider from '../../components/PaintSlider.vue';
import LbToast from '../../components/LbToast.vue';
import { showToast } from '../../components/toast';
import { appUndoHistory, handleUndoKeydown } from '../../features/undo';
import {
  ALL_PAINT_PRESETS,
  HEX_INVALID_MESSAGE,
  PAINT_SLIDER_LIST,
  PAINT_ZONE_LABELS,
  buildSliderPatch,
  formatSliderOutput,
  isSliderDisabled,
  normalizeHex,
  paintColorsText,
  paintSpecText,
  presetMatches,
  resolveBuildName
} from '../../components/paint-rules';
import type { PaintSliderKey, PaintTab } from '../../components/paint-rules';

const ALL_PRESETS = ALL_PAINT_PRESETS;
const SLIDERS = PAINT_SLIDER_LIST;

const state = ref<BuildState>(appStore.getState());
const paint = computed<PaintConfig>(() => state.value.paint);
const paintTab = ref<PaintTab>('color');
const hexDraft = ref<string>(paint.value[paint.value.activeZone].toUpperCase());
const hexInvalid = ref<boolean>(false);
const saveName = ref<string>('');
// F-NEW-008 撤销 / 重做按钮状态（与 workshop 共用 appUndoHistory 历史栈）
const canUndo = ref<boolean>(appUndoHistory.canUndo);
const canRedo = ref<boolean>(appUndoHistory.canRedo);
const offHistoryChange = appUndoHistory.onChange(() => {
  canUndo.value = appUndoHistory.canUndo;
  canRedo.value = appUndoHistory.canRedo;
});

// LOGO 页签进入即强制 activeZone='logo'；其余页签按 store.activeZone 编辑。
const effectiveZone = computed<PaintZone>(() => (paintTab.value === 'logo' ? 'logo' : paint.value.activeZone));
const activeHex = computed<string>(() => paint.value[effectiveZone.value].toUpperCase());
const zoneLabel = computed<string>(() => PAINT_ZONE_LABELS[effectiveZone.value]);
const primaryColorName = computed<string>(
  () => PAINT_COLORS.find((color) => color.hex.toUpperCase() === paint.value.primary.toUpperCase())?.name ?? ''
);
const frameName = computed<string>(() => computeSummary(state.value).frame.name);
const specText = computed<string>(() => paintSpecText(paint.value));
const colorsText = computed<string>(() => paintColorsText(paint.value));

// 外部/store 变更（预设、重置、交换、恢复方案）同步 HEX 草稿与三处取色入口。
watch([effectiveZone, activeHex], () => {
  hexInvalid.value = false;
  hexDraft.value = activeHex.value;
});

let bike: BikeController | null = null;
const unsubscribe = appStore.subscribe((next) => {
  state.value = next;
  bike?.update(next);
});

onReady(() => {
  const host = document.getElementById('paint-stage');
  if (!host) return;
  bike = createBikeScene();
  bike.mount(host);
  bike.update(state.value);
});

// F-NEW-008：paint 页同样绑定 Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z 重做（输入框聚焦时不拦截）
onShow(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handlePaintKeydown);
  }
  canUndo.value = appUndoHistory.canUndo;
  canRedo.value = appUndoHistory.canRedo;
});

onHide(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handlePaintKeydown);
  }
});

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handlePaintKeydown);
  }
  offHistoryChange();
  unsubscribe();
  bike?.dispose();
  bike = null;
});

function handlePaintKeydown(event: KeyboardEvent): void {
  handleUndoKeydown(event, appUndoHistory);
}

function doUndo(): void {
  const label = appUndoHistory.undoLabel;
  if (!appUndoHistory.undo()) {
    canUndo.value = appUndoHistory.canUndo;
    canRedo.value = appUndoHistory.canRedo;
    showToast('没有可撤销的操作', 'warning');
    return;
  }
  canUndo.value = appUndoHistory.canUndo;
  canRedo.value = appUndoHistory.canRedo;
  syncHexDraft();
  showToast(`已撤销：${label ?? '调整方案'}`, 'success');
}

function doRedo(): void {
  const label = appUndoHistory.redoLabel;
  if (!appUndoHistory.redo()) {
    canUndo.value = appUndoHistory.canUndo;
    canRedo.value = appUndoHistory.canRedo;
    showToast('没有可重做的操作', 'warning');
    return;
  }
  canUndo.value = appUndoHistory.canUndo;
  canRedo.value = appUndoHistory.canRedo;
  syncHexDraft();
  showToast(`已重做：${label ?? '调整方案'}`, 'success');
}

function syncHexDraft(): void {
  const now = appStore.getState().paint;
  const zone: PaintZone = paintTab.value === 'logo' ? 'logo' : now.activeZone;
  hexInvalid.value = false;
  hexDraft.value = now[zone].toUpperCase();
}

function selectTab(tab: PaintTab): void {
  paintTab.value = tab;
  if (tab === 'logo') {
    appStore.setPaint({ activeZone: 'logo' });
  }
  syncHexDraft();
}

function backToColor(): void {
  paintTab.value = 'color';
  syncHexDraft();
}

function applyZone(zone: PaintZone): void {
  if (paintTab.value === 'logo' && zone !== 'logo') return;
  appStore.setPaint({ activeZone: zone });
  syncHexDraft();
}

function writeZoneColor(hex: string): void {
  const zone = effectiveZone.value;
  const patch: Partial<PaintConfig> = {};
  if (paintTab.value !== 'logo') patch.activeZone = zone;
  patch[zone] = hex;
  appStore.setPaint(patch);
}

function swatchActive(hex: string): boolean {
  return hex.toUpperCase() === activeHex.value;
}

function applySwatch(color: PaintColor): void {
  const normalized = normalizeHex(color.hex);
  if (!normalized) return;
  hexInvalid.value = false;
  hexDraft.value = normalized;
  writeZoneColor(normalized);
}

function onHexInput(raw: string): void {
  hexDraft.value = raw;
  hexInvalid.value = normalizeHex(raw) === null;
}

function commitHex(raw: string): void {
  const normalized = normalizeHex(raw);
  if (!normalized) {
    hexInvalid.value = false;
    hexDraft.value = activeHex.value;
    showToast(HEX_INVALID_MESSAGE, 'warning');
    return;
  }
  hexInvalid.value = false;
  hexDraft.value = normalized;
  writeZoneColor(normalized);
}

function applyHexDraft(): void {
  commitHex(hexDraft.value);
}

function onColorInput(raw: string): void {
  const normalized = normalizeHex(raw);
  if (!normalized) return;
  hexInvalid.value = false;
  hexDraft.value = normalized;
  writeZoneColor(normalized);
}

function applyPreset(preset: PaintPreset): void {
  const patch: Partial<PaintConfig> = { ...preset.paint };
  if (paintTab.value === 'logo') patch.activeZone = 'logo';
  appStore.setPaint(patch);
  syncHexDraft();
  showToast(`已应用预设「${preset.name}」`, 'success');
}

function presetActive(preset: PaintPreset): boolean {
  return presetMatches(paint.value, preset);
}

function applySplitMode(mode: SplitMode): void {
  appStore.setPaint({ splitMode: mode });
}

function sliderDisabled(key: PaintSliderKey): boolean {
  return isSliderDisabled(paint.value.splitMode, key);
}

function sliderOutput(key: PaintSliderKey): string {
  return formatSliderOutput(key, paint.value[key]);
}

function onSliderInput(key: PaintSliderKey, value: number): void {
  const patch = buildSliderPatch(paint.value.splitMode, key, value);
  if (!patch) return;
  appStore.setPaint(patch);
}

function applyMaterial(material: PaintMaterial): void {
  appStore.setPaint({ material });
}

function applyFinish(finish: PaintFinish): void {
  appStore.setPaint({ finish });
}

function swapPrimarySecondary(): void {
  appStore.swapPrimarySecondary();
  syncHexDraft();
  showToast('主色与副色已交换', 'info');
}

function resetPaint(): void {
  appStore.resetPaint();
  syncHexDraft();
  showToast('涂装已重置为出厂设置', 'info');
}

function onSaveNameInput(raw: string): void {
  saveName.value = raw.slice(0, 40);
}

function savePaintBuild(): void {
  const name = resolveBuildName(saveName.value, frameName.value);
  const saved = appStore.saveBuild(name);
  saveName.value = '';
  showToast(`方案「${saved.name}」已保存到本地车库`, 'success');
}
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  /* H5 tabBar 50px + 导航栏 44px 由 uni-app 注入 --window-bottom/--window-top：按可视区定高，避免底部内容被 tabBar 遮挡 */
  height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
  background: var(--lb-bg);
}

.stage {
  flex: none;
  position: relative;
  height: 42vh;
  min-height: 280px;
  background: radial-gradient(ellipse at center, #171221 0%, var(--lb-surface-0) 100%);
}

.stage-inner {
  width: 100%;
  height: 100%;
}

.stage-spec-card {
  position: absolute;
  left: 24rpx;
  right: 24rpx;
  bottom: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  padding: 12rpx 16rpx;
  background: var(--lb-glass);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  backdrop-filter: blur(8px);
  box-shadow: var(--lb-e2);
  pointer-events: none;
}

.stage-spec-label {
  font-size: 20rpx;
  color: var(--lb-text-2);
  letter-spacing: 2rpx;
}

.stage-spec-value {
  font-size: 26rpx;
  font-weight: 700;
  color: var(--lb-text);
  line-height: 1.3;
}

.stage-spec-colors {
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-family: var(--lb-font-mono);
}

.panel {
  flex: 1;
  min-height: 0;
  padding: 24rpx;
  box-sizing: border-box;
}

.tabs {
  display: flex;
  gap: 8rpx;
  padding: 8rpx;
  margin-bottom: 24rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
}

.tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 64rpx;
  padding: 0 12rpx;
  border-radius: 12rpx;
  background: transparent;
  color: var(--lb-text-2);
  font-size: 24rpx;
  cursor: pointer;
  transition:
    background-color 180ms var(--lb-ease-out),
    color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.tab:hover {
  background: var(--lb-surface-4);
  color: var(--lb-text);
}

.tab:active {
  transform: translateY(1px);
}

.tab:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.tab.active {
  background: var(--lb-selected-bg);
  color: var(--lb-selected-text);
  font-weight: 700;
}

.tab.active:hover {
  background: var(--lb-selected-bg);
  color: var(--lb-selected-text);
}

.section {
  margin-bottom: 32rpx;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 8rpx;
}

.section-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: var(--lb-text);
  margin-bottom: 8rpx;
}

.section-head .section-title {
  margin-bottom: 0;
}

.section-sub {
  display: block;
  font-size: 22rpx;
  color: var(--lb-text-2);
  margin-bottom: 16rpx;
  line-height: 1.5;
}

.section-note {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.preset-chip {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 12rpx 24rpx;
  border-radius: 999rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  color: var(--lb-text);
  font-size: 24rpx;
  cursor: pointer;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.preset-chip:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
  transform: translateY(-1px);
}

.preset-chip:active {
  transform: translateY(1px);
}

.preset-chip:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.preset-chip.active {
  border-color: var(--lb-brand);
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
}

.preset-dot {
  flex: none;
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  border: 1rpx solid var(--lb-line-strong);
}

.chip-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 64rpx;
  padding: 0 20rpx;
  box-sizing: border-box;
  border-radius: 12rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  color: var(--lb-text);
  font-size: 24rpx;
  cursor: pointer;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.chip-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.chip-btn:active {
  transform: translateY(1px);
}

.chip-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.zone-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.zone-btn {
  flex: 1 1 150rpx;
  display: flex;
  align-items: center;
  gap: 10rpx;
  min-height: 80rpx;
  padding: 16rpx;
  box-sizing: border-box;
  border-radius: 12rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  color: var(--lb-text);
  font-size: 24rpx;
  cursor: pointer;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out),
    opacity 180ms var(--lb-ease-out);
}

.zone-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.zone-btn:active {
  transform: translateY(1px);
}

.zone-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.zone-btn.active {
  border-color: var(--lb-brand);
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
}

.zone-btn.is-disabled {
  opacity: .45;
  cursor: not-allowed;
}

.zone-dot {
  flex: none;
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  border: 1rpx solid var(--lb-line-strong);
  box-shadow: var(--lb-e1);
}

.zone-name {
  font-size: 24rpx;
  color: var(--lb-text);
}

.zone-btn.active .zone-name {
  font-weight: 700;
}

.zone-hex {
  margin-left: auto;
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-family: var(--lb-font-mono);
}

.color-input-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 8rpx;
}

.hex-apply {
  flex: none;
  min-height: 80rpx;
}

.color-picker-wrap {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}

.color-picker-label {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.hex-hint {
  display: block;
  font-size: 22rpx;
  color: var(--lb-danger);
  margin-bottom: 12rpx;
  line-height: 1.4;
}

.swatch-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.swatch {
  width: 150rpx;
  min-height: 110rpx;
  border-radius: 12rpx;
  border: 2rpx solid var(--lb-line);
  display: flex;
  align-items: flex-end;
  padding: 8rpx;
  box-sizing: border-box;
  cursor: pointer;
  transition:
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.swatch:hover {
  border-color: var(--lb-line-strong);
  transform: translateY(-1px);
}

.swatch:active {
  transform: translateY(1px);
}

.swatch:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.swatch.active {
  border-color: var(--lb-brand);
  box-shadow: var(--lb-e1), inset 0 0 0 2rpx var(--lb-brand);
}

/* 色卡名：不透明深底承载，深底上 --lb-text 对比度约 16:1，浅色色卡（#F2F0E9 等）同样可读 */
.swatch-name {
  font-size: 20rpx;
  line-height: 1.3;
  color: var(--lb-text);
  background: #0a0a0d;
  padding: 2rpx 8rpx;
  border-radius: 4px;
}

.paint-panel {
  margin: 0;
}

.option-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.option-btn {
  flex: 1 1 140rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 72rpx;
  padding: 0 16rpx;
  box-sizing: border-box;
  border-radius: 12rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  color: var(--lb-text);
  font-size: 24rpx;
  cursor: pointer;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.option-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.option-btn:active {
  transform: translateY(1px);
}

.option-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.option-btn.active {
  background: var(--lb-surface-4);
  border-color: var(--lb-brand);
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
  font-weight: 700;
}

.range-control {
  margin-bottom: 20rpx;
  padding: 16rpx 20rpx;
  border-radius: 12rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  transition:
    opacity 180ms var(--lb-ease-out),
    background-color 180ms var(--lb-ease-out);
}

.range-control.is-disabled {
  opacity: .45;
}

.slider-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 0 0 4rpx;
}

.slider-label {
  font-size: 24rpx;
  color: var(--lb-text-2);
}

.slider-value {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.logo-chip {
  width: 72rpx;
  height: 40rpx;
  border-radius: 12rpx;
  border: 1rpx solid var(--lb-line-strong);
  box-shadow: var(--lb-e1);
}

.logo-desc {
  display: block;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--lb-text-2);
  margin: 8rpx 0 20rpx;
}

.save-section {
  padding-top: 8rpx;
}

.save-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 16rpx;
}

.primary-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 80rpx;
  padding: 0 28rpx;
  box-sizing: border-box;
  border-radius: 12rpx;
  background: var(--lb-selected-bg);
  color: var(--lb-selected-text);
  font-size: 24rpx;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out),
    opacity 180ms var(--lb-ease-out);
}

.primary-btn:hover {
  background: var(--lb-selected-bg);
  opacity: .92;
}

.primary-btn:active {
  transform: translateY(1px);
}

.primary-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.ghost-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 72rpx;
  padding: 0 24rpx;
  box-sizing: border-box;
  border-radius: 12rpx;
  background: transparent;
  border: 1rpx solid var(--lb-line-strong);
  color: var(--lb-text);
  font-size: 24rpx;
  cursor: pointer;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.ghost-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.ghost-btn:active {
  transform: translateY(1px);
}

.ghost-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.reset-btn {
  flex: none;
  border-color: var(--lb-brand);
}

.action-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.save-hint {
  margin-bottom: 0;
  flex: 1;
  min-width: 0;
}

/* F-NEW-008 撤销 / 重做条（与 workshop 共用历史栈） */
.history-bar {
  display: flex;
  gap: 12rpx;
  margin-bottom: 24rpx;
}

.history-btn {
  flex: 1;
  margin: 0;
}

.history-btn:disabled {
  opacity: .45;
  cursor: not-allowed;
  transform: none;
}

.history-btn:disabled:hover {
  background: var(--lb-surface-3);
  border-color: var(--lb-line);
  transform: none;
}

.history-btn:disabled:active {
  transform: none;
}
</style>
