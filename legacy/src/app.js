/* ============================================================
   LOGAN CYCLING CLUB · 装车工坊（单文件可交互版）
   Three.js r147 · 参数化公路车 · 涂装 · 试骑
   ============================================================ */
(function(){
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const fmt = n => n.toLocaleString('en-US');

/* ==================== 数据库 ==================== */
const FRAMES = [
 {id:'tarmac',name:'S-WORKS TARMAC SL8',paint:'白金',c:['#ece7df','#d8d2c6','#b9b2a4'],logo:'#1a1a1a',brand:'S-WORKS',w:3260,p:36990,a:{aero:86,light:90,stiff:88,handle:90,comfort:82},geo:{tube:1,aero:.5}},
 {id:'tarmac-rb',name:'TARMAC SL8 红牛队版',paint:'红牛车队',c:['#e8e8e8','#1f2e4a','#e9b44c'],logo:'#c8102e',brand:'S-WORKS',w:3300,p:38990,a:{aero:86,light:89,stiff:88,handle:90,comfort:82},geo:{tube:1,aero:.5}},
 {id:'y1rs',name:'COLNAGO Y1RS',paint:'竞速红',c:['#d8232a','#8f1218','#2a2a2e'],logo:'#ffffff',brand:'COLNAGO',w:3180,p:41900,a:{aero:93,light:84,stiff:91,handle:86,comfort:76},geo:{tube:1.06,aero:.85}},
 {id:'v4rs',name:'COLNAGO V4RS',paint:'极夜黑',c:['#17181c','#26272c','#3a3b41'],logo:'#e8e8e8',brand:'COLNAGO',w:3105,p:39900,a:{aero:85,light:91,stiff:89,handle:89,comfort:80},geo:{tube:.98,aero:.45}},
 {id:'oltre',name:'BIANCHI OLTRE RC',paint:'薄荷青',c:['#7fd4c8','#4fb3a6','#2c8a80'],logo:'#ffffff',brand:'BIANCHI',w:3250,p:41500,a:{aero:92,light:85,stiff:90,handle:85,comfort:75},geo:{tube:1.05,aero:.9}},
 {id:'specialissima',name:'BIANCHI SPECIALISSIMA',paint:'青黑',c:['#10262a','#1d4a50','#7fd4c8'],logo:'#7fd4c8',brand:'BIANCHI',w:2980,p:38900,a:{aero:83,light:93,stiff:86,handle:90,comfort:81},geo:{tube:.95,aero:.4}},
 {id:'lab71',name:'CANNONDALE LAB71',paint:'裸碳银',c:['#c9ccd1','#8f9296','#3c3f45'],logo:'#111',brand:'cannondale',w:3050,p:42900,a:{aero:88,light:90,stiff:90,handle:88,comfort:79},geo:{tube:1,aero:.6}},
 {id:'supersix',name:'SUPERSIX EVO 粉队版',paint:'车队粉',c:['#ef8ba4','#e05a7c','#2a2a2e'],logo:'#ffffff',brand:'cannondale',w:3120,p:35900,a:{aero:89,light:87,stiff:88,handle:88,comfort:78},geo:{tube:1,aero:.65}},
 {id:'propel',name:'GIANT PROPEL ADVANCED SL',paint:'紫黑渐变',c:['#2b2135','#4a2a6a','#772EBA'],logo:'#e8e8e8',brand:'GIANT',w:3320,p:34900,a:{aero:94,light:83,stiff:92,handle:84,comfort:74},geo:{tube:1.08,aero:.95}},
 {id:'tcr',name:'GIANT TCR ADVANCED SL',paint:'深海蓝',c:['#1E62D0','#154a9e','#0d2c60'],logo:'#ffffff',brand:'GIANT',w:3060,p:32900,a:{aero:84,light:91,stiff:88,handle:92,comfort:81},geo:{tube:.96,aero:.4}},
 {id:'madone',name:'TREK MADONE SLR',paint:'白红',c:['#f0f0f0','#d8232a','#8f1218'],logo:'#1a1a1a',brand:'TREK',w:3340,p:41900,a:{aero:93,light:82,stiff:91,handle:85,comfort:77},geo:{tube:1.07,aero:.9}},
 {id:'emonda',name:'TREK ÉMONDA SLR',paint:'烟灰',c:['#6E7178','#4a4d52','#26272c'],logo:'#e8e8e8',brand:'TREK',w:2950,p:37900,a:{aero:82,light:94,stiff:86,handle:91,comfort:82},geo:{tube:.94,aero:.35}},
 {id:'aethos',name:'S-WORKS AETHOS',paint:'裸碳',c:['#2a2c30','#3a3d42','#54575c'],logo:'#c9ccd1',brand:'AETHOS',w:2880,p:39900,a:{aero:79,light:95,stiff:85,handle:92,comfort:85},geo:{tube:.92,aero:.3}},
 {id:'s5',name:'CERVELO S5',paint:'黑红',c:['#17181c','#c8102e','#7a0d1c'],logo:'#e8e8e8',brand:'cervélo',w:3380,p:43900,a:{aero:95,light:80,stiff:93,handle:84,comfort:73},geo:{tube:1.1,aero:1}},
 {id:'r5',name:'CERVELO R5',paint:'灰白',c:['#dfe2e6','#aab0b8','#6E7178'],logo:'#26272c',brand:'cervélo',w:3020,p:40900,a:{aero:85,light:92,stiff:87,handle:90,comfort:83},geo:{tube:.96,aero:.45}},
 {id:'dogma',name:'PINARELLO DOGMA F',paint:'金黑',c:['#141414','#8a6a1e','#e9b44c'],logo:'#e9b44c',brand:'PINARELLO',w:3260,p:45900,a:{aero:90,light:85,stiff:92,handle:89,comfort:79},geo:{tube:1.03,aero:.7}},
 {id:'erone',name:'QUICK PRO ER:ONE',paint:'藏蓝橙紫',c:['#1F2E4A','#E05430','#772EBA'],logo:'#ffffff',brand:'QUICK PRO',w:3180,p:25900,a:{aero:87,light:87,stiff:87,handle:88,comfort:80},geo:{tube:1,aero:.6}}
];
const WHEELS = [
 {id:'rapide',name:'ROVAL RAPIDE CLX',brand:'ROVAL',rim:51,w:1320,p:13990,a:{aero:5,light:2,stiff:2,handle:2,comfort:0},c:'#1c1c1f',sp:18},
 {id:'alpinist',name:'ROVAL ALPINIST CLX',brand:'ROVAL',rim:33,w:1248,p:12990,a:{aero:1,light:5,stiff:1,handle:3,comfort:3},c:'#1c1c1f',sp:20},
 {id:'z454',name:'ZIPP 454 NSW',brand:'ZIPP',rim:55,w:1370,p:16900,a:{aero:6,light:1,stiff:2,handle:4,comfort:1},c:'#17181c',sp:24},
 {id:'z404',name:'ZIPP 404 FIRECREST',brand:'ZIPP',rim:58,w:1450,p:12900,a:{aero:6,light:0,stiff:2,handle:2,comfort:1},c:'#1c1c1f',sp:24},
 {id:'z303',name:'ZIPP 303 S',brand:'ZIPP',rim:45,w:1530,p:8900,a:{aero:3,light:0,stiff:1,handle:2,comfort:2},c:'#1c1c1f',sp:24},
 {id:'z858',name:'ZIPP 858 NSW',brand:'ZIPP',rim:82,w:1690,p:18900,a:{aero:9,light:-2,stiff:3,handle:-2,comfort:-1},c:'#17181c',sp:24},
 {id:'e47',name:'ENVE SES 4.7',brand:'ENVE',rim:50,w:1432,p:17800,a:{aero:6,light:1,stiff:3,handle:2,comfort:1},c:'#101114',sp:24},
 {id:'e34',name:'ENVE SES 3.4',brand:'ENVE',rim:38,w:1360,p:16900,a:{aero:3,light:3,stiff:2,handle:3,comfort:3},c:'#101114',sp:24},
 {id:'e67',name:'ENVE SES 6.7',brand:'ENVE',rim:65,w:1550,p:18500,a:{aero:8,light:-1,stiff:3,handle:0,comfort:0},c:'#101114',sp:24},
 {id:'bora45',name:'BORA ULTRA WTO 45',brand:'BORA',rim:45,w:1395,p:21500,a:{aero:5,light:2,stiff:3,handle:3,comfort:2},c:'#141416',sp:21},
 {id:'bora60',name:'BORA ULTRA WTO 60',brand:'BORA',rim:60,w:1490,p:22500,a:{aero:7,light:0,stiff:3,handle:1,comfort:1},c:'#141416',sp:21},
 {id:'bora33',name:'BORA WTO 33',brand:'BORA',rim:33,w:1310,p:18900,a:{aero:2,light:4,stiff:2,handle:3,comfort:3},c:'#141416',sp:21},
 {id:'v60',name:'VISION METRON 60 SL',brand:'VISION',rim:60,w:1520,p:13900,a:{aero:7,light:0,stiff:2,handle:1,comfort:0},c:'#1c1c1f',sp:21},
 {id:'v40',name:'VISION METRON 40 SL',brand:'VISION',rim:40,w:1390,p:12900,a:{aero:4,light:2,stiff:2,handle:3,comfort:2},c:'#1c1c1f',sp:21},
 {id:'nov40',name:'NOVATEC 40 R6 ULTRA',brand:'NOVATEC',rim:40,w:1460,p:6990,a:{aero:3,light:1,stiff:1,handle:2,comfort:2},c:'#26272c',sp:20},
 {id:'dt50',name:'DT SWISS ARC 1100 50',brand:'DT SWISS',rim:50,w:1401,p:19900,a:{aero:6,light:1,stiff:3,handle:2,comfort:1},c:'#101114',sp:20},
 {id:'dt62',name:'DT SWISS ARC 1100 62',brand:'DT SWISS',rim:62,w:1520,p:20900,a:{aero:8,light:-1,stiff:3,handle:0,comfort:0},c:'#101114',sp:20},
 {id:'lw',name:'LIGHTWEIGHT OBERMAYER',brand:'LIGHTWEIGHT',rim:48,w:1180,p:45900,a:{aero:5,light:6,stiff:4,handle:3,comfort:1},c:'#0c0d10',sp:16},
 {id:'cadex',name:'CADEX 50 ULTRA',brand:'CADEX',rim:50,w:1349,p:16900,a:{aero:6,light:2,stiff:3,handle:2,comfort:1},c:'#141416',sp:20}
];
const GROUPSETS = [
 {id:'105',name:'105 Di2',spec:'50 / 34 T · 11-34 T · 爬坡省力',w:2990,p:9800,vmax:44,acc:1,a:{aero:0,light:0,stiff:0,handle:1,comfort:2},teeth:50,cass:34},
 {id:'ut',name:'ULTEGRA Di2',spec:'52 / 36 T · 11-30 T · 综合竞赛',w:2716,p:16800,vmax:47,acc:1.06,a:{aero:1,light:1,stiff:1,handle:1,comfort:1},teeth:52,cass:30},
 {id:'da',name:'DURA-ACE Di2',spec:'54 / 40 T · 11-30 T · 高速冲刺',w:2438,p:27500,vmax:50,acc:1.12,a:{aero:2,light:2,stiff:2,handle:1,comfort:0},teeth:54,cass:30},
 {id:'red',name:'SRAM RED AXS',spec:'52 / 39 T · 10-33 T · 轻量竞速',w:2496,p:29800,vmax:49,acc:1.1,a:{aero:2,light:3,stiff:2,handle:2,comfort:0},teeth:52,cass:33}
];
const SWATCHES = ['#F5F6F7','#C9CCD1','#6E7178','#0B0B0D','#E01F26','#F07E1A','#F5C518','#35C24A','#16B0B8','#1E62D0','#7A3FD1','#F05FA0',
'#EDE3D2','#C89F71','#7A4A21','#1F2E4A','#7B1E28','#F2C4CB','#EFE08A','#7CB342','#9FD8CB','#7FB3E0','#C7B3E8','#772EBA'];
const FINISH = {solid:{n:'纯色漆',w:0},crackle:{n:'冰裂',w:38},chameleon:{n:'变色龙',w:45}};
const GLOSS = {gloss:{n:'亮光',rough:.16,cc:1,metal:.25},pearl:{n:'珠光',rough:.3,cc:.9,metal:.45},metal:{n:'金属',rough:.32,cc:.5,metal:.95},matte:{n:'哑光',rough:.85,cc:0,metal:.05}};
const PAINT_PRICE = {solid:0,crackle:1800,chameleon:3200};

/* ==================== 状态 ==================== */
const state = {
  mode:'workshop', tab:'parts', cat:'frame', paintTab:'split',
  frame:FRAMES[0], front:WHEELS[2], rear:WHEELS[9], gs:GROUPSETS[3],
  paint:{pattern:'trio',c1:'#ece7df',c2:'#d8d2c6',c3:'#b9b2a4',logo:'#1a1a1a',
    split1:.42,split2:.72,feather:.14,angle1:18,angle2:-10,finish:'solid',gloss:'gloss'},
  zone:'main', view:'whole',
  confirmed:null
};
function snapshot(){return JSON.parse(JSON.stringify({frame:state.frame.id,front:state.front.id,rear:state.rear.id,gs:state.gs.id,paint:state.paint}));}
function restore(s){state.frame=FRAMES.find(f=>f.id===s.frame);state.front=WHEELS.find(w=>w.id===s.front);
 state.rear=WHEELS.find(w=>w.id===s.rear);state.gs=GROUPSETS.find(g=>g.id===s.gs);
 state.paint=JSON.parse(JSON.stringify(s.paint));}
state.confirmed = snapshot();

function calc(){
  const p = state.paint;
  const finishW = FINISH[p.finish].w, glossW = 0;
  const weight = (state.frame.w*0.52 + state.front.w*0.5 + state.rear.w*0.5 + state.gs.w + finishW + glossW + 1450)/1000; // 车架含前叉座舱折算 + 单只轮组 + 内外胎把带座垫
  const price = state.frame.p + state.front.p + state.rear.p + state.gs.p + PAINT_PRICE[p.finish];
  const attrs = {};
  ['aero','light','stiff','handle','comfort'].forEach(k=>{
    let v = state.frame.a[k]*0.55 + 50*0.45 + state.front.a[k]*0.5 + state.rear.a[k]*0.5 + state.gs.a[k]*0.5;
    if(k==='light') v -= (weight-7)*4;
    attrs[k] = Math.max(50,Math.min(99,Math.round(v)));
  });
  return {weight,price,attrs};
}

/* ==================== 3D 基础 ==================== */
const stage = $('#stage');
const renderer = new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0b0e');
scene.fog = new THREE.Fog('#0b0b0e',8,26);
const camera = new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.05,100);

/* 环境反射（程序化摄影棚） */
(function makeEnv(){
  const cv = document.createElement('canvas'); cv.width=1024; cv.height=512;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0,0,0,512);
  g.addColorStop(0,'#1a1d24'); g.addColorStop(.45,'#0a0b0f'); g.addColorStop(.55,'#050507'); g.addColorStop(1,'#101014');
  ctx.fillStyle=g; ctx.fillRect(0,0,1024,512);
  function softbox(x,y,w,h,c,blur){ctx.save();ctx.filter=`blur(${blur}px)`;ctx.fillStyle=c;ctx.fillRect(x,y,w,h);ctx.restore();}
  softbox(120,90,180,60,'rgba(255,255,255,.95)',18);
  softbox(560,70,240,42,'rgba(230,240,255,.9)',22);
  softbox(820,120,70,150,'rgba(255,120,110,.55)',30);
  softbox(40,120,50,140,'rgba(120,150,255,.45)',30);
  softbox(300,330,400,26,'rgba(255,255,255,.25)',26);
  const tex = new THREE.CanvasTexture(cv);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.encoding = THREE.sRGBEncoding;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(tex).texture;
  tex.dispose(); pmrem.dispose();
})();
scene.add(new THREE.AmbientLight('#aab4cc',.25));
const key = new THREE.DirectionalLight('#ffffff',1.55);
key.position.set(2.5,4.5,2.5);
key.castShadow = true;
key.shadow.mapSize.set(2048,2048);
key.shadow.camera.left=-2.5;key.shadow.camera.right=2.5;
key.shadow.camera.top=2.5;key.shadow.camera.bottom=-2.5;
key.shadow.normalBias = .01; key.shadow.radius = 4;
scene.add(key);
const rim1 = new THREE.DirectionalLight('#7fa8ff',.8); rim1.position.set(-3,2,-2.5); scene.add(rim1);
const rim2 = new THREE.DirectionalLight('#ff8a70',.5); rim2.position.set(-2,1.2,3); scene.add(rim2);
const fill = new THREE.DirectionalLight('#ffffff',.3); fill.position.set(0,1.5,-4); scene.add(fill);

