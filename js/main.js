import * as THREE from 'three';
import { TYPES, build } from './planes.js';
import { valid } from './pieghe.js';
import { MODES } from './porte.js';
import { Room } from './room.js';
import { Hand } from './hands.js';
import { PaperPlane } from './plane.js';
import { Shelf, Tag } from './shelf.js';
import { buildDemo } from './demo.js';
import * as sound from './sound.js';

const V = THREE.Vector3, Q = THREE.Quaternion, $ = id => document.getElementById(id), it = (n, d = 1) => n.toFixed(d).replace('.', ',');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('aeroplani.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('aeroplani.' + k, JSON.stringify(v)); } catch { } } };
const UP = new V(0, 1, 0), MAX = 14;

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .02, 40);
scene.add(new THREE.HemisphereLight('#ffffff', '#c9b8a6', 2.1)); const sun = new THREE.DirectionalLight('#fff3dc', 2.2); sun.position.set(2.2, 2.9, .8); sun.target.position.set(-.5, 0, -4); scene.add(sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: .1, far: 12 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .01;

const room = new Room(scene), hands = [new Hand(scene), new Hand(scene)], planes = [];
const app = {
  room, type: TYPES.find(t => t.id === store.get('type', 'nakamura')) || TYPES[1], opt: { assist: true, trail: true, trim: 0, doors: 'auto', ...store.get('opt', {}) }, last: '', best: store.get('best', 0), asked: 0,
  message() { return this.last || 'Prendi un modello con pollice e indice, poi lancialo.'; },
  status() {
    if (!room.count) return this.scanAge > 3 ? 'Stanza non trovata: tocca Scansiona per rispettare i mobili.' : 'Cerco pareti e mobili…';
    const w = room.ways; return `Stanza riconosciuta. ${w.count ? `Porte aperte: ${w.free} su ${w.count}.` : 'Nessuna porta segnata.'}${this.best ? ` Record ${it(this.best)} m.` : ''}`;
  }, scanAge: 0
};
const forms = store.get('forma', {}); for (const T of TYPES) if (valid(T.id, forms[T.id])) build(T, forms[T.id]); // misure scelte nella pagina di stampa
room.setDoors(app.opt.doors);
const shelf = new Shelf(scene, app), tag = new Tag(scene);
let demo = buildDemo(room);
const AR = () => renderer.xr.isPresenting;
function setType(T) { app.type = T; $('pr').href = 'stampa.html#' + T.id; store.set('type', T.id); shelf.draw(); chips(); }
function spawn(T) {
  const p = new PaperPlane(T, scene, !AR()); planes.push(p);
  while (planes.length > MAX) { const i = planes.findIndex(x => x.state === 'rest'); planes.splice(i < 0 ? 0 : i, 1)[0].dispose(); } return p;
}
function clearAll() { for (const p of planes) p.dispose(); planes.length = 0; for (const h of hands) h.plane = null; held = null; }
function landed(p) {
  const d = p.distance; if (d < .3) return; const rec = d > app.best + .05 && d > 1; if (rec) { app.best = d; store.set('best', d); }
  app.last = `Ultimo volo: ${it(d)} m in ${it(p.air)} s, partito a ${it(p.v0)} m/s.${rec ? ' Record!' : ''}`;
  tag.show(p.F.p, `${it(d)} m`, rec ? 'Nuovo record!' : `${it(p.air)} s · ${it(p.v0)} m/s`); shelf.draw(); $('info').textContent = app.last;
}
const look = (dir, up = UP) => new Q().setFromRotationMatrix(new THREE.Matrix4().lookAt(new V(), dir, up));
function level(q, k) { // riporta l'aeroplano verso l'orizzontale mantenendo la direzione
  const f = new V(0, 0, -1).applyQuaternion(q); f.y = 0; if (f.lengthSq() < .02) return q.clone(); return q.clone().slerp(look(f.normalize()), k);
}
const gripOffset = T => new V(0, T.S.ring ? -T.S.ring : -T.S.k * .55 - T.cgPos.y, .004);

// ---------- Realtà aumentata ----------
let head = new V(0, 1.6, 0), fwd = new V(0, 0, -1), lastT = 0, quiet = 9, depthTick = 0, doorKey = '';
function grab(h, T, plane) {
  h.plane = plane || spawn(T); const p = h.plane; p.state = 'held'; if (p.trail) p.trail.visible = false;
  const f = h.pos.clone().sub(h.wrist); f.y = 0; const g = new V(fwd.x, 0, fwd.z).normalize(); f.normalize(); if (!(f.dot(g) > .5)) f.copy(g); else f.add(g).normalize();
  h.rel = h.quat.clone().invert().multiply(look(f)); setType(p.T); sound.rustle(); moveHeld(h);
}
function moveHeld(h) {
  const p = h.plane, raw = h.quat.clone().multiply(h.rel); p.raw = raw; const q = app.opt.assist ? level(raw, .5) : raw;
  p.hold(h.pos.clone().sub(gripOffset(p.T).applyQuaternion(q)), q);
}
function throwPlane(h) {
  const p = h.plane; h.plane = null; const v = h.velocity(), s = v.length(), w = new V();
  if (app.opt.assist && s > 1) {
    const d = v.clone().normalize(), side = new V(1, 0, 0).applyQuaternion(p.F.q), up = UP.clone().addScaledVector(side, side.y * -.35);
    if (Math.abs(d.y) < .97) p.F.q.slerp(look(d, up).multiply(new Q().setFromAxisAngle(new V(1, 0, 0), .06)), .9); // come fanno le dita: muso nella direzione del gesto
  } else w.copy(h.spin()).multiplyScalar(.3).clampLength(0, 8).applyQuaternion(p.F.q.clone().invert());
  p.v0 = s; p.release(v, w, app.opt.trim, app.opt.trail);
}
function action(id) {
  const o = app.opt;
  if (id === 'clear') { clearAll(); app.last = ''; sound.rustle(); } if (id === 'assist') o.assist = !o.assist; if (id === 'trail') o.trail = !o.trail;
  if (id === 'up') o.trim = Math.min(8, o.trim + 1); if (id === 'down') o.trim = Math.max(-8, o.trim - 1);
  if (id === 'room') { if (room.count) room.toggleShow(); else renderer.xr.getSession()?.initiateRoomCapture?.().catch(() => { app.last = 'Per scansionare: Impostazioni del Quest, Spazio fisico.'; shelf.draw(); }); }
  if (id === 'doors') { o.doors = MODES[(MODES.indexOf(o.doors) + 1) % 3]; room.setDoors(o.doors); }
  if (id === 'print' && app.leaving) { const url = 'stampa.html#' + app.type.id, S = renderer.xr.getSession(); S.addEventListener('end', () => location.href = url); S.end(); return; }
  app.leaving = id === 'print'; if (app.leaving) app.last = `Tocca ancora per uscire dall'AR e aprire il foglio: ${app.type.name}.`;
  store.set('opt', o); shelf.draw(); controls();
}
function xrFrame(t, frame, dt) {
  const ref = renderer.xr.getReferenceSpace(), viewer = frame.getViewerPose(ref), srcs = [...frame.session.inputSources]; if (!viewer) return;
  head.copy(viewer.transform.position); fwd.set(0, 0, -1).applyQuaternion(new Q().copy(viewer.transform.orientation));
  const n0 = room.count; room.updateXR(frame, ref); app.scanAge += dt; if (room.count !== n0 || app.scanAge > 3 && app.scanAge - dt <= 3) shelf.draw();
  if (planes.some(p => p.state === 'fly') || ++depthTick % 4 === 0) room.updateDepth(frame, viewer); else room.live = null;
  room.updateDoors(dt, head); const dk = room.ways.count + '/' + room.ways.free; if (dk !== doorKey) { doorKey = dk; shelf.draw(); }
  ['left', 'right'].forEach((side, i) => {
    const h = hands[i], src = srcs.find(s => s.handedness === side && (s.hand || s.gripSpace)); h.update(src, frame, ref, t, dt);
    if (h.plane) { if (h.ended) throwPlane(h); else if (h.tracked) moveHeld(h); }
  });
  const act = shelf.touch(hands.map(h => h.plane ? { tracked: false } : h)); if (act) action(act);
  for (const h of hands) if (h.began && !h.plane) {
    const T = shelf.pick(h.pos); if (T) { grab(h, T); continue; } if (act || shelf.near(h.pos)) continue;
    const near = planes.filter(p => p.state !== 'held').map(p => [p, p.F.p.distanceTo(h.pos)]).filter(a => a[1] < Math.max(.1, a[0].T.span * .5 + .02)).sort((a, b) => a[1] - b[1])[0];
    if (near) { if (near[0].state === 'fly' && near[0].time > .4) { app.last = 'Preso al volo!'; tag.show(h.pos, 'Preso!', `dopo ${it(near[0].time)} s`); } grab(h, null, near[0]); continue; }
    // pizzico nel vuoto: un altro aeroplano uguale. Non vale con il palmo verso il viso, che è il gesto di sistema del Quest
    if (!h.isHand || h.palm.dot(head.clone().sub(h.pos).normalize()) < .55) grab(h, app.type);
  }
  const busy = hands.some(h => h.plane) || planes.some(p => p.state === 'fly'); quiet = busy ? 0 : quiet + dt;
  shelf.update(dt, head, fwd, quiet > 1.4);
}

// ---------- Prova a schermo ----------
let holdY = -.3, held = null, wait = 0, drag = null, yaw = 0, pitch = -.06, follow = 0; const eye = new V(0, 1.6, .9), hist = [];
function ready() { held = spawn(app.type); held.lift = 0; }
function screenFrame(dt) {
  camera.position.copy(eye); const fly = planes.find(p => p.state === 'fly'), target = fly || follow > 0 && planes[planes.length - 1];
  follow = fly ? 1.6 : follow - dt;
  let y = yaw, x = pitch; if (target && target !== held) { const d = target.F.p.clone().sub(eye); y = Math.atan2(-d.x, -d.z); x = Math.max(-.65, Math.min(.5, Math.atan2(d.y, Math.hypot(d.x, d.z)) + .1)); y = Math.max(-1.2, Math.min(1.2, y)); }
  const e = new THREE.Euler(x, y, 0, 'YXZ'); camera.quaternion.slerp(new Q().setFromEuler(e), 1 - Math.exp(-dt * 5)); camera.updateMatrixWorld();
  if (!held && !fly && (wait -= dt) < 0) ready();
  if (held) {
    const a = drag?.throw ? drag : { x: 0, y: holdY }, k = .62 * Math.tan(camera.fov * Math.PI / 360); const o = new V(a.x * k * camera.aspect, a.y * k + Math.sin(performance.now() / 700) * .003, -.62).applyMatrix4(camera.matrixWorld);
    held.F.p.lerp(o, held.lift ? .5 : 1); held.lift = 1; held.hold(held.F.p, look(new V(0, .04, -1).applyQuaternion(camera.quaternion)));
  }
}
const ndc = e => ({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 });
$('c').addEventListener('pointerdown', e => {
  sound.unlock(); const p = ndc(e); $('c').setPointerCapture(e.pointerId); let on = false;
  if (held) { const s = held.F.p.clone().project(camera); on = Math.hypot((s.x - p.x) * camera.aspect, s.y - p.y) < .45; }
  drag = { ...p, throw: on, yaw, pitch, x0: p.x, y0: p.y }; hist.length = 0; hist.push({ t: e.timeStamp, ...p });
});
$('c').addEventListener('pointermove', e => {
  if (!drag) return; const p = ndc(e); drag.x = p.x; drag.y = p.y; hist.push({ t: e.timeStamp, ...p }); while (hist.length > 2 && e.timeStamp - hist[0].t > 120) hist.shift();
  if (!drag.throw) { yaw = Math.max(-1.3, Math.min(1.3, drag.yaw + (p.x - drag.x0) * .9)); pitch = Math.max(-.6, Math.min(.5, drag.pitch - (p.y - drag.y0) * .6)); }
});
function up(e) {
  const d = drag; drag = null; if (!d?.throw || !held) return; const a = hist[0], b = hist[hist.length - 1], dt = Math.max(16, e.timeStamp - a.t) / 1000, vx = (b.x - a.x) * camera.aspect / dt, vy = (b.y - a.y) / dt;
  if (vy < .6) return; const s = Math.min(9, 1.6 + vy * .75), ang = Math.max(-.8, Math.min(.8, Math.atan2(vx, vy) * .7));
  const q = camera.quaternion.clone().premultiply(new Q().setFromAxisAngle(UP, -ang)), dir = new V(0, .07, -1).applyQuaternion(q).normalize(); held.F.q.copy(look(dir)); held.v0 = s; held.release(dir.multiplyScalar(s), new V(), app.opt.trim, app.opt.trail); held = null; wait = 1.7; $('hint').hidden = true;
}
$('c').addEventListener('pointerup', up); $('c').addEventListener('pointercancel', () => drag = null);

function chips() {
  $('types').innerHTML = TYPES.map(T => `<button id="t-${T.id}" data-t="${T.id}" aria-pressed="${T === app.type}"><b>${T.name}</b><span>${T.note}</span></button>`).join('');
}
$('types').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; setType(TYPES.find(t => t.id === b.dataset.t)); $('t-' + app.type.id).focus({ preventScroll: true }); if (held) { planes.splice(planes.indexOf(held), 1); held.dispose(); ready(); } else wait = 0; });
function controls() { const t = app.opt.trim; $('trim').textContent = t ? `Alettoni ${t > 0 ? 'su' : 'giù'} ${Math.abs(t)}°` : 'Alettoni dritti'; }
$('tu').onclick = () => action('up'); $('td').onclick = () => action('down'); $('cl').onclick = () => { clearAll(); wait = 0; };

