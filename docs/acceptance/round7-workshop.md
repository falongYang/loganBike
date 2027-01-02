# Round 7 · uniapp 工坊页交互能力补齐（Workshop Enrich）

- 交付形态：`apps/uniapp`（uni-app3 + Vue3 + TS），工坊页 `apps/uniapp/src/pages/workshop/workshop.vue`
- 范围：F-WORKSHOP-002..009、F-APP-003（工坊五维指标悬浮/点按明细）
- 写域内改动：
  - `apps/uniapp/src/pages/workshop/workshop.vue`（803 → 1708 行）
  - `apps/uniapp/src/components/WorkshopGear.ts`（新建，122 行，纯 TS 计算模块，无框架依赖）
  - `apps/uniapp/tests/workshop-gear.test.ts`（新建，212 行，17 个纯逻辑单测）
  - `docs/acceptance/round7-workshop.md`（本报告）
- 未改动：`apps/uniapp/src/lib/**`、已有组件（FittingPanel / CompatibilityPanel / LbSlider / LbToast / toast.ts）、其它页面、App.vue、pages.json、根 `src/**`、`docs/spec/**`、`tools/**`、`tests/**`；未跑 git、未启停服务、未跑 uni build、未装包。

## 一、逐条验收状态

| 条目 | 状态 | 实现与代码位置 | 关键 testid |
| --- | --- | --- | --- |
| F-WORKSHOP-002 几何对比表增强 | done（基线已满足，核对后保持未改） | 表格数值直接取自 `summary.value.frame`（catalog `FRAMES` 的 `geometry` 字段）：`workshop.vue:188` `geo-table`、`workshop.vue:200-210` `geo-row`，`:class="{ 'is-current': state.frameId === frame.id }"` 随 store 订阅刷新 `state`（`workshop.vue:557` onReady 的 `appStore.subscribe`），切换 `setFrame` 后当前行高亮跟随。 | `geo-table`、`geo-row`（保留） |
| F-WORKSHOP-005 齿比实验室 | done | 按钮「试转档位」：`workshop.vue:270` `gear-demo`（role=button tabindex=0，`aria-controls="gear-strip"`，`:aria-expanded="gearOpen ? 'true' : 'false'"`，点击/Enter/Space 调 `toggleGearDemo` `workshop.vue:607`），带 `gear-indicator` 摘要（`workshop.vue:280`）；`v-show="gearOpen"` 的 `gear-strip`（`workshop.vue:286`）。降档 `gear-down`（`workshop.vue:292`）→ `shiftGear(-1)`，升档 `gear-up`（`workshop.vue:305`）→ `shiftGear(1)`，`shiftGear`（`workshop.vue:611`）调纯函数 `stepGear`，1..12 循环、1 降档→12、12 升档→1。显示：档位步进 `gear-step`（`workshop.vue:302`）、牙盘 T `gear-ring`（320）、飞轮 T `gear-cog`（324）、齿比 `gear-ratio`（328，`ratio.toFixed(2)`）、最小/最大传动比 `gear-min`/`gear-max`（336/339）、比例条 `gear-bar`（332，`width: gearModel.percent + '%'`）。数据来自 `summary.value.groupset` 的 `crank`/`cassette`，由 `gearModel`（`workshop.vue:467`）实时计算，切换套件（`setGroupSet` → subscribe 更新 summary）后牙盘/飞轮/范围/比例条立即重算。纯计算模块 `apps/uniapp/src/components/WorkshopGear.ts`：`parseTeeth:40`、`resolveChainrings:48`、`resolveCogBounds:54`、`buildCogs:61`、`wrapGear:69`、`stepGear:77`、`clampPercent:82`、`formatGearStep:88`、`computeGearState:93`。样式 `workshop.vue:1465` 起（`.gear-demo`）与 `workshop.vue:1521` 起（`.gear-strip`）。 | `gear-lab`、`gear-demo`、`gear-indicator`、`gear-strip`、`gear-down`、`gear-up`、`gear-step`、`gear-ring`、`gear-cog`、`gear-ratio`、`gear-bar-track`、`gear-bar`、`gear-min`、`gear-max` |
| F-WORKSHOP-006 部件聚焦 | done | 8 个按钮 `workshop.vue:352-368`，由 `FOCUS_BUTTONS`（`workshop.vue:443-452`）生成，与旧版 `src/ui.ts:68` 的 8 项一致：牙盘(crank→drivetrain)、前拨(frontDerailleur→drivetrain)、飞轮(cassette→drivetrain)、后拨(rearDerailleur→drivetrain)、手变(shifter→cockpit)、拨片(paddle→cockpit)、前夹器(frontBrake→frontWheel)、后夹器(rearBrake→rearWheel)。按钮 `focus-btn focus-btn-<key>`（`data-testid="focus-btn-${item.key}"`，`workshop.vue:358`），`:aria-pressed="focusKey === item.key"` 互斥（单一 `focusKey` 状态）；点击/Enter/Space → `focusPart(part, key)`（`workshop.vue:630`）：置 `focusKey`、`viewMode='detail'`，先 `bike.setViewMode('detail')` 再 `bike.focus(part)`。再点其它按钮会更新 `focusKey` 并重新 `focus` 新部件；重复点同一按钮保持该视角。左下角标签 `workshop.vue:61`（`focus-label`，样式 `workshop.vue:932`）显示 `focusLabelText`（`workshop.vue:471`）：聚焦时 `<部件名> / <当前套件名>`，未聚焦时只显示当前套件名。点「整车/分解」→ `setViewMode`（`workshop.vue:640`）清 `focusKey` 并设置场景模式，聚焦按钮全部 `aria-pressed="false"`，标签回到仅套件名。 | `focus-panel`、`focus-btn-crank`、`focus-btn-frontDerailleur`、`focus-btn-cassette`、`focus-btn-rearDerailleur`、`focus-btn-shifter`、`focus-btn-paddle`、`focus-btn-frontBrake`、`focus-btn-rearBrake`、`focus-label`、`current-part` |
| F-WORKSHOP-007 查看模式 | done | 段选 `workshop.vue:8-32`：`view-mode-full`（整车）/`view-mode-exploded`（分解），role=button + tabindex=0 + `:aria-pressed`，点击/Enter/Space 调 `setViewMode('full' \| 'exploded')`（`workshop.vue:640`）→ `bike.setViewMode(mode)` 并清聚焦态。进入其它 tab / 卸载：`onHide`（`workshop.vue:582`）与 `onUnmounted`（`workshop.vue:588`）调用 `resetViewForHide()`（`workshop.vue:651`）→ `viewMode='full'`、`focusKey=''`、清 `activeAttr/hoverAttr`、`bike?.setViewMode('full')`；`onShow`（`workshop.vue:574`）返回本页时再次调用作为双保险。 | `stage-controls`、`view-mode-full`、`view-mode-exploded` |
| F-WORKSHOP-008 自动旋转 | done | `workshop.vue:37-48` `auto-rotate`：`:aria-pressed="autoRotate"`，文案 `{{ autoRotate ? '停止旋转' : '自动旋转' }}`，点击/Enter/Space → `toggleAutoRotate`（`workshop.vue:646`）翻转状态并 `bike?.setAutoRotate(autoRotate.value)`；挂载时 `applySceneState`（`workshop.vue:617`）会把当前状态同步给场景。 | `auto-rotate` |
| F-WORKSHOP-009 摄影 PNG | done | `workshop.vue:49-53` `snapshot-btn`（文本「摄影 PNG」）→ `takeSnapshot`（`workshop.vue:688-712`）：`bike?.snapshot()` 返回 dataURL，校验 `data:image/png` 前缀与 `document` 可用；创建 `<a download="LOGAN-${summary.value.frame.id}-${Date.now()}.png">`，设置 href/rel/display，append 到 body 后 `click()`；成功 `showToast('摄影完成', 'success')`（复用 `components/toast.ts` 的 showToast + 页面 `<LbToast />` `workshop.vue:396`）。失败分支（场景未挂载 / snapshot 抛错或返回空/非 PNG / document 不可用）只 `showToast('暂时无法生成摄影图片，请稍后重试', 'warning')`，不创建链接、不产生文件；`finally` 移除临时链接。 | `snapshot-btn` |
| F-APP-003 指标悬浮明细 | done | 五维指标条整行可交互（`workshop.vue:110-133`）：每行 `.attr-row` 加 `data-testid="attr-detail-btn"`、`:data-attr-key="key"`、role=button、tabindex=0、`:aria-expanded="shownAttr === key"`、`:aria-label="<维度>指标明细"`；click 展开（触摸端主路径），mouseenter 悬停预展（辅助），点其它行切换，再点同一行收起（`toggleAttr` `workshop.vue:673`；`onAttrHover/onAttrLeave` `workshop.vue:678/683`），`Escape`/`Esc` 收起（`handleWindowKeydown` `workshop.vue:665`，`onShow` 注册 / `onHide` 与 `onUnmounted` 移除）。明细面板 `workshop.vue:135-166`（`attr-detail-panel`，`v-if="attrDetail"`，`role="region"`，`:data-attr-key`）数据全部来自 store 的 `BuildSummary`：`attrDetail`（`workshop.vue:500`）基于 `summary.attributes[key]`、`summary.compareAttributes[key]`（相对默认装车基准的差值，基准值 = 当前值 − 差值）以及四部件各自的 `part.attributes[key]`（车架/前轮/后轮/套件，`summary.frame/frontWheel/rearWheel/groupset`）；展示当前值、相对默认差值、四部件构成与差值来源说明，无硬编码数值。另保留并补全重量/价格单元格 `title` 悬浮明细：`summary-weight`（`workshop.vue:98`）/`summary-price`（`workshop.vue:102`），`weightTitle`（`workshop.vue:478`）/`priceTitle`（`workshop.vue:488`）由四部件重量/价格与合计生成（与旧版 `src/ui.ts:862` `metricTitles` 同结构，`\n` 分隔）。样式 `workshop.vue:1099`（`.attr-hint`）、`1113`（`.attr-row`）、`1139`（`.attr-row.is-open`）、`1172`（`.attr-detail`）起。 | `summary-weight`、`summary-price`、`attr-detail-btn`、`attr-detail-panel`、`attr-detail-title`、`attr-detail-delta`、`attr-detail-parts`、`attr-detail-note` |

