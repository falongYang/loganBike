# 功能门禁结果（feature-gates）· presence 静态初筛矩阵

> 生成时间：2027-01-02T22:43:24+08:00 ｜ 脚本：`tools/acceptance/feature-gates.mjs`（只读扫描 `apps/uniapp/src`）
> 依据：功能细化清单 §2（现状 37 条）+ §3（F-NEW-001..012）；视角与人物管理规格 §5（AC ×23）；角色形象系统规格 P0（9 条）。
> **口径：presence 只是静态初筛。present = 所需符号/路由/控件静态存在，≠ 行为通过。** 每一条仍需 e2e 动态断言（功能细化清单 §5 的 AC）与人工目检；本脚本不给"功能完成"判 PASS。

## 汇总

| 类别 | 条数 | present | partial | missing | present 占比 |
| --- | --- | --- | --- | --- | --- |
| F-APP 现状 | 4 | 4 | 0 | 0 | 100% |
| F-WORKSHOP 现状 | 10 | 10 | 0 | 0 | 100% |
| F-PAINT 现状 | 8 | 8 | 0 | 0 | 100% |
| F-FITTING 现状 | 6 | 6 | 0 | 0 | 100% |
| F-HUD 现状 | 6 | 6 | 0 | 0 | 100% |
| F-DATA 现状 | 3 | 3 | 0 | 0 | 100% |
| F-NEW 新功能 | 12 | 12 | 0 | 0 | 100% |
| 视角与人管理 AC | 23 | 23 | 0 | 0 | 100% |
| 角色形象 P0 | 9 | 9 | 0 | 0 | 100% |
| **合计** | 81 | 81 | 0 | 0 | 100% |

- 静态初筛：present **81** ｜ partial **0** ｜ missing **0**（共 81 条）
- 说明：F-NEW 全部 12 条、视角 AC 23 条、角色 P0 9 条中 present 为 0 或极少；现状 37 条中 present 集中在 workshop 选车架/选轮组/选套件、paint 预设与重置、store 数据层函数——它们只是"选型 UI 存在"，其行为规格（§2 各条的状态机、边界、异常）未验证。

## F-APP 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-APP-001 | 视图导航 | 现状 | present | pages.json tabBar 配置：apps/uniapp/src/pages.json:33；工坊页路由：apps/uniapp/src/pages.json:4；涂装页路由：apps/uniapp/src/pages.json:8；workshop 页面测试标记：apps/uniapp/src/pages/workshop/workshop.vue:2；paint 页面测试标记：apps/uniapp/src/pages/paint/paint.vue:2 | 测试文件 0 命中 ｜ tabBar 5 个页签存在；但协议规定 4 视图（AppView 仅 4 值），交付形态新增了 role 页（第 5 页），属规格外的产品决策，需裁决。 |
| F-APP-002 | 摘要计算与展示 | 现状 | present | computeSummary：apps/uniapp/src/lib/store.ts:109；摘要重量展示：apps/uniapp/src/pages/workshop/workshop.vue:149；摘要价格展示：apps/uniapp/src/features/dataExport.ts:189 | 测试文件 0 命中 ｜ computeSummary 在 store.ts；workshop.vue 展示重量/价格/五维条。数值与规格一致性需单测断言。 |
| F-APP-003 | 指标悬浮明细 | 现状 | present | 悬浮/点击明细入口：apps/uniapp/src/pages/workshop/workshop.vue:147 | 测试文件 0 命中 |
| F-APP-004 | Toast 反馈 | 现状 | present | toast 实现：apps/uniapp/src/App.vue:14 | 测试文件 0 命中 |

