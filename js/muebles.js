// Catálogo. Medidas habituales en mm (ancho x fondo); se pueden cambiar todas.
const CATALOGO = [
  ['Dormitorio', [['cama', 'Cama doble', 1500, 1900], ['cama1', 'Cama individual', 900, 1900], ['mesilla', 'Mesilla', 450, 400], ['armario', 'Armario', 1800, 600], ['mueble', 'Cómoda', 1200, 450], ['escritorio', 'Escritorio', 1200, 600], ['silla', 'Silla', 450, 450]]],
  ['Salón', [['sofa', 'Sofá', 2200, 900], ['sillon', 'Sillón', 850, 850], ['mesa', 'Mesa de centro', 1000, 600], ['mueble', 'Mueble de TV', 1800, 400], ['comedor', 'Mesa de comedor', 1600, 900], ['redonda', 'Mesa redonda', 1100, 1100], ['mueble', 'Estantería', 800, 300], ['alfombra', 'Alfombra', 2000, 1400]]],
  ['Cocina', [['encimera', 'Encimera', 1800, 600], ['fregadero', 'Fregadero', 800, 600], ['placa', 'Placa', 600, 600], ['nevera', 'Frigorífico', 600, 650], ['lavadora', 'Lavadora', 600, 600], ['encimera', 'Lavavajillas', 600, 600], ['encimera', 'Columna de horno', 600, 600], ['isla', 'Isla', 1800, 900]]],
  ['Baño', [['ducha', 'Plato de ducha', 1200, 800], ['banera', 'Bañera', 1700, 700], ['inodoro', 'Inodoro', 360, 650], ['bide', 'Bidé', 360, 550], ['lavabo', 'Lavabo con mueble', 800, 460], ['radiador', 'Toallero', 500, 80]]],
  ['Obra y otros', [['pilar', 'Pilar', 300, 300], ['tabique', 'Tabique', 1000, 100], ['viga', 'Viga', 3000, 300], ['radiador', 'Radiador', 1000, 100], ['otro', 'Otro', 1000, 500]]]
];

/* Dibujo de cada mueble en su propio eje: la espalda (lado de la pared) en y = 0.
   R rectángulo, L línea fina, C círculo, B curva cerrada [inicio, ...tramos de 6 números] */
