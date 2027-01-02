<template>
  <view class="page" data-testid="page-workshop">
    <view class="stage">
      <view id="bike-stage" class="stage-inner" data-testid="bike-stage" />
      <!-- F-WORKSHOP-007/008/009 场景工具条：查看模式 / 自动旋转 / 摄影 PNG -->
      <view class="stage-controls" data-testid="stage-controls">
        <view class="view-seg" role="group" aria-label="查看模式" data-testid="view-mode-group">
          <view
            class="seg-btn"
            :class="{ 'is-active': viewMode === 'full' }"
            data-testid="view-mode-full"
            role="button"
            tabindex="0"
            :aria-pressed="viewMode === 'full' ? 'true' : 'false'"
            @click="setViewMode('full')"
            @keydown.enter.prevent="setViewMode('full')"
            @keydown.space.prevent="setViewMode('full')"
          >
            <text class="seg-text">整车</text>
          </view>
          <view
            class="seg-btn"
            :class="{ 'is-active': viewMode === 'exploded' }"
            data-testid="view-mode-exploded"
            role="button"
            tabindex="0"
            :aria-pressed="viewMode === 'exploded' ? 'true' : 'false'"
            @click="setViewMode('exploded')"
            @keydown.enter.prevent="setViewMode('exploded')"
            @keydown.space.prevent="setViewMode('exploded')"
          >
            <text class="seg-text">分解</text>
          </view>
        </view>
        <view
          class="tool-btn"
          :class="{ 'is-active': autoRotate }"
          data-testid="auto-rotate"
          role="button"
          tabindex="0"
          :aria-pressed="autoRotate ? 'true' : 'false'"
          @click="toggleAutoRotate"
          @keydown.enter.prevent="toggleAutoRotate"
          @keydown.space.prevent="toggleAutoRotate"
        >
          <text class="tool-text">{{ autoRotate ? '停止旋转' : '自动旋转' }}</text>
        </view>
        <view
          class="tool-btn"
          data-testid="snapshot-btn"
          role="button"
          tabindex="0"
          @click="takeSnapshot"
          @keydown.enter.prevent="takeSnapshot"
          @keydown.space.prevent="takeSnapshot"
        >
          <text class="tool-text">摄影 PNG</text>
        </view>
      </view>
      <!-- F-WORKSHOP-006 左下角「部件 / 当前套件」标签 -->
      <view class="focus-label" data-testid="focus-label">
        <text id="current-part" class="focus-label-text" data-current-part>{{ focusLabelText }}</text>
      </view>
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

      <!-- F-DATA-003 方案命名输入（workshop 侧；保存与导出都使用该名称） -->
      <view class="name-bar" data-testid="build-name-bar">
        <text class="name-bar-label">方案名称</text>
        <PaintTextField
          data-testid="build-name"
          :value="buildNameDraft"
          :maxlength="40"
          placeholder="为方案起个名字（≤40 字，留空自动命名）"
          aria-label="方案命名"
          @update:value="onBuildNameInput"
        />
      </view>

      <!-- F-NEW-008 撤销 / 重做（上限 30 步；Ctrl/Cmd+Z 与 Ctrl/Cmd+Shift+Z） -->
      <view class="history-bar" role="group" aria-label="撤销重做">
        <button
          class="act-btn hist-btn"
          data-testid="undo-btn"
          :disabled="!canUndo"
          :aria-disabled="canUndo ? 'false' : 'true'"
          aria-label="撤销（Ctrl/Cmd+Z）"
          @click="doUndo"
        >↶ 撤销</button>
        <button
          class="act-btn hist-btn"
          data-testid="redo-btn"
          :disabled="!canRedo"
          :aria-disabled="canRedo ? 'false' : 'true'"
          aria-label="重做（Ctrl/Cmd+Shift+Z）"
          @click="doRedo"
        >↷ 重做</button>
      </view>

      <!-- F-NEW-003 方案导出 / 导入（JSON 往返、规格卡 PNG、文本清单） -->
      <view class="export-bar" role="group" aria-label="方案导出与导入">
        <button class="act-btn export-btn" data-testid="workshop-export-json" @click="exportJson">⬇ 导出 JSON</button>
        <button class="act-btn export-btn" data-testid="workshop-import-json" @click="openImportJson">⬆ 导入 JSON</button>
        <button class="act-btn export-btn" data-testid="workshop-export-card" @click="exportSpecCard">🖼 导出规格卡</button>
        <button class="act-btn export-btn" data-testid="workshop-export-text" @click="exportTextManifest">📋 导出文本清单</button>
      </view>

      <!-- F-NEW-002 组装兼容性检查：error 阻止保存并说明原因；warn 允许保存；合规（无违规）不渲染任何提示 -->
      <text v-if="saveError" class="save-block-hint" data-testid="compat-save-error" role="alert">
        保存被阻止：{{ saveError }}
      </text>
      <CompatibilityPanel :issues="compatibility" />

      <!-- F-NEW-005 角色系统：配置单顶部角色契合度评分与推荐提示（高亮仅视觉，不改配置） -->
      <RoleFitPanel
        :role-id="selectedRole"
        :attributes="summary.attributes"
        :build-state="state"
        @select-role="onSelectRole"
      />

      <view class="summary-card">
        <view class="summary-row">
          <view class="summary-cell" :title="weightTitle" data-testid="summary-weight">
            <text class="summary-label">整车重量</text>
            <text class="summary-value">{{ summary.weight.toFixed(2) }} kg</text>
          </view>
          <view class="summary-cell" :title="priceTitle" data-testid="summary-price">
            <text class="summary-label">参考总价</text>
            <text class="summary-value">¥ {{ summary.price.toLocaleString('zh-CN') }}</text>
          </view>
        </view>
        <!-- F-APP-003 指标悬浮 / 点击明细 -->
        <text class="attr-hint">点击任一维度查看构成与差值来源（重量 / 价格悬停可看部件拆分）</text>
        <view class="attr-list">
          <view
            class="attr-row"
            v-for="key in ATTRIBUTE_KEYS"
            :key="key"
            :class="{ 'is-open': shownAttr === key }"
            data-testid="attr-detail-btn"
            :data-attr-key="key"
            role="button"
            tabindex="0"
            :aria-expanded="shownAttr === key ? 'true' : 'false'"
            :aria-label="`${ATTRIBUTE_LABELS[key]}指标明细`"
            @click="toggleAttr(key)"
            @mouseenter="onAttrHover(key)"
            @mouseleave="onAttrLeave(key)"
            @keydown.enter.prevent="toggleAttr(key)"
            @keydown.space.prevent="toggleAttr(key)"
          >
            <text class="attr-name">{{ ATTRIBUTE_LABELS[key] }}</text>
            <view class="attr-bar">
              <view class="attr-bar-fill" :style="{ width: summary.attributes[key] + '%' }" />
            </view>
            <text class="attr-delta">{{ formatDelta(summary.compareAttributes[key]) }}</text>
          </view>
        </view>
        <view
          v-if="attrDetail"
          class="attr-detail"
          data-testid="attr-detail-panel"
          :data-attr-key="attrDetail.key"
          role="region"
          :aria-label="`${attrDetail.label}指标明细`"
        >
          <view class="attr-detail-head">
            <text class="attr-detail-title">{{ attrDetail.label }} · 当前 {{ attrDetail.current }}</text>
            <text class="attr-detail-delta">相对默认 {{ attrDetail.delta }}</text>
          </view>
          <view class="attr-detail-parts">
            <text class="attr-detail-part">车架 {{ attrDetail.parts.frame }}</text>
            <text class="attr-detail-part">前轮 {{ attrDetail.parts.frontWheel }}</text>
            <text class="attr-detail-part">后轮 {{ attrDetail.parts.rearWheel }}</text>
            <text class="attr-detail-part">套件 {{ attrDetail.parts.groupset }}</text>
          </view>
          <text class="attr-detail-note">
            构成：车架基础分 + 前/后轮组与套件相对 80 分的加权修正，结果限制在 40–100。
          </text>
          <text class="attr-detail-note">
            差值来源：当前 {{ attrDetail.current }} · 默认装车基准 {{ attrDetail.baseline }} · 相对差值 {{ attrDetail.delta }}。
          </text>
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

      <!-- F-WORKSHOP-005 齿比实验室 -->
      <view class="section" data-testid="gear-lab">
        <text class="section-title">齿比实验室</text>
        <view class="gear-demo-row">
          <view
            class="gear-demo"
            :class="{ 'is-open': gearOpen }"
            data-testid="gear-demo"
            role="button"
            tabindex="0"
            aria-controls="gear-strip"
            :aria-expanded="gearOpen ? 'true' : 'false'"
            @click="toggleGearDemo"
            @keydown.enter.prevent="toggleGearDemo"
            @keydown.space.prevent="toggleGearDemo"
          >
            <text class="gear-demo-label">试转档位</text>
            <text class="gear-demo-indicator" data-testid="gear-indicator">
              {{ gearModel.stepLabel }} · {{ gearModel.ring }}×{{ gearModel.cog }}T
            </text>
          </view>
          <text class="gear-demo-hint">{{ summary.groupset.name }} · {{ summary.groupset.crank }} / {{ summary.groupset.cassette }}</text>
        </view>
        <view v-show="gearOpen" id="gear-strip" class="gear-strip" data-testid="gear-strip">
          <view class="gear-strip-top">
            <text class="gear-strip-title">当前档位 {{ gearModel.stepLabel }}</text>
            <view class="gear-shift">
              <view
                class="gear-shift-btn"
                data-testid="gear-down"
                role="button"
                tabindex="0"
                aria-label="降一档"
                @click="shiftGear(-1)"
                @keydown.enter.prevent="shiftGear(-1)"
                @keydown.space.prevent="shiftGear(-1)"
              >
                <text class="gear-shift-text">− 降档</text>
              </view>
              <text class="gear-step-value" data-testid="gear-step">{{ gearModel.stepLabel }}</text>
              <view
                class="gear-shift-btn"
                data-testid="gear-up"
                role="button"
                tabindex="0"
                aria-label="升一档"
                @click="shiftGear(1)"
                @keydown.enter.prevent="shiftGear(1)"
                @keydown.space.prevent="shiftGear(1)"
              >
                <text class="gear-shift-text">升档 +</text>
              </view>
            </view>
          </view>
          <view class="gear-stats">
            <view class="gear-stat">
              <text class="gear-stat-label">牙盘</text>
              <text class="gear-stat-value" data-testid="gear-ring">{{ gearModel.ring }}T</text>
            </view>
            <view class="gear-stat">
              <text class="gear-stat-label">飞轮</text>
              <text class="gear-stat-value" data-testid="gear-cog">{{ gearModel.cog }}T</text>
            </view>
            <view class="gear-stat">
              <text class="gear-stat-label">齿比</text>
              <text class="gear-stat-value" data-testid="gear-ratio">{{ gearModel.ratio.toFixed(2) }}</text>
            </view>
          </view>
          <view class="gear-bar" data-testid="gear-bar-track">
            <view class="gear-bar-fill" data-testid="gear-bar" :style="{ width: gearModel.percent + '%' }" />
          </view>
          <view class="gear-range">
            <text class="gear-range-item">
              最小传动比 <text class="gear-range-value" data-testid="gear-min">{{ gearModel.minRatio.toFixed(2) }}</text>
            </text>
            <text class="gear-range-item">
              最大传动比 <text class="gear-range-value" data-testid="gear-max">{{ gearModel.maxRatio.toFixed(2) }}</text>
            </text>
          </view>
          <text class="gear-note">
            牙盘 {{ gearModel.chainrings.map((n) => `${n}T`).join(' / ') }} · 飞轮 {{ gearModel.cogs.map((n) => `${n}T`).join(' / ') }}。
            规格解析自当前套件，切换套件即时重算；前 6 档大牙盘、后 6 档小牙盘。
          </text>
        </view>
      </view>

      <!-- F-WORKSHOP-006 部件聚焦 -->
      <view class="section" data-testid="focus-panel">
        <text class="section-title">部件聚焦</text>
        <view class="focus-grid">
          <view
            v-for="item in FOCUS_BUTTONS"
            :key="item.key"
            class="focus-btn"
            :class="{ 'is-active': focusKey === item.key }"
            :data-testid="`focus-btn-${item.key}`"
            :data-focus-part="item.part"
            role="button"
            tabindex="0"
            :aria-pressed="focusKey === item.key ? 'true' : 'false'"
            @click="focusPart(item.part, item.key)"
            @keydown.enter.prevent="focusPart(item.part, item.key)"
            @keydown.space.prevent="focusPart(item.part, item.key)"
          >
            <text class="focus-btn-text">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <!-- F-DATA-001 本地车库 -->
      <view class="section">
        <text class="section-title">本地车库（{{ garage.length }}）</text>
        <!-- F-NEW-010 车库管理增强 + F-NEW-009 粘贴导入入口 -->
        <view class="garage-toolbar" data-testid="garage-toolbar">
          <view class="garage-tool-grid">
            <view class="garage-tool-field">
              <text class="garage-tool-label">排序</text>
              <WorkshopGarageSelect
                data-testid="garage-sort"
                aria-label="车库排序方式"
                :value="garageSort"
                :options="GARAGE_SORT_OPTIONS"
                @update:value="onGarageSortChange"
              />
            </view>
            <view class="garage-tool-field">
              <text class="garage-tool-label">车架筛选</text>
              <WorkshopGarageSelect
                data-testid="garage-filter"
                aria-label="按车架筛选车库"
                :value="garageFilter"
                :options="garageFrameOptions"
                @update:value="onGarageFilterChange"
              />
            </view>
          </view>
          <view class="garage-tool-actions">
            <button
              class="garage-btn garage-paste-btn"
              data-testid="share-import-open"
              aria-label="粘贴分享链接导入方案"
              @click="openShareImport"
            >📋 粘贴导入分享链接</button>
          </view>
        </view>
        <view v-if="garage.length === 0" class="garage-empty">
          <text class="garage-empty-text">暂无已保存方案，点击「保存车库」留存当前装配。</text>
        </view>
        <view v-else-if="visibleGarage.length === 0" class="garage-empty" data-testid="garage-empty-filtered">
          <text class="garage-empty-text">当前筛选条件下没有方案，可切换「全部车架」查看。</text>
        </view>
        <view v-for="item in visibleGarage" :key="item.id" class="garage-item" data-testid="garage-item">
          <view class="garage-info">
            <view v-if="renamingId === item.id" class="garage-rename-row">
              <PaintTextField
                data-testid="garage-rename-input"
                aria-label="重命名方案"
                :value="renameDraft"
                :maxlength="40"
                placeholder="输入新名称（≤40 字）"
                @update:value="onRenameInput"
                @commit="commitRename(item.id)"
              />
              <button
                class="garage-btn garage-btn-primary"
                data-testid="garage-rename-save"
                aria-label="保存方案名称"
                @click="commitRename(item.id)"
              >保存</button>
            </view>
            <text v-else class="garage-name" data-testid="garage-name">{{ item.name }}</text>
            <text class="garage-frame" data-testid="garage-frame">{{ garageFrameLabel(item.state.frameId) }}</text>
            <text class="garage-role" data-testid="garage-role" :data-role-id="item.roleId || ''">{{ savedRoleLabel(item) }}</text>
            <text class="garage-time" data-testid="garage-time">{{ formatSavedAt(item.savedAt) }}</text>
            <text
              v-if="garageMarks[item.id]"
              class="garage-mark"
              :class="{ error: garageMarks[item.id] === '含错误' }"
              data-testid="garage-compat-mark"
            >{{ garageMarks[item.id] }}</text>
          </view>
          <view class="garage-ops">
            <button
              v-if="renamingId !== item.id"
              class="garage-btn"
              data-testid="garage-rename"
              aria-label="重命名方案"
              @click="startRename(item)"
            >重命名</button>
            <button class="garage-btn" data-testid="garage-load" @click="loadGarage(item.id)">载入</button>
            <template v-if="pendingDeleteId === item.id">
              <button
                class="garage-btn danger"
                data-testid="garage-delete-confirm"
                aria-label="确认删除方案"
                @click="confirmDelete(item.id)"
              >确认删除</button>
              <button
                class="garage-btn"
                data-testid="garage-delete-cancel"
                aria-label="取消删除"
                @click="cancelDelete"
              >取消</button>
            </template>
            <button
              v-else
              class="garage-btn danger"
              data-testid="garage-delete"
              aria-label="删除方案"
              @click="askDelete(item.id)"
            >删除</button>
          </view>
        </view>
      </view>
    </scroll-view>
    <!-- F-NEW-003 JSON 导出 / 导入弹窗 -->
    <view v-if="jsonOpen" class="modal-mask" data-testid="workshop-json-modal" @click.self="closeJsonPanel">
      <view class="modal-card" role="dialog" aria-modal="true" aria-label="方案 JSON 导入导出">
        <text class="modal-title">{{ jsonMode === 'export' ? '导出方案 JSON' : '导入方案 JSON' }}</text>
        <text v-if="jsonMode === 'export'" class="modal-sub">已复制到剪贴板；下方为完整方案 JSON（含四部件与涂装完整配置），也可手动复制保存为 .json 文件。</text>
        <text v-else class="modal-sub">粘贴导出的方案 JSON（也兼容裸 BuildState），校验通过后完整还原当前配置并记为一步撤销。</text>
        <WorkshopExportTextarea
          data-testid="workshop-json-textarea"
          aria-label="方案 JSON 内容"
          :value="jsonDraft"
          :rows="8"
          :readonly="jsonMode === 'export'"
          placeholder="在此粘贴方案 JSON…"
          @update:value="onJsonDraftInput"
        />
        <text v-if="jsonError" class="modal-error" data-testid="workshop-json-error" role="alert">{{ jsonError }}</text>
        <view class="modal-actions">
          <button class="modal-btn" data-testid="workshop-json-cancel" @click="closeJsonPanel">关闭</button>
          <button
            v-if="jsonMode === 'export'"
            class="modal-btn primary"
            data-testid="workshop-export-json-copy"
            @click="copyJsonDraft"
          >再次复制</button>
          <button
            v-else
            class="modal-btn primary"
            data-testid="workshop-import-json-apply"
            @click="applyImportJson"
          >导入并还原</button>
        </view>
      </view>
    </view>
    <!-- F-NEW-009 分享链接粘贴导入弹窗 -->
    <view v-if="shareImportOpen" class="modal-mask" data-testid="share-import-modal" @click.self="closeShareImport">
      <view class="modal-card" role="dialog" aria-modal="true" aria-label="粘贴分享链接导入">
        <text class="modal-title">粘贴分享链接导入</text>
        <text class="modal-sub">支持完整链接（含 #b=…）、#b=… 片段或裸 token；校验通过后载入当前配置并保存为车库方案。</text>
        <WorkshopExportTextarea
          data-testid="share-import-input"
          aria-label="分享链接或 token"
          :value="shareImportDraft"
          :rows="4"
          placeholder="粘贴 https://…/#b=… 或 #b=… 或裸 token"
          @update:value="onShareImportInput"
        />
        <text v-if="shareImportError" class="modal-error" data-testid="share-import-error" role="alert">{{ shareImportError }}</text>
        <view class="modal-actions">
          <button class="modal-btn" data-testid="share-import-cancel" @click="closeShareImport">取消</button>
          <button class="modal-btn primary" data-testid="share-import-apply" @click="applyShareImport">导入</button>
        </view>
      </view>
    </view>
    <!-- F-NEW-003 文本清单剪贴板失败时的回退面板 -->
    <view v-if="textFallbackOpen" class="modal-mask" data-testid="workshop-text-modal" @click.self="closeTextFallback">
      <view class="modal-card" role="dialog" aria-modal="true" aria-label="文本清单">
        <text class="modal-title">文本清单</text>
        <text class="modal-sub">自动复制失败，请手动全选下方文本并复制（与当前配置一致）。</text>
        <WorkshopExportTextarea
          data-testid="workshop-text-output"
          aria-label="方案文本清单"
          :value="textFallbackContent"
          :rows="9"
          readonly
          placeholder=""
        />
        <view class="modal-actions">
          <button class="modal-btn primary" data-testid="workshop-text-close" @click="closeTextFallback">关闭</button>
        </view>
      </view>
    </view>
    <LbToast />
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { onHide, onReady, onShow } from '@dcloudio/uni-app';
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
import type {
  AttributeKey,
  BikeController,
  BuildState,
  BuildSummary,
  FocusPart,
  SavedBuild,
  ViewMode
} from '../../lib/types';
import LbToast from '../../components/LbToast.vue';
import CompatibilityPanel from '../../components/CompatibilityPanel.vue';
import RoleFitPanel from '../../components/RoleFitPanel.vue';
import PaintTextField from '../../components/PaintTextField.vue';
import WorkshopExportTextarea from '../../components/WorkshopExportTextarea.vue';
import WorkshopGarageSelect from '../../components/WorkshopGarageSelect.vue';
import { resolveBuildName } from '../../components/paint-rules';
import { showToast } from '../../components/toast';
import { computeGearState, stepGear } from '../../components/WorkshopGear';
import {
  checkCompatibility,
  garageCompatMark,
  saveGate
} from '../../features/compatibility';
import type { CompatibilityIssue } from '../../features/compatibility';
import {
  buildTextManifest,
  copyTextWithFallback,
  exportBuildJson,
  exportSpecCardPng,
  parseBuildExport,
  parseShareImport
} from '../../features/dataExport';
import { appUndoHistory, applyBuildState, handleUndoKeydown } from '../../features/undo';
import {
  ALL_FRAMES_FILTER,
  GARAGE_SORT_OPTIONS,
  availableGarageFrames,
  filterSavedBuilds,
  garageFrameLabel,
  getGarageBuilds,
  installGarageEnhancements,
  isGarageSortMode,
  renameGarageBuild,
  sortSavedBuilds,
  trimBuildName
} from '../../features/garageExtras';
import type { GarageSortMode } from '../../features/garageExtras';
import {
  applyRoleMetaOverlay,
  installRoleFitEnhancements,
  isRoleId,
  recordRoleMetaForBuild,
  savedRoleLabel,
  scoreRoleFit
} from '../../features/roleFit';
import type { RoleId } from '../../features/roleFit';

