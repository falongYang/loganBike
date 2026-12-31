# loganBike 现实还原审计报告（独立只读审计）

| 项 | 内容 |
| --- | --- |
| 审计日期 | 2027-01-01（Asia/Shanghai） |
| 审计角色 | 独立现实还原审计员（只读；未改源码/规格/配置，未 git 操作，未启动服务） |
| 审计对象 | `apps/uniapp/src/lib/catalog.ts`（493 行）、`apps/uniapp/src/lib/bikeScene.ts`（1725 行） |
| 规格基线 | `docs/spec/现实还原规格.md`（314 行，访问日期统一 2027-01-01） |
| 唯一可写文件 | 本文件 `docs/acceptance/realism-audit.md` |
| 方法 | 逐行静态读码 + 规格表逐项对数 + 网络检索核实（2027-01-01）。**未做截图目检、未构建、未运行**，故 §7.2 视觉得分为**静态审计估计**，最终以截屏目检为准。 |

> 说明：根目录 `src/catalog.ts` 与 `apps/uniapp/src/lib/catalog.ts` 仅首行注释差异，数值一致；本报告行号均以 `apps/uniapp/src/lib/` 为准。
> 证据格式：`文件:行号`；规格行号写 `规格:行号`（指 `docs/spec/现实还原规格.md`）。

---

## 0. 结论摘要

| 指标 | 结果 | 备注 |
| --- | --- | --- |
| 参数级通过率（§8.1，[待核] 不计分） | **52 / 58 = 89.66%** | 加权参数分 49.73 / 55 |
| 视觉级预估（§7.2 逐条 0/50/100） | **23.0 / 45 = 51.1%** | 静态估计，V6=0、V7=50、V8=50 |
| 综合预估分 | **72.7 / 100** | 98% 门槛未达（差 25.3 分） |
| Top 阻断 | ① 3 条几何硬修正 0 条落码（VENGE reach/seatAngle、SL7 stack）；② 3 条轮组重量修正 0 条落码（bora-ultra-wto-60、fulcrum-speed-40-db、enve-ses-6-7 新款口径）；③ 涂装 metallic/pearl/chameleon/crackle 均有 A/B 级映射缺口；④ 道路 V6 多项硬尺寸不达标且无护栏/标志/沥青颗粒；⑤ 三档天气只改强度不改灯色/太阳高度，wind 字段完全未消费、道路模式关阴影 |
| 新核实真值 | 13 项原 [待核] 项取得公开值（轮组 8 / 套件 4 / 车架 1），另 1 项官方复核推翻规格建议（bora-ultra-wto-60） | 见 §4；其余 [待核] 保持 [待核]，不写入规格文件 |

---

## 1. A. 参数级 P1–P6 逐项审计

判据（规格 §1.1 行 15）：`dev = |catalog − real| / real × 100% ≤ 2%` 为 PASS；[待核] 不参与评分、不宣称已还原（规格 §8）。

### 1.1 P1 几何（30 项，规格 §2.2 行 55–84）

偏差按规格 §1.1 口径 `(catalog − real)/real` 重算（规格表中个别偏差数字有算术误，见 §5.5）。

| # | 车架 · 参数 | 规格真值 | 当前值 | 偏差% | 判定 | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | SL8 · stack | 565 | 570 | +0.88% | PASS | catalog.ts:25 / 规格:55 |
| 2 | SL8 · reach | 395 | 396 | +0.25% | PASS | catalog.ts:25 / 规格:56 |
| 3 | SL8 · headAngle | 73.5 | 73.3 | −0.27% | PASS | catalog.ts:25 / 规格:57 |
| 4 | SL8 · seatAngle | 73.5 | 74.2 | +0.95% | PASS | catalog.ts:25 / 规格:58 |
| 5 | SL8 · wheelbase | 991 | 1010 | +1.92% | PASS（临界；软建议未落） | catalog.ts:25 / 规格:59,86 |
| 6 | AETHOS · stack | 580 | 577 | −0.52% | PASS | catalog.ts:35 / 规格:60 |
| 7 | AETHOS · reach | 391 | 398 | +1.79% | PASS | catalog.ts:35 / 规格:61 |
| 8 | AETHOS · headAngle | 73.0 | 73.5 | +0.68% | PASS | catalog.ts:35 / 规格:62 |
| 9 | AETHOS · seatAngle | 74.0 | 74.3 | +0.41%（规格写 +0.81%，算术误） | PASS | catalog.ts:35 / 规格:63 |
| 10 | AETHOS · wheelbase | 998 | 1008 | +1.00% | PASS | catalog.ts:35 / 规格:64 |
| 11 | VENGE · stack | 564 | 554 | −1.77% | PASS | catalog.ts:45 / 规格:65 |
| 12 | **VENGE · reach** | **395** | **408** | **+3.29%** | **FAIL（硬修正未落）** | catalog.ts:45 / 规格:66 |
| 13 | VENGE · headAngle | 73.5 | 73.5 | 0% | PASS | catalog.ts:45 / 规格:67 |
| 14 | **VENGE · seatAngle** | **73.25** | **76.0** | **+3.75%** | **FAIL（硬修正未落）** | catalog.ts:45 / 规格:68 |
| 15 | VENGE · wheelbase | 992 | 1003 | +1.11% | PASS | catalog.ts:45 / 规格:69 |
| 16 | ROUBAIX · stack | 605 | 601 | −0.66% | PASS | catalog.ts:55 / 规格:70 |
| 17 | ROUBAIX · reach | 389 | 388 | −0.26% | PASS | catalog.ts:55 / 规格:71 |
| 18 | ROUBAIX · headAngle | 73.0 | 73.0 | 0% | PASS | catalog.ts:55 / 规格:72 |
| 19 | ROUBAIX · seatAngle | 73.5 | 74.5 | +1.36% | PASS | catalog.ts:55 / 规格:73 |
| 20 | ROUBAIX · wheelbase | 1031 | 1020 | −1.07% | PASS | catalog.ts:55 / 规格:74 |
| 21 | ALLEZ SPRINT · stack | 558 | 564 | +1.08% | PASS | catalog.ts:65 / 规格:75 |
| 22 | ALLEZ SPRINT · reach | 398 | 404 | +1.51% | PASS | catalog.ts:65 / 规格:76 |
| 23 | ALLEZ SPRINT · headAngle | 73.5 | 73.6 | +0.14% | PASS | catalog.ts:65 / 规格:77 |
| 24 | ALLEZ SPRINT · seatAngle | 73.5 | 74.5 | +1.36% | PASS | catalog.ts:65 / 规格:78 |
| 25 | ALLEZ SPRINT · wheelbase | 992 | 1005 | +1.31% | PASS | catalog.ts:65 / 规格:79 |
| 26 | **SL7 · stack** | **555** | **575** | **+3.60%** | **FAIL（硬修正未落）** | catalog.ts:75 / 规格:80 |
| 27 | SL7 · reach | 398 | 395 | −0.75% | PASS | catalog.ts:75 / 规格:81 |
| 28 | SL7 · headAngle | 73.5 | 73.3 | −0.27% | PASS | catalog.ts:75 / 规格:82 |
| 29 | SL7 · seatAngle | 73.5 | 74.0 | +0.68%（规格写 +1.35%，算术误） | PASS | catalog.ts:75 / 规格:83 |
| 30 | SL7 · wheelbase | 991 | 1008 | +1.72% | PASS | catalog.ts:75 / 规格:84 |

**硬修正落地核对**（规格:86 列 3 硬 + 1 软）：

