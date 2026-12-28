// v11.3: gráficas con números (un punto por día, Mín · Prom · Máx, meta y el valor al tocar), tu semana en el reloj,
// las últimas 7 noches, el widget «Tu reloj» y los avisos de dormir y de la semana. Datos ficticios.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const res = []; const ok = (n, c, x) => res.push((c ? '✓ ' : '✗ ') + n + (x !== undefined ? ' · ' + JSON.stringify(x).slice(0, 300) : ''));
const pad = n => String(n).padStart(2, '0');
const clave = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function garminFicticio() {
  const dias = [];
  for (let i = 34; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    dias.push({ f: clave(d), pasos: 6000 + (i * 397) % 6000, fcr: 50 + i % 5, sueno: 6.2 + (i % 4) * 0.4, psueno: 70 + i % 20, hrv: 55 + i % 9, hrvs: 58,
      hrve: 'BALANCED', bbmax: 60 + i % 35, bbmin: 15 + i % 10, estres: 20 + i % 30, prof: 1.2, lig: 3.6, rem: 1.4, desp: 0.3, mint: 20 + i });
  }
  return { version: '1.0', hoy: dias[dias.length - 1].f, dias: dias, actividades: [], estado: { ultima: dias[dias.length - 1].f + ' 08:00', ok: true, detalle: '' } };
}
(async () => {
  const b = await chromium.launch();
  const DATA = JSON.parse(JSON.stringify(require('./datos.js')));
  const G = garminFicticio();
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(([d, g]) => {
    if (location.protocol === 'about:') return;
    window.__llamadas = [];
    window.Capacitor = { isNativePlatform: () => true, addListener: () => {}, Plugins: {},
      nativePromise: (pl, m, o) => { window.__llamadas.push({ pl: pl, m: m, o: o || {} }); return Promise.resolve(null); } };
    localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"');
    localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true');
    localStorage.setItem('gym_garmin_api', JSON.stringify('https://script.google.com/macros/s/GARMIN/exec')); localStorage.setItem('gym_garmin_key', '"clave-larga-123"');
    localStorage.setItem('gym_garmin_data', JSON.stringify(g)); localStorage.setItem('gym_garmin_hora', String(Date.now()));
  }, [DATA, G]);
  await ctx.route('https://script.google.com/**', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    if (r.request().url().includes('/GARMIN/')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: G }) });
    if (x.action === 'batch') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.args[0].map(o => ({ id: o.id, ok: true })) }) });
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? DATA : [] }) }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.waitForTimeout(1800);

  // Reloj: la gráfica de 30 días
  await p.evaluate(() => { RELOJ_GRAF = 'sueno'; verTab('Reloj'); }); await p.waitForTimeout(600);
  const g = await p.evaluate(() => {
    const c = [...document.querySelectorAll('#vReloj .chart')].find(x => x.querySelector('svg.graf'));
    return c ? { hits: c.querySelectorAll('.g-hit').length, puntos: c.querySelectorAll('svg.graf circle[fill="var(--card)"]').length,
      res: c.querySelector('.g-res').innerText, meta: !!c.querySelector('.g-meta'), prom: !!c.querySelector('.g-prom'), ult: (c.querySelector('.g-ult') || {}).textContent } : null;
  });
  ok('Sueño: un punto que se puede tocar por cada uno de los 30 días', g && g.hits === 30, g);
  ok('Sueño: se ven los puntos de cada día (no solo la línea)', g && g.puntos >= 29, g && g.puntos);
  ok('Sueño: abajo dice Mín, Prom y Máx con su número, y la meta de 7 h', g && /Mín\s*\d h \d\d/.test(g.res) && /Prom\s*\d h \d\d/.test(g.res) && /Máx\s*\d h \d\d/.test(g.res) && /Meta 7 h/.test(g.res), g && g.res);
  ok('Sueño: líneas de promedio y meta, y el último valor escrito', g && g.meta && g.prom && /\d h \d\d/.test(g.ult || ''), g);
  // Tocar la gráfica: sale el día y el valor exacto
  const box = await p.evaluate(() => { const s = document.querySelector('#vReloj svg.graf'); s.scrollIntoView({ block: 'center' }); const r = s.getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 }; });
  await p.mouse.click(box.x, box.y); await p.waitForTimeout(200);
  const tip = await p.evaluate(() => { const t = document.querySelector('#vReloj svg.graf .g-tip'); return { vis: t.style.display !== 'none', txt: t.querySelector('text').textContent }; });
  ok('Al tocar la gráfica sale la fecha y el número de ese día', tip.vis && /^\d\d\/\d\d · \d h \d\d$/.test(tip.txt), tip);
  await p.mouse.click(5, 5); await p.waitForTimeout(100);
  ok('Al tocar fuera, el número se quita', await p.evaluate(() => document.querySelector('#vReloj svg.graf .g-tip').style.display === 'none'));
  // Las últimas 7 noches por etapa
  const noches = await p.evaluate(() => { const c = document.querySelector('#vReloj .noches'); return c ? { barras: c.querySelectorAll('rect.e1').length, txt: c.innerText } : null; });
  ok('Tus últimas 7 noches: 7 barras por etapa con sus horas', noches && noches.barras === 7 && (noches.txt.match(/\d:\d\d/g) || []).length >= 7, noches);
  ok('Tus últimas 7 noches: cuenta las noches con menos de 7 h', noches && /noches con menos de 7 h|Todas las noches/.test(noches.txt), noches && noches.txt);
  // Tu semana en el reloj
  const sem = await p.evaluate(() => [...document.querySelectorAll('#vReloj .rsem-f')].map(f => f.innerText.replace(/\s+/g, ' ')));
  ok('Tu semana en el reloj: sueño, HRV, pasos… con 7 días, 7 antes y cambio', sem.length >= 6 && sem.some(x => /Sueño/.test(x)) && sem.some(x => /Pasos/.test(x)), sem);
  // Pasos: meta y barras con número en cada semana
  await p.evaluate(() => relojGraf('pasos')); await p.waitForTimeout(300);
  const pas = await p.evaluate(() => { const cs = [...document.querySelectorAll('#vReloj .chart')]; return { meta: /Meta 7,000/.test(cs.map(c => c.innerText).join(' ')), barras: cs.length > 1 ? cs[cs.length - 1].querySelectorAll('.g-bar').length : 0, n: cs.length > 1 ? cs[cs.length - 1].querySelectorAll('rect').length : 0 }; });
  ok('Pasos: la meta en la gráfica y el número arriba de cada barra semanal', pas.meta && pas.barras > 0 && pas.barras === pas.n, pas);

  // Progreso › Cuerpo: las de peso también traen números
  await p.evaluate(() => { verTab('Progreso'); const bt = [...document.querySelectorAll('#vProgreso .seg button')].find(x => x.textContent.trim() === 'Cuerpo'); bt && bt.click(); }); await p.waitForTimeout(400);
  const cuerpo = await p.evaluate(() => [...document.querySelectorAll('#vProgreso .chart .g-res')].map(x => x.innerText.replace(/\s+/g, ' ')));
  ok('Progreso › Cuerpo: cada gráfica dice Mín, Prom y Máx en kg o cm', cuerpo.length >= 2 && cuerpo.every(x => /Mín .*(kg|cm)/.test(x)), cuerpo);

  // Widget «Tu reloj»
  const w = await p.evaluate(() => datosWidgets().reloj);
  ok('Widget Tu reloj: Body Battery, sueño, HRV, pasos y cómo vas', w && /^\d+$/.test(w.bb) && /^\d:\d\d$/.test(w.sueno) && /^\d+$/.test(w.hrv) && /\d/.test(w.pasos) && ['bien', 'normal', 'cuidado'].includes(w.estado), w);
  await p.evaluate(() => abrirAccion('gymmb://accion/reloj')); await p.waitForTimeout(200);
  ok('Tocar el widget abre la pestaña Reloj', await p.evaluate(() => TAB === 'Reloj'));

  // Avisos del reloj
  await p.evaluate(() => { window.__llamadas = []; programarAvisosReloj(); }); await p.waitForTimeout(300);
  const av = await p.evaluate(() => { const s = window.__llamadas.filter(l => l.m === 'schedule').flatMap(l => l.o.notifications || []); return s.map(n => ({ id: n.id, t: n.title, b: n.body, canal: n.channelId, at: new Date(n.schedule.at).getHours() })); });
  const dormir = av.filter(n => n.id >= 100 && n.id <= 106), semana = av.find(n => n.id === 107);
  ok('Aviso «a dormir» a las 10 pm con tus horas (promedio abajo de 7 h)', dormir.length >= 6 && dormir.every(n => n.at === 22 && /promedio de 7 noches es \d h \d\d/.test(n.b)), dormir.slice(0, 2));
  ok('Aviso del domingo 7 pm con tu semana del reloj', semana && semana.at === 19 && /Sueño .*HRV .*Pasos/.test(semana.b), semana);
  ok('Los avisos del reloj no chocan con los de proteína (80–86)', av.every(n => n.id >= 100 && n.canal === 'reloj'), av.map(n => n.id));
  await p.evaluate(() => { localStorage.setItem('gym_cfg_avisoDormir', 'false'); localStorage.setItem('gym_cfg_avisoSemReloj', 'false'); window.__llamadas = []; programarAvisosReloj(); }); await p.waitForTimeout(300);
  ok('Con los dos apagados no se programa ninguno (y sí se cancelan)', await p.evaluate(() => !window.__llamadas.some(l => l.m === 'schedule') && window.__llamadas.some(l => l.m === 'cancel')));
  await p.evaluate(() => { LS.del('gym_cfg_avisoDormir'); LS.del('gym_cfg_avisoSemReloj'); abrirAjustes(); }); await p.waitForTimeout(200);
  ok('Ajustes tiene los dos avisos del reloj', await p.evaluate(() => document.querySelector('#sheet input[aria-label="Hora de: A dormir"]').value === '22:00' && /semana del reloj/i.test(document.getElementById('sheet').innerText)));

  ok('Sin errores de página', !errs.length, errs);
  await b.close();
  console.log(res.join('\n'));
})();
