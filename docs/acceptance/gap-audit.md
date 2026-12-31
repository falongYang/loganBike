# loganBike uni-app 功能与视觉差距审计（gap-audit）

> 审计对象：`apps/uniapp`（uni-app Vue3 H5，最终交付形态）；对照基线：`src/`（旧版单页 Vite 参考实现）。
> 审计方式：只读静态审计（逐文件阅读 + grep 取证，未运行 dev server、未启动浏览器、未改动任何源码/规格/配置）。
> 审计依据：`docs/spec/功能细化清单.md`、`docs/spec/视觉打磨规范.md`、`docs/spec/视角与人物管理规格.md`、`docs/spec/角色形象系统规格.md`。
> 审计时点：2027-01-01 02:25（Asia/Shanghai）。
> 参数数据（车架/轮组/套件尺寸与重量等数值口径）不在本审计范围，由 `realism-data.md` 审计负责。

---

## 0. 结论摘要

| 指标 | 结果 |
|---|---|
| 功能矩阵总条数 | 49（现状 37：F-APP 4 / F-WORKSHOP 10 / F-PAINT 8 / F-FITTING 6 / F-HUD 6 / F-DATA 3；新功能 12：F-NEW-001..012） |
| implemented（严格口径：规格交互+全部验收标准均被 uniapp 代码覆盖） | **0 / 49（0%）** |
| partial（骨架/底层函数存在，但验收标准不满足或用户不可达） | **11 / 49（22.4%）** |
| missing（无代码或仅占位页） | **38 / 49（77.6%）** |
| not-verifiable-statically（功能维度） | 0 |
| 路由覆盖 | 5 个 tab 页存在（workshop / paint / fitting / hud / role），其中 3 个是纯占位；**车库/方案详情/分享/导出/角色编辑均无路由** |
| 视觉 §五 A/B/C/D | A：0 达标（1 部分、1 缺失、6 未达标、1 仅静态部分）；B：0 达标（3 部分/仅参数在、12 未达标）；C：0/10；D：0 达标（1 部分、1 未达标、1 需目检） |
| 视角/人物 AC（26 条） | **0 / 26 实现**（RideCameraMode/RiderProfile/riderGroup 全部不存在） |
| 角色形象 P0 勾选项（9 条） | **0 / 9 实现** |
| 旧版能力在 uniapp 中未迁移 | 至少 6 大类（见 §6），其中 5 项为最关键阻断 |

**根因判断**：`apps/uniapp` 是一个"骨架已搭、底层库照搬、页面仅完成装车页车架/轮组/套件选择 + 涂装页主色/预设/重置"的脚手架。`apps/uniapp/src/lib/{bikeScene,catalog,types,store,share}.ts` 与根 `src/` 逐字一致（仅各加 1 行文件头注释），所以**三维能力、数据模型、store 与分享 codec 的"引擎"都在，但 `ui.ts`（1435 行）与 `styles.css`（689 行）两套旧版 UI 层完全没有迁移**；fitting/hud/role 三个 tab 是静态文案占位页。

**一句话结论**：当前 uniapp 交付形态**不能通过验收**——功能覆盖 0/49 完整项、视觉红线与 token 体系整体未落地、视角/人物/角色三项规格完全未开工；必须按 §4 拒收清单分批补齐后才可进入验收。

---

## 1. 审计基线与证据口径

### 1.1 uniapp 文件清单（共 17 个源文件，3653 行）

| 文件 | 行数 | 定位 |
|---|---|---|
| `apps/uniapp/src/App.vue` | 24 | 仅 onLaunch 空钩子 + 全局 `page` 背景/字体（无 token/全局样式） |
| `apps/uniapp/src/main.ts` | 9 | `createSSRApp(App).mount`；未做 store/bike/ui 启动接线 |
| `apps/uniapp/src/pages.json` | 46 | 5 个 tab 页 + tabBar |
| `apps/uniapp/src/manifest.json` | 17 | h5 hash 路由，标题"LOGAN BIKE 装车工坊" |
| `apps/uniapp/src/lib/types.ts` | 163 | 与根 `src/types.ts` 逻辑逐字一致（+1 行注释） |
| `apps/uniapp/src/lib/catalog.ts` | 493 | 与根 `src/catalog.ts` 逐字一致（+1 行注释） |
| `apps/uniapp/src/lib/store.ts` | 347 | 与根 `src/store.ts` 逐字一致（+1 行注释） |
| `apps/uniapp/src/lib/share.ts` | 100 | 与根 `src/share.ts` 逐字一致（+1 行注释）；**无任何页面引用** |
| `apps/uniapp/src/lib/bikeScene.ts` | 1725 | 与根 `src/bikeScene.ts` 逐字一致（+1 行注释） |
| `apps/uniapp/src/lib/runtime.ts` | 9 | `appStore` 单例 + 导出 `createBikeScene`（每页独立 canvas） |
| `apps/uniapp/src/pages/workshop/workshop.vue` | 291 | 唯一完整页面（车架/前后轮/套件 + 摘要），缺几何表/齿比/舞台控制/保存/车库 |
| `apps/uniapp/src/pages/paint/paint.vue` | 180 | 仅主色 24 色卡 + 6 预设 + 重置 |
| `apps/uniapp/src/pages/fitting/fitting.vue` | 86 | **纯占位页**（"占位页 · 业务逻辑接入中"） |
| `apps/uniapp/src/pages/hud/hud.vue` | 85 | **纯占位页**（"占位页 · 骑行遥测界面接入中"） |
| `apps/uniapp/src/pages/role/role.vue` | 67 | **纯占位页**（"占位页 · 人物形象系统后续接入"） |
| `apps/uniapp/scripts/smoke.cjs` | — | Playwright 烟测：仅 4 个 tab + 车架选项 ≥6 + canvas 存在；**未覆盖"角色"tab** |

### 1.2 路由 / tabBar 覆盖核对

`apps/uniapp/src/pages.json:3-22` 注册 5 页：`pages/workshop/workshop`、`pages/paint/paint`、`pages/fitting/fitting`、`pages/hud/hud`、`pages/role/role`；`pages.json:33-44` tabBar 5 项（装车工坊/涂装工坊/赛道内改装/骑行 HUD/角色）。

| 规格/旧版视图 | uniapp 路由 | 实际内容 |
|---|---|---|
| 装车工坊 workshop | `pages.json:4` | 有，部分实现（§3.2） |
| 涂装工坊 paint | `pages.json:8` | 有，仅主色/预设（§3.3） |
| 赛道内改装 fitting | `pages.json:12` | 占位页（`fitting.vue:5`） |
| 骑行 HUD hud | `pages.json:16` | 占位页（`hud.vue:5`） |
| 角色 role（新） | `pages.json:20` | 占位页（`role.vue:5,15`） |
| 车库 / 方案列表 | **无** | `F-DATA-001`、`F-NEW-003/010` 无落点 |
| 方案详情 / 导出 | **无** | `F-NEW-003` 无落点 |
| 分享 / 粘贴导入 | **无** | `F-DATA-002`、`F-NEW-009` 无落点（`share.ts` 死代码） |
| 角色编辑 / 捏脸 | **无** | 角色规格 P0 编辑器无落点 |

此外：旧版是单页 4 视图（`src/types.ts:1` 的 `AppView` 只有 workshop/paint/fitting/hud；uniapp `lib/types.ts:2` 同样没有 `role`），uni-app 用 5 个 tab 页平铺；`document.title` 由 `pages.json:5,9,13,17,21` 的 `navigationBarTitleText` 页面级设置，**没有**旧版 `switchView` 的"离开 HUD 停骑/停录、进入 fitting 捕基线、非激活页签防误触（scopeOptionSelectors）"等切换副作用（旧版 `src/ui.ts:606-629, 939-967`）。

### 1.3 状态定义

| 状态 | 含义 |
|---|---|
| implemented | 规格所述交互流程 + 全部验收标准均能在 uniapp 代码中找到对应实现（允许 uni-app 语法适配） |
| partial | 部分能力/底层函数存在，但验收标准至少一条不满足，或用户不可达（无 UI 入口/占位页） |
| missing | uniapp 中无任何对应实现（仅有规划文案或不存在） |
| not-verifiable-statically | 无法仅凭静态代码判定，需明确验证方法（浏览器目检/动态实测/自动断言） |

> 本次功能矩阵 49 条均以代码可静态判定；需运行验证的项在"缺口/备注"列注明。

---

## 2. 功能矩阵（49 条逐条）

### 2.1 全局 F-APP（4 条）

| 编号 | 功能 | 状态 | 证据（apps/uniapp/src） | 缺口说明 / 验收方法 |
|---|---|---|---|---|
| F-APP-001 | 视图导航 | **partial** | `pages.json:3-22`（5 页）、`pages.json:33-44`（tabBar 5 项）、`workshop.vue:111-122` / `paint.vue:64-74`（各自 onReady 挂载独立 canvas）、`lib/runtime.ts:1-9`（store 单例、控制器每页独立） | tab 切换由 uni-app 原生 tabBar 承担、页面标题由 `navigationBarTitleText` 设置，**但**：① 无"离开 hud 必须 stopRide（含取消录制）"（旧版 `src/ui.ts:942,1144-1155`）；② 无共享摘要面板及"paint/hud 隐藏"规则；③ 无 `scopeOptionSelectors` 防跨页误触；④ 无进入 fitting 捕获快照基线；⑤ 规格为 4 视图，uni-app 多出 role 占位；⑥ tabBar 无图标。判定：E2E 自动（切 tab 后断言状态/录制停止）+ 目检。 |
| F-APP-002 | 摘要计算与展示 | **partial** | `lib/store.ts:64-80`（属性公式）、`:103-130`（computeSummary，重量 `:117-119` toFixed(3)、价格 `:126`）、`workshop.vue:8-28`（摘要卡）、`:12`（**toFixed(2)**）、`:16`（价格千分位）、`:19-26`（五维条 + delta） | 计算口径在 store 内正确（与旧版逐字一致），但展示层：① 重量只显示 **2 位小数**（`workshop.vue:12`），违反"3 位小数 + kg"；② 仅 workshop 有摘要，paint/hud 无该面板；③ 属性条宽度直接 `summary.attributes[key]+'%'`（`workshop.vue:23`），无 clamp 兜底（store 已 clamp 到 40–100，静态看不会溢出，需 E2E 断言）；④ 无效 id 回退在 `store.ts:82-101` resolveParts 已实现。判定：单测（store 层可直接跑）+ E2E 目检数值。 |
| F-APP-003 | 指标悬浮明细 | **missing** | `workshop.vue:8-28` 摘要卡无 title/悬浮明细；全 uniapp 无 `metricTitles` 对应代码 | 旧版 `src/ui.ts:711-725` 的 4 行部件分解 + 合计 title 未迁移。uni-app 是触屏 H5，需设计替代交互（点击/长按弹层）或保留 title。判定：自动（DOM title/弹层文本断言）。 |
| F-APP-004 | Toast 反馈 | **missing** | 全仓 grep `toast` 0 命中（各页无 toast 元素、无 `uni.showToast`、无 toast 组件） | 顶部 toast、aria-live=polite、2.8s 自动隐藏、连续调用重置计时器、tone 变体、reduced-motion 降级全部缺失（旧版 `src/ui.ts:630-640`）。需新建共享 toast 组件并在 App.vue/main.ts 接线。判定：自动（按时间断言可见性/文本）+ 目检变体样式。 |

