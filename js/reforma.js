/* ---- Planning de obra ---- Preguntas sobre qué se quita y qué se pone, y las cantidades que salen de las medidas. Sin precios.
   e.reforma y p.reforma = { clave: respuesta }. 'nose' es «todavía no lo sé». Medidas en mm; paredes, por su número; destinos, { id: qué pasa }. */
const R_NUM = ['techoCam', 'alicHayH', 'tabM', 'duchaF', 'wcM', 'techoB', 'alicH', 'nLuz', 'nEnch', 'cuadroM'], R_PAR = ['alicHayP', 'tirar', 'alicP', 'nuevas'], R_DES = ['cosas', 'huecosQ', 'luzV'], R_CASA = ['anio', 'vive', 'sacar'];
const R_OP = ['techoHay', 'techoQ', 'sueloQ', 'morteroQ', 'rodaQ', 'alicHay', 'alicQ', 'tabN', 'ducha', 'imper', 'agua', 'luz', 'gas', 'techoN', 'alic', 'tamano', 'formato', 'pintar', 'sueloN', 'sueloF', 'rodaN', 'distri', 'final'];
// Lo que se pregunta sobre el plano final cuando cambia la distribución: en la estancia de ahora no cuenta
const R_NUEVO = ['tabN', 'tabM', 'ducha', 'duchaF', 'imper', 'wcM', 'agua', 'luz', 'cuadroM', 'gas', 'techoN', 'techoB', 'alic', 'alicH', 'alicP', 'tamano', 'formato', 'pintar', 'sueloN', 'sueloF', 'rodaN'];
const DESTINOS = { queda: 'Se queda', cambia: 'Se cambia por otro', mueve: 'Se cambia de sitio', quita: 'Se quita', nuevo: 'Es nuevo' }, DESTINOS_H = { queda: 'Se queda', cambia: 'Se cambia por otra', quita: 'Se quita y se tapa', nuevo: 'Hay que abrirla' };
const DESTINOS_F = { queda: 'Ya está en su sitio', mueve: 'Es de antes, cambia de sitio', cambia: 'Es nuevo, donde el de antes', nuevo: 'Es nuevo, en otro sitio' }, DESTINOS_HF = { queda: 'Ya está', nuevo: 'Es nueva' }, DESTINOS_L = { queda: 'Se queda', mueve: 'Se cambia de sitio', quita: 'Se quita' };
const SINO = [['si', 'Sí'], ['no', 'No']], NOSE = 'nose';
// sitio: dónde estaba antes de la reforma. En el plano final, si se arrastra a otro lado, deja de estar «en su sitio»
const destino = (e, m) => { const d = e.reforma?.cosas?.[m.id] || (m.nuevo ? 'nuevo' : 'queda'); return m.sitio && Math.hypot(m.x - m.sitio[0], m.y - m.sitio[1]) > 100 ? { queda: 'mueve', cambia: 'nuevo' }[d] || d : d; };
const destinoH = (e, h) => e.reforma?.huecosQ?.[h.id] || 'queda';
const seVa = (d) => ['quita', 'cambia', 'mueve'].includes(d), hayDe = (e, ...t) => e.muebles.filter((m) => t.includes(m.tipo));
/* ---- Plano final ---- Cuando cambia la distribución, cómo queda es otra estancia más, con de: [las de ahora que ocupa].
   En las de ahora solo se calcula lo que se quita; en la final, lo que se pone. */
const esFinal = (e) => Array.isArray(e.de), aparte = (e) => !esFinal(e) && e.reforma?.distri === 'nueva', finalesDe = (p, e) => p.estancias.filter((x) => esFinal(x) && x.de.includes(e.id));
const respuestas = (e) => aparte(e) ? Object.fromEntries(Object.entries(e.reforma).filter(([k]) => !R_NUEVO.includes(k))) : e.reforma || {};
const ponSuelo = (e) => { const r = respuestas(e); return !!r.sueloN && (esFinal(e) ? !['igual', NOSE].includes(r.sueloN) : ['quitar', 'encima'].includes(r.sueloQ)); };
// l: estancias de ahora que ocupa. v: contorno dibujado; si falta, se parte de la primera tal como está, sin lo que se quita
function crearFinal(l, nombre, v) {
  const a = l[0], alto = a.alto + (a.reforma?.techoHay === 'si' && a.reforma?.techoQ === 'si' ? numDe(a, 'techoCam', 0) : 0); let e;
  if (v) {
    e = nuevaEstancia(a.tipo, nombre); const s = l.reduce((t, x) => t + (mediciones(x)?.suelo || 0), 0); e.largo = e.ancho = Math.round(Math.sqrt(s) * 1.2 / 50) * 50 || e.largo; cambiarForma(e, 'D', v);
    if (!a.aprox.alto && !a.techo) delete e.aprox.alto;
    // Lo que no se quita pasa al plano nuevo, a la misma distancia de su pared. Varias estancias se reparten a lo largo
    const T = [0, 1].map((k) => Math.max(...vertices(e).map((q) => q[k]))), k = T[0] >= T[1] ? 0 : 1, caja = (x) => cajaDe(vertices(x) || [[0, 0], [x.largo, x.ancho]]), tot = l.reduce((s, x) => { const c = caja(x); return s + c[2 + k] - c[k]; }, 0); let van = 0; e.reforma = { cosas: {} };
    l.forEach((x) => {
      const c = caja(x), F = [0, 1].map((j) => j === k ? T[j] * (c[2 + j] - c[j]) / tot : T[j]), o = [0, 1].map((j) => j === k ? van : 0); van += F[k];
      x.muebles.filter((m) => destino(x, m) !== 'quita').forEach((m) => {
        const d = destino(x, m), n = { ...structuredClone(m), id: nuevoId(), nuevo: ['cambia', 'nuevo'].includes(d) }, q = [m.x, m.y].map((v, j) => { const a = v - c[j], b = c[2 + j] - v; return Math.max(0, Math.min(F[j], a <= b ? a : F[j] - b)) + o[j]; }); delete n.tomas; delete n.sitio;
        n.x = Math.round(q[0]); n.y = Math.round(q[1]); if (!cabeMueble(e, n)) llevar(e, n, n.x, n.y); e.muebles.push(n); if (['mueve', 'cambia'].includes(d)) e.reforma.cosas[n.id] = d;
      });
    });
  } else {
    const c = structuredClone(a), va = (x) => ['mueve', 'cambia', 'nuevo'].includes(x); delete c.reforma; delete c.de; c.fotos = []; c.nota = '';
    const cosas = c.muebles.map((m) => destino(a, m)), ob = obraDe(c).map((o) => o.mueble ? 'queda' : o.nuevo ? 'nuevo' : destinoL(a, o)); // las tomas de un sanitario van con él
    c.muebles = c.muebles.filter((m, i) => { m.nuevo = ['cambia', 'nuevo'].includes(cosas[i]); if (['queda', 'cambia'].includes(cosas[i])) m.sitio = [m.x, m.y]; return cosas[i] !== 'quita'; }); c.obra = obraDe(c).filter((o, i) => { if (!o.mueble) o.nuevo = va(ob[i]); return ob[i] !== 'quita'; });
    const h = c.huecos.map((x) => destinoH(a, x)), des = {}; c.huecos = c.huecos.filter((x, i) => { if (va(h[i])) des[x.id] = 'nuevo'; return h[i] !== 'quita'; }); c.reforma = { huecosQ: des }; a.muebles.forEach((m, i) => { if (['mueve', 'cambia'].includes(cosas[i])) (c.reforma.cosas ||= {})[m.id] = cosas[i]; });
    e = clonarEstancia(c, new Map()); e.nombre = nombre;
  }
  e.alto = alto; e.muro = a.muro; e.de = l.map((x) => x.id); l.forEach((x) => { (x.reforma ||= {}).distri = 'nueva'; delete x.reforma.final; }); return ponTomas(e);
}

