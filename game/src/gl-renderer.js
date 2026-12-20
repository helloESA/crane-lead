// Custom WebGL renderer: dawn sky dome, patchwork delta terrain, pedal
// glider, volumetric cranes, formation gates and slipstream ribbons.
// No engine, no library. Flat-shaded triangle soup with fog.

const VERT = `
attribute vec3 aPos; attribute vec3 aCol; attribute vec3 aNor;
uniform mat4 uMVP; uniform vec3 uCam;
varying vec3 vCol; varying vec3 vNor; varying float vDist;
void main(){ vCol=aCol; vNor=aNor; vDist=distance(aPos,uCam);
  gl_Position=uMVP*vec4(aPos,1.0); }`;
const FRAG = `
precision mediump float;
varying vec3 vCol; varying vec3 vNor; varying float vDist;
uniform vec3 uSky; uniform float uFog; uniform float uAlpha; uniform float uLit;
void main(){ vec3 n=normalize(vNor);
  float diff=max(dot(n,normalize(vec3(0.45,0.75,0.35))),0.0);
  float hemi=0.5+0.5*n.y;
  vec3 lit=vCol*(0.46+0.58*diff)+vCol*vec3(0.16,0.13,0.08)*hemi
           +vec3(0.10,0.06,0.02)*max(n.y,0.0);
  vec3 col=mix(vCol,lit,uLit);
  float f=1.0-exp(-uFog*vDist);
  gl_FragColor=vec4(mix(col,uSky,clamp(f,0.0,0.92)),uAlpha); }`;

