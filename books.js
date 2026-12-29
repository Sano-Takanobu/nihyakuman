// The books: every one of the two million is decided by its number alone.
export const DESK = .72, STEP = .015, BLOCK = 64;
export const hash = (i, s) => {
  let x = Math.imul(i + 1, 374761393) ^ Math.imul(s + 7, 668265263);
  x = Math.imul(x ^ x >>> 13, 1274126177); x = Math.imul(x ^ x >>> 15, 1911520717);
  return ((x ^ x >>> 16) >>> 0) / 4294967296;
};
const lin = h => [16, 8, 0].map(s => ((h >> s & 255) / 255) ** 2.2);
const PAL = [0xe9e2d0, 0xf2efe6, 0xd9cdb0, 0x9c2f2a, 0xb8483a, 0x23395d, 0x2f5d7c, 0x6f9bb0, 0x3d5a45, 0x7d8f5b, 0xc89a3c, 0xd9b45e, 0x2a2826, 0x55504a, 0x8a8478, 0x5b3a4e, 0xb98a92, 0xd27a43, 0xf0dfc4, 0x466a86].map(lin);
export const PAPER = lin(0xe6dcc4);
//          length, width, hard?, share
const KIND = [[.148, .105, 0, .18], [.174, .113, 0, .58], [.182, .128, 0, .78], [.188, .131, 1, .92], [.210, .148, 1, 1]];
export const TITLES = 92, COVERS = 12, ALL = 2e6, LATE = 11;     // LATE: the last ones, which come down one by one with a cover to be read
const BACKS = [0xe9e2d0, 0x9c2f2a, 0x23395d, 0xc89a3c, 0x3d5a45, 0xf2efe6, 0x2a2826, 0x6f9bb0, 0xb98a92, 0xd27a43, 0x55504a, 0xd9cdb0];

// Fifteen years on, titles are twice as long. These are made up for this piece; the last one is number 2,000,000.
const LONG = ['寝る前に/一話だけの/はずが、朝に/なっていました', '地味な一冊の/私が、今夜/だれかに/選ばれるまで', '積読の塔から/始める、/のんびり/高層生活', '続きが/気になって、/成層圏まで/来てしまった', '上位百作に/入れなかった俺、/八割五分の仲間と/世界を支える', '本棚の整理を/頼まれた/新人書店員、/三万メートル積む', '一巻だけ/試し読みする/つもりだった/令嬢の誤算', '電子書籍/なのに重ねて/みたら、/宇宙が近い', '栞を挟んだまま/三年、主人公が/まだ待っている/件', '推しの新刊が/深夜零時に/届くので、/早退します', '二百万冊目に/積まれましたが、/まだ続きが/あります', '全巻読んだ/はずの物語に、/続きが/あった夜', '通勤電車が/短すぎるので、/隣の県まで/行きます', '試し読みの/つもりが、/全巻/そろっていた', '二月十七日/生まれの/書店員は、本棚を/持たない', '雨の日は、/まだ誰も/知らない/一冊を'];
//           cloth, second and third colour
const BRIGHT = [[0xf2c6cf, 0xe4617f, 0xfff3d6], [0xcfe3ea, 0x3f8fb0, 0xf6d56b], [0xf4e2a8, 0xe08a3c, 0x5aa08a], [0x2b3f78, 0xf0b84a, 0x7fa9e0], [0xd8443c, 0xf7dc6a, 0x2a2a34], [0xe8efe4, 0x4f9a6b, 0xe9a24c], [0xe9d6ef, 0x9a62b5, 0xf7c4d4], [0x18a0a8, 0xf4f0d8, 0xf08a5a], [0xf6efe0, 0xc8505a, 0x7c93c8], [0xf5a6b8, 0xffffff, 0x6a55c0], [0x16264a, 0xf5c65a, 0x3f64a8]];

