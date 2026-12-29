/* Pantallas y manejo. La dirección (#/...) dice qué se ve, así el botón Atrás del móvil funciona solo. */
const ANCHO = matchMedia('(min-width:900px),(min-width:640px) and (max-height:500px)'); // a lo ancho, el panel va a la derecha
const $ = (s, r = document) => r.querySelector(s), app = $('#app');
const ic = (n) => `<svg class="i" viewBox="0 0 256 256" aria-hidden="true">${ICONOS[n]}</svg>`;
const LOGO = '<svg class="lg" viewBox="0 0 48 48" role="img" aria-label="Planos"><path d="M7 41V7h34v34H29" fill="none" stroke="#fff" stroke-width="6"/><path d="M29 41V23A18 18 0 0 0 11 41Z" fill="#f2a922"/></svg>';
let PROYS = [], AJ = { id: 'a' }, P = null, E = null, vista = '', filtro = 'Todos', busca = '';
let sel = null, poniendo = null, capas = { cotas: true, muebles: true }, zoom = { x: 0, y: 0, s: 1 }, dib = null, fotoN = 0, med = null, pdf = null, deshacer = null;

/* ---------- Avisos, diálogos y guardado ---------- */
let relojAviso, horaAviso = 0, luego = null; // luego: lo que hay que hacer cuando la próxima pantalla esté pintada
function avisa(texto, boton, accion) {
  const a = $('#aviso'), abierto = [...document.querySelectorAll('dialog[open]')].pop();
  (abierto || document.body).append(a); // un diálogo abierto taparía el aviso
  a.innerHTML = `<span>${escapar(texto)}</span>${boton ? `<button type="button" id="ab">${escapar(boton)}</button>` : ''}`;
  if (boton) $('#ab').onclick = () => { a.classList.remove('on'); accion(); };
  a.classList.add('on'); horaAviso = Date.now(); clearTimeout(relojAviso); relojAviso = setTimeout(() => a.classList.remove('on'), boton ? 6000 : 2600);
}
const boton = (v, t, c = '') => `<button class="pri ${c}" value="${v}">${t}</button>`;
// Devuelve { v: botón pulsado, d: datos del formulario } o null si se cierra
function dialogo(html, { clase = '', listo } = {}) {
  return new Promise((ok) => {
    const d = document.createElement('dialog'); d.className = clase; d.innerHTML = `<form method="dialog">${html}</form>`;
    document.body.append(d); let r = null;
    d.addEventListener('submit', (e) => { r = { v: e.submitter ? e.submitter.value : '', d: Object.fromEntries(new FormData(e.target)) }; });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => { document.body.append($('#aviso')); d.remove(); ok(r && r.v !== 'no' ? r : null); });
    d.showModal(); cargarFotos(d); if (listo) listo(d);
  });
}
const confirma = (t, p, si) => dialogo(`<h2>${escapar(t)}</h2><p>${escapar(p)}</p><div class="bots">${boton('no', 'Cancelar', 'sec')}${boton('si', si, 'pel')}</div>`);
const menu = (t, ops) => dialogo(`<h2>${escapar(t)}</h2><div class="menu">${ops.map(([v, i, n, c]) => `<button class="it ${c || ''}" value="${v}">${ic(i)}<div>${n}</div></button>`).join('')}</div>`).then((r) => r && r.v);

function falloGuardar(e) {
  console.error(e);
  avisa(e && e.name === 'QuotaExceededError' ? 'No queda espacio en el móvil. El último cambio no se ha guardado' : 'El último cambio no se ha guardado', 'Reintentar', () => guardar());
}
let cola = Promise.resolve();
// Se guarda a cada cambio. Una copia fija evita guardar algo a medio cambiar
function guardar(p = P) {
  if (!p) return cola;
  p.estancias.forEach(ponTomas); cuadra(p); p.cambiado = Date.now(); const c = structuredClone(p);
  cola = cola.then(() => poner('proyectos', c)).catch(falloGuardar);
  return cola;
}
const guardarAjustes = () => poner('ajustes', AJ).catch(falloGuardar);

/* ---------- Fotos: se piden a la base de datos cuando hacen falta ---------- */
const urls = new Map();
async function urlFoto(id, mini) {
  const k = id + (mini ? '/m' : '');
  if (!urls.has(k)) {
    const f = await leer('fotos', id); if (!f) return '';
    if (!mini) for (const [c, u] of urls) if (!c.endsWith('/m')) { URL.revokeObjectURL(u); urls.delete(c); } // solo una grande a la vez
    urls.set(k, URL.createObjectURL(mini ? f.mini : f.blob));
  }
  return urls.get(k);
}
const img = (id, alt, mini = true) => `<img ${urls.has(id + (mini ? '/m' : '')) ? `src="${urls.get(id + (mini ? '/m' : ''))}"` : `data-foto="${id}"${mini ? ' data-mini' : ''}`} alt="${escapar(alt)}">`;
function cargarFotos(raiz) { raiz.querySelectorAll('img[data-foto]').forEach((i) => urlFoto(i.dataset.foto, 'mini' in i.dataset).then((u) => { if (u) i.src = u; }).catch(() => {})); }

/* ---------- Navegación ---------- */
const pila = [location.hash];
// Las pantallas de la obra son una sola: de una herramienta a otra no se deja rastro, y Atrás sale de la obra
const enT = (r) => /^(#\/)?(bruto|emplazamiento|limites|reparto|acabados|reforma)\//.test(r);
const ir = (r) => { if (!enT(r) || !enT(location.hash)) location.hash = '#/' + r; else if (location.hash !== '#/' + r) { pila.pop(); location.replace('#/' + r); } };
function atras(padre) { if (enT(padre) && enT(location.hash)) return ir(padre); if (pila[pila.length - 2] === '#/' + padre || (!padre && ['', '#/'].includes(pila[pila.length - 2]))) history.back(); else location.replace('#/' + padre); }
addEventListener('hashchange', () => {
  const h = location.hash; if (pila[pila.length - 2] === h) pila.pop(); else pila.push(h);
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  if (!document.startViewTransition || document.hidden || ($('.rail') && enT(h))) return pintar();
  const t = document.startViewTransition(pintar); t.ready.catch(() => {}); t.finished.catch(() => {});
});
function pintar() {
  const [v = '', p, e] = location.hash.replace(/^#\/?/, '').split('/');
  P = PROYS.find((x) => x.id === p) || null; E = P && P.estancias.find((x) => x.id === e) || null;
  const otra = vista !== v + p + e; vista = v + p + e;
  if (otra) { sel = poniendo = null; zoom = { x: 0, y: 0, s: 1 }; fotoN = 0; paraPDF = ''; deshacer = null; if (Date.now() - horaAviso > 600) $('#aviso').classList.remove('on'); }
  app.className = ''; dib = null;
  const f = { proyecto: P && verProyecto, estancia: E && verEstancia, plano: E && verPlano, obra: E && verPlano, reparto: E && origen(E) && vertices(E) && verPlano, acabados: E && origen(E) && vertices(E) && verAcab, bruto: E && !origen(E) && verBruto, emplazamiento: E && vertices(E) && !origen(E) && verEmpl, limites: E && vertices(E) && !origen(E) && verLim, reforma: E && verReforma, fotos: E && vertices(E) && !origen(E) && verFotos, medir: E && verMedir, pdf: P && verPDF, ajustes: verAjustes }[v];
  if (v && !f) return location.replace('#/');
  (f || verProyectos)(otra); cargarFotos(app);
  if (luego) { const l = luego; luego = null; l(); }
}

/* ---------- Proyectos ---------- */
function hace(t) {
  const d = new Date(t), h = new Date(), dias = Math.round((new Date(h).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  return dias < 1 ? 'Hoy, ' + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : dias === 1 ? 'Ayer' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', ...(d.getFullYear() !== h.getFullYear() && { year: 'numeric' }) });
}
const plano1 = (e) => miniPlano(e, 140, 140) || '';
const cuantas = (n) => n === 1 ? '1 estancia' : `${n} estancias`;
function verProyectos() {
  app.innerHTML = `<div class="sc"><header class="cab"><div class="marca">${LOGO}<button class="ib" aria-label="Ajustes" data-a="ajustes">${ic('gear')}</button></div><h1>Proyectos</h1>
    <label class="bus">${ic('magnifying-glass')}<input id="q" type="search" placeholder="Proyecto, cliente o dirección" aria-label="Buscar" value="${escapar(busca)}"></label><div class="fil" id="fil"></div></header><div class="lis" id="lis"></div></div>
    <div class="pie"><button class="pri" data-a="nuevoProyecto">${ic('plus')}Nuevo proyecto</button></div>`;
  listar();
}
// Con proyectos cambiados y una semana sin copia, se recuerda. «Ahora no» lo calla otra semana
function sinCopia() {
  const l = PROYS.filter((p) => !p.ejemplo && p.estancias.length && p.cambiado > (AJ.copia || 0)), S = 7 * 864e5; if (!l.length) return '';
  if (Date.now() - Math.max(AJ.copia || Math.min(...l.map((p) => p.creado)), AJ.luego || 0) < S) return '';
  return `<div class="cop"><b>${AJ.copia ? `Última copia: ${hace(AJ.copia)}` : 'Aún no hay copia de seguridad'}</b><p>Si se pierde este aparato, se pierden los proyectos. Guarda la copia y súbela a Drive.</p><div class="bots"><button class="pri sec" data-a="copiaLuego">Ahora no</button><button class="pri" data-a="copiaTodo">Guardar copia</button></div></div>`;
}
function listar() {
  $('#fil').innerHTML = ['Todos', ...ESTADOS, 'Archivados'].map((f) => `<button data-a="filtro" data-v="${f}" aria-pressed="${f === filtro}">${f}</button>`).join('');
  const l = PROYS.filter((p) => (filtro === 'Archivados' ? p.archivado : !p.archivado && (filtro === 'Todos' || p.estado === filtro)) && llano([p.nombre, p.cliente, p.direccion].join(' ')).includes(llano(busca.trim()))).sort((a, b) => b.cambiado - a.cambiado);
  $('#lis').innerHTML = (filtro === 'Todos' && !busca.trim() ? sinCopia() : '') + (l.map((p) => {
    const f = p.portada || idsFotos(p)[0], e = p.estancias[0], pl = e && plano1(e);
    return `<button class="pro" data-a="proyecto" data-v="${p.id}">${f || pl ? `<div class="dip ${f && pl ? '' : 'solo'}">${f ? img(f, '') : ''}${pl ? `<div>${pl}</div>` : ''}</div>` : ''}<div class="tx"><h2>${escapar(p.nombre)}</h2><div class="fila"><p>${escapar(p.cliente || 'Sin cliente')}</p><span class="est ${p.estado.slice(0, 2)}">${p.estado}</span></div><div class="fila"><p>${cuantas(p.estancias.length)}</p><p>${hace(p.cambiado)}</p></div></div></button>`;
  }).join('') || `<div class="vacio">${busca.trim() ? '<b>Sin resultados</b>Prueba con otro nombre, cliente o dirección.' : filtro === 'Todos' ? `${LOGO.replace('class="lg"', 'class="gr"').replace('#fff', '#a5b2be')}<b>Aún no hay proyectos</b>Crea el primero con el nombre de la obra.` : 'No hay proyectos en este apartado.'}</div>`);
  cargarFotos($('#lis'));
}
async function editarProyecto(p) {
  const c = (n, t, v, x = '') => `<label class="ca">${t}<input name="${n}" value="${escapar(v || '')}" maxlength="200" autocomplete="off" ${x}></label>`;
  const r = await dialogo(`<h2>${p ? 'Datos del proyecto' : 'Nuevo proyecto'}</h2>${c('nombre', 'Nombre del proyecto', p && p.nombre, 'required autofocus')}${c('cliente', 'Cliente', p && p.cliente)}${c('direccion', 'Dirección', p && p.direccion)}${c('fecha', 'Fecha', p ? p.fecha : hoy(), 'type="date" required')}<div class="bots"><button class="pri sec" value="no" formnovalidate>Cancelar</button>${boton('si', p ? 'Guardar' : 'Crear')}</div>`,
    { listo: (d) => { const n = $('[name=nombre]', d); n.oninput = () => n.setCustomValidity(n.value.trim() ? '' : 'Escribe un nombre'); n.oninput(); } });
  if (!r) return null;
  const d = { nombre: r.d.nombre.trim(), cliente: r.d.cliente.trim(), direccion: r.d.direccion.trim(), fecha: r.d.fecha };
  if (p) return Object.assign(p, d);
  return { id: nuevoId(), ...d, estado: 'Por medir', archivado: false, ejemplo: false, creado: Date.now(), cambiado: Date.now(), portada: null, estancias: [] };
}
function verProyecto() {
  app.innerHTML = `<div class="bar"><button class="ib" data-a="atras" data-v="" aria-label="Volver">${ic('arrow-left')}</button><div></div><button class="ib" data-a="menuProyecto" aria-label="Más opciones">${ic('dots-three-vertical')}</button></div>
    <div class="sc"><div class="res0" style="padding-top:0;padding-bottom:18px"><h1>${escapar(P.nombre)}</h1><p>${[P.cliente, P.direccion, fechaLarga(P.fecha)].filter(Boolean).map(escapar).join('<br>')}</p>
    <div class="seg">${ESTADOS.map((s) => `<button data-a="estado" data-v="${s}" aria-pressed="${s === P.estado}">${s}</button>`).join('')}</div></div>
    <div class="lis">${visibles(P).map((e) => {
    const f = falta(e), m = mediciones(e);
    return `<button class="est1" data-a="estancia" data-v="${e.id}"><div class="mi">${plano1(e)}</div><div><b>${escapar(e.nombre)}</b><small>${m ? (pendientes(e).length ? '≈ ' : '') + m2(m.suelo) + ' m²' : 'Sin plano'}${`, ${e.fotos.length === 1 ? '1 foto' : e.fotos.length + ' fotos'}`}</small><small class="${f.length ? 'pte' : 'ok'}">${f.length ? f.join(', ').replace(/, (\w)/g, (_, c) => ', ' + c.toLowerCase()) : 'Completa'}</small></div>${ic('caret-right')}</button>`;
  }).join('') || '<div class="vacio"><b>Añade la primera estancia</b>Dormitorio, baño, cocina… Cada una lleva sus fotos, sus medidas y su plano.</div>'}</div></div>
    <div class="pie">${P.estancias.length ? `<button class="pri sec" data-a="pdf">${ic('file-pdf')}PDF</button>` : ''}<button class="pri" style="flex:2" data-a="nuevaEstancia">${ic('plus')}Agregar estancia</button></div>`;
}
const FORMAS = { R: ['Rectangular', 'M3 3H37V27H3Z'], D: ['Dibujar con el dedo', 'M3 3H22V12H37V27H26V21H3Z'], I: ['Irregular', 'M6 4L36 2L33 27L3 24Z'] };
async function editarEstancia(e) {
  const T1 = { dormitorio: 'bed', salon: 'couch', cocina: 'cooking-pot', bano: 'bathtub', pasillo: 'path', otro: 'square' }, act = e ? e.forma : 'R';
  const libre = (t) => { const n = TIPOS[t] === 'Otra' ? 'Estancia' : TIPOS[t]; let i = 1, v = n; while (P.estancias.some((x) => x.nombre === v)) v = n + ' ' + ++i; return v; };
  const r = await dialogo(`<h2>${e ? 'Datos de la estancia' : 'Nueva estancia'}</h2><div class="op">${Object.keys(TIPOS).map((t) => `<label><input type="radio" name="tipo" value="${t}" ${t === (e ? e.tipo : 'dormitorio') ? 'checked' : ''}>${ic(T1[t])}${TIPOS[t]}</label>`).join('')}</div>
    <label class="ca">Nombre<input name="nombre" maxlength="80" autocomplete="off" value="${escapar(e ? e.nombre : libre('dormitorio'))}"></label>
    <p style="font-size:15px;margin-top:16px">Forma, vista desde arriba</p><div class="op" style="margin-top:4px">${Object.entries(FORMAS).map(([k, [n, d]]) => `<label style="min-height:70px;font-size:14px"><input type="radio" name="forma" value="${k}" ${k === act ? 'checked' : ''}><svg class="fo" viewBox="0 0 40 30"><path d="${d}"/></svg>${k === act && k === 'D' ? 'Como la dibujaste' : n}</label>`).join('')}</div>
    ${e ? `<label class="ca">Grosor de los muros en el dibujo, en metros<input name="muro" inputmode="decimal" value="${cota(e.muro)}"></label>` : ''}<div class="bots">${boton('no', 'Cancelar', 'sec')}${boton('si', e ? 'Guardar' : 'Agregar')}</div>`,
  { listo: (d) => { let puesto = !!e; const n = $('[name=nombre]', d); n.oninput = () => { puesto = true; }; d.addEventListener('change', (x) => { if (x.target.name === 'tipo' && !puesto) n.value = libre(x.target.value); }); } });
  if (!r) return null;
  const f = r.d.forma, nombre = r.d.nombre.trim() || libre(r.d.tipo);
  const v = f === 'D' && f !== act ? await dibujarForma() : null; if (f === 'D' && f !== act && !v) return null;
  if (!e) return nuevaEstancia(r.d.tipo, nombre, f, v);
  Object.assign(e, { tipo: r.d.tipo, nombre }); const m = aMm(r.d.muro); if (m >= 20 && m <= 1000) e.muro = m; else avisa('El grosor debe estar entre 0,02 y 1 m');
  if (f !== act) cambiarForma(e, f, v);
  return e;
}
// Techo inclinado: se arrastra sobre el plano desde donde empieza hasta donde termina. Devuelve null si es plano y undefined si se cancela
async function marcarTecho() {
  const v = vertices(E); if (!v) { avisa('Antes hay que corregir las medidas de la estancia'); return undefined; }
  const xs = [0, 1].map((k) => v.map((p) => p[k])), o = xs.map((l) => Math.min(...l)), T = xs.map((l, k) => Math.max(...l) - o[k]), k = Math.min(300 / T[0], 250 / T[1]), m = [180 - T[0] * k / 2, 150 - T[1] * k / 2], tapa = `t${Date.now()}`;
  let t = E.techo ? { ...E.techo } : null, n = t ? t.aguas : 1;
  const r = await dialogo(`<h2>Techo de la estancia</h2><div class="op">${[['0', 'Plano', 'M4 9H36M4 9V26M36 9V26'], ['1', 'A 1 agua', 'M4 6L36 16M4 6V26M36 16V26'], ['2', 'A 2 aguas', 'M4 16L20 5L36 16M4 16V26M36 16V26']].map(([x, l, d]) => `<label style="min-height:70px"><input type="radio" name="aguas" value="${x}" ${x === String(t ? n : 1) ? 'checked' : ''}><svg class="fo" viewBox="0 0 40 30"><path d="${d}"/></svg>${l}</label>`).join('')}</div>
    <p class="g" id="tt" role="status" style="margin-top:12px;min-height:2.6em"></p>
    <svg class="lienzo" viewBox="0 0 360 300" aria-label="Plano de la estancia para marcar el techo"><defs><clipPath id="${tapa}"><path d="M${v.map((p) => p.map((c, i) => (c - o[i]) * k + m[i])).join('L')}Z"/></clipPath></defs><path class="tp" d="M${v.map((p) => p.map((c, i) => (c - o[i]) * k + m[i])).join('L')}Z"/><g id="tg" clip-path="url(#${tapa})"></g><g id="tl"></g></svg>
    <div class="bots">${boton('no', 'Cancelar', 'sec')}<button class="pri" value="si" id="tv">Usar</button></div>`, { listo: (d) => {
    const s = $('.lienzo', d), g = $('#tg', d), l = $('#tl', d); let ini = null, lado2 = null;
    const W = () => T[1 - t.eje], tiradores = () => { if (!t || !n) return []; const x = Math.min(t.a, t.b) + Math.abs(t.b - t.a) * .28; return [['d', t.d || 0], ['f', t.f || W()]].map(([c, z]) => { const q = []; q[t.eje] = x * k + m[t.eje]; q[1 - t.eje] = z * k + m[1 - t.eje]; return [c, q]; }); };
    const bruto = (e) => { const b = s.getBoundingClientRect(); return [(e.clientX - b.left) * 360 / b.width, (e.clientY - b.top) * 300 / b.height]; };
    const pt = (e) => { const b = s.getBoundingClientRect(); return [(e.clientX - b.left) * 360 / b.width, (e.clientY - b.top) * 300 / b.height].map((c, i) => Math.max(0, Math.min(T[i], (c - m[i]) / k))); };
    const pega = (x, eje) => { const c = [0, T[eje], ...xs[eje].map((q) => q - o[eje])].sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0]; return Math.abs(c - x) < T[eje] * .12 ? Math.round(c) : Math.round(x / 50) * 50; };
    const pinta = () => {
      $('#tv', d).disabled = n > 0 && !t; s.style.display = n ? '' : 'none'; g.innerHTML = l.innerHTML = '';
      const lado = t && LADO_TECHO[t.eje], donde = (x) => x < 2 ? 'la pared ' + lado[0] : x > T[t.eje] - 2 ? 'la pared ' + lado[1] : 'el punto marcado';
      $('#tt', d).textContent = !n ? 'La misma altura en toda la estancia.' : !t ? (n === 1 ? 'Arrastra el dedo por el plano desde donde empieza a bajar (lo alto) hasta donde termina (lo bajo).' : 'Arrastra el dedo por el plano de un lado bajo al otro. Lo más alto queda en medio.')
        : (n === 1 ? `Baja desde ${donde(t.a)} hasta ${donde(t.b)}. ` : `Sube desde ${donde(t.a)} y baja hasta ${donde(t.b)}. `) + (t.f ? 'El resto es plano.' : 'Si no ocupa todo el ancho, mueve los dos puntos blancos.');
      if (!t || !n) return;
      const e = t.eje, X = (x) => x * k + m[e], linea = (x) => e ? `M${zd} ${X(x)}H${zf}` : `M${X(x)} ${zd}V${zf}`, c = (t.a + t.b) / 2, zd = m[1 - e] + (t.d || 0) * k, zf = m[1 - e] + (t.f || W()) * k, centro = (zd + zf) / 2, P = (x, z) => e ? `${z} ${x}` : `${x} ${z}`;
      const fl = (a, b) => { const u = Math.sign(b - a), i = X(a) + u * 12, f = X(b) - u * 10; return `<path class="tf" d="M${P(i, centro)}L${P(f, centro)}M${P(f - u * 12, centro - 9)}L${P(f, centro)}L${P(f - u * 12, centro + 9)}"/>`; };
      const [z0, z1] = [Math.min(t.a, t.b), Math.max(t.a, t.b)]; g.innerHTML = `<rect class="tz" ${e ? `x="${zd}" width="${zf - zd}" y="${X(z0)}" height="${(z1 - z0) * k}"` : `y="${zd}" height="${zf - zd}" x="${X(z0)}" width="${(z1 - z0) * k}"`}/><path class="ta" d="${linea(t.a)}${linea(t.b)}${n === 2 ? linea(c) : ''}"/>`;
      const eti = (x, v) => { const q = X(x), w = v.length * 9 + 16, cx = e ? centro + 62 : q, cy = e ? q : centro - 40, lx = Math.max(w / 2 + 2, Math.min(358 - w / 2, cx)), ly = Math.max(14, Math.min(286, cy)); return `<rect class="te" x="${lx - w / 2}" y="${ly - 12}" width="${w}" height="24" rx="12"/><text class="tx" x="${lx}" y="${ly + 5}">${v}</text>`; };
      l.innerHTML = n === 1 ? fl(t.a, t.b) + eti(t.a, 'Alto') + eti(t.b, 'Bajo') : fl(c, t.a) + fl(c, t.b) + eti(c, 'Alto') + eti(t.a, 'Bajo') + eti(t.b, 'Bajo');
      l.innerHTML += tiradores().map(([, q]) => `<circle class="tr" cx="${q[0]}" cy="${q[1]}" r="11"/>`).join('');
    };
    d.addEventListener('change', (e) => { if (e.target.name !== 'aguas') return; const x = +e.target.value; if (x && x !== n) t = null; n = x; if (n && !t && E.techo && E.techo.aguas === n) t = { ...E.techo }; pinta(); });
    s.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; s.setPointerCapture(e.pointerId); const q = bruto(e), c = tiradores().map(([x, r]) => [x, Math.hypot(r[0] - q[0], r[1] - q[1])]).sort((a, b) => a[1] - b[1])[0]; lado2 = c && c[1] < 28 ? c[0] : null; ini = pt(e); });
    s.addEventListener('pointermove', (e) => { if (!ini || !e.isPrimary) return; const f = pt(e);
      if (lado2) { // se estrecha o se ensancha la zona
        const o2 = 1 - t.eje, x = pega(f[o2], o2), d0 = t.d || 0, f0 = t.f || W(), min = W() * .12, d1 = lado2 === 'd' ? Math.min(x, f0 - min) : d0, f1 = lado2 === 'f' ? Math.max(x, d0 + min) : f0;
        delete t.d; delete t.f; if (d1 > 0 || f1 < W()) { t.d = Math.round(d1); t.f = Math.round(f1); } return pinta();
      }
      const eje = Math.abs(f[0] - ini[0]) >= Math.abs(f[1] - ini[1]) ? 0 : 1; let a = pega(ini[eje], eje), b = pega(f[eje], eje); if (n === 2 && a > b) [a, b] = [b, a]; t = Math.abs(b - a) >= T[eje] * .15 ? { aguas: n, eje, a, b, ...(t?.eje === eje && t.f ? { d: t.d, f: t.f } : {}) } : null; pinta(); });
    const fin = () => { ini = null; }; s.addEventListener('pointerup', fin); s.addEventListener('pointercancel', fin);
    pinta();
  } });
  return !r ? undefined : n ? t : null;
}
// Croquis a dedo: se dibuja el contorno de una vez y se endereza solo
async function dibujarForma() {
  let v = null;
  const r = await dialogo(`<h2>Dibuja la forma</h2><p class="g" id="dt" role="status">Repasa el contorno con el dedo, visto desde arriba y sin levantarlo. No hace falta que salga recto.</p>
    <svg class="lienzo" viewBox="0 0 360 360" aria-label="Zona para dibujar"><defs><pattern id="cu" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30"/></pattern></defs><rect width="360" height="360" fill="url(#cu)"/><path class="z1"/><path class="z2"/></svg>
    <div class="bots">${boton('no', 'Cancelar', 'sec')}<button class="pri" value="si" id="dv" disabled>Usar</button></div>`, { listo: (d) => {
    const s = $('.lienzo', d), z1 = $('.z1', d), z2 = $('.z2', d); let t = null;
    const pt = (e) => { const b = s.getBoundingClientRect(); return [(e.clientX - b.left) * 360 / b.width, (e.clientY - b.top) * 360 / b.height].map((c) => Math.max(8, Math.min(352, c))); };
    s.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; s.setPointerCapture(e.pointerId); t = [pt(e)]; v = null; $('#dv', d).disabled = true; z2.removeAttribute('d'); z1.setAttribute('d', ''); });
    s.addEventListener('pointermove', (e) => { if (!t || !e.isPrimary) return; const p = pt(e), u = t[t.length - 1]; if (Math.hypot(p[0] - u[0], p[1] - u[1]) < 3) return; t.push(p); z1.setAttribute('d', 'M' + t.join('L')); });
    const fin = (e) => { if (!t || !e.isPrimary) return; v = enderezar(t); t = null; if (v) z2.setAttribute('d', 'M' + v.join('L') + 'Z'); $('#dv', d).disabled = !v; $('#dt', d).textContent = v ? `${v.length} paredes. Si no es así, dibújala otra vez encima.` : 'No se ha entendido. Da la vuelta entera y acaba donde empezaste.'; };
    s.addEventListener('pointerup', fin); s.addEventListener('pointercancel', fin);
  } });
  return r && v;
}

