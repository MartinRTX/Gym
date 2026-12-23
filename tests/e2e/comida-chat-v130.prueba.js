// v13.0: la foto de comida siempre dice en qué va (y no se pierde), lo sencillo se calcula al instante, el buscador encuentra
// platillos y el chat flotante ve la pantalla. Gemini está simulado (sin hoja, con clave de mentira).
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const path = require('path'), IMG = path.join(__dirname, '..', '..', 'icon-512.png');
const FOTOS = process.env.FOTOS || '', TEMA = process.env.TEMA || 'light';
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 300) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Aarón', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 3, 4, 5, 6], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
const PLATO = { tipo: 'comida', seguro: 'media', duda: '¿Es pechuga o muslo?', items: [{ nombre: 'Pollo a la plancha', gramos: 150, g: 44, c: 0, f: 5, k: 220, fib: 0, piezas: null, g_pieza: null, ingredientes: [], nota: '1 pieza' },
  { nombre: 'Arroz blanco', gramos: 160, g: 4, c: 45, f: 0, k: 208, fib: 1, piezas: null, g_pieza: null, ingredientes: [], nota: '1 taza' }], consejo: 'Buen plato' };
const TEXTO = { items: [{ nombre: 'Guisado de mi mamá', gramos: 250, g: 25, c: 20, f: 12, k: 290, fib: 3, ingredientes: [], nota: '1 plato' }], duda: '¿Llevaba papa?', consejo: '' };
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
  await p.evaluate(() => verTab('Comida')); await p.waitForTimeout(300); await foto('1-sin-ia', true);
  // Chat sin IA conectada
  await p.click('#charlaBtn'); await p.waitForTimeout(200);
  ok('Sin IA, el chat dice cómo conectarla', /conectes la IA/.test(await p.innerText('#charlaHoja')) && await p.locator('#charlaHoja .btn', { hasText: 'Conectar la IA' }).count() === 1);
  await p.click('#charlaHoja .cerrar');
  await p.evaluate(() => { LS.set('gym_ia_key', 'clave-de-gemini-de-mentira-0123456789'); DATA.ia = true; ESPERAS_IA.splice(0, 3, 900, 900, 900); pintarComida(); });

  /* ----- Al instante ----- */
  await p.fill('#iaComida', '3 tacos de asada y una coca'); await p.click('.fila-ia .btn'); await p.waitForTimeout(250);
  let it = await p.evaluate(() => COMIDA_IA.items && COMIDA_IA.items.map(x => [x.nombre, x.piezas, x.gramos, x.k]));
  ok('«3 tacos de asada y una coca» se calcula al instante, sin preguntarle a la IA', !!it && it.length === 2 && it[0][1] === 3 && it[0][2] === 240 && it[1][2] === 355 && C.pedidos.length === 0, it);
  await foto('2-instante', true);
  C.responde = () => [200, TEXTO];
  await p.click('text=Preguntarle a la IA'); await hasta(() => COMIDA_IA && COMIDA_IA.items && COMIDA_IA.items[0].nombre === 'Guisado de mi mamá');
  ok('Se le puede preguntar a la IA de todos modos', C.pedidos.length === 1);
  ok('Si la IA tiene una duda, la pregunta y se contesta ahí', /Llevaba papa/.test(await p.innerText('.iacard')) && await p.locator('#iaNota').count() === 1);
  await p.fill('#iaNota', 'no llevaba papa, era chico'); await p.click('.ft-corr .btn'); await p.waitForTimeout(500);
  ok('Lo que le explicas se suma a lo que escribiste', /tacos de asada y una coca\. no llevaba papa, era chico/.test(JSON.stringify(C.pedidos.slice(-1)[0].c)));
  ok('Con detalles ("sin tortilla", "la mitad") contesta la IA', await p.evaluate(() => ['tacos sin tortilla', 'la mitad de una pizza', 'milanesa con papas y una cosa rara', 'algo rico'].every(t => comidaAlInstante(t) === null)));
  ok('«huevos con frijoles y 2 tortillas» son tres cosas', await p.evaluate(() => { const r = comidaAlInstante('huevos con frijoles y 2 tortillas'); return !!r && r.items.length === 3 && r.items[2].piezas === 2; }));
  // Un modelo trabado no te hace esperar: se le pregunta a otro
  await p.evaluate(() => descartarComidaIA()); C.pedidos.length = 0;
  await p.evaluate(() => { const g = gemini1; window.__g = g; gemini1 = (a, c, m, t, k) => m === MODELOS_IA[0] ? new Promise(() => {}) : g(a, c, m, t, k); });
  const t0 = Date.now(); await p.fill('#iaComida', 'lo que hizo mi mamá ayer'); await p.click('.fila-ia .btn');
  await hasta(() => COMIDA_IA && COMIDA_IA.items, 12000);
  ok('Si un modelo se traba, contesta otro en segundos', await p.evaluate(() => !!(COMIDA_IA && COMIDA_IA.items)) && Date.now() - t0 < 9000, Date.now() - t0);
  await p.evaluate(() => { gemini1 = window.__g; descartarComidaIA(); });

  /* ----- El buscador ----- */
  await p.evaluate(() => abrirBuscador()); await p.waitForTimeout(700);
  await p.fill('#busNut', 'cebiche'); await p.waitForTimeout(250);
  ok('El buscador encuentra platillos aunque vengan mal escritos', /^Ceviche/.test(await p.locator('#busRes .bres .nm').first().innerText()));
  await foto('3-buscador');
  await p.fill('#busNut', 'zapateado de quelonio'); await p.waitForTimeout(250);
  const conIA = p.locator('#busRes .btn', { hasText: 'con la IA' });
  ok('Lo que no está se calcula con la IA desde ahí mismo', await conIA.count() === 1);
  await conIA.click(); await hasta(() => COMIDA_IA && COMIDA_IA.items);
  ok('Y el resultado sale en Comida', await p.evaluate(() => TAB === 'Comida' && COMIDA_IA.texto === 'zapateado de quelonio' && !!COMIDA_IA.items && !$('modal').classList.contains('show')));
  await p.evaluate(() => descartarComidaIA());

  /* ----- La foto ----- */
  let n = 0; C.pedidos.length = 0; C.tarda = 500;
  C.responde = c => (/Primero decide/.test(JSON.stringify(c)) && ++n > 3 ? [200, PLATO] : [503, 'The model is overloaded']);
  await p.evaluate(() => abrirCamara()); await p.waitForTimeout(150); await foto('4-camara');
  ok('La cámara ofrece cámara, galería, código y a mano', await p.locator('.cm-cam button').count() === 4);
  const elegir = async () => { const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.cm-cam button').first().click()]); await ch.setFiles(IMG); };
  await elegir(); await p.waitForTimeout(400);
  ok('Al tomar la foto se ve que la está leyendo', /viendo tu foto/.test(await p.innerText('#ftHoja'))); await foto('5-leyendo');
  ok('Mientras tanto la app no se recarga', await p.evaluate(() => ocupado() && fotoOcupada()));
  const espero = await hasta(() => FT && FT.fase === 'espera', 8000); const porque = await p.innerText('#ftHoja');
  ok('Con la IA saturada lo dice y espera para reintentar', espero && /ocupada|satura/i.test(porque), porque.slice(0, 120)); await foto('6-espera');
  await p.evaluate(() => cerrarFT()); await p.waitForTimeout(150);
  ok('Si cierras la ventana, sigue y se ve en Comida', await p.locator('#ftCard').count() === 1); await foto('7-tarjeta', true);
  await hasta(() => COMIDA_IA && COMIDA_IA.items, 12000);
  ok('Reintenta sola hasta dar el resultado', await p.evaluate(() => !!COMIDA_IA && COMIDA_IA.items.length === 2 && COMIDA_IA.deFoto && !$('ftCard')));
  ok('Avisa que es aproximado y pregunta su duda', /aproximado/.test(await p.innerText('.iacard')) && /pechuga o muslo/.test(await p.innerText('.iacard')));
  await foto('8-resultado', true);
  await p.fill('#ftNota', 'es muslo'); await p.click('.ft-corr .btn'); await hasta(() => !FT && COMIDA_IA && COMIDA_IA.items, 9000);
  ok('Corregir vuelve a mandar la foto con tu nota', /es muslo/.test(JSON.stringify(C.pedidos.slice(-1)[0].c)));
  await p.evaluate(() => { cerrarModal(); agregarComidaIA(); }); await p.waitForTimeout(200);
  // Falla de verdad: la foto no se pierde
  C.responde = () => [503, 'overloaded']; C.tarda = 0;
  await p.evaluate(() => abrirCamara()); await elegir(); await hasta(() => FT && FT.fase === 'error', 15000);
  const h = await p.innerText('#ftHoja'); ok('Si no se puede, dice qué pasó y guarda la foto', /Intentar otra vez|Volver a intentar/i.test(h), h.slice(0, 160)); await foto('9-error');
  await p.reload(); await p.waitForTimeout(1500); await p.evaluate(() => verTab('Comida')); await p.waitForTimeout(300);
  ok('Aunque se cierre la app, la foto sigue ahí', await p.locator('#ftCard img').count() === 1); await foto('10-error-tarjeta', true);
  C.responde = () => [200, PLATO];
  await p.locator('#ftCard .btn', { hasText: /ntentar/ }).click(); await hasta(() => COMIDA_IA && COMIDA_IA.items, 9000);
  ok('Y se puede volver a intentar sin tomarla otra vez', await p.evaluate(() => !!(COMIDA_IA && COMIDA_IA.items)));
  await p.evaluate(() => { cerrarModal(); descartarComidaIA(); LS.set('gym_foto_espera', { t: Date.now(), tipo: 'comida' }); });
  await p.reload(); await p.waitForTimeout(1500); await p.evaluate(() => verTab('Comida')); await p.waitForTimeout(300);
  ok('Si el celular cerró la app con la cámara abierta, lo dice', /cerró la app/.test(await p.innerText('#vComida')));
  await p.evaluate(() => { olvidarFT(); prot = ['b:huevo'].map(() => nuevoRegistro({ n: 'Huevo revuelto con jamón', q: 150, u: 'g', src: 'ia', p: 18, c: 3, f: 14, k: 210, fib: 0 })); agregarAProt([nuevoRegistro({ n: 'Avena con leche', q: 250, u: 'g', src: 'ia', p: 11, c: 36, f: 7, k: 250, fib: 4 })], ['desayuno']); cambiarProt(); pintarComida(); });
  await foto('11-dia', true);
  await p.evaluate(() => { if (typeof abrirAgregar === 'function') abrirAgregar('comida'); }); await foto('12-agregar'); await p.evaluate(() => cerrarModal());

  /* ----- El chat ----- */
  for (const t of ['Entrenar', 'Comida', 'Progreso', 'Musculos', 'Reloj']) {
    await p.evaluate(t => verTab(t), t); await p.waitForTimeout(350);
    const v = await p.evaluate(() => { const r = $('charlaBtn').getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { w: r.width, b: r.bottom, nav: $('nav').getBoundingClientRect().top, mio: !!e && !!e.closest('#charlaBtn'), pie: (document.querySelector('#v' + TAB + ' .dia-pie') || { getBoundingClientRect: () => ({ top: 9999 }) }).getBoundingClientRect().top }; });
    ok('El globo está en ' + t + ' y no tapa la barra ni el botón de abajo', v.w >= 48 && v.mio && v.b <= v.nav && v.b <= v.pie, v);
    await foto('13-' + t);
  }
  C.pedidos.length = 0; C.responde = () => [200, 'Llevas **29 g** de proteína.\n- Come pollo\n- Toma leche <img src=x onerror=alert(1)>'];
  await p.evaluate(() => verTab('Comida')); await p.click('#charlaBtn'); await foto('14-chat');
  ok('El chat dice qué pantalla ve', /Comida/.test(await p.innerText('#charlaHoja header')));
  await p.fill('#charlaTxt', '¿Qué es este número?'); await p.click('.charla-ok'); await p.waitForTimeout(600);
  const env = JSON.stringify((C.pedidos[0] || {}).c || '');
  ok('Manda lo que se ve en la pantalla y tus datos', /a_la_vista/.test(env) && /Avena con leche/.test(env) && /¿Qué es este número\?/.test(env) && /comida_hoy/.test(env), env.length);
  ok('No manda claves', !/clave-de-gemini/.test(env));
  ok('La respuesta sale con formato y sin HTML ajeno', await p.locator('.msj.resp b').innerText() === '29 g' && await p.locator('.msj.resp li').count() === 2 && await p.locator('.msj img').count() === 0);
  await foto('15-respuesta');
  await p.click('#charlaHoja .cerrar'); await p.evaluate(() => verTab('Progreso')); await p.click('#charlaBtn'); await p.fill('#charlaTxt', '¿Y aquí?'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
  const c2 = C.pedidos[1].c; ok('Cambias de pestaña y ve la nueva, sin olvidar lo platicado', /Progreso/.test(c2.contents.slice(-1)[0].parts[0].text) && c2.contents.length === 3);
  C.responde = () => [400, 'algo malo']; await p.fill('#charlaTxt', 'otra'); await p.click('.charla-ok'); await hasta(() => CH.error, 9000);
  ok('Si falla, lo dice y se puede reintentar', await p.locator('.msj.mal .link').count() === 1); await foto('16-chat-error');
  C.responde = () => [200, 'Ya']; await p.click('.msj.mal .link'); await hasta(() => CH.msgs.length === 6);
  ok('Al reintentar no repite la pregunta', await p.evaluate(() => CH.msgs.length === 6 && !CH.error));
  await p.reload(); await p.waitForTimeout(1200); ok('La plática se queda guardada', await p.evaluate(() => CH.msgs.length === 6));
  await p.click('#charlaBtn'); await p.click('#charlaHoja header .link'); await p.waitForTimeout(200);
  ok('Se puede borrar', await p.evaluate(() => CH.msgs.length === 0)); await p.click('#charlaHoja .cerrar');
  // Arrastrar el globo
  await p.waitForTimeout(200); const r = await p.locator('#charlaBtn').boundingBox(); await p.mouse.move(r.x + 27, r.y + 27); await p.mouse.down(); await p.mouse.move(60, 400, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(400);
  const r2 = await p.locator('#charlaBtn').boundingBox(); ok('El globo se arrastra y se queda de ese lado', r2.x < 40 && Math.abs(r2.y + 27 - 400) < 30 && !await p.evaluate(() => $('charla').classList.contains('show')), r2);
  ok('Sin errores de página', !errs.length, errs);
  await b.close(); console.log(casos.join('\n'));
})().catch(e => { console.log(casos.join('\n')); console.error(e); process.exit(1); });
