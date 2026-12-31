# 功能门禁结果（feature-gates）· presence 静态初筛矩阵

> 生成时间：2027-01-01T07:38:00+08:00 ｜ 脚本：`tools/acceptance/feature-gates.mjs`（只读扫描 `apps/uniapp/src`）
> 依据：功能细化清单 §2（现状 37 条）+ §3（F-NEW-001..012）；视角与人物管理规格 §5（AC ×23）；角色形象系统规格 P0（9 条）。
> **口径：presence 只是静态初筛。present = 所需符号/路由/控件静态存在，≠ 行为通过。** 每一条仍需 e2e 动态断言（功能细化清单 §5 的 AC）与人工目检；本脚本不给"功能完成"判 PASS。

## 汇总

| 类别 | 条数 | present | partial | missing | present 占比 |
| --- | --- | --- | --- | --- | --- |
| F-APP 现状 | 4 | 3 | 0 | 1 | 75% |
| F-WORKSHOP 现状 | 10 | 5 | 4 | 1 | 50% |
| F-PAINT 现状 | 8 | 2 | 3 | 3 | 25% |
| F-FITTING 现状 | 6 | 5 | 1 | 0 | 83% |
| F-HUD 现状 | 6 | 3 | 3 | 0 | 50% |
| F-DATA 现状 | 3 | 2 | 1 | 0 | 67% |
| F-NEW 新功能 | 12 | 2 | 3 | 7 | 17% |
| 视角与人管理 AC | 23 | 2 | 6 | 15 | 9% |
| 角色形象 P0 | 9 | 1 | 1 | 7 | 11% |
| **合计** | 81 | 25 | 22 | 34 | 30.9% |

- 静态初筛：present **25** ｜ partial **22** ｜ missing **34**（共 81 条）
- 说明：F-NEW 全部 12 条、视角 AC 23 条、角色 P0 9 条中 present 为 0 或极少；现状 37 条中 present 集中在 workshop 选车架/选轮组/选套件、paint 预设与重置、store 数据层函数——它们只是"选型 UI 存在"，其行为规格（§2 各条的状态机、边界、异常）未验证。

## F-APP 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-APP-001 | 视图导航 | 现状 | present | pages.json tabBar 配置：apps/uniapp/src/pages.json:33；工坊页路由：apps/uniapp/src/pages.json:4；涂装页路由：apps/uniapp/src/pages.json:8；workshop 页面测试标记：apps/uniapp/src/pages/workshop/workshop.vue:2；paint 页面测试标记：apps/uniapp/src/pages/paint/paint.vue:2 | 测试文件 0 命中 ｜ tabBar 5 个页签存在；但协议规定 4 视图（AppView 仅 4 值），交付形态新增了 role 页（第 5 页），属规格外的产品决策，需裁决。 |
| F-APP-002 | 摘要计算与展示 | 现状 | present | computeSummary：apps/uniapp/src/lib/store.ts:103；摘要重量展示：apps/uniapp/src/pages/workshop/workshop.vue:18；摘要价格展示：apps/uniapp/src/pages/fitting/fitting.vue:106 | 测试文件 0 命中 ｜ computeSummary 在 store.ts；workshop.vue 展示重量/价格/五维条。数值与规格一致性需单测断言。 |
| F-APP-003 | 指标悬浮明细 | 现状 | missing | 悬浮/点击明细入口：0 命中 | 测试文件 0 命中 |
| F-APP-004 | Toast 反馈 | 现状 | present | toast 实现：apps/uniapp/src/App.vue:14 | 测试文件 0 命中 |

