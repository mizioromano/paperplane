// Fisica del volo: corpo rigido a 6 gradi di libertà, con forze calcolate striscia per striscia.
// Assi del corpo: avanti -Z, su +Y, destra +X. Unità SI (metri, chili, secondi).
import { Vector3, Quaternion } from 'three';

export const RHO = 1.2, G = 9.81, DT = 1 / 1000;
const V3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

// Una superficie (ala, coda, chiglia) diventa una fila di strisce.
// outline: contorno [apertura, distanza dal muso]; root: punto d'attacco; dir: verso dell'apertura.
export function strips({ outline, root, dir, ar, flap = 0, cd0 = .025, n = 5, tag }) {
  const smax = Math.max(...outline.map(p => p[0])), out = [];
  for (let i = 0; i < n; i++) {
    const s = (i + .5) / n * smax, zs = [];
    outline.forEach((p, k) => {
      const q = outline[(k + 1) % outline.length];
      if ((p[0] <= s) !== (q[0] <= s)) zs.push(p[1] + (s - p[0]) / (q[0] - p[0]) * (q[1] - p[1]));
    });
    if (zs.length < 2) continue;
    const le = Math.min(...zs), chord = Math.max(...zs) - le;
    if (chord < .002) continue;
    const mid = V3(root[0] + dir[0] * s, root[1] + dir[1] * s, le + chord / 2);
    // normale: perpendicolare all'apertura e alla corda
    const nrm = V3(dir[1] * -1, dir[0], 0).normalize();
    if (nrm.y < 0) nrm.negate();
    out.push({ mid, n: nrm, chord, area: chord * smax / n, ar, flap, cd0, tag });
  }
  return out;
}

const vr = V3(), t = V3(), lift = V3(), f = V3(), r = V3(), tmp = V3();

// Coefficienti di una lastra sottile di carta a basso numero di Reynolds: portanza lineare
// a piccoli angoli, stallo graduale, poi lastra piana. Sotto allungamento 1,5 i vortici ritardano lo stallo.
export function coeff(s, ar, flap, cd0, ge = 1) {
  const c = Math.sqrt(Math.max(0, 1 - s * s)), al = Math.asin(Math.min(1, Math.abs(s)));      // angolo d'attacco
  const slope = 2 * Math.PI * ar / (2 + Math.sqrt(4 + ar * ar));
  const low = Math.min(1, Math.max(0, (1.7 - ar) / 1.1));
  const att = 1 / (1 + Math.exp((al - (.245 + .3 * low) - .5 * Math.max(0, flap * Math.sign(s))) / .06));
  const vortex = low * 2.4 * s * Math.abs(s) * c, linear = slope * s * c + vortex;
  const cl = att * linear + (1 - att) * 1.5 * s * c;
  const clf = -att * slope * .55 * flap * c;               // lembo piegato in su: meno portanza, dietro
  const tot = att * linear + clf;
  // i bordi vivi della carta recuperano solo in parte la spinta del bordo d'attacco
  const ind = .5 * tot * tot / (Math.PI * ar * .85) + .5 * Math.abs(att * linear * s) + .35 * Math.abs(clf * flap);
  return { cl, clf, cd: cd0 + ind * ge * att + (1 - att) * 1.5 * s * s, att, clv: att * vortex + (1 - att) * 1.5 * s * c };
}