/* 地面（不受光深色 + 独立阴影层） */
const ground = new THREE.Mesh(new THREE.CircleGeometry(9,64),
  new THREE.MeshBasicMaterial({color:'#0e0e13'}));
ground.rotation.x = -Math.PI/2; scene.add(ground);
const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(8,8),
  new THREE.ShadowMaterial({opacity:.42}));
shadowPlane.rotation.x = -Math.PI/2; shadowPlane.position.y = .001;
shadowPlane.receiveShadow = true; scene.add(shadowPlane);
(function groundFX(){
  const cv=document.createElement('canvas');cv.width=cv.height=512;const c=cv.getContext('2d');
  const g=c.createRadialGradient(256,256,20,256,256,256);
  g.addColorStop(0,'rgba(120,130,160,.35)');g.addColorStop(.4,'rgba(70,75,95,.14)');g.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=g;c.fillRect(0,0,512,512);
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(7,7),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false}));
  halo.rotation.x=-Math.PI/2;halo.position.y=.002;scene.add(halo);
})();
const grid = new THREE.PolarGridHelper(3.2,8,5,64,'#2a2d36','#1c1e26');
grid.position.y=.004;grid.material.transparent=true;grid.material.opacity=.35;scene.add(grid);

/* ==================== 建模工具 ==================== */
const M = {
  carbon: new THREE.MeshStandardMaterial({color:'#17181c',roughness:.45,metalness:.5}),
  black: new THREE.MeshStandardMaterial({color:'#1c1d20',roughness:.5,metalness:.3}),
  rubber: new THREE.MeshStandardMaterial({color:'#141416',roughness:.92,metalness:0}),
  alloy: new THREE.MeshStandardMaterial({color:'#c9ccd1',roughness:.28,metalness:.95}),
  darkAlloy: new THREE.MeshStandardMaterial({color:'#54565c',roughness:.35,metalness:.9}),
  tan: new THREE.MeshStandardMaterial({color:'#c9a276',roughness:.55,metalness:.05}),
  white: new THREE.MeshStandardMaterial({color:'#e8e8e8',roughness:.4,metalness:.2})
};
function tube(a,b,r1,r2,mat,flat){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b);
  const len=A.distanceTo(B);
  const g=new THREE.CylinderGeometry(r2,r1,len,20,1);
  const m=new THREE.Mesh(g,mat);
  m.position.copy(A).lerp(B,.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.sub(A).normalize());
  if(flat) m.scale.z=flat;
  m.castShadow=true;
  return m;
}
function box(w,h,d,mat,x,y,z){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  m.position.set(x,y,z);m.castShadow=true;return m;
}
function cyl(r,h,mat,x,y,z,axis){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,28),mat);
  if(axis==='z')m.rotation.x=Math.PI/2;
  if(axis==='x')m.rotation.z=Math.PI/2;
  m.position.set(x,y,z);m.castShadow=true;return m;
}
function textPlate(text,color,w,h,fontW){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=128;
  const c=cv.getContext('2d');
  c.clearRect(0,0,1024,128);
  c.fillStyle=color;c.font=`800 ${fontW||86}px Arial, sans-serif`;
  c.textAlign='center';c.textBaseline='middle';
  c.fillText(text,512,66);
  const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  return m;
}
/* 冰裂纹理 */
function crackleTexture(){
  const cv=document.createElement('canvas');cv.width=cv.height=512;
  const c=cv.getContext('2d');
  c.fillStyle='#808080';c.fillRect(0,0,512,512);
  const pts=[];for(let i=0;i<26;i++)pts.push([Math.random()*512,Math.random()*512]);
  c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=1.1;
  for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){
    const d=Math.hypot(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1]);
    if(d<150){c.beginPath();c.moveTo(pts[i][0],pts[i][1]);
      const mx=(pts[i][0]+pts[j][0])/2+(Math.random()-.5)*24,my=(pts[i][1]+pts[j][1])/2+(Math.random()-.5)*24;
      c.quadraticCurveTo(mx,my,pts[j][0],pts[j][1]);c.stroke();}
  }
  const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);
  return t;
}
const crackleTex = crackleTexture();

