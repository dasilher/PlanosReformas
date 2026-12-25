const test = require('node:test'), A = require('node:assert');
const { base } = require('./cargar.js');
const casa = (c) => { const e = { id: 'a', tipo: 'dormitorio', nombre: 'Dormitorio', fotos: [], nota: '', obra: [], ...base(c) }; return [e, { id: 'p', reforma: {}, estancias: [e] }]; };
const caja = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], sup = (v) => area2(v) / 2 / 1e6;
const pon = (e, v, tira) => { const r = recintoDe(e, v); A.equal(typeof r, 'object', r); e.recintos = [...recintos(e), r]; if (tira) A.ok(ponTira(e, r, tira)); return r; };
const mide = (e, m) => { const id = e.recintos.at(-1).id; Object.entries(m).forEach(([k, v]) => A.equal(medirR(e, id, k, v), '', k)); return e.recintos.at(-1); };

test('recinto: a la derecha, toda la pared, con el grosor de la pared', () => {
  const [e] = casa(), r = pon(e, caja(4180, 90, 5600, 2930), [[4050, 1500]]); A.deepEqual([r.pared, r.largo, r.sep, r.tira], [1, 3000, 0, 'todo']);
  A.deepEqual(preguntasR(e, r).map((q) => q.clave), ['largo', 'ancho', 'grosor', 'sep', 'alto']); mide(e, { largo: 3000, ancho: 1200, grosor: 100, alto: 2500 });
  A.equal(faltanR(e), 0); const u = ampliada(e); A.deepEqual(u.v, caja(0, 0, 5300, 3000)); A.deepEqual(u.des, [0, 0]); A.deepEqual(paredesDe(e, 'tirar'), [1]);
});
test('recinto: por los cuatro lados se pega a su pared y las medidas de la habitación no cambian', () => {
  [[caja(300, -1500, 3900, -150), 0], [caja(4200, 100, 5500, 2900), 1], [caja(100, 3150, 3950, 4400), 2], [caja(-1500, 50, -100, 2950), 3]].forEach(([v, i]) => {
    const [e] = casa({ huecos: [] }), m = [40, 41]; pon(e, v, [i % 2 ? [i === 1 ? 4000 : 0, 1500] : [2000, i ? 3000 : 0]]); A.equal(e.recintos[0].pared, i); const L = i % 2 ? 3000 : 4000; mide(e, { largo: L, ancho: 1000, grosor: 120, alto: 2500 });
    const u = ampliada(e); A.deepEqual(u.v[2], i % 2 ? [5120, 3000] : [4000, 4120]); A.deepEqual(u.des, [i === 3 ? 1120 : 0, i ? 0 : 1120]); A.ok(m);
  });
});
test('recinto: más corto, a un lado, y solo se tira una parte', () => {
  const [e, p] = casa({ huecos: [] }), r = pon(e, caja(4100, 40, 5500, 1800), [[4000, 500], [4060, 1400]]); A.equal(r.lado, 0); A.equal(r.sep, 0); A.deepEqual(r.tira, { a: 500, w: 900 });
  mide(e, { largo: 1810, ancho: 1500, grosor: 100, sep: 0, ta: 400, tw: 1000, alto: 2400 }); const u = ampliada(e); A.equal(sup(u.v).toFixed(4), (12 + 1.81 * 1.5 + 1 * .1).toFixed(4)); A.equal(u.v.length, 12);
  A.deepEqual(paredesDe(e, 'tirar'), []); prepara(p, e); const x = partidas(e).find((q) => /^Tirar parte/.test(q.n)); A.equal(x.c, 2.5); A.ok(x.n.endsWith('1,00 m de ancho')); A.ok(avisosReforma(p, e).some((a) => a.includes('2,40')) && avisosReforma(p, e).some((a) => a.includes('técnico')));
  A.match(medirR(e, r.id, 'tw', 2000), /comparten/); A.equal(e.recintos[0].tira.w, 1000); // no cabe y no se cambia
});
test('recinto: sobresale de la esquina o se sitúa desde la derecha', () => {
  const [e] = casa({ huecos: [] }); pon(e, caja(4100, -900, 5000, 1500), [[4000, 700]]); A.ok(e.recintos[0].sep < 0); mide(e, { largo: 2500, ancho: 1000, sep: 800, grosor: 100, alto: 2500 }); A.equal(e.recintos[0].sep, -800);
  const u = ampliada(e); A.deepEqual(u.des, [0, 800]); A.equal(sup(u.v).toFixed(3), (12 + 2.5 + 1.7 * .1).toFixed(3));
  const [f] = casa({ huecos: [] }); pon(f, caja(4100, 1500, 5000, 2990), [[4000, 2000]]); A.deepEqual([f.recintos[0].lado, f.recintos[0].sep], [1, 0]); mide(f, { largo: 1200 }); A.deepEqual(contacto(f, f.recintos[0]), [1800, 3000]);
});
test('recinto: con forma de L y pegado al hueco de una habitación en L', () => {
  const [e] = casa({ huecos: [] }), r = pon(e, [[4100, 0], [6500, 0], [6500, 1200], [5200, 1200], [5200, 3000], [4100, 3000]], [[4000, 1500]]); A.equal(r.forma, 'D'); preguntasR(e, r).filter((q) => /^l/.test(q.clave)).forEach((q) => A.equal(q.leer(r) > 0 && q.seg.length === 2, true)); A.equal(ampliada(e).v.length, 6);
  const [l] = casa({ huecos: [] }); cambiarForma(l, 'D', [[0, 0], [2500, 0], [2500, 1000], [4000, 1000], [4000, 3000], [0, 3000]]); l.aprox = {}; const s = pon(l, caja(2550, -100, 4000, 950), [[3200, 1000]]); A.ok(s.sep >= 0); A.equal(problemaR(l, s), ''); A.ok(ampliada(l));
});
test('recinto: lo que no se entiende se dice y no se guarda nada', () => {
  const [e] = casa(); A.match(recintoDe(e, caja(500, 500, 2000, 2000)), /fuera/); A.match(recintoDe(e, caja(-900, -900, 5000, 4000)), /rodear/); A.match(recintoDe(e, caja(5000, 4000, 6500, 5500)), /pegado/);
  const r = pon(e, caja(4100, 0, 5500, 3000)); A.equal(ponTira(e, r, [[500, 500], [900, 500]]), false); A.equal(ampliada(e), null); A.equal(faltanR(e), 1);
});
test('recinto: una puerta en la pared que se tira se va entera, y las de otras paredes se quedan en su sitio', () => {
  const [e, p] = casa({ huecos: [{ id: 'q', tipo: 'puerta', pared: 1, ancho: 800, alto: 2000, dist: 1000 }, { id: 'v', tipo: 'ventana', pared: 0, ancho: 1200, alto: 1200, antepecho: 1000, dist: 1400 }] });
  const r = pon(e, caja(4100, 0, 5500, 3000), [[4000, 700], [4000, 1500]]); A.deepEqual(r.tira, { a: 700, w: 1100 }); mide(e, { largo: 3000, ancho: 1500, grosor: 100, ta: 700, tw: 1100, alto: 2500 });
  e.muebles = [{ id: 'm', tipo: 'armario', nombre: 'Armario', w: 1000, d: 600, x: 500, y: 2700, rot: 180, nuevo: false }]; e.obra = [{ ...nuevaObra('enchufe'), id: 'en', nuevo: false, pared: 3, dist: 300 }, { ...nuevaObra('enchufe'), id: 'e1', nuevo: false, pared: 1, dist: 900 }];
  prepara(p, e); const f = p.estancias[1]; A.equal(destinoH(e, e.huecos[0]), 'quita'); A.equal(destinoL(e, e.obra[1]), 'quita'); A.deepEqual(f.huecos.map((h) => [h.id, h.pared, h.dist]), [['v', 0, 1400]]); A.deepEqual([f.muebles[0].x, f.muebles[0].y], [500, 2700]); A.deepEqual(f.obra.map((o) => o.id), ['en']);
  A.deepEqual(f.aprox, {}); A.equal(partidas(e).find((x) => /^Tirar parte/.test(x.n)).c, 2.75 - 1.6); const s = JSON.stringify(p); cuadra(p); cuadra(p); A.equal(JSON.stringify(p), s);
});
test('recinto: el plano final sigue los cambios sin perder lo que se ha puesto en él', () => {
  const [e, p] = casa({ huecos: [] }); e.obra = [{ ...nuevaObra('foco'), id: 'f', nuevo: false, x: 1000, y: 1000 }]; prepara(p, e); A.equal(p.estancias[1].igual, true); const id = p.estancias[1].id;
  p.estancias[1].obra.push({ ...nuevaObra('foco'), id: 'n', x: 3000, y: 1000 }); pon(e, caja(-1500, 0, -100, 3000), [[0, 1500]]); mide(e, { largo: 3000, ancho: 1400, grosor: 100, alto: 2500 }); cuadra(p);
  const f = () => p.estancias[1], o = (i) => f().obra.find((x) => x.id === i); A.equal(f().id, id); A.equal(f().largo, 5500); A.deepEqual([o('f').x, o('f').nuevo, o('n').x, o('n').nuevo], [2500, false, 4500, true]);
  e.largo = 4500; e.obra[0].x = 1200; cuadra(p); A.equal(f().largo, 6000); A.equal(o('f').x, 2700); A.equal(o('n').x, 4500); o('f').x = 3300; cuadra(p); A.equal(destinoL(e, e.obra[0]), 'mueve');
  const c = T.limpiarProyecto(JSON.parse(JSON.stringify({ nombre: 'x', estancias: p.estancias }))); A.deepEqual(c.estancias[0].recintos, e.recintos); A.deepEqual(c.estancias[1].des, [1500, 0]); const s = JSON.stringify(c.estancias); cuadra(c); A.equal(JSON.stringify(c.estancias), s);
  delete e.recintos; cuadra(p); A.equal(f().igual, true); A.equal(f().largo, 4500); A.equal(o('n').x, 3000);
});
test('recinto: dos a la vez, y una copia dañada no estropea nada', () => {
  const [e] = casa({ huecos: [] }); pon(e, caja(4100, 0, 5500, 3000), [[4000, 1500]]); mide(e, { ancho: 1000, grosor: 100 }); pon(e, caja(0, 3100, 4000, 4500), [[2000, 3000]]); mide(e, { ancho: 1000, grosor: 100 }); A.equal(sup(ampliada(e).v).toFixed(2), (12 + 3.3 + 4.4).toFixed(2)); A.match(typeof recintoDe(e, caja(4100, 100, 5000, 2000)) === 'string' ? recintoDe(e, caja(4100, 100, 5000, 2000)) : '', /./);
  [null, 7, [null], [{}], [{ pared: 99 }], [{ ...e.recintos[0], lados: [1], forma: 'D' }], [{ ...e.recintos[0], largo: 'x' }]].forEach((l) => A.doesNotThrow(() => T.limpiarProyecto({ estancias: [{ ...e, recintos: l }] })));
});
test('recinto: la toma de un aparato que se queda pasa a otra pared', () => {
  const [e, p] = casa({ huecos: [] }); e.muebles = [{ id: 'd', tipo: 'ducha', nombre: 'Ducha', w: 1200, d: 800, x: 3600, y: 600, rot: 90, nuevo: false }]; ponTomas(e); const g = e.obra.find((o) => o.tipo === 'agua'); A.equal(g.pared, 1);
  pon(e, caja(4100, 0, 5500, 3000), [[4000, 1500]]); mide(e, { largo: 3000, ancho: 1500, grosor: 100, alto: 2500 }); prepara(p, e); const f = p.estancias[1], n = f.obra.find((o) => o.id === g.id); A.equal(destinoL(e, g), 'mueve'); A.ok(n && n.nuevo); A.ok(n.dist <= paredes(f)[n.pared].largo);
  const s = JSON.stringify(p); p.estancias.forEach(ponTomas); cuadra(p); A.equal(JSON.stringify(p), s);
});
