// SOLSTICE MAIL — Fjord Post at Golden Hour.
// An original arcade flight game: a twin-float seaplane flies four postal
// contracts down one snow-rimmed fjord at golden hour — a fourteen-gate
// valley run under the span bridge, a scored splashdown on the buoy lane,
// a parachute mail drop onto the village rings, and a five-landmark
// postcard photography run. Three.js is vendored under ../vendor/; every
// other byte (terrain, bridge, waterfall, village, sound) is generated in
// code here and in the HUD markup of index.html. No network, no assets.
import * as THREE from 'three';

// ------------------------------------------------------------------ utils
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function mulberry(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rng = mulberry(20261220);
function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function valueNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u),
              lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
function fbm(x, z) {
  return valueNoise(x, z) * 0.55 + valueNoise(x * 2.13, z * 2.13) * 0.3 +
         valueNoise(x * 4.7, z * 4.7) * 0.15;
}

// ------------------------------------------------------------- fjord shape
// The channel winds north-south; x east, z south, metres. Golden-hour sun
// sits low in the west so the east wall catches the light.
const channelX = (z) => 170 * Math.sin(z * 0.00085) + 60 * Math.sin(z * 0.0021);
const VILLAGE = { x: 330, z: 430 };
const BRIDGE_Z = -260;
const FALLS = { x: channelX(90) - 205, z: 90 };
const LIGHT = { x: channelX(1180) + 150, z: 1180 };
const SPLASH = { z: 840 };                       // touchdown zone centre
SPLASH.x = channelX(SPLASH.z);
const SUMMIT = { x: channelX(-780) - 560, z: -780 };

function terrainHeight(x, z) {
  const d = Math.abs(x - channelX(z));
  const wall = Math.pow(smooth(115, 760, d), 1.35) * 470;
  const crag = (fbm(x * 0.004, z * 0.004) - 0.5) * (26 + d * 0.34);
  const shelf = smooth(90, 190, d) * 9;
  let h = -16 + wall + crag + shelf;
  // village bench, flattened on the east shore
  const vd = Math.hypot(x - VILLAGE.x, z - VILLAGE.z);
  h = lerp(7, h, smooth(60, 210, vd));
  // lighthouse point
  const ld = Math.hypot(x - LIGHT.x, z - LIGHT.z);
  h = lerp(10, h, smooth(40, 170, ld));
  // summit shoulder the postcard run photographs
  const sd = Math.hypot(x - SUMMIT.x, z - SUMMIT.z);
  h += Math.exp(-(sd * sd) / (2 * 190 * 190)) * 150;
  // soft rim so the world reads as a bowl of peaks at the edges
  const rim = Math.hypot(x, z);
  h += smooth(1500, 2400, rim) * 320;
  return h;
}

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf2c99a, 900, 3400);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 6000);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const SUN_DIR = new THREE.Vector3(-0.78, 0.30, -0.34).normalize();
const sun = new THREE.DirectionalLight(0xffd9a3, 2.9);
sun.position.copy(SUN_DIR).multiplyScalar(1600);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -420; sun.shadow.camera.right = 420;
sun.shadow.camera.top = 420; sun.shadow.camera.bottom = -420;
sun.shadow.camera.far = 3600; sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xbfe0ff, 0x5d6b52, 0.95));
scene.add(new THREE.AmbientLight(0xffe2bb, 0.32));

// --------------------------------------------------------------------- sky
function buildSky() {
  const geo = new THREE.SphereGeometry(4200, 32, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: SUN_DIR } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
      void main(){
        float h = clamp(vDir.y, -0.08, 1.0);
        vec3 horizon = vec3(1.0, 0.72, 0.45);
        vec3 mid = vec3(0.55, 0.72, 0.92);
        vec3 zenith = vec3(0.16, 0.34, 0.66);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, zenith, smoothstep(0.18, 0.75, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        col += vec3(1.0, 0.62, 0.28) * pow(s, 18.0) * 0.55;
        col += vec3(1.0, 0.85, 0.55) * pow(s, 260.0) * 1.6;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(geo, mat));
  // faint aurora ribbons high in the north-east, solstice dusk creeping in
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec2 vUv; uniform float t;
      void main(){ vUv = uv; vec3 p = position;
        p.y += sin(uv.x * 14.0 + t * 0.35) * 46.0;
        p.x += sin(uv.x * 6.0 - t * 0.2) * 60.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float t;
      void main(){
        float band = smoothstep(0.0,0.35,vUv.y) * smoothstep(1.0,0.45,vUv.y);
        float rays = 0.55 + 0.45 * sin(vUv.x * 160.0 + sin(vUv.x*22.0+t*0.4)*3.0);
        vec3 col = mix(vec3(0.15,0.95,0.55), vec3(0.45,0.35,0.95), vUv.y);
        gl_FragColor = vec4(col, band * rays * 0.30);
      }`,
  });
  for (let i = 0; i < 2; i++) {
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(3600, 420, 96, 1), auroraMat);
    ribbon.position.set(500 + i * 260, 1250 + i * 190, -2300 - i * 300);
    ribbon.rotation.y = 0.32 + i * 0.14;
    ribbon.name = 'aurora';
    scene.add(ribbon);
  }
  return auroraMat;
}
const auroraMat = buildSky();

function canvasTexture(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ----------------------------------------------------------------- terrain
function terrainColour(x, z, h, slope) {
  const n = fbm(x * 0.02, z * 0.02);
  let r, g, b;
  if (h < 1.2) { r = 0.55; g = 0.50; b = 0.38; }                        // shore sand
  else if (h < 60) { r = 0.20 + n * 0.10; g = 0.42 + n * 0.12; b = 0.20; } // meadow/pine floor
  else if (h < 170) { r = 0.30; g = 0.38; b = 0.26; }                  // high pasture
  else if (h < 300) { r = 0.42; g = 0.40; b = 0.42; }                  // rock
  else { r = 0.94; g = 0.96; b = 1.0; }                                // snow
  if (slope > 0.85 && h > 40 && h < 330) { r = 0.38; g = 0.36; b = 0.40; }
  if (h > 250 && slope < 1.15) { const t = smooth(250, 330, h);
    r = lerp(r, 0.96, t); g = lerp(g, 0.97, t); b = lerp(b, 1.0, t); }
  return [r, g, b];
}
function buildTerrain() {
  const SIZE = 4600, SEG = 190;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z));
  }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i);
    const slope = 1 - nor.getY(i);
    const [r, g, b] = terrainColour(x, z, h, slope * 2.4);
    colours.set([r, g, b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.96, metalness: 0 }));
  mesh.receiveShadow = true;
  scene.add(mesh);
  // fjord water: deep teal with a sun-glitter lane baked as sparkle points
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4600, 4600),
    new THREE.MeshPhongMaterial({ color: 0x14586e, shininess: 190,
      specular: 0xffc98a, transparent: true, opacity: 0.94 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0;
  water.receiveShadow = true;
  scene.add(water);
  const sparkleGeo = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 2600; i++) {
    const z = (rng() - 0.5) * 3000;
    const x = channelX(z) + (rng() - 0.5) * 300;
    pts.push(x, 0.35, z);
  }
  sparkleGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const sparkle = new THREE.Points(sparkleGeo, new THREE.PointsMaterial({
    color: 0xffd9a3, size: 1.7, transparent: true, opacity: 0.55, sizeAttenuation: true }));
  sparkle.name = 'sparkle';
  scene.add(sparkle);
}
buildTerrain();

const MAT = {
  white: new THREE.MeshStandardMaterial({ color: 0xf7f2e6, roughness: 0.55 }),
  red: new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.6 }),
  teal: new THREE.MeshStandardMaterial({ color: 0x12707e, roughness: 0.5 }),
  cream: new THREE.MeshStandardMaterial({ color: 0xf3e3c2, roughness: 0.7 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.7 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9fb4c0, roughness: 0.35, metalness: 0.7 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc23e, roughness: 0.3,
    metalness: 0.55, emissive: 0x8a5600, emissiveIntensity: 0.55 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.12,
    metalness: 0.4, emissive: 0x2c5a72, emissiveIntensity: 0.5 }),
};
function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, material, x = 0, y = 0, z = 0, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------- village and shore
const windowTex = canvasTexture(128, 128, (g) => {
  g.fillStyle = '#00000000'; g.clearRect(0, 0, 128, 128);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = rng() > 0.35 ? '#ffd98a' : '#3a4a58';
    g.fillRect(10 + x * 30, 12 + y * 30, 16, 20);
  }
});
function buildVillage() {
  const grp = new THREE.Group();
  const wallCols = [0xc23b2e, 0xe8e0cc, 0xd98a3d, 0x7a9e7e, 0xb8574a, 0xe3c878];
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2, r = 24 + rng() * 105;
    const x = VILLAGE.x + Math.cos(a) * r, z = VILLAGE.z + Math.sin(a) * r * 0.8;
    const y = terrainHeight(x, z);
    if (y < 2.5) continue;
    const w = 9 + rng() * 8, h = 7 + rng() * 9, d = 9 + rng() * 7;
    const wall = new THREE.MeshStandardMaterial({
      color: wallCols[i % wallCols.length], roughness: 0.85 });
    const house = box(w, h, d, wall, x, y + h / 2, z);
    house.rotation.y = rng() * Math.PI;
    grp.add(house);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, h * 0.55, 4),
      new THREE.MeshStandardMaterial({ color: 0x4a3a34, roughness: 0.9 }));
    roof.position.set(x, y + h + h * 0.27, z);
    roof.rotation.y = house.rotation.y + Math.PI / 4;
    roof.castShadow = true;
    grp.add(roof);
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, h * 0.9),
      new THREE.MeshBasicMaterial({ map: windowTex, transparent: true }));
    lit.position.set(x - Math.sin(house.rotation.y) * (d / 2 + 0.06),
      y + h / 2, z - Math.cos(house.rotation.y) * (d / 2 + 0.06));
    lit.rotation.y = house.rotation.y + Math.PI;
    grp.add(lit);
  }
  // white church with a green spire — a postcard landmark
  const cy = terrainHeight(VILLAGE.x - 30, VILLAGE.z - 46);
  const church = new THREE.Group();
  church.add(box(16, 13, 30, MAT.white, 0, 6.5, 0));
  const nave = new THREE.Mesh(new THREE.ConeGeometry(13, 9, 4),
    new THREE.MeshStandardMaterial({ color: 0x2e6e5e, roughness: 0.8 }));
  nave.position.y = 17.5; nave.rotation.y = Math.PI / 4; nave.scale.z = 1.9;
  nave.castShadow = true; church.add(nave);
  church.add(box(8, 26, 8, MAT.white, 0, 13, -19));
  const spire = new THREE.Mesh(new THREE.ConeGeometry(6.4, 17, 4),
    new THREE.MeshStandardMaterial({ color: 0x2e6e5e, roughness: 0.8 }));
  spire.position.set(0, 34.5, -19); spire.rotation.y = Math.PI / 4;
  spire.castShadow = true; church.add(spire);
  church.position.set(VILLAGE.x - 30, cy, VILLAGE.z - 46);
  grp.add(church);
  // harbour jetty, crates and moored boats
  const jetty = box(90, 2.4, 10, MAT.wood, VILLAGE.x - 128, 1.6, VILLAGE.z + 30);
  grp.add(jetty);
  for (let i = 0; i < 12; i++)
    grp.add(box(3.4, 3.4, 3.4, MAT.wood,
      VILLAGE.x - 160 + rng() * 70, 4.4, VILLAGE.z + 24 + rng() * 12));
  scene.add(grp);
}
buildVillage();

const boats = [];
function buildBoats() {
  for (let i = 0; i < 7; i++) {
    const boat = new THREE.Group();
    const hull = box(5, 2.6, 15, i % 2 ? MAT.red : MAT.teal, 0, 1.2, 0);
    hull.scale.x = 1; boat.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.5, 6, 4), hull.material);
    bow.rotation.x = -Math.PI / 2; bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 1.2, -10); bow.castShadow = true; boat.add(bow);
    boat.add(box(3.6, 3, 5, MAT.white, 0, 3.8, 1.5));
    boat.add(cyl(0.16, 0.16, 11, MAT.wood, 0, 8, -2));
    const z = -950 + i * 310 + rng() * 90;
    boat.position.set(channelX(z) + (rng() - 0.5) * 130, 0, z);
    boat.rotation.y = rng() * Math.PI * 2;
    boat.userData = { phase: rng() * 9, drift: 1.2 + rng() * 1.6, heading: boat.rotation.y };
    boats.push(boat); scene.add(boat);
  }
}
buildBoats();

// ------------------------------------------------------------- span bridge
function buildBridge() {
  const grp = new THREE.Group();
  const cx = channelX(BRIDGE_Z), deckY = 62, span = 560;
  for (let i = 0; i < 28; i++) {
    const t = i / 27, x = cx - span / 2 + t * span;
    const y = deckY + Math.sin(t * Math.PI) * 7;
    const seg = box(span / 27 + 0.6, 3.2, 15, MAT.steel, x, y, BRIDGE_Z);
    seg.rotation.z = Math.cos(t * Math.PI) * 0.075;
    grp.add(seg);
    grp.add(box(span / 27 + 0.6, 1.1, 0.8, MAT.red, x, y + 2.1, BRIDGE_Z - 7.2));
    grp.add(box(span / 27 + 0.6, 1.1, 0.8, MAT.red, x, y + 2.1, BRIDGE_Z + 7.2));
  }
  for (const side of [-1, 1]) {
    const tx = cx + side * 175;
    for (const dz of [-6.5, 6.5]) grp.add(box(5, 118, 5, MAT.red, tx, 52, BRIDGE_Z + dz));
    grp.add(box(6, 5, 18, MAT.red, tx, 104, BRIDGE_Z));
    grp.add(box(6, 4, 18, MAT.red, tx, 66, BRIDGE_Z));
  }
  // main cables + hangers as line segments
  const pts = [];
  for (const dz of [-7.2, 7.2]) {
    let prev = null;
    for (let i = 0; i <= 56; i++) {
      const t = i / 56, x = cx - span / 2 + t * span;
      const sag = Math.abs(t - 0.5) * 2;
      const y = 70 + Math.pow(sag, 1.7) * 40;
      if (prev) pts.push(prev[0], prev[1], BRIDGE_Z + dz, x, y, BRIDGE_Z + dz);
      prev = [x, y];
      if (i % 2 === 0) pts.push(x, y, BRIDGE_Z + dz, x, deckY + Math.sin(t * Math.PI) * 7 + 2,
        BRIDGE_Z + dz);
    }
  }
  const cableGeo = new THREE.BufferGeometry();
  cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  grp.add(new THREE.LineSegments(cableGeo,
    new THREE.LineBasicMaterial({ color: 0xf3e3c2 })));
  scene.add(grp);
  return { x: cx, y: deckY, z: BRIDGE_Z };
}
const BRIDGE = buildBridge();

// ---------------------------------------------------------------- waterfall
let fallsTex;
function buildFalls() {
  fallsTex = canvasTexture(128, 256, (g) => {
    g.fillStyle = 'rgba(190,230,245,0.85)'; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,255,255,${0.25 + rng() * 0.6})`;
      g.fillRect(rng() * 128, rng() * 256, 2 + rng() * 4, 26 + rng() * 70);
    }
  });
  fallsTex.wrapS = fallsTex.wrapT = THREE.RepeatWrapping;
  const topY = terrainHeight(FALLS.x, FALLS.z);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(34, topY + 6, 1, 12),
    new THREE.MeshBasicMaterial({ map: fallsTex, transparent: true, opacity: 0.82,
      side: THREE.DoubleSide, depthWrite: false }));
  fall.position.set(FALLS.x + 26, topY / 2, FALLS.z);
  fall.rotation.y = Math.PI / 2 - 0.35;
  fall.rotation.z = 0.10;
  scene.add(fall);
  const mist = new THREE.Mesh(new THREE.SphereGeometry(30, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.30,
      depthWrite: false }));
  mist.scale.y = 0.42;
  mist.position.set(FALLS.x + 44, 7, FALLS.z);
  mist.name = 'mist';
  scene.add(mist);
  return topY;
}
const FALLS_TOP = buildFalls();