### 2.2 装车工坊 F-WORKSHOP（10 条）

| 编号 | 功能 | 状态 | 证据（apps/uniapp/src） | 缺口说明 / 验收方法 |
|---|---|---|---|---|
| F-WORKSHOP-001 | 车架选择 | **partial** | `workshop.vue:30-47`（车架 section）、`:33-45`（v-for FRAMES 卡片，`:37` active、`:38` `data-testid="frame-option"`、`:40` `@click appStore.setFrame`）、`lib/store.ts:277-280`（setFrame 校验目录 + commit） | 6 款可选、选中态、3D 换车架（`bikeScene.ts:1407` update）已具备；**缺**：① 几何对比表当前行高亮（表本身不存在，见 002）；② 舞台标题区车名/品牌/定位更新（旧版 `src/ui.ts` renderState 中有）；③ 卡片 `aria-pressed`（uni-app 用 `view`，无 aria/button 语义，可及性不达标）；④ 重复同 id 短路依赖 `store.ts:50-58` statesEqual + commit，静态看已具备，需 E2E 确认。判定：E2E 自动 + 目检。 |
| F-WORKSHOP-002 | 几何对比表 | **missing** | `workshop.vue:1-89` 模板仅摘要卡/车架/轮组/套件四段；全 uniapp 无 geometry 表渲染；数据在 `lib/catalog.ts:25,35,45,55,65,75`（6 行 geometry） | 静态 6 行车架 stack/reach/头管角/座管角/轴距表、当前行 `is-current`、"56 号标称近似值"标注、hover + tabular-nums（视觉 C6）全部缺失。判定：自动（表数据与 catalog 比对、选中行随车架切换）。 |
| F-WORKSHOP-003 | 套件选择 | **partial** | `workshop.vue:70-86`（套件 section）、`:73-84`（v-for GROUPSETS，`:77` active、`:78` `data-testid="groupset-option"`、`:79` setGroupSet）、`lib/store.ts:289-292` | 4 款套件可选、选中态已有；验收标准"齿比范围随套件变化（105 Di2 50/34×11-34）"因齿比实验室缺失而**不满足**（F-WORKSHOP-005）。判定：E2E（选 105 Di2 后若齿比实验室补齐须断言范围变化）。 |
| F-WORKSHOP-004 | 前后轮独立选择 | **partial** | `workshop.vue:49-68`（前/后独立区）、`:51` `v-for axle in ['front','rear']`、`:54-65` 每轴 19 个轮组卡、`:58` active、`:59` `data-testid="wheel-option-${axle}"`、`:60` setWheel、`:63` 展示 feature/侧风；`lib/store.ts:282-287` | 19 款前后独立选择与混搭**已具备**（改为内联双列网格，非旧版 popover）；**缺**：① 触发器 + popover 交互（互斥打开、`closeWheelPickers`）；② Esc 关闭全部（uni-app H5 需自行绑键盘）；③ 触发器显示当前轮组全名（现在所有 19 项全量平铺，无"当前选中"触发器文案）；④ 选项选择器按激活页签改名防跨页误触。判定：E2E 自动 + 目检（移动端平铺体验另评）。 |
| F-WORKSHOP-005 | 齿比实验室 | **missing** | `workshop.vue` 无试转档位/升降档/齿比条；全 uniapp 无 `gear` 状态与解析函数（旧版 `src/ui.ts:101-104, 675-710` 未迁移） | "试转档位"展开/收起、12→1/1→12 循环、crank 降序解析、cassette 线性插值、齿比条、最小最大传动比、"当前牙盘/飞轮 T"全部缺失。判定：自动单测（解析规则）+ E2E 交互。 |
| F-WORKSHOP-006 | 部件聚焦 | **missing** | 3D 层有 API：`lib/bikeScene.ts:1427` `focus(part)`；**页面无任何调用**（`workshop.vue` 无 focus 按钮/状态） | 8 个聚焦按钮（牙盘/前拨/飞轮/后拨/手变/拨片/前后夹器）、与 `setViewMode('detail')` 联动、按钮互斥选中态、左下角"部件 / 当前套件"、整车/分解清除聚焦全部缺失。判定：E2E + 目检。 |
| F-WORKSHOP-007 | 查看模式（整车/分解） | **missing** | 3D 层 `lib/bikeScene.ts:1412` `setViewMode` 存在；页面无调用 | 整车/分解按钮、aria-pressed、4 组爆炸过渡、切换 paint/fitting/HUD 强制 full 全部缺失。判定：E2E（点击后截图/比较）+ 目检。 |
| F-WORKSHOP-008 | 自动旋转 | **missing** | 3D 层 `lib/bikeScene.ts:1449` `setAutoRotate` 存在；页面无调用 | "自动旋转/停止旋转"切换与 aria-pressed 缺失。判定：E2E。 |
| F-WORKSHOP-009 | 摄影 PNG | **missing** | 3D 层 `lib/bikeScene.ts:1652` `snapshot()` 存在（返回 dataURL，需运行时确认非空）；页面无按钮 | 摄影 PNG 按钮、`<a download>` 下载 `LOGAN-<frameId>-<ts>.png`、toast "摄影完成"、失败 toast 全部缺失。判定：E2E（下载事件断言文件名/非空 PNG）+ 目检。 |
| F-WORKSHOP-010 | 方案保存入口 | **missing** | `workshop.vue` 无名称输入框/保存按钮；`lib/store.ts:312-323` `saveBuild` 存在（供将来调用） | 名称输入（≤40、`autocomplete=off`）、"确认装车 · 保存方案"按钮、空名回退、保存到车库顶部、清空输入、toast 全部缺失；且 `store.ts:316` 空名回退为 `方案 ${savedBuilds.length + 1}`，**与规格"<车名> 定制方案"不一致**（需在 UI 层传名字或改 store 口径）。判定：E2E 自动。 |

### 2.3 涂装工坊 F-PAINT（8 条）

| 编号 | 功能 | 状态 | 证据（apps/uniapp/src） | 缺口说明 / 验收方法 |
|---|---|---|---|---|
| F-PAINT-001 | 三页签 | **missing** | `paint.vue:1-46` 模板只有"主色"与"涂装预设"两段；无 tablist/panel hidden/activeZone 联动 | 分色设计 / 颜色与漆面 / 车标 LOGO 三页签互斥切换、进入 LOGO 强制 `activeZone='logo'`、面板可见性正确全部缺失。判定：E2E + 目检。 |
| F-PAINT-002 | 涂装预设 | **partial** | `paint.vue:27-43`（预设行）、`:30-38`（6 预设 chip，`@click applyPreset`）、`:87-89`（`setPaint({...preset.paint})` 全量覆盖）、`:70-73` 订阅驱动 3D `bike.update`；`lib/catalog.ts:399-424`（6 预设） | 6 套预设可应用且即时反映到 3D（静态可判）；**缺**：① toast "已应用预设「名称」"（无 toast 体系）；② 5 项（primary/secondary/accent/finish/material）全等高亮——`paint.vue:176-179` 有 `.preset-chip.active` 样式但**模板从未绑定 active**（`:30-38` 无 `:class`），高亮逻辑完全缺失（旧版 `src/ui.ts:645-652, 846` 未迁移）。判定：E2E（应用后断言 chip 选中态、手动改色后消失）。 |
| F-PAINT-003 | 配色分区 | **partial** | `paint.vue:8-25`（24 色卡）、`:83-85`（`applyPrimary` 只写 `{activeZone:'primary', primary}`）；`lib/types.ts:6`（PaintZone 4 值） | 只有"主色"一个分区入口，无主色/中段/副色/LOGO 四个分区按钮，HEX/取色器/24 色卡按分区联动全部缺失（secondary/accent/logo 无法通过 UI 修改）。判定：E2E + 目检。 |
| F-PAINT-004 | 色值编辑 | **partial** | `paint.vue:11-24`（24 色卡，`:16` active 比对、`:20` applyPrimary → `setPaint({primary: color.hex})`）、`:83-85` | 只有 24 色卡且只作用于主色；**缺**：① 取色器 `input[type=color]`；② HEX 文本输入（合法写入/非法 `is-invalid` 不写/change 回填 + toast"请输入 6 位 HEX 色值"/Enter blur）；③ `#E0342B`≡`E0342B` 归一（`store.ts:294-299` setPaint 不校验 patch 值，需 UI 层用 share.ts 的 `normalizeHex` 或新建校验）。判定：E2E（合法/非法 HEX）+ 单测。 |
| F-PAINT-005 | 分拼设计 | **missing** | `paint.vue` 无 splitMode 按钮/sliders；`lib/catalog.ts` 有 splitMode 默认值，但无 UI | 单/双/三拼按钮、5 条滑杆的启用/禁用规则、拖动写入、% / ° output、3D 分色联动全部缺失。判定：E2E + 目检。 |
| F-PAINT-006 | 漆料与漆面 | **missing** | `paint.vue` 无 material/finish 控件；`lib/types.ts:7-8` 枚举在、3D 材质在（`bikeScene.ts:705+`） | 3 材料（纯色漆/冰裂/变色龙）× 4 漆面（亮光/珠光/金属/哑光）按钮、aria-pressed、工艺卡"拼式 / 漆料 / 漆面"全部缺失。判定：E2E + 目检 3D 材质变化。 |
| F-PAINT-007 | LOGO 独立着色 | **missing** | `paint.vue` 无 LOGO 页签/说明/色块/返回按钮 | LOGO 独立说明、当前 logo 色块、"返回漆面设置"、仅改 logo 不影响其他分区全部缺失。判定：E2E。 |
| F-PAINT-008 | 交换主副色 / 重置涂装 | **partial** | `paint.vue:39-41`（"恢复默认" chip → `appStore.resetPaint()`）；`lib/store.ts:301-310` swapPrimarySecondary 存在但**无 UI 调用**、`:343-345` resetPaint | 重置可用但**无 toast**、无"涂装已重置为出厂设置"文案、无工艺卡复位校验；交换主副色按钮缺失（store 方法已备）。判定：E2E（重置后断言默认值）+ 目检。 |

