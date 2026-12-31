# loganBike 验收门禁总览（gate-baseline）

> 生成时间：2027-01-01T02:37:58+08:00 ｜ 模式：full（含 tsc --noEmit） ｜ 目标：`apps/uniapp`（最终交付形态），根 `src/` 仅作旧版参考未纳入评分。
> 依据：docs/spec/ 五份规格（现实还原规格 §2–§7、视觉打磨规范 §五 A/B/C/D 与 §2 token、功能细化清单 §2/§3、视角与人物管理规格 §5、角色形象系统规格 P0/P1/P2）。
> 源码树指纹（apps/uniapp/src，18 个文件）：`81fb7ea8b7db2ea1` ｜ 运行期间稳定
> 口径：参数 dev%=|catalog−real|/real×100，≤2% 记 PASS；[待核] 不计分但单列；UNKNOWN 不算通过；feature presence 只是静态初筛，**presence ≠ 行为通过**。

## 0. 本次运行

| 项 | 命令 | 结果 | 耗时/备注 |
| --- | --- | --- | --- |
| tools/acceptance/realism-data.mjs | node tools/acceptance/realism-data.mjs | exit 0 | 160ms |
| tools/acceptance/static-gates.mjs | node tools/acceptance/static-gates.mjs | exit 0 | 299ms |
| tools/acceptance/feature-gates.mjs | node tools/acceptance/feature-gates.mjs | exit 0 | 427ms |
| 类型检查（只读） | cd apps/uniapp && npx tsc --noEmit | PASS（exit 0，无输出） | 4363ms |

- 未通过/失败的子脚本：无

## 1. 三项总目标的当前判定

| 目标 | 判定 | 未通过条目计数 | 依据摘要 |
| --- | --- | --- | --- |
| ① 98% 现实还原度（参数级断言 + 视觉级评分） | **FAIL** | 未通过 1 ／ UNKNOWN 3 | 参数级：可判分 48 项，PASS 47，FAIL 1（通过率 97.92%），[待核] 38 项不计分；未过项：ENVE SES 6.7 weight(kg) catalog 0.775 vs 规格真值 0.7285（dev 6.383%）。视觉级（权重 45%，V1–V8 solid/metallic/pearl/chameleon/crackle/道路/环境/天气）无法由静态脚本给分，必须目检/实测——本门禁记为 UNKNOWN，UNKNOWN 不算通过；静态 A 组红线 FAIL 5 项（aRedlineClean=false），A 组不干净按规格即拒收。故 98% 判定：FAIL（参数级未全过和/或视觉前置红线未清）。 |
| ② 所有功能开发完成 | **FAIL** | 未通过 39 | 静态符号 presence 初筛（apps/uniapp/src）：F-NEW-001..012 present 2/12（missing 7，partial 3）——P0 项：F-NEW-001=missing，F-NEW-002=missing；角色形象 P0 9 条：P0-1=missing，P0-2=missing，P0-3=missing，P0-4=missing，P0-5=missing，P0-6=missing，P0-7=missing，P0-8=partial，P0-9=present；视角与人物管理 AC 23 条 present 2，第一人称（AC-1.1..1.5）、riderGroup/IK（AC-R.1..6）全部 missing/partial；注意：presence 只是初筛，present ≠ 行为通过，全部条目仍需 e2e 动态断言与人工目检。 |
| ③ 所有页面元素细节 100% 完善 | **FAIL** | 未通过 42 ／ UNKNOWN 3 | 视觉静态门禁 37 项：PASS 8 / FAIL 26 / UNKNOWN 3（通过率 21.6%）；A 组红线 FAIL 5、B 组 3D 打磨 FAIL 11、C 组组件规范 FAIL 8、D 组可访问性 FAIL 2；C 组：无 --lb-* token、圆角/阴影/时长 token 未落地、全来源 0 条 :hover/:active/transition/focus-visible/backdrop-filter；页面元素：workshop 缺少几何对比表/聚焦/查看模式/自动旋转/摄影/保存/指标悬浮/Toast；paint 缺少三页签/配色分区/色值/分拼/漆料/LOGO；fitting/hud 无任何交互元素（占位页）。另 3 项需目检/实测（HUD 2x 截图、paint 渐变 banding、CSS reduced-motion），不计通过。 |

