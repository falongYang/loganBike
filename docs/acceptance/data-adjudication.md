# 公开真值裁决：轮组 / 车架重量 / 套件整组 / 几何（loganBike）

- 裁决日期（访问日期）：**2027-01-01**
- 裁决员：data-adjudicator（只读代码与规格；本文件为唯一写入物）
- 输入：`docs/spec/现实还原规格.md`（98% 验收口径）、`docs/acceptance/realism-audit.md`（独立审计）、`apps/uniapp/src/lib/catalog.ts`（现状；数据保真代理并行修改中，本文件记录读取时点值）
- 规则：`dev% = (catalog − 核实值) / 核实值`；`|dev| ≤ 2%` 判 PASS；[待核] 不计分、不宣称；冲突取最高证据级；版本二义必须锁定代际；严禁编造或反推。
- 证据等级：**1 官方**（品牌官网/官方规格页/官方 PDF，含官方页面搜索摘要，摘要项单独标注）/ **2 授权经销商·引官方规格表** / **3 权威媒体**（含"官方宣称经媒体转述"）/ **4 零售商** / 搜索摘要不单独成级，按来源页面定级。
- 轮组口径：catalog `weight` 为**单轮**（catalog.ts:82 注释），核实值 = 官方对重 ÷ 2；含不含胎垫/气嘴/锁环/桶轴/塔基逐项注明。

---

## ① 裁决总表

### A. 轮组重量（对重 / 单轮）

