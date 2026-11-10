// 「ワールド・ゲーム」の球体（3D）。すべてコードで組み立てる。
// 形は globe.ts の輪郭から、毎フレームの姿は globeState(t) から決まる。ヘックスの模型と同じ作法：
// 平らな陰影のローポリ、同じ系統の地形の色、在庫は箱の数、荷は道の上を動く。
// 小さな世界として読めるように、岸・浅瀬・寄せ波、森と山、六角の台座に載った町、雲と影、縁だけの大気を作る。

import * as THREE from 'three';
import { GLOBE_EVENT_SPAN, GLOBE_ROUTES, LANDS, NATIONS, isLand, type GlobeState } from '../model/globe';
import { rng } from '../model/hex';

const DEG = Math.PI / 180;
export const SEA = 1; // 海面の半径
/** 主光源の向き（世界座標。カメラは回さないので、視点座標でも同じ向き） */
export const SUN_DIR = new THREE.Vector3(-3.3, 2.5, 3.1).normalize();

/** 緯度・経度 → 単位球の点（経度 0 が +z、東が +x） */
export const geo = (lat: number, lon: number, r = 1) =>
  new THREE.Vector3(r * Math.cos(lat * DEG) * Math.sin(lon * DEG), r * Math.sin(lat * DEG), r * Math.cos(lat * DEG) * Math.cos(lon * DEG));
const toLatLon = (p: THREE.Vector3) => {
  const n = p.clone().normalize();
  return { lat: Math.asin(n.y) / DEG, lon: Math.atan2(n.x, n.z) / DEG };
};

// 値ノイズ（決まった値を返す。乱数の状態を持たない）
const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  let out = 0;
  for (let dx = 0; dx < 2; dx++)
    for (let dy = 0; dy < 2; dy++)
      for (let dz = 0; dz < 2; dz++)
        out += hash(xi + dx, yi + dy, zi + dz) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
  return out;
}
const fbm = (p: THREE.Vector3, f: number) => noise3(p.x * f, p.y * f, p.z * f) * 0.6 + noise3(p.x * f * 2.3, p.y * f * 2.3, p.z * f * 2.3) * 0.4;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

// 山脈（素材の 3 つの山脈に、少し足す）
const RANGES: { lat: number; lon: number; sl: number; so: number; h: number }[] = [
  { lat: 31, lon: 84, sl: 4.5, so: 16, h: 0.042 }, // 高い山脈（アジア）。細く、雪は峰だけ
  { lat: -16, lon: -72, sl: 33, so: 5, h: 0.045 }, // 南の長い山脈
  { lat: 47, lon: -113, sl: 19, so: 9, h: 0.032 }, // 北の山脈
  { lat: 46, lon: 10, sl: 3, so: 7, h: 0.022 },
  { lat: 63, lon: 15, sl: 6, so: 4, h: 0.018 },
  { lat: -2, lon: 36, sl: 6, so: 5, h: 0.016 },
];
const mountainAt = (lat: number, lon: number) => {
  let m = 0;
  for (const r of RANGES) m += r.h * Math.exp(-(((lat - r.lat) / r.sl) ** 2) - ((lon - r.lon) / r.so) ** 2);
  return m;
};

// 地形の色（ヘックスの模型と同じ系統。暗い画面で潰れないよう、少しだけ明るい）
const C = {
  grass: new THREE.Color('#8aa85a'),
  grass2: new THREE.Color('#769a4c'),
  plains: new THREE.Color('#b3a570'),
  desert: new THREE.Color('#cdb67e'),
  forest: new THREE.Color('#55793f'),
  hills: new THREE.Color('#98a263'),
  rock: new THREE.Color('#8d877c'),
  snow: new THREE.Color('#eef2f2'),
  tundra: new THREE.Color('#a2ac90'),
  beach: new THREE.Color('#d9c996'),
  bed: new THREE.Color('#a9a37c'),
  deep: new THREE.Color('#0b2331'),
  ice: new THREE.Color('#dfe9ea'),
};

// 輪郭の線分までの距離。岸を海面に向けてなだらかに沈めるために使う。
// 度数を緯度で補正するので、高緯度の海岸もほぼ同じ幅に見える。
const coastSegments = LANDS.flatMap((poly) => poly.map(([x, y], i) => {
  const [x2, y2] = poly[(i + 1) % poly.length];
  return { x, y, x2, y2, mid: (x + x2) / 2, minX: Math.min(x, x2), maxX: Math.max(x, x2), minY: Math.min(y, y2), maxY: Math.max(y, y2) };
}));
const coastDistance = (lat: number, lon: number) => {
  let best = 8 * 8;
  const cos = Math.max(0.25, Math.cos(lat * DEG));
  for (const s of coastSegments) {
    if (lat < s.minY - 8 || lat > s.maxY + 8) continue;
    const shift = 360 * Math.round((lon - s.mid) / 360);
    if ((s.minX + shift - lon) * cos > 8 || (lon - s.maxX - shift) * cos > 8) continue;
    const ax = (s.x + shift - lon) * cos, ay = s.y - lat;
    const bx = (s.x2 + shift - lon) * cos, by = s.y2 - lat;
    const dx = bx - ax, dy = by - ay;
    const t = clamp01(-(ax * dx + ay * dy) / (dx * dx + dy * dy || 1));
    const px = ax + t * dx, py = ay + t * dy;
    best = Math.min(best, px * px + py * py);
  }
  return Math.sqrt(best);
};

