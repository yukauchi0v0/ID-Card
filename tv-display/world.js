/* ==========================================================================
   媒合所 · 開業小鎮（展區電視右半邊）
   - 小島分成六個區域，位置代表公司重視的事：
       科技山丘（高台）、創意森林、輕鬆湖畔、生活花田、效率市區、地底洞窟（島的側面）
   - 有人開公司 → 切到特寫：剖面方塊一層層蓋起來，左邊大字寫公司名稱
   - 開業 → 回到小島，房子落在對應區域的空地上，鏡頭拉遠
   - 對外 API：town.start({boss, name}) / town.step(i, data) / town.finish({designer})
     目前用假資料示範；之後換成 Supabase 即時推送即可
   ========================================================================== */
import * as THREE from "./vendor/three.module.min.js";
import { DESIGNERS, matchByTags } from "./config.js";
import { TAGS, DIRECTIONS, IDEAS, IDENTITIES, STAGES, EVENTS, DEMO } from "./route.js";

// ---- 設定（之後換成真的設計師與遊戲選項）--------------------------------------------

// 第一個選擇「公司最重視什麼」→ 決定外型與落腳的區域
const FOCUS = {
  tech:      { label: "技術",     shape: "computer", zone: "hill" },
  adventure: { label: "冒險挑戰", shape: "rocket",   zone: "hill" },
  create:    { label: "創意",     shape: "camera",   zone: "forest" },
  learn:     { label: "學習成長", shape: "books",    zone: "forest" },
  life:      { label: "生活品味", shape: "cup",      zone: "meadow" },
  chill:     { label: "輕鬆自在", shape: "dome",     zone: "lake" },
  play:      { label: "好玩",     shape: "arcade",   zone: "city" },
  business:  { label: "效率賺錢", shape: "shop",     zone: "city" },
  secret:    { label: "低調神秘", shape: "tower",    zone: "under" }
};
const ZONES = {
  hill:   { name: "科技山丘", color: 0x4f78c9 },
  forest: { name: "創意森林", color: 0x3fae7c },
  lake:   { name: "輕鬆湖畔", color: 0x3fb7d0 },
  meadow: { name: "生活花田", color: 0xe2607e },
  city:   { name: "效率市區", color: 0xf0a23b },
  under:  { name: "地底洞窟", color: 0x8d6be0 }
};
const SHAPE_LABEL = { computer: "巨型電腦", rocket: "火箭", camera: "相機", books: "書堆", cup: "咖啡杯", dome: "圓頂屋", arcade: "街機", shop: "店面", tower: "高塔", cottage: "小木屋", studio: "工作室", mushroom: "蘑菇屋" };
const ITEMS = { nap: "午睡吊床", bar: "霓虹酒吧", clock: "打卡大鐘", pet: "辦公室貓", plant: "植物花園", gym: "健身角落" };
const CULTURE = {
  free:  { label: "自由派", mood: "輕鬆", wall: 0xf5a7bd, wall2: 0xffd1b0, roof: 0xd9486f },
  order: { label: "紀律派", mood: "準時有紀律", wall: 0x9cc0f2, wall2: 0xc6dbf7, roof: 0x3d63b8 },
  hot:   { label: "熱血派", mood: "熱血衝刺", wall: 0xffd36e, wall2: 0xffe6a8, roof: 0xe8742a }
};
let night = 0;

// ---- 基本場景 -----------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const DAY_BG = new THREE.Color(0x9fd6f7), NIGHT_BG = new THREE.Color(0x101838);
scene.background = DAY_BG.clone();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);
const hemi = new THREE.HemisphereLight(0xfff4e0, 0x7da06a, 1.6);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
sun.position.set(40, 75, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 220 });
sun.shadow.bias = -0.0006;
scene.add(sun);

const mats = new Map();
function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra }));
  return mats.get(key);
}
function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), typeof c === "number" ? mat(c) : c, x, y, z);
const put = (parent, o) => (parent.add(o), o);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const glowWarm = new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffc861, emissiveIntensity: 0.05, roughness: 0.4 });
const glowPink = new THREE.MeshStandardMaterial({ color: 0xff7fb0, emissive: 0xff3d8b, emissiveIntensity: 0.4, roughness: 0.4 });
const glowViolet = new THREE.MeshStandardMaterial({ color: 0xc9b2ff, emissive: 0x8d6be0, emissiveIntensity: 1.2, roughness: 0.3 });
const ANIMS = []; // 小島上所有會動的東西

