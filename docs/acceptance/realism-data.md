# 现实还原 · 参数级门禁结果（realism-data）

> 生成时间：2027-01-02T22:43:23+08:00 ｜ 脚本：`tools/acceptance/realism-data.mjs`（只读）
> 数据源：`apps/uniapp/src/lib/catalog.ts`（loader：esbuild bundle → import (apps/uniapp/node_modules/esbuild)）；真值源：`docs/spec/现实还原规格.md` §2.2 / §2.3 / §3 / §4（脚本现场解析规格表，未手抄）
> 口径：dev% = |catalog − real| / real × 100，≤2% 记 PASS；[待核] 与规格未给真值的项记 PENDING，不计分。

## 汇总

| 组 | 总项 | 计分项 | PASS | FAIL | [待核]/未给真值 | 组通过率 |
| --- | --- | --- | --- | --- | --- | --- |
| geometry | 30 | 30 | 30 | 0 | 0 | 100.0% |
| frame-weight | 6 | 4 | 4 | 0 | 2 | 100.0% |
| wheels | 38 | 17 | 17 | 0 | 21 | 100.0% |
| groupset-teeth | 8 | 8 | 8 | 0 | 0 | 100.0% |
| groupset-weight | 4 | 4 | 4 | 0 | 0 | 100.0% |
| **合计** | 86 | 63 | 63 | 0 | 23 | 100.0% |

- 计分项通过率：**100.0%**（63 / 63）；PASS 63 ｜ FAIL 0 ｜ PENDING 23（不计分）
- 硬修正（FAIL 且规格判定为硬修正）：**0** 项

## §2.2 车架几何（6 款 × 5 参数 = 30 项）