const state = ref<BuildState>(appStore.getState());
const summary = ref<BuildSummary>(appStore.getSummary());
const garage = ref<SavedBuild[]>(applyRoleMetaOverlay(getGarageBuilds(appStore)));

// ── F-NEW-005 角色系统：选中的角色只存在于页面状态（不写 appStore）；评分随角色/配置实时重算 ──
const selectedRole = ref<RoleId | null>(null);
const roleScore = computed(() => scoreRoleFit(summary.value.attributes, selectedRole.value));

function onSelectRole(roleId: RoleId | null): void {
  selectedRole.value = isRoleId(roleId) ? roleId : null;
}

// ── F-DATA-003 方案命名（workshop 侧）+ F-NEW-003/008/009/010 数据功能状态 ──
const buildNameDraft = ref('');
const canUndo = ref(appUndoHistory.canUndo);
const canRedo = ref(appUndoHistory.canRedo);
const jsonOpen = ref(false);
const jsonMode = ref<'export' | 'import'>('export');
const jsonDraft = ref('');
const jsonError = ref('');
const textFallbackOpen = ref(false);
const textFallbackContent = ref('');
const shareImportOpen = ref(false);
const shareImportDraft = ref('');
const shareImportError = ref('');
const garageSort = ref<GarageSortMode>('time-desc');
const garageFilter = ref<string>(ALL_FRAMES_FILTER);
const renamingId = ref('');
const renameDraft = ref('');
const pendingDeleteId = ref('');

