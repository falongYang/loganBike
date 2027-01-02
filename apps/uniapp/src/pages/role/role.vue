<template>
  <view class="page" data-testid="page-role">
    <!-- 头图 -->
    <view class="hero">
      <text class="hero-eyebrow">RIDER STUDIO</text>
      <text class="hero-title">角色与骑手形象</text>
      <text class="hero-sub">捏脸、装备与视点偏好，全部保存在本机浏览器；不上传照片或视频。</text>
    </view>

    <!-- 3D 预览 -->
    <view class="card" data-testid="role-preview-card">
      <view class="card-head">
        <text class="card-title">3D 预览</text>
        <text class="card-meta" data-testid="role-preview-current">当前形象 {{ draftName }}</text>
      </view>
      <AvatarPreview
        :avatar="draft"
        :camera-mode="previewMode"
        :rider-prefs="riderPrefs"
        :active="pageVisible && !photoConfirmVisible"
      />
      <view class="mode-row" role="tablist" aria-label="预览视角" data-testid="role-preview-modes">
        <view
          v-for="mode in RIDER_CAMERA_MODES"
          :key="mode"
          class="btn mode-btn"
          :class="{ active: previewMode === mode }"
          role="tab"
          tabindex="0"
          :aria-selected="previewMode === mode ? 'true' : 'false'"
          :data-testid="'role-preview-camera-' + mode"
          :data-camera-mode="mode"
          @click="setPreviewMode(mode)"
          @keydown.enter.prevent="setPreviewMode(mode)"
          @keydown.space.prevent="setPreviewMode(mode)"
        >
          <text>{{ CAMERA_LABELS[mode] }}</text>
        </view>
      </view>
      <text class="section-note">预览使用真实试骑场景（骑手仅在试骑中可见）：跟拍 / 前方 / 第一人称三档由场景相机补间驱动。</text>
    </view>

    <!-- 形象库 -->
    <view class="card" data-testid="role-library-card">
      <view class="card-head">
        <text class="card-title">形象库</text>
        <text class="card-meta" data-testid="role-count" :data-count="avatars.length">{{ avatars.length }} / {{ AVATAR_LIMIT }} 个形象</text>
      </view>

      <view class="btn-row">
        <view class="btn primary" role="button" tabindex="0" data-testid="role-create" @click="createBlankAvatar" @keydown.enter.prevent="createBlankAvatar" @keydown.space.prevent="createBlankAvatar">
          <text>＋ 新建形象</text>
        </view>
        <view class="btn" role="button" tabindex="0" data-testid="role-random" @click="createRandomAvatar" @keydown.enter.prevent="createRandomAvatar" @keydown.space.prevent="createRandomAvatar">
          <text>🎲 随机形象</text>
        </view>
      </view>

      <view class="preset-row" data-testid="role-presets">
        <text class="field-label">预设</text>
        <view class="choice-row">
          <view
            v-for="preset in PRESETS"
            :key="preset.id"
            class="btn"
            :class="{ active: preset.id === editId }"
            role="button"
            tabindex="0"
            :data-testid="'role-preset-' + preset.id.replace('preset-', '')"
            @click="applyPreset(preset)"
            @keydown.enter.prevent="applyPreset(preset)"
            @keydown.space.prevent="applyPreset(preset)"
          >
            <text>{{ preset.name }}</text>
          </view>
        </view>
      </view>

      <view class="avatar-list" role="list" data-testid="role-avatar-list">
        <view
          v-for="item in avatars"
          :key="item.id"
          class="avatar-row"
          :class="{ selected: item.id === editId }"
          role="listitem"
          data-testid="role-avatar-item"
          :data-avatar-id="item.id"
          :data-selected="item.id === editId ? 'true' : 'false'"
          :data-default="item.isDefault ? 'true' : 'false'"
          :data-active="item.id === activeId ? 'true' : 'false'"
        >
          <view class="avatar-row-main">
            <text class="avatar-name">{{ item.name || '未命名形象' }}</text>
            <view class="avatar-meta-row">
              <text v-if="item.isDefault" class="badge badge-default" data-testid="role-avatar-default-badge">默认</text>
              <text v-if="item.id === activeId" class="badge badge-active" data-testid="role-avatar-active-badge">使用中</text>
              <text class="avatar-meta">{{ Math.round(item.body.heightCm) }}cm · {{ HELMET_LABELS[item.gear.helmet] }} · {{ FACE_LABELS[item.head.faceShape] }}</text>
            </view>
          </view>
          <view class="avatar-row-actions">
            <view class="row-action" :class="{ current: item.id === activeId && item.id === editId }" role="button" tabindex="0" data-testid="role-avatar-load" :data-avatar-id="item.id" @click="loadAvatar(item.id)" @keydown.enter.prevent="loadAvatar(item.id)" @keydown.space.prevent="loadAvatar(item.id)">
              <text>载入</text>
            </view>
            <view class="row-action" role="button" tabindex="0" data-testid="role-avatar-rename" :data-avatar-id="item.id" @click="renameAvatar(item.id)" @keydown.enter.prevent="renameAvatar(item.id)" @keydown.space.prevent="renameAvatar(item.id)">
              <text>重命名</text>
            </view>
            <view v-if="!item.isDefault" class="row-action" role="button" tabindex="0" data-testid="role-avatar-default" :data-avatar-id="item.id" @click="setDefaultAvatar(item.id)" @keydown.enter.prevent="setDefaultAvatar(item.id)" @keydown.space.prevent="setDefaultAvatar(item.id)">
              <text>设为默认</text>
            </view>
            <view v-if="!item.isDefault" class="row-action danger" role="button" tabindex="0" data-testid="role-avatar-delete" :data-avatar-id="item.id" @click="deleteAvatar(item.id)" @keydown.enter.prevent="deleteAvatar(item.id)" @keydown.space.prevent="deleteAvatar(item.id)">
              <text>删除</text>
            </view>
          </view>
        </view>
      </view>
      <text class="section-note">默认形象不可删除；删除默认形象前请先把其他形象设为默认。达到 {{ AVATAR_LIMIT }} 个上限时新建会自动淘汰最早的非默认形象并提示。存储键为 logan-cycling-avatars-v1，刷新后自动回读。</text>
    </view>

    <!-- 照片生成形象（需求8：本地启发式管线，仅本机内存处理，不上传不落盘） -->
    <view class="card" data-testid="role-photo-card">
      <view class="card-head">
        <text class="card-title">照片生成形象</text>
        <text class="card-meta">本机估算 · 不上传 · 不落盘</text>
      </view>
      <view class="btn-row">
        <view class="btn" role="button" tabindex="0" data-testid="role-photo-pick" @click="pickPhotoFile" @keydown.enter.prevent="pickPhotoFile" @keydown.space.prevent="pickPhotoFile">
          <text>📷 选择照片</text>
        </view>
        <view class="btn" role="button" tabindex="0" data-testid="role-photo-pick-video" @click="pickVideoFile" @keydown.enter.prevent="pickVideoFile" @keydown.space.prevent="pickVideoFile">
          <text>🎬 选择视频</text>
        </view>
      </view>
      <!-- H5 file input：仅本机内存读取；红线：禁用 uni 系 choose/upload 等一切上传路径 -->
      <text class="section-note" data-testid="role-photo-status">{{ photoStatus }}</text>

      <view v-if="photoConfirmVisible && photoPreviewConfig" class="photo-confirm" data-testid="role-photo-confirm">
        <view class="card-head">
          <text class="card-title">确认预览</text>
          <text class="card-meta">置信度 {{ photoConfidence }}%</text>
        </view>
        <AvatarPreview :avatar="photoPreviewConfig" :camera-mode="'front'" :rider-prefs="null" :active="true" />
        <view class="photo-estimates" data-testid="role-photo-estimates">
          <view v-for="row in photoEstimateRows" :key="row.label" class="photo-estimate-row" data-testid="role-photo-estimate">
            <text class="photo-estimate-label">{{ row.label }}</text>
            <text class="photo-estimate-value">{{ row.value }}</text>
            <text class="photo-estimate-tag">{{ row.tag }}</text>
          </view>
        </view>
        <text class="section-note">这是风格化映射，不是照片复刻；所有估算值可在编辑器手动修正。</text>
        <view class="btn-row">
          <view class="btn primary" role="button" tabindex="0" data-testid="role-photo-confirm-save" @click="savePhotoAvatar" @keydown.enter.prevent="savePhotoAvatar" @keydown.space.prevent="savePhotoAvatar">
            <text>✅ 确认入库</text>
          </view>
          <view class="btn" role="button" tabindex="0" data-testid="role-photo-cancel" @click="cancelPhotoEstimate" @keydown.enter.prevent="cancelPhotoEstimate" @keydown.space.prevent="cancelPhotoEstimate">
            <text>放弃</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 编辑器 -->
    <view class="card" data-testid="role-editor-card">
      <view class="card-head">
        <text class="card-title">形象编辑器</text>
        <text class="card-meta" data-testid="role-editing-name">{{ draftName }}</text>
      </view>

      <view class="field">
        <view class="field-label-row">
          <text class="field-label">名字</text>
          <text class="field-value" data-testid="role-name-count">{{ draft.name.length }} / {{ AVATAR_NAME_MAX }}</text>
        </view>
        <PaintTextField
          :value="draft.name"
          :maxlength="AVATAR_NAME_MAX"
          placeholder="给形象起个名字（最多 24 字）"
          data-testid="role-name"
          @update:value="onNameInput"
          @commit="onNameCommit"
        />
      </view>

      <view class="field">
        <text class="field-label">脸型</text>
        <view class="choice-row" role="group" aria-label="脸型" data-testid="role-face-options">
          <view
            v-for="v in FACE_SHAPES"
            :key="v"
            class="btn chip"
            :class="{ active: draft.head.faceShape === v }"
            role="button"
            tabindex="0"
            :aria-pressed="draft.head.faceShape === v ? 'true' : 'false'"
            :data-testid="'role-face-' + v"
            @click="setFace(v)"
            @keydown.enter.prevent="setFace(v)"
            @keydown.space.prevent="setFace(v)"
          >
            <text>{{ FACE_LABELS[v] }}</text>
          </view>
        </view>
      </view>

      <view class="field">
        <text class="field-label">发型</text>
        <view class="choice-row" role="group" aria-label="发型" data-testid="role-hair-options">
          <view
            v-for="v in HAIR_STYLES"
            :key="v"
            class="btn chip"
            :class="{ active: draft.head.hairStyle === v }"
            role="button"
            tabindex="0"
            :aria-pressed="draft.head.hairStyle === v ? 'true' : 'false'"
            :data-testid="'role-hair-' + v"
            @click="setHairStyle(v)"
            @keydown.enter.prevent="setHairStyle(v)"
            @keydown.space.prevent="setHairStyle(v)"
          >
            <text>{{ HAIR_LABELS[v] }}</text>
          </view>
        </view>
      </view>

      <view class="field">
        <view class="field-label-row">
          <text class="field-label">肤色</text>
          <text class="field-value" data-testid="role-skin-value">{{ draft.head.skinTone }}</text>
        </view>
        <view class="swatch-row" role="group" aria-label="肤色色卡" data-testid="role-skin-swatches">
          <view
            v-for="(hex, index) in SKIN_TONES"
            :key="hex"
            class="swatch"
            :class="{ active: draft.head.skinTone === hex }"
            role="button"
            tabindex="0"
            :style="{ backgroundColor: hex }"
            :aria-label="`肤色 ${hex}`"
            :aria-pressed="draft.head.skinTone === hex ? 'true' : 'false'"
            :data-testid="'role-skin-' + index"
            :data-hex="hex"
            @click="setSkinTone(hex)"
            @keydown.enter.prevent="setSkinTone(hex)"
            @keydown.space.prevent="setSkinTone(hex)"
          />
        </view>
      </view>

      <view class="field">
        <view class="field-label-row">
          <text class="field-label">发色</text>
          <text class="field-value" data-testid="role-haircolor-value">{{ draft.head.hairColor }}</text>
        </view>
        <view class="swatch-row" role="group" aria-label="发色色卡" data-testid="role-haircolor-swatches">
          <view
            v-for="(hex, index) in HAIR_COLORS"
            :key="hex"
            class="swatch"
            :class="{ active: draft.head.hairColor === hex }"
            role="button"
            tabindex="0"
            :style="{ backgroundColor: hex }"
            :aria-label="`发色 ${hex}`"
            :aria-pressed="draft.head.hairColor === hex ? 'true' : 'false'"
            :data-testid="'role-haircolor-' + index"
            :data-hex="hex"
            @click="setHairColor(hex)"
            @keydown.enter.prevent="setHairColor(hex)"
            @keydown.space.prevent="setHairColor(hex)"
          />
        </view>
      </view>

      <view class="divider" />

      <text class="group-title">五官</text>
      <view class="slider-grid">
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">眉毛粗细</text>
            <text class="field-value" data-testid="role-brow-thickness-value">{{ draft.head.brow.thickness }}</text>
          </view>
          <LbSlider :model-value="draft.head.brow.thickness" :min="0" :max="100" :step="1" label="眉毛粗细" data-testid="role-brow-thickness" @update:model-value="(v: number) => setBrow('thickness', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">眉角</text>
            <text class="field-value" data-testid="role-brow-angle-value">{{ draft.head.brow.angle }}°</text>
          </view>
          <LbSlider :model-value="draft.head.brow.angle" :min="ANGLE_MIN" :max="ANGLE_MAX" :step="1" label="眉角" data-testid="role-brow-angle" @update:model-value="(v: number) => setBrow('angle', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">眉位</text>
            <text class="field-value" data-testid="role-brow-height-value">{{ draft.head.brow.height }}</text>
          </view>
          <LbSlider :model-value="draft.head.brow.height" :min="BROW_HEIGHT_MIN" :max="BROW_HEIGHT_MAX" :step="1" label="眉位" data-testid="role-brow-height" @update:model-value="(v: number) => setBrow('height', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">眼睛大小</text>
            <text class="field-value" data-testid="role-eyes-size-value">{{ draft.head.eyes.size }}%</text>
          </view>
          <LbSlider :model-value="draft.head.eyes.size" :min="EYE_SIZE_MIN" :max="EYE_SIZE_MAX" :step="1" label="眼睛大小" data-testid="role-eyes-size" @update:model-value="(v: number) => setEyes('size', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">眼距</text>
            <text class="field-value" data-testid="role-eyes-spacing-value">{{ draft.head.eyes.spacing }}</text>
          </view>
          <LbSlider :model-value="draft.head.eyes.spacing" :min="EYE_SPACING_MIN" :max="EYE_SPACING_MAX" :step="1" label="眼距" data-testid="role-eyes-spacing" @update:model-value="(v: number) => setEyes('spacing', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">眼睑开合</text>
            <text class="field-value" data-testid="role-eyes-lidfold-value">{{ draft.head.eyes.lidFold }}%</text>
          </view>
          <LbSlider :model-value="draft.head.eyes.lidFold" :min="0" :max="100" :step="1" label="眼睑开合" data-testid="role-eyes-lidfold" @update:model-value="(v: number) => setEyes('lidFold', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">鼻宽</text>
            <text class="field-value" data-testid="role-nose-width-value">{{ draft.head.nose.width }}%</text>
          </view>
          <LbSlider :model-value="draft.head.nose.width" :min="0" :max="100" :step="1" label="鼻宽" data-testid="role-nose-width" @update:model-value="(v: number) => setNose('width', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">鼻长</text>
            <text class="field-value" data-testid="role-nose-length-value">{{ draft.head.nose.length }}%</text>
          </view>
          <LbSlider :model-value="draft.head.nose.length" :min="0" :max="100" :step="1" label="鼻长" data-testid="role-nose-length" @update:model-value="(v: number) => setNose('length', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">嘴宽</text>
            <text class="field-value" data-testid="role-mouth-width-value">{{ draft.head.mouth.width }}%</text>
          </view>
          <LbSlider :model-value="draft.head.mouth.width" :min="0" :max="100" :step="1" label="嘴宽" data-testid="role-mouth-width" @update:model-value="(v: number) => setMouth('width', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">嘴角弧度</text>
            <text class="field-value" data-testid="role-mouth-curve-value">{{ draft.head.mouth.curve }}°</text>
          </view>
          <LbSlider :model-value="draft.head.mouth.curve" :min="ANGLE_MIN" :max="ANGLE_MAX" :step="1" label="嘴角弧度" data-testid="role-mouth-curve" @update:model-value="(v: number) => setMouth('curve', v)" />
        </view>
      </view>

      <view class="divider" />

      <text class="group-title">身体</text>
      <view class="slider-grid">
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">身高</text>
            <text class="field-value" data-testid="role-height-value">{{ draft.body.heightCm }} cm</text>
          </view>
          <LbSlider :model-value="draft.body.heightCm" :min="BODY_HEIGHT_MIN" :max="BODY_HEIGHT_MAX" :step="1" label="身高（150–200 厘米）" data-testid="role-height" @update:model-value="setHeight" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">体重指数</text>
            <text class="field-value" data-testid="role-weight-value">{{ draft.body.weightIndex }}</text>
          </view>
          <LbSlider :model-value="draft.body.weightIndex" :min="BODY_WEIGHT_MIN" :max="BODY_WEIGHT_MAX" :step="1" label="体重指数（0–100）" data-testid="role-weight" @update:model-value="setWeightIndex" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">体型 · 纤细</text>
            <text class="field-value" data-testid="role-shape-slim-value">{{ draft.body.bodyShape.slim }}%</text>
          </view>
          <LbSlider :model-value="draft.body.bodyShape.slim" :min="0" :max="100" :step="1" label="体型纤细占比" data-testid="role-shape-slim" @update:model-value="(v: number) => setShape('slim', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">体型 · 健硕</text>
            <text class="field-value" data-testid="role-shape-athletic-value">{{ draft.body.bodyShape.athletic }}%</text>
          </view>
          <LbSlider :model-value="draft.body.bodyShape.athletic" :min="0" :max="100" :step="1" label="体型健硕占比" data-testid="role-shape-athletic" @update:model-value="(v: number) => setShape('athletic', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">体型 · 厚实</text>
            <text class="field-value" data-testid="role-shape-sturdy-value">{{ draft.body.bodyShape.sturdy }}%</text>
          </view>
          <LbSlider :model-value="draft.body.bodyShape.sturdy" :min="0" :max="100" :step="1" label="体型厚实占比" data-testid="role-shape-sturdy" @update:model-value="(v: number) => setShape('sturdy', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">四肢比例 · 臂长</text>
            <text class="field-value" data-testid="role-arm-ratio-value">×{{ draft.body.armRatio.toFixed(2) }}</text>
          </view>
          <LbSlider :model-value="draft.body.armRatio" :min="LIMB_RATIO_MIN" :max="LIMB_RATIO_MAX" :step="0.01" label="臂长比例（0.9–1.1）" data-testid="role-arm-ratio" @update:model-value="(v: number) => setLimb('armRatio', v)" />
        </view>
        <view class="field">
          <view class="field-label-row">
            <text class="field-label">四肢比例 · 腿长</text>
            <text class="field-value" data-testid="role-leg-ratio-value">×{{ draft.body.legRatio.toFixed(2) }}</text>
          </view>
          <LbSlider :model-value="draft.body.legRatio" :min="LIMB_RATIO_MIN" :max="LIMB_RATIO_MAX" :step="0.01" label="腿长比例（0.9–1.1）" data-testid="role-leg-ratio" @update:model-value="(v: number) => setLimb('legRatio', v)" />
        </view>
      </view>
      <text class="section-note">体型三项合计自动保持 100%；身高、体重与四肢比例的越界值由 lib 的 normalizeAvatarConfig 收敛到合法范围。</text>

      <view class="divider" />

      <text class="group-title">装备</text>
      <view class="field">
        <text class="field-label">头盔</text>
        <view class="choice-row" role="group" aria-label="头盔" data-testid="role-helmet-options">
          <view
            v-for="v in HELMET_STYLES"
            :key="v"
            class="btn chip"
            :class="{ active: draft.gear.helmet === v }"
            role="button"
            tabindex="0"
            :aria-pressed="draft.gear.helmet === v ? 'true' : 'false'"
            :data-testid="'role-helmet-' + v"
            @click="setHelmet(v)"
            @keydown.enter.prevent="setHelmet(v)"
            @keydown.space.prevent="setHelmet(v)"
          >
            <text>{{ HELMET_LABELS[v] }}</text>
          </view>
        </view>
      </view>

      <view class="field">
        <text class="field-label">骑行服款式</text>
        <view class="choice-row" role="group" aria-label="骑行服款式" data-testid="role-jersey-options">
          <view
            v-for="v in JERSEY_STYLES"
            :key="v"
            class="btn chip"
            :class="{ active: draft.gear.jersey.style === v }"
            role="button"
            tabindex="0"
            :aria-pressed="draft.gear.jersey.style === v ? 'true' : 'false'"
            :data-testid="'role-jersey-' + v"
            @click="setJerseyStyle(v)"
            @keydown.enter.prevent="setJerseyStyle(v)"
            @keydown.space.prevent="setJerseyStyle(v)"
          >
            <text>{{ JERSEY_LABELS[v] }}</text>
          </view>
        </view>
      </view>

      <view class="field">
        <view class="toggle-row">
          <view class="toggle-copy">
            <text class="field-label">与涂装联动</text>
            <text class="section-note">开启后骑行服主色与点缀色跟随当前整车主色 / 点缀色；关闭后使用下方覆盖色。</text>
          </view>
          <view
            class="toggle"
            :class="{ on: draft.gear.jersey.usePaintLink }"
            role="switch"
            tabindex="0"
            data-testid="role-paint-link"
            :aria-checked="draft.gear.jersey.usePaintLink ? 'true' : 'false'"
            :data-on="draft.gear.jersey.usePaintLink ? 'true' : 'false'"
            aria-label="骑行服与涂装联动"
            @click="togglePaintLink"
            @keydown.enter.prevent="togglePaintLink"
            @keydown.space.prevent="togglePaintLink"
          >
            <view class="toggle-knob" />
          </view>
        </view>
        <view v-if="draft.gear.jersey.usePaintLink" class="link-preview" data-testid="role-paint-link-preview">
          <text class="link-preview-label">当前涂装</text>
          <view class="link-chip">
            <view class="link-dot" :style="{ backgroundColor: paintColors.primary }" />
            <text class="link-hex">主色 {{ paintColors.primary }}</text>
          </view>
          <view class="link-chip">
            <view class="link-dot" :style="{ backgroundColor: paintColors.secondary }" />
            <text class="link-hex">辅色 {{ paintColors.secondary }}</text>
          </view>
          <view class="link-chip">
            <view class="link-dot" :style="{ backgroundColor: paintColors.accent }" />
            <text class="link-hex">点缀 {{ paintColors.accent }}</text>
          </view>
        </view>
        <view v-else class="color-fields" data-testid="role-overrides">
          <view class="color-field">
            <PaintColorField :value="draft.gear.jersey.primaryOverride || '#E9E7E2'" data-testid="role-override-primary" aria-label="骑行服主色覆盖" @update:value="(v: string) => setOverride('primaryOverride', v)" />
            <text class="color-label">主色</text>
          </view>
          <view class="color-field">
            <PaintColorField :value="draft.gear.jersey.secondaryOverride || '#1B1B1F'" data-testid="role-override-secondary" aria-label="骑行服辅色覆盖" @update:value="(v: string) => setOverride('secondaryOverride', v)" />
            <text class="color-label">辅色</text>
          </view>
          <view class="color-field">
            <PaintColorField :value="draft.gear.jersey.accentOverride || '#C8102E'" data-testid="role-override-accent" aria-label="骑行服点缀色覆盖" @update:value="(v: string) => setOverride('accentOverride', v)" />
            <text class="color-label">点缀色</text>
          </view>
        </view>
        <text class="section-note" data-testid="role-paint-link-hint">联动读取整车主色与点缀色；覆盖色仅在关闭联动时生效，并随形象一起保存与分享。</text>
      </view>

      <view class="field">
        <text class="field-label">手套</text>
        <view class="choice-row" role="group" aria-label="手套" data-testid="role-gloves-options">
          <view
            v-for="v in GLOVE_STYLES"
            :key="v"
            class="btn chip"
            :class="{ active: draft.gear.gloves === v }"
            role="button"
            tabindex="0"
            :aria-pressed="draft.gear.gloves === v ? 'true' : 'false'"
            :data-testid="'role-gloves-' + v"
            @click="setGloves(v)"
            @keydown.enter.prevent="setGloves(v)"
            @keydown.space.prevent="setGloves(v)"
          >
            <text>{{ GLOVE_LABELS[v] }}</text>
          </view>
        </view>
      </view>

      <view class="field">
        <text class="field-label">骑行鞋</text>
        <view class="choice-row" role="group" aria-label="骑行鞋" data-testid="role-shoes-options">
          <view
            v-for="v in SHOE_STYLES"
            :key="v"
            class="btn chip"
            :class="{ active: draft.gear.shoes === v }"
            role="button"
            tabindex="0"
            :aria-pressed="draft.gear.shoes === v ? 'true' : 'false'"
            :data-testid="'role-shoes-' + v"
            @click="setShoes(v)"
            @keydown.enter.prevent="setShoes(v)"
            @keydown.space.prevent="setShoes(v)"
          >
            <text>{{ SHOE_LABELS[v] }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 骑手档案与视点偏好 -->
    <view class="card" data-testid="role-rider-card">
      <view class="card-head">
        <text class="card-title">骑手档案与视点偏好</text>
        <text class="card-meta" data-testid="role-rider-count">{{ riders.length }} / {{ RIDER_LIMIT }} 个档案</text>
      </view>
      <view class="btn-row">
        <view class="btn primary" role="button" tabindex="0" data-testid="role-rider-create" @click="createRiderProfile" @keydown.enter.prevent="createRiderProfile" @keydown.space.prevent="createRiderProfile">
          <text>＋ 新建骑手档案</text>
        </view>
      </view>
      <view class="avatar-list" role="list" data-testid="role-rider-list">
        <view
          v-for="rider in riders"
          :key="rider.id"
          class="avatar-row"
          :class="{ selected: currentRider && rider.id === currentRider.id }"
          role="listitem"
          data-testid="role-rider-item"
          :data-rider-id="rider.id"
          :data-current="currentRider && rider.id === currentRider.id ? 'true' : 'false'"
          :data-default="rider.isDefault ? 'true' : 'false'"
        >
          <view class="avatar-row-main">
            <text class="avatar-name">{{ rider.name }}</text>
            <view class="avatar-meta-row">
              <text v-if="rider.isDefault" class="badge badge-default">默认</text>
              <text v-if="currentRider && rider.id === currentRider.id" class="badge badge-active">当前骑手</text>
              <text class="avatar-meta">{{ HANDEDNESS_LABELS[rider.handedness] }}习惯 · {{ POSTURE_LABELS[rider.posture] }} · {{ CAMERA_LABELS[rider.cameraDefault] }}</text>
            </view>
          </view>
          <view class="avatar-row-actions">
            <view class="row-action" :class="{ current: currentRider && rider.id === currentRider.id }" role="button" tabindex="0" data-testid="role-rider-load" :data-rider-id="rider.id" @click="loadRiderProfile(rider.id)" @keydown.enter.prevent="loadRiderProfile(rider.id)" @keydown.space.prevent="loadRiderProfile(rider.id)">
              <text>设为当前</text>
            </view>
            <view class="row-action" role="button" tabindex="0" data-testid="role-rider-rename" :data-rider-id="rider.id" @click="renameRiderProfile(rider.id)" @keydown.enter.prevent="renameRiderProfile(rider.id)" @keydown.space.prevent="renameRiderProfile(rider.id)">
              <text>重命名</text>
            </view>
            <view v-if="!rider.isDefault" class="row-action" role="button" tabindex="0" data-testid="role-rider-default" :data-rider-id="rider.id" @click="setDefaultRiderProfile(rider.id)" @keydown.enter.prevent="setDefaultRiderProfile(rider.id)" @keydown.space.prevent="setDefaultRiderProfile(rider.id)">
              <text>设为默认</text>
            </view>
            <view v-if="riders.length > 1" class="row-action danger" role="button" tabindex="0" data-testid="role-rider-delete" :data-rider-id="rider.id" @click="deleteRiderProfile(rider.id)" @keydown.enter.prevent="deleteRiderProfile(rider.id)" @keydown.space.prevent="deleteRiderProfile(rider.id)">
              <text>删除</text>
            </view>
          </view>
        </view>
      </view>

      <view v-if="currentRider" class="pref-panel" data-testid="role-rider-prefs" :data-rider-id="currentRider.id">
        <text class="group-title">当前骑手 · {{ currentRider.name }} 的视点偏好</text>
        <view class="field">
          <text class="field-label">惯用手</text>
          <view class="choice-row" role="group" aria-label="惯用手">
            <view
              v-for="v in RIDER_HANDEDNESS"
              :key="v"
              class="btn chip"
              :class="{ active: currentRider.handedness === v }"
              role="button"
              tabindex="0"
              :aria-pressed="currentRider.handedness === v ? 'true' : 'false'"
              :data-testid="'role-rider-handedness-' + v"
              @click="updateRiderPreference({ handedness: v })"
              @keydown.enter.prevent="updateRiderPreference({ handedness: v })"
              @keydown.space.prevent="updateRiderPreference({ handedness: v })"
            >
              <text>{{ HANDEDNESS_LABELS[v] }}</text>
            </view>
          </view>
        </view>
        <view class="field">
          <text class="field-label">握把姿态</text>
          <view class="choice-row" role="group" aria-label="握把姿态">
            <view
              v-for="v in RIDER_POSTURES"
              :key="v"
              class="btn chip"
              :class="{ active: currentRider.posture === v }"
              role="button"
              tabindex="0"
              :aria-pressed="currentRider.posture === v ? 'true' : 'false'"
              :data-testid="'role-rider-posture-' + v"
              @click="updateRiderPreference({ posture: v })"
              @keydown.enter.prevent="updateRiderPreference({ posture: v })"
              @keydown.space.prevent="updateRiderPreference({ posture: v })"
            >
              <text>{{ POSTURE_LABELS[v] }}</text>
            </view>
          </view>
        </view>
        <view class="field">
          <text class="field-label">默认骑行视角（HUD 进入试骑时应用）</text>
          <view class="choice-row" role="group" aria-label="默认骑行视角">
            <view
              v-for="v in RIDER_CAMERA_MODES"
              :key="v"
              class="btn chip"
              :class="{ active: currentRider.cameraDefault === v }"
              role="button"
              tabindex="0"
              :aria-pressed="currentRider.cameraDefault === v ? 'true' : 'false'"
              :data-testid="'role-rider-camera-' + v"
              @click="updateRiderPreference({ cameraDefault: v })"
              @keydown.enter.prevent="updateRiderPreference({ cameraDefault: v })"
              @keydown.space.prevent="updateRiderPreference({ cameraDefault: v })"
            >
              <text>{{ CAMERA_LABELS[v] }}</text>
            </view>
          </view>
        </view>
      </view>
      <text class="section-note">骑手档案存储键 logan-cycling-riders-v1，当前骑手与偏好另存 logan-cycling-riders-current；HUD 试骑开始时读取当前档案的默认视角与姿态。</text>
    </view>

    <!-- 分享链接 -->
    <view class="card" data-testid="role-share-card">
      <view class="card-head">
        <text class="card-title">分享链接（装车 + 形象）</text>
        <text class="card-meta">#b=&amp; 与 #a= 双段</text>
      </view>
      <view class="btn-row">
        <view class="btn primary" role="button" tabindex="0" data-testid="role-share-copy" @click="copyShareLink" @keydown.enter.prevent="copyShareLink" @keydown.space.prevent="copyShareLink">
          <text>🔗 复制带形象链接</text>
        </view>
      </view>
      <view v-if="shareOutput" class="share-output" data-testid="role-share-output">
        <text class="share-output-text" selectable="true">{{ shareOutput }}</text>
      </view>
      <view class="field">
        <text class="field-label">粘贴分享链接导入</text>
        <PaintTextField
          :value="shareText"
          :maxlength="512"
          placeholder="粘贴含 #b=...&a=... 的链接或直接粘贴 hash"
          data-testid="role-share-input"
          @update:value="(v: string) => { shareText = v; }"
          @commit="importShareLink"
        />
      </view>
      <view class="btn-row">
        <view class="btn" role="button" tabindex="0" data-testid="role-share-import" @click="importShareLink" @keydown.enter.prevent="importShareLink" @keydown.space.prevent="importShareLink">
          <text>导入分享链接</text>
        </view>
      </view>
      <text class="section-note">链接 = 当前整车方案（b 段）+ 正在编辑的形象（a 段）。导入时 b 段还原装车、a 段新增为「分享形象」；a 段无效不影响 b 段载入。</text>
    </view>

    <!-- JSON 导出 / 导入 -->
    <view class="card" data-testid="role-json-card">
      <view class="card-head">
        <text class="card-title">JSON 导出 / 导入</text>
        <text class="card-meta">只包含形象数据，不含任何照片或视频</text>
      </view>
      <view class="btn-row">
        <view class="btn primary" role="button" tabindex="0" data-testid="role-export" @click="exportAvatars" @keydown.enter.prevent="exportAvatars" @keydown.space.prevent="exportAvatars">
          <text>导出 JSON</text>
        </view>
        <view class="btn" role="button" tabindex="0" data-testid="role-copy-json" @click="copyJson" @keydown.enter.prevent="copyJson" @keydown.space.prevent="copyJson">
          <text>复制 JSON</text>
        </view>
        <view class="btn" role="button" tabindex="0" data-testid="role-import" @click="importAvatars" @keydown.enter.prevent="importAvatars" @keydown.space.prevent="importAvatars">
          <text>导入 JSON</text>
        </view>
      </view>
      <AvatarJsonBox
        :value="jsonText"
        placeholder="点击「导出 JSON」生成当前形象库；或粘贴形象库 JSON 后点击「导入 JSON」。"
        data-testid="role-json-textarea"
        @update:value="(v: string) => { jsonText = v; }"
      />
      <text class="section-note">导出内容为 { version, activeId, avatars }；导入逐条校验，非法项跳过并计数，同 id 条目覆盖更新。lib 导入不校验 8 个上限，超出后请在形象库手动删除。</text>
    </view>

    <!-- 隐私说明：照片 / 视频上传暂不开放 -->
    <view class="card" data-testid="role-privacy-card">
      <text class="card-title">隐私说明</text>
      <view class="privacy-note" data-testid="role-privacy-note">
        <text class="privacy-title">照片 / 视频仅本机处理，不上传不落盘</text>
        <text class="privacy-text">照片生成形象走本地启发式管线：文件仅在本机内存中解析（createImageBitmap / canvas / video 抽帧），原始像素即用即弃，确认后只存派生参数；无任何上传、外传或摄像头采集路径。形象只保存在本机浏览器 localStorage（logan-cycling-avatars-v1），清除站点数据后会被重置为 3 个预设。</text>
      </view>
    </view>

    <LbToast />
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { onHide, onShow } from '@dcloudio/uni-app';
import { appStore } from '../../lib/runtime';
import {
  AVATAR_LIMIT,
  AVATAR_NAME_MAX,
  ANGLE_MAX,
  ANGLE_MIN,
  BODY_HEIGHT_MAX,
  BODY_HEIGHT_MIN,
  BODY_WEIGHT_MAX,
  BODY_WEIGHT_MIN,
  BROW_HEIGHT_MAX,
  BROW_HEIGHT_MIN,
  EYE_SIZE_MAX,
  EYE_SIZE_MIN,
  EYE_SPACING_MAX,
  EYE_SPACING_MIN,
  FACE_SHAPES,
  GLOVE_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  HELMET_STYLES,
  JERSEY_STYLES,
  LIMB_RATIO_MAX,
  LIMB_RATIO_MIN,
  SHOE_STYLES,
  SKIN_TONES,
  createAvatarStore,
  makeAvatarConfig,
  normalizeAvatarConfig,
  normalizeAvatarHex,
  presetAvatarRecords
} from '../../lib/avatar';
import {
  RIDER_CAMERA_MODES,
  RIDER_HANDEDNESS,
  RIDER_LIMIT,
  RIDER_NAME_MAX,
  RIDER_POSTURES,
  createRiderStore
} from '../../lib/riders';
import { buildShareHash, parseShareHash } from '../../lib/share';
import type {
  AvatarConfig,
  AvatarRecord,
  BuildState,
  FaceShape,
  GloveStyle,
  HairStyle,
  HelmetStyle,
  JerseyStyle,
  RideCameraMode,
  RidePosture,
  RiderHandedness,
  RiderProfile,
  RiderViewPrefs,
  ShoeStyle
} from '../../lib/types';
import {
  VIDEO_MAX_SECONDS,
  estimateAvatarFromPhoto,
  sharpnessScore,
  validateFrameSharpness,
  validateImageDimensions,
  validatePhotoFile,
  validateVideoFile
} from '../../lib/photo-heuristics';
import type { AvatarEstimates, RasterPixels } from '../../lib/photo-heuristics';
import AvatarPreview from '../../components/AvatarPreview.vue';
import AvatarJsonBox from '../../components/AvatarJsonBox.vue';
import LbSlider from '../../components/LbSlider.vue';
import LbToast from '../../components/LbToast.vue';
import PaintColorField from '../../components/PaintColorField.vue';
import PaintTextField from '../../components/PaintTextField.vue';
import { showToast } from '../../components/toast';

/* ===== 枚举中文标签（仅展示层；存储/编码仍用 lib 词表英文值） ===== */
const FACE_LABELS: Record<FaceShape, string> = {
  oval: '鹅蛋脸', round: '圆脸', square: '方脸', heart: '心形脸', long: '长脸', diamond: '菱形脸'
};
const HAIR_LABELS: Record<HairStyle, string> = {
  buzz: '寸头', short: '短发', quiff: '背头', ponytail: '马尾', bun: '丸子', bob: '波波头', curly: '卷发', 'helmet-hidden': '头盔内'
};
const HELMET_LABELS: Record<HelmetStyle, string> = {
  none: '不戴头盔', aero: '气动盔', road: '公路盔', mtb: '山地盔', classic: '复古盔'
};
const JERSEY_LABELS: Record<JerseyStyle, string> = { club: '车协款', race: '竞赛款', thermal: '保暖款' };
const GLOVE_LABELS: Record<GloveStyle, string> = { none: '不戴手套', short: '半指手套', full: '全指手套' };
const SHOE_LABELS: Record<ShoeStyle, string> = { road: '公路锁鞋', mtb: '山地锁鞋', casual: '休闲鞋' };
const CAMERA_LABELS: Record<RideCameraMode, string> = { follow: '跟拍', front: '前方', firstPerson: '第一人称' };
const POSTURE_LABELS: Record<RidePosture, string> = { auto: '自动', hoods: '手变位', drops: '下把位' };
const HANDEDNESS_LABELS: Record<RiderHandedness, string> = { left: '左手', right: '右手' };

const PRESETS = presetAvatarRecords();
const avatarStore = createAvatarStore();
const riderStore = createRiderStore();

const state = ref<BuildState>(appStore.getState());
const pageVisible = ref(true);
const avatars = ref<AvatarRecord[]>([]);
const activeId = ref<string | null>(null);
const editId = ref('');
const draft = ref<AvatarConfig>(makeAvatarConfig('骑手'));
const previewMode = ref<RideCameraMode>('follow');
const jsonText = ref('');
const shareText = ref('');
const shareOutput = ref('');
const riders = ref<RiderProfile[]>([]);
const currentRider = ref<RiderProfile | null>(null);

/* ===== 需求8：照片/视频 → 形象（本地启发式管线；仅本机内存，不上传不落盘） ===== */
// uni-app H5 会把模板里的 file input 标签编译成 uni-input 组件（无文件选择能力），
// 因此 file input 由点击时动态创建（仅本机内存读取，用完即移除）。
let photoActiveInputs: HTMLInputElement[] = [];
const photoStatus = ref('等待选择照片或视频。文件仅在本机内存中解析，不上传、不落盘。');
const photoConfirmVisible = ref(false);
const photoPreviewConfig = ref<AvatarConfig | null>(null);
const photoConfidence = ref(0);
const photoEstimateRows = ref<Array<{ label: string; value: string; tag: string }>>([]);

let photoObjectUrls: string[] = [];
let photoVideoMedia: HTMLVideoElement | null = null;

const PHOTO_PREVIEW_MAX_SIDE = 512;
const PHOTO_NAME = '照片形象';
const PHOTO_HAIR_CLASS_LABELS: Record<string, string> = { long: '长发', short: '短发', buzz: '极短' };

const draftName = computed(() => draft.value.name.trim() || '未命名形象');
const paintColors = computed(() => {
  const paint = state.value.paint;
  return {
    primary: normalizeAvatarHex(paint.primary, '#E9E7E2'),
    secondary: normalizeAvatarHex(paint.secondary, '#1B1B1F'),
    accent: normalizeAvatarHex(paint.accent, '#C8102E')
  };
});
const riderPrefs = computed<RiderViewPrefs | null>(() => {
  const rider = currentRider.value;
  if (!rider) return null;
  return { handedness: rider.handedness, posture: rider.posture, defaultCamera: rider.cameraDefault };
});

/* ===== 基础工具 ===== */
function cloneConfig(config: AvatarConfig): AvatarConfig {
  return JSON.parse(JSON.stringify({
    version: 1,
    name: config.name,
    body: config.body,
    head: config.head,
    gear: config.gear
  })) as AvatarConfig;
}

function refresh(): void {
  avatars.value = avatarStore.getAvatars();
  activeId.value = avatarStore.getActiveAvatarId();
  if (!avatars.value.some((item) => item.id === editId.value)) {
    editId.value = activeId.value ?? avatars.value[0]?.id ?? '';
  }
  const record = avatars.value.find((item) => item.id === editId.value);
  if (record) draft.value = cloneConfig(record);
  state.value = appStore.getState();
}

function refreshRiders(): void {
  riders.value = riderStore.getRiders();
  currentRider.value = riderStore.getCurrent();
}

/** 编辑统一入口：从当前 draft 克隆 → 变更 → normalize 收敛 → 写入 store → 回读 store。 */
function commit(mutator: (config: AvatarConfig) => void): void {
  if (!editId.value) return;
  const next = cloneConfig(draft.value);
  mutator(next);
  const normalized = normalizeAvatarConfig(next);
  if (!avatarStore.updateAvatar(editId.value, normalized)) {
    showToast('保存形象失败，请确认当前形象仍然存在', 'warning');
    return;
  }
  refresh();
}

/* ===== 基础信息 ===== */
function onNameInput(value: string): void {
  if (!editId.value) return;
  const next = cloneConfig(draft.value);
  next.name = value.slice(0, AVATAR_NAME_MAX);
  draft.value = next;
  // 输入过程中不回写 draft，避免光标跳动；store 同步落盘以便刷新不丢字。
  avatarStore.updateAvatar(editId.value, normalizeAvatarConfig(next));
}

function onNameCommit(value: string): void {
  const name = value.trim().slice(0, AVATAR_NAME_MAX) || '骑手';
  commit((config) => { config.name = name; });
}

/* ===== 脸型 / 发型 / 色卡 ===== */
function setFace(v: FaceShape): void { commit((config) => { config.head.faceShape = v; }); }
function setHairStyle(v: HairStyle): void { commit((config) => { config.head.hairStyle = v; }); }
function setSkinTone(hex: string): void { commit((config) => { config.head.skinTone = hex; }); }
function setHairColor(hex: string): void { commit((config) => { config.head.hairColor = hex; }); }

/* ===== 五官滑块 ===== */
function setBrow(key: 'thickness' | 'angle' | 'height', value: number): void {
  commit((config) => { config.head.brow = { ...config.head.brow, [key]: Math.round(value) }; });
}
function setEyes(key: 'size' | 'spacing' | 'lidFold', value: number): void {
  commit((config) => { config.head.eyes = { ...config.head.eyes, [key]: Math.round(value) }; });
}
function setNose(key: 'width' | 'length', value: number): void {
  commit((config) => { config.head.nose = { ...config.head.nose, [key]: Math.round(value) }; });
}
function setMouth(key: 'width' | 'curve', value: number): void {
  commit((config) => { config.head.mouth = { ...config.head.mouth, [key]: Math.round(value) }; });
}

/* ===== 身体滑块 ===== */
function setHeight(value: number): void {
  commit((config) => { config.body.heightCm = Math.round(value); });
}
function setWeightIndex(value: number): void {
  commit((config) => { config.body.weightIndex = Math.round(value); });
}
function setLimb(key: 'armRatio' | 'legRatio', value: number): void {
  commit((config) => { config.body[key] = Math.round(value * 100) / 100; });
}

/** 体型三项：拖动一项时按原比例重新分配另外两项，保证合计恰为 100%（与 lib normalize 口径一致）。 */
function setShape(key: 'slim' | 'athletic' | 'sturdy', value: number): void {
  const target = Math.round(Math.min(100, Math.max(0, value)));
  const others = (['slim', 'athletic', 'sturdy'] as const).filter((k) => k !== key);
  const first = others[0];
  const second = others[1];
  commit((config) => {
    const shape = config.body.bodyShape;
    const rest = 100 - target;
    const sumOthers = shape[first] + shape[second];
    const a = sumOthers > 0 ? Math.round((rest * shape[first]) / sumOthers) : Math.round(rest / 2);
    const b = rest - a;
    config.body.bodyShape = {
      ...shape,
      [key]: target,
      [first]: a,
      [second]: b
    };
  });
}

/* ===== 装备 ===== */
function setHelmet(v: HelmetStyle): void { commit((config) => { config.gear.helmet = v; }); }
function setJerseyStyle(v: JerseyStyle): void {
  commit((config) => { config.gear.jersey = { ...config.gear.jersey, style: v }; });
}
function setGloves(v: GloveStyle): void { commit((config) => { config.gear.gloves = v; }); }
function setShoes(v: ShoeStyle): void { commit((config) => { config.gear.shoes = v; }); }

function togglePaintLink(): void {
  commit((config) => {
    const jersey = { ...config.gear.jersey, usePaintLink: !config.gear.jersey.usePaintLink };
    if (!jersey.usePaintLink) {
      // 关闭联动时用当前涂装三色补齐缺失的覆盖色，避免取色器仍显示空白。
      jersey.primaryOverride = jersey.primaryOverride ?? paintColors.value.primary;
      jersey.secondaryOverride = jersey.secondaryOverride ?? paintColors.value.secondary;
      jersey.accentOverride = jersey.accentOverride ?? paintColors.value.accent;
    }
    config.gear.jersey = jersey;
  });
}

function setOverride(key: 'primaryOverride' | 'secondaryOverride' | 'accentOverride', value: string): void {
  const hex = normalizeAvatarHex(value, '#000000');
  commit((config) => {
    config.gear.jersey = { ...config.gear.jersey, [key]: hex };
  });
}

/* ===== 形象库操作 ===== */
// lib 的 createAvatar 在 8 条上限时会自动淘汰最早的非默认形象（默认形象受保护），
// 这里在创建前后对比清单，把淘汰事实如实提示给用户，而不是假装“已满失败”。
let evictedName = '';

function createAvatarSmart(config: AvatarConfig, name: string): AvatarRecord | null {
  const before = avatarStore.getAvatars();
  const created = avatarStore.createAvatar(config, name);
  evictedName = '';
  if (!created) return null;
  const afterIds = new Set(avatarStore.getAvatars().map((item) => item.id));
  const gone = before.find((item) => !afterIds.has(item.id));
  if (gone) evictedName = gone.name || '未命名形象';
  return created;
}

function evictionNote(): string {
  return evictedName ? `（形象库上限 ${AVATAR_LIMIT}，已自动淘汰最早的「${evictedName}」）` : '';
}

function createBlankAvatar(): void {
  const created = createAvatarSmart(makeAvatarConfig('新形象'), '新形象');
  if (!created) {
    showToast('新建形象失败，请稍后重试', 'warning');
    return;
  }
  editId.value = created.id;
  refresh();
  showToast(`已新建形象「新形象」并设为当前形象${evictionNote()}`, evictedName ? 'warning' : 'success');
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function randomPick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)] as T;
}

