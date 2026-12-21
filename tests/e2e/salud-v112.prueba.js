// v11.2: Health Connect solo da el peso de la báscula (Femmto); pasos y sueño salen del reloj Garmin; sin Samsung Health.
// APK simulado: Health Connect "devuelve" pesajes ficticios de Femmto y de Garmin Connect, y se revisa qué se manda a la hoja.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const res = []; const ok = (n, c, x) => res.push((c ? '✓ ' : '✗ ') + n + (x !== undefined ? ' · ' + JSON.stringify(x).slice(0, 300) : ''));
const pad = n => String(n).padStart(2, '0');
// Fechas en hora de Hermosillo (UTC−7), relativas a hoy
const diaHmo = n => { const d = new Date(Date.now() - 7 * 3600e3 + n * 864e5); return d.toISOString().slice(0, 10); };
const tsHmo = (n, hora) => new Date(diaHmo(n) + 'T' + hora + ':00-07:00').toISOString();
(async () => {
  const b = await chromium.launch();
  const DATA = JSON.parse(JSON.stringify(require('./datos.js')));
  // «Hoy» de la hoja en hora de Hermosillo, como la página (en GitHub la computadora va en UTC y de 5 pm a medianoche ya es otro día)
  Object.assign(DATA, { scriptVersion: '9.2', pesoHoy: null, todayKey: diaHmo(0) });
  const F = 'com.femmto.app', GC = 'com.garmin.android.apps.connectmobile';
  const PESOS = [{ ts: tsHmo(0, '06:12'), kg: 73.8549, fuente: F }, { ts: tsHmo(0, '05:50'), kg: 80.1, fuente: GC }, { ts: tsHmo(0, '19:00'), kg: 74.9, fuente: F },
    { ts: tsHmo(-1, '12:30'), kg: 74.1, fuente: F }, { ts: tsHmo(-1, '15:00'), kg: 74.6, fuente: F }];
  // Reloj: 12 días con pasos y sueño
  const dias = []; for (let i = 11; i >= 0; i--) dias.push({ f: diaHmo(-i), pasos: 7000 + i * 100, sueno: 6.5 + (i % 3) * 0.3 });
  const G = { version: '1.1', hoy: diaHmo(0), dias: dias, actividades: [], estado: { ok: true } };
  const abrir = async (pesos, conGarmin) => {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'America/Hermosillo' });
    await ctx.addInitScript(([d, pesos, g]) => {
      if (location.protocol === 'about:') return;
      window.__llamadas = [];
      window.Capacitor = { isNativePlatform: () => true, addListener: () => {}, Plugins: {},
        nativePromise: (pl, m, o) => {
          window.__llamadas.push(pl + '.' + m + ' ' + JSON.stringify(o || {}));
          if (pl === 'GymNativo' && (m === 'estado' || m === 'conectarSalud')) return Promise.resolve({ ok: true, soloPeso: true, sdk: 'disponible', apk: '12', permisos: ['READ_WEIGHT'], faltan: [], widgets: {}, pasos: {} });
          if (pl === 'GymNativo' && m === 'leerSalud') return Promise.resolve({ ok: true, soloPeso: true, permisoPeso: true, pesos: pesos, fuentesPeso: [...new Set(pesos.map(x => x.fuente))], errores: [] });
          return Promise.resolve(null);
        } };
      localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"');
      localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true');
      localStorage.setItem('gym_cfg_salud', 'true');
      if (g) { localStorage.setItem('gym_garmin_api', JSON.stringify('https://script.google.com/macros/s/GARMIN/exec')); localStorage.setItem('gym_garmin_key', '"clave-larga-123"');
        localStorage.setItem('gym_garmin_data', JSON.stringify(g)); localStorage.setItem('gym_garmin_hora', String(Date.now())); }
    }, [DATA, pesos, conGarmin ? G : null]);
    const lotes = [];
    await ctx.route('https://script.google.com/**', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (r.request().url().includes('/GARMIN/')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: G }) });
      if (x.action === 'batch') { lotes.push(...x.args[0]); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.args[0].map(o => ({ id: o.id, ok: true })) }) }); }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? DATA : [] }) }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE); await p.waitForTimeout(1800);
    await p.evaluate(() => enviar && enviar()); await p.waitForTimeout(400);
    return { p, errs, ctx, lotes };
  };
  // 1. Con Femmto y reloj conectado
  {
    const { p, errs, ctx, lotes } = await abrir(PESOS, true);
    try {
      const salud = lotes.filter(o => o.action === 'saveSalud');
      const peso = salud.find(o => o.args[0].pesos), reloj = salud.find(o => o.args[0].fuente === 'garmin');
      ok('Peso: solo de Femmto, el primero antes de las 10 (hoy 73.85, no el de Garmin Connect ni el de la noche); ayer el primero del día',
        peso && JSON.stringify(peso.args[0].pesos) === JSON.stringify([{ k: diaHmo(-1), kg: 74.1 }, { k: diaHmo(0), kg: 73.85 }]), peso && peso.args[0]);
      ok('A Health Connect solo se le pide el peso (sin pasos, sueño, ejercicio ni "en segundo plano")', await p.evaluate(() =>
        window.__llamadas.some(l => /GymNativo\.leerSalud/.test(l)) && !window.__llamadas.some(l => /^Health\./.test(l) || /"fondo":true/.test(l))));
      ok('El peso de hoy ya se ve en la app', await p.evaluate(() => pesoDe(hoy()) === 73.85));
      ok('Pasos y sueño de la hoja Salud: del reloj, desde el 26/11, con fuente garmin', reloj && reloj.args[0].dias.length > 0 &&
        reloj.args[0].dias.every(x => x.k >= '2026-11-26' && typeof x.pasos === 'number' && typeof x.sueno === 'number'), reloj && reloj.args[0].dias.slice(0, 2));
      ok('No se mandan trotes de Health Connect', !salud.some(o => (o.args[0].trotes || []).length));
      // Leer otra vez: el peso de hoy no se vuelve a mandar
      const n = lotes.length;
      await p.evaluate(async () => { await leerSalud(true); mandarSaludReloj(); await enviar(); }); await p.waitForTimeout(400);
      ok('Leer otra vez no manda de nuevo el peso de hoy ni los mismos pasos', !lotes.slice(n).some(o => o.action === 'saveSalud' &&
        ((o.args[0].pesos || []).some(x => x.k === diaHmo(0)) || o.args[0].fuente === 'garmin')), lotes.slice(n).map(o => o.action));
      ok('Pasos de hoy en el mosaico: del reloj', await p.evaluate(() => { const s = saludReloj(); return !!s && s.pasos.some(x => x.k === hoy()); }));
      await p.evaluate(() => abrirAjustes()); await p.waitForTimeout(200);
      const aj = await p.evaluate(() => document.getElementById('sheet').innerText);
      ok('Ajustes: "Peso de la báscula", sin pasos/sueño/carreras de Health Connect', /Peso de la báscula/.test(aj) && !/Lee tus pasos, sueño y carreras/.test(aj), aj.slice(0, 200));
      await p.evaluate(() => abrirDiagnostico()); await p.waitForTimeout(400);
      const dg = await p.evaluate(() => document.getElementById('sheet').innerText);
      ok('Diagnóstico: el peso de Femmto y lo de Garmin Connect se ignora', /días? con peso de Femmto/.test(dg) && /se ignora[\s\S]*Garmin Connect/.test(dg), dg.slice(0, 400));
      ok('Ningún "Samsung" en lo que ves', !/samsung/i.test(await p.evaluate(() => document.body.innerText + document.getElementById('sheet').innerText)));
    } catch (e) { ok('Recorrido con Femmto', false, e.message.split('\n')[0]); }
    ok('Sin errores de página', !errs.length, errs);
    await ctx.close();
  }
  // 2. Sin ningún peso de Femmto: avisa (con las apps de donde sí llegó) y no manda nada
  {
    const { p, errs, ctx, lotes } = await abrir([{ ts: tsHmo(0, '06:00'), kg: 80, fuente: GC }], false);
    try {
      const t = await p.evaluate(() => (document.getElementById('toast') || document.body).innerText);
      ok('Sin pesos de Femmto: lo dice en la app y nombra de dónde sí llegó', /no tiene pesos de tu báscula \(com\.femmto\.app\)[\s\S]*connectmobile/.test(t), t.slice(0, 200));
      ok('Y no manda ningún peso', !lotes.some(o => o.action === 'saveSalud' && (o.args[0].pesos || []).length));
    } catch (e) { ok('Recorrido sin Femmto', false, e.message.split('\n')[0]); }
    ok('Sin errores de página (sin Femmto)', !errs.length, errs);
    await ctx.close();
  }
  await b.close();
  console.log(res.join('\n'));
})();