// F-NEW-010：重命名持久化绕行（store 无 rename API）——在 setup 期包装 appStore 实例方法，幂等
installGarageEnhancements(appStore);
// F-NEW-005：角色元数据持久化绕行（包装点同上，保证后续保存不覆盖已写入的 roleId/roleScore）
installRoleFitEnhancements(appStore);
const offHistoryChange = appUndoHistory.onChange(() => {
  canUndo.value = appUndoHistory.canUndo;
  canRedo.value = appUndoHistory.canRedo;
});

const visibleGarage = computed<SavedBuild[]>(() =>
  sortSavedBuilds(filterSavedBuilds(garage.value, garageFilter.value), garageSort.value)
);
const garageFrameOptions = computed(() => availableGarageFrames(garage.value));

// F-WORKSHOP-006 部件聚焦：8 个视角按钮（与旧版 src/ui.ts FOCUS_BUTTONS 一致）
interface FocusButton {
  key: string;
  label: string;
  part: FocusPart;
}
const FOCUS_BUTTONS: readonly FocusButton[] = [
  { key: 'crank', label: '牙盘', part: 'drivetrain' },
  { key: 'frontDerailleur', label: '前拨', part: 'drivetrain' },
  { key: 'cassette', label: '飞轮', part: 'drivetrain' },
  { key: 'rearDerailleur', label: '后拨', part: 'drivetrain' },
  { key: 'shifter', label: '手变', part: 'cockpit' },
  { key: 'paddle', label: '拨片', part: 'cockpit' },
  { key: 'frontBrake', label: '前夹器', part: 'frontWheel' },
  { key: 'rearBrake', label: '后夹器', part: 'rearWheel' }
];