| 建议 | catalog 当前 | 是否落码 |
| --- | --- | --- |
| VENGE reach 408→395 | 408（catalog.ts:45） | ❌ 未落 |
| VENGE seatAngle 76.0→73.25 | 76.0（catalog.ts:45） | ❌ 未落 |
| SL7 stack 575→555 | 575（catalog.ts:75） | ❌ 未落 |
| （软）SL8 wheelbase 1010→991 | 1010（catalog.ts:25） | ❌ 未落 |

**P1 = 27/30 PASS（90.0%）**；3 FAIL 全为硬修正未落。

### 1.2 P2 车架重量（规格 §2.3 行 90–97）

| 项 | 规格真值 | 当前值 | 偏差% | 判定 | 证据 |
| --- | --- | --- | --- | --- | --- |
| SL8 | 0.685 kg | 0.685 | 0% | PASS | catalog.ts:26 / 规格:92 |
| AETHOS | 0.585 kg | 0.585 | 0% | PASS | catalog.ts:36 / 规格:93 |
| SL7 | 0.800 kg（规格真值列 800 g） | 0.790 | −1.25% | PASS | catalog.ts:76 / 规格:97 |
| VENGE | [待核] | 0.890 | — | 不计分（禁止宣称已还原） | catalog.ts:46 / 规格:94 |
| ROUBAIX | [待核]（本次核实官方页 825–828 g，见 §4，未入规格） | 0.920 | 若采纳官方值 +11.5%～+11.0% | 不计分（[待核]） | catalog.ts:56 / 规格:95 |
| ALLEZ SPRINT | [待核]（媒体候选 1511 g/52cm，口径未确认，见 §4） | 1.180 | — | 不计分 | catalog.ts:66 / 规格:96 |

**P2 = 3/3 PASS**（3 项 [待核] 不计）。

### 1.3 P3 轮组（19 款，规格 §3 行 105–125；口径 = 对重 ÷ 2）

规格只对 4 款给出框高真值、对 7 款给出对重真值；其余为 [待核] 或规格缺口。未列的框高不作为 PASS 计数（缺口）。

| # | catalog id | 框高 真值 → 当前 | 对重/2 真值 → 当前 | 偏差% | 判定 | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | roval-rapide-clx-ii | 前 51（后 60 未建模）→ 51 | 1520 g [待核精确] ÷2 = 760 → 760 | 0% | PASS（规格口径；重量标 [待核精确]，内部不一致见 §5） | catalog.ts:88,91 / 规格:107 |
| 2 | roval-alpinist-clx-ii | 规格未给 → 33 | 1265÷2=632.5 → 633 | +0.08% | PASS（重量） | catalog.ts:99,102 / 规格:108 |
| 3 | roval-rapide-c38 | 规格未给 → 38 | [待核] → 795（本次核实官方 1600→800，+0.63% 见 §4） | — | 重量 [待核] 不计分 | catalog.ts:110,113 / 规格:109 |
| 4 | zipp-454-nsw | 规格未给 → 53 | [待核] → 679（本次核实 1400→700，−3.0%） | — | 不计分 | catalog.ts:121,124 / 规格:110 |
| 5 | zipp-404-firecrest | 规格未给 → 58 | [待核] → 735 | — | 不计分 | catalog.ts:132,135 / 规格:111 |
| 6 | zipp-303-firecrest | 规格未给 → 40 | [待核] → 676（本次核实 1352→676 或实测 1409→704.5） | — | 不计分 | catalog.ts:143,146 / 规格:112 |
| 7 | zipp-353-nsw | 规格未给 → 45 | [待核] → 628（本次核实 1308→654，−3.98%） | — | 不计分 | catalog.ts:154,157 / 规格:113 |
| 8 | zipp-303-s | 规格未给 → 40 | 1530÷2=765 → 765 | 0% | PASS（重量） | catalog.ts:165,168 / 规格:114 |
| 9 | bora-ultra-wto-45 | 规格未给 → 45 | [待核] → 663（本次核实官方 1325→662.5，+0.08%） | — | 不计分 | catalog.ts:176,179 / 规格:115 |
| 10 | **bora-ultra-wto-60** | 规格未给 → 60 | 1530÷2=765 → **698** | **−8.76%** | **FAIL（硬修正未落；但官方现行 C23 为 1395 g→697.5，见 §5.4 冲突）** | catalog.ts:187,190 / 规格:116 |
| 11 | bora-wto-45 | 规格未给 → 45 | [待核] → 698（本次核实官方 1405→702.5，−0.64%） | — | 不计分 | catalog.ts:198,201 / 规格:117 |
| 12 | enve-ses-4-7 | 49（旧代）→ 49 | [待核] → 720 | 0%（框高） | 框高 PASS；重量待核 | catalog.ts:209,212 / 规格:118 |
| 13 | enve-ses-3-4 | 38（旧代；新款 39）→ 38 | [待核] → 675（本次核实官方新款 1380→690，−2.17%） | — | 不计分（版本二义） | catalog.ts:220,223 / 规格:119 |
| 14 | **enve-ses-6-7** | 60 → 60 | 新款 1457÷2=728.5 → **775** | **+6.38%** | **FAIL（按新款口径；未落修正）** | catalog.ts:231,234 / 规格:120 |
| 15 | cadex-50-ultra | 规格未给 → 50 | 1349÷2=674.5 → 675 | +0.07% | PASS | catalog.ts:242,245 / 规格:121 |
| 16 | cadex-65 | 规格未给 → 65 | [待核] → 751（本次核实实测 1522→761，−1.31%） | — | 不计分 | catalog.ts:253,256 / 规格:122 |
| 17 | dt-swiss-arc-1100-50 | 规格未给 → 50 | [待核] → 736 | — | 不计分 | catalog.ts:264,267 / 规格:123 |
| 18 | dt-swiss-erc-1100-35 | 规格未给 → 35 | [待核] → 695 | — | 不计分 | catalog.ts:275,278 / 规格:124 |
| 19 | **fulcrum-speed-40-db** | 规格未给 → 40 | 1470÷2=735 → **710** | **−3.40%** | **FAIL（硬修正未落）** | catalog.ts:286,289 / 规格:125 |

**P3 计分 = 8 / 11**：
- 重量计分 7 项：PASS 4（alpinist、zipp-303-s、cadex-50-ultra、roval-rapide-clx-ii 按规格口径）/ FAIL 3（bora-ultra-wto-60、enve-ses-6-7、fulcrum-speed-40-db）。
- 框高计分 4 项：全 PASS（rapide-clx-ii 51、ses-4-7 49、ses-3-4 38、ses-6-7 60）。
- 其余 12 项对重 [待核]、15 款框高规格无真值列 → 不计分，且**禁止宣称已还原**。

**轮组硬修正落地核对**（规格:116,120,125,127）：0 / 3 落码。

### 1.4 P4 套件（4 款，规格 §4 行 136–139）

| 项 | 齿数（规格真值 → 当前） | 判定 | 整组重量真值 → 当前 | 判定 | 证据 |
| --- | --- | --- | --- | --- | --- |
| 105-di2 | 曲柄 50/34、飞轮 11-34 → 50/34 · 11-34 | PASS | [待核] → 2.992（本次核实 2992 g，零售商） | 不计分 | catalog.ts:303 / 规格:136 |
| ultegra-di2 | 曲柄 52/36、飞轮 11-30 → 52/36 · 11-30 | PASS | [待核] → 2.716（本次核实 2716 g，零售商） | 不计分 | catalog.ts:314 / 规格:137 |
| dura-ace-di2 | 曲柄 54/40、飞轮 11-34 → 54/40 · 11-34 | PASS | [待核] → 2.438（本次核实实测 2438.5 g） | 不计分 | catalog.ts:325 / 规格:138 |
| sram-red-axs | 曲柄 48/35、飞轮 10-36 → 48/35 · 10-36 | PASS | [待核] → 2.496（官方 2496 g，称重配 10-28T） | 不计分 | catalog.ts:336 / 规格:139 |