const SIMBOLOS = {
  cama: (w, d, { R, L }) => { R(0, 0, w, d, 40); R(w * .06, 90, w * .41, 380, 60); R(w * .53, 90, w * .41, 380, 60); L(0, 620, w, 620); L(0, 760, w, 760); L(w * .62, 760, w, Math.min(d, 1150)); },
  cama1: (w, d, { R, L }) => { R(0, 0, w, d, 40); R(w * .14, 90, w * .72, 360, 60); L(0, 600, w, 600); L(0, 730, w, 730); L(w * .45, 730, w, Math.min(d, 1100)); },
  mesilla: (w, d, { R, L, C }) => { const r = Math.min(w, d) * .27; R(0, 0, w, d, 15); C(w / 2, d / 2, r); L(w / 2 - r * .5, d / 2, w / 2 + r * .5, d / 2); L(w / 2, d / 2 - r * .5, w / 2, d / 2 + r * .5); },
  armario: (w, d, { R, L }) => { const n = Math.max(1, Math.round(w / 600)); R(0, 0, w, d); L(40, d / 2, w - 40, d / 2); for (let i = 1; i < n; i++) L(w / n * i, 0, w / n * i, d); for (let x = 110; x < w - 60; x += 130) L(x - 22, d * .22, x + 22, d * .78); L(0, d - 35, w, d - 35); },
  mueble: (w, d, { R, L }) => { const n = Math.max(1, Math.round(w / 600)); R(0, 0, w, d); L(0, d - 30, w, d - 30); for (let i = 1; i < n; i++) L(w / n * i, 0, w / n * i, d - 30); },
  escritorio: (w, d, { R }) => { R(0, 0, w, d, 10); R(w / 2 - 210, 60, 420, 40, 10); },
  silla: (w, d, { R }) => { R(0, d * .1, w, d * .9, 60); R(0, 0, w, d * .16, 30); },
  sofa: (w, d, { R, L }) => { const b = Math.min(170, w * .12), n = Math.max(1, Math.round((w - 2 * b) / 650)); R(0, 0, w, d, 90); L(b, 220, w - b, 220); L(b, 220, b, d); L(w - b, 220, w - b, d); for (let i = 1; i < n; i++) L(b + (w - 2 * b) / n * i, 220, b + (w - 2 * b) / n * i, d); },
  sillon: (w, d, a) => SIMBOLOS.sofa(w, d, a),
  mesa: (w, d, { R }) => { R(0, 0, w, d, 30); R(40, 40, w - 80, d - 80, 15); },
  comedor: (w, d, { R, L }) => { R(0, 0, w, d, 30); L(w / 2, 0, w / 2, d); },
  redonda: (w, d, { E }) => { E(w / 2, d / 2, w / 2, d / 2); E(w / 2, d / 2, w / 2 - 45, d / 2 - 45); },
  alfombra: (w, d, { R }) => { R(0, 0, w, d, 20); R(70, 70, w - 140, d - 140, 10); },
  encimera: (w, d, { R, L }) => { R(0, 0, w, d); L(0, d - 30, w, d - 30); },
  isla: (w, d, { R }) => { R(0, 0, w, d); R(30, 30, w - 60, d - 60); },
  fregadero: (w, d, { R, L, C }) => { R(0, 0, w, d); R(w * .08, d * .22, w * .5, d * .6, 40); C(w * .33, d * .52, 25); for (let i = 0; i < 5; i++) L(w * (.66 + i * .06), d * .28, w * (.66 + i * .06), d * .76); L(w * .33, d * .06, w * .33, d * .3); },
  placa: (w, d, { R, C }) => { R(0, 0, w, d); const r = Math.min(w, d) * .15; [[.28, .3], [.72, .3], [.28, .7], [.72, .7]].forEach(([x, y], i) => { C(w * x, d * y, i % 3 ? r : r * .8); C(w * x, d * y, r * .25); }); },
  nevera: (w, d, { R, L }) => { R(0, 0, w, d, 15); L(0, d - 60, w, d - 60); L(w * .2, d * .2, w * .8, d * .7); L(w * .8, d * .2, w * .2, d * .7); },
  lavadora: (w, d, { R, C, L }) => { R(0, 0, w, d, 15); C(w / 2, d * .52, Math.min(w, d) * .3); L(0, d * .13, w, d * .13); },
  ducha: (w, d, { R, L, C }) => { R(0, 0, w, d); R(45, 45, w - 90, d - 90, 40); L(45, 45, w - 45, d - 45); L(w - 45, 45, 45, d - 45); C(w / 2, d / 2, 45); },
  banera: (w, d, { R, C }) => { R(0, 0, w, d, 20); R(70, 70, w - 140, d - 140, (d - 140) * .42); C(w * .13, d / 2, 28); },
  inodoro: (w, d, { R, B }) => { R(0, 0, w, 160, 20); B([.08 * w, 160], [-.02 * w, .75 * d, .2 * w, d, w / 2, d], [.8 * w, d, 1.02 * w, .75 * d, .92 * w, 160]); B([.2 * w, 230], [.12 * w, .72 * d, .28 * w, d - 60, w / 2, d - 60], [.72 * w, d - 60, .88 * w, .72 * d, .8 * w, 230]); },
  bide: (w, d, { B, C }) => { B([.06 * w, 0], [-.02 * w, .7 * d, .2 * w, d, w / 2, d], [.8 * w, d, 1.02 * w, .7 * d, .94 * w, 0]); B([.2 * w, 120], [.12 * w, .7 * d, .28 * w, d - 60, w / 2, d - 60], [.72 * w, d - 60, .88 * w, .7 * d, .8 * w, 120]); C(w / 2, d * .5, 20); },
  lavabo: (w, d, { R, C, L }) => { R(0, 0, w, d); C(w / 2, d * .54, Math.min(w, d) * .38); C(w / 2, d * .54, 22); L(w / 2, 20, w / 2, d * .3); },
  radiador: (w, d, { R, L }) => { R(0, 0, w, d); for (let x = 80; x < w; x += 80) L(x, 0, x, d); },
  pilar: (w, d, { R }) => R(0, 0, w, d),
  tabique: (w, d, { R }) => R(0, 0, w, d),
  viga: (w, d, { L }) => { L(0, 0, w, 0); L(0, d, w, d); },
  otro: (w, d, { R, L }) => { R(0, 0, w, d); L(0, 0, w, d); L(w, 0, 0, d); }
};