/* ---------- Estancia ---------- */
const campo = (c, n, v, ap, u = 'm') => `<label class="nu ${ap ? 'ap' : ''}">${n}<span><input data-c="${c}" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${v}" aria-label="${n}">${u}</span></label>`;
const nomCampo = (c) => c === 'resto' ? 'El resto' : !E.techo ? CAMPOS[c] : c === 'alto' ? 'Más alto' : c === 'bajo' && E.techo.aguas === 1 ? 'Más bajo' : /^bajo/.test(c) ? 'Lado ' + LADO_TECHO[E.techo.eje][+(c === 'bajo2')].replace('de la izquierda', 'izquierdo').replace('de la derecha', 'derecho') : CAMPOS[c];
const camposBase = () => clavesBase(E).filter((c) => CAMPOS[c]).concat(clavesTecho(E)).map((c) => campo(c, nomCampo(c), E[c] ? cota(E[c]) : '', E.aprox[c]));
const ICM = { tabique: 'square', cama: 'bed', cama1: 'bed', mesilla: 'lamp', armario: 'dresser', mueble: 'dresser', escritorio: 'desk', silla: 'chair', sofa: 'couch', sillon: 'armchair', mesa: 'square', comedor: 'square', redonda: 'circle', alfombra: 'rug', encimera: 'cooking-pot', fregadero: 'cooking-pot', placa: 'oven', nevera: 'snowflake', lavadora: 'washing-machine', isla: 'cooking-pot', ducha: 'shower', banera: 'bathtub', inodoro: 'toilet', bide: 'toilet', lavabo: 'bathtub', radiador: 'columns', pilar: 'columns', viga: 'columns', otro: 'square' };
const nomHueco = nombreHueco, duda = (h, c) => E.aprox[h.id + '.' + c] ? '≈' : '';
function avisosHTML() { return problemas(E).map((p) => `<button class="falta ${p.grave ? 'gra' : ''}" data-a="verAviso" data-v="${p.ref}">${ic('warning')}<span>${escapar(p.texto)}</span></button>`).join(''); }
function medidasHTML() {
  const n = pendientes(E).length;
  return `<button class="pri" data-a="medir" style="width:100%;margin-top:16px">${ic('ruler')}${n ? 'Tomar medidas' : 'Revisar medidas'}${n ? `<span class="n">${n}</span>` : ''}</button><div id="avs">${avisosHTML()}</div>`;
}
function resHTML() {
  const m = mediciones(E), a = pendientes(E).length ? '≈' : '';
  return [['suelo', 'm² suelo'], ['brutas', 'm² pared'], ['netas', 'sin huecos'], ['rodapie', 'm rodapié']].map(([k, n]) => `<span><b>${m ? a + (k === 'rodapie' ? ml(m[k]) : m2(m[k])) : '–'}</b>${n}</span>`).join('') + (E.techo ? `<span class="tt"><b>${m ? a + m2(m.techo) : '–'}</b> m² techo</span>` : '');
}
function verEstancia(otra) {
  if (origen(E)) return location.replace(`#/reforma/${P.id}/${origen(E).id}`); // el plano final se ve dentro de la obra de su estancia
  const y = !otra && $('#fic') ? $('#fic').scrollTop : 0; fotoN = Math.min(fotoN, Math.max(0, E.fotos.length - 1)); const f = E.fotos[fotoN];
  app.innerHTML = `<div class="sc" id="fic"><div class="foto">${f ? `<img data-foto="${f.id}" data-a="visor" alt="${escapar(f.nota || 'Foto de ' + E.nombre)}">` : `<div class="sinf"><p>Haz dos fotos desde esquinas opuestas para que se vean todas las paredes.</p><div><button data-a="camara">${ic('camera')}Hacer foto</button><button data-a="galeria">${ic('image')}Galería</button></div></div>`}
    <button class="ib" style="left:12px" data-a="atras" data-v="proyecto/${P.id}" aria-label="Volver">${ic('arrow-left')}</button><button class="ib" style="right:12px" data-a="menuEstancia" aria-label="Más opciones">${ic('dots-three-vertical')}</button>
    ${f ? `<div class="min">${E.fotos.map((x, i) => `<button data-a="foto" data-v="${i}" aria-pressed="${i === fotoN}" aria-label="Foto ${i + 1}">${img(x.id, '')}</button>`).join('')}<button class="add" data-a="camara" aria-label="Hacer foto">${ic('camera')}</button><button class="add" data-a="galeria" aria-label="Elegir de la galería">${ic('image')}</button></div>` : ''}</div>
    <div class="cu"><h1>${escapar(E.nombre)}</h1><p class="g">${escapar(P.nombre)}</p><div id="med1">${medidasHTML()}</div>
    <h2 class="s" id="s-med">Medidas</h2><div class="md"><div>${camposBase().join('')}</div><button class="pl" data-a="plano" aria-label="Abrir el plano" id="mini"></button></div><div class="res" id="res">${resHTML()}</div><button class="mas" data-a="techo">${ic('house-line')}${E.techo ? `Techo a ${E.techo.aguas} agua${E.techo.aguas === 2 ? 's' : ''}: cambiar` : 'Techo inclinado'}</button>
    <h2 class="s">Puertas y ventanas</h2>${E.huecos.map((h) => { const p = paredes(E)[h.pared]; return `<button class="it" data-a="abrirEn" data-v="${h.id}">${ic(h.tipo === 'puerta' ? 'door' : 'grid-four')}<div><b>${nomHueco(h)}</b><small>${p ? p.nombre : 'Sin pared'}, a ${duda(h, 'dist')}${cota(h.dist)} m de la esquina${h.tipo === 'ventana' ? `. Antepecho ${duda(h, 'antepecho')}${cota(piesHueco(h))} m` : ''}</small></div><em>${duda(h, 'ancho') || duda(h, 'alto')}${cota(h.ancho)} × ${cota(h.alto)}</em></button>`; }).join('')}<div class="fila"><button class="mas" data-a="ponerHueco" data-v="puerta">${ic('plus')}Puerta</button><button class="mas" data-a="ponerHueco" data-v="ventana">${ic('plus')}Ventana</button></div>
    <h2 class="s" id="s-mue">Muebles</h2><button class="pri${E.muebles.length ? ' sec' : ''}" style="width:100%;margin:4px 0 6px" data-a="fotos">${ic('camera')}Colocar mobiliario con IA</button>${E.muebles.map((m) => `<button class="it" data-a="abrirEn" data-v="${m.id}">${ic(ICM[m.tipo])}<div><b>${escapar(m.nombre)}</b><small>${cota(m.w)} × ${cota(m.d)}</small></div><em class="${m.nuevo ? 'nv' : ''}">${m.nuevo ? 'Nuevo' : ''}</em></button>`).join('')}<button class="mas" data-a="catalogo">${ic('plus')}Añadir mueble</button>
    <h2 class="s">Luces, enchufes y agua</h2>${recuento(obraEnOrden(E)).map((q) => `<div class="it" style="min-height:52px"><div>${escapar(q.nombre)}</div><em>${q.n}</em></div>`).join('') || '<p class="g">Marca los que ya hay en la casa. Los de cada sanitario salen solos.</p>'}<button class="mas" data-a="puntos">${ic('lightbulb')}${obraDe(E).length ? 'Verlos en el plano' : 'Ponerlos en el plano'}</button>
    <h2 class="s" id="s-obr">Obra</h2>${obraHTML()}
    <h2 class="s">Notas</h2><textarea id="nota" maxlength="5000" placeholder="Enchufes, acabados, lo que haya que recordar" aria-label="Notas">${escapar(E.nota)}</textarea></div></div>
    <nav class="pasos"><button class="${f ? 'he' : ''}" data-a="paso" data-v="fic" aria-current="true">${ic('camera')}Fotos</button><button class="${pendientes(E).length ? '' : 'he'}" data-a="paso" data-v="s-med">${ic('ruler')}Medidas</button><button class="${E.muebles.length ? 'he' : ''}" data-a="paso" data-v="s-mue">${ic('armchair')}Muebles</button><button data-a="plano">${ic('blueprint')}Plano</button><button class="${aparte(E) && conReforma(E) ? 'he' : ''}" data-a="aObra">${ic('hammer')}Obra</button></nav>`;
  $('#mini').innerHTML = miniPlano(E, 160, 200); $('#fic').scrollTop = y; cargarFotos(app);
}
// Lo que va a cambiar en esta estancia, con su plano final
function obraHTML() {
  const f = finalesDe(P, E), n = f.length && conReforma(E) ? faltanTodas(P, E, [NOSE]).length : 0;
  return f.length ? `<button class="est1" style="background:var(--f)" data-a="aObra"><div class="mi">${plano1(f[0])}</div><div><b>Cómo va a quedar</b><small class="${n ? 'pte' : ''}">${!conReforma(E) ? 'Sin empezar' : n ? `Queda${n === 1 ? ' 1 pregunta' : `n ${n} preguntas`}` : 'Todo contestado'}</small></div>${ic('caret-right')}</button>` : `<p class="g">Cuando esté puesto lo que hay ahora, di qué se mueve, qué se quita y qué se pone.</p><button class="mas" data-a="aObra">${ic('hammer')}Decir qué se cambia</button>`;
}
async function meterFotos(lista, esq) {
  const e = E, p = P, arch = [...lista]; let n = 0, mal = 0;
  if (!arch.length) return;
  avisa(arch.length > 1 ? `Guardando ${arch.length} fotos…` : 'Guardando la foto…');
  for (const a of arch) { try { const id = await guardarFoto(a); if (esq) e.fotos.forEach((f) => { if (f.esq === esq) delete f.esq; }); e.fotos.push({ id, nota: '', ...(esq && { esq }) }); n++; await guardar(p); } catch (x) { if (x.name === 'QuotaExceededError') { falloGuardar(x); break; } console.error(x); mal++; } }
  if (n) fotoN = e.fotos.length - 1;
  if (E === e) pintar();
  if (mal) avisa(mal === 1 ? 'Una imagen no se ha podido leer' : `${mal} imágenes no se han podido leer`); else if (n && !esq) avisa(n > 1 ? 'Fotos guardadas' : 'Foto guardada');
}
function pedirFotos(camara, esq) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.id = 'fotos-in'; i.hidden = true; if (camara) i.capture = 'environment'; else i.multiple = !esq; i.onchange = () => { meterFotos(i.files, esq); i.remove(); }; i.oncancel = () => i.remove(); document.body.append(i); i.click(); }
/* ---------- Colocar mobiliario con IA ---------- */
let esqF = null, mandado = ''; // la esquina que se está repitiendo
const fotoDe = (q) => E.fotos.find((f) => f.esq === q.letra);
function croquisFotos(pts, act) {
  const k = .1, d = dibujar(E, { k, letra: 1, cotas: false }), c = d.caja, m = 6, W = c[2] - c[0] + 2 * m, H = c[3] - c[1] + 2 * m, u = Math.max(W, H * 1.1) / 24;
  return `<svg viewBox="${c[0] - m} ${c[1] - m} ${W} ${H}" role="img" aria-label="Desde dónde hacer cada foto"><g class="dib">${aSVG(d.t, 4)}</g>${pts.map((q) => {
    const [x, y] = q.pt.map((z) => z * k), a = Math.atan2(...miraFoto(E, q).reverse()), l = u * 6, p = (g) => `${x + Math.cos(a + g) * l} ${y + Math.sin(a + g) * l}`, on = q === act, he = fotoDe(q);
    return `${on ? `<path class="vis" d="M${x} ${y}L${p(-.6)}A${l} ${l} 0 0 1 ${p(.6)}Z"/>` : ''}<circle class="${on ? 'pf on' : he ? 'pf he' : 'pf'}" cx="${x}" cy="${y}" r="${u * 1.35}"/><text class="pf" x="${x}" y="${y + u * .55}" font-size="${u * 1.55}" text-anchor="middle">${q.letra}</text>`; }).join('')}</svg>`;
}
function verFotos(otra) {
  if (otra) esqF = null;
  const pts = puntosFoto(E), n = pts.length, q = pts.find((x) => x.letra === esqF) || pts.find((x) => !fotoDe(x)), i = pts.indexOf(q), he = pts.filter(fotoDe).length;
  app.innerHTML = `<div class="bar"><button class="ib" data-a="atras" data-v="estancia/${P.id}/${E.id}" aria-label="Volver">${ic('arrow-left')}</button><div><b>Colocar mobiliario con IA</b><small>${escapar(E.nombre)}</small></div></div><div class="di">${croquisFotos(pts, q)}</div>
    <div class="pre"><div class="prg"><i style="width:${he / n * 100}%"></i></div>${q ? `<h1>Foto esquina ${q.letra}</h1><p class="g">Ponte en el punto ${q.letra} y apunta hacia la zona amarilla. Que salga desde el suelo hasta el techo.${i ? '' : !E.huecos.length ? ' Si antes pones la puerta y la ventana, saldrá mejor colocado.' : E.aprox.largo || E.aprox.ancho ? ' Si antes tomas las medidas, saldrá mejor colocado.' : ''}</p>`
    : `<h1>Fotos listas</h1><div class="esqs">${pts.map((x) => `<button data-a="fRepite" data-v="${x.letra}" aria-label="Repetir la foto ${x.letra}">${img(fotoDe(x).id, 'Foto ' + x.letra)}<b>${x.letra}</b></button>`).join('')}</div><p class="g">1. Mándalas a Claude o ChatGPT y pulsa enviar.<br>2. Copia su respuesta, vuelve aquí y pégala.</p>`}</div>
    <div class="pie2">${q ? `<button class="pri sec" data-a="fGaleria" data-v="${q.letra}">${ic('image')}Galería</button><button class="pri" data-a="fCamara" data-v="${q.letra}">${ic('camera')}Hacer foto</button>` : `<button class="pri${mandado === E.id ? ' sec' : ''}" data-a="fManda">${ic('share-network')}Mandar fotos</button><button class="pri${mandado === E.id ? '' : ' sec'}" data-a="fPega">${ic('check')}Pegar respuesta</button>`}</div>`;
}
// La letra va dentro de la foto: al compartir pueden cambiar de orden y perder el nombre
async function conLetra(blob, letra) {
  const i = await createImageBitmap(blob), f = Math.min(1, 2000 / Math.max(i.width, i.height)), c = await lienzo(i, Math.round(i.width * f), Math.round(i.height * f)), x = c.getContext('2d'), r = Math.min(c.width, c.height) * .055; i.close();
  x.beginPath(); x.arc(r * 1.5, c.height - r * 1.5, r, 0, 7); x.fillStyle = '#f2a922'; x.fill(); x.lineWidth = r * .1; x.strokeStyle = x.fillStyle = '#1a2129'; x.stroke();
  x.font = `700 ${r * 1.3}px Archivo`; x.textAlign = 'center'; x.fillText(letra, r * 1.5, c.height - r * 1.05); return aBlob(c, 'image/jpeg', .86);
}
async function mandaFotos() {
  avisa('Preparando las fotos…');
  const e = E, vuelve = () => { mandado = e.id; if (E === e) { verFotos(); cargarFotos(app); } }, l = puntosFoto(e).map((q) => ({ ...q, f: fotoDe(q) })).filter((q) => q.f), t = instrucciones(e, l);
  const copiado = navigator.clipboard ? navigator.clipboard.writeText(t).then(() => 1, () => 0) : 0, files = await Promise.all(l.map(async (q) => new File([await conLetra((await leer('fotos', q.f.id)).blob, q.letra)], `esquina-${q.letra}.jpg`, { type: 'image/jpeg' })));
  if (navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files, text: t }); return vuelve(); } catch (x) { if (x.name === 'AbortError') return aMano(files, await copiado, t); console.error(x); } }
  vuelve(); aMano(files, await copiado, t);
}
// Si la app no sale al compartir: se guardan las fotos y se adjuntan allí
async function aMano(files, copiado, t) {
  const r = await dialogo(`<h2>¿No sale Claude o ChatGPT?</h2><p>Guarda las fotos en el móvil, abre Claude o ChatGPT, adjúntalas y pega las instrucciones.${copiado ? ' Ya están copiadas.' : ''}</p><div class="bots col"><button class="pri" value="si">${ic('download-simple')}Guardar las fotos</button><button class="pri sec" type="button" id="cop">${ic('copy')}Copiar las instrucciones</button><button class="pri sec" value="no">Cerrar</button></div>`,
    { listo: (d) => { $('#cop', d).onclick = () => navigator.clipboard.writeText(t).then(() => avisa('Instrucciones copiadas'), () => avisa('No se han podido copiar')); } });
  if (r) files.forEach((f, i) => setTimeout(() => descargar(f, f.name), i * 400));
}
async function pegaFotos() {
  let t = ''; try { t = await navigator.clipboard.readText(); } catch (x) { t = null; }
  if (t === null) { // sin permiso para leer lo copiado, se pega a mano
    const r = await dialogo(`<h2>Pega la respuesta</h2><p>Mantén pulsado el recuadro y elige Pegar.</p><textarea name="t" class="pega" aria-label="Respuesta"></textarea><div class="bots">${boton('no', 'Cancelar', 'sec')}${boton('si', 'Seguir')}</div>`); if (!r) return; t = r.d.t;
  }
  let l; try { l = leerRespuesta(t); } catch (x) { return avisa(x.message); }
  if (l.id !== E.id) return avisa('Esa respuesta es de otra estancia');
  const { muebles, obra } = colocarFotos(E, l.cosas), todo = muebles.concat(obra); if (!todo.length) return avisa('No ha visto nada que poner');
  const e = E, hay = e.muebles.concat(obraDe(e)).filter(seVe).length, fila = (o, x) => `<label class="int"><span>${escapar(o.nombre)}<small>${x}</small></span><input type="checkbox" name="${o.id}" checked></label>`;
  const r = await dialogo(`<h2>¿Está todo bien?</h2><p>Quita la marca a lo que no esté. El sitio y el tamaño son a ojo: después se corrigen en el plano.</p>${muebles.map((m) => fila(m, `${cota(m.w)} × ${cota(m.d)}`)).join('')}${obra.map((o) => fila(o, enPared(o) ? `${paredes(e)[o.pared].nombre}, a ${cota(o.alto)} del suelo` : o.w ? `${cota(o.w)} de largo` : 'En el ' + OBRA[o.tipo][3])).join('')}
    ${hay ? `<label class="int cam"><span>Quitar antes lo que ya había puesto<small>${hay} ${hay === 1 ? 'cosa' : 'cosas'}</small></span><input type="checkbox" name="cambia" checked></label>` : ''}<div class="bots">${boton('no', 'Cancelar', 'sec')}${boton('si', 'Ponerlo')}</div>`);
  if (!r || E !== e) return;
  const va = (o) => r.d[o.id], n = todo.filter(va).length; if (!n) return avisa('No has dejado nada marcado');
  recuerda(); const d = deshacer;
  if (r.d.cambia) { e.muebles = e.muebles.filter((o) => !seVe(o)); e.obra = obraDe(e).filter((o) => !seVe(o)); }
  e.muebles = e.muebles.concat(muebles.filter(va)); e.obra = obraDe(e).concat(obra.filter(va)); guardar();
  luego = () => { deshacer = d; hoja(); avisa(`${n} ${n === 1 ? 'cosa puesta' : 'cosas puestas'}. Arrastra lo que no cuadre`, 'Deshacer', recupera); };
  pila.pop(); location.replace(`#/plano/${P.id}/${e.id}`);
}
async function visor() {
  const f = E.fotos[fotoN];
  const r = await dialogo(`<div class="fila"><button class="ib" value="ok" aria-label="Cerrar">${ic('x')}</button><span><button class="ib" style="display:inline-grid" value="portada" aria-label="Usar como portada">${ic('star')}</button><button class="ib" style="display:inline-grid" value="borrar" aria-label="Borrar foto">${ic('trash')}</button></span></div>${img(f.id, f.nota || 'Foto', false)}<textarea name="nota" maxlength="1000" placeholder="Nota de la foto" aria-label="Nota de la foto">${escapar(f.nota)}</textarea>`,
    { clase: 'visor', listo: (d) => { $('textarea', d).oninput = (x) => { f.nota = x.target.value; guardar(); }; } });
  const v = r && r.v;
  if (v === 'portada') { P.portada = f.id; await guardar(); avisa('Portada cambiada'); }
  if (v === 'borrar' && await confirma('¿Borrar esta foto?', 'No se puede recuperar.', 'Borrar')) { E.fotos.splice(fotoN, 1); if (P.portada === f.id) P.portada = null; await guardar(); borrarFotos([f.id]).catch(falloGuardar); }
  if (E) pintar();
}

