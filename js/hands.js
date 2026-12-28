// Mani e controller: posizione della presa, pizzico, velocità del gesto.
import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion;
const BONES = [['wrist', 'thumb-metacarpal'], ['thumb-metacarpal', 'thumb-phalanx-proximal'], ['thumb-phalanx-proximal', 'thumb-phalanx-distal'], ['thumb-phalanx-distal', 'thumb-tip']];
for (const f of ['index', 'middle', 'ring', 'pinky']) {
  const j = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(s => `${f}-finger-${s}`);
  BONES.push(['wrist', j[0]]); for (let i = 0; i < 4; i++) BONES.push([j[i], j[i + 1]]);
}

export class Hand {
  constructor(scene) {
    this.tracked = false; this.pinch = false; this.began = false; this.ended = false; this.lost = 0;
    this.pos = new V(); this.wrist = new V(); this.quat = new Q(); this.tip = new V(); this.palm = new V(); this.hist = [];
    // la mano vera copre l'aeroplano: ossa invisibili che scrivono solo la profondità
    this.occ = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ colorWrite: false }), BONES.length);
    this.occ.renderOrder = -9; this.occ.frustumCulled = false; this.occ.visible = false; scene.add(this.occ);
  }
  update(src, frame, ref, t, dt) {
    const was = this.pinch; this.began = this.ended = false; let ok = false, press = this.pinch;
    this.isHand = !!src?.hand;
    if (src?.hand) {
      const J = {}, get = n => J[n] ??= (s => s && frame.getJointPose(s, ref))(src.hand.get(n));
      const w = get('wrist'), a = get('thumb-tip'), b = get('index-finger-tip');
      if (w && a && b) {
        ok = true;
        this.wrist.copy(w.transform.position); this.quat.copy(w.transform.orientation);
        const A = new V().copy(a.transform.position); this.tip.copy(b.transform.position);
        this.pos.copy(A).add(this.tip).multiplyScalar(.5); this.palm.set(0, -1, 0).applyQuaternion(this.quat);
        const d = A.distanceTo(this.tip); press = d < (this.pinch ? .038 : .021);
        this.bones(get);
      }
    } else if (src?.gripSpace) {
      const p = frame.getPose(src.gripSpace, ref);
      if (p) {
        ok = true; this.pos.copy(p.transform.position); this.quat.copy(p.transform.orientation); this.tip.copy(this.pos);
        this.wrist.set(0, .02, .08).applyQuaternion(this.quat).add(this.pos); this.palm.set(0, 0, 0);
        const B = src.gamepad?.buttons; press = !!(B && (B[0]?.pressed || B[1]?.pressed));
      }
    }
    this.tracked = ok; this.occ.visible = ok && this.isHand; this.lost = ok ? 0 : this.lost + dt;
    if (ok) {
      this.hist.push({ t, p: this.pos.clone(), q: this.quat.clone() }); while (this.hist.length > 2 && t - this.hist[0].t > .16) this.hist.shift();
      this.pinch = press;
    } else if (this.pinch && this.lost > (this.velocity().length() > 1.2 ? .07 : 1.2)) this.pinch = false; // gesto troppo rapido: il visore perde la mano, lancia lo stesso
    if (!src) { this.pinch = false; }
    this.began = this.pinch && !was; this.ended = !this.pinch && was;
  }
  // Retta dei minimi quadrati sugli ultimi istanti prima dell'apertura delle dita
  velocity() {
    const h = this.hist, n0 = h.length; if (n0 < 3) return new V();
    const end = h[n0 - 1].t; let s = h.filter(x => end - x.t <= .1 && end - x.t >= .012); if (s.length < 3) s = h.slice(-4);
    const n = s.length, tm = s.reduce((a, x) => a + x.t, 0) / n, pm = s.reduce((a, x) => a.add(x.p), new V()).multiplyScalar(1 / n), num = new V(); let den = 0;
    for (const x of s) { const k = x.t - tm; num.addScaledVector(x.p.clone().sub(pm), k); den += k * k; }
    return den > 1e-9 ? num.multiplyScalar(1 / den) : new V();
  }
  spin() {
    const h = this.hist, n = h.length; if (n < 3) return new V();
    const a = h[Math.max(0, n - 6)], b = h[n - 1], dt = b.t - a.t; if (dt < .005) return new V();
    const d = b.q.clone().multiply(a.q.clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const s = Math.sqrt(Math.max(0, 1 - d.w * d.w)); return s < 1e-4 ? new V() : new V(d.x, d.y, d.z).multiplyScalar(2 * Math.acos(Math.min(1, d.w)) / s / dt);
  }
  bones(get) {
    const m = new THREE.Matrix4(), z = new V(0, 0, 1);
    BONES.forEach(([a, b], i) => {
      const A = get(a), B = get(b); if (!A || !B) return this.occ.setMatrixAt(i, m.makeScale(0, 0, 0));
      const p = new V().copy(A.transform.position), d = new V().copy(B.transform.position).sub(p), l = d.length(), r = ((A.radius || .009) + (B.radius || .009)) / 2 * .95;
      m.compose(p.addScaledVector(d, .5), new Q().setFromUnitVectors(z, d.normalize()), new V(r, r, l / 2 + r)); this.occ.setMatrixAt(i, m);
    });
    this.occ.instanceMatrix.needsUpdate = true;
  }
}
