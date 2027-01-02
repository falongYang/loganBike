# Round 7 · 方案数据功能补齐验收报告（uniapp-data-enrich）

- 写域：`apps/uniapp/src/pages/workshop/workshop.vue`、`apps/uniapp/src/pages/paint/paint.vue`（仅追加撤销/重做接线）、`apps/uniapp/src/features/{dataExport,undo,garageExtras}.ts`、`apps/uniapp/src/components/{WorkshopExportTextarea,WorkshopGarageSelect}.vue`、`apps/uniapp/tests/{dataExport,undo,garageExtras,workshop-data}.test.ts`、本报告。未改 `src/lib/**`、fitting/role/hud 页、`App.vue`、`pages.json`、`docs/spec/**`、根 `src/**`/`tests/**`/`tools/**`；未执行 git / 启停服务 / uni build / 装包。
- 验证命令与结果（2027-01-02）：
  - `cd apps/uniapp && npx tsc --noEmit` → exit 0，0 error。
  - `cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts` → **15 test files passed，259 tests passed**（含本代理 4 个文件 77 tests：dataExport 18、undo 20、garageExtras 19、workshop-data 20）。

## 逐条状态

| 条目 | 状态 | 说明 |
| --- | --- | --- |
| F-NEW-003 方案导出 | **done** | JSON 导出/导入往返、规格卡 PNG（Canvas 2D，含车名/四部件/重量/价格/五维/LOGAN 水印文字）、文本清单剪贴板与 textarea 回退。 |
| F-NEW-008 撤销/重做 | **done**（fitting.vue 未改，见遗留） | 历史栈上限 30、连续同态去重、同步五连 setter 合并为一步（试装取消自动覆盖）、方案载入/JSON 导入/分享导入经 `runAsStep` 各记一步；workshop 与 paint 均绑 Ctrl/Cmd+Z、Ctrl/Cmd+Shift+Z，输入框聚焦不拦截；按钮带 aria-label 与 disabled。 |
| F-NEW-009 分享链接粘贴导入 | **done** | 完整 URL（含 `#b=`）、`#b=…` 片段、裸 token 三形态；无效行内报错且不改状态；Esc/取消关闭；成功写入 appStore 并保存为方案。 |
| F-NEW-010 车库管理增强 | **done**（重命名持久化为 localStorage 绕行，见遗留） | 行内重命名（回车/失焦保存、保存按钮、40 字上限）、排序四态、按车架筛选、删除两步确认；既有删除/载入/兼容标记/分享保留。 |
| F-DATA-001 本地车库 partial 核对 | **done** | 刷新回读（`refreshGarage`→`getGarageBuilds(appStore)`，内部每页 `onShow` 刷新）、损坏 JSON 容错（`readGarage`/`parseGarageJson` 返回 `[]`）、载入后选中态一致（`appStore.loadBuild` 整态 commit 一次）、删除计数同步（确认删除后 `appStore.deleteBuild` + `refreshGarage`，标题计数取 `garage.length`）；`garage-save` 仍受兼容门禁保护。 |
| F-DATA-002 分享编码/解码 | 不在本代理写域（只读使用 `lib/share.ts` 的 `encodeBuildState`/`decodeBuildState`） | 复核 `decodeBuildState` 对字段类型/枚举/hex 的校验；`v` 字段不参与版本校验（已在单测中记录）。 |
| F-DATA-003 命名输入 | **done** | workshop 新增 `build-name`（`PaintTextField`，`:maxlength="40"`），保存与导出经 `resolveBuildName(draft, frameName)`；paint 既有 `paint-save-name`（maxlength 40）核对保留未重复实现。 |

## 代码位置

### 新增 features（纯逻辑）

- `apps/uniapp/src/features/dataExport.ts`（589 行）
  - 常量/类型：`BUILD_EXPORT_VERSION=1`（:9）、`BUILD_EXPORT_KIND='loganbike.build'`（:10）、`BUILD_NAME_MAX=40`（:11）、`BuildExportFile`（:13）。
  - `normalizeExportHex`（:43）、`validateBuildState`（:56，严格校验 frame/wheel/groupset 目录 id、paint 4 个 6 位 hex、枚举、5 个有限数值）。
  - `exportBuildJson`（:128）、`parseBuildExport`（:149，兼容导出文件 / `SavedBuild` 带 `state` / 裸 `BuildState`）、`formatExportNumber`（:184）、`formatExportPrice`（:188）。
  - `buildTextManifest`（:193，车名+车架/套件/前轮/后轮+重量+价格+五维）。
  - `extractShareToken`（:223）、`normalizeSharedState`（:238，未知枚举 id 回退 `DEFAULT_BUILD`）、`parseShareImport`（:253）。
  - 规格卡：`SPEC_CARD_WIDTH=1080`/`SPEC_CARD_HEIGHT=1440`（:279-280）、`SpecCardInput`（:282）、`drawSpecCard`（:366，固定布局：背景、低透明度 LOGAN 大字水印、品牌条、车名面板、四部件行、重量/价格、五维条、页脚 `watermark · LOGAN`）、`specCardToDataUrl`（:516）、`downloadDataUrlFile`（:532）、`exportSpecCardPng`（:550）、`copyTextWithFallback`（:559，`navigator.clipboard.writeText` → 隐藏 textarea `execCommand('copy')` 回退）。