| 对象 | 参数 | catalog | real | dev% | 判定 | 规格行 | 代码证据 | 说明 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SL8 TARMAC SL8 | stack | 570 | 565 | 0.89% | PASS | docs/spec/现实还原规格.md:55 | apps/uniapp/src/lib/catalog.ts:29 |  |
| SL8 TARMAC SL8 | reach | 396 | 395 | 0.25% | PASS | docs/spec/现实还原规格.md:56 | apps/uniapp/src/lib/catalog.ts:29 |  |
| SL8 TARMAC SL8 | headAngle | 73.3 | 73.5 | 0.27% | PASS | docs/spec/现实还原规格.md:57 | apps/uniapp/src/lib/catalog.ts:29 |  |
| SL8 TARMAC SL8 | seatAngle | 74.2 | 73.5 | 0.95% | PASS | docs/spec/现实还原规格.md:58 | apps/uniapp/src/lib/catalog.ts:29 |  |
| SL8 TARMAC SL8 | wheelbase | 991 | 991 | 0.00% | PASS | docs/spec/现实还原规格.md:59 | apps/uniapp/src/lib/catalog.ts:29 |  |
| AETHOS AETHOS | stack | 565 | 565 | 0.00% | PASS | docs/spec/现实还原规格.md:60 | apps/uniapp/src/lib/catalog.ts:39 |  |
| AETHOS AETHOS | reach | 398 | 395 | 0.76% | PASS | docs/spec/现实还原规格.md:61 | apps/uniapp/src/lib/catalog.ts:39 |  |
| AETHOS AETHOS | headAngle | 73.5 | 73.5 | 0.00% | PASS | docs/spec/现实还原规格.md:62 | apps/uniapp/src/lib/catalog.ts:39 |  |
| AETHOS AETHOS | seatAngle | 74.3 | 73.5 | 1.09% | PASS | docs/spec/现实还原规格.md:63 | apps/uniapp/src/lib/catalog.ts:39 |  |
| AETHOS AETHOS | wheelbase | 1008 | 991 | 1.72% | PASS | docs/spec/现实还原规格.md:64 | apps/uniapp/src/lib/catalog.ts:39 |  |
| VENGE VENGE | stack | 554 | 564 | 1.77% | PASS | docs/spec/现实还原规格.md:65 | apps/uniapp/src/lib/catalog.ts:49 |  |
| VENGE VENGE | reach | 395 | 395 | 0.00% | PASS | docs/spec/现实还原规格.md:66 | apps/uniapp/src/lib/catalog.ts:49 |  |
| VENGE VENGE | headAngle | 73.5 | 73.5 | 0.00% | PASS | docs/spec/现实还原规格.md:67 | apps/uniapp/src/lib/catalog.ts:49 |  |
| VENGE VENGE | seatAngle | 73.25 | 73.25 | 0.00% | PASS | docs/spec/现实还原规格.md:68 | apps/uniapp/src/lib/catalog.ts:49 |  |
| VENGE VENGE | wheelbase | 1003 | 992 | 1.11% | PASS | docs/spec/现实还原规格.md:69 | apps/uniapp/src/lib/catalog.ts:49 |  |
| ROUBAIX ROUBAIX | stack | 601 | 605 | 0.66% | PASS | docs/spec/现实还原规格.md:70 | apps/uniapp/src/lib/catalog.ts:59 |  |
| ROUBAIX ROUBAIX | reach | 388 | 389 | 0.26% | PASS | docs/spec/现实还原规格.md:71 | apps/uniapp/src/lib/catalog.ts:59 |  |
| ROUBAIX ROUBAIX | headAngle | 73 | 73 | 0.00% | PASS | docs/spec/现实还原规格.md:72 | apps/uniapp/src/lib/catalog.ts:59 |  |
| ROUBAIX ROUBAIX | seatAngle | 74.5 | 73.5 | 1.36% | PASS | docs/spec/现实还原规格.md:73 | apps/uniapp/src/lib/catalog.ts:59 |  |
| ROUBAIX ROUBAIX | wheelbase | 1020 | 1012 | 0.79% | PASS | docs/spec/现实还原规格.md:74 | apps/uniapp/src/lib/catalog.ts:59 |  |
| ALLEZ SPRINT ALLEZ SPRINT | stack | 564 | 558 | 1.07% | PASS | docs/spec/现实还原规格.md:75 | apps/uniapp/src/lib/catalog.ts:69 |  |
| ALLEZ SPRINT ALLEZ SPRINT | reach | 404 | 398 | 1.51% | PASS | docs/spec/现实还原规格.md:76 | apps/uniapp/src/lib/catalog.ts:69 |  |
| ALLEZ SPRINT ALLEZ SPRINT | headAngle | 73.6 | 73.5 | 0.14% | PASS | docs/spec/现实还原规格.md:77 | apps/uniapp/src/lib/catalog.ts:69 |  |
| ALLEZ SPRINT ALLEZ SPRINT | seatAngle | 74.5 | 73.5 | 1.36% | PASS | docs/spec/现实还原规格.md:78 | apps/uniapp/src/lib/catalog.ts:69 |  |
| ALLEZ SPRINT ALLEZ SPRINT | wheelbase | 1005 | 992 | 1.31% | PASS | docs/spec/现实还原规格.md:79 | apps/uniapp/src/lib/catalog.ts:69 |  |
| SL7 TARMAC SL7 | stack | 555 | 555 | 0.00% | PASS | docs/spec/现实还原规格.md:80 | apps/uniapp/src/lib/catalog.ts:79 |  |
| SL7 TARMAC SL7 | reach | 395 | 398 | 0.75% | PASS | docs/spec/现实还原规格.md:81 | apps/uniapp/src/lib/catalog.ts:79 |  |
| SL7 TARMAC SL7 | headAngle | 73.3 | 73.5 | 0.27% | PASS | docs/spec/现实还原规格.md:82 | apps/uniapp/src/lib/catalog.ts:79 |  |
| SL7 TARMAC SL7 | seatAngle | 74 | 73.5 | 0.68% | PASS | docs/spec/现实还原规格.md:83 | apps/uniapp/src/lib/catalog.ts:79 |  |
| SL7 TARMAC SL7 | wheelbase | 1008 | 991 | 1.72% | PASS | docs/spec/现实还原规格.md:84 | apps/uniapp/src/lib/catalog.ts:79 |  |

## §2.3 车架重量（6 项）

