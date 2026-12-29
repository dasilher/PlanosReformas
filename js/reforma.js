/* ---- Planning de obra ---- Preguntas sobre qué se quita y qué se pone, y las cantidades que salen de las medidas. Sin precios.
   e.reforma y p.reforma = { clave: respuesta }. 'nose' es «todavía no lo sé». Medidas en mm; paredes, por su número; destinos, { id: qué pasa }. */
const R_NUM = ['techoCam', 'alicHayH', 'tabM', 'duchaF', 'wcM', 'techoB', 'alicH', 'nLuz', 'nEnch', 'cuadroM', 'sueloJ', 'sueloX', 'sueloY', 'formatoJ', 'techoS', 'vigaD'], R_PAR = ['alicHayP', 'tirar', 'alicP', 'nuevas', 'oscuroP'], R_DES = ['cosas', 'huecosQ', 'aguaV', 'luzV'], R_CASA = ['anio', 'vive', 'sacar'];
const R_OP = ['techoHay', 'techoQ', 'sueloQ', 'morteroQ', 'rodaQ', 'alicHay', 'alicQ', 'tabN', 'tabP', 'lanaN', 'ducha', 'imper', 'agua', 'luz', 'gas', 'techoN', 'alic', 'tamano', 'formato', 'formatoM', 'pintar', 'sueloN', 'sueloF', 'sueloFM', 'rodaN', 'distri', 'final', 'rep', 'sueloT', 'techoZ', 'oscuro', 'acab', 'vent', 'climaN', 'alicC', 'alicV', 'fosoM']; // alicC y alicV: si se alicatan pilares y vigas; fosoM: si los fosos llevan moldura. formatoM y sueloFM: la medida propia que se ha escrito
// Lo que se pregunta sobre el plano final cuando cambia la distribución: en la estancia de ahora no cuenta
const R_NUEVO = ['tabN', 'tabM', 'tabP', 'lanaN', 'ducha', 'duchaF', 'imper', 'wcM', 'agua', 'luz', 'cuadroM', 'gas', 'techoN', 'techoB', 'alic', 'alicH', 'alicP', 'tamano', 'formato', 'formatoM', 'pintar', 'sueloN', 'sueloF', 'sueloFM', 'rodaN', 'sueloJ', 'sueloX', 'sueloY', 'sueloT', 'formatoJ', 'techoS', 'techoZ', 'vigaD', 'oscuro', 'oscuroP', 'acab', 'vent', 'climaN', 'alicC', 'alicV', 'fosoM'];
const DESTINOS = { queda: 'Se queda', mueve: 'Se cambia de sitio', cambia: 'Se cambia por otro, en el mismo sitio', quita: 'Se quita', nuevo: 'Es nuevo' };
const SINO = [['si', 'Sí'], ['no', 'No']], NOSE = 'nose';
const destino = (e, m) => e.reforma?.cosas?.[m.id] || (m.nuevo ? 'nuevo' : 'queda');
const destinoH = (e, h) => e.reforma?.huecosQ?.[h.id] || (!esFinal(e) && (paredesDe(e, 'tirar').includes(h.pared) || enTramo(e, h.pared, h.dist + h.ancho / 2)) ? 'quita' : 'queda');
const seVa = (d) => ['quita', 'cambia', 'mueve'].includes(d), hayDe = (e, ...t) => e.muebles.filter((m) => t.includes(m.tipo));
/* ---- Plano final ---- Cómo queda cada estancia es otra estancia más, que no se ve en el proyecto: se entra por la Obra de la suya. de: [las de ahora que ocupa].
   En la de ahora solo se calcula lo que se quita; en la final, lo que se pone. e.reforma.final = 'si' marca que ya lo tiene.
   Cada cosa de ahora tiene su pareja en la final con el mismo id. igual: la final copia la forma de la de ahora. vistos: ids que ya han pasado. sitio: dónde se dejó la pareja, para saber si se ha tocado */