// --------------------------------------------------------------- lighthouse
let lightBeam;
function buildLighthouse() {
  const grp = new THREE.Group();
  const baseY = terrainHeight(LIGHT.x, LIGHT.z);
  for (let i = 0; i < 6; i++)
    grp.add(cyl(6.4 - i * 0.42, 6.8 - i * 0.42, 8, i % 2 ? MAT.white : MAT.red,
      0, 4 + i * 8, 0, 18));
  grp.add(cyl(4.6, 4.6, 2, MAT.dark, 0, 49, 0, 18));
  const lamp = cyl(3.1, 3.1, 5.4, new THREE.MeshStandardMaterial({
    color: 0xffe9a8, emissive: 0xffc23e, emissiveIntensity: 2.4 }), 0, 52.6, 0, 14);
  grp.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 5, 14), MAT.dark);
  cap.position.y = 57.8; cap.castShadow = true; grp.add(cap);
  grp.add(box(14, 8, 11, MAT.white, 13, 4, 4));
  const beamGeo = new THREE.ConeGeometry(26, 330, 20, 1, true);
  beamGeo.translate(0, -165, 0); beamGeo.rotateX(-Math.PI / 2);
  lightBeam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
    color: 0xffe9a8, transparent: true, opacity: 0.16, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  lightBeam.position.y = 52.6;
  grp.add(lightBeam);
  grp.position.set(LIGHT.x, baseY, LIGHT.z);
  scene.add(grp);
  return baseY + 53;
}
const LIGHT_TOP = buildLighthouse();

// ------------------------------------------------------ pines, clouds, birds
function buildPines() {
  const COUNT = 900;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.8, 5, 6),
    MAT.wood, COUNT);
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(4.6, 15, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e4d33, roughness: 0.95 }), COUNT);
  const crown2 = new THREE.InstancedMesh(new THREE.ConeGeometry(3.1, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x2a6543, roughness: 0.95 }), COUNT);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(),
    e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  let placed = 0, guard = 0;
  while (placed < COUNT && guard++ < 20000) {
    const x = (rng() - 0.5) * 3300, z = (rng() - 0.5) * 3300;
    const h = terrainHeight(x, z);
    if (h < 3 || h > 175) continue;
    if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 120) continue;
    const sc = 0.75 + rng() * 0.9;
    e.set((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08);
    q.setFromEuler(e); s.set(sc, sc, sc);
    v.set(x, h + 2.2 * sc, z); m.compose(v, q, s); trunk.setMatrixAt(placed, m);
    v.set(x, h + 11 * sc, z); m.compose(v, q, s); crown.setMatrixAt(placed, m);
    v.set(x, h + 17.5 * sc, z); m.compose(v, q, s); crown2.setMatrixAt(placed, m);
    placed++;
  }
  trunk.count = crown.count = crown2.count = placed;
  crown.castShadow = true;
  scene.add(trunk, crown, crown2);
}
buildPines();

const cloudTex = canvasTexture(256, 128, (g) => {
  g.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 26; i++) {
    const x = 34 + rng() * 188, y = 52 + rng() * 34, r = 17 + rng() * 30;
    const grad = g.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(255,244,226,0.85)');
    grad.addColorStop(0.7, 'rgba(255,214,170,0.38)');
    grad.addColorStop(1, 'rgba(255,214,170,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
});
const clouds = [];
function buildClouds() {
  for (let i = 0; i < 42; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTex, transparent: true, opacity: 0.55 + rng() * 0.4, depthWrite: false }));
    const z = (rng() - 0.5) * 3600;
    sp.position.set(channelX(z) + (rng() - 0.5) * 1900, 330 + rng() * 300, z);
    sp.scale.set(340 + rng() * 420, 105 + rng() * 120, 1);
    sp.userData.drift = 1.4 + rng() * 2.2;
    clouds.push(sp); scene.add(sp);
  }
}
buildClouds();

