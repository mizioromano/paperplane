// Controllo della fisica senza browser: node test/volo.mjs (serve three installato con npm)
import assert from 'node:assert/strict';
import { Vector3, Euler } from 'three';
import { TYPES } from '../js/planes.js';
import { Flight } from '../js/aero.js';
function fly(T, speed, { up = 5, h = 1.6, skew = 0 } = {}) {
  const F = new Flight(T); F.turnTrim = skew; F.p.set(0, h, 0); F.q.setFromEuler(new Euler(up * Math.PI / 180, 0, 0)); F.v.set(0, 0, -speed).applyQuaternion(F.q);
  let t = 0, turn = 0, E0 = 9.81 * h + speed ** 2 / 2;
  while (F.p.y > 0 && t < 30) { F.height = F.p.y; F.step(); t += .001; turn += F.w.x * .001; const E = 9.81 * F.p.y + F.v.lengthSq() / 2; assert(E < E0 + .3, T.id + ': energia creata dal nulla'); E0 = Math.min(E0, E); }
  return { t, d: Math.hypot(F.p.x, F.p.z), x: F.p.x, turn: turn * 57.3, v: F.v.length() };
}
const R = {};
for (const T of TYPES) {
  const r = R[T.id] = fly(T, 4); console.log(T.name.padEnd(9), `4 m/s: ${r.d.toFixed(1)} m in ${r.t.toFixed(1)} s, arrivo a ${r.v.toFixed(1)} m/s;  7 m/s: ${fly(T, 7).d.toFixed(1)} m;  baricentro a ${(T.cgPos.z * 1000).toFixed(0)} mm dal muso;  piega storta: ${fly(T, 4, { skew: .011 }).x.toFixed(1)} m di lato`);
  assert(r.d > 3 && r.d < 14 && r.t > 1 && r.t < 6, T.id);
}
assert(R.aliante.t > R.freccia.t, "l'aliante deve restare in aria più della freccia");
assert(fly(TYPES.find(t => t.id === 'acrobata'), 8).turn > 300, "l'acrobata deve fare il giro della morte");
console.log('Tutto a posto.');