function createRandomAvatar(): void {
  const slim = randomInt(0, 70);
  const athletic = randomInt(0, 100 - slim);
  const sturdy = 100 - slim - athletic;
  const config = makeAvatarConfig('随机形象', {
    body: {
      heightCm: randomInt(BODY_HEIGHT_MIN, BODY_HEIGHT_MAX),
      weightIndex: randomInt(BODY_WEIGHT_MIN, BODY_WEIGHT_MAX),
      bodyShape: { slim, athletic, sturdy },
      armRatio: randomInt(LIMB_RATIO_MIN * 100, LIMB_RATIO_MAX * 100) / 100,
      legRatio: randomInt(LIMB_RATIO_MIN * 100, LIMB_RATIO_MAX * 100) / 100
    },
    head: {
      faceShape: randomPick(FACE_SHAPES),
      hairStyle: randomPick(HAIR_STYLES),
      hairColor: randomPick(HAIR_COLORS),
      skinTone: randomPick(SKIN_TONES),
      brow: {
        thickness: randomInt(0, 100),
        angle: randomInt(ANGLE_MIN, ANGLE_MAX),
        height: randomInt(BROW_HEIGHT_MIN, BROW_HEIGHT_MAX)
      },
      eyes: {
        size: randomInt(EYE_SIZE_MIN, EYE_SIZE_MAX),
        spacing: randomInt(EYE_SPACING_MIN, EYE_SPACING_MAX),
        lidFold: randomInt(0, 100)
      },
      nose: { width: randomInt(0, 100), length: randomInt(0, 100) },
      mouth: { width: randomInt(0, 100), curve: randomInt(ANGLE_MIN, ANGLE_MAX) }
    },
    gear: {
      helmet: randomPick(HELMET_STYLES),
      jersey: {
        style: randomPick(JERSEY_STYLES),
        usePaintLink: Math.random() < 0.7,
        primaryOverride: paintColors.value.primary,
        secondaryOverride: paintColors.value.secondary,
        accentOverride: paintColors.value.accent
      },
      gloves: randomPick(GLOVE_STYLES),
      shoes: randomPick(SHOE_STYLES)
    }
  });
  const created = createAvatarSmart(config, config.name);
  if (!created) {
    showToast('生成随机形象失败，请稍后重试', 'warning');
    return;
  }
  editId.value = created.id;
  refresh();
  showToast(`已生成随机形象并设为当前形象${evictionNote()}`, evictedName ? 'warning' : 'success');
}