const birds = [];
function buildBirds() {
  const birdMat = new THREE.LineBasicMaterial({ color: 0x22303c });
  for (let f = 0; f < 3; f++) {
    const flock = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-2.6, 0.7, 0), new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(2.6, 0.7, 0)]);
      const bird = new THREE.Line(geo, birdMat);
      bird.position.set((i % 3 - 1) * 9 + rng() * 3, rng() * 3, Math.floor(i / 3) * 10);
      bird.userData.phase = rng() * 9;
      flock.add(bird);
    }
    flock.userData = { cx: channelX(-500 + f * 620), cz: -500 + f * 620,
      r: 190 + f * 70, h: 150 + f * 45, speed: 0.05 + f * 0.012, phase: rng() * 9 };
    birds.push(flock); scene.add(flock);
  }
}
buildBirds();

// ----------------------------------------------------------------- aircraft
// The Solstice-9: cream high-wing seaplane, teal cheatline, twin floats.
const plane = new THREE.Group();
let propDisc, propBlades, rudderMesh, elevatorMesh, aileronL, aileronR, flapL, flapR;
let navL, navR, strobe;
const floatGrp = new THREE.Group();
function buildAircraft() {
  const body = new THREE.Group();
  const fus = cyl(1.05, 0.42, 9.6, MAT.cream, 0, 0, 0.4, 18);
  fus.rotation.x = Math.PI / 2;
  body.add(fus);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.06, 18, 14), MAT.teal);
  nose.scale.set(1, 1, 1.25); nose.position.z = -4.35; nose.castShadow = true;
  body.add(nose);
  const stripe = cyl(1.07, 0.95, 3.4, MAT.teal, 0, -0.12, -1.2, 18);
  stripe.rotation.x = Math.PI / 2; body.add(stripe);
  const cabin = box(1.72, 1.15, 3.1, MAT.glass, 0, 0.78, -1.55);
  body.add(cabin);
  body.add(box(1.9, 0.22, 3.4, MAT.cream, 0, 1.42, -1.55));      // cabin roof
  for (const sx of [-1, 1]) {                                      // side windows
    const win = box(0.06, 0.72, 2.5, MAT.glass, sx * 0.92, 0.62, -1.5);
    body.add(win);
  }
  // high wing with teal tips and red leading-edge stripe
  const wing = box(15.6, 0.24, 2.35, MAT.cream, 0, 1.62, -1.5);
  body.add(wing);
  for (const sx of [-1, 1]) {
    body.add(box(2.5, 0.27, 2.38, MAT.teal, sx * 6.6, 1.62, -1.5));
    body.add(box(15.6, 0.10, 0.30, MAT.red, 0, 1.60, -2.62));
    const strut = cyl(0.07, 0.07, 3.6, MAT.steel, sx * 2.5, 0.55, -1.5, 6);
    strut.rotation.z = sx * 0.98; body.add(strut);
  }
  aileronL = box(3.4, 0.10, 0.62, MAT.teal, -5.6, 1.60, -0.28);
  aileronR = box(3.4, 0.10, 0.62, MAT.teal, 5.6, 1.60, -0.28);
  flapL = box(3.2, 0.10, 0.66, MAT.cream, -2.1, 1.58, -0.26);
  flapR = box(3.2, 0.10, 0.66, MAT.cream, 2.1, 1.58, -0.26);
  body.add(aileronL, aileronR, flapL, flapR);
  // tail feathers
  body.add(box(5.4, 0.18, 1.5, MAT.cream, 0, 0.42, 4.9));
  elevatorMesh = box(5.4, 0.10, 0.6, MAT.teal, 0, 0.42, 5.85);
  body.add(elevatorMesh);
  const fin = box(0.18, 2.5, 1.9, MAT.teal, 0, 1.45, 4.85);
  body.add(fin);
  rudderMesh = box(0.12, 2.3, 0.85, MAT.red, 0, 1.4, 5.95);
  body.add(rudderMesh);
  body.add(box(0.2, 0.5, 1.2, MAT.red, 0, 2.75, 4.6));             // fin flash
  // propeller: spinner, two blades, translucent blur disc
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.9, 14), MAT.red);
  spinner.rotation.x = -Math.PI / 2; spinner.position.z = -5.85;
  body.add(spinner);
  propBlades = new THREE.Group();
  for (const a of [0, Math.PI]) {
    const blade = box(0.34, 3.1, 0.09, MAT.dark, 0, 1.55, 0);
    blade.rotation.z = a;
    const tip = box(0.36, 0.55, 0.10, MAT.gold, 0, 2.95, 0);
    tip.rotation.z = a;
    const holder = new THREE.Group(); holder.rotation.z = a;
    holder.add(box(0.34, 3.1, 0.09, MAT.dark, 0, 1.55, 0),
               box(0.36, 0.55, 0.10, MAT.gold, 0, 2.95, 0));
    propBlades.add(holder);
  }
  propBlades.position.z = -5.62;
  body.add(propBlades);
  propDisc = new THREE.Mesh(new THREE.CircleGeometry(3.25, 36),
    new THREE.MeshBasicMaterial({ color: 0x2b2f36, transparent: true, opacity: 0.16,
      side: THREE.DoubleSide, depthWrite: false }));
  propDisc.position.z = -5.66;
  body.add(propDisc);
  // twin floats on struts (the "gear": G raises them for speed)
  for (const sx of [-1, 1]) {
    const float = cyl(0.42, 0.30, 7.6, MAT.teal, sx * 1.85, -2.55, -0.7, 12);
    float.rotation.x = Math.PI / 2;
    floatGrp.add(float);
    const bowF = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 12), MAT.teal);
    bowF.rotation.x = -Math.PI / 2; bowF.position.set(sx * 1.85, -2.42, -5.2);
    bowF.castShadow = true; floatGrp.add(bowF);
    floatGrp.add(box(0.9, 0.16, 2.2, MAT.red, sx * 1.85, -2.12, -2.6));
    for (const dz of [-2.6, 0.9]) {
      const leg = cyl(0.08, 0.08, 2.6, MAT.steel, sx * 1.25, -1.45, dz, 6);
      leg.rotation.z = sx * 0.52; floatGrp.add(leg);
    }
  }
  floatGrp.add(box(3.7, 0.12, 0.12, MAT.steel, 0, -2.2, -2.6));
  floatGrp.add(box(3.7, 0.12, 0.12, MAT.steel, 0, -2.2, 0.9));
  body.add(floatGrp);
  // nav lights + strobe
  navL = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  navL.position.set(-7.85, 1.62, -1.5);
  navR = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x30e05a }));
  navR.position.set(7.85, 1.62, -1.5);
  strobe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff }));
  strobe.position.set(0, 2.95, 4.6);
  body.add(navL, navR, strobe);
  plane.add(body);
  plane.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(plane);
}
buildAircraft();

// boost contrail: a fading ribbon of points behind the tail
const TRAIL_N = 90;
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position',
  new THREE.Float32BufferAttribute(new Float32Array(TRAIL_N * 3), 3));
const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({
  color: 0xffffff, transparent: true, opacity: 0.0 }));
trail.frustumCulled = false;
scene.add(trail);
const trailPts = [];

// ---------------------------------------------------- gates, buoys, targets
const GATE_ROUTE = [];
{
  const zs = [980, 800, 620, 450, 280, 110, BRIDGE_Z, -430, -600, -770, -930];
  // fourteen gates: eleven down the channel plus three flourish gates
  const defs = [
    [980, 0, 70], [845, -55, 58], [700, 60, 84], [555, -70, 66],
    [415, 45, 96], [275, -60, 74], [130, 55, 88], [10, -40, 64],
    [BRIDGE_Z, 0, 40], [-420, 60, 92], [-575, -65, 78], [-725, 50, 110],
    [-875, -45, 96], [-1010, 0, 128],
  ];
  for (const [z, off, y] of defs)
    GATE_ROUTE.push(new THREE.Vector3(channelX(z) + off, y, z));
  void zs;
}
const gateMeshes = [];
function buildGates() {
  const torus = new THREE.TorusGeometry(17, 1.15, 12, 42);
  GATE_ROUTE.forEach((p, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffc23e, roughness: 0.3,
      metalness: 0.5, emissive: 0x8a5600, emissiveIntensity: 0.7,
      transparent: true, opacity: 0.95 });
    const gate = new THREE.Mesh(torus, mat);
    gate.position.copy(p);
    const next = GATE_ROUTE[Math.min(i + 1, GATE_ROUTE.length - 1)];
    const prev = GATE_ROUTE[Math.max(i - 1, 0)];
    gate.lookAt(p.clone().add(next.clone().sub(prev)));
    gate.castShadow = false;
    gateMeshes.push(gate); scene.add(gate);
    // chevron pennants on the rim
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      const flag = box(3.6, 1.5, 0.14, k % 2 ? MAT.red : MAT.teal);
      flag.position.set(Math.cos(a) * 18.4, Math.sin(a) * 18.4, 0);
      flag.rotation.z = a;
      gate.add(flag);
    }
  });
}
buildGates();

function buildBuoyLane() {
  const grp = new THREE.Group();
  for (let i = 0; i < 11; i++) {
    const z = SPLASH.z - 260 + i * 52;
    for (const side of [-1, 1]) {
      const buoy = new THREE.Group();
      buoy.add(cyl(1.5, 1.9, 2.2, i % 2 ? MAT.red : MAT.white, 0, 1, 0, 12));
      buoy.add(cyl(0.14, 0.14, 3.6, MAT.dark, 0, 3.6, 0, 6));
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd23e }));
      lamp.position.y = 5.6; buoy.add(lamp);
      buoy.position.set(channelX(z) + side * 34, 0, z);
      buoy.userData.phase = rng() * 9;
      grp.add(buoy);
    }
  }
  // touchdown zone: glowing rings flat on the water
  for (const [r, col] of [[30, 0xffd23e], [19, 0xffffff], [9, 0xff5a4d]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.85, 8, 48),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(SPLASH.x, 0.7, SPLASH.z);
    grp.add(ring);
  }
  grp.name = 'buoys';
  scene.add(grp);
  return grp;
}
const buoyGrp = buildBuoyLane();