| 对象 | 参数 | catalog | real | dev% | 判定 | 规格行 | 代码证据 | 说明 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SL8 TARMAC SL8 | weight(kg) | 0.685 | 0.685 | 0.00% | PASS | docs/spec/现实还原规格.md:92 | apps/uniapp/src/lib/catalog.ts:29 | 规格判定：0% PASS |
| AETHOS AETHOS | weight(kg) | 0.585 | 0.585 | 0.00% | PASS | docs/spec/现实还原规格.md:93 | apps/uniapp/src/lib/catalog.ts:39 | 规格判定：0% PASS |
| VENGE VENGE | weight(kg) | 0.89 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:94 | apps/uniapp/src/lib/catalog.ts:49 | 规格标记 [待核]，不计分：[待核]（S-Works Venge ViAS 公开宣称约 1000–1200 g 量级，未取得精确值） |
| ROUBAIX ROUBAIX | weight(kg) | 0.825 | 0.825 | 0.00% | PASS | docs/spec/现实还原规格.md:95 | apps/uniapp/src/lib/catalog.ts:59 | 规格判定：0% PASS（已修正原 0.920；2.11 kg 为完整 frameset 口径不用于车架重） |
| ALLEZ SPRINT ALLEZ SPRINT | weight(kg) | 1.18 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:96 | apps/uniapp/src/lib/catalog.ts:69 | 规格标记 [待核]，不计分：[待核]（铝合金绕圈车架常见公开区间 1500–1700 g，catalog 值明显偏轻） |
| SL7 TARMAC SL7 | weight(kg) | 0.79 | 0.8 | 1.25% | PASS | docs/spec/现实还原规格.md:97 | apps/uniapp/src/lib/catalog.ts:79 | 规格判定：−1.25% PASS |

## §3 轮组 depth / weight（19 款）

