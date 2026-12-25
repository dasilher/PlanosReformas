const test = require('node:test'), assert = require('node:assert');
const { caso, enL } = require('./cargar.js');
const con = (base, cambios) => revisar(Object.assign({}, base, cambios));
const puerta = (c) => Object.assign({ tipo: 'puerta', pared: 0, ancho: '0,80', alto: '2,10', dist: '0' }, c);

test('caso de referencia', () => {
  const r = revisar(caso), m = mediciones(r.h);
  assert.ok(r.todoBien);
  assert.deepEqual([m2(m.suelo), m2(m.techo), m2(m.brutas), m2(m.netas), ml(m.rodapie)], ['12,00', '12,00', '35,00', '31,88', '13,20']);
});

test('coma, punto y textos que no son medidas', () => {
  assert.equal(aMm('3,25'), 3250);
  assert.equal(aMm(' 3.25 '), 3250);
  assert.equal(aMm('4,'), 4000);
  ['', ',', 'abc', '-2', '1.234,5', '1,2,3', '1e3'].forEach((t) => assert.ok(isNaN(aMm(t)), t));
});

test('las cotas no esconden milímetros', () => {
  assert.equal(cota(3457), '3,457');
  assert.equal(cota(3450), '3,45');
});

test('forma en L: superficie, perímetro y paredes en las cuatro esquinas', () => {
  ['si', 'sd', 'id', 'ii'].forEach((esquina) => {
    const r = con(enL, { esquina, huecos: [] }), m = mediciones(r.h), p = paredes(r.h);
    assert.ok(r.todoBien);
    assert.equal(m.suelo, 10.5e6);
    assert.equal(m.rodapie, 14000);
    assert.equal(p.length, 6);
    p.forEach((x, i) => assert.equal(x.d[0] * p[(i + 1) % 6].d[0] + x.d[1] * p[(i + 1) % 6].d[1], 0));
    // Superficie calculada solo con los vértices
    const v = vertices(r.h);
    assert.equal(v.reduce((s, a, i) => s + a[0] * v[(i + 1) % 6][1] - v[(i + 1) % 6][0] * a[1], 0) / 2, 10.5e6);
  });
});

test('medidas de habitación no válidas', () => {
  assert.ok(con(caso, { largo: '0' }).errores.largo);
  assert.ok(con(caso, { largo: '400' }).errores.largo); // centímetros por error
  assert.ok(con(caso, { alto: '' }).errores.alto);
  assert.ok(con(enL, { corteLargo: '4' }).errores.corteLargo);
  assert.ok(con(enL, { corteAncho: '' }).errores.corteAncho);
});

test('huecos: no caben, se solapan o están justo al lado', () => {
  const e = (...huecos) => con(caso, { huecos }).erroresHuecos;
  assert.match(e(puerta({ dist: '3,21' }))[0], /No cabe/);
  assert.equal(e(puerta({ dist: '3,20' }))[0], '');
  assert.match(e(puerta({ alto: '2,60' }))[0], /más alto/);
  assert.match(e(puerta(), puerta({ dist: '0,79' }))[1], /solapa/);
  assert.equal(e(puerta(), puerta({ dist: '0,80' }))[1], '');
  assert.equal(e(puerta(), puerta({ pared: 1 }))[1], '');
  assert.match(e(puerta({ pared: 5 }))[0], /pared/);
  assert.match(e(puerta({ dist: '' }))[0], /Distancia/);
});

test('un hueco con error no se descuenta', () => {
  const r = con(caso, { huecos: [puerta({ dist: '9' })] });
  assert.equal(r.todoBien, false);
  assert.equal(mediciones(r.h).rodapie, 14000);
});

test('el nombre no puede romper el SVG ni el DXF', () => {
  const h = con(caso, { nombre: '<b>"&\nx' }).h;
  assert.ok(!planoSVG(h).includes('<b>'));
  assert.match(crearDXF([h]), /<b>"& x\r\n/);
});