## 二、场景层行为与调用顺序说明（重要）

- 旧版 `src/ui.ts` 的部件聚焦顺序是 `bike.focus(part)` 后跟 `bike.setViewMode('detail')`。核对 `apps/uniapp/src/lib/bikeScene.ts` 发现：`setViewMode(mode)` 在模式发生变化时会启动相机 tween 到该模式的预设位姿，因此「先 focus 再 setViewMode('detail')」会把刚聚焦的部件相机覆盖回默认 detail 位姿（旧版里单车架等视角会受影响）。
- 本次实现固定为「先 `setViewMode('detail')`，再 `focus(part)`」（`workshop.vue:630-637`）：`focusPart` 先同步 `viewMode = 'detail'`，调用 `bike.setViewMode('detail')`，再 `bike.focus(part)`，最终相机位姿由 `focus(part)` 决定，8 个按钮每次点击都会重新 `bike.focus(part)`，可反复切换其它部件视角。
- 场景层 `FocusPart` 仅有 `'frame' | 'frontWheel' | 'rearWheel' | 'drivetrain' | 'cockpit'` 5 个值（`lib/types.ts`）；工坊 8 个按钮映射后其中 4 个共用 `drivetrain`、2 个共用 `cockpit`，因此这 8 个按钮在 3D 场景中实际对应 5 个相机预设（与旧版完全一致，受限于只读 lib 的 FocusPart 类型，未改 lib、未伪造相机）。UI 选中态仍按 8 个按钮独立维护 `focusKey`，互斥且标签显示具体部件名。
- 自动旋转：`applySceneState` 在 onReady 初次 `bike.update(state)` 后调用一次，把 `autoRotate` 布尔量通过 `bike.setAutoRotate` 下发，保证初始同步；切换按钮时即时下发。