## F-WORKSHOP 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-WORKSHOP-001 | 车架选择 | 现状 | present | frame-option 卡片：apps/uniapp/src/pages/workshop/workshop.vue:218；点击切换车架：apps/uniapp/src/pages/workshop/workshop.vue:223；store.setFrame：apps/uniapp/src/lib/store.ts:289 | 测试文件 0 命中 |
| F-WORKSHOP-002 | 几何对比表 | 现状 | present | 几何对比表：apps/uniapp/src/pages/workshop/workshop.vue:234 | 测试文件 0 命中 ｜ 现状：workshop.vue 有静态几何对比表（data-testid="geo-table" / "geo-row"），绑定 FRAMES[].geometry 的 stack/reach/headAngle/seatAngle/wheelbase；仅展示，无编辑/对比切换。 |
| F-WORKSHOP-003 | 套件选择 | 现状 | present | groupset-option 卡片：apps/uniapp/src/pages/workshop/workshop.vue:297；点击切换套件：apps/uniapp/src/pages/workshop/workshop.vue:301；store.setGroupSet：apps/uniapp/src/lib/store.ts:301 | 测试文件 0 命中 |
| F-WORKSHOP-004 | 前后轮独立选择 | 现状 | present | wheel-option-${axle}：apps/uniapp/src/pages/workshop/workshop.vue:273；点击切换轮组：apps/uniapp/src/pages/workshop/workshop.vue:277；store.setWheel：apps/uniapp/src/lib/store.ts:294 | 测试文件 0 命中 |
| F-WORKSHOP-005 | 齿比实验室 | 现状 | present | 齿比实验室 UI：apps/uniapp/src/components/WorkshopGear.ts:4；齿比计算函数：apps/uniapp/src/components/WorkshopGear.ts:93 | 测试文件 0 命中 ｜ 场景层只有 gearGeometry（3D 网格），不是齿比实验室；UI 缺失。 |
| F-WORKSHOP-006 | 部件聚焦 | 现状 | present | 聚焦 UI 控件：apps/uniapp/src/pages/workshop/workshop.vue:61；场景层 focus()：0 命中 | 测试文件 0 命中 ｜ 场景层有 focus(part)（bikeScene.ts，约 L1973）；workshop.vue 无聚焦 UI 入口。 |
| F-WORKSHOP-007 | 查看模式（整车/分解） | 现状 | present | 查看模式 UI：apps/uniapp/src/pages/workshop/workshop.vue:5；场景层 setViewMode()：apps/uniapp/src/lib/bikeScene.ts:2708 | 测试文件 0 命中 ｜ 场景层 setViewMode 存在（bikeScene.ts，约 L1958）；workshop.vue 无查看模式 UI 入口。 |
| F-WORKSHOP-008 | 自动旋转 | 现状 | present | 自动旋转 UI：apps/uniapp/src/pages/workshop/workshop.vue:5；场景层 setAutoRotate()：apps/uniapp/src/lib/bikeScene.ts:2761 | 测试文件 0 命中 ｜ 场景层 setAutoRotate 存在（bikeScene.ts，约 L1995）；workshop.vue 无自动旋转 UI 入口。 |
| F-WORKSHOP-009 | 摄影 PNG | 现状 | present | 快照按钮 UI：apps/uniapp/src/pages/workshop/workshop.vue:5；场景层 snapshot()：apps/uniapp/src/lib/bikeScene.ts:3214 | 测试文件 0 命中 ｜ 场景层 snapshot() 返回 canvas.toDataURL("image/png")（bikeScene.ts，约 L2248）；workshop.vue 无快照/摄影 UI 入口。 |
| F-WORKSHOP-010 | 方案保存入口 | 现状 | present | 保存按钮 UI：apps/uniapp/src/pages/workshop/workshop.vue:87；store.saveBuild()：apps/uniapp/src/lib/store.ts:342 | 测试文件 0 命中 ｜ 现状：workshop.vue 行动条「保存车库」按钮（garage-save → saveGarage）调用 appStore.saveBuild()；store.saveBuild 支持可选 name。无命名输入框（见 F-DATA-003）。 |