/* 涂装材质：分区 + 渐变 + 分界线角度 + 冰裂 + 变色龙 */
let paintMat;
function makePaintMaterial(){
  const m = new THREE.MeshPhysicalMaterial({
    color:'#ffffff',roughness:.16,metalness:.25,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:1.5
  });
  m.userData.u = {
    c1:{value:new THREE.Color(state.paint.c1)},
    c2:{value:new THREE.Color(state.paint.c2)},
    c3:{value:new THREE.Color(state.paint.c3)},
    split1:{value:state.paint.split1},split2:{value:state.paint.split2},
    feather:{value:Math.max(.001,state.paint.feather)},
    a1:{value:state.paint.angle1*Math.PI/180},a2:{value:state.paint.angle2*Math.PI/180},
    trio:{value:state.paint.pattern==='trio'?1:0},
    crackle:{value:state.paint.finish==='crackle'?1:0},
    crackTex:{value:crackleTex}
  };
  m.onBeforeCompile = sh=>{
    Object.assign(sh.uniforms,m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 vBikePos;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBikePos = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>',
      `#include <common>
       varying vec3 vBikePos;
       uniform vec3 c1;uniform vec3 c2;uniform vec3 c3;
       uniform float split1;uniform float split2;uniform float feather;
       uniform float a1;uniform float a2;uniform float trio;uniform float crackle;
       uniform sampler2D crackTex;`)
      .replace('#include <color_fragment>',
      `#include <color_fragment>
      {
        float x = vBikePos.x; float y = vBikePos.y;
        float span = 1.0;
        float u = x + 0.55;
        float t1 = u*cos(a1) + (y-0.55)*sin(a1)*1.2;
        float t2 = u*cos(a2) + (y-0.55)*sin(a2)*1.2;
        float w1 = smoothstep(split1-feather, split1+feather, t1);
        float w2 = smoothstep(split2-feather, split2+feather, t2);
        vec3 paintCol = mix(c1, c2, w1);
        if(trio>0.5) paintCol = mix(paintCol, c3, w2);
        if(crackle>0.5){
          float cr = texture2D(crackTex, vBikePos.xy*2.2).r;
          paintCol = mix(paintCol, vec3(0.9), smoothstep(0.68,0.92,cr)*0.75);
        }
        diffuseColor.rgb *= paintCol;
      }`);
    m.userData.shader = sh;
  };
  m.customProgramCacheKey = ()=>'logan-paint';
  return m;
}
paintMat = makePaintMaterial();
let logoMat = new THREE.MeshStandardMaterial({color:state.paint.logo,roughness:.4,metalness:.3});

