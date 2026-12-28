// v13.1: comida. Estrella amarilla, editar «Con un toque», comidas compuestas, cambiar lo ya anotado y la pista para la foto.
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
  /* ----- Estrella ----- */
  await p.fill('#iaComida', '3 tacos de asada'); await p.click('.fila-ia .btn'); await p.waitForTimeout(250);
  await K.locator('.iitem .estrella').click(); await p.waitForTimeout(200);
  const color = await K.locator('.iitem .estrella.on svg').evaluate(x => getComputedStyle(x).fill); ok('La estrella se pinta de amarillo', color === 'rgb(255, 204, 31)', color); await foto('co1-estrella', true);
  const prim = () => K.locator('.foods .food .nom').first().innerText();
  ok('Lo de estrella sale primero en «Con un toque»', /asada.* · 3 pzas$/i.test(await prim()), await prim());
  await K.locator('.iacard .btn', { hasText: 'Agregar' }).click(); await p.waitForTimeout(300);
  ok('En Tu día sale con su estrella', await K.locator('.eaten .estrella.on').count() === 1);
  const t0 = await total(); await K.locator('.foods .food').first().click(); await p.waitForTimeout(250); const t1 = await total();
  ok('Con un toque agrega lo mismo', t1.n === t0.n + 1 && Math.abs(t1.p - 2 * t0.p) <= 1 && Math.abs(t1.k - 2 * t0.k) <= 2, [t0, t1]);
  await K.locator('.eaten .estrella').first().click(); await p.waitForTimeout(200); ok('Al quitarla sale de los accesos', !/asada/i.test(await prim())); await p.evaluate(() => { prot.splice(1); cambiarProt(); });
  /* ----- Editar «Con un toque» ----- */
  await K.locator('.row .link', { hasText: 'Editar' }).last().click(); await p.waitForTimeout(250); ok('Siempre hay un botón Editar', await S.locator('.acc-f').count() > 5); await foto('co2-editar');
  await S.locator('.btn', { hasText: 'Agregar una comida' }).click(); await p.locator('#accTxt').fill('2 huevos y 2 tortillas de maíz'); await S.locator('.btn', { hasText: 'Calcular' }).click(); await p.waitForTimeout(300);
  await p.locator('#accNom').fill('Mi desayuno'); await foto('co3-agregar'); await S.locator('.btn', { hasText: 'Guardar' }).click(); await p.waitForTimeout(300);
  ok('Se agrega un acceso directo con tu nombre', /Mi desayuno/.test(await S.locator('.acc-f').first().innerText()) && await p.evaluate(() => DATA.comidas[0].g > 10 && DATA.comidas[0].k > 150), await p.evaluate(() => DATA.comidas[0]));
  const fab = S.locator('.acc-f', { has: p.locator('.btn', { hasText: 'Quitar' }) }).first(), nomFab = (await fab.locator('.nm').innerText()).split('\n')[0]; await fab.locator('.btn').click(); await p.waitForTimeout(150);
  await S.locator('.acc-f', { hasText: 'Mi desayuno' }).locator('.btn').click(); await p.locator('#accNom').fill('Desayuno de siempre'); await S.locator('.btn', { hasText: 'Guardar' }).click(); await p.waitForTimeout(250);
  await S.locator('.cerrar').click(); await p.waitForTimeout(200); await p.evaluate(() => { VER_FOODS = true; pintarComida(); }); const noms = await K.locator('.foods .food .nom').allInnerTexts();
  ok('Se renombra y se quitan los que no usas', noms[0] === 'Desayuno de siempre' && !noms.includes('Mi desayuno') && !noms.includes(nomFab), noms.slice(0, 4));
  /* ----- Comida compuesta ----- */
  await K.locator('.cm-links .link', { hasText: 'Crear comida compuesta' }).click(); await p.locator('#recTxt').fill('1 plátano, 250 ml de leche y 50 g de avena'); await S.locator('.btn', { hasText: /^Agregar$/ }).click(); await p.waitForTimeout(300);
  ok('Escribiendo entran las tres cosas', await S.locator('.ri').count() === 3, await S.locator('.ri .nm b').allInnerTexts());
  await S.locator('.btn', { hasText: /^Guardar$/ }).click(); await p.waitForTimeout(150); ok('Pide nombre antes de guardar', await p.evaluate(() => REC_ED && REC_ED.nueva));
  await p.locator('#recNombre').fill('Licuado de avena'); C.responde = () => [200, IA([['Mermelada de mi tía', 20, 0, 12, 0, 50]])];
  await p.locator('#recTxt').fill('una cucharada de la mermelada de mi tía'); await S.locator('.btn', { hasText: /^Agregar$/ }).click(); await hasta(() => REC_ED && REC_ED.items.length === 4);
  ok('Lo que no está en el catálogo lo calcula la IA y no se pierde el nombre', await S.locator('.ri').count() === 4 && await p.locator('#recNombre').inputValue() === 'Licuado de avena'); await foto('co4-compuesta', true);
  await S.locator('.btn', { hasText: /^Guardar$/ }).click(); await p.waitForTimeout(300);
  ok('La comida compuesta queda en «Con un toque»', await K.locator('.foods .food', { hasText: 'Licuado de avena' }).count() === 1);
  const a0 = await total(); await K.locator('.foods .food', { hasText: 'Licuado de avena' }).click(); await p.waitForTimeout(250); const a1 = await total(); ok('Se agrega completa con un toque', a1.n === a0.n + 1 && a1.k - a0.k > 300, [a0.k, a1.k]);
  await p.evaluate(() => abrirReceta(nutCfg().recetas.find(r => r.n === 'Licuado de avena').id)); await S.locator('.ri .mini[aria-label="Quitar"]').last().click(); await p.locator('#recNombre').fill('Licuado sin mermelada'); await S.locator('.btn', { hasText: 'Guardar cambios' }).click(); await p.waitForTimeout(250);
  ok('Se edita y se renombra', await p.evaluate(() => { const r = nutCfg().recetas.find(x => x.n === 'Licuado sin mermelada'); return !!r && r.items.length === 3; }));
  await p.evaluate(() => { cerrarModal(); prot.splice(1); cambiarProt(); });
  /* ----- Cambiar lo ya anotado ----- */
  const hora = await p.evaluate(() => regDe(prot[0]).ts), b0 = await total(), abrir1 = async () => { await K.locator('.eaten .cm-it > button:first-child').first().click(); await p.waitForTimeout(250); };
  await abrir1(); await foto('co5-cambiar'); await p.locator('#camTxt').fill('1 plátano'); await S.locator('.cam-ops .btn').click(); await p.waitForTimeout(300);
  ok('Al agregarle más, dice a qué se lo pone', /Agregarle a/.test(await K.locator('.iacard .t1').innerText())); await foto('co6-tarjeta', true);
  await K.locator('.iacard .btn', { hasText: 'Agregar +' }).click(); await p.waitForTimeout(300); const b1 = await total();
  ok('Se suma al mismo registro, sin crear otro ni mover la hora', b1.n === b0.n && b1.k > b0.k + 70 && /plátano/i.test(b1.t[0]) && await p.evaluate(h => regDe(prot[0]).ts === h, hora), [b0, b1]);
  await p.locator('#toast button', { hasText: 'Deshacer' }).click(); await p.waitForTimeout(250); const b2 = await total(); ok('Se puede deshacer', b2.k === b0.k && b2.t[0] === b0.t[0]);
  C.responde = () => [200, IA([['Tacos de pollo', 200, 30, 40, 8, 350]])]; C.pedidos.length = 0;
  await abrir1(); await S.locator('.nv-chips button', { hasText: 'Cambiarla' }).click(); await p.locator('#camTxt').fill('la verdad eran de pollito rostizado de la esquina'); await S.locator('.cam-ops .btn').click(); await hasta(() => COMIDA_IA && COMIDA_IA.items && COMIDA_IA.items.length);
  ok('Al cambiarla, la IA sabe qué estaba anotado', JSON.stringify(C.pedidos).includes('Ya tenía anotado'), C.pedidos.length);
  await K.locator('.iacard .btn', { hasText: 'Cambiar por' }).click(); await p.waitForTimeout(300); const b3 = await total();
  ok('Se cambia completa', b3.n === b0.n && b3.k === 350 && b3.t[0] === 'Tacos de pollo', b3);
  await p.evaluate(() => { COMIDA_IA = null; pintarComida(); });
  /* ----- Con foto: cambiar y la pista ----- */
  C.responde = () => [200, Object.assign(IA([['Guisado de res', 250, 35, 15, 14, 330]]), { tipo: 'comida', seguro: 'alta', duda: '' })]; C.pedidos.length = 0;
  await K.locator('.cm-mas').first().click(); await S.locator('.cm-op button', { hasText: 'Foto' }).click(); await p.waitForTimeout(250); await p.locator('#fotoDesc').fill('guisado de res con papa'); await foto('co7-pista');
  let [ch] = await Promise.all([p.waitForEvent('filechooser'), S.locator('.cm-cam button').first().click()]); await ch.setFiles(IMG); await hasta(() => !FT && COMIDA_IA && COMIDA_IA.items, 9000);
  ok('La pista viaja con la foto', JSON.stringify(C.pedidos).includes('guisado de res con papa') && await p.evaluate(() => COMIDA_IA.items[0].nombre) === 'Guisado de res', C.pedidos.length);
  await p.evaluate(() => { COMIDA_IA = null; cerrarModal(); pintarComida(); }); const c0 = await total();
  await abrir1(); [ch] = await Promise.all([p.waitForEvent('filechooser'), S.locator('.cam-ops button[aria-label="Elegir de la galería"]').click()]); await ch.setFiles(IMG); await hasta(() => !FT && COMIDA_IA && COMIDA_IA.items, 9000); await p.evaluate(() => cerrarModal());
  await K.locator('.iacard .btn', { hasText: 'Agregar +' }).click(); await p.waitForTimeout(300); const c1 = await total();
  ok('Con foto también se le agrega al mismo registro', c1.n === c0.n && c1.k === c0.k + 330, [c0, c1]);
  await p.reload(); await p.waitForTimeout(1000); ok('Todo sigue al volver a abrir', (await total()).k === c1.k && await p.evaluate(() => DATA.comidas[0].t === 'Desayuno de siempre'));
  ok('Sin errores de página', !errs.length, errs);
  await b.close(); console.log(casos.join('\n')); if (casos.some(x => x[0] === '✗')) process.exitCode = 1;
})().catch(e => { console.log(casos.join('\n')); console.error(e); process.exit(1); });
