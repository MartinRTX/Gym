// v12.10: quitar un ejercicio con la rutina ya empezada (desde el ejercicio abierto, desde Editar y desde su menú), y
// guardar un ejercicio nuevo en la hoja cuando la hoja tarda en contestar.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 500) : ''));
const PERFIL = { objetivo: 'musculo', nombre: 'Aarón', edad: '26', sexo: 'h', peso: 84, talla: 176, cuerpo: 2, meta: 1, pesoMeta: 78, zonas: ['brazos'], exp: 1, dias: [1, 2, 3, 4, 5, 6], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
(async () => {
  const b = await chromium.launch();
  process.on('unhandledRejection', e => { console.log(casos.join('\n')); console.log('✗ se detuvo · ' + e); process.exit(1); });
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, hasTouch: true });
  await ctx.route('https://**', r => r.abort()); ctx.setDefaultTimeout(5000);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(500);
  await p.evaluate(r => { Object.assign(BN.r, r); bnTerminar(); }, PERFIL); await p.waitForTimeout(1500);
  const V = p.locator('#vEntrenar'), toca = async (sel, t) => { await (t ? V.locator(sel, { hasText: t }) : V.locator(sel)).first().click(); await p.waitForTimeout(200); }, rut = () => p.evaluate(() => rutinaHoy());
  await toca('.dia-op', 'Pierna'); await toca('.dia-atajo.pri'); await toca('.btn', 'Empezar');
  let r = await rut(); const total = r.ej.length, [a, b2, c] = r.ej;
  ok('la rutina empezó con varios ejercicios', r.empezada && total >= 4, total);

  // 1. Desde el ejercicio abierto
  await p.evaluate(n => diaAbrir(n), a); await p.waitForTimeout(300);
  const nomA = await p.evaluate(n => exDe(n).ejercicio, a);
  ok('con un ejercicio abierto sale «Quitar … de la rutina»', await V.locator('.dia-saltar.quitar').isVisible() && (await V.locator('.dia-saltar.quitar').innerText()).includes(nomA));
  await toca('.dia-saltar.quitar'); r = await rut();
  ok('al quitarlo sale de la rutina y vuelves a la lista', !r.ej.includes(a) && r.ej.length === total - 1 && r.ver === '' && await V.locator('.dia-h2').first().isVisible(), { ver: r.ver, n: r.ej.length });
  await p.evaluate(() => pintarEntrenar()); await p.waitForTimeout(200);
  ok('no regresa solo al volver a pintar', !(await rut()).ej.includes(a));
  await p.locator('#toast button', { hasText: 'Deshacer' }).click(); await p.waitForTimeout(200); r = await rut();
  ok('«Deshacer» lo regresa a su lugar', r.ej[0] === a && r.ej.length === total, r.ej.slice(0, 2));

  // 2. Desde Editar, con un botón «Quitar» con texto
  await toca('.dia-h2 .link', 'Editar');
  await V.locator('.dia-fila .cuerpo').nth(1).click(); await p.waitForTimeout(200);
  ok('en Editar, al tocar uno sale «Quitar» junto a Cambiar, Subir y Bajar', await V.locator('.dia-fila .mas button', { hasText: 'Quitar' }).isVisible());
  await V.locator('.dia-fila .mas button', { hasText: 'Quitar' }).click(); await p.waitForTimeout(200); r = await rut();
  ok('Quitar en Editar lo saca de la rutina', !r.ej.includes(b2) && r.ej.length === total - 1);
  await toca('.dia-h2 .link', 'Listo');

  // 3. Desde el menú del ejercicio (los tres puntos)
  await p.evaluate(n => { diaAbrir(n); }, c); await p.waitForTimeout(300);
  await p.evaluate(n => menuEjercicio(n), c).catch(() => {}); await p.waitForTimeout(250);
  const enMenu = await p.locator('#sheet').innerText().catch(() => '');
  ok('el menú del ejercicio trae «Quitar de la rutina»', /Quitar de la rutina/.test(enMenu));
  if (/Quitar de la rutina/.test(enMenu)) { await p.locator('#sheet [data-click]', { hasText: 'Quitar de la rutina' }).first().click(); await p.waitForTimeout(250); }
  r = await rut();
  ok('desde el menú también sale de la rutina', !r.ej.includes(c));

  // 4. Con una serie hecha ya no se ofrece quitarlo (se termina sin medir)
  const d = r.ej[0];
  await p.evaluate(n => { diaAbrir(n); state[n].sets[0].ok = true; pintarEntrenar(); }, d); await p.waitForTimeout(300);
  ok('con una serie hecha no sale «Quitar de la rutina»', !(await V.locator('.dia-saltar.quitar').count()));

  // 5. Ejercicio nuevo con hoja: si la hoja tarda pero sí lo guardó, cuenta como guardado
  const res = await p.evaluate(async () => {
    const real = { api: apiPost, act: actualizar, local: DATA.local };
    let llamadas = 0;
    window.apiPost = async () => { llamadas++; throw new Error('tiempo'); };
    window.actualizar = async () => { if (!DATA.exercises.some(e => e.ejercicio === 'Patada en maquina')) { const e = Object.assign({}, DATA.exercises.find(x => x.group === 'Legs'), { name: 'Legs: Patada en maquina', ejercicio: 'Patada en maquina', propio: true }); DATA.exercises.push(e); state[e.name] = nuevoEstado(e, false, ''); } };
    DATA.local = false;
    abrirNuevo(); Object.assign(NUEVO, { paso: 'ficha', error: 'No se guardó: tu hoja tardó demasiado' }); Object.assign(NUEVO.f, { nombre: 'Patada en maquina', musculo: 'Glúteos', modalidad: 'Placas' });
    pintarNuevo(); await guardarNuevo();
    const r = { llamadas, error: NUEVO && NUEVO.error, tiene: DATA.exercises.some(e => e.ejercicio === 'Patada en maquina') };
    // Ahora la hoja tarda y NO lo guardó: mensaje claro, botón listo para reintentar
    window.actualizar = async () => {};
    abrirNuevo(); Object.assign(NUEVO, { paso: 'ficha' }); Object.assign(NUEVO.f, { nombre: 'Otro nuevo', musculo: 'Glúteos', modalidad: 'Placas' }); pintarNuevo(); await guardarNuevo();
    r.error2 = NUEVO.error; r.guardando2 = NUEVO.guardando; r.boton = document.querySelector('#nuevo .btn.block, .btn.block[data-click*=guardarNuevo]') ? document.querySelector('[data-click*=guardarNuevo]').textContent : '';
    window.apiPost = real.api; window.actualizar = real.act; DATA.local = real.local;
    return r;
  });
  ok('hoja lenta pero sí guardó: cuenta como guardado, sin error', res.llamadas === 1 && res.tiene && !res.error, res);
  ok('hoja lenta y no guardó: dice que se puede reintentar sin duplicar y el botón ya no dice «Guardando…»', /otra vez \(no se duplica\)/.test(res.error2) && !res.guardando2 && !/Guardando/.test(res.boton), res);
  // 6. Foto de máquina nueva: dos botones, cámara (de entrada) o galería
  await p.evaluate(() => abrirNuevo()); await p.waitForTimeout(300);
  const ori = p.locator('#sheet .nv-origen button');
  ok('al agregar máquina nueva salen «Tomar con la cámara» y «Elegir de la galería»', await ori.count() === 2 && /cámara/.test(await ori.nth(0).innerText()) && /galería/.test(await ori.nth(1).innerText()));
  ok('de entrada está la cámara', await ori.nth(0).getAttribute('aria-pressed') === 'true');
  const cap = async () => { const fc = p.waitForEvent('filechooser', { timeout: 2000 }).catch(() => null); await p.locator('#sheet .nv-foto > button').first().click(); await fc; return p.evaluate(() => $('fotoNuevo').getAttribute('capture')); };
  ok('con la cámara, la foto pide la cámara trasera', await cap() === 'environment');
  const abre = async i => { const fc = p.waitForEvent('filechooser', { timeout: 2000 }).catch(() => null); await p.locator('#sheet .nv-origen button').nth(i).click(); const c = await fc; return { abrio: !!c, capture: await p.evaluate(() => $('fotoNuevo').getAttribute('capture')) }; };
  const cam = await abre(0);
  ok('tocar «Tomar con la cámara» abre la cámara de una vez', cam.abrio && cam.capture === 'environment', cam);
  const gal = await abre(1);
  ok('tocar «Elegir de la galería» abre la galería de una vez', gal.abrio && gal.capture === null, gal);
  ok('con galería, la foto abre la galería (sin cámara)', await p.locator('#sheet .nv-origen button').nth(1).getAttribute('aria-pressed') === 'true' && await cap() === null);
  ok('sin errores', !errs.length, errs);
  console.log(casos.join('\n'));
  await b.close();
})();
