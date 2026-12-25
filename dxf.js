// DXF R12 (el más compatible). 1 unidad = 1 mm. Eje Y hacia arriba.
function crearDXF(habitaciones) {
  const s = [], par = function () { for (let i = 0; i < arguments.length; i++) s.push(arguments[i]); };
  const num = function (n) { return String(Number(n.toFixed(4))); };
  // Tildes y símbolos como \U+XXXX: así no dependen de la codificación del archivo
  const limpio = function (t) {
    return String(t).replace(/[\x00-\x1f]/g, ' ').replace(/[^\x20-\x7e]/g, function (c) {
      return '\\U+' + ('000' + c.charCodeAt(0).toString(16).toUpperCase()).slice(-4);
    });
  };
  const capas = { MUROS: 7, PUERTAS: 3, VENTANAS: 5, COTAS: 1, TEXTOS: 2 };

  par(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 0, 'ENDSEC');
  par(0, 'SECTION', 2, 'TABLES');
  par(0, 'TABLE', 2, 'LTYPE', 70, 1, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0, 0, 'ENDTAB');
  par(0, 'TABLE', 2, 'LAYER', 70, 6);
  par(0, 'LAYER', 2, '0', 70, 0, 62, 7, 6, 'CONTINUOUS');
  Object.keys(capas).forEach(function (c) { par(0, 'LAYER', 2, c, 70, 0, 62, capas[c], 6, 'CONTINUOUS'); });
  par(0, 'ENDTAB');
  par(0, 'TABLE', 2, 'STYLE', 70, 1, 0, 'STYLE', 2, 'STANDARD', 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 100, 3, 'arial.ttf', 4, '', 0, 'ENDTAB');
  par(0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');

  const texto = function (capa, x, y, alto, giro, valor, centrado) {
    par(0, 'TEXT', 8, capa, 10, num(x), 20, num(y), 30, 0, 40, num(alto), 1, limpio(valor), 50, giro);
    if (centrado) par(72, 1, 11, num(x), 21, num(y), 31, 0, 73, 2);
  };
  let x0 = 0;
  habitaciones.forEach(function (h) {
    const X = function (p) { return num(x0 + p[0]); }, Y = function (p) { return num(h.ancho - p[1]); };
    const angulo = function (c, p) { return (Math.round(Math.atan2(c[1] - p[1], p[0] - c[0]) * 180 / Math.PI) + 360) % 360; };
    figuras(h).forEach(function (f) {
      if (f.tipo === 'linea') {
        par(0, 'LINE', 8, f.capa, 10, X(f.a), 20, Y(f.a), 30, 0, 11, X(f.b), 21, Y(f.b), 31, 0);
      } else if (f.tipo === 'arco') {
        par(0, 'ARC', 8, f.capa, 10, X(f.c), 20, Y(f.c), 30, 0, 40, num(f.r), 50, angulo(f.c, f.a), 51, angulo(f.c, f.b));
      } else {
        // En DXF el alto es el de la mayúscula, no el del cuerpo de letra
        texto(f.capa, x0 + f.p[0], h.ancho - f.p[1], f.alto * 0.72, f.giro, f.valor, true);
      }
    });
    x0 += h.largo + margen(h) * 2 + 1000;
  });
  if (habitaciones.length) {
    texto('TEXTOS', 0, -Math.max.apply(null, habitaciones.map(margen)) - 200, 100, 0, AVISO, false);
  }
  par(0, 'ENDSEC', 0, 'EOF');
  return s.join('\r\n') + '\r\n';
}
