// v13.8: guardar una copia, restaurarla (en el mismo celular, en uno nuevo y con hoja), deshacer y el recordatorio. FOTOS=carpeta
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 400) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Prueba', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 3, 4, 5, 6], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'copia-')), PUNTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
async function abrir(b, o) {
  o = o || {};
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, colorScheme: 'dark', deviceScaleFactor: process.env.FOTOS ? 2 : 1 }); ctx.setDefaultTimeout(6000);
  await ctx.route(x => x.protocol === 'https:', r => o.hoja && /script\.google/.test(r.request().url()) ? r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: JSON.parse(r.request().postData() || '{}').action === 'batch' ? JSON.parse(r.request().postData()).args[0].map(x => ({ id: x.id, ok: true })) : o.hoja }) }) : r.abort());
  if (o.nativo) await ctx.addInitScript(viejo => {
    window.LLAMADAS = []; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', addListener: () => ({ remove() {} }), nativePromise: (pl, m, a) => { window.LLAMADAS.push([m, a]); return viejo && /Archivo/.test(m) ? Promise.reject(new Error('no existe')) : Promise.resolve(m === 'guardarArchivo' ? { ok: window.ELIGE !== false } : m === 'prepararArchivo' ? { ok: true } : {}); } };
  }, o.nativo === 'viejo');
  if (o.hoja) await ctx.addInitScript(d => { if (localStorage.getItem('gym_api')) return; const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('gym_api', 'https://script.google.com/macros/s/MOCK/exec'); s('gym_key', 'demo-clave'); s('gym_bienvenida', true); s('gym_tour', true); s('gym_data', d); }, o.hoja);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + 'index.html'); await p.waitForTimeout(700);
  return { ctx, p, errs, S: p.locator('#sheet') };
}
const plan = async p => { await p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, PERFIL); await p.waitForTimeout(1500); };
// n días entrenados, contando hacia atrás desde hace «desde» días
const llenar = (p, n, desde) => p.evaluate(([n, desde]) => {
  const b = leerLocal(), e = DATA.exercises.filter(x => x.group === 'Pull').slice(0, 2);
  for (let i = 0; i < n; i++) { const k = sumarDias(hoy(), -(desde + i * 2)); e.forEach((x, j) => b.series.push({ uid: 'u' + k + j, name: x.name, day: k, ts: new Date(k + 'T12:00:00').getTime(), unit: 'kg', sets: [{ w: 40 + i, r: 10, t: 'T' }], rpe: 8, notas: '' })); b.pesos[k] = 84 - i / 10; }
  guardarLocal(b); DATA = datosLocales(); LS.set('gym_data', DATA); pintarTodo();
}, [n, desde]);
const foto = (p, n) => process.env.FOTOS ? p.waitForTimeout(350).then(() => p.screenshot({ path: process.env.FOTOS + '/' + n + '.png' })) : null;
const bajar = async (p, archivo) => { const [d] = await Promise.all([p.waitForEvent('download'), p.locator('#copiaOk').click()]); const f = path.join(DIR, archivo); await d.saveAs(f); return f; };
const poner = async (p, f) => { await p.locator('#copiaArchivo').setInputFiles(f); await p.waitForTimeout(350); };
const escrito = (n, o) => { const f = path.join(DIR, n); fs.writeFileSync(f, typeof o === 'string' ? o : JSON.stringify(o)); return f; };
let COPIA;