**P4 = 8/8 PASS**（4 齿数项；4 重量项 [待核] 不计；规格:141 称 0 条硬修正）。

### 1.5 P5 光照色温（规格 §6.3；三档预设 apps/uniapp/src/lib/bikeScene.ts:863–880）

CCT 估算方法：sRGB → 线性 → XYZ（D65）→ xy 色度 → McCamy 近似 `n=(x−0.3320)/(y−0.1858)`、`CCT=449n³+3525n²+6823.3n+5520.33`。**属估算（±5–10%，仅对黑体轨迹附近颜色有效；非黑体如品红/高饱和蓝紫误差大）**。

| 档位 | 字段 | 规格 §6.3 目标带 | 当前值（bikeScene.ts:863–880） | CCT 估算 | 判定 | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| sunny | key 颜色 | 5000–6500 K | `0xffffff` | ≈ **6503 K** | PASS（临界上限） | bikeScene.ts:865 / 规格 §6.3 |
| sunny | key 强度 | 2.2 | 2.2 | — | PASS | bikeScene.ts:865 |
| sunny | 雾 | 10–42 | fog(0xa8c4d6, 10, 42) | — | PASS | bikeScene.ts:864 |
| sunny | 背景 | 0xa8c4d6 | 0xa8c4d6 | — | PASS | bikeScene.ts:864 |
| dusk | key 颜色 | 2000–3500 K | `0xffb36b` | ≈ **2903 K** | PASS | bikeScene.ts:871 |
| dusk | key 强度 | 1.7 | 1.7 | — | PASS | bikeScene.ts:871 |
| dusk | 雾 | 9–36 | fog(0x37264a, 9, 36) | — | PASS | bikeScene.ts:870 |
| dusk | 背景 | 0x37264a | 0x37264a | — | PASS | bikeScene.ts:870 |
| rain | key 颜色 | 6500–8000 K | `0xbcc8d6` | ≈ **7912 K** | PASS（接近上限） | bikeScene.ts:877 |
| rain | key 强度 | 1.15 | 1.15 | — | PASS | bikeScene.ts:877 |
| rain | 雾 | 7–26 | fog(0x5d6b74, 7, 26) | — | PASS | bikeScene.ts:876 |
| rain | 背景 | 0x5d6b74 | 0x5d6b74 | — | PASS | bikeScene.ts:876 |

**P5 = 3/3 PASS（静态估算，针对 key 颜色本身）**。但成片色温偏差风险高（影响 V8）：
- 固定填充灯 `fill = 0x9fb4ff`（CCT 估 ≈26810 K 蓝）、轮廓灯 `rim = 0xe0342b`（≈1918 K 红）、半球天空 `0xdfe6ff`（≈8203 K 冷）在三档间**恒不变**（bikeScene.ts:666–686；applyRideWeather:882–892 只改 intensity）。dusk 档背景 0x37264a（紫，非黑体）配冷蓝 fill + 红 rim，"天空与主光同暖"不成立。
- 三档 key 光源位置恒为 (3.5, 5.5, 4.0)（bikeScene.ts:675–678），太阳高度角恒 ≈46.0°；规格要求 sunny 60–75°、dusk 2–10° 未实现（→ V8）。
- ACESFilmic 色调映射 exposure 1.05（bikeScene.ts:619–621）会进一步改变成片 CCT；需截图取色器实测。

### 1.6 P6 风速（规格 §6.4；蒲福区间）

| 档位 | 规格目标区间 | 当前 preset.wind | 换算 | 判定 | 证据 |
| --- | --- | --- | --- | --- | --- |
| sunny | 蒲福 2 级（1.6–3.3 m/s） | 2.1 | 2 级 | PASS | bikeScene.ts:865–866 / 规格 §6.3–6.4 |
| dusk | 蒲福 1 级（0.3–1.5 m/s） | 1.4 | 1 级 | PASS | bikeScene.ts:871–872 |
| rain | 蒲福 3 级（3.4–5.4 m/s） | 3.8 | 3 级 | PASS | bikeScene.ts:877–878 |

**P6 = 3/3 PASS**。但 `preset.wind` **全仓库无消费者**（bikeScene.ts 中 applyRideWeather/rideTick 均不读；sway 幅度取固定常数，bikeScene.ts:1619–1620；见 V8），参数存在但未驱动任何视觉/物理效果 → P6 只是"数值在带内"，不是"风已还原"。

### 1.7 参数级汇总

| 维度 | 权重 | 计分项 | PASS | FAIL | 通过率 | 加权得分 | 满分 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P1 几何 | 20% | 30 | 27 | 3 | 90.00% | 18.00 | 20 |
| P2 车架重量 | 10% | 3 | 3 | 0 | 100% | 10.00 | 10 |
| P3 轮组 | 12% | 11 | 8 | 3 | 72.73% | 8.73 | 12 |
| P4 套件 | 8% | 8 | 8 | 0 | 100% | 8.00 | 8 |
| P5 光照色温 | 3% | 3 | 3 | 0 | 100% | 3.00 | 3 |
| P6 风速 | 2% | 3 | 3 | 0 | 100% | 2.00 | 2 |
| **合计** | **55%** | **58** | **52** | **6** | **89.66%** | **49.73** | **55** |

> 敏感性（不改变当前口径，仅供决策）：若采纳 §4 新核实值并计入，则新增计分 P3 轮组 8 项（5 PASS / 3 FAIL：454 NSW、353 NSW、SES 3.4 新款 FAIL；C38、303 Firecrest 称重口径、Bora Ultra WTO 45、Bora WTO 45、CADEX 65 PASS）+ P4 4 项 PASS + P2 Roubaix FAIL；合计 62/71 = 87.3%（若 bora-ultra-wto-60 按官方现行 C23 改判 PASS），或 61/71 = 85.9%（若仍按规格 1530 g 口径）。[待核] 是否入分须先由规格 owner 更新规格，审计不改规格。

---

## 2. B. 视觉级 V1–V8 与 §5/§6 实现差距（静态读码）

> 得分口径（规格 §7.2）：每条 100 = 目检断言全部满足；50 = 部分满足/仅映射到近似参数；0 = 未实现或关键断言不满足。

### 2.1 V1–V5 涂装工艺（规格 §5.1–§5.6）

总入口 `applyPaint`（bikeScene.ts:1225–1247）与贴图生成 `drawPaint`（bikeScene.ts:486–559）：

| PBR 参数 | gloss | metallic | pearl | matte | chameleon | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| roughness | 0.16 | 0.28 | 0.24 | 0.72 | 0.16 | bikeScene.ts:1231 |
| metalness | 0.05 | 0.85 | 0.18 | 0.04 | 0.05 | bikeScene.ts:1232 |
| clearcoat | 1 | 0.55 | 1 | 0.08 | 1 | bikeScene.ts:1233 |
| clearcoatRoughness | 0.08 | 0.08 | 0.12 | 0.6 | 0.08 | bikeScene.ts:1234 |
| sheen | 0 | 0 | 0.6 | 0 | 0 | bikeScene.ts:1235–1237 |
| iridescence | 0 | 0 | 0 | 0 | 1（IOR 1.35，厚度 120–480 nm） | bikeScene.ts:1238–1240 |
| bumpScale | 0.0015 | 0.0015 | 0.0015 | 0.0015 | 0.0015 | bikeScene.ts:1241、721–722 |
| crackle | — | — | — | — | bumpScale 0.012 | bikeScene.ts:1241 |

