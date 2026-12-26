// Medidas y geometría. Todo en milímetros; eje Y hacia abajo, como en pantalla.

// "3,25" o "3.25" (metros) -> 3250. NaN si no es un número claro.
function aMm(texto) {
  const t = String(texto).trim().replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Math.round(Number(t) * 1000) : NaN;
}
function decimales(n, d = 2) { return n.toFixed(d).replace('.', ','); }
function m2(mm2) { return decimales(Math.round(mm2 / 1e4) / 100); }
function ml(mm) { return decimales(Math.round(mm / 10) / 100); }
// No esconde milímetros: 3457 -> "3,457"
function cota(mm) { mm = Math.round(mm); return mm % 10 ? decimales(mm / 1000, 3) : decimales(mm / 1000); }

const LIMITES = { largo: 50000, ancho: 50000, largo2: 50000, ancho2: 50000, diagonal: 70000, alto: 10000, bajo: 10000, bajo2: 10000, resto: 10000 };
function medidaMal(mm, max = 50000) {
  if (!(typeof mm === 'number') || isNaN(mm)) return 'Escribe un número, por ejemplo 3,25';
  if (mm <= 0) return 'Tiene que ser mayor que 0';
  if (mm > max) return 'Se escribe en metros, por ejemplo 3,25';
  return '';
}

// Tercer vértice de un triángulo: a distancia ra de A y rb de B, a la derecha de A->B
function tercero(A, B, ra, rb) {
  const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy);
  const x = (ra * ra - rb * rb + d * d) / (2 * d), y2 = ra * ra - x * x;
  if (!(y2 > 0)) return null;
  const y = Math.sqrt(y2), ux = dx / d, uy = dy / d;
  return [A[0] + ux * x - uy * y, A[1] + uy * x + ux * y];
}

const irregular = (e) => e.forma === 'I';

/* Vértices interiores en sentido horario: el inicio de cada pared es siempre su esquina
   izquierda mirándola desde dentro. Devuelve null si esas medidas no pueden cerrar. */
function vertices(e) {
  const L = e.largo, W = e.ancho;
  if (e.forma === 'D') return deLados(e.lados);
  if (!irregular(e)) return [[0, 0], [L, 0], [L, W], [0, W]];
  const C = e.largo2 || L, D = e.ancho2 || W, p0 = [0, 0], p1 = [L, 0];
  let p2, p3;
  if (e.diagonal) {
    p2 = tercero(p0, p1, e.diagonal, W);
    p3 = p2 && tercero(p0, p2, D, C);
  } else { // sin diagonal: se supone a 90° la esquina de arriba a la izquierda
    p3 = [0, D];
    p2 = tercero(p3, p1, C, W);
    if (p2) { // el cuarto vértice va al otro lado de la línea p3-p1
      const q = tercero(p1, p3, W, C);
      if (q && q[0] + q[1] > p2[0] + p2[1]) p2 = q;
    }
  }
  if (!p2 || !p3) return null;
  const v = [p0, p1, p2, p3];
  const convexo = v.every((a, i) => {
    const b = v[(i + 1) % 4], c = v[(i + 2) % 4];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0;
  });
  return convexo ? v : null;
}

/* ---- Estancia dibujada con el dedo (forma D) ----
   e.lados: largo de cada pared en sentido horario, empezando por una de arriba. Alternan horizontal
   y vertical; el signo dice hacia dónde va: + a la derecha o abajo, - a la izquierda o arriba. */
