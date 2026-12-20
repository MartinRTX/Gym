// v12.2: Ajustes › Mi configuración inicial: cambiar una respuesta o volver a contestar todo. FOTOS=carpeta guarda capturas.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 400) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Aarón <b>', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 4, 5], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
(async () => {
  const b = await chromium.launch();
  process.on('unhandledRejection', e => { console.log(casos.join('\n')); console.log('✗ se detuvo · ' + e); process.exit(1); });
  await Promise.all([['light', 412, 915], ['dark', 360, 640]].map(async ([tema, width, height]) => {
    const n = tema === 'light' ? 'claro' : 'oscuro', ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width, height }, colorScheme: tema, hasTouch: true }); ctx.setDefaultTimeout(5000);
    await ctx.route('https://**', r => r.abort()); const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); let i = 0;
    const foto = async () => { await p.waitForTimeout(450); i++; if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/conf-' + n + '-' + i + '.png' }); };
    await p.goto(BASE + 'index.html'); await p.waitForTimeout(500); await p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, PERFIL); await p.waitForTimeout(1300);
    const S = p.locator('#sheet'), est = () => p.evaluate(() => { const b = leerLocal(); return { p: b.perfil, series: b.series.length, pesos: b.pesos, desc: ajuste('descanso', 0), k: metasHoy().k, rut: rutinaHoy() }; });
    // Un entrenamiento empezado, una serie guardada y un peso más nuevo
    await p.evaluate(() => { diaTipo('Legs'); diaSugerida(); diaEmpezar(); const n = rutinaHoy().ej[0]; diaAbrir(n); state[n].sets.forEach(x => { x.w = 20; x.r = 10; x.ok = true; }); guardar(n); }); await p.waitForTimeout(1800);
    await p.evaluate(() => { const l = leerLocal(), k = sumarDias(hoy(), -3); l.pesos = { [sumarDias(hoy(), -20)]: 84, [k]: 82 }; guardarLocal(l); setAjuste('descanso', 45); setAjuste('flujoDia', true); });
    const a = await est();
    ok(n + ': arriba sale la fecha, sin «GYM» ni tu nombre', /^[A-Z]\S+, \d+ de \S+/.test(await p.locator('#app .top').innerText()) && !/GYM|AARÓN/i.test(await p.locator('#app .top').innerText()), await p.locator('#app .top').innerText());
    await p.locator('[data-click="abrirAjustes"]').first().click(); await foto();
    ok(n + ': sale hasta arriba en Ajustes, con tu objetivo', /Mi configuración inicial\s+Ganar músculo/.test(await S.locator('.conf-obj').innerText()) && await p.evaluate(() => document.querySelector('.conf-obj').getBoundingClientRect().top) < 140);
    ok(n + ': ningún ajuste queda sin dibujo', await p.evaluate(() => [...document.querySelectorAll('#sheet .aic')].every(x => x.querySelector('svg'))));
    await S.locator('.conf-obj').click(); await foto(); const t = await S.innerText();
    ok(n + ': enseña todas tus respuestas (con el nombre escapado y tu último peso)', ['Aarón <b>, 26 años', '176 cm, 82 kg', 'Brazos', 'Unos meses', 'L, M, J, V (60 min)', 'Gimnasio completo', 'Nada me duele', 'Casi siempre sentado'].every(x => t.includes(x)) && await S.locator('.conf-fila').count() === 10, t);   // v12.5: el objetivo también es un renglón
    const mal = await p.evaluate(() => [...document.querySelectorAll('.conf-fila, .conf-obj, .conf-todo, .ajhead button')].filter(x => x.getBoundingClientRect().height < 43.5 || x.scrollWidth > x.clientWidth + 1).map(x => x.textContent)); ok(n + ': botones grandes y nada cortado', !mal.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), mal);
    // Salirse a medias no cambia nada
    await S.locator('.conf-obj').click(); await p.waitForTimeout(250); await p.locator('#bnCuerpo button', { hasText: 'Bajar grasa' }).click(); await foto();
    await p.evaluate(() => cerrarLoDeArriba()); await p.waitForTimeout(250);
    ok(n + ': si te sales a medias no cambia nada y regresas a la configuración', (await est()).p.objetivo === 'musculo' && /Ganar músculo/.test(await S.locator('.conf-obj').innerText()));
    // Cambiar solo el objetivo
    await S.locator('.conf-obj').click(); await p.waitForTimeout(250);
    ok(n + ': el objetivo que tenías sale marcado', /Ganar músculo/.test(await p.locator('.bn-op.on').innerText()));
    await p.locator('#bnCuerpo button', { hasText: 'Bajar grasa' }).click(); await p.locator('#bnSig').click(); await p.waitForTimeout(250);
    ok(n + ': sigue con tu meta y luego el plan', /A dónde quieres llegar/.test(await p.locator('#bnTit').innerText()) && await p.locator('#bnSig').innerText() === 'Ver mi plan nuevo'); await p.locator('#bnSig').click(); await foto();
    ok(n + ': enseña el plan nuevo antes de aceptarlo', /este es tu plan/.test(await p.locator('#bnTit').innerText()) && await p.locator('#bnSig').innerText() === 'Usar este plan' && (await est()).p.objetivo === 'musculo');
    await p.locator('#bnSig').click(); await p.waitForTimeout(1400); const d = await est();
    ok(n + ': cambia el objetivo, las calorías y el descanso', d.p.objetivo === 'grasa' && d.k < a.k && d.desc === 90, [a.k, d.k, d.desc]);
    ok(n + ': lo demás, el historial y la rutina empezada siguen', d.p.equipo === 'c' && d.p.dias.length === 4 && d.series === a.series && a.series === 1 && d.rut && d.rut.empezada && d.rut.ej.join() === a.rut.ej.join() && JSON.stringify(d.pesos) === JSON.stringify(a.pesos), d.pesos);
    ok(n + ': la barra ya habla del objetivo nuevo', /bajar grasa|Cumpliste/.test(await p.locator('#diaPie').innerText()), await p.locator('#diaPie').innerText());
    // Cambiar una fila y volver a contestar todo
    await p.evaluate(() => { setAjuste('descanso', 45); abrirConfigInicial(); }); await S.locator('.conf-fila', { hasText: 'Equipo' }).click(); await p.locator('#bnCuerpo button', { hasText: 'En casa' }).click(); await p.locator('#bnSig').click(); await p.locator('#bnSig').click(); await p.waitForTimeout(1400);
    const e = await est(); ok(n + ': cambiar el equipo no mueve tu objetivo ni el descanso que pusiste a mano', e.p.equipo === 'm' && e.p.objetivo === 'grasa' && e.desc === 45, [e.p.equipo, e.desc]);
    await p.evaluate(() => abrirConfigInicial()); await S.locator('.conf-todo').click(); await p.waitForTimeout(250);
    ok(n + ': volver a contestar todo empieza en la primera pregunta', /Cuál es tu objetivo/.test(await p.locator('#bnTit').innerText()) && await p.locator('[role=progressbar]').getAttribute('aria-valuemax') === '11');
    for (let k = 0; k < 11; k++) await p.locator('#bnSig').click(); ok(n + ': recorre las 11 preguntas con tus respuestas puestas', /este es tu plan/.test(await p.locator('#bnTit').innerText()));
    await p.locator('#bnSig').click(); await p.waitForTimeout(1300); await foto(); await p.evaluate(() => { verTab('Comida'); window.scrollTo(0, 0); }); await foto(); ok(n + ': sin errores de página', !errs.length && (await est()).series === 1, errs); await ctx.close();
  }));
  await b.close(); console.log(casos.join('\n'));
})();
