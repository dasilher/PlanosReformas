/* Ventilación y climatización. Todo son elementos de obra: en el techo, { x, y }; en pared, { pared, dist, alto }.
   Reglas: DC-09, art. 13 (ventana practicable) y alturas libres; CTE DB-HS 3 (extracción en baños y cocinas, a menos de 20 cm del techo y a más de 10 de un rincón, 4 cm² de rejilla por l/s) */
// Lo que se ofrece: [nombre, tipo en el techo, tipo en la pared]
const QUE_AIRE = { reja: ['Rejilla de extracción', 'reja', 'rejaP'], motor: ['Extractor con motor', 'extractor', 'extractorP'], entrada: ['Entrada de aire de la calle', '', 'entrada'], imp: ['Rejilla por donde sale el aire', 'imp', 'impP'], ret: ['Rejilla de retorno', 'ret', 'retP'], maquina: ['Máquina de conductos', 'maquina', ''], cassette: ['Cassette', 'cassette', ''], split: ['Split', '', 'aire'] };
const CLIMAS = [['no', 'No lleva'], ['split', 'Split de pared'], ['conductos', 'Por conductos'], ['cassette', 'Cassette de techo']];
const SACA = ['extractor', 'extractorP', 'reja', 'rejaP'], DE_CLIMA = { split: ['split'], conductos: ['maquina', 'imp', 'ret'], cassette: ['cassette'] };
const T_CLIMA = ['aire', 'imp', 'impP', 'ret', 'retP', 'maquina', 'cassette'], T_AIRE = [...SACA, 'entrada', ...T_CLIMA];
const airesDe = (e, l = T_AIRE) => obraDe(e).filter((o) => l.includes(o.tipo)), humedoHS = (e) => ['bano', 'cocina'].includes(e.tipo), hayVentana = (e) => e.huecos.some((h) => h.tipo === 'ventana' && destinoH(e, h) !== 'quita');
const CAUDAL = 8, REJILLA = 4 * CAUDAL, TUBO_AIRE = 125, MEDIO = { reja: 100, extractor: 100, imp: 200, ret: 200, maquina: 400, cassette: 300 }; // l/s de un local húmedo (3 dormitorios o más, el caso más exigente), cm² y mm
// Alto del techo terminado en el sitio de un elemento de pared
function techoEnPared(e, o) { const p = paredes(e)[o.pared], pt = (m) => [0, 1].map((k) => p.p[k] + p.d[k] * m); return Math.min(...alturas(e, pt(o.dist), pt(Math.min(p.largo, o.dist + Math.max(o.w, 1)))).map((x) => x[1])) + masTecho(e); }
// Coloca el elemento donde dice el dedo, corrido lo justo para que cumpla. Devuelve el motivo si ahí no puede ir
function situaAire(e, o, pt) {
  if (enPared(o)) {
    const c = paredCercana(e, pt), p = paredes(e)[c.i]; if (p.largo < o.w + 200) return 'En esa pared no cabe';
    const dist = Math.round(Math.max(100, Math.min(p.largo - o.w - 100, c.a - o.w / 2)) / 10) * 10, q = { ...o, pared: c.i, dist }, t = techoEnPared(e, q); // a 10 cm de los rincones
    q.alto = Math.round(Math.max(o.tipo === 'entrada' ? 1800 : 0, SACA.includes(o.tipo) ? t - 150 : Math.min(OBRA[o.tipo][4], t - 250))); const h = tapaHueco(e, q); if (h) return `Ahí está la ${nombreHueco(h).toLowerCase()}. Ponlo a un lado`; Object.assign(o, q); return '';
  }
  const m = MEDIO[o.tipo] + 100; let [x, y] = pt; if (!dentro(e, pt, 0)) return 'Eso queda fuera de la habitación';
  for (let i = 0; i < 3; i++) paredes(e).forEach((p) => { const a = Math.max(0, Math.min(p.largo, (x - p.p[0]) * p.d[0] + (y - p.p[1]) * p.d[1])), d = Math.hypot(p.p[0] + p.d[0] * a - x, p.p[1] + p.d[1] * a - y); if (d < m) { x -= p.n[0] * (m - d); y -= p.n[1] * (m - d); } });
  if (!dentro(e, [x, y], 0) || paredCercana(e, [x, y]).dist < MEDIO[o.tipo]) return 'Ahí no cabe'; const r = MEDIO[o.tipo], c = { x: x - r, y: y - r, w: 2 * r, d: 2 * r };
  if (vigasDe(e).some((v) => pisaF(c, rectDe(v)))) return 'Ahí está la viga, y no se corta ni se taladra. Ponlo a un lado'; if (fososDe(e).some((f) => pisaF(c, rectF(f)) && !(c.x >= f.x && c.y >= f.y && c.x + c.w <= f.x + f.w && c.y + c.d <= f.y + f.d))) return 'Queda en el canto del foso. Ponlo dentro o fuera';
  o.x = Math.round(x / 10) * 10; o.y = Math.round(y / 10) * 10; return '';
}
const tapaHueco = (e, o) => e.huecos.find((h) => h.pared === o.pared && destinoH(e, h) !== 'quita' && h.dist < o.dist + o.w && h.dist + h.ancho > o.dist && piesHueco(h) < o.alto + 100 && piesHueco(h) + h.alto > o.alto - 100);
// Altura que pide la DC-09. Con 2,50 deja descuelgues hasta 2,20 en un 10 % de la superficie: lo que no está bajado cuenta por los fosos
function techoDC(e) {
  const hs = paredes(e).flatMap((q) => alturas(e, q.p, q.q).map((x) => x[1])), libre = hs.length ? Math.min(...hs) + masTecho(e) : 1e6, min = techoMin(e); if (!bajaTecho(e) || libre >= min) return '';
  if (min > 2200 && libre >= 2200 && fososDe(e).length) { const s = areaDe(vertices(e)), alto = fososDe(e).filter((f) => libre + f.sube >= min).reduce((a, f) => a + f.w * f.d, 0); if ((s - alto) / s <= .1) return ''; }
  return `El techo quedaría a ${cota(libre)} m. La DC-09 pide ${cota(min)} m${min > 2200 ? ', y solo deja bajar hasta 2,20 en un 10 % de la superficie' : ''}`;
}
function avisosAire(e) {
  const r = respuestas(e), a = [], saca = airesDe(e, SACA), b = numDe(e, 'techoB', 0), hueco = b - PERFIL, arriba = airesDe(e).filter((o) => !enPared(o)), clima = r.climaN && !['no', NOSE].includes(r.climaN);
  if (humedoHS(e)) { if (!saca.length && (r.vent || e.tipo === 'bano' && !hayVentana(e))) a.push(`Falta la extracción de aire. El CTE (DB-HS 3) la pide en ${e.tipo === 'bano' ? 'los baños' : 'las cocinas, aparte de la campana'}, aunque haya ventana`); }
  else if (r.vent && ['dormitorio', 'salon'].includes(e.tipo) && !hayVentana(e)) a.push('No hay ventana. La DC-09 pide luz y aire de la calle en salones y dormitorios (artículos 12 y 13)');
  saca.filter(enPared).forEach((o) => { const p = paredes(e)[o.pared]; if (!p) return; if (techoEnPared(e, o) - o.alto > 200) a.push(`${o.nombre}: tiene que quedar a menos de 20 cm del techo (DB-HS 3)`); if (o.dist < 100 || p.largo - o.dist - o.w < 100) a.push(`${o.nombre}: tiene que quedar a más de 10 cm del rincón (DB-HS 3)`); });
  airesDe(e, ['entrada']).forEach((o) => { if (o.alto < 1800) a.push(`${o.nombre}: tiene que quedar a 1,80 m del suelo o más`); });
  if (arriba.some((o) => o.nuevo)) { if (r.techoN && r.techoN !== NOSE && !bajaTecho(e)) a.push('Hay rejillas o máquinas en el techo, pero no se ha elegido falso techo: no hay por dónde llevar los tubos'); else if (bajaTecho(e) && b && hueco < TUBO_AIRE) a.push(`Encima del techo quedan ${decimales(Math.max(0, hueco) / 10, 0)} cm: no cabe un tubo de ventilación de ${decimales(TUBO_AIRE / 10, 1)} cm`); }
  if (airesDe(e, ['maquina', 'cassette']).length && bajaTecho(e) && b && b < 300) a.push('La máquina del techo suele necesitar unos 30 cm de bajada: míralo en su ficha');
  if (clima) DE_CLIMA[r.climaN].forEach((k) => { if (!airesDe(e, QUE_AIRE[k].slice(1)).length && !(k === 'maquina' || k === 'ret')) a.push(`Falta marcar dónde va: ${QUE_AIRE[k][0].toLowerCase()}`); });
  if (r.climaN === 'conductos' && airesDe(e, ['maquina']).length) a.push('La máquina de conductos necesita una trampilla en el techo para poder revisarla'); return a;
}