function deLados(l) {
  let x = 0, y = 0; const v = l.map((m, i) => { const p = [x, y]; if (i % 2) y += m; else x += m; return p; });
  if (x || y || !sencillo(v)) return null;
  const x0 = Math.min(...v.map((p) => p[0])), y0 = Math.min(...v.map((p) => p[1]));
  return v.map((p) => [p[0] - x0, p[1] - y0]);
}
const aLados = (v) => v.map((p, i) => { const q = v[(i + 1) % v.length]; return i % 2 ? q[1] - p[1] : q[0] - p[0]; });
const area2 = (v) => v.reduce((s, a, i) => { const b = v[(i + 1) % v.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
// Contorno en ángulo recto, en sentido horario y sin paredes que se crucen o se toquen
function sencillo(v) {
  const n = v.length, caja = v.map((a, i) => { const b = v[(i + 1) % n]; return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; });
  return n >= 4 && area2(v) > 0 && caja.every((a, i) => a[2] - a[0] + a[3] - a[1] > 0 && caja.every((b, j) => j <= i || j === i + 1 || (!i && j === n - 1) || a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]));
}
// Convierte un trazo a mano en un contorno de ángulos rectos. null si no se entiende
// Quita el temblor del dedo: deja las esquinas que se apartan más de m
function sinTemblor(l, m) {
  const a = l[0], b = l[l.length - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let x = 0, k = 0;
  l.forEach((p, i) => { const h = d ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / d : Math.hypot(p[0] - a[0], p[1] - a[1]); if (h > x) { x = h; k = i; } });
  return x < m ? [a, b] : sinTemblor(l.slice(0, k + 1), m).concat(sinTemblor(l.slice(k), m).slice(1));
}
function enderezar(pts) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), T = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), f = pts[pts.length - 1];
  if (pts.length < 4 || T < 40 || Math.hypot(f[0] - pts[0][0], f[1] - pts[0][1]) > T * .4) return null;
  const p = sinTemblor(pts, T * .035); let r = [];
  const suma = (a, b) => ({ h: a.h, c: (a.c * a.w + b.c * b.w) / (a.w + b.w), w: a.w + b.w });
  const junta = () => { const s = []; r.forEach((t) => { if (s.length && s[s.length - 1].h === t.h) s.push(suma(s.pop(), t)); else s.push(t); }); if (s.length > 1 && s[0].h === s[s.length - 1].h) s[0] = suma(s.pop(), s[0]); r = s; };
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]); if (dx + dy) r.push(dx >= dy ? { h: true, c: (a[1] + b[1]) / 2, w: dx } : { h: false, c: (a[0] + b[0]) / 2, w: dy }); });
  junta();
  while (r.length > 4) { // fuera las paredes diminutas: esquinas redondeadas y tropiezos
    const l = r.map((_, i) => Math.abs(r[(i + 1) % r.length].c - r[(i + r.length - 1) % r.length].c)), i = l.indexOf(Math.min(...l));
    if (l[i] >= T * .08) break;
    r.splice(i, 1); if (i === r.length) r.unshift(r.pop()); junta();
  }
  if (r.length < 4 || r.length > 30) return null;
  [true, false].forEach((h) => { // lo que está casi a la misma altura, a la misma
    let g = []; const cierra = () => { const w = g.reduce((s, t) => s + t.w, 0), c = g.reduce((s, t) => s + t.c * t.w, 0) / w; g.forEach((t) => { t.c = c; }); };
    r.filter((t) => t.h === h).sort((a, b) => a.c - b.c).forEach((t) => { if (g.length && t.c - g[0].c > T * .05) { cierra(); g = []; } g.push(t); }); if (g.length) cierra();
  });
  let v = r.map((t, i) => { const q = r[(i + 1) % r.length]; return t.h ? [q.c, t.c] : [t.c, q.c]; });
  if (area2(v) < 0) v.reverse();
  if (!sencillo(v)) return null;
  const y0 = Math.min(...v.map((q) => q[1])), i = v.findIndex((q, k) => q[1] === y0 && v[(k + 1) % v.length][1] === y0);
  return v.slice(i).concat(v.slice(0, i));
}
// Pone el largo de una pared; lo que sobra o falta lo absorbe la que menos se sabe. false si no puede cerrar
function ponLado(e, i, mm) {
  const libre = (j) => !!e.aprox['l' + j];
  if (e.lados.every((_, j) => libre(j))) { // la primera medida da la escala de todo el dibujo
    const f = mm / Math.abs(e.lados[i]), l = aLados(deLados(e.lados).map((p) => p.map((c) => Math.round(c * f / 10) * 10)));
    if (deLados(l)) { e.lados = l; e.huecos.forEach((h) => { if (e.aprox[h.id + '.dist']) h.dist = Math.round(h.dist * f / 10) * 10; }); }
  }
  const s = Math.sign(e.lados[i]), dif = mm - Math.abs(e.lados[i]), otras = e.lados.map((_, j) => j).filter((j) => j !== i && j % 2 === i % 2);
  if (!dif) return true;
  const puesto = (f) => { const l = e.lados.slice(); l[i] = s * mm; f(l); if (l.some((m) => Math.abs(m) < 20) || !deLados(l)) return false; e.lados = l; return true; };
  const orden = otras.slice().sort((a, b) => libre(b) - libre(a) || (e.deriva?.[i % 2] === b) - (e.deriva?.[i % 2] === a) || (Math.sign(e.lados[a]) === s) - (Math.sign(e.lados[b]) === s) || Math.abs(e.lados[b]) - Math.abs(e.lados[a]));
  const mueve = (l, j) => { l[j] += -s * dif; }, hay = orden.some(libre);
  if (orden.filter((j) => !hay || libre(j)).some((j) => Math.sign(e.lados[j] - s * dif) === Math.sign(e.lados[j]) && puesto((l) => mueve(l, j)))) return true;
  return [s, -s].some((g) => { // entre varias sin medir, a partes proporcionales
    const van = orden.filter((j) => libre(j) && Math.sign(e.lados[j]) === g), t = van.reduce((a, j) => a + Math.abs(e.lados[j]), 0); let queda = -s * dif;
    return van.length > 1 && puesto((l) => van.forEach((j, n) => { const c = n === van.length - 1 ? queda : Math.round(-s * dif * Math.abs(e.lados[j]) / t); l[j] += c; queda -= c; }) || l) && true;
  });
}
const lados = (e) => e.lados.map((_, i) => 'l' + i);
// En cada dirección, la última pared sale de restar las demás: no hace falta medirla
const sobra = (e, clave) => { if (e.forma !== 'D' || !/^l\d+$/.test(clave)) return false; const i = +clave.slice(1); return !lados(e).some((c, j) => j > i && j % 2 === i % 2 && e.aprox[c]); };
function encuadra(e) { const v = vertices(e); if (v) [e.largo, e.ancho] = [0, 1].map((k) => Math.max(...v.map((p) => p[k]))); }
// Las estancias en L de la primera versión pasan a ser dibujadas
function modernizar(e) {
  if (e.forma !== 'L') return e;
  const L = e.largo, W = e.ancho, a = e.corteL, b = e.corteA, v = { si: [[a, 0], [L, 0], [L, W], [0, W], [0, b], [a, b]], sd: [[0, 0], [L - a, 0], [L - a, b], [L, b], [L, W], [0, W]], id: [[0, 0], [L, 0], [L, W - b], [L - a, W - b], [L - a, W], [0, W]], ii: [[0, 0], [L, 0], [L, W], [a, W], [a, W - b], [0, W - b]] }[e.esquina];
  const bien = v && a > 0 && b > 0 && a < L && b < W; e.forma = bien ? 'D' : 'R';
  if (bien) { e.lados = aLados(v); const ap = e.aprox || {}; if (['largo', 'ancho', 'corteL', 'corteA'].some((c) => ap[c])) { lados(e).forEach((c) => { ap[c] = 1; }); e.aprox = ap; } }
  ['esquina', 'corteL', 'corteA'].forEach((c) => { delete e[c]; if (e.aprox) delete e.aprox[c]; }); if (bien && e.aprox) { delete e.aprox.largo; delete e.aprox.ancho; }
  return e;
}

// Antepecho: del suelo al hueco de la ventana. Mientras no se mida, se pone uno que quepa y queda pendiente
const CAMPOS_HUECO = ['dist', 'ancho', 'antepecho', 'alto'], piesHueco = (h) => h.tipo === 'ventana' ? h.antepecho || 0 : 0;
function antepechos(e) {
  e.huecos.forEach((h) => {
    const c = h.id + '.antepecho'; if (h.tipo !== 'ventana' || (h.antepecho >= 0 && !e.aprox[c])) return;
    h.antepecho = Math.max(0, Math.min(1000, Math.floor((altoLibre(e, h) - h.alto) / 10) * 10 - 100)) || 0; e.aprox[c] = 1;
  });
  return e;
}
function paredes(e) {
  const v = vertices(e) || [], cuenta = {};
  return v.map((p, i) => {
    const q = v[(i + 1) % v.length], largo = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const d = [(q[0] - p[0]) / largo, (q[1] - p[1]) / largo], n = [d[1], -d[0]]; // n: hacia fuera
    const lado = Math.abs(n[0]) > Math.abs(n[1]) ? (n[0] > 0 ? 'derecha' : 'izquierda') : (n[1] > 0 ? 'abajo' : 'arriba');
    cuenta[lado] = (cuenta[lado] || 0) + 1;
    return { i, p, q, d, n, largo: Math.round(largo), nombre: 'Pared de ' + ({ derecha: 'la derecha', izquierda: 'la izquierda' }[lado] || lado) + (cuenta[lado] > 1 ? ' (2)' : '') };
  });
}