（bumpMap 直接取颜色贴图 `paint.texture`，无专用高度/法线贴图：bikeScene.ts:721–722。全文件无 roughnessMap / normalMap / metalnessMap / sparkle 相关代码。）

| 项 | 权重 | 判定 | 现实现（证据） | 距规格缺口 | 预估分 |
| --- | --- | --- | --- | --- | --- |
| V1 solid 纯色 | 6% | **已实现（有 B/C 级瑕疵）** | PBR 参数部分与规格 §5.1 一致；颜色贴图 + 渐变（bikeScene.ts:486–559、1225–1247） | 渐变混合带宽度：`blend = 0.03 + gradient*0.4`（bikeScene.ts:497），gradient=50 时 smoothstep 过渡半宽 ±0.23 U，即带宽 ≈46% U，远宽于规格 §5.1 的 5–10% 色带记载；若该 5–10% 属 V1 目检断言，则 V1 应判 50（综合分再 −3） | 100（附注） |
| V2 metallic 金属漆 | 8% | **部分** | metalness 0.85 / rough 0.28 / clearcoat 0.55 已配（bikeScene.ts:1231–1234） | 无独立**闪点贴图**（sparkle：高频法线/粗糙度/金属度微差噪声）；规格 A 级要求"闪点随视角/光照闪烁"，现只有均匀 PBR → 不满足 | **50** |
| V3 pearl 珠光 | 7% | **部分** | rough 0.24 / metal 0.18 / ccRough 0.12 + sheen 0.6 / sheenRoughness 0.3 / sheenColor 白（bikeScene.ts:1231–1237） | 无**角度变色**（未用 iridescence 或视角/双色渐变贴图）；sheen 只产生掠射边缘柔光，无主色随角度漂移 → 不满足 A 级"随角度变色/高光色散" | **50** |
| V4 chameleon 变色龙 | 7% | **部分** | `iridescence = material==='chameleon'?1:0`，IOR 1.35，thicknessRange [120,480]（bikeScene.ts:1238–1240）；贴图上叠 UV 正弦混色 `mix(color, hueColor, 0.38)`（bikeScene.ts:524–528） | ① 未设 `iridescenceThicknessMap` → three.js 实际恒取 thicknessRange 上限 480 nm，**厚度范围闲置**，单色干涉而非多波段变色；② 正弦 UV 色带与视角无关，是固定纹理而非角度变色；③ 厚度下限 120 nm 偏低，规格建议放宽到 [200,700] 量级 | **50** |
| V5 crackle 裂纹漆 | 6% | **部分** | `bumpScale = 0.012`（bikeScene.ts:1241），bumpMap 用颜色贴图（bikeScene.ts:721–722）；贴图为 110 条随机折线，白 `rgba(255,255,255,0.26)` 与黑 `rgba(0,0,0,0.22)` 交替描边（bikeScene.ts:537–558） | ① 无专用高度/法线贴图，凹凸来自颜色明暗（bump 强度与明暗耦合）；② 一半裂纹是**亮纹**（白线），真实裂纹漆是暗缝 + 侧光凹凸；③ 裂纹非周期/无分叉，侧光下层次弱；规格 B 级"侧光可见裂纹浮雕感"仅部分成立 | **50** |

> ad. 规格 §5.7 matte（哑光）：rough 0.72 / clearcoat 0.08 / ccRough 0.6 / metalness 0.04 已配（bikeScene.ts:1231–1234），与真实哑光清漆（60° GU 10–30）仅定性对应，代码无 GU 度量；属映射近似，未见独立目检断言，记 **已实现（定性）**。

### 2.2 V6 赛道/道路（规格 §6.1）— 预估 0/100

`buildRoad`（bikeScene.ts:1455–1525）与 rideTick（bikeScene.ts:1596–1650）：

| 规格项 | 目标 | 现实现 | 判定 | 证据 |
| --- | --- | --- | --- | --- |
| 行车道宽 | 3.0–3.5 m | 沥青 PlaneGeometry(8, 300) → **8 m** | ❌ 缺口（2.3× 超宽） | bikeScene.ts:1463–1466 |
| 虚线 | 长 2–3 m、间隔 4 m（按规格 §6.1 写"间隔 4 m"） | BoxGeometry(0.09, 0.004, 1.4)，75 段，z = -i*4 → **段长 1.4 m、节距 4 m（净间隔 2.6 m）** | ❌ 缺口（段长不足） | bikeScene.ts:1478–1484 |
| 虚线颜色 | 黄 0xe5c53a | 0xe5c53a | ✅ | bikeScene.ts:1480 |
| 边缘线 | 白 0xf0f0f2，宽 0.12 m，±2.4 | BoxGeometry(0.1, 0.004, 300)，位于 ±2.4 | ⚠️ 部分（宽度 0.1 vs 0.12） | bikeScene.ts:1486–1493 |
| 路缘石 | 灰 0x9a9a9c，±2.62，高 0.04 m | BoxGeometry(0.18, 0.06, 300)，y 0.02，±2.62 → 高出路面约 0.04 | ✅ 基本一致 | bikeScene.ts:1487–1496 |
| 沥青颗粒 | 程序化噪声/贴图 | 纯色 0x4a4d50 + roughness 0.95，**无任何贴图/噪声** | ❌ 缺口 | bikeScene.ts:1463–1466 |
| 护栏 | 有 | **无**（全文件 grep 无 guardrail/railing） | ❌ 缺口 | — |
| 标志牌 | 有 | **无** | ❌ 缺口 | — |
| 草地/路面质感区分 | 有 | 草地 0x5d7f4e + roughness 1.0（有区分） | ✅ | bikeScene.ts:1467–1471 |

**V6 = 0**（车道宽 8 m、虚线 1.4 m、无颗料、无护栏、无标志 5 项硬断言不满足）。

### 2.3 V7 行道树 / 建筑剪影（规格 §6.2）— 预估 50/100

| 规格项 | 现实现 | 判定 | 证据 |
| --- | --- | --- | --- |
| 行道树数量 | 38 棵/侧 | ✅ | bikeScene.ts:1498–1506 |
| 树高 2.8–5.3 m | 树干 1.6（y 0.8）+ 球冠 2.1×1.1=2.31 → 总高 ≈3.31 × scale(0.8–1.5) = **2.65–4.97 m** | ⚠️ 部分（下限 2.65 < 2.8、上限 4.97 < 5.3） | bikeScene.ts:1499–1508 |
| 位置 | x = ±(4.6 + rand*4.5)，z = -i*8 - rand*3 | ✅ | bikeScene.ts:1505 |
| 低多边形观感 | SphereGeometry(1.1, 8, 7) + CylinderGeometry(0.09, 0.12, 1.6, 7) | ✅ | bikeScene.ts:1499–1503 |
| 建筑剪影（远景） | **无**（全文件无 building/silhouette） | ❌ 缺口 | — |

**V7 = 50**（树已实现但高度带偏低 + 无建筑剪影）。

### 2.4 V8 三档光照 / 雨天散射 / 风（规格 §6.3–6.4）— 预估 50/100

