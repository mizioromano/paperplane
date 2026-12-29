// Motore di piegatura del «Generatore di aeroplani di carta»: piega un A4 strato per strato.
// Da qui escono sia le linee da stampare sia la forma, il peso e il baricentro dell'aeroplano che vola.
export const W = 210, H = 297, C = 105;
// Foglio in orizzontale: stesso asse di mezzo (x = 105), 297 mm di larghezza e 210 di altezza
export const WIDE = [C - 148.5, 0, C + 148.5, 210], frame = def => def.wide ? WIDE : [0, 0, W, H];
const T = Math.tan(Math.PI / 8), I = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
export const ap = (M, p) => [M.a * p[0] + M.c * p[1] + M.e, M.b * p[0] + M.d * p[1] + M.f];
const comp = (R, M) => ({ a: R.a * M.a + R.c * M.b, b: R.b * M.a + R.d * M.b, c: R.a * M.c + R.c * M.d, d: R.b * M.c + R.d * M.d, e: R.a * M.e + R.c * M.f + R.e, f: R.b * M.e + R.d * M.f + R.f });
export function reflM(p1, p2) { let ux = p2[0] - p1[0], uy = p2[1] - p1[1]; const l = Math.hypot(ux, uy); ux /= l; uy /= l; const a = ux * ux - uy * uy, b = 2 * ux * uy, d = -a; return { a, b, c: b, d, e: p1[0] - (a * p1[0] + b * p1[1]), f: p1[1] - (b * p1[0] + d * p1[1]) }; }
export function sfn(p1, p2) { const dx = p2[0] - p1[0], dy = p2[1] - p1[1], l = Math.hypot(dx, dy); return p => (dx * (p[1] - p1[1]) - dy * (p[0] - p1[0])) / l; }
export function area(P) { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); }
export const cen = P => [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
export function split(P, g) {
  const pos = [], neg = [], cuts = [], E = 1e-7;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], sa = g(a), sb = g(b);
    if (sa >= -E) pos.push(a); if (sa <= E) neg.push(a); if (Math.abs(sa) <= E) cuts.push(a);
    if ((sa > E && sb < -E) || (sa < -E && sb > E)) { const t = sa / (sa - sb), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; pos.push(p); neg.push(p); cuts.push(p); }
  }
  return { pos, neg, cuts };
}
function far(pts) { let best = [pts[0], pts[1]], m = -1; for (const a of pts) for (const b of pts) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > m) { m = d; best = [a, b]; } } return best; }
const STRIP = { a: 0, b: 1, c: -1, d: 0, e: 372, f: 105 }; // striscia di coda: tagliata dal fondo del foglio e girata di 90°
const sideOf = F => (F.strip ? 372 - cen(F.poly)[1] : cen(F.poly)[0]) < C ? 'L' : 'R';
export const okF = (F, fd) => (!fd.only || sideOf(F) === fd.only) && (!fd.onlyTag || F.tags.includes(fd.onlyTag));

