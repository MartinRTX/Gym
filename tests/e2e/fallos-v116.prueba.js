// v11.6: «Guardar ejercicio» sin ✓ pregunta antes; números imposibles; «− Serie» se puede deshacer; clave o URL mal escrita
// con salida; récords en fila (la clase .rec chocaba con la de las recetas) y la etiqueta del esfuerzo cabe en el botón ✓.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const DATA = Object.assign({}, require('./datos.js'), { scriptVersion: '9.2' });
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 300) : ''));
// conDatos: ya había entrado antes; modo: 'bien' | 'clave' (la hoja rechaza la clave) | 'red' (no contesta)
async function abrir(b, conDatos, modo) {
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 } });
  await ctx.addInitScript(([d, con]) => {
    if (localStorage.getItem('gym_api')) return;
    localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', JSON.stringify(con ? 'demo' : 'mala'));
    localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true');
    if (con) localStorage.setItem('gym_data', JSON.stringify(d));
  }, [DATA, conDatos]);
  await ctx.route('https://script.google.com/**', r => {
    const body = JSON.parse(r.request().postData() || '{}');
    if (modo === 'red') return r.abort();
    if (modo === 'clave' && body.k !== 'demo') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'Clave incorrecta' }) });
    const res = body.action === 'data' ? DATA : body.action === 'batch' ? body.args[0].map(o => ({ id: o.id, ok: true })) : [];
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: res }) });
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(1300);
  return { ctx, p, errs };
}
(async () => {
  const b = await chromium.launch();
  {
    const { ctx, p, errs } = await abrir(b, true, 'bien');
    // Un ejercicio con peso y con historial, sin calentamiento automático
    const n = await p.evaluate(() => {
      const e = DATA.exercises.find(x => GRUPOS3.includes(x.group) && x.inc > 0 && !x.sinPeso && !calientaConSeries(x) && x.anterior.length && !state[x.name].done);
      GRUPO = e.group; OPEN = e.name; pintarEntrenar(); return e.name;
    });
    const card = p.locator(`[id="ex-${n}"]`), est = () => p.evaluate(n => ({ ok: state[n].sets.filter(s => s.ok).length, n: state[n].sets.length, done: state[n].done, r0: state[n].sets[0].r, w0: state[n].sets[0].w }), n);
    const subidos = () => p.evaluate(() => sesion().log.length), toast = () => p.locator('#toast').innerText();
    const modal = () => p.evaluate(() => document.getElementById('modal').classList.contains('show'));
    // 1. Guardar sin ninguna ✓
    await card.locator('[data-click="guardar"]').click(); await p.waitForTimeout(300);
    let r = await est();
    ok('Guardar sin ✓: pregunta y no guarda nada', await modal() && !r.done && r.ok === 0 && await subidos() === 0, r);
    await p.locator('#sheet button', { hasText: 'Todavía no' }).click(); await p.waitForTimeout(200);
    r = await est();
    ok('«Todavía no»: todo sigue igual', !await modal() && !r.done && r.ok === 0, r);
    // 2. Números imposibles
    const teclear = async (campo, txt, boton) => {
      await p.evaluate(([n, f]) => teclado(n, 0, f), [n, campo]);
      await p.locator('#kpN_' + campo).click();   // tocar el número abre las teclas (v12.1)
      for (const c of txt) await p.locator('#kp .keys button', { hasText: new RegExp('^' + c + '$') }).click();
      await p.locator('#kp .acts button', { hasText: boton }).click(); await p.waitForTimeout(250);
    };
    const antes = await est();
    await teclear('r', '1200', 'serie hecha');
    r = await est();
    ok('1200 reps: no se acepta, avisa y el teclado se queda abierto', r.r0 === antes.r0 && r.ok === 0 && /demasiado/.test(await toast()) && await p.evaluate(() => document.getElementById('kp').classList.contains('show')), r);
    await p.evaluate(() => cerrarTeclado());
    await teclear('w', String(Math.round(antes.w0 * 10)), 'serie hecha');
    r = await est();
    ok('Diez veces el peso de la última vez: pregunta antes de marcar', r.ok === 0 && /La última vez fue/.test(await toast()), { r, t: await toast() });
    await card.locator('.chk').first().click(); await p.waitForTimeout(300);
    ok('Si tocas ✓ otra vez, se acepta', (await est()).ok === 1);
    await card.locator('.chk').first().click(); await p.waitForTimeout(300);
    await teclear('w', String(antes.w0), 'Listo'); await teclear('r', '10', 'serie hecha');
    r = await est();
    ok('Números normales: se marcan a la primera', r.ok === 1 && r.r0 === 10 && r.w0 === antes.w0, r);
    // 3. La etiqueta del esfuerzo cabe
    const anchos = await p.evaluate(n => Object.keys(RPE).map(v => { state[n].sets[0].e = v; pintarEntrenar(); const e = document.querySelector(`[id="ex-${n}"] .chk .e`); return [e.textContent, e.scrollWidth, e.parentNode.clientWidth]; }), n);
    ok('La etiqueta del esfuerzo cabe en el botón ✓', anchos.every(x => x[1] <= x[2]), anchos);
    // 4. − Serie
    await p.evaluate(n => { state[n].sets.forEach(s => { s.ok = true; }); cambio(n); }, n);
    const total = (await est()).n;
    await card.locator('[data-click="delSet"]').click(); await p.waitForTimeout(250);
    const tras = await est();
    await p.locator('#toast button', { hasText: 'Deshacer' }).click(); await p.waitForTimeout(250);
    r = await est();
    ok('«− Serie» de una serie con ✓: se puede deshacer', tras.n === total - 1 && r.n === total && r.ok === total, { tras, r });
    await p.evaluate(n => { state[n].sets.forEach(s => { s.ok = false; }); cambio(n); }, n);
    await card.locator('[data-click="delSet"]').click(); await p.waitForTimeout(250);
    ok('«− Serie» sin ✓: se quita sin aviso, como antes', (await est()).n === total - 1 && !/Deshacer/.test(await p.evaluate(() => document.getElementById('toast').className.includes('show') ? document.getElementById('toast').textContent : '')));
    // 5. Confirmar sí guarda (y con un calentamiento sin ✓, ese no se da por hecho)
    await p.evaluate(n => { state[n].sets.unshift({ w: 5, r: 10, t: 'C', ok: false }); cambio(n); }, n);
    await card.locator('[data-click="guardar"]').click(); await p.waitForTimeout(250);
    await p.locator('#sheet button', { hasText: 'Sí, guardar' }).click(); await p.waitForTimeout(900);
    const log = await p.evaluate(() => sesion().log.map(l => l.sets.map(s => s.t).join('')));
    ok('«Sí, guardar»: guarda las series de trabajo, sin el calentamiento', (await est()).done && log.length === 1 && log[0] === 'T'.repeat(total - 1), log);
    // 6. Récords en fila; la receta, en columna
    await p.evaluate(() => verTab('Progreso')); await p.waitForTimeout(500);
    const dir = await p.evaluate(() => getComputedStyle(document.querySelector('#vProgreso .rec')).flexDirection);
    const dirR = await p.evaluate(() => { abrirReceta('licuado'); return getComputedStyle(document.querySelector('#sheet .rec')).flexDirection; });
    ok('Récords en fila y receta en columna', dir === 'row' && dirR === 'column', { dir, dirR });
    ok('Sin errores de página', !errs.length, errs);
    await ctx.close();
  }
  {
    // 7. Clave mal escrita la primera vez: se abre la configuración, no borra lo que escribes y al corregirla entra
    const { ctx, p, errs } = await abrir(b, false, 'clave');
    ok('Clave equivocada: se abre la configuración con el aviso', await p.locator('#setup').isVisible() && /no coincide/.test(await p.locator('#cfgError').innerText()) && /MOCK/.test(await p.locator('#cfgApi').inputValue()));
    await p.locator('#cfgKey').fill('dem'); await p.evaluate(() => actualizar()); await p.waitForTimeout(400);
    ok('Otro intento por detrás no borra lo que escribes', await p.locator('#cfgKey').inputValue() === 'dem');
    await p.locator('#cfgKey').fill('demo'); await p.locator('#setup button', { hasText: 'Guardar' }).click(); await p.waitForTimeout(1600);
    ok('Con la clave corregida, entra', await p.locator('#app').isVisible() && !await p.locator('#setup').isVisible());
    ok('Sin errores de página (clave)', !errs.length, errs);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await abrir(b, false, 'red');
    await p.locator('#loading button').click(); await p.waitForTimeout(200);
    ok('Sin respuesta (o URL equivocada): hay botón para corregir los datos', await p.locator('#setup').isVisible() && !await p.locator('#cfgError').isVisible());
    ok('Sin errores de página (red)', !errs.length, errs);
    await ctx.close();
  }
  await b.close();
  console.log(casos.join('\n'));
})();
