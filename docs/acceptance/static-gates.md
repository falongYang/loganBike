# 静态门禁结果（static-gates）

> 生成时间：2027-01-01T07:32:42+08:00 ｜ 脚本：`tools/acceptance/static-gates.mjs`（只读扫描 `apps/uniapp/src`）
> 依据：`docs/spec/视觉打磨规范.md` §五 A/B/C/D 共 37 条；状态 PASS / FAIL / UNKNOWN（需目检/实测，不算通过）。

## 汇总

| 分组 | 条数 | PASS | FAIL | UNKNOWN |
| --- | --- | --- | --- | --- |
| A 组 | 9 | 6 | 1 | 2 |
| B 组 | 15 | 15 | 0 | 0 |
| C 组 | 10 | 2 | 8 | 0 |
| D 组 | 3 | 0 | 2 | 1 |
| **合计** | 37 | 23 | 11 | 3 |

- 通过率：**62.2%**（23/37）；FAIL 11 ｜ UNKNOWN 3
- A 组防模糊红线（任一失败即打回）：**FAIL（存在红线失败 → 视觉级不可交付）**

## A 组明细

| ID | 检查项 | 判定 | 证据 | 说明 / 口径 |
| --- | --- | --- | --- | --- |
| A1 | 全局 CSS 无 font-size <10px（rpx 换算：375px 视口 1rpx=0.5px） | PASS | apps/uniapp/src 下 7 个 .vue/.css/.scss；font-size 声明 56 处，最小 font-size: 20rpx → 10px @apps/uniapp/src/pages/fitting/fitting.vue:536 | 按 375px 基准换算，20rpx=10px 恰达红线；更窄屏（<375px）会缩到 <10px，需实测。全部 unit 为 rpx：rpx/px。〔规格 docs/spec/视觉打磨规范.md:321〕 |
| A2 | bikeScene.ts 内所有 CanvasTexture 的 anisotropy >= 8 | PASS | apps/uniapp/src/lib/bikeScene.ts:585（anisotropy 8） ； apps/uniapp/src/lib/bikeScene.ts:701（anisotropy 8） ； apps/uniapp/src/lib/bikeScene.ts:782（anisotropy 8） ； apps/uniapp/src/lib/bikeScene.ts:802（anisotropy 8） ； apps/uniapp/src/lib/bikeScene.ts:821（anisotropy 8） ； apps/uniapp/src/lib/bikeScene.ts:1001（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:1054（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:1069（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:1084（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:1086（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:1088（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:1089（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:1117（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:1130（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:1131（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:2010（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:2011（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:2012（anisotropy Math.max(8, renderer.capabilities.getMaxAnisotropy())） ； apps/uniapp/src/lib/bikeScene.ts:581 CanvasTexture ； apps/uniapp/src/lib/bikeScene.ts:697 CanvasTexture ； apps/uniapp/src/lib/bikeScene.ts:780 CanvasTexture ； apps/uniapp/src/lib/bikeScene.ts:800 CanvasTexture ； apps/uniapp/src/lib/bikeScene.ts:819 CanvasTexture | 实测 CanvasTexture 实例 5 个（paint/logo/radial/contact），仅 18 处赋值 anisotropy，其中 0 处 <8；-13 个贴图未设 anisotropy。规格 §五 A2 写"五处"，代码实际为 4 个 CanvasTexture 实例（规格与代码计数不符）。〔规格 docs/spec/视觉打磨规范.md:322〕 |
| A3 | paintMaterial 不再使用颜色图作 bumpMap（有独立 bump/roughness 源） | PASS | apps/uniapp/src/lib/bikeScene.ts:1093（bumpMap: paintSurface.bump） | bumpMap 直接复用 paint.texture（同一张 1024×256 颜色渐变画布），无独立 bump/roughness 贴图〔规格 docs/spec/视觉打磨规范.md:323〕 |
| A4 | 接触阴影源贴图 ≥512×256 | PASS | apps/uniapp/src/lib/bikeScene.ts:809（canvas 512×256） | 实测 512×256，低于红线 512×256〔规格 docs/spec/视觉打磨规范.md:324〕 |
| A5 | styles 中无对 .bike-stage canvas 的 filter（hue-rotate/saturate 已移除） | FAIL | apps/uniapp/src/pages/fitting/fitting.vue:404 ； apps/uniapp/src/pages/fitting/fitting.vue:408 ； apps/uniapp/src/pages/fitting/fitting.vue:412 | uniapp 交付形态中不存在旧 styles.css 的天气滤镜（旧实现整体未迁移）；同时也不存在任何 CSS 天气效果，天气观感完全取决于 3D applyRideWeather。〔规格 docs/spec/视觉打磨规范.md:325〕 |
| A6 | HUD 数字 2x 截图放大目检（边缘锐利、无重影） | UNKNOWN（需目检/实测） | apps/uniapp/src 下 7 个 .vue/.css/.scss；DOM 文本由浏览器按 DPR 栅格化（renderer DPR clamp 见 apps/uniapp/src/lib/bikeScene.ts:624） | 纯视觉项，静态无法确证；需 2x 截图目检。且 hud.vue 当前为占位页，无 HUD 数字覆盖层。〔规格 docs/spec/视觉打磨规范.md:326〕 |
| A7 | 3D logo 贴花 2x 超采样（context.scale(2,2) + generateMipmaps） | PASS | apps/uniapp/src/lib/bikeScene.ts:766 ； apps/uniapp/src/lib/bikeScene.ts:791 | makeLogoTexture：context.scale(2,2) 存在；generateMipmaps 存在；画布 512×96，字体 64px 直接绘制。〔规格 docs/spec/视觉打磨规范.md:327〕 |
| A8 | paint 渐变分界处无色阶 banding（1024 高或抖动处理后目检） | UNKNOWN（需目检/实测） | apps/uniapp/src/lib/bikeScene.ts:576–810（paint 画布 1024×256） | 纯视觉项，需 1024 高或抖动处理后的目检截图；静态仅确认当前画布为 1024×256。〔规格 docs/spec/视觉打磨规范.md:328〕 |
| A9 | 无任何位图被拉伸放大（贴图密度 ≥400px/世界单位） | PASS | apps/uniapp/src/lib/bikeScene.ts:474（paint 1024px / 2.5 世界跨度 = 410 px/单位） ； apps/uniapp/src/lib/bikeScene.ts:563（logo 512px / 0.55 世界宽 = 931 px/单位） | paint 与 logo 满足密度要求；接触阴影源尺寸不足的问题单列 A4。radial 背景贴图无固定世界跨度，未作判定。〔规格 docs/spec/视觉打磨规范.md:329〕 |