- `apps/uniapp/src/features/undo.ts`（348 行）
  - `UNDO_HISTORY_LIMIT=30`（:11）、`applyBuildState`（:54，逐项 `setFrame/setWheel('front')/setWheel('rear')/setGroupSet/setPaint`）、`cloneBuildState`（:62）、`buildStatesEqual`（:82）。
  - `createUndoHistory`（:94）：`emit`（:118）、`trimUndoStack`（:128）、`pushEntry`（:132）、`flushPending`（:138，微任务合并同步突发）、`handleStoreChange`（:154）、undo/redo/canUndo/canRedo/push/runAsStep/clear/onChange/dispose。
  - `isEditableTarget`（:305，INPUT/TEXTAREA/SELECT/contentEditable 不拦截）、`handleUndoKeydown`（:335，Ctrl/Cmd+Z 撤销、加 Shift 重做、忽略 Alt）。
  - `appUndoHistory = createUndoHistory(appStore)`（:348，模块级单例）。
- `apps/uniapp/src/features/garageExtras.ts`（339 行）
  - `GARAGE_STORAGE_KEY='logan-cycling-builds-v1'`（:9）、`GARAGE_NAME_MAX=40`（:10）、`ALL_FRAMES_FILTER='all'`（:11）、`GARAGE_SORT_OPTIONS`（:21，time-desc/time-asc/name-asc/name-desc）。
  - 校验/存取：`isGarageBuildState`（:76）、`isGarageSavedBuild`（:92）、`parseGarageJson`（:109，损坏 JSON/非数组/非法条目容错）、`readGarage`（:133）、`writeGarage`（:144）。
  - 纯函数：`trimBuildName`（:33）、`renameSavedBuilds`（:163，不可变、空名拒绝、截断 40）、`sortSavedBuilds`（:181，`localeCompare('zh-CN')` 名称排序、时间平局按名称、副本返回）、`filterSavedBuilds`（:202）、`availableGarageFrames`（:208）、`garageFrameLabel`（:220）。
  - 重命名绕行：`renameGarageBuild`（:271，写 localStorage 副本 + 会话 overlay）、`getGarageBuilds`（:299，合并 overlay）、`installGarageEnhancements`（:316，包装 `store.saveBuild`/`store.deleteBuild`：保存后重放 overlay 防覆盖、删除后清 overlay 防幽灵）、`isGarageEnhanced`（:337）、`clearGarageRenameOverlay`（:237）。

### 新增组件

- `apps/uniapp/src/components/WorkshopExportTextarea.vue`（81 行）：render 函数原生 `textarea`，`v-model:value`/`placeholder`/`readonly`/`rows`，`aria-label`/`data-testid` 透传；非 scoped 样式 `.workshop-textarea` 使用 `--lb-*` token、`:hover`/`:focus-visible`/`:read-only`。
- `apps/uniapp/src/components/WorkshopGarageSelect.vue`（87 行）：render 函数原生 `select`，`v-model:value`/`options:{value,label}[]`；`.garage-select` `:hover`/`:active`/`:focus-visible`。

### workshop.vue（原 md5 8f284edb…，保留全部既有 testid；当前 2478 行）