// ---- 招牌（文字貼圖）-------------------------------------------------------------
function makeSign(text, bg = 0xfff8ea, fg = "#1d2033") {
  const c = document.createElement("canvas"); c.width = 512; c.height = 160;
  const x = c.getContext("2d");
  x.fillStyle = "#" + new THREE.Color(bg).getHexString();
  x.beginPath(); x.roundRect(8, 8, 496, 144, 36); x.fill();
  x.lineWidth = 8; x.strokeStyle = "rgba(0,0,0,.12)"; x.stroke();
  x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle";
  const F = (s) => `900 ${s}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
  let size = 78; x.font = F(size);
  while (x.measureText(text).width > 460 && size > 30) { size -= 4; x.font = F(size); }
  x.fillText(text, 256, 84);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  s.scale.set(3.2, 1, 1);
  return s;
}

// ---- 地形：一座座像積木的浮空小島，高低落差大、用橋與階梯連起來 -------------------------
const world = new THREE.Group();
scene.add(world);
const PLOTS = [];
const addPlot = (zone, x, y, z, extra = {}) => PLOTS.push({ zone, x, y, z, used: false, ...extra });
const C = { grass: 0x8fd14f, grassSide: 0x6cbf3c, dirt: 0xdca56b, dirt2: 0xc98f55, rock: 0xb3906a, cave: 0x4a3428 };
const TOPS = [];       // 可以種花種樹的平面 {x0,x1,z0,z1,y,dense}
const NO_DECOR = [];   // 不要種東西的圓 {x,z,r}
const blockedAt = (x, z) => NO_DECOR.some((n) => Math.hypot(n.x - x, n.z - z) < n.r);

function drips(cx, cz, w, d, top, skip) {
  // 草皮邊緣往下垂的綠色塊，讓小島更像積木模型
  for (let side = 0; side < 4; side++) {
    const len = side < 2 ? w : d;
    for (let a = -len / 2 + 0.6; a < len / 2 - 0.6; a += rand(1.1, 2.2)) {
      if (Math.random() < 0.4 || (skip && skip(side, a))) continue;
      const hh = rand(0.5, 1.6), ww = rand(0.7, 1.7), y = top - 0.9 - hh / 2 + 0.25;
      if (side === 0) world.add(box(ww, hh, 0.3, C.grassSide, cx + a, y, cz + d / 2 + 0.1));
      else if (side === 1) world.add(box(ww, hh, 0.3, C.grassSide, cx + a, y, cz - d / 2 - 0.1));
      else if (side === 2) world.add(box(0.3, hh, ww, C.grassSide, cx + w / 2 + 0.1, y, cz + a));
      else world.add(box(0.3, hh, ww, C.grassSide, cx - w / 2 - 0.1, y, cz + a));
    }
  }
}
function underside(cx, cz, w, d, y) {
  // 島的底部一層層縮小，像浮在空中的土塊
  let ww = w, dd = d;
  for (let i = 0; i < 3; i++) {
    ww -= rand(3, 5); dd -= rand(3, 5); if (ww < 2 || dd < 2) break;
    const h = rand(1.4, 2.6);
    world.add(box(ww, h, dd, i % 2 ? C.rock : C.dirt2, cx + rand(-0.8, 0.8), y - h / 2, cz + rand(-0.8, 0.8)));
    y -= h;
  }
  return y;
}
function pebbles(cx, cz, w, d, yTop, yBot, n) {
  for (let i = 0; i < n; i++) {
    const side = Math.floor(Math.random() * 4), a = rand(-0.45, 0.45), y = rand(yBot + 0.4, yTop - 1.2);
    const x = side === 2 ? cx + w / 2 + 0.05 : side === 3 ? cx - w / 2 - 0.05 : cx + a * w;
    const z = side === 0 ? cz + d / 2 + 0.05 : side === 1 ? cz - d / 2 - 0.05 : cz + a * d;
    world.add(mesh(new THREE.DodecahedronGeometry(rand(0.25, 0.6), 0), mat(pick([0xf1e4cc, 0xd9c7a8, 0xc7b08b])), x, y, z));
  }
}
function chunk(cx, cz, w, d, top, depth, dense = 0.4) {
  world.add(box(w, 0.9, d, C.grass, cx, top - 0.45, cz));
  world.add(box(w - 0.15, depth, d - 0.15, C.dirt, cx, top - 0.9 - depth / 2, cz));
  drips(cx, cz, w, d, top);
  pebbles(cx, cz, w, d, top - 0.9, top - 0.9 - depth, Math.round((w + d) / 3));
  underside(cx, cz, w - 0.15, d - 0.15, top - 0.9 - depth);
  TOPS.push({ x0: cx - w / 2 + 0.6, x1: cx + w / 2 - 0.6, z0: cz - d / 2 + 0.6, z1: cz + d / 2 - 0.6, y: top, dense });
}
// 橋：木板沿著直線鋪；太陡就做成階梯
function bridge(a, b, width = 2.4) {
  const g = new THREE.Group(); g.position.copy(a);
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, horiz = Math.hypot(dx, dz), L = Math.hypot(horiz, dy);
  g.rotation.order = "YXZ"; g.rotation.y = Math.atan2(dx, dz);
  const steep = Math.abs(dy) / horiz > 0.6;
  if (steep) { // 階梯
    const n = Math.ceil(Math.abs(dy) / 0.5);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const h = Math.abs(dy) * (dy > 0 ? t : 1 - t) + 0.5; g.add(box(width, h, horiz / n + 0.02, 0xe9d8b4, 0, (dy > 0 ? 0 : dy) + h / 2 - 0.4, t * horiz)); }
  } else {
    const inner = new THREE.Group(); inner.rotation.x = -Math.atan2(dy, horiz); g.add(inner);
    const n = Math.ceil(L / 0.62);
    for (let i = 0; i < n; i++) inner.add(box(width, 0.16, 0.52, i % 3 ? 0xc98f55 : 0xb67c46, 0, 0, (i + 0.5) * L / n));
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 4; i++) inner.add(box(0.14, 0.9, 0.14, 0x8a5a3c, s * (width / 2), 0.45, i * L / 4));
      inner.add(box(0.06, 0.06, L, 0xf1e4cc, s * (width / 2), 0.85, L / 2));
    }
  }
  world.add(g);
}
// 瀑布（貼圖往下捲動，底部淡出）
const fallTex = (() => {
  const c = document.createElement("canvas"); c.width = 64; c.height = 256; const x = c.getContext("2d");
  x.fillStyle = "#8fe3f0"; x.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 50; i++) { x.fillStyle = `rgba(255,255,255,${rand(0.3, 0.8)})`; x.fillRect(rand(0, 64), rand(0, 256), rand(2, 7), rand(20, 70)); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
const fadeTex = (() => { const c = document.createElement("canvas"); c.width = 4; c.height = 64; const x = c.getContext("2d"); const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, "#fff"); g.addColorStop(0.7, "#fff"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(c); })();
ANIMS.push((t) => { fallTex.offset.y = t * 1.3; });
function waterfall(x, y, z, w, h, rotY) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: fallTex, alphaMap: fadeTex, transparent: true, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  m.position.set(x, y - h / 2, z); m.rotation.y = rotY; world.add(m);
  put(world, mesh(new THREE.CylinderGeometry(w * 0.45, w * 0.45, 0.2, 16), mat(0x8fe3f0, { roughness: 0.1 }), x, y + 0.05, z)).scale.z = 0.5;
}

// ---- 主島：媒合所總部、效率市區、環狀道路 ------------------------------------------------
const HM = 15, M_TOP = 0;
chunk(0, 0, HM * 2, HM * 2, M_TOP, 9, 0.25); TOPS[TOPS.length - 1].main = true;
const faceRot = { "+z": 0, "-z": Math.PI, "+x": Math.PI / 2, "-x": -Math.PI / 2 };

// ---- 有「峽谷山洞」的小島：洞口上方是空的，從上面和側面都看得到裡面的公司 ---------------
function notchedChunk(cx, cz, w, d, top, depth, notches, floorY, zone) {
  const hx = w / 2, hz = d / 2, ND = Math.max(...notches.map((n) => n.nd)), bot = top - 0.9 - depth;
  const fb = (face, a0, a1, y0, y1, d0, d1, color) => {
    const ww = a1 - a0, h = y1 - y0, dd = d1 - d0, ac = (a0 + a1) / 2, yc = (y0 + y1) / 2, dm = (d0 + d1) / 2;
    if (face === "+z") return box(ww, h, dd, color, cx + ac, yc, cz + hz - dm);
    if (face === "-z") return box(ww, h, dd, color, cx + ac, yc, cz - hz + dm);
    if (face === "+x") return box(dd, h, ww, color, cx + hx - dm, yc, cz + ac);
    return box(dd, h, ww, color, cx - hx + dm, yc, cz + ac);
  };
  const fp = (face, a, dep, y) => face === "+z" ? [cx + a, y, cz + hz - dep] : face === "-z" ? [cx + a, y, cz - hz + dep] : face === "+x" ? [cx + hx - dep, y, cz + a] : [cx - hx + dep, y, cz + a];
  for (const face of ["+z", "-z", "+x", "-x"]) {
    const lim = face.includes("z") ? hx : hz - ND;
    let a = -lim;
    for (const n of notches.filter((q) => q.face === face).sort((p, q) => p.c - q.c)) {
      const a0 = n.c - n.nw / 2, a1 = n.c + n.nw / 2;
      world.add(fb(face, a, a0, top - 0.9, top, 0, ND, C.grass)); world.add(fb(face, a, a0, bot, top - 0.9, 0, ND, C.dirt));
      world.add(fb(face, a0, a1, bot, floorY - 0.3, 0, ND, C.dirt2));
      world.add(fb(face, a0, a1, floorY - 0.3, floorY, 0, n.nd, 0x86c45e));
      if (n.nd < ND) { world.add(fb(face, a0, a1, floorY - 0.3, top - 0.9, n.nd, ND, 0xc48a55)); world.add(fb(face, a0, a1, top - 0.9, top, n.nd, ND, C.grass)); }
      // 洞裡的布置：燈籠、發光水晶、垂下的藤蔓
      for (const s of [-1, 1]) {
        const [lx, ly, lz] = fp(face, n.c + s * (n.nw / 2 - 0.5), n.nd - 0.4, top - 2.2); world.add(mesh(new THREE.SphereGeometry(0.28, 10, 8), glowWarm, lx, ly, lz));
        const [kx, ky, kz] = fp(face, n.c + s * (n.nw / 2 - 0.7), n.nd - 0.7, floorY + 0.5); const cr = mesh(new THREE.OctahedronGeometry(0.45, 0), glowViolet, kx, ky, kz); cr.scale.y = 1.8; world.add(cr);
      }
      for (let i = 0; i < 5; i++) { const [vx, vy, vz] = fp(face, n.c + rand(-n.nw / 2 + 0.3, n.nw / 2 - 0.3), n.nd - 0.15, top - 1.4); world.add(mesh(new THREE.CylinderGeometry(0.07, 0.03, rand(1, 2.4), 5), mat(0x5fb83a), vx, vy, vz)); }
      const [px, , pz] = fp(face, n.c, n.nd / 2, floorY);
      addPlot(zone, px, floorY, pz, { rotY: faceRot[face], scale: 0.95, cave: true });
      a = a1;
    }
    world.add(fb(face, a, lim, top - 0.9, top, 0, ND, C.grass)); world.add(fb(face, a, lim, bot, top - 0.9, 0, ND, C.dirt));
  }
  const iw = w - 2 * ND, id = d - 2 * ND;
  world.add(box(iw, 0.9, id, C.grass, cx, top - 0.45, cz)); world.add(box(iw, depth, id, C.dirt, cx, top - 0.9 - depth / 2, cz));
  const inNotch = (side, a) => notches.some((n) => n.face === ["+z", "-z", "+x", "-x"][side] && Math.abs(a - n.c) < n.nw / 2 + 0.8);
  drips(cx, cz, w, d, top, inNotch);
  underside(cx, cz, w - 0.2, d - 0.2, bot);
  TOPS.push({ x0: cx - iw / 2 + 0.6, x1: cx + iw / 2 - 0.6, z0: cz - id / 2 + 0.6, z1: cz + id / 2 - 0.6, y: top, dense: 0.6 });
}

// 環狀道路 + 往四座小島的支路
const RING = 9;
const roadMat = mat(0xf1e2c2), curbMat = mat(0xd8c49c);
for (const s of [-1, 1]) {
  world.add(box(2.8, 0.14, RING * 2 + 2.8, roadMat, s * RING, 0.07, 0));
  world.add(box(RING * 2 + 2.8, 0.14, 2.8, roadMat, 0, 0.071, s * RING));
}
world.add(box(HM - RING, 0.14, 2.6, roadMat, (HM + RING) / 2, 0.072, 0));     // 東：花田
world.add(box(2.6, 0.14, HM - RING, roadMat, 0, 0.072, (HM + RING) / 2));     // 南：湖畔
world.add(box(2.6, 0.14, HM - RING, roadMat, -2, 0.072, -(HM + RING) / 2));   // 北：森林
world.add(box(HM - RING, 0.14, 2.6, roadMat, -(HM + RING) / 2, 0.072, -4));  // 西：山丘
const onRoad = (x, z, pad = 1.8) => (Math.abs(Math.abs(x) - RING) < pad && Math.abs(z) < RING + pad) || (Math.abs(Math.abs(z) - RING) < pad && Math.abs(x) < RING + pad);
// 中央廣場：媒合所總部
{
  world.add(mesh(new THREE.CylinderGeometry(5.4, 5.4, 0.12, 40), mat(0xf6ead2), 0, 0.06, 0));
  world.add(mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.1, 32), mat(0x7fd6e8, { roughness: 0.15 }), -2.6, 0.14, 2.4));
  const hq = new THREE.Group();
  hq.add(box(4, 2.8, 3.6, 0xfff3dc, 0, 1.4, 0)); hq.add(box(3.2, 2.2, 3, 0xffd86b, 0, 3.9, 0)); hq.add(box(3.6, 0.35, 3.4, 0xe2607e, 0, 5.15, 0));
  hq.add(box(1, 1.6, 0.1, 0x6a4a35, 0, 0.8, 1.82));
  for (const x of [-1.3, 1.3]) hq.add(box(0.8, 0.8, 0.08, glowWarm, x, 1.6, 1.82));
  const s = makeSign("媒合所", 0xe2607e, "#fff"); s.position.set(0, 6.3, 0); s.scale.set(5.2, 1.6, 1); hq.add(s);
  hq.position.set(1.8, 0, -1.6); world.add(hq);
  NO_DECOR.push({ x: 0, z: 0, r: 6.2 });
}
for (const [x, z] of [[12, -8], [12, 8], [7, 12], [-7, 12], [-12, 7], [-12, -10]]) { world.add(box(5.2, 0.1, 5.2, 0xe9e5dc, x, 0.05, z)); addPlot("city", x, 0.1, z); }

// ---- 科技山丘：最高的兩層台地，有瀑布與訊號塔 ---------------------------------------------
{
  const cx = -27, cz = -12, w = 16, d = 20, top = 6;
  chunk(cx, cz, w, d, top, 6, 0.35);
  const t2x = cx - 3, t2z = cz - 5, t2 = top + 3.5;
  world.add(box(9, 0.9, 9, C.grass, t2x, t2 - 0.45, t2z)); world.add(box(8.85, t2 - top - 0.9, 8.85, C.dirt, t2x, top + (t2 - top - 0.9) / 2, t2z)); drips(t2x, t2z, 9, 9, t2);
  NO_DECOR.push({ x: t2x, z: t2z, r: 6.4 });
  addPlot("hill", cx + 4.5, top, cz + 5.5); addPlot("hill", cx - 4.2, top, cz + 6); addPlot("hill", cx + 4.5, top, cz - 4.5); addPlot("hill", t2x, t2, t2z);
  bridge(new THREE.Vector3(-HM, 0, -4), new THREE.Vector3(cx + w / 2, top, -4));
  waterfall(cx + w / 2 + 0.05, top - 0.3, cz - 7, 2.6, 13, Math.PI / 2);
  waterfall(t2x + 4.55, t2 - 0.3, t2z + 2.5, 1.6, 3.4, Math.PI / 2);
  const tw = new THREE.Group(); tw.position.set(cx - 5, top, cz - 0.5);
  tw.add(box(0.25, 5.4, 0.25, 0x9aa3b8, 0, 2.7, 0));
  const dish = mesh(new THREE.SphereGeometry(1.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), mat(0xf2f2f2), 0, 5.3, 0); dish.rotation.x = -0.9; tw.add(dish);
  const blink = mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff5a5a, emissive: 0xff2a2a, emissiveIntensity: 1 }), 0, 5.7, 0); tw.add(blink);
  ANIMS.push((t) => { blink.material.emissiveIntensity = Math.sin(t * 4) > 0 ? 1.6 : 0.1; dish.rotation.y = t * 0.4; });
  world.add(tw); NO_DECOR.push({ x: cx - 5, z: cz - 0.5, r: 1.4 });
  zoneSign("hill", cx, t2 + 7, cz);
}
// ---- 創意森林：中高度、樹最多 ------------------------------------------------------------
{
  const cx = -2, cz = -28, w = 22, d = 14, top = 2.5;
  chunk(cx, cz, w, d, top, 5, 1);
  for (const [ox, oz] of [[6.5, 3], [-6.5, 3], [0, 3.5], [6.5, -3.5]]) addPlot("forest", cx + ox, top, cz + oz);
  for (let i = 0; i < 3; i++) { const hl = mesh(new THREE.SphereGeometry(rand(1.8, 2.6), 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(C.grass), cx + rand(-9, -3), top, cz + rand(-4, -1)); hl.scale.y = 0.55; world.add(hl); }
  bridge(new THREE.Vector3(-2, 0, -HM), new THREE.Vector3(-2, top, cz + d / 2));
  zoneSign("forest", cx, top + 8, cz);
}
// ---- 生活花田：比主島低一階，彩色花帶與風車 -------------------------------------------------
{
  const cx = 27, cz = 0, w = 14, d = 22, top = -2.5;
  chunk(cx, cz, w, d, top, 5, 0.3);
  const cols = [0xff9ec0, 0xffd86b, 0xb7a4f2, 0xff8f6b, 0xffffff];
  for (let r = 0; r < 6; r++) world.add(box(1.1, 0.2, d - 1.6, cols[r % cols.length], cx - 5.4 + r * 2.15, top + 0.1, cz));
  for (const [ox, oz] of [[3.5, 6.5], [-3.5, 6.5], [3.5, -6.5], [-3.5, -6.5]]) { world.add(box(5, 0.24, 5, C.grass, cx + ox, top + 0.12, cz + oz)); addPlot("meadow", cx + ox, top + 0.24, cz + oz); }
  const mill = new THREE.Group(); mill.position.set(cx, top, cz);
  mill.add(mesh(new THREE.CylinderGeometry(0.8, 1.2, 5.5, 10), mat(0xfff3dc), 0, 2.75, 0)); mill.add(mesh(new THREE.ConeGeometry(1.15, 1.4, 10), mat(0xe2607e), 0, 6.2, 0));
  const blades = new THREE.Group(); blades.position.set(0, 4.9, 1.2);
  for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.add(box(0.55, 3.4, 0.08, 0xfff8ea, 0, 1.7, 0)); p.rotation.z = i * Math.PI / 2; blades.add(p); }
  mill.add(blades); world.add(mill); ANIMS.push((t) => { blades.rotation.z = t * 0.8; });
  NO_DECOR.push({ x: cx, z: cz, r: 2 });
  bridge(new THREE.Vector3(HM, 0, 0), new THREE.Vector3(cx - w / 2, top, 0));
  zoneSign("meadow", cx, top + 10, cz);
}
// ---- 輕鬆湖畔：剖開的湖，看得到水裡的魚 ---------------------------------------------------
{
  const cx = -3, cz = 27, w = 24, d = 14, top = -1, floor = -6.5, wallT = 1.4;
  world.add(box(w, 1.2, d, C.dirt, cx, floor - 0.6, cz));
  world.add(box(w, top - floor, wallT, C.dirt, cx, (top + floor) / 2, cz - d / 2 + wallT / 2));
  for (const s of [-1, 1]) world.add(box(wallT, top - floor, d, C.dirt, cx + s * (w / 2 - wallT / 2), (top + floor) / 2, cz));
  world.add(box(w, 0.9, wallT, C.grass, cx, top - 0.45 + 0.01, cz - d / 2 + wallT / 2));
  for (const s of [-1, 1]) world.add(box(wallT, 0.9, d, C.grass, cx + s * (w / 2 - wallT / 2), top - 0.45 + 0.01, cz));
  drips(cx, cz, w, d, top);
  underside(cx, cz, w, d, floor - 1.2);
  world.add(box(w - wallT * 2, 0.3, d - wallT, 0xf3e2b5, cx, floor + 0.15, cz + wallT / 2));
  const water = mesh(new THREE.BoxGeometry(w - wallT * 2 - 0.02, top - 0.6 - floor, d - wallT - 0.02), new THREE.MeshStandardMaterial({ color: 0x47c9e0, emissive: 0x0b6f80, emissiveIntensity: 0.2, transparent: true, opacity: 0.55, roughness: 0.05, depthWrite: false }), cx, (top - 0.6 + floor) / 2, cz + wallT / 2);
  water.castShadow = false; world.add(water);
  for (const [ox, oz] of [[-6.5, 1], [0.5, 2], [7, 0.5]]) {
    world.add(mesh(new THREE.CylinderGeometry(2.3, 2.6, top - floor, 20), mat(C.dirt), cx + ox, (top + floor) / 2, cz + oz));
    world.add(mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.6, 20), mat(C.grass), cx + ox, top - 0.3, cz + oz));
    addPlot("lake", cx + ox, top, cz + oz);
  }
  for (let i = 0; i < 8; i++) world.add(mesh(new THREE.DodecahedronGeometry(rand(0.3, 0.6), 0), mat(pick([0xffffff, 0xd8d2c6, 0xf7b8d0])), cx + rand(-10, 10), floor + 0.4, cz + rand(-4, 5)));
  const fish = [];
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Group(), c = pick([0xffb347, 0xff6f91, 0xffe066, 0x7fb2ff]);
    const bd = mesh(new THREE.SphereGeometry(0.35, 12, 8), mat(c)); bd.scale.set(1.5, 0.9, 0.7); f.add(bd);
    const tl = mesh(new THREE.ConeGeometry(0.25, 0.45, 4), mat(c), -0.6, 0, 0); tl.rotation.z = Math.PI / 2; f.add(tl);
    world.add(f); fish.push([f, rand(0, 6), rand(-4.5, -2), rand(0.2, 0.4) * (i % 2 ? 1 : -1)]);
  }
  ANIMS.push((t) => fish.forEach(([f, ph, y, sp]) => { const a = t * sp + ph; f.position.set(cx + Math.sin(a) * 9, y + Math.sin(t + ph) * 0.3, cz + 3.5 + Math.cos(a * 1.7) * 1.5); f.rotation.y = sp > 0 ? 0 : Math.PI; }));
  for (let i = 0; i < 7; i++) { const sw = mesh(new THREE.ConeGeometry(0.2, rand(1.4, 2.6), 5), mat(0x3fae6a), cx + rand(-10, 10), floor + 1.1, cz + rand(1, 5)); world.add(sw); const ph = rand(0, 6); ANIMS.push((t) => { sw.rotation.z = Math.sin(t * 1.5 + ph) * 0.25; }); }
  const ducks = [];
  for (let i = 0; i < 3; i++) { const dk = new THREE.Group(); dk.add(mesh(new THREE.SphereGeometry(0.34, 12, 8), mat(0xffffff), 0, 0.25, 0)); dk.add(mesh(new THREE.SphereGeometry(0.21, 10, 8), mat(0xffffff), 0, 0.58, 0.24)); put(dk, mesh(new THREE.ConeGeometry(0.07, 0.18, 6), mat(0xffb347), 0, 0.55, 0.46)).rotation.x = Math.PI / 2; world.add(dk); ducks.push(dk); }
  ANIMS.push((t) => ducks.forEach((dk, i) => { const a = t * 0.18 + i * 2.1; dk.position.set(cx + Math.sin(a) * 8, top - 0.62 + Math.sin(t * 2 + i) * 0.04, cz + 4.5); dk.rotation.y = Math.cos(a) > 0 ? Math.PI / 2 : -Math.PI / 2; }));
  bridge(new THREE.Vector3(0, 0, HM), new THREE.Vector3(0.5, top, cz + 2 - 2.45));
  waterfall(cx + w / 2 - 3, top - 0.6, cz + d / 2 + 0.05, 2.4, 9, 0);
  zoneSign("lake", cx, top + 8, cz);
}
// ---- 漂浮的小島塊與碎石 -----------------------------------------------------------------
const floaters = [];
for (const [x, y, z, s] of [[22, 6, 22, 4.5], [-25, 13, 12, 3.6], [24, 9, -23, 4], [-20, 3, 22, 3], [33, 1, 14, 2.6]]) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(box(s, 0.7, s, C.grass, 0, -0.35, 0)); g.add(box(s - 0.2, s * 0.5, s - 0.2, C.dirt, 0, -0.7 - s * 0.25, 0)); g.add(box(s * 0.55, s * 0.4, s * 0.55, C.rock, 0, -0.7 - s * 0.5 - s * 0.2, 0));
  g.add(Math.random() < 0.5 ? tree(0, 0, s / 3.2, Math.random() < 0.4) : mushroom(0, 0, s / 1.8));
  world.add(g); floaters.push([g, y, rand(0, 6)]);
}
for (let i = 0; i < 26; i++) { const s = rand(0.4, 1.1); const c = box(s, s, s, pick([C.dirt, C.dirt2, C.rock, C.grass]), rand(-36, 36), rand(-20, -10), rand(-36, 36)); c.rotation.set(rand(0, 1), rand(0, 3), 0); world.add(c); floaters.push([c, c.position.y, rand(0, 6)]); }
ANIMS.push((t) => floaters.forEach(([g, y, ph]) => { g.position.y = y + Math.sin(t * 0.6 + ph) * 0.35; }));
// 天空的雲
const skyClouds = [];
for (let i = 0; i < 0; i++) {
  const c = new THREE.Group();
  for (let k = 0; k < 5; k++) { const m = mesh(new THREE.SphereGeometry(rand(1.0, 1.8), 14, 10), mat(0xffffff, { roughness: 1 }), k * 1.3 - 2.6, rand(-0.3, 0.4), rand(-0.6, 0.6)); m.castShadow = false; c.add(m); }
  { const a = rand(0, 6.28), r = rand(44, 58); c.position.set(Math.cos(a) * r, rand(18, 30), Math.sin(a) * r); } scene.add(c); skyClouds.push([c, rand(0.4, 1)]);
}
ANIMS.push((t, dt) => skyClouds.forEach(([c, s]) => { c.position.x += s * (dt || 0.016); if (c.position.x > 60) c.position.x = -60; }));

// ---- 自然素材 ---------------------------------------------------------------------
function tree(x, z, s = 1, blossom = false, y = 0) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.2 * s, 0.28 * s, 1.3 * s, 7), mat(0x8a5a3c), 0, 0.65 * s, 0));
  const cols = blossom ? [0xffa8c5, 0xffc4d6, 0xf58cb0] : [0x7fd05a, 0x5fbf45, 0x9be06b];
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.IcosahedronGeometry(rand(0.7, 1.05) * s, 1), mat(pick(cols), { flatShading: true }), rand(-0.4, 0.4) * s, (1.6 + i * 0.4) * s, rand(-0.4, 0.4) * s));
  g.position.set(x, y, z); g.rotation.y = rand(0, 6);
  return g;
}
function pine(x, z, s = 1, y = 0) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.16 * s, 0.22 * s, 0.9 * s, 6), mat(0x7a5036), 0, 0.45 * s, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.ConeGeometry((1.15 - i * 0.28) * s, 1.3 * s, 7), mat(0x3f9f58, { flatShading: true }), 0, (1.1 + i * 0.7) * s, 0));
  g.position.set(x, y, z);
  return g;
}
function mushroom(x, z, s = 1, y = 0) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.14 * s, 0.18 * s, 0.5 * s, 8), mat(0xfff3e0), 0, 0.25 * s, 0));
  g.add(mesh(new THREE.SphereGeometry(0.38 * s, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xe8413a), 0, 0.46 * s, 0));
  for (let i = 0; i < 4; i++) { const a = rand(0, 6.28); g.add(mesh(new THREE.SphereGeometry(0.06 * s, 6, 6), mat(0xffffff), Math.cos(a) * 0.24 * s, 0.72 * s, Math.sin(a) * 0.24 * s)); }
  g.position.set(x, y, z);
  return g;
}
function rock(x, z, s = 1, y = 0) {
  const r = mesh(new THREE.DodecahedronGeometry(0.55 * s, 0), mat(pick([0xe9e0cf, 0xd6ccb8]), { flatShading: true }), x, y + 0.2 * s, z);
  r.scale.y = 0.6; r.rotation.set(rand(0, 1), rand(0, 6), 0);
  return r;
}
const haloTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,214,120,1)"); gr.addColorStop(1, "rgba(255,214,120,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const haloMat = new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
function lamp(x, z, y = 0) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.4, 8), mat(0x3b3f55), 0, 1.2, 0));
  g.add(mesh(new THREE.SphereGeometry(0.3, 12, 10), glowWarm, 0, 2.55, 0));
  const halo = new THREE.Sprite(haloMat); halo.position.set(0, 2.55, 0); halo.scale.setScalar(3); g.add(halo);
  g.position.set(x, y, z);
  return g;
}
function zoneSign() { /* 區域名稱不寫在地圖上（位置本身就代表意義） */ }
zoneSign("city", 12, 7, 0);
// ---- 峽谷山洞島（地底公司）：在主島右前方，比主島低 --------------------------------------
notchedChunk(29, 29, 18, 18, -3, 9, [{ face: "+x", c: 0, nw: 5.6, nd: 5 }, { face: "+z", c: -4.5, nw: 5.6, nd: 5 }, { face: "+z", c: 4.5, nw: 5.6, nd: 5 }, { face: "-z", c: 1, nw: 5.6, nd: 5 }], -9, "under");
bridge(new THREE.Vector3(13.6, 0, 13.6), new THREE.Vector3(21.5, -3, 21.5));
zoneSign("under", 29, 6, 29);
for (const t of [-6, 6]) for (const s of [-1, 1]) { world.add(lamp(s * (RING + 1.9), t)); world.add(lamp(t, s * (RING - 1.9))); }

// 樹木與花草：依每塊平台的密度種，避開空地、道路、廣場
for (const P of PLOTS) if (P.zone !== "under") NO_DECOR.push({ x: P.x, z: P.z, r: 3.1 });
function freeSpot(T) {
  for (let k = 0; k < 30; k++) { const x = rand(T.x0, T.x1), z = rand(T.z0, T.z1); if (blockedAt(x, z) || (T.main && onRoad(x, z, 2.1))) continue; return [x, z]; }
  return null;
}
function decorate(T) {
  const area = (T.x1 - T.x0) * (T.z1 - T.z0), n = Math.round(area / 14 * T.dense);
  for (let i = 0; i < n; i++) {
    const p = freeSpot(T); if (!p) continue; const [x, z] = p, r = Math.random();
    world.add(r < 0.5 ? tree(x, z, rand(0.9, 1.4), r < 0.14, T.y) : r < 0.75 ? pine(x, z, rand(0.9, 1.3), T.y) : r < 0.9 ? mushroom(x, z, rand(1, 1.8), T.y) : rock(x, z, rand(0.8, 1.4), T.y));
  }
}
TOPS.forEach(decorate);

// ---- 公司越開越多：區域滿了就長出新的浮島 ----------------------------------------------
const EXP_SLOTS = [];
for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; EXP_SLOTS.push({ x: Math.cos(a) * rand(50, 56), z: Math.sin(a) * rand(50, 56), used: false }); }
const ZONE_HOME = { hill: [-27, -12], forest: [-2, -28], meadow: [27, 0], lake: [-3, 27], city: [0, 0], under: [29, 29] };
const ZONE_TOP = { hill: 7, forest: 3, meadow: -2, lake: 0, city: 1, under: -3 };
let extent = 47;
const rising = [];
function expandZone(zone) {
  const [hx, hz] = ZONE_HOME[zone];
  const s = EXP_SLOTS.filter((q) => !q.used).sort((a, b) => Math.hypot(a.x - hx, a.z - hz) - Math.hypot(b.x - hx, b.z - hz))[0];
  if (!s) return false;
  s.used = true;
  const top = ZONE_TOP[zone] + rand(-1.5, 2), first = world.children.length;
  if (zone === "under") notchedChunk(s.x, s.z, 14, 14, top, 7, [{ face: "+x", c: 0, nw: 5.4, nd: 4.6 }, { face: "+z", c: 0, nw: 5.4, nd: 4.6 }, { face: "-x", c: 0, nw: 5.4, nd: 4.6 }], top - 5.8, "under");
  else {
    chunk(s.x, s.z, 13, 13, top, 5, zone === "forest" ? 1 : 0.35);
    for (const [ox, oz] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) { addPlot(zone, s.x + ox, top, s.z + oz); NO_DECOR.push({ x: s.x + ox, z: s.z + oz, r: 2.8 }); }
    if (zone === "lake") world.add(mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.1, 24), mat(0x7fd6e8, { roughness: 0.15 }), s.x, top + 0.06, s.z));
  }
  decorate(TOPS[TOPS.length - 1]);
  zoneSign(zone, s.x, top + 6, s.z);
  // 一路漂浮的踏腳石，指向主島
  const dir = new THREE.Vector2(-s.x, -s.z).normalize();
  for (let i = 1; i <= 4; i++) { const st = box(1.4, 0.5, 1.4, i % 2 ? C.grass : C.dirt, s.x + dir.x * (7.5 + i * 2.2), top - 0.3 - i * 0.3, s.z + dir.y * (7.5 + i * 2.2)); world.add(st); floaters.push([st, st.position.y, rand(0, 6)]); }
  const added = world.children.slice(first);
  added.forEach((o) => { o.userData.riseY = o.position.y; o.position.y -= 40; });
  rising.push({ objs: added, t: 0 });
  extent = Math.max(extent, Math.hypot(s.x, s.z) + 10);
  return true;
}
const FLOWER_N = 700, TUFT_N = 800;
const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 6, 5), new THREE.MeshStandardMaterial({ roughness: 0.7 }), FLOWER_N);
const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.14, 0.45, 4), mat(0x5fb83a), TUFT_N);
const dummy = new THREE.Object3D(), fCol = new THREE.Color(), flowerPos = [], tuftPos = [];
function scatter(inst, n, store, dy, colorFn) {
  for (let k = 0; k < n; k++) {
    const T = pick(TOPS), p = freeSpot(T); if (!p) { inst.setMatrixAt(k, new THREE.Matrix4().makeScale(0, 0, 0)); store.push({ x: 1e9, z: 1e9 }); continue; }
    dummy.position.set(p[0], T.y + dy, p[1]); dummy.rotation.y = rand(0, 6); dummy.scale.setScalar(rand(0.7, 1.3)); dummy.updateMatrix();
    inst.setMatrixAt(k, dummy.matrix); store.push({ x: p[0], z: p[1] });
    if (colorFn) inst.setColorAt(k, fCol.setHex(colorFn()));
  }
}
scatter(flowers, FLOWER_N, flowerPos, 0.13, () => pick([0xffffff, 0xffd86b, 0xff9ec0, 0xb7a4f2, 0xff8f6b]));
scatter(tufts, TUFT_N, tuftPos, 0.2);
world.add(flowers, tufts);
function clearGround(x, z, r) {
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  flowerPos.forEach((p, i) => { if (Math.hypot(p.x - x, p.z - z) < r) flowers.setMatrixAt(i, zero); });
  tuftPos.forEach((p, i) => { if (Math.hypot(p.x - x, p.z - z) < r) tufts.setMatrixAt(i, zero); });
  flowers.instanceMatrix.needsUpdate = tufts.instanceMatrix.needsUpdate = true;
}
const FF = 140, ffGeo = new THREE.BufferGeometry(), ffArr = new Float32Array(FF * 3), ffSeed = [];
for (let i = 0; i < FF; i++) { const T = pick(TOPS); ffSeed.push([rand(T.x0, T.x1), T.y + rand(0.6, 3.6), rand(T.z0, T.z1), rand(0, 6.28)]); }
ffGeo.setAttribute("position", new THREE.BufferAttribute(ffArr, 3));
const fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({ color: 0xfff1a0, size: 0.4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(fireflies);

// ---- 公司外型 -----------------------------------------------------------------------
// 每間公司：本體（外型）→ 上色＋屋頂（氛圍）→ 配備 → 招牌
function codeTexture(kind) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256; const x = c.getContext("2d");
  x.fillStyle = kind === "arcade" ? "#14123a" : "#0f1d3a"; x.fillRect(0, 0, 256, 256);
  if (kind === "arcade") { for (let i = 0; i < 18; i++) { x.fillStyle = pick(["#ff6f91", "#ffe066", "#7fe0ff", "#9cff8a"]); const px = (i % 6) * 40 + 14, py = Math.floor(i / 6) * 40 + 30; x.fillRect(px, py, 22, 14); x.fillRect(px + 4, py + 14, 4, 6); x.fillRect(px + 14, py + 14, 4, 6); } x.fillStyle = "#fff"; x.fillRect(118, 220, 20, 10); }
  else for (let i = 0; i < 26; i++) { x.fillStyle = pick(["#7fe0ff", "#9cff8a", "#ffe066", "#ff9ec0", "#ffffff"]); x.fillRect(16 + (i % 3) * 14, i * 10 + 4, rand(40, 180), 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function windowsOn(g, w, d, floors) { for (let f = 0; f < floors; f++) for (const x of [-w * 0.28, w * 0.28]) g.add(box(w * 0.22, 0.5, 0.06, glowWarm, x, 0.9 + f * 1.1, d / 2 + 0.02)); }
function body(type, floors = 2) {
  const g = new THREE.Group(); const paint = []; const anims = [];
  const P = (geo, x, y, z) => { const m = mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.8 }), x, y, z); paint.push(m); return m; };
  let w = 3, d = 2.8, top = 3, doorZ = 1.4, doorX = 0;
  if (type === "cottage") { const h = 1.2 + floors; g.add(P(new THREE.BoxGeometry(w, h, d), 0, h / 2, 0)); windowsOn(g, w, d, floors); top = h; }
  else if (type === "dome") { w = d = 3.6; g.add(P(new THREE.CylinderGeometry(1.8, 1.9, 1, 28), 0, 0.5, 0)); g.add(P(new THREE.SphereGeometry(1.8, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1, 0)); g.add(box(0.6, 0.45, 0.06, glowWarm, 0.9, 1.4, 1.52)); top = 2.8; doorZ = 1.85; }
  else if (type === "tower") { w = d = 2.6; const h = 2.4 + floors; g.add(P(new THREE.CylinderGeometry(1.25, 1.35, h, 20), 0, h / 2, 0)); for (let f = 0; f <= floors; f++) g.add(box(0.5, 0.55, 0.06, glowWarm, 0, 1.4 + f, 1.33)); top = h; doorZ = 1.32; }
  else if (type === "shop") { w = 3.6; d = 2.6; const h = 2.2 + (floors - 1) * 0.9; g.add(P(new THREE.BoxGeometry(w, h, d), 0, h / 2, 0)); g.add(box(2.2, 1.0, 0.06, glowWarm, -0.4, 1.0, d / 2 + 0.02)); top = h; doorZ = d / 2; doorX = 1.1; }
  else if (type === "studio") { w = 3.2; const h = 1.6; g.add(P(new THREE.BoxGeometry(w, h, d), 0, h / 2, 0)); for (let f = 1; f <= floors; f++) g.add(P(new THREE.BoxGeometry(2.4, 1.2, 2.2), f % 2 ? 0.4 : -0.4, h + (f - 1) * 1.2 + 0.6, f % 2 ? -0.2 : 0.2)); g.add(box(2.4, 0.9, 0.06, glowWarm, 0.2, 0.95, d / 2 + 0.02)); top = h + floors * 1.2; }
  else if (type === "mushroom") { w = d = 2.4; const h = 2 + floors * 0.5; g.add(mesh(new THREE.CylinderGeometry(1.0, 1.2, h, 20), mat(0xfff3e0), 0, h / 2, 0)); top = h; doorZ = 1.12; }
  else if (type === "computer") {
    w = 4; d = 2.6;
    g.add(box(3.6, 0.25, 1.1, 0xeceef3, 0, 0.13, 1.2));
    for (let i = 0; i < 10; i++) g.add(box(0.26, 0.08, 0.26, 0xd5d9e2, -1.45 + (i % 5) * 0.72, 0.29, 0.95 + Math.floor(i / 5) * 0.45));
    g.add(P(new THREE.BoxGeometry(1.2, 1.5, 0.9), 0, 0.75, -0.45));
    g.add(P(new THREE.BoxGeometry(4, 2.7, 0.45), 0, 2.85, -0.45));
    const tex = codeTexture("computer"); const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.25), new THREE.MeshBasicMaterial({ map: tex }));
    scr.position.set(0, 2.85, -0.21); g.add(scr); anims.push((t) => { tex.offset.y = (t * 0.15) % 1; });
    top = 4.2; doorZ = 0.02;
  } else if (type === "cup") {
    w = d = 3.4;
    g.add(mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.16, 28), mat(0xffffff), 0, 0.08, 0));
    g.add(P(new THREE.CylinderGeometry(1.45, 1.2, 2.6, 28), 0, 1.45, 0));
    g.add(mesh(new THREE.CylinderGeometry(1.36, 1.36, 0.06, 28), mat(0x7a4a2e), 0, 2.72, 0));
    const hd = mesh(new THREE.TorusGeometry(0.6, 0.18, 10, 20, Math.PI * 1.2), mat(0xffffff), 1.5, 1.5, 0); hd.rotation.z = -Math.PI * 0.6; g.add(hd);
    g.add(box(0.5, 0.5, 0.06, glowWarm, -0.6, 1.9, 1.33));
    const steam = []; for (let i = 0; i < 4; i++) { const s = mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }), rand(-0.4, 0.4), 3, rand(-0.4, 0.4)); s.castShadow = false; g.add(s); steam.push(s); }
    anims.push((t) => steam.forEach((s, i) => { const k = (t * 0.5 + i / 4) % 1; s.position.y = 2.9 + k * 2; s.material.opacity = 0.7 * (1 - k); s.scale.setScalar(0.6 + k); }));
    top = 2.75; doorZ = 1.36;
  } else if (type === "books") {
    w = 3.6; d = 2.8; let y = 0; const fixed = [0x4f78c9, 0x3fae7c, 0xe2607e, 0xffd36e];
    for (let i = 0; i < 3 + Math.min(2, floors); i++) {
      const bh = rand(0.75, 0.95), bw = rand(3.1, 3.6), bd = rand(2.3, 2.8), rot = rand(-0.15, 0.15);
      const bk = i % 2 ? box(bw, bh, bd, fixed[i % 4], 0, y + bh / 2, 0) : P(new THREE.BoxGeometry(bw, bh, bd), 0, y + bh / 2, 0); bk.rotation.y = rot; g.add(bk);
      const pg = box(bw - 0.2, bh - 0.2, 0.04, 0xfffaf0, 0, y + bh / 2, 0); pg.rotation.y = rot; pg.translateZ(-bd / 2 - 0.01); g.add(pg);
      y += bh;
    }
    g.add(box(0.3, 1.2, 0.04, 0xd9486f, 0.8, y - 0.5, 1.42)); top = y; doorZ = 1.42;
  } else if (type === "rocket") {
    w = d = 3;
    g.add(mesh(new THREE.CylinderGeometry(1.8, 2, 0.3, 24), mat(0x9aa3b8), 0, 0.15, 0));
    g.add(P(new THREE.CylinderGeometry(1, 1, 3.4, 24), 0, 2.0, 0));
    g.add(mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 20), mat(0xdfe3ea), 0, 2.6, 1.0));
    g.add(mesh(new THREE.CircleGeometry(0.4, 20), glowWarm, 0, 2.6, 1.02));
    const fl = mesh(new THREE.ConeGeometry(0.45, 0.9, 12), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff7a1a, emissiveIntensity: 1.2 }), 1.5, 0.45, 0); fl.rotation.x = Math.PI; fl.castShadow = false; g.add(fl);
    anims.push(() => { fl.scale.set(1, 0.6 + Math.random() * 0.5, 1); });
    top = 3.7; doorZ = 1.0;
  } else if (type === "arcade") {
    w = 2.6; d = 2.2;
    g.add(P(new THREE.BoxGeometry(2.4, 3.4, 2), 0, 1.7, -0.2));
    const tex = codeTexture("arcade"); const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.4), new THREE.MeshBasicMaterial({ map: tex })); scr.position.set(0, 2.45, 0.81); g.add(scr);
    const panel = box(2.4, 0.35, 0.9, 0x3b3f55, 0, 1.5, 1.1); panel.rotation.x = 0.35; g.add(panel);
    g.add(mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(0xe2607e), -0.5, 1.82, 1.05));
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10), mat(pick([0xffd86b, 0x7fe0ff, 0x9cff8a])), 0.2 + i * 0.3, 1.74, 1.1));
    anims.push((t) => { tex.offset.x = Math.round(Math.sin(t * 2) * 4) / 64; });
    top = 3.4; doorZ = 0.81;
  } else if (type === "camera") {
    w = 3.6; d = 2.4;
    g.add(P(new THREE.BoxGeometry(3.6, 2.4, 2.2), 0, 1.2, 0));
    put(g, mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.9, 28), mat(0x2b2d3a), 0.35, 1.25, 1.5)).rotation.x = Math.PI / 2;
    const lens = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 28), new THREE.MeshStandardMaterial({ color: 0x5d7bd8, roughness: 0.05, metalness: 0.4 }), 0.35, 1.25, 1.96); lens.rotation.x = Math.PI / 2; g.add(lens);
    const flash = box(0.6, 0.35, 0.08, glowWarm, -1.2, 2.0, 1.11); g.add(flash);
    anims.push((t) => { flash.material = (t % 5) < 0.12 ? glowPink : glowWarm; });
    top = 2.4; doorZ = 1.1; doorX = -1.1;
  }
  g.add(box(0.8, 1.25, 0.12, 0x6a4a35, doorX, 0.62, doorZ));
  return { group: g, paint, top, w, d, doorZ, doorX, type, anims };
}
function roofFor(b, cu) {
  const g = new THREE.Group(); const R = cu.roof;
  if (b.type === "cottage") {
    const s = new THREE.Shape(); s.moveTo(-b.w / 2 - 0.3, 0); s.lineTo(b.w / 2 + 0.3, 0); s.lineTo(0, 1.5); s.closePath();
    g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: b.d + 0.4, bevelEnabled: false }), mat(R), 0, b.top, -(b.d + 0.4) / 2));
    g.add(box(0.4, 1.0, 0.4, 0xb9a08a, 0.8, b.top + 1.1, -0.4));
  } else if (b.type === "dome") {
    put(g, mesh(new THREE.TorusGeometry(1.85, 0.12, 8, 32), mat(R), 0, 1.02, 0)).rotation.x = Math.PI / 2;
    const leaf = mesh(new THREE.SphereGeometry(0.55, 12, 8), mat(0x5fb15c), 0.3, b.top + 0.15, 0); leaf.scale.set(1.4, 0.35, 0.8); g.add(leaf);
  } else if (b.type === "tower") { g.add(mesh(new THREE.ConeGeometry(1.7, 1.9, 20), mat(R), 0, b.top + 0.95, 0)); g.add(mesh(new THREE.SphereGeometry(0.18, 10, 8), mat(0xffd86b), 0, b.top + 2, 0)); }
  else if (b.type === "shop") { for (let i = 0; i < 6; i++) { const a = box(b.w / 6, 0.08, 1.1, i % 2 ? 0xffffff : R, -b.w / 2 + b.w / 12 + i * b.w / 6, 2.0, b.d / 2 + 0.45); a.rotation.x = 0.35; g.add(a); } g.add(box(b.w + 0.2, 0.25, b.d + 0.2, R, 0, b.top + 0.12, 0)); }
  else if (b.type === "studio") { g.add(box(2.6, 0.18, 2.4, R, 0, b.top + 0.09, 0)); g.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16), mat(0xffffff), 0.6, b.top + 0.3, 0.3)); }
  else if (b.type === "mushroom") { const cap = mesh(new THREE.SphereGeometry(2, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat(R), 0, b.top - 0.1, 0); cap.scale.y = 0.75; g.add(cap); }
  else if (b.type === "computer") { g.add(box(4.1, 0.3, 0.5, R, 0, 1.55, -0.45)); g.add(box(0.5, 0.5, 0.06, 0xffd86b, 1.6, 3.9, -0.2)); g.add(mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0x2b2d3a), 0, 4.32, -0.4)); }
  else if (b.type === "cup") { put(g, mesh(new THREE.TorusGeometry(1.42, 0.1, 8, 32), mat(R), 0, 2.2, 0)).rotation.x = Math.PI / 2; put(g, mesh(new THREE.TorusGeometry(1.3, 0.1, 8, 32), mat(R), 0, 0.7, 0)).rotation.x = Math.PI / 2; }
  else if (b.type === "books") { put(g, mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 8), mat(R), -0.6, b.top + 0.15, 0)).rotation.z = Math.PI / 2 - 0.3; }
  else if (b.type === "rocket") { g.add(mesh(new THREE.ConeGeometry(1, 1.5, 24), mat(R), 0, b.top + 0.75, 0)); for (let i = 0; i < 3; i++) { const f = box(0.12, 1.1, 0.9, R, 0, 0.85, 1.25); const p = new THREE.Group(); p.add(f); p.rotation.y = i * Math.PI * 2 / 3 + Math.PI; g.add(p); } }
  else if (b.type === "arcade") { g.add(box(2.5, 0.6, 0.5, R, 0, b.top - 0.2, 0.65)); g.add(box(1.8, 0.3, 0.06, glowPink, 0, b.top - 0.2, 0.92)); }
  else if (b.type === "camera") { g.add(box(1.4, 0.7, 1.2, R, -0.6, b.top + 0.35, 0)); g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 12), mat(R), 1.1, b.top + 0.1, 0.3)); }
  return g;
}
function cat() {
  const g = new THREE.Group(), c = 0x3d3a40;
  const b = mesh(new THREE.SphereGeometry(0.28, 12, 10), mat(c), 0, 0.25, 0); b.scale.set(1, 0.85, 1.3); g.add(b);
  g.add(mesh(new THREE.SphereGeometry(0.2, 12, 10), mat(c), 0, 0.52, 0.28));
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.07, 0.16, 4), mat(c), s * 0.1, 0.72, 0.28));
  const tp = new THREE.Group(); tp.position.set(0, 0.3, -0.3);
  const t = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), mat(c), 0, 0.2, -0.08); t.rotation.x = -0.6; tp.add(t); g.add(tp);
  g.userData.tail = tp;
  return g;
}
function accessory(item, b) {
  const g = new THREE.Group(); const side = b.w / 2 + 1.1; const anims = [];
  if (item === "nap") {
    for (const z of [-0.9, 0.9]) g.add(box(0.14, 1.4, 0.14, 0x8a5a3c, side, 0.7, z));
    const pivot = new THREE.Group(); pivot.position.set(side, 1.25, 0);
    pivot.add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, -0.9), new THREE.Vector3(0, -0.8, 0), new THREE.Vector3(0, 0, 0.9)), 16, 0.22, 8), mat(0xffd86b)));
    g.add(pivot); anims.push((t) => { pivot.rotation.z = Math.sin(t * 1.6) * 0.35; });
  } else if (item === "bar") {
    g.add(box(1.4, 0.45, 0.12, glowPink, b.doorX * 0.3, Math.min(b.top - 0.3, 2.1), b.doorZ + 0.12));
    for (const x of [-0.8, 0.8]) g.add(mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.6, 10), mat(0x3b3f55), x * 1.3 + side * 0.6, 0.3, b.doorZ + 0.8));
    anims.push((t) => { glowPink.emissiveIntensity = (0.5 + night * 1.5) * (Math.sin(t * 23) > 0.92 ? 0.3 : 1); });
  } else if (item === "clock") {
    const y = b.top + 0.7, z = Math.max(0.3, b.doorZ * 0.6);
    g.add(box(0.12, 0.7, 0.12, 0x8a5a3c, 0, b.top + 0.1, z - 0.1));
    const f = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 24), mat(0xffffff), 0, y, z); f.rotation.x = Math.PI / 2; g.add(f);
    const mp = new THREE.Group(), hp = new THREE.Group(); mp.position.set(0, y, z + 0.07); hp.position.copy(mp.position);
    mp.add(box(0.06, 0.38, 0.04, 0x1d2033, 0, 0.17, 0)); hp.add(box(0.07, 0.26, 0.04, 0x1d2033, 0, 0.11, 0)); g.add(mp, hp);
    anims.push((t) => { mp.rotation.z = -t * 2.2; hp.rotation.z = -t * 0.18; });
  } else if (item === "pet") {
    const k = cat(); k.position.set(-side + 0.4, 0, b.doorZ + 0.6); k.rotation.y = 0.6; g.add(k);
    g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 14), mat(0xe2607e), -side + 0.4, 0.06, b.doorZ + 0.6));
    anims.push((t) => { k.userData.tail.rotation.z = Math.sin(t * 5) * 0.6; });
  } else if (item === "plant") {
    const leaves = [];
    for (const x of [-1, 1]) for (const z of [0.6, 1.4]) {
      g.add(box(0.5, 0.35, 0.5, 0xc0805a, x * (b.w / 2 + 0.3), 0.18, b.doorZ - 1 + z));
      const l = mesh(new THREE.IcosahedronGeometry(0.36, 1), mat(0x6fbf63, { flatShading: true }), x * (b.w / 2 + 0.3), 0.6, b.doorZ - 1 + z); g.add(l); leaves.push(l);
    }
    anims.push((t) => leaves.forEach((l, i) => { l.rotation.z = Math.sin(t * 2 + i) * 0.18; }));
  } else if (item === "gym") {
    g.add(box(0.9, 0.12, 1.8, 0x3b3f55, side, 0.12, 0)); g.add(box(0.1, 0.9, 0.1, 0x3b3f55, side, 0.55, -0.85));
    const db = new THREE.Group(); db.position.set(side - 0.2, 0.25, 1.4);
    const bar = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8), mat(0x777777)); bar.rotation.z = Math.PI / 2; db.add(bar);
    for (const s of [-0.6, 0.6]) { const w = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 14), mat(0xe2607e), s, 0, 0); w.rotation.z = Math.PI / 2; db.add(w); }
    g.add(db); anims.push((t) => { db.position.y = 0.25 + Math.max(0, Math.sin(t * 3)) * 0.9; });
  }
  g.userData.anims = anims;
  return g;
}
function signPost(name) {
  const g = new THREE.Group();
  g.add(box(0.12, 1.5, 0.12, 0x8a5a3c, 0, 0.75, 0));
  const s = makeSign(name); s.position.set(0, 1.9, 0); s.scale.set(2.6, 0.8, 1); g.add(s);
  return g;
}

// ---- 動畫小工具 ---------------------------------------------------------------
const pops = [];
function popIn(obj, dur = 0.7) { pops.push({ obj, t: 0, dur, s: obj.userData.baseScale || 1 }); obj.scale.setScalar(0.001); }
const elastic = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * 9.5));
const puffs = [];
function puff(sc, pos, color = 0xffffff, n = 14) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.9 }));
    m.position.copy(pos).add(new THREE.Vector3(rand(-1, 1), rand(0, 0.6), rand(-1, 1))); sc.add(m);
    puffs.push({ m, sc, v: new THREE.Vector3(rand(-1.5, 1.5), rand(1, 3), rand(-1.5, 1.5)), life: 1 });
  }
}
const colorTweens = [];
function tweenColor(material, hex) { colorTweens.push({ m: material, from: material.color.clone(), to: new THREE.Color(hex), t: 0 }); }

// ---- 設計師小人與道路 -----------------------------------------------------------
const LINES = [{ ax: "x", v: -RING }, { ax: "x", v: RING }, { ax: "z", v: -RING }, { ax: "z", v: RING }];
const pointOn = (L, t) => (L.ax === "x" ? new THREE.Vector3(L.v, 0, t) : new THREE.Vector3(t, 0, L.v));
function routeTo(fromL, fromP, toL, toP) {
  if (fromL === toL) return [toP];
  if (fromL.ax !== toL.ax) return [pointOn(fromL, toL.v), toP];
  const along = fromL.ax === "x" ? fromP.z : fromP.x;
  const mid = LINES.filter((l) => l.ax !== fromL.ax).sort((a, b) => Math.abs(a.v - along) - Math.abs(b.v - along))[0];
  return [pointOn(fromL, mid.v), pointOn(toL, mid.v), toP];
}
function person(color) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CapsuleGeometry(0.26, 0.42, 4, 10), mat(color), 0, 0.55, 0));
  g.add(mesh(new THREE.SphereGeometry(0.27, 14, 12), mat(0xf6d6bd), 0, 1.18, 0));
  g.add(mesh(new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), mat(0x3a2c2a), 0, 1.22, -0.02));
  g.scale.setScalar(1.15);
  return g;
}
const walkers = DESIGNERS.map((d, i) => {
  const L = LINES[i % 4], g = person(d.color); g.position.copy(pointOn(L, rand(-RING, RING))).setY(0.07); world.add(g);
  return { d, g, L, path: [], speed: rand(2.2, 2.8), wait: rand(0, 3) };
});

// ---- 小鎮資料 ---------------------------------------------------------------------
const tally = { items: {}, designers: {}, zones: {} };
let companies = 0;
const buildings = [];
function facing(p) {
  if (p.rotY !== undefined) return { rotY: p.rotY };
  if (p.zone !== "city") return { rotY: Math.atan2(p.x, p.z) }; // 背對主島、面向外側，鏡頭拉近時前面不會被擋
  let best = null;
  for (const L of LINES) { const d = Math.abs((L.ax === "x" ? p.x : p.z) - L.v); if (!best || d < best.d) best = { L, d }; }
  const L = best.L, s = Math.sign(L.v - (L.ax === "x" ? p.x : p.z));
  return { rotY: L.ax === "x" ? (s > 0 ? Math.PI / 2 : -Math.PI / 2) : (s > 0 ? 0 : Math.PI) };
}
function islandBuild(p) {
  const zone = FOCUS[p.focus].zone;
  let plot = PLOTS.find((q) => !q.used && q.zone === zone);
  if (!plot && expandZone(zone)) plot = PLOTS.find((q) => !q.used && q.zone === zone);
  plot = plot || PLOTS.find((q) => !q.used) || PLOTS[companies % PLOTS.length];
  plot.used = true;
  const g = new THREE.Group();
  g.position.set(plot.x, plot.y, plot.z); g.rotation.y = facing(plot).rotY;
  if (!plot.cave) clearGround(plot.x, plot.z, 2.9);
  const cu = CULTURE[p.culture];
  const b = body(FOCUS[p.focus].shape, p.floors); b.paint.forEach((m, k) => m.material.color.set(k % 2 ? cu.wall2 : cu.wall));
  const acc = accessory(p.item, b);
  g.add(b.group, roofFor(b, cu), acc);
  ANIMS.push(...b.anims, ...acc.userData.anims);
  const sp = signPost(p.name); sp.position.set(-(b.w / 2 + 0.9), 0, b.doorZ + 0.9); g.add(sp);
  const f = p.flags || {};
  if (f.heir) {
    const w = warehouse(); w.position.set(-(b.w / 2 + 0.8), 0, -1.6); w.scale.setScalar(0.8); w.userData.want = f.machineOn ? 1 : 0; g.add(w); ANIMS.push(w.userData.anim);
    if (f.machineOn) {
      const r = robot(); r.scale.setScalar(0.8); r.userData.on = 1; ANIMS.push(r.userData.anim); g.add(r);
      if (f.machineBoss) { const pd = podium(); pd.position.set(b.w / 2 + 0.7, 0, b.doorZ + 0.7); pd.scale.setScalar(0.8); g.add(pd); r.position.set(b.w / 2 + 0.7, 0.26, b.doorZ + 0.7); r.userData.tie.visible = true; r.userData.boss = 1; }
      else if (f.machineHired) r.position.set(b.w / 2 + 0.7, 0, b.doorZ + 0.7);
      else { r.position.set(-(b.w / 2) + 0.2, 0, -1.6); r.rotation.y = Math.PI / 2; }
    }
  }
  if (f.penguin) { const pp = penguinPile(); pp.position.set(-(b.w / 2 + 0.9), 0, b.doorZ + 2.0); pp.scale.setScalar(0.8); g.add(pp); ANIMS.push(pp.userData.anim); }
  const sc = plot.scale || 1.2; g.scale.setScalar(sc); g.userData.baseScale = sc;
  world.add(g);
  const lastRise = rising[rising.length - 1];
  if (lastRise && lastRise.t === 0) { g.userData.riseY = g.position.y; g.position.y -= 40; lastRise.objs.push(g); }
  companies++;
  for (const [k, v] of [["items", p.item], ["designers", p.designer], ["zones", plot.zone]]) tally[k][v] = (tally[k][v] || 0) + 1;
  const rec = { ...p, g, top: b.top, plot, zone: plot.zone };
  buildings.push(rec); refreshStats();
  return rec;
}

// ---- 開公司特寫：剖面方塊 -------------------------------------------------------------
const stage = new THREE.Scene();
stage.background = new THREE.Color(0xf2c28e);
stage.fog = new THREE.Fog(0xf2c28e, 40, 90);
const stageCam = new THREE.PerspectiveCamera(28, 1, 0.1, 300);
stage.add(new THREE.HemisphereLight(0xfff3e2, 0xc98d5a, 1.7));
const sSun = new THREE.DirectionalLight(0xfff0d8, 2.4); sSun.position.set(12, 22, 10); sSun.castShadow = true;
sSun.shadow.mapSize.set(2048, 2048); Object.assign(sSun.shadow.camera, { left: -12, right: 12, top: 16, bottom: -6, near: 1, far: 70 }); sSun.shadow.bias = -0.0005;
stage.add(sSun);
{ const f = mesh(new THREE.PlaneGeometry(400, 400), mat(0xf2c28e, { roughness: 1 })); f.rotation.x = -Math.PI / 2; stage.add(f); }
stage.add(box(8.4, 0.5, 8.4, 0xf1ebe1, 0, 0.25, 0));
const S = 5, SOIL_H = 2.4, MID_H = 2.8, BASE = 0.5, MID_Y = BASE + SOIL_H, TOP_Y = MID_Y + MID_H;
const clouds = [];
for (let i = 0; i < 6; i++) {
  const c = new THREE.Group();
  for (let k = 0; k < 4; k++) { const m = mesh(new THREE.SphereGeometry(rand(0.3, 0.5), 14, 10), mat(0xfbd3e0, { roughness: 1 }), k * 0.38 - 0.55, rand(-0.1, 0.15), rand(-0.15, 0.15)); m.castShadow = false; c.add(m); }
  c.userData = { a: (i / 6) * Math.PI * 2, r: rand(7.5, 9.5), y: rand(10.5, 13), s: rand(0.04, 0.08) }; stage.add(c); clouds.push(c);
}
function buildSoil() {
  const g = new THREE.Group();
  g.add(box(S, SOIL_H - 0.5, S, 0xd9b28a, 0, BASE + (SOIL_H - 0.5) / 2, 0));
  g.add(box(S + 0.02, 0.5, S + 0.02, 0xd9604a, 0, BASE + SOIL_H - 0.25, 0));
  for (let i = 0; i < 22; i++) { const side = i % 2, t = rand(-S / 2 + 0.3, S / 2 - 0.3), y = i < 10 ? BASE + SOIL_H - 0.25 : rand(BASE + 0.3, BASE + SOIL_H - 0.7); g.add(mesh(new THREE.DodecahedronGeometry(rand(0.12, 0.26), 0), mat(i < 10 ? 0xffffff : 0xb9a48a), side ? S / 2 : t, y, side ? t : S / 2)); }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(1.2, BASE + SOIL_H, S / 2 + 0.01), new THREE.Vector3(1.4, BASE + 1.4, S / 2 + 0.05), new THREE.Vector3(0.6, BASE + 0.6, S / 2 + 0.05)]), 20, 0.12, 8), mat(0x6fbf7a)));
  return g;
}
function waterLayer() {
  const g = new THREE.Group(), an = [];
  g.add(box(S - 0.02, 0.25, S - 0.02, 0xf3e2b5, 0, 0.12, 0));
  for (let i = 0; i < 8; i++) g.add(mesh(new THREE.DodecahedronGeometry(rand(0.12, 0.3), 0), mat(pick([0xffffff, 0xd8d2c6, 0xf7b8d0])), rand(-2.1, 2.1), 0.3, rand(-2.1, 2.1)));
  const water = mesh(new THREE.BoxGeometry(S, MID_H, S), new THREE.MeshStandardMaterial({ color: 0x3fd0d8, emissive: 0x0b7078, emissiveIntensity: 0.25, transparent: true, opacity: 0.5, roughness: 0.05, depthWrite: false }), 0, MID_H / 2, 0); water.castShadow = false; g.add(water);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(S, S, 24, 24), new THREE.MeshStandardMaterial({ color: 0x8fe8e2, transparent: true, opacity: 0.8, roughness: 0.05 }));
  surf.rotation.x = -Math.PI / 2; surf.position.y = MID_H + 0.01; g.add(surf);
  const pos = surf.geometry.attributes.position, base = pos.array.slice();
  an.push((t) => { for (let i = 0; i < pos.count; i++) pos.array[i * 3 + 2] = base[i * 3 + 2] + Math.sin(base[i * 3] * 2 + t * 2.2) * 0.05 + Math.cos(base[i * 3 + 1] * 2.4 + t * 1.7) * 0.05; pos.needsUpdate = true; });
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Group(), c = pick([0xffb347, 0xff6f91, 0xffe066, 0x7fb2ff]);
    const bd = mesh(new THREE.SphereGeometry(0.22, 12, 8), mat(c)); bd.scale.set(1.5, 0.9, 0.7); f.add(bd);
    const tl = mesh(new THREE.ConeGeometry(0.15, 0.3, 4), mat(c), -0.38, 0, 0); tl.rotation.z = Math.PI / 2; f.add(tl);
    const r = rand(0.8, 1.8), y = rand(0.5, MID_H - 0.4), sp = rand(0.5, 0.9) * (i % 2 ? 1 : -1), ph = rand(0, 6);
    g.add(f); an.push((t) => { const a = t * sp + ph; f.position.set(Math.cos(a) * r, y + Math.sin(t * 2 + ph) * 0.1, Math.sin(a) * r); f.rotation.y = -a - (sp > 0 ? Math.PI / 2 : -Math.PI / 2); });
  }
  for (let i = 0; i < 5; i++) { const w = mesh(new THREE.ConeGeometry(0.12, rand(0.9, 1.6), 5), mat(0x3fae6a), rand(-2, 2), 0.5, rand(-2, 2)); g.add(w); const ph = rand(0, 6); an.push((t) => { w.rotation.z = Math.sin(t * 1.5 + ph) * 0.25; }); }
  const bubbles = []; for (let i = 0; i < 14; i++) { const bb = mesh(new THREE.SphereGeometry(rand(0.04, 0.09), 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }), rand(-2, 2), rand(0, MID_H), rand(-2, 2)); g.add(bb); bubbles.push(bb); }
  an.push(() => bubbles.forEach((bb) => { bb.position.y += 0.012; if (bb.position.y > MID_H) bb.position.y = 0; }));
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 256; const x = cv.getContext("2d");
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${rand(0.25, 0.7)})`; x.fillRect(rand(0, 64), rand(0, 256), rand(2, 6), rand(20, 60)); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 2);
  for (const side of [1, -1]) { // 兩面都有瀑布，鏡頭轉到哪裡都看得到
    const fallH = MID_Y + MID_H;
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(1.4, fallH), new THREE.MeshStandardMaterial({ color: 0x7fe0e8, map: tex, transparent: true, opacity: 0.9, roughness: 0.1, side: THREE.DoubleSide }));
    if (side > 0) fall.position.set(-1.1, MID_H - fallH / 2, S / 2 + 0.08); else { fall.position.set(S / 2 + 0.08, MID_H - fallH / 2, 1.1); fall.rotation.y = Math.PI / 2; }
    g.add(fall);
    const px = side > 0 ? -1.1 : S / 2 + 1.2, pz = side > 0 ? S / 2 + 1.2 : 1.1;
    g.add(mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.05, 28), new THREE.MeshStandardMaterial({ color: 0x7fe0e8, transparent: true, opacity: 0.85 }), px, -MID_Y + 0.53, pz));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })); ring.rotation.x = Math.PI / 2; ring.position.set(px, -MID_Y + 0.57, pz); g.add(ring);
    an.push((t) => { const k = (t * 0.8 + (side > 0 ? 0 : 0.5)) % 1; ring.scale.setScalar(0.5 + k * 1.6); ring.material.opacity = 1 - k; });
  }
  an.push((t) => { tex.offset.y = t * 1.2; });
  return { g, an };
}
function gearLayer() {
  const g = new THREE.Group(), an = [];
  g.add(mesh(new THREE.BoxGeometry(S, MID_H, S), new THREE.MeshStandardMaterial({ color: 0x9cc0f2, transparent: true, opacity: 0.35, roughness: 0.2, depthWrite: false }), 0, MID_H / 2, 0));
  const gear = (r, x, y, z, c, sp) => {
    const gg = new THREE.Group(); gg.position.set(x, y, z);
    const disc = mesh(new THREE.CylinderGeometry(r, r, 0.3, 24), mat(c)); disc.rotation.x = Math.PI / 2; gg.add(disc);
    const n = Math.round(r * 9); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const tth = box(0.22, 0.26, 0.3, c, Math.cos(a) * (r + 0.1), Math.sin(a) * (r + 0.1), 0); tth.rotation.z = a; gg.add(tth); }
    g.add(gg); an.push((t) => { gg.rotation.z = (Math.floor(t * 4) + Math.min(1, (t * 4 % 1) * 3)) * (Math.PI / 24) * sp; });
  };
  for (const zz of [S / 2 - 0.4, -S / 2 + 0.4]) { gear(0.9, -1, 1.5, zz, 0x3d63b8, 1); gear(0.6, 0.55, 1.95, zz, 0xffd86b, -1.5); gear(0.7, 1.3, 0.85, zz, 0xe2607e, 1.3); }
  g.add(box(S - 0.6, 0.15, 0.9, 0x3b3f55, 0, 0.35, 0));
  const crates = []; for (let i = 0; i < 4; i++) { const c = box(0.5, 0.5, 0.5, pick([0xffd86b, 0xf5a7bd, 0xffffff]), 0, 0.68, 0); g.add(c); crates.push(c); }
  an.push((t) => crates.forEach((c, i) => { c.position.x = ((t * 0.6 + i * 1.1) % 4.4) - 2.2; }));
  return { g, an };
}
function lavaLayer() {
  const g = new THREE.Group(), an = [];
  const core = new THREE.MeshStandardMaterial({ color: 0xff9a3c, emissive: 0xff5a1f, emissiveIntensity: 0.6, transparent: true, opacity: 0.75, roughness: 0.3 });
  g.add(mesh(new THREE.BoxGeometry(S, MID_H, S), core, 0, MID_H / 2, 0));
  const blobs = []; for (let i = 0; i < 8; i++) { const b = mesh(new THREE.SphereGeometry(rand(0.25, 0.45), 14, 10), new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffb02e, emissiveIntensity: 1 }), rand(-1.8, 1.8), rand(0.3, MID_H - 0.3), rand(-1.8, 1.8)); g.add(b); blobs.push([b, rand(0, 6), b.position.y]); }
  an.push((t) => { core.emissiveIntensity = 0.55 + Math.sin(t * 3) * 0.2; blobs.forEach(([b, ph, y]) => { b.position.y = y + Math.sin(t * 1.4 + ph) * 0.35; }); });
  const N = 60, geo = new THREE.BufferGeometry(), arr = new Float32Array(N * 3), seed = [];
  for (let i = 0; i < N; i++) seed.push([rand(-2.2, 2.2), rand(0, 4), rand(-2.2, 2.2), rand(0.6, 1.4)]);
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  g.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffc04d, size: 0.14, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })));
  an.push((t) => { for (let i = 0; i < N; i++) { const s = seed[i]; arr[i * 3] = s[0]; arr[i * 3 + 1] = MID_H + ((s[1] + t * s[3]) % 4); arr[i * 3 + 2] = s[2]; } geo.attributes.position.needsUpdate = true; });
  return { g, an };
}
const MOOD_LAYER = { free: waterLayer, order: gearLayer, hot: lavaLayer };

