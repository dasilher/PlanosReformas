/* ---- Obra ---- Lo que se instala sobre el plano ya medido. e.obra = lista de elementos:
   sueltos (techo o suelo): { id, tipo, nombre, x, y, w, d: 0, rot } · en pared: { id, tipo, nombre, pared, dist, w, alto }. w = 0 si es un punto; alto, desde el suelo.
   Los sueltos llevan rot, como los muebles, y se colocan con las mismas reglas. */
const GRUPOS_OBRA = { luz: ['Luz', 'lightbulb'], ele: ['Enchufes', 'plug'], agua: ['Agua', 'drop'], otro: ['Otros', 'fan'] };
// tipo: [grupo, nombre, plural, dónde va ('techo', 'suelo', 'pared' o 'linea'), altura, ancho]
const OBRA = {
  punto: ['luz', 'Punto de luz', 'Puntos de luz', 'techo'], foco: ['luz', 'Foco', 'Focos', 'techo'], led: ['luz', 'Tira LED', 'Tiras LED', 'linea'],
  aplique: ['luz', 'Aplique', 'Apliques', 'pared', 1800], espejo: ['luz', 'Espejo con luz', 'Espejos con luz', 'pared', 1000, 800], interruptor: ['luz', 'Interruptor', 'Interruptores', 'pared', 1100],
  enchufe: ['ele', 'Enchufe', 'Enchufes', 'pared', 300], tv: ['ele', 'Toma de TV y datos', 'Tomas de TV y datos', 'pared', 300], horno: ['ele', 'Toma de horno o placa', 'Tomas de horno o placa', 'pared', 500], lavadora: ['ele', 'Toma de lavadora o lavavajillas', 'Tomas de lavadora o lavavajillas', 'pared', 500], registro: ['ele', 'Caja de registro', 'Cajas de registro', 'pared', 2200], cuadro: ['ele', 'Cuadro eléctrico', 'Cuadros eléctricos', 'pared', 1500],
  sumidero: ['agua', 'Sumidero', 'Sumideros', 'suelo'], desague: ['agua', 'Desagüe', 'Desagües', 'pared', 400], agua: ['agua', 'Toma de agua', 'Tomas de agua', 'pared', 550], llave: ['agua', 'Llave de paso', 'Llaves de paso', 'pared', 600], termo: ['agua', 'Caldera o termo', 'Calderas o termos', 'pared', 1400, 450],
  extractor: ['otro', 'Extractor', 'Extractores', 'techo'], aire: ['otro', 'Aire acondicionado', 'Aires acondicionados', 'pared', 2200, 800], termostato: ['otro', 'Termostato', 'Termostatos', 'pared', 1500], 
  reja: ['otro', 'Rejilla de extracción', 'Rejillas de extracción', 'techo'], rejaP: ['otro', 'Rejilla de extracción en pared', 'Rejillas de extracción en pared', 'pared', 2300, 200], extractorP: ['otro', 'Extractor de pared', 'Extractores de pared', 'pared', 2300, 200], entrada: ['otro', 'Entrada de aire', 'Entradas de aire', 'pared', 2100, 200],
  imp: ['otro', 'Rejilla de clima', 'Rejillas de clima', 'techo'], impP: ['otro', 'Rejilla de clima en pared', 'Rejillas de clima en pared', 'pared', 2200, 400], ret: ['otro', 'Rejilla de retorno', 'Rejillas de retorno', 'techo'], retP: ['otro', 'Rejilla de retorno en pared', 'Rejillas de retorno en pared', 'pared', 2200, 400],
  maquina: ['otro', 'Máquina de conductos', 'Máquinas de conductos', 'techo'], cassette: ['otro', 'Aire de techo (cassette)', 'Aires de techo (cassette)', 'techo'], otro: ['otro', 'Otro punto', 'Otros puntos', 'suelo']
};
const obraDe = (e) => e.obra || [], enPared = (o) => OBRA[o.tipo][3] === 'pared', obraSuelta = (e) => obraDe(e).filter((o) => !enPared(o)), obraPared = (e) => obraDe(e).filter(enPared);
// En el mismo orden que el catálogo: así se numeran en el PDF
const obraEnOrden = (e) => { const l = Object.keys(OBRA); return obraDe(e).slice().sort((a, b) => l.indexOf(a.tipo) - l.indexOf(b.tipo)); };
const nuevaObra = (tipo) => ({ id: nuevoId(), tipo, nombre: OBRA[tipo][1], nota: '', nuevo: true, w: OBRA[tipo][5] || 0, ...(OBRA[tipo][3] === 'pared' ? { pared: 0, dist: 0, alto: OBRA[tipo][4] } : { x: 0, y: 0, d: 0, rot: 0 }) });
// Pone un elemento de pared en el punto más cercano al dedo
function aPared(e, o, pt) { const c = paredCercana(e, pt), l = paredes(e)[c.i].largo; o.pared = c.i; o.dist = Math.max(0, Math.min(Math.max(0, l - o.w), Math.round((c.a - o.w / 2) / 10) * 10)); return c; }
// Pone una línea de a hasta b, recta; si llega casi a la pared, se lleva hasta ella
function aLinea(e, o, a, b) {
  const k = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 0 : 1, m = a.slice(); m[k] = (a[k] + b[k]) / 2;
  o.rot = k ? 90 : 0; o.w = Math.round(Math.abs(b[k] - a[k]) / 10) * 10; o.x = Math.round(m[0]); o.y = Math.round(m[1]);
  const d = distancias(e, o); (k ? ['arriba', 'abajo'] : ['izquierda', 'derecha']).forEach((l, i) => { if (d[l] < 100) { o.w += d[l]; o[k ? 'y' : 'x'] += (i ? 1 : -1) * d[l] / 2; } });
}
// Cambia el largo de una línea sin mover su principio
function largoLinea(o, mm) { o[o.rot % 180 ? 'y' : 'x'] += (mm - o.w) / 2; o.w = mm; }
// Reparte en filas y columnas: entre ellos, el doble de lo que queda hasta la pared
function repartir(e, modelo, nx, ny) {
  const v = vertices(e), [x, y] = [0, 1].map((k) => { const l = v.map((p) => p[k]), m = Math.min(...l); return [m, Math.max(...l) - m]; }), r = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = [x[0] + x[1] * (i + .5) / nx, y[0] + y[1] * (j + .5) / ny].map((c) => Math.round(c / 10) * 10); if (dentro(e, p, -1)) r.push({ ...modelo, id: nuevoId(), x: p[0], y: p[1] }); }
  return r;
}
function avisosObra(e) {
  const r = [], ps = paredes(e), pon = (o, t) => r.push({ texto: `${o.nombre}: ${t}`, ref: o.id, grave: false });
  if (!vertices(e)) return r;
  obraDe(e).forEach((o) => {
    if (!enPared(o)) { if (!esquinas(o).every((p) => dentro(e, p))) pon(o, 'queda fuera de la estancia'); return; }
    const p = ps[o.pared]; if (!p || o.dist + o.w > p.largo) return pon(o, 'se sale de la pared');
    const hueco = ['puerta', 'ventana'].find((t) => e.huecos.some((h) => h.pared === o.pared && h.tipo === t && o.dist < h.dist + h.ancho && o.dist + Math.max(o.w, 1) > h.dist && o.alto >= piesHueco(h) && o.alto < piesHueco(h) + h.alto));
    if (hueco) return pon(o, `cae en el hueco de una ${hueco}`);
    if (o.alto >= altoLibre(e, { dist: o.dist, ancho: Math.max(o.w, 1) }, p)) pon(o, 'está más alto que el techo');
  });
  return r;
}
// [nombre, cantidad, metros] de cada cosa distinta
const VARIOS = { Conmutador: 'Conmutadores', Cruzamiento: 'Cruzamientos' };
function recuento(l) {
  const m = new Map(); l.forEach((o) => { const c = o.tipo + '|' + o.nombre + '|' + !!o.nuevo, x = m.get(c) || { o, n: 0, w: 0 }; x.n++; if (OBRA[o.tipo][3] === 'linea') x.w += o.w; m.set(c, x); });
  return [...m.values()].map((x) => ({ ...x, nombre: x.n < 2 ? x.o.nombre : VARIOS[x.o.nombre] || (x.o.nombre === OBRA[x.o.tipo][1] ? OBRA[x.o.tipo][2] : x.o.nombre) }));
}
function dondeObra(e, o) {
  if (enPared(o)) { const p = paredes(e)[o.pared]; return p ? `${p.nombre}, a ${cota(o.dist)} m de su esquina izquierda` : 'Sin pared'; }
  const d = distancias(e, o); return `A ${cota(d.izquierda)} m de la izquierda y ${cota(d.arriba)} m de arriba`;
}