### 2.4 赛道内改装 F-FITTING（6 条，全部 missing）

`fitting.vue:2-19` 为纯静态占位：`:4-5` 标题"赛道内改装 / 占位页 · 业务逻辑接入中"，`:7-12` 仅"规划能力"文案（`setRideMode` 等字样），`:13-18` 只读摘要（`summary.weight.toFixed(2)`）；无 3D 舞台、无 createBikeScene、无任何交互。

| 编号 | 功能 | 状态 | 证据 | 缺口说明 |
|---|---|---|---|---|
| F-FITTING-001 | 天气场景 | missing | `fitting.vue:9` 仅文案；3D 层 `bikeScene.ts:1590-1594` `setRideWeather` 在；全 uniapp 无 weather 状态/三场景按钮/`data-weather-scene`/CSS 场景 | 晴日/黄昏/雨夜切换、标签、setRideWeather、进入 HUD 继承、module 级共享 weather 全部缺失。 |
| F-FITTING-002 | 试装模式与分类 | missing | `fitting.vue` 无 | 整套/换前轮/换后轮段选、整车/轮组/套件分类卡、车把/码表/码表架禁用占位全部缺失。 |
| F-FITTING-003 | 配件卡带 | missing | `fitting.vue` 无 | 横向卡带、轮组深度比例环图、aria-pressed、prev/next 滚动 360px、reduced-motion 立即滚动、rerender 保留 scrollLeft 全部缺失。 |
| F-FITTING-004 | 试装差值对比 | missing | `fitting.vue` 无 | 进入/确认基线快照、五维 delta（±0.05 平坦阈值）、重量 3 位小数、价格 ¥ delta、基线说明全部缺失。 |
| F-FITTING-005 | 确认/取消/Esc | missing | `fitting.vue` 无 | 确认安装重置基线+toast、取消试装恢复（含涂装）、Esc 在 fitting=取消、返回装车保留试装、页签切换副作用全部缺失。 |
| F-FITTING-006 | 当前配置与侧风 | missing | `fitting.vue:13-18` 只显示车架/套件/重量 | 车架/套件/前轮/后轮/侧风列表、试装标签文案（前轮试装/后轮试装/整套轮组试装/整车车架试装/传动套件试装）、侧风静态文本全部缺失。 |

### 2.5 骑行 HUD F-HUD（6 条，全部 missing）

`hud.vue:2-19` 为纯静态占位：`:4-5` "骑行 HUD / 占位页 · 骑行遥测界面接入中"，`:7-12` "规划能力"文案（`:9-11` 提到 RideTelemetry/setRideWeather/setRideCamera/录制与分享），`:13-17` 只读摘要；无 3D 舞台、无 ride loop、无键盘监听、无 HUD DOM。

| 编号 | 功能 | 状态 | 证据 | 缺口说明 |
|---|---|---|---|---|
| F-HUD-001 | 开始/结束试骑 | missing | `hud.vue` 无 `createBikeScene`/`setRideMode`/rAF；3D 层 `bikeScene.ts:1527-1583` setRideMode、`:1596` rideTick 在 | 进入 HUD 自动 startRide、rAF + setRideMode(true) + weather、开始/结束按钮、离开 stopRide（取消 rAF/清键盘/停录制/setRideMode(false)）、dt clamp ≤0.08、幂等全部缺失。 |
| F-HUD-002 | 键盘控制与遥测 | missing | `hud.vue` 无 keydown/keyup；旧版 `src/ui.ts:1400-1419` 未迁移 | ↑ 油门 / ↓ 刹车 / 空格摇车 / C 镜头 / Esc 返回，vmax/acc 按套件规格、风阻 0.9–1.1、速度 clamp、preventDefault、仅 HUD 生效全部缺失。 |
| F-HUD-003 | HUD 数据卡 | missing | `hud.vue` 无仪表/数据卡；旧版 `src/ui.ts:523-572, 1035-1087, 1093-1117` 未迁移 | 排名阈值 12 骑手、时间 mm:ss.d、差距 4.6→0.6、领骑破风、minimap、踏频/功率/坡度、0–120 km/h 240° 速度弧+指针、能量条 ≥5%、心率、里程、侧风、时钟全部缺失。 |
| F-HUD-004 | 环境与侧风 | missing | 同上 | 天气图标/文案、侧风 base±sin(t*0.9)*0.6（min 0.2）、时钟 14:32+骑行秒 mod 24h 全部缺失。 |
| F-HUD-005 | 骑行录制 | missing | `hud.vue` 无 MediaRecorder；旧版 `src/ui.ts:132-182` 录音逻辑未迁移 | 能力检测、vp9/vp8/webm mime、30fps 6Mbps 1s 分片、停止/离开 HUD 自动停、Blob 下载 `LOGAN-RIDE-<ts>.webm`、toast（不支持/不支持 WebM/完成）、按钮 is-recording/aria-pressed 全部缺失。 |
| F-HUD-006 | 骑行相机 | missing | `hud.vue` 无镜头切换；3D 层 `bikeScene.ts:1585-1588` `setRideCamera` 只有 2 镜头（跟拍/侧拍） | C 键与 HUD 按钮切换、两种机位、reduced-motion 直切全部缺失；规格中的 front/firstPerson 新镜头见 §5（也缺失）。 |

### 2.6 数据与持久化 F-DATA（3 条）

| 编号 | 功能 | 状态 | 证据（apps/uniapp/src） | 缺口说明 / 验收方法 |
|---|---|---|---|---|
| F-DATA-001 | 本地车库（保存/载入/删除） | **partial** | `lib/store.ts:23` STORAGE_KEY='logan-cycling-builds-v1'、`:132-146` getLocalStorage、`:203-214` readSavedBuilds、`:218-227` createSavedId、`:312-323` saveBuild、`:325-330` loadBuild、`:332-337` deleteBuild、`:180-201` 校验（isBuildState/isSavedBuild）；**但无任何页面引用 getSavedBuilds/saveBuild/loadBuild/deleteBuild**（grep 仅在 store 内） | 持久化与 CRUD 逻辑与旧版一致、静态看可工作（需单测复核 localStorage 往返）；**缺**：① 车库 UI（卡片列表、载入切回装车、删除、toast"未找到该方案"）；② loadBuild 后切回 workshop 视图（uni-app 无 switchView，需 `uni.switchTab`）；③ 空名回退口径与规格不一致（`store.ts:316`）；④ 存储不可用时的内存降级逻辑在 `store.ts:132-146` 已具备。判定：单测（store）+ E2E（保存→刷新→载入/删除）。 |
| F-DATA-002 | 分享链接 | **partial** | `lib/share.ts:4` `#b=` 前缀、`:12-25` encodeBuildState、`:27-55` decodeBuildState、`:57-99` normalizeSharedPaint 白名单校验；**全 uniapp 页面无 `share` 引用（grep 0 命中）** | codec 与旧版逐字一致（往返/篡改拒绝可单测），但**用户不可达**：无"分享链接"按钮、无剪贴板写入/降级、无 hash `#b=` 加载、无成功/失败 toast、无 `setPaint/setFrame/setWheel/setGroupSet` 全套应用。判定：单测（codec）+ E2E（复制链接→新窗口打开→状态还原）。 |
| F-DATA-003 | 方案命名 | **missing** | 无名称输入框（workshop/paint 模板均无）；无 `maxlength=40`/`autocomplete=off` | 命名输入、trim、空名回退"<车名> 定制方案"（UI 层）、保存后清空全部缺失。判定：E2E + 单测（回退名）。 |

### 2.7 新功能 F-NEW（12 条，全部 missing）

