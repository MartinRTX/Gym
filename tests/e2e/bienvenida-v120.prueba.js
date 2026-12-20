// v12.0: la primera vez (11 preguntas y tu plan), modo claro y oscuro, y la app sin hoja de Google (todo en el celular).
// FOTOS=carpeta guarda una captura de cada pantalla.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 400) : ''));
async function abrir(b, tema, o) {
  o = o || {};
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: o.w || 412, height: o.h || 915 }, colorScheme: tema, hasTouch: true });
  const pedidos = []; await ctx.route('https://**', r => { pedidos.push(r.request().url()); return r.abort(); });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(700);
  return { ctx, p, errs, pedidos };
}
// Textos con poco contraste y botones chicos en la pantalla que se ve
const revisar = p => p.evaluate(() => {
  const L = c => { const m = c.match(/[\d.]+/g).map(Number), k = /^color\(srgb/.test(c) ? 255 : 1; return [m[0] * k, m[1] * k, m[2] * k, m[3] === undefined ? 1 : m[3]]; };
  const lum = c => c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const fondo = e => { for (; e; e = e.parentElement) { const c = L(getComputedStyle(e).backgroundColor); if (c[3] > 0.95) return c; } return [255, 255, 255, 1]; };
  const mal = [], chicos = [], f = document.getElementById('flujo');
  f.querySelectorAll('*').forEach(el => {
    const t = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' ');
    if (!t || el.closest('svg,[disabled]') || !el.getClientRects().length) return;
    const a = lum(L(getComputedStyle(el).color)), z = lum(fondo(el)), cr = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05);
    if (cr < 4.5) mal.push(t.slice(0, 24) + ' ' + cr.toFixed(2));
  });
  f.querySelectorAll('button').forEach(b => { const r = b.getBoundingClientRect(); if (r.width && (r.width < 43.5 || r.height < 43.5)) chicos.push(b.textContent.slice(0, 20) + ' ' + Math.round(r.width) + '×' + Math.round(r.height)); });
  const c = document.getElementById('bnCuerpo');
  return { mal, chicos, ancho: c.scrollWidth - c.clientWidth };
});
(async () => {
  const b = await chromium.launch();
  for (const tema of ['light', 'dark']) {
    const { ctx, p, errs, pedidos } = await abrir(b, tema), n = tema === 'light' ? 'claro' : 'oscuro', problemas = [];
    const sig = () => p.locator('#bnSig'), toca = t => p.locator('#bnCuerpo button', { hasText: t }).first().click();
    let i = 0;
    const foto = async nombre => { await p.waitForTimeout(350); const r = await revisar(p); if (r.mal.length || r.chicos.length || r.ancho > 0) problemas.push(Object.assign({ nombre }, r)); i++;
      if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/' + n + '-' + String(i).padStart(2, '0') + '.png' }); };
    ok(n + ': la primera vez abre las preguntas, no la URL y la clave', await p.locator('#flujo h1').innerText() === '¿Cuál es tu objetivo?' && !await p.locator('#setup').isVisible());
    ok(n + ': sigue el tema del celular', await p.evaluate(() => document.documentElement.dataset.tema) === n);
    ok(n + ': sin elegir no se puede seguir', await sig().isDisabled());
    await toca('Ganar músculo'); await foto('objetivo'); await sig().click();
    await p.locator('#bnNombre').fill('Aarón <b>'); await p.locator('#bnEdad').fill('12');
    ok(n + ': menor de 14 no sigue y dice por qué', await sig().isDisabled() && /14 a 90/.test(await p.locator('#bnEdadMsg').innerText()));
    await p.locator('#bnEdad').fill('26'); await toca(tema === 'light' ? 'Hombre' : 'Mujer');
    ok(n + ': elegir la figura no borra lo escrito', await p.locator('#bnNombre').inputValue() === 'Aarón <b>' && await p.locator('#bnEdad').inputValue() === '26');
    await foto('datos'); await sig().click();
    const ancho0 = await p.locator('#bnViva .fig').innerHTML();
    await p.locator('#bn_peso').fill('92'); await p.locator('#bn_talla').fill('176'); await p.waitForTimeout(500);
    ok(n + ': el número escrito se queda y la figura cambia', await p.locator('#bn_peso').inputValue() === '92' && await p.evaluate(() => BN.r.peso) === 92 && await p.locator('#bnViva .fig').innerHTML() !== ancho0);
    await p.evaluate(() => { document.querySelector('[data-regla="peso"]').scrollLeft += 18 * 4; }); await p.waitForTimeout(300);
    ok(n + ': deslizar la regla cambia el número', await p.locator('#bn_peso').inputValue() === '96', await p.locator('#bn_peso').inputValue());
    await p.locator('#bn_peso').fill('84'); await p.waitForTimeout(300);
    // La aguja (al centro) tiene que señalar el mismo número que se lee
    const aguja = await p.evaluate(() => ['talla', 'peso'].map(k => { const q = REGLAS_BN[k], m = document.querySelector('[data-regla="' + k + '"]').closest('.bn-medida').getBoundingClientRect(), c = document.querySelector('[data-regla="' + k + '"] .bn-cinta').getBoundingClientRect();
      return Math.round((q.min + (m.left + m.width / 2 - c.left) / 9 * q.paso) * 2) / 2; }));
    ok(n + ': la aguja señala el número escrito', aguja[0] === 176 && aguja[1] === 84, aguja);
    await foto('medidas'); await sig().click();
    const fig = k => p.locator('.bn-figs button').nth(k);
    await fig(2).click(); await foto('hoy'); await sig().click();
    await fig(1).click(); const sug = await p.evaluate(() => BN.r.pesoMeta);
    await p.locator('[aria-label="Bajar un kilo"]').click();
    ok(n + ': propone un peso meta y se puede ajustar', sug > 65 && sug < 84 && await p.evaluate(() => BN.r.pesoMeta) === sug - 1, sug);
    await p.evaluate(() => { BN.r.pesoMeta = PLAN.pesoMinimo(176); }); await p.locator('[aria-label="Bajar un kilo"]').click();
    ok(n + ': no deja poner una meta abajo del peso saludable', await p.evaluate(() => BN.r.pesoMeta) === 58 && /no es saludable/.test(await p.locator('#toast').innerText()));
    await fig(1).click(); await foto('meta'); await sig().click();
    await p.locator('.fg-zona').first().click(); await toca('Pecho'); await toca('Pecho'); await toca('Brazos'); await foto('zonas');
    ok(n + ': las zonas se eligen en el cuerpo y en los botones', (await p.evaluate(() => BN.r.zonas)).includes('brazos'), await p.evaluate(() => BN.r.zonas)); await sig().click();
    await toca('Unos meses'); await foto('experiencia'); await sig().click();
    for (const d of ['lunes', 'martes', 'jueves', 'viernes', 'sábado', 'domingo', 'miércoles']) await p.locator('[aria-label="' + d + '"]').click();
    ok(n + ': máximo 6 días', (await p.evaluate(() => BN.r.dias.length)) === 6);
    await p.locator('[aria-label="sábado"]').click(); await p.locator('[aria-label="domingo"]').click(); await foto('días'); await sig().click();
    await toca('Gimnasio completo'); await foto('equipo'); await sig().click();
    ok(n + ': sin molestias se sigue directo', await sig().innerText() === 'Nada me duele');
    await p.locator('.fg-punto').nth(tema === 'light' ? 1 : 0).click(); await foto('molestias');
    const dolor = await p.evaluate(() => BN.r.molestias);
    // Si se cierra la app a la mitad, sigue donde iba
    await p.reload(); await p.waitForTimeout(600);
    ok(n + ': al volver a abrir sigue donde ibas', await p.locator('#flujo h1').innerText() === '¿Te duele algo?' && JSON.stringify(await p.evaluate(() => BN.r.molestias)) === JSON.stringify(dolor), dolor);
    await sig().click(); await toca('Casi siempre sentado'); await foto('actividad'); await sig().click();
    ok(n + ': el plan sale con tu nombre (escapado), metas y rutina', /^Aarón <b>, este es tu plan/.test(await p.locator('#flujo h1').innerText()) && await p.locator('.bn-ses').count() === 4 && await p.locator('.bn-sem .on').count() === 4 && /14 de 16/.test(await p.locator('.bn-mes').innerText()));
    ok(n + ': ningún ejercicio carga lo que duele', await p.evaluate(d => PLAN.rutina(bnNum(BN.r)).sesiones.every(s => s.ejercicios.every(x => !PLAN.CATALOGO.find(e => e.ejercicio === x.ejercicio).ev.includes(d[0]))), dolor));
    await foto('plan');
    await p.evaluate(() => { document.getElementById('bnCuerpo').scrollTop = 560; }); await foto('plan2');
    await sig().click(); await p.waitForTimeout(1500);
    // Ya en la app
    ok(n + ': entra preguntando qué vamos a entrenar, con todos los grupos', await p.locator('#app').isVisible() && !await p.locator('#flujo').isVisible() && /¿Qué vamos a entrenar hoy\?/.test(await p.locator('#vEntrenar h1').innerText()) && await p.evaluate(() => DATA.grupos.join()) === 'Push,Pull,Legs,Core', await p.evaluate(() => [GRUPO, DATA.chips]));
    ok(n + ': el plan de hoy trae los ejercicios de una sesión del plan, en orden', await p.evaluate(() => PLAN.rutina(leerLocal().perfil).sesiones.some(s => s.ejercicios.map(x => x.ejercicio).join() === DATA.planHoy.ej.map(n => exDe(n).ejercicio).join())));
    if (process.env.FOTOS) { i++; await p.screenshot({ path: process.env.FOTOS + '/' + n + '-' + i + '.png' }); }
    if (tema === 'light') {
      // Entrenar de verdad, sin señal: se guarda, sobrevive al cierre y mañana sigue la otra sesión
      await ctx.setOffline(true);
      const name = await p.evaluate(() => { const e = ordenGrupo(GRUPO)[0][0]; state[e.name].sets.forEach(s => { s.w = 20; s.r = 10; s.ok = true; }); guardar(e.name); return e.name; });
      await p.waitForTimeout(2200);
      const g = await p.evaluate(() => ({ cola: cola().length, series: leerLocal().series.length, sync: document.getElementById('sync').textContent }));
      ok('Sin señal: el ejercicio queda guardado en el celular', g.cola === 0 && g.series === 1 && /Guardado/.test(g.sync), g);
      await ctx.setOffline(false); await p.reload(); await p.waitForTimeout(1200);
      ok('Al reabrir, sigue hecho', await p.evaluate(n => state[n].done, name));
      const man = await p.evaluate(n => { const l = leerLocal(), k = sumarDias(hoy(), -1); l.series[0].day = k; l.series[0].ts -= 864e5; guardarLocal(l); LS.del('gym_ses_' + hoy()); const d = datosLocales(), e = d.exercises.find(x => x.name === n); aplicarProgresion([e], 84);
        return { sug: d.sugGrupo, ant: e.anterior.length, hist: e.hist.length, sets: e.sets, hint: e.hint }; }, name);
      ok('Al día siguiente el ejercicio trae tu historial y sugerencia', man.ant > 0 && man.hist === 1 && man.sets[1].w === 20 && /Hiciste 10/.test(man.hint), man);
      await p.reload(); await p.waitForTimeout(1200);
      for (const t of ['Comida', 'Progreso', 'Musculos', 'Entrenar']) { await p.evaluate(t => verTab(t), t); await p.waitForTimeout(200); }
      await p.evaluate(() => { verTab('Progreso'); ['Fuerza', 'Cuerpo', 'Semana'].forEach(verPTab); });
      ok('Progreso: tu primer mes y sin enlace a una hoja que no existe', /Tu primer mes/.test(await p.locator('#vProgreso').innerText()) && !/dashboard/.test(await p.locator('#vProgreso').innerText()));
      ok('Comida usa las calorías del plan', await p.evaluate(() => metasHoy().k === PLAN.metas(leerLocal().perfil).k && metaProt() === PLAN.metas(leerLocal().perfil).p));
      await p.evaluate(() => { verTab('Entrenar'); GRUPO = 'Trote'; GRUPO_MANUAL = true; pintarEntrenar(); TROTE.km = 5; TROTE.min = 30; guardarTrote(); }); await p.waitForTimeout(1800);
      ok('Un trote también se guarda', await p.evaluate(() => leerLocal().trotes.length === 1 && datosLocales().trotes.km7 === 5));
      // Apariencia en Ajustes y rehacer el plan sin perder lo anotado
      await p.evaluate(() => abrirAjustes()); await p.locator('#sheet button', { hasText: 'Oscuro' }).click();
      ok('Ajustes: modo oscuro a mano', await p.evaluate(() => document.documentElement.dataset.tema) === 'oscuro');
      await p.reload(); await p.waitForTimeout(900);
      ok('El modo elegido se recuerda', await p.evaluate(() => document.documentElement.dataset.tema + getComputedStyle(document.body).backgroundColor) === 'oscurorgb(15, 15, 17)');
      await p.evaluate(() => abrirAjustes()); await p.locator('#sheet .conf-obj').click(); await p.locator('#sheet button', { hasText: 'Volver a contestar todo' }).click(); await p.waitForTimeout(300);
      ok('Rehacer: las respuestas siguen puestas', await p.locator('.bn-op.on').innerText().then(t => /Ganar músculo/.test(t)));
      await p.locator('[aria-label="Atrás"]').click(); await p.waitForTimeout(300);
      ok('Atrás desde la primera pregunta regresa a la app', await p.locator('#app').isVisible());
      await p.evaluate(() => { abrirInicio(true); BN.r.dias = [1, 3, 5]; BN.i = 11; pintarInicio(true); }); await sig().click(); await p.waitForTimeout(1500);
      ok('Con otros días cambia la rutina y no se pierde el historial', await p.evaluate(() => DATA.planHoy.nombre.startsWith('Completo') && leerLocal().series.length === 1 && DATA.exercises.some(e => e.hist.length === 1)));
      ok('Nada salió a internet', pedidos.filter(u => /script\.google/.test(u)).length === 0, pedidos.slice(0, 3));
    }
    ok(n + ': textos legibles, botones de 44 px y nada cortado', !problemas.length, problemas);
    ok(n + ': sin errores de página', !errs.length, errs);
    await ctx.close();
  }
  {
    // Quien ya tiene hoja: a la URL y la clave, y de regreso. Y una pantalla chica
    const { ctx, p, errs } = await abrir(b, 'light', { w: 360, h: 640 });
    await p.locator('button', { hasText: 'Ya uso Gym con una hoja' }).click();
    ok('«Ya uso Gym con una hoja» abre la URL y la clave', await p.locator('#setup').isVisible() && !await p.locator('#flujo').isVisible());
    await p.locator('#setup button', { hasText: 'Volver' }).click();
    ok('Y «Volver» regresa a las preguntas', await p.locator('#flujo').isVisible() && !await p.locator('#setup').isVisible());
    const malos = [];
    await p.evaluate(() => { Object.assign(BN.r, { objetivo: 'grasa', nombre: 'Maximiliano Alejandr', edad: '40', sexo: 'h', peso: 120.5, talla: 190, cuerpo: 4, meta: 1, exp: 0, dias: [1, 2, 3, 4, 5, 6], equipo: 'c', actividad: 2, zonas: ['pecho'], molestias: ['rodilla'], medico: true }); bnProponer(); });
    for (let i = 0; i <= 11; i++) { await p.evaluate(i => { BN.i = i; pintarInicio(true); }, i); await p.waitForTimeout(320); const r = await revisar(p); if (r.ancho > 0 || r.mal.length || !await p.locator('#bnSig').isVisible()) malos.push([i, r]);
      if (process.env.FOTOS && [2, 4, 9, 11].includes(i)) await p.screenshot({ path: process.env.FOTOS + '/chica-' + i + '.png' }); }
    ok('En 360 × 640 cabe todo y el botón siempre se ve', !malos.length, malos);
    await p.evaluate(() => { BN.r.edad = '16'; BN.r.medico = false; BN.i = 4; pintarInicio(true); });
    ok('Menor de edad: sin peso meta', !await p.locator('.bn-pmeta').count() && /sigues creciendo/.test(await p.locator('#bnCuerpo').innerText()));
    ok('Sin errores de página (chica)', !errs.length, errs);
    await ctx.close();
  }
  await b.close();
  console.log(casos.join('\n'));
})();