const esFinal = (e) => Array.isArray(e.de), aparte = (e) => !esFinal(e) && (e.reforma?.final === 'si' || e.reforma?.distri === 'nueva'), finalesDe = (p, e) => p.estancias.filter((x) => esFinal(x) && x.de.includes(e.id));
// Final que sigue la forma de la de ahora: igual, o ampliada con sus recintos (des: cuánto se corre respecto a ella). Sus medidas no se tocan en él
const fijo = (f) => !!(f.igual || f.des);
const deAhora = (p, f) => f.de.map((i) => p.estancias.find((x) => x.id === i && !esFinal(x))).filter(Boolean), visibles = (p) => p.estancias.filter((e) => !esFinal(e) || !deAhora(p, e).length);
const respuestas = (e) => aparte(e) ? Object.fromEntries(Object.entries(e.reforma).filter(([k]) => !R_NUEVO.includes(k))) : e.reforma || {};
const ponSuelo = (e) => { const r = respuestas(e); return !!r.sueloN && (esFinal(e) ? !['igual', NOSE].includes(r.sueloN) : ['quitar', 'encima'].includes(r.sueloQ)); };
const listaDe = (e, k) => e[k] ||= [], TODO = ['muebles', 'huecos', 'obra'], claveQ = (k, x) => k === 'muebles' ? 'cosas' : k === 'huecos' ? 'huecosQ' : OBRA[x.tipo][0] === 'agua' ? 'aguaV' : 'luzV';
const queSera = (e, k, x) => (k === 'muebles' ? destino : k === 'huecos' ? destinoH : destinoL)(e, x);
function anota(e, k, x, d) { const r = e.reforma ||= {}, c = claveQ(k, x); if (!r[c] || typeof r[c] !== 'object') r[c] = {}; r[c][x.id] = d; }
const lugar = (k, c) => k === 'huecos' ? [c.pared, c.dist, c.ancho, c.alto, c.antepecho || 0] : 'pared' in c ? [c.pared, c.dist, c.alto, c.w] : [c.x, c.y, c.rot, c.w, c.d || 0];
// Qué se ha hecho a mano con una pareja desde que se puso. Las tomas de un aparato se ajustan solas: ahí se deja más margen
function tocado(k, c) {
  const a = c.sitio, b = lugar(k, c); if (!a || a.length !== b.length) return ''; const pos = k === 'huecos' ? [1] : 'pared' in c ? [1, 2] : [0, 1], fijo = 'pared' in c ? 0 : 2, mm = c.mueble ? 150 : 10;
  return a[fijo] !== b[fijo] || pos.some((i) => Math.abs(a[i] - b[i]) > mm) ? 'mueve' : a.some((v, i) => Math.abs(v - b[i]) > mm) ? 'cambia' : '';
}
// Lleva un punto de una estancia de ahora a la final, a la misma distancia de su pared. Varias estancias se reparten a lo largo
function pasaA(l, e, f) {
  if (f.igual) return (q) => q; if (f.des && !esFinal(e)) return (q) => [q[0] + f.des[0], q[1] + f.des[1]];
  const T = cajaDe(vertices(f)).slice(2), k = T[0] >= T[1] ? 0 : 1, C = l.map((x) => cajaDe(vertices(x) || [[0, 0], [x.largo, x.ancho]])), tot = C.reduce((s, c) => s + c[2 + k] - c[k], 0), n = Math.max(0, l.indexOf(e)), c = C[n], van = C.slice(0, n).reduce((s, x) => s + x[2 + k] - x[k], 0) * T[k] / tot;
  return (q) => q.map((v, j) => { const F = j === k ? T[j] * (c[2 + j] - c[j]) / tot : T[j], a = v - c[j], b = c[2 + j] - v; return Math.max(0, Math.min(F, a <= b ? a : F - b)) + (j === k ? van : 0); });
}
function copiaEn(e, f, k, x, pt) {
  const c = structuredClone(x); delete c.sitio;
  if (!f.igual || esFinal(e)) {
    if ('pared' in x) {
      const p = paredes(e)[x.pared], w = k === 'huecos' ? x.ancho : x.w; if (!p) return null;
      const n = paredCercana(f, pt([0, 1].map((i) => p.p[i] + p.d[i] * (x.dist + w / 2)))); c.pared = n.i; c.dist = Math.round(Math.max(0, Math.min(paredes(f)[n.i].largo - w, n.a - w / 2)));
    } else { [c.x, c.y] = pt([x.x, x.y]).map(Math.round); if (k === 'muebles' ? !cabeMueble(f, c) : !dentro(f, [c.x, c.y])) llevar(f, c, c.x, c.y, k === 'muebles' ? 120 : 0); }
    if (c.mueble) c.en = f.des && !esFinal(e) && queSera(e, k, x) === 'queda' ? '=' : ''; // '=': su sitio ya es bueno
  }
  listaDe(f, k).push(c); if (k === 'huecos') CAMPOS_HUECO.forEach((q) => { if (e.aprox[`${x.id}.${q}`] || (q === 'dist' && !fijo(f))) f.aprox[`${x.id}.${q}`] = 1; }); return c;
}
function copiaForma(e, f) {
  const mio = ['id', 'fotos', 'nota', 'huecos', 'muebles', 'obra', 'reforma', 'de', 'igual', 'des', 'recintos', 'empl', 'lim', 'enciende', 'fosos', 'azul', 'vistos', 'aprox', 'llega'], antes = paredes(f).length;
  Object.keys(f).forEach((k) => { if (!mio.includes(k) && !(k in e)) delete f[k]; }); Object.keys(e).forEach((k) => { if (!mio.includes(k)) f[k] = structuredClone(e[k]); });
  f.aprox = Object.fromEntries([...Object.entries(f.aprox).filter(([k]) => k.includes('.')), ...Object.entries(e.aprox).filter(([k]) => !k.includes('.'))]);
  if (e.reforma?.techoHay === 'si' && e.reforma?.techoQ === 'si') f.alto += numDe(e, 'techoCam', 0);
  if (antes && antes !== paredes(f).length && f.reforma) { R_PAR.forEach((k) => delete f.reforma[k]); delete f.azul; } // ya no son las mismas paredes
}
// Lo que una final ampliada toma de la de ahora además de la forma: alto, grosor y si falta algo por medir
function copiaAltos(e, f) {
  f.muro = Math.min(e.muro, ...tramos(e).map((t) => t.r.grosor)); f.alto = e.alto + (e.reforma?.techoHay === 'si' && e.reforma?.techoQ === 'si' ? numDe(e, 'techoCam', 0) : 0);
  Object.keys(f.aprox).forEach((c) => { if (!c.includes('.')) delete f.aprox[c]; });
  const duda = faltanR(e) || pendientes(e).some((q) => q.vista === 'planta'); clavesBase(f).forEach((c) => { if (c === 'alto' ? e.aprox.alto : duda) f.aprox[c] = 1; });
}
// Pone de acuerdo una estancia de ahora con sus finales. l(f): las de ahora que ocupa cada una
function cuadraDe(e, fs, l) {
  // Primero, lo que se ha movido a mano en el final; luego se copia lo que siga igual
  TODO.forEach((k) => listaDe(e, k).forEach((x) => { if (queSera(e, k, x) !== 'queda') return; const c = fs.filter(fijo).flatMap((f) => listaDe(f, k)).find((q) => q.id === x.id), t = c && tocado(k, c); if (t) anota(e, k, x, t); }));
  fs.forEach((f) => ponLlega(e, f));
  fs.forEach((f) => { if (f.igual) copiaForma(e, f); else if (f.des) copiaAltos(e, f); }); if (!vertices(e) || !fs.every(vertices)) return;
  const repasa = (k) => listaDe(e, k).filter((x) => (k === 'huecos' ? destinoH(e, x) !== 'nuevo' : !x.nuevo)).forEach((x) => {
    const d = queSera(e, k, x); let f = fs.find((q) => listaDe(q, k).some((c) => c.id === x.id)), c = f && f[k].find((q) => q.id === x.id); const olvida = () => fs.forEach((q) => { q.vistos = q.vistos.filter((i) => i !== x.id); });
    if (d === 'quita') { if (c) f[k] = f[k].filter((q) => q !== c); return olvida(); }
    if (!c) {
      if (fs.some((q) => q.vistos.includes(x.id))) { anota(e, k, x, 'quita'); return olvida(); } // se ha borrado en el plano final
      f = fs[0]; c = copiaEn(e, f, k, x, pasaA(l(f), e, f)); if (!c) return; f.vistos.push(x.id);
    } else if (f.igual && d === 'queda') {
      Object.keys(c).forEach((q) => { if (!(q in x)) delete c[q]; }); Object.assign(c, structuredClone(x)); if (k === 'huecos') CAMPOS_HUECO.forEach((q) => { const a = `${x.id}.${q}`; if (e.aprox[a]) f.aprox[a] = 1; else delete f.aprox[a]; });
    }
    else if (f.des && d === 'queda') { if (k === 'huecos') CAMPOS_HUECO.forEach((q) => { delete f.aprox[`${x.id}.${q}`]; }); const n = copiaEn(e, f, k, x, pasaA([e], e, f)); if (n) { f[k].pop(); Object.keys(c).forEach((q) => { if (!(q in n)) delete c[q]; }); Object.assign(c, n); } }
    if (!f.vistos.includes(x.id)) f.vistos.push(x.id);
    if (d === 'queda') c.sitio = lugar(k, c); else delete c.sitio;
    if (k === 'obra') c.nuevo = d !== 'queda';
    else { if (k === 'muebles') c.nuevo = d === 'cambia'; const q = k === 'muebles' ? 'cosas' : 'huecosQ', v = d === 'mueve' && k === 'huecos' ? 'nuevo' : d; if (v === 'queda') { if (f.reforma?.[q]) delete f.reforma[q][x.id]; } else anota(f, k, x, v); }
  });
  repasa('muebles'); repasa('huecos'); fs.forEach(ponTomas); repasa('obra'); fs.forEach(ponTomas); if (fs.some((f) => f.des)) repasa('obra');
}
function cuadra(p) {
  const sinAjustar = p.estancias.find((e) => { if (esFinal(e)) return false; const fs = finalesDe(p, e), u = ampliada(e); return fs.some((f) => f.vistos && (u ? !f.des || JSON.stringify([u.v, u.des]) !== JSON.stringify([vertices(f), f.des]) : f.des)); });
  if (sinAjustar) return void rehacer(p, [sinAjustar]); // ha cambiado un recinto o una medida de la de ahora
  const fin = p.estancias.filter((f) => esFinal(f) && f.vistos && deAhora(p, f).length); if (!fin.length) return;
  fin.forEach((f) => { // lo que se ha borrado del plano de ahora: si no se había tocado, sobra también aquí; si no, pasa a ser nuevo
    const hay = new Set(deAhora(p, f).flatMap((e) => TODO.flatMap((k) => listaDe(e, k).map((x) => x.id)))), fuera = f.vistos.filter((i) => !hay.has(i)); if (!fuera.length) return;
    f.vistos = f.vistos.filter((i) => hay.has(i)); TODO.forEach((k) => { f[k] = listaDe(f, k).filter((c) => !fuera.includes(c.id) || !c.sitio); f[k].forEach((c) => { if (fuera.includes(c.id)) { if (k !== 'huecos') c.nuevo = true; if (k !== 'obra') anota(f, k, c, 'nuevo'); } }); });
  });
  p.estancias.filter((e) => !esFinal(e)).forEach((e) => { const fs = fin.filter((f) => f.de.includes(e.id)); if (fs.length) cuadraDe(e, fs, (f) => deAhora(p, f)); });
  fin.filter((f) => f.igual).forEach((f) => { const s = deAhora(p, f)[0].reforma?.sueloQ, r = f.reforma ||= {}; if (s === 'no') r.sueloN = 'igual'; else if (r.sueloN === 'igual') delete r.sueloN; });
  p.estancias.forEach((e) => { const hay = new Set(TODO.flatMap((k) => listaDe(e, k).map((x) => x.id))); R_DES.forEach((q) => { const r = e.reforma?.[q]; if (r && typeof r === 'object') Object.keys(r).forEach((i) => { if (!hay.has(i)) delete r[i]; }); }); });
}
// l: estancias de ahora que ocupa. v: contorno dibujado; si falta, la forma de la primera
function crearFinal(l, nombre, v) {
  const a = l[0], f = nuevaEstancia(a.tipo, nombre); f.huecos = []; f.muebles = []; f.obra = []; f.de = l.map((x) => x.id); f.vistos = []; const u = !v && l.length === 1 && ampliada(a); f.igual = !v && !u && l.length === 1;
  if (u) { if (u.v.length === 4) [f.largo, f.ancho] = u.v[2]; else { f.forma = 'D'; f.lados = aLados(u.v); encuadra(f); } f.des = u.des; copiaAltos(a, f); }
  else if (v) {
    const s = l.reduce((t, x) => t + (mediciones(x)?.suelo || 0), 0); f.largo = f.ancho = Math.round(Math.sqrt(s) * 1.2 / 50) * 50 || f.largo; cambiarForma(f, 'D', v);
    f.alto = a.alto + (a.reforma?.techoHay === 'si' && a.reforma?.techoQ === 'si' ? numDe(a, 'techoCam', 0) : 0); f.muro = a.muro; if (!a.aprox.alto && !a.techo) delete f.aprox.alto;
  } else { copiaForma(a, f); f.nombre = nombre; }
  const r = a.reforma ||= {}; f.reforma = {}; R_NUEVO.forEach((k) => { if (k in r && (f.igual || !R_PAR.includes(k))) f.reforma[k] = r[k]; delete r[k]; }); ['agua', 'luz'].forEach((k) => { if (f.reforma[k] === 'mover') f.reforma[k] = 'no'; }); // lo que se mueve ya se ve en el plano
  l.forEach((x) => { (x.reforma ||= {}).final = 'si'; ponTomas(x); }); l.forEach((x) => cuadraDe(x, [f], () => l)); return f;
}
// Un plano final de una versión anterior: se empareja cada cosa con la suya
function enlazar(e, f) {
  f.vistos ||= []; f.igual = false; (e.reforma ||= {}).final = 'si';
  TODO.forEach((k) => listaDe(e, k).filter((x) => k === 'huecos' || !x.nuevo).forEach((x) => {
    const d = queSera(e, k, x), c = listaDe(f, k).find((q) => !f.vistos.includes(q.id) && q.tipo === x.tipo && (k !== 'muebles' || q.nombre === x.nombre) && q.mueble === x.mueble && (d !== 'queda' || !(q.nuevo || queSera(f, k, q) === 'nuevo'))); if (!c || d === 'quita') return;
    const i = c.id; c.id = x.id; f.vistos.push(x.id); if (k === 'muebles') obraDe(f).forEach((o) => { if (o.mueble === i) o.mueble = x.id; });
    R_DES.forEach((q) => { const r = f.reforma?.[q]; if (r && r[i]) { if (r[i] === 'mueve' && d === 'queda') anota(e, k, x, 'mueve'); r[x.id] = r[i]; delete r[i]; } }); CAMPOS_HUECO.forEach((q) => { if (f.aprox[`${i}.${q}`]) { delete f.aprox[`${i}.${q}`]; f.aprox[`${x.id}.${q}`] = 1; } });
  }));
}
// Deja lista la obra de una estancia. Devuelve si ha cambiado algo
function prepara(p, e) {
  const fs = finalesDe(p, e), viejos = fs.filter((f) => !f.vistos); if (fs.length && !viejos.length) return false;
  if (!fs.length) { if (e.reforma?.distri === 'nueva') delete e.reforma.distri; p.estancias.splice(p.estancias.indexOf(e) + 1, 0, crearFinal([e], e.nombre)); } else viejos.forEach((f) => { deAhora(p, f).forEach((x) => { ponTomas(x); enlazar(x, f); }); });
  cuadra(p); return true;
}
// Cambia la forma del plano final (v) o las estancias que ocupa, sin perder lo que ya se había puesto en él
function rehacer(p, de, v) {
  const viejos = p.estancias.filter((f) => esFinal(f) && f.de.some((i) => de.some((e) => e.id === i))), n = crearFinal(de, de.map((e) => e.nombre).join(' y ').slice(0, 80), v);
  viejos.forEach((f) => {
    const e = de.find((x) => f.de.includes(x.id)), aqui = pasaA(de, e, n), pt = f.igual ? aqui : f.des ? (q) => aqui([q[0] - f.des[0], q[1] - f.des[1]]) : pasaA([f], f, n);
    Object.entries(f.reforma || {}).forEach(([k, x]) => { if ((!R_PAR.includes(k) || (f.des && n.des && paredes(f).length === paredes(n).length)) && !R_DES.includes(k)) n.reforma[k] ??= x; });
    TODO.forEach((k) => listaDe(f, k).filter((c) => !c.mueble && !(f.vistos.includes(c.id) && c.sitio)).forEach((c) => { const ya = n[k].find((x) => x.id === c.id); if (f.vistos.includes(c.id) && !ya) return; if (ya) n[k] = n[k].filter((x) => x !== ya); copiaEn(f, n, k, c, pt); if (!ya && k !== 'obra') anota(n, k, c, 'nuevo'); }));
    f.de.forEach((i) => { const x = p.estancias.find((q) => q.id === i); if (viejos.length === 1) n.id = f.id; if (x && !de.includes(x) && x.reforma) { delete x.reforma.final; delete x.reforma.distri; } });
  });
  viejos.forEach((f) => { if (f.azul && !n.azul && f.des && n.des && paredes(f).length === paredes(n).length) n.azul = f.azul; if (f.enciende) n.enciende = { ...n.enciende, ...f.enciende }; if (f.fosos) { const d = [0, 1].map((i) => (n.des?.[i] || 0) - (f.des?.[i] || 0)); n.fosos = f.fosos.map((q) => ({ ...q, x: q.x + d[0], y: q.y + d[1] })).filter((q) => cabeRect(n, rectF(q))); if (!n.fosos.length) delete n.fosos; } }); limpiaEnciende(n);
  p.estancias = p.estancias.filter((x) => !viejos.includes(x)); p.estancias.splice(Math.max(...de.map((x) => p.estancias.indexOf(x))) + 1, 0, n); cuadra(p); return n;
}
// Lo que se elige para una cosa de ahora
function ponDestino(p, e, k, x, d) {
  const quita = (y, q) => finalesDe(p, e).filter(fijo).forEach((f) => { f.vistos = f.vistos.filter((i) => i !== y.id); f[q] = listaDe(f, q).filter((c) => c.id !== y.id); });
  if (['queda', 'cambia'].includes(d)) quita(x, k); // vuelve a su sitio de ahora
  if (k === 'muebles') obraDe(e).filter((o) => o.mueble === x.id).forEach((o) => { const c = e.reforma?.[claveQ('obra', o)]; if (c && typeof c === 'object') delete c[o.id]; if (d !== 'mueve') quita(o, 'obra'); });
  anota(e, k, x, d); cuadra(p);
}
// Lo que cambia, para dibujar en gris dónde estaba: [clase, cosa de ahora, su pareja o nada]
const antesDe = (p, f) => !fijo(f) ? null : { e: deAhora(p, f)[0], des: f.des || [0, 0], l: deAhora(p, f).flatMap((e) => TODO.flatMap((k) => listaDe(e, k).filter((x) => ['mueve', 'quita'].includes(queSera(e, k, x))).map((x) => [k, x, listaDe(f, k).find((c) => c.id === x.id)]))) };
// Lo añadido en el plano final, que no estaba
const anadidos = (p, e, c) => finalesDe(p, e).flatMap((f) => TODO.flatMap((k) => listaDe(f, k).filter((x) => claveQ(k, x) === c && !x.mueble && !(f.vistos || []).includes(x.id)).map((x) => [f, k, x])));
const conCambios = (f) => !f.igual || conReforma(f) || TODO.some((k) => listaDe(f, k).some((c) => !c.sitio));

