(function () {
  const $ = function (id) { return document.getElementById(id); };
  const form = $('form');
  const hab = {
    nombre: '', largo: '', ancho: '', alto: '2,50', forma: 'R', esquina: 'sd',
    corteLargo: '', corteAncho: '', huecos: []
  };
  const HABITUAL = {
    puerta: { ancho: '0,80', alto: '2,10', dist: '0,10' },
    ventana: { ancho: '1,20', alto: '1,20', dist: '1,00' }
  };

  function pintar() {
    const r = revisar(hab);
    const falta = !hab.largo || !hab.ancho || !hab.alto;
    $('plano').innerHTML = r.ok ? planoSVG(r.h) + '<small>' + AVISO + '</small>'
      : '<p>' + (falta ? 'Escribe largo, ancho y alto para ver el plano'
        : r.errores.largo || r.errores.ancho || r.errores.alto ? 'Revisa las medidas'
          : 'Escribe cuánto mide la esquina que falta') + '</p>';

    const mensajes = function (campos) {
      return Object.keys(campos).filter(function (c) { return hab[c] && r.errores[c]; })
        .map(function (c) { return campos[c] + ': ' + r.errores[c]; }).join('. ');
    };
    $('error-medidas').textContent = mensajes({ largo: 'Largo', ancho: 'Ancho', alto: 'Alto' });
    $('error-corte').textContent = mensajes({ corteLargo: 'Largo que falta', corteAncho: 'Ancho que falta' });
    r.erroresHuecos.forEach(function (e, i) {
      $('huecos').children[i].querySelector('.error').textContent = e && e + '. No se cuenta hasta corregirlo.';
    });

    const m = r.ok && mediciones(r.h);
    $('mediciones').innerHTML = [
      ['Suelo', 'suelo', m2, 'm²'], ['Techo', 'techo', m2, 'm²'], ['Paredes brutas', 'brutas', m2, 'm²'],
      ['Paredes sin huecos', 'netas', m2, 'm²'], ['Rodapié sin puertas', 'rodapie', ml, 'm']
    ].map(function (f) {
      return '<tr><th scope="row">' + f[0] + '</th><td>' + (m ? f[2](m[f[1]]) + ' ' + f[3] : '–') + '</td></tr>';
    }).join('');
    $('error-dxf').textContent = '';
    return r;
  }

  // Solo al añadir, quitar o cambiar de forma: así no se pierde el foco al escribir
  function pintarHuecos() {
    const letras = hab.forma === 'L' ? 'ABCDEF' : 'ABCD';
    $('huecos').innerHTML = hab.huecos.map(function (x, i) {
      const campo = function (c, nombre) {
        return '<label class="campo">' + nombre + ' <input type="text" inputmode="decimal" data-campo="' + c + '" value="' + escapar(x[c]) + '"></label>';
      };
      return '<section class="hueco" data-i="' + i + '"><header>' + (x.tipo === 'puerta' ? 'Puerta' : 'Ventana') +
        '<button type="button" data-quitar>Quitar</button></header>' +
        '<fieldset class="opciones"><legend>Pared</legend>' + letras.split('').map(function (l, p) {
          return '<label><input type="radio" name="pared' + i + '" data-campo="pared" value="' + p + '"' +
            (p === x.pared ? ' checked' : '') + '><span>' + l + '</span></label>';
        }).join('') + '</fieldset><div class="tres">' + campo('ancho', 'Ancho') + campo('alto', 'Alto') +
        campo('dist', 'A esquina') + '</div><p class="error" role="status"></p></section>';
    }).join('');
  }

  form.addEventListener('input', function (ev) {
    const t = ev.target, caja = t.closest('.hueco');
    if (caja) {
      hab.huecos[caja.dataset.i][t.dataset.campo] = t.dataset.campo === 'pared' ? Number(t.value) : t.value;
    } else {
      hab[t.name] = t.value;
      if (t.name === 'forma' || t.name === 'esquina') {
        $('corte').hidden = hab.forma !== 'L';
        $('aviso-forma').textContent = hab.huecos.length ? 'Ha cambiado la forma: comprueba en qué pared está cada hueco.' : '';
        pintarHuecos();
      }
    }
    if (caja) $('aviso-forma').textContent = '';
    pintar();
  });

  form.addEventListener('focusin', function (ev) {
    if (ev.target.type === 'text') ev.target.select();
  });
  form.addEventListener('submit', function (ev) { ev.preventDefault(); });

  form.addEventListener('click', function (ev) {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.parentNode.id === 'nombres') {
      hab.nombre = form.elements.nombre.value = b.textContent;
    } else if (b.dataset.anadir) {
      const x = Object.assign({ tipo: b.dataset.anadir, pared: 0 }, HABITUAL[b.dataset.anadir]);
      hab.huecos.push(x);
      // Primera pared donde quepa; si no cabe en ninguna, la A con su aviso
      const total = hab.forma === 'L' ? 6 : 4;
      while (x.pared < total && revisar(hab).erroresHuecos[hab.huecos.length - 1]) x.pared++;
      if (x.pared === total) x.pared = 0;
      pintarHuecos();
      $('huecos').lastElementChild.scrollIntoView({ block: 'nearest' });
    } else if (b.hasAttribute('data-quitar')) {
      hab.huecos.splice(b.closest('.hueco').dataset.i, 1);
      pintarHuecos();
    } else if (b.id === 'dxf') {
      const r = pintar();
      if (r.todoBien) descargar(crearDXF([r.h]), (hab.nombre.replace(/[\\/:*?"<>|.]/g, ' ').trim() || 'Habitación') + '.dxf');
      else $('error-dxf').textContent = r.ok ? 'Corrige antes las puertas o ventanas marcadas en rojo.' : 'Completa antes las medidas de la habitación.';
      return;
    }
    pintar();
  });

  function descargar(contenido, nombre) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([contenido], { type: 'application/dxf' }));
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  }

  form.reset();
  form.elements.alto.value = hab.alto;
  pintar();
})();
