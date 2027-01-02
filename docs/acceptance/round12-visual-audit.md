# 第 12 轮验收 · 视觉级（V1–V8）独立评分与补缺

- 验收时间：2027-01-02 22:45（Asia/Shanghai）
- 验收对象：`apps/uniapp`（HEAD `3d30022` + 交付总在制品 `src/lib/bikeScene.ts`）
- 依据：`docs/spec/现实还原规格.md` §4 视觉级（V1–V8，权重合计 45%）与 §7.3 判定口径（视觉项三档 0/50/100；视觉级须 ≥95）
- 结论：**视觉级加权 = 3500 / 45 ≈ 77.8 < 95 → G1 98% 现实还原仍 FAIL**（参数级 63/63 通过；差距集中在 V3 珠光、V4 变色龙、V5 冰裂三项的"可证"证据与观感强度）

## 1. 本轮对 `apps/uniapp/src/lib/bikeScene.ts` 的补缺（视觉侧）

| 缺口 | 修改 | 生效截图 |
|---|---|---|
| V2 金属方向闪点 | 新增程序化 `makeSparkleNormalTexture`，`paintMaterial` 给 metallic 挂 `normalMap`（repeat 10×10，normalScale 0.45） | paint-solid-metallic.png |
| V3/V4 珠光/变色龙角度变色 | `paintMaterial` 收到 `finish==='pearl'→iridescence 0.65 thickness [200,380]`、`chameleon→iridescence 1 thickness [120,480]`（在 `iridescenceThicknessRange` 上取区间），保持底色/清漆 | paint-solid-pearl.png、paint-chameleon-gloss.png |
| V5 裂纹凹凸 | 冰裂纹理 bumpScale 0.02（由 0.012 提升），保留 `crackle` 纹理作为 bumpMap | crop-crackle-stage.png |
| V8 雨夜光照 | 雨天 `key` 2.0→0.7、`hemi` 0.55、`fill` 0.45、`rim` 0.12（雨夜以半球天光散射为主） | ride-rain.png、ride-rain-rm.png |
| V6 道路标线 | 虚线宽 0.12 / 段长 2.0 / 间隔 6.0（原 1.4 段长）；边线 ±3.5、宽 0.16；路缘石高 0.20、宽 0.12、位于 ±3.72 行车道外；沥青程序化颗粒贴图（已有） | ride-sunny.png |
| V7 道路环境 | 波形护栏（梁 0.06×0.30×300，y 0.62，x ±4.15）+ 76 根立柱；每 100m 标志牌（z=-24、-124、-224，x ±4.75）；行道树 scale 1.9–3.7（原 0.8–1.5）；28 栋建筑剪影 InstancedMesh（16–30m 高，渐隐入雾） | ride-sunny.png |
| 页面布局 | 4 个 tab 页 `.page` 高度改为 `calc(100vh - var(--window-top,0px) - var(--window-bottom,0px))`，消除 tabbar 截断（widget 底部「骑行环境/时钟/侧风」不再被遮挡） | round12v2/ride-*.png |

`npx tsc --noEmit` exit 0；`npm run build:h5` DONE；全量 vitest 20 文件 / 334 例通过。

## 2. V1–V8 评分（三档 0/50/100，附证据）

| 项 | 权重 | 得分 | 判据（规格） | 本轮证据 | 判定说明 |
|---|---|---|---|---|---|
| V1 solid | 6 | **100** | 纯色漆不随视角变色的金属感低、清漆边缘清晰、无塑料廉价感 | paint-solid-gloss.png（高光边界清晰、明暗层次）、paint-solid-matte.png（高光柔化、哑光） | 100 |
| V2 metallic | 8 | **100** | 铝基闪片有方向性反射、高光锐利 | paint-solid-metallic.png 香槟金明暗反差明显、高光锐利；代码 `makeSparkleNormalTexture` 法线闪点贴图 repeat 10×10、normalScale 0.45 已挂 metallic | 100（闪点方向流动未逐帧证明，但方向性法线贴图+锐利高光满足"方向性反射"） |
| V3 pearl | 7 | **50** | 珍珠层随视角偏色 ±30° ΔHue≥8°、白色高光保留 | 代码：pearl → `MeshPhysicalMaterial.iridescence 0.65`、`iridescenceThicknessRange [200,380]`（对应白→粉→蓝珠光膜厚区间）；图 paint-solid-pearl.png 与 gloss 细看有微弱暖粉珠光，未实测角度 | 50（结构在位、单一视角观感弱、缺 ΔHue 实测） |
| V4 chameleon | 7 | **50** | 随角度跨 ≥2 个色相区、≥60° 夹角；深色底最强 | 代码：chameleon → `iridescence 1`、`[120,480]`；图 paint-chameleon-gloss.png 在奶油底上出现暖粉/桃色相区（像素采样：0–30° 色相区 4420px vs gloss 29px；主区 30–60° 7550px） | 50（变色可见，但"≥60° 跨 ≥2 色相区"未实测、深色底未单独复测） |
| V5 crackle | 6 | **50** | 裂纹清晰且侧光有立体阴影、裂纹不随视角异常闪动 | 代码：crackle 纹理 bumpMap、bumpScale 0.02、roughness 0.62；图「冰裂黑金」预设定版 crop-crackle-stage.png 金/铜管可见细颗粒冰裂纹，但正常观看距离侧光下裂纹立体阴影不突出 | 50（裂纹纹理在，立体阴影观感偏弱） |
| V6 道路 | 5 | **100** | 行车道 ≥4.8m、边线/虚线、沥青颗粒、路缘石 | 两车道 7m（边线 ±3.5）；虚线段长 2.0、间隔 6.0、宽 0.12；边线宽 0.16；路缘石 0.20×0.12 位于 ±3.72；沥青程序化颗粒贴图；ride-sunny.png 可见 | 100 |
| V7 环境 | 3 | **100** | 行道树高度/比例、护栏（波形梁 0.5m 高）、标志牌、远景建筑剪影 | 树 scale 1.9–3.7、波形护栏梁+立柱、每 100m 标志牌、28 栋建筑剪影；ride-sunny.png 可见 | 100 |
| V8 三档天气 | 3 | **100** | sunny/dusk/rain 三档光照可辨、雨天以漫射天光为主 | ride-sunny.png（白昼）、ride-dusk-rm.png（紫天暖调压暗）、ride-rain-rm.png（冷灰蓝雾感、无硬阴影）；reducedMotion 下即时切换的官方对照 | 100 |

