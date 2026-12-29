/* Todo se guarda en el propio móvil, en IndexedDB:
   proyectos (sin fotos dentro), fotos (imagen y miniatura) y ajustes. */
const ESTADOS = ['Por medir', 'En obra', 'Terminado'];
const TIPOS = { dormitorio: 'Dormitorio', salon: 'Salón', cocina: 'Cocina', bano: 'Baño', pasillo: 'Pasillo', otro: 'Otra' };
const PARTIDA = { dormitorio: [3600, 3000], salon: [5000, 3800], cocina: [3400, 2600], bano: [2300, 1800], pasillo: [4000, 1100], otro: [3500, 3000] };
const COLORES = ['#3a5168', '#23292f', '#2f5a4c', '#5d4735', '#6a3340', '#1f4f7a'];
const nuevoId = () => { const b = crypto.getRandomValues(new Uint8Array(9)); return Array.from(b, (x) => (x % 36).toString(36)).join('') + Date.now().toString(36); };
const hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

let conexion;
function abrirBD() {
  return conexion || (conexion = new Promise((ok, mal) => {
    const r = indexedDB.open('planos', 1);
    // Las versiones futuras solo pueden añadir almacenes, nunca borrar los que hay
    r.onupgradeneeded = () => ['proyectos', 'fotos', 'ajustes'].forEach((n) => { if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); });
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); conexion = null; }; ok(r.result); };
    r.onerror = () => { conexion = null; mal(r.error); };
  }));
}
// Una sola transacción: o se guarda todo o no se guarda nada
async function transaccion(almacenes, modo, f) {
  const bd = await abrirBD();
  return new Promise((ok, mal) => {
    const t = bd.transaction(almacenes, modo); let r;
    t.oncomplete = () => ok(r && 'result' in r ? r.result : undefined);
    t.onerror = t.onabort = () => mal(t.error || new Error('No se ha podido guardar'));
    try { r = f((n) => t.objectStore(n)); } catch (e) { t.abort(); mal(e); }
  });
}
const leer = (n, id) => transaccion([n], 'readonly', (a) => a(n).get(id));
const leerTodos = (n) => transaccion([n], 'readonly', (a) => a(n).getAll());
const poner = (n, x) => transaccion([n], 'readwrite', (a) => { a(n).put(x); });

const idsFotos = (p) => p.estancias.flatMap((e) => e.fotos.map((f) => f.id));
const borrarFotos = (ids) => transaccion(['fotos'], 'readwrite', (a) => { ids.forEach((i) => a('fotos').delete(i)); });
const borrarProyecto = (p) => transaccion(['proyectos', 'fotos'], 'readwrite', (a) => { a('proyectos').delete(p.id); idsFotos(p).forEach((i) => a('fotos').delete(i)); });