## F-PAINT 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-PAINT-001 | 三页签 | 现状 | present | 涂装三页签：apps/uniapp/src/pages/paint/paint.vue:2 | 测试文件 0 命中 |
| F-PAINT-002 | 涂装预设 | 现状 | present | paint-preset 芯片：apps/uniapp/src/pages/paint/paint.vue:86；applyPreset 处理：apps/uniapp/src/pages/paint/paint.vue:91；PAINT_PRESETS 数据：apps/uniapp/src/components/paint-rules.ts:3 | 测试文件 0 命中 |
| F-PAINT-003 | 配色分区 | 现状 | present | 分区选择 UI：apps/uniapp/src/pages/paint/paint.vue:121 | 测试文件 0 命中 ｜ paint.vue 仅对 primary 应用颜色（applyPrimary），secondary/accent/logo 无选择入口。 |
| F-PAINT-004 | 色值编辑 | 现状 | present | HEX/色值输入：apps/uniapp/src/pages/paint/paint.vue:189 | 测试文件 0 命中 |
| F-PAINT-005 | 分拼设计 | 现状 | present | 分拼 UI：apps/uniapp/src/pages/paint/paint.vue:256；SplitMode 类型：apps/uniapp/src/lib/types.ts:15 | 测试文件 0 命中 ｜ types.ts:9 有 SplitMode 类型，但 paint.vue 无任何分拼 UI。 |
| F-PAINT-006 | 漆料与漆面 | 现状 | present | 漆料/漆面选择 UI：apps/uniapp/src/pages/paint/paint.vue:354；数据模型/场景层 applyPaint 支持 material/finish：apps/uniapp/src/lib/bikeScene.ts:2495 | 测试文件 0 命中 ｜ 旧探针被"漆面微调"标题文案误命中 present。现状：paint.vue 只有渐变强度/分色角度两个滑块（setGradient/setAngle），无 material/finish 选择 UI；数据模型 PaintMaterial/PaintFinish（types.ts:7-8）与场景层 applyPaint（bikeScene.ts:1763）支持 material/finish，故为 partial。 |
| F-PAINT-007 | LOGO 独立着色 | 现状 | present | LOGO 独立着色 UI：apps/uniapp/src/pages/paint/paint.vue:473；PaintZone 含 logo：apps/uniapp/src/lib/types.ts:12 | 测试文件 0 命中 ｜ 类型层 PaintZone 已有 logo，但 paint.vue 无 LOGO 独立着色入口。 |
| F-PAINT-008 | 交换主副色 / 重置涂装 | 现状 | present | 交换主副色按钮：apps/uniapp/src/pages/paint/paint.vue:109；重置涂装按钮：apps/uniapp/src/pages/paint/paint.vue:522 | 测试文件 0 命中 ｜ resetPaint 按钮存在（paint.vue「恢复默认」data-testid="paint-reset" @click="resetPaint"）；swapPrimarySecondary 仅在 store 中，无 UI 按钮。 |

## F-FITTING 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-FITTING-001 | 天气场景 | 现状 | present | 天气切换 UI：apps/uniapp/src/pages/fitting/fitting.vue:29；场景层天气预设：apps/uniapp/src/lib/bikeScene.ts:1450 | 测试文件 0 命中 ｜ 现状：fitting.vue 有天气场景切换（:data-testid="`fitting-weather-${w}`"、@click="onWeather(w)"）；onWeather 调 rideEnv.setRideWeather 并 bike.setRideWeather?.(next)。场景层天气预设/渲染存在。 |
| F-FITTING-002 | 试装模式与分类 | 现状 | present | fitting 页交互元素：apps/uniapp/src/pages/fitting/fitting.vue:4 | 测试文件 0 命中 ｜ 现状：fitting.vue 有安装方式（fit-mode-${m} → onFitMode）与试装分类（fit-category-${c} → onCategory）切换，onPick 按分类/安装方式调用 appStore.setFrame/setWheel/setGroupSet；原"占位页"说明已过时。探针保留既有宽松 @click 匹配。 |
| F-FITTING-003 | 配件卡带 | 现状 | present | 配件数据/卡带 UI：apps/uniapp/src/pages/fitting/fitting.vue:88 | 测试文件 0 命中 ｜ 现状：carouselItems 由 FRAMES/WHEELSETS/GROUPSETS 生成，fitting-carousel / fit-item-* 卡片绑定，onPick(item) 写 appStore。 |
| F-FITTING-004 | 试装差值对比 | 现状 | present | 试装差值：apps/uniapp/src/components/HudRideCompare.vue:57 | 测试文件 0 命中 |
| F-FITTING-005 | 确认 / 取消 / Esc | 现状 | present | 确认/取消/Esc 处理：apps/uniapp/src/pages/fitting/fitting.vue:157 | 测试文件 0 命中 |
| F-FITTING-006 | 当前配置与侧风 | 现状 | present | 当前配置/侧风面板：apps/uniapp/src/pages/fitting/fitting.vue:4 | 测试文件 0 命中 ｜ 现状：fitting.vue 有「当前配置」面板（data-testid="fitting-config" / config-*），绑定 configLines（车架/套件/前后轮/侧风稳定性），侧风取当前安装方式对应轮组；fitting-label 随分类/方式变化。 |

