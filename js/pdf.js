/* Cada página es una lista de piezas en milímetros. De ella salen la vista previa (SVG) y el PDF, así son idénticos.
   t texto · r rectángulo · l línea · i imagen · p dibujo del plano */
const FUENTES = { normal: [430, 100], negrita: [640, 100], titulo: [680, 112] };
const GRISP = '#55616d', TINTAP = '#1a2129';
// La tipografía del PDF solo tiene letras latinas: lo demás (emojis) se quita
const limpio = (v) => String(v).normalize('NFC').replace(/≈/g, '~').replace(/\s+/g, ' ').replace(/[^\x20-\x7e\xa0-\xff–—‘’“”•…€]/g, '');
let regla;
function anchoPDF(v, s, f = 'normal') {
  regla = regla || document.createElement('canvas').getContext('2d');
  regla.font = `${FUENTES[f][0]} 100px Archivo`;
  return regla.measureText(limpio(v)).width * s / 100 * (f === 'titulo' ? 1.09 : 1);
}
function partir(v, ancho, s, f) {
  const r = [];
  String(v).split('\n').forEach((parrafo) => {
    let l = '';
    limpio(parrafo).split(' ').forEach((w) => {
      while (anchoPDF(w, s, f) > ancho) { let n = w.length; while (n > 1 && anchoPDF(w.slice(0, n), s, f) > ancho) n--; if (l) { r.push(l); l = ''; } r.push(w.slice(0, n)); w = w.slice(n); }
      if (l && anchoPDF(l + ' ' + w, s, f) > ancho) { r.push(l); l = w; } else l = l ? l + ' ' + w : w;
    });
    r.push(l);
  });
  return r;
}
function recorta(v, ancho, s, f) { v = limpio(v); if (anchoPDF(v, s, f) <= ancho) return v; while (v && anchoPDF(v + '…', s, f) > ancho) v = v.slice(0, -1); return v.trim() + '…'; }

async function fotoPDF(blob, w, h) {
  try { const img = await createImageBitmap(blob), q = Math.min(8, Math.max(img.width / w, img.height / h)), c = await lienzo(img, Math.round(w * q), Math.round(h * q), true); img.close(); return c.toDataURL('image/jpeg', .84); } catch (e) { return null; }
}
const ESCALAS = [20, 25, 50, 75, 100, 200, 500];
function escalaPlano(e, w = 188, h = 152, mas = {}) {
  for (const s of ESCALAS) {
    const d = dibujar(e, { k: 1 / s, letra: 2.9, cotas: true, muebles: true, nombres: true, ...mas }), an = d.caja[2] - d.caja[0], al = d.caja[3] - d.caja[1];
    if ((an <= w && al <= h) || s === 500) return { s, d, an, al };
  }
}