/* Símbolos: tamaño fijo en el papel (r), para que se lean a cualquier escala. En pared, el muro queda en y = 0 y la estancia hacia +y.
   C círculo, L línea, R rectángulo, T letra; el último dato, si va relleno */
const SIGNOS = {
  punto: (r, w, { C, L }) => { const q = r * .7; C(0, 0, r); L(-q, -q, q, q); L(-q, q, q, -q); },
  foco: (r, w, { C }) => { C(0, 0, r * .85); C(0, 0, r * .38, 1); },
  led: (r, w, { R, C }) => { R(-w / 2, -r * .28, w, r * .56); const n = Math.max(1, Math.round(w / (r * 1.5))); for (let i = 0; i < n; i++) C(-w / 2 + w * (i + .5) / n, 0, r * .15, 1); },
  aplique: (r, w, { C, L }) => { const q = r * .6, y = r * 1.15; L(-r, 0, r, 0); L(0, 0, 0, r * .3); C(0, y, r * .85); L(-q, y - q, q, y + q); L(-q, y + q, q, y - q); },
  espejo: (r, w, { R, L }) => { R(-w / 2, 0, w, r * .5); [-.36, 0, .36].forEach((f) => L(w * f, r * .85, w * f, r * 1.5)); },
  interruptor: (r, w, { C, L }) => { C(0, r * .5, r * .45, 1); L(0, r * .5, r * .95, r * 1.9); L(r * .95, r * 1.9, r * 1.5, r * 1.5); },
  enchufe: (r, w, { L, A }) => { L(0, 0, 0, r * .6); L(-r * .95, r * .6, r * .95, r * .6); A(0, r * 1.55, r * .95); },
  tv: (r, w, { R, T }) => { R(-r * 1.05, 0, r * 2.1, r * 1.6); T(0, r * .8, 'TV'); },
  horno: (r, w, { L, A, T }) => { L(0, 0, 0, r * .6); L(-r * .95, r * .6, r * .95, r * .6); A(0, r * 1.55, r * .95); T(0, r * 1.95, 'H'); },
  lavadora: (r, w, { L, A, T }) => { L(0, 0, 0, r * .6); L(-r * .95, r * .6, r * .95, r * .6); A(0, r * 1.55, r * .95); T(0, r * 1.95, 'L'); },
  registro: (r, w, { R, L }) => { const q = r * .8; R(-q, 0, 2 * q, 2 * q); L(-q, 0, q, 2 * q); L(-q, 2 * q, q, 0); },
  cuadro: (r, w, { R, P }) => { R(-r * 1.2, 0, r * 2.4, r * 1.2); P([[-r * 1.2, 0], [r * 1.2, 0], [-r * 1.2, r * 1.2]]); },
  sumidero: (r, w, { R, C, L }) => { R(-r, -r, 2 * r, 2 * r); C(0, 0, r * .6); L(-r * .6, 0, r * .6, 0); L(0, -r * .6, 0, r * .6); },
  desague: (r, w, { C, T }) => { C(0, r, r); T(0, r, 'D'); }, agua: (r, w, { C, T }) => { C(0, r, r); T(0, r, 'A'); },
  llave: (r, w, { L, P }) => { L(0, 0, 0, r * .9); P([[-r, r * .4], [-r, r * 1.5], [0, r * .95]]); P([[r, r * .4], [r, r * 1.5], [0, r * .95]]); },
  termo: (r, w, { R, C }) => { R(-w / 2, 0, w, r * 1.8); C(0, r * .9, r * .45, 1); },
  extractor: (r, w, { R, L, C }) => { R(-r, -r, 2 * r, 2 * r); L(-r, -r, r, r); L(-r, r, r, -r); C(0, 0, r * .35, 1); },
  aire: (r, w, { R, T }) => { R(-w / 2, 0, w, r * 1.3); T(0, r * .65, 'AC'); },
  reja: (r, w, { R, L }) => { R(-r, -r, 2 * r, 2 * r); [-.45, 0, .45].forEach((f) => L(-r * .7, r * f, r * .7, r * f)); },
  rejaP: (r, w, { R, L }) => { R(-w / 2, 0, w, r * 1.2); [.4, .8].forEach((f) => L(-w * .38, r * f, w * .38, r * f)); },
  extractorP: (r, w, { R, L, C }) => { R(-w / 2, 0, w, r * 1.6); L(-w / 2, 0, w / 2, r * 1.6); L(-w / 2, r * 1.6, w / 2, 0); C(0, r * .8, r * .35, 1); },
  entrada: (r, w, { R, L, P }) => { R(-w / 2, 0, w, r * .5); L(0, r * .5, 0, r * 1.5); P([[-r * .5, r * 1.3], [r * .5, r * 1.3], [0, r * 2.1]]); },
  imp: (r, w, { R, T }) => { R(-r * 1.3, -r, 2.6 * r, 2 * r); T(0, 0, 'CL'); }, impP: (r, w, { R, T }) => { R(-w / 2, 0, w, r * 1.5); T(0, r * .75, 'CL'); },
  ret: (r, w, { R, T }) => { R(-r * 1.3, -r, 2.6 * r, 2 * r); T(0, 0, 'RT'); }, retP: (r, w, { R, T }) => { R(-w / 2, 0, w, r * 1.5); T(0, r * .75, 'RT'); },
  maquina: (r, w, { R, T }) => { R(-r * 2.2, -r * 1.3, r * 4.4, r * 2.6); T(0, 0, 'AC'); }, cassette: (r, w, { R, T }) => { R(-r * 1.5, -r * 1.5, r * 3, r * 3); R(-r, -r, 2 * r, 2 * r); T(0, 0, 'AC'); },
  termostato: (r, w, { C, T }) => { C(0, r, r); T(0, r, 'T'); },
  otro: (r, w, { P }) => { P([[0, -r], [r, 0], [0, r], [-r, 0]], 0); }
};
// k y t, como en dibujar. Devuelve los trazos y dónde ha quedado cada elemento, ya en unidades de salida
function dibujoObra(e, { k, t, sel, numeros }) {
  const s = [], sitios = [], r = t * .7, ps = paredes(e), niveles = {};
  obraEnOrden(e).map((o, i) => [o, i + 1]).sort((a, b) => b[0].w - a[0].w).forEach(([o, num]) => {
    const g = OBRA[o.tipo][0], c = !o.nuevo ? 'oya' : esFinal(e) ? 'oagua' : 'o' + g, pared = enPared(o), p = ps[o.pared], w = Math.max(o.w * k, o.w ? r * 1.6 : 0); if (pared && !p) return;
    let f, cx, cy, y0 = 0;
    if (pared) {
      const m = o.dist + o.w / 2, a = m * k - Math.max(w / 2, r * 1.25), b = m * k + Math.max(w / 2, r * 1.25), l = niveles[o.pared] ||= [];
      while (l.some((q) => q[2] === y0 && q[0] < b - .01 && a < q[1] - .01)) y0++; l.push([a, b, y0]); y0 *= r * 2.5; // si dos coinciden, uno detrás de otro
      f = (x, y) => { const h = y + y0; return [(p.p[0] + p.d[0] * m) * k - p.d[0] * x - p.n[0] * h, (p.p[1] + p.d[1] * m) * k - p.d[1] * x - p.n[1] * h]; }; [cx, cy] = f(0, r);
    } else { const q = o.rot % 180; f = (x, y) => q ? [o.x * k - y, o.y * k + x] : [o.x * k + x, o.y * k + y]; [cx, cy] = [o.x * k, o.y * k]; }
    const pon = (x, h, l) => s.push({ c: l ? c + 'L' : h ? c + 'S' : c, o: mover(x, f), m: o.id }), circ = (x, y, q) => elipse(x, y, q, q);
    if (o.id === sel) { const q = o.w ? [[-w / 2 - r * .5, pared ? 0 : -r * .8], [w / 2 + r * .5, pared ? r * 2 : r * .8]] : null; s.push({ c: 'oSel', o: mover(q ? rectangulo(q[0][0], q[0][1], q[1][0] - q[0][0], q[1][1] - q[0][1], r * .5) : circ(0, pared ? r : 0, r * 1.7), f) }); }
    if (y0) pon([['M', 0, -y0], ['L', 0, 0]], 0, 1);
    SIGNOS[o.tipo](r, w, {
      C: (x, y, q, h) => pon(circ(x, y, q), h), R: (x, y, a, b, h) => pon(rectangulo(x, y, a, b), h), P: (l, h = 1) => pon([...l.map((q, i) => [i ? 'L' : 'M', ...q]), ['Z']], h), L: (a, b, x, y) => pon([['M', a, b], ['L', x, y]], 0, 1),
      A: (x, y, q) => { const z = q * .5523; pon([['M', x - q, y], ['C', x - q, y - z, x - z, y - q, x, y - q], ['C', x + z, y - q, x + q, y - z, x + q, y]], 0, 1); },
      T: (x, y, v) => { const q = f(x, y); s.push({ c: 'nom', x: q[0], y: q[1], s: r * 1.15, g: 0, v, w: anchoTexto(v, r * 1.15) }); }
    });
    if (numeros) { const v = String(num), a = anchoTexto(v, t * .95), q = pared ? f(-r * 1.35 - (o.w ? w / 2 : 0), r * 1.7) : o.w ? f(0, -r * 1.2) : [cx + r * 1.2 + a / 2, cy - r * .9]; s.push({ c: 'tapa', o: rectangulo(q[0] - a / 2 - t * .1, q[1] - t * .42, a + t * .2, t * .84) }, { c: 'nom', x: q[0], y: q[1], s: t * .95, g: 0, v, w: a }); }
    const giro = pared ? Math.abs(p.d[1]) > .7 : o.rot % 180; sitios.push({ id: o.id, x: cx, y: cy, w: giro ? r * 2 : Math.max(w, r * 2), h: giro ? Math.max(w, r * 2) : r * 2 });
  });
  return { t: s, sitios };
}
// Un símbolo suelto, para el catálogo y la leyenda
function signo(tipo) {
  const o = { ...nuevaObra(tipo), w: { led: 130, espejo: 70, aire: 70, termo: 46 }[tipo] || 0 }, e = { forma: 'R', largo: 200, ancho: 200, alto: 2500, muro: 1, huecos: [], muebles: [], aprox: {}, obra: [o] };
  if (enPared(o)) o.dist = 100 - o.w / 2; else o.x = o.y = 100;
  return `<svg class="dib" viewBox="${enPared(o) ? '55 -10 90 60' : '30 65 140 70'}" aria-hidden="true">${enPared(o) ? '<path d="M50 0H150" stroke="#1c242d" stroke-width="4"/>' : ''}${aSVG(dibujoObra(e, { k: 1, t: 26 }).t, 7)}</svg>`;
}