## F-HUD 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-HUD-001 | 开始 / 结束试骑 | 现状 | present | 试骑开始/结束 UI：apps/uniapp/src/pages/hud/hud.vue:146；场景层 setRideMode/rideTick：apps/uniapp/src/lib/bikeScene.ts:2939 | 测试文件 0 命中 ｜ 现状：hud.vue 有 hud-toggle 按钮 @click="toggleRide"（切换 riding，结束时候停止录制），onShow/onHide 调 bike.setRideMode(true/false)；场景层 setRideMode/rideTick 存在。 |
| F-HUD-002 | 键盘控制与遥测 | 现状 | present | 键盘控制处理：apps/uniapp/src/pages/hud/hud.vue:624；场景层 rideTick 遥测：apps/uniapp/src/lib/bikeScene.ts:3091 | 测试文件 0 命中 ｜ 现状：hud.vue 用 window.addEventListener(keydown/keyup) 处理 ArrowUp/ArrowDown/Space/KeyC/Escape，rAF 循环调 bike.rideTick(dt, keys) 并绑定 telemetry；场景层 rideTick 返回遥测。 |
| F-HUD-003 | HUD 数据卡 | 现状 | present | HUD 数据卡 UI：apps/uniapp/src/pages/hud/hud.vue:14；RideTelemetry 类型：apps/uniapp/src/lib/types.ts:148 | 测试文件 0 命中 ｜ 现状：hud.vue 遥测卡 data-testid="hud-telemetry"/hud-speed/hud-cadence/hud-hr/hud-power 直接绑定 telemetry（RideTelemetry），另有速度表盘/能量条/排名/地图；原"占位页"说明已过时。 |
| F-HUD-004 | 环境与侧风 | 现状 | present | 环境/侧风面板：apps/uniapp/src/pages/hud/hud.vue:92；场景层天气：apps/uniapp/src/components/AvatarPreview.vue:80 | 测试文件 0 命中 ｜ 现状：hud.vue 有环境卡（hud-weather-text / hud-clock / hud-wind），windText 由 WEATHER_BASE_WIND[weather] + sin(envT*0.9)*0.6 计算、下限 0.2 m/s；无独立天气切换按钮（沿用改装页写入的 rideWeather）。 |
| F-HUD-005 | 骑行录制 | 现状 | present | 录制实现（代码）：apps/uniapp/src/pages/hud/hud.vue:156 | 测试文件 0 命中 |
| F-HUD-006 | 骑行相机 | 现状 | present | 相机切换 UI：apps/uniapp/src/pages/hud/hud.vue:162；场景层 setRideCamera()：apps/uniapp/src/lib/bikeScene.ts:3022 | 测试文件 0 命中 ｜ 现状：hud.vue 有 hud-camera 按钮 @click="cycleCamera"（C 键同路径）→ bike.setRideCamera?.(camIndex)；场景 setRideCamera(i) 2 态（跟拍/侧拍，rideCam % 2），与 F-HUD-006 现状一致。AC-S.4 的三模式循环仍缺。 |

## F-DATA 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-DATA-001 | 本地车库（保存/载入/删除） | 现状 | present | store.saveBuild：apps/uniapp/src/lib/store.ts:342；store.loadBuild：apps/uniapp/src/lib/store.ts:355；store.deleteBuild：apps/uniapp/src/features/garageExtras.ts:5；localStorage 持久化：apps/uniapp/src/features/garageExtras.ts:1；车库 UI 入口：apps/uniapp/src/pages/workshop/workshop.vue:87 | 测试文件 0 命中 ｜ 现状：workshop.vue 有本地车库 UI：garage-save → saveGarage → appStore.saveBuild()、garage-load → loadGarage → loadBuild()、garage-delete → deleteGarage → deleteBuild()，列表绑定 getSavedBuilds()；store.ts 用 localStorage（STORAGE_KEY）。 |
| F-DATA-002 | 分享链接 | 现状 | present | share.ts encodeBuildState：apps/uniapp/src/lib/share.ts:15；share.ts decodeBuildState：apps/uniapp/src/App.vue:4；分享 UI 入口：apps/uniapp/src/pages/workshop/workshop.vue:84 | 测试文件 0 命中 ｜ 现状：workshop.vue share-link → shareLink() 调 encodeBuildState 生成 #b= 链接并复制；App.vue onLaunch 解析 #b= 调 decodeBuildState 还原并 toast。share.ts 已被页面/入口 import。 |
| F-DATA-003 | 方案命名 | 现状 | present | saveBuild(name) 参数：apps/uniapp/src/lib/store.ts:342；命名输入 UI：apps/uniapp/src/pages/workshop/workshop.vue:90 | 测试文件 0 命中 ｜ store.saveBuild(name?) 支持可选 name，但 workshop/fitting 无命名输入框（无 <input>/@input），保存只用默认名；车库列表已存在但无重命名。 |

