/* Sacar mobiliario y luz de las fotos. La app dice desde qué esquinas hacerlas, prepara lo que se le manda a Claude o a ChatGPT
   y coloca lo que contesta. Aquí no hay conexión con nadie: las fotos salen del móvil solo cuando se comparten. */
const NO_FOTO = ['pilar', 'viga', 'otro'], LUZ_FOTO = ['punto', 'foco', 'led', 'aplique', 'espejo', 'interruptor', 'enchufe', 'tv', 'registro', 'cuadro', 'sumidero', 'llave', 'termo', 'extractor', 'aire', 'termostato'];
const MARCA_FOTO = 'Instrucciones de Planos';
const llano = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// Lo que se puede reconocer en una foto, para cambiarlo sin tocar lo demás
const seVe = (o) => o.d === 0 || o.dist !== undefined ? LUZ_FOTO.includes(o.tipo) && !o.mueble : !NO_FOTO.includes(o.tipo);
const MUEBLES_FOTO = CATALOGO.flatMap((g) => g[1]).filter((m) => !NO_FOTO.includes(m[0]));

const cruza = (a, b, c, d) => { const z = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return z(a, b, c) * z(a, b, d) < -1 && z(c, d, a) * z(c, d, b) < -1; };
/* Las esquinas necesarias para que se vean todas las paredes: [{ letra, i, pt, ve }]. En una rectangular, dos opuestas.
   Las dos paredes que tocan la esquina no cuentan: desde ahí se ven de canto. */
function puntosFoto(e) {
  const v = vertices(e), ps = paredes(e), n = v ? v.length : 0; if (!n) return [];
  const trozos = ps.flatMap((p) => [.1, .3, .5, .7, .9].map((t) => ({ i: p.i, pt: [p.p[0] + p.d[0] * p.largo * t - p.n[0] * 20, p.p[1] + p.d[1] * p.largo * t - p.n[1] * 20] })));
  const c = v.map((q, i) => {
    const a = ps[(i + n - 1) % n], b = ps[i], m = Math.min(300, a.largo / 3, b.largo / 3), pt = [q[0] + (b.d[0] - a.d[0]) * m, q[1] + (b.d[1] - a.d[1]) * m];
    if (a.d[0] * b.d[1] - a.d[1] * b.d[0] <= 0 || !dentro(e, pt, 0)) return null; // saliente: ahí no se puede poner nadie
    return { i, pt, ve: new Set(trozos.map((t, k) => k).filter((k) => { const t = trozos[k]; return t.i !== a.i && t.i !== b.i && !ps.some((p) => cruza(pt, t.pt, p.p, p.q)); })) };
  }).filter(Boolean);
  const r = [], faltan = new Set(c.flatMap((x) => [...x.ve]));
  while (faltan.size) {
    const g = (x) => [...x.ve].filter((k) => faltan.has(k)).length, m = c.reduce((a, b) => g(b) > g(a) ? b : a);
    r.push({ ...m, letra: String.fromCharCode(65 + r.length) }); m.ve.forEach((k) => faltan.delete(k));
  }
  return r;
}
// Hacia dónde se mira desde un punto: al centro de lo que se ve
function miraFoto(e, q) { const n = paredes(e).length, a = paredes(e)[(q.i + n - 1) % n].d, b = paredes(e)[q.i].d, x = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...x) || 1; return [x[0] / l, x[1] / l]; }

