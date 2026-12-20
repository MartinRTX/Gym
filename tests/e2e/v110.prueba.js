// v11.0: lo que tocas se queda bajo tu dedo (sin brincos al anotar), «✓ Guardado» al terminar un ejercicio,
// la IA por serie apagada de entrada (el motor da el número) y el traspaso en pareja al terminar tu serie.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const res = []; const ok = (n, c, x) => res.push((c ? '✓ ' : '✗ ') + n + (x !== undefined ? ' · ' + JSON.stringify(x).slice(0, 300) : ''));
const DATA = Object.assign(JSON.parse(JSON.stringify(require('./datos.js'))), { scriptVersion: '8.6', ia: true, pareja: [{ nombre: 'Aaron' }] });
async function pagina(b, pareja) {
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  const acciones = [];
  await ctx.addInitScript(([d, par]) => {
    if (location.protocol === 'about:') return;
    localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', JSON.stringify('demo'));
    localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true');
    localStorage.setItem('gym_ready_' + d.todayKey, JSON.stringify({ saltado: true }));
    if (par) localStorage.setItem('gym_pareja', JSON.stringify({ key: 'para:Aaron', dia: d.todayKey }));
  }, [DATA, pareja]);
  await ctx.route('https://script.google.com/**', r => {
    const body = JSON.parse(r.request().postData() || '{}');
    acciones.push(body.action);
    const out = body.action === 'data' ? DATA : body.action === 'batch' ? body.args[0].map(o => ({ id: o.id, ok: true })) : body.action === 'plan' ? { foco: 'Técnica', ejercicios: {} } : [];
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: out }) });
  });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.clock.install({ time: new Date(DATA.todayKey + 'T10:00:00') });
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(1500);
  return { p, acciones, ctx };
}
// El botón exacto (data-click y sus argumentos) dentro de la tarjeta
const sel = (accion, args) => `[data-click="${accion}"][data-click-a='${JSON.stringify(args)}']`;
(async () => {
  const b = await chromium.launch();
  {
    const { p, acciones, ctx } = await pagina(b, false);
    // El primer ejercicio que no es básico (sin calentamiento automático) del grupo de hoy
    const A = await p.evaluate(() => { const e = ordenGrupo(GRUPO).flat().find(x => !calientaConSeries(x)); OPEN = e.name; pintarEntrenar(); return e.name; });
    await p.waitForTimeout(400);
    // 1. Marcar la primera serie: la tarjeta sube a "Ahora" y aparece la barra de la sesión, pero el ✓ no se mueve
    const chk = p.locator(`[id="ex-${A}"] ` + sel('marcar', [A, 0]));
    await chk.scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -200)); await p.waitForTimeout(200);
    const y0 = (await chk.boundingBox()).y;
    await chk.click(); await p.waitForTimeout(700);
    const y1 = (await p.locator(`[id="ex-${A}"] ` + sel('marcar', [A, 0])).boundingBox()).y;
    const ahora = await p.evaluate(() => [...document.querySelectorAll('#entCuerpo h2')].map(h => h.textContent).includes('Ahora') && !!document.querySelector('.sesbar'));
    ok('Marcar la 1.ª serie: sube a "Ahora" y el ✓ se queda bajo tu dedo', ahora && Math.abs(y1 - y0) < 4, { y0, y1, ahora });
    // 2. Esfuerzo: el consejo del motor sale al instante y NO se llama a la IA (va apagada de entrada)
    const ef = p.locator(`[id="ex-${A}"] .rirx button`).nth(1);
    const y2 = (await ef.boundingBox()).y;
    await ef.click(); await p.waitForTimeout(300);
    const tip = await p.evaluate(n => { const t = document.querySelector(`[id="ex-${n}"] .ia span`); return t ? t.textContent : ''; }, A);
    const y3 = (await p.locator(`[id="ex-${A}"] .rirx button`).nth(1).boundingBox()).y;
    ok('El consejo del motor sale al instante, sin emoji, sin mover el botón', !/\p{Extended_Pictographic}/u.test(tip) && /\d/.test(tip) && Math.abs(y3 - y2) < 4, { tip, y2, y3 });
    await p.clock.runFor(6000); await p.waitForTimeout(200);
    ok('La IA por serie no se llama (apagada de entrada)', !acciones.includes('ia'), acciones);
    ok('Ajustes: «La IA revisa cada serie» apagada y la memoria del coach en Ajustes', await p.evaluate(() => { abrirAjustes();
      const t = [...document.querySelectorAll('#sheet .opt')].find(x => /revisa cada serie/.test(x.textContent)); const r = !!t && !t.querySelector('.tog.on') && /aprendió de ti/.test($('sheet').textContent); cerrarModal(); return r; }));
    // 3. Las demás series y el esfuerzo de la última: «✓ Guardado» un momento y luego se va a "Hechos" y se abre el siguiente
    const n = await p.evaluate(n => { const st = state[n]; st.sets.forEach((s, i) => { if (i > 0 && i < st.sets.length - 1) { s.ok = true; s.e = 'Casi (1–2 más)'; } }); pintarEntrenar(); return st.sets.length; }, A);
    await p.locator(`[id="ex-${A}"] ` + sel('marcar', [A, n - 1])).click(); await p.waitForTimeout(300);
    await p.locator(`[id="ex-${A}"] .rirx button`).nth(1).click(); await p.waitForTimeout(450);
    const sello = await p.evaluate(n => { const s = document.querySelector(`[id="ex-${n}"] .sello`); return s ? s.textContent : ''; }, A);
    ok('Al terminar: la tarjeta dice «✓ Guardado» antes de irse', /Guardado/.test(sello), sello);
    await p.waitForTimeout(900);
    const fin = await p.evaluate(n => ({ done: state[n].done, open: OPEN, hechos: !!document.querySelector('details.hechos'), sello: !!document.querySelector('.sello') }), A);
    ok('Después: se guardó, pasó a "Hechos" y se abrió el siguiente', fin.done && fin.hechos && fin.open && fin.open !== A && !fin.sello, fin);
    ok('Sin errores de página (solo)', !p.errs.length, p.errs);
    await ctx.close();
  }
  {
    // 4. Pareja: al decir cómo terminó tu serie, pasa a la pestaña de Aaron con el aviso; al terminar la suya, regresa
    const { p, ctx } = await pagina(b, true);
    await p.waitForTimeout(800);
    const A = await p.evaluate(() => { const e = ordenGrupo(GRUPO).flat().find(x => !calientaConSeries(x)); OPEN = e.name; pintarEntrenar(); return e.name; });
    await p.waitForTimeout(400);
    ok('Pareja: la tarjeta tiene las pestañas Tú / Aaron', await p.locator(`[id="ex-${A}"] .quien button`).count() === 2);
    await p.locator(`[id="ex-${A}"] ` + sel('marcar', [A, 0])).click(); await p.waitForTimeout(300);
    await p.locator(`[id="ex-${A}"] .rirx button`).nth(1).click(); await p.waitForTimeout(150);
    const r1 = await p.evaluate(n => ({ lado: ladoVisible(n), aviso: (document.querySelector(`[id="ex-${n}"] .relevo-aviso`) || {}).textContent || '',
      on: (document.querySelector(`[id="ex-${n}"] .quien button.on`) || {}).textContent || '' }), A);
    ok('Terminas tu serie → «Turno de Aaron» y su pestaña', r1.lado === 'par' && /Turno de Aaron/.test(r1.aviso) && /Aaron/.test(r1.on), r1);
    const P = await p.evaluate(n => parKey(n), A);
    await p.locator(`[id="ex-${A}"] ` + sel('marcar', [P, 0])).click(); await p.waitForTimeout(300);
    await p.locator(`[id="ex-${A}"] .rirx button`).nth(1).click(); await p.waitForTimeout(150);
    const r2 = await p.evaluate(n => ({ lado: ladoVisible(n), aviso: (document.querySelector(`[id="ex-${n}"] .relevo-aviso`) || {}).textContent || '' }), A);
    ok('Aaron termina la suya → «Tu turno» y regresa a tu pestaña', r2.lado === 'yo' && /Tu turno/.test(r2.aviso), r2);
    // Si Aaron va a la mitad de OTRO ejercicio, no se le pasa el turno en este
    const r3 = await p.evaluate(n => { const otro = ordenGrupo(GRUPO).flat().find(x => x.name !== n && state[parKey(x.name)]);
      const so = state[parKey(otro.name)]; so.sets[0].ok = true; so.sets[0].e = 'Casi (1–2 más)';
      const st = state[n]; st.sets[1].ok = true; pintarEntrenar(); setRir(n, 'Casi (1–2 más)'); return ladoVisible(n); }, A);
    ok('Aaron va a la mitad de otro ejercicio → te quedas en tu pestaña', r3 === 'yo', r3);
    ok('Sin errores de página (pareja)', !p.errs.length, p.errs);
    await ctx.close();
  }
  await b.close();
  console.log(res.join('\n'));
})();