## 三、新增 testid 清单

状态区/工具栏：
- `stage-controls`（工具栏容器）、`view-mode-full`、`view-mode-exploded`、`auto-rotate`、`snapshot-btn`、`focus-label`（左下角「部件 / 当前套件」，内层文本 id=`current-part`）

指标明细（F-APP-003）：
- `summary-weight`、`summary-price`（单元格，带 `title` 悬浮明细）
- `attr-detail-btn`（五维每行，带 `data-attr-key`；`aria-expanded`/`aria-label`）
- `attr-detail-panel`、`attr-detail-title`、`attr-detail-delta`、`attr-detail-parts`、`attr-detail-note`

齿比实验室（F-WORKSHOP-005）：
- `gear-lab`、`gear-demo`、`gear-indicator`、`gear-strip`、`gear-down`、`gear-up`、`gear-step`、`gear-ring`、`gear-cog`、`gear-ratio`、`gear-bar-track`、`gear-bar`（填充条，宽度百分比）、`gear-min`、`gear-max`

部件聚焦（F-WORKSHOP-006）：
- `focus-panel`
- `focus-btn-crank`、`focus-btn-frontDerailleur`、`focus-btn-cassette`、`focus-btn-rearDerailleur`、`focus-btn-shifter`、`focus-btn-paddle`、`focus-btn-frontBrake`、`focus-btn-rearBrake`（模板 `focus-btn-${item.key}`，`workshop.vue:358`）

