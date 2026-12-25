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
    const q = { reforma: {} }, e = con({}, { tipo, muebles: [ducha].slice(tipo === 'dormitorio' ? 1 : 0) }); let i = 0;
    for (let s; (s = sinContestar(q, e)[0]) && i < 80; i++) (R_CASA.includes(s.clave) ? q : e).reforma[s.clave] = s.t === 'op' ? s.ops[(n + i) % s.ops.length][0] : s.t === 'num' ? 100 : s.t === 'par' ? [0] : s.t === 'des' ? {} : '300x600';
    A.ok(i > 12 && i < 45, String(i)); A.equal(porDecidir(q, e).length, 0); preguntasObra(q, e).forEach((s) => A.ok(textoRespuesta(q, e, s).length)); partidas(e).forEach((x) => A.ok(isFinite(x.c) && x.c > 0 && x.fase < FASES.length, x.n)); avisosReforma(q, e); A.ok(ordenObra({ estancias: [{ ...e, nombre: 'x' }] }).length > 1);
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
