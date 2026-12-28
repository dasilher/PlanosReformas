/* ---- Por dónde van los tubos y los cables ---- De cada punto se sube recto por la pared y, por el techo, directo al sitio de donde llega.
   Si encima hay una puerta o una ventana, se sube por el lado. Los desagües van por el suelo hasta la bajante. Todo en mm */
const letraP = (i) => i < 26 ? String.fromCharCode(65 + i) : 'P' + (i + 1); // las paredes se llaman A, B, C… desde la de arriba, en el sentido del reloj
const camara = (e) => e.reforma?.techoHay === 'si' && e.reforma?.techoQ === 'si' ? numDe(e, 'techoCam', 0) : 0;
// Dónde cabe la letra de una pared: en medio de su trozo más largo sin puertas ni ventanas
function sitioLetra(e, p) {
  const c = [0, ...e.huecos.filter((h) => h.pared === p.i).sort((a, b) => a.dist - b.dist).flatMap((h) => [h.dist, h.dist + h.ancho]), p.largo]; let r = [0, 0]; for (let i = 0; i < c.length; i += 2) if (c[i + 1] - c[i] > r[1] - r[0]) r = [c[i], c[i + 1]]; return (r[0] + r[1]) / 2;
}
const largoDe = (l) => l.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]), 0);
const enP = (p, x, d = 0) => [0, 1].map((k) => p.p[k] + p.d[k] * x + p.n[k] * d);
// Alto de una pared a x de su esquina izquierda, hasta el techo de verdad
function altoEn(e, i, x) {
  const p = paredes(e)[i], l = alturas(e, p.p, p.q), n = Math.max(1, l.findIndex((q) => q[0] >= x)), [a, b] = [l[n - 1], l[n]];
  return a[1] + (b[0] - a[0] ? (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) : 0) + camara(e);
}
// Lo que baja por la pared i hasta el punto x, h: [[x, alto], ...] desde el techo
function bajada(e, i, x, h) {
  const p = paredes(e)[i], vivos = e.huecos.filter((q) => q.pared === i && destinoH(e, q) !== 'quita'), tapa = (c) => vivos.find((q) => c > q.dist - 50 && c < q.dist + q.ancho + 50 && piesHueco(q) + q.alto > h), t = tapa(x), recta = [[x, altoEn(e, i, x)], [x, h]];
  if (!t || piesHueco(t) < h) return recta;
  const c = [t.dist - 150, t.dist + t.ancho + 150].filter((c) => c > 40 && c < p.largo - 40 && !tapa(c)).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
  return c === undefined ? recta : [[c, altoEn(e, i, c)], [c, h], [x, h]];
}
// De a hasta b en línea recta; si se sale de la habitación, doblando por sus esquinas
function directo(e, a, b) {
  const v = vertices(e), ps = paredes(e), ve = (p, q) => { for (let s = 1; s < 40; s++) { const x = p[0] + (q[0] - p[0]) * s / 40, y = p[1] + (q[1] - p[1]) * s / 40; if (!dentroDe(v, x, y) && cercaDe(v, [x, y]).m > 5) return false; } return true; };
  if (v.length === 4 || ve(a, b)) return [a, b];
  const n = [a, ...v.map((p, i) => { const s = ps[(i + v.length - 1) % v.length].n, u = ps[i].n; return [0, 1].map((k) => p[k] - (s[k] + u[k]) * 60); }), b], d = n.map((_, i) => i ? Infinity : 0), de = [], hecho = new Set();
  while (hecho.size < n.length) {
    const i = d.reduce((m, x, j) => !hecho.has(j) && (m < 0 || x < d[m]) ? j : m, -1); if (d[i] === Infinity || i === n.length - 1) break; hecho.add(i);
    n.forEach((q, j) => { const m = d[i] + Math.hypot(q[0] - n[i][0], q[1] - n[i][1]); if (!hecho.has(j) && m < d[j] && ve(n[i], q)) { d[j] = m; de[j] = i; } });
  }
  if (d[n.length - 1] === Infinity) return [a, b]; const r = []; for (let i = n.length - 1; i !== undefined; i = de[i]) r.unshift(n[i]); return r;
}
// Lo que sigue en su sitio o se pone, sin lo que se quita. Si la habitación se ha encogido, dentro de ella
function quedan(e) {
  const c = cajaDe(vertices(e)), entre = (v, a, b) => Math.max(a, Math.min(b, v)); return obraEnOrden(e).filter((o) => (!enPared(o) || paredes(e)[o.pared]) && (o.nuevo || destinoL(e, o) !== 'quita')).map((o) => {
    if (!enPared(o)) return { ...o, x: entre(o.x, c[0], c[2]), y: entre(o.y, c[1], c[3]) }; const dist = entre(o.dist, 0, Math.max(0, paredes(e)[o.pared].largo - o.w)); return { ...o, dist, alto: Math.min(o.alto, altoEn(e, o.pared, dist + o.w / 2)) };
  });
}
// De dónde llega todo si no se ha marcado: por encima de la puerta
const porPuerta = (e) => { const h = e.huecos.find((q) => q.tipo === 'puerta' && destinoH(e, q) !== 'quita'); return h && paredes(e)[h.pared] ? { i: h.pared, x: h.dist + h.ancho / 2 } : { i: 0, x: 0 }; };
function aparatoDe(e, o) {
  if (o.mueble) return e.muebles.find((m) => m.id === o.mueble); const q = enPared(o) ? enP(paredes(e)[o.pared], o.dist + o.w / 2) : [o.x, o.y];
  return e.muebles.find((m) => { const b = cajaMueble(m); return tomasDe(m).length && q[0] > b.x - 200 && q[0] < b.x + b.w + 200 && q[1] > b.y - 200 && q[1] < b.y + b.d + 200; });
}
const DOBLE = ['lavabo', 'ducha', 'banera', 'bide', 'fregadero'], corto = (m, o) => (m ? m.nombre : o.nombre).replace(/ con mueble$/, '').replace(/^Plato de ducha$/, 'Ducha');
const numera = (l) => { const n = {}; l.sort((a, b) => a.i - b.i || a.x - b.x).forEach((q) => { n[q.t] = (n[q.t] || 0) + 1; q.k = q.t + n[q.t]; }); return l; }, masDiez = (mm) => Math.ceil(mm * 1.1 / 1000);
/* Agua. tomas: { t: F o C, k: código, n: qué es, i: pared, x, h, hace, baja, ruta } · des: { k, n, z: diámetro, ruta, m: hasta la bajante } · m: metros con un 10 % de más */
function aguaDe(p, e) {
  const l = quedan(e), ps = paredes(e), todo = respuestas(e).agua === 'nueva', hace = (o) => o.nuevo || todo, llaves = l.filter((o) => o.tipo === 'llave'), termo = l.find((o) => o.tipo === 'termo'), tomas = [], des = [];
  const pon = (o, t, n, x) => { const L = ps[o.pared].largo; x = Math.max(Math.min(40, L / 2), Math.min(L - 40, x)); tomas.push({ g: 'agua', t, n, i: o.pared, x, h: o.alto, hace: hace(o), baja: bajada(e, o.pared, x, o.alto) }); };
  l.forEach((o) => {
    const x = o.dist + o.w / 2, m = aparatoDe(e, o), n = corto(m, o);
    if (o.tipo === 'agua') {
      if (m && DOBLE.includes(m.tipo)) { const L = ps[o.pared].largo, c = Math.max(Math.min(115, L / 2), Math.min(L - 115, x)); pon(o, 'C', n + ', agua caliente', c - 75); pon(o, 'F', n + ', agua fría', c + 75); } // a 15 cm, la caliente a la izquierda
      else pon(o, 'F', n + (m ? ', agua fría' : ''), o.mueble && l.some((q) => q.tipo === 'desague' && q.mueble === o.mueble && Math.abs(q.alto - o.alto) < 100) ? x > 200 ? x - 150 : x + 150 : x);
    } else if (o.tipo === 'termo') pon(o, 'F', n + ', agua fría', x + 75);
    else if (o.tipo === 'desague') des.push({ g: 'des', t: 'D', n: m ? n + ', desagüe' : n, i: o.pared, x, h: o.alto, hace: hace(o), z: m?.tipo === 'inodoro' ? 110 : 40, de: enP(ps[o.pared], x) });
    else if (o.tipo === 'sumidero') des.push({ g: 'des', t: 'S', n: m ? n + ', sumidero' : n, i: 99, x: o.x, hace: hace(o), z: 50, de: [o.x, o.y] });
  });
  const pu = porPuerta(e), en = (o, x) => o ? { i: o.pared, x: x ?? o.dist + o.w / 2, h: o.alto, o } : pu, ext = (k) => { const z = deFuera(e, k); return z && { ...z, o: { tipo: k === 'termo' ? 'termo' : 'llave' } }; }, fria = (!llaves[0] && ext('fria')) || en(llaves[0]), cal = termo ? en(termo, termo.dist + termo.w / 2 - 75) : llaves[1] ? en(llaves[1]) : ext('termo') || { ...fria, x: fria.x + (fria.x + 100 < (ps[fria.i]?.largo || 0) ? 100 : -100), junto: 1, o: null };
  [fria, cal].forEach((f) => { if (f.b) return void (f.baja = null); f.pt = enP(ps[f.i], f.x); f.baja = f.h === undefined ? null : bajada(e, f.i, f.x, f.h); if (f.baja) f.pt = enP(ps[f.i], f.baja[0][0]); });
  numera(tomas).forEach((q) => { q.ruta = directo(e, enP(ps[q.i], q.baja[0][0]), (q.t === 'C' ? cal : fria).pt); });
  const bjs = bajantesDe(p, e), bj = bjs[0] || null; // cada desagüe, a la más cercana (q.bj)
  numera(des).forEach((q) => { if (!bj) return; q.bj = masCerca(bjs, q.de); const b = [q.bj.x, q.bj.y], c = dentroDe(vertices(e), ...b) ? b : cercaDe(vertices(e), b).q; q.ruta = directo(e, q.de, c); q.m = largoDe(q.ruta) + Math.abs(c[0] - b[0]) + Math.abs(c[1] - b[1]); if (c !== b) q.ruta.push(b); });
  const ha = tomas.filter((q) => q.hace), hd = des.filter((q) => q.hace), tubo = (t, f) => { const s = ha.filter((q) => q.t === t); return s.length ? masDiez(s.reduce((a, q) => a + largoDe(q.ruta) + largoDe(q.baja), 0) + (f.junto ? 0 : f.b ? f.m : f.baja ? largoDe(f.baja) : 0)) : 0; };
  return { tomas, des, fria, cal, bj, bjs, ha, hd, mF: tubo('F', fria), mC: tubo('C', cal), mD: [110, 50, 40].map((z) => [z, bj ? masDiez(hd.filter((q) => q.z === z).reduce((a, q) => a + q.m, 0)) : 0, hd.filter((q) => q.z === z).length]).filter((x) => x[2]), roza: ha.reduce((a, q) => a + largoDe(q.baja), 0) / 1000 };
}
/* Luz, enchufes y aparatos con cable. puntos: { t, k, n, i, x, h, hace, baja } en pared o { t, k, n, pt } en el techo · cab: lo que dan los cables, con sus tramos */
const LETRA_L = { punto: 'L', foco: 'L', led: 'T', aplique: 'A', espejo: 'X', interruptor: 'I', enchufe: 'E', tv: 'TV', horno: 'H', lavadora: 'W', registro: 'R', cuadro: 'Q', extractor: 'V', extractorP: 'V', aire: 'AC', maquina: 'AC', cassette: 'AC', termostato: 'TM', termo: 'TR' };
function luzDe(e) {
  const todo = respuestas(e).luz === 'nueva', l = conMeca(e, quedan(e).filter((o) => LETRA_L[o.tipo])), puntos = numera(l.map((o) => {
    const q = { g: SACA.includes(o.tipo) ? 'aire' : 'luz', t: LETRA_L[o.tipo], n: o.nombre, o, hace: o.nuevo || todo || recable(e, o), i: 99, x: o.x }; if (!enPared(o)) return { ...q, pt: [o.x, o.y] };
    const x = o.dist + o.w / 2; return { ...q, i: o.pared, x, h: o.alto, baja: bajada(e, o.pared, x, o.alto) };
  }));
  return { puntos, ha: puntos.filter((q) => q.hace), cab: cables(e, l.filter((o) => o.nuevo || todo || recable(e, o))) };
}