/* ---------- Plano ---------- */
// La estancia de ahora a la que pertenece un plano final
const origen = (e) => esFinal(e) ? deAhora(P, e)[0] : null;
let vuelta = null; // la pregunta de la que se viene, para volver a ella
const enObra = () => location.hash.startsWith('#/obra/');
const enRep = () => location.hash.startsWith('#/reparto/'), esObra = (x) => obraDe(E).includes(x);
const elegido = () => enRep() ? [...obraDe(E), ...E.muebles, ...E.huecos].find((x) => x.id === sel) || null : enObra() ? obraDe(E).find((o) => o.id === sel) || null : E.muebles.find((m) => m.id === sel) || E.huecos.find((h) => h.id === sel) || null, esMueble = (x) => x && 'rot' in x;
function verPlano() {
  if (!elegido()) sel = null; if (enObra() || enRep()) capas.muebles = true; if (enRep()) return verReparto();
  app.innerHTML = `<div class="bar"><button class="ib" data-a="atras" data-v="${origen(E) ? `reforma/${P.id}/${origen(E).id}` : `estancia/${P.id}/${E.id}`}" aria-label="Volver">${ic('arrow-left')}</button><div><b>${escapar(E.nombre)}</b><small>${esFinal(E) ? 'Cómo va a quedar' : 'Cómo está ahora'}</small></div><button class="pri" style="min-height:48px;flex:none;font-size:16px;padding:0 16px" data-a="pdf">${ic('file-pdf')}PDF</button></div>
    <div class="li" id="li"><svg class="pp dib" id="pp"></svg><div id="enc"></div></div><div class="hoja2" id="hj"></div>`;
  arrancaPlano();
}
// Con ratón: la rueda acerca el plano hacia donde está la flecha
function rueda(li) {
  li.addEventListener('wheel', (e) => { e.preventDefault(); const r = li.getBoundingClientRect(), s = Math.max(.6, Math.min(8, zoom.s * Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0015)))), q = s / zoom.s, x = e.clientX - r.left, y = e.clientY - r.top; zoom.x = x - (x - zoom.x) * q; zoom.y = y - (y - zoom.y) * q; zoom.s = s; mueve(); }, { passive: false });
}
const arrancaPlano = () => { hoja(); dibujaPlano(); gestos($('#li')); rueda($('#li')); new ResizeObserver(() => { if ($('#li')) dibujaPlano(); }).observe($('#li')); };
const guiaLuz = () => poniendo && (poniendo.une || poniendo.luces) ? `<div class="guia"><span>${poniendo.une ? 'Toca el interruptor que la enciende' : 'Toca las luces que enciende este interruptor'}</span><button data-a="cancelaPoner">${poniendo.une ? 'Cancelar' : 'Listo'}</button></div>` : '';
const guiaPon = () => { const ob = poniendo.obra && OBRA[poniendo.obra]; return `<div class="guia"><span>${poniendo.trae ? `${poniendo.trae[2]}: toca dónde va` : poniendo.mueble ? `${escapar(poniendo.mueble.nombre)}: toca dónde va` : poniendo.h ? `Toca la pared donde va la ${poniendo.tipo}` : !ob ? `Toca la pared donde está la ${poniendo.tipo}` : `${escapar(ob[1])}: ${{ pared: 'toca la pared donde va', linea: 'arrastra de un extremo al otro' }[ob[3]] || 'toca el sitio en el plano'}`}</span><button data-a="cancelaPoner">Cancelar</button></div>`; };
function encima() {
  if (enRep()) return repEncima();
  const p = enObra() ? problemas(E).filter((x) => x.grave).concat(avisosObra(E)) : problemas(E), a = p.find((x) => x.grave) || p[0];
  $('#enc').innerHTML = guiaLuz() || (poniendo ? guiaPon()
    : `<button class="ib enc" data-a="encajar" aria-label="Encajar plano">${ic('corners-out')}</button><div class="cap"><button data-a="capa" data-v="cotas" aria-pressed="${capas.cotas}">${ic('arrows-horizontal')}Cotas</button><button data-a="capa" data-v="muebles" aria-pressed="${capas.muebles}">${ic('armchair')}Muebles</button></div>${a ? `<div class="avp"><button class="${a.grave ? 'gra' : ''}" data-a="verAviso" data-v="${a.ref}">${ic('warning')}<span>${escapar(a.texto)}${p.length > 1 ? ` (y ${p.length - 1} más)` : ''}</span></button></div>` : ''}`);
}
function dibujaPlano() {
  const li = $('#li'), w = li.clientWidth, h = li.clientHeight, v = vertices(E), o = { letra: 14, ...capas, nombres: !enObra(), obra: enObra(), ...(enRep() ? { obra: true, todo: true, nombres: false, cotas: capasR.cotas } : {}), sel, antes: esFinal(E) && antesDe(P, E) };
  if (!w) return; encima();
  if (!v) { $('#pp').innerHTML = ''; dib = null; return; }
  const an = Math.max(...v.map((p) => p[0])) - Math.min(...v.map((p) => p[0])), al = Math.max(...v.map((p) => p[1])) - Math.min(...v.map((p) => p[1])), W = w - 20, H = h - 66 - (enRep() ? 0 : h > 420 ? 84 : 34); // abajo se deja sitio para los avisos
  const rp = enRep() && cajaT();
  let d, k = Math.max(.002, Math.min((W - 90) / an, (H - 90) / al));
  for (let i = 0; i < 4; i++) { d = dibujar(E, { k, ...o }); k = Math.max(.002, Math.min((W - (d.caja[2] - d.caja[0] - an * k)) / an, (H - (d.caja[3] - d.caja[1] - al * k)) / al)); }
  if (rp) k = Math.min(W / (rp[2] - rp[0] + 2 * E.muro + 200), H / (rp[3] - rp[1] + 2 * E.muro + 200), k);
  d = dibujar(E, { k, ...o }); if (rp) d.caja = [Math.min(d.caja[0], rp[0] * k - 16), Math.min(d.caja[1], rp[1] * k - 16), Math.max(d.caja[2], rp[2] * k + 16), Math.max(d.caja[3], rp[3] * k + 16)];
  let x = 10 + (W - d.caja[2] + d.caja[0]) / 2 - d.caja[0], y = 62 + (H - d.caja[3] + d.caja[1]) / 2 - d.caja[1];
  if (rp && !capasR.cotas) { [k, x, y] = encajaT(rp, margenT(), li); d = dibujar(E, { k, ...o }); }
  // Zonas para tocar con el dedo, más grandes que el dibujo; lo pequeño queda encima
  let z = ''; const ps = paredes(E);
  if (enRep()) z = repZonas(ps, d.sitios, k);
  else if (enObra()) { z = poniendo && poniendo.obra ? OBRA[poniendo.obra][3] === 'pared' ? ps.map((p) => `<path class="pone" stroke-width="16" d="M${p.p.map((c) => c * k)}L${p.q.map((c) => c * k)}"/>`).join('') : '' : d.sitios.map((q) => [q, Math.max(q.w, 44), Math.max(q.h, 44)]).sort((a, b) => b[1] * b[2] - a[1] * a[2]).map(([q, g, f]) => `<rect class="toca" data-m="${q.id}" x="${q.x - g / 2}" y="${q.y - f / 2}" width="${g}" height="${f}"/>`).join(''); }
  else if (poniendo) z = poniendo.mueble ? '' : ps.map((p) => `<path class="pone" stroke-width="16" d="M${p.p.map((c) => c * k)}L${p.q.map((c) => c * k)}"/>`).join('');
  else {
    if (capas.muebles) z = E.muebles.slice().sort((a, b) => b.w * b.d - a.w * a.d).map((m) => { const b = cajaMueble(m), g = Math.max(b.w * k, 44), f = Math.max(b.d * k, 44); return `<rect class="toca" data-m="${m.id}" x="${m.x * k - g / 2}" y="${m.y * k - f / 2}" width="${g}" height="${f}"/>`; }).join('');
    if (E.forma === 'D') z = ps.map((p) => `<path class="toca" data-l="l${p.i}" stroke-width="30" d="M${p.p.map((c, i) => c * k + p.n[i] * 14)}L${p.q.map((c, i) => c * k + p.n[i] * 14)}"/>`).join('') + z;
    z += E.huecos.map((q) => { const p = ps[q.pared]; if (!p) return ''; const u = (a) => [(p.p[0] + p.d[0] * a) * k + p.n[0] * 10, (p.p[1] + p.d[1] * a) * k + p.n[1] * 10]; return `${q.id === sel ? `<path stroke="#f2a922" stroke-width="7" d="M${u(q.dist)}L${u(q.dist + q.ancho)}"/>` : ''}<path class="toca" data-h="${q.id}" stroke-width="40" d="M${u(q.dist)}L${u(q.dist + q.ancho)}"/>`; }).join('');
  }
  $('#pp').innerHTML = `<g transform="translate(${x} ${y})">${rp ? aSVG(d.t.slice(0, 1), 5) + repSuelo(v, k) + aSVG(d.t.slice(1), 5) + fondoT(k) + repEncimaSVG(k) : aSVG(d.t, 5) + (enObra() && esFinal(E) ? hilosSVG(k) : '')}${z}</g>`; dib = { k, x, y }; mueve();
}
const mueve = () => { $('#pp').style.transform = `translate(${zoom.x}px,${zoom.y}px) scale(${zoom.s})`; };
// Las dos partes del plano: lo que se ve de la estancia y sus instalaciones
const vistas = () => `<div class="seg" style="margin:0 0 12px">${[['plano', 'Muebles y puertas'], ['obra', 'Luz y agua']].map(([v, t]) => `<button data-a="vistaDe" data-v="${v}" aria-pressed="${enObra() === (v === 'obra')}">${t}</button>`).join('')}</div>`;
const LEYENDA = 'En gris, lo que ya está. En color, lo que cambia. Toca algo para moverlo.', LISTO = () => `<button class="pri" style="width:100%;margin-top:12px" data-a="reforma">${ic('check')}Listo</button>`;
const claseDe = (x) => E.muebles.includes(x) ? 'muebles' : E.huecos.includes(x) ? 'huecos' : 'obra';
// En el plano final: la cosa de ahora de la que sale esta, si la hay, y qué le pasa
function deDonde(x) { const k = claseDe(x); for (const e of esFinal(E) ? deAhora(P, E) : []) { const y = listaDe(e, k).find((q) => q.id === x.id); if (y) return { e, k, x: y, d: queSera(e, k, y) }; } return null; }
const estadoHTML = (x) => { if (!esFinal(E)) return ''; const o = deDonde(x); return (enRep() || esObra(x) ? repDato(x) : '') + (o ? `<button class="qp" data-a="quePasa">${CORTO[o.d]}${ic('caret-right')}</button>` : enRep() ? '' : '<span class="qp">Es nuevo</span>'); }, CORTO = { queda: 'Ya está ahí', mueve: 'Se cambia de sitio', cambia: 'Se cambia por otro', quita: 'Se quita', nuevo: 'Es nuevo' };
function hoja() {
  const x = elegido(); if (poniendo) { $('#hj').innerHTML = `<p class="g" style="font-size:16px">${esFinal(E) ? 'En gris, lo que hay ahora. ' : ''}${ANCHO.matches && matchMedia('(hover:hover)').matches ? 'Con la rueda del ratón' : 'Con dos dedos'} se acerca el plano.</p>`; return; } // mientras se coloca algo, todo el sitio es para el plano
  if (enRep()) { if (!x) return repHoja(); if (esObra(x)) return hojaObra(x); }
  if (enObra()) return hojaObra(x);
  if (!x) {
    const n = pendientes(E).length;
    $('#hj').innerHTML = `${vistas()}${fijo(E) ? `<p class="g" style="font-size:15px;margin-bottom:4px">${LEYENDA}</p>` : ''}<div class="tri">${fijo(E) ? '' : camposBase().join('')}${E.forma === 'D' && !fijo(E) ? '<p class="g pista">Toca una pared en el plano para cambiar su medida</p>' : ''}</div>${fijo(E) ? '' : `<div class="res" id="res">${resHTML()}</div>`}<div class="acc"><button data-a="ponerHueco" data-v="puerta">${ic('door')}Puerta</button><button data-a="ponerHueco" data-v="ventana">${ic('grid-four')}Ventana</button><button data-a="catalogo">${ic('armchair')}Mueble</button>${fijo(E) ? `<button data-a="forma">${ic('path')}Otra forma</button>` : `<button class="pr" data-a="medir">${ic('ruler')}Medir${n ? `<span class="n">${n}</span>` : ''}</button>`}</div>${esFinal(E) ? LISTO() : ''}`; return;
  }
  const cab = (t, d) => `<div class="fila" style="margin-bottom:8px"><b style="font-size:19px;font-weight:660;line-height:1.2">${escapar(t)} <span class="g" style="font-weight:500" id="tam">${d}</span></b><button style="height:48px;color:var(--p);font-weight:660;padding:0 4px" data-a="hecho">Hecho</button></div>${estadoHTML(x)}`;
  if (esMueble(x)) {
    const d = distancias(E, x);
    $('#hj').innerHTML = cab(x.nombre, `${cota(x.w)} × ${cota(x.d)}`) + `<p class="g" style="font-size:14px;margin-bottom:4px">Distancia a la pared, en metros</p><div class="cua">${[['izquierda', 'Izquierda'], ['derecha', 'Derecha'], ['arriba', 'Arriba'], ['abajo', 'Abajo']].map(([l, n]) => campo('d.' + l, n, cota(d[l]), 0, '')).join('')}</div>
      <div class="acc"><button data-a="girar">${ic('arrow-clockwise')}Girar</button><button data-a="pegar">${ic('align-left')}Pegar</button><button data-a="editarMueble">${ic('pencil-simple')}Editar</button><button class="bo" data-a="quitar">${ic('trash')}Quitar</button></div>`;
  } else {
    const p = paredes(E)[x.pared], c = (k, n) => campo('h.' + k, n, cota(x[k]), E.aprox[x.id + '.' + k], x.tipo === 'ventana' ? '' : 'm');
    $('#hj').innerHTML = cab(nomHueco(x), p ? p.nombre.toLowerCase() : 'sin pared') + (x.tipo === 'ventana' ? `<div class="cua">${c('dist', 'Esquina')}${c('ancho', 'Ancho')}${c('antepecho', 'Antepecho')}${c('alto', 'Alto')}</div>` : `<div class="tri">${c('dist', 'De la esquina')}${c('ancho', 'Ancho')}${c('alto', 'Alto')}</div>`) + `<p class="g" style="font-size:14px;margin-top:6px">Desde la esquina izquierda, mirando la pared desde dentro${x.tipo === 'ventana' ? '. Antepecho: del suelo al hueco' : ''}</p>
      <div class="acc" style="grid-template-columns:repeat(${x.tipo === 'puerta' ? 3 : 2},1fr)">${x.tipo === 'puerta' ? `<button data-a="abre">${ic('swap')}${{ corredera: 'Corredera', abierto: 'Sin hoja' }[x.abre] || 'Cambiar giro'}</button>` : ''}<button data-a="moverPared">${ic('square')}Otra pared</button><button class="bo" data-a="quitar">${ic('trash')}Quitar</button></div>${x.tipo === 'puerta' && !abierto(x) && ['queda', 'cambia'].includes(deDonde(x)?.d) ? intA('puerta', deDonde(x).d === 'cambia', 'Se cambia por una nueva', 'Con su premarco') : ''}`; $('[data-ai=puerta]')?.addEventListener('change', (e) => { const o = deDonde(x); if (!o) return; recuerda(); ponDestino(P, o.e, o.k, o.x, e.target.checked ? 'cambia' : 'queda'); guardar(); hoja(); dibujaPlano(); });
  }
}
const valorObra = (x, b) => b === 'der' ? Math.round((paredes(E)[x.pared]?.largo || 0) - x.dist - x.w) : b === 'izq' ? x.dist : x[b];
function hojaObra(x) {
  if (!x) {
    const n = pendientes(E).length, l = recuento(conMeca(E, obraEnOrden(E)));
    $('#hj').innerHTML = `${vistas()}${n && !fijo(E) ? `<button class="falta" data-a="medir" style="margin:0 0 12px">${ic('ruler')}<span>${n === 1 ? 'Falta 1 medida' : `Faltan ${n} medidas`} de la estancia. Tómalas antes para que cada cosa caiga en su sitio</span></button>` : ''}
      ${l.length ? `<div class="rec">${l.map((q) => `<span><b>${q.n}</b> ${escapar(q.nombre)}${q.w ? `, ${cota(q.w)} m` : ''}${esFinal(E) && q.o.nuevo ? ' (nuevo)' : ''}</span>`).join('')}</div><p class="g" style="font-size:15px;margin-top:8px">${esFinal(E) ? LEYENDA : 'Toca un elemento para moverlo o cambiarlo'}</p>` : `<p class="g">${esFinal(E) ? 'Añade lo nuevo y colócalo sobre el plano.' : 'Marca lo que ya hay: cada luz, interruptor, enchufe y toma, en su sitio.'}</p>`}
      <div class="acc">${Object.entries(GRUPOS_OBRA).map(([g, [t, i]]) => `<button data-a="catalogoObra" data-v="${g}">${ic(i)}${t}</button>`).join('')}</div>${esFinal(E) ? LISTO() : ''}`; return;
  }
  const d = !enPared(x) && distancias(E, x), linea = OBRA[x.tipo][3] === 'linea', p = paredes(E)[x.pared], c = (b, n) => campo('o.' + b, n, cota(valorObra(x, b)), 0, enPared(x) && !x.w ? 'm' : '');
  const bt = (a, i, t, cl = '') => `<button class="${cl}" data-a="${a}">${ic(i)}${t}</button>`;
  $('#hj').innerHTML = `<div class="fila" style="margin-bottom:8px"><b style="font-size:19px;font-weight:660;line-height:1.2">${escapar(x.nombre)} <span class="g" style="font-weight:500" id="tam">${enPared(x) ? p ? p.nombre.toLowerCase() : 'sin pared' : { techo: 'en el techo', suelo: 'en el suelo' }[OBRA[x.tipo][3]] || ''}${x.mueble ? `, de: ${escapar(E.muebles.find((m) => m.id === x.mueble)?.nombre.toLowerCase() || '')}` : ''}</span></b><button style="height:48px;color:var(--p);font-weight:660;padding:0 4px" data-a="hecho">Hecho</button></div>${estadoHTML(x)}
    ${enPared(x) ? `<div class="${x.w ? 'cua' : 'tri'}">${c('izq', x.w ? 'Izquierda' : 'De la izquierda')}${c('der', x.w ? 'Derecha' : 'De la derecha')}${x.w ? c('w', 'Ancho') : ''}${c('alto', x.w ? 'Altura' : 'Del suelo')}</div><p class="g" style="font-size:14px;margin-top:6px">Mirando la pared desde dentro${x.w ? '; altura, a su borde de abajo' : ''}</p>`
      : `<p class="g" style="font-size:14px;margin-bottom:4px">${linea ? 'Distancia a la pared y largo' : 'Distancia a la pared'}, en metros</p><div class="cua">${(!linea ? ['izquierda', 'derecha', 'arriba', 'abajo'] : x.rot % 180 ? ['arriba', '', 'izquierda', 'derecha'] : ['izquierda', '', 'arriba', 'abajo']).map((l) => l ? campo('d.' + l, l[0].toUpperCase() + l.slice(1), cota(d[l]), 0, '') : c('w', 'Largo')).join('')}</div>`}
    <div class="acc" style="grid-template-columns:repeat(${linea || ['foco', 'punto'].includes(x.tipo) ? 4 : 3},1fr)">${bt('otraObra', 'plus', 'Otro igual')}${linea ? bt('girar', 'arrow-clockwise', 'Girar') : ['foco', 'punto'].includes(x.tipo) ? bt('repartir', 'grid-nine', 'Repartir') : ''}${bt('editarObra', 'pencil-simple', 'Editar')}${bt('quitar', 'trash', 'Quitar', 'bo')}</div>`;
}
// Actualiza lo que se ve sin rehacer los botones: así no se pierde el toque que viene detrás de una medida
function refresca() {
  const x = elegido(), d = esMueble(x) && distancias(E, x);
  app.querySelectorAll('input[data-c]').forEach((i) => {
    if (i === document.activeElement) return; const [a, b] = i.dataset.c.split('.');
    const v = !b ? E[a] : a === 'd' ? d[b] : a === 'o' ? valorObra(x, b) : x && x[b], ap = !b ? E.aprox[a] : a === 'h' && E.aprox[x.id + '.' + b];
    i.value = v === undefined ? '' : cota(v); i.closest('.nu').classList.toggle('ap', !!ap); i.closest('.nu').classList.remove('mal');
  });
  if ($('#res')) $('#res').innerHTML = resHTML(); if ($('#sem')) $('#sem').outerHTML = repSem(x);
  if ($('#li')) { dibujaPlano(); const n = $('.acc .n'), c = pendientes(E).length; if (n) { n.textContent = c; n.hidden = !c; } } else if ($('#mini')) { $('#mini').innerHTML = miniPlano(E, 160, 200); $('#avs').innerHTML = avisosHTML(); const n = $('#med1 .n'), c = pendientes(E).length; if (n) { n.textContent = c; n.hidden = !c; } }
}
function cambiaCampo(i) {
  const [a, b] = i.dataset.c.split('.'), x = elegido(), mal = (t) => { i.closest('.nu').classList.add('mal'); avisa(t); };
  if (!i.value.trim() && a === 'diagonal') { delete E.diagonal; delete E.aprox.diagonal; guardar(); return refresca(); }
  const mm = aMm(i.value), cero = a === 'd' || b === 'dist' || b === 'antepecho' || ['izq', 'der'].includes(b), max = b ? (['alto', 'antepecho'].includes(b) ? 10000 : 50000) : LIMITES[a], err = cero && mm === 0 ? '' : medidaMal(mm, max);
  if (err) return mal(err);
  if (a === 'o') {
    const l = paredes(E)[x.pared]?.largo || 0;
    if (b === 'w' && !enPared(x)) largoLinea(x, mm); else if (b === 'w' || b === 'alto') x[b] = mm;
    else { if (mm + x.w > l) return mal(`No cabe: la pared mide ${cota(l)} m`); x.dist = b === 'izq' ? mm : Math.round(l - x.w - mm); }
  } else if (a === 'd') ponerDistancia(E, x, b, mm);
  else {
    const q = b ? preguntas(E).find((k) => k.clave === x.id + '.' + b) : preguntaBase(a);
    if (E.techo && !b) { const c = structuredClone(E); medir(c, preguntaBase(a), mm); const t = techoMal(c); if (t && !techoMal(E)) return mal(t); }
    if (q) medir(E, q, mm); else x[b] = mm;
  }
  i.value = cota(mm); i.closest('.nu').classList.remove('mal', 'ap'); guardar(); refresca();
}
function gestos(li) {
  const P2 = new Map(); let que = null, ini, rec = 0, blanco = null, pared = null, linea = null;
  const mm = (e) => { const r = li.getBoundingClientRect(); return [((e.clientX - r.left - zoom.x) / zoom.s - dib.x) / dib.k, ((e.clientY - r.top - zoom.y) / zoom.s - dib.y) / dib.k]; };
  li.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || !dib) return;
    if (document.activeElement.matches('input')) document.activeElement.blur();
    li.setPointerCapture(e.pointerId); P2.set(e.pointerId, [e.clientX, e.clientY]);
    if (P2.size > 1) { que = blanco = null; rec = 99; return; }
    rec = 0; linea = poniendo && poniendo.obra && OBRA[poniendo.obra][3] === 'linea' ? { a: mm(e), o: null } : null; const t = e.target.closest('[data-m],[data-h]'); pared = e.target.dataset.l || null; blanco = t ? t.dataset.m || t.dataset.h : null;
    const x = elegido(); que = x && !poniendo && blanco === sel ? x : null; if (que) ini = { a: mm(e), x: x.x, y: x.y, dist: x.dist };
  });
  li.addEventListener('pointermove', (e) => {
    const a = P2.get(e.pointerId); if (!a || !dib) return; const n = [e.clientX, e.clientY]; rec += Math.hypot(n[0] - a[0], n[1] - a[1]);
    if (P2.size === 1 && linea) { // una tira se dibuja de un extremo al otro
      P2.set(e.pointerId, n); if (rec < 12) return;
      if (!linea.o) { recuerda(); linea.o = { ...nuevaObra(poniendo.obra), ...poniendo.modelo, nuevo: esFinal(E) }; (E.obra ||= []).push(linea.o); sel = linea.o.id; }
      const v = vertices(E), dn = (p) => p.map((c, i) => Math.max(Math.min(...v.map((q) => q[i])) + 1, Math.min(Math.max(...v.map((q) => q[i])) - 1, c))); aLinea(E, linea.o, dn(linea.a), dn(mm(e))); return dibujaPlano();
    }
    if (P2.size === 1 && que) {
      if (rec < 8) { P2.set(e.pointerId, n); return; }
      const b = mm(e), dx = b[0] - ini.a[0], dy = b[1] - ini.a[1], r = (v) => Math.round(v / 10) * 10;
      if (enRep()) { repMueve(que, [ini.x === undefined ? b[0] : ini.x + dx, ini.x === undefined ? b[1] : ini.y + dy]); return P2.set(e.pointerId, n); }
      if (enObra() && enPared(que)) { aPared(E, que, b); const p = paredes(E)[que.pared]; $('#tam').textContent = p.nombre.toLowerCase(); }
      else if (esMueble(que)) {
        llevar(E, que, r(ini.x + dx), r(ini.y + dy), enObra() ? 0 : 120);
      } else { const p = paredes(E)[que.pared]; if (p) { que.dist = Math.max(0, Math.min(Math.max(0, p.largo - que.ancho), r(ini.dist + dx * p.d[0] + dy * p.d[1]))); E.aprox[que.id + '.dist'] = 1; } }
      refresca();
    } else if (P2.size === 1) { zoom.x += n[0] - a[0]; zoom.y += n[1] - a[1]; mueve(); } else {
      const o = [...P2].find((q) => q[0] !== e.pointerId)[1], c = li.getBoundingClientRect(), s = Math.max(.6, Math.min(8, zoom.s * Math.hypot(n[0] - o[0], n[1] - o[1]) / Math.max(1, Math.hypot(a[0] - o[0], a[1] - o[1])))), q = s / zoom.s, mx = (a[0] + o[0]) / 2 - c.left, my = (a[1] + o[1]) / 2 - c.top;
      zoom.x = mx - (mx - zoom.x) * q + (n[0] - a[0]) / 2; zoom.y = my - (my - zoom.y) * q + (n[1] - a[1]) / 2; zoom.s = s; mueve();
    }
    P2.set(e.pointerId, n);
  });
  li.addEventListener('pointerup', (e) => {
    if (!P2.delete(e.pointerId) || P2.size) return;
    if (linea) { const o = linea.o; linea = null; if (!o) return avisa('Arrastra el dedo de un extremo al otro'); if (o.w < 50) { E.obra.pop(); sel = null; dibujaPlano(); return avisa('Es demasiado corta. Arrastra un poco más'); } poniendo = null; guardar(); hoja(); return dibujaPlano(); }
    if (que && rec >= 8) { que = null; guardar(); return enRep() ? (hoja(), dibujaPlano()) : 0; }
    que = null; if (rec >= 12) return;
    if (poniendo && poniendo.trae) return repPon(poniendo.trae, mm(e)); if (poniendo && poniendo.une) return repUne(blanco); if (poniendo && poniendo.luces) return tocaLuz(blanco);
    if (poniendo) return poniendo.mueble ? colocaMueble(mm(e)) : poniendo.obra ? colocaObra(mm(e)) : colocaHueco(mm(e));
    if (pared && !sel && !fijo(E)) { med = { e: E.id, i: 0, l: [pared], una: true }; return ir(`medir/${P.id}/${E.id}`); } // tocar una pared es medirla
    if (blanco !== sel) { sel = blanco; hoja(); dibujaPlano(); }
  });
  li.addEventListener('pointercancel', (e) => { P2.delete(e.pointerId); if (linea) { if (linea.o) { E.obra = E.obra.filter((o) => o !== linea.o); sel = null; } linea = null; dibujaPlano(); } if (que) { que = null; guardar(); } });
}
function colocaObra(pt) {
  const mv = poniendo.mover, o = mv ? { ...mv } : { ...nuevaObra(poniendo.obra), ...poniendo.modelo, nuevo: esFinal(E) };
  if (enPared(o)) { if (aPared(E, o, pt).dist * dib.k * zoom.s > 70) return avisa('Toca más cerca de una pared'); }
  else { if (!dentro(E, pt, 0)) return avisa('Toca dentro de la estancia'); o.x = Math.round(pt[0] / 10) * 10; o.y = Math.round(pt[1] / 10) * 10; }
  recuerda(); if (mv) { Object.assign(mv, o); movido(mv); } else (E.obra ||= []).push(o); poniendo = null; sel = o.id; guardar(); hoja(); dibujaPlano(); if (!mv && o.tipo === 'interruptor' && esFinal(E)) preguntaLuces(o, true); if (!mv && o.tipo === 'espejo' && enRep()) preguntaEspejo(o);
}
function colocaMueble(pt) {
  if (!dentro(E, pt, 0)) return avisa('Toca dentro de la estancia');
  const m = poniendo.mueble; recuerda(); llevar(E, m, Math.round(pt[0] / 10) * 10, Math.round(pt[1] / 10) * 10, 250); movido(m); poniendo = null; sel = m.id; guardar(); hoja(); dibujaPlano();
}
// Se ha colocado en otro sitio algo que ya estaba
function movido(x) { const o = deDonde(x); if (o && o.d !== 'mueve') anota(o.e, o.k, o.x, 'mueve'); }
// Qué pasa con una cosa de ahora. Si se mueve, se abre el plano para tocar dónde va
async function eligeDestino(e, k, x) {
  const d = queSera(e, k, x), v = await menu(x.nombre || nombreHueco(x), [['queda', 'check', DESTINOS.queda], ['mueve', 'arrows-horizontal', d === 'mueve' ? 'Ver o cambiar el sitio nuevo' : DESTINOS.mueve], ['cambia', 'swap', DESTINOS.cambia], ['quita', 'trash', DESTINOS.quita, 'bo']]); if (!v) return;
  if (v !== 'mueve') { ponDestino(P, e, k, x, v); guardar(); return $('#li') ? (sel = v === 'quita' ? null : sel, hoja(), dibujaPlano()) : verReforma(); }
  if (d === 'quita') ponDestino(P, e, k, x, 'queda');
  const f = finalesDe(P, e).find((q) => listaDe(q, k).some((c) => c.id === x.id)); if (!f) return avisa('No tiene sitio en el plano final');
  const pone = () => {
    const c = listaDe(E, k).find((q) => q.id === x.id); if (!c) return; if (d === 'mueve' || OBRA[c.tipo]?.[3] === 'linea') { sel = c.id; hoja(); dibujaPlano(); return d === 'mueve' ? 0 : avisa('Arrástrala a su sitio nuevo'); }
    sel = null; poniendo = k === 'muebles' ? { mueble: c } : k === 'huecos' ? { tipo: c.tipo, h: c } : { obra: c.tipo, mover: c }; hoja(); dibujaPlano();
  };
  if (E === f && $('#li')) return pone(); vuelta = rq; luego = pone; ir(`${k === 'obra' ? 'obra' : 'plano'}/${P.id}/${f.id}`);
}
async function catalogoObra(g) {
  const gs = g.split('+'), r = await dialogo(`<div class="fila"><h2>${gs.map((x) => GRUPOS_OBRA[x][0]).join(' y ')}</h2><button class="ib" value="no" aria-label="Cerrar">${ic('x')}</button></div><div class="cat">${Object.entries(OBRA).filter(([, o]) => gs.includes(o[0])).map(([t, o]) => `<button value="${t}">${signo(t)}${o[1]}</button>`).join('')}</div>`);
  if (r) { sel = null; poniendo = { obra: r.v }; hoja(); dibujaPlano(); }
}
// Cambiarle el nombre o el tamaño en el plano final a algo que ya está es poner otro en su sitio
function otroEnSuSitio(x) { const o = deDonde(x); if (o && o.d === 'queda') anota(o.e, o.k, o.x, 'cambia'); }
async function editarObra(o) {
  const r = await dialogo(`<h2>Editar</h2><label class="ca">Nombre<input name="nombre" maxlength="60" autocomplete="off" value="${escapar(o.nombre)}"></label><label class="ca">Detalles<input name="nota" maxlength="300" autocomplete="off" placeholder="Luz cálida, 7 W, con sensor…" value="${escapar(o.nota)}"></label>
    <div class="bots">${boton('no', 'Cancelar', 'sec')}${boton('si', 'Guardar')}</div>`);
  if (!r) return; Object.assign(o, { nombre: r.d.nombre.trim() || OBRA[o.tipo][1], nota: r.d.nota.trim() }); otroEnSuSitio(o); guardar(); hoja(); dibujaPlano();
}
async function repartirObra(o) {
  const op = (n, t, v) => `<p style="font-size:15px;margin-top:14px">${t}</p><div class="op" style="grid-template-columns:repeat(6,1fr);margin-top:4px">${[1, 2, 3, 4, 5, 6].map((i) => `<label style="min-height:56px;font-size:19px"><input type="radio" name="${n}" value="${i}" ${i === v ? 'checked' : ''}>${i}</label>`).join('')}</div>`, ancha = E.largo >= E.ancho;
  const r = await dialogo(`<h2>Repartir ${OBRA[o.tipo][2].toLowerCase()}</h2><p class="g">Quedan a la misma distancia entre sí, y a la mitad de las paredes. Sustituyen al que has elegido.</p>${op('nx', 'De izquierda a derecha', ancha ? 3 : 2)}${op('ny', 'De arriba abajo', ancha ? 2 : 3)}<div class="bots">${boton('no', 'Cancelar', 'sec')}${boton('si', 'Repartir')}</div>`);
  if (!r) return; const l = repartir(E, { ...o, nuevo: esFinal(E) }, +r.d.nx, +r.d.ny); l.forEach((x) => { delete x.sitio; delete x.mueble; delete x.en; }); recuerda(); E.obra = E.obra.filter((x) => x !== o).concat(l); sel = null; guardar(); hoja(); dibujaPlano(); avisa(l.length === 1 ? '1 colocado' : `${l.length} colocados`, 'Deshacer', recupera);
}
function colocaHueco(pt) {
  const c = paredCercana(E, pt), h = poniendo.h || { id: nuevoId(), tipo: poniendo.tipo, ancho: poniendo.tipo === 'puerta' ? 800 : 1200, alto: poniendo.tipo === 'puerta' ? 2100 : 1200, abre: 'izquierda' }, l = paredes(E)[c.i].largo;
  if (c.dist * dib.k * zoom.s > 70) return avisa('Toca más cerca de una pared');
  recuerda(); h.pared = c.i; h.dist = Math.round(Math.max(0, Math.min(l - h.ancho, c.a - h.ancho / 2)) / 10) * 10;
  // Si cae sobre otro hueco, se busca el sitio libre más cercano
  const otros = E.huecos.filter((x) => x !== h && x.pared === c.i), libre = (d) => d >= 0 && d + h.ancho <= l && otros.every((x) => d + h.ancho <= x.dist || d >= x.dist + x.ancho);
  if (!libre(h.dist)) { const op = otros.flatMap((x) => [x.dist - h.ancho, x.dist + x.ancho]).filter(libre).sort((a, b) => Math.abs(a - h.dist) - Math.abs(b - h.dist)); if (op.length) h.dist = op[0]; }
  if (!E.huecos.includes(h)) { E.huecos.push(h); E.aprox[h.id + '.ancho'] = E.aprox[h.id + '.alto'] = 1; antepechos(E); if (esFinal(E)) anota(E, 'huecos', h, 'nuevo'); } else movido(h);
  E.aprox[h.id + '.dist'] = 1; poniendo = null; sel = h.id; guardar(); hoja(); dibujaPlano();
}
const recuerda = () => { deshacer = { e: E, d: JSON.stringify([E.huecos, E.muebles, E.aprox, obraDe(E), E.reforma, E.vistos, esFinal(E) ? deAhora(P, E).map((x) => [x.id, x.reforma]) : [], recintos(E), E.enciende]) }; };
function recupera() { if (!deshacer || deshacer.e !== E) return; const [h, m, a, o, r, v, de, rs, en] = JSON.parse(deshacer.d); Object.assign(E, { huecos: h, muebles: m, aprox: a, obra: o }); if (r) E.reforma = r; if (v) E.vistos = v; if (rs.length) E.recintos = rs; else delete E.recintos; if (en) E.enciende = en; else delete E.enciende; de.forEach(([i, q]) => { const x = P.estancias.find((y) => y.id === i); if (x && q) x.reforma = q; }); deshacer = null; sel = null; guardar(); pintar(); }
async function catalogo() {
  const pref = { dormitorio: 0, salon: 1, cocina: 2, bano: 3, pasillo: 4, otro: 4 }[E.tipo], orden = [pref, ...[0, 1, 2, 3, 4].filter((i) => i !== pref)];
  const r = await dialogo(`<div class="fila"><h2>Añadir mueble</h2><button class="ib" value="no" aria-label="Cerrar">${ic('x')}</button></div>${orden.map((i) => `<h2 class="s" style="font-size:18px;margin:16px 0 0">${CATALOGO[i][0]}</h2><div class="cat">${CATALOGO[i][1].map(([t, n, w, d], j) => { const g = Math.max(w, d * 1.4, 900) * .04; return `<button value="${i}.${j}"><svg class="dib" viewBox="${-w / 2 - g} ${-d / 2 - g} ${w + 2 * g} ${d + 2 * g}">${aSVG(dibujoMueble({ id: '', tipo: t, w, d, x: 0, y: 0, rot: 0 }), Math.max(w, d) / 14)}</svg>${n}</button>`; }).join('')}</div>`).join('')}`);
  if (!r) return;
  const [i, j] = r.v.split('.').map(Number), [tipo, nombre, w, d] = CATALOGO[i][1][j], v = vertices(E); recuerda();
  const cen = v && [0, 1].map((k) => v.reduce((s, q) => s + q[k], 0) / v.length), c = !v ? [1000, 1000] : [cen, ...[.5, .25, .75, .12, .88].flatMap((a) => [.5, .25, .75, .12, .88].map((b) => [E.largo * a, E.ancho * b]))].find((q) => dentro(E, q, -1) && cabeMueble(E, { x: q[0], y: q[1], w, d, rot: 0 })) || cen;
  const m = { id: nuevoId(), tipo, nombre, w: tipo === 'viga' ? E.largo : w, d, x: Math.round(c[0]), y: Math.round(c[1]), rot: 0, nuevo: esFinal(E) }; // el plano de ahora recoge lo que ya hay
  E.muebles.push(m); sel = m.id; capas.muebles = true; guardar();
  if (!$('#li')) return abrirEn(m.id); hoja(); dibujaPlano(); avisa('Arrástralo a su sitio');
}
async function editarMueble(m) {
  const c = (n, t, v) => `<label class="ca">${t}<input name="${n}" inputmode="decimal" value="${v}" required></label>`;
  const r = await dialogo(`<h2>Editar</h2><label class="ca">Nombre<input name="nombre" maxlength="60" autocomplete="off" value="${escapar(m.nombre)}"></label><div class="fila" style="align-items:flex-end">${c('w', 'Ancho, en metros', cota(m.w))}${c('d', 'Fondo, en metros', cota(m.d))}</div><p class="error" id="er"></p>
    <div class="bots"><button class="pri sec" value="no" formnovalidate>Cancelar</button>${boton('si', 'Guardar')}</div>`,
  { listo: (d) => d.addEventListener('submit', (e) => { if (e.submitter.value === 'no') return; const f = new FormData(e.target), t = medidaMal(aMm(f.get('w'))) || medidaMal(aMm(f.get('d'))); if (t) { e.preventDefault(); e.stopImmediatePropagation(); $('#er', d).textContent = t; } }, true) });
  if (!r) return;
  // Al cambiar de tamaño, lo que estaba pegado a una pared sigue pegado
  const antes = distancias(E, m); otroEnSuSitio(m); Object.assign(m, { nombre: r.d.nombre.trim() || m.nombre, w: aMm(r.d.w), d: aMm(r.d.d) });
  Object.keys(antes).filter((l) => Math.abs(antes[l]) <= 5).forEach((l) => ponerDistancia(E, m, l, 0));
  guardar(); hoja(); dibujaPlano();
}
function abrirEn(id) { luego = () => { sel = id; hoja(); dibujaPlano(); }; ir(`plano/${P.id}/${E.id}`); }

/* ---------- Preguntas de la obra ---------- */
let rq = null, rTemp = null; // la pregunta en pantalla ('lista' es el resumen) y las paredes marcadas
const rDe = (q) => R_CASA.includes(q.clave) ? (P.reforma ||= {}) : (q.e.reforma ||= {}), rQ = () => preguntasTodas(P, E).find((x) => x.id === rq);
const AGREGA = { cosas: 'Añadir un mueble o sanitario', aguaV: 'Añadir un sumidero o una toma', luzV: 'Añadir una luz o un enchufe', huecosQ: 'Añadir una puerta o ventana' };
function verReforma(otra) {
  if (origen(E)) return location.replace(`#/reforma/${P.id}/${origen(E).id}`); const bien = !!mediciones(E); if (bien && !esFinal(E) && prepara(P, E)) guardar();
  const qs = preguntasTodas(P, E), sin = faltanTodas(P, E); if (otra) rq = vuelta || (sin.length ? sin[0].id : 'lista'); vuelta = null;
  const q = qs.find((x) => x.id === rq), n = qs.indexOf(q); if (!bien) { avisa('Antes hay que corregir las medidas de la estancia'); return location.replace(`#/plano/${P.id}/${E.id}`); }
  if (!q) return rLista(qs, sin);
  const v = rDe(q)[q.clave], op = (x, t, d = '') => `<button class="ro" data-a="rPon" data-v="${x}" aria-pressed="${v === x}"><span>${t}${d && `<small>${d}</small>`}</span>${v === x ? ic('check') : ''}</button>`; let c, seguir = true;
  if (q.t === 'op') { c = q.ops.map((x) => op(...x)).join(''); seguir = false; }
  if (q.t === 'num') c = `<label class="nu"><span><input id="rn" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="0,00" value="${typeof v === 'number' ? cota(v) : ''}" aria-label="${q.titulo}, en metros">m</span></label>`;
  if (q.t === 'cta') c = `<label class="nu"><span><input id="rn" inputmode="numeric" enterkeyhint="next" autocomplete="off" placeholder="0" value="${typeof v === 'number' ? v : ''}" aria-label="${q.titulo}">ud</span></label>`;
  if (q.t === 'ya') c = q.lista.map(([id, t, si]) => `<label class="int"><span>${escapar(t)}</span><input type="checkbox" data-ya="${id}" ${si ? 'checked' : ''}></label>`).join('');
  if (q.t === 'mov') { // primero sí o no; con sí, la lista para tocar qué se cambia
    const mas = anadidos(P, q.e, q.clave); if (v === undefined && !mas.length) { c = `<button class="ro" data-a="rPon" data-v="nada"><span>No, todo se queda</span></button><button class="ro" data-a="rSi"><span>Sí, elegir qué</span></button>`; seguir = false; }
    else c = q.lista.map(([id, t, d, s]) => `<button class="ro" data-a="rMueve" data-v="${id}"><span>${escapar(t)}${s && `<small>${escapar(s)}</small>`}</span><em class="${d === 'queda' ? '' : 'nv'}">${CORTO[d].replace('Ya está ahí', 'Se queda')}</em></button>`).join('') + mas.map(([f, k, x]) => `<button class="ro" data-a="rNuevo" data-v="${f.id}|${x.id}|${k}"><span>${escapar(x.nombre || nombreHueco(x))}</span><em class="nv">Es nuevo</em></button>`).join('') + (q.lista.length ? '' : `<p class="g" style="margin-bottom:12px">En el plano de ahora no hay nada de esto marcado.</p>`) + `<button class="mas" data-a="rAnade">${ic('plus')}${AGREGA[q.clave]}</button>`;
  }
  if (q.t === 'par') { rTemp = new Set(Array.isArray(v) ? v : q.vacio ? [] : paredes(q.e).map((p) => p.i)); c = '<p id="rt" style="font-weight:640"></p>'; } else rTemp = null;
  if (q.t === 'fmt') {
    const mia = propia(q.e, q.suelo), todo = compara(q.suelo ? [sueloDe(q.e, true)] : alicatadoNuevo(q.e), q.e.reforma.tamano, q.suelo, mia), l = todo.filter((x) => !x.mia), T = q.suelo ? TIPOS_S : TIPOS_F, m = mejores(l), sin = (x) => nombreFormato(x.f, q.suelo).replace(/ en (vertical|horizontal)$|, .*$/, '');
    const uno = (x) => `<button class="ro" data-a="rPon" data-v="${x.f}" aria-pressed="${v === x.f}">${rPieza(x)}<span>${sin(x)}<small>${x.mia && x.w !== x.h ? T[tipoFormato([x.w, x.h])].replace('Rectangular en', 'En') + '. ' : ''}${porciento(x.merma)} de desperdicio, ${x.pedir} piezas</small></span>${v === x.f ? ic('check') : x === todo[0] ? '<em class="nv">El mejor</em>' : m.includes(x) ? '<em class="nv">El mejor de estos</em>' : ''}</button>`, gr = (t, g) => g.length ? `<h2 class="s">${t}</h2>${g.map(uno).join('')}` : '';
    c = `${gr('Tu medida', todo.filter((x) => x.mia))}<button class="mas" data-a="rMedida">${ic(mia ? 'pencil-simple' : 'plus')}${mia ? 'Cambiar tu medida' : 'Poner otra medida'}</button>` + ['c', 'v', 'h'].map((k) => gr(T[k], l.filter((x) => tipoFormato([x.w, x.h]) === k))).join(''); seguir = false;
  }
  pantallaB(SALE(), `${subT([[n ? qs[n - 1].id : 'lista', 'Anterior'], ['lista', 'Todas las respuestas']], 'rVer')}<h2>${q.titulo}</h2>${q.ayuda ? `<p class="g">${q.ayuda}</p>` : ''}<div class="rc">${c}</div><p class="error" id="er" role="alert"></p>`,
    `${['mov', 'ya'].includes(q.t) ? '' : `<button class="pri sec" data-a="rNose">No lo sé aún</button>`}${seguir ? '<button class="pri" style="flex:1.4" data-a="rSigue">Siguiente</button>' : v !== undefined ? '<button class="pri" style="flex:1.4" data-a="rSigue">Dejarlo así</button>' : ''}`, '', '', `Pregunta ${n + 1} de ${qs.length}`);
  const ve = () => { if ($('#bl')) rDibuja(q.e); }; ve(); new ResizeObserver(ve).observe($('#bl'));
  if (q.t === 'par') rCuenta(q.e); if (['num', 'cta'].includes(q.t)) $('#rn').focus({ preventScroll: true });
}
// Otra forma, u otras estancias dentro del mismo plano final
async function rForma() {
  const e = origen(E) || E, p = P, l = p.estancias.filter((x) => !esFinal(x) && vertices(x)), ya = finalesDe(p, e)[0]; let mas = ya ? ya.de : [];
  const r = await dialogo(`<h2>Cómo va a quedar</h2>${l.length > 1 ? `<p style="font-size:15px;margin-top:16px">¿Qué estancias de ahora ocupa?</p>${l.map((x) => `<label class="it" style="min-height:52px"><input type="checkbox" name="de" value="${x.id}" ${x === e ? 'checked disabled' : mas.includes(x.id) ? 'checked' : ''} style="width:24px;height:24px;accent-color:var(--p)"><div>${escapar(x.nombre)}</div></label>`).join('')}` : ''}
    <div class="menu" style="margin-top:12px"><button class="it" value="dibujar">${ic('path')}<div>Dibujar la forma nueva con el dedo</div></button><button class="it" value="igual">${ic('ruler')}<div>Partir de la de ahora y cambiar medidas</div></button></div><div class="bots">${boton('no', 'Cancelar', 'sec')}</div>`, { listo: (d) => { d.addEventListener('change', () => { mas = [...d.querySelectorAll('[name=de]:checked')].map((x) => x.value); }); } });
  if (!r || !['dibujar', 'igual'].includes(r.v)) return;
  const v = r.v === 'dibujar' ? await dibujarForma() : null; if (r.v === 'dibujar' && !v) return;
  const de = [e, ...l.filter((x) => x !== e && mas.includes(x.id))]; let f = ya; delete e.recintos; if (f) delete f.des;
  if (v || de.length > 1 || !ya || ya.de.length > 1) f = rehacer(p, de, v); f.igual = false; e.reforma.distri = 'nueva'; await guardar(p);
  luego = () => avisa(v ? 'Ahora, las medidas de cómo va a quedar' : 'Cambia aquí las medidas que vayan a ser distintas'); vuelta = null; ir(`${v && pendientes(f).length ? 'medir' : 'plano'}/${p.id}/${f.id}`);
}
// Una medida de azulejo o baldosa que no está en la lista. Se escribe en centímetros, como en la tienda
async function rMedida() {
  const q = rQ(), r = rDe(q); if (await pideMedida(q.e, q.suelo, r, q.clave)) { guardar(); verReforma(); }
}
async function pideMedida(e, suelo, r, clave) {
  const k = suelo ? 'sueloFM' : 'formatoM', ya = propia(e, suelo), leer = (v) => Math.round(aMm(v) / 100), c = (n, t, i) => `<label class="ca">${t}<input name="${n}" inputmode="decimal" autocomplete="off" value="${ya ? cm(ya[i]) : ''}" required></label>`;
  const d = await dialogo(`<h2>${!suelo ? 'Medida del azulejo' : conLama(r.sueloN) ? 'Medida de la lama' : 'Medida de la baldosa'}</h2><p>En centímetros. Se calcula en los dos sentidos.</p><div class="fila" style="align-items:flex-end">${c('a', 'Un lado', 0)}${c('b', 'El otro lado', 1)}</div><p class="error" id="erM" role="alert"></p><div class="bots"><button class="pri sec" value="no" formnovalidate>Cancelar</button>${boton('si', 'Calcular')}</div>`,
    { listo: (d) => d.addEventListener('submit', (e) => { if (e.submitter?.value === 'no') return; const f = new FormData(e.target); if (![f.get('a'), f.get('b')].every((x) => { const m = leer(x); return m >= 50 && m <= 3000; })) { e.preventDefault(); e.stopImmediatePropagation(); $('#erM', d).textContent = 'Escribe los dos lados en centímetros, entre 5 y 300'; } }, true) });
  if (!d) return null; const antes = ya && [ya.join('x'), ya.slice().reverse().join('x')], m = [leer(d.d.a), leer(d.d.b)].sort((a, b) => a - b); if (antes?.includes(r[clave]) && !antes.includes(m.join('x'))) delete r[clave]; // la elegida ya no es esa
  r[k] = m.join('x'); return m;
}
const rPieza = ({ w, h }) => { const k = 40 / Math.max(w, h, 300); return `<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><rect x="${22 - w * k / 2}" y="${22 - h * k / 2}" width="${w * k}" height="${h * k}" fill="#eef4f9" stroke="#3a5168" stroke-width="1.6"/></svg>`; };
// El plano detrás de cada pregunta; si es de paredes, se tocan en él
function rDibuja(e) {
  const k = encajaB(cajaT(e), margenT()); if (!k) return; const g = e.muro / 2;
  $('#bp').innerHTML = `<g class="dib" transform="translate(${br.x} ${br.y})">${aSVG(dibujar(e, { k, letra: 12, muebles: true, obra: true, todo: true, nombres: false, cotas: false, piso: false }).t, 5)}</g>${e !== E ? '' : `<g transform="translate(${br.x} ${br.y})">${exSVG(e, k)}${marcasSVG(k)}</g>`}${rTemp ? `<g class="rp" transform="translate(${br.x} ${br.y})">${paredes(e).map((p) => { const o = `d="M${p.p.map((x, i) => (x + p.n[i] * g) * k)}L${p.q.map((x, i) => (x + p.n[i] * g) * k)}"`; return `<path data-rp="${p.i}" class="${rTemp.has(p.i) ? 'on' : ''}" ${o}/><path class="rt" ${o} data-a="rPared" data-v="${p.i}" role="button" aria-label="${p.nombre}"/>`; }).join('')}</g>` : ''}`;
}
function rCuenta(e = rQ().e) { const n = rTemp.size, t = paredes(e); $('#rt').textContent = !n ? 'Ninguna pared marcada' : n === t.length ? 'Todas las paredes' : t.filter((p) => rTemp.has(p.i)).map((p) => p.nombre).join(', '); }
async function rResponde(v) {
  if (v === 'nada') v = {};
  const q = rQ(); rDe(q)[q.clave] = v; if (q.clave === 'formato' && q.e.azul?.length && partesF(v)) otraPieza(q.e.azul[0], v); guardar();
  rSiguiente();
}
// La siguiente sin contestar, desde la actual; si no queda ninguna, el resumen
function rSiguiente() { const qs = preguntasTodas(P, E), vacia = (x) => respuesta(P, x.e, x.clave) === undefined, s = qs.slice(qs.findIndex((x) => x.id === rq) + 1).find(vacia) || qs.find(vacia); rq = s ? s.id : 'lista'; verReforma(); }
// Lo marcado como nuevo en el plano de ahora: o ya está en la casa, o pasa al plano final
function rYa(si) {
  const f = finalesDe(P, E)[0], pt = pasaA(deAhora(P, f), E, f);
  TODO.forEach((k) => listaDe(E, k).slice().forEach((x) => {
    if (x.mueble || !(k === 'huecos' ? destinoH(E, x) === 'nuevo' : x.nuevo)) return; if (E.reforma[claveQ(k, x)]) delete E.reforma[claveQ(k, x)][x.id]; if (si.includes(x.id)) { x.nuevo = false; if (k === 'huecos') delete x.nuevo; return; }
    const y = structuredClone(x); delete y.tomas; copiaEn(E, f, k, y, pt); if (k !== 'obra') anota(f, k, y, 'nuevo'); E[k] = E[k].filter((q) => q !== x);
  })); guardar();
}
function rSigue() {
  const q = rQ();
  if (q.t === 'num') { const mm = aMm($('#rn').value), err = !$('#rn').value.trim() ? 'Escribe la medida o pulsa «No lo sé aún»' : mm === 0 && q.clave === 'wcM' ? '' : medidaMal(mm, q.max); if (err) { $('#er').textContent = err; return $('#rn').focus(); } return rResponde(mm); }
  if (q.t === 'cta') { const t = $('#rn').value.trim(); if (!/^\d{1,2}$/.test(t)) { $('#er').textContent = 'Escribe un número entre 0 y 99, o pulsa «No lo sé aún»'; return $('#rn').focus(); } return rResponde(+t); }
  if (q.t === 'par') { if (!rTemp.size && !q.vacio) { $('#er').textContent = 'Marca al menos una pared'; return; } return rResponde([...rTemp].sort((a, b) => a - b)); }
  if (q.t === 'ya') { rYa([...app.querySelectorAll('[data-ya]:checked')].map((x) => x.dataset.ya)); return rSiguiente(); }
  rResponde(rDe(q)[q.clave]);
}
function rLista(qs, sin) {
  const fs = finalesDe(P, E), l = [E, ...fs].flatMap(partidas), av = [...new Set([E, ...fs].flatMap((e) => avisosReforma(P, e)).concat(avisosCasa(P)))], m = escombro(l), gr = (t, x) => x.length ? `<h2 class="s">${t}</h2>${x.map((y) => `<div class="it">${y.hilo ? `<i class="hi ${y.hilo}"></i>` : ''}<div>${escapar(y.n)}</div><em><b style="font-size:16px;color:var(--t)">${cantidad(y)}</b></em></div>`).join('')}` : '';
  app.innerHTML = `${barT(SALE(), sin.length ? `Queda${sin.length === 1 ? ' 1 pregunta' : `n ${sin.length} preguntas`}` : 'Todo contestado')}<div class="mz">${railT()}<div class="sc"><div class="cu">${sin.length ? `<button class="falta" style="margin-top:0" data-a="rVer" data-v="${sin[0].id}">${ic('list-checks')}<span>${conReforma(E) ? 'Seguir con las preguntas' : 'Empezar las preguntas'}</span></button>` : ''}
    ${fs.filter((f) => fs.length > 1 || !fijo(f)).map((f) => { const n = pendientes(f).length; return `<button class="est1" style="background:var(--f)" data-a="verFinal" data-v="${f.id}"><div class="mi">${plano1(f)}</div><div><b>${escapar(f.nombre)}</b><small>${n && !fijo(f) ? (n === 1 ? 'Falta 1 medida' : `Faltan ${n} medidas`) : 'Mover y añadir cosas'}</small></div>${ic('caret-right')}</button>`; }).join('')}${gr('Se quita', l.filter((x) => x.quita))}${m.sitio > .01 ? `<div class="it"><div>Escombro aproximado, ya suelto</div><em><b style="font-size:16px;color:var(--t)">${decimales(m.suelto)} m³</b></em></div>` : ''}${gr('Se pone', l.filter((x) => !x.quita))}
    ${av.length ? `<h2 class="s">Comprobar</h2>${av.map((x) => `<div class="falta">${ic('warning')}<span>${escapar(x)}</span></div>`).join('')}` : ''}
    <h2 class="s">Respuestas</h2>${qs.map((q) => `<button class="it" data-a="rVer" data-v="${q.id}"><div><small>${q.titulo}</small><b>${escapar(textoRespuesta(P, q.e, q))}</b></div>${ic('pencil-simple')}</button>`).join('')}</div></div></div>`; railVe();
}

