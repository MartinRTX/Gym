// v12.7: «Mi configuración inicial» también con hoja de Google. Las respuestas se guardan en el celular (gym_perfil) y se
// mandan al script (saveConfig.perfilPlan); la rutina de cada día sale de ellas con los ejercicios del Catálogo de la hoja.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 400) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Martin', edad: '30', sexo: 'h', peso: 80, talla: 178, cuerpo: 2, meta: 1, pesoMeta: 76, zonas: [], exp: 2, dias: [1, 3, 5], min: 45, equipo: 'c', molestias: [], medico: false, actividad: 0 };

async function abrir(b, datos, previo) {
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, hasTouch: true });
  ctx.setDefaultTimeout(5000);
  const envios = [];
  await ctx.addInitScript(([d, pr]) => {
    if (location.protocol === 'about:') return;
    localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"');
    localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true');
    if (pr) localStorage.setItem('gym_perfil', JSON.stringify(pr));
  }, [datos, previo || null]);
  await ctx.route(x => x.protocol === 'https:', r => {
    if (!/script\.google/.test(r.request().url())) return r.abort();
    let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    if (x.action === 'batch') envios.push(...(x.args[0] || []));
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? datos : (x.args && x.args[0] || []).map(o => ({ id: o.id, ok: true })) }) });
  });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.waitForTimeout(1500);
  return { ctx, p, errs, envios, S: p.locator('#sheet') };
}