| 对象 | 参数 | catalog | real | dev% | 判定 | 规格行 | 代码证据 | 说明 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Roval Rapide CLX II | depth(mm) | 51 | 51 | 0.00% | PASS | docs/spec/现实还原规格.md:107 | apps/uniapp/src/lib/catalog.ts:93 | 框高真值取自规格 real 列"前 X mm 后 Y mm" |
| Roval Rapide CLX II | weight(kg) | 0.76 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:107 | apps/uniapp/src/lib/catalog.ts:93 | 规格对重精确值 [待核]，不计分；规格判定：PASS（口径吻合） |
| Roval Alpinist CLX II | depth(mm) | 33 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:108 | apps/uniapp/src/lib/catalog.ts:104 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Roval Alpinist CLX II | weight(kg) | 0.633 | 0.6325 | 0.08% | PASS | docs/spec/现实还原规格.md:108 | apps/uniapp/src/lib/catalog.ts:104 | 规格判定：0% PASS |
| Roval Rapide C38 | depth(mm) | 38 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:109 | apps/uniapp/src/lib/catalog.ts:115 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Roval Rapide C38 | weight(kg) | 0.795 | 0.8 | 0.63% | PASS | docs/spec/现实还原规格.md:109 | apps/uniapp/src/lib/catalog.ts:115 | 规格判定：PASS（官方级直取；原"约 1660 g 疑似 −4%"估计已撤销） |
| Zipp 454 NSW（Sawtooth 无钩真空） | depth(mm) | 53 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:110 | apps/uniapp/src/lib/catalog.ts:126 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Zipp 454 NSW（Sawtooth 无钩真空） | weight(kg) | 0.7 | 0.7 | 0.00% | PASS | docs/spec/现实还原规格.md:110 | apps/uniapp/src/lib/catalog.ts:126 | 规格判定：PASS（官方级；catalog 已按裁决修正） |
| Zipp 404 Firecrest（无钩真空碟刹） | depth(mm) | 58 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:111 | apps/uniapp/src/lib/catalog.ts:137 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Zipp 404 Firecrest（无钩真空碟刹） | weight(kg) | 0.7795 | 0.7795 | 0.00% | PASS | docs/spec/现实还原规格.md:111 | apps/uniapp/src/lib/catalog.ts:137 | 规格判定：PASS（官方级直取；旧代 1450/1470 g 声称不适用） |
| Zipp 303 Firecrest（碟刹） | depth(mm) | 40 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:112 | apps/uniapp/src/lib/catalog.ts:148 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Zipp 303 Firecrest（碟刹） | weight(kg) | 0.676 | 0.676 | 0.00% | PASS | docs/spec/现实还原规格.md:112 | apps/uniapp/src/lib/catalog.ts:148 | 规格判定：PASS（锁"Zipp 声称"口径，不得改用实测口径重判） |
| Zipp 353 NSW（波浪圈） | depth(mm) | 45 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:113 | apps/uniapp/src/lib/catalog.ts:159 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Zipp 353 NSW（波浪圈） | weight(kg) | 0.654 | 0.654 | 0.00% | PASS | docs/spec/现实还原规格.md:113 | apps/uniapp/src/lib/catalog.ts:159 | 规格判定：PASS（官方级页面摘要；建议二次复核） |
| Zipp 303 S（内胎兼容） | depth(mm) | 40 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:114 | apps/uniapp/src/lib/catalog.ts:170 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Zipp 303 S（内胎兼容） | weight(kg) | 0.765 | 0.765 | 0.00% | PASS | docs/spec/现实还原规格.md:114 | apps/uniapp/src/lib/catalog.ts:170 | 规格判定：0% PASS |
| Campagnolo Bora Ultra WTO 45（CULT 陶瓷轴承） | depth(mm) | 45 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:115 | apps/uniapp/src/lib/catalog.ts:181 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Campagnolo Bora Ultra WTO 45（CULT 陶瓷轴承） | weight(kg) | 0.663 | 0.6625 | 0.07% | PASS | docs/spec/现实还原规格.md:115 | apps/uniapp/src/lib/catalog.ts:181 | 规格判定：PASS（官方直取；锁 C23 Disc 代际） |
| Campagnolo Bora Ultra WTO 60 | depth(mm) | 60 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:116 | apps/uniapp/src/lib/catalog.ts:192 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Campagnolo Bora Ultra WTO 60 | weight(kg) | 0.698 | 0.6975 | 0.07% | PASS | docs/spec/现实还原规格.md:116 | apps/uniapp/src/lib/catalog.ts:192 | 规格判定：PASS（官方直取；锁 C23 Disc；旧 2021 代 1530 g N3W 不用于判分；已撤销 0.698→0.765 硬修正） |
| Campagnolo Bora WTO 45（USB 陶瓷轴承） | depth(mm) | 45 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:117 | apps/uniapp/src/lib/catalog.ts:203 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Campagnolo Bora WTO 45（USB 陶瓷轴承） | weight(kg) | 0.698 | 0.7025 | 0.64% | PASS | docs/spec/现实还原规格.md:117 | apps/uniapp/src/lib/catalog.ts:203 | 规格判定：PASS（官方直取；锁 C23 Disc 代际） |
| ENVE SES 4.7（旧代，前 49 / 后 56 mm） | depth(mm) | 49 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:118 | apps/uniapp/src/lib/catalog.ts:214 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| ENVE SES 4.7（旧代，前 49 / 后 56 mm） | weight(kg) | 0.72 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:118 | apps/uniapp/src/lib/catalog.ts:214 | 规格对重 [待核]，不计分；规格判定：[待核]（注意代际：catalog 49/56 为旧代） |
| ENVE SES 3.4 | depth(mm) | 38 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:119 | apps/uniapp/src/lib/catalog.ts:225 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| ENVE SES 3.4 | weight(kg) | 0.69 | 0.69 | 0.00% | PASS | docs/spec/现实还原规格.md:119 | apps/uniapp/src/lib/catalog.ts:225 | 规格判定：PASS（官方级页面摘要；已撤销"39/43、1390 g"错误注记） |
| ENVE SES 6.7 | depth(mm) | 60 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:120 | apps/uniapp/src/lib/catalog.ts:236 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| ENVE SES 6.7 | weight(kg) | 0.7285 | 0.7285 | 0.00% | PASS | docs/spec/现实还原规格.md:120 | apps/uniapp/src/lib/catalog.ts:236 | 规格判定：PASS（官方规格表 2 级；±2% 公差已订正） |
| CADEX 50 Ultra（碳辐条） | depth(mm) | 50 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:121 | apps/uniapp/src/lib/catalog.ts:247 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| CADEX 50 Ultra（碳辐条） | weight(kg) | 0.675 | 0.6745 | 0.07% | PASS | docs/spec/现实还原规格.md:121 | apps/uniapp/src/lib/catalog.ts:247 | 规格判定：0% PASS |
| CADEX 65 | depth(mm) | 65 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:122 | apps/uniapp/src/lib/catalog.ts:258 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| CADEX 65 | weight(kg) | 0.751 | 0.761 | 1.31% | PASS | docs/spec/现实还原规格.md:122 | apps/uniapp/src/lib/catalog.ts:258 | 规格判定：PASS（媒体实测口径；官方声称待补） |
| DT Swiss ARC 1100 DICUT 50（180 花鼓） | depth(mm) | 50 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:123 | apps/uniapp/src/lib/catalog.ts:269 | 规格 real 列存在新旧代际两套框高，版本二义 [待核]，不计分 |
| DT Swiss ARC 1100 DICUT 50（180 花鼓） | weight(kg) | 0.736 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:123 | apps/uniapp/src/lib/catalog.ts:269 | 规格对重 [待核]，不计分；规格判定：[待核]（锁旧代 50mm DB 代际） |
| DT Swiss ERC 1100 DICUT 35 | depth(mm) | 35 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:124 | apps/uniapp/src/lib/catalog.ts:280 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| DT Swiss ERC 1100 DICUT 35 | weight(kg) | 0.695 | 0.699 | 0.57% | PASS | docs/spec/现实还原规格.md:124 | apps/uniapp/src/lib/catalog.ts:280 | 规格判定：PASS（官方直取；页级 from 值非逐框高单列） |
| Fulcrum Speed 40 DB（2-Way Fit，内宽 19 mm） | depth(mm) | 40 | — | — | [待核]/PENDING | docs/spec/现实还原规格.md:125 | apps/uniapp/src/lib/catalog.ts:291 | 规格表未给出框高真值（仅原型型号名可推断，不记为 PASS），[待核] 不计分 |
| Fulcrum Speed 40 DB（2-Way Fit，内宽 19 mm） | weight(kg) | 0.735 | 0.735 | 0.00% | PASS | docs/spec/现实还原规格.md:125 | apps/uniapp/src/lib/catalog.ts:291 | 规格判定：PASS（官方直取；0.710→0.735 已落码） |