let sb = null;
function stageStart(boss, name) {
  if (sb) stage.remove(sb.root);
  const root = new THREE.Group(); stage.add(root);
  const soil = buildSoil(); root.add(soil); popIn(soil, 0.8);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(S, MID_H, S)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
  frame.position.y = MID_Y + MID_H / 2; root.add(frame);
  root.add(box(S + 0.1, 0.2, S + 0.1, 0xe9e2d6, 0, TOP_Y + 0.1, 0));
  const top = new THREE.Group(); top.position.y = TOP_Y + 0.2; root.add(top);
  sb = { root, top, an: [], boss, p: { name } };
}
function stageStep(i, data) {
  if (!sb) return;
  if (i === 0) {
    sb.p.focus = data.focus; sb.p.floors = data.floors;
    sb.b = body(FOCUS[data.focus].shape, data.floors); sb.top.add(sb.b.group); popIn(sb.b.group, 0.9); sb.an.push(...sb.b.anims);
    puff(stage, new THREE.Vector3(0, TOP_Y + 0.5, 0));
  } else if (i === 1 && sb.b) {
    sb.p.culture = data.culture; const cu = CULTURE[data.culture];
    sb.b.paint.forEach((m, k) => tweenColor(m.material, k % 2 ? cu.wall2 : cu.wall));
    const roof = roofFor(sb.b, cu); sb.top.add(roof); popIn(roof, 0.8);
    const L = MOOD_LAYER[data.culture](); L.g.position.y = MID_Y; L.g.scale.y = 0.001; sb.root.add(L.g); sb.an.push(...L.an);
    sb.fill = { g: L.g, t: 0 };
  } else if (i === 2 && sb.b) {
    sb.p.item = data.item; const acc = accessory(data.item, sb.b); sb.top.add(acc); popIn(acc, 0.8); sb.an.push(...acc.userData.anims);
  }
}
function stageFinish(designer) {
  if (!sb || !sb.b) return;
  sb.p.designer = designer;
  const sp = signPost(sb.p.name); sp.position.set(-(sb.b.w / 2 + 0.6), 0, sb.b.doorZ + 0.6); sb.top.add(sp); popIn(sp, 0.8);
  const d = DESIGNERS.find((x) => x.id === designer);
  const guy = person(d.color); guy.scale.setScalar(0.9); guy.position.set(S / 2 - 0.4, 0, S / 2 - 0.3); sb.top.add(guy);
  sb.walk = { guy, from: guy.position.clone(), to: new THREE.Vector3(sb.b.doorX, 0, sb.b.doorZ + 0.35), t: 0 };
  for (let i = 0; i < 70; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.1), new THREE.MeshBasicMaterial({ color: pick([0xffd86b, 0xe2607e, 0x7fb2ff, 0xffffff, 0x6fbf7a]), side: THREE.DoubleSide, transparent: true }));
    m.position.set(rand(-1, 1), TOP_Y + 4, rand(-1, 1)); stage.add(m);
    puffs.push({ m, sc: stage, v: new THREE.Vector3(rand(-4, 4), rand(2, 6), rand(-4, 4)), life: 1.6, spin: rand(2, 8) });
  }
}


