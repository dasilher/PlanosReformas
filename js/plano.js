/* El dibujo se describe una sola vez, como trazos y textos, y de ahí salen la pantalla (SVG) y el PDF.
   trazo: { c: estilo, o: [['M',x,y], ['L',x,y], ['C',x1,y1,x2,y2,x,y], ['Z']], m?: id del mueble, h?: id del hueco }
   texto: { c: estilo, x, y, s: cuerpo, g: giro en grados, v: valor, w: ancho estimado } */
const TINTA = '#1c242d', GRIS = '#727e8a';
// f relleno, s línea, w grosor en mm de papel, d discontinua
const ESTILOS = {
  suelo: { f: '#ffffff' }, muro: { f: TINTA }, hueco: { f: '#ffffff' },
  fino: { s: '#5a6672', w: .13 }, jamba: { s: TINTA, w: .2 }, hoja: { f: '#ffffff', s: TINTA, w: .24 }, arco: { s: '#5a6672', w: .16 },
  marco: { f: '#ffffff', s: TINTA, w: .2 }, mueble: { f: '#ffffff', s: GRIS, w: .2 }, muebleD: { s: GRIS, w: .13 },
  nuevo: { f: '#dcedfb', s: '#1c5f9e', w: .22 }, nuevoD: { s: '#1c5f9e', w: .13 }, antes: { s: '#7f8b97', w: .22, d: [1.2, .9] }, ruta: { s: '#1c5f9e', w: .28, d: [1.6, .9] }, rutaP: { f: '#1c5f9e' }, pilar: { f: TINTA }, viga: { s: '#5a6672', w: .2, d: [1.4, .9] },
  techo: { s: '#5c7f9e', w: .22, d: [1.8, 1] }, flecha: { s: '#5c7f9e', w: .22 }, punta: { f: '#5c7f9e' }, corte: { f: '#f3f6f9', s: TINTA, w: .5 },
  junta: { s: '#a9b6c1', w: .12 }, riel: { s: '#5c7f9e', w: .22 }, cuelgue: { f: '#1a2129' }, foso: { s: '#b87400', w: .3, d: [1.8, 1] }, oscuro: { s: '#c94f26', w: .7 },
  qMuro: { f: '#e3aaa4', s: '#a3231b', w: .3 }, qLinea: { s: '#a3231b', w: .3 }, qPared: { s: '#c4483e', w: 1 }, pPared: { s: '#2f78b7', w: 1 }, pTapa: { f: '#7fa9cf', s: '#1c5f9e', w: .3 }, pLinea: { s: '#1c5f9e', w: .3 },
  aCeramica: { f: '#eef4f9' }, contorno: { s: TINTA, w: .4 },
  suave: { s: '#b4bec8', w: .15 }, oSel: { f: '#f7c96b' },
  oluz: { f: '#fff3d1', s: '#8a5a00', w: .28 }, oluzS: { f: '#8a5a00' }, oluzL: { s: '#8a5a00', w: .28 }, oele: { f: '#ebe6f8', s: '#5a3ea8', w: .28 }, oeleS: { f: '#5a3ea8' }, oeleL: { s: '#5a3ea8', w: .28 },
  oagua: { f: '#dcedfb', s: '#1c5f9e', w: .28 }, oaguaS: { f: '#1c5f9e' }, oaguaL: { s: '#1c5f9e', w: .28 }, ootro: { f: '#e2f0e4', s: '#2f6b3f', w: .28 }, ootroS: { f: '#2f6b3f' }, ootroL: { s: '#2f6b3f', w: .28 },
  oya: { f: '#ffffff', s: '#66727e', w: .28 }, oyaS: { f: '#66727e' }, oyaL: { s: '#66727e', w: .28 }, // lo que ya estaba
  cota: { s: '#7a8691', w: .13 }, tick: { s: TINTA, w: .3 }, num: { t: 1 }, nom: { t: 1 },
  tapa: { f: '#ffffff' }, tapaN: { f: '#dcedfb' }, tapaS: { f: '#d9e4ee' }, // tapan el dibujo del mueble bajo su nombre
  sel: { f: '#d9e4ee', s: '#3a5168', w: .4 }, selD: { s: '#3a5168', w: .16 }
};
const anchoTexto = (v, s) => String(v).length * s * .53;

