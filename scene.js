// The room, the roof and the garden, made of boxes, tiles and a few trees.
import { hash, book } from './books.js';
const lin = h => [16, 8, 0].map(s => ((h >> s & 255) / 255) ** 2.2);
export const WIN = { x: -1.35, y0: .86, y1: 2.24, z0: -.8, z1: 1.05, my: 1.66, mz: .125 };
const FAR = 2.3, BACK = -1.75, FRONT = 2.2, CEIL = 2.6;
export const RIDGE = { z: .25, y: 4.65, run: 2.8, drop: 1.85, x0: -1.95, x1: 2.9 };
const Q = (ax, a) => { const s = Math.sin(a / 2); return ax === 'x' ? [s, 0, 0, Math.cos(a / 2)] : ax === 'y' ? [0, s, 0, Math.cos(a / 2)] : [0, 0, s, Math.cos(a / 2)]; };
const ID = [0, 0, 0, 1];

export const solids = () => {   // mat: 1 wood, 2 plaster, 3 tile, 4 dark wood; brk: 1 flies off when the stack comes through
  const B = [], add = (x0, x1, y0, y1, z0, z1, c, mat, brk = 0, q = ID) => B.push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, ...q, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, ...c, mat, brk);
  const oak = lin(0xa9784a), pale = lin(0xc4a072), dark = lin(0x4b3524), wall = lin(0xe8e1d2), frame = lin(0x6b4a30);
  // desk
  add(-.86, .98, .685, .72, -.44, .47, oak, 1);
  add(-.8, .92, .60, .685, -.38, .41, lin(0x8f6238), 1);
  for (const x of [-.8, .86]) for (const z of [-.38, .35]) add(x, x + .06, 0, .6, z, z + .06, lin(0x8f6238), 1);
  // floor
  for (let i = 0; i < 27; i++) add(-1.35, FAR, -.03, 0, BACK + i * .15, BACK + i * .15 + .148, pale.map(v => v * (.8 + .3 * hash(i, 40))), 1);
  // walls, with the window opening on the left
  const w = WIN, o = w.x - .13;
  add(o, w.x, -.4, w.y0, BACK, FRONT, wall, 2); add(o, w.x, w.y1, 2.9, BACK, FRONT, wall, 2);
  add(o, w.x, w.y0, w.y1, BACK, w.z0, wall, 2); add(o, w.x, w.y0, w.y1, w.z1, FRONT, wall, 2);
  add(o, FAR + .13, -.4, 2.9, BACK - .13, BACK, wall, 2); add(o, FAR + .13, -.4, 2.9, FRONT, FRONT + .13, wall, 2); add(FAR, FAR + .13, -.4, 2.9, BACK, FRONT, wall, 2);
  // window frame
  const f = .035, fx0 = o + .02, fx1 = w.x + .02;
  add(fx0, fx1 + .04, w.y0 - .03, w.y0, w.z0 - .05, w.z1 + .05, frame, 1); add(fx0, fx1, w.y1, w.y1 + f, w.z0 - f, w.z1 + f, frame, 1);
  add(fx0, fx1, w.y0, w.y1, w.z0 - f, w.z0, frame, 1); add(fx0, fx1, w.y0, w.y1, w.z1, w.z1 + f, frame, 1);
  add(o + .05, o + .085, w.y0, w.y1, w.mz - .018, w.mz + .018, frame, 1); add(o + .05, o + .085, w.my - .014, w.my + .014, w.z0, w.z1, frame, 1);
  // shelves
  for (let i = 0; i < 8; i++) add(-1.24, 2.2, SHELF(i) - .02, SHELF(i), BACK, BACK + .25, dark, 4);
  for (let i = 0; i < 5; i++) add(-1.26 + i * .86, -1.24 + i * .86, 0, SHELF(7), BACK, BACK + .25, dark, 4);
  // ceiling boards and joists
  for (let i = 0; i < 16; i++) for (let j = 0; j < 9; j++) { const x = -1.35 + j * .41 + (i % 2 ? .12 : 0); add(Math.max(-1.35, x), Math.min(FAR, x + .408), CEIL, CEIL + .014, BACK + i * .247, BACK + i * .247 + .244, pale.map(v => v * (.62 + .25 * hash(i, 41) + .06 * hash(i * 9 + j, 42))), 1, 1); }
  for (let i = 0; i < 7; i++) for (let j = 0; j < 8; j++) add(-1.3 + i * .6, -1.25 + i * .6, CEIL + .014, CEIL + .11, BACK + j * .494, BACK + j * .494 + .494, dark, 1, 1);
  // roof boards and rafters
  const R = RIDGE, len = Math.hypot(R.run, R.drop), a = Math.atan2(R.drop, R.run);
  for (const s of [1, -1]) {
    const q = Q('x', s * a), at = (d, up) => [R.y - d * R.drop / len + up * Math.cos(a), R.z + s * (d * R.run / len + up * Math.sin(a))];
    for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) { const [y, z] = at((i + .5) * len / 11, -.07), x = R.x0 + .05 + (j + .5) * .43; B.push(x, y, z, ...q, .214, .008, len / 22 - .002, ...dark.map(v => v * (1 + .5 * hash(i * 11 + j, 43))), 1, 1); }
    for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) { const [y, z] = at((i + .5) * len / 6, -.13); B.push(R.x0 + .2 + j * .55, y, z, ...q, .025, .05, len / 12, ...dark, 1, 1); }
    const [y, z] = at(len + .01, -.06); B.push((R.x0 + R.x1) / 2, y, z, ...q, (R.x1 - R.x0) / 2, .06, .015, ...dark, 1, 0);
  }
  for (const x of [o, FAR + .13]) for (let i = 0; i < 9; i++) { const y = 2.9 + i * .18, h = (R.y - .15 - y) / R.drop * R.run; if (h > 0) add(x - .06, x + .06, y, y + .18, R.z - h, R.z + h, wall, 2); }
  return new Float32Array(B);
};
const SHELF = i => [.08, .44, .78, 1.10, 1.42, 1.74, 2.06, 2.38][i];