function applyPreset(preset: AvatarRecord): void {
  const existing = avatars.value.find((item) => item.id === preset.id);
  if (existing) {
    editId.value = existing.id;
    avatarStore.setActiveAvatar(existing.id);
    refresh();
    showToast(`已载入预设「${preset.name}」`, 'success');
    return;
  }
  const created = createAvatarSmart(cloneConfig(preset), preset.name);
  if (!created) {
    showToast('套用预设失败，请稍后重试', 'warning');
    return;
  }
  editId.value = created.id;
  refresh();
  showToast(`已从预设「${preset.name}」新建形象并设为当前形象${evictionNote()}`, evictedName ? 'warning' : 'success');
}

function loadAvatar(id: string): void {
  const record = avatars.value.find((item) => item.id === id);
  if (!record) return;
  if (!avatarStore.setActiveAvatar(id)) {
    showToast('载入形象失败，请重试', 'warning');
    return;
  }
  editId.value = id;
  refresh();
  showToast(`已载入形象「${record.name || '未命名形象'}」，预览已换装`, 'success');
}

function renameAvatar(id: string): void {
  const record = avatars.value.find((item) => item.id === id);
  if (!record) return;
  let raw: string | null = null;
  try {
    raw = window.prompt('新的形象名称（最多 24 字）', record.name || '未命名形象');
  } catch {
    raw = null;
  }
  if (raw === null) return;
  const name = raw.trim().slice(0, AVATAR_NAME_MAX);
  if (!name) {
    showToast('形象名称不能为空', 'warning');
    return;
  }
  if (name === record.name) return;
  avatarStore.updateAvatar(id, { name });
  refresh();
  showToast(`形象已重命名为「${name}」`, 'success');
}

