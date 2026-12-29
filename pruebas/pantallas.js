// La app en móvil, tablet y ordenador: que nada se salga, que el panel esté donde toca y que ratón y teclado funcionen.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const R = path.join(__dirname, '..'), B = '/PlanosReformas/', T = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const s = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0]).slice(B.length) || 'index.html'); if (!f.startsWith(R) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let ok = 0, mal = 0; const V = (n, x) => { if (x) ok++; else { mal++; console.log('MAL', n); } };
s.listen(8126, async () => {
  const b = await chromium.launch();
  for (const [n, w, h, lado] of [['móvil', 360, 640, 0], ['tablet de pie', 820, 1180, 0], ['tablet tumbada', 1180, 820, 1], ['ordenador', 1440, 900, 1], ['móvil tumbado', 850, 390, 1]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(), J = (f, a) => p.evaluate(f, a), z = (t = 500) => p.waitForTimeout(t);
    p.setDefaultTimeout(6000); p.on('pageerror', (e) => { mal++; console.log('ERR', n, e.message); });
    const cabe = async (x) => { await z(); V(`${n}: ${x} no se sale`, await J(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#app button,#app h1,#app h2')].every((e) => { const r = e.getBoundingClientRect(); return !r.width || e.closest('.min,.par,.pal,.sub,.fil') || (r.left > -1 && r.right < innerWidth + 1); }))); };
    try {
      await p.goto('http://localhost:8126' + B); await p.waitForSelector('.pro'); await cabe('proyectos'); await p.click('.pro'); await cabe('proyecto'); await p.click('.est1:has-text("Baño")'); await cabe('estancia');
      for (const v of ['plano', 'medir', 'limites', 'bruto']) { await J((v) => ir(`${v}/${P.id}/${E.id}`), v); await cabe(v); }
      for (const t of ['huecos', 'luz', 'suelo', 'paredes', 'techo', 'aire', 'dudas', 'muebles']) { await J((t) => tool(t), t); await cabe(t); }
      V(`${n}: panel en su sitio`, await J((l) => { const a = document.querySelector('#li').getBoundingClientRect(), c = document.querySelector('.pn').getBoundingClientRect(); return l ? c.left >= a.right - 1 && c.height > innerHeight * .7 : c.top >= a.bottom - 1; }, lado));
      const m = await J(() => E.muebles.length), a = await p.locator('[data-pal]').first().boundingBox(), li = await p.locator('#li').boundingBox();
      await p.mouse.move(a.x + 20, a.y + 20); await p.mouse.down(); await p.mouse.move(li.x + li.width * .45, li.y + li.height * .6, { steps: 8 }); await p.mouse.up(); await z();
      V(`${n}: arrastrar con ratón`, await J(() => E.muebles.length) === m + 1); await p.keyboard.press('Delete'); await z(200); V(`${n}: Supr quita`, await J(() => E.muebles.length) === m);
      await p.keyboard.press('Control+z'); await z(200); V(`${n}: Ctrl+Z deshace`, await J(() => E.muebles.length) === m + 1);
      await p.mouse.move(li.x + li.width / 2, li.y + li.height / 2); await p.mouse.wheel(0, -400); await z(100); V(`${n}: la rueda acerca`, await J(() => zoom.s > 1.2));
      // Alicatado: se eligen paredes, medida y cómo queda, arrastrando
      const A = async (a, v) => { await J(([a, v]) => [...document.querySelectorAll(`[data-a="${a}"]`)].find((x) => v === undefined || x.dataset.v === v).click(), [a, v]); await z(450); }; await J(() => tool('paredes')); await z(); await A('acOp', 'alic|techo'); await A('azMas'); await cabe('alicatado, paredes');
      for (const i of [0, 3]) { await p.mouse.click(...await J((i) => { const q = paredes(E)[i], r = document.querySelector('#bl').getBoundingClientRect(); return [(q.p[0] + q.q[0]) / 2 * br.k + br.x + r.left, (q.p[1] + q.q[1]) / 2 * br.k + br.y + r.top]; }, i)); await z(450); } V(`${n}: se tocan las paredes`, await J(() => E.azul[0].p.join()) === '0,3');
      await A('acSigue'); await cabe('alicatado, medida'); await A('acMed', await J(() => document.querySelector('[data-a=acMed]').dataset.v)); await A('acSigue'); await cabe('alicatado, cómo queda'); const bl = await p.locator('#bl').boundingBox(), cx = bl.x + bl.width * .6, cy = bl.y + bl.height * .65;
      V(`${n}: croquis con la pared marcada`, await J(() => !!document.querySelector('#azM .azs'))); await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 23, cy - 17, { steps: 6 }); await p.mouse.up(); await z(); V(`${n}: los azulejos se arrastran`, await J(() => E.azul[0].y > 0 || E.azul[0].x.p0?.[0] > 0));
      await A('azOtra', '1'); V(`${n}: siguiente pared`, await J(() => azS) === 1); await A('azTraba', 'medio'); await A('acSigue'); await cabe('alicatados'); V(`${n}: alicatado guardado`, await J(() => ac === 'paredes' && E.azul[0].t === 'medio' && E.reforma.formato === E.azul[0].f && E.reforma.alicP.length === 2));
      await J(() => ir('ajustes')); await cabe('ajustes');
    } catch (e) { mal++; console.log('FALLO', n, e.message.slice(0, 400)); }
    await p.close();
  }
  console.log('bien', ok, 'mal', mal); await b.close(); s.close(); process.exit(mal ? 1 : 0);
});
