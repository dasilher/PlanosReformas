/* ---- Por dónde van los tubos y los cables ---- De cada punto se sube recto por la pared. El agua va por el techo en ángulo recto, con un tubo común del que salen ramales; los cables, directos.
   Si encima hay una puerta o una ventana, se sube por el lado. Los desagües van por el suelo hasta la bajante. Todo en mm */
const letraP = (i) => i < 26 ? String.fromCharCode(65 + i) : 'P' + (i + 1); // las paredes se llaman A, B, C… desde la de arriba, en el sentido del reloj
const camara = (e) => e.reforma?.techoHay === 'si' && e.reforma?.techoQ === 'si' ? numDe(e, 'techoCam', 0) : 0;
// Dónde cabe la letra de una pared: en medio de su trozo más largo sin puertas ni ventanas
function sitioLetra(e, p) {
  const c = [0, ...e.huecos.filter((h) => h.pared === p.i).sort((a, b) => a.dist - b.dist).flatMap((h) => [h.dist, h.dist + h.ancho]), p.largo]; let r = [0, 0]; for (let i = 0; i < c.length; i += 2) if (c[i + 1] - c[i] > r[1] - r[0]) r = [c[i], c[i + 1]]; return (r[0] + r[1]) / 2;
}
const largoDe = (l) => l.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]), 0);
const enP = (p, x, d = 0) => [0, 1].map((k) => p.p[k] + p.d[k] * x + p.n[k] * d);
// Alto de una pared a x de su esquina izquierda, hasta el techo de verdad
function altoEn(e, i, x) {
  const p = paredes(e)[i], l = alturas(e, p.p, p.q), n = Math.max(1, l.findIndex((q) => q[0] >= x)), [a, b] = [l[n - 1], l[n]];
  return a[1] + (b[0] - a[0] ? (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) : 0) + camara(e);
}
// Lo que baja por la pared i hasta el punto x, h: [[x, alto], ...] desde el techo
function bajada(e, i, x, h) {
  const p = paredes(e)[i], vivos = e.huecos.filter((q) => q.pared === i && destinoH(e, q) !== 'quita'), tapa = (c) => vivos.find((q) => c > q.dist - 50 && c < q.dist + q.ancho + 50 && piesHueco(q) + q.alto > h), t = tapa(x), recta = [[x, altoEn(e, i, x)], [x, h]];
  if (!t || piesHueco(t) < h) return recta;
  const c = [t.dist - 150, t.dist + t.ancho + 150].filter((c) => c > 40 && c < p.largo - 40 && !tapa(c)).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
  return c === undefined ? recta : [[c, altoEn(e, i, c)], [c, h], [x, h]];
}
// De a hasta b en línea recta, para los cables; si se sale de la habitación, doblando por sus esquinas
function directo(e, a, b) {
  const v = vertices(e), ps = paredes(e), ve = (p, q) => { for (let s = 1; s < 40; s++) { const x = p[0] + (q[0] - p[0]) * s / 40, y = p[1] + (q[1] - p[1]) * s / 40; if (!dentroDe(v, x, y) && cercaDe(v, [x, y]).m > 5) return false; } return true; };
  if (v.length === 4 || ve(a, b)) return [a, b];
  const n = [a, ...v.map((p, i) => { const s = ps[(i + v.length - 1) % v.length].n, u = ps[i].n; return [0, 1].map((k) => p[k] - (s[k] + u[k]) * 60); }), b], d = n.map((_, i) => i ? Infinity : 0), de = [], hecho = new Set();
  while (hecho.size < n.length) {
    const i = d.reduce((m, x, j) => !hecho.has(j) && (m < 0 || x < d[m]) ? j : m, -1); if (d[i] === Infinity || i === n.length - 1) break; hecho.add(i);
    n.forEach((q, j) => { const m = d[i] + Math.hypot(q[0] - n[i][0], q[1] - n[i][1]); if (!hecho.has(j) && m < d[j] && ve(n[i], q)) { d[j] = m; de[j] = i; } });
  }
  if (d[n.length - 1] === Infinity) return [a, b]; const r = []; for (let i = n.length - 1; i !== undefined; i = de[i]) r.unshift(n[i]); return r;
}
/* La red: une todos los puntos con la raíz en ángulo recto, con tubos comunes y el menor tubo posible (y, a igual tubo, menos piezas).
   Busca en una cuadrícula que pasa por los puntos, las esquinas y los pilares, que se rodean. pts: { pt, z: diámetro, baja: 1 si ahí el tubo sube o baja } · fin: hacia dónde sigue
   la raíz: [x, y], una dirección; 1, sube o baja; 0, acaba ahí. Da { rutas: de cada punto a la raíz, tramos: [a, b, z], tes: [puntos], largo, codos, uniones, reducciones: { z: cuántas } } */