export function simulate(def) {
  const [fx0, , fx1, fh] = frame(def), bottom = def.cut || fh; // la rondine usa la striscia in fondo al foglio come coda
  let facets = [{ poly: [[fx0, 0], [fx1, 0], [fx1, bottom], [fx0, bottom]], M: I, flip: false, z: 0, tags: [] }];
  const creases = [], states = [];
  def.steps.forEach((st, si) => {
    states.push(facets);
    if (st.insert) facets = [...facets, { poly: [[0, H - 60], [W, H - 60], [W, H], [0, H]], M: STRIP, flip: false, strip: true, z: Math.max(...facets.map(f => f.z)) + 1, tags: [] }];
    (st.folds || []).forEach((fd, fi) => {
      const f0 = sfn(fd.line[0], fd.line[1]), ms = Math.sign(f0(fd.move)), R = reflM(fd.line[0], fd.line[1]), keep = [], moved = [];
      for (const F of facets) {
        if (!okF(F, fd)) { keep.push(F); continue; }
        const g = p => ms * f0(ap(F.M, p)), { pos, neg, cuts } = split(F.poly, g);
        if (area(pos) > .05 && area(neg) > .05) {
          if (cuts.length >= 2) { const [a, b] = far(cuts); creases.push({ a, b, type: ((fd.dir === 'front') !== F.flip) ? 'V' : 'M', step: si + 1, fold: fi }); }
          if (fd.creaseOnly) { keep.push(F); continue; }
          keep.push({ ...F, poly: neg }); moved.push({ ...F, poly: pos });
        } else if (!fd.creaseOnly && g(cen(F.poly)) > 0) moved.push(F); else keep.push(F);
      }
      if (moved.length) {
        const zs = facets.map(f => f.z), mz = moved.map(f => f.z), mxA = Math.max(...zs), mnA = Math.min(...zs), mxM = Math.max(...mz), mnM = Math.min(...mz);
        for (const m of moved) keep.push({ poly: m.poly, M: comp(R, m.M), flip: !m.flip, z: fd.dir === 'front' ? mxA + 1 + (mxM - m.z) : mnA - 1 - (m.z - mnM), tags: fd.tag ? [...m.tags, fd.tag] : m.tags });
      }
      facets = keep;
    });
  });
  states.push(facets);
  return { creases, states };
}

const V = x => [[x, 0], [x, H]], Hz = y => [[0, y], [W, y]];
const S = {
  crease: () => ({ text: 'Piega a metà per il lungo sulla linea 1 e riapri. Serve solo a segnare il centro.', folds: [{ line: V(C), move: [0, 0], dir: 'front', creaseOnly: true }] }),
  corners: n => ({ text: `Porta i due angoli in alto sulla linea centrale (linee ${n}).`, folds: [{ line: [[C, 0], [0, C]], move: [0, 0], dir: 'front' }, { line: [[C, 0], [W, C]], move: [W, 0], dir: 'front' }] }),
  half: (n, extra = '') => ({ flat: true, text: `Piega a metà all'indietro lungo la linea ${n} (a monte): le pieghe fatte restano all'esterno.${extra}`, folds: [{ line: V(C), move: [W, H / 2], dir: 'back' }] }),
  wings: (n, k) => ({ text: `Abbassa le ali, una per lato, lungo le linee ${n} a ${k} mm dal dorso (chiglia).`, folds: [{ line: V(C - k), move: [0, H / 2], dir: 'front', only: 'L' }, { line: V(C - k), move: [0, H / 2], dir: 'back', only: 'R' }] }),
  winglets: (n, k, w, hw = C) => { const x = C - 2 * k + hw - w; return { text: `Piega all'insù le estremità delle ali lungo le linee ${n} (${w} mm): danno stabilità.`, folds: [{ line: V(x), move: [W, H / 2], dir: 'back', only: 'L' }, { line: V(x), move: [W, H / 2], dir: 'front', only: 'R' }] }; }
};
const end = (s, p, wl, hw) => { const n = s.length; s.push(S.half(n + 1), S.wings(n + 2, p.keel)); if (wl.on) s.push(S.winglets(n + 3, p.keel, wl.w, hw)); return s; };
const keel = def => ({ k: 'keel', label: 'Altezza fusoliera', min: 15, max: 40, def });