const MAIL_TARGET = new THREE.Vector3(VILLAGE.x - 58, 0, VILLAGE.z + 78);
MAIL_TARGET.y = terrainHeight(MAIL_TARGET.x, MAIL_TARGET.z) + 0.6;
function buildMailTarget() {
  const grp = new THREE.Group();
  for (const [r, col] of [[26, 0xffd23e], [16, 0xffffff], [7, 0xff5a4d]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.8, 8, 44),
      new THREE.MeshBasicMaterial({ color: col }));
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(MAIL_TARGET).y += 0.5;
    grp.add(ring);
  }
  const pole = cyl(0.18, 0.18, 15, MAT.wood, MAIL_TARGET.x, MAIL_TARGET.y + 7.5, MAIL_TARGET.z, 6);
  grp.add(pole);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(1.5, 6.5, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xff7a2e, side: THREE.DoubleSide }));
  sock.name = 'windsock';
  sock.position.set(MAIL_TARGET.x + 3.2, MAIL_TARGET.y + 14.4, MAIL_TARGET.z);
  sock.rotation.z = Math.PI / 2;
  grp.add(sock);
  scene.add(grp);
  return sock;
}
const windsock = buildMailTarget();

// postcard landmarks with floating camera markers
const LANDMARKS = [
  { name: 'Span Bridge', pos: new THREE.Vector3(BRIDGE.x, 78, BRIDGE_Z) },
  { name: 'Bridal Falls', pos: new THREE.Vector3(FALLS.x + 30, FALLS_TOP * 0.62, FALLS.z) },
  { name: 'Village Church', pos: new THREE.Vector3(VILLAGE.x - 30,
      terrainHeight(VILLAGE.x - 30, VILLAGE.z - 46) + 30, VILLAGE.z - 46) },
  { name: 'Solstice Light', pos: new THREE.Vector3(LIGHT.x, LIGHT_TOP, LIGHT.z) },
  { name: 'Summit Cross', pos: new THREE.Vector3(SUMMIT.x,
      terrainHeight(SUMMIT.x, SUMMIT.z) + 16, SUMMIT.z) },
];
const markerMeshes = [];
function buildMarkers() {
  // summit cross itself
  const cy = terrainHeight(SUMMIT.x, SUMMIT.z);
  const cross = new THREE.Group();
  cross.add(box(1.1, 17, 1.1, MAT.wood, 0, 8.5, 0));
  cross.add(box(8.5, 1.1, 1.1, MAT.wood, 0, 12.5, 0));
  cross.position.set(SUMMIT.x, cy, SUMMIT.z);
  scene.add(cross);
  for (const lm of LANDMARKS) {
    const marker = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(11, 0.7, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0x7ee8fa, transparent: true, opacity: 0.9 }));
    marker.add(ring);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff }));
    marker.add(dot);
    marker.position.copy(lm.pos).y += 26;
    marker.visible = false;
    markerMeshes.push(marker); scene.add(marker);
  }
}
buildMarkers();

// mail sack with parachute
const sack = new THREE.Group();
{
  const bag = box(1.7, 2.2, 1.7, new THREE.MeshStandardMaterial({
    color: 0xb8574a, roughness: 0.85 }), 0, -2.6, 0);
  sack.add(bag);
  sack.add(box(1.78, 0.5, 1.78, MAT.cream, 0, -2.6, 0));
  const chute = new THREE.Mesh(new THREE.SphereGeometry(3.4, 16, 8, 0, Math.PI * 2, 0, 1.15),
    new THREE.MeshStandardMaterial({ color: 0xffd23e, side: THREE.DoubleSide,
      roughness: 0.7 }));
  chute.position.y = 0.4; chute.castShadow = true;
  sack.add(chute);
  const linePts = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    linePts.push(Math.cos(a) * 3.2, 0.2, Math.sin(a) * 3.2, 0, -1.6, 0);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
  sack.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x333333 })));
  sack.visible = false;
  scene.add(sack);
}

// ------------------------------------------------------------------- audio
let audioCtx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = audioCtx.createOscillator();
    engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 62;
    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    engineGain = audioCtx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(lp).connect(engineGain).connect(audioCtx.destination);
    engineOsc.start();
    const noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate, audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuf; noise.loop = true;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    windGain = audioCtx.createGain(); windGain.gain.value = 0;
    noise.connect(bp).connect(windGain).connect(audioCtx.destination);
    noise.start();
  } catch (err) { audioCtx = null; }
}
function beep(freq, dur = 0.16, type = 'sine', vol = 0.16, delay = 0) {
  if (!audioCtx || muted) return;
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(audioCtx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
function noiseBurst(dur = 0.35, vol = 0.3, freq = 600) {
  if (!audioCtx || muted) return;
  const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * dur, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = audioCtx.createBufferSource(); src.buffer = buf;
  const lp = audioCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = freq;
  const g = audioCtx.createGain(); g.gain.value = vol;
  src.connect(lp).connect(g).connect(audioCtx.destination);
  src.start();
}
const sfx = {
  gate: () => { beep(880, 0.14); beep(1318, 0.2, 'sine', 0.16, 0.09); },
  centred: () => { beep(1046, 0.12); beep(1568, 0.16, 'sine', 0.16, 0.08);
                   beep(2093, 0.26, 'sine', 0.14, 0.16); },
  shutter: () => { noiseBurst(0.07, 0.35, 3200); beep(1900, 0.06, 'square', 0.08, 0.05); },
  splash: () => noiseBurst(0.55, 0.4, 750),
  thud: () => { noiseBurst(0.3, 0.45, 240); beep(58, 0.35, 'sine', 0.3); },
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.34, 'triangle', 0.2, i * 0.13)),
  warn: () => beep(220, 0.16, 'square', 0.07),
};

// ----------------------------------------------------------------- missions
const MISSIONS = {
  gates: { title: '1 · FJORD GATES', hint: 'Thread the gold gates — centred passes pay more',
    text: 'Fourteen gates down the fjord, under the span bridge. Shift boosts, ' +
          'but the charge is finite.' },
  splash: { title: '2 · SPLASHDOWN', hint: 'Floats down (G), flaps (F), grease it on the rings',
    text: 'Land on the buoy lane rings. Zone, centreline, sink rate and speed ' +
          'are all scored. A greaser pays 1,500.' },
  mail: { title: '3 · VILLAGE MAIL', hint: 'Line up into wind, press X to drop the mail sack',
    text: 'Drop the sack on the village rings. The parachute drifts with the ' +
          'wind — check the windsock and the WIND readout.' },
  photo: { title: '4 · POSTCARD RUN', hint: 'Frame each landmark in the reticle, press X',
    text: 'Photograph five landmarks. Closer, lower and dead-centre frames ' +
          'pay more. The summit cross is the hard one.' },
};
const $ = (id) => document.getElementById(id);
const els = {};
for (const id of ['missionTitle', 'missionText', 'ringChip', 'distChip', 'scoreVal',
  'timeVal', 'windVal', 'altVal', 'spdVal', 'hdgVal', 'vsVal', 'gearLbl', 'flapLbl',
  'thrFill', 'thrPct', 'fuelFill', 'fuelPct', 'hullFill', 'hullPct', 'boostFill',
  'boostPct', 'hint', 'banner', 'bannerBig', 'bannerSmall', 'stall', 'menu',
  'targetMark', 'targetLbl', 'flyBtn'])
  els[id] = $(id);
const compassCtx = $('compass').getContext('2d');
const panelCtx = $('panel').getContext('2d');
const mapCtx = $('minimap').getContext('2d');

const best = {};
try { Object.assign(best, JSON.parse(localStorage.getItem('solstice-best') || '{}')); }
catch (err) { /* private mode */ }
function paintBest() {
  for (const key of Object.keys(MISSIONS)) {
    const el = $('best-' + key);
    if (el) el.textContent = best[key] ? `Best ${best[key].toLocaleString()}.` : '';
  }
}
paintBest();

const S = {
  mode: 'menu', mission: 'gates', paused: false, cameraMode: 0,
  pos: new THREE.Vector3(channelX(1150), 120, 1150),
  yaw: Math.PI, pitch: 0, roll: 0, speed: 52, throttle: 0.62,
  vs: 0, gearDown: true, flaps: 0, fuel: 100, hull: 100, boost: 100,
  score: 0, time: 0, gateIndex: 0, photoIndex: 0, photos: [],
  sackState: 'aboard', sackVel: new THREE.Vector3(), done: false,
  windDir: 0.7, windSpeed: 6, gust: 0, stallWarned: 0, leveler: false,
  onWater: false, splashScored: false, bannerUntil: 0,
};
const keys = {};
let mouseStick = null;

