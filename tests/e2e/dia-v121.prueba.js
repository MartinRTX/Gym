// v12.1: cada día pregunta qué vamos a entrenar, arma la rutina con tiempos y calentamiento, varios ejercicios en pestañas y la regla de peso y repeticiones.
// FOTOS=carpeta guarda una captura de cada pantalla.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 500) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Aarón', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 3, 4, 5, 6], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
async function abrir(b, tema, o) {
  o = o || {};
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: o.w || 412, height: o.h || 915 }, colorScheme: tema, hasTouch: true });
  const pedidos = []; await ctx.route('https://**', r => { pedidos.push(r.request().url()); return r.abort(); });
  await ctx.addInitScript(() => { window.VIBRA = []; Object.defineProperty(navigator, 'vibrate', { value: x => { window.VIBRA.push(x); return true; } }); });
  ctx.setDefaultTimeout(5000);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(500);
  await p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, Object.assign({}, PERFIL, o.perfil)); await p.waitForTimeout(1500);
  return { ctx, p, errs, pedidos };
}
// Textos con poco contraste, botones chicos, cosas que se salen de la pantalla
const revisar = (p, sel) => p.evaluate(sel => {
  const L = c => { const m = c.match(/[\d.]+/g).map(Number), k = /^color\(srgb/.test(c) ? 255 : 1; return [m[0] * k, m[1] * k, m[2] * k, m[3] === undefined ? 1 : m[3]]; };
  const lum = c => c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const fondo = e => { let capas = []; for (; e; e = e.parentElement) { const c = L(getComputedStyle(e).backgroundColor); if (c[3] > 0) capas.push(c); if (c[3] > 0.98) break; } let b = [255, 255, 255]; capas.reverse().forEach(c => { b = b.map((x, i) => x * (1 - c[3]) + c[i] * c[3]); }); return b; };
  const mal = [], chicos = [], f = document.querySelector(sel);
  f.querySelectorAll('*').forEach(el => {
    const t = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' ');
    if (!t || el.closest('svg,[disabled],.rg') || !el.getClientRects().length) return;
    const a = lum(L(getComputedStyle(el).color)), z = lum(fondo(el)), cr = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05);
    if (cr < 4.5) mal.push(t.slice(0, 24) + ' ' + cr.toFixed(2));
  });
  f.querySelectorAll('[class*=dia-] button, button[class*=dia-], .rg-cab button, .rg-teclas').forEach(b => { const r = b.getBoundingClientRect(); if (r.width && (r.width < 43.5 || r.height < 43.5)) chicos.push(b.textContent.slice(0, 20) + ' ' + Math.round(r.width) + '×' + Math.round(r.height)); });
  return { mal, chicos, ancho: document.documentElement.scrollWidth - innerWidth };
}, sel);
(async () => {
  const b = await chromium.launch();
  process.on('unhandledRejection', e => { console.log(casos.join('\n')); console.log('✗ se detuvo · ' + e); process.exit(1); });
  await Promise.all(['light', 'dark'].map(async tema => {   // los dos temas a la vez
    const n = tema === 'light' ? 'claro' : 'oscuro', { ctx, p, errs, pedidos } = await abrir(b, tema, tema === 'dark' ? { perfil: { sexo: 'm', objetivo: 'grasa', nombre: 'Ana' } } : {}), problemas = [];
    let i = 0;
    const V = p.locator('#vEntrenar'), toca = async (sel, t) => { await (t ? V.locator(sel, { hasText: t }) : V.locator(sel)).first().click(); await p.waitForTimeout(150); }, rut = () => p.evaluate(() => rutinaHoy());
    const foto = async (nombre, sel) => { await p.waitForTimeout(350); const r = await revisar(p, sel || '#vEntrenar'); if (r.mal.length || r.chicos.length || r.ancho > 0) problemas.push(Object.assign({ nombre }, r)); i++;
      if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/' + n + '-' + String(i).padStart(2, '0') + '.png' }); };
    // 1. Qué entrenar
    ok(n + ': al abrir pregunta qué vamos a entrenar, con 6 cuadros y su dibujo', /¿Qué vamos a entrenar hoy\?/.test(await V.locator('h1').innerText()) && await V.locator('.dia-op .dib').count() === 6, await V.locator('.dia-op b').allInnerTexts());
    await foto('tipo');
    // 2. Músculos
    await toca('.dia-op', 'Pierna');
    ok(n + ': Pierna enseña sus músculos, cada uno señalado en el cuerpo', await V.locator('.dia-op').count() === 6 && await V.locator('.dia-op .fg-zona.on').count() >= 6, await V.locator('.dia-op b').allInnerTexts());
    ok(n + ': sin historial, «rutinas pasadas» lo dice y no se puede tocar', await V.locator('.dia-atajo', { hasText: 'Utilizar rutinas pasadas' }).isDisabled());
    await foto('musculos sin historial');
    // Rutina nueva, con los músculos elegidos
    await toca('.dia-op', 'Femoral'); await toca('.dia-op', 'Glúteos'); await foto('musculos elegidos');
    await toca('.btn', 'Armar con'); let r = await rut();
    ok(n + ': rutina nueva: trae calentamiento y la fila con + para agregar', r.ej.length === 0 && r.cal.length >= 3 && await V.locator('.dia-mas').isVisible() && await V.locator('.btn', { hasText: 'Empezar' }).isDisabled());
    await foto('rutina nueva');
    await toca('.dia-mas');
    const trab = await p.evaluate(() => [...document.querySelectorAll('#diaLista [data-click]')].length);
    ok(n + ': la lista sale filtrada por los músculos que elegiste', trab >= 4 && await p.evaluate(() => DATA.exercises.filter(e => e.group === 'Legs').length) > trab, trab);
    await toca('.dia-chips button', 'Máquina');
    ok(n + ': se filtra por equipo', await p.evaluate(() => [...document.querySelectorAll('#diaLista .txt span')].every(x => /^Máquina/.test(x.textContent))));
    await toca('.dia-chips button', 'Todos');
    await p.locator('#diaQ').pressSequentially('martillo', { delay: 15 });
    ok(n + ': el buscador encuentra en todo el catálogo y no pierde el foco', await V.locator('#diaLista .dia-fila b').allInnerTexts().then(l => l.length >= 1 && l.length < 5 && l.every(x => /martillo/i.test(x))) && await p.evaluate(() => document.activeElement.id === 'diaQ'));
    await p.locator('#diaQ').fill(''); await V.locator('#diaLista .dia-fila').nth(0).click(); await V.locator('#diaLista .dia-fila').nth(2).click(); await foto('elegir');
    await toca('.btn', 'Agregar 2'); r = await rut();
    ok(n + ': se agregan los dos que marcaste', r.ej.length === 2);
    // 3. La sugerida según el objetivo
    await toca('.dia-volver'); await V.locator('.dia-op.on').first().click(); await V.locator('.dia-op.on').first().click();
    await toca('.dia-atajo.pri'); r = await rut();
    const t = await p.evaluate(() => ({ min: tiempoRutina(rutinaHoy()), pie: document.getElementById('diaPie').innerText, hora: horaFin(tiempoRutina(rutinaHoy())) }));
    ok(n + ': la sugerida sale de tu objetivo, con tiempos y hora de término', r.ej.length >= 5 && r.meta === r.ej.length && t.min >= 35 && t.min <= 75 && t.pie.includes(t.hora) && new RegExp(tema === 'light' ? 'ganar músculo' : 'bajar grasa').test(t.pie), t);
    await foto('sugerida');
    const primero = r.ej[0];
    await V.locator('.dia-fila .cuerpo').first().click(); await toca('.mas button', 'Bajar');
    ok(n + ': se puede cambiar el orden', (await rut()).ej[1] === primero); await foto('editar');
    await toca('.mas button', 'Subir'); await V.locator('[aria-label^="Quitar"]').last().click();
    ok(n + ': quitar uno baja el porcentaje y avisa cuánto falta', /Te falta 1/.test(await p.locator('#diaPie').innerText()), await p.locator('#diaPie').innerText());
    await p.locator('#toast', { hasText: 'Deshacer' }).getByText('Deshacer').click();
    ok(n + ': y se puede deshacer', (await rut()).ej.length === r.ej.length);
    // 4. Empezar: la rutina completa y, al abrir algo, solo eso
    await toca('.btn', 'Empezar');
    ok(n + ': al empezar sale toda la rutina, con el calentamiento primero', await V.locator('.dia-fila.viva').count() === r.ej.length + 1 && (await rut()).ver === '' && await V.locator('.dia-fila.sigue').innerText().then(x => /Calentamiento/.test(x)));
    await foto('empezada'); await toca('.dia-fila.viva .cuerpo', 'Calentamiento');
    ok(n + ': empieza por el calentamiento, en 0 %', /Calentamiento/.test(await V.locator('h1').innerText()) && await p.evaluate(() => sesionActiva() && avanceRutina(rutinaHoy()).cal === 0));
    await V.locator('.dia-chk').nth(0).click(); await foto('calentamiento');
    await p.evaluate(() => pintarTodo());
    ok(n + ': si se vuelve a pintar a medio calentamiento, ahí sigues', (await rut()).ver === 'cal');
    ok(n + ': cada calentamiento hecho sube su porcentaje', await p.evaluate(() => avanceRutina(rutinaHoy()).cal) === Math.round(100 / r.cal.length));
    for (let k = 1; k < r.cal.length; k++) await V.locator('.dia-chk').nth(k).click();
    await p.waitForTimeout(400); r = await rut();
    ok(n + ': al terminar el calentamiento regresa a la rutina y marca el que sigue', r.ver === '' && await V.locator('.dia-fila.sigue b').innerText() === await p.evaluate(n => exDe(n).ejercicio, r.ej[0]));
    await toca('.dia-fila.sigue .cuerpo'); r = await rut();
    ok(n + ': al abrir un ejercicio se ve solo ese', r.ver === r.ej[0] && !await p.locator('.nav').isVisible() && !await p.locator('#fecha').isVisible() && !await V.locator('.sesbar, .dia-pie, .dia-fila, .dia-pest').count() && await p.evaluate(n => document.getElementById('ex-' + n) !== null, r.ver));
    await foto('un ejercicio');
    // Dos a la vez
    await V.locator('[aria-label="Hacer otro ejercicio a la vez"]').click(); await p.waitForTimeout(300); await foto('a la vez');
    await V.locator('#diaLista .dia-fila').first().click(); await p.waitForTimeout(300); r = await rut();
    ok(n + ': dos ejercicios a la vez, cada uno en su pestaña', r.act.length === 2 && await V.locator('.dia-pest [role=tab]').count() === 2 && r.ver === r.act[1], r.act);
    await foto('dos a la vez');
    await V.locator('.dia-pest [role=tab]').first().click();
    ok(n + ': tocar la otra pestaña cambia de ejercicio', (await rut()).ver === r.act[0] && await p.evaluate(n => document.getElementById('ex-' + n) !== null, r.act[0]));
    await p.evaluate(() => pintarTodo()); ok(n + ': al llegar datos nuevos no te cambia de pestaña', (await rut()).ver === r.act[0]);
    await p.evaluate(() => diaOtraRutina()); await foto('a la mitad');
    ok(n + ': entrenar otra cosa no borra lo que llevas', /Seguir con tu rutina de pierna/.test(await V.innerText())); await toca('.dia-plan');
    ok(n + ': y regresas a donde ibas', (await rut()).ver === r.act[0] && await V.locator('.dia-pest').count() === 1, await rut());
    // 5. La regla
    const A = r.act[0], ix = await p.evaluate(n => state[n].sets.findIndex(s => s.t !== 'C'), A);
    await p.evaluate(([n, i]) => teclado(n, i, 'w'), [A, ix]); await p.waitForTimeout(400);
    const lee = () => p.evaluate(() => ({ w: KP.v.w, r: KP.v.r, vib: VIBRA.length, w2: document.getElementById('kpN_w').textContent })), mueve = (f, d) => p.evaluate(([f, d]) => { const e = document.querySelector('#kpSheet [data-rg="' + f + '"]'); e.scrollLeft += d * KP.q[f].px; }, [f, d]);
    ok(n + ': la regla trae peso y repeticiones juntos', await p.locator('#kpSheet .rg').count() === 2 && !await p.locator('#kpSheet .keys').isVisible());
    const a0 = await lee(), q = await p.evaluate(() => KP.q.w.paso);
    await mueve('w', 4); await p.waitForTimeout(250); const a1 = await lee();
    ok(n + ': a la derecha sube el peso y vibra', Math.abs(Number(a1.w) - Number(a0.w) - 4 * q) < 0.01 && a1.vib > a0.vib && a1.w2 === a1.w, [a0, a1]);
    await mueve('w', -2); await p.waitForTimeout(250); const a2 = await lee();
    ok(n + ': a la izquierda baja', Math.abs(Number(a1.w) - Number(a2.w) - 2 * q) < 0.01, a2);
    await mueve('r', 2); await p.waitForTimeout(400); const a3 = await lee();
    ok(n + ': las repeticiones tienen su propia regla', Number(a3.r) === Number(a0.r) + 2 && a3.w === a2.w, a3);
    const aguja = await p.evaluate(() => ['w', 'r'].map(f => { const q = KP.q[f], c = document.querySelector('#kpSheet [data-rg="' + f + '"] .rg-cinta').getBoundingClientRect(), m = document.querySelector('#kpSheet [data-rg="' + f + '"]').closest('.rg-bloque').getBoundingClientRect(); return Math.abs(q.min + (m.left + m.width / 2 - c.left) / q.px * q.paso - Number(KP.v[f])) < q.paso * 0.15; }));
    ok(n + ': la aguja señala el número que se lee', aguja[0] && aguja[1], aguja);
    await foto('regla', '#kpSheet');
    await p.locator('#kpN_w').click(); await p.waitForTimeout(150); await foto('teclas', '#kpSheet');
    ok(n + ': tocar el número abre las teclas', await p.locator('#kpSheet .keys').isVisible());
    await p.locator('#kpModo').click(); await p.locator('#kpSheet .btn', { hasText: 'serie hecha' }).click(); await p.waitForTimeout(400);
    const s = await p.evaluate(([n, i]) => state[n].sets[i], [A, ix]);
    ok(n + ': se guardan el peso y las repeticiones de la regla', s.ok && String(s.w) === a3.w && String(s.r) === a3.r, s);
    r = await rut();
    ok(n + ': con dos a la vez, señala al que le toca', /te toca/.test(await V.locator('.dia-pest').innerText()) && await p.evaluate(() => avanceRutina(rutinaHoy()).pct) > 0);
    await foto('te toca');
    { const u = await p.evaluate(n => { const s = state[n].sets.find(x => x.t !== 'C' && !x.ok); s.w = 20; s.r = 8; diaVer(n); marcar(n, state[n].sets.indexOf(s)); return !!document.querySelector('.rest.show'); }, r.act[1]); ok(n + ': el descanso llega al completar la vuelta de los dos', u); await p.waitForTimeout(1300); const tapa = await p.evaluate(() => document.querySelector('.rirx').getBoundingClientRect().bottom - document.querySelector('.rest.show').getBoundingClientRect().top); ok(n + ': el descanso no tapa «¿Cómo terminó?»', tapa <= 1, tapa); await foto('descanso'); await p.evaluate(n => { document.querySelectorAll('.rest.show').forEach(d => d.classList.remove('show')); diaVer(n); }, A); }
    // Terminar los dos y todo lo demás
    await p.evaluate(n => { state[n].sets.forEach(x => { x.w = x.w || 20; x.r = x.r || 10; x.ok = true; }); guardar(n); }, A); await p.waitForTimeout(700);
    r = await rut();
    ok(n + ': el guardado sale de las pestañas y sigue el otro', !r.act.includes(A) && r.act.length === 1 && r.ver === r.act[0] && await p.evaluate(() => avanceRutina(rutinaHoy()).hechos) === 1, [r.ver, r.act]);
    await p.evaluate(() => { const d = document.querySelector('.rest'); if (d) d.classList.remove('show'); window.scrollTo(0, 0); }); await foto('sigue');
    // Cerrar la app a la mitad
    await p.reload(); await p.waitForTimeout(1300);
    ok(n + ': al reabrir sigue donde ibas', JSON.stringify((await rut()).ej) === JSON.stringify(r.ej) && (await rut()).ver === r.ver && await V.locator('.ex.open').count() === 1 && await p.evaluate(() => avanceRutina(rutinaHoy()).cal) === 100);
    for (let k = 0; k < 9; k++) { const q = await p.evaluate(() => { const r = rutinaHoy(), n = r.ej.find(x => !cardDone(x)); if (n) { state[n].sets.forEach(x => { x.w = x.w || 20; x.r = x.r || 10; x.ok = true; }); guardar(n); } return n || ''; }); await p.waitForTimeout(250); if (!q) break; }
    await p.waitForTimeout(400);
    ok(n + ': con todos hechos llega al 100 %', await p.evaluate(() => avanceRutina(rutinaHoy()).pct) === 100 && /Terminaste tu rutina/.test(await V.innerText()), await p.evaluate(() => avanceRutina(rutinaHoy())));
    await p.evaluate(() => { document.querySelectorAll('.rest.show').forEach(d => d.classList.remove('show')); window.scrollTo(0, 0); }); await p.waitForTimeout(2500); await foto('completa');
    await p.evaluate(() => { terminarSesion(); }); await p.waitForTimeout(400); await p.evaluate(() => { const x = [...document.querySelectorAll('#sheet button')].find(x => /cerrar|listo|terminar/i.test(x.textContent)); if (x) x.click(); cerrarModal(); }); await p.waitForTimeout(500);
    if (await p.evaluate(() => !!sesion().ended)) { ok(n + ': al cerrar la sesión queda el resumen con el porcentaje', /100 %/.test(await V.innerText()), (await V.innerText()).slice(0, 200)); await foto('fin');
      await toca('.btn', 'Entrenar otra cosa'); await toca('.dia-op', 'Core'); await toca('.dia-atajo.pri'); await toca('.btn', 'Empezar');
      ok(n + ': después de terminar puedes entrenar otra cosa', await p.evaluate(() => sesionActiva() && rutinaHoy().tipo === 'Core' && avanceRutina(rutinaHoy()).hechos === 0) && await V.locator('.dia-fila.viva').count() > 1);
      await p.evaluate(n => { const r = rutinaHoy(); r.tipo = 'Legs'; r.ej = DATA.exercises.filter(e => cardDone(e.name)).map(e => e.name); guardarRutina(r); }); } else ok(n + ': la sesión se cerró', false, await p.locator('#sheet').innerText());
    // Mañana: otra vez pregunta, y ahora sí hay rutina pasada
    const hechos = await p.evaluate(() => { const l = leerLocal(), k = sumarDias(hoy(), -1), n = rutinaHoy().ej.length; l.series.forEach(x => { x.day = k; x.ts -= 864e5; }); guardarLocal(l); ['gym_rut_', 'gym_ses_', 'gym_super_'].forEach(c => LS.del(c + hoy())); LS.keys ? 0 : 0; return n; });
    await p.evaluate(() => { Object.keys(localStorage).filter(k => /^gym_(state|estado|draft|borrador)/.test(k)).forEach(k => localStorage.removeItem(k)); }); await p.reload(); await p.waitForTimeout(1300);
    ok(n + ': al día siguiente vuelve a preguntar', /¿Qué vamos a entrenar hoy\?/.test(await V.locator('h1').innerText()));
    await toca('.dia-op', 'Pierna'); await foto('musculos con historial'); await toca('.dia-atajo', 'rutinas pasadas'); r = await rut();
    ok(n + ': la rutina pasada trae los ejercicios de ese día, con calentamiento y hora', r.ej.length === hechos && r.cal.length >= 3 && /Terminas cerca de las/.test(await p.locator('#diaPie').innerText()), [r.ej.length, hechos]);
    await foto('pasada');
    // Los otros cuadros también abren
    for (const c of ['Push', 'Pull', 'Core', 'Cuerpo completo']) { await p.evaluate(() => { LS.del('gym_rut_' + hoy()); irPaso('tipo'); }); await toca('.dia-op', c); await foto(c); await toca('.dia-atajo.pri'); r = await rut(); if (r.ej.length < 2) problemas.push([c, r.ej]); }
    await p.evaluate(() => { LS.del('gym_rut_' + hoy()); irPaso('tipo'); }); await toca('.dia-op', 'Cardio'); await foto('cardio');
    ok(n + ': Cardio abre el registro de trote', /km|trote/i.test(await V.innerText()));
    ok(n + ': el botón Atrás regresa una pantalla', await p.evaluate(() => cerrarLoDeArriba()) && /¿Qué vamos/.test(await V.locator('h1').innerText()));
    if (await V.locator('.dia-plan').count()) { await toca('.dia-plan'); r = await rut(); ok(n + ': «Tu plan» abre la rutina del día', r.ej.length >= 3 && r.ej.join() === await p.evaluate(() => DATA.planHoy.ej.join())); await foto('plan'); }
    // Reabrir no vuelve a preguntar si ya elegiste; otras pestañas siguen vivas
    for (const t of ['Comida', 'Progreso', 'Musculos', 'Entrenar']) { await p.evaluate(t => verTab(t), t); await p.waitForTimeout(150); }
    ok(n + ': nada salió a internet', pedidos.filter(u => /script\.google/.test(u)).length === 0);
    ok(n + ': textos legibles, botones de 44 px y nada cortado', !problemas.length, problemas);
    ok(n + ': sin errores de página', !errs.length, errs);
    await ctx.close();
  }));
  {
    // Pantalla chica, en casa, principiante y con una rodilla mala
    const { ctx, p, errs } = await abrir(b, 'light', { w: 360, h: 640, perfil: { equipo: 'm', exp: 0, molestias: ['rodilla'], min: 30, objetivo: 'condicion' } }), malos = [];
    const foto = async (k, sel) => { await p.waitForTimeout(300); const r = await revisar(p, sel || '#vEntrenar'); if (r.ancho > 0 || r.mal.length || r.chicos.length) malos.push([k, r]); if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/chica-' + k + '.png' }); };
    await foto(1);
    await p.evaluate(() => diaTipo('Legs')); await foto(2); await p.evaluate(() => diaSugerida()); await foto(3);
    const r = await p.evaluate(() => rutinaHoy().ej.map(n => { const e = PLAN.CATALOGO.find(x => x.ejercicio === exDe(n).ejercicio); return [e.eq.includes('m'), e.ev.includes('rodilla')]; }));
    ok('En casa y con la rodilla mala: solo lo que puedes hacer', r.length >= 2 && r.every(x => x[0] && !x[1]), r);
    await p.evaluate(() => { diaEmpezar(); }); await foto('4a'); await p.evaluate(() => { diaAbrir(rutinaHoy().ej[0]); }); await foto(4);
    await p.evaluate(() => { const n = rutinaHoy().ver; teclado(n, 0, 'r'); }); await foto(5, '#kpSheet');
    const caja = await p.locator('#kpSheet').boundingBox();
    ok('360 × 640: la regla cabe completa', caja.y >= 0 && caja.y + caja.height <= 641, caja);
    await p.evaluate(() => { cerrarTeclado(); const n = DATA.exercises.find(e => e.mult === 2 && !e.sinPeso).name; teclado(n, 0, 'w'); kpRegla('w', 35); ponerRegla(document.querySelector('#kpSheet [data-rg=w]'), KP.q.w, 35); }); await foto(6, '#kpSheet');
    const caja2 = await p.locator('#kpSheet').boundingBox(); ok('360 × 640: la regla con discos cabe completa', caja2.y >= 0 && caja2.y + caja2.height <= 641, caja2);
    ok('Pantalla chica: legible, 44 px y sin cortes', !malos.length, malos);
    ok('Sin errores de página (chica)', !errs.length, errs);
    await p.evaluate(() => { cerrarTeclado(); const n = DATA.exercises.find(e => /cuádriceps$/.test(e.name)).name; teclado(n, 0, 'w'); kpRegla('w', 45); ponerRegla(document.querySelector('#kpSheet [data-rg=w]'), KP.q.w, 45); }); await foto(7, '#kpSheet');
    await p.evaluate(() => { cerrarTeclado(); const n = DATA.exercises.find(e => /Plancha$/.test(e.name)).name; teclado(n, 0, 'r'); }); await foto(8, '#kpSheet');
    // Con el dedo de verdad: se arrastra la regla, sube de marca en marca vibrando y se queda justo en una
    await p.evaluate(() => { cerrarTeclado(); const n = DATA.exercises.find(e => /cuádriceps$/.test(e.name)).name; teclado(n, 0, 'w'); kpRegla('w', 45); ponerRegla(document.querySelector('#kpSheet [data-rg=w]'), KP.q.w, 45); VIBRA.length = 0; }); await p.waitForTimeout(400);
    const rg = await p.locator('#kpSheet [data-rg=w]').boundingBox(), cdp = await ctx.newCDPSession(p), arrastra = async d => { const x = rg.x + rg.width / 2, y = rg.y + 20, t = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === null ? [] : [{ x, y }] });
      await t('touchStart', x); for (let i = 1; i <= 12; i++) { await t('touchMove', x + d * i / 12); await p.waitForTimeout(16); } await t('touchEnd', null); };
    await arrastra(-90); await p.waitForTimeout(600); const d1 = await p.evaluate(() => ({ w: Number(KP.v.w), n: VIBRA.length, x: document.querySelector('#kpSheet [data-rg=w]').scrollLeft / KP.q.w.px }));
    ok('Con el dedo: recorrer la regla hacia los números grandes sube el peso, vibra en cada marca y cae en una', d1.w > 50 && d1.n >= 4 && Math.abs(d1.x - Math.round(d1.x)) < 0.06, d1);
    await arrastra(120); await p.waitForTimeout(600); const d2 = await p.evaluate(() => Number(KP.v.w)); ok('Con el dedo: hacia los chicos baja', d2 < d1.w - 10, d2);
    // Medianoche a media pantalla de elegir: vuelve a preguntar, sin tronar
    await p.evaluate(() => { cerrarTeclado(); diaElegir(); LS.del('gym_rut_' + hoy()); OPEN = ''; pintarEntrenar(); });
    ok('Si cambia el día con la lista abierta, vuelve a preguntar', /¿Qué vamos/.test(await p.locator('#vEntrenar h1').innerText()));
    await p.evaluate(() => irAEjercicio(DATA.exercises.find(e => e.group === 'Push').name)); ok('Abrir un ejercicio desde otra parte arma la rutina con él', await p.evaluate(() => rutinaHoy().ej.length === 1 && rutinaHoy().empezada && DIA.paso === 'entrenar'));
    // Apagado en Ajustes: vuelve la lista de siempre
    await p.evaluate(() => { cerrarTeclado(); setAjuste('flujoDia', false); DIA.paso = ''; pintarTodo(); });
    ok('Con el ajuste apagado sale la pantalla de siempre', !await p.locator('.dia-op, .dia-pest').count() && /Tus ejercicios/i.test(await p.locator('#vEntrenar').innerText()) && !errs.length, [errs, (await p.locator('#vEntrenar').innerText()).slice(0, 200)]);
    await ctx.close();
  }
  {
    // Con hoja de Google (la app de siempre): apagado de fábrica; prendido, usa tus ejercicios y tu historial
    const D = JSON.parse(JSON.stringify(require('./datos.js'))), ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, serviceWorkers: 'block' }); ctx.setDefaultTimeout(5000);
    await ctx.addInitScript(d => { if (location.protocol === 'about:') return; localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"'); localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true'); }, D);
    await ctx.route('https://script.google.com/**', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? D : [] }) }); });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE); await p.waitForTimeout(1300);
    ok('Con hoja: la pantalla de siempre no cambia', !await p.locator('.dia-op').count() && await p.locator('#vEntrenar .card').count() > 0);
    await p.evaluate(() => { setAjuste('flujoDia', true); OPEN = ''; pintarEntrenar(); }); const r = [];
    for (const t of ['Push', 'Pull', 'Legs', 'Full']) r.push(await p.evaluate(t => { diaTipo(t); const pas = rutinasPasadas(t).length, sug = sugeridaDia(t, []).length; diaSugerida(); const x = [t, pas, sug, tiempoRutina(rutinaHoy())]; return x; }, t));
    ok('Con hoja y prendido: sugiere con tus ejercicios y tiempos', r.filter(x => x[2] > 0 && x[3] > 5).length >= 3, r);
    await p.evaluate(() => { diaEmpezar(); diaAbrir(rutinaHoy().ej[0]); }); await p.waitForTimeout(300); if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/hoja.png' });
    ok('Con hoja: entrena con el ejercicio en foco, sin errores', await p.locator('#vEntrenar .ex.open').count() === 1 && !await p.locator('.nav').isVisible() && !errs.length, errs);
    await ctx.close();
  }
  await b.close();
  console.log(casos.join('\n'));
})();
