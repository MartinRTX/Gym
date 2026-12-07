// v11.5: complemento Garmin (no oficial). Con datos del complemento, Reloj enseña «Readiness y carga» del día que ves,
// «Tu forma» y el clima, las zonas y los splits de cada actividad. Sin complemento no aparece nada de esto (ver garmin-v109).
// Datos ficticios; lo de afuera se muestra como texto.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const res = []; const ok = (n, c, x) => res.push((c ? '✓ ' : '✗ ') + n + (x !== undefined ? ' · ' + JSON.stringify(x).slice(0, 300) : ''));
const X = '<b data-inyectado="1">X</b>';
const pad = n => String(n).padStart(2, '0');
const clave = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function garminFicticio(ecOk) {
  const dias = [];
  for (let i = 34; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    dias.push({ f: clave(d), pasos: 7000, fcr: 52, sueno: 7, psueno: 80, hrv: 58, bbmax: 70, estres: 25 });
  }
  const hoyK = dias[dias.length - 1].f, ayer = dias[dias.length - 2].f;
  return { version: '1.3', hoy: hoyK, dias: dias,
    actividades: [{ id: '1', f: ayer, h: '06:01', tipo: 'running', nom: 'Hermosillo Running', km: 8.04, min: 48.3, ritmo: '6:00', fc: 151, aer: 3.4 },
      { id: '3', f: dias[dias.length - 5].f, h: '06:00', tipo: 'running', nom: 'Trote', km: 5, min: 30, ritmo: '6:00', fc: 145 }],
    estado: { ultima: hoyK + ' 08:00', ok: true, detalle: '' },
    complemento: dias.slice(-10).map((d, i) => ({ f: d.f, ready: 40 + i * 4, readyNivel: 'Moderado', recup: i === 9 ? 0 : 12, estado: i === 9 ? 'Productivo' + X : 'Mantenimiento',
      aguda: 700 + i, cronica: 650, ratio: 1.08, cargaEstado: 'Óptima', siestaMin: i === 9 ? 25 : undefined,
      ...(i === 9 ? { p5: '25:30', p10: '54:10', p21: '2:02:00', p42: '4:25:00', endurance: 5600, hill: 48, calor: 62, ltFc: 171, ltRitmo: '4:55', edadFisica: 21.4 } : {}) })),
    estadoComplemento: { ultima: hoyK + ' 07:23', ok: ecOk, detalle: ecOk ? '' : 'El token de Garmin ya no sirve' + X },
    metricas: [{ m: 'Zonas de FC', f: hoyK, r: 'Z1 ≥101 · Z2 ≥121' }, { m: 'Récords personales', f: hoyK, r: '5K 24:12 (21/11/26) · 21K 1:58:21 (29/11/26)' },
      { m: 'Tenis: Pegasus 41', f: hoyK, r: '312.4 km de 800' + X }, { m: 'Aclimatación al calor', f: hoyK, r: '62 %' }, { m: '1RM estimado', f: hoyK, r: 'bench press 80 kg' }],
    detalles: [{ id: '1', temp: 28.9, sens: 31.1, hum: 35, clima: 'Soleado', z: [2, 15, 25, 6, 0], splits: 'km 1 5:58 FC 148 | km 2 5:52 FC 155' },
      { id: '3', z: [5, 20, 5, 0, 0], splits: 'km 1 6:01 FC 140' }] };
}
(async () => {
  const b = await chromium.launch();
  const DATA = JSON.parse(JSON.stringify(require('./datos.js')));
  Object.assign(DATA, { scriptVersion: '8.5' });
  const abrir = async G => {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(d => { if (location.protocol === 'about:') return; localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"');
      localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true');
      localStorage.setItem('gym_garmin_api', JSON.stringify('https://script.google.com/macros/s/GARMIN/exec')); localStorage.setItem('gym_garmin_key', '"clave-larga-123"'); }, DATA);
    await ctx.route('https://script.google.com/**', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (r.request().url().includes('/GARMIN/')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: G }) });
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? DATA : [] }) }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE); await p.waitForTimeout(1500);
    await p.evaluate(() => verTab('Reloj')); await p.waitForTimeout(800);
    return { p, errs, ctx };
  };
  {
    const { p, errs, ctx } = await abrir(garminFicticio(true));
    const txt = await p.evaluate(() => document.getElementById('vReloj').innerText);
    ok('Readiness y carga de hoy', ['Readiness y carga', 'No oficial', 'Training Readiness', '76 · Moderado', 'Recuperación que pide', 'Listo', 'Training Status', 'Carga aguda / crónica', '709 / 650', 'Óptima · ratio 1.08', 'Siestas', '25 min'].every(x => txt.includes(x)),
      ['76 · Moderado', '709 / 650', 'Óptima · ratio 1.08', '25 min'].filter(x => !txt.includes(x)));
    ok('Datos lentos: calor, umbral, predicciones, Endurance/Hill y edad física', ['62 %', 'FC 171 · 4:55/km', '5K 25:30 · 10K 54:10 · 21K 2:02:00', '5600 / 48', '21.4'].every(x => txt.includes(x)));
    ok('Gráfica de Readiness de 30 días', txt.includes('Training Readiness, últimos 30 días'));
    ok('Tu forma: récords y tenis primero; lo que ya sale arriba no se repite', /Tu forma[\s\S]*Récords personales[\s\S]*Tenis: Pegasus 41[\s\S]*1RM estimado[\s\S]*Zonas de FC/.test(txt) && (txt.match(/Aclimatación al calor/g) || []).length === 1);
    ok('Actividades recientes con zonas y splits', txt.includes("Z2 20'") && txt.includes('km 1 6:01 FC 140'));
    ok('El pie dice que el complemento no es oficial', txt.includes('llegan del complemento (no oficial)'));
    ok('Lo de afuera se muestra como texto', (await p.$$('[data-inyectado]')).length === 0);
    await p.screenshot({ path: process.env.E2E_CAPTURA || '/tmp/complemento-reloj.png', fullPage: true });
    await p.evaluate(() => relojDia(-1)); await p.waitForTimeout(150);
    const ayer = await p.evaluate(() => document.getElementById('vReloj').innerText);
    ok('Ayer: su Readiness y su carga (no los de hoy)', ayer.includes('72 · Moderado') && ayer.includes('708 / 650') && !ayer.includes('25 min'), ayer.slice(ayer.indexOf('Readiness y carga'), ayer.indexOf('Readiness y carga') + 160));
    ok('Ayer: la carrera trae clima, zonas y splits', ayer.includes('29 °C · sensación 31 °C · 35 % humedad · Soleado') && ayer.includes("Z3 25'") && ayer.includes('km 2 5:52 FC 155'));
    ok('Barra de zonas en cada actividad con detalle', (await p.$$('#vReloj .garmin-zonas')).length >= 1);
    ok('Sin errores de página', !errs.length, errs);
    await ctx.close();
  }
  {
    const { p, errs, ctx } = await abrir(garminFicticio(false));
    const txt = await p.evaluate(() => document.getElementById('vReloj').innerText);
    ok('Si el token del complemento caduca, lo avisa y deja lo de antes', txt.includes('El token de Garmin ya no sirve') && txt.includes('76 · Moderado'));
    ok('Sin errores de página (aviso)', !errs.length, errs);
    await ctx.close();
  }
  await b.close();
  console.log(res.join('\n'));
})();