function windVector() {
  const gust = Math.sin(S.time * 0.7) * 1.6 + Math.sin(S.time * 1.9 + 2) * 0.9;
  const sp = Math.max(0, S.windSpeed + gust);
  return new THREE.Vector3(Math.sin(S.windDir) * sp, 0, -Math.cos(S.windDir) * sp);
}
function showBanner(big, small, seconds = 2.4) {
  els.bannerBig.textContent = big;
  els.bannerSmall.textContent = small;
  els.banner.style.opacity = '1';
  S.bannerUntil = performance.now() / 1000 + seconds;
}
function fmtTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function resetFlight(mission) {
  S.mission = mission; S.mode = 'flying'; S.paused = false; S.done = false;
  S.score = 0; S.time = 0; S.gateIndex = 0; S.photoIndex = 0; S.photos = [];
  S.fuel = 100; S.hull = 100; S.boost = 100; S.splashScored = false;
  S.sackState = 'aboard'; sack.visible = false;
  S.windDir = 0.55 + rng() * 0.5; S.windSpeed = 4.5 + rng() * 4;
  S.gearDown = true; S.flaps = 0; S.leveler = false; S.onWater = false;
  if (mission === 'gates') {
    S.pos.set(channelX(1180), 105, 1180); S.yaw = 0; S.speed = 56;
  } else if (mission === 'splash') {
    S.pos.set(channelX(150), 150, 150); S.yaw = Math.PI; S.speed = 50; S.flaps = 1;
  } else if (mission === 'mail') {
    S.pos.set(channelX(60), 165, 60); S.yaw = Math.PI - 0.35; S.speed = 52;
  } else {
    S.pos.set(channelX(420), 150, 420); S.yaw = 0; S.speed = 58;
  }
  S.pitch = 0; S.roll = 0; S.throttle = 0.62; S.vs = 0;
  trailPts.length = 0;
  paintGates(); paintMarkers();
  els.missionTitle.textContent = MISSIONS[mission].title;
  els.missionText.textContent = MISSIONS[mission].text;
  els.hint.textContent = MISSIONS[mission].hint;
}
function paintGates() {
  gateMeshes.forEach((gate, i) => {
    const active = S.mission === 'gates' && i === S.gateIndex;
    const passed = S.mission === 'gates' && i < S.gateIndex;
    gate.material.color.set(passed ? 0x53d769 : active ? 0xffd23e : 0xb98a4a);
    gate.material.emissive.set(passed ? 0x14521f : active ? 0xa86e00 : 0x4a3200);
    gate.material.opacity = 0.97;
    gate.visible = S.mission === 'gates' || S.mode === 'menu';
    gate.scale.setScalar(active ? 1.06 : 1);
  });
  buoyGrp.visible = S.mission === 'splash' || S.mode === 'menu';
}
function paintMarkers() {
  markerMeshes.forEach((marker, i) => {
    marker.visible = S.mission === 'photo' && i === S.photoIndex;
  });
}
function targetPoint() {
  if (S.mission === 'gates') return GATE_ROUTE[Math.min(S.gateIndex, 13)];
  if (S.mission === 'splash') return new THREE.Vector3(SPLASH.x, 4, SPLASH.z);
  if (S.mission === 'mail')
    return S.sackState === 'falling' ? sack.position : MAIL_TARGET;
  const lm = LANDMARKS[Math.min(S.photoIndex, 4)];
  return lm.pos;
}
function finishMission(headline) {
  S.done = true;
  const timeBonus = Math.max(0, Math.round(600 - S.time * 2.2));
  if (S.mission === 'gates' || S.mission === 'photo') S.score += timeBonus;
  const prev = best[S.mission] || 0;
  if (S.score > prev) {
    best[S.mission] = S.score;
    try { localStorage.setItem('solstice-best', JSON.stringify(best)); } catch (err) {}
    paintBest();
  }
  showBanner(headline, `Score ${S.score.toLocaleString()} · time ${fmtTime(S.time)}` +
    (timeBonus && (S.mission === 'gates' || S.mission === 'photo')
      ? ` · time bonus ${timeBonus}` : '') + ' · Esc for contracts', 6);
  sfx.fanfare();
}
function crashReset(why) {
  S.hull = Math.max(8, S.hull - 34);
  sfx.thud();
  showBanner('💥 ' + why, S.hull <= 10 ? 'Hull critical — back in the air, gently'
    : 'Back in the air — hull ' + Math.round(S.hull) + '%', 2.8);
  const keep = { score: S.score, gateIndex: S.gateIndex, photoIndex: S.photoIndex,
    time: S.time, hull: S.hull, fuel: S.fuel };
  const mission = S.mission;
  resetFlight(mission);
  Object.assign(S, keep);
  paintGates(); paintMarkers();
}

// -------------------------------------------------------------------- input
addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  keys[k] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k))
    ev.preventDefault();
  ensureAudio();
  if (S.mode === 'menu') {
    const pick = { '1': 'gates', '2': 'splash', '3': 'mail', '4': 'photo' }[k];
    if (pick) startMission(pick);
    return;
  }
  if (k === 'escape') { toMenu(); return; }
  if (k === 'p') { S.paused = !S.paused; showBanner(S.paused ? '⏸ PAUSED' : '▶ FLYING', '', 1.1); }
  if (k === 'r') { resetFlight(S.mission); showBanner('↻ RESTART', MISSIONS[S.mission].title, 1.2); }
  if (k === 'c') { S.cameraMode = (S.cameraMode + 1) % 3;
    showBanner(['CHASE CAMERA', 'COCKPIT', 'WING CAMERA'][S.cameraMode], '', 1.0); }
  if (k === 'g') { S.gearDown = !S.gearDown;
    showBanner(S.gearDown ? 'FLOATS DOWN' : 'FLOATS UP',
      S.gearDown ? 'Ready to splash' : 'Cleaner, faster — do not land', 1.3); }
  if (k === 'f') { S.flaps = (S.flaps + 1) % 3;
    showBanner('FLAPS ' + ['UP', 'TAKE-OFF', 'LAND'][S.flaps], '', 1.0); }
  if (k === 'l') { S.leveler = !S.leveler;
    showBanner(S.leveler ? 'WING LEVELLER ON' : 'WING LEVELLER OFF', '', 1.0); }
  if (k === 'm') { muted = !muted; showBanner(muted ? '🔇 MUTED' : '🔊 SOUND ON', '', 0.9); }
  if (k === 'x') {
    if (S.mission === 'mail') dropSack();
    else if (S.mission === 'photo') takePhoto();
  }
  const pick = { '1': 'gates', '2': 'splash', '3': 'mail', '4': 'photo' }[k];
  if (pick && pick !== S.mission) startMission(pick);
});
addEventListener('keyup', (ev) => { keys[ev.key.toLowerCase()] = false; });
canvas.addEventListener('pointerdown', (ev) => {
  ensureAudio();
  mouseStick = { x: ev.clientX, y: ev.clientY };
});
addEventListener('pointermove', (ev) => {
  if (mouseStick) { mouseStick.dx = ev.clientX - mouseStick.x;
                    mouseStick.dy = ev.clientY - mouseStick.y; }
});
addEventListener('pointerup', () => { mouseStick = null; });
document.querySelectorAll('.contract').forEach((el) => {
  el.addEventListener('click', () => { ensureAudio(); startMission(el.dataset.mission); });
});
els.flyBtn.addEventListener('click', () => { ensureAudio(); startMission('gates'); });

function startMission(mission) {
  els.menu.style.display = 'none';
  resetFlight(mission);
  showBanner(MISSIONS[mission].title, MISSIONS[mission].hint, 2.6);
}
function toMenu() {
  S.mode = 'menu';
  els.menu.style.display = 'flex';
  paintGates(); paintMarkers();
  markerMeshes.forEach((m) => { m.visible = false; });
}

// ------------------------------------------------------------- flight model
function stepFlight(dt) {
  const stickX = (keys['arrowleft'] || keys['a'] ? -1 : 0) +
                 (keys['arrowright'] || keys['d'] ? 1 : 0) +
                 (mouseStick ? clamp((mouseStick.dx || 0) / 130, -1, 1) : 0);
  const stickY = (keys['arrowup'] ? -1 : 0) + (keys['arrowdown'] ? 1 : 0) +
                 (mouseStick ? clamp((mouseStick.dy || 0) / 130, -1, 1) : 0);
  if (keys['w']) S.throttle = clamp(S.throttle + dt * 0.55, 0, 1);
  if (keys['s']) S.throttle = clamp(S.throttle - dt * 0.55, 0, 1);
  const rudder = (keys['q'] ? -1 : 0) + (keys['e'] ? 1 : 0);
  const boosting = (keys['shift']) && S.boost > 0 && !S.onWater;
  if (boosting) S.boost = Math.max(0, S.boost - dt * 26);
  else S.boost = Math.min(100, S.boost + dt * 7);

  const stallSpeed = 26 - S.flaps * 3.5;
  const authority = clamp(S.speed / 46, 0.25, 1.15);
  S.roll = lerp(S.roll, clamp(stickX, -1, 1) * 1.05, dt * 3.2);
  if (S.leveler && Math.abs(stickX) < 0.05) S.roll = lerp(S.roll, 0, dt * 2.4);
  S.pitch = clamp(S.pitch - stickY * dt * 0.85 * authority, -0.62, 0.55);
  if (Math.abs(stickY) < 0.05) S.pitch = lerp(S.pitch, 0.015, dt * 0.55);
  S.yaw += (-Math.sin(S.roll) * 0.62 * authority + rudder * 0.22) * dt *
           clamp(52 / Math.max(S.speed, 20), 0.55, 1.5);

  const drag = 0.0115 + (S.gearDown ? 0.0038 : 0) + S.flaps * 0.0042 +
               Math.abs(S.roll) * 0.0022;
  const thrust = S.throttle * 15.5 + (boosting ? 13 : 0);
  const gravityAlong = -Math.sin(S.pitch) * 9.8;
  S.speed += (thrust - drag * S.speed * S.speed * 0.16 + gravityAlong) * dt;
  S.speed = clamp(S.speed, 0, 118);
  if (S.fuel <= 0) S.throttle = 0;
  S.fuel = Math.max(0, S.fuel - dt * (0.10 + S.throttle * 0.34 + (boosting ? 0.5 : 0)));

  const stalled = S.speed < stallSpeed && !S.onWater;
  if (stalled) {
    S.pitch = lerp(S.pitch, -0.42, dt * 1.6);
    if (S.time - S.stallWarned > 0.9) { S.stallWarned = S.time; sfx.warn(); }
  }
  els.stall.style.display = stalled ? 'block' : 'none';

  const forward = new THREE.Vector3(
    -Math.sin(S.yaw) * Math.cos(S.pitch), Math.sin(S.pitch),
    -Math.cos(S.yaw) * Math.cos(S.pitch));
  const liftSink = stalled ? -7.5 : (S.flaps * 0.55 - Math.abs(S.roll) * 1.5);
  const vel = forward.multiplyScalar(S.speed);
  vel.y += liftSink;
  vel.add(windVector().multiplyScalar(0.55));
  S.vs = lerp(S.vs, vel.y, dt * 5);
  S.pos.addScaledVector(vel, dt);
  S.pos.x = clamp(S.pos.x, -2100, 2100);
  S.pos.z = clamp(S.pos.z, -2100, 2100);
  S.pos.y = Math.min(S.pos.y, 760);

  // surface contact: water is landable on floats, terrain is not
  const ground = terrainHeight(S.pos.x, S.pos.z);
  const surface = Math.max(ground, 0);
  const clearance = S.pos.y - 3.1;
  if (clearance <= surface + 0.4) {
    const onWaterNow = ground < -1.5;
    if (onWaterNow && S.gearDown && S.vs > -6.5 && Math.abs(S.roll) < 0.5 &&
        S.pitch > -0.22 && S.pitch < 0.30) {
      if (!S.onWater) {
        sfx.splash();
        if (S.mission === 'splash' && !S.splashScored) scoreSplash();
        else if (!S.done) showBanner('🌊 SPLASHDOWN',
          'Taxi with W, lift off when the floats unstick', 1.8);
      }
      S.onWater = true;
      S.pos.y = 3.1;
      S.pitch = lerp(S.pitch, 0.03, dt * 4);
      S.roll = lerp(S.roll, 0, dt * 4);
      if (S.speed > 44 && S.throttle > 0.75) {          // unstick and fly
        S.onWater = false; S.pos.y += 1.2; S.pitch = 0.14;
        showBanner('🛫 AIRBORNE', '', 1.1);
      } else if (S.throttle < 0.25) {
        S.speed = Math.max(0, S.speed - dt * 9);
      }
    } else if (onWaterNow && !S.gearDown) {
      crashReset('BELLY-FLOPPED — floats were up');
      return;
    } else if (onWaterNow) {
      crashReset(S.vs <= -6.5 ? 'HARD SPLASH — sink rate' : 'CARTWHEELED ON THE WATER');
      return;
    } else {
      crashReset('TERRAIN STRIKE');
      return;
    }
  } else if (clearance > surface + 6) {
    S.onWater = false;
  }
  checkMissionProgress(dt);
}