const enCm = (mm) => Math.round(mm / 10);
function instrucciones(e, fotos) {
  const v = vertices(e), ps = paredes(e), ox = Math.min(...v.map((p) => p[0])), oy = Math.min(...v.map((p) => p[1])), n = ps.length, xy = (p) => `(${enCm(p[0] - ox)}, ${enCm(p[1] - oy)})`;
  return `${MARCA_FOTO}
Las ${fotos.length} fotos son de la misma estancia (${TIPOS[e.tipo] || 'estancia'}). Cada una lleva su letra en un círculo amarillo, abajo a la izquierda. Pueden llegar en otro orden: guíate por la letra.
${fotos.map((q) => `- Foto ${q.letra}, desde la esquina ${q.letra}, entre la pared ${(q.i + n - 1) % n + 1} y la pared ${q.i + 1}. De izquierda a derecha se tienen las paredes ${ps.map((_, j) => (q.i + j) % n + 1).join(', ')}.`).join('\n')}

Planta en centímetros, vista desde arriba: x crece a la derecha, y crece hacia abajo. Altura del techo: ${enCm(e.alto)}.
${ps.map((p) => `- Pared ${p.i + 1}: de ${xy(p.p)} a ${xy(p.q)}, ${enCm(p.largo)} de largo.${e.huecos.filter((h) => h.pared === p.i).map((h) => ` ${nombreHueco(h)} de ${enCm(h.ancho)}, desde ${enCm(h.dist)}.`).join('')}`).join('\n')}
"desde" es la distancia de la esquina izquierda de la pared, mirándola desde dentro, al borde izquierdo del objeto. La esquina izquierda es el primer punto de cada pared.

Di qué mobiliario, aparatos, luces y mecanismos se ven y dónde están. Reglas:
- Solo lo que se ve de verdad. Si no se ve, no lo pongas. No pongas vigas, pilares ni nada de otra estancia.
- Lo que sale en varias fotos se pone una vez.
- Usa puertas, ventanas y rincones para situar cada cosa, y tamaños reales. No pongas nada delante de una puerta.
- El mobiliario pegado a una pared va con la espalda en ella. "ancho" se mide a lo largo de esa pared y "fondo" hacia dentro. Una cama va en la pared del cabecero: 90 de ancho y 190 de fondo, por ejemplo.
- Encimera: el tramo entero de pared, aunque lleve encima placa o fregadero. Esos y los electrodomésticos van aparte.
- Un horno en columna es "Columna de horno". Si está bajo la placa, no lo pongas aparte. Los muebles altos no se ponen.
- Un enchufe por cada mecanismo: en una placa doble hay dos.

Nombres permitidos. Mobiliario: ${MUEBLES_FOTO.map((m) => m[1]).join(', ')}.
En pared, con "alto" desde el suelo: ${LUZ_FOTO.filter((t) => OBRA[t][3] === 'pared').map((t) => OBRA[t][1]).join(', ')}.
En techo o suelo, con "x" e "y": ${LUZ_FOTO.filter((t) => OBRA[t][3] !== 'pared').map((t) => OBRA[t][1]).join(', ')}. La tira LED lleva también "x2" e "y2", donde acaba.

Contesta solo con un bloque de código con este JSON, en centímetros:
{"planos":"${e.id}","cosas":[
{"que":"Encimera","pared":1,"desde":0,"ancho":240,"fondo":60},
{"que":"Isla","x":200,"y":150,"ancho":180,"fondo":90,"mira":"abajo"},
{"que":"Enchufe","pared":1,"desde":120,"alto":110},
{"que":"Foco","x":100,"y":100}]}
El mobiliario que no toca ninguna pared lleva "x" e "y" de su centro y "mira": hacia dónde da su frente en la planta (arriba, abajo, izquierda o derecha).`;
}
// De lo que se ha copiado saca la respuesta. Lanza un Error con el texto que hay que enseñar
function leerRespuesta(t) {
  t = String(t || '');
  if (t.includes(MARCA_FOTO)) throw new Error('Eso es lo que se manda. Copia la respuesta');
  let r; try { r = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1).replace(/[“”]/g, '"')); } catch (x) { r = null; }
  if (!r || !Array.isArray(r.cosas)) throw new Error('No hay ninguna respuesta copiada');
  return { id: String(r.planos || ''), cosas: r.cosas.filter((c) => c && typeof c === 'object').slice(0, 200).map((c) => Object.fromEntries(Object.entries(c).map(([k, x]) => [k, typeof x === 'string' && /^\d+([.,]\d+)?$/.test(x.trim()) ? Number(x.replace(',', '.')) : x]))) // a veces los números vienen entre comillas
  };
}

