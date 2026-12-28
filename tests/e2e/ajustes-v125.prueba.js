// v12.5: Ajustes limpio (sin emojis, sin íconos, casi sin color) y una sola unidad de peso con la otra a la vista.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 400) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Aarón', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 3, 4, 5, 6], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
const quieto = async p => { await p.waitForFunction(() => !cola().length && !flushing); await p.waitForTimeout(250); };
const fotos = [];
const foto = async (p, k) => { if (process.env.FOTOS) { await p.waitForTimeout(350); await p.screenshot({ path: process.env.FOTOS + '/a-' + k + '.png' }); } };
async function abrir(b, o) {
  const ctx = await b.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, hasTouch: true }, o)); await ctx.route(x => x.protocol === 'https:', r => r.abort()); ctx.setDefaultTimeout(5000);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + 'index.html'); await p.waitForTimeout(500);
  await p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, PERFIL); await p.waitForTimeout(1500);
  return { ctx, p, errs, S: p.locator('#sheet') };
}
// (v13.3: menos la muestra de tu color de énfasis) Lo que se ve de color (no gris, blanco, negro ni los neutros azulados del tema) dentro de un elemento
const colores = (p, sel) => p.evaluate(sel => {
  const sat = c => { const m = c.match(/[\d.]+/g); if (!m || (m[3] !== undefined && Number(m[3]) === 0)) return 0; const [r, g, b] = m.slice(0, 3).map(x => x / 255); return Math.max(r, g, b) - Math.min(r, g, b); };
  return [...document.querySelectorAll(sel + ' *')].filter(e => !e.matches('.cl-mini') && e.getBoundingClientRect().width && (sat(getComputedStyle(e).color) > 0.2 || sat(getComputedStyle(e).backgroundColor) > 0.2 || sat(getComputedStyle(e).stroke || '') > 0.2)).map(e => e.tagName + '.' + e.className + ':' + (e.textContent || '').slice(0, 20));
}, sel);
async function ajustes(b, o, n) {
  const { ctx, p, errs, S } = await abrir(b, o);
  await p.locator('[data-click="abrirAjustes"]').first().click(); await p.waitForTimeout(300); await foto(p, n + '-1');
  const t = await S.innerText();
  ok(n + ': sin emojis', !/\p{Extended_Pictographic}/u.test(t), t.match(/\p{Extended_Pictographic}/gu));
  ok(n + ': sin íconos de colores y sin colores en Ajustes', !(await colores(p, '#sheet .aj2')).length && !(await S.locator('.aic, .dib').count()), await colores(p, '#sheet .aj2'));
  ok(n + ': en grupos', ['TU PLAN', 'GENERAL', 'ENTRENAMIENTO', 'AVISOS', 'INTELIGENCIA ARTIFICIAL', 'CONEXIONES', 'AYUDA Y DATOS'].every(g => t.includes(g)), t.slice(0, 200));
  ok(n + ': la configuración inicial va hasta arriba', /Mi configuración inicial\s+Ganar músculo/.test(await S.locator('.conf-obj').innerText()) && await p.evaluate(() => document.querySelector('.conf-obj').getBoundingClientRect().top) < 140);
  const mal = await p.evaluate(() => ({ chicos: [...document.querySelectorAll('#sheet button, #sheet a')].filter(x => { const r = x.getBoundingClientRect(); return r.width && (r.height < 43.5 || (r.width < 43.5 && !x.closest('.dias'))); }).map(x => x.textContent.slice(0, 20) || x.className), cortados: [...document.querySelectorAll('#sheet b, #sheet small, #sheet em, #sheet button')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent.slice(0, 20)), ancho: document.documentElement.scrollWidth - innerWidth }));
  ok(n + ': botones de 44 px y nada cortado', !mal.chicos.length && !mal.cortados.length && mal.ancho <= 0, mal);
  await p.evaluate(() => { $('sheet').scrollTop = 520; }); await foto(p, n + '-2'); await p.evaluate(() => { $('sheet').scrollTop = 1250; }); await foto(p, n + '-3'); await p.evaluate(() => { $('sheet').scrollTop = 99999; }); await foto(p, n + '-4');
  // Un + no te regresa hasta arriba
  await p.evaluate(() => { $('sheet').scrollTop = 300; }); const y0 = await p.evaluate(() => $('sheet').scrollTop); await S.locator('[aria-label="Subir la meta de proteína"]').click(); await p.waitForTimeout(150);
  ok(n + ': cambiar una meta no te sube hasta arriba', Math.abs(await p.evaluate(() => $('sheet').scrollTop) - y0) < 2 && await p.evaluate(() => metaProt()) > 0);
  // Interruptor en blanco y negro
  await S.locator('[aria-label="Modo sencillo"]').click(); ok(n + ': los interruptores funcionan', await p.evaluate(() => ajuste('sencillo', false)) && await S.locator('[aria-label="Modo sencillo"]').getAttribute('aria-checked') === 'true'); await S.locator('[aria-label="Modo sencillo"]').click();
  // Carrera en su pantalla
  await S.locator('.aj-fila', { hasText: 'Carrera' }).click(); const f = await p.evaluate(() => sumarDias(hoy(), 30)); await p.locator('#carFecha').fill(f); await S.locator('button', { hasText: '10 km' }).click(); await p.waitForTimeout(200);
  ok(n + ': la carrera se guarda y regresa a Ajustes', await p.evaluate(() => DATA.carrera && DATA.carrera.km === 10) && /10 km/.test(await S.locator('.aj-fila', { hasText: 'Carrera' }).innerText()));
  // Configuración inicial: sin dibujo de color
  await S.locator('.conf-obj').click(); await foto(p, n + '-config'); ok(n + ': la configuración inicial, sin dibujos ni colores', !(await S.locator('.dib').count()) && !(await colores(p, '#sheet .conf-lista')).length && await S.locator('.conf-todo').isVisible());
  ok(n + ': sin errores de página', !errs.length, errs); await ctx.close();
}
// La unidad: una para todo, la otra chica al lado; lo guardado no cambia
async function unidades(b) {
  const { ctx, p, errs, S } = await abrir(b);
  const n = await p.evaluate(() => {
    const l = leerLocal(), k = sumarDias(hoy(), -4), name = DATA.exercises.find(e => e.ejercicio === 'Jalón al pecho').name;
    l.series.push({ uid: 'k1', name: name, day: k, ts: new Date(k + 'T18:00:00').getTime(), unit: 'kg', rpe: '', notas: '', sets: [{ w: 40, r: 10, t: 'T', rpe: '' }, { w: 40, r: 9, t: 'T', rpe: '' }] });
    guardarLocal(l); actualizar(); return name;
  }); await quieto(p);
  ok('Sin elegir: kg, como lo anotado', await p.evaluate(() => unidadPref()) === 'kg');
  await p.evaluate(n => { diaTipo('Pull'); diaSugerida(); diaEmpezar(); diaAbrir(n); }, n); await p.waitForTimeout(400);
  const fila = () => p.evaluate(n => { const c = document.querySelector('[id="ex-' + n + '"]') || document.querySelector('.foco') || document; const s = c.querySelector('.set'); return s ? { ant: s.querySelector('.ant').textContent, val: s.querySelector('.val').textContent } : null; }, n);
  await p.evaluate(n => { state[n].sets[0].w = 40; pintarEntrenar(); }, n); await p.waitForTimeout(200);
  let r = await fila(); ok('La serie enseña el peso y abajo su equivalente', r && /^40\s*88\.2 lb$/.test(r.val.trim()), r); await foto(p, 'serie-kg');
  await p.evaluate(n => teclado(n, 0, 'w'), n); await p.waitForTimeout(400); await foto(p, 'regla-kg');
  const reg = () => p.evaluate(() => ({ eq: $('kpEq').textContent, arriba: [...document.querySelectorAll('#kpSheet [data-rg=w] .arr')].slice(0, 3).map(x => x.tagName + x.textContent), abajo: [...document.querySelectorAll('#kpSheet [data-rg=w] i:not(.arr), #kpSheet [data-rg=w] u:not(.arr)')].slice(0, 3).map(x => x.tagName + x.textContent), w: KP.v.w }));
  let k = await reg(); ok('Regla: libras arriba y kilos abajo; el tuyo en grande con su equivalente', k.eq === '= 88.2 lb' && k.arriba.every(x => /^U/.test(x)) && k.abajo.every(x => /^I/.test(x)) && k.arriba.length && k.abajo.length, k);
  await p.locator('#kpSheet .kp-u button', { hasText: 'lb' }).click(); await p.waitForTimeout(300); await foto(p, 'regla-lb'); k = await reg();
  ok('Cambiar a lb desde la regla: el número se convierte y las libras siguen arriba', k.w === '90' && k.eq === '= 40.8 kg' && k.arriba.every(x => /^I/.test(x)) && k.abajo.every(x => /^U/.test(x)), k);
  ok('Y cambia en toda la app', await p.evaluate(() => unidadPref() === 'lb' && Object.keys(state).every(n => state[n].done || state[n].unit === 'lb')));
  await p.locator('#kpSheet .btn', { hasText: 'Y serie hecha' }).click(); await p.waitForTimeout(300); r = await fila();
  ok('La fila queda en lb con kg abajo; lo anterior en lb', r && /^90\s*40\.8 kg$/.test(r.val.trim()) && /^88\.2×10$/.test(r.ant.trim()), r); await foto(p, 'serie-lb');
  await p.evaluate(n => { state[n].sets.forEach(s => { s.w = 90; s.r = 10; s.ok = true; }); guardar(n); }, n); await quieto(p);
  const g = await p.evaluate(() => leerLocal().series.map(x => x.unit + ':' + x.sets[0].w)); ok('Se guarda en lb y lo de antes sigue en kg (no se reescribe)', g.includes('kg:40') && g.includes('lb:90'), g);
  // Historial y Progreso en tu unidad
  await p.evaluate(() => { verTab('Progreso'); verPTab('Historial'); histDia(sumarDias(hoy(), -4)); }); await p.waitForTimeout(250);
  ok('El historial lo enseña en lb', /88\.2: 10, 9 lb/.test(await p.locator('#vProgreso').innerText()), (await p.locator('#vProgreso').innerText()).slice(0, 300));
  await p.locator('#vProgreso .hs-item').first().click(); ok('Y al corregirlo sale en lb con kg abajo', await S.locator('.hs-sets input').first().inputValue() === '88.2' && /40 kg/.test(await S.locator('#hsEq0').innerText()));
  await S.locator('.hs-uni button', { hasText: 'kg' }).click(); ok('El kg | lb del historial también cambia toda la app', await S.locator('.hs-sets input').first().inputValue() === '40' && await p.evaluate(() => unidadPref()) === 'kg'); await p.evaluate(() => cerrarModal());
  // Ajustes
  await p.evaluate(() => abrirAjustes()); await S.locator('.aj-seg[aria-label="Unidad de peso"] button', { hasText: 'lb' }).click(); await p.waitForTimeout(250);
  ok('Desde Ajustes', await p.evaluate(() => unidadPref()) === 'lb' && await S.locator('.aj-seg[aria-label="Unidad de peso"] .on').innerText() === 'lb');
  ok('El ejercicio ya hecho hoy se ve en lb', await p.evaluate(n => DATA.exercises.find(e => e.name === n).hoySets[0].w === 90 && DATA.exercises.find(e => e.name === n).unit === 'lb', n));
  await p.evaluate(() => { cerrarModal(); tecladoPeso(); }); await p.waitForTimeout(200); ok('Tu peso del cuerpo también enseña las libras', /= 18\d(\.\d)? lb/.test(await p.locator('#kpEq').innerText()), await p.locator('#kpEq').innerText()); await p.evaluate(() => cerrarTeclado());
  ok('Unidades: sin errores de página', !errs.length, errs); await ctx.close();
}
// Con hoja: cada ejercicio sigue en su unidad hasta que eliges una
async function conHoja(b) {
  const D = JSON.parse(JSON.stringify(require('./datos.js'))), ctx = await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, serviceWorkers: 'block' }); ctx.setDefaultTimeout(5000);
  await ctx.addInitScript(d => { if (location.protocol === 'about:' || localStorage.getItem('gym_key')) return; localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"'); localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true'); }, D);
  await ctx.route(x => x.protocol === 'https:', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (!/script\.google/.test(r.request().url())) return r.abort(); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? D : x.action === 'batch' ? x.args[0].map(o => ({ id: o.id, ok: true })) : [] }) }); });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE); await p.waitForTimeout(1300); await quieto(p);
  const a = await p.evaluate(() => ({ u: unidadPref(), us: [...new Set(Object.keys(state).map(n => state[n].unit))] }));
  ok('Con hoja: sin elegir, cada ejercicio en la suya', a.u === '' && a.us.length >= 1, a);
  const n = await p.evaluate(() => { const e = DATA.exercises.find(x => !x.done && !x.sinPeso && x.unit === 'lb'); state[e.name].sets[0].w = 100; cambiarUnidad('kg'); return e.name; });
  ok('Con hoja: al elegir kg, todo pasa a kg', await p.evaluate(n => unidadPref() === 'kg' && state[n].unit === 'kg' && Object.keys(state).every(k => state[k].done || state[k].unit === 'kg'), n));
  await p.evaluate(() => abrirAjustes()); await p.waitForTimeout(200); await foto(p, 'hoja');
  ok('Con hoja: Ajustes sin colores ni emojis', !(await colores(p, '#sheet .aj2')).length && !/\p{Extended_Pictographic}/u.test(await p.locator('#sheet').innerText()) && await p.locator('#sheet a.hoja').count() === 1, await colores(p, '#sheet .aj2'));
  ok('Con hoja: sin errores de página', !errs.length, errs); await ctx.close();
}
(async () => {
  const b = await chromium.launch(), solo = (n, f) => f.catch(e => ok(n + ': se detuvo', false, String(e.stack || e).slice(0, 380)));
  await Promise.all([solo('claro', ajustes(b, { colorScheme: 'light' }, 'claro')), solo('oscuro', ajustes(b, { colorScheme: 'dark', viewport: { width: 360, height: 740 } }, 'oscuro')), solo('unidades', unidades(b)), solo('hoja', conHoja(b))]);
  await b.close(); console.log(casos.join('\n'));
})();
