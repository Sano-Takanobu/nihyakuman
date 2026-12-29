import * as S from './shaders.js';
import { DESK, STEP, ALL, LATE, book, bottom, hash, plain, bought, mesh, spines, front, covers } from './books.js';
import { EL0, sunlight, skylight, aim, GAL, stars } from './sky.js';
import { solids, tiles, boxMesh, tileMesh, treeMesh, shelf, mul, SHELVED } from './scene.js';
import * as sound from './audio.js';

const $ = s => document.querySelector(s), view = $('#view');
let ready = false; const failed = () => { $('#no').hidden = false; $('#wait').hidden = true; }; addEventListener('error', () => ready || failed());
const gl = view.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) { failed(); throw new Error('WebGL2 needed'); }
gl.getExtension('OES_texture_float_linear');
const PHONE = matchMedia('(pointer:coarse)').matches, CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- small GL helpers
const prog = (vs, fs, name) => {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); p[t] = h; gl.attachShader(p, h); }
  gl.linkProgram(p); p.done = () => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)} ${gl.getShaderInfoLog(p[gl.VERTEX_SHADER])} ${gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER])}`);
    p.u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); p.u[u.name] = [gl.getUniformLocation(p, u.name), u.type]; }
  }; return p;
};
const set = (p, o) => {
  for (const k in o) {
    const u = p.u[k]; if (!u) continue; const v = o[k];
    switch (u[1]) {
      case gl.FLOAT: gl.uniform1f(u[0], v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u[0], v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u[0], v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u[0], v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u[0], false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u[0], false, v); break; default: gl.uniform1i(u[0], v);
    }
  }
};
const UNIT = { uSky: 0, uNz: 1, uN3: 2, uSA: 3, uSB: 4, uCl: 5, uClD: 6, uSpine: 7, uFront: 8, uCover: 9, uStripe: 7, uT0: 10, uT1: 11, uT2: 12, uT3: 8, uH0: 5, uH1: 6, uZ: 13, uC: 14, uB: 7 };   // 15 is for uploads
const bind = (p, o) => { for (const k in o) { const u = p.u[k]; if (!u) continue; const t = o[k]; const n = UNIT[k]; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(t.kind, t); gl.uniform1i(u[0], n); } };
const tex = (w, h, f, { fmt = gl.RGBA, type = gl.HALF_FLOAT, wrap = gl.CLAMP_TO_EDGE, min = gl.LINEAR, mag = gl.LINEAR, data = null, d = 0 } = {}) => {
  const t = gl.createTexture(); t.kind = d ? gl.TEXTURE_3D : gl.TEXTURE_2D; t.w = w; t.h = h; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(t.kind, t);
  const lv = min === gl.LINEAR_MIPMAP_LINEAR ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  if (d) gl.texStorage3D(t.kind, lv, f, w, h, d); else { gl.texStorage2D(t.kind, lv, f, w, h); if (data) gl.texSubImage2D(t.kind, 0, 0, 0, w, h, fmt, type, data); }
  gl.texParameteri(t.kind, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(t.kind, gl.TEXTURE_MAG_FILTER, mag); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(t.kind, k, wrap);
  if (data && lv > 1) gl.generateMipmap(t.kind); return t;
};
const MIP = gl.LINEAR_MIPMAP_LINEAR, aniso = gl.getExtension('EXT_texture_filter_anisotropic');
const printed = (c, f, fmt) => { const t = tex(c.width, c.height, f, { fmt, type: gl.UNSIGNED_BYTE, min: MIP, data: c }); if (aniso) gl.texParameterf(t.kind, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
const fbo = (...ts) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); f.t = ts[0]; f.w = ts[0].w; f.h = ts[0].h; return f; };
const to = f => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, f ? f.w : view.width, f ? f.h : view.height); };
const tri = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const empty = gl.createVertexArray();
const vao = (m, layout, inst, ilayout) => {   // layout: [[location, size], ...]
  const a = gl.createVertexArray(); gl.bindVertexArray(a); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
  const put = (L, div) => { const st = L.reduce((s, l) => s + l[1], 0) * 4; let o = 0; for (const [l, n] of L) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, o); gl.vertexAttribDivisor(l, div); o += n * 4; } };
  put(layout, 0); if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, inst); put(ilayout, 1); }
  const i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW); a.n = m.i.length; a.type = m.i instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; gl.bindVertexArray(null); return a;
};
const buffer = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };

// ---- programs
const P = {}; const add = (n, v, f) => P[n] = prog(v, f, n), F = S.vsFull;
add('noise2', F, S.fsNoise2); add('noise3', F, S.fsNoise3); add('terrain', F, S.fsTerrain); add('sky', F, S.fsSky); add('cloud', F, S.fsCloud);
add('land', S.vsLand, S.fsLand(false)); add('landHigh', S.vsLand, S.fsLand(true)); add('skyd', S.vsSky, S.fsSkyDraw); add('book', S.vsBook, S.fsBook); add('bookSh', S.vsBookSh, S.fsNone); add('far', S.vsFar, S.fsFar);
add('solid', S.vsSolid, S.fsSolid); add('solidSh', S.vsSolid, S.fsNone); add('tree', S.vsTree, S.fsTree); add('treeSh', S.vsTree, S.fsNone); add('dust', S.vsDust, S.fsDust); add('puff', S.vsPuff, S.fsPuff);
add('star', S.vsStar, S.fsStar); add('coc', F, S.fsCoc); add('gather', F, S.fsGather); add('mix', F, S.fsMix); add('move', F, S.fsMove); add('down', F, S.fsDown); add('up', F, S.fsUp); add('out', F, S.fsOut);
for (const k in P) P[k].done();

// ---- things made once
gl.disable(gl.DITHER);
const NZ = tex(256, 256, gl.RGBA8, { min: MIP, wrap: gl.REPEAT }); to(fbo(NZ)); gl.useProgram(P.noise2); tri(); gl.bindTexture(NZ.kind, NZ); gl.generateMipmap(NZ.kind);
const N3 = 128, CN = tex(N3, N3, gl.RGBA8, { d: N3, min: MIP, wrap: gl.REPEAT });
{ const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, N3, N3); gl.useProgram(P.noise3); for (let z = 0; z < N3; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, CN, 0, z); set(P.noise3, { uZ: (z + .5) / N3 }); tri(); } gl.bindTexture(CN.kind, CN); gl.generateMipmap(CN.kind); }
const [LAND0, LAND1, LAND2, LAND3] = [1200, 9000, 90000, 1400000].map(s => { const t = tex(1024, 1024, gl.RGBA16F); to(fbo(t)); gl.useProgram(P.terrain); set(P.terrain, { uSpan: s }); tri(); return t; });
const ground = (() => { const a = new Float32Array(1024 * 1024 * 4); to(fbo(LAND0)); gl.readPixels(0, 0, 1024, 1024, gl.RGBA, gl.FLOAT, a); return (x, z) => a[4 * (1024 * Math.round((z / 1200 + .5) * 1023) + Math.round((x / 1200 + .5) * 1023))]; })();
const SPINE = printed(spines(), gl.RGBA8, gl.RGBA), FRONTT = printed(front(), gl.RGBA8, gl.RGBA), COVER = printed(covers(), gl.RGBA8, gl.RGBA);
const STRIPE = (() => { const d = new Uint8Array(4096 * 4); for (let i = 0; i < 4096; i++) { const c = plain(i); for (let j = 0; j < 3; j++) d[i * 4 + j] = c[j] * 255; d[i * 4 + 3] = bought(i) ? 255 : 0; } return tex(4096, 1, gl.RGBA8, { type: gl.UNSIGNED_BYTE, data: d, min: MIP, wrap: gl.REPEAT }); })();
const SKY = fbo(tex(256, 160, gl.RGBA16F)); gl.bindTexture(gl.TEXTURE_2D, SKY.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
const shadow = n => { const t = tex(n, n, gl.DEPTH_COMPONENT24, {}); gl.texParameteri(t.kind, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); f.t = t; f.w = f.h = n; return f; };
const SHA = shadow(2048), SHB = shadow(PHONE ? 2048 : 4096);

const BL = [[3, 3], [4, 4], [5, 3], [6, 3], [7, 3]], SL = [[3, 3], [4, 4], [5, 3], [6, 3], [7, 2]], MAX = 2600;
const bookBuf = [0, 1].map(() => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, MAX * 64, gl.DYNAMIC_DRAW); return b; });
const bookVao = [0, 1].map(h => vao(mesh(h), [[0, 3], [1, 3], [2, 4]], bookBuf[h], BL)), bookData = [0, 1].map(() => new Float32Array(MAX * 16)), bookN = [0, 0];
const so = solids(), ti = tiles(), boxes = vao(boxMesh(), [[0, 3], [1, 3]], buffer(so), SL), pan = vao(tileMesh(), [[0, 3], [1, 3]], buffer(ti), SL);
const land = (() => { const V = [], I = [], N = 256, r = [0]; for (let q = 3; q < 730000; q *= 1.05) r.push(q); r.forEach(q => { for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI; V.push(q * Math.cos(a), q * Math.sin(a)); } }); for (let j = 0; j + 1 < r.length; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; I.push(a, b, a + N, b, b + N, a + N); } return vao({ v: new Float32Array(V), i: new Uint32Array(I) }, [[0, 2]]); })();
const far = (() => { const V = [], I = [], K = 40; for (const [x, z, nx, nz] of [[1, 0, 1, 0], [-1, 0, -1, 0], [0, 1, 0, 1], [0, -1, 0, -1]]) for (const s of [1, -1]) { const b = V.length / 5; for (let i = 0; i <= K; i++) for (const e of [-1, 1]) V.push(nx ? nx : e, s * Math.max(i / K, 1e-6), nz ? nz : e, nx, nz); for (let i = 0; i < K; i++) { const k = b + i * 2; I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } return vao({ v: new Float32Array(V), i: new Uint16Array(I) }, [[0, 3], [1, 2]]); })();
const starN = PHONE ? 5200 : 9000, starV = (() => { const a = gl.createVertexArray(); gl.bindVertexArray(a); const d = stars(starN); gl.bindBuffer(gl.ARRAY_BUFFER, buffer(d)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16); a.n = d.length / 7; gl.bindVertexArray(null); return a; })();
const rnd = (() => { let s = 7; return () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 40503 >>> 0) / 4294967296; })();
const treeN = 260, trees = [0, 1].map(k => { const d = new Float32Array(treeN * 6); for (let i = 0; i < treeN; i++) { let x, z, r; do { const c = Math.floor(rnd() * 13), a = c * 2.1 + (rnd() - .5) * .7, q = 13 + 60 * rnd() ** 1.3 + c * 1.5; x = Math.cos(a) * q; z = Math.sin(a) * q; r = Math.hypot(x, z); } while (r < 11 || Math.abs(x - 6 * Math.sin(z * .045)) < 3.4 && z > 0 || x < -4 && z > -3 && z < 9 && r < 26); const s = 1.5 + 2.2 * rnd() ** 2; d.set([x, ground(x, z) - .3, z, s, rnd() * 6.28, rnd()], i * 6); } return vao(treeMesh(k + 1), [[0, 3], [1, 3]], buffer(d), [[3, 4], [4, 2]]); });

// ---- the clock of the stack
const T00 = 1.2, KK = 1.331, PP = 1.108, FLIGHT = n => .5 + .4 / (1 + n * .06);
const count = t => t <= T00 ? 1 : Math.exp(KK * (t - T00) ** PP), when = n => T00 + (Math.log(n) / KK) ** (1 / PP);   // n books lie on the desk at when(n)
const TOP = DESK + STEP * ALL, T2 = 14.6, T3 = 26.2, SLOW = LATE, AWAY = 40000, TW = 40, RUN = 3.8, BLANK = 59.2;   // AWAY: how far the eye goes to see the whole stack; TW, RUN: the light starts up from the ground, and takes this long
// The last few come down one by one, slower and slower, as the first few did.
const LANDS = [...Array(SLOW)].map((_, k) => T3 - .9 + .20 * k + .022 * k * k), landed = t => { let k = 0; while (k < SLOW && t >= LANDS[k]) k++; return ALL - SLOW + k; };
const height = t => DESK + STEP * (t > 12 ? landed(t) : Math.min(count(t), ALL - SLOW));
const lightAt = y => TW + RUN * (Math.max(0, y) / TOP) ** .7;   // when the light, running up from the ground, reaches a height
const BREAK = when((2.6 - DESK) / STEP), BREAKR = when((4.5 - DESK) / STEP), LAG = .34, T1 = 8.55;
const LIFT = DESK + STEP * 2e5, C1 = height(T1 - LAG), V1 = (height(T1 - LAG + .001) - C1) / .001, EASE = 4 * (LIFT - C1) / V1;

const curve = K => { // monotone cubic through [time, value]
  const n = K.length, d = [], m = []; for (let i = 0; i + 1 < n; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0]));
  m[0] = 0; m[n - 1] = 0; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return t => { if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], s = (t - K[i][0]) / h, a = s * s, b = a * s; return (2 * b - 3 * a + 1) * K[i][1] + (b - 2 * a + s) * h * m[i] + (3 * a - 2 * b) * K[i + 1][1] + (b - a) * h * m[i + 1]; };
};
const C = {
  above: curve([[0, .415], [1.6, .44], [2.7, .34], [3.5, .12], [4.2, .0], [5.2, 0], [23, 0], [26.4, .34], [28, .42], [32, .40], [33.4, .33], [57, .36], [64, .31]]),
  pitch: curve([[0, -57], [1.7, -55], [2.7, -27], [3.4, -8], [3.9, 14], [4.35, 40], [4.9, 46], [5.3, 6], [5.85, -62], [6.6, -66], [7.3, -40], [7.95, 4], [8.35, 22], [8.9, 20], [10, -4], [11.6, 5], [12.6, 6], [15.2, 22], [16.4, 18], [18.6, -20], [21.5, -20], [24.6, -7], [26.6, -18], [28, -22], [32, -21], [33.4, -16], [36, -9], [39.5, -1], [51, 0], [54, -8], [57.5, -20], [64, -21]]),
  round: curve([[0, 12], [1.7, 9], [3.5, 16], [5, 30], [7, 42], [9, 38], [11.4, 33], [14.6, 33], [20, 58], [26, 82], [33, 88], [51, 97], [58, 116], [66, 124]]),
  off: curve([[0, .29], [1.6, .32], [2.7, .62], [3.6, .78], [4.6, .80], [5.4, 1.0], [6.4, 1.7], [7.6, 1.9], [9.2, 1.5], [11.4, 1.05], [14.6, 1.05], [18, 1.9], [23, 1.9], [26.2, .84], [28, .64], [32, .62], [33.4, .74], [51, .74], [57.5, .90], [66, .78]]),
  away: curve([[32.8, 0], [36, .46], [39.8, 1], [50.6, 1], [53.4, .32], [57.2, 0]]),
  turn: curve([[0, 0], [4, 0], [5.4, 4], [7, 8], [9, 14], [11.4, 17], [16, 17], [20, 11], [26, 12], [33, 10], [39.5, 9], [51, 9], [57.5, 11]]),
  fov: curve([[0, 38], [1.7, 39], [3.4, 52], [5, 66], [7, 68], [11.4, 62], [16, 62], [20, 66], [26.2, 54], [30, 47], [33, 46], [39, 58], [51, 57], [57.5, 47], [66, 45]]),
  open: curve([[0, 13], [1.7, 14], [3, 8], [3.9, 3], [4.4, 0]]),
  sun: curve([[14.2, EL0], [17, 13], [19.6, 4.2], [22.2, .1], [26, -4.0], [29.5, -5.3], [31.8, -7.4], [35, -8.6], [40, -9.5], [45, -10.4], [51, -14], [57, -18]]),
  exp: curve([[0, .74], [3.2, .80], [4.3, .95], [4.7, 1.15], [4.95, .85], [5.35, .56], [7.7, .48], [8.2, .54], [8.42, 1.2], [8.62, .60], [9.6, .37], [15, .37], [19.6, .46], [22.2, .62], [26, 1.0], [27.6, 1.45], [30, 1.75], [33, 1.7], [38, 1.5]])
};
const SUN0 = (() => { const v = [-.80, .47, .36], l = Math.hypot(...v); return v.map(x => x / l); })(), SAZ = Math.atan2(SUN0[2], SUN0[0]), MOON = [.359, .619, .699];
const mix = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const smoothTop = t => { let s = 0; for (let i = 0; i < 5; i++) s += height(t - i * .05); return s / 5; };
const pose = (t, asp) => {
  let y; if (t < T1) { const lag = LAG * sm(3.2, 4.7, t); y = mix(smoothTop(t + .1), height(t - lag), sm(2.4, 3.6, t)) + C.above(t); } else { const s = Math.min(1, (t - T1) / EASE); y = LIFT - (LIFT - C1) * (1 - s) ** 4; if (t > T2) { const g = Math.min(1, (t - T2) / (T3 - T2)) ** 2; y = TOP - (TOP - LIFT) * (1 - g) ** 4 + C.above(t); } }
  const calm = sm(9.5, 12, t), a = (C.round(t) + calm * 5 * Math.sin((t - 9.5) * .11)) * Math.PI / 180, D = C.off(t) * Math.exp(C.away(t) * Math.log(AWAY / .74)), p = (C.pitch(t) + calm * 2.2 * Math.sin((t - 9.5) * .17)) * Math.PI / 180, b = a + Math.PI + C.turn(t) * Math.PI / 180 * Math.min(1, asp);
  if (t > 32) y -= .36 * (D - C.off(t));
  y += calm * mix(.22, .03, sm(22, 26, t)) * Math.sin((t - 9.5) * .21); let q = 0; if (!CALM) for (let n = 2; n < 16; n++) { const e = t - when(n); if (e > 0 && e < .4) q += .0016 * Math.exp(-e * 16) * Math.sin(e * 90); }
  if (!CALM) for (const [T, k] of [[BREAK, .012], [BREAKR, .016]]) { const e = t - T; if (e > 0 && e < .7) q += k * Math.exp(-e * 7) * Math.sin(e * 74); }
  const cam = [Math.sin(a) * D, y + q, Math.cos(a) * D], f = [Math.sin(b) * Math.cos(p), Math.sin(p), Math.cos(b) * Math.cos(p)], r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  let fy = C.fov(t) * Math.PI / 180; if (asp < 1) fy = 2 * Math.atan(Math.tan(fy / 2) * mix(1, Math.min(1.45, 1 / asp), .75));
  return { cam, f, r, u, ty: Math.tan(fy / 2), tx: Math.tan(fy / 2) * asp };
};
const clip = (p, n, f) => { const { r, u, f: d, tx, ty } = p, a = -(f + n) / (f - n), b = -2 * f * n / (f - n), M = new Float32Array(16); for (let i = 0; i < 3; i++) { M[i * 4] = r[i] / tx; M[i * 4 + 1] = u[i] / ty; M[i * 4 + 2] = -d[i] * a; M[i * 4 + 3] = d[i]; } M[14] = b; return M; };
const back = p => new Float32Array([...p.r.map(x => x * p.tx), 0, ...p.u.map(x => x * p.ty), 0, 0, 0, 0, 0, ...p.f, 1]);
const light = (c, r, z, SUN = SUN0) => { const R = norm(cross(SUN, [0, 1, 0])), U = cross(R, SUN), M = new Float32Array(16), d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; for (let i = 0; i < 3; i++) { M[i * 4] = R[i] / r; M[i * 4 + 1] = U[i] / r; M[i * 4 + 2] = -SUN[i] / z; } M[12] = -d(R, c) / r; M[13] = -d(U, c) / r; M[14] = d(SUN, c) / z; M[15] = 1; const T = M.map((v, i) => i % 4 === 3 ? v : v * .5 + (i > 11 ? .5 : 0)); return [M, T]; };

// ---- which books to draw, and where
const slots = shelf(), slerp = (a, b, k) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d)); const o = Math.acos(d), n = Math.sin(o); const x = n < 1e-4 ? 1 - k : Math.sin((1 - k) * o) / n, y = (n < 1e-4 ? k : Math.sin(k * o) / n) * s; return a.map((v, i) => v * x + b[i] * y); };
const memo = new Map(), known = i => { let b = memo.get(i); if (!b) { if (memo.size > 6000) memo.clear(); b = book(i); b.q = [0, Math.sin(b.yaw / 2), 0, Math.cos(b.yaw / 2)]; memo.set(i, b); } return b; };
const rushed = [], rush = i => rushed[i] ??= { ...known(i + 4096), c: plain(i) };
const push = (i, b, x, y, z, q, cam, g = 0) => { const h = b.hard, n = bookN[h]; if (n >= MAX) return; bookN[h]++; const d = bookData[h], o = n * 16; d[o] = x - cam[0]; d[o + 1] = y - cam[1]; d[o + 2] = z - cam[2]; d[o + 3] = q[0]; d[o + 4] = q[1]; d[o + 5] = q[2]; d[o + 6] = q[3]; d[o + 7] = b.L; d[o + 8] = b.T; d[o + 9] = b.W; d[o + 10] = b.c[0]; d[o + 11] = b.c[1]; d[o + 12] = b.c[2]; d[o + 13] = b.title; d[o + 14] = g ? 100 + g : i > 60 && b.cover < 12 ? 99 : b.cover; d[o + 15] = (i & 1023) + h * .5 + .1; };
const near_ = y => PHONE ? 340 : y < 20 ? 1050 : 600;
const glow = (i, b, t) => { if (t < TW || !bought(i)) return 0; const a = t - lightAt(b.y) - .22 * (b.title % 7) / 7; return a <= 0 ? 0 : Math.min(1, a / .12) * (.72 + .5 * (b.title % 11) / 11) * (1 + 2.2 * Math.exp(-a * 4)); };
const blank = { L: .188, W: .131, T: .0185, hard: 1, c: [1.25, 1.24, 1.2], title: -1, cover: 99, x: 0, z: 0 }, card = { L: .100, W: .0707, T: .0021, hard: 0, c: [.8, .78, .7], title: 0 };
const gather = (t, cam, fast) => {
  bookN[0] = bookN[1] = 0; const NEAR = near_(cam[1]), n = t > 12 ? landed(t) : Math.min(ALL - SLOW, Math.floor(count(t))), mid = Math.floor((cam[1] - DESK) / STEP), wide = Math.hypot(cam[0], cam[2]) > 60;
  if (!wide) for (let i = Math.max(0, mid - NEAR), e = Math.min(n, mid + NEAR); i < e; i++) {
    if (!fast) { const b = known(i); push(i, b, b.x, b.y, b.z, b.q, cam, glow(i, b, t)); continue; }
    const b = rush(i % 2048); push(i, b, b.x, DESK + i * STEP, b.z, b.q, cam);   // rushing by: any books will do, so long as they are there
  }
  if (cam[1] > TOP - 40 && !wide) {
    const down = (i, b, y, yaw, land, F) => { const s = (t - land + F) / F; if (s <= 0) return; const u = 1 - Math.min(1, s), e = u ** 1.7, a = u * (.5 + .6 * hash(i, 31)), g = u * .5 * Math.cos(i * 2.9), q = mul([0, 0, Math.sin(g / 2), Math.cos(g / 2)], mul([0, Math.sin((yaw + a) / 2), 0, Math.cos((yaw + a) / 2)], [Math.sin(g * .4), 0, 0, Math.cos(g * .4)])); push(i, b, b.x + e * .32 * Math.sin(i * 2.4), y + e * 1.5, b.z + e * .32 * Math.cos(i * 2.4), q, cam); };
    for (let k = n - ALL + SLOW; k < SLOW; k++) { const i = ALL - SLOW + k, b = known(i); down(i, b, b.y, b.yaw, LANDS[k], .85); }
    down(ALL, blank, TOP, 2.86, BLANK, 3.4);
    // cards from the people of the shop, tucked in between the books
    for (const [k, i, az] of [[0, ALL - 6, 84], [1, ALL - 9, 113], [2, ALL - 15, 127]]) if (n > i) { const a = az * Math.PI / 180, w = a / 2 + Math.PI / 4, b = known(i); push(ALL + 1 + k, { ...card, cover: 12 + LATE + k }, b.x + .130 * Math.sin(a), b.y - .009, b.z + .130 * Math.cos(a), mul([0, Math.sin(w), 0, Math.cos(w)], [0, 0, Math.sin(.09), Math.cos(.09)]), cam); }
  }
  if (cam[1] < 9) for (let i = 1; i <= SHELVED; i++) {
    const land = when(i + 1), F = FLIGHT(i); if (t >= land) continue; const b = known(i), h = slots[i], s = (t - land + F) / F; if (s <= 0) { push(i, b, ...h.p, h.q, cam); continue; }
    const e = s ** 1.55, u = 1 - e, p = h.p, w = [b.x, b.y, b.z], c1 = [p[0] * .9, p[1] + .16, p[2] + .62], c2 = [b.x + .10 * Math.sin(i * 2.4), b.y + .40, b.z - .10], at = [0, 1, 2].map(k => u * u * u * p[k] + 3 * u * u * e * c1[k] + 3 * u * e * e * c2[k] + e * e * e * w[k]);
    let q = slerp(h.q, b.q, sm(.12, .9, e)); const a = Math.sin(Math.PI * e) * (.5 * Math.sin(i * 1.7)), g = Math.sin(Math.PI * e) * .45 * Math.cos(i * 2.9); q = mul(q, [Math.sin(a / 2), 0, 0, Math.cos(a / 2)]); q = mul([0, 0, Math.sin(g / 2), Math.cos(g / 2)], q); push(i, b, ...at, q, cam);
  }
  for (const h of [0, 1]) { gl.bindBuffer(gl.ARRAY_BUFFER, bookBuf[h]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bookData[h], 0, bookN[h] * 16); }
};
const drawInst = (a, n) => { gl.bindVertexArray(a); gl.drawElementsInstanced(gl.TRIANGLES, a.n, a.type, 0, n); };

// ---- screen-sized targets
let R = null, scale = 1;
const resize = () => {
  const css = [innerWidth, innerHeight], dpr = Math.min(devicePixelRatio || 1, 2); const cap = PHONE ? 1.5e6 : 3.6e6, k = Math.min(dpr, Math.sqrt(cap / (css[0] * css[1]))) * scale;
  const w = Math.max(2, Math.round(css[0] * k)), h = Math.max(2, Math.round(css[1] * k)); if (R && R.w === w && R.h === h) return;
  if (R) R.free.forEach(f => f()); view.width = w; view.height = h; const free = [], T = (a, b, f = gl.RGBA16F, o) => { const t = tex(Math.max(1, a | 0), Math.max(1, b | 0), f, o); free.push(() => gl.deleteTexture(t)); return t; }, B = (...t) => { const f = fbo(...t); free.push(() => gl.deleteFramebuffer(f)); return f; };
  const ms = gl.createFramebuffer(); ms.w = w; ms.h = h; gl.bindFramebuffer(gl.FRAMEBUFFER, ms); const rb = [gl.RGBA16F, gl.DEPTH_COMPONENT24].map((f, i) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); return r; }); free.push(() => { rb.forEach(r => gl.deleteRenderbuffer(r)); gl.deleteFramebuffer(ms); });
  const main = B(T(w, h)), z = T(w, h, gl.DEPTH_COMPONENT24, { min: gl.NEAREST, mag: gl.NEAREST }); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z, 0);
  const cs = Math.min(.5, Math.sqrt((PHONE ? 2.8e5 : 6.5e5) / (w * h))), cloud = [0, 1].map(() => { const a = T(w * cs, h * cs), b = T(w * cs, h * cs), f = B(a, b); f.d = b; return f; });
  const bloom = []; for (let i = 0, a = w / 2, b = h / 2; i < 7 && Math.min(a, b) > 4; i++, a /= 2, b /= 2) bloom.push([B(T(a, b)), B(T(a, b))]);
  R = { w, h, ms, main, z, cloud, half: [B(T(w / 2, h / 2)), B(T(w / 2, h / 2))], full: [B(T(w, h)), B(T(w, h))], bloom, free, fresh: true };
};

// ---- one picture
let frame = 0, bState = -1, was = null;
const picture = (t, dt) => {
  resize(); const asp = R.w / R.h, p = pose(t, asp), p0 = pose(t - 1 / 60, asp), y = p.cam[1], move = p.cam.map((v, i) => v - p0.cam[i]), speed = Math.abs(move[1]) * 60, fast = speed > 40, out = t > BREAK, top = height(t);
  const near = y < 6 ? .05 : y < 2400 ? .12 : .25, FARZ = y < 2400 ? 160000 : 900000, VP = clip(p, near, FARZ), IV = back(p), high = sm(200, 1700, y), lay = sm(1100, 1700, y);
  const day = [18.2, 14.9, 10.4].map((v, i) => mix(v, [19.6, 17.4, 14.6][i], high)), up = [.52, .78, 1.22].map((v, i) => mix(v, [.40, .70, 1.25][i], high)), dn = [.55, .56, .30].map((v, i) => mix(v, [1.9, 1.95, 2.05][i], lay));
  // evening: what is left of the sun up here and down there, then the moon
  const el = C.sun(t), sun = aim(SAZ, el), late = t > T2 - .5, N = late ? sm(26.5, 33, t) : 0, MN = late ? sm(46, 52, t) : 0, moonlit = el < -10.6, after = el < -5.75 && !moonlit, KEY = moonlit ? MOON : after ? aim(SAZ, 4) : sun, ag = late ? sm(-5.7, -7, el) * (1 - sm(-7.4, -10.5, el)) : 0, dusk = late ? sm(23.5, 27, t) * (1 - sm(31, 37, t)) : 0, sk = skylight(el), dip = y > 1000 ? Math.sqrt(2 * y / 6371e3) : 0, thin = late ? .20 * sm(15, 33, t) : 0, wind = [late ? -90 * (t - T2) : 0, late ? 55 * (t - T2) : 0], mc = [.40, .50, .68].map(v => v * MN), sh = late ? sunlight(y, el) : [1, 1, 1], sg = late ? sunlight(1500, el) : [1, 1, 1], air = Math.exp(-Math.max(0, y - LIFT) / 9000);
  const sunHi = day.map((v, i) => v * sh[i]), sunLo = day.map((v, i) => v * sg[i]), keyHi = moonlit ? mc.map(v => v * .6) : after ? [2.6, 1.02, .50].map(v => v * ag) : sunHi, keyLo = moonlit ? mc : sunLo, nite = [.016, .024, .046].map(v => v * N), upHi = up.map((v, i) => v * sk[i] * mix(.10, 1, air) + nite[i] + dusk * [.46, .35, .38][i]), upLo = up.map((v, i) => v * sk[i] + nite[i] + dusk * [.062, .036, .052][i]), dnHi = dn.map((v, i) => v * sk[i] * mix(.75, 1, air) + nite[i] * .8 + dusk * [.17, .09, .10][i]);
  frame++;
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true);
  to(SKY); gl.useProgram(P.sky); set(P.sky, { uAlt: y, uSun: sun, uDip: dip }); tri();

  const hot = when(2), kb = sm(hot - .05, hot + .1, t), hA = (top - DESK) / 2, room = y < 5, cA = room ? [0, DESK + Math.min(hA, 1.2) - y, 0] : [0, 0, 0], rA = room ? Math.max(.42, Math.min(hA, 1.2) + .3) : 2.2, [la, sa] = light(cA, rA, 14, KEY), [lb, sb] = light([0, 6, 0], 78, 220);
  const U = { uCam: p.cam, uSun: KEY, uSunC: keyHi, uUp: upHi, uDn: dnHi, uDip: dip, uNight: N, uThin: thin, uWind: wind, uSpill: t > TW ? .16 * sm(lightAt(Math.min(y, TOP)) - .1, lightAt(Math.min(y, TOP)) + .35, t) : 0, uT: t, uTop: Math.min(top, 1e5), uHole: sm(BREAKR, BREAKR + .25, t), uRoof: sm(BREAKR - .02, BREAKR + .12, t), uFrame: frame % 64, uRes: [R.w, R.h], uMA: sa, uMB: sb, uBox: [mix(.066, .084, kb), mix(.094, .062, kb)], uSunAz: SAZ, uVP: VP, uInv: IV, uBreak: BREAK, uBreakR: BREAKR, uShadow: 0 };
  const X = { uSky: SKY.t, uNz: NZ, uN3: CN, uSA: SHA.t, uSB: SHB.t };
  const use = (n, o = {}, x = {}) => { gl.useProgram(P[n]); set(P[n], { ...U, ...o }); bind(P[n], { ...X, ...x }); };
  const LOW = { uSunC: keyLo, uUp: upLo };
  gather(t, p.cam, fast);

  // shadows
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2);
  to(SHA); gl.clear(gl.DEPTH_BUFFER_BIT); { gl.useProgram(P.bookSh); set(P.bookSh, { uVP: la }); for (const h of [0, 1]) drawInst(bookVao[h], bookN[h]); }
  const bs = t < BREAK ? 0 : t < BREAKR ? 1 : 2; if (bs !== bState) { bState = bs; to(SHB); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(P.solidSh); set(P.solidSh, { ...U, uCam: [0, 0, 0], uVP: lb, uShadow: 1 }); drawInst(boxes, so.length / 15); drawInst(pan, ti.length / 15); gl.useProgram(P.treeSh); set(P.treeSh, { ...U, uCam: [0, 0, 0], uVP: lb, uShadow: 1 }); trees.forEach(a => drawInst(a, treeN)); }
  gl.disable(gl.POLYGON_OFFSET_FILL);

  // clouds, small and gathered over time
  let cl = R.cloud[frame & 1], hist = R.cloud[1 - (frame & 1)];
  if (out) { gl.disable(gl.DEPTH_TEST); to(cl); const jump = !was || R.fresh || Math.abs(t - was.t) > .2; use('cloud', { uPrevVP: jump ? VP : was.VP, uMove: jump ? [0, 0, 0] : p.cam.map((v, i) => v - was.cam[i]), ...LOW, uAmb: sk[1] + N * .02, uKeep: jump ? 0 : mix(.93, .5, sm(20, 600, speed / Math.max(1, (y - 1900) / 1500))), uFine: !PHONE && t > 9 && speed < 60 ? 1 : 0 }, { uH0: hist.t, uH1: hist.d }); tri(); gl.enable(gl.DEPTH_TEST); }
  was = { t, VP, cam: p.cam }; R.fresh = false; const CL = { uCl: cl.t, uClD: cl.d }, hc = { uHasCl: out ? 1 : 0 };

  // the picture itself
  to(R.ms); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  { use('book', hc, { ...CL, uSpine: SPINE, uFront: FRONTT, uCover: COVER }); for (const h of [0, 1]) drawInst(bookVao[h], bookN[h]); }
  if (y < 900) { use('solid', hc, CL); drawInst(boxes, so.length / 15); if (out || t > BREAK - .5) drawInst(pan, ti.length / 15); use('tree', hc, CL); trees.forEach(a => drawInst(a, treeN)); }
  use(y > 9000 ? 'landHigh' : 'land', { ...hc, ...LOW }, { ...CL, uT0: LAND0, uT1: LAND1, uT2: LAND2, uT3: LAND3 }); gl.bindVertexArray(land); gl.drawElements(gl.TRIANGLES, land.n, land.type, 0);
  use('skyd', { ...hc, uSun: sun, uSunC: sunHi, uGal: GAL }, CL); tri();
  gl.enable(gl.BLEND);
  if (N > 0) { gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); use('star', { uNight: N, uPx: R.h / 1100 }); gl.bindVertexArray(starV); gl.drawArrays(gl.POINTS, 0, starV.n); gl.depthMask(true); }
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const cut = Math.hypot(p.cam[0], p.cam[2]) > 60 ? 0 : near_(y) * STEP - .45; if (top - y > cut || y - DESK > cut) { use('far', { ...hc, uSpan: [Math.min(y - DESK, 30000), Math.min(top - y, 30000), cut, 0], uBlur: speed / 90 / STEP, uPxA: 2 * p.ty / R.h, uWave: [t > TW ? t - TW : 0, TOP, RUN] }, { ...CL, uStripe: STRIPE }); gl.bindVertexArray(far); gl.drawElements(gl.TRIANGLES, far.n, far.type, 0); }
  gl.disable(gl.BLEND);
  if (y < 12) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); use('dust', { uPx: R.h / 2 / p.ty }); gl.bindVertexArray(empty); gl.drawArrays(gl.POINTS, 0, 260); if (out) { use('puff', { uR: p.r, uU: p.u }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 74); } gl.disable(gl.BLEND); gl.depthMask(true); }
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.main); gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);

  // lens, movement, glow, print
  const post = (n, f, o, x) => { to(f); gl.useProgram(P[n]); set(P[n], o); bind(P[n], x); tri(); return f ? f.t : null; }, NF = [near, FARZ], pix = [1 / R.w, 1 / R.h], hp = [2 / R.w, 2 / R.h]; let c = R.main.t;
  const lens = C.open(t) * R.h / 900; if (lens > .3) { const foc = Math.max(.2, -(p.cam[0] * p.f[0] + p.cam[2] * p.f[2]) + (Math.min(smoothTop(t + .1), y + .2) - y) * p.f[1] - (t < 1.7 ? 0 : .04)), m = Math.min(15 * R.h / 1000, lens * 1.3); post('coc', R.half[0], { uLens: [lens, foc, m], uPix: pix, uNF: NF }, { uC: c, uZ: R.z }); post('gather', R.half[1], { uPix: hp, uMax: m }, { uC: R.half[0].t }); c = post('mix', R.full[0], {}, { uC: c, uB: R.half[1].t }); }
  if (t > .8) c = post('move', c === R.full[0].t ? R.full[1] : R.full[0], { uInv: IV, uPrevVP: clip(p0, near, FARZ), uMove: move, uShut: CALM ? .3 : .72 - .47 * (sm(36, 37.4, t) * (1 - sm(40, 41, t)) + sm(50.8, 51.6, t) * (1 - sm(57, 58, t))), uPix: pix, uNF: NF }, { uC: c, uZ: R.z });
  let g = c; R.bloom.forEach(([f], i) => { g = post('down', f, { uPix: i ? [1 / R.bloom[i - 1][0].w, 1 / R.bloom[i - 1][0].h] : pix, uFirst: i ? 0 : 1 }, { uC: g }); });
  for (let i = R.bloom.length - 1; i > 0; i--) { const f = R.bloom[i - 1][0]; gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, .58); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); post('up', f, { uPix: [1 / R.bloom[i][0].w, 1 / R.bloom[i][0].h], uK: 1 }, { uC: R.bloom[i][0].t }); gl.disable(gl.BLEND); }
  post('out', null, { uExp: C.exp(t), uBloom: mix(.10, .055, sm(5, 6, t)), uFrame: frame % 64, uFade: 1, uRes: [R.w, R.h] }, { uC: c, uB: R.bloom[0][0].t });
  return y;
};

// ---- words and clock
const num = $('#n'), met = $('#m'), again = $('#again'), enter = $('#enter'), KAN = '〇一二三四五六七八九';
const man = n => { const m = Math.round(n / 1e4); return m >= 100 ? `${KAN[Math.floor(m / 100)].replace('一', '')}百${tens(m % 100)}` : tens(m); }, tens = m => (m >= 10 ? (m >= 20 ? KAN[Math.floor(m / 10)] : '') + '十' : '') + (m % 10 ? KAN[m % 10] : '');
const LAST = Math.round((LIFT - DESK) / STEP), SAY = [       // from, to, lines, seconds between lines
  [.4, 3.2, ['二〇一一年二月十七日、', 'ブックライブ、開店。'], .7],
  [10.2, 15.2, ['二〇一三年八月、', `ここまでで${man(LAST)}万冊。`, `残りの${man(2e6 - LAST)}万冊は、この上にある。`], .7],
  [18.6, 23.4, ['それから、十三年。']],
  [29.2, 32.9, ['二〇二六年九月十八日、', '二百万冊。'], .9],
  [44.2, 50.4, ['灯っているのは、', 'この一年に一度でも買われた本。', '九十一万七千九百七十九冊。'], 1.1],
  [52.4, 57.6, ['この一年の売上の、およそ八割五分は、', '上位百作のほかの本から生まれている。'], .9],
  [59.8, 1e9, ['次の一冊は、まだ白い。']]];
const NOTE = [[62, 1e9, '個人の作品で、ブックライブの公式のものではありません。\n数字は、二〇二六年九月までの報道によります。\n高さは、一冊を一・五センチとした計算です。\n灯る本の位置と、頂上近くの本の題名は創作です。']];
const MARK = [[3776, 8849, '富士山より高い'], [8849, 15000, 'エベレストより高い'], [15000, 25000, '雲のない成層圏'], [29900, 1e9, '観測気球が届く高さ']], LIT = 917979;   // LIT: the books bought in the year
const PEAK = [-23000, 3776, -11200], tag = $('#tag');   // the snowy mountain, as high as Mt. Fuji
let shown = -1;
const words = (t, y) => {
  const n = t > T3 - 1.4 ? landed(t) : t > T2 ? Math.max(LAST, Math.min(ALL - SLOW, Math.round((y - DESK) / STEP))) : t > T1 + EASE ? LAST : Math.max(1, Math.min(Math.floor(count(t)), Math.round((y - DESK) / STEP))), h = n * STEP;
  const lit = t > TW && t < 51.4, mk = t > T2 && t < 58 && (t > 34.5 ? [0, 0, '富士山の約八倍'] : MARK.find(k => h >= k[0] && h < k[1]));
  num.innerHTML = `${n.toLocaleString('en')}<small>冊${lit ? 'のうち' : ''}</small>`;
  if (lit) met.innerHTML = `<b>${Math.round(LIT * Math.min(1, (t - TW) / RUN) ** (1 / .7)).toLocaleString('en')}</b><small>冊</small>`; else met.textContent = (h < 1 ? `積んだ高さ ${(h * 100).toFixed(1)} cm` : `積んだ高さ ${h < 100 ? h.toFixed(1) : Math.round(h).toLocaleString('en')} m`) + (mk ? `　${mk[2]}` : '');
  $('#count').classList.toggle('on', t > .9); $('#shade').classList.toggle('on', t > 8.6 && t < 20); const near = t > 38.6 && t < 43.8; tag.classList.toggle('on', near); if (t > 37 && t < 46) { const p = pose(t, innerWidth / innerHeight), d = PEAK.map((v, i) => v - p.cam[i] - (i === 1 ? (PEAK[0] ** 2 + PEAK[2] ** 2) / 12742e3 : 0)), at = a => d[0] * a[0] + d[1] * a[1] + d[2] * a[2], z = at(p.f); const x = (at(p.r) / z / p.tx + 1) / 2 * innerWidth; tag.firstElementChild.style.left = `${Math.min(0, innerWidth - 14 - x - (tag.half ||= tag.firstElementChild.offsetWidth / 2))}px`; tag.style.transform = `translate(${x.toFixed(1)}px,${((1 - at(p.u) / z / p.ty) / 2 * innerHeight).toFixed(1)}px)`; }
  $('#count').classList.toggle('ink', t > 8.28 && t < 8.6);
  const g = SAY.findIndex(k => t >= k[0] - .3 && t < k[1] + 1.4); if (g !== shown) { shown = g; $('#say').replaceChildren(...(g < 0 ? [] : SAY[g][2]).map(x => Object.assign(document.createElement('span'), { textContent: x }))); if (g === 0) $('#say').querySelectorAll('span').forEach(e => e.style.transitionDuration = '.6s'); }
  if (g >= 0) [...$('#say').children].forEach((e, i) => e.classList.toggle('on', t > SAY[g][0] + i * (SAY[g][3] ?? 1.5) && t < SAY[g][1]));
  const nt = NOTE.find(k => t >= k[0] && t < k[1]); if (nt && $('#note').textContent !== nt[2]) $('#note').textContent = nt[2]; $('#note').classList.toggle('on', !!nt); again.classList.toggle('on', t > 63);
};
let t0 = 0, hold = 0, after = null, last = 0, away = 0;
// A smaller picture when frames come late, and the full one again when that did not help or is no longer needed.
let seen = 0, slow = 0, sum = 0, easy = 0, before = 0, wait = 0, tries = 0, stuck = false;
const fresh = () => { scale = 1; seen = slow = sum = easy = before = wait = tries = 0; stuck = false; };
const pace = dt => {
  if (wait > 0) { wait--; return; } seen++; sum += dt; if (dt > 24) slow++; if (seen < 24) return;
  const mean = sum / seen, late = slow > 14, calm = slow === 0; seen = slow = sum = 0;
  if (before && mean > before * .93) { scale = Math.min(1, scale / .82); before = 0; stuck = true; wait = 12; return; }   // no faster for being smaller: the screen itself is slow
  before = 0; easy = calm ? easy + 1 : 0;
  if (late && !stuck && scale > .5) { before = mean; scale *= .82; wait = 12; } else if (easy > 10 && scale < 1 && tries < 1) { scale = Math.min(1, scale / .82); easy = 0; tries++; wait = 12; }
};
const loop = now => {
  const t = hold ?? (now - t0) / 1000, dt = now - last; last = now; words(t, picture(t)); sound.follow(t, hold !== null); if (after) { after(); after = null; }
  if (hold === null && t > .3 && !document.hidden) pace(dt);
  requestAnimationFrame(loop);
};
const start = () => { hold = null; t0 = performance.now(); bState = -1; was = null; fresh(); enter.classList.remove('on'); };
again.addEventListener('click', start);
// Sound needs a press, so the first book waits for one. If the sound is late, the piece goes on and the sound joins it.
let want = true, begun = false; const ear = $('#sound'), label = () => { ear.textContent = want ? '音を消す' : '音を出す'; enter.firstElementChild.textContent = want ? '押すと始まります。音が出ます。' : '押すと始まります。'; };
const turn = () => want ? sound.turnOn().then(() => { if (!want) sound.turnOff(); }).catch(e => { console.error(e); want = false; label(); }) : sound.turnOff();
ear.addEventListener('click', () => { want = !want; label(); if (begun) turn(); });
enter.addEventListener('click', async () => { if (begun) return; begun = true; enter.classList.remove('on'); if (want) await Promise.race([turn(), new Promise(r => setTimeout(r, 2500))]); start(); });
// Looking away stops the clock.
document.addEventListener('visibilitychange', () => { sound.hush(document.hidden); if (document.hidden) away = performance.now(); else if (away) { t0 += performance.now() - away; away = 0; } });
addEventListener('resize', () => { if (R) R.fresh = true; });
window.nihyaku = { seek: t => { hold = t; }, play: start, shot: f => { after = f; }, cost: (t, n = 10) => { const px = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let i = 6; i > 0; i--) picture(t - i / 60); done(); const a = performance.now(); for (let i = 0; i < n; i++) picture(t + i / 60); done(); return +((performance.now() - a) / n).toFixed(1); }, P, at: () => hold ?? (performance.now() - t0) / 1000, info: () => ({ w: R.w, h: R.h, scale, books: [...bookN], BREAK, BREAKR, C1, V1, EASE, LAST }) };
for (const t of [0, 4.6, 5.6, 8.6, 11, 24, 45, 60]) picture(t);   // warm every program before the clock starts
gl.finish(); requestAnimationFrame(n => { ready = true; last = n; view.classList.add('on'); $('#wait').hidden = true; $('#sound').hidden = false; enter.classList.add('on'); requestAnimationFrame(loop); sound.fetchEarly(); });
