// v13.2: una comida compuesta a medias no se pierde (atrás, tocar afuera, ✕, cerrar la app) y su buscador también usa la IA.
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
  const S = p.locator('#sheet'), K = p.locator('#vComida');
  const IA = l => ({ items: l.map(x => ({ nombre: x[0], gramos: x[1], g: x[2], c: x[3], f: x[4], k: x[5], fib: 1, piezas: null, g_pieza: null, ingredientes: [], nota: '' })), consejo: '' });
  const total = () => p.evaluate(() => { const m = prot.map(macrosDe); return { n: prot.length, p: Math.round(m.reduce((a, x) => a + (x.p || 0), 0)), k: Math.round(m.reduce((a, x) => a + (x.k || 0), 0)), t: prot.map(tDe) }; });
  await p.evaluate(() => { LS.set('gym_ia_key', 'clave-de-gemini-de-mentira-0123456789'); DATA.ia = true; verTab('Comida'); }); await p.waitForTimeout(300);
  const modal = () => p.evaluate(() => $('modal').classList.contains('show')), atras = async () => { await p.goBack(); await p.waitForTimeout(250); }, link = t => K.locator('.cm-links .link', { hasText: t });
  const lleva = () => p.evaluate(() => REC_ED && [REC_ED.n, REC_ED.items.length, REC_ED.txt || '']), igual = async (a, b) => JSON.stringify(await a) === JSON.stringify(b);
  // Vacía no estorba
  await link('Crear comida compuesta').click(); await atras(); ok('Vacía, atrás la cierra y no deja nada guardado', !await modal() && await link('Crear comida compuesta').count() === 1);
  await link('Crear comida compuesta').click(); await p.locator('#recNombre').fill('Licuado verde'); await p.locator('#recTxt').fill('1 plátano y 250 ml de leche'); await S.locator('.btn', { hasText: /^Agregar$/ }).click(); await p.waitForTimeout(300);
  await p.locator('#recTxt').fill('y espinaca'); await atras();
  ok('Atrás la cierra, pero avisa que se guardó', !await modal() && /Se guardó lo que llevabas/.test(await p.locator('#toast').innerText())); await foto('re1-aviso');
  await p.locator('#toast button', { hasText: 'Seguir' }).click(); await p.waitForTimeout(200);
  ok('«Seguir» la abre como iba', await igual(lleva(), ['Licuado verde', 2, 'y espinaca']) && await p.locator('#recTxt').inputValue() === 'y espinaca', await lleva()); await foto('re2-receta');
  await p.locator('#modal').click({ position: { x: 200, y: 8 } }); await p.waitForTimeout(200); ok('Tocar afuera tampoco la pierde', !await modal() && await link('Seguir con tu comida compuesta').count() === 1);
  await p.reload(); await p.waitForTimeout(1000); await p.evaluate(() => { DATA.ia = true; verTab('Comida'); }); await link('Seguir con tu comida compuesta').click(); await p.waitForTimeout(200);
  ok('Aunque se cierre la app, ahí sigue', await igual(lleva(), ['Licuado verde', 2, 'y espinaca']), await lleva());
  // El buscador de la receta: atrás regresa a la receta, y tiene IA
  await S.locator('.btn', { hasText: 'Buscar' }).click(); await atras(); ok('Atrás desde el buscador regresa a la receta', await modal() && await p.locator('#recNombre').count() === 1);
  await S.locator('.btn', { hasText: 'Buscar' }).click(); await p.locator('#busNut').fill('plátano'); await p.waitForTimeout(400); await S.locator('.bres').first().click(); await p.waitForTimeout(200); await atras(); ok('Atrás desde la cantidad regresa al buscador', await p.locator('#busNut').count() === 1);
  C.responde = () => [200, IA([['Granola de la casa', 40, 5, 26, 7, 187], ['Crema de cacahuate casera', 20, 5, 4, 10, 118]])];
  await p.locator('#busNut').fill('granola de la casa con crema de cacahuate casera'); await p.waitForTimeout(400); await foto('re3-buscar-ia'); await S.locator('.btn', { hasText: 'con la IA' }).click(); await S.locator('.bres', { hasText: 'Con la IA' }).first().waitFor();
  ok('La IA calcula dentro del buscador', await S.locator('.bres', { hasText: 'Con la IA' }).count() === 2 && await modal()); await foto('re4-ia');
  await S.locator('.btn', { hasText: 'Agregar todo' }).click(); await p.waitForTimeout(250); const t = await p.evaluate(() => { const x = NUT.receta({ items: REC_ED.items }, resolver); return [REC_ED.items.length, Math.round(x.items[2].m.k), Math.round(x.items[3].m.k)]; });
  ok('Entra todo a la receta con sus cantidades', t[0] === 4 && Math.abs(t[1] - 187) <= 2 && Math.abs(t[2] - 118) <= 2, t);
  C.responde = () => [400, 'mal']; await S.locator('.btn', { hasText: 'Buscar' }).click(); await p.locator('#busNut').fill('zzz inventado raro'); await p.waitForTimeout(400); await S.locator('.btn', { hasText: 'con la IA' }).click(); const err = await S.locator('.nv-error').waitFor({ timeout: 30000 }).then(() => S.locator('.nv-error').innerText(), () => '');
  ok('Si la IA falla, lo dice y no pierdes nada', !!err && (await p.evaluate(() => borradores().nueva.items.length)) === 4, err); await S.locator('.cerrar').click(); await p.waitForTimeout(150);
  // Cerrar mientras calcula
  C.tarda = 900; C.responde = () => [200, IA([['Chía rara', 10, 2, 4, 3, 49]])]; await p.locator('#recTxt').fill('un puñito de la chía rara que compré'); await S.locator('.btn', { hasText: /^Agregar$/ }).click(); await p.waitForTimeout(200); await atras(); await hasta(() => borradores().nueva.items.length === 5); C.tarda = 0;
  ok('Si la cierras mientras calcula, lo calculado llega al borrador', await p.evaluate(() => borradores().nueva.items.length) === 5 && !await modal());
  // Empezar de cero y deshacer; guardar borra el borrador
  await link('Seguir con tu comida compuesta').click(); await S.locator('.link', { hasText: 'Empezar de cero' }).click(); await p.waitForTimeout(200); ok('Se puede empezar de cero', await igual(lleva(), ['', 0, '']));
  await p.locator('#toast button', { hasText: 'Deshacer' }).click(); await p.waitForTimeout(200); ok('Y deshacerlo', await p.evaluate(() => REC_ED.items.length) === 5);
  await S.locator('.btn', { hasText: /^Guardar$/ }).click(); await p.waitForTimeout(300); ok('Al guardarla ya no queda borrador', !await modal() && await link('Crear comida compuesta').count() === 1 && await p.evaluate(() => nutCfg().recetas.some(r => r.n === 'Licuado verde' && r.items.length === 5) && !borradores().nueva));
  // Editar una que ya existe
  const id = await p.evaluate(() => nutCfg().recetas.find(r => r.n === 'Licuado verde').id); await p.evaluate(i => abrirReceta(i), id); await S.locator('.ri .mini[aria-label="Quitar"]').first().click(); await atras();
  ok('Al editar una, lo guardado no cambia hasta que guardas', await p.evaluate(i => nutCfg().recetas.find(r => r.id === i).items.length, id) === 5); await p.reload(); await p.waitForTimeout(1000); await p.evaluate(i => { verTab('Comida'); abrirReceta(i); }, id);
  ok('Y tus cambios a medias siguen', await p.evaluate(() => REC_ED.items.length) === 4); await S.locator('.link', { hasText: 'Descartar cambios' }).click(); await p.waitForTimeout(150); ok('Se pueden descartar', await p.evaluate(() => REC_ED.items.length) === 5);
  /* ----- Lo que más comes en cada comida ----- */
  await p.evaluate(() => { cerrarModal(); const an = [['WHEY', 24, 123], ['Atún en lata', 26, 120], ['Avena', 5, 150], ['Pan dulce', 6, 350]], reg = (x, n) => nuevoRegistro({ n: an[x][0] + (n ? ' · ' + n + ' g' : ''), q: n || null, u: 'g', src: 'b', p: an[x][1], c: 1, f: 1, k: an[x][2], fib: 0 });
    for (let d = 1; d <= 6; d++) { const dia = sumarDias(hoy(), -d), l = [[0, 37], [2, 40]], t = ['d', 'd']; if (d % 2) { l.push([3, 0]); t.push('d'); } l.push([1, 80]); t.push('c'); if (d < 3) { l.push([0, 30]); t.push('c'); } LS.set('gym_prot_' + dia, l.map(x => reg(x[0], x[1]))); LS.set('gym_protmeal_' + dia, t); }
    prot.splice(0); cambiarProt(); });
  const en = async m => { await p.evaluate(x => { COMIDA_SEL = x; COMIDA_SEL_T = Date.now(); pintarComida(); window.scrollTo(0, 260); }, m); return K.locator('.siempre .tx > b').allInnerTexts(); };
  const d1 = await en('d'); ok('En el desayuno sugiere tus 3 más frecuentes', d1.join() === 'WHEY,Avena,Pan dulce', d1); await foto('re5-desayuno');
  const c1 = await en('c'); ok('En la comida, el atún primero y otros 2', c1[0] === 'Atún en lata' && c1[1] === 'WHEY' && c1.length === 3, c1);
  ok('Ya no salen Licuado, Tupper ni Cena', !/Mi licuado|En 3 toques|Harina o maíz/.test(await K.innerText()));
  await K.locator('.siempre').first().click(); await p.waitForTimeout(250); const c2 = await K.locator('.siempre .tx > b').allInnerTexts();
  ok('Un toque lo anota en esa comida y sugiere el que sigue', await p.evaluate(() => prot.length === 1 && macrosDe(prot[0]).p === 26 && etiquetas(hoy(), 1)[0] === 'c') && c2[0] === 'WHEY' && !c2.includes('Atún en lata'), c2);
  await K.locator('.cm-mas').first().click(); await p.waitForTimeout(250); ok('También en el + de cada comida', /Lo que más comes en el desayuno/.test(await S.innerText()) && await S.locator('.siempre').count() === 3); await foto('re6-mas');
  await S.locator('.siempre').first().click(); await S.locator('.siempre').first().click(); await S.locator('.btn', { hasText: 'Listo' }).click(); ok('Ahí se agregan varias seguidas', await p.evaluate(() => prot.length) === 3);
  await K.locator('.eaten').first().scrollIntoViewIfNeeded(); const cen = await K.locator('.cm-it').first().evaluate(x => { const q = e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }; return Math.abs(q(x.querySelector('.estrella svg')) - q(x.querySelector('.nm'))); }); ok('La estrella queda a la altura del renglón', cen < 3, cen); await foto('re7-dia', true);
  ok('Sin errores de página', !errs.length, errs);
  await b.close(); console.log(casos.join('\n')); if (casos.some(x => x[0] === '✗')) process.exitCode = 1;
})().catch(e => { console.log(casos.join('\n')); console.error(e); process.exit(1); });
