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
  const e = dibujada(F.L, { huecos: [{ id: 'v', tipo: 'ventana', pared: 1, dist: 1500, ancho: 1000, alto: 1000 }] }), pon = (i, n) => medir(e, preguntas(e).find((q) => q.clave === 'l' + i), n);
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
test('un contorno manipulado no entra', () => [[1, 2, 3], [1e9, 1, -1e9, -1], ['a', 1, 1, 1], [100, 100, 100, 100], Array(400).fill(5), {}].forEach((lados) => A.equal(T.limpiarProyecto({ estancias: [{ forma: 'D', lados, deriva: ['x', 9] }] }).estancias[0].forma, 'R')));
test('una copia manipulada se limpia', () => {
  const L = T.limpiarProyecto;
  [null, 3, {}, { estancias: 'x' }].forEach((x) => A.equal(L(x), null));
  const p = L({ id: '"><img>', nombre: 5, estado: 'x', portada: 'z', estancias: [null, { id: 'a b', tipo: 'toString', forma: 'Q', largo: -4, ancho: 'x', alto: 1e99, huecos: [{ id: '<', ancho: NaN }], muebles: [{ tipo: '__proto__' }, { tipo: 'cama', w: 0, x: Infinity, rot: 45 }], fotos: [{}], aprox: 7 }] });
  const e = p.estancias[0]; A.match(p.id + e.id + e.huecos[0].id, /^[\w-]+$/); A.equal(p.estancias.length, 1); A.equal(e.muebles.length, 1); A.equal(e.muebles[0].rot, 0); A.ok(mediciones(e)); A.equal(p.portada, null); A.equal(e.tipo, 'otro');
});
test('la versión del modo sin conexión está al día', () => A.equal(require('node:child_process').spawnSync('node', [require('node:path').join(__dirname, '../version.js'), '--comprobar']).status, 0, 'ejecuta: node version.js'));