function deleteAvatar(id: string): void {
  const record = avatars.value.find((item) => item.id === id);
  if (!record) return;
  if (!avatarStore.deleteAvatar(id)) {
    showToast('默认形象不可删除，请先把其他形象设为默认', 'warning');
    return;
  }
  if (editId.value === id) {
    editId.value = avatarStore.getActiveAvatarId() ?? avatars.value[0]?.id ?? '';
  }
  refresh();
  showToast(`形象「${record.name || '未命名形象'}」已删除`, 'info');
}

function setDefaultAvatar(id: string): void {
  if (!avatarStore.setDefaultAvatar(id)) {
    showToast('设为默认失败，请确认该形象仍然存在', 'warning');
    return;
  }
  refresh();
  showToast('已设为默认形象', 'success');
}

/* ===== JSON 导出 / 导入 ===== */
function exportAvatars(): void {
  jsonText.value = avatarStore.exportJson();
  showToast('已生成形象 JSON，可复制保存或再次粘贴导入', 'success');
}

async function copyJson(): Promise<void> {
  if (!jsonText.value.trim()) jsonText.value = avatarStore.exportJson();
  const ok = await copyText(jsonText.value);
  showToast(ok ? '已复制形象 JSON' : '自动复制失败，请手动全选复制', ok ? 'success' : 'warning');
}