function nuevaEstancia(tipo, nombre, forma = 'R', v) {
  const [largo, ancho] = PARTIDA[tipo], e = { id: nuevoId(), tipo, nombre, forma: 'R', largo, ancho, alto: 2500, muro: 100, aprox: { largo: 1, ancho: 1, alto: 1 }, huecos: [], muebles: [], obra: [], fotos: [], nota: '' };
  if (forma !== 'R') cambiarForma(e, forma, v);
  return e;
}
// Copia de una estancia con identificadores nuevos. fotos: Map de id viejo -> nuevo
// cambio: ids viejos -> nuevos, compartido entre una estancia y su plano final para que sigan emparejados
function clonarEstancia(e, fotos, cambio = {}) {
  const c = structuredClone(e), ya = new Set();
  c.id = nuevoId();
  c.huecos.concat(c.muebles, obraDe(c)).forEach((x) => { const i = x.id; x.id = cambio[i] && !ya.has(cambio[i]) ? cambio[i] : nuevoId(); cambio[i] ||= x.id; ya.add(x.id); });
  e.huecos.forEach((h, i) => CAMPOS_HUECO.forEach((k) => { if (c.aprox[h.id + '.' + k]) { delete c.aprox[h.id + '.' + k]; c.aprox[c.huecos[i].id + '.' + k] = 1; } }));
  obraDe(c).forEach((o) => { if (o.mueble) o.mueble = cambio[o.mueble] || o.mueble; });
  if (c.reforma) R_DES.forEach((k) => { if (c.reforma[k]) c.reforma[k] = Object.fromEntries(Object.entries(c.reforma[k]).filter(([i]) => cambio[i]).map(([i, d]) => [cambio[i], d])); });
  if (c.enciende) c.enciende = Object.fromEntries(Object.entries(c.enciende).map((l) => l.map((i) => cambio[i])).filter((l) => l.every(Boolean)));
  if (c.vistos) c.vistos = c.vistos.map((i) => cambio[i]).filter(Boolean);
  c.fotos.forEach((f) => { const n = nuevoId(); fotos.set(f.id, n); f.id = n; });
  return c;
}
// Varias a la vez: los planos finales siguen apuntando a sus estancias
function clonarEstancias(l, fotos) {
  const cambio = {}, n = l.map((e) => clonarEstancia(e, fotos, cambio)), m = new Map(l.map((e, i) => [e.id, n[i].id]));
  n.forEach((e) => { if (e.de) e.de = e.de.map((i) => m.get(i) || i); }); return n;
}
async function duplicarFotos(mapa) {
  const l = (await Promise.all([...mapa.keys()].map((i) => leer('fotos', i)))).filter(Boolean);
  await transaccion(['fotos'], 'readwrite', (a) => { l.forEach((f) => a('fotos').put({ ...f, id: mapa.get(f.id) })); });
}
async function clonarProyecto(p, nombre) {
  const fotos = new Map(), c = { ...structuredClone(p), id: nuevoId(), nombre, creado: Date.now(), cambiado: Date.now(), ejemplo: false, archivado: false, estancias: clonarEstancias(p.estancias, fotos) };
  c.portada = fotos.get(p.portada) || null;
  await duplicarFotos(fotos);
  await poner('proyectos', c);
  return c;
}

/* Rehace un proyecto que viene de un archivo quedándose solo con lo que se reconoce.
   Así una copia dañada o manipulada no puede estropear la app. Devuelve null si no es un proyecto. */
