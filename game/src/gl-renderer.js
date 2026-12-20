// Custom WebGL renderer: delta terrain, pedal glider, volumetric cranes,
// formation gates and slipstream ribbons. No engine, no library.

const VERT = `
attribute vec3 aPos; attribute vec3 aCol; attribute vec3 aNor;
uniform mat4 uMVP; uniform vec3 uCam;
varying vec3 vCol; varying vec3 vNor; varying float vDist;
void main(){ vCol=aCol; vNor=aNor; vDist=distance(aPos,uCam);
  gl_Position=uMVP*vec4(aPos,1.0); }`;
const FRAG = `
precision mediump float;
varying vec3 vCol; varying vec3 vNor; varying float vDist;
uniform vec3 uSky; uniform float uFog; uniform float uAlpha;
void main(){ vec3 n=normalize(vNor);
  float diff=max(dot(n,normalize(vec3(0.45,0.8,0.35))),0.0);
  vec3 col=vCol*(0.52+0.62*diff)+vec3(0.10,0.07,0.03)*max(n.y,0.0);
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

// Triangle soup builder with flat-shaded face normals.
class Mesh {
  constructor() { this.v = []; }
  tri(a, b, c, col) {
    const n = norm(cross(sub(b, a), sub(c, a)));
    for (const p of [a, b, c]) this.v.push(p[0], p[1], p[2], col[0], col[1], col[2], n[0], n[1], n[2]);
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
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
      this.tri([cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r],
               [cx + Math.cos(a2) * r, cy, cz + Math.sin(a2) * r],
               [cx, cy + h, cz], col);
    }
  }
  ring(cx, cy, cz, R, tube, colA, colB) {
    const seg = 36, tseg = 8;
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
  grass: hex('#679763'), grass2: hex('#6d9d66'), teal: hex('#386641'), river: hex('#2a9d8f'),
  sand: hex('#e9d8a6'), wood: hex('#9c6644'), darkWood: hex('#5f4632'), canvas: hex('#fff3d6'),
  white: hex('#f8f9fa'), grey: hex('#adb5bd'), red: hex('#b30f22'), amber: hex('#ffb703'),
  mint: hex('#3ee6b0'), brass: hex('#c9973f'), skin: hex('#ffd6a5'), reed: hex('#7fb069'),
};

function terrainHeight(x, z) {
  const river = Math.exp(-Math.pow((x - Math.sin(z * 0.004) * 60) / 55, 2));
  return Math.max(0, (Math.sin(x * 0.012) + Math.cos(z * 0.009)) * 7 + Math.abs(x) * 0.05 - river * 9);
}

function buildTerrain(m, focusZ) {
  const step = 26, x0 = -390, x1 = 390, z0 = focusZ + 160, z1 = focusZ - 1500;
  for (let x = x0; x < x1; x += step) for (let z = z0; z > z1; z -= step) {
    const P = (px, pz) => [px, terrainHeight(px, pz), pz];
    const river = Math.abs(x - Math.sin(z * 0.004) * 60) < 42;
    const checker = ((x / step + z / step) | 0) % 2 === 0;
    const col = river ? C.river : checker ? C.grass : C.grass2;
    m.quad(P(x, z), P(x + step, z), P(x + step, z - step), P(x, z - step), col);
  }
  // Reed beds, trees and roost huts scattered deterministically.
  for (let i = 0; i < 150; i++) {
    const x = Math.sin(i * 127.1) * 340, z = focusZ + 100 - ((i * 173) % 1400);
    const y = terrainHeight(x, z);
    if (i % 3 === 0) { m.box(x, y + 3, z, 1.2, 6, 1.2, C.darkWood); m.cone(x, y + 5, z, 5.5, 13, C.teal); }
    else m.cone(x, y, z, 2.6, 7 + (i % 5), C.reed, 5);
  }
  for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = sx * (300 + i * 24), z = focusZ - 500 - i * 130;
    m.cone(x, 0, z, 95, 130 + (i % 3) * 35, hex('#5b8e7d'), 6);
  }
}

function buildGlider(m, f, t) {
  const p = [f.pos.x, f.pos.y, f.pos.z];
  const local = q => {
    let v = rotX(q, -f.pitch); v = rotZ(v, -f.roll); v = rotY(v, -f.yaw);
    return [p[0] + v[0], p[1] + v[1], p[2] + v[2]];
  };
  const box = (c, s, col) => {
    // Oriented box via eight transformed corners.
    const pts = [];
    for (const [x, y, z] of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]])
      pts.push(local([c[0] + x * s[0] / 2, c[1] + y * s[1] / 2, c[2] + z * s[2] / 2]));
    [[3,2,1,0],[6,7,4,5],[7,3,0,4],[2,6,5,1],[7,6,2,3],[0,1,5,4]]
      .forEach(face => m.quad(pts[face[0]], pts[face[1]], pts[face[2]], pts[face[3]], col));
  };
  box([0, 1.6, 0], [30, 0.7, 5.2], C.canvas);                 // main wing
  box([-14.2, 1.9, 0], [2.2, 0.8, 5.4], C.red);               // wing tips
  box([14.2, 1.9, 0], [2.2, 0.8, 5.4], C.red);
  box([0, 0, 1.5], [3.4, 2.6, 13], C.wood);                   // fuselage
  box([0, 0.9, 7.6], [11, 0.6, 3.4], C.canvas);               // tailplane
  box([0, 2.4, 7.8], [0.6, 3.6, 3.2], C.red);                 // fin
  box([0, 1.9, -1.2], [2.2, 2.6, 2.4], hex('#386641'));       // pilot torso
  box([0, 3.9, -1.2], [1.9, 1.9, 1.9], C.skin);               // pilot head
  box([0, 4.9, -1.2], [2.1, 0.7, 2.1], C.darkWood);           // cap
  const scarfWave = Math.sin(t * 9) * 0.5;
  box([0.8, 3.2 + scarfWave * 0.3, 1.6], [1.1, 0.35, 5.2], C.red); // scarf
  box([-2.6, -1.8, -0.5], [0.5, 3.4, 0.5], C.brass);          // pedal frame
  box([2.6, -1.8, -0.5], [0.5, 3.4, 0.5], C.brass);
  box([0, -3.3, -0.5], [6.4, 0.5, 1.1], C.darkWood);          // skid
  const propA = t * (6 + f.pedal * 26);
  box([0, 0.4, -5.6], [Math.abs(Math.cos(propA)) * 9 + 0.6, Math.abs(Math.sin(propA)) * 9 + 0.6, 0.35], C.darkWood);
  return { leftTip: local([-15, 1.6, 0]), rightTip: local([15, 1.6, 0]) };
}

export function craneWorldPos(f, crane, t) {
  const scatter = crane.scatter * 26;
  const lx = crane.dx + Math.sin(t * 1.3 + crane.phase) * 1.2 + crane.side * scatter;
  const ly = crane.dy + Math.sin(t * 2.1 + crane.phase) * 0.9 - crane.scatter * 7;
  const lz = crane.dz + crane.scatter * 30;
  let v = rotY([lx, ly, lz], -f.yaw);
  return [f.pos.x + v[0], f.pos.y + v[1], f.pos.z + v[2]];
}

function buildCrane(m, f, crane, t) {
  const p = craneWorldPos(f, crane, t);
  const flap = Math.sin(t * 6.2 + crane.phase) * 0.75;
  const local = q => {
    let v = rotZ(q.map(n => n * 1.05), -f.roll * 0.7); v = rotY(v, -f.yaw);
    return [p[0] + v[0], p[1] + v[1], p[2] + v[2]];
  };
  const body = crane.name === 'Old Sef' ? hex('#e8e3d5') : C.white;
  // Body: two tapered boxes; neck and head reaching forward; red crown.
  const seg = (c, s, col) => {
    const pts = [];
    for (const [x, y, z] of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]])
      pts.push(local([c[0] + x * s[0] / 2, c[1] + y * s[1] / 2, c[2] + z * s[2] / 2]));
    [[3,2,1,0],[6,7,4,5],[7,3,0,4],[2,6,5,1],[7,6,2,3],[0,1,5,4]]
      .forEach(face => m.quad(pts[face[0]], pts[face[1]], pts[face[2]], pts[face[3]], col));
  };
  seg([0, 0, 0.6], [1.7, 1.5, 5.6], body);
  seg([0, 0.55, -3.4], [0.8, 0.8, 3.4], body);
  seg([0, 0.85, -5.4], [1.0, 1.0, 1.3], body);
  seg([0, 1.45, -5.4], [0.85, 0.4, 0.9], C.red);
  seg([0, 0.2, 4.1], [2.6, 0.35, 2.2], C.grey);
  for (const s of [-1, 1]) {
    const tipY = Math.sin(flap) * 4.6, tipX = s * (6.4 - Math.abs(Math.sin(flap)) * 1.4);
    m.quad(local([s * 0.7, 0.55, -1.9]), local([tipX, 0.55 + tipY, -0.7]),
           local([tipX, 0.55 + tipY, 1.5]), local([s * 0.7, 0.55, 2.1]), body);
    m.quad(local([s * 0.7, 0.4, 2.1]), local([tipX, 0.4 + tipY, 1.5]),
           local([tipX, 0.4 + tipY, -0.7]), local([s * 0.7, 0.4, -1.9]), hex('#dfe6ec'));
  }
  return p;
}

function ribbon(m, a, b, col, sag, dashed) {
  const steps = 10;
  for (let i = 0; i < steps; i++) {
    if (dashed && i % 2 === 1) continue;
    const P = u => [
      a[0] + (b[0] - a[0]) * u,
      a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag,
      a[2] + (b[2] - a[2]) * u,
    ];
    const p1 = P(i / steps), p2 = P((i + 1) / steps), w = 0.55;
    m.quad([p1[0], p1[1] - w, p1[2]], [p2[0], p2[1] - w, p2[2]],
           [p2[0], p2[1] + w, p2[2]], [p1[0], p1[1] + w, p1[2]], col);
  }
}

function buildCourse(m, f, t) {
  f.course.gates.forEach((g, i) => {
    const active = i === f.gateIndex;
    const done = g.clean !== null;
    const colA = done ? (g.clean ? hex('#2a9d8f') : C.grey) : C.amber;
    const colB = done ? hex('#d8f3dc') : C.white;
    const pulse = active ? 1 + Math.sin(t * 4) * 0.03 : 1;
    m.ring(g.x, g.y, g.z, g.r * pulse, active ? 1.15 : 0.8, colA, colB);
    // Bamboo gate pylons down to the delta.
    for (const s of [-1, 1]) m.box(g.x + s * g.r, g.y / 2, g.z, 1.1, g.y, 1.1, C.wood);
  });
  const r = f.course.runway;
  for (let i = 0; i < 14; i++)
    m.box(r.x, 0.5, r.z + 120 - i * 18, 34, 1, 15, i % 2 ? C.wood : C.sand);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++)
    m.box(r.x + s * 19, 2.4, r.z + 110 - i * 30, 1, 4.8, 1, C.brass);
  // Roost huts and a wind sock at the runway threshold.
  for (let i = 0; i < 5; i++) {
    const x = r.x + 44 + (i % 2) * 22, z = r.z + 60 - i * 42;
    m.box(x, 5, z, 16, 10, 14, C.canvas);
    m.cone(x, 10, z, 13, 9, C.wood, 4);
  }
  m.box(r.x - 26, 9, r.z + 128, 0.8, 18, 0.8, C.darkWood);
  m.box(r.x - 20, 17, r.z + 128, 11, 2.2, 2.2, C.red, Math.sin(t * 2) * 0.2);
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
    const mvp = mat4Mul(perspective(1.08, w / h, 0.5, 2600), lookAt(eye, at, [0, 1, 0]));
    lastMVP = mvp;

    const m = new Mesh();
    buildTerrain(m, f.pos.z);
    buildCourse(m, f, t);
    const tips = buildGlider(m, f, t);
    const cranePos = f.cranes.map(c => buildCrane(m, f, c, t));
    // Slipstream ribbons: wingtip to nearest crane, then down each arm.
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
    // Clouds: flat cream slabs drifting over the delta.
    for (let i = 0; i < 16; i++) {
      const x = Math.sin(i * 91.7) * 420, z = f.pos.z - ((i * 211) % 1300) + 80;
      m.box(x, 185 + (i % 4) * 18, z, 80 + (i % 3) * 36, 6, 30, hex('#ffffff'));
    }

    const data = new Float32Array(m.v);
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
    gl.uniform1f(uni('uFog'), f.leg.fog);
    gl.uniform1f(uni('uAlpha'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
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