function importAvatars(): void {
  const text = jsonText.value.trim();
  if (!text) {
    showToast('请先粘贴形象 JSON 再导入', 'warning');
    return;
  }
  const result = avatarStore.importJson(text);
  refresh();
  if (result.imported === 0) {
    showToast(`未导入任何形象${result.skipped > 0 ? `（${result.skipped} 项无效或格式不识别）` : ''}`, 'danger');
    return;
  }
  const overflow = avatars.value.length > AVATAR_LIMIT;
  const message = `已导入 ${result.imported} 个形象${result.skipped > 0 ? `，跳过 ${result.skipped} 个无效项` : ''}${overflow ? `（超过 ${AVATAR_LIMIT} 个上限，请手动删除多余形象）` : ''}`;
  showToast(message, overflow ? 'warning' : 'success');
}

/* ===== 剪贴板 ===== */
async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 回退到 execCommand
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/* ===== 分享链接（#b= 装车 + &a= 形象） ===== */
function extractHash(text: string): string {
  const withMarker = text.indexOf('#b=');
  if (withMarker >= 0) return text.slice(withMarker);
  const bare = text.indexOf('b=');
  if (bare >= 0) return `#${text.slice(bare)}`;
  return text.trim();
}

function currentShareUrl(): string {
  const hash = buildShareHash(appStore.getState(), cloneConfig(draft.value));
  if (typeof window === 'undefined' || !window.location) return hash;
  return `${window.location.origin}${window.location.pathname}${hash}`;
}