### G1 参数级未通过明细（现实还原规格 §2.2 / §2.3 / §3 / §4）

| 组 | ID | 参数 | catalog | 规格真值 | dev% | 硬修正 | 代码证据 | 规格行 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| wheels | enve-ses-6-7 | weight(kg) | 0.775 | 0.7285 | 6.383% | 是 | apps/uniapp/src/lib/catalog.ts:228 | docs/spec/现实还原规格.md:120 |

参数级汇总（realism-data.json）：

| 组 | 总数 | 可判分 | PASS | FAIL | [待核] |
| --- | --- | --- | --- | --- | --- |
| geometry | 30 | 30 | 30 | 0 | 0 |
| frame-weight | 6 | 3 | 3 | 0 | 3 |
| wheels | 38 | 7 | 6 | 1 | 31 |
| groupset-teeth | 8 | 8 | 8 | 0 | 0 |
| groupset-weight | 4 | 0 | 0 | 0 | 4 |

> G1 视觉级（45% 权重）本门禁**无法给分**：静态 A 组红线只作前置拒收条件，V1–V8 需真实渲染截图评分（见 §4 需目检清单）。

### G3 视觉静态门禁分组（视觉打磨规范 §五）

| 组 | 检查数 | PASS | FAIL | UNKNOWN |
| --- | --- | --- | --- | --- |
| A 组 | 9 | 2 | 5 | 2 |
| B 组 | 15 | 4 | 11 | 0 |
| C 组 | 10 | 2 | 8 | 0 |
| D 组 | 3 | 0 | 2 | 1 |