| 编号 | 功能 | 状态 | 证据（apps/uniapp/src） | 缺口说明 |
|---|---|---|---|---|
| F-NEW-001 | 贴合建议（P0） | **missing** | 全 uniapp 无 FittingInput/FittingResult/stack-reach 计算；`lib/types.ts` 无相关类型；`workshop.vue` 无入口 | sidebar 入口、身高/跨高输入（140–210 / 60–100 校验）、stack/reach 推算、6 车架 top1–3 推荐与偏差徽标、点击应用全部缺失。判定：单测（178/84 可复算）+ E2E + 目检。 |
| F-NEW-002 | 组装兼容性检查（P0） | **missing** | 全 uniapp grep `compat/冲突/不兼容` 0 命中；`lib/types.ts` 无 CompatibilityIssue；`store.ts` 变更流程无校验钩子 | 4 条规则（无钩真空×内胎冲突、前后轮深差>20mm 警告、54/40T×11-30 爬坡架不匹配、预留 freehub/axle）、error 阻断保存、warn 车厢标记、缺失字段跳过、空态不提示全部缺失。判定：单测（规则/文案确定性）+ E2E（error 阻断保存）。 |
| F-NEW-003 | 方案导出（P1） | **missing** | 无导出入口/无 JSON/PNG/文本导出代码；`lib/types.ts:98-103` SavedBuild 无 summary 字段 | JSON（BuildState+summary+savedAt 可再导入）、规范 PNG（snapshot+配置文字水印）、文本清单、导入同级校验全部缺失。 |
| F-NEW-004 | 试骑数据对比（P1） | **missing** | 无 RideResult 类型/无本地骑行记录（`store.ts` 仅车库）；`hud.vue` 占位 | RideResult 记录（localStorage 最多 20 条 LRU）、2–3 次对比表+图、配置不同注释、空态全部缺失。 |
| F-NEW-005 | 角色系统（P1） | **missing** | `role.vue` 占位；`lib/types.ts:2` AppView 无 role；无 RoleId/RoleProfile/兼容性评分函数；`SavedBuild` 无 role/score | 4 角色权重表、0–100 适配评分、按角色推荐高亮、role+score 随方案保存全部缺失。 |
| F-NEW-006 | 天气物理联动（P2） | **missing** | `bikeScene.ts:876-894` 只有 fog/light/bg/wind 预设，rideTick 无侧风扰动/雨天制动系数；fitting/hud 占位 | 侧风横向扰动（v>40）+ HUD 提示、雨天制动 ×1.3 + 抓地提示全部缺失。 |
| F-NEW-007 | 真实飞轮级差（P2） | **missing** | `lib/catalog.ts:300,311,322,333` GROUPSETS 只有 `cassette: '11-34T'` 等字符串，**无 `cogs:number[]`**（grep `cogs` 0 命中） | 12 速真实齿数数组、齿比实验室与 HUD 踏频联动、回退插值全部缺失。 |
| F-NEW-008 | 撤销/重做（P2） | **missing** | `lib/store.ts` 无 history 栈（仅 commit/listeners）；无 Ctrl/Cmd+Z 监听 | 30 步历史、撤销/重做快捷键、取消试装/载入方案各算一步、录制中禁用全部缺失。 |
| F-NEW-009 | 分享链接粘贴导入（P2） | **missing** | 无粘贴输入框；`lib/share.ts` 仅 hash 解码，无 URL/token 解析入口 | 接受完整 URL（含 #b=）或裸 token、校验载入并另存为方案、非法内联错误全部缺失。 |
| F-NEW-010 | 车库管理增强（P1） | **missing** | `lib/store.ts` 无 rename/排序/筛选；无车库 UI | 行内重命名、按时间/名称排序、按车架筛选、删除确认/撤销条全部缺失。 |
| F-NEW-011 | 车把/码表/码表架分类开放（P2） | **missing** | `lib/catalog.ts` 无 Handlebar/Computer/Mount 模型；`lib/types.ts` BuildState 无对应字段；fitting 占位 | 3 个禁用分类开放、目录模型 + 3D 部件、可选重量/价格、分享旧 token 兼容（"未装"）全部缺失。 |
| F-NEW-012 | HUD 成就与单圈提示（P2） | **missing** | `hud.vue` 占位；`lib/types.ts` 无成就/单圈类型 | 一次性成就条（极速>60、5km 等）、完骑后计入全部缺失。 |

### 2.8 功能矩阵状态汇总

| 分组 | 总条数 | implemented | partial | missing |
|---|---|---|---|---|
| F-APP 001–004 | 4 | 0 | 2（001,002） | 2（003,004） |
| F-WORKSHOP 001–010 | 10 | 0 | 3（001,003,004） | 7（002,005,006,007,008,009,010） |
| F-PAINT 001–008 | 8 | 0 | 4（002,003,004,008） | 4（001,005,006,007） |
| F-FITTING 001–006 | 6 | 0 | 0 | 6 |
| F-HUD 001–006 | 6 | 0 | 0 | 6 |
| F-DATA 001–003 | 3 | 0 | 2（001,002） | 1（003） |
| F-NEW 001–012 | 12 | 0 | 0 | 12 |
| **合计** | **49** | **0** | **11** | **38** |

**功能覆盖率（implemented/total）= 0 / 49 = 0%（严格口径）**；若按"有任何可运行代码"的宽松口径（implemented+partial）为 11/49 = 22.4%，但其中 001/002/003/004 等 partial 的验收标准均不满足，不构成验收通过。

---

## 3. 视觉清单（视觉打磨规范 §五 A/B/C/D 逐项）

状态图例：✅ 静态达标 ｜ ⚠️ 部分达标 ｜ ❌ 未达标 ｜ ➖ 目标组件不存在（随之缺失） ｜ 👁️ 需目检/动态实测。

### 3.1 A 防模糊（9 项）

| 编号 | 验收项 | 状态 | 证据（apps/uniapp/src） | 说明 / 验证方式 |
|---|---|---|---|---|
| A1 | 无 CSS font-size < 10px | ⚠️ | `workshop.vue:227,283`（20rpx）、`paint.vue:156`（20rpx）等；全 uniapp 最小字号 20rpx；无字号 token | 375px 基准下 20rpx=10px 合规；但 rpx 随屏宽缩放，<375px 视口（如 320px）跌到 8.5px；且未建 `--lb-fs-*` token。需 E2E 多视口 computed style 断言 + 目检。 |
| A2 | 所有 CanvasTexture anisotropy ≥ 8（paint/logo/radial/contact 五处） | ❌ | `lib/bikeScene.ts:482`（paint=4）、`:575`（logo=4）、`:579-592`（radial 未设→默认 1）、`:595-610`（contact 未设→默认 1） | 五处无一达标（目标 `Math.max(8, renderer.capabilities.getMaxAnisotropy())`）。自动断言：运行时读 `texture.anisotropy` 或静态 grep。 |
| A3 | paintMaterial 不得用颜色贴图当 bumpMap | ❌ | `lib/bikeScene.ts:721` `bumpMap: paint.texture`（与 `map: paint.texture` 同一张颜色图） | 需独立程序化灰度 roughnessMap/bumpMap + 独立 normal（规范 §3.2 路线B）。静态已判失败。 |
| A4 | contact shadow 源 ≥ 512×256 且清晰 | ❌ | `lib/bikeScene.ts:595-610`：`canvas.width=256; canvas.height=128`（`:597-598`） | 256×128，未达 512×256，也未设 anisotropy。静态已判失败。 |
| A5 | `.bike-stage canvas` 无 CSS filter（hue-rotate/saturate 已移除） | ✅ | 全 uniapp grep `filter:` 0 命中（vue/ts 均无）；天气仅走 3D `applyRideWeather`（`bikeScene.ts:882-894`） | 静态达标（旧版 styles.css:435-439,505 的 CSS 滤镜链未随迁）。需目检确认无其它 filter 来源。 |
| A6 | HUD 数字 2x 截图清晰 | ➖/👁️ | `hud.vue:1-36` 无 HUD 数字（占位）；无 tabular-nums | HUD 未实现，随 F-HUD-003 补齐后 2x 截图目检。 |
| A7 | 3D logo 贴花 2x 超采样无锯齿 | ❌ | `lib/bikeScene.ts:561-576`：512×96、64px 字体、无 `context.scale(2,2)` | 未做 2x 超采样。静态已判失败（另见 `:969` 0.55×0.1 贴片）。 |
| A8 | 漆面渐变无断层（1024 高或 dither，目检） | ❌/👁️ | `lib/bikeScene.ts:473-475`：`canvas.width=1024; canvas.height=256` | 高度仅 256（目标 1024），无 dither；需目检大图渐变是否色带。 |
| A9 | 无位图拉伸放大（纹理密度 ≥400px/world） | ⚠️/👁️ | paint 1024 宽 / 2.5 world ≈ 410px/world（临界达标，`bikeScene.ts:473`）；logo 512 宽 / 0.55 world ≈ 930px/world（`bikeScene.ts:563,969`） | 横向密度静态看达标，纵向（256 高覆盖整车高度）需目检是否拉伸；建议随 A8 一起升到 1024×512。 |

### 3.2 B 3D 画质红线（15 项）

| 编号 | 验收项 | 状态 | 证据（apps/uniapp/src/lib/bikeScene.ts） | 说明 / 验证方式 |
|---|---|---|---|---|
| B1 | renderer DPR = min(dpr,2)，小容器（<480 CSS）≥2（目标 3） | ⚠️ | `:624` `setPixelRatio(Math.min(devicePixelRatio, 2))`、`:1342`（resize 同）；无 "<480px → 2/3" 分支 | 基础 DPR 上限在；小容器提档规则缺失。E2E 读 `renderer.getPixelRatio()`。 |
| B2 | ACES + SRGB 不变，不过曝/不死黑 | ⚠️ | `:619` `outputColorSpace = SRGBColorSpace`、`:620` `ACESFilmicToneMapping`、`:621` `toneMappingExposure = 1.05` | 静态链路在；曝光/暗部需浏览器截图目检。 |
| B3 | clearcoat 高光 | ⚠️ | `:725-726` `clearcoat: 1, clearcoatRoughness: 0.06`（paintMaterial）、`:733-734` accent 0.8/0.12、`:747-748` carbon 0.7/0.2 | 参数在；高光观感需目检。 |
| B4 | 碳纤维编织可见 + 拉丝金属方向性 | ❌ | 全文件无 `roughnessMap`/`normalMap`（grep 0）；carbonMaterial（`:744-749`）仅纯色+clearcoat；chainring/cassette `:218-235` 仅纯色 roughness/metalness | 无 512×512 碳纤维 twill / 拉丝金属程序化贴图。静态已判失败。 |
| B5 | 车架管型气动/Kamm 尾，无椭圆硬接缝 | ❌ | `:280` `CylinderGeometry(radiusB, radiusA, length, 28, 1)` + 缩放成椭圆（非 Kamm）；`:304` `TubeGeometry(curve, 32, radius, 14)`（弯管径向 14 < 16） | 未做 Kamm-tail Extrude；弯管径向段数不足。静态已判失败。 |
| B6 | 牙盘/飞轮渐开线+倒角，无折线反光 | ❌ | `:370-390`：每齿 4 点折线、`bevelEnabled: false`、`curveSegments: 6` | 未做每齿 8 段渐开线 + bevel + curveSegments≥12。静态已判失败。 |
| B7 | 轮胎/轮圈近看平滑（radial≥32 / curve≥16） | ❌ | `:982` 轮胎 `TorusGeometry(0.668, 0.026, 18, 96)`（radial 18）；`:444-450` 轮圈 Extrude `bevelSegments: 2, curveSegments: 8`（轮廓 160 点 `:424`） | 轮胎 radial 18<32；轮圈 bevel/curve 低于要求。静态已判失败。 |
| B8 | 无 BoxGeometry 部件（圆角/造型化） | ❌ | `:357` box() 使用 `BoxGeometry`；调用点 `:923-924`（后叉/前叉端）、`:932-933`（前拨/后拨臂）、`:960`（尾钩）、`:1066-1067`（脚踏+轴心）、`:1084,:1092`（前拨/后拨主体）、`:1170,:1175`（座管夹头/把立）、`:1213`（手变头） | 全部盒体未换 RoundedBoxGeometry/造型挤出。静态已判失败。 |
| B9 | 链条链节圆角，非盒子 | ❌ | `:1116` `new THREE.BoxGeometry(0.02, 0.009, 0.012)` + `InstancedMesh`（`:1117`） | 链节是盒体（实例化做到了，但几何未圆角）。静态已判失败。 |
| B10 | 树非 8 面球 | ❌ | `:1498` `CylinderGeometry(0.09, 0.12, 1.6, 7)`（树干 7 段）、`:1499` `SphereGeometry(1.1, 8, 7)`（树冠） | 未升级到 Sphere(≥16,12)×2 + 顶点噪声。静态已判失败。 |
| B11 | 骑行模式车有阴影（key.castShadow=true，收紧 shadow camera） | ❌ | `:1544` `key.castShadow = false`（进入 ride 模式）；`:1577` 退出恢复 true | 与红线相反（骑行模式关闭投影）。静态已判失败。 |
| B12 | 路面沥青颗粒纹理，非平塑料 | ❌ | `:1463-1470` `MeshStandardMaterial({ color: 0x4a4d50, roughness: 0.95 })` 无 map | 无 512×512 噪声沥青纹理（repeat(4,60)）。静态已判失败。 |
| B13 | 天气切换插值 ≥400ms，无硬闪 | ❌ | `:882-894` `applyRideWeather` 直接 `scene.background=...; hemi.intensity=...; key.intensity=...` 硬切；`:1590-1594` setRideWeather 立即调用 | 无 0.6s lerp。静态已判失败。 |
| B14 | 阴影无锯齿（2048 + normalBias 0.02） | ⚠️ | `:671-672` `mapSize.set(2048,2048)`、`:679` `normalBias = 0.02`；但骑行模式无投影（B11） | 摄影棚模式参数达标；骑行模式因 B11 失效。目检阴影边缘 + 运行时读 shadow 配置。 |
| B15 | 车道虚线合并 ≤2 draw call | ❌ | `:1478-1485` `for (let i = 0; i < 75; i += 1) { new THREE.Mesh(dashGeo, dashMat) }` 独立网格 | 75 个独立 Mesh，未用 InstancedMesh/merge。静态已判失败。 |

