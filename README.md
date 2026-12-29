# Planos

App en español para medir reformas: proyectos, fotos, planos a escala con cotas y muebles, y un PDF listo para enviar.
Se instala en el móvil desde Chrome y funciona sin conexión. No hay cuentas ni servidor: los datos se quedan en el teléfono.

## Cómo está hecha

HTML, CSS y JavaScript sin compilar. Una sola dependencia, jsPDF, incluida en `lib/`.

| Archivo | Qué hace |
|---|---|
| `js/calculos.js` | Medidas, geometría, mediciones, avisos y qué medidas faltan |
| `js/muebles.js` | Catálogo de muebles y su dibujo |
| `js/reforma.js` | Cómo va a quedar cada estancia, qué se mueve, y el planning de obra: preguntas, demolición, cables por color, formatos de azulejo, cantidades y orden de trabajos |
| `js/tubos.js` | Por dónde van el agua, los desagües y la luz, y el planning con la medida y el material de cada trabajo |
| `js/alicatado.js` | Los alicatados de cada estancia: qué paredes llevan cada azulejo, cómo se coloca y dónde empieza |
| `js/planning.js` | Las hojas del PDF de obra: una por trabajo, una por pared, el planning y la compra |
| `js/obra.js` | Obra: luz, enchufes, agua y clima sobre el plano, con sus símbolos |
| `js/plano.js` | El plano, igual para la pantalla y el PDF |
| `js/datos.js` | Guardado en el móvil, fotos y copias de seguridad |
| `js/fotos.js` | Sacar mobiliario y luz de las fotos: desde dónde hacerlas, qué se manda a Claude y dónde se pone lo que contesta |
| `js/pdf.js` | Páginas del PDF |
| `js/app.js` | Pantallas y manejo |
| `sw.js` | Uso sin conexión |

Todas las medidas se guardan en milímetros. La forma de una estancia puede ser rectangular, dibujada con el dedo (ángulos rectos, tantas paredes como haga falta) o irregular (cuatro paredes y una diagonal). El techo puede ser plano, a 1 agua o a 2 aguas, en toda la estancia o en una parte.

Cada estancia tiene el plano de cómo está ahora y, si hay obra, el de cómo va a quedar. El segundo se guarda como otra estancia oculta (`de` dice de cuál sale) y cada cosa lleva el mismo `id` en los dos. `cuadra(p)` los mantiene de acuerdo cada vez que se guarda.

## Antes de publicar un cambio

```
node version.js                      # avisa a los móviles de que hay versión nueva
node --test pruebas/*.test.js
node pruebas/navegador.js            # necesita Playwright
node pruebas/pantallas.js            # móvil, tablet y ordenador
```

Las versiones nuevas nunca deben borrar almacenes de la base de datos `planos`.

## Licencias incluidas

Archivo (SIL OFL), Phosphor Icons (MIT) y jsPDF (MIT). Las fotos del proyecto de ejemplo son imágenes generadas por ordenador.