/* ---- Tomas que se dan por hechas ---- Donde hay un lavabo hay agua y desagüe. Cada aparato trae las suyas la primera vez, lo siguen si se mueve y se van con él.
   En la obra llevan mueble: id del aparato, y en: cómo estaba cuando se colocaron. Si se mueven o se borran a mano, se respeta */
const TOMAS = { lavabo: [['agua', 550], ['desague', 450]], fregadero: [['agua', 550], ['desague', 400]], bide: [['agua', 200], ['desague', 100]], inodoro: [['agua', 200], ['desague', 180]], ducha: [['agua', 1100], ['sumidero']], banera: [['agua', 700], ['sumidero']], lavadora: [['agua', 700], ['desague', 600], ['lavadora', 1100]], placa: [['horno', 500]], nevera: [['enchufe', 1100]] };
const tomasDe = (m) => TOMAS[/lavavajillas/i.test(m.nombre) ? 'lavadora' : m.tipo] || [], estaba = (e, m) => esFinal(e) ? !['mueve', 'nuevo'].includes(destino(e, m)) : destino(e, m) !== 'nuevo';
function ponTomas(e) {
  const v = vertices(e); if (!v) return e; e.obra = obraDe(e);
  const local = (m, x, y) => { const a = m.rot * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return [m.x + c * x - s * y, m.y + s * x + c * y]; };
  const situa = (m, o) => {
    if (!enPared(o)) { [o.x, o.y] = local(m, m.tipo === 'banera' ? m.w * -.37 : 0, 0).map(Math.round); return; }
    const h = o.alto, at = local(m, 0, -m.d / 2), c = paredCercana(e, at); aPared(e, o, c && c.dist < 300 ? at : [m.x, m.y]); o.alto = h;
  };
  const clave = (m) => { let h = 0; for (const x of [m.x, m.y, m.w, m.d, m.rot, ...v.flat()]) h = (h * 31 + Math.round(x)) | 0; return `${h}|${estaba(e, m) ? 0 : 1}`; };
  const cerca = (m, o) => { const b = cajaMueble(m), p = paredes(e)[o.pared], q = enPared(o) ? p && [0, 1].map((k) => p.p[k] + p.d[k] * (o.dist + o.w / 2)) : [o.x, o.y]; return q && q[0] > b.x - 200 && q[0] < b.x + b.w + 200 && q[1] > b.y - 200 && q[1] < b.y + b.d + 200; };
  const igual = (a, b) => a === b || [a, b].every((t) => ['sumidero', 'desague'].includes(t));
  e.muebles.forEach((m) => { if (m.tomas || !tomasDe(m).length) return; m.tomas = 1; tomasDe(m).forEach(([t, alto]) => { if (e.obra.some((o) => !o.mueble && igual(o.tipo, t) && cerca(m, o))) return; const o = nuevaObra(t); if (alto) o.alto = alto; o.id = `${m.id}-${t}`; o.mueble = m.id; o.en = ''; e.obra.push(o); }); });
  e.obra = e.obra.filter((o) => {
    if (!o.mueble) return true; const m = e.muebles.find((x) => x.id === o.mueble); if (!m) return false;
    const k = clave(m), [g, n] = k.split('|'), [g0, n0] = (o.en || '').split('|'); if (g !== g0 && g0 !== '=') situa(m, o); if (n !== n0) o.nuevo = n === '1'; o.en = k; return true;
  });
  return e;
}

/* ---- Cables ---- Aproximado: de cada punto de pared se sube recto y, por el techo, directo al registro (o al cuadro, o encima de la puerta). Las luces del techo se unen a la más cercana.
   Secciones mínimas de la ITC-BT-25, y un 10 % de más. Cada tramo lleva los hilos que necesita lo que cuelga de él: neutro y tierra si hay algo que no sea un interruptor,
   fase (negro) hasta los interruptores, y una vuelta (marrón) por cada encendido, del interruptor a sus luces. Entre dos que encienden lo mismo van dos hilos más (gris): al primero le llega la fase y del último sale la vuelta */
const HILOS = { negro: ['negro', 'fase'], marron: ['marrón', 'vuelta del interruptor'], gris: ['gris', 'entre conmutadores'], azul: ['azul', 'neutro'], tierra: ['verde y amarillo', 'tierra'] };
const LUCES = ['punto', 'foco', 'led', 'aplique', 'espejo'];
const CIRCUITOS = { '1,5': ['luces e interruptores', 'punto', 'foco', 'led', 'aplique', 'espejo', 'interruptor', 'extractor', 'extractorP', 'termostato'], '2,5': ['enchufes', 'enchufe'], 4: ['lavadora o termo', 'lavadora', 'termo'], 6: ['horno, placa o aire', 'horno', 'aire', 'maquina', 'cassette'], datos: ['', 'tv'] };
const largoTabiques = (e) => hayDe(e, 'tabique').filter((m) => m.nuevo).reduce((s, m) => s + Math.max(m.w, m.d), 0);
const conCable = (o) => Object.values(CIRCUITOS).some((c) => c.indexOf(o.tipo) > 0), luzVieja = (e) => obraDe(e).filter((o) => !o.nuevo && !o.mueble && (conCable(o) || o.tipo === 'registro'));
function destinoL(e, o) {
  const d = e.reforma?.[claveQ('obra', o)]?.[o.id], m = o.mueble && e.muebles.find((x) => x.id === o.mueble), dm = m && destino(e, m); if (d) return d;
  if (dm === 'quita') return 'quita'; if (enPared(o) && (paredesDe(e, 'tirar').includes(o.pared) || enTramo(e, o.pared, o.dist + o.w / 2))) return m && recintos(e).length ? 'mueve' : 'quita'; if (dm === 'mueve') return 'mueve'; // las tomas de un aparato van con él
  return ['techo', 'linea'].includes(OBRA[o.tipo][3]) && e.reforma?.techoHay === 'si' && e.reforma?.techoQ === 'si' ? 'cambia' : 'queda'; // al quitar el falso techo, sus luces se rehacen
}
function cables(e, l) {
  const ps = paredes(e), nv = paredesDe(e, 'nuevas'), enTe = (i, x, h) => { const b = bajada(e, i, x, Math.min(h, altoEn(e, i, x))); return { pt: enP(ps[i], b[0][0]), b: largoDe(b) }; };
  const sitioDe = (o) => !enPared(o) ? { pt: [o.x, o.y], b: 0 } : ps[o.pared] ? enTe(o.pared, o.dist + o.w / 2, o.alto) : null, caja = obraDe(e).find((o) => o.tipo === 'registro') || obraDe(e).find((o) => o.tipo === 'cuadro'), pu = porPuerta(e), fu = !obraDe(e).some((o) => o.tipo === 'cuadro') && deFuera(e, 'cuadro'), ini = (caja && sitioDe(caja)) || (fu && { pt: fu.pt, b: 0 }) || (ps[pu.i] && { pt: enP(ps[pu.i], pu.x), b: 0 }); if (!ini) return { l: [], rozas: 0 };
  const lejos = e.reforma?.luz === 'nueva' && !obraDe(e).some((o) => o.tipo === 'cuadro') ? fu ? deFuera(e, 'cuadro', ini.pt).m : numDe(e, 'cuadroM', 0) : 0;
  const r = Object.entries(CIRCUITOS).map(([s, [uso, ...t]]) => {
    const faltan = l.filter((o) => t.includes(o.tipo)).map((o) => ({ o, z: sitioDe(o), bajo: [o] })).filter((x) => x.z), n = faltan.length, hechos = [{ z: ini, bajo: [] }], mas = (q) => Math.ceil((q + lejos) * 1.1 / 1000); let m = 0; if (!n) return null;
    while (faltan.length) { let q = [Infinity]; faltan.forEach((f, i) => hechos.forEach((h) => { if (h.o && (enPared(f.o) || enPared(h.o))) return; const d = Math.hypot(h.z.pt[0] - f.z.pt[0], h.z.pt[1] - f.z.pt[1]); if (d < q[0]) q = [d, i, h]; })); const x = faltan.splice(q[1], 1)[0]; x.de = q[2]; x.ruta = directo(e, x.z.pt, x.de.z.pt); x.d = largoDe(x.ruta) + x.z.b + x.de.z.b; m += x.d; hechos.push(x); }
    const tramos = hechos.slice(1).map((x) => ({ o: x.o, ruta: x.ruta })); if (s === 'datos') return { s, uso, n, tubo: mas(m), tramos };
    hechos.forEach((x) => { for (let h = x.de; h; h = h.de) h.bajo.push(x.o); }); // todo lo que cuelga de cada tramo
    const hilo = { negro: 0, marron: 0, gris: 0, azul: 0, tierra: 0 };
    hechos.slice(1).forEach(({ o, bajo, d }) => { // de un interruptor no cuelga nada: va directo a la caja
      if (o.tipo === 'interruptor') { const m = mecanismo(e, o), uno = m === 'Conmutador' && grupoI(e, o)[0].id === o.id; if (m === 'Interruptor' || uno) hilo.negro += d; if (m === 'Interruptor' || (m === 'Conmutador' && !uno)) hilo.marron += d; hilo.gris += d * { Interruptor: 0, Conmutador: 2, Cruzamiento: 4 }[m]; return; }
      const v = bajo.map((x) => LUCES.includes(x.tipo) ? enciendeDe(e, x)?.id : undefined), en = new Set(v.filter(Boolean)).size; hilo.azul += d; hilo.tierra += d; hilo.marron += d * en; if (v.includes(undefined)) hilo.negro += d; // con fase fija, lo que no tiene interruptor
    });
    return { s, uso, n, tubo: mas(m), tramos, hilos: Object.entries(hilo).filter(([k, v]) => v || lejos && !['marron', 'gris'].includes(k)).map(([k, v]) => [k, ['marron', 'gris'].includes(k) ? Math.ceil(v * 1.1 / 1000) : mas(v)]) };
  }).filter(Boolean).sort((a, b) => (parseFloat(a.s.replace(',', '.')) || 99) - (parseFloat(b.s.replace(',', '.')) || 99));
  return { l: r, rozas: l.filter((o) => conCable(o) && enPared(o) && ps[o.pared] && !nv.includes(o.pared)).reduce((s, o) => s + sitioDe(o).b, 0) / 1000 };
}
const respuesta = (p, e, k) => k === 'final' && finalesDe(p, e).length ? 'si' : (R_CASA.includes(k) ? p.reforma : e.reforma)?.[k];

