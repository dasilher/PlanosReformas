const test = require('node:test'), A = require('node:assert');
const { base } = require('./cargar.js');
// Baño de 4 × 3 × 2,50 con su plano final. mu: pilares y vigas que ya hay
const casa = (mu = [], lim = {}, mas = {}) => { const e = { id: 'a', tipo: 'bano', nombre: 'Baño', fotos: [], nota: '', obra: [], ...base({ muebles: mu, lim, ...mas }) }, p = { id: 'p', nombre: 'x', reforma: {}, estancias: [e] }; prepara(p, e); return [e, p, p.estancias[1]]; };
const pilar = (x, y, w = 300, d = 300) => ({ id: 'pl', tipo: 'pilar', nombre: 'Pilar', w, d, x, y, rot: 0, nuevo: false }), viga = (y) => ({ id: 'vg', tipo: 'viga', nombre: 'Viga', w: 4000, d: 300, x: 2000, y, rot: 0, nuevo: false, baja: 250 });
const area = (f) => alicatadoNuevo(f).reduce((s, x) => s + netaDe(x), 0) / 1e6, cerca = (a, b) => A.ok(Math.abs(a - b) < .005, `${a} y no ${b}`), alic = (f, c) => Object.assign(f.reforma, { alic: 'techo', techoN: 'igual' }, c);
test('pilar en la pared: se alicatan sus tres caras y se descuenta lo que tapa', () => {
  const [, , f0] = casa(), [, , f] = casa([pilar(1500, 150)]); alic(f0); alic(f); cerca(area(f) - area(f0), 2 * .3 * 2.5); const c = alicatadoNuevo(f).filter((x) => x.cosa); A.equal(c.length, 3); A.equal(c[0].cod, 'P1'); A.deepEqual(esquinasF(c), [2500, 2500]);
  A.ok(partidas(f).find((x) => x.fase === 6).mat.some((x) => /Cantonera/.test(x[0]) && x[1] === 2)); A.ok(porPieza(alicatadoNuevo(f)).some((x) => x[0] === 'del pilar P1')); f.reforma.alicC = 'no'; cerca(area(f) - area(f0), -.3 * 2.5);
});
test('pilar en la esquina: dos caras y un canto', () => { const [, , f] = casa([pilar(150, 150)]); alic(f); const c = alicatadoNuevo(f).filter((x) => x.cosa); A.equal(c.length, 2); A.equal(esquinasF(c).length, 1); f.reforma.alicP = [2]; A.ok(!alicatadoNuevo(f).some((x) => x.cosa)); });
test('viga: se alicata lo que se ve por debajo del techo', () => {
  const [, , f] = casa([viga(1500)]); alic(f); let c = alicatadoNuevo(f).filter((x) => x.cosa); A.equal(c.length, 3); cerca(c.reduce((s, x) => s + netaDe(x), 0) / 1e6, 4 * (.25 * 2 + .3)); A.deepEqual(esquinasF(c), [4000, 4000]);
  Object.assign(f.reforma, { techoN: 'pladur', techoB: 100 }); c = alicatadoNuevo(f).filter((x) => x.cosa); cerca(c.reduce((s, x) => s + netaDe(x), 0) / 1e6, 4 * (.15 * 2 + .3)); f.reforma.techoB = 300; A.ok(!alicatadoNuevo(f).some((x) => x.cosa));
});
test('oscuro solo en una pared, con su moldura y su perfil', () => {
  const [, p, f] = casa(); Object.assign(f.reforma, { techoN: 'pladur', techoB: 150, oscuro: 'pared', oscuroP: [0] }); A.equal(metrosOscuro(f), 4000); const x = partidas(f).find((q) => /^Oscuro/.test(q.n)); A.equal(x.n, 'Oscuro en la pared A'); const de = (r) => x.mat.find((q) => r.test(q[0]))[1];
  A.equal(de(/Moldura/), 4); A.equal(de(/T-47/), 2); A.equal(de(/^Varillas roscadas/), 7); const c = T.limpiarProyecto(JSON.parse(JSON.stringify(p))).estancias[1]; A.deepEqual(c.reforma.oscuroP, [0]); A.equal(metrosOscuro(c), 4000); f.reforma.oscuro = 'borde'; A.equal(metrosOscuro(f), 14000);
  f.reforma.oscuro = 'no'; f.fosos = [{ x: 500, y: 500, w: 3000, d: 2000, sube: 150 }]; const m = partidas(f).find((q) => q.n === 'Cantos de los fosos'); A.equal(m.c, 10); A.deepEqual(m.mat.slice(0, 4).map((q) => +q[1].toFixed(2)), [7, 2, 1.65, 9]); f.reforma.fosoM = 'no'; A.ok(matFosos(f).some((q) => /Guardavivos/.test(q[0])));
});
test('puerta que se cambia: premarco con la albañilería y puerta al final', () => {
  const [e, p, f] = casa([], {}, { huecos: [{ id: 'h', tipo: 'puerta', pared: 0, dist: 500, ancho: 780, alto: 2100, abre: 'izquierda' }] }); A.ok(!partidas(f).some((x) => /premarco/.test(x.n))); ponDestino(p, e, 'huecos', e.huecos[0], 'cambia');
  const l = partidas(f), a = l.find((x) => /premarco/.test(x.n)), b = l.find((x) => /Colocar puerta nueva/.test(x.n)); A.equal(a.fase, 2); A.equal(b.fase, 9); A.match(a.mat[0][0], /72,5 cm/); A.ok(b.mat.some((x) => x[0] === 'Tapajuntas') && b.mat.some((x) => /condena/.test(x[0]))); f.huecos[0].ancho = 1400; A.match(matPuerta(f, f.huecos[0]).pre[0][0], /a medida/);
});
test('cuadro, llave de paso y termo fuera: de ahí salen los metros', () => {
  const o = (tipo, c) => ({ id: tipo, tipo, nombre: tipo, nuevo: true, w: 0, ...c }), [e, p, f] = casa([], { cuadro: [{ x: -9000, y: 0, ax: 1, ay: 1 }, { x: 6000, y: 0, ax: 0, ay: 0, h: 1500 }], fria: { x: 7000, y: 0, ax: 0, ay: 0 }, termo: { x: 0, y: 9000, ax: 0, ay: 0 } });
  A.deepEqual(f.llega.cuadro.length, 2); const c = deFuera(f, 'cuadro'); A.deepEqual(c.pt, [4000, 0]); A.equal(c.m, 3000); f.reforma.luz = 'nueva'; f.obra.push(o('punto', { x: 2000, y: 1500 }), o('agua', { pared: 0, dist: 2000, alto: 500 })); A.ok(!preguntasTodas(p, e).some((q) => q.clave === 'cuadroM')); A.ok(!avisosReforma(p, f).some((x) => /distancia al cuadro/.test(x)));
  const lejos = luzDe(f).cab.l[0].tubo; e.lim.cuadro = [{ x: 4000, y: 0, ax: 0, ay: 0, h: 1500 }]; cuadra(p); A.ok(lejos > luzDe(f).cab.l[0].tubo); A.ok(!olvidos(p, f).some((x) => /cuadro/.test(x))); const g = aguaDe(p, f); A.ok(g.fria.b && g.mF >= 6); e.lim = {}; cuadra(p); A.equal(f.llega, undefined);
  e.lim = { cuadro: [{ x: 2000, y: 1500 }], aire: { x: 0, y: 0, q: 'fachada' } }; const t = claroL(e).map((x) => x[1]).join('|'); A.match(t, /dentro de un baño/); A.match(t, /ayuntamiento/);
});
test('varias bajantes: cada desagüe va a la más cercana', () => {
  const [, p, f] = casa([], { bajante: [{ x: 0, y: 0, ax: 0, ay: 0 }, { x: 4000, y: 3000, ax: 0, ay: 0 }], baja: 150 }), i = (x, y) => { const m = creaCosa(['m', 'inodoro', 'I']); f.muebles.push(m); situaCosa(f, 'm', m, [x, y]); return m; }, a = i(600, 100), b = i(3500, 2900);
  A.equal(desagueDe(p, f, a).b.k, 'BJ1'); A.equal(desagueDe(p, f, b).b.k, 'BJ2'); A.deepEqual(aguaDe(p, f).des.map((q) => q.bj.k).sort(), ['BJ1', 'BJ2']); const c = T.limpiarProyecto(JSON.parse(JSON.stringify(p))); A.equal(c.estancias[0].lim.bajante.length, 2);
});