保留的原有 testid（未回退，位置核对）：
- `fitting-entry`（L70）、`share-link`（L86）、`garage-save`（L87）、`compat-save-error`（L91）、`frame-option`（L169）、`geo-table`（L188）、`geo-row`（L202）、`groupset-option`（L248）、`garage-item`（L378）、`garage-compat-mark`（L386）、`garage-load`（L390）、`garage-delete`（L391）；以及 `wheel-option-<axle>`、`CompatibilityPanel`、`LbToast`。

## 四、纯逻辑模块与单测

模块 `apps/uniapp/src/components/WorkshopGear.ts`（不 import 任何运行时依赖，仅 `import type { GroupSet }`）：
- `parseTeeth(spec)`：正则抽取齿数并过滤非正/非有限值。
- `resolveChainrings(crank)`：降序牙盘列表（空回退 `[50]`）；`resolveCogBounds(cassette)`：飞轮最小/最大齿（空回退 `[11, 34]`）。
- `buildCogs(minCog, maxCog, speeds = 12)`：按股票飞轮范围等距取整生成 12 片（`11-34T` → 11,13,15,17,19,21,24,26,28,30,32,34；`11-30T` → 11,13,15,17,19,21,22,24,26,28,29,30；`10-28T` → 10,12,13,15,17,18,20,21,23,25,26,28）。说明：catalog 只存范围字符串，lib 无逐片齿数表；12 片按范围线性等距取整为确定性算法，不引入外部数据，测试中显式固化期望。
- `wrapGear(gear, speeds=12)` / `stepGear(gear, delta)`：1..12 回绕；`clampPercent(value)`：clamp 0..100（非有限值→0）。
- `formatGearStep(gear, speeds)`：两位补零 `01 / 12`。
- `computeGearState(groupset, gear)`：前 6 档（1..6）使用大牙盘、后 6 档（7..12）使用小牙盘（单牙盘组则始终用该盘）；`ratio = ring / cog`；`minRatio = min(chainrings) / maxCog`；`maxRatio = max(chainrings) / minCog`；`percent = clampPercent((ratio - minRatio) / (maxRatio - minRatio) * 100)`，除零时返回 0。

单测 `apps/uniapp/tests/workshop-gear.test.ts`（17 个用例，全部直接读取 `lib/catalog.ts` 的真实 `GROUPSETS`，未硬编码假套件）：
- 规格解析（4）：`parseTeeth`/`resolveChainrings`/`resolveCogBounds` 对 '11-34T'、'11-30T'、'10-28T'、'50/34T'、'54/40T'、'48/35T'、'52/36T' 的解析与排序。
- 飞轮插值（3）：11-34T 固定期望 12 片、10-28T 固定期望 12 片、11-30T 首尾/片数/严格递增/范围检查。
- 档位循环（3）：`wrapGear` 边界、`stepGear` 1↔12 回绕、连续 12 次升档回到原档且始终在 1..12。
- 比例条 clamp（2）：0/负值/超 100/NaN/Infinity。
- DURA-ACE Di2 状态（3）：第 1 档 54×11T（ratio 54/11、min 40/34、max 54/11、percent 100）、第 12 档 40×34T（percent 0）、前 6 档大牙盘/后 6 档小牙盘且齿比与 percent 随档位递减、与公式一致。
- 套件切换重算（2）：真实 GROUPSETS 中 SRAM RED AXS 第 5 档（48×17T、ratio 48/17、min 35/28、max 48/10、percent 按公式）与第 7 档（35×20T）；4 款套件首档 percent=100、末档 percent=0；空规格回退 `[50]`/`[11,34]` 且无 NaN。