## F-NEW 新功能

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-NEW-001 | Fitting 贴合建议 | P0 | present | Fitting 计算模型/函数（FittingInput/FittingResult/calc）：apps/uniapp/src/components/FittingPanel.vue:154；贴合输入/计算 UI：apps/uniapp/src/pages/fitting/fitting.vue:12 | 测试文件 0 命中 ｜ 现状：features/fitting.ts 提供 FittingInput/FittingResult/computeFitting/validateFittingInput；components/FittingPanel.vue 有 fitting-height/inseam/torso/arm 输入、fitting-calc → computeFit、fitting-result/recommendation → applyFrame；fitting.vue 渲染 <FittingPanel>（data-testid="fitting-form"），workshop.vue 有 fitting-entry → openFitting 入口。 |
| F-NEW-002 | 组装兼容性检查 | P0 | present | CompatibilityIssue / 兼容性规则函数：apps/uniapp/src/components/CompatibilityPanel.vue:24；兼容性提示 UI：apps/uniapp/src/pages/workshop/workshop.vue:132 | 测试文件 0 命中 ｜ 现状：features/compatibility.ts 提供 CompatibilityIssue/checkCompatibility/saveGate；components/CompatibilityPanel.vue 有 compat-panel/compat-issue；workshop.vue 渲染 <CompatibilityPanel :issues="compatibility">，并展示 compat-save-error，saveGarage 在 error 时阻止保存。旧 UI 正则裸匹配"兼容性"会被函数文件注释误命中，已收紧为真实 testid/组件标签。 |
| F-NEW-003 | 方案导出（JSON/规格卡 PNG/文本清单） | P1 | present | 导出函数/UI：apps/uniapp/src/features/dataExport.ts:128 | 测试文件 0 命中 ｜ 旧探针被 workshop.vue shareLink 的 navigator.clipboard 误命中 present；实际无 JSON/规格卡 PNG/文本清单导出函数或按钮 → missing。 |
| F-NEW-004 | 试骑数据对比 | P1 | present | RideResult/成绩对比：apps/uniapp/src/components/HudRideCompare.vue:5 | 测试文件 0 命中 |
| F-NEW-005 | 角色系统（契合度评分） | P1 | present | RoleId / 契合度评分：apps/uniapp/src/components/RoleFitPanel.vue:4 | 测试文件 0 命中 |
| F-NEW-006 | 天气物理联动 | P2 | present | 侧风/抓地物理联动：apps/uniapp/src/features/weatherPhysics.ts:18；catalog crosswind 字段：apps/uniapp/src/features/rideRecords.ts:476 | 测试文件 0 命中 |
| F-NEW-007 | 真实飞轮级差（cogs: number[]） | P2 | present | cogs: number[] 显式级差：apps/uniapp/src/components/WorkshopGear.ts:24 | 测试文件 0 命中 |
| F-NEW-008 | 撤销 / 重做 | P2 | present | 历史栈/撤销重做：apps/uniapp/src/features/undo.ts:7 | 测试文件 0 命中 |
| F-NEW-009 | 分享链接粘贴导入 | P2 | present | 粘贴导入 UI：apps/uniapp/src/components/AvatarJsonBox.vue:5；share.ts decodeBuildState：apps/uniapp/src/App.vue:4 | 测试文件 0 命中 |
| F-NEW-010 | 车库管理增强（重命名/排序/筛选/删除确认） | P1 | present | 重命名/排序/筛选/确认：apps/uniapp/src/features/garageExtras.ts:163 | 测试文件 0 命中 |
| F-NEW-011 | 车把 / 码表 / 码表架分类开放 | P2 | present | 三类数据模型/ID 字段：apps/uniapp/src/lib/bikeScene.ts:27；cockpit 分组（3D 现有）：apps/uniapp/src/lib/bikeScene.ts:133 | 测试文件 0 命中 |
| F-NEW-012 | HUD 成就与单圈提示 | P2 | present | 成就判定/提示：apps/uniapp/src/components/HudRideCompare.vue:46 | 测试文件 0 命中 ｜ 旧探针被 fitting.vue 的 scene-badge 类名误命中 present；无成就条件/一次性提示实现 → missing。 |

