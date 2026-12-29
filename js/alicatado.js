/* ---- Alicatados ---- Una estancia puede llevar varios. e.azul = [{ id, f: la pieza ('300x600', ancho por alto; '' si no se sabe), j: la junta en décimas de mm,
   t: cómo se coloca, p: [paredes], c: [pilares y vigas que se le han dado a mano], y: cuánto se sube, x: { superficie: [corrido, subido] } }]. Todo en mm.
   En reforma se mantienen alicP (todas las paredes) y formato (el del primero), que es lo que miran las preguntas y las copias antiguas */
const TRABAS = { recto: 'A junta seguida', medio: 'Trabado a la mitad', tercio: 'Trabado a un tercio', espiga: 'En espiga' };
const claveS = (s) => s.cosa ? `${s.cosa.id}.${s.cara}` : 'p' + s.pared;
// Lo subido vale para todas las paredes y pilares del mismo alicatado, para que las juntas casen en las esquinas. Las vigas van aparte
const sitioA = (g, s) => { const a = g.x?.[claveS(s)] || [0, 0]; return s.cosa?.tipo === 'viga' ? a : [a[0], g.y || 0]; };
const unicoA = (e) => { const r = respuestas(e); return { id: 'a0', f: partesF(r.formato) ? r.formato : '', j: numDe(e, 'formatoJ', JUNTA * 10), t: 'recto', p: [], c: [], y: 0, x: {} }; };
/* Qué lleva cada uno: [{ g, q: { w, h, j, t } o null si no hay medida, al: sus superficies }]. Los pilares y las vigas van con la pared en la que se apoyan, salvo que se hayan dado a otro */
function gruposA(e, al = alicatadoNuevo(e)) {
  const l = e.azul?.length ? e.azul : [unicoA(e)], de = (i) => l.find((g) => g.p.includes(i)) || l[0], hay = al.filter((s) => !s.cosa).map((s) => s.pared);
  const cosa = (m) => { const a = apoyos(e, m).find((x) => hay.includes(x[0])); return l.find((g) => g.c.includes(m.id)) || (a ? de(a[0]) : l[0]); };
  return l.map((g) => { const f = partesF(g.f); return { g, q: f && { w: f[0], h: f[1], j: g.j / 10, t: f[0] === f[1] && g.t === 'espiga' ? 'recto' : g.t }, al: al.filter((s) => (s.cosa ? cosa(s.cosa) : de(s.pared)) === g).map((s) => ({ ...s, at: sitioA(g, s) })) }; }).filter((x) => x.al.length);
}
const nombreA = (g) => (partesF(g.f) ? nombreFormato(g.f) + (g.t === 'recto' ? '' : ', ' + TRABAS[g.t].toLowerCase()) : 'Medida por decidir');
const dondeA = (al) => { const n = [...new Set(al.map((s) => s.cosa ? s.cod : letraP(s.pared)))]; return n.length > 1 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n[0]; };
// Lo que se guarda en reforma, puesto al día
function sincAzul(e) {
  const r = e.reforma ||= {}; if (!e.azul?.length) { delete e.azul; delete r.alicP; delete r.formato; return; }
  r.alicP = [...new Set(e.azul.flatMap((g) => g.p))].sort((a, b) => a - b); const g = e.azul.find((x) => partesF(x.f)); r.formato = g ? g.f : NOSE; if (g) r.formatoJ = g.j; r.tamano ||= 't';
}
// Una pared o una cosa cambia de alicatado; si ya era de este, se quita
function daA(e, g, que) { const k = typeof que === 'number' ? 'p' : 'c', ya = g[k].includes(que); e.azul.forEach((x) => { x[k] = x[k].filter((v) => v !== que); }); if (!ya) g[k].push(que); sincAzul(e); }
const otraPieza = (g, f) => { g.f = f; g.x = {}; g.y = 0; };
// Las juntas de una superficie, como trazos. Trabado y en espiga, pieza a pieza
function juntasA(s, q) {
  const [x, y] = s.at || [0, 0]; if (q.t === 'recto') return rejilla(s, { ...q, x, y, t: false });
  return puestas(cajaDe(s.poli), q.w, q.h, { ...q, x, y }).flatMap(([u, v, w = q.w, h = q.h]) => { const p = recorte(s.poli, u, v, u + w, v + h); return p.length < 3 ? [] : [...p.map((z, i) => [i ? 'L' : 'M', ...z]), ['L', ...p[0]]]; });
}
// La primera pieza entera, abajo a la izquierda: por ella se empieza. [desde la izquierda, desde abajo]
function primeraA(s, q) {
  const c = cajaDe(s.poli), [x, y] = s.at || [0, 0], l = puestas(c, q.w, q.h, { ...q, x, y }).filter(([u, v, w = q.w, h = q.h]) => u >= c[0] - .5 && v >= c[1] - .5 && u + w <= c[2] + .5 && v + h <= c[3] + .5 && !s.fuera.some((f) => f[0] < u + w - 1 && f[2] > u + 1 && f[1] < v + h - 1 && f[3] > v + 1));
  const a = l.sort((a, b) => a[1] - b[1] || a[0] - b[0])[0]; return a && [a[0] - c[0], a[1] - c[1]];
}
// Lo que hay que correr para que las dos tiras de los lados salgan iguales, y lo más anchas posible
function centrada(L, q) { const a = q.w + q.j, lado = (x) => { const s = resto(x, a) - q.j; return s <= 1 ? q.w : s; }; return Math.round([(L - q.w) / 2, (L + q.j) / 2].map((x) => resto(x, a)).sort((x, y) => lado(y) - lado(x))[0]); }
// Cada cuánto se repite el dibujo, en los dos sentidos: para no guardar números que crecen sin parar
const repiteA = (q) => { const n = { recto: 1, medio: 2, tercio: 3 }[q.t], tum = q.w >= q.h; return n && [(q.w + q.j) * (tum ? 1 : n), (q.h + q.j) * (tum ? n : 1)]; };
function limpiarAzul(e, l) {
  if (!Array.isArray(l) || !paredes(e).length) return; const n = paredes(e).length, ent = (v, m) => Number.isInteger(v) && Math.abs(v) <= m, vistas = new Set(), una = (v) => !vistas.has(v) && !!vistas.add(v), ids = new Set(e.muebles.filter((m) => ['pilar', 'viga'].includes(m.tipo)).map((m) => m.id));
  const r = l.slice(0, 20).filter((g) => g && typeof g === 'object').map((g, i) => ({ id: 'a' + i, f: partesF(g.f) ? g.f : '', j: ent(g.j, 200) && g.j >= 0 ? g.j : JUNTA * 10, t: Object.hasOwn(TRABAS, g.t) ? g.t : 'recto', p: (Array.isArray(g.p) ? g.p : []).filter((v) => ent(v, n - 1) && v >= 0 && una(v)), c: (Array.isArray(g.c) ? g.c : []).filter((v) => ids.has(v) && una(v)), y: ent(g.y, 60000) ? g.y : 0,
    x: Object.fromEntries(Object.entries(g.x && typeof g.x === 'object' ? g.x : {}).slice(0, 200).filter(([k, v]) => (/^p\d{1,2}$/.test(k) || ids.has(k.split('.')[0])) && Array.isArray(v) && v.length === 2 && v.every((z) => ent(z, 60000)))) })).filter((g) => g.p.length || g.c.length);
  if (r.length) { e.azul = r; sincAzul(e); }
}