/* ---------- Obra: una sola pantalla ---------- */
// La planta siempre delante y en el mismo sitio, las herramientas a la izquierda y abajo lo de cada una: [icono, nombre, pantalla, por dónde entra]
const TALLER = {
  limites: ['columns', 'Pilares y vigas', 'limites', 'pilares'], cerca: ['blueprint', 'Alrededor', 'emplazamiento'], baja: ['drop', 'Cuadro y bajantes', 'limites', 'cuadro'], ampliar: ['path', 'Ampliar', 'bruto'],
  huecos: ['door', 'Puertas y tabiques', 'reparto'], muebles: ['armchair', 'Muebles', 'reparto'], luz: ['lightbulb', 'Luz', 'reparto'], agua: ['shower', 'Agua', 'reparto'],
  suelo: ['grid-four', 'Suelo', 'acabados', 'suelo'], paredes: ['grid-nine', 'Alicatado', 'acabados', 'paredes'], techo: ['stack', 'Techo', 'acabados', 'techo'], aire: ['fan', 'Aire', 'acabados', 'vent'], dudas: ['list-checks', 'Preguntas', 'reforma']
}, DE_ACAB = { suelo: ['suelo', 'medida', 'rejilla'], paredes: ['paredes', 'azP', 'azF', 'azV', 'resto'], techo: ['techo', 'foseado'], aire: ['vent', 'clima'] };
let rpM = 'muebles', railY = 0; // lo que se reparte
const deAhoraT = () => origen(E) || E, SALE = () => `data-a="atras" data-v="estancia/${P.id}/${deAhoraT().id}"`;
function herrT() {
  const r = location.hash.split('/')[1]; return r === 'limites' ? lm !== 'lista' && !DE_ESTR.includes(lm) ? 'baja' : 'limites' : r === 'reparto' ? rpM : r === 'acabados' ? Object.keys(DE_ACAB).find((k) => DE_ACAB[k].includes(ac)) : Object.keys(TALLER).find((k) => TALLER[k][2] === r);
}
function tool(id) {
  const [, , ruta, ini] = TALLER[id], e = deAhoraT(); let x = e; if (enRep()) { cierraReparto(P, E); guardar(); }
  if (['reparto', 'acabados'].includes(ruta)) { if (!mediciones(e)) return avisa('Antes hay que corregir las medidas de la estancia'); if (prepara(P, e)) guardar(); x = esFinal(E) ? E : finalesDe(P, e)[0]; }
  if (ruta === 'limites') lmIni = ini; if (ruta === 'acabados') acIni = ini; if (ruta === 'reparto') rpM = id; const h = `${ruta}/${P.id}/${x.id}`; if (location.hash === '#/' + h) { vista = ''; pintar(); } else ir(h);
}
// Lo que ya tiene algo puesto lleva un punto
function hechoT() {
  const e = deAhoraT(), f = esFinal(E) ? E : finalesDe(P, e)[0], r = f?.reforma || {}, l = e.lim || {}, o = (...g) => !!f && obraDe(f).some((x) => x.nuevo && !x.mueble && g.includes(OBRA[x.tipo][0]));
  return { ampliar: recintos(e).length || (f && !fijo(f)), cerca: lineasE(e).length, limites: DE_ESTR.every((k) => l[k] !== undefined), baja: Object.keys(L_PUNTOS).some((k) => ptsL(e, k).length), huecos: f && (f.huecos.some((h) => destinoH(f, h) === 'nuevo') || f.muebles.some((m) => m.tipo === 'tabique')), muebles: f && f.muebles.some((m) => m.nuevo && m.tipo !== 'tabique'), luz: o('luz', 'ele'), agua: o('agua'), suelo: r.sueloN, paredes: r.alic, techo: r.techoN, aire: r.vent };
}
function railT() {
  const h = herrT(), ok = hechoT(), n = faltanTodas(P, deAhoraT()).length;
  return `<nav class="rail" aria-label="Herramientas">${Object.entries(TALLER).map(([k, [i, t]]) => `<button data-a="tool" data-v="${k}" ${k === h ? 'aria-current="true"' : ''} class="${ok[k] ? 'he' : ''}">${ic(i)}<span>${t}</span>${k === 'dudas' && n ? `<b class="n">${n}</b>` : ''}</button>`).join('')}</nav>`;
}
// La barra se queda donde estaba, con la herramienta en uso a la vista
function railVe() { const r = $('.rail'), b = $('[aria-current]', r); r.scrollTop = railY; if (b) { const y = b.offsetTop - r.offsetTop; if (y < r.scrollTop + 20) r.scrollTop = y - 30; else if (y + b.offsetHeight > r.scrollTop + r.clientHeight - 20) r.scrollTop = y + b.offsetHeight - r.clientHeight + 30; } r.onscroll = () => { if (r.isConnected) railY = r.scrollTop; }; railY = r.scrollTop; }
const barT = (at, t = 'Obra') => `<div class="bar"><button class="ib" ${at} aria-label="Volver">${ic('arrow-left')}</button><div><b>${escapar(E.nombre)}</b><small>${t}</small></div><button class="gen" data-a="pdfObra">Generar planificación</button></div>`;
const subT = (l, a, on) => l.length < 2 ? '' : `<div class="sub">${l.map(([v, t]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${v === on}">${t}</button>`).join('')}</div>`;
// at: lo que hace la flecha. lienzo: un croquis en lugar de la planta
function pantallaB(at, hj, pie, chips = '', lienzo = '', t) {
  if (!br) br = { paso: '' }; if (!esFinal(E) && mediciones(E) && prepara(P, E)) guardar(); // así la planta nueva existe desde el principio
  app.innerHTML = `${barT(at, t)}<div class="mz">${railT()}${lienzo ? `<div class="di">${lienzo}</div>` : `<div class="li" id="bl"><svg class="pp bru" id="bp" role="img" aria-label="Planta"></svg>${chips}</div>`}</div><div class="pn"><div class="hoja2 bh ab">${hj}</div><div class="pie2">${pie}</div></div>`; railVe();
}
function verReparto() { app.innerHTML = `${barT(SALE())}<div class="mz">${railT()}<div class="li" id="li"><svg class="pp dib" id="pp"></svg><div id="enc"></div></div></div><div class="pn"><div id="avT"></div><div class="hoja2" id="hj"></div></div>`; railVe(); arrancaPlano(); }
// Lo que tiene que caber: la planta con lo ampliado y, si no está lejos, la bajante. Igual en todas las herramientas, para que no se mueva
function cajaT(e = E) { const f = esFinal(e) ? e : finalesDe(P, e).find(fijo); if (!f || !vertices(f)) return cajaDe(cuerpoE(e)); const c = repPuntos(vertices(f), f), d = esFinal(e) ? [0, 0] : f.des || [0, 0]; return c.map((x, i) => x - d[i % 2]); }
const margenT = () => E.muro + 150;
function encajaT(c, g, li) { const w = li.clientWidth, h = li.clientHeight - 50, an = c[2] - c[0] + 2 * g, al = c[3] - c[1] + 2 * g, k = Math.min((w - 24) / an, (h - 24) / al); return [k, (w - an * k) / 2 + (g - c[0]) * k, 50 + (h - 12 - al * k) / 2 + (g - c[1]) * k]; }
// Lo de las otras herramientas, para verlo siempre todo. En la planta final: las paredes de alrededor, los límites y el alicatado
const exSVG = (e, k) => lineasE(e).map((v) => `<path class="ex" stroke-width="${Math.max(4, e.muro * k)}" d="M${v.map((p) => p.map((x) => x * k)).join('L')}"/>`).join('');
const azSVG = (e, k) => conAzulejo(e.reforma?.alic) ? paredesDe(e, 'alicP').map((i) => paredes(e)[i]).map((p) => `<path class="pz ${herrT() === 'paredes' ? '' : 'fi'}" d="M${p.p.map((x, i) => (x - p.n[i] * 20) * k)}L${p.q.map((x, i) => (x - p.n[i] * 20) * k)}"/>`).join('') : '';
function fondoT(k) { const o = origenR(), d = E.des || [0, 0]; return (o ? `<g transform="translate(${d.map((x) => x * k)})">${exSVG(o, k)}${marcasSVG(k, null, o)}</g>` : '') + azSVG(E, k); }
// En la de ahora: lo que se ha puesto en la final, en suave
function finalT(k) { const f = finalesDe(P, E).find(fijo); if (!f || !vertices(f)) return ''; const ids = new Set([...f.muebles, ...obraDe(f)].map((x) => x.id)), d = f.des || [0, 0]; return `<g class="dib" opacity=".45" transform="translate(${d.map((x) => -x * k)})">${aSVG(dibujar(f, { k, letra: 12, muebles: true, obra: true, todo: true, nombres: false, cotas: false, piso: false }).t.filter((x) => ids.has(x.m)), 5)}${azSVG(f, k)}</g>`; }

/* ---------- Obra: plano en bruto ---------- */
// Cómo es la estancia, sin muebles, y lo que se le suma. br: { paso: '' | 'dibuja' | 'tira' | 'mide', r: id del recinto, i, l: medidas que se preguntan }
let br = null;
const elR = () => recintos(E).find((r) => r.id === br.r), medR = (r) => `${r.aprox.largo || r.aprox.l0 ? '≈' : ''}${cota(r.largo)} × ${cota(r.ancho)}`;
const letrero = (x, y, t, g = 0, c = '') => `<text class="lb ${c}" x="${x}" y="${y}" transform="rotate(${g} ${x} ${y})" dy=".35em">${t}</text>`;
// El plano con sus medidas por dentro: así queda sitio alrededor para dibujar. act: el recinto que se resalta
function brutoSVG(k, { act, medidas = true, tira = true, medio = '' } = {}) {
  const ps = paredes(E), q = (p) => p.map((c) => c * k), d = (v) => 'M' + v.map(q).join('L') + 'Z', rs = recintos(E).filter((r) => contacto(E, r)), dudas = pendientes(E).some((x) => x.vista === 'planta');
  let s = rs.map((r) => { const v = enPlano(E, r), z = area2(v) < 0 ? v.slice().reverse() : v; return `<path class="rm" d="${d(ensancha(z, E.muro))}${d(z)}"/><path class="rn ${act === r.id ? 'on' : ''}" d="${d(z)}"/>`; }).join('') + `<g class="dib">${aSVG(dibujar(E, { k, letra: 12, muebles: false, cotas: false }).t, 5)}</g>`;
  if (tira) s += tramos(E).map((t) => { const g = Math.max(t.r.grosor, 9 / k), o = (t.r.grosor - g) / 2; return `<path class="rt1" d="${d([[t.a, o], [t.b, o], [t.b, o + g], [t.a, o + g]].map((c) => junto(E, t.r, ...c)))}"/>`; }).join('');
  s += medio; if (!medidas) return s;
  const vistas = ps.length === 4 && E.forma === 'R' ? [ps[0], ps[1]] : ps; // en un rectángulo, cada medida una vez
  s += vistas.map((p) => { const t = (dudas ? '≈' : '') + cota(p.largo); if (p.largo * k < t.length * 8) return ''; const m = [0, 1].map((i) => ((p.p[i] + p.q[i]) / 2 - p.n[i] * 15 / k) * k); return letrero(...m, t, Math.abs(p.d[1]) > .7 ? -90 : 0); }).join('');
  return s + rs.map((r) => { const s0 = sitioR(E, r), en = (x, y) => q(junto(E, r, s0 + x, r.grosor + r.ancho - y)), p = ps[r.pared], v = Math.abs(p.d[1]) > .7, a = (r.aprox.largo || r.aprox.l0 ? '≈' : '') + cota(r.largo), b = (r.aprox.ancho || r.aprox.l1 ? '≈' : '') + cota(r.ancho), l = r.largo * k, f = r.ancho * k; return (l > a.length * 8 && f > 40 ? letrero(...en(r.largo / 2, 15 / k), a, v ? -90 : 0, 'az') : '') + (f > b.length * 8 && l > 40 ? letrero(...en(15 / k, r.ancho / 2), b, v ? 0 : -90, 'az') : ''); }).join('');
}
function verBruto(otra) {
  if (otra) br = { paso: recintos(E).some((r) => !r.tira) ? 'tira' : '', r: recintos(E).find((r) => !r.tira)?.id };
  if (!mediciones(E)) { avisa('Antes hay que corregir las medidas de la estancia'); return location.replace(`#/plano/${P.id}/${E.id}`); }
  if (br.r && !elR()) br = { paso: '' }; if (br.paso === 'mide') return bruMide(); if (br.paso === 'tira' && !br.r) br.paso = '';
  const rs = recintos(E), n = pendientes(E).filter((q) => q.vista === 'planta').length, f = faltanR(E), dib = br.paso === 'dibuja', tir = br.paso === 'tira', u = ampliada(E), S = (v) => m2(area2(v) / 2);
  const hj = dib ? `<h2>Dibuja lo que se suma</h2><p class="g" id="bt" role="status">Con el dedo, al lado de la habitación y sin levantarlo. No hace falta que salga recto.</p>`
    : tir ? `<h2>Dibuja por encima la pared que se va a demoler</h2><p class="g" id="bt" role="status">${elR().tira ? `Se ${elR().tira === 'todo' ? 'tira toda la pared que comparten' : 'tira solo la parte en rojo'}. Si no es así, repásala otra vez.` : 'Pasa el dedo por la parte que se tira. Si es toda, basta con tocarla.'}</p>`
      : rs.length ? `<h2>${u && !f ? `Así queda: ${S(u.v)} m²` : 'Plano en bruto'}</h2><p class="g">${u && !f ? `Antes, ${S(vertices(E))} m². En rojo, lo que se tira.` : f ? 'Faltan las medidas de verdad del recinto nuevo.' : 'Así, las paredes no cierran bien: revisa las medidas.'}</p>${rs.map((r, i) => `<button class="it" data-a="bruR" data-v="${r.id}">${ic('path')}<div><b>Recinto nuevo${rs.length > 1 ? ' ' + (i + 1) : ''}</b><small>${r.tira ? pendientesR(E, r).length ? 'Faltan medidas' : 'Medido' : 'Falta decir qué pared se tira'}</small></div><em>${medR(r)}</em></button>`).join('')}`
        : `<h2>Plano en bruto</h2><p class="g">Así está ahora, con sus medidas. Si la habitación se va a ampliar, agrega lo que se le suma.</p>`;
  const bt = (a, t, c = '', x = '') => `<button class="pri ${c}" data-a="${a}" ${x}>${t}</button>`;
  const pie = dib ? bt('bruPaso', 'Cancelar', 'sec') : tir ? (elR().aprox.largo || elR().aprox.l0 ? bt('bruRepite', 'Dibujar otra vez', 'sec') : bt('bruPaso', 'Cancelar', 'sec')) + bt('bruMide', 'Poner medidas', '', elR().tira ? '' : 'disabled')
    : rs.length ? bt('bruAgrega', 'Agregar otro', 'sec') + (f ? bt('bruMide', 'Poner medidas') : bt('empl', 'Seguir')) : bt('empl', 'No se amplía', 'sec') + bt('bruAgrega', ic('plus') + 'Agregar recinto', '', 'style="flex:1.6"');
  const f1 = finalesDe(P, E).find((x) => !fijo(x)); pantallaB(br.paso ? 'data-a="bruPaso"' : SALE(), `${n && !br.paso ? `<button class="falta" data-a="medir" style="margin:0 0 12px">${ic('ruler')}<span>${n === 1 ? 'Falta 1 medida' : `Faltan ${n} medidas`} de la habitación de ahora. Tómalas antes</span></button>` : ''}${hj}${br.paso ? '' : `${f1 ? `<button class="mas" data-a="verFinal" data-v="${f1.id}">${ic('ruler')}Medidas de la forma nueva</button>` : ''}<button class="mas" data-a="bruMas">${ic('path')}Otra forma, o unir estancias</button>`}`, pie);
  bruDibuja(); dedo($('#bl'), () => ['dibuja', 'tira'].includes(br.paso), bruTrazo); new ResizeObserver(() => { if ($('#bl')) bruDibuja(); }).observe($('#bl'));
}
// Escala y sitio para que se vea esa caja con g mm alrededor. Lo dejan en br, para saber dónde toca el dedo
function encajaB(c, g) {
  if (!$('#bl').clientWidth) return 0; const [k, x, y] = encajaT(c, g, $('#bl')); if (k <= 0) return 0; Object.assign(br, { k, x, y }); return k;
}
const CUADROS = '<defs><pattern id="cu" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26"/></pattern></defs><rect width="100%" height="100%" fill="url(#cu)"/>';
function bruDibuja() {
  const b = cajaT(), c = cajaDe([b.slice(0, 2), b.slice(2), ...recintos(E).filter((r) => contacto(E, r)).flatMap((r) => enPlano(E, r))]), k = encajaB(c, br.paso === 'dibuja' ? Math.max(c[2] - c[0], c[3] - c[1]) * .55 : margenT()); if (!k) return; const r = br.paso === 'tira' && elR(), t = r && contacto(E, r);
  $('#bp').innerHTML = `${br.paso === 'dibuja' ? CUADROS : ''}<g transform="translate(${br.x} ${br.y})">${exSVG(E, k)}${brutoSVG(k, { act: r && r.id, medio: br.paso ? '' : finalT(k) })}${br.paso ? '' : marcasSVG(k)}${t && !r.tira ? `<path class="c1 lat" d="M${junto(E, r, t[0], r.grosor / 2).map((x) => x * k)}L${junto(E, r, t[1], r.grosor / 2).map((x) => x * k)}"/>` : ''}</g><path class="z1"/>`;
}
// El trazo del dedo. vale(): si ahora se dibuja; hecho(puntos en mm, sin convertir): lo que se hace con él
// Tras tocar el plano la pantalla cambia: ese mismo toque no debe pulsar el botón que aparezca debajo
function sinEco() { const no = (e) => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', no, { capture: true, once: true }); setTimeout(() => removeEventListener('click', no, true), 350); }
function dedo(li, vale, hecho) {
  let t = null; const pt = (e) => { const b = li.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  li.addEventListener('pointerdown', (e) => { if (!e.isPrimary || !vale() || e.target.closest('button')) return; li.setPointerCapture(e.pointerId); t = [pt(e)]; $('.z1', li).setAttribute('d', ''); });
  li.addEventListener('pointermove', (e) => { if (!t || !e.isPrimary) return; const p = pt(e), u = t[t.length - 1]; if (Math.hypot(p[0] - u[0], p[1] - u[1]) < 3) return; t.push(p); $('.z1', li).setAttribute('d', 'M' + t.join('L')); });
  li.addEventListener('pointerup', (e) => { if (!t || !e.isPrimary) return; const l = t; t = null; sinEco(); const mal = hecho(l); if (mal) { $('#bt').textContent = mal; $('#bt').className = 'error'; $('.z1', li).setAttribute('d', ''); } });
  li.addEventListener('pointercancel', () => { t = null; $('.z1', li).setAttribute('d', ''); });
}
const mmB = (p) => [(p[0] - br.x) / br.k, (p[1] - br.y) / br.k];
// Un recinto nuevo, o la pared que se tira
function bruTrazo(l) {
  if (br.paso === 'tira') { const r = structuredClone(elR()); if (!ponTira(E, r, l.map(mmB))) return 'Pasa el dedo por encima de la pared marcada en amarillo'; E.recintos = recintos(E).map((x) => x.id === r.id ? r : x); guardar(); return void verBruto(); }
  const v = enderezar(l), r = v ? recintoDe(E, v.map(mmB)) : 'No se ha entendido. Da la vuelta entera y acaba donde empezaste'; if (typeof r === 'string') return r;
  recuerda(); E.recintos = [...recintos(E), r]; br = { paso: 'tira', r: r.id }; guardar(); verBruto();
}
// Pregunta una a una las medidas del recinto, con el croquis de la habitación y el recinto juntos
function bruMide() {
  const r = elR(), qs = preguntasR(E, r); if (!br.l) { const p = pendientesR(E, r); br.l = (p.length ? p : qs).map((q) => q.clave); br.i = 0; br.pte = p.length > 0; }
  const q = qs.find((x) => x.clave === br.l[br.i]); if (!q) return bruSigue(); const v = q.leer(r), n = br.l.length; $('#aviso').classList.remove('on');
  pantallaB('data-a="bruAtras"', `<div class="prg"><i style="width:${(br.i + 1) / n * 100}%"></i></div><h2>${q.titulo}</h2><p class="g">${q.ayuda}</p><label class="nu"><span><input id="las" data-bru inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="≈ ${cota(v)}" value="${r.aprox[q.clave] ? '' : cota(v)}" aria-label="${q.titulo}, en metros">m</span></label><p class="error" id="er" role="alert"></p>`,
    `<button class="pri sec" data-a="bruSalta">Saltar</button><button class="pri" style="flex:1.6" data-a="bruPon">${br.i === n - 1 ? 'Ver cómo queda' : 'Siguiente'}</button>`, '', bruCroquis(r, q), n === 1 ? 'Última medida' : `Medida ${br.i + 1} de ${n}`);
  $('#las').focus({ preventScroll: true }); $('#las').select();
}
function bruCroquis(r, q) {
  const w = 412, h = 280; let s, a, b;
  if (!q.seg) { s = `<path class="al" d="M116 250V40H296V250Z"/><path class="su" d="M90 250H322"/>`; [a, b] = [[206, 248], [206, 42]]; }
  else {
    const c = cajaDe([...vertices(E), ...recintos(E).filter((x) => contacto(E, x)).flatMap((x) => enPlano(E, x))]), g = E.muro, k = Math.min((w - 24) / (c[2] - c[0] + 2 * g), (h - 24) / (c[3] - c[1] + 2 * g)), o = [0, 1].map((i) => ([w, h][i] - (c[i] + c[i + 2]) * k) / 2);
    s = `<g opacity=".6" transform="translate(${o})">${brutoSVG(k, { act: r.id, medidas: false })}</g>`; [a, b] = q.seg.map((p) => p.map((x, i) => x * k + o[i]));
  }
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = l ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : [0, 0], t = (p) => `M${p[0] - u[1] * 9} ${p[1] + u[0] * 9}L${p[0] + u[1] * 9} ${p[1] - u[0] * 9}`, d = `M${a}L${b}${t(a)}${t(b)}`, dentro = (v, i) => Math.max(20, Math.min([w, h][i] - 20, v));
  const c = l >= 48 ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : l ? [b[0] + u[0] * 27, b[1] + u[1] * 27].map(dentro) : [a[0] < w / 2 ? a[0] + 30 : a[0] - 30, a[1]];
  return `<svg class="bru" viewBox="0 0 ${w} ${h}" role="img" aria-label="${q.titulo}">${s}${l ? `<path class="p0" d="${d}"/><path class="p1" d="${d}"/>` : ''}${q.punto ? `<circle class="c3" cx="${a[0]}" cy="${a[1]}" r="8"/>` : ''}<circle class="pc" cx="${c[0]}" cy="${c[1]}" r="17"/><text class="pi" x="${c[0]}" y="${c[1] + 7.5}">?</text></svg>`;
}
// Pasa a la siguiente medida, saltando las que ya salen solas; al acabar, al plano o al recinto que quede por medir
function bruSigue() {
  const r = elR(); while (++br.i < br.l.length) { const q = preguntasR(E, r).find((x) => x.clave === br.l[br.i]); if (q && (!br.pte || r.aprox[q.clave])) return bruMide(); }
  br = { paso: '' }; verBruto();
}
function bruPon() {
  const q = preguntasR(E, elR()).find((x) => x.clave === br.l[br.i]), t = $('#las').value, mm = aMm(t), mal = (v) => { $('#er').textContent = v; $('#las').focus(); }; if (!t.trim()) return mal('Escribe la medida o pulsa Saltar');
  const err = (q.cero && mm === 0 ? '' : medidaMal(mm, q.max)) || medirR(E, br.r, q.clave, mm); if (err) return mal(err); guardar(); bruSigue();
}
async function bruAgrega() {
  if (E.forma === 'I') { avisa('Con paredes torcidas, dibuja entera la forma nueva'); return rForma(); }
  if (finalesDe(P, E).some((f) => !fijo(f)) && !await confirma('¿Agregar un recinto?', 'Esta habitación ya tenía otra forma nueva. Se cambia por la de ahora con el recinto; lo que hayas añadido o movido se conserva.', 'Agregar')) return;
  br = { paso: 'dibuja' }; verBruto();
}
async function bruR(id) {
  const r = recintos(E).find((x) => x.id === id), v = await menu('Recinto nuevo', [['mide', 'ruler', 'Cambiar medidas'], ['tira', 'hammer', 'Cambiar la pared que se tira'], ['quita', 'trash', 'Quitar este recinto', 'bo']]); if (!v || !recintos(E).includes(r)) return;
  if (v === 'quita') { recuerda(); E.recintos = E.recintos.filter((x) => x !== r); if (!E.recintos.length) delete E.recintos; guardar(); verBruto(); return avisa('Recinto quitado', 'Deshacer', recupera); }
  br = { paso: v === 'mide' && r.tira ? 'mide' : 'tira', r: id }; verBruto();
}
const BRUTO = {
  bruAgrega: () => bruAgrega(), bruR: (v) => bruR(v), bruPon: () => bruPon(), bruSalta: () => bruSigue(), bruPaso: () => { br = { paso: '' }; verBruto(); },
  bruMide: () => { const r = br.r || recintos(E).find((x) => !x.tira || pendientesR(E, x).length).id; br = { paso: recintos(E).find((x) => x.id === r).tira ? 'mide' : 'tira', r }; verBruto(); },
  bruAtras: () => { if (br.i) { br.i--; return bruMide(); } br = { paso: 'tira', r: br.r }; verBruto(); },
  bruRepite: () => { E.recintos = recintos(E).filter((x) => x.id !== br.r); if (!E.recintos.length) delete E.recintos; guardar(); br = { paso: 'dibuja' }; verBruto(); },
  bruMas: async () => { const v = await menu('Obra', [['forma', 'path', 'Dibujar entera otra forma, o unir estancias'], ...(finalesDe(P, E).some((f) => !f.igual) ? [['igual', 'arrow-clockwise', 'Volver a la forma de ahora']] : [])]); if (v === 'forma') return rForma(); if (v !== 'igual') return; const e = E; if (!await confirma('¿Volver a la forma de ahora?', 'Se borran los recintos y la forma nueva. Lo que hayas añadido o movido se conserva.', 'Volver') || E !== e) return; delete e.recintos; if (e.reforma) delete e.reforma.distri; rehacer(P, [e]); guardar(); br = { paso: '' }; verBruto(); }
};

/* ---------- Obra: emplazamiento y datos limitantes ---------- */
let zl = 1, lm = null, lmI = 0, lmIni = ''; // lmI: cuál de los puntos, si hay varios; cuánto se aleja el plano; la pregunta en pantalla ('lista' es el resumen)
const LEJOS = () => `<div class="cap"><button data-a="limZoom" data-v="-1">${ic('plus')}Acercar</button><button data-a="limZoom" data-v="1">${ic('corners-out')}Alejar</button></div>`;
// Paredes exteriores, habitación y lo marcado encima. solo: la pregunta que se está contestando
function marcasSVG(k, solo, E2 = E) {
  const E = E2, l = E.lim || {}, ps = paredes(E), c = (p) => p.map((x) => x * k), v = (k2) => !solo || solo === k2 || k2 === 'carga', g = E.muro / 2;
  return (Array.isArray(l.carga) && v('carga') ? l.carga.filter((i) => ps[i]).map((i) => `<path class="lc" stroke-width="${Math.max(3, E.muro * k * .7)}" d="M${c([0, 1].map((j) => ps[i].p[j] + ps[i].n[j] * g))}L${c([0, 1].map((j) => ps[i].q[j] + ps[i].n[j] * g))}"/>`).join('') : '')
    + ['viga', 'pilar'].flatMap((t) => fijosDe(E, t)).map((m) => { const b = cajaMueble(m), w = Math.max(b.w * k, 8), h = Math.max(b.d * k, 8), x = m.x * k, y = m.y * k, on = solo && solo === (m.tipo === 'pilar' ? 'pilares' : 'vigas'); return `<rect class="lp ${m.tipo === 'viga' ? 'vi' : ''}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/>${on ? letrero(x, y - (m.tipo === 'pilar' ? h / 2 + 11 : 0), codigoF(E, m)) : ''}`; }).join('')
    + Object.keys(L_PUNTOS).filter((q) => preguntasL(E).some((x) => x.clave === q)).flatMap((q) => ptsL(E, q).map((p, i) => { const x = p.x * k, y = p.y * k; return `<g class="lq ${solo && solo !== q ? 'ap' : solo && L_VARIOS.includes(q) && i === lmI ? 'on' : ''}"><circle cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y}" dy=".36em">${letraL(E, q, i)}</text></g>`; })).join('');
}
function limDibuja() {
  const q = lm && lm !== 'lista' && preguntasL(E).find((x) => x.clave === lm), ex = lineasE(E), ve = vista.startsWith('emplazamiento'), cu = cajaDe([...vertices(E), ...recintos(E).filter((r) => contacto(E, r)).flatMap((r) => enPlano(E, r))]), T = Math.max(cu[2] - cu[0], cu[3] - cu[1]);
  const cerca = q && ['par', 'pts', 'vig'].includes(q.t), todo = cajaDe([[cu[0], cu[1]], [cu[2], cu[3]], ...(cerca ? [] : ex.flat()), ...(cerca ? [] : Object.keys(L_PUNTOS).flatMap((x) => ptsL(E, x).map((z) => [z.x, z.y])))]);
  const M = Math.max(3500, T * 1.1) * zl ** 2, amplia = [cu[0] - M, cu[1] - M, cu[2] + M, cu[3] + M], k = ve ? encajaB(amplia.map((x, i) => (i < 2 ? Math.min : Math.max)(x, todo[i] + (i < 2 ? -400 : 400))), 0) : cerca || !q ? encajaB(cajaT(), margenT()) : encajaB(todo, (ex.length ? 500 : 3000) * zl ** 2); if (!k) return; // al dibujar no se acerca solo, para seguir con la siguiente
  const p = q && q.t === 'pto' && ptoL(), es = p && (lmEsq = lmEsq || esquinaDe(E, p)), c = (a) => a.map((x) => x * k);
  let s = exSVG(E, k) + brutoSVG(k, { medidas: k > .045, medio: finalT(k) });
  if (p) { const [a, m, b] = [es, [p.x, es[1]], [p.x, p.y]]; s += `<path class="lg" d="M${c(a)}L${c(m)}L${c(b)}"/><circle class="c3" cx="${a[0] * k}" cy="${a[1] * k}" r="6.5"/>`; }
  s += marcasSVG(k, q && q.clave);
  $('#bp').innerHTML = `${ve ? CUADROS : ''}<g transform="translate(${br.x} ${br.y})">${s}</g><path class="z1"/>`;
}
let lmEsq = null; // la esquina desde la que se mide el punto en pantalla
const vigilaB = () => { limDibuja(); new ResizeObserver(() => { if ($('#bl')) limDibuja(); }).observe($('#bl')); };
function verEmpl(otra) {
  if (otra) { zl = 1; lm = null; br = { paso: '' }; } const n = lineasE(E).length;
  pantallaB(SALE(), `<h2>Dibuja las paredes cercanas</h2><p class="g" id="bt" role="status">${n ? `${n === 1 ? '1 pared dibujada' : `${n} paredes dibujadas`}. Sigue con otra, o toca una para quitarla.` : 'Pasa el dedo por cada una: el pasillo, la fachada, la habitación de al lado. No hace falta cerrarlas, es solo para situarse.'}</p>`,
    n ? `<button class="pri sec" data-a="emplQuita">Quitar la última</button><button class="pri" data-a="limites">Seguir</button>` : `<button class="pri sec" data-a="emplSalta">Saltar</button>`, LEJOS());
  vigilaB(); dedo($('#bl'), () => true, (l) => {
    const m = l.map(mmB); if (l.every((p) => Math.hypot(p[0] - l[0][0], p[1] - l[0][1]) < 12)) { const c = lineasE(E).map((v, i) => [cercaDe(v, m[0], true).m, i]).sort((a, b) => a[0] - b[0])[0]; return c && c[0] < 24 / br.k ? LIMITANTES.emplQuita(c[1]) : 'Pasa el dedo a lo largo de la pared, sin tocar solo un punto'; }
    const r = lineaDe(E, m); if (typeof r === 'string') return r; E.empl = [...lineasE(E), r]; guardar(); verEmpl(); });
}
const limPon = (k, v) => { (E.lim ||= {})[k] = v; };
// El punto que se está colocando. De los que puede haber varios, el elegido (lmI)
const ptoL = () => ptsL(E, lm)[L_VARIOS.includes(lm) ? lmI : 0];
function ptoPon(p) { if (!L_VARIOS.includes(lm)) return limPon(lm, p); const l = ptsL(E, lm).slice(); l[Math.min(lmI, l.length)] = p; limPon(lm, l); }
// Las preguntas de una herramienta van juntas. Se entra por la primera sin contestar
const grupoL = (k) => preguntasL(E).filter((q) => DE_ESTR.includes(q.clave) === DE_ESTR.includes(k)), CORTO_L = { carga: 'De carga', pilares: 'Pilares', vigas: 'Vigas', techo: 'Forjado', cuadro: 'Cuadro', bajante: 'Bajantes', fria: 'Agua fría', termo: 'Termo', baja: 'Bajar el suelo', aire: 'Salida de aire', gas: 'Gas', clima: 'Clima', fuera: 'Máquina' };
const limEntra = (k) => !k ? faltanL(E)[0]?.clave || 'lista' : (grupoL(k).find((q) => E.lim?.[q.clave] === undefined) || grupoL(k)[0] || { clave: 'lista' }).clave;
function verLim(otra) {
  if (otra) { zl = 1; lmEsq = null; lmI = 0; br = { paso: '' }; lm = limEntra(lmIni); lmIni = ''; } const qs = preguntasL(E), n = qs.findIndex((x) => x.clave === lm), q = qs[n]; if (!q) return limLista(qs);
  const v = E.lim?.[lm], at = SALE(), prg = subT([...grupoL(lm).map((x) => [x.clave, CORTO_L[x.clave]]), ['lista', 'Resumen']], 'limVer', lm), nose = '<button class="pri sec" data-a="limNose">No lo sé aún</button>', sig = (x = '') => `<button class="pri" style="flex:1.3" data-a="limSigue" ${x}>Siguiente</button>`;
  if (q.t === 'op') { pantallaB(at, `${prg}<h2>${q.titulo}</h2><div class="rc">${q.ops.map(([x, t]) => `<button class="ro" data-a="limOp" data-v="${x}" aria-pressed="${v === x}"><span>${t}</span>${v === x ? ic('check') : ''}</button>`).join('')}</div>`, nose); vigilaB(); return; }
  if (q.t === 'num') {
    pantallaB(at, `${prg}<h2>${q.titulo}</h2><p class="g">${q.ayuda}</p><label class="nu"><span><input id="las" data-lim inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="0,00" value="${typeof v === 'number' ? cota(v) : ''}" aria-label="${q.titulo}, en metros">m</span></label><p class="error" id="er" role="alert"></p>`, nose + sig(), '', limCroquis(lm));
    $('#las').focus({ preventScroll: true }); return;
  }
  if (q.t === 'pto') lmI = Math.min(lmI, Math.max(0, ptsL(E, lm).length - 1)); const ps = paredes(E), pt = q.t === 'pto' && ptoL(), l = Array.isArray(v) ? v : [], es = pt && (lmEsq = lmEsq || esquinaDe(E, pt)), fj = q.t === 'pts' ? fijosDe(E, 'pilar') : q.t === 'vig' ? fijosDe(E, 'viga') : [], txt = q.t === 'par' ? l.length ? l.filter((i) => ps[i]).map((i) => ps[i].nombre).join(', ') : 'Ninguna marcada' : q.t === 'pto' || fj.length ? '' : q.t === 'pts' ? 'Ninguno marcado' : 'Ninguna marcada', va = pt && L_VARIOS.includes(lm);
  const mala = q.t === 'par' && claroL(E).find((x) => x[0] && x[1].includes('de carga')), cam = (k, t) => `<label class="nu ${pt['a' + 'xy'[k]] ? 'ap' : ''}">${t}<span><input data-lp="${k}" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${cota(Math.abs(pt['xy'[k]] - es[k]))}" aria-label="${t}, en metros">m</span></label>`;
  const fijoH = (m) => { const c = codigoF(E, m), vi = m.tipo === 'viga', med = (k, t, x) => `<label class="nu">${t}<span><input data-fj="${m.id}|${k}" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0,00" value="${typeof x === 'number' ? cota(x) : ''}" aria-label="${t} de ${c}, en metros">m</span></label>`; return `<div class="fz pv"><b>${c}</b><div class="lm2">${vi ? med('d', 'Ancho', Math.min(m.w, m.d)) + med('baja', 'Cuánto baja', bajaViga(E, m)) : med('w', 'Ancho', m.w) + med('d', 'Fondo', m.d)}</div><button class="ib" data-a="limFuera" data-v="${m.id}" aria-label="Quitar ${c}">${ic('trash')}</button></div>`; };
  const mas = pt ? `${L_ALTO[lm] ? `<label class="nu ${pt.h === undefined ? 'ap' : ''}">Altura desde el suelo<span><input data-lh inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${cota(pt.h ?? L_ALTO[lm])}" aria-label="Altura desde el suelo, en metros">m</span></label>` : ''}${lm === 'aire' ? `<p class="jt">¿Por dónde sale?</p><div class="ops cu2">${[['conducto', 'Por un conducto'], ['fachada', 'Por la fachada']].map(([x, t]) => `<button data-a="limAire" data-v="${x}" aria-pressed="${pt.q === x}">${t}</button>`).join('')}</div>` : ''}${va ? `<div class="ops">${ptsL(E, lm).length > 1 ? ptsL(E, lm).map((_, i) => `<button data-a="limCual" data-v="${i}" aria-pressed="${i === lmI}">${letraL(E, lm, i)}</button>`).join('') : ''}<button data-a="limQuita">Quitar</button></div><p class="g">Si hay ${lm === 'cuadro' ? 'otro cuadro, toca dónde está' : 'otra bajante, toca dónde está'}. Para mover ${lm === 'cuadro' ? 'uno, arrástralo' : 'una, arrástrala'}.</p>` : ''}` : '';
  pantallaB(at, `${prg}<h2>${q.titulo}</h2>${pt ? `<p class="g" id="bt" role="status">${textoL(E, q)}. Si puedes, mide desde el punto negro y corrígelo.</p><div class="lm2">${cam(0, 'A lo ancho')}${cam(1, 'De arriba abajo')}</div>${mas}` : `<p class="g" id="bt" role="status">${q.ayuda}.</p>${txt ? `<p style="color:var(--t);font-weight:640">${txt}</p>` : ''}`}${fj.map(fijoH).join('')}${mala ? `<div class="falta">${ic('warning')}<span>${escapar(mala[1])}</span></div>` : ''}${q.no && !pt ? `<button class="mas" data-a="limNo">${ic('x')}${q.no}</button>` : ''}`,
    nose + sig(q.t === 'pto' && !pt ? 'disabled' : ''), q.t === 'pto' ? LEJOS() : '');
  vigilaB();
  app.querySelectorAll('[data-lp]').forEach((i) => i.addEventListener('change', () => { const mm = aMm(i.value), t = mm === 0 ? '' : medidaMal(mm); if (t) { i.closest('.nu').classList.add('mal'); return avisa(t); } ptoPon(midePunto(ptoL(), lmEsq, +i.dataset.lp, mm)); guardar(); i.closest('.nu').classList.remove('ap', 'mal'); $('#bt').textContent = `${textoL(E, q)}.`; limDibuja(); }));
  $('[data-lh]')?.addEventListener('change', (e) => { const i = e.target, mm = aMm(i.value), t = mm === 0 ? '' : medidaMal(mm, 10000); i.closest('.nu').classList.toggle('mal', !!t); if (t) return avisa(t); ptoPon({ ...ptoL(), h: mm }); guardar(); i.closest('.nu').classList.remove('ap'); $('#bt').textContent = `${textoL(E, q)}.`; });
  app.querySelectorAll('[data-fj]').forEach((i) => i.addEventListener('change', () => { // el lado que toca la pared no se mueve
    const [id, k] = i.dataset.fj.split('|'), m = E.muebles.find((x) => x.id === id), mm = aMm(i.value), t = medidaMal(mm, 3000); i.closest('.nu').classList.toggle('mal', !!t); if (t || !m) return t && avisa(t); if (k === 'baja') m.baja = mm; else { const d = distancias(E, m), a = cajaMueble(m); m[k] = mm; const b = cajaMueble(m); m.x += (d.izquierda <= d.derecha ? 1 : -1) * (b.w - a.w) / 2; m.y += (d.arriba <= d.abajo ? 1 : -1) * (b.d - a.d) / 2; } guardar(); limDibuja();
  }));
  if (q.t === 'vig') return dedo($('#bl'), () => true, (l) => { const m = vigaDe(E, l.map(mmB)); if (typeof m === 'string') return m; m.nuevo = false; E.muebles.push(m); limPon('vigas', 'si'); guardar(); verLim(); });
  limDedo($('#bl'), q);
}
// Tocar paredes, poner o mover pilares, o llevar un punto con el dedo hasta su sitio
function limDedo(li, q) {
  let on = false, pil = null, a0 = null; const cual = (m) => ptsL(E, q.clave).findIndex((p) => Math.hypot(p.x - m[0], p.y - m[1]) < 26 / br.k), pt = (e) => { const b = li.getBoundingClientRect(); return mmB([e.clientX - b.left, e.clientY - b.top]); }, pone = (e) => { // si hay varios: tocar uno lo elige, arrastrarlo lo mueve y tocar otro sitio pone otro
    const m = pt(e), quieto = Math.hypot(e.clientX - a0[0], e.clientY - a0[1]) < 8, l = ptsL(E, q.clave); lmEsq = null; if (L_VARIOS.includes(q.clave)) { if (quieto && on.i >= 0) { lmI = on.i; return; } lmI = on.i >= 0 ? on.i : l.length; if (lmI > 11) { lmI = 11; return avisa('Ya hay 12 puestos'); } }
    const v = ptoL(); ptoPon({ ...pegaPunto(E, m), ...(v?.h !== undefined ? { h: v.h } : {}), ...(v?.q ? { q: v.q } : {}) });
  };
  li.addEventListener('pointerdown', (e) => { if (!e.isPrimary || e.target.closest('button')) return; document.activeElement?.blur(); on = { i: q.t === 'pto' ? cual(pt(e)) : -1 }; a0 = [e.clientX, e.clientY]; if (q.t === 'pts') { const m = pt(e); pil = fijosDe(E, 'pilar').find((x) => { const b = cajaMueble(x), g = 14 / br.k; return m[0] > b.x - g && m[0] < b.x + b.w + g && m[1] > b.y - g && m[1] < b.y + b.d + g; }); } li.setPointerCapture(e.pointerId); });
  li.addEventListener('pointermove', (e) => { if (on && pil && e.isPrimary && Math.hypot(e.clientX - a0[0], e.clientY - a0[1]) > 8) { llevar(E, pil, ...pt(e)); return limDibuja(); } if (!on || q.t !== 'pto' || !e.isPrimary) return; const m = pt(e), p = pegaPunto(E, m), g = $('#mv') || $('#bp').appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'circle')); g.id = 'mv'; g.setAttribute('class', 'mv'); g.setAttribute('r', 15); g.setAttribute('cx', p.x * br.k + br.x); g.setAttribute('cy', p.y * br.k + br.y); });
  li.addEventListener('pointercancel', () => { on = false; limDibuja(); });
  li.addEventListener('pointerup', (e) => {
    if (!on || !e.isPrimary) return; const m = pt(e);
    if (q.t === 'pto') pone(e);
    else if (q.t === 'par') { const c = paredCercana(E, m), l = Array.isArray(E.lim?.carga) ? E.lim.carga : []; if (c.dist > Math.max(400, 36 / br.k)) return; limPon('carga', l.includes(c.i) ? l.filter((i) => i !== c.i) : [...l, c.i]); }
    else if (!pil) { if (!dentro(E, m, 300)) { on = false; return avisa('Toca dentro de la habitación'); } const x = { id: nuevoId(), tipo: 'pilar', nombre: 'Pilar', w: PILAR, d: PILAR, x: 0, y: 0, rot: 0, nuevo: false }; llevar(E, x, ...m); if (!x.x && !x.y) { on = false; return avisa('Toca un poco más adentro'); } E.muebles.push(x); limPon('pilares', 'si'); }
    else if (Math.hypot(e.clientX - a0[0], e.clientY - a0[1]) < 8) { on = false; return LIMITANTES.limFuera(pil.id); }
    on = false; pil = null; guardar(); verLim();
  });
}
function limCroquis(k) {
  const t = (p) => `M${p[0] - 9} ${p[1]}h18`, f = (s, a, b, n) => { const d = `M${a}L${b}${t(a)}${t(b)}`; return `<svg viewBox="0 0 412 280" role="img" aria-label="${n}">${s}<path class="p0" d="${d}"/><path class="p1" d="${d}"/><circle class="pc" cx="${a[0] + 34}" cy="${(a[1] + b[1]) / 2}" r="17"/><text class="pi" x="${a[0] + 34}" y="${(a[1] + b[1]) / 2 + 7.5}">?</text></svg>`; };
  const tx = (y, v) => `<text class="lt" x="30" y="${y}">${v}</text>`;
  return k === 'techo' ? f(`<path class="fo" d="M20 14H392V44H20Z"/><path class="fo" d="M20 238H392V268H20Z"/><path class="ta" d="M20 84H250"/>${tx(76, 'Falso techo, si hay')}${tx(35, 'Forjado')}`, [320, 46], [320, 236], 'Del suelo al forjado')
    : f(`<path class="al" d="M20 96H392V116H20Z"/><path class="re1" d="M20 116H392V196H20Z"/><path class="fo" d="M20 196H392V256H20Z"/>${tx(84, 'Suelo')}${tx(163, 'Mortero y relleno')}${tx(233, 'Forjado')}`, [300, 98], [300, 194], 'Lo que se puede bajar el suelo');
}
function limLista(qs) {
  lm = 'lista'; const sin = faltanL(E).length;
  pantallaB(SALE(), `<h2>Datos limitantes</h2>${claroL(E).map(([g, t]) => g ? `<div class="falta">${ic('warning')}<span>${escapar(t)}</span></div>` : `<p class="ok">${ic('check')}<span>${escapar(t)}</span></p>`).join('')}${qs.map((q) => `<button class="it" data-a="limVer" data-v="${q.clave}">${L_PUNTOS[q.clave] ? `<i class="ltr">${L_PUNTOS[q.clave][0]}</i>` : ''}<div><small>${L_PUNTOS[q.clave]?.[1] || q.titulo}</small><b>${escapar(textoL(E, q))}</b></div>${ic('pencil-simple')}</button>`).join('')}`,
    `${sin ? `<button class="pri sec" data-a="limVer" data-v="${faltanL(E)[0].clave}">${sin === 1 ? 'Falta 1 dato' : `Faltan ${sin} datos`}</button>` : ''}<button class="pri" data-a="reparto">Seguir</button>`); vigilaB();
}
// La siguiente sin contestar; al acabar, el resumen
function limSigue() {
  const qs = preguntasL(E), q = qs.find((x) => x.clave === lm), err = (t) => { $('#er').textContent = t; $('#las').focus(); };
  if (q.t === 'num') { const t = $('#las').value, mm = aMm(t); if (!t.trim()) return err('Escribe la medida o pulsa «No lo sé aún»'); const m = q.cero && mm === 0 ? '' : medidaMal(mm, q.max) || (lm === 'techo' && mm < 1500 ? 'Parece muy poco: se mide del suelo al techo, en metros' : ''); if (m) return err(m); limPon(lm, mm); }
  else if (q.t === 'par' && !Array.isArray(E.lim?.[lm])) limPon(lm, []); /* ninguna */ else if (['pts', 'vig'].includes(q.t)) limPon(lm, 'si');
  limPasa();
}
// Después de los pilares y las vigas se dibujan las paredes de alrededor, donde van el cuadro y las bajantes
function limPasa() { const de = DE_ESTR.includes(lm); guardar(); lmEsq = null; lmI = 0; zl = 1; lm = preguntasL(E).slice(preguntasL(E).findIndex((x) => x.clave === lm) + 1).concat(preguntasL(E)).find((x) => E.lim?.[x.clave] === undefined)?.clave || 'lista'; if (de && E.empl === undefined && lm !== 'lista' && !DE_ESTR.includes(lm)) return LIMITANTES.empl(); verLim(); }
const LIMITANTES = {
  empl: () => ir(`emplazamiento/${P.id}/${E.id}`), limites: () => ir(`limites/${P.id}/${E.id}`), emplSalta: () => { E.empl = 'no'; guardar(); LIMITANTES.limites(); }, emplQuita: (i) => { const v = lineasE(E), e = E, n = i === undefined || i === '' ? v.length - 1 : +i; E.empl = v.filter((_, j) => j !== n); if (!E.empl.length) delete E.empl; guardar(); verEmpl(); avisa('Pared quitada', 'Deshacer', () => { e.empl = v; guardar(); if (E === e) pintar(); }); },
  limZoom: (v) => { zl = Math.max(.6, Math.min(2.6, zl * (+v > 0 ? 1.3 : 1 / 1.3))); limDibuja(); }, limNose: () => { limPon(lm, NOSE); limPasa(); }, limNo: () => { limPon(lm, 'no'); limPasa(); }, limOp: (v) => { limPon(lm, v); limPasa(); }, limSigue: () => limSigue(), limVer: (v) => { lm = v; lmEsq = null; lmI = 0; zl = 1; verLim(); },
  limCual: (v) => { lmI = +v; lmEsq = null; verLim(); }, limAire: (v) => { ptoPon({ ...ptoL(), q: v }); guardar(); verLim(); }, limQuita: () => { const l = ptsL(E, lm).filter((_, i) => i !== lmI), e = E, k = lm, v = e.lim[k]; if (l.length) limPon(lm, l); else delete E.lim[lm]; lmI = 0; lmEsq = null; guardar(); verLim(); avisa(k === 'cuadro' ? 'Cuadro quitado' : 'Bajante quitada', 'Deshacer', () => { (e.lim ||= {})[k] = v; guardar(); if (E === e) pintar(); }); },
  limFuera: (id) => { const e = E, m = e.muebles.find((x) => x.id === id); if (!m) return; recuerda(); e.muebles = e.muebles.filter((x) => x !== m); guardar(); verLim(); avisa(`${m.nombre} quitad${m.tipo === 'viga' ? 'a' : 'o'}`, 'Deshacer', () => { e.muebles.push(m); guardar(); if (E === e) pintar(); }); }
};