function rectangulo(x, y, w, h, r = 0) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (!r) return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
  const k = r * .4477;
  return [['M', x + r, y], ['L', x + w - r, y], ['C', x + w - k, y, x + w, y + k, x + w, y + r], ['L', x + w, y + h - r], ['C', x + w, y + h - k, x + w - k, y + h, x + w - r, y + h],
    ['L', x + r, y + h], ['C', x + k, y + h, x, y + h - k, x, y + h - r], ['L', x, y + r], ['C', x, y + k, x + k, y, x + r, y], ['Z']];
}
function elipse(x, y, a, b) {
  const p = a * .5523, q = b * .5523;
  return [['M', x + a, y], ['C', x + a, y + q, x + p, y + b, x, y + b], ['C', x - p, y + b, x - a, y + q, x - a, y], ['C', x - a, y - q, x - p, y - b, x, y - b], ['C', x + p, y - b, x + a, y - q, x + a, y], ['Z']];
}
function mover(o, f) { return o.map((c) => { const r = [c[0]]; for (let i = 1; i < c.length; i += 2) r.push(...f(c[i], c[i + 1])); return r; }); }

// Nuevo o cambiado de sitio: va en azul
const enAzul = (e, m) => m.nuevo || destino(e, m) === 'mueve' && esFinal(e);
function dibujoMueble(m, sel, azul = m.nuevo) {
  const r = [], base = sel ? 'sel' : azul ? 'nuevo' : 'mueble', pon = (o, c) => r.push({ c, o, m: m.id });
  SIMBOLOS[m.tipo](m.w, m.d, {
    R: (x, y, w, h, q) => { if (w > 0 && h > 0) pon(rectangulo(x, y, w, h, q), ['pilar', 'tabique'].includes(m.tipo) && !sel ? azul && m.tipo === 'tabique' ? 'pTapa' : 'pilar' : base); },
    L: (a, b, x, y) => pon([['M', a, b], ['L', x, y]], m.tipo === 'viga' && !sel ? 'viga' : base + 'D'),
    C: (x, y, q) => { if (q > 0) pon(elipse(x, y, q, q), base); },
    E: (x, y, a, b) => { if (a > 0 && b > 0) pon(elipse(x, y, a, b), base); },
    B: (p, ...t) => pon([['M', ...p], ...t.map((c) => ['C', ...c]), ['Z']], base)
  });
  const a = m.rot * Math.PI / 180, co = Math.round(Math.cos(a)), se = Math.round(Math.sin(a));
  r.forEach((t) => { t.o = mover(t.o, (x, y) => { x -= m.w / 2; y -= m.d / 2; return [m.x + x * co - y * se, m.y + x * se + y * co]; }); });
  return r;
}

/* k: unidades de salida por mm real (1/escala en papel). letra: cuerpo de texto en unidades de salida.
   Opciones: cotas, muebles, nombres, sel (id). Devuelve { t: trazos y textos, caja: [x0, y0, x1, y1] } */