/* ---- Muebles: rectángulos girados de 90 en 90; x, y es el centro ---- */
function cajaMueble(m) {
  const g = m.rot % 180, w = g ? m.d : m.w, d = g ? m.w : m.d;
  return { x: m.x - w / 2, y: m.y - d / 2, w, d };
}
function esquinas(m) { const b = cajaMueble(m); return [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.d], [b.x, b.y + b.d]]; }
// ¿Se pisan dos polígonos convexos más de 5 mm? (ejes separadores)
function sePisan(A, B) {
  return [A, B].every((P) => P.every((p, i) => {
    const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (!l) return true;
    const n = [(q[1] - p[1]) / l, (p[0] - q[0]) / l], pr = (R) => R.map((r) => r[0] * n[0] + r[1] * n[1]);
    const a = pr(A), b = pr(B);
    return Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)) > 5;
  }));
}
// Cuánto se sale un punto de la estancia, contando solo las paredes que tiene enfrente
function dentro(e, pt, margen = 5) {
  const v = vertices(e);
  if (!v) return true;
  let c = false, cerca = false;
  v.forEach((a, i) => {
    const b = v[(i + 1) % v.length], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(a[0] + t * dx - pt[0], a[1] + t * dy - pt[1]) <= margen) cerca = true;
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < dx * (pt[1] - a[1]) / dy + a[0]) c = !c;
  });
  return c || cerca;
}
// Un entrante de una L puede atravesar un mueble aunque sus esquinas queden dentro
function cabeMueble(e, m) {
  const es = esquinas(m);
  if (!es.every((p) => dentro(e, p))) return false;
  const b = cajaMueble(m);
  return !(vertices(e) || []).some((v) => v[0] > b.x + 5 && v[0] < b.x + b.w - 5 && v[1] > b.y + 5 && v[1] < b.y + b.d - 5);
}
const LADOS = { izquierda: [-1, 0], derecha: [1, 0], arriba: [0, -1], abajo: [0, 1] };
// Distancia de cada lado del mueble (en su punto medio) a la pared que tiene delante
function distancias(e, m) {
  const b = cajaMueble(m), v = vertices(e) || [], r = {};
  Object.keys(LADOS).forEach((k) => {
    const u = LADOS[k]; let mejor = Infinity;
    v.forEach((p, i) => {
      const q = v[(i + 1) % v.length], s = [q[0] - p[0], q[1] - p[1]], den = u[0] * s[1] - u[1] * s[0];
      if (Math.abs(den) < 1e-6) return;
      const w = [p[0] - m.x, p[1] - m.y], t = (w[0] * s[1] - w[1] * s[0]) / den, z = (w[0] * u[1] - w[1] * u[0]) / den;
      if (t >= 0 && z >= -1e-9 && z <= 1 + 1e-9) mejor = Math.min(mejor, t);
    });
    r[k] = mejor === Infinity ? 0 : Math.round(mejor - (u[0] ? b.w : b.d) / 2);
  });
  return r;
}
function ponerDistancia(e, m, lado, mm) {
  const u = LADOS[lado], dif = distancias(e, m)[lado] - mm;
  m.x += u[0] * dif; m.y += u[1] * dif;
}
// Lleva el mueble a un punto sin dejar que salga de la estancia; cerca de una pared, se pega a ella
function llevar(e, m, x, y, iman = 120) {
  const v = vertices(e); if (!v) return;
  const lim = (k, a) => Math.max(Math.min(...v.map((p) => p[k])) + 1, Math.min(Math.max(...v.map((p) => p[k])) - 1, a));
  const pt = [lim(0, x), lim(1, y)];
  if (!dentro(e, pt, 0)) return; // el hueco de una L: se queda donde estaba
  [m.x, m.y] = pt;
  [['izquierda', 'derecha'], ['arriba', 'abajo']].forEach((par) => {
    const d = distancias(e, m), c = Math.abs(d[par[0]]) <= Math.abs(d[par[1]]) ? par[0] : par[1], fuera = par.find((l) => d[l] < 0);
    if (fuera || d[c] < iman) ponerDistancia(e, m, fuera || c, 0);
  });
}
function pegar(e, m) {
  const d = distancias(e, m), lado = Object.keys(d).reduce((a, b) => Math.abs(d[b]) < Math.abs(d[a]) ? b : a);
  ponerDistancia(e, m, lado, 0);
}
const GIROS = ['izquierda', 'derecha', 'fuera-izquierda', 'fuera-derecha', 'corredera', 'abierto'];
const abierto = (h) => h.tipo === 'puerta' && h.abre === 'abierto'; // paso sin hoja; puede ocupar la pared entera
const nombreHueco = (h) => abierto(h) ? 'Paso abierto' : h.tipo === 'puerta' ? 'Puerta' : 'Ventana';
const conArticulo = (h) => (abierto(h) ? 'el ' : 'la ') + nombreHueco(h).toLowerCase();
const paredEntera = (h, p) => abierto(h) && !!p && h.dist === 0 && Math.abs(h.ancho - p.largo) <= 1;
// Zona que barre la puerta al abrir (o el paso libre si es corredera)
function barrido(e, h) {
  const p = paredes(e)[h.pared];
  if (!p || h.tipo !== 'puerta' || abierto(h) || h.abre?.startsWith('fuera')) return null;
  const pt = (s, f) => [p.p[0] + p.d[0] * s - p.n[0] * f, p.p[1] + p.d[1] * s - p.n[1] * f];
  if (h.abre === 'corredera') return [pt(h.dist, 0), pt(h.dist + h.ancho, 0), pt(h.dist + h.ancho, 600), pt(h.dist, 600)];
  const izq = h.abre !== 'derecha', r = [pt(izq ? h.dist : h.dist + h.ancho, 0)];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI / 2 * i / 8, s = Math.cos(a) * h.ancho;
    r.push(pt(izq ? h.dist + s : h.dist + h.ancho - s, Math.sin(a) * h.ancho));
  }
  return r;
}
const NO_CHOCAN = ['viga', 'alfombra'];

/* Lista de avisos. grave = afecta a mediciones o al plano. ref = id del hueco o mueble */
/* ---- Techo inclinado ----
   e.techo = { aguas, eje, a, b, c }: eje 0 si cae de izquierda a derecha y 1 si cae de arriba abajo; a, b y c, en mm desde la izquierda o desde arriba.
   A 1 agua: empieza a bajar en a (e.alto) y termina en b (e.bajo). A 2 aguas: sube desde a (e.bajo) hasta la cumbrera c (e.alto) y baja hasta b (e.bajo2).
   d y f, en la otra dirección: entre qué dos puntos está si no ocupa todo el ancho. Fuera, el techo es plano: a e.alto con 1 agua, a e.resto con 2. */