(async () => {
  const b = await chromium.launch();
  const DATOS = Object.assign({}, require('./datos.js'), { scriptVersion: '9.2' });
  delete DATOS.perfilPlan;
  try {
    // 1. Con hoja y sin haber contestado: la fila sale en Ajustes y abre las preguntas
    let { ctx, p, errs, envios, S } = await abrir(b, DATOS);
    await p.evaluate(() => abrirAjustes());
    const fila = S.locator('.conf-obj');
    ok('Con hoja sale «Mi configuración inicial» en Ajustes', await fila.count() === 1 && /Mi configuración inicial/.test(await fila.innerText()) && /Empezar/.test(await fila.innerText()));
    await fila.click(); await p.waitForTimeout(300);
    ok('Abre las preguntas desde la primera, con botón para regresar', await p.locator('#flujo').isVisible() && await p.evaluate(() => BN.i === 0 && BN.rehacer) && await p.locator('.bn-top .bn-ico[aria-label="Atrás"]').count() === 1);
    ok('Trae tus días de aviso de la hoja', await p.evaluate(() => JSON.stringify(BN.r.dias)) === JSON.stringify(DATOS.dias || []), await p.evaluate(() => BN.r.dias));
    await p.locator('.bn-top [aria-label="Atrás"]').click(); await p.waitForTimeout(300);
    ok('Regresar sin contestar vuelve a Ajustes y no cambia nada', await p.locator('#flujo').isHidden() && await S.locator('.aj2').count() === 1 && await p.evaluate(() => !DATA.perfilPlan && !LS.get('gym_perfil', null)));
    // 2. Contestar todo y aceptar el plan
    await p.evaluate(r => { cerrarModal(); abrirInicio(true); Object.assign(BN.r, r); BN.i = BN_PASOS.length; pintarInicio(true); }, PERFIL); await p.waitForTimeout(400);
    ok('Enseña el plan con la nota de que usa tu Catálogo', /este es tu plan/.test(await p.locator('#bnTit').innerText()) && /Catálogo/.test(await p.locator('#flujo').innerText()) && await p.locator('#bnSig').innerText() === 'Usar este plan');
    await p.locator('#bnSig').click(); await p.waitForTimeout(400);
    await p.waitForFunction(() => !cola().length && !flushing); await p.waitForTimeout(250);
    const est = await p.evaluate(() => ({ mio: LS.get('gym_perfil', null), data: DATA.perfilPlan, dias: DATA.dias, flujo: ajuste('flujoDia', false), app: !$('app').classList.contains('hide'), flujoVis: !$('flujo').classList.contains('hide'), local: enLocal() }));
    ok('Sigue con su hoja (no se vuelve modo sin hoja)', !est.local && est.app && !est.flujoVis, est);
    ok('Guarda tus respuestas en el celular con la hora', est.mio && est.mio.objetivo === 'musculo' && est.mio.min === 45 && est.mio.f > 0 && est.data && est.data.f === est.mio.f);
    ok('Tus días nuevos y la pantalla nueva de entrenar quedan puestos', JSON.stringify(est.dias) === '[1,3,5]' && est.flujo === true, est);
    const cfg = envios.filter(x => x.action === 'saveConfig').map(x => x.args[0]).find(c => c.perfilPlan);
    ok('Manda las respuestas, los días y la proteína a la hoja', !!cfg && cfg.perfilPlan.min === 45 && JSON.stringify(cfg.dias) === '[1,3,5]' && cfg.metaProteina > 0, envios.map(x => x.action));
    // 3. La rutina del día sale del plan, con ejercicios de la hoja y en el tiempo que dijiste
    const r = await p.evaluate(() => { const l = sugeridaDia('Pull', []); return { l, todos: l.every(n => DATA.exercises.some(e => e.name === n && e.group === 'Pull')), min: l.reduce((a, n) => a + minEjercicio(n, true), 0), plan: PLAN.sugerida(DATA.perfilPlan, 'Pull', []).ejercicios.map(x => x.ejercicio) }; });
    ok('La rutina del día usa tus ejercicios de la hoja y cabe en tu tiempo', r.l.length >= 2 && r.todos && r.min <= 45 + 15, r);
    // 4. Ajustes ya enseña tu objetivo y se puede cambiar una sola respuesta
    await p.evaluate(() => abrirAjustes());
    ok('Ajustes enseña tu objetivo, días y minutos', /Ganar músculo · 3 días · 45 min/.test(await S.locator('.conf-obj').innerText()));
    await S.locator('.conf-obj').click(); await p.waitForTimeout(300);
    ok('Abre tus respuestas con tu último peso de la hoja', await S.locator('.conf-fila', { hasText: 'Estatura y peso' }).count() === 1 && /178 cm/.test(await S.innerText()));
    await S.locator('.conf-fila', { hasText: 'Días y tiempo' }).click(); await p.waitForTimeout(300);
    await p.evaluate(() => { BN.r.min = 75; BN.i = BN_PASOS.length; pintarInicio(true); }); await p.locator('#bnSig').click(); await p.waitForTimeout(400);
    ok('Cambiar una respuesta la guarda', await p.evaluate(() => DATA.perfilPlan.min === 75 && LS.get('gym_perfil', {}).min === 75));
    ok('Sin errores', !errs.length, errs);
    await ctx.close();

    // 5. Otro celular: la hoja ya trae las respuestas (script 9.3) y gana la más reciente
    const viejo = Object.assign({}, PERFIL, { min: 30, f: 1000 }), nuevo = Object.assign({}, PERFIL, { min: 90, f: 2000 });
    ({ ctx, p, errs } = await abrir(b, Object.assign({}, DATOS, { perfilPlan: nuevo }), viejo));
    ok('Si la hoja trae unas más nuevas, se usan esas', await p.evaluate(() => DATA.perfilPlan.min) === 90);
    await ctx.close();
    ({ ctx, p, errs } = await abrir(b, Object.assign({}, DATOS, { perfilPlan: viejo }), nuevo));
    ok('Si las del celular son más nuevas (aún sin subir), se quedan esas', await p.evaluate(() => DATA.perfilPlan.min) === 90);
    ok('Sin errores (otro celular)', !errs.length, errs);
    await ctx.close();
  } catch (e) { ok('Sin excepción', false, String(e && e.stack || e)); }
  await b.close();
  console.log(casos.join('\n'));
})();