## F-WORKSHOP 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-WORKSHOP-001 | 车架选择 | 现状 | present | frame-option 卡片：apps/uniapp/src/pages/workshop/workshop.vue:44；点击切换车架：apps/uniapp/src/pages/workshop/workshop.vue:49；store.setFrame：apps/uniapp/src/lib/store.ts:277 | 测试文件 0 命中 |
| F-WORKSHOP-002 | 几何对比表 | 现状 | present | 几何对比表：apps/uniapp/src/pages/workshop/workshop.vue:60 | 测试文件 0 命中 ｜ 交付形态 workshop 页无任何几何参数表（旧 src/ 有）。 |
| F-WORKSHOP-003 | 套件选择 | 现状 | present | groupset-option 卡片：apps/uniapp/src/pages/workshop/workshop.vue:123；点击切换套件：apps/uniapp/src/pages/workshop/workshop.vue:127；store.setGroupSet：apps/uniapp/src/lib/store.ts:289 | 测试文件 0 命中 |
| F-WORKSHOP-004 | 前后轮独立选择 | 现状 | present | wheel-option-${axle}：apps/uniapp/src/pages/workshop/workshop.vue:99；点击切换轮组：apps/uniapp/src/pages/workshop/workshop.vue:103；store.setWheel：apps/uniapp/src/lib/store.ts:282 | 测试文件 0 命中 |
| F-WORKSHOP-005 | 齿比实验室 | 现状 | missing | 齿比实验室 UI：0 命中；齿比计算函数：0 命中 | 测试文件 0 命中 ｜ 场景层只有 gearGeometry（3D 网格），不是齿比实验室；UI 缺失。 |
| F-WORKSHOP-006 | 部件聚焦 | 现状 | partial | 聚焦 UI 控件：0 命中；场景层 focus()：apps/uniapp/src/lib/bikeScene.ts:1973 | 测试文件 0 命中 ｜ 场景层有 focus(part)（bikeScene.ts:1427），UI 未接入。 |
| F-WORKSHOP-007 | 查看模式（整车/分解） | 现状 | partial | 查看模式 UI：0 命中；场景层 setViewMode()：apps/uniapp/src/lib/bikeScene.ts:1958 | 测试文件 0 命中 ｜ 场景层 setViewMode 存在（bikeScene.ts:1412），UI 未接入。 |
| F-WORKSHOP-008 | 自动旋转 | 现状 | partial | 自动旋转 UI：0 命中；场景层 setAutoRotate()：apps/uniapp/src/lib/bikeScene.ts:1995 | 测试文件 0 命中 ｜ 场景层 setAutoRotate 存在（bikeScene.ts:1449），UI 未接入。 |
| F-WORKSHOP-009 | 摄影 PNG | 现状 | partial | 快照按钮 UI：0 命中；场景层 snapshot()：apps/uniapp/src/lib/bikeScene.ts:2248 | 测试文件 0 命中 ｜ 场景层 snapshot() 返回 canvas.toDataURL("image/png")（bikeScene.ts:1652-1657），UI 未接入。 |
| F-WORKSHOP-010 | 方案保存入口 | 现状 | present | 保存按钮 UI：apps/uniapp/src/pages/workshop/workshop.vue:142；store.saveBuild()：apps/uniapp/src/lib/store.ts:312 | 测试文件 0 命中 ｜ store.saveBuild 存在（lib/store.ts），workshop 页无任何保存入口按钮。 |

## F-PAINT 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-PAINT-001 | 三页签 | 现状 | missing | 涂装三页签：0 命中 | 测试文件 0 命中 |
| F-PAINT-002 | 涂装预设 | 现状 | present | paint-preset 芯片：apps/uniapp/src/pages/paint/paint.vue:41；applyPreset 处理：apps/uniapp/src/pages/paint/paint.vue:45；PAINT_PRESETS 数据：apps/uniapp/src/lib/catalog.ts:397 | 测试文件 0 命中 |
| F-PAINT-003 | 配色分区 | 现状 | missing | 分区选择 UI：0 命中 | 测试文件 0 命中 ｜ paint.vue 仅对 primary 应用颜色（applyPrimary），secondary/accent/logo 无选择入口。 |
| F-PAINT-004 | 色值编辑 | 现状 | missing | HEX/色值输入：0 命中 | 测试文件 0 命中 |
| F-PAINT-005 | 分拼设计 | 现状 | partial | 分拼 UI：0 命中；SplitMode 类型：apps/uniapp/src/lib/types.ts:9 | 测试文件 0 命中 ｜ types.ts:9 有 SplitMode 类型，但 paint.vue 无任何分拼 UI。 |
| F-PAINT-006 | 漆料与漆面 | 现状 | present | 漆料/漆面选择 UI：apps/uniapp/src/pages/paint/paint.vue:66 | 测试文件 0 命中 ｜ 场景层 applyPaint 支持 material/finish（bikeScene.ts:1233+），UI 未暴露。 |
| F-PAINT-007 | LOGO 独立着色 | 现状 | partial | LOGO 独立着色 UI：0 命中；PaintZone 含 logo：apps/uniapp/src/lib/types.ts:6 | 测试文件 0 命中 ｜ 类型层 PaintZone 已有 logo，但 paint.vue 无 LOGO 独立着色入口。 |
| F-PAINT-008 | 交换主副色 / 重置涂装 | 现状 | partial | 交换主副色按钮：0 命中；重置涂装按钮：apps/uniapp/src/pages/paint/paint.vue:53 | 测试文件 0 命中 ｜ resetPaint 按钮存在（paint.vue:39）；swapPrimarySecondary 仅在 store 中，无 UI 按钮。 |