/* ---- Tomas que se dan por hechas ---- Donde hay un lavabo hay agua y desagüe. Cada aparato trae las suyas la primera vez, lo siguen si se mueve y se van con él.
   En la obra llevan mueble: id del aparato, y en: cómo estaba cuando se colocaron. Si se mueven o se borran a mano, se respeta */
const TOMAS = { lavabo: [['agua', 550], ['desague', 450]], fregadero: [['agua', 550], ['desague', 400]], bide: [['agua', 200], ['desague', 100]], inodoro: [['agua', 200], ['desague', 180]], ducha: [['agua', 1100], ['sumidero']], banera: [['agua', 700], ['sumidero']], lavadora: [['agua', 700], ['desague', 600], ['lavadora', 1100]], placa: [['horno', 500]], nevera: [['enchufe', 1100]] };
const tomasDe = (m) => TOMAS[/lavavajillas/i.test(m.nombre) ? 'lavadora' : m.tipo] || [], estaba = (e, m) => esFinal(e) ? !['mueve', 'nuevo'].includes(destino(e, m)) : destino(e, m) !== 'nuevo';
function ponTomas(e) {
  const v = vertices(e); if (!v) return e; e.obra = obraDe(e);
  const local = (m, x, y) => { const a = m.rot * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return [m.x + c * x - s * y, m.y + s * x + c * y]; };
  const situa = (m, o) => {
    if (!enPared(o)) { [o.x, o.y] = local(m, m.tipo === 'banera' ? m.w * -.37 : 0, 0).map(Math.round); return; }
    const h = o.alto, at = local(m, 0, -m.d / 2), c = paredCercana(e, at); aPared(e, o, c && c.dist < 300 ? at : [m.x, m.y]); o.alto = h;
  };
  const clave = (m) => { let h = 0; for (const x of [m.x, m.y, m.w, m.d, m.rot, ...v.flat()]) h = (h * 31 + Math.round(x)) | 0; return `${h}|${estaba(e, m) ? 0 : 1}`; };
  const cerca = (m, o) => { const b = cajaMueble(m), p = paredes(e)[o.pared], q = enPared(o) ? p && [0, 1].map((k) => p.p[k] + p.d[k] * (o.dist + o.w / 2)) : [o.x, o.y]; return q && q[0] > b.x - 200 && q[0] < b.x + b.w + 200 && q[1] > b.y - 200 && q[1] < b.y + b.d + 200; };
  const igual = (a, b) => a === b || [a, b].every((t) => ['sumidero', 'desague'].includes(t));
  e.muebles.forEach((m) => { if (m.tomas || !tomasDe(m).length) return; m.tomas = 1; tomasDe(m).forEach(([t, alto]) => { if (e.obra.some((o) => !o.mueble && igual(o.tipo, t) && cerca(m, o))) return; const o = nuevaObra(t); if (alto) o.alto = alto; o.id = `${m.id}-${t}`; o.mueble = m.id; o.en = ''; e.obra.push(o); }); });
  e.obra = e.obra.filter((o) => {
    if (!o.mueble) return true; const m = e.muebles.find((x) => x.id === o.mueble); if (!m) return false;
    const k = clave(m), [g, n] = k.split('|'), [g0, n0] = (o.en || '').split('|'); if (g !== g0) situa(m, o); if (n !== n0) o.nuevo = n === '1'; o.en = k; return true;
  });
  return e;
}

/* ---- Cables ---- Aproximado: del registro (o el cuadro, o encima de la puerta) por el techo hasta cada punto, y bajando por la pared. Cada punto se une al más cercano de su circuito.
   Secciones mínimas de la ITC-BT-25. Tres hilos por tubo (fase, neutro y tierra) y un 10 % de más */
const CIRCUITOS = { '1,5': ['luces e interruptores', 'punto', 'foco', 'led', 'aplique', 'espejo', 'interruptor', 'extractor', 'termostato'], '2,5': ['enchufes', 'enchufe'], 4: ['lavadora, lavavajillas o termo', 'lavadora', 'termo'], 6: ['horno, placa o aire', 'horno', 'aire'], datos: ['', 'tv'] };
const conCable = (o) => Object.values(CIRCUITOS).some((c) => c.indexOf(o.tipo) > 0), luzVieja = (e) => obraDe(e).filter((o) => !o.nuevo && !o.mueble && (conCable(o) || o.tipo === 'registro'));
const destinoL = (e, o) => e.reforma?.luzV?.[o.id] || (paredesDe(e, 'tirar').includes(o.pared) || (['techo', 'linea'].includes(OBRA[o.tipo][3]) && e.reforma?.techoHay === 'si' && e.reforma?.techoQ === 'si') ? 'quita' : 'queda');
function cables(e, l) {
  const H = e.alto + (e.reforma?.techoHay === 'si' && e.reforma?.techoQ === 'si' ? numDe(e, 'techoCam', 0) : 0), ps = paredes(e), nv = paredesDe(e, 'nuevas');
  const en = (i, a, z) => { const p = ps[i]; return p && [p.p[0] + p.d[0] * a, p.p[1] + p.d[1] * a, Math.min(z, H)]; }, sitioDe = (o) => enPared(o) ? en(o.pared, o.dist + o.w / 2, o.alto) : [o.x, o.y, H], largo = (a, b) => 2 * H - a[2] - b[2] + Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  const caja = obraDe(e).find((o) => o.tipo === 'registro') || obraDe(e).find((o) => o.tipo === 'cuadro'), pu = e.huecos.find((h) => h.tipo === 'puerta'), ini = (caja && sitioDe(caja)) || (pu && en(pu.pared, pu.dist + pu.ancho / 2, H)) || (ps[0] && [...ps[0].p, H]); if (!ini) return { l: [], rozas: 0 };
  const lejos = e.reforma?.luz === 'nueva' && !obraDe(e).some((o) => o.tipo === 'cuadro') ? numDe(e, 'cuadroM', 0) : 0;
  const r = Object.entries(CIRCUITOS).map(([s, [uso, ...t]]) => {
    let faltan = l.filter((o) => t.includes(o.tipo)).map(sitioDe).filter(Boolean), m = 0; const n = faltan.length, hechos = [ini]; if (!n) return null;
    while (faltan.length) { let q = [Infinity]; faltan.forEach((f, i) => hechos.forEach((h) => { const d = largo(h, f); if (d < q[0]) q = [d, i]; })); m += q[0]; hechos.push(...faltan.splice(q[1], 1)); }
    return { s, uso, n, tubo: Math.ceil((m + lejos) * 1.1 / 1000) };
  }).filter(Boolean).sort((a, b) => (parseFloat(a.s.replace(',', '.')) || 99) - (parseFloat(b.s.replace(',', '.')) || 99));
  return { l: r, rozas: l.filter((o) => conCable(o) && enPared(o) && ps[o.pared] && !nv.includes(o.pared)).reduce((s, o) => s + Math.max(0, H - o.alto), 0) / 1000 };
}
const respuesta = (p, e, k) => k === 'final' && finalesDe(p, e).length ? 'si' : (R_CASA.includes(k) ? p.reforma : e.reforma)?.[k];