function scoreSplash() {
  S.splashScored = true;
  const distZone = Math.hypot(S.pos.x - SPLASH.x, S.pos.z - SPLASH.z);
  const centre = Math.abs(S.pos.x - channelX(S.pos.z));
  const zonePts = clamp(620 - distZone * 4.4, 0, 620);
  const centrePts = clamp(330 - centre * 7, 0, 330);
  const sinkPts = clamp(330 - Math.abs(S.vs) * 78, 0, 330);
  const speedPts = clamp(220 - Math.abs(S.speed * 3.6 - 105) * 2.6, 0, 220);
  S.score = Math.round(zonePts + centrePts + sinkPts + speedPts);
  const verdict = S.score > 1250 ? '🏆 GREASER!' : S.score > 900 ? '✨ SMOOTH SPLASHDOWN'
    : S.score > 550 ? '🌊 DOWN SAFE' : '💦 WET ARRIVAL';
  finishMission(verdict);
  showBanner(verdict,
    `Zone ${Math.round(zonePts)} · centreline ${Math.round(centrePts)} · ` +
    `sink ${Math.round(sinkPts)} · speed ${Math.round(speedPts)} — total ${S.score}`,
    6);
}

function dropSack() {
  if (S.sackState !== 'aboard' || S.done) return;
  S.sackState = 'falling';
  sack.visible = true;
  sack.position.copy(S.pos).y -= 3;
  const forward = new THREE.Vector3(-Math.sin(S.yaw), 0, -Math.cos(S.yaw));
  S.sackVel.copy(forward).multiplyScalar(S.speed * 0.82);
  S.sackVel.y = S.vs * 0.5;
  showBanner('📮 MAIL AWAY', 'Watch the parachute drift…', 1.6);
  beep(660, 0.14, 'triangle', 0.16);
}
function stepSack(dt) {
  if (S.sackState !== 'falling') return;
  const wind = windVector();
  S.sackVel.x = lerp(S.sackVel.x, wind.x * 1.15, dt * 0.85);
  S.sackVel.z = lerp(S.sackVel.z, wind.z * 1.15, dt * 0.85);
  S.sackVel.y = Math.max(S.sackVel.y - dt * 13, -6.2);
  sack.position.addScaledVector(S.sackVel, dt);
  sack.rotation.z = Math.sin(S.time * 1.7) * 0.16;
  sack.rotation.x = Math.cos(S.time * 1.3) * 0.12;
  const ground = Math.max(terrainHeight(sack.position.x, sack.position.z), 0);
  if (sack.position.y - 3.4 <= ground) {
    sack.position.y = ground + 3.4;
    S.sackState = 'landed';
    const dist = Math.hypot(sack.position.x - MAIL_TARGET.x,
                            sack.position.z - MAIL_TARGET.z);
    S.score = Math.round(clamp(1200 - dist * 13, 60, 1200));
    const verdict = dist < 8 ? '🎯 BULLSEYE!' : dist < 18 ? '📮 ON THE RINGS'
      : dist < 40 ? '📬 CLOSE ENOUGH' : '🌲 INTO THE PINES';
    finishMission(verdict);
    showBanner(verdict, `${dist.toFixed(0)} m from the centre — score ${S.score}`, 6);
    sfx.thud();
  }
}

function takePhoto() {
  if (S.done || S.photoIndex >= LANDMARKS.length) return;
  const lm = LANDMARKS[S.photoIndex];
  const toLm = lm.pos.clone().sub(S.pos);
  const dist = toLm.length();
  const forward = new THREE.Vector3(
    -Math.sin(S.yaw) * Math.cos(S.pitch), Math.sin(S.pitch),
    -Math.cos(S.yaw) * Math.cos(S.pitch));
  const alignment = forward.dot(toLm.clone().normalize());
  sfx.shutter();
  if (dist > 560 || alignment < 0.72) {
    showBanner('📷 MISSED FRAME',
      dist > 560 ? `${lm.name} is ${Math.round(dist)} m away — get closer`
                 : `${lm.name} is off-centre — point the reticle at it`, 1.8);
    return;
  }
  const distPts = clamp(520 - dist * 0.85, 60, 520);
  const framePts = clamp((alignment - 0.72) / 0.28, 0, 1) * 300;
  const levelPts = clamp(180 - Math.abs(S.pos.y - lm.pos.y) * 0.9, 0, 180);
  const pts = Math.round(distPts + framePts + levelPts);
  S.score += pts;
  S.photos.push({ name: lm.name, pts, dist: Math.round(dist) });
  S.photoIndex++;
  paintMarkers();
  if (S.photoIndex >= LANDMARKS.length) {
    finishMission('🏆 POSTCARD SET COMPLETE');
  } else {
    showBanner(`📸 ${lm.name} +${pts}`,
      `Next: ${LANDMARKS[S.photoIndex].name} · ${S.photoIndex}/5 framed`, 2.2);
    sfx.gate();
  }
}

function checkMissionProgress(dt) {
  void dt;
  if (S.done) return;
  if (S.mission === 'gates' && S.gateIndex < GATE_ROUTE.length) {
    const gate = GATE_ROUTE[S.gateIndex];
    const dist = S.pos.distanceTo(gate);
    if (dist < 19) {
      const centred = clamp(1 - dist / 19, 0, 1);
      const pts = Math.round(240 + centred * 260);
      S.score += pts;
      S.gateIndex++;
      paintGates();
      if (centred > 0.72) { sfx.centred(); showBanner(`🎯 CENTRED +${pts}`,
        `Gate ${S.gateIndex}/14`, 1.3); }
      else { sfx.gate(); showBanner(`⭕ GATE ${S.gateIndex}/14 +${pts}`, '', 1.1); }
      if (S.gateIndex >= GATE_ROUTE.length) finishMission('🏆 FJORD RUN COMPLETE');
    }
  }
}