/* ---------- Obra: distribución ---------- */
// El plano final con todo encima. Cada cosa se arrastra desde abajo, o se toca y luego se toca dónde va
let capasR = { cotas: false, zona: false }, arr = null; const girados = new Set(); // arr: lo que se está trayendo con el dedo; girados: lo que se ha girado a mano
const ICP = { cuadro: 'hard-drives', registro: 'square', llave: 'drop', termo: 'shower', agua: 'drop', desague: 'arrow-down', sumidero: 'grid-nine', punto: 'lightbulb', foco: 'lightbulb', espejo: 'lightbulb', interruptor: 'circle', enchufe: 'plug', tv: 'plug', aire: 'snowflake', extractor: 'fan', puerta: 'door', ventana: 'grid-four' };
const origenR = () => fijo(E) ? origen(E) : null, sacaWC = () => ['bano'].includes(E.tipo) || hayDe(E, 'inodoro').length > 0;
// Se ve el suelo pintado con el inodoro en la mano, o si se pide
const conZona = () => bajanteEn(P, E) && (elegido()?.tipo === 'inodoro' || capasR.zona) ? 'inodoro' : '';
// Lo que tiene que caber en pantalla: la estancia y, si no está muy lejos, la bajante
function repPuntos(v, f = E) {
  const c = cajaDe(v), b = bajanteEn(P, f); if (!b) return c; const X = (c[2] - c[0]) * .45, Y = (c[3] - c[1]) * .45;
  return [Math.min(c[0], Math.max(b.x, c[0] - X)), Math.min(c[1], Math.max(b.y, c[1] - Y)), Math.max(c[2], Math.min(b.x, c[2] + X)), Math.max(c[3], Math.min(b.y, c[3] + Y))];
}
function repSuelo(v, k) {
  const t = conZona(); if (!t) return ''; const bs = bajantesDe(P, E), d = v.map((p) => p.map((c) => c * k)).join('L'), rombo = (b, r, c) => { const R = Math.max(...v.map((p) => Math.abs(p[0] - b.x) + Math.abs(p[1] - b.y))) + 1e3; r = Math.min(r, R) * k; const x = b.x * k, y = b.y * k; return `<path class="${c}" d="M${x - r} ${y}L${x} ${y - r}L${x + r} ${y}L${x} ${y + r}Z"/>`; };
  return `<clipPath id="cz"><path d="M${d}Z"/></clipPath><g clip-path="url(#cz)"><path class="zno" d="M${d}Z"/>${['quiza', 'si'].map((q) => bs.map((b) => rombo(b, hastaDonde(t, b)[q], q === 'si' ? 'zsi' : 'zqu')).join('')).join('')}</g>`;
}
// Con una luz o un interruptor elegido, qué enciende qué
function hilosSVG(k) {
  const x = elegido(); if (!x || !esObra(x) || !(LUCES.includes(x.tipo) || x.tipo === 'interruptor')) return '';
  const en = (q) => { if (!enPared(q)) return [q.x * k, q.y * k]; const p = paredes(E)[q.pared]; return p ? [0, 1].map((i) => (p.p[i] + p.d[i] * (q.dist + q.w / 2)) * k - p.n[i] * 10) : [0, 0]; }, i = x.tipo === 'interruptor' ? x : enciendeDe(E, x); if (!i) return '';
  return [...suyas(E, i), ...grupoI(E, i).filter((q) => q !== i)].map((l) => { const [A, B] = [en(i), en(l)], q = [(A[0] + B[0]) / 2 + (B[1] - A[1]) * .18, (A[1] + B[1]) / 2 - (B[0] - A[0]) * .18]; return `<path class="cab" d="M${A}Q${q} ${B}"/>`; }).join('');
}
function repEncimaSVG(k) {
  const x = elegido(); let s = '';
  E.muebles.forEach((m) => { const r = (recolocado(E, m) || m === x) && desagueDe(P, E, m); if (!r) return; const { b } = r, [a, c] = r.de, u = ['ducha', 'banera'].includes(m.tipo) || !(m.rot % 180) ? [b.x, c] : [a, b.y]; s += `<path class="tub ${recolocado(E, m) ? r.s : 'ya'} ${x && x !== m ? 'ap' : ''}" d="M${a * k} ${c * k}L${u[0] * k} ${u[1] * k}L${b.x * k} ${b.y * k}"/>`; });
  return s + hilosSVG(k);
}
// Zonas para el dedo: lo pequeño encima. Las tomas de un aparato van con él y no se tocan sueltas
function repZonas(ps, sitios, k) {
  const pr = poniendo && poniendo.trae, ob = pr ? pr[0] === 'o' && pr[1] : poniendo && poniendo.obra; if (poniendo && !poniendo.une && !poniendo.luces) return (pr ? pr[0] === 'h' : poniendo.tipo) || (ob && OBRA[ob][3] === 'pared') ? ps.map((p) => `<path class="pone" stroke-width="16" d="M${p.p.map((c) => c * k)}L${p.q.map((c) => c * k)}"/>`).join('') : '';
  const su = new Set(obraDe(E).filter((o) => o.mueble).map((o) => o.id));
  return E.muebles.slice().sort((a, b) => b.w * b.d - a.w * a.d).map((m) => { const b = cajaMueble(m), g = Math.max(b.w * k, 40), f = Math.max(b.d * k, 40); return `<rect class="toca" data-m="${m.id}" x="${m.x * k - g / 2}" y="${m.y * k - f / 2}" width="${g}" height="${f}"/>`; }).join('')
    + E.huecos.map((q) => { const p = ps[q.pared]; if (!p) return ''; const u = (a) => [(p.p[0] + p.d[0] * a) * k + p.n[0] * 10, (p.p[1] + p.d[1] * a) * k + p.n[1] * 10]; return `${q.id === sel ? `<path stroke="#f2a922" stroke-width="7" d="M${u(q.dist)}L${u(q.dist + q.ancho)}"/>` : ''}<path class="toca" data-h="${q.id}" stroke-width="34" d="M${u(q.dist)}L${u(q.dist + q.ancho)}"/>`; }).join('')
    + sitios.filter((q) => !su.has(q.id)).map((q) => { const g = Math.max(q.w, 40), f = Math.max(q.h, 40); return `<rect class="toca" data-m="${q.id}" x="${q.x - g / 2}" y="${q.y - f / 2}" width="${g}" height="${f}"/>`; }).join('');
}
function repEncima() {
  const l = problemas(E).filter((q) => q.grave || !arr).map((q) => [q.texto, q.ref, q.grave]).concat(avisosReparto(P, E), avisosObra(E).map((q) => [q.texto, q.ref])), a = l.find((q) => q[2]) || (elegido() ? null : l[0]), b = bajanteEn(P, E);
  $('#enc').innerHTML = poniendo ? guiaLuz() || guiaPon()
    : `<button class="ib enc" data-a="encajar" aria-label="Encajar plano">${ic('corners-out')}</button><div class="cap">${sacaWC() && origenR() ? b ? `<button data-a="repZona" aria-pressed="${!!conZona()}">${ic('toilet')}Dónde cabe</button>` : `<button data-a="repBajante">${ic('drop')}Poner bajante</button>` : ''}<button data-a="repCotas" aria-pressed="${capasR.cotas}">${ic('arrows-horizontal')}Cotas</button></div>`; $('#avT').innerHTML = `${a && !arr && !poniendo ? `<div class="avp"><button class="${a[2] ? 'gra' : ''}" data-a="verAviso" data-v="${a[1]}">${ic('warning')}<span>${escapar(a[0])}${l.length > 1 ? ` (y ${l.length - 1} más)` : ''}</span></button></div>` : ''}`;
}
const LEY = () => { const b = bajanteEn(P, E); return `<div class="ley"><span class="si">Se puede</span><span class="quiza">Puede que sí</span><span class="no">No da la pendiente</span></div><p class="g" style="font-size:14px;margin:6px 0 10px">Según dónde quede la espalda del inodoro.${b.ojo ? ' La bajante está puesta a ojo: mídela para afinar.' : ''}${b.baja === null ? ' Falta saber cuánto se puede bajar el suelo.' : ''} Es orientativo: confírmalo al abrir el suelo.</p>`; };
// Lo que se ofrece en cada herramienta
const PAL_T = { huecos: [['h', 'puerta', 'Puerta'], ['h', 'ventana', 'Ventana'], ['m', 'tabique', 'Tabique']], luz: [['o', 'punto', 'Luz'], ['o', 'foco', 'Foco'], ['o', 'interruptor', 'Interruptor'], ['o', 'enchufe', 'Enchufe'], ['o', 'cuadro', 'Cuadro'], ['o', 'registro', 'Caja']], agua: [['o', 'llave', 'Llave'], ['o', 'termo', 'Caldera'], ['o', 'agua', 'Toma'], ['o', 'desague', 'Desagüe'], ['o', 'sumidero', 'Sumidero']] };
const palT = () => rpM === 'muebles' ? paletaDe(E).filter((q) => q[0] === 'm' && q[1] !== 'tabique') : [...PAL_T[rpM], ...(rpM === 'luz' ? paletaDe(E).filter((q) => ['espejo', 'tv'].includes(q[1])) : [])];
function repHoja() {
  const hay = E.muebles.some((m) => !['pilar', 'viga'].includes(m.tipo) && deDonde(m));
  $('#hj').innerHTML = `${conZona() ? LEY() : `<p class="g" style="font-size:16px;margin-bottom:10px">${{ huecos: 'Arrastra cada cosa a su sitio. Para cambiar una puerta por otra nueva, tócala en el plano.', luz: 'Arrastra luces, enchufes y el cuadro a su sitio.', agua: 'Las tomas de cada sanitario salen solas. Pon aquí por dónde llega el agua.' }[rpM] || 'Arrastra cada cosa a su sitio. El agua y los desagües salen solos.'}</p>`}
    <div class="pal">${palT().map(([k, t, n], i) => `<button data-pal="${i}">${ic(ICP[t] || ICM[t] || 'square')}${n}</button>`).join('')}${rpM === 'huecos' ? '' : `<button data-a="repMas">${ic('plus')}Más</button>`}</div>
    <div class="fila" style="margin-top:12px;gap:10px">${hay && rpM === 'muebles' ? '<button class="pri sec" style="flex:1" data-a="repVacia">Vaciar</button>' : ''}<button class="pri" style="flex:1.6" data-a="repListo">Seguir</button></div>`;
  $('.pal').querySelectorAll('[data-pal]').forEach((b) => trae(b, palT()[+b.dataset.pal]));
}
// Arrastrar desde la lista: hacia el plano se coge; en el otro sentido se pasa la lista. Un toque: se toca luego el sitio
function trae(b, que) {
  let i = null, x = null, on = false;
  const pt = (e) => { const r = $('#li').getBoundingClientRect(); return [((e.clientX - r.left - zoom.x) / zoom.s - dib.x) / dib.k, ((e.clientY - (e.pointerType === 'touch' ? 38 : 0) - r.top - zoom.y) / zoom.s - dib.y) / dib.k]; }; // un poco por encima del dedo, para verlo
  const fuera = () => { quitaCosa(que[0], x); x = null; sel = null; };
  b.addEventListener('pointerdown', (e) => { if (e.isPrimary) { i = [e.clientX, e.clientY]; on = false; if (e.pointerType === 'mouse') b.setPointerCapture(e.pointerId); } });
  b.addEventListener('pointermove', (e) => {
    if (!i || !dib) return; if (!on) { const dy = i[1] - e.clientY, dx = i[0] - e.clientX; if (e.pointerType === 'mouse' ? Math.hypot(dx, dy) < 8 : ANCHO.matches ? dx < 12 || dx < Math.abs(dy) : dy < 12 || dy < Math.abs(dx)) return; on = true; b.setPointerCapture(e.pointerId); recuerda(); arr = que; }
    const hj = $('#hj').getBoundingClientRect(); if (ANCHO.matches ? e.clientX > hj.left : e.clientY > hj.top + 30) { if (x) { fuera(); dibujaPlano(); } return; }
    if (!x) { x = creaCosa(que); meteCosa(que[0], x); sel = x.id; } if (!situaCosa(E, que[0], x, pt(e))) { if (x.x === 0 && x.y === 0) fuera(); } dibujaPlano(); repDice(x);
  });
  const fin = (e, vale) => { if (!i) return; i = null; if (!on) return; arr = null; if (!vale && x) fuera(); const y = x; x = null; if (y) hechoCosa(que[0], y); else { hoja(); dibujaPlano(); } };
  b.addEventListener('pointerup', (e) => fin(e, true)); b.addEventListener('pointercancel', (e) => fin(e, false));
  b.addEventListener('click', () => { if (on) { on = false; return; } sel = null; poniendo = { trae: que }; hoja(); dibujaPlano(); });
}
const meteCosa = (k, x) => (k === 'm' ? E.muebles : k === 'h' ? E.huecos : (E.obra ||= [])).push(x);
function quitaCosa(k, x) { if (!x) return; const q = k === 'm' ? 'muebles' : k === 'h' ? 'huecos' : 'obra'; E[q] = E[q].filter((y) => y !== x); if (k === 'm') E.obra = obraDe(E).filter((o) => o.mueble !== x.id); }
// Mientras se arrastra, lo que se sabe de su sitio se escribe abajo sin rehacer la lista
function repDice(x) { const t = repSem(x), p = $('#hj p.g'); if (t && p) p.outerHTML = `<p class="g" style="font-size:16px;margin-bottom:10px">${t}</p>`; }
function hechoCosa(k, x) {
  if (k === 'h') { ['ancho', 'alto', 'dist'].forEach((c) => { E.aprox[`${x.id}.${c}`] = 1; }); antepechos(E); anota(E, 'huecos', x, 'nuevo'); }
  sel = x.id; guardar(); hoja(); dibujaPlano(); if (k === 'o' && x.tipo === 'espejo') preguntaEspejo(x); if (k === 'o' && x.tipo === 'interruptor') preguntaLuces(x, true);
}
function repPon(que, pt) {
  const x = creaCosa(que), c = paredCercana(E, pt); if ((que[0] === 'h' || (que[0] === 'o' && enPared(x))) && c.dist * dib.k * zoom.s > 70) return avisa('Toca más cerca de una pared'); if (!dentro(E, pt, 300)) return avisa('Toca dentro de la habitación');
  recuerda(); meteCosa(que[0], x); if (!situaCosa(E, que[0], x, pt)) { quitaCosa(que[0], x); return avisa('Toca dentro de la habitación'); } poniendo = null; hechoCosa(que[0], x);
}
function repMueve(x, pt) { situaCosa(E, esObra(x) ? 'o' : esMueble(x) ? 'm' : 'h', x, pt, girados.has(x.id)); if (E.aprox[`${x.id}.ancho`]) E.aprox[`${x.id}.dist`] = 1; refresca(); }
// La frase de color de un aparato con desagüe
function repSem(x) { if (!x || esObra(x) || !DESAGUES[x.tipo]) return ''; const r = desagueDe(P, E, x); if (!r) return ''; return recolocado(E, x) ? `<span class="sem ${r.s}" id="sem"><b>${SEMAFORO[r.s]}</b>${textoD(x, r)}</span>` : `<span class="sem ya" id="sem"><b>Ya está ahí</b>Su desagüe ya funciona. Si lo mueves, se vuelve a mirar</span>`; }
function repDato(x) {
  if (!esObra(x)) return repSem(x); if (x.tipo === 'interruptor') { const l = suyas(E, x); const n = grupoI(E, x).length, t = (l.length ? `Enciende: ${l.length === 1 ? escapar(l[0].nombre.toLowerCase()) : l.length + ' luces'}` : 'Todavía no enciende ninguna luz') + (n > 1 ? `, desde ${n} sitios. Es un ${mecanismo(E, x).toLowerCase()}` : ''); return interruptores(E).length > 1 && lucesDe(E).length ? `<button class="qp" data-a="queLuces">${t}${ic('caret-right')}</button>` : `<span class="qp">${t}</span>`; }
  if (x.tipo === 'espejo') return `<button class="qp" data-a="repEspejo">${suInterruptor(E, x) ? 'Con su propio interruptor' : 'Se enciende con la luz general'}${ic('caret-right')}</button>`;
  if (!LUCES.includes(x.tipo)) return ''; const i = enciendeDe(E, x); return interruptores(E).length > 1 ? `<button class="qp" data-a="repCon">Se enciende con: ${escapar(i ? `${i.nombre.toLowerCase()}, ${paredes(E)[i.pared]?.nombre.toLowerCase() || ''}` : 'ninguno')}${ic('caret-right')}</button>` : i ? '' : '<span class="qp">Le falta un interruptor</span>';
}
// Qué enciende un interruptor: sus luces, o lo mismo que otro. Al ponerlo solo se pregunta si ya hay otro
async function preguntaLuces(i, nuevo) {
  if (nuevo && (interruptores(E).length < 2 || !lucesDe(E).length)) return; if (nuevo) sinEco();
  const otros = interruptores(E).filter((q) => raizDe(E, q) === q && q.id !== raizDe(E, i).id && suyas(E, q).length), dos = grupoI(E, i).length > 1, n = (l) => l.length === 1 ? escapar(l[0].nombre.toLowerCase()) : l.length + ' luces';
  const v = await menu('¿Qué enciende este interruptor?', [...otros.map((q) => [q.id, 'arrows-horizontal', `Lo mismo que el de la ${paredes(E)[q.pared]?.nombre.toLowerCase() || 'otra pared'}, a ${cota(q.dist)} m: ${n(suyas(E, q))}, desde los dos sitios`]), ['luces', 'lightbulb', 'Otras luces: las toco en el plano'], ...(dos ? [['solo', 'x', 'Que ya no vaya con el otro interruptor']] : [])]); if (!v || !obraDe(E).includes(i)) return;
  recuerda(); if (v === 'luces' || v === 'solo') { if (raizDe(E, i) !== i || v === 'solo') sueltaI(E, i); if (v === 'luces') poniendo = { luces: i.id }; } else uneI(E, i, interruptores(E).find((q) => q.id === v)); sel = i.id; guardar(); hoja(); dibujaPlano();
}
function tocaLuz(id) { const i = interruptores(E).find((o) => o.id === poniendo.luces), l = lucesDe(E).find((o) => o.id === id); if (!i || !l) return avisa('Toca una luz'); recuerda(); const mal = cambiaLuz(E, i, l); guardar(); dibujaPlano(); if (mal) avisa(mal); }
function repUne(id) { const i = interruptores(E).find((o) => o.id === id), l = obraDe(E).find((o) => o.id === poniendo.une); if (!i || !l) return avisa('Toca un interruptor'); recuerda(); if (raizDe(E, i) === generalDe(E)) { if (E.enciende) delete E.enciende[l.id]; } else (E.enciende ||= {})[l.id] = raizDe(E, i).id; poniendo = null; sel = l.id; guardar(); hoja(); dibujaPlano(); }
// La luz del espejo, con su dibujo: interruptor propio o con la general
const LAVABO = '<path class="ce" d="M38 118H102V134H38ZM62 134V168M78 134V168"/><rect class="esp" x="42" y="42" width="56" height="58" rx="3"/><path class="ray" d="M34 50l-9-5M32 71H21M34 92l-9 5M106 50l9-5M108 71h11M106 92l9 5"/>', TECLA = (x, y) => `<rect class="tec" x="${x - 9}" y="${y - 12}" width="18" height="24" rx="3"/>`;
async function preguntaEspejo(o) {
  const cr = (s, n) => `<svg viewBox="0 0 220 180" role="img" aria-label="${n}"><path class="ce" d="M8 12H212M8 170H212"/>${LAVABO}${s}</svg>`, solo = !!suInterruptor(E, o);
  const r = await dialogo(`<h2>¿Cómo se enciende la luz del espejo?</h2><div class="dos"><button value="solo" aria-pressed="${solo}">${cr(`${TECLA(140, 96)}<path class="cab" d="M131 96Q118 110 99 92"/>`, 'Interruptor junto al espejo')}Con su interruptor, al lado</button><button value="gen" aria-pressed="${!solo}">${cr(`<path class="ce" d="M150 12V30"/><circle class="lam" cx="150" cy="40" r="10"/>${TECLA(196, 96)}<path class="cab" d="M196 84Q196 40 161 40M187 96Q140 130 99 92"/>`, 'Interruptor de la luz general')}Con la luz general</button></div>`);
  if (!r) return; recuerda(); espejoSolo(E, o, r.v === 'solo'); guardar(); if ($('#li')) { hoja(); dibujaPlano(); }
}
const REPARTO = {
  tool, reparto: () => tool('huecos'),
  repZona: () => { const v = !conZona(); if (!v) sel = null; capasR.zona = v; hoja(); dibujaPlano(); }, repCotas: () => { capasR.cotas = !capasR.cotas; dibujaPlano(); }, repEspejo: () => preguntaEspejo(elegido()), queLuces: () => preguntaLuces(elegido()), repCon: () => { poniendo = { une: sel }; hoja(); dibujaPlano(); },
  repBajante: () => { const e = origen(E); luego = () => LIMITANTES.limVer('bajante'); ir(`limites/${P.id}/${e.id}`); },
  repListo: () => tool({ huecos: 'muebles', muebles: 'luz', luz: 'agua', agua: 'suelo' }[rpM]),
  repMas: () => rpM === 'muebles' ? catalogo() : catalogoObra(rpM === 'luz' ? 'luz+ele' : 'agua'),
  repVacia: () => { recuerda(); E.muebles.filter((m) => !['pilar', 'viga'].includes(m.tipo)).forEach((m) => { const o = deDonde(m); if (o) ponDestino(P, o.e, 'muebles', o.x, 'quita'); }); sel = null; guardar(); hoja(); dibujaPlano(); avisa('Quitados los muebles de ahora', 'Deshacer', recupera); }
};