### 3.3 C UI 一致性（10 项）

| 编号 | 验收项 | 状态 | 证据（apps/uniapp/src） | 说明 |
|---|---|---|---|---|
| C1 | 圆角只用 token 五值 4/6/8/10/14 | ❌ | `workshop.vue:164`（16rpx）、`:214,221`（6rpx）、`:264`（14rpx）；`paint.vue:144`（12rpx）、`:169`（999rpx）；`fitting.vue:65`、`hud.vue:64`、`role.vue:46`（16rpx）；全 uniapp 无 `--lb-radius-*` | 无 token 体系，rpx 数值与 token px 不对应。 |
| C2 | 阴影只用 e1–e4 四个 token | ❌ | 全 uniapp grep `box-shadow` 0 命中；无 `--lb-shadow-*` | 无任何阴影层级定义。 |
| C3 | transition 时长/缓动只用 token | ❌ | 全 uniapp grep `transition` 0 命中；无 duration/ease token | 全部无过渡。 |
| C4 | 无硬编码语义色（#ee443a/#ff625a/#ff756e/#8fb8e8 等） | ❌ | `workshop.vue:148,162-163,183,189,207,213,220,228,239,250,262-263,272-273,279,284,289` 等大量硬编码（#141419/#26262e/#c8102e/#c8a96a/#e9e7e2/#8a8f98/#a7adb8）；`paint.vue` 同类；`bikeScene.ts` 硬编码 `0xe0342b` 等 | 颜色未收口到 token。 |
| C5 | backdrop-filter blur 统一 8px | ➖ | 全 uniapp 无 `backdrop-filter`（无玻璃拟态元素） | 随 HUD/覆盖层补齐时按 token 实现。 |
| C6 | 几何表 hover + tabular-nums | ➖/❌ | 无几何表（§2.2-002）；全 uniapp grep `tabular-nums` 0 命中、`:hover` 0 命中 | 随 F-WORKSHOP-002 补齐。 |
| C7 | Toast 四语义变体 | ➖/❌ | 无 toast（§2.1-004） | 随 toast 组件补齐。 |
| C8 | range 自定义轨道/滑块三浏览器一致 | ➖ | 无任何 `input[type=range]`（分拼滑杆 F-PAINT-005 未实现） | 随 F-PAINT-005 补齐。 |
| C9 | 所有按钮 :active + 统一 transition | ❌ | 全 uniapp grep `:active` 0 命中；页面用 `<view @click>` 无按钮态反馈 | 无按压反馈。 |
| C10 | surface hover 仅 surface-3/4 | ❌ | 全 uniapp grep `:hover` 0 命中；无 surface 层级 token | 无 hover 样式。 |

### 3.4 D 降级与可达性（3 项）

| 编号 | 验收项 | 状态 | 证据（apps/uniapp/src） | 说明 / 验证方式 |
|---|---|---|---|---|
| D1 | prefers-reduced-motion：3D tween 跳到终点、toast/swatch 无动画、rec-pulse 停止 | ⚠️ | 3D 层：`bikeScene.ts:846-847` `matchMedia('(prefers-reduced-motion: reduce)')`、`:1370` onMotionChange、`:1281-1287` tweenCamera 在 reducedMotion 下直接落到终点；UI 层：全 uniapp 无 transition/animation（grep 0），toast/swatch/rec-pulse 不存在 | 3D 降级已具备（旧版逻辑照搬）；UI 层因无动画"天然满足"但记录脉冲缺失。需 E2E 模拟 reduced-motion 断言 3D 直切 + 目检。 |
| D2 | focus-visible 焦点环保留（白描边+红 glow）可用新滑杆/页签 | ❌ | 全 uniapp grep `focus-visible` 0 命中；页面用 `<view>` 非可聚焦元素 | 无任何焦点样式/键盘可达性。 |
| D3 | 文本对比度 ≥4.5:1（text-2 以上，text-4 仅装饰） | 👁️ | `workshop.vue:183,228,284`（#8a8f98 在 #141419 上）、`:207`（#a7adb8）、粗算 #8a8f98/#141419 约 5.5:1 临界通过，小字号 10px 处需实测 | 需浏览器取 computed 颜色后算对比度（自动脚本）+ 目检。 |

**视觉小结**：A 组 1 项静态达标（A5），其余 8 项未达或部分/缺失；B 组 0 项完全达标（B14 摄影棚部分、B2/B3 参数在需目检，其余 12 项静态失败）；C 组 0/10；D 组 0 达标（D1 仅 3D 层部分）。**视觉打磨规范 §二 token 体系、§三 3D 红线、§四 组件清单在 uniapp 中整体未落地**——页面样式是独立的 689→约 400 行 scoped rpx 重写，未迁移旧版 `src/styles.css`。

**只能浏览器目检/动态实测的项**：A6（HUD 2x 截图）、A8（漆面渐变断层）、A9（纹理纵向拉伸）、B2（过曝/死黑）、B3（clearcoat 高光观感）、B5/B7/B10 的最终画面观感、B14（阴影锯齿）、C8（三浏览器 range 外观）、D1（reduced-motion 动效）、D3（对比度实测）、以及 §2 功能矩阵中所有涉及 3D/下载/剪贴板/录制的 E2E 项。

---

## 4. 视角 / 人物 / 角色系统 AC 审计

### 4.1 视角与人物管理规格 §2–§5（26 条 AC）

**前提事实**：`lib/types.ts:2-4, 130-161` 中 `RideTelemetry.camera:number`、`BikeController.setRideCamera?(i)`、`FocusPart`（仅 frame/frontWheel/rearWheel/drivetrain/cockpit）——**无** `RideCameraMode` 类型、无 `setRideCameraMode`、无 `RiderProfile`/`RiderBody`/`RiderOutfit`、无 `riderGroup`、无 `posture` 字段；`bikeScene.ts:1585-1588` 仅 2 镜头（`((i%2)+2)%2`），`bikeScene.ts:639-640` 相机固定 FOV 40（旧版基线）；全 uniapp grep `firstPerson|riderGroup|RiderProfile|posture` 0 命中。⇒ **26 条 AC 全部 missing**。

| AC | 内容（摘要） | 状态 | 证据/缺口 |
|---|---|---|---|
| AC-3.1 | follow 相机 1-exp(-dt*4) 收敛、50→0km/h 1.5s 无过冲 | missing | `bikeScene.ts:1596-1651` rideTick 是旧版 follow（`1-exp(-step*4)` 存在，需确认），但无新规格 follow（z 随速度 4.4→5.2、FOV 40→52、侧向 target.z ±0.15·sin、雨天 bump ×1.5）；只能按"旧版跟拍"运行 |
| AC-3.2 | FOV 0→vmax 40→52 连续，相邻帧差 ≤1° | missing | 全文件无 FOV 随速度变化代码（grep `fov` 仅构造处 40） |
| AC-3.3 | 摇车侧向 ≤0.3m 同频 | missing | 无 target.z 偏移代码 |
| AC-3.4 | 超车 1.2s 回位、20s 冷却、reducedMotion 关闭 | missing | rideTick 无 drafting→pan 逻辑 |
| AC-1.1 | 第一人称可见筒/把带+前轮上缘 | missing | 无 firstPerson 模式 |
| AC-1.2 | 眼点距 stemEnd 水平 ≤0.06m，随几何≥2 帧变化 | missing | 无 cartesian stack/reach 推导 |
| AC-1.3 | 坡度 ±2% → pitch 0.8°±0.1°、ripple ≤0.3°、90rpm 无可见抖 | missing | 无 pitch/bob |
| AC-1.4 | 隐藏头部网格，保留手臂/膝盖 | missing | 无 rider 网格（更无 head 节点） |
| AC-1.5 | 第一人称 HUD 仅速度/心率/能量；第三人称完整；单帧无 DOM 残留 | missing | `hud.vue` 占位，无 HUD DOM/`data-hud-minimal` |
| AC-S.1 | 0.8s±0.05 smoothstep pos+target 无卡顿（>33ms 间隔） | missing | 仅旧版 0.65s `tweenCamera`（`:1281-1296`），无模式切换 tween |
| AC-S.2 | FOV 同 t 40↔72 无跳变 | missing | 无 FOV 动画 |
| AC-S.3 | 遥测连续（速度差 ≤0.5km/h、dist 单调） | missing | 无骑行循环在跑（无页面调用 rideTick） |
| AC-S.4 | C 键 + HUD 按钮循环 follow→front→firstPerson 一致 | missing | 无 C 键、无 HUD 按钮 |
| AC-S.5 | PNG 双视角非空、录制切视角产出可播 WebM | missing | 无 PNG/录制 UI |
| AC-S.6 | reducedMotion 硬切 ≤1 帧 | missing | 无模式切换逻辑 |
| AC-V.1 | 4 个 rider 预设 0.65s tween，拖动可打断 | missing | 无 riderFull/riderFace/riderLeg/riderOnBike 聚焦预设（`types.ts:4` FocusPart 无 rider*） |
| AC-V.2 | 聚焦面板预览与预设坐标一致 | missing | 无聚焦面板 |
| AC-R.1 | 90rpm → 同侧踩踏 0.667±0.03s/圈，10 圈平均，IK 不穿插 | missing | 无 rider/腿 IK |
| AC-R.2 | 摇车髋抬+躯干前倾，1s 内回正 | missing | 无 rider 姿态 |
| AC-R.3 | 天气材质亮度 sunny/dusk×0.85/rain | missing | 无 rider 材质 |
| AC-R.4 | 骑手 CRUD 持久化、默认接替 | missing | 无 `logan-cycling-riders-v1` 存储/无 UI |
| AC-R.5 | 身高 150→195 眼点位移 ≥0.15m 不穿模 | missing | 无身高驱动 |
| AC-R.6 | exploded 隐藏 riderGroup 并恢复 | missing | 无 riderGroup |

