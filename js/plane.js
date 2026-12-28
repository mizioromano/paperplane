// Un aeroplano nella stanza: in mano, in volo o appoggiato.
import * as THREE from 'three';
import { Flight, DT } from './aero.js';
import { makeModel, shapeOf } from './model.js';
import * as sound from './sound.js';
const V = THREE.Vector3, DOWN = new V(0, -1, 0), SUB = 4;

export class PaperPlane {
  constructor(type, scene, shadows) {
    this.T = type; this.scene = scene; this.F = new Flight(type); this.state = 'held'; this.blob = !shadows;
    this.model = makeModel(type, shadows); scene.add(this.model);
    // ombra proiettata sulla superficie reale sottostante: fa capire l'altezza
    this.sm = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    this.shadow = new THREE.Mesh(shapeOf(type).sil, this.sm); this.shadow.matrixAutoUpdate = false; this.shadow.renderOrder = 1; this.shadow.frustumCulled = false; if (this.blob) scene.add(this.shadow);
    this.prev = new V(); this.start = new V(); this.time = 0; this.rest = 0; this.touch = 0; this.acc = 0; this.max = 0;
    // ogni foglio è piegato a mano: nessuno è perfettamente simmetrico
    this.skew = (Math.random() - .5) * .022; this.gust = Math.random() * 100;
  }
  dispose() {
    this.scene.remove(this.model, this.shadow); this.sm.dispose();
    if (this.trail) { this.scene.remove(this.trail); this.trail.geometry.dispose(); this.trail.material.dispose(); }
  }
  hold(p, q) { this.state = 'held'; this.F.p.copy(p); this.F.q.copy(q); }
  release(v, w, trim, trail) {
    const F = this.F; F.v.copy(v); F.w.copy(w); if (F.v.length() > 14) F.v.setLength(14);
    F.pitchTrim = trim * Math.PI / 180; F.turnTrim = this.skew;
    this.state = 'fly'; this.time = this.air = this.rest = this.touch = this.acc = this.liveIn = 0; this.max = F.v.length(); this.start.copy(F.p); this.prev.copy(F.p); this.hit = null; this.done = false;
    if (this.trail) { this.scene.remove(this.trail); this.trail.geometry.dispose(); this.trail = null; }
    if (trail) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(900 * 3), 3)); g.setDrawRange(0, 0);
      this.trail = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#ff4b2e', transparent: true, opacity: .8 })); this.trail.frustumCulled = false; this.trail.n = 0; this.scene.add(this.trail);
    }
    sound.whoosh(this.max);
  }
  update(dt, room, hands) {
    const F = this.F;
    if (this.state === 'fly') {
      this.acc += Math.min(dt, .05); this.time += dt;
      const reach = this.T.length + F.v.length() * (this.acc + .01) + .06, list = room.near(F.p, reach);
      const g = room.ray(F.p, DOWN, 4); F.height = g ? g.dist : 4;
      this.gust += dt; const k = .05; F.wind.set(Math.sin(this.gust * 1.3) * k, Math.sin(this.gust * 1.9 + 1) * k * .5, Math.sin(this.gust * 1.1 + 2) * k); // aria di casa, quasi ferma
      while (this.acc >= DT * SUB) { this.acc -= DT * SUB; for (let i = 0; i < SUB; i++) F.step(); this.collide(room, list); }
      this.liveCollide(room, hands);
      if (!this.hit) { this.air = this.time; this.max = Math.max(this.max, F.v.length()); }
      const slow = F.v.length() < .12 && F.w.length() < 1.2;
      this.rest = slow && this.touch > .02 ? this.rest + dt : 0;
      if (this.rest > .25 || this.touch > 4 || F.p.y < -3 || this.time > 40) { this.state = 'rest'; this.done = true; F.v.set(0, 0, 0); F.w.set(0, 0, 0); }
      const tr = this.trail; if (tr && !this.hit && tr.n < 900) { const a = tr.geometry.attributes.position; a.setXYZ(tr.n++, F.p.x, F.p.y, F.p.z); a.needsUpdate = true; tr.geometry.setDrawRange(0, tr.n); }
    } else if (this.trail) { this.trail.material.opacity -= dt * .07; if (this.trail.material.opacity <= 0) this.trail.visible = false; }
    this.model.position.copy(F.p); this.model.quaternion.copy(F.q);
    if (this.blob && (this.state !== 'rest' || !this.shaded)) { this.shade(room); this.shaded = this.state === 'rest'; }
  }
  get distance() { return Math.hypot(this.F.p.x - this.start.x, this.F.p.z - this.start.z); }
  bump(speed, label) { if (speed > .35) sound.tap(speed, 0); if (!this.hit && speed > .02) this.hit = label || 'surface'; }
  collide(room, list) {
    const F = this.F, d = new V().subVectors(F.p, this.prev), l = d.length(); let any = false;
    if (l > 1e-6) { // il baricentro non attraversa mai una superficie
      const h = room.ray(this.prev, d.multiplyScalar(1 / l), l + .004, list);
      if (h) { F.p.copy(h.point).addScaledVector(h.normal, .006); const r = h.normal.clone().multiplyScalar(-.006); this.bump(F.impact(r, h.normal), h.label); any = true; }
    }
    const r = new V(), dir = new V();
    for (const c of this.T.contacts) {
      r.copy(c).applyQuaternion(F.q); const len = r.length(); if (len < .004) continue;
      const h = room.ray(F.p, dir.copy(r).multiplyScalar(1 / len), len, list); if (!h) continue;
      const pen = -(r.dot(h.normal) - h.dist * dir.dot(h.normal)); any = true;
      this.bump(F.impact(r, h.normal), h.label); F.p.addScaledVector(h.normal, Math.min(.01, pen * .5));
    }
    if (any) { this.touch += DT * SUB; F.v.multiplyScalar(.994); F.w.multiplyScalar(.975); }
    this.prev.copy(F.p);
  }
  liveCollide(room, hands) {
    if (!room.live || this.time < .35) return; const F = this.F;
    if (hands.some(h => h.tracked && h.pos.distanceTo(F.p) < .35)) return;
    const s = room.liveAt(F.p); if (!s) return; const front = s.z - s.d; // positivo: siamo finiti dietro la superficie vista
    if (front < 0) { this.liveIn = 1; return; }
    if (this.liveIn && front > .015 && front < .25) {
      const n = room.liveNormal(s.nx, s.ny), q = room.livePoint(s.nx, s.ny);
      if (n && q) { F.p.copy(q).addScaledVector(n, .02); this.prev.copy(F.p); this.bump(F.impact(n.clone().multiplyScalar(-.02), n), 'live'); this.touch += .014; F.w.multiplyScalar(.9); }
    } else if (front >= .25) this.liveIn = 0; // coperto da qualcosa più vicino: non è un urto
  }
  shade(room) {
    const F = this.F, h = room.ray(F.p, DOWN, 3); if (!h || h.normal.y < .5) { this.sm.opacity = 0; return; }
    const n = h.normal, k = n.dot(h.point) + .004, M = this.shadow.matrix, a = n.x / n.y, b = n.z / n.y; // proiezione verticale sul piano colpito
    M.set(1, 0, 0, 0, -a, 0, -b, k / n.y, 0, 0, 1, 0, 0, 0, 0, 1).multiply(new THREE.Matrix4().compose(F.p, F.q, new V(1, 1, 1)));
    this.shadow.matrixWorldNeedsUpdate = true; this.sm.opacity = .34 / (1 + h.dist * 1.1);
  }
}