// ---------------------------------------------------------------------- HUD
function drawCompass() {
  const g = compassCtx, W = 360, H = 34;
  g.clearRect(0, 0, W, H);
  const heading = ((Math.atan2(-Math.sin(S.yaw), -Math.cos(S.yaw)) * 180 / Math.PI) + 360) % 360;
  // heading: yaw 0 faces north (-z); compass degrees clockwise from north
  const hdg = ((-S.yaw * 180 / Math.PI) % 360 + 360) % 360;
  void heading;
  g.font = 'bold 13px system-ui'; g.textAlign = 'center';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const x = W / 2 + (d - (hdg - Math.round(hdg / 5) * 5)) * 2.4;
    if (deg % 45 === 0) {
      g.fillStyle = deg === 0 ? '#ff8a7a' : '#ffd98a';
      g.fillText(names[deg], x, 15);
      g.fillRect(x - 1, 19, 2, 999);
    } else if (deg % 15 === 0) {
      g.fillStyle = 'rgba(255,248,236,0.75)';
      g.fillRect(x - 1, 21, 2, 7);
    }
  }
  // target bug
  const tp = targetPoint();
  const bearing = ((Math.atan2(tp.x - S.pos.x, -(tp.z - S.pos.z)) * 180 / Math.PI) + 360) % 360;
  let rel = bearing - hdg;
  while (rel > 180) rel -= 360;
  while (rel < -180) rel += 360;
  if (Math.abs(rel) < 72) {
    g.fillStyle = '#ffd23e';
    const x = W / 2 + rel * 2.4;
    g.beginPath(); g.moveTo(x, 33); g.lineTo(x - 6, 24); g.lineTo(x + 6, 24);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(W / 2, 2); g.lineTo(W / 2 - 6, 10); g.lineTo(W / 2 + 6, 10);
  g.closePath(); g.fill();
}
function gauge(g, cx, cy, r, label, frac, text, colour) {
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = '#101c28'; g.fill();
  g.lineWidth = 2.5; g.strokeStyle = '#c9a45c'; g.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    g.lineTo(cx + Math.cos(a) * (r - (i % 5 === 0 ? 9 : 6)),
             cy + Math.sin(a) * (r - (i % 5 === 0 ? 9 : 6)));
    g.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    g.strokeStyle = '#fff8ec'; g.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  g.beginPath(); g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
  g.lineWidth = 3.2; g.strokeStyle = colour; g.stroke();
  g.beginPath(); g.arc(cx, cy, 3.6, 0, Math.PI * 2);
  g.fillStyle = '#ffd98a'; g.fill();
  g.font = 'bold 9px system-ui'; g.textAlign = 'center'; g.fillStyle = '#bfe3ff';
  g.fillText(label, cx, cy + r - 5);
  g.font = 'bold 11px system-ui'; g.fillStyle = '#ffffff';
  g.fillText(text, cx, cy + 13);
}
function drawPanel() {
  const g = panelCtx;
  g.clearRect(0, 0, 252, 92);
  gauge(g, 34, 44, 31, 'KM/H', S.speed * 3.6 / 340, String(Math.round(S.speed * 3.6)), '#ffd23e');
  gauge(g, 96, 44, 31, 'ALT M', S.pos.y / 700, String(Math.round(S.pos.y)), '#7ee8fa');
  // attitude ball
  const cx = 158, cy = 44, r = 31;
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.translate(cx, cy); g.rotate(S.roll);
  const pitchPx = S.pitch * 46;
  g.fillStyle = '#3d7ab8'; g.fillRect(-r - 6, -r - 6 + pitchPx, (r + 6) * 2, r + 6);
  g.fillStyle = '#7a5a34'; g.fillRect(-r - 6, pitchPx, (r + 6) * 2, r + 6);
  g.fillStyle = '#ffffff'; g.fillRect(-r - 6, pitchPx - 1.2, (r + 6) * 2, 2.4);
  g.restore();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
  g.lineWidth = 2.5; g.strokeStyle = '#c9a45c'; g.stroke();
  g.strokeStyle = '#ffd23e'; g.lineWidth = 3.4;
  g.beginPath();
  g.moveTo(cx - 17, cy); g.lineTo(cx - 6, cy); g.lineTo(cx, cy + 5);
  g.lineTo(cx + 6, cy); g.lineTo(cx + 17, cy); g.stroke();
  g.font = 'bold 9px system-ui'; g.textAlign = 'center'; g.fillStyle = '#bfe3ff';
  g.fillText('ATTITUDE', cx, cy + r - 5);
  gauge(g, 220, 44, 31, 'RPM', 0.18 + S.throttle * 0.78,
    String(Math.round(600 + S.throttle * 1900)), '#ff9d4d');
}
// minimap terrain dots, sampled once
const mapDots = [];
for (let gz = -1400; gz <= 1400; gz += 70)
  for (let gx = -1400; gx <= 1400; gx += 70)
    mapDots.push([gx, gz, terrainHeight(gx, gz)]);
function drawMinimap() {
  const g = mapCtx, W = 150, scale = W / 2050;
  const px = (x) => W / 2 + x * scale, pz = (z) => W / 2 + z * scale;
  g.clearRect(0, 0, W, W);
  g.fillStyle = '#14586e'; g.fillRect(0, 0, W, W);
  for (const [x, z, h] of mapDots) {
    if (h < 1) continue;
    g.fillStyle = h > 280 ? '#eef3f8' : h > 150 ? '#6b7a72' : '#2e5d3a';
    g.fillRect(px(x) - 1.8, pz(z) - 1.8, 3.6, 3.6);
  }
  g.fillStyle = '#ffd98a';
  g.beginPath(); g.arc(px(VILLAGE.x), pz(VILLAGE.z), 3, 0, Math.PI * 2); g.fill();
  const tp = targetPoint();
  g.strokeStyle = '#ffd23e'; g.lineWidth = 2;
  g.beginPath(); g.arc(px(tp.x), pz(tp.z), 5.5, 0, Math.PI * 2); g.stroke();
  g.save();
  g.translate(px(S.pos.x), pz(S.pos.z));
  g.rotate(Math.atan2(-Math.sin(S.yaw), Math.cos(S.yaw)) + Math.PI);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(0, -6); g.lineTo(-4, 5); g.lineTo(0, 2.4); g.lineTo(4, 5);
  g.closePath(); g.fill();
  g.restore();
  g.fillStyle = '#bfe3ff'; g.font = 'bold 10px system-ui'; g.textAlign = 'center';
  g.fillText('N', W / 2, 11);
}
function updateHud() {
  const hdg = ((-S.yaw * 180 / Math.PI) % 360 + 360) % 360;
  els.altVal.textContent = String(Math.max(0, Math.round(S.pos.y)));
  els.spdVal.textContent = String(Math.round(S.speed * 3.6));
  els.hdgVal.textContent = String(Math.round(hdg)).padStart(3, '0') + '°';
  els.vsVal.textContent = (S.vs >= 0 ? '+' : '') + S.vs.toFixed(1);
  els.scoreVal.textContent = S.score.toLocaleString();
  els.timeVal.textContent = '⏱ ' + fmtTime(S.time);
  const w = windVector();
  const wDeg = ((Math.atan2(w.x, -w.z) * 180 / Math.PI) + 360) % 360;
  els.windVal.textContent = `WIND ${String(Math.round(wDeg)).padStart(3, '0')}° ` +
    `${Math.round(w.length() * 1.94)} KT`;
  els.gearLbl.textContent = S.gearDown ? 'FLOATS DOWN' : 'FLOATS UP';
  els.gearLbl.style.color = S.gearDown ? '#9fe8b0' : '#ffb3a0';
  els.flapLbl.textContent = 'FLAPS ' + ['UP', 'T/O', 'LAND'][S.flaps];
  const bar = (fill, pct, v) => { fill.style.width = v + '%';
    pct.textContent = Math.round(v) + '%'; };
  bar(els.thrFill, els.thrPct, S.throttle * 100);
  bar(els.boostFill, els.boostPct, S.boost);
  bar(els.fuelFill, els.fuelPct, S.fuel);
  bar(els.hullFill, els.hullPct, S.hull);
  const tp = targetPoint();
  const dist = Math.round(S.pos.distanceTo(tp));
  els.distChip.textContent = dist >= 1000 ? (dist / 1000).toFixed(2) + ' km' : dist + ' m';
  els.ringChip.textContent =
    S.mission === 'gates' ? `GATE ${Math.min(S.gateIndex + 1, 14)}/14` :
    S.mission === 'photo' ? `📸 ${S.photoIndex}/5 · ${LANDMARKS[Math.min(S.photoIndex, 4)].name}` :
    S.mission === 'mail' ? (S.sackState === 'aboard' ? '📮 SACK ABOARD'
      : S.sackState === 'falling' ? '🪂 SACK AWAY' : '📬 DELIVERED') :
    (S.splashScored ? '🌊 SCORED' : 'BUOY LANE');
  drawCompass(); drawPanel(); drawMinimap();
  // projected target marker
  const proj = tp.clone().project(camera);
  const behind = proj.z > 1;
  if (behind || S.mode === 'menu') {
    els.targetMark.style.display = 'none';
    els.targetLbl.style.display = 'none';
  } else {
    const x = (proj.x * 0.5 + 0.5) * innerWidth;
    const y = (-proj.y * 0.5 + 0.5) * innerHeight;
    els.targetMark.style.display = 'block';
    els.targetLbl.style.display = 'block';
    els.targetMark.style.left = clamp(x, 30, innerWidth - 30) + 'px';
    els.targetMark.style.top = clamp(y, 30, innerHeight - 30) + 'px';
    els.targetLbl.style.left = clamp(x, 50, innerWidth - 50) + 'px';
    els.targetLbl.style.top = (clamp(y, 30, innerHeight - 30) + 30) + 'px';
    els.targetLbl.textContent = dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : dist + ' m';
  }
  if (performance.now() / 1000 > S.bannerUntil) els.banner.style.opacity = '0';
}

