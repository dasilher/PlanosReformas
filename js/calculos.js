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

const LIMITES = { largo: 50000, ancho: 50000, largo2: 50000, ancho2: 50000, diagonal: 70000, corteL: 50000, corteA: 50000, alto: 10000 };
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
  if (e.forma === 'L') {
    const a = e.corteL, b = e.corteA;
    if (!(a > 0 && b > 0 && a < L && b < W)) return null;
    return {
      si: [[a, 0], [L, 0], [L, W], [0, W], [0, b], [a, b]],
      sd: [[0, 0], [L - a, 0], [L - a, b], [L, b], [L, W], [0, W]],
      id: [[0, 0], [L, 0], [L, W - b], [L - a, W - b], [L - a, W], [0, W]],
      ii: [[0, 0], [L, 0], [L, W], [a, W], [a, W - b], [0, W - b]]
    }[e.esquina];
  }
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
function problemas(e) {
  const r = [], pon = (texto, ref, grave = true) => r.push({ texto, ref, grave });
  const nombres = { largo: 'Largo', ancho: 'Ancho', alto: 'Alto' };
  Object.keys(nombres).forEach((c) => { const mal = medidaMal(e[c], LIMITES[c]); if (mal) pon(nombres[c] + ': ' + mal.toLowerCase(), c); });
  if (r.length) return r;
  if (!vertices(e)) {
    pon(e.forma === 'L' ? 'La esquina que falta tiene que ser menor que la habitación' : 'Las medidas no cuadran: con esas paredes y esa diagonal no se cierra la habitación', 'forma');
    return r;
  }
  if (irregular(e) && (!e.diagonal || e.aprox.diagonal) && ((e.largo2 && e.largo2 !== e.largo) || (e.ancho2 && e.ancho2 !== e.ancho))) {
    pon('Paredes distintas sin diagonal: la forma es aproximada. Mide la diagonal', 'diagonal', false);
  }
  const ps = paredes(e), vistos = [];
  e.huecos.forEach((h) => {
    const p = ps[h.pared], n = conArticulo(h).replace(/^./, (l) => l.toUpperCase());
    if (!p) return pon(n + ' se ha quedado sin pared. Elige otra', h.id);
    if (medidaMal(h.ancho) || medidaMal(h.alto) || !(h.dist >= 0)) return pon(n + ' tiene una medida sin rellenar', h.id);
    if (h.dist + h.ancho > p.largo) return pon(`${n} no cabe: la pared mide ${cota(p.largo)} m y el hueco acaba en ${cota(h.dist + h.ancho)} m`, h.id);
    if (h.alto > e.alto) return pon(n + ' mide más de alto que la habitación', h.id);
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
  let largo = paredes(e).reduce((s, p) => s + Math.hypot(p.q[0] - p.p[0], p.q[1] - p.p[1]), 0);
  // Un pilar quita suelo; suma sus caras vistas y resta la pared que tapa
  e.muebles.filter((m) => m.tipo === 'pilar' && cabeMueble(e, m)).forEach((m) => {
    const d = distancias(e, m), b = cajaMueble(m);
    suelo -= m.w * m.d;
    Object.keys(LADOS).forEach((k) => { const l = LADOS[k][0] ? b.d : b.w; largo += d[k] <= 5 ? -l : l; });
  });
  const hs = huecosValidos(e), brutas = largo * e.alto;
  return {
    suelo, techo: suelo, brutas,
    netas: brutas - hs.reduce((s, h) => s + h.ancho * h.alto, 0),
    rodapie: largo - hs.reduce((s, h) => s + (h.tipo === 'puerta' ? h.ancho : 0), 0)
  };
}
const nombresBase = ['largo', 'ancho', 'alto', 'forma'];

/* ---- Medidas que faltan ---- e.aprox = { clave: 1 } para lo que aún no se ha medido */
function preguntas(e) {
  const r = [], v = vertices(e), base = (clave, titulo, ayuda, seg, vista = 'planta') => r.push({ clave, titulo, ayuda, seg, vista, max: LIMITES[clave], leer: (x) => x[clave], poner: (x, n) => { x[clave] = n; } });
  if (!v) return r;
  const ps = paredes(e), junto = (p, f) => [p.p, p.q].map((q) => [q[0] - p.n[0] * f, q[1] - p.n[1] * f]), f = Math.min(e.largo, e.ancho) * 0.13;
  if (e.forma === 'L') {
    const abajo = e.esquina[0] === 's', dcha = e.esquina[1] === 'i', y = abajo ? e.ancho - f : f, x = dcha ? e.largo - f : f;
    base('largo', 'Largo total', 'De pared a pared, por el lado más largo', [[0, y], [e.largo, y]]);
    base('ancho', 'Ancho total', 'De pared a pared, por el lado más largo', [[x, 0], [x, e.ancho]]);
    const cx = dcha ? [0, e.corteL] : [e.largo - e.corteL, e.largo], cy = abajo ? [0, e.corteA] : [e.ancho - e.corteA, e.ancho];
    const yy = abajo ? e.corteA + f * 0.6 : e.ancho - e.corteA - f * 0.6, xx = dcha ? e.corteL + f * 0.6 : e.largo - e.corteL - f * 0.6;
    base('corteL', 'Largo del entrante', 'La pared que entra hacia dentro', cx.map((k) => [k, yy]));
    base('corteA', 'Ancho del entrante', 'La otra pared del entrante', cy.map((k) => [xx, k]));
  } else {
    base('largo', 'Largo de la estancia', irregular(e) ? 'La pared de arriba, de esquina a esquina' : 'De pared a pared', junto(ps[0], f));
    base('ancho', 'Ancho de la estancia', irregular(e) ? 'La pared de la derecha, de esquina a esquina' : 'De pared a pared', junto(ps[1], irregular(e) ? f : e.largo * 0.38));
    if (irregular(e)) {
      base('largo2', 'La pared de abajo', 'De esquina a esquina', junto(ps[2], f));
      base('ancho2', 'La pared de la izquierda', 'De esquina a esquina', junto(ps[3], f));
      base('diagonal', 'Diagonal', 'De la esquina de arriba a la izquierda a la contraria', [v[0], v[2]]);
    }
  }
  base('alto', 'Alto de la estancia', 'Del suelo al techo', null, 0);
  e.huecos.slice().sort((a, b) => a.pared - b.pared || a.dist - b.dist).forEach((h) => {
    if (!ps[h.pared]) return;
    const n = conArticulo(h), de = ps[h.pared].nombre;
    [['dist', ('De la esquina a ' + n).replace(' a el ', ' al '), de + ', desde el punto negro'], ['ancho', ('Ancho de ' + n).replace(' de el ', ' del '), de + ', el hueco de lado a lado'], ['alto', ('Alto de ' + n).replace(' de el ', ' del '), de + ', el hueco de abajo arriba']]
      .filter(([c]) => c === 'alto' ? !(abierto(h) && h.alto === e.alto) : !paredEntera(h, ps[h.pared]) && !(c === 'dist' && abierto(h) && h.dist === 0)).forEach(([c, titulo, ayuda]) => r.push({
      clave: h.id + '.' + c, titulo, ayuda, vista: h.pared, hueco: h.id, campo: c, max: c === 'alto' ? 10000 : 50000, cero: c === 'dist',
      leer: (x) => x.huecos.find((k) => k.id === h.id)[c], poner: (x, m) => { x.huecos.find((k) => k.id === h.id)[c] = m; }
    }));
  });
  return r;
}
// La diagonal es opcional: se pregunta, pero no cuenta como pendiente
function pendientes(e) { return preguntas(e).filter((q) => e.aprox[q.clave] && q.clave !== 'diagonal'); }
const CAMPOS = { largo: 'Largo', ancho: 'Ancho', alto: 'Alto', largo2: 'Pared de abajo', ancho2: 'Pared izquierda', diagonal: 'Diagonal', corteL: 'Largo entrante', corteA: 'Ancho entrante' };
function clavesBase(e) { return { R: ['largo', 'ancho', 'alto'], L: ['largo', 'ancho', 'alto', 'corteL', 'corteA'], I: ['largo', 'ancho', 'alto', 'largo2', 'ancho2', 'diagonal'] }[e.forma]; }
function preguntaBase(clave) { return { clave, max: LIMITES[clave], leer: (x) => x[clave], poner: (x, n) => { x[clave] = n; } }; }

function paredCercana(e, pt, n) {
  return paredes(e).map((p) => {
    const a = (pt[0] - p.p[0]) * p.d[0] + (pt[1] - p.p[1]) * p.d[1], t = Math.max(0, Math.min(p.largo, a));
    return { i: p.i, a: t, dist: Math.hypot(p.p[0] + p.d[0] * t - pt[0], p.p[1] + p.d[1] * t - pt[1]) + (n && n[0] * p.n[0] + n[1] * p.n[1] < .7 ? 1e6 : 0) };
  }).sort((x, y) => x.dist - y.dist)[0];
}
// Cambia la forma conservando cada hueco en la pared más parecida
function cambiarForma(e, forma, esquina) {
  const ps = paredes(e), antes = e.huecos.map((h) => { const p = ps[h.pared], m = h.dist + h.ancho / 2; return p && [[p.p[0] + p.d[0] * m, p.p[1] + p.d[1] * m], p.n]; });
  e.forma = forma; e.esquina = esquina;
  const pon = (c, v) => { if (!(e[c] > 0)) { e[c] = Math.round(v / 10) * 10; e.aprox[c] = 1; } };
  if (forma === 'L') { pon('corteL', e.largo * .4); pon('corteA', e.ancho * .4); }
  if (forma === 'I') { pon('largo2', e.largo); pon('ancho2', e.ancho); pon('diagonal', Math.hypot(e.largo, e.ancho)); }
  clavesBase({ forma: 'L' }).concat(clavesBase({ forma: 'I' })).forEach((c) => { if (!clavesBase(e).includes(c)) { delete e[c]; delete e.aprox[c]; } });
  const nuevas = paredes(e);
  e.huecos.forEach((h, i) => { const c = antes[i] && paredCercana(e, ...antes[i]); if (!c) return; const d = Math.round(Math.max(0, Math.min(nuevas[c.i].largo - h.ancho, c.a - h.ancho / 2))); if (c.i !== h.pared || d !== h.dist) e.aprox[h.id + '.dist'] = 1; h.pared = c.i; h.dist = d; });
}
// Qué falta en una estancia, en frases cortas
function falta(e) {
  const r = [], n = pendientes(e).length;
  if (!e.fotos.length) r.push('Sin fotos');
  if (n) r.push(n === 1 ? 'Falta 1 medida' : `Faltan ${n} medidas`);
  if (!e.huecos.some((h) => h.tipo === 'puerta')) r.push('Sin puerta');
  const a = problemas(e).length;
  if (a) r.push(a === 1 ? '1 aviso' : a + ' avisos');
  return r;
}

/* Cambia una medida, la da por medida y recoloca lo que dependía de ella. */
function medir(e, q, mm) {
  const antes = {}, eje = { largo: 'derecha', ancho: 'abajo' }[q.clave];
  if (eje) e.muebles.forEach((m) => { antes[m.id] = distancias(e, m); });
  const previo = q.leer(e), viejas = paredes(e), siguen = q.hueco ? [] : e.huecos.filter(abierto).map((h) => [h, paredEntera(h, viejas[h.pared]), h.alto === e.alto]);
  q.poner(e, mm);
  delete e.aprox[q.clave];
  if (irregular(e)) {
    ['largo', 'ancho'].forEach((c) => { if (q.clave === c && e.aprox[c + '2']) e[c + '2'] = mm; });
    if (e.aprox.diagonal) { const v = vertices({ ...e, diagonal: null }); if (v) e.diagonal = Math.round(Math.hypot(v[2][0] - v[0][0], v[2][1] - v[0][1])); }
  }
  if (!vertices(e)) return;
  siguen.forEach(([h, entera, techo]) => { // un paso de pared a pared, o hasta el techo, crece con la estancia
    if (entera) { h.ancho = Math.floor(paredes(e)[h.pared].largo); delete e.aprox[h.id + '.dist']; delete e.aprox[h.id + '.ancho']; }
    if (techo) { h.alto = e.alto; delete e.aprox[h.id + '.alto']; }
  });
  if (!eje) return;
  const op = { derecha: 'izquierda', abajo: 'arriba' }[eje], c = eje === 'derecha' ? 'x' : 'y', dif = mm - previo;
  const tope = Math.max(...vertices(e).map((v) => v[c === 'x' ? 0 : 1]));
  e.muebles.forEach((m) => { // lo pegado a la pared que se mueve, se mueve con ella; lo que quedaría fuera, entra
    const a = antes[m.id], b = cajaMueble(m), fin = c === 'x' ? b.x + b.w : b.y + b.d;
    if (Math.abs(a[eje]) <= 20 && Math.abs(a[op]) > 20) m[c] += dif; else if (fin > tope) m[c] -= fin - tope;
  });
  const ps = paredes(e);
  e.huecos.forEach((h) => { // un hueco aún sin medir se desliza para caber
    const p = ps[h.pared];
    if (p && e.aprox[h.id + '.dist'] && h.dist + h.ancho > p.largo) h.dist = Math.max(0, p.largo - h.ancho);
  });
}