// Lo que se suele olvidar marcar y cambia el PDF de obra: [pantalla donde se marca, qué falta]
function olvidos(p, e) {
  if (aparte(e) || !vertices(e)) return []; const a = aguaDe(p, e), z = luzDe(e), hay = (l, ...t) => l.some((q) => t.includes(q.t)), r = [];
  if (z.ha.some((q) => LUCES.includes(q.o.tipo)) && !hay(z.puntos, 'I')) r.push(['obra', 'Hay luces y ningún interruptor. Si va fuera de la habitación, cuéntalo aparte']);
  else if (z.ha.some((q) => LUCES.includes(q.o.tipo) && !enciendeDe(e, q.o))) r.push(['obra', 'Hay una luz sin interruptor: toca un interruptor y di qué luces enciende']);
  if (lucesDe(e).length && z.ha.some((q) => q.t === 'I' && !suyas(e, q.o).length)) r.push(['obra', 'Hay un interruptor que no enciende nada: tócalo y di qué luces enciende']);
  if (z.ha.some((q) => !['R', 'Q'].includes(q.t)) && !hay(z.puntos, 'R', 'Q') && !llegaDe(e, 'cuadro').length) r.push(['obra', 'Falta el cuadro de la luz o una caja de registro: los cables se cuentan hasta encima de la puerta']);
  if (hay(a.ha, 'F') && !a.fria.o) r.push(['obra', 'Falta la llave de paso: los tubos de agua se cuentan hasta encima de la puerta']);
  else if (hay(a.ha, 'C') && !a.cal.o) r.push(['obra', 'Falta de dónde llega el agua caliente: la caldera o una segunda llave de paso']);
  if (a.hd.length && !a.bj) r.push(['limites', 'Falta la bajante: no se sabe por dónde van los desagües ni cuánto bajan']);
  return r;
}

