// v13.7: te equivocaste de rutina. Se puede quitar, volver a la que tenías y deshacer; lo registrado no se toca. FOTOS=carpeta
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 400) : ''));
(async () => {
  const b = await chromium.launch();
  try {
    const D = JSON.parse(JSON.stringify(require('./datos.js'))); D.scriptVersion = '9.4'; D.motorFirma = require('../../motor.js').firmaProgresion(); D.maquinas = [];
    const hace = n => { const d = new Date(); d.setDate(d.getDate() - n); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); };
    D.exercises.forEach((e, i) => { const n = 3 + i % 2 * 4; e.hist = [{ d: hace(n), e1: 100 }]; e.lastWhen = hace(n); });
    const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, colorScheme: 'dark', deviceScaleFactor: process.env.FOTOS ? 2 : 1 }); ctx.setDefaultTimeout(6000);
    await ctx.addInitScript(d => { if (localStorage.getItem('gym_api')) return; const s = (k, v) => localStorage.setItem(k, JSON.stringify(v));
      s('gym_api', 'https://script.google.com/macros/s/MOCK/exec'); s('gym_key', 'demo'); s('gym_bienvenida', true); s('gym_tour', true); s('gym_data', d); s('gym_cfg_flujoDia', true); }, D);
    await ctx.route('https://script.google.com/**', r => { const q = JSON.parse(r.request().postData() || '{}'); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: q.action === 'data' ? D : q.action === 'batch' ? q.args[0].map(o => ({ id: o.id, ok: true })) : [] }) }); });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'index.html'); await p.waitForTimeout(1200);
    const V = p.locator('#vEntrenar'), rut = () => p.evaluate(() => rutinaHoy()), toca = async (s, t) => { await V.locator(s, t ? { hasText: t } : undefined).first().click(); await p.waitForTimeout(250); };
    const foto = n => process.env.FOTOS ? p.screenshot({ path: process.env.FOTOS + '/' + n + '.png' }) : null, deshacer = async () => { await p.locator('button', { hasText: /^Deshacer$/ }).last().click(); await p.waitForTimeout(300); };
    ok('Empieza preguntando qué entrenar, sin nada que quitar', /Qué vamos a entrenar/.test(await V.innerText()) && !/Quitar esta rutina/.test(await V.innerText()));

    // 1. Lo que pasó: sugerida por error y regresar
    await toca('.dia-op', 'Pull'); await toca('.dia-atajo', 'Rutina sugerida');
    const pull = await rut(); ok('La sugerida se arma', pull.tipo === 'Pull' && pull.ej.length > 1 && !pull.previa);
    await toca('.dia-volver'); await toca('.dia-volver');
    ok('Al regresar ofrece seguir con ella o quitarla', /Seguir con tu rutina de pull/.test(await V.innerText()) && await V.locator('button', { hasText: 'Quitar esta rutina' }).count() === 1);
    await foto('1-quitar');
    await toca('button', 'Quitar esta rutina');
    ok('Quitarla deja la pantalla como al principio', await rut() === null && /Qué vamos a entrenar/.test(await V.innerText()) && !/Seguir con tu rutina/.test(await V.innerText()));
    await deshacer(); ok('Deshacer la regresa igual', JSON.stringify(await rut()) === JSON.stringify(pull));
    await toca('button', 'Quitar esta rutina'); ok('También se quita desde la rutina', await rut() === null);
    await p.reload(); await p.waitForTimeout(1000); ok('Y no vuelve al abrir la app otra vez', await rut() === null && /Qué vamos a entrenar/.test(await V.innerText()));

    // 2. Tenías una armada y tocaste otra
    await toca('.dia-op', 'Pierna'); await toca('button', 'Armar mi propia rutina');
    await p.evaluate(() => { const r = rutinaHoy(); r.ej = DATA.exercises.filter(e => e.group === 'Legs').slice(0, 3).map(e => e.name).reverse(); guardarRutina(r); irPaso('rutina'); });
    const mia = await rut();
    await toca('.dia-volver'); await toca('.dia-atajo', 'Rutina sugerida');
    ok('Tocar la sugerida ya no pierde la tuya: «Volver a la que tenías»', /Volver a la que tenías: Pierna/.test(await V.innerText()) && (await rut()).previa.ej.join() === mia.ej.join());
    await foto('2-volver');
    await toca('.dia-plan', 'Volver a la que tenías'); ok('Vuelve con tus ejercicios y tu orden', (await rut()).ej.join() === mia.ej.join(), (await rut()).ej);
    ok('Y puedes regresar a la otra', (await rut()).previa.origen === 'sugerida');
    ok('Solo se guarda una anterior', !(await rut()).previa.previa);

    // 3. Pasear por las pasadas no borra la tuya
    await p.evaluate(() => { diaAtras(); diaPasadas(); }); await p.waitForTimeout(200);
    const chips = V.locator('.dia-chips button'), nch = await chips.count(); for (let i = 0; i < nch; i++) { await chips.nth(i).click(); await p.waitForTimeout(100); }
    ok('Ver varios días pasados: la anterior sigue siendo la tuya', nch >= 2 && (await rut()).previa.ej.join() === mia.ej.join(), nch);
    await toca('.dia-plan', 'Volver a la que tenías');

    // 4. Ya empezada por error, sin hacer nada
    await toca('button', 'Empezar'); ok('Empezó', (await rut()).empezada && await p.evaluate(() => sesionActiva()));
    await toca('button', 'Quitar esta rutina');
    ok('Quitarla sin haber hecho nada también para el reloj', await rut() === null && !await p.evaluate(() => sesionActiva()));
    await deshacer(); ok('Deshacer: rutina y reloj', (await rut()).empezada && await p.evaluate(() => sesionActiva()) && await V.locator('.sesbar').count() === 1);

    // 5. Ya con algo registrado
    const A = (await rut()).ej[0];
    await p.evaluate(n => { state[n].sets.forEach(s => { s.w = s.w || 20; s.r = s.r || 10; s.ok = true; }); guardar(n, false, true); OPEN = ''; pintarEntrenar(); }, A); await p.waitForTimeout(500);
    await toca('button', 'Quitar esta rutina');
    ok('Con algo registrado: se va la rutina, no lo que hiciste', await rut() === null && await p.evaluate(n => cardDone(n) && sesion().log.length === 1 && sesionActiva(), A));
    ok('Y lo dice', /Lo que ya hiciste sigue guardado/.test(await p.evaluate(() => document.body.innerText)));
    await toca('.dia-op', 'Push'); await toca('.dia-atajo', 'Rutina sugerida'); ok('Y se puede armar otra', (await rut()).tipo === 'Push');
    // 6. Empezada, y tocas otra sin querer
    await toca('button', 'Empezar'); await toca('button', 'Entrenar otra cosa'); await toca('.dia-op', 'Core'); await toca('.dia-atajo', 'Rutina sugerida');
    ok('Avisa que la otra ya iba empezada', /ya empezada/.test(await V.innerText()));
    await toca('.dia-plan', 'Volver a la que tenías'); ok('Vuelve a donde ibas, entrenando', (await rut()).empezada && (await rut()).tipo === 'Push' && await V.locator('.sesbar').count() === 1);
    ok('Nada se sale de la pantalla', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    ok('Sin errores', !errs.length, errs);
  } catch (e) { ok('La prueba terminó', false, String(e).slice(0, 500)); }
  await b.close(); console.log(casos.join('\n')); process.exit(casos.some(c => c[0] === '✗') ? 1 : 0);
})();
