/* ---- Ampliar una estancia ---- Un recinto es una estancia pequeña pegada a una pared de la de ahora. e.recintos = [r]
   r: { forma, largo, ancho, lados, alto, aprox } con su pared de contacto abajo (y = ancho); largo va a lo largo de esa pared y ancho es el fondo.
   pared: la de la estancia que comparten. grosor: el de esa pared. lado: esquina desde la que se sitúa (0 izquierda, 1 derecha, vista desde dentro) y sep: a cuánto está; negativo si sobresale.
   tira: 'todo', o { a, w }: desde dónde y cuánto se tira. Todo son ángulos rectos */
const dentroDe = (v, x, y) => v.reduce((d, a, i) => { const b = v[(i + 1) % v.length]; return (a[1] > y) !== (b[1] > y) && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) ? !d : d; }, false);
// Junta, corta o resta contornos rectos: se parte todo en casillas, vale(d) dice cuáles cuentan (d[i]: está dentro del contorno i) y se recorre el borde.
// Devuelve los contornos en sentido horario, de una pared de arriba en adelante; los agujeros salen al revés, con área negativa
function contornos(ps, vale) {
  const [X, Y] = [0, 1].map((k) => [...new Set(ps.flatMap((v) => v.map((p) => Math.round(p[k]))))].sort((a, b) => a - b)), M = Y.slice(1).map((y, j) => X.slice(1).map((x, i) => vale(ps.map((v) => dentroDe(v, (x + X[i]) / 2, (y + Y[j]) / 2)))));
  const hay = (i, j) => !!(M[j] && M[j][i]), T = new Map(), va = (a, b) => { const k = a.join(); T.set(k, [...(T.get(k) || []), [a, b]]); }, r = [];
  M.forEach((f, j) => f.forEach((si, i) => { if (!si) return; const a = [X[i], Y[j]], b = [X[i + 1], Y[j]], c = [X[i + 1], Y[j + 1]], d = [X[i], Y[j + 1]]; if (!hay(i, j - 1)) va(a, b); if (!hay(i + 1, j)) va(b, c); if (!hay(i, j + 1)) va(c, d); if (!hay(i - 1, j)) va(d, a); }));
  while (T.size) {
    const v = []; let t = [...T.values()][0][0]; const ini = t[0].join();
    do {
      const k = t[0].join(), l = T.get(k).filter((x) => x !== t); if (l.length) T.set(k, l); else T.delete(k); v.push(t[0]); const u = t, n = T.get(t[1].join()) || [];
      t = n.find((x) => (u[1][0] - u[0][0]) * (x[1][1] - x[0][1]) - (u[1][1] - u[0][1]) * (x[1][0] - x[0][0]) > 0) || n[0]; // si dos zonas se tocan en una esquina, cada una por su lado
    } while (t && t[0].join() !== ini);
    const w = v.filter((p, i) => { const a = v[(i + v.length - 1) % v.length], b = v[(i + 1) % v.length]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); }), y0 = Math.min(...w.map((p) => p[1])), i = w.findIndex((p, k) => p[1] === y0 && w[(k + 1) % w.length][1] === y0);
    r.push(w.slice(i).concat(w.slice(0, i)));
  }
  return r;
}
const mayor = (l) => l.reduce((a, b) => !a || area2(b) > area2(a) ? b : a, null);
// El contorno, g mm más grande por cada lado
const ensancha = (v, g) => v.map((p, i) => { const a = v[(i + v.length - 1) % v.length], b = v[(i + 1) % v.length], n = (q, s) => [Math.sign(s[1] - q[1]), -Math.sign(s[0] - q[0])], m = n(a, p), o = n(p, b); return [p[0] + (m[0] + o[0]) * g, p[1] + (m[1] + o[1]) * g]; });
// Dónde empieza y acaba el sitio junto a una pared: en un rincón hacia fuera, la pared de al lado también ocupa
function topes(e, i, g) { const ps = paredes(e), p = ps[i], a = ps[(i + ps.length - 1) % ps.length], b = ps[(i + 1) % ps.length], c = (n) => n[0] * p.d[0] + n[1] * p.d[1]; return [c(a.n) > .5 ? g : 0, c(b.n) < -.5 ? p.largo - g : p.largo]; }
const sitioR = (e, r) => { const t = topes(e, r.pared, r.grosor); return r.lado ? t[1] - r.sep - r.largo : t[0] + r.sep; };
// De las medidas del recinto (s a lo largo de la pared de la estancia, t hacia fuera de ella) al plano
const junto = (e, r, s, t) => { const p = paredes(e)[r.pared]; return [0, 1].map((k) => Math.round(p.p[k] + p.d[k] * s + p.n[k] * t)); };
const enPlano = (e, r) => vertices(r).map(([x, y]) => junto(e, r, sitioR(e, r) + x, r.grosor + r.ancho - y));
// Lo que comparten de pared, y el trozo de ella que se tira: [desde, hasta], medido en la pared de la estancia
function contacto(e, r) {
  const v = vertices(r), p = paredes(e)[r.pared], s = v && p && sitioR(e, r); if (!v || !p) return null;
  return v.map((a, i) => [a, v[(i + 1) % v.length]]).filter(([a, b]) => a[1] === r.ancho && b[1] === r.ancho).map(([a, b]) => [Math.max(0, s + b[0]), Math.min(p.largo, s + a[0])]).filter((c) => c[1] - c[0] >= 200).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0] || null;
}
function tramoR(e, r) { const c = contacto(e, r); if (!c || !r.tira || r.tira === 'todo') return r.tira && c; const t = [Math.max(c[0], r.tira.a), Math.min(c[1], r.tira.a + r.tira.w)]; return t[1] - t[0] >= 100 ? t : null; }
const recintos = (e) => (!esFinal(e) && e.recintos) || [], tramos = (e) => recintos(e).map((r) => [r, tramoR(e, r)]).filter((x) => x[1]).map(([r, t]) => ({ r, pared: r.pared, a: t[0], b: t[1] }));
const enTramo = (e, i, s) => tramos(e).some((t) => t.pared === i && s > t.a && s < t.b), tramoEntero = (e, t) => t.b - t.a >= paredes(e)[t.pared].largo - 1;
// La estancia con sus recintos y el sitio que dejan las paredes tiradas, en un solo contorno. des: cuánto se corre respecto al plano de ahora. null si aún no hay ninguno terminado
function ampliada(e) {
  const l = tramos(e); if (!l.length || e.forma === 'I') return null;
  const c = contornos([vertices(e), ...l.map((t) => enPlano(e, t.r)), ...l.map(({ r, a, b }) => [[a, 0], [b, 0], [b, r.grosor], [a, r.grosor]].map((q) => junto(e, r, ...q)))], (d) => d.some(Boolean)); if (c.length !== 1 || c[0].length > 38) return null;
  const des = [0, 1].map((k) => 0 - Math.min(...c[0].map((p) => p[k]))), v = c[0].map((p) => [p[0] + des[0], p[1] + des[1]]); return sencillo(v) ? { v, des } : null;
}
// Convierte lo dibujado (en mm, sobre el plano de la estancia) en un recinto pegado a su pared. Devuelve un texto si no se entiende
function recintoDe(e, v) {
  const g = e.muro, otros = recintos(e).filter((r) => contacto(e, r)).map((r) => enPlano(e, r)), libre = contornos([v, ...[vertices(e), ...otros].map((p) => ensancha(p, g))], (d) => d[0] && !d.slice(1).some(Boolean));
  if (libre.some((c) => area2(c) < 0)) return 'Dibuja solo lo que se suma, sin rodear la habitación'; const c = mayor(libre); if (!c || area2(c) < 5e5) return 'Dibújalo fuera de la habitación, a un lado';
  const b = cajaDe(c), m = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; let mejor = null;
  paredes(e).forEach((p) => { // la pared que más comparte y más cerca queda
    const s = c.map((q) => (q[0] - p.p[0]) * p.d[0] + (q[1] - p.p[1]) * p.d[1]), t = c.map((q) => (q[0] - p.p[0]) * p.n[0] + (q[1] - p.p[1]) * p.n[1]), toca = Math.min(p.largo, Math.max(...s)) - Math.max(0, Math.min(...s));
    if ((m[0] - p.p[0]) * p.n[0] + (m[1] - p.p[1]) * p.n[1] <= 0 || toca < 300) return; const n = toca - 2 * Math.max(0, Math.min(...t) - g); if (!mejor || n > mejor.n) mejor = { n, p };
  });
  if (!mejor) return 'Dibújalo pegado a una de las paredes de la habitación';
  const { p } = mejor, G = 1e6, w = mayor(contornos([c.map((q) => [(q[0] - p.p[0]) * p.d[0] + (q[1] - p.p[1]) * p.d[1], g - (q[0] - p.p[0]) * p.n[0] - (q[1] - p.p[1]) * p.n[1]]), [[-G, -G], [G, -G], [G, 0], [-G, 0]]], (d) => d[0] && d[1])); if (!w) return 'Dibújalo pegado a una de las paredes de la habitación';
  const [t0, t1] = topes(e, p.i, g), iman = Math.max(300, p.largo * .1), cerca = Math.max(...w.map((q) => q[1])), red = (x) => Math.round(x / 50) * 50;
  const hace = (pega) => {
    const l = contornos([w.map(([x, y]) => [pega && Math.abs(x - t0) < iman ? t0 : pega && Math.abs(x - t1) < iman ? t1 : red(x), y === cerca ? 0 : red(y)])], (d) => d[0]), z = l.length === 1 && l[0]; if (!z || !sencillo(z)) return null;
    const [x0, y0, x1] = cajaDe(z), r = { id: nuevoId(), pared: p.i, grosor: g, lado: 0, sep: 0, tira: null, forma: z.length === 4 ? 'R' : 'D', largo: x1 - x0, ancho: -y0, alto: e.alto, muro: g, aprox: { alto: 1, grosor: 1, sep: 1 }, huecos: [], muebles: [], obra: [] };
    r.lado = x0 !== t0 && (x1 === t1 || Math.abs(x1 - t1) < Math.abs(x0 - t0)) ? 1 : 0; r.sep = r.lado ? t1 - x1 : x0 - t0; if (r.forma === 'D') r.lados = aLados(z); clavesBase(r).forEach((k) => { r.aprox[k] = 1; }); return problemaR(e, r) ? null : r;
  };
  return hace(true) || hace(false) || 'No se ha entendido. Dibújalo otra vez, pegado a una pared';
}
// Lo que se ha repasado con el dedo, en mm del plano, sobre la pared que comparten. Un toque, o casi toda, es toda
function ponTira(e, r, pts) {
  const p = paredes(e)[r.pared], c = contacto(e, r), s = pts.map((q) => (q[0] - p.p[0]) * p.d[0] + (q[1] - p.p[1]) * p.d[1]), t = pts.map((q) => (q[0] - p.p[0]) * p.n[0] + (q[1] - p.p[1]) * p.n[1]), L = c[1] - c[0], red = (x) => Math.round(x / 50) * 50; let a = Math.max(c[0], Math.min(...s)), b = Math.min(c[1], Math.max(...s));
  if (Math.min(...t.map((x) => Math.abs(x - r.grosor / 2))) > 700 || Math.max(...s) < c[0] - 300 || Math.min(...s) > c[1] + 300) return false;
  ['ta', 'tw'].forEach((k) => delete r.aprox[k]); r.tira = 'todo'; if (b - a < 150) return true; // un toque
  const iman = Math.max(200, L * .1); if (a - c[0] < iman) a = c[0]; if (c[1] - b < iman) b = c[1];
  e.huecos.filter((h) => h.pared === r.pared).forEach((h) => { if (h.dist < b && h.dist + h.ancho > a) { a = Math.max(c[0], Math.min(a, h.dist)); b = Math.min(c[1], Math.max(b, h.dist + h.ancho)); } }); // una puerta no se corta por la mitad
  if (a > c[0] || b < c[1]) { a = a === c[0] ? a : Math.max(c[0], red(a)); r.tira = { a, w: Math.min(c[1] - a, red(b - a)) }; r.aprox.ta = r.aprox.tw = 1; }
  return true;
}
/* Lo que se mide de un recinto, en orden. seg: de dónde a dónde, sobre el plano */
function preguntasR(e, r) {
  if (!contacto(e, r)) return []; const l = [], s0 = sitioR(e, r), en = (x, y) => junto(e, r, s0 + x, r.grosor + r.ancho - y), pon = (clave, titulo, ayuda, seg, mas) => l.push({ clave, titulo, ayuda, seg, max: 50000, leer: (x) => x[clave], ...mas }), base = preguntas(r).filter((q) => q.clave !== 'alto');
  const T = topes(e, r.pared, r.grosor), c = contacto(e, r), justo = !r.sep && !r.aprox.largo && !r.aprox.l0 && Math.abs(T[1] - T[0] - r.largo) <= 30, dif = Math.abs(r.sep);
  if (r.forma === 'R') { pon('largo', 'Ancho del recinto nuevo', 'Por dentro, a lo largo de la pared que se tira', [en(0, r.ancho / 2), en(r.largo, r.ancho / 2)]); pon('ancho', 'Fondo del recinto nuevo', 'Por dentro, desde la pared que se tira hasta el final', [en(r.largo / 2, r.ancho), en(r.largo / 2, 0)]); }
  else base.forEach((q, i) => l.push({ ...q, titulo: `Pared ${i + 1} de ${base.length} del recinto`, ayuda: 'La marcada en el croquis, por dentro, de esquina a esquina', seg: q.seg.map((x) => en(...x)) }));
  pon('grosor', 'Grosor de la pared que se tira', 'Se puede medir en el marco de una puerta', [junto(e, r, (c[0] + c[1]) / 2, 0), junto(e, r, (c[0] + c[1]) / 2, r.grosor)], { max: 1000 });
  const z = T[r.lado]; if (!justo) pon('sep', r.sep < 0 ? 'Cuánto sobresale de la esquina' : 'De la esquina al recinto nuevo', r.sep < 0 ? 'Desde el punto negro hasta donde acaba el recinto' : 'Desde el punto negro. Si está a ras, pon 0', [junto(e, r, z, r.grosor / 2), junto(e, r, r.lado ? z - r.sep : z + r.sep, r.grosor / 2)], { cero: true, punto: true, leer: (x) => Math.abs(x.sep) });
  if (r.tira && r.tira !== 'todo') { const { a, w } = r.tira; pon('ta', 'Dónde se empieza a tirar', 'Desde el punto negro, la esquina de la habitación', [junto(e, r, 0, 0), junto(e, r, a, 0)], { cero: true, punto: true, leer: (x) => x.tira.a }); pon('tw', 'Cuánta pared se tira', 'De lado a lado del paso', [junto(e, r, a, 0), junto(e, r, a + w, 0)], { leer: (x) => x.tira.w }); }
  pon('alto', 'Alto del recinto nuevo', 'Del suelo al techo', null, { max: 10000 }); return l;
}
const pendientesR = (e, r) => preguntasR(e, r).filter((q) => r.aprox[q.clave] && !sobra(r, q.clave)), faltanR = (e) => recintos(e).reduce((s, r) => s + (r.tira ? pendientesR(e, r).length : 1), 0);
// Por qué no puede ser así, o nada
function problemaR(e, r) {
  if (!vertices(r)) return 'Con esa medida las paredes del recinto no cierran'; if (r.grosor < 20) return 'Una pared tiene al menos 0,02 m'; if (!contacto(e, r)) return 'Con esa medida el recinto ya no toca la pared de la habitación';
  const otros = recintos(e).filter((x) => x.id !== r.id && contacto(e, x)).map((x) => enPlano(e, x)); if (contornos([enPlano(e, r), ...[vertices(e), ...otros].map((v) => ensancha(v, 10))], (d) => d[0] && d.slice(1).some(Boolean)).length) return `Con esa medida el recinto se mete en ${otros.length ? 'otra parte' : 'la habitación'}`;
  const c = contacto(e, r); if (r.tira && r.tira !== 'todo' && !r.aprox.tw && !r.aprox.ta && (r.tira.a < c[0] - 1 || r.tira.a + r.tira.w > c[1] + 1)) return `Se sale de la pared que comparten, que va de ${cota(c[0])} a ${cota(c[1])} m desde esa esquina`;
  return r.tira && !tramoR(e, r) ? 'Con esa medida no queda pared que tirar ahí' : '';
}
// Pone una medida. Devuelve el problema, si lo hay, y entonces no cambia nada
function medirR(e, id, clave, mm) {
  const r = structuredClone(recintos(e).find((x) => x.id === id)), q = preguntas(r).find((x) => x.clave === clave);
  if (q) medir(r, q, mm); else { delete r.aprox[clave]; if (clave === 'sep') r.sep = r.sep < 0 ? -mm : mm; else if (clave === 'ta') r.tira.a = mm; else if (clave === 'tw') r.tira.w = mm; else r[clave] = mm; }
  const m = problemaR(e, r); if (m) return m; Object.keys(r.aprox).forEach((k) => { if (k === 'sep' && !preguntasR(e, r).some((x) => x.clave === 'sep')) delete r.aprox.sep; });
  e.recintos = e.recintos.map((x) => x.id === id ? r : x); return '';
}
// Lo que se tira con los recintos: [nombre, m² de pared, grosor]. Las paredes enteras ya cuentan como paredes que se tiran
const tiradoParcial = (e) => tramos(e).filter((t) => !tramoEntero(e, t)).map((t) => {
  const p = paredes(e)[t.pared], total = areaDe(recorte([[0, 0], ...alturas(e, p.p, p.q).map(([x, h]) => [x, h]), [p.largo, 0]], t.a, 0, t.b, 1e6)), fuera = e.huecos.filter((h) => h.pared === t.pared).reduce((s, h) => s + Math.max(0, Math.min(t.b, h.dist + h.ancho) - Math.max(t.a, h.dist)) * h.alto, 0);
  return { n: `Tirar parte de la pared: ${p.nombre.toLowerCase()}, ${cota(t.b - t.a)} m de ancho`, a: (total - fuera) / 1e6, grosor: t.r.grosor };
});
// Lo que llega de una copia
function limpiarRecintos(e, l) {
  const n = paredes(e).length, ent = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  return (Array.isArray(l) ? l : []).slice(0, 12).filter((o) => o && typeof o === 'object').map((o) => {
    const D = o.forma === 'D' && Array.isArray(o.lados) && o.lados.length < 40 && o.lados.length % 2 === 0 && o.lados.every((m) => ent(m, -50000, 50000)) && deLados(o.lados);
    if (!ent(o.pared, 0, n - 1) || !ent(o.grosor, 20, 1000) || !ent(o.sep, -50000, 50000) || !ent(o.alto, 1, 10000) || !(D || (ent(o.largo, 1, 50000) && ent(o.ancho, 1, 50000)))) return null;
    const r = { id: /^[\w-]{1,60}$/.test(o.id) ? o.id : nuevoId(), pared: o.pared, grosor: o.grosor, lado: o.lado ? 1 : 0, sep: o.sep, tira: null, forma: D ? 'D' : 'R', largo: o.largo, ancho: o.ancho, alto: o.alto, muro: e.muro, aprox: {}, huecos: [], muebles: [], obra: [] }; if (D) { r.lados = o.lados.slice(); encuadra(r); if (Array.isArray(o.deriva)) r.deriva = [0, 1].map((k) => D[o.deriva[k]] ? o.deriva[k] : null); }
    r.tira = o.tira === 'todo' ? 'todo' : o.tira && ent(o.tira.a, 0, 50000) && ent(o.tira.w, 100, 50000) ? { a: o.tira.a, w: o.tira.w } : null;
    clavesBase(r).concat('grosor', 'sep', 'ta', 'tw').forEach((k) => { if (o.aprox && o.aprox[k]) r.aprox[k] = 1; }); return r;
  }).filter((r) => r && contacto(e, r));
}