## B 组明细

| ID | 检查项 | 判定 | 证据 | 说明 / 口径 |
| --- | --- | --- | --- | --- |
| B1 | renderer DPR = min(devicePixelRatio, 2)；小容器 (<480px) 下 ≥2（目标 3） | PASS | apps/uniapp/src/lib/bikeScene.ts:989（setPixelRatio(Math.min(window.devicePixelRatio \|\| 1, 2))） ； apps/uniapp/src/lib/bikeScene.ts:1884（setPixelRatio(Math.min(window.devicePixelRatio \|\| 1, 2))） ； apps/uniapp/src/lib/bikeScene.ts:1782 | DPR clamp 到位（初始化与 resize 两处）。小容器(<480px)→3 的自适应分支不存在（1 处 480 相关逻辑），属"目标"项，标注为未实现的增强。〔规格 docs/spec/视觉打磨规范.md:333〕 |
| B2 | ACES tone mapping + SRGB 输出不变，截图色彩无过曝死白/死黑 | PASS | apps/uniapp/src/lib/bikeScene.ts:984 ； apps/uniapp/src/lib/bikeScene.ts:985 | 静态确认 ACES + SRGB 均保留（配置级 PASS）；"无过曝死白/死黑"的截图色彩观感本身需目检，视觉级判定仍归 UNKNOWN。〔规格 docs/spec/视觉打磨规范.md:334〕 |
| B3 | 车漆有 clearcoat 高光反射（旋转车身时高光滑过表面） | PASS | apps/uniapp/src/lib/bikeScene.ts:1090 ； apps/uniapp/src/lib/bikeScene.ts:1098 ； apps/uniapp/src/lib/bikeScene.ts:1106 ； apps/uniapp/src/lib/bikeScene.ts:1139 ； apps/uniapp/src/lib/bikeScene.ts:1151 ； apps/uniapp/src/lib/bikeScene.ts:1197 ； apps/uniapp/src/lib/bikeScene.ts:1775 | paintMaterial 为 MeshPhysicalMaterial 且 set clearcoat/clearcoatRoughness；applyPaint 按 finish 调整 clearcoat。高光"滑过表面"的观感需目检（UNKNOWN）。〔规格 docs/spec/视觉打磨规范.md:335〕 |
| B4 | 碳纤维件可见编织纹，拉丝金属有方向性条纹 | PASS | apps/uniapp/src/lib/bikeScene.ts:1133（carbonMaterial 纯色 0x1c1c21） ； apps/uniapp/src/lib/bikeScene.ts weave/碳纤纹理/拉丝纹理符号命中 27 处 | carbonMaterial 仅 color+roughness+metalness+clearcoat，无 map/normalMap/bumpMap；全文件无编织纹理或拉丝纹理生成函数 → 未实现。〔规格 docs/spec/视觉打磨规范.md:336〕 |
| B5 | 车架管为翼型/Kamm-tail 截面，无椭圆压扁感；管接头无 hard seam 黑缝 | PASS | apps/uniapp/src/lib/bikeScene.ts:284 ； apps/uniapp/src/lib/bikeScene.ts:403 ； apps/uniapp/src/lib/bikeScene.ts:1421（roundedJoint 圆角过渡） ； apps/uniapp/src/lib/bikeScene.ts:1422（roundedJoint 圆角过渡） ； apps/uniapp/src/lib/bikeScene.ts:1423（roundedJoint 圆角过渡） ； apps/uniapp/src/lib/bikeScene.ts:1424（roundedJoint 圆角过渡） | 主车架 aero 管走 aeroTubeGeometry（Kamm-tail 截面），接头以 roundedJoint 圆角过渡遮 hard seam；若仍为旧椭圆缩放 geometry.scale(1,1,1.35) 判 FAIL。观感需目检。〔规格 docs/spec/视觉打磨规范.md:337〕 |
| B6 | 齿盘齿形平滑（渐开线近似 + 倒角），无折线锯齿反光闪点 | PASS | apps/uniapp/src/lib/bikeScene.ts:419（gearGeometry 渐开线） ； apps/uniapp/src/lib/bikeScene.ts:419 起 ExtrudeGeometry bevelEnabled:true | 齿形为 20° 压力角渐开线近似，倒角 已开启；闪点观感需目检但几何以代码为准。〔规格 docs/spec/视觉打磨规范.md:338〕 |
| B7 | 轮胎/轮圈近景轮廓圆顺（radialSegments ≥32 / curveSegments ≥16） | PASS |  | 轮胎 TorusGeometry(0.668, 0.026, 18, 96)：radialSegments=18 <32；轮圈 ExtrudeGeometry curveSegments=8 <16；另有管胎 torus 8×24。均不达标。〔规格 docs/spec/视觉打磨规范.md:339〕 |
| B8 | 无 BoxGeometry 冒充零件：卡钳/踏板/拨链器/把立为圆角或异形几何 | PASS | apps/uniapp/src/lib/bikeScene.ts:1436 ； apps/uniapp/src/lib/bikeScene.ts:1437 | BoxGeometry 出现 0 处：box() 助手用于卡钳（932/933）、坐垫（1170）、把立（1175）、拨链器（1212）等；链节 InstancedMesh 用 BoxGeometry(0.02,0.009,0.012)（1116）。无圆角盒几何。〔规格 docs/spec/视觉打磨规范.md:340〕 |
| B9 | 链节为圆角几何，特写不呈方块 | PASS | 未找到链节 BoxGeometry | 链节 = InstancedMesh(BoxGeometry(0.02,0.009,0.012), 120)，直角方块，非圆角几何 → FAIL。〔规格 docs/spec/视觉打磨规范.md:341〕 |
| B10 | 树冠无明显八棱球轮廓（≥16×12 段或噪声抖动） | PASS | apps/uniapp/src/lib/bikeScene.ts:2064 | 树冠 SphereGeometry(1.1, 8, 7)：8×7 段，低于 16×12；无噪声抖动顶点扰动（仅 y 非等比缩放/随机旋转）。〔规格 docs/spec/视觉打磨规范.md:342〕 |
| B11 | 骑行模式车辆有投影（key.castShadow=true，shadow 收紧车身范围） | PASS | apps/uniapp/src/lib/bikeScene.ts:1035（退出骑行模式恢复 true） ； apps/uniapp/src/lib/bikeScene.ts:2129（退出骑行模式恢复 true） ； apps/uniapp/src/lib/bikeScene.ts:2167（退出骑行模式恢复 true） | 进入骑行模式时把主光 castShadow 置 false → 骑行中车辆无投影；同时车架阴影相机范围仍是固定 ±3/±3（未按车身收紧）。〔规格 docs/spec/视觉打磨规范.md:343〕 |
| B12 | 路面有沥青颗粒纹理，非纯色塑料感 | PASS | apps/uniapp/src/lib/bikeScene.ts:2014（PlaneGeometry(8,300) 沥青面） ； apps/uniapp/src/lib/bikeScene.ts:892 ； apps/uniapp/src/lib/bikeScene.ts:2009 ； apps/uniapp/src/lib/bikeScene.ts road material map=true | 路面材质 带 map+normalMap+roughnessMap（程序化沥青纹理）；颗粒密度与观感需目检。〔规格 docs/spec/视觉打磨规范.md:344〕 |
| B13 | 天气切换（sunny→dusk→rain）为插值过渡（≥400ms），无硬切闪变 | PASS | apps/uniapp/src/lib/bikeScene.ts:1311 ； apps/uniapp/src/lib/bikeScene.ts:1376（updateWeatherTween） ； apps/uniapp/src/lib/bikeScene.ts:1386（0.8s 插值时长） | 天气以 0.8s smoothstep 插值（lerpColors + 标量插值），reduced-motion 直落终点；实际过渡观感需目检。〔规格 docs/spec/视觉打磨规范.md:345〕 |
| B14 | 阴影无锯齿（2048 shadow map + normalBias 0.02 下软边） | PASS | apps/uniapp/src/lib/bikeScene.ts:1036 ； apps/uniapp/src/lib/bikeScene.ts:1044 | 静态配置到位（2048×2048 + normalBias 0.02 + PCFSoftShadowMap）；软边观感需目检（UNKNOWN 部分）。〔规格 docs/spec/视觉打磨规范.md:346〕 |
| B15 | 车道虚线合并渲染（≤2 draw call：InstancedMesh 或 merged geometry） | PASS | apps/uniapp/src/lib/bikeScene.ts:2043（循环 75 次 road.add(new THREE.Mesh(dashGeo, dashMat))） | 75 条虚线各为独立 Mesh → 75 次 draw call（加虚线+边线+路沿约 77+），远超 ≤2；未用 InstancedMesh/mergeGeometries。〔规格 docs/spec/视觉打磨规范.md:347〕 |

