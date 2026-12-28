// Aspetto dei modelli: fogli piegati, con carta da quaderno e risvolti.
import * as THREE from 'three';
const V2 = THREE.Vector2, D = Math.PI / 180;
export const PAPER = { quadretti: '#ffffff', righe: '#fffdf4', bianca: '#ffffff', azzurra: '#8fd0f2', gialla: '#ffd84d', rosa: '#ff9fb8' };
const texs = {};
function paper(id) {
  if (texs[id]) return texs[id];
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); // 1024 px = 10 cm
  x.fillStyle = PAPER[id]; x.fillRect(0, 0, 1024, 1024);
  x.lineWidth = 5;
  if (id === 'quadretti') { x.strokeStyle = '#8db4dc'; for (let i = 0; i <= 20; i++) { const p = i * 51.2; x.beginPath(); x.moveTo(p, 0); x.lineTo(p, 1024); x.moveTo(0, p); x.lineTo(1024, p); x.stroke(); } }
  if (id === 'righe') { x.strokeStyle = '#86abd6'; for (let i = 0; i <= 12; i++) { const p = i * 1024 / 12; x.beginPath(); x.moveTo(0, p); x.lineTo(1024, p); x.stroke(); } }
  const im = x.getImageData(0, 0, 1024, 1024), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 9; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return texs[id] = t;
}
const mats = {}, lineMat = new THREE.LineBasicMaterial({ color: '#4a5568', transparent: true, opacity: .45 });
const mat = (id, shade = 1) => mats[id + shade] ??= new THREE.MeshStandardMaterial({ map: paper(id), color: new THREE.Color().setScalar(shade), side: THREE.DoubleSide, flatShading: true, roughness: .92, emissive: PAPER[id], emissiveMap: paper(id), emissiveIntensity: .14 });

export function shapeOf(T) {
  if (T.shape) return T.shape;
  const main = [], fold = [], line = [], sil = [], c = T.cgPos;
  const poly = (list, pts) => { const flat = pts.map(p => new V2(p.u, p.v)); for (const f of THREE.ShapeUtils.triangulateShape(flat, [])) for (const i of f) list.push(pts[i].x - c.x, pts[i].y - c.y, pts[i].z - c.z); };
  const edge = pts => pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; line.push(p.x - c.x, p.y - c.y, p.z - c.z, q.x - c.x, q.y - c.y, q.z - c.z); });
  if (T.ring) {
    const n = 28, R = T.ring; const at = (i, z, r = R) => { const a = i / n * 2 * Math.PI; return { x: Math.sin(a) * r, y: Math.cos(a) * r, z }; };
    const quad = (l, a, b, d, e) => { for (const p of [a, b, d, a, d, e]) l.push(p.x - c.x, p.y - c.y, p.z - c.z); };
    for (let i = 0; i < n; i++) {
      quad(main, at(i, 0), at(i + 1, 0), at(i + 1, T.len), at(i, T.len)); quad(fold, at(i, 0, R + .0012), at(i + 1, 0, R + .0012), at(i + 1, .03, R + .0012), at(i, .03, R + .0012));
      for (const z of [0, .03, T.len]) { const a = at(i, z, R + .0014), b = at(i + 1, z, R + .0014); line.push(a.x - c.x, a.y - c.y, a.z - c.z, b.x - c.x, b.y - c.y, b.z - c.z); }
    }
    quad(sil, { x: -R, y: 0, z: 0 }, { x: R, y: 0, z: 0 }, { x: R, y: 0, z: T.len }, { x: -R, y: 0, z: T.len });
  } else {
    const dh = T.dihedral * D, cs = Math.cos(dh), sn = Math.sin(dh), L = T.length;
    for (const s of [1, -1]) {
      const wing = (o, up = 0) => o.map(p => ({ u: p[0], v: p[1], x: s * (.003 + p[0] * cs), y: p[0] * sn + up, z: p[1] }));
      T.wings.forEach((o, k) => {
        const w = wing(o); 
        if (k === T.wings.length - 1) w.forEach(p => { if (p.z > L - .001 && p.u > .001) p.y += Math.sin(T.flap * D) * .02; }); // lembo posteriore piegato in su
        poly(main, w); poly(sil, w); edge(w);
      });
      for (const o of T.folds) { const w = wing(o, .0012); poly(fold, w); edge(w); }
      const k = T.keel, body = [{ x: s * .003, y: 0, z: 0 }, { x: s * .003, y: 0, z: L }, { x: s * .0004, y: -k[2][0], z: L }, { x: s * .0004, y: -k[1][0], z: 0 }].map(p => ({ ...p, u: p.y, v: p.z }));
      poly(main, body); edge(body);
      if (T.tip) { const x = .003 + T.span / 2 * cs, y = T.span / 2 * sn, a = T.wings[0][2][1], b = T.wings[0][3][1], h = T.tip; const w = [[y, a], [y, b], [y + h, b], [y + h * .8, a + h]].map(p => ({ x: s * x, y: p[0], z: p[1], u: p[0], v: p[1] })); poly(main, w); edge(w); }
    }
  }
  const geo = l => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); g.computeVertexNormals();
    const uv = []; for (let i = 0; i < l.length; i += 3) uv.push((Math.abs(l[i]) + Math.abs(l[i + 1]) * .9) * 10, l[i + 2] * 10); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
  };
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
  return T.shape = { main: geo(main), fold: geo(fold), line: lg, sil: geo(sil) };
}
export function makeModel(T, shadows = false) {
  const s = shapeOf(T), g = new THREE.Group(), a = new THREE.Mesh(s.main, mat(T.paper)), b = new THREE.Mesh(s.fold, mat(T.paper, .93));
  a.castShadow = b.castShadow = shadows; g.add(a, b, new THREE.LineSegments(s.line, lineMat)); return g;
}