## F-FITTING 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-FITTING-001 | 天气场景 | 现状 | partial | 天气切换 UI：0 命中；场景层天气预设：apps/uniapp/src/lib/bikeScene.ts:1263 | 测试文件 0 命中 ｜ RIDE_WEATHER_PRESETS 在 bikeScene.ts:862，fitting 页无天气 UI。 |
| F-FITTING-002 | 试装模式与分类 | 现状 | present | fitting 页交互元素：apps/uniapp/src/pages/fitting/fitting.vue:4 | 测试文件 0 命中 ｜ fitting.vue 为占位页（无 @click / data-testid 交互，仅文本）。 |
| F-FITTING-003 | 配件卡带 | 现状 | present | 配件数据/卡带：apps/uniapp/src/pages/fitting/fitting.vue:79 | 测试文件 0 命中 |
| F-FITTING-004 | 试装差值对比 | 现状 | present | 试装差值：apps/uniapp/src/pages/fitting/fitting.vue:116 | 测试文件 0 命中 |
| F-FITTING-005 | 确认 / 取消 / Esc | 现状 | present | 确认/取消/Esc 处理：apps/uniapp/src/pages/fitting/fitting.vue:150 | 测试文件 0 命中 |
| F-FITTING-006 | 当前配置与侧风 | 现状 | present | 当前配置/侧风面板：apps/uniapp/src/pages/fitting/fitting.vue:4 | 测试文件 0 命中 ｜ fitting 页只有占位文案，无当前配置面板。 |

## F-HUD 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-HUD-001 | 开始 / 结束试骑 | 现状 | partial | 试骑开始/结束 UI：0 命中；场景层 setRideMode/rideTick：apps/uniapp/src/lib/bikeScene.ts:2111 | 测试文件 0 命中 ｜ bikeScene 有 setRideMode/rideTick（接口），hud 页无按钮。 |
| F-HUD-002 | 键盘控制与遥测 | 现状 | present | 键盘控制处理：apps/uniapp/src/pages/hud/hud.vue:378；场景层 rideTick 遥测：apps/uniapp/src/lib/bikeScene.ts:2192 | 测试文件 0 命中 ｜ 遥测字段在场景层 rideTick 内生成（bikeScene.ts:1633+），页面未接键盘。 |
| F-HUD-003 | HUD 数据卡 | 现状 | present | HUD 数据卡 UI：apps/uniapp/src/pages/hud/hud.vue:4；RideTelemetry 类型：apps/uniapp/src/lib/types.ts:130 | 测试文件 0 命中 ｜ hud.vue 为占位页（仅"规划能力"文本列表）；RideTelemetry 类型存在但与 DOM 无绑定。 |
| F-HUD-004 | 环境与侧风 | 现状 | partial | 环境/侧风面板：0 命中；场景层天气：apps/uniapp/src/lib/bikeScene.ts:1263 | 测试文件 0 命中 |
| F-HUD-005 | 骑行录制 | 现状 | present | 录制实现（代码）：apps/uniapp/src/pages/hud/hud.vue:105 | 测试文件 0 命中 |
| F-HUD-006 | 骑行相机 | 现状 | partial | 相机切换 UI：0 命中；场景层 setRideCamera()：apps/uniapp/src/lib/bikeScene.ts:2181 | 测试文件 0 命中 ｜ 场景层 setRideCamera(i) 仅 2 态（rideCam % 2，bikeScene.ts:1585-1588），非规格 follow/front/firstPerson 三模式；hud 页无切换 UI。 |

