// v13.2: el consejo del peso sigue tu objetivo, las calorías se ajustan con tu peso real y la app avisa cuando un ejercicio se estanca.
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
  // Arma 3 semanas: peso con cierto cambio por semana, comida cerca (o lejos) de la meta y series
  const arma = o => p.evaluate(o => {
    const b = leerLocal(), d = n => sumarDias(hoy(), -n); b.perfil = Object.assign({}, b.perfil, o.perfil); b.pesos = {}; b.series = []; b.inicio = d(40);
    for (let i = 0; i <= 21; i++) b.pesos[d(i)] = Math.round((o.peso - o.sem * i / 7 + (i % 2 ? 0.2 : -0.2)) * 10) / 10;
    const m = PLAN.metas(b.perfil), c = nutCfg(); c.metas = { k: m.k, c: m.c, f: m.f, fib: m.fib }; guardarNut(c); b.cfg.metaProteina = m.p; b.prot = {}; for (let i = 1; i <= 7; i++) b.prot[d(i)] = { g: o.prot || 150, detalle: '' };
    for (let i = 1; i <= 14; i++) LS.set('gym_prot_' + d(i), [nuevoRegistro({ n: 'Todo el día', q: null, src: 'ia', p: o.prot || 150, c: 200, f: 60, k: m.k + (o.come || 0), fib: 20 })]);
    (o.series || []).forEach(x => x[1].forEach((w, i) => { const dia = d((x[1].length - i) * 3), nom = DATA.exercises.find(e => e.ejercicio === x[0]).name; b.series.push({ uid: x[0] + i, name: nom, day: dia, ts: Date.parse(dia + 'T18:00:00'), unit: 'kg', sets: [1, 2, 3].map(() => ({ w: w, r: 10, t: 'T' })), rpe: null, notas: '' }); }));
    guardarLocal(b); LS.del('gym_cfg_kcalPlan'); LS.del('gym_descarga'); KCAL_VISTO = ''; DATA = datosLocales(); LS.set('gym_data', DATA); verTab('Comida'); return m.k;
  }, o);
  const kcal = () => p.evaluate(() => metasHoy().k), ritmo = async () => { await p.evaluate(() => { PTAB = 'Cuerpo'; verTab('Progreso'); }); await p.waitForTimeout(250); return p.locator('.ritmo').innerText(); };
  const FLACO = { objetivo: 'musculo', peso: 65, pesoMeta: 72 }, GORDO = { objetivo: 'grasa', peso: 90, pesoMeta: 80 };
  /* ----- Quiere ganar músculo ----- */
  let k = await arma({ perfil: FLACO, peso: 65, sem: 0.13 }); let t = await ritmo();
  ok('Quieres subir y subes: dice que vas bien, no que comas menos', /Buen ritmo: subes/.test(t) && /subir/.test(t) && !/menos/.test(t), t.slice(0, 260)); await foto('ob1-sube');
  ok('Y tus calorías no se tocan', await kcal() === k && await p.evaluate(() => { verTab('Comida'); return !document.querySelector('.kcal-aj'); }));
  k = await arma({ perfil: FLACO, peso: 65, sem: 0 }); let n = await kcal(); t = await K.locator('.kcal-aj').innerText();
  ok('Quieres subir y no te mueves: sube tus calorías y explica por qué', n >= k + 100 && n <= k + 150 && /buscas subir/.test(t) && /no se movió/.test(t), [k, n, t]); await foto('ob2-ajuste');
  await p.reload(); await p.waitForTimeout(1000); await p.evaluate(() => verTab('Comida')); ok('No lo vuelve a ajustar cada vez que abres', await kcal() === n);
  await p.evaluate(() => abrirMetas()); ok('En tus metas dice que salen de tu objetivo', /Salen de tu objetivo/.test(await S.innerText())); await p.evaluate(() => cerrarModal());
  await K.locator('.kcal-aj .btn', { hasText: 'Dejar' }).click(); await p.waitForTimeout(200); ok('Puedes dejar las de antes', await kcal() === k && await K.locator('.kcal-aj').count() === 0);
  /* ----- Quiere bajar ----- */
  k = await arma({ perfil: GORDO, peso: 90, sem: 0 }); ok('Quieres bajar y no bajas: quita un poco', await kcal() <= k - 100 && await kcal() >= k - 150, [k, await kcal()]);
  t = await ritmo(); ok('El consejo también busca bajar', /Vas lento para bajar/.test(t), t.slice(0, 200));
  k = await arma({ perfil: GORDO, peso: 90, sem: 0, come: 500 }); ok('Si comes de más, no las baja: te dice que te acerques a tu meta', await kcal() === k && /Primero acércate/.test(await K.locator('.kcal-aj').innerText()), await K.locator('.kcal-aj').innerText());
  await K.locator('.kcal-aj .btn', { hasText: 'Entendido' }).click(); ok('«Entendido» quita el aviso', await K.locator('.kcal-aj').count() === 0);
  k = await arma({ perfil: { objetivo: 'fuerza', peso: 90, pesoMeta: 80 }, peso: 80.3, sem: -0.4 }); ok('Al llegar a tu peso meta, deja de recortar', await kcal() > k && /peso meta/.test(await K.locator('.kcal-aj').innerText()), [k, await kcal()]);
  await p.evaluate(() => { const c = nutCfg(); c.metas = { k: 2222, c: 200, f: 70 }; guardarNut(c); KCAL_VISTO = ''; pintarComida(); }); ok('Las que pusiste a mano no se tocan', await kcal() === 2222);
  /* ----- Estancados ----- */
  const dos = await p.evaluate(() => PLAN.CATALOGO.filter(e => !e.sinPeso && !e.asistida && !e.mas).slice(0, 4).map(e => e.ejercicio));
  await arma({ perfil: FLACO, peso: 65, sem: 0.13, prot: 60, series: [[dos[0], [40, 42, 42, 42, 42, 42]], [dos[1], [40, 42, 44, 46, 48, 50]], [dos[2], [20, 22, 24, 26, 28, 30]]] });
  await p.evaluate(() => { PTAB = 'Semana'; verTab('Progreso'); }); await p.waitForTimeout(250); t = await p.locator('.estanca').innerText();
  ok('Dice cuál se estancó y qué hacer', t.includes(dos[0]) && !t.includes(dos[1]) && /series de|repeticiones/.test(t), t); ok('Si comes poca proteína, eso va primero', /Empieza por la proteína/.test(t)); await foto('ob3-estancado');
  await p.evaluate(() => verTab('Entrenar')); await p.waitForTimeout(250); const V = p.locator('#vEntrenar'); ok('Al ir a entrenar también avisa', /1 ejercicio/.test(await V.innerText()) && /Estancado/i.test(await V.innerText())); await foto('ob4-entrenar');
  await arma({ perfil: FLACO, peso: 65, sem: 0.13, series: [[dos[0], [40, 42, 42, 42, 42, 42]], [dos[1], [40, 42, 42, 42, 42, 42]], [dos[2], [20, 22, 24, 26, 28, 30]]] });
  await p.evaluate(() => { PTAB = 'Semana'; verTab('Progreso'); }); await p.locator('.btn', { hasText: 'Hacerla esta semana' }).click(); await p.waitForTimeout(250);
  ok('Con la mitad estancados propone la semana ligera, y se activa', await p.evaluate(() => descargaActiva()) && await p.locator('.btn', { hasText: 'Hacerla esta semana' }).count() === 0);
  ok('Sin errores de página', !errs.length, errs);
  await b.close(); console.log(casos.join('\n')); if (casos.some(x => x[0] === '✗')) process.exitCode = 1;
})().catch(e => { console.log(casos.join('\n')); console.error(e); process.exit(1); });
