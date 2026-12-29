/* ---- PDF de obra ---- Una hoja por trabajo, siempre igual: arriba el plano, en medio las paredes de frente con sus medidas y abajo el desglose.
   Después, una hoja por pared para colgarla en la obra y, al final, el planning en orden y la compra.
   H es lo que presta hacerPaginas: pon, t, f (trazo suelto), nueva, sitio, raya, fila, cabeza, parrafos, nota y la altura y */
const TONO = { quita: '#c4483e', fria: '#1f6fb8', cal: '#c94f26', des: '#4f7a4a', luz: '#a86f00', aire: '#24807f', nivel: '#7a4fa3', obra: '#3a5168', gris: '#8a949e' };
const colorT = (q) => !q.hace ? TONO.gris : { F: TONO.fria, C: TONO.cal, D: TONO.des, S: TONO.des, V: TONO.aire }[q.t] || TONO.luz;
// Lo que ocupa cada mueble visto de frente: [desde el suelo, hasta]
const DE_FRENTE = { lavabo: [400, 850], inodoro: [0, 780], bide: [0, 400], ducha: [0, 100], banera: [0, 550], fregadero: [0, 900], encimera: [0, 900], placa: [0, 900], lavadora: [0, 850], nevera: [0, 1850], armario: [0, 2200], radiador: [150, 750] };
const E_CROQUIS = [20, 25, 30, 40, 50, 60, 75, 100, 150, 200, 500];
// Lo que hay delante de una pared: [mueble, desde, hasta], de izquierda a derecha
function delante(e, i) {
  const p = paredes(e)[i]; return e.muebles.filter((m) => DE_FRENTE[m.tipo]).map((m) => {
    const q = esquinas(m), a = q.map((c) => (c[0] - p.p[0]) * p.d[0] + (c[1] - p.p[1]) * p.d[1]), d = q.map((c) => -((c[0] - p.p[0]) * p.n[0] + (c[1] - p.p[1]) * p.n[1])); return [m, Math.max(0, Math.min(...a)), Math.min(p.largo, Math.max(...a)), Math.min(...d)];
  }).filter((x) => Math.abs(x[3]) < 80 && x[2] - x[1] > 50);
}
function hojasObra(H, con, partes) {
  const { t, f, pon, casa } = H, B = { f: 'negrita' }, G = { c: GRISP }, D = { a: 'right' }, un = (l) => l[0].toUpperCase() + l.slice(1);
  const linea = (l, s, w = .3, d) => f(l.map((q, i) => [i ? 'L' : 'M', ...q]), { s, w, d }), caja = (x, y, w, h, o, r = 0) => f(rectangulo(x, y, w, h, r), o), aspa = (x, y, w, h, s, g) => { linea([[x, y], [x + w, y + h]], s, g); linea([[x, y + h], [x + w, y]], s, g); };
  const bola = (x, y, v, c, r = 2) => { f(elipse(x, y, r, r), { f: c }); const s = r * (v.length > 2 ? .82 : 1.08); t(x, y + s * .36, s, v, { ...B, c: '#ffffff', a: 'center' }); };
  const letra = (x, y, v, r = 2.8) => { caja(x - r, y - r, 2 * r, 2 * r, { f: TINTAP }, r * .45); t(x, y + r * .5, r * 1.4, v, { ...B, c: '#ffffff', a: 'center' }); };
  const chapa = (x, y, v, c) => { const w = Math.max(5.4, anchoPDF(v, 2.8, 'negrita') + 2.6); caja(x, y - 3.4, w, 4.6, { f: c }, 2.3); t(x + w / 2, y, 2.8, v, { ...B, c: '#ffffff', a: 'center' }); return w; };
  const casilla = (x, y) => caja(x, y - 2.7, 3, 3, { f: '#ffffff', s: GRIS, w: .28 }, .6);
  // El plano, con la letra de cada pared. pt pasa del plano al papel
  const planta = (e, x0, y0, w, h, mas = {}) => {
    let s, d; for (s of E_CROQUIS) { d = dibujar(e, { k: 1 / s, letra: 2.5, muebles: true, marcas: {}, piso: false, ...mas }); if (d.caja[2] - d.caja[0] + 14 <= w && d.caja[3] - d.caja[1] + 14 <= h) break; }
    const an = d.caja[2] - d.caja[0] + 14, al = d.caja[3] - d.caja[1] + 14, dx = x0 + (w - an) / 2 + 7 - d.caja[0], dy = y0 + 7 - d.caja[1], pt = (q) => [q[0] / s + dx, q[1] / s + dy]; pon({ k: 'p', l: d.t, x: dx, y: dy });
    const ya = []; paredes(e).forEach((p) => { if (p.largo / s < 4) return; const en = (k) => { const m = pt(enP(p, p.largo / 2, k > 0 ? e.muro : 0)); return [m[0] + p.n[0] * k, m[1] + p.n[1] * k]; }, m = [4, -3.6, 10].map(en).find((q) => !ya.some((z) => Math.hypot(z[0] - q[0], z[1] - q[1]) < 5.8)) || en(4); ya.push(m); letra(...m, letraP(p.i)); }); // en un rincón estrecho, por dentro
    return { pt, s, al, x: x0 + (w + an) / 2 };
  };
  const tubo = (pl, l, c, w = .7, d) => linea(l.map(pl.pt), c, w, d);
  const rojos = (e, pl) => e.muebles.filter((m) => seVa(destino(e, m))).forEach((m) => { const b = cajaMueble(m), [x, y] = pl.pt([b.x, b.y]), w = b.w / pl.s, h = b.d / pl.s; caja(x, y, w, h, { s: TONO.quita, w: .35 }); aspa(x, y, w, h, TONO.quita, .35); });
  /* Una pared de frente, con la esquina de arriba en x0, y0. tomas: lo que lleva; quita: en rojo lo que se va; g: tamaño de los letreros. Devuelve lo que ocupa */
  const pared = (e, i, x0, y0, s, { tomas = [], quita, g = 1 } = {}) => {
    const p = paredes(e)[i], cam = camara(e), hs = alturas(e, p.p, p.q).map(([x, h]) => [x, h + cam]), top = Math.max(...hs.map((q) => q[1])), baja = cam - masTecho(e), X = (v) => x0 + v / s, Y = (h) => y0 + 7 + (top - h) / s, suelo = [[p.largo, 0], [0, 0]], poli = (l, o) => f([...l.map((q, n) => [n ? 'L' : 'M', X(q[0]), Y(q[1])]), ['Z']], o), W = p.largo / s;
    letra(x0 + 2.6, y0 + 2.6, letraP(i), 2.6); t(x0 + 6.6, y0 + 3.8, 2.9, `${cota(p.largo)} × ${cota(top)} m`, G);
    const tira = quita && paredesDe(e, 'tirar').includes(i); poli([...hs, ...suelo], { f: tira ? '#e3aaa4' : quita ? '#ffffff' : '#fafbfc' });
    if (quita) e.reforma?.alicQ === 'quitar' && alicatadoViejo(e).filter((q) => q.pared === i).forEach((q) => { poli(q.poli, { f: '#f8e3e0' }); const c = cajaDe(q.poli); for (let v = c[0] + 250; v < c[2]; v += 250) { const h = cajaDe(recorte(q.poli, v - 1, c[1], v + 1, c[3])); linea([[X(v), Y(h[1])], [X(v), Y(h[3])]], '#e3a9a3', .12); } for (let v = c[1] + 250; v < c[3]; v += 250) { const h = cajaDe(recorte(q.poli, c[0], v - 1, c[2], v + 1)); linea([[X(h[0]), Y(v)], [X(h[2]), Y(v)]], '#e3a9a3', .12); } });
    else if (baja > 0) { poli([...hs, ...hs.slice().reverse().map(([x, h]) => [x, h - baja])], { f: '#e3e9ee' }); if (W > 22) t(X(0) + 1, Y(hs[0][1] - baja) + 2.7 * g, 2.2 * g, 'falso techo', G); }
    e.huecos.filter((h) => h.pared === i && (quita ? destinoH(e, h) !== 'nuevo' : destinoH(e, h) !== 'quita')).forEach((h) => { const y = Y(piesHueco(h) + h.alto), va = quita && seVa(destinoH(e, h)), q = [X(h.dist), y, h.ancho / s, h.alto / s]; caja(...q, { f: '#ffffff', s: va ? TONO.quita : TINTAP, w: .25 }); aspa(...q, va ? TONO.quita : '#c3ccd4', va ? .35 : .13); });
    delante(e, i).forEach(([m, a, b]) => { const d = destino(e, m), z = DE_FRENTE[m.tipo]; if (quita ? d === 'nuevo' : d === 'quita') return; const va = quita && seVa(d), q = [X(a), Y(z[1]), (b - a) / s, (z[1] - z[0]) / s]; caja(...q, { f: va ? '#ffffff' : '#eef1f4', s: va ? TONO.quita : '#b3bec8', w: va ? .35 : .2 }); if (va) aspa(...q, TONO.quita, .35); });
    tapados(e, i).forEach(([a, h, b, , cod]) => { const q = recorte([...hs, ...suelo], a, h, b, 1e6); if (q.length < 3) return; poli(q, { f: '#d5dce2', s: '#7f8b97', w: .25 }); const c = cajaDe(q); t(X((a + b) / 2), Y((c[1] + c[3]) / 2) + 1, 2.8 * g, cod, { ...B, a: 'center' }); });
    if (!quita && tomas.length) {
      linea([[X(0) - 2, Y(1000)], [X(p.largo) + 2, Y(1000)]], TONO.nivel, .3, [2, 1]); if (W > 22) t(X(p.largo) - 1, Y(1000) + 2.7 * g, 2.3 * g, 'nivel 1,00', { ...B, ...D, c: TONO.nivel });
      const bajo = (x) => altoEn(e, i, x) - Math.max(0, baja) / 2; // por dónde cruzan los tubos en el techo
      tomas.forEach((q) => { const c = colorT(q); if (q.g === 'des') return linea([[X(q.x), Y(q.h)], [X(q.x), Y(0)]], c, q.z > 100 ? 1.6 : .9, [1.8, .8]); if (q.h >= altoEn(e, i, q.x) || !q.hace) return; const l = q.baja.slice(); l[0] = [l[0][0], Math.max(q.h, bajo(l[0][0]))]; linea(l.map(([x, h]) => [X(x), Y(h)]), c, .7); if (l.length > 2) t(X(l[0][0]) + (l[0][0] < q.x ? -1 : 1), Y((l[0][1] + q.h) / 2), 2.6 * g, cota(l[0][0]), { ...B, c, ...(l[0][0] < q.x ? D : {}) }); });
      tomas.forEach((q) => bola(X(q.x), Y(q.h), q.k, colorT(q), 1.75 * g));
      tomas.forEach((q) => { // la altura, al lado; si la siguiente está igual de alta, se dice una vez
        const cer = (z, m) => Math.abs(z.h - q.h) < 150 && (z.x - q.x) * m > 0 && Math.abs(z.x - q.x) < 9 * g * s; if (tomas.some((z) => cer(z, 1) && z.h === q.h && z.g === q.g)) return;
        const der = !tomas.some((z) => cer(z, 1)) && (q.g !== 'des' || tomas.some((z) => cer(z, -1))) && X(p.largo) - X(q.x) > 10 * g; t(X(q.x) + (der ? 2.5 : -2.5) * g, Y(q.h) + (q.g === 'des' ? 1.6 : -.2) * g, 2.8 * g, cota(q.h), { ...B, ...(der ? {} : D) });
      });
      let z = -99; [...new Set(tomas.map((q) => Math.round(q.x)))].sort((a, b) => a - b).forEach((x) => { z = Math.max(X(x), z + 3 * g); linea([[X(x), Y(0) + .8], [X(x), Y(0) + 1.6], [z, Y(0) + 3]], TINTAP, .18); t(z - g, Y(0) + 3.8, 2.8 * g, cota(x), { ...B, g: 90 }); });
    }
    poli([...hs, ...suelo], { s: TINTAP, w: .45 }); linea([[X(0) - 1.5, Y(0)], [X(p.largo) + 1.5, Y(0)]], TINTAP, .9); if (tira) t(X(p.largo / 2), Y(top / 2), 3.4, 'Se tira', { ...B, a: 'center', c: '#8c1f17' });
    return { w: W, h: 7 + top / s + (tomas.length && !quita ? 5 + 7 * g : 3) };
  };
  // Varias paredes en filas, todas a la misma escala
  const filaParedes = (e, is, alto, op) => {
    const ps = paredes(e), s = E_CROQUIS.find((n) => is.every((i) => ps[i].largo / n <= 176 && (Math.max(...alturas(e, ps[i].p, ps[i].q).map((q) => q[1])) + camara(e)) / n <= alto)) || 500; let x = 17, al = 0;
    is.forEach((i) => { const w = ps[i].largo / s; if (x > 17 && x + Math.max(w, 26) > 195) { x = 17; H.y += al + 4; al = 0; } if (x === 17) H.sitio(alto + 22); al = Math.max(al, pared(e, i, x, H.y, s, op(i)).h); x += Math.max(w, 24) + 9; }); H.y += al + 4;
  };
  // Una pared de pladur por dentro: canales, montantes con su distancia a la esquina, placas de un lado y huecos
  const alzadoPladur = (w, E, x0, lana) => {
    const y0 = H.y + 3, X = (v) => x0 + v / E, Y = (v) => y0 + (w.h - v) / E, g = Math.max(.5, 48 / E), alto = (x) => cajaDe(recorte(w.poli, Math.max(0, x - 2), 0, Math.min(w.l, x + 2), 1e6))[3];
    t(x0, H.y, 3.4, w.n, B); t(x0 + anchoPDF(w.n, 3.4, 'negrita') + 2, H.y, 2.9, `${cota(w.l)} × ${cota(w.h)} m, de ${w.p} mm`, G);
    f([...w.poli.map((q, i) => [i ? 'L' : 'M', X(q[0]), Y(q[1])]), ['Z']], { f: lana ? '#fbf0d6' : '#f7f9fa', s: '#7f8b97', w: .2 });
    const xs = montantes(w), n = xs.length - 2 * w.huecos.length, pie = (x, a, b, l = -.5) => caja(Math.min(X(w.l) - g, Math.max(x0, X(x) + g * l)), Y(b), g, (b - a) / E, { f: '#5b6b8c' });
    xs.forEach((x, i) => { const h = i < n && w.huecos.find((q) => x > q[0] && x < q[2]), top = alto(x); if (h) { pie(x, 0, h[1]); pie(x, h[3], top); } else pie(x, 0, top, i < n ? -.5 : (i - n) % 2 ? 0 : -1); });
    w.huecos.forEach((q) => { caja(X(q[0]), Y(q[3]), (q[2] - q[0]) / E, (q[3] - q[1]) / E, { f: '#ffffff', s: TINTAP, w: .3 }); aspa(X(q[0]), Y(q[3]), (q[2] - q[0]) / E, (q[3] - q[1]) / E, '#c3ccd4', .13); });
    for (let v = 1200; v < w.l - 5; v += 1200) { const top = alto(v), c = [0, ...w.huecos.filter((q) => v > q[0] && v < q[2]).flatMap((q) => [q[1], q[3]]), top]; for (let i = 0; i < c.length; i += 2) if (c[i + 1] - c[i] > 5) linea([[X(v), Y(c[i])], [X(v), Y(c[i + 1])]], '#c94f26', .35, [1.6, .9]); }
    linea([[x0, Y(0) - .4], [X(w.l), Y(0) - .4]], TINTAP, .9); linea([...w.poli.filter((q) => q[1] > 0)].map((q) => [X(q[0]), Y(q[1]) + .4]), TINTAP, .9);
    let z = -99; [...new Set(xs)].sort((a, b) => a - b).forEach((x) => { if (X(x) - z < 3.2 && x < w.l) return; z = Math.max(X(x), z + 3.2); linea([[X(x), Y(0) + .4], [z, Y(0) + 2]], TINTAP, .15); t(z + 1, Y(0) + 2.6, 2.6, cota(x), { ...B, g: 90 }); });
  };
  const alzadosPladur = (ws, lana, k) => { // todas a la misma escala, en filas
    const E = E_CROQUIS.find((n) => ws.every((w) => w.l / n <= 172 && w.h / n <= 66)) || 500, an = (w) => Math.max(w.l / E, 52), al = Math.max(...ws.map((w) => w.h / E)) + 19; let x = 19;
    H.sitio(al + 6); ws.forEach((w) => { if (x > 19 && x + an(w) > 195) { x = 19; H.y += al; H.sitio(al + 6); } alzadoPladur(w, E, x, lana); x += an(w) + 9; });
    H.y += al; let q = 15; [['#5b6b8c', 'Montante'], [TINTAP, 'Canal con su banda'], ['#c94f26', `Junta de placa, de un lado${k > 1 ? ', primera capa' : ''}`], lana && ['#ecc873', 'Lana de roca']].filter(Boolean).forEach(([c, v]) => { caja(q, H.y - 2.2, 4, 2.2, { f: c }); t(q + 5.4, H.y, 2.9, v); q += anchoPDF(v, 2.9) + 11; }); t(195, H.y, 2.8, `Escala 1:${E}`, { ...G, ...D }); H.y += 6;
  };
  const titulo = (v, h = 24) => { H.sitio(h); H.y += 2; t(15, H.y, 4.2, v, B); H.y += 5; };
  // Desglose en dos columnas: [qué, cantidad, código, color]
  const desglose = (l, v = 'Desglose') => {
    l = l.filter(Boolean); if (!l.length) return; const n = Math.ceil(l.length / 2); titulo(v, n < 7 ? 12 + n * 6 : 16);
    for (let i = 0; i < n; i++) {
      const par = [l[i], l[i + n]].map((x) => x && { x, ls: partir(x[0], 80 - anchoPDF(x[1], 3.6, 'negrita') - (x[2] ? 8 : 0), 3.2) }), al = Math.max(...par.map((q) => q ? q.ls.length : 0)); H.sitio(6 + al * 4);
      par.forEach((q, c) => { if (!q) return; const x0 = 15 + c * 93, [, cu, k, col] = q.x; casilla(x0, H.y); const w = k ? chapa(x0 + 5, H.y, k, col) + 1.5 : 0; q.ls.forEach((z, j) => t(x0 + 5 + w, H.y + j * 4, 3.2, z)); t(x0 + 87, H.y, 3.6, cu, { ...B, ...D }); linea([[x0, H.y + al * 4 - 2.2], [x0 + 87, H.y + al * 4 - 2.2]], '#dfe4e9', .2); });
      H.y += al * 4 + 1.7;
    }
    H.y += 2;
  };
  const cierre = (l, c) => { // abajo del todo, lo que hay que mirar antes de seguir
    const filas = [[]]; let x = 50; l.forEach((v) => { const w = anchoPDF(v, 3.3) + 11; if (x + w > 195 && filas[filas.length - 1].length) { filas.push([]); x = 21; } filas[filas.length - 1].push([v, x]); x += w; }); const al = filas.length * 5.6 + 4.4; H.sitio(al - 2); H.y = Math.max(H.y, 279 - al);
    caja(15, H.y, 180, al, { s: c, w: .6 }, 3); t(20, H.y + 6, 3.8, 'Antes de seguir', B); filas.forEach((q, i) => q.forEach(([v, a]) => { casilla(a, H.y + 6 + i * 5.6); t(a + 4.4, H.y + 6 + i * 5.6, 3.3, v); })); H.y += al + 4;
  };
  // A la derecha del plano: leyenda y pasos. Devuelve hasta dónde llega
  const alLado = (x, y, ley, pasos, v = 'En este orden') => {
    const an = 195 - x; if (ley.length) { t(x, y, 3.8, 'Por dónde va', B); y += 5.4; ley.forEach(([c, q, d]) => { linea([[x, y - 1], [x + 10, y - 1]], c, d ? 1.2 : .9, d ? [2, .8] : 0); partir(q, an - 13, 3.2).forEach((z) => { t(x + 13, y, 3.2, z); y += 4.2; }); y += .8; }); y += 3; }
    if (pasos.length) { t(x, y, 3.8, v, B); y += 5.4; pasos.forEach((q, i) => { t(x, y, 3.2, `${i + 1}.`, B); partir(q, an - 5, 3.2).forEach((z) => { t(x + 5, y, 3.2, z); y += 4.2; }); y += .9; }); } return y;
  };
  const escala = (pl, v = '') => { t(15, H.y - 1, 2.8, `Plano a escala 1:${pl.s}`, G); if (v) t(195, H.y - 1, 2.8, v, { ...G, ...D }); H.y += 4; };
  const hoja = (e, n, nombre, quien, c) => H.nueva(nombre, { n, c, sub: `${e.nombre}. ${quien}` }, e);
  const MED = 'medidas desde la esquina izquierda y desde el suelo terminado';

  /* ---- Los trabajos de una estancia ---- [nombre, oficio, color, resumen, pinta] */
  const trabajos = (g) => {
    const r = [], fin = g.fin, ap = (e) => pendientes(e).length ? '~' : '', val = (e, l) => l.map((x) => [x.n, cantidad(x, ap(e))]), fases = (e, ...n) => partidas(e).filter((x) => n.includes(x.fase) && !x.compra && !x.punto);
    g.antes.forEach((e) => {
      const l = partidas(e).filter((x) => x.quita), m = escombro(l), rr = e.reforma || {}, pica = rr.alicQ === 'quitar' ? alicatadoViejo(e) : [], sacos = Math.ceil(m.suelto * 1000 / GASTA.escombro); if (!l.length) return;
      r.push(['Quitar y picar', 'Albañil', TONO.quita, m.suelto > .01 ? `~${decimales(m.suelto)} m³ de escombro` : `${l.length === 1 ? '1 cosa' : l.length + ' cosas'}`, e, () => {
        const y0 = H.y, tr = tramos(e).filter((q) => !tramoEntero(e, q)), pl = planta(e, 13, y0, 112, 96, { marcas: { paredes: paredesDe(e, 'tirar'), tramos: tr, quita: pica.filter((q) => !q.cosa).map((q) => q.pared), cosas: [], huecos: e.huecos.filter((h) => seVa(destinoH(e, h))) } }); rojos(e, pl);
        let y = alLado(130, y0 + 4, [], ['Cortar el agua y la luz, y comprobarlo.', mojada(e) && 'Tapar los desagües para que no caiga nada.', e.muebles.some((q) => seVa(destino(e, q))) && 'Sacar lo que se va, entero.', rr.techoQ === 'si' && rr.techoHay === 'si' && 'Quitar el falso techo.', pica.length && 'Picar el azulejo de arriba abajo.', paredesDe(e, 'tirar').length + tr.length && 'Tirar lo marcado, con el visto bueno de un técnico.', rr.sueloQ === 'quitar' && 'Levantar el suelo, lo último.'].filter(Boolean));
        if (m.suelto > .01) { y += 3; caja(130, y, 65, 19, { f: '#f8e3e0' }, 3); t(134, y + 9, 7, `~${decimales(m.suelto)} m³`, { f: 'titulo' }); t(134, y + 15, 3.1, `de escombro: ${sacos} sacos de ${GASTA.escombro} litros`); y += 22; }
        H.y = Math.max(y0 + pl.al, y) + 5; escala(pl);
        const ps = paredes(e).map((p) => p.i).filter((i) => pica.some((q) => q.pared === i) || paredesDe(e, 'tirar').includes(i) || delante(e, i).some(([q]) => seVa(destino(e, q))) || e.huecos.some((h) => h.pared === i && seVa(destinoH(e, h)))); if (ps.length) { titulo('Pared a pared: lo rojo se va', 60); filaParedes(e, ps, 40, () => ({ quita: true })); }
        desglose([...porPieza(pica).map(([n, a]) => [`Azulejo ${n}`, `${ap(e)}${m2(a)} m²`]), ...val(e, l.filter((x) => !pica.length || x.n !== 'Picar azulejo de paredes'))]);
        if (m.suelto > .01) H.nota(`Escombro calculado con ${ESPESOR.azulejo / 10} cm de grueso para el azulejo con su pasta, ${ESPESOR.suelo / 10} para el suelo, ${ESPESOR.mortero / 10} para el mortero y ${ESPESOR.techo / 10} para el falso techo. Suelto ocupa un 40 % más. No cuenta sanitarios ni muebles.`);
        cierre(['Tubos con su tapón', 'Paredes sin trozos sueltos', 'Escombro fuera'], TONO.quita);
      }]);
    });
    const e = fin || g.antes[0], a2 = fases(e, 2).concat(esFinal(e) ? partidas(e).filter((x) => x.quita) : []);
    if (a2.length) r.push(['Albañilería', 'Albañil', TONO.obra, a2.length === 1 ? '1 trabajo' : a2.length + ' trabajos', e, () => {
      const y0 = H.y, nv = esFinal(e) ? paredesDe(e, 'nuevas') : [], pl = planta(e, 13, y0, 182, 120, { marcas: { nuevas: nv, tapa: e.huecos.filter((h) => destinoH(e, h) === 'quita'), abre: e.huecos.filter((h) => destinoH(e, h) === 'nuevo') }, cotas: true }); H.y = y0 + pl.al + 5; escala(pl, 'En azul, lo nuevo'); desglose([...val(e, a2), ...a2.flatMap((x) => x.mat || []).map(([n, c, u]) => [n, cuanto(c, u)])]); cierre(['Paredes a plomo', 'Huecos a su medida', puertasNuevas(e).length && 'Premarcos a plomo y a nivel'].filter(Boolean), TONO.obra);
    }]);
    const pq = aparte(e) ? { ws: [] } : matTabiques(e); if (pq.ws.length) r.push(['Pared de pladur', 'Pladur', '#5b6b8c', `${ap(e)}${m2(pq.a * 1e6)} m²`, e, () => {
      const k = capasT(e), lana = respuestas(e).lanaN; H.y += 2; alzadosPladur(pq.ws, lana === 'si', k);
      titulo('En este orden', 50); ['Marcar la pared en el suelo, las paredes y el techo.', 'Pegar la banda acústica a los canales y a los montantes de las puntas.', 'Atornillar los canales al suelo y al techo, con un taco cada 60 cm. En las puertas, el de abajo se corta.', 'Poner los montantes, todos mirando hacia el mismo lado.', `Atornillar ${k > 1 ? 'las dos capas de placa' : 'la placa'} de un lado.`, 'Pasar tubos y cables por dentro, y probarlos. Sin eso no se cierra.', lana === 'si' && 'Meter la lana de roca entre los montantes, sin dejar huecos.', 'Cerrar el otro lado, con las juntas en otro montante.', 'Cinta y pasta en las juntas.'].filter(Boolean).forEach((v, i) => { H.sitio(5); t(15, H.y, 3.2, `${i + 1}.`, B); t(20, H.y, 3.2, v); H.y += 4.9; }); H.y += 1;
      desglose([...pq.ws.map((w) => [`${w.n}: ${cota(w.l)} × ${cota(w.h)} m, con ${montantes(w).length} montantes`, `${ap(e)}${m2(w.a * 1e6)} m²`]), ...listaTabiques(e).map(([n, c, u]) => [n, cuanto(c, u)])]);
      H.nota(`Contado con ${k > 1 ? 'dos placas' : 'una placa'} por cada lado${lana === 'si' ? ' y lana de roca' : lana === 'no' ? ' y sin aislante' : '. Falta decidir si lleva lana de roca: no está contada'}. Las placas son enteras y justas: pide alguna más por si se rompe. La banda va abajo, arriba y en las dos puntas. A partir de unos 2,80 m de alto, o para colgar mucho peso, hacen falta montantes dobles o más anchos: lo dice la tabla del fabricante.`); cierre(['Montantes a plomo', 'Refuerzos puestos', 'Tubos y cables probados'], '#5b6b8c');
    }]);
    if (!fin) return r;
    // Agua
    const ag = aguaDe(casa, e), lz = luzDe(e), va = obraEnOrden({ obra: airesDe(e) });
    if (ag.ha.length || ag.hd.length) r.push(['Agua y desagües', 'Fontanero', TONO.fria, [ag.ha.length && (ag.ha.length === 1 ? '1 toma' : ag.ha.length + ' tomas'), ag.hd.length && (ag.hd.length === 1 ? '1 desagüe' : ag.hd.length + ' desagües')].filter(Boolean).join(' y '), e, () => {
      const y0 = H.y, pl = planta(e, 13, y0, 112, 98), v = cajaDe(vertices(e)), bj = ag.bj, fuera = ag.bjs.filter((b) => !dentroDe(vertices(e), b.x, b.y)), tope = (q) => [Math.max(v[0] - 250, Math.min(v[2] + 250, q[0])), Math.max(v[1] - 250, Math.min(v[3] + 250, q[1]))];
      const nudo = (q, c) => f(elipse(...q, .85, .85), { f: c }); ag.redD.forEach((r) => { [...r.tramos].sort((a, b) => a[2] - b[2]).forEach(([a, b, z]) => tubo(pl, [a, b].map(tope), TONO.des, z > 100 ? 1.7 : 1, [1.8, .8])); r.tes.forEach((q) => nudo(pl.pt(q), TONO.des)); });
      [[ag.redF, TONO.fria, 0], [ag.redC, TONO.cal, 1.1]].forEach(([r, c, s]) => { if (!r) return; const en = (q) => pl.pt(q).map((x) => x + s); r.tramos.forEach(([a, b]) => linea([en(a), en(b)], c, .7)); r.tes.forEach((q) => nudo(en(q), c)); }); // la caliente, un poco corrida para que se vean las dos
      ag.bjs.forEach((b) => bola(...pl.pt(tope([b.x, b.y])), b.k, TONO.des, 2.5)); const pega = []; const pinta = (q, k, c) => { let b = pl.pt(q); while (pega.some((z) => Math.hypot(z[0] - b[0], z[1] - b[1]) < 3.4)) b = [b[0], b[1] + 3.5]; pega.push(b); bola(...b, k, c, 1.9); };
      [ag.fria.o && ag.ha.some((q) => q.t === 'F') && [ag.fria, 'KF', TONO.fria], ag.ha.some((q) => q.t === 'C') && (ag.cal.o) && [ag.cal, 'KC', TONO.cal]].filter(Boolean).forEach(([q, k, c]) => pinta(q.pt, k, c)); ag.des.concat(ag.tomas).forEach((q) => pinta(q.i < 99 ? enP(paredes(e)[q.i], q.x, 30) : q.de, q.k, colorT(q)));
      const lejosK = (q, k, que) => `${k} es por donde entra ${que}, a ${decimales(q.m / 1000, 1)} m de tubo de ${k === 'KF' ? 'la llave de paso' : 'el termo o la caldera'}`.replace('de el ', 'del '), llega = ag.fria.b || ag.cal.b ? [ag.fria.b ? lejosK(ag.fria, 'KF', 'la fría') : ag.fria.o ? 'KF es la llave de paso' : 'La fría entra por encima de la puerta', ag.mC && (ag.cal.b ? lejosK(ag.cal, 'KC', 'la caliente') : ag.cal.o && 'KC es la caldera, el termo o su llave')].filter(Boolean).join('. ') + '.' : ag.fria.o ? ag.cal.o?.tipo === 'termo' ? 'KF es la llave de paso y KC, la caldera o el termo.' : 'KF y KC son las llaves de paso de fría y caliente.' : ag.cal.o ? 'La fría entra por encima de la puerta. KC es la caldera o el termo.' : 'Sin llave de paso marcada: el agua entra por encima de la puerta.';
      let y = alLado(130, y0 + 4, [ag.mF && [TONO.fria, 'Fría, por el techo'], ag.mC && [TONO.cal, 'Caliente, por el techo'], bj && ag.hd.length && [TONO.des, ag.bjs.length > 1 ? 'Desagüe, por el suelo hasta la bajante más cercana' : 'Desagüe, por el suelo hasta la bajante BJ', 1]].filter(Boolean), ['Marcar el nivel a 1,00 m en todas las paredes.', ag.hd.length && 'Primero los desagües, que necesitan caída.', ag.ha.length && 'De cada toma se sube recto. Por el techo, un tubo común en ángulo recto, con una T donde sale cada ramal (los puntos gordos).', ag.mC && 'La caliente a la izquierda y la fría a la derecha, a 15 cm.'].filter(Boolean));
      if (ag.ha.length) partir(llega, 65, 3).forEach((z) => { t(130, y, 3, z, G); y += 4; }); H.y = Math.max(y0 + pl.al, y) + 5; escala(pl, fuera.map((b) => `${b.k === 'BJ' ? 'La bajante' : b.k} está a ${b.ojo ? '~' : ''}${cota(lejosDe(e, b))} m de la habitación`).join('. '));
      const is = [...new Set([...ag.tomas, ...ag.des].filter((q) => q.i < 99 && q.hace).map((q) => q.i))].sort((a, b) => a - b); if (is.length) { titulo('Pared a pared: ' + MED, 70); filaParedes(e, is, 52, (i) => ({ tomas: [...ag.des, ...ag.tomas].filter((q) => q.i === i) })); }
      if (ag.hd.length) { if (bj) desglose(ag.hd.map((q) => [`${un(q.n).replace(', desagüe', '')}: a ${q.bj.ojo ? '~' : ''}${decimales(q.m / 1000)} m${ag.bjs.length > 1 ? ' de ' + q.bj.k : ''}`, `baja ${decimales(q.m * CAIDA / 10, 1)} cm`, q.k, TONO.des]), 'Caída de los desagües hasta la bajante, a 2 cm por metro'); else { H.parrafos(['Falta marcar la bajante en los datos limitantes: sin ella no se puede dibujar por dónde van los desagües ni cuánto bajan'], { ...B, c: '#8a4b00' }); H.y += 2; } }
      const pte = ag.mD.map(([z, m, n]) => [`Tubo de desagüe de ${z} mm${n > 1 ? `, ${n} aparatos` : n ? '' : ', el común'}`, bj ? `~${m} m` : `${n} ud`, 'D', TONO.des]);
      desglose([ag.mF && ['Tubo de agua fría de 20 mm', `~${ag.mF} m`, 'F', TONO.fria], ag.mC && ['Tubo de agua caliente de 20 mm', `~${ag.mC} m`, 'C', TONO.cal], ...ag.piezas.filter((x) => x[2] === 'F').map(([n, c]) => [n, `${c} ud`]), ag.roza > .01 && ['Rozas en paredes', `~${decimales(ag.roza, 1)} m`]], 'Desglose del agua'); desglose([...pte, ...ag.piezas.filter((x) => x[2] === 'D').map(([n, c]) => [n, `${c} ud`])], 'Desglose de los desagües');
      H.nota('Los metros llevan un 10 % de más; las piezas van justas, contadas por este recorrido. Recorrido y diámetros orientativos: los confirma el fontanero.'); cierre(['Agua probada con presión', 'Un cubo por desagüe', 'Foto de cada pared'], TONO.fria);
    }]);
    // Luz
    if (lz.ha.length) r.push(['Luz y enchufes', 'Electricista', TONO.luz, lz.ha.length === 1 ? '1 punto' : lz.ha.length + ' puntos', e, () => {
      const y0 = H.y, pl = planta(e, 13, y0, 112, 98), caja0 = lz.puntos.find((q) => q.t === 'R') || lz.puntos.find((q) => q.t === 'Q'), cu0 = !lz.puntos.some((q) => q.t === 'Q') && deFuera(e, 'cuadro'), pega = [], techo = lz.puntos.filter((q) => !q.baja);
      lz.cab.l.forEach((x) => x.tramos.forEach((q) => tubo(pl, q.ruta, SACA.includes(q.o.tipo) ? TONO.aire : TONO.luz, .55)));
      lz.puntos.forEach((q) => { let b = pl.pt(q.pt || enP(paredes(e)[q.i], q.x, 30)); while (pega.some((z) => Math.hypot(z[0] - b[0], z[1] - b[1]) < 3.4)) b = [b[0], b[1] + 3.5]; pega.push(b); bola(...b, q.k, colorT(q), 1.9); });
      const y = alLado(130, y0 + 4, [[TONO.luz, 'Tubo de luz, por el techo']], ['Marcar el nivel a 1,00 m en todas las paredes.', 'De cada punto se sube recto y, por el techo, directo a donde llega.', caja0 ? `Todo llega a ${caja0.k}, ${caja0.t === 'R' ? 'la caja de registro' : 'el cuadro'}.` : cu0 ? 'Todo llega a Q, por donde se sale hacia el cuadro.' : 'Sin caja de registro marcada: todo llega por encima de la puerta.', cu0 && `El cuadro está ${lejosDe(e, { x: cu0.b[0], y: cu0.b[1] }) ? `fuera, a unos ${decimales(cu0.m / 1000, 1)} m de cable` : 'en la propia habitación'}.`, 'Los tubos bajan rectos, y así se sabe dónde no taladrar.'].filter(Boolean)); if (cu0) bola(...pl.pt(cu0.pt), 'Q', TONO.luz, 2.3); H.y = Math.max(y0 + pl.al, y) + 5; escala(pl);
      if (techo.length) desglose(techo.map((q) => { const d = distancias(e, q.o); return [`${q.n}: a ${cota(d.izquierda)} m de la izquierda y ${cota(d.arriba)} de arriba`, q.o.w ? `${cota(q.o.w)} m` : '', q.k, colorT(q)]; }), 'En el techo');
      const is = [...new Set(lz.ha.filter((q) => q.i < 99).map((q) => q.i))].sort((a, b) => a - b); if (is.length) { titulo('Pared a pared: ' + MED, 70); filaParedes(e, is, 52, (i) => ({ tomas: lz.puntos.filter((q) => q.i === i) })); }
      const gI = lz.puntos.filter((q) => q.t === 'I' && raizDe(e, q.o).id === q.o.id), k = (l) => lz.puntos.filter((q) => l.some((o) => o.id === q.o.id)).map((q) => q.k).join(', '), varios = gI.some((q) => grupoI(e, q.o).length > 1);
      if (gI.length && lucesDe(e).length) desglose(gI.map((q) => { const g = grupoI(e, q.o), s = suyas(e, q.o); return [`${k(g)}${g.length > 1 ? ` (desde ${g.length} sitios)` : ''}: ${s.length ? 'enciende ' + k(s) : 'no enciende nada todavía'}`, s.length ? `${s.length} ${s.length === 1 ? 'luz' : 'luces'}` : '']; }), 'Qué enciende cada interruptor');
      const cu = recuento(lz.ha.map((q) => q.o)); desglose([...cu.map((x) => [x.nombre, x.w ? `${x.n} ud, ${cota(x.w)} m` : `${x.n} ud`]), lz.cab.l.length && ['Tubo corrugado', `~${lz.cab.l.reduce((s, x) => s + x.tubo, 0)} m`], lz.cab.rozas > .01 && ['Rozas en paredes', `~${decimales(lz.cab.rozas, 1)} m`]]);
      if (partidas(e).some((x) => x.hilo)) { H.hilos(partidas(e)); H.nota(`Metros aproximados de hilo suelto, con un 10 % de más, con una vuelta por cada encendido.${varios ? ' Para encender desde dos sitios van dos conmutadores, con dos hilos grises entre ellos (los viajeros); por cada sitio más, un cruzamiento, al que llegan cuatro.' : ''} Las secciones son las mínimas para vivienda: el electricista confirma sección, tubo y circuitos.`); }
      cierre(['Cada cable probado', 'Foto del techo abierto', 'Foto de cada pared con el metro'], TONO.luz);
    }]);
    if (va.length) r.push(['Ventilación y clima', 'Aire', TONO.aire, va.length === 1 ? '1 elemento' : va.length + ' elementos', e, () => partes.aire(e, va)]);
    const lista = (...n) => { const l = fases(e, ...n); const mt = new Map(); l.flatMap((x) => x.mat || []).forEach(([a, c, u]) => mt.set(a, [(mt.get(a)?.[0] || 0) + c, u])); desglose([...val(e, l), ...[...mt].map(([a, [c, u]]) => [a, cuanto(c, u)])]); }, m = mediciones(e);
    if (fases(e, 4).length) r.push(['Falso techo', 'Techos', '#5a6672', `${ap(e)}${m2(m.suelo)} m²`, e, () => { partes.techo(e); lista(4); cierre(['Todo lo de encima, probado', 'Trampillas en su sitio'], '#5a6672'); }]);
    if (fases(e, 5).length) r.push(['Impermeabilizar', 'Albañil', '#6b5ea8', `${ap(e)}${decimales(fases(e, 5).reduce((s, x) => s + x.c, 0))} m²`, e, () => { const y0 = H.y, pl = planta(e, 13, y0, 112, 96); (e.reforma?.imper === 'todo' ? [] : zonaDucha(e)).forEach((q) => { const b = cajaMueble(q); caja(...pl.pt([b.x, b.y]), b.w / pl.s, b.d / pl.s, { s: '#6b5ea8', w: 1 }); }); const y = alLado(130, y0 + 4, [], ['Dejar el fondo limpio, seco y sin huecos.', 'Reforzar esquinas, tubos y sumidero con banda.', 'Cubrir el suelo y subir por la pared.', 'Esperar lo que diga el envase y probar con agua.']); H.y = Math.max(y0 + pl.al, y) + 5; escala(pl); lista(5); cierre(['Seco del todo', 'Ducha llena de agua sin que baje'], '#6b5ea8'); }]);
    const al = alicatadoNuevo(e); if (al.length) r.push(['Azulejo', 'Alicatador', '#2f6f8f', `${ap(e)}${m2(al.reduce((s, x) => s + netaDe(x), 0))} m²`, e, () => { partes.azulejo(e, al, () => desglose([...porPieza(al).map(([n, a]) => [`Azulejo ${n}`, `${ap(e)}${m2(a)} m²`]), ...juntaMat(fases(e, 6).map((x) => x.mat || [])).map(([n, c, u]) => [n, cuanto(c, u)])])); }]);
    const su = fases(e, 7); if (su.length) r.push(['Suelo', 'Suelos', '#6f5a45', `${ap(e)}${decimales(su[0].c)} m²`, e, () => partes.suelo(e, () => desglose([...val(e, su), ...su.flatMap((x) => x.mat || []).map(([n, c, u]) => [n, cuanto(c, u)])]))]);
    const re = fases(e, 8, 9); if (re.length) r.push(['Pintar, montar y rematar', 'Pintor y montaje', '#4d6b57', re.length === 1 ? '1 trabajo' : re.length + ' trabajos', e, () => { const y0 = H.y, pl = planta({ ...e, muebles: e.muebles.filter((q) => destino(e, q) !== 'quita') }, 13, y0, 182, 130, { marcas: undefined, nombres: true, piso: true }); H.y = y0 + pl.al + 5; escala(pl); lista(8, 9); cierre(['Juntas selladas', 'Todo probado', 'Limpio'], '#4d6b57'); }]);
    return r;
  };

  /* ---- La obra en una hoja ---- */
  const resumen = (g, tr) => {
    const a = g.antes[0], e = g.fin || a, av = [...new Set([...g.antes, ...(g.fin ? [g.fin] : [])].flatMap((x) => avisosReforma(casa, x)))], pd = [...new Set([...g.antes, ...(g.fin ? [g.fin] : [])].flatMap((x) => porDecidir(casa, x).map((q) => q.titulo)))], pte = [...new Set([...g.antes, e])].reduce((s, x) => s + pendientes(x).length, 0);
    H.nueva('La obra en una hoja', { n: '0', c: TINTAP, sub: `${e.nombre}. Para colgar en la entrada` }, e); const y0 = H.y;
    const uno = !a || !g.fin, an = uno ? 180 : 92, c0 = 13; let al = 0;
    if (a) { t(c0 + an / 2, y0 + 2, 3.6, 'Ahora, y en rojo lo que se va', { ...B, a: 'center' }); const pl = planta({ ...a, muebles: a.muebles.filter((q) => destino(a, q) !== 'nuevo') }, c0, y0 + 3, an, 70, { marcas: { paredes: paredesDe(a, 'tirar'), tramos: tramos(a).filter((q) => !tramoEntero(a, q)), quita: [], cosas: [], huecos: a.huecos.filter((h) => seVa(destinoH(a, h))) } }); rojos(a, pl); al = pl.al; }
    if (g.fin) { const x0 = a ? 104 : 13; t(x0 + an / 2, y0 + 2, 3.6, 'Cómo queda', { ...B, a: 'center' }); al = Math.max(al, planta({ ...e, muebles: e.muebles.filter((q) => destino(e, q) !== 'quita') }, x0, y0 + 3, an, 70, { marcas: undefined, piso: true }).al); }
    H.y = y0 + al + 8; const m = mediciones(e); t(15, H.y, 3.2, `Suelo ${m2(m.suelo)} m². Paredes sin huecos ${m2(m.netas)} m². Alto ${cota(e.alto)} m${bajaTecho(e) && typeof e.reforma?.techoB === 'number' ? `, y ${cota(e.alto + masTecho(e))} con el falso techo` : ''}.`, G); H.y += 4;
    titulo('El orden, y dónde hay que parar'); let x = 15, hay = false; const parada = (v) => { if (x > 15) { H.y += 14.5; x = 15; } const ls = partir(v, 146, 3.2); H.sitio(ls.length * 4.2 + 7); caja(15, H.y, 180, ls.length * 4.2 + 4, { s: TONO.quita, w: .4, d: [1.4, 1] }, 2.4); caja(18, H.y + 1.6, 19, 5, { f: TONO.quita }, 1.2); t(27.5, H.y + 5.2, 3.1, 'PARADA', { ...B, c: '#ffffff', a: 'center' }); ls.forEach((z, i) => t(41, H.y + 5.3 + i * 4.2, 3.2, z)); H.y += ls.length * 4.2 + 6.5; };
    tr.forEach(([n, , c, s], i) => { if (x > 140) { x = 15; H.y += 14.5; } if (x === 15) H.sitio(15); caja(x, H.y, 58.5, 12.5, { f: '#f1f4f6' }, 2.4); caja(x + 2, H.y + 2, 8.5, 8.5, { f: c }, 2); t(x + 6.25, H.y + 8, 4.8, String(i + 1), { ...B, c: '#ffffff', a: 'center' }); t(x + 13, H.y + 5.6, 3.4, recorta(n, 44, 3.4, 'negrita'), B); t(x + 13, H.y + 10, 2.9, recorta(s, 44, 2.9), G); x += 60.75;
      const inst = (q) => ['Agua y desagües', 'Luz y enchufes', 'Ventilación y clima'].includes(q); hay = hay || inst(n); if (inst(n) && !tr.slice(i + 1).some((q) => inst(q[0]))) parada(`Probar ${[tr.some((q) => q[0] === 'Agua y desagües') && 'el agua con presión y los desagües', tr.some((q) => q[0] === 'Luz y enchufes') && 'la luz', tr.some((q) => q[0] === 'Ventilación y clima') && 'el aire'].filter(Boolean).join(', ')} y hacer fotos de cada pared. No se tapa nada sin esto.`); if (n === 'Impermeabilizar') parada('Esperar a que seque lo que diga el envase y probar la ducha llena de agua.'); });
    if (x > 15) H.y += 14.5; H.y += 2;
    if (av.length || pte) { H.cabeza('Comprobar'); H.parrafos((pte ? [`${pte === 1 ? 'Queda 1 medida' : `Quedan ${pte} medidas`} sin tomar. Las cantidades con ~ son aproximadas`] : []).concat(av), { ...B, c: '#8a4b00' }); }
    if (pd.length) desglose(pd.map((v) => [v, '']), 'Falta decidir');
    H.sitio(4); H.y += 2; t(15, H.y, 3.3, 'Siempre el mismo color', B); let z = 56; [['Se quita', TONO.quita], ['Fría', TONO.fria], ['Caliente', TONO.cal], ['Desagüe', TONO.des], ['Luz', TONO.luz], ['Aire', TONO.aire], ['Ya estaba', TONO.gris]].forEach(([v, c]) => { caja(z, H.y - 2.8, 3.4, 3.4, { f: c }, .8); t(z + 4.6, H.y, 3.1, v); z += anchoPDF(v, 3.1) + 8.4; });
  };

  /* ---- Hoja para colgar en cada pared ---- */
  const porPared = (e) => {
    const ag = aguaDe(casa, e), lz = luzDe(e), todas = [...ag.des, ...ag.tomas, ...lz.puntos].filter((q) => q.i < 99);
    paredes(e).forEach((p) => {
      const l = todas.filter((q) => q.i === p.i).sort((a, b) => a.x - b.x), cosas = [...new Set(delante(e, p.i).filter(([m]) => destino(e, m) !== 'quita').map(([m]) => corto(m).toLowerCase()))]; if (!l.some((q) => q.hace)) return;
      H.de = ['Paredes', ...new Set(l.filter((q) => q.hace).map((q) => q.g === 'aire' ? 'Aire' : q.g === 'luz' ? 'Electricista' : 'Fontanero'))]; H.nueva(`Pared ${letraP(p.i)}`, { n: letraP(p.i), c: TINTAP, sub: `${e.nombre}. ${cosas.length ? `Tiene ${cosas.slice(0, 3).join(', ')}` : p.nombre}. Para colgar en la pared` }, e); const libre = Math.max(80, 186 - l.length * 7), top = Math.max(...alturas(e, p.p, p.q).map((q) => q[1])) + camara(e), s = [10, 12.5, 15, ...E_CROQUIS].find((n) => p.largo / n <= 168 && top / n <= libre) || 500, g = 1.4;
      H.y += pared(e, p.i, 15 + (180 - p.largo / s) / 2, H.y, s, { tomas: l, g }).h + 4; H.sitio(24); t(195, H.y - 1, 2.8, `Escala 1:${String(s).replace('.', ',')}`, { ...G, ...D }); titulo('Todo lo que lleva');
      const cab = () => { [[33, 'Qué es', {}], [128, 'De la izquierda', D], [160, 'Del suelo', D], [195, 'Del nivel 1,00', D]].forEach(([x, v, m]) => t(x, H.y, 3, v, { ...G, ...m })); H.y += 6; }; cab();
      l.forEach((q) => { if (H.sitio(8)) cab(); casilla(15, H.y); chapa(20, H.y, q.k, colorT(q)); t(33, H.y, 3.8, recorta(un(q.n) + (q.hace ? '' : ' (ya estaba)'), 68, 3.8)); t(128, H.y, 4, cota(q.x), { ...B, ...D }); t(160, H.y, 4, cota(q.h), { ...B, ...D }); t(195, H.y, 4, (q.h >= 1000 ? '+' : '–') + cota(Math.abs(q.h - 1000)), { ...B, ...D, c: TONO.nivel }); H.raya(H.y + 2.4, '#dfe4e9'); H.y += 7; });
      cierre(['Todo a su medida', 'Foto hecha', 'Ya se puede tapar'], TINTAP);
    });
  };

  /* ---- Todo junto ---- */
  const grupos = []; con.filter((e) => !esFinal(e)).forEach((e) => grupos.push({ antes: [e], fin: aparte(e) ? null : e }));
  con.filter(esFinal).forEach((f) => { const g = grupos.find((q) => !q.fin && f.de.includes(q.antes[0].id)); if (g) g.fin = f; else grupos.push({ antes: [], fin: f }); });
  // H.de: de quién es cada hoja, para poder sacar solo las suyas
  grupos.forEach((g) => { const tr = trabajos(g); H.de = ['Resumen']; resumen(g, tr); tr.forEach(([n, quien, c, , e, pinta], i) => { H.de = [quien]; hoja(e, String(i + 1), n, quien, c); pinta(); }); if (g.fin) porPared(g.fin); });
  // El planning: cada trabajo con su medida y lo que le toca de material
  H.de = ['Planning y compra']; const plan = planningDe(casa, con), varias = grupos.length > 1; let n = 0;
  H.nueva('Planning de la obra', { n: String.fromCharCode(8226), c: TINTAP, sub: 'En orden, con su medida y el material de cada cosa' }, con[0]); const av = avisosCasa(casa); if (av.length) { H.parrafos(av, { ...B, c: '#8a4b00' }); H.y += 4; }
  H.parrafos(['Antes de empezar: confirmar medidas y permisos, proteger lo que se queda y cortar agua, luz y gas de la zona'], {}); H.y += 2;
  plan.forEach(([fase, l, para]) => {
    H.sitio(26); H.y += 2; caja(15, H.y - 4.6, 180, 7, { f: '#e6ebf0' }, 1.6); t(18, H.y + .2, 3.9, fase, B); t(192, H.y + .2, 3, 'Medida', { ...G, ...D }); H.y += 8;
    l.forEach((x) => {
      const ls = partir(x.n, 112, 3.6, 'negrita'), quien = [varias && x.e, x.of].filter(Boolean).join('. '), ll = x.lleva.length ? partir('Lleva: ' + x.lleva.map(([a, c, u]) => `${a[0].toLowerCase() + a.slice(1)}, ${cuanto(c, u)}`).join('; '), 170, 3.1) : []; H.sitio(5 + (ls.length + ll.length) * 4.4); n++;
      casilla(15, H.y); t(24.5, H.y, 3.3, String(n), { ...G, ...D }); ls.forEach((z, i) => t(26, H.y + i * 4.4, 3.6, z, B)); t(168, H.y, 3, recorta(quien, 38, 3), { ...G, ...D }); t(195, H.y, 3.8, cantidad(x), { ...B, ...D }); H.y += (ls.length - 1) * 4.4; ll.forEach((z) => { H.y += 4.4; t(26, H.y, 3.1, z, G); }); H.raya(H.y + 2.2, '#dfe4e9'); H.y += 6.6;
    });
    para.forEach((v) => { const ls = partir(v, 146, 3.2); H.sitio(ls.length * 4.2 + 7); caja(15, H.y - 3, 180, ls.length * 4.2 + 3, { s: TONO.quita, w: .4, d: [1.4, 1] }, 2); t(18, H.y + 1.1, 3.1, 'PARADA', { ...B, c: TONO.quita }); ls.forEach((z, i) => t(36, H.y + 1.1 + i * 4.2, 3.2, z)); casilla(189, H.y + 1.1); H.y += ls.length * 4.2 + 4; }); H.y += 3;
  });
  H.parrafos(['Al acabar: sellar juntas, probar todo y limpiar'], {}); H.y += 3;
  const co = compraDe(plan); if (co.length) {
    H.nueva('La compra', { n: String.fromCharCode(8226), c: TINTAP, sub: varias ? 'Todo el material de la obra, junto' : 'Todo el material, junto' }, con[0]); FASES.forEach((q) => desglose(co.filter((x) => x.f === q).map((x) => [x.n + (x.n === 'Cemento cola' ? `, sacos de ${GASTA.saco} kg: ${Math.ceil(x.c / GASTA.saco)}` : ''), cuanto(x.c, x.u)]), q));
    H.nota(`Cuentas orientativas: ${GASTA.cola} kg de cemento cola por m², ${decimales(GASTA.pasta, 1)} de pasta de juntas de techo, ${GASTA.alisar} de pasta de alisar y ${decimales(GASTA.pintura, 1)} litros de pintura para las dos manos. La junta, con piezas de 1 cm de grueso. Placas y lámina llevan un 10 % de más; los perfiles, un 5 %. Manda lo que ponga cada envase. Los sanitarios, luces y grifos van aparte.`);
  }
}
