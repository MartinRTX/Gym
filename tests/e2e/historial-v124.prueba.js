// v12.4: terminar sin guardar, y Progreso › Historial (ver, corregir, mover y borrar entrenamientos, comidas, trotes y peso).
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 400) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Aarón', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 3, 4, 5, 6], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
const quieto = async p => { await p.waitForFunction(() => !cola().length && !flushing); await p.waitForTimeout(250); };
const foto = async (p, k) => { if (process.env.FOTOS) { await p.waitForTimeout(350); await p.screenshot({ path: process.env.FOTOS + '/h-' + k + '.png' }); } };
async function abrir(b, o) {
  const ctx = await b.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, hasTouch: true }, o)); await ctx.route(x => x.protocol === 'https:', r => r.abort()); ctx.setDefaultTimeout(5000);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + 'index.html'); await p.waitForTimeout(500);
  await p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, PERFIL); await p.waitForTimeout(1500);
  return { ctx, p, errs, S: p.locator('#sheet'), V: p.locator('#vProgreso'), E: p.locator('#vEntrenar') };
}
const hacer = (p, i) => p.evaluate(i => { const n = rutinaHoy().ej[i]; state[n].sets.forEach(s => { s.w = 40; s.r = 10; }); diaHecho(n); return n; }, i);
async function descartar(b) {
  const { ctx, p, errs, S, E } = await abrir(b);
  await p.evaluate(() => { diaTipo('Pull'); diaSugerida(); diaEmpezar(); iniciarSesion(); pintarEntrenar(); });
  await E.locator('.sesbar .btn').click(); ok('Empezado sin querer y sin anotar nada: ofrece terminar sin guardar', /No has anotado nada/.test(await S.innerText())); await foto(p, 'vacia');
  await S.locator('.btn', { hasText: 'Terminar sin guardar' }).click(); await p.waitForTimeout(200);
  ok('Y regresa a la rutina sin empezar', await p.evaluate(() => !sesion().start && !rutinaHoy().empezada) && await E.locator('.btn', { hasText: 'Empezar' }).isVisible());
  await p.evaluate(() => { diaEmpezar(); diaCalTodo(); }); const n = await hacer(p, 0); await hacer(p, 1); await p.evaluate(() => { const x = rutinaHoy().ej[2], s = state[x].sets[0]; s.w = 20; s.r = 8; s.ok = true; guardarWip(x); }); await quieto(p);
  ok('(hay dos guardados y uno a medias)', await p.evaluate(() => leerLocal().series.length) === 2);
  await E.locator('.sesbar .btn').click(); await foto(p, 'terminar'); await S.locator('.hs-desc').click(); ok('Con algo anotado pide confirmar y dice qué se borra', /3 ejercicios/.test(await S.innerText()), await S.innerText()); await foto(p, 'descartar');
  await S.locator('.btn', { hasText: 'Regresar' }).click(); ok('Se puede regresar', /sesión/i.test(await S.innerText())); await S.locator('.hs-desc').click(); await S.locator('.btn.hs-rojo').click(); await quieto(p); await p.waitForTimeout(300);
  const v = await p.evaluate(n => ({ series: leerLocal().series.length, dias: DATA.resumen.gymDias7, sem: DATA.resumen.diasSemana, hecho: cardDone(n), ok: Object.keys(state).some(k => state[k].done || state[k].sets.some(s => s.ok)), ses: sesion().start, cal: rutinaHoy().cal.some(c => c.ok), wip: Object.keys(wip()).length, hist: Object.keys(histDatos()).filter(k => histDatos()[k].gym.length).length }), n);
  ok('No queda nada: ni series, ni días, ni sesión', !v.series && !v.dias && !v.sem && !v.hecho && !v.ok && !v.ses && !v.cal && !v.wip && !v.hist, v);
  // Una sesión buena y luego otra empezada sin querer
  await p.evaluate(() => { diaEmpezar(); }); await hacer(p, 0); await p.evaluate(() => { terminarSesion(); cerrarSesion(); }); await quieto(p); const min = await p.evaluate(() => leerLocal().sesiones[hoy()]); await p.waitForTimeout(30);
  await hacer(p, 1); await p.evaluate(() => { terminarSesion(); confirmarDescartar(); descartarSesion(); }); await quieto(p);
  const w = await p.evaluate(n => ({ l: leerLocal().series.map(x => x.name), n: n, fin: sesion().ended, log: sesion().log.length }), n); ok('Si ya habías terminado uno hoy, ese se queda', w.l.length === 1 && w.l[0] === n && w.fin && w.log === 1 && min && min.min >= 1, [w, min]);
  ok('Descartar: sin errores de página', !errs.length, errs); await ctx.close();
}
const HACE = 5;   // días atrás del entrenamiento de ejemplo
const sembrar = p => p.evaluate(d => {
  const k = sumarDias(hoy(), -d), l = leerLocal(), t = new Date(k + 'T18:30:00').getTime(), n = ['Pull: Jalón al pecho', 'Pull: Remo sentado en polea', 'Legs: Prensa de pierna'].map(x => exDe(x) ? x : DATA.exercises.find(e => e.group === x.split(':')[0]).name);
  n.forEach((x, i) => l.series.push({ uid: 'u' + i, name: x, day: k, ts: t + i * 600000, unit: 'kg', rpe: '', notas: '', sets: [{ w: 40, r: 10, t: 'T', rpe: '' }, { w: 45, r: 8, t: 'T', rpe: '' }] }));
  l.pesos[k] = 83.5; l.sesiones[k] = { min: 52 }; l.trotes.push({ uid: 't1', km: 5, min: 31, fc: 148, tipo: 'Fácil', ts: t, notas: '' }); guardarLocal(l);
  COMIDA_DIA = k; usarProt(k); agregarAProt(['Licuado', 'Huevos', 'Tupper carne'], ['d', 'd', 'c']); LS.set('gym_prot_' + k, prot); sincronizarDia(k, prot); COMIDA_DIA = null; usarProt(hoy());
  return { k, n };
}, HACE);
async function historial(b, o, tema) {
  const { ctx, p, errs, S, V } = await abrir(b, o), { k, n } = await sembrar(p); await quieto(p); await p.evaluate(() => actualizar()); await p.waitForTimeout(300);
  const L = () => p.evaluate(() => leerLocal()), dia = () => p.evaluate(k => histDatos()[k], k), it = t => V.locator('.hs-item', { hasText: t }).first(), deshacer = async () => { await p.locator('#toast').getByText('Deshacer').click(); await quieto(p); };
  await p.evaluate(() => verTab('Progreso')); await V.locator('.seg button', { hasText: 'Historial' }).click();
  if (await p.evaluate(k => k.slice(0, 7) !== hoy().slice(0, 7), k)) await V.locator('[aria-label="Mes anterior"]').click();
  const tj = V.locator('.hs-dia', { hasText: 'Pull y Pierna' }); ok(tema + ': el historial enseña el entrenamiento, la comida, el trote y el peso de ese día', /3 ejercicios, 6 series, 52 min[\s\S]*5 km en 31:00[\s\S]*3 cosas, 72 g[\s\S]*83.5 kg/.test(await tj.innerText()), await tj.innerText()); await foto(p, tema + '-lista');
  ok(tema + ': el calendario marca el día', await V.locator('.hs-grid .hay', { hasText: String(Number(k.slice(8))) }).first().locator('u').count() >= 3);
  await V.locator('.dia-chips button', { hasText: 'Comidas' }).click(); ok(tema + ': el filtro deja solo comidas', !/ejercicios/.test(await V.locator('.hs-dia').first().innerText())); await V.locator('.dia-chips button', { hasText: 'Todo' }).click();
  await V.locator('.hs-dia', { hasText: 'Pull y Pierna' }).click(); await foto(p, tema + '-dia');
  // Contraste, botones y ancho
  const mal = await p.evaluate(() => ({ chicos: [...document.querySelectorAll('#vProgreso button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 43.5); }).map(b => b.textContent.slice(0, 20)), ancho: document.documentElement.scrollWidth - innerWidth })); ok(tema + ': botones de 44 px y nada cortado', !mal.chicos.length && mal.ancho <= 0, mal);
  // Corregir un ejercicio
  await it(n[0].split(': ')[1]).click(); await foto(p, tema + '-editar'); await S.locator('.hs-sets input').first().fill('50'); await S.locator('.dia-mas').click(); await S.locator('.hs-sets input').last().fill(''); await S.locator('.btn', { hasText: 'Guardar' }).click();
  ok(tema + ': no deja guardar una serie sin repeticiones', /repeticiones/.test(await p.locator('#histMal').innerText())); await S.locator('.hs-sets input').last().fill('6'); await S.locator('.btn', { hasText: 'Guardar' }).click(); await quieto(p);
  let x = (await dia()).gym.find(g => g.name === n[0]); ok(tema + ': corregir cambia las series en su mismo lugar y fecha', x.sets.map(s => s.w + 'x' + s.r).join() === '50x10,45x8,45x6' && (await dia()).gym[0].name === n[0] && (await L()).series.length === 3, x.sets);
  ok(tema + ': y tu progreso se recalcula', await p.evaluate(n => exDe(n).anterior[0].w, n[0]) === 50);
  // Borrar uno y deshacer
  await it(n[1].split(': ')[1]).click(); await S.locator('.btn.hs-rojo').click(); await quieto(p); ok(tema + ': borrar un ejercicio', (await L()).series.length === 2); await deshacer(); ok(tema + ': deshacer lo regresa', (await L()).series.length === 3 && (await dia()).gym[1].name === n[1]);
  // Agregar uno que faltó
  await V.locator('.dia-mas', { hasText: 'Agregar ejercicio' }).click(); await p.locator('#histQ').fill('plancha'); await S.locator('#histL button').first().click(); await S.locator('.btn', { hasText: 'Guardar' }).click(); await quieto(p); ok(tema + ': agregar uno que faltó', (await dia()).gym.length === 4);
  // Comida
  await it('Huevos').click(); await S.locator('.tch', { hasText: '×2' }).click(); await S.locator('.btn', { hasText: /guardar|corregir|listo/i }).first().click(); await quieto(p); let c = (await dia()).comida; ok(tema + ': corregir una comida de otro día', c.p > 72 && c.n === 3 && (await L()).prot[k].g === c.p, c);
  ok(tema + ': sigue en ese día y no toca lo de hoy', await V.locator('.dia-t').innerText().then(t => !/Hoy/.test(t)) && await p.evaluate(() => !LS.get('gym_prot_' + hoy(), []).length));
  await p.evaluate(() => { abrirItemDia(0); itemDiaQuitar(); }); await quieto(p); ok(tema + ': quitar una comida', (await dia()).comida.n === 2); await deshacer(); ok(tema + ': y deshacerlo', (await dia()).comida.n === 3);
  await V.locator('.dia-mas', { hasText: 'Agregar comida' }).click(); await p.evaluate(() => { pintarTodo(); addProt('Atún'); }); await quieto(p); ok(tema + ': agregar comida a ese día, no a hoy', (await dia()).comida.n === 4 && await p.evaluate(() => !LS.get('gym_prot_' + hoy(), []).length)); await p.locator('#vComida .otro .btn').click(); ok(tema + ': «Listo» regresa al día', await V.locator('.dia-t').isVisible());
  await V.locator('.btn.hs-rojo', { hasText: 'comidas' }).click(); await S.locator('.btn.hs-rojo').click(); await quieto(p); ok(tema + ': borrar todas las comidas del día', !(await dia()).comida && (await dia()).gym.length === 4); await deshacer(); ok(tema + ': deshacer las regresa', (await dia()).comida.n === 4);
  // Trote y peso
  await it('5 km').click(); await p.locator('#hist_km').fill('6.2'); await S.locator('.btn', { hasText: 'Guardar' }).click(); await quieto(p); ok(tema + ': corregir un trote', (await L()).trotes.length === 1 && (await L()).trotes[0].km === 6.2); await it('6.2 km').click(); await S.locator('.btn.hs-rojo').click(); await quieto(p); ok(tema + ': borrar un trote', !(await L()).trotes.length); await deshacer();
  await it('83.5').click(); await p.locator('#histV').fill('8'); await S.locator('.btn', { hasText: 'Guardar' }).click(); ok(tema + ': un peso imposible no entra', /Revisa/.test(await p.locator('#histMal').innerText())); await p.locator('#histV').fill('82.9'); await S.locator('.btn', { hasText: 'Guardar' }).click(); await quieto(p); ok(tema + ': corregir el peso', (await L()).pesos[k] === 82.9); await it('82.9').click(); await S.locator('.btn.hs-rojo').click(); await quieto(p); ok(tema + ': borrar el peso', (await L()).pesos[k] === undefined);
  // Cambiar de día, borrar el entrenamiento
  const otro = await p.evaluate(k => sumarDias(k, -1), k); await V.locator('.btn', { hasText: 'Cambiar de día' }).click(); await p.locator('#histF').fill(otro); await S.locator('.btn.block').click(); await quieto(p);
  let m = await p.evaluate(([a, z]) => [histDatos()[a], histDatos()[z]], [k, otro]); ok(tema + ': se pasa a otro día, en el mismo orden y con su duración; la comida se queda', !m[0].gym.length && m[0].comida && m[1].gym.length === 4 && m[1].gym[0].name === n[0] && m[1].min === 52, m[1] && m[1].min);
  await V.locator('.btn.hs-rojo', { hasText: 'entrenamiento' }).click(); await foto(p, tema + '-borrar'); await S.locator('.btn.hs-rojo').click(); await quieto(p); ok(tema + ': borrar el entrenamiento completo', !(await L()).series.length && await p.evaluate(() => DATA.resumen.gymDias7 === 0 && !(DATA.pasadas || []).length)); await deshacer(); ok(tema + ': deshacer lo regresa completo', (await L()).series.length === 4 && (await L()).sesiones[otro].min === 52);
  // Atrás
  ok(tema + ': Atrás regresa al calendario y luego a Entrenar', await p.evaluate(() => { const r = [cerrarLoDeArriba(), HIST.dia, TAB]; cerrarLoDeArriba(); return r[0] && r[1] === '' && r[2] === 'Progreso' && TAB === 'Entrenar' && COMIDA_DIA === null; }));
  // Lo de hoy
  await p.evaluate(() => { diaTipo('Pull'); diaSugerida(); diaEmpezar(); }); const h = await hacer(p, 0); await p.evaluate(() => { terminarSesion(); cerrarSesion(); verTab('Progreso'); verPTab('Historial'); histDia(hoy()); }); await quieto(p); await it(h.split(': ')[1]).click(); await S.locator('.hs-sets input').first().fill('55'); await S.locator('.btn', { hasText: 'Guardar' }).click(); await quieto(p);
  ok(tema + ': corregir lo de hoy también cambia Entrenar', await p.evaluate(n => cardDone(n) && leerLocal().series.filter(x => x.day === hoy()).length === 1 && sesion().log.length === 1 && sesion().log[0].sets[0].w === 55 && sesion().log[0].uid === state[n].uid, h)); await V.locator('.btn.hs-rojo').first().click(); await S.locator('.btn.hs-rojo').click(); await quieto(p);
  ok(tema + ': borrar lo de hoy deja la rutina sin empezar', await p.evaluate(n => !cardDone(n) && !sesion().start && !rutinaHoy().empezada, h));
  // El detalle de las comidas no se borra a los 60 días
  ok(tema + ': tus comidas de hace meses siguen', await p.evaluate(() => { const a = sumarDias(hoy(), -200), z = sumarDias(hoy(), -500); LS.set('gym_prot_' + a, ['Atún']); LS.set('gym_prot_' + z, ['Atún']); LS.set('gym_wip_' + a, {}); limpiarDiasViejos(21); return !!LS.get('gym_prot_' + a, null) && !LS.get('gym_prot_' + z, null) && !LS.get('gym_wip_' + a, null); }));
  ok(tema + ': sin errores de página', !errs.length, errs); await ctx.close();
}
// Con hoja: lo de este celular, y solo acciones que el script ya conoce
async function conHoja(b) {
  const D = JSON.parse(JSON.stringify(require('./datos.js'))), ctx = await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, serviceWorkers: 'block' }), ops = []; ctx.setDefaultTimeout(5000);
  await ctx.addInitScript(d => { if (location.protocol === 'about:' || localStorage.getItem('gym_key')) return; localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"'); localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true'); }, D);
  await ctx.route(x => x.protocol === 'https:', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (!/script\.google/.test(r.request().url())) return r.abort(); if (x.action === 'batch') x.args[0].forEach(o => ops.push(o)); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? D : x.action === 'batch' ? x.args[0].map(o => ({ id: o.id, ok: true })) : [] }) }); });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE); await p.waitForTimeout(1300); await quieto(p); ops.length = 0;
  const k = await p.evaluate(() => { const k = sumarDias(hoy(), -3), n = DATA.exercises[0].name; LS.set('gym_ses_' + k, { start: 1, ended: true, min: 40, log: [{ name: n, ej: 'x', sets: [{ w: 30, r: 10, t: 'T' }], unit: 'lb', prs: [], uid: 'viejo', ts: new Date(k + 'T18:00:00').getTime(), vol: 0 }] }); verTab('Progreso'); verPTab('Historial'); histDia(k); return k; }); await foto(p, 'hoja');
  const cinco = await p.evaluate(() => { histVolver(); const s = document.querySelector('.seg'); return s.querySelectorAll('button').length + '|' + [...s.querySelectorAll('button')].some(b => b.scrollWidth > b.clientWidth + 1) + '|' + (document.documentElement.scrollWidth > innerWidth); }); ok('Con hoja: cinco pestañas caben en 360 px', cinco === '5|false|false', cinco); await foto(p, 'hoja-lista');
  await p.evaluate(k => { histDia(k); histEditar('viejo'); HIST_ED.sets[0].w = 35; histGuardar(); }, k); await quieto(p); const una = ops.map(o => o.action); ok('Con hoja: corregir manda el borrado y el registro nuevo con su fecha', una.join() === 'undoById,saveExercise' && ops[0].args[0] === 'viejo' && ops[1].args[0].day === k && ops[1].args[0].sets[0].w === 35, una);
  await p.evaluate(() => { histBorrarEntrenoYa(); }); await quieto(p); ok('Con hoja: borrar el entrenamiento lo borra en la hoja', ops[ops.length - 1].action === 'undoById' && ops[ops.length - 1].args[0] === ops[1].args[0].uid && await p.evaluate(k => !histDatos()[k], k));
  await p.evaluate(() => { const n = DATA.exercises.find(e => !e.done && !e.sinPeso).name; state[n].sets.forEach(s => { s.w = 20; s.r = 8; s.ok = true; }); verTab('Entrenar'); iniciarSesion(); guardar(n, false, true); terminarSesion(); confirmarDescartar(); descartarSesion(); }); await quieto(p);
  ok('Con hoja: terminar sin guardar no deja nada', await p.evaluate(() => !sesion().log.length && !sesion().start), ops.map(o => o.action)); const raras = ops.map(o => o.action).filter(a => !/^(undoById|saveExercise|saveProteina|saveComidas|saveTrote|undoTrote|savePeso|saveCintura)$/.test(a)); ok('Con hoja: nada que el script no conozca', !raras.length && !errs.length, [raras, errs]); await ctx.close();
}
(async () => {
  const b = await chromium.launch(), solo = (n, f) => f.catch(e => ok(n + ': se detuvo', false, String(e.stack || e).slice(0, 380)));
  await Promise.all([solo('descartar', descartar(b)), solo('claro', historial(b, { colorScheme: 'light' }, 'claro')), solo('oscuro', historial(b, { colorScheme: 'dark', viewport: { width: 360, height: 740 } }, 'oscuro')), solo('hoja', conHoja(b))]);
  await b.close(); console.log(casos.join('\n'));
})();
