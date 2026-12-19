// v10.9: Reloj Garmin; v11.0: es una pestaña de la barra de abajo (donde estaba Coach). Sin conectarlo no aparece; conectado, "Reloj" con los datos de la hoja
// "Garmin 2026" (simulada aquí con datos ficticios), se suma a Hábitos y al reporte, y lo de afuera se muestra como texto.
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
    dias.push({ f: clave(d), pasos: 6000 + (i * 397) % 6000, fcr: 50 + i % 5, sueno: 6.2 + (i % 4) * 0.4, psueno: 70 + i % 20, hrv: 55 + i % 9, hrvs: 58,
      hrve: 'BALANCED', bbmax: 60 + i % 35, bbmin: 15 + i % 10, estres: 20 + i % 30, vo2: 51 + (34 - i) * 0.02,
      prof: 1.2, lig: 3.6, rem: 1.4, desp: 0.3, fcm: 150 + i % 20, resp: 14.2, spo2: 95, mint: 20 + i, kcala: 500 + i * 3, pisos: 8 });
  }
  const ayer = dias[dias.length - 2].f;
  return { version: '1.0', hoy: dias[dias.length - 1].f, dias: dias,
    actividades: [{ id: '1', f: ayer, h: '06:01', tipo: 'running', nom: 'Hermosillo Running' + X, km: 8.04, min: 48.3, ritmo: '6:00', fc: 151, aer: 3.4 },
      { id: '2', f: ayer, h: '05:55', tipo: 'strength_training', nom: 'Fuerza', min: 70, fc: 112 }],
    estado: { ultima: dias[dias.length - 1].f + ' 08:00', ok: true, detalle: '' } };
}
(async () => {
  const b = await chromium.launch();
  const DATA = JSON.parse(JSON.stringify(require('./datos.js')));
  Object.assign(DATA, { scriptVersion: '8.5' });
  const G = garminFicticio(), pedidos = [], envios = [];
  const abrir = async conGarmin => {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(([d, g]) => { if (location.protocol === 'about:') return; localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"');
      localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true');
      if (g) { localStorage.setItem('gym_garmin_api', JSON.stringify('https://script.google.com/macros/s/GARMIN/exec')); localStorage.setItem('gym_garmin_key', '"clave-larga-123"'); } }, [DATA, conGarmin]);
    await ctx.route('https://script.google.com/**', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (r.request().url().includes('/GARMIN/')) { pedidos.push(x); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(x.k === 'clave-larga-123' ? { ok: true, result: G } : { ok: false, error: 'Clave incorrecta' }) }); }
      envios.push(x); r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? DATA : [] }) }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE); await p.waitForTimeout(1500);
    return { p, errs, ctx };
  };
  // Sin conectar: nada cambia
  {
    const { p, errs, ctx } = await abrir(false);
    await p.evaluate(() => verTab('Progreso')); await p.waitForTimeout(300);
    const tabs = await p.$$eval('#vProgreso .seg button', bs => bs.map(x => x.textContent.trim()));
    ok('Sin reloj conectado: Progreso tiene sus 5 pestañas', JSON.stringify(tabs) === JSON.stringify(['Semana', 'Fuerza', 'Cuerpo', 'Logros', 'Historial']), tabs);
    await p.evaluate(() => abrirAjustes()); await p.waitForTimeout(200);
    ok('Ajustes ofrece conectar el reloj', await p.evaluate(() => /Reloj Garmin[\s\S]*Conectar/.test(document.getElementById('sheet').innerText)));
    ok('Sin errores de página (sin reloj)', !errs.length, errs);
    await ctx.close();
  }
  // Conectado
  {
    const { p, errs, ctx } = await abrir(true);
    const prog = await p.evaluate(() => { verTab('Progreso'); return [...document.querySelectorAll('#vProgreso .seg button')].map(x => x.textContent.trim()); });
    ok('Progreso se queda con sus 5 pestañas', prog.length === 5, prog);
    ok('Con reloj: la pestaña Reloj va a la derecha de la barra', await p.evaluate(() => { const b = [...document.querySelectorAll('#nav button')].filter(x => getComputedStyle(x).display !== 'none');
      return b.length === 5 && b.sort((x, y) => x.getBoundingClientRect().left - y.getBoundingClientRect().left)[4].id === 'nReloj'; }));
    await p.evaluate(() => verTab('Reloj')); await p.waitForTimeout(800);
    const txt = await p.evaluate(() => document.getElementById('vReloj').innerText);
    ok('Pide el resumen con la clave en el cuerpo', pedidos.some(x => x.action === 'resumen' && x.k === 'clave-larga-123'));
    ok('Carátula: hoy, Body Battery y pasos', await p.locator('#vReloj .cara').count() === 1 && /Hoy[\s\S]*Body Battery/.test(txt), txt.slice(0, 120));
    const todos = ['Profundo', 'REM', 'FC máxima del día', 'HRV, promedio de 7 noches', 'Body Battery mínima', 'Pisos subidos', 'Minutos intensos', 'Kcal activas', 'Respiración promedio', 'SpO2 promedio', 'VO2 max'];
    ok('Todos los datos: sueño por etapas, corazón, energía, actividad, respiración y condición', todos.every(x => txt.includes(x)), todos.filter(x => !txt.includes(x)));
    ok('Una gráfica de 30 días y se cambia de dato', await p.locator('#vReloj .chart svg').count() >= 1 && await p.locator('#vReloj .reloj-pills button').count() >= 8);
    await p.evaluate(() => relojGraf('hrv')); await p.waitForTimeout(100);
    ok('Elegir HRV cambia la gráfica', await p.evaluate(() => /HRV de la noche/.test(document.querySelector('#vReloj .chart .t1').textContent)));
    await p.evaluate(() => relojDia(-1)); await p.waitForTimeout(100);
    const ayer = await p.evaluate(() => document.getElementById('vReloj').innerText);
    ok('‹ va al día anterior y enseña sus actividades', /Ayer/.test(ayer) && ayer.includes('Actividades del día') && ayer.includes('6:00/km') && ayer.includes('Carrera'), ayer.slice(0, 80));
    ok('Avisa que Readiness no viene en la API oficial', txt.includes('Training Readiness'));
    ok('El nombre de una actividad se muestra como texto', (await p.$$('[data-inyectado]')).length === 0);
    await p.screenshot({ path: process.env.E2E_CAPTURA || '/tmp/garmin-reloj.png', fullPage: true });
    // v11.0 Trote: la carrera del reloj llega sola, con pulso, y el registro a mano queda plegado
    await p.evaluate(() => { verTab('Entrenar'); elegirGrupo('Trote'); }); await p.waitForTimeout(1500);
    const enCola = await p.evaluate(() => cola().filter(o => o.action === 'saveTrote').map(o => o.args[0]));
    const subidos = envios.filter(x => x.action === 'batch').flatMap(x => x.args[0]).filter(o => o.action === 'saveTrote').map(o => o.args[0]);
    const trotes = JSON.stringify(enCola.concat(subidos));
    ok('Trote: la carrera del reloj se manda sola con su pulso (uid ga-)', trotes.includes('"uid":"ga-1"') && trotes.includes('"fc":151'), trotes.slice(0, 300));
    ok('Trote: la sesión de fuerza no entra', !trotes.includes('ga-2'));
    ok('Trote: arriba, tu última carrera del reloj', await p.locator('#vEntrenar .ultreloj').count() === 1 && /8\.04[\s\S]*6:00/.test(await p.locator('#vEntrenar .ultreloj').innerText()));
    ok('Trote: anotar a mano queda plegado', await p.locator('#vEntrenar details.mano').count() === 1 && await p.locator('#vEntrenar details.mano').getAttribute('open') === null);
    const veces = await p.evaluate(() => { const n = () => cola().filter(o => o.action === 'saveTrote').length, antes = n(); importarTrotesReloj(); return [antes, n()]; });
    ok('Trote: no se manda dos veces', veces[0] === veces[1] && veces[0] <= 1, veces);
    await p.evaluate(() => verTab('Reloj')); await p.waitForTimeout(200);
    await p.evaluate(() => garminSincronizar()); await p.waitForTimeout(500);
    ok('"Traer ahora" pide sincronizar', pedidos.some(x => x.action === 'sincronizar'));
    await p.evaluate(() => verPTab('Semana')); await p.waitForTimeout(300);
    ok('Hábitos suma sueño y HRV del reloj', await p.evaluate(() => document.getElementById('vProgreso').innerText.includes('HRV promedio')));
    ok('El reporte del domingo incluye el reloj', await p.evaluate(() => textoReporte().includes('Reloj (7 días): sueño')));
    await p.evaluate(() => abrirGarmin()); await p.waitForTimeout(200);
    await p.fill('#gaClave', 'otra-clave-mala'); await p.evaluate(() => guardarGarmin()); await p.waitForTimeout(500);
    ok('Una clave mala no se guarda', await p.evaluate(() => JSON.parse(localStorage.getItem('gym_garmin_key')) === 'clave-larga-123'));
    await p.evaluate(() => quitarGarmin()); await p.waitForTimeout(200);
    await p.evaluate(() => cerrarModal()); await p.waitForTimeout(200);
    ok('Desconectar quita la pestaña Reloj', !(await p.locator('#nReloj').count()) && !(await p.locator('#vReloj').count()));
    ok('Sin errores de página (con reloj)', !errs.length, errs);
    await ctx.close();
  }
  await b.close();
  console.log(res.join('\n'));
})();