async function copyShareLink(): Promise<void> {
  shareOutput.value = currentShareUrl();
  const ok = await copyText(shareOutput.value);
  showToast(ok ? '已复制带形象链接（b 段装车 + a 段形象）' : '自动复制失败，请手动复制下方链接', ok ? 'success' : 'warning');
}

function importShareLink(): void {
  const text = shareText.value.trim();
  if (!text) {
    showToast('请先粘贴分享链接', 'warning');
    return;
  }
  const parsed = parseShareHash(extractHash(text));
  const bike: BuildState | null = parsed.bike;
  if (!bike && !parsed.avatar) {
    showToast('分享链接格式无效', 'danger');
    return;
  }
  let bikePart = '';
  if (bike) {
    appStore.setFrame(bike.frameId);
    appStore.setWheel('front', bike.frontWheelId);
    appStore.setWheel('rear', bike.rearWheelId);
    appStore.setGroupSet(bike.groupsetId);
    appStore.setPaint({ ...bike.paint });
    bikePart = '已还原分享的装车方案';
  }
  let avatarPart = '';
  if (parsed.avatar) {
    const created = createAvatarSmart(parsed.avatar, '分享形象');
    if (created) {
      editId.value = created.id;
      avatarPart = `${bikePart ? '，' : ''}并新增形象「${created.name}」${evictionNote()}`;
    } else {
      avatarPart = `${bikePart ? '；' : ''}形象库已满，未保存分享形象`;
    }
  } else if (parsed.hasAvatarSegment) {
    avatarPart = `${bikePart ? '；' : ''}形象段无效已忽略`;
  }
  refresh();
  const message = `${bikePart}${avatarPart}`;
  showToast(message || '分享链接未包含可用内容', parsed.hasAvatarSegment && !parsed.avatar ? 'warning' : 'success');
}

/* ===== 骑手档案 CRUD 与视点偏好 ===== */
function createRiderProfile(): void {
  const created = riderStore.createRider('新骑手');
  if (!created) {
    showToast(`骑手档案已满（${RIDER_LIMIT} 个），请先删除一个档案`, 'warning');
    return;
  }
  riderStore.setCurrentId(created.id);
  refreshRiders();
  showToast('已新建骑手档案并设为当前骑手', 'success');
}

