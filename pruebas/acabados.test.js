const test = require('node:test'), A = require('node:assert');
const { base } = require('./cargar.js');
const casa = (r = {}, mas = {}, tipo = 'bano') => { const e = { id: 'a', tipo, nombre: 'Baño', fotos: [], nota: '', obra: [], ...base({ muebles: [], ...mas }) }, p = { id: 'p', nombre: 'x', reforma: {}, estancias: [e] }; prepara(p, e); const f = p.estancias[1]; Object.assign(f.reforma, r); return [f, p, e]; };
const L = { forma: 'D', lados: [4000, 2000, -2000, 1000, -2000, -3000], huecos: [] };
test('rejilla: correrla cambia los cortes, y una vuelta entera la deja igual', () => {
  const s = [{ poli: [[0, 0], [4000, 0], [4000, 3000], [0, 3000]], fuera: [] }], a = despiece(s, 600, 600, { j: 3 }); A.deepEqual(despiece(s, 600, 600, { j: 3, x: 603, y: 1206 }), a); A.deepEqual(despiece(s, 600, 600), despiece(s, 600, 600, { x: 0, y: 0 }));
  const b = despiece(s, 600, 600, { j: 3, x: 200, y: 100 }); A.equal(Math.round(b.tira), 97); A.equal(b.neta, a.neta); A.ok(b.piezas >= Math.floor(12e6 / 360000));
  const ver = []; despiece(s, 600, 600, { j: 3, x: 200, y: 100, ver }); A.ok(ver.length > 5 && ver.every((q) => q[0] >= 0 && q[2] <= 4000 && q[3] <= 3000)); // en naranja, solo dentro
});
test('rejilla: las piezas cubren todo, también trabadas y giradas', () => {
  [[190, 1200], [1200, 190], [300, 600], [600, 600]].forEach(([w, h]) => [0, 137, 500].forEach((x) => [false, true].forEach((t) => {
    const c = [0, 0, 4000, 3000], q = { j: 2, x, y: x * 2, t }, a = puestas(c, w, h, q).reduce((s, [u, v]) => s + Math.max(0, Math.min(4000, u + w + 2) - Math.max(0, u)) * Math.max(0, Math.min(3000, v + h + 2) - Math.max(0, v)), 0); A.ok(Math.abs(a - 12e6) < 12e6 * .004, `${w}x${h} ${x} ${t} ${a}`);
  })));
});
test('juntas: no salen de la habitación en forma de L ni pisan el plato', () => {
  const [f] = casa({ sueloN: 'baldosa', sueloF: '300x600', sueloJ: 30, sueloX: 50, sueloT: 'si' }, L), q = colocacion(f), s = sueloDe(f, true); s.fuera = [[0, 0, 900, 900]]; const o = rejilla(s, q); A.ok(o.length > 20);
  o.forEach((x) => { A.ok(dentro(f, [x[1], x[2]], 5), x.join()); A.ok(!(x[1] > 1 && x[1] < 899 && x[2] > 1 && x[2] < 899)); }); A.deepEqual(trozos(s.poli, 0, 3000), [[0, 2000]]); A.equal(q.j, 3);
});
test('suelo: medidas una sola vez, junta y lamas en las cantidades', () => {
  const [f] = casa({ sueloN: 'baldosa', sueloFM: '200x400' }), l = medidasSuelo(f); A.equal(new Set(l.map((x) => [x.w, x.h].sort().join())).size, l.length); A.ok(l.some((x) => x.mia)); A.ok(l.every((x, i) => !i || l[i - 1].merma <= x.merma));
  f.reforma.sueloN = 'tarima'; f.reforma.sueloF = '1200x190'; f.reforma.sueloJ = 30; A.equal(colocacion(f).j, 0); A.ok(colocacion(f).t); A.ok(partidas(f).some((x) => /^Lamas que hay que pedir/.test(x.n) && x.c >= 53)); f.reforma.sueloN = 'micro'; A.equal(colocacion(f), null); A.ok(dibujar(f, { k: .1, letra: 12, muebles: true }).t.every((x) => x.c !== 'junta'));
});
test('falso techo: rieles cada 40 en húmedo, 50 en seco', () => {
  const [f] = casa({ techoN: 'pladur', techoB: 200 }); A.equal(rielesCada(f), 400); A.equal(rieles(f).length, 9); A.ok(partidas(f).some((x) => x.n === 'Rieles del falso techo, cada 40 cm' && x.c === 27)); A.ok(partidas(f).some((x) => /humedad/.test(x.n)));
  f.reforma.techoS = 600; A.match(avisosTecho(f).join(), /40 cm/); delete f.reforma.techoS; f.reforma.techoZ = 'no'; A.equal(rielesCada(f), 500); A.ok(!partidas(f).some((x) => /humedad/.test(x.n))); A.equal(rielesCada(casa({}, {}, 'dormitorio')[0]), 500);
});
test('foso: sube lo que cabe, y la viga limita', () => {
  const [f, p] = casa({ techoN: 'pladur', techoB: 300 }), g = fosoDe(f, [[1000, 1000], [2500, 1010], [2490, 2000]]); A.deepEqual(g, { x: 1000, y: 1000, w: 1500, d: 1000, sube: 100 }); f.fosos = [g]; A.equal(subeHasta(f, g), 250); A.match(fosoDe(f, [[1100, 1100], [2000, 1900]]), /monta/); A.match(fosoDe(f, [[10, 10], [20, 200]]), /pequeño/);
  const v = vigaDe(f, [[2000, 30], [2010, 2950]]); A.deepEqual([v.w, v.d, v.rot, v.y], [3000, 300, 90, 1500]); f.muebles.push(v); A.equal(subeHasta(f, g), null); A.match(avisosTecho(f).join(), /Falta medir cuánto baja la viga/);
  f.reforma.vigaD = 200; A.equal(subeHasta(f, g), 50); A.match(avisosTecho(f).join('|'), /foso sube/); A.match(avisosTecho(f).join('|'), /5 cm.*extractor/); f.reforma.vigaD = 350; A.match(avisosTecho(f).join(), /a la vista/); A.ok(!partidas(f).some((x) => /Montar: viga/.test(x.n)));
  f.reforma.oscuro = 'borde'; A.ok(partidas(f).some((x) => /^Oscuro/.test(x.n) && x.c === 14)); A.ok(partidas(f).some((x) => x.n === 'Cantos de los fosos' && x.c === 5));
  const c = T.limpiarProyecto(JSON.parse(JSON.stringify(p))).estancias[1]; A.deepEqual(c.fosos, [g]); A.equal(c.reforma.vigaD, 350); A.equal(c.reforma.oscuro, 'borde'); const m = T.limpiarProyecto(JSON.parse(JSON.stringify({ ...p, estancias: [p.estancias[0], { ...f, fosos: [{ ...g, x: 9000 }, { x: 'a' }, null] }] }))); A.equal(m.estancias[1].fosos, undefined);
  const d = casa({ techoN: 'pladur', techoB: 300 }, L)[0]; A.match(fosoDe(d, [[1000, 1000], [3500, 2800]]), /sale/); const t = dibujar(f, { k: .1, letra: 12, muebles: true, cotas: true }); A.ok(t.caja.every(Number.isFinite));
});
test('acabados: no se vuelve a preguntar, y al ampliar el foso va con el plano', () => {
  const [f, p, e] = casa({ sueloN: 'baldosa', sueloF: '600x600', alic: 'no', pintar: 'pintar', techoN: 'pladur', techoB: 300, acab: 'si' }); f.fosos = [{ x: 1000, y: 1000, w: 1000, d: 1000, sube: 100 }];
  const k = preguntasTodas(p, e); A.ok(!k.some((q) => R_ACAB.includes(q.clave))); A.ok(!k.find((q) => q.clave === 'sueloQ').ops.some((o) => o[0] === 'no'));
  e.recintos = [recintoDe(e, [[-1500, 0], [-100, 0], [-100, 3000], [-1500, 3000]])]; ponTira(e, e.recintos[0], [[0, 1500]]); cuadra(p); const g = p.estancias.find(esFinal); A.ok(g.des[0] > 1000); A.equal(g.fosos[0].x, 1000 + g.des[0]); A.equal(g.reforma.sueloF, '600x600');
});
