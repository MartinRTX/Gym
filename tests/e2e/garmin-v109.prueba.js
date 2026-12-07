// v10.9: Reloj Garmin. Sin conectarlo, Progreso queda igual (4 pestañas); conectado, aparece "Reloj" con los datos de la hoja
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
      hrve: 'BALANCED', bbmax: 60 + i % 35, bbmin: 15 + i % 10, estres: 20 + i % 30, vo2: 51 + (34 - i) * 0.02 });
  }
  const ayer = dias[dias.length - 2].f;
  return { version: '1.0', hoy: dias[dias.length - 1].f, dias: dias,
    actividades: [{ id: '1', f: ayer, h: '06:01', tipo: 'running', nom: 'Hermosillo Running' + X, km: 8.04, min: 48.3, ritmo: '6:00', fc: 151, aer: 3.4 },
      { id: '2', f: ayer, h: '05:55', tipo: 'strength_training', nom: 'Fuerza', min: 70, fc: 112 }],
    estado: { ultima: dias[dias.length - 1].f + ' 08:00', ok: true, detalle: '' },
    complemento: dias.slice(-10).map((d, i) => ({ f: d.f, ready: 40 + i * 4, readyNivel: 'Moderado', recup: i === 9 ? 0 : 12, estado: 'Productivo',
      aguda: 700 + i, cronica: 650, ratio: 1.08, cargaEstado: 'Óptima', p5: '25:30' + (i === 9 ? X : ''), p10: '54:10', p21: '2:02:00', p42: '4:25:00', endurance: 5600, hill: 48 })),
    estadoComplemento: { ultima: dias[dias.length - 1].f + ' 07:23', ok: true, detalle: '' },
    metricas: [{ m: 'Zonas de FC', f: ayer, r: 'Z1 ≥101 · Z2 ≥121' }, { m: 'Récords personales', f: ayer, r: '5K 24:12 (21/11/26) · 21K 1:58:21 (29/11/26)' },
      { m: 'Tenis: Pegasus 41', f: ayer, r: '312.4 km de 800' + X }, { m: 'Aclimatación al calor', f: ayer, r: '62 %' }],
    detalles: [{ id: '1', temp: 28.9, sens: 31.1, hum: 35, clima: 'Soleado', z: [2, 15, 25, 6, 0], splits: 'km 1 5:58 FC 148 | km 2 5:52 FC 155' },
      { id: '2', z: [10, 40, 20, 0, 0], splits: '' }] };
}
(async () => {
  const b = await chromium.launch();
  const DATA = JSON.parse(JSON.stringify(require('./datos.js')));
  Object.assign(DATA, { scriptVersion: '8.5' });
  const G = garminFicticio(), pedidos = [];
  const abrir = async conGarmin => {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(([d, g]) => { if (location.protocol === 'about:') return; localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"');
      localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true');
      if (g) { localStorage.setItem('gym_garmin_api', JSON.stringify('https://script.google.com/macros/s/GARMIN/exec')); localStorage.setItem('gym_garmin_key', '"clave-larga-123"'); } }, [DATA, conGarmin]);
    await ctx.route('https://script.google.com/**', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (r.request().url().includes('/GARMIN/')) { pedidos.push(x); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(x.k === 'clave-larga-123' ? { ok: true, result: G } : { ok: false, error: 'Clave incorrecta' }) }); }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? DATA : [] }) }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE); await p.waitForTimeout(1500);
    return { p, errs, ctx };
  };
  // Sin conectar: nada cambia
  {
    const { p, errs, ctx } = await abrir(false);
    await p.evaluate(() => verTab('Progreso')); await p.waitForTimeout(300);
    const tabs = await p.$$eval('#vProgreso .seg button', bs => bs.map(x => x.textContent.trim()));
    ok('Sin reloj conectado: Progreso tiene sus 4 pestañas', JSON.stringify(tabs) === JSON.stringify(['Semana', 'Fuerza', 'Cuerpo', 'Logros']), tabs);
    await p.evaluate(() => abrirAjustes()); await p.waitForTimeout(200);
    ok('Ajustes ofrece conectar el reloj', await p.evaluate(() => /Reloj Garmin[\s\S]*Conectar/.test(document.getElementById('sheet').innerText)));
    ok('Sin errores de página (sin reloj)', !errs.length, errs);
    await ctx.close();
  }
  // Conectado
  {
    const { p, errs, ctx } = await abrir(true);
    await p.evaluate(() => { verTab('Progreso'); verPTab('Reloj'); }); await p.waitForTimeout(800);
    const tabs = await p.$$eval('#vProgreso .seg button', bs => bs.map(x => x.textContent.trim()));
    ok('Con reloj: aparece la pestaña Reloj', tabs.length === 5 && tabs[4] === 'Reloj', tabs);
    const txt = await p.evaluate(() => document.getElementById('vProgreso').innerText);
    ok('Pide el resumen con la clave en el cuerpo', pedidos.some(x => x.action === 'resumen' && x.k === 'clave-larga-123'));
    ok('Muestra sueño, HRV, Body Battery y FC en reposo', ['Sueño', 'HRV de la noche', 'Body Battery máx', 'FC en reposo'].every(s => txt.includes(s)), txt.slice(0, 200));
    ok('Gráficas de 30 días', (await p.$$eval('#vProgreso .chart svg', s => s.length)) >= 5);
    ok('Actividades del reloj con ritmo', txt.includes('6:00/km') && txt.includes('Carrera'));
    ok('El nombre de una actividad se muestra como texto', (await p.$$('[data-inyectado]')).length === 0);
    ok('Complemento: Readiness, Training Status, carga y predicciones', ['Training Readiness', 'Productivo', 'Carga aguda / crónica', '76', 'Predicciones: 5K 25:30'].every(x => txt.includes(x)), txt.slice(0, 300));
    ok('Gráfica de Readiness', txt.includes('Training Readiness') && (await p.$$eval('#vProgreso .chart svg', s => s.length)) >= 6);
    ok('Dice que el complemento no es oficial', txt.includes('complemento (no oficial)'));
    ok('Tu forma: récords primero, luego calor y tenis', /Récords personales[\s\S]*Aclimatación al calor[\s\S]*Tenis: Pegasus 41[\s\S]*Zonas de FC/.test(txt), txt.slice(txt.indexOf('Tu forma'), txt.indexOf('Tu forma') + 200));
    ok('Cada carrera trae clima, zonas y splits', txt.includes('29 °C · sensación 31 °C · 35 % humedad · Soleado') && txt.includes("Z3 25'") && txt.includes('km 2 5:52 FC 155'));
    ok('Barra de zonas por actividad', (await p.$$('#vProgreso .garmin-zonas')).length === 2);
    await p.screenshot({ path: process.env.E2E_CAPTURA || '/tmp/garmin-reloj.png', fullPage: true });
    await p.evaluate(() => garminSincronizar()); await p.waitForTimeout(500);
    ok('"↻ Ahora" pide sincronizar', pedidos.some(x => x.action === 'sincronizar'));
    await p.evaluate(() => verPTab('Semana')); await p.waitForTimeout(300);
    ok('Hábitos suma sueño y HRV del reloj', await p.evaluate(() => document.getElementById('vProgreso').innerText.includes('HRV promedio')));
    ok('El reporte del domingo incluye el reloj', await p.evaluate(() => textoReporte().includes('Reloj (7 días): sueño')));
    await p.evaluate(() => abrirGarmin()); await p.waitForTimeout(200);
    await p.fill('#gaClave', 'otra-clave-mala'); await p.evaluate(() => guardarGarmin()); await p.waitForTimeout(500);
    ok('Una clave mala no se guarda', await p.evaluate(() => JSON.parse(localStorage.getItem('gym_garmin_key')) === 'clave-larga-123'));
    await p.evaluate(() => quitarGarmin()); await p.waitForTimeout(200);
    await p.evaluate(() => { cerrarModal(); verTab('Progreso'); }); await p.waitForTimeout(200);
    ok('Desconectar quita la pestaña', (await p.$$eval('#vProgreso .seg button', bs => bs.length)) === 4);
    ok('Sin errores de página (con reloj)', !errs.length, errs);
    await ctx.close();
  }
  await b.close();
  console.log(res.join('\n'));
})();