### 4.2 角色形象系统规格 P0 勾选项（9 条）

| P0 勾选项 | 状态 | 证据 |
|---|---|---|
| [ ] AvatarConfig 模型 + clamp（types.ts） | missing | 无 `avatar/` 目录、无 AvatarConfig/BodyParams/HeadParams/GearParams 类型（全 uniapp 仅 17 个文件，见 §1.1） |
| [ ] 程序化人体渲染器路线 A（身体/头/五官/装备即时更新） | missing | 无 AvatarRenderer、无 three 人体网格 |
| [ ] 捏捏编辑器 UI（滑块/预设/随机 seed 三入口） | missing | `role.vue` 仅占位文案（`:5,9-11,15`） |
| [ ] 3 个默认预设（logan-club 默认） | missing | 无预设数据 |
| [ ] AvatarStore CRUD + 默认保护 + JSON 导入导出 skip 计数 | missing | 无 AvatarStore、无 `logan-cycling-avatars-v1` |
| [ ] HUD 静态骑行姿态呈现可切换 | missing | HUD 占位、无 riderGroup |
| [ ] jersey↔PaintConfig 单向联动（usePaintLink 默认 true） | missing | 无 jersey 材质、无 paint 订阅联动 |
| [ ] 分享 #b=&a= 双段兼容 | missing | `share.ts:4` 只有 `#b=`，`:12-25` 仅 bike payload；无 avatar 段编码/解码 |
| [ ] 照片入口 P1 暂不开放且无死入口 | ⚠️ | `role.vue` 无照片入口（满足"无死入口"），但整个角色系统未开工，属"未实现"而非"合规暂不开放" |

P1（照片本地上传/方案 A 启发式/确认页/视频抽帧/MediaPipe）与 P2（姿态估计/Face Landmarker/缩略图/云端授权/CC0 底模）同样**全部 missing**（无任何相关代码或依赖；`apps/uniapp/package.json` 依赖仅 uni-app/three/vue）。

### 4.3 视角与人物管理规格 §2-§5 已实现/缺失清单（精确）

- **已实现**（全部为旧版沿袭，非新规格）：
  - 旧版 2 镜头 `setRideCamera(i)`（`lib/bikeScene.ts:1585-1588`，`types.ts:160`）——跟拍/侧拍；
  - 旧版 follow 相机在 rideTick 中（`bikeScene.ts:1596-1651`，含 `1-exp(-step*4)` 阻尼、sway/bump——需读 `:1596-1651` 逐行确认，本审计只确认函数存在）；
  - `tweenCamera` 0.65s（`bikeScene.ts:1281-1296`）与 reducedMotion 直落（`:1282-1287`）；
  - `motionQuery`（`:846-847`、`:1370`）；
  - 5 个 FocusPart（`types.ts:4`）与 `focus()`（`bikeScene.ts:1427`）。
- **缺失**：RideCameraMode 类型与 `setRideCameraMode`、follow 新参数（z 随速、FOV 40→52、侧向摆动、雨天 bump、超车 pan）、firstPerson 全套（barCenter 推导、hoods/drops 眼点、FOV 72、HUD minimal）、C 键/HUD 按钮循环、0.8s 切换 tween 与 FOV 同步、遥测中断恢复、rider 4 预设、RiderProfile/RiderBody/RiderOutfit 类型与 `logan-cycling-riders-v1` 存储、riderGroup 与 8 个子节点、姿态/IK/呼吸/摇车、天气材质、骑手 CRUD、全部 26 条 AC 的验证入口。
- **验证方法**：无代码可验；补齐后按单测（相机收敛/FOV 连续/IKS）+ Playwright 截图/录屏 E2E（视角切换 PNG/WebM 非空）。

---

## 5. 验收拒收清单（按三个总目标维度）

> 三个总目标维度：① 现实还原（**仅列代码侧项**，参数数据由 `realism-data.md` 负责）；② 功能完整；③ 页面细节。
> 优先级：P0 = 阻断验收（缺失/违背红线）；P1 = 验收前必须解决（规格明确且影响主链路）；P2 = 规格内但可排期后补。
> 写法：`写域文件` → `建议负责模块` → `判定方法（自动/目检）`。

### 5.1 维度一：现实还原（代码侧项）

| 编号 | 拒收项 | 优先级 | 涉及写域文件 | 建议负责模块 | 验收判定方法 |
|---|---|---|---|---|---|
| R-01 | 3D 画质红线整体未达：A2/A3/A4/A7 防模糊 4 项、B4-B13/B15 共 10+ 项（color map 当 bump、anisotropy 4/1、256×128 contact、贴图 256 高、logo 无超采样、无碳纤维/拉丝金属贴图、非 Kamm 管、牙盘非渐开线、轮胎 radial 18、BoxGeometry 件、链节盒、树 8 面、骑行关阴影、沥青无纹理、天气硬切、75 独立虚线） | P0 | `apps/uniapp/src/lib/bikeScene.ts`（或拆 `lib/bikeScene/*`） | 3D 场景/渲染模块 | 静态 grep/断言（anisotropy/bumpMap/castShadow/几何段数）+ 浏览器 2x 截图目检 + renderer.info 读数 |
| R-02 | 页面样式无 token：圆角/阴影/时长/缓动/颜色/字号/间距全部硬编码 rpx | P0 | `apps/uniapp/src/styles/tokens.css`（新建）、`App.vue`、`pages/*/*.vue` | 设计系统 / 前端 UI 平台模块 | 自动：computed style + grep `--lb-`；目检 |
| R-03 | 相机 3 模式（follow/front/firstPerson）与第一人称现实还原（FOV、眼点、pitch、HUD minimal） | P1 | `lib/bikeScene.ts`、`lib/types.ts`、`pages/hud/hud.vue` | 3D 相机/骑行模块 | 单测（收敛/FOV）+ Playwright 帧序列断言 + 截图 |
| R-04 | 骑手 RiderProfile 模型、riderGroup、姿态/IK/呼吸/摇车/天气材质（视角规格 §3-§4） | P1 | `lib/rider*.ts`（新建）、`lib/bikeScene.ts`、`lib/types.ts`、`pages/workshop/workshop.vue`、`pages/hud/hud.vue` | 骑手/3D 模块 | 单测（IK 相位、身高眼点）+ 截图目检 |
| R-05 | 角色形象 P0 全套（AvatarConfig/渲染器/捏捏/预设/Store/HUD 呈现/jersey 联动/分享双段） | P1 | `src/avatar/*`（新建）、`lib/bikeScene.ts`、`lib/share.ts`、`pages/role/role.vue`、`pages/hud/hud.vue` | 角色系统模块 | 单测（clamp/Store）+ E2E（捏脸→渲染、分享还原）+ 目检 |
| R-06 | 天气唯一源与 0.6s 插值（RIDE_WEATHER_PRESETS 已有 `bikeScene.ts:875-880`，但 `applyRideWeather` `:882-894` 硬切） | P1 | `lib/bikeScene.ts` | 3D 场景模块 | 自动（切换后逐帧采样灯光/背景）+ 目检 |
| R-07 | 真实飞轮级差 `cogs:number[]`（F-NEW-007）与天气物理联动（F-NEW-006） | P2 | `lib/catalog.ts`、`lib/bikeScene.ts`、`lib/types.ts` | 数据/物理模块 | 单测（cogs 数组、齿比）+ 动态实测 |
| R-08 | 车把/码表/码表架 3D 模型与目录开放（F-NEW-011） | P2 | `lib/catalog.ts`、`lib/bikeScene.ts`、`lib/types.ts`、`pages/fitting/fitting.vue` | 3D/数据模块 | 单测 + 目检 + 分享 token 兼容单测 |

> 注：车架/轮组/套件/涂装的**参数数值**（geometry/重量/价格/颜色）与旧版逐字一致（`lib/catalog.ts` 与 `src/catalog.ts` 仅 1 行注释差），但数值正确性不在本审计范围，见 `realism-data.md`。

### 5.2 维度二：功能完整