// solo: una estancia, para sacar nada más que lo suyo, con su plano final si lo tiene
const grupoDe = (p, e) => esFinal(e) ? [...deAhora(p, e), e] : [e, ...finalesDe(p, e)];
async function hacerPaginas(casa, aj, planning = false, solo = null) {
  const p = solo ? { ...casa, estancias: grupoDe(casa, solo) } : casa; if (solo && !idsFotos(p).includes(p.portada)) p.portada = null;
  const pags = [], color = aj.color || COLORES[0]; let o, y, titulo = '', a90; // a90: esta página da por hecho que las esquinas son rectas
  const t = (x, yy, s, v, m = {}) => o.push({ k: 't', x, y: yy, s, v: limpio(v), f: 'normal', c: TINTAP, a: 'left', ...m });
  const raya = (yy, c = '#c7cfd7', w = .25) => o.push({ k: 'l', x: 15, y: yy, x2: 195, y2: yy, c, w });
  const nueva = (v, sigue) => { o = []; o.a90 = a90; pags.push(o); titulo = v; t(15, 23, sigue ? 6 : 7.4, recorta(v + (sigue ? ' (sigue)' : ''), 125, sigue ? 6 : 7.4, 'titulo'), { f: 'titulo' }); t(195, 23, 3.4, recorta(p.nombre, 50, 3.4), { c: GRISP, a: 'right' }); raya(28, color, .4); y = 38; };
  const sitio = (h) => { if (y + h > 278) nueva(titulo, !/sigue/.test(titulo)); };
  const G = { c: GRISP }, D = { a: 'right' }, B = { f: 'negrita' };
  const logo = aj.logo && await createImageBitmap(aj.logo).then(async (i) => { const f = Math.min(1, 500 / Math.max(i.width, i.height)), c = await lienzo(i, Math.max(1, Math.round(i.width * f)), Math.max(1, Math.round(i.height * f))); return { d: c.toDataURL('image/jpeg', .92), r: i.width / i.height }; }).catch(() => null);

  // Portada
  o = []; pags.push(o);
  o.push({ k: 'r', x: 0, y: 0, w: 211, h: 298, c: color });
  const idP = p.portada || idsFotos(p)[0], fp = idP && await leer('fotos', idP), ip = fp && await fotoPDF(fp.blob, 210, 150);
  if (ip) o.push({ k: 'i', x: 0, y: 0, w: 210, h: 150, d: ip });
  const W = { c: '#ffffff' }; let yy = ip ? 175 : 110;
  partir(solo ? solo.nombre : p.nombre, 180, 14, 'titulo').slice(0, 3).forEach((l) => { t(15, yy, 14, l, { ...W, f: 'titulo' }); yy += 15; });
  t(15, yy - 4, 5.4, planning ? 'Planning de obra' : 'Planos y mediciones', W); yy += 13;
  [['Proyecto', solo && p.nombre], ['Cliente', p.cliente], ['Dirección', p.direccion], ['Fecha', fechaLarga(p.fecha)], ['Estancias', !solo && String(p.estancias.filter((e) => !esFinal(e)).length)]].filter((f) => f[1]).forEach(([a, b]) => { t(15, yy, 4, a, { c: '#dbe2e8' }); t(48, yy, 4.2, recorta(b, 147, 4.2, 'negrita'), { ...W, ...B }); yy += 7.5; });
  let xl = 15;
  if (logo) { const h = 20, w = Math.min(60, h * logo.r); o.push({ k: 'r', x: 15, y: 262, w: w + 6, h, c: '#ffffff' }, { k: 'i', x: 18, y: 262 + (h - w / logo.r * .86) / 2, w, h: w / logo.r * .86, d: logo.d }); xl = w + 27; }
  if (aj.empresa) t(xl, 271, 5, recorta(aj.empresa, 195 - xl, 5, 'negrita'), { ...W, ...B });
  if (aj.telefono) t(xl, 277.5, 3.8, aj.telefono, W);

  // Una o más páginas por estancia
  const conSuyo = (e) => !esFinal(e) || !e.vistos || conCambios(e), antes = (e) => esFinal(e) && e.vistos ? antesDe(casa, e) : null, estado = (e, x) => x.nuevo ? 'Nuevo' : esFinal(e) && !OBRA[x.tipo] && destino(e, x) === 'mueve' ? 'Se mueve' : 'Existente';
  const recta = (e) => e.forma !== 'I' || !e.diagonal || !!e.aprox.diagonal;
  if (planning) paginasReforma();
  else for (const e of p.estancias.filter(conSuyo)) {
    a90 = recta(e); nueva(e.nombre + (esFinal(e) ? ': plano final' : ''));
    const m = mediciones(e), prob = problemas(e).filter((q) => q.grave), pte = pendientes(e).length, ap = pte ? '~' : '';
    if (vertices(e) && m) {
      const { s, d, an, al } = escalaPlano(e, undefined, undefined, esFinal(e) ? { nombres: true, antes: antes(e) } : undefined);
      o.push({ k: 'p', l: d.t, x: 15 + (180 - an) / 2 - d.caja[0], y: 32 - d.caja[1] });
      y = 32 + al + 7;
      const paso = s <= 25 ? 500 : s <= 50 ? 1000 : s <= 100 ? 2000 : 5000;
      for (let i = 0; i < 4; i++) o.push({ k: 'r', x: 15 + i * paso / s, y: y - 1.5, w: paso / s, h: 1.5, c: i % 2 ? '#ffffff' : TINTA, s: TINTA, g: .2 });
      t(15, y + 4, 2.8, '0', G); t(15 + 4 * paso / s, y + 4, 2.8, 4 * paso / 1000 + ' m', { ...G, a: 'center' });
      t(195, y, 4.4, 'Escala 1:' + s, { ...B, ...D }); t(195, y + 4.4, 2.9, 'Imprimir al 100 %', { ...G, ...D });
      y += 13;
    } else { t(15, 40, 4, 'Las medidas no cuadran: no se puede dibujar el plano.', B); y = 50; }
    const av = prob.map((q) => q.texto); if (pte) av.push(`${pte === 1 ? 'Queda 1 medida' : `Quedan ${pte} medidas`} sin tomar. Las cifras con ~ son aproximadas`);
    av.forEach((v) => partir(v + '.', 180, 3.3, 'negrita').forEach((l) => { sitio(5); t(15, y, 3.3, l, { ...B, c: '#8a4b00' }); y += 5; })); if (av.length) y += 2;

    const c = (k) => (e.aprox[k] ? '~' : '') + cota(e[k]), filas = [];
    if (e.forma === 'I') filas.push(['Cuatro paredes', [e.largo, e.ancho, e.largo2, e.ancho2].map(cota).join(' · ') + ' m'], ['Diagonal', e.diagonal ? c('diagonal') + ' m' : 'Sin medir']);
    else if (e.forma === 'D') { const q = lados(e).some((k) => e.aprox[k]) ? '~' : ''; filas.push(['Medida total', q + cota(e.largo) + ' × ' + cota(e.ancho) + ' m']); }
    else filas.push(['Largo × ancho', c('largo') + ' × ' + c('ancho') + ' m']);
    if (!e.techo) filas.push(['Alto', c('alto') + ' m']);
    else filas.push(['Techo', `A ${e.techo.aguas} agua${e.techo.aguas === 2 ? 's' : ''}`], ['Altura más alta', c('alto') + ' m'], ['Altura más baja', clavesTecho(e).filter((k) => k !== 'resto').map(c).filter((v, i, l) => l.indexOf(v) === i).join(' y ') + ' m']);
    if (e.techo?.f) filas.push(['Ancho del techo inclinado', (e.aprox.techoF ? '~' : '') + cota(e.techo.f - e.techo.d) + ' m'], ['Altura del resto', c(e.techo.aguas === 2 ? 'resto' : 'alto') + ' m']);
    if (m) filas.push(...(e.techo ? [['Suelo', ap + m2(m.suelo) + ' m²'], ['Techo, siguiendo la pendiente', ap + m2(m.techo) + ' m²']] : [['Suelo y techo', ap + m2(m.suelo) + ' m²']]), ['Paredes', ap + m2(m.brutas) + ' m²'], ['Paredes sin huecos', ap + m2(m.netas) + ' m²'], ['Rodapié sin puertas', ap + ml(m.rodapie) + ' m']);
    e.huecos.forEach((h) => filas.push([nombreHueco(h) + ', ancho × alto', (e.aprox[h.id + '.ancho'] || e.aprox[h.id + '.alto'] ? '~' : '') + cota(h.ancho) + ' × ' + cota(h.alto) + ' m'], ...(h.tipo === 'ventana' ? [['Ventana, antepecho', (e.aprox[h.id + '.antepecho'] ? '~' : '') + cota(piesHueco(h)) + ' m']] : [])));
    // Medidas y muebles, en dos columnas que bajan juntas y saltan de página si hace falta
    for (let i = 0; i < Math.max(filas.length, e.muebles.length); i++) {
      sitio(6);
      if (filas[i]) { t(15, y, 3.3, filas[i][0], G); t(88, y, 3.5, filas[i][1], { ...B, ...D }); }
      const f = e.muebles[i];
      if (f) { t(98, y, 3.3, recorta(f.nombre, 40, 3.3)); t(163, y, 3.3, cota(f.w) + ' × ' + cota(f.d), D); o.push({ k: 'r', x: 172, y: y - 2.6, w: 3.2, h: 3.2, c: enAzul(e, f) ? '#dcedfb' : '#ffffff', s: enAzul(e, f) ? '#1c5f9e' : GRIS, g: .25 }); t(195, y, 3.3, estado(e, f), D); }
      y += 6;
    }
    if (e.techo && m) { // el techo, visto de lado
      const queda = 278 - y - 14, max = queda > 38 ? Math.min(70, queda) : 70; // antes se reduce que gastar otra página
      let d, es, al; for (es of ESCALAS) { d = seccion(e, { k: 1 / es, letra: 2.9 }); al = d.caja[3] - d.caja[1]; if (d.caja[2] - d.caja[0] <= 180 && al <= max) break; }
      y += 4; sitio(al + 10); t(15, y, 3.5, 'Techo visto de lado' + (e.techo.f ? ', en la parte inclinada' : ''), B); t(195, y, 3.3, 'Escala 1:' + es, { ...G, ...D }); y += 5; o.push({ k: 'p', l: d.t, x: 15 + (180 - d.caja[2] + d.caja[0]) / 2 - d.caja[0], y: y - d.caja[1] }); y += al + 6;
    }
    if (e.nota.trim()) { y += 3; const ls = partir(e.nota.trim(), 180, 3.5); sitio(14); t(15, y, 3.5, 'Notas', B); y += 5.5; ls.forEach((l) => { sitio(5); t(15, y, 3.5, l); y += 4.9; }); }
    y += 1;
    // Fotos: dos por fila si son pocas, tres si son más
    const col = e.fotos.length > 2 ? 3 : 2, fw = (180 - (col - 1) * 5) / col;
    for (let i = 0; i < e.fotos.length; i += col) {
      const fila = e.fotos.slice(i, i + col), notas = fila.map((f) => f.nota.trim() ? partir(f.nota.trim(), fw, 3).slice(0, 4) : []), al = Math.max(...notas.map((n) => n.length)) * 4.2;
      let fh = fw * .75; const queda = 276 - y - al - (al ? 2 : 0);
      let an = fw; // si falta poco sitio, se encogen antes que gastar otra página
      if (queda < fh) { if (queda >= 36) { fh = queda; an = fh / .75; } else { nueva(e.nombre, true); y = 34; } }
      for (let j = 0; j < fila.length; j++) {
        const f = await leer('fotos', fila[j].id), d = f && await fotoPDF(f.blob, an, fh), x = 15 + j * (fw + 5);
        if (d) o.push({ k: 'i', x, y, w: an, h: fh, d });
        notas[j].forEach((l, n) => t(x, y + fh + 4.4 + n * 4.2, 3, l, G));
      }
      y += fh + al + 6;
    }
  }

  // La obra de cada estancia, en su propia página
  for (const e of planning ? [] : p.estancias.filter(conSuyo)) puntos(e);
  function puntos(e) {
    if (planning && aparte(e)) e = { ...e, obra: obraDe(e).filter((o) => !o.nuevo) }; // lo nuevo va en el plano final
    if (!obraDe(e).length || !vertices(e)) return;
    a90 = recta(e); nueva(e.nombre + (planning ? aparte(e) ? ': luz y agua de ahora' : esFinal(e) ? ': luz y agua, cómo queda' : ': luz y agua' : esFinal(e) ? ': luz y agua, cómo queda' : ': luz y agua')); const l = obraEnOrden(e), { s, d, an, al } = escalaPlano(e, 188, 140, { nombres: false, obra: true, numeros: true, antes: antes(e) });
    o.push({ k: 'p', l: d.t, x: 15 + (180 - an) / 2 - d.caja[0], y: 32 - d.caja[1] }); y = 32 + al + 8;
    t(15, y, 3.1, 'Las distancias van al centro de cada punto o al borde de lo que tiene ancho. La altura, desde el suelo.', G); t(195, y, 4.4, 'Escala 1:' + s, { ...B, ...D }); t(195, y + 4.4, 2.9, 'Imprimir al 100 %', { ...G, ...D }); y += 11;
    const pte = pendientes(e).length; avisosObra(e).map((q) => q.texto).concat(pte ? [`${pte === 1 ? 'Queda 1 medida' : `Quedan ${pte} medidas`} de la estancia sin tomar: los sitios pueden cambiar`] : []).forEach((v) => partir(v + '.', 180, 3.3, 'negrita').forEach((q) => { sitio(5); t(15, y, 3.3, q, { ...B, c: '#8a4b00' }); y += 5; }));
    const cab = () => { [[15, 'N.º'], [25, 'Elemento'], [78, 'Dónde']].forEach(([x, v]) => t(x, y, 3.1, v, G)); t(174, y, 3.1, 'Altura, m', { ...G, ...D }); t(195, y, 3.1, 'Estado', { ...G, ...D }); raya(y + 2.4); y += 7; }; y += 2; cab();
    l.forEach((q, i) => {
      const nota = q.nota.trim() ? partir(q.nota.trim(), 165, 3.1) : [], n = pags.length; sitio(7 + nota.length * 4.4); if (pags.length > n) cab();
      t(15, y, 3.4, String(i + 1), B); t(25, y, 3.4, recorta(q.nombre + (q.w ? ` de ${cota(q.w)} m` : ''), 51, 3.4)); t(78, y, 3.1, recorta(dondeObra(e, q), 78, 3.1)); t(174, y, 3.4, enPared(q) ? cota(q.alto) : OBRA[q.tipo][3] === 'suelo' ? 'Suelo' : 'Techo', D); t(195, y, 3.4, q.nuevo ? 'Nuevo' : 'Existente', D);
      nota.forEach((v) => { y += 4.4; t(25, y, 3.1, v, G); }); raya(y + 2.4, '#e3e8ec'); y += 6.6;
    });
  }

  // Resumen
  if (!planning) resumen();
  function resumen() {
  a90 = p.estancias.some(recta); nueva('Resumen'); titulo = 'Resumen';
  const X = [112, 140, 170, 195], cols = ['suelo', 'brutas', 'netas', 'rodapie'], sum = [0, 0, 0, 0];
  t(15, y, 3.1, 'Estancia', G); ['Suelo, m²', 'Paredes, m²', 'Sin huecos, m²', 'Rodapié, m'].forEach((v, i) => t(X[i], y, 3.1, v, { ...G, ...D })); raya(y + 4); y += 12;
  let duda = false; const fin = p.estancias.filter((e) => esFinal(e) && conSuyo(e));
  const linea = (e, suma) => {
    sitio(12); const m = mediciones(e), q = pendientes(e).length ? '~' : ''; duda = duda || (suma && !!q);
    t(15, y, 4, recorta(e.nombre, 78, 4)); cols.forEach((k, i) => { const v = m ? (k === 'rodapie' ? ml(m[k]) : m2(m[k])) : null; if (v && suma) sum[i] += Number(v.replace(',', '.')); t(X[i], y, 4, v ? q + v : '-', D); }); raya(y + 4); y += 11;
  };
  p.estancias.filter((e) => !esFinal(e)).forEach((e) => linea(e, true));
  if (!solo) { sitio(20); t(15, y + 1, 4.6, 'Total', B); sum.forEach((v, i) => t(X[i], y + 1, 4.6, (duda ? '~' : '') + decimales(v), { ...B, ...D })); raya(y + 6, color, .4); y += 13; }
  if (fin.length) { sitio(20); y += 4; t(15, y, 4.6, 'Cómo queda después de la reforma', B); y += 9; fin.forEach((e) => linea(e)); y += 2; }
  const inc = p.estancias.filter((e) => e.techo && mediciones(e)).map((e) => `${e.nombre}, ${pendientes(e).length ? '~' : ''}${m2(mediciones(e).techo)} m²`);
  partir(`El techo mide lo mismo que el suelo${inc.length ? ', salvo los inclinados: ' + inc.join('; ') : ''}. El rodapié descuenta puertas y pasos.`, 180, 3.1).forEach((l) => { sitio(6); t(15, y, 3.1, l, G); y += 4.6; }); y += 11.4;
  const mu = p.estancias.flatMap((e) => e.muebles.filter((m) => !e.vistos || enAzul(e, m)).map((m) => [m, e.nombre, estado(e, m)]));
  if (mu.length) {
    sitio(20); t(15, y, 5.2, 'Muebles y elementos', B); y += 10;
    mu.forEach(([m, n, es]) => { sitio(8); t(15, y, 3.6, recorta(m.nombre, 58, 3.6)); t(78, y, 3.6, recorta(n, 48, 3.6), G); t(158, y, 3.6, cota(m.w) + ' × ' + cota(m.d) + ' m', D); t(195, y, 3.6, es, D); raya(y + 2.8); y += 7.6; });
  }
  const ob = recuento(p.estancias.flatMap((e) => obraEnOrden(e).filter((o) => aparte(e) ? !o.nuevo : !e.vistos || o.nuevo))).sort((a, b) => Object.keys(OBRA).indexOf(a.o.tipo) - Object.keys(OBRA).indexOf(b.o.tipo));
  if (ob.length) {
    y += 8; sitio(26); t(15, y, 5.2, 'Luz, agua y otros', B); y += 10;
    ob.forEach((x) => { sitio(8); t(15, y, 3.6, recorta(x.nombre, 90, 3.6)); t(158, y, 3.6, x.n + (x.w ? ` (${cota(x.w)} m)` : ''), D); t(195, y, 3.6, x.o.nuevo ? 'Nuevo' : 'Existente', D); raya(y + 2.8); y += 7.6; });
  }
  }
  // Planning: qué se quita y qué se pone en cada estancia, y el orden de los trabajos
  function paginasReforma() {
    const naranja = { ...B, c: '#8a4b00' }, parrafos = (l, m) => l.forEach((v) => partir(/[?.]$/.test(v) ? v : v + '.', 176, 3.3, m && m.f).forEach((q, i) => { sitio(5); if (!i) o.push({ k: 'r', x: 15, y: y - 1.9, w: 1.3, h: 1.3, c: m && m.c || GRIS }); t(19, y, 3.3, q, m); y += 5; }));
    const cabeza = (v) => { if (y > 42) y += 4; sitio(24); t(15, y, 4.6, v, B); y += 3; raya(y); y += 6; }, fila = (a, b, m = {}) => { const ls = partir(a, 138, 3.6); sitio(3 + ls.length * 4.6); ls.forEach((q, i) => { t(15, y + i * 4.6, 3.6, q, m); }); t(195, y, 3.8, b, { ...B, ...D }); y += (ls.length - 1) * 4.6; raya(y + 2.4, '#e3e8ec'); y += 6.8; };
    // Metros de cable de cada color, por lo que alimentan
    const COLOR = { negro: ['Negro', 'fase', '#1a2129'], marron: ['Marrón', 'vuelta', '#7a4a24'], azul: ['Azul', 'neutro', '#2272c3'], tierra: ['Verde y amarillo', 'tierra', '#3d9142'] };
    const tablaHilos = (l) => {
      const h = l.filter((x) => x.hilo); if (!h.length) return; const s = [...new Set(h.map((x) => x.s))].sort((a, b) => parseFloat(a.replace(',', '.')) - parseFloat(b.replace(',', '.'))), X = [106, 132, 156, 195];
      cabeza('Metros de cable por color'); sitio(14 + s.length * 7); t(15, y + 4, 3.1, 'Sección y para qué', G);
      Object.values(COLOR).forEach(([a, b, c], i) => { const w = anchoPDF(a, 3.3, 'negrita'), z = X[i] - w - 6.4; o.push({ k: 'r', x: z, y: y - 2.2, w: 5, h: 2.2, c }); if (b === 'tierra') o.push({ k: 'r', x: z + 1.7, y: y - 2.2, w: 1.6, h: 2.2, c: '#f2cf2e' }); t(X[i], y, 3.3, a, { ...B, ...D }); t(X[i], y + 4, 3.1, b, { ...G, ...D }); }); raya(y + 6.4); y += 11;
      s.forEach((q) => { const g = h.filter((x) => x.s === q); t(15, y, 3.6, `${q} mm²: ${g[0].uso}`); Object.keys(COLOR).forEach((k, i) => { const m = g.filter((x) => x.hilo === k).reduce((a, x) => a + x.c, 0); t(X[i], y, 3.8, m ? `~${m} m` : '–', { ...(m ? B : G), ...D }); }); raya(y + 2.4, '#e3e8ec'); y += 7; }); y += 3;
    };
    const plano = (e, marcas, txt, h = 105) => { const { s, d, an, al } = escalaPlano(e, 188, h, { nombres: false, marcas, ...(marcas.aire ? { obra: true, numeros: true, piso: false } : {}), antes: antes(e) }); o.push({ k: 'p', l: d.t, x: 15 + (180 - an) / 2 - d.caja[0], y: 32 - d.caja[1] }); y = 32 + al + 8; txt.filter((x) => x[2]).forEach(([c, v], i) => { o.push({ k: 'r', x: 15 + i * 52, y: y - 2.5, w: 5, h: 2.5, c }); t(22 + i * 52, y, 3.1, v, G); }); t(195, y, 4.4, 'Escala 1:' + s, { ...B, ...D }); t(195, y + 4.4, 2.9, 'Imprimir al 100 %', { ...G, ...D }); y += 13; };
    const con = p.estancias.filter((e) => (esFinal(e) && e.vistos ? conCambios(e) : conReforma(e) || obraDe(e).some((o) => o.nuevo)) && mediciones(e)), todas = con.flatMap(partidas);
    con.forEach((e) => {
      a90 = recta(e); const l = partidas(e), r = e.reforma || {}, ap = pendientes(e).length ? '~' : '', quita = l.filter((x) => x.quita && !esFinal(e)), pone = l.filter((x) => !x.quita || esFinal(e)), tirar = paredesDe(e, 'tirar'), idx = (f) => f.map((s) => s.pared), val = (x) => cantidad(x, ap), fin = esFinal(e), nv = fin ? paredesDe(e, 'nuevas') : [];
      const av = avisosReforma(casa, e), pd = porDecidir(casa, e).map((q) => q.titulo), pte = pendientes(e).length;
      // 1. Quitar
      nueva(e.nombre + (fin ? ': cómo queda' : ': qué se quita'));
      if (fin) plano(e, { nuevas: nv, abre: e.huecos.filter((h) => destinoH(e, h) === 'nuevo') }, [['#dcedfb', 'Nuevo o cambiado de sitio', e.muebles.some((m) => enAzul(e, m))], ['#7fa9cf', 'Pared nueva', nv.length]]);
      else plano(e, { paredes: tirar, tramos: tramos(e).filter((t) => !tramoEntero(e, t)), quita: r.alicQ === 'quitar' ? idx(alicatadoViejo(e)) : [], cosas: e.muebles.filter((m) => seVa(destino(e, m))), huecos: e.huecos.filter((h) => seVa(destinoH(e, h))) }, [['#c4483e', 'Azulejo que se pica', r.alicQ === 'quitar'], ['#e3aaa4', 'Pared que se tira', tirar.length || tramos(e).length]]);
      if (quita.length) {
        cabeza('Demoler y retirar'); quita.forEach((x) => fila(x.n, val(x))); const m = escombro(l);
        if (m.sitio > .01) { y += 1; fila('Escombro aproximado, ya suelto', `~${decimales(m.suelto)} m³`, B); partir(`Calculado con ${ESPESOR.azulejo / 10} cm de grueso para el azulejo con su pasta, ${ESPESOR.suelo / 10} para el suelo, ${ESPESOR.mortero / 10} para el mortero y ${ESPESOR.techo / 10} para el falso techo, y contando que suelto ocupa un 40 % más. No incluye sanitarios ni muebles.`, 180, 3).forEach((q) => { sitio(5); t(15, y, 3, q, G); y += 4.4; }); y += 3; }
      } else if (fin) { const m = mediciones(e); cabeza('Medidas'); [['Suelo', m.suelo], ['Techo', m.techo], ['Paredes sin huecos', m.netas]].forEach(([a, b]) => fila(a, `${ap}${m2(b)} m²`)); fila('Alto', `${e.aprox.alto ? '~' : ''}${cota(e.alto)} m`); if (bajaTecho(e) && typeof r.techoB === 'number') fila('Alto con el falso techo', `${e.aprox.alto ? '~' : ''}${cota(e.alto + masTecho(e))} m`); y += 4; }
      else { t(15, y, 3.8, pd.length > 2 ? 'Todavía nada: faltan preguntas por contestar.' : conReforma(e) ? 'No se quita nada.' : 'Sin contestar las preguntas de la obra.', B); y += 8; }
      if (av.length || pte) { cabeza('Comprobar'); parrafos((pte ? [`${pte === 1 ? 'Queda 1 medida' : `Quedan ${pte} medidas`} de la estancia sin tomar. Las cantidades con ~ son aproximadas`] : []).concat(av), naranja); y += 4; }
      if (pd.length && conReforma(e)) { cabeza('Por decidir'); parrafos(pd, {}); y += 4; }
      // 2. Dónde van la luz, el agua y los sumideros
      puntos(e);
      // 3. Poner
      const al = alicatadoNuevo(e), nuevoS = ponSuelo(e) && (r.sueloN === 'baldosa' || conLama(r.sueloN)), jt = juntaDe(e), dc = (v) => String(v).replace('.', ','), hilo = pone.some((x) => /^Cable/.test(x.n)); if (!pone.length) return;
      nueva(e.nombre + ': qué se pone');
      plano(e, { pone: idx(al), tapa: e.huecos.filter((h) => destinoH(e, h) === 'quita'), abre: e.huecos.filter((h) => destinoH(e, h) === 'nuevo'), paredes: tirar, nuevas: nv }, [['#2f78b7', 'Pared que se alicata', al.length], ['#7fa9cf', 'Hueco que se tapa', e.huecos.some((h) => destinoH(e, h) === 'quita')], ['#e3aaa4', 'Pared que ya no está', tirar.length], ['#7fa9cf', 'Pared nueva', nv.length]], 90);
      let fase = -1; pone.filter((x) => !x.hilo).forEach((x) => { if (x.fase !== fase) { fase = x.fase; cabeza(FASES[fase]); } fila(x.n, val(x)); }); y += 4; tablaHilos(pone);
      if (hilo) partir('Cables aproximados: metros de hilo suelto de cada color, desde el registro, el cuadro o la puerta, por el techo y bajando por la pared, con un 10 % de más. El negro lleva la fase, el azul el neutro y el verde y amarillo la tierra. El marrón es la vuelta del interruptor a la luz, contando todas las luces en un solo encendido: con varios encendidos o conmutados hace falta más. Las secciones son las mínimas para vivienda: el electricista confirma sección, tubo y circuitos.', 180, 3).forEach((q) => { sitio(5); t(15, y, 3, q, G); y += 4.4; });
      // 4. Formatos y despiece
      const tabla = (lista, elegido, suelo) => {
        const X = [98, 128, 162, 195]; const cab = () => { t(15, y, 3.1, 'Formato', G); ['Desperdicio', 'Piezas', 'Pedir', 'Corte menor'].forEach((v, i) => t(X[i], y, 3.1, v, { ...G, ...D })); raya(y + 2.4); y += 6.6; };
        const pinta = (x) => { const n = pags.length; sitio(7); if (pags.length > n) cab(); const w = x.f === elegido ? B : {}; if (x.f === elegido) o.push({ k: 'r', x: 13, y: y - 4.2, w: 184, h: 6.4, c: '#e1e8ef' }); t(15, y, 3.5, nombreFormato(x.f, suelo).replace(/ en (vertical|horizontal)$/, '').replace(/, con el lado.*/, '') + (x.f === elegido ? ', el elegido' : x.mia ? ', medida propia' : ''), w); [porciento(x.merma), x.piezas, x.pedir, x.tira ? decimales(x.tira / 10, 1) + ' cm' : 'Sin cortes'].forEach((v, i) => t(X[i], y, 3.5, String(v), { ...w, ...D })); y += 6.4; };
        cab(); ['c', 'v', 'h'].forEach((k) => { const g = lista.filter((x) => tipoFormato([x.w, x.h]) === k).slice(0, 4), el = lista.find((x) => x.f === elegido && tipoFormato([x.w, x.h]) === k); [lista.find((x) => x.mia && tipoFormato([x.w, x.h]) === k), el].forEach((x) => { if (x && !g.includes(x)) { if (g.length > 3) g.splice(g.findLastIndex((z) => !z.mia), 1); g.push(x); } }); if (!g.length) return; sitio(16); t(15, y, 3.3, (suelo ? TIPOS_S : TIPOS_F)[k], B); y += 6; g.forEach(pinta); y += 2; });
      }, nota = (v) => { partir(v, 180, 3).forEach((q) => { sitio(5); t(15, y, 3, q, G); y += 4.4; }); y += 3; };
      if (al.length) {
        const f = partesF(r.formato), mia = propia(e), lista = compara(al, 't', false, mia, { j: jt }); nueva(e.nombre + ': azulejo'); t(15, y, 4.6, `${ap}${m2(al.reduce((s, x) => s + netaDe(x), 0))} m² de azulejo en ${al.length === 1 ? '1 pared' : al.length + ' paredes'}`, B); y += 8;
        mejores(compara(al, r.tamano, false, mia, { j: jt })).forEach((x, i) => { if (!i) { t(15, y, 3.5, r.tamano && r.tamano !== NOSE && r.tamano !== 't' ? 'Los que menos desperdician, en el tamaño que gusta:' : 'Los que menos desperdician:'); y += 5.6; } t(19, y, 3.5, `${TIPOS_F[tipoFormato([x.w, x.h])]}: ${nombreFormato(x.f).replace(/ en (vertical|horizontal)$/, '')}, ${porciento(x.merma)}`); y += 5.4; }); y += 5;
        tabla(lista, r.formato);
        nota('Contado pieza a pieza con las medidas de cada pared, a junta seguida de ' + dc(jt) + ' mm, empezando por la esquina izquierda y desde el suelo, y aprovechando los recortes sin girarlos. «Pedir» suma un margen para roturas: un 5 % sobre las piezas y nunca menos de un 10 % sobre los metros. En espiga, en diagonal o casando dibujo hace falta más. Confirma la medida real y las piezas por caja con el fabricante.');
        if (f) alzados(e, al, f);
      }
      if (enTecho(e)) {
        nueva(e.nombre + ': falso techo'); plano(e, { rieles: true }, [['#5c7f9e', `Rieles cada ${rielesCada(e) / 10} cm`, true], ['#b87400', 'Foso, que queda más alto', fososDe(e).length]]);
        fila('Placa', humeda(e) ? 'De yeso laminado, para humedad (H1)' : 'De yeso laminado, normal'); fila('Separación entre rieles', rielesCada(e) / 10 + ' cm'); if (typeof r.techoB === 'number') fila('Baja', cota(r.techoB) + ' m'); if (vigasDe(e).length && typeof r.vigaD === 'number') fila('La viga baja', cota(r.vigaD) + ' m');
        fososDe(e).forEach((f, i) => fila(`Foso ${i + 1}`, `${cota(f.w)} × ${cota(f.d)} m, sube ${cota(f.sube)} m`)); if (metrosOscuro(e)) fila('Oscuro con luz', `${r.oscuro === 'led' ? 'En las tiras LED' : 'Por todo el borde'}, ${decimales(metrosOscuro(e) / 1000, 1)} m`); y += 4;
        nota('Separación orientativa para placa de 12,5 o 13 mm. Manda la ficha del fabricante de la placa que se compre, sobre todo con más de una placa o con aislante encima.');
      }
      const va = obraEnOrden({ obra: airesDe(e) }); if (va.length) {
        nueva(e.nombre + ': ventilación y clima'); plano({ ...e, obra: va }, { aire: true }, []);
        va.forEach((o, i) => fila(`${i + 1}. ${o.nombre}. ${dondeObra(e, o)}`, enPared(o) ? `A ${cota(o.alto)} m` : 'En el techo')); y += 4;
        if (airesDe(e, SACA).length) nota(`Extracción (CTE DB-HS 3): a menos de 20 cm del techo y a más de 10 cm de un rincón. Al menos ${CAUDAL} litros por segundo y ${REJILLA} cm² libres de rejilla, que vale para una vivienda de cualquier número de dormitorios. El tubo sale al exterior por su conducto.${e.tipo === 'cocina' ? ' La campana va aparte, con su propio tubo y 50 litros por segundo, sin juntarse con este.' : ''}`);
        if (airesDe(e, ['entrada']).length || !humedoHS(e) && hayVentana(e)) nota('El aire entra por dormitorios y salón y sale por baños y cocina: las puertas necesitan una rendija por debajo o una rejilla. La DC-09 (artículo 13) pide que se pueda abrir al menos un tercio de la superficie de ventana exigida.');
        if (airesDe(e, T_CLIMA).length) nota('El aire acondicionado necesita su propia línea de luz, y un desagüe con caída para el agua que suelta. La potencia, los tubos y el sitio de la máquina de fuera los calcula el instalador. Antes de ponerla en fachada, mirar las normas de la comunidad y del ayuntamiento.');
      }
      if (nuevoS) { const s = sueloDe(e, true); nueva(e.nombre + (r.sueloN === 'baldosa' ? ': baldosa del suelo' : ': suelo')); const cs = colocacion(e), js = juntaDe(e, true), op = { j: js, t: trabada(e) }, un = cs && despiece([s], cs.w, cs.h, cs); if (cs) plano(e, {}, []); t(15, y, 4.6, `${ap}${m2(netaDe(s))} m² de suelo`, B); y += 9;
        if (cs) { fila('Medida', nombreFormato(r.sueloF, true)); fila('Junta', js ? dc(js) + ' mm' : 'Sin junta'); fila('Desperdicio, colocado como en el plano', porciento(un.merma)); fila('Piezas que hay que pedir', un.pedir + ' ud'); if (un.tira) fila('Tira más estrecha', decimales(un.tira / 10, 1) + ' cm', un.tira < 50 ? B : {}); y += 6; }
        const lista = compara([s], '', true, propia(e, true), op, LAMAS[r.sueloN]); if (cs) lista.forEach((x, i) => { if (x.f === r.sueloF) lista[i] = { ...x, ...un }; }); tabla(lista, r.sueloF, true); nota((js ? `Con junta de ${dc(js)} mm` : 'Sin junta') + (trabada(e) ? ', trabado un tercio' : ', a junta seguida') + '. El elegido, colocado como en el plano; los demás, empezando por la esquina de arriba a la izquierda. Se aprovechan los recortes sin girarlos.' + (js ? '' : ' Deja libre la junta de dilatación contra las paredes que pida el fabricante.') + ' «Pedir» suma un margen para roturas: un 5 % sobre las piezas y nunca menos de un 10 % sobre los metros.'); }
    });
    if (!con.length) { nueva('Planning de obra'); t(15, y, 4, 'Todavía no hay nada que calcular: contesta las preguntas de la obra en alguna estancia.', B); return; }
    // 5. Orden y totales de toda la casa
    a90 = con.some(recta); nueva('Orden de los trabajos'); const av = avisosCasa(p); if (av.length) { parrafos(av, naranja); y += 5; }
    ordenObra({ ...p, estancias: con }).forEach(([f, l], i) => { cabeza(`${i + 1}. ${f}`); l.forEach(([n, es, c]) => { sitio(7); o.push({ k: 'r', x: 15, y: y - 2.9, w: 3.2, h: 3.2, c: '#ffffff', s: GRIS, g: .25 }); t(21, y, 3.5, recorta(n, es ? 104 : 172, 3.5)); if (es) t(128, y, 3.3, recorta(es, 42, 3.3), G); t(195, y, 3.5, c, { ...B, ...D }); y += 6.2; }); y += 5; });
    const tot = new Map(); todas.forEach((x) => { const k = x.n + x.u, q = tot.get(k); tot.set(k, q ? { ...q, c: q.c + x.c } : { ...x }); }); const m = escombro(todas), ap = con.some((e) => pendientes(e).length) ? '~' : '';
    if (solo && con.length === 1) return; // repetiría lo ya dicho
    nueva('Totales de la obra'); [[true, 'Demoler y retirar'], [false, 'Poner']].forEach(([q, v]) => { const l = [...tot.values()].filter((x) => x.quita === q).sort((a, b) => a.fase - b.fase); if (!l.length) return; cabeza(v); l.filter((x) => !x.hilo).forEach((x) => fila(x.n, cantidad(x, ap))); if (!q) { y += 2; tablaHilos(l); } if (q && m.sitio > .01) fila('Escombro aproximado, ya suelto', `~${decimales(m.suelto)} m³`, B); y += 6; });
  }
  // Cada pared vista de frente con sus azulejos
  function alzados(e, al, [w, h]) {
    nueva(e.nombre + ': despiece'); const jt = juntaDe(e), cajas = al.map((s) => cajaDe(s.poli)), anM = Math.max(...cajas.map((c) => c[2] - c[0])), alM = Math.max(...cajas.map((c) => c[3])), es = ESCALAS.find((n) => anM / n <= (al.length > 1 ? 86 : 180) && alM / n <= 95) || 200;
    t(15, y, 3.5, `Azulejo de ${nombreFormato(w + 'x' + h)}. Se empieza en el punto azul.`); t(195, y, 3.5, 'Escala 1:' + es, { ...B, ...D }); y += 9;
    // La planta en pequeño, con la pared marcada
    const lado = 27, mini = dibujar(e, { k: 1, letra: 1, muebles: false, cotas: false, nombres: false }).caja, km = Math.min(lado / (mini[2] - mini[0]), lado / (mini[3] - mini[1])), pl = dibujar(e, { k: km, letra: 1, muebles: false, cotas: false, nombres: false }), pp = paredes(e);
    const punto = (x, y) => ({ c: 'rutaP', o: elipse(x, y, .9, .9) }), alH = lado + 9; let x0 = 15, fila = 0;
    al.forEach((s, n) => {
      const c = cajas[n], an = (c[2] - c[0]) / es, alto = (c[3] - c[1]) / es, W = an + 6 + lado; if (x0 > 15 && x0 + W > 195) { x0 = 15; y += fila + 10; fila = 0; }
      if (y + Math.max(alto, alH) > 278) { nueva(e.nombre + ': despiece', true); y = 36; x0 = 15; fila = 0; } fila = Math.max(fila, alto, alH);
      const X = (v) => x0 + (v - c[0]) / es, Y = (v) => y + alto - (v - c[1]) / es, l = [], linea = (a, b) => l.push({ c: 'fino', o: [['M', X(a[0]), Y(a[1])], ['L', X(b[0]), Y(b[1])]] }), poli = (cl, q) => l.push({ c: cl, o: [...q.map((v, n) => [n ? 'L' : 'M', X(v[0]), Y(v[1])]), ['Z']] });
      poli('aCeramica', s.poli); // juntas: se cortan en el contorno, que puede ser inclinado
      for (let v = c[0] + w; v < c[2] - 5; v += w + jt) { const q = recorte(s.poli, v, c[1], v + jt, c[3]); if (q.length > 2) linea([v, c[1]], [v, cajaDe(q)[3]]); }
      for (let v = c[1] + h; v < c[3] - 5; v += h + jt) { const q = recorte(s.poli, c[0], v, c[2], v + jt); if (q.length > 2) { const b = cajaDe(q); linea([b[0], v], [b[2], v]); } }
      s.fuera.forEach((q) => { const r = recorte(s.poli, ...q); if (r.length > 2) poli('hoja', r); }); poli('contorno', s.poli); l.push(punto(X(c[0]), Y(c[1]))); o.push({ k: 'p', l, x: 0, y: 0 });
      const p = pp[s.pared], g = e.muro * km / 2, en = (z) => z.map((v, i) => v * km + p.n[i] * g), a = en(p.p), b = en(p.q), xm = x0 + an + 6;
      o.push({ k: 'p', l: [...pl.t, { c: 'pPared', o: [['M', ...a], ['L', ...b]] }, punto(...p.p.map((v, i) => v * km + p.d[i] * 1.2 - p.n[i] * 1.2))], x: xm - pl.caja[0], y: y - pl.caja[1] });
      t(xm, y + pl.caja[3] - pl.caja[1] + 5.5, 3.2, `${cota(c[2] - c[0])} × ${cota(c[3] - c[1])} m`, B); x0 += W + 10;
    });
  }
  // Pies: cuando ya se sabe cuántas páginas hay
  pags.forEach((q, i) => { if (!i) return; o = q; raya(284); t(15, 289, 2.9, 'Comprobar medidas antes de fabricar o cortar.' + (q.a90 ? ' Se suponen esquinas a 90°.' : ''), G); t(195, 289, 2.9, `${i + 1} / ${pags.length}`, { ...G, ...D }); });
  return pags;
}
function fechaLarga(f) { return new Date(f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); }

