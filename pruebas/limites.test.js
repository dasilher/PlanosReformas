const test = require('node:test'), A = require('node:assert');
const { base } = require('./cargar.js');
const hab = (tipo, c) => ({ id: 'a', tipo, nombre: 'X', fotos: [], nota: '', obra: [], ...base(c) }), caja = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], claves = (e) => preguntasL(e).map((q) => q.clave);
test('límites: cada estancia pregunta lo suyo', () => {
  A.deepEqual(claves(hab('dormitorio')), ['carga', 'pilares', 'techo', 'clima']); A.deepEqual(claves(hab('salon', { lim: { clima: 'si' } })), ['carga', 'pilares', 'techo', 'clima', 'fuera']);
  A.deepEqual(claves(hab('bano')), ['carga', 'pilares', 'techo', 'bajante', 'baja']); A.deepEqual(claves(hab('bano', { huecos: [] })), ['carga', 'pilares', 'techo', 'bajante', 'baja', 'aire']);
  A.deepEqual(claves(hab('cocina')), ['carga', 'pilares', 'techo', 'bajante', 'baja', 'aire', 'gas', 'clima']); A.ok(claves(hab('dormitorio', { muebles: [{ id: 'i', tipo: 'inodoro', nombre: 'I', w: 400, d: 600, x: 500, y: 500, rot: 0 }] })).includes('bajante'));
});
test('emplazamiento: rodea la habitación y se pega a sus paredes', () => {
  const e = hab('bano'); A.deepEqual(exteriorDe(e, caja(-3020, -300, 8010, 7000)), caja(-3000, -100, 8000, 7000)); A.match(exteriorDe(e, caja(6000, 0, 9000, 3000)), /alrededor/);
  const r = exteriorDe(e, caja(500, 500, 9000, 9000)); A.ok(typeof r !== 'string' && vertices(e).every((p) => dentroDe(r, p[0] + (p[0] ? 50 : -50), p[1] + (p[1] ? 50 : -50)))); // si la corta, no se queda fuera
});
test('punto: se pega a esquina y pared, y se corrige con la medida', () => {
  const e = hab('bano'); A.deepEqual(pegaPunto(e, [4100, 120]), { x: 4000, y: 0, ax: 1, ay: 1 }); A.equal(pegaPunto(e, [4200, 1500]).x, 4000); const p = pegaPunto(e, [6000, 4000]); A.deepEqual([p.x, p.y], [6000, 4000]); A.equal(lejosDe(e, p), 3000); A.equal(lejosDe(e, { x: 2000, y: 1500 }), 0);
  const q = esquinaDe(e, p); A.deepEqual(q, [4000, 3000]); const m = midePunto(midePunto(p, q, 0, 2300), q, 1, 500); A.deepEqual(m, { x: 6300, y: 3500, ax: 0, ay: 0 }); A.equal(dudaP(p), '≈ '); A.equal(dudaP(m), ''); A.equal(midePunto({ x: -900, y: 0 }, [0, 0], 0, 700).x, -700);
});
test('límites: inodoro según lo que baja el suelo, techo y paredes de carga', () => {
  A.equal(inodoroHasta(0), 1000); A.equal(inodoroHasta(130), 1000); A.equal(inodoroHasta(170), 3000);
  const e = hab('bano', { huecos: [], lim: { baja: 50, techo: 2600, carga: [1], bajante: { x: 6000, y: 3000, ax: 1, ay: 1 }, aire: 'no' } }), t = () => claroL(e).map((x) => x[1]).join('|'); A.match(t(), /hasta a 1,00 m/); A.match(t(), /≈ 2,00 m de la habitación/); A.match(t(), /0,40 m sin/); A.match(t(), /ni salida de aire/); A.doesNotMatch(t(), /de carga/);
  e.recintos = [recintoDe(e, caja(4100, 0, 5500, 3000))]; ponTira(e, e.recintos[0], [[4000, 1500]]); A.match(t(), /de carga/); A.ok(avisosReforma({ estancias: [e], reforma: {} }, e).some((x) => /de carga/.test(x)));
});
test('límites: una cocina no habla de inodoros', () => {
  const t = claroL(hab('cocina', { lim: { baja: 0, bajante: { x: 6000, y: 3000, ax: 1, ay: 1 } } })).map((x) => x[1]).join('|'); A.doesNotMatch(t, /inodoro/); A.match(t, /El fregadero/);
});
test('límites: se guardan en la copia, no pasan al plano final y lo dañado se descarta', () => {
  const e = hab('cocina', { empl: caja(-3000, -100, 8000, 7000), lim: { carga: [0, 2], pilares: [[100, 200]], techo: 2700, baja: 0, bajante: { x: 1, y: -2, ax: 1, ay: 0 }, gas: 'no', aire: 'nose', clima: 'si' } }), L = (o) => T.limpiarProyecto(JSON.parse(JSON.stringify({ nombre: 'x', estancias: [o] }))).estancias[0];
  const c = L(e); A.deepEqual(c.lim, e.lim); A.deepEqual(c.empl, e.empl); const p = { id: 'p', reforma: {}, estancias: [e] }; prepara(p, e); A.equal(p.estancias[1].lim, undefined); A.equal(p.estancias[1].empl, undefined);
  [7, [], { carga: 'x', pilares: [[1]], techo: -1, bajante: {}, clima: 'z' }].forEach((lim) => A.doesNotThrow(() => { const x = L({ ...e, lim, empl: [[0, 0]] }); A.equal(x.empl, undefined); A.ok(!x.lim?.techo && !x.lim?.bajante); }));
});