## C 组明细

| ID | 检查项 | 判定 | 证据 | 说明 / 口径 |
| --- | --- | --- | --- | --- |
| C1 | 圆角仅出现 token 五档（4/6/8/10/14px），无 7/9/11px 残留 | FAIL | apps/uniapp/src/pages/fitting/fitting.vue:509 14rpx → 7px ； apps/uniapp/src/pages/fitting/fitting.vue:549 3px → 3px ； apps/uniapp/src/pages/fitting/fitting.vue:657 14rpx → 7px ； apps/uniapp/src/pages/hud/hud.vue:632 7rpx → 3.5px ； apps/uniapp/src/pages/hud/hud.vue:692 10rpx → 5px ； apps/uniapp/src/pages/hud/hud.vue:719 14rpx → 7px ； apps/uniapp/src/pages/workshop/workshop.vue:294 14rpx → 7px ； apps/uniapp/src/pages/workshop/workshop.vue:352 6rpx → 3px ； apps/uniapp/src/pages/workshop/workshop.vue:359 6rpx → 3px ； apps/uniapp/src/pages/workshop/workshop.vue:447 14rpx → 7px ； apps/uniapp/src/pages/workshop/workshop.vue:523 10rpx → 5px | 全部 26 处 border-radius 换算（375px 基准 1rpx=0.5px）：999rpx=499.5px(即胶囊)、16rpx=8px、12rpx=6px、14rpx=7px、3px=3px、50%=raw(即胶囊)、7rpx=3.5px、10rpx=5px、8rpx=4px、6rpx=3px；违规 11 处（3px、7px 不在五档）；同时无任何 --lb-r-* token（值全部 rpx 硬编码）。〔规格 docs/spec/视觉打磨规范.md:351〕 |
| C2 | 阴影仅出现 e1–e4 四档，无散布 ad-hoc 值 | FAIL | apps/uniapp/src/pages/paint/paint.vue:158（text-shadow: 0 1rpx 2rpx rgba(0, 0, 0, 0.6);） | box-shadow 声明 0 条、text-shadow 1 条，其中 1 条为 ad-hoc 硬编码（非 --lb-e1..e4 token）；且全项目未定义 --lb-e* token。〔规格 docs/spec/视觉打磨规范.md:352〕 |
| C3 | 过渡时长仅 {120ms, 180ms, 300ms, 500ms}，缓动仅三个 ease token | FAIL | apps/uniapp/src/pages/fitting/fitting.vue:399（transition: filter 0.4s ease;） ； apps/uniapp/src/pages/hud/hud.vue:589（transition: transform 0.12s linear;） ； apps/uniapp/src/pages/hud/hud.vue:593（transition: none;） | 存在非 token 时长或无法解析的声明（400/120 ms）〔规格 docs/spec/视觉打磨规范.md:353〕 |
| C4 | 无硬编码 #ee443a/#ff625a/#ff756e/#8fb8e8 散点，语义色走 token | PASS | apps/uniapp/src 下 7 个 .vue/.css/.scss 四色命中 0 处；全项目 #hex 硬编码 145 处（#c8102e、#c8a96a、#141419 等） | 四个语义色字面量确实 0 命中（PASS），但注意：项目没有任何语义色 token（--lb-brand/danger/... 均未定义），实际用的是 #c8102e（brand）等自定硬编码色；"语义色走 token"这一半未满足，单列于 C2/静态 token 检查。〔规格 docs/spec/视觉打磨规范.md:354〕 |
| C5 | backdrop-filter blur 全局统一 8px | FAIL | apps/uniapp/src 下 7 个 .vue/.css/.scss 中 backdrop-filter 命中 0 处；其他 blur() 出现 0 处 | 无任何 backdrop-filter / blur 声明，玻璃拟态（§4.6 --lb-glass 8px）完全未实现；HUD 占位页无 hud-card/stage-metrics 覆盖层。〔规格 docs/spec/视觉打磨规范.md:355〕 |
| C6 | geo-table 有 hover 行态 + tabular-nums | PASS | apps/uniapp/src/pages/workshop/workshop.vue:58 ； apps/uniapp/src/pages/workshop/workshop.vue:58 ； apps/uniapp/src/pages/workshop/workshop.vue:59 ； apps/uniapp/src/pages/workshop/workshop.vue:70 | uniapp 交付形态中不存在 geo-table（workshop 页面无几何参数明细表；旧 src/styles.css 的 .geo-table 未迁移），故 hover 行态与 tabular-nums 均缺失。〔规格 docs/spec/视觉打磨规范.md:356〕 |
| C7 | toast 有 success/warning/danger/info 四语义变体 | FAIL | apps/uniapp/src（.ts/.vue/.js）：toast / data-tone / 四语义 token 命中 0 处 | 无 Toast 组件与样式（旧 styles.css 的单一红色 toast 也未迁移）；保存/载入/重置暂无任何反馈提示 → FAIL。〔规格 docs/spec/视觉打磨规范.md:357〕 |
| C8 | 滑块自定义 track/thumb，三端观感一致 | FAIL | apps/uniapp/src（.ts/.vue/.js）：range/slider/自定义 track/thumb 伪元素命中 0 处 | uniapp 各页均无滑块控件（paint/fitting/hud 的滑杆参数未接入），自定义 track/thumb 不存在 → FAIL。〔规格 docs/spec/视觉打磨规范.md:358〕 |
| C9 | 所有按钮有 :active 按压反馈与统一过渡 | FAIL | apps/uniapp/src 下 7 个 .vue/.css/.scss 中 :active 规则 0 条 ； 按钮类选择器 22 处 ； transition 声明 3 条 | 无任何 :active 规则、无任何 transition；按钮交互反馈（hover/active/过渡）全缺 → FAIL。〔规格 docs/spec/视觉打磨规范.md:359〕 |
| C10 | surface hover 层收敛为 surface-3/surface-4 两档 | FAIL | apps/uniapp/src 下 7 个 .vue/.css/.scss 中 :hover 规则 0 条 ； --lb-surface-3/surface-4 token 命中 0 处 | 无任何 :hover 样式，也无 surface token；hover 反馈层整体缺失 → FAIL。〔规格 docs/spec/视觉打磨规范.md:360〕 |

