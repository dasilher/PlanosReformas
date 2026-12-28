/* ---- Distribución ---- Colocar a mano lo que lleva la estancia final, con los límites a la vista.
   f.enciende = { luz: interruptor }: solo las que no van con el general; y { interruptor: interruptor }, el que enciende lo mismo que otro desde otro sitio. Todo en mm, en el plano final */
const PEGADOS = ['inodoro', 'bide', 'lavabo', 'ducha', 'banera', 'fregadero', 'lavadora', 'placa', 'nevera', 'encimera', 'armario', 'mueble', 'cama', 'cama1', 'mesilla', 'escritorio', 'sofa', 'radiador'];
// Lo que se ofrece en cada estancia: [m mueble, o obra o h hueco, tipo, nombre corto]
const COMUNES = [['o', 'punto', 'Luz'], ['o', 'foco', 'Foco'], ['o', 'interruptor', 'Interruptor'], ['o', 'enchufe', 'Enchufe'], ['h', 'puerta', 'Puerta'], ['h', 'ventana', 'Ventana'], ['m', 'tabique', 'Tabique']];
const PALETA = {
  bano: [['m', 'inodoro', 'Inodoro'], ['m', 'ducha', 'Ducha'], ['m', 'lavabo', 'Lavabo'], ['o', 'espejo', 'Espejo con luz'], ...COMUNES, ['m', 'banera', 'Bañera'], ['m', 'bide', 'Bidé'], ['m', 'radiador', 'Toallero'], ['o', 'extractor', 'Extractor']],
  cocina: [['m', 'fregadero', 'Fregadero'], ['m', 'placa', 'Placa'], ['m', 'nevera', 'Frigorífico'], ['m', 'encimera', 'Encimera'], ['m', 'lavadora', 'Lavadora'], ...COMUNES],
  dormitorio: [['m', 'cama', 'Cama'], ['m', 'mesilla', 'Mesilla'], ['m', 'armario', 'Armario'], ...COMUNES, ['m', 'escritorio', 'Escritorio'], ['o', 'aire', 'Aire']],
  salon: [['m', 'sofa', 'Sofá'], ['m', 'mueble', 'Mueble'], ['m', 'comedor', 'Mesa'], ['o', 'tv', 'Toma de TV'], ...COMUNES, ['o', 'aire', 'Aire']]
};
const paletaDe = (e) => PALETA[e.tipo] || COMUNES;
function creaCosa([k, tipo, corto]) {
  if (k === 'o') return nuevaObra(tipo); if (k === 'h') return { id: nuevoId(), tipo, pared: 0, dist: 0, ancho: tipo === 'puerta' ? 800 : 1200, alto: tipo === 'puerta' ? 2100 : 1200, abre: 'izquierda' };
  const l = CATALOGO.flatMap((g) => g[1]), [, nombre, w, d] = l.find((c) => c[0] === tipo && c[1].startsWith(corto)) || l.find((c) => c[0] === tipo); return { id: nuevoId(), tipo, nombre, w, d, x: 0, y: 0, rot: 0, nuevo: true };
}
// Lleva un mueble al dedo. Junto a una pared recta se gira solo para darle la espalda. quieto: si se ha girado a mano
function arrima(e, m, pt, quieto) {
  const c = paredCercana(e, pt), p = paredes(e)[c?.i]; if (!PEGADOS.includes(m.tipo) || quieto || e.forma === 'I' || !p || c.dist > m.d / 2 + 450 || p.largo < m.w) return llevar(e, m, ...pt.map((v) => Math.round(v / 10) * 10));
  let a = Math.round(c.a / 10) * 10; if (a < m.w / 2 + 150) a = m.w / 2; if (a > p.largo - m.w / 2 - 150) a = p.largo - m.w / 2;
  m.rot = ((Math.round(Math.atan2(p.n[0], -p.n[1]) * 2 / Math.PI) * 90) % 360 + 360) % 360; [m.x, m.y] = [0, 1].map((i) => Math.round(p.p[i] + p.d[i] * a - p.n[i] * m.d / 2)); if (!cabeMueble(e, m)) llevar(e, m, m.x, m.y, 0);
}
// Pone cualquier cosa en el punto del dedo. Falso si ahí no puede ir
function situaCosa(e, k, x, pt, quieto) {
  if (k === 'm') { arrima(e, x, pt, quieto); ponTomas(e); return true; }
  if (k === 'h') { const c = paredCercana(e, pt), l = paredes(e)[c.i].largo; x.pared = c.i; x.ancho = Math.min(x.ancho, l); x.dist = Math.round(Math.max(0, Math.min(l - x.ancho, c.a - x.ancho / 2)) / 10) * 10; return true; }
  if (!enPared(x)) { if (!dentro(e, pt, 0)) return false; [x.x, x.y] = pt.map((v) => Math.round(v / 10) * 10); return true; }
  const suyo = x.tipo === 'espejo' && suInterruptor(e, x); aPared(e, x, pt);
  if (x.tipo === 'espejo') { const lv = e.muebles.map((m) => [m, m.tipo === 'lavabo' && paredCercana(e, espaldaDe(m))]).find(([, c]) => c && c.i === x.pared && c.dist < 100 && Math.abs(c.a - x.dist - x.w / 2) < 500); if (lv) x.dist = Math.max(0, Math.min(paredes(e)[x.pared].largo - x.w, Math.round(lv[1].a - x.w / 2))); } // centrado sobre el lavabo
  if (suyo) alLado(e, x, suyo); return true;
}
const espaldaDe = (m) => { const a = m.rot * Math.PI / 180; return [Math.round(m.x + Math.sin(a) * m.d / 2), Math.round(m.y - Math.cos(a) * m.d / 2)]; };