| 规格目检断言 | 现实现 | 判定 | 证据 |
| --- | --- | --- | --- |
| sunny 暖白 key、强对比、太阳高度 60–75° | key 0xffffff×2.2、fill 0.5、rim 0.2、hemi 0.9；位置固定 (3.5,5.5,4.0) → 高度 **46.0°** | ⚠️ 强度/颜色满足，**太阳高度不满足** | bikeScene.ts:674–686、865 |
| dusk 暖橙低角度、长阴影、天空/主光同暖 | key 0xffb36b×1.7；**位置不变（46°）**，bg 0x37264a（紫）+ fill 仍蓝 0x9fb4ff + rim 仍红 0xe0342b → **色不统一** | ⚠️ 仅 key 色/强度落码，其余缺口 | bikeScene.ts:666–686、870–872、882–892 |
| rain 冷灰高色温、低对比、散射（软阴影）、**不应有硬质低角度直射** | key 0xbcc8d6×1.15 仍为直射 DirectionalLight、castShadow（材质模式 false 由 ride 模式统一关）；fill 0.4、rim 0.15、hemi 0.5；无雨滴/积水/湿反光 | ⚠️ 仅调光比，**仍是直射硬光、无散射/湿地表现** | bikeScene.ts:877、666–686 |
| 道路模式全天气有方向光阴影 | `setRideMode` 进入 ride 时 `key.castShadow = false`（bikeScene.ts:1544）→ **三档均无阴影** | ❌ 缺口（sunny 也无阴影） | bikeScene.ts:1544 |
| 三档雾/背景与规格 §6.3 一致 | 预设值逐值一致并应用（fog 色=bg） | ✅ | bikeScene.ts:864,870,876,882–892 |
| wind 驱动 sway / 风感 | `preset.wind`（2.1/1.4/3.8）**无消费者**；`swayAmp = (input.sway ? 0.07 : 0.016) * (reducedMotion ? 0.3 : 1)` 与天气无关 → rain 与 sunny 摆动幅度相同 | ❌ 缺口（违反 §6.4 "rain 档 sway 大于 sunny 档"） | bikeScene.ts:1619–1620、863–880 |
| 雨滴/粒子/积水（雨档） | 全文件无 | ❌ 缺口（规格 §6.3 雨档要求） | — |

**V8 = 50**（光比/雾/背景已实现；黄昏色温统一、太阳高度、雨天散射、道路阴影、风驱动 5 项缺口）。

### 2.5 视觉级加权汇总（静态估计）

| 项 | 权重 | 得分(0/50/100) | 加权 | 主要依据 |
| --- | --- | --- | --- | --- |
| V1 solid | 6% | 100 | 6.00 | PBR 参数齐；渐变色带宽度超记载（附注：若该断言成立则 50，总分 −3） |
| V2 metallic | 8% | 50 | 4.00 | 无闪点贴图 |
| V3 pearl | 7% | 50 | 3.50 | 无角度变色 |
| V4 chameleon | 7% | 50 | 3.50 | 无 thicknessMap（厚度范围闲置）、正弦色带非角度变色 |
| V5 crackle | 6% | 50 | 3.00 | bump 用颜色贴图、半数为亮纹 |
| V6 道路 | 5% | 0 | 0 | 车道 8 m/虚线 1.4 m/无颗粒/无护栏/无标志 |
| V7 树/剪影 | 3% | 50 | 1.50 | 树高偏低 + 无建筑剪影 |
| V8 天气/风 | 3% | 50 | 1.50 | 黄昏色不统一、太阳高度恒定、雨仍直射、无阴影、wind 未消费 |
| **合计** | **45%** | — | **23.00 / 45（51.1%）** | — |

---

## 3. D-②视觉级预估分说明

- 以上 23.0/45 为**静态审计估计**：只依据源码中是否存在对应参数/几何/贴图/逻辑，不代表截图目检结论。规格 §1.1 行 16 要求"截屏目检 + 取色器断言，双人独立判读"，最终视觉级得分须由截图目检定稿（`docs/acceptance/screenshots/` 已由他人生成，未纳入本次只读审计）。
- 可预期的目检误差：ACES 色调映射、环境贴图、PMREM 会让成片 CCT 偏离 §1.5 的 key 色估算；three.js 的 iridescence 无 thicknessMap 时的实际表现、sheen 在 clearcoat 下可见度，均需截图确认。

---

## 4. C. 数据核实（2027-01-01 访问；仅写入本报告"建议真值 + 来源"栏，不改规格）

判据提醒：规格 §1.2 来源级别 1 官方 > 2 官方转录库 > 3 权威媒体 > 4 零售商；冲突取最高级，同级冲突双值并列。所有值按"对重 ÷ 2"与 catalog 比对，`dev ≤ 2%` PASS。

### 4.1 原 [待核] 轮组项（12 项中取得 8 项）

