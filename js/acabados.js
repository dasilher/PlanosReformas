/* ---- Acabados ---- Suelo, azulejo y falso techo de la estancia final. Todo en mm. Las respuestas van en e.reforma, como las demás:
   sueloF y formato, la pieza; sueloJ y formatoJ, la junta en décimas de mm; sueloX y sueloY, cuánto se corre la rejilla; sueloT, si va trabada.
   e.fosos = [{ x, y, w, d, sube }]: zonas del falso techo que quedan más altas */
const LAMAS = { tarima: [[125, 1200], [190, 1200], [190, 1380], [240, 1380], [220, 2200]], vinilo: [[150, 920], [180, 1220], [230, 1520], [305, 610], [457, 457]] };
const conLama = (n) => n === 'tarima' || n === 'vinilo', resto = (v, m) => ((v % m) + m) % m;
const juntaDe = (e, suelo) => suelo && conLama(e.reforma?.sueloN) ? 0 : numDe(e, suelo ? 'sueloJ' : 'formatoJ', JUNTA * 10) / 10;
const trabada = (e) => (e.reforma?.sueloT || (conLama(e.reforma?.sueloN) ? 'si' : 'no')) === 'si';
// Cómo va puesto el suelo: { w, h, j, x, y, t }. Nada si todavía no hay medida, o no lleva piezas
function colocacion(e) {
  const r = respuestas(e), f = ponSuelo(e) && (r.sueloN === 'baldosa' || conLama(r.sueloN)) && partesF(r.sueloF); if (!f) return null;
  return { w: f[0], h: f[1], j: juntaDe(e, true), x: numDe(e, 'sueloX', 0), y: numDe(e, 'sueloY', 0), t: trabada(e) && f[0] !== f[1] };
}
/* Dónde cae cada pieza sobre una caja: [x, y] o, si alguna va girada, [x, y, ancho, alto].
   t: false o 'recto', a junta seguida; true, cada fila se corre un tercio (el suelo); 'medio' y 'tercio', lo mismo contando las filas desde y; 'espiga' */