/* ---------- Obra: suelo, paredes y techo ---------- */
// Un paso por pantalla, siempre con el plano delante. ac: el paso; acDib: lo que se marca con el dedo ('foso' o 'viga')
let azI = null, azS = 0, azK = null, azVisto = false; // el alicatado que se está poniendo, qué superficie se ve de frente y a qué escala
const azG = () => E.azul?.[azI], enAz = () => /^az/.test(ac) && !!azG(), azDe = (g = azG()) => gruposA(E).find((x) => x.g === g);
let ac = 'suelo', acIni = '', acDib = ''; // acIni: por dónde se entra
const enAire = () => ['vent', 'clima'].includes(ac), dibAire = () => { const [q, d] = acDib.split('.'); return QUE_AIRE[q]?.[d === 'pared' ? 2 : 1] || ''; };
const aR = () => E.reforma ||= {}, SUELOS = [['baldosa', 'Baldosa'], ['tarima', 'Tarima o laminado'], ['vinilo', 'Vinílico'], ['micro', 'Microcemento'], ['igual', 'Se queda el de ahora']];
const TECHOS = [['pladur', 'Yeso laminado (pladur)'], ['registrable', 'Placas desmontables'], ['pintar', 'El que hay, pintado'], ['igual', 'Se deja como está']], AZUL = [['techo', 'Hasta el techo'], ['altura', 'Hasta una altura'], ['franja', 'Entre los muebles'], ['no', 'Sin azulejo']];
function pasosA() {
  const r = aR(), l = ['suelo'], pieza = r.sueloN === 'baldosa' || conLama(r.sueloN), az = conAzulejo(r.alic); if (pieza) l.push('medida'); if (pieza && partesF(r.sueloF)) l.push('rejilla');
  l.push('paredes'); if (az && azG()) { l.push('azP', 'azF'); if (partesF(azG().f)) l.push('azV'); } if (r.alic !== 'techo' || paredesDe(E, 'alicP').length < paredes(E).length) l.push('resto'); l.push('techo'); if (r.techoN === 'pladur') l.push('foseado'); l.push('vent', 'clima'); return l;
}
const opsA = (k, l) => `<div class="ops">${l.map(([v, t]) => `<button data-a="acOp" data-v="${k}|${v}" aria-pressed="${aR()[k] === v}">${t}</button>`).join('')}</div>`;
const numA = (k, t, u = 'm') => `<label class="nu">${t}<span><input data-ac="${k}" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0,00" value="${typeof aR()[k] === 'number' ? cota(aR()[k]) : ''}" aria-label="${t}, en metros">${u}</span></label>`;
const intA = (k, si, t, d) => `<label class="int" style="margin-top:4px"><span>${t}${d ? `<small>${d}</small>` : ''}</span><input type="checkbox" data-ai="${k}" ${si ? 'checked' : ''}></label>`;
// Las medidas en fila, de menos a más desperdicio, y la junta debajo
function medidasA(suelo) {
  const r = aR(), g = azG(), l = suelo ? medidasSuelo(E) : medidasPared(E, azDe()?.al.map(({ at, ...x }) => x) || [], g), v = partesF(suelo ? r.sueloF : g.f), es = (x) => v && Math.min(...v) === Math.min(x.w, x.h) && Math.max(...v) === Math.max(x.w, x.h), jk = suelo ? 'sueloJ' : 'formatoJ', j = suelo ? juntaDe(E, true) : g.j / 10;
  l.sort((a, b) => es(b) - es(a) || b.mia - a.mia); // la elegida y la propia, delante
  return `<div class="pal me">${l.map((x) => `<button data-a="acMed" data-v="${x.f}" aria-pressed="${!!es(x)}">${rPieza(x)}<b>${cm(Math.min(x.w, x.h))} × ${cm(Math.max(x.w, x.h))}</b><small>${porciento(x.merma)}</small></button>`).join('')}<button data-a="acPropia">${ic('plus')}<b>Otra medida</b><small>en cm</small></button></div>
    ${suelo && conLama(r.sueloN) ? '' : `<p class="jt">Junta, en mm</p><div class="ops cu4">${[20, 30, 50].map((n) => `<button data-a="acJunta" data-v="${jk}|${n}" aria-pressed="${j === n / 10}">${n / 10}</button>`).join('')}<button data-a="acJuntaOtra" data-v="${jk}" aria-pressed="${![2, 3, 5].includes(j)}">${[2, 3, 5].includes(j) ? 'Otra' : String(j).replace('.', ',')}</button></div>${v && Math.max(...v) > 300 && j < 3 ? '<p class="g" style="font-size:15px">Con piezas de más de 30 cm se recomiendan 3 mm o más.</p>' : ''}`}`;
}
const cuentaS = (q = colocacion(E), ver) => q && despiece([sueloDe(E, true)], q.w, q.h, { ...q, ver });
const textoTira = (d) => `${d.pedir} piezas. ${d.tira ? `Tira más estrecha: ${decimales(d.tira / 10, 1)} cm` : 'Sin cortes'}`;
// El alicatado visto de frente: la superficie que se mira y todas las que lleva
const cuentaA = (ver) => { const { q, al } = azDe(); return { uno: despiece([al[azS]], q.w, q.h, { ...q, ver }), todo: despiece(al, q.w, q.h, q) }; };
const textoA = ({ uno, todo }) => `${uno.piezas} piezas aquí, ${todo.pedir} para pedir en total. ${uno.tira ? `Tira más estrecha: ${decimales(uno.tira / 10, 1)} cm` : 'Sin cortes'}`;
const nombreS = (s) => s.cosa ? s.nombre : s.nombre || paredes(E)[s.pared].nombre;
const nombresA = (al) => { const w = al.filter((s) => !s.cosa), c = [...new Set(al.filter((s) => s.cosa).map((s) => s.cod))]; return [w.length === paredes(E).length ? 'Todas las paredes' : w.length > 2 ? `${w.length} paredes` : w.map((s, i) => i ? s.nombre.toLowerCase() : s.nombre).join(' y '), ...c].filter(Boolean).join(', '); };
const PANT = {
  suelo: () => [`<h2>¿Qué suelo se pone?</h2>${opsA('sueloN', SUELOS)}`, aR().sueloN],
  medida: () => { const v = partesF(aR().sueloF); return [`<h2>Medida ${aR().sueloN === 'baldosa' ? 'de la baldosa' : 'de la lama'}</h2><p class="g">El % es lo que se desperdicia en este suelo.</p>${medidasA(true)}`, v]; },
  rejilla: () => { const q = colocacion(E), d = cuentaS(q); return [`<p class="g" id="bt" role="status" style="margin-top:0">Arrastra la rejilla para elegir dónde empieza. En naranja, lo que se corta.</p><p id="acT" class="${d.tira && d.tira < 50 ? 'mal' : ''}">${textoTira(d)}</p><div class="rj">${q.w === q.h ? '' : `<button data-a="acGira">${ic('arrow-clockwise')}Rotar</button><button data-a="acTraba" aria-pressed="${q.t}">${ic('columns')}Trabado</button>`}<div><b id="acM">${porciento(d.merma)}</b><small>desperdicio</small></div></div>`, true]; },
  paredes: () => {
    const r = aR(), az = conAzulejo(r.alic); if (az && !E.azul?.length && partesF(r.formato)) { E.azul = [{ ...unicoA(E), p: paredesDe(E, 'alicP') }]; sincAzul(E); } const l = az && E.azul || [], gs = l.length ? gruposA(E) : [];
    const que = `${opsA('alic', AZUL.filter((x) => x[0] !== 'franja' || E.tipo === 'cocina'))}${r.alic === 'altura' ? numA('alicH', 'Altura del azulejo') : ''}`; return [`<h2>${l.length ? 'Alicatados' : '¿Se alicatan las paredes?'}</h2>${l.length ? '' : que}${l.map((g, i) => { const x = gs.find((y) => y.g === g), f = partesF(g.f); return `<div class="fz azl"><button class="ro" data-a="azVer" data-v="${i}">${f ? rPieza({ w: f[0], h: f[1] }) : ic('grid-nine')}<span>${nombreA(g)}<small>${x ? `${nombresA(x.al)}. ${m2(x.al.reduce((s, q) => s + netaDe(q), 0))} m²` : 'Sin paredes'}</small></span>${ic('caret-right')}</button><button class="ib" data-a="azQuita" data-v="${i}" aria-label="Quitar este alicatado">${ic('trash')}</button></div>`; }).join('')}
      ${az ? `<button class="mas" data-a="azMas">${ic('plus')}Añadir alicatado en pared</button>${l.length ? '' : '<p class="g">Eliges las paredes, la pieza y cómo queda. Puedes poner varios.</p>'}` : ''}${l.length ? '<p class="jt">Hasta dónde</p>' + que : ''}${az && fijosDe(E, 'pilar').length ? intA('alicC', r.alicC !== 'no', 'Alicatar también los pilares', 'Las caras que salen de la pared') : ''}${r.alic === 'techo' && fijosDe(E, 'viga').length ? intA('alicV', r.alicV !== 'no', 'Alicatar también las vigas', 'Lo que se vea por debajo del techo') : ''}`, r.alic && (!az || l.length) && (r.alic !== 'altura' || typeof r.alicH === 'number')]; },
  azP: () => { const x = azG().p.length + azG().c.length ? azDe() : null; return [`<h2>Toca las paredes de este alicatado</h2><p class="g" id="bt" role="status">${x ? `${nombresA(x.al)}: ${m2(x.al.reduce((s, q) => s + netaDe(q), 0))} m². Para quitar una, tócala otra vez.` : 'Puedes tocar una o varias.'}${fijosDe(E, 'pilar').length + fijosDe(E, 'viga').length ? ' Los pilares y las vigas van con su pared; toca uno para darle este alicatado.' : ''}</p>`, x]; },
  azF: () => [`<h2>Medida del azulejo</h2><p class="g">El % es lo que se desperdicia en estas paredes.</p>${medidasA(false)}`, partesF(azG().f)],
  azV: () => {
    const { g, q, al } = azDe(), n = al.length; azS = Math.min(azS, n - 1); const s = al[azS], d = cuentaA(); return [`<h2>${nombreS(s)}</h2><p id="acT" class="${d.uno.tira && d.uno.tira < 50 ? 'mal' : ''}">${textoA(d)}</p>
      <div class="rj">${q.w === q.h ? '' : `<button data-a="azGira">${ic('arrow-clockwise')}Rotar</button>`}${q.t === 'espiga' ? '' : `<button data-a="azCentra">${ic('arrows-horizontal')}Centrar</button>`}<div><b id="acM">${porciento(d.todo.merma)}</b><small>desperdicio</small></div></div>
      <p class="jt">Colocación</p><div class="ops">${Object.entries(TRABAS).filter(([k]) => k !== 'espiga' || q.w !== q.h).map(([k, t]) => `<button data-a="azTraba" data-v="${k}" aria-pressed="${q.t === k}">${t}</button>`).join('')}</div><p class="g" id="bt" role="status">Arrastra los azulejos para elegir dónde empiezan. En naranja, lo que se corta.${n > 1 && s.cosa?.tipo !== 'viga' ? ' Subir o bajar mueve todas las paredes, para que casen las juntas.' : ''}</p>`, true]; },
  resto: () => { const r = aR(), ro = ponSuelo(E) && r.alic !== 'techo'; return [`<h2>${conAzulejo(r.alic) ? 'Las paredes sin azulejo' : 'Las paredes'}</h2>${opsA('pintar', [['pintar', 'Se pintan'], ['alisar', 'Se alisan y se pintan'], ['no', 'Como están']])}${ro ? intA('rodaN', r.rodaN === 'si', 'Rodapié nuevo') : ''}`, r.pintar]; },
  techo: () => {
    const r = aR(), b = bajaTecho(E); return [`<h2>¿Qué techo lleva?</h2>${opsA('techoN', TECHOS)}${b ? `${numA('techoB', 'Cuánto baja')}<p class="g" id="acB">${textoBaja()}</p>` : ''}${enTecho(E) ? `${intA('techoZ', humeda(E), 'Zona húmeda', humeda(E) ? 'Placa para humedad' : 'Placa normal')}<p class="jt">Un riel cada</p><div class="ops cu3">${[400, 500, 600].map((n) => `<button data-a="acOp" data-v="techoS|${n}" aria-pressed="${rielesCada(E) === n}" ${humeda(E) && n > 400 ? 'disabled' : ''}>${n / 10} cm</button>`).join('')}</div>` : ''}`, r.techoN && (!b || typeof r.techoB === 'number')]; },
  foseado: () => {
    const r = aR(), vs = vigasDe(E), led = metrosLed(E), fs = E.fosos || [], av = avisosTecho(E); if (acDib === 'oscuro') { const l = paredesOscuro(E); return [`<h2>Toca la pared que lleva oscuro</h2><p class="g" id="bt" role="status">${l.length ? `${l.map((i) => paredes(E)[i].nombre).join(', ')}: ${decimales(metrosOscuro(E) / 1000, 1)} m. Para quitar una, tócala otra vez.` : 'Puedes tocar una o varias.'}</p>`]; }
    if (acDib) return [`<h2>${acDib === 'viga' ? 'Pasa el dedo por la viga' : 'Dibuja el foso con el dedo'}</h2><p class="g" id="bt" role="status">${acDib === 'viga' ? 'De un extremo al otro.' : 'Rodea la zona que queda más alta. Sale recta sola.'}</p>`];
    return [`<h2>¿Lleva oscuros o fosos?</h2>${metrosOscuro(E) ? `<div class="fz"><p class="at"><b>Oscuro${r.oscuro === 'led' ? ' donde van las LED' : `: ${paredesOscuro(E).map((i) => paredes(E)[i].nombre.toLowerCase()).join(', ')}`}</b><br>${decimales(metrosOscuro(E) / 1000, 1)} m, con su moldura</p><button class="ib" data-a="acOp" data-v="oscuro|no" aria-label="Quitar oscuro">${ic('trash')}</button></div>` : ''}<button class="mas" data-a="acMarca" data-v="oscuro">${ic('plus')}${paredesOscuro(E).length ? 'Cambiar las paredes con oscuro' : 'Añadir oscuro'}</button>${led && r.oscuro !== 'led' ? `<button class="mas" data-a="acOp" data-v="oscuro|led">${ic('plus')}Oscuro donde van las LED</button>` : ''}
      ${fs.map((f, i) => { const h = subeHasta(E, f); return `<div class="fz"><label class="nu ${h !== null && f.sube > h ? 'mal' : ''}">Foso ${i + 1}, de ${cota(f.w)} × ${cota(f.d)}: sube<span><input data-fz="${i}" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${cota(f.sube)}" aria-label="Cuánto sube el foso ${i + 1}, en metros">m</span></label><button class="ib" data-a="acFuera" data-v="${i}" aria-label="Quitar foso ${i + 1}">${ic('trash')}</button></div>${h === null ? '' : `<p class="g" style="font-size:15px">Ahí puede subir hasta ${cota(h)} m.</p>`}`; }).join('')}
      <button class="mas" data-a="acMarca" data-v="foso">${ic('plus')}Añadir foso</button>${fs.length ? intA('fosoM', r.fosoM !== 'no', 'Moldura de oscuro en los fosos', 'Pieza prefabricada en todo el borde') : ''}<button class="mas" data-a="acMarca" data-v="viga">${ic('plus')}Marcar una viga</button>${vs.some((m) => typeof m.baja !== 'number') ? numA('vigaD', vs.length > 1 ? 'Cuánto bajan las vigas' : 'Cuánto baja la viga') : ''}${av.map((t) => `<div class="falta">${ic('warning')}<span>${escapar(t)}</span></div>`).join('')}`, true];
  }
};
// Lo que hay puesto, con su altura si va en pared, y un botón por cada cosa que se puede añadir
function listaAire(tipos, ques) {
  return airesDe(E, tipos).map((o) => `<div class="fz">${enPared(o) ? `<label class="nu">${escapar(o.nombre)}, ${paredes(E)[o.pared]?.nombre.toLowerCase() || ''}<span><input data-av="${o.id}" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${cota(o.alto)}" aria-label="Altura desde el suelo, en metros">m del suelo</span></label>` : `<p class="at"><b>${escapar(o.nombre)}</b><br>En el techo. ${dondeObra(E, o)}</p>`}${o.nuevo ? `<button class="ib" data-a="acAireFuera" data-v="${o.id}" aria-label="Quitar ${escapar(o.nombre)}">${ic('trash')}</button>` : ''}</div>`).join('')
    + ques.map((q) => `<button class="mas" data-a="acMarca" data-v="${q}.${QUE_AIRE[q][1] ? 'techo' : 'pared'}">${ic('plus')}${QUE_AIRE[q][0]}</button>`).join('');
}
const faltaA = (l) => l.map((t) => `<div class="falta">${ic('warning')}<span>${escapar(t)}</span></div>`).join('');
function marcaAire() {
  const [q, d] = acDib.split('.'), [n, t, p] = QUE_AIRE[q]; return [`<h2>${n}</h2>${t && p ? `<div class="ops">${[['techo', 'En el techo'], ['pared', 'En la pared']].map(([k, x]) => `<button data-a="acMarca" data-v="${q}.${k}" aria-pressed="${d === k}">${x}</button>`).join('')}</div>` : ''}<p class="g" id="bt" role="status">${d === 'pared' ? 'Toca en el plano la pared, en el punto donde va.' : 'Toca en el plano el punto del techo donde va.'}</p>`];
}
Object.assign(PANT, {
  vent: () => { if (acDib) return marcaAire(); const h = humedoHS(E), l = airesDe(E, [...SACA, 'entrada']); return [`<h2>${h ? '¿Por dónde sale el aire?' : '¿Por dónde entra el aire?'}</h2><p class="g">${h ? E.tipo === 'cocina' ? 'Hace falta una rejilla además de la campana, y cada una con su tubo.' : 'Hace falta aunque el baño tenga ventana.' : hayVentana(E) ? 'Por la ventana, si se puede abrir al menos un tercio. Si no, pon una entrada de aire.' : 'No hay ventana en el plano.'}</p>${listaAire([...SACA, 'entrada'], h ? ['reja', 'motor'] : ['entrada'])}${l.length ? faltaA(avisosAire(E).filter((t) => /DB-HS|DC-09|tubo|1,80/.test(t))) : ''}`, h ? airesDe(E, SACA).length : true]; },
  clima: () => { if (acDib) return marcaAire(); const c = aR().climaN, k = DE_CLIMA[c] || []; return [`<h2>¿Lleva aire acondicionado?</h2>${opsA('climaN', CLIMAS)}${k.length ? listaAire(T_CLIMA, k) : ''}${k.length && airesDe(E, T_CLIMA).length ? faltaA(avisosAire(E).filter((t) => /áquina|marcar|tubos/.test(t))) : ''}`, c && c !== NOSE]; }
});
function textoBaja() { const r = aR(), hs = paredes(E).flatMap((q) => alturas(E, q.p, q.q).map((x) => x[1])), ex = obraDe(E).some((o) => o.tipo === 'foco'); return typeof r.techoB === 'number' ? `Quedará a ${cota(Math.min(...hs) + masTecho(E))} m del suelo. ${techoDC(E).split('. ')[1] || ''}` : `Desde el techo de ahora. ${ex ? 'Con focos normales, de 10 a 20 cm.' : 'Focos normales, de 10 a 20 cm; extraplanos, unos 5.'}`; }
const CORTO_A = { suelo: 'Qué suelo', medida: 'Medida', rejilla: 'Colocación', paredes: 'Qué paredes', azP: 'Paredes', azF: 'Medida', azV: 'Cómo queda', resto: 'Las demás', techo: 'Qué techo', foseado: 'Oscuros y fosos', vent: 'Ventilación', clima: 'Clima' };
function verAcab(otra) {
  if (otra) { azI = null; br = { paso: '' }; acDib = ''; ac = acIni || 'suelo'; acIni = ''; } const l = pasosA(); if (!l.includes(ac)) ac = /^az/.test(ac) ? 'paredes' : 'suelo'; const az = enAz(), n = l.indexOf(ac), [hj, vale] = PANT[ac](), sc = !otra && $('.bh')?.dataset.p === ac ? [$('.bh').scrollTop, $('.pal')?.scrollLeft] : null;
  pantallaB(acDib ? 'data-a="acAtras"' : az ? 'data-a="azFin"' : SALE(), `${acDib ? '' : subT(DE_ACAB[herrT()].filter((x) => l.includes(x) && /^az/.test(x) === az).map((x) => [x, CORTO_A[x]]), 'acVer', ac)}${hj}<p class="error" id="er" role="alert"></p>`, acDib ? `<button class="pri ${acDib === 'oscuro' ? '' : 'sec'}" data-a="acMarca" data-v="">${acDib === 'oscuro' ? 'Hecho' : 'Cancelar'}</button>` : `${vale ? '' : '<button class="pri sec" data-a="acNose">No lo sé aún</button>'}<button class="pri" style="flex:1.3" data-a="acSigue" ${vale ? '' : 'disabled'}>${ac === 'azV' ? 'Guardar' : n === l.length - 1 ? 'Listo' : 'Seguir'}</button>`, ac === 'azV' && azDe().al.length > 1 ? `<div class="cap"><button data-a="azOtra" data-v="-1" aria-label="Pared anterior">${ic('arrow-left')}</button><button data-a="azOtra" data-v="1" aria-label="Pared siguiente">${ANCHO.matches ? 'Siguiente' : ''}${ic('caret-right')}</button></div>` : '');
  $('.bh').dataset.p = ac; if (sc) { $('.bh').scrollTop = sc[0]; if ($('.pal')) $('.pal').scrollLeft = 0; }
  acDibuja(); new ResizeObserver(() => { if ($('#bl')) acDibuja(); }).observe($('#bl')); acDedo($('#bl'));
  app.querySelectorAll('[data-ac]').forEach((i) => { i.addEventListener('input', () => { const mm = aMm(i.value), m = medidaMal(mm, i.dataset.ac === 'alicH' ? 5000 : 2000), s = $('[data-a=acSigue]'); if (m) { if (i.dataset.ac !== 'vigaD') s.disabled = true; delete aR()[i.dataset.ac]; } else { aR()[i.dataset.ac] = mm; s.disabled = false; } if ($('#acB')) $('#acB').textContent = textoBaja(); $('#er').textContent = ''; }); i.addEventListener('change', () => { const m = i.value.trim() && medidaMal(aMm(i.value), i.dataset.ac === 'alicH' ? 5000 : 2000); guardar(); if (m) { $('#er').textContent = m; return; } setTimeout(() => { if (i.isConnected) verAcab(); }); }); });
  app.querySelectorAll('[data-fz]').forEach((i) => i.addEventListener('change', () => { const mm = aMm(i.value), f = E.fosos[+i.dataset.fz], h = subeHasta(E, f), m = medidaMal(mm, 2000) || (h !== null && mm > h ? `Ahí solo hay sitio para ${cota(h)} m` : ''); if (m) { i.closest('.nu').classList.add('mal'); $('#er').textContent = m; return avisa(m); } f.sube = mm; guardar(); setTimeout(() => { if (i.isConnected) verAcab(); }); }));
  app.querySelectorAll('[data-av]').forEach((i) => i.addEventListener('change', () => { const mm = aMm(i.value), o = obraDe(E).find((x) => x.id === i.dataset.av), m = medidaMal(mm, 5000) || (mm > techoEnPared(E, o) ? 'Queda por encima del techo' : tapaHueco(E, { ...o, alto: mm }) ? 'A esa altura choca con una puerta o ventana' : ''); if (m) { i.closest('.nu').classList.add('mal'); $('#er').textContent = m; return avisa(m); } o.alto = mm; guardar(); setTimeout(() => { if (i.isConnected) verAcab(); }); }));
  app.querySelectorAll('[data-ai]').forEach((i) => i.addEventListener('change', () => { aR()[i.dataset.ai] = i.checked ? 'si' : 'no'; if (i.dataset.ai === 'techoZ') delete aR().techoS; guardar(); verAcab(); }));
}
// El plano, con lo que toca resaltado en cada paso
function acDibuja() {
  if (ac === 'azV') { if (!azVisto) { azVisto = true; avisa('Arrastra los azulejos para moverlos'); } return azDibuja(); }
  const v = vertices(E), k = encajaB(cajaT(), margenT()); if (!k) return; const te = ['techo', 'foseado', 'vent', 'clima'].includes(ac), rj = ac === 'rejilla', d = dibujar(te ? { ...E, obra: obraDe(E).filter((o) => ['techo', 'linea'].includes(OBRA[o.tipo][3]) || enAire() && T_AIRE.includes(o.tipo)) } : E, { k, letra: 12, muebles: true, cotas: false, nombres: false, obra: te, marcas: te ? { rieles: ac === 'techo' && enTecho(E) } : null, piso: !te }), n = (x) => +(x * k).toFixed(1); let s;
  if (rj) {
    const q = colocacion(E), ver = [], su = sueloDe(E, true); cuentaS(q, ver); const c = `M${v.map((p) => p.map(n)).join('L')}Z`;
    s = `<clipPath id="ca"><path d="${c}"/></clipPath>${aSVG(d.t.filter((x) => !x.m && x.c !== 'junta'), 5)}<g clip-path="url(#ca)">${ver.map((b) => `<rect class="cz" x="${n(b[0])}" y="${n(b[1])}" width="${n(b[2] - b[0])}" height="${n(b[3] - b[1])}"/>`).join('')}${su.fuera.map((f) => `<rect fill="#fff" x="${n(f[0])}" y="${n(f[1])}" width="${n(f[2] - f[0])}" height="${n(f[3] - f[1])}"/>`).join('')}<path class="jz" d="${rejilla(su, q).map((o) => o[0] + o.slice(1).map(n)).join('')}"/></g><g opacity=".3">${aSVG(d.t.filter((x) => x.m), 5)}</g>`;
  } else s = aSVG(d.t, 5);
  if (te) { const c = cajaDe(v), os = ac === 'foseado' ? paredesOscuro(E) : []; os.forEach((i) => { const p = paredes(E)[i]; s += `<path class="oz" d="M${enP(p, 60, -120).map(n)}L${enP(p, p.largo - 60, -120).map(n)}"/>`; }); s += (E.fosos || []).map((f) => enTecho(E) ? `<rect class="fz1" x="${n(f.x)}" y="${n(f.y)}" width="${n(f.w)}" height="${n(f.d)}"/>${letrero(n(f.x + f.w / 2), n(f.y + f.d / 2), '+' + cota(f.sube))}` : '').join(''); s += vigasDe(E).map((m) => { const b = cajaMueble(m); return `<rect class="vz" x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.d)}"/>`; }).join(''); }
  if (ac === 'azP') { const en = azG().p.length + azG().c.length ? azDe()?.al || [] : [], de = (s) => s.cosa ? s.seg : [paredes(E)[s.pared].p, paredes(E)[s.pared].q]; s += paredes(E).map((p) => `<path class="pone" stroke-width="14" style="opacity:.25" d="M${p.p.map(n)}L${p.q.map(n)}"/>`).join('') + en.map(de).map(([a, b]) => `<path class="azs" d="M${a.map(n)}L${b.map(n)}"/>`).join(''); }
  if (acDib.endsWith('.pared') || acDib === 'oscuro') s += paredes(E).map((p) => `<path class="pone" stroke-width="14" ${acDib === 'oscuro' && !paredesOscuro(E).includes(p.i) ? 'style="opacity:.25"' : ''} d="M${p.p.map(n)}L${p.q.map(n)}"/>`).join('');
  $('#bp').innerHTML = `<g transform="translate(${br.x} ${br.y})"><g class="dib">${s}</g>${fondoT(k)}</g><path class="z1"/>`;
}
// La pared de frente, con su despiece, y al lado la planta en pequeño con la pared marcada
function azDibuja() {
  const li = $('#bl'), W = li.clientWidth, H = li.clientHeight, x = azDe(); if (!W || !x) return; const { q, al } = x, s = al[azS], c = cajaDe(s.poli), an = c[2] - c[0], alto = c[3] - c[1], ver = []; cuentaA(ver);
  const lado = W > H * 1.3, m = Math.round(Math.min(lado ? W * .24 : W * .34, lado ? 190 : H * .3)), x0 = lado ? m + 26 : 0, y0 = lado ? 58 : Math.max(m, 52) + 10, k = Math.min((W - x0 - 56) / an, (H - y0 - 44) / alto); if (k <= 0) return;
  const X0 = x0 + (W - x0 - an * k) / 2 + 8, Y0 = y0 + (H - y0 - 30 - alto * k) / 2 + alto * k, X = (v) => +(X0 + (v - c[0]) * k).toFixed(1), Y = (v) => +(Y0 - (v - c[1]) * k).toFixed(1); azK = k;
  const poli = `M${s.poli.map((p) => [X(p[0]), Y(p[1])]).join('L')}Z`, caja = (b, cl, t = '') => { const r = [Math.max(b[0], c[0]), Math.max(b[1], c[1]), Math.min(b[2], c[2]), Math.min(b[3], c[3])]; return r[2] <= r[0] || r[3] <= r[1] ? '' : `<rect class="${cl}" x="${X(r[0])}" y="${Y(r[3])}" width="${((r[2] - r[0]) * k).toFixed(1)}" height="${((r[3] - r[1]) * k).toFixed(1)}"/>${t ? `<text class="lb" x="${X((r[0] + r[2]) / 2)}" y="${Y((r[1] + r[3]) / 2)}" dy=".35em">${t}</text>` : ''}`; };
  const e1 = dibujar(E, { k: 1, letra: 1, muebles: false, cotas: false, nombres: false }).caja, km = m / Math.max(e1[2] - e1[0], e1[3] - e1[1]), pl = dibujar(E, { k: km, letra: 1, muebles: false, cotas: false, nombres: false }), p = paredes(E)[s.pared], [a, b] = (s.cosa ? s.seg : [p.p, p.q]).map((z) => z.map((v, i) => v * km + (s.cosa ? 0 : p.n[i] * E.muro * km / 2)));
  $('#bp').innerHTML = `<clipPath id="ca"><path d="${poli}"/></clipPath><g clip-path="url(#ca)"><path class="azf" d="${poli}"/>${ver.map((r) => caja(r, 'cz')).join('')}<path class="jz" d="${mover(juntasA(s, q), (u, v) => [X(u), Y(v)]).map((o) => o[0] + o.slice(1)).join('')}"/>${s.fuera.map((f) => caja(f, 'azh', f[4] || (f[3] >= 1e6 ? '' : f[1] < 5 ? 'Puerta' : 'Ventana'))).join('')}</g><path class="azb" d="${poli}"/>
    ${letrero(X((c[0] + c[2]) / 2), Y(c[1]) + 16, cota(an))}${letrero(X(c[0]) - 14, Y((c[1] + c[3]) / 2), cota(alto), -90)}
    <g id="azM" class="dib" transform="translate(${10 - pl.caja[0]} ${10 - pl.caja[1]})">${aSVG(pl.t, 5)}<path class="azs" d="M${a}L${b}"/></g>`;
}
function azMueve(e, a, ini) {
  const { g, q, al } = azDe(), s = al[azS], c = cajaDe(s.poli), rep = repiteA(q), k = claveS(s), v = [0, 1].map((i) => {
    const m = [q.w, q.h][i] + q.j; let z = ini[i] + (i ? a[1] - e.clientY : e.clientX - a[0]) / azK; if (!rep) return Math.round(z); // en espiga no hay pieza que pegar a la esquina
    const cerca = [0, c[i + 2] - c[i] + q.j].map((x) => x - z).map((x) => resto(x + m / 2, m) - m / 2).sort((x, y) => Math.abs(x) - Math.abs(y))[0]; if (Math.abs(cerca) < Math.min(7 / azK, m * .12)) z += cerca; return Math.round(resto(z, rep[i]));
  });
  if (s.cosa?.tipo === 'viga') g.x[k] = v; else { g.x[k] = [v[0], 0]; g.y = v[1]; }
}
function acDedo(li) {
  let a = null, ini = null, cola = 0, lleva = null;
  const cerca = (e) => { const b = li.getBoundingClientRect(), p = [e.clientX - b.left - br.x, e.clientY - b.top - br.y]; return dibujoObra(E, { k: br.k, t: 12 }).sitios.filter((s) => airesDe(E).some((o) => o.id === s.id && o.nuevo)).map((s) => [Math.hypot(s.x - p[0], s.y - p[1]), s.id]).filter((s) => s[0] < 30).sort((x, y) => x[0] - y[0])[0]?.[1]; };
  li.addEventListener('pointerdown', (e) => { if (!e.isPrimary || e.target.closest('button')) return; document.activeElement?.blur(); if (acDib && acDib !== 'oscuro') return; a = [e.clientX, e.clientY]; lleva = enAire() ? obraDe(E).find((o) => o.id === cerca(e)) : null; ini = ac === 'azV' ? azDe().al[azS].at : [numDe(E, 'sueloX', 0), numDe(E, 'sueloY', 0)]; li.setPointerCapture(e.pointerId); });
  li.addEventListener('pointermove', (e) => {
    if (a && lleva && e.isPrimary && Math.hypot(e.clientX - a[0], e.clientY - a[1]) > 6) { const b = li.getBoundingClientRect(); situaAire(E, lleva, mmB([e.clientX - b.left, e.clientY - b.top])); return acDibuja(); }
    if (a && ac === 'azV' && e.isPrimary) { azMueve(e, a, ini); if (!cola) cola = requestAnimationFrame(() => { cola = 0; if (ac !== 'azV' || !$('#acM')) return; azDibuja(); const d = cuentaA(); $('#acM').textContent = porciento(d.todo.merma); $('#acT').textContent = textoA(d); $('#acT').className = d.uno.tira && d.uno.tira < 50 ? 'mal' : ''; }); return; }
    if (!a || ac !== 'rejilla' || !e.isPrimary) return; const q = colocacion(E), c = cajaDe(vertices(E));
    ['sueloX', 'sueloY'].forEach((k, i) => { const m = [q.w, q.h][i] + q.j, v = resto(ini[i] + ([e.clientX, e.clientY][i] - a[i]) / br.k, m), fin = resto(c[i + 2] - c[i] + q.j, m), d = (x) => Math.min(Math.abs(v - x), m - Math.abs(v - x)), p = [0, fin].find((x) => d(x) < Math.min(7 / br.k, m * .12)); aR()[k] = Math.round(resto(p ?? v, m)); }); // pieza entera contra una pared: se pega
    if (cola) return; cola = requestAnimationFrame(() => { cola = 0; if (ac !== 'rejilla' || !$('#acM')) return; acDibuja(); const d = cuentaS(); $('#acM').textContent = porciento(d.merma); $('#acT').textContent = textoTira(d); $('#acT').className = d.tira && d.tira < 50 ? 'mal' : ''; });
  });
  const fin = (e) => { if (!a || !e.isPrimary) return; const quieto = Math.hypot(e.clientX - a[0], e.clientY - a[1]) < 10; a = null; sinEco(); if (lleva) { lleva = null; if (!quieto) { guardar(); verAcab(); } return; } if (ac === 'rejilla' || ac === 'azV') return guardar(); const os = acDib === 'oscuro'; if (!quieto || !(os || ac === 'azP')) return;
    const b = li.getBoundingClientRect(), pt = mmB([e.clientX - b.left, e.clientY - b.top]), c = paredCercana(E, pt), l = paredesOscuro(E), m = !os && ['pilar', 'viga'].flatMap((t) => fijosDe(E, t)).find((x) => { const q = cajaMueble(x); return pt[0] > q.x - 40 && pt[0] < q.x + q.w + 40 && pt[1] > q.y - 40 && pt[1] < q.y + q.d + 40; });
    if (m) { if (!alicatadoNuevo({ ...E, azul: null, reforma: { ...aR(), alicP: undefined } }).some((s) => s.cosa?.id === m.id)) return avisa(`${m.tipo === 'pilar' ? 'El pilar' : 'La viga'} no lleva azulejo`); daA(E, azG(), m.id); guardar(); return verAcab(); } if (c.dist > Math.max(400, 36 / br.k)) return; const nl = l.includes(c.i) ? l.filter((i) => i !== c.i) : [...l, c.i].sort((x, y) => x - y); if (os) { aR().oscuro = nl.length ? 'pared' : 'no'; aR().oscuroP = nl; } else daA(E, azG(), c.i); guardar(); verAcab(); };
  li.addEventListener('pointerup', fin); li.addEventListener('pointercancel', () => { a = null; });
  dedo(li, () => !!acDib && acDib !== 'oscuro', (l) => { const m = l.map(mmB); if (dibAire()) { const o = nuevaObra(dibAire()), mal = situaAire(E, o, m[m.length - 1]); if (mal) return mal; (E.obra ||= []).push(o); anota(E, 'obra', o, 'nuevo'); acDib = ''; guardar(); return void verAcab(); }
    const r = acDib === 'viga' ? vigaDe(E, m) : fosoDe(E, m); if (typeof r === 'string') return r; if (acDib === 'viga') { E.muebles.push(r); anota(E, 'muebles', r, 'nuevo'); } else (E.fosos ||= []).push(r); acDib = ''; guardar(); verAcab(); $('.bh').scrollTop = 1e4; });
}
function acSigue() {
  if (ac === 'azV' || ac === 'azF' && !partesF(azG().f)) return ACABADOS.azFin();
  const l = pasosA(), s = l[l.indexOf(ac) + 1]; acDib = ''; if (ac === 'vent') { aR().vent = 'si'; guardar(); } if (s) { ac = s; return verAcab(); } const r = aR(); r.acab = 'si'; if (conAzulejo(r.alic)) r.tamano ||= 't'; guardar(); ACC.reforma();
}
const quitaAire = (e, l) => { e.obra = e.obra.filter((o) => !l.includes(o)); l.forEach((o) => { const c = e.reforma?.[claveQ('obra', o)]; if (c) delete c[o.id]; }); };
const ACABADOS = {
  acVer: (v) => { ac = v; verAcab(); }, acSigue: () => acSigue(),
  acAtras: () => { acDib = ''; verAcab(); },
  acNose: () => { if (enAz()) return ACABADOS.azFin(); const k = { suelo: 'sueloN', medida: 'sueloF', paredes: conAzulejo(aR().alic) ? aR().alic === 'altura' && typeof aR().alicH !== 'number' ? 'alicH' : 'formato' : 'alic', resto: 'pintar', techo: bajaTecho(E) ? 'techoB' : 'techoN', vent: 'vent', clima: 'climaN' }[ac], l = pasosA(), s = l[l.indexOf(ac) + 1]; aR()[k] = NOSE; const t = pasosA(); ac = s && t.includes(s) ? s : t[t.indexOf(ac) + 1] || ac; guardar(); if (!s) return acSigue(); verAcab(); },
  acOp: (v) => {
    const [k, x] = v.split('|'), r = aR(), antes = r[k]; r[k] = k === 'techoS' ? +x : x;
    if (k === 'sueloN' && antes !== x) { ['sueloF', 'sueloFM', 'sueloX', 'sueloY', 'sueloT'].forEach((q) => delete r[q]); if (fijo(E)) deAhora(P, E).forEach((e) => { const o = e.reforma ||= {}; if (x === 'igual') { o.sueloQ = 'no'; delete o.morteroQ; delete o.rodaQ; } else if (o.sueloQ === 'no') delete o.sueloQ; }); }
    if (k === 'climaN' && antes !== x) { // lo de la otra clase de aire ya no vale
      const e = E, vale = (DE_CLIMA[x] || []).flatMap((q) => QUE_AIRE[q].slice(1)), fuera = airesDe(E, T_CLIMA).filter((o) => o.nuevo && !vale.includes(o.tipo)); if (fuera.length) { quitaAire(e, fuera); avisa('Se ha quitado lo que había puesto', 'Deshacer', () => { r.climaN = antes; fuera.forEach((o) => { e.obra.push(o); anota(e, 'obra', o, 'nuevo'); }); guardar(); if (E === e) verAcab(); }); }
    }
    guardar(); verAcab();
  },
  acAireFuera: (id) => { const e = E, o = obraDe(e).find((x) => x.id === id); quitaAire(e, [o]); guardar(); verAcab(); avisa('Quitado', 'Deshacer', () => { e.obra.push(o); anota(e, 'obra', o, 'nuevo'); guardar(); if (E === e) pintar(); }); },
  azMas: () => { const l = E.azul ||= [], u = l[l.length - 1]; l.push({ id: nuevoId(), f: '', j: u ? u.j : JUNTA * 10, t: 'recto', p: [], c: [], y: 0, x: {} }); azI = l.length - 1; azS = 0; ac = 'azP'; verAcab(); },
  azVer: (i) => { azI = +i; azS = 0; const x = azDe(); ac = !x ? 'azP' : x.q ? 'azV' : 'azF'; verAcab(); },
  azFin: () => { E.azul = E.azul.filter((g) => g.p.length || g.c.length); sincAzul(E); azI = null; ac = 'paredes'; guardar(); verAcab(); },
  azQuita: (i) => { const e = E, antes = structuredClone(E.azul); E.azul.splice(+i, 1); sincAzul(E); guardar(); verAcab(); avisa('Alicatado quitado', 'Deshacer', () => { e.azul = antes; sincAzul(e); guardar(); if (E === e) pintar(); }); },
  azOtra: (d) => { const n = azDe().al.length; azS = (azS + +d + n) % n; verAcab(); },
  azGira: () => { const g = azG(); otraPieza(g, g.f.split('x').reverse().join('x')); sincAzul(E); guardar(); verAcab(); },
  azTraba: (t) => { const g = azG(); g.t = t; g.x = {}; g.y = 0; guardar(); verAcab(); },
  azCentra: () => { const { g, q, al } = azDe(), s = al[azS], c = cajaDe(s.poli); g.x[claveS(s)] = [centrada(c[2] - c[0], q), s.at[1]]; guardar(); verAcab(); },
  acMed: (v) => { if (ac === 'azF') { if (azG().f !== v) otraPieza(azG(), v); sincAzul(E); guardar(); return verAcab(); } const r = aR(), k = ac === 'medida' ? 'sueloF' : 'formato'; r[k] = v; if (k === 'sueloF') { delete r.sueloX; delete r.sueloY; } guardar(); verAcab(); },
  acPropia: async () => { const s = ac === 'medida', k = s ? 'sueloF' : 'formato', e = E, m = await pideMedida(E, s, aR(), k); if (!m || E !== e) return; const x = (s ? medidasSuelo(E) : medidasPared(E, azDe().al, azG())).find((q) => q.mia); if (x) ACABADOS.acMed(x.f); },
  acJunta: (v) => { const [k, n] = v.split('|'); if (k === 'formatoJ') { azG().j = +n; sincAzul(E); } else aR()[k] = +n; guardar(); verAcab(); },
  acJuntaOtra: async (k) => { const e = E, leer = (v) => /^\d{1,2}([.,]\d)?$/.test(v.trim()) ? Math.round(+v.trim().replace(',', '.') * 10) : NaN; const d = await dialogo(`<h2>Grosor de la junta</h2><label class="ca">En milímetros<input name="j" inputmode="decimal" autocomplete="off" value="${String(k === 'sueloJ' ? juntaDe(E, true) : azG().j / 10).replace('.', ',')}" required></label><p class="error" id="erM" role="alert"></p><div class="bots"><button class="pri sec" value="no" formnovalidate>Cancelar</button>${boton('si', 'Poner')}</div>`, { listo: (d) => d.addEventListener('submit', (e) => { if (e.submitter?.value === 'no') return; const n = leer(new FormData(e.target).get('j')); if (!(n >= 0 && n <= 200)) { e.preventDefault(); e.stopImmediatePropagation(); $('#erM', d).textContent = 'Escribe los milímetros, entre 0 y 20. Por ejemplo, 1,5'; } }, true) }); if (d && E === e) ACABADOS.acJunta(`${k}|${leer(d.d.j)}`); },
  acGira: () => { const r = aR(); r.sueloF = r.sueloF.split('x').reverse().join('x'); [r.sueloX, r.sueloY] = [numDe(E, 'sueloY', 0), numDe(E, 'sueloX', 0)]; guardar(); verAcab(); },
  acTraba: () => { aR().sueloT = trabada(E) ? 'no' : 'si'; guardar(); verAcab(); }, acMarca: (v) => { if (['foso', 'oscuro'].includes(v) && typeof aR().techoB !== 'number') return avisa('Antes hay que decir cuánto baja el techo'); acDib = v; verAcab(); },
  acFuera: (i) => { const f = E.fosos.splice(+i, 1)[0], e = E; if (!E.fosos.length) delete E.fosos; guardar(); verAcab(); avisa('Foso quitado', 'Deshacer', () => { (e.fosos ||= []).push(f); guardar(); if (E === e) pintar(); }); }
};