function dibujar(e, { k, letra: t, cotas, muebles, nombres, sel, obra, numeros, marcas, antes, todo, piso = true }) {
  const s = [], v = vertices(e);
  if (!v) return { t: s, caja: [0, 0, 1, 1] };
  const G = e.muro || 100, ps = paredes(e), hs = huecosValidos(e), poli = (c, pts, mas) => s.push({ c, o: [...pts.map((p, i) => [i ? 'L' : 'M', ...p]), ['Z']], ...mas });
  const linea = (c, a, b, mas) => s.push({ c, o: [['M', ...a], ['L', ...b]], ...mas });
  poli('suelo', v);
  const q0 = piso && !marcas?.rieles && (muebles || obra) && colocacion(e); // las juntas del suelo, si no salen demasiado juntas
  if (q0 && Math.min(q0.w, q0.h) * k > t * .4) { const o = rejilla(sueloDe(e, true), q0); if (o.length) s.push({ c: 'junta', o }); }
  if (muebles) e.muebles.slice().sort((a, b) => (b.tipo === 'alfombra') - (a.tipo === 'alfombra') || (a.tipo === 'viga') - (b.tipo === 'viga')).forEach((m) => s.push(...dibujoMueble(m, m.id === sel, enAzul(e, m))));
  else e.muebles.filter((m) => ['pilar', 'viga'].includes(m.tipo)).forEach((m) => s.push(...dibujoMueble(m)));

  if ((obra && !todo) || marcas) s.forEach((x) => { if (x.m && !(esFinal(e) && ['nuevo', 'nuevoD', 'pTapa'].includes(x.c)) && !['pilar', 'viga'].includes(x.c)) x.c = 'suave'; }); // en la obra, los muebles quedan de fondo
  if (marcas?.rieles) s.push({ c: 'riel', o: rieles(e).flatMap(([a, b]) => [['M', ...a], ['L', ...b]]) }, { c: 'cuelgue', o: cuelgues(e).flatMap(([x, y]) => elipse(x, y, t * .24 / k, t * .24 / k)) });
  if (piso && (muebles || obra)) fososDe(e).forEach((f) => { s.push({ c: 'foso', o: rectangulo(f.x, f.y, f.w, f.d) }); });
  if (piso && (muebles || obra)) paredesOscuro(e).forEach((i) => { const p = ps[i]; linea('oscuro', enP(p, 60, -110), enP(p, p.largo - 60, -110)); });
  // Dónde estaba lo que se mueve o se quita, y hacia dónde va
  const rutas = [];
  if (antes) antes.l.forEach(([q, x, c]) => {
    if (q === 'obra' ? !obra || (x.mueble && !c) : q === 'huecos' ? obra : !muebles) return; const w = q === 'huecos' ? x.ancho : x.w || 0, en = (e2, y) => { if (!('pared' in y)) return [y.x, y.y]; const p = paredes(e2)[y.pared]; return p && [0, 1].map((i) => p.p[i] + p.d[i] * (y.dist + w / 2) - (q === 'obra' ? p.n[i] * t / k * .7 : 0)); }, D = antes.des, a = en(antes.e, x)?.map((c, i) => c + D[i]), b = c && en(e, c), r = t / k * .75; if (!a) return;
    if (q === 'muebles') { const m = cajaMueble(x); m.x += D[0]; m.y += D[1]; s.push({ c: 'antes', o: rectangulo(m.x, m.y, m.w, m.d) }); if (!c) s.push({ c: 'qLinea', o: [['M', m.x, m.y], ['L', m.x + m.w, m.y + m.d], ['M', m.x + m.w, m.y], ['L', m.x, m.y + m.d]] }); }
    else { s.push({ c: 'antes', o: elipse(a[0], a[1], r, r) }); if (!c) s.push({ c: 'qLinea', o: [['M', a[0] - r, a[1] - r], ['L', a[0] + r, a[1] + r], ['M', a[0] + r, a[1] - r], ['L', a[0] - r, a[1] + r]] }); }
    const L = b && Math.hypot(b[0] - a[0], b[1] - a[1]); if (!b || L < r * 3 || (x.mueble && e.muebles.some((m) => m.id === x.mueble && enAzul(e, m)))) return; const u = [0, 1].map((i) => (b[i] - a[i]) / L), z = [0, 1].map((i) => b[i] - u[i] * (q === 'obra' ? r * 1.4 : 0)), h = r * .9;
    rutas.push({ c: 'ruta', o: [['M', ...a], ['L', z[0] - u[0] * h, z[1] - u[1] * h]] }, { c: 'rutaP', o: [['M', ...z], ['L', z[0] - u[0] * h - u[1] * h * .5, z[1] - u[1] * h + u[0] * h * .5], ['L', z[0] - u[0] * h + u[1] * h * .5, z[1] - u[1] * h - u[0] * h * .5], ['Z']] });
  });
  // Techo inclinado: a trazos, dónde cambia; las flechas señalan hacia dónde baja
  const altos = [];
  if (e.techo && !techoMal(e)) {
    const eje = e.techo.eje, { o, T } = fondo(e, v), pf = perfil(e), pt = (x, z) => eje ? [z, x + o] : [x + o, z], zs = v.map((p) => p[1 - eje]), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const te = e.techo, zo = fondo(e, v, 1 - eje), banda = te.f ? [[te.d + zo.o, te.f + zo.o]] : [[z0, z1]], tramos = (x) => comun(cuerdas(v, eje, x + o), banda);
    const cajas = muebles ? e.muebles.map(cajaMueble) : [], libre = (a, b) => cajas.every((m) => Math.max(a[0], b[0]) < m.x || m.x + m.w < Math.min(a[0], b[0]) || Math.max(a[1], b[1]) < m.y || m.y + m.d < Math.min(a[1], b[1]));
    const alguno = (l, f) => l.find(f) ?? l[0];
    pf.forEach(([x]) => { if (x > 2 && x < T - 2) tramos(x + .5).forEach(([a, b]) => linea('techo', pt(x, a), pt(x, b))); });
    pf.slice(1).forEach((q, i) => {
      const [x0, h0] = pf[i], [x1, h1] = q; if (h0 === h1) return; const s = h1 < h0 ? 1 : -1, g = (x1 - x0) * .22, a = s > 0 ? x0 + g : x1 - g, b = s > 0 ? x1 - g : x0 + g, f = Math.min(Math.max(t / k * .55, T * .025), (x1 - x0) * .2);
      const l = tramos((x0 + x1) / 2)[0] || [z0, z1], z = alguno((te.f ? [.27, .73, .35, .2] : [.5, .3, .7, .4, .6, .18, .82]).map((n) => l[0] + (l[1] - l[0]) * n), (n) => libre(pt(a, n), pt(b, n)));
      linea('flecha', pt(a, z), pt(b - s * f, z)); poli('punta', [pt(b, z), pt(b - s * f, z - f * .42), pt(b - s * f, z + f * .42)]);
    });
    if (te.f) [te.d, te.f].filter((c) => c > 2 && c < zo.T - 2).forEach((c) => { // los lados, si no ocupa todo el ancho
      const l = comun(cuerdas(v, 1 - eje, c + zo.o - .5), cuerdas(v, 1 - eje, c + zo.o + .5)), r = te.aguas === 2 ? [o, o + T] : te.a < te.b ? [o + te.a, o + T] : [o, o + te.a];
      comun(l, [r]).forEach(([a, b]) => linea('techo', pt(a - o, c + zo.o), pt(b - o, c + zo.o)));
    });
    // Cotas interiores: dónde está y cuánto ocupa, solo si no va de pared a pared
    const interior = (cortes, en, dudas, giro) => {
      const z = t / k * .28; linea('cota', en(cortes[0]), en(cortes[cortes.length - 1]));
      cortes.forEach((c) => { const q = en(c); linea('tick', [q[0] - z, q[1] + z], [q[0] + z, q[1] - z]); });
      cortes.slice(1).forEach((c, i) => { const u = (dudas[i] ? '≈' : '') + cota(c - cortes[i]), q = en((c + cortes[i]) / 2); altos.push({ c: 'num', x: q[0] * k, y: q[1] * k, s: t, g: giro ? -90 : 0, v: u, w: anchoTexto(u, t) }); });
    };
    const x0 = Math.min(te.a, te.b), x1 = Math.max(te.a, te.b), baja = te.aguas === 2 ? te.a : te.b, hondo = Math.min((x1 - x0) * .3, Math.max((x1 - x0) * .12, t / k * 2.4)), xc = baja === x0 ? x0 + hondo : x1 - hondo;
    if (cotas && te.f) { const sola = te.d < 2 || te.f > zo.T - 2; interior(sola ? [te.d, te.f] : [0, te.d, te.f], (c) => pt(xc, c + zo.o), sola ? [e.aprox.techoF] : [e.aprox.techoD, e.aprox.techoF], !eje); }
    if (cotas && x1 - x0 < T - 4) { const l = tramos((x0 + x1) / 2)[0] || [z0, z1], z = l[1] - Math.min((l[1] - l[0]) * .15, t / k * 1.6), q = te.aguas === 1 ? (baja < 2 || baja > T - 2 ? [x0, x1] : baja === x0 ? [0, x0, x1] : [x0, x1, T]) : [x0, x1]; interior(q, (c) => pt(c, z), q.map(() => e.aprox.techoA || e.aprox.techoB), eje); }
    if (cotas && te.f && te.aguas === 2) { const c = pt((x0 + x1) / 2, medioEn(e, (x0 + x1) / 2, true)), u = (e.aprox.resto ? '≈' : '') + 'h ' + cota(e.resto); altos.push({ c: 'num', x: c[0] * k, y: c[1] * k, s: t, g: eje ? 0 : -90, v: u, w: anchoTexto(u, t) }); }
    if (cotas) pf.forEach(([x, h, clave]) => { // la altura, junto a su línea
      const u = (e.aprox[clave] ? '≈' : '') + 'h ' + cota(h), w = anchoTexto(u, t), al = t * .85 / k, xx = Math.max(al, Math.min(T - al, x < 2 || x > T - 2 ? x : x + al)), l = tramos(xx)[0] || [z0, z1], m = w / 2 / k + t / k * .6;
      const z = alguno([l[0] + m, l[1] - m, (l[0] + l[1]) / 2, l[0] + (l[1] - l[0]) * .3, l[0] + (l[1] - l[0]) * .7], (n) => libre(pt(xx - al * .6, n - w / 2 / k), pt(xx + al * .6, n + w / 2 / k))), c = pt(xx, z);
      altos.push({ c: 'num', x: c[0] * k, y: c[1] * k, s: t, g: eje ? 0 : -90, v: u, w });
    });
  }

  // Muros macizos: contorno interior y exterior
  const fuera = v.map((p, i) => { const a = ps[(i + v.length - 1) % v.length].n, b = ps[i].n, q = G / (1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) * q, p[1] + (a[1] + b[1]) * q]; });
  s.push({ c: 'muro', o: [...fuera.map((p, i) => [i ? 'L' : 'M', ...p]), ['Z'], ...v.map((p, i) => [i ? 'L' : 'M', ...p]), ['Z']] });
  hs.forEach((h) => {
    const p = ps[h.pared], pt = (a, f) => [p.p[0] + p.d[0] * a + p.n[0] * f, p.p[1] + p.d[1] * a + p.n[1] * f], a = h.dist, b = a + h.ancho, mas = { h: h.id };
    poli('hueco', [pt(a, -3), pt(b, -3), pt(b, G + 3), pt(a, G + 3)], mas);
    linea('jamba', pt(a, 0), pt(a, G), mas); linea('jamba', pt(b, 0), pt(b, G), mas);
    if (h.tipo === 'ventana') {
      linea('fino', pt(a, 0), pt(b, 0), mas); linea('fino', pt(a, G), pt(b, G), mas);
      poli('marco', [pt(a, G * .3), pt(b, G * .3), pt(b, G * .7), pt(a, G * .7)], mas);
      linea('fino', pt(a, G / 2), pt(b, G / 2), mas); linea('jamba', pt((a + b) / 2, G * .3), pt((a + b) / 2, G * .7), mas);
    } else if (abierto(h)) {
      linea('fino', pt(a, 0), pt(b, 0), mas);
    } else if (h.abre === 'corredera') {
      linea('fino', pt(a, G), pt(b, G), mas); poli('hoja', [pt(a, -15), pt(b, -15), pt(b, -55), pt(a, -55)], mas);
    } else {
      const iz = !h.abre?.endsWith('derecha'), o = iz ? a : b, u = iz ? 1 : -1, w = h.ancho, c = .5523 * w, f = h.abre?.startsWith('fuera');
      const pt2 = (x, y) => pt(x, f ? G - y : y); // hacia fuera, el mismo dibujo al otro lado del muro
      linea('fino', pt2(a, G), pt2(b, G), mas);
      s.push({ c: 'arco', o: [['M', ...pt2(o, -w)], ['C', ...pt2(o + u * c, -w), ...pt2(o + u * w, -c), ...pt2(o + u * w, 0)]], ...mas });
      poli('hoja', [pt2(o, 0), pt2(o + u * 40, 0), pt2(o + u * 40, -w), pt2(o, -w)], mas);
    }
  });
  s.push(...rutas); s.forEach((x) => { x.o = mover(x.o, (a, b) => [a * k, b * k]); });

  if (cotas && !obra) hs.filter((h) => h.tipo === 'ventana').forEach((h) => { // el antepecho, por dentro de su ventana
    const p = ps[h.pared], m = (h.dist + h.ancho / 2) * k, f = t * .85, u = 'ant. ' + (e.aprox[h.id + '.antepecho'] ? '≈' : '') + cota(piesHueco(h)); let g = Math.atan2(p.d[1], p.d[0]) * 180 / Math.PI;
    if (g > 75) g -= 180; if (g <= -105) g += 180; altos.push({ c: 'num', x: p.p[0] * k + p.d[0] * m - p.n[0] * f, y: p.p[1] * k + p.d[1] * m - p.n[1] * f, s: t, g, v: u, w: anchoTexto(u, t) });
  });
  const textos = altos; altos.forEach((x) => { const r = rectTexto(x); s.push({ c: 'tapa', o: rectangulo(r[0], r[1], r[2] - r[0], r[3] - r[1]) }); });
  if (nombres && muebles) e.muebles.forEach((m) => {
    if (['viga', 'pilar', 'tabique'].includes(m.tipo)) return;
    const b = cajaMueble(m), med = cota(m.w) + ' × ' + cota(m.d), w = Math.max(anchoTexto(m.nombre, t), anchoTexto(med, t));
    if (w > b.w * k * (m.tipo.startsWith('cama') && m.rot % 180 ? .62 : .94) || t * 2.6 > b.d * k * (m.tipo.startsWith('cama') && !(m.rot % 180) ? .55 : 1)) return;
    let x = m.x * k, y = m.y * k; // en la cama, hacia los pies para no pisar las almohadas
    if (!m.tipo.startsWith('cama')) s.push({ c: m.id === sel ? 'tapaS' : enAzul(e, m) ? 'tapaN' : 'tapa', o: rectangulo(x - w / 2 - t * .1, y - t * 1.15, w + t * .2, t * 2.3) });
    if (m.tipo.startsWith('cama')) { const q = .19 * m.d * k; if (m.rot === 0) y += q; if (m.rot === 180) y -= q; if (m.rot === 270) x += q; if (m.rot === 90) x -= q; }
    textos.push({ c: 'nom', x, y: y - t * .62, s: t, g: 0, v: m.nombre, w }, { c: 'nom', x, y: y + t * .62, s: t, g: 0, v: med, w });
  });

  if (cotas) {
    const xs = v.map((p) => p[0]), ys = v.map((p) => p[1]), lim = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const justos = [], ocupado = [], pisa = (r) => ocupado.some((o) => r[0] < o[2] && o[0] < r[2] && r[1] < o[3] && o[1] < r[3]);
    const baseDuda = (i) => e.forma === 'D' ? !!e.aprox['l' + i] : clavesBase(e).some((c) => c !== 'alto' && c !== 'diagonal' && e.aprox[c]);
    const cadena = (p, cortes, nivel, dudas) => {
      const s = p.d[0] ? 0 : 1, tramo = (o) => [Math.min(o.p[s], o.q[s]), Math.max(o.p[s], o.q[s])], [a0, b0] = tramo(p);
      // si otra pared queda por delante, su cota va junto a ella y no por fuera de la estancia
      const tapada = ps.some((o) => o !== p && o.n[0] === p.n[0] && o.n[1] === p.n[1] && tramo(o)[0] < b0 && tramo(o)[1] > a0 && (o.p[0] - p.p[0]) * p.n[0] + (o.p[1] - p.p[1]) * p.n[1] > 0);
      const recto = Math.abs(p.d[0] * p.d[1]) < 1e-6 && !tapada;
      const pt = (a, off) => { // las cotas de paredes rectas se alinean por fuera de toda la estancia
        const q = [p.p[0] + p.d[0] * a, p.p[1] + p.d[1] * a];
        if (recto && p.n[0]) q[0] = p.n[0] > 0 ? lim[2] : lim[0]; else if (recto) q[1] = p.n[1] > 0 ? lim[3] : lim[1];
        return [q[0] * k + p.n[0] * (G * k + off), q[1] * k + p.n[1] * (G * k + off)];
      };
      const base = t * nivel;
      linea('cota', pt(cortes[0], base), pt(cortes[cortes.length - 1], base));
      let g = Math.atan2(p.d[1], p.d[0]) * 180 / Math.PI;
      if (g > 75) g -= 180; if (g <= -105) g += 180; // se leen desde abajo o desde la derecha
      let max = nivel + 1.1;
      cortes.forEach((a) => {
        linea('cota', pt(a, base - t * .75), pt(a, base + t * .35));
        const c = pt(a, base), z = t * .28; linea('tick', [c[0] - z, c[1] + z], [c[0] + z, c[1] - z]);
      });
      const n = cortes.length - 2;
      cortes.slice(1).forEach((fin, i) => {
        const a = cortes[i] * k, b = fin * k, v = (dudas[i] ? '≈' : '') + cota(fin - cortes[i]), w = anchoTexto(v, t), c = (a + b) / 2;
        const pon = (x, f) => { const q = pt(x / k, base + t * f); return { c: 'num', x: q[0], y: q[1], s: t, g, v, w }; };
        if (b - a >= w + t * .25) { const x = pon(c, .68); ocupado.push(rectTexto(x)); textos.push(x); return; }
        // No cabe entre sus marcas: se prueba al lado, por dentro de la línea y por fuera
        const op = [pon(c, -.68), pon(c, 1.65), pon(c, 2.6), pon(c, 3.5)];
        if (i === n) op.unshift(pon(b + w / 2 + t * .4, .68));
        if (i === 0) op.unshift(pon(a - w / 2 - t * .4, .68));
        if (i > 0 && i < n) max = nivel + 2.1;
        justos.push(op);
      });
      return max;
    };
    const igual = (i) => ps.length === 4 && Math.abs(ps[i].largo - ps[(i + 2) % 4].largo) < 1;
    ps.forEach((p, i) => {
      const suyos = hs.filter((h) => h.pared === i).sort((a, b) => a.dist - b.dist), cortes = [0], dudas = [];
      let previa = false; // una cota es dudosa si depende de algo sin medir
      const corta = (a, duda) => { if (a > cortes[cortes.length - 1]) { cortes.push(a); dudas.push(duda); } };
      suyos.forEach((h) => { const d = !!e.aprox[h.id + '.dist'], w = !!e.aprox[h.id + '.ancho']; corta(h.dist, previa || d); corta(h.dist + h.ancho, w); previa = d || w; });
      corta(p.largo, previa || baseDuda(i));
      let nivel = 1.55;
      if (suyos.length) nivel = cadena(p, cortes, 1.55, dudas) + .8;
      if (!((i === 1 || i === 2) && igual(i))) cadena(p, [0, p.largo], nivel, [baseDuda(i)]); // el total de paredes iguales, una sola vez
    });
    justos.forEach((op) => { const x = op.find((o) => !pisa(rectTexto(o))) || op[op.length - 1]; ocupado.push(rectTexto(x)); textos.push(x); });
  }
  s.push(...textos);
  const ob = obra ? dibujoObra(e, { k, t, sel, numeros }) : { t: [], sitios: [] }; s.push(...ob.t);
  // Reforma: en rojo lo que se quita y en azul lo nuevo
  if (piso && (muebles || obra) && t > 2) fososDe(e).forEach((f) => { const x = '+' + cota(f.sube); if (Math.min(f.w, f.d) * k > anchoTexto(x, t)) s.push({ c: 'num', x: (f.x + f.w / 2) * k, y: f.y * k + t * .9, s: t * .85, g: 0, v: x, w: anchoTexto(x, t * .85) }); });
  if (marcas) {
    const P2 = (p, a, f) => [(p.p[0] + p.d[0] * a) * k + p.n[0] * f, (p.p[1] + p.d[1] * a) * k + p.n[1] * f], trozo = (p, a, b, c, f0, f1) => s.push({ c, o: [['M', ...P2(p, a, f0)], ['L', ...P2(p, b, f0)], ['L', ...P2(p, b, f1)], ['L', ...P2(p, a, f1)], ['Z']] });
    const huecosEn = (i) => e.huecos.filter((h) => h.pared === i && h.tipo === 'puerta').sort((a, b) => a.dist - b.dist);
    [['paredes', 'qMuro'], ['nuevas', 'pTapa']].forEach(([c, y]) => (marcas[c] || []).forEach((i) => { let a = 0; e.huecos.filter((h) => h.pared === i && c === 'nuevas').sort((x, z) => x.dist - z.dist).concat({ dist: ps[i].largo, ancho: 0 }).forEach((h) => { if (h.dist > a) trozo(ps[i], a, h.dist, y, 0, G * k); a = h.dist + h.ancho; }); }));
    (marcas.caras || []).forEach(([a, b]) => linea('pPared', a.map((x) => x * k), b.map((x) => x * k)));
    (marcas.tramos || []).forEach((x) => trozo(ps[x.pared], x.a, x.b, 'qMuro', 0, G * k));
    ['quita', 'pone'].forEach((c) => (marcas[c] || []).forEach((i) => { const p = ps[i]; let a = 0; huecosEn(i).concat({ dist: p.largo, ancho: 0 }).forEach((h) => { if (h.dist > a) s.push({ c: c === 'quita' ? 'qPared' : 'pPared', o: [['M', ...P2(p, a, -t * .28)], ['L', ...P2(p, h.dist, -t * .28)]] }); a = h.dist + h.ancho; }); }));
    [['huecos', 'qLinea'], ['abre', 'pLinea'], ['tapa', 'pTapa']].forEach(([c, y]) => (marcas[c] || []).forEach((h) => { const p = ps[h.pared]; if (!p) return; if (c === 'tapa') return trozo(p, h.dist, h.dist + h.ancho, y, 0, G * k); s.push({ c: y, o: [['M', ...P2(p, h.dist, 0)], ['L', ...P2(p, h.dist + h.ancho, G * k)], ['M', ...P2(p, h.dist, G * k)], ['L', ...P2(p, h.dist + h.ancho, 0)]] }); }));
    (marcas.cosas || []).forEach((m) => { const b = cajaMueble(m), x = b.x * k, y = b.y * k, x2 = x + b.w * k, y2 = y + b.d * k; s.push({ c: 'qLinea', o: [...rectangulo(x, y, x2 - x, y2 - y), ['M', x, y], ['L', x2, y2], ['M', x2, y], ['L', x, y2]] }); });
  }
  const caja = [Infinity, Infinity, -Infinity, -Infinity], mete = (x, y) => { caja[0] = Math.min(caja[0], x); caja[1] = Math.min(caja[1], y); caja[2] = Math.max(caja[2], x); caja[3] = Math.max(caja[3], y); };
  s.forEach((x) => { if (x.o) mover(x.o, (a, b) => { mete(a, b); return [a, b]; }); else { const r = rectTexto(x); mete(r[0], r[1]); mete(r[2], r[3]); } });
  return { t: s, caja, sitios: ob.sitios };
}
// Sección del techo: la estancia cortada de lado, con sus alturas
function seccion(e, { k, letra: t }) {
  const { T } = fondo(e), pf = perfil(e), s = [], tx = [], base = ['l', 'largo', 'ancho'].some((c) => Object.keys(e.aprox).some((q) => c === 'l' ? /^l\d+$/.test(q) : q === c));
  const pts = [...(pf[0][0] > 2 ? [[0, pf[0][1], pf[0][2]]] : []), ...pf, ...(pf[pf.length - 1][0] < T - 2 ? [[T, pf[pf.length - 1][1], pf[pf.length - 1][2]]] : [])], linea = (c, a, b) => s.push({ c, o: [['M', ...a], ['L', ...b]] });
  s.push({ c: 'corte', o: [['M', 0, 0], ...pts.map((p) => ['L', p[0] * k, -p[1] * k]), ['L', T * k, 0], ['Z']] });
  const num = (x, y, v, c = 'num') => tx.push({ c, x, y, s: t, g: 0, v, w: anchoTexto(v, t) });
  pts.forEach(([x, z, clave], i) => {
    if (i && i < pts.length - 1) linea('techo', [x * k, 0], [x * k, -z * k]);
    const u = (e.aprox[clave] ? '≈' : '') + cota(z), lado = i === 0 ? -1 : i === pts.length - 1 ? 1 : 0; // en las paredes, por fuera
    num(x * k + lado * (anchoTexto(u, t) / 2 + t * .5), -z * k + (lado ? t * .5 : -t * .95), u);
    const y = t * 1.5, q = t * .28; linea('cota', [x * k, y - t * .75], [x * k, y + t * .35]); linea('tick', [x * k - q, y + q], [x * k + q, y - q]);
    if (i) { const a = pts[i - 1], v = cota(x - a[0]), du = base || ['techoA', 'techoB', 'techoC'].some((c) => e.aprox[c]); num((a[0] + x) / 2 * k, y + t * (anchoTexto(v, t) > (x - a[0]) * k && i % 2 ? 1.9 : .85), (du ? '≈' : '') + v); }
  });
  linea('cota', [0, t * 1.5], [T * k, t * 1.5]);
  LADO_TECHO[e.techo.eje].forEach((v, i) => num(i * T * k, t * 3.9, 'Pared ' + v, 'nom'));
  s.push(...tx); const c = [Infinity, Infinity, -Infinity, -Infinity], mete = (x, y) => { c[0] = Math.min(c[0], x); c[1] = Math.min(c[1], y); c[2] = Math.max(c[2], x); c[3] = Math.max(c[3], y); };
  s.forEach((x) => { if (x.o) x.o.forEach((p) => { if (p.length > 1) mete(p[1], p[2]); }); else { const r = rectTexto(x); mete(r[0], r[1]); mete(r[2], r[3]); } });
  return { t: s, caja: c };
}
// Rectángulo que ocupa un texto, girado incluido
function rectTexto(x) { const a = x.g * Math.PI / 180, c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a)), h = x.s * .74, w = x.w * c + h * n, q = x.w * n + h * c; return [x.x - w / 2, x.y - q / 2, x.x + w / 2, x.y + q / 2]; }