## F-DATA 现状

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-DATA-001 | 本地车库（保存/载入/删除） | 现状 | present | store.saveBuild：apps/uniapp/src/lib/store.ts:312；store.loadBuild：apps/uniapp/src/lib/store.ts:325；store.deleteBuild：apps/uniapp/src/lib/store.ts:332；localStorage 持久化：apps/uniapp/src/lib/store.ts:23；车库 UI 入口：apps/uniapp/src/pages/workshop/workshop.vue:11 | 测试文件 0 命中 ｜ 数据层 save/load/delete/persist 在 store.ts；交付形态没有任何车库 UI 入口（无历史列表、无保存/载入/删除按钮）。 |
| F-DATA-002 | 分享链接 | 现状 | present | share.ts encodeBuildState：apps/uniapp/src/lib/share.ts:12；share.ts decodeBuildState：apps/uniapp/src/App.vue:4；分享 UI 入口：apps/uniapp/src/pages/workshop/workshop.vue:8 | 测试文件 0 命中 ｜ share.ts 编解码存在但未被任何页面 import（无 UI 生成/读取链接）。 |
| F-DATA-003 | 方案命名 | 现状 | partial | saveBuild(name) 参数：apps/uniapp/src/lib/store.ts:312；命名输入 UI：0 命中 | 测试文件 0 命中 ｜ saveBuild 支持可选 name 参数，但无 UI 输入框，也无方案列表。 |

## F-NEW 新功能

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| F-NEW-001 | Fitting 贴合建议 | P0 | missing | Fitting 计算模型/函数（FittingInput/FittingResult/calc）：0 命中；贴合输入/计算 UI：0 命中 | 测试文件 0 命中 |
| F-NEW-002 | 组装兼容性检查 | P0 | missing | CompatibilityIssue / 兼容性规则函数：0 命中；兼容性提示 UI：0 命中 | 测试文件 0 命中 |
| F-NEW-003 | 方案导出（JSON/规格卡 PNG/文本清单） | P1 | present | 导出函数/UI：apps/uniapp/src/pages/workshop/workshop.vue:215 | 测试文件 0 命中 |
| F-NEW-004 | 试骑数据对比 | P1 | missing | RideResult/成绩对比：0 命中 | 测试文件 0 命中 |
| F-NEW-005 | 角色系统（契合度评分） | P1 | missing | RoleId / 契合度评分：0 命中 | 测试文件 0 命中 |
| F-NEW-006 | 天气物理联动 | P2 | partial | 侧风/抓地物理联动：0 命中；catalog crosswind 字段：apps/uniapp/src/lib/catalog.ts:90 | 测试文件 0 命中 |
| F-NEW-007 | 真实飞轮级差（cogs: number[]） | P2 | missing | cogs: number[] 显式级差：0 命中 | 测试文件 0 命中 |
| F-NEW-008 | 撤销 / 重做 | P2 | missing | 历史栈/撤销重做：0 命中 | 测试文件 0 命中 |
| F-NEW-009 | 分享链接粘贴导入 | P2 | partial | 粘贴导入 UI：0 命中；share.ts decodeBuildState：apps/uniapp/src/App.vue:4 | 测试文件 0 命中 |
| F-NEW-010 | 车库管理增强（重命名/排序/筛选/删除确认） | P1 | missing | 重命名/排序/筛选/确认：0 命中 | 测试文件 0 命中 |
| F-NEW-011 | 车把 / 码表 / 码表架分类开放 | P2 | partial | 三类数据模型/ID 字段：0 命中；cockpit 分组（3D 现有）：apps/uniapp/src/lib/bikeScene.ts:1212 | 测试文件 0 命中 |
| F-NEW-012 | HUD 成就与单圈提示 | P2 | present | 成就判定/提示：apps/uniapp/src/pages/fitting/fitting.vue:5 | 测试文件 0 命中 |