## 五、验证结果（本代理实测，写域允许范围内）

- `cd apps/uniapp && npx tsc --noEmit` → 退出码 0，0 error（`onShow` 双保险补丁后复跑）。
- `cd apps/uniapp && ../../node_modules/.bin/vitest run --config tests/vitest.config.ts` → 退出码 0；`Test Files 5 passed (5)`、`Tests 76 passed (76)`，其中 `tests/workshop-gear.test.ts (17 tests)` 全部通过；其余为并行代理/基线已有测试文件（compatibility 6、hud-regression 18、rideRecords 31、fitting 4）。
- SFC 编译自检：用仓库已安装的 `@vue/compiler-sfc` 对 `workshop.vue` 做 `parse` + `compileScript` + `compileTemplate`（带 bindingMetadata）→ 无 error，绑定 71 项（非 uni build）。
- 静态样式自检（脚本逐条核对新增规则，未运行会写文件的 tools 脚本）：无 `font-size < 20rpx`；`border-radius` 仅 8/12/16/999rpx（及 token px）；新增 `box-shadow` 均包含 `var(--lb-e1)`；`transition` 时长仅 120/180ms 且缓动 `var(--lb-ease-out)`；未出现禁用色 `#ee443a/#ff625a/#ff756e/#8fb8e8`；所有新增可点类（`seg-btn`、`tool-btn`、`attr-row`、`gear-demo`、`gear-shift-btn`、`focus-btn`）均有 `:active`、`:focus-visible` 及 transition；未在 class 内写纯 glow box-shadow（focus-visible 使用 `var(--lb-e1), var(--lb-glow-focus)`）。
- 未运行（写域/任务约束）：uni build、启停服务、git 操作、Playwright/真机动态 e2e（由 lead 统一门禁验收）。

## 六、遗留 / 待 lead 动态验收关注点

1. 相机顺序：`focusPart` 采用 `setViewMode('detail')` → `focus(part)`，依赖只读 `bikeScene.ts` 的 `focus` 在 `setViewMode` 之后覆盖位姿；若后续 lib 调整 `focus`/`setViewMode` 的相机 tween 语义，需要回归 8 个按钮的视角切换（4 个 drivetrain 按钮共享同一预设是 lib `FocusPart` 类型现状，非缺陷）。
2. 飞轮齿数：`11-30T` 等未在 catalog 提供逐片齿数，`buildCogs` 采用范围等距取整；如产品要求严格真实齿片序列，需要 catalog/lib 补数据（超出本代理写域）。
3. 自动旋转状态在切换 tab 后依赖 uni-app H5 tab 页保活（与 fitting 页 `onReady` 挂载模式一致）；`onShow` 会复位为整车视角但不重置 `autoRotate`/`gear`，刷新页面后按初始值 `false`/`1` 复位（规格未要求持久化）。
4. 动态 e2e 未在本代理执行：390×844 移动视口下 `.stage-controls` 三个控件在舞台右上角一行（flex-wrap），「部件 / 当前套件」在左下角，数值溢出、遮挡与真实 PNG 下载需由 lead 在浏览器实测确认；`tools/acceptance/overflow-check2.mjs` 中 `.summary-card`/`.attr-row` 溢出检查请留意新增 `.attr-hint` 与展开的 `.attr-detail` 文本换行表现。
5. `onShow` 首次触发早于 `onReady`（此时 `bike` 为空），`resetViewForHide` 只改本地状态、无副作用；从其它 tab 返回时会再次复位为 full（与 onHide 双保险）。