// Convierte la respuesta en muebles y puntos colocados. No toca la estancia
function colocarFotos(e, cosas) {
  const v = vertices(e), ps = paredes(e), ox = Math.min(...v.map((p) => p[0])), oy = Math.min(...v.map((p) => p[1])), muebles = [], obra = [], tapas = [];
  const num = (x, def, max = 50000) => Number.isFinite(x) ? Math.max(0, Math.min(max, Math.round(x) * 10)) : def, entre = (x, a, b) => Math.max(a, Math.min(b, x));
  const punto = (x, y) => Number.isFinite(x) && Number.isFinite(y) ? [Math.round(x * 10 + ox), Math.round(y * 10 + oy)] : null;
  const pon = (m, p, dist) => { m.rot = ((Math.round(Math.atan2(p.d[1], p.d[0]) / (Math.PI / 2)) * 90) + 360) % 360; const s = dist + m.w / 2; m.x = Math.round(p.p[0] + p.d[0] * s - p.n[0] * m.d / 2); m.y = Math.round(p.p[1] + p.d[1] * s - p.n[1] * m.d / 2); };
  const choca = (m) => !NO_CHOCAN.includes(m.tipo) && (!cabeMueble(e, m) || muebles.some((o) => !NO_CHOCAN.includes(o.tipo) && sePisan(esquinas(m), esquinas(o))));
  for (const c of cosas) {
    const n = llano(c.que), p = Number.isInteger(c.pared) ? ps[c.pared - 1] : null, k = MUEBLES_FOTO.find((m) => llano(m[1]) === n), t = !k && LUZ_FOTO.find((x) => llano(OBRA[x][1]) === n);
    if (k) {
      const m = { id: nuevoId(), tipo: k[0], nombre: k[1], w: num(c.ancho) || k[2], d: num(c.fondo, 0, 5000) || k[3], x: 0, y: 0, rot: 0, nuevo: false };
      if (p) {
        m.w = Math.min(m.w, p.largo); const s = entre(num(c.desde, 0), 0, p.largo - m.w);
        if (k[1] === 'Encimera') { tapas.push({ m, p, s }); continue; } // al final, para dejar sitio a los aparatos
        pon(m, p, s);
        // Si pisa otra cosa, se corre por su pared hasta el hueco más cercano
        if (choca(m)) { let bien = false; for (let i = 50; i <= 1500 && !bien; i += 50) for (const z of [s + i, s - i]) { if (z < 0 || z > p.largo - m.w) continue; pon(m, p, z); if (!choca(m)) { bien = true; break; } } if (!bien) pon(m, p, s); }
      } else {
        const q = punto(c.x, c.y); if (!q || !dentro(e, q, 0)) continue;
        m.rot = { abajo: 0, izquierda: 90, arriba: 180, derecha: 270 }[c.mira] || 0; [m.x, m.y] = q; llevar(e, m, ...q, 0);
      }
      muebles.push(m);
    } else if (t) {
      const o = { ...nuevaObra(t), nuevo: false };
      if (enPared(o)) { if (!p) continue; o.pared = p.i; if (o.w && num(c.ancho)) o.w = num(c.ancho); o.w = Math.min(o.w, p.largo); o.dist = entre(num(c.desde, 0), 0, p.largo - o.w); o.alto = Math.min(num(c.alto) || o.alto, e.alto); } else {
        const q = punto(c.x, c.y); if (!q || !dentro(e, q)) continue; [o.x, o.y] = q;
        if (t === 'led') { const z = punto(c.x2, c.y2); if (!z || !dentro(e, z)) continue; aLinea(e, o, q, z); if (o.w < 50) continue; }
      }
      obra.push(o);
    }
  }
  // La encimera ocupa lo que dejan libre los aparatos de su pared y la encimera que hace esquina con ella
  for (const { m, p, s } of tapas) {
    const c = [[s, s + m.w]], a = [];
    muebles.filter((o) => !NO_CHOCAN.includes(o.tipo) && sePisan(cuerpo(p, s, m), esquinas(o))).forEach((o) => { const l = esquinas(o).map((q) => (q[0] - p.p[0]) * p.d[0] + (q[1] - p.p[1]) * p.d[1]); a.push([Math.min(...l), Math.max(...l)]); });
    a.forEach(([x, y]) => { for (let i = c.length; i--;) { const [f, g] = c[i]; if (x < g && y > f) c.splice(i, 1, ...[[f, x], [y, g]].filter((q) => q[1] - q[0] >= 100)); } });
    c.forEach(([f, g]) => { const o = { ...m, id: nuevoId(), w: Math.round(g - f) }; pon(o, p, f); if (cabeMueble(e, o)) muebles.push(o); });
  }
  return { muebles, obra };
}
function cuerpo(p, s, m) { const q = (a, f) => [p.p[0] + p.d[0] * a - p.n[0] * f, p.p[1] + p.d[1] * a - p.n[1] * f]; return [q(s, 0), q(s + m.w, 0), q(s + m.w, m.d), q(s, m.d)]; }