/* ==================== 车架 ==================== */
let bike = null;
const PART_POS = { // 分解视图偏移
  frontWheel:new THREE.Vector3(.55,0,0), rearWheel:new THREE.Vector3(-.55,0,0),
  cockpit:new THREE.Vector3(0,.32,0), drivetrain:new THREE.Vector3(0,-.05,.22),
  saddle:new THREE.Vector3(0,.2,0), frame:new THREE.Vector3(0,0,0)
};
function buildBike(){
  if(bike){scene.remove(bike);bike.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
  bike = new THREE.Group();
  const g = state.frame.geo;
  const T = g.tube, AERO = g.aero;
  const BB=[-.07,.30,0], STtop=[-.235,.86,0], HTtop=[.345,.83,0], HTbot=[.40,.665,0];
  const RW=[-.52,.335,0], FW=[.52,.335,0];
  const frameG = new THREE.Group(); frameG.name='frame';
  /* 主 triangle */
  frameG.add(tube(STtop,HTtop,.021*T,.019*T,paintMat,.72));                 // 上管
  frameG.add(tube(BB,HTbot,.03*T,.026*T,paintMat,.62));                    // 下管
  frameG.add(tube(BB,STtop,.024*T,.019*T,paintMat,.6+AERO*.25));           // 立管
  frameG.add(tube(HTtop,HTbot,.024*T,.026*T,paintMat,.8));                 // 头管
  [-1,1].forEach(s=>{
    frameG.add(tube([RW[0],RW[1],s*.062],[STtop[0]+.01,STtop[1]-.1,s*.014],.011,.008,paintMat,.8)); // 后上叉
    frameG.add(tube([RW[0],RW[1],s*.062],[BB[0],BB[1],s*.03],.012,.014,paintMat,.8));               // 后下叉
    frameG.add(tube([HTbot[0]+.005,HTbot[1]-.02,s*.016],[FW[0],FW[1],s*.05],.02,.013,paintMat,.55));// 前叉
  });
  frameG.add(cyl(.032,.062,paintMat,HTbot[0]-.006,HTbot[1]-.005,0));        // 碗组
  /* 品牌贴字（下管） */
  const dn = textPlate(state.frame.brand,state.paint.logo,.30,.036,84);
  dn.position.set(.155,.485,.0405);
  dn.rotation.z = Math.atan2(HTbot[1]-BB[1],HTbot[0]-BB[0]);
  dn.rotation.x = -.06;
  dn.name='logo';frameG.add(dn);
  const dn2 = dn.clone(); dn2.position.z=-.0405; dn2.rotation.y=Math.PI; dn2.rotation.z=-dn.rotation.z; frameG.add(dn2);
  const st = textPlate(state.frame.brand,state.paint.logo,.16,.02,80);
  st.position.set(-.13,.66,.028);st.rotation.z=Math.atan2(STtop[1]-BB[1],STtop[0]-BB[0])+Math.PI/2;st.rotation.x=-.08;
  frameG.add(st);
  /* 水壶与水壶架 */
  const bottle = cyl(.031,.16,M.white,.12,.44,.0);
  bottle.rotation.z=-.35;frameG.add(bottle);
  frameG.add(box(.02,.1,.07,M.black,.115,.38,0));
  bike.add(frameG);

  /* 座舱 */
  const cockpit = new THREE.Group(); cockpit.name='cockpit';
  cockpit.add(tube([HTtop[0],HTtop[1],0],[HTtop[0]+.02,HTtop[1]+.055,0],.016,.014,M.carbon));
  cockpit.add(tube([HTtop[0]+.02,HTtop[1]+.055,0],[HTtop[0]+.105,HTtop[1]+.062,0],.014,.013,M.carbon,.9)); // 把立
  cockpit.add(tube([HTtop[0]+.105,HTtop[1]+.062,-.195],[HTtop[0]+.105,HTtop[1]+.062,.195],.012,.012,M.carbon)); // 把横
  [-1,1].forEach(s=>{
    const z=s*.195, x=HTtop[0]+.105, y=HTtop[1]+.062;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x,y,z),new THREE.Vector3(x+.045,y-.012,z),
      new THREE.Vector3(x+.062,y-.075,z),new THREE.Vector3(x+.02,y-.135,z),
      new THREE.Vector3(x-.03,y-.13,z)]);
    const drop = new THREE.Mesh(new THREE.TubeGeometry(curve,20,.011,10),M.black);
    drop.castShadow=true;cockpit.add(drop);
    const hood = box(.04,.055,.026,M.black,x+.024,y+.008,z);
    hood.rotation.z=-.4;cockpit.add(hood);
    const lever = box(.01,.062,.016,M.darkAlloy,x+.048,y-.026,z);
    lever.rotation.z=-.25;cockpit.add(lever);
  });
  /* 码表 */
  const comp = box(.055,.012,.04,M.black,HTtop[0]+.07,HTtop[1]+.085,0);
  cockpit.add(comp);
  const scr = box(.044,.002,.03,new THREE.MeshStandardMaterial({color:'#9fb8a8',roughness:.2,emissive:'#3a4a3e',emissiveIntensity:.5}),HTtop[0]+.07,HTtop[1]+.093,0);
  cockpit.add(scr);
  bike.add(cockpit);

  /* 座管与座垫 */
  const saddle = new THREE.Group(); saddle.name='saddle';
  saddle.add(tube(STtop,[-.245,.945,0],.013,.011,M.carbon,.5));
  const rail = tube([-.30,.95,-.03],[-.19,.95,-.03],.004,.004,M.darkAlloy);
  saddle.add(rail);saddle.add(tube([-.30,.95,.03],[-.19,.95,.03],.004,.004,M.darkAlloy));
  const sad = box(.16,.022,.062,M.black,-.245,.962,0);
  sad.rotation.z=.04;saddle.add(sad);
  saddle.add(box(.075,.02,.085,M.black,-.29,.96,0));
  bike.add(saddle);

  /* 传动 */
  const drive = new THREE.Group(); drive.name='drivetrain';
  const gs = state.gs;
  const chainringR = .03 + gs.teeth*.0016;
  const cr = cyl(chainringR,.008,M.alloy,BB[0],BB[1],.052,'z');
  cr.name='chainring';drive.add(cr);
  for(let i=0;i<gs.teeth;i++){
    const a=i/gs.teeth*Math.PI*2;
    const tooth=box(.006,.009,.007,M.alloy,BB[0]+Math.cos(a)*(chainringR+.003),BB[1]+Math.sin(a)*(chainringR+.003),.052);
    tooth.rotation.z=a;drive.add(tooth);
  }
  for(let i=0;i<5;i++){
    const a=i/5*Math.PI*2;
    drive.add(tube([BB[0],BB[1],.052],[BB[0]+Math.cos(a)*chainringR*.7,BB[1]+Math.sin(a)*chainringR*.7,.052],.008,.006,M.darkAlloy));
  }
  drive.add(cyl(.028,.02,M.darkAlloy,BB[0],BB[1],.062,'z'));
  const crank = box(.02,.155,.016,M.carbon,BB[0]-.028,BB[1]-.045,.07);
  crank.rotation.z=.35;crank.name='crank';drive.add(crank);
  drive.add(box(.06,.015,.075,M.black,BB[0]-.06,BB[1]-.12,.075));
  const crank2 = box(.02,.155,.016,M.carbon,BB[0]+.03,BB[1]+.05,-.062);
  crank2.rotation.z=.35;drive.add(crank2);
  /* 飞轮 */
  for(let i=0;i<6;i++){
    drive.add(cyl(.026+i*.005,.0035,i%2?M.alloy:M.darkAlloy,RW[0],RW[1],.052+i*.007,'z'));
  }
  /* 后拨 */
  drive.add(box(.022,.05,.03,M.darkAlloy,RW[0]+.03,RW[1]-.07,.06));
  drive.add(box(.014,.075,.02,M.carbon,RW[0]+.045,RW[1]-.115,.062));
  drive.add(cyl(.016,.014,M.black,RW[0]+.045,RW[1]-.145,.062,'z'));
  drive.add(cyl(.016,.014,M.black,RW[0]+.045,RW[1]-.085,.062,'z'));
  /* 前拨 */
  drive.add(box(.02,.045,.03,M.darkAlloy,BB[0]+.02,BB[1]+.14,.045));
  /* 链条（简化环） */
  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(BB[0],BB[1]+chainringR,.055),
    new THREE.Vector3(RW[0],RW[1]+.045,.06),
    new THREE.Vector3(RW[0]-.05,RW[1],.06),
    new THREE.Vector3(RW[0],RW[1]-.045,.06),
    new THREE.Vector3(BB[0],BB[1]-chainringR,.055),
    new THREE.Vector3(BB[0]+chainringR+.01,BB[1],.055)
  ],true);
  const chain = new THREE.Mesh(new THREE.TubeGeometry(chainCurve,60,.0045,6,true),M.darkAlloy);
  chain.name='chain';drive.add(chain);
  /* 碟刹 */
  [FW,RW].forEach((W,i)=>{
    const disc = cyl(.072,.003,M.alloy,W[0],W[1],-.055,'z');drive.add(disc);
    drive.add(cyl(.03,.005,M.darkAlloy,W[0],W[1],-.058,'z'));
    drive.add(box(.02,.05,.024,M.black,W[0]+(i?-.055:.055),W[1]+.03,-.05));
  });
  bike.add(drive);

  /* 轮组 */
  bike.add(buildWheel(state.front,true,FW));
  bike.add(buildWheel(state.rear,false,RW));
  scene.add(bike);
  return bike;
}

function buildWheel(def,isFront,pos){
  const grp = new THREE.Group();
  grp.name = isFront?'frontWheel':'rearWheel';
  const R=.335, rimH = def.rim/1000*.72;
  /* 轮圈：Lathe 剖面 */
  const pts=[];
  pts.push(new THREE.Vector2(R-rimH,-.021));
  pts.push(new THREE.Vector2(R-rimH,.021));
  pts.push(new THREE.Vector2(R-.004,.024));
  pts.push(new THREE.Vector2(R+.002,.017));
  pts.push(new THREE.Vector2(R+.002,-.017));
  pts.push(new THREE.Vector2(R-.004,-.024));
  pts.push(new THREE.Vector2(R-rimH,-.021));
  const rimMat = new THREE.MeshPhysicalMaterial({color:def.c,roughness:.3,metalness:.55,clearcoat:.6,clearcoatRoughness:.2});
  const rim = new THREE.Mesh(new THREE.LatheGeometry(pts,72),rimMat);
  rim.rotation.x=Math.PI/2;rim.castShadow=true;grp.add(rim);
  /* 轮胎 */
  const tire = new THREE.Mesh(new THREE.TorusGeometry(R+.006,.023,16,72),M.rubber);
  tire.castShadow=true;grp.add(tire);
  const tanwall = new THREE.Mesh(new THREE.TorusGeometry(R+.004,.017,10,72),new THREE.MeshStandardMaterial({color:'#6e553c',roughness:.85}));
  tanwall.scale.set(1,1,.4);tanwall.position.z=.012;grp.add(tanwall);
  /* 辐条 */
  const n = def.sp;
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2, side=i%2?1:-1;
    const rimP=[Math.cos(a)*(R-rimH),Math.sin(a)*(R-rimH),side*.02];
    const hubA = a + (i%4<2?.55:-.55);
    const hubP=[Math.cos(hubA)*.026,Math.sin(hubA)*.026,side*.032];
    grp.add(tube(hubP,rimP,.0016,.0016,M.darkAlloy));
  }
  /* 花鼓 */
  grp.add(cyl(.03,.075,M.darkAlloy,0,0,0,'z'));
  grp.add(cyl(.016,.1,M.alloy,0,0,0,'z'));
  /* 品牌贴字（轮圈两侧各 3 处） */
  for(let k=0;k<3;k++){
    const a=k/3*Math.PI*2+.4;
    const tp=textPlate(def.brand,'#c9ccd1',rimH*2.6,.02,90);
    tp.position.set(Math.cos(a)*(R-rimH/2),Math.sin(a)*(R-rimH/2),.026);
    tp.rotation.z=a+Math.PI/2;
    grp.add(tp);
    const tp2=textPlate(def.brand,'#c9ccd1',rimH*2.6,.02,90);
    tp2.position.set(Math.cos(a)*(R-rimH/2),Math.sin(a)*(R-rimH/2),-.026);
    tp2.rotation.y=Math.PI;tp2.rotation.z=-(a+Math.PI/2);
    grp.add(tp2);
  }
  grp.position.set(...pos);
  return grp;
}