function mat4Mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
function perspective(fov, asp, near, far) {
  const t = 1 / Math.tan(fov / 2), o = new Float32Array(16);
  o[0] = t / asp; o[5] = t; o[10] = (far + near) / (near - far); o[11] = -1;
  o[14] = 2 * far * near / (near - far);
  return o;
}
function lookAt(eye, at, up) {
  const z = norm(sub(eye, at)), x = norm(cross(up, z)), y = cross(z, x);
  const o = new Float32Array(16);
  o[0] = x[0]; o[1] = y[0]; o[2] = z[0];
  o[4] = x[1]; o[5] = y[1]; o[6] = z[1];
  o[8] = x[2]; o[9] = y[2]; o[10] = z[2];
  o[12] = -dot(x, eye); o[13] = -dot(y, eye); o[14] = -dot(z, eye); o[15] = 1;
  return o;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

// Triangle soup builder with flat-shaded face normals.
class Mesh {
  constructor() { this.v = []; }
  tri(a, b, c, col) {
    const n = norm(cross(sub(b, a), sub(c, a)));
    for (const p of [a, b, c]) this.v.push(p[0], p[1], p[2], col[0], col[1], col[2], n[0], n[1], n[2]);
  }
  triC(a, b, c, ca, cb, cc) { // per-vertex colours, for sky gradient
    const n = norm(cross(sub(b, a), sub(c, a)));
    const pts = [[a, ca], [b, cb], [c, cc]];
    for (const [p, col] of pts) this.v.push(p[0], p[1], p[2], col[0], col[1], col[2], n[0], n[1], n[2]);
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  quadC(a, b, c, d, ca, cb, cc, cd) { this.triC(a, b, c, ca, cb, cc); this.triC(a, c, d, ca, cc, cd); }
  box(cx, cy, cz, sx, sy, sz, col, yaw = 0, pitch = 0, roll = 0) {
    const pts = [];
    for (const [x, y, z] of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]) {
      let p = [x * sx / 2, y * sy / 2, z * sz / 2];
      p = rotX(p, pitch); p = rotZ(p, roll); p = rotY(p, yaw);
      pts.push([cx + p[0], cy + p[1], cz + p[2]]);
    }
    const faces = [[3,2,1,0],[6,7,4,5],[7,3,0,4],[2,6,5,1],[7,6,2,3],[0,1,5,4]];
    const shades = [0.82, 0.94, 0.88, 1.0, 1.08, 0.7];
    faces.forEach((f, i) => this.quad(pts[f[0]], pts[f[1]], pts[f[2]], pts[f[3]], col.map(c => Math.min(1, c * shades[i]))));
  }
  cone(cx, cy, cz, r, h, col, seg = 7) {
    for (let i = 0; i < seg; i++) {
      const a1 = i / seg * 6.283, a2 = (i + 1) / seg * 6.283;
      const shade = 0.82 + 0.28 * Math.abs(Math.sin(a1 + 0.7));
      this.tri([cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r],
               [cx + Math.cos(a2) * r, cy, cz + Math.sin(a2) * r],
               [cx, cy + h, cz], col.map(c => Math.min(1, c * shade)));
    }
  }
  // Squashed sphere: cloud puffs, crane bodies, tree canopies.
  ball(cx, cy, cz, rx, ry, rz, col, seg = 9, rings = 5) {
    const P = (a, b) => [cx + Math.cos(a) * Math.cos(b) * rx,
                         cy + Math.sin(b) * ry,
                         cz + Math.sin(a) * Math.cos(b) * rz];
    for (let i = 0; i < seg; i++) {
      const a1 = i / seg * 6.283, a2 = (i + 1) / seg * 6.283;
      for (let j = 0; j < rings; j++) {
        const b1 = -1.35 + j / rings * 2.7, b2 = -1.35 + (j + 1) / rings * 2.7;
        const shade = 0.86 + 0.2 * Math.sin(b2);
        this.quad(P(a1, b1), P(a2, b1), P(a2, b2), P(a1, b2),
          col.map(c => Math.min(1, c * shade)));
      }
    }
  }
  // Tapered tube between two points: necks, legs, struts, beaks.
  tube(a, b, r1, r2, col, seg = 6) {
    const axis = norm(sub(b, a));
    const side = norm(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const up = cross(side, axis);
    for (let i = 0; i < seg; i++) {
      const t1 = i / seg * 6.283, t2 = (i + 1) / seg * 6.283;
      const off = (t, r) => [ (side[0] * Math.cos(t) + up[0] * Math.sin(t)) * r,
                              (side[1] * Math.cos(t) + up[1] * Math.sin(t)) * r,
                              (side[2] * Math.cos(t) + up[2] * Math.sin(t)) * r ];
      const o1 = off(t1, r1), o2 = off(t2, r1), o3 = off(t2, r2), o4 = off(t1, r2);
      this.quad([a[0]+o1[0], a[1]+o1[1], a[2]+o1[2]], [a[0]+o2[0], a[1]+o2[1], a[2]+o2[2]],
                [b[0]+o3[0], b[1]+o3[1], b[2]+o3[2]], [b[0]+o4[0], b[1]+o4[1], b[2]+o4[2]], col);
    }
  }
  disc(cx, cy, cz, rx, rz, col, seg = 14) { // flat ground shadow / pond
    for (let i = 0; i < seg; i++) {
      const a1 = i / seg * 6.283, a2 = (i + 1) / seg * 6.283;
      this.tri([cx, cy, cz],
        [cx + Math.cos(a1) * rx, cy, cz + Math.sin(a1) * rz],
        [cx + Math.cos(a2) * rx, cy, cz + Math.sin(a2) * rz], col);
    }
  }
  ring(cx, cy, cz, R, tube, colA, colB) {
    const seg = 40, tseg = 8;
    for (let i = 0; i < seg; i++) {
      const a1 = i / seg * 6.283, a2 = (i + 1) / seg * 6.283;
      const col = (i >> 2) % 2 ? colA : colB;
      for (let j = 0; j < tseg; j++) {
        const b1 = j / tseg * 6.283, b2 = (j + 1) / tseg * 6.283;
        const P = (a, b) => [cx + Math.cos(a) * (R + Math.cos(b) * tube),
                             cy + Math.sin(a) * (R + Math.cos(b) * tube),
                             cz + Math.sin(b) * tube];
        this.quad(P(a1, b1), P(a2, b1), P(a2, b2), P(a1, b2), col);
      }
    }
  }
}
function rotX(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; }
function rotY(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }
function rotZ(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; }

const C = {
  grass: hex('#679763'), grass2: hex('#7fae5f'), paddy: hex('#93c572'), paddyWet: hex('#6fb7a5'),
  reed: hex('#7fb069'), reedDark: hex('#588157'), teal: hex('#386641'), river: hex('#2a9d8f'),
  riverLight: hex('#57c4b8'), sand: hex('#e9d8a6'), wood: hex('#9c6644'), darkWood: hex('#5f4632'),
  canvas: hex('#fff3d6'), canvasShade: hex('#e9d8a6'), white: hex('#f8f9fa'), grey: hex('#adb5bd'),
  wingGrey: hex('#dfe6ec'), black: hex('#343a40'), red: hex('#b30f22'), amber: hex('#ffb703'),
  mint: hex('#3ee6b0'), brass: hex('#c9973f'), skin: hex('#ffd6a5'),
  shadow: hex('#2d4a32'), cloud: hex('#ffffff'), cloudShade: hex('#f7ead2'),
};

// Dawn sky dome with gradient and a low sun, centred on the camera.
function buildSky(m, eye, leg) {
  const R = 1900, seg = 28;
  const horizon = mixc(hex('#f7e7c3'), leg.sky, 0.35);
  const mid = mixc(hex('#bfe6ef'), leg.sky, 0.55);
  const zenith = mixc(hex('#5db9d6'), leg.sky, 0.45);
  const bands = [[-0.06, horizon], [0.10, horizon], [0.34, mid], [0.85, zenith]];
  for (let i = 0; i < seg; i++) {
    const a1 = i / seg * 6.283, a2 = (i + 1) / seg * 6.283;
    for (let j = 0; j < bands.length - 1; j++) {
      const [h1, c1] = bands[j], [h2, c2] = bands[j + 1];
      const P = (a, h) => [eye[0] + Math.cos(a) * R, eye[1] + h * R, eye[2] + Math.sin(a) * R];
      m.quadC(P(a1, h1), P(a2, h1), P(a2, h2), P(a1, h2), c1, c1, c2, c2);
    }
  }
  // Sun disc + halo, low in the east the flock flies toward.
  const sunDir = norm([0.40, 0.22, -0.89]);
  const sc = [eye[0] + sunDir[0] * R * 0.96, eye[1] + sunDir[1] * R * 0.96, eye[2] + sunDir[2] * R * 0.96];
  const side = norm(cross(sunDir, [0, 1, 0])), up = cross(side, sunDir);
  for (const [r, col] of [[210, hex('#ffe9b8')], [120, hex('#fff3c4')], [74, hex('#fffbe8')]]) {
    for (let i = 0; i < 20; i++) {
      const a1 = i / 20 * 6.283, a2 = (i + 1) / 20 * 6.283;
      const P = a => [sc[0] + (side[0] * Math.cos(a) + up[0] * Math.sin(a)) * r,
                      sc[1] + (side[1] * Math.cos(a) + up[1] * Math.sin(a)) * r,
                      sc[2] + (side[2] * Math.cos(a) + up[2] * Math.sin(a)) * r];
      m.tri(sc, P(a1), P(a2), col);
    }
  }
}

function riverCentre(z) { return Math.sin(z * 0.004) * 60 + Math.sin(z * 0.0013) * 40; }
function terrainHeight(x, z) {
  const river = Math.exp(-Math.pow((x - riverCentre(z)) / 58, 2));
  const rolling = (Math.sin(x * 0.011) + Math.cos(z * 0.008)) * 6 + Math.abs(x) * 0.045;
  return Math.max(0, rolling - river * 10);
}

const FIELD_COLOURS = [C.grass, C.grass2, C.paddy, C.reed, C.paddyWet, hex('#a9c46b'), hex('#5d8f5a')];

function buildTerrain(m, focusZ) {
  const step = 26, x0 = -416, x1 = 416, z0 = focusZ + 180, z1 = focusZ - 1550;
  for (let x = x0; x < x1; x += step) for (let z = z0; z > z1; z -= step) {
    const P = (px, pz) => [px, terrainHeight(px, pz), pz];
    const cx = x + step / 2, cz = z - step / 2;
    const riverDist = Math.abs(cx - riverCentre(cz));
    let col;
    if (riverDist < 34) col = riverDist < 17 ? C.riverLight : C.river;
    else if (riverDist < 48) col = C.sand;
    else {
      // Patchwork fields: colour by field block, not by cell checker.
      const bx = Math.floor((x - x0) / (step * 3)), bz = Math.floor((z0 - z) / (step * 2));
      const h = hash(bx, bz);
      col = FIELD_COLOURS[Math.floor(h * FIELD_COLOURS.length)];
      const vary = 0.94 + hash(cx, cz) * 0.12;
      col = col.map(c => Math.min(1, c * vary));
      if (h > 0.93) col = C.paddyWet; // flooded paddy catching the sky
    }
    m.quad(P(x, z), P(x + step, z), P(x + step, z - step), P(x, z - step), col);
  }
  // Reed beds hugging the river banks.
  for (let i = 0; i < 190; i++) {
    const z = focusZ + 120 - ((i * 149) % 1450);
    const side = i % 2 ? 1 : -1;
    const x = riverCentre(z) + side * (40 + hash(i, 7) * 26);
    const y = terrainHeight(x, z);
    m.cone(x, y, z, 2.4 + hash(i, 3) * 1.6, 6 + hash(i, 5) * 6, i % 3 ? C.reed : C.reedDark, 5);
  }
  // Tree clusters: trunk, layered canopy balls, occasional dead snag.
  for (let i = 0; i < 90; i++) {
    const gx = Math.sin(i * 127.1) * 350, gz = focusZ + 110 - ((i * 173) % 1420);
    if (Math.abs(gx - riverCentre(gz)) < 55) continue;
    const trees = 2 + (i % 3);
    for (let k = 0; k < trees; k++) {
      const x = gx + (hash(i, k) - 0.5) * 22, z = gz + (hash(k, i) - 0.5) * 22;
      const y = terrainHeight(x, z), s = 0.8 + hash(i + k, 9) * 0.7;
      m.box(x, y + 3.2 * s, z, 1.3, 6.4 * s, 1.3, C.darkWood);
      m.ball(x, y + (8.5 + hash(k, 4) * 2) * s, z, 5.6 * s, 4.4 * s, 5.6 * s,
             k % 2 ? C.teal : C.reedDark, 8, 4);
      m.ball(x + 2.6 * s, y + 6.8 * s, z + 1.5, 3.6 * s, 2.9 * s, 3.6 * s, C.reed, 7, 4);
    }
  }
  // Layered mountain ridges, far and near, with snow-kissed crests.
  for (const [dist, base, peak, col, snow] of [
    [640, -20, 300, hex('#7d9bb8'), false],
    [500, -16, 215, hex('#5b8e7d'), false],
    [392, -10, 130, hex('#4a7a63'), false],
  ]) {
    for (const side of [-1, 1]) {
      let prev = null;
      for (let i = 0; i <= 22; i++) {
        const z = focusZ + 260 - i * 86;
        const hgt = base + peak * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + side * 2 + dist)));
        const x = side * (dist + Math.sin(i * 0.9 + side) * 46);
        const crest = [x, hgt, z], foot = [side * (dist - 150), -6, z];
        if (prev) {
          m.quad(prev.foot, foot, crest, prev.crest,
            col.map(c => Math.min(1, c * (0.9 + hash(i, side) * 0.22))));
          if (snow) m.tri(
            [crest[0], crest[1] - peak * 0.16, crest[2] - 20],
            [crest[0], crest[1] - peak * 0.16, crest[2] + 20], crest, C.white);
        }
        prev = { crest, foot };
      }
    }
  }
}