// ---- 祖傳機器線：倉庫、老機器、企鵝周邊、標籤寶石 ------------------------------------
function warehouse() {
  const g = new THREE.Group();
  g.add(box(1.5, 1.1, 1.3, 0xb07a52, 0, 0.55, 0));
  for (let i = 0; i < 4; i++) g.add(box(1.53, 0.05, 1.33, 0x8a5a3c, 0, 0.18 + i * 0.26, 0));
  const s = new THREE.Shape(); s.moveTo(-0.95, 0); s.lineTo(0.95, 0); s.lineTo(0, 0.65); s.closePath();
  const roof = mesh(new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: false }), mat(0x6b4a3a), 0, 1.1, -0.75); g.add(roof);
  g.add(box(0.04, 0.85, 0.8, 0x2a1d17, 0.755, 0.43, 0)); // 門後面黑黑的
  const dl = new THREE.Group(), dr = new THREE.Group();
  dl.position.set(0.79, 0, -0.4); dr.position.set(0.79, 0, 0.4);
  dl.add(box(0.06, 0.85, 0.4, 0x5a3c2c, 0, 0.43, 0.2)); dr.add(box(0.06, 0.85, 0.4, 0x5a3c2c, 0, 0.43, -0.2));
  g.add(dl, dr);
  const sign = makeSign("倉", 0xfff2c8, "#5a3c2c"); sign.position.set(0.85, 1.3, 0); sign.scale.set(0.55, 0.55, 1); g.add(sign);
  g.userData = { dl, dr, open: 0, want: 0 };
  g.userData.anim = (t, dt) => { const u = g.userData; u.open += (u.want - u.open) * Math.min(1, dt * 3); dl.rotation.y = u.open * 1.5; dr.rotation.y = -u.open * 1.5; };
  return g;
}
function robot() {
  const g = new THREE.Group(), metal = mat(0x86a597, { roughness: 0.45, metalness: 0.35 });
  g.add(box(0.62, 0.16, 0.52, 0x3b3f55, 0, 0.08, 0));
  const torso = new THREE.Group(); g.add(torso);
  torso.add(box(0.56, 0.52, 0.44, metal, 0, 0.44, 0));
  torso.add(box(0.3, 0.16, 0.03, 0xfff2c8, 0, 0.5, 0.23));
  const head = new THREE.Group(); head.position.y = 0.88; torso.add(head);
  head.add(box(0.46, 0.32, 0.38, metal, 0, 0, 0));
  const eye = new THREE.MeshStandardMaterial({ color: 0x555555, emissive: 0xffc861, emissiveIntensity: 0 });
  for (const x of [-0.11, 0.11]) head.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), eye, x, 0.02, 0.19));
  head.add(box(0.03, 0.22, 0.03, 0x3b3f55, 0, 0.27, 0));
  const bulb = mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff7f7f, emissive: 0xff3d3d, emissiveIntensity: 0 }), 0, 0.4, 0); head.add(bulb);
  const gear = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 8), mat(0xd8b35a, { metalness: 0.4 }), 0.31, 0.48, 0); gear.rotation.z = Math.PI / 2; torso.add(gear);
  for (const x of [-0.34, 0.34]) torso.add(box(0.08, 0.34, 0.08, 0x3b3f55, x, 0.38, 0.05));
  const tie = new THREE.Group(); tie.add(box(0.1, 0.06, 0.03, 0xd9486f, 0, 0.1, 0)); const tb = box(0.1, 0.24, 0.03, 0xd9486f, 0, -0.05, 0); tb.rotation.z = 0.05; tie.add(tb);
  tie.position.set(0, 0.6, 0.235); tie.visible = false; torso.add(tie);
  g.userData = { on: 0, tie, torso };
  g.userData.anim = (t) => {
    const u = g.userData; if (!u.on) return;
    eye.emissiveIntensity = 1.2; bulb.material.emissiveIntensity = Math.sin(t * 6) > 0 ? 1.5 : 0.1;
    gear.rotation.x = t * 3; head.rotation.z = Math.sin(t * 2.2) * 0.12;
    torso.position.y = u.boss ? 0 : Math.abs(Math.sin(t * 14)) * 0.025; // 老機器一直在抖
  };
  return g;
}
function penguin(s = 1) {
  const g = new THREE.Group();
  const b = mesh(new THREE.SphereGeometry(0.28, 14, 12), mat(0x2b2d3a), 0, 0.33, 0); b.scale.set(1, 1.25, 0.9); g.add(b);
  const bl = mesh(new THREE.SphereGeometry(0.22, 14, 12), mat(0xffffff), 0, 0.3, 0.1); bl.scale.set(0.85, 1.15, 0.7); g.add(bl);
  const bk = mesh(new THREE.ConeGeometry(0.06, 0.16, 6), mat(0xf0a23b), 0, 0.52, 0.27); bk.rotation.x = Math.PI / 2; g.add(bk);
  for (const x of [-0.09, 0.09]) { g.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(0xffffff), x, 0.6, 0.21)); g.add(box(0.1, 0.04, 0.14, 0xf0a23b, x, 0.02, 0.08)); }
  g.scale.setScalar(s);
  return g;
}
function penguinPile() {
  const g = new THREE.Group(), list = [];
  for (const [x, z, s, r] of [[0, 0, 1, 0.3], [0.45, 0.25, 0.75, -0.4], [-0.35, 0.35, 0.7, 0.8], [0.1, -0.15, 0.6, 0]]) { const p = penguin(s); p.position.set(x, 0, z); p.rotation.y = r; g.add(p); list.push(p); }
  list[1].position.y = 0; list[3].position.y = 0.55; // 疊在上面
  g.userData.anim = (t) => { list[0].rotation.z = Math.sin(t * 4) * 0.15; list[2].rotation.z = Math.sin(t * 4 + 1) * 0.15; };
  return g;
}
function podium() {
  const g = new THREE.Group();
  g.add(box(0.95, 0.3, 0.85, 0xd9486f, 0, 0.15, 0));
  g.add(box(0.99, 0.06, 0.89, 0xffd86b, 0, 0.31, 0));
  const s = makeSign("主管", 0xffd86b, "#1d2033"); s.position.set(0, 2.05, 0); s.scale.set(1.1, 0.55, 1); g.add(s);
  return g;
}