/* ==================== 涂装应用 ==================== */
function applyPaint(){
  const p = state.paint;
  const u = paintMat.userData.u;
  u.c1.value.set(p.c1);u.c2.value.set(p.c2);u.c3.value.set(p.c3);
  u.split1.value=p.split1;u.split2.value=p.split2;
  u.feather.value=Math.max(.001,p.feather);
  u.a1.value=p.angle1*Math.PI/180;u.a2.value=p.angle2*Math.PI/180;
  u.trio.value=p.pattern==='trio'?1:0;
  u.crackle.value=p.finish==='crackle'?1:0;
  const gl=GLOSS[p.gloss];
  paintMat.roughness=gl.rough;paintMat.clearcoat=gl.cc;paintMat.metalness=gl.metal;
  if(p.finish==='chameleon'){
    paintMat.iridescence=1;paintMat.iridescenceIOR=1.8;
    paintMat.iridescenceThicknessRange=[120,460];
  }else{paintMat.iridescence=0;}
  paintMat.needsUpdate=true;
  logoMat.color.set(p.logo);
  if(bike)bike.traverse(o=>{
    if(o.name==='logo'&&o.material){o.material.color.set(p.logo);}
  });
}

/* ==================== 相机轨道 ==================== */
const orbit = {theta:.62,phi:1.18,dist:3.1,target:new THREE.Vector3(0,.5,0),
  tTheta:.62,tPhi:1.18,tDist:3.1,tTarget:new THREE.Vector3(0,.5,0)};
function orbitUpdate(){
  orbit.theta+= (orbit.tTheta-orbit.theta)*.09;
  orbit.phi += (orbit.tPhi-orbit.phi)*.09;
  orbit.dist += (orbit.tDist-orbit.dist)*.09;
  orbit.target.lerp(orbit.tTarget,.09);
  const sp=Math.sin(orbit.phi),x=orbit.dist*sp*Math.sin(orbit.theta),
    y=orbit.dist*Math.cos(orbit.phi),z=orbit.dist*sp*Math.cos(orbit.theta);
  camera.position.set(x+orbit.target.x,y+orbit.target.y,z+orbit.target.z);
  camera.lookAt(orbit.target);
}
let dragging=false,px=0,py=0;
renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;px=e.clientX;py=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointerup',()=>dragging=false);
renderer.domElement.addEventListener('pointermove',e=>{
  if(!dragging)return;
  orbit.tTheta-=(e.clientX-px)*.006;
  orbit.tPhi=Math.max(.15,Math.min(1.65,orbit.tPhi-(e.clientY-py)*.004));
  px=e.clientX;py=e.clientY;
});
renderer.domElement.addEventListener('wheel',e=>{
  orbit.tDist=Math.max(.7,Math.min(7,orbit.tDist+e.deltaY*.0022));
},{passive:true});
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
});
function focusWhole(){
  orbit.tTheta=.62;orbit.tPhi=1.18;orbit.tDist=3.1;orbit.tTarget.set(0,.5,0);
}
const raycaster = new THREE.Raycaster();
renderer.domElement.addEventListener('dblclick',e=>{
  if(state.mode==='ride')return;
  const r=renderer.domElement.getBoundingClientRect();
  const m=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);
  raycaster.setFromCamera(m,camera);
  const hits=raycaster.intersectObjects(bike.children,true);
  if(!hits.length)return;
  let g=hits[0].object;
  while(g.parent&&g.parent!==bike)g=g.parent;
  const wp=new THREE.Vector3();g.getWorldPosition(wp);
  if(g.name==='frame')wp.set(.05,.55,0);
  orbit.tTarget.copy(wp);
  orbit.tDist=1.0;
  const names={frame:'车架',frontWheel:'前轮 · '+state.front.name,rearWheel:'后轮 · '+state.rear.name,
    cockpit:'座舱',drivetrain:'传动 · '+state.gs.name,saddle:'座垫'};
  $('#curPart').textContent=names[g.name]||'整车';
  toast('近看：'+($('#curPart').textContent));
});

/* ==================== 分解视图 ==================== */
let explodeT=0,explodeTarget=0;
function explodeUpdate(){
  explodeT+=(explodeTarget-explodeT)*.08;
  if(!bike)return;
  bike.children.forEach(g=>{
    const off=PART_POS[g.name];
    if(!off)return;
    if(!g.userData.base)g.userData.base=g.position.clone();
    g.position.copy(g.userData.base).addScaledVector(off,explodeT);
  });
}

/* ==================== 试转档位 ==================== */
let pedalT=0,pedalOn=false;
function drivetrainUpdate(dt){
  if(pedalOn)pedalT+=dt*6;
  else pedalT*= .95;
  if(!bike)return;
  const drive=bike.getObjectByName('drivetrain');
  if(drive){
    const cr=drive.getObjectByName('chainring');
    if(cr)cr.rotation.y=pedalT;
    const ck=drive.getObjectByName('crank');
    if(ck){ck.rotation.x=0;ck.position.y=.30+Math.sin(pedalT)*.05;ck.position.x=-.07-.028+Math.cos(pedalT)*.03;}
  }
  bike.children.forEach(g=>{
    if(g.name==='frontWheel'||g.name==='rearWheel')g.rotation.z=-pedalT*.6;
  });
}

/* ==================== 场景装配与刷新 ==================== */
function refresh(rebuild){
  if(rebuild!==false)buildBike();
  applyPaint();
  const c=calc();
  $('#bikeName').textContent=state.frame.name;
  $('#weightTop').textContent=c.weight.toFixed(3)+' kg';
  $('#weightBottom').innerHTML=c.weight.toFixed(3)+'<span>kg</span>';
  $('#priceBottom').innerHTML=fmt(c.price)+'<span>元</span>';
  $('#gsBottom').textContent=state.gs.name;
  $('#paintName').textContent=paintDisplayName();
  renderPanel();
}
function paintDisplayName(){
  if(state.paint.pattern==='single')return state.paint.gloss==='matte'?'哑光单色':'单色定制';
  const cols={main:'主色',mid:'中段',sub:'副色'};
  return (state.paint.pattern==='trio'?'三拼':'双拼')+' · '+FINISH[state.paint.finish].n;
}