// Puffy volumetric clouds: clustered squashed spheres, cream-lit tops.
function buildClouds(m, focusZ, t) {
  for (let i = 0; i < 15; i++) {
    const x = Math.sin(i * 91.7) * 460 + Math.sin(t * 0.02 + i) * 8;
    const z = focusZ - ((i * 211) % 1350) + 60;
    const y = 215 + (i % 4) * 24, s = 0.7 + hash(i, 2) * 0.75;
    m.ball(x, y, z, 44 * s, 13 * s, 24 * s, C.cloudShade, 9, 4);
    m.ball(x - 26 * s, y + 7 * s, z + 4, 30 * s, 12 * s, 20 * s, C.cloud, 9, 4);
    m.ball(x + 24 * s, y + 9 * s, z - 3, 34 * s, 14 * s, 22 * s, C.cloud, 9, 4);
    m.ball(x + 2, y + 15 * s, z, 26 * s, 12 * s, 19 * s, hex('#ffffff'), 9, 4);
  }
}

function buildGlider(m, f, t) {
  const p = [f.pos.x, f.pos.y, f.pos.z];
  const local = q => {
    let v = rotX(q, -f.pitch); v = rotZ(v, -f.roll); v = rotY(v, -f.yaw);
    return [p[0] + v[0], p[1] + v[1], p[2] + v[2]];
  };
  const box = (c, s, col, pitch = 0, roll = 0) => {
    const pts = [];
    for (const [x, y, z] of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]) {
      let q = [x * s[0] / 2, y * s[1] / 2, z * s[2] / 2];
      q = rotX(q, pitch); q = rotZ(q, roll);
      pts.push(local([c[0] + q[0], c[1] + q[1], c[2] + q[2]]));
    }
    [[3,2,1,0],[6,7,4,5],[7,3,0,4],[2,6,5,1],[7,6,2,3],[0,1,5,4]]
      .forEach(face => m.quad(pts[face[0]], pts[face[1]], pts[face[2]], pts[face[3]], col));
  };
  const tube = (a, b, r1, r2, col) => m.tube(local(a), local(b), r1, r2, col, 6);
  // Canvas wing in two-tone panels with rib lines and red tips.
  for (let i = 0; i < 8; i++) {
    const x = -13.1 + i * 3.75;
    box([x, 1.7 + Math.abs(x) * 0.045, 0], [3.8, 0.55, 5.6],
        i % 2 ? C.canvas : C.canvasShade, 0, Math.sign(x) * 0.045);
  }
  for (let i = 0; i < 9; i++) {
    const x = -15 + i * 3.75;
    box([x, 2.05 + Math.abs(x) * 0.045, 0], [0.32, 0.3, 5.7], C.wood, 0, Math.sign(x) * 0.045);
  }
  box([-15.4, 2.5, 0], [2.0, 0.7, 5.8], C.red, 0, -0.05);
  box([15.4, 2.5, 0], [2.0, 0.7, 5.8], C.red, 0, 0.05);
  box([0, 1.95, -2.7], [30, 0.4, 0.5], C.wood); // leading-edge spar
  // Fuselage, tail, fin with red flash.
  box([0, 0, 1.2], [3.2, 2.7, 13.5], C.wood);
  box([0, 0.5, -4.6], [2.4, 2.0, 3.4], C.darkWood);
  box([0, 1.0, 7.8], [11.5, 0.55, 3.6], C.canvas);
  box([-5.2, 1.0, 7.8], [1.6, 0.65, 3.7], C.red);
  box([5.2, 1.0, 7.8], [1.6, 0.65, 3.7], C.red);
  box([0, 2.7, 8.0], [0.55, 4.0, 3.4], C.canvas);
  box([0, 4.2, 8.0], [0.65, 1.2, 3.5], C.red);
  // Wing struts down to the pedal frame.
  for (const s of [-1, 1]) {
    tube([s * 9, 2.0, -1.6], [s * 2.2, -1.6, -0.6], 0.28, 0.28, C.brass);
    tube([s * 9, 2.0, 1.8], [s * 2.2, -1.6, 0.8], 0.28, 0.28, C.brass);
    tube([s * 2.2, -1.6, -0.6], [s * 2.2, -3.4, -0.6], 0.32, 0.32, C.darkWood);
  }
  box([0, -3.6, 0.4], [6.8, 0.5, 6.5], C.darkWood); // skid deck
  // Pilot: torso, head, cap, goggles, flowing segmented scarf, pedalling legs.
  box([0, 2.0, -1.1], [2.3, 2.7, 2.5], hex('#386641'));
  box([0, 2.6, -2.2], [2.0, 1.1, 0.5], hex('#e9d8a6')); // chest strap panel
  m.ball(...local([0, 4.15, -1.1]), 1.05, 1.1, 1.05, C.skin, 9, 5);
  box([0, 5.05, -1.1], [2.2, 0.65, 2.2], C.darkWood);
  box([0, 4.75, -2.15], [2.3, 0.35, 0.9], C.darkWood); // cap brim
  box([0, 4.3, -2.12], [1.9, 0.55, 0.3], C.black);     // goggles
  for (let i = 0; i < 4; i++) {
    const sway = Math.sin(t * 9 - i * 1.1) * (0.25 + i * 0.22);
    box([0.7 + sway, 3.5 - i * 0.28, 0.4 + i * 1.45], [1.15 - i * 0.14, 0.32, 1.6], C.red);
  }
  const crank = t * (3 + f.pedal * 11);
  for (const s of [-1, 1]) {
    const ph = crank + (s > 0 ? Math.PI : 0);
    const foot = [s * 1.15, -1.9 + Math.sin(ph) * 1.05, -1.5 + Math.cos(ph) * 1.05];
    tube([s * 0.85, 0.9, -0.9], [s * 1.25, -0.6, -1.7], 0.52, 0.44, hex('#5f4632'));
    tube([s * 1.25, -0.6, -1.7], foot, 0.4, 0.34, hex('#5f4632'));
    box(foot, [0.8, 0.4, 1.5], C.black);
    tube([s * 1.0, 2.7, -1.6], [s * 2.5, 1.2, -2.6], 0.42, 0.36, hex('#386641')); // arms to bar
  }
  tube([-2.7, 1.2, -2.6], [2.7, 1.2, -2.6], 0.24, 0.24, C.brass); // handlebar
  tube([0, -1.9, -1.5], [0, -1.9, -1.5], 0.5, 0.5, C.brass);
  // Propeller: two blades plus a faint blur ring segment.
  const propA = t * (6 + f.pedal * 26);
  box([0, 0.5, -6.6], [0.85, 10.5, 0.35], C.darkWood, 0, propA);
  box([0, 0.5, -6.6], [10.5, 0.85, 0.35], C.darkWood, 0, propA);
  m.ball(...local([0, 0.5, -6.6]), 0.95, 0.95, 0.7, C.brass, 8, 4);
  // Ground shadow blob.
  const gy = terrainHeight(p[0], p[2]) + 0.35;
  m.disc(p[0] + 6, gy, p[2] + 4, 17, 7, C.shadow);
  return { leftTip: local([-16.2, 2.4, 0]), rightTip: local([16.2, 2.4, 0]) };
}

