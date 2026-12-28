const test = require('node:test'), A = require('node:assert');
const { base } = require('./cargar.js');
// Baño de 4 × 3 con su plano final y la bajante en la esquina de arriba a la izquierda
const casa = (lim) => { const e = { id: 'a', tipo: 'bano', nombre: 'Baño', fotos: [], nota: '', obra: [], ...base({ muebles: [], lim: { bajante: { x: 0, y: 0, ax: 0, ay: 0 }, ...lim } }) }, p = { id: 'p', nombre: 'x', reforma: {}, estancias: [e] }; prepara(p, e); return [e, p, p.estancias[1]]; };
const mete = (f, que, pt) => { const x = creaCosa(que); (que[0] === 'm' ? f.muebles : que[0] === 'h' ? f.huecos : f.obra).push(x); situaCosa(f, que[0], x, pt); return x; };
test('distribución: lo que se arrastra se pega a la pared y trae sus tomas', () => {
  const [, , f] = casa(), w = mete(f, ['m', 'inodoro', 'Inodoro'], [3700, 1500]); A.equal(w.rot, 90); A.equal(w.x + w.d / 2, 4000); A.deepEqual(espaldaDe(w), [4000, 1500]); A.deepEqual(f.obra.filter((o) => o.mueble === w.id).map((o) => o.tipo).sort(), ['agua', 'desague']); A.ok(f.obra.every((o) => o.pared === 1));
  situaCosa(f, 'm', w, [1000, 2800]); A.equal(w.rot, 180); A.equal(w.y + w.d / 2, 3000); A.ok(f.obra.filter((o) => o.mueble === w.id).every((o) => o.pared === 2));
  const d = mete(f, ['m', 'ducha', 'Ducha'], [300, 300]); A.deepEqual(cajaMueble(d).x, 0); A.equal(cajaMueble(d).y, 0); A.deepEqual(f.obra.filter((o) => o.mueble === d.id).map((o) => o.tipo).sort(), ['agua', 'sumidero']);
  PALETA.bano.concat(PALETA.cocina, PALETA.salon, PALETA.dormitorio).forEach((q) => A.ok(creaCosa(q).tipo === q[1]));
});
test('semáforo del inodoro: verde, amarillo y rojo', () => {
  const v = (lim, x) => { const [, p, f] = casa(lim), w = mete(f, ['m', 'inodoro', 'I'], [x, 100]); return desagueDe(p, f, w); };
  A.equal(v({ baja: 150 }, 1900).s, 'si'); A.equal(v({ baja: 150 }, 2900).s, 'quiza'); A.equal(v({ baja: 130 }, 3500).s, 'no'); // 2 % en 4 cm: 2 m
  A.equal(v({ baja: 0 }, 900).s, 'si'); A.equal(v({ baja: 0 }, 2500).s, 'no'); A.equal(v({ baja: NOSE }, 3500).s, 'quiza');
  const ojo = { bajante: { x: 0, y: 0, ax: 1, ay: 0 }, baja: 150 }; A.equal(v(ojo, 1900).s, 'quiza'); A.equal(v({ bajante: NOSE }, 900), null); A.equal(v({ baja: 150 }, 1900).d, 1900);
  const b = { ojo: false, baja: 0 }; Object.keys(DESAGUES).forEach((t) => { const h = hastaDonde(t, b); A.ok(h.si >= 0 && h.quiza > h.si, t); });
});
test('distribución: la bajante se corre con el recinto', () => {
  const [e, p] = casa(); e.recintos = [recintoDe(e, [[-1500, 0], [-100, 0], [-100, 3000], [-1500, 3000]])]; ponTira(e, e.recintos[0], [[0, 1500]]); cuadra(p); const f = p.estancias.find(esFinal); A.ok(f.des[0] > 1000); A.equal(bajanteEn(p, f).x, f.des[0]);
});
test('luz del espejo: interruptor propio o con la general', () => {
  const [, p, f] = casa(), lv = mete(f, ['m', 'lavabo', 'Lavabo'], [2000, 200]), es = mete(f, ['o', 'espejo', 'E'], [2200, 60]); A.equal(es.dist + es.w / 2, 2000); A.ok(lv);
  A.match(avisosReparto(p, f).map((x) => x[0]).join(), /interruptor/); espejoSolo(f, es, true); const i = suInterruptor(f, es); A.ok(i && i.pared === es.pared && !f.huecos.some((h) => h.pared === i.pared && i.dist > h.dist && i.dist < h.dist + h.ancho)); A.equal(generalDe(f), undefined);
  const g = mete(f, ['o', 'interruptor', 'I'], [200, 2990]), l = mete(f, ['o', 'punto', 'L'], [2000, 1500]); A.equal(enciendeDe(f, l), g); A.equal(enciendeDe(f, es), i); A.deepEqual(suyas(f, g), [l]);
  situaCosa(f, 'o', es, [3990, 1500]); A.equal(i.pared, 1); espejoSolo(f, es, false); A.equal(enciendeDe(f, es), g); A.ok(!f.obra.includes(i)); A.ok(!avisosReparto(p, f).some((x) => /Falta/.test(x[0])));
  espejoSolo(f, es, true); const c = T.limpiarProyecto(JSON.parse(JSON.stringify(p))).estancias[1]; A.deepEqual(c.enciende, f.enciende); cuadra(p); A.ok(suInterruptor(f, es)); const k = clonarEstancias(p.estancias, new Map())[1]; A.ok(suInterruptor(k, k.obra.find((o) => o.tipo === 'espejo')));
  const m = T.limpiarProyecto(JSON.parse(JSON.stringify({ ...p, estancias: [p.estancias[0], { ...f, enciende: { x: 'y', [es.id]: 7 } }] }))); A.equal(m.estancias[1].enciende, undefined);
});
test('distribución: avisa cerca de la ducha y con el pilar', () => {
  const [, p, f] = casa(); f.muebles.push({ id: 'pl', tipo: 'pilar', nombre: 'Pilar', w: 300, d: 300, x: 3500, y: 2800, rot: 0 }); mete(f, ['m', 'ducha', 'D'], [300, 300]); mete(f, ['o', 'enchufe', 'E'], [1500, 0]); const w = mete(f, ['m', 'inodoro', 'I'], [3500, 2900]), t = avisosReparto(p, f).map((x) => x[0]).concat(problemas(f).map((x) => x.texto)).join('|'); A.match(t, /60 cm/); A.match(t, /Pilar choca/); A.ok(w);
});
test('distribución: al terminar no vuelve a preguntar lo que ya se ve', () => {
  const [e, p, f] = casa({ baja: 130 }); mete(f, ['m', 'inodoro', 'I'], [3600, 100]); const antes = preguntasTodas(p, e).map((q) => q.id); A.ok(antes.includes('cosas')); cierraReparto(p, f); const q = preguntasTodas(p, e).map((x) => x.clave); ['cosas', 'aguaV', 'luzV', 'huecosQ', 'wcM', 'tabN', 'tabM'].forEach((k) => A.ok(!q.includes(k), k));
  A.equal(f.reforma.ducha, 'no'); A.ok(avisosReforma(p, f).some((x) => /no da la pendiente/.test(x))); mete(f, ['m', 'ducha', 'D'], [300, 2700]); cierraReparto(p, f); A.equal(f.reforma.ducha, undefined); A.equal(f.reforma.duchaF, 130);
  mete(f, ['m', 'tabique', 'Tabique'], [2000, 1500]); A.ok(preguntasTodas(p, e).some((x) => x.clave === 'tabN')); A.ok(partidas(f).some((x) => /^Tabique nuevo/.test(x.n) && Math.abs(x.c - 2.5) < .01));
});