## §4 套件齿数（4 款 × 2）

| 对象 | 参数 | catalog | real | dev% | 判定 | 规格行 | 代码证据 | 说明 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Shimano 105 Di2 R7150（2×12 电子、油碟） | crank | 50/34 | 50/34 / 52/36 | 0.00% | PASS | docs/spec/现实还原规格.md:136 | apps/uniapp/src/lib/catalog.ts:305 | 齿数口径：属于厂商可选清单（规格判定：齿数 PASS，重量 PASS（官方宣称 3 级转述）；规格 catalog 列=50/34 |
| Shimano 105 Di2 R7150（2×12 电子、油碟） | cassette | 11-34 | 11-28 / 11-34 | 0.00% | PASS | docs/spec/现实还原规格.md:136 | apps/uniapp/src/lib/catalog.ts:305 | 齿数口径：属于厂商可选清单（规格判定：齿数 PASS，重量 PASS（官方宣称 3 级转述）；规格 catalog 列=11-34 |
| Shimano Ultegra Di2 R8150/R8170（2×12 电子、油碟） | crank | 52/36 | 50/34 / 52/36 | 0.00% | PASS | docs/spec/现实还原规格.md:137 | apps/uniapp/src/lib/catalog.ts:316 | 齿数口径：属于厂商可选清单（规格判定：齿数 PASS，重量 PASS（官方宣称 3 级转述））；规格 catalog 列=52/36 |
| Shimano Ultegra Di2 R8150/R8170（2×12 电子、油碟） | cassette | 11-30 | 11-28 / 11-30 / 11-34 | 0.00% | PASS | docs/spec/现实还原规格.md:137 | apps/uniapp/src/lib/catalog.ts:316 | 齿数口径：属于厂商可选清单（规格判定：齿数 PASS，重量 PASS（官方宣称 3 级转述））；规格 catalog 列=11-30 |
| Shimano Dura-Ace Di2 R9250/R9270（2×12 电子、油碟） | crank | 54/40 | 50/34 / 52/36 / 54/40 | 0.00% | PASS | docs/spec/现实还原规格.md:138 | apps/uniapp/src/lib/catalog.ts:327 | 齿数口径：属于厂商可选清单（规格判定：齿数 PASS，重量 PASS（按等效组宣称 2438 g）；规格 catalog 列=54/40 |
| Shimano Dura-Ace Di2 R9250/R9270（2×12 电子、油碟） | cassette | 11-34 | 11-28 / 11-30 / 11-34 | 0.00% | PASS | docs/spec/现实还原规格.md:138 | apps/uniapp/src/lib/catalog.ts:327 | 齿数口径：属于厂商可选清单（规格判定：齿数 PASS，重量 PASS（按等效组宣称 2438 g）；规格 catalog 列=11-34 |
| SRAM RED AXS 2×12 无线电子、油碟、带功率计 | crank | 48/35 | 46/33 / 48/35 / 50/37 / 52/39 / 54/41 | 0.00% | PASS | docs/spec/现实还原规格.md:139 | apps/uniapp/src/lib/catalog.ts:338 | 齿数口径：属于厂商可选清单（规格判定：齿数 PASS（cassette 已按标准称重配置修正为 10-28T），重量 PASS（仅对 10-28T 口径）；规格 catalog 列=48/35 |
| SRAM RED AXS 2×12 无线电子、油碟、带功率计 | cassette | 10-28 | 10-26 / 10-28 / 10-33 / 10-36 | 0.00% | PASS | docs/spec/现实还原规格.md:139 | apps/uniapp/src/lib/catalog.ts:338 | 齿数口径：属于厂商可选清单（规格判定：齿数 PASS（cassette 已按标准称重配置修正为 10-28T），重量 PASS（仅对 10-28T 口径）；规格 catalog 列=10-28 |

