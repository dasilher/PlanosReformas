const test = require('node:test'), A = require('node:assert');
const { base } = require('./cargar.js');
const L = { forma: 'D', lados: [2500, 1000, 1500, 2000, -4000, -3000] };
const estancia = (c) => { const e = { id: 'e1', tipo: 'cocina', nombre: 'Cocina', obra: [], fotos: [], ...base(c) }; return e; };

test('rectangular: dos esquinas opuestas; en L se ven todas las paredes', () => {
  const p = puntosFoto(estancia()); A.deepEqual(p.map((q) => [q.letra, q.i]), [['A', 0], ['B', 2]]);
  const e = estancia(L); A.ok(vertices(e)); const q = puntosFoto(e); A.ok(q.length >= 2 && q.length <= 3, q.length);
  const vistas = new Set(q.flatMap((x) => [...x.ve].map((k) => Math.floor(k / 5)))); A.equal(vistas.size, 6);
  q.forEach((x) => A.ok(dentro(e, x.pt, 0)));
  A.deepEqual(miraFoto(estancia(), p[0]).map((x) => Math.round(x * 100)), [71, 71]);
});
test('las instrucciones sitúan paredes, huecos y fotos, y no son una respuesta', () => {
  const e = estancia(), t = instrucciones(e, puntosFoto(e));
  A.match(t, /Foto 1, desde la esquina A, entre la pared 4 y la pared 1\. De izquierda a derecha se tienen las paredes 1, 2, 3, 4/);
  A.match(t, /Pared 3: de \(400, 300\) a \(0, 300\), 400 de largo\. Puerta de 80, desde 20/); A.match(t, /"planos":"e1"/);
  A.throws(() => leerRespuesta(t), /lo que se manda/); ['', 'hola', '{', '{"a":1}', null].forEach((x) => A.throws(() => leerRespuesta(x), /ninguna respuesta/));
  A.equal(leerRespuesta('Aquí tienes:\n```json\n{“planos”:"e1","cosas":[{"que":"Foco"},7]}\n```\nListo').cosas.length, 1);
  A.deepEqual(leerRespuesta('{"planos":"e1","cosas":[{"que":"Placa","pared":"1","desde":"100,5"}]}').cosas, [{ que: 'Placa', pared: 1, desde: 100.5 }]);
});
test('cada cosa va a su pared, y la encimera deja sitio a los aparatos', () => {
  const e = estancia({ huecos: [] }), r = colocarFotos(e, [
    { que: 'Encimera', pared: 1, desde: 0, ancho: 400, fondo: 60 }, { que: 'encimera', pared: 2, desde: 0, ancho: 200, fondo: 60 },
    { que: 'Placa', pared: 1, desde: 100, ancho: 60, fondo: 60 }, { que: 'FREGADERO', pared: 2, desde: 100, ancho: 80, fondo: 60 }, { que: 'Frigorifico', pared: 4, desde: 0 },
    { que: 'Isla', x: 200, y: 180, ancho: 100, fondo: 60, mira: 'arriba' }, { que: 'Enchufe', pared: 3, desde: 30, alto: 110 }, { que: 'Tira LED', x: 100, y: 100, x2: 300, y2: 102 }, { que: 'Foco', x: 50, y: 50 }]);
  const m = (n) => r.muebles.filter((x) => x.nombre === n);
  A.deepEqual(m('Placa').map((x) => [x.x, x.y, x.rot]), [[1300, 300, 0]]); A.deepEqual(m('Fregadero').map((x) => [x.x, x.y, x.rot]), [[3700, 1400, 90]]);
  A.deepEqual(m('Frigorífico').map((x) => [x.x, x.y, x.rot]), [[325, 2700, 270]]); A.equal(m('Isla')[0].rot, 180);
  A.deepEqual(m('Encimera').map((x) => [x.w, x.rot]), [[1000, 0], [2400, 0], [400, 90], [200, 90]]);
  A.deepEqual(r.obra.map((o) => [o.tipo, o.w]), [['enchufe', 0], ['led', 2000], ['foco', 0]]); A.deepEqual([r.obra[0].pared, r.obra[0].dist, r.obra[0].alto], [2, 300, 1100]); A.ok(r.muebles.concat(r.obra).every((x) => !x.nuevo));
  A.deepEqual(problemas({ ...e, muebles: r.muebles }), []);
});
test('lo imposible no entra y nada queda fuera', () => {
  const e = estancia(), r = colocarFotos(e, [{ que: 'Viga', pared: 1 }, { que: 'Pilar', x: 10, y: 10 }, { que: 'Unicornio', pared: 1 }, { que: 'Foco', x: 900, y: 10 }, { que: 'Isla', x: 'a', y: 1 }, { que: 'Enchufe', pared: 9 }, {},
    { que: 'Encimera', pared: 1, desde: 900, ancho: 9999 }, { que: 'Inodoro', pared: 2, desde: -5, ancho: 1e9 }, { que: 'Placa', pared: 3, desde: 390 }, { que: 'Enchufe', pared: 1, desde: 999, alto: 999 }]);
  A.ok(r.muebles.length >= 2); r.muebles.forEach((m) => A.ok(esquinas(m).every((p) => dentro(e, p)), m.nombre)); A.deepEqual(r.obra.map((o) => [o.tipo, o.dist, o.alto]), [['enchufe', 4000, 2500]]);
});
test('dos cosas en el mismo sitio se separan, y no se pierde la esquina de cada foto', () => {
  const r = colocarFotos(estancia({ huecos: [] }), [{ que: 'Lavadora', pared: 1, desde: 100 }, { que: 'Lavavajillas', pared: 1, desde: 130 }]);
  A.ok(!sePisan(esquinas(r.muebles[0]), esquinas(r.muebles[1])));
  const p = T.limpiarProyecto({ estancias: [{ ...estancia(), fotos: [{ id: 'f', nota: '', esq: 'A' }, { id: 'g', nota: '', esq: '<b>' }] }] }); A.deepEqual(p.estancias[0].fotos, [{ id: 'f', nota: '', esq: 'A' }, { id: 'g', nota: '' }]);
});