function puestas(c, w, h, { j = JUNTA, x = 0, y = 0, t = false } = {}) {
  if (t === 'recto') t = false; if (t === 'espiga') return enEspiga(c, w, h, j, x, y); if (typeof t === 'string') {
    const n = t === 'medio' ? 2 : 3, k = w >= h ? 1 : 0, o = 1 - k, a = [w + j, h + j], d = [x, y], r = []; // k: hacia dónde se cuentan las filas
    for (let m = -Math.ceil(d[k] / a[k]); c[k] + d[k] + m * a[k] < c[k + 2] - 5; m++) { const s = resto(d[o] + resto(m, n) * a[o] / n, a[o]); for (let u = c[o] + (s > .01 ? s - a[o] : 0); u < c[o + 2] - 5; u += a[o]) r.push(k ? [u, c[1] + d[1] + m * a[1]] : [c[0] + d[0] + m * a[0], u]); } return r;
  }
  const r = [], a = w + j, b = h + j, x0 = resto(x, a), y0 = resto(y, b), tum = w >= h, desde = (o, m) => o > .01 ? o - m : 0;
  if (tum) for (let v = c[1] + desde(y0, b), n = 0; v < c[3] - 5; v += b, n++) for (let u = c[0] + desde(t ? resto(x + (n % 3) * a / 3, a) : x0, a); u < c[2] - 5; u += a) r.push([u, v]);
  else for (let u = c[0] + desde(x0, a), n = 0; u < c[2] - 5; u += a, n++) for (let v = c[1] + desde(t ? resto(y + (n % 3) * b / 3, b) : y0, b); v < c[3] - 5; v += b) r.push([u, v]);
  return r;
}
// En espiga: cada pieza tumbada lleva otra de pie en la punta, y el par se repite en escalera
function enEspiga(c, w, h, j, x, y) {
  const g = Math.max(w, h), p = Math.min(w, h), L = g + j, S = p + j, gira = h > w, b = gira ? [c[1], c[0], c[3], c[2]] : c, [x0, y0] = gira ? [b[0] + y, b[1] + x] : [b[0] + x, b[1] + y], r = [], pon = (u, v, a, d) => { if (u < b[2] - 5 && v < b[3] - 5 && u + a > b[0] + 5 && v + d > b[1] + 5) r.push(gira ? [v, u, d, a] : [u, v, a, d]); };
  const X = [b[0] - x0 - 2 * L, b[2] - x0 + 2 * L], Y = [b[1] - y0 - 2 * L, b[3] - y0 + 2 * L];
  for (let m = Math.floor((X[0] - Y[1]) / (2 * L)); m <= (X[1] - Y[0]) / (2 * L); m++) for (let i = Math.floor(Math.max(X[0] - m * L, Y[0] + m * L) / S); i * S <= Math.min(X[1] - m * L, Y[1] + m * L); i++) { const u = x0 + i * S + m * L, v = y0 + i * S - m * L; pon(u, v, g, p); pon(u + L, v + S - L, p, g); }
  return r;
}
// Los trozos de una línea que quedan dentro de un contorno. eje 0: vertical en x = v; eje 1: horizontal en y = v
function trozos(poli, eje, v, fuera = []) {
  v += .013; const o = 1 - eje, s = []; poli.forEach((a, i) => { const b = poli[(i + 1) % poli.length]; if ((a[eje] - v) * (b[eje] - v) < 0) s.push(a[o] + (b[o] - a[o]) * (v - a[eje]) / (b[eje] - a[eje])); });
  s.sort((a, b) => a - b); let l = []; for (let i = 0; i + 1 < s.length; i += 2) l.push([s[i], s[i + 1]]);
  fuera.forEach((f) => { if (v <= f[eje] || v >= f[eje + 2]) return; l = l.flatMap(([a, b]) => [[a, Math.min(b, f[o])], [Math.max(a, f[o + 2]), b]].filter((q) => q[1] - q[0] > 1)); }); return l;
}
// Las juntas del suelo como trazos sueltos
function rejilla(s, q) {
  if (s.poli.length < 3) return []; const c = cajaDe(s.poli), o = [], tum = q.w >= q.h, m = q.j / 2, linea = (eje, v, lo, hi) => { if (v > c[eje] + 1 && v < c[eje + 2] - 1) trozos(s.poli, eje, v, s.fuera).forEach(([a, b]) => { a = Math.max(a, lo); b = Math.min(b, hi); if (b - a > 1) o.push(...(eje ? [['M', a, v], ['L', b, v]] : [['M', v, a], ['L', v, b]])); }); };
  const l = puestas(c, q.w, q.h, q), una = new Set(), pon = (eje, v) => { const k = eje + '|' + v.toFixed(2); if (!una.has(k)) { una.add(k); linea(eje, v, -1e9, 1e9); } };
  l.forEach(([x, y]) => { if (q.t && tum) { pon(1, y - m); linea(0, x - m, y - q.j, y + q.h); } else if (q.t) { pon(0, x - m); linea(1, y - m, x - q.j, x + q.w); } else { pon(0, x - m); pon(1, y - m); } }); return o;
}
// Cada medida una vez, en el sentido que menos desperdicia
const porMedida = (l) => l.filter((x, i) => l.findIndex((y) => Math.min(y.w, y.h) === Math.min(x.w, x.h) && Math.max(y.w, y.h) === Math.max(x.w, x.h)) === i);
const medidasSuelo = (e) => { const n = e.reforma?.sueloN; return porMedida(compara([sueloDe(e, true)], '', true, propia(e, true), { j: juntaDe(e, true), t: trabada(e) }, LAMAS[n])); };
const medidasPared = (e, al, g) => { const v = partesF(g.f), l = compara(al, 't', false, propia(e), { j: g.j / 10, t: g.t }); if (v && !l.some((x) => x.f === g.f)) l.push(despiece(al, ...v, { j: g.j / 10, t: g.t })); return porMedida(l); };