// ---- 特寫方塊：照遊戲路線一步一步長 -------------------------------------------------
const MOOD_NAME = { free: "流水", order: "齒輪", hot: "岩漿" };
const W_SPOT = new THREE.Vector3(-1.45, 0, -1.75), R_HOME = new THREE.Vector3(-1.45, 0, -1.75), R_OUT = new THREE.Vector3(-0.35, 0, -1.75), R_JOB = new THREE.Vector3(2.05, 0, 1.75);
function stageGemSlots() { const a = []; for (let f = 0; f < 4; f++) for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) a.push({ f, r, c, k: Math.random() }); return a.sort((x, y) => x.k - y.k); }
function routeBegin() { sb.counts = Object.fromEntries(Object.keys(TAGS).map((k) => [k, 0])); sb.flags = {}; sb.gems = stageGemSlots(); sb.moves = []; sb.scale = 0.72; }
function stageGem(tag) {
  const slot = sb.gems.shift(); if (!slot) return;
  const t = -S / 2 + 0.45 + slot.c * ((S - 0.9) / 6), y = BASE + 0.45 + slot.r * 0.6 + rand(-0.08, 0.08);
  const e = S / 2 + 0.05, sg = slot.f < 2 ? 1 : -1, onX = slot.f % 2 === 1;
  const g = mesh(new THREE.OctahedronGeometry(0.27, 0), new THREE.MeshStandardMaterial({ color: TAGS[tag], emissive: TAGS[tag], emissiveIntensity: 0.45, roughness: 0.25, flatShading: true }), onX ? sg * e : t, y, onX ? t : sg * e);
  g.rotation.set(rand(0, 1), rand(0, 1), 0); sb.root.add(g); popIn(g, 0.6);
  puff(stage, g.position.clone(), TAGS[tag], 6);
}
function moveTo(obj, pts, speed = 1.1) { sb.moves.push({ obj, pts: pts.map((p) => p.clone()), speed }); }
function stageSetup(kind, key) {
  if (kind === "direction") {
    sb.p.direction = key; sb.p.focus = DIRECTIONS[key].focus; sb.p.floors = 2;
    sb.b = body(FOCUS[sb.p.focus].shape, 2); sb.bw = new THREE.Group(); sb.bw.add(sb.b.group); sb.bw.scale.setScalar(sb.scale); sb.top.add(sb.bw); popIn(sb.bw, 0.9); sb.bw.userData.baseScale = sb.scale; sb.an.push(...sb.b.anims);
    puff(stage, new THREE.Vector3(0, TOP_Y + 0.5, 0));
  } else if (kind === "idea" && sb.b) {
    sb.p.idea = key; sb.p.culture = IDEAS[key].culture; const cu = CULTURE[sb.p.culture];
    sb.b.paint.forEach((m, k) => tweenColor(m.material, k % 2 ? cu.wall2 : cu.wall));
    const roof = roofFor(sb.b, cu); sb.bw.add(roof); popIn(roof, 0.8);
    const L = MOOD_LAYER[sb.p.culture](); L.g.position.y = MID_Y; L.g.scale.y = 0.001; sb.root.add(L.g); sb.an.push(...L.an);
    sb.fill = { g: L.g, t: 0 };
  } else if (kind === "identity") {
    sb.p.identity = key;
    if (key === "heir") {
      const w = warehouse(); w.position.copy(W_SPOT); w.scale.setScalar(0.85); sb.top.add(w); popIn(w, 0.8); w.userData.baseScale = 0.85; sb.an.push(w.userData.anim); sb.wh = w;
      const r = robot(); r.position.copy(R_HOME); r.rotation.y = Math.PI / 2; r.scale.setScalar(0.85); r.visible = false; sb.top.add(r); sb.an.push(r.userData.anim); sb.robot = r;
    }
  }
}
function stageFlag(flag) {
  sb.flags[flag] = true;
  if (flag === "penguin") { const p = penguinPile(); p.position.set(-1.9, 0, 1.75); sb.top.add(p); popIn(p, 0.8); sb.an.push(p.userData.anim); }
  if (flag === "machineOn" && sb.robot) { sb.wh.userData.want = 1; sb.robot.visible = true; sb.robot.userData.on = 1; moveTo(sb.robot, [R_OUT], 0.8); }
  if (flag === "machineHired" && sb.robot) { moveTo(sb.robot, [new THREE.Vector3(2.05, 0, -1.75), R_JOB]); puff(stage, new THREE.Vector3(R_JOB.x, TOP_Y + 1, R_JOB.z), 0xffd86b, 10); }
  if (flag === "machineBoss" && sb.robot) {
    const pd = podium(); pd.position.copy(R_JOB); sb.top.add(pd); popIn(pd, 0.7);
    sb.robot.position.y = 0.33; sb.robot.userData.tie.visible = true; sb.robot.userData.boss = 1; sb.robot.rotation.y = 0.5;
    puff(stage, new THREE.Vector3(R_JOB.x, TOP_Y + 1.6, R_JOB.z), 0xffd86b, 16);
  }
}
function stageChoose(ev, opt) {
  for (const t of opt.tags) { sb.counts[t]++; stageGem(t); }
  if (opt.flag) stageFlag(opt.flag);
}
function stageGrow() { sb.scale = Math.min(1, sb.scale + 0.07); sb.growTo = sb.scale; puff(stage, new THREE.Vector3(0, TOP_Y + 3, 0), 0xffffff, 10); }
function stageMovesTick(dt, t) {
  if (sb.growTo && sb.bw) { const s = sb.bw.scale.x; sb.bw.scale.setScalar(s + (sb.growTo - s) * Math.min(1, dt * 3)); }
  for (let i = sb.moves.length - 1; i >= 0; i--) {
    const m = sb.moves[i], tg = m.pts[0]; tmp.copy(tg).setY(m.obj.position.y).sub(m.obj.position);
    const d = tmp.length(), st = m.speed * dt;
    if (d <= st) { m.obj.position.x = tg.x; m.obj.position.z = tg.z; m.pts.shift(); if (!m.pts.length) { sb.moves.splice(i, 1); m.obj.rotation.y = 0.5; } }
    else { tmp.multiplyScalar(st / d); m.obj.position.add(tmp); m.obj.rotation.y = Math.atan2(tmp.x, tmp.z); m.obj.position.y = Math.abs(Math.sin(t * 10)) * 0.05; }
  }
}