/* Luces: van con el interruptor general, el primero que no sea solo de un espejo, si no se dice otra cosa */
const lucesDe = (e) => obraDe(e).filter((o) => LUCES.includes(o.tipo)), interruptores = (e) => obraDe(e).filter((o) => o.tipo === 'interruptor');
function generalDe(e) { const s = Object.entries(e.enciende || {}), propio = (i) => { const l = s.filter(([, v]) => v === i.id).map(([k]) => obraDe(e).find((o) => o.id === k)).filter(Boolean); return l.length > 0 && l.every((o) => o.tipo === 'espejo'); }; return interruptores(e).find((i) => raizDe(e, i) === i && !propio(i)); }
const raizDe = (e, i) => interruptores(e).find((q) => q.id !== i.id && q.id === e.enciende?.[i.id]) || i; // de los que encienden lo mismo, el primero
const enciendeDe = (e, luz) => { const i = interruptores(e).find((q) => q.id === e.enciende?.[luz.id]); return i ? raizDe(e, i) : generalDe(e); };
const suyas = (e, i) => lucesDe(e).filter((l) => enciendeDe(e, l)?.id === raizDe(e, i).id);
/* Desde un sitio, un interruptor; desde dos, dos conmutadores; desde más, un cruzamiento por cada sitio de en medio */
const grupoI = (e, i) => interruptores(e).filter((q) => raizDe(e, q).id === raizDe(e, i).id);
const mecanismo = (e, i) => { const g = grupoI(e, i), k = g.findIndex((q) => q.id === i.id); return g.length < 2 ? 'Interruptor' : k > 0 && k < g.length - 1 ? 'Cruzamiento' : 'Conmutador'; };
const conMeca = (e, l) => l.map((o) => { const m = o.tipo === 'interruptor' && mecanismo(e, o); return !m || m === 'Interruptor' ? o : { ...o, nombre: o.nombre === 'Interruptor' ? m : `${o.nombre} (${m.toLowerCase()})` }; });
// Uno que ya estaba y pasa a tener pareja nueva: hay que cambiarlo y volver a cablearlo
const recable = (e, o) => o.tipo === 'interruptor' && !o.nuevo && grupoI(e, o).some((q) => q.nuevo);
// Lo deja solo; si tenía pareja, ella se queda con las luces
function sueltaI(e, i) {
  const n = e.enciende ||= {}, g = grupoI(e, i).filter((q) => q.id !== i.id); if (raizDe(e, i) !== i) delete n[i.id];
  else if (g.length) { suyas(e, i).forEach((l) => { n[l.id] = g[0].id; }); delete n[g[0].id]; g.slice(1).forEach((q) => { n[q.id] = g[0].id; }); } else Object.keys(n).forEach((k) => { if (n[k] === i.id) delete n[k]; });
  limpiaEnciende(e);
}
function uneI(e, i, r) { r = raizDe(e, r); if (r.id === raizDe(e, i).id) return; sueltaI(e, i); (e.enciende ||= {})[i.id] = r.id; limpiaEnciende(e); }
// Una luz pasa a ese interruptor o, si ya era suya, vuelve al general. Si no se puede, dice por qué
function cambiaLuz(e, i, luz) {
  i = raizDe(e, i); const suya = enciendeDe(e, luz)?.id === i.id, n = e.enciende ||= {}; if (suya && n[luz.id]) delete n[luz.id]; else if (!suya) n[luz.id] = i.id;
  const sigue = suya && enciendeDe(e, luz)?.id === i.id; limpiaEnciende(e); return sigue ? 'Ya la enciende este. Para quitársela, dásela a otro interruptor' : '';
}
// El interruptor que es solo de ese espejo
const suInterruptor = (e, o) => { const i = interruptores(e).find((q) => q.id === e.enciende?.[o.id]); return i && suyas(e, i).length === 1 ? i : null; };
function alLado(e, o, i) { // junto al espejo, por el lado donde quepa y no haya puerta ni ventana
  const l = paredes(e)[o.pared].largo, libre = (d) => d >= 0 && d <= l && !e.huecos.some((h) => h.pared === o.pared && d > h.dist - 50 && d < h.dist + h.ancho + 50); i.pared = o.pared; i.alto = 1100; i.dist = [o.dist + o.w + 120, o.dist - 120, ...e.huecos.filter((h) => h.pared === o.pared).flatMap((h) => [h.dist + h.ancho + 120, h.dist - 120]).sort((a, b) => Math.abs(a - o.dist - o.w / 2) - Math.abs(b - o.dist - o.w / 2))].find(libre) ?? Math.min(l, o.dist + o.w);
}
function espejoSolo(e, o, solo) {
  const i = suInterruptor(e, o); if (solo) { if (i) return; const n = nuevaObra('interruptor'); n.nombre = 'Interruptor del espejo'; alLado(e, o, n); e.obra.push(n); (e.enciende ||= {})[o.id] = n.id; } else { if (e.enciende) delete e.enciende[o.id]; if (i && i.nuevo) e.obra = e.obra.filter((q) => q !== i); }
  limpiaEnciende(e);
}
function limpiaEnciende(e) {
  const n = e.enciende || {}, is = interruptores(e), hay = (k) => is.some((i) => i.id === k); // si falta el primero de una pareja, el que queda ocupa su sitio
  is.forEach(({ id }) => { const r = n[id]; if (!r || (hay(r) && r !== id && !n[r])) return; delete n[id]; if (!hay(r)) Object.keys(n).forEach((k) => { if (n[k] === r) n[k] = id; }); });
  const l = Object.entries(n).filter(([k, v]) => (hay(k) || lucesDe(e).some((o) => o.id === k)) && hay(v)); if (l.length) e.enciende = Object.fromEntries(l); else delete e.enciende;
}