function limpiarProyecto(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.estancias)) return null;
  const txt = (v, n = 200) => typeof v === 'string' ? v.slice(0, n) : '', id = (v) => /^[\w-]{1,60}$/.test(v) ? v : nuevoId();
  const num = (v, max, def) => typeof v === 'number' && isFinite(v) && v >= 0 && v <= max ? Math.round(v) : def, uno = (v, l) => l.includes(v) ? v : l[0], lista = (v) => (Array.isArray(v) ? v : []).filter((o) => o && typeof o === 'object');
  const p = { id: id(x.id), nombre: txt(x.nombre).trim() || 'Sin nombre', cliente: txt(x.cliente), direccion: txt(x.direccion), fecha: /^\d{4}-\d\d-\d\d$/.test(x.fecha) ? x.fecha : hoy(), estado: uno(x.estado, ESTADOS), archivado: !!x.archivado, ejemplo: !!x.ejemplo, creado: num(x.creado, 1e14, Date.now()), cambiado: num(x.cambiado, 1e14, Date.now()) };
  p.estancias = lista(x.estancias).map((o) => {
    o = modernizar({ ...o, aprox: o.aprox && typeof o.aprox === 'object' ? { ...o.aprox } : {} });
    const l = Array.isArray(o.lados) && o.lados.length < 40 && o.lados.length % 2 === 0 && o.lados.every((m) => Number.isInteger(m) && Math.abs(m) <= 50000) && deLados(o.lados) ? o.lados.slice() : null;
    const e = { id: id(o.id), tipo: Object.hasOwn(TIPOS, o.tipo) ? o.tipo : 'otro', nombre: txt(o.nombre).trim() || 'Estancia', forma: uno(o.forma, l ? ['R', 'D', 'I'] : ['R', 'I']), nota: txt(o.nota, 5000), aprox: {} };
    if (e.forma === 'D') { e.lados = l; encuadra(e); if (Array.isArray(o.deriva)) e.deriva = [0, 1].map((k) => l[o.deriva[k]] ? o.deriva[k] : null); }
    clavesBase(e).filter((c) => c in LIMITES).forEach((c) => { const v = num(o[c], LIMITES[c], 0); e[c] = v || { alto: 2500, largo: 3500, ancho: 3000 }[c] || 0; if (!v) e.aprox[c] = 1; });
    if (!e.diagonal) delete e.diagonal;
    const te = o.techo, nt = (x) => Number.isInteger(x) && x >= 0 && x <= 60000;
    if (te && typeof te === 'object' && vertices(e) && nt(te.a) && nt(te.b) && (te.aguas !== 2 || nt(te.c))) {
      e.techo = { aguas: uno(te.aguas, [1, 2]), eje: uno(te.eje, [0, 1]), a: te.a, b: te.b }; if (e.techo.aguas === 2) e.techo.c = te.c; if (nt(te.d) && nt(te.f) && te.f > te.d) { e.techo.d = te.d; e.techo.f = te.f; }
      clavesTecho(e).forEach((c) => { e[c] = num(o[c], LIMITES[c], 0) || Math.round(e.alto * .06) * 10; if (!o[c]) e.aprox[c] = 1; });
    }
    e.muro = num(o.muro, 1000, 100) || 100;
    e.huecos = lista(o.huecos).map((h) => ({ id: id(h.id), tipo: uno(h.tipo, ['puerta', 'ventana']), pared: num(h.pared, 39, 0), dist: num(h.dist, 50000, 0), ancho: num(h.ancho, 50000, 800), alto: num(h.alto, 10000, 2000), abre: uno(h.abre, GIROS), ...(h.tipo === 'ventana' ? { antepecho: num(h.antepecho, 10000) } : {}) }));
    const xy = (v) => typeof v === 'number' && Math.abs(v) < 1e5 ? v : 0;
    e.muebles = lista(o.muebles).filter((m) => Object.hasOwn(SIMBOLOS, m.tipo)).map((m) => ({ id: id(m.id), tipo: m.tipo, nombre: txt(m.nombre, 60) || 'Mueble', w: num(m.w, 50000, 0) || 500, d: num(m.d, 50000, 0) || 500, x: xy(m.x), y: xy(m.y), rot: uno(m.rot, [0, 90, 180, 270]), nuevo: !!m.nuevo, ...(m.tomas ? { tomas: 1 } : {}), ...(m.tipo === 'viga' && num(m.baja, 3000, 0) ? { baja: num(m.baja, 3000, 0) } : {}) }));
    e.obra = lista(o.obra).filter((q) => Object.hasOwn(OBRA, q.tipo)).map((q) => ({ id: id(q.id), tipo: q.tipo, nombre: txt(q.nombre, 60) || OBRA[q.tipo][1], nota: txt(q.nota, 300), nuevo: !!q.nuevo, w: num(q.w, 50000, 0), ...(enPared(q) ? { pared: num(q.pared, 39, 0), dist: num(q.dist, 50000, 0), alto: num(q.alto, 10000, 0) } : { x: xy(q.x), y: xy(q.y), d: 0, rot: uno(q.rot, [0, 90, 180, 270]) }), ...(e.muebles.some((m) => m.id === q.mueble) ? { mueble: q.mueble, en: /^-?\d{1,12}\|[01]$/.test(q.en) ? q.en : '' } : {}) }));
    e.fotos = lista(o.fotos).map((f) => ({ id: id(f.id), nota: txt(f.nota, 1000), ...(/^[A-Z]$/.test(f.esq) ? { esq: f.esq } : {}) }));
    const ap = o.aprox && typeof o.aprox === 'object' ? o.aprox : {};
    clavesBase(e).concat(clavesTecho(e), e.techo ? Object.values(PUNTOS) : [], e.huecos.flatMap((h) => CAMPOS_HUECO.map((k) => h.id + '.' + k))).forEach((c) => { if (ap[c]) e.aprox[c] = 1; });
    const re = limpiarReforma(o.reforma, false, new Set(e.muebles.concat(e.huecos, e.obra).map((q) => q.id))); if (re) e.reforma = re;
    if (!Array.isArray(o.de) && vertices(e) && e.forma !== 'I') { const l = limpiarRecintos(e, o.recintos); if (l.length) e.recintos = l; }
    if (!Array.isArray(o.de) && vertices(e)) limpiarLimites(e, o.lim, o.empl);
    if (Array.isArray(o.de)) e.de = o.de.filter((v) => typeof v === 'string' && /^[\w-]{1,60}$/.test(v)).slice(0, 40);
    if (e.de && Array.isArray(o.vistos)) {
      const S = o.vistos.filter((v) => typeof v === 'string' && /^[\w-]{1,60}$/.test(v)); e.vistos = [...new Set(S)].slice(0, 3000); e.igual = !!o.igual && e.de.length === 1; if (!e.igual && e.de.length === 1 && Array.isArray(o.des) && o.des.length === 2 && o.des.every(Number.isInteger)) e.des = o.des.slice();
      TODO.forEach((k) => { const v = new Map(lista(o[k]).map((q) => [q.id, q.sitio])); e[k].forEach((q) => { const z = v.get(q.id); if (Array.isArray(z) && z.length === lugar(k, q).length && z.every(Number.isFinite)) q.sitio = z.slice(); }); });
    }
    if (e.de) { limpiarFosos(e, o.fosos); limpiarAzul(e, o.azul); }
    if (e.de && o.enciende && typeof o.enciende === 'object') { e.enciende = { ...o.enciende }; limpiaEnciende(e); }
    return antepechos(e);
  });
  p.estancias.filter((f) => esFinal(f) && vertices(f)).forEach((f) => { const a = deAhora(p, f)[0]; if (a) ponLlega(a, f); });
  const rp = limpiarReforma(x.reforma, true); if (rp) p.reforma = rp;
  p.portada = idsFotos(p).includes(x.portada) ? x.portada : null;
  return p;
}

