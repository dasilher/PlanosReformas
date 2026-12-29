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
  const f = crearFinal([e, o], 'Abierta', L); q.estancias.push(f); A.ok(vertices(f)); A.deepEqual(f.de, ['a', 'b']); A.equal(o.reforma.final, 'si'); A.ok(pendientes(f).length >= 4); A.equal(finalesDe(q, o)[0], f);
  const t = partidas(e); A.ok(t.length && t.every((x) => x.quita), t.map((x) => x.n).join()); f.reforma = { nuevas: [0], tabN: 'pladur', sueloN: 'tarima', techoN: 'pladur', pintar: 'pintar' }; const u = partidas(f); A.ok(u.every((x) => !x.quita)); A.ok(u.some((x) => x.n === 'Paredes nuevas de pladur')); A.ok(u.some((x) => x.n === 'Poner tarima o laminado'));
  const k = (x) => preguntasObra(q, x).map((y) => y.clave); A.ok(!k(e).includes('techoN') && k(e).includes('nLuz')); A.ok(k(f).includes('nuevas') && k(f).includes('techoN') && !k(f).includes('techoQ'));
  f.reforma.sueloN = 'igual'; A.ok(!partidas(f).some((x) => x.fase === 7));
});
test('plano final desde la forma de ahora: sin lo que se quita y con el techo real', () => {
  const [e, q] = reforma2({ huecosQ: { v: 'quita', p: 'cambia' }, techoHay: 'si', techoQ: 'si', techoCam: 200 }); e.muebles = [{ ...ducha, nuevo: false }, { ...ducha, id: 'x', nuevo: false }]; e.reforma.cosas = { x: 'quita', d: 'mueve' };
  e.obra = [{ id: 'l1', tipo: 'foco', nombre: 'Foco', nuevo: false, w: 0, x: 100, y: 100, d: 0, rot: 0 }, { id: 'l2', tipo: 'enchufe', nombre: 'Enchufe', nuevo: false, w: 0, pared: 0, dist: 100, alto: 300 }];
  const f = crearFinal([e], 'F'); A.equal(f.huecos.length, 1); A.equal(destinoH(f, f.huecos[0]), 'cambia'); A.equal(f.muebles.length, 1); A.equal(destino(f, f.muebles[0]), 'mueve'); A.deepEqual(f.obra.map((o) => o.tipo), ['foco', 'enchufe', 'agua', 'sumidero']); A.equal(f.obra[0].nuevo, true); A.equal(f.obra[1].nuevo, false); A.equal(f.alto, 2700); A.notEqual(f.id, 'a'); A.equal(e.muebles[1].nuevo, false);
  q.estancias.push(f); const c = T.limpiarProyecto(JSON.parse(JSON.stringify({ nombre: 'x', estancias: q.estancias }))); A.deepEqual(c.estancias[1].de, ['a']); const n = clonarEstancias(c.estancias, new Map()); A.deepEqual(n[1].de, [n[0].id]); A.notEqual(n[0].id, 'a');
  A.deepEqual(Object.values(n[0].reforma.cosas).sort(), ['mueve', 'quita']);
});
test('cables: metros contados a mano y electricidad vieja', () => {
  const punto = (tipo, c) => ({ id: tipo, tipo, nombre: tipo, nuevo: true, w: 0, ...c }), e = con({}, { huecos: [], obra: [punto('registro', { pared: 0, dist: 0, alto: 2500 }), punto('foco', { x: 1000, y: 1000, d: 0, rot: 0 }), punto('foco', { x: 2000, y: 1000, d: 0, rot: 0 }), punto('enchufe', { pared: 0, dist: 1000, alto: 500 })] });
  const c = cables(e, e.obra); A.deepEqual(c.l.map((x) => [x.s, x.n, x.tubo]), [['1,5', 2, 3], ['2,5', 1, 4]]); // (√2 + 1) m por el techo y (1 + 2) m, con un 10 %
  A.equal(c.rozas, 2); A.deepEqual(c.l[0].hilos, [['negro', 3], ['azul', 3], ['tierra', 3]]); A.equal(de(e, 'Cable negro de 1,5'), 3); A.equal(de(e, 'Cable verde y amarillo de 2,5'), 4); A.equal(de(e, 'Tubo corrugado'), 7); e.reforma = { luz: 'nueva', cuadroM: 10000 }; A.equal(cables(e, e.obra).l[0].tubo, 14);
  const v = con({ techoHay: 'si', techoQ: 'si' }, { obra: e.obra.map((o) => ({ ...o, nuevo: false })) }); A.equal(de(v, 'Quitar foco'), 2); A.equal(de(v, 'Quitar enchufe'), undefined); A.ok(de(v, 'Quitar cables') > 0); A.match(avisosReforma(p, v).join(), /luces y cables/);
  A.equal(de(con({ techoHay: 'si', techoQ: 'si', nLuz: 3 }, { obra: [] }), 'Quitar luces'), 3); A.equal(cables(con({}, { obra: [] }), []).l.length, 0);
});
test('cables: el color de cada hilo según lo que cuelga', () => {
  const o = (tipo, c) => ({ id: tipo, tipo, nombre: tipo, nuevo: true, w: 0, ...c }), caja = o('registro', { pared: 0, dist: 2000, alto: 2500 }), luz = o('foco', { x: 1000, y: 0, d: 0, rot: 0 }), int = o('interruptor', { pared: 0, dist: 3000, alto: 1500 });
  const h = (...l) => Object.fromEntries(cables(con({}, { huecos: [], obra: [caja, ...l] }), l).l[0].hilos);
  A.deepEqual(h(luz, int), { negro: 3, marron: 4, azul: 2, tierra: 2 }); // luz a 1 m por un lado e interruptor a 1 + 1 m por el otro
  A.deepEqual(h({ ...luz, x: 3000 }, int), { negro: 3, marron: 4, azul: 2, tierra: 2 }); // aunque la luz pille de paso, cada uno va directo a la caja
  A.deepEqual(h(int), { negro: 3, marron: 3 });
});
test('azulejo de medida propia: mismos cálculos, en los dos sentidos y sin repetirse', () => {
  const e = con({ alic: 'techo', alicP: [0], formatoM: '250x410' }), l = compara(alicatadoNuevo(e), 'p', false, propia(e)), m = l.filter((x) => x.mia); A.deepEqual(m.map((x) => x.f).sort(), ['250x410', '410x250']); A.deepEqual({ ...m[0], mia: 0 }, { ...despiece(alicatadoNuevo(e), m[0].w, m[0].h), mia: 0 });
  A.equal(compara(alicatadoNuevo(e), 't', false, [600, 300]).filter((x) => x.f === '300x600').length, 1); A.equal(compara(alicatadoNuevo(e), 'p', false, [200, 200]).filter((x) => x.f === '200x200').length, 1);
  e.reforma.formato = '410x250'; A.ok(de(e, 'Azulejos que hay que pedir') > 0); A.equal(T.limpiarProyecto({ estancias: [e] }).estancias[0].reforma.formatoM, '250x410');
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
const obra1 = (e) => { const p = { id: 'p', reforma: {}, estancias: [e] }; prepara(p, e); return [p, p.estancias[1]]; }, pareja = (f, i) => TODO.flatMap((k) => f[k]).find((x) => x.id === i);
const conLuz = () => { const e = aseo(); e.huecos = base().huecos; e.obra = [{ ...nuevaObra('foco'), id: 'f', nuevo: false, x: 2000, y: 1500 }, { ...nuevaObra('enchufe'), id: 'en', nuevo: false, pared: 0, dist: 3000 }]; return ponTomas(e); };
test('obra: cada cosa tiene su pareja y sin cambios no hay nada que hacer', () => {
  const e = conLuz(), [p, f] = obra1(e); A.equal(f.igual, true); TODO.forEach((k) => A.deepEqual(f[k].map((x) => x.id).sort(), e[k].map((x) => x.id).sort())); A.deepEqual(partidas(e), []); A.deepEqual(partidas(f), []); A.equal(conCambios(f), false); A.equal(visibles(p).length, 1); A.equal(prepara(p, e), false);
  const antes = JSON.stringify(p); cuadra(p); cuadra(p); A.equal(JSON.stringify(p), antes); // cuadrar otra vez no mueve nada
});
test('obra: al cambiar el plano de ahora, el final lo sigue', () => {
  const e = conLuz(), [p, f] = obra1(e); e.largo = 5000; e.muebles[0].y = 1700; e.obra[0].x = 2500; e.obra.push({ ...nuevaObra('enchufe'), id: 'e2', nuevo: false, pared: 1, dist: 500 }); p.estancias.forEach(ponTomas); cuadra(p);
  A.equal(f.largo, 5000); A.equal(pareja(f, 'l').y, 1700); A.equal(pareja(f, 'f').x, 2500); A.ok(pareja(f, 'e2')); A.equal(pareja(f, 'l-agua').dist, 1300); A.deepEqual(partidas(f), []);
  e.obra = e.obra.filter((o) => o.id !== 'en'); cuadra(p); A.equal(pareja(f, 'en'), undefined);
});
test('obra: mover en el plano final es lo mismo que contestar que se mueve', () => {
  const e = conLuz(), [p, f] = obra1(e); pareja(f, 'l').y = 2300; pareja(f, 'en').dist = 1800; pareja(f, 'd-sumidero').x = 3000; cuadra(p);
  A.equal(destino(e, e.muebles[0]), 'mueve'); A.equal(destinoL(e, e.obra.find((o) => o.id === 'en')), 'mueve'); A.equal(destinoL(e, e.obra.find((o) => o.id === 'd-sumidero')), 'mueve'); A.equal(destino(e, e.muebles[2]), 'queda');
  A.equal(e.muebles[0].y, 1500); A.equal(pareja(f, 'l-agua').dist, 700); A.equal(pareja(f, 'l-agua').nuevo, true); A.equal(pareja(f, 'i-agua').nuevo, false);
  A.equal(de(e, 'Anular toma de agua'), 1); A.equal(de(e, 'Anular desagüe'), 1); A.equal(de(e, 'Anular sumidero'), 1); A.equal(de(e, 'Quitar enchufe'), 1); A.equal(de(f, 'Toma de agua'), 1); A.equal(de(f, 'Sumidero'), 1); A.equal(de(f, 'Enchufe'), 1); A.ok(de(f, 'Montar: lavabo'));
  A.deepEqual(antesDe(p, f).l.map((x) => x[1].id).sort(), ['d-sumidero', 'en', 'l', 'l-agua', 'l-desague']);
  ponDestino(p, e, 'muebles', e.muebles[0], 'queda'); A.equal(pareja(f, 'l').y, 1500); A.equal(pareja(f, 'l-agua').dist, 1500); A.equal(pareja(f, 'l-agua').nuevo, false); A.equal(de(e, 'Anular toma de agua'), undefined);
});
test('obra: quitar, cambiar por otro y volver atrás', () => {
  const e = conLuz(), [p, f] = obra1(e), x = e.muebles[2]; ponDestino(p, e, 'muebles', x, 'quita'); A.equal(pareja(f, 'd'), undefined); A.equal(pareja(f, 'd-sumidero'), undefined); A.equal(de(e, 'Anular sumidero'), 1); ponDestino(p, e, 'muebles', x, 'queda'); A.ok(pareja(f, 'd') && pareja(f, 'd-sumidero')); A.deepEqual(partidas(e), []);
  ponDestino(p, e, 'muebles', x, 'cambia'); A.equal(pareja(f, 'd').nuevo, true); A.equal(pareja(f, 'd-sumidero').nuevo, false); pareja(f, 'd').w = 1300; cuadra(p); A.equal(pareja(f, 'd').w, 1300); A.equal(x.w, 1200);
  f.obra = f.obra.filter((o) => o.id !== 'f'); cuadra(p); A.equal(destinoL(e, e.obra[0]), 'quita'); A.equal(de(e, 'Quitar foco'), 1); // borrar en el final es quitarlo
  ponDestino(p, e, 'huecos', e.huecos[0], 'mueve'); const h = pareja(f, e.huecos[0].id); A.equal(destinoH(f, h), 'nuevo'); A.ok(de(e, 'Quitar puerta') && de(e, 'Tapar hueco') && de(f, 'Abrir hueco') && de(f, 'Colocar puerta'));
});
test('obra: al quitar el falso techo se rehacen sus luces y el techo sube', () => {
  const e = conLuz(), [p, f] = obra1(e); Object.assign(e.reforma, { techoHay: 'si', techoQ: 'si', techoCam: 200 }); cuadra(p); A.equal(f.alto, 2700); A.equal(pareja(f, 'f').nuevo, true); A.equal(de(e, 'Quitar foco'), 1); A.ok(de(f, 'Cable negro de 1,5')); e.reforma.techoQ = 'no'; cuadra(p); A.equal(f.alto, 2500); A.equal(pareja(f, 'f').nuevo, false);
});
test('obra: forma nueva sin perder lo contestado ni lo añadido', () => {
  const e = conLuz(), [p, f] = obra1(e); f.obra.push({ ...nuevaObra('aplique'), id: 'ap', pared: 1, dist: 1000 }); f.reforma.techoN = 'pladur'; pareja(f, 'i').x = 2000; cuadra(p);
  const g = rehacer(p, [e], L); A.equal(p.estancias.length, 2); A.equal(g.igual, false); A.equal(g.reforma.techoN, 'pladur'); A.ok(pareja(g, 'ap').nuevo); A.equal(g.muebles.length, 3); A.equal(destino(g, pareja(g, 'i')), 'mueve'); g.muebles.forEach((m) => A.ok(dentro(g, [m.x, m.y]), m.tipo)); A.equal(g.obra.length, 9);
  const s = JSON.stringify(p); cuadra(p); A.equal(JSON.stringify(p), s); const h = rehacer(p, [e]); A.equal(h.igual, true); A.ok(pareja(h, 'ap')); A.equal(h.largo, 4000);
});
test('obra: dos estancias que se juntan, copias y duplicados siguen emparejados', () => {
  const e = conLuz(), b = { ...conLuz(), id: 'b', nombre: 'Aseo' }; ['muebles', 'obra', 'huecos'].forEach((k) => b[k].forEach((x) => { x.id = 'b' + x.id; if (x.mueble) x.mueble = 'b' + x.mueble; })); const p = { id: 'p', reforma: {}, estancias: [e, b] }; prepara(p, e); prepara(p, b); A.equal(p.estancias.length, 4);
  const g = rehacer(p, [e, b], L); A.equal(p.estancias.length, 3); A.equal(g.muebles.length, 6); A.equal(finalesDe(p, b)[0], g); A.equal(prepara(p, b), false);
  ponDestino(p, b, 'muebles', b.muebles[0], 'mueve'); const c = T.limpiarProyecto(JSON.parse(JSON.stringify({ ...p, nombre: 'x', estancias: p.estancias.map((x) => ({ fotos: [], ...x })) }))); A.deepEqual(c.estancias[2].vistos, g.vistos); const s = JSON.stringify(c); cuadra(c); A.equal(JSON.stringify(c), s);
  const n = clonarEstancias(c.estancias, new Map()), q = { estancias: n }, m = n[2].muebles.length; cuadra(q); A.equal(n[2].muebles.length, m); A.equal(n[2].obra.length, g.obra.length); A.equal(destino(n[2], n[2].muebles.find((x) => x.id === n[1].muebles[0].id)), 'mueve');
});
test('obra: lo de la versión anterior se empareja sin duplicarse', () => {
  const e = conLuz(), f = { ...clonarEstancia(e, new Map()), nombre: 'Baño final', de: ['a'], reforma: {} }, p = { id: 'p', reforma: {}, estancias: [e, f] }; e.reforma = { distri: 'nueva', sueloQ: 'quitar' }; f.muebles[0].y = 2300; f.reforma = { cosas: { [f.muebles[0].id]: 'mueve' }, sueloN: 'tarima' }; f.obra.push({ ...nuevaObra('foco'), x: 500, y: 500 }); const n = f.obra.length;
  A.equal(prepara(p, e), true); A.equal(f.muebles.length, 3); A.equal(f.obra.length, n); A.equal(destino(e, e.muebles[0]), 'mueve'); A.equal(pareja(f, 'l').y, 2300); A.equal(f.reforma.sueloN, 'tarima'); A.equal(visibles(p).length, 1);
});
test('obra: todas las preguntas seguidas acaban contestadas', () => {
  for (const tipo of ['bano', 'cocina', 'dormitorio']) for (let n = 0; n < 6; n++) {
    const e = { ...conLuz(), tipo }, [p] = obra1(e); let i = 0; for (let s; (s = faltanTodas(p, e)[0]) && i < 80; i++) { (R_CASA.includes(s.clave) ? p : s.e).reforma[s.clave] = s.t === 'op' ? s.ops[(n + i) % s.ops.length][0] : ['num', 'cta'].includes(s.t) ? 10 : s.t === 'par' ? [0] : s.t === 'mov' ? {} : '300x600'; cuadra(p); }
    A.ok(i > 14 && i < 45, String(i)); const ids = preguntasTodas(p, e).map((q) => q.id); A.equal(new Set(ids).size, ids.length); preguntasTodas(p, e).forEach((q) => A.ok(textoRespuesta(p, q.e, q).length)); p.estancias.forEach((x) => partidas(x).forEach((y) => A.ok(isFinite(y.c) && y.c > 0, y.n)));
  }
});
test('tubos: suben rectos, rodean la ventana y van directos', () => {
  const e = con({}, { huecos: [{ id: 'v', tipo: 'ventana', pared: 0, dist: 1000, ancho: 1000, alto: 1000, antepecho: 1000 }], obra: [] });
  A.equal(JSON.stringify(bajada(e, 0, 500, 300)), '[[500,2500],[500,300]]'); A.equal(largoDe(bajada(e, 0, 1800, 300)), 2200 + 350); // sale a 15 cm de la ventana
  A.equal(largoDe(directo(e, [0, 0], [3000, 3000])), Math.hypot(3000, 3000));
  const l = { ...e, forma: 'D', lados: aLados([[0, 0], [4000, 0], [4000, 1000], [1000, 1000], [1000, 3000], [0, 3000]]), huecos: [] }, r = directo(l, [500, 2900], [3900, 500]); A.ok(r.length > 2 && largoDe(r) > Math.hypot(3400, 2400)); // en L no se sale de la habitación
});
test('agua: fría y caliente por aparato, desagüe con caída y metros a mano', () => {
  const o = (tipo, c) => ({ id: tipo, tipo, nombre: tipo, nuevo: true, w: 0, ...c }), e = con({}, { huecos: [], obra: [o('llave', { pared: 0, dist: 0, alto: 2500 }), o('agua', { id: 'a', pared: 0, dist: 2075, alto: 500, mueble: 'm' }), o('desague', { pared: 0, dist: 1000, alto: 400, mueble: 'm' })], muebles: [{ id: 'm', tipo: 'lavabo', nombre: 'Lavabo', x: 2000, y: 250, w: 600, d: 500, rot: 0, nuevo: true }], lim: { bajante: { x: 0, y: 0, ax: 0, ay: 0 } } });
  const a = aguaDe({ reforma: {}, estancias: [e] }, e), f = a.tomas.find((q) => q.t === 'F'), c = a.tomas.find((q) => q.t === 'C'); A.equal(f.x - c.x, 150); A.equal(a.mF, Math.ceil((2150 + 2000) * 1.1 / 1000)); A.equal(a.des[0].m, 1000); A.deepEqual({ ...a.mD[0] }, { 0: 40, 1: 2, 2: 1 });
});
test('planning: en orden, con medida y material, y la compra suma lo mismo', () => {
  const e = con({ alic: 'techo', alicQ: 'quitar', alicHay: 'techo', pintar: 'pintar', techoN: 'pintar', formato: '300x600' }), q = planningDe({ reforma: {}, estancias: [e] }, [e]), al = q.flatMap((x) => x[1]).find((x) => /^Alicatar/.test(x.n));
  A.deepEqual(q.map((x) => FASES.indexOf(x[0])), q.map((x) => FASES.indexOf(x[0])).sort((a, b) => a - b)); A.ok(al.lleva.some((x) => /Cemento cola/.test(x[0]) && Math.abs(x[1] - al.c * GASTA.cola) < .01));
  const co = compraDe(q), k = co.find((x) => x.n === 'Cemento cola'); A.equal(k.c, q.flatMap((x) => x[1]).flatMap((x) => x.lleva).filter((x) => x[0] === 'Cemento cola').reduce((s, x) => s + x[1], 0)); A.ok(co.every((x) => Number.isFinite(x.c) && x.c > 0));
});
test('olvidos: avisa de lo que falta marcar y calla cuando está', () => {
  const o = (tipo, c) => ({ id: tipo, tipo, nombre: tipo, nuevo: true, w: 0, ...c }), P1 = (e) => ({ reforma: {}, estancias: [e] }), l = [o('foco', { x: 1000, y: 1000, d: 0, rot: 0 }), o('agua', { pared: 0, dist: 1000, alto: 500 }), o('desague', { pared: 0, dist: 1200, alto: 400 })];
  const e = con({}, { huecos: [], obra: l }), v = olvidos(P1(e), e); A.deepEqual(v.map((x) => x[0]), ['obra', 'obra', 'obra', 'limites']); A.match(avisosReforma(P1(e), e).join(), /ningún interruptor/);
  const b = con({}, { huecos: [], lim: { bajante: { x: 0, y: 0, ax: 0, ay: 0 } }, obra: [...l, o('interruptor', { pared: 0, dist: 3000, alto: 1100 }), o('registro', { pared: 0, dist: 3000, alto: 2200 }), o('llave', { pared: 0, dist: 100, alto: 600 })] }); A.equal(olvidos(P1(b), b).length, 0);
  const q = con({ pintar: 'pintar' }, { huecos: [], obra: [] }); A.equal(olvidos(P1(q), q).length, 0);
});
test('encendidos: interruptor, conmutadores y cruzamiento, con su cable', () => {
  const o = (id, tipo, c) => ({ id, tipo, nombre: OBRA[tipo][1], nuevo: true, w: 0, ...c }), caja = o('r', 'registro', { pared: 0, dist: 2000, alto: 2500 }), l1 = o('l1', 'foco', { x: 1000, y: 0, d: 0, rot: 0 }), l2 = o('l2', 'foco', { x: 3000, y: 0, d: 0, rot: 0 });
  const [a, b, c] = [3000, 1000, 3000].map((d, i) => o('i' + i, 'interruptor', { pared: 0, dist: d, alto: 1500 })); // cada uno, a 1 + 1 m de la caja
  const e = (obra, enciende) => con({}, { huecos: [], obra: [caja, ...obra], de: [], enciende }), h = (x) => Object.fromEntries(cables(x, x.obra).l[0].hilos), de2 = (x) => x.obra.filter((q) => q.tipo === 'interruptor').map((q) => mecanismo(x, q));
  const uno = e([l1, a, b], { i1: 'i0' }); A.deepEqual(de2(uno), ['Conmutador', 'Conmutador']); A.deepEqual(h(uno), { negro: 3, marron: 4, gris: 9, azul: 2, tierra: 2 }); // luz 1 m; fase 2, vuelta 2 + 1, y dos grises en cada bajada de 2
  const tres = e([l1, a, b, c], { i1: 'i0', i2: 'i0' }); A.deepEqual(de2(tres), ['Conmutador', 'Cruzamiento', 'Conmutador']); A.equal(h(tres).gris, 18); // 2 × 2 + 4 × 2 + 2 × 2 = 16, y un 10 %
  const suelto = e([l1, l2, a, b], { l2: 'i1' }); A.deepEqual(de2(suelto), ['Interruptor', 'Interruptor']); A.deepEqual(h(suelto), { negro: 5, marron: 7, azul: 3, tierra: 3 }); // dos encendidos: vuelta 2 + 2 + 1 + 1
  A.ok(partidas(uno).some((x) => x.n === 'Conmutadores' && x.c === 2)); A.ok(partidas(uno).some((x) => /^Cable gris/.test(x.n) && x.c === 9));
  sueltaI(tres, a); A.deepEqual(tres.enciende, { l1: 'i1', i2: 'i1' }); tres.obra = tres.obra.filter((q) => q !== a); A.equal(enciendeDe(tres, l1).id, 'i1'); A.deepEqual(de2(tres), ['Conmutador', 'Conmutador']);
  const roto = e([l1, b, c], { i1: 'i0', i2: 'i0' }); limpiaEnciende(roto); A.deepEqual(roto.enciende, { i2: 'i1' }); uneI(suelto, b, a); A.deepEqual(suelto.enciende, { i1: 'i0' }); A.match(cambiaLuz(suelto, a, l1), /Ya la enciende/);
  const viejo = e([{ ...l1, nuevo: false }, { ...a, nuevo: false }, b], { i1: 'i0' }); A.equal(h({ ...viejo, obra: viejo.obra.filter((q) => q.nuevo || recable(viejo, q)) }).gris, 9); A.ok(partidas(viejo).some((x) => x.n === 'Conmutadores' && x.c === 2));
});
test('pladur: varillas, rieles, canales y montantes contados a mano', () => {
  const m = (l) => Object.fromEntries(l.map(([n, c]) => [n, c])), e = con({ techoN: 'pladur', techoB: 300, techoZ: 'no' }, { huecos: [], obra: [], tipo: 'dormitorio', de: [] });
  A.equal(rieles(e).length, 7); A.equal(cuelgues(e).length, 28); // 4 × 3 m, cada 50 cm: 7 rieles de 3 m, y en cada uno a 0,40, 1,13, 1,87 y 2,60
  const t = m(partidas(e).find((x) => /^Falso techo/.test(x.n)).mat); A.equal(t['Varillas roscadas M6'], 28); A.equal(t['Barras de 1 m de varilla M6, para cortarlas'], 10); A.equal(t['Mariposas o tacos, para fijar la varilla arriba'], 28); A.equal(t['Rieles de techo (T-47), barras de 3 m'], 8); A.equal(t['Perfil de borde, barras de 3 m'], 5); A.equal(t['Empalmes de riel'], undefined);
});
test('pared de pladur: banda, canales, montantes, lana y placas contados a mano', () => {
  const m = (e) => Object.fromEntries(listaTabiques(e).map(([n, c]) => [n, c])), e = con({ nuevas: [0], tabN: 'pladur', lanaN: 'si' }, { huecos: [], obra: [], muebles: [], tipo: 'dormitorio', muro: 100, de: [] }), a = m(e); // 4 × 2,50 m
  A.equal(a['Banda acústica de 70 mm'], 13); A.equal(a['Canal de 70 mm, barras de 3 m'], 3); A.equal(a['Montante de 70 mm, de 2,50 m'], 11); // 4 + 4 + 2,5 + 2,5; 8 m y un 5 %; 0, 0,40 … 4,00
  A.equal(a['Placa normal de 13 mm, 1,20 × 2,50 m'], 7); A.ok(Math.abs(a['Lana de roca de 6 cm'] - 10.5) < .01); // 3 enteras por cara y dos tiras de 0,40, que salen de una
  e.reforma.lanaN = 'no'; e.reforma.tabP = '2'; const b = m(e); A.ok(!Object.keys(b).some((k) => /Lana/.test(k))); A.equal(b['Placa normal de 13 mm, 1,20 × 2,50 m'], 14); A.equal(b['Montante de 48 mm, de 2,50 m'], 11); // con dos placas, en 10 cm ya no cabe el de 70: 12 enteras y 4 tiras de 0,40, que salen de dos
  e.tipo = 'bano'; e.reforma.tabP = '1'; const c = m(e); A.equal(c['Placa normal de 13 mm, 1,20 × 2,50 m'], 4); A.equal(c['Placa para humedad de 13 mm, 1,20 × 2,50 m'], 4);
  e.huecos = [{ id: 'p', tipo: 'puerta', pared: 0, dist: 500, ancho: 800, alto: 2100, abre: 'izquierda' }]; A.equal(m(e)['Montante de 70 mm, de 2,50 m'], 13); A.equal(montantes(paredesPladur(e)[0]).filter((x) => x === 500 || x === 1300).length, 2);
  e.reforma.lanaN = 'si'; const s = pasosDe({ estancias: [e] }, e).filter((x) => x.of === 'Pladur'); A.deepEqual(s.map((x) => x.fase), [2, 2, 2, 4, 4, 4]); A.equal(T.limpiarProyecto({ estancias: [e] }).estancias[0].reforma.lanaN, 'si');
  const j = compraDe(planningDe({ estancias: [e] }, [e])).filter((x) => /^Placa/.test(x.n)).reduce((t, x) => t + x.c, 0); A.equal(j, 8); e.reforma.tabN = 'ladrillo'; A.equal(listaTabiques(e).length, 0);
});
test('agua: la red va en ángulo recto, sin tubo de más, y cuenta codos y tes', () => {
  const e = con({}, { huecos: [], obra: [], muebles: [] }), q = (x, y, z) => ({ pt: [x, y], z, baja: 1 }), recta = (r) => r.tramos.every(([a, b]) => a[0] === b[0] || a[1] === b[1]);
  let r = red(e, [0, 0], [q(1000, 0), q(2000, 0), q(3000, 0)], 1); A.equal(r.largo, 3000); A.deepEqual([{ ...r.codos }, { ...r.uniones }], [{ 0: 2 }, { 0: 2 }]); // en línea: dos tes por el camino y un codo en cada punta
  r = red(e, [0, 1500], [q(3000, 0), q(3000, 3000)], 1); A.equal(r.largo, 6000); A.ok(recta(r)); A.equal(r.uniones[0], 1); A.equal(r.tes.length, 1); A.equal(r.tes[0][1], 1500); // la T, en medio
  r = red(e, [0, 0], [q(2000, 2000)], 1); A.equal(r.largo, 4000); A.equal(r.codos[0], 3); A.equal(r.rutas[0].length, 3); // un solo giro: sin escalones
  r = red(e, [0, 0], [q(1000, 1000, 40), q(1030, 2000, 40)], 0); A.equal(r.largo, 3000); // casi en línea, en línea
  for (let k = 0; k < 40; k++) { let s = k * 7919 + 1; const n = (m) => (s = s * 48271 % 2147483647) % m, l = Array.from({ length: 2 + k % 7 }, () => q(n(4000), n(3000))), x = red(e, [n(4000), n(3000)], l, 1); A.ok(recta(x)); A.ok(x.rutas.every((y) => y.length > 1)); A.ok(x.largo <= l.reduce((a, p) => a + Math.abs(p.pt[0] - x.rutas[0].at(-1)[0]) + Math.abs(p.pt[1] - x.rutas[0].at(-1)[1]), 0) + 400); }
  const pi = { ...e, muebles: [{ id: 'p', tipo: 'pilar', nombre: 'Pilar', x: 2000, y: 1500, w: 400, d: 400, rot: 0 }] }; r = red(pi, [0, 1500], [q(4000, 1500)], 1); A.equal(r.largo, 4400); A.equal(r.codos[0], 4); // el pilar se rodea, con los menos giros
  pi.muebles[0].y = 200; r = red(pi, [0, 0], [q(4000, 0)], 1); A.equal(r.largo, 4800); // y pegado a la pared, tampoco se atraviesa
  const L = { ...e, forma: 'D', lados: aLados([[0, 0], [4000, 0], [4000, 1000], [1000, 1000], [1000, 3000], [0, 3000]]) }; r = red(L, [500, 2900], [q(3900, 500)], 1); A.equal(r.largo, 5800); r.tramos.forEach(([a, b]) => A.ok(dentroDe(vertices(L), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)));
});
test('desagües: se juntan, con su diámetro, sus tes y su injerto en la bajante', () => {
  const o = (id, dist, m) => ({ id, tipo: 'desague', nombre: 'Desagüe', nuevo: true, w: 0, pared: 0, dist, alto: 400, mueble: m }), mu = (id, tipo, x) => ({ id, tipo, nombre: tipo, x, y: 250, w: 400, d: 500, rot: 0, nuevo: true });
  const e = con({}, { huecos: [], obra: [o('a', 1000, 'm'), o('b', 2000, 'n'), o('c', 3000, 'o')], muebles: [mu('m', 'inodoro', 1000), mu('n', 'lavabo', 2000), mu('o', 'lavabo', 3000)], lim: { bajante: { x: 0, y: 0, ax: 0, ay: 0 } } }), a = aguaDe({ reforma: {}, estancias: [e] }, e), n = Object.fromEntries(a.piezas.map((x) => [x[0], x[1]]));
  A.deepEqual(a.des.map((q) => q.m), [1000, 2000, 3000]); A.deepEqual(a.mD.map((x) => [...x]), [[110, masDiez(1400), 1], [50, masDiez(1000), 0], [40, masDiez(1800), 2]]);
  A.deepEqual(n, { 'Codos de desagüe de 40 mm': 1, 'Derivaciones en T de 50 mm': 1, 'Derivaciones en T de 110 mm': 1, 'Reducciones de 110 a 50 mm': 1, 'Reducciones de 50 a 40 mm': 1, 'Injertos a la bajante, de 110 mm': 1 });
});
test('alicatados: grupos, colocaciones y copia', () => {
  const caja = (t, x = 0, y = 0) => puestas([0, 0, 3000, 2000], 600, 200, { j: 0, x, y, t }), area = (l) => l.reduce((s, [u, v, w = 600, h = 200]) => s + Math.max(0, Math.min(3000, u + w) - Math.max(0, u)) * Math.max(0, Math.min(2000, v + h) - Math.max(0, v)), 0);
  for (const t of ['recto', 'medio', 'tercio', 'espiga']) for (const [x, y] of [[0, 0], [130, 70], [-250, 333], [901, -1207]]) A.equal(area(caja(t, x, y)), 6e6, t); // cubre todo y no se monta nada
  const m = caja('medio'), f = (v) => Math.min(...m.filter((q) => q[1] === v).map((q) => q[0])); A.deepEqual([f(0), f(200)], [0, -300]);
  const e = con({ alic: 'techo', formato: '300x600' }, { huecos: [] }); A.equal(gruposA(e).length, 1); A.equal(gruposA(e)[0].al.length, 4);
  e.azul = [{ id: 'a', f: '600x300', j: 20, t: 'medio', p: [0, 1], c: [], y: 100, x: { p0: [50, 0] } }, { id: 'b', f: '200x200', j: 30, t: 'recto', p: [2], c: [], y: 0, x: {} }]; sincAzul(e);
  A.deepEqual([...e.reforma.alicP], [0, 1, 2]); const g = gruposA(e); A.deepEqual(g.map((x) => x.al.map((s) => s.pared)), [[0, 1], [2]]); A.deepEqual([...g[0].al[0].at], [50, 100]); A.deepEqual([...g[0].al[1].at], [0, 100]);
  A.equal(partidas(e).filter((x) => /^Alicatar/.test(x.n)).length, 2); daA(e, e.azul[1], 1); A.deepEqual(e.azul.map((x) => [...x.p]), [[0], [2, 1]]);
  const c = { ...e, muebles: [], reforma: { ...e.reforma } }; limpiarAzul(c, JSON.parse(JSON.stringify(e.azul))); A.equal(c.azul.length, 2); limpiarAzul(c, [{ f: 'x', t: 'raro', j: -1, p: [0, 99, 'a', 0], c: ['no'], y: 1e9, x: { p0: [1], zz: [1, 2] } }]); A.equal(JSON.stringify(c.azul[0]), JSON.stringify({ id: 'a0', f: '', j: 20, t: 'recto', p: [0], c: [], y: 0, x: {} }));
  const q = { w: 300, h: 600, j: 2, t: 'recto' }, s = { poli: [[0, 0], [2300, 0], [2300, 2450], [0, 2450]], fuera: [] }, x = centrada(2300, q), d = despiece([{ ...s, at: [x, 0] }], 300, 600, q); A.ok(d.tira === 0 || d.tira > 40);
});