export function craneWorldPos(f, crane, t) {
  const scatter = crane.scatter * 26;
  const lx = crane.dx + Math.sin(t * 1.3 + crane.phase) * 1.2 + crane.side * scatter;
  const ly = crane.dy + Math.sin(t * 2.1 + crane.phase) * 0.9 - crane.scatter * 7;
  const lz = crane.dz + crane.scatter * 30;
  let v = rotY([lx, ly, lz], -f.yaw);
  return [f.pos.x + v[0], f.pos.y + v[1], f.pos.z + v[2]];
}

// A crane you can read as a crane: plump body, S-neck, beak, red crown,
// two-segment flapping wings with black primary feathers, tail fan, legs.
function buildCrane(m, f, crane, t) {
  const p = craneWorldPos(f, crane, t);
  const flap = Math.sin(t * 6.2 + crane.phase);
  const local = q => {
    let v = rotZ(q.map(n => n * 0.98), -f.roll * 0.7); v = rotY(v, -f.yaw);
    return [p[0] + v[0], p[1] + v[1], p[2] + v[2]];
  };
  const body = crane.name === 'Old Sef' ? hex('#ece5d3') : C.white;
  const seg = (c, s, col, pitch = 0, roll = 0) => {
    const pts = [];
    for (const [x, y, z] of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]) {
      let q = [x * s[0] / 2, y * s[1] / 2, z * s[2] / 2];
      q = rotX(q, pitch); q = rotZ(q, roll);
      pts.push(local([c[0] + q[0], c[1] + q[1], c[2] + q[2]]));
    }
    [[3,2,1,0],[6,7,4,5],[7,3,0,4],[2,6,5,1],[7,6,2,3],[0,1,5,4]]
      .forEach(face => m.quad(pts[face[0]], pts[face[1]], pts[face[2]], pts[face[3]], col));
  };
  const tube = (a, b, r1, r2, col) => m.tube(local(a), local(b), r1 * 0.98, r2 * 0.98, col, 6);
  // Body: plump ellipsoid chest tapering to the tail.
  m.ball(...local([0, 0, 0.4]), 1.25, 1.05, 3.1, body, 9, 5);
  seg([0, 0.15, 3.3], [1.5, 0.8, 2.6], body, 0.16);
  // S-curved neck reaching forward, head, dagger beak, red crown.
  tube([0, 0.45, -2.2], [0, 1.05, -3.8], 0.52, 0.44, body);
  tube([0, 1.05, -3.8], [0, 0.95, -5.3], 0.44, 0.4, body);
  m.ball(...local([0, 1.0, -5.9]), 0.62, 0.58, 0.85, body, 8, 4);
  tube([0, 0.92, -6.5], [0, 0.82, -8.6], 0.3, 0.05, hex('#e9c46a'));
  seg([0, 1.62, -5.9], [0.8, 0.38, 0.95], C.red);
  seg([0, 1.0, -5.15], [0.95, 0.8, 0.5], C.black); // black cheek patch
  // Tail fan and trailing legs.
  for (let i = -2; i <= 2; i++)
    seg([i * 0.62, 0.35, 5.0], [0.55, 0.22, 2.6], i % 2 ? C.wingGrey : C.black, 0.1, i * 0.16);
  for (const s of [-1, 1])
    tube([s * 0.4, -0.5, 2.6], [s * 0.45, -0.85, 6.4], 0.17, 0.13, C.black);
  // Two-segment wings: inner arm, outer hand bending with the flap,
  // black primary feather fingers at the tips.
  for (const s of [-1, 1]) {
    const shoulder = [s * 0.8, 0.65, -1.2];
    const wrist = [s * 4.3, 0.65 + flap * 2.5, -0.7];
    const tip = [s * 6.9, 0.65 + flap * 4.4 - Math.max(0, flap) * 0.8, 0.9];
    const quad = (a, b, c, d, col) => {
      m.quad(local(a), local(b), local(c), local(d), col);
      m.quad(local([a[0], a[1] - 0.16, a[2]]), local([d[0], d[1] - 0.16, d[2]]),
             local([c[0], c[1] - 0.16, c[2]]), local([b[0], b[1] - 0.16, b[2]]), C.wingGrey);
    };
    quad(shoulder, wrist, [wrist[0], wrist[1], 1.9], [s * 0.8, 0.5, 2.3], body);
    quad(wrist, tip, [tip[0], tip[1], 2.2], [wrist[0], wrist[1], 1.9], body);
    for (let i = 0; i < 3; i++) {
      const fx = tip[0] + s * (0.5 + i * 0.45), fy = tip[1] - i * 0.22;
      seg([fx, fy, 1.15 + i * 0.55], [1.35, 0.14, 0.42], C.black, 0, s * (0.5 + flap * 0.4));
    }
    tube(shoulder, wrist, 0.42, 0.3, body);
  }
  const gy = terrainHeight(p[0], p[2]) + 0.3;
  m.disc(p[0] + 4, gy, p[2] + 3, 6.5, 3.2, C.shadow, 10);
  return p;
}