| ID | 检查项 | 判定 | 证据摘要 |
| --- | --- | --- | --- |
| A2 | bikeScene.ts 内所有 CanvasTexture 的 anisotropy >= 8 | FAIL | apps/uniapp/src/lib/bikeScene.ts:482（anisotropy 4）；apps/uniapp/src/lib/bikeScene.ts:575（anisotropy 4）；apps/uniapp/src/lib/bikeScene.ts:478 CanvasTexture；apps/uniapp/src/lib/bikeScene.ts:573 CanvasTexture；apps/uniapp/src/lib/bikeScene.ts:590 CanvasTexture；apps/uniapp/src/lib/bikeScene.ts:607 CanvasTe |
| A3 | paintMaterial 不再使用颜色图作 bumpMap（有独立 bump/roughness 源） | FAIL | apps/uniapp/src/lib/bikeScene.ts:721（bumpMap: paint.texture） |
| A4 | 接触阴影源贴图 ≥512×256 | FAIL | apps/uniapp/src/lib/bikeScene.ts:597（canvas 256×128） |
| A5 | styles 中无对 .bike-stage canvas 的 filter（hue-rotate/saturate 已移除） | FAIL | apps/uniapp/src/pages/fitting/fitting.vue:402；apps/uniapp/src/pages/fitting/fitting.vue:406；apps/uniapp/src/pages/fitting/fitting.vue:410 |
| A6 | HUD 数字 2x 截图放大目检（边缘锐利、无重影） | UNKNOWN | apps/uniapp/src 下 7 个 .vue/.css/.scss；DOM 文本由浏览器按 DPR 栅格化（renderer DPR clamp 见 apps/uniapp/src/lib/bikeScene.ts:624） |
| A7 | 3D logo 贴花 2x 超采样（context.scale(2,2) + generateMipmaps） | FAIL | apps/uniapp/src/lib/bikeScene.ts:561；apps/uniapp/src/lib/bikeScene.ts:563 |
| A8 | paint 渐变分界处无色阶 banding（1024 高或抖动处理后目检） | UNKNOWN | apps/uniapp/src/lib/bikeScene.ts:474–475（paint 画布 1024×256） |
| B4 | 碳纤维件可见编织纹，拉丝金属有方向性条纹 | FAIL | apps/uniapp/src/lib/bikeScene.ts:743（carbonMaterial 纯色 0x1c1c21）；apps/uniapp/src/lib/bikeScene.ts weave/碳纤纹理/拉丝纹理符号命中 0 处 |
| B5 | 车架管为翼型/Kamm-tail 截面，无椭圆压扁感；管接头无 hard seam 黑缝 | FAIL | apps/uniapp/src/lib/bikeScene.ts:280（CylinderGeometry 28 段，aero 时 scale(1,1,1.35)）；apps/uniapp/src/lib/bikeScene.ts:281；apps/uniapp/src/lib/bikeScene.ts:313（tubeBetween 圆管，默认 10 段） |
| B6 | 齿盘齿形平滑（渐开线近似 + 倒角），无折线锯齿反光闪点 | FAIL | apps/uniapp/src/lib/bikeScene.ts:365；apps/uniapp/src/lib/bikeScene.ts:372；apps/uniapp/src/lib/bikeScene.ts:376；apps/uniapp/src/lib/bikeScene.ts:388 |
| B7 | 轮胎/轮圈近景轮廓圆顺（radialSegments ≥32 / curveSegments ≥16） | FAIL | apps/uniapp/src/lib/bikeScene.ts:982（new THREE.TorusGeometry(0.668, 0.026, 18, 96)）；apps/uniapp/src/lib/bikeScene.ts:450（curveSegments: 8）；apps/uniapp/src/lib/bikeScene.ts:954 TorusGeometry；apps/uniapp/src/lib/bikeScene.ts:1188 TorusGeometry |
| B8 | 无 BoxGeometry 冒充零件：卡钳/踏板/拨链器/把立为圆角或异形几何 | FAIL | apps/uniapp/src/lib/bikeScene.ts:357（const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);）；apps/uniapp/src/lib/bikeScene.ts:1116（const linkGeometry = new THREE.BoxGeometry(0.02, 0.009, 0.012);）；apps/uniapp/src/lib/bikeScene.ts:1478（const dashGeo = new THREE.BoxGeometry(0.09, 0.004, |
| B9 | 链节为圆角几何，特写不呈方块 | FAIL | apps/uniapp/src/lib/bikeScene.ts:1116 |
| B10 | 树冠无明显八棱球轮廓（≥16×12 段或噪声抖动） | FAIL | apps/uniapp/src/lib/bikeScene.ts:1499 |
| B11 | 骑行模式车辆有投影（key.castShadow=true，shadow 收紧车身范围） | FAIL | apps/uniapp/src/lib/bikeScene.ts:1544（骑行模式 key.castShadow = false）；apps/uniapp/src/lib/bikeScene.ts:670（退出骑行模式恢复 true）；apps/uniapp/src/lib/bikeScene.ts:1577（退出骑行模式恢复 true） |
| B12 | 路面有沥青颗粒纹理，非纯色塑料感 | FAIL | apps/uniapp/src/lib/bikeScene.ts:1464（PlaneGeometry(8,300) 沥青面）；apps/uniapp/src/lib/bikeScene.ts:1465（MeshStandardMaterial color 0x4a4d50, roughness .95，无 map/normalMap） |
| B13 | 天气切换（sunny→dusk→rain）为插值过渡（≥400ms），无硬切闪变 | FAIL | apps/uniapp/src/lib/bikeScene.ts:863；apps/uniapp/src/lib/bikeScene.ts:882；apps/uniapp/src/lib/bikeScene.ts:1590（setRideWeather(weather: 'sunny' \\| 'dusk' \\| 'rain'): void { if (rideWeather === weather) return; rideWeather = ） |
| B15 | 车道虚线合并渲染（≤2 draw call：InstancedMesh 或 merged geometry） | FAIL | apps/uniapp/src/lib/bikeScene.ts:1478；apps/uniapp/src/lib/bikeScene.ts:1480（循环 75 次 road.add(new THREE.Mesh(dashGeo, dashMat))） |
| C1 | 圆角仅出现 token 五档（4/6/8/10/14px），无 7/9/11px 残留 | FAIL | apps/uniapp/src/pages/fitting/fitting.vue:507 14rpx → 7px；apps/uniapp/src/pages/fitting/fitting.vue:547 3px → 3px；apps/uniapp/src/pages/fitting/fitting.vue:655 14rpx → 7px；apps/uniapp/src/pages/hud/hud.vue:632 7rpx → 3.5px；apps/uniapp/src/pages/hud/hud.vue:692 10rpx → 5px；apps/uniapp/src/pages/hud/h |
| C2 | 阴影仅出现 e1–e4 四档，无散布 ad-hoc 值 | FAIL | apps/uniapp/src/pages/paint/paint.vue:158（text-shadow: 0 1rpx 2rpx rgba(0, 0, 0, 0.6);） |
| C3 | 过渡时长仅 {120ms, 180ms, 300ms, 500ms}，缓动仅三个 ease token | FAIL | apps/uniapp/src/pages/fitting/fitting.vue:397（transition: filter 0.4s ease;）；apps/uniapp/src/pages/hud/hud.vue:589（transition: transform 0.12s linear;）；apps/uniapp/src/pages/hud/hud.vue:593（transition: none;） |
| C5 | backdrop-filter blur 全局统一 8px | FAIL | apps/uniapp/src 下 7 个 .vue/.css/.scss 中 backdrop-filter 命中 0 处；其他 blur() 出现 0 处 |
| C7 | toast 有 success/warning/danger/info 四语义变体 | FAIL | apps/uniapp/src（.ts/.vue/.js）：toast / data-tone / 四语义 token 命中 0 处 |
| C8 | 滑块自定义 track/thumb，三端观感一致 | FAIL | apps/uniapp/src（.ts/.vue/.js）：range/slider/自定义 track/thumb 伪元素命中 0 处 |
| C9 | 所有按钮有 :active 按压反馈与统一过渡 | FAIL | apps/uniapp/src 下 7 个 .vue/.css/.scss 中 :active 规则 0 条；按钮类选择器 22 处；transition 声明 3 条 |
| C10 | surface hover 层收敛为 surface-3/surface-4 两档 | FAIL | apps/uniapp/src 下 7 个 .vue/.css/.scss 中 :hover 规则 0 条；--lb-surface-3/surface-4 token 命中 0 处 |
| D1 | prefers-reduced-motion 下：3D 补间直落终点、toast/swatch 无动画、rec-pulse 停止 | UNKNOWN | apps/uniapp/src/pages/fitting/fitting.vue:300；apps/uniapp/src/pages/hud/hud.vue:136；apps/uniapp/src/lib/bikeScene.ts:846（motionQuery = matchMedia('(prefers-reduced-motion: reduce)')）；apps/uniapp/src/lib/bikeScene.ts:847（motionQuery.matches 使用）；apps/uniapp/src/lib/bikeScene.ts:1371（motionQuery.matche |
| D2 | focus-visible 环保留（白 outline + 红 glow）且在新增滑块/tab 上可用 | FAIL | apps/uniapp/src 下 7 个 .vue/.css/.scss：focus-visible / :focus / outline 命中 1 处（focus-visible 0 处） |
| D3 | 深底上所有文本对比度 ≥4.5:1（text-2 级以上）；装饰性 text-4 不承载信息 | FAIL | apps/uniapp/src/lib/catalog.ts:349 PAINT_COLORS 24 色；apps/uniapp/src/pages/paint/paint.vue:157 .swatch-name 文字 rgba(255,255,255,0.92)；色卡底色 14 色低于 4.5:1（最低 #F2F0E9 1.13:1，最高通过前示例）；面板静态对比：标题 #e9e7e2 on #141419 = 14.86:1；次级 #a7adb8 on #141419 = 8.14:1 |

### G2 功能 presence 初筛（apps/uniapp/src，详见 feature-gates.md）

| 类别 | 条数 | present | partial | missing |
| --- | --- | --- | --- | --- |
| F-APP 现状 | 4 | 3 | 0 | 1 |
| F-WORKSHOP 现状 | 10 | 5 | 4 | 1 |
| F-PAINT 现状 | 8 | 1 | 3 | 4 |
| F-FITTING 现状 | 6 | 5 | 1 | 0 |
| F-HUD 现状 | 6 | 3 | 3 | 0 |
| F-DATA 现状 | 3 | 2 | 1 | 0 |
| F-NEW 新功能 | 12 | 2 | 3 | 7 |
| 视角与人物管理 AC | 23 | 2 | 6 | 15 |
| 角色形象 P0 | 9 | 1 | 1 | 7 |
| **合计** | 81 | 24 | 22 | 35 |

- F-NEW-001..012：F-NEW-001=missing，F-NEW-002=missing，F-NEW-003=present，F-NEW-004=missing，F-NEW-005=missing，F-NEW-006=partial，F-NEW-007=missing，F-NEW-008=missing，F-NEW-009=partial，F-NEW-010=missing，F-NEW-011=partial，F-NEW-012=present
- 角色形象 P0：P0-1=missing，P0-2=missing，P0-3=missing，P0-4=missing，P0-5=missing，P0-6=missing，P0-7=missing，P0-8=partial，P0-9=present
- 视角/人物 AC 非 present：AC-3.2=missing，AC-3.3=partial，AC-3.4=missing，AC-1.1=missing，AC-1.2=partial，AC-1.3=missing，AC-1.4=missing，AC-1.5=missing，AC-S.1=partial，AC-S.2=missing，AC-S.3=missing，AC-S.4=partial，AC-S.6=partial，AC-V.1=partial，AC-V.2=missing，AC-R.1=missing，AC-R.2=missing，AC-R.3=missing，AC-R.4=missing，AC-R.5=missing，AC-R.6=missing
- **presence 只是初筛：静态存在 ≠ 行为通过，每一条仍需 e2e 动态断言与人工目检；本报告对 G2 的 FAIL 判定只基于 presence 缺失（P0 断点），不对任何 present 条目背书。**

## 2. 未通过条目总数与 Top 10 阻断项

全量阻断项 **84** 条（P0 37 ／ P1 39 ／ P2 8），按严重度排序后 Top 10 如下（完整列表见 gate-baseline.json → blockers）：

| # | 严重度 | 类别 | ID | 问题 | 证据/定位 | 修复建议 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | P0 | F-NEW 新功能 | F-NEW-001 | Fitting 贴合建议（presence=missing） | Fitting 计算模型/函数（FittingInput/FittingResult/calc）:0 命中；贴合输入/计算 UI:0 命中 |  |
| 2 | P0 | F-NEW 新功能 | F-NEW-002 | 组装兼容性检查（presence=missing） | CompatibilityIssue / 兼容性规则函数:0 命中；兼容性提示 UI:0 命中 |  |
| 3 | P0 | 参数级还原 | R:wheels:enve-ses-6-7:weight(kg) | ENVE SES 6.7 weight(kg)：catalog 0.775 vs 规格真值 0.7285（dev 6.383% > 2%） | apps/uniapp/src/lib/catalog.ts:228 ／ docs/spec/现实还原规格.md:120 | 规格判定：FAIL（按新款口径）→ 修正建议 weight=0.729；或锁旧代并补旧代对重 [待核] |
| 4 | P0 | 视觉/页面门禁 A 组 | S:A2 | bikeScene.ts 内所有 CanvasTexture 的 anisotropy >= 8 | apps/uniapp/src/lib/bikeScene.ts:482（anisotropy 4）；apps/uniapp/src/lib/bikeScene.ts:575（anisotropy 4）；apps/uniapp/src/lib/bikeScene.ts:478 CanvasTexture；apps/uniapp/src/lib/bikeScene.ts:573 CanvasTexture；apps/uniapp/src/lib/bikeScene.ts:590 CanvasTexture；apps/uniapp/src/lib/bikeScene.ts:607 CanvasTexture |  |
| 5 | P0 | 视觉/页面门禁 A 组 | S:A3 | paintMaterial 不再使用颜色图作 bumpMap（有独立 bump/roughness 源） | apps/uniapp/src/lib/bikeScene.ts:721（bumpMap: paint.texture） |  |
| 6 | P0 | 视觉/页面门禁 A 组 | S:A4 | 接触阴影源贴图 ≥512×256 | apps/uniapp/src/lib/bikeScene.ts:597（canvas 256×128） |  |
| 7 | P0 | 视觉/页面门禁 A 组 | S:A5 | styles 中无对 .bike-stage canvas 的 filter（hue-rotate/saturate 已移除） | apps/uniapp/src/pages/fitting/fitting.vue:402；apps/uniapp/src/pages/fitting/fitting.vue:406；apps/uniapp/src/pages/fitting/fitting.vue:410 |  |
| 8 | P0 | 视觉/页面门禁 A 组 | S:A7 | 3D logo 贴花 2x 超采样（context.scale(2,2) + generateMipmaps） | apps/uniapp/src/lib/bikeScene.ts:561；apps/uniapp/src/lib/bikeScene.ts:563 |  |
| 9 | P0 | 视角/人物 AC | AC-3.2 | FOV 随速度 40°→52° 连续过渡（presence=missing） | FOV 动态过渡:0 命中 |  |
| 10 | P0 | 视角/人物 AC | AC-3.3 | 摇车时镜头侧向偏摆 ≤0.3m 且与车体同频（presence=partial） | 镜头侧向偏摆随摇车:0 命中；车体摆幅 swayAmp:apps/uniapp/src/lib/bikeScene.ts:1619 |  |

## 3. 规格自相矛盾 / 与代码不符（供交付总裁决）

### 3.1 规格自相矛盾 / 规格歧义（需裁决）

1. §3 文末汇总称"轮组硬修正建议 2 条"，但逐行判定得到 1 条硬修正：enve-ses-6-7 weight 0.775→0.7285（enve-ses-6-7 标 "FAIL（按新款口径）…或锁旧代…[待核]"）
2. §3 文末称"[待核] 项 12 项"，但逐行解析得到 weight 待核 13 项（depth 另有 18 项规格未给真值）
3. §7.1 P3 声称"轮组重量/框高（19 款 × 2）"可判分，但 §3 表中仅 1 款（roval-rapide-clx-ii）给出明确框高真值，其余 18 款框高在规格中无真值，实际只能判 1 项 depth + 6 项 weight
4. §7.1 P2 声称车架重量 6 项"6 项 dev ≤2%"，但 §2.3 中 VENGE/ROUBAIX/ALLEZ SPRINT 为 [待核]（§8 规定不计分），实际可判 3 项；规格 §7.1 断言与 §8 数据缺口规则冲突
5. 角色形象系统规格（未实现、全为规划）与功能细化清单 §3 F-NEW-005（角色系统：冲刺手/爬坡手权重评分）不是同一系统：前者为 3D 形象捏人，后者为角色契合度评分；验收时需分别计分，不能互相抵扣
6. 现状规格（功能细化清单 §2）要求 4 视图（AppView 4 值）与 tabBar 4 页签，但交付形态 apps/uniapp/src/pages.json 注册 5 个页（新增 pages/role/role），role 页在规格中无对应页面定义 → 页面数与视图模型不一致，需交付总裁决。
7. 规格 A 组红线 vs 3D 打磨项：B3（clearcoat）与 B14（2048 shadow map）静态 PASS 仅代表代码参数达标，画面观感仍需目检。

### 3.2 规格表 catalog 列与当前代码不一致（规格表记录的是修正前旧值；代码已被并行修正，规格表未同步）

1. §2.2 SL8 wheelbase：规格表 catalog 列=1010，代码=991
2. §2.2 VENGE reach：规格表 catalog 列=408，代码=395
3. §2.2 VENGE seatAngle：规格表 catalog 列=76，代码=73.25
4. §2.2 SL7 stack：规格表 catalog 列=575，代码=555
5. §3 bora-ultra-wto-60 weight：规格 catalog 列=0.698 kg，代码=0.765 kg
6. §3 fulcrum-speed-40-db weight：规格 catalog 列=0.71 kg，代码=0.735 kg

> 说明：§2.2 / §3 规格表的"catalog 列"是写规格时旧代码的快照；当前 apps/uniapp/src/lib/catalog.ts 已被并行修正到与"真实值"一致，因此出现"规格表 catalog 列 ≠ 当前代码"。判定以"真实值"为准，规格表 catalog 列建议同步刷新。

## 4. 需目检 / 实测 / 动态 e2e 清单（本门禁无法自动判定）

- 【静态 UNKNOWN】A6 HUD 数字 2x 截图放大目检（边缘锐利、无重影） —— apps/uniapp/src 下 7 个 .vue/.css/.scss；DOM 文本由浏览器按 DPR 栅格化（renderer DPR clamp 见 apps/uniapp/src/lib/bikeScene.ts:624）
- 【静态 UNKNOWN】A8 paint 渐变分界处无色阶 banding（1024 高或抖动处理后目检） —— apps/uniapp/src/lib/bikeScene.ts:474–475（paint 画布 1024×256）
- 【静态 UNKNOWN】D1 prefers-reduced-motion 下：3D 补间直落终点、toast/swatch 无动画、rec-pulse 停止 —— apps/uniapp/src/pages/fitting/fitting.vue:300；apps/uniapp/src/pages/hud/hud.vue:136；apps/uniapp/src/lib/bikeScene.ts:846（motionQuery = matchMedia('(prefers-reduced-motion: reduce)')）；apps/uniapp/src/lib/bikeScene.ts:847（motionQuery.matches 使用）；apps/uniapp/src/
- 【静态 PASS 但含目检/实测要求】A1 全局 CSS 无 font-size <10px（rpx 换算：375px 视口 1rpx=0.5px） —— 注：按 375px 基准换算，20rpx=10px 恰达红线；更窄屏（<375px）会缩到 <10px，需实测。全部 unit 为 rpx：rpx/px。
- 【静态 PASS 但含目检/实测要求】B2 ACES tone mapping + SRGB 输出不变，截图色彩无过曝死白/死黑 —— 注：静态确认 ACES + SRGB 均保留（配置级 PASS）；"无过曝死白/死黑"的截图色彩观感本身需目检，视觉级判定仍归 UNKNOWN。
- 【静态 PASS 但含目检/实测要求】B3 车漆有 clearcoat 高光反射（旋转车身时高光滑过表面） —— 注：paintMaterial 为 MeshPhysicalMaterial 且 set clearcoat/clearcoatRoughness；applyPaint 按 finish 调整 clearcoat。高光"滑过表面"的观感需目检（UNKNOWN）。
- 【静态 PASS 但含目检/实测要求】B14 阴影无锯齿（2048 shadow map + normalBias 0.02 下软边） —— 注：静态配置到位（2048×2048 + normalBias 0.02 + PCFSoftShadowMap）；软边观感需目检（UNKNOWN 部分）。
- 【视觉级 V1–V8】solid / metallic / pearl / chameleon / crackle / 道路 / 环境 / 天气 视觉评分（权重 45%）无法静态取证，需浏览器实渲染截图评分（视觉打磨规范 §五 A/B + 现实还原规格 §7）。
- 【动态 e2e】F-NEW-001/002 行为、F-WORKSHOP-006..010 场景交互、F-DATA-001..003 车库/分享、F-PAINT 分区/分拼着色结果、F-HUD 遥测/录制——需真实浏览器 e2e 与人工目检；仓库内仅有根 tests/{catalog,share}.test.ts、e2e.cjs（针对旧 src）与 apps/uniapp/scripts/smoke.cjs（5 页签冒烟，需要 dev server），无覆盖新功能的测试。
- 【视角 AC 动态项】AC-3.1 急刹 1.5s 稳定无过冲、AC-3.3 镜头侧摆 ≤0.3m、AC-S.1 0.8s±0.05s smoothstep、AC-S.3 遥测连续、AC-S.5 PNG/WebM 实际内容、AC-V.1 拖拽打断 tween —— 均需动态录制/采样实测。
- 【运行时性能与目检】CanvasTexture 锐度/HUD 数字 2x 截图、paint 渐变 1024 高 banding、prefers-reduced-motion 下 3D 补间（CSS 侧 0 条媒体查询）、DPR clamp 仅 min(dpr,2) 无 <480px→3 分支、本机 DPR 与 setPixelRatio 实际生效值需实测。

## 5. 复现

```bash
node tools/acceptance/run-all.mjs                 # 全量（含 tsc --noEmit）→ gate-latest.md/.json
node tools/acceptance/run-all.mjs --script-only   # 仅脚本（跳过 tsc）
node tools/acceptance/run-all.mjs --out gate-baseline
```

子报告：`docs/acceptance/realism-data.md`（逐项真值表）、`docs/acceptance/static-gates.md`（逐条 PASS/FAIL/UNKNOWN + 证据）、`docs/acceptance/feature-gates.md`（presence 矩阵）。说明与口径见 `tools/acceptance/README.md`。