/* ---------- Medidas guiadas ---------- */
function verMedir(otra) {
  if (med && med.una) med.una = false; else if (otra || !med || med.e !== E.id) { const pt = preguntas(E).filter((q) => E.aprox[q.clave] && !sobra(E, q.clave)); med = { e: E.id, i: 0, l: (pt.length ? pt : preguntas(E)).map((q) => q.clave) }; }
  const q = preguntas(E).find((x) => x.clave === med.l[med.i]);
  if (!q) { avisa('Las medidas no cuadran. Corrígelas aquí'); return location.replace(`#/plano/${P.id}/${E.id}`); }
  const v = q.leer(E), n = med.l.length; $('#aviso').classList.remove('on');
  app.innerHTML = `<div class="bar"><button class="ib" data-a="medAtras" aria-label="Volver">${ic('arrow-left')}</button><div><b>${escapar(E.nombre)}</b><small>${n === 1 ? 'Cambiar una medida' : `Medida ${med.i + 1} de ${n}`}</small></div></div><div class="di">${croquis(q)}${dibujoPide(q)}</div>
    <div class="pre"><div class="prg"><i style="width:${(med.i + 1) / n * 100}%"></i></div><h1>${q.titulo}</h1><p class="g">${q.ayuda}</p><label class="nu"><span><input id="las" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="${v ? '≈ ' + cota(v) : '0,00'}" value="${E.aprox[q.clave] || !v && !q.cero ? '' : cota(v)}" aria-label="${q.titulo}, en metros">m</span></label><p class="error" id="er" role="alert"></p></div>
    <div class="pie2"><button class="pri sec" data-a="saltar">Saltar</button><button class="pri" style="flex:2" data-a="siguiente">${med.i === n - 1 ? n === 1 ? 'Guardar' : 'Ver el plano' : 'Siguiente'}</button></div>`;
  $('#las').focus({ preventScroll: true }); $('#las').select();
}
// Croquis de la planta con la pared y el hueco por los que se pregunta. El punto es la esquina desde la que se mide
function croquis(q) {
  if (q.vista === 'corte') { // en qué lado de la planta se mide
    const d = dibujar(E, { k: .04, letra: 1, muebles: true, cotas: false }), c = d.caja, eje = E.techo.eje, { o, T } = fondo(E), z = medioEn(E, q.punto, q.clave === 'resto') * .04, x = (Math.max(T * .04, Math.min(T * .96, q.punto)) + o) * .04, m = 9;
    return `<figure class="cro"><svg viewBox="${c[0] - m} ${c[1] - m} ${c[2] - c[0] + 2 * m} ${c[3] - c[1] + 2 * m}" role="img" aria-label="Dónde medir, en la planta"><g class="dib" opacity=".5">${aSVG(d.t, 4)}</g><circle class="c3" cx="${eje ? z : x}" cy="${eje ? x : z}" r="8"/></svg><figcaption>Mide en el punto negro</figcaption></figure>`;
  }
  const o = q.hueco && E.huecos.find((x) => x.id === q.hueco); if (!o) return '';
  const p = paredes(E)[q.vista], d = dibujar(E, { k: .04, letra: 1, muebles: true, cotas: false }), c = d.caja, g = E.muro / 2;
  const pt = (m) => [p.p[0] + p.d[0] * m + p.n[0] * g, p.p[1] + p.d[1] * m + p.n[1] * g].map((x) => x * .04), l = (a, b, cl) => `<path class="${cl}" d="M${pt(a)}L${pt(b)}"/>`;
  const seg = q.campo === 'dist' ? [0, o.dist] : [o.dist, o.dist + o.ancho], e = pt(0), m = 9, W = c[2] - c[0] + 2 * m, H = c[3] - c[1] + 2 * m;
  return `<figure class="cro"><svg viewBox="${c[0] - m} ${c[1] - m} ${W} ${H}" role="img" aria-label="${p.nombre} en la planta"><g class="dib" opacity=".45">${aSVG(d.t, 4)}</g>${l(0, p.largo, 'c1')}${l(...seg, 'c2')}${q.campo === 'dist' ? `<circle class="c3" cx="${e[0]}" cy="${e[1]}" r="6.5"/>` : ''}</svg><figcaption>${p.nombre}</figcaption></figure>`;
}
// Señala en el dibujo la medida que hace falta: en planta, o en la pared vista de frente
function dibujoPide(q) {
  const w = 412, h = 280; let s, a, b;
  if (q.vista === 'planta') {
    const v = vertices(E), x = v.map((p) => p[0]), y = v.map((p) => p[1]), g = E.muro, x0 = Math.min(...x) - g, y0 = Math.min(...y) - g, A = Math.max(...x) + g - x0, B = Math.max(...y) + g - y0, k = Math.min((w - 20) / A, (h - 20) / B), ox = (w - A * k) / 2 - x0 * k, oy = (h - B * k) / 2 - y0 * k;
    s = `<g class="dib" opacity=".5" transform="translate(${ox} ${oy})">${aSVG(dibujar(E, { k, letra: 10, muebles: true }).t, 5)}</g>`; [a, b] = q.seg.map((p) => [p[0] * k + ox, p[1] * k + oy]);
  } else if (q.vista === 'corte') {
    const { T } = fondo(E), H = 210, k = Math.min((w - 60) / T, H / E.alto), ox = (w - T * k) / 2, oy = h - 34, X = (m) => ox + m * k, Y = (m) => oy - m * k, pf = q.clave === 'resto' ? [[0, E.resto]] : perfil(E), pts = [[0, pf[0][1]], ...pf, [T, pf[pf.length - 1][1]]], x = Math.max(14 / k, Math.min(T - 14 / k, q.punto));
    s = `<path class="al" d="M${X(0)} ${oy}${pts.map((p) => `L${X(p[0])} ${Y(p[1])}`).join('')}L${X(T)} ${oy}Z"/><path class="su" d="M${ox - 16} ${oy}H${ox + T * k + 16}"/>` + LADO_TECHO[E.techo.eje].map((v, i) => `<text class="lt" x="${i ? w - 8 : 8}" y="${h - 8}" text-anchor="${i ? 'end' : 'start'}">${['Izquierda', 'Derecha', 'Arriba', 'Abajo'][E.techo.eje * 2 + i]}</text>`).join('');
    [a, b] = [[X(x), Y(0)], [X(x), Y(q.clave === 'resto' ? E.resto : alturaEn(E, x))]];
  } else {
    const p = paredes(E)[q.vista], perf = alturas(E, p.p, p.q), tope = Math.max(...perf.map((x) => x[1])), k = Math.min((w - 50) / p.largo, (h - 40) / tope), ox = (w - p.largo * k) / 2, oy = h - 22, X = (m) => ox + m * k, Y = (m) => oy - m * k, bajo = piesHueco;
    s = `<path class="al" d="M${ox} ${oy}${perf.map((x) => `L${X(x[0])} ${Y(x[1])}`).join('')}L${X(p.largo)} ${oy}Z"/><path class="su" d="M${ox - 16} ${oy}H${ox + p.largo * k + 16}"/>` + E.huecos.filter((o) => o.pared === q.vista).map((o) => { const y1 = Y(bajo(o) + o.alto), c = X(o.dist + o.ancho / 2); return `<g opacity="${!q.hueco || q.hueco === o.id ? 1 : .35}"><rect class="ho" x="${X(o.dist)}" y="${y1}" width="${o.ancho * k}" height="${o.alto * k}"/>${abierto(o) ? '' : o.tipo === 'puerta' ? `<circle class="ho" cx="${X(o.abre.endsWith('derecha') ? o.dist : o.dist + o.ancho) + (o.abre.endsWith('derecha') ? 9 : -9)}" cy="${Y(1000)}" r="3"/>` : `<path class="ho" d="M${c} ${y1}v${o.alto * k}"/>`}</g>`; }).join('');
    const o = q.hueco && E.huecos.find((x) => x.id === q.hueco), m = o && bajo(o) + o.alto / 2;
    [a, b] = !o ? [[X(p.largo * .1), Y(0)], [X(p.largo * .1), Y(tope)]] : q.campo === 'dist' ? [[X(0), Y(m)], [X(o.dist), Y(m)]] : q.campo === 'ancho' ? [[X(o.dist), Y(m)], [X(o.dist + o.ancho), Y(m)]] : q.campo === 'antepecho' ? [[X(o.dist + o.ancho / 2), Y(0)], [X(o.dist + o.ancho / 2), Y(bajo(o))]] : [[X(o.dist + o.ancho / 2), Y(bajo(o))], [X(o.dist + o.ancho / 2), Y(bajo(o) + o.alto)]];
  }
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], t = (p) => `M${p[0] - u[1] * 9} ${p[1] + u[0] * 9}L${p[0] + u[1] * 9} ${p[1] - u[0] * 9}`, d = `M${a}L${b}${t(a)}${t(b)}`, c = l < 48 ? [b[0] + u[0] * 27, b[1] + u[1] * 27] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${q.titulo}">${s}${q.campo === 'dist' ? `<circle class="c3" cx="${a[0]}" cy="${h - 22}" r="8"/>` : ''}<path class="p0" d="${d}"/><path class="p1" d="${d}"/><circle class="pc" cx="${c[0]}" cy="${c[1]}" r="17"/><text class="pi" x="${c[0]}" y="${c[1] + 7.5}">?</text></svg>`;
}
function siguiente() {
  const q = preguntas(E).find((x) => x.clave === med.l[med.i]), t = $('#las').value, mm = aMm(t), mal = (v) => { $('#er').textContent = v; $('#las').focus(); };
  if (!t.trim()) return mal('Escribe la medida o pulsa Saltar');
  const err = q.cero && mm === 0 ? '' : medidaMal(mm, q.max); if (err) return mal(err);
  const c = structuredClone(E); medir(c, preguntas(c).find((x) => x.clave === q.clave), mm); // primero se prueba en una copia
  if (!vertices(c)) return mal('Con esa medida la estancia no cierra. Vuelve a medir');
  if (E.techo && !q.hueco && techoMal(c)) return mal(/^techo/.test(q.clave) ? 'Ese punto no encaja. Vuelve a medir' : techoMal(c).replace(/^.*?: l/, 'L'));
  if (q.hueco) { const h = c.huecos.find((x) => x.id === q.hueco), p = paredes(c)[h.pared]; if (h.tipo === 'ventana' && ['alto', 'antepecho'].includes(q.campo) && piesHueco(h) + h.alto > altoLibre(c, h) && !altosAprox(c)) return mal(`No cabe: el hueco llegaría a ${cota(piesHueco(h) + h.alto)} m y el techo está a ${cota(Math.floor(altoLibre(c, h) / 10) * 10)} m`); if (q.campo === 'antepecho') ; else if (q.campo === 'alto' ? mm > altoLibre(c, h) && !altosAprox(c) : mm > p.largo || (!c.aprox[h.id + (q.campo === 'dist' ? '.ancho' : '.dist')] && h.dist + h.ancho > p.largo)) return mal(q.campo === 'alto' ? E.techo ? `Ahí el techo está a ${cota(Math.floor(altoLibre(c, h) / 10) * 10)} m` : `La estancia mide ${cota(c.alto)} m de alto` : `No cabe: la pared mide ${cota(p.largo)} m`); }
  const antes = q.clave[0] === 'l' && E.lados && E.lados.map((m, i) => !E.aprox['l' + i] && Math.abs(m)); medir(E, q, mm); guardar(); avanza();
  const otra = antes ? E.lados.findIndex((m, i) => antes[i] && 'l' + i !== q.clave && antes[i] !== Math.abs(m)) : -1;
  if (otra >= 0) { const t = `Para que cierre, la pared ${otra + 1} pasa a ${cota(Math.abs(E.lados[otra]))} m`; if (luego) luego = () => avisa(t); else avisa(t); }
}
function avanza() {
  if (med.i < med.l.length - 1) { med.i++; return verMedir(); }
  med = null; const n = pendientes(E).length;
  luego = () => avisa(n ? (n === 1 ? 'Queda 1 medida aproximada' : `Quedan ${n} medidas aproximadas`) : 'Medidas completas');
  location.replace(`#/${vieneDe('obra') ? 'obra' : 'plano'}/${P.id}/${E.id}`);
}
const vieneDe = (v) => pila[pila.length - 2] === `#/${v}/${P.id}/${E.id}`;