/* ==================== UI：面板 ==================== */
const CATS=[{id:'frame',n:'车架'},{id:'front',n:'前轮'},{id:'rear',n:'后轮'},{id:'gs',n:'套件'}];
function renderTabs(){
  const tabs = state.mode==='workshop'?[{id:'parts',n:'工位'},{id:'plans',n:'方案'}]
    :[{id:'split',n:'分色设计'},{id:'color',n:'颜色与漆面'},{id:'logo',n:'车标 LOGO'}];
  $('#ptabs').innerHTML=tabs.map(t=>`<button data-t="${t.id}" class="${state.tab===t.id?'on':''}">${t.n}</button>`).join('');
  $$('#ptabs button').forEach(b=>b.onclick=()=>{state.tab=b.dataset.t;renderPanel();});
}
function renderPanel(){
  renderTabs();
  const body=$('#pbody');
  if(state.mode==='paint'){renderPaintPanel(body);return;}
  if(state.tab==='plans'){renderPlans(body);return;}
  /* 工位 */
  let html=`<div class="catbar">${CATS.map(c=>`<button data-cat="${c.id}" class="${state.cat===c.id?'on':''}">${c.n}</button>`).join('')}</div>`;
  if(state.cat==='frame'){
    html+=FRAMES.map((f,i)=>`
      <div class="item ${state.frame.id===f.id?'sel':''}" data-frame="${f.id}">
        <div class="num">${String(i+1).padStart(2,'0')} / ${FRAMES.length}</div>
        <h4>${f.name}</h4>
        <div class="sub">${f.paint} · ${(f.w*0.52/1000).toFixed(2)} kg 车架组</div>
        <div class="swrow">${f.c.map(c=>`<i style="background:${c}"></i>`).join('')}</div>
        <div class="price">¥ ${fmt(f.p)}</div><span class="ck">✓</span>
      </div>`).join('');
  }else if(state.cat==='gs'){
    html+=GROUPSETS.map(g=>`
      <div class="item ${state.gs.id===g.id?'sel':''}" data-gs="${g.id}">
        <h4>${g.name}</h4><div class="sub">${g.spec}</div>
        <div class="chips"><span class="chip">${(g.w/1000).toFixed(2)} kg</span><span class="chip">极速 ${g.vmax} km/h</span></div>
        <div class="price">¥ ${fmt(g.p)}</div><span class="ck">✓</span>
      </div>`).join('')+
      `<button class="tbtn" id="btnSpin" style="width:100%;margin-top:4px">试转档位</button>`;
  }else{
    const isF=state.cat==='front',cur=isF?state.front:state.rear;
    html+=WHEELS.map((w,i)=>`
      <div class="item ${cur.id===w.id?'sel':''}" data-wheel="${w.id}">
        <div class="num">${String(i+1).padStart(2,'0')} / ${WHEELS.length}</div>
        <h4>${w.name}</h4>
        <div class="sub">框高 ${w.rim} mm · 单只 ${(w.w/2000).toFixed(2)} kg · 气动 +${w.a.aero}</div>
        <div class="price">¥ ${fmt(w.p)}</div><span class="ck">✓</span>
      </div>`).join('');
  }
  html+=cmpHTML();
  body.innerHTML=html;
  $$('#pbody [data-cat]').forEach(b=>b.onclick=()=>{state.cat=b.dataset.cat;renderPanel();});
  $$('#pbody [data-frame]').forEach(el=>el.onclick=()=>{
    state.frame=FRAMES.find(f=>f.id===el.dataset.frame);
    state.paint.c1=state.frame.c[0];state.paint.c2=state.frame.c[1];state.paint.c3=state.frame.c[2];
    state.paint.logo=state.frame.logo;
    $('#curPart').textContent='车架 · '+state.frame.name;
    refresh();
  });
  $$('#pbody [data-wheel]').forEach(el=>el.onclick=()=>{
    const w=WHEELS.find(x=>x.id===el.dataset.wheel);
    if(state.cat==='front')state.front=w;else state.rear=w;
    $('#curPart').textContent=(state.cat==='front'?'前轮 · ':'后轮 · ')+w.name;
    refresh();
  });
  $$('#pbody [data-gs]').forEach(el=>el.onclick=()=>{
    state.gs=GROUPSETS.find(g=>g.id===el.dataset.gs);
    $('#curPart').textContent=state.gs.name;refresh();
  });
  const spin=$('#btnSpin');
  if(spin)spin.onclick=()=>{pedalOn=!pedalOn;spin.textContent=pedalOn?'停止试转':'试转档位';toast(pedalOn?'试转档位中，观察牙盘与轮组':'已停止');};
}
function cmpHTML(){
  const a=calc().attrs;
  const base=state.confirmed?calcOf(state.confirmed):null;
  return `<div class="cmpbox"><h3>试装对比</h3>`+
    [['aero','气动'],['light','轻量'],['stiff','刚性'],['handle','操控'],['comfort','舒适']].map(([k,n])=>{
      const d=base?a[k]-base[k]:0;
      return `<div class="cmpr"><span class="nm">${n}</span><span class="tr"><i style="width:${a[k]}%"></i></span>
        <span class="vl">${a[k]}</span><span class="df ${d>0?'up':d<0?'dn':'eq'}">${d>0?'+'+d:d}</span></div>`;
    }).join('')+`</div>`;
}
function calcOf(s){
  const f=FRAMES.find(x=>x.id===s.frame),fw=WHEELS.find(x=>x.id===s.front),
    rw=WHEELS.find(x=>x.id===s.rear),gs=GROUPSETS.find(x=>x.id===s.gs);
  const w=(f.w*0.52+fw.w*0.5+rw.w*0.5+gs.w+FINISH[s.paint.finish].w+1450)/1000;
  const attrs={};
  ['aero','light','stiff','handle','comfort'].forEach(k=>{
    let v=f.a[k]*0.55+50*0.45+fw.a[k]*0.5+rw.a[k]*0.5+gs.a[k]*0.5;
    if(k==='light')v-=(w-7)*4;
    attrs[k]=Math.max(50,Math.min(99,Math.round(v)));
  });
  return attrs;
}
/* 方案 */
function getPlans(){try{return JSON.parse(localStorage.getItem('logan-plans')||'[]');}catch(e){return[];}}
function renderPlans(body){
  const plans=getPlans();
  body.innerHTML = plans.length? plans.map((p,i)=>`
    <div class="plan-item">
      <h4>${p.name}</h4>
      <div class="sub">${p.frameName}<br>${p.frontName} / ${p.rearName}<br>${p.gsName} · ${p.weight.toFixed(3)} kg · ¥${fmt(p.price)}</div>
      <div class="prow"><button data-load="${i}">载入</button><button class="del" data-del="${i}">删除</button></div>
    </div>`).join('')
    :`<div class="empty">还没有保存的方案<br>调好配置后点右上角「保存方案」</div>`;
  $$('#pbody [data-load]').forEach(b=>b.onclick=()=>{
    const p=getPlans()[+b.dataset.load];
    restore(p.cfg);refresh();toast('已载入方案「'+p.name+'」');
  });
  $$('#pbody [data-del]').forEach(b=>b.onclick=()=>{
    const ps=getPlans();ps.splice(+b.dataset.del,1);
    localStorage.setItem('logan-plans',JSON.stringify(ps));renderPanel();
  });
}