| id / 对象 | 参数 | catalog（读取时点） | 规格建议 | 审计新值 | 核实值（单轮） | 来源（URL） | 等级 | 口径（代际 / 含附件） | dev% vs 核实 | 裁决 |
|---|---|---|---|---|---|---|---|---|---|---|
| roval-rapide-c38 | weight | 0.795 | [待核]（估 ~1660g 对重，疑 −4%） | 1600g 对重→800（PASS） | **800 g**（对重 1600 g，前 714 / 后 886） | [Specialized 官方 Roval Rapide C38](https://www.specialized.com/us/en/roval-rapide-c-38/p/205534) | 1 官方（直取） | 含真空垫条、不含气嘴；38mm 深 / 21mm 内宽 / DT370 | **−0.63% PASS** | **保持 0.795**（规格/审计的 1660g 估计偏高，PASS）；可将规格 [待核] 改为 1600g 对重口径 |
| zipp-454-nsw | weight | 0.679 | [待核]（估 ~1740g） | 1400g 对重→700（FAIL） | **700 g**（对重 1400 g） | [Zipp 官方支持页 454 NSW 重量](https://support.zipp.com/hc/en-us/articles/36312010084251-How-much-do-the-454-NSW-wheels-weigh)；[SRAM 404 系列对比页](https://www.sram.com/en/zipp/road/series/404) | 1 官方（支持页为摘要；SRAM 对比页 1400g 直取） | 最轻配置 12mm 桶轴 + XDR，含垫条与气嘴；现行 454 NSW（C1，ZR1 SL，53/58，23mm 内宽） | **−3.00% FAIL** | **改 catalog 0.679 → 0.700** |
| zipp-404-firecrest | weight | 0.735 | [待核]（估 ~1700g） | [未取得]（保持 [待核]） | **779.5 g**（对重 1559 g） | [SRAM 官方 WH-404-FTLD-B1](https://www.sram.com/en/zipp/models/wh-404-ftld-b1)；[SRAM 404 系列页](https://www.sram.com/en/zipp/road/series/404) | 1 官方（直取） | 官方标称"最轻配置估值"：12mm 桶轴 + XDR，**不含垫条与气嘴**；现行 **B1 代**（ZR1 DB，58mm/23mm 内宽，28mm 外宽，Center Lock）。旧 2021 代 1450/1470g 声称、实测 1505/1527g 不适用于 B1 | **−5.71% FAIL** | **改 catalog 0.735 → 0.7795**（写 0.780 则 −5.77%，仍以对重 1559/2 为准）；规格表补 B1 代际；审计"未取得"被推翻 |
| zipp-303-firecrest | weight | 0.676 | [待核]（估 ~1650g） | 1352g 声称→676（PASS）；实测 1409g→704.5（FAIL）；口径敏感 | **676 g**（官方声称口径）；704.5 g（媒体实测口径，前 640 / 后 769） | [BikeRadar 303 Firecrest 评测](https://www.bikeradar.com/reviews/components/wheels/wheel-sets/zipp-303-firecrest-wheelset-review)；官方产品页 WH-303-FTLD-A1 本次 404，仅 service 页存在 | 3 媒体（引 Zipp 声称）；官方页未直取 | Zipp 声称 1352g **不含垫条、气嘴、锁环**；评测实测 1409g 含附件；现行 303 Firecrest Disc 40mm/25mm 内宽 | **0.00% PASS**（声称口径）；−4.05%（实测口径） | **保持 0.676，并锁"官方声称口径（不含垫条/气嘴/锁环）"**；规格注明实测 704.5g 备选，不得用实测口径判 FAIL 而改 catalog；若规格要求"含附件实测"口径则改 0.7045 并把该行证据升为 3 级媒体 |
| zipp-353-nsw | weight | 0.628 | [待核]（估 ~1370g） | 1308g 对重→654（FAIL） | **654 g**（对重 1308 g） | [Zipp 官方支持页 353 NSW 重量](https://support.zipp.com/hc/en-us/articles/4411152720411-What-is-the-weight-of-the-Zipp-353-NSW-Tubeless-wheelset) | 1 官方（页面摘要） | 12mm 桶轴 + XDR；现行 A1（45mm）；官方页未直取，建议二次复核 | **−3.98% FAIL** | **改 catalog 0.628 → 0.654** |
| zipp-303-s | weight | 0.765 | 对重 1530g（PASS 参考） | 参考 PASS | **765 g**（对重 1530 g，前 711 / 819） | 规格原引零售商规格 PDF（本次未重取） | 4 零售商（原判定） | 最轻配置不含垫条气嘴 | **0.00% PASS** | **保持 0.765（参考 PASS，本轮未重验）** |
| bora-ultra-wto-45 | weight | 0.663 | [待核] | 1325g 对重→662.5（PASS） | **662.5 g**（对重 1325 g） | [Campagnolo 官方 Bora Ultra WTO 45 C23 Disc](https://www.campagnolo.com/us-en/bora-ultra-wto-45-c23-disc-brake/WWRBORAULTRAWTO45C23DB.html) | 1 官方（直取） | 现行 **C23 Disc**；对重口径，官方页未列附件 | **+0.08% PASS** | **保持 0.663**，规格锁 C23 |
| **bora-ultra-wto-60** | weight | **0.765**（保真代理已从 0.698 改） | **0.765**（1530g 旧代） | 现行 C23 1395g→697.5：0.698 PASS；旧代 1530g：0.765 | **697.5 g**（对重 1395 g，现行 C23 Disc）；旧代 1530 g（对重，微站/旧规格，不含锁环气嘴口径） | [Campagnolo 官方 Bora Ultra WTO 60 C23 Disc](https://www.campagnolo.com/us-en/bora-ultra-wto-60-c23-disc-brake/WWRBORAULTRAWTO60C23DB.html)（直取）；旧代见 [官方微站](https://bora-ultra-wto.campagnolo.com/en/bora_ultra_wto)（本次超时，审计已访问） | 1 官方 | 现行 **C23 Disc** 对重 1395 g（23mm 内宽）；旧 2021 代 1530 g（N3W）。catalog 同系列 45 两款均对应当前 C23 官网值 → 资产指代现行代 | **+9.68% FAIL**（0.765）；0.698 为 **+0.07% PASS** | **必须撤销规格"硬修正 0.698→0.765"，catalog 回退 0.765 → 0.698，并锁 C23 代际**（理由：若指旧代 1530g，则同表 bora-ultra-wto-45/bora-wto-45 的 C23 1325/1405 值也不成立，口径不自洽；现行在售为 C23） |
| bora-wto-45 | weight | 0.698 | [待核] | 1405g 对重→702.5（PASS） | **702.5 g**（对重 1405 g） | [Campagnolo 官方 Bora WTO 45 C23 Disc](https://www.campagnolo.com/us-en/bora-wto-45-c23-disc-brake/WWWBORAWTO45C23DB.html)（官方页直取，本轮复核） | 1 官方 | 现行 **C23 Disc** | **−0.64% PASS** | **保持 0.698**，规格锁 C23 |
| enve-ses-4-7 | weight | 0.720 | [待核]（旧代 49/56；二义） | [未取得]（ENVE 404） | **[未取得]** | ENVE 官网 403；现行 SES 4.5（1432g）属新代，不可替代旧 4.7 | — | 旧代 49/56；新代 4.5 不可混用 | — | **保持 0.720 且保持 [待核]**；规格须写"锁旧代 4.7（49/56）" |
| enve-ses-3-4 | weight | 0.675 | 旧 38/42；新 39/43、1390g→[待核]（二义） | 新代 1380g±3%→690（FAIL） | **690 g**（对重 1380 g ±3%） | ENVE 官方德文/英文产品页（摘要）：[enve.com/de/products/ses-3-4](https://enve.com/de/products/ses-3-4)、[enve.com/products/ses-3-4](https://enve.com/products/ses-3-4)（直取 403） | 1 官方（页面摘要） | **新代 SES 3.4**：38/42mm、25mm 内宽，对重 1380g ±3%；catalog 深度 38、框 38/42 即新代口径 | **−2.17% FAIL** | **改 catalog 0.675 → 0.690**；**撤销审计/规格"新 39/43、1390g"注记**，改"新代 38/42、25mm 内宽、1380g ±3%"，并在 catalog/规格写明"新代 SES 3.4（38/42）" |
| enve-ses-6-7 | weight | 0.775 | 新款 1457g（±3%）→FAIL，建议 0.729 或锁旧代补旧代值 | 与规格同（1457g→728.5） | **728.5 g**（对重 1457 g ±2%） | ENVE 官方规格表经授权零售商/媒体转引：[Bikebug SES 6.7](https://www.bikebug.com/enve-ses-6-7-disc-brake-wheels/)、Golden Sports；官方规格表 PDF [SES-6.7_Spec_Sheet.pdf](https://support.enve.com/hc/en-us/article_attachments/6203642618523/SES-6.7_Spec_Sheet.pdf)（enve.com 403、support.enve.com Cloudflare） | 2 授权零售商（引 ENVE 官方规格表），多源一致 | 新款 SES 6.7：60mm、23mm 内宽，对重 1457g **±2%**（规格写 ±3% 为误引）；catalog 深度 60 即新款 | **+6.38% FAIL**（±2% 上限 743.07 单轮仍 <775） | **改 catalog 0.775 → 0.7285**；规格把 ±3% 改 ±2%；锁定"新款 SES 6.7（60mm/23mm 内宽）" |
| cadex-50-ultra | weight | 0.675 | 对重 1349g（PASS 参考） | 参考 PASS | 674.5 g（对重 1349 g） | 规格原引 Giant Sydney（4 级，本轮未重取） | 4 零售商 | 碳辐条 | **0.00% PASS** | **保持 0.675（参考 PASS，本轮未重验）** |
| cadex-65 | weight | 0.751 | [待核] | 1522g 对重→761（媒体实测，PASS） | **761 g**（对重 1522 g，首骑实测） | [Cyclingnews CADEX 65 first ride review](https://www.cyclingnews.com/reviews/cadex-65-wheelset-first-ride-review) | 3 媒体实测（官方 cadex-cycling.com 本次超时） | 对重实测；CADEX 65 Disc Tubeless 2021 碳辐条代；官方未单独披露对重 | **−1.31% PASS** | **PASS：升级为已核实（媒体实测口径）**，catalog 保持 0.751；规格加注"媒体实测；官方声称待补" |
| dt-swiss-arc-1100-50 | weight | 0.736 | [待核] | [未取得]（保持 [待核]） | **[未取得]**（现售第三代 DB 官方 from 1299g，非同一型号） | [DT Swiss ARC 1100 DICUT DB 现行页](https://www.dtswiss.com/en/wheels/wheels-road/aero/arc-1100-dicut-db)；[ARC 1100 DICUT（圈刹 48/62/80, from 1527g）](https://www.dtswiss.com/en/wheels/wheels-road/aero/arc-1100-dicut) | 1 官方（用于确认代际，非给 50mm 的 g 值） | 官方现行第三代 disc 仅 38/55/65/85mm（22mm 内宽，180 DICUT）；**50mm 已不在现行产品线 → catalog 属旧代** | — | **保持 0.736 且保持 [待核]**；**不得**把现行 "from 1299g" 或圈刹 1527g 套到 50mm；规格/catalog 锁代际"旧代 ARC 1100 DICUT 50 DB" |
| dt-swiss-erc-1100-35 | weight | 0.695 | [待核] | [未取得] | **699 g**（页级 "Weight per set from 1398 g"） | [DT Swiss ERC 1100 DICUT 官方页](https://www.dtswiss.com/en/wheels/wheels-road/endurance/erc-1100-dicut) | 1 官方（直取；页级 from 值，35/45 两框高共用，最轻为 35） | 现行 ERC 1100 DICUT（35/45mm，180 Ratchet EXP 36，SINC，有钩真空）；页级"from 1398g 对重"（框高 35 为最轻配置属推断：即便 1398g 属 45mm，35mm 只会更轻，0.695 的 PASS 裕度仍成立；仍建议补逐框高官方值） | **−0.57% PASS** | **PASS：升级为已核实**（0.695 保持；规格注"官方页 from 值，非逐框高单列"）；若后续拿到逐框高 35mm 独立值再精修 |
| fulcrum-speed-40-db | weight | 0.735（保真代理已从 0.710 改） | 0.735（1470g 对重） | 1470g 对重→735（PASS） | **735 g**（对重 1470 g） | [Fulcrum 官方新闻页 SPEED 40 DB](https://www.fulcrumwheels.com/en/news/SPEED-40-DB) | 1 官方（直取） | 40mm、19mm 内宽、26.5mm 外宽、2-Way Fit、USB 陶瓷轴承 | **0.00% PASS** | **保持 0.735；已落码的 0.710→0.735 正确，保留** |

### B. 车架重量（56 号车架，官方宣称）

| id / 对象 | 参数 | catalog | 规格建议 | 审计新值 | 核实值 | 来源（URL） | 等级 | 口径 | dev% | 裁决 |
|---|---|---|---|---|---|---|---|---|---|---|
| logan-roubaix | weight | 0.920 | [待核]（S-Works 宣称值未取得） | 825–828 g（S-Works SL8 FACT 12R，喷漆），FAIL | **825 g**（同页 Product Details 另写 **828 g**；两处均官方） | [Specialized S-Works Roubaix SL8 Frameset（FACT 12R）官方页](https://www.specialized.com/us/en/s-works-roubaix-sl8-frameset-fact-12r-carbon/p/4263272) | 1 官方（直取） | **仅车架重**（S-Works FACT 12R 碳布，56 号）；同页 "Weight 2.11 kg / Weight Size 56" 是**完整 frameset（车架+前叉+座管）**口径，**不得**当车架重；本地页面营销段 825 g 与 Product Details 828 g 并存，属地区/文案差 3 g | **+11.52% FAIL**（对 825）；+11.11%（对 828）均 FAIL | **改 catalog 0.920 → 0.825**（并注"官方同页另写 828g"）；规格把 [待核] 升为"官方 825/828g（S-Works FACT 12R 车架，56 号）"。**前提**：资产指代 S-Works Roubaix SL8；若为 FACT 10R 非 S-Works 版，825g 不适用，需另取官方值（不得混用） |
| logan-venge（Venge ViAS 2018） | weight | 0.890 | [待核]（1000–1200g 量级未取得） | [未取得]（不得反推） | **[未取得]** | 审计已核：Cyclingnews 2018 仅称新 Venge 车架 960g、比 ViAS 模块轻 460g，无法得 ViAS 车架重；Specialized 官方 ViAS 车架页无重量文本 | — | 56 号喷漆车架；"模块"口径不明 | — | **保持 0.890 且保持 [待核]**；禁止用 1420g 等反推，禁止宣称 PASS |
| logan-allez-sprint | weight | 1.180 | [待核]（常见 1500–1700g，catalog 偏轻） | 媒体实测 1511g（52 号）口径未确认，保持 [待核] | **[未取得 56 号官方值]**；仅候选：1511 g（52 号，是否含前叉未确认，媒体） | [Velo 2022 Allez Sprint 评测](https://velo.outsideonline.com/road/road-gear/2022-specialized-allez-sprint-review/) | 3 媒体（非 56 号、口径未定） | D'Aluisio Smartweld 铝合金；56 号、车架裸重口径未取得 | — | **保持 1.180 且保持 [待核]**；不得把 1511g→0.756 类换算写入 catalog |
| logan-tarmac-sl7 | weight | 0.790 | 800g（56 号官称）→PASS 参考 | 0.790 vs 800 PASS（参考） | 800 g（56 号官方宣称，规格既有口径；本轮未重取） | 规格原注（官方 800g，56 号） | 官方（既有，未重验） | 56 号车架（FACT 10R，S-Works 同布？按规格口径） | **−1.25% PASS** | **保持 0.790** |
| logan-tarmac-sl8 | weight | 0.685 | 685g → PASS 参考 | 参考 PASS | 685 g | 规格既有口径（本轮未重取） | 官方（既有，未重验） | 56 号 S-Works FACT 12R | **0.00% PASS** | **保持 0.685** |
| logan-aethos | weight | 0.585 | 585g → PASS 参考 | 参考 PASS | 585 g | 规格既有口径（本轮未重取） | 官方（既有，未重验） | 56 号 S-Works Aethos FACT 12R | **0.00% PASS** | **保持 0.585** |

### C. 套件整组重量

| id / 对象 | 参数 | catalog | 规格建议 | 审计新值 | 核实值 | 来源（URL） | 等级 | 口径（含/不含件） | dev% | 裁决 |
|---|---|---|---|---|---|---|---|---|---|---|
| 105-di2（Shimano 105 Di2 R7150/R7170） | weight | 2.992（曲柄 50/34、飞轮 11-34） | [待核]（公开口径 ~2970–2990g） | 2992 g（零售商，PASS；建议 Shimano 官方复核） | **2,992 g**（整组宣称；分件合计 2,995.2 g） | [BikeRadar 105 Di2 发布报道](https://www.bikeradar.com/news/shimano-105-di2-r7150)（2022-06-29，直取，"Shimano 105 Di2 R7150 is claimed to weigh 2,992g for the complete groupset"） | 3 媒体转述官方宣称（引 Shimano 分件表） | 整组：RD 302 / FD 142 / FC 50T 172.5 765.6 / ST 对 423 / 油管 110 / BR 卡钳对 282 / CS 11-34 361 / 电池 53 / SM-RT70 碟片对 285.6 / SD300×2 19 / CN-M7100 链 252；**不含脚踏、中轴、功率计**；含碟片/卡钳/电池/线管。曲柄 52/36 与 11-36 飞轮为可选非称重配 | **0.00% PASS** | **PASS：规格把 [待核] 升为"官方宣称 2,992g（BikeRadar 引 Shimano，口径如上）"**；catalog 保持 2.992 |
| ultegra-di2（Shimano Ultegra Di2 R8150/R8170） | weight | 2.716（52/36、11-30） | [待核] | 2716 g（零售商，PASS） | **2,716 g**（Shimano 宣称） | [BikeRadar Ultegra R8100 首发报道](https://bikeradar.com/news/shimano-ultegra-r8100-first-look)（"Shimano claims that the R8100-series groupset weighs 2,716g, just 278g heavier than an equivalent Dura-Ace R9200"） | 3 媒体转述官方宣称 | 2×12 Di2 油碟整组；Shimano 组重口径不含脚踏/中轴，不含功率计；含碟片卡钳与电子件（按同口径）；52/36、11-30 为称重/展示配置，具体逐件表未单列 | **0.00% PASS** | **PASS：规格升为"官方宣称 2,716g（经 BikeRadar）"**；catalog 保持 2.716 |
| dura-ace-di2（Shimano Dura-Ace Di2 R9250/R9270） | weight | 2.438（54/40、11-34） | [待核] | 2438.5 g（Triathlete 实测，二手引用，−0.02% PASS） | **2,438 g**（Shimano 宣称；Dura-Ace R9200 等效组 = 2,716 − 278；另 Triathlete 实测 2,438.5 g） | [BikeRadar Ultegra R8100 首发报道](https://bikeradar.com/news/shimano-ultegra-r8100-first-look)（给出 2,716 与 +278g 关系）；Triathlete 实测经二手引用 | 3 媒体（官方宣称推算 + 媒体实测） | 2×12 Di2 油碟整组，不含功率计/脚踏/中轴；**54/40+11-34 的精确称重配比未在来源单列**，2,438g 为等效组宣称值；实测 2,438.5g 支撑 g 级量级 | **0.00% PASS**（对 2,438）；−0.02% 对 2438.5 | **PASS：规格升为"Shimano 宣称 2,438g（经 BikeRadar；Dura-Ace 等效组），实测 2,438.5g（Triathlete 二手）"**；catalog 保持 2.438；注"11-34 配比未单列" |
| sram-red-axs（SRAM RED AXS 2024） | weight / 配置 | 2.496 / 48-35T · **10-36T** | [待核]（官方 FAQ 专文） | 2496 g（官方标准配置 48/35 带功率计 + 172.5 + 10-28T + 160mm 碟片），PASS；注意 catalog 10-36 ≠ 官方称重 10-28 | **2,496 g**（带功率计；**10-28T** 飞轮） | [SRAM 官方支持页 RED AXS 重量](https://support.sram.com/hc/en-us/articles/25564525969563-How-much-does-the-RED-AXS-groupset-weigh-Is-it-lighter-than-the-previous-version)（摘要）；[road.cc 2024-05-15](https://road.cc/content/tech-news/new-sram-red-axs-lightest-electronic-groupset-ever-308357)（口径明细） | 1 官方（支持页摘要）+ 3 媒体核对 | **新 RED AXS（2024）**；标准配置：48/35T 带功率计、172.5mm 曲柄、**10-28T** 飞轮、160mm 碟片、电池、刹车油、卡钳座/硬件；飞轮 180g、**中轴 76g 另计**；无功率计整组 2,461g；支持页称售后套件含 Hammerhead Karoo 码表（不计重）；旧 RED AXS eTap 代不同 | **0.00% PASS（仅当 10-28T 口径）**；10-36T 口径下 **[待核]** | **裁决：2,496 只能对 10-28T 官方标准配置判 PASS。** 现状 catalog 写 10-36T → 口径不匹配：**首选改 catalog cassette `10-36T → 10-28T`，weight 保持 2.496 → PASS**；若设计必须保留 10-36T，则**重量不得宣称 PASS，保持 [待核]**（官方未单列 10-36 整组重，禁止加 50g 反推）。规格/catalog 注"新 RED AXS（2024），带功率计，10-28T 标准配置" |

### D. 几何真值核实（56 号；Specialized 官方几何表，均页面直取，等级 1）

官方来源统一：
- SL7 2022：<https://www.specialized-onlinestore.jp/geometry/road/2022/sw-tarmac-sl7-frm-g.html>
- Venge ViAS 2018：<https://www.specialized-onlinestore.jp/geometry/2018/S-Works-Venge-ViAS-Frameset.html>
- Aethos 2023：<https://www.specialized-onlinestore.jp/geometry/road/2023/sw-aethos-frm-g.html>
- SL8 2025：<https://www.specialized-onlinestore.jp/geometry/road/2025/tarmac-sl8-frm-g.html>
- Roubaix SL8 2025：<https://www.specialized-onlinestore.jp/geometry/road/2025/roubaix-sl8-comp-g.html>（US S-Works Roubaix SL8 Frameset 官方页几何同：605/389/73°/73.5°/1012）
- Allez Sprint 2024：<https://www.specialized-onlinestore.jp/geometry/road/2024/allez-sprint-frm-g.html>

| 车型 | 参数 | catalog | 规格真值 | 审计提示 | 官方核实值 | dev%（catalog vs 官方） | 裁决 |
|---|---|---|---|---|---|---|---|
| TARMAC SL7 | stack | 555 | 555（硬修正 575→555） | 审计提示"算术/真值可能有问题（555 还是 565？）" | **555**（2022 SL7 官方几何；565 是 SL8 的 stem stack 573 系/非 SL7 56 值） | 0.00% PASS | **规格 555 正确；审计提示不成立；catalog 555 保持**（575→555 已正确落码，无需撤销） |
| TARMAC SL7 | reach | 395 | 398 | — | **398** | **−0.75% PASS** | catalog 保持 395；规格真值 398 正确；**无需为"修正"改 catalog** |
| TARMAC SL7 | headAngle | 73.3 | 73.5 | — | **73.5** | −0.27% PASS | 保持 |
| TARMAC SL7 | seatAngle | 74.0 | 73.5 | — | **73.5** | +0.68% PASS | 保持；规格偏差列 +1.35% 为旧算术误，应为 +0.68% |
| TARMAC SL7 | wheelbase | 1008 | 991 | — | **991** | +1.72% PASS | 保持 |
| SL8 | stack | 570 | 565 | — | **565**（Frame Stack 565；Stack to Stem 573） | +0.88% PASS | 保持；规格真值正确 |
| SL8 | reach | 396 | 395 | — | **395**（Frame Reach 395；Reach to Stem 393） | +0.25% PASS | 保持 |
| SL8 | headAngle | 73.3 | 73.5 | — | **73.5** | −0.27% PASS | 保持 |
| SL8 | seatAngle | 74.2 | 73.5 | — | **73.5** | +0.95% PASS | 保持 |
| SL8 | wheelbase | 991 | 991 | — | **991** | 0.00% PASS | **规格 991 正确（官方 991）**；"软建议 1010→991"已落，catalog 991 保持 |
| VENGE ViAS 2018 | stack | 554 | 564 | — | **564** | −1.77% PASS | 保持（官方确认 564，非 554；554 为 catalog 值，PASS） |
| VENGE ViAS 2018 | reach | 395 | 395（硬修正 408→395） | 待核"395 出处" | **395** | 0.00% PASS | **官方 395，规格硬修正正确，catalog 已落码 395 保持** |
| VENGE ViAS 2018 | headAngle | 73.5 | 73.5 | — | **73.5** | 0.00% PASS | 保持 |
| VENGE ViAS 2018 | seatAngle | 73.25 | 73.25（硬修正 76.0→73.25） | 待核"73.25 出处" | **73.25** | 0.00% PASS | **官方 73.25，规格硬修正正确，catalog 已落码 73.25 保持** |
| VENGE ViAS 2018 | wheelbase | 1003 | 992 | — | **992** | +1.11% PASS | 保持（规格真值 992 正确） |
| AETHOS（2023） | stack | **577** | **580** | 未提示 | **565** | **+2.12% FAIL** | **规格真值 580 错误 → 撤销；catalog stack 577 → 565**（见红旗 R1） |
| AETHOS（2023） | reach | 398 | **391** | 未提示 | **395** | +0.76% PASS | **规格真值 391 错误 → 改 395**；catalog 保持 398（PASS） |
| AETHOS（2023） | headAngle | 73.5 | **73.0** | — | **73.5** | 0.00% PASS | 规格真值 73.0 错误 → 改 73.5；catalog 保持 |
| AETHOS（2023） | seatAngle | 74.3 | **74.0** | — | **73.5** | +1.09% PASS | 规格真值 74.0 错误 → 改 73.5；catalog 保持 |
| AETHOS（2023） | wheelbase | 1008 | **998** | — | **991** | +1.72% PASS | 规格真值 998 错误 → 改 991；catalog 保持 |
| ROUBAIX SL8 | stack | 601 | 605 | — | **605** | −0.66% PASS | 保持 |
| ROUBAIX SL8 | reach | 388 | 389 | — | **389** | −0.26% PASS | 保持 |
| ROUBAIX SL8 | headAngle | 73.0 | 73.0 | — | **73.0** | 0.00% PASS | 保持 |
| ROUBAIX SL8 | seatAngle | 74.5 | 73.5 | — | **73.5** | +1.36% PASS | 保持 |
| ROUBAIX SL8 | wheelbase | 1020 | **1031** | 未提示 | **1012** | +0.79% PASS | **规格真值 1031 错误 → 改 1012；catalog 1020 保持（PASS）** |
| ALLEZ SPRINT | stack | 564 | 558 | — | **558** | +1.08% PASS | 保持；规格真值正确 |
| ALLEZ SPRINT | reach | 404 | 398 | — | **398** | +1.51% PASS | 保持 |
| ALLEZ SPRINT | headAngle | 73.6 | 73.5 | — | **73.5** | +0.14% PASS | 保持 |
| ALLEZ SPRINT | seatAngle | 74.5 | 73.5 | — | **73.5** | +1.36% PASS | 保持 |
| ALLEZ SPRINT | wheelbase | 1005 | 992 | — | **992** | +1.31% PASS | 保持 |

几何结论：**SL7 stack=555 ✓、Venge reach=395 ✓、Venge seatAngle=73.25 ✓、SL8 wheelbase=991 ✓、SL7 reach=398 / seat=73.5 ✓、Roubaix wb=1012（规格 1031 错）**；**AETHOS 五项真值全错**（规格表中 580/391/73.0/74.0/998 无官方出处，官方 565/395/73.5/73.5/991，形状与 SL8 同源）。AETHOS 官方来源为 Specialized 日本官方店几何页，本次为单源直取，建议用 US 官方产品页（<https://www.specialized.com/us/en/s-works-aethos-shimano-dura-ace-di2/p/4221534>，含几何表）或 geometrygeeks 复核后再作为最终定稿；但即使按"单源官方"处理，规格 580 也必须撤回。

---

## ② 红旗与风险

### 必须撤销 / 修订的规格"硬修正"与真值
1. **【最高优先 P0】bora-ultra-wto-60：撤销硬修正 0.698→0.765。** 官方现行 C23 Disc 对重 1395 g（单轮 697.5），catalog 原值 0.698 偏差仅 +0.07% PASS。规格引用的 1530 g 来自旧代（2021 微站、N3W 口径），而同一规格表已采用 C23 的 45 两款（1325/1405），代际不自洽。数据保真代理已按规格把 catalog 改成 0.765（+9.68% FAIL）——**这是把正确数据改错的实例**，必须回退到 0.698 并锁 C23。若资产确实要表现旧代 Bora Ultra WTO 60（1530 g），则须整表切回旧代口径（45 也要换旧代值），并显式注代际；不能只改重量不改代际。
2. **撤销/修订 AETHOS 规格真值（规格 §2.2 表）：580/391/73.0/74.0/998 → 官方 565/395/73.5/73.5/991。** 原真值无出处；若按原真值审计，catalog stack 577 会误判 PASS（−0.52%），但按官方 565 是 **+2.12% FAIL**，须改 catalog 577→565。reach 仍 PASS。AETHOS 的 5 个规格真值全错，属系统性抄错。
3. **修订 ROUBAIX SL8 规格真值 wheelbase 1031 → 1012。** 原值有 +1.9% 误差（相对官方），catalog 1020 实际 PASS（+0.79%），不得据此改 catalog。
4. **SL7 stack 555 正确；审计"555 还是 565"的提示不成立**（565 为其他型号/表头量）。575→555 硬修正保留，catalog 555 不得改回 575。
5. **Venge ViAS 2018 官方 56：stack 564 / reach 395 / head 73.5 / seat 73.25 / wb 992**——规格的 reach 395、seat 73.25 硬修正正确，保留；catalog 已落码正确（stack 554 为 catalog 现值 PASS，官方 564，勿误改成 564）。
6. **ENVE SES 3.4 注记错误：** 规格/审计写"新款 39/43、1390g"；ENVE 官方现行 SES 3.4 为 **38/42、25mm 内宽、1380g ±3%**。按新代口径 catalog 0.675 应改 0.690（−2.17% FAIL）；规格需把"39/43"改"38/42"、1390 改 1380±3%。
7. **ENVE SES 6.7 公差：** 规格写 1457g ±3%，来源一致为 **±2%**；建议改注 ±2%，目标值 0.7285 不变（±2% 上限下仍 FAIL）。
8. **DT Swiss ARC 1100 DICUT 50 代际红旗：** 官方现行第三代 disc 产品线只有 38/55/65/85mm（from 1299g），无 50mm；catalog 的 50mm 是旧代。**不得**用 1299g 或圈刹版 1527g 去改 0.736；只能保持 [待核] 并锁"旧代 50 DB"。
9. **Zipp 口径红旗：** 404 与 454 的官方值都是"最轻配置"口径——404 为 **不含垫条气嘴**（1559g），454 为 **含垫条气嘴**（1400g）；353 官方摘要未说明是否含附件（1308g）。这些口径差异足以让 404 在"含附件实测"口径下再重 30–50g，因此规格必须逐款写口径与代际（404=B1、454=C1、353=A1），不能混用旧代声称值（404 旧代 1450/1470g）。
10. **303 Firecrest 是口径敏感项：** 官方声称 1352g（不含垫条气嘴锁环）与 catalog 0.676 精确吻合；媒体实测 1409g（含附件）对应 704.5（−4.05%）。规格必须明确"采用 Zipp 声称口径"，否则同一 catalog 值会被不同审计判 PASS/FAIL。
11. **SRAM RED AXS 齿数-重量口径错配（P0/P1 之间）：** 2,496g 官方标准配置是 10-28T；catalog 展示 10-36T。不处理就宣称 PASS 属口径造假。必须改配置或降 [待核]。
12. **Shimano 组重口径：** 2,992 / 2,716 / 2,438 均为官方宣称（经权威媒体），不含脚踏、中轴、功率计；含碟片卡钳与电子件（按 105 分件表）。Dura-Ace 的 11-34 + 54/40 精确配比未经来源单列，只能按"等效组宣称 2,438g + 实测 2,438.5g"入档，不得声称"逐件官方 g 级页"。
13. **数据保真代理并行写 catalog 风险：** catalog 读取时点已被改成 bora 0.765、fulcrum 0.735；本裁决要求 bora 回退 0.698、fulcrum 保持 0.735。执行动作清单前必须重读 catalog 确认当前值（代理可能继续改动），且不要让本文件之外的其他写域改动。
14. **不要用 Parallel fallback 绕过被拦的 ENVE/CADEX/Zipp 官方页**（需用户批准）；相关值已按证据等级降级标注。
15. **AETHOS 几何单一来源风险：** 官方 JP 页为 1 级但单源；建议 US 官方/Aethos 页与 geometrygeeks 双核后再定稿（尤其 stack 565）。

### 仍保持 [待核] 的清单（不得计分、不得宣称）
- **轮组：** enve-ses-4-7（0.720，锁旧代 49/56）、dt-swiss-arc-1100-50（0.736，锁旧代 50mm DB，现行第三代无此型号）。另：zipp-303-s、cadex-50-ultra 为既有参考 PASS（本轮未重验）；zipp-303-firecrest 仅在"官方声称口径"下 PASS（实测口径 FAIL）；zipp-353-nsw 官方值为页面摘要（建议二次页级复核，但可先按官方级入档）。
- **车架重量：** logan-venge（0.890，Venge ViAS 2018，无官方/媒体 56 号车架 g 值，禁止反推）、logan-allez-sprint（1.180，无 56 号官方值；1511g@52 号 仅备查）。
- **SRAM RED AXS weight：** 若 catalog 保留 10-36T，则 2.496 保持 [待核]（仅 10-28T 配置可 PASS）。

---

## ③ 给数据保真 / 规格维护的可执行动作清单

### 3.1 catalog（`apps/uniapp/src/lib/catalog.ts`）必须修改项
| # | id | 字段（行号，读取时点） | 旧值 → 新值 | 依据等级 | 备注 |
|---|---|---|---|---|---|
| C1 | bora-ultra-wto-60 | weight（:190） | **0.765 → 0.698**（回退） | 1 官方（C23 对重 1395g） | 撤销已落码的错误硬修正；并注代际"Bora Ultra WTO 60 C23 Disc" |
| C2 | zipp-454-nsw | weight（:124） | 0.679 → **0.700** | 1 官方（支持页摘要 + SRAM 对比页 1400g） | 对重 1400 含垫条气嘴、12mm 桶轴 + XDR |
| C3 | zipp-404-firecrest | weight（:135） | 0.735 → **0.7795**（或 0.780，注"1559g/2"） | 1 官方（WH-404-FTLD-B1 直取） | 口径：最轻配置估值，不含垫条气嘴；B1 代 |
| C4 | zipp-353-nsw | weight（:157） | 0.628 → **0.654** | 1 官方（支持页摘要） | 1308g/2；建议二次复核 |
| C5 | enve-ses-3-4 | weight（:223） | 0.675 → **0.690** | 1 官方（ENVE 页摘要，38/42、25mm 内宽、1380g±3%） | 注"新代 SES 3.4"；撤"39/43、1390g" |
| C6 | enve-ses-6-7 | weight（:234） | 0.775 → **0.7285** | 2 授权零售商引 ENVE 官方规格表（1457g±2%） | 注"新款 SES 6.7，60/23mm 内宽" |
| C7 | logan-roubaix | weight（:56） | 0.920 → **0.825** | 1 官方（S-Works Roubaix SL8 FACT 12R 车架，56 号；同页另写 828g） | 仅车架重口径；勿用 2.11kg frameset 重量；若资产实为 FACT 10R 需另议 |
| C8 | logan-aethos | geometry.stack（:35） | 577 → **565** | 1 官方（Specialized JP 几何页，56 号） | 其余四项（398/73.5/74.3/1008）对官方 395/73.5/73.5/991 仍 PASS（最大 +1.72%），不改；建议双核后定稿 |
| C9 | sram-red-axs | cassette（:333） | 10-36T → **10-28T**（与 2.496 官方称重配对齐） | 1 官方（SRAM 支持页摘要）+ 3 媒体明细 | weight 2.496 保持；若业务必须 10-36T，则撤销此修改并改 weight 为 [待核]（代码层不能留假 PASS） |
| — |（不改）| zipp-454/404 等 depth 字段 | 53/58 保持 | — | 53 为前框深，catalog 约定属既有；不要改成 58 |
| — |（不改）| roval-rapide-c38 0.795、cadex-65 0.751、dt-er erc 0.695、bora-ultra-wto-45 0.663、bora-wto-45 0.698、fulcrum 0.735、zipp-303-s 0.765、zipp-303-firecrest 0.676、SL7/VENGE/SL8/ROUBAIX/ALLEZ 几何与 SL8/AETHOS/SL7 车架重 | 保持 | — | 保持即 PASS；fulcrum 0.735 已正确落码 |
| — |（保持但注）| zipp-303-firecrest | weight 0.676 保持 | 3 媒体引 Zipp 声称 | 必须注明"声称口径不含垫条气嘴锁环"；若决定改用实测口径则改 0.7045（−4.05% FAIL，需规格批准口径） |

合计必须改 catalog：**9 条**（C1–C9），其中 C9 为条件性（保留 10-36T 则改 [待核] 而非改 cassette）。若不改 SRAM 齿数，实际数值修改 8 条。

### 3.2 规格（`docs/spec/现实还原规格.md`，由规格 owner 执行，不在本任务写域）修订项
1. §2.2 几何表 AETHOS：real 改为 **565 / 395 / 73.5 / 73.5 / 991**；重算推导列（catalog stack 577 对 565 → **+2.12% FAIL → 修正 565**；reach 398→+0.76%、head 0%、seat 74.3→+1.09%、wb 1008→+1.72%，均 PASS）。
2. §2.2 ROUBAIX SL8：wheelbase real 1031 → **1012**；catalog 1020 → +0.79% PASS。
3. §2.2 SL7：维持 555，删"审计疑 565"类注记；写明官方 56 号值 555/398/73.5/73.5/991。
4. §2.2 VENGE：写明官方 56 号 564/395/73.5/73.25/992；catalog stack 554（−1.77% PASS）不是错误。
5. §3 轮组表：
   - bora-ultra-wto-60：删硬修正 0.698→0.765；改"对重 1395g（C23 Disc）→ 697.5，catalog 0.698 PASS；锁 C23 代际"；如保留旧代说明，单列"旧 2021 代 1530g（N3W），不用于 catalog 0.698 判分"。
   - bora-ultra-wto-45 / bora-wto-45：写明 C23 Disc 对重 1325g / 1405g，catalog PASS。
   - fulcrum-speed-40-db：1470g 对重→735，catalog 0.735 PASS（硬修正已完成，移出硬修正清单）。
   - enve-ses-3-4：改注"**新代 38/42、25mm 内宽、1380g ±3% → 690**；catalog 0.675 → **改 0.690**"；删除"39/43、1390g"。
   - enve-ses-6-7：1457g **±2%** → 728.5；catalog 0.775 → 改 0.7285；硬修正计入（现"轮组硬修正 2 条"与行 120 的 FAIL 自相矛盾，统一为：硬修正 3 条且不含 bora-60：enve-ses-6-7、zipp-454-nsw、zipp-353-nsw、zipp-404-firecrest、enve-ses-3-4、fulcrum（已完成）… 建议规格改为清单化、逐项带来源与等级）。
   - zipp-454-nsw：1400g（含垫条气嘴、12mm 桶轴+XDR）→ 700；catalog 0.679 → 改 0.700；锁 C1。
   - zipp-353-nsw：1308g → 654；catalog 0.628 → 改 0.654；锁 A1。
   - zipp-404-firecrest：**1559g（不含垫条气嘴，最轻配置 12mm 桶轴+XDR）→ 779.5；catalog 0.735 → 改 0.7795；锁 B1 代**；旧代 1450/1470 注为历史。
   - zipp-303-firecrest：1352g 声称 → 676 PASS（0%）；实测 1409g → 704.5 FAIL（−4.05%）；**口径必须写明采用"Zipp 声称"口径**，否则改判。
   - roval-rapide-c38：1600g（含垫条、不含气嘴，前 714/后 886）→ 800；catalog 0.795 PASS（−0.63%）；原"约 1660g 疑 −4%"估错，删除/改。
   - cadex-65：1522g 媒体实测 → 761；catalog 0.751 PASS（−1.31%）；官方值待补。
   - dt-swiss-erc-1100-35：官方页 from 1398g 对重 → 699；catalog 0.695 PASS（−0.57%）；注"页级 from 值"。
   - dt-swiss-arc-1100-50：保持 [待核]；写明"现行官方第三代 disc 无 50mm；catalog 属旧代 50mm DB；1299g/1527g 均不适用"。
   - enve-ses-4-7：保持 [待核]；锁旧代 49/56（现行 4.5 不可用）。
6. §2.3 车架重量：
   - ROUBAIX：0.920 [待核] → **"官方 825g（营销段）/828g（Product Details），S-Works Roubaix SL8 FACT 12R 56 号车架；catalog 0.920 偏重 +11.5% FAIL → 修正 0.825"**；附注 2.11kg 是完整 frameset（含叉/座管）口径，不用于车架重。
   - VENGE：保持 [待核]（不得反推 1420g 等）。
   - ALLEZ：保持 [待核]（1511g 为 52 号媒体实测，非 56 号、口径未定）。
7. §4 套件表：105-di2、ultegra-di2、dura-ace-di2、sram-red-axs 重量全部从 [待核] 升级：
   - 105：**PASS**（官方宣称 2,992g，BikeRadar 引 Shimano，含/不含口径写入；分件合计 2,995.2g）。
   - Ultegra：**PASS**（官方宣称 2,716g，BikeRadar 引 Shimano）。
   - Dura-Ace：**PASS**（Shimano 宣称 2,438g，BikeRadar；Triathlete 实测 2,438.5g；注精确配比未单列）。
   - SRAM RED AXS：**仅对 10-28T 标准配置 PASS（2,496g 带功率计）；catalog 若保留 10-36T 则 [待核]**；注"新 RED AXS（2024）；含功率计 2,496g / 不含功率计 2,461g；中轴 76g 另计"。
8. 全表偏差算术统一重算（审计 S4：AETHOS seatAngle 写 +0.81% 实为 +0.41%（旧真值）；SL7 seat 写 +1.35% 实为 +0.68%）。
9. 通用：规格表每行加"代际+口径"列（对重/单轮、含不含胎垫气嘴锁环、含不含功率计/碟片/中轴），否则 [待核]→PASS 后仍会因口径反复。

### 3.3 验收口径（给评分方）
- 采信本裁决后，轮组重量可判分项：PASS = c38、303FC（声称口径）、303 S（参考）、bora-ultra-45、bora-wto-45、cadex-50（参考）、cadex-65（媒体）、dt-erc、fulcrum、bora-60（改回 0.698）；FAIL→改后 PASS = 454（0.700）、404（0.7795）、353（0.654）、enve-3.4（0.690）、enve-6.7（0.7285）；仍 [待核] = enve-4.7、dt-arc-50。
- 车架重：PASS = SL8（参考）、AETHOS（参考）、SL7（参考）、Roubaix（0.825 修改后）；[待核] = Venge、Allez。
- 套件：PASS = 105、Ultegra、Dura-Ace、SRAM（改 10-28 后）。
- 几何：全部 30 个参数点 PASS（catalog 仅 AETHOS stack 577→565 改后），规格真值修订 AETHOS 5 项 + Roubaix wb 1 项。

---

## ④ 未取得项与后续建议来源

| 未取得 / 降级项 | 现状 | 已尝试 | 后续建议来源（按优先级） |
|---|---|---|---|
| ENVE SES 4.7（旧代 49/56）对重 | 保持 [待核] 0.720 | enve.com 403；google/bing 未找到旧代可靠对重 | ENVE 官方支持/存档页（support.enve.com SES 4.7 规格表 PDF，经 Wayback Machine）；授权经销商旧规格（Bikebug/Competitive Cyclist 存档）；ENVE 官方客服 |
| DT Swiss ARC 1100 DICUT 50 DB（旧代）对重 | 保持 [待核] 0.736 | 官方现行页仅第三代 38/55/65/85 | DT Swiss 旧代规格表 PDF / product archive（2019–2022 版 ARC 1100 DICUT DB 50）；授权经销商规格页（bike24、Competitive Cyclist）；DT Swiss 客服确认旧代 50mm 对重 |
| Venge ViAS 2018 56 号车架重 | 保持 [待核] 0.890 | 审计已核官方 ViAS 页无 g 值；Cyclingnews 仅给模块差 | Specialized 2018 存档 frameset 页（Wayback）；2018 发布稿/白皮书；权威媒体独立称重（Cyclingnews/BikeRadar/Velo 2018 Venge ViAS 评测）；注意"模块/车架/喷漆"口径 |
| Allez Sprint（D'Aluisio Smartweld）56 号车架官方重 | 保持 [待核] 1.180 | 官方现行页无 56 号车架 g 值；Velo 1511g@52 号口径未定 | Specialized 官方产品页 Weight 栏（现行 Allez Sprint Frameset，56 号）；授权零售商规格；Velo/BikeRadar 实测（须确认是否含前叉与漆） |
| ENVE 官方页面直取 / support.enve.com Cloudflare | SES 3.4、6.7 值为官方页摘要/授权渠道 | 403 / Cloudflare | 用可见浏览器（bcdp，用户授权且已登录时）打开 enve.com 产品页与规格表 PDF 做页面级回读，升级为"官方直取" |
| Zipp 官方支持页（zipp support）Cloudflare | 454/353 为官方摘要 | Cloudflare 拦截 | 同上，浏览器页级回读 support.zipp.com 两篇重量文；或 SRAM 技术规格 PDF |
| Zipp 303 Firecrest 官方产品页/重量 | 仅媒体称重 + 声称 | wh-303-ftld-a1 404；service 页存在 | SRAM 官方 Zipp 303 Firecrest 产品页（找 B1/A1 正确 slug）或官方规格 PDF；Zipp 客服 |
| CADEX 65 官方值 | 媒体实测 1522g，catalog PASS | cadex-cycling.com 超时 | CADEX 中国/美国官方 65 产品页（规格→重量）；Giant 经销商规格表 |
| Specialized Aethos US 官方几何交叉核 | JP 官方单源（565/395/73.5/73.5/991） | 本轮仅 JP 几何页直取 | specialized.com US S-Works Aethos 产品页几何表（页面已存在，新抓取）/ geometrygeeks Aethos 2021；双核后定稿 |
| Shimano 组重"逐件官方 g 级页" | 仅官方宣称经 BikeRadar + 105 分件表 | shimano.com 未直取 | Shimano 官网 groupset 页（R9200/R8100/R7100 series 规格/重量）；Shimano 官方新闻资料包 PDF（press release）确认 2,992/2,716/2,438 与配比（尤其 Dura-Ace 11-34、Ultegra 11-30） |
| SRAM RED AXS 10-36T 配置重量 | 无官方值 | 官方仅给 10-28 标准配置 | SRAM 客服/支持页确认 10-36 整组重量；或权威媒体按 10-36 实测 |

---

## 附：证据等级统计（本轮，2027-01-01）
- **官方级（1 级）确认对象 18 项**：轮组重量 10（roval-rapide-c38、zipp-454-nsw、zipp-404-firecrest、zipp-353-nsw、bora-ultra-wto-45、bora-ultra-wto-60、bora-wto-45、enve-ses-3-4、dt-swiss-erc-1100-35、fulcrum-speed-40-db）；车架重量 1（Roubaix SL8 FACT 12R 825g）；套件 1（SRAM RED AXS 2,496g）；几何 6 款官方几何页（SL7、Venge ViAS 2018、Aethos 2023、SL8 2025、Roubaix SL8 2025、Allez Sprint 2024，30 个参数点）。
  - 其中"页面直取"：roval-rapide-c38、zipp-404-firecrest、bora-ultra-wto-45、bora-ultra-wto-60、bora-wto-45、dt-swiss-erc-1100-35、fulcrum-speed-40-db、Roubaix SL8 车架、6 款 Specialized 几何页；"官方页搜索摘要"：zipp-454-nsw（另有 SRAM 对比页直取 1400g）、zipp-353-nsw、enve-ses-3-4、SRAM RED AXS（支持页摘要）。
- 授权零售商引官方规格表（2 级）：1 项（ENVE SES 6.7，1457g ±2%）。
- 官方宣称经权威媒体转述（3 级）：3 项（Shimano 105 Di2 2,992g、Ultegra 2,716g、Dura-Ace 2,438g）。
- 权威媒体（3 级）：2 项（Zipp 303 Firecrest 实测口径、CADEX 65）。
- 4 级参考（本轮未重验）：zipp-303-s、cadex-50-ultra。
- 未取得：[待核] 5 项（ENVE SES 4.7、DT ARC 1100 DICUT 50、Venge ViAS 车架重、Allez Sprint 车架重；SRAM 10-36T 口径重量）。
