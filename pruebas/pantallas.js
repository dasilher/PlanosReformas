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
      await J(() => ir('ajustes')); await cabe('ajustes');
    } catch (e) { mal++; console.log('FALLO', n, e.message.slice(0, 400)); }
    await p.close();
  }
  console.log('bien', ok, 'mal', mal); await b.close(); s.close(); process.exit(mal ? 1 : 0);
});