/* Preguntas que tocan según el tipo de estancia y lo ya contestado. t: op (una opción), num, par (paredes), des (destinos) o fmt (formato) */
function preguntasObra(p, e) {
  const r = [], v = (k) => respuesta(p, e, k), agua = ['bano', 'cocina'].includes(e.tipo) || hayDe(e, 'lavabo', 'inodoro', 'fregadero', 'lavadora', 'ducha', 'banera').length > 0;
  const fin = esFinal(e), ap = aparte(e), demo = !fin, nuevo = !ap; // qué toca preguntar aquí
  const op = (clave, titulo, ayuda, ops) => r.push({ clave, t: 'op', titulo, ayuda, ops }), num = (clave, titulo, ayuda, max = 5000) => r.push({ clave, t: 'num', titulo, ayuda, max }), otra = (t, clave, titulo, ayuda, x) => r.push({ clave, t, titulo, ayuda, ...x });
  const azulejo = [['techo', 'Sí, hasta el techo'], ['altura', 'Sí, hasta una altura'], ...(e.tipo === 'cocina' ? [['franja', 'Solo entre los muebles']] : []), ['no', 'No']], con = (x) => ['techo', 'altura', 'franja'].includes(x);
  op('anio', '¿La casa es anterior a 2002?', 'Hasta ese año se usó amianto en bajantes, depósitos y placas. Vale para toda la casa', SINO);
  op('vive', '¿Vivirá alguien en la casa durante la obra?', 'Cambia el orden: hay que dejar agua, luz y un inodoro en uso', SINO);
  op('sacar', '¿Por dónde sale el escombro?', 'Vale para toda la casa', [['directo', 'Directo a la calle'], ['ascensor', 'Por el ascensor'], ['escalera', 'Por la escalera']]);
  if (demo) {
  op('techoHay', '¿Hay falso techo ahora?', 'Si suena hueco o tiene focos empotrados, casi seguro que sí', SINO);
  if (v('techoHay') === 'si') op('techoQ', '¿Se quita el falso techo?', '', SINO);
  if (v('techoHay') === 'si' && v('techoQ') === 'si') num('techoCam', '¿Cuánto hueco hay por encima?', 'Del falso techo al techo de verdad. Se puede mirar por un foco');
  op('sueloQ', '¿Qué se hace con el suelo actual?', '', [['quitar', 'Se quita'], ['encima', 'Se queda y se pone otro encima'], ['no', 'Se queda como está']]);
  if (v('sueloQ') === 'quitar') op('morteroQ', '¿Se pica también el mortero de debajo?', 'Hace falta para bajar el nivel o para pasar tubos por el suelo', SINO);
  op('alicHay', '¿Hay azulejo en las paredes?', 'Lo que hay ahora', azulejo);
  if (v('alicHay') === 'altura') num('alicHayH', '¿Hasta qué altura llega el azulejo?', 'Desde el suelo');
  if (con(v('alicHay'))) { otra('par', 'alicHayP', '¿Qué paredes tienen azulejo?', 'Toca en el plano las que lo tienen'); op('alicQ', '¿Qué se hace con ese azulejo?', '', [['quitar', 'Se pica'], ['encima', 'Se queda y se alicata encima'], ['no', 'Se queda como está']]); }
  if (v('sueloQ') === 'quitar' && v('alicHay') !== 'techo') op('rodaQ', '¿Se quita el rodapié?', '', SINO);
  if (e.muebles.length) otra('des', 'cosas', '¿Qué pasa con cada cosa?', '«Es nuevo» es solo para lo que todavía no está en la casa', { lista: e.muebles.map((m) => [m.id, m.nombre, destino(e, m)]), destinos: DESTINOS });
  if (e.huecos.length) otra('des', 'huecosQ', '¿Y con las puertas y ventanas?', '', { lista: e.huecos.map((h) => [h.id, nombreHueco(h) + ', ' + (paredes(e)[h.pared]?.nombre.toLowerCase() || 'sin pared'), destinoH(e, h)]), destinos: DESTINOS_H });
  otra('par', 'tirar', '¿Se tira alguna pared entera?', 'Toca las que se tiran. Si separa dos estancias, márcala solo en una', { vacio: true });
  const lv = luzVieja(e); if (lv.length) otra('des', 'luzV', '¿Qué pasa con la luz y los enchufes de ahora?', 'Al quitar el falso techo o una pared se quitan también sus puntos y sus cables', { lista: lv.map((o) => [o.id, `${o.nombre}${enPared(o) ? ', ' + (paredes(e)[o.pared]?.nombre.toLowerCase() || 'sin pared') : ''}`, destinoL(e, o)]), destinos: DESTINOS_L });
  op('distri', '¿Cambia la distribución?', 'Si se tira o se levanta alguna pared, se dibuja cómo va a quedar. Lo nuevo, con sus luces y cables, se calcula sobre ese plano', [['nueva', 'Sí, dibujar cómo queda'], ['igual', 'No, queda la misma forma']]);
  if (ap) otra('fin', 'final', '¿Cómo va a quedar?', 'El plano final de la reforma. Después te pide las medidas, como siempre');
  }
  if (fin) {
    otra('par', 'nuevas', '¿Qué paredes son nuevas?', 'Toca las que hay que levantar. Si separa dos estancias, márcala solo en una', { vacio: true });
    if (paredesDe(e, 'nuevas').length) op('tabN', '¿De qué son las paredes nuevas?', '', [['pladur', 'De pladur'], ['ladrillo', 'De ladrillo']]);
    if (e.muebles.length) otra('des', 'cosas', '¿Qué es nuevo y qué es de antes?', '', { lista: e.muebles.map((m) => [m.id, m.nombre, destino(e, m)]), destinos: DESTINOS_F });
    if (e.huecos.length) otra('des', 'huecosQ', '¿Y las puertas y ventanas?', '', { lista: e.huecos.map((h) => [h.id, nombreHueco(h) + ', ' + (paredes(e)[h.pared]?.nombre.toLowerCase() || 'sin pared'), destinoH(e, h)]), destinos: DESTINOS_HF });
  }
  const contar = () => { if (demo && !luzVieja(e).length && (ap || v('techoQ') === 'si' || paredesDe(e, 'tirar').length || ['mover', 'nueva'].includes(v('luz')))) { otra('cta', 'nLuz', '¿Cuántas luces hay que quitar?', 'Las que hay ahora en el techo y en las paredes. Si no hay, pon 0'); otra('cta', 'nEnch', '¿Cuántos enchufes e interruptores hay que quitar?', 'Si no hay, pon 0'); } };
  if (!nuevo) { contar(); return r; }
  if (demo) op('tabN', '¿Se levanta algún tabique nuevo?', '', [['no', 'No'], ['pladur', 'De pladur'], ['ladrillo', 'De ladrillo']]);
  if (demo && ['pladur', 'ladrillo'].includes(v('tabN'))) num('tabM', '¿Cuánto mide el tabique nuevo?', 'De largo. Si hay varios, la suma', 50000);
  if (e.tipo === 'bano' || hayDe(e, 'ducha', 'banera').length) {
    op('ducha', '¿Qué ducha o bañera va a llevar?', '', [['igual', 'La que hay, no se toca'], ['plato', 'Plato apoyado, con escalón'], ['ras', 'Plato empotrado, a ras de suelo'], ['obra', 'Ducha de obra, con sumidero'], ['banera', 'Bañera'], ['no', 'Ninguna']]);
    if (['ras', 'obra'].includes(v('ducha'))) num('duchaF', '¿Cuánto se puede bajar el suelo ahí?', 'Lo que hay hasta el forjado. El desagüe y su pendiente tienen que caber', 1000);
    op('imper', '¿Qué se impermeabiliza?', 'Lámina debajo del azulejo y del suelo', [['ducha', 'La zona de la ducha'], ['todo', 'La ducha y todo el suelo'], ['no', 'Nada']]);
  }
  if (hayDe(e, 'inodoro').some((m) => ['mueve', 'nuevo'].includes(destino(e, m)))) num('wcM', '¿A cuánto queda el inodoro de la bajante?', 'La distancia por donde iría el tubo', 20000);
  if (agua) op('agua', '¿Qué se hace con la fontanería?', 'Tubos de agua y desagües', [['no', 'Se queda como está'], ['mover', 'Se mueven o añaden puntos'], ['nueva', 'Se hace nueva entera']]);
  op('luz', '¿Qué se hace con la electricidad?', 'Puntos de luz, enchufes e interruptores', [['no', 'Se queda como está'], ['mover', 'Se mueven o añaden puntos'], ['nueva', 'Se hace nueva entera']]);
  if (v('luz') === 'nueva' && !obraDe(e).some((o) => o.tipo === 'cuadro')) num('cuadroM', '¿A cuánto está el cuadro de la luz?', 'Por donde iría el cable, desde el cuadro hasta la puerta de esta estancia', 50000);
  contar();
  if (e.tipo === 'cocina') op('gas', '¿Hay gas en la cocina?', '', [['no', 'No'], ['queda', 'Sí, y se queda'], ['anular', 'Sí, y se anula']]);
  op('techoN', '¿Qué techo va a llevar?', '', [['pladur', 'Pladur continuo'], ['registrable', 'De placas desmontables'], ['pintar', 'El que hay, alisado y pintado'], ['igual', 'Se deja como está']]);
  if (['pladur', 'registrable'].includes(v('techoN'))) num('techoB', '¿Cuánto baja el techo nuevo?', 'Focos normales: de 10 a 20 cm. Focos extraplanos: unos 5 cm', 2000);
  op('alic', '¿Se alicata?', 'El azulejo nuevo', azulejo);
  if (v('alic') === 'altura') num('alicH', '¿Hasta qué altura?', 'Desde el suelo');
  if (con(v('alic'))) {
    otra('par', 'alicP', '¿Qué paredes se alicatan?', 'Toca en el plano las que llevan azulejo');
    op('tamano', '¿Qué tamaño de azulejo os gusta?', 'Sirve para comparar los formatos que menos desperdician', [['p', 'Pequeño, hasta 20 × 20 o 10 × 30'], ['m', 'Mediano, tipo 30 × 60'], ['g', 'Grande, tipo 30 × 90 o 60 × 120'], ['t', 'Me da igual']]);
    otra('fmt', 'formato', '¿Qué formato de azulejo?', 'Calculado con tus paredes, de menos a más desperdicio');
  }
  if (fin || ['quitar', 'encima'].includes(v('sueloQ'))) {
    op('sueloN', '¿Qué suelo se pone?', '', [['baldosa', 'Baldosa o porcelánico'], ['tarima', 'Tarima o laminado'], ['vinilo', 'Vinílico'], ['micro', 'Microcemento'], ...(fin ? [['igual', 'Se queda el de ahora']] : [])]);
    if (v('sueloN') === 'baldosa') otra('fmt', 'sueloF', '¿Qué formato de baldosa?', 'Calculado con tu suelo, de menos a más desperdicio', { suelo: true });
  }
  if (ponSuelo(e) && v('alic') !== 'techo') op('rodaN', '¿Se pone rodapié?', '', SINO);
  if (v('alic') !== 'techo' || paredesDe(e, 'alicP').length < paredes(e).length) op('pintar', '¿Qué se hace con las paredes sin azulejo?', '', [['pintar', 'Se pintan'], ['alisar', 'Se alisan y se pintan'], ['no', 'Se quedan como están']]);
  return r;
}
const sinContestar = (p, e) => preguntasObra(p, e).filter((q) => respuesta(p, e, q.clave) === undefined), porDecidir = (p, e) => preguntasObra(p, e).filter((q) => [undefined, NOSE].includes(respuesta(p, e, q.clave)));
const paredesDe = (e, k) => { const l = e.reforma?.[k], n = paredes(e).length; return Array.isArray(l) ? l.filter((i) => i < n) : ['tirar', 'nuevas'].includes(k) ? [] : paredes(e).map((q) => q.i); };
const numDe = (e, k, def) => typeof e.reforma?.[k] === 'number' ? e.reforma[k] : def;
function textoRespuesta(p, e, q) {
  const v = respuesta(p, e, q.clave); if (v === undefined) return 'Sin contestar'; if (v === NOSE) return 'Por decidir';
  if (q.t === 'fin') return finalesDe(p, e).map((x) => x.nombre).join(', '); if (q.t === 'cta') return String(v);
  if (q.t === 'op') return q.ops.find((o) => o[0] === v)?.[1] || 'Sin contestar'; if (q.t === 'num') return cota(v) + ' m'; if (q.t === 'fmt') return nombreFormato(v, q.suelo);
  if (q.t === 'par') { const l = paredesDe(e, q.clave), n = paredes(e); return !l.length ? 'Ninguna' : l.length === n.length ? 'Todas' : l.map((i) => n[i].nombre).join(', '); }
  const l = q.lista.filter((x) => x[2] !== 'queda'); return l.length ? l.map((x) => `${x[1]}: ${q.destinos[x[2]].toLowerCase()}`).join('. ') : 'Todo se queda';
}