function red(e, raiz, pts, fin = 0) {
  const v = vertices(e), P = [raiz, ...pts.map((q) => q.pt)].map((p) => p.map(Math.round)), pil = e.muebles.filter((m) => m.tipo === 'pilar' && destino(e, m) !== 'quita').map(cajaMueble);
  const ejes = [0, 1].map((k) => { const l = []; P.forEach((p) => { const c = l.find((x) => Math.abs(x - p[k]) <= 40); if (c === undefined) l.push(p[k]); else p[k] = c; }); // dos puntos casi en línea van en línea
    return [...new Set([...l, ...v.map((p) => Math.round(p[k])), ...pil.flatMap((q) => k ? [q.y, q.y + q.d] : [q.x, q.x + q.w]).map(Math.round)])].sort((a, b) => a - b); });
  const [X, Y] = ejes, ny = Y.length, N = X.length * ny, xy = (n) => [X[n / ny | 0], Y[n % ny]], en = (p) => X.indexOf(p[0]) * ny + Y.indexOf(p[1]), vec = Array.from({ length: N }, () => []), cabe = (x, y) => dentroDe(v, x, y) || cercaDe(v, [x, y]).m <= 45;
  const une = (a, b, d) => { const p = xy(a), q = xy(b), x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, m = Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]), mal = ![-5, 5].some((k) => { const u = x + (d ? k : 0), w = y + (d ? 0 : k); return dentroDe(v, u, w) && !pil.some((c) => u > c.x && u < c.x + c.w && w > c.y && w < c.y + c.d); }); const w = m * (mal ? 50 : cercaDe(v, [x, y]).m > 45 ? 1.01 : 1); vec[a].push([b, w, d]); vec[b].push([a, w, d]); }; // lo que no cabe, solo si no hay otra; a igual tubo, pegado a la pared
  for (let n = 0; n < N; n++) { if (n % ny < ny - 1) une(n, n + 1, 1); if (n + ny < N) une(n, n + ny, 0); }
  // El camino más corto desde unos puntos a todos, contando 60 mm por cada giro para no hacer escalones
  const caminos = (de) => {
    const d = new Float64Array(2 * N).fill(Infinity), ant = new Int32Array(2 * N).fill(-1), cola = [], mete = (x) => { let i = cola.length; cola.push(x); while (i) { const q = (i - 1) >> 1; if (cola[q][0] <= x[0]) break; cola[i] = cola[q]; i = q; } cola[i] = x; };
    const saca = () => { const r = cola[0], x = cola.pop(), n = cola.length; if (n) { let i = 0; for (;;) { let h = 2 * i + 1; if (h >= n) break; if (h + 1 < n && cola[h + 1][0] < cola[h][0]) h++; if (cola[h][0] >= x[0]) break; cola[i] = cola[h]; i = h; } cola[i] = x; } return r; };
    de.forEach((n) => [0, 1].forEach((k) => { d[2 * n + k] = 0; mete([0, 2 * n + k]); })); while (cola.length) { const [m, s] = saca(), n = s >> 1; if (m > d[s]) continue; vec[n].forEach(([b, c, k]) => { const t = 2 * b + k, w = m + c + (k === (s & 1) ? 0 : 60); if (w < d[t] - 1e-6) { d[t] = w; ant[t] = s; mete([w, t]); } }); }
    const mejor = (n) => d[2 * n] <= d[2 * n + 1] ? 2 * n : 2 * n + 1; return { d: (n) => d[mejor(n)], camino: (n) => { const r = []; for (let s = mejor(n); s >= 0; s = ant[s]) if (r[r.length - 1] !== s >> 1) r.push(s >> 1); return r; } };
  };
  const T = P.map(en), clave = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  const cuenta = (ar) => { // los codos y las tes de cada cruce
    const de = new Map(), pon = (n, d) => { if (!de.has(n)) de.set(n, []); de.get(n).push(d); }; ar.forEach((k) => { const [a, b] = k.split('|').map(Number), p = xy(a), q = xy(b), d = [Math.sign(q[0] - p[0]), Math.sign(q[1] - p[1])]; pon(a, d); pon(b, d.map((x) => -x)); });
    pts.forEach((q, i) => q.baja && pon(T[i + 1], null)); if (fin) pon(T[0], Array.isArray(fin) ? fin : null); let codos = 0, uniones = 0; const nudos = [];
    de.forEach((l, n) => { const recto = l.some((a, i) => a && l.some((b, j) => j > i && b && a[0] === -b[0] && a[1] === -b[1])), c = l.length > 1 && !recto ? 1 : 0, u = Math.max(0, l.length - 2); codos += c; uniones += u; if (c || u) nudos.push([n, c, u]); }); return { codos, uniones, nudos };
  };
  const monta = (extra) => { // primero lo gordo, que tiene que ir derecho a la bajante; luego, lo que quede más cerca de lo ya puesto
    const hay = new Set([T[0]]), ar = new Set(); let faltan = [...new Set([...T.slice(1), ...extra])]; const gordo = new Set(pts.map((q, i) => q.z >= 110 ? T[i + 1] : -1));
    while ((faltan = faltan.filter((n) => !hay.has(n))).length) { const c = caminos([...hay]), l = faltan.filter((n) => gordo.has(n)), n = (l.length ? l : faltan).reduce((a, b) => c.d(b) < c.d(a) ? b : a), r = c.camino(n); r.forEach((q, i) => { hay.add(q); if (i) ar.add(clave(r[i - 1], q)); }); }
    for (let cambia = true; cambia;) { cambia = false; const g = new Map(); ar.forEach((k) => k.split('|').forEach((n) => g.set(+n, (g.get(+n) || 0) + 1))); ar.forEach((k) => { if (k.split('|').some((n) => g.get(+n) === 1 && !T.includes(+n))) { ar.delete(k); cambia = true; } }); }
    const q = cuenta(ar); let largo = 0, peso = 0; ar.forEach((k) => { const [a, b] = k.split('|').map(Number); peso += vec[a].find((x) => x[0] === b)[1]; largo += Math.abs(xy(a)[0] - xy(b)[0]) + Math.abs(xy(a)[1] - xy(b)[1]); }); return { ar, largo, ...q, precio: peso + 60 * (q.codos + q.uniones) };
  };
  // Los cruces que acortan: se prueban los de la cuadrícula y se queda el que más ahorra, hasta que ninguno ahorra
  let mejor = monta([]); if (T.length > 2) {
    const xs = new Set(P.map((p) => p[0])), ys = new Set(P.map((p) => p[1])), cruces = Array.from({ length: N }, (_, n) => n).filter((n) => { const p = xy(n); return xs.has(p[0]) && ys.has(p[1]) && !T.includes(n) && cabe(...p); }), dis = new Map([...T, ...cruces].map((n) => [n, caminos([n])]));
    const arbol = (l) => { const d = l.map((n) => dis.get(l[0]).d(n)), ya = l.map((_, i) => !i); let s = 0; for (let k = 1; k < l.length; k++) { let m = -1; l.forEach((_, i) => { if (!ya[i] && (m < 0 || d[i] < d[m])) m = i; }); ya[m] = true; s += d[m]; const c = dis.get(l[m]); l.forEach((n, i) => { if (!ya[i]) d[i] = Math.min(d[i], c.d(n)); }); } return s; };
    const l = [...new Set(T)]; let s = arbol(l); for (let k = 0; k < T.length; k++) { let b = -1, w = s - 1; cruces.forEach((n) => { const x = l.includes(n) ? Infinity : arbol([...l, n]); if (x < w) { w = x; b = n; } }); if (b < 0) break; l.push(b); s = w; const m = monta(l.slice(new Set(T).size)); if (m.precio < mejor.precio) mejor = m; }
  }
  // De cada punto a la raíz, y qué lleva cada tramo
  const { ar, nudos } = mejor, ady = new Map(), padre = new Map([[T[0], -1]]), carga = new Map(); ar.forEach((k) => { const [a, b] = k.split('|').map(Number); [[a, b], [b, a]].forEach(([x, y]) => ady.set(x, [...(ady.get(x) || []), y])); });
  for (const n of padre.keys()) (ady.get(n) || []).forEach((b) => { if (!padre.has(b)) padre.set(b, n); });
  const limpia = (l) => l.filter((p, i) => !i || i === l.length - 1 || !(l[i - 1][0] === p[0] && p[0] === l[i + 1][0] || l[i - 1][1] === p[1] && p[1] === l[i + 1][1])), rutas = pts.map((q, i) => { const r = []; for (let n = T[i + 1]; n >= 0; n = padre.get(n)) { r.push(xy(n)); const k = padre.get(n); if (k >= 0) carga.set(clave(n, k), [...(carga.get(clave(n, k)) || []), q.z || 0]); } return limpia(r.length > 1 ? r : [r[0], r[0]]); });
  const zDe = (l) => { const m = Math.max(...l); return m === 40 && l.length > 1 ? 50 : m; }, tramos = [...ar].map((k) => { const [a, b] = k.split('|').map(Number); return [xy(a), xy(b), zDe(carga.get(k) || [0])]; }), zEn = (n) => tramos.filter((s) => [s[0], s[1]].some((p) => en(p) === n)).map((s) => s[2]), mas = (o, z, c) => { if (c) o[z] = (o[z] || 0) + c; }, codos = {}, uniones = {}, reducciones = {};
  nudos.forEach(([n, c, u]) => { const z = Math.max(...zEn(n), ...pts.filter((q, i) => T[i + 1] === n).map((q) => q.z || 0), 0); mas(codos, z, c); mas(uniones, z, u); }); [...ady.keys()].forEach((n) => { const l = zEn(n), z = Math.max(...l); l.forEach((x) => x < z && mas(reducciones, `${z} a ${x}`, 1)); });
  return { rutas, tramos, tes: nudos.filter((q) => q[2] && (ady.get(q[0]) || []).length > 2).map((q) => xy(q[0])), largo: mejor.largo, codos, uniones, reducciones, llegan: (ady.get(T[0]) || []).length || 1 };
}
// Lo que sigue en su sitio o se pone, sin lo que se quita. Si la habitación se ha encogido, dentro de ella
function quedan(e) {
  const c = cajaDe(vertices(e)), entre = (v, a, b) => Math.max(a, Math.min(b, v)); return obraEnOrden(e).filter((o) => (!enPared(o) || paredes(e)[o.pared]) && (o.nuevo || destinoL(e, o) !== 'quita')).map((o) => {
    if (!enPared(o)) return { ...o, x: entre(o.x, c[0], c[2]), y: entre(o.y, c[1], c[3]) }; const dist = entre(o.dist, 0, Math.max(0, paredes(e)[o.pared].largo - o.w)); return { ...o, dist, alto: Math.min(o.alto, altoEn(e, o.pared, dist + o.w / 2)) };
  });
}
// De dónde llega todo si no se ha marcado: por encima de la puerta
const porPuerta = (e) => { const h = e.huecos.find((q) => q.tipo === 'puerta' && destinoH(e, q) !== 'quita'); return h && paredes(e)[h.pared] ? { i: h.pared, x: h.dist + h.ancho / 2 } : { i: 0, x: 0 }; };
function aparatoDe(e, o) {
  if (o.mueble) return e.muebles.find((m) => m.id === o.mueble); const q = enPared(o) ? enP(paredes(e)[o.pared], o.dist + o.w / 2) : [o.x, o.y];
  return e.muebles.find((m) => { const b = cajaMueble(m); return tomasDe(m).length && q[0] > b.x - 200 && q[0] < b.x + b.w + 200 && q[1] > b.y - 200 && q[1] < b.y + b.d + 200; });
}
const DOBLE = ['lavabo', 'ducha', 'banera', 'bide', 'fregadero'], corto = (m, o) => (m ? m.nombre : o.nombre).replace(/ con mueble$/, '').replace(/^Plato de ducha$/, 'Ducha');
const numera = (l) => { const n = {}; l.sort((a, b) => a.i - b.i || a.x - b.x).forEach((q) => { n[q.t] = (n[q.t] || 0) + 1; q.k = q.t + n[q.t]; }); return l; }, masDiez = (mm) => Math.ceil(mm * 1.1 / 1000);
/* Agua. tomas: { t: F o C, k: código, n: qué es, i: pared, x, h, hace, baja, ruta } · des: { k, n, z: diámetro, ruta, m: hasta la bajante } · metros con un 10 % de más.
   redF, redC y redD: por dónde van los tubos comunes · piezas: [nombre, cuántas, de qué: F o D] */