export const MODELS = {
  freccia: { name: 'Freccia', sub: 'Il dardo classico, veloce e dritto', params: [keel(24)],
    build: (p, wl) => ({ steps: end([S.crease(), S.corners(2), { text: 'Porta di nuovo i bordi inclinati sulla linea centrale (linee 3). La punta diventa più affilata.', folds: [{ line: [[C, 0], [C - H * T, H]], move: [0, 150], dir: 'front' }, { line: [[C, 0], [C + H * T, H]], move: [W, 150], dir: 'front' }] }], p, wl) }) },
  nakamura: { name: 'Nakamura', sub: 'Plana a lungo, molto stabile', params: [{ k: 'lock', label: 'Punto d\'incontro angoli', min: 150, max: 190, def: 172 }, keel(22)],
    build: (p, wl) => {
      const A = [0, C], B = [W, C], P = [C, p.lock], bis = X => { const m = [(X[0] + P[0]) / 2, (X[1] + P[1]) / 2], dx = P[0] - X[0], dy = P[1] - X[1]; return [m, [m[0] - dy, m[1] + dx]]; }, ly = (p.lock + 2 * C) / 2;
      const s = [S.crease(), S.corners(2),
        { text: 'Piega la punta verso il basso lungo la linea 3, sul bordo inferiore dei due triangoli.', folds: [{ line: Hz(C), move: [C, 0], dir: 'front', tag: 'tip' }] },
        { text: 'Porta i due nuovi angoli in alto verso il centro (linee 4): si incontrano sopra la punta, che resta visibile sotto.', folds: [{ line: bis(A), move: A, dir: 'front' }, { line: bis(B), move: B, dir: 'front' }] },
        { text: 'Ripiega la punta in su sopra gli angoli (linea 5): è il «blocco» che li tiene fermi.', folds: [{ line: Hz(ly), move: [C, H], dir: 'front', onlyTag: 'tip' }] }];
      return { steps: end(s, p, wl) };
    } },
  aliante: { name: 'Aliante', sub: 'Largo e rettangolare, plana a lungo', wide: true, params: [{ k: 'roll', label: 'Banda da arrotolare', min: 18, max: 22, def: 21 }, { ...keel(16), max: 26 }],
    build: (p, wl) => { const b = p.roll, L = WIDE[0], R = WIDE[2], y = 5 * b; return { wide: true, clip: .5, steps: end([
      { ...S.crease(), text: 'Tieni il foglio in orizzontale. Piegalo a metà sulla linea 1 e riapri: serve solo a segnare il centro.' },
      { text: `Piega in giù il bordo lungo in alto, sulla linea 2 (banda di ${b} mm).`, folds: [{ line: Hz(b), move: [C, 0], dir: 'front' }] },
      ...[3, 4, 5, 6].map((n, i) => ({ text: n === 3 ? 'Arrotola ancora in giù la stessa banda, lungo la linea 3.' : n === 6 ? 'Ultima volta, lungo la linea 6. Schiaccia bene: è il peso che tiene giù il muso.' : `Arrotola ancora, lungo la linea ${n}.`, folds: [{ line: Hz(b * (i + 2)), move: [C, b * (i + 1)], dir: 'front' }] })),
      { text: 'Piega in dentro i due angoli davanti (linee 7).', folds: [{ line: [[L + 58, y], [L, y + 38]], move: [L, y], dir: 'front' }, { line: [[R - 58, y], [R, y + 38]], move: [R, y], dir: 'front' }] }], p, wl, 148.5).concat({ clip: true, text: 'Infila una graffetta piccola (mezzo grammo) sul muso, sulla chiglia: senza, si impenna e perde quota.' }) }; } },
  rondine: { name: 'Rondine', sub: 'Ali larghe e coda, serve un taglio', cut: true, params: [{ ...keel(16), max: 24 }],
    build: (p, wl) => ({ cut: H - 60, steps: end([
      { text: 'Taglia il foglio lungo la linea nera: la striscia da 6 cm in fondo sarà la coda.', scissors: true }, 
      { ...S.crease(), text: 'Piega a metà per il lungo il foglio grande sulla linea 2 e riapri. Serve solo a segnare il centro.' }, S.corners(3),
      { text: 'Piega la punta verso il basso lungo la linea 4, sul bordo inferiore dei due triangoli.', folds: [{ line: Hz(C), move: [C, 0], dir: 'front' }] },
      { text: 'Infila la striscia al centro, fino al bordo davanti, e fermala con un pezzetto di nastro. Dietro deve sporgere quasi 8 cm.', insert: true },
      { text: 'Piega in dentro i due angoli davanti (linee 6): tengono ferma la coda e affusolano il muso.', folds: [{ line: [[C - 45, C], [0, C + 60]], move: [0, C], dir: 'front' }, { line: [[C + 45, C], [W, C + 60]], move: [W, C], dir: 'front' }] }], p, wl) }) },
  acrobata: { name: 'Acrobata', sub: 'Corto e largo, fa il giro della morte', params: [{ k: 'band', label: 'Banda da arrotolare', min: 24, max: 42, def: 38 }, keel(20)],
    build: (p, wl) => { const b = p.band; return { steps: end([S.crease(),
      { text: `Piega in giù il bordo superiore lungo la linea 2 (banda di ${b} mm).`, folds: [{ line: Hz(b), move: [C, 0], dir: 'front' }] },
      { text: 'Piega ancora in giù la stessa banda lungo la linea 3.', folds: [{ line: Hz(2 * b), move: [C, b], dir: 'front' }] },
      { text: 'E ancora una volta lungo la linea 4: il muso diventa spesso e pesante.', folds: [{ line: Hz(3 * b), move: [C, 2 * b], dir: 'front' }] },
      { text: 'Piega in dentro i due angoli davanti (linee 5).', folds: [{ line: [[C - 50, 3 * b], [0, 3 * b + 55]], move: [0, 3 * b], dir: 'front' }, { line: [[C + 50, 3 * b], [W, 3 * b + 55]], move: [W, 3 * b], dir: 'front' }] }], p, wl) }; } },
  anello: { name: 'Anello', sub: 'Un tubo che vola, senza ali', ring: true, params: [],
    build: () => ({ ring: true, steps: [
      { text: 'Piega in giù il bordo superiore lungo la linea 1, a 88 mm dal bordo.', folds: [{ line: Hz(88), move: [C, 0], dir: 'front' }] },
      ...[2, 3, 4, 5].map((n, i) => ({ text: n === 2 ? 'Piega in giù una banda di 26 mm lungo la linea 2.' : `Continua ad arrotolare la banda, linea ${n}.${n === 5 ? ' Schiaccia bene: è il bordo pesante, che vola davanti.' : ''}`, folds: [{ line: Hz(88 + 26 * (i + 1)), move: [C, 88 + 26 * i], dir: 'front' }] })),
      { text: 'Struscia il foglio sul bordo di un tavolo per ammorbidirlo, poi chiudilo ad anello con la banda all\'interno. Infila un\'estremità nell\'altra per 1 cm e ferma con il nastro.', roll: true }] }) },
};
export const defaults = id => ({ p: Object.fromEntries(MODELS[id].params.map(q => [q.k, q.def])), wl: { on: id === 'aliante', w: 14 } });

