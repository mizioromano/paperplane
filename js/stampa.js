// Pagina di stampa: foglio A4, decorazioni e istruzioni. Nasce dal «Generatore di aeroplani di carta».
import { W, H, C, WIDE, MODELS, valid, defaults, simulate, ap, reflM, sfn, area, cen, split, okF } from './pieghe.js';
import { TYPES, build } from './planes.js';
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('aeroplani.' + k)) ?? d; } catch { return d; } }, set = (k, v) => { try { localStorage.setItem('aeroplani.' + k, JSON.stringify(v)); } catch { } };
const TIPS = {
  freccia: 'Lancio deciso, appena verso l\'alto. Piega in su di 1 o 2 mm il bordo posteriore delle ali: senza, tende a picchiare.', nakamura: 'Lancio dolce e in orizzontale. Se picchia, piega in su di 1 mm il bordo posteriore delle ali.',
  aliante: 'Lancio dolce, in orizzontale, con le ali leggermente a V. Se si impenna sposta la graffetta in avanti, se picchia mettine una più leggera.', rondine: 'Lancio molto dolce: è il più lento. Piega appena in giù (1 mm) il bordo dietro della coda: così non si impenna.',
  acrobata: 'Piega in su di 1 o 2 mm il bordo posteriore delle ali e lancialo forte: sale e fa il giro.', anello: 'Tienilo per il bordo dietro, con la parte spessa davanti, e lancialo forte e dritto.'
};
const st = { model: 'nakamura', pat: 'racing', c1: '#e9573f', c2: '#12337a', op: 55, name: '', back: false, nums: true, soft: false, instr: true, seed: 7, ...get('stampa', {}) }, forms = get('forma', {});
for (const k in forms) if (!valid(k, forms[k])) delete forms[k];
const form = () => forms[st.model] || defaults(st.model); let cur;
const fromHash = () => { const h = location.hash.slice(1); if (MODELS[h]) st.model = h; };