// F-WORKSHOP-007 查看模式（full / exploded；聚焦时为 detail）
const viewMode = ref<ViewMode>('full');
// F-WORKSHOP-006 当前聚焦按钮 key，空串表示未聚焦
const focusKey = ref('');
// F-WORKSHOP-008 自动旋转
const autoRotate = ref(false);
// F-WORKSHOP-005 齿比实验室
const gearOpen = ref(false);
const gear = ref(1);
// F-APP-003 指标明细：activeAttr 为点击锁定项，hoverAttr 为悬停预览项
const activeAttr = ref<AttributeKey | null>(null);
const hoverAttr = ref<AttributeKey | null>(null);

const gearModel = computed(() => computeGearState(summary.value.groupset, gear.value));
const focusedButton = computed(
  () => FOCUS_BUTTONS.find((item) => item.key === focusKey.value) ?? null
);
const focusLabelText = computed(() => {
  const focused = focusedButton.value;
  return focused ? `${focused.label} / ${summary.value.groupset.name}` : summary.value.groupset.name;
});
const shownAttr = computed<AttributeKey | null>(() => activeAttr.value ?? hoverAttr.value);

// F-APP-003 重量 / 价格悬浮明细（F-APP-003 自定义 title：4 个部件 + 合计，换行分隔）
const weightTitle = computed(() => {
  const s = summary.value;
  return [
    `车架 ${s.frame.weight.toFixed(3)} kg`,
    `套件 ${s.groupset.weight.toFixed(3)} kg`,
    `前轮 ${s.frontWheel.weight.toFixed(3)} kg`,
    `后轮 ${s.rearWheel.weight.toFixed(3)} kg`,
    `合计 ${s.weight.toFixed(3)} kg`
  ].join('\n');
});
const priceTitle = computed(() => {
  const s = summary.value;
  return [
    `车架 ¥ ${s.frame.price.toLocaleString('zh-CN')}`,
    `套件 ¥ ${s.groupset.price.toLocaleString('zh-CN')}`,
    `前轮 ¥ ${s.frontWheel.price.toLocaleString('zh-CN')}`,
    `后轮 ¥ ${s.rearWheel.price.toLocaleString('zh-CN')}`,
    `合计 ¥ ${s.price.toLocaleString('zh-CN')}`
  ].join('\n');
});