// --------------------------------------------------------- visuals per frame
function updateAircraftVisual(dt, t) {
  plane.position.copy(S.pos);
  plane.rotation.order = 'YXZ';
  plane.rotation.y = S.yaw;
  plane.rotation.x = -S.pitch;
  plane.rotation.z = S.roll;
  const rpm = 4 + S.throttle * 46;
  propBlades.rotation.z -= dt * rpm;
  propDisc.material.opacity = 0.05 + S.throttle * 0.15;
  aileronL.rotation.x = S.roll * 0.5;
  aileronR.rotation.x = -S.roll * 0.5;
  flapL.rotation.x = flapR.rotation.x = S.flaps * 0.32;
  elevatorMesh.rotation.x = -S.pitch * 0.7;
  rudderMesh.rotation.y = ((keys['q'] ? -1 : 0) + (keys['e'] ? 1 : 0)) * 0.4;
  floatGrp.position.y = lerp(floatGrp.position.y, S.gearDown ? 0 : 1.15, dt * 2.4);
  strobe.material.color.setScalar((t % 1.1) < 0.07 ? 1 : 0.12);
  navL.material.color.setHex((t % 1.6) < 0.9 ? 0xff3b30 : 0x7a1a14);
  navR.material.color.setHex((t % 1.6) < 0.9 ? 0x30e05a : 0x14632c);
  // sun shadow frustum follows the plane
  sun.position.copy(S.pos).addScaledVector(SUN_DIR, 1500);
  sun.target.position.copy(S.pos);
  // contrail while boosting or pulling hard
  const making = (keys['shift'] && S.boost > 0) || Math.abs(S.roll) > 0.82;
  if (making && S.mode === 'flying') {
    trailPts.push(S.pos.clone().add(new THREE.Vector3(0, 0.4, 0)));
    if (trailPts.length > TRAIL_N) trailPts.shift();
  } else if (trailPts.length) trailPts.shift();
  const arr = trailGeo.attributes.position.array;
  trailPts.forEach((p, i) => { arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; });
  trailGeo.setDrawRange(0, trailPts.length);
  trailGeo.attributes.position.needsUpdate = true;
  trail.material.opacity = lerp(trail.material.opacity, making ? 0.65 : 0.25, dt * 3);
}
const camPos = new THREE.Vector3(channelX(1250), 150, 1250);
function updateCamera(dt, t) {
  if (S.mode === 'menu') {
    const a = t * 0.045;
    camera.position.set(channelX(300) + Math.sin(a) * 620, 215 + Math.sin(t * 0.1) * 26,
      300 + Math.cos(a) * 620);
    camera.lookAt(channelX(150), 60, 150);
    // parked hero plane drifting over the village for the menu backdrop
    S.pos.set(channelX(300) + Math.sin(t * 0.16) * 210, 128 + Math.sin(t * 0.5) * 7,
      300 + Math.cos(t * 0.16) * 210);
    S.yaw = Math.atan2(-Math.cos(t * 0.16), Math.sin(t * 0.16)) + Math.PI / 2;
    S.roll = 0.38; S.pitch = 0.02; S.speed = 54; S.throttle = 0.6;
    return;
  }
  const back = new THREE.Vector3(Math.sin(S.yaw), 0, Math.cos(S.yaw));
  const right = new THREE.Vector3(Math.cos(S.yaw), 0, -Math.sin(S.yaw));
  propBlades.visible = true; propDisc.visible = true;
  if (S.cameraMode === 0) {                                   // chase
    const want = S.pos.clone().addScaledVector(back, 30)
      .add(new THREE.Vector3(0, 9.5 - S.pitch * 7, 0));
    camPos.lerp(want, 1 - Math.exp(-dt * 4.2));
    camera.position.copy(camPos);
    camera.up.set(Math.sin(S.roll) * 0.35, 1, 0).normalize();
    camera.lookAt(S.pos.clone().addScaledVector(back, -46)
      .add(new THREE.Vector3(0, 2.5, 0)));
  } else if (S.cameraMode === 1) {                            // cockpit
    camera.up.set(0, 1, 0);
    propBlades.visible = false; propDisc.visible = false;
    camera.position.copy(S.pos).add(new THREE.Vector3(0, 2.15, 0))
      .addScaledVector(back, -2.7).addScaledVector(right, 0.55);
    const look = S.pos.clone().addScaledVector(back, -120);
    look.y += Math.tan(S.pitch) * 120 + 3;
    camera.lookAt(look);
    camera.rotateZ(S.roll * 0.92);
  } else {                                                    // wing
    camera.up.set(0, 1, 0);
    camera.position.copy(S.pos).addScaledVector(right, -8.6)
      .add(new THREE.Vector3(0, 2.6, 0)).addScaledVector(back, 4.5);
    camera.lookAt(S.pos.clone().addScaledVector(back, -30)
      .add(new THREE.Vector3(0, -1, 0)));
  }
}
function animateWorld(dt, t) {
  auroraMat.uniforms.t.value = t;
  fallsTex.offset.y -= dt * 0.55;
  lightBeam.rotation.y = t * 0.55;
  const mist = scene.getObjectByName('mist');
  if (mist) { const s = 1 + Math.sin(t * 1.3) * 0.09; mist.scale.set(s, 0.42 * s, s); }
  const sparkle = scene.getObjectByName('sparkle');
  if (sparkle) sparkle.material.opacity = 0.4 + Math.sin(t * 2.2) * 0.18;
  for (const cloud of clouds) {
    cloud.position.x += cloud.userData.drift * dt;
    if (cloud.position.x > 2200) cloud.position.x = -2200;
  }
  for (const boat of boats) {
    const u = boat.userData;
    boat.position.y = Math.sin(t * 0.9 + u.phase) * 0.35;
    boat.rotation.z = Math.sin(t * 0.7 + u.phase) * 0.045;
    boat.position.x += Math.sin(u.heading) * u.drift * dt;
    boat.position.z += Math.cos(u.heading) * u.drift * dt;
    if (Math.abs(boat.position.z) > 1500) u.heading += Math.PI;
  }
  for (const flock of birds) {
    const u = flock.userData, a = t * u.speed + u.phase;
    flock.position.set(u.cx + Math.cos(a) * u.r, u.h + Math.sin(t * 0.4 + u.phase) * 9,
      u.cz + Math.sin(a) * u.r);
    flock.rotation.y = -a;
    flock.children.forEach((bird) => {
      bird.scale.y = 0.4 + Math.abs(Math.sin(t * 7 + bird.userData.phase)) * 1.5;
    });
  }
  buoyGrp.children.forEach((buoy) => {
    if (buoy.userData.phase !== undefined) {
      buoy.position.y = Math.sin(t * 1.1 + buoy.userData.phase) * 0.4;
      buoy.rotation.x = Math.sin(t * 0.8 + buoy.userData.phase) * 0.07;
    }
  });
  gateMeshes.forEach((gate, i) => {
    if (S.mission === 'gates' && i === S.gateIndex)
      gate.scale.setScalar(1.06 + Math.sin(t * 4) * 0.035);
  });
  markerMeshes.forEach((marker) => {
    if (marker.visible) {
      marker.rotation.y = t * 0.9;
      marker.position.y += Math.sin(t * 2.4) * dt * 2.2;
    }
  });
  const w = windVector();
  windsock.rotation.y = Math.atan2(w.x, w.z) + Math.PI / 2;
  windsock.rotation.z = Math.PI / 2 - clamp(w.length() / 26, 0, 0.5);
  if (audioCtx && engineGain) {
    const target = muted || S.mode === 'menu' ? 0 : 0.028 + S.throttle * 0.075;
    engineGain.gain.value = lerp(engineGain.gain.value, target, dt * 4);
    engineOsc.frequency.value = 52 + S.throttle * 74 + S.speed * 0.14;
    windGain.gain.value = muted || S.mode === 'menu' ? 0
      : clamp((S.speed - 30) / 900, 0, 0.075);
  }
}

// ------------------------------------------------------- screenshot staging
function stageShot(name) {
  els.menu.style.display = 'none';
  if (name === 'cover') {
    resetFlight('gates');
    S.gateIndex = 8; S.score = 2830; S.time = 86;
    S.pos.set(channelX(-40) + 14, 54, -40);
    S.yaw = 0.05; S.pitch = 0.02; S.roll = -0.30; S.speed = 63;
    S.throttle = 0.78; S.cameraMode = 0;
    keys['shift'] = true;
    showBanner('⭕ GATE 8/14 +430', 'Under the span bridge — thread it', 999);
  } else if (name === 'cockpit') {
    resetFlight('photo');
    S.photoIndex = 2; S.score = 1680; S.time = 96;
    S.pos.set(VILLAGE.x - 235, 118, VILLAGE.z + 265);
    const lm = LANDMARKS[2].pos;
    S.yaw = Math.atan2(-(lm.x - S.pos.x), -(lm.z - S.pos.z));
    S.pitch = -0.04; S.roll = 0.16; S.speed = 51; S.throttle = 0.58;
    S.cameraMode = 1;
    showBanner('📸 Span Bridge +640', 'Next: Village Church · 2/5 framed', 999);
  } else if (name === 'splash') {
    resetFlight('splash');
    S.score = 0; S.time = 58;
    S.pos.set(channelX(SPLASH.z + 235) + 7, 26, SPLASH.z + 235);
    S.yaw = 0; S.pitch = -0.055; S.roll = 0.05; S.speed = 39;
    S.throttle = 0.30; S.flaps = 2; S.gearDown = true; S.cameraMode = 0;
    showBanner('🌊 FINAL — BUOY LANE', 'Floats down · flaps LAND · grease it', 999);
  } else if (name === 'mail') {
    resetFlight('mail');
    S.score = 0; S.time = 47;
    S.pos.set(MAIL_TARGET.x - 190, MAIL_TARGET.y + 92, MAIL_TARGET.z + 205);
    S.yaw = Math.atan2(-(MAIL_TARGET.x - S.pos.x), -(MAIL_TARGET.z - S.pos.z));
    S.pitch = -0.02; S.roll = -0.22; S.speed = 49; S.throttle = 0.55;
    S.cameraMode = 0;
    dropSack();
    sack.position.set(S.pos.x + 26, S.pos.y - 24, S.pos.z - 30);
    showBanner('📮 MAIL AWAY', 'Watch the parachute drift…', 999);
  }
  paintGates(); paintMarkers();
  camPos.copy(S.pos).add(new THREE.Vector3(Math.sin(S.yaw) * 30, 9.5, Math.cos(S.yaw) * 30));
}
const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) stageShot(shotParam);
else { paintGates(); }

// ---------------------------------------------------------------- main loop
let lastMs = performance.now();
let frameCount = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  const dt = clamp((nowMs - lastMs) / 1000, 0, 0.05);
  lastMs = nowMs;
  const t = nowMs / 1000;
  frameCount++;
  if (shotParam && frameCount > 36) window.__shotReady = true;
  if (S.mode === 'flying' && !S.paused && !shotParam) {
    S.time += dt;
    stepFlight(dt);
    stepSack(dt);
  }
  updateCamera(dt, t);
  updateAircraftVisual(dt, t);
  animateWorld(dt, t);
  updateHud();
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// small handle for automated play-tests (state snapshot + mission control)
window.__solstice = {
  state: () => ({ mode: S.mode, mission: S.mission, score: S.score, time: S.time,
    pos: S.pos.toArray(), speed: S.speed, yaw: S.yaw, pitch: S.pitch,
    gateIndex: S.gateIndex, photoIndex: S.photoIndex, sackState: S.sackState,
    done: S.done, onWater: S.onWater, hull: S.hull, cameraMode: S.cameraMode }),
  startMission, stageShot,
  teleport: (x, y, z, yaw) => { S.pos.set(x, y, z); if (yaw !== undefined) S.yaw = yaw; },
  gates: () => GATE_ROUTE.map((g) => g.toArray()),
  landmarks: () => LANDMARKS.map((l) => ({ name: l.name, pos: l.pos.toArray() })),
  mailTarget: () => MAIL_TARGET.toArray(),
  splash: () => [SPLASH.x, SPLASH.z],
  dropSack, takePhoto,
  setThrottle: (v) => { S.throttle = v; },
};