function escapar(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'); }

// u: unidades de salida por mm de papel, para los grosores de línea
function aSVG(lista, u) {
  const n = (x) => +x.toFixed(2);
  return lista.map((x) => {
    const e = ESTILOS[x.c] || x; // un trazo suelto lleva su propio estilo
    if (!x.o) return `<text class="${x.c}" font-size="${n(x.s)}" text-anchor="middle" dy=".35em" transform="translate(${n(x.x)} ${n(x.y)})${x.g ? ` rotate(${n(x.g)})` : ''}">${escapar(x.v)}</text>`;
    return `<path d="${x.o.map((c) => c[0] + c.slice(1).map(n).join(' ')).join('')}" fill="${e.f || 'none'}"${x.c === 'muro' ? ' fill-rule="evenodd"' : ''}${e.s ? ` stroke="${e.s}" stroke-width="${n(e.w * u)}"` : ''}${e.d ? ` stroke-dasharray="${e.d.map((d) => n(d * u))}"` : ''}${x.m ? ` data-m="${x.m}"` : ''}${x.h ? ` data-h="${x.h}"` : ''}/>`;
  }).join('');
}
function miniPlano(e, w, h, mas = {}) {
  if (!vertices(e)) return '';
  const uno = dibujar(e, { k: 1, letra: 1, ...mas, muebles: true, cotas: false }).caja, k = Math.min(w / (uno[2] - uno[0]), h / (uno[3] - uno[1])), d = dibujar(e, { k, letra: 1, ...mas, muebles: true }), c = d.caja;
  return `<svg class="dib" viewBox="${c[0] - 1} ${c[1] - 1} ${c[2] - c[0] + 2} ${c[3] - c[1] + 2}" aria-hidden="true">${aSVG(d.t, 4)}</svg>`;
}
