const test = require('node:test'), A = require('node:assert');
const { base } = require('./cargar.js');
const mu = (c) => ({ id: 'm', tipo: 'mueble', nombre: 'Mueble', w: 1000, d: 500, x: 2000, y: 1500, rot: 0, ...c });
const textos = (e) => problemas(e).map((p) => p.texto).join('|');

test('caso de referencia', () => {
  const m = mediciones(base());
  A.deepEqual([m2(m.suelo), m2(m.techo), m2(m.brutas), m2(m.netas), ml(m.rodapie)], ['12,00', '12,00', '35,00', '31,88', '13,20']);
  A.equal(problemas(base()).length, 0);
});
test('coma, punto y lo que no es una medida', () => {
  A.equal(aMm('3,25'), 3250); A.equal(aMm(' 3.25 '), 3250); A.equal(aMm('4,'), 4000); A.equal(cota(3457), '3,457');
  ['', ',', 'abc', '-2', '1.234,5', '1e3'].forEach((t) => A.ok(isNaN(aMm(t)), t));
});
// Contornos en mm, y un trazo a mano: temblor, esquinas redondeadas y sin cerrar del todo
const F = { L: [[0, 0], [2500, 0], [2500, 1000], [4000, 1000], [4000, 3000], [0, 3000]], U: [[0, 0], [1200, 0], [1200, 1500], [3000, 1500], [3000, 0], [4200, 0], [4200, 3600], [0, 3600]],
  T: [[1500, 0], [3000, 0], [3000, 2000], [4500, 2000], [4500, 3500], [0, 3500], [0, 2000], [1500, 2000]], C: [[0, 0], [4000, 0], [4000, 1000], [1500, 1000], [1500, 2600], [4000, 2600], [4000, 3800], [0, 3800]] };