// F-APP-003 五维明细：全部取自 BuildSummary（attributes / compareAttributes / 四部件 attributes）
const attrDetail = computed(() => {
  const key = shownAttr.value;
  if (!key) return null;
  const s = summary.value;
  const delta = s.compareAttributes[key];
  const value = s.attributes[key];
  return {
    key,
    label: ATTRIBUTE_LABELS[key],
    current: formatScore(value),
    delta: formatDelta(delta),
    baseline: formatScore(value - delta),
    parts: {
      frame: formatScore(s.frame.attributes[key]),
      frontWheel: formatScore(s.frontWheel.attributes[key]),
      rearWheel: formatScore(s.rearWheel.attributes[key]),
      groupset: formatScore(s.groupset.attributes[key])
    }
  };
});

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
  applySceneState();
  unsubscribe = appStore.subscribe((next) => {
    state.value = next;
    summary.value = appStore.getSummary();
    bike?.update(next);
  });
  compatWatchReady = true;
  knownCompatCodes = new Set(compatibility.value.map((issue) => issue.code));
});

// F-APP-003 Esc 收起指标明细
onShow(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleWindowKeydown);
  }
  // 从其它 tab 返回时保证画面回到整车视角（与 onHide 复位双保险）
  resetViewForHide();
});

onHide(() => {
  removeKeydownListener();
  // F-WORKSHOP-007 进入其它 tab 时复位整车视角并清除聚焦态
  resetViewForHide();
});

onUnmounted(() => {
  removeKeydownListener();
  offHistoryChange();
  resetViewForHide();
  unsubscribe?.();
  unsubscribe = null;
  bike?.dispose();
  bike = null;
});

function formatDelta(value: number): string {
  const rounded = Number(value.toFixed(1));
  return rounded > 0 ? `+${rounded}` : `${rounded}`;
}

function formatScore(value: number): string {
  return String(Number(value.toFixed(1)));
}

// ── F-WORKSHOP-005 齿比实验室 ──
function toggleGearDemo(): void {
  gearOpen.value = !gearOpen.value;
}

function shiftGear(delta: number): void {
  gear.value = stepGear(gear.value, delta);
}

// ── F-WORKSHOP-006/007/008/009 场景交互 ──
/** 同步本地视图状态到场景（仅 onReady 初始化时调用） */
function applySceneState(): void {
  if (!bike) return;
  const focused = focusedButton.value;
  if (focused) {
    // 场景层 setViewMode 会重设相机 tween：先切 detail 再 focus，保证最终落到部件视角
    bike.setViewMode('detail');
    bike.focus(focused.part);
  } else {
    bike.setViewMode(viewMode.value === 'exploded' ? 'exploded' : 'full');
  }
  bike.setAutoRotate(autoRotate.value);
}

function focusPart(part: FocusPart, key: string): void {
  focusKey.value = key;
  viewMode.value = 'detail';
  if (!bike) return;
  // 场景层 setViewMode('detail') 会把相机 tween 重置到默认 detail 位姿，
  // 所以必须先切模式、再调用 focus(part)，最终相机才是部件视角。
  bike.setViewMode('detail');
  bike.focus(part);
}

function setViewMode(mode: 'full' | 'exploded'): void {
  viewMode.value = mode;
  focusKey.value = '';
  bike?.setViewMode(mode);
}

function toggleAutoRotate(): void {
  autoRotate.value = !autoRotate.value;
  bike?.setAutoRotate(autoRotate.value);
}

function resetViewForHide(): void {
  viewMode.value = 'full';
  focusKey.value = '';
  activeAttr.value = null;
  hoverAttr.value = null;
  bike?.setViewMode('full');
}

function removeKeydownListener(): void {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleWindowKeydown);
  }
}

function handleWindowKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' || event.key === 'Esc') {
    // F-NEW-003/009：Esc 优先关闭当前弹窗（不改动方案状态）
    if (shareImportOpen.value) {
      closeShareImport();
      return;
    }
    if (jsonOpen.value) {
      closeJsonPanel();
      return;
    }
    if (textFallbackOpen.value) {
      closeTextFallback();
      return;
    }
    activeAttr.value = null;
    hoverAttr.value = null;
    return;
  }
  // F-NEW-008：Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z 重做；输入控件聚焦时内部不拦截
  handleUndoKeydown(event, appUndoHistory);
}

// ── F-APP-003 指标明细交互 ──
function toggleAttr(key: AttributeKey): void {
  hoverAttr.value = null;
  activeAttr.value = activeAttr.value === key ? null : key;
}

function onAttrHover(key: AttributeKey): void {
  // 点击锁定后不再被 hover 覆盖；未锁定时悬停预览当前维度
  if (activeAttr.value === null) hoverAttr.value = key;
}

function onAttrLeave(key: AttributeKey): void {
  if (hoverAttr.value === key) hoverAttr.value = null;
}