/* Desagües: hasta dónde se puede y hasta dónde quizá, en mm hasta la bajante siguiendo las paredes.
   tubo: lo que ocupa con su sifón. Verde, con un 2 % de caída; amarillo, con un 1 %. tope: el máximo de la norma (HS 5); alza: lo que se gana si el aparato se sube */
const DESAGUES = { inodoro: { tubo: TUBO, libre: 1000 }, ducha: { tubo: 90, alza: 120 }, banera: { tubo: 90, libre: 1500, alza: 100 }, lavabo: { tope: 4000 }, bide: { tope: 4000 }, fregadero: { tope: 4000 }, lavadora: { tope: 4000 } };
const OJO = 300; // lo que puede bailar una bajante puesta a dedo
// Todas las bajantes, en el plano de esa estancia. Cada aparato va a la que tenga más cerca
function bajantesDe(p, f) { const a = !esFinal(f) ? f : fijo(f) && deAhora(p, f)[0], l = a ? ptsL(a, 'bajante') : [], d = esFinal(f) && f.des || [0, 0]; return l.map((b, i) => ({ x: b.x + d[0], y: b.y + d[1], ojo: !!(b.ax || b.ay), baja: typeof a.lim.baja === 'number' ? a.lim.baja : null, k: 'BJ' + (l.length > 1 ? i + 1 : '') })); }
const masCerca = (l, q) => l.reduce((a, b) => !a || Math.abs(b.x - q[0]) + Math.abs(b.y - q[1]) < Math.abs(a.x - q[0]) + Math.abs(a.y - q[1]) ? b : a, null);
const bajanteEn = (p, f, q) => { if (!esFinal(f)) return null; const c = cajaDe(vertices(f) || [[0, 0]]); return masCerca(bajantesDe(p, f), q || [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2]); };
function hastaDonde(tipo, b) {
  const q = DESAGUES[tipo], o = b.ojo ? OJO : 0; if (q.tope) return { si: q.tope - o, quiza: q.tope + 500 };
  if (b.baja === null) return { si: Math.max(0, (q.libre || 0) - o), quiza: Infinity };
  const con = (t, c) => Math.max(q.libre || 0, (b.baja - t) / c), si = con(q.tubo, CAIDA); return { si: Math.max(0, Math.round(si - o)), quiza: Math.round(Math.max(si + 500, con(q.tubo, CAIDA / 2), q.alza ? con(q.tubo - q.alza, CAIDA) : 0) + o) };
}
function desagueDe(p, f, m) {
  const de = ['ducha', 'banera'].includes(m.tipo) ? [m.x, m.y] : espaldaDe(m), b = DESAGUES[m.tipo] && bajanteEn(p, f, de); if (!b) return null; const d = Math.abs(de[0] - b.x) + Math.abs(de[1] - b.y), h = hastaDonde(m.tipo, b); return { b, de, d, h, s: d <= h.si ? 'si' : d <= h.quiza ? 'quiza' : 'no' };
}
const recolocado = (f, m) => enAzul(f, m) && destino(f, m) !== 'cambia'; // si se cambia por otro en su sitio, el desagüe ya está
const SEMAFORO = { si: 'Se puede', quiza: 'Puede que sí', no: 'No da la pendiente' };
function textoD(m, r) {
  const a = `${r.b.ojo ? '≈ ' : ''}${cota(Math.round(r.d / 10) * 10)} m`, q = DESAGUES[m.tipo];
  if (r.s === 'si') return `Está a ${a} de la bajante`; if (q.tope) return `Está a ${a} de la bajante y lo máximo son ${cota(q.tope)} m`;
  if (r.s === 'no') return `Está a ${a} de la bajante y por el suelo llega a unos ${cota(Math.round(r.h.quiza / 100) * 100)} m`;
  return r.b.baja === null ? `Está a ${a}: falta saber cuánto se puede bajar el suelo` : q.alza && (r.b.baja - q.tubo) / CAIDA < r.d ? `Está a ${a}: puede necesitar subirse un poco` : `Está a ${a}: la caída va justa`;
}
// Lo que hay que mirar en la distribución: [texto, ref]
function avisosReparto(p, f) {
  const r = [], nuevas = f.muebles.filter((m) => recolocado(f, m));
  nuevas.forEach((m) => { const q = desagueDe(p, f, m); if (q && q.s !== 'si') r.push([`${m.nombre}: ${SEMAFORO[q.s].toLowerCase()}. ${textoD(m, q)}`, m.id]); });
  const mojado = f.muebles.filter((m) => ['ducha', 'banera'].includes(m.tipo)), ps = paredes(f);
  obraDe(f).filter((o) => o.nuevo && ['interruptor', 'enchufe'].includes(o.tipo) && ps[o.pared]).forEach((o) => { const q = ps[o.pared], x = q.p[0] + q.d[0] * o.dist, y = q.p[1] + q.d[1] * o.dist; if (mojado.some((m) => { const b = cajaMueble(m); return Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.d)) < 600; })) r.push([`${o.nombre}: está a menos de 60 cm de la ducha o la bañera. Sepáralo`, o.id]); });
  const sin = lucesDe(f).filter((l) => l.nuevo && !enciendeDe(f, l)); if (sin.length) r.push(['Falta un interruptor para la luz', sin[0].id]);
  return r;
}
// Al terminar: lo que ya se ve en el plano no se pregunta
function cierraReparto(p, f) {
  const a = deAhora(p, f), r = f.reforma ||= {}, l = a[0]?.lim || {}, d = zonaDucha(f), pon = (k, v) => { if (r[k] === undefined && v !== undefined) r[k] = v; };
  a.forEach((e) => { (e.reforma ||= {}).rep = 'si'; }); if (r.ducha === 'igual' && d.some((m) => enAzul(f, m)) || r.ducha === 'no' && d.length || r.ducha === 'banera' && !d.some((m) => m.tipo === 'banera')) delete r.ducha;
  pon('ducha', !d.length ? 'no' : !d.some((m) => enAzul(f, m)) ? 'igual' : d.every((m) => m.tipo === 'banera') ? 'banera' : undefined); if (l.baja > 0) pon('duchaF', l.baja); if (l.gas === 'no') pon('gas', 'no');
}
const repartida = (p, e) => (esFinal(e) ? deAhora(p, e) : [e]).some((x) => x.reforma?.rep === 'si');