/* ---- Superficies ---- */
function recorte(poli, x0, y0, x1, y1) { // un contorno, dentro de un rectángulo
  [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]].forEach(([k, c, s]) => {
    const r = []; poli.forEach((a, i) => { const b = poli[(i + 1) % poli.length], da = (a[k] - c) * s, db = (b[k] - c) * s; if (da >= 0) r.push(a); if (da * db < 0) { const f = da / (da - db); r.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } }); poli = r;
  });
  return poli;
}
const areaDe = (l) => Math.abs(l.reduce((s, a, i) => { const b = l[(i + 1) % l.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const cajaDe = (l) => [Math.min(...l.map((p) => p[0])), Math.min(...l.map((p) => p[1])), Math.max(...l.map((p) => p[0])), Math.max(...l.map((p) => p[1]))];
const netaDe = (s) => areaDe(s.poli) - s.fuera.reduce((a, h) => a + areaDe(recorte(s.poli, ...h)), 0);
// Cuánto sube o baja el techo respecto a lo medido
const masTecho = (e) => (e.reforma?.techoHay === 'si' && e.reforma?.techoQ === 'si' ? numDe(e, 'techoCam', 0) : 0) - (['pladur', 'registrable'].includes(respuestas(e).techoN) ? numDe(e, 'techoB', 0) : 0);
// Una pared vista de frente: x desde su esquina izquierda, y desde el suelo
function frente(e, i, y0 = 0, y1 = 1e6, mas = 0, nueva = false) {
  const p = paredes(e)[i], poli = recorte([[0, 0], ...alturas(e, p.p, p.q).map(([x, h]) => [x, Math.max(0, h + mas)]), [p.largo, 0]], 0, y0, p.largo, y1);
  const fuera = e.huecos.filter((h) => h.pared === i && (nueva ? destinoH(e, h) !== 'quita' : destinoH(e, h) !== 'nuevo')).map((h) => [h.dist, piesHueco(h), h.dist + h.ancho, piesHueco(h) + h.alto]);
  return { pared: i, nombre: p.nombre, poli, fuera };
}
const banda = (e, modo, h) => modo === 'franja' ? [900, 1500] : [0, modo === 'altura' ? h : 1e6]; // la franja de cocina va sobre la encimera
const conAzulejo = (x) => ['techo', 'altura', 'franja'].includes(x);
function alicatadoViejo(e) { const r = e.reforma || {}, t = paredesDe(e, 'tirar'); return conAzulejo(r.alicHay) ? paredesDe(e, 'alicHayP').filter((i) => !t.includes(i)).map((i) => frente(e, i, ...banda(e, r.alicHay, numDe(e, 'alicHayH', 2000)))) : []; }
function alicatadoNuevo(e) { const r = respuestas(e), t = paredesDe(e, 'tirar'); return conAzulejo(r.alic) ? paredesDe(e, 'alicP').filter((i) => !t.includes(i)).map((i) => frente(e, i, ...banda(e, r.alic, numDe(e, 'alicH', 2000)), masTecho(e), true)).filter((s) => s.poli.length > 2) : []; }
const rectDe = (m) => { const b = cajaMueble(m); return [b.x, b.y, b.x + b.w, b.y + b.d]; };
function sueloDe(e, nuevo) {
  const plato = ['plato', 'ras', 'banera'].includes(e.reforma?.ducha), quita = e.muebles.filter((m) => m.tipo === 'pilar' || (['ducha', 'banera'].includes(m.tipo) && (nuevo ? destino(e, m) !== 'quita' && (plato || e.reforma?.ducha === 'igual') : destino(e, m) !== 'nuevo')));
  return { nombre: 'Suelo', poli: vertices(e) || [], fuera: quita.map(rectDe) };
}
const zonaDucha = (e) => hayDe(e, 'ducha', 'banera').filter((m) => destino(e, m) !== 'quita');

/* ---- Azulejos: cuántas piezas hacen falta de verdad ----
   Se reparte desde la esquina izquierda y desde el suelo, a junta seguida. Las piezas de dentro van enteras; las cortadas se sacan
   de los recortes que sobran, sin girarlos, y solo si no hay ninguno que valga se abre otra pieza. */
const FORMATOS = [[100, 100, 'p'], [150, 150, 'p'], [200, 200, 'p'], [75, 150, 'p'], [75, 300, 'p'], [100, 300, 'p'], [300, 300, 'm'], [300, 600, 'm'], [330, 550, 'm'], [250, 750, 'm'], [600, 600, 'g'], [300, 900, 'g'], [330, 1000, 'g'], [400, 1200, 'g'], [600, 1200, 'g']];
const FORMATOS_S = [[300, 300], [450, 450], [600, 600], [750, 750], [300, 600], [600, 1200], [200, 1200]], JUNTA = 2, CORTE = 3;
const cm = (n) => String(n / 10).replace('.', ','), partesF = (f) => { const m = /^(\d{2,4})x(\d{2,4})$/.exec(f); return m && +m[1] >= 50 && +m[2] >= 50 ? [+m[1], +m[2]] : null; };
const tipoFormato = ([w, h]) => w === h ? 'c' : h > w ? 'v' : 'h', TIPOS_F = { c: 'Cuadrado', v: 'Rectangular en vertical', h: 'Rectangular en horizontal' }, TIPOS_S = { c: 'Cuadrada', v: 'Con el lado largo de arriba abajo', h: 'Con el lado largo de izquierda a derecha' };
function nombreFormato(f, suelo) { const p = partesF(f); if (!p) return 'Por decidir'; const t = tipoFormato(p); return `${cm(Math.min(...p))} × ${cm(Math.max(...p))} cm${t === 'c' ? '' : suelo ? ', ' + TIPOS_S[t].toLowerCase() : t === 'v' ? ' en vertical' : ' en horizontal'}`; }
function despiece(sups, w, h) {
  let enteras = 0, neta = 0, tira = Infinity; const cortes = [];
  sups.forEach((s) => {
    if (s.poli.length < 3) return; const c = cajaDe(s.poli); neta += netaDe(s);
    for (let y = c[1]; y < c[3] - 5; y += h + JUNTA) for (let x = c[0]; x < c[2] - 5; x += w + JUNTA) {
      const q = recorte(s.poli, x, y, x + w, y + h); if (q.length < 3) continue; let b = cajaDe(q);
      for (const f of s.fuera) { // un hueco que cruza la pieza de lado a lado la acorta; si solo muerde una esquina, la pieza se gasta igual
        if (f[0] <= b[0] + 1 && f[2] >= b[2] - 1) { if (f[1] <= b[1] + 1) b[1] = Math.max(b[1], f[3]); else if (f[3] >= b[3] - 1) b[3] = Math.min(b[3], f[1]); }
        else if (f[1] <= b[1] + 1 && f[3] >= b[3] - 1) { if (f[0] <= b[0] + 1) b[0] = Math.max(b[0], f[2]); else if (f[2] >= b[2] - 1) b[2] = Math.min(b[2], f[0]); }
      }
      const bw = b[2] - b[0], bh = b[3] - b[1]; if (bw <= 5 || bh <= 5) continue;
      if (bw >= w - 5 && bh >= h - 5) enteras++; else { cortes.push([bw, bh]); tira = Math.min(tira, bw < w - 5 ? bw : Infinity, bh < h - 5 ? bh : Infinity); }
    }
  });
  const sobras = []; let abiertas = 0;
  cortes.sort((a, b) => b[0] * b[1] - a[0] * a[1]).forEach(([a, b]) => {
    let k = -1; sobras.forEach((s, i) => { if (s[0] >= a - .5 && s[1] >= b - .5 && (k < 0 || s[0] * s[1] < sobras[k][0] * sobras[k][1])) k = i; });
    const s = k < 0 ? (abiertas++, [w, h]) : sobras.splice(k, 1)[0], dx = s[0] - a - CORTE, dy = s[1] - b - CORTE;
    // se corta por donde quede el recorte más grande
    (dx * s[1] >= dy * s[0] ? [[dx, s[1]], [a, dy]] : [[s[0], dy], [dx, b]]).forEach((r) => { if (r[0] > 20 && r[1] > 20) sobras.push(r); });
  });
  const piezas = enteras + abiertas, m = piezas * w * h;
  return { w, h, f: w + 'x' + h, piezas, neta, merma: m ? Math.max(0, 1 - neta * w * h / ((w + JUNTA) * (h + JUNTA)) / m) : 0, tira: isFinite(tira) ? tira : 0, pedir: Math.max(Math.ceil(piezas * 1.05), Math.ceil(neta * 1.1 / (w * h))) };
}
// Todos los formatos, de menos a más desperdicio
const compara = (sups, tamano, suelo) => (suelo ? FORMATOS_S : FORMATOS.filter((f) => !['p', 'm', 'g'].includes(tamano) || f[2] === tamano)).flatMap(([a, b]) => a === b ? [[a, b]] : [[a, b], [b, a]]).map(([w, h]) => despiece(sups, w, h)).sort((x, y) => x.merma - y.merma || y.w * y.h - x.w * x.h);
const mejores = (l) => ['c', 'v', 'h'].map((t) => l.find((x) => tipoFormato([x.w, x.h]) === t)).filter(Boolean);
const porciento = (x) => Math.round(x * 100) + ' %';

/* ---- Partidas ---- { fase, quita, n: qué, c: cantidad, u: unidad, m3: escombro en su sitio } */
const FASES = ['Antes de empezar', 'Quitar y picar', 'Albañilería', 'Fontanería, desagües y electricidad', 'Techo', 'Impermeabilizar', 'Alicatar', 'Suelo', 'Pintura', 'Montar y rematar'];
const ESPESOR = { azulejo: 30, suelo: 30, mortero: 50, techo: 20 }, ESPONJA = 1.4; // supuestos, van escritos en el PDF
function partidas(e) {
  const r = respuestas(e), l = [], m = mediciones(e); if (!m) return l;
  const pon = (fase, quita, n, c, u, m3 = 0) => { if (u === 'ud' ? c > 0 : c > .004) l.push({ fase, quita, n, c, u, m3 }); }, M = 1e6, suma = (s) => s.reduce((a, x) => a + netaDe(x), 0) / M, S = { quita: true };
  const tirar = paredesDe(e, 'tirar'), suelo = m.suelo / M, viejo = netaDe(sueloDe(e)) / M;
  if (r.techoHay === 'si' && r.techoQ === 'si') pon(1, S.quita, 'Quitar falso techo', suelo, 'm²', suelo * ESPESOR.techo / 1000);
  if (r.alicQ === 'quitar') { const a = suma(alicatadoViejo(e)); pon(1, true, 'Picar azulejo de paredes', a, 'm²', a * ESPESOR.azulejo / 1000); }
  if (r.sueloQ === 'quitar') { pon(1, true, 'Quitar suelo', viejo, 'm²', viejo * ESPESOR.suelo / 1000); if (r.morteroQ === 'si') pon(1, true, 'Picar mortero del suelo', viejo, 'm²', viejo * ESPESOR.mortero / 1000); }
  if (r.sueloQ === 'quitar' && r.alicHay !== 'techo' && r.rodaQ === 'si') pon(1, true, 'Quitar rodapié', m.rodapie / 1000, 'm');
  tirar.forEach((i) => { const s = frente(e, i), a = netaDe(s) / M; pon(1, true, 'Tirar pared: ' + s.nombre.toLowerCase(), a, 'm²', a * e.muro / 1000); });
  const cuenta = (lista, f) => { const c = new Map(); lista.forEach((x) => { const k = f(x); c.set(k, (c.get(k) || 0) + 1); }); return [...c]; };
  cuenta(e.muebles.filter((x) => seVa(destino(e, x))), (x) => (destino(e, x) === 'mueve' ? 'Desmontar y guardar: ' : 'Desmontar y retirar: ') + x.nombre.toLowerCase()).forEach(([n, c]) => pon(1, true, n, c, 'ud'));
  cuenta(e.huecos.filter((h) => !abierto(h) && !tirar.includes(h.pared) && ['quita', 'cambia'].includes(destinoH(e, h))), (h) => `Quitar ${nombreHueco(h).toLowerCase()} con su marco, ${cota(h.ancho)} × ${cota(h.alto)} m`).forEach(([n, c]) => pon(1, true, n, c, 'ud'));
  const nuevas = esFinal(e) ? paredesDe(e, 'nuevas') : [];
  e.huecos.filter((h) => destinoH(e, h) === 'nuevo' && !tirar.includes(h.pared) && !nuevas.includes(h.pared)).forEach((h) => { const a = h.ancho * h.alto / M; pon(1, true, `Abrir hueco para ${nombreHueco(h).toLowerCase()}, ${cota(h.ancho)} × ${cota(h.alto)} m`, a, 'm²', a * e.muro / 1000); });
  if (['ras', 'obra'].includes(r.ducha)) { const a = zonaDucha(e).reduce((s, x) => s + x.w * x.d, 0) / M; pon(1, true, `Rebajar el suelo para la ducha${typeof r.duchaF === 'number' ? `, ${cota(r.duchaF)} m de fondo` : ''}`, a, 'm²', Math.max(0, a * (numDe(e, 'duchaF', 100) - (r.sueloQ === 'quitar' ? ESPESOR.suelo + (r.morteroQ === 'si' ? ESPESOR.mortero : 0) : 0)) / 1000)); }
  if (!esFinal(e)) {
    const viejos = luzVieja(e).filter((o) => destinoL(e, o) !== 'queda'), c = cables(e, viejos).l.reduce((s, x) => s + x.tubo, 0); recuento(viejos).forEach((x) => pon(1, true, 'Quitar ' + x.nombre.replace(/^./, (q) => q.toLowerCase()), x.n, 'ud')); if (c) { pon(1, true, 'Quitar cables y tubos viejos', c, 'm'); l[l.length - 1].ap = 1; }
    if (!luzVieja(e).length) { if (r.nLuz > 0) pon(1, true, 'Quitar luces, con su cable', r.nLuz, 'ud'); if (r.nEnch > 0) pon(1, true, 'Quitar enchufes e interruptores, con su cable', r.nEnch, 'ud'); }
  }
  if (!esFinal(e)) recuento(obraDe(e).filter((o) => o.mueble && !o.nuevo && (tirar.includes(o.pared) || ['mueve', 'quita'].includes(destino(e, e.muebles.find((m) => m.id === o.mueble) || {}))))).forEach((x) => pon(1, true, 'Anular ' + x.nombre.replace(/^./, (q) => q.toLowerCase()), x.n, 'ud'));
  // Lo nuevo
  if (nuevas.length) pon(2, false, 'Paredes nuevas' + (['pladur', 'ladrillo'].includes(r.tabN) ? ' de ' + r.tabN : ''), nuevas.reduce((s, i) => s + netaDe(frente(e, i, 0, 1e6, 0, true)) / M, 0), 'm²');
  const alto = (Math.min(...paredes(e).flatMap((p) => alturas(e, p.p, p.q).map((x) => x[1]))) + masTecho(e)) / 1000;
  if (!esFinal(e) && ['pladur', 'ladrillo'].includes(r.tabN) && r.tabM > 0) pon(2, false, `Tabique nuevo de ${r.tabN}, ${cota(r.tabM)} m de largo`, r.tabM / 1000 * (e.alto + masTecho(e)) / 1000, 'm²');
  e.huecos.filter((h) => destinoH(e, h) === 'quita' && !tirar.includes(h.pared)).forEach((h) => pon(2, false, `Tapar hueco de ${nombreHueco(h).toLowerCase()}`, h.ancho * h.alto / M, 'm²'));
  if (r.agua === 'nueva') pon(3, false, 'Fontanería y desagües nuevos', 1, 'ud'); if (r.luz === 'nueva') pon(3, false, 'Instalación eléctrica nueva', 1, 'ud'); if (r.gas === 'anular') pon(3, false, 'Anular la toma de gas', 1, 'ud');
  recuento(obraEnOrden(e).filter((o) => o.nuevo)).forEach((x) => { const luz = ['punto', 'foco', 'led', 'aplique', 'espejo', 'aire', 'termo', 'extractor'].includes(x.o.tipo); pon(3, false, (luz ? 'Toma para ' : '') + (luz ? x.nombre.replace(/^./, (c) => c.toLowerCase()) : x.nombre), x.n, 'ud'); if (luz) pon(9, false, 'Montar ' + x.nombre.replace(/^./, (c) => c.toLowerCase()) + (x.w ? ` (${cota(x.w)} m)` : ''), x.n, 'ud'); });
  if (!aparte(e)) { // cables de lo nuevo, o de todo si la instalación es nueva
    const c = cables(e, obraDe(e).filter((o) => o.nuevo || r.luz === 'nueva')), ap = (...x) => { pon(3, false, ...x); if (l.length) l[l.length - 1].ap = 1; };
    c.l.forEach((x) => x.s === 'datos' ? ap('Cable de TV y datos', x.tubo, 'm') : ap(`Cable de ${x.s} mm²: ${x.uso}`, x.tubo * 3, 'm')); if (c.l.length) ap('Tubo corrugado para los cables', c.l.reduce((s, x) => s + x.tubo, 0), 'm'); if (c.rozas > .01) ap('Rozas en paredes para bajar los cables', c.rozas, 'm');
  }
  if (['pladur', 'registrable'].includes(r.techoN)) pon(4, false, r.techoN === 'pladur' ? `Falso techo de pladur${['bano', 'cocina'].includes(e.tipo) ? ', placa para humedad' : ''}` : 'Falso techo de placas desmontables', suelo, 'm²');
  const ducha = zonaDucha(e), pie = ducha.reduce((s, x) => { const d = distancias(e, x), b = cajaMueble(x); return s + Object.keys(LADOS).reduce((a, k) => a + (Math.abs(d[k]) <= 30 ? LADOS[k][0] ? b.d : b.w : 0), 0); }, 0) / 1000, areaD = ducha.reduce((s, x) => s + x.w * x.d, 0) / M;
  if (['ducha', 'todo'].includes(r.imper)) { pon(5, false, r.imper === 'todo' ? 'Impermeabilizar todo el suelo' : 'Impermeabilizar el suelo de la ducha', r.imper === 'todo' ? suelo : areaD, 'm²'); pon(5, false, 'Impermeabilizar las paredes de la ducha, hasta 2,00 m', pie * Math.min(2, alto), 'm²'); }
  const al = alicatadoNuevo(e), fa = partesF(r.formato), da = fa && al.length && despiece(al, ...fa), nuevo = suma(al);
  pon(6, false, 'Alicatar' + (fa ? ` con azulejo de ${nombreFormato(r.formato)}` : ''), nuevo, 'm²'); if (da) pon(6, false, 'Azulejos que hay que pedir', da.pedir, 'ud');
  if (ponSuelo(e)) {
    const s = sueloDe(e, true), a = netaDe(s) / M, fs = r.sueloN === 'baldosa' && partesF(r.sueloF);
    pon(7, false, ({ baldosa: 'Poner baldosa' + (fs ? ` de ${nombreFormato(r.sueloF, true)}` : ''), tarima: 'Poner tarima o laminado', vinilo: 'Poner suelo vinílico', micro: 'Microcemento en el suelo' })[r.sueloN] || 'Poner suelo', a, 'm²'); if (fs) pon(7, false, 'Baldosas que hay que pedir', despiece([s], ...fs).pedir, 'ud');
    if (r.rodaN === 'si' && r.alic !== 'techo') pon(7, false, 'Rodapié nuevo', m.rodapie / 1000, 'm');
  }
  if (['pintar', 'alisar'].includes(r.pintar)) { const a = suma(paredes(e).filter((p) => !tirar.includes(p.i)).map((p) => frente(e, p.i, 0, 1e6, masTecho(e), true))) - nuevo - (r.alicQ === 'no' ? suma(alicatadoViejo(e)) : 0); if (r.pintar === 'alisar') pon(8, false, 'Alisar paredes', a, 'm²'); pon(8, false, 'Pintar paredes', a, 'm²'); }
  if (['pladur', 'pintar'].includes(r.techoN)) { if (r.techoN === 'pintar') pon(8, false, 'Alisar techo', m.techo / M, 'm²'); pon(8, false, 'Pintar techo', r.techoN === 'pladur' ? suelo : m.techo / M, 'm²'); }
  const dn = { plato: 'Colocar plato de ducha apoyado', ras: 'Colocar plato de ducha a ras de suelo', obra: 'Formar pendientes y poner el sumidero', banera: 'Colocar bañera' }[r.ducha]; if (dn) pon(r.ducha === 'obra' ? 2 : 9, false, dn, 1, 'ud');
  cuenta(e.muebles.filter((x) => ['cambia', 'mueve', 'nuevo'].includes(destino(e, x)) && !['pilar', 'viga'].includes(x.tipo) && !(dn && ['ducha', 'banera'].includes(x.tipo))), (x) => 'Montar: ' + x.nombre.toLowerCase()).forEach(([n, c]) => pon(9, false, n, c, 'ud'));
  cuenta(e.huecos.filter((h) => !abierto(h) && !tirar.includes(h.pared) && ['cambia', 'nuevo'].includes(destinoH(e, h))), (h) => `Colocar ${nombreHueco(h).toLowerCase()} nueva, hueco de ${cota(h.ancho)} × ${cota(h.alto)} m`).forEach(([n, c]) => pon(9, false, n, c, 'ud'));
  // Con plano final, en la estancia de ahora solo queda lo que se quita, y en la final, lo que se pone
  const obraNueva = (x) => /^(Rebajar|Abrir) /.test(x.n);
  return l.filter((x) => esFinal(e) ? !x.quita || obraNueva(x) : !aparte(e) || (x.quita ? !obraNueva(x) : /^Tapar /.test(x.n))).sort((a, b) => a.fase - b.fase);
}
const escombro = (l) => { const m = l.reduce((s, x) => s + x.m3, 0); return { sitio: m, suelto: m * ESPONJA }; };
const cantidad = (x, ap = '') => (x.u !== 'ud' && (ap || x.ap) ? '~' : '') + (x.u === 'ud' ? `${x.c} ud` : `${decimales(x.c)} ${x.u}`);

// Lo que hay que comprobar antes o durante la obra
function avisosReforma(p, e) {
  const r = respuestas(e), nuevo = !aparte(e), a = [], humedo = ['bano', 'cocina'].includes(e.tipo), baja = ['pladur', 'registrable'].includes(r.techoN), ds = zonaDucha(e);
  if (paredesDe(e, 'tirar').length || e.huecos.some((h) => destinoH(e, h) === 'nuevo' && !paredesDe(e, 'nuevas').includes(h.pared))) a.push('Antes de tirar o abrir paredes, que un técnico confirme que no son de carga. Suele hacer falta permiso del ayuntamiento');
  if (!nuevo && !finalesDe(p, e).length) a.push('Falta dibujar cómo va a quedar: sin ese plano no se calcula lo que se pone');
  if (!nuevo && finalesDe(p, e).length && obraDe(e).some((o) => o.nuevo && !o.mueble)) a.push('Las luces, enchufes y tomas nuevas se cuentan en el plano final, no en este: comprueba que están marcadas allí');
  if (esFinal(e) && !e.huecos.some((h) => h.tipo === 'puerta')) a.push('El plano final no tiene ninguna puerta ni paso: añádelos');
  if (r.techoHay === 'si' && r.techoQ === 'si') a.push('Con el falso techo se quitan también sus luces y cables. Antes, cortar la luz y comprobar que no hay tensión');
  if (nuevo && r.techoHay === 'si' && r.techoQ === 'si' && r.luz === 'no') a.push('Has puesto que la electricidad se queda como está, pero al quitar el falso techo hay que rehacer las luces del techo');
  if (r.luz === 'nueva' && typeof r.cuadroM !== 'number' && !obraDe(e).some((o) => o.tipo === 'cuadro')) a.push('Falta la distancia al cuadro de la luz: los metros de cable no la incluyen');
  if (r.techoHay === 'si' && r.techoQ === 'si' && typeof r.techoCam !== 'number') a.push('Falta medir el hueco por encima del falso techo: las alturas nuevas pueden cambiar');
  if (baja && typeof r.techoB !== 'number') a.push('Falta decidir cuánto baja el techo: el azulejo y la pintura pueden cambiar');
  const hs = paredes(e).flatMap((q) => alturas(e, q.p, q.q).map((x) => x[1])), libre = hs.length ? Math.min(...hs) + masTecho(e) : 0, min = humedo || e.tipo === 'pasillo' ? 2200 : 2500;
  if (baja && libre < min) a.push(`El techo quedaría a ${cota(libre)} m. Lo habitual es no bajar de ${cota(min)} m: comprueba la norma de tu comunidad`);
  if (baja && obraDe(e).some((o) => o.tipo === 'foco' && o.nuevo) && numDe(e, 'techoB', 1e4) < 100) a.push('Con menos de 10 cm de hueco, los focos tienen que ser extraplanos');
  if (r.sueloQ === 'encima') a.push('Al poner suelo encima sube el nivel: revisa las puertas y el escalón con las otras estancias');
  if (['ras', 'obra'].includes(r.ducha)) { a.push('Ducha a ras de suelo: comprueba que el desagüe y su pendiente caben sin tocar el forjado'); if (r.imper !== 'ducha' && r.imper !== 'todo') a.push('Una ducha a ras de suelo necesita impermeabilizarse'); }
  if (['plato', 'ras', 'obra', 'banera'].includes(r.ducha) && !ds.length) a.push('La ducha o bañera no está en el plano: colócala para poder calcular su parte');
  if (r.wcM > 1000) a.push(`El inodoro queda a ${cota(r.wcM)} m de la bajante. A más de 1 m, el tubo necesita pendiente: comprueba que cabe`);
  if (nuevo && hayDe(e, 'inodoro').some((m) => ['mueve', 'nuevo'].includes(destino(e, m))) && typeof r.wcM !== 'number') a.push('Falta medir la distancia del inodoro a la bajante');
  if (nuevo && e.tipo === 'bano' && !e.huecos.some((h) => h.tipo === 'ventana' && destinoH(e, h) !== 'quita') && !obraDe(e).some((o) => o.tipo === 'extractor')) a.push('El baño no tiene ventana ni extractor en el plano: necesita ventilación');
  if (['mover', 'nueva'].includes(r.luz) && !obraDe(e).some((o) => o.nuevo && ['luz', 'ele'].includes(OBRA[o.tipo][0]))) a.push('Falta marcar en el plano dónde van los puntos de luz y los enchufes nuevos');
  if (['mover', 'nueva'].includes(r.agua) && !obraDe(e).some((o) => o.nuevo && OBRA[o.tipo][0] === 'agua')) a.push('Falta marcar en el plano dónde van las tomas de agua y los desagües nuevos');
  if (r.ducha === 'obra' && !obraDe(e).some((o) => o.tipo === 'sumidero')) a.push('Falta marcar en el plano el sumidero de la ducha');
  if (['queda', 'anular'].includes(r.gas)) a.push('El gas solo lo puede tocar un instalador autorizado');
  if (r.luz === 'nueva') a.push('La instalación eléctrica nueva necesita un electricista autorizado y su boletín');
  const f = partesF(r.formato), al = f && alicatadoNuevo(e), d = al && al.length && despiece(al, ...f); if (d && d.tira && d.tira < 50) a.push(`Con el azulejo de ${nombreFormato(r.formato)} sale alguna tira de menos de 5 cm: conviene empezar centrado`);
  return a;
}
function avisosCasa(p) {
  const r = p.reforma || {}, a = [];
  if (r.anio === 'si' || r.anio === NOSE) a.push('Casa que puede ser anterior a 2002: antes de demoler, comprueba que no hay amianto en bajantes, tubos, depósitos o placas. Si lo hay o hay dudas, no lo toques: lo retira una empresa inscrita en el RERA');
  if (r.vive === 'si') a.push('Hay gente viviendo: dejar cada día agua, luz y un inodoro en uso, y cerrar la zona de obra para el polvo');
  if (r.sacar === 'ascensor') a.push('Escombro por el ascensor: protegerlo, avisar a la comunidad y sacarlo en sacos pequeños'); if (r.sacar === 'escalera') a.push('Escombro por la escalera: protegerla, avisar a la comunidad y sacarlo en sacos pequeños');
  return a;
}
const conReforma = (e) => !!e.reforma && Object.keys(e.reforma).length > 0;
// El orden de trabajos de todas las estancias juntas: [fase, [[qué, estancia, cantidad]]]
function ordenObra(p) {
  const es = p.estancias.filter((e) => conReforma(e) || obraDe(e).some((o) => o.nuevo)), l = es.flatMap((e) => partidas(e).map((x) => ({ ...x, e: e.nombre }))), hay = (f) => l.some((x) => x.fase === f), de = (n) => [[n, '', '']];
  const antes = { 0: [...de('Confirmar medidas y permisos'), ...de('Proteger lo que se queda, los pasos y los desagües'), ...de('Cortar el agua, la luz y el gas de la zona')], 1: hay(1) ? de('Sacar el escombro según se va picando') : [], 3: hay(3) ? de('Probar los tubos con presión y los desagües con agua antes de tapar') : [], 5: hay(5) ? de('Dejar secar la lámina y probarla con agua') : [], 9: de('Sellar juntas, probar todo y limpiar') };
  return FASES.map((f, i) => { const m = new Map(); l.filter((x) => x.fase === i).forEach((x) => { const k = x.n + '|' + x.e; m.set(k, m.has(k) ? { ...x, c: m.get(k).c + x.c } : x); }); return [f, [...m.values()].map((x) => [x.n, x.e, cantidad(x)]).concat(antes[i] || [])]; }).filter((x) => x[1].length);
}
// Limpia lo que llega de una copia
function limpiarReforma(o, casa, ids) {
  if (!o || typeof o !== 'object') return undefined; const r = {}, claves = casa ? R_CASA : [...R_OP, ...R_NUM, ...R_PAR, ...R_DES];
  Object.keys(o).filter((k) => claves.includes(k)).forEach((k) => {
    const v = o[k];
    if (R_NUM.includes(k) ? Number.isInteger(v) && v >= 0 && v <= 50000 || v === NOSE : R_PAR.includes(k) ? v === NOSE || Array.isArray(v) && v.length < 40 && v.every((i) => Number.isInteger(i) && i >= 0 && i < 40) : !R_DES.includes(k) && typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v)) r[k] = Array.isArray(v) ? [...new Set(v)] : v;
    else if (R_DES.includes(k) && v && typeof v === 'object') r[k] = Object.fromEntries(Object.entries(v).filter(([i, d]) => ids.has(i) && Object.hasOwn(DESTINOS, d)));
  });
  return Object.keys(r).length ? r : undefined;
}