## §4 套件整组重量（4 项，[待核] 不计分）

| 对象 | 参数 | catalog | real | dev% | 判定 | 规格行 | 代码证据 | 说明 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Shimano 105 Di2 R7150（2×12 电子、油碟） | weight(kg) | 2.992 | 2.992 | 0.00% | PASS | docs/spec/现实还原规格.md:136 | apps/uniapp/src/lib/catalog.ts:305 | 规格判定：齿数 PASS，重量 PASS（官方宣称 3 级转述；口径如上） |
| Shimano Ultegra Di2 R8150/R8170（2×12 电子、油碟） | weight(kg) | 2.716 | 2.716 | 0.00% | PASS | docs/spec/现实还原规格.md:137 | apps/uniapp/src/lib/catalog.ts:316 | 规格判定：齿数 PASS，重量 PASS（官方宣称 3 级转述） |
| Shimano Dura-Ace Di2 R9250/R9270（2×12 电子、油碟） | weight(kg) | 2.438 | 2.438 | 0.00% | PASS | docs/spec/现实还原规格.md:138 | apps/uniapp/src/lib/catalog.ts:327 | 规格判定：齿数 PASS，重量 PASS（按等效组宣称 2438 g；配比未单列） |
| SRAM RED AXS 2×12 无线电子、油碟、带功率计 | weight(kg) | 2.496 | 2.496 | 0.00% | PASS | docs/spec/现实还原规格.md:139 | apps/uniapp/src/lib/catalog.ts:338 | 规格判定：齿数 PASS（cassette 已按标准称重配置修正为 10-28T），重量 PASS（仅对 10-28T 口径；10-36T 口径 [待核]） |

## 规格自相矛盾 / 口径冲突（供交付总裁决）

- 角色形象系统规格（未实现、全为规划）与功能细化清单 §3 F-NEW-005（角色系统：冲刺手/爬坡手权重评分）不是同一系统：前者为 3D 形象捏人，后者为角色契合度评分；验收时需分别计分，不能互相抵扣

## 参数级得分映射（§7.1）

| 编号 | 验收项 | 权重 | 计分项 | PASS | 组通过率 | 是否满分带内 |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | 车架几何 30 项 | 20% | 30 | 30 | 100.0% | 是 |
| P2 | 车架重量 6 项（3 项待核） | 10% | 4 | 4 | 100.0% | 是（按可判项） |
| P3 | 轮组重量/框高（待核 13 项 weight + 18 项 depth 无真值） | 12% | 17 | 17 | 100.0% | 是（按可判项） |
| P4 | 套件齿数 8 项 | 8% | 8 | 8 | 100.0% | 是 |
| P5 | 光照色温 3 档（需截屏取色 CCT 实测） | 3% | — | — | — | UNKNOWN（动态） |
| P6 | 风速 3 档（需运行时读取 RIDE_WEATHER_PRESETS） | 2% | — | — | — | UNKNOWN（动态） |

> P5/P6 不在静态参数表内：P5 需截屏取色转 CCT（双人目检），P6 需运行时断言 wind 落在蒲福风级区间；本脚本不对其给 PASS。98% 还要求视觉级加权 ≥95/100（§7.2 V1–V8 目检），当前未测 → 目标① 不能判 PASS。

## 本轮 FAIL（硬修正 / 阻断）清单