/* Preguntas que tocan según el tipo de estancia y lo ya contestado. t: op (una opción), num, par (paredes), des (destinos) o fmt (formato) */
function preguntasObra(p, e) {
  const r = [], v = (k) => respuesta(p, e, k), agua = ['bano', 'cocina'].includes(e.tipo) || hayDe(e, 'lavabo', 'inodoro', 'fregadero', 'lavadora', 'ducha', 'banera').length > 0;
  const fin = esFinal(e), ap = aparte(e), demo = !fin, nuevo = !ap; // qué toca preguntar aquí
  const op = (clave, titulo, ayuda, ops) => r.push({ clave, t: 'op', titulo, ayuda, ops }), num = (clave, titulo, ayuda, max = 5000) => r.push({ clave, t: 'num', titulo, ayuda, max }), otra = (t, clave, titulo, ayuda, x) => r.push({ clave, t, titulo, ayuda, ...x });
  const mov = (clave, k, titulo, ayuda, l = listaDe(e, k).filter((x) => claveQ(k, x) === clave)) => otra('mov', clave, titulo, ayuda, { k, destinos: DESTINOS, lista: l.map((x) => [x.id, x.nombre || nombreHueco(x), queSera(e, k, x), x.mueble ? 'De: ' + (e.muebles.find((m) => m.id === x.mueble)?.nombre.toLowerCase() || '') : 'pared' in x ? paredes(e)[x.pared]?.nombre || 'Sin pared' : '']) });
  const visto = repartida(p, e), wc = fin && bajanteEn(p, e); // lo que ya se ha puesto en la distribución no se pregunta
  const cambios = () => {
    const ya = [...e.muebles, ...obraDe(e).filter((o) => !o.mueble)].filter((x) => x.nuevo).concat(e.huecos.filter((h) => destinoH(e, h) === 'nuevo'));
    if (ap && ya.length) otra('ya', 'ya', '¿Qué hay ya en la casa?', 'Estas cosas están marcadas como nuevas. Deja marcadas las que ya están; las demás pasan al plano de cómo va a quedar', { lista: ya.map((x) => [x.id, x.nombre || nombreHueco(x), !OBRA[x.tipo]]) });
    if (visto) return;
    mov('cosas', 'muebles', '¿Se cambia algún mueble o sanitario?', 'Moverlo, quitarlo o poner otro');
    if (agua) mov('aguaV', 'obra', '¿Se cambia algún sumidero o toma de agua?', 'Las de un sanitario que se mueve ya van con él');
    mov('luzV', 'obra', '¿Se cambia alguna luz, enchufe o interruptor?', 'Al quitar el falso techo o una pared, sus luces y cables se rehacen o se quitan solos');
    mov('huecosQ', 'huecos', '¿Se cambia alguna puerta o ventana?', '');
  };
  const azulejo = [['techo', 'Sí, hasta el techo'], ['altura', 'Sí, hasta una altura'], ...(e.tipo === 'cocina' ? [['franja', 'Solo entre los muebles']] : []), ['no', 'No']], con = (x) => ['techo', 'altura', 'franja'].includes(x);
  const casa = () => {
  op('anio', '¿La casa es anterior a 2002?', 'Hasta ese año se usó amianto en bajantes, depósitos y placas. Vale para toda la casa', SINO);
  op('vive', '¿Vivirá alguien en la casa durante la obra?', 'Cambia el orden: hay que dejar agua, luz y un inodoro en uso', SINO);
  op('sacar', '¿Por dónde sale el escombro?', 'Vale para toda la casa', [['directo', 'Directo a la calle'], ['ascensor', 'Por el ascensor'], ['escalera', 'Por la escalera']]);
  };
  if (ap) cambios();
  if (demo) {
  op('techoHay', '¿Hay falso techo ahora?', 'Si suena hueco o tiene focos empotrados, casi seguro que sí', SINO);
  if (v('techoHay') === 'si') op('techoQ', '¿Se quita el falso techo?', '', SINO);
  if (v('techoHay') === 'si' && v('techoQ') === 'si') num('techoCam', '¿Cuánto hueco hay por encima?', 'Del falso techo al techo de verdad. Se puede mirar por un foco');
  op('sueloQ', '¿Qué se hace con el suelo actual?', '', [['quitar', 'Se quita'], ['encima', 'Se queda y se pone otro encima'], ...(finalesDe(p, e).some((f) => f.reforma?.acab === 'si' && ponSuelo(f)) ? [] : [['no', 'Se queda como está']])]);
  if (v('sueloQ') === 'quitar') op('morteroQ', '¿Se pica también el mortero de debajo?', 'Hace falta para bajar el nivel o para pasar tubos por el suelo', SINO);
  op('alicHay', '¿Hay azulejo en las paredes?', 'Lo que hay ahora', azulejo);
  if (v('alicHay') === 'altura') num('alicHayH', '¿Hasta qué altura llega el azulejo?', 'Desde el suelo');
  if (con(v('alicHay'))) { otra('par', 'alicHayP', '¿Qué paredes tienen azulejo?', 'Toca en el plano las que lo tienen'); op('alicQ', '¿Qué se hace con ese azulejo?', '', [['quitar', 'Se pica'], ['encima', 'Se queda y se alicata encima'], ['no', 'Se queda como está']]); }
  if (v('sueloQ') === 'quitar' && v('alicHay') !== 'techo') op('rodaQ', '¿Se quita el rodapié?', '', SINO);
  if (!ap) cambios();
  if (!recintos(e).length && (!ap || paredesDe(e, 'tirar').length || finalesDe(p, e).some((f) => !f.igual))) otra('par', 'tirar', '¿Se tira alguna pared entera?', 'Toca las que se tiran. Si separa dos estancias, márcala solo en una', { vacio: true });
  }
  if (fin) {
    if (!e.igual) otra('par', 'nuevas', '¿Qué paredes son nuevas?', 'Toca las que hay que levantar. Si separa dos estancias, márcala solo en una', { vacio: true });
    if (paredesDe(e, 'nuevas').length) op('tabN', '¿De qué son las paredes nuevas?', '', [['pladur', 'De pladur'], ['ladrillo', 'De ladrillo']]);
  }
  const contar = () => { if (demo && !luzVieja(e).length && (finalesDe(p, e).some((f) => f.reforma?.luz === 'nueva') || v('techoQ') === 'si' || paredesDe(e, 'tirar').length || ['mover', 'nueva'].includes(v('luz')))) { otra('cta', 'nLuz', '¿Cuántas luces hay que quitar?', 'Las que hay ahora en el techo y en las paredes. Si no hay, pon 0'); otra('cta', 'nEnch', '¿Cuántos enchufes e interruptores hay que quitar?', 'Si no hay, pon 0'); } };
  if (!nuevo) { contar(); casa(); return r; }
  const dentroN = demo || e.igual, tb = largoTabiques(e) > 0, nv = fin && paredesDe(e, 'nuevas').length > 0; if (tb) nv || op('tabN', '¿De qué es el tabique nuevo?', '', [['pladur', 'De pladur'], ['ladrillo', 'De ladrillo']]); else if (dentroN && !visto) op('tabN', '¿Se levanta algún tabique o murete dentro?', '', [['no', 'No'], ['pladur', 'De pladur'], ['ladrillo', 'De ladrillo']]);
  if (dentroN && !visto && !tb && ['pladur', 'ladrillo'].includes(v('tabN'))) num('tabM', '¿Cuánto mide el tabique nuevo?', 'De largo. Si hay varios, la suma', 50000);
  if (v('tabN') === 'pladur' && (nv || tb || (dentroN && !visto))) { op('tabP', '¿Cuántas placas por cada lado?', 'Una es lo normal. Con dos se oye menos y aguanta más peso', [['1', 'Una'], ['2', 'Dos']]); op('lanaN', '¿Lleva lana de roca por dentro?', 'Va entre los montantes. Aísla del ruido y del frío', [['si', 'Sí'], ['no', 'No']]); }
  if (e.tipo === 'bano' || hayDe(e, 'ducha', 'banera').length) {
    op('ducha', '¿Qué ducha o bañera va a llevar?', '', [['igual', 'La que hay, no se toca'], ['plato', 'Plato apoyado, con escalón'], ['ras', 'Plato empotrado, a ras de suelo'], ['obra', 'Ducha de obra, con sumidero'], ['banera', 'Bañera'], ['no', 'Ninguna']]);
    if (['ras', 'obra'].includes(v('ducha'))) num('duchaF', '¿Cuánto se puede bajar el suelo ahí?', 'Lo que hay hasta el forjado. El desagüe y su pendiente tienen que caber', 1000);
    op('imper', '¿Qué se impermeabiliza?', 'Lámina debajo del azulejo y del suelo', [['ducha', 'La zona de la ducha'], ['todo', 'La ducha y todo el suelo'], ['no', 'Nada']]);
  }
  if (!wc && hayDe(e, 'inodoro').some((m) => ['mueve', 'nuevo'].includes(destino(e, m)))) num('wcM', '¿A cuánto queda el inodoro de la bajante?', 'La distancia por donde iría el tubo', 20000);
  if (agua) op('agua', '¿Se hace nueva toda la fontanería?', 'Tubos de agua y desagües', fin ? [['no', 'No, solo lo que se cambia'], ['nueva', 'Sí, nueva entera']] : [['no', 'Se queda como está'], ['mover', 'Se mueven o añaden puntos'], ['nueva', 'Se hace nueva entera']]);
  op('luz', '¿Se hace nueva toda la electricidad?', 'Puntos de luz, enchufes e interruptores', fin ? [['no', 'No, solo lo que se cambia'], ['nueva', 'Sí, nueva entera']] : [['no', 'Se queda como está'], ['mover', 'Se mueven o añaden puntos'], ['nueva', 'Se hace nueva entera']]);
  if (v('luz') === 'nueva' && !obraDe(e).some((o) => o.tipo === 'cuadro') && !llegaDe(e, 'cuadro').length) num('cuadroM', '¿A cuánto está el cuadro de la luz?', 'Por donde iría el cable, desde el cuadro hasta la puerta de esta estancia', 50000);
  contar();
  if (e.tipo === 'cocina') op('gas', '¿Hay gas en la cocina?', '', [['no', 'No'], ['queda', 'Sí, y se queda'], ['anular', 'Sí, y se anula']]);
  op('techoN', '¿Qué techo va a llevar?', '', [['pladur', 'Pladur continuo'], ['registrable', 'De placas desmontables'], ['pintar', 'El que hay, alisado y pintado'], ['igual', 'Se deja como está']]);
  if (['pladur', 'registrable'].includes(v('techoN'))) num('techoB', '¿Cuánto baja el techo nuevo?', 'Focos normales: de 10 a 20 cm. Focos extraplanos: unos 5 cm', 2000);
  op('alic', '¿Se alicata?', 'El azulejo nuevo', azulejo);
  if (v('alic') === 'altura') num('alicH', '¿Hasta qué altura?', 'Desde el suelo');
  if (con(v('alic'))) {
    otra('par', 'alicP', '¿Qué paredes se alicatan?', 'Toca en el plano las que llevan azulejo');
    op('tamano', '¿Qué tamaño de azulejo os gusta?', 'Sirve para comparar los formatos que menos desperdician', [['p', 'Pequeño, hasta 20 × 20 o 10 × 30'], ['m', 'Mediano, tipo 30 × 60'], ['g', 'Grande, tipo 30 × 90 o 60 × 120'], ['t', 'Me da igual']]);
    otra('fmt', 'formato', '¿Qué formato de azulejo?', 'Calculado con tus paredes, de menos a más desperdicio');
  }
  if (fin ? !e.igual || !deAhora(p, e).some((x) => x.reforma?.sueloQ === 'no') : ['quitar', 'encima'].includes(v('sueloQ'))) {
    op('sueloN', '¿Qué suelo se pone?', '', [['baldosa', 'Baldosa o porcelánico'], ['tarima', 'Tarima o laminado'], ['vinilo', 'Vinílico'], ['micro', 'Microcemento'], ...(fin && !e.igual ? [['igual', 'Se queda el de ahora']] : [])]);
    if (v('sueloN') === 'baldosa') otra('fmt', 'sueloF', '¿Qué formato de baldosa?', 'Calculado con tu suelo, de menos a más desperdicio', { suelo: true });
  }
  if (ponSuelo(e) && v('alic') !== 'techo') op('rodaN', '¿Se pone rodapié?', '', SINO);
  if (v('alic') !== 'techo' || paredesDe(e, 'alicP').length < paredes(e).length) op('pintar', '¿Qué se hace con las paredes sin azulejo?', '', [['pintar', 'Se pintan'], ['alisar', 'Se alisan y se pintan'], ['no', 'Se quedan como están']]);
  casa(); return r;
}
// Las de la estancia de ahora y las de su plano final, seguidas. Cada una lleva su estancia (e) y un id
function preguntasTodas(p, e) {
  const de = (x, i = 0) => preguntasObra(p, x).filter((q) => !R_CASA.includes(q.clave) && !(x.reforma?.acab === 'si' && R_ACAB.includes(q.clave))).map((q) => ({ ...q, e: x, id: (i ? x.id + '.' : '') + q.clave, titulo: (i ? x.nombre + ': ' : '') + q.titulo }));
  return [...de(e), ...finalesDe(p, e).flatMap(de), ...preguntasObra(p, e).filter((q) => R_CASA.includes(q.clave)).map((q) => ({ ...q, e, id: q.clave }))];
}
const faltanTodas = (p, e, tambien = []) => preguntasTodas(p, e).filter((q) => [undefined, ...tambien].includes(respuesta(p, q.e, q.clave)));
const sinContestar = (p, e) => preguntasObra(p, e).filter((q) => respuesta(p, e, q.clave) === undefined), porDecidir = (p, e) => preguntasObra(p, e).filter((q) => [undefined, NOSE].includes(respuesta(p, e, q.clave)));
const paredesDe = (e, k) => { const l = k === 'tirar' && recintos(e).length ? tramos(e).filter((t) => tramoEntero(e, t)).map((t) => t.pared) : e.reforma?.[k], n = paredes(e).length; return Array.isArray(l) ? l.filter((i) => i < n) : ['tirar', 'nuevas'].includes(k) ? [] : paredes(e).map((q) => q.i); };
const numDe = (e, k, def) => typeof e.reforma?.[k] === 'number' ? e.reforma[k] : def;
function textoRespuesta(p, e, q) {
  const v = respuesta(p, e, q.clave); if (v === undefined) return 'Sin contestar'; if (v === NOSE) return 'Por decidir';
  if (q.t === 'cta') return String(v);
  if (q.t === 'op') return q.ops.find((o) => o[0] === v)?.[1] || 'Sin contestar'; if (q.t === 'num') return cota(v) + ' m'; if (q.t === 'fmt') return nombreFormato(v, q.suelo);
  if (q.t === 'par') { const l = paredesDe(e, q.clave), n = paredes(e); return !l.length ? 'Ninguna' : l.length === n.length ? 'Todas' : l.map((i) => n[i].nombre).join(', '); }
  if (q.t === 'ya') return 'Sin contestar';
  const l = q.lista.filter((x) => x[2] !== 'queda').map((x) => `${x[1]}: ${q.destinos[x[2]].toLowerCase()}`).concat(anadidos(p, e, q.clave).map(([, , x]) => `${x.nombre || nombreHueco(x)}: es nuevo`)); return l.length ? l.join('. ') : 'Todo se queda';
}