// ---- HUD -----------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
function topKey(o) { let b = null, n = 0; for (const k in o) if (o[k] > n) { n = o[k]; b = k; } return b; }
function refreshStats() {
  $("sCount").textContent = companies + " 間";
  const z = topKey(tally.zones); $("sItem").textContent = z ? ZONES[z].name : "—";
  const d = topKey(tally.designers); $("sDesigner").textContent = d ? DESIGNERS.find((x) => x.id === d).name : "—";
}
let toastT;
function showToast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 4200); }
const pinState = { obj: null, h: 0, cam: null };
function showPin(title, sub, obj, h, c = camera) { const el = $("pin"); el.textContent = ""; el.append(title); const s = document.createElement("small"); s.textContent = sub; el.append(s); el.classList.add("on"); Object.assign(pinState, { obj, h, cam: c }); }
function hidePin() { $("pin").classList.remove("on"); pinState.obj = null; }
// 開公司時，左邊的大字面板
const STEP_NAMES = ["公司最重視", "工作氛圍", "辦公室配備"];
function maker(show) { $("maker").classList.toggle("on", !!show); document.body.classList.toggle("making", !!show); }
function makerFill(boss, name, labels = STEP_NAMES) {
  $("mkBoss").textContent = boss + " 正在開公司"; $("mkName").textContent = name;
  $("mkSteps").replaceChildren(...labels.map((n) => { const li = document.createElement("li"); const k = document.createElement("span"); k.textContent = n; const v = document.createElement("b"); v.textContent = "選擇中…"; li.append(k, v); return li; }));
  $("mkDone").textContent = ""; $("mkWhy").replaceChildren();
  const route = labels !== STEP_NAMES; $("maker").classList.toggle("route", route);
  if (route) {
    $("mkStages").replaceChildren(...STAGES.map((n, i) => { const li = document.createElement("li"); li.textContent = `${i + 1} ${n}`; return li; }));
    $("mkEvent").classList.remove("on");
    $("mkTags").replaceChildren(...Object.keys(TAGS).map((k) => { const li = document.createElement("li"); li.dataset.tag = k; li.style.setProperty("--c", "#" + TAGS[k].toString(16).padStart(6, "0")); li.innerHTML = `<span></span><i><em></em></i><b>0</b>`; li.firstChild.textContent = k; return li; }));
  }
}
function makerStep(i, text) { const li = $("mkSteps").children[i]; if (!li) return; li.classList.add("done"); li.querySelector("b").textContent = text; }
const FLAG_NOTE = { penguin: "企鵝周邊出現在公司旁邊", machineOn: "倉庫的門打開，老機器動起來了", machineHired: "老機器走出倉庫，成為正式員工", machineBoss: "老機器戴上領帶，升上主管" };
function makerEvent(ev, opt, counts) {
  [...$("mkStages").children].forEach((li, i) => { li.classList.toggle("now", i === ev.stage); li.classList.toggle("done", i < ev.stage); });
  const box = $("mkEvent"); box.classList.remove("on"); void box.offsetWidth; box.classList.add("on");
  $("mkEvTitle").textContent = `事件 ${ev.id}｜${ev.title}`;
  $("mkEvPick").textContent = "→ " + opt.text;
  $("mkEvTags").replaceChildren(...opt.tags.map((t) => { const s = document.createElement("span"); s.textContent = "+" + t; s.style.background = "#" + TAGS[t].toString(16).padStart(6, "0"); return s; }));
  $("mkEvNote").textContent = opt.flag ? "✦ " + FLAG_NOTE[opt.flag] : "";
  const max = Math.max(6, ...Object.values(counts));
  for (const li of $("mkTags").children) { const n = counts[li.dataset.tag]; li.querySelector("em").style.width = (n / max * 100) + "%"; li.querySelector("b").textContent = n; li.classList.toggle("bump", opt.tags.includes(li.dataset.tag)); }
}
let hiIdx = 0, hiTimer = null;
function highlightNext() {
  clearTimeout(hiTimer);
  hiTimer = setTimeout(() => {
    if (busyWith || view !== "world" || !buildings.length) return highlightNext();
    const b = buildings[hiIdx++ % buildings.length];
    showPin(b.name, `${ZONES[b.zone].name} · ${SHAPE_LABEL[FOCUS[b.focus].shape]}`, b.g, b.top + 2.4);
    setTimeout(() => { if (!busyWith) hidePin(); }, 3800);
    highlightNext();
  }, 5200);
}