/* Falso techo. En zona húmeda, placa para humedad (H1) y rieles cada 40 cm, como fija el fabricante (Pladur); en seco, lo habitual es cada 50 */
const humeda = (e) => (e.reforma?.techoZ || (['bano', 'cocina'].includes(e.tipo) ? 'si' : 'no')) === 'si';
const rielesCada = (e) => numDe(e, 'techoS', humeda(e) ? 400 : 500), PERFIL = 50; // PERFIL: lo que ocupan el riel y la placa
const bajaTecho = (e) => ['pladur', 'registrable'].includes(respuestas(e).techoN), enTecho = (e) => respuestas(e).techoN === 'pladur';
// Los rieles, cruzando la estancia por lo corto
function rieles(e) { const v = vertices(e); if (!v) return []; const c = cajaDe(v), eje = c[2] - c[0] >= c[3] - c[1] ? 0 : 1, s = rielesCada(e), r = []; for (let x = c[eje] + s; x < c[eje + 2] - 20; x += s) trozos(v, eje, x).forEach(([a, b]) => r.push(eje ? [[a, x], [b, x]] : [[x, a], [x, b]])); return r; }
/* Dónde se cuelga cada riel: a 40 cm de la pared como mucho y luego cada metro o menos (el fabricante deja hasta 1,10 con placa de 13 mm y 1,00 con la de 15) */
const cuelgues = (e) => rieles(e).flatMap(([a, b]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = l <= 800 ? 1 : Math.ceil((l - 800) / 1000 - 1e-9) + 1; return Array.from({ length: n }, (_, i) => { const t = n < 2 ? .5 : (400 + i * (l - 800) / (n - 1)) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }); });
/* Material del falso techo y de los tabiques de pladur: [nombre, cantidad, unidad]. Los perfiles, en barras de 3 m con un 5 % de más */
const barras = (m) => Math.ceil(m * 1.05 / 3 - 1e-9);
const deJuntas = (a) => [['Tornillos para placa', Math.ceil(a * GASTA.tornillos), 'ud'], ['Cinta de juntas', a * GASTA.cinta, 'm'], ['Pasta de juntas', a * GASTA.pasta, 'kg']];
function matTecho(e, a, lr, lp) {
  const n = cuelgues(e).length, b = e.reforma?.techoB, une = rieles(e).reduce((s, [p, q]) => s + Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3000 - 1e-9) - 1, 0);
  return [['Varillas roscadas M6', n, 'ud'], ...(b > 0 ? [['Barras de 1 m de varilla M6, para cortarlas', b <= 1000 ? Math.ceil(n / Math.floor(1000 / b)) : Math.ceil(n * b / 1000), 'ud']] : []), ['Mariposas o tacos, para fijar la varilla arriba', n, 'ud'], ['Horquillas, para colgar el riel de la varilla', n, 'ud'], ['Tuercas M6', n * 2, 'ud'],
    ['Rieles de techo (T-47), barras de 3 m', barras(lr), 'ud'], ['Empalmes de riel', une, 'ud'], ['Perfil de borde, barras de 3 m', barras(lp), 'ud'], ['Tacos con tornillo, para el perfil de borde', Math.ceil(lp / .6), 'ud'], ...deJuntas(a)].filter((x) => x[1]);
}
/* ---- Paredes de pladur ---- { n, l, h, a: m² de una cara, poli, huecos, p: ancho del perfil, caras: [normal, para humedad] } */
const capasT = (e) => respuestas(e).tabP === '2' ? 2 : 1;
function paredesPladur(e) {
  const r = respuestas(e), k = capasT(e), moja = ['bano', 'cocina'].includes(e.tipo), l = []; if (r.tabN !== 'pladur') return l;
  const pon = (n, poli, fuera, grueso, h) => { const c = cajaDe(poli); l.push({ n, l: c[2], h: c[3], a: netaDe({ poli, fuera }) / 1e6, poli, huecos: fuera.map((q) => [Math.max(0, q[0]), q[1], Math.min(c[2], q[2]), Math.min(c[3], q[3])]), p: grueso - 26 * k >= 69 ? 70 : 48, caras: h ? [2 - h, h] : [2, 0] }); };
  if (esFinal(e)) paredesDe(e, 'nuevas').forEach((i) => { const s = frente(e, i, 0, 1e6, 0, true); pon(`Pared ${letraP(i)}`, s.poli, s.fuera, e.muro, moja ? 1 : 0); });
  const h = e.alto + masTecho(e), tb = hayDe(e, 'tabique').filter((m) => m.nuevo), recto = (w) => [[0, 0], [0, h], [w, h], [w, 0]];
  tb.forEach((m, i) => pon(`Tabique${tb.length > 1 ? ' ' + (i + 1) : ''}`, recto(Math.max(m.w, m.d)), [], Math.min(m.w, m.d), moja ? 2 : 0));
  if (!tb.length && (!esFinal(e) || e.igual) && r.tabM > 0) pon('Tabique', recto(r.tabM), [], 0, moja ? 2 : 0);
  return l;
}
// Dónde va cada montante, desde la izquierda: cada 40 cm, uno en cada punta y uno a cada lado de cada hueco
const montantes = (w) => [...Array.from({ length: Math.ceil(w.l / 400 - 1e-9) }, (_, i) => i * 400), w.l, ...w.huecos.flatMap((q) => [q[0], q[2]])];
/* Placas de 1,20 de ancho, enteras de suelo a techo, para n caras. De cada tira sobrante se aprovecha lo que quepa */
const largoPlaca = (h) => [2500, 2600, 3000].find((x) => x >= h) || 3000;
function placasDe(w, n) {
  if (!n) return 0; const L = largoPlaca(w.h); if (w.h > L) return Math.ceil(w.a * n * GASTA.placa * 1e6 / (1200 * L)); const r = w.l % 1200;
  return Math.floor(w.l / 1200) * n + (r > 5 ? Math.ceil(n / Math.floor(1200 / r)) : 0);
}
// Todo el material, por pasos: base, montantes, primera cara, aislante, segunda cara y juntas
function matTabiques(e) {
  const ws = paredesPladur(e), k = capasT(e), s = (f) => ws.reduce((a, w) => a + f(w), 0), por = (f) => { const m = new Map(); ws.forEach((w) => f(w).forEach(([n, c]) => m.set(n, (m.get(n) || 0) + c))); return [...m]; }, a = s((w) => w.a);
  const placa = (hum, L) => `Placa ${hum ? 'para humedad' : 'normal'} de 13 mm, 1,20 × ${cota(L)} m`, caras = [0, 1].map((c) => por((w) => { const hum = c ? w.caras[1] > 0 : w.caras[1] > 1, dos = w.caras.includes(2), t = placasDe(w, dos ? 2 * k : k), n = dos ? c ? Math.floor(t / 2) : Math.ceil(t / 2) : t; return [[placa(hum, largoPlaca(w.h)), n]]; }).map(([n, c2]) => [n, c2, 'ud']));
  const largo = s((w) => 2 * w.l), torn = Math.ceil(a * k * GASTA.tornillos);
  return { ws, a, largo, base: [...por((w) => [[`Banda acústica de ${w.p} mm`, Math.ceil((2 * w.l + 2 * w.h) / 100) / 10]]).map(([n, c]) => [n, c, 'm']), ...por((w) => [[`Canal de ${w.p} mm, barras de 3 m`, 2 * w.l / 1000]]).map(([n, c]) => [n, barras(c), 'ud']), ['Tacos con tornillo, para los canales', Math.ceil(largo / 600), 'ud']],
    n: s((w) => montantes(w).length), pie: por((w) => [[`Montante de ${w.p} mm, de ${cota(w.h)} m`, montantes(w).length]]).map(([n, c]) => [n, c, 'ud']), caras: caras.map((l) => [...l, ['Tornillos para placa', torn, 'ud']]),
    lana: respuestas(e).lanaN === 'si' ? por((w) => [[`Lana de roca de ${w.p > 60 ? 6 : 4} cm`, w.a * 1.05]]).map(([n, c]) => [n, c, 'm²']) : [], juntas: [['Cinta de juntas', 2 * a * GASTA.cinta, 'm'], ['Pasta de juntas', 2 * a * GASTA.pasta, 'kg']] };
}
const listaTabiques = (e) => { const m = matTabiques(e); return m.ws.length ? juntaMat([m.base, m.pie, ...m.caras, m.lana, m.juntas]) : []; };
/* Lo que gastan de más un oscuro y los cantos de un foso. El oscuro: moldura prefabricada pegada a la pared, un perfil donde acaba la placa y varillas junto a él.
   El canto de un foso: perfil en U arriba y abajo, montantes cada 60 cm, placa y, abajo, la moldura o un guardavivos */