function rnd(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function star(x, y, R, rot) { let d = ''; for (let i = 0; i < 10; i++) { const r = i % 2 ? R * .45 : R, a = rot + i * Math.PI / 5; d += (i ? 'L' : 'M') + (x + r * Math.sin(a)).toFixed(2) + ' ' + (y - r * Math.cos(a)).toFixed(2); } return `<path d="${d}Z"/>`; }
function decor(id, W, H) {
  const r = rnd(st.seed), a = st.c1, b = st.c2, full = f => `<rect width="${W}" height="${H}" fill="${f}"/>`, pat = (n, w, body, x = '') => `<defs><pattern id="${id}${n}" width="${w}" height="${w}" patternUnits="userSpaceOnUse"${x}>${body}</pattern></defs>` + full(`url(#${id}${n})`); let s = '';
  if (st.pat === 'racing') { s = `<g opacity=".18">${full(a)}</g>`; for (const x of [34, W - 46]) s += `<rect x="${x}" width="12" height="${H}" fill="${a}"/><rect x="${x + 14}" width="3" height="${H}" fill="${b}"/><rect x="${x - 5}" width="3" height="${H}" fill="${b}"/>`; for (let y = 0; y < 3; y++) for (let x = 0; x < W / 6; x++) if ((x + y) % 2) s += `<rect x="${x * 6}" y="${H - 18 + y * 6}" width="6" height="6" fill="${b}"/>`; }
  if (st.pat === 'stripes') s = pat('s', 26, `<rect width="13" height="26" fill="${a}"/><rect x="15" width="4" height="26" fill="${b}"/>`, ` patternTransform="rotate(${30 + Math.round(r() * 30)})"`);
  if (st.pat === 'camo') { const c = [a, b, '#3d4a2c']; s = full('#b7a57a'); for (let i = 0; i < 110; i++) { const x = (r() * W).toFixed(1), y = (r() * H).toFixed(1); s += `<ellipse cx="${x}" cy="${y}" rx="${(6 + r() * 18).toFixed(1)}" ry="${(4 + r() * 10).toFixed(1)}" transform="rotate(${Math.round(r() * 180)} ${x} ${y})" fill="${c[r() * 3 | 0]}"/>`; } }
  if (st.pat === 'stars') { s = full(b) + `<g fill="${a}">`; for (let i = 0; i < 55; i++) s += star(r() * W, r() * H, 2 + r() * 7, r() * 6); s += '</g>'; }
  if (st.pat === 'dots') s = pat('d', 16, `<rect width="16" height="16" fill="${a}"/><circle cx="4" cy="4" r="3" fill="${b}"/><circle cx="12" cy="12" r="3" fill="${b}"/>`);
  if (st.pat === 'checker') s = pat('c', 30, `<rect width="30" height="30" fill="${a}"/><rect width="15" height="15" fill="${b}"/><rect x="15" y="15" width="15" height="15" fill="${b}"/>`);
  let g = s ? `<g opacity="${st.op / 100}">${s}</g>` : ''; const n = esc(st.name.trim());
  if (n) for (const [x, rot] of [[28, -90], [W - 28, 90]]) g += `<text x="${x}" y="${H * .62}" transform="rotate(${rot} ${x} ${H * .62})" text-anchor="middle" dominant-baseline="middle" font-family="Familjen Grotesk,Arial,sans-serif" font-weight="700" font-size="${Math.min(22, 238 / Math.max(4, st.name.trim().length)).toFixed(1)}" fill="${b}" stroke="#fff" stroke-width=".8" paint-order="stroke">${n}</text>`;
  return g;
}
const COL = { V: '#1f6feb', M: '#d1242f' }, DASH = { V: '4 2.4', M: '6 1.8 1.2 1.8' };
function sheet({ dec, lines, id }) {
  const { def, sim } = cur, [w, h] = def.wide ? [H, W] : [W, H], o = st.soft ? .6 : 1; let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}mm" height="${h}mm"><rect width="${w}" height="${h}" fill="#fff"/>`; if (dec) s += decor(id, w, h); s += `<g transform="translate(${def.wide ? -WIDE[0] : 0} 0)">`;
  const badge = (x, y, n, c) => `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="3.4" fill="#fff" stroke="${c}" stroke-width=".5"/><text x="${x.toFixed(2)}" y="${(y + 1.35).toFixed(2)}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="3.8" fill="${c}">${n}</text>`;
  if (lines) {
    s += `<g opacity="${o}">`; for (const c of sim.creases) s += `<path d="M${c.a.map(v => v.toFixed(2))}L${c.b.map(v => v.toFixed(2))}" fill="none" stroke="${COL[c.type]}" stroke-width="${st.soft ? .35 : .55}" stroke-dasharray="${DASH[c.type]}"/>`;
    if (def.cut) s += `<path d="M0 ${def.cut}H${W}" stroke="#111" stroke-width=".7"/><text x="${W / 4}" y="${def.cut + 23.5}" text-anchor="middle" font-family="Arial,sans-serif" font-size="5" fill="#111" stroke="#fff" stroke-width="1" paint-order="stroke">striscia per la coda</text>` + (st.nums ? badge(12, def.cut, 1, '#111') : '');
    if (def.ring) s += `<path d="M${W - 10} 0V${H}" stroke="#777" stroke-width=".4" stroke-dasharray="1 2"/><text x="${W - 4}" y="${H - 50}" transform="rotate(-90 ${W - 4} ${H - 50})" text-anchor="middle" font-family="Arial,sans-serif" font-size="3.6" fill="#555">infila qui l'altra estremità</text>`;
    if (st.nums) { const best = {}; for (const c of sim.creases) { const k = c.step + '-' + c.fold, L = Math.hypot(c.a[0] - c.b[0], c.a[1] - c.b[1]); if (!best[k] || L > best[k].L) best[k] = { c, L }; } const put = []; for (const { c } of Object.values(best)) { let x, y; for (const t of [.5, .38, .62, .27, .73, .16, .84]) { x = c.a[0] + (c.b[0] - c.a[0]) * t; y = c.a[1] + (c.b[1] - c.a[1]) * t; if (put.every(q => Math.hypot(q[0] - x, q[1] - y) > 8)) break; } put.push([x, y]); s += badge(x, y, c.step, COL[c.type]); } }
    s += `<text x="${C}" y="${h - 5}" text-anchor="middle" font-family="Arial,sans-serif" font-size="2.8" fill="#444">${MODELS[st.model].name} · blu = a valle (verso di te) · rossa = a monte (all'indietro)</text></g>`;
  }
  return s + '</g></svg>';
}
// in stampa il foglio orizzontale si gira per stare nella pagina verticale
const upright = svg => cur.def.wide ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm"><g transform="translate(${W} 0) rotate(90)">${svg.replace(/width="297mm" height="210mm"/, 'width="297" height="210"')}</g></svg>` : svg;
const pts = P => 'M' + P.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
const HEAD = '<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#e9573f"/></marker></defs>';
const box = (x, y, w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}">${HEAD}${body}</svg>`;
const RING = box(0, 0, 200, 150, '<path d="M50 30h90a45 45 0 0 1 0 90H50z" fill="#cfe0f3" stroke="#1b2a3a" stroke-width="1.6"/><ellipse cx="50" cy="75" rx="20" ry="45" fill="#fff" stroke="#1b2a3a" stroke-width="1.6"/><path d="M50 38a16 37 0 0 1 0 74" fill="none" stroke="#1b2a3a" stroke-width="5"/><path d="M50 30h24a20 45 0 0 1 0 90H50" fill="none" stroke="#1b2a3a" stroke-width="1"/><path d="M20 75H4" stroke="#e9573f" stroke-width="3" marker-end="url(#ah)"/>');
function diagram(facets, step) {
  const all = facets.flatMap(F => F.poly.map(p => ap(F.M, p))); if (step?.scissors) all.push([0, H], [W, H]); const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs) - 16, x1 = Math.max(...xs) + 16, y0 = Math.min(...ys) - 16, y1 = Math.max(...ys) + 16; let s = '';
  if (step?.scissors) s += `<path d="${pts([[0, H - 60], [W, H - 60], [W, H], [0, H]])}" fill="#fff" stroke="#1b2a3a" stroke-width="1.1"/>`;
  for (const F of [...facets].sort((a, b) => a.z - b.z)) s += `<path d="${pts(F.poly.map(p => ap(F.M, p)))}" fill="${F.flip ? '#cfe0f3' : '#fff'}" stroke="#1b2a3a" stroke-width="1.1" stroke-linejoin="round"/>`;
  if (step?.clip) s += `<g transform="translate(${(x0 + 20).toFixed(1)} ${(y0 + 12).toFixed(1)})" fill="none" stroke="#e9573f" stroke-width="1.6"><path d="M2 26V3a3.5 3.5 0 0 1 7 0v20a2.5 2.5 0 0 1-5 0V7"/></g>`;
  if (step?.scissors) s += `<path d="M-10 ${H - 60}H${W + 10}" stroke="#111" stroke-width="3" stroke-dasharray="9 5"/>`;
  for (const fd of step?.folds || []) {
    const [p, q] = fd.line, dx = q[0] - p[0], dy = q[1] - p[1], ts = [];
    for (const x of [x0 + 4, x1 - 4]) if (dx) { const t = (x - p[0]) / dx, y = p[1] + t * dy; if (y >= y0 + 3 && y <= y1 - 3) ts.push(t); } for (const y of [y0 + 4, y1 - 4]) if (dy) { const t = (y - p[1]) / dy, x = p[0] + t * dx; if (x >= x0 + 3 && x <= x1 - 3) ts.push(t); }
    const v = fd.dir === 'front'; if (ts.length > 1) { const a = Math.min(...ts), b = Math.max(...ts); s += `<path d="M${p[0] + a * dx} ${p[1] + a * dy}L${p[0] + b * dx} ${p[1] + b * dy}" stroke="${v ? COL.V : COL.M}" stroke-width="2.2" stroke-dasharray="${v ? '7 4' : '10 3 2 3'}"/>`; }
    const f0 = sfn(p, q), ms = Math.sign(f0(fd.move)); let ax = 0, ay = 0, aw = 0; for (const F of facets) { if (!okF(F, fd)) continue; const { pos } = split(F.poly.map(u => ap(F.M, u)), u => ms * f0(u)); if (pos.length > 2) { const w = area(pos), c = cen(pos); ax += c[0] * w; ay += c[1] * w; aw += w; } }
    if (aw > 1) { const c = [ax / aw, ay / aw], e = ap(reflM(p, q), c), mix = t => [c[0] + (e[0] - c[0]) * t, c[1] + (e[1] - c[1]) * t], a = mix(.18), b = mix(.82), m = mix(.5), L = .35 * .64; s += `<path d="M${a}Q${m[0] - (e[1] - c[1]) * L} ${m[1] + (e[0] - c[0]) * L} ${b}" fill="none" stroke="#e9573f" stroke-width="2.4" marker-end="url(#ah)"${fd.creaseOnly ? ' marker-start="url(#ah)"' : ''}${v ? '' : ' stroke-dasharray="5 4"'}/>`; }
  }
  return box(x0, y0, x1 - x0, y1 - y0, s);
}
function steps() {
  const { def, sim } = cur, out = def.steps.map((s, i) => s.roll ? [i + 1, RING, s.text] : [i + 1, diagram(sim.states[i + (s.insert ? 1 : 0)], s), s.text]);
  out.push(['Vola!', def.ring ? RING : diagram(sim.states.at(-1)), (def.ring ? '' : 'Apri le ali quasi in orizzontale. ') + TIPS[st.model]]); return out.map(([n, d, t]) => `<div class="step"><div>${d}</div><b>${n}</b> ${esc(t)}</div>`);
}
function render() {
  const M = MODELS[st.model], F = form(), def = M.build(F.p, F.wl); cur = { def, sim: simulate(def) }; const T = build(TYPES.find(t => t.id === st.model), F);
  $('models').innerHTML = TYPES.map(t => `<button id="m-${t.id}" data-m="${t.id}" aria-pressed="${t.id === st.model}"><b>${t.name}</b><span>${MODELS[t.id].sub}</span></button>`).join('');
  if (!$('params').contains(document.activeElement)) $('params').innerHTML = M.params.map(q => `<label><span>${q.label} <b id="v-${q.k}"></b></span><input type="range" id="p-${q.k}" data-k="${q.k}" min="${q.min}" max="${q.max}" value="${F.p[q.k]}"></label>`).join(''); for (const q of M.params) $('v-' + q.k).textContent = F.p[q.k] + ' mm';
  $('wlb').hidden = !!M.ring; $('wl').checked = F.wl.on; $('wlr').hidden = M.ring || !F.wl.on; $('wlw').value = F.wl.w; $('wlv').textContent = F.wl.w + ' mm'; $('reset').hidden = !forms[st.model];
  $('data').textContent = M.ring ? `Piegato: lungo ${(T.length * 100).toFixed(1).replace('.', ',')} cm, 5 grammi. Baricentro a ${Math.round(T.cgPos.z * 1000)} mm dal bordo davanti.` : `Piegato: lungo ${Math.round(T.length * 100)} cm, largo ${Math.round(T.span * 100)} cm, ${def.clip ? '5,5 grammi con la graffetta' : '5 grammi'}. Baricentro a ${Math.round(T.cgPos.z * 1000)} mm dal muso.`;
  for (const k of ['pat', 'c1', 'c2', 'op', 'name']) if (document.activeElement !== $(k)) $(k).value = st[k]; for (const k of ['back', 'nums', 'soft', 'instr']) $(k).checked = st[k]; $('opv').textContent = st.op + '%';
  const back = st.back && (st.pat !== 'none' || st.name.trim()), pages = [sheet({ dec: !st.back, lines: true, id: 'a' })]; if (back) pages.push(sheet({ dec: true, id: 'b' })); $('bk').hidden = !back;
  $('sheets').className = back ? 'two' : ''; $('sheets').innerHTML = pages.map(p => `<div class="paper${def.wide ? ' wide' : ''}">${p}</div>`).join(''); const ss = steps(); $('steps').innerHTML = ss.join('');
  $('print').innerHTML = pages.map(p => `<div class="pg">${upright(p)}</div>`).join('') + (st.instr ? `<div class="pg ins"><h1>${M.name}${st.name.trim() ? ' · ' + esc(st.name.trim()) : ''}</h1><p>Blu tratteggiata: la carta viene verso di te. Rossa: la carta va dietro. Stampa al 100%.</p><div class="g${ss.length > 9 ? ' many' : ''}" style="grid-template-columns:repeat(${ss.length > 8 ? 3 : 2},1fr)">${ss.join('').replace(/#ah|"ah"/g, m => m.replace('ah', 'ahp'))}</div></div>` : '');
  set('stampa', st); if (location.hash.slice(1) !== st.model) history.replaceState(null, '', '#' + st.model);
}
const edit = f => { const F = structuredClone(form()); f(F); forms[st.model] = F; set('forma', forms); render(); };
$('models').onclick = e => { const b = e.target.closest('button'); if (b) { st.model = b.dataset.m; render(); $('m-' + st.model).focus({ preventScroll: true }); } };
$('params').oninput = e => edit(F => F.p[e.target.dataset.k] = +e.target.value); $('wl').onchange = e => edit(F => F.wl.on = e.target.checked); $('wlw').oninput = e => edit(F => F.wl.w = +e.target.value);
$('reset').onclick = () => { delete forms[st.model]; set('forma', forms); render(); };
for (const k of ['pat', 'c1', 'c2', 'name']) $(k).oninput = e => { st[k] = e.target.value; render(); }; $('op').oninput = e => { st.op = +e.target.value; render(); }; for (const k of ['back', 'nums', 'soft', 'instr']) $(k).onchange = e => { st[k] = e.target.checked; render(); };
$('seed').onclick = () => { st.seed = Math.random() * 1e6 | 0; render(); }; $('go').onclick = () => window.print(); $('fly').onclick = () => set('type', st.model);
$('svg').onclick = () => { const u = URL.createObjectURL(new Blob([sheet({ dec: !st.back, lines: true, id: 's' })], { type: 'image/svg+xml' })), a = document.createElement('a'); a.href = u; a.download = `paperplane-${st.model}.svg`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
addEventListener('hashchange', () => { fromHash(); render(); }); fromHash(); render();