const azar = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const aMano = (v, r, k = .06) => {
  const p = [], n = v.length, ini = Math.floor(r() * n);
  for (let i = 0; i < n; i++) { const a = v[(ini + i) % n], b = v[(ini + i + 1) % n], q = Math.hypot(b[0] - a[0], b[1] - a[1]), ondas = r() * 6, amp = (r() - .5) * 8; for (let s = q * .04; s < q * .96; s += 60) p.push([(a[0] + (b[0] - a[0]) * s / q) * k + 20 + Math.sin(s / 300 + ondas) * 2 + amp * s / q + r() * 2, (a[1] + (b[1] - a[1]) * s / q) * k + 20 + Math.cos(s / 280 + ondas) * 2 + amp * s / q + r() * 2]); }
  return r() < .5 ? p : p.reverse();
};
const T_ = (e) => T.limpiarProyecto({ estancias: [e] }).estancias[0];
const dibujada = (v, c) => { const e = base({ huecos: [], aprox: { largo: 1, ancho: 1, alto: 1 }, ...c }); cambiarForma(e, 'D', v); return e; };
test('un trazo a mano se endereza', () => {
  const r = azar(7); let mal = 0;
  Object.entries({ ...F, R: [[0, 0], [4000, 0], [4000, 3000], [0, 3000]] }).forEach(([n, v]) => { for (let i = 0; i < 60; i++) { const d = enderezar(aMano(v, r)); if (!d || d.length !== v.length) mal++; } });
  A.ok(mal <= 3, mal + ' de 300 mal');
  [[], [[0, 0]], [[0, 0], [100, 0], [200, 0], [300, 0]], [[0, 0], [100, 100], [0, 100], [100, 0]], Array.from({ length: 9 }, () => [5, 5])].forEach((t) => A.doesNotThrow(() => enderezar(t)));
  A.equal(enderezar([[0, 0], [100, 0], [200, 0], [300, 0], [300, 200]]), null);
});
test('del dibujo a la medida exacta, aunque salga desproporcionado', () => {
  const r = azar(3); let mal = 0, total = 0;
  Object.values(F).forEach((v) => { for (let i = 0; i < 60; i++) {
    const torcido = [0, 1].map((k) => { const u = [...new Set(v.map((p) => p[k]))].sort((a, b) => a - b), m = new Map([[u[0], 0]]); let s = 0; u.slice(1).forEach((x, j) => { s += (x - u[j]) * (.6 + r() * .9); m.set(x, s); }); return m; });
    const e = dibujada(v.map((p) => p.map((c, k) => torcido[k].get(c)))), largo = v.map((p, j) => Math.hypot(...[0, 1].map((k) => v[(j + 1) % v.length][k] - p[k])));
    A.equal(pendientes(e).length, v.length - 1); total++; // dos paredes salen solas y se suma el alto
    let q; while ((q = pendientes(e)[0]) && q.clave !== 'alto' && vertices(e)) medir(e, q, largo[+q.clave.slice(1)]);
    if (!vertices(e) || paredes(e).some((p, j) => p.largo !== largo[j]) || lados(e).some((c) => e.aprox[c])) mal++;
  } });
  A.equal(mal, 0, `${mal} de ${total}`);
});
test('estancia dibujada: mediciones, corrección posterior y lo que lleva dentro', () => {
  const e = dibujada(F.L, { huecos: [{ id: 'v', tipo: 'ventana', pared: 1, dist: 1500, ancho: 1000, antepecho: 900, alto: 1000 }] }), pon = (i, n) => medir(e, preguntas(e).find((q) => q.clave === 'l' + i), n);
  A.equal(e.forma, 'D'); A.equal(paredes(e)[e.huecos[0].pared].nombre.startsWith('Pared de la derecha'), true);
  [2500, 1000, 1500, 2000].forEach((n, i) => pon(i, n)); medir(e, preguntas(e).find((q) => q.clave === 'alto'), 2500);
  A.equal(m2(mediciones(e).suelo), '10,50'); A.equal(ml(mediciones(e).rodapie), '14,00'); A.deepEqual([e.largo, e.ancho], [4000, 3000]); A.deepEqual(pendientes(e).map((q) => q.clave), ['v.dist']);
  e.muebles.push(mu({ x: 3750, y: 2000, rot: 90 })); pon(2, 1700); A.equal(e.muebles[0].x, 3950); A.equal(e.largo, 4200); A.ok(vertices(e));
  pon(4, 4500); A.ok(vertices(e)); A.equal(paredes(e)[4].largo, 4500); // corregir la que salió restando
  const c = structuredClone(e); pon(1, 9000); if (!vertices(e)) A.ok(vertices(c));
  cambiarForma(c, 'R'); A.equal(paredes(c).length, 4); A.equal(c.lados, undefined); A.ok(mediciones(c));
});
test('dibujar un rectángulo da una estancia rectangular', () => { const e = dibujada([[0, 0], [300, 0], [300, 200], [0, 200]]); A.equal(e.forma, 'R'); A.equal(pendientes(e).length, 3); });
test('las estancias en L de la primera versión se conservan', () => ['si', 'sd', 'id', 'ii'].forEach((esquina) => {
  const e = modernizar(base({ forma: 'L', esquina, corteL: 1500, corteA: 1000, huecos: [] })), m = mediciones(e);
  A.equal(m.suelo, 10.5e6); A.equal(m.rodapie, 14000); A.equal(paredes(e).length, 6); A.equal(pendientes(e).length, 0);
  const p = T.limpiarProyecto({ nombre: 'x', estancias: [base({ forma: 'L', esquina, corteL: 1500, corteA: 1000, aprox: { corteL: 1 } })] }).estancias[0];
  A.equal(mediciones(p).suelo, 10.5e6); A.equal(pendientes(p).length, 4); A.deepEqual(T.limpiarProyecto({ estancias: [p] }).estancias[0], p);
}));
test('paredes distintas y diagonal', () => {
  const r = base({ forma: 'I', huecos: [], diagonal: 5000 }); // 3-4-5: es un rectángulo
  A.ok(Math.abs(mediciones(r).suelo - 12e6) < 1);
  const q = base({ forma: 'I', huecos: [], largo2: 4200, ancho2: 3100, diagonal: 5100 }), v = vertices(q), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  [[0, 1, 4000], [1, 2, 3000], [2, 3, 4200], [3, 0, 3100], [0, 2, 5100]].forEach(([a, b, l]) => A.ok(Math.abs(d(v[a], v[b]) - l) < 1e-6));
  const s = base({ forma: 'I', huecos: [], largo2: 4200, ancho2: 3100 }), w = vertices(s);
  [[0, 1, 4000], [1, 2, 3000], [2, 3, 4200], [3, 0, 3100]].forEach(([a, b, l]) => A.ok(Math.abs(d(w[a], w[b]) - l) < 1e-6));
  A.match(textos(s), /diagonal/);
  A.match(textos(base({ forma: 'I', huecos: [], diagonal: 9000 })), /no cuadran/);
  A.equal(mediciones(base({ forma: 'I', huecos: [], diagonal: 9000 })), null);
});
test('huecos que no caben o se solapan: avisa y no descuenta', () => {
  const h = (c) => base({ huecos: [{ id: 'p', tipo: 'puerta', pared: 0, ancho: 800, alto: 2100, dist: 0, ...c }] });
  A.match(textos(h({ dist: 3201 })), /no cabe/); A.equal(textos(h({ dist: 3200 })), '');
  A.match(textos(h({ alto: 2600 })), /más de alto/); A.match(textos(h({ pared: 5 })), /sin pared/);
  A.equal(mediciones(h({ dist: 9000 })).rodapie, 14000);
  const dos = (dist) => { const e = h(); e.huecos.push({ id: 'q', tipo: 'ventana', pared: 0, ancho: 1000, alto: 1000, dist }); return textos(e); };
  A.match(dos(799), /solapa/); A.equal(dos(800), '');
});
test('muebles: choques, puerta bloqueada, fuera y distancias', () => {
  const con = (...m) => base({ muebles: m });
  A.equal(textos(con(mu())), '');
  A.match(textos(con(mu(), mu({ id: 'n', x: 2900 }))), /choca/); A.equal(textos(con(mu(), mu({ id: 'n', x: 3000 }))), '');
  A.match(textos(con(mu({ x: 3400, y: 2600 }))), /bloquea/); A.match(textos(con(mu({ x: 300 }))), /se sale/);
  const e = con(mu({ rot: 90 })), m = e.muebles[0];
  A.deepEqual(distancias(e, m), { izquierda: 1750, derecha: 1750, arriba: 1000, abajo: 1000 });
  ponerDistancia(e, m, 'derecha', 0); A.equal(m.x, 3750); m.y = 600; pegar(e, m); A.equal(m.x, 3750);
  const l = modernizar(base({ forma: 'L', esquina: 'sd', corteL: 1500, corteA: 1000, huecos: [], muebles: [mu({ x: 2500, y: 1000, w: 1200, d: 900 })] }));
  A.match(textos(l), /se sale/);
});
test('pilar adosado, en esquina y exento', () => {
  const r = (x, y) => mediciones(base({ huecos: [], muebles: [mu({ tipo: 'pilar', w: 300, d: 250, x, y })] }));
  A.equal(r(650, 125).rodapie, 14500); A.equal(r(150, 125).rodapie, 14000); A.equal(r(2000, 1500).rodapie, 15100);
  A.equal(r(650, 125).suelo, 12e6 - 75000);
});
test('medir: quita lo aproximado, arrastra lo pegado y desliza lo no medido', () => {
  const e = base({ aprox: { largo: 1, 'v.dist': 1 }, muebles: [mu({ x: 3750, rot: 90 })] });
  A.deepEqual(pendientes(e).map((q) => q.clave), ['largo', 'v.dist']);
  medir(e, preguntas(e)[0], 2400);
  A.equal(e.muebles[0].x, 2150); A.equal(e.huecos[1].dist, 1200); A.deepEqual(pendientes(e).map((q) => q.clave), ['v.dist']);
});
test('las cotas no se pisan entre sí en estancias difíciles', () => {
  const h = (pared, dist, ancho, i) => ({ id: 'h' + pared + i, tipo: i % 2 ? 'puerta' : 'ventana', pared, ancho, alto: 1000, dist });
  const casos = [base(), base({ largo: 1000, ancho: 7355, huecos: [h(0, 100, 800, 1), h(1, 50, 700, 0), h(1, 850, 600, 1)] }),
    base({ huecos: [0, 1, 2, 3].flatMap((p) => [h(p, 80, 600, 0), h(p, 760, 700, 1), h(p, 1540, 600, 2)]) }),
    modernizar(base({ forma: 'L', esquina: 'sd', corteL: 1500, corteA: 1000, huecos: [h(0, 100, 800, 1), h(1, 100, 600, 0), h(2, 120, 700, 0), h(3, 90, 700, 1)] })),
    ...Object.values(F).map((v) => dibujada(v, { aprox: {} })),
    base({ forma: 'I', largo2: 4300, ancho2: 3200, diagonal: 5200, huecos: [h(0, 100, 800, 1), h(2, 60, 900, 0)] })];
  casos.forEach((e, n) => [[1 / 25, 2.8], [.08, 13], [1 / 50, 2.8]].forEach(([k, letra]) => {
    const r = dibujar(e, { k, letra, cotas: true }).t.filter((x) => x.c === 'num').map((x) => [x.v, rectTexto(x)]);
    A.ok(r.length >= 4);
    r.forEach(([a, p], i) => r.slice(i + 1).forEach(([b, q]) => A.ok(p[2] <= q[0] + .01 || q[2] <= p[0] + .01 || p[3] <= q[1] + .01 || q[3] <= p[1] + .01, `caso ${n} k ${k}: ${a} pisa ${b}`)));
  }));
});
test('escala 1:25: estancia 160 x 120 mm y cama 60 x 76 mm', () => {
  const e = base({ muebles: [mu({ tipo: 'cama', w: 1500, d: 1900 })] }), t = dibujar(e, { k: 1 / 25, letra: 2.8, muebles: true }).t;
  const mide = (o) => { const p = []; mover(o, (x, y) => { p.push([x, y]); return [x, y]; }); return [0, 1].map((i) => +(Math.max(...p.map((q) => q[i])) - Math.min(...p.map((q) => q[i]))).toFixed(3)); };
  A.deepEqual(mide(t.find((x) => x.c === 'suelo').o), [160, 120]); A.deepEqual(mide(t.find((x) => x.m).o), [60, 76]);
});
test('todo el catálogo se dibuja dentro de su medida, también en tamaños raros', () => T.CATALOGO.forEach(([, l]) => l.forEach(([tipo, nombre, w, d]) => [[w, d], [200, 150], [4000, 2000]].forEach(([a, b]) => {
  dibujoMueble(mu({ tipo, w: a, d: b, x: 0, y: 0 })).forEach((x) => { A.ok(T.ESTILOS[x.c], x.c); mover(x.o, (p, q) => { A.ok(isFinite(p) && isFinite(q), nombre); return [p, q]; }); });
}))));
test('los textos no pueden inyectar código', () => A.ok(!aSVG([{ c: 'nom', x: 0, y: 0, s: 1, g: 0, v: '<img onerror=1>' }], 1).includes('<img')));
test('un mueble arrastrado muy lejos no sale de la estancia', () => ['R', 'L'].forEach((forma) => {
  const e = modernizar(base({ forma, esquina: 'sd', corteL: 1500, corteA: 1000, huecos: [] })), m = mu({ x: 1000, y: 2000 }); e.muebles.push(m);
  [[-9000, 2000], [9000, 9000], [0, 0], [3900, 100], [1200, -500], [3000, 1500]].forEach(([x, y]) => { llevar(e, m, x, y); A.ok(cabeMueble(e, m), `${forma} ${x} ${y}: ${m.x} ${m.y}`); });
}));
test('un paso abierto de pared a pared sigue a la estancia y no se pregunta', () => {
  const h = { id: 'pa', tipo: 'puerta', abre: 'abierto', pared: 2, dist: 0, ancho: 4000, alto: 2500 }, e = base({ huecos: [h] });
  e.aprox = { largo: 1, ancho: 1, alto: 1, 'pa.ancho': 1, 'pa.dist': 1, 'pa.alto': 1 };
  A.deepEqual(pendientes(e).map((q) => q.clave), ['largo', 'ancho', 'alto']);
  [['largo', 5000], ['ancho', 3000], ['alto', 2600]].forEach(([c, n]) => medir(e, preguntas(e).find((q) => q.clave === c), n));
  A.equal(h.ancho, 5000); A.equal(h.alto, 2600); A.equal(pendientes(e).length, 0); A.deepEqual(problemas(e), []);
  A.equal(ml(mediciones(e).rodapie), '11,00'); A.equal(m2(mediciones(e).netas), '28,60');
});
test('una puerta que abre hacia fuera no choca con los muebles de dentro', () => {
  const h = { id: 'f', tipo: 'puerta', abre: 'izquierda', pared: 2, dist: 1000, ancho: 800, alto: 2100 }, e = base({ huecos: [h], muebles: [mu({ x: 2600, y: 2500 })] });
  A.equal(problemas(e).some((p) => /bloquea/.test(p.texto)), true); h.abre = 'fuera-izquierda'; A.equal(problemas(e).some((p) => /bloquea/.test(p.texto)), false);
});
const conTecho = (t, c) => { const e = base({ huecos: [], ...c }); ponTecho(e, t); const q = (k, n) => medir(e, preguntas(e).find((x) => x.clave === k), n); return { e, q }; };
test('techo a 1 agua: medidas y mediciones', () => {
  const { e, q } = conTecho({ aguas: 1, eje: 0, a: 0, b: 4000 }); // 4 x 3 m
  A.deepEqual(pendientes(e).map((x) => x.clave), ['alto', 'bajo']); q('alto', 3000); A.equal(e.bajo, 1800); q('bajo', 1000); A.equal(pendientes(e).length, 0);
  const m = mediciones(e); A.equal(m.suelo, 12e6); A.equal(m.brutas, 3e6 * 3 + 3e6 * 1 + 2 * 4000 * 2000); // alta, baja y dos en trapecio
  A.ok(Math.abs(m.techo - 3000 * Math.hypot(4000, 2000)) < 1); A.equal(m.rodapie, 14000);
  q('largo', 5000); A.equal(e.techo.b, 5000); // sigue a la pared
  q('bajo', 3200); A.match(problemas(e)[0].texto, /más bajo/); A.equal(mediciones(e), null);
  ponTecho(e, null); A.equal(e.techo, undefined); A.equal(mediciones(e).techo, mediciones(e).suelo);
});
test('techo a 1 agua que no ocupa toda la estancia', () => {
  const { e, q } = conTecho({ aguas: 1, eje: 1, a: 1500, b: 0 }); // baja hacia la pared de arriba
  A.deepEqual(pendientes(e).map((x) => x.clave), ['techoA', 'alto', 'bajo']); q('techoA', 2000); q('alto', 2500); q('bajo', 1500);
  A.equal(e.techo.a, 2000); const m = mediciones(e); A.ok(Math.abs(m.techo - (4000 * 1000 + 4000 * Math.hypot(2000, 1000))) < 1);
  A.equal(m.brutas, 4000 * 1500 + 4000 * 2500 + 2 * (2000 * 2000 + 1000 * 2500));
  q('ancho', 3500); A.deepEqual([e.techo.a, e.techo.b], [2000, 0]);
  const x = conTecho({ aguas: 1, eje: 1, a: 1500, b: 3000 }); x.q('techoA', 1000); A.equal(x.e.techo.a, 2000); x.q('ancho', 3600); A.deepEqual([x.e.techo.a, x.e.techo.b], [2600, 3600]); // medido desde la pared baja
});
test('techo a 2 aguas, con la cumbrera descentrada', () => {
  const { e, q } = conTecho({ aguas: 2, eje: 0, a: 0, b: 4000 });
  A.deepEqual(pendientes(e).map((x) => x.clave), ['techoC', 'alto', 'bajo', 'bajo2']); q('alto', 3000); q('bajo', 1500); A.equal(e.bajo2, 1500); q('bajo2', 1000); q('techoC', 1000); A.equal(pendientes(e).length, 0);
  A.equal(alturaEn(e, 1000), 3000); A.equal(alturaEn(e, 2500), 2000); const m = mediciones(e);
  A.equal(m.brutas, 3000 * 1500 + 3000 * 1000 + 2 * (1000 * 2250 + 3000 * 2000)); A.ok(Math.abs(m.techo - 3000 * (Math.hypot(1000, 1500) + Math.hypot(3000, 2000))) < 1);
});
test('techo inclinado en una parte del ancho', () => {
  // 4 x 3 m, 2,50 de alto; en 1,20 m pegados a la pared de arriba baja hasta 1,50 en la derecha
  const { e, q } = conTecho({ aguas: 1, eje: 0, a: 2000, b: 4000, d: 0, f: 1000 });
  A.deepEqual(pendientes(e).map((x) => x.clave), ['techoA', 'techoF', 'alto', 'bajo']); q('techoF', 1200); q('techoA', 2000); q('alto', 2500); q('bajo', 1500); A.deepEqual([e.techo.d, e.techo.f, pendientes(e).length], [0, 1200, 0]);
  const m = mediciones(e); A.ok(Math.abs(m.techo - (12e6 - 2000 * 1200 + 1200 * Math.hypot(2000, 1000))) < 1);
  A.equal(m.brutas, 14000 * 2500 - 2000 * 1000 / 2 - 1200 * 1000 + 2000 * 1000 / 2); // falta en dos paredes y suma su costado
  A.deepEqual(alturas(e, [4000, 0], [4000, 3000]), [[0, 1500], [1200, 1500], [1200, 2500], [3000, 2500]]);
  const h = { tipo: 'puerta', abre: 'izquierda', pared: 1, ancho: 800, alto: 2100 }; e.huecos = [{ ...h, id: 'x', dist: 300 }, { ...h, id: 'y', dist: 1500 }]; A.deepEqual(problemas(e).map((p) => p.ref), ['x']); e.huecos = [];
  q('ancho', 3500); A.deepEqual([e.techo.d, e.techo.f], [0, 1200]);
  const w = conTecho({ aguas: 1, eje: 0, a: 0, b: 4000, d: 2000, f: 3000 }); w.q('techoF', 800); A.deepEqual([w.e.techo.d, w.e.techo.f], [2200, 3000]); w.q('ancho', 3500); A.deepEqual([w.e.techo.d, w.e.techo.f], [2700, 3500]); // pegado a la otra pared
  const z = conTecho({ aguas: 2, eje: 1, a: 0, b: 3000, d: 1000, f: 2500 }); A.deepEqual(pendientes(z.e).map((x) => x.clave), ['techoC', 'techoD', 'techoF', 'alto', 'bajo', 'bajo2', 'resto']);
  z.q('techoD', 1200); A.equal(z.e.techo.f, 2700); z.q('techoF', 1600); z.q('alto', 3000); z.q('bajo', 2000); A.equal(z.e.resto, 2000); z.q('resto', 2500); A.equal(z.e.resto, 2500);
  A.ok(Math.abs(costados(z.e) - 2 * 3000 * 250) < 1); // dos costados, con el techo por encima y por debajo del resto
  const c = T_(z.e); A.deepEqual(c.techo, z.e.techo); A.equal(c.resto, 2500); A.equal(mediciones(c).techo, mediciones(z.e).techo);
  A.equal(T_(base({ techo: { aguas: 1, eje: 0, a: 0, b: 4000, d: 900, f: 100 } })).techo.f, undefined); ponTecho(z.e, null); A.equal(z.e.resto, undefined);
});
test('el techo parcial en formas dibujadas', () => Object.values(F).forEach((v) => [0, 1].forEach((eje) => [[0, .4], [.3, .7], [.5, 1]].forEach(([d, f]) => {
  const e = dibujada(v); e.aprox = {}; const T = [e.largo, e.ancho], W = T[1 - eje]; ponTecho(e, { aguas: 1, eje, a: T[eje], b: 0, d: Math.round(W * d), f: Math.round(W * f) }); Object.assign(e, { alto: 3000, bajo: 1000, aprox: {} });
  const m = mediciones(e), vs = vertices(e); let s = 0, c = 0; const N = 300, h = (x, z) => z > e.techo.d && z < e.techo.f ? alturaEn(e, x) : 3000;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = (i + .5) * T[eje] / N, z = (j + .5) * W / N, p = eje ? [z, x] : [x, z]; let dentro = false; vs.forEach((a, n) => { const b = vs[(n + 1) % vs.length]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1])) dentro = !dentro; }); if (dentro) s += T[eje] * W / N / N * (z > e.techo.d && z < e.techo.f ? Math.hypot(1, 2000 / T[eje]) : 1); }
  A.ok(Math.abs(s / m.techo - 1) < .015, s + ' ' + m.techo);
  // paredes: suma fina con la altura 1 mm hacia dentro
  paredes(e).forEach((p) => { const n = 4000; for (let i = 0; i < n; i++) { const g = (i + .5) * p.largo / n, q = [0, 1].map((x) => p.p[x] + p.d[x] * g - p.n[x]); c += h(q[eje], q[1 - eje]) * p.largo / n; } });
  A.ok(Math.abs((c + costados(e)) / m.brutas - 1) < .002, c + ' ' + m.brutas);
  const g = dibujar(e, { k: .08, letra: 14, cotas: true, muebles: true }); A.ok(g.caja.every(isFinite)); preguntas(e).forEach((q) => A.ok(!q.seg || q.seg.flat().every(isFinite)));
}))));
test('una puerta no cabe donde el techo es más bajo', () => {
  const h = { tipo: 'puerta', abre: 'izquierda', pared: 0, ancho: 800, alto: 2100 }, { e } = conTecho({ aguas: 1, eje: 0, a: 0, b: 4000 }, { huecos: [{ ...h, id: 'x', dist: 100 }, { ...h, id: 'y', dist: 3000 }] });
  Object.assign(e, { alto: 3000, bajo: 1000, aprox: {} }); A.deepEqual(problemas(e).map((p) => p.ref), ['y']); A.match(problemas(e)[0].texto, /1,10 m/);
});
test('el techo en formas dibujadas, pilares y copias', () => {
  Object.values(F).forEach((v) => [0, 1].forEach((eje) => [1, 2].forEach((aguas) => {
    const e = dibujada(v); e.aprox = {}; const T = eje ? e.ancho : e.largo; ponTecho(e, { aguas, eje, a: Math.round(T * .2), b: T }); Object.assign(e, { alto: 3000, bajo: 1200, aprox: {} }); if (aguas === 2) e.bajo2 = 1200;
    const m = mediciones(e); A.ok(m && m.techo > m.suelo && m.brutas < m.rodapie * 3000 && m.brutas > m.rodapie * 1200);
    // la suma por franjas finas da lo mismo que la fórmula
    let s = 0; const N = 400; for (let i = 0; i < N; i++) { const x = (i + .5) * T / N, c = v.length && vertices(e).flatMap((a, j, l) => { const b = l[(j + 1) % l.length]; return (a[eje] - x) * (b[eje] - x) < 0 ? [a[1 - eje]] : []; }).sort((a, b) => a - b); s += c.reduce((q, z, j) => q + (j % 2 ? z : -z), 0) * T / N * Math.hypot(1, (alturaEn(e, x + 1) - alturaEn(e, x - 1)) / 2); }
    A.ok(Math.abs(s / m.techo - 1) < .01); A.equal(mediciones({ ...e, muebles: [mu({ tipo: 'pilar', w: 300, d: 300, x: -9000, y: 0 })] }).brutas, m.brutas);
    const p = T_(e); A.deepEqual(p.techo, e.techo); A.equal(mediciones(p).techo, m.techo);
    for (const o of [{ k: .08, letra: 14 }, { k: .02, letra: 2.9 }]) { const d = dibujar(e, { ...o, cotas: true, muebles: true }), q = seccion(e, o); A.ok([...d.caja, ...q.caja].every(isFinite)); }
    cambiarForma(e, 'R'); A.equal(techoMal(e), null);
  })));
  [{ aguas: 1 }, { aguas: 2, a: 0, b: 100 }, { aguas: 1, a: -5, b: 9 }, { aguas: 1, a: 1e9, b: 0 }, 'x', []].forEach((techo) => A.equal(T_(base({ techo })).techo, undefined));
  A.ok(problemas(T_(base({ techo: { aguas: 1, eje: 7, a: 0, b: 60000 } }))).some((p) => p.ref === 'techo'));
});
test('un contorno manipulado no entra', () => [[1, 2, 3], [1e9, 1, -1e9, -1], ['a', 1, 1, 1], [100, 100, 100, 100], Array(400).fill(5), {}].forEach((lados) => A.equal(T.limpiarProyecto({ estancias: [{ forma: 'D', lados, deriva: ['x', 9] }] }).estancias[0].forma, 'R')));
test('una copia manipulada se limpia', () => {
  const L = T.limpiarProyecto;
  [null, 3, {}, { estancias: 'x' }].forEach((x) => A.equal(L(x), null));
  const p = L({ id: '"><img>', nombre: 5, estado: 'x', portada: 'z', estancias: [null, { id: 'a b', tipo: 'toString', forma: 'Q', largo: -4, ancho: 'x', alto: 1e99, huecos: [{ id: '<', ancho: NaN }], muebles: [{ tipo: '__proto__' }, { tipo: 'cama', w: 0, x: Infinity, rot: 45 }], fotos: [{}], aprox: 7 }] });
  const e = p.estancias[0]; A.match(p.id + e.id + e.huecos[0].id, /^[\w-]+$/); A.equal(p.estancias.length, 1); A.equal(e.muebles.length, 1); A.equal(e.muebles[0].rot, 0); A.ok(mediciones(e)); A.equal(p.portada, null); A.equal(e.tipo, 'otro');
});
test('la versión del modo sin conexión está al día', () => A.equal(require('node:child_process').spawnSync('node', [require('node:path').join(__dirname, '../version.js'), '--comprobar']).status, 0, 'ejecuta: node version.js'));