// ---------- Avvio ----------
async function enter() {
  sound.unlock(); const base = { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'plane-detection', 'mesh-detection', 'layers'] };
  let s; $('arn').textContent = '';
  try { s = await navigator.xr.requestSession('immersive-ar', { ...base, optionalFeatures: [...base.optionalFeatures, 'depth-sensing'], depthSensing: { usagePreference: ['cpu-optimized'], dataFormatPreference: ['luminance-alpha', 'unsigned-short', 'float32'] } }); }
  catch (e) { if (e.name === 'NotAllowedError') { $('arn').textContent = 'Il visore non ha dato il permesso. Riprova e scegli Consenti.'; return; } try { s = await navigator.xr.requestSession('immersive-ar', base); } catch (f) { $('arn').textContent = 'La realtà aumentata non è partita: ' + f.message; return; } }
  clearAll(); scene.remove(demo); room.clear(); renderer.shadowMap.enabled = false; app.scanAge = 0; app.last = ''; app.leaving = false; quiet = 9; shelf.at = null; shelf.level = 0; shelf.want = false; shelf.draw(); document.body.classList.add('ar');
  s.addEventListener('end', () => { clearAll(); room.clear(); for (const h of hands) { h.occ.visible = false; h.pinch = false; h.hist.length = 0; } shelf.g.visible = false; tag.s.visible = false; tag.life = 0; renderer.shadowMap.enabled = true; demo = buildDemo(room); document.body.classList.remove('ar'); size(); });
  await renderer.xr.setSession(s);
}
$('ar').onclick = enter;
(async () => {
  let ok = false; try { ok = await navigator.xr?.isSessionSupported('immersive-ar'); } catch { }
  $('ar').hidden = !ok; $('arn').textContent = ok ? '' : 'Per la realtà aumentata apri questa pagina nel browser del Quest 3. Qui puoi provare i lanci.';
})();
function size() { if (AR()) return; camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < .8 ? 72 : 58; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); holdY = 1.13 - $('hint').parentElement.querySelector('#types').getBoundingClientRect().top / innerHeight * 2 + .08; }
addEventListener('resize', size); setType(app.type); controls(); size(); document.fonts?.ready.then(() => { shelf.draw(); size(); });
$('info').textContent = app.best ? `Record: ${it(app.best)} m` : '';

function tick(ms, frame) {
  const t = ms / 1000, dt = Math.min(.05, Math.max(0, t - lastT)); lastT = t;
  if (AR() && frame) xrFrame(t, frame, dt); else if (!AR()) { screenFrame(dt); head.copy(camera.position); }
  for (const p of planes) { p.update(dt, room, AR() ? hands : []); if (p.done) { p.done = false; landed(p); } }
  tag.update(dt, head); renderer.render(scene, camera);
}
renderer.setAnimationLoop(tick);
if (location.hash === '#debug') window.__app = { app, room, planes, hands, shelf, renderer, scene, camera, tick, V };