function loadRiderProfile(id: string): void {
  if (!riderStore.setCurrentId(id)) {
    showToast('切换骑手档案失败，请重试', 'warning');
    return;
  }
  refreshRiders();
  showToast('已切换当前骑手，默认视角将在下次进入试骑时应用', 'success');
}

function renameRiderProfile(id: string): void {
  const record = riders.value.find((item) => item.id === id);
  if (!record) return;
  let raw: string | null = null;
  try {
    raw = window.prompt(`新的骑手名称（最多 ${RIDER_NAME_MAX} 字）`, record.name);
  } catch {
    raw = null;
  }
  if (raw === null) return;
  const name = raw.trim().slice(0, RIDER_NAME_MAX);
  if (!name) {
    showToast('骑手名称不能为空', 'warning');
    return;
  }
  if (name === record.name) return;
  if (!riderStore.updateRider(id, { name })) {
    showToast('重命名失败，请重试', 'warning');
    return;
  }
  refreshRiders();
  showToast(`骑手已重命名为「${name}」`, 'success');
}

function deleteRiderProfile(id: string): void {
  const record = riders.value.find((item) => item.id === id);
  if (!record) return;
  if (!riderStore.deleteRider(id)) {
    showToast('最后一个骑手档案不可删除', 'warning');
    return;
  }
  refreshRiders();
  showToast(`骑手档案「${record.name}」已删除`, 'info');
}

function setDefaultRiderProfile(id: string): void {
  if (!riderStore.setDefaultRider(id)) {
    showToast('设为默认骑手失败，请重试', 'warning');
    return;
  }
  refreshRiders();
  showToast('已设为默认骑手档案', 'success');
}

function updateRiderPreference(patch: Partial<Pick<RiderProfile, 'handedness' | 'posture' | 'cameraDefault'>>): void {
  const rider = currentRider.value;
  if (!rider) return;
  if (!riderStore.updateRider(rider.id, patch)) {
    showToast('保存视点偏好失败，请重试', 'warning');
    return;
  }
  refreshRiders();
}

/* ===== 预览视角 ===== */
function setPreviewMode(mode: RideCameraMode): void {
  previewMode.value = mode;
}

/* ===== 需求8：照片/视频生成形象（移植根 src/ui.ts photoModal 流程） ===== */
function releasePhotoResources(): void {
  photoPreviewConfig.value = null;
  photoEstimateRows.value = [];
  photoConfirmVisible.value = false;
  for (const url of photoObjectUrls) URL.revokeObjectURL(url);
  photoObjectUrls = [];
  if (photoVideoMedia) {
    photoVideoMedia.pause();
    photoVideoMedia.removeAttribute('src');
    photoVideoMedia.load();
    photoVideoMedia = null;
  }
}

function resetPhotoInputs(): void {
  for (const input of photoActiveInputs) input.remove();
  photoActiveInputs = [];
}

function openPhotoFileInput(accept: string, onChange: (event: Event) => void): void {
  resetPhotoInputs();
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.style.display = 'none';
  input.addEventListener(
    'change',
    (event) => {
      onChange(event);
      input.remove();
      photoActiveInputs = photoActiveInputs.filter((item) => item !== input);
    },
    { once: true }
  );
  document.body.appendChild(input);
  photoActiveInputs.push(input);
  input.click();
}

function pickPhotoFile(): void {
  releasePhotoResources();
  openPhotoFileInput('image/jpeg,image/png,image/webp', onPhotoFileChange);
}

function pickVideoFile(): void {
  releasePhotoResources();
  openPhotoFileInput('video/mp4,video/webm,video/quicktime', onVideoFileChange);
}

function onPhotoFileChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files && input.files.length > 0 ? input.files[0] : null;
  if (file) void handlePhotoFile(file);
}

function onVideoFileChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files && input.files.length > 0 ? input.files[0] : null;
  if (file) void handleVideoFile(file);
}

/** 离屏 canvas 缩采样到最长边 512 再读像素（内存即用即弃）。 */
function rasterFromSource(source: CanvasImageSource, sourceWidth: number, sourceHeight: number): RasterPixels {
  const scale = Math.min(1, PHOTO_PREVIEW_MAX_SIDE / Math.max(sourceWidth, sourceHeight));
  const w = Math.max(1, Math.round(sourceWidth * scale));
  const h = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('canvas 2d 上下文不可用');
  ctx.drawImage(source, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  return { width: w, height: h, data: imageData.data };
}

function showPhotoEstimate(config: AvatarConfig, confidence: number, estimates: AvatarEstimates): void {
  photoPreviewConfig.value = config;
  photoConfidence.value = confidence;
  const estimateTag = '估算值，可手动修正';
  photoEstimateRows.value = [
    { label: '肤色', value: estimates.skinTone, tag: estimateTag },
    { label: '发色', value: estimates.hairColor, tag: estimates.hairColorConfident ? estimateTag : '暗像素不足，取中性发色，建议手动修正' },
    { label: '发型', value: `${PHOTO_HAIR_CLASS_LABELS[estimates.hairClass] ?? estimates.hairClass} → ${HAIR_LABELS[estimates.hairStyle]}`, tag: estimateTag },
    { label: '身高', value: `${estimates.heightCm}cm`, tag: estimateTag },
    { label: '体重感', value: `${estimates.weightIndex} / 100`, tag: estimateTag },
    { label: '置信度', value: `${confidence}%`, tag: '低于阈值将拒绝生成' }
  ];
  photoStatus.value = `✅ 本机估算完成（置信度 ${confidence}%）。这是风格化映射，不是照片复刻。`;
  photoConfirmVisible.value = true;
}

async function handlePhotoFile(file: File): Promise<void> {
  const fileCheck = validatePhotoFile({ type: file.type, size: file.size });
  if (!fileCheck.ok) {
    photoStatus.value = `❌ ${fileCheck.reason}`;
    return;
  }
  photoStatus.value = '正在本机解析照片（不上传）…';
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    photoStatus.value = '❌ 图片解码失败，请换一张照片';
    return;
  }
  const dimensionCheck = validateImageDimensions(bitmap.width, bitmap.height);
  if (!dimensionCheck.ok) {
    bitmap.close();
    photoStatus.value = `❌ ${dimensionCheck.reason}`;
    return;
  }
  const pixels = rasterFromSource(bitmap, bitmap.width, bitmap.height);
  bitmap.close();
  const result = estimateAvatarFromPhoto(pixels, PHOTO_NAME);
  if (!result.ok) {
    photoStatus.value = `❌ ${result.reason}`;
    return;
  }
  showPhotoEstimate(result.config, result.confidence, result.estimates);
}

function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    const onSeeked = (): void => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked);
    video.currentTime = time;
  });
}

async function handleVideoFile(file: File): Promise<void> {
  const preCheck = validateVideoFile({ type: file.type, size: file.size });
  if (!preCheck.ok) {
    photoStatus.value = `❌ ${preCheck.reason}`;
    return;
  }
  photoStatus.value = '正在本机解析视频（不上传）…';
  const url = URL.createObjectURL(file);
  photoObjectUrls.push(url);
  const video = document.createElement('video');
  video.muted = true;
  video.preload = 'auto';
  video.src = url;
  photoVideoMedia = video;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('metadata'));
    });
  } catch {
    photoStatus.value = '❌ 视频元数据读取失败，请换一个视频';
    return;
  }
  const durationCheck = validateVideoFile({ type: file.type, size: file.size }, video.duration);
  if (!durationCheck.ok) {
    photoStatus.value = `❌ ${durationCheck.reason}`;
    return;
  }
  // 逐秒抽帧，拉普拉斯方差取最清晰帧（规格 §2.4 P1）。
  let best: { score: number; pixels: RasterPixels | null; t: number } = { score: -1, pixels: null, t: 0 };
  let sampled = 0;
  const total = Math.max(1, Math.floor(Math.min(video.duration, VIDEO_MAX_SECONDS)));
  for (let t = 0; t < total; t += 1) {
    await seekVideo(video, Math.min(t, Math.max(0, video.duration - 0.05)));
    const pixels = rasterFromSource(video, video.videoWidth, video.videoHeight);
    const score = sharpnessScore(pixels);
    sampled += 1;
    if (score > best.score) best = { score, pixels, t };
  }
  const frameCheck = validateFrameSharpness(best.score, sampled);
  if (!frameCheck.ok || !best.pixels) {
    photoStatus.value = `❌ ${frameCheck.ok ? '未能取出有效帧' : frameCheck.reason}`;
    return;
  }
  photoStatus.value = `已选取最清晰帧 @${best.t}s，正在本机估算…`;
  const result = estimateAvatarFromPhoto(best.pixels, PHOTO_NAME);
  if (!result.ok) {
    photoStatus.value = `❌ ${result.reason}（最佳帧 @${best.t}s）`;
    return;
  }
  showPhotoEstimate(result.config, result.confidence, result.estimates);
}

function savePhotoAvatar(): void {
  const config = photoPreviewConfig.value;
  if (!config) return;
  const created = createAvatarSmart(config, PHOTO_NAME);
  if (!created) {
    showToast('形象入库失败，请稍后再试', 'warning');
    return;
  }
  releasePhotoResources(); // 原始像素即弃：确认保存后只保留派生参数
  resetPhotoInputs();
  refresh(); // 同步形象库列表与当前形象状态
  photoStatus.value = `照片估算形象「${created.name}」已存入形象库（仅存派生参数，原始像素已释放）。`;
  showToast(`照片估算形象「${created.name}」已存入形象库（仅存派生参数）`, 'success');
}

