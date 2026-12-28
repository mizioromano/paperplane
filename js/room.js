// La stanza: superfici rilevate dal visore (o costruite per la prova a schermo), usate per urti, occlusione e ombre.
import * as THREE from 'three';
import { MeshBVH } from '../vendor/bvh.min.js';

const GLOBAL = 'global mesh', M4 = THREE.Matrix4, V = THREE.Vector3;
const lray = new THREE.Ray(), lp = new V(), hitP = new V(), hitN = new V(), scratch = {};

// Scrive solo la profondità, spinta 2,5 cm indietro: così la carta appoggiata sul tavolo non sfarfalla.
const occluder = new THREE.ShaderMaterial({
  vertexShader: 'void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.xyz+=normalize(p.xyz)*.025;gl_Position=projectionMatrix*p;}',
  fragmentShader: 'void main(){gl_FragColor=vec4(0.);}', colorWrite: false, side: THREE.DoubleSide });
const scan = new THREE.MeshBasicMaterial({ color: '#7fd4ff', wireframe: true, transparent: true, opacity: .35 });

export class Room {
  constructor(scene) {
    this.scene = scene; this.items = new Map(); this.active = []; this.doors = []; this.show = false;
    this.fallbackFloor = true; this.live = null;
  }
  clear() { for (const k of [...this.items.keys()]) this.remove(k); this.refresh(); this.live = null; }
  remove(key) {
    const it = this.items.get(key); if (!it) return;
    if (it.mesh) { this.scene.remove(it.mesh); }
    it.geo.dispose(); this.items.delete(key);
  }
  add(key, geo, label, kind, matrix, stamp, visible = true) {
    this.remove(key);
    const it = { geo, label, kind, stamp, m: matrix.clone(), inv: matrix.clone().invert(), bvh: new MeshBVH(geo), on: true };
    if (visible) {
      it.mesh = new THREE.Mesh(geo, occluder); it.mesh.matrixAutoUpdate = false; it.mesh.matrix.copy(matrix);
      it.mesh.renderOrder = -10; it.mesh.frustumCulled = false; this.scene.add(it.mesh);
    }
    this.items.set(key, it); return it;
  }
  // Con la mappa 3D completa bastano pavimento, soffitto e pareti: i volumi dei mobili sono scatole grossolane.
  refresh() {
    const all = [...this.items.values()], full = all.some(i => i.label === GLOBAL);
    this.doors = all.filter(i => i.label === 'door');
    for (const i of all) {
      i.on = i.kind === 'demo' || i.label === GLOBAL || (full ? i.kind === 'plane' && /floor|ceiling|wall$|window/.test(i.label) : i.label !== 'door' && i.label !== 'wall art');
      // pareti e soffitto non nascondono nulla: se la scansione è storta non devono coprire l'aeroplano
      if (i.mesh) { i.mesh.visible = i.on && !(i.kind === 'plane' && full && i.label !== 'floor'); i.mesh.material = this.show ? scan : occluder; }
    }
    this.active = all.filter(i => i.on);
    this.full = full; this.fallbackFloor = !all.some(i => i.label === 'floor' || i.kind === 'demo');
    this.count = all.length;
  }
  toggleShow() { this.show = !this.show; this.refresh(); }

  // Aggiorna la stanza dai dati WebXR: planes e meshes cambiano se si passa in un'altra stanza o si ricentra.
  updateXR(frame, ref) {
    const seen = new Set(); let dirty = false;
    const visit = (src, space, kind, make) => {
      const pose = frame.getPose(space, ref); seen.add(src);
      if (!pose) return;
      const it = this.items.get(src), stamp = src.lastChangedTime;
      if (!it || it.stamp !== stamp) {
        const geo = make(); if (!geo) return;
        this.add(src, geo, (src.semanticLabel || (kind === 'plane' ? src.orientation === 'horizontal' ? 'table' : 'wall' : 'other')).toLowerCase(), kind, new M4().fromArray(pose.transform.matrix), stamp); dirty = true;
      } else {
        const a = pose.transform.matrix; let d = 0; for (let i = 0; i < 16; i++) d += Math.abs(a[i] - it.m.elements[i]);
        if (d > .004) { it.m.fromArray(a); it.inv.copy(it.m).invert(); if (it.mesh) { it.mesh.matrix.copy(it.m); it.mesh.matrixWorldNeedsUpdate = true; } }
      }
    };
    const planes = frame.detectedPlanes || frame.session.detectedPlanes, meshes = frame.detectedMeshes;
    planes?.forEach(p => visit(p, p.planeSpace, 'plane', () => {
      const n = p.polygon.length; if (n < 3) return null;
      const pos = [], idx = []; for (const q of p.polygon) pos.push(q.x, q.y, q.z); for (let i = 1; i < n - 1; i++) idx.push(0, i, i + 1);
      return geometry(pos, idx);
    }));
    meshes?.forEach(m => visit(m, m.meshSpace, 'mesh', () => m.indices.length ? geometry(m.vertices, m.indices) : null));
    for (const k of this.items.keys()) if (!seen.has(k) && typeof k !== 'string') { this.remove(k); dirty = true; }
    if (dirty) this.refresh();
  }