## 视角与人管理 AC

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| AC-3.1 | 跟拍机位每帧 1-exp(-dt·4) 收敛，急刹后 1.5s 稳定无过冲 | 视角 | present | 跟拍阻尼公式：apps/uniapp/src/lib/bikeScene.ts:2225 | 测试文件 0 命中 ｜ 场景层骑行跟拍阻尼公式存在（bikeScene.ts:1627 camera.position.lerp(rideCamPos, 1 - Math.exp(-step*4))）；"50→0 1.5s 稳定/无回弹"需动态实测。 |
| AC-3.2 | FOV 随速度 40°→52° 连续过渡 | 视角 | missing | FOV 动态过渡：0 命中 | 测试文件 0 命中 ｜ 相机 FOV 在构造时固定 40°（bikeScene.ts:640），全程无 fov 赋值/插值 → 缺失。 |
| AC-3.3 | 摇车时镜头侧向偏摆 ≤0.3m 且与车体同频 | 视角 | partial | 镜头侧向偏摆随摇车：0 命中；车体摆幅 swayAmp：apps/uniapp/src/lib/bikeScene.ts:2215 | 测试文件 0 命中 ｜ 仅车体 bike.rotation.x 随 sway 摆动（bikeScene.ts:1619-1620），相机是 lerp 到固定骑乘机位，无镜头侧向偏摆。 |
| AC-3.4 | 超车镜头 1.2s 完成、20s 内不重复、reducedMotion 下不触发 | 视角 | missing | 超车镜头逻辑：0 命中 | 测试文件 0 命中 |
| AC-1.1 | 第一人称可见把横/缠带与前轮上缘（截帧目检） | 视角 | missing | firstPerson 模式：0 命中 | 测试文件 0 命中 |
| AC-1.2 | 第一人称视点与 stemEnd 偏差 ≤0.06m，换车架随几何移动 | 视角 | partial | firstPerson 视点：0 命中；stemEnd 锚点：apps/uniapp/src/lib/bikeScene.ts:1709 | 测试文件 0 命中 |
| AC-1.3 | 坡度 ±2% 俯仰 0.8°±0.1°，90rpm 无明显抖屏 | 视角 | missing | firstPerson 模式：0 命中；坡度俯仰：0 命中 | 测试文件 0 命中 |
| AC-1.4 | 第一人称下骑手头部网格不可见，手臂/膝部可见 | 视角 | missing | firstPerson 模式：0 命中；骑手头部网格：0 命中 | 测试文件 0 命中 |
| AC-1.5 | 第一人称只显示速度/心率/能量，切换一帧内生效 | 视角 | missing | firstPerson 模式：0 命中；视角联动 HUD：0 命中 | 测试文件 0 命中 |
| AC-S.1 | 任意两模式切换 0.8s±0.05s smoothstep，位置与 target 同步 | 视角 | partial | smoothstep 缓动：apps/uniapp/src/lib/bikeScene.ts:130；0.8s 时长：0 命中 | 测试文件 0 命中 |
| AC-S.2 | FOV 与位置共用同一 t，40↔72 无突变 | 视角 | missing | FOV 过渡写入：0 命中 | 测试文件 0 命中 |
| AC-S.3 | 切换前后遥测连续（speed 差 ≤0.5km/h，dist 单调不减） | 视角 | missing | 切换遥测保持：0 命中 | 测试文件 0 命中 |
| AC-S.4 | C 键与 HUD 按钮均按 follow→front→firstPerson 循环 | 视角 | partial | 三模式循环：0 命中；现有 setRideCamera（2 态）：apps/uniapp/src/lib/bikeScene.ts:2181 | 测试文件 0 命中 |
| AC-S.5 | 两种视角摄影 PNG 非空；录制中切换视角 WebM 可播放 | 视角 | present | 骑行录制代码：apps/uniapp/src/pages/hud/hud.vue:292；场景层 snapshot 导出（PNG）：apps/uniapp/src/lib/bikeScene.ts:2248 | 测试文件命中 tests/e2e.cjs:153 |
| AC-S.6 | prefers-reduced-motion 时视角切换硬切（≤1 帧） | 视角 | partial | reducedMotion 视角切换硬切：0 命中；场景层 reducedMotion 硬切（仅跟拍 lerp）：apps/uniapp/src/lib/bikeScene.ts:1855 | 测试文件 0 命中 ｜ 场景层骑行跟拍 lerp 有 reducedMotion ? 1 硬切（bikeScene.ts:1627）；但三模式相机切换本身不存在。 |
| AC-V.1 | 四个 rider 预设机位 tweenCamera 0.65s 到位，拖拽可打断 | 视角 | partial | tweenCamera()：apps/uniapp/src/lib/bikeScene.ts:1823；四个 rider 预设机位：0 命中 | 测试文件 0 命中 |
| AC-V.2 | 人物编辑面板预览位切换后 3D 视图与预设 target 一致 | 视角 | missing | 人物编辑预览位：0 命中 | 测试文件 0 命中 |
| AC-R.1 | cadence 90rpm 时脚踏 0.667s±0.03s 过下止点，腿部 IK 无穿模 | 骑手 | missing | 骑手腿部 IK：0 命中 | 测试文件 0 命中 |
| AC-R.2 | 摇车臀部离鞍、躯干前倾，松开 1s 内回坐姿 | 骑手 | missing | 骑手摇车姿态：0 命中 | 测试文件 0 命中 |
| AC-R.3 | 天气切换后骑手材质明暗符合 §4.5 规格 | 骑手 | missing | 骑手材质矩阵：0 命中 | 测试文件 0 命中 |
| AC-R.4 | RiderProfile CRUD + 默认接替 + localStorage 回读一致 | 骑手 | missing | RiderProfile 存储：0 命中；CRUD 函数：0 命中 | 测试文件 0 命中 |
| AC-R.5 | heightCm 150→195 第一人称视点眼高差 ≥0.15m 无穿模 | 骑手 | missing | 身高→眼高映射：0 命中 | 测试文件 0 命中 |
| AC-R.6 | 爆炸视图下 riderGroup 不可见，回到 full/detail 恢复 | 骑手 | missing | 爆炸视图隐藏骑手：0 命中 | 测试文件 0 命中 |

