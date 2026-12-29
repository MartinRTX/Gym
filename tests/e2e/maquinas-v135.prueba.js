// v13.5: varias máquinas para el mismo ejercicio. Tú decides en cuáles; cada máquina lleva su peso, su paso, su ajuste y su foto;
// la misma máquina sirve para varios ejercicios; lo ya anotado se puede asignar; sin máquinas, todo queda como antes.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 700) : ''));
const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const FOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';

// Una hoja de mentira que se porta como el script 9.4: guarda la lista y en cuál fue cada sesión, y manda «sesiones» de los que tienen
function hoja(version) {
  const D = JSON.parse(JSON.stringify(require('./datos.js'))); D.scriptVersion = version; D.motorFirma = require('../../motor.js').firmaProgresion(); D.todayKey = dia(0); D.maquinas = [];
  const pares = D.exercises.filter(e => e.group === 'Legs' && e.inc > 0 && !e.sinPeso && e.mult === 1 && !e.barra);
  const [A, B] = pares; [A, B].forEach(e => { Object.assign(e, { unit: 'lb', min: 8, max: 12, paso: 10, step: 10, pasoFijo: true, done: false, uid: '', anterior: [{ w: 125, r: 12, t: 'T', rpe: null }, { w: 125, r: 10, t: 'T', rpe: null }], lastWhen: '26/12' }); });
  const H = { D, A: A.name, B: B.name, ops: [], ses: { [A.name]: [
    { u: 's1', k: dia(-9), unit: 'lb', m: '', notas: '', s: [[70, 12, 'T', null], [70, 12, 'T', null], [70, 12, 'T', 7]] },
    { u: 's2', k: dia(-4), unit: 'lb', m: '', notas: 'nueva', s: [[125, 12, 'T', null], [125, 10, 'T', null], [125, 9, 'T', 10]] }],
  [B.name]: [{ u: 's3', k: dia(-4), unit: 'lb', m: '', notas: '', s: [[80, 12, 'T', null]] }] } };
  H.aplicar = o => {
    H.ops.push(o);
    if (o.action === 'saveMaquinas') D.maquinas = o.args[0];
    if (o.action === 'saveMaquinaDe') Object.values(H.ses).flat().forEach(s => { if (s.u === o.args[0]) s.m = o.args[1]; });
    if (o.action === 'saveExercise') { const p = o.args[0]; (H.ses[p.name] = H.ses[p.name] || []).push({ u: p.uid, k: p.day, unit: p.unit, m: p.maq || '', notas: p.notas || '', s: p.sets.map(s => [s.w, s.r, s.t, s.rpe || null]) });
      Object.assign(D.exercises.find(e => e.name === p.name), { done: true, uid: p.uid, hoySets: p.sets }); }
    if (o.action === 'undoById') Object.keys(H.ses).forEach(n => { if (H.ses[n].some(s => s.u === o.args[0])) Object.assign(D.exercises.find(e => e.name === n), { done: false, uid: '' }); H.ses[n] = H.ses[n].filter(s => s.u !== o.args[0]); });
  };
  H.datos = () => { const d = JSON.parse(JSON.stringify(D)); d.exercises.forEach(e => { if (D.maquinas.some(m => m.ej.includes(e.name))) e.sesiones = JSON.parse(JSON.stringify(H.ses[e.name] || [])); }); return d; };
  return H;
}
async function abrir(b, H) {
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 } });
  await ctx.addInitScript(d => {
    if (localStorage.getItem('gym_api')) return;
    localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', JSON.stringify('demo'));
    localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true'); localStorage.setItem('gym_data', JSON.stringify(d));
  }, H.datos());
  await ctx.route('https://script.google.com/**', r => {
    const body = JSON.parse(r.request().postData() || '{}');
    const res = body.action === 'data' ? H.datos() : body.action === 'batch' ? body.args[0].map(o => { H.aplicar(o); return { id: o.id, ok: true }; }) : [];
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: res }) });
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(1300);
  return { ctx, p, errs };
}
const listo = p => p.waitForFunction(() => !cola().length && !flushing, null, { timeout: 15000 }).then(() => p.waitForTimeout(150));
(async () => {
  const b = await chromium.launch();
  try {
    const H = hoja('9.4'), { ctx, p, errs } = await abrir(b, H), A = H.A, B = H.B;
    const card = n => p.locator(`[id="ex-${n}"]`), ver = n => p.evaluate(n => { GRUPO = 'Legs'; OPEN = n; pintarEntrenar(); }, n);
    const est = n => p.evaluate(n => { const e = exDe(n), s = state[n]; return { maq: e.maq || '', w: s.sets.filter(x => x.t !== 'C').map(x => x.w), n: s.sets.length, ant: e.anterior.map(a => a.w), paso: e.paso, up: !!e.up, ajuste: e.ajuste, unit: s.unit, best: e.best }; }, n);
    const original = await p.evaluate(n => { const e = Object.assign({}, exDe(n)); return JSON.stringify([e.unit, e.anterior, e.lastWhen, e.hint, e.sets, e.paso]); }, A);
    // 1. Nada cambia hasta que tú lo decides
    await ver(A);
    ok('Sin máquinas: no sale ningún botón de más', await card(A).locator('.maqs').count() === 0);
    await card(A).locator('.menubtn').click(); await p.waitForTimeout(250);
    ok('Menú ⋮: «Varias máquinas»', await p.locator('#sheet .menu button', { hasText: 'Varias máquinas' }).count() === 1);
    await p.locator('#sheet .menu button', { hasText: 'Varias máquinas' }).click(); await p.waitForTimeout(200);
    // 2. Añadir
    const anadir = async n => { await p.locator('#mqNueva').fill(n); await p.locator('#sheet [data-click="anadirMaquina"]').click(); await p.waitForTimeout(200); };
    await anadir('');
    ok('Sin nombre no se añade', await p.locator('.mq-f').count() === 0);
    await anadir('Gris');
    ok('Con una sola, pide la segunda y la tarjeta sigue igual', /Añade la segunda/.test(await p.locator('#sheet').innerText()) && await card(A).locator('.maqs').count() === 0);
    await listo(p); await p.waitForTimeout(900);
    ok('Al añadir la primera llegan tus sesiones para decir en cuál fueron', await p.locator('.mq-ses label').count() === 2);
    await anadir('Roja <b>'); await anadir('gris');
    ok('No se repite un nombre (ni con mayúsculas)', await p.locator('.mq-f').count() === 2);
    ok('El nombre se ve tal cual', await p.locator('.mq-t input').nth(1).inputValue() === 'Roja <b>' && await p.locator('#sheet .mq-t b').count() === 0);
    // 3. Lo ya anotado, a su máquina
    const [gris, roja] = await p.evaluate(() => maquinasTodas().map(m => m.id));
    await p.locator('.mq-ses select').first().selectOption(roja); await p.waitForTimeout(150);
    await p.locator('.mq-ses select').nth(1).selectOption(gris); await p.waitForTimeout(150);
    await p.locator('#sheet [data-click="cerrarModal"]').click(); await p.waitForTimeout(300);
    await ver(A);
    ok('Arriba salen las dos y queda puesta la última que usaste', await card(A).locator('.maqs button').count() === 2 && /Roja/.test(await card(A).locator('.maqs button.on').innerText()));
    let r = await est(A);
    ok('Roja: arranca de sus 125 lb', r.maq === roja && r.ant[0] === 125 && r.w.every(w => w > 100 && w <= 135), r);
    ok('Se ve lo que anotaste esa vez en ella', /«nueva»/.test(await card(A).innerText()));
    await card(A).locator('.maqs button', { hasText: 'Gris' }).click(); await p.waitForTimeout(200);
    r = await est(A);
    ok('Gris: arranca de sus 70 lb y propone subir (70 → 80)', r.maq === gris && r.ant[0] === 70 && r.w[0] === 80 && r.up, r);
    ok('Los récords son de cada máquina', await p.evaluate(n => exDe(n).bestCarga, A) === 70);
    // 4. Paso y ajuste, de la máquina
    await p.evaluate(n => { fijarPaso(n, 5); }, A); await p.waitForTimeout(150);
    r = await est(A);
    ok('El paso que pones es de esa máquina', r.paso === 5 && r.w[0] === 75, r);
    await p.evaluate(n => { editarAjuste(n); }, A); await p.waitForTimeout(150);
    await p.locator(`[id="aj-${A}"]`).fill('Asiento 4'); await card(A).locator('[data-click="guardarAjuste"]').click(); await p.waitForTimeout(150);
    await card(A).locator('.maqs button', { hasText: 'Roja' }).click(); await p.waitForTimeout(150);
    r = await est(A);
    ok('La otra conserva el suyo, sin el ajuste de la primera', r.paso === 10 && !r.ajuste && r.ant[0] === 125, r);
    // 5. Foto de cada una
    await p.evaluate(([id, f]) => { guardarFotoMaq(claveFotoMaq(id), f); pintarEntrenar(); }, [gris, FOTO]);
    ok('La foto sale en su botón, no en la otra', await card(A).locator('.maqs button', { hasText: 'Gris' }).locator('img').count() === 1 && await card(A).locator('.maqs button', { hasText: 'Roja' }).locator('img').count() === 0 && await card(A).locator('.exfoto').count() === 0);
    await card(A).locator('.maqs button', { hasText: 'Gris' }).click(); await p.waitForTimeout(150);
    ok('Con esa puesta, su foto sale en la tarjeta', await card(A).locator('.exfoto').count() === 1);
    // 6. Cambiar con series ya marcadas: se quedan
    await p.evaluate(n => { state[n].sets.forEach((s, i) => { s.ok = i < 2; s.w = 75; s.r = 12; }); cambio(n); }, A);
    await card(A).locator('.maqs button', { hasText: 'Roja' }).click(); await p.waitForTimeout(150);
    ok('Con series marcadas no se pierden: solo cambia la máquina', await p.evaluate(n => state[n].sets.filter(s => s.ok && s.w === 75).length, A) === 2 && (await est(A)).maq === roja);
    await card(A).locator('.maqs button', { hasText: 'Gris' }).click(); await p.waitForTimeout(150);
    await p.evaluate(n => guardar(n), A); await listo(p);
    const g = H.ops.filter(o => o.action === 'saveExercise').pop().args[0];
    ok('Se guarda en cuál fue', g.maq === gris && g.maqN === 'Gris' && g.name === A && g.sets.length === 2, g);
    await p.evaluate(() => actualizar()); await p.waitForTimeout(300);
    ok('Ya guardado: la tarjeta dice la máquina', /Gris · /.test(await card(A).textContent()), await card(A).textContent());
    ok('Una lectura igual no repinta (no borra lo que escribes)', await p.evaluate(async () => { let n = 0; const f = pintarTodo; window.pintarTodo = () => { n++; f(); }; await actualizar(); window.pintarTodo = f; return n; }) === 0, await p.evaluate(async () => { const d = conMaquinas(conEdiciones(await apiGet('data'))), a = JSON.stringify(d), b = JSON.stringify(DATA); let i = 0; while (i < a.length && a[i] === b[i]) i++; return [motorAlDia(), scriptAlDia(), a.slice(i - 120, i + 60), b.slice(i - 20, i + 60)]; }));
    // 7. La misma máquina en otro ejercicio (aductores y abductores)
    await p.evaluate(n => abrirMaquinas(n), B); await p.waitForTimeout(200);
    ok('En otro ejercicio puedes usar las que ya tienes', await p.locator('.mq-otras button').count() === 2);
    await p.locator('.mq-otras button', { hasText: 'Gris' }).click(); await p.waitForTimeout(200); await p.locator('.mq-otras button', { hasText: 'Roja' }).click(); await p.waitForTimeout(200);
    ok('Dice en qué otro ejercicio está', (await p.locator('.mq-f').first().innerText()).includes('también en'));
    await listo(p); await p.waitForTimeout(700); await p.evaluate(() => cerrarModal()); await ver(B); await p.waitForTimeout(200);
    r = await est(B);
    ok('Sin elegir ni historial, pregunta en cuál y muestra lo de siempre', r.maq === '' && r.ant[0] === 125 && /Toca en cuál/.test(await card(B).innerText()), r);
    await card(B).locator('.maqs button', { hasText: 'Gris' }).click(); await p.waitForTimeout(150);
    r = await est(B);
    ok('El peso se sigue aparte en cada ejercicio: aquí es primera vez, sin peso inventado', r.maq === gris && !r.ant.length && r.w.every(w => w === '') && /Primera vez en «Gris»/.test(await card(B).innerText()), r);
    ok('…y la foto sí es la misma', await card(B).locator('.exfoto').count() === 1);
    // 8. Renombrar y quitar
    await p.evaluate(n => abrirMaquinas(n), B); await p.waitForTimeout(200);
    await p.locator('.mq-t input').first().fill('Gris de la entrada'); await p.locator('.mq-t input').first().blur(); await p.waitForTimeout(200);
    ok('El nombre cambia en los dos', await p.evaluate(([a, b]) => [a, b].every(n => maquinasDe(n).some(m => m.n === 'Gris de la entrada')), [A, B]));
    await p.locator('.mq-f').nth(1).locator('.quitar').click(); await p.waitForTimeout(150);
    ok('Quitar pregunta antes', /¿Quitar «Roja <b>»/.test(await p.locator('#sheet').innerText()) && await p.evaluate(n => maquinasDe(n).length, B) === 2);
    await p.locator('#sheet .btn', { hasText: 'Sí, quitarla' }).click(); await p.waitForTimeout(200);
    ok('Se quita solo de ese ejercicio', await p.evaluate(([a, b]) => [maquinasDe(a).length, maquinasDe(b).length], [A, B]).then(x => x[0] === 2 && x[1] === 1));
    await p.evaluate(() => cerrarModal()); await ver(B);
    r = await est(B);
    ok('Con una sola, el ejercicio vuelve a verse como siempre', r.maq === '' && r.ant[0] === 125 && await card(B).locator('.maqs').count() === 0, r);
    await listo(p);
    // 9. Gráfica por máquina
    await p.evaluate(n => { verTab('Progreso'); PTAB = 'Fuerza'; EJ_GRAF = n; }, A);
    ok('Gráfica: todas o de una máquina', await p.evaluate(n => { const e = exDe(n); e.hist = [{ d: '01/12', e1: 100 }, { d: '08/12', e1: 110 }]; const t = String(tarjetaFuerza()); MAQ_GRAF = maquinasDe(n)[0].id; const u = String(tarjetaFuerza()); MAQ_GRAF = maquinasDe(n)[1].id; const v = String(tarjetaFuerza()); MAQ_GRAF = ''; return /Todas/.test(t) && /2 sesiones/.test(u) && /llevas 1 sesión/.test(v); }, A));
    // 10. Se cierra y se abre: todo sigue; y sin máquinas vuelve lo de antes
    await p.reload(); await p.waitForTimeout(1300);
    ok('Al volver a abrir sigue todo', await p.evaluate(n => [maquinasDe(n).length, exDe(n).maq], A).then(x => x[0] === 2 && x[1] === gris));
    const igual = await p.evaluate(n => { const l = copiaMaquinas(); l.forEach(m => { m.ej = m.ej.filter(x => x !== n); }); guardarMaquinas(l); const e = exDe(n); return JSON.stringify([e.unit, e.anterior, e.lastWhen, e.hint, e.sets, e.paso]); }, A);
    ok('Quitarlas deja el ejercicio como estaba', igual === original, igual === original ? '' : [...igual].findIndex((c, i) => c !== original[i]) + ' ' + igual.slice(150, 420) + ' || ' + original.slice(150, 420));
    ok('Sin errores', !errs.length, errs);
    await ctx.close();
  } catch (e) { ok('La prueba de máquinas terminó', false, e.message.split('\n').slice(0, 3)); }
  try {   // Script viejo: no se ofrece algo que la hoja no aceptaría
    const H = hoja('9.2'), { ctx, p } = await abrir(b, H);
    await p.evaluate(n => { GRUPO = 'Legs'; OPEN = n; pintarEntrenar(); menuEjercicio(n); }, H.A);
    ok('Con el script anterior no se ofrece', await p.locator('#sheet .menu button', { hasText: 'Varias máquinas' }).count() === 0);
    await ctx.close();
  } catch (e) { ok('La prueba con script anterior terminó', false, e.message.split('\n')[0]); }
  try {   // Sin hoja: todo en el celular
    const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 } });
    await ctx.addInitScript(([k1, k2]) => {
      if (localStorage.getItem('gym_api')) return;
      localStorage.setItem('gym_api', '"local"'); localStorage.setItem('gym_key', '"local"'); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true');
      localStorage.setItem('gym_local', JSON.stringify({ perfil: { nombre: 'Prueba', sexo: 'h', edad: 30, peso: 80, altura: 175, objetivo: 'musculo', nivel: 'medio', dias: [1, 3, 5], minutos: 60, lugar: 'gym' }, inicio: k1,
        series: [{ uid: 'l1', name: 'Legs: Extensión de cuádriceps', day: k1, ts: Date.parse(k1 + 'T12:00:00'), unit: 'lb', sets: [{ w: 70, r: 12, t: 'T' }], notas: '' }, { uid: 'l2', name: 'Legs: Extensión de cuádriceps', day: k2, ts: Date.parse(k2 + 'T12:00:00'), unit: 'lb', sets: [{ w: 120, r: 10, t: 'T' }], notas: '' }] }));
      localStorage.setItem('gym_cfg_unidad', '"lb"');
    }, [dia(-8), dia(-3)]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'index.html'); await p.waitForTimeout(1300);
    const n = await p.evaluate(() => (DATA.exercises.find(e => /^Extensión de cuádriceps/.test(e.ejercicio) && e.anterior.length) || {}).name);
    ok('Sin hoja: hay ejercicio con historial', !!n, n);
    await p.evaluate(n => { MAQ_EJ = n; guardarMaquinas([{ id: 'x1', n: 'Uno', ej: [n] }, { id: 'x2', n: 'Dos', ej: [n] }]); }, n); await listo(p);
    await p.evaluate(() => actualizar()); await p.waitForTimeout(200);
    await p.evaluate(() => { maquinaDeSesion('l1', 'x1'); maquinaDeSesion('l2', 'x2'); }); await listo(p);
    await p.evaluate(() => actualizar()); await p.waitForTimeout(200);
    const r = await p.evaluate(n => { const a = exDe(n).anterior[0].w; elegirMaquina(n, 'x1'); return [a, exDe(n).anterior[0].w, leerLocal().series.map(s => s.maq)]; }, n);
    ok('Sin hoja funciona igual y queda guardado en el celular', r[0] === 120 && r[1] === 70 && r[2].join() === 'x1,x2', r);
    ok('Sin hoja: sin errores', !errs.length, errs);
    await ctx.close();
  } catch (e) { ok('La prueba sin hoja terminó', false, e.message.split('\n').slice(0, 3)); }
  await b.close();
  console.log(casos.join('\n'));
  process.exit(casos.some(c => c[0] === '✗') ? 1 : 0);
})();