| id | 规格 [待核] 注记 | **建议真值**（对重 → 每轮） | catalog | 偏差% | 判定建议 | 来源（级别） |
| --- | --- | --- | --- | --- | --- | --- |
| roval-rapide-c38 | 规格估 ~1660 g 量级、疑 −4% | **1600 g**（Specialized 列含垫条；BikeRadar 实测 1606 g 含气嘴垫条）→ 800 g | 0.795 | +0.63% | **PASS**（规格原估 1660 g 量级偏高） | [BikeRadar 评测](https://www.bikeradar.com/reviews/components/wheels/wheel-sets/roval-rapide-c-38-review)（3）；[CycleTrainCentral 引 Specialized 标称 1600 g](https://cycletraincentral.com/roval-c38-review-exceptional-performance-value)（3/4） |
| zipp-454-nsw | 规格估 ~1740 g 量级、疑显著偏轻 | **1400 g**（最轻配置：12 mm 桶轴 + XDR 塔基，含垫条气嘴）→ 700 g | 0.679 | **−3.00%** | **FAIL**（catalog 偏轻） | [Zipp 官方支持页：454 NSW 重量](https://support.zipp.com/hc/en-us/articles/36312010084251-How-much-do-the-454-NSW-wheels-weigh)（1，搜索摘要；页面直取被 Cloudflare 拦） |
| zipp-404-firecrest | 规格估 ~1700 g 量级 | [未取得] | 0.735 | — | **保持 [待核]** | — |
| zipp-303-firecrest | 规格估 ~1650 g 量级、疑偏轻 | **1352 g**（Zipp 声称，不含垫条气嘴锁环）→ 676 g；同评测实测 1409 g（前 640/后 769）→ 704.5 g | 0.676 | 0% / −4.05% | **口径敏感**：按官方声称 PASS，按实测 FAIL | [BikeRadar 303 Firecrest 评测](https://www.bikeradar.com/reviews/components/wheels/wheel-sets/zipp-303-firecrest-wheelset-review)（3，引 Zipp 声称） |
| zipp-353-nsw | 规格估 ~1370 g 量级、疑 −8% | **1308 g**（Zipp 官方支持页）→ 654 g | 0.628 | **−3.98%** | **FAIL**（catalog 偏轻） | [Zipp 官方支持页：353 NSW 重量](https://support.zipp.com/hc/en-us/articles/4411152720411-What-is-the-weight-of-the-Zipp-353-NSW-Tubeless-wheelset)（1，搜索摘要） |
| bora-ultra-wto-45 | 规格未给 | **1325 g**（C23 Disc 版，官网规格栏）→ 662.5 g | 0.663 | +0.08% | **PASS** | [Campagnolo 官网 Bora Ultra WTO 45 C23 Disc](https://www.campagnolo.com/us-en/bora-ultra-wto-45-c23-disc-brake/WWRBORAULTRAWTO45C23DB.html)（1，页面直取） |
| bora-wto-45 | 规格未给 | **1405 g**（C23 Disc 版，官网规格栏）→ 702.5 g | 0.698 | −0.64% | **PASS** | [Campagnolo 官网 Bora WTO 45 C23 Disc](https://www.campagnolo.com/us-en/bora-wto-45-c23-disc-brake/WWRBORAWTO45C23DB.html)（1，页面直取） |
| enve-ses-4-7 | 规格注：旧代 49/56，4.7→4.5 改款 | [未取得]（enve.com 抓取 403；未找到旧代可靠对重） | 0.720 | — | **保持 [待核]** | — |
| enve-ses-3-4 | 规格注：旧 38/42、新 39/43、新 1390 g；二义 [待核] | **1380 g ±3%**（官网现行新款 SES 3.4，内宽 25 mm，圈重 370/378/748 g）→ 690 g | 0.675 | **−2.17%**（按新款） | 按新款 **FAIL**；旧代对重 [未取得] → 代际需锁定 | [ENVE 官网 SES 3.4](https://enve.com/products/ses-3-4)（1，搜索摘要，更新 2025-09-30） |
| cadex-65 | 规格未给 | **1522 g**（Cyclingnews 首骑评测实测对重；官方声称值未取得）→ 761 g | 0.751 | −1.31% | **PASS（媒体实测口径）**，官方声称值待补 | Cyclingnews《Cadex 65 wheelset: First ride review》（2020-08-23，3；检索摘要未回传完整 URL） |
| dt-swiss-arc-1100-50 | 规格未给 | [未取得] | 0.736 | — | **保持 [待核]** | — |
| dt-swiss-erc-1100-35 | 规格未给 | [未取得] | 0.695 | — | **保持 [待核]** | — |

### 4.2 套件整组重量（4 项全部取得公开值）

| id | **建议真值** | catalog | 偏差% | 判定建议 | 来源（级别） |
| --- | --- | --- | --- | --- | --- |
| 105-di2 | **2992 g**（R7150 2×12 碟刹套件） | 2.992 | 0% | PASS（零售商口径，建议再用 Shimano 官方 g 级页复核） | [MyBike.parts R7150 套件页](https://mybike.parts/bike_parts/1031-shimano-105-di2-r7150-2x12-disc-groupset)（4） |
| ultegra-di2 | **2716 g**（R8170 2×12 套件） | 2.716 | 0% | PASS（零售商口径） | [Maxisport R8170 套件页](https://maxisport.si/en/product/shimano-ultegra-di2-r8170-2x12-road-bike-groupset)（4） |
| dura-ace-di2 | **2438.5 g**（Triathlete 实测完整 R9270 套件；比 R9170 重 35 g，主因无线手柄电池） | 2.438 | −0.02% | PASS（媒体实测，经二手引用；未直取 Triathlete 原文） | [Rydecruz 引 Triathlete 实测](https://rydecruz.com/da/blogs/pedal-press/shimano-dura-ace-di2-vs-sram-red-axs-i-2026-which-flagship-groupset-wins)（3，二手） |
| sram-red-axs | **2496 g**（SRAM 官方标准配置：48/35T 带功率计 + 172.5 mm 曲柄、10-28T 飞轮、160 mm 碟片，含卡钳座/硬件/刹车油/电池） | 2.496 | 0% | PASS（官方口径）；**注意 catalog 飞轮写 10-36T ≠ 官方称重配 10-28T**，属配置差异，若按 10-36T 称重会略重 | [SRAM 官方支持页：RED AXS 整组重量](https://support.sram.com/hc/en-us/articles/25564525969563-How-much-does-the-RED-AXS-groupset-weigh-Is-it-lighter-than-the-previous-version)（1，搜索摘要） |

### 4.3 车架重量（3 项 [待核] 取得 1 项官方值）

| id | **建议真值** | catalog | 偏差% | 判定建议 | 来源（级别） |
| --- | --- | --- | --- | --- | --- |
| ROUBAIX | **825–828 g**（S-Works Roubaix SL8 FACT 12R 喷漆车架，官网两地区页分别写 825 g / 828 g，称比上代轻 50 g） | 0.920 | **+11.5% / +11.0%** | **FAIL**（catalog 明显偏重；官方页地区差异已并列，建议锁定 828 g 或注明口径） | Specialized 官网两地区页：[frameset-s-works-roubaix-sl8 (825 g)](https://www.specialized.com/frameset-s-works-roubaix-sl8/p/4221831?color=5428634-4221831)、[s-works-roubaix-sl8-rahmenset (828 g)](https://www.specialized.com/s-works-roubaix-sl8-rahmenset/p/4221831?color=5428634-4221831)（1，搜索摘要）；旁证 [Cycling Weekly](https://www.cyclingweekly.com/products/does-specializeds-new-roubaix-endurance-bike-leave-a-gap-in-its-road-range-launch-details-and-first-ride-thoughts) 写"painted 56cm frame"（3） |
| ALLEZ SPRINT | [未定] 媒体实测 **1511 g（52 号）**，口径（是否含前叉）未确认，非 56 号 | 1.180 | — | **保持 [待核]**（候选值仅备查） | [Velo 2022 Allez Sprint 评测](https://velo.outsideonline.com/road/road-gear/2022-specialized-allez-sprint-review/)（3，搜索摘要） |
| VENGE | [未取得]（Cyclingnews 2018-07-03 仅称新款 Venge 车架 960 g、比 Venge ViAS 模块轻 460 g，无法直接得 ViAS 车架重；官网 ViAS 车架页有"production painted frames"脚注但检索摘要未含 g 值） | 0.890 | — | **保持 [待核]**（无直接值，不得反推） | [Cyclingnews](http://cyclingnews.com/news/specialized-s-works-venge-lighter-faster-and-all-in-on-shimano-discs)（3）；[Specialized ViAS Frameset 页](https://specialized.com/us/en/s-works-venge-vias-disc-frameset/p/115397)（1，未取到重量文本） |

### 4.4 复核时发现的规格冲突（1 项，需规格 owner 裁决）

| 项 | 规格值（规格:116） | 官方现行值（官网规格栏） | 冲突 | catalog 现值 | 结论 |
| --- | --- | --- | --- | --- | --- |
| bora-ultra-wto-60 | 对重 **1530 g**（旧代口径，引 bora-ultra-wto.campagnolo.com 微站）→ 建议 0.765 | **1395 g**（Bora Ultra WTO 60 **C23** Disc Brake，官网产品页规格栏）→ 697.5 g | 代际/版本差 135 g（+9.7%）；旧代 1530 g 对应 21 mm 内宽旧 C23 前款 | 0.698 | **取决于资产指代哪一代**：若指现行在售 C23 版 → catalog 0.698 偏差 +0.07% 应判 **PASS**；若指旧代 1530 g → FAIL（−8.76%）应改 0.765。规格必须锁定代际并写明，否则"硬修正"本身不可判。来源：[Campagnolo 官网 Bora Ultra WTO 60 C23 Disc](https://www.campagnolo.com/us-en/bora-ultra-wto-60-c23-disc-brake/WWRBORAULTRAWTO60C23DB.html)（1，页面直取，2027-01-01） |

同理提示：bora-ultra-wto-45 与 bora-wto-45 官方现值均为 **C23 Disc** 版（1325 g / 1405 g），规格若指旧代 21 mm 内宽版需另锁代际；catalog 值与本代官网值吻合。

### 4.5 核实统计

- **新核实真值 13 项**：轮组 8（rapide-c38、454-nsw、303-firecrest、353-nsw、bora-ultra-wto-45、bora-wto-45、ses-3-4、cadex-65）+ 套件 4 + 车架 1（Roubaix）。
- **官方级（级别 1）确认 8 项**：454-nsw、353-nsw、bora-ultra-wto-45、bora-wto-45、ses-3-4、sram-red-axs、Roubaix；加 bora-ultra-wto-60 复核 1 项 = 8+1。
- **媒体级 3 项**：303-firecrest、cadex-65、dura-ace-di2（二手引用）；**零售商级 2 项**：105-di2、ultegra-di2；**官方标称经媒体转引 1 项**：rapide-c38。
- 仍未取得（保持 [待核]）：zipp-404-firecrest、enve-ses-4-7、dt-swiss-arc-1100-50、dt-swiss-erc-1100-35、VENGE 车架、ALLEZ SPRINT 车架（官方 56 号值）。
- 采集限制记录：`support.zipp.com` 页面直取被 Cloudflare 拦截（值取自检索摘要，属官方页文本但未做页面级回读，建议二次核验）；`enve.com/products/ses-4-7` 直取 403；`cycletraincentral`/`rydecruz`/`bikeradar` 为二手转引；Bing 中文搜索对部分查询返回无关噪声（"dt"、"official"），未采信无关结果。

---

## 5. D-④ 未达标项拒收清单（按优先级）

### P0（阻断 98% 门槛，参数级直接 FAIL）

| # | 未达标项 | 现状 → 要求 | 涉及文件:行号 | 建议修复动作 |
| --- | --- | --- | --- | --- |
| 1 | VENGE reach | 408 → 395 | `apps/uniapp/src/lib/catalog.ts:45`（及根 `src/catalog.ts` 同步位置） | 硬修正 1/3，改后 dev 0% |
| 2 | VENGE seatAngle | 76.0 → 73.25 | 同上 | 硬修正 2/3 |
| 3 | VENGE+SL7 stack | 575 → 555（SL7）；VENGE 554 保留 | `catalog.ts:75` | 硬修正 3/3 |
| 4 | bora-ultra-wto-60 weight | 0.698 → 先锁代际：旧代 0.765；现行 C23 版 0.698（官方 1395 g） | `catalog.ts:190` | **先裁决代际**再改；若改 0.765 需在 catalog 注释代际，否则与官网冲突 |
| 5 | enve-ses-6-7 weight | 0.775 → 0.729（新款口径）或锁旧代补旧代对重 | `catalog.ts:234` | 二选一：改 0.729 并在数据中标注"新款 SES 6.7"；或保留 0.775 但补旧代官方对重 |
| 6 | fulcrum-speed-40-db weight | 0.710 → 0.735 | `catalog.ts:289` | 硬修正，改后 dev 0% |

### P1（视觉级高分阻断）

| # | 未达标项 | 涉及文件:行号 | 建议修复动作 |
| --- | --- | --- | --- |
| 7 | V6 行车道宽 8 m（目标 3.0–3.5 m） | `bikeScene.ts:1463–1466` | PlaneGeometry 宽改 3.2–3.5 m；边缘线/路缘石同步重定位（或保留路肩在边缘线外） |
| 8 | V6 虚线 1.4 m（目标 2–3 m） | `bikeScene.ts:1478–1484` | BoxGeometry z 改 2.4–2.6；节距按规格"间隔 4 m"明确为节距或净间隔后统一 |
| 9 | V6 无沥青颗粒/噪声 | `bikeScene.ts:1463–1466` | 生成可平铺噪声纹理（颜色微差 + roughnessMap + bumpMap），至少 bumpMap 用于沥青面 |
| 10 | V6 无护栏、无标志牌 | `bikeScene.ts:1455–1525`（缺失） | 在路缘外增 W 型护栏/立柱与 2–3 类标志几何体（限速/弯道/自行车道） |
| 11 | V8 wind 未被消费（sway 与天气无关） | `bikeScene.ts:1619–1620`、`:882–892` | `applyRideWeather` 保存 `preset.wind`；`swayAmp` 乘 `wind / 2.1`（或显式系数），满足 rain > sunny > dusk |
| 12 | V8 道路模式全天气无阴影 | `bikeScene.ts:1544` | 仅对 rain 档关 `key.castShadow`；sunny/dusk 保持开（dusk 低角度长阴影） |
| 13 | V8 三档 key 光源位置恒定、太阳高度 46° | `bikeScene.ts:674–686` | 预设加 `keyElevation`（sunny 65°、dusk 5°、rain 50°+柔和）并设置 DirectionalLight 位置与 shadow camera |
| 14 | V8 黄昏 fill/rim/hemi 颜色不变，"天空与主光同暖"不成立 | `bikeScene.ts:666–686`、`:882–892` | 预设增加 fill/rim/hemi 颜色字段并随档应用（dusk：fill 暖橙、rim 低饱和暖、hemi 暖紫） |
| 15 | V8 雨天仍直射硬光、无散射/湿面/雨滴 | `bikeScene.ts:666–686`、`:877`、`:1455–1525` | rain 档降 key 对比、提高 hemi/fill 占比、加雨滴粒子与路面 roughness 降低（湿润反光）或用廉价近似 |
| 16 | V2 metallic 无闪点贴图 | `bikeScene.ts:1225–1247`、`:486–559`、`:721–722` | 生成高频微点法线/粗糙度贴图（或 `normalMap` 噪声 + clearcoatNormalMap），metallic 时启用 |
| 17 | V3 pearl 无角度变色 | `bikeScene.ts:1231–1240` | pearl 启用 iridescence（低强度 0.2–0.35 + 合适 IOR）或在贴图/材质上做视角双色；仅靠 sheen 不足 |
| 18 | V4 chameleon 厚度范围闲置、正弦色带非角度变色 | `bikeScene.ts:1238–1240`、`:524–528` | 增加 `iridescenceThicknessMap`（噪声/渐变图，[200,700] nm），去除或弱化固定正弦色带 |
| 19 | V5 crackle bump 用颜色贴图且半数亮纹 | `bikeScene.ts:537–558`、`:721–722`、`:1241` | 生成专用高度图（暗缝为低、底色为高）→ normalMap/bumpMap；裂纹只画暗缝（去掉白线） |

### P2（次要/口径）

| # | 未达标项 | 涉及文件 | 建议修复动作 |
| --- | --- | --- | --- |
| 20 | V1 渐变混合带宽 ≈46%（规格记载 5–10%） | `bikeScene.ts:497` | 改为 `blend = 0.025 + gradient * 0.06`（gradient=50 时 ≈±0.055），或按规格写死 |
| 21 | SL8 wheelbase 软建议 1010→991 | `catalog.ts:25` | 可选收敛，降低 P1 临界项风险 |
| 22 | V7 树高 2.65–4.97（目标 2.8–5.3） | `bikeScene.ts:1504` | scale 下限改 0.85、上限 1.6 |
| 23 | V7 无建筑剪影 | `bikeScene.ts:1455–1525`（缺失） | 沿 ±x 远处加低模盒体/山墙剪影（低饱和、随 fog 淡出） |
| 24 | 车架/轮组 [待核] 重量项禁止宣称已还原 | catalog.ts:46,56,66,113,124,135,146,157,179,201,212,223,256,267,278、303,314,325,336 | 规格更新前，catalog 注释/文档不得写"已还原"；采纳 §4 值须先改规格 |

---

## 6. D-⑤ 规格自身矛盾与口径风险

| # | 位置 | 问题 | 影响/建议 |
| --- | --- | --- | --- |
| S1 | 规格 §7.3 vs §7.2 | §7.3 模板写"涂装工艺 V1-V5 34% / 环境要素 V6-V8 **16%**"，而 §7.2 逐项权重 V6 5% + V7 3% + V8 3% = **11%**；55+34+16 = **105%** | 规格算术错误。本报告按 §7.2 逐项权重（合计 100%）计分；建议规格 owner 把模板改为 11% 或调整权重使和为 100% |
| S2 | 规格:127 vs 规格:116,120,125 | 行 127 写"轮组硬修正建议 **2 条**"（bora-ultra-wto-60、fulcrum），但行 120 对 enve-ses-6-7 标 **FAIL（按新款口径）** | 口径不一致：3 条 vs 2 条。建议把 enve-ses-6-7 明确列为"条件硬修正"或计入 3 条 |
| S3 | 规格:116 vs 官网 | bora-ultra-wto-60 规格真值 1530 g（旧代微站）vs 官网现行 C23 Disc 1395 g；catalog 0.698 恰好等于 1395/2 | 代际未锁 → "硬修正 0.765"可能反而把现行值改错。必须先声明资产代际（见 §4.4） |
| S4 | 规格:63、83 | 规格偏差列算术误：AETHOS seatAngle 写 +0.81%（实际 (74.3−74.0)/74.0 = +0.41%）；SL7 seatAngle 写 +1.35%（实际 (74.0−73.5)/73.5 = +0.68%） | 结论 PASS 不变，但公式 `(catalog−real)/real` 与表内数字不一致，建议统一重算全表 |
| S5 | 规格:107 | roval-rapide-clx-ii 判定"PASS（口径吻合）"，但真值列写"对重 1520 g [待核精确]" | 自相矛盾：待核项不应判 PASS。建议二选一：补 1520 g 官方来源判 PASS，或改 [待核] 不计分（会拉低 P3） |
| S6 | 规格 §3 表 | 19 款中仅 4 款给出框高真值，15 款框高无真值列（含 zipp-303-s 标 40 但公开规格约 45 mm 的常识疑点——本次未独立核实，不作结论） | 规格缺口：框高项无法按 §1.1 判定 PASS/FAIL；建议补全 19 款框高/内宽真值后再宣称"参数级已还原" |
| S7 | 规格 §2.2 VENGE | 原型列写"S-Works Venge ViAS（2018）/ Venge Pro Disc [待核版本]"，但真值 564/395/73.5/73.25/992 与 ViAS 2018 是否同代未声明 | 版本二义；且 VENGE 车架重量 [待核] 无法核实。建议锁 Venge 具体年款 |
| S8 | 规格 §2.3 行 94 | 写 VENGE 公开宣称约 1000–1200 g 量级，但无来源；SEC 本次亦未取得 | 属估算混入 [待核] 行；不得据此改 catalog |
| S9 | 规格 §3 行 119–120 ENVE | SES 3.4 官方现行 1380 g、39/43 mm，与规格所引 Bespoke 1390 g 有 10 g 差异（±3% 公差内）；SES 4.7 官方已停产改 4.5（1432 g），旧代对重缺 | 建议规格统一按官网现行页改写并锁代际 |
| S10 | 规格 §7.1 口径 | 参数级通过率只按"计分项"算，未计 15 款框高缺口与 4 项未核实轮组，89.66% 不代表全部 19 款已达 2% 内 | 建议在验收表同时披露"未核实占比"（本报告 58 计分 / 总计分+待核+缺口 ≈ 58/90 项），避免掩盖缺口 |
| S11 | 规格:18、275 vs 规格:268–270 | §1.1 写"视觉级项加权评分 ≥95/100"，§7.3 又写"总分 ≥95 且视觉级 ≥95"（百分制）；但 §7.2 视觉逐项权重合计 45%（满加权 45 分）。"视觉级 ≥95"按 100 分制（=百分制维度分）还是 45 分制不明 | 本报告按"视觉百分制维度分 = 45 分制加权 / 45 × 100"折算：当前 23.0/45 = **51.1 分**，远低于 ≥95 阈值。建议规格统一为百分制维度分（§7.3 备注 273 行已按"PASS 项/总项数×100"定义参数维度分，视觉应同口径） |

---

## 7. D-③ 当前评分表（规格 §7.3 模板，逐项）

| 维度 | 权重 | 计分方式 | 当前得分 | 加权得分 | 依据/备注 |
| --- | --- | --- | --- | --- | --- |
| P1 几何还原 | 20% | PASS 项 / 30 | 27/30 = 90.0% | 18.00 | 3 FAIL：VENGE reach、VENGE seatAngle、SL7 stack |
| P2 车架重量 | 10% | PASS 项 / 3（[待核] 3 项不计） | 3/3 = 100% | 10.00 | SL8/AETHOS/SL7 |
| P3 轮组 | 12% | PASS 项 / 11（[待核] 12 重量 + 15 框高不计） | 8/11 = 72.7% | 8.73 | FAIL：bora-ultra-wto-60、enve-ses-6-7、fulcrum-speed-40-db |
| P4 套件 | 8% | PASS 项 / 8（4 重量待核不计） | 8/8 = 100% | 8.00 | 齿数全 PASS |
| P5 光照色温 | 3% | PASS 项 / 3（静态估算） | 3/3 = 100% | 3.00 | key 色 CCT 估算 ALL PASS；成片待目检 |
| P6 风速 | 2% | PASS 项 / 3 | 3/3 = 100% | 2.00 | 数值在蒲福带内；wind 未驱动视觉 |
| **参数级小计** | **55%** | 52/58 | **89.66%** | **49.73** | — |
| V1 solid | 6% | 0/50/100 | 100 | 6.00 | 附注：色带宽度异常见 §2.1 |
| V2 metallic | 8% | 0/50/100 | 50 | 4.00 | 无闪点贴图 |
| V3 pearl | 7% | 0/50/100 | 50 | 3.50 | 无角度变色 |
| V4 chameleon | 7% | 0/50/100 | 50 | 3.50 | 无 thicknessMap、色带非视角驱动 |
| V5 crackle | 6% | 0/50/100 | 50 | 3.00 | bump 用颜色图、亮纹 |
| V6 道路 | 5% | 0/50/100 | 0 | 0.00 | 5 项硬尺寸/要素缺口 |
| V7 树/剪影 | 3% | 0/50/100 | 50 | 1.50 | 树高偏低、无建筑剪影 |
| V8 天气/风 | 3% | 0/50/100 | 50 | 1.50 | 色温/高度/散射/阴影/wind 消费缺口 |
| **视觉级小计** | **45%**（§7.2 逐项；§7.3 模板误写 16%） | — | 23.0/45 = 51.1% | **23.00** | 静态审计估计 |
| **综合** | **100%** | — | — | **72.73 / 100** | 98% 门槛未达 |

> 评分口径说明：本表按规格 §7.2 逐项权重（P 55% + V 45%）计算；§7.3 模板的"环境要素 16%"与本表不同（见 S1）。视觉分按"视觉加权得分 / 45"折算，未折算成 100 分制；若把 §7.2 视觉 45 分制直接当 45% 权重（如本表），则综合 = 49.73 + 23.00 = 72.73（四舍五入 72.7）。

---

## 8. 审计局限与待补

1. 未截图、未取色、未运行 three.js：P5 的 CCT 只是按键色数值的数学估算，成片色温受 ACES/环境贴图/补光影响；three.js iridescence 在无 thicknessMap 时的真实观感需目检确认。
2. `support.zipp.com`、`enve.com` 页面直取受限（Cloudflare/403），相关值来自检索摘要，属"官方页搜索摘要级"证据，建议规格 owner 二次回读页面。
3. 15 款轮组框高、cadex 官方声称对重、VENGE/ALLEZ 官方车架重量仍未取得；本报告未自行估算填充。
4. 本次网络检索为中文 Bing 自动路由，个别查询返回无关噪声，未采信；所有采信来源已列在 §4。