const LADO_TECHO = [['de la izquierda', 'de la derecha'], ['de arriba', 'de abajo']];
const clavesTecho = (e) => !e.techo ? [] : e.techo.aguas === 2 ? ['bajo', 'bajo2', ...(e.techo.f ? ['resto'] : [])] : ['bajo'];
const PUNTOS = { a: 'techoA', b: 'techoB', c: 'techoC', d: 'techoD', f: 'techoF' };
const ejeDe = (t, c) => 'df'.includes(c) ? 1 - t.eje : t.eje, altoResto = (e) => e.techo.aguas === 2 ? e.resto : e.alto;
// Tamaño de la estancia en la dirección en la que cae el techo, y dónde empieza
function fondo(e, v = vertices(e), eje = e.techo.eje) { const x = v.map((p) => p[eje]), o = Math.min(...x); return { o, T: Math.max(...x) - o }; }
// Puntos en los que cambia el techo: [distancia, altura, clave de esa altura]
function perfil(e) {
  const t = e.techo;
  return !t ? [[0, e.alto, 'alto']] : t.aguas === 2 ? [[t.a, e.bajo, 'bajo'], [t.c, e.alto, 'alto'], [t.b, e.bajo2, 'bajo2']] : [[t.a, e.alto, 'alto'], [t.b, e.bajo, 'bajo']].sort((x, y) => x[0] - y[0]);
}
function alturaEn(e, x) {
  const p = perfil(e), i = p.findIndex((q) => q[0] >= x);
  if (i === 0) return p[0][1]; if (i < 0) return p[p.length - 1][1];
  const [a, b] = [p[i - 1], p[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
}
// Trozos de la estancia que corta una línea recta, y lo que tienen en común dos listas de trozos
function cuerdas(v, eje, x) { const c = v.flatMap((a, i) => { const b = v[(i + 1) % v.length], u = a[eje] - x, w = b[eje] - x; return u * w < 0 ? [a[1 - eje] + (b[1 - eje] - a[1 - eje]) * u / (u - w)] : []; }).sort((a, b) => a - b); return c.flatMap((a, i) => i % 2 ? [] : [[a, c[i + 1]]]); }
const comun = (l, m) => l.flatMap((a) => m.map((b) => [Math.max(a[0], b[0]), Math.min(a[1], b[1])])).filter((a) => a[1] - a[0] > 1);
// Altura del techo a lo largo de una pared o de cualquier línea: [distancia desde p, altura]
function alturas(e, p, q) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!e.techo) return [[0, e.alto], [L, e.alto]];
  const t = e.techo, k = t.eje, o = [0, 1].map((x) => fondo(e, undefined, x).o), en = (s, x) => p[x] + (q[x] - p[x]) * s - o[x], cruce = (c, x) => (c - en(0, x)) / (en(1, x) - en(0, x));
  const dentro = (l) => l.filter((s) => s > 1e-9 && s < 1 - 1e-9), cortes = t.f ? dentro([t.d, t.f].map((c) => cruce(c, 1 - k))).sort((a, b) => a - b) : [];
  return [0, ...cortes].flatMap((a, i) => {
    const b = [...cortes, 1][i], z = en((a + b) / 2, 1 - k) + (k ? -(q[1] - p[1]) : q[0] - p[0]) / L; // 1 mm hacia dentro de la estancia
    if (t.f && (z < t.d || z > t.f)) return [[a * L, altoResto(e)], [b * L, altoResto(e)]];
    return [a, ...dentro(perfil(e).map((x) => cruce(x[0], k))).filter((s) => s > a && s < b).sort((x, y) => x - y), b].map((s) => [s * L, alturaEn(e, en(s, k))]);
  });
}
// Caras verticales que quedan entre el techo inclinado y el plano cuando no ocupa todo el ancho
function costados(e, v = vertices(e)) {
  const t = e.techo; if (!t?.f) return 0;
  const { o } = fondo(e, v), z = fondo(e, v, 1 - t.eje), r = altoResto(e);
  return [t.d, t.f].filter((c) => c > 2 && c < z.T - 2).reduce((s, c) => s + comun(cuerdas(v, 1 - t.eje, c + z.o - .5), cuerdas(v, 1 - t.eje, c + z.o + .5)).reduce((s2, [a, b]) => {
    const l = [a - o, ...perfil(e).map((x) => x[0]).filter((x) => x > a - o && x < b - o), b - o].map((x) => [x, alturaEn(e, x) - r]);
    return s2 + l.slice(1).reduce((q, y, i) => { const x = l[i], w = y[0] - x[0]; return q + (x[1] * y[1] < 0 ? w * (x[1] ** 2 + y[1] ** 2) / 2 / Math.abs(x[1] - y[1]) : w * Math.abs(x[1] + y[1]) / 2); }, 0);
  }, 0), 0);
}
const bajoLinea = (l) => l.slice(1).reduce((s, q, i) => s + (q[0] - l[i][0]) * (q[1] + l[i][1]) / 2, 0);
// Lo más alto que puede ser un hueco en su sitio
function altoLibre(e, h, p = paredes(e)[h.pared]) {
  if (!e.techo || !p) return e.alto;
  const pt = (m) => [p.p[0] + p.d[0] * m, p.p[1] + p.d[1] * m]; return Math.floor(Math.min(...alturas(e, pt(h.dist), pt(h.dist + h.ancho)).map((q) => q[1])));
}
const altosAprox = (e) => ['alto', ...clavesTecho(e), ...Object.values(PUNTOS)].some((c) => e.aprox[c]);
function areaTecho(e, v, suelo) {
  if (!e.techo) return suelo;
  const { o } = fondo(e), area = (l) => l.length ? Math.abs(area2(l)) / 2 : 0;
  const corta = (l, x, s, k = e.techo.eje) => l.flatMap((a, i) => { const b = l[(i + 1) % l.length], u = (a[k] - x) * s, w = (b[k] - x) * s, r = u >= 0 ? [a] : []; if (u * w < 0) { const f = u / (u - w); r.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } return r; });
  if (e.techo.f) { const z = fondo(e, undefined, 1 - e.techo.eje).o; v = corta(corta(v, e.techo.d + z, 1, 1 - e.techo.eje), e.techo.f + z, -1, 1 - e.techo.eje); }
  const p = perfil(e); return p.slice(1).reduce((s, q, i) => s + (Math.hypot(1, (q[1] - p[i][1]) / (q[0] - p[i][0])) - 1) * area(corta(corta(v, p[i][0] + o, 1), q[0] + o, -1)), suelo);
}
// Un punto dentro de la estancia y del techo inclinado (o fuera de él), a la distancia x: el centro del trozo más ancho
function medioEn(e, x, fuera) {
  const t = e.techo, v = vertices(e), { o, T } = fondo(e, v), z = fondo(e, v, 1 - t.eje), l = cuerdas(v, t.eje, o + Math.max(1, Math.min(T - 1, x))), zona = !t.f ? [[z.o, z.o + z.T]] : fuera ? [[z.o, z.o + t.d], [z.o + t.f, z.o + z.T]] : [[z.o + t.d, z.o + t.f]];
  const m = comun(l, zona).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0] || [z.o, z.o + z.T]; return (m[0] + m[1]) / 2;
}
function techoMal(e) {
  const t = e.techo; if (!t) return null;
  if (clavesTecho(e).some((c) => !(e[c] > 0) || (c === 'resto' ? e[c] > e.alto : e[c] >= e.alto))) return 'Techo inclinado: lo más bajo tiene que medir menos que lo más alto';
  if (t.f && (t.d < 0 || t.f - t.d < 50 || t.f > fondo(e, undefined, 1 - t.eje).T + 1)) return 'Techo inclinado: no encaja en la estancia. Vuelve a marcarlo';
  const { T } = fondo(e), l = t.aguas === 2 ? [t.a, t.c, t.b] : [t.a, t.b].sort((x, y) => x - y);
  return l[0] < 0 || l[l.length - 1] > T + 1 || l.some((x, i) => i && x - l[i - 1] < 50) ? 'Techo inclinado: no encaja en la estancia. Vuelve a marcarlo' : null;
}
// Desde qué lado se mide cada punto: false desde la izquierda o arriba, true desde el contrario (siempre desde la pared baja)
const desdeFin = (t, c) => t.aguas === 2 ? c === 'b' : t.b > t.a;
// Al cambiar la estancia, el techo sigue a sus paredes. v0: contorno de antes
function mueveTecho(e, v0, v1 = vertices(e)) {
  const t = e.techo; if (!t || !v0 || !v1) return;
  const igual = v0.length === v1.length, fin = { a: desdeFin(t, 'a'), b: desdeFin(t, 'b'), c: false, d: t.f && t.f > fondo(e, v0, 1 - t.eje).T - 2, f: false };
  Object.keys(PUNTOS).forEach((c) => {
    if (t[c] == null) return; const eje = ejeDe(t, c), x = fondo(e, v0, eje), y = fondo(e, v1, eje); if (Math.abs(t[c]) < 2) { t[c] = 0; return; } if (Math.abs(t[c] - x.T) < 2) { t[c] = Math.round(y.T); return; }
    const i = igual ? v0.findIndex((p) => Math.abs(p[eje] - x.o - t[c]) < 2) : -1, ap = e.aprox[PUNTOS[c]];
    t[c] = Math.round(i >= 0 && c !== 'c' ? v1[i][eje] - y.o : ap ? t[c] * y.T / x.T : fin[c] ? y.T - x.T + t[c] : t[c]);
  });
  if (t.aguas === 2 && e.aprox.techoC) t.c = Math.round((t.a + t.b) / 2);
}
// Pone el techo marcado en el plano. t: { aguas, eje, a, b } o null para dejarlo plano
function ponTecho(e, t) {
  Object.values(PUNTOS).forEach((c) => delete e.aprox[c]);
  if (!t) { delete e.techo; ['bajo', 'bajo2', 'resto'].forEach((c) => { delete e[c]; delete e.aprox[c]; }); return; }
  if (!e.techo) e.aprox.alto = 1; // con el techo plano se midió en cualquier punto; ahora hace falta el más alto
  e.techo = { ...t }; const justo = (x, k = t.eje) => { const { o } = fondo(e, undefined, k); return vertices(e).some((p) => Math.abs(p[k] - o - x) < 2); };
  ['a', 'b'].forEach((c) => { if (!justo(t[c])) e.aprox[PUNTOS[c]] = 1; });
  if (t.aguas === 2) { e.techo.c = Math.round((t.a + t.b) / 2); e.aprox.techoC = 1; } else { delete e.bajo2; delete e.aprox.bajo2; }
  if (t.f) { const k = 1 - t.eje; if (!justo(t.d, k) || !justo(t.f, k)) e.aprox.techoF = 1; if (t.d > 1 && t.f < fondo(e, undefined, k).T - 1 && !justo(t.d, k)) e.aprox.techoD = 1; }
  if (!clavesTecho(e).includes('resto')) { delete e.resto; delete e.aprox.resto; }
  clavesTecho(e).forEach((c) => { if (!(e[c] > 0)) { e[c] = Math.round(e.alto * .06) * 10; e.aprox[c] = 1; } });
}

