// I modelli piegati da un foglio A4 da 80 g/m² (circa 5 grammi).
// Contorni in metri: [apertura dalla chiglia, distanza dal muso].
import { Vector3 } from 'three';
import { strips } from './aero.js';

const D = Math.PI / 180;
export const TYPES = [
  { id: 'freccia', name: 'Freccia', note: 'Veloce e dritta', paper: 'quadretti', mass: .005, cg: 0.43, flap: 1.5, dihedral: 8,
    wings: [[[0, 0], [.007, 0], [.068, .285], [.068, .297], [0, .297]]], keel: [[0, 0], [.012, 0], [.036, .297], [0, .297]], lengthK: .06,
    folds: [[[0, .004], [.03, .125], [0, .2]]] },
  { id: 'nakamura', name: 'Nakamura', note: 'Equilibrato, facile', paper: 'righe', mass: .005, cg: 0.37, flap: 2, dihedral: 8,
    wings: [[[0, 0], [.02, 0], [.092, .125], [.092, .205], [0, .205]]], keel: [[0, 0], [.02, 0], [.03, .205], [0, .205]], lengthK: .06,
    folds: [[[0, .001], [.0195, .001], [.055, .063], [0, .1]]] },
  { id: 'aliante', name: 'Aliante', note: 'Lento, plana a lungo', paper: 'bianca', mass: .005, cg: 0.3, flap: 2, dihedral: 7, tip: .018,
    wings: [[[0, 0], [.075, .004], [.118, .03], [.118, .125], [0, .125]]], keel: [[0, 0], [.016, 0], [.024, .125], [0, .125]], lengthK: .06,
    folds: [[[0, .001], [.074, .005], [.085, .034], [0, .034]]] },
  { id: 'rondine', name: 'Rondine', note: 'Ali larghe e coda', paper: 'azzurra', mass: .005, cg: 0.28, flap: 1, dihedral: 9,
    wings: [[[0, 0], [.02, .004], [.105, .05], [.108, .105], [0, .105]], [[0, .105], [.022, .105], [.034, .215], [.012, .198], [0, .198]]],
    keel: [[0, 0], [.02, 0], [.016, .198], [0, .198]], lengthK: .05,
    folds: [[[0, .001], [.02, .005], [.06, .027], [.06, .05], [0, .05]]] },
  { id: 'acrobata', name: 'Acrobata', note: 'Lancialo forte: fa il giro', paper: 'gialla', mass: .005, cg: 0.44, flap: 14, dihedral: 6,
    wings: [[[0, 0], [.03, 0], [.1, .095], [.1, .16], [0, .16]]], keel: [[0, 0], [.018, 0], [.026, .16], [0, .16]], lengthK: .06,
    folds: [[[0, .001], [.029, .001], [.064, .049], [0, .049]]] },
  { id: 'anello', name: 'Anello', note: 'Un tubo che vola', paper: 'rosa', mass: .0035, cg: 0.32, flap: 0, ring: .036, len: .085, lengthK: .07 },
];

for (const T of TYPES) build(T);

export function build(T) {
  const panels = [], cp = [];
  if (T.ring) {
    // ala ad anello: 12 lastre disposte in cerchio
    const n = 12, R = T.ring;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, nx = Math.sin(a), ny = Math.cos(a);
      panels.push({ mid: new Vector3(nx * R, ny * R, T.len / 2), n: new Vector3(nx, ny, 0), chord: T.len, area: T.len * 2 * Math.PI * R / n, ar: 1.7, flap: 0, cd0: .03, tag: 'ring' });
      if (i % 2 === 0) for (const z of [0, T.len]) cp.push([nx * R, ny * R, z]);
    }
    T.length = T.len; T.span = 2 * R; T.top = 0;
  } else {
    const dh = T.dihedral * D, main = T.wings[0], L = T.keel.reduce((a, p) => Math.max(a, p[1]), 0);
    T.length = L; T.span = 2 * Math.max(...main.map(p => p[0]));
    const area = o => Math.abs(o.reduce((a, p, i) => { const q = o[(i + 1) % o.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
    T.wings.forEach((o, k) => {
      const sp = 2 * Math.max(...o.map(p => p[0])), ar = sp * sp / (2 * area(o));
      for (const s of [1, -1]) {
        const last = k === T.wings.length - 1;
        const st = strips({ outline: o, root: [0, 0], dir: [s * Math.cos(dh), Math.sin(dh)], ar, flap: last ? T.flap * D * (k ? 2 : 1) : 0, tag: last ? 'wing' : 'front', n: k ? 2 : 6 });
        st.forEach((p, i) => p.outer = i >= st.length / 2);
        panels.push(...st);
        for (const p of o) if (p[0] > sp * .3) cp.push([s * p[0] * Math.cos(dh), p[0] * Math.sin(dh), p[1]]);
      }
    });
    // chiglia: verticale, sotto le ali
    panels.push(...strips({ outline: T.keel, root: [0, 0], dir: [0, -1], ar: .5, cd0: .035, tag: 'fin', n: 2 }));
    cp.push([0, 0, 0], [0, -T.keel[1][0], .002], [0, -T.keel[2][0], L], [0, 0, L]);
    if (T.tip) {
      const x = T.span / 2, z0 = main[2][1], z1 = main[3][1], h = x * Math.sin(dh);
      for (const s of [1, -1]) panels.push({ mid: new Vector3(s * x * Math.cos(dh), h + T.tip / 2, (z0 + z1) / 2), n: new Vector3(1, 0, 0), chord: z1 - z0, area: T.tip * (z1 - z0), ar: .8, flap: 0, cd0: .025, tag: 'tip' });
    }
  }
  const y0 = T.ring ? 0 : -.004;                       // il baricentro sta poco sotto le ali
  T.cgPos = new Vector3(0, y0, T.cg * T.length);
  for (const p of panels) p.pos = p.mid.clone().sub(T.cgPos);
  T.panels = panels;
  T.contacts = cp.map(p => new Vector3(...p).sub(T.cgPos));
  const m = T.mass, L2 = T.length ** 2, b2 = T.span ** 2;
  T.inertia = T.ring ? [m * (T.ring ** 2 / 2 + L2 * .06), m * (T.ring ** 2 / 2 + L2 * .06), m * T.ring ** 2]
    : [m * T.lengthK * L2, m * (T.lengthK * L2 + .035 * b2), m * .035 * b2];
  return T;
}