const ob = (tipo, c) => ({ ...nuevaObra(tipo), ...c });
test('obra: cada tipo se dibuja y tiene su grupo', () => Object.entries(T.OBRA).forEach(([t, o]) => {
  A.ok(T.GRUPOS_OBRA[o[0]] && T.ICONOS[T.GRUPOS_OBRA[o[0]][1]]); A.ok(T.SIGNOS[t]); A.match(signo(t), /<path/); A.doesNotMatch(signo(t), /NaN/);
  const e = base({ obra: [ob(t, enPared(ob(t)) ? { pared: 1, dist: 500 } : { x: 900, y: 900, w: t === 'led' ? 1500 : 0 })] }), d = dibujar(e, { k: .04, letra: 2.9, obra: true, numeros: true, muebles: true, cotas: true });
  A.ok(d.caja.every(isFinite)); A.equal(d.sitios.length, 1); d.t.forEach((x) => A.ok(T.ESTILOS[x.c], x.c));
}));
test('obra: repartir, tiras y pared', () => {
  const e = base({ huecos: [] }), l = repartir(e, ob('foco'), 3, 2); A.deepEqual(l.map((o) => [o.x, o.y])[0], [670, 750]); A.equal(l.length, 6); A.equal(new Set(l.map((o) => o.id)).size, 6);
  A.equal(repartir(dibujada(F.L), ob('foco'), 2, 3).length < 6, true);
  const t = ob('led'); aLinea(e, t, [60, 400], [3000, 480]); A.deepEqual([t.rot, distancias(e, t).izquierda, t.w, t.y], [0, 0, 3000, 400]); largoLinea(t, 2000); A.deepEqual([distancias(e, t).izquierda, distancias(e, t).derecha], [0, 2000]);
  const v = ob('led'); aLinea(e, v, [1000, 2500], [1050, 500]); A.deepEqual([v.rot, v.w, v.y], [90, 2000, 1500]);
  const m = ob('espejo'); aPared(e, m, [3990, 100]); A.deepEqual([m.pared, m.dist], [1, 0]);
});
test('obra: sigue a la estancia cuando cambian las medidas', () => {
  const e = base({ aprox: { largo: 1 }, huecos: [], obra: [ob('foco', { x: 3990, y: 1000 }), ob('interruptor', { pared: 0, dist: 3900 }), ob('enchufe', { pared: 1, dist: 300 })] });
  medir(e, preguntas(e).find((q) => q.clave === 'largo'), 3500); A.deepEqual(avisosObra(e), []); A.equal(e.obra[1].dist, 3500); A.ok(e.obra[0].x <= 3500);
  const p = paredes(e)[1].nombre; cambiarForma(e, 'D', F.L); A.equal(paredes(e)[e.obra[2].pared].n[0], 1, p); A.ok(vertices(e)); cambiarForma(e, 'R'); A.equal(e.obra.length, 3);
});
test('obra: avisos', () => {
  const e = base({ obra: [ob('interruptor', { pared: 2, dist: 500 }), ob('interruptor', { pared: 2, dist: 1100 }), ob('aire', { pared: 1, dist: 0, alto: 2600 }), ob('foco', { x: 9000, y: 0 }), ob('enchufe', { pared: 9 })] });
  A.deepEqual(avisosObra(e).map((a) => a.texto.split(': ')[1]), ['cae en el hueco de una puerta', 'está más alto que el techo', 'queda fuera de la estancia', 'se sale de la pared']);
  A.doesNotThrow(() => dibujar(e, { k: .04, letra: 2.9, obra: true, muebles: true }));
});
test('obra: copias, recuento y datos antiguos', () => {
  const e = base({ obra: [ob('foco', { x: 1, y: 2 }), ob('foco', { x: 5, y: 2 }), ob('led', { w: 1500 }), ob('led', { w: 500, rot: 90 }), ob('espejo', { pared: 1, dist: 9, nota: 'con sensor' })] }), c = T_(e);
  A.deepEqual(c.obra, e.obra); A.deepEqual(T_(c).obra, c.obra); A.deepEqual(recuento(obraEnOrden(e)).map((x) => [x.nombre, x.n, x.w]), [['Focos', 2, 0], ['Tiras LED', 2, 2000], ['Espejo con luz', 1, 0]]);
  A.deepEqual(T_(base({ obra: [{ tipo: '__proto__' }, { tipo: 'nada' }, null, 7] })).obra, []); A.ok(isFinite(T_(base({ obra: [{ tipo: 'foco', x: 'a', y: null, w: -4, rot: 7 }] })).obra[0].x));
  const viejo = base(); delete viejo.obra; A.doesNotThrow(() => { dibujar(viejo, { k: 1, letra: 1, obra: true }); medir(viejo, preguntas(viejo)[0], 3900); cambiarForma(viejo, 'I'); });
  const k = clonarEstancia({ ...e, fotos: [] }, new Map()); A.ok(k.obra.every((o, i) => o.id !== e.obra[i].id));
});