// ---- 畫面切換與對外 API ----------------------------------------------------------
let view = "world", busyWith = null;
const cam = { target: new THREE.Vector3(), zoom: 1, wantTarget: new THREE.Vector3(), wantZoom: 1, az: Math.PI / 4, focus: false };
const CAM_R = 100, CAM_H = 40; // 鏡頭比較平，看得到島的側面與山洞
const camOffset = (az) => new THREE.Vector3(Math.cos(az) * CAM_R, CAM_H, Math.sin(az) * CAM_R);
// 鏡頭拉近某間公司時，把擋在前面的東西變成半透明
const faded = [], ray = new THREE.Raycaster();
function fadeOccluders(target, center, az) {
  restoreFaded();
  ray.camera = camera;
  const toCam = camOffset(az).normalize(), right = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az));
  const hit = new Set();
  for (const up of [0.6, 2, 3.6, 5]) for (const side of [-1.8, 0, 1.8]) {
    ray.set(center.clone().add(new THREE.Vector3(0, up, 0)).addScaledVector(right, side), toCam); ray.far = 200;
    for (const h of ray.intersectObjects(world.children, true)) {
      if (!(h.object.isMesh || h.object.isSprite) || h.object.isInstancedMesh) continue;
      let o = h.object; while (o.parent && o.parent !== world) o = o.parent;
      if (o !== target) hit.add(o);
    }
  }
  hit.forEach((o) => o.traverse((m) => {
    if (!(m.isMesh || m.isSprite) || m.userData.orig) return;
    m.userData.orig = m.material; m.material = m.material.clone();
    Object.assign(m.material, { transparent: true, opacity: 0.16, depthWrite: false }); faded.push(m);
  }));
}
function restoreFaded() { faded.forEach((m) => { m.material.dispose(); m.material = m.userData.orig; delete m.userData.orig; }); faded.length = 0; }
const wipe = document.createElement("div");
Object.assign(wipe.style, { position: "fixed", inset: "0", background: "#fff8ea", opacity: "0", transition: "opacity .45s", pointerEvents: "none", zIndex: 5 });
document.body.append(wipe);
function switchTo(v, mid) { wipe.style.opacity = "1"; setTimeout(() => { view = v; mid && mid(); wipe.style.opacity = "0"; }, 480); }
function overview() { restoreFaded(); cam.focus = false; cam.wantTarget.set(extent > 50 ? 0 : 3, -3, extent > 50 ? 0 : 3); cam.wantZoom = Math.min(1, 47 / extent); hidePin(); highlightNext(); }