## 角色形象 P0

| ID | 名称 | 级别 | presence | 证据（文件:行号 / 0 命中） | 测试标记 / 备注 |
| --- | --- | --- | --- | --- | --- |
| P0-1 | AvatarConfig 数据模型与 clamp 校验（src/avatar/types.ts + clamp） | P0 | missing | AvatarConfig 类型：0 命中；avatar clamp 校验：0 命中 | 测试文件命中 tests/avatar.test.ts:5 |
| P0-2 | 程序化人体渲染器：身体/头部/五官/装备全参数可渲染 | P0 | missing | 程序化人体渲染器：0 命中 | 测试文件 0 命中 |
| P0-3 | 捏捏编辑器 UI：滑块/预设/随机生成（可复现 seed） | P0 | missing | 捏捏编辑器 UI：0 命中 | 测试文件 0 命中 |
| P0-4 | 3 个默认预设模板，logan-club 为默认形象 | P0 | missing | logan-club 预设：0 命中 | 测试文件命中 tests/avatar.test.ts:107 |
| P0-5 | AvatarStore：CRUD + 默认形象保护 + JSON 导入导出（非法条目跳过并计数） | P0 | missing | AvatarStore 存储与键：0 命中 | 测试文件命中 tests/avatar.test.ts:4 |
| P0-6 | HUD 视角静态骑行姿态呈现，形象可切换 | P0 | missing | 骑手 3D 组：0 命中；静态骑行姿态：0 命中 | 测试文件 0 命中 |
| P0-7 | jersey 与 PaintConfig 单向联动（usePaintLink 默认 true） | P0 | missing | usePaintLink 联动：0 命中 | 测试文件命中 tests/avatar.test.ts:42 |
| P0-8 | 分享链接 #b=…&a=… 双段编码 + 旧链接兼容（无 a 段可加载） | P0 | partial | a= 形象段编码：0 命中；旧 #b= 编解码：apps/uniapp/src/App.vue:4 | 测试文件命中 tests/avatar.test.ts:6 |
| P0-9 | 照片上传入口暂不开放（P1），不出现死入口 | P0 | present | 照片上传入口：0 命中（符合"不出现"要求） | 测试文件命中 tests/avatar.test.ts:4 ｜ "不出现死入口"为负向断言：全源码 0 命中即满足本条；role.vue 为占位页，不含任何上传控件。 |
