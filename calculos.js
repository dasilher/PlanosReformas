// Cálculos. Todo en milímetros enteros; eje Y hacia abajo, como en pantalla.
const GROSOR = 100; // muro dibujado: solo representación
const AVISO = 'Plano orientativo. Se suponen esquinas a 90°. Comprobar medidas antes de fabricar o cortar';

// "3,25" o "3.25" (metros) -> 3250. Devuelve NaN si no es un número claro.
function aMm(texto) {
  const t = String(texto).trim().replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Math.round(Number(t) * 1000) : NaN;
}

function decimales(n) { return n.toFixed(2).replace('.', ','); }
function m2(mm2) { return decimales(Math.round(mm2 / 1e4) / 100); }
function ml(mm) { return decimales(Math.round(mm / 10) / 100); }
// En las cotas no se esconden los milímetros: 3457 -> "3,457"
function cota(mm) { return mm % 10 ? (mm / 1000).toFixed(3).replace('.', ',') : ml(mm); }

// Vértices interiores en sentido horario: el inicio de cada pared es siempre
// su esquina izquierda mirándola desde dentro.
function vertices(h) {
  const L = h.largo, W = h.ancho, a = h.corteLargo, b = h.corteAncho;
  if (h.forma !== 'L') return [[0, 0], [L, 0], [L, W], [0, W]];
  return {
    si: [[a, 0], [L, 0], [L, W], [0, W], [0, b], [a, b]],
    sd: [[0, 0], [L - a, 0], [L - a, b], [L, b], [L, W], [0, W]],
    id: [[0, 0], [L, 0], [L, W - b], [L - a, W - b], [L - a, W], [0, W]],
    ii: [[0, 0], [L, 0], [L, W], [a, W], [a, W - b], [0, W - b]]
  }[h.esquina];
}

function paredes(h) {
  const v = vertices(h);
  return v.map(function (p, i) {
    const q = v[(i + 1) % v.length];
    const largo = Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]);
    const d = [(q[0] - p[0]) / largo, (q[1] - p[1]) / largo];
    // n: normal hacia fuera
    return { letra: 'ABCDEF'[i], p: p, d: d, n: [d[1], -d[0]], largo: largo };
  });
}

function medidaMal(mm, max) {
  if (isNaN(mm)) return 'Escribe un número, por ejemplo 3,25';
  if (mm <= 0) return 'Tiene que ser mayor que 0';
  if (mm > max) return '¿Seguro? Se escribe en metros (máximo ' + max / 1000 + ')';
  return '';
}

// Recibe lo escrito (textos) y devuelve medidas en mm, errores y solo los huecos válidos.
function revisar(e) {
  const errores = {}, h = { nombre: e.nombre, forma: e.forma, esquina: e.esquina };
  const campos = { largo: 50000, ancho: 50000, alto: 10000 };
  if (e.forma === 'L') { campos.corteLargo = 50000; campos.corteAncho = 50000; }
  Object.keys(campos).forEach(function (c) {
    h[c] = aMm(e[c]);
    const mal = medidaMal(h[c], campos[c]);
    if (mal) errores[c] = mal;
  });
  if (h.corteLargo >= h.largo) errores.corteLargo = 'Tiene que ser menor que el largo total';
  if (h.corteAncho >= h.ancho) errores.corteAncho = 'Tiene que ser menor que el ancho total';
  const ok = !Object.keys(errores).length;
  const muros = ok ? paredes(h) : [];
  h.huecos = [];
  const erroresHuecos = e.huecos.map(function (t) {
    if (!ok) return '';
    const x = { tipo: t.tipo, pared: t.pared, ancho: aMm(t.ancho), alto: aMm(t.alto), dist: aMm(t.dist) };
    const muro = muros[x.pared];
    if (!muro) return 'Elige en qué pared está';
    if (medidaMal(x.ancho, 50000)) return 'Ancho: ' + medidaMal(x.ancho, 50000);
    if (medidaMal(x.alto, 10000)) return 'Alto: ' + medidaMal(x.alto, 10000);
    if (isNaN(x.dist)) return 'Distancia: escribe un número (puede ser 0)';
    if (x.dist + x.ancho > muro.largo) {
      return 'No cabe: la pared ' + muro.letra + ' mide ' + cota(muro.largo) + ' m y el hueco acaba en ' + cota(x.dist + x.ancho) + ' m';
    }
    if (x.alto > h.alto) return 'No cabe: es más alto que la habitación (' + cota(h.alto) + ' m)';
    const choca = h.huecos.some(function (o) {
      return o.pared === x.pared && x.dist < o.dist + o.ancho && o.dist < x.dist + x.ancho;
    });
    if (choca) return 'Se solapa con otro hueco de la pared ' + muro.letra;
    h.huecos.push(x);
    return '';
  });
  return { ok: ok, h: h, errores: errores, erroresHuecos: erroresHuecos, todoBien: ok && !erroresHuecos.some(Boolean) };
}

function mediciones(h) {
  const suma = function (lista, f) { return lista.reduce(function (s, x) { return s + f(x); }, 0); };
  const perimetro = suma(paredes(h), function (p) { return p.largo; });
  const suelo = h.largo * h.ancho - (h.forma === 'L' ? h.corteLargo * h.corteAncho : 0);
  const brutas = perimetro * h.alto;
  return {
    suelo: suelo,
    techo: suelo,
    brutas: brutas,
    netas: brutas - suma(h.huecos, function (x) { return x.ancho * x.alto; }),
    rodapie: perimetro - suma(h.huecos, function (x) { return x.tipo === 'puerta' ? x.ancho : 0; })
  };
}