const cache = new Map();
const block = b => {            // 64 books always make exactly 0.96 m
  let y = cache.get(b); if (y) return y;
  const r = new Float64Array(BLOCK + 1); let s = 0;
  for (let i = 0; i < BLOCK; i++) { const u = hash(b * BLOCK + i, 1); r[i + 1] = s += .0092 + .013 * u * u + (hash(b * BLOCK + i, 2) < .1 ? .008 : 0); }
  for (let i = 0; i <= BLOCK; i++) r[i] *= BLOCK * STEP / s;
  if (cache.size > 400) cache.clear();
  cache.set(b, r); return r;
};
export const bottom = i => { const b = Math.floor(i / BLOCK); return DESK + b * BLOCK * STEP + block(b)[i - b * BLOCK]; };
export const thick = i => { const b = Math.floor(i / BLOCK), r = block(b); return r[i - b * BLOCK + 1] - r[i - b * BLOCK]; };
export const bought = i => hash(i & 4095, 21) < .4509;     // 917,964 of the two million, for 917,979; which ones is chance
export const plain = i => i === 0 ? lin(0x14243f) : PAL[Math.floor(hash(i & 4095, 3) * PAL.length)];
// Higher up the backs drift slowly through the hues, as sets of the same series do on a shelf.
export const colour = i => {
  const c = i > 0 && i <= 60 ? lin(BACKS[(i * 5 + 2) % COVERS]) : plain(i), k = Math.min(1, Math.max(0, (i - 300) / 1200)); if (!k) return c;
  const ph = .42 * Math.sin(i / 520) + .33 * Math.sin(i / 2900 + 1) + .9 * Math.sin(i / 17000 + 2), a = hash(i, 11) < .3 ? .5 * k : .06 * k;
  return c.map((v, j) => { const h = .42 + .40 * Math.cos(6.2832 * ([0, .36, .68][j] + ph)); return v + (h * h * 1.15 - v) * a; });
};
export const book = i => {
  const late = i - ALL + LATE, high = i >= ALL - 48, k = i === 0 ? KIND[3] : late === LATE - 1 ? KIND[2] : KIND.find(k => hash(i, 4) < k[3]);
  const y = bottom(i), a = y - DESK, j = hash(i, 5) - .5, q = hash(i, 6);
  let yaw = i === 0 ? Math.PI / 2 - .13 : (hash(i, 7) - .5) * (hash(i, 8) < .12 ? .42 : .15) + (q < .1 ? Math.PI : q < .15 ? Math.PI / 2 : 0); if (high) yaw = (late === LATE - 1 ? 3.3 : late >= 0 ? 3.16 : 2.98) + (hash(i, 7) - .5) * .3;
  return {
    y, T: thick(i), L: k[0], W: k[1], hard: k[2], c: late >= 0 ? lin(BRIGHT[late][0]) : colour(i), yaw,
    x: i === 0 ? 0 : j * .011 + .007 * Math.sin(a * 2.3 + 1) + .008 * Math.sin(a * .83),
    z: i === 0 ? 0 : (hash(i, 9) - .5) * .011 + .007 * Math.cos(a * 1.9) + .008 * Math.sin(a * .67 + 2) + (.128 - k[1]) * .4,
    title: late >= 0 ? TITLES + late : high ? TITLES + i % LONG.length : Math.floor(hash(i, 10) * TITLES), cover: i === 0 ? -1 : late >= 0 ? COVERS + late : (i * 5 + 2) % COVERS
  };
};

