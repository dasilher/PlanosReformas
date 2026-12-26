/* ---- Emplazamiento y datos limitantes ---- Todo en mm, sobre el plano de la estancia de ahora.
   e.empl: paredes de alrededor, a ojo: líneas sueltas [[x, y], ...] que no cierran nada, o 'no' si se ha saltado.
   e.lim = { carga: [paredes], pilares: [[x, y]], techo, bajante, baja, aire, gas, clima, fuera }. Un punto es { x, y, ax, ay }: ax y ay, si esa distancia es a ojo. 'nose' es «todavía no lo sé» y 'no', que no hay */
const L_PUNTOS = { bajante: ['B', 'Bajante'], aire: ['S', 'Salida de aire'], gas: ['G', 'Entrada de gas'], fuera: ['M', 'Máquina de fuera'] }, TUBO = 110, CAIDA = .02, PILAR = 300;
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
const techoMin = (e) => ['bano', 'cocina', 'pasillo'].includes(e.tipo) ? 2200 : 2500;
/* Lo que se pregunta según la estancia. t: par (paredes), pts (pilares), pto (un punto; no: texto de «no hay»), num u op */
function preguntasL(e) {
  const r = [], v = (k) => e.lim?.[k], pon = (clave, t, titulo, ayuda, mas) => r.push({ clave, t, titulo, ayuda, ...mas });
  pon('carga', 'par', '¿Qué paredes son de carga?', 'Tócalas en el plano. Suelen ser las más gruesas, pero lo tiene que confirmar un técnico');
  pon('pilares', 'pts', '¿Hay algún pilar?', 'Toca el plano donde esté. Para quitarlo, tócalo otra vez');
  pon('techo', 'num', '¿Cuánto hay del suelo al forjado?', 'La altura libre de verdad. Si ya hay falso techo, mide hasta el techo de encima', { max: 10000 });
  if (mojada(e)) {
    pon('bajante', 'pto', 'Coloca la bajante más cercana', 'El tubo vertical del edificio donde van los desagües. Suele estar en una esquina o junto a otro baño');
    pon('baja', 'num', '¿Cuánto se puede bajar el suelo?', 'Más o menos: baldosa, mortero y relleno, sin tocar el forjado. Si nada, pon 0', { max: 1000, cero: true });
  }
  if (e.tipo === 'cocina' || (e.tipo === 'bano' && !e.huecos.some((h) => h.tipo === 'ventana' && destinoH(e, h) !== 'quita'))) pon('aire', 'pto', 'Coloca la salida de aire', e.tipo === 'cocina' ? 'El conducto por donde sale la campana' : 'El baño no tiene ventana: el conducto por donde sale el aire', { no: 'No hay ninguna' });
  if (e.tipo === 'cocina') pon('gas', 'pto', 'Coloca por dónde entra el gas', 'La llave o el tubo que llega a la cocina', { no: 'No hay gas' });
  if (e.tipo !== 'bano' && e.tipo !== 'pasillo') { pon('clima', 'op', '¿Se va a poner aire acondicionado?', '', { ops: [['si', 'Sí'], ['no', 'No']] }); if (v('clima') === 'si') pon('fuera', 'pto', 'Coloca la máquina de fuera', 'Fachada, patio o terraza. Hasta ahí van los tubos y el desagüe'); }
  return r;
}
const faltanL = (e) => preguntasL(e).filter((q) => e.lim?.[q.clave] === undefined);
function textoL(e, q) {
  const v = e.lim?.[q.clave], ps = paredes(e); if (v === undefined) return 'Sin contestar'; if (v === NOSE) return 'Por saber'; if (v === 'no') return q.no || 'No'; if (v === 'si') return 'Sí';
  if (q.t === 'par') return v.filter((i) => ps[i]).map((i) => ps[i].nombre).join(', ') || 'Ninguna'; if (q.t === 'pts') return v.length ? v.length === 1 ? '1 pilar' : `${v.length} pilares` : 'Ninguno';
  if (q.t === 'num') return cota(v) + ' m'; const m = lejosDe(e, v); return m ? `A ${dudaP(v)}${cota(m)} m de la habitación` : 'En la propia habitación';
}
// Lo que se saca en claro: [aviso grave, texto]
function claroL(e) {
  const l = e.lim || {}, r = [], ps = paredes(e), tira = Array.isArray(l.carga) ? [...new Set(tramos(e).map((t) => t.pared).concat(paredesDe(e, 'tirar')))].filter((i) => l.carga.includes(i)) : [];
  tira.forEach((i) => r.push([1, `${ps[i].nombre}: es de carga y está marcada para tirar. No se toca sin proyecto y refuerzo de un técnico`]));
  if (typeof l.techo === 'number') { const m = techoMin(e), q = l.techo - m; r.push(q > 0 ? [0, `El techo se puede bajar unos ${cota(q)} m sin quedar por debajo de ${cota(m)} m, que es lo que pide la DC-09`] : [1, `Con ${cota(l.techo)} m de altura no conviene bajar el techo: la DC-09 pide ${cota(m)} m`]); }
  if (mojada(e)) {
    const wc = e.tipo === 'bano' || hayDe(e, 'inodoro').length > 0, pt = esPunto(l.bajante), d = pt ? lejosDe(e, l.bajante) : 0, a = pt ? dudaP(l.bajante) : '';
    if (wc && typeof l.baja === 'number') { const h = inodoroHasta(l.baja); r.push([d > h ? 1 : 0, `Un inodoro puede ir hasta a ${cota(h)} m de la bajante${l.baja < TUBO + CAIDA * 1000 ? ', porque en el suelo no cabe el tubo con su caída' : ', contando el tubo y 2 cm de caída por metro'}`]); if (d > h) r.push([1, `La bajante está a ${a}${cota(d)} m de la habitación: así, un inodoro nuevo queda demasiado lejos`]); }
    const que = e.tipo === 'cocina' ? 'El fregadero' : 'El lavabo'; if (d > 4000) r.push([1, `${que} tiene que estar a 4,00 m o menos de la bajante, y la habitación está a ${a}${cota(d)} m`]); else if (pt && !wc) r.push([0, `${que} tiene que quedar a 4,00 m o menos de la bajante`]);
  }
  if (l.aire === 'no') r.push([1, e.tipo === 'cocina' ? 'No hay salida para la campana: hay que buscarle una' : 'El baño no tiene ventana ni salida de aire: hay que buscarle una']); return r;
}
// Lo que llega de una copia
function limpiarLimites(e, o, empl) {
  const n = paredes(e).length, xy = (v) => Number.isInteger(v) && Math.abs(v) <= 200000, par = (p) => Array.isArray(p) && p.length === 2 && p.every(xy);
  if (empl === 'no') e.empl = 'no'; else { const l = lineasE({ empl: Array.isArray(empl) && empl.every(Array.isArray) ? empl : 0 }).filter((v) => Array.isArray(v) && v.length > 1 && v.length <= 60 && v.every(par) && v.some((p) => p[0] !== v[0][0] || p[1] !== v[0][1])).slice(0, 60); if (l.length) e.empl = l.map((v) => v.map((p) => p.slice())); }
  if (!o || typeof o !== 'object') return; const r = {};
  ['carga', 'pilares', 'techo', 'baja', ...Object.keys(L_PUNTOS)].forEach((k) => { if (o[k] === NOSE) r[k] = NOSE; });
  if (Array.isArray(o.carga)) r.carga = [...new Set(o.carga)].filter((i) => Number.isInteger(i) && i >= 0 && i < n); if (Array.isArray(o.pilares)) r.pilares = o.pilares.filter(par).slice(0, 40).map((p) => p.slice());
  if (Number.isInteger(o.techo) && o.techo > 0 && o.techo <= 10000) r.techo = o.techo; if (Number.isInteger(o.baja) && o.baja >= 0 && o.baja <= 1000) r.baja = o.baja; if (['si', 'no', NOSE].includes(o.clima)) r.clima = o.clima;
  Object.keys(L_PUNTOS).forEach((k) => { const p = o[k]; if (p === 'no' && ['aire', 'gas'].includes(k)) r[k] = 'no'; else if (p && xy(p.x) && xy(p.y)) r[k] = { x: p.x, y: p.y, ax: p.ax ? 1 : 0, ay: p.ay ? 1 : 0 }; }); if (Object.keys(r).length) e.lim = r;
}