// Dal foglio piegato alla forma in volo: contorni di ali e chiglia, strati, peso, baricentro e inerzia.
// Misure salvate da una versione precedente del modello: si scartano se i parametri non sono più gli stessi
export const valid = (id, f) => !!f?.p && !!f.wl && MODELS[id].params.length === Object.keys(f.p).length && MODELS[id].params.every(q => f.p[q.k] >= q.min && f.p[q.k] <= q.max);
export function derive(id, { p, wl } = defaults(id), dihedral = 8) {
  const def = MODELS[id].build(p, wl), sim = simulate(def), flat = sim.states[def.ring ? sim.states.length - 1 : def.steps.findIndex(s => s.flat)];
  const F = flat.map(f => ({ q: f.poly.map(u => ap(f.M, u)), poly: f.poly, M: f.M, z: f.z, strip: f.strip })), y0 = Math.min(...F.flatMap(f => f.q.map(u => u[1])));
  const range = (list, x) => { let a = 1e9, b = -1e9; for (const f of list) f.q.forEach((u, i) => { const v = f.q[(i + 1) % f.q.length]; if ((u[0] <= x) !== (v[0] <= x)) { const y = u[1] + (x - u[0]) / (v[0] - u[0]) * (v[1] - u[1]); a = Math.min(a, y); b = Math.max(b, y); } }); return [a - y0, b - y0]; };
  const outline = (list, s0, s1) => { // [distanza dal piano di mezzo, distanza dal muso], ripulito dai punti allineati
    const le = [], te = [], n = 60; for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, r = range(list, C + Math.min(s1 - .05, Math.max(s0 + .05, s))); if (r[0] > 1e8) continue; le.push([s - s0, r[0]]); te.push([s - s0, r[1]]); }
    const thin = l => l.filter((q, i) => !i || i === l.length - 1 || Math.abs((l[i + 1][1] - l[i - 1][1]) / 2 - (q[1] - l[i - 1][1])) > .06); return [...thin(le), ...thin(te).reverse()].map(q => [q[0] / 1000, q[1] / 1000]);
  };
  const main = F.filter(f => !f.strip), strip = F.filter(f => f.strip), out = { id, mass: 0 }, k = def.ring ? 0 : p.keel, L = Math.max(...main.flatMap(f => f.q.map(u => u[1]))) - y0;
  out.y0 = y0; out.layers = F.map(f => ({ ...f, q: f.q.map(u => [u[0] - C, u[1] - y0]) }));
  // punti di massa ogni 4 mm
  const pts = [], st = 4, dh = dihedral * Math.PI / 180, R = W - 10, HW = def.wide ? 148.5 : C, semi = HW - k, tip = wl.on ? wl.w : 0;
  const has = (q, x, y) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
  for (const f of out.layers) for (let x = -HW + st / 2; x < HW; x += st) for (let y = st / 2; y < 330; y += st) if (has(f.q, x, y)) {
    const s = Math.abs(x), sg = Math.sign(x); let X, Y;
    if (def.ring) { const a = x / R * 2 * Math.PI, r = R / 2 / Math.PI; X = Math.sin(a) * r; Y = Math.cos(a) * r; }
    else if (s < k) { X = 0; Y = s - k; } else { const u = Math.min(s - k, semi - tip), up = Math.max(0, s - k - (semi - tip)); X = sg * u * Math.cos(dh); Y = u * Math.sin(dh) + up; }
    pts.push([X / 1000, Y / 1000, y / 1000]);
  }
  const w = 80e-9 * W * H / pts.length; pts.forEach(q => q.push(w)); if (def.clip) pts.push([0, -k / 2000, .008, def.clip / 1000]);
  const m = out.mass = pts.reduce((a, q) => a + q[3], 0), c = [0, 1, 2].map(i => pts.reduce((a, q) => a + q[i] * q[3], 0) / m); c[0] = 0; if (def.ring) c[1] = 0; out.cg = c;
  const I = [0, 0, 0]; for (const q of pts) { const a = q[0], b = q[1] - c[1], d = q[2] - c[2]; I[0] += q[3] * (b * b + d * d); I[1] += q[3] * (a * a + d * d); I[2] += q[3] * (a * a + b * b); } out.inertia = I;
  out.L = L / 1000; out.clip = def.clip;
  if (def.ring) { out.ring = R / 2 / Math.PI / 1000; out.span = 2 * out.ring; return out; }
  out.k = k / 1000; out.tip = tip / 1000; out.wings = [outline(main, k, HW - tip)]; out.keel = outline(F, 0, k);
  if (strip.length) { const h = 30, a = L / 1000, b = (L + 0) / 1000, e = (Math.max(...strip[0].q.map(u => u[1])) - y0) / 1000; out.wings.push([[0, a], [(h - k) / 1000, b], [(h - k) / 1000, e], [0, e]]); out.L = e; }
  out.span = 2 * (semi - tip) / 1000; return out;
}