- 模板：命名栏 `build-name`（`PaintTextField :maxlength="40"`）、历史栏 `undo-btn`/`redo-btn`（`:disabled="!canUndo"`/`!canRedo`、`aria-label`、`@click="doUndo"`/`doRedo`）、导出栏 `workshop-export-json`（`@click="exportJson"`）/`workshop-import-json`（`openImportJson`）/`workshop-export-card`（`exportSpecCard`）/`workshop-export-text`（`exportTextManifest`）；JSON 弹窗 `workshop-json-modal`/`workshop-json-textarea`/`workshop-json-error`(role=alert)/`workshop-json-cancel`/`workshop-export-json-copy`/`workshop-import-json-apply`；文本回退弹窗 `workshop-text-modal`/`workshop-text-output`/`workshop-text-close`；分享弹窗 `share-import-open`/`share-import-modal`/`share-import-input`/`share-import-error`(role=alert)/`share-import-cancel`/`share-import-apply`；车库工具栏 `garage-toolbar`/`garage-sort`/`garage-filter`/`garage-empty-filtered`；车库条目 `garage-rename`/`garage-rename-input`（`:maxlength="40"`，`@commit="commitRename(item.id)"`）/`garage-rename-save`/`garage-frame`/`garage-time`/`garage-delete-confirm`/`garage-delete-cancel`；既有 `garage-load`/`garage-delete`（改为 `askDelete(item.id)`，不直接删）/`garage-compat-mark` 保留。
- 脚本：`installGarageEnhancements(appStore)`（:677）；`offHistoryChange` 订阅（:678，卸载 :841 调用）；`handleWindowKeydown`（:917，先处理 Esc 关闭分享/JSON/文本弹窗并清属性态，再调 `handleUndoKeydown(event, appUndoHistory)`）；`onBuildNameInput`（:1022）/`currentBuildName`（:1027）；`doUndo`（:1037）/`doRedo`（:1048）；`exportJson`（:1060，`exportBuildJson({state,name})`→复制→打开弹窗）；`openImportJson`（:1085）；`applyImportJson`（:1102，`parseBuildExport` 失败仅置 `jsonError` 不改状态；成功 `appUndoHistory.runAsStep('JSON 导入', () => applyBuildState(appStore, state))` 并关弹窗提示）；`exportSpecCard`（:1118，`exportSpecCardPng({name,state:summary…})`）；`exportTextManifest`（:1132，`buildTextManifest`→`copyTextWithFallback`，失败打开文本回退弹窗）；`openShareImport`（:1158）；`applyShareImport`（:1174，`parseShareImport` 失败仅置 `shareImportError` 不改状态；成功 `runAsStep('分享链接导入', () => { applyBuildState(...); appStore.saveBuild(name) })`）；`refreshGarage`（:1195，`garage.value = getGarageBuilds(appStore)`）；`saveGarage`（:1203，`resolveBuildName(buildNameDraft.value, …)` → `appStore.saveBuild(name)`）；`loadGarage`（:1224，`runAsStep('方案载入', () => appStore.loadBuild(id))`）；`startRename`（:1251）/`commitRename`（:1262，`renameGarageBuild` 后 `refreshGarage()`，`persisted=false` 时提示「仅本次会话」）；`askDelete`（:1286，只设 `pendingDeleteId`）；`cancelDelete`（:1291）；`confirmDelete`（:1295，`appStore.deleteBuild(id)` + `refreshGarage()`）。
- 排序/筛选：`visibleGarage = computed(() => sortSavedBuilds(filterSavedBuilds(garage.value, garageFilter.value), garageSort.value))`。

### paint.vue（仅追加撤销/重做接线，F-PAINT 功能与既有 testid 未动）

- 模板：`paint-history-bar`（role=group aria-label 撤销重做），内含 `undo-btn`/`redo-btn`（`class="chip-btn history-btn"`，`:disabled="!canUndo"`/`!canRedo`，aria-label，`@click="doUndo"`/`doRedo"`）。
- 脚本：import `onHide,onReady,onShow` 自 `@dcloudio/uni-app`（:540），import `appUndoHistory, handleUndoKeydown`（:559）；`canUndo`/`canRedo` ref 初始化（:586-587）与 `offHistoryChange` 订阅（:588）；`onShow` 加 `keydown` 监听（:627）、`onHide` 移除（:635）、`onUnmounted` 移除并 `offHistoryChange()`（:641-643）；`handlePaintKeydown`（:649）→ `handleUndoKeydown(event, appUndoHistory)`（:650）；`doUndo`（:653）/`doRedo`（:667，带 label 的 toast）。
- 样式：追加 `.history-bar`/`.history-btn`，:active/:focus-visible 复用已有 `.chip-btn` 基类；未改既有 paint 样式与逻辑。

### 测试文件