export class Flight {
  constructor(spec) {
    this.spec = spec;
    this.m = spec.mass;
    this.p = V3(); this.q = new Quaternion(); this.v = V3(); this.w = V3(); // w nel sistema del corpo
    this.qi = new Quaternion(); this.fb = V3(); this.tb = V3(); this.vb = V3(); this.wind = V3();
    this.height = 9; this.pitchTrim = 0; this.turnTrim = 0; this.alpha = 0;
    const I = spec.inertia;
    // massa d'aria trascinata: per un foglio da 5 g conta davvero
    let ax = 0, ay = 0, az = 0;
    for (const s of spec.panels) {
      const ma = Math.PI / 4 * RHO * s.chord * s.area * Math.min(1, s.ar / (1 + s.ar) * 1.3);
      tmp.crossVectors(s.pos, s.n);
      ax += ma * (tmp.x ** 2 + s.chord ** 2 / 32 * Math.abs(s.n.y)); ay += ma * tmp.y ** 2; az += ma * tmp.z ** 2;
    }
    this.I = V3(I[0] + ax, I[1] + ay, I[2] + az);
  }
  forces() {
    const { fb, tb, vb, w, spec } = this;
    fb.set(0, 0, 0); tb.set(0, 0, 0);
    this.qi.copy(this.q).invert();
    vb.copy(this.v).sub(this.wind).applyQuaternion(this.qi);
    const h = 16 * Math.max(.01, this.height) / spec.span, ge = h * h / (1 + h * h); // effetto suolo
    this.alpha = Math.atan2(-vb.y, -vb.z);
    for (const s of spec.panels) {
      vr.crossVectors(w, s.pos).add(vb);
      const V2 = vr.lengthSq(); if (V2 < 1e-6) continue;
      const V = Math.sqrt(V2), sn = -vr.dot(s.n) / V;
      const fwd = -vr.z / Math.max(1e-4, Math.sqrt(Math.max(1e-8, V2 * (1 - sn * sn))));
      let flap = s.flap;
      if (s.tag === 'wing') flap += this.pitchTrim + Math.sign(s.pos.x) * this.turnTrim * (s.outer ? .5 : 0);
      if (s.tag === 'fin') flap += this.turnTrim * s.n.x;
      const c = coeff(sn, s.ar, flap * Math.max(0, fwd), s.cd0, ge), q = .5 * RHO * V2 * s.area;
      lift.copy(s.n).addScaledVector(vr, sn / V);
      const L = lift.length(); if (L > 1e-5) lift.multiplyScalar(1 / L);
      // centro di pressione: 25% della corda per la portanza lineare, 50% per vortici di bordo e stallo
      r.copy(s.pos); r.z += -.25 * s.chord * fwd * (Math.abs(c.cl) > 1e-6 ? 1 - c.clv / c.cl : 1);
      f.copy(lift).multiplyScalar(q * c.cl).addScaledVector(vr, -q * c.cd / V);
      fb.add(f); tb.add(t.crossVectors(r, f));
      if (c.clf) { r.copy(s.pos); r.z -= .064 * s.chord; f.copy(lift).multiplyScalar(q * c.clf); fb.add(f); tb.add(t.crossVectors(r, f)); }
      // smorzamento quando la striscia ruota su se stessa
      const k = RHO * s.area * s.chord * s.chord * (.19 * s.ar / (2 + Math.sqrt(4 + s.ar * s.ar)) * V + .03 * s.chord * w.length());
      tb.x -= k * w.x * Math.abs(s.n.y); tb.y -= k * w.y * Math.abs(s.n.x);
    }
  }
  step(dt = DT) {
    this.forces();
    const { I, w, tb } = this;
    t.copy(this.fb).applyQuaternion(this.q).multiplyScalar(1 / this.m); t.y -= G;
    this.v.addScaledVector(t, dt); this.p.addScaledVector(this.v, dt);
    const wx = w.x, wy = w.y, wz = w.z;
    w.x += (tb.x - (I.z - I.y) * wy * wz) / I.x * dt;
    w.y += (tb.y - (I.x - I.z) * wz * wx) / I.y * dt;
    w.z += (tb.z - (I.y - I.x) * wx * wy) / I.z * dt;
    const wl = w.length(); if (wl > 90) w.multiplyScalar(90 / wl);
    this.spin(dt);
  }
  spin(dt) {
    const { q, w } = this, x = w.x * dt / 2, y = w.y * dt / 2, z = w.z * dt / 2, a = q.x, b = q.y, c = q.z, d = q.w;
    q.set(a + d * x + b * z - c * y, b + d * y + c * x - a * z, c + d * z + a * y - b * x, d - a * x - b * y - c * z).normalize();
  }
  // urto in un punto (dal baricentro, assi del mondo) contro una superficie di normale n
  impact(rw, n, bounce = .12, mu = .45) {
    this.qi.copy(this.q).invert();
    const wv = tmp.copy(this.w).applyQuaternion(this.q).cross(rw).add(this.v), vn = wv.dot(n);
    if (vn >= 0) return 0;
    const jn = -(1 + bounce) * vn / this.invMass(rw, n);
    const tan = wv.clone().addScaledVector(n, -vn), vt = tan.length();
    this.push(rw, n, jn);
    if (vt > 1e-4) { tan.multiplyScalar(-1 / vt); this.push(rw, tan, Math.min(mu * jn, vt / this.invMass(rw, tan))); }
    return -vn;
  }
  invMass(rw, n) {
    const a = f.crossVectors(rw, n).applyQuaternion(this.qi);
    return 1 / this.m + a.x * a.x / this.I.x + a.y * a.y / this.I.y + a.z * a.z / this.I.z;
  }
  push(rw, n, j) {
    this.v.addScaledVector(n, j / this.m);
    const a = f.crossVectors(rw, n).applyQuaternion(this.qi);
    this.w.x += a.x * j / this.I.x; this.w.y += a.y * j / this.I.y; this.w.z += a.z * j / this.I.z;
  }
}