// 乾燥地は矩形ではなく、ゆるい楕円と球面ノイズの等高線にする。
const DRY_REGIONS = [
  { lat: 22, lon: 3, ry: 9, rx: 20 }, // 北アフリカ西部
  { lat: 20, lon: 27, ry: 8, rx: 19 }, // 北アフリカ東部
  { lat: 24, lon: 48, ry: 9, rx: 18 }, // 西アジア
  { lat: 39, lon: 84, ry: 7, rx: 23 }, // 中央アジア
  { lat: -24, lon: 133, ry: 9, rx: 18 }, // 南東の大陸
  { lat: 32, lon: -111, ry: 8, rx: 15 }, // 北西の乾燥地
];
const dryness = (lat: number, lon: number, p: THREE.Vector3) => {
  const warp = (fbm(p, 8) - 0.5) * 0.32;
  let strongest = 0;
  for (const r of DRY_REGIONS) {
    const dx = ((lon - r.lon + 540) % 360 - 180) / r.rx;
    const dy = (lat - r.lat) / r.ry;
    strongest = Math.max(strongest, clamp01((1.18 - Math.hypot(dx, dy) + warp) / 0.34));
  }
  return strongest;
};

// ---- 小さな形をまとめる道具：色つきの部品を 1 つの形に溶かし、描画の回数を増やさない ----
type Part = { g: THREE.BufferGeometry; color: THREE.ColorRepresentation; m?: THREE.Matrix4 };
function mergeParts(parts: Part[]) {
  const position: number[] = [];
  const color: number[] = [];
  const c = new THREE.Color();
  const p = new THREE.Vector3();
  for (const part of parts) {
    const g = part.g.index ? part.g.toNonIndexed() : part.g;
    const a = g.getAttribute('position');
    c.set(part.color);
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i);
      if (part.m) p.applyMatrix4(part.m);
      position.push(p.x, p.y, p.z);
      color.push(c.r, c.g, c.b);
    }
    if (g !== part.g) g.dispose();
    part.g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  out.computeVertexNormals();
  return out;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const cyl = (rTop: number, rBottom: number, h: number, seg = 6) => new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1).translate(0, h / 2, 0);
const cone = (r: number, h: number, seg = 5) => new THREE.ConeGeometry(r, h, seg, 1).translate(0, h / 2, 0);
/** 切妻屋根（棟は z 方向） */
function gable(w: number, h: number, d: number) {
  const x = w / 2, z = d / 2;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    -x, 0, z, x, 0, z, 0, h, z,
    x, 0, -z, -x, 0, -z, 0, h, -z,
    -x, 0, -z, -x, 0, z, 0, h, z, -x, 0, -z, 0, h, z, 0, h, -z,
    x, 0, z, x, 0, -z, 0, h, -z, x, 0, z, 0, h, -z, 0, h, z,
  ], 3));
  return g;
}

export type Globe3D = ReturnType<typeof buildGlobe>;