// Mesh: position = a * (L, T, W) + b.  Spine at +z, front cover at +y, head at +x.
export const mesh = hard => {
  const c = hard ? .0026 : .0007, e = hard ? .0007 : .0003, bulge = hard ? .0034 : .0006, inset = hard ? .0032 : .0003, V = [], I = [];
  const out = [], inn = [];     // [az, bz, ay, by, nz, ny, part]
  const o = (az, bz, ay, by, nz, ny, p) => out.push([az, bz, ay, by, nz, ny, p]);
  const n = (az, bz, ay, by, nz, ny) => inn.push([az, bz, ay, by, nz, ny, 4]);
  o(-.5, 0, 0, c / 2, -1, 0, 4); n(-.5, 0, 0, c / 2, -1, 0);
  o(-.5, 0, 0, e, -1, -.2, 4); n(-.5, 0, 0, c - e, -1, .2);
  o(-.5, e, 0, 0, -.2, -1, 3); n(-.5, e, 0, c, -.2, 1);
  o(-.5, .02, 0, 0, 0, -1, 3); n(-.5, .02, 0, c, 0, 1);
  o(.5, -.009, 0, 0, 0, -1, 3); n(.5, -.009, 0, c, 0, 1);
  const S = 10;
  for (let i = 0; i <= S; i++) {
    const a = -Math.PI / 2 + Math.PI * i / S, s = Math.sin(a), k = Math.cos(a), flat = Math.sign(s) * Math.min(1, Math.abs(s) * 1.02);
    const v = .5 + flat * .5, bz = -bulge + bulge * Math.pow(k, hard ? .8 : .35);
    o(.5, bz, v, 0, hard ? .35 + k : (i === 0 || i === S ? .3 : 1), hard ? s * .75 : (i === 0 ? -1 : i === S ? 1 : 0), 1);
    n(.5, bz - c, v, -flat * c, -k, -s);
  }
  o(.5, -.009, 1, 0, 0, 1, 0); n(.5, -.009, 1, -c, 0, -1);
  o(-.5, .02, 1, 0, 0, 1, 0); n(-.5, .02, 1, -c, 0, -1);
  o(-.5, e, 1, 0, -.2, 1, 0); n(-.5, e, 1, -c, -.2, -1);
  o(-.5, 0, 1, -e, -1, .2, 4); n(-.5, 0, 1, e - c, -1, -.2);
  o(-.5, 0, 1, -c / 2, -1, 0, 4); n(-.5, 0, 1, -c / 2, -1, 0);
  const put = (ax, bx, p, nx, k, part) => {
    const l = Math.hypot(nx, p[4] * k, p[5] * k) || 1;
    V.push(ax, p[2], p[0], bx, p[3], p[1], nx / l, p[5] * k / l, p[4] * k / l, part ?? p[6]); return V.length / 10 - 1;
  };
  const strip = P => {
    const rings = [[-.5, 0, -1, .25], [-.5, e, 0, 1], [.5, -e, 0, 1], [.5, 0, 1, .25]].map(([ax, bx, nx, k]) => P.map(p => put(ax, bx, p, nx, k)));
    for (let r = 0; r < 3; r++) for (let i = 0; i + 1 < P.length; i++) I.push(rings[r][i], rings[r][i + 1], rings[r + 1][i], rings[r + 1][i], rings[r][i + 1], rings[r + 1][i + 1]);
  };
  strip(out); strip(inn);
  for (const [ax, nx] of [[-.5, -1], [.5, 1]]) {
    const A = out.map(p => put(ax, 0, p, nx, 0, 4)), B = inn.map(p => put(ax, 0, p, nx, 0, 4));
    for (let i = 0; i + 1 < A.length; i++) I.push(A[i], A[i + 1], B[i], B[i], A[i + 1], B[i + 1]);
  }
  // Page block: fore-edge (slightly hollow when bound hard), head and tail.
  const F = 6, hollow = hard ? .0022 : .0002, edge = i => { const s = i / F * 2 - 1; return [-.5, inset + hollow * (1 - s * s), i / F, c * (1 - 2 * i / F), -1, s * .25 * hard, 2]; };
  const fore = [...Array(F + 1)].map((_, i) => edge(i));
  const l = fore.map(p => put(-.5, inset, p, 0, 1)), r = fore.map(p => put(.5, -inset, p, 0, 1));
  for (let i = 0; i < F; i++) I.push(l[i], l[i + 1], r[i], r[i], l[i + 1], r[i + 1]);
  for (const [ax, bx, nx] of [[-.5, inset, -1], [.5, -inset, 1]]) {
    const A = fore.map(p => put(ax, bx, p, nx, 0, 2)), B = fore.map(p => put(ax, bx, [.5, -bulge - c, p[2], p[3], 0, 0, 2], nx, 0, 2));
    for (let i = 0; i < F; i++) I.push(A[i], A[i + 1], B[i], B[i], A[i + 1], B[i + 1]);
  }
  return { v: new Float32Array(V), i: new Uint16Array(I) };
};