function problemas(e) {
  const r = [], pon = (texto, ref, grave = true) => r.push({ texto, ref, grave });
  const nombres = { largo: 'Largo', ancho: 'Ancho', alto: 'Alto' };
  Object.keys(nombres).forEach((c) => { const mal = medidaMal(e[c], LIMITES[c]); if (mal) pon(nombres[c] + ': ' + mal.toLowerCase(), c); });
  if (r.length) return r;
  if (!vertices(e)) {
    pon('Las medidas no cuadran: con esas paredes y esa diagonal no se cierra la habitación', 'forma');
    return r;
  }
  if (irregular(e) && (!e.diagonal || e.aprox.diagonal) && ((e.largo2 && e.largo2 !== e.largo) || (e.ancho2 && e.ancho2 !== e.ancho))) {
    pon('Paredes distintas sin diagonal: la forma es aproximada. Mide la diagonal', 'diagonal', false);
  }
  const tm = techoMal(e); if (tm) pon(tm, 'techo');
  const ps = paredes(e), vistos = [];
  e.huecos.forEach((h) => {
    const p = ps[h.pared], n = conArticulo(h).replace(/^./, (l) => l.toUpperCase());
    if (!p) return pon(n + ' se ha quedado sin pared. Elige otra', h.id);
    if (medidaMal(h.ancho) || medidaMal(h.alto) || !(h.dist >= 0) || !(piesHueco(h) >= 0)) return pon(n + ' tiene una medida sin rellenar', h.id);
    if (h.dist + h.ancho > p.largo) return pon(`${n} no cabe: la pared mide ${cota(p.largo)} m y el hueco acaba en ${cota(h.dist + h.ancho)} m`, h.id);
    const libre = tm || (e.techo && altosAprox(e)) ? Infinity : altoLibre(e, h, p);
    if (h.alto > libre) return pon(e.techo ? `${n} no cabe de alto: ahí el techo está a ${cota(Math.floor(libre / 10) * 10)} m` : n + ' mide más de alto que la habitación', h.id);
    if (piesHueco(h) + h.alto > libre) return pon(`${n} no cabe: con el antepecho llega a ${cota(piesHueco(h) + h.alto)} m y el techo está a ${cota(Math.floor(libre / 10) * 10)} m`, h.id);
    if (vistos.some((o) => o.pared === h.pared && h.dist < o.dist + o.ancho && o.dist < h.dist + h.ancho)) return pon(n + ' se solapa con otro hueco', h.id);
    vistos.push(h);
  });
  const ch = e.muebles.filter((m) => !NO_CHOCAN.includes(m.tipo));
  ch.forEach((m, i) => {
    if (!cabeMueble(e, m)) pon(m.nombre + ' se sale de la habitación', m.id, false);
    ch.slice(i + 1).forEach((o) => { if (sePisan(esquinas(m), esquinas(o))) pon(`${m.nombre} choca con ${o.nombre.toLowerCase()}`, m.id, false); });
    vistos.forEach((h) => { const z = barrido(e, h); if (z && sePisan(esquinas(m), z)) pon(m.nombre + ' bloquea una puerta', m.id, false); });
  });
  return r;
}
// Los huecos con error no se dibujan ni se descuentan
function huecosValidos(e) { const mal = problemas(e).filter((p) => p.grave).map((p) => p.ref); return e.huecos.filter((h) => !mal.includes(h.id)); }