export function buildGlobe(opts: { rich: boolean }) {
  const root = new THREE.Group();
  const rand = rng(1117);

  // ---- 地形：細かい正二十面体を、陸は持ち上げ、海は沈める ----
  const detail = opts.rich ? 44 : 28;
  const ico = new THREE.IcosahedronGeometry(1, detail); // 面は独立（index なし）
  const pos = ico.getAttribute('position');
  const unit = new Float32Array(pos.array as Float32Array); // 水面は持ち上げる前の球を使う
  type Vert = { land: boolean; h: number; shore: number; lat: number; moist: number; dry: number; r: number; g: number; b: number };
  const cache = new Map<number, Vert>();
  const v = new THREE.Vector3();
  const noisePoint = new THREE.Vector3();
  const tint = new THREE.Color();
  const dryTint = new THREE.Color();
  const info = (x: number, y: number, z: number) => {
    // 同じ点は同じ値に（面ごとに頂点が別でも、つなぎ目が割れないように）
    const k = Math.round((x + 2) * 2e4) * 1e10 + Math.round((y + 2) * 2e4) * 1e5 + Math.round((z + 2) * 2e4);
    let c = cache.get(k);
    if (!c) {
      v.set(x, y, z);
      const { lat, lon } = toLatLon(v);
      // 広い波長のゆらぎだけを輪郭に足し、三角形ごとのギザギザを抑える。
      const sampleLat = lat + (fbm(v, 7) - 0.5) * 1.5;
      const sampleLon = lon + (fbm(noisePoint.copy(v).addScalar(1.7), 7) - 0.5) * 1.5 / Math.max(0.45, Math.cos(lat * DEG));
      const land = isLand(sampleLon, sampleLat);
      const shore = coastDistance(sampleLat, sampleLon);
      const n = fbm(v, 3.2);
      const moist = fbm(v, 5.5);
      const al = Math.abs(lat);
      let h: number;
      let dry = 0;
      if (land) {
        // 岸では水面を横切るように高さを連続させる。尾根はノイズで刻む。
        const ridge = 0.55 + 0.9 * (1 - Math.abs(2 * noise3(x * 15, y * 15, z * 15) - 1));
        h = SEA - 0.0015 + smooth(shore / 2.4) * (0.01 + n * 0.014 + mountainAt(lat, lon) * ridge);
        const alt = h - SEA;
        dry = dryness(lat, lon, v);
        tint.copy(C.grass).lerp(C.grass2, smooth((moist - 0.36) / 0.14)).lerp(C.forest, smooth((moist - 0.52) / 0.07));
        tint.lerp(C.hills, smooth((alt - 0.02) / 0.008) * 0.7);
        dryTint.copy(C.plains).lerp(C.desert, clamp01((moist - 0.25) * 1.6));
        tint.lerp(dryTint, dry * 0.92);
        tint.lerp(C.tundra, smooth((al - 53) / 9));
        tint.lerp(C.snow, smooth((al - 65 + (moist - 0.5) * 12) / 5));
        tint.lerp(C.rock, smooth((alt - 0.03) / 0.008));
        tint.lerp(C.snow, smooth((alt - (0.052 - Math.max(0, al - 40) * 0.0006)) / 0.006));
        tint.lerp(C.beach, (1 - smooth((shore - 0.3) / 1.0)) * 0.85);
      } else {
        // 極の海氷：輪郭の外に、ノイズで欠けた薄い板を浮かべる
        const iceEdge = (lat > 0 ? 76 : 70) - (fbm(v, 6) - 0.5) * 16;
        if (al > iceEdge) {
          h = SEA + 0.0035 + moist * 0.003;
          tint.copy(C.ice).lerp(C.snow, moist);
        } else {
          h = SEA - 0.0015 - clamp01(shore / 3.5) * (0.01 + n * 0.012);
          // 海底：岸に近いほど明るい砂（水面ごしに浅瀬が見える）
          tint.copy(C.bed).lerp(C.deep, smooth(shore / 3.2));
        }
      }
      c = { land, h, shore, lat, moist, dry, r: tint.r, g: tint.g, b: tint.b };
      cache.set(k, c);
    }
    return c;
  };
  const colors = new Float32Array(pos.count * 3);
  const shoreAttr = new Float32Array(pos.count);
  const conifers: THREE.Vector3[] = [];
  const broadleafs: THREE.Vector3[] = [];
  const peakSpots: { p: THREE.Vector3; size: number; snow: boolean }[] = [];
  const centroid = new THREE.Vector3();
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
  const treeChance = opts.rich ? 0.34 : 0.3;
  for (let f = 0; f < pos.count; f += 3) {
    const vs = [0, 1, 2].map((k) => info(pos.getX(f + k), pos.getY(f + k), pos.getZ(f + k)));
    vs.forEach((c, k) => {
      v.set(pos.getX(f + k), pos.getY(f + k), pos.getZ(f + k)).setLength(c.h);
      pos.setXYZ(f + k, v.x, v.y, v.z);
      // 水面の色のための、符号つきの岸からの距離（海が正、陸が負）
      shoreAttr[f + k] = c.land ? -c.shore : c.shore;
    });
    pa.fromBufferAttribute(pos, f);
    pb.fromBufferAttribute(pos, f + 1);
    pc.fromBufferAttribute(pos, f + 2);
    centroid.copy(pa).add(pb).add(pc).multiplyScalar(1 / 3);
    const allLand = vs[0].land && vs[1].land && vs[2].land;
    if (allLand) {
      const lat = (vs[0].lat + vs[1].lat + vs[2].lat) / 3;
      const al = Math.abs(lat);
      const shore = (vs[0].shore + vs[1].shore + vs[2].shore) / 3;
      const moist = (vs[0].moist + vs[1].moist + vs[2].moist) / 3;
      const dry = Math.max(vs[0].dry, vs[1].dry, vs[2].dry);
      const alt = centroid.length() - SEA;
      const { lon } = toLatLon(centroid);
      const mountain = mountainAt(lat, lon);
      // 山脈は、低い多角錐を並べて輪郭を出す（内陸だけ）
      if (shore > 3.2 && mountain > 0.017 && rand() < 0.042) {
        peakSpots.push({ p: centroid.clone(), size: 0.5 + Math.min(0.42, mountain * 10) + rand() * 0.4, snow: mountain > 0.034 });
      } else if (moist > 0.55 && dry < 0.3 && shore > 1.8 && alt < 0.028 && al < 63 && rand() < treeChance) {
        // 森：面の中の適当な点に木を立てる
        let u = rand(), w = rand();
        if (u + w > 1) { u = 1 - u; w = 1 - w; }
        const spot = pa.clone().multiplyScalar(1 - u - w).addScaledVector(pb, u).addScaledVector(pc, w);
        (al > 36 || alt > 0.021 ? conifers : broadleafs).push(spot);
      }
    }
    // 面ごとに少しだけ明るさをゆらす（削り出したような面に）
    const jitter = 1 + (hash(f, 3, 7) - 0.5) * 0.09;
    vs.forEach((c, k) => {
      colors[(f + k) * 3] = c.r * jitter;
      colors[(f + k) * 3 + 1] = c.g * jitter;
      colors[(f + k) * 3 + 2] = c.b * jitter;
    });
  }
  ico.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  ico.computeVertexNormals();
  const terrain = new THREE.Mesh(ico, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }));
  terrain.receiveShadow = terrain.castShadow = true;
  root.add(terrain);

  // ---- 水面：岸からの距離で色と透け方を変え、岸へ寄せる波の筋を重ねる ----
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.BufferAttribute(unit, 3));
  waterGeo.setAttribute('normal', new THREE.BufferAttribute(unit, 3));
  waterGeo.setAttribute('shore', new THREE.BufferAttribute(shoreAttr, 1));
  const time = { value: 0 };
  const waterMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.02, transparent: true });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uShallow = { value: new THREE.Color('#2f958f') };
    shader.uniforms.uMid = { value: new THREE.Color('#185a70') };
    shader.uniforms.uDeep = { value: new THREE.Color('#10364f') };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float shore;\nvarying float vShore;\nvarying vec3 vDir;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShore = shore;\nvDir = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform vec3 uShallow;\nuniform vec3 uMid;\nuniform vec3 uDeep;\nvarying float vShore;\nvarying vec3 vDir;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float d = clamp(vShore, -1.0, 8.0);
        float depth = smoothstep(0.0, 2.2, d);
        vec3 wc = mix(uShallow, uMid, smoothstep(0.0, 0.5, depth));
        wc = mix(wc, uDeep, smoothstep(0.4, 1.0, depth));
        float wash = (1.0 - smoothstep(0.06, 0.42, d)) * 0.4;
        float band = fract(d * 0.62 + uTime * 0.07);
        float swell = smoothstep(0.0, 0.1, band) * (1.0 - smoothstep(0.1, 0.3, band)) * (1.0 - smoothstep(0.5, 2.1, d)) * smoothstep(0.1, 0.5, d);
        float foam = clamp(wash + swell * 0.3, 0.0, 1.0);
        diffuseColor.rgb = mix(wc, vec3(0.84, 0.95, 0.92), foam);
        diffuseColor.a = max(mix(0.58, 0.95, depth), foam);`);
  };
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.renderOrder = 1;
  root.add(water);

  // ---- 大気：輪ではなく、縁から外へ薄く消える光。日の当たる側だけ明るい ----
  // 視線が球の中心にどれだけ近づくかで明るさを決めるので、どの大きさでも縁にぴったり付く。
  const atmoMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.BackSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color('#86e6cf') }, uSun: { value: SUN_DIR } },
    vertexShader: `varying vec3 vP; varying vec3 vC;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = mv.xyz; vC = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform vec3 uSun; varying vec3 vP; varying vec3 vC;
      void main(){
        vec3 dir = normalize(vP);
        vec3 near = dir * dot(vC, dir) - vC;
        float d = length(near);
        float lit = 0.16 + 0.84 * smoothstep(-0.55, 0.65, dot(near / max(d, 1e-4), uSun));
        float a = (0.5 * exp(-(d - 1.0) / 0.02) + 0.17 * exp(-(d - 1.0) / 0.08)) * (1.0 - smoothstep(1.1, 1.19, d)) * lit;
        gl_FragColor = vec4(uColor * a, a);
        #include <colorspace_fragment>
      }`,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.2, 64, 48), atmoMat);
  atmo.renderOrder = 4;
  root.add(atmo);
  // 手前の縁にも、ごく薄いもや
  const hazeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color('#9fe7d6') }, uSun: { value: SUN_DIR } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform vec3 uSun; varying vec3 vN; varying vec3 vV;
      void main(){
        float f = clamp(1.0 - dot(vN, vV), 0.0, 1.0);
        float lit = 0.16 + 0.84 * smoothstep(-0.55, 0.65, dot(vN, uSun));
        float a = (pow(f, 5.0) * 0.5 + pow(f, 2.0) * 0.07) * lit;
        gl_FragColor = vec4(uColor * a, a);
        #include <colorspace_fragment>
      }`,
  });
  const haze = new THREE.Mesh(new THREE.SphereGeometry(1.008, 64, 48), hazeMat);
  haze.renderOrder = 3;
  root.add(haze);

  // 緯線・経線（ごく薄く。模式図であることを静かに示す）
  const grid: number[] = [];
  for (let lat = -60; lat <= 60; lat += 30)
    for (let lon = -180; lon < 180; lon += 4) {
      const a = geo(lat, lon, 1.005), b = geo(lat, lon + 4, 1.005);
      grid.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  for (let lon = -180; lon < 180; lon += 30)
    for (let lat = -84; lat < 84; lat += 4) {
      const a = geo(lat, lon, 1.005), b = geo(lat + 4, lon, 1.005);
      grid.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(grid, 3));
  const gridLines = new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: '#d5efe4', transparent: true, opacity: 0.075, depthWrite: false }));
  gridLines.renderOrder = 2;
  root.add(gridLines);

  // ---- 森：針葉樹（段のある円錐）と広葉樹（丸い樹冠） ----
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const spinQ = new THREE.Quaternion();
  const m4 = new THREE.Matrix4();
  const s3 = new THREE.Vector3();
  const white = new THREE.Color('#ffffff');
  const foliage = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  const coniferGeo = mergeParts([
    { g: cone(0.0082, 0.017, 5), color: white },
    { g: cone(0.006, 0.016, 5).translate(0, 0.011, 0), color: white },
    { g: cone(0.0036, 0.012, 5).translate(0, 0.021, 0), color: '#f2fff0' },
  ]);
  const broadGeo = mergeParts([
    { g: cyl(0.0016, 0.002, 0.008, 4), color: '#8d7a5e' },
    { g: new THREE.IcosahedronGeometry(0.0085, 0).scale(1, 0.85, 1).translate(0, 0.013, 0), color: white },
    { g: new THREE.IcosahedronGeometry(0.0058, 0).translate(0.005, 0.0105, 0.003), color: '#eaf5e0' },
  ]);
  const plant = (spots: THREE.Vector3[], geo3: THREE.BufferGeometry, hue: number, sat: number, light: number, seed: number) => {
    const mesh = new THREE.InstancedMesh(geo3, foliage, Math.max(1, spots.length));
    mesh.count = spots.length;
    const c = new THREE.Color();
    spots.forEach((p, i) => {
      q.setFromUnitVectors(up, v.copy(p).normalize()).multiply(spinQ.setFromAxisAngle(up, hash(i, seed, 5) * 6.28));
      const k = 0.75 + hash(i, seed, 2) * 0.7;
      m4.compose(p, q, s3.set(k, k * (0.9 + hash(i, seed, 8) * 0.35), k));
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, c.setHSL(hue + hash(i, 3, seed) * 0.05, sat, light + hash(i, 9, seed) * 0.1));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  plant(conifers, coniferGeo, 0.3, 0.3, 0.2, 1);
  plant(broadleafs, broadGeo, 0.24, 0.42, 0.27, 2);

  // 山の峰：岩の多角錐。高い山脈には雪の頭を載せる
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, flatShading: true });
  const peakGeo = mergeParts([{ g: cone(0.017, 0.04, 5), color: '#8f8b7f' }, { g: cone(0.011, 0.018, 4).translate(0.009, 0, 0.004), color: '#7d7a70' }]);
  const snowPeakGeo = mergeParts([
    { g: cone(0.017, 0.042, 5), color: '#8a877e' },
    { g: cone(0.0079, 0.0195, 5).translate(0, 0.0235, 0), color: '#f1f5f5' },
    { g: cone(0.011, 0.018, 4).translate(0.009, 0, 0.004), color: '#7d7a70' },
  ]);
  const placePeaks = (spots: typeof peakSpots, geo3: THREE.BufferGeometry) => {
    const mesh = new THREE.InstancedMesh(geo3, rockMat, Math.max(1, spots.length));
    mesh.count = spots.length;
    spots.forEach((spot, i) => {
      q.setFromUnitVectors(up, v.copy(spot.p).normalize()).multiply(spinQ.setFromAxisAngle(up, hash(i, 4, 4) * 6.28));
      m4.compose(spot.p, q, s3.set(spot.size, spot.size * (0.85 + hash(i, 6, 1) * 0.4), spot.size));
      mesh.setMatrixAt(i, m4);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  };
  placePeaks(peakSpots.filter((p) => !p.snow), peakGeo);
  placePeaks(peakSpots.filter((p) => p.snow), snowPeakGeo);

  // ---- 雲：海の上に低い雲をいくつか。集落の上には置かない ----
  const cloudGeo = mergeParts([
    { g: new THREE.IcosahedronGeometry(0.03, 1).scale(1.25, 0.5, 1), color: white },
    { g: new THREE.IcosahedronGeometry(0.022, 1).scale(1.2, 0.55, 1).translate(0.034, -0.002, 0.006), color: white },
    { g: new THREE.IcosahedronGeometry(0.019, 1).scale(1.2, 0.55, 1).translate(-0.035, -0.003, -0.004), color: white },
    { g: new THREE.IcosahedronGeometry(0.017, 1).scale(1.1, 0.6, 1).translate(0.006, 0.006, -0.016), color: white },
  ]);
  const cloudSpots: THREE.Vector3[] = [];
  const nationDirs = NATIONS.map((n) => geo(n.lat, n.lon));
  for (let tries = 0; tries < 400 && cloudSpots.length < (opts.rich ? 15 : 8); tries++) {
    const lat = Math.asin(rand() * 1.7 - 0.85) / DEG;
    const lon = rand() * 360 - 180;
    const p = geo(lat, lon);
    if (Math.abs(lat) > 52 || isLand(lon, lat) && rand() < 0.75) continue;
    if (nationDirs.some((n) => n.angleTo(p) < 21 * DEG) || cloudSpots.some((c) => c.angleTo(p) < 17 * DEG)) continue;
    cloudSpots.push(p);
  }
  const clouds = new THREE.InstancedMesh(cloudGeo, new THREE.MeshStandardMaterial({ color: '#eef3f1', roughness: 1, flatShading: true }), Math.max(1, cloudSpots.length));
  clouds.count = cloudSpots.length;
  cloudSpots.forEach((p, i) => {
    q.setFromUnitVectors(up, p).multiply(spinQ.setFromAxisAngle(up, hash(i, 2, 9) * 6.28));
    const k = 0.7 + hash(i, 7, 3) * 0.7;
    m4.compose(v.copy(p).multiplyScalar(1.042 + hash(i, 1, 6) * 0.012), q, s3.set(k, k * 0.8, k));
    clouds.setMatrixAt(i, m4);
  });
  clouds.castShadow = true;
  const cloudLayer = new THREE.Group();
  cloudLayer.add(clouds);
  root.add(cloudLayer);

  // ---- 6 つの集落：六角の台座に、切妻屋根の家並みとランドマーク、灯り、在庫の箱 ----
  const surface = (lat: number, lon: number) => {
    const p = geo(lat, lon);
    return Math.max(SEA + 0.008, info(p.x, p.y, p.z).h);
  };
  const roofColors = ['#4f7d45', '#3f8f8a', '#6f7f95', '#c79a48', '#3f8fb0', '#bf6644'];
  const groundColors = ['#74905a', '#779f90', '#9da092', '#b6a670', '#84a79f', '#bb8663'];
  const wall = '#ece4d2';
  const wood = '#a07a4d';
  const stone = '#aca79b';
  const HOUSE_SLOTS: [number, number, number][] = [
    [0.036, -0.044, 0.3], [0.06, -0.014, 1.2], [0.004, -0.056, 0.1], [0.058, 0.03, 1.4],
    [0.03, 0.056, 0.2], [0.002, 0.052, -0.2], [0.04, 0.018, 0.9],
  ];
  const CRATES = 20; // 1 箱 = 5 単位。100 単位まで見える
  const townParts: Part[] = [];
  const litParts: Part[] = [];
  const frames: { pos: THREE.Vector3; q: THREE.Quaternion; east: THREE.Vector3; north: THREE.Vector3; normal: THREE.Vector3; m: THREE.Matrix4 }[] = [];
  const rotors: THREE.Group[] = [];
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,214,150,1)');
    gr.addColorStop(0.35, 'rgba(255,205,140,0.45)');
    gr.addColorStop(1, 'rgba(255,205,140,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const sprite = (opacity: number, scale: number) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
    s.scale.setScalar(scale);
    s.renderOrder = 6;
    return s;
  };
  const glows: THREE.Sprite[] = [];
  const rings: THREE.Mesh[] = [];
  const eventRings: THREE.Mesh[] = [];
  const beacons: THREE.Sprite[] = [];
  const local = new THREE.Matrix4();
  NATIONS.forEach((n, ni) => {
    const normal = geo(n.lat, n.lon).normalize();
    const pos0 = normal.clone().multiplyScalar(surface(n.lat, n.lon) + 0.006);
    const east = new THREE.Vector3(0, 1, 0).cross(normal).normalize();
    const north = normal.clone().cross(east).normalize();
    // 台座の座標：x が東、y が上、z が南
    const frame = new THREE.Matrix4().makeBasis(east, normal, north.clone().negate()).setPosition(pos0);
    const qn = new THREE.Quaternion().setFromRotationMatrix(frame);
    frames.push({ pos: pos0, q: qn, east, north, normal, m: frame });
    const put = (list: Part[], g: THREE.BufferGeometry, color: THREE.ColorRepresentation, x: number, y: number, z: number, ry = 0) => {
      local.makeRotationY(ry).setPosition(x, y, z);
      list.push({ g, color, m: frame.clone().multiply(local) });
    };
    const add = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation, x: number, y: number, z: number, ry = 0) => put(townParts, g, color, x, y, z, ry);
    const roof = roofColors[ni];

    // 台座：暗い石の縁と、土地の色の天板
    add(cyl(0.089, 0.094, 0.02, 6).translate(0, -0.0225, 0), '#4a5249', 0, 0, 0);
    add(cyl(0.085, 0.089, 0.0025, 6).translate(0, -0.0025, 0), groundColors[ni], 0, 0, 0);

    // 家並み
    const r0 = rng(40 + ni);
    const house = (x: number, z: number, ry: number, k: number) => {
      add(box(0.022 * k, 0.012 * k, 0.016 * k), wall, x, 0, z, ry);
      add(gable(0.027 * k, 0.0105 * k, 0.02 * k), roof, x, 0.012 * k, z, ry);
      put(litParts, box(0.0055 * k, 0.0042 * k, 0.0166 * k), '#ffcf86', x, 0.0036 * k, z, ry);
    };
    house(0.004, 0, 0.5 + r0() * 0.3, 1.5); // 集会所
    add(box(0.006, 0.012, 0.006), stone, 0.012, 0.022, -0.006, 0.5);
    HOUSE_SLOTS.forEach(([x, z, ry]) => {
      const jx = (r0() - 0.5) * 0.006, jz = (r0() - 0.5) * 0.006, k = 0.9 + r0() * 0.25;
      house(x + jx, z + jz, ry + (r0() - 0.5) * 0.5, k);
    });
    // 旗
    add(cyl(0.0014, 0.0018, 0.074, 5), '#e2d2ab', 0.03, 0, -0.014);
    add(box(0.027, 0.014, 0.0016).translate(0.0135, 0, 0), roof, 0.03, 0.058, -0.014, -0.35);
    // 荷置き場の床
    add(box(0.044, 0.002, 0.031), wood, -0.0335, 0, 0.0362); // 札に隠れない西の手前

    // 名前に対応するランドマーク。地理や建築の再現ではなく模型上の目印。
    const pine = (x: number, z: number, h: number, color: string) => {
      add(cyl(0.0035, 0.0045, h * 0.22, 5), '#7b6447', x, 0, z);
      add(cone(h * 0.3, h * 0.46, 6), color, x, h * 0.16, z);
      add(cone(h * 0.23, h * 0.4, 6), color, x, h * 0.4, z, 0.5);
      add(cone(h * 0.15, h * 0.34, 6), '#4a8046', x, h * 0.66, z, 1);
    };
    if (ni === 0) { // Woodland: 背の高い針葉樹と丸太
      pine(-0.05, -0.036, 0.1, '#3c6e3d');
      pine(-0.027, -0.06, 0.078, '#447640');
      pine(-0.068, -0.008, 0.064, '#3f7240');
      for (let i = 0; i < 3; i++) add(cyl(0.0035, 0.0035, 0.022, 6).rotateX(Math.PI / 2).translate(0, 0.0035, 0), '#b08a5a', -0.03 + (i === 2 ? 0.004 : i * 0.008), i === 2 ? 0.006 : 0, -0.026, 0.4);
    } else if (ni === 1) { // Riverside: 流れ、渡し橋、水車
      add(box(0.014, 0.0018, 0.096), '#58bccb', -0.062, 0, 0);
      add(box(0.003, 0.003, 0.096), '#8fa07c', -0.0705, 0, 0);
      add(box(0.003, 0.003, 0.096), '#8fa07c', -0.0535, 0, 0);
      add(box(0.03, 0.003, 0.012), wood, -0.062, 0.008, 0.008);
      add(box(0.003, 0.009, 0.012), stone, -0.074, 0, 0.008);
      add(box(0.003, 0.009, 0.012), stone, -0.05, 0, 0.008);
      add(box(0.03, 0.0016, 0.0016), '#c9a877', -0.062, 0.014, 0.0135);
      add(box(0.03, 0.0016, 0.0016), '#c9a877', -0.062, 0.014, 0.0025);
      add(new THREE.CylinderGeometry(0.014, 0.014, 0.005, 8).rotateZ(Math.PI / 2).translate(0, 0.011, 0), '#8a6a45', -0.05, 0, -0.03);
      add(box(0.018, 0.02, 0.018), wall, -0.035, 0, -0.032);
      add(gable(0.023, 0.01, 0.022), roof, -0.035, 0.02, -0.032);
    } else if (ni === 2) { // Highland: 岩の段と見張り塔
      add(cyl(0.03, 0.036, 0.014, 6), '#8c887d', -0.046, 0, -0.036, 0.3);
      add(box(0.021, 0.066, 0.021), stone, -0.046, 0.014, -0.036, 0.3);
      add(box(0.027, 0.007, 0.027), '#c2bdb0', -0.046, 0.08, -0.036, 0.3);
      add(cone(0.018, 0.018, 4).rotateY(Math.PI / 4), '#b8674a', -0.046, 0.087, -0.036, 0.3);
      put(litParts, box(0.0215, 0.006, 0.006), '#ffcf86', -0.046, 0.064, -0.036, 0.3);
      add(new THREE.IcosahedronGeometry(0.011, 0).translate(0, 0.006, 0), '#7f7b71', -0.07, 0, -0.012);
      add(new THREE.IcosahedronGeometry(0.008, 0).translate(0, 0.004, 0), '#96928a', -0.02, 0, -0.062);
    } else if (ni === 3) { // Grassland: 風車と干し草
      add(cyl(0.0085, 0.015, 0.058, 6), '#d9c592', -0.046, 0, -0.034);
      add(cone(0.012, 0.012, 6), '#a9683f', -0.046, 0.058, -0.034);
      const mount = new THREE.Group();
      mount.applyMatrix4(frame.clone().multiply(local.makeRotationY(0.5).setPosition(-0.046, 0.054, -0.034)));
      const rotor = new THREE.Group();
      rotor.position.z = 0.013;
      const bladeMat = new THREE.MeshStandardMaterial({ color: '#f0e6cd', roughness: 0.85, flatShading: true, side: THREE.DoubleSide });
      const bladeGeo = new THREE.BoxGeometry(0.011, 0.042, 0.0014).translate(0.0035, 0.025, 0);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(bladeGeo, bladeMat);
        blade.rotation.z = (i * Math.PI) / 2;
        blade.castShadow = true;
        rotor.add(blade);
      }
      mount.add(rotor);
      root.add(mount);
      rotors.push(rotor);
      add(box(0.004, 0.004, 0.014), '#8a6a45', -0.046, 0.052, -0.034, 0.5);
      for (const [x, z] of [[-0.066, -0.004], [-0.022, -0.058], [-0.06, 0.008]]) add(cone(0.007, 0.01, 6), '#d8b85e', x, 0, z);
    } else if (ni === 4) { // Coastland: 縞の灯台と桟橋
      add(cyl(0.0125, 0.016, 0.006, 8), stone, -0.046, 0, -0.036);
      add(cyl(0.0098, 0.0125, 0.026, 8), '#f1ece0', -0.046, 0.006, -0.036);
      add(cyl(0.0082, 0.0098, 0.018, 8), '#3f8fb0', -0.046, 0.032, -0.036);
      add(cyl(0.007, 0.0082, 0.018, 8), '#f1ece0', -0.046, 0.05, -0.036);
      add(cyl(0.0105, 0.0105, 0.0025, 8), '#59606a', -0.046, 0.068, -0.036);
      put(litParts, cyl(0.0052, 0.0052, 0.009, 6), '#ffe2a6', -0.046, 0.0705, -0.036);
      add(cone(0.0082, 0.009, 8), '#3f6f86', -0.046, 0.0795, -0.036);
      const beacon = sprite(0.8, 0.07);
      beacon.position.set(-0.046, 0.075, -0.036).applyMatrix4(frame);
      beacons.push(beacon);
      root.add(beacon);
      add(box(0.009, 0.003, 0.05), wood, -0.064, 0.002, 0.014);
      for (const z of [-0.008, 0.014, 0.036]) add(box(0.003, 0.006, 0.003), '#7c5f3e', -0.064, -0.002, z);
    } else { // Southland: 赤土の塔と日除け
      for (const [x, z, h] of [[-0.05, -0.034, 0.074], [-0.03, -0.058, 0.052], [-0.068, -0.008, 0.058]]) {
        add(cyl(0.0058, 0.0115, h, 6), '#bd6a4b', x, 0, z);
        add(cyl(0.0074, 0.0058, 0.005, 6), '#dba77a', x, h, z);
        add(cone(0.006, 0.008, 6), '#9d5238', x, h + 0.005, z);
      }
      add(box(0.034, 0.0022, 0.02), '#d9b572', -0.036, 0.016, -0.012, 0.3);
      for (const [x, z] of [[-0.05, -0.016], [-0.022, -0.008]]) add(cyl(0.001, 0.001, 0.016, 4), '#8a6a45', x, 0, z);
    }

    const glow = sprite(0.3, 0.085);
    glow.position.copy(pos0).addScaledVector(normal, 0.02);
    glows.push(glow);
    root.add(glow);
    // 選んだ集落の輪
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.098, 0.103, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#3ef08c', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.position.copy(pos0).addScaledVector(normal, 0.004);
    ring.quaternion.copy(qn);
    ring.renderOrder = 5;
    rings.push(ring);
    root.add(ring);
    // 出発・到着の合図の輪
    const eventRing = new THREE.Mesh(
      new THREE.RingGeometry(0.092, 0.096, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffc976', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    eventRing.position.copy(pos0).addScaledVector(normal, 0.008);
    eventRing.quaternion.copy(qn);
    eventRing.visible = false;
    eventRing.renderOrder = 5;
    eventRings.push(eventRing);
    root.add(eventRing);
  });
  const town = new THREE.Mesh(mergeParts(townParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, flatShading: true }));
  town.castShadow = town.receiveShadow = true;
  // 窓と灯室は、影の側でも灯って見える
  const lit = new THREE.Mesh(mergeParts(litParts), new THREE.MeshBasicMaterial({ vertexColors: true }));
  root.add(town, lit);

  // 在庫の箱：1 箱 5 単位を、荷置き場に 3×2 で積む。在庫が変わった時だけ行列を差し替える。
  const crateGeo = mergeParts([
    { g: box(0.0108, 0.0102, 0.0108), color: '#cf9f5c' },
    { g: box(0.0112, 0.002, 0.0112).translate(0, 0.004, 0), color: '#9c7440' },
  ]);
  const crateMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
  const crates = new THREE.InstancedMesh(crateGeo, crateMat, NATIONS.length * CRATES);
  crates.castShadow = true;
  root.add(crates);
  const crateMatrices = frames.map((f) => Array.from({ length: CRATES }, (_, i) => {
    const layer = Math.floor(i / 6);
    const k = i % 6;
    local.makeTranslation(-0.046 + (k % 3) * 0.0125, 0.002 + layer * 0.0104, 0.03 + Math.floor(k / 3) * 0.0125);
    return f.m.clone().multiply(local);
  }));
  const hiddenCrate = new THREE.Matrix4().makeScale(0, 0, 0);
  const visibleCrates = NATIONS.map(() => -1);

  // ---- 道：大円の弧を、距離に応じて浮かせる。進む向きに流れる破線と、荷の後ろの光の尾 ----
  const arcPoint = (a: THREE.Vector3, b: THREE.Vector3, s: number, lift: number, out = new THREE.Vector3()) => {
    const angle = a.angleTo(b);
    const sinA = Math.sin(angle);
    out.copy(a).multiplyScalar(Math.sin((1 - s) * angle) / sinA).addScaledVector(b, Math.sin(s * angle) / sinA);
    return out.normalize().multiplyScalar(SEA + 0.026 + lift * Math.sin(Math.PI * s));
  };
  const roadShader = {
    vertexShader: `varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uProgress; uniform float uTime; uniform float uDashes; uniform vec3 uColor; uniform vec3 uHot; varying float vU;
      void main(){
        float ends = smoothstep(0.0, 0.04, vU) * (1.0 - smoothstep(0.96, 1.0, vU));
        float d = fract(vU * uDashes - uTime * 0.3);
        float dash = smoothstep(0.0, 0.08, d) * (1.0 - smoothstep(0.5, 0.6, d));
        float live = step(0.0, uProgress);
        float a = (0.2 + 0.2 * live) * (0.25 + 0.75 * dash);
        float k = uProgress - vU;
        float tail = live * step(0.0, k) * exp(-k / 0.13);
        a = max(a, tail) * ends;
        gl_FragColor = vec4(mix(uColor, uHot, tail) * a, a);
        #include <colorspace_fragment>
      }`,
  };
  const arcs = GLOBE_ROUTES.map((r) => {
    const a = frames[r.from].normal, b = frames[r.to].normal;
    const angle = a.angleTo(b);
    const lift = 0.06 + angle * 0.09;
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => arcPoint(a, b, i / 48, lift)));
    const mat = new THREE.ShaderMaterial({
      ...roadShader,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      uniforms: {
        uProgress: { value: -1 },
        uTime: time,
        uDashes: { value: Math.round(angle * 16) },
        uColor: { value: new THREE.Color('#e6cb98') },
        uHot: { value: new THREE.Color('#ffe3b0') },
      },
    });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, opts.rich ? 140 : 96, 0.0028, 5, false), mat);
    tube.renderOrder = 5;
    root.add(tube);
    return { a, b, lift, mat };
  });

  // ---- 荷：帯をかけた箱と灯り。道の上を、時刻どおりに動く ----
  const cargoGeo = mergeParts([
    { g: new THREE.BoxGeometry(0.017, 0.015, 0.024), color: '#edbd6c' }, // 長い辺が進む向き（lookAt の +z）
    { g: new THREE.BoxGeometry(0.0178, 0.0158, 0.004), color: '#9c7440' },
    { g: new THREE.BoxGeometry(0.0178, 0.0035, 0.0248), color: '#9c7440' },
  ]);
  const cargoMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, flatShading: true, emissive: '#ffb25c', emissiveIntensity: 0.5 });
  const cargo = GLOBE_ROUTES.map(() => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(cargoGeo, cargoMat);
    body.castShadow = true;
    g.add(body, sprite(0.85, 0.075));
    g.visible = false;
    root.add(g);
    return g;
  });
  const ahead = new THREE.Vector3();

  /** 状態に合わせる。selected は選んだ集落（なければ -1）、t は時刻（水面・灯り・破線の動きに使う） */
  function update(st: GlobeState, selected: number, t: number) {
    time.value = t;
    cloudLayer.rotation.y = Math.sin(t * 0.045) * 0.07;
    // 在庫の箱
    let cratesChanged = false;
    NATIONS.forEach((_, ni) => {
      const n = Math.min(CRATES, Math.round(st.stocks[ni] / 5));
      if (n !== visibleCrates[ni]) {
        for (let i = 0; i < CRATES; i++)
          crates.setMatrixAt(ni * CRATES + i, i < n ? crateMatrices[ni][i] : hiddenCrate);
        visibleCrates[ni] = n;
        cratesChanged = true;
      }
      const sel = ni === selected;
      (rings[ni].material as THREE.MeshBasicMaterial).opacity = sel ? 0.36 + 0.1 * Math.sin(t * 3) : 0;
      (glows[ni].material as THREE.SpriteMaterial).opacity = (sel ? 0.46 : 0.27) + 0.03 * Math.sin(t * 1.7 + ni * 2.1);
      glows[ni].scale.setScalar(sel ? 0.1 : 0.085);
    });
    if (cratesChanged) crates.instanceMatrix.needsUpdate = true;
    rotors.forEach((rotor) => { rotor.rotation.z = t * 0.5; });
    beacons.forEach((b) => { b.material.opacity = 0.35 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.3), 6); });

    // 出発と到着は、globeState の時刻から作られたイベントだけで光らせる。
    const eventAge = NATIONS.map(() => Infinity);
    const eventKind: ('depart' | 'arrive')[] = NATIONS.map(() => 'depart');
    for (const e of st.events) {
      const endpoint = e.kind === 'depart' ? GLOBE_ROUTES[e.route].from : GLOBE_ROUTES[e.route].to;
      if (e.age < eventAge[endpoint]) {
        eventAge[endpoint] = e.age;
        eventKind[endpoint] = e.kind;
      }
    }
    eventRings.forEach((ring, ni) => {
      const age = eventAge[ni];
      ring.visible = age < GLOBE_EVENT_SPAN;
      if (!ring.visible) return;
      const k = age / GLOBE_EVENT_SPAN;
      // 出発は外へ広がり、到着は内へ集まる
      ring.scale.setScalar(eventKind[ni] === 'depart' ? 0.75 + 0.75 * k : 1.5 - 0.75 * k);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.color.set(eventKind[ni] === 'depart' ? '#ffc976' : '#67e4b2');
      mat.opacity = 0.8 * (1 - k);
      (glows[ni].material as THREE.SpriteMaterial).opacity = 0.75 - 0.3 * k;
    });

    // 荷
    cargo.forEach((g) => (g.visible = false));
    arcs.forEach((arc) => (arc.mat.uniforms.uProgress.value = -1));
    for (const sh of st.shipments) {
      const arc = arcs[sh.route];
      const g = cargo[sh.route];
      arcPoint(arc.a, arc.b, sh.progress, arc.lift, g.position);
      arcPoint(arc.a, arc.b, Math.min(1, sh.progress + 0.01), arc.lift, ahead);
      g.up.copy(g.position).normalize();
      g.lookAt(ahead);
      // 出るときと着くときは、台座から出入りするように大きさを変える
      g.scale.setScalar(0.35 + 0.65 * smooth(Math.min(sh.progress, 1 - sh.progress) / 0.06));
      g.visible = true;
      arc.mat.uniforms.uProgress.value = sh.progress;
    }
  }

  /** 形・材質・テクスチャを解放する */
  function dispose() {
    const seen = new Set<{ dispose: () => void }>();
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) seen.add(mesh.geometry);
      const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const mat of mats) seen.add(mat);
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
    seen.add(glowTex);
    seen.forEach((x) => x.dispose());
    cache.clear();
  }

  return { root, update, dispose, frames, land: LANDS.length };
}