function aguaDe(p, e) {
  const l = quedan(e), ps = paredes(e), todo = respuestas(e).agua === 'nueva', hace = (o) => o.nuevo || todo, llaves = l.filter((o) => o.tipo === 'llave'), termo = l.find((o) => o.tipo === 'termo'), tomas = [], des = [];
  const pon = (o, t, n, x) => { const L = ps[o.pared].largo; x = Math.max(Math.min(40, L / 2), Math.min(L - 40, x)); tomas.push({ g: 'agua', t, n, i: o.pared, x, h: o.alto, hace: hace(o), baja: bajada(e, o.pared, x, o.alto) }); };
  l.forEach((o) => {
    const x = o.dist + o.w / 2, m = aparatoDe(e, o), n = corto(m, o);
    if (o.tipo === 'agua') {
      if (m && DOBLE.includes(m.tipo)) { const L = ps[o.pared].largo, c = Math.max(Math.min(115, L / 2), Math.min(L - 115, x)); pon(o, 'C', n + ', agua caliente', c - 75); pon(o, 'F', n + ', agua fría', c + 75); } // a 15 cm, la caliente a la izquierda
      else pon(o, 'F', n + (m ? ', agua fría' : ''), o.mueble && l.some((q) => q.tipo === 'desague' && q.mueble === o.mueble && Math.abs(q.alto - o.alto) < 100) ? x > 200 ? x - 150 : x + 150 : x);
    } else if (o.tipo === 'termo') pon(o, 'F', n + ', agua fría', x + 75);
    else if (o.tipo === 'desague') des.push({ g: 'des', t: 'D', n: m ? n + ', desagüe' : n, i: o.pared, x, h: o.alto, hace: hace(o), z: m?.tipo === 'inodoro' ? 110 : 40, de: enP(ps[o.pared], x) });
    else if (o.tipo === 'sumidero') des.push({ g: 'des', t: 'S', n: m ? n + ', sumidero' : n, i: 99, x: o.x, hace: hace(o), z: 50, de: [o.x, o.y] });
  });
  const pu = porPuerta(e), en = (o, x) => o ? { i: o.pared, x: x ?? o.dist + o.w / 2, h: o.alto, o } : pu, ext = (k) => { const z = deFuera(e, k); return z && { ...z, o: { tipo: k === 'termo' ? 'termo' : 'llave' } }; }, fria = (!llaves[0] && ext('fria')) || en(llaves[0]), cal = termo ? en(termo, termo.dist + termo.w / 2 - 75) : llaves[1] ? en(llaves[1]) : ext('termo') || { ...fria, x: fria.x + (fria.x + 100 < (ps[fria.i]?.largo || 0) ? 100 : -100), junto: 1, o: null };
  [fria, cal].forEach((f) => { if (f.b) return void (f.baja = null); f.pt = enP(ps[f.i], f.x); f.baja = f.h === undefined ? null : bajada(e, f.i, f.x, f.h); if (f.baja) f.pt = enP(ps[f.i], f.baja[0][0]); });
  numera(tomas); const ha = tomas.filter((q) => q.hace), sigue = (f) => f.baja || f.b ? 1 : ps[f.i] ? ps[f.i].n.map((x) => -Math.round(x)) : 1, redDe = (t, f) => { const l = ha.filter((q) => q.t === t); if (!l.length) return null; const r = red(e, f.pt, l.map((q) => ({ pt: enP(ps[q.i], q.baja[0][0]), baja: 1 })), sigue(f)); l.forEach((q, i) => { q.ruta = r.rutas[i]; }); return r; };
  const redF = redDe('F', fria), redC = redDe('C', cal), dobla = (q) => q?.baja ? q.baja.length - 2 : 0, tubo = (t, r, f) => r ? masDiez(r.largo + ha.reduce((a, q) => a + (q.t === t ? largoDe(q.baja) : 0), 0) + (f.junto ? 0 : f.b ? f.m : f.baja ? largoDe(f.baja) : 0)) : 0;
  const bjs = bajantesDe(p, e), bj = bjs[0] || null, llega = (b) => { const o = [b.x, b.y], v = vertices(e), c = dentroDe(v, ...o) ? o : cercaDe(v, o).q; return { o, c, fuera: c === o ? [] : Math.abs(c[0] - o[0]) > 40 && Math.abs(c[1] - o[1]) > 40 ? [[o[0], c[1]], o] : [o] }; }; // cada desagüe, a la bajante más cercana (q.bj)
  numera(des).forEach((q) => { if (bj) q.bj = masCerca(bjs, q.de); }); const hd = des.filter((q) => q.hace), metros = {}, sumaP = {}, sumaD = (o, n) => Object.entries(o).forEach(([z, c]) => { sumaP[n(z)] = (sumaP[n(z)] || 0) + c; });
  const redD = bjs.map((b) => { // una red por bajante
    const l = hd.filter((q) => q.bj === b); if (!l.length) return null; const { o, c, fuera } = llega(b), dir = fuera[0] && [0, 1].map((k) => fuera[0][k] - c[k]), r = red(e, c, l.map((q) => ({ pt: q.de, z: q.z, baja: q.t === 'D' ? 1 : 0 })), dir ? Math.abs(dir[0]) > Math.abs(dir[1]) ? [Math.sign(dir[0]), 0] : [0, Math.sign(dir[1])] : 0), z = Math.max(...l.map((q) => q.z)) === 40 && l.length > 1 ? 50 : Math.max(...l.map((q) => q.z)), sale = [c, ...fuera];
    sale.slice(1).forEach((x, i) => r.tramos.push([sale[i], x, z])); if (fuera.length > 1) r.codos[z] = (r.codos[z] || 0) + 1; l.forEach((q, i) => { q.ruta = [...r.rutas[i], ...fuera]; q.m = largoDe(q.ruta); if (q.h) metros[q.z] = (metros[q.z] || 0) + q.h; }); r.tramos.forEach(([x, y, d]) => { metros[d] = (metros[d] || 0) + largoDe([x, y]); });
    sumaD(r.codos, (d) => `Codos de desagüe de ${d} mm`); sumaD(r.uniones, (d) => `Derivaciones en T de ${d} mm`); sumaD(r.reducciones, (d) => `Reducciones de ${d} mm`); sumaD({ [z]: fuera.length ? 1 : r.llegan }, (d) => `Injertos a la bajante, de ${d} mm`); return r;
  }).filter(Boolean);
  const cuantos = (o) => Object.values(o || {}).reduce((a, x) => a + x, 0), piezas = [['Codos de 90°, de 20 mm', cuantos(redF?.codos) + cuantos(redC?.codos) + ha.reduce((a, q) => a + dobla(q), 0) + (redF ? dobla(fria) : 0) + (redC ? dobla(cal) : 0), 'F'], ['Tes de 20 mm', cuantos(redF?.uniones) + cuantos(redC?.uniones), 'F'], ['Codos de salida con rosca', ha.length, 'F'], ['Abrazaderas de 20 mm, una cada 60 cm', Math.ceil(((redF?.largo || 0) + (redC?.largo || 0)) / 600), 'F'], ...Object.entries(sumaP).map(([n, c]) => [n, c, 'D'])].filter((x) => x[1]);
  return { tomas, des, fria, cal, bj, bjs, ha, hd, redF, redC, redD, piezas, mF: tubo('F', redF, fria), mC: tubo('C', redC, cal), mD: [110, 50, 40].map((z) => [z, bj ? masDiez(metros[z] || 0) : 0, hd.filter((q) => q.z === z).length]).filter((x) => x[1] || x[2]), roza: ha.reduce((a, q) => a + largoDe(q.baja), 0) / 1000 };
}
/* Luz, enchufes y aparatos con cable. puntos: { t, k, n, i, x, h, hace, baja } en pared o { t, k, n, pt } en el techo · cab: lo que dan los cables, con sus tramos */
const LETRA_L = { punto: 'L', foco: 'L', led: 'T', aplique: 'A', espejo: 'X', interruptor: 'I', enchufe: 'E', tv: 'TV', horno: 'H', lavadora: 'W', registro: 'R', cuadro: 'Q', extractor: 'V', extractorP: 'V', aire: 'AC', maquina: 'AC', cassette: 'AC', termostato: 'TM', termo: 'TR' };
function luzDe(e) {
  const todo = respuestas(e).luz === 'nueva', l = conMeca(e, quedan(e).filter((o) => LETRA_L[o.tipo])), puntos = numera(l.map((o) => {
    const q = { g: SACA.includes(o.tipo) ? 'aire' : 'luz', t: LETRA_L[o.tipo], n: o.nombre, o, hace: o.nuevo || todo || recable(e, o), i: 99, x: o.x }; if (!enPared(o)) return { ...q, pt: [o.x, o.y] };
    const x = o.dist + o.w / 2; return { ...q, i: o.pared, x, h: o.alto, baja: bajada(e, o.pared, x, o.alto) };
  }));
  return { puntos, ha: puntos.filter((q) => q.hace), cab: cables(e, l.filter((o) => o.nuevo || todo || recable(e, o))) };
}

