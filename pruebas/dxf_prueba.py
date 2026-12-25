"""Abre el DXF con ezdxf (lector independiente) y comprueba capas y medidas.
   pip install ezdxf && python3 pruebas/dxf_prueba.py"""
import io, math, os, subprocess
import ezdxf
from ezdxf.lldxf.encoding import decode_dxf_unicode

aqui = os.path.dirname(os.path.abspath(__file__))
texto = subprocess.run(['node', os.path.join(aqui, 'cargar.js')], check=True, capture_output=True).stdout.decode('ascii')
doc = ezdxf.read(io.StringIO(texto.replace('\r\n', '\n')))
errores = doc.audit()
assert not errores.errors, errores.errors
todo = list(doc.modelspace())
CAPAS = {'MUROS', 'PUERTAS', 'VENTANAS', 'COTAS', 'TEXTOS'}
assert CAPAS <= {c.dxf.name for c in doc.layers}
assert {e.dxf.layer for e in todo} == CAPAS

lineas = {c: [((round(e.dxf.start.x, 3), round(e.dxf.start.y, 3)), (round(e.dxf.end.x, 3), round(e.dxf.end.y, 3)))
              for e in todo if e.dxftype() == 'LINE' and e.dxf.layer == c] for c in CAPAS}
hay = lambda capa, a, b: (a, b) in lineas[capa] or (b, a) in lineas[capa]

# Habitación 1: 4000 x 3000, puerta en A a 100 mm, ventana en C a 1000 mm de su esquina izquierda
assert hay('MUROS', (0, 0), (0, 3000)) and hay('MUROS', (4000, 0), (4000, 3000))      # interior
assert hay('MUROS', (-100, -100), (-100, 3100))                                       # exterior
assert hay('MUROS', (0, 3000), (100, 3000)) and hay('MUROS', (900, 3000), (4000, 3000))
assert hay('VENTANAS', (3000, 0), (1800, 0))
arco = [e for e in todo if e.dxftype() == 'ARC'][0]
assert arco.dxf.layer == 'PUERTAS' and arco.dxf.radius == 800
assert (arco.dxf.center.x, arco.dxf.center.y) == (100, 3000)
assert (arco.dxf.start_angle, arco.dxf.end_angle % 360) == (270, 0)

# Habitación 2 (en L): separada de la primera, contorno interior cerrado y con sus medidas
muros = lineas['MUROS']
corte = max(x for a, b in lineas['COTAS'] for x in (a[0], b[0]) if x < 6000)
segunda = [l for l in lineas['COTAS'] + muros if l[0][0] > 6000]
assert segunda and min(min(a[0], b[0]) for a, b in segunda) > corte
x0 = min(a[0] for a, b in muros if a[0] > corte) + 100
assert hay('MUROS', (x0 + 2500, 3000), (x0 + 2500, 2000)) and hay('MUROS', (x0 + 2500, 2000), (x0 + 4000, 2000))

# Cada extremo de muro coincide con otro: no quedan muros sueltos
extremos = [p for l in muros for p in l]
assert all(extremos.count(p) >= 2 for p in extremos)

textos = [decode_dxf_unicode(e.dxf.text) for e in todo if e.dxftype() == 'TEXT']
assert {'4,00', '3,00', '0,80', '1,20', 'Salón', 'Baño', '12,00 m²', '10,50 m²'} <= set(textos), textos
assert any(t.startswith('Plano orientativo') and '90°' in t for t in textos)
print('DXF correcto:', len(todo), 'elementos')