| 编号 | 拒收项 | 优先级 | 涉及写域文件 | 建议负责模块 | 验收判定方法 |
|---|---|---|---|---|---|
| F-01 | 装车页缺几何对比表（F-WORKSHOP-002） | P0 | `pages/workshop/workshop.vue`（可抽 `components/GeometryTable.vue`） | 装车工坊模块 | 自动（表行=6 车架、数值=catalog geometry、选中行随 setFrame）+ 目检 |
| F-02 | 装车页缺齿比实验室（F-WORKSHOP-005） | P0 | `pages/workshop/workshop.vue` + `lib/gear.ts`（新建或 ui 内） | 装车工坊模块 | 单测（解析/插值/循环）+ E2E |
| F-03 | 装车页缺部件聚焦/查看模式/自动旋转（F-WORKSHOP-006/007/008） | P0 | `pages/workshop/workshop.vue` | 装车工坊模块 | E2E（点击→setViewMode/focus/setAutoRotate + 选中态互斥）+ 目检 |
| F-04 | 缺摄影 PNG（F-WORKSHOP-009） | P0 | `pages/workshop/workshop.vue`（+ `lib/bikeScene.ts` snapshot 复用） | 装车工坊模块 | E2E（下载事件文件名/非空 PNG）+ 目检 |
| F-05 | 缺方案保存入口 + 车库 UI + 载入/删除 + 命名（F-WORKSHOP-010 / F-DATA-001 / F-DATA-003） | P0 | `pages/workshop/workshop.vue`、`pages/garage/garage.vue`（新建）、`pages.json`、`lib/store.ts`（空名回退口径 `:316`） | 装车工坊 / 数据车库模块 | E2E（保存→刷新→载入→删除）+ 单测（空名回退"<车名> 定制方案"、localStorage 往返） |
| F-06 | 缺分享链接按钮与 `#b=` 载入（F-DATA-002） | P0 | `pages/workshop/workshop.vue`（或 `pages/garage`）、`lib/share.ts` 接线 | 数据分享模块 | 单测（codec 往返/篡改拒绝）+ E2E（复制→新窗口还原→toast） |
| F-07 | 涂装页缺三页签 + 4 分区 + HEX + 取色器（F-PAINT-001/003/004） | P0 | `pages/paint/paint.vue` + `components/paint/*`（新建） | 涂装工坊模块 | E2E（三页签互斥、ID/HEX/取色三入口一致、非法 HEX 回填）+ 单测（normalizeHex） |
| F-08 | 涂装页缺分拼/漆料漆面/LOGO/交换/预设高亮（F-PAINT-002/005/006/007/008） | P0 | `pages/paint/paint.vue` | 涂装工坊模块 | E2E（滑杆禁用规则/材质组合/LOGO 隔离/预设高亮/交换重置）+ 目检 |
| F-09 | fitting 页占位：F-FITTING-001..006 全缺（天气/试装模式/分类/卡带/差值/确认取消 Esc/当前配置） | P0 | `pages/fitting/fitting.vue`、`lib/types.ts`（如需 fitting 状态类型）、可选 `lib/fitting.ts` | 赛道改装模块 | E2E（天气→HUD 继承、试装→差值、取消恢复涂装、确认重置基线）+ 单测（差值） |
| F-10 | hud 页占位：F-HUD-001..006 全缺（起停/键盘遥测/数据卡/录制/双镜头/环境） | P0 | `pages/hud/hud.vue`、`lib/ride.ts`（新建，从旧版 `src/ui.ts` 迁移遥测/录制逻辑） | 骑行 HUD 模块 | E2E（键盘驱动→遥测断言、录制下载 WebM、离开停骑/停录）+ 目检 |
| F-11 | 新功能 P0：贴合建议（F-NEW-001）、组装兼容性检查（F-NEW-002） | P0 | `lib/fitting.ts`/`lib/compat.ts`（新建）、`lib/catalog.ts`（如需扩展字段）、`lib/store.ts`（error 阻断保存）、`pages/workshop/workshop.vue` | 数据/算法模块 + 装车工坊 | 单测（178/84 可复算、规则确定性、error 阻断）+ E2E |
| F-12 | 新功能 P1：导出 JSON/PNG/文本（F-NEW-003）、骑行记录与对比（F-NEW-004）、车库管理增强（F-NEW-010） | P1 | `lib/store.ts`（RideResult 存储、rename/sort/filter）、`pages/garage/*`、`lib/export.ts`（新建）、`pages/hud/hud.vue` | 数据/车库/HUD 模块 | 单测（LRU 20、排序筛选、导入校验）+ E2E（导出下载/再导入） |
| F-13 | 新功能 P2：撤销重做（F-NEW-008）、粘贴导入（F-NEW-009）、天气物理（F-NEW-006）、真实飞轮（F-NEW-007）、配件分类（F-NEW-011）、HUD 成就（F-NEW-012） | P2 | `lib/store.ts`（history）、`lib/share.ts`、`lib/bikeScene.ts`、`lib/catalog.ts`、`pages/hud/hud.vue`、`pages/fitting/fitting.vue` | 多模块 | 单测 + E2E |
| F-14 | F-APP-001 导航副作用缺失（离开 HUD 停骑停录、进 fitting 捕基线、共享摘要面板规则、scope 隔离、5 tab 与 4 视图对齐） | P1 | `App.vue`、`pages.json`、各页 `onHide/onUnload` 或 tab 切换钩子、`lib/runtime.ts` | 应用壳模块 | E2E（切 tab 后断言骑行/录制停止、非激活项不可点）+ 目检 |
| F-15 | 角色系统（F-NEW-005 + 角色规格全量） | P1 | `pages/role/role.vue`、`src/avatar/*`、`lib/types.ts`、`lib/store.ts`（SavedBuild 增 role/score） | 角色模块 | 单测 + E2E + 目检 |
| F-16 | 摘要/悬浮/Toast 缺失：F-APP-002 展示精度、F-APP-003 hover 明细、F-APP-004 toast 组件 | P0 | `pages/workshop/workshop.vue`（`:12` 改 3 位、title/弹层）、`components/toast/*`（新建）、`App.vue`/`main.ts` 接线 | 应用壳 + 装车工坊 | E2E（2.8s 消失/重置、明细内容）+ 目检 |

### 5.3 维度三：页面细节

| 编号 | 拒收项 | 优先级 | 涉及写域文件 | 建议负责模块 | 验收判定方法 |
|---|---|---|---|---|---|
| P-01 | 无全局样式/设计 token 落地（`App.vue` 仅 2 条规则；无 `styles.css` 迁移；页内 scoped rpx 体系与 token px 体系冲突） | P0 | `App.vue`、`uni.scss`、`styles/tokens.css`（新建）、`pages/*/*.vue` | 设计系统 / 前端 UI | 自动 grep + computed style E2E；目检 |
| P-02 | 无 Toast 变体（success/warning/danger/info）+ 进入/退出动画 + reduced-motion 降级 | P0 | `components/toast/*`、`styles/tokens.css` | 前端 UI | E2E（success 为绿色、2.8s、tone）+ 目检 |
| P-03 | 按钮/卡片/选项无 `:hover/:active`、无 transition、无 focus-visible | P0 | `pages/workshop/workshop.vue`、`pages/paint/paint.vue`、`styles/tokens.css` | 前端 UI | 自动（computed transitionDuration/transform）+ 目检 |
| P-04 | 字体/字号/颜色未走 token：20rpx 最小字号在窄屏 <10px；硬编码 #141419/#26262e/#c8102e/#c8a96a 等；无 tabular-nums | P1 | `pages/*/*.vue`、`styles/tokens.css` | 前端 UI | 自动（computed font-size/color 断言）+ 目检 |
| P-05 | 圆角/阴影未按 token：12rpx/14rpx/16rpx/999rpx 混用；box-shadow 0 处 | P1 | `pages/*/*.vue`、`styles/tokens.css` | 前端 UI | 自动 grep/computed + 目检 |
| P-06 | 摘要卡重量 2 位小数（`workshop.vue:12`）；属性 delta `toFixed(1)`（`:131-134`）；摘要卡无 title | P1 | `pages/workshop/workshop.vue` | 装车工坊 | 自动（文本断言）+ 单测 |
| P-07 | 选项卡片用 `<view>` 无 button/aria-pressed 语义，键盘不可达（旧版全部用 button+aria） | P1 | `pages/workshop/workshop.vue`、`pages/paint/paint.vue` | 前端 UI/可访问性 | 自动（axe/键盘 Tab 断言）+ 目检 |
| P-08 | 占位页样式（hero/card 文案页）与主页面视觉不统一；role tab 无图标；tabBar 无图标 | P2 | `pages/fitting/*`、`pages/hud/*`、`pages/role/*` 随功能替换；`pages.json` | 前端 UI | 目检 + 自动（tab 截图对比） |
| P-09 | 未迁移旧版 `styles.css` 中的滚动条/响应式/reduced-motion/媒体查询打磨（689 行） | P2 | `styles/*.css`（新建） | 前端 UI | 目检 + 自动（reduced-motion 模拟） |
| P-10 | 烟雾测试只覆盖 4 tab，未覆盖 role（`scripts/smoke.cjs:33-39` vs `pages.json:43` 的 5 个 tab），且无 e2e 全链路测试迁移 | P1 | `apps/uniapp/scripts/smoke.cjs`、新增 `tests/*`（不在本次写域） | QA 模块 | 自动（CI 跑冒烟/E2E） |
| P-11 | D3 对比度未测；D2 焦点环无；D1 UI 层无降级对象 | P2 | `styles/tokens.css`、`pages/*/*.vue` | 前端 UI/可访问性 | 自动对比度脚本 + E2E reduced-motion + 目检 |

---

## 6. 根 `src/` 旧版能力在 uniapp 中未迁移清单

旧版实现位置：`src/ui.ts`（1435 行，全部 UI 交互与渲染）、`src/styles.css`（689 行，token/组件/响应式/可达性）、`src/main.ts`（启动接线）、`tests/e2e.cjs` + `tests/{catalog,share}.test.ts`（全链路测试）。以下能力**在旧版存在、在 uniapp 无对应代码**：