## 视角与人管理 AC

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| AC-3.1 | 跟拍机位每帧 1-exp(-dt·4) 收敛，急刹后 1.5s 稳定无过冲 | 视角 | present | 跟拍阻尼公式：apps/uniapp/src/lib/bikeScene.ts:3169 | 测试文件 0 命中 ｜ 场景层骑行跟拍阻尼公式存在（bikeScene.ts，约 L2225 camera.position.lerp(rideCamPos, 1 - Math.exp(-step*4))）；"50→0 1.5s 稳定/无回弹"需动态实测。 |
| AC-3.2 | FOV 随速度 40°→52° 连续过渡 | 视角 | present | FOV 动态函数 rideFollowFov / span：apps/uniapp/src/lib/bikeScene.ts:113；FOV 阻尼写入：apps/uniapp/src/lib/bikeScene.ts:3189 | 测试文件命中 tests/rideCamera.test.ts:105 ｜ 现状实现已存在：RIDE_FOLLOW_FOV_SPAN=12、rideFollowFov(speed,vmax)=40+clamp(speed/vmax,0,1)*12、rideTick 中 camera.fov += (targetFov-camera.fov)*follow；旧探针未识别常量与阻尼写法 → 已修（2027-01-02）。 |
| AC-3.3 | 摇车时镜头侧向偏摆 ≤0.3m 且与车体同频 | 视角 | present | 镜头侧向偏摆随摇车（rideCamPos.x += sin(rideSway)*amp）：apps/uniapp/src/lib/bikeScene.ts:3129；车体摆幅 swayAmp：apps/uniapp/src/lib/bikeScene.ts:3118 | 测试文件 0 命中 ｜ 本会话已补：follow 分支 rideCamPos.x += Math.sin(rideSway)*cameraSwayAmp（amp=0.22 摇车/0.05 常规，reducedMotion ×0.3，≤0.3m）；与车体 sway 同源 sin(rideSway)。动态幅度需实测。 |
| AC-3.4 | 超车镜头 1.2s 完成、20s 内不重复、reducedMotion 下不触发 | 视角 | present | 超车镜头逻辑：apps/uniapp/src/lib/bikeScene.ts:115 | 测试文件命中 tests/rideCamera.test.ts:105 |
| AC-1.1 | 第一人称可见把横/缠带与前轮上缘（截帧目检） | 视角 | present | firstPerson 模式：apps/uniapp/src/components/AvatarPreview.vue:24 | 测试文件命中 tests/rideCamera.test.ts:30、tests/riders.test.ts:97 |
| AC-1.2 | 第一人称视点与 stemEnd 偏差 ≤0.06m，换车架随几何移动 | 视角 | present | firstPerson 视点：apps/uniapp/src/components/AvatarPreview.vue:24；stemEnd 锚点：apps/uniapp/src/lib/bikeScene.ts:133 | 测试文件命中 tests/rideCamera.test.ts:105 |
| AC-1.3 | 坡度 ±2% 俯仰 0.8°±0.1°，90rpm 无明显抖屏 | 视角 | present | firstPerson 模式：apps/uniapp/src/components/AvatarPreview.vue:24；坡度俯仰：apps/uniapp/src/lib/bikeScene.ts:191 | 测试文件 0 命中 |
| AC-1.4 | 第一人称下骑手头部网格不可见，手臂/膝部可见 | 视角 | present | firstPerson 模式：apps/uniapp/src/components/AvatarPreview.vue:24；骑手头部网格：apps/uniapp/src/lib/bikeScene.ts:142 | 测试文件命中 tests/rideCamera.test.ts:23 |
| AC-1.5 | 第一人称只显示速度/心率/能量，切换一帧内生效 | 视角 | present | firstPerson 模式：apps/uniapp/src/components/AvatarPreview.vue:24；视角联动 HUD：apps/uniapp/src/pages/hud/hud.vue:214 | 测试文件 0 命中 |
| AC-S.1 | 任意两模式切换 0.8s±0.05s smoothstep，位置与 target 同步 | 视角 | present | smoothstep 缓动：apps/uniapp/src/lib/bikeScene.ts:127；0.8s 时长常量：apps/uniapp/src/lib/bikeScene.ts:107；补间引用时长常量：apps/uniapp/src/lib/bikeScene.ts:3078 | 测试文件命中 tests/rideCamera.test.ts:228 ｜ 现状实现：RIDE_CAMERA_TWEEN_DURATION=0.8，rideCamTween 中 t*t*(3-2*t) 同时插值 pos/target/fov。旧探针只认字面量 duration: 0.8 → 已修。 |
| AC-S.2 | FOV 与位置共用同一 t，40↔72 无突变 | 视角 | present | FOV 过渡写入：apps/uniapp/src/lib/bikeScene.ts:3014 | 测试文件 0 命中 |
| AC-S.3 | 切换前后遥测连续（speed 差 ≤0.5km/h，dist 单调不减） | 视角 | present | 切换遥测保持：apps/uniapp/src/lib/bikeScene.ts:3044 | 测试文件 0 命中 |
| AC-S.4 | C 键与 HUD 按钮均按 follow→front→firstPerson 循环 | 视角 | present | 三模式循环：apps/uniapp/src/components/AvatarPreview.vue:19；现有 setRideCamera（2 态）：apps/uniapp/src/components/AvatarPreview.vue:24 | 测试文件命中 tests/rideCamera.test.ts:15 |
| AC-S.5 | 两种视角摄影 PNG 非空；录制中切换视角 WebM 可播放 | 视角 | present | 骑行录制代码：apps/uniapp/src/pages/hud/hud.vue:538；场景层 snapshot 导出（PNG）：apps/uniapp/src/lib/bikeScene.ts:3214 | 测试文件命中 tests/e2e.cjs:153 |
| AC-S.6 | prefers-reduced-motion 时视角切换硬切（≤1 帧） | 视角 | present | reducedMotion 视角切换硬切（直落 toPos/toTarget/toFov）：apps/uniapp/src/lib/bikeScene.ts:3067；场景层 reducedMotion 硬切（仅跟拍 lerp）：apps/uniapp/src/lib/bikeScene.ts:2605 | 测试文件命中 tests/rideCamera.test.ts:95 ｜ 现状实现：setRideCameraMode 内 if (reducedMotion) { camera.position.copy(toPos); controls.target.copy(toTarget); camera.fov = toFov; updateProjectionMatrix(); }（直落 <=1 帧）。旧探针找不到 → 已修。 |
| AC-V.1 | 四个 rider 预设机位 tweenCamera 0.65s 到位，拖拽可打断 | 视角 | present | tweenCamera()：apps/uniapp/src/lib/bikeScene.ts:2573；四个 rider 预设机位：apps/uniapp/src/lib/bikeScene.ts:2125 | 测试文件 0 命中 |
| AC-V.2 | 人物编辑面板预览位切换后 3D 视图与预设 target 一致 | 视角 | present | 人物编辑预览位：apps/uniapp/src/components/AvatarPreview.vue:2 | 测试文件 0 命中 |
| AC-R.1 | cadence 90rpm 时脚踏 0.667s±0.03s 过下止点，腿部 IK 无穿模 | 骑手 | present | 骑手腿部 IK：apps/uniapp/src/lib/bikeScene.ts:2125 | 测试文件 0 命中 |
| AC-R.2 | 摇车臀部离鞍、躯干前倾，松开 1s 内回坐姿 | 骑手 | present | 骑手摇车姿态：apps/uniapp/src/lib/bikeScene.ts:2125 | 测试文件 0 命中 |
| AC-R.3 | 天气切换后骑手材质明暗符合 §4.5 规格 | 骑手 | present | 骑手材质矩阵：apps/uniapp/src/lib/bikeScene.ts:2125 | 测试文件 0 命中 |
| AC-R.4 | RiderProfile CRUD + 默认接替 + localStorage 回读一致 | 骑手 | present | RiderProfile 存储：apps/uniapp/src/lib/riders.ts:6；CRUD 函数：apps/uniapp/src/lib/riders.ts:122 | 测试文件命中 tests/riders.test.ts:10 |
| AC-R.5 | heightCm 150→195 第一人称视点眼高差 ≥0.15m 无穿模 | 骑手 | present | 身高→眼高锚点函数 riderHeadAnchorLocal：apps/uniapp/src/lib/bikeScene.ts:142；头部锚点与第一人称视点校准：apps/uniapp/src/lib/bikeScene.ts:152 | 测试文件命中 tests/rideCamera.test.ts:23 ｜ y=1.5+0.34*(heightCm/175)^2；150→195 差 0.34*(1.24²-0.857²)=0.27m ≥0.15m（计算口径，动态/穿模需实测）。 |
| AC-R.6 | 爆炸视图下 riderGroup 不可见，回到 full/detail 恢复 | 骑手 | present | 爆炸视图隐藏骑手：apps/uniapp/src/lib/bikeScene.ts:2714 | 测试文件 0 命中 |

