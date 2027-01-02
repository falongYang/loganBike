// apps/uniapp/src/lib/catalog.ts
var FRAMES = [
  {
    id: "logan-tarmac-sl8",
    brand: "LOGAN",
    name: "TARMAC SL8",
    position: "\u5168\u80FD\u7ADE\u8D5B",
    geometry: { stack: 570, reach: 396, headAngle: 73.3, seatAngle: 74.2, wheelbase: 991 },
    weight: 0.685,
    price: 36990,
    attributes: { aero: 86, lightweight: 88, stiffness: 90, handling: 90, comfort: 84 }
  },
  {
    id: "logan-aethos",
    brand: "LOGAN",
    name: "AETHOS",
    position: "\u8F7B\u91CF\u722C\u5761",
    geometry: { stack: 565, reach: 398, headAngle: 73.5, seatAngle: 74.3, wheelbase: 1008 },
    weight: 0.585,
    price: 35990,
    attributes: { aero: 74, lightweight: 96, stiffness: 82, handling: 90, comfort: 90 }
  },
  {
    id: "logan-venge",
    brand: "LOGAN",
    name: "VENGE",
    position: "\u6C14\u52A8\u7ADE\u901F",
    geometry: { stack: 554, reach: 395, headAngle: 73.5, seatAngle: 73.25, wheelbase: 1003 },
    weight: 0.89,
    price: 32990,
    attributes: { aero: 96, lightweight: 74, stiffness: 92, handling: 80, comfort: 56 }
  },
  {
    id: "logan-roubaix",
    brand: "LOGAN",
    name: "ROUBAIX",
    position: "\u957F\u9014\u8010\u529B",
    geometry: { stack: 601, reach: 388, headAngle: 73, seatAngle: 74.5, wheelbase: 1020 },
    weight: 0.825,
    price: 28990,
    attributes: { aero: 72, lightweight: 78, stiffness: 78, handling: 86, comfort: 98 }
  },
  {
    id: "logan-allez-sprint",
    brand: "LOGAN",
    name: "ALLEZ SPRINT",
    position: "\u94DD\u5408\u91D1\u7ED5\u5708\u8D5B",
    geometry: { stack: 564, reach: 404, headAngle: 73.6, seatAngle: 74.5, wheelbase: 1005 },
    weight: 1.18,
    price: 12990,
    attributes: { aero: 76, lightweight: 66, stiffness: 86, handling: 90, comfort: 76 }
  },
  {
    id: "logan-tarmac-sl7",
    brand: "LOGAN",
    name: "TARMAC SL7",
    position: "\u7ECF\u5178\u5168\u80FD",
    geometry: { stack: 555, reach: 395, headAngle: 73.3, seatAngle: 74, wheelbase: 1008 },
    weight: 0.79,
    price: 24990,
    attributes: { aero: 82, lightweight: 82, stiffness: 86, handling: 88, comfort: 82 }
  }
];
var WHEELSETS = [
  {
    id: "roval-rapide-clx-ii",
    brand: "ROVAL",
    model: "RAPIDE CLX II",
    depth: 51,
    feature: "\u524D 51 / \u540E 60 mm \xB7 \u6709\u94A9\u771F\u7A7A",
    crosswind: "\u4E2D",
    weight: 0.76,
    price: 9495,
    attributes: { aero: 88, lightweight: 82, stiffness: 86, handling: 84, comfort: 82 }
  },
  {
    id: "roval-alpinist-clx-ii",
    brand: "ROVAL",
    model: "ALPINIST CLX II",
    depth: 33,
    feature: "\u8F7B\u91CF\u722C\u5761 \xB7 \u6709\u94A9\u771F\u7A7A",
    crosswind: "\u4F4E",
    weight: 0.633,
    price: 9495,
    attributes: { aero: 74, lightweight: 95, stiffness: 82, handling: 90, comfort: 88 }
  },
  {
    id: "roval-rapide-c38",
    brand: "ROVAL",
    model: "RAPIDE C38",
    depth: 38,
    feature: "\u7EFC\u5408\u8BAD\u7EC3 \xB7 \u51C6\u771F\u7A7A\u78B3\u5708",
    crosswind: "\u4F4E",
    weight: 0.795,
    price: 4495,
    attributes: { aero: 82, lightweight: 78, stiffness: 82, handling: 84, comfort: 86 }
  },
  {
    id: "zipp-454-nsw",
    brand: "ZIPP",
    model: "454 NSW",
    depth: 53,
    feature: "53 / 58 mm Sawtooth \u6CE2\u6D6A\u5708 \xB7 \u65E0\u94A9\u771F\u7A7A",
    crosswind: "\u4E2D",
    weight: 0.7,
    price: 16495,
    attributes: { aero: 96, lightweight: 88, stiffness: 91, handling: 82, comfort: 76 }
  },
  {
    id: "zipp-404-firecrest",
    brand: "ZIPP",
    model: "404 FIRECREST",
    depth: 58,
    feature: "\u7EFC\u5408\u6C14\u52A8 \xB7 \u65E0\u94A9\u771F\u7A7A",
    crosswind: "\u9AD8",
    weight: 0.7795,
    price: 7995,
    attributes: { aero: 91, lightweight: 82, stiffness: 87, handling: 82, comfort: 80 }
  },
  {
    id: "zipp-303-firecrest",
    brand: "ZIPP",
    model: "303 FIRECREST",
    depth: 40,
    feature: "\u8D77\u4F0F\u8DEF\u51B5 \xB7 \u5BBD\u5708\u4F4E\u538B\u771F\u7A7A",
    crosswind: "\u4E2D",
    weight: 0.676,
    price: 6995,
    attributes: { aero: 80, lightweight: 86, stiffness: 82, handling: 90, comfort: 90 }
  },
  {
    id: "zipp-353-nsw",
    brand: "ZIPP",
    model: "353 NSW",
    depth: 45,
    feature: "\u6CE2\u6D6A\u5708\u8F7B\u91CF\u7248 \xB7 \u65E0\u94A9\u771F\u7A7A",
    crosswind: "\u4E2D",
    weight: 0.654,
    price: 14995,
    attributes: { aero: 84, lightweight: 94, stiffness: 87, handling: 91, comfort: 89 }
  },
  {
    id: "zipp-303-s",
    brand: "ZIPP",
    model: "303 S",
    depth: 40,
    feature: "\u8010\u529B\u7EFC\u5408 \xB7 \u5BBD\u5708\u5185\u80CE\u517C\u5BB9",
    crosswind: "\u4E2D",
    weight: 0.765,
    price: 4495,
    attributes: { aero: 78, lightweight: 76, stiffness: 78, handling: 87, comfort: 91 }
  },
  {
    id: "bora-ultra-wto-45",
    brand: "CAMPAGNOLO",
    model: "BORA ULTRA WTO 45",
    depth: 45,
    feature: "\u5168\u80FD\u7ADE\u8D5B \xB7 CULT \u9676\u74F7\u8F74\u627F",
    crosswind: "\u4E2D",
    weight: 0.663,
    price: 13495,
    attributes: { aero: 86, lightweight: 89, stiffness: 94, handling: 89, comfort: 84 }
  },
  {
    id: "bora-ultra-wto-60",
    brand: "CAMPAGNOLO",
    model: "BORA ULTRA WTO 60",
    depth: 60,
    feature: "\u9AD8\u901F\u6C14\u52A8 \xB7 CULT \u9676\u74F7\u8F74\u627F",
    crosswind: "\u9AD8",
    weight: 0.698,
    price: 13995,
    attributes: { aero: 94, lightweight: 84, stiffness: 95, handling: 82, comfort: 78 }
  },
  {
    id: "bora-wto-45",
    brand: "CAMPAGNOLO",
    model: "BORA WTO 45",
    depth: 45,
    feature: "\u7EFC\u5408\u7ADE\u6280 \xB7 USB \u9676\u74F7\u8F74\u627F",
    crosswind: "\u4E2D",
    weight: 0.698,
    price: 8995,
    attributes: { aero: 84, lightweight: 82, stiffness: 90, handling: 87, comfort: 85 }
  },
  {
    id: "enve-ses-4-7",
    brand: "ENVE",
    model: "SES 4.7",
    depth: 49,
    feature: "\u524D 49 / \u540E 56 mm \xB7 SES \u5BBD\u5708",
    crosswind: "\u4E2D",
    weight: 0.72,
    price: 13495,
    attributes: { aero: 94, lightweight: 85, stiffness: 92, handling: 85, comfort: 81 }
  },
  {
    id: "enve-ses-3-4",
    brand: "ENVE",
    model: "SES 3.4",
    depth: 38,
    feature: "\u524D 38 / \u540E 42 mm \xB7 \u722C\u5761\u7EFC\u5408",
    crosswind: "\u4F4E",
    weight: 0.69,
    price: 12495,
    attributes: { aero: 80, lightweight: 89, stiffness: 86, handling: 92, comfort: 90 }
  },
  {
    id: "enve-ses-6-7",
    brand: "ENVE",
    model: "SES 6.7",
    depth: 60,
    feature: "\u524D 60 / \u540E 67 mm \xB7 \u5E73\u8DEF\u9AD8\u901F",
    crosswind: "\u9AD8",
    weight: 0.7285,
    price: 13995,
    attributes: { aero: 97, lightweight: 78, stiffness: 94, handling: 78, comfort: 52 }
  },
  {
    id: "cadex-50-ultra",
    brand: "CADEX",
    model: "50 ULTRA",
    depth: 50,
    feature: "\u7EFC\u5408\u6C14\u52A8 \xB7 \u78B3\u8F90\u6761",
    crosswind: "\u4E2D",
    weight: 0.675,
    price: 8995,
    attributes: { aero: 90, lightweight: 87, stiffness: 93, handling: 86, comfort: 82 }
  },
  {
    id: "cadex-65",
    brand: "CADEX",
    model: "65",
    depth: 65,
    feature: "\u5E73\u8DEF\u51B2\u523A \xB7 \u9AD8\u521A\u6027\u78B3\u8F90\u6761",
    crosswind: "\u9AD8",
    weight: 0.751,
    price: 9495,
    attributes: { aero: 95, lightweight: 80, stiffness: 94, handling: 80, comfort: 76 }
  },
  {
    id: "dt-swiss-arc-1100-50",
    brand: "DT SWISS",
    model: "ARC 1100 DICUT 50",
    depth: 50,
    feature: "\u7A7A\u6C14\u52A8\u529B\u7EFC\u5408 \xB7 180 \u82B1\u9F13",
    crosswind: "\u4E2D",
    weight: 0.736,
    price: 10495,
    attributes: { aero: 89, lightweight: 83, stiffness: 89, handling: 87, comfort: 85 }
  },
  {
    id: "dt-swiss-erc-1100-35",
    brand: "DT SWISS",
    model: "ERC 1100 DICUT 35",
    depth: 35,
    feature: "\u957F\u9014\u8010\u529B \xB7 \u5BBD\u5708\u8212\u9002\u8C03\u6821",
    crosswind: "\u4F4E",
    weight: 0.695,
    price: 9995,
    attributes: { aero: 76, lightweight: 86, stiffness: 82, handling: 92, comfort: 94 }
  },
  {
    id: "fulcrum-speed-40-db",
    brand: "FULCRUM",
    model: "SPEED 40 DB",
    depth: 40,
    feature: "\u722C\u5761\u51B2\u523A\u517C\u987E \xB7 USB \u9676\u74F7\u8F74\u627F",
    crosswind: "\u4E2D",
    weight: 0.735,
    price: 8495,
    attributes: { aero: 82, lightweight: 84, stiffness: 90, handling: 89, comfort: 88 }
  }
];
var GROUPSETS = [
  {
    id: "105-di2",
    name: "105 Di2",
    crank: "50/34T",
    cassette: "11-34T",
    style: "\u5747\u8861\u5B9E\u7528",
    detail: "Shimano R7150 \xB7 2\xD712 \u901F\u7535\u5B50\u53D8\u901F \xB7 \u6CB9\u538B\u789F\u5239",
    weight: 2.992,
    price: 10800,
    attributes: { aero: 72, lightweight: 76, stiffness: 84, handling: 84, comfort: 72 }
  },
  {
    id: "ultegra-di2",
    name: "ULTEGRA Di2",
    crank: "52/36T",
    cassette: "11-30T",
    style: "\u8FDB\u9636\u7ADE\u8D5B",
    detail: "Shimano R8150 \xB7 2\xD712 \u901F\u7535\u5B50\u53D8\u901F \xB7 \u6CB9\u538B\u789F\u5239",
    weight: 2.716,
    price: 17800,
    attributes: { aero: 78, lightweight: 84, stiffness: 89, handling: 89, comfort: 80 }
  },
  {
    id: "dura-ace-di2",
    name: "DURA-ACE Di2",
    crank: "54/40T",
    cassette: "11-34T",
    style: "\u65D7\u8230\u7ADE\u8D5B",
    detail: "Shimano R9250 \xB7 2\xD712 \u901F\u7535\u5B50\u53D8\u901F \xB7 \u6CB9\u538B\u789F\u5239",
    weight: 2.438,
    price: 27800,
    attributes: { aero: 84, lightweight: 90, stiffness: 92, handling: 90, comfort: 86 }
  },
  {
    id: "sram-red-axs",
    name: "SRAM RED AXS",
    crank: "48/35T",
    cassette: "10-28T",
    style: "\u65E0\u7EBF\u65D7\u8230",
    detail: "2\xD712 \u901F\u65E0\u7EBF\u7535\u5B50\u53D8\u901F \xB7 \u529F\u7387\u8BA1 \xB7 \u6CB9\u538B\u789F\u5239",
    weight: 2.496,
    price: 29800,
    attributes: { aero: 89, lightweight: 92, stiffness: 96, handling: 95, comfort: 82 }
  }
];
var PAINT_COLORS = [
  { id: "obsidian", name: "\u66DC\u77F3\u9ED1", hex: "#111317" },
  { id: "chalk", name: "\u7C89\u7B14\u767D", hex: "#F2F0E9" },
  { id: "logan-red", name: "LOGAN \u7EA2", hex: "#C8102E" },
  { id: "racing-red", name: "\u7ADE\u901F\u7EA2", hex: "#E32636" },
  { id: "burnt-orange", name: "\u8D6D\u77F3\u6A59", hex: "#C85A32" },
  { id: "sunset-orange", name: "\u843D\u65E5\u6A59", hex: "#F47C48" },
  { id: "champagne-gold", name: "\u9999\u69DF\u91D1", hex: "#C8A96A" },
  { id: "sand", name: "\u6C99\u4E18\u7C73", hex: "#B8A58A" },
  { id: "sulfur-yellow", name: "\u786B\u78FA\u9EC4", hex: "#E6C229" },
  { id: "forest", name: "\u6DF1\u6797\u7EFF", hex: "#1F4A3D" },
  { id: "british-green", name: "\u82F1\u4F26\u7EFF", hex: "#0D5C4D" },
  { id: "sage", name: "\u9F20\u5C3E\u8349\u7EFF", hex: "#8A9B84" },
  { id: "teal", name: "\u6DF1\u9752\u84DD", hex: "#147D84" },
  { id: "navy", name: "\u6D77\u519B\u84DD", hex: "#142C4C" },
  { id: "cobalt", name: "\u94B4\u84DD", hex: "#2457C5" },
  { id: "sky", name: "\u5929\u9645\u84DD", hex: "#76A9D6" },
  { id: "ice", name: "\u51B0\u5DDD\u84DD", hex: "#B9DCE5" },
  { id: "purple", name: "\u66AE\u5149\u7D2B", hex: "#654A7A" },
  { id: "lavender", name: "\u85B0\u8863\u8349\u7D2B", hex: "#A99BBE" },
  { id: "magenta", name: "\u54C1\u7EA2", hex: "#A43C70" },
  { id: "rose", name: "\u73AB\u7470\u7C89", hex: "#D78C9E" },
  { id: "bronze", name: "\u53E4\u94DC", hex: "#8A6248" },
  { id: "silver", name: "\u6DB2\u6001\u94F6", hex: "#B7BCC2" },
  { id: "gunmetal", name: "\u67AA\u7070", hex: "#515760" }
];
var DEFAULT_PAINT = {
  primary: "#E9E7E2",
  secondary: "#C8A96A",
  accent: "#C8102E",
  logo: "#141414",
  activeZone: "primary",
  material: "solid",
  finish: "gloss",
  splitMode: "dual",
  gradient: 50,
  split1: 33,
  split2: 66,
  angle1: 0,
  angle2: 180
};
var PAINT_PRESETS = [
  {
    id: "preset-heritage-cream",
    name: "\u5976\u6CB9\u590D\u53E4",
    paint: { ...DEFAULT_PAINT }
  },
  {
    id: "preset-rosso-corse",
    name: "\u7ADE\u901F\u7EA2",
    paint: { ...DEFAULT_PAINT, primary: "#C8102E", secondary: "#141414", accent: "#E9E7E2", logo: "#FFFFFF", splitMode: "single", finish: "metallic" }
  },
  {
    id: "preset-midnight-aero",
    name: "\u5348\u591C\u6C14\u52A8",
    paint: { ...DEFAULT_PAINT, primary: "#101418", secondary: "#2E4A62", accent: "#7FD4FF", logo: "#7FD4FF", splitMode: "single", finish: "pearl" }
  },
  {
    id: "preset-chameleon-flake",
    name: "\u53D8\u8272\u9F99",
    paint: { ...DEFAULT_PAINT, primary: "#1F3D2B", secondary: "#7A4FA3", accent: "#C8A96A", logo: "#E9E7E2", material: "chameleon", finish: "pearl", splitMode: "triple", gradient: 65, split1: 28, split2: 64 }
  },
  {
    id: "preset-classic-gold",
    name: "\u9999\u69DF\u91D1",
    paint: { ...DEFAULT_PAINT, primary: "#C8A96A", secondary: "#141414", accent: "#C8102E", logo: "#E9E7E2", finish: "metallic", splitMode: "dual", split1: 45 }
  },
  {
    id: "preset-stage-race",
    name: "\u8F66\u961F\u7248",
    paint: { ...DEFAULT_PAINT, primary: "#F4C50A", secondary: "#141414", accent: "#C8102E", logo: "#141414", finish: "gloss", splitMode: "dual", split1: 55, angle1: 8 }
  }
];
var DEFAULT_BUILD = {
  frameId: "logan-tarmac-sl8",
  frontWheelId: "roval-rapide-clx-ii",
  rearWheelId: "roval-rapide-clx-ii",
  groupsetId: "dura-ace-di2",
  paint: { ...DEFAULT_PAINT }
};
var ATTRIBUTE_LABELS = {
  aero: "\u7A7A\u6C14\u52A8\u529B",
  lightweight: "\u8F7B\u91CF\u5316",
  stiffness: "\u521A\u6027",
  handling: "\u64CD\u63A7",
  comfort: "\u8212\u9002\u6027"
};
var AXLE_LABELS = {
  front: "\u524D\u8F6E",
  rear: "\u540E\u8F6E"
};
var PAINT_ZONE_LABELS = {
  primary: "\u4E3B\u8272",
  secondary: "\u526F\u8272",
  accent: "\u70B9\u7F00\u8272",
  logo: "LOGO \u8272"
};
var PAINT_MATERIAL_LABELS = {
  solid: "\u7EAF\u8272",
  crackle: "\u51B0\u88C2\u7EB9",
  chameleon: "\u53D8\u8272\u9F99"
};
var PAINT_FINISH_LABELS = {
  gloss: "\u4EAE\u5149",
  pearl: "\u73E0\u5149",
  metallic: "\u91D1\u5C5E",
  matte: "\u54D1\u5149"
};
var SPLIT_MODE_LABELS = {
  single: "\u5355\u8272",
  dual: "\u53CC\u8272",
  triple: "\u4E09\u8272"
};
var VIEW_MODE_LABELS = {
  full: "\u6574\u8F66",
  detail: "\u7EC6\u8282",
  exploded: "\u7206\u70B8\u56FE"
};
var FOCUS_PART_LABELS = {
  frame: "\u8F66\u67B6",
  frontWheel: "\u524D\u8F6E",
  rearWheel: "\u540E\u8F6E",
  drivetrain: "\u4F20\u52A8\u5957\u4EF6",
  cockpit: "\u5EA7\u8231"
};
var ATTRIBUTE_KEYS = ["aero", "lightweight", "stiffness", "handling", "comfort"];
var HANDLEBARS = [
  {
    id: "compact",
    name: "\u7D27\u51D1\u5F2F\u628A",
    shape: "compact",
    width: 400,
    reach: 75,
    drop: 125,
    material: "\u94DD\u5408\u91D1\uFF08\u793A\u610F\uFF09",
    weight: 275,
    price: 199,
    note: "\u5DE5\u7A0B\u793A\u610F\uFF1A\u77ED\u524D\u4F38\u3001\u77ED\u843D\u5DEE\uFF0C\u504F\u8212\u9002\u4E0E\u901A\u52E4\u9A91\u59FF"
  },
  {
    id: "aero",
    name: "\u6C14\u52A8\u5F2F\u628A",
    shape: "aero",
    width: 420,
    reach: 85,
    drop: 130,
    material: "\u78B3\u7EA4\u7EF4\uFF08\u793A\u610F\uFF09",
    weight: 205,
    price: 899,
    note: "\u5DE5\u7A0B\u793A\u610F\uFF1A\u6241\u4E0A\u628A\u622A\u9762\u5E26\u5BFC\u7EBF\u69FD\uFF0C\u504F\u6C14\u52A8\u59FF\u6001"
  }
];
var COMPUTERS = [
  {
    id: "basic",
    name: "\u7801\u8868\u57FA\u7840\u6B3E",
    screen: "mono",
    screenSize: 2.4,
    gnss: "GPS",
    batteryHours: 20,
    weight: 65,
    price: 299,
    note: "\u5DE5\u7A0B\u793A\u610F\uFF1A\u5355\u8272\u5C4F\uFF0C\u901F\u5EA6/\u91CC\u7A0B/\u8BA1\u65F6\u7B49\u57FA\u7840\u6570\u636E"
  },
  {
    id: "gps-pro",
    name: "GPS \u4E13\u4E1A\u7801\u8868",
    screen: "gps-color",
    screenSize: 3.2,
    gnss: "GPS + \u5317\u6597 + GLONASS\uFF08\u793A\u610F\uFF09",
    batteryHours: 35,
    weight: 88,
    price: 1299,
    note: "\u5DE5\u7A0B\u793A\u610F\uFF1A\u5F69\u8272\u5C4F\uFF0C\u5BFC\u822A\u4E0E\u8BAD\u7EC3\u6570\u636E"
  }
];
var MOUNTS = [
  {
    id: "out-front",
    name: "\u524D\u7F6E\u5EF6\u4F38\u7801\u8868\u67B6",
    style: "out-front",
    clampDiameter: 31.8,
    length: 95,
    material: "\u5DE5\u7A0B\u5851\u6599\uFF08\u793A\u610F\uFF09",
    weight: 32,
    price: 69,
    note: "\u5DE5\u7A0B\u793A\u610F\uFF1A\u7801\u8868\u524D\u4F38\u81F3\u628A\u6A2A\u524D\u65B9\uFF0C\u89C6\u7EBF\u66F4\u5E73"
  },
  {
    id: "stem-mount",
    name: "\u628A\u7ACB\u76F4\u88C5\u7801\u8868\u67B6",
    style: "stem-mount",
    clampDiameter: 31.8,
    length: 60,
    material: "\u94DD\u5408\u91D1\uFF08\u793A\u610F\uFF09",
    weight: 28,
    price: 99,
    note: "\u5DE5\u7A0B\u793A\u610F\uFF1A\u628A\u7ACB\u9876\u76D6\u76F4\u88C5\uFF0C\u673A\u8EAB\u66F4\u8D34\u8FD1\u628A\u7ACB"
  }
];
var COCKPIT_ACCESSORY_LABELS = {
  handlebar: "\u8F66\u628A",
  computer: "\u7801\u8868",
  mount: "\u7801\u8868\u67B6"
};
var HANDLEBAR_SHAPE_LABELS = {
  compact: "\u7D27\u51D1\u5F2F\u628A",
  aero: "\u6C14\u52A8\u5F2F\u628A"
};
var COMPUTER_SCREEN_LABELS = {
  mono: "\u5355\u8272\u5C4F",
  color: "\u5F69\u8272\u5C4F",
  "gps-color": "\u5F69\u8272\u5BFC\u822A\u5C4F"
};
var MOUNT_STYLE_LABELS = {
  "out-front": "\u524D\u7F6E\u5EF6\u4F38",
  "stem-mount": "\u628A\u7ACB\u76F4\u88C5"
};
function findHandlebar(id) {
  if (!id)
    return void 0;
  return HANDLEBARS.find((item) => item.id === id);
}
function findComputer(id) {
  if (!id)
    return void 0;
  return COMPUTERS.find((item) => item.id === id);
}
function findMount(id) {
  if (!id)
    return void 0;
  return MOUNTS.find((item) => item.id === id);
}
function isKnownAccessoryId(kind, id) {
  if (!id)
    return false;
  if (kind === "handlebar")
    return HANDLEBARS.some((item) => item.id === id);
  if (kind === "computer")
    return COMPUTERS.some((item) => item.id === id);
  return MOUNTS.some((item) => item.id === id);
}
export {
  ATTRIBUTE_KEYS,
  ATTRIBUTE_LABELS,
  AXLE_LABELS,
  COCKPIT_ACCESSORY_LABELS,
  COMPUTERS,
  COMPUTER_SCREEN_LABELS,
  DEFAULT_BUILD,
  DEFAULT_PAINT,
  FOCUS_PART_LABELS,
  FRAMES,
  GROUPSETS,
  HANDLEBARS,
  HANDLEBAR_SHAPE_LABELS,
  MOUNTS,
  MOUNT_STYLE_LABELS,
  PAINT_COLORS,
  PAINT_FINISH_LABELS,
  PAINT_MATERIAL_LABELS,
  PAINT_PRESETS,
  PAINT_ZONE_LABELS,
  SPLIT_MODE_LABELS,
  VIEW_MODE_LABELS,
  WHEELSETS,
  findComputer,
  findHandlebar,
  findMount,
  isKnownAccessoryId
};