/* ---- El planning ---- Los trabajos en orden, con su medida y el material que le toca a cada uno */
const OFICIO = ['', 'Albañil', 'Albañil', '', 'Techos', 'Albañil', 'Alicatador', 'Suelos', 'Pintor', 'Montaje'];
// Lo que se gasta por m². Son los consumos habituales: manda el envase. Van escritos en el PDF
const GASTA = { cola: 5, lamina: 1.1, placa: 1.1, tornillos: 15, pasta: .5, cinta: 1.5, pintura: .2, alisar: 1, saco: 25, escombro: 20 };
const kgJunta = (w, h, j) => (w + h) / (w * h) * 10 * j * 1.6; // kg por m², con una pieza de 1 cm de grueso
// Pasos de una estancia: { fase, of: oficio, n, c, u, ap, lleva: [[material, cantidad, unidad]] }
function pasosDe(p, e) {
  const l = partidas(e), r = [], pon = (fase, of, n, c, u, lleva = [], ap) => { if (c > 0) r.push({ fase, of, n, c, u, ap, lleva: lleva.filter((x) => x[1] > 0) }); };
  l.filter((x) => !x.compra && !x.punto && !x.tab).forEach((x) => pon(x.fase, x.fase === 3 ? /gas/.test(x.n) ? 'Gas' : 'Ventilación' : OFICIO[x.fase], x.n, x.c, x.u, x.mat || (x.m3 > .004 ? [[`Sacos de escombro de ${GASTA.escombro} litros`, Math.ceil(x.m3 * ESPONJA * 1000 / GASTA.escombro), 'ud']] : []), x.ap));
  if (aparte(e)) return r;
  const q = matTabiques(e); if (q.ws.length) { // el pladur se cierra cuando los tubos y los cables ya están dentro y probados
    pon(2, 'Pladur', 'Marcar la pared y poner la banda y los canales, abajo y arriba', q.largo / 1000, 'm', q.base); pon(2, 'Pladur', 'Montantes cada 40 cm', q.n, 'ud', q.pie); pon(2, 'Pladur', 'Placas de un lado', q.a, 'm²', q.caras[0]);
    pon(4, 'Pladur', 'Lana de roca entre los montantes', q.lana.length ? q.a : 0, 'm²', q.lana); pon(4, 'Pladur', 'Placas del otro lado, con las juntas en otro sitio', q.a, 'm²', q.caras[1]); pon(4, 'Pladur', 'Cinta y pasta en las juntas, por los dos lados', 2 * q.a, 'm²', q.juntas);
  }
  const a = aguaDe(p, e), z = luzDe(e), pts = z.ha.filter((q) => !['R', 'Q'].includes(q.t)), pared = pts.filter((q) => q.baja), meca = pared.filter((q) => ['I', 'E', 'TV', 'H', 'W', 'TM'].includes(q.t)), n = (v, uno, mas) => v.length === 1 ? uno : mas;
  pon(3, 'Fontanero', 'Desagües hasta la bajante', a.hd.length, 'ud', a.mD.map(([d, m]) => [`Tubo de desagüe de ${d} mm`, m, 'm']));
  pon(3, 'Fontanero', 'Rozas para el agua', a.roza, 'm', [], 1);
  pon(3, 'Fontanero', 'Tubos y tomas de agua', a.ha.length, 'ud', [['Tubo de agua fría de 20 mm', a.mF, 'm'], ['Tubo de agua caliente de 20 mm', a.mC, 'm'], ['Codos de salida con rosca', a.ha.length, 'ud']]);
  pon(3, 'Electricista', 'Rozas para la luz', z.cab.rozas, 'm', [], 1);
  pon(3, 'Electricista', 'Tubos y cajas de luz y enchufes', pts.length, 'ud', [['Tubo corrugado', z.cab.l.reduce((s, x) => s + x.tubo, 0), 'm'], ['Cajas de mecanismo', meca.length, 'ud']]);
  pon(3, 'Electricista', 'Pasar los cables', pts.length, 'ud', l.filter((x) => /^Cable /.test(x.n)).map((x) => [x.hilo ? `Cable ${HILOS[x.hilo][0]} de ${x.s} mm²` : x.n, x.c, 'm']));
  pon(9, 'Electricista', 'Montar los mecanismos', meca.length, 'ud', recuento(meca.map((q) => ({ ...q.o, nombre: q.t === 'I' ? mecanismo(e, q.o) : q.o.nombre, nuevo: true })).map((o) => ({ ...o, nombre: VARIOS[o.nombre] || (o.nombre === OBRA[o.tipo][1] ? OBRA[o.tipo][2] : o.nombre) }))).map((x) => [x.nombre, x.n, 'ud']));
  return r;
}
// Lo que para la obra: después de esa fase no se sigue sin esto
const PARADAS = { 1: ['Sacar el escombro y mirar cómo están los tubos y las paredes por dentro'], 3: ['Probar el agua con presión y los desagües con cubos de agua', 'Probar la luz punto a punto', 'Hacer una foto de cada pared con el metro puesto. No se tapa nada sin esto'], 5: ['Dejar secar lo que diga el envase y probar la ducha llena de agua'], 7: ['Dejar secar la cola antes de pisar y de rejuntar'] };
// Toda la obra: [fase, [paso con su estancia], paradas]
function planningDe(p, es) {
  const l = es.flatMap((e) => pasosDe(p, e).map((x) => ({ ...x, e: e.nombre })));
  const hay = (of) => l.some((x) => x.of === of); return FASES.map((f, i) => [f, l.filter((x) => x.fase === i), (l.some((x) => x.fase === i) && PARADAS[i] || []).filter((v) => /^Probar el agua/.test(v) ? hay('Fontanero') : /^Probar la luz/.test(v) ? hay('Electricista') : true)]).filter((x) => x[1].length);
}
function compraDe(plan) {
  const m = new Map(); plan.forEach(([f, l]) => l.forEach((x) => x.lleva.forEach(([n, c, u]) => { if (/^Sacos de escombro/.test(n)) f = FASES[1]; const k = n + '|' + u, q = m.get(k); if (q) q.c += c; else m.set(k, { f, n, c, u }); }))); return [...m.values()];
}
const cuanto = (c, u) => u === 'ud' ? `${Math.ceil(c)} ud` : u === 'kg' ? `~${Math.ceil(c)} kg` : u === 'l' ? `~${decimales(c, 1)} l` : `${Number.isInteger(c) ? c : decimales(c, 1)} ${u}`;