// Printed matter, drawn once with the system's own type. All titles are out of copyright in Japan.
const LIST = '吾輩は猫である 夏目漱石|坊っちゃん 夏目漱石|こころ 夏目漱石|三四郎 夏目漱石|草枕 夏目漱石|夢十夜 夏目漱石|羅生門 芥川龍之介|鼻 芥川龍之介|河童 芥川龍之介|蜘蛛の糸 芥川龍之介|地獄変 芥川龍之介|歯車 芥川龍之介|人間失格 太宰治|走れメロス 太宰治|斜陽 太宰治|津軽 太宰治|富嶽百景 太宰治|女生徒 太宰治|銀河鉄道の夜 宮沢賢治|風の又三郎 宮沢賢治|春と修羅 宮沢賢治|注文の多い料理店 宮沢賢治|舞姫 森鷗外|高瀬舟 森鷗外|山椒大夫 森鷗外|雁 森鷗外|阿部一族 森鷗外|たけくらべ 樋口一葉|にごりえ 樋口一葉|十三夜 樋口一葉|山月記 中島敦|李陵 中島敦|名人伝 中島敦|檸檬 梶井基次郎|冬の日 梶井基次郎|桜の樹の下には 梶井基次郎|堕落論 坂口安吾|白痴 坂口安吾|桜の森の満開の下 坂口安吾|高野聖 泉鏡花|草迷宮 泉鏡花|天守物語 泉鏡花|人間椅子 江戸川乱歩|押絵と旅する男 江戸川乱歩|怪人二十面相 江戸川乱歩|春琴抄 谷崎潤一郎|痴人の愛 谷崎潤一郎|陰翳礼讃 谷崎潤一郎|細雪 谷崎潤一郎|ドグラ・マグラ 夢野久作|瓶詰地獄 夢野久作|猫町 萩原朔太郎|月に吠える 萩原朔太郎|ごん狐 新美南吉|手袋を買いに 新美南吉|赤い蝋燭と人魚 小川未明|野ばら 小川未明|風立ちぬ 堀辰雄|美しい村 堀辰雄|破戒 島崎藤村|夜明け前 島崎藤村|若菜集 島崎藤村|武蔵野 国木田独歩|或る女 有島武郎|一房の葡萄 有島武郎|生れ出づる悩み 有島武郎|みだれ髪 与謝野晶子|一握の砂 石川啄木|悲しき玩具 石川啄木|病牀六尺 正岡子規|邪宗門 北原白秋|五重塔 幸田露伴|濹東綺譚 永井荷風|ふらんす物語 永井荷風|宮本武蔵 吉川英治|三国志 吉川英治|半七捕物帳 岡本綺堂|修禅寺物語 岡本綺堂|深夜の市長 海野十三|どんぐり 寺田寅彦|山羊の歌 中原中也|在りし日の歌 中原中也|蟹工船 小林多喜二|夫婦善哉 織田作之助|放浪記 林芙美子|浮雲 林芙美子|伸子 宮本百合子|蒲団 田山花袋|金色夜叉 尾崎紅葉|浮雲 二葉亭四迷|遠野物語 柳田国男|茶の本 岡倉天心'.split('|').map(s => s.split(' '));
const SERIF = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif', SANS = '"Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans JP",sans-serif';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const TALL = new Set('ー〜…―・');
const column = (g, s, x, y, size, gap = 1.06) => { for (const ch of s) { if (ch === 'ー') { g.save(); g.translate(x, y + size / 2); g.rotate(Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); } else g.fillText(ch, x, y + size / 2); y += size * gap; } return y; };
export const spines = () => {   // 3 x 46 strips; along x runs the length of the back, head at the left
  const W = 1024, H = 88, [c, g] = canvas(3 * W, 46 * H); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  LIST.forEach(([t, a], i) => {
    g.save(); g.translate((i >> 5 >= 0 && i >= 46 ? W : 0), (i % 46) * H + H / 2); g.rotate(-Math.PI / 2); // now +y runs along the back
    const f = i % 3 === 1 ? SANS : SERIF, w = i % 3 === 1 ? 700 : 600, size = Math.min(56, 560 / t.length / 1.08);
    g.font = `${w} ${size}px ${f}`; column(g, t, 0, 90, size, 1.08);
    g.font = `500 30px ${f}`; column(g, a, 0, 712, 30, 1.12);
    g.fillRect(-13, 940, 26, 26); g.fillStyle = '#000'; g.fillRect(-8, 945, 16, 16); g.fillStyle = '#fff';
    g.restore();
  });
  LONG.forEach((t, i) => {
    const p = t.split('/'), two = [p.slice(0, 2).join(''), p.slice(2).join('')], z = Math.min(37, 820 / Math.max(...two.map(x => x.length)) / 1.05);
    g.save(); g.translate(2 * W, i * H + H / 2); g.rotate(-Math.PI / 2); g.font = `700 ${z}px ${SANS}`; two.forEach((x, k) => column(g, x, 19 - k * 38, 70, z, 1.05));
    g.font = `700 34px ${SANS}`; g.fillText('1', 0, 958); g.lineWidth = 3; g.strokeStyle = '#fff'; g.beginPath(); g.arc(0, 957, 27, 0, 7); g.stroke(); g.restore();
  });
  return c;
};
export const front = () => {    // the first book: gilt on dark cloth
  const [c, g] = canvas(1024, 1448); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1448); g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 5; g.strokeRect(92, 92, 840, 1264); g.lineWidth = 2; g.strokeRect(108, 108, 808, 1232);
  g.font = `600 206px ${SERIF}`; column(g, '二百万冊', 512, 214, 206, 1.13);
  g.font = `500 40px ${SERIF}`; g.fillText('一', 512, 1262); g.lineWidth = 2; g.beginPath(); g.arc(512, 1260, 40, 0, 7); g.stroke();
  return c;
};
export const covers = () => {   // 7 x 4: twelve plain designs for the first books, eleven for the last, three cards written by the shop
  const w = 512, h = 724, [c, g] = canvas(w * 7, h * 4), at = (n, f) => { g.save(); g.translate(n % 7 * w, Math.floor(n / 7) * h); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.textAlign = 'center'; g.textBaseline = 'middle'; f(); g.restore(); }, pick = [6, 18, 33, 46, 57, 9, 67, 30, 74, 2, 53, 84], P = BACKS.map(v => '#' + v.toString(16).padStart(6, '0'));
  pick.forEach((k, i) => {
    const bg = P[i], ink = [0, 3, 5, 7, 8, 9, 11].includes(i) ? '#26221e' : '#f3ecdc', a2 = P[(i * 7 + 3) % 12], a3 = P[(i * 5 + 1) % 12];
    at(i, () => { g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (i % 4 === 0) { g.fillStyle = a2; g.beginPath(); g.arc(210, 470, 170, 0, 7); g.fill(); g.fillStyle = a3; g.beginPath(); g.arc(300, 540, 90, 0, 7); g.fill(); }
    if (i % 4 === 1) { for (let j = 0; j < 9; j++) { g.fillStyle = j % 2 ? a2 : a3; g.globalAlpha = .85; g.beginPath(); g.moveTo(-20, 420 + j * 36); for (let x = -20; x <= w + 20; x += 20) g.lineTo(x, 420 + j * 36 + 26 * Math.sin(x * .013 + j * .8)); g.lineTo(w + 20, h); g.lineTo(-20, h); g.fill(); } g.globalAlpha = 1; }
    if (i % 4 === 2) { g.strokeStyle = a2; g.lineWidth = 10; for (let j = 0; j < 14; j++) { g.beginPath(); g.moveTo(40 + j * 24, h); g.lineTo(40 + j * 24, 250 + 190 * hash(i, j)); g.stroke(); } g.fillStyle = a3; g.fillRect(0, 610, w, 114); }
    if (i % 4 === 3) { g.fillStyle = a2; g.beginPath(); g.moveTo(0, 600); g.lineTo(190, 330); g.lineTo(300, 470); g.lineTo(380, 390); g.lineTo(w, 580); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = a3; g.beginPath(); g.arc(130, 210, 62, 0, 7); g.fill(); }
    const [t, a] = LIST[k], s = Math.min(76, 520 / t.length); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `600 ${s}px ${SERIF}`; column(g, t, w - 92, 60, s, 1.08); g.font = `500 28px ${SERIF}`; column(g, a, w - 170, 90, 28, 1.1); });
  });
  const css = v => '#' + v.toString(16).padStart(6, '0');
  BRIGHT.forEach((q, i) => at(COVERS + i, () => {
    const [a, b, d] = q.map(css), last = i === LATE - 1; g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
    if (last) { g.fillStyle = d; g.beginPath(); g.arc(140, 980, 420, 0, 7); g.fill(); g.fillStyle = b; g.fillRect(136, 60, 9, 540); for (let j = 0; j < 46; j++) { g.globalAlpha = .4 + .6 * hash(j, 41); g.beginPath(); g.arc(hash(j, 42) * w, hash(j, 43) * 520, 1.6 + 2.4 * hash(j, 44), 0, 7); g.fill(); } g.globalAlpha = 1; }
    else if (i % 3 === 0) { for (let j = 0; j < 9; j++) { const x = -330 + j * 104; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 40, h); g.lineTo(x + 40 + 330, 330); g.lineTo(x + 330, 330); g.fill(); } g.fillStyle = d; g.beginPath(); g.arc(170, 520, 128, 0, 7); g.fill(); }
    else if (i % 3 === 1) { for (let y = 0; y < 22; y++) for (let x = 0; x < 15; x++) { g.beginPath(); g.arc(x * 36 + (y & 1) * 18, h - y * 32, 15 * (1 - y / 22), 0, 7); g.fill(); } g.fillStyle = d; g.beginPath(); g.moveTo(40, 640); g.lineTo(150, 380); g.lineTo(290, 640); g.fill(); }
    else { g.beginPath(); g.moveTo(0, 430); g.bezierCurveTo(180, 330, 300, 560, w, 420); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = d; g.beginPath(); g.arc(130, 480, 92, 0, 7); g.fill(); g.fillRect(60, 560, 140, h); }
    const dark = last || [3, 4, 7].includes(i), L = LONG[i].split('/'), z = 74; g.font = `900 ${z}px ${SANS}`; g.lineJoin = 'round';
    for (const pass of [0, 1]) L.forEach((x, k) => { let y = 44 + k * 14; for (const ch of x) { const X = w - 66 - k * 88, Y = y + z / 2, o = '、。'.includes(ch) ? z * .55 : 0; if (pass) { g.fillStyle = dark ? '#fff' : '#241d26'; g.fillText(ch, X + o, Y - o); } else { g.lineWidth = 15; g.strokeStyle = dark ? a : '#fff'; g.strokeText(ch, X + o, Y - o); } y += z * (o ? .6 : 1.02); } });
  }));
  const HAND = `"Klee","YuKyokasho Yoko","Klee One","UD Digi Kyokasho N-R",${SANS}`;
  [['#fff8dc', '#d8392f', '書店員の', 'いちおし'], ['#fdf0f3', '#2d6fb0', '一気読み', 'にご注意'], ['#f2f8e4', '#d9702a', '続きが', '出ました']].forEach(([bg, ink, a, b], i) => at(COVERS + LATE + i, () => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = ink; g.lineWidth = 12; g.beginPath(); g.moveTo(26, 30); g.lineTo(w - 30, 24); g.lineTo(w - 24, h - 28); g.lineTo(30, h - 24); g.closePath(); g.stroke();
    g.fillStyle = '#2a2624'; g.font = `600 88px ${HAND}`; g.fillText(a, w / 2, 452); g.fillStyle = ink; g.font = `600 104px ${HAND}`; g.fillText(b, w / 2, 566); g.lineWidth = 9; g.beginPath(); g.moveTo(64, 644); for (let x = 64; x <= w - 64; x += 16) g.lineTo(x, 644 + 7 * Math.sin(x * .05)); g.stroke();
  }));
  return c;
};
