// El plano se describe una sola vez como líneas, arcos y textos por capa.
// De ahí salen el SVG y el DXF, así que siempre coinciden.
function altoTexto(h) { return Math.max(60, Math.max(h.largo, h.ancho) * 0.05); }
function margen(h) { return GROSOR + altoTexto(h) * 4.9; }

// Tramos de [desde, hasta] que no ocupa ningún hueco (ordenados)
function macizos(desde, hasta, huecos) {
  const r = [];
  let s = desde;
  huecos.forEach(function (x) {
    if (x.dist > s) r.push([s, x.dist]);
    s = Math.max(s, x.dist + x.ancho);
  });
  if (hasta > s) r.push([s, hasta]);
  return r;
}

function figuras(h) {
  const t = altoTexto(h), muros = paredes(h), salida = [];
  const linea = function (capa, a, b) { salida.push({ capa: capa, tipo: 'linea', a: a, b: b }); };
  const texto = function (capa, p, alto, giro, valor) {
    salida.push({ capa: capa, tipo: 'texto', p: p, alto: alto, giro: giro, valor: valor });
  };

  muros.forEach(function (m, i) {
    const huecos = h.huecos.filter(function (x) { return x.pared === i; })
      .sort(function (a, b) { return a.dist - b.dist; });
    // Punto a s mm del inicio de la pared y f mm hacia fuera
    const pto = function (s, f) {
      return [m.p[0] + m.d[0] * s + m.n[0] * f, m.p[1] + m.d[1] * s + m.n[1] * f];
    };
    // Cuánto avanza la cara exterior en cada extremo: +grosor en esquina normal, -grosor en la entrante
    const previa = muros[(i + muros.length - 1) % muros.length], sig = muros[(i + 1) % muros.length];
    const ini = GROSOR * (previa.n[0] * m.d[0] + previa.n[1] * m.d[1]);
    const fin = m.largo + GROSOR * (sig.n[0] * m.d[0] + sig.n[1] * m.d[1]);
    const llenos = macizos(0, m.largo, huecos);

    llenos.forEach(function (s) { linea('MUROS', pto(s[0], 0), pto(s[1], 0)); });
    macizos(ini, fin, huecos).forEach(function (s) { linea('MUROS', pto(s[0], GROSOR), pto(s[1], GROSOR)); });
    huecos.forEach(function (x) {
      const a = x.dist, b = x.dist + x.ancho;
      linea('MUROS', pto(a, 0), pto(a, GROSOR));
      linea('MUROS', pto(b, 0), pto(b, GROSOR));
      if (x.tipo === 'puerta') {
        linea('PUERTAS', pto(a, 0), pto(a, -x.ancho));
        salida.push({ capa: 'PUERTAS', tipo: 'arco', c: pto(a, 0), r: x.ancho, a: pto(a, -x.ancho), b: pto(b, 0) });
      } else {
        [0, GROSOR / 2, GROSOR].forEach(function (f) { linea('VENTANAS', pto(a, f), pto(b, f)); });
      }
    });

    // Cotas: siempre por fuera del rectángulo total, también las de la esquina entrante
    const fuera = function (s, f) {
      const p = pto(s, 0);
      if (m.n[0]) p[0] = m.n[0] > 0 ? h.largo + f : -f;
      else p[1] = m.n[1] > 0 ? h.ancho + f : -f;
      return p;
    };
    const cadena = function (cortes, f) {
      linea('COTAS', fuera(cortes[0], f), fuera(cortes[cortes.length - 1], f));
      cortes.forEach(function (s, k) {
        linea('COTAS', fuera(s, f - t * 0.35), fuera(s, f + t * 0.35));
        if (!k) return;
        const mide = s - cortes[k - 1], valor = cota(mide);
        const cabe = mide > valor.length * 0.5 * t;
        texto('COTAS', fuera(s - mide / 2, f + t * (cabe ? 0.75 : -0.75)), t, m.d[0] ? 0 : 90, valor);
      });
    };
    if (huecos.length) {
      const cortes = [0];
      huecos.forEach(function (x) { cortes.push(x.dist, x.dist + x.ancho); });
      cortes.push(m.largo);
      cadena(cortes.filter(function (s, k) { return !k || s > cortes[k - 1]; }), GROSOR + t * 1.7);
    }
    cadena([0, m.largo], GROSOR + t * (huecos.length ? 3.5 : 1.7));

    // Letra de la pared, en su tramo macizo más largo
    const mayor = llenos.reduce(function (a, b) { return b[1] - b[0] > a[1] - a[0] ? b : a; }, [0, 0]);
    texto('TEXTOS', pto(mayor[0] + (mayor[1] - mayor[0]) * 0.3, -t * 0.8), t * 0.9, 0, m.letra);
  });

  // Nombre y superficie, en el mayor rectángulo libre
  let r = [0, 0, h.largo, h.ancho];
  if (h.forma === 'L') {
    const a = h.corteLargo, b = h.corteAncho;
    const izq = h.esquina[1] === 'i', arriba = h.esquina[0] === 's';
    const vertical = [izq ? a : 0, 0, h.largo - a, h.ancho], horizontal = [0, arriba ? b : 0, h.largo, h.ancho - b];
    r = vertical[2] * vertical[3] > horizontal[2] * horizontal[3] ? vertical : horizontal;
  }
  const deLado = r[3] > r[2] * 1.5;
  const c = [r[0] + r[2] / 2, r[1] + r[3] / 2], sitio = (deLado ? r[3] : r[2]) * 0.7;
  [[h.nombre || 'Habitación', -0.65], [m2(mediciones(h).suelo) + ' m²', 0.65]].forEach(function (x) {
    const p = deLado ? [c[0] + x[1] * t, c[1]] : [c[0], c[1] + x[1] * t];
    texto('TEXTOS', p, Math.min(t, sitio / (x[0].length * 0.6)), deLado ? 90 : 0, x[0]);
  });
  return salida;
}

function escapar(s) {
  return String(s).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
}

function planoSVG(h) {
  const g = margen(h), xy = function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); };
  const dibujo = figuras(h).map(function (f) {
    if (f.tipo === 'linea') return '<path class="' + f.capa + '" d="M' + xy(f.a) + 'L' + xy(f.b) + '"/>';
    if (f.tipo === 'arco') return '<path class="' + f.capa + ' arco" d="M' + xy(f.a) + 'A' + f.r + ' ' + f.r + ' 0 0 0 ' + xy(f.b) + '"/>';
    return '<text class="' + f.capa + '" font-size="' + f.alto.toFixed(1) + '" dy=".35em" transform="translate(' + xy(f.p) +
      ') rotate(' + -f.giro + ')">' + escapar(f.valor) + '</text>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Plano acotado" viewBox="' +
    [-g, -g, h.largo + 2 * g, h.ancho + 2 * g].join(' ') + '">' + dibujo + '</svg>';
}
