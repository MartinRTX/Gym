// v13.9: cuántos ejercicios lleva la rutina, compartir una rutina por link, animaciones hechas por la IA y el descanso en la barra de notificaciones.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const path = require('path'), IMG = path.join(__dirname, '..', '..', 'icon-512.png');
const FOTOS = process.env.FOTOS || '', TEMA = process.env.TEMA === 'dark' ? 'dark' : 'light';
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 1800) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Aarón', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 3, 4, 5, 6], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
const errs = [];
async function telefono(b, o) {
  o = o || {};
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, hasTouch: true, colorScheme: TEMA, userAgent: o.ua, permissions: ['clipboard-read', 'clipboard-write'] }), C = { pedidos: [], responde: () => [200, 'ok'], hoja: [] };
  await ctx.route(x => x.protocol === 'https:', async r => {
    const q = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
    if (/script\.google/.test(q.url())) { const c = JSON.parse(q.postData() || '{}'); C.hoja.push(c); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: o.hoja(c) }) }); }
    if (!/generativelanguage/.test(q.url())) return r.abort();
    if (q.method() === 'GET') return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"models":[]}' });
    const c = JSON.parse(q.postData()); C.pedidos.push(c);
    const [st, x] = C.responde(c), body = st === 200 ? { candidates: [{ content: { parts: [{ text: typeof x === 'string' ? x : JSON.stringify(x) }] } }] } : { error: { code: st, message: x } };
    return r.fulfill({ status: st, headers: cors, contentType: 'application/json', body: JSON.stringify(body) }).catch(() => {});
  });
  if (o.apk) await ctx.addInitScript(viejo => {
    window.LLAMADAS = []; window.OYE = {}; window.PERMISO = true;
    window.Capacitor = { isNativePlatform: () => true, addListener: (q, ev, fn) => { OYE[q + '.' + ev] = fn; return {}; }, nativePromise: (q, m, a) => { LLAMADAS.push({ m: q + '.' + m, a: a });
      if (q === 'GymNativo' && ['temporizador', 'compartir', 'quitarTemporizador', 'estadoTemporizador'].includes(m)) { if (viejo) return Promise.reject(new Error('no existe')); return Promise.resolve(m === 'estadoTemporizador' ? window.ESTADO || { fin: 0, omitido: false } : { ok: m === 'temporizador' ? PERMISO : true }); }
      if (m === 'requestPermissions') PERMISO = true;
      return Promise.resolve({}); } };
  }, o.apk === 'viejo');
  if (o.datos) await ctx.addInitScript(d => { if (localStorage.getItem('gym_api')) return; const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('gym_api', 'https://script.google.com/macros/s/MOCK/exec'); s('gym_key', 'demo'); s('gym_bienvenida', true); s('gym_tour', true); s('gym_data', d); }, o.datos);
  ctx.setDefaultTimeout(6000);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html' + (o.hash || '')); await p.waitForTimeout(700);
  if (!o.datos && !o.sinPerfil) { await p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, PERFIL); await p.waitForTimeout(1200); }
  return { ctx, p, C, S: p.locator('#sheet'), V: p.locator('#vEntrenar'), foto: async (n, full) => { if (FOTOS) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(FOTOS, n + '-' + TEMA + '.png'), fullPage: !!full }); } }, hasta: fn => p.waitForFunction(fn, null, { timeout: 7000 }).then(() => true, () => false) };
}
(async () => {
  const b = await chromium.launch();
  try {
    const A = await telefono(b), { p, S, V, foto, hasta } = A;
    /* ----- Cuántos ejercicios ----- */
    await p.evaluate(() => { diaTipo('Push'); diaSugerida(); }); await p.waitForTimeout(300);
    const r0 = await p.evaluate(() => rutinaHoy().ej), n = r0.length, mas = V.locator('.dia-cuantos button').last(), menos = V.locator('.dia-cuantos button').first();
    ok('La sugerida trae ejercicios y se puede cambiar cuántos', n >= 4 && await V.locator('.dia-cuantos').isVisible(), n);
    await mas.click(); await mas.click(); await mas.click(); await p.waitForTimeout(200);
    const r1 = await p.evaluate(() => ({ ej: rutinaHoy().ej, meta: rutinaHoy().meta, propios: rutinaHoy().ej.map(x => (exDe(x) || {}).ejercicio) }));
    ok('Subir a tres más: se agregan tres distintos y los primeros no cambian', r1.ej.length === n + 3 && r1.meta === n + 3 && new Set(r1.ej).size === n + 3 && r0.every((x, i) => r1.ej[i] === x), r1.propios); await foto('co1-cuantos', true);
    await menos.click(); await p.waitForTimeout(150); await mas.click(); await p.waitForTimeout(150);
    ok('Quitar uno y volver a subir regresa el mismo', JSON.stringify(await p.evaluate(() => rutinaHoy().ej)) === JSON.stringify(r1.ej));
    for (let i = 0; i < 14 && await mas.isEnabled(); i++) await mas.click();
    ok('Tiene tope', await p.evaluate(() => rutinaHoy().ej.length <= 12) && await mas.isDisabled(), await p.evaluate(() => rutinaHoy().ej.length));
    for (let i = 0; i < 14 && await menos.isEnabled(); i++) await menos.click();
    ok('Y mínimo uno', await p.evaluate(() => rutinaHoy().ej.length) === 1);
    for (let i = 0; i < 4; i++) await mas.click();

    /* ----- Animación con IA: un ejercicio propio ----- */
    const nombre = await p.evaluate(async () => crearEjercicio({ nombre: 'Jalón raro de mi gym', musculo: 'Espalda ancha', modalidad: 'Placas', seg: false, ayuda: false, apoyo: [], como: 'Sentado, jalo la barra hacia el pecho' }).catch(e => 'ERR ' + e.message));
    ok('Ejercicio propio creado', await p.evaluate(n => !!exDe(n), nombre), nombre);
    await p.evaluate(n => { const e = exDe(n); e.sinAnim = true; LS.set('gym_data', DATA); LS.set('gym_ia_key', 'clave-de-gemini-de-mentira-0123456789'); DATA.ia = true; const r = rutinaHoy(); r.ej.push(n); r.meta = r.ej.length; guardarRutina(r); pintarEntrenar(); verTecnica(n); }, nombre); await p.waitForTimeout(300);
    ok('Sin animación: la técnica ofrece crearla', await S.locator('.an-crear').isVisible());
    await S.locator('.an-crear').click(); await p.waitForTimeout(300); await foto('co2-anim', true);
    A.C.responde = () => [200, { duda: '¿La barra baja al pecho o detrás de la nuca?' }];
    await S.locator('.btn', { hasText: 'Crear animación' }).click();
    ok('Si le falta información, pregunta', await hasta(() => !!document.querySelector('.an-duda')) && /nuca/.test(await S.locator('.an-duda').innerText())); await foto('co3-duda', true);
    const MOV = { vista: 'lado', ini: { torso: 5, cadera: 90, rodilla: 90, hombro: 165, codo: 5 }, fin: { torso: -10, cadera: 90, rodilla: 90, hombro: 60, codo: 110 }, fijo: 'cadera', apoyo: 'asiento', carga: 'manos', polea: 'arriba', sube: 'Jala con los codos', baja: 'Sube despacio', ' ini': '<img src=x>' };
    A.C.responde = () => [200, MOV];
    await p.locator('#anAyuda').fill('Baja al pecho'); await S.locator('.nv-origen button', { hasText: 'galería' }).click();
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), S.locator('.nv-foto button').first().click()]); await fc.setFiles(IMG); await hasta(() => !!AN.fotos.ini);
    await S.locator('.btn', { hasText: 'Crear animación' }).click();
    ok('Con la ayuda, la arma y la enseña moviéndose', await hasta(() => !!document.querySelector('#anVer svg')) && await S.locator('.btn', { hasText: 'Usar esta' }).isVisible());
    const u = JSON.stringify(A.C.pedidos[A.C.pedidos.length - 1]);
    ok('Le manda el ejercicio, tu respuesta, lo que preguntó y la foto', /Jalón raro/.test(u) && /Baja al pecho/.test(u) && /nuca/.test(u) && /image\/jpeg/.test(u)); await p.waitForTimeout(700); await foto('co4-lista', true);
    ok('Corregir pide decir qué está mal', await p.locator('#anCorrige').isDisabled());
    A.C.responde = () => [200, Object.assign({}, MOV, { polea: 'media' })];
    await p.locator('#anAyuda').fill('La polea está a media altura'); await p.locator('#anCorrige').click(); await hasta(() => AN && AN.mov && AN.mov.polea === 'media');
    const u2 = JSON.stringify(A.C.pedidos[A.C.pedidos.length - 1]); ok('La corrección lleva la versión anterior', /anterior/.test(u2) && /corregir/.test(u2) && await p.evaluate(() => AN.mov.polea === 'media'));
    A.C.responde = () => [200, { vista: 'lado', ini: { torso: 'x' }, fin: 5 }]; await p.locator('#anAyuda').fill('otra cosa'); await p.locator('#anCorrige').click(); await hasta(() => !AN.leyendo);
    ok('Una respuesta mala no borra la que ya tenías', await p.evaluate(() => !!AN.mov && !!AN.error)); 
    await S.locator('.btn', { hasText: 'Usar esta' }).click(); await p.waitForTimeout(300);
    ok('Queda guardada y sale en la técnica', await p.evaluate(n => { verTecnica(n); return !!movDe(exDe(n)) && !!document.querySelector('#sheet .anim-ej'); }, nombre) && await S.locator('.an-link').isVisible());
    ok('Va en el respaldo', await p.evaluate(() => { const t = typeof SIN_COPIA !== 'undefined' && SIN_COPIA; return !(t && t.has && t.has('gym_anim_ej')); }));
    await p.evaluate(() => cerrarModal()); await p.waitForTimeout(250);

    /* ----- Compartir ----- */
    await V.locator('.co-btn').click(); await p.waitForTimeout(300); await foto('co5-compartir');
    ok('Avisa que no van tus pesos', /No van tus pesos/.test(await S.innerText()));
    await S.locator('.btn', { hasText: 'Copiar link' }).click(); await p.waitForTimeout(200);
    const link = await p.evaluate(() => navigator.clipboard.readText()), manda = await p.evaluate(() => rutinaHoy().ej.map(n => exDe(n).ejercicio));
    ok('Copia un link de esta página', link.startsWith(BASE) && /#rutina=z/.test(link) && link.length < 1500, link.length);
    ok('Sin datos personales', !/Aar|84|clave/.test(JSON.stringify(await p.evaluate(l => leerRutina(l), link))));
    await p.evaluate(() => { cerrarModal(); diaEmpezar(); }); await p.waitForTimeout(300);
    ok('También con la rutina ya empezada', await V.locator('.co-links button', { hasText: 'Compartir' }).isVisible()); await foto('co6-empezada', true);

    /* ----- Recibir: otro teléfono, ya configurado ----- */
    const B = await telefono(b, { ua: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36' });
    await B.p.evaluate(() => { diaTipo('Legs'); diaSugerida(); }); const deB = await B.p.evaluate(() => rutinaHoy().ej);
    await B.p.evaluate(l => { location.hash = l.slice(l.indexOf('#')); }, link); await B.hasta(() => document.querySelector('#modal').classList.contains('show')); await B.p.waitForTimeout(300); await B.foto('co7-recibir', true);
    ok('Al abrir el link sale la rutina, y dice qué ejercicio es nuevo', /Te compartieron/.test(await B.S.innerText()) && await B.S.locator('.co-lista .dia-fila').count() === manda.length && await B.S.locator('.co-lista .dia-fila', { hasText: 'Nuevo' }).count() === 1);
    ok('En el navegador del teléfono ofrece abrirla en la app', /^gymmb:\/\/rutina\/z/.test(await B.S.locator('.co-app').getAttribute('href')));
    ok('El link se limpia de la dirección', await B.p.evaluate(() => location.hash === ''));
    ok('Todavía no cambia nada', JSON.stringify(await B.p.evaluate(() => rutinaHoy().ej)) === JSON.stringify(deB));
    await B.S.locator('.btn', { hasText: 'Guardarla' }).click(); await B.p.waitForTimeout(250); await B.p.evaluate(() => { diaQuitarRutina(); }); await B.p.waitForTimeout(300);
    ok('Guardada: sale en Entrenar', await B.V.locator('.co-fila').count() === 1); await B.foto('co8-guardada', true);
    await B.V.locator('.co-fila').click(); await B.p.waitForTimeout(400); await B.S.locator('.btn', { hasText: 'Usarla hoy' }).click(); await B.p.waitForTimeout(600);
    const rb = await B.p.evaluate(() => ({ ej: rutinaHoy().ej.map(n => exDe(n).ejercicio), nuevo: DATA.exercises.find(e => e.ejercicio === 'Jalón raro de mi gym'), mov: !!movDe(DATA.exercises.find(e => e.ejercicio === 'Jalón raro de mi gym')), propios: leerLocal().propios.length }));
    ok('Usarla hoy: los mismos ejercicios, en orden', JSON.stringify(rb.ej) === JSON.stringify(manda), rb.ej);
    ok('El que no tenía se creó, con su ficha y su animación', !!rb.nuevo && rb.nuevo.modalidad === 'Placas' && /Sentado, jalo/.test(rb.nuevo.tecnica) && rb.mov && rb.propios === 1); await B.foto('co9-usada', true);
    await B.p.evaluate(l => recibirRutina('Mira esta rutina ' + l + ' está buena'), link); await B.p.waitForTimeout(400); await B.S.locator('.btn', { hasText: 'Usarla hoy' }).click(); await B.p.waitForTimeout(400);
    ok('Usarla otra vez no duplica el ejercicio (y sirve el mensaje entero)', await B.p.evaluate(() => leerLocal().propios.length) === 1);
    await B.p.reload(); await B.p.waitForTimeout(900); ok('Sigue ahí al recargar', await B.p.evaluate(() => !!exDe(rutinaHoy().ej[rutinaHoy().ej.length - 1])));

    /* ----- Links malos o mañosos ----- */
    const malos = await B.p.evaluate(async () => {
      const u = o => '#rutina=j' + aB64(new TextEncoder().encode(typeof o === 'string' ? o : JSON.stringify(o))), sal = [];
      for (const t of ['hola', '#rutina=zAAAAAAAAAAAA', u('{no'), u({ v: 1, e: [] }), u({ v: 1, e: 'x' })]) sal.push(await leerRutina(t).then(() => 'pasó', () => 'no'));
      const bomba = '#rutina=z' + aB64(await porFlujo(new Uint8Array(20e6), new CompressionStream('deflate-raw'), 1e6)); sal.push(await leerRutina(bomba).then(() => 'pasó', () => 'no'));
      const r = await leerRutina(u({ v: 1, n: '<img src=x onerror=alert(1)>', t: 'constructor', e: [{ n: '<b>Hola</b>', m: '__proto__', e: 'Placas' }, { n: 'Mio', m: 'Pecho', e: 'Placas', p: ['x', 5], c: 'a'.repeat(900), v: { vista: 'lado', ini: 1 } }].concat(Array.from({ length: 40 }, (x, i) => 'Ejercicio ' + i)) }));
      RECIBE = { r: r, creando: false, error: '' }; pintarRecibe();
      return { sal, n: r.ej.length, tipo: r.tipo, sinFicha: !r.ej[0].ficha, como: r.ej[1].ficha.como.length, apoyo: r.ej[1].ficha.apoyo.length, mov: r.ej[1].mov, img: document.querySelectorAll('#sheet img').length };
    });
    ok('Links rotos, vacíos o gigantes: no pasan', malos.sal.every(x => x === 'no'), malos.sal);
    ok('Lo raro se limpia', malos.n === 15 && malos.tipo === 'Full' && malos.sinFicha && malos.como === 220 && malos.apoyo === 0 && !malos.mov && malos.img === 0, malos);

    /* ----- Sin configurar todavía ----- */
    const N = await telefono(b, { sinPerfil: true, hash: link.slice(link.indexOf('#')) }); await N.p.waitForTimeout(500); await N.foto('co10-sin-perfil', true);
    ok('Antes de configurar: la enseña encima y pide terminar', /Termina tu configuración/.test(await N.S.innerText()) && await N.S.locator('.btn', { hasText: 'Seguir' }).evaluate(e => { const r = e.getBoundingClientRect(); e.scrollIntoView(); const q = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)) || !r; }));
    await N.S.locator('.btn', { hasText: 'Seguir' }).click(); await N.p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, PERFIL); await N.p.waitForTimeout(2200);
    ok('Al terminar tu configuración, ahí está', /Te compartieron/.test(await N.S.innerText()) && await N.S.locator('.btn', { hasText: 'Usarla hoy' }).isVisible());

    /* ----- Con hoja: el ejercicio nuevo se agrega a la hoja, y la animación la contesta el script ----- */
    const D = JSON.parse(JSON.stringify(require('./datos.js'))); D.scriptVersion = '9.4'; D.motorFirma = require('../../motor.js').firmaProgresion(); D.ia = true;
    const H = await telefono(b, { datos: D, hash: link.slice(link.indexOf('#')), hoja: c => {
      if (c.action === 'nuevoEjercicio') { const x = c.args[0]; D.exercises.push(Object.assign({}, D.exercises[0], { name: x.grupo + ': ' + x.ejercicio, group: x.grupo, ejercicio: x.ejercicio, modalidad: x.modalidad, tecnica: x.como, sinAnim: true, musculo: x.musculo, sets: [], anterior: [], uid: '', done: false })); return 'ok'; }
      if (c.action === 'chat') return { texto: '```json\n' + JSON.stringify(MOV) + '\n```\nMEMORIA: nada' };
      return c.action === 'data' ? D : c.action === 'batch' ? c.args[0].map(o => ({ id: o.id, ok: true })) : [];
    } });
    await H.p.waitForTimeout(900); await H.S.locator('.btn', { hasText: 'Usarla hoy' }).click(); await H.p.waitForTimeout(2500);
    ok('Con hoja: agrega los que faltan en tu hoja', H.C.hoja.some(c => c.action === 'nuevoEjercicio' && c.args[0].ejercicio === 'Jalón raro de mi gym') && await H.p.evaluate(() => !!rutinaHoy() && rutinaHoy().ej.some(n => /Jalón raro/.test(n))), H.C.hoja.filter(c => c.action === 'nuevoEjercicio').length);
    await H.p.evaluate(() => { const n = rutinaHoy().ej.find(n => /Jalón raro/.test(n)); crearAnimacion(n); }); await H.p.waitForTimeout(300);
    ok('Con hoja y sin clave propia no pide fotos', await H.S.locator('.nv-foto').count() === 0);
    await H.S.locator('.btn', { hasText: /Crear animación/ }).click(); ok('La crea con tu script', await H.hasta(() => !!AN && !!AN.mov));

    /* ----- El descanso en la barra ----- */
    const T = await telefono(b, { apk: 'nuevo' }), q = T.p, llam = m => q.evaluate(m => LLAMADAS.filter(x => x.m === m), m);
    await q.evaluate(() => { diaTipo('Push'); diaSugerida(); diaEmpezar(); ULT_SERIE = rutinaHoy().ej[0]; PERMISO = false; LLAMADAS.length = 0; iniciarRest(90); }); await q.waitForTimeout(300);
    let t = await llam('GymNativo.temporizador');
    ok('Sin permiso, lo pide y vuelve a ponerlo', t.length === 2 && (await llam('LocalNotifications.requestPermissions')).length === 1);
    ok('Manda la hora en que termina y lo que toca', Math.abs(t[1].a.fin - Date.now() - 90000) < 3000 && t[1].a.texto.length > 5 && t[1].a.avisar === true, t[1].a);
    ok('El aviso del final lo da el temporizador (no sale dos veces)', (await llam('LocalNotifications.schedule')).length === 0);
    await q.evaluate(() => sumarRest(30)); await q.waitForTimeout(150); t = await llam('GymNativo.temporizador'); ok('+30 s en la app cambia el de la barra', t.length === 3 && t[2].a.fin - t[1].a.fin === 30000);
    await q.evaluate(() => { const r = LS.get('gym_rest'); OYE['GymNativo.temporizador']({ fin: r.end + 30000, omitido: false }); }); ok('+30 s en la barra cambia el de la app', await q.evaluate(f => LS.get('gym_rest').end === f + 30000, t[2].a.fin));
    await q.evaluate(() => { window.ESTADO = { fin: 0, omitido: true }; revisarRestNativo(); }); await q.waitForTimeout(150); ok('Omitir en la barra lo quita de la app', await q.evaluate(() => !LS.get('gym_rest', null)));
    await q.evaluate(() => { window.ESTADO = null; iniciarRest(60); detenerRest(); }); ok('Omitir en la app lo quita de la barra', (await llam('GymNativo.quitarTemporizador')).length >= 1);
    await q.evaluate(() => { LLAMADAS.length = 0; compartirRutina(); }); await q.waitForTimeout(400); await T.S.locator('.btn', { hasText: 'Compartir' }).first().click(); await q.waitForTimeout(200);
    const c = await llam('GymNativo.compartir'); ok('Compartir abre el menú de Android con el link', c.length === 1 && /#rutina=/.test(c[0].a.texto));
    await q.evaluate(async l => { cerrarModal(); abrirAccion('gymmb://rutina/' + l.split('#rutina=')[1]); }, link); await q.waitForTimeout(500); ok('El APK abre la rutina que llega', /Te compartieron/.test(await T.S.innerText()) && await T.S.locator('.co-app').count() === 0);
    const X = await telefono(b, { apk: 'viejo' }); await X.p.evaluate(() => { diaTipo('Push'); diaSugerida(); diaEmpezar(); LLAMADAS.length = 0; iniciarRest(90); }); await X.p.waitForTimeout(300);
    ok('Con el APK anterior sigue el aviso de siempre', await X.p.evaluate(() => LLAMADAS.filter(x => x.m === 'LocalNotifications.schedule').length) === 1);
    ok('Sin errores', !errs.length, errs);
  } catch (e) { ok('Sin tropiezos', false, String(e && e.stack || e).slice(0, 1600)); }
  console.log(casos.join('\n')); await b.close(); process.exit(casos.some(c => c.startsWith('✗')) ? 1 : 0);
})();
