// I sei modelli che volano. La forma non è disegnata a mano: esce dalle stesse pieghe del foglio da stampare.
import { Vector3 } from 'three';
import { strips } from './aero.js';
import { derive, defaults, MODELS } from './pieghe.js';

const D = Math.PI / 180;
// flap: gradi di cui si piega in su il bordo posteriore delle ali (10 mm di lembo), come si fa con quelli veri
export const TYPES = [
  { id: 'freccia', note: 'Veloce e dritta', paper: 'quadretti', flap: 6, dihedral: 8 },
  { id: 'nakamura', note: 'Equilibrato, facile', paper: 'righe', flap: 2, dihedral: 8 },
  { id: 'aliante', note: 'Muso pesante, regolare', paper: 'bianca', flap: 1, dihedral: 7 },
  { id: 'rondine', note: 'Ali larghe e coda', paper: 'azzurra', flap: 0, dihedral: 9 },
  { id: 'acrobata', note: 'Lancialo forte: fa il giro', paper: 'gialla', flap: 6, dihedral: 6 },
  { id: 'anello', note: 'Un tubo che vola', paper: 'rosa', flap: 0, dihedral: 0 },
];
for (const T of TYPES) { T.name = MODELS[T.id].name; build(T); }

// shape: misure scelte nella pagina di stampa, se diverse da quelle di partenza
export function build(T, shape = defaults(T.id)) {
  const S = T.S = derive(T.id, shape, T.dihedral), panels = [], cp = [], dh = T.dihedral * D, sn = Math.sin(dh), cs = Math.cos(dh);
  T.shape = null; T.length = S.L; T.span = S.span; T.mass = S.mass; T.inertia = S.inertia;
  if (S.ring) {
    const n = 12, R = S.ring; // ala ad anello: 12 lastre disposte in cerchio
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, nx = Math.sin(a), ny = Math.cos(a);
      panels.push({ mid: new Vector3(nx * R, ny * R, S.L / 2), n: new Vector3(nx, ny, 0), chord: S.L, area: S.L * 2 * Math.PI * R / n, ar: 1.5, flap: 0, cd0: .03, tag: 'ring' });
      if (i % 2 === 0) for (const z of [0, S.L]) cp.push([nx * R, ny * R, z]);
    }
  } else {
    const area = o => Math.abs(o.reduce((a, p, i) => { const q = o[(i + 1) % o.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
    S.wings.forEach((o, k) => {
      const sp = 2 * Math.max(...o.map(p => p[0])), ar = k ? 1 : sp * sp / (2 * area(o)), last = k === S.wings.length - 1;
      for (const s of [1, -1]) {
        const st = strips({ outline: o, root: [0, 0], dir: [s * cs, sn], ar, flap: last ? T.flap * D * (k ? 2 : 1) : 0, tag: last ? 'wing' : 'front', n: k ? 2 : 6 });
        st.forEach((p, i) => p.outer = i >= st.length / 2); panels.push(...st);
        for (const p of o) if (p[0] > sp * .3) cp.push([s * p[0] * cs, p[0] * sn, p[1]]);
      }
    });
    // chiglia: verticale, sotto le ali
    panels.push(...strips({ outline: S.keel.map(p => [S.k - p[0], p[1]]), root: [0, 0], dir: [0, -1], ar: .5, cd0: .035, tag: 'fin', n: 2 }));
    const kz = S.keel.filter(p => p[0] < .001).map(p => p[1]); cp.push([0, 0, Math.min(...S.wings[0].filter(p => p[0] < .001).map(p => p[1]))], [0, -S.k, Math.min(...kz)], [0, -S.k, Math.max(...kz)], [0, 0, S.L]);
    if (S.tip) {
      const x = S.span / 2, zs = S.wings[0].filter(p => p[0] > x - .001).map(p => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs); T.tipZ = [z0, z1];
      for (const s of [1, -1]) panels.push({ mid: new Vector3(s * x * cs, x * sn + S.tip / 2, (z0 + z1) / 2), n: new Vector3(1, 0, 0), chord: z1 - z0, area: S.tip * (z1 - z0), ar: .8, flap: 0, cd0: .025, tag: 'tip' });
    }
  }
  T.cgPos = new Vector3(...S.cg);
  for (const p of panels) p.pos = p.mid.clone().sub(T.cgPos);
  T.panels = panels; T.contacts = cp.map(p => new Vector3(...p).sub(T.cgPos)); return T;
}