const town = {
  /** 有人開始玩（公司名稱先取好）→ 切到特寫 */
  start({ boss, name }) {
    busyWith = boss; hidePin();
    switchTo("stage", () => { stageStart(boss, name); makerFill(boss, name); maker(true); });
  },
  /** 每個選擇：0 公司最重視（外型＋落腳區域）、1 工作氛圍（中層與配色）、2 辦公室配備 */
  step(i, data) {
    stageStep(i, data);
    if (i === 0) makerStep(0, `${FOCUS[data.focus].label} → ${SHAPE_LABEL[FOCUS[data.focus].shape]}`);
    if (i === 1) makerStep(1, CULTURE[data.culture].mood);
    if (i === 2) makerStep(2, ITEMS[data.item]);
  },
  /** 開業 → 設計師走進門 → 回到小島，房子落在對應的區域 */
  finish({ designer, hold = 5200 }) {
    if (!sb) return;
    stageFinish(designer);
    const d = DESIGNERS.find((x) => x.id === designer), p = { ...sb.p };
    $("mkDone").textContent = `開業！和 ${d.name} 互相契合`;
    showToast(`「${p.name}」開業！ ${d.name} 走進了你的公司`);
    setTimeout(() => {
      maker(false);
      switchTo("world", () => {
        const rec = islandBuild(p); popIn(rec.g, 1.0);
        // 鏡頭先正對這間公司（放在畫面正中央），擋住的東西變透明，之後再慢慢拉遠
        const center = new THREE.Vector3(rec.plot.x, rec.plot.y + 1.8, rec.plot.z);
        const ry = rec.g.rotation.y; cam.az = Math.atan2(Math.cos(ry), Math.sin(ry)) + 0.35;
        cam.focus = true; cam.target.copy(center); cam.wantTarget.copy(center); cam.zoom = cam.wantZoom = 3.4;
        fadeOccluders(rec.g, new THREE.Vector3(rec.plot.x, rec.plot.y, rec.plot.z), cam.az);
        showPin(p.name, `落腳在 ${ZONES[rec.zone].name}`, rec.g, rec.top + 2.4);
        setTimeout(() => { overview(); busyWith = null; }, 3600);
      });
    }, hold);
  }
};
town.instant = (p) => islandBuild(p);           // 已經玩完的人，直接蓋好
town.busy = () => Boolean(busyWith);
town.zoneOf = (focus) => (FOCUS[focus] || FOCUS.tech).zone;
// ---- 遊戲路線 API（照組員的企劃：開場三選 → 四個階段的事件 → 雙向媒合）----------------
town.setup = (kind, key) => {
  stageSetup(kind, key);
  if (kind === "direction") makerStep(0, `${DIRECTIONS[key].label} → ${SHAPE_LABEL[FOCUS[DIRECTIONS[key].focus].shape]}`);
  if (kind === "idea") makerStep(1, `${IDEAS[key].label} → ${MOOD_NAME[IDEAS[key].culture]}`);
  if (kind === "identity") makerStep(2, IDENTITIES[key] ? IDENTITIES[key].label : key);
};
town.choose = (eventId, optIndex) => {
  const ev = EVENTS.find((e) => e.id === eventId), opt = ev && ev.options[optIndex];
  if (!opt || !sb) return;
  if (sb.lastStage !== undefined && ev.stage !== sb.lastStage) stageGrow(); // 進入下一個階段，公司長大一點
  sb.lastStage = ev.stage;
  stageChoose(ev, opt); makerEvent(ev, opt, sb.counts);
};
town.finishRoute = () => {
  if (!sb) return;
  stageGrow();
  const m = matchByTags(sb.counts);
  $("mkWhy").replaceChildren(...m.reasons.map((r) => { const li = document.createElement("li"); li.textContent = r; return li; }));
  [...$("mkStages").children].forEach((li) => { li.classList.remove("now"); li.classList.add("done"); });
  sb.p.flags = { ...sb.flags, [sb.p.identity]: true };
  town.finish({ designer: m.designer, hold: 8000 });
};
town.startRoute = ({ boss, name }) => {
  busyWith = boss; hidePin();
  switchTo("stage", () => { stageStart(boss, name); routeBegin(); makerFill(boss, name, ["創業方向", "核心理念", "初始身分"]); maker(true); });
};
window.town = town;

// 示範：照 DEMO 的選擇把整條「祖傳機器」路線跑一次
const SPEED = Number(new URLSearchParams(location.search).get("speed")) || 1;
function playRoute(r = DEMO, boss = "第 1 號老闆") {
  if (busyWith) return;
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms / SPEED));
  (async () => {
    town.startRoute({ boss, name: r.name });
    await wait(2200); town.setup("direction", r.direction);
    await wait(2600); town.setup("idea", r.idea);
    await wait(2600); town.setup("identity", r.identity);
    const flags = {};
    for (const ev of EVENTS) {
      if (ev.needs && !flags[ev.needs]) continue;
      const k = r.picks[ev.id] ?? 0, opt = ev.options[k];
      const nextStage = sb.lastStage !== undefined && ev.stage !== sb.lastStage;
      await wait(nextStage ? 3600 : 2500); town.choose(ev.id, k);
      if (opt.flag) flags[opt.flag] = true;
    }
    await wait(3000); town.finishRoute();
  })();
}
town.playRoute = playRoute;

// ---- 時間：白天 → 17:00 閉展天黑 -------------------------------------------------
const qs = new URLSearchParams(location.search);
const LIVE = qs.has("live");
let forceNight = false;
function taipeiHM() { return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()); }
function clockNight() { const [h, m] = taipeiHM().split(":").map(Number); const t = h + m / 60; return t >= 17 || t < 9 ? 1 : t >= 16.5 ? (t - 16.5) * 2 : 0; }
addEventListener("keydown", (e) => { if (e.key === "n" || e.key === "N") forceNight = !forceNight; });

// ---- 畫面大小 -------------------------------------------------------------------
const VIEW_H = 74, VIEW_W = 90;
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  const a = innerWidth / innerHeight, v = Math.max(VIEW_H, VIEW_W / a);
  Object.assign(camera, { left: -v * a / 2, right: v * a / 2, top: v / 2, bottom: -v / 2 }); camera.updateProjectionMatrix();
  stageCam.aspect = a; stageCam.fov = a < 1 ? 40 : a < 1.5 ? 36 : 30;
  // 方塊往右（寬螢幕）或往下（直式螢幕）放，留位置給左邊的公司名稱
  stageCam.setViewOffset(innerWidth, innerHeight, a < 1 ? 0 : -innerWidth * 0.16, a < 1 ? -innerHeight * 0.12 : 0, innerWidth, innerHeight);
  stageCam.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

// ---- 主迴圈 ---------------------------------------------------------------------
const clock = new THREE.Clock(), tmp = new THREE.Vector3();
function tick() {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  const k = 1 - Math.pow(0.02, dt);
  cam.target.lerp(cam.wantTarget, k * 0.9); cam.zoom += (cam.wantZoom - cam.zoom) * k * 0.9;
  if (!cam.focus) cam.az += dt * 0.035;
  camera.position.copy(cam.target).add(camOffset(cam.az));
  camera.lookAt(cam.target); camera.zoom = cam.zoom; camera.updateProjectionMatrix();
  const want = forceNight ? 1 : LIVE ? clockNight() : 0;
  night += (want - night) * Math.min(1, dt * 0.7);
  scene.background.copy(DAY_BG).lerp(NIGHT_BG, night);
  sun.intensity = 2.6 * (1 - night * 0.88); hemi.intensity = 1.6 * (1 - night * 0.72);
  hemi.color.setHex(0xfff4e0).lerp(new THREE.Color(0x7d8fd6), night); haloMat.opacity = night * 0.85;
  glowWarm.emissiveIntensity = 0.15 + night * 1.6;
  fireflies.material.opacity = night * 0.95;
  for (let i = 0; i < FF; i++) { const s = ffSeed[i]; ffArr[i * 3] = s[0] + Math.sin(t * 0.4 + s[3]) * 1.2; ffArr[i * 3 + 1] = s[1] + Math.sin(t * 1.3 + s[3]) * 0.3; ffArr[i * 3 + 2] = s[2] + Math.cos(t * 0.5 + s[3]) * 1.2; }
  ffGeo.attributes.position.needsUpdate = true;
  document.body.classList.toggle("night", night > 0.5 && view === "world");
  $("clock").innerHTML = night > 0.9 ? "<b>17:00</b>閉展了，小鎮點燈" : `<b>${LIVE ? taipeiHM() : "14:30"}</b>營業中`;
  for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt / p.dur; p.obj.scale.setScalar(Math.max(0.001, elastic(Math.min(1, p.t)) * p.s)); if (p.t >= 1) pops.splice(i, 1); }
  for (let i = colorTweens.length - 1; i >= 0; i--) { const c = colorTweens[i]; c.t = Math.min(1, c.t + dt * 1.6); c.m.color.copy(c.from).lerp(c.to, c.t); if (c.t >= 1) colorTweens.splice(i, 1); }
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.life -= dt * 1.2; p.m.position.addScaledVector(p.v, dt); p.v.y -= dt * 3; p.m.material.opacity = Math.max(0, p.life); if (p.spin) { p.m.rotation.x += p.spin * dt; p.m.rotation.y += p.spin * dt * 0.7; } else p.m.scale.setScalar(1 + (1 - p.life) * 0.8); if (p.life <= 0) { p.sc.remove(p.m); puffs.splice(i, 1); } }
  for (const f of ANIMS) f(t, dt);
  for (let i = rising.length - 1; i >= 0; i--) { const r = rising[i]; r.t = Math.min(1, r.t + dt * 0.45); const e = 1 - Math.pow(1 - r.t, 3); r.objs.forEach((o) => { o.position.y = o.userData.riseY - 40 * (1 - e); }); if (r.t >= 1) rising.splice(i, 1); }
  for (const w of walkers) {
    if (!w.path.length) { w.wait -= dt; if (w.wait <= 0) { const L2 = pick(LINES), p2 = pointOn(L2, rand(-RING, RING)); w.path = routeTo(w.L, w.g.position, L2, p2); w.L = L2; w.wait = rand(1, 4); } continue; }
    const tg = w.path[0]; tmp.copy(tg).setY(w.g.position.y).sub(w.g.position);
    const d = tmp.length(), st = w.speed * dt;
    if (d <= st) { w.g.position.x = tg.x; w.g.position.z = tg.z; w.path.shift(); } else { tmp.multiplyScalar(st / d); w.g.position.add(tmp); w.g.rotation.y = Math.atan2(tmp.x, tmp.z); }
    w.g.position.y = 0.07 + Math.abs(Math.sin(t * 9 + w.speed)) * 0.12;
  }
  if (view === "stage") {
    const asp = innerWidth / innerHeight, a = t * 0.16, R = asp < 1 ? 31 : asp < 1.5 ? 30 : 26;
    stageCam.position.set(Math.cos(a + 0.8) * R, 15, Math.sin(a + 0.8) * R); stageCam.lookAt(0, 5.2, 0);
    clouds.forEach((c) => { const u = c.userData; u.a += dt * u.s; c.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(t + u.a) * 0.3, Math.sin(u.a) * u.r); });
    if (sb) {
      for (const f of sb.an) f(t, dt);
      if (sb.moves) stageMovesTick(dt, t);
      if (sb.fill && sb.fill.t < 1) { sb.fill.t = Math.min(1, sb.fill.t + dt * 0.6); sb.fill.g.scale.y = Math.max(0.001, 1 - Math.pow(1 - sb.fill.t, 3)); }
      if (sb.walk && sb.walk.t < 1) { const w = sb.walk; w.t = Math.min(1, w.t + dt * 0.45); w.guy.position.lerpVectors(w.from, w.to, w.t); w.guy.position.y = Math.abs(Math.sin(t * 9)) * 0.08; w.guy.rotation.y = Math.atan2(w.to.x - w.from.x, w.to.z - w.from.z); if (w.t >= 1) { w.guy.visible = false; puff(stage, w.guy.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.8, 0)), 0xffffff, 10); } }
    }
    renderer.render(stage, stageCam);
  } else renderer.render(scene, camera);
  if (pinState.obj) {
    tmp.set(0, pinState.h, 0); pinState.obj.localToWorld(tmp); tmp.project(pinState.cam || camera);
    const el = $("pin"); el.style.left = ((tmp.x + 1) / 2 * innerWidth) + "px"; el.style.top = ((1 - tmp.y) / 2 * innerHeight) + "px";
  }
  requestAnimationFrame(tick);
}
cam.wantTarget.set(3, -3, 3); cam.target.copy(cam.wantTarget);
requestAnimationFrame(tick);

// ---- 假資料（示範）：正式版改成 Supabase 即時推送 ----------------------------------
const NA = ["深夜", "海邊", "雲端", "貓咪", "太空", "懶人", "早起", "隔壁", "森林", "週末"];
const NB = ["甜點", "婚禮", "旅行社", "印刷", "便當", "動畫", "咖啡", "花店", "遊戲", "音樂"];
const NC = ["外送", "企劃", "工作室", "研究所", "合作社", "製造所"];
const rndCo = () => ({ focus: pick(Object.keys(FOCUS)), floors: 1 + Math.floor(Math.random() * 3), culture: pick(Object.keys(CULTURE)), item: pick(Object.keys(ITEMS)), name: pick(NA) + pick(NB) + pick(NC), designer: pick(DESIGNERS).id });
let bossNo = 0;
function mockOne() {
  if (busyWith) return; bossNo++;
  const c = rndCo(), gap = 3200;
  if (qs.get("mood")) c.culture = qs.get("mood");
  if (qs.get("focus")) c.focus = qs.get("focus");
  town.start({ boss: `第 ${bossNo} 號老闆`, name: c.name });
  setTimeout(() => town.step(0, { focus: c.focus, floors: c.floors }), gap);
  setTimeout(() => town.step(1, { culture: c.culture }), gap * 2);
  setTimeout(() => town.step(2, { item: c.item }), gap * 3);
  setTimeout(() => town.finish({ designer: c.designer }), gap * 4);
}
const LIVE_DATA = qs.has("session") || qs.has("live"); // 接上真的活動資料時（見 feed.js），不用假資料
// 示範模式：一開始每種外型先蓋一間，小鎮不會空蕩蕩
if (!LIVE_DATA) { for (const f of Object.keys(FOCUS)) { const c = rndCo(); c.focus = f; islandBuild(c); } for (let i = 0; i < 5; i++) islandBuild(rndCo()); }
highlightNext();
const CLASSIC = qs.has("classic"); // ?classic：舊版三步驟示範
if (!qs.has("nodemo") && !LIVE_DATA) {
  if (CLASSIC) { setTimeout(mockOne, 2500); setInterval(mockOne, 30000); }
  else { setTimeout(() => playRoute(DEMO, `第 ${++bossNo} 號老闆`), 2500); setInterval(() => playRoute(DEMO, `第 ${++bossNo} 號老闆`), 90000 / SPEED); }
}
addEventListener("keydown", (e) => { if (e.code === "Space") CLASSIC ? mockOne() : playRoute(DEMO, `第 ${++bossNo} 號老闆`); });