// Lo que se suele olvidar marcar y cambia el PDF de obra: [pantalla donde se marca, qué falta]
function olvidos(p, e) {
  if (aparte(e) || !vertices(e)) return []; const a = aguaDe(p, e), z = luzDe(e), hay = (l, ...t) => l.some((q) => t.includes(q.t)), r = [];
  if (z.ha.some((q) => LUCES.includes(q.o.tipo)) && !hay(z.puntos, 'I')) r.push(['obra', 'Hay luces y ningún interruptor. Si va fuera de la habitación, cuéntalo aparte']);
  else if (z.ha.some((q) => LUCES.includes(q.o.tipo) && !enciendeDe(e, q.o))) r.push(['obra', 'Hay una luz sin interruptor: toca un interruptor y di qué luces enciende']);
  if (lucesDe(e).length && z.ha.some((q) => q.t === 'I' && !suyas(e, q.o).length)) r.push(['obra', 'Hay un interruptor que no enciende nada: tócalo y di qué luces enciende']);
  if (z.ha.some((q) => !['R', 'Q'].includes(q.t)) && !hay(z.puntos, 'R', 'Q') && !llegaDe(e, 'cuadro').length) r.push(['obra', 'Falta el cuadro de la luz o una caja de registro: los cables se cuentan hasta encima de la puerta']);
  if (hay(a.ha, 'F') && !a.fria.o) r.push(['obra', 'Falta la llave de paso: los tubos de agua se cuentan hasta encima de la puerta']);
  else if (hay(a.ha, 'C') && !a.cal.o) r.push(['obra', 'Falta de dónde llega el agua caliente: la caldera o una segunda llave de paso']);
  if (a.hd.length && !a.bj) r.push(['limites', 'Falta la bajante: no se sabe por dónde van los desagües ni cuánto bajan']);
  return r;
}

