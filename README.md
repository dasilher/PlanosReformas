# Planos

App web para sacar un plano acotado, mediciones y DXF a partir de unas pocas medidas.
HTML, CSS y JavaScript sin dependencias ni compilación: basta con servir la carpeta.

Los datos se quedan en el móvil; la app no envía nada.

- `calculos.js`: medidas, validación y mediciones
- `plano.js`: dibujo (SVG) · `dxf.js`: exportación · `app.js`: pantalla

Pruebas: `node --test pruebas/calculos.test.js` y `python3 pruebas/dxf_prueba.py` (necesita `pip install ezdxf`).
