// v13.1: ejercicios. 250 más en el catálogo, describir uno nuevo, peso que ayuda (asistido), más músculos y editar los que ya tienes.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const path = require('path'), IMG = path.join(__dirname, '..', '..', 'icon-512.png');
const FOTOS = process.env.FOTOS || '', TEMA = process.env.TEMA || 'light';
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 300) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Aarón', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 3, 4, 5, 6], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, hasTouch: true, colorScheme: TEMA });
  const C = { pedidos: [], responde: () => [200, 'ok'], tarda: 0 };
  await ctx.route(x => x.protocol === 'https:', async r => {
    const q = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
    if (!/generativelanguage/.test(q.url())) return r.abort();
    if (q.method() === 'GET') return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"models":[]}' });
    const c = JSON.parse(q.postData()), m = /models\/([^:]+)/.exec(q.url())[1]; C.pedidos.push({ m, c });
    const [st, x] = C.responde(c, m), t = C.tarda; if (t) await new Promise(z => setTimeout(z, t));
    const body = st === 200 ? { candidates: [{ content: { parts: [{ text: typeof x === 'string' ? x : JSON.stringify(x) }] } }] } : { error: { code: st, message: x } };
    return r.fulfill({ status: st, headers: cors, contentType: 'application/json', body: JSON.stringify(body) }).catch(() => {});
  });
  ctx.setDefaultTimeout(6000);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const foto = async (n, full) => { if (FOTOS) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(FOTOS, n + '-' + TEMA + '.png'), fullPage: !!full }); } };
  const hasta = (fn, ms) => p.waitForFunction(fn, null, { timeout: ms || 6000 }).then(() => true, () => false);
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(500);
  await p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, PERFIL); await p.waitForTimeout(1200);
  const S = p.locator('#sheet'), V = p.locator('#vEntrenar'), chip = t => S.locator('.nv-chips button', { hasText: t });
  // 250 más
  ok('Hay 250 ejercicios más', await p.evaluate(() => PLAN.CATALOGO.filter(e => e.mas).length === 250 && DATA.exercises.length > 300), await p.evaluate(() => DATA.exercises.length));
  await V.locator('.dia-op', { hasText: 'Pecho' }).first().click(); await p.waitForTimeout(200); await V.locator('.dia-atajo.pri').click(); await p.waitForTimeout(300);
  await p.evaluate(() => diaElegir()); await p.locator('#diaQ').fill('sentadilla'); await p.waitForTimeout(250);
  ok('El buscador los encuentra', await V.locator('#diaLista .dia-fila').count() >= 8, await V.locator('#diaLista .dia-fila b').allInnerTexts()); await foto('ej1-buscar');
  // Uno nuevo, solo con la descripción y sin IA
  await p.locator('#diaQ').fill(''); await p.evaluate(() => abrirNuevo()); await p.waitForTimeout(250);
  ok('Sin foto ni texto no deja reconocer', await p.locator('#nvIr').isDisabled());
  await p.locator('#nvDesc').fill('Fondos raros de mi gym, máquina asistida: el peso me ayuda a subir. Trabaja tríceps y pecho'); ok('Con la descripción ya se puede', await p.locator('#nvIr').isEnabled()); await foto('ej2-describir');
  await S.locator('.btn', { hasText: 'Escribirlo yo' }).click(); await p.waitForTimeout(250);
  let f = await p.evaluate(() => NUEVO.f);
  ok('Sin IA, la ficha se llena con lo que escribiste', /^Fondos raros de mi gym$/.test(f.nombre) && f.musculo === 'Tríceps' && f.ayuda === true && f.modalidad === 'Placas' && f.apoyo.join() === 'Pecho medio', f);
  ok('Hay más músculos para elegir', await S.locator('.nv-campo', { hasText: 'Qué músculo trabaja más' }).locator('.nv-chips button').count() >= 38); await foto('ej3-ficha', true);
  await S.locator('.btn', { hasText: 'Guardar en mis' }).click(); await p.waitForTimeout(500);
  const nuevo = await p.evaluate(() => DATA.exercises.find(e => e.ejercicio === 'Fondos raros de mi gym'));
  ok('Queda como asistido: progresar es quitarle peso', !!nuevo && nuevo.inc < 0 && /asistencia/i.test(nuevo.howTo), nuevo && [nuevo.inc, nuevo.howTo]);
  // Con IA y sin foto
  await p.evaluate(() => { LS.set('gym_ia_key', 'clave-de-gemini-de-mentira-0123456789'); DATA.ia = true; });
  C.responde = () => [200, { maquina: '', ejercicio: 'Jalón raro sentado', enCatalogo: '', musculo: 'Espalda ancha', apoyo: ['Bíceps'], modalidad: 'Polea', segundos: false, ayuda: false, como: 'codos abajo', confianza: 'media' }];
  await p.evaluate(() => { cerrarModal(); abrirNuevo(); }); await p.locator('#nvDesc').fill('jalar una barra sentado, espalda'); await p.locator('#nvIr').click();
  await hasta(() => NUEVO && NUEVO.paso === 'ficha'); const ped = JSON.stringify(C.pedidos[C.pedidos.length - 1] || {});
  ok('Con pura descripción también lo reconoce la IA', ped.includes('jalar una barra sentado') && await p.locator('#nvNombre').inputValue() === 'Jalón raro sentado'); await p.evaluate(() => cerrarModal());
  // Editar uno tuyo ya registrado: era carga, ayuda, y cambia de nombre
  const viejo = nuevo.name; await p.evaluate(n => { const b = leerLocal(); const d = new Date(Date.now() - 3 * 864e5); b.series.push({ uid: 'x1', name: n, day: claveDia(d), ts: d.getTime(), unit: b.unidad || 'lb', sets: [{ w: 40, r: 10 }, { w: 40, r: 9 }], rpe: null, notas: '' }); guardarLocal(b); }, viejo);
  await p.evaluate(n => editarEjercicio(n), viejo); await p.waitForTimeout(250);
  ok('Al editar sale marcado que el peso ayuda', await chip('Me ayuda').getAttribute('aria-pressed') === 'true'); await foto('ej4-editar');
  await chip('Es la carga').click(); await p.locator('#nvNombre').fill('Fondos de mi gym'); await S.locator('.btn', { hasText: 'Guardar cambios' }).click(); await p.waitForTimeout(500);
  const e2 = await p.evaluate(() => DATA.exercises.find(e => e.ejercicio === 'Fondos de mi gym'));
  ok('Se cambia si el peso ayuda o es la carga, y el nombre', !!e2 && e2.inc > 0 && !/asistencia/i.test(e2.howTo) && !await p.evaluate(() => DATA.exercises.some(e => e.ejercicio === 'Fondos raros de mi gym')), e2 && [e2.inc, e2.howTo]);
  ok('Lo ya registrado se va con el nombre nuevo', await p.evaluate(([v, n]) => { const s = leerLocal().series; return !s.some(x => x.name === v) && s.some(x => x.name === n); }, [viejo, e2 && e2.name]));
  // Editar uno del catálogo y dejarlo como venía
  const cat = await p.evaluate(() => DATA.exercises.find(e => e.ejercicio === 'Remo en máquina').name);
  await p.evaluate(n => editarEjercicio(n), cat); await p.waitForTimeout(200); ok('Los del catálogo no cambian de nombre', await p.locator('#nvNombre').count() === 0);
  await chip('Me ayuda').click(); await S.locator('.btn', { hasText: 'Guardar cambios' }).click(); await p.waitForTimeout(400);
  ok('Uno del catálogo queda asistido', await p.evaluate(n => exDe(n).inc < 0, cat)); await p.reload(); await p.waitForTimeout(1000); ok('Y sigue así al volver a abrir', await p.evaluate(n => exDe(n).inc < 0, cat));
  await p.evaluate(n => editarEjercicio(n), cat); await S.locator('.btn', { hasText: 'Dejarlo como venía' }).click(); await p.waitForTimeout(400);
  ok('Se puede dejar como venía', await p.evaluate(n => exDe(n).inc > 0, cat));
  ok('Sin errores de página', !errs.length, errs);
  await b.close(); console.log(casos.join('\n')); if (casos.some(x => x[0] === '✗')) process.exitCode = 1;
})().catch(e => { console.log(casos.join('\n')); console.error(e); process.exit(1); });