async function sinHoja(b) {
  const { ctx, p, errs, S } = await abrir(b); await plan(p);
  ok('Recién empezado no pide respaldar', await p.evaluate(() => tocaCopia()) === ''); await llenar(p, 5, 3);
  ok('Con 3 días o más ya hay algo que cuidar: sale en pendientes', await p.locator('.mosaicos button', { hasText: 'Guardar copia' }).count() === 1);
  await p.evaluate(u => { LS.set('gym_ia_key', 'clave-secreta-ia'); LS.set('gym_color', '#22AA66'); setAjuste('descanso', 75); LS.set('gym_teorico', { a: 'b' }); guardarFotoMaq('Pull: Remo', u); }, PUNTO);
  await p.locator('.mosaicos button', { hasText: 'Guardar copia' }).click(); await foto(p, '1-respaldo');
  COPIA = await bajar(p, 'mia.json'); const t = fs.readFileSync(COPIA, 'utf8'), d = JSON.parse(t); await p.waitForTimeout(200);
  ok('La copia trae todo lo tuyo', d.modo === 'local' && d.claves.gym_local.series.length === 10 && d.claves.gym_color === '#22AA66' && d.claves.gym_cfg_descanso === 75 && d.fotos['Pull: Remo'] === PUNTO, Object.keys(d.claves));
  ok('Y ninguna clave ni conexión', !t.includes('clave-secreta-ia') && !Object.keys(d.claves).some(k => /_(api|key|disp|claude)$/.test(k)));
  ok('Dice cuándo fue la última y deja de recordarlo', /La última: hoy/.test(await S.innerText()) && await p.evaluate(() => tocaCopia() === sumarDias(hoy(), 30) && !document.querySelector('.mosaicos')?.innerText.includes('Guardar copia')));
  await S.locator('.aj-seg button', { hasText: 'Cada semana' }).click(); ok('Tú eliges cada cuándo', await p.evaluate(() => tocaCopia() === sumarDias(hoy(), 7)));
  await S.locator('.aj-seg button', { hasText: 'Nunca' }).click(); ok('O nunca', await p.evaluate(() => tocaCopia() === '')); await S.locator('.aj-seg button', { hasText: 'Cada mes' }).click();
  // Algo más nuevo en el celular, y restaurar la copia
  await llenar(p, 1, 0); await p.evaluate(() => { setAjuste('descanso', 120); LS.set('gym_prot_' + hoy(), [{ n: 'x', g: 10 }]); abrirRespaldo(); });
  const antes = await p.evaluate(() => LS.get('gym_local').series.length);
  await poner(p, COPIA); const v = await S.innerText(); await foto(p, '2-restaurar');
  ok('Antes de cambiar nada dice qué trae y qué tienes', /5 entrenamientos/.test(v) && /6 entrenamientos/.test(v) && /1 foto de máquina/.test(v), v);
  ok('Y avisa qué se perdería', /Aquí tienes 1 entrenamiento que la copia no trae/.test(v));
  await S.locator('.btn', { hasText: 'Mejor no' }).click(); ok('«Mejor no» no cambia nada', await p.evaluate(() => LS.get('gym_local').series.length) === antes);
  await poner(p, COPIA); await S.locator('#copiaSi').click(); await p.waitForTimeout(1800);
  ok('Restaurada: entrenamientos y ajustes de la copia, sin lo de después', await p.evaluate(() => LS.get('gym_local').series.length === 10 && ajuste('descanso', 90) === 75 && !LS.get('gym_prot_' + hoy(), null) && DATA.exercises.length > 0));
  ok('La clave de la IA de este celular se queda', await p.evaluate(() => LS.get('gym_ia_key') === 'clave-secreta-ia'));
  ok('Al abrir lo dice, con Deshacer', /Copia restaurada/.test(await p.locator('#toast').innerText()) && /Deshacer/.test(await p.locator('#toast').innerText())); await foto(p, '3-restaurada');
  await p.locator('#toast button').click(); await S.locator('#copiaSi').click(); await p.waitForTimeout(1800);
  ok('Deshacer: todo como estaba', await p.evaluate(() => LS.get('gym_local').series.length === 12 && ajuste('descanso', 90) === 120 && !!LS.get('gym_prot_' + hoy(), null) && !!fotoMaqDe('Pull: Remo') && Object.keys(FOTOS_MAQ).length === 1));
  await p.evaluate(() => abrirRespaldo()); ok('Y ya no ofrece deshacer', !/Deshacer/.test(await S.innerText()));
  // Archivos que no sirven
  const mal = JSON.parse(t); mal.claves.gym_local.series[0] = { x: 1 }; const roto = JSON.parse(t); roto.claves.gym_local.perfil = { dias: 5 };
  const otra = JSON.parse(t); otra.claves.gym_api = 'https://malo'; otra.claves.gym_key = 'x'; otra.claves.inventada = 1; otra.fotos['a'] = 'javascript:1'; const futura = Object.assign(JSON.parse(t), { formato: 9 });
  for (const [n, o, re] of [['no.json', 'hola', /no es una copia/], ['otro.json', { a: 1 }, /no es una copia/], ['mal.json', mal, /dañada/], ['roto.json', roto, /dañada/], ['futura.json', futura, /más nueva/], ['hoja.json', { formato: 2, exportado: 'x', modo: 'hoja', claves: {} }, /Conecta primero/]]) {
    await p.evaluate(() => abrirRespaldo()); await poner(p, escrito(n, o)); ok('No sirve (' + n + ') y lo explica', re.test(await S.innerText()) && !await S.locator('#copiaSi').count(), await S.innerText());
  }
  ok('Lo que no es de la app no entra', await p.evaluate(t => { const c = revisarCopia(t); return !c.claves.gym_api && !c.claves.gym_key && !c.claves.inventada && !c.fotos.a && !!c.fotos['Pull: Remo']; }, JSON.stringify(otra)));
  // Perfil raro que pasa la revisión pero no se puede usar: queda como estaba
  const raro = JSON.parse(t); raro.claves.gym_local.pesos = null; raro.claves.gym_local.propios = 7; raro.claves.gym_cfg_descanso = 60;
  await p.evaluate(() => abrirRespaldo()); await poner(p, escrito('raro.json', raro)).catch(() => {}); if (await S.locator('#copiaSi').count()) { await S.locator('#copiaSi').click(); await p.waitForTimeout(500); }
  ok('Una copia que no se puede usar deja todo como estaba', await p.evaluate(() => LS.get('gym_local').series.length === 12 && ajuste('descanso', 90) === 120) && /quedó como estaba|dañada/.test(await S.innerText()), await S.innerText());
  ok('Sin hoja: sin errores', !errs.length, errs); await ctx.close();
}
async function celularNuevo(b) {
  const { ctx, p, errs, S } = await abrir(b);
  await p.locator('.bn-plano', { hasText: 'Tengo una copia' }).click(); await p.waitForTimeout(200); await foto(p, '4-nuevo');
  await poner(p, COPIA); ok('Celular nuevo: dice qué vuelve', /5 entrenamientos/.test(await S.innerText()) && !/En este celular/.test(await S.innerText())); await foto(p, '5-nuevo');
  await S.locator('#copiaSi').click(); await p.waitForTimeout(1800);
  ok('Celular nuevo: abre con todo, sin contestar las preguntas', await p.evaluate(() => enLocal() && LS.get('gym_local').series.length === 10 && !!DATA && DATA.nombre === 'Prueba' && !!fotoMaqDe('Pull: Remo') && ajuste('descanso', 90) === 75) && await p.locator('#vEntrenar').isVisible() && !await p.locator('#flujo').isVisible());
  ok('Y no hay nada que deshacer', !/Deshacer/.test(await p.locator('#toast').innerText()));
  ok('Celular nuevo: sin errores', !errs.length, errs); await ctx.close();
  // Una copia de antes de la 13.8 también sirve
  const c = JSON.parse(fs.readFileSync(COPIA, 'utf8')), v = escrito('vieja.json', { exportado: c.exportado, pendientes: [], datos: { nombre: 'Prueba' }, sesion: {}, local: c.claves.gym_local });
  const n = await abrir(b); await n.p.locator('.bn-plano', { hasText: 'Tengo una copia' }).click(); await poner(n.p, v); await n.S.locator('#copiaSi').click(); await n.p.waitForTimeout(1800);
  ok('Una copia vieja también se restaura', await n.p.evaluate(() => enLocal() && LS.get('gym_local').series.length === 10 && !!DATA) && !n.errs.length, n.errs); await n.ctx.close();
}
async function conHoja(b) {
  const D = JSON.parse(JSON.stringify(require('./datos.js'))); D.scriptVersion = '9.5'; D.motorFirma = require('../../motor.js').firmaProgresion(); D.maquinas = []; const hoyK = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10); D.respaldo = hoyK;
  const { ctx, p, errs, S } = await abrir(b, { hoja: D });
  await p.evaluate(() => { LS.set('gym_mis', { Pull: { orden: ['a'], quitados: [] } }); setAjuste('descanso', 75); abrirRespaldo(); });
  ok('Con hoja: dice que la copia de Drive se hace sola y cuándo fue la última', /Respaldos Gym/.test(await S.innerText()) && /Hoy/.test(await S.innerText()) && !/Recordarme/i.test(await S.innerText())); await foto(p, '6-hoja');
  const f = await bajar(p, 'hoja-buena.json'), t = fs.readFileSync(f, 'utf8'); ok('Con hoja: sin tu clave ni tu link', !/demo-clave|script\.google/.test(t));
  await p.evaluate(() => { LS.set('gym_mis', {}); setAjuste('descanso', 120); LS.set('gym_prot_' + hoy(), [1]); abrirRespaldo(); }); await poner(p, f); await S.locator('#copiaSi').click(); await p.waitForTimeout(1500);
  ok('Con hoja: vuelven ajustes y orden; lo del día y la conexión no se tocan', await p.evaluate(() => ajuste('descanso', 90) === 75 && LS.get('gym_mis').Pull.orden[0] === 'a' && LS.get('gym_prot_' + hoy())[0] === 1 && KEY === 'demo-clave' && !enLocal()));
  await p.evaluate(() => abrirRespaldo()); await poner(p, COPIA); ok('Con hoja: una copia de la app sin hoja no se mezcla', /revolvería/.test(await S.innerText()));
  ok('Con hoja: sin errores', !errs.length, errs); await ctx.close();
}
async function enApk(b) {
  const { ctx, p, errs, S } = await abrir(b, { nativo: true }); await plan(p); await llenar(p, 4, 2); await p.evaluate(() => { programarAvisoProt(); }); await p.waitForTimeout(400);
  const av = await p.evaluate(() => { const l = LLAMADAS.filter(x => x[0] === 'schedule').flatMap(x => x[1].notifications).filter(n => n.id === 97).pop(); return l && { h: new Date(l.schedule.at).getHours(), canal: l.channelId, a: l.extra.accion }; });
  ok('APK: programa el recordatorio a tu hora', av && av.h === 19 && av.canal === 'respaldo' && av.a === 'respaldo', av);
  await p.evaluate(() => abrirAccion('gymmb://accion/respaldo')); ok('APK: al tocarlo abre Respaldo', await p.locator('#copiaOk').isVisible());
  await p.evaluate(() => { window.ELIGE = false; }); await p.locator('#copiaOk').click(); await p.waitForTimeout(200); ok('APK: si cierras sin elegir dónde, no dice que se guardó', await p.evaluate(() => !estadoCopia().ult));
  await p.evaluate(() => { window.ELIGE = true; }); await p.locator('#copiaOk').click(); await p.waitForTimeout(300);
  ok('APK: guarda con la ventana de Android', await p.evaluate(() => { const a = LLAMADAS.filter(x => x[0] === 'prepararArchivo').pop(), g = LLAMADAS.filter(x => x[0] === 'guardarArchivo').pop(); return JSON.parse(a[1].texto).claves.gym_local.series.length === 8 && /^gym-respaldo-\d{4}/.test(g[1].nombre) && !!estadoCopia().ult; }) && /Copia guardada/.test(await p.locator('#toast').innerText()));
  ok('APK: sin errores', !errs.length, errs); await ctx.close();
  const v = await abrir(b, { nativo: 'viejo' }); await plan(v.p); await v.p.evaluate(() => abrirRespaldo()); await v.p.locator('#copiaOk').click(); await v.p.waitForTimeout(300);
  ok('APK anterior: no finge que guardó y da el link de la nueva', /app instalada es anterior/.test(await v.S.innerText()) && await v.S.locator('a[href$="Gym.apk"]').count() === 1 && await v.p.evaluate(() => !estadoCopia().ult)); await v.ctx.close();
}
(async () => {
  const b = await chromium.launch(), solo = f => f(b).catch(e => ok(f.name + ': se detuvo', false, String(e.stack || e).slice(0, 380)));
  await solo(sinHoja); await Promise.all([celularNuevo, conHoja, enApk].map(solo));
  await b.close(); fs.rmSync(DIR, { recursive: true, force: true }); console.log(casos.join('\n')); process.exit(casos.some(c => c[0] === '✗') ? 1 : 0);
})();