/* ---------- PDF ---------- */
// pdf/proyecto/estancia: solo esa · pdf/proyecto/todo: un PDF con todas · pdf/proyecto/cada: un PDF por estancia. Con /obra al final, el planning
const conObra = (p, e) => grupoDe(p, e).some((x) => conReforma(x) || obraDe(x).some((o) => o.nuevo));
let paraPDF = ''; // de quién son las hojas elegidas; vacío, todas
async function verPDF() {
  const p = P, t = { f: [] }, [, , , que, fin] = location.hash.split('/'), plan = fin === 'obra'; pdf = t; app.className = 'pdf'; const antes = pila[pila.length - 2] || '';
  let l = E ? [E] : que === 'cada' ? visibles(p).filter((e) => !plan || conObra(p, e)) : [null]; if (!l.length) l = [null];
  app.innerHTML = `<div class="bar"><button class="ib" data-a="atras" data-v="${/^#\/(obra|plano|estancia)\//.test(antes) || enT(antes) ? antes.slice(2) : 'proyecto/' + P.id}" aria-label="Volver">${ic('arrow-left')}</button><div><b>${escapar(E ? E.nombre : P.nombre)}</b><small id="np">Preparando el PDF…</small></div></div><div class="par" id="par" hidden></div><div class="sc" id="pgs"><div class="girando"></div></div><div class="pie"><button class="pri sec" data-a="pdfVer" disabled>${ic('eye')}Ver</button><button class="pri sec" data-a="pdfGuardar" disabled>${ic('download-simple')}Guardar</button><button class="pri" data-a="pdfCompartir" disabled>${ic('share-network')}Compartir</button></div>`;
  try {
    await document.fonts.load('600 20px Archivo'); let n = 0; const para = new Set();
    for (const e of l) {
      const pags = await hacerPaginas(p, AJ, plan, e, plan && paraPDF); if (pdf !== t || !$('#pgs')) return; pags.para.forEach((x) => para.add(x)); if (!pags.length) continue;
      if (!n) $('#pgs').innerHTML = ''; $('#pgs').insertAdjacentHTML('beforeend', pags.map(paginaSVG).join('')); n += pags.length;
      const base = limpio([p.nombre, e && e.nombre, plan && 'Planning de obra', plan && paraPDF].filter(Boolean).join(' - ')).replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 100), b = await hacerPDF(pags, base); if (pdf !== t || !$('#pgs')) return;
      let nom = base; for (let k = 2; t.f.some((x) => x.name === nom + '.pdf'); k++) nom = `${base} (${k})`; // dos estancias con el mismo nombre
      t.f.push(new File([b], nom + '.pdf', { type: 'application/pdf' }));
    }
    if (para.size > 1) { $('#par').hidden = false; $('#par').innerHTML = ['', ...para].map((x) => `<button data-a="pdfPara" data-v="${x}" aria-pressed="${x === paraPDF}">${x || 'Todo'}</button>`).join(''); $('#par [aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' }); }
    $('#np').textContent = `${plan ? 'Planning de obra' : 'Planos'}, ${t.f.length > 1 ? `${t.f.length} PDF, ` : ''}${n === 1 ? '1 página' : n + ' páginas'} A4`;
    app.querySelectorAll('.pie button').forEach((x) => { x.disabled = false; });
  } catch (e) { console.error(e); if (pdf === t && $('#pgs')) $('#pgs').innerHTML = '<div class="vacio"><b>No se ha podido crear el PDF</b>Vuelve atrás e inténtalo otra vez.</div>'; }
}
// En una estancia, el suyo. En el proyecto, todas juntas o cada una en su PDF
async function pidePDF() {
  const id = P.id, e = E, l = visibles(P), hay = e ? conObra(P, e) : l.some((x) => conObra(P, x)), una = e || l.length < 2;
  const ops = una ? [['/', 'blueprint', 'Planos y mediciones'], ...(hay ? [['/obra', 'list-checks', 'Planning de obra']] : [])] : [['cada/', 'blueprint', 'Planos: un PDF por habitación'], ['todo/', 'file-pdf', 'Planos: todas en un PDF'], ...(hay ? [['cada/obra', 'list-checks', 'Obra: un PDF por habitación'], ['todo/obra', 'hammer', 'Obra: todas en un PDF']] : [])];
  const v = ops.length === 1 ? ops[0][0] : await menu('¿Qué PDF quieres?', ops); if (!v) return;
  const r = `pdf/${id}/${(una ? e ? e.id : 'todo' : '') + v}`.replace(/\/$/, ''); if (v.endsWith('obra')) irObra(r, e ? grupoDe(P, e) : P.estancias); else ir(r);
}
// Antes del PDF de obra se avisa de lo que falta marcar
async function irObra(ruta, es) {
  const l = es.flatMap((e) => olvidos(P, e).map(([d, t]) => [e, d, t])); if (!l.length) return ir(ruta); const varias = new Set(l.map((x) => x[0])).size > 1, [e, d] = l[0];
  const r = await dialogo(`<h2>Falta marcar</h2><ul class="falt">${l.map(([x, , t]) => `<li>${varias ? `<b>${escapar(x.nombre)}.</b> ` : ''}${t}</li>`).join('')}</ul><div class="bots col">${boton('va', 'Marcarlo ahora')}${boton('si', 'Sacar el PDF así', 'sec')}</div>`);
  if (r?.v === 'si') return ir(ruta); if (r) { E = e; tool(d === 'limites' ? 'baja' : /llave|caldera/.test(l[0][2]) ? 'agua' : 'luz'); }
}
const guardaPDF = () => pdf.f.forEach((f, i) => setTimeout(() => descargar(f, f.name), i * 400)); // seguidos, el navegador se salta alguno
function descargar(b, nombre) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }

/* ---------- Ajustes y copias ---------- */
const tam = (b) => b > 1e9 ? decimales(b / 1e9, 1) + ' GB' : b > 1e6 ? Math.round(b / 1e6) + ' MB' : Math.ceil(b / 1e3) + ' KB';
async function verAjustes() {
  const c = (n, t, x) => `<label class="ca">${t}<input data-aj="${n}" value="${escapar(AJ[n] || '')}" maxlength="100" autocomplete="off" ${x || ''}></label>`;
  if (AJ.logo && !AJ.url) Object.defineProperty(AJ, 'url', { value: URL.createObjectURL(AJ.logo), configurable: true, enumerable: false });
  app.innerHTML = `<div class="bar"><button class="ib" data-a="atras" data-v="" aria-label="Volver">${ic('arrow-left')}</button><div><b>Ajustes</b></div></div><div class="sc" style="background:#fff"><div class="aj"><h2 class="s" style="margin-top:12px">Datos para el PDF</h2>${c('empresa', 'Nombre o empresa')}${c('telefono', 'Teléfono', 'type="tel"')}
    <div class="logo">${AJ.logo ? `<img src="${AJ.url}" alt="Logo">` : ''}<button class="mas" data-a="logo">${ic('image')}${AJ.logo ? 'Cambiar' : 'Añadir logo'}</button>${AJ.logo ? `<button class="mas" style="color:var(--r)" data-a="quitarLogo">Quitar</button>` : ''}</div>
    <p class="g" style="font-size:15px;margin-top:12px">Color del PDF</p><div class="op" style="grid-template-columns:repeat(6,1fr);margin-top:4px">${COLORES.map((x, i) => `<label class="co"><input type="radio" name="color" value="${x}" aria-label="Color ${i + 1}" ${x === (AJ.color || COLORES[0]) ? 'checked' : ''}><i style="background:${x}"></i></label>`).join('')}</div>
    <h2 class="s">Copia de seguridad</h2><p class="g">Los proyectos solo están en este aparato: no pasan solos del móvil al ordenador, hay que guardar la copia y restaurarla allí. Guarda una de vez en cuando en Drive.</p><p style="margin-top:8px;font-weight:600">Última copia: ${AJ.copia ? hace(AJ.copia) : 'ninguna'}</p>
    <div class="bots col"><button class="pri" data-a="copiaTodo">${ic('download-simple')}Guardar copia de todo</button><button class="pri sec" data-a="restaurar">${ic('upload-simple')}Restaurar una copia</button></div>
    <h2 class="s">Espacio</h2><div id="esp" class="g">Calculando…</div><h2 class="s">Versión</h2><p class="g" id="ver">Las novedades llegan solas al abrir la app con conexión.</p><div class="bots col"><button class="pri sec" data-a="buscarVersion">${ic('arrow-clockwise')}Buscar actualización</button></div></div></div>`;
  const e = await espacio(); if (!$('#esp')) return;
  $('#esp').innerHTML = e ? `<div class="barra"><i style="width:${Math.max(1, e.usage / e.quota * 100)}%"></i></div>${tam(e.usage)} usados, ${tam(e.quota - e.usage)} disponibles para la app` : 'Este navegador no dice cuánto espacio queda.';
}
const espacio = async () => navigator.storage && navigator.storage.estimate ? navigator.storage.estimate().catch(() => null) : null;
async function avisaEspacio() { const e = await espacio(); if (e && (e.quota - e.usage < 2e8 || e.usage / e.quota > .9)) avisa('Queda poco espacio. Guarda una copia y borra proyectos antiguos', 'Ajustes', () => ir('ajustes')); }
async function copia(l, nombre) {
  avisa('Preparando la copia…');
  try { await cola; const b = await hacerCopia(l, l.length === 1 && nombre ? null : AJ); descargar(b, `Planos ${nombre ? limpio(nombre).replace(/[\\/:*?"<>|]/g, ' ').trim() + ' ' : ''}${hoy()}.planos`); if (!nombre) { AJ.copia = Date.now(); await guardarAjustes(); if (location.hash === '#/ajustes') verAjustes(); else if ($('#lis')) listar(); } avisa(`Copia guardada en Descargas (${tam(b.size)}). Súbela a Drive`); } catch (e) { console.error(e); avisa('No se ha podido hacer la copia'); }
}
function elegirArchivo(accept, f) { const i = document.createElement('input'); i.type = 'file'; i.id = 'archivo-in'; if (accept) i.accept = accept; i.hidden = true; i.onchange = () => { if (i.files[0]) f(i.files[0]); i.remove(); }; i.oncancel = () => i.remove(); document.body.append(i); i.click(); }
async function restaurar(a) {
  let c; try { c = await leerCopia(a); } catch (e) { return avisa(e.message); }
  const rep = c.proyectos.filter((p) => PROYS.some((x) => x.id === p.id)), n = c.proyectos.length, ps = n === 1 ? '1 proyecto' : n + ' proyectos';
  const r = await dialogo(`<h2>Restaurar ${ps}</h2><p>${rep.length ? `${rep.length === 1 ? `«${escapar(rep[0].nombre)}» ya está` : rep.length + ' ya están'} en este móvil. Puedes conservar los dos o sustituirlo${rep.length > 1 ? 's' : ''} por la versión de la copia.` : 'Se añadirán a los que ya tienes.'}</p><div class="bots col">${rep.length ? boton('dos', 'Conservar los dos') + boton('sus', 'Sustituir por la copia', 'pel') : boton('dos', 'Restaurar')}${boton('no', 'Cancelar', 'sec')}</div>`);
  if (!r) return; avisa('Restaurando…');
  try {
    for (const p of c.proyectos) { const ya = PROYS.find((x) => x.id === p.id), q = await restaurarProyecto(p, c.trozos, ya, r.v === 'sus'); PROYS = PROYS.filter((x) => x.id !== q.id).concat(q); }
    const j = c.ajustes; if (j && typeof j === 'object') { ['empresa', 'telefono'].forEach((k) => { if (!AJ[k] && typeof j[k] === 'string') AJ[k] = j[k].slice(0, 100); }); if (!AJ.color && COLORES.includes(j.color)) AJ.color = j.color; const l = c.trozos.get('/logo'); if (!AJ.logo && l) AJ.logo = new Blob([await l.arrayBuffer()], { type: l.type }); await guardarAjustes(); }
    urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); pintar(); avisa(n === 1 ? 'Proyecto restaurado' : ps + ' restaurados');
  } catch (e) { console.error(e); avisa(e.name === 'QuotaExceededError' ? 'No queda espacio para restaurar la copia' : 'No se ha podido restaurar la copia'); pintar(); }
}

/* ---------- Acciones de los botones ---------- */
const ACC = {
  ajustes: () => ir('ajustes'), proyecto: (v) => ir('proyecto/' + v), estancia: (v) => ir(`estancia/${P.id}/${v}`), plano: () => ir(`plano/${P.id}/${E.id}`), medir: () => ir(`medir/${P.id}/${E.id}`), pdf: pidePDF, pdfObra: () => irObra(`pdf/${P.id}/${E.id}/obra`, grupoDe(P, E)), pdfPara: (v) => { paraPDF = v; verPDF(); }, reforma: () => origen(E) ? atras(`reforma/${P.id}/${origen(E).id}`) : ir(`reforma/${P.id}/${E.id}`), rVer: (v) => { rq = v; verReforma(); }, forma: () => ir(`bruto/${P.id}/${(origen(E) || E).id}`), bruto: () => ir(`bruto/${P.id}/${E.id}`), aObra: () => DE_ESTR.every((k) => E.lim?.[k] !== undefined) ? ir(`bruto/${P.id}/${E.id}`) : tool('limites'), otraForma: () => rForma(), ...BRUTO, ...LIMITANTES, rSi: () => { const q = rQ(); rDe(q)[q.clave] = {}; verReforma(); }, rMueve: (v) => { const q = rQ(), x = listaDe(q.e, q.k).find((y) => y.id === v); eligeDestino(q.e, q.k, x); }, quePasa: () => { const o = deDonde(elegido()); if (o) eligeDestino(o.e, o.k, o.x); },
  rAnade: () => { const c = rQ().clave, f = finalesDe(P, E)[0]; vuelta = rq; if (c === 'cosas') luego = catalogo; if (c === 'aguaV') luego = () => catalogoObra('agua'); ir(`${['cosas', 'huecosQ'].includes(c) ? 'plano' : 'obra'}/${P.id}/${f.id}`); }, rNuevo: (v) => { const [i, x, k] = v.split('|'); vuelta = rq; luego = () => { sel = x; hoja(); dibujaPlano(); }; ir(`${k === 'obra' ? 'obra' : 'plano'}/${P.id}/${i}`); },
  verFinal: (v) => { vuelta = 'lista'; ir(`${fijo(P.estancias.find((x) => x.id === v)) ? 'reparto' : 'plano'}/${P.id}/${v}`); }, ...REPARTO, ...ACABADOS, vistaDe: (v) => { if (enObra() === (v === 'obra')) return; pila.pop(); location.replace(`#/${v}/${P.id}/${E.id}`); }, puntos: () => ir(`obra/${P.id}/${E.id}`), rPon: (v) => rResponde(v), rSigue: () => rSigue(), rMedida: () => rMedida(), rNose: () => rResponde(NOSE), rPared: (v) => { const l = rTemp.has(+v); if (l) rTemp.delete(+v); else rTemp.add(+v); $(`[data-rp="${v}"]`).classList.toggle('on', !l); rCuenta(); }, atras,
  filtro: (v) => { filtro = v; listar(); },
  nuevoProyecto: async () => { const p = await editarProyecto(); if (!p) return; PROYS.push(p); await guardar(p); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); ir('proyecto/' + p.id); avisaEspacio(); },
  catalogoObra, editarObra: () => editarObra(elegido()), repartir: () => repartirObra(elegido()),
  otraObra: () => { const { tipo, nombre, nota, nuevo, w, alto } = elegido(); sel = null; poniendo = { obra: tipo, modelo: { nombre, nota, nuevo, ...(OBRA[tipo][3] === 'pared' ? { w, alto } : {}) } }; hoja(); dibujaPlano(); },
  estado: (v) => { P.estado = v; guardar(); pintar(); },
  menuProyecto: async () => {
    const v = await menu(P.nombre, [['editar', 'pencil-simple', 'Editar datos'], ['duplicar', 'copy', 'Duplicar'], ['archivar', 'archive', P.archivado ? 'Sacar del archivo' : 'Archivar'], ['copia', 'download-simple', 'Guardar copia de este proyecto'], ['borrar', 'trash', 'Borrar proyecto', 'bo']]), p = P;
    if (v === 'editar' && await editarProyecto(p)) { await guardar(); pintar(); }
    if (v === 'duplicar') { try { const c = await clonarProyecto(p, p.nombre + ' (copia)'); PROYS.push(c); ir('proyecto/' + c.id); avisa('Proyecto duplicado'); } catch (e) { falloGuardar(e); } }
    if (v === 'archivar') { p.archivado = !p.archivado; await guardar(); avisa(p.archivado ? 'Archivado. Lo tienes en «Archivados»' : 'Vuelve a estar en la lista'); }
    if (v === 'copia') copia([p], p.nombre);
    if (v === 'borrar' && await confirma(`¿Borrar «${p.nombre}»?`, 'Se borran sus estancias, planos y fotos. No se puede recuperar.', 'Borrar')) { await cola; try { await borrarProyecto(p); PROYS = PROYS.filter((x) => x !== p); atras(''); avisa('Proyecto borrado'); } catch (e) { falloGuardar(e); } }
  },
  nuevaEstancia: async () => { const e = await editarEstancia(); if (!e) return; P.estancias.push(e); await guardar(); ir(`estancia/${P.id}/${e.id}`); },
  menuEstancia: async () => {
    const e = E, l = P.estancias, vs = visibles(P), i = vs.indexOf(E), v = await menu(E.nombre, [['editar', 'pencil-simple', 'Nombre, tipo y forma'], ['dibujar', 'path', 'Dibujar la forma con el dedo'], ['pdf', 'file-pdf', 'PDF de esta habitación'], ['duplicar', 'copy', 'Duplicar'], ...(i > 0 ? [['subir', 'arrow-up', 'Mover antes en la lista']] : []), ...(i < vs.length - 1 ? [['bajar', 'arrow-down', 'Mover después en la lista']] : []), ['borrar', 'trash', 'Borrar estancia', 'bo']]);
    if (v === 'editar' && await editarEstancia(e)) { await guardar(); pintar(); }
    if (v === 'pdf') pidePDF();
    if (v === 'dibujar') { const f = await dibujarForma(); if (f) { cambiarForma(e, 'D', f); await guardar(); pintar(); } }
    if (v === 'duplicar') { try { const m = new Map(), fs = finalesDe(P, e).filter((f) => f.de.length === 1), [c, ...cf] = clonarEstancias([e, ...fs], m); c.nombre += ' (copia)'; if (!cf.length && c.reforma) delete c.reforma.final; await duplicarFotos(m); l.splice(Math.max(...[e, ...fs].map((x) => l.indexOf(x))) + 1, 0, c, ...cf); await guardar(); atras('proyecto/' + P.id); avisa('Estancia duplicada'); } catch (x) { falloGuardar(x); } }
    if (v === 'subir' || v === 'bajar') { const j = v === 'subir' ? i - 1 : i + 1; const a = l.indexOf(e), b = l.indexOf(vs[j]); [l[a], l[b]] = [l[b], l[a]]; await guardar(); avisa(`Ahora es la ${j + 1}.ª de ${vs.length}`); }
    if (v === 'borrar' && await confirma(`¿Borrar «${e.nombre}»?`, 'Se borran sus medidas, su plano y sus fotos. No se puede recuperar.', 'Borrar')) { finalesDe(P, e).forEach((x) => { x.de = x.de.filter((q) => q !== e.id); if (!x.de.length) l.splice(l.indexOf(x), 1); }); l.splice(l.indexOf(e), 1); const f = e.fotos.map((x) => x.id); if (f.includes(P.portada)) P.portada = null; const p = P; await guardar(); borrarFotos(f).catch(falloGuardar); atras('proyecto/' + p.id); avisa('Estancia borrada'); }
  },
  fotos: () => vertices(E) ? ir(`fotos/${P.id}/${E.id}`) : avisa('Corrige antes las medidas'), fCamara: (v) => { esqF = null; pedirFotos(true, v); }, fGaleria: (v) => { esqF = null; pedirFotos(false, v); }, fRepite: (v) => { esqF = v; verFotos(); cargarFotos(app); }, fManda: mandaFotos, fPega: pegaFotos,
  camara: () => pedirFotos(true), galeria: () => pedirFotos(false), foto: (v) => { fotoN = +v; pintar(); }, visor,
  paso: (v) => $('#fic').scrollTo({ top: v === 'fic' ? 0 : $('#' + v).offsetTop - 16, behavior: 'smooth' }),
  abrirEn, catalogo, girar: () => { const m = elegido(); m.rot = (m.rot + 90) % 360; girados.add(m.id); const d = distancias(E, m); Object.keys(d).filter((l) => d[l] < 0).forEach((l) => ponerDistancia(E, m, l, 0)); guardar(); if (enObra()) hoja(); if (enRep()) { ponTomas(E); hoja(); } refresca(); }, pegar: () => { pegar(E, elegido()); guardar(); refresca(); }, editarMueble: () => editarMueble(elegido()),
  quitar: () => { const x = elegido(); recuerda(); if (x.tipo === 'interruptor' && esFinal(E)) sueltaI(E, x); const suyo = x.tipo === 'espejo' && esFinal(E) && suInterruptor(E, x); if (suyo) E.obra = E.obra.filter((o) => o !== suyo); E.muebles = E.muebles.filter((m) => m !== x); E.huecos = E.huecos.filter((h) => h !== x); E.obra = obraDe(E).filter((o) => o !== x); CAMPOS_HUECO.forEach((k) => delete E.aprox[x.id + '.' + k]); sel = null; guardar(); hoja(); dibujaPlano(); avisa(`${x.nombre || nomHueco(x)}: quitado del plano`.replace('Puerta: quitado', 'Puerta: quitada').replace('Ventana: quitado', 'Ventana: quitada'), 'Deshacer', recupera); },
  ponerHueco: (v) => { const poner1 = () => { sel = null; poniendo = { tipo: v }; hoja(); dibujaPlano(); }; if ($('#li')) return poner1(); luego = poner1; ir(`plano/${P.id}/${E.id}`); },
  moverPared: () => { const h = elegido(); poniendo = { tipo: h.tipo, h }; hoja(); dibujaPlano(); }, cancelaPoner: () => { poniendo = null; hoja(); dibujaPlano(); },
  abre: () => { const h = elegido(); otroEnSuSitio(h); h.abre = GIROS[(GIROS.indexOf(h.abre) + 1) % GIROS.length]; guardar(); hoja(); dibujaPlano(); },
  hecho: () => { sel = null; if (vuelta && vuelta !== 'lista' && origen(E)) return ACC.reforma(); hoja(); dibujaPlano(); }, encajar: () => { zoom = { x: 0, y: 0, s: 1 }; mueve(); }, capa: (v) => { capas[v] = !capas[v]; dibujaPlano(); },
  techo: async () => { const e = E, t = await marcarTecho(); if (t === undefined) return; ponTecho(e, t); await guardar(); if (!t) { pintar(); return avisa('Techo plano'); }
    med = { e: e.id, i: 0, una: true, l: preguntas(e).map((q) => q.clave).filter((c) => /^(techo|alto$|bajo|resto)/.test(c)) }; ir(`medir/${P.id}/${e.id}`); },
  verAviso: (v) => { if (v === 'techo' && !$('#li')) return ACC.techo(); if (v === 'techo') v = 'alto'; const esta = E.muebles.concat(E.huecos, enObra() || enRep() ? obraDe(E) : []).some((x) => x.id === v); if (!$('#li')) return esta ? abrirEn(v) : ($('[data-c=' + (v in CAMPOS ? v : 'largo') + ']') || $('[data-c]')).focus(); if (esta) { sel = v; hoja(); dibujaPlano(); } else { sel = null; hoja(); const c = $(`[data-c=${v in CAMPOS ? v : 'largo'}]`); if (c) c.focus(); } },
  siguiente, saltar: avanza, medAtras: () => { if (med && med.i) { med.i--; return verMedir(); } atras(`${['plano', 'obra'].find(vieneDe) || 'estancia'}/${P.id}/${E.id}`); },
  pdfVer: async () => { const l = pdf.f, v = l.length > 1 ? await menu('¿Cuál quieres ver?', l.map((f, i) => [String(i), 'file-pdf', escapar(f.name.replace(/\.pdf$/, '').slice(limpio(P.nombre).length + 3) || f.name)])) : 0; if (v === null) return; const f = l[+v], u = URL.createObjectURL(f); if (!open(u, '_blank')) descargar(f, f.name); setTimeout(() => URL.revokeObjectURL(u), 3e5); }, pdfGuardar: () => { guardaPDF(); avisa(pdf.f.length > 1 ? `${pdf.f.length} PDF guardados en Descargas` : 'PDF guardado en Descargas'); },
  pdfCompartir: async () => { const d = { files: pdf.f, title: P.nombre }; if (!navigator.canShare || !navigator.canShare(d)) { guardaPDF(); return avisa(`Aquí no se puede${pdf.f.length > 1 ? 'n' : ''} compartir. ${pdf.f.length > 1 ? 'Los' : 'Lo'} tienes en Descargas`); } try { await navigator.share(d); } catch (e) { if (e.name !== 'AbortError') avisa('No se ha podido compartir. Usa Guardar'); } },
  logo: () => elegirArchivo('image/*', async (a) => { try { const i = await createImageBitmap(a); AJ.logo = await reducir(i, 800, 'image/png'); delete AJ.url; await guardarAjustes(); verAjustes(); } catch (e) { avisa('No se ha podido leer esa imagen'); } }), quitarLogo: async () => { AJ.logo = null; delete AJ.url; await guardarAjustes(); verAjustes(); },
  copiaTodo: () => copia(PROYS), copiaLuego: async () => { AJ.luego = Date.now(); await guardarAjustes(); listar(); }, buscarVersion, restaurar: () => elegirArchivo('', restaurar)
};
app.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACC[b.dataset.a](b.dataset.v); });
app.addEventListener('input', (e) => { const t = e.target; if (t.id === 'q') { busca = t.value; listar(); } if (t.id === 'nota') { E.nota = t.value; guardar(); } if (t.dataset.aj) { AJ[t.dataset.aj] = t.value.trim(); guardarAjustes(); } if (t.id === 'las') $('#er').textContent = ''; });
app.addEventListener('change', (e) => { const t = e.target; if (t.dataset.c) cambiaCampo(t); if (t.name === 'color') { AJ.color = t.value; guardarAjustes(); } });
app.addEventListener('focusin', (e) => { if (e.target.matches('input[data-c]')) e.target.select(); });
// Con teclado, en el plano: Supr quita, Esc suelta y Ctrl+Z deshace
document.addEventListener('keydown', (e) => {
  if (!$('#li') || $('dialog[open]') || e.target.matches?.('input,textarea,select')) return; const x = elegido();
  if (['Delete', 'Backspace'].includes(e.key) && x) ACC.quitar(); else if (e.key === 'Escape' && poniendo) ACC.cancelaPoner(); else if (e.key === 'Escape' && x) ACC.hecho(); else if ((e.ctrlKey || e.metaKey) && e.key === 'z' && deshacer) recupera(); else return; e.preventDefault();
});
app.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || !e.target.matches('input')) return; e.preventDefault(); if (e.target.id === 'rn') rSigue(); else if (e.target.id === 'las') (e.target.dataset.lim !== undefined ? limSigue : e.target.dataset.bru === undefined ? siguiente : bruPon)(); else e.target.blur(); });

/* ---------- Arranque ---------- */
let reg = null;
async function actualizar() {
  if (!reg || !reg.waiting) return; await cola; // antes se termina de guardar
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); reg.waiting.postMessage('actualizar');
}
async function buscarVersion() {
  if (!reg) return avisa('No se puede buscar ahora'); if (reg.waiting) return actualizar();
  avisa('Buscando…'); try { await reg.update(); } catch (e) { return avisa('No hay conexión. Inténtalo más tarde'); }
  const w = reg.installing; if (!w) return reg.waiting ? actualizar() : avisa('Ya tienes la última versión');
  avisa('Descargando la versión nueva…'); w.addEventListener('statechange', () => { if (w.state === 'installed') actualizar(); if (w.state === 'redundant') avisa('No se ha podido descargar. Inténtalo más tarde'); });
}
(async () => {
  try {
    [PROYS, AJ] = await Promise.all([leerTodos('proyectos'), leer('ajustes', 'a').then((a) => a || { id: 'a' })]);
    if (!AJ.sembrado) { try { if (!PROYS.length) PROYS.push(await sembrarEjemplo()); AJ.sembrado = true; await guardarAjustes(); } catch (e) { console.error(e); } } // el ejemplo aparece una sola vez
    PROYS.forEach((p) => { p.estancias.forEach((e) => pasaPilares(ponTomas(antepechos(modernizar(e))) || e)); cuadra(p); });
    pintar(); avisaEspacio();
  } catch (e) { console.error(e); app.innerHTML = '<div class="vacio"><b>No se pueden abrir los datos</b>Cierra las demás ventanas de Planos y vuelve a abrirla. Si estás en modo incógnito, usa una ventana normal.</div>'; }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then((r) => {
    reg = r; let visto = Date.now();
    // Recién abierta no hay nada a medias: la versión nueva entra sola. Después se avisa y decide quien la usa
    const nueva = (w) => { if (!w || !navigator.serviceWorker.controller) return; if (Date.now() - visto < 6000 && !document.querySelector('dialog') && !location.hash.replace(/^#\/?/, '')) actualizar(); else avisa('Hay una versión nueva', 'Actualizar', actualizar); };
    nueva(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') nueva(w); }); });
    // Al volver a la app desde segundo plano también se mira si hay versión nueva
    document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (r.waiting) nueva(r.waiting); else r.update().catch(() => {}); });
  }).catch(() => {});
})();
