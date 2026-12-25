const test = require('node:test'), A = require('node:assert/strict'), { base } = require('./cargar.js');
const p = { reforma: {}, estancias: [] }, con = (reforma, c) => base({ tipo: 'bano', nombre: 'Baño', reforma, ...c }), de = (e, n) => { const x = partidas(e).find((q) => q.n.startsWith(n)); return x && +x.c.toFixed(2); };
const pared = (w, h, fuera = []) => ({ poli: [[0, 0], [0, h], [w, h], [w, 0]], fuera });
const ducha = { id: 'd', tipo: 'ducha', nombre: 'Plato de ducha', w: 1200, d: 800, x: 600, y: 400, rot: 0, nuevo: true };
test('demolición: metros iguales a las mediciones y escombro', () => {
  const e = con({ techoHay: 'si', techoQ: 'si', alicHay: 'techo', alicQ: 'quitar', sueloQ: 'quitar', morteroQ: 'si' });
  A.equal(de(e, 'Quitar falso'), 12); A.equal(de(e, 'Picar azulejo'), 31.88); A.equal(de(e, 'Quitar suelo'), 12);
  const s = escombro(partidas(e)); A.ok(Math.abs(s.sitio - (12 * .02 + 31.88 * .03 + 12 * .08)) < 1e-6); A.ok(s.suelto > s.sitio);
  A.equal(de(con({ alicHay: 'altura', alicHayH: 1000, alicQ: 'quitar' }), 'Picar'), 13.2); // 14 m de pared menos el hueco de la puerta; la ventana empieza a 1,00
  A.equal(de(con({ alicHay: 'techo', alicHayP: [1], alicQ: 'quitar' }), 'Picar'), 7.5); A.equal(de(con({ alicHay: 'techo', alicQ: 'encima' }), 'Picar'), undefined);
  A.equal(de(con({ alicHay: 'franja', alicHayP: [1], alicQ: 'quitar' }), 'Picar'), 1.8);
});
test('una pared que se tira no se pica ni se alicata', () => {
  const e = con({ tirar: [1], alicHay: 'techo', alicQ: 'quitar', alic: 'techo' }); A.equal(de(e, 'Tirar'), 7.5); A.equal(de(e, 'Picar'), 24.38); A.equal(de(e, 'Alicatar'), 24.38); A.match(avisosReforma(p, e).join(), /de carga/);
});
test('el techo nuevo cambia la altura del azulejo y avisa si queda bajo', () => {
  A.equal(de(con({ techoN: 'pladur', techoB: 200, alic: 'techo', alicP: [1] }), 'Alicatar'), 6.9); A.equal(de(con({ techoHay: 'si', techoQ: 'si', techoCam: 300, techoN: 'pladur', techoB: 100, alic: 'techo', alicP: [1] }), 'Alicatar'), 8.1);
  A.match(avisosReforma(p, con({ techoN: 'pladur', techoB: 400 })).join(), /2,10 m/); A.doesNotMatch(avisosReforma(p, con({ techoN: 'pladur', techoB: 200 })).join(), /comunidad/);
});
test('ducha: rebaje, impermeabilización y suelo', () => {
  const r = { ducha: 'ras', duchaF: 120, imper: 'ducha', sueloQ: 'quitar', sueloN: 'baldosa', sueloF: '600x600' }, e = con(r, { muebles: [ducha] });
  A.equal(de(e, 'Rebajar'), .96); A.equal(de(e, 'Impermeabilizar las paredes'), 4); A.equal(de(e, 'Impermeabilizar el suelo'), .96); A.equal(de(e, 'Poner baldosa'), 11.04); A.equal(de(con({ ...r, ducha: 'obra' }, { muebles: [ducha] }), 'Poner baldosa'), 12);
  A.match(avisosReforma(p, con(r)).join(), /no está en el plano/);
});
test('sanitarios y huecos: lo que se quita, se mueve y se tapa', () => {
  const wc = (nuevo) => ({ id: 'w', tipo: 'inodoro', nombre: 'Inodoro', w: 360, d: 650, x: 2000, y: 2600, rot: 180, nuevo }), e = con({ cosas: { w: 'mueve' }, wcM: 1800, huecosQ: { p: 'cambia', v: 'quita' }, alic: 'techo', pintar: 'no' }, { muebles: [wc(false)] }), t = partidas(e).map((x) => x.n).join('|');
  A.match(t, /guardar: inodoro/); A.match(t, /Montar: inodoro/); A.match(t, /Quitar ventana/); A.match(t, /Tapar hueco de ventana/); A.match(t, /Colocar puerta nueva/); A.match(avisosReforma(p, e).join(), /1,80 m de la bajante/);
  A.equal(de(e, 'Alicatar'), 33.32); // 35 menos la puerta: la ventana se tapa
  A.equal(destino(con({}, { muebles: [wc(true)] }), wc(true)), 'nuevo'); A.doesNotMatch(partidas(con({}, { muebles: [wc(true)] })).map((x) => x.n).join(), /Desmontar/);
});
test('azulejos: piezas contadas a mano', () => {
  const n = (s, w, h) => despiece([s], w, h).piezas;
  A.equal(n(pared(3008, 2406), 600, 600), 20); // 5 × 4 con sus juntas, justas
  A.equal(n(pared(1000, 600), 600, 600), 2); A.equal(n(pared(902, 602), 600, 600), 2); // 0,60 + 0,30: media pieza
  A.equal(n(pared(890, 1204), 600, 600), 3); // las dos medias salen de una sola
  const v = despiece([pared(3008, 2406, [[602, 602, 1804, 1806]])], 600, 600); A.equal(v.piezas, 16); A.ok(v.merma < .03 && v.merma >= 0);
  A.ok(despiece([pared(2300, 2450)], 600, 600).tira < 600); A.equal(despiece([], 300, 300).piezas, 0);
});
test('azulejos: nunca faltan metros y se ordenan por desperdicio', () => {
  const e = con({ alic: 'techo' }), l = compara(alicatadoNuevo(e), 't'); A.equal(l.length, FORMATOS.length * 2 - FORMATOS.filter((f) => f[0] === f[1]).length);
  l.forEach((x, i) => { A.ok(x.piezas * x.w * x.h >= x.neta * x.w * x.h / ((x.w + 2) * (x.h + 2)) * .985, x.f); A.ok(x.pedir >= x.piezas); if (i) A.ok(x.merma >= l[i - 1].merma); });
  A.deepEqual(mejores(l).map((x) => tipoFormato([x.w, x.h])), ['c', 'v', 'h']); A.ok(compara(alicatadoNuevo(e), 'g').every((x) => Math.max(x.w, x.h) >= 600));
  A.equal(nombreFormato('300x600'), '30 × 60 cm en vertical'); A.equal(nombreFormato('600x300'), '30 × 60 cm en horizontal'); A.equal(nombreFormato('__x'), 'Por decidir');
});
test('azulejo con techo inclinado y suelo en L', () => {
  const e = con({ alic: 'techo' }, { techo: { aguas: 1, eje: 0, a: 0, b: 4000 }, bajo: 1500, huecos: [] }), m = mediciones(e); A.ok(Math.abs(alicatadoNuevo(e).reduce((s, x) => s + netaDe(x), 0) - m.brutas) < 1);
  const d = con({ sueloQ: 'quitar', sueloN: 'baldosa' }, { forma: 'D', lados: [2000, 1000, 1000, 1000, -3000, -2000], huecos: [] }); if (vertices(d)) { A.equal(de(d, 'Quitar suelo'), +(mediciones(d).suelo / 1e6).toFixed(2)); A.ok(compara([sueloDe(d, true)], '', true)[0].merma < .5); }
});
test('preguntas: solo las que tocan, y todas acaban contestadas', () => {
  for (const tipo of ['bano', 'cocina', 'dormitorio']) for (let n = 0; n < 6; n++) {
    const q = { reforma: {}, estancias: [] }, e = con({}, { tipo, muebles: [ducha].slice(tipo === 'dormitorio' ? 1 : 0) }); let i = 0;
    for (let s; (s = sinContestar(q, e)[0]) && i < 80; i++) (R_CASA.includes(s.clave) ? q : e).reforma[s.clave] = s.t === 'op' ? s.ops[(n + i) % s.ops.length][0] : ['num', 'cta'].includes(s.t) ? 10 : s.t === 'fin' ? 'nose' : s.t === 'par' ? [0] : s.t === 'des' ? {} : '300x600';
    A.ok(i > 10 && i < 45, String(i)); A.equal(porDecidir(q, e).filter((x) => x.t !== 'fin').length, 0); preguntasObra(q, e).forEach((s) => A.ok(textoRespuesta(q, e, s).length)); partidas(e).forEach((x) => A.ok(isFinite(x.c) && x.c > 0 && x.fase < FASES.length, x.n)); avisosReforma(q, e); A.ok(ordenObra({ estancias: [{ ...e, nombre: 'x' }] }).length > 1);
  }
  const claves = (t, r) => preguntasObra(p, con(r, { tipo: t })).map((x) => x.clave); A.ok(!claves('dormitorio', {}).includes('ducha')); A.ok(claves('cocina', {}).includes('gas')); A.ok(claves('bano', { techoHay: 'si', techoQ: 'si' }).includes('techoCam')); A.ok(!claves('bano', { techoHay: 'no', techoQ: 'si' }).includes('techoCam'));
  A.match(porDecidir(p, con({ luz: 'nose' })).map((x) => x.clave).join(), /luz/);
});
test('copias: guarda las respuestas y descarta lo que no vale', () => {
  const e = con({ tirar: [1, 1, 99], techoB: 100, luz: 'nueva', formato: '300x600', cosas: { d: 'mueve', zz: 'quita' }, mala: 1, sueloQ: '<b>', alicH: -4 }, { id: 'e1', fotos: [], muebles: [ducha] });
  const c = T.limpiarProyecto({ nombre: 'x', reforma: { anio: 'si', otra: 'x' }, estancias: [e] }), r = c.estancias[0].reforma; A.deepEqual(r, { luz: 'nueva', formato: '300x600', techoB: 100, cosas: { d: 'mueve' } }); A.deepEqual(c.reforma, { anio: 'si' });
  A.equal('reforma' in T.limpiarProyecto({ estancias: [base()] }).estancias[0], false); const k = clonarEstancia(c.estancias[0], new Map()); A.deepEqual(k.reforma.cosas, { [k.muebles[0].id]: 'mueve' });
  const f = con({ alicP: [0], tirar: [1], luz: 'no' }); cambiarForma(f, 'I'); A.deepEqual(f.reforma, { luz: 'no' }); A.deepEqual(partidas(base()), []);
});
const reforma2 = (c) => { const e = con({ tirar: [1], ...c }, { id: 'a', tipo: 'cocina', nombre: 'Cocina', fotos: [], obra: [] }); return [e, { reforma: {}, estancias: [e] }]; }, L = [[0, 0], [200, 0], [200, 200], [100, 200], [100, 100], [0, 100]];
test('plano final: la de ahora solo quita y la final solo pone', () => {
  const [e, q] = reforma2({ alic: 'techo', sueloQ: 'quitar', sueloN: 'tarima', techoN: 'pladur', pintar: 'pintar' }), o = { ...base(), id: 'b', nombre: 'Salón', fotos: [], reforma: undefined }; q.estancias.push(o);
  const f = crearFinal([e, o], 'Abierta', L); q.estancias.push(f); A.ok(vertices(f)); A.deepEqual(f.de, ['a', 'b']); A.equal(o.reforma.distri, 'nueva'); A.ok(pendientes(f).length >= 4); A.equal(finalesDe(q, o)[0], f);
  const t = partidas(e); A.ok(t.length && t.every((x) => x.quita), t.map((x) => x.n).join()); f.reforma = { nuevas: [0], tabN: 'pladur', sueloN: 'tarima', techoN: 'pladur', pintar: 'pintar' }; const u = partidas(f); A.ok(u.every((x) => !x.quita)); A.ok(u.some((x) => x.n === 'Paredes nuevas de pladur')); A.ok(u.some((x) => x.n === 'Poner tarima o laminado'));
  const k = (x) => preguntasObra(q, x).map((y) => y.clave); A.ok(!k(e).includes('techoN') && k(e).includes('nLuz') && k(e).includes('final')); A.ok(k(f).includes('nuevas') && k(f).includes('techoN') && !k(f).includes('techoQ') && !k(f).includes('distri')); A.equal(respuesta(q, e, 'final'), 'si');
  f.reforma.sueloN = 'igual'; A.ok(!partidas(f).some((x) => x.fase === 7));
});
test('plano final desde la forma de ahora: sin lo que se quita y con el techo real', () => {
  const [e, q] = reforma2({ huecosQ: { v: 'quita', p: 'cambia' }, techoHay: 'si', techoQ: 'si', techoCam: 200 }); e.muebles = [ducha, { ...ducha, id: 'x', nuevo: false }]; e.reforma.cosas = { x: 'quita', d: 'mueve' };
  e.obra = [{ id: 'l1', tipo: 'foco', nombre: 'Foco', nuevo: false, w: 0, x: 100, y: 100, d: 0, rot: 0 }, { id: 'l2', tipo: 'enchufe', nombre: 'Enchufe', nuevo: false, w: 0, pared: 0, dist: 100, alto: 300 }];
  const f = crearFinal([e], 'F'); A.equal(f.huecos.length, 1); A.equal(destinoH(f, f.huecos[0]), 'nuevo'); A.equal(f.muebles.length, 1); A.equal(destino(f, f.muebles[0]), 'mueve'); A.deepEqual(f.obra.map((o) => o.tipo), ['enchufe', 'agua', 'sumidero']); A.equal(f.alto, 2700); A.notEqual(f.id, 'a'); A.equal(e.muebles[1].nuevo, false);
  q.estancias.push(f); const c = T.limpiarProyecto(JSON.parse(JSON.stringify({ nombre: 'x', estancias: q.estancias }))); A.deepEqual(c.estancias[1].de, ['a']); const n = clonarEstancias(c.estancias, new Map()); A.deepEqual(n[1].de, [n[0].id]); A.notEqual(n[0].id, 'a');
  A.deepEqual(Object.values(n[0].reforma.cosas), ['quita', 'mueve']);
});
test('cables: metros contados a mano y electricidad vieja', () => {
  const punto = (tipo, c) => ({ id: tipo, tipo, nombre: tipo, nuevo: true, w: 0, ...c }), e = con({}, { huecos: [], obra: [punto('registro', { pared: 0, dist: 0, alto: 2500 }), punto('foco', { x: 1000, y: 1000, d: 0, rot: 0 }), punto('foco', { x: 2000, y: 1000, d: 0, rot: 0 }), punto('enchufe', { pared: 0, dist: 1000, alto: 500 })] });
  const c = cables(e, e.obra); A.deepEqual(c.l.map((x) => [x.s, x.n, x.tubo]), [['1,5', 2, 4], ['2,5', 1, 4]]); // (2 + 1) m y (1 + 2) m, con un 10 %
  A.equal(c.rozas, 2); A.equal(de(e, 'Cable de 1,5'), 12); A.equal(de(e, 'Tubo corrugado'), 8); e.reforma = { luz: 'nueva', cuadroM: 10000 }; A.equal(cables(e, e.obra).l[0].tubo, 15);
  const v = con({ techoHay: 'si', techoQ: 'si' }, { obra: e.obra.map((o) => ({ ...o, nuevo: false })) }); A.equal(de(v, 'Quitar foco'), 2); A.equal(de(v, 'Quitar enchufe'), undefined); A.ok(de(v, 'Quitar cables') > 0); A.match(avisosReforma(p, v).join(), /luces y cables/);
  A.equal(de(con({ techoHay: 'si', techoQ: 'si', nLuz: 3 }, { obra: [] }), 'Quitar luces'), 3); A.equal(cables(con({}, { obra: [] }), []).l.length, 0);
});
const aseo = () => con({}, { id: 'a', fotos: [], obra: [], huecos: [], muebles: [{ id: 'l', tipo: 'lavabo', nombre: 'Lavabo', w: 800, d: 460, x: 230, y: 1500, rot: 270, nuevo: false }, { id: 'i', tipo: 'inodoro', nombre: 'Inodoro', w: 360, d: 650, x: 1000, y: 325, rot: 0, nuevo: false }, { ...ducha, x: 3400, y: 400, nuevo: false }] });
const tomas = (e, i) => obraDe(e).filter((o) => o.mueble === i);
test('tomas: salen con cada sanitario, lo siguen y se van con él', () => {
  const e = ponTomas(aseo()); A.deepEqual(tomas(e, 'l').map((o) => [o.tipo, o.pared, o.dist, o.nuevo]), [['agua', 3, 1500, false], ['desague', 3, 1500, false]]); A.deepEqual(tomas(e, 'i').map((o) => [o.pared, o.dist]), [[0, 1000], [0, 1000]]);
  const s = tomas(e, 'd').find((o) => o.tipo === 'sumidero'); A.deepEqual([s.x, s.y], [3400, 400]); const n = e.obra.length; ponTomas(e); A.equal(e.obra.length, n);
  e.muebles[1].x = 1600; ponTomas(e); A.equal(tomas(e, 'i')[0].dist, 1600); s.x = 3300; ponTomas(e); A.equal(s.x, 3300); // movido a mano, se respeta
  e.obra = e.obra.filter((o) => o !== s); ponTomas(e); A.equal(tomas(e, 'd').length, 1); e.muebles = e.muebles.filter((m) => m.id !== 'l'); ponTomas(e); A.equal(tomas(e, 'l').length, 0);
  for (const [rot, x, y, w] of [[0, 2000, 230, 0], [90, 3770, 1500, 1], [180, 2000, 2770, 2], [270, 230, 1500, 3]]) { const q = aseo(); Object.assign(q.muebles[0], { rot, x, y }); A.equal(tomas(ponTomas(q), 'l')[0].pared, w); }
});
test('tomas: no se repiten las que ya estaban puestas y sobreviven a una copia', () => {
  const e = aseo(); e.obra = [{ ...nuevaObra('desague'), nuevo: false, pared: 3, dist: 1450 }]; ponTomas(e); A.deepEqual(tomas(e, 'l').map((o) => o.tipo), ['agua']);
  const c = T.limpiarProyecto(JSON.parse(JSON.stringify({ nombre: 'x', estancias: [e] }))).estancias[0]; A.deepEqual(c.obra, e.obra); A.equal(c.muebles[0].tomas, 1); const k = clonarEstancia(c, new Map()); ponTomas(k); A.equal(k.obra.length, e.obra.length); A.equal(tomas(k, k.muebles[0].id).length, 1);
});
test('tomas en el plano final: las de antes siguen; lo que cambia de sitio lleva tomas nuevas', () => {
  const e = ponTomas(aseo()); e.reforma = { cosas: { i: 'mueve', d: 'cambia' }, distri: 'nueva' }; const f = crearFinal([e], 'F'), nv = (t) => obraDe(f).filter((o) => o.mueble === f.muebles.find((m) => m.tipo === t).id).map((o) => o.nuevo);
  A.deepEqual(nv('lavabo'), [false, false]); A.deepEqual(nv('ducha'), [false, false]); A.deepEqual(nv('inodoro'), [true, true]);
  f.muebles.find((m) => m.tipo === 'lavabo').y += 600; ponTomas(f); A.deepEqual(nv('lavabo'), [true, true]); A.equal(de(e, 'Anular toma de agua'), 1); A.equal(de(e, 'Anular desagüe'), 1);
  const g = crearFinal([e], 'G', L); A.equal(g.muebles.length, 3); A.ok(obraDe(g).length === 6); g.muebles.forEach((m) => A.ok(dentro(g, [m.x, m.y]), m.tipo)); A.equal(crearFinal([e, { ...aseo(), id: 'b' }], 'H', L).muebles.length, 6);
});
