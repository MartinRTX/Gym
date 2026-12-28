// v12.3: rutina completa y ejercicio en foco, a la vez con cualquier músculo, nada fijo, ejercicio nuevo (fotos + IA o a mano) y registro de un toque.
// La IA de Google está simulada: aquí se revisa qué se le manda y qué hace la app con lo que contesta.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 400) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Aarón', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 3, 4, 5, 6], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
const CLAVE = 'clave-de-mentira-para-la-prueba', FICHA = { maquina: 'Hammer Strength', ejercicio: 'Predicador <b>raro</b>', enCatalogo: '', musculo: 'Bíceps', apoyo: ['Antebrazo', 'inventado'], modalidad: 'Placas', segundos: false, como: 'codos pegados · baja completo', confianza: 'alta' };
async function abrir(b) {
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, hasTouch: true }), G = { pedidos: [], responde: () => [200, 'ok'] };
  await ctx.route(x => x.protocol === 'https:', async r => {   // (con comodines no atrapa direcciones con «:»)
    const q = r.request(); if (!/generativelanguage/.test(q.url())) return r.abort();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-goog-api-key' } });
    G.pedidos.push({ url: q.url(), clave: q.headers()['x-goog-api-key'], cuerpo: JSON.parse(q.postData() || '{}') });
    const [st, x] = G.responde(q.url());
    return r.fulfill({ status: st, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: JSON.stringify(st === 200 ? { candidates: [{ content: { parts: [{ text: typeof x === 'string' ? x : JSON.stringify(x) }] } }] } : x) });
  });
  ctx.setDefaultTimeout(5000);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(500);
  await p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, PERFIL); await p.waitForTimeout(1500);
  await p.evaluate(() => { diaTipo('Pull'); diaSugerida(); }); await p.waitForTimeout(200);
  return { ctx, p, errs, G, V: p.locator('#vEntrenar'), S: p.locator('#sheet'), rut: () => p.evaluate(() => rutinaHoy()) };
}
const subido = async p => { await p.waitForFunction(() => !cola().length); await p.waitForTimeout(80); };   // lo anotado ya quedó en el celular
const foto = async (p, k) => { await p.waitForTimeout(300); if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/f-' + k + '.png' }); };
async function rutina(b) {
  const { ctx, p, errs, V, S, rut } = await abrir(b);
  await p.evaluate(() => diaEmpezar()); let r = await rut(); const total = r.ej.length;
  // Foco: entrar, salir con el botón y con Atrás
  await p.evaluate(() => window.scrollTo(0, 260)); const y = await p.evaluate(() => scrollY);
  await V.locator('.dia-fila.viva .cuerpo').nth(4).click(); await p.waitForTimeout(200);
  ok('En foco: solo el ejercicio', await V.locator('.ex').count() === 1 && !await p.locator('.nav').isVisible() && !await V.locator('.dia-fila').count() && (await rut()).ver === r.ej[3]);
  await V.locator('.foco-top .dia-volver').click(); await p.waitForTimeout(200);
  ok('«Rutina» regresa a la lista completa, donde la dejaste', await V.locator('.dia-fila.viva').count() === total + 1 && await p.locator('.nav').isVisible() && Math.abs(await p.evaluate(() => scrollY) - y) < 3, [y, await p.evaluate(() => scrollY)]);
  await V.locator('.dia-fila.viva .cuerpo').nth(2).click();
  ok('El botón Atrás también', await p.evaluate(() => cerrarLoDeArriba()) && (await rut()).ver === '' && await V.locator('.dia-fila.viva').count() === total + 1);
  // Dejar uno a medias y abrir otro: no se vuelven «a la vez» y no se pierde lo que llevas
  await p.evaluate(() => { const n = rutinaHoy().ej[0]; diaAbrir(n); const s = state[n].sets.find(x => x.t !== 'C'); s.w = 40; s.r = 10; s.ok = true; guardarWip(n); diaSalir(); });
  ok('A medias: la lista dice cuántas series llevas', /1 de \d series/.test(await V.locator('.dia-fila.viva').nth(1).innerText()), await V.locator('.dia-fila.viva').nth(1).innerText());
  await p.evaluate(() => diaAbrir(rutinaHoy().ej[1])); r = await rut();
  ok('Abrir otro no lo junta con el anterior ni borra sus series', r.act.length === 1 && r.ver === r.ej[1] && await p.evaluate(n => state[n].sets.some(s => s.ok), r.ej[0]));
  // A la vez con otro músculo
  await V.locator('.foco-mas').click(); await V.locator('.dia-chips button', { hasText: 'Abdomen' }).click();
  const abd = await p.evaluate(() => [...document.querySelectorAll('#diaLista .dia-fila')].map(x => zonaDe(exDe(JSON.parse(x.getAttribute('data-click-a'))[0]))));
  ok('A la vez: se puede escoger de otra parte del cuerpo', abd.length >= 3, abd); await foto(p, 'abdomen');
  await V.locator('#diaLista .dia-fila').first().click(); await p.waitForTimeout(200); const antes = r; r = await rut();
  ok('Queda en su pestaña y en la rutina, junto al que hacías', r.act.length === 2 && r.ver === r.act[1] && r.ej.length === total + 1 && r.ej.indexOf(r.act[1]) === antes.ej.indexOf(antes.ver) + 1 && await V.locator('.dia-pest [role=tab]').count() === 2, r.act);
  // Registrar con un toque
  await p.evaluate(() => diaSalir()); const uno = r.ej.find(n => !r.act.includes(n) && n !== r.ej[0]);
  await p.evaluate(n => diaHecho(n), uno);
  ok('Un toque sin peso conocido: abre el ejercicio para ponerlo', (await rut()).ver === uno && !await p.evaluate(n => cardDone(n), uno));
  await p.evaluate(n => { diaSalir(); state[n].sets.forEach(s => { s.w = 25; }); diaHecho(n); }, uno); await subido(p);
  const g = await p.evaluate(n => ({ hecho: cardDone(n), n: (leerLocal().series.find(x => x.name === n) || { sets: [] }).sets.length, plan: state[n].sets.length }), uno);
  ok('Un toque con peso: queda guardado completo', g.hecho && g.n === g.plan && (await rut()).ver === '', g);
  await p.locator('#toast', { hasText: 'Deshacer' }).getByText('Deshacer').click(); await subido(p);
  ok('Deshacer lo quita y conserva el peso', await p.evaluate(n => !cardDone(n) && !leerLocal().series.some(x => x.name === n) && state[n].sets.every(s => Number(s.w) === 25 && !s.ok), uno));
  await p.evaluate(n => diaHecho(n), uno); await V.locator('.dia-fila.viva.ok .cuerpo').first().click(); await foto(p, 'hecho');
  ok('Uno hecho se puede corregir o borrar', await V.locator('.mas button', { hasText: 'Corregir' }).isVisible() && await V.locator('.mas button', { hasText: 'Borrar' }).isVisible());
  // Registrar todo de una vez
  await V.locator('.dia-plan', { hasText: 'Registrar todo' }).click(); await p.waitForTimeout(250);
  const filas = await S.locator('.dia-fila.todo').count(); ok('Registrar todo: salen solo los que faltan', filas === (await rut()).ej.length - 1, filas);
  ok('El que llevas a medias sale con su peso', await S.locator('.dia-fila.todo').first().locator('input').first().inputValue() === '40');
  await S.locator('#todoOk').click(); ok('Si falta un peso, lo dice y no guarda nada', await S.locator('.todo.mal').count() >= 1 && await p.evaluate(() => rutinaHoy().ej.filter(cardDone).length) === 1);
  await S.locator('.dia-fila.todo [role=checkbox]').last().click(); const fuera = await p.evaluate(() => TODO_DIA[TODO_DIA.length - 1].n);
  for (let i = 1; i < filas - 1; i++) { const c = S.locator('.dia-fila.todo').nth(i).locator('input'); if (await c.count() === 2) await c.first().fill(String(20 + i)); await c.last().fill('9'); }
  ok('Al escribir el dato se quita la marca roja', await S.locator('.todo.mal.ok').count() === 0); await foto(p, 'todo'); await S.locator('#todoOk').click(); await subido(p);
  const fin = await p.evaluate(f => { const r = rutinaHoy(), l = leerLocal().series, x = (l.find(s => s.name === r.ej[0]) || { sets: [] }).sets; return { hechos: r.ej.filter(cardDone).length, total: r.ej.length, fuera: cardDone(f), primero: x.map(s => [Number(s.w), Number(s.r)]), l: l.length }; }, fuera);
  ok('Se guardan todos menos el que desmarcaste, con lo que escribiste', fin.hechos === fin.total - 1 && !fin.fuera && fin.primero.length >= 3 && fin.primero.some(x => x[0] === 40 && x[1] === 10), fin);
  ok('Rutina: sin errores de página', !errs.length, errs); await ctx.close();
}
async function nadaFijo(b) {
  const { ctx, p, errs, V, rut } = await abrir(b); let r = await rut(); const cuantos = r.ej.length;
  await V.locator('.dia-fila .cuerpo').first().click(); await V.locator('.mas button', { hasText: 'Cambiar' }).click(); await V.locator('.dia-chips button', { hasText: 'Pecho' }).click();
  await V.locator('#diaLista .dia-fila').first().click(); await p.waitForTimeout(200); const de = r.ej[0]; r = await rut(); const a = r.ej[0];
  ok('Cambiar antes de empezar: por cualquiera, en el mismo lugar', a !== de && r.ej.length === cuantos && !r.ej.includes(de), [de, a]);
  await p.locator('#toast').getByText('Siempre').click(); await subido(p);
  ok('«Siempre» lo deja en tu plan', await p.evaluate(() => Object.keys(leerLocal().cambios).length) === 1 && await p.evaluate(([de, a]) => { const l = sugeridaDia('Pull', []); return l.includes(a) && !l.includes(de); }, [de, a]));
  await p.evaluate(() => diaEmpezar()); await V.locator('.dia-h2 .link', { hasText: 'Editar' }).click();
  await V.locator('[aria-label^="Quitar"]').nth(1).click(); ok('Ya empezada, también se quita', (await rut()).ej.length === cuantos - 1);
  await V.locator('.dia-fila .cuerpo').nth(1).click(); const nunca = (await rut()).ej[1]; await V.locator('.mas button', { hasText: 'No volver' }).click(); await p.waitForTimeout(150);
  ok('«No volver a ponerlo» lo saca de hoy y de lo sugerido', !(await rut()).ej.includes(nunca) && await p.evaluate(n => !sugeridaDia('Pull', []).includes(n), nunca), nunca);
  await V.locator('.dia-h2 .link', { hasText: 'Listo' }).click();
  await p.evaluate(() => diaAbrir(rutinaHoy().ej[0])); const foco = (await rut()).ver; await V.locator('[data-click=elegirCambio], [data-click=menuEjercicio]').first().click(); await p.waitForTimeout(200);
  if (!await V.locator('#diaLista').count()) await p.evaluate(n => elegirCambio(n), foco);
  await V.locator('#diaLista .dia-fila').first().click(); await p.waitForTimeout(200); r = await rut();
  ok('Desde el ejercicio en foco se cambia por otro y sigues en foco', r.ver && r.ver !== foco && !r.ej.includes(foco) && await V.locator('.ex').count() === 1, [foco, r.ver]);
  await p.reload(); await p.waitForTimeout(1300);
  ok('Al reabrir, los cambios siguen', await p.evaluate(([de, n]) => !sugeridaDia('Pull', []).includes(de) && !sugeridaDia('Pull', []).includes(n), [de, nunca]));
  ok('Nada fijo: sin errores de página', !errs.length, errs); await ctx.close();
}
async function nuevo(b) {
  const { ctx, p, errs, G, V, S, rut } = await abrir(b);
  const png = Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 400; c.getContext('2d').fillRect(0, 0, 300, 400); return c.toDataURL('image/png').split(',')[1]; }), 'base64');
  const sube = async cual => { const [f] = await Promise.all([p.waitForEvent('filechooser'), S.locator('.nv-foto > button', { hasText: cual }).first().click()]); await f.setFiles({ name: 'f.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(350); };
  await p.evaluate(() => diaElegir()); await p.locator('#diaQ').fill('predicador raro'); await V.locator('.dia-mas').click(); await p.waitForTimeout(250);
  ok('Sin fotos no se puede pedir a la IA', await S.locator('.btn', { hasText: 'IA' }).isDisabled());
  await sube('La máquina'); await sube('La etiqueta'); await foto(p, 'fotos'); ok('Van dos fotos, bien acomodadas', await S.locator('.nv-foto.lista').count() === 2 && await S.locator('.nv-foto').evaluateAll(l => l.every(x => x.getBoundingClientRect().height < 125)));
  // Conectar la IA
  await S.locator('.btn', { hasText: 'Conectar la IA' }).click(); await p.waitForTimeout(200);
  G.responde = () => [400, { error: { message: 'API key not valid.', details: [{ reason: 'API_KEY_INVALID' }] } }];
  await S.locator('#iaClave').fill(CLAVE); await S.locator('#iaOk').click(); await p.waitForTimeout(400);
  ok('Una clave mala no se guarda y lo dice', /no aceptó/.test(await S.locator('#iaMsg').innerText()) && await p.evaluate(() => !LS.get('gym_ia_key', '')) && G.pedidos.length === 1, [await S.locator('#iaMsg').innerText(), G.pedidos.length]);
  G.responde = () => [200, 'ok']; await S.locator('#iaOk').click(); await p.waitForTimeout(400);
  ok('Con la buena regresa a tus fotos', await p.evaluate(k => LS.get('gym_ia_key', '') === k, CLAVE) && await S.locator('.nv-foto.lista').count() === 2);
  ok('La clave va en el encabezado, nunca en la dirección', G.pedidos.every(x => x.clave === CLAVE && !x.url.includes(CLAVE)));
  // Reconocer: un modelo lleno, sigue el otro
  G.pedidos.length = 0; let k = 0; G.responde = () => k++ ? [200, FICHA] : [503, { error: { message: 'overloaded' } }];
  await S.locator('.btn', { hasText: 'Reconocer' }).click(); await p.waitForTimeout(600); const c = G.pedidos[1] && G.pedidos[1].cuerpo.contents[0].parts;
  ok('Manda las dos fotos con su nombre y tu catálogo; si un modelo está lleno usa otro', G.pedidos.length === 2 && c.filter(x => x.inline_data && x.inline_data.data.length > 100).length === 2 && c.some(x => /etiqueta/.test(x.text || '')) && JSON.parse(c[0].text).catalogo.length > 40, G.pedidos.length);
  ok('La ficha sale llena y lo raro no pasa como HTML', await p.locator('#nvNombre').inputValue() === FICHA.ejercicio && await S.locator('.nv-chips .on').allInnerTexts().then(x => x.join() === 'Bíceps,Antebrazo,Máquina de placas,Es la carga') && !await S.locator('b', { hasText: /^raro$/ }).count(), await S.locator('.nv-chips .on').allInnerTexts());
  await p.locator('#nvNombre').fill('Jalón al pecho'); await S.locator('.btn', { hasText: 'Guardar en mis' }).click(); ok('No deja repetir uno que ya tienes', /Ya tienes uno/.test(await p.locator('#nvMal').innerText()));
  await p.locator('#nvNombre').fill('Predicador raro'); await foto(p, 'ficha'); await S.locator('.btn', { hasText: 'Guardar en mis' }).click(); await p.waitForTimeout(400);
  const N = 'Pull: Predicador raro';
  ok('Queda en tu lista, marcado para agregarlo', await p.evaluate(n => DIA.eleg.includes(n) && !!state[n] && !!fotoMaqDe(n), N) && await V.locator('.dia-fila.sel.on').innerText().then(x => /Predicador raro[\s\S]*tuyo/.test(x)), await p.evaluate(() => DIA.eleg)); await foto(p, 'enlista');
  await V.locator('#diaPie2 .btn').click(); await p.evaluate(n => { diaEmpezar(); diaAbrir(n); }, N); await p.waitForTimeout(250); await foto(p, 'nuevo-foco');
  await p.evaluate(n => { state[n].sets.forEach(s => { s.w = 30; s.r = 10; s.ok = true; }); guardar(n); }, N); await p.waitForTimeout(500); await p.reload(); await p.waitForTimeout(1300);
  const tras = await p.evaluate(n => ({ ex: !!exDe(n), hecho: cardDone(n), mus: exDe(n) && exDe(n).musculo, prot: PLAN.MUSCULOS && exDe(n).zonas }), N); ok('Se entrena, se guarda y sigue al reabrir', tras.ex && tras.hecho && tras.mus === 'Bíceps', tras);
  // Ya lo tienes
  await p.evaluate(() => { diaElegir(); abrirNuevo(); }); await p.waitForTimeout(200); await sube('La máquina'); G.responde = () => [200, Object.assign({}, FICHA, { enCatalogo: 'Plancha' })]; await S.locator('.btn', { hasText: 'Reconocer' }).click(); await p.waitForTimeout(500);
  ok('Si ya está en tu catálogo te lo dice', /Ya lo tienes/.test(await S.innerText()) && /Plancha/.test(await S.innerText())); await S.locator('.btn', { hasText: 'Usar este' }).click(); await p.waitForTimeout(200); ok('Y lo usas sin duplicarlo', await p.evaluate(() => DIA.eleg.some(n => /Plancha$/.test(n)) && leerLocal().propios.length === 1));
  // No la reconoce, basura o sin cupo: siempre queda escribirlo a mano
  for (const [t, resp, re] of [['no la reconoce', [200, Object.assign({}, FICHA, { confianza: 'baja' })], /etiqueta/], ['contesta basura', [200, 'hola'], /no entendí/], ['sin cupo', [429, { error: { message: 'quota' } }], /límite/]]) {
    await p.evaluate(() => abrirNuevo()); await p.waitForTimeout(150); await sube('La máquina'); G.responde = () => resp; await S.locator('.btn', { hasText: 'Reconocer' }).click(); await p.waitForTimeout(600);
    ok('Si la IA ' + t + ', lo explica y puedes seguir a mano', re.test(await S.locator('.nv-error').innerText()) && await S.locator('.btn', { hasText: 'Escribirlo yo' }).isVisible(), await S.locator('.nv-error').innerText());
  }
  // A mano, para hacerlo a la vez
  await p.evaluate(() => { cerrarModal(); irPaso('entrenar'); diaAbrir(rutinaHoy().ej.find(n => !cardDone(n))); diaOtro(); abrirNuevo(); }); await S.locator('.btn', { hasText: 'Escribirlo yo' }).click(); await S.locator('.btn', { hasText: 'Guardar en mis' }).click();
  ok('A mano: pide lo que falta', /nombre/.test(await p.locator('#nvMal').innerText()));
  await p.locator('#nvNombre').fill('Rueda abdominal de mi gym'); await S.locator('.nv-chips button', { hasText: /^Abdomen$/ }).click(); await S.locator('.nv-chips button', { hasText: 'Sin peso' }).click(); await S.locator('.btn', { hasText: 'Guardar en mis' }).click(); await p.waitForTimeout(400); const r = await rut();
  ok('A mano: queda en la segunda pestaña', r.act.length === 2 && /Rueda abdominal de mi gym$/.test(r.ver) && await p.evaluate(n => exDe(n).sinPeso, r.ver), r.act);
  await p.evaluate(n => { diaSalir(); quitarPropio(n); }, N); await p.waitForTimeout(200); ok('Uno tuyo se puede quitar sin borrar lo que hiciste', await p.evaluate(n => !exDe(n) && leerLocal().series.some(s => s.name === n), N));
  // La clave no sale en el respaldo
  const [d] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => descargarRespaldo())]); const txt = require('fs').readFileSync(await d.path(), 'utf8');
  ok('La clave no sale en el respaldo, y lo tuyo sí', !txt.includes(CLAVE) && txt.includes('Predicador raro'));
  await p.evaluate(() => { abrirAjustes(); }); await p.waitForTimeout(200); await S.locator('[data-click=abrirIA]').click(); await S.locator('.nv-quitar').click(); ok('Se desconecta desde Ajustes', await p.evaluate(() => !LS.get('gym_ia_key', '')) && await S.locator('.nv-pasos').isVisible());
  ok('Ejercicio nuevo: sin errores de página', !errs.length, errs); await ctx.close();
}
// Con hoja: la IA y el catálogo son los del script (una sola foto: van juntas)
async function conHoja(b) {
  const D = Object.assign(JSON.parse(JSON.stringify(require('./datos.js'))), { ia: true }), ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, serviceWorkers: 'block' }), llego = []; ctx.setDefaultTimeout(5000);
  await ctx.addInitScript(d => { if (location.protocol === 'about:') return; localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"'); localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true'); }, D);
  await ctx.route(x => x.protocol === 'https:', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (!/script\.google/.test(r.request().url())) return r.abort(); llego.push(x);
    if (x.action === 'nuevoEjercicio') { const o = x.args[0], e = D.exercises.find(y => y.group === 'Pull' && !/^Otro/.test(y.ejercicio)); D.exercises.push(Object.assign({}, e, { name: 'Pull: ' + o.ejercicio, ejercicio: o.ejercicio, musculo: 'Bíceps', zonas: [{ z: 'Bíceps', w: 1 }], anterior: [], hist: [], bloque: '', done: false, uid: '', hoySets: [] })); }
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? D : x.action === 'maquinaIA' ? { maquina: 'Life Fitness', ejercicio: 'Predicador de prueba', enCatalogo: '', grupo: 'Pull', musculo: 'Bíceps', zonas: 'Bíceps:1, Antebrazo:0.5', modalidad: 'Placas', anotar: 'placa', series: 3, min: 8, max: 12, como: 'codos pegados', confianza: 'alta' } : [] }) }); });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE); await p.waitForTimeout(1300);
  await p.evaluate(() => { setAjuste('flujoDia', true); diaTipo('Pull'); diaSugerida(); diaElegir(); abrirNuevo(); ['maquina', 'etiqueta'].forEach(k => { const cv = document.createElement('canvas'); cv.width = 300; cv.height = 400; cv.getContext('2d').fillRect(0, 0, 300, 400); NUEVO.fotos[k] = { cv, b64: cv.toDataURL('image/jpeg').split(',')[1], chica: cv.toDataURL('image/jpeg') }; }); pintarNuevo(); });
  await p.locator('#sheet .btn', { hasText: 'Reconocer' }).click(); await p.waitForTimeout(500); const m = llego.find(x => x.action === 'maquinaIA');
  ok('Con hoja: las fotos van juntas a tu script, con una nota', m && m.args[0].length > 100 && /2 fotos/.test(m.args[2].nota) && m.args[2].nota.length <= 200 && await p.locator('#nvNombre').inputValue() === 'Predicador de prueba', m && m.args[2].nota);
  await p.locator('#sheet .btn', { hasText: 'Guardar en mis' }).click(); await p.waitForTimeout(900); const g = llego.find(x => x.action === 'nuevoEjercicio');
  ok('Con hoja: se guarda en tu catálogo con sus series y zonas', g && g.args[0].grupo === 'Pull' && g.args[0].series > 0 && /Bíceps:1/.test(g.args[0].zonas) && g.args[0].modalidad === 'Placas' && await p.evaluate(() => DIA.eleg.includes('Pull: Predicador de prueba')), g && g.args[0]);
  ok('Con hoja: sin errores de página', !errs.length, errs); await ctx.close();
}
(async () => {
  const b = await chromium.launch(), solo = f => f(b).catch(e => ok(f.name + ': se detuvo', false, String(e.stack || e).slice(0, 380)));
  await Promise.all([rutina, nadaFijo, nuevo, conHoja].map(solo));
  await b.close(); console.log(casos.join('\n'));
})();