export const tiles = () => {
  const B = [], R = RIDGE, len = Math.hypot(R.run, R.drop), a = Math.atan2(R.drop, R.run), nx = Math.round((R.x1 - R.x0) / .27), nd = Math.round(len / .235);
  for (const s of [1, -1]) for (let i = 0; i < nd; i++) for (let j = 0; j < nx; j++) {
    const d = (i + .5) * .235, up = .005, k = .75 + .45 * hash(i * 97 + j, 44 + s), y = R.y - d * R.drop / len + up, z = R.z + s * d * R.run / len, q = Q('x', s * (a - .05));
    const flip = s < 0 ? [q[2], q[3], -q[0], q[1]].map(v => v) : q;   // turn the far side round so that its lips also face down the slope
    const Y = [0, 1, 0, 0], m = s < 0 ? mul(q, Y) : q;
    B.push(R.x0 + (j + .5) * (R.x1 - R.x0) / nx, y, z, ...m, 1, 1, 1, .072 * k, .076 * k, .082 * k, 3, 1);
  }
  for (let j = 0; j < 17; j++) B.push(R.x0 + (j + .5) * (R.x1 - R.x0) / 17, R.y + .04, R.z, ...Q('y', Math.PI / 2), 1.05, 2.4, 1.3, .07, .075, .08, 3, 1);
  return new Float32Array(B);
};
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export { mul };

export const boxMesh = () => {
  const V = [], I = [];
  for (let f = 0; f < 6; f++) { const ax = f >> 1, s = f & 1 ? 1 : -1, u = (ax + 1) % 3, v = (ax + 2) % 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = s; p[u] = a; p[v] = b; n[ax] = s; V.push(...p, ...n); } const k = f * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  return { v: new Float32Array(V), i: new Uint16Array(I) };
};
export const tileMesh = () => {  // one wavy pantile, lip towards +z
  const V = [], I = [], N = 12, W = .138, D = .15, h = x => .024 * Math.sin(x * 2.9 - .5) + .010 * Math.sin(x * 5.8), row = (z, dy, nz, ny) => { const s = V.length / 6; for (let i = 0; i <= N; i++) { const x = i / N * 2 - 1, e = .02, sl = (h(x + e) - h(x - e)) / (2 * e * W), l = Math.hypot(sl, 1); V.push(x * W, h(x) + dy, z, -sl / l * ny, ny / l, nz); } return s; };
  const quad = (a, b) => { for (let i = 0; i < N; i++) I.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1); };
  quad(row(-D, -.008, 0, 1), row(D, .016, 0, 1)); quad(row(D, .016, 1, .3), row(D, -.006, 1, -.3)); quad(row(D, -.006, 0, -1), row(-D, -.03, 0, -1));
  return { v: new Float32Array(V), i: new Uint16Array(I) };
};
export const treeMesh = seed => {
  const V = [], I = [];
  for (let b = 0; b < 9; b++) {
    const a = b * 2.4 + seed, r = b ? .62 : 0, cx = r * Math.cos(a), cz = r * Math.sin(a), cy = b ? 1.0 + .75 * hash(b, seed) : 1.75, R = .52 + .22 * hash(b, seed + 1), s = V.length / 6, U = 14, W = 9;
    for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) { const th = j / W * Math.PI, ph = i / U * 2 * Math.PI, n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)], k = R * (1 + .16 * Math.sin(n[0] * 7 + b) * Math.sin(n[1] * 6 + seed) + .12 * Math.sin(n[2] * 9 + b * 2)); V.push(cx + n[0] * k, cy + n[1] * k * .9, cz + n[2] * k, ...n); }
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const k = s + j * (U + 1) + i; I.push(k, k + U + 1, k + 1, k + 1, k + U + 1, k + U + 2); }
  }
  return { v: new Float32Array(V), i: new Uint16Array(I) };
};

// Where each book stood on the shelf before it flew to the desk. Book n leaves its own gap.
export const SHELVED = 760;
export const shelf = () => {
  const S = new Array(SHELVED + 1), order = [...Array(SHELVED)].map((_, i) => i + 1).sort((a, b) => hash(a, 50) - hash(b, 50));
  let k = 0;
  for (let l = 6; l >= 0 && k < SHELVED; l--) for (let c = 0; c < 4 && k < SHELVED; c++) {
    let x = -1.235 + c * .86; const end = x + .835 - (hash(l * 4 + c, 51) < .5 ? .22 * hash(l * 4 + c, 52) : 0);
    while (k < SHELVED) { const n = order[k], b = book(n); if (x + b.T > end) break; x += b.T + .0006; S[n] = { p: [x, SHELF(l) + b.L / 2, BACK + .235 - b.W / 2 - .012 * hash(n, 53)], q: Q('z', Math.PI / 2 + (hash(n, 54) < .06 ? .05 : 0)) }; k++; }
  }
  return S;
};