function mediciones(e) {
  const v = vertices(e);
  if (!v || problemas(e).some((p) => nombresBase.includes(p.ref))) return null;
  let suelo = Math.abs(v.reduce((s, a, i) => { const b = v[(i + 1) % v.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  const pared = (p, q) => bajoLinea(alturas(e, p, q)); let brutas = paredes(e).reduce((s, p) => s + pared(p.p, p.q), 0), techo = areaTecho(e, v, suelo);
  brutas += costados(e, v);
  let largo = paredes(e).reduce((s, p) => s + Math.hypot(p.q[0] - p.p[0], p.q[1] - p.p[1]), 0);
  // Un pilar quita suelo; suma sus caras vistas y resta la pared que tapa
  e.muebles.filter((m) => m.tipo === 'pilar' && cabeMueble(e, m)).forEach((m) => {
    const d = distancias(e, m), b = cajaMueble(m);
    const c = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.d], [b.x, b.y + b.d]], cara = { arriba: [0, 1], derecha: [1, 2], abajo: [2, 3], izquierda: [3, 0] };
    techo -= areaTecho(e, c, m.w * m.d); suelo -= m.w * m.d;
    Object.keys(LADOS).forEach((k) => { const l = LADOS[k][0] ? b.d : b.w; const s = d[k] <= 5 ? -1 : 1; largo += l * s; brutas += pared(c[cara[k][0]], c[cara[k][1]]) * s; });
  });
  const hs = huecosValidos(e);
  return {
    suelo, techo, brutas,
    netas: brutas - hs.reduce((s, h) => s + h.ancho * h.alto, 0),
    rodapie: largo - hs.reduce((s, h) => s + (h.tipo === 'puerta' ? h.ancho : 0), 0)
  };
}
const nombresBase = ['largo', 'ancho', 'alto', 'forma', 'techo'];

/* ---- Medidas que faltan ---- e.aprox = { clave: 1 } para lo que aún no se ha medido */
function preguntas(e) {
  const r = [], v = vertices(e), base = (clave, titulo, ayuda, seg, vista = 'planta') => r.push({ ...preguntaBase(clave), titulo, ayuda, seg, vista });
  if (!v) return r;
  const ps = paredes(e), junto = (p, f) => [p.p, p.q].map((q) => [q[0] - p.n[0] * f, q[1] - p.n[1] * f]), f = Math.min(e.largo, e.ancho) * 0.13;
  if (e.forma === 'D') {
    const n = ps.length, g = Math.min(e.largo, e.ancho) * .07;
    ps.forEach((p, i) => base('l' + i, `Pared ${i + 1} de ${n}`, p.nombre + ', de esquina a esquina', junto(p, g)));
  } else {
    base('largo', 'Largo de la estancia', irregular(e) ? 'La pared de arriba, de esquina a esquina' : 'De pared a pared', junto(ps[0], f));
    base('ancho', 'Ancho de la estancia', irregular(e) ? 'La pared de la derecha, de esquina a esquina' : 'De pared a pared', junto(ps[1], irregular(e) ? f : e.largo * 0.38));
    if (irregular(e)) {
      base('largo2', 'La pared de abajo', 'De esquina a esquina', junto(ps[2], f));
      base('ancho2', 'La pared de la izquierda', 'De esquina a esquina', junto(ps[3], f));
      base('diagonal', 'Diagonal', 'De la esquina de arriba a la izquierda a la contraria', [v[0], v[2]]);
    }
  }
  const t = e.techo;
  if (!t) base('alto', 'Alto de la estancia', 'Del suelo al techo', null, 0);
  else {
    const { o, T } = fondo(e, v), dos = t.aguas === 2, lado = LADO_TECHO[t.eje], en = (x) => x < 2 ? 0 : x > T - 2 ? 1 : -1;
    const punto = (c, titulo, ayuda) => {
      if (en(t[c]) >= 0) return; const fin = desdeFin(t, c), x = fin ? T : 0, k = t.eje, z = medioEn(e, x), pt = (m) => k ? [z, m + o] : [m + o, z];
      base(PUNTOS[c], titulo, `Desde la pared ${lado[+fin]}, ${ayuda}`, [pt(x), pt(t[c])]);
    };
    if (dos) { punto('a', 'Dónde empieza el techo inclinado', 'medido en el suelo'); punto('c', 'Dónde está lo más alto', 'medido en el suelo'); punto('b', 'Dónde termina el techo inclinado', 'medido en el suelo'); }
    else { punto('a', 'Dónde empieza a bajar el techo', 'medido en el suelo'); punto('b', 'Dónde termina de bajar el techo', 'medido en el suelo'); }
    if (t.f) {
      const k = t.eje, z = fondo(e, v, 1 - k), m = (t.a + t.b) / 2 + o, pt = (n) => k ? [n + z.o, m] : [m, n + z.o];
      if (t.d > 1 && t.f < z.T - 1) base('techoD', 'Dónde está el techo inclinado', `Desde la pared ${LADO_TECHO[1 - k][0]} hasta donde empieza`, [pt(0), pt(t.d)]);
      base('techoF', 'Ancho del techo inclinado', 'De un lado al otro, medido en el suelo', [pt(t.d), pt(t.f)]);
    }
    const altura = (c, titulo, x, ayuda) => { base(c, titulo, 'Del suelo al techo, ' + ayuda, null, 'corte'); r[r.length - 1].punto = x; }, junto2 = (x, si) => en(x) < 0 ? si : 'junto a la pared ' + lado[en(x)];
    altura('alto', 'Altura más alta', dos ? t.c : t.a, dos ? 'en la cumbrera' : junto2(t.a, 'donde empieza a bajar'));
    if (dos) { altura('bajo', 'Altura más baja, lado ' + lado[0], t.a, junto2(t.a, 'donde empieza la pendiente')); altura('bajo2', 'Altura más baja, lado ' + lado[1], t.b, junto2(t.b, 'donde termina la pendiente')); }
    else altura('bajo', 'Altura más baja', t.b, junto2(t.b, 'donde termina de bajar'));
    if (dos && t.f) altura('resto', 'Altura del resto', (t.a + t.b) / 2, 'donde el techo es plano');
  }
  e.huecos.slice().sort((a, b) => a.pared - b.pared || a.dist - b.dist).forEach((h) => {
    if (!ps[h.pared]) return;
    const n = conArticulo(h), de = ps[h.pared].nombre;
    [['dist', ('De la esquina a ' + n).replace(' a el ', ' al '), de + ', desde el punto negro'], ['ancho', ('Ancho de ' + n).replace(' de el ', ' del '), de + ', el hueco de lado a lado'], ...(h.tipo === 'ventana' ? [['antepecho', 'Altura del antepecho', de + ', del suelo al hueco']] : []), ['alto', ('Alto de ' + n).replace(' de el ', ' del '), de + ', el hueco de abajo arriba']]
      .filter(([c]) => c === 'antepecho' ? true : c === 'alto' ? !(abierto(h) && h.alto === altoLibre(e, h, ps[h.pared])) : !paredEntera(h, ps[h.pared]) && !(c === 'dist' && abierto(h) && h.dist === 0)).forEach(([c, titulo, ayuda]) => r.push({
      clave: h.id + '.' + c, titulo, ayuda, vista: h.pared, hueco: h.id, campo: c, max: c[0] === 'a' && c !== 'ancho' ? 10000 : 50000, cero: c === 'dist' || c === 'antepecho',
      leer: (x) => x.huecos.find((k) => k.id === h.id)[c], poner: (x, m) => { x.huecos.find((k) => k.id === h.id)[c] = m; }
    }));
  });
  return r;
}
// La diagonal es opcional: se pregunta, pero no cuenta como pendiente
function pendientes(e) { return preguntas(e).filter((q) => e.aprox[q.clave] && q.clave !== 'diagonal' && !sobra(e, q.clave)); }
const CAMPOS = { largo: 'Largo', ancho: 'Ancho', alto: 'Alto', largo2: 'Pared de abajo', ancho2: 'Pared izquierda', diagonal: 'Diagonal' };
function clavesBase(e) { return { R: ['largo', 'ancho', 'alto'], I: ['largo', 'ancho', 'alto', 'largo2', 'ancho2', 'diagonal'] }[e.forma] || lados(e).concat('alto'); }
function preguntaBase(clave) {
  // El ancho mueve el lado que no toca pared; la posición mueve la zona entera
  if (clave === 'techoF') return { clave, max: 50000, leer: (x) => x.techo.f - x.techo.d, poner: (x, n) => { const t = x.techo; if (t.d > 1 && t.f > fondo(x, undefined, 1 - t.eje).T - 2) t.d = t.f - n; else t.f = t.d + n; } };
  if (clave === 'techoD') return { clave, max: 50000, leer: (x) => x.techo.d, poner: (x, n) => { x.techo.f += n - x.techo.d; x.techo.d = n; } };
  const pt = Object.keys(PUNTOS).find((c) => PUNTOS[c] === clave);
  if (pt) { const da = (x, m) => Math.round(desdeFin(x.techo, pt) ? fondo(x).T - m : m); return { clave, max: 50000, leer: (x) => da(x, x.techo[pt]), poner: (x, n) => { x.techo[pt] = da(x, n); } }; }
  if (/^l\d+$/.test(clave)) { const i = +clave.slice(1); return { clave, max: 50000, leer: (x) => Math.abs(x.lados[i]), poner: (x, n) => { if (!ponLado(x, i, n)) x.lados[i] = Math.sign(x.lados[i]) * n; } }; }
  return { clave, max: LIMITES[clave], leer: (x) => x[clave], poner: (x, n) => { x[clave] = n; } };
}

function paredCercana(e, pt, n) {
  return paredes(e).map((p) => {
    const a = (pt[0] - p.p[0]) * p.d[0] + (pt[1] - p.p[1]) * p.d[1], t = Math.max(0, Math.min(p.largo, a));
    return { i: p.i, a: t, dist: Math.hypot(p.p[0] + p.d[0] * t - pt[0], p.p[1] + p.d[1] * t - pt[1]) + (n && n[0] * p.n[0] + n[1] * p.n[1] < .7 ? 1e6 : 0) };
  }).sort((x, y) => x.dist - y.dist)[0];
}
// Cambia la forma conservando cada hueco en la pared más parecida. v: contorno dibujado, en cualquier escala
function cambiarForma(e, forma, v) {
  const v0 = vertices(e), ps = paredes(e), cosas = e.huecos.concat(obraPared(e)), hueco = (h) => h.ancho ?? h.w, antes = cosas.map((h) => { const p = ps[h.pared], m = h.dist + hueco(h) / 2; return p && [[p.p[0] + p.d[0] * m, p.p[1] + p.d[1] * m], p.n]; }), viejas = clavesBase(e);
  if (forma === 'D') {
    const x0 = Math.min(...v.map((p) => p[0])), y0 = Math.min(...v.map((p) => p[1])), f = Math.max(e.largo, e.ancho) / Math.max(...v.map((p) => Math.max(p[0] - x0, p[1] - y0)));
    v = v.map((p) => [(p[0] - x0) * f, (p[1] - y0) * f].map((c) => Math.round(c / 50) * 50));
    delete e.deriva;
    if (v.length === 4) { forma = 'R'; [e.largo, e.ancho] = v[2]; e.aprox.largo = e.aprox.ancho = 1; } else { e.lados = aLados(v); lados(e).forEach((c) => { e.aprox[c] = 1; }); }
  }
  e.forma = forma;
  const pon = (c, n) => { if (!(e[c] > 0)) { e[c] = Math.round(n / 10) * 10; e.aprox[c] = 1; } };
  if (forma === 'I') { pon('largo2', e.largo); pon('ancho2', e.ancho); pon('diagonal', Math.hypot(e.largo, e.ancho)); }
  if (forma !== 'D') { if (viejas.includes('l0')) e.aprox.largo = e.aprox.ancho = 1; delete e.lados; delete e.deriva; } else encuadra(e);
  viejas.concat('largo', 'ancho', 'largo2', 'ancho2', 'diagonal').forEach((c) => { if (!clavesBase(e).includes(c)) { delete e.aprox[c]; if (c.length > 5 && c !== 'largo') delete e[c]; } });
  if (e.techo) { const n = vertices(e); if (v0 && n) mueveTecho(e, v0, n); if (forma === 'D' || !n) Object.keys(PUNTOS).forEach((c) => { const x = e.techo[c]; if (x != null && x > 0 && n && x < fondo(e, n, ejeDe(e.techo, c)).T - 1) e.aprox[PUNTOS[c]] = 1; }); }
  if (e.reforma) R_PAR.forEach((c) => { delete e.reforma[c]; }); // las paredes ya no son las mismas
  if (e.recintos) { const g = e.recintos.map((r) => [r, ps[r.pared]]); e.recintos = forma === 'I' ? [] : g.filter(([r, p]) => { const c = p && paredCercana(e, [(p.p[0] + p.q[0]) / 2, (p.p[1] + p.q[1]) / 2], p.n); if (!c) return false; r.pared = c.i; r.aprox.sep = 1; if (r.tira) r.tira = 'todo'; return contacto(e, r); }).map(([r]) => r); }
  if (e.lim) delete e.lim.carga;
  const nuevas = paredes(e);
  cosas.forEach((h, i) => { const c = antes[i] && paredCercana(e, ...antes[i]); if (!c) return; const d = Math.round(Math.max(0, Math.min(nuevas[c.i].largo - hueco(h), c.a - hueco(h) / 2))); if ('ancho' in h && (c.i !== h.pared || d !== h.dist)) e.aprox[h.id + '.dist'] = 1; h.pared = c.i; h.dist = d; });
}
// Qué falta en una estancia, en frases cortas
function falta(e) {
  const r = [], n = pendientes(e).length;
  if (!e.fotos.length && !e.de) r.push('Sin fotos');
  if (n) r.push(n === 1 ? 'Falta 1 medida' : `Faltan ${n} medidas`);
  if (!e.huecos.some((h) => h.tipo === 'puerta')) r.push('Sin puerta');
  const a = problemas(e).length;
  if (a) r.push(a === 1 ? '1 aviso' : a + ' avisos');
  return r;
}

/* Cambia una medida, la da por medida y recoloca lo que dependía de ella. */
function medir(e, q, mm) {
  const cosas = e.muebles.concat(obraSuelta(e)), antes = {}, eje = { largo: 'derecha', ancho: 'abajo' }[q.clave];
  const lado = /^l\d+$/.test(q.clave);
  if (eje) cosas.forEach((m) => { antes[m.id] = distancias(e, m); });
  const previo = q.leer(e), viejas = paredes(e), siguen = q.hueco ? [] : e.huecos.filter(abierto).map((h) => [h, paredEntera(h, viejas[h.pared]), h.alto === altoLibre(e, h)]), v0 = vertices(e);
  // En una estancia dibujada, cada mueble recuerda la pared más cercana en cada dirección
  const anclas = lado ? cosas.map((m) => [0, 1].map((k) => paredes(e).filter((p) => p.d[k] === 0 && Math.min(p.p[1 - k], p.q[1 - k]) <= [m.x, m.y][1 - k] && Math.max(p.p[1 - k], p.q[1 - k]) >= [m.x, m.y][1 - k]).map((p) => [p.i, p.p[k]]).sort((a, b) => Math.abs(a[1] - [m.x, m.y][k]) - Math.abs(b[1] - [m.x, m.y][k]))[0])) : [];
  q.poner(e, mm);
  delete e.aprox[q.clave];
  if (irregular(e)) {
    ['largo', 'ancho'].forEach((c) => { if (q.clave === c && e.aprox[c + '2']) e[c + '2'] = mm; });
    if (e.aprox.diagonal) { const v = vertices({ ...e, diagonal: null }); if (v) e.diagonal = Math.round(Math.hypot(v[2][0] - v[0][0], v[2][1] - v[0][1])); }
  }
  if (e.techo && q.clave === 'alto') clavesTecho(e).forEach((c) => { if (e.aprox[c]) e[c] = Math.round(mm * .06) * 10; });
  if (/^bajo/.test(q.clave)) { if (e.aprox.alto && e.alto <= mm) e.alto = mm + 500; if (e.techo.aguas === 2) clavesTecho(e).forEach((c) => { if (e.aprox[c]) e[c] = mm; }); }
  if (/^techo[AB]$/.test(q.clave) && e.techo.aguas === 2 && e.aprox.techoC) e.techo.c = Math.round((e.techo.a + e.techo.b) / 2);
  if (!vertices(e)) return;
  if (lado) {
    [0, 1].forEach((k) => { const l = lados(e).filter((c, i) => i % 2 === k && e.aprox[c]); if (l.length === 1) { delete e.aprox[l[0]]; e.deriva = Object.assign([null, null], e.deriva, { [k]: +l[0].slice(1) }); } });
    encuadra(e);
    const ps = paredes(e); cosas.forEach((m, j) => anclas[j].forEach((a, k) => { if (a) m[k ? 'y' : 'x'] += ps[a[0]].p[k] - a[1]; }));
  }
  if (!q.hueco && !/^(techo|bajo|alto|resto)/.test(q.clave)) mueveTecho(e, v0);
  siguen.forEach(([h, entera, techo]) => { // un paso de pared a pared, o hasta el techo, crece con la estancia
    if (entera) { h.ancho = Math.floor(paredes(e)[h.pared].largo); delete e.aprox[h.id + '.dist']; delete e.aprox[h.id + '.ancho']; }
    if (techo) { h.alto = altoLibre(e, h); delete e.aprox[h.id + '.alto']; }
  });
  if (q.campo === 'antepecho') { const h = e.huecos.find((x) => x.id === q.hueco); if (e.aprox[h.id + '.alto']) h.alto = Math.max(100, Math.min(h.alto, altoLibre(e, h) - mm)); }
  antepechos(e);
  if (!eje && !lado) return;
  const op = { derecha: 'izquierda', abajo: 'arriba' }[eje], c = eje === 'derecha' ? 'x' : 'y', dif = mm - previo;
  const tope = Math.max(...vertices(e).map((v) => v[c === 'x' ? 0 : 1]));
  if (eje) cosas.forEach((m) => { // lo pegado a la pared que se mueve, se mueve con ella; lo que quedaría fuera, entra
    const a = antes[m.id], b = cajaMueble(m), fin = c === 'x' ? b.x + b.w : b.y + b.d;
    if (Math.abs(a[eje]) <= 20 && Math.abs(a[op]) > 20) m[c] += dif; else if (fin > tope) m[c] -= fin - tope;
  });
  const ps = paredes(e);
  obraPared(e).forEach((o) => { const p = ps[o.pared]; if (p) o.dist = Math.max(0, Math.min(o.dist, p.largo - o.w)); });
  e.huecos.forEach((h) => { // un hueco aún sin medir se desliza para caber
    const p = ps[h.pared];
    if (p && e.aprox[h.id + '.dist'] && h.dist + h.ancho > p.largo) h.dist = Math.max(0, p.largo - h.ancho);
  });
}
