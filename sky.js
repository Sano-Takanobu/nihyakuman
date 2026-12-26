// The sun, the moon and the stars.
const RAD = Math.PI / 180, R = 6371e3, A = 6471e3;
const mix = (a, b, k) => a + (b - a) * k;

// Sunlight left after its way through the air to a height h, for a sun el degrees above the level.
const way = (h, el) => {
  const s = Math.sin(el * RAD), y = R + h, b = y * s, c = y * y - R * R; if (s < 0 && b * b > c) return [0, 0, 0];
  const t = -b + Math.sqrt(b * b - (y * y - A * A)), N = 48, d = t / N; let r = 0, m = 0, o = 0;
  for (let i = 0; i < N; i++) { const q = (i + .5) * d, z = Math.sqrt(y * y + q * q + 2 * q * b) - R; r += Math.exp(-z / 8000); m += Math.exp(-z / 1200); o += Math.max(0, 1 - Math.abs(z - 25000) / 15000); }
  return [[5.802, .65], [13.558, 1.881], [33.1, .085]].map(([a, z]) => Math.exp(-d * 1e-6 * (a * r + 5.5 * m + z * o)));
};
export const EL0 = Math.asin(.47 / Math.hypot(.80, .47, .36)) / RAD;
const W0 = way(1700, EL0);
export const sunlight = (h, el) => [0, 1, 2].map(j => [-.22, 0, .22].reduce((s, e) => s + way(h, el + e)[j], 0) / 3 / W0[j]);

// Light of the whole sky by the height of the sun, 1 at the start of the piece.
const DUSK = [[-18, 0, 0, 0], [-12, .0008, .0012, .004], [-7, .006, .008, .020], [-4, .026, .026, .055], [-1, .10, .078, .13], [1.5, .22, .17, .22], [5, .40, .36, .40], [12, .62, .62, .64], [EL0, 1, 1, 1]];
export const skylight = el => { if (el >= EL0 - .01) return [1, 1, 1]; let i = 0; while (i < DUSK.length - 2 && el > DUSK[i + 1][0]) i++; const a = DUSK[i], b = DUSK[i + 1], k = Math.min(1, Math.max(0, (el - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(j => mix(a[j], b[j], k)); };

export const aim = (az, el) => [Math.cos(az) * Math.cos(el * RAD), Math.sin(el * RAD), Math.sin(az) * Math.cos(el * RAD)];

// Western sky of a late April evening from 35 degrees north; the sun of the piece goes down at 285 degrees.
const LST = 9.35, LAT = 35 * RAD;
const place = (ra, dec) => {
  const H = (LST - ra) * 15 * RAD, d = dec * RAD, s = Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(H);
  const e = -Math.cos(d) * Math.sin(H), n = Math.cos(LAT) * Math.sin(d) - Math.sin(LAT) * Math.cos(d) * Math.cos(H), a = 219 * RAD - Math.atan2(e, n), c = Math.hypot(e, n);
  return [Math.sin(a) * c, s, Math.cos(a) * c];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const POLE = place(12.857, 27.13), CORE = place(17.761, -29.0), GX = (() => { const d = CORE[0] * POLE[0] + CORE[1] * POLE[1] + CORE[2] * POLE[2], v = CORE.map((x, i) => x - d * POLE[i]), l = Math.hypot(...v); return v.map(x => x / l); })(), GY = cross(POLE, GX);
export const GAL = new Float32Array([0, 1, 2].flatMap(i => [GX[i], GY[i], POLE[i]]));
//       right ascension (h), declination, magnitude, warmth (-1 blue .. 1 red)
const BRIGHT = '5.919 7.41 .5 1|5.242 -8.2 .13 -.8|5.419 6.35 1.64 -1|5.533 -.3 2.2 -1|5.604 -1.2 1.7 -1|5.679 -1.94 1.8 -1|5.796 -9.67 2.1 -1|5.585 -5.4 3 -.6|6.752 -16.72 -1.46 -.6|7.655 5.22 .34 0|4.599 16.51 .85 .9|5.278 46 .08 .2|7.577 31.89 1.58 -.5|7.755 28.03 1.14 .6|5.438 28.61 1.65 -.8|6.629 16.4 1.9 -.4|3.791 24.1 2.9 -.8|3.75 24.11 3.7 -.8|3.77 23.95 4.1 -.8|3.82 24.05 3.6 -.8|3.763 24.37 3.9 -.8|5.992 44.95 1.9 -.3|10.139 11.97 1.35 -.6|3.405 49.86 1.8 .1|3.136 40.96 2.1 -.7|6.378 -17.96 1.98 -.8|6.977 -28.97 1.5 -.8|7.14 -26.39 1.83 0|7.401 -29.3 2.45 -.7|11.062 61.75 1.8 .6|11.031 56.38 2.37 -.3|11.897 53.69 2.44 -.3|12.257 57.03 3.3 -.3|12.9 55.96 1.77 -.3|13.399 54.93 2.2 -.3|13.792 49.31 1.86 -.8|11.818 14.57 2.14 -.3|10.333 19.84 2.0 .6|11.235 20.52 2.56 -.2|2.53 89.26 1.98 .2|1.43 60.24 2.7 -.2|.945 60.72 2.2 -.7|.675 56.54 2.24 .6|.153 59.15 2.27 .1|1.907 63.67 3.4 -.7|6.733 25.13 3 .5|6.383 22.51 2.9 .8|7.335 21.98 3.5 .1|6.248 22.5 3.3 .8|4.477 15.87 3.4 .3|4.33 15.63 3.6 .6|4.477 19.18 3.5 .6|5.628 21.14 3 -.8'.split('|').map(r => r.split(' ').map(Number));
export const stars = n => {
  let s = 11; const rnd = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 40503 >>> 0) / 4294967296, D = [];
  const put = (p, m, k) => { const f = 10 ** (-.4 * (m - 2)), c = k > 0 ? [1, 1 - .30 * k, 1 - .58 * k] : [1 + .34 * k, 1 + .16 * k, 1]; D.push(...p, f, ...c); };
  for (const [ra, d, m, k] of BRIGHT) put(place(ra, d), m, k);
  for (let i = 0; i < n; i++) { let p, b; do { const z = rnd() * 2 - 1, a = rnd() * 6.2832, q = Math.sqrt(1 - z * z); p = [q * Math.cos(a), z, q * Math.sin(a)]; b = p[0] * POLE[0] + p[1] * POLE[1] + p[2] * POLE[2]; } while (rnd() > .34 + .66 * Math.exp(-b * b / .05)); put(p, Math.max(2.6, 6.9 + Math.log10(rnd() + 1e-5) / .5), (rnd() * 2 - 1) * .8); }
  return new Float32Array(D);
};