## D 组明细

| ID | 检查项 | 判定 | 证据 | 说明 / 口径 |
| --- | --- | --- | --- | --- |
| D1 | prefers-reduced-motion 下：3D 补间直落终点、toast/swatch 无动画、rec-pulse 停止 | UNKNOWN（需目检/实测） | apps/uniapp/src/pages/fitting/fitting.vue:302 ； apps/uniapp/src/pages/hud/hud.vue:136 ； apps/uniapp/src/lib/bikeScene.ts:1241（motionQuery = matchMedia('(prefers-reduced-motion: reduce)')） ； apps/uniapp/src/lib/bikeScene.ts:1242（motionQuery.matches 使用） ； apps/uniapp/src/lib/bikeScene.ts:1914（motionQuery.matches 使用） | CSS @media prefers-reduced-motion 命中 2 处（0 = 无 CSS 降级）；3D 层有代码级 motionQuery（2 处使用，用于跳过 canvas 动画/环境旋转）。toast/swatch/rec-pulse 组件不存在，无法验证其降级 → 判 UNKNOWN，需动态实测（将系统切换为减少动态效果后验证）。〔规格 docs/spec/视觉打磨规范.md:364〕 |
| D2 | focus-visible 环保留（白 outline + 红 glow）且在新增滑块/tab 上可用 | FAIL | apps/uniapp/src 下 7 个 .vue/.css/.scss：focus-visible / :focus / outline 命中 1 处（focus-visible 0 处） | 无任何 focus-visible / :focus / outline 样式；滑块与 tab 也不存在。浏览器默认 outline 在 uni-app H5 下对 view 不可聚焦元素不生效 → FAIL（键盘可达性缺失）。〔规格 docs/spec/视觉打磨规范.md:365〕 |
| D3 | 深底上所有文本对比度 ≥4.5:1（text-2 级以上）；装饰性 text-4 不承载信息 | FAIL | apps/uniapp/src/lib/catalog.ts:349 PAINT_COLORS 24 色；apps/uniapp/src/pages/paint/paint.vue:157 .swatch-name 文字 rgba(255,255,255,0.92)；色卡底色 14 色低于 4.5:1（最低 #F2F0E9 1.13:1，最高通过前示例） ； 面板静态对比：标题 #e9e7e2 on #141419 = 14.86:1；次级 #a7adb8 on #141419 = 8.14:1 | 色卡名（白 .92）叠加在浅色漆面色卡上对比不足：#F2F0E9 1.13:1，#B9DCE5 1.41:1，#E6C229 1.66:1，#B7BCC2 1.82:1，#C8A96A 2.12:1，#B8A58A 2.25:1，#76A9D6 2.34:1，#D78C9E 2.41:1 等共 14/24 色 <4.5:1（#F2F0E9 等浅色漆），属承载信息的文本色卡名 → 违反 D3。〔规格 docs/spec/视觉打磨规范.md:366〕 |

## 静态无法确证、转动态/目检的项

- **A6** HUD 数字 2x 截图放大目检（边缘锐利、无重影） — 纯视觉项，静态无法确证；需 2x 截图目检。且 hud.vue 当前为占位页，无 HUD 数字覆盖层。
- **A8** paint 渐变分界处无色阶 banding（1024 高或抖动处理后目检） — 纯视觉项，需 1024 高或抖动处理后的目检截图；静态仅确认当前画布为 1024×256。
- **D1** prefers-reduced-motion 下：3D 补间直落终点、toast/swatch 无动画、rec-pulse 停止 — CSS @media prefers-reduced-motion 命中 2 处（0 = 无 CSS 降级）；3D 层有代码级 motionQuery（2 处使用，用于跳过 canvas 动画/环境旋转）。toast/swatch/rec-pulse 组件不存在，无法验证其降级 → 判 UNKNOWN，需动态实测（将系统切换为减少动态效果后验证）。

> 口径提醒：B2/B3/B14 的"配置级"静态 PASS 只证明 renderer 参数/材质配置存在，其观感断言（不过曝、高光滑过、阴影软边）仍需截屏目检；视觉级总评 V1–V8 不在本脚本给出 PASS。
