const test = require('node:test'), A = require('node:assert');
const { base } = require('./cargar.js');
const casa = (r = {}, mas = {}, tipo = 'bano') => { const e = { id: 'a', tipo, nombre: 'Baño', fotos: [], nota: '', obra: [], ...base({ muebles: [], huecos: [], ...mas }) }, p = { id: 'p', nombre: 'x', reforma: {}, estancias: [e] }; prepara(p, e); const f = p.estancias[1]; Object.assign(f.reforma, r); f.obra ||= []; return [f, p, e]; };
const pone = (f, t, pt) => { const o = nuevaObra(t), m = situaAire(f, o, pt); if (m) return m; f.obra.push(o); return o; };
test('rejilla en pared: cumple sola el DB-HS 3', () => {
  const [f] = casa({ techoN: 'pladur', techoB: 200, vent: 'si' }); A.match(avisosAire(f).join(), /Falta la extracción/);
  const o = pone(f, 'rejaP', [5, 5]); A.equal(o.alto, 2300 - 150); A.ok(o.dist >= 100 && paredes(f)[o.pared].largo - o.dist - o.w >= 100); A.deepEqual(avisosAire(f), []);
  o.alto = 2000; A.match(avisosAire(f).join(), /20 cm del techo/); o.alto = 2150; o.dist = 20; A.match(avisosAire(f).join(), /10 cm del rincón/);
});
test('rejilla en techo: se aparta de los rincones, y no va en la viga, el canto del foso ni fuera', () => {
  const [f] = casa({ techoN: 'pladur', techoB: 300 }), o = pone(f, 'reja', [10, 10]); A.deepEqual([o.x, o.y], [200, 200]); A.match(pone(f, 'reja', [-500, 100]), /fuera/);
  f.muebles.push(vigaDe(f, [[2000, 30], [2010, 2950]])); A.match(pone(f, 'reja', [2000, 1000]), /viga/); f.fosos = [{ x: 2500, y: 1000, w: 1000, d: 1000, sube: 50 }]; A.match(pone(f, 'reja', [2500, 1500]), /canto/); A.equal(typeof pone(f, 'reja', [3000, 1500]), 'object');
  A.ok(partidas(f).some((x) => x.n === 'Tubo de aire para rejillas de extracción' && x.c === 2)); f.reforma.techoB = 150; A.match(avisosAire(f).join(), /no cabe un tubo/); f.reforma.techoN = 'igual'; A.match(avisosAire(f).join(), /no se ha elegido falso techo/);
});
test('rejilla en pared: no tapa una ventana ni una puerta alta', () => {
  const v = { id: 'v', tipo: 'ventana', pared: 0, dist: 1000, ancho: 1500, alto: 1500, antepecho: 900 }, [f] = casa({}, { huecos: [v] }); A.match(pone(f, 'rejaP', [1700, 20]), /ventana/); A.equal(typeof pone(f, 'rejaP', [3500, 20]), 'object');
});
test('DC-09: alto libre, y el 10 % que se puede bajar', () => {
  const [f] = casa({ techoN: 'pladur', techoB: 200 }, {}, 'salon'); A.match(techoDC(f), /DC-09 pide 2,50 m.*10 %/); f.fosos = [{ x: 0, y: 0, w: 4000, d: 2750, sube: 200 }]; A.equal(techoDC(f), ''); f.fosos[0].d = 2600; A.match(techoDC(f), /DC-09/);
  A.equal(techoDC(casa({ techoN: 'pladur', techoB: 300 })[0]), ''); A.match(techoDC(casa({ techoN: 'pladur', techoB: 400 })[0]), /2,20 m$/);
  f.reforma.vent = 'si'; A.match(avisosAire(f).join(), /artículos 12 y 13/); A.equal(pone(f, 'entrada', [2000, 10]).alto >= 1800, true);
});
test('clima: lo que falta, y se guarda en la copia', () => {
  const [f, p] = casa({ techoN: 'pladur', techoB: 200, climaN: 'conductos', vent: 'si' }, {}, 'dormitorio'); A.match(avisosAire(f).join('|'), /Falta marcar dónde va: rejilla por donde sale/); A.equal(typeof pone(f, 'imp', [2000, 1500]), 'object'); pone(f, 'maquina', [1000, 1000]); A.match(avisosAire(f).join('|'), /30 cm de bajada/); A.match(avisosAire(f).join('|'), /trampilla/);
  const c = T.limpiarProyecto(JSON.parse(JSON.stringify(p))).estancias[1]; A.equal(c.obra.length, 2); A.equal(c.reforma.climaN, 'conductos'); A.equal(c.reforma.vent, 'si'); A.ok(partidas(f).some((x) => /Toma para máquina de conductos/.test(x.n)));
});