test('antepecho: se pide, cabe bajo el techo y los datos antiguos lo dejan pendiente', () => {
  const vieja = (c) => { const x = base(c); delete x.huecos[1].antepecho; return x; }, e = antepechos(vieja()), v = () => e.huecos.find((h) => h.tipo === 'ventana'), q = (c) => preguntas(e).find((x) => x.clave === 'v.' + c);
  A.equal(v().antepecho, 1000); A.deepEqual(pendientes(e).map((x) => x.clave), ['v.antepecho']); A.ok(!preguntas(e).some((x) => x.clave === 'p.antepecho')); A.ok(!('antepecho' in e.huecos[0]));
  medir(e, q('antepecho'), 1100); A.equal(pendientes(e).length, 0); A.equal(textos(e), ''); A.equal(v().alto, 1200);
  medir(e, q('antepecho'), 1301); A.match(textos(e), /antepecho llega a 2,501/); medir(e, q('antepecho'), 0); A.equal(textos(e), ''); A.equal(antepechos(e).huecos[1].antepecho, 0); A.equal(e.aprox['v.antepecho'], undefined);
  const c = T_(e); A.equal(c.huecos[1].antepecho, 0); A.equal(pendientes(c).length, 0); const w = T_(vieja()); A.equal(pendientes(w).length, 1); A.equal(w.huecos[1].antepecho, 1000);
  const alta = antepechos(vieja({ aprox: { 'v.alto': 1 } })); medir(alta, preguntas(alta).find((x) => x.clave === 'v.antepecho'), 1500); A.equal(alta.huecos[1].alto, 1000);
  const g = antepechos(vieja()); medir(g, preguntas(g).find((x) => x.clave === 'v.alto'), 2200); A.equal(g.huecos[1].antepecho, 200); A.equal(textos(g), '');
  const l = (x) => dibujar(x, { k: .04, letra: 2.9, cotas: true }).t.filter((y) => /^ant/.test(y.v)).map((y) => y.v); A.deepEqual(l(g), ['ant. ≈0,20']); A.deepEqual(l(e), ['ant. 0,00']);
  e.huecos[1].antepecho = 1000; e.obra = [300, 1200].map((alto) => ob('enchufe', { pared: 0, dist: 1800, alto })); A.deepEqual(avisosObra(e).map((x) => x.texto), ['Enchufe: cae en el hueco de una ventana']);
});