function paginaSVG(o, n) {
  const an = { left: 'start', center: 'middle', right: 'end' };
  return `<svg class="pag" viewBox="0 0 210 297" role="img" aria-label="Página ${n}">` + o.map((q) => ({
    t: () => `<text x="${q.x}" y="${q.y}" font-size="${q.s}" fill="${q.c}" text-anchor="${an[q.a]}" font-weight="${FUENTES[q.f][0]}" font-stretch="${FUENTES[q.f][1]}%">${escapar(q.v)}</text>`,
    r: () => `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="${q.c}"${q.s ? ` stroke="${q.s}" stroke-width="${q.g}"` : ''}/>`,
    l: () => `<path d="M${q.x} ${q.y}L${q.x2} ${q.y2}" stroke="${q.c}" stroke-width="${q.w}"/>`,
    i: () => `<image href="${q.d}" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" preserveAspectRatio="none"/>`,
    p: () => `<g class="dib" transform="translate(${q.x} ${q.y})">${aSVG(q.l, 1)}</g>`
  })[q.k]()).join('') + '</svg>';
}

const b64 = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
let fuentesPDF;
async function hacerPDF(pags, titulo) {
  if (!window.jspdf) await new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'lib/jspdf.js'; s.onload = ok; s.onerror = () => mal(new Error('No se ha podido preparar el PDF')); document.head.append(s); });
  fuentesPDF = fuentesPDF || await Promise.all(Object.keys(FUENTES).map(async (n) => [n, b64(await (await fetch(`fuentes/pdf-${n}.ttf`)).arrayBuffer())]));
  const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  fuentesPDF.forEach(([n, f]) => { d.addFileToVFS(n + '.ttf', f); d.addFont(n + '.ttf', 'Archivo', n); });
  d.setProperties({ title: limpio(titulo), creator: 'Planos' }); d.setLineCap('butt'); d.setLineJoin('miter');
  const texto = (v, s, f, c) => { d.setFont('Archivo', f); d.setFontSize(s * 72 / 25.4); d.setTextColor(c); return d.getTextWidth(v); };
  const trazo = (x, dx, dy) => {
    const e = ESTILOS[x.c]; let u;
    if (!x.o) { // texto centrado, girado si hace falta
      const v = limpio(x.v), w = texto(v, x.s, x.c === 'nom' ? 'negrita' : 'normal', TINTAP), a = x.g * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), h = x.s * .35;
      d.text(v, x.x + dx - c * w / 2 - s * h, x.y + dy - s * w / 2 + c * h, { angle: -x.g }); return;
    }
    x.o.forEach((c) => {
      if (c[0] === 'M') d.moveTo(c[1] + dx, c[2] + dy); else if (c[0] === 'L') d.lineTo(c[1] + dx, c[2] + dy);
      else if (c[0] === 'C') d.curveTo(c[1] + dx, c[2] + dy, c[3] + dx, c[4] + dy, c[5] + dx, c[6] + dy); else d.close();
    });
    if (e.f) d.setFillColor(e.f); if (e.s) { d.setDrawColor(e.s); d.setLineWidth(e.w); } d.setLineDashPattern(e.d || [], 0);
    if (x.c === 'muro') d.fillEvenOdd(); else if (e.f && e.s) d.fillStroke(); else if (e.f) d.fill(); else d.stroke();
  };
  pags.forEach((o, i) => {
    if (i) d.addPage();
    o.forEach((q) => {
      if (q.k === 't') { const w = texto(q.v, q.s, q.f, q.c); d.text(q.v, q.x - (q.a === 'right' ? w : q.a === 'center' ? w / 2 : 0), q.y); }
      d.setLineDashPattern([], 0);
      if (q.k === 'r') { d.setFillColor(q.c); if (q.s) { d.setDrawColor(q.s); d.setLineWidth(q.g); } d.rect(q.x, q.y, q.w, q.h, q.s ? 'FD' : 'F'); }
      if (q.k === 'l') { d.setDrawColor(q.c); d.setLineWidth(q.w); d.line(q.x, q.y, q.x2, q.y2); }
      if (q.k === 'i') d.addImage(q.d, 'JPEG', q.x, q.y, q.w, q.h);
      if (q.k === 'p') q.l.forEach((x) => trazo(x, q.x, q.y));
    });
  });
  return d.output('blob');
}