/* ---- Superficies ---- */
function recorte(poli, x0, y0, x1, y1) { // un contorno, dentro de un rectángulo
  [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]].forEach(([k, c, s]) => {
    const r = []; poli.forEach((a, i) => { const b = poli[(i + 1) % poli.length], da = (a[k] - c) * s, db = (b[k] - c) * s; if (da >= 0) r.push(a); if (da * db < 0) { const f = da / (da - db); r.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } }); poli = r;
  });
  return poli;
}
const areaDe = (l) => Math.abs(l.reduce((s, a, i) => { const b = l[(i + 1) % l.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const cajaDe = (l) => [Math.min(...l.map((p) => p[0])), Math.min(...l.map((p) => p[1])), Math.max(...l.map((p) => p[0])), Math.max(...l.map((p) => p[1]))];
const netaDe = (s) => areaDe(s.poli) - s.fuera.reduce((a, h) => a + areaDe(recorte(s.poli, ...h)), 0);
// Cuánto sube o baja el techo respecto a lo medido
const masTecho = (e) => (e.reforma?.techoHay === 'si' && e.reforma?.techoQ === 'si' ? numDe(e, 'techoCam', 0) : 0) - (['pladur', 'registrable'].includes(respuestas(e).techoN) ? numDe(e, 'techoB', 0) : 0);
// Una pared vista de frente: x desde su esquina izquierda, y desde el suelo
function frente(e, i, y0 = 0, y1 = 1e6, mas = 0, nueva = false) {
  const p = paredes(e)[i], poli = recorte([[0, 0], ...alturas(e, p.p, p.q).map(([x, h]) => [x, Math.max(0, h + mas)]), [p.largo, 0]], 0, y0, p.largo, y1);
  const fuera = e.huecos.filter((h) => h.pared === i && (nueva ? destinoH(e, h) !== 'quita' : destinoH(e, h) !== 'nuevo')).map((h) => [h.dist, piesHueco(h), h.dist + h.ancho, piesHueco(h) + h.alto]);
  tramos(e).forEach((t) => { if (t.pared !== i || tramoEntero(e, t)) return; fuera.push([t.a, 0, t.b, 1e6]); }); // lo que se tira para el recinto nuevo
  const suelto = fuera.filter((h, n) => !tramos(e).some((t) => t.pared === i && !tramoEntero(e, t) && h[3] < 1e6 && (h[0] + h[2]) / 2 > t.a && (h[0] + h[2]) / 2 < t.b));
  return { pared: i, nombre: p.nombre, poli, fuera: suelto };
}
const banda = (e, modo, h) => modo === 'franja' ? [900, 1500] : [0, modo === 'altura' ? h : 1e6]; // la franja de cocina va sobre la encimera
const conAzulejo = (x) => ['techo', 'altura', 'franja'].includes(x);
/* ---- Pilares y vigas ---- Lo que sobresale de la pared: tapa un trozo de ella y pone sus caras. Una cara es como una pared: { cosa, cod, cara, seg: por dónde va en planta, poli, fuera } */
const fijosDe = (e, t) => e.muebles.filter((m) => m.tipo === t && destino(e, m) !== 'quita' && cabeMueble(e, m)), codigoF = (e, m) => (m.tipo === 'pilar' ? 'P' : 'V') + (fijosDe(e, m.tipo).indexOf(m) + 1);
const CARAS = [['abajo', 3, 2], ['derecha', 2, 1], ['arriba', 1, 0], ['izquierda', 0, 3]]; // en orden, dando la vuelta, y de qué esquina a qué esquina se ven de frente
// En qué paredes se apoya: [pared, desde, hasta]
const apoyos = (e, m) => paredes(e).map((p) => { const q = esquinas(m).map((c) => [0, 1].map((k) => c[k] - p.p[k])), a = q.map((c) => c[0] * p.d[0] + c[1] * p.d[1]), d = q.map((c) => -(c[0] * p.n[0] + c[1] * p.n[1])); return [p.i, Math.max(0, Math.min(...a)), Math.min(p.largo, Math.max(...a)), Math.min(...d)]; }).filter((x) => Math.abs(x[3]) <= 30 && x[2] - x[1] > 20);
// Lo que tapan en una pared, con su código
function tapados(e, i) {
  const en = (t) => fijosDe(e, t).flatMap((m) => apoyos(e, m).filter((x) => x[0] === i).map((x) => [m, x])), l = en('pilar').map(([m, x]) => [x[1], 0, x[2], 1e6, codigoF(e, m)]);
  return l.concat(en('viga').filter(([m, x]) => bajaViga(e, m) > 0 && !l.some((q) => x[1] > q[0] - 5 && x[2] < q[2] + 5)).map(([m, x]) => [x[1], altoEn(e, i, (x[1] + x[2]) / 2) - bajaViga(e, m), x[2], 1e6, codigoF(e, m)]));
}
const conSaliente = (e, s) => ({ ...s, fuera: s.fuera.concat(tapados(e, s.pared)) });
function carasDe(e, m, y0 = 0, y1 = 1e6, mas = 0) {
  const c = esquinas(m), d = distancias(e, m), cod = codigoF(e, m), pil = m.tipo === 'pilar', vis = pil ? 0 : (bajaViga(e, m) || 0) - (camara(e) - masTecho(e)), pon = (cara, seg, poli) => ({ cosa: m, cod, cara, seg, nombre: `${pil ? 'Pilar' : 'Viga'} ${cod}, ${cara}`, poli, fuera: [] });
  if (!pil && !(vis > 5)) return []; const l = CARAS.filter(([k]) => d[k] > 30).map(([k, a, b]) => { const L = Math.hypot(c[b][0] - c[a][0], c[b][1] - c[a][1]); return pon(k, [c[a], c[b]], pil ? recorte([[0, 0], ...alturas(e, c[a], c[b]).map(([x, h]) => [x, Math.max(0, h + mas)]), [L, 0]], 0, y0, L, y1) : [[0, 0], [0, vis], [L, vis], [L, 0]]); });
  if (!pil) { const L = Math.max(m.w, m.d), b = Math.min(m.w, m.d), t = cajaMueble(m), q = t.w >= t.d ? [[t.x, m.y], [t.x + t.w, m.y]] : [[m.x, t.y], [m.x, t.y + t.d]]; l.push(pon('por debajo', q, [[0, 0], [0, b], [L, b], [L, 0]])); }
  return l.filter((s) => s.poli.length > 2);
}
// Los pilares van con la pared en la que se apoyan; uno suelto, si se alicatan todas o si se pide. Las vigas, solo si el azulejo llega al techo
const seAlicata = (e, m, ps, r) => { const a = apoyos(e, m); if (m.tipo === 'viga') return r.alic === 'techo' && r.alicV !== 'no' && (a.some((x) => ps.includes(x[0])) || r.alicV === 'si'); return r.alicC !== 'no' && (a.length ? a.some((x) => ps.includes(x[0])) : r.alicC === 'si' || ps.length === paredes(e).length); };
// Metros de esquina que se rematan con cantonera: [largo de cada una]
function esquinasF(sups) {
  const r = []; [...new Set(sups.map((s) => s.cosa).filter(Boolean))].forEach((m) => {
    const l = sups.filter((s) => s.cosa === m), de = (k) => l.find((s) => s.cara === k); if (m.tipo === 'viga') return l.forEach((s) => { if (s.cara !== 'por debajo') r.push(cajaDe(s.poli)[2]); });
    CARAS.forEach(([k], i) => { const a = de(k), b = de(CARAS[(i + 1) % 4][0]); if (a && b) { const c = cajaDe(a.poli); r.push(c[3] - c[1]); } });
  }); return r;
}
const cantoneras = (l) => Math.ceil(l.reduce((s, h) => s + (h > 2500 ? h / 2500 : 1 / Math.floor(2500 / Math.max(50, h))), 0) - 1e-9); // en barras de 2,50
function alicatadoViejo(e) { const r = e.reforma || {}, t = paredesDe(e, 'tirar'), b = banda(e, r.alicHay, numDe(e, 'alicHayH', 2000)), l = conAzulejo(r.alicHay) ? paredesDe(e, 'alicHayP').filter((i) => !t.includes(i)) : []; return l.map((i) => conSaliente(e, frente(e, i, ...b))).concat(l.length ? fijosDe(e, 'pilar').filter((m) => destino(e, m) !== 'nuevo' && apoyos(e, m).some((x) => l.includes(x[0]))).flatMap((m) => carasDe(e, m, ...b)) : []); }
function alicatadoNuevo(e) {
  const r = respuestas(e), t = paredesDe(e, 'tirar'), b = [...banda(e, r.alic, numDe(e, 'alicH', 2000)), masTecho(e)], l = conAzulejo(r.alic) ? paredesDe(e, 'alicP').filter((i) => !t.includes(i)) : []; if (!l.length) return [];
  return l.map((i) => conSaliente(e, frente(e, i, ...b, true))).concat(['pilar', 'viga'].flatMap((q) => fijosDe(e, q)).filter((m) => seAlicata(e, m, l, r)).flatMap((m) => carasDe(e, m, ...b))).filter((s) => s.poli.length > 2);
}
// Por paredes, pilares y vigas, para las listas: [nombre, m²]
const porPieza = (l) => { const m = new Map(); l.forEach((s) => { const k = s.cosa ? `${s.cosa.tipo === 'pilar' ? 'del pilar' : 'de la viga'} ${s.cod}` : `de la pared ${letraP(s.pared)}`; m.set(k, (m.get(k) || 0) + netaDe(s)); }); return [...m]; };
const rectDe = (m) => { const b = cajaMueble(m); return [b.x, b.y, b.x + b.w, b.y + b.d]; };
function sueloDe(e, nuevo) {
  const plato = !['obra', 'no', 'igual'].includes(e.reforma?.ducha), quita = e.muebles.filter((m) => m.tipo === 'pilar' || (['ducha', 'banera'].includes(m.tipo) && (nuevo ? destino(e, m) !== 'quita' && (plato || e.reforma?.ducha === 'igual') : destino(e, m) !== 'nuevo')));
  return { nombre: 'Suelo', poli: vertices(e) || [], fuera: quita.map(rectDe) };
}
const zonaDucha = (e) => hayDe(e, 'ducha', 'banera').filter((m) => destino(e, m) !== 'quita');

/* ---- Azulejos: cuántas piezas hacen falta de verdad ----
   Se reparte desde la esquina izquierda y desde el suelo, a junta seguida. Las piezas de dentro van enteras; las cortadas se sacan
   de los recortes que sobran, sin girarlos, y solo si no hay ninguno que valga se abre otra pieza. */
const FORMATOS = [[100, 100, 'p'], [150, 150, 'p'], [200, 200, 'p'], [75, 150, 'p'], [75, 300, 'p'], [100, 300, 'p'], [300, 300, 'm'], [300, 600, 'm'], [330, 550, 'm'], [250, 750, 'm'], [600, 600, 'g'], [300, 900, 'g'], [330, 1000, 'g'], [400, 1200, 'g'], [600, 1200, 'g']];
const FORMATOS_S = [[300, 300], [450, 450], [600, 600], [750, 750], [300, 600], [600, 1200], [200, 1200]], JUNTA = 2, CORTE = 3;
const cm = (n) => String(n / 10).replace('.', ','), partesF = (f) => { const m = /^(\d{2,4})x(\d{2,4})$/.exec(f); return m && +m[1] >= 50 && +m[2] >= 50 ? [+m[1], +m[2]] : null; };
const tipoFormato = ([w, h]) => w === h ? 'c' : h > w ? 'v' : 'h', TIPOS_F = { c: 'Cuadrado', v: 'Rectangular en vertical', h: 'Rectangular en horizontal' }, TIPOS_S = { c: 'Cuadrada', v: 'Con el lado largo de arriba abajo', h: 'Con el lado largo de izquierda a derecha' };
function nombreFormato(f, suelo) { const p = partesF(f); if (!p) return 'Por decidir'; const t = tipoFormato(p); return `${cm(Math.min(...p))} × ${cm(Math.max(...p))} cm${t === 'c' ? '' : suelo ? ', ' + TIPOS_S[t].toLowerCase() : t === 'v' ? ' en vertical' : ' en horizontal'}`; }
// s.at: cuánto se corre en esa superficie, si va por su cuenta. q: { j: junta, x e y: cuánto se corre, t: trabada, ver: lista donde dejar las piezas cortadas }
function despiece(sups, w, h, q = {}) {
  const j = q.j ?? JUNTA, ver = q.ver; let enteras = 0, neta = 0, tira = Infinity; const cortes = [];
  sups.forEach((s) => {
    if (s.poli.length < 3) return; const c = cajaDe(s.poli); neta += netaDe(s);
    for (const [x, y, pw = w, ph = h] of puestas(c, w, h, { ...q, j, ...(s.at && { x: s.at[0], y: s.at[1] }) })) {
      const q = recorte(s.poli, x, y, x + pw, y + ph); if (q.length < 3) continue; let b = cajaDe(q);
      for (const f of s.fuera) { // un hueco que cruza la pieza de lado a lado la acorta; si solo muerde una esquina, la pieza se gasta igual
        if (f[0] <= b[0] + 1 && f[2] >= b[2] - 1) { if (f[1] <= b[1] + 1) b[1] = Math.max(b[1], f[3]); else if (f[3] >= b[3] - 1) b[3] = Math.min(b[3], f[1]); }
        else if (f[1] <= b[1] + 1 && f[3] >= b[3] - 1) { if (f[0] <= b[0] + 1) b[0] = Math.max(b[0], f[2]); else if (f[2] >= b[2] - 1) b[2] = Math.min(b[2], f[0]); }
      }
      const bw = b[2] - b[0], bh = b[3] - b[1]; if (bw <= 5 || bh <= 5) continue;
      if (bw >= pw - 5 && bh >= ph - 5) enteras++; else { cortes.push(pw === w ? [bw, bh] : [bh, bw]); if (ver) ver.push(b); tira = Math.min(tira, bw < pw - 5 ? bw : Infinity, bh < ph - 5 ? bh : Infinity); }
    }
  });
  const sobras = []; let abiertas = 0;
  cortes.sort((a, b) => b[0] * b[1] - a[0] * a[1]).forEach(([a, b]) => {
    let k = -1; sobras.forEach((s, i) => { if (s[0] >= a - .5 && s[1] >= b - .5 && (k < 0 || s[0] * s[1] < sobras[k][0] * sobras[k][1])) k = i; });
    const s = k < 0 ? (abiertas++, [w, h]) : sobras.splice(k, 1)[0], dx = s[0] - a - CORTE, dy = s[1] - b - CORTE;
    // se corta por donde quede el recorte más grande
    (dx * s[1] >= dy * s[0] ? [[dx, s[1]], [a, dy]] : [[s[0], dy], [dx, b]]).forEach((r) => { if (r[0] > 20 && r[1] > 20) sobras.push(r); });
  });
  const piezas = enteras + abiertas, m = piezas * w * h;
  return { w, h, f: w + 'x' + h, piezas, neta, merma: m ? Math.max(0, 1 - neta * w * h / ((w + j) * (h + j)) / m) : 0, tira: isFinite(tira) ? tira : 0, pedir: Math.max(Math.ceil(piezas * 1.05), Math.ceil(neta * (q.t === 'espiga' ? 1.15 : 1.1) / (w * h))) };
}
// Todos los formatos, de menos a más desperdicio, con la medida propia (mia) si la hay
const propia = (e, suelo) => partesF(e.reforma?.[suelo ? 'sueloFM' : 'formatoM']);
const compara = (sups, tamano, suelo, mia, q, lista) => (suelo ? lista || FORMATOS_S : FORMATOS.filter((f) => !['p', 'm', 'g'].includes(tamano) || f[2] === tamano)).filter((f) => !mia || Math.min(...mia) !== f[0] || Math.max(...mia) !== f[1]).concat(mia ? [[Math.min(...mia), Math.max(...mia)]] : []).flatMap(([a, b]) => a === b ? [[a, b]] : [[a, b], [b, a]]).map(([w, h]) => ({ ...despiece(sups, w, h, q), mia: !!mia && Math.min(w, h) === Math.min(...mia) && Math.max(w, h) === Math.max(...mia) })).sort((x, y) => x.merma - y.merma || y.w * y.h - x.w * x.h);
const mejores = (l) => ['c', 'v', 'h'].map((t) => l.find((x) => tipoFormato([x.w, x.h]) === t)).filter(Boolean);
const porciento = (x) => Math.round(x * 100) + ' %';

/* Puerta nueva. La hoja, la mayor de las normales que cabe: el premarco deja 5 cm más que ella */
const HOJAS = [925, 825, 725, 625];
function matPuerta(e, h) {
  const hoja = h.alto >= 2070 && h.alto <= 2250 && h.ancho < 1050 && HOJAS.find((x) => x + 50 <= h.ancho), n = hoja ? `de ${cm(hoja)} cm` : `a medida, para hueco de ${cota(h.ancho)} × ${cota(h.alto)} m`, m = Math.ceil(2 * (2 * h.alto + h.ancho + 200) / 1000);
  return h.abre === 'corredera' ? { pre: [[`Armazón para puerta corredera ${n}`, 1, 'ud']], pone: [[`Puerta corredera ${n}`, 1, 'ud'], ['Tapajuntas', m, 'm'], ['Uñero y cierre para corredera', 1, 'ud']] }
    : { pre: [[`Premarco para puerta ${n}`, 1, 'ud'], ['Patillas o tornillos para fijar el premarco', 6, 'ud']], pone: [[`Puerta con su marco (block) ${n}`, 1, 'ud'], ['Tapajuntas', m, 'm'], [`Manilla${e.tipo === 'bano' ? ' con condena' : ''}`, 1, 'ud'], ['Espuma para fijar el marco, botes', 1, 'ud']] };
}
const puertasNuevas = (e) => e.huecos.filter((h) => h.tipo === 'puerta' && !abierto(h) && !paredesDe(e, 'tirar').includes(h.pared) && ['cambia', 'nuevo'].includes(destinoH(e, h)));

/* ---- Partidas ---- { fase, quita, n: qué, c: cantidad, u: unidad, m3: escombro en su sitio, mat: lo que gasta, compra: es material de otra partida, punto: el planning lo cuenta con sus tubos } */
const FASES = ['Antes de empezar', 'Quitar y picar', 'Albañilería', 'Fontanería, desagües y electricidad', 'Techo y pladur', 'Impermeabilizar', 'Alicatar', 'Suelo', 'Pintura', 'Montar y rematar'];
const ESPESOR = { azulejo: 30, suelo: 30, mortero: 50, techo: 20 }, ESPONJA = 1.4; // supuestos, van escritos en el PDF
function partidas(e) {
  const r = respuestas(e), l = [], m = mediciones(e); if (!m) return l;
  const pon = (fase, quita, n, c, u, m3 = 0) => { const x = { fase, quita, n, c, u, m3 }; if (u === 'ud' ? c > 0 : c > .004) l.push(x); return x; }, M = 1e6, suma = (s) => s.reduce((a, x) => a + netaDe(x), 0) / M, S = { quita: true };
  const tirar = paredesDe(e, 'tirar'), suelo = m.suelo / M, viejo = netaDe(sueloDe(e)) / M;
  if (r.techoHay === 'si' && r.techoQ === 'si') pon(1, S.quita, 'Quitar falso techo', suelo, 'm²', suelo * ESPESOR.techo / 1000);
  if (r.alicQ === 'quitar') { const a = suma(alicatadoViejo(e)); pon(1, true, 'Picar azulejo de paredes', a, 'm²', a * ESPESOR.azulejo / 1000); }
  if (r.sueloQ === 'quitar') { pon(1, true, 'Quitar suelo', viejo, 'm²', viejo * ESPESOR.suelo / 1000); if (r.morteroQ === 'si') pon(1, true, 'Picar mortero del suelo', viejo, 'm²', viejo * ESPESOR.mortero / 1000); }
  if (r.sueloQ === 'quitar' && r.alicHay !== 'techo' && r.rodaQ === 'si') pon(1, true, 'Quitar rodapié', m.rodapie / 1000, 'm');
  tirar.forEach((i) => { const s = frente(e, i), a = netaDe(s) / M; pon(1, true, 'Tirar pared: ' + s.nombre.toLowerCase(), a, 'm²', a * e.muro / 1000); });
  tiradoParcial(e).forEach((t) => pon(1, true, t.n, t.a, 'm²', t.a * t.grosor / 1000));
  const cuenta = (lista, f) => { const c = new Map(); lista.forEach((x) => { const k = f(x); c.set(k, (c.get(k) || 0) + 1); }); return [...c]; };
  cuenta(e.muebles.filter((x) => seVa(destino(e, x))), (x) => (destino(e, x) === 'mueve' ? 'Desmontar y guardar: ' : 'Desmontar y retirar: ') + x.nombre.toLowerCase()).forEach(([n, c]) => pon(1, true, n, c, 'ud'));
  cuenta(e.huecos.filter((h) => !abierto(h) && !tirar.includes(h.pared) && seVa(destinoH(e, h))), (h) => `Quitar ${nombreHueco(h).toLowerCase()} con su marco, ${cota(h.ancho)} × ${cota(h.alto)} m`).forEach(([n, c]) => pon(1, true, n, c, 'ud'));
  const nuevas = esFinal(e) ? paredesDe(e, 'nuevas') : [];
  e.huecos.filter((h) => destinoH(e, h) === 'nuevo' && !tirar.includes(h.pared) && !nuevas.includes(h.pared)).forEach((h) => { const a = h.ancho * h.alto / M; pon(1, true, `Abrir hueco para ${nombreHueco(h).toLowerCase()}, ${cota(h.ancho)} × ${cota(h.alto)} m`, a, 'm²', a * e.muro / 1000); });
  if (['ras', 'obra'].includes(r.ducha)) { const a = zonaDucha(e).reduce((s, x) => s + x.w * x.d, 0) / M; pon(1, true, `Rebajar el suelo para la ducha${typeof r.duchaF === 'number' ? `, ${cota(r.duchaF)} m de fondo` : ''}`, a, 'm²', Math.max(0, a * (numDe(e, 'duchaF', 100) - (r.sueloQ === 'quitar' ? ESPESOR.suelo + (r.morteroQ === 'si' ? ESPESOR.mortero : 0) : 0)) / 1000)); }
  if (!esFinal(e)) {
    const viejos = luzVieja(e).filter((o) => destinoL(e, o) !== 'queda'), c = cables(e, viejos).l.reduce((s, x) => s + x.tubo, 0); recuento(viejos).forEach((x) => pon(1, true, 'Quitar ' + x.nombre.replace(/^./, (q) => q.toLowerCase()), x.n, 'ud')); if (c) { pon(1, true, 'Quitar cables y tubos viejos', c, 'm'); l[l.length - 1].ap = 1; }
    if (!luzVieja(e).length) { if (r.nLuz > 0) pon(1, true, 'Quitar luces, con su cable', r.nLuz, 'ud'); if (r.nEnch > 0) pon(1, true, 'Quitar enchufes e interruptores, con su cable', r.nEnch, 'ud'); }
  }
  if (!esFinal(e)) recuento(obraDe(e).filter((o) => !o.nuevo && !luzVieja(e).includes(o) && destinoL(e, o) !== 'queda')).forEach((x) => pon(1, true, 'Anular ' + x.nombre.replace(/^./, (q) => q.toLowerCase()), x.n, 'ud'));
  // Lo nuevo
  if (nuevas.length) pon(2, false, 'Paredes nuevas' + (['pladur', 'ladrillo'].includes(r.tabN) ? ' de ' + r.tabN : ''), nuevas.reduce((s, i) => s + netaDe(frente(e, i, 0, 1e6, 0, true)) / M, 0), 'm²').tab = r.tabN === 'pladur';
  const alto = (Math.min(...paredes(e).flatMap((p) => alturas(e, p.p, p.q).map((x) => x[1]))) + masTecho(e)) / 1000;
  const tb = largoTabiques(e); if (tb) pon(2, false, `Tabique nuevo${['pladur', 'ladrillo'].includes(r.tabN) ? ' de ' + r.tabN : ''}, ${cota(tb)} m de largo`, tb / 1000 * (e.alto + masTecho(e)) / 1000, 'm²').tab = r.tabN === 'pladur';
  else if ((!esFinal(e) || e.igual) && ['pladur', 'ladrillo'].includes(r.tabN) && r.tabM > 0) pon(2, false, `Tabique nuevo de ${r.tabN}, ${cota(r.tabM)} m de largo`, r.tabM / 1000 * (e.alto + masTecho(e)) / 1000, 'm²').tab = r.tabN === 'pladur';
  e.huecos.filter((h) => ['quita', 'mueve'].includes(destinoH(e, h)) && !tirar.includes(h.pared)).forEach((h) => pon(2, false, `Tapar hueco de ${nombreHueco(h).toLowerCase()}`, h.ancho * h.alto / M, 'm²'));
  puertasNuevas(e).forEach((h) => { pon(2, false, `Colocar ${h.abre === 'corredera' ? 'el armazón de la' : 'el premarco de la'} puerta, hueco de ${cota(h.ancho)} × ${cota(h.alto)} m`, 1, 'ud').mat = matPuerta(e, h).pre; });
  if (r.agua === 'nueva') pon(3, false, 'Fontanería y desagües nuevos', 1, 'ud').punto = 1; if (r.luz === 'nueva') pon(3, false, 'Instalación eléctrica nueva', 1, 'ud').punto = 1; if (r.gas === 'anular') pon(3, false, 'Anular la toma de gas', 1, 'ud');
  recuento(conMeca(e, obraEnOrden(e).filter((o) => o.nuevo || recable(e, o))).map((o) => ({ ...o, nuevo: true }))).forEach((x) => { const luz = ['punto', 'foco', 'led', 'aplique', 'espejo', 'aire', 'termo', 'extractor', 'extractorP', 'maquina', 'cassette'].includes(x.o.tipo), tubo = ['reja', 'rejaP', 'imp', 'impP', 'ret', 'retP'].includes(x.o.tipo); pon(3, false, (luz ? 'Toma para ' : tubo ? 'Tubo de aire para ' : '') + (luz || tubo ? x.nombre.replace(/^./, (c) => c.toLowerCase()) : x.nombre), x.n, 'ud').punto = !tubo; if (luz || tubo) pon(9, false, 'Montar ' + x.nombre.replace(/^./, (c) => c.toLowerCase()) + (x.w ? ` (${cota(x.w)} m)` : ''), x.n, 'ud'); });
  if (!aparte(e)) { // cables de lo nuevo, o de todo si la instalación es nueva
    const c = cables(e, obraDe(e).filter((o) => o.nuevo || r.luz === 'nueva' || recable(e, o))), ap = (...x) => { Object.assign(pon(3, false, ...x), { ap: 1, compra: 1 }); };
    c.l.forEach((x) => x.s === 'datos' ? ap('Cable de TV y datos', x.tubo, 'm') : x.hilos.forEach(([h, m]) => { ap(`Cable ${HILOS[h][0]} de ${x.s} mm², ${HILOS[h][1]}: ${x.uso}`, m, 'm'); l[l.length - 1].hilo = h; l[l.length - 1].s = x.s; l[l.length - 1].uso = x.uso; })); if (c.l.length) ap('Tubo corrugado para los cables', c.l.reduce((s, x) => s + x.tubo, 0), 'm'); if (c.rozas > .01) ap('Rozas en paredes para bajar los cables', c.rozas, 'm');
  }
  if (bajaTecho(e)) { const lr = enTecho(e) ? rieles(e).reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0) / 1000 : 0, lp = paredes(e).reduce((s, q) => s + q.largo, 0) / 1000;
    pon(4, false, r.techoN === 'pladur' ? `Falso techo de pladur${humeda(e) ? ', placa para humedad' : ''}` : 'Falso techo de placas desmontables', suelo, 'm²').mat = [[r.techoN === 'pladur' ? `Placa de yeso ${humeda(e) ? 'para humedad' : 'normal'}` : 'Placas desmontables', suelo * GASTA.placa, 'm²'], ...(lr ? matTecho(e, suelo, lr, lp) : [['Perfil de borde', lp, 'm']])];
    if (lr) { pon(4, false, `Rieles del falso techo, cada ${rielesCada(e) / 10} cm`, lr, 'm').compra = 1; pon(4, false, 'Perfil alrededor del falso techo', lp, 'm').compra = 1; }
  }
  if (enTecho(e)) {
    fososDe(e).forEach((f) => { pon(4, false, `Foso de ${cota(f.w)} × ${cota(f.d)} m, sube ${cota(f.sube)} m`, 1, 'ud'); }); pon(4, false, 'Cantos de los fosos', fososDe(e).reduce((s, f) => s + 2 * (f.w + f.d), 0) / 1000, 'm').mat = matFosos(e); pon(4, false, r.oscuro === 'led' ? 'Oscuro para las tiras LED' : `Oscuro en ${paredesOscuro(e).length === paredes(e).length ? 'todas las paredes' : `la${paredesOscuro(e).length > 1 ? 's paredes' : ' pared'} ${paredesOscuro(e).map(letraP).join(', ')}`}`, metrosOscuro(e) / 1000, 'm').mat = matOscuro(e);
  }
  const ducha = zonaDucha(e), pie = ducha.reduce((s, x) => { const d = distancias(e, x), b = cajaMueble(x); return s + Object.keys(LADOS).reduce((a, k) => a + (Math.abs(d[k]) <= 30 ? LADOS[k][0] ? b.d : b.w : 0), 0); }, 0) / 1000, areaD = ducha.reduce((s, x) => s + x.w * x.d, 0) / M;
  if (['ducha', 'todo'].includes(r.imper)) { pon(5, false, r.imper === 'todo' ? 'Impermeabilizar todo el suelo' : 'Impermeabilizar el suelo de la ducha', r.imper === 'todo' ? suelo : areaD, 'm²').mat = [['Lámina o impermeabilizante', (r.imper === 'todo' ? suelo : areaD) * GASTA.lamina, 'm²']]; const a = pie * Math.min(2, alto); pon(5, false, 'Impermeabilizar las paredes de la ducha, hasta 2,00 m', a, 'm²').mat = [['Lámina o impermeabilizante', a * GASTA.lamina, 'm²']]; }
  const al = alicatadoNuevo(e), nuevo = suma(al);
  gruposA(e, al).forEach(({ g, q, al: l }, i) => { // uno por cada alicatado
    const a = suma(l), d = q && despiece(l, q.w, q.h, q), n = nombreFormato(g.f).replace(/ en .*/, '');
    pon(6, false, 'Alicatar' + (q ? ` con azulejo de ${nombreA(g)}` : ''), a, 'm²').mat = [...(d ? [[`Azulejo de ${n}`, d.pedir, 'ud'], ['Junta para azulejo', a * kgJunta(q.w, q.h, q.j), 'kg']] : []), ['Cemento cola', a * GASTA.cola, 'kg'], ...(i ? [] : [['Cantonera para esquinas, barras de 2,50 m', cantoneras(esquinasF(al)), 'ud']])].filter((x) => x[1]); if (d) pon(6, false, `Azulejos que hay que pedir, de ${n}`, d.pedir, 'ud').compra = 1;
  });
  if (ponSuelo(e)) {
    const s = sueloDe(e, true), a = netaDe(s) / M, fs = colocacion(e), lama = conLama(r.sueloN), pide = fs ? despiece([s], fs.w, fs.h, fs).pedir : 0;
    pon(7, false, ({ baldosa: 'Poner baldosa' + (fs ? ` de ${nombreFormato(r.sueloF, true)}` : ''), tarima: 'Poner tarima o laminado' + (fs ? ` de ${nombreFormato(r.sueloF, true)}` : ''), vinilo: 'Poner suelo vinílico' + (fs ? ` de ${nombreFormato(r.sueloF, true)}` : ''), micro: 'Microcemento en el suelo' })[r.sueloN] || 'Poner suelo', a, 'm²').mat = [...(fs ? [[`${lama ? 'Lama' : 'Baldosa'} de ${nombreFormato(r.sueloF).replace(/ en .*/, '')}`, pide, 'ud']] : []), ...(lama ? [['Manta para debajo del suelo', a * 1.05, 'm²']] : r.sueloN === 'baldosa' ? [['Cemento cola', a * GASTA.cola, 'kg'], ['Junta para suelo', fs ? a * kgJunta(fs.w, fs.h, juntaDe(e, true)) : 0, 'kg']] : [])]; if (fs) pon(7, false, `${lama ? 'Lamas' : 'Baldosas'} que hay que pedir, de ${nombreFormato(r.sueloF).replace(/ en .*/, '')}`, pide, 'ud').compra = 1;
    if (r.rodaN === 'si' && r.alic !== 'techo') pon(7, false, 'Rodapié nuevo', m.rodapie / 1000, 'm');
  }
  if (['pintar', 'alisar'].includes(r.pintar)) { const a = suma(paredes(e).filter((p) => !tirar.includes(p.i)).map((p) => conSaliente(e, frente(e, p.i, 0, 1e6, masTecho(e), true))).concat(['pilar', 'viga'].flatMap((t) => fijosDe(e, t)).flatMap((m) => carasDe(e, m, 0, 1e6, masTecho(e))))) - nuevo - (r.alicQ === 'no' ? suma(alicatadoViejo(e)) : 0); if (r.pintar === 'alisar') pon(8, false, 'Alisar paredes', a, 'm²').mat = [['Pasta de alisar', a * GASTA.alisar, 'kg']]; pon(8, false, 'Pintar paredes', a, 'm²').mat = [['Pintura para paredes, dos manos', a * GASTA.pintura, 'l']]; }
  if (['pladur', 'pintar'].includes(r.techoN)) { const a = r.techoN === 'pladur' ? suelo : m.techo / M; if (r.techoN === 'pintar') pon(8, false, 'Alisar techo', a, 'm²').mat = [['Pasta de alisar', a * GASTA.alisar, 'kg']]; pon(8, false, 'Pintar techo', a, 'm²').mat = [['Pintura para techo, dos manos', a * GASTA.pintura, 'l']]; }
  const dn = { plato: 'Colocar plato de ducha apoyado', ras: 'Colocar plato de ducha a ras de suelo', obra: 'Formar pendientes y poner el sumidero', banera: 'Colocar bañera' }[r.ducha]; if (dn) pon(r.ducha === 'obra' ? 2 : 9, false, dn, 1, 'ud');
  cuenta(e.muebles.filter((x) => ['cambia', 'mueve', 'nuevo'].includes(destino(e, x)) && !['pilar', 'viga', 'tabique'].includes(x.tipo) && !(dn && ['ducha', 'banera'].includes(x.tipo))), (x) => 'Montar: ' + x.nombre.toLowerCase()).forEach(([n, c]) => pon(9, false, n, c, 'ud'));
  puertasNuevas(e).forEach((h) => { pon(9, false, `Colocar puerta nueva, hueco de ${cota(h.ancho)} × ${cota(h.alto)} m`, 1, 'ud').mat = matPuerta(e, h).pone; });
  cuenta(e.huecos.filter((h) => h.tipo !== 'puerta' && !abierto(h) && !tirar.includes(h.pared) && ['cambia', 'nuevo'].includes(destinoH(e, h))), (h) => `Colocar ${nombreHueco(h).toLowerCase()} nueva, hueco de ${cota(h.ancho)} × ${cota(h.alto)} m`).forEach(([n, c]) => pon(9, false, n, c, 'ud'));
  // Con plano final, en la estancia de ahora solo queda lo que se quita, y en la final, lo que se pone
  const obraNueva = (x) => /^(Rebajar|Abrir) /.test(x.n);
  return l.filter((x) => esFinal(e) ? !x.quita || obraNueva(x) : !aparte(e) || (x.quita ? !obraNueva(x) : /^Tapar /.test(x.n))).sort((a, b) => a.fase - b.fase);
}
const escombro = (l) => { const m = l.reduce((s, x) => s + x.m3, 0); return { sitio: m, suelto: m * ESPONJA }; };
const cantidad = (x, ap = '') => (x.u !== 'ud' && (ap || x.ap) ? '~' : '') + (x.u === 'ud' ? `${x.c} ud` : `${decimales(x.c)} ${x.u}`);

// Lo que hay que comprobar antes o durante la obra
function avisosReforma(p, e) {
  const r = respuestas(e), nuevo = !aparte(e), a = [], humedo = ['bano', 'cocina'].includes(e.tipo), baja = ['pladur', 'registrable'].includes(r.techoN), ds = zonaDucha(e);
  if (!esFinal(e)) claroL(e).filter((x) => x[0]).forEach((x) => a.push(x[1]));
  olvidos(p, e).forEach((x) => a.push(x[1]));
  if (faltanR(e)) a.push('Faltan medidas del recinto nuevo: ponlas en el plano en bruto');
  recintos(e).filter((x) => x.tira && !x.aprox.alto && Math.abs(x.alto - e.alto) > 5).forEach((x) => a.push(`El techo del recinto nuevo está a ${cota(x.alto)} m y el de la habitación a ${cota(e.alto)} m: el planning cuenta todo con el de la habitación`));
  if (recintos(e).length && e.techo) a.push('El techo inclinado no pasa al plano ampliado: ahí las alturas son las del punto más alto');
  if (paredesDe(e, 'tirar').length || tramos(e).length || e.huecos.some((h) => destinoH(e, h) === 'nuevo' && !paredesDe(e, 'nuevas').includes(h.pared))) a.push('Antes de tirar o abrir paredes, que un técnico confirme que no son de carga. Suele hacer falta permiso del ayuntamiento');
  if (!nuevo && !finalesDe(p, e).length) a.push('Falta poner cómo va a quedar: sin eso no se calcula lo que se pone');
  if (!nuevo && finalesDe(p, e).length && obraDe(e).some((o) => o.nuevo && !o.mueble)) a.push('Hay luces o tomas marcadas como nuevas en el plano de ahora: di en las preguntas de la obra si ya están');
  if (esFinal(e) && !e.huecos.some((h) => h.tipo === 'puerta')) a.push('El plano final no tiene ninguna puerta ni paso: añádelos');
  if (r.techoHay === 'si' && r.techoQ === 'si') a.push('Con el falso techo se quitan también sus luces y cables. Antes, cortar la luz y comprobar que no hay tensión');
  if (nuevo && r.techoHay === 'si' && r.techoQ === 'si' && r.luz === 'no') a.push('Has puesto que la electricidad se queda como está, pero al quitar el falso techo hay que rehacer las luces del techo');
  if (r.luz === 'nueva' && typeof r.cuadroM !== 'number' && !obraDe(e).some((o) => o.tipo === 'cuadro') && !llegaDe(e, 'cuadro').length) a.push('Falta la distancia al cuadro de la luz: los metros de cable no la incluyen');
  if (r.techoHay === 'si' && r.techoQ === 'si' && typeof r.techoCam !== 'number') a.push('Falta medir el hueco por encima del falso techo: las alturas nuevas pueden cambiar');
  if (baja && typeof r.techoB !== 'number') a.push('Falta decidir cuánto baja el techo: el azulejo y la pintura pueden cambiar');
  const dc = techoDC(e); if (dc) a.push(dc + '. En una casa que ya existe puede haber excepciones: que lo confirme un técnico');
  if (baja && obraDe(e).some((o) => o.tipo === 'foco' && o.nuevo) && numDe(e, 'techoB', 1e4) < 100) a.push('Con menos de 10 cm de hueco, los focos tienen que ser extraplanos');
  if (r.sueloQ === 'encima') a.push('Al poner suelo encima sube el nivel: revisa las puertas y el escalón con las otras estancias');
  if (['ras', 'obra'].includes(r.ducha)) { a.push('Ducha a ras de suelo: comprueba que el desagüe y su pendiente caben sin tocar el forjado'); if (r.imper !== 'ducha' && r.imper !== 'todo') a.push('Una ducha a ras de suelo necesita impermeabilizarse'); }
  if (['plato', 'ras', 'obra', 'banera'].includes(r.ducha) && !ds.length) a.push('La ducha o bañera no está en el plano: colócala para poder calcular su parte');
  const wc = esFinal(e) && bajanteEn(p, e); if (esFinal(e) && fijo(e)) avisosReparto(p, e).forEach((x) => a.push(x[0]));
  if (!wc && r.wcM > 1000) a.push(`El inodoro queda a ${cota(r.wcM)} m de la bajante. A más de 1 m, el tubo necesita pendiente: comprueba que cabe`);
  if (!wc && nuevo && hayDe(e, 'inodoro').some((m) => ['mueve', 'nuevo'].includes(destino(e, m))) && typeof r.wcM !== 'number') a.push('Falta medir la distancia del inodoro a la bajante');
  if (nuevo) avisosAire(e).forEach((x) => a.push(x));
  if (['mover', 'nueva'].includes(r.luz) && !obraDe(e).some((o) => o.nuevo && ['luz', 'ele'].includes(OBRA[o.tipo][0]))) a.push('Falta marcar en el plano dónde van los puntos de luz y los enchufes nuevos');
  if (['mover', 'nueva'].includes(r.agua) && !obraDe(e).some((o) => o.nuevo && OBRA[o.tipo][0] === 'agua')) a.push('Falta marcar en el plano dónde van las tomas de agua y los desagües nuevos');
  if (r.ducha === 'obra' && !obraDe(e).some((o) => o.tipo === 'sumidero')) a.push('Falta marcar en el plano el sumidero de la ducha');
  if (['queda', 'anular'].includes(r.gas)) a.push('El gas solo lo puede tocar un instalador autorizado');
  if (r.luz === 'nueva') a.push('La instalación eléctrica nueva necesita un electricista autorizado y su boletín');
  gruposA(e).forEach(({ g, q, al }) => { const d = q && despiece(al, q.w, q.h, q); if (d && d.tira && d.tira < 50) a.push(`Con el azulejo de ${nombreFormato(g.f)} sale alguna tira de menos de 5 cm: muévelo o céntralo en la pared`); });
  const cs = colocacion(e), ds2 = cs && despiece([sueloDe(e, true)], cs.w, cs.h, cs); if (ds2 && ds2.tira && ds2.tira < 50) a.push(`En el suelo sale alguna tira de menos de 5 cm: mueve la rejilla para evitarlo`);
  avisosTecho(e).forEach((x) => a.push(x)); return a;
}
function avisosCasa(p) {
  const r = p.reforma || {}, a = [];
  if (r.anio === 'si' || r.anio === NOSE) a.push('Casa que puede ser anterior a 2002: antes de demoler, comprueba que no hay amianto en bajantes, tubos, depósitos o placas. Si lo hay o hay dudas, no lo toques: lo retira una empresa inscrita en el RERA');
  if (r.vive === 'si') a.push('Hay gente viviendo: dejar cada día agua, luz y un inodoro en uso, y cerrar la zona de obra para el polvo');
  if (r.sacar === 'ascensor') a.push('Escombro por el ascensor: protegerlo, avisar a la comunidad y sacarlo en sacos pequeños'); if (r.sacar === 'escalera') a.push('Escombro por la escalera: protegerla, avisar a la comunidad y sacarlo en sacos pequeños');
  return a;
}
const conReforma = (e) => tramos(e).length > 0 || Object.entries(e.reforma || {}).some(([k, v]) => k !== 'final' && !(v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length));
// El orden de trabajos de todas las estancias juntas: [fase, [[qué, estancia, cantidad]]]
function ordenObra(p) {
  const es = p.estancias.filter((e) => conReforma(e) || obraDe(e).some((o) => o.nuevo)), l = es.flatMap((e) => partidas(e).filter((x) => !x.hilo).map((x) => ({ ...x, e: e.nombre }))), hay = (f) => l.some((x) => x.fase === f), de = (n) => [[n, '', '']];
  const antes = { 0: [...de('Confirmar medidas y permisos'), ...de('Proteger lo que se queda, los pasos y los desagües'), ...de('Cortar el agua, la luz y el gas de la zona')], 1: hay(1) ? de('Sacar el escombro según se va picando') : [], 3: hay(3) ? de('Probar los tubos con presión y los desagües con agua antes de tapar') : [], 5: hay(5) ? de('Dejar secar la lámina y probarla con agua') : [], 9: de('Sellar juntas, probar todo y limpiar') };
  return FASES.map((f, i) => { const m = new Map(); l.filter((x) => x.fase === i).forEach((x) => { const k = x.n + '|' + x.e; m.set(k, m.has(k) ? { ...x, c: m.get(k).c + x.c } : x); }); return [f, [...m.values()].map((x) => [x.n, x.e, cantidad(x)]).concat(antes[i] || [])]; }).filter((x) => x[1].length);
}
// Limpia lo que llega de una copia
function limpiarReforma(o, casa, ids) {
  if (!o || typeof o !== 'object') return undefined; const r = {}, claves = casa ? R_CASA : [...R_OP, ...R_NUM, ...R_PAR, ...R_DES];
  Object.keys(o).filter((k) => claves.includes(k)).forEach((k) => {
    const v = o[k];
    if (R_NUM.includes(k) ? Number.isInteger(v) && v >= 0 && v <= 50000 || v === NOSE : R_PAR.includes(k) ? v === NOSE || Array.isArray(v) && v.length < 40 && v.every((i) => Number.isInteger(i) && i >= 0 && i < 40) : !R_DES.includes(k) && typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v)) r[k] = Array.isArray(v) ? [...new Set(v)] : v;
    else if (R_DES.includes(k) && v && typeof v === 'object') r[k] = Object.fromEntries(Object.entries(v).filter(([i, d]) => ids.has(i) && Object.hasOwn(DESTINOS, d)));
  });
  return Object.keys(r).length ? r : undefined;
}