  // Superfici abbastanza vicine da poter essere toccate in questo fotogramma
  near(p, radius) {
    const out = [];
    for (const it of this.active) { lp.copy(p).applyMatrix4(it.inv); if (it.bvh.closestPointToPoint(lp, scratch, 0, radius)) out.push(it); }
    return out;
  }
  ray(o, d, max, list = this.active) {
    let best = null, bd = max;
    for (const it of list) {
      lray.origin.copy(o).applyMatrix4(it.inv); lray.direction.copy(d).transformDirection(it.inv);
      const h = it.bvh.raycastFirst(lray, THREE.DoubleSide);
      if (!h || h.distance >= bd) continue;
      hitP.copy(o).addScaledVector(d, h.distance);
      if (/wall/.test(it.label) && this.full && this.doors.some(k => inside(k, hitP))) continue; // le porte sono varchi
      bd = h.distance; hitN.copy(h.face.normal).transformDirection(it.m); best = it;
    }
    if (this.fallbackFloor && d.y < -1e-4 && o.y > 0) { const k = -o.y / d.y; if (k < bd) { bd = k; hitN.set(0, 1, 0); best = { label: 'floor' }; } }
    if (!best) return null;
    if (hitN.dot(d) > 0) hitN.negate();
    return { dist: bd, point: o.clone().addScaledVector(d, bd), normal: hitN.clone(), label: best.label };
  }

  // Profondità in tempo reale (Quest 3): vede anche ciò che nella scansione manca, come una sedia spostata o una persona.
  updateDepth(frame, viewer) {
    this.live = null;
    try {
      const view = viewer?.views[0], info = view && frame.session.depthUsage === 'cpu-optimized' && frame.getDepthInformation?.(view);
      if (info) this.live = { info, inv: new M4().fromArray(view.transform.inverse.matrix), m: new M4().fromArray(view.transform.matrix), proj: new M4().fromArray(view.projectionMatrix) };
    } catch { this.live = null; }
  }
  liveAt(p) {
    const L = this.live; if (!L) return null;
    const v = p.clone().applyMatrix4(L.inv), z = -v.z; if (z < .3 || z > 4) return null;
    const n = v.applyMatrix4(L.proj); if (Math.abs(n.x) > .85 || Math.abs(n.y) > .85) return null;
    const d = this.sample(n.x, n.y); return d ? { z, d, nx: n.x, ny: n.y } : null;
  }
  sample(x, y) { try { const d = this.live.info.getDepthInMeters((x + 1) / 2, (1 - y) / 2); return d > .1 && d < 6 ? d : 0; } catch { return 0; } }
  livePoint(x, y) {
    const d = this.sample(x, y); if (!d) return null; const e = this.live.proj.elements;
    return new V((x + e[8]) * d / e[0], (y + e[9]) * d / e[5], -d).applyMatrix4(this.live.m);
  }
  liveNormal(x, y) {
    const a = this.livePoint(x, y), b = this.livePoint(x + .05, y), c = this.livePoint(x, y + .05); if (!a || !b || !c) return null;
    const n = b.sub(a).cross(c.sub(a)).normalize(); if (!(n.lengthSq() > .5)) return null;
    const eye = new V().setFromMatrixPosition(this.live.m).sub(a); if (n.dot(eye) < 0) n.negate();
    return n;
  }
}

function inside(it, p) {
  if (!it.geo.boundingBox) it.geo.computeBoundingBox();
  const b = it.geo.boundingBox; lp.copy(p).applyMatrix4(it.inv);
  return Math.abs(lp.y) < .15 && lp.x > b.min.x - .03 && lp.x < b.max.x + .03 && lp.z > b.min.z - .03 && lp.z < b.max.z + .03;
}
export function geometry(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); return g;
}