function cancelPhotoEstimate(): void {
  releasePhotoResources();
  resetPhotoInputs();
  photoStatus.value = '已放弃本次估算，原始像素已释放。';
}

/* ===== 生命周期 ===== */
const unsubscribeApp = appStore.subscribe((next) => {
  state.value = next;
});

refresh();
refreshRiders();

onShow(() => {
  pageVisible.value = true;
  refresh();
  refreshRiders();
});

onHide(() => {
  pageVisible.value = false;
});

onUnmounted(() => {
  pageVisible.value = false;
  unsubscribeApp();
  releasePhotoResources(); // 隐私红线兜底：离开页面即释放原始像素与对象 URL
  resetPhotoInputs(); // 兜底：移除未消费的动态 file input
});
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  padding: 24rpx 24rpx 96rpx;
  box-sizing: border-box;
  background: var(--lb-bg);
  color: var(--lb-text);
  font-family: var(--lb-font-body);
}

.hero {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding: 28rpx 24rpx;
  background: var(--lb-surface-2);
  border: 2rpx solid var(--lb-line);
  border-radius: 20rpx;
  box-shadow: var(--lb-e2);
}

.hero-eyebrow {
  color: var(--lb-text-2);
  font-family: var(--lb-font-mono);
  font-size: 22rpx;
  letter-spacing: 2rpx;
}

.hero-title {
  color: var(--lb-text);
  font-family: var(--lb-font-display);
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1.3;
}

.hero-sub {
  color: var(--lb-text-2);
  font-size: 24rpx;
  line-height: 1.5;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 24rpx;
  background: var(--lb-surface-2);
  border: 2rpx solid var(--lb-line);
  border-radius: 20rpx;
  box-shadow: var(--lb-e2);
}

.card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.card-title {
  color: var(--lb-text);
  font-size: 30rpx;
  font-weight: 600;
  line-height: 1.3;
}

.card-meta {
  color: var(--lb-text-2);
  font-family: var(--lb-font-mono);
  font-size: 22rpx;
  line-height: 1.4;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  min-width: 0;
}

.field-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.field-label {
  color: var(--lb-text-2);
  font-size: 24rpx;
  line-height: 1.4;
}

.field-value {
  color: var(--lb-text);
  font-family: var(--lb-font-mono);
  font-size: 24rpx;
  line-height: 1.4;
}

.group-title {
  color: var(--lb-text);
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.4;
}

.section-note {
  color: var(--lb-text-2);
  font-size: 22rpx;
  line-height: 1.5;
}

.divider {
  height: 2rpx;
  background: var(--lb-line);
}

/* ===== 按钮 / 选项 chip ===== */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 64rpx;
  padding: 14rpx 22rpx;
  box-sizing: border-box;
  background: var(--lb-surface-3);
  border: 2rpx solid var(--lb-line-strong);
  border-radius: 12rpx;
  color: var(--lb-text);
  font-size: 24rpx;
  line-height: 1.3;
  cursor: pointer;
  user-select: none;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.btn:active {
  transform: scale(0.96);
  background: var(--lb-surface-4);
}

.btn:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.btn.active {
  background: var(--lb-selected-bg);
  border-color: var(--lb-selected-bg);
  color: var(--lb-selected-text);
  font-weight: 600;
}

.btn.primary {
  background: var(--lb-brand-deep);
  border-color: var(--lb-brand-deep);
  color: #ffffff;
  font-weight: 600;
}

.btn.primary:active {
  background: var(--lb-brand);
}

.btn.chip {
  min-height: 56rpx;
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
}

.btn.mode-btn {
  flex: 1;
  min-height: 64rpx;
  border-radius: 12rpx;
}

.btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.choice-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.mode-row {
  display: flex;
  gap: 12rpx;
}

.preset-row {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

/* ===== 色卡 ===== */
.swatch-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.swatch {
  width: 56rpx;
  height: 56rpx;
  box-sizing: border-box;
  border: 3rpx solid var(--lb-line-strong);
  border-radius: 50%;
  cursor: pointer;
  transition:
    transform 120ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.swatch.active {
  border-color: #ffffff;
  box-shadow: var(--lb-e2);
}

.swatch:active {
  transform: scale(0.92);
}

.swatch:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

/* ===== 开关（与涂装联动） ===== */
.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.toggle-copy {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  flex: 1;
  min-width: 0;
}

.toggle {
  position: relative;
  flex-shrink: 0;
  width: 100rpx;
  height: 56rpx;
  box-sizing: border-box;
  background: var(--lb-surface-4);
  border: 2rpx solid var(--lb-line-strong);
  border-radius: 999rpx;
  cursor: pointer;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.toggle.on {
  background: var(--lb-brand-deep);
  border-color: var(--lb-brand);
}

.toggle:active {
  transform: scale(0.96);
}

.toggle:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.toggle-knob {
  position: absolute;
  top: 4rpx;
  left: 6rpx;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: var(--lb-e1);
  transition: transform 180ms var(--lb-ease-out);
}

.toggle.on .toggle-knob {
  transform: translateX(44rpx);
}

.link-preview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12rpx;
}

.link-preview-label {
  color: var(--lb-text-2);
  font-size: 22rpx;
}

.link-chip {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 6rpx 14rpx;
  background: var(--lb-surface-3);
  border: 2rpx solid var(--lb-line);
  border-radius: 999rpx;
}

.link-dot {
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  border: 2rpx solid var(--lb-line-strong);
  box-sizing: border-box;
}

.link-hex {
  color: var(--lb-text-2);
  font-family: var(--lb-font-mono);
  font-size: 20rpx;
}

.color-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
}

.color-field {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.color-label {
  color: var(--lb-text-2);
  font-size: 22rpx;
}

/* ===== 滑块栅格 ===== */
.slider-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20rpx 24rpx;
}

/* ===== 形象库 / 骑手档案行 ===== */
.avatar-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.avatar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx 16rpx;
  padding: 16rpx 20rpx;
  background: var(--lb-surface-3);
  border: 2rpx solid var(--lb-line);
  border-radius: 12rpx;
  transition:
    border-color 180ms var(--lb-ease-out),
    background-color 180ms var(--lb-ease-out),
    box-shadow 180ms var(--lb-ease-out);
}

.avatar-row.selected {
  border-color: var(--lb-line-focus);
  background: var(--lb-surface-4);
  box-shadow: var(--lb-e1);
}

.avatar-row-main {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  flex: 1;
  min-width: 0;
}

.avatar-name {
  color: var(--lb-text);
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.4;
  word-break: break-all;
}

.avatar-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx 10rpx;
}

.avatar-meta {
  color: var(--lb-text-2);
  font-size: 22rpx;
  line-height: 1.4;
}

.badge {
  padding: 2rpx 12rpx;
  border-radius: 999rpx;
  font-size: 20rpx;
  line-height: 1.4;
}

.badge-default {
  background: var(--lb-brand-deep);
  color: #ffffff;
}

.badge-active {
  background: var(--lb-selected-bg);
  color: var(--lb-selected-text);
}

.avatar-row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx;
}

.row-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 56rpx;
  padding: 10rpx 16rpx;
  box-sizing: border-box;
  background: transparent;
  border: 2rpx solid var(--lb-line-strong);
  border-radius: 12rpx;
  color: var(--lb-text);
  font-size: 22rpx;
  line-height: 1.3;
  cursor: pointer;
  user-select: none;
  transition:
    background-color 180ms var(--lb-ease-out),
    border-color 180ms var(--lb-ease-out),
    color 180ms var(--lb-ease-out),
    transform 120ms var(--lb-ease-out);
}

.row-action:active {
  transform: scale(0.95);
  background: var(--lb-surface-4);
}

.row-action:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
  box-shadow: var(--lb-e1), var(--lb-glow-focus);
}

.row-action.current {
  background: var(--lb-selected-bg);
  border-color: var(--lb-selected-bg);
  color: var(--lb-selected-text);
  font-weight: 600;
}

.row-action.danger {
  color: var(--lb-danger);
  border-color: var(--lb-danger);
}

/* ===== 骑手偏好面板 ===== */
.pref-panel {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding: 20rpx;
  background: var(--lb-surface-3);
  border: 2rpx solid var(--lb-line);
  border-radius: 16rpx;
}

/* ===== 分享 / 隐私 ===== */
.share-output {
  padding: 16rpx 20rpx;
  background: var(--lb-surface-3);
  border: 2rpx solid var(--lb-line);
  border-radius: 12rpx;
}

.share-output-text {
  color: var(--lb-text-2);
  font-family: var(--lb-font-mono);
  font-size: 22rpx;
  line-height: 1.5;
  word-break: break-all;
}

.privacy-note {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 20rpx;
  background: var(--lb-surface-3);
  border: 2rpx solid var(--lb-line);
  border-radius: 12rpx;
}

.privacy-title {
  color: var(--lb-text);
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.4;
}

.privacy-text {
  color: var(--lb-text-2);
  font-size: 22rpx;
  line-height: 1.5;
}

.photo-input {
  display: none;
}

.photo-confirm {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding-top: 20rpx;
  border-top: 2rpx solid var(--lb-line);
}

.photo-estimates {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.photo-estimate-row {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
  flex-wrap: wrap;
}

.photo-estimate-label {
  min-width: 96rpx;
  color: var(--lb-text-2);
  font-size: 22rpx;
}

.photo-estimate-value {
  color: var(--lb-text);
  font-size: 24rpx;
  font-weight: 600;
  word-break: break-all;
}

.photo-estimate-tag {
  color: var(--lb-text-2);
  font-size: 20rpx;
}
</style>
