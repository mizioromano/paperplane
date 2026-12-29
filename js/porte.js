// Porte aperte o chiuse? La scansione del Quest dice dove sono, non in che stato sono, e spesso la sua mappa 3D
// ha il varco murato. Qui lo si chiede al sensore di profondità: se dietro la porta si vede lontano, è aperta.
import * as THREE from 'three';
const V = THREE.Vector3, UP = new V(0, 1, 0), HEIGHTS = [.25, .7, 1.2, 1.7], STEP = .1;
export const MODES = ['auto', 'aperte', 'chiuse'];

export class Doorways {
  constructor() { this.panels = new Map(); this.open = []; this.mode = 'auto'; this.votes = 0; this.age = 0; }
  // Porte segnate dal Quest, più le pareti: una porta non segnata si riconosce come varco che arriva a terra
  sync(items, floorY) {
    this.floorY = floorY; const seen = new Set();
    for (const it of items) {
      const door = /door/.test(it.label); if (it.kind !== 'plane' || !(door || it.label === 'wall')) continue; seen.add(it);
      if (!this.panels.has(it)) { it.geo.computeBoundingBox(); this.panels.set(it, { it, door, box: it.geo.boundingBox, cols: null }); }
    }
    for (const k of this.panels.keys()) if (!seen.has(k)) this.panels.delete(k);
    this.others = items.filter(i => i.kind === 'plane' && /door|window|wall art|screen/.test(i.label));
    this.refresh();
  }
  frame(P) { // assi del pannello nel mondo: u orizzontale, n normale
    const m = P.it.m, o = new V().setFromMatrixPosition(m), n = new V(0, 1, 0).transformDirection(m), x = new V(1, 0, 0).transformDirection(m), side = Math.abs(x.y) < .5 ? 'x' : 'z', u = new V(side === 'x' ? 1 : 0, 0, side === 'x' ? 0 : 1).transformDirection(m);
    P.o = o; P.n = n; P.u = u; P.a = P.box.min[side]; P.b = P.box.max[side]; const v = side === 'x' ? 'z' : 'x', up = new V(side === 'x' ? 0 : 1, 0, side === 'x' ? 1 : 0).transformDirection(m).y; P.lo = o.y + Math.min(P.box.min[v] * up, P.box.max[v] * up); P.hi = o.y + Math.max(P.box.min[v] * up, P.box.max[v] * up);
    P.cols ??= Array.from({ length: Math.max(1, Math.round((P.b - P.a) / STEP)) }, () => HEIGHTS.map(() => ({ n: 0, f: 0 })));
  }
  // Qualche punto per fotogramma: confronta la distanza misurata con quella a cui dovrebbe stare il pannello
  look(room, eye, count = 60) {
    if (!room.live || !this.panels.size) return; const list = [...this.panels.values()], p = new V(), ray = new V();
    for (let i = 0; i < count; i++) {
      const P = list[Math.random() < .5 ? Math.random() * list.length | 0 : this.next = ((this.next || 0) + 1) % list.length]; if (!P.o) this.frame(P);
      const c = Math.random() * P.cols.length | 0, h = Math.random() * HEIGHTS.length | 0, y = this.floorY + HEIGHTS[h]; if (y > P.hi) continue;
      p.copy(P.o).addScaledVector(P.u, P.a + (c + .5) * (P.b - P.a) / P.cols.length); p.y = y;
      if (!P.door && this.others.some(o => within(o, p, .05))) continue; // finestre, quadri e specchi non sono varchi
      if (Math.abs(ray.subVectors(p, eye).normalize().dot(P.n)) < .35) continue;
      const s = room.liveAt(p, 6.5, 30); if (!s) continue; const d = s.d - s.z, far = .3 + .04 * s.z; if (d < -.2) continue; // coperto da qualcosa davanti
      const k = P.cols[c][h]; k.n = Math.min(20, k.n + 1); k.f += ((d > far ? 1 : 0) - k.f) / Math.min(k.n, 8); this.votes++;
    }
  }
  tick(dt) { if ((this.age += dt) > .3) { this.age = 0; this.refresh(); } }
  refresh() {
    const out = []; this.count = 0; this.free = 0;
    for (const P of this.panels.values()) {
      this.frame(P); if (P.door) this.count++;
      const add = (a, b) => out.push({ P, a, b, lo: (P.door ? P.lo : this.floorY) - .05, hi: P.door ? P.hi : Math.min(P.hi, this.floorY + 2.1) });
      if (this.mode === 'chiuse') continue; if (this.mode === 'aperte') { if (P.door) { add(P.a, P.b); this.free++; } continue; }
      const w = (P.b - P.a) / P.cols.length, state = P.cols.map(c => { const k = c.filter(x => x.n > 2); if (k.length < (P.door ? 1 : 3)) return 0; const f = k.reduce((a, x) => a + x.f, 0) / k.length; return (P.door ? f > .6 : k.every(x => x.f > .6)) ? 1 : -1; });
      if (P.door && !state.some(Boolean)) { add(P.a, P.b); this.free++; continue; } // mai vista dal sensore: nel dubbio si passa
      let from = -1, got = false; state.push(-1);
      state.forEach((s, i) => { const o = s === 1 || P.door && s === 0; if (o && from < 0) from = i; else if (!o && from >= 0) { if ((i - from) * w >= (P.door ? .2 : .45)) { add(P.a + from * w, P.a + i * w); got = true; } from = -1; } });
      if (P.door && got) this.free++;
    }
    this.open = out;
  }
  // Il punto p, su una superficie di normale n, sta nel vano di una porta aperta?
  through(p, n) {
    for (const o of this.open) {
      const P = o.P, x = p.x - P.o.x, y = p.y - P.o.y, z = p.z - P.o.z; if (Math.abs(x * P.n.x + y * P.n.y + z * P.n.z) > .3 || p.y < o.lo || p.y > o.hi) continue;
      if (n && Math.abs(n.dot(P.n)) < .4) continue; // stipiti e pavimento restano solidi
      const u = x * P.u.x + y * P.u.y + z * P.u.z; if (u > o.a && u < o.b) return true;
    }
    return false;
  }
  uniforms(U) { // stesso ritaglio per l'occlusione: chi vola oltre la porta si vede
    const n = Math.min(12, this.open.length); U.uN.value = n;
    for (let i = 0; i < n; i++) { const o = this.open[i], P = o.P; U.uO.value[i].copy(P.o); U.uU.value[i].copy(P.u); U.uV.value[i].copy(P.n); U.uR.value[i].set(o.a, o.b, o.lo + .1, o.hi); }
  }
}
const lp = new V();
function within(it, p, m) { it.geo.boundingBox || it.geo.computeBoundingBox(); const b = it.geo.boundingBox; lp.copy(p).applyMatrix4(it.inv); return Math.abs(lp.y) < .2 && lp.x > b.min.x - m && lp.x < b.max.x + m && lp.z > b.min.z - m && lp.z < b.max.z + m; }