/* Copia de seguridad: un solo archivo con una cabecera en texto y las fotos a continuación.
   "PLANOS1\n" + tamaño de la cabecera (10 cifras) + "\n" + cabecera + imágenes seguidas */
const MARCA = 'PLANOS1\n';
async function hacerCopia(proyectos, ajustes) {
  const partes = [], indice = [];
  const mete = (id, b) => { indice.push({ id, tam: b.size, tipo: b.type }); partes.push(b); };
  for (const p of proyectos) for (const i of idsFotos(p)) { const f = await leer('fotos', i); if (f) { mete(i, f.blob); mete(i + '/mini', f.mini); } }
  const aj = ajustes && { empresa: ajustes.empresa, telefono: ajustes.telefono, color: ajustes.color };
  if (ajustes && ajustes.logo) mete('/logo', ajustes.logo);
  const cab = new TextEncoder().encode(JSON.stringify({ fecha: hoy(), proyectos, ajustes: aj, indice }));
  return new Blob([MARCA, String(cab.length).padStart(10, '0'), '\n', cab, ...partes], { type: 'application/octet-stream' });
}
async function leerCopia(archivo) {
  const mal = new Error('Este archivo no es una copia de Planos o está incompleto');
  if (await archivo.slice(0, 8).text() !== MARCA) throw mal;
  const n = Number(await archivo.slice(8, 18).text());
  if (!(n > 0 && n < archivo.size)) throw mal;
  let c; try { c = JSON.parse(await archivo.slice(19, 19 + n).text()); } catch (e) { throw mal; }
  if (!Array.isArray(c.proyectos) || !Array.isArray(c.indice)) throw mal;
  let pos = 19 + n; const trozos = new Map();
  c.indice.forEach((f) => { if (!(f.tam >= 0)) throw mal; trozos.set(f.id, archivo.slice(pos, pos + f.tam, /^image\/(jpeg|png|webp)$/.test(f.tipo) ? f.tipo : 'image/jpeg')); pos += f.tam; });
  if (pos !== archivo.size) throw mal;
  const proyectos = c.proyectos.map(limpiarProyecto).filter(Boolean);
  if (!proyectos.length && !c.ajustes) throw mal;
  return { fecha: c.fecha, proyectos, ajustes: c.ajustes, trozos };
}
// Guarda un proyecto de una copia. Con reemplazar = false entra con otro nombre y otros identificadores
async function restaurarProyecto(p, trozos, existente, reemplazar) {
  const mapa = new Map();
  if (existente && !reemplazar) {
    const po = p.portada; p = { ...p, id: nuevoId(), nombre: p.nombre + ' (copia)', estancias: clonarEstancias(p.estancias, mapa) }; p.portada = mapa.get(po) || null;
  } else idsFotos(p).forEach((i) => mapa.set(i, i));
  const fotos = [];
  for (const [viejo, id] of mapa) { // se copian a memoria propia: el archivo puede desaparecer
    const b = trozos.get(viejo), m = trozos.get(viejo + '/mini') || b;
    if (b) fotos.push({ id, blob: new Blob([await b.arrayBuffer()], { type: b.type }), mini: new Blob([await m.arrayBuffer()], { type: m.type }) });
  }
  const hay = new Set(fotos.map((f) => f.id));
  p.estancias.forEach((e) => { e.fotos = e.fotos.filter((f) => hay.has(f.id)); });
  if (!hay.has(p.portada)) p.portada = null;
  await transaccion(['proyectos', 'fotos'], 'readwrite', (a) => {
    if (existente && reemplazar) idsFotos(existente).forEach((i) => a('fotos').delete(i));
    fotos.forEach((f) => a('fotos').put(f)); a('proyectos').put(p);
  });
  return p;
}

