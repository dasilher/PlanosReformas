/* ---- Emplazamiento y datos limitantes ---- Todo en mm, sobre el plano de la estancia de ahora.
   e.empl: paredes de alrededor, a ojo: líneas sueltas [[x, y], ...] que no cierran nada, o 'no' si se ha saltado.
   e.lim = { pilares, vigas, carga: [paredes], techo, cuadro: [puntos], bajante: [puntos], fria, termo, aire, baja, gas, clima, fuera }. Los pilares y las vigas son muebles de la estancia: aquí solo 'si', cuando ya se ha contestado.
   Un punto es { x, y, ax, ay, h, q }: ax y ay, si esa distancia es a ojo; h, su altura desde el suelo; q, si el aire sale por 'conducto' o por 'fachada'. 'nose' es «todavía no lo sé» y 'no', que no hay */
const L_PUNTOS = { cuadro: ['Q', 'Cuadro de la luz'], bajante: ['B', 'Bajante'], fria: ['A', 'Entrada de agua fría'], termo: ['T', 'Termo o caldera'], aire: ['S', 'Salida de aire'], gas: ['G', 'Entrada de gas'], fuera: ['M', 'Máquina de fuera'] };
const L_VARIOS = ['cuadro', 'bajante'], L_ALTO = { cuadro: 1500, fria: 600, termo: 1400 }, DE_ESTR = ['pilares', 'vigas', 'carga', 'techo']; // de los que puede haber varios; a qué altura están si no se mide
const TUBO = 110, CAIDA = .02, PILAR = 300;
// La estancia con sus recintos, sin mover del plano de ahora
const cuerpoE = (e) => { const u = ampliada(e); return u ? u.v.map((p) => [p[0] - u.des[0], p[1] - u.des[1]]) : vertices(e); };
const mojada = (e) => ['bano', 'cocina'].includes(e.tipo) || hayDe(e, 'lavabo', 'inodoro', 'fregadero', 'lavadora', 'ducha', 'banera', 'bide').length > 0;
// Las paredes de alrededor. Antes se guardaba un solo contorno cerrado: se lee como una línea que vuelve a su principio
const lineasE = (e) => !Array.isArray(e.empl) || !e.empl.length ? [] : typeof e.empl[0][0] === 'number' ? [[...e.empl, e.empl[0]]] : e.empl;
// Del dedo a una pared suelta, recta o con esquinas y sin cerrar, en línea con las de la habitación y las ya dibujadas
function lineaDe(e, pts) {
  const T = Math.max(...[0, 1].map((k) => { const l = pts.map((p) => p[k]); return Math.max(...l) - Math.min(...l); })); if (T < 400) return 'Es muy corta. Pasa el dedo a lo largo de la pared';
  const v = cuerpoE(e), g = e.muro / 2, b = cajaDe(v), eje = e.forma === 'I' ? [[b[0] - g, b[1] - g], [b[2] + g, b[3] + g]] : ensancha(v, g), guia = [...eje, ...lineasE(e).flat()];
  const pega = (x, k) => { const c = guia.map((p) => p[k]).reduce((a, y) => Math.abs(y - x) < Math.abs(a - x) ? y : a, Infinity); return Math.abs(c - x) < 300 ? c : Math.round(x / 50) * 50; };
  const p = sinTemblor(pts, Math.max(150, T * .05)), r = []; // tramos: h, si es horizontal; c, dónde va; w, cuánto mide
  p.slice(1).forEach((q, i) => { const a = p[i], dx = Math.abs(q[0] - a[0]), dy = Math.abs(q[1] - a[1]), h = dx >= dy, t = { h, c: (h ? a[1] + q[1] : a[0] + q[0]) / 2, w: h ? dx : dy }, u = r[r.length - 1]; if (u && u.h === h) { u.c = (u.c * u.w + t.c * t.w) / (u.w + t.w); u.w += t.w; } else r.push(t); });
  while (r.length > 1 && r[0].w < 300) r.shift(); while (r.length > 1 && r[r.length - 1].w < 300) r.pop(); // el tropiezo al empezar o al levantar el dedo
  r.forEach((t) => { t.c = pega(t.c, t.h ? 1 : 0); }); const punta = (t, q) => t.h ? [pega(q[0], 0), t.c] : [t.c, pega(q[1], 1)], l = [punta(r[0], pts[0])];
  r.slice(1).forEach((t, i) => { const u = r[i]; l.push(u.h ? [t.c, u.c] : [u.c, t.c]); }); l.push(punta(r[r.length - 1], pts[pts.length - 1]));
  const s = l.filter((q, i) => !i || q[0] !== l[i - 1][0] || q[1] !== l[i - 1][1]); if (s.length < 2) return 'Es muy corta. Pasa el dedo a lo largo de la pared';
  if (s.slice(1).every((q, i) => dentroDe(v, (q[0] + s[i][0]) / 2, (q[1] + s[i][1]) / 2))) return 'Eso queda dentro de la habitación. Dibuja las paredes de alrededor'; return s;
}
// El sitio más cercano de un contorno, o de una línea abierta, a un punto
function cercaDe(v, p, abierta) {
  return v.slice(abierta ? 1 : 0).map((a, i) => { const b = abierta ? v[i] : v[(i + 1) % v.length], d = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1))), q = [a[0] + d[0] * t, a[1] + d[1] * t]; return { q, m: Math.hypot(q[0] - p[0], q[1] - p[1]) }; }).reduce((a, b) => b.m < a.m ? b : a);
}
// Un punto puesto con el dedo: se pega a la esquina o a la pared si cae cerca
function pegaPunto(e, p) {
  const ls = lineasE(e), es = [cuerpoE(e), ...ls].flat().map((q) => ({ q, m: Math.hypot(q[0] - p[0], q[1] - p[1]) })).reduce((a, b) => b.m < a.m ? b : a), pa = [cercaDe(cuerpoE(e), p), ...ls.map((v) => cercaDe(v, p, true))].reduce((a, b) => b.m < a.m ? b : a), q = es.m < 250 ? es.q : pa.m < 300 ? pa.q : p;
  return { x: Math.round(q[0]), y: Math.round(q[1]), ax: 1, ay: 1 };
}
// Desde qué esquina de la habitación se mide un punto: la más cercana
const esquinaDe = (e, p) => vertices(e).reduce((a, b) => Math.abs(b[0] - p.x) + Math.abs(b[1] - p.y) < Math.abs(a[0] - p.x) + Math.abs(a[1] - p.y) ? b : a);
// Mueve el punto a la distancia medida, k: 0 a lo ancho, 1 de arriba abajo. La esquina es la que se estaba enseñando
function midePunto(p, esq, k, mm) { const c = 'xy'[k], s = p[c] < esq[k] ? -1 : 1; return { ...p, [c]: esq[k] + s * mm, ['a' + c]: 0 }; }
const dudaP = (p) => p.ax || p.ay ? '≈ ' : '', esPunto = (p) => !!p && typeof p === 'object' && 'x' in p;
// Del punto a la habitación, por las paredes y no en línea recta. 0 si está dentro o en su pared
function lejosDe(e, p) { const v = cuerpoE(e); if (dentroDe(v, p.x, p.y)) return 0; const { q } = cercaDe(v, [p.x, p.y]); return Math.round(Math.abs(q[0] - p.x) + Math.abs(q[1] - p.y)); }
// Hasta dónde puede ir un inodoro: el tubo y su caída tienen que caber en lo que baja el suelo. Hasta 1 m se admite siempre (HS 5)
const inodoroHasta = (baja) => Math.max(1000, Math.floor((baja - TUBO) / CAIDA / 100) * 100);
const ptsL = (e, k) => { const v = e.lim?.[k]; return (Array.isArray(v) ? v : [v]).filter(esPunto); }, letraL = (e, k, i) => L_PUNTOS[k][0] + (ptsL(e, k).length > 1 ? i + 1 : '');
const cercaL = (e, k) => ptsL(e, k).reduce((a, p) => { const m = lejosDe(e, p); return !a || m < a.m ? { p, m } : a; }, null); // el más cercano
// Lo que llega a la estancia desde fuera. La final no tiene límites propios: los toma de la de ahora (f.llega), ya corridos a su plano
const T_LLEGA = ['cuadro', 'fria', 'termo'], llegaDe = (e, k) => e.lim ? ptsL(e, k) : e.llega?.[k] || [];
function ponLlega(e, f) { delete f.llega; if (!fijo(f)) return; const [a, b] = f.des || [0, 0], l = T_LLEGA.map((k) => [k, ptsL(e, k).map((p) => ({ ...p, x: p.x + a, y: p.y + b }))]).filter((x) => x[1].length); if (l.length) f.llega = Object.fromEntries(l); }
// El más cercano, por dónde entra (pt) y cuánto tubo o cable hay hasta él, siguiendo las paredes y bajando del techo a su altura
function deFuera(e, k, desde) {
  const v = vertices(e), alto = e.alto + camara(e); return llegaDe(e, k).map((p) => { const b = [p.x, p.y], pt = dentroDe(v, ...b) ? b : cercaDe(v, b).q, o = desde || pt; return { b, pt, m: Math.abs(o[0] - b[0]) + Math.abs(o[1] - b[1]) + Math.max(0, alto - (p.h ?? L_ALTO[k])) }; }).reduce((a, x) => !a || x.m < a.m ? x : a, null);
}
// Los pilares eran puntos sueltos: pasan a ser pilares de verdad, con su tamaño
function pasaPilares(e) {
  const l = e.lim?.pilares; if (!Array.isArray(l)) return e; e.lim.pilares = 'si'; if (!vertices(e)) return e;
  l.forEach(([x, y]) => { if (!dentro(e, [x, y], PILAR)) return; const m = { id: nuevoId(), tipo: 'pilar', nombre: 'Pilar', w: PILAR, d: PILAR, x: 0, y: 0, rot: 0, nuevo: false }, v = cajaDe(vertices(e)); llevar(e, m, Math.max(v[0] + 1, Math.min(v[2] - 1, x)), Math.max(v[1] + 1, Math.min(v[3] - 1, y))); if (m.x || m.y) e.muebles.push(m); }); return e;
}
const techoMin = (e) => ['bano', 'cocina', 'pasillo'].includes(e.tipo) ? 2200 : 2500;
/* Lo que se pregunta según la estancia, primero lo que no se puede mover. t: pts (pilares), vig (vigas), par (paredes), pto (un punto o varios; no: texto de «no hay»), num u op */
function preguntasL(e) {
  const r = [], v = (k) => e.lim?.[k], pon = (clave, t, titulo, ayuda, mas) => r.push({ clave, t, titulo, ayuda, ...mas });
  pon('pilares', 'pts', '¿Hay algún pilar?', 'Toca el plano donde esté cada uno');
  pon('vigas', 'vig', '¿Se ve alguna viga?', 'Pasa el dedo por cada una, de un extremo al otro');
  pon('carga', 'par', '¿Qué paredes son de carga?', 'Tócalas en el plano. Suelen ser las más gruesas, pero lo tiene que confirmar un técnico');
  pon('techo', 'num', '¿Cuánto hay del suelo al forjado?', 'La altura libre de verdad. Si ya hay falso techo, mide hasta el techo de encima', { max: 10000 });
  pon('cuadro', 'pto', 'Coloca el cuadro de la luz', 'Donde esté: en el recibidor, en el pasillo o detrás de una pared. Si hay más de uno, ponlos todos');
  if (mojada(e)) {
    pon('bajante', 'pto', 'Coloca las bajantes', 'Los tubos verticales del edificio donde van los desagües. Pon todas las que haya cerca');
    pon('fria', 'pto', 'Coloca por dónde entra el agua fría', 'La llave de paso de la vivienda, o la de esta habitación');
    pon('termo', 'pto', 'Coloca el termo o la caldera', 'De donde sale el agua caliente', { no: 'No hay' });
    pon('baja', 'num', '¿Cuánto se puede bajar el suelo?', 'Más o menos: baldosa, mortero y relleno, sin tocar el forjado. Si nada, pon 0', { max: 1000, cero: true });
  }
  if (['cocina', 'bano'].includes(e.tipo)) pon('aire', 'pto', 'Coloca la salida de aire más cercana', e.tipo === 'cocina' ? 'El conducto por donde sube el humo de la campana (también se llama patinillo o shunt) o, si no hay, la fachada' : 'El conducto de ventilación del edificio o, si no hay, la fachada', { no: 'No hay ninguna' });
  if (e.tipo === 'cocina') pon('gas', 'pto', 'Coloca por dónde entra el gas', 'La llave o el tubo que llega a la cocina', { no: 'No hay gas' });
  if (e.tipo !== 'bano' && e.tipo !== 'pasillo') { pon('clima', 'op', '¿Se va a poner aire acondicionado?', '', { ops: [['si', 'Sí'], ['no', 'No']] }); if (v('clima') === 'si') pon('fuera', 'pto', 'Coloca la máquina de fuera', 'Fachada, patio o terraza. Hasta ahí van los tubos y el desagüe'); }
  return r;
}
const faltanL = (e) => preguntasL(e).filter((q) => e.lim?.[q.clave] === undefined);
function textoL(e, q) {
  const v = e.lim?.[q.clave], ps = paredes(e); if (v === undefined) return 'Sin contestar'; if (v === NOSE) return 'Por saber'; if (v === 'no') return q.no || 'No'; if (v === 'si' && q.t === 'op') return 'Sí';
  if (q.t === 'par') return v.filter((i) => ps[i]).map((i) => ps[i].nombre).join(', ') || 'Ninguna'; if (q.t === 'pts' || q.t === 'vig') { const p = q.t === 'pts', n = fijosDe(e, p ? 'pilar' : 'viga').length; return !n ? p ? 'Ninguno' : 'Ninguna' : `${n} ${p ? 'pilar' : 'viga'}${n > 1 ? p ? 'es' : 's' : ''}`; }
  if (q.t === 'num') return cota(v) + ' m'; const c = cercaL(e, q.clave), n = ptsL(e, q.clave).length; if (!c) return 'Sin contestar'; const { p, m } = c, alto = L_ALTO[q.clave] ? `, a ${cota(p.h ?? L_ALTO[q.clave])} m del suelo` : p.q === 'fachada' ? ', por fachada' : p.q ? ', por conducto' : '';
  return (n > 1 ? `Hay ${n}. La más cercana, `.replace('La', q.clave === 'cuadro' ? 'El' : 'La').replace('cercana', q.clave === 'cuadro' ? 'cercano' : 'cercana') : '') + (m ? `${n > 1 ? 'a' : 'A'} ${dudaP(p)}${cota(m)} m de la habitación` : `${n > 1 ? 'en' : 'En'} la propia habitación`) + alto;
}
// Lo que se saca en claro: [aviso grave, texto]
function claroL(e) {
  const l = e.lim || {}, r = [], ps = paredes(e), tira = Array.isArray(l.carga) ? [...new Set(tramos(e).map((t) => t.pared).concat(paredesDe(e, 'tirar')))].filter((i) => l.carga.includes(i)) : [];
  tira.forEach((i) => r.push([1, `${ps[i].nombre}: es de carga y está marcada para tirar. No se toca sin proyecto y refuerzo de un técnico`]));
  if (typeof l.techo === 'number') { const m = techoMin(e), q = l.techo - m; r.push(q > 0 ? [0, `El techo se puede bajar unos ${cota(q)} m sin quedar por debajo de ${cota(m)} m, que es lo que pide la DC-09`] : [1, `Con ${cota(l.techo)} m de altura no conviene bajar el techo: la DC-09 pide ${cota(m)} m`]); }
  if (mojada(e)) {
    const wc = e.tipo === 'bano' || hayDe(e, 'inodoro').length > 0, pt = cercaL(e, 'bajante'), d = pt ? pt.m : 0, a = pt ? dudaP(pt.p) : '';
    if (wc && typeof l.baja === 'number') { const h = inodoroHasta(l.baja); r.push([d > h ? 1 : 0, `Un inodoro puede ir hasta a ${cota(h)} m de la bajante${l.baja < TUBO + CAIDA * 1000 ? ', porque en el suelo no cabe el tubo con su caída' : ', contando el tubo y 2 cm de caída por metro'}`]); if (d > h) r.push([1, `La bajante más cercana está a ${a}${cota(d)} m de la habitación: así, un inodoro nuevo queda demasiado lejos`]); }
    const que = e.tipo === 'cocina' ? 'El fregadero' : 'El lavabo'; if (d > 4000) r.push([1, `${que} tiene que estar a 4,00 m o menos de la bajante, y la habitación está a ${a}${cota(d)} m`]); else if (pt && !wc) r.push([0, `${que} tiene que quedar a 4,00 m o menos de la bajante`]);
  }
  if (['bano', 'dormitorio'].includes(e.tipo) && ptsL(e, 'cuadro').some((p) => dentroDe(cuerpoE(e), p.x, p.y) && cercaDe(cuerpoE(e), [p.x, p.y]).m > 5)) r.push([1, `El cuadro de la luz no puede ir dentro de un ${e.tipo === 'bano' ? 'baño' : 'dormitorio'}: tiene que estar fuera, cerca de la puerta de la casa`]);
  if (l.aire?.q === 'fachada') r.push([1, 'Sacar el aire por la fachada: pregunta antes al ayuntamiento y a la comunidad. Lo normal es que suba por un conducto hasta la cubierta']);
  if (e.tipo === 'cocina' && l.aire?.q === 'conducto') r.push([0, 'La campana necesita un conducto solo para ella: no se junta con la ventilación de los baños']);
  if (l.aire === 'no') r.push([1, e.tipo === 'cocina' ? 'No hay salida para la campana: hay que buscarle una' : 'El baño no tiene ventana ni salida de aire: hay que buscarle una']); return r;
}
// Lo que llega de una copia
function limpiarLimites(e, o, empl) {
  const n = paredes(e).length, xy = (v) => Number.isInteger(v) && Math.abs(v) <= 200000, par = (p) => Array.isArray(p) && p.length === 2 && p.every(xy);
  if (empl === 'no') e.empl = 'no'; else { const l = lineasE({ empl: Array.isArray(empl) && empl.every(Array.isArray) ? empl : 0 }).filter((v) => Array.isArray(v) && v.length > 1 && v.length <= 60 && v.every(par) && v.some((p) => p[0] !== v[0][0] || p[1] !== v[0][1])).slice(0, 60); if (l.length) e.empl = l.map((v) => v.map((p) => p.slice())); }
  if (!o || typeof o !== 'object') return; const r = {};
  ['carga', 'pilares', 'vigas', 'techo', 'baja', ...Object.keys(L_PUNTOS)].forEach((k) => { if (o[k] === NOSE) r[k] = NOSE; });
  if (Array.isArray(o.carga)) r.carga = [...new Set(o.carga)].filter((i) => Number.isInteger(i) && i >= 0 && i < n); if (o.pilares === 'si') r.pilares = 'si'; else if (Array.isArray(o.pilares)) r.pilares = o.pilares.filter(par).slice(0, 40).map((p) => p.slice()); if (o.vigas === 'si') r.vigas = 'si';
  if (Number.isInteger(o.techo) && o.techo > 0 && o.techo <= 10000) r.techo = o.techo; if (Number.isInteger(o.baja) && o.baja >= 0 && o.baja <= 1000) r.baja = o.baja; if (['si', 'no', NOSE].includes(o.clima)) r.clima = o.clima;
  Object.keys(L_PUNTOS).forEach((k) => { const p = o[k], l = (Array.isArray(p) ? p : [p]).filter((q) => q && xy(q.x) && xy(q.y)).slice(0, 12).map((q) => ({ x: q.x, y: q.y, ax: q.ax ? 1 : 0, ay: q.ay ? 1 : 0, ...(L_ALTO[k] && xy(q.h) && q.h >= 0 && q.h <= 10000 ? { h: q.h } : {}), ...(k === 'aire' && ['conducto', 'fachada'].includes(q.q) ? { q: q.q } : {}) })); if (p === 'no' && ['aire', 'gas', 'termo'].includes(k)) r[k] = 'no'; else if (l.length) r[k] = L_VARIOS.includes(k) ? l : l[0]; }); if (Object.keys(r).length) { e.lim = r; pasaPilares(e); }
}