- `apps/uniapp/tests/dataExport.test.ts`（18 tests）：JSON 往返（含 paint 全字段、状态深等）、SavedBuild/裸状态解析、空/非 JSON/截断/非对象/未知车架/未知枚举/非法 hex/缺字段错误、文本清单与 `computeSummary` 一致（车名/四部件/重量/价格）、`drawSpecCard` mock ctx 断言 fillText 含车名、四部件、重量、价格、LOGAN 水印、分享三形态（URL/片段/裸 token）、带尾随 query/空白、非法/截断/garbage/无 hash、手工构造非法 hex 与未知枚举 token、未知目录 id 回退默认值、v=99 容忍。
- `apps/uniapp/tests/undo.test.ts`（20 tests）：同步突发合并、4 步撤销重做、去重（同值/无效 id/空 push/改回原值）、新改动清 redo、上限 30（35 改动留最后 30）、自定义 limit 与非法 limit 回退 30、`runAsStep` 标签与净零不记步、`push(label)`、试装五连 setter 同步回滚合一步、clear/onChange/dispose、键盘（Ctrl/Cmd+Z/Shift、输入控件拦截、空栈不 preventDefault、Alt/无修饰/非 z）、`isEditableTarget`、`applyBuildState` 全字段恢复。
- `apps/uniapp/tests/garageExtras.test.ts`（19 tests）：损坏 JSON/非数组/过滤非法条目/深拷贝、读写异常安全、`trimBuildName`、重命名不可变/空名/同名/不存在/截断、四种排序/稳定/名称自然序/平局、筛选与组合、`availableGarageFrames`、`renameGarageBuild` 持久化与降级、`getGarageBuilds` overlay、`installGarageEnhancements`（rename 后 `store.saveBuild` 不覆盖改名、`deleteBuild` 清 overlay 且内存/存储同步、幂等）。
- `apps/uniapp/tests/workshop-data.test.ts`（20 tests，静态源码断言）：四入口 testid+@click、JSON 弹窗 testid/error role=alert/接线、规格卡与文本清单导出接线、undo/redo 按钮 aria/disabled/接线与 `runAsStep('方案载入')`、paint 接线与既有 testid 保留、分享三形态接线与 Esc 关闭、车库排序/筛选/重命名/删除确认（确认才调 deleteBuild，模板无 `@click="deleteGarage`）、命名输入 maxlength=40、样式硬规则扫描（font-size≥20rpx、border-radius 白名单、box-shadow 含 `--lb-e1..e4`、transition/animation 仅 120/180/300/500ms 且 `var(--lb-ease-out)`、禁用色 0 命中、新增按钮 :active/:focus-visible、`--lb-*` token 与 `showToast` 复用）。

## 新增 / 变更 testid 清单

**workshop.vue 新增**：`build-name`、`build-name-bar`、`undo-btn`、`redo-btn`、`workshop-export-json`、`workshop-import-json`、`workshop-export-card`、`workshop-export-text`、`workshop-json-modal`、`workshop-json-textarea`、`workshop-json-error`、`workshop-json-cancel`、`workshop-export-json-copy`、`workshop-import-json-apply`、`workshop-text-modal`、`workshop-text-output`、`workshop-text-close`、`share-import-open`、`share-import-modal`、`share-import-input`、`share-import-error`、`share-import-cancel`、`share-import-apply`、`garage-toolbar`、`garage-sort`、`garage-filter`、`garage-empty-filtered`、`garage-rename`、`garage-rename-input`、`garage-rename-save`、`garage-frame`、`garage-time`（原时间 text 补 testid）、`garage-delete-confirm`、`garage-delete-cancel`。

**paint.vue 新增**：`paint-history-bar`、`undo-btn`、`redo-btn`。

**workshop.vue 既有保留（未删除/未改名）**：`page-workshop`、`bike-stage`、`stage-controls`、`auto-rotate`、`snapshot-btn`、`view-mode-full/exploded/group`、`fitting-entry`、`focus-label`、`focus-panel`、`attr-detail-btn`、`attr-detail-panel`、`focus-btn-${key}`、`frame-option`、`wheel-option-${axle}`、`groupset-option`、`summary-weight`、`summary-price`、`compat-save-error`、`share-link`、`garage-save`、`garage-item`、`garage-name`、`garage-load`、`garage-delete`、`garage-compat-mark`、`gear-bar`、`gear-bar-track`、`gear-lab`、`gear-strip`、`gear-ring`、`gear-cog`、`gear-ratio`、`gear-demo`、`gear-indicator`、`gear-up`、`gear-down`、`gear-step`、`gear-min`、`gear-max`、`geo-table`、`geo-row`、`gear-lab` 等。

