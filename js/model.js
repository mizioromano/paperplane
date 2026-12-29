// Aspetto dei modelli: fogli piegati, con carta da quaderno e risvolti.
import * as THREE from 'three';
import { ap, area, cen, split } from './pieghe.js';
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
const mat = id => mats[id] ??= new THREE.MeshStandardMaterial({ map: paper(id), side: THREE.DoubleSide, flatShading: true, roughness: .92, emissive: PAPER[id], emissiveMap: paper(id), emissiveIntensity: .14 });

// Ogni strato del foglio piegato diventa un pezzo di carta al suo posto, con la quadrettatura che segue le pieghe.
export function shapeOf(T) {
  if (T.shape) return T.shape;
  const S = T.S, c = T.cgPos, main = [], uv = [], line = [], sil = [], dh = T.dihedral * D, cs = Math.cos(dh), sn = Math.sin(dh);
  const k = (S.k || 0) * 1000, tipAt = k + S.span * 500, Lw = Math.max(...S.wings?.[S.wings.length - 1].map(p => p[1]) || [0]) * 1000, hinge = Lw - 10, up = Math.tan(T.flap * D), turn = S.ring * 2 * Math.PI * 1000;
  const cut = (list, g) => list.flatMap(P => { const { pos, neg } = split(P, g); return [pos, neg].filter(q => q.length > 2 && area(q) > .02); });
  [...S.layers].sort((a, b) => a.z - b.z).forEach((f, rank) => {
    const at = p => { const q = ap(f.M, p); return [q[0] - 105, q[1] - S.y0]; }, off = rank * .0004; let P = [f.poly];
    if (S.ring) for (let i = 1; i < 32; i++) P = cut(P, p => at(p)[0] + 105 - i * 210 / 32);
    else { for (const x of [0, k, -k, ...(S.tip ? [tipAt, -tipAt] : [])]) P = cut(P, p => at(p)[0] - x); if (T.flap) P = cut(P, p => at(p)[1] - hinge); }
    for (const poly of P) {
      const mid = at(cen(poly))[0], s0 = Math.sign(mid) || 1, part = Math.abs(mid) < k ? 'keel' : S.tip && Math.abs(mid) > tipAt ? 'tip' : 'wing';
      const V = poly.map(p => {
        const [x, y] = at(p), s = Math.abs(x); let v;
        if (S.ring) { const a = x / turn * 2 * Math.PI, r = S.ring - off; v = [Math.sin(a) * r, Math.cos(a) * r]; }
        else if (part === 'keel') v = [s0 * (.003 * s / k + off * .6), (s - k) / 1000];
        else {
          const u = Math.min(s, tipAt) - k; v = [s0 * (.003 + u * cs / 1000), u * sn / 1000 - off];
          if (part === 'tip') { v[1] += (s - tipAt) / 1000; v[0] += s0 * off; } if (T.flap && y > hinge) v[1] += (y - hinge) * up / 1000;
        }
        return { x: v[0] - c.x, y: v[1] - c.y, z: y / 1000 - c.z, u: p[0] / 100, v: p[1] / 100, w: y };
      });
      for (let i = 1; i < V.length - 1; i++) for (const q of [V[0], V[i], V[i + 1]]) { main.push(q.x, q.y, q.z); uv.push(q.u, q.v); }
      V.forEach((a, i) => { const b = V[(i + 1) % V.length]; if (!S.ring || Math.abs(a.w - b.w) < .01) line.push(a.x, a.y, a.z, b.x, b.y, b.z); });
    }
  });
  if (S.clip) for (const [a, b] of [[0, 1], [.004, .75]]) { // graffetta sul muso
    const x = .0045, y0 = -S.k + .002 + a * .3, y1 = y0 + .006 - a * .6, z0 = a * .5 - .001, z1 = .026 * b, R = [[y0, z0], [y1, z0], [y1, z1], [y0, z1]];
    for (const s of [x, -x]) R.forEach((p, i) => { const q = R[(i + 1) % 4]; line.push(s - c.x, p[0] - c.y, p[1] - c.z, s - c.x, q[0] - c.y, q[1] - c.z); });
  }
  if (S.ring) { const R = S.ring, L = S.L; for (const [x, z] of [[-R, 0], [R, 0], [R, L], [-R, 0], [R, L], [-R, L]]) sil.push(x - c.x, -c.y, z - c.z); }
  else for (const s of [1, -1]) for (const o of S.wings) for (const t of THREE.ShapeUtils.triangulateShape(o.map(p => new V2(...p)), [])) for (const i of t) sil.push(s * o[i][0] * cs - c.x, o[i][0] * sn - c.y, o[i][1] - c.z);
  const geo = (l, t) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); g.computeVertexNormals(); if (t) g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); return g; };
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
  return T.shape = { main: geo(main, uv), line: lg, sil: geo(sil) };
}
export function makeModel(T, shadows = false) {
  const s = shapeOf(T), g = new THREE.Group(), a = new THREE.Mesh(s.main, mat(T.paper)); a.castShadow = shadows; g.add(a, new THREE.LineSegments(s.line, lineMat)); return g;
}