/* ---- El planning ---- Los trabajos en orden, con su medida y el material que le toca a cada uno */
const OFICIO = ['', 'Albañil', 'Albañil', '', 'Techos', 'Albañil', 'Alicatador', 'Suelos', 'Pintor', 'Montaje'];
// Lo que se gasta por m². Son los consumos habituales: manda el envase. Van escritos en el PDF
const GASTA = { cola: 5, lamina: 1.1, placa: 1.1, tornillos: 15, pasta: .5, cinta: 1.5, pintura: .2, alisar: 1, saco: 25, escombro: 20 };
const kgJunta = (w, h, j) => (w + h) / (w * h) * 10 * j * 1.6; // kg por m², con una pieza de 1 cm de grueso
// Pasos de una estancia: { fase, of: oficio, n, c, u, ap, lleva: [[material, cantidad, unidad]] }
function pasosDe(p, e) {
  const l = partidas(e), r = [], pon = (fase, of, n, c, u, lleva = [], ap) => { if (c > 0) r.push({ fase, of, n, c, u, ap, lleva: lleva.filter((x) => x[1] > 0) }); };
  l.filter((x) => !x.compra && !x.punto && !x.tab).forEach((x) => pon(x.fase, x.fase === 3 ? /gas/.test(x.n) ? 'Gas' : 'Ventilación' : OFICIO[x.fase], x.n, x.c, x.u, x.mat || (x.m3 > .004 ? [[`Sacos de escombro de ${GASTA.escombro} litros`, Math.ceil(x.m3 * ESPONJA * 1000 / GASTA.escombro), 'ud']] : []), x.ap));
  if (aparte(e)) return r;
  const q = matTabiques(e); if (q.ws.length) { // el pladur se cierra cuando los tubos y los cables ya están dentro y probados
    pon(2, 'Pladur', 'Marcar la pared y poner la banda y los canales, abajo y arriba', q.largo / 1000, 'm', q.base); pon(2, 'Pladur', 'Montantes cada 40 cm', q.n, 'ud', q.pie); pon(2, 'Pladur', 'Placas de un lado', q.a, 'm²', q.caras[0]);
    pon(4, 'Pladur', 'Lana de roca entre los montantes', q.lana.length ? q.a : 0, 'm²', q.lana); pon(4, 'Pladur', 'Placas del otro lado, con las juntas en otro sitio', q.a, 'm²', q.caras[1]); pon(4, 'Pladur', 'Cinta y pasta en las juntas, por los dos lados', 2 * q.a, 'm²', q.juntas);
  }
  const a = aguaDe(p, e), z = luzDe(e), pts = z.ha.filter((q) => !['R', 'Q'].includes(q.t)), pared = pts.filter((q) => q.baja), meca = pared.filter((q) => ['I', 'E', 'TV', 'H', 'W', 'TM'].includes(q.t)), n = (v, uno, mas) => v.length === 1 ? uno : mas;
  pon(3, 'Fontanero', 'Desagües hasta la bajante', a.hd.length, 'ud', [...a.mD.map(([d, m]) => [`Tubo de desagüe de ${d} mm`, m, 'm']), ...a.piezas.filter((x) => x[2] === 'D').map(([n, c]) => [n, c, 'ud'])]);
  pon(3, 'Fontanero', 'Rozas para el agua', a.roza, 'm', [], 1);
  pon(3, 'Fontanero', 'Tubos y tomas de agua', a.ha.length, 'ud', [['Tubo de agua fría de 20 mm', a.mF, 'm'], ['Tubo de agua caliente de 20 mm', a.mC, 'm'], ...a.piezas.filter((x) => x[2] === 'F').map(([n, c]) => [n, c, 'ud'])]);
  pon(3, 'Electricista', 'Rozas para la luz', z.cab.rozas, 'm', [], 1);
  pon(3, 'Electricista', 'Tubos y cajas de luz y enchufes', pts.length, 'ud', [['Tubo corrugado', z.cab.l.reduce((s, x) => s + x.tubo, 0), 'm'], ['Cajas de mecanismo', meca.length, 'ud']]);
  pon(3, 'Electricista', 'Pasar los cables', pts.length, 'ud', l.filter((x) => /^Cable /.test(x.n)).map((x) => [x.hilo ? `Cable ${HILOS[x.hilo][0]} de ${x.s} mm²` : x.n, x.c, 'm']));
  pon(9, 'Electricista', 'Montar los mecanismos', meca.length, 'ud', recuento(meca.map((q) => ({ ...q.o, nombre: q.t === 'I' ? mecanismo(e, q.o) : q.o.nombre, nuevo: true })).map((o) => ({ ...o, nombre: VARIOS[o.nombre] || (o.nombre === OBRA[o.tipo][1] ? OBRA[o.tipo][2] : o.nombre) }))).map((x) => [x.nombre, x.n, 'ud']));
  return r;
}
// Lo que para la obra: después de esa fase no se sigue sin esto
const PARADAS = { 1: ['Sacar el escombro y mirar cómo están los tubos y las paredes por dentro'], 3: ['Probar el agua con presión y los desagües con cubos de agua', 'Probar la luz punto a punto', 'Hacer una foto de cada pared con el metro puesto. No se tapa nada sin esto'], 5: ['Dejar secar lo que diga el envase y probar la ducha llena de agua'], 7: ['Dejar secar la cola antes de pisar y de rejuntar'] };
// Toda la obra: [fase, [paso con su estancia], paradas]
function planningDe(p, es) {
  const l = es.flatMap((e) => pasosDe(p, e).map((x) => ({ ...x, e: e.nombre })));
  const hay = (of) => l.some((x) => x.of === of); return FASES.map((f, i) => [f, l.filter((x) => x.fase === i), (l.some((x) => x.fase === i) && PARADAS[i] || []).filter((v) => /^Probar el agua/.test(v) ? hay('Fontanero') : /^Probar la luz/.test(v) ? hay('Electricista') : true)]).filter((x) => x[1].length);
}
function compraDe(plan) {
  const m = new Map(); plan.forEach(([f, l]) => l.forEach((x) => x.lleva.forEach(([n, c, u]) => { if (/^Sacos de escombro/.test(n)) f = FASES[1]; const k = n + '|' + u, q = m.get(k); if (q) q.c += c; else m.set(k, { f, n, c, u }); }))); return [...m.values()];
}
const cuanto = (c, u) => u === 'ud' ? `${Math.ceil(c)} ud` : u === 'kg' ? `~${Math.ceil(c)} kg` : u === 'l' ? `~${decimales(c, 1)} l` : `${Number.isInteger(c) ? c : decimales(c, 1)} ${u}`;