**paint.vue 既有保留**：`page-paint`、`paint-tabs`、`paint-tab-color/design/logo`、`paint-panel-color/design/logo`、`paint-stage`、`paint-preset`、`paint-swatch`、`paint-color`、`paint-zone-primary/secondary/accent/logo`、`paint-zone-swatch-*`、`paint-hex`、`paint-hex-apply`、`paint-hex-hint`、`paint-material-solid/crackle/chameleon`、`paint-finish-*`、`paint-split-single/dual/triple`、`paint-slider-${key}`、`paint-range-output-${key}`、`paint-primary-name`、`paint-back-color`、`paint-logo-chip`、`paint-swap`、`paint-spec`、`paint-spec-card`、`paint-spec-colors`、`paint-save-name`、`paint-save`、`paint-reset`。

## 样式硬规则自查

对 `workshop.vue`、`paint.vue`、`WorkshopExportTextarea.vue`、`WorkshopGarageSelect.vue` 的 `<style>` 块脚本扫描（并由 `workshop-data.test.ts` 固化）：font-size < 20rpx 命中 0；border-radius 非白名单命中 0；box-shadow 未含 `var(--lb-e1..e4)` 命中 0；transition/animation 时长非 120/180/300/500ms 命中 0，声明均含 `var(--lb-ease-out)`；禁用色 `#ee443a/#ff625a/#ff756e/#8fb8e8` 命中 0；新增按钮通过复用 `.act-btn`/`.garage-btn`/`.modal-btn`/`.chip-btn` 基类获得 `:active`/`:focus-visible`，textarea 与 select 组件自有 `:focus-visible`；主按钮采用 `--lb-selected-bg`/`--lb-selected-text` 而非品牌红底白字以保对比度 ≥ 4.5:1；toast 仍走 `showToast`/`LbToast`。

## 遗留 / 需 lead 关注

1. **试装撤销（fitting.vue 不归本代理写域）**：`fitting.vue` 的 `cancelFitting()` 会同步连续调用 `setFrame/setWheel('front')/setWheel('rear')/setGroupSet/setPaint` 恢复快照，`undo.ts` 在微任务中把这批同步突发合并为**一步**，且各 setter 只有在值变化时才通知，因此「试装取消」在历史里自然只占一步，无需改 fitting.vue。前提是 `appUndoHistory` 单例已初始化——`workshop.vue` 导入 `features/undo` 即创建单例，而 workshop 是 `pages.json` 首页；若通过深链直接进入 fitting 且未先访问 workshop，模块可能尚未加载（H5 单页应用下从 workshop 进入 fitting 无此问题）。若需覆盖深链场景，建议 lead 在 `App.vue` 或 `fitting.vue` 中导入/使用 `appUndoHistory`。另 `fitting.vue` 的 Esc 取消试装走同一 `cancelFitting()`，同样合一步。
2. **重命名持久化绕行**：`lib/store.ts` 无 rename API 且不可改；`garageExtras.ts` 通过读取 localStorage 键 `logan-cycling-builds-v1` 的副本改写 `name` 写回，并在会话内维护 overlay 名字映射；`installGarageEnhancements(appStore)` 包装单例上的 `saveBuild`/`deleteBuild`（保存后重放 overlay 防止 store 用内存态覆盖改名，删除后清 overlay 防止幽灵项），使共享同一 store 单例的 paint 页保存不会冲掉改名。重命名后 `refreshGarage()` 同步刷新列表与计数。若浏览器存储不可用或写入失败，改名仅在当前会话生效并提示「（仅本次会话）」。若 store 未来新增 rename API，可移除该绕行。
3. **规格卡在非 H5 端**：`specCardToDataUrl` 依赖 DOM Canvas；在不支持 canvas 2d / `toDataURL` 的小程序/App 运行时（未在本环境实测）导出会走失败分支并 toast 提示，H5 走下载并可预览。`downloadDataUrlFile` 在非 DOM 环境也会失败并提示。
4. **分享裸 token 的主机地址**：用户只粘贴裸 token 时没有来源 URL，不保留分享主机；纯 token 解码后仅还原状态（再保存为方案）。未知目录 id 回退 `DEFAULT_BUILD`（与 `share.ts` 现有行为一致）。
5. **未做浏览器 E2E 目测**（本代理禁用启停服务/启浏览器深度操作）；以上为源码级静态断言 + 纯逻辑 vitest + tsc 结果，H5 视觉与剪贴板/下载/原生 select 交互待 lead 端到端验收时目检。
6. 本代理运行期间其他代理并行修改 `workshop.vue`/`paint.vue` 的 `frame-option`、`wheel-option`、`paint-zone-*` 等既有 testid 与 paint 保存逻辑；本代理仅做精确 edit，未整文件覆盖，并在最终复跑 tsc 与全量 vitest 通过（15 files / 259 tests）。
