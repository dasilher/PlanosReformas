// Pone en sw.js una versión calculada con el contenido de los archivos. Ejecutar antes de publicar.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const f = path.join(__dirname, 'sw.js'), t = fs.readFileSync(f, 'utf8'), h = crypto.createHash('sha256');
const lista = [...t.match(/ARCHIVOS = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((a) => a !== './');
lista.forEach((a) => h.update(fs.readFileSync(path.join(__dirname, a))));
h.update(t.replace(/VERSION = '\w*'/, ''));
const nuevo = t.replace(/VERSION = '\w*'/, `VERSION = '${h.digest('hex').slice(0, 10)}'`);
if (process.argv[2] === '--comprobar') process.exit(nuevo === t ? 0 : 1);
fs.writeFileSync(f, nuevo);