/* ==================== 涂装面板 ==================== */
const ZONE_KEYS=[['main','主色','c1'],['mid','中段','c2'],['sub','副色','c3'],['logo','LOGO','logo']];
function renderPaintPanel(body){
  const p=state.paint;
  if(state.tab==='split'){
    body.innerHTML=`
      <div class="ctl"><div class="ch"><h3>拼色模式</h3></div>
        <div class="optrow">
          <span class="o ${p.pattern==='single'?'on red':''}" data-pat="single">单色</span>
          <span class="o ${p.pattern==='duo'?'on red':''}" data-pat="duo">双拼</span>
          <span class="o ${p.pattern==='trio'?'on red':''}" data-pat="trio">三拼</span>
        </div></div>
      <div class="ctl"><div class="ch"><h3>渐变与分色</h3></div>
        ${slider('split1','分色位置 ①',p.split1,0,1,.01,v=>(v*100).toFixed(0)+'%')}
        ${p.pattern==='trio'?slider('split2','分色位置 ②',p.split2,0,1,.01,v=>(v*100).toFixed(0)+'%'):''}
        ${slider('feather','渐变范围',p.feather,0,.5,.01,v=>(v*100).toFixed(0)+'%')}
        ${slider('angle1','分界线角度 ①',p.angle1,-75,75,1,v=>v+'°')}
        ${p.pattern==='trio'?slider('angle2','分界线角度 ②',p.angle2,-75,75,1,v=>v+'°'):''}
        <p class="pnote">分色位置控制颜色在车架上的分布比例；渐变范围越小分界越锐利；两条分界线角度可独立调整。</p></div>
      <div class="ctl"><div class="ch"><h3>快捷预设</h3></div>
        <div class="optrow">
          <span class="o" data-preset="fade">渐变色</span>
          <span class="o" data-preset="sharp">硬分色</span>
          <span class="o" data-preset="diag">斜切队版</span>
        </div></div>
      <div class="ctl"><div class="ch"><h3>涂装操作</h3></div>
        <div class="optrow"><span class="o" id="resetPaint">恢复原厂涂装</span><span class="o" id="randPaint">随机配色</span></div>
        <p class="pnote">原厂涂装：${state.frame.paint}；调整后重量与售价实时联动。</p></div>`;
    $$('#pbody [data-pat]').forEach(el=>el.onclick=()=>{
      p.pattern=el.dataset.pat;
      if(p.pattern==='single'){p.split1=0;p.split2=0;}
      if(p.pattern==='duo'){p.split1=.5;p.feather=Math.min(p.feather,.2);}
      if(p.pattern==='trio'){p.split1=.42;p.split2=.72;}
      refresh(false);
    });
    bindSliders();
    $$('#pbody [data-preset]').forEach(el=>el.onclick=()=>{
      const t=el.dataset.preset;
      if(t==='fade'){p.feather=.42;p.angle1=10;p.angle2=-12;}
      if(t==='sharp'){p.feather=.005;p.angle1=0;p.angle2=0;}
      if(t==='diag'){p.feather=.05;p.angle1=48;p.angle2=-42;}
      refresh(false);
    });
    $('#resetPaint').onclick=()=>{
      p.c1=state.frame.c[0];p.c2=state.frame.c[1];p.c3=state.frame.c[2];p.logo=state.frame.logo;
      p.finish='solid';p.gloss='gloss';refresh(false);toast('已恢复 '+state.frame.paint+' 原厂涂装');
    };
    $('#randPaint').onclick=()=>{
      p.c1=SWATCHES[Math.floor(Math.random()*24)];
      p.c2=SWATCHES[Math.floor(Math.random()*24)];
      p.c3=SWATCHES[Math.floor(Math.random()*24)];
      refresh(false);toast('已随机生成三拼配色');
    };
  }else if(state.tab==='color'){
    const zoneKey=ZONE_KEYS.find(z=>z[0]===state.zone)[2];
    body.innerHTML=`
      <div class="ctl"><div class="ch"><h3>配色区域</h3><button class="mini" id="swapMain">交换主副色</button></div>
        <div class="zones">${ZONE_KEYS.map(z=>`<span class="z ${state.zone===z[0]?'on':''}" data-zone="${z[0]}">${z[1]}</span>`).join('')}</div>
        <div class="pickrow">
          <input type="color" id="colPick" value="${p[zoneKey]}">
          <input class="hex" id="colHex" value="${p[zoneKey].toUpperCase()}" maxlength="7">
        </div>
        <div class="swatches">${SWATCHES.map(c=>`<i data-c="${c}" style="background:${c}" class="${p[zoneKey].toLowerCase()===c.toLowerCase()?'on':''}"></i>`).join('')}</div></div>
      <div class="ctl"><div class="ch"><h3>漆料</h3></div>
        <div class="optrow">${Object.entries(FINISH).map(([k,v])=>`<span class="o ${p.finish===k?'on':''}" data-fin="${k}">${v.n}</span>`).join('')}</div>
        <p class="pnote">冰裂 +38 g / +¥1,800；变色龙 +45 g / +¥3,200</p></div>
      <div class="ctl"><div class="ch"><h3>漆面质感</h3></div>
        <div class="optrow">${Object.entries(GLOSS).map(([k,v])=>`<span class="o ${p.gloss===k?'on':''}" data-gl="${k}">${v.n}</span>`).join('')}</div></div>`;
    $$('#pbody [data-zone]').forEach(el=>el.onclick=()=>{state.zone=el.dataset.zone;renderPanel();});
    const setCol=v=>{
      if(!/^#[0-9a-fA-F]{6}$/.test(v))return;
      p[ZONE_KEYS.find(z=>z[0]===state.zone)[2]]=v;
      refresh(false);
      $('#colHex').value=v.toUpperCase();
      $('#colPick').value=v;
    };
    $('#colPick').oninput=e=>setCol(e.target.value);
    $('#colHex').onchange=e=>setCol(e.target.value);
    $$('#pbody .swatches i').forEach(el=>el.onclick=()=>setCol(el.dataset.c));
    $('#swapMain').onclick=()=>{const t=p.c1;p.c1=p.c3;p.c3=t;refresh(false);};
    $$('#pbody [data-fin]').forEach(el=>el.onclick=()=>{p.finish=el.dataset.fin;refresh(false);});
    $$('#pbody [data-gl]').forEach(el=>el.onclick=()=>{p.gloss=el.dataset.gl;refresh(false);});
  }else{
    body.innerHTML=`
      <div class="ctl"><div class="ch"><h3>车标 LOGO 颜色</h3></div>
        <div class="pickrow"><input type="color" id="logoPick" value="${p.logo}">
          <input class="hex" id="logoHex" value="${p.logo.toUpperCase()}" maxlength="7"></div>
        <div class="swatches">${SWATCHES.map(c=>`<i data-c="${c}" style="background:${c}"></i>`).join('')}</div>
        <p class="pnote">改变车架下管与立管品牌字样颜色。</p></div>
      <div class="ctl"><div class="ch"><h3>当前车型</h3></div><p class="pnote">${state.frame.name} · ${state.frame.brand}</p></div>`;
    const setL=v=>{if(!/^#[0-9a-fA-F]{6}$/.test(v))return;p.logo=v;refresh(false);};
    $('#logoPick').oninput=e=>setL(e.target.value);
    $('#logoHex').onchange=e=>setL(e.target.value);
    $$('#pbody .swatches i').forEach(el=>el.onclick=()=>setL(el.dataset.c));
  }
}
function slider(key,label,val,min,max,step,fmt){
  return `<div class="slider-row"><div class="lr"><span>${label}</span><b id="sv-${key}">${fmt(val)}</b></div>
    <input type="range" data-sl="${key}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
}
function bindSliders(){
  $$('#pbody [data-sl]').forEach(el=>{
    el.oninput=()=>{
      const k=el.dataset.sl,v=parseFloat(el.value);
      state.paint[k]=v;
      $('#sv-'+k).textContent=k.startsWith('angle')?v+'°':(v*100).toFixed(0)+'%';
      applyPaint();
      const c=calc();
      $('#weightTop').textContent=c.weight.toFixed(3)+' kg';
      $('#weightBottom').innerHTML=c.weight.toFixed(3)+'<span>kg</span>';
    };
  });
}

/* ==================== 模式切换 ==================== */
function setMode(m){
  state.mode=m;
  document.body.classList.toggle('riding',m==='ride');
  $$('.modes button').forEach(b=>b.classList.toggle('on',b.dataset.mode===m));
  $('#brandSub').textContent=m==='paint'?'LOGAN / PAINT SHOP':m==='ride'?'LOGAN / RIDER STUDIO':'LOGAN / WORKSHOP';
  state.tab = m==='paint'?'split':'parts';
  if(m==='ride'){
    enterRide();
  }else{
    exitRide();
    $('#curPart').textContent='整车';
    focusWhole();
    if(m==='paint'){orbit.tDist=2.2;orbit.tTarget.set(.02,.55,0);}
    renderPanel();
  }
  $('#btnRide2').textContent=m==='ride'?'返回工坊 →':'出发骑行 →';
}
$$('.modes button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
$('#btnRide2').onclick=()=>setMode(state.mode==='ride'?'workshop':'ride');

/* 查看模式 */
$$('.viewmodes button').forEach(b=>b.onclick=()=>{
  const v=b.dataset.view;
  $$('.viewmodes button').forEach(x=>x.classList.toggle('on',x===b));
  if(v==='explode'){explodeTarget=explodeTarget?0:1;orbit.tDist=3.6;toast(explodeTarget?'分解视图':'已复原');}
  else if(v==='whole'){explodeTarget=0;focusWhole();$('#curPart').textContent='整车';}
  else if(v==='side'){orbit.tTheta=Math.PI/2;orbit.tPhi=1.42;orbit.tDist=2.5;orbit.tTarget.set(0,.5,0);}
  else if(v==='photo'){photoMode();}
});
function photoMode(){
  const w=innerWidth,h=innerHeight;
  const old={x:renderer.domElement.width,y:renderer.domElement.height};
  const prevDist=orbit.tDist;
  orbit.tDist=2.4;
  setTimeout(()=>{
    const url=renderer.domElement.toDataURL('image/png');
    const a=document.createElement('a');a.href=url;
    a.download=`LOGAN-${state.frame.id}-${Date.now()}.png`;a.click();
    toast('摄影图已保存到下载目录');
  },450);
}

/* 保存方案 */
$('#btnSavePlan').onclick=()=>{$('#saveModal').classList.add('on');$('#planName').focus();};
$('#saveCancel').onclick=()=>$('#saveModal').classList.remove('on');
$('#saveOk').onclick=()=>{
  const name=$('#planName').value.trim()||'未命名方案';
  const c=calc();
  const plans=getPlans();
  plans.unshift({name,cfg:snapshot(),frameName:state.frame.name,frontName:state.front.name,
    rearName:state.rear.name,gsName:state.gs.name,weight:c.weight,price:c.price,time:Date.now()});
  localStorage.setItem('logan-plans',JSON.stringify(plans));
  $('#saveModal').classList.remove('on');$('#planName').value='';
  toast('方案「'+name+'」已保存（共 '+plans.length+' 套）');
};
$('#btnConfirm').onclick=()=>{
  state.confirmed=snapshot();
  renderPanel();
  toast('装车完成！'+state.frame.name+' · '+calc().weight.toFixed(3)+' kg · ¥'+fmt(calc().price));
};
$('#btnReset').onclick=()=>{
  restore(state.confirmed);refresh();toast('已回滚到上次确认的配置');
};
function toast(t){
  const el=$('#toast');el.textContent=t;el.classList.add('show');
  clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('show'),2400);
}

/* ==================== 试骑 ==================== */
const ride={on:false,speed:0,t:0,dist:0,energy:100,hr:98,cam:0,road:null,sway:0};
function enterRide(){
  ride.on=true;ride.speed=0;ride.t=0;ride.dist=0;ride.energy=100;ride.hr=98;
  buildRoad();
  orbit.tTheta=Math.PI;orbit.tPhi=1.32;orbit.tDist=2.6;orbit.tTarget.set(0,.6,0);
  $('#curPart').textContent='整车';
}
function exitRide(){
  ride.on=false;
  if(ride.road){scene.remove(ride.road);ride.road=null;}
  scene.fog=new THREE.Fog('#0b0b0e',8,26);
  scene.background=new THREE.Color('#0b0b0e');
  ground.visible=true;grid.visible=true;
  if(bike){bike.position.set(0,0,0);bike.rotation.set(0,0,0);}
}
function buildRoad(){
  if(ride.road)return;
  const road=new THREE.Group();
  ground.visible=false;grid.visible=false;
  scene.background=new THREE.Color('#a8c4d6');
  scene.fog=new THREE.Fog('#a8c4d6',10,42);
  const asphalt=new THREE.Mesh(new THREE.PlaneGeometry(8,300),new THREE.MeshStandardMaterial({color:'#4a4d50',roughness:.95}));
  asphalt.rotation.x=-Math.PI/2;asphalt.position.set(0,-.002,-80);asphalt.receiveShadow=true;road.add(asphalt);
  const grass=new THREE.Mesh(new THREE.PlaneGeometry(200,300),new THREE.MeshStandardMaterial({color:'#5d7f4e',roughness:1}));
  grass.rotation.x=-Math.PI/2;grass.position.set(0,-.01,-80);road.add(grass);
  for(let i=0;i<70;i++){
    const dash=box(.09,.004,1.4,new THREE.MeshStandardMaterial({color:'#e5c53a',roughness:.7}),0,.003,-i*4);
    road.add(dash);
  }
  [-1,1].forEach(s=>{
    const edge=box(.1,.004,300,M.white,s*2.4,.003,-80);road.add(edge);
  });
  const trunkG=new THREE.CylinderGeometry(.09,.12,1.6,7);
  const leafG=new THREE.SphereGeometry(1.1,8,7);
  const trunkM=new THREE.MeshStandardMaterial({color:'#4a3a2c',roughness:1});
  const leafM=new THREE.MeshStandardMaterial({color:'#3e6140',roughness:1});
  const leafM2=new THREE.MeshStandardMaterial({color:'#53794c',roughness:1});
  for(let i=0;i<46;i++){
    [-1,1].forEach(s=>{
      const t=new THREE.Group();
      const tr=new THREE.Mesh(trunkG,trunkM);tr.position.y=.8;t.add(tr);
      const l1=new THREE.Mesh(leafG,leafM);l1.position.y=2.1;l1.scale.set(1,1.1,1);t.add(l1);
      const l2=new THREE.Mesh(leafG,leafM2);l2.position.set(.4,1.7,.2);l2.scale.setScalar(.7);t.add(l2);
      t.position.set(s*(4.6+Math.random()*4.5),0,-i*5-Math.random()*3);
      t.scale.setScalar(.8+Math.random()*.7);
      road.add(t);
    });
  }
  ride.road=road;scene.add(road);
}
function rideUpdate(dt){
  if(!ride.on)return;
  const gs=state.gs;
  const aero=(calc().attrs.aero-70)/30;
  const vmax=gs.vmax*(.9+aero*.2);
  ride.t+=dt;
  const accelInput = keys.up ? gs.acc*9.5*(1-ride.speed/vmax) : 0;
  ride.speed += (accelInput - (keys.down?16:0) - (keys.up?0:1.1))*dt;
  ride.speed=Math.max(0,Math.min(vmax,ride.speed));
  ride.dist+=ride.speed/3600*dt;
  ride.energy=Math.max(5,ride.energy-dt*.25);
  ride.hr=Math.round(96+ride.speed*1.15);
  const v=ride.speed;
  $('#rSpeed').textContent=Math.round(v);
  $('#rCad').textContent=Math.round(v*1.85);
  $('#rPower').textContent=Math.round(v*v*.115)+' W';
  $('#rTime').textContent=fmtTime(ride.t);
  $('#rDist').textContent=ride.dist.toFixed(1)+' km';
  $('#rHr').textContent=ride.hr+' bpm';
  $('#rEnergy').textContent=Math.round(ride.energy)+'%';
  $('#rEnergyBar').style.width=ride.energy+'%';
  $('#rState').textContent=keys.space?'摇 车':v>35?'领 骑':v>1?'巡 航':'准 备';
  $('#rGap').textContent=(4.6-Math.min(4,v*.05)).toFixed(1)+'s';
  gaugeSet(v);
  const t=ride.t*.02%1;
  const arrow=$('#mapArrow');
  arrow.setAttribute('transform',`translate(${150-t*90},${44+t*58}) rotate(${38+t*90})`);
  /* 场景运动 */
  if(ride.road){
    ride.road.position.z=(ride.road.position.z+v/3.6*dt)%4;
  }
  if(bike){
    pedalT+=v/3.6*dt*2.4;
    bike.children.forEach(g=>{
      if(g.name==='frontWheel'||g.name==='rearWheel')g.rotation.z=-pedalT*.6;
    });
    const drive=bike.getObjectByName('drivetrain');
    if(drive){const cr=drive.getObjectByName('chainring');if(cr)cr.rotation.y=pedalT;}
    ride.sway+=dt*(v>1?4:0);
    const swayAmp=keys.space?.07:.016;
    bike.rotation.z=Math.sin(ride.sway)*swayAmp;
    bike.rotation.y=Math.PI/2;
    bike.position.y=Math.abs(Math.sin(ride.sway*2))*.004;
  }
  if(ride.cam===0){orbit.tTheta=-.55;orbit.tPhi=1.24;orbit.tDist=2.9;orbit.tTarget.set(0,.55,-.35);}
  else{orbit.tTheta=Math.PI/2+.2;orbit.tPhi=1.36;orbit.tDist=2.0;orbit.tTarget.set(0,.6,0);}
}
function fmtTime(t){
  const m=Math.floor(t/60),s=t%60;
  return String(m).padStart(2,'0')+':'+s.toFixed(1).padStart(4,'0');
}
const keys={up:false,down:false,space:false};
addEventListener('keydown',e=>{
  if(e.code==='ArrowUp'){keys.up=true;e.preventDefault();}
  if(e.code==='ArrowDown'){keys.down=true;e.preventDefault();}
  if(e.code==='Space'){keys.space=true;e.preventDefault();}
  if(e.code==='KeyC'&&ride.on)ride.cam=1-ride.cam;
  if(e.code==='Escape'&&state.mode==='ride')setMode('workshop');
});
addEventListener('keyup',e=>{
  if(e.code==='ArrowUp')keys.up=false;
  if(e.code==='ArrowDown')keys.down=false;
  if(e.code==='Space')keys.space=false;
});

/* 速度表 */
(function buildGauge(){
  const cx=116,cy=92,NS='http://www.w3.org/2000/svg';
  window.gaugePt=(r,d)=>{const a=d*Math.PI/180;return[cx+r*Math.sin(a),cy-r*Math.cos(a)];};
  window.gaugeTheta=v=>-120+Math.min(120,v)/120*240;
  function arc(r,d1,d2){
    const p1=gaugePt(r,d1),p2=gaugePt(r,d2);
    return `M ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} A ${r} ${r} 0 ${(d2-d1)>180?1:0} 1 ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  window.gaugeArc=arc;
  const ticks=$('#spTicks');
  for(let v=0;v<=120;v+=5){
    const big=v%20===0,t=gaugeTheta(v);
    const a=gaugePt(big?66:70,t),b=gaugePt(big?76:74,t);
    const ln=document.createElementNS(NS,'line');
    ln.setAttribute('x1',a[0]);ln.setAttribute('y1',a[1]);ln.setAttribute('x2',b[0]);ln.setAttribute('y2',b[1]);
    ln.setAttribute('stroke',big?'#fff':'rgba(255,255,255,.38)');
    ln.setAttribute('stroke-width',big?2.4:1.4);
    ticks.appendChild(ln);
    if(big){
      const p=gaugePt(50,t),tx=document.createElementNS(NS,'text');
      tx.setAttribute('x',p[0]);tx.setAttribute('y',p[1]);
      tx.setAttribute('text-anchor','middle');tx.setAttribute('dominant-baseline','central');
      tx.setAttribute('fill','rgba(255,255,255,.72)');tx.setAttribute('font-size','10');tx.setAttribute('font-family','Arial');
      tx.textContent=v;ticks.appendChild(tx);
    }
  }
  $('#spBase').setAttribute('d',arc(80,-120,120));
})();
function gaugeSet(v){
  $('#spArc').setAttribute('d',gaugeArc(80,-120,gaugeTheta(v)));
  const np=gaugePt(62,gaugeTheta(v)),nd=$('#spNeedle');
  nd.setAttribute('x1',116);nd.setAttribute('y1',92);
  nd.setAttribute('x2',np[0]);nd.setAttribute('y2',np[1]);
}
gaugeSet(0);

/* ==================== 主循环 ==================== */
let lastT=performance.now();
function loop(){
  requestAnimationFrame(loop);
  const now=performance.now(),dt=Math.min(.08,(now-lastT)/1000);lastT=now;
  orbitUpdate();
  explodeUpdate();
  if(state.mode!=='ride')drivetrainUpdate(dt);
  rideUpdate(dt);
  renderer.render(scene,camera);
}
refresh();
focusWhole();
loop();
setTimeout(()=>$('#loading').style.display='none',350);
window.__app={state,refresh,calc,setMode,buildBike,scene,camera,orbit};
})();
