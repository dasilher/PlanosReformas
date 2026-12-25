// Carga los mismos archivos que usa el navegador, sin módulos ni compilación
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['calculos.js', 'plano.js', 'dxf.js'].map(function (f) {
  return fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
}).join('\n'));

const caso = {
  nombre: 'Salón', largo: '4,00', ancho: '3.00', alto: '2,50', forma: 'R', esquina: 'sd', corteLargo: '', corteAncho: '',
  huecos: [
    { tipo: 'puerta', pared: 0, ancho: '0,80', alto: '2,10', dist: '0,10' },
    { tipo: 'ventana', pared: 2, ancho: '1,20', alto: '1,20', dist: '1,00' }
  ]
};
const enL = Object.assign({}, caso, { nombre: 'Baño', forma: 'L', corteLargo: '1,50', corteAncho: '1' });
module.exports = { caso, enL };
// node pruebas/cargar.js -> escribe por pantalla el DXF que revisa dxf_prueba.py
if (require.main === module) process.stdout.write(crearDXF([revisar(caso).h, revisar(enL).h]));
