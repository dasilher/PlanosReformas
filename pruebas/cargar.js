// Carga los mismos archivos que usa el navegador, sin compilar nada
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['calculos', 'muebles', 'plano', 'obra', 'reforma', 'recinto', 'limites', 'reparto', 'acabados', 'alicatado', 'aire', 'tubos', 'iconos', 'datos', 'fotos'].map((f) => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n') +
  '\nglobalThis.T={CATALOGO,SIMBOLOS,ESTILOS,LADOS,ICONOS,limpiarProyecto,PARTIDA,nuevaEstancia,OBRA,SIGNOS,GRUPOS_OBRA};Object.assign(globalThis,{R_CASA,FORMATOS,FASES});');
const base = (c) => ({ forma: 'R', largo: 4000, ancho: 3000, alto: 2500, muro: 100, aprox: {}, muebles: [],
  huecos: [{ id: 'p', tipo: 'puerta', pared: 2, ancho: 800, alto: 2100, dist: 200 }, { id: 'v', tipo: 'ventana', pared: 0, ancho: 1200, alto: 1200, antepecho: 1000, dist: 1400 }], ...c });
module.exports = { base };