function ribbon(m, a, b, col, sag, dashed) {
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    if (dashed && i % 2 === 1) continue;
    const P = u => [
      a[0] + (b[0] - a[0]) * u,
      a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag,
      a[2] + (b[2] - a[2]) * u,
    ];
    const p1 = P(i / steps), p2 = P((i + 1) / steps), w = 0.8;
    m.quad([p1[0], p1[1] - w, p1[2]], [p2[0], p2[1] - w, p2[2]],
           [p2[0], p2[1] + w, p2[2]], [p1[0], p1[1] + w, p1[2]], col);
    m.quad([p1[0], p1[1], p1[2] - w], [p2[0], p2[1], p2[2] - w],
           [p2[0], p2[1], p2[2] + w], [p1[0], p1[1], p1[2] + w],
           col.map(c => Math.min(1, c * 1.12)));
  }
}

function buildCourse(m, f, t) {
  f.course.gates.forEach((g, i) => {
    const active = i === f.gateIndex;
    const done = g.clean !== null;
    const colA = done ? (g.clean ? hex('#2a9d8f') : C.grey) : C.amber;
    const colB = done ? hex('#d8f3dc') : C.white;
    const pulse = active ? 1 + Math.sin(t * 4) * 0.03 : 1;
    m.ring(g.x, g.y, g.z, g.r * pulse, active ? 1.3 : 0.85, colA, colB);
    for (const s of [-1, 1]) {
      m.box(g.x + s * g.r, g.y / 2, g.z, 1.3, g.y, 1.3, C.wood);
      const flagWave = Math.sin(t * 6 + i + s) * 0.35;
      m.box(g.x + s * g.r + s * 2.6, g.y + g.r * 0.55, g.z, 5.2, 1.7, 0.3,
            active ? C.red : C.canvas, flagWave);
      m.ball(g.x + s * g.r, g.y + g.r * 0.55 + 1.6, g.z, 1.1, 1.1, 1.1, C.brass, 7, 4);
    }
  });
  const r = f.course.runway;
  for (let i = 0; i < 14; i++)
    m.box(r.x, 0.5, r.z + 120 - i * 18, 34, 1, 15, i % 2 ? C.wood : C.sand);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    m.box(r.x + s * 19, 2.4, r.z + 110 - i * 30, 1, 4.8, 1, C.brass);
    m.ball(r.x + s * 19, 5.4, r.z + 110 - i * 30, 1.15, 1.15, 1.15, C.amber, 7, 4);
  }
  for (let i = 0; i < 6; i++) {
    const x = r.x + 46 + (i % 2) * 24, z = r.z + 66 - i * 44;
    const y = terrainHeight(x, z);
    m.box(x, y + 5, z, 16, 10, 14, C.canvas);
    m.cone(x, y + 10, z, 13.5, 9.5, C.wood, 4);
    m.box(x, y + 4.5, z - 7.2, 4.5, 7, 0.5, C.darkWood);
    m.box(x - 5, y + 6.5, z - 7.2, 3.2, 3.2, 0.5, hex('#ffd166'));
  }
  m.box(r.x - 26, 9, r.z + 128, 0.8, 18, 0.8, C.darkWood);
  m.box(r.x - 20, 17, r.z + 128, 11, 2.2, 2.2, C.red, Math.sin(t * 2) * 0.2);
  m.box(r.x - 20, 15.6, r.z + 128, 11, 0.9, 2.3, C.white, Math.sin(t * 2) * 0.2);
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true });
  if (!gl) throw new Error('WebGL unavailable');
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer();
  const loc = name => gl.getAttribLocation(prog, name);
  const uni = name => gl.getUniformLocation(prog, name);
  let lastMVP = null, lastW = 1, lastH = 1;

  function drawMesh(mesh, mvp, eye, sky, fog, lit) {
    const data = new Float32Array(mesh.v);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    const stride = 9 * 4;
    gl.enableVertexAttribArray(loc('aPos'));
    gl.vertexAttribPointer(loc('aPos'), 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(loc('aCol'));
    gl.vertexAttribPointer(loc('aCol'), 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(loc('aNor'));
    gl.vertexAttribPointer(loc('aNor'), 3, gl.FLOAT, false, stride, 24);
    gl.uniformMatrix4fv(uni('uMVP'), false, mvp);
    gl.uniform3fv(uni('uCam'), eye);
    gl.uniform3fv(uni('uSky'), sky);
    gl.uniform1f(uni('uFog'), fog);
    gl.uniform1f(uni('uAlpha'), 1);
    gl.uniform1f(uni('uLit'), lit);
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
  }

  function render(f, view, t) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth * dpr, h = canvas.clientHeight * dpr;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    lastW = canvas.clientWidth; lastH = canvas.clientHeight;
    gl.viewport(0, 0, w, h);
    const sky = f.leg.sky;
    gl.clearColor(sky[0], sky[1], sky[2], 1);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const fwd = [Math.sin(f.yaw) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.cos(f.yaw) * Math.cos(f.pitch)];
    let eye, at;
    if (view === 'cockpit') {
      eye = [f.pos.x + fwd[0] * 7, f.pos.y + 3.4, f.pos.z + fwd[2] * 7];
      at = [f.pos.x + fwd[0] * 120, f.pos.y + fwd[1] * 120 - 4, f.pos.z + fwd[2] * 120];
    } else if (view === 'title') {
      const a = t * 0.08;
      eye = [f.pos.x + Math.sin(a) * 64, f.pos.y + 15, f.pos.z + Math.cos(a) * 64];
      at = [f.pos.x, f.pos.y + 2, f.pos.z - 30];
    } else {
      eye = [f.pos.x - fwd[0] * 54, f.pos.y + 17 - fwd[1] * 18, f.pos.z - fwd[2] * 54];
      at = [f.pos.x + fwd[0] * 90, f.pos.y + fwd[1] * 90 + 3, f.pos.z + fwd[2] * 90];
    }
    const mvp = mat4Mul(perspective(1.08, w / h, 0.5, 4200), lookAt(eye, at, [0, 1, 0]));
    lastMVP = mvp;

    const skyMesh = new Mesh();
    buildSky(skyMesh, eye, f.leg);
    gl.depthMask(false);
    drawMesh(skyMesh, mvp, eye, sky, 0, 0);
    gl.depthMask(true);

    const cloudMesh = new Mesh();
    buildClouds(cloudMesh, f.pos.z, t);
    drawMesh(cloudMesh, mvp, eye, sky, f.leg.fog * 0.55, 0.3);

    const m = new Mesh();
    buildTerrain(m, f.pos.z);
    buildCourse(m, f, t);
    const tips = buildGlider(m, f, t);
    const cranePos = f.cranes.map(c => buildCrane(m, f, c, t));
    const arms = { '-1': [], '1': [] };
    f.cranes.forEach((c, i) => arms[c.side].push([c.rank, cranePos[i], c]));
    for (const side of [-1, 1]) {
      const chain = arms[side].sort((a, b) => a[0] - b[0]);
      const strain = side < 0 ? f.strainL : f.strainR;
      const loose = side < 0 ? f.looseL : f.looseR;
      const col = loose ? C.amber : strain > 0.7 ? hex('#ffd166') : C.mint;
      let prev = side < 0 ? tips.leftTip : tips.rightTip;
      for (const [, pos] of chain.slice(0, 6)) {
        ribbon(m, prev, pos, col, loose ? 5 : strain * 3.2, loose || strain > 0.7);
        prev = pos;
      }
    }
    drawMesh(m, mvp, eye, sky, f.leg.fog, 1);
  }

  function project(p) {
    if (!lastMVP) return null;
    const [x, y, z] = p, m = lastMVP;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (cw <= 0) return null;
    return { x: (cx / cw * 0.5 + 0.5) * lastW, y: (0.5 - cy / cw * 0.5) * lastH, behind: false };
  }
  return { render, project };
}
