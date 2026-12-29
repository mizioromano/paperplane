// Il ripiano in AR: i sei modelli da prendere con le dita e i comandi da toccare con l'indice.
import * as THREE from 'three';
import { TYPES } from './planes.js';
import { makeModel } from './model.js';
import * as sound from './sound.js';
const V = THREE.Vector3, W = 1440, H = 420, PX = 1 / 2000; // 0,72 m x 0,21 m
const FONT = '"Familjen Grotesk",sans-serif';
export function rr(x, a, b, w, h, r) { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); }

export class Shelf {
  constructor(scene, app) {
    this.app = app; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.level = 0; this.want = false; this.poke = [false, false];
    this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(W * PX, H * PX), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false }));
    this.panel.rotation.x = -.6; this.g.add(this.panel);
    this.slots = TYPES.map((T, i) => {
      const m = makeModel(T), a = (i - 2.5) * .128; m.position.set(a, .17 + (i % 2) * .012, -.075 + a * a * .25); m.scale.setScalar(.5); m.rotation.set(.35, .5, 0); this.g.add(m); return { T, m };
    });
    const col = (W - 40) / 8, b = (i, id, w = 1) => ({ id, x: 20 + i * col + 5, y: 292, w: col * w - 10, h: 104 });
    this.buttons = [b(0, 'clear'), b(1, 'assist'), b(2, 'down'), b(3, 'up'), b(4, 'trail'), b(5, 'room'), b(6, 'doors'), b(7, 'print')];
    this.draw();
  }
  label(id) {
    const o = this.app.opt, s = v => v ? 'sì' : 'no', room = this.app.room;
    return { clear: ['Raccogli', 'tutti'], assist: ['Aiuto', 'al lancio: ' + s(o.assist)], down: ['Naso', 'più giù'], up: ['Naso', 'più su'], trail: ['Scia', s(o.trail)],
      room: room.count ? ['Mostra', 'stanza: ' + s(room.show)] : ['Scansiona', 'la stanza'], doors: ['Porte', { auto: 'automatiche', aperte: 'aperte', chiuse: 'chiuse' }[o.doors]], print: this.app.leaving ? ['Esci', 'e apri'] : ['Stampa', 'il foglio'] }[id];
  }
  draw() {
    const x = this.c.getContext('2d'); x.clearRect(0, 0, W, H); x.fillStyle = '#12337af2'; rr(x, 0, 0, W, H, 36);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    TYPES.forEach((T, i) => { const cx = W / 2 + (i - 2.5) * 256; x.fillStyle = T === this.app.type ? '#ffd84d' : '#fff'; x.font = `700 38px ${FONT}`; x.fillText(T.name, cx, 48); });
    const cur = this.app.type; x.fillStyle = '#ffd84d'; x.font = `600 32px ${FONT}`; const t = this.app.opt.trim;
    x.fillText(`${cur.name}: ${cur.note.toLowerCase()}. Alettoni ${t ? (t > 0 ? 'su ' : 'giù ') + Math.abs(t) + '°' : 'dritti'}.`, W / 2, 116);
    x.fillStyle = '#fff'; x.font = `500 32px ${FONT}`; x.fillText(this.app.message(), W / 2, 176); x.fillText(this.app.status(), W / 2, 230);
    for (const b of this.buttons) {
      const on = b.id === 'assist' && this.app.opt.assist || b.id === 'trail' && this.app.opt.trail || b.id === 'room' && this.app.room.show || b.id === 'print' && this.app.leaving;
      x.fillStyle = b === this.hot ? '#ff4b2e' : on ? '#ffd84d' : '#fff'; rr(x, b.x, b.y, b.w, b.h, 20); x.fillStyle = '#12337a';
      const [p, q] = this.label(b.id); x.font = `700 30px ${FONT}`; x.fillText(p, b.x + b.w / 2, b.y + 36); x.font = `500 25px ${FONT}`; x.fillText(q, b.x + b.w / 2, b.y + 74);
    }
    this.tex.needsUpdate = true;
  }
  place(head, fwd) {
    const f = new V(fwd.x, 0, fwd.z).normalize(); this.g.position.copy(head).addScaledVector(f, .5); this.g.position.y = Math.max(.55, head.y - .4);
    this.g.rotation.y = Math.atan2(-f.x, -f.z); this.at = head.clone(); this.dir = f; this.g.updateMatrixWorld(true);
  }
  update(dt, head, fwd, show) {
    if (show && !this.want) { const f = new V(fwd.x, 0, fwd.z).normalize(); if (!this.at || this.level === 0 && (this.at.distanceTo(head) > .35 || this.dir.dot(f) < .75)) this.place(head, fwd); }
    // se ci si allontana il ripiano segue, ma solo quando è davvero fuori portata
    if (show && this.at && Math.hypot(head.x - this.at.x, head.z - this.at.z) > 1.1) this.place(head, fwd);
    this.want = show; this.level = Math.max(0, Math.min(1, this.level + (show ? dt : -dt) * 5));
    this.g.visible = this.level > 0; this.g.scale.setScalar(.6 + .4 * this.level); this.panel.material.opacity = this.level;
  }
  // Modello più vicino al pizzico, oppure null
  pick(p) {
    if (this.level < .9) return null; let best = null, bd = .085;
    for (const s of this.slots) { const d = s.m.getWorldPosition(new V()).distanceTo(p); if (d < bd) { bd = d; best = s.T; } } return best;
  }
  touch(hands) {
    if (this.level < .9) return null; let act = null, hot = null; const inv = this.panel.matrixWorld.clone().invert();
    hands.forEach((h, i) => {
      if (!h.tracked) return; const p = h.tip.clone().applyMatrix4(inv), px = p.x / PX + W / 2, py = H / 2 - p.y / PX;
      const b = p.z < .035 && p.z > -.05 && this.buttons.find(b => px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h); if (b) hot = b;
      const down = b && (h.isHand ? p.z < .008 : h.began); if (down && !this.poke[i]) { act = b.id; sound.click(); } this.poke[i] = h.isHand ? !!(down || this.poke[i] && b && p.z < .02) : false;
    });
    if (hot !== this.hot) { this.hot = hot; this.draw(); } return act;
  }
  near(p) { const q = p.clone().applyMatrix4(this.panel.matrixWorld.clone().invert()); return this.level > .5 && Math.abs(q.x) < W * PX / 2 + .04 && Math.abs(q.y) < .16 && Math.abs(q.z) < .12; }
}

// Cartellino con il risultato del volo
export class Tag {
  constructor(scene) {
    this.c = document.createElement('canvas'); this.c.width = 640; this.c.height = 200; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false, toneMapped: false })); this.s.renderOrder = 20; this.s.visible = false; this.life = 0; scene.add(this.s);
  }
  show(p, a, b) {
    const x = this.c.getContext('2d'); x.clearRect(0, 0, 640, 200); x.fillStyle = '#12337af2'; rr(x, 0, 0, 640, 200, 36); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#ffd84d'; x.font = `700 88px ${FONT}`; x.fillText(a, 320, 74); x.fillStyle = '#fff'; x.font = `500 40px ${FONT}`; x.fillText(b, 320, 152);
    this.tex.needsUpdate = true; this.p = p.clone(); this.life = 6; this.s.visible = true;
  }
  update(dt, eye) {
    if (this.life <= 0) return; this.life -= dt; this.s.visible = this.life > 0; const d = Math.max(.6, eye.distanceTo(this.p));
    this.s.position.copy(this.p); this.s.position.y += .06 + d * .06; this.s.scale.set(d * .2, d * .0625, 1); this.s.material.opacity = Math.min(1, this.life);
  }
}
