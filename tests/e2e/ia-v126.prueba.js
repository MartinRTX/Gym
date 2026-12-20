// v12.6: sin hoja, la IA puede ser Gemini o Claude, con tu clave, y hace todo lo que hacía tu script (comida, fotos, series,
// foco, resumen, memoria). Claude y Gemini están simulados: se revisa qué se les manda y qué hace la app con lo que contestan.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 400) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Aarón', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 3, 4, 5, 6], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
const CLAVE_C = 'sk-ant-api-de-mentira-para-la-prueba-0123456789', CLAVE_G = 'clave-de-gemini-de-mentira-0123456789';
const FICHA = { maquina: 'Hammer Strength', ejercicio: 'Predicador Hammer', enCatalogo: '', musculo: 'Bíceps', apoyo: ['Antebrazo'], modalidad: 'Placas', segundos: false, como: 'codos pegados', confianza: 'alta' };
const COMIDA = { items: [{ nombre: '3 tacos de asada', gramos: 240, g: 33, c: 45, f: 18, k: 470, fib: 5, fijo: [], piezas: 3, g_pieza: 80, ingredientes: [], nota: '3 × 80 g' }], consejo: 'Te faltan 90 g de proteína hoy' };
async function abrir(b) {
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, hasTouch: true });
  const C = { pedidos: [], gemini: [], responde: () => [200, 'ok'], stop: 'end_turn' };
  await ctx.route(x => x.protocol === 'https:', async r => {
    const q = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
    if (/generativelanguage/.test(q.url())) {
      C.gemini.push(JSON.parse(q.postData() || '{}'));
      const [, x] = C.responde();
      return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof x === 'string' ? x : JSON.stringify(x) }] } }] }) });
    }
    if (!/api\.anthropic\.com\/v1\/messages/.test(q.url())) return r.abort();
    C.pedidos.push({ url: q.url(), h: q.headers(), cuerpo: JSON.parse(q.postData() || '{}') });
    const [st, x] = C.responde();
    const body = st === 200 ? { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: C.stop, stop_details: null,
      content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: typeof x === 'string' ? x : JSON.stringify(x) }], usage: { input_tokens: 10, output_tokens: 5 } }
      : { type: 'error', error: { type: st === 401 ? 'authentication_error' : 'rate_limit_error', message: 'x' } };
    return r.fulfill({ status: st, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
  });
  ctx.setDefaultTimeout(6000);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(500);
  await p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, PERFIL); await p.waitForTimeout(1500);
  return { ctx, p, errs, C, S: p.locator('#sheet') };
}
async function claude(b) {
  const { ctx, p, errs, C, S } = await abrir(b);
  ok('Sin clave: la app no ofrece la IA', await p.evaluate(() => DATA.ia === false && !iaLista()));
  await p.evaluate(() => abrirAjustes()); await p.waitForTimeout(150);
  const fila = S.locator('[data-click=abrirIA]');
  ok('Ajustes dice que puede ser Gemini o Claude', /Gemini o Claude/.test(await fila.innerText()) && /Conectar/.test(await fila.innerText()));
  await fila.click(); await p.waitForTimeout(150);
  ok('Se elige entre Gemini y Claude', await S.locator('.aj-seg button').count() === 2 && /Gemini/.test(await S.locator('.aj-seg button.on').innerText()));
  await S.locator('.aj-seg button', { hasText: 'Claude' }).click(); await p.waitForTimeout(150);
  ok('Con Claude, los pasos llevan a la Claude Console y avisan que es de pago', /Claude Console/.test(await S.innerText()) && /saldo/.test(await S.innerText()) && await S.locator('.nv-pasos a').getAttribute('href') === 'https://platform.claude.com/settings/keys');
  // Clave mala y luego buena
  C.responde = () => [401, null];
  await p.locator('#iaClave').fill(CLAVE_C); await S.locator('#iaOk').click(); await p.waitForFunction(() => $('iaMsg') && $('iaMsg').textContent.length > 3, null, { timeout: 15000 });
  ok('Clave que Anthropic no acepta: lo dice y no se guarda', /Anthropic no aceptó/.test(await p.locator('#iaMsg').innerText()) && await p.evaluate(() => !LS.get('gym_ia_claude', '')), await p.locator('#iaMsg').innerText());
  C.responde = () => [200, 'ok'];
  await p.locator('#iaClave').fill(CLAVE_C); await S.locator('#iaOk').click(); await p.waitForFunction(() => LS.get('gym_ia_claude', ''), null, { timeout: 15000 }); await p.waitForTimeout(200);
  const q = C.pedidos[C.pedidos.length - 1];
  ok('Claude se llama con el SDK oficial, directo a Anthropic con tu clave', q && q.h.authorization === 'Bearer ' + CLAVE_C && q.h['anthropic-dangerous-direct-browser-access'] === 'true' && q.h['x-stainless-lang'] === 'js' && q.h['anthropic-version'], q && Object.keys(q.h));
  ok('Con el modelo Claude Opus 5.5, respaldo si se niega y sin parámetros que ya no acepta', q.cuerpo.model === 'claude-opus-5-5' && q.cuerpo.fallbacks === 'default' && /server-side-fallback-2026-07-01/.test(q.h['anthropic-beta'] || '') && q.cuerpo.temperature === undefined && !q.cuerpo.thinking && q.cuerpo.output_config.effort === 'low', q.cuerpo);
  ok('Queda conectada y la app ya ofrece la IA', await p.evaluate(() => provIA() === 'claude' && DATA.ia === true && iaLista()) && /Claude está conectada/.test(await S.innerText()));
  // Máquina por foto con Claude
  await p.evaluate(() => { cerrarModal(); diaTipo('Pull'); diaSugerida(); diaElegir(); abrirNuevo(); const cv = document.createElement('canvas'); cv.width = 300; cv.height = 400; cv.getContext('2d').fillRect(0, 0, 300, 400); NUEVO.fotos.maquina = { cv, b64: cv.toDataURL('image/jpeg').split(',')[1], chica: cv.toDataURL('image/jpeg') }; pintarNuevo(); });
  C.responde = () => [200, FICHA]; const n0 = C.pedidos.length;
  await S.locator('.btn', { hasText: 'Reconocer' }).click(); await p.waitForTimeout(900);
  const m = C.pedidos[n0];
  ok('Máquina por foto: la foto va a Claude como imagen y llena la ficha', m && m.cuerpo.messages[0].content.some(x => x.type === 'image' && x.source.media_type === 'image/jpeg' && x.source.data.length > 100) && /entrenador de gimnasio/.test(m.cuerpo.system) && await p.locator('#nvNombre').inputValue() === 'Predicador Hammer', m && m.cuerpo.messages[0].content.map(x => x.type));
  // Comida escrita (o dictada): antes, sin hoja, no hacía nada
  C.responde = () => [200, '```json\n' + JSON.stringify(COMIDA) + '\n```'];
  const com = await p.evaluate(() => apiPost('comidaIA', ['3 tacos de asada', { meta: 160, llevas: 70 }]));
  ok('Comida escrita: Claude la calcula y pasa por los mismos topes', com.items.length === 1 && com.items[0].g === 33 && com.items[0].piezas === 3 && /90 g/.test(com.consejo), com);
  // Etiqueta por foto
  C.responde = () => [200, { es_etiqueta: true, nombre: 'Galletas', marca: 'Marías', u: 'g', declarada: 'ambas', por100: { p: 7, c: 75, f: 12, k: 430, fib: 2 }, porcion: { texto: '6 galletas', cant: 36, piezas: 6, p: 2.5, c: 27, f: 4, k: 155, fib: 1 }, porciones_envase: 5, contenido_neto: 170, envase: null, consumo: { tipo: 'piezas', valor: 6 }, code: '75-01', avisos: [] }];
  const et = await p.evaluate(() => apiPost('etiquetaIA', ['aGVsbG8=', 'image/jpeg', { nota: 'me comí 6' }]));
  ok('Etiqueta: copia la tabla y la app hace las cuentas', et.es_etiqueta && et.porcion.cant === 36 && et.consumo.valor === 6 && et.code === '7501', et);
  // Consejo entre series: solo opciones de la app y sin números inventados
  C.responde = () => [200, { opcion: 'B', mensaje: 'Baja a 70: con 80 te saldrían ~7, abajo de tus 8.' }];
  const s1 = await p.evaluate(() => apiPost('ia', [{ paso: 5, rango_reps: [8, 12], opciones: [{ id: 'A', accion: 'mantener', peso: 80, reps: 7, mensaje: 'regla A' }, { id: 'B', accion: 'bajar', peso: 70, reps: 9, mensaje: 'regla B' }], eleccion_reglas: 'A' }]));
  ok('Entre series: elige una opción de la app y la explica', s1.opcion === 'B' && s1.peso === 70 && s1.ia === true && /Baja a 70/.test(s1.mensaje), s1);
  C.responde = () => [200, { opcion: 'B', mensaje: 'Sube a 95 kilos que tú puedes con 12 reps hoy' }];
  const s2 = await p.evaluate(() => apiPost('ia', [{ paso: 5, opciones: [{ id: 'A', accion: 'mantener', peso: 80, reps: 7, mensaje: 'regla A' }, { id: 'B', accion: 'bajar', peso: 70, reps: 9, mensaje: 'regla B' }], eleccion_reglas: 'A' }]));
  ok('Entre series: si inventa un peso, se usa el mensaje de la app', s2.mensaje === 'regla B' && s2.ia === false, s2);
  // Resumen y memoria
  C.responde = () => [200, { titulo: 'Buena de espalda', resumen: 'Subiste 2 reps en el jalón', leccion: 'Doble progresión', proxima: 'Sube a 50', memoria: ['Rinde menos si duerme mal', 'Subestima su RIR en jalón'] }];
  const d = await p.evaluate(() => apiPost('debrief', [{ ejercicios: [{ nombre: 'Jalón', series: [] }] }]));
  ok('Resumen al terminar: lo escribe la IA y aprende de ti', d.titulo === 'Buena de espalda' && d.memoria.length === 2 && await p.evaluate(() => LS.get('gym_ia_mem', []).length === 2 && DATA.memoria.length === 2));
  ok('El resumen lleva tu perfil de la configuración inicial', /Aarón/.test(C.pedidos[C.pedidos.length - 1].cuerpo.messages[0].content[0].text) && /176 cm/.test(C.pedidos[C.pedidos.length - 1].cuerpo.messages[0].content[0].text));
  await p.evaluate(() => abrirMemoria()); await p.waitForTimeout(150); await S.locator('.memlista button').first().click(); await p.waitForTimeout(300);
  ok('Lo que aprendió se puede borrar sin hoja', await p.evaluate(() => LS.get('gym_ia_mem', []).length === 1 && DATA.memoria.length === 1 && datosLocales().memoria.length === 1));
  // Errores
  C.stop = 'refusal'; C.responde = () => [200, ''];
  const e1 = await p.evaluate(() => apiPost('comidaIA', ['algo', {}]).then(() => '', e => e.message)); C.stop = 'end_turn';
  ok('Si Claude se niega, lo dice', /no quiso contestar/.test(e1), e1);
  C.responde = () => [429, null];
  const e2 = await p.evaluate(() => apiPost('comidaIA', ['algo', {}]).then(() => '', e => e.message));
  ok('Si llegas al límite, lo dice', /límite de Anthropic/.test(e2), e2);
  // Cambiar a Gemini con su clave y regresar
  await p.evaluate(() => abrirIA(false)); await S.locator('.aj-seg button', { hasText: 'Gemini' }).click();
  ok('Al ver Gemini sin clave, enseña sus pasos y Claude sigue contestando', /AI Studio/.test(await S.innerText()) && await p.evaluate(() => provIA() === 'claude'));
  C.responde = () => [200, 'ok']; await p.locator('#iaClave').fill(CLAVE_G); await S.locator('#iaOk').click(); await p.waitForFunction(() => provIA() === 'gemini', null, { timeout: 15000 });
  C.responde = () => [200, COMIDA]; const ng = C.pedidos.length;
  const com2 = await p.evaluate(() => apiPost('comidaIA', ['3 tacos', {}]));
  ok('Con Gemini, lo mismo contesta Gemini', com2.items[0].g === 33 && C.pedidos.length === ng && C.gemini.length >= 2);
  await S.locator('.aj-seg button', { hasText: 'Claude' }).click(); await p.waitForTimeout(100);
  ok('Con las dos claves, puedes cambiar de una a otra', await S.locator('.btn', { hasText: 'Usar Claude' }).isVisible()); await S.locator('.btn', { hasText: 'Usar Claude' }).click();
  ok('Y vuelve a contestar Claude', await p.evaluate(() => provIA() === 'claude'));
  await p.evaluate(() => abrirAjustes()); await p.waitForTimeout(100);
  ok('Ajustes dice cuál contesta', /Claude/.test(await S.locator('[data-click=abrirIA]').innerText()));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => descargarRespaldo())]); const txt = require('fs').readFileSync(await dl.path(), 'utf8');
  ok('Ninguna clave sale en el respaldo', !txt.includes(CLAVE_C) && !txt.includes(CLAVE_G));
  await p.evaluate(() => abrirIA(false)); await S.locator('.nv-quitar').click(); await p.waitForTimeout(100);
  ok('Quitar la de Claude deja contestando a Gemini', await p.evaluate(() => !LS.get('gym_ia_claude', '') && provIA() === 'gemini' && DATA.ia === true));
  ok('Sin errores de página', !errs.length, errs); await ctx.close();
}
(async () => {
  const b = await chromium.launch(), solo = f => f(b).catch(e => ok(f.name + ': se detuvo', false, String(e.stack || e).slice(0, 380)));
  await Promise.all([claude].map(solo));
  await b.close(); console.log(casos.join('\n'));
})();