| # | 未迁移旧能力 | 旧版证据（src/） | uniapp 现状 | 影响规格 |
|---|---|---|---|---|
| 1 | **涂装工坊完整交互**：三页签（`ui.ts:355-361`）、6 预设高亮（`:363-367, 645-652, 846`）、四区配色 + 交换（`:369`）、LOGO 返回（`:434`）、重置（`:439`）、HEX/取色器（`:369-434` 区间内）、分拼滑杆、漆料漆面、工艺卡 | `src/ui.ts:355-439, 645-652, 659-674`；`src/styles.css` 对应组件 | `paint.vue` 仅主色色卡 + 预设 + 重置 | F-PAINT-001/003/004/005/006/007/008 |
| 2 | **装车页舞台控制套件**：查看模式整车/分解（`:270-271`）、自动旋转（`:273`）、摄影 PNG（`:274`）、分享链接（`:275`）、8 个部件聚焦按钮（`:335`）、齿比实验室（`:312-344`, `:675-710`）、轮组触发器 + popover（`:202-210`, `:898-905`）、保存方案按钮（`:344`） | `src/ui.ts:202-210, 270-275, 312-344, 675-710, 898-905` | `workshop.vue` 只有车架/前后轮/套件三块网格 | F-WORKSHOP-002/004/005/006/007/008/009/010 |
| 3 | **车库与方案生命周期**：渲染车库列表（`renderSavedBuilds :726-764`）、保存（`saveBuild :971-980`）、载入/删除/空名回退、分享链接复制（`shareBuildLink :997-1018`）、hash 载入（`applySharedFromHash :1019-1034`）、Toast（`showToast :630-640`）、指标悬浮明细（`metricTitles :711-725`）、视图作用域隔离（`scopeOptionSelectors :606-629`） | `src/ui.ts:630-764, 971-1034` | `store.ts` CRUD 与 `share.ts` codec 在，但**无任何页面调用**；无 toast/车库/分享 UI | F-DATA-001/002/003、F-APP-003/004、F-WORKSHOP-010 |
| 4 | **赛道内改装（fitting）全功能**：天气三场景 + CSS 场景、试装模式段选 + 分类 + 禁用占位、配件卡带（`renderFittingStrip :765-794`）、差值基线（`captureFittingBaseline :906-913`）、取消恢复（`cancelFitting :922-927`）、确认/返回/取消按钮（`:512-514`）、进入 fitting 捕基线（`switchView :939-967`） | `src/ui.ts:475-518, 765-794, 906-938`；`src/styles.css` 天气滤镜段 | `fitting.vue` 静态占位页 | F-FITTING-001..006 |
| 5 | **HUD 骑行全链路**：起停（`startRide/stopRide :1131-1155`）、rAF 循环（`rideLoop :1118-1124`）、键盘监听（`:1400-1419`）、遥测更新（`updateHud :1093-1117`）、速度表弧/指针（`buildGauge/gaugeSet :1035-1087`）、数据卡 DOM（`:523-572`）、环境/时钟（`applyHudEnv :1156-1162`）、MediaRecorder 录制（`startRideRecording/stopRideRecording :132-182`） | `src/ui.ts:132-182, 523-572, 1035-1162, 1400-1419` | `hud.vue` 静态占位页 | F-HUD-001..006 |
| 6 | **全局样式与可访问性底层**：689 行 `styles.css`（token 变量、按钮/卡片/页签/toast/range 组件、reduced-motion、滚动条、响应式断点、focus-visible）未迁移；`src/main.ts` 的 store/bike/ui 接线在 uniapp 中由各页 `onReady` 各自创建 | `src/styles.css:1-689`；`src/main.ts:1-13` | 各页 scoped rpx 样式 + 每页独立 createBikeScene（`runtime.ts:1-9`） | 视觉规范 §二/§四、§五 C/D |
| 7 | **测试与验收资产**：根 `tests/e2e.cjs` 全链路 E2E、`tests/catalog.test.ts`、`tests/share.test.ts` 未迁移到 uniapp；uniapp 仅 `scripts/smoke.cjs` 最小烟测（4 tab、≥6 frame-option、canvas 存在），且**不含 role tab 断言** | `tests/*`；`apps/uniapp/scripts/smoke.cjs:3,33-39` | 无 uniapp 单测/全链路 E2E | 全部功能项的"自动"验收 |

**旧版与 uniapp 对照补充**：`lib/bikeScene.ts` 已原样保留旧版三维引擎的**全部 API 表面**（`setViewMode/focus/setAutoRotate/snapshot/setRideMode/rideTick/setRideWeather/setRideCamera`，`bikeScene.ts:1724` 导出；`types.ts:147-161` 接口），因此 2/4/5 类旧能力的迁移主要是**把 `src/ui.ts` 的交互层重写为 Vue 组件 + 补共享 HUD/车库视图**，而非重写 3D；但旧版 3D 本身也未达到视觉规范红线（§3.2），需按 R-01 升级。

---

## 7. 关键结论（交回 lead）

### 7.1 功能覆盖率
- **implemented / total = 0 / 49 = 0%**（严格验收口径）。
- 含骨架的宽松口径：implemented+partial = 11 / 49 = 22.4%（F-APP-001/002、F-WORKSHOP-001/003/004、F-PAINT-002/003/004/008、F-DATA-001/002）。
- 视觉 §五：A 0/9 完全达标（1 部分、1 缺失、6 未达、1 仅静态部分）；B 0/15；C 0/10；D 0/3。
- 视角 AC：0/26；角色 P0：0/9。

### 7.2 Top 15 阻断项（按验收阻断度排序）
1. **3D 画质红线整体未达**——`lib/bikeScene.ts` 是旧版逐字拷贝：color map 当 bumpMap（`:721`）、anisotropy 4/默认 1（`:482,575,580,600`）、contact 256×128（`:597-598`）、paint 贴图 256 高（`:473-475`）、logo 无 2x 超采样（`:561-576`）、无碳纤维/拉丝金属贴图、非 Kamm 管（`:280,304`）、牙盘折线无 bevel（`:386-390`）、轮胎 radial 18（`:982`）、BoxGeometry 部件（`:357` 等 11 处调用）、链节盒（`:1116`）、树 8 面（`:1499`）、骑行关阴影（`:1544`）、沥青平色（`:1463-1470`）、天气硬切（`:882-894`）、75 独立虚线（`:1478-1485`）。
2. **无视觉 token 体系**——`--lb-*` 全无（grep 0）；页面用 rpx 硬编码色值/字号/圆角；视觉 C 组 0/10、D 组 0/3。
3. **无 Toast 组件**（F-APP-004）——全仓 0 处 toast，所有保存/应用/校验反馈无法落地。
4. **装车页缺几何对比表**（F-WORKSHOP-002）——`workshop.vue:1-89` 无表。
5. **装车页缺齿比实验室**（F-WORKSHOP-005）——无 12 档/牙盘飞轮解析/齿比条；连带 F-WORKSHOP-003 验收不过。
6. **装车页缺部件聚焦 / 查看模式 / 自动旋转**（F-WORKSHOP-006/007/008）——3D API 在但页面零调用。
7. **装车页缺摄影 PNG**（F-WORKSHOP-009）——`snapshot()` 在但无按钮/下载/失败提示。
8. **方案保存 + 车库 UI 缺失**（F-WORKSHOP-010、F-DATA-001、F-DATA-003）——store CRUD 在但无入口；空名回退口径不一致（`store.ts:316`）。
9. **分享链接未接线**（F-DATA-002）——`share.ts` 全无引用，`#b=` 永不加载。
10. **涂装页仅主色**（F-PAINT-001/003/004）——无三页签、无 4 分区、无 HEX 输入、无取色器，`secondary/accent/logo` 用户不可改。
11. **涂装页缺分拼/漆料漆面/LOGO/交换/预设高亮**（F-PAINT-002/005/006/007/008）——`.preset-chip.active` 样式定义但模板未绑定（`paint.vue:176-179` vs `:30-38`）。
12. **fitting 占位页**（F-FITTING-001..006 全缺）——`fitting.vue:5`。
13. **hud 占位页**（F-HUD-001..006 全缺，含录制/相机/遥测/键盘）——`hud.vue:5`。
14. **role 占位页 + 角色系统零实现**（F-NEW-005、角色规格 P0 0/9）——`role.vue:5,15`。
15. **新功能 P0 缺失**：F-NEW-001 贴合建议、F-NEW-002 组装兼容性检查（`types.ts` 无类型、store 无校验钩子、全仓 grep 无）；F-NEW-003/004/010 等 P1 亦缺，`SavedBuild`（`types.ts:98-103`）无 summary/role/score，`catalog.ts` 无 `cogs`。

（另：F-APP-001 导航副作用、F-APP-002 重量 2 位小数、F-APP-003 悬浮明细、路由缺车库/方案/分享/导出，虽在 Top15 之外，同属 P0/P1 拒收项，见 §5。）

### 7.3 最关键的 5 个未迁移旧能力（排期优先级）
1. **涂装工坊完整交互**（三页签 + 4 分区 + HEX/取色器 + 分拼 + 漆料漆面 + LOGO + 预设高亮 + 交换/重置）——旧版 `src/ui.ts:355-439, 645-652`；当前仅主色/预设/重置，涂装是核心卖点。
2. **装车页舞台控制套件**（齿比实验室 + 8 聚焦 + 整车/分解 + 自动旋转 + 摄影 PNG）——旧版 `src/ui.ts:270-344, 675-710`；3D 控制器已具备全部 API，补 UI 即可，性价比最高。
3. **车库保存/载入/删除 + 分享链接（含 `#b=` 载入）**——旧版 `src/ui.ts:726-764, 971-1034`；`store.ts`/`share.ts` 已就绪，缺页面接线；数据留存与传播的闭环。
4. **赛道内改装试装全流程**（天气三场景 + 试装模式/分类/卡带 + 差值基线 + 确认/取消/Esc）——旧版 `src/ui.ts:475-518, 765-794, 906-938`；当前整页占位。
5. **HUD 骑行全链路**（起停 + 键盘遥测 + 数据卡/速度表 + 录制 + 双镜头 + 环境/时钟）——旧版 `src/ui.ts:132-182, 523-572, 1035-1162, 1400-1419`；当前整页占位，且需要按视角规格升级为 3 模式。

---

## 8. 审计声明

- 本次未修改任何源码、规格、配置；未执行 git 操作；未启动服务或浏览器。唯一写入文件：`docs/acceptance/gap-audit.md`。
- 所有证据行号基于审计时点工作区文件；`apps/uniapp/src/lib/*.ts` 与 `src/*.ts` 仅差 1 行文件头注释，故 uniapp 行号 = 根文件行号 + 1（引用的均是 uniapp 行号，已按 `sed -n` 实读核对）。
- "需目检/动态实测"项已逐项标注于 §3 与 §5；这些项在补齐功能后由浏览器（`scripts/smoke.cjs` / 新增 E2E）实测判定。
- 本报告不含参数数据正确性结论（由 `realism-data.md` 负责）。