/* Imágenes: se reducen antes de guardar. El navegador ya endereza las del móvil. */
async function lienzo(img, w, h, recorte) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  if (recorte) { const q = Math.max(w / img.width, h / img.height), a = w / q, b = h / q; x.drawImage(img, (img.width - a) / 2, (img.height - b) / 2, a, b, 0, 0, w, h); } else x.drawImage(img, 0, 0, w, h);
  return c;
}
const aBlob = (c, tipo, q) => new Promise((ok, mal) => c.toBlob((b) => b ? ok(b) : mal(new Error('No se ha podido leer la imagen')), tipo, q));
async function reducir(img, lado, tipo = 'image/jpeg', q = .86) {
  const f = Math.min(1, lado / Math.max(img.width, img.height));
  return aBlob(await lienzo(img, Math.round(img.width * f), Math.round(img.height * f)), tipo, q);
}
async function guardarFoto(archivo) {
  const img = await createImageBitmap(archivo);
  const f = { id: nuevoId(), blob: await reducir(img, 2560), mini: await reducir(img, 640, 'image/jpeg', .8) };
  img.close();
  await poner('fotos', f);
  return f.id;
}

async function sembrarEjemplo() {
  const foto = async (n) => guardarFoto(await (await fetch(`ejemplo/${n}.jpg`)).blob());
  const [d1, d2, b] = [await foto('dorm1'), await foto('dorm2'), await foto('bano')];
  const m = (tipo, nombre, w, d, x, y, rot, nuevo) => ({ id: nuevoId(), tipo, nombre, w, d, x, y, rot, nuevo });
  const h = (tipo, pared, ancho, alto, dist, abre = 'izquierda') => ({ id: nuevoId(), tipo, pared, ancho, alto, dist, abre, ...(tipo === 'ventana' ? { antepecho: alto < 1000 ? 1300 : 1000 } : {}) });
  const p = {
    id: nuevoId(), nombre: 'Piso de ejemplo', cliente: 'Cliente de ejemplo', direccion: 'Calle Olmo 12, 3.º B', fecha: hoy(), estado: 'En obra', archivado: false, ejemplo: true, creado: Date.now(), cambiado: Date.now(), portada: d1,
    estancias: [
      { ...nuevaEstancia('dormitorio', 'Dormitorio principal'), largo: 4000, ancho: 3000, alto: 2500, aprox: {}, nota: 'Conservar el armario. Enchufes nuevos a ambos lados de la cama, a 0,65 m del suelo.',
        fotos: [{ id: d1, nota: 'Desde la puerta' }, { id: d2, nota: 'Desde la ventana' }], huecos: [h('ventana', 0, 1200, 1200, 1400), h('puerta', 2, 800, 2100, 200)],
        muebles: [m('cama', 'Cama doble', 1500, 1900, 950, 1500, 270, false), m('mesilla', 'Mesilla', 450, 400, 200, 475, 270, false), m('mesilla', 'Mesilla', 450, 400, 200, 2525, 270, false), m('armario', 'Armario', 1800, 600, 3700, 900, 90, false)] },
      { ...nuevaEstancia('bano', 'Baño'), largo: 2300, ancho: 1900, alto: 2450, aprox: {}, nota: 'Alicatado azul hasta 2,10 m. Mampara fija de vidrio de 8 mm.', fotos: [{ id: b, nota: '' }],
        huecos: [h('ventana', 0, 600, 700, 750), h('puerta', 2, 700, 2030, 1100)],
        muebles: [m('lavabo', 'Lavabo con mueble', 950, 480, 240, 825, 270, false), m('inodoro', 'Inodoro', 360, 560, 1050, 280, 0, false), m('ducha', 'Plato de ducha', 1150, 850, 1875, 575, 90, false)] }
    ]
  };
  await poner('proyectos', p);
  return p;
}