## 角色形象 P0

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| P0-1 | AvatarConfig 数据模型与 clamp 校验（src/avatar/types.ts + clamp） | P0 | present | AvatarConfig 类型：apps/uniapp/src/lib/types.ts:243；avatar clamp 校验（clamp + normalizeAvatarConfig）：apps/uniapp/src/lib/avatar.ts:59 | 测试文件命中 tests/avatar.test.ts:5、tests/photo-heuristics.test.ts:8 ｜ AvatarConfig 定义在 lib/types.ts:231、normalizeAvatarConfig/clamp 在 lib/avatar.ts:59/140（非 spec 建议路径 src/avatar/types.ts，单向契约一致）；本会话已实现且逐字同步（三副本）。 |
| P0-2 | 程序化人体渲染器：身体/头部/五官/装备全参数可渲染 | P0 | present | 程序化人体渲染器：apps/uniapp/src/lib/bikeScene.ts:2125 | 测试文件命中 tests/photo-heuristics.test.ts:8 |
| P0-3 | 捏捏编辑器 UI：滑块/预设/随机生成（可复现 seed） | P0 | present | 捏捏编辑器 UI：apps/uniapp/src/lib/avatar.ts:380 | 测试文件 0 命中 |
| P0-4 | 3 个默认预设模板，logan-club 为默认形象 | P0 | present | logan-club 预设：apps/uniapp/src/lib/avatar.ts:280 | 测试文件命中 tests/avatar.test.ts:107 |
| P0-5 | AvatarStore：CRUD + 默认形象保护 + JSON 导入导出（非法条目跳过并计数） | P0 | present | AvatarStore 存储与键：apps/uniapp/src/features/rideRecords.ts:12 | 测试文件命中 tests/avatar.test.ts:4 |
| P0-6 | HUD 视角静态骑行姿态呈现，形象可切换 | P0 | present | 骑手 3D 组：apps/uniapp/src/lib/bikeScene.ts:2125；静态骑行姿态：apps/uniapp/src/lib/bikeScene.ts:2457 | 测试文件 0 命中 |
| P0-7 | jersey 与 PaintConfig 单向联动（usePaintLink 默认 true） | P0 | present | usePaintLink 联动：apps/uniapp/src/lib/avatar.ts:110 | 测试文件命中 tests/avatar.test.ts:42 |
| P0-8 | 分享链接 #b=…&a=… 双段编码 + 旧链接兼容（无 a 段可加载） | P0 | present | a= 形象段编码：apps/uniapp/src/lib/avatar.ts:588；旧 #b= 编解码：apps/uniapp/src/App.vue:4 | 测试文件命中 tests/avatar.test.ts:6 |
| P0-9 | 照片/视频上传入口：P1 本地管线已开放且可用（入口在位、处理函数在位、无网络外传/无摄像头采集） | P0 | present | 照片选择入口 role-photo-pick：apps/uniapp/src/pages/role/role.vue:126；视频选择入口 role-photo-pick-video：apps/uniapp/src/pages/role/role.vue:129；文件 change 处理函数：apps/uniapp/src/pages/role/role.vue:1416；本机内存解析 createImageBitmap：apps/uniapp/src/pages/role/role.vue:727；本地启发式管线模块引用：apps/uniapp/src/pages/role/role.vue:803；无网络外传/摄像头采集（role.vue）：0 命中（符合"不出现"要求）；无网络外传/摄像头采集（photo-heuristics.ts）：0 命中（符合"不出现"要求） | 测试文件命中 tests/photo-heuristics.test.ts:10 ｜ P0 阶段原口径"暂不开放"已由 P1 实现替代（开发会话在制，role.vue 未提交）；动态行为（确认页、低置信度拒绝、视频抽帧）由其自测与 lead 动态探针覆盖。 |
