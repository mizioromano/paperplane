// Soggiorno di prova per telefono e computer: stesse regole di urto della stanza vera.
import * as THREE from 'three';
import { geometry } from './room.js';
export function buildDemo(room) {
  const g = new THREE.Group(), mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .9 });
  const box = (w, h, d, x, y, z, c, label = 'other', solid = true, rad = 0) => {
    const geo = new THREE.BoxGeometry(w, h, d), m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y + h / 2, z); m.rotation.y = rad; m.receiveShadow = true; m.castShadow = !/wall|ceiling|floor/.test(label); g.add(m); m.updateMatrixWorld();
    if (solid) room.add('demo' + g.children.length, geometry(geo.attributes.position.array, geo.index.array), label, 'demo', m.matrixWorld, 0, false); return m;
  };
  const wall = '#e9573f', trim = '#fff4e2';
  box(7, .1, 9.4, 0, -.1, -3.2, '#d9a066', 'floor'); for (let i = -13; i < 14; i++) box(.012, .002, 9.4, i * .26, 0, -3.2, '#c18a52', '', false);
  box(7, 3, .1, 0, 0, -7.4, wall, 'wall'); box(.1, 3, 9.4, -3.5, 0, -3.2, wall, 'wall'); box(.1, 3, 9.4, 3.5, 0, -3.2, wall, 'wall'); box(7, 3, .1, 0, 0, 1.5, wall, 'wall');
  box(7, .1, 9.4, 0, 3, -3.2, trim, 'ceiling'); box(7, .12, .03, 0, 0, -7.34, trim, '', false); box(.03, .12, 9.4, -3.44, 0, -3.2, trim, '', false); box(.03, .12, 9.4, 3.44, 0, -3.2, trim, '', false);
  // finestra
  box(1.9, 1.5, .05, 1.35, 1, -7.35, trim, '', false); for (const [x, y] of [[.92, 1.07], [1.78, 1.07], [.92, 1.78], [1.78, 1.78]]) { const m = box(.8, .65, .02, x, y, -7.32, '#bfe8ff', '', false); m.material.emissive.set('#bfe8ff'); m.material.emissiveIntensity = .75; m.castShadow = false; }
  // divano
  const s = '#1f5fbf'; box(2.1, .42, .9, -1.5, .02, -6.5, s, 'couch'); box(2.1, .5, .22, -1.5, .4, -6.88, s, 'couch'); box(.2, .6, .9, -2.6, .02, -6.5, s, 'couch'); box(.2, .6, .9, -.4, .02, -6.5, s, 'couch');
  box(.45, .4, .14, -2.15, .44, -6.66, '#ffd84d', 'couch', true, .2); box(.45, .4, .14, -.9, .44, -6.66, trim, 'couch', true, -.15);
  // tappeto, tavolino, tavolo
  box(2.9, .012, 2, -1.2, 0, -4.9, trim, '', false); box(2.6, .014, 1.7, -1.2, 0, -4.9, '#2f8f83', '', false);
  box(1.1, .05, .6, -1.4, .38, -4.9, '#8a5a34', 'table'); for (const [a, b] of [[-.5, -.25], [.5, -.25], [-.5, .25], [.5, .25]]) box(.05, .38, .05, -1.4 + a, 0, -4.9 + b, '#8a5a34', 'table');
  box(1.5, .05, .8, 2.3, .72, -4, trim, 'table'); for (const [a, b] of [[-.68, -.33], [.68, -.33], [-.68, .33], [.68, .33]]) box(.06, .72, .06, 2.3 + a, 0, -4 + b, trim, 'table');
  box(.26, .2, .34, 2.5, .77, -4, '#ffd84d', 'other', true, .4); box(.42, .05, .42, 1.3, .42, -3.9, '#1f5fbf', 'other'); box(.42, .5, .05, 1.1, .45, -3.9, '#1f5fbf', 'other', true, 1.57); for (const [a, b] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) box(.04, .42, .04, 1.3 + a, 0, -3.9 + b, '#1f5fbf', 'other');
  // libreria
  const k = trim; for (const y of [0, .45, .9, 1.35, 1.8]) box(.36, .04, 1.5, -3.27, y, -3, k, 'shelf'); for (const z of [-3.75, -2.25]) box(.36, 1.84, .04, -3.27, 0, z, k, 'shelf');
  const cols = ['#1f5fbf', '#ffd84d', '#2f8f83', '#fff4e2', '#12337a', '#f39c6b']; let n = 0;
  for (const y of [.04, .49, .94, 1.39]) for (let z = -3.66; z < -2.5 + (n % 3) * .08; z += .062) { n++; if (n % 11 === 0) continue; box(.22, .24 + (n * 7 % 5) * .025, .05, -3.25, y, z, cols[(n * 5) % 6], '', false); }
  // pianta e lampada
  box(.34, .34, .34, 3, 0, -6.8, trim, 'plant'); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), mat(i % 2 ? '#2f8f53' : '#3faa62')); const a = i * 2.4; m.scale.set(.55, 1.5, .55); m.position.set(3 + Math.cos(a) * .17, .75 + (i % 4) * .17, -6.8 + Math.sin(a) * .17); m.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); m.castShadow = true; g.add(m); }
  room.scene.add(g); room.refresh(); return g;
}