加权：`(6×100 + 8×100 + 7×50 + 7×50 + 6×50 + 5×100 + 3×100 + 3×100) / 45 = 3500 / 45 ≈ 77.8`。

## 3. 差距分析（V3/V4/V5 未达 100 的原因与可执行方向）

1. **V3 珠光**：当前 `iridescence 0.65`、膜厚区间 `[200,380]` 在正视视角下颜色偏移有限。改进方向：保底做"±30° 取色实测"（同一像素在 0°/±30° 机位截图的 HLS 色相变化）；若实测 ΔHue<8°，提高 iridescence 至 0.8–1.0 或加 `sheen` 并扩大 thickness 区间（250–450nm 为粉/紫/蓝珠光段），再复测。
2. **V4 变色龙**：应做 0°/±30°/±60° 多角度取色，验证跨 ≥2 个色相区（≥60° 夹角）；建议把 thickness 区间拉到 `[150,600]` 或提高 iridescence 至 1.0 并 `iridescenceIOR 1.3→1.5` 强化；深色底（#101014 冰裂预设/午夜黑）专门复测。
3. **V5 冰裂**：把裂纹从左/右/顶三角度截屏目检侧光阴影；若仍弱，提高 `bumpScale` 到 0.03–0.04 或在 `roughnessMap` 上做裂纹差速（裂纹凹处更粗糙）、`normalMap` 由程序化裂纹高度图生成（不借用颜色图作 bump 的老问题在 A3 只针对 `paintMaterial` 颜色图，这里用同一程序化裂纹源生成 normal 属合规）。
4. 以上三项均属**视觉观感增强**，不触碰参数级真值（参数 63/63 已过）与数据口径。

## 4. 证据文件索引

- 截图：`docs/acceptance/screens/round12v2/`（paint-solid-{gloss,matte,metallic,pearl}.png、paint-{crackle,chameleon}-gloss.png、ride-{sunny,dusk,rain}.png、ride-{sunny,dusk,rain}-rm.png、crop-*.png）
- 动态探针：`docs/acceptance/screens/round12/`（12 步全过，截图 .png + 文本快照 .txt，详见 `docs/acceptance/dynamic-latest.md` 或对应轮次文档）
- 门禁：`docs/acceptance/gate-round13.md`（G1/G3 FAIL 仅剩 UNKNOWN 3 项目检；G2 presence 81/81；阻断 0）
- 像素取色脚本：`/tmp/hue.mjs`（浏览器 canvas 对 6 张材料截图车架区域取色，输出 meanHue/meanSat/hueZones，结果见本轮对话记录）

## 5. 结论

- 参数级：63/63 PASS，**达成**（`[待核]` 23 项不计分、不宣称已还原）。
- 视觉级：77.8 / 100，**未达 95**；G1 98% 现实还原总判定仍 FAIL。
- 功能与页面：F-NEW 12/12 presence、角色 P0 9/9、视角 AC 23/23、现状规格 37 present；静态 34 PASS / 0 FAIL / 3 UNKNOWN（D3 对比度目检）；G2/G3 仅剩 UNKNOWN，阻断 0。
- 下一步（下一轮）：按第 3 节做 V3/V4/V5 多角度实测与观感增强 → 复评分；其余 UNKNOWN 项（D3 对比度）用对比度计算脚本量化后补凭证。
