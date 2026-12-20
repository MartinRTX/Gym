// v11.1: el agente del reloj. «Cómo vas» lee el día que estás viendo (o hoy) contra tu promedio y te dice qué hacer;
// cada dato se toca para saber qué es; la IA lo analiza a fondo si la pides (script 9.1); y tu sesión de fuerza junta
// los músculos de la app (lo que anotaste) con lo que midió el reloj (pulso, kcal, carga).
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const res = []; const ok = (n, c, x) => res.push((c ? '✓ ' : '✗ ') + n + (x !== undefined ? ' · ' + JSON.stringify(x).slice(0, 300) : ''));
const X = '<b data-inyectado="1">X</b>';
const pad = n => String(n).padStart(2, '0');
const clave = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function garminFicticio() {
  const dias = [];
  for (let i = 34; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    dias.push({ f: clave(d), pasos: 8000, fcr: 52, sueno: 7.2, psueno: 78, hrv: 58 + i % 3, hrvs: 58, hrve: 'BALANCED', bbmax: 70, bbmin: 20, estres: 30,
      prof: 1.2, lig: 3.6, rem: 1.4, desp: 0.3, fcm: 150, resp: 14.2, spo2: 96, mint: 25, kcala: 520, pisos: 8, vo2: 51.2 });
  }
  // Hoy: dormiste poco, HRV abajo, pulso arriba y la pila baja → "ve suave". Ayer: todo bien.
  Object.assign(dias[dias.length - 1], { sueno: 5.4, psueno: 52, hrv: 44, fcr: 59, bbmax: 41 });
  Object.assign(dias[dias.length - 2], { sueno: 7.9, psueno: 88, hrv: 66, fcr: 49, bbmax: 86 });
  const ayer = dias[dias.length - 2].f, f = n => dias[dias.length - 1 - n].f;
  return { version: '1.1', hoy: dias[dias.length - 1].f, dias: dias,
    actividades: [{ id: '1', f: ayer, h: '17:30', tipo: 'running', nom: 'Trote', km: 5.1, min: 31, ritmo: '6:05', fc: 148, aer: 3.1 },
      { id: '2', f: ayer, h: '05:52', tipo: 'strength_training', nom: 'Fuerza', min: 70, fc: 112, fcm: 150, kcal: 380, carga: 60, aer: 1.8 },
      { id: '3', f: f(4), h: '05:50', tipo: 'strength_training', nom: 'Fuerza', min: 62, fc: 105, kcal: 300, carga: 45 },
      { id: '4', f: f(6), h: '05:50', tipo: 'strength_training', nom: 'Fuerza', min: 60, fc: 104, kcal: 290, carga: 45 }],
    estado: { ultima: dias[dias.length - 1].f + ' 08:00', ok: true, detalle: '' } };
}
(async () => {
  const b = await chromium.launch();
  const G = garminFicticio(), ayer = G.dias[G.dias.length - 2].f;
  const DATA = JSON.parse(JSON.stringify(require('./datos.js')));
  DATA.scriptVersion = '9.1'; DATA.ia = true;
  DATA.resumen = Object.assign({}, DATA.resumen, { fuerzaDias: [{ k: ayer, g: 'Push', ej: 6, series: 18, ini: '05:58', fin: '07:05', z: { 'Pecho medio': 6, 'Pecho superior': 3, 'Tríceps': 5, 'Deltoide frontal': 2 } }] });
  const IA = { titulo: 'Recuperado y bien entrenado' + X, estado: 'bien', resumen: 'Dormiste 7 h 54 y tu HRV subió a 66 ms.', puntos: [{ dato: 'HRV', texto: 'Arriba de tu promedio de 58.' }],
    recomendacion: 'Sigue igual.', aprende: 'La HRV mide la variación entre latidos.' };
  const pedidos = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(([d]) => { if (location.protocol === 'about:') return; localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"');
    localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true');
    localStorage.setItem('gym_garmin_api', JSON.stringify('https://script.google.com/macros/s/GARMIN/exec')); localStorage.setItem('gym_garmin_key', '"clave-larga-123"'); }, [DATA]);
  await ctx.route('https://script.google.com/**', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    if (r.request().url().includes('/GARMIN/')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: G }) });
    pedidos.push(x);
    const out = x.action === 'data' ? DATA : x.action === 'relojIA' ? IA : x.action === 'batch' ? x.args[0].map(o => ({ id: o.id, ok: true })) : [];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: out }) }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.waitForTimeout(1500);
  await p.evaluate(() => verTab('Reloj')); await p.waitForTimeout(800);
  const txt = sel => p.evaluate(s => (document.querySelector(s) || {}).innerText || '', sel);

  // 1. Hoy: «Cómo vas» junta las señales y dice que vayas suave, con qué hacer
  const cv = await txt('#vReloj .comovas');
  ok('Cómo vas hoy: «Ve suave» con HRV, sueño, pulso y Body Battery', await p.locator('#vReloj .comovas.cuidado').count() === 1 && /Hoy toca ir suave/.test(cv) &&
    /HRV de 44 ms está \d+ % abajo/.test(cv) && /Dormiste 5 h 24/.test(cv) && /ppm arriba/.test(cv) && /Body Battery solo llegó a 41/.test(cv), cv.slice(0, 400));
  ok('Qué te recomiendo: suave si entrenas (o descansar) y dormir antes', /Qué te recomiendo/.test(cv) && /(2–3 en reserva|descansas)/.test(cv) && /30 min antes/.test(cv), cv.slice(-300));
  ok('Va arriba, justo después de los 4 datos', await p.evaluate(() => document.querySelector('#vReloj .comps').nextElementSibling.classList.contains('comovas')));
  // 2. Qué es cada dato: el ¿Qué es? del punto, las complicaciones y los renglones
  await p.locator('#vReloj .cv-puntos .qe').first().click(); await p.waitForTimeout(300);
  const qe = await txt('#sheet');
  ok('¿Qué es? la HRV: qué mide, tu número contra tu promedio, qué es bueno y cómo mejorarlo', /HRV/.test(qe) && /Tu número/.test(qe) && /tu promedio de 30 días/.test(qe) && /Qué es bueno/.test(qe) && /Cómo mejorarlo/.test(qe), qe.slice(0, 300));
  await p.locator('#sheet [data-click="verGrafReloj"]').click(); await p.waitForTimeout(500);
  ok('«Ver 30 días» cierra y pone su gráfica', await p.evaluate(() => RELOJ_GRAF === 'hrv' && !$('modal').classList.contains('show') && /HRV de la noche/.test(document.querySelector('#vReloj .chart .t1').textContent)));
  await p.locator('#vReloj .comp-r').first().click(); await p.waitForTimeout(300);
  ok('Tocar «Sueño» de arriba explica el sueño', /Sueño/.test(await txt('#sheet .t2')) && /7 a 9 horas/.test(await txt('#sheet')));
  await p.evaluate(() => cerrarModal());
  const nq = await p.locator('#vReloj .rsec .qe').count();
  ok('Cada renglón del reloj se puede tocar para saber qué es', nq >= 14, nq);
  ok('Sin sesión de fuerza hoy: no sale la tarjeta', await p.locator('#vReloj .fuerza-r').count() === 0);

  // 3. Ayer: estuvo bien, y la sesión de fuerza junta la app (músculos) con el reloj (pulso, kcal, carga)
  await p.evaluate(() => relojDia(-1)); await p.waitForTimeout(300);
  const cva = await txt('#vReloj .comovas');
  ok('Ayer: «Cómo fue ayer», llegaste recuperado', await p.locator('#vReloj .comovas.bien').count() === 1 && /Cómo fue ayer/.test(cva) && /llegaste recuperado/.test(cva), cva.slice(0, 200));
  const fz = await txt('#vReloj .fuerza-r');
  ok('Tu sesión de fuerza: Push, 6 ejercicios y 18 series de la app', /Push · 6 ejercicios/.test(fz) && /18 series efectivas/.test(fz) && /05:58–07:05/.test(fz), fz.slice(0, 200));
  ok('Con su mapa de músculos (lo que trabajaste pintado)', await p.locator('#vReloj .fuerza-r .cuerpo.mini svg').count() === 2 &&
    await p.locator('#vReloj .fuerza-r .cuerpo.mini [data-m="Pecho medio"]:not(.mz0)').count() >= 1);
  ok('Y lo que midió el reloj: 70 min, FC 112/150, 380 kcal, carga 60 (+33 % vs tus sesiones de fuerza)', /70/.test(fz) && /112\/150/.test(fz) && /380/.test(fz) && /\+33 % vs tus sesiones de fuerza/.test(fz), fz);
  ok('La sesión de fuerza no se repite en «Actividades del día» (solo el trote)', await p.evaluate(() => { const h = [...document.querySelectorAll('#vReloj h2')].find(x => x.textContent === 'Actividades del día');
    const c = h && h.nextElementSibling; return !!c && c.querySelectorAll('.garmin-act').length === 1 && /Carrera/.test(c.textContent); }));

  // 4. La IA a fondo (script 9.1): manda el día con tu promedio y tu sesión; lo que contesta se queda guardado y se muestra como texto
  ok('Botón «Que la IA lo analice a fondo»', await p.locator('#vReloj .cv-boton').count() === 1);
  await p.locator('#vReloj .cv-boton').click(); await p.waitForTimeout(800);
  const pi = pedidos.find(x => x.action === 'relojIA'), paq = pi ? pi.args[0] : {};
  ok('Le manda el día con tu promedio, tu sesión de la app y la del reloj', !!pi && paq.fecha === ayer && paq.dia.HRV.v === 66 && typeof paq.dia.HRV.prom30 === 'number' &&
    paq.entreno.fuerza.grupo === 'Push' && paq.entreno.fuerza_reloj.carga === 60 && paq.lectura.length >= 2, paq && JSON.stringify(paq).slice(0, 300));
  const ia = await txt('#vReloj .cv-ia');
  ok('Muestra lo que dijo: título, puntos, qué hacer y aprende', /Recuperado y bien entrenado/.test(ia) && /Arriba de tu promedio/.test(ia) && /Qué hacer/.test(ia) && /Aprende/.test(ia), ia.slice(0, 200));
  ok('Lo de la IA se muestra como texto', (await p.$$('[data-inyectado]')).length === 0);
  ok('Se guarda por día en el celular', await p.evaluate(k => !!(LS.get('gym_reloj_ia', {})[k] || {}).titulo, ayer));
  const n1 = pedidos.filter(x => x.action === 'relojIA').length;
  await p.evaluate(() => { relojDia(1); relojDia(-1); }); await p.waitForTimeout(200);
  ok('Al volver a ese día no la vuelve a pedir', pedidos.filter(x => x.action === 'relojIA').length === n1 && /Recuperado/.test(await txt('#vReloj .cv-ia')));
  ok('Con un script anterior a 9.1 no sale el botón', await p.evaluate(() => { const v = DATA.scriptVersion; DATA.scriptVersion = '9.0'; relojDia(1);
    const r = !document.querySelector('#vReloj .cv-boton'); DATA.scriptVersion = v; pintarReloj(); return r; }));

  // 5. Hoy con sesión en la app y en el reloj: se empatan; y en Músculos de hoy aparece lo que midió el reloj
  await p.evaluate(() => {
    const e = DATA.exercises.find(x => (x.zonas || []).length && /^Push/.test(x.name));
    LS.set('gym_ses_' + hoy(), { start: Date.now() - 3600e3, ended: false, log: [{ name: e.name, ej: e.ejercicio, unit: 'lb', ts: Date.now(), sets: [1, 2, 3].map(() => ({ w: 50, r: 10, t: 'T' })) }] });
    GARMIN.actividades.push({ id: '9', f: hoy(), h: '06:00', tipo: 'strength_training', nom: 'Fuerza', min: 50, fc: 120, fcm: 160, kcal: 300, carga: 55 });
    RELOJ_DIA = hoy(); pintarReloj();
  });
  await p.waitForTimeout(200);
  const fh = await txt('#vReloj .fuerza-r');
  ok('Hoy: tu sesión de la app (3 series) con lo del reloj (FC 120/160)', /3 series efectivas/.test(fh) && /120\/160/.test(fh) && /de la app/.test(fh), fh.slice(0, 200));
  ok('Hoy ya entrenaste: la recomendación cambia', /Ya entrenaste/.test(await txt('#vReloj .comovas')));
  await p.evaluate(() => verTab('Musculos')); await p.waitForTimeout(300);
  const rm = await txt('#vMusculos .reloj-mus');
  ok('Músculos de hoy: «Tu reloj midió esta sesión» con minutos, pulso, kcal y carga', /Tu reloj midió esta sesión/.test(rm) && /50 min/.test(rm) && /FC 120\/160/.test(rm) && /carga 55/.test(rm), rm);
  await p.locator('#vMusculos .reloj-mus').click(); await p.waitForTimeout(300);
  ok('Tocarlo te lleva al Reloj', await p.evaluate(() => TAB === 'Reloj'));
  await p.screenshot({ path: process.env.E2E_CAPTURA || '/tmp/reloj-v111.png', fullPage: true });
  // v12.10: Actividades recientes: las 3 más nuevas y «Ver todas»
  await p.evaluate(() => { GARMIN.actividades = GARMIN.actividades.concat([5, 6, 7, 8].map(i => ({ id: 'x' + i, f: '2020-01-0' + i, h: '06:00', tipo: 'strength_training', nom: 'Fuerza', min: 60 }))); verTab('Reloj'); }); await p.waitForTimeout(300);
  const nAct = () => p.evaluate(() => { const h = [...document.querySelectorAll('#vReloj h2')].find(x => /Actividades recientes/.test(x.textContent)); return h ? h.nextElementSibling.querySelectorAll('.reloj-todas').length + '|' + (h.nextElementSibling.children.length - 1) : ''; });
  const total = await p.evaluate(() => GARMIN.actividades.filter(a => a.f !== hoy()).length);
  ok('Actividades recientes: solo 3 y el botón «Ver todas»', await nAct() === '1|3' && new RegExp('Ver todas \\(' + total + '\\)').test(await txt('#vReloj .reloj-todas')), [await nAct(), total]);
  await p.locator('#vReloj .reloj-todas').click(); await p.waitForTimeout(250);
  ok('«Ver todas» las despliega y cambia a «Ver menos»', await nAct() === '1|' + total && /Ver menos/.test(await txt('#vReloj .reloj-todas')), await nAct());
  await p.locator('#vReloj .reloj-todas').click(); await p.waitForTimeout(250);
  ok('«Ver menos» regresa a 3', await nAct() === '1|3');
  ok('Sin errores de página', !errs.length, errs);
  await b.close();
  console.log(res.join('\n'));
})();