// ── F-WORKSHOP-009 摄影 PNG ──
function takeSnapshot(): void {
  let link: HTMLAnchorElement | null = null;
  try {
    const dataUrl = bike?.snapshot();
    if (!dataUrl || !dataUrl.startsWith('data:image/png')) {
      throw new Error('snapshot unavailable');
    }
    if (typeof document === 'undefined') {
      throw new Error('document unavailable');
    }
    link = document.createElement('a');
    link.href = dataUrl;
    link.download = `LOGAN-${summary.value.frame.id}-${Date.now()}.png`;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    showToast('摄影完成', 'success');
  } catch {
    // 失败不产生坏文件：只 toast 提示
    showToast('暂时无法生成摄影图片，请稍后重试', 'warning');
  } finally {
    if (link?.parentNode) link.parentNode.removeChild(link);
  }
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

// ── F-DATA-003 方案命名（workshop 侧，与 paint 的命名输入共用 resolveBuildName 规则） ──
function onBuildNameInput(value: string): void {
  buildNameDraft.value = typeof value === 'string' ? value.slice(0, 40) : '';
}

/** 当前导出/保存使用的方案名：trim + 截断 40，空则回退「<车名> 定制方案」 */
function currentBuildName(): string {
  return resolveBuildName(buildNameDraft.value, summary.value.frame.name);
}

// ── F-NEW-008 撤销 / 重做 ──
function syncHistoryButtons(): void {
  canUndo.value = appUndoHistory.canUndo;
  canRedo.value = appUndoHistory.canRedo;
}

function doUndo(): void {
  const label = appUndoHistory.undoLabel;
  if (!appUndoHistory.undo()) {
    syncHistoryButtons();
    showToast('没有可撤销的操作', 'warning');
    return;
  }
  syncHistoryButtons();
  showToast(`已撤销：${label ?? '调整方案'}`, 'success');
}

function doRedo(): void {
  const label = appUndoHistory.redoLabel;
  if (!appUndoHistory.redo()) {
    syncHistoryButtons();
    showToast('没有可重做的操作', 'warning');
    return;
  }
  syncHistoryButtons();
  showToast(`已重做：${label ?? '调整方案'}`, 'success');
}

// ── F-NEW-003 方案导出 / 导入 ──
async function exportJson(): Promise<void> {
  try {
    const text = exportBuildJson({ state: appStore.getState(), name: currentBuildName() });
    jsonDraft.value = text;
    jsonError.value = '';
    jsonMode.value = 'export';
    jsonOpen.value = true;
    const copied = await copyTextWithFallback(text);
    if (copied) {
      showToast('方案 JSON 已复制到剪贴板', 'success');
    } else {
      showToast('方案 JSON 已生成，请在弹窗中手动复制', 'warning');
    }
  } catch {
    // 导出失败不产生半文件：只 toast 提示
    showToast('导出方案 JSON 失败，请稍后重试', 'warning');
  }
}

async function copyJsonDraft(): Promise<void> {
  const copied = await copyTextWithFallback(jsonDraft.value);
  if (copied) showToast('方案 JSON 已复制到剪贴板', 'success');
  else showToast('复制失败，请手动全选文本复制', 'warning');
}

function openImportJson(): void {
  jsonMode.value = 'import';
  jsonDraft.value = '';
  jsonError.value = '';
  jsonOpen.value = true;
}

function closeJsonPanel(): void {
  jsonOpen.value = false;
  jsonError.value = '';
}

function onJsonDraftInput(value: string): void {
  jsonDraft.value = value;
  if (jsonError.value) jsonError.value = '';
}

function applyImportJson(): void {
  const result = parseBuildExport(jsonDraft.value);
  if (!result.ok) {
    // F-NEW-009/003：无效时仅行内报错，不改变当前配置
    jsonError.value = result.error;
    return;
  }
  jsonError.value = '';
  appUndoHistory.runAsStep('JSON 导入', () => {
    applyBuildState(appStore, result.state);
  });
  syncHistoryButtons();
  jsonOpen.value = false;
  showToast(`已还原方案「${result.name}」`, 'success');
}

function exportSpecCard(): void {
  try {
    exportSpecCardPng({
      name: currentBuildName(),
      state: appStore.getState(),
      summary: summary.value
    });
    showToast('规格卡 PNG 已生成并开始下载', 'success');
  } catch {
    // 失败不产生坏文件：只 toast 提示
    showToast('暂时无法生成规格卡 PNG，请稍后重试', 'warning');
  }
}

async function exportTextManifest(): Promise<void> {
  try {
    const text = buildTextManifest({
      name: currentBuildName(),
      state: appStore.getState(),
      summary: summary.value
    });
    const copied = await copyTextWithFallback(text);
    if (copied) {
      showToast('文本清单已复制到剪贴板', 'success');
      return;
    }
    // 回退：打开只读文本面板供手动全选复制
    textFallbackContent.value = text;
    textFallbackOpen.value = true;
    showToast('自动复制失败，已打开文本清单供手动复制', 'warning');
  } catch {
    showToast('生成文本清单失败，请稍后重试', 'warning');
  }
}

function closeTextFallback(): void {
  textFallbackOpen.value = false;
}

// ── F-NEW-009 分享链接粘贴导入 ──
function openShareImport(): void {
  shareImportDraft.value = '';
  shareImportError.value = '';
  shareImportOpen.value = true;
}

function closeShareImport(): void {
  shareImportOpen.value = false;
  shareImportError.value = '';
}

function onShareImportInput(value: string): void {
  shareImportDraft.value = value;
  if (shareImportError.value) shareImportError.value = '';
}

function applyShareImport(): void {
  const result = parseShareImport(shareImportDraft.value);
  if (!result.ok) {
    // 无效：行内报错，不改变当前配置与车库
    shareImportError.value = result.error;
    return;
  }
  shareImportError.value = '';
  const frame = FRAMES.find((item) => item.id === result.state.frameId);
  const shareName = `${frame ? `${frame.brand} ${frame.name}` : '分享'} 分享方案`.slice(0, 40);
  appUndoHistory.runAsStep('分享链接导入', () => {
    applyBuildState(appStore, result.state);
    appStore.saveBuild(shareName);
  });
  refreshGarage();
  syncHistoryButtons();
  shareImportOpen.value = false;
  showToast(`已载入并保存分享方案「${shareName}」`, 'success');
}

// ── F-DATA-001 本地车库 + F-NEW-010 排序 / 筛选 / 行内重命名 / 删除确认 ──
function refreshGarage(): void {
  garage.value = getGarageBuilds(appStore);
  // F-NEW-005：合并本次会话已保存方案的角色元数据（store 内存副本不含 role 字段）
  garage.value = applyRoleMetaOverlay(garage.value);
  if (garageFilter.value !== ALL_FRAMES_FILTER) {
    const stillExists = garage.value.some((item) => item.state.frameId === garageFilter.value);
    if (!stillExists) garageFilter.value = ALL_FRAMES_FILTER;
  }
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
  const saved = appStore.saveBuild(currentBuildName());
  // F-NEW-005：把角色与评分快照写入本次保存方案（未选角色时不写字段，旧记录/新记录均显示「—」）
  if (selectedRole.value && roleScore.value !== null) {
    recordRoleMetaForBuild(saved.id, selectedRole.value, roleScore.value);
  }
  // F-DATA-003：保存后清空命名输入
  buildNameDraft.value = '';
  refreshGarage();
  if (warns.length > 0) {
    showToast(`已保存「${saved.name}」，含 ${warns.length} 条兼容性警示`, 'warning');
  } else {
    showToast(`已保存「${saved.name}」`, 'success');
  }
}

function loadGarage(id: string): void {
  const exists = garage.value.some((item) => item.id === id);
  const target = exists ? garage.value.find((item) => item.id === id) : undefined;
  let loaded = false;
  if (exists) {
    // F-NEW-008：方案载入记为一步撤销（此前未结算的同步突发先合并成一步）
    appUndoHistory.runAsStep('方案载入', () => {
      loaded = appStore.loadBuild(id);
    });
  }
  if (loaded) {
    // F-NEW-005：载入方案时同步角色快照；旧记录无 roleId → 未选角色（评分显示「—」）
    selectedRole.value = target && isRoleId(target.roleId) ? target.roleId : null;
    refreshGarage();
    syncHistoryButtons();
    showToast('方案已载入', 'success');
  } else {
    refreshGarage();
    showToast('未找到该方案', 'warning');
  }
}

function onGarageSortChange(value: string): void {
  if (isGarageSortMode(value)) garageSort.value = value;
}

function onGarageFilterChange(value: string): void {
  garageFilter.value = value || ALL_FRAMES_FILTER;
}

function startRename(item: SavedBuild): void {
  pendingDeleteId.value = '';
  renamingId.value = item.id;
  renameDraft.value = item.name;
}

function onRenameInput(value: string): void {
  renameDraft.value = typeof value === 'string' ? value.slice(0, 40) : '';
}

/** 行内重命名保存（回车/失焦/保存按钮触发；空名保留原名；经 localStorage 副本写回 + overlay 同步） */
function commitRename(id: string): void {
  if (renamingId.value !== id) return;
  const name = trimBuildName(renameDraft.value);
  if (!name) {
    renamingId.value = '';
    refreshGarage();
    showToast('方案名称不能为空，已保留原名称', 'warning');
    return;
  }
  const outcome = renameGarageBuild(id, name);
  renamingId.value = '';
  refreshGarage();
  if (!outcome.ok) {
    showToast(outcome.error ?? '重命名失败，已保留原名称', 'danger');
    return;
  }
  if (outcome.persisted) {
    showToast('方案已重命名', 'success');
  } else {
    showToast('方案已重命名（存储不可用，仅本次会话生效）', 'warning');
  }
}

/** 删除两步确认：第一次点击只进入确认态，不删除 */
function askDelete(id: string): void {
  pendingDeleteId.value = pendingDeleteId.value === id ? '' : id;
  if (renamingId.value && renamingId.value !== id) renamingId.value = '';
}

function cancelDelete(): void {
  pendingDeleteId.value = '';
}

function confirmDelete(id: string): void {
  pendingDeleteId.value = '';
  if (renamingId.value === id) renamingId.value = '';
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
  /* H5 tabBar 50px + 导航栏 44px 由 uni-app 注入 --window-bottom/--window-top：按可视区定高，避免底部内容被 tabBar 遮挡 */
  height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
  background: var(--lb-bg);
}

.stage {
  position: relative;
  overflow: hidden;
  flex: none;
  height: 46vh;
  min-height: 300px;
  background: radial-gradient(ellipse at center, #171221 0%, var(--lb-surface-0) 100%);
}

.stage-inner {
  width: 100%;
  height: 100%;
}

/* F-WORKSHOP-007/008/009 场景顶部工具条（不遮挡画布拖拽：容器透传，按钮可点） */
.stage-controls {
  position: absolute;
  top: 16rpx;
  left: 16rpx;
  right: 16rpx;
  z-index: 3;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 12rpx;
  pointer-events: none;
}

.stage-controls > * {
  pointer-events: auto;
}

.view-seg {
  display: flex;
  align-items: center;
  gap: 4rpx;
  padding: 4rpx;
  background: var(--lb-glass);
  border: 1rpx solid var(--lb-line);
  border-radius: 999rpx;
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  box-shadow: var(--lb-e1);
}

.seg-btn {
  padding: 10rpx 22rpx;
  border-radius: 999rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.seg-btn:hover {
  background: var(--lb-surface-4);
}

.seg-btn:active {
  transform: scale(.96);
}

.seg-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.seg-btn.is-active {
  background: var(--lb-selected-bg);
}

.seg-text {
  font-size: 22rpx;
  line-height: 1.4;
  color: var(--lb-text-2);
}

.seg-btn.is-active .seg-text {
  color: var(--lb-selected-text);
  font-weight: 700;
}

.tool-btn {
  padding: 12rpx 24rpx;
  background: var(--lb-glass);
  border: 1rpx solid var(--lb-line);
  border-radius: 999rpx;
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  box-shadow: var(--lb-e1);
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.tool-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.tool-btn:active {
  transform: scale(.96);
}

.tool-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.tool-btn.is-active {
  background: rgba(224, 52, 43, .26);
  border-color: var(--lb-brand);
}

.tool-text {
  font-size: 22rpx;
  line-height: 1.4;
  color: var(--lb-text);
}

/* F-WORKSHOP-006 左下角「部件 / 当前套件」标签 */
.focus-label {
  position: absolute;
  left: 20rpx;
  bottom: 16rpx;
  z-index: 3;
  max-width: 82%;
  padding: 8rpx 18rpx;
  background: var(--lb-glass);
  border: 1rpx solid var(--lb-line);
  border-radius: 999rpx;
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  box-shadow: var(--lb-e1);
  pointer-events: none;
}

.focus-label-text {
  font-size: 21rpx;
  line-height: 1.4;
  color: var(--lb-text);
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

.attr-hint {
  display: block;
  margin-bottom: 12rpx;
  font-size: 20rpx;
  line-height: 1.5;
  color: var(--lb-text-2);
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
  padding: 8rpx 10rpx;
  border-radius: 8rpx;
  cursor: pointer;
  transition:
    background-color 120ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.attr-row:hover {
  background: var(--lb-surface-3);
}

.attr-row:active {
  background: var(--lb-surface-4);
}

.attr-row:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.attr-row.is-open {
  background: var(--lb-surface-3);
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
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

.attr-detail {
  margin-top: 14rpx;
  padding: 16rpx 18rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-left: 4rpx solid var(--lb-brand);
  border-radius: 12rpx;
}

.attr-detail-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8rpx 16rpx;
  margin-bottom: 12rpx;
}

.attr-detail-title {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.attr-detail-delta {
  font-size: 21rpx;
  color: var(--lb-warning);
  font-variant-numeric: tabular-nums;
}

.attr-detail-parts {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 20rpx;
  margin-bottom: 10rpx;
}

.attr-detail-part {
  font-size: 21rpx;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.attr-detail-note {
  display: block;
  margin-top: 4rpx;
  font-size: 20rpx;
  line-height: 1.55;
  color: var(--lb-text-2);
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

/* F-WORKSHOP-005 齿比实验室 */
.gear-demo-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 14rpx;
}

.gear-demo {
  flex: none;
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 14rpx 22rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  box-shadow: var(--lb-e1);
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.gear-demo:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.gear-demo:active {
  transform: translateY(1px);
}

.gear-demo:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.gear-demo.is-open {
  border-color: var(--lb-brand);
  background: rgba(224, 52, 43, .14);
}

.gear-demo-label {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.gear-demo-indicator {
  font-size: 21rpx;
  color: var(--lb-warning);
  font-variant-numeric: tabular-nums;
}

.gear-demo-hint {
  flex: 1;
  min-width: 0;
  font-size: 20rpx;
  line-height: 1.5;
  color: var(--lb-text-2);
}

.gear-strip {
  padding: 20rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  box-shadow: var(--lb-e1);
}

.gear-strip-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx 16rpx;
  margin-bottom: 16rpx;
}

.gear-strip-title {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--lb-text);
}

.gear-shift {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.gear-shift-btn {
  padding: 10rpx 20rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.gear-shift-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.gear-shift-btn:active {
  transform: translateY(1px);
}

.gear-shift-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.gear-shift-text {
  font-size: 21rpx;
  line-height: 1.4;
  color: var(--lb-text);
}

.gear-step-value {
  min-width: 96rpx;
  text-align: center;
  font-size: 22rpx;
  font-weight: 700;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.gear-stats {
  display: flex;
  gap: 14rpx;
  margin-bottom: 16rpx;
}

.gear-stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  padding: 12rpx 14rpx;
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
}

.gear-stat-label {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.gear-stat-value {
  font-size: 27rpx;
  font-weight: 700;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.gear-bar {
  height: 12rpx;
  margin-bottom: 14rpx;
  background: var(--lb-surface-4);
  border-radius: 8rpx;
  overflow: hidden;
}

.gear-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--lb-brand), var(--lb-warning));
  border-radius: 8rpx;
  transition: width 180ms var(--lb-ease-out);
}

.gear-range {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8rpx 16rpx;
  margin-bottom: 12rpx;
}

.gear-range-item {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.gear-range-value {
  font-size: 21rpx;
  font-weight: 700;
  color: var(--lb-text);
  font-variant-numeric: tabular-nums;
}

.gear-note {
  display: block;
  font-size: 20rpx;
  line-height: 1.55;
  color: var(--lb-text-2);
}

/* F-WORKSHOP-006 部件聚焦 */
.focus-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.focus-btn {
  width: calc((100% - 36rpx) / 4);
  padding: 16rpx 0;
  text-align: center;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.focus-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.focus-btn:active {
  transform: translateY(1px);
}

.focus-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.focus-btn.is-active {
  border-color: var(--lb-brand);
  background: rgba(224, 52, 43, .16);
  box-shadow: var(--lb-e1), inset 3px 0 0 var(--lb-brand);
}

.focus-btn-text {
  font-size: 23rpx;
  line-height: 1.4;
  color: var(--lb-text);
}

/* ── F-DATA-003 命名输入 + F-NEW-008 撤销重做条 + F-NEW-003 导出条 ── */
.name-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 16rpx;
}

.name-bar-label {
  flex: none;
  font-size: 22rpx;
  font-weight: 600;
  color: var(--lb-text-2);
}

.name-bar .paint-text-input {
  height: 64rpx;
  font-size: 24rpx;
}

.history-bar {
  display: flex;
  gap: 16rpx;
  margin-bottom: 16rpx;
}

.hist-btn {
  flex: 1;
  margin: 0;
  font-size: 24rpx;
  padding: 12rpx 0;
}

.act-btn:disabled {
  opacity: .45;
  cursor: not-allowed;
  transform: none;
}

.act-btn:disabled:hover {
  background: var(--lb-surface-3);
  border-color: var(--lb-line);
  transform: none;
}

.export-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 24rpx;
}

.export-btn {
  flex: 1 1 calc(50% - 12rpx);
  margin: 0;
  font-size: 24rpx;
  padding: 14rpx 0;
}

/* ── F-NEW-010 车库工具条 / 行内重命名 / 删除确认 ── */
.garage-toolbar {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-bottom: 16rpx;
  padding: 16rpx;
  background: var(--lb-surface-2);
  border: 1rpx solid var(--lb-line);
  border-radius: 16rpx;
  box-shadow: var(--lb-e1);
}

.garage-tool-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.garage-tool-field {
  flex: 1 1 240rpx;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.garage-tool-label {
  flex: none;
  font-size: 20rpx;
  color: var(--lb-text-2);
}

.garage-tool-actions {
  display: flex;
  gap: 12rpx;
}

.garage-paste-btn {
  flex: 1;
  margin: 0;
  padding: 12rpx 16rpx;
  font-size: 23rpx;
}

.garage-item {
  align-items: flex-start;
  gap: 12rpx;
}

.garage-info {
  flex: 1;
  min-width: 0;
}

.garage-frame {
  font-size: 20rpx;
  color: var(--lb-text-2);
}

/* F-NEW-005 车库条目角色与评分快照（旧记录无字段时显示「—」） */
.garage-role {
  font-size: 20rpx;
  color: var(--lb-text-2);
  font-variant-numeric: tabular-nums;
}

.garage-rename-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  width: 100%;
}

.garage-rename-row .paint-text-input {
  height: 60rpx;
  font-size: 24rpx;
}

.garage-ops {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10rpx;
  max-width: 58%;
}

.garage-btn-primary {
  background: var(--lb-selected-bg);
  color: var(--lb-selected-text);
  border-color: var(--lb-selected-bg);
  font-weight: 700;
}

.garage-btn-primary:hover {
  background: var(--lb-selected-bg);
  color: var(--lb-selected-text);
  border-color: var(--lb-selected-bg);
}

.garage-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

/* ── F-NEW-003 / F-NEW-009 弹窗 ── */
.modal-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32rpx;
  background: rgba(0, 0, 0, .66);
}

.modal-card {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  width: 100%;
  max-width: 680px;
  max-height: 86vh;
  overflow-y: auto;
  padding: 28rpx;
  background: var(--lb-surface-1);
  border: 1rpx solid var(--lb-line-strong);
  border-radius: 20rpx;
  box-shadow: var(--lb-e3);
}

.modal-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--lb-text);
}

.modal-sub {
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--lb-text-2);
}

.modal-error {
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--lb-danger);
  background: rgba(255, 98, 90, .10);
  border: 1rpx solid rgba(255, 98, 90, .4);
  border-radius: 12rpx;
  padding: 12rpx 16rpx;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12rpx;
}

.modal-btn {
  margin: 0;
  padding: 14rpx 28rpx;
  font-size: 24rpx;
  line-height: 1.4;
  color: var(--lb-text);
  background: var(--lb-surface-3);
  border: 1rpx solid var(--lb-line);
  border-radius: 12rpx;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.modal-btn:hover {
  background: var(--lb-surface-4);
  border-color: var(--lb-line-strong);
}

.modal-btn:active {
  transform: translateY(1px);
}

.modal-btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.modal-btn.primary {
  background: var(--lb-selected-bg);
  color: var(--lb-selected-text);
  border-color: var(--lb-selected-bg);
  font-weight: 700;
}

.modal-btn.primary:hover {
  background: var(--lb-selected-bg);
  color: var(--lb-selected-text);
  border-color: var(--lb-selected-bg);
}
</style>