const MOLDURA = 1200, varillasMas = (e, l) => { const n = l.reduce((s, x) => s + Math.ceil(x / 750) + 1, 0), b = e.reforma?.techoB; return [['Varillas roscadas M6', n, 'ud'], ...(b > 0 ? [['Barras de 1 m de varilla M6, para cortarlas', Math.ceil(b <= 1000 ? n / Math.floor(1000 / b) : n * b / 1000), 'ud']] : []), ['Mariposas o tacos, para fijar la varilla arriba', n, 'ud'], ['Horquillas, para colgar el riel de la varilla', n, 'ud'], ['Tuercas M6', n * 2, 'ud']]; };
const moldura = (m) => ['Moldura prefabricada de oscuro, piezas de 1,20 m', Math.ceil(m * 1.05 / MOLDURA - 1e-9), 'ud'];
function matOscuro(e) {
  const m = metrosOscuro(e), l = e.reforma?.oscuro === 'led' ? [m] : paredesOscuro(e).map((i) => paredes(e)[i].largo); if (!m) return []; return [moldura(m), ['Rieles de techo (T-47), barras de 3 m', barras(m / 1000), 'ud'], ...varillasMas(e, l)];
}
function matFosos(e) {
  const fs = fososDe(e), lados = fs.flatMap((f) => [f.w, f.w, f.d, f.d].map((l) => [l, f.sube])), m = lados.reduce((s, x) => s + x[0], 0); if (!m) return [];
  return [['Perfil en U para los cantos, barras de 3 m', barras(2 * m / 1000), 'ud'], ['Montante para los cantos, barras de 3 m', barras(lados.reduce((s, [l, h]) => s + (Math.ceil(l / 600) + 1) * h, 0) / 1000), 'ud'], [`Placa de yeso ${humeda(e) ? 'para humedad' : 'normal'}`, lados.reduce((s, [l, h]) => s + l * h, 0) / 1e6 * GASTA.placa, 'm²'], e.reforma?.fosoM === 'no' ? ['Guardavivos, barras de 3 m', barras(m / 1000), 'ud'] : moldura(m), ...varillasMas(e, lados.map((x) => x[0]))].filter((x) => x[1] > 0);
}
const juntaMat = (l) => { const m = new Map(); l.flat().forEach(([n, c, u]) => { const q = m.get(n); if (q) q[1] += c; else m.set(n, [n, c, u]); }); return [...m.values()]; };
const vigasDe = (e) => e.muebles.filter((m) => m.tipo === 'viga' && destino(e, m) !== 'quita'), fososDe = (e) => enTecho(e) ? e.fosos || [] : [];
// Cuánto baja cada viga: lo suyo o, si no se dijo, lo común. masBaja: la que más; nada si falta alguna por medir
const bajaViga = (e, m) => typeof m.baja === 'number' ? m.baja : typeof e.reforma?.vigaD === 'number' ? e.reforma.vigaD : undefined, masBaja = (e, vs = vigasDe(e)) => { const l = vs.map((m) => bajaViga(e, m)); return l.length && !l.includes(undefined) ? Math.max(...l) : undefined; };
const rectF = (f) => [f.x, f.y, f.x + f.w, f.y + f.d], pisaF = (f, r) => Math.min(f.x + f.w, r[2]) - Math.max(f.x, r[0]) > 5 && Math.min(f.y + f.d, r[3]) - Math.max(f.y, r[1]) > 5;
// Lo más que puede subir un foso: lo que baja el techo, menos el riel y, si la cruza, la viga. null: todavía no se sabe
function subeHasta(e, f) {
  const b = e.reforma?.techoB; if (typeof b !== 'number') return null; const vs = vigasDe(e).filter((m) => pisaF(f, rectDe(m))), cruza = vs.length > 0, g = masBaja(e, vs); if (cruza && typeof g !== 'number') return null;
  return Math.max(0, b - PERFIL - (cruza ? g : 0));
}
// Del dedo a un rectángulo dentro de la estancia; pegado a la pared si queda cerca
function rectDedo(e, l) {
  const c = cajaDe(vertices(e)), b = cajaDe(l), p = (v, k) => { const lo = c[k], hi = c[k + 2]; return v < lo + 80 ? lo : v > hi - 80 ? hi : Math.round(v / 10) * 10; }; return [p(b[0], 0), p(b[1], 1), p(b[2], 0), p(b[3], 1)];
}
const cabeRect = (e, r) => Math.abs(areaDe(recorte(vertices(e), ...r)) - (r[2] - r[0]) * (r[3] - r[1])) < 100;
function fosoDe(e, l) {
  const r = rectDedo(e, l), f = { x: r[0], y: r[1], w: r[2] - r[0], d: r[3] - r[1] }; if (f.w < 300 || f.d < 300) return 'Es muy pequeño. Dibuja la zona entera, dando la vuelta con el dedo'; if (!cabeRect(e, r)) return 'Se sale de la habitación. Dibújalo por dentro';
  if ((e.fosos || []).some((g) => pisaF(f, rectF(g)))) return 'Se monta con el foso que ya hay. Quita ese antes, o dibújalo aparte'; const h = subeHasta(e, f); f.sube = h === null ? 100 : Math.min(100, h); return f;
}
function vigaDe(e, l) {
  const r = rectDedo(e, l), tum = r[2] - r[0] >= r[3] - r[1], w = tum ? r[2] - r[0] : r[3] - r[1], an = tum ? r[3] - r[1] : r[2] - r[0]; if (w < 400) return 'Es muy corta. Pasa el dedo de un extremo al otro de la viga';
  return { id: nuevoId(), tipo: 'viga', nombre: 'Viga', w, d: an < 150 ? 300 : an, x: Math.round((r[0] + r[2]) / 2), y: Math.round((r[1] + r[3]) / 2), rot: tum ? 0 : 90, nuevo: esFinal(e) };
}
const metrosLed = (e) => obraDe(e).filter((o) => o.tipo === 'led').reduce((s, o) => s + o.w, 0);
// Las paredes con oscuro. 'borde' es de una versión anterior: todas
const paredesOscuro = (e) => { const r = e.reforma || {}, ps = paredes(e); return !enTecho(e) ? [] : r.oscuro === 'borde' ? ps.map((p) => p.i) : r.oscuro === 'pared' && Array.isArray(r.oscuroP) ? r.oscuroP.filter((i) => ps[i]) : []; };
const metrosOscuro = (e) => enTecho(e) && e.reforma?.oscuro === 'led' ? metrosLed(e) : paredesOscuro(e).reduce((s, i) => s + paredes(e)[i].largo, 0);
// Lo que el techo deja o no deja hacer
function avisosTecho(e) {
  const r = respuestas(e), a = [], b = r.techoB, vs = vigasDe(e), g = masBaja(e), fs = fososDe(e); if (!bajaTecho(e)) return a;
  if (enTecho(e) && humeda(e) && rielesCada(e) > 400) a.push('En zona húmeda, los rieles del falso techo van cada 40 cm como mucho');
  if (vs.length && typeof g !== 'number') a.push('Falta medir cuánto baja la viga: limita el falso techo y el paso de tubos');
  if (typeof b === 'number') {
    const bajo = b - PERFIL - g; if (vs.length && typeof g === 'number') {
      if (bajo < 0) a.push(`El techo baja ${cota(b)} m y la viga ${cota(g)} m: se quedaría a la vista. Para taparla hay que bajar al menos ${cota(g + PERFIL)} m`);
      else if (bajo < 125) a.push(`Entre la viga y el falso techo quedan ${decimales(bajo / 10, 0)} cm: por ahí no pasa un tubo de extractor ni un desagüe. La viga no se corta ni se taladra`);
    }
    fs.forEach((f) => { const h = subeHasta(e, f); if (h !== null && f.sube > h) a.push(`El foso sube ${cota(f.sube)} m y ahí solo hay sitio para ${cota(h)} m`); });
    const fo = obraDe(e).some((o) => ['foco', 'punto', 'extractor'].includes(o.tipo) && fs.some((f) => o.x > f.x && o.x < f.x + f.w && o.y > f.y && o.y < f.y + f.d && b - PERFIL - f.sube < 100)); if (fo) a.push('Encima del foso quedan menos de 10 cm: los focos de dentro tienen que ser extraplanos y los tubos van por fuera');
    if (metrosOscuro(e) && b < 120) a.push('Si el oscuro lleva tira LED, hacen falta unos 12 cm de bajada');
  }
  return a;
}
function limpiarFosos(e, l) {
  if (!Array.isArray(l) || !vertices(e)) return; const n = (v) => Number.isInteger(v) && Math.abs(v) <= 60000, r = l.slice(0, 20).filter((f) => f && ['x', 'y', 'w', 'd', 'sube'].every((k) => n(f[k])) && f.w > 0 && f.d > 0 && f.sube >= 0).map(({ x, y, w, d, sube }) => ({ x, y, w, d, sube })).filter((f) => cabeRect(e, rectF(f))); if (r.length) e.fosos = r;
}
// Lo que ya se elige en los acabados no se vuelve a preguntar
const R_ACAB = ['sueloN', 'sueloF', 'rodaN', 'techoN', 'techoB', 'alic', 'alicH', 'alicP', 'tamano', 'formato', 'pintar'];